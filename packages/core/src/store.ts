import type { TableName, Tables } from './types';

export type Where<T> = { [K in keyof T]?: T[K] | T[K][] };
export interface FindOpts<T> { orderBy?: keyof T & string; desc?: boolean; limit?: number }
export interface Tx {
  /** lock=true segura a linha até o fim da transação (SELECT ... FOR UPDATE). */
  get<T extends TableName>(t: T, id: string, lock?: boolean): Promise<Tables[T] | null>;
  find<T extends TableName>(t: T, where: Where<Tables[T]>, opts?: FindOpts<Tables[T]>): Promise<Tables[T][]>;
  insert<T extends TableName>(t: T, row: Tables[T]): Promise<Tables[T]>;
  update<T extends TableName>(t: T, id: string, patch: Partial<Tables[T]>): Promise<Tables[T]>;
  remove(t: TableName, id: string): Promise<void>;
}
export interface Store { tx<R>(fn: (tx: Tx) => Promise<R>): Promise<R> }

export type Snapshot = Partial<Record<TableName, Record<string, any>>>;
export interface SnapshotIO { load(): Snapshot | null; save(s: Snapshot): void }

/** Guarda tudo em memória; com `io`, grava no aparelho a cada transação. Usado nos testes e no modo sem servidor. */
export class MemoryStore implements Store {
  private data: Snapshot = {};
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private io?: SnapshotIO) {}

  tx<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
    const run = async () => {
      const base = this.io ? (this.io.load() ?? {}) : this.data;
      const work: Snapshot = JSON.parse(JSON.stringify(base));
      const before = JSON.stringify(work);
      const r = await fn(this.make(work));
      if (JSON.stringify(work) !== before) {
        if (this.io) this.io.save(work);
        else this.data = work;
      }
      return r;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  private make(d: Snapshot): Tx {
    const tb = (t: TableName) => (d[t] ??= {});
    const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
    return {
      get: async (t, id) => { const r = tb(t)[id]; return r ? copy(r) : null; },
      find: async (t, where, o = {}) => {
        let rows = Object.values(tb(t)).filter((r) =>
          Object.entries(where).every(([k, v]) => (Array.isArray(v) ? v.includes(r[k]) : r[k] === v)));
        const by = o.orderBy;
        if (by) rows = rows.sort((a, b) => (a[by] < b[by] ? -1 : a[by] > b[by] ? 1 : 0) * (o.desc ? -1 : 1));
        return copy(o.limit ? rows.slice(0, o.limit) : rows);
      },
      insert: async (t, row) => {
        const id = (row as { id: string }).id;
        if (tb(t)[id]) throw new Error(`Chave repetida em ${t}`);
        tb(t)[id] = copy(row);
        return copy(row);
      },
      update: async (t, id, patch) => {
        const cur = tb(t)[id];
        if (!cur) throw new Error(`${t} ${id} não existe`);
        Object.assign(cur, copy(patch));
        return copy(cur);
      },
      remove: async (t, id) => { delete tb(t)[id]; },
    };
  }
}
