import { z } from 'zod';
import { notFound } from '../errors';
import { op, type Ctx } from '../kernel';
import { VERDICTS, dateBR } from '../rules';
import type { Order, Report } from '../types';

export async function lastReport(c: Ctx, orderId: string): Promise<Report | null> {
  const [r] = await c.tx.find('reports', { orderId }, { orderBy: 'version', desc: true, limit: 1 });
  return r ?? null;
}
/** O comprador só vê o laudo depois que a coordenação valida. */
export async function reportFor(c: Ctx, o: Order) {
  if (!o.deliveredAt) return null;
  const [r] = await c.tx.find('reports', { orderId: o.id, status: 'validado' }, { orderBy: 'version', desc: true, limit: 1 });
  return r ?? null;
}
export const reports = {
  'report.verify': op('publico', z.object({ code: z.string().trim().transform((v) => v.toUpperCase()) }), async (c, i) => {
    const [r] = await c.tx.find('reports', { verifyCode: i.code, status: 'validado' });
    if (!r) throw notFound('Laudo');
    const o = (await c.tx.get('orders', r.orderId))!;
    return { code: o.code, model: o.model, year: o.year, date: dateBR(r.submittedAt), verdict: VERDICTS[r.verdict], version: r.version, contentHash: r.contentHash };
  }),
};
