import { z } from 'zod';
import { AppError, conflict, notFound } from '../errors';
import { op, type Actor, type Ctx } from '../kernel';
import { dayInSP, windowStart } from '../rules';
import type { Order } from '../types';
import { appraiserForm, byOrder, text } from '../validation';
import { lastReport } from './reports';
import { moveOrder } from './orders-state';
import { orderOf } from './orders';
import { PIX_HOLD_HOURS, refundOrder } from './payments';

export async function myJob(c: Actor, id: string, lock = false) {
  const o = await orderOf(c, id, lock);
  if (o.appraiserId !== c.user.id) throw notFound('Inspeção');
  return o;
}
export async function jobView(c: Ctx, o: Order) {
  const b = await c.tx.get('users', o.buyerId);
  const r = await lastReport(c, o.id);
  return {
    id: o.id, code: o.code, status: o.status, model: o.model, year: o.year, km: o.km, plate: o.plate, adUrl: o.adUrl, district: o.district,
    visitDate: o.visitDate, period: o.period, payoutCents: o.payoutCents, closedAt: o.closedAt, releaseAt: o.releaseAt, deliveredAt: o.deliveredAt, closeReason: o.closeReason,
    address: o.address, sellerName: o.sellerName, sellerPhone: ['aceito', 'em_inspecao'].includes(o.status) ? o.sellerPhone : null, buyer: b?.name?.split(' ')[0] ?? 'Comprador',
    items: await c.tx.find('items', { orderId: o.id }),
    files: (await c.tx.find('files', { orderId: o.id, kind: 'inspecao' }, { orderBy: 'createdAt' })).map(({ id, groupKey, sha256, takenAt }) => ({ id, groupKey, sha256, takenAt })),
    report: r && { version: r.version, status: r.status, reviewNote: r.reviewNote, verdict: r.verdict, summary: r.summary, repairMinCents: r.repairMinCents, repairMaxCents: r.repairMaxCents, nextSteps: r.nextSteps },
  };
}
export type Job = Awaited<ReturnType<typeof jobView>>;

export const appraisers = {
  'appraiser.register': op('logado', appraiserForm, async (c, i) => {
    const old = await c.tx.get('appraisers', c.user.id, true);
    if (old && old.status !== 'recusado') throw conflict('Seu cadastro já foi enviado.');
    const docs = await c.tx.find('files', { id: i.docFileIds, ownerId: c.user.id, kind: 'documento' });
    if (docs.length !== new Set(i.docFileIds).size || docs.length < 2) throw new AppError('documentos', 'Envie o documento e um comprovante de experiência.');
    const { independent: _i, protocol: _p, ...f } = i;
    const row = { ...f, status: 'pendente' as const, pixChangedAt: null, reviewNote: null, createdAt: c.iso, decidedAt: null };
    if (old) await c.tx.update('appraisers', c.user.id, row); else await c.tx.insert('appraisers', { id: c.user.id, ...row });
    await c.tx.update('users', c.user.id, { name: i.name });
    await c.audit('avaliador_cadastro', c.user.id, { independencia: true, protocolo: true });
    return { status: 'pendente' as const };
  }),
  'appraiser.me': op('logado', null, async (c) => {
    const a = await c.tx.get('appraisers', c.user.id);
    if (!a) return null;
    const done = await c.tx.find('orders', { appraiserId: c.user.id, status: 'repassado' });
    const month = dayInSP(c.at).slice(0, 7);
    const held = await c.tx.find('orders', { appraiserId: c.user.id, status: ['em_revisao', 'entregue', 'contestado'] });
    return {
      ...a, jobsDone: done.length, heldCents: held.reduce((s, o) => s + o.payoutCents, 0),
      monthCents: done.filter((o) => dayInSP(new Date(o.closedAt!)).startsWith(month)).reduce((s, o) => s + o.payoutCents, 0),
    };
  }),
  'appraiser.setPix': op('avaliador', z.object({ pixKey: text('a chave Pix', 5, 80) }), async (c, i) => {
    const busy = await c.tx.find('orders', { appraiserId: c.user.id, status: ['entregue', 'contestado'] });
    if (busy.length) throw conflict('Há repasse a caminho. Troque a chave depois que ele for concluído.');
    await c.tx.update('appraisers', c.user.id, { pixKey: i.pixKey, pixChangedAt: c.iso });
    await c.audit('pix_alterado', c.user.id);
    await c.notify(c.user.id, 'Sua chave Pix foi alterada.', 'Se não foi você, saia de todos os aparelhos e fale com a coordenação.');
    return { ok: true, holdHours: PIX_HOLD_HOURS };
  }),
  'jobs.open': op('avaliador', null, async (c) => (await c.tx.find('orders', { status: 'pago' }, { orderBy: 'visitDate' }))
    .filter((o) => o.buyerId !== c.user.id && +windowStart(o.visitDate, o.period) > +c.at)
    .map(({ id, model, year, km, district, visitDate, period, payoutCents }) => ({ id, model, year, km, district, visitDate, period, payoutCents }))),
  'jobs.mine': op('avaliador', null, async (c) => {
    const list = await c.tx.find('orders', { appraiserId: c.user.id }, { orderBy: 'visitDate', desc: true, limit: 100 });
    return Promise.all(list.map((o) => jobView(c, o)));
  }),
  'jobs.accept': op('avaliador', byOrder.extend({ noConflict: z.literal(true, { error: 'Declare que não há conflito de interesse.' }) }), async (c, i) => {
    const o = await orderOf(c, i.orderId, true);
    if (o.status !== 'pago') throw conflict('Outro avaliador já aceitou esta inspeção.');
    if (o.buyerId === c.user.id) throw conflict('Você não pode avaliar um carro que você mesmo quer comprar.');
    if (o.sellerPhone === c.user.phone) throw conflict('Você não pode avaliar um carro que está vendendo.');
    if (+windowStart(o.visitDate, o.period) <= +c.at) throw conflict('O horário desta visita já passou.');
    const same = await c.tx.find('orders', { appraiserId: c.user.id, visitDate: o.visitDate, period: o.period, status: ['aceito', 'em_inspecao'] });
    if (same.length >= 2) throw conflict('Você já tem 2 inspeções neste período.');
    const n = await moveOrder(c, o, 'aceito', { appraiserId: c.user.id, acceptedAt: c.iso });
    await c.audit('sem_conflito_declarado', o.id);
    await c.notify(o.buyerId, 'Avaliador confirmado.', `${(await c.tx.get('appraisers', c.user.id))!.name} fará a inspeção do ${o.model}.`, o.id);
    return jobView(c, n);
  }),
  'jobs.release': op('avaliador', byOrder, async (c, i) => {
    const o = await myJob(c, i.orderId, true);
    const n = await moveOrder(c, o, 'pago', { appraiserId: null, acceptedAt: null });
    await c.notify(o.buyerId, 'Estamos buscando outro avaliador.', 'O anterior precisou desistir. Se ninguém aceitar até o horário, você recebe tudo de volta.', n.id);
    return { ok: true };
  }),
  'jobs.noAccess': op('avaliador', byOrder.extend({ reason: text('o que aconteceu no local', 10, 400) }), async (c, i) => {
    await refundOrder(c, await myJob(c, i.orderId, true), `Sem acesso ao carro: ${i.reason}`);
    return { ok: true };
  }),
};
