import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BlobStore } from '@autocheck/core';
/** Fotos em disco, fora da pasta pública. Em produção, troque por um bucket privado com a mesma interface. */
export function diskBlobs(dir: string): BlobStore {
  const path = (id: string) => { if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Arquivo inválido'); return join(dir, id); };
  return {
    async put(id, base64, mime) { await mkdir(dir, { recursive: true }); const p = path(id); await writeFile(`${p}.tmp`, JSON.stringify({ base64, mime })); await rename(`${p}.tmp`, p); },
    async get(id) { try { return JSON.parse(await readFile(path(id), 'utf8')); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null; throw e; } },
    async remove(id) { await rm(path(id), { force: true }); },
  };
}
