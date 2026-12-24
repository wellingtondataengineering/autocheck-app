import { File, Directory, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

/** Dados pequenos, leitura imediata. */
export const kv = {
  get: (k: string): string | null => Storage.getItemSync(k),
  set: (k: string, v: string) => Storage.setItemSync(k, v),
  del: (k: string) => { Storage.removeItemSync(k); },
};
const dir = () => { const d = new Directory(Paths.document, 'fotos'); if (!d.exists) d.create({ intermediates: true }); return d; };
const file = (k: string) => new File(dir(), k.replace(/[^\w-]/g, '_'));
/** Fotos: ficam na pasta privada do app. */
export const big = {
  get: async (k: string): Promise<string | null> => { const f = file(k); return f.exists ? f.text() : null; },
  set: async (k: string, v: string) => { const f = file(k); if (f.exists) f.delete(); f.create(); f.write(v); },
  del: async (k: string) => { const f = file(k); if (f.exists) f.delete(); },
};
export const withLock = <T>(_name: string, fn: () => Promise<T>): Promise<T> => fn();
