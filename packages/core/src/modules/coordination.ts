import { z } from 'zod';
import { AppError, conflict, notFound } from '../errors';
import { op, type Ctx } from '../kernel';
import { dateBR } from '../rules';
import { byOrder, id, text } from '../validation';
import { addRole } from './identity';
import { moveOrder } from './orders-state';
import { orderOf } from './orders';
import { payOut, refundOrder } from './payments';
import { lastReport } from './reports';

const caseView = async (c: Ctx, orderId: string) => {
  const o = await orderOf(c, orderId);
  const { sellerToken: _t, ...rest } = o;
  const [d] = await c.tx.find('disputes', { orderId });
  return {
    ...rest, buyerName: (await c.tx.get('users', o.buyerId))?.name ?? null, appraiserName: o.appraiserId ? (await c.tx.get('appraisers', o.appraiserId))?.name ?? null : null,
    reports: await c.tx.find('reports', { orderId }, { orderBy: 'version', desc: true }), dispute: d ?? null,
    ledger: await c.tx.find('ledger', { orderId }, { orderBy: 'createdAt' }),
    trail: await c.tx.find('audit', { entityId: orderId }, { orderBy: 'createdAt' }),
  };
};
export type CaseView = Awaited<ReturnType<typeof caseView>>;

export const coordination = {
  'coord.summary': op('coordenacao', null, async (c) => {
    const all = await c.tx.find('orders', {}, { orderBy: 'createdAt', desc: true });
    const led = await c.tx.find('ledger', {}), fb = await c.tx.find('feedbacks', {});
    const sum = (a: string) => led.filter((l) => l.account === a).reduce((s, l) => s + l.amountCents, 0);
    const paid = all.filter((o) => o.paidAt), done = all.filter((o) => o.status === 'repassado');
    const stuck = (await c.tx.find('outbox', { processedAt: null })).filter((x) => x.attempts >= 5).length;
    return {
      appraisers: await Promise.all((await c.tx.find('appraisers', { status: 'pendente' }, { orderBy: 'createdAt' })).map(async ({ pixKey: _p, ...a }) => ({ ...a, photoFileId: (await c.tx.get('users', a.id))?.photoFileId ?? null }))),
      reviews: all.filter((o) => o.status === 'em_revisao').map((o) => o.id),
      disputes: all.filter((o) => o.status === 'contestado').map((o) => o.id),
      orders: all.slice(0, 200).map(({ id, code, model, year, district, status, visitDate, period, priceCents, submittedAt }) => ({ id, code, model, year, district, status, visitDate, period, priceCents, submittedAt })),
      money: { heldCents: 0 - sum('garantia'), paidOutCents: 0 - sum('repasse_avaliador'), revenueCents: 0 - sum('receita_autocheck'), refundedCents: 0 - sum('estorno_comprador'), balanced: led.reduce((s, l) => s + l.amountCents, 0) === 0 },
      pilot: {
        orders: all.length, paid: paid.length, done: done.length, perBuyer: paid.length ? paid.length / new Set(paid.map((o) => o.buyerId)).size : 0,
        answers: fb.length, understood: fb.filter((f) => f.understood === 'Tudo').length, again: fb.filter((f) => f.again === 'Sim').length, fair: fb.filter((f) => f.price !== 'Caro').length,
      },
      waitlist: (await c.tx.find('waitlist', {})).length, stuck,
    };
  }),
  'coord.case': op('coordenacao', byOrder, async (c, i) => caseView(c, i.orderId)),
  'coord.decideAppraiser': op('coordenacao', z.object({ userId: id, approve: z.boolean(), note: z.string().trim().max(400).default('') }), async (c, i) => {
    const a = await c.tx.get('appraisers', i.userId, true);
    if (!a) throw notFound('Avaliador');
    if (a.status !== 'pendente') throw conflict('Este cadastro já foi decidido.');
    if (a.id === c.user.id) throw conflict('Você não pode aprovar o próprio cadastro.');
    if (!i.approve && i.note.length < 5) throw new AppError('motivo', 'Explique o motivo da recusa.');
    await c.tx.update('appraisers', a.id, { status: i.approve ? 'aprovado' : 'recusado', reviewNote: i.note || null, decidedAt: c.iso });
    if (i.approve) await addRole(c, a.id, 'avaliador');
    await c.audit(i.approve ? 'avaliador_aprovado' : 'avaliador_recusado', a.id, { note: i.note });
    await c.notify(a.id, i.approve ? 'Cadastro aprovado.' : 'Cadastro não aprovado.', i.approve ? 'Você já pode aceitar inspeções.' : i.note);
    return { ok: true };
  }),
  'coord.review': op('coordenacao', byOrder.extend({ approve: z.boolean(), note: z.string().trim().max(1000).default(''), historyText: z.string().trim().max(2000).default('') }), async (c, i) => {
    const o = await orderOf(c, i.orderId, true);
    if (o.status !== 'em_revisao') throw conflict('Este laudo não está em revisão.');
    if (o.appraiserId === c.user.id || o.buyerId === c.user.id) throw conflict('Quem participa do pedido não pode revisar o laudo.');
    const r = (await lastReport(c, o.id))!;
    const seen = { reviewedBy: c.user.id, reviewedAt: c.iso };
    if (!i.approve) {
      if (i.note.length < 10) throw new AppError('motivo', 'Explique o que o avaliador precisa corrigir.');
      await c.tx.update('reports', r.id, { ...seen, status: 'devolvido', reviewNote: i.note });
      await moveOrder(c, o, 'em_inspecao');
      await c.notify(o.appraiserId!, 'A coordenação pediu um ajuste no laudo.', i.note, o.id);
      return caseView(c, o.id);
    }
    if (o.history && i.historyText.length < 10) throw new AppError('historico', 'O comprador pagou a consulta de histórico. Informe o resultado.');
    await c.tx.update('reports', r.id, { ...seen, status: 'validado', reviewNote: i.note || null, historyText: o.history ? i.historyText : null });
    const releaseAt = new Date(+c.at + c.config.disputeHours * 3600e3).toISOString();
    await moveOrder(c, o, 'entregue', { deliveredAt: c.iso, releaseAt });
    await c.notify(o.buyerId, 'Seu laudo está pronto.', `Leia com calma. Você pode contestar até ${dateBR(releaseAt)}.`, o.id);
    await c.notify(o.appraiserId!, 'Laudo validado.', 'O repasse sai quando o comprador aceitar ou quando terminar o prazo de contestação.', o.id);
    return caseView(c, o.id);
  }),
  'coord.resolve': op('coordenacao', byOrder.extend({ keepReport: z.boolean(), note: text('a decisão, com o motivo', 10, 1000) }), async (c, i) => {
    const o = await orderOf(c, i.orderId, true);
    if (o.status !== 'contestado') throw conflict('Este pedido não está em contestação.');
    if (o.appraiserId === c.user.id || o.buyerId === c.user.id) throw conflict('Quem participa do pedido não pode decidir a contestação.');
    const [d] = await c.tx.find('disputes', { orderId: o.id });
    await c.tx.update('disputes', d!.id, { status: i.keepReport ? 'laudo_mantido' : 'valor_devolvido', resolution: i.note, resolvedAt: c.iso });
    if (i.keepReport) { await payOut(c, o, 'Contestação: laudo mantido'); await c.notify(o.buyerId, 'Contestação analisada: laudo mantido.', i.note, o.id); }
    else await refundOrder(c, o, `Contestação aceita: ${i.note}`);
    return caseView(c, o.id);
  }),
  /** Avaliador faltou, vendedor desmarcou ou outro imprevisto. */
  'coord.refund': op('coordenacao', byOrder.extend({ reason: text('o motivo da devolução', 10, 400) }), async (c, i) => {
    await refundOrder(c, await orderOf(c, i.orderId, true), i.reason);
    return caseView(c, i.orderId);
  }),
};
