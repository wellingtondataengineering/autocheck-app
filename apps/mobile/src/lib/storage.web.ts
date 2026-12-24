const mem = new Map<string, string>();
export const kv = {
  get: (k: string): string | null => { try { return localStorage.getItem(`ac:${k}`); } catch { return mem.get(k) ?? null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(`ac:${k}`, v); } catch { mem.set(k, v); } },
  del: (k: string) => { try { localStorage.removeItem(`ac:${k}`); } catch { mem.delete(k); } },
};
let db: Promise<IDBDatabase> | null = null;
const open = () => (db ??= new Promise((ok, no) => {
  const r = indexedDB.open('autocheck', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('fotos');
  r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); };
}));
const run = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> => {
  const t = (await open()).transaction('fotos', mode);
  return new Promise((ok, no) => { const q = fn(t.objectStore('fotos')); t.oncomplete = () => ok(q.result as T); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
};
export const big = {
  get: async (k: string): Promise<string | null> => (await run<string | undefined>('readonly', (s) => s.get(k))) ?? null,
  set: async (k: string, v: string): Promise<void> => { await run('readwrite', (s) => s.put(v, k)); },
  del: async (k: string): Promise<void> => { await run('readwrite', (s) => s.delete(k)); },
};
/** Evita que duas abas gravem ao mesmo tempo. */
export const withLock = <T>(name: string, fn: () => Promise<T>): Promise<T> =>
  (typeof navigator !== 'undefined' && navigator.locks ? (navigator.locks.request(`ac-${name}`, fn) as Promise<T>) : fn());
