import { z } from 'zod';
import { AppError, conflict, forbidden, notFound } from '../errors';
import { op, shortCode, type Actor, type Ctx } from '../kernel';
import { CANCEL_LIMIT_HOURS, PERIODS, PRICE, TERMS_VERSION, brl, dateBR, dayInSP, windowStart } from '../rules';
import type { Order } from '../types';
import { byOrder, fullName, newOrder, phone, sellerContact, text } from '../validation';
import { acceptTerms } from './identity';
import { moveOrder } from './orders-state';
import { confirmPayment, payOut, priceOf, refundOrder } from './payments';
import { reportFor } from './reports';

export async function orderOf(c: Ctx, id: string, lock = false): Promise<Order> {
  const o = await c.tx.get('orders', id, lock);
  if (!o) throw notFound('Pedido');
  return o;
}
/** Pedido de outra pessoa responde "não encontrado", para não revelar que existe. */
export async function myOrder(c: Actor, id: string, lock = false) {
  const o = await orderOf(c, id, lock);
  if (o.buyerId !== c.user.id) throw notFound('Pedido');
  return o;
}
const checkDate = (c: Ctx, date: string, period: 'manha' | 'tarde') => {
  if (+windowStart(date, period) < +c.at + CANCEL_LIMIT_HOURS * 3600e3) throw new AppError('data', 'Escolha um horário com pelo menos 2 horas de antecedência.');
  if (date > dayInSP(new Date(+c.at + 30 * 864e5))) throw new AppError('data', 'Escolha uma data nos próximos 30 dias.');
};
const checkSeller = (c: Actor, p: string | null | undefined) => { if (p && p === c.user.phone) throw new AppError('vendedor', 'Este é o seu número. Informe o WhatsApp do vendedor.'); };
export const canCancelFree = (o: Pick<Order, 'status' | 'visitDate' | 'period'>, now: Date) =>
  ['criado', 'recusado', 'autorizado', 'pago'].includes(o.status) ||
  (o.status === 'aceito' && +now <= +windowStart(o.visitDate, o.period) - CANCEL_LIMIT_HOURS * 3600e3);

export async function buyerView(c: Ctx, o: Order) {
  const a = o.appraiserId ? await c.tx.get('appraisers', o.appraiserId) : null;
  const au = a && await c.tx.get('users', a.id);
  const [pay] = await c.tx.find('payments', { orderId: o.id }, { orderBy: 'createdAt', desc: true, limit: 1 });
  const [dispute] = await c.tx.find('disputes', { orderId: o.id });
  return {
    ...o, canCancel: canCancelFree(o, c.at),
    appraiser: a && { name: a.name, photoFileId: au?.photoFileId ?? null, experience: a.experience, specialty: a.specialty, phone: ['aceito', 'em_inspecao'].includes(o.status) ? au?.phone ?? null : null },
    payment: pay ? { method: pay.method, status: pay.status, pixCode: pay.pixCode, checkoutUrl: pay.checkoutUrl, amountCents: pay.amountCents } : null,
    dispute: dispute ?? null,
    report: await reportFor(c, o),
    feedback: await c.tx.get('feedbacks', o.id),
  };
}
export type BuyerOrder = Awaited<ReturnType<typeof buyerView>>;

const bySeller = async (c: Ctx, token: string, lock = false) => {
  const [f] = await c.tx.find('orders', { sellerToken: token });
  if (!f) throw notFound('Convite');
  return lock ? orderOf(c, f.id, true) : f;
};
const token = z.string().min(20).max(80);

export const orders = {
  'orders.create': op('logado', newOrder, async (c, i) => {
    checkDate(c, i.visitDate, i.period); checkSeller(c, i.sellerPhone);
    const open = (await c.tx.find('orders', { buyerId: c.user.id, status: ['criado', 'recusado', 'autorizado'] })).length;
    if (open >= 5) throw conflict('Você já tem 5 pedidos aguardando. Conclua ou cancele um deles.');
    await c.tx.update('users', c.user.id, { name: i.name, ...(c.user.termsVersion === TERMS_VERSION ? {} : acceptTerms(c)) });
    const oid = c.id();
    const o = await c.tx.insert('orders', {
      id: oid, code: `AC-${c.iso.slice(0, 4)}-${shortCode(c, 5)}`, buyerId: c.user.id, appraiserId: null, status: 'criado',
      model: i.model, year: i.year, km: i.km, askingCents: i.askingCents, plate: i.plate || null, adUrl: i.adUrl || null, district: i.district,
      visitDate: i.visitDate, period: i.period, history: i.history, priceCents: priceOf(i.history), payoutCents: PRICE.payout,
      sellerToken: c.token(20), sellerName: i.sellerName, sellerPhone: i.sellerPhone, sellerEmail: i.sellerEmail, address: null, createdAt: c.iso, authorizedAt: null, paidAt: null, acceptedAt: null,
      startedAt: null, submittedAt: null, deliveredAt: null, releaseAt: null, closedAt: null, closeReason: null,
    });
    await c.audit('pedido_criado', oid, { termos: true });
    return buyerView(c, o);
  }),
  'orders.list': op('logado', null, async (c) => (await c.tx.find('orders', { buyerId: c.user.id }, { orderBy: 'createdAt', desc: true }))
    .map(({ id, code, model, year, district, status, visitDate, period, priceCents, createdAt }) => ({ id, code, model, year, district, status, visitDate, period, priceCents, createdAt }))),
  'orders.get': op('logado', byOrder, async (c, i) => buyerView(c, await myOrder(c, i.orderId))),
  /** Novo horário ou histórico: volta a pedir a autorização do vendedor quando a data muda. */
  'orders.change': op('logado', byOrder.extend({ visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), period: z.enum(['manha', 'tarde']).optional(), history: z.boolean().optional(), seller: z.object(sellerContact).optional() }), async (c, i) => {
    let o = await myOrder(c, i.orderId, true);
    if (!['criado', 'recusado', 'autorizado'].includes(o.status)) throw conflict('Depois do pagamento, o pedido não pode ser alterado.');
    const [pend] = await c.tx.find('payments', { orderId: o.id, status: 'pendente' });
    if (pend) throw conflict('Há um pagamento em andamento para este pedido.');
    if (i.seller) {
      if (o.status === 'autorizado') throw conflict('O vendedor já respondeu ao convite.');
      checkSeller(c, i.seller.sellerPhone);
      // Outro vendedor não pode ver o endereço que o anterior informou.
      o = await c.tx.update('orders', o.id, { ...i.seller, ...(i.seller.sellerPhone === o.sellerPhone ? {} : { address: null }) });
    }
    if (i.history !== undefined) o = await c.tx.update('orders', o.id, { history: i.history, priceCents: priceOf(i.history) });
    if (i.visitDate && i.period) {
      checkDate(c, i.visitDate, i.period);
      const patch = { visitDate: i.visitDate, period: i.period, sellerToken: c.token(20), authorizedAt: null };
      o = o.status === 'criado' ? await c.tx.update('orders', o.id, patch) : await moveOrder(c, o, 'criado', patch);
    }
    return buyerView(c, o);
  }),
  'orders.cancel': op('logado', byOrder, async (c, i) => {
    const o = await myOrder(c, i.orderId, true);
    if (!canCancelFree(o, c.at)) throw conflict('O prazo para cancelar terminou: 2 horas antes da visita.');
    const n = ['pago', 'aceito'].includes(o.status) ? await refundOrder(c, o, 'Cancelado pelo comprador') : await moveOrder(c, o, 'cancelado', { closeReason: 'Cancelado pelo comprador' });
    return buyerView(c, n);
  }),
  'orders.pay': op('logado', byOrder.extend({ method: z.enum(['pix', 'cartao']), policy: z.literal(true, { error: 'É preciso aceitar a política de cancelamento.' }) }), async (c, i) => {
    const o = await myOrder(c, i.orderId, true);
    if (o.status !== 'autorizado') throw conflict('O pagamento só abre depois que o vendedor autoriza a visita.');
    if (+windowStart(o.visitDate, o.period) <= +c.at) throw conflict('O horário da visita já passou. Combine outro com o vendedor.');
    const all = await c.tx.find('payments', { orderId: o.id });
    if (!all.some((p) => p.status === 'pendente' && p.method === i.method)) {
      if (all.some((p) => p.status === 'pendente')) for (const p of all) if (p.status === 'pendente') await c.tx.update('payments', p.id, { status: 'recusado' });
      const pid = c.id();
      const ch = await c.payments.createCharge({ key: `cobranca:${pid}`, orderCode: o.code, amountCents: o.priceCents, method: i.method });
      await c.tx.insert('payments', { id: pid, orderId: o.id, method: i.method, amountCents: o.priceCents, status: 'pendente', providerRef: ch.ref, pixCode: ch.pixCode, checkoutUrl: ch.checkoutUrl, createdAt: c.iso, confirmedAt: null });
    }
    return buyerView(c, o);
  }),
  /** Só existe no ambiente de teste. Em produção, quem confirma é o provedor de pagamento. */
  'orders.simulatePayment': op('logado', byOrder.extend({ approve: z.boolean() }), async (c, i) => {
    if (!c.config.testMode) throw forbidden();
    const o = await myOrder(c, i.orderId);
    const [p] = await c.tx.find('payments', { orderId: o.id, status: 'pendente' });
    if (!p) throw conflict('Nenhum pagamento em andamento.');
    await confirmPayment(c, p.providerRef, i.approve);
    return buyerView(c, await orderOf(c, o.id));
  }),
  'orders.acceptReport': op('logado', byOrder, async (c, i) => buyerView(c, await payOut(c, await myOrder(c, i.orderId, true), 'Laudo aceito pelo comprador'))),
  'orders.dispute': op('logado', byOrder.extend({ reason: text('o que você contesta, com detalhes', 15, 1000) }), async (c, i) => {
    const o = await myOrder(c, i.orderId, true);
    if (o.status === 'entregue' && o.releaseAt && o.releaseAt <= c.iso) throw conflict('O prazo de contestação terminou.');
    const n = await moveOrder(c, o, 'contestado');
    await c.tx.insert('disputes', { id: c.id(), orderId: o.id, reason: i.reason, status: 'aberta', resolution: null, createdAt: c.iso, resolvedAt: null });
    await c.notify(o.appraiserId!, 'Laudo contestado.', `O laudo ${o.code} está em nova análise. O repasse fica retido até a decisão.`, o.id);
    return buyerView(c, n);
  }),
  'orders.feedback': op('logado', byOrder.extend({ understood: z.enum(['Tudo', 'Quase tudo', 'Pouco']), decision: z.enum(['Compraria', 'Negociaria', 'Desistiria']), again: z.enum(['Sim', 'Talvez', 'Não']), price: z.enum(['Barato', 'Justo', 'Caro']) }), async (c, i) => {
    const o = await myOrder(c, i.orderId, true);
    if (!o.deliveredAt) throw conflict('A avaliação abre depois da entrega do laudo.');
    if (await c.tx.get('feedbacks', o.id)) throw conflict('Você já respondeu. Obrigado!');
    const { orderId, ...r } = i;
    await c.tx.insert('feedbacks', { id: orderId, ...r, createdAt: c.iso });
    return buyerView(c, o);
  }),

  'seller.view': op('publico', z.object({ token }), async (c, i) => {
    const o = await bySeller(c, i.token);
    const b = await c.tx.get('users', o.buyerId);
    const expired = +windowStart(o.visitDate, o.period) <= +c.at, open = o.status === 'criado' && !expired;
    // Os dados já informados só saem enquanto o convite espera resposta.
    return { sellerName: open ? o.sellerName : null, sellerPhone: open ? o.sellerPhone : null, address: open ? o.address : null, model: o.model, year: o.year, district: o.district, visitDate: o.visitDate, period: o.period, buyer: b?.name?.split(' ')[0] ?? 'O comprador', status: o.status, expired };
  }),
  'seller.respond': op('publico', z.discriminatedUnion('accept', [
    z.object({ token, accept: z.literal(true), name: fullName, phone, address: text('o endereço onde o carro está', 8, 160), privacy: z.literal(true, { error: 'É preciso concordar com o uso dos dados.' }) }),
    z.object({ token, accept: z.literal(false) }),
  ]), async (c, i) => {
    const o = await bySeller(c, i.token, true);
    if (o.status !== 'criado') throw conflict('Este convite já foi respondido ou cancelado.');
    if (+windowStart(o.visitDate, o.period) <= +c.at) throw conflict('O horário deste convite já passou.');
    if (i.accept) {
      await moveOrder(c, o, 'autorizado', { authorizedAt: c.iso, sellerName: i.name, sellerPhone: i.phone, address: i.address });
      await c.notify(o.buyerId, 'O vendedor autorizou a visita.', `${o.model}, ${dateBR(o.visitDate)}, ${PERIODS[o.period]}. Siga para o pagamento de ${brl(o.priceCents)}.`, o.id);
    } else {
      await moveOrder(c, o, 'recusado');
      await c.notify(o.buyerId, 'O vendedor recusou este horário.', 'Nada foi cobrado. Proponha outro horário ou cancele sem custo.', o.id);
    }
    return { accepted: i.accept };
  }),
};
