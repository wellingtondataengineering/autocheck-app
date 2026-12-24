import { AppError, MemoryStore, TEST_ACCOUNTS, buildRequest, createCore, sandboxPayments, seed, silentMessenger, type OpInput, type OpName, type OpOutput, type Store } from '@autocheck/core';
import { getRandomBytes } from 'expo-crypto';
import { big, kv, withLock } from './storage';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
/** Sem servidor configurado, as mesmas regras rodam no aparelho e os dados não saem dele. */
export const IS_LOCAL = !API_URL;
export class OfflineError extends Error { constructor() { super('Sem conexão. Tente de novo quando a internet voltar.'); this.name = 'OfflineError'; } }
type Raw = <K extends OpName>(name: K, token: string | null, input?: OpInput<K>) => Promise<OpOutput<K>>;

const http: Raw = async (name, token, input) => {
  const r = buildRequest(name, (input ?? {}) as Record<string, unknown>);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), name === 'files.upload' ? 60_000 : 20_000);
  let res: Response, body: any;
  try {
    res = await fetch(API_URL + r.url, { method: r.method, signal: ctl.signal, headers: { ...(r.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: r.body ? JSON.stringify(r.body) : undefined });
    body = await res.json().catch(() => null);
  } catch { throw new OfflineError(); } finally { clearTimeout(t); }
  if (!res.ok) throw new AppError(body?.codigo ?? 'erro', body?.mensagem ?? 'O servidor não respondeu como esperado. Tente de novo.', res.status);
  return body;
};

function makeLocal(): Raw {
  let secret = kv.get('segredo');
  if (!secret) { secret = Array.from(getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join(''); kv.set('segredo', secret); }
  const base = new MemoryStore({ load: () => { const s = kv.get('banco'); return s ? JSON.parse(s) : null; }, save: (s) => kv.set('banco', JSON.stringify(s)) });
  const store: Store = { tx: (fn) => withLock('banco', () => base.tx(fn)) };
  const core = createCore({
    store, now: () => new Date(), random: (n) => getRandomBytes(n), messenger: silentMessenger(), payments: sandboxPayments(),
    blobs: { put: (i, base64, mime) => big.set(`f_${i}`, JSON.stringify({ base64, mime })), get: async (i) => { const s = await big.get(`f_${i}`); return s ? JSON.parse(s) : null; }, remove: (i) => big.del(`f_${i}`) },
    config: { testMode: true, otpLimit: false, secret, coordinatorPhones: [TEST_ACCOUNTS[2].phone], disputeHours: 48, supportWhatsapp: null },
  });
  let ready: Promise<unknown> | null = null;
  const boot = () => (ready ??= withLock('exemplos', () => seed(core.deps)).then(() => core.tick()).catch((e) => { ready = null; throw e; }));
  setInterval(() => { if (ready) core.tick().catch(() => undefined); }, 15_000);
  return async (name, token, input) => { await boot(); return core.call(name, token, input); };
}
let local: Raw | null = null;
export const raw: Raw = (name, token, input) => (IS_LOCAL ? (local ??= makeLocal()) : http)(name, token, input);
