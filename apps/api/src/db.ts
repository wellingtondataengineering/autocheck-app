import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Store, TableName, Tx } from '@autocheck/core';
import pg from 'pg';

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
export interface Db { tx<R>(fn: (q: Query) => Promise<R>): Promise<R>; exec(sql: string): Promise<unknown>; close(): Promise<void> }

export function postgres(url: string, max = 10): Db {
  const pool = new pg.Pool({ connectionString: url, max, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30_000, statement_timeout: 15_000 });
  pool.on('error', (e) => console.error(JSON.stringify({ nivel: 'erro', msg: 'conexao_banco', erro: e.message })));
  return {
    async tx(fn) {
      const cl = await pool.connect();
      let broken: Error | undefined;
      try {
        await cl.query('BEGIN');
        const r = await fn((s, p) => cl.query(s, p));
        await cl.query('COMMIT');
        return r;
      } catch (e) { await cl.query('ROLLBACK').catch((x: Error) => { broken = x; }); throw e; } finally { cl.release(broken); }
    },
    exec: (s) => pool.query(s), close: () => pool.end(),
  };
}
/** Postgres embutido, para desenvolver e testar sem instalar nada. */
export async function embedded(dir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir) mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  return { tx: (fn) => db.transaction((t) => fn((s, p) => t.query(s, p as any[]))) as any, exec: (s) => db.exec(s), close: () => db.close() };
}

export async function migrate(db: Db, dir: string) {
  await db.exec('CREATE TABLE IF NOT EXISTS migracoes (nome text PRIMARY KEY, em timestamptz NOT NULL DEFAULT now())');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    const done = await db.tx(async (q) => (await q('SELECT 1 FROM migracoes WHERE nome = $1', [f])).rows.length > 0);
    // Uma única instrução múltipla é atômica: se falhar no meio, nada fica aplicado.
    if (!done) await db.exec(`BEGIN; SELECT pg_advisory_xact_lock(4501); ${readFileSync(join(dir, f), 'utf8')}; INSERT INTO migracoes (nome) VALUES ('${f.replace(/'/g, '')}'); COMMIT;`);
  }
}

const JSONB = new Set(['roles', 'availability', 'equipment', 'docFileIds', 'items', 'payload', 'data']);
const TABLES = new Set<string>(['users', 'otps', 'sessions', 'appraisers', 'orders', 'payments', 'ledger', 'items', 'files', 'reports', 'disputes', 'feedbacks', 'notifications', 'outbox', 'audit', 'waitlist']);
const snake = (k: string) => { if (!/^[a-zA-Z0-9]+$/.test(k)) throw new Error('Coluna inválida'); return k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`); };
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const table = (t: string) => { if (!TABLES.has(t)) throw new Error('Tabela inválida'); return t; };
const out = (k: string, v: unknown) => (JSONB.has(k) ? JSON.stringify(v) : v);
const row = (r: Record<string, unknown>): any => Object.fromEntries(Object.entries(r).map(([k, v]) => {
  const c = camel(k);
  if (v instanceof Date) return [c, v.toISOString()];
  if (c.endsWith('Cents') && v !== null) return [c, Number(v)];
  return [c, v];
}));

export function pgStore(db: Db): Store {
  return {
    tx: (fn) => db.tx((q) => {
      const tx: Tx = {
        get: async (t, id, lock) => { const r = (await q(`SELECT * FROM ${table(t)} WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id])).rows[0]; return r ? row(r) : null; },
        find: async (t: TableName, where: object, o: any = {}) => {
          const p: unknown[] = [];
          const w = Object.entries(where).filter(([, v]) => v !== undefined).map(([k, v]) => {
            if (v === null) return `${snake(k)} IS NULL`;
            if (Array.isArray(v)) { if (!v.length) return 'false'; return `${snake(k)} IN (${v.map((x) => `$${p.push(x)}`).join(',')})`; }
            return `${snake(k)} = $${p.push(v)}`;
          });
          const sql = `SELECT * FROM ${table(t)}${w.length ? ` WHERE ${w.join(' AND ')}` : ''}${o.orderBy ? ` ORDER BY ${snake(o.orderBy)} ${o.desc ? 'DESC' : 'ASC'}` : ''}${o.limit ? ` LIMIT ${Number(o.limit)}` : ''}`;
          return (await q(sql, p)).rows.map(row);
        },
        insert: async (t, r) => {
          const ks = Object.keys(r);
          return row((await q(`INSERT INTO ${table(t)} (${ks.map(snake).join(',')}) VALUES (${ks.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, ks.map((k) => out(k, (r as any)[k])))).rows[0]!);
        },
        update: async (t, id, patch) => {
          const ks = Object.keys(patch).filter((k) => (patch as any)[k] !== undefined);
          const r = (await q(`UPDATE ${table(t)} SET ${ks.map((k, i) => `${snake(k)} = $${i + 2}`).join(',')} WHERE id = $1 RETURNING *`, [id, ...ks.map((k) => out(k, (patch as any)[k]))])).rows[0];
          if (!r) throw new Error(`${t} ${id} não existe`);
          return row(r);
        },
        remove: async (t, id) => { await q(`DELETE FROM ${table(t)} WHERE id = $1`, [id]); },
      };
      return fn(tx);
    }),
  };
}
