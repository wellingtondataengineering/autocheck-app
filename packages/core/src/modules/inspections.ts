import { base64ToBytes } from '../base64';
import { AppError, conflict, notFound } from '../errors';
import { digest, op, shortCode, type Actor } from '../kernel';
import { GROUPS, dayInSP } from '../rules';
import type { FileRow, ReportItem } from '../types';
import { byOrder, fileInput, id, itemInput, reportInput } from '../validation';
import { jobView, myJob } from './appraisers';
import { moveOrder } from './orders-state';
import { lastReport } from './reports';
import { z } from 'zod';

const MAGIC: Record<string, (b: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8,
  'image/png': (b) => b[0] === 0x89 && b[1] === 0x50,
  'image/webp': (b) => b[0] === 0x52 && b[8] === 0x57,
};
const editing = async (c: Actor, orderId: string) => {
  const o = await myJob(c, orderId, true);
  if (o.status !== 'em_inspecao') throw conflict('O checklist só pode ser alterado durante a inspeção.');
  return o;
};

export async function canSeeFile(c: Actor, f: FileRow): Promise<boolean> {
  if (f.ownerId === c.user.id || c.user.roles.includes('coordenacao')) return true;
  // O comprador vê o rosto do avaliador que vai até o carro. A foto do comprador não é mostrada a ninguém além da coordenação.
  if (f.kind === 'perfil') return (await c.tx.find('orders', { buyerId: c.user.id, appraiserId: f.ownerId }, { limit: 1 })).length > 0;
  if (!f.orderId || f.kind !== 'inspecao') return false;
  const o = await c.tx.get('orders', f.orderId);
  return !!o && o.buyerId === c.user.id && !!o.deliveredAt;
}

export const inspections = {
  /** Pode ser repetido sem efeito colateral: o app reenvia quando a conexão volta. */
  'jobs.start': op('avaliador', byOrder, async (c, i) => {
    const o = await myJob(c, i.orderId, true);
    if (o.status === 'em_inspecao') return { ok: true };
    if (!c.config.testMode && dayInSP(c.at) < o.visitDate) throw conflict('A inspeção só pode começar no dia da visita.');
    await moveOrder(c, o, 'em_inspecao', { startedAt: c.iso });
    await c.notify(o.buyerId, 'A inspeção começou.', `O avaliador está com o ${o.model}.`, o.id);
    return { ok: true };
  }),
  'jobs.saveItem': op('avaliador', itemInput, async (c, i) => {
    await editing(c, i.orderId);
    const key = `${i.orderId}:${i.groupKey}`, old = await c.tx.get('items', key);
    if (old) await c.tx.update('items', key, { status: i.status, note: i.note, updatedAt: c.iso });
    else await c.tx.insert('items', { id: key, ...i, updatedAt: c.iso });
    return { ok: true };
  }),
  'files.upload': op('logado', fileInput, async (c, i) => {
    const done = await c.tx.get('files', i.id);
    if (done) { if (done.ownerId !== c.user.id || done.sha256 !== i.sha256) throw conflict('Arquivo em conflito.'); return { id: i.id }; }
    const { base64, ...f } = i;
    const bytes = base64ToBytes(base64);
    if (!MAGIC[f.mime]!(bytes)) throw new AppError('imagem', 'O arquivo não é uma imagem válida.');
    if (digest(bytes) !== f.sha256) throw new AppError('arquivo_corrompido', 'A foto chegou incompleta. Envie de novo.');
    if (f.kind === 'inspecao') {
      if (!f.orderId || !f.groupKey) throw new AppError('dados_invalidos', 'Foto sem pedido ou item.');
      await editing(c, f.orderId);
      if ((await c.tx.find('files', { orderId: f.orderId, groupKey: f.groupKey })).length >= 8) throw conflict('Limite de 8 fotos por item.');
    } else {
      f.orderId = null; f.groupKey = null; if (f.kind === 'perfil') f.lat = f.lng = null;
      if ((await c.tx.find('files', { ownerId: c.user.id, kind: f.kind })).length >= 20) throw conflict(f.kind === 'perfil' ? 'Limite de fotos enviadas.' : 'Limite de documentos enviados.');
    }
    await c.blobs.put(f.id, base64, f.mime);
    await c.tx.insert('files', { ...f, ownerId: c.user.id, size: bytes.length, createdAt: c.iso });
    return { id: f.id };
  }),
  'files.remove': op('avaliador', byOrder.extend({ fileId: id }), async (c, i) => {
    await editing(c, i.orderId);
    const f = await c.tx.get('files', i.fileId);
    if (f && f.ownerId === c.user.id && f.orderId === i.orderId) {
      const used = (await c.tx.find('reports', { orderId: i.orderId })).some((r) => r.items.some((x) => x.fileIds.includes(f.id)));
      if (used) await c.tx.update('files', f.id, { groupKey: null }); // a versão antiga do laudo continua com a foto
      else { await c.tx.remove('files', f.id); c.after(() => c.blobs.remove(f.id)); }
    }
    return { ok: true };
  }),
  'files.get': op('logado', z.object({ fileId: id }), async (c, i) => {
    const f = await c.tx.get('files', i.fileId);
    if (!f || !(await canSeeFile(c, f))) throw notFound('Foto');
    const b = await c.blobs.get(f.id);
    if (!b) throw notFound('Foto');
    return { uri: `data:${b.mime};base64,${b.base64}` };
  }),
  'jobs.submit': op('avaliador', reportInput, async (c, i) => {
    const o = await myJob(c, i.orderId, true);
    const prev = await lastReport(c, o.id);
    if (o.status === 'em_revisao' && prev?.status === 'enviado') return jobView(c, o); // reenvio
    const items = await c.tx.find('items', { orderId: o.id }), files = await c.tx.find('files', { orderId: o.id, kind: 'inspecao' }, { orderBy: 'createdAt' });
    const snap: ReportItem[] = GROUPS.map((g) => {
      const it = items.find((x) => x.groupKey === g.key);
      if (!it) throw new AppError('incompleto', `Falta registrar: ${g.label}.`);
      const ph = files.filter((f) => f.groupKey === g.key).map((f) => f.id);
      if (it.status !== 'nv' && !ph.length) throw new AppError('incompleto', `Falta foto em: ${g.label}.`);
      if (it.status !== 'ok' && it.note.length < 5) throw new AppError('incompleto', `Descreva o que você viu em: ${g.label}.`);
      return { groupKey: g.key, status: it.status, note: it.note, fileIds: ph };
    });
    const { orderId, ...r } = i;
    const version = (prev?.version ?? 0) + 1;
    const contentHash = digest(JSON.stringify({ pedido: o.code, version, ...r, itens: snap.map((s) => ({ ...s, fotos: s.fileIds.map((f) => files.find((x) => x.id === f)!.sha256) })) }));
    const n = await moveOrder(c, o, 'em_revisao', { submittedAt: c.iso });
    await c.tx.insert('reports', { id: c.id(), orderId, version, status: 'enviado', ...r, items: snap, contentHash, verifyCode: shortCode(c, 10), historyText: null, reviewNote: null, reviewedBy: null, submittedAt: c.iso, reviewedAt: null });
    await c.notify(o.buyerId, 'Inspeção concluída.', 'O laudo está em revisão pela coordenação.', o.id);
    return jobView(c, n);
  }),
};
