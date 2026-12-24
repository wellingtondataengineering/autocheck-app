import { AppError, type GroupKey, type ItemStatus, type Job, type OpInput, type OpName, type OpOutput, type Verdict } from '@autocheck/core';
import { useSyncExternalStore } from 'react';
import { OfflineError } from './gateway';
import { big, kv } from './storage';

export interface DraftItem { status: ItemStatus | null; note: string; dirty: boolean }
export interface DraftPhoto { id: string; group: GroupKey; sha256: string; takenAt: string; lat: number | null; lng: number | null; sent: boolean; removed: boolean }
export interface Draft {
  orderId: string; started: boolean; items: Partial<Record<GroupKey, DraftItem>>; photos: DraftPhoto[];
  report: { verdict: Verdict | null; summary: string; min: string; max: string; next: string };
}
export type SyncState = 'ok' | 'enviando' | 'sem_internet' | 'erro';
type Call = <K extends OpName>(name: K, input?: OpInput<K>) => Promise<OpOutput<K>>;

/** O rascunho é gravado no aparelho a cada toque. O envio acontece depois, quando houver internet. */
const mem = new Map<string, Draft>(), status = new Map<string, { s: SyncState; msg?: string }>(), subs = new Set<() => void>(), running = new Map<string, Promise<boolean>>();
let ver = 0;
const ping = () => { ver++; subs.forEach((f) => f()); };
const K = (id: string) => `rascunho:${id}`;
const index = (): string[] => JSON.parse(kv.get('rascunhos') ?? '[]');
export const photoKey = (id: string) => `r_${id}`;

export function getDraft(id: string): Draft | null {
  if (!mem.has(id)) { const s = kv.get(K(id)); if (!s) return null; mem.set(id, JSON.parse(s)); }
  return mem.get(id)!;
}
function put(d: Draft) {
  mem.set(d.orderId, d); kv.set(K(d.orderId), JSON.stringify(d));
  const ix = index(); if (!ix.includes(d.orderId)) kv.set('rascunhos', JSON.stringify([...ix, d.orderId]));
  ping();
}
export const edit = (id: string, fn: (d: Draft) => Draft) => { const d = getDraft(id); if (d) put(fn(d)); };
export function openDraft(j: Job): Draft {
  const old = getDraft(j.id);
  if (old) return old;
  const d: Draft = {
    orderId: j.id, started: j.status === 'em_inspecao', items: {}, photos: j.files.filter((f) => f.groupKey).map((f) => ({ id: f.id, group: f.groupKey!, sha256: f.sha256, takenAt: f.takenAt, lat: null, lng: null, sent: true, removed: false })),
    report: { verdict: j.report?.verdict ?? null, summary: j.report?.summary ?? '', min: j.report?.repairMinCents ? String(j.report.repairMinCents / 100) : '', max: j.report?.repairMaxCents ? String(j.report.repairMaxCents / 100) : '', next: j.report?.nextSteps ?? '' },
  };
  for (const i of j.items) d.items[i.groupKey] = { status: i.status, note: i.note, dirty: false };
  put(d); return d;
}
export async function dropDraft(id: string) {
  const d = getDraft(id); mem.delete(id); kv.del(K(id)); status.delete(id); kv.set('rascunhos', JSON.stringify(index().filter((x) => x !== id))); ping();
  for (const p of d?.photos ?? []) await big.del(photoKey(p.id));
}
export async function clearDrafts() { for (const id of index()) await dropDraft(id); }
export const hasPending = () => index().some((id) => pendingOf(getDraft(id)) > 0);
export const pendingOf = (d: Draft | null) => !d ? 0 : d.photos.filter((p) => p.removed || !p.sent).length + Object.values(d.items).filter((i) => i!.dirty && i!.status).length;
export const useDraft = (id: string) => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver, () => ver); return { draft: getDraft(id), sync: status.get(id) ?? { s: 'ok' as SyncState } }; };

/** Pode ser chamado quantas vezes for: cada envio é repetível sem duplicar. Devolve true quando não falta nada. */
export function sync(id: string, call: Call): Promise<boolean> {
  const now = running.get(id); if (now) return now;
  const set = (s: SyncState, msg?: string) => { status.set(id, { s, msg }); ping(); };
  const job = (async () => {
    if (!getDraft(id)?.started) return false;
    try {
      while (pendingOf(getDraft(id))) {
        set('enviando');
        await call('jobs.start', { orderId: id });
        const d = getDraft(id)!;
        for (const [g, i] of Object.entries(d.items) as [GroupKey, DraftItem][]) if (i.dirty && i.status) {
          await call('jobs.saveItem', { orderId: id, groupKey: g, status: i.status, note: i.note });
          edit(id, (x) => { const c = x.items[g]; return c && c.status === i.status && c.note === i.note ? { ...x, items: { ...x.items, [g]: { ...c, dirty: false } } } : x; });
        }
        for (const p of d.photos) {
          if (p.removed) { await call('files.remove', { orderId: id, fileId: p.id }); await big.del(photoKey(p.id)); edit(id, (x) => ({ ...x, photos: x.photos.filter((y) => y.id !== p.id) })); }
          else if (!p.sent) {
            const base64 = await big.get(photoKey(p.id));
            if (!base64) { edit(id, (x) => ({ ...x, photos: x.photos.filter((y) => y.id !== p.id) })); continue; }
            await call('files.upload', { id: p.id, orderId: id, kind: 'inspecao', groupKey: p.group, sha256: p.sha256, mime: 'image/jpeg', takenAt: p.takenAt, lat: p.lat, lng: p.lng, base64 });
            edit(id, (x) => ({ ...x, photos: x.photos.map((y) => (y.id === p.id ? { ...y, sent: true } : y)) }));
          }
        }
      }
      set('ok'); return true;
    } catch (e) {
      if (e instanceof OfflineError || (e instanceof AppError && e.status >= 500)) set('sem_internet'); else set('erro', (e as Error).message);
      return false;
    }
  })();
  // Limpa só depois de registrar: um envio que termina na hora não pode ficar marcado como "em andamento".
  running.set(id, job);
  void job.finally(() => { if (running.get(id) === job) running.delete(id); });
  return job;
}
export const syncAll = async (call: Call) => { for (const id of index()) if (pendingOf(getDraft(id))) await sync(id, call); };
