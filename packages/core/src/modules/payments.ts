import type { Ctx } from '../kernel';
import { PRICE, brl, windowStart } from '../rules';
import type { Account, Order } from '../types';
import { moveOrder } from './orders-state';

/** Carência depois de trocar a chave Pix: dá tempo de o avaliador reagir se não foi ele. */
export const PIX_HOLD_HOURS = 24;

/** Partidas dobradas: a soma de cada lançamento é sempre zero. */
export async function post(c: Ctx, orderId: string, description: string, lines: [Account, number][]) {
  if (lines.reduce((s, l) => s + l[1], 0) !== 0) throw new Error('Lançamento não fecha');
  const txnId = c.id();
  for (const [account, amountCents] of lines) await c.tx.insert('ledger', { id: c.id(), orderId, txnId, account, amountCents, description, createdAt: c.iso });
}

export async function confirmPayment(c: Ctx, ref: string, approved: boolean) {
  const [p0] = await c.tx.find('payments', { providerRef: ref });
  const p = p0 && await c.tx.get('payments', p0.id, true);
  if (!p) return { ok: false };
  if (p.status !== 'pendente') return { ok: true }; // aviso repetido do provedor
  if (!approved) {
    await c.tx.update('payments', p.id, { status: 'recusado' });
    const o = await c.tx.get('orders', p.orderId);
    if (o) await c.notify(o.buyerId, 'Pagamento não aprovado.', 'Nenhum valor foi cobrado. Tente outra forma de pagamento.', o.id);
    return { ok: true };
  }
  await c.tx.update('payments', p.id, { status: 'confirmado', confirmedAt: c.iso });
  await post(c, p.orderId, 'Pagamento do comprador', [['provedor', p.amountCents], ['garantia', -p.amountCents]]);
  const o = (await c.tx.get('orders', p.orderId, true))!;
  if (o.status !== 'autorizado' || +windowStart(o.visitDate, o.period) <= +c.at) { // pagou depois do cancelamento, em dobro ou fora do prazo: devolve
    await refundPayment(c, o, p.id, p.providerRef, p.amountCents, 'Pagamento fora do prazo');
    if (o.status === 'autorizado') await moveOrder(c, o, 'cancelado', { closeReason: 'O horário da visita passou antes do pagamento.' });
    return { ok: true };
  }
  await moveOrder(c, o, 'pago', { paidAt: c.iso });
  await c.notify(o.buyerId, 'Pagamento confirmado.', 'O valor fica retido até a entrega do laudo. Estamos buscando seu avaliador.', o.id);
  return { ok: true };
}

async function refundPayment(c: Ctx, o: Order, paymentId: string, ref: string, amountCents: number, why: string) {
  await c.tx.update('payments', paymentId, { status: 'estornado' });
  await post(c, o.id, why, [['garantia', amountCents], ['estorno_comprador', -amountCents]]);
  await c.enqueue('estorno', { key: `estorno:${paymentId}`, ref, amountCents });
}

export async function refundOrder(c: Ctx, o: Order, reason: string) {
  const [p] = await c.tx.find('payments', { orderId: o.id, status: 'confirmado' });
  if (!p) throw new Error('Pedido sem pagamento confirmado');
  await refundPayment(c, o, p.id, p.providerRef, p.amountCents, reason);
  const n = await moveOrder(c, o, 'estornado', { closeReason: reason });
  await c.notify(o.buyerId, 'Valor devolvido.', `${brl(p.amountCents)} de volta para você. Motivo: ${reason}`, o.id);
  if (o.appraiserId) await c.notify(o.appraiserId, 'Inspeção encerrada sem repasse.', reason, o.id);
  return n;
}

export async function payOut(c: Ctx, o: Order, why: string) {
  const a = (await c.tx.get('appraisers', o.appraiserId!))!;
  await post(c, o.id, 'Conclusão da inspeção', [['garantia', o.priceCents], ['repasse_avaliador', -o.payoutCents], ['receita_autocheck', -(o.priceCents - o.payoutCents)]]);
  await c.enqueue('repasse', { key: `repasse:${o.id}`, pixKey: a.pixKey, amountCents: o.payoutCents, notBefore: a.pixChangedAt ? new Date(+new Date(a.pixChangedAt) + PIX_HOLD_HOURS * 3600e3).toISOString() : null });
  const n = await moveOrder(c, o, 'repassado', { closeReason: why });
  await c.notify(o.appraiserId!, 'Repasse liberado.', `${brl(o.payoutCents)} por Pix para a chave cadastrada.`, o.id);
  return n;
}
export const priceOf = (history: boolean) => PRICE.inspection + (history ? PRICE.history : 0);
