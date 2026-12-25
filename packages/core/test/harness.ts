import { randomBytes } from 'node:crypto';
import { MemoryStore, SAMPLE, createCore, sandboxPayments, silentMessenger, digest, base64ToBytes, GROUP_KEYS, type Config, type Deps, type Store } from './lib';
export function setup(cfg: Partial<Config> = {}, store: Store = new MemoryStore()) {
  const clock = { at: new Date('2026-12-24T12:00:00Z') };
  const messenger = silentMessenger(), payments = sandboxPayments(), mem = new Map<string, { base64: string; mime: string }>();
  const deps: Deps = {
    store, now: () => clock.at, random: (n) => new Uint8Array(randomBytes(n)), messenger, payments,
    blobs: { put: async (i, base64, mime) => { mem.set(i, { base64, mime }); }, get: async (i) => mem.get(i) ?? null, remove: async (i) => { mem.delete(i); } },
    config: { testMode: true, otpLimit: true, secret: 'segredo-de-teste', coordinatorPhones: ['11988880003'], disputeHours: 48, supportWhatsapp: null, ...cfg },
  };
  const core = createCore(deps);
  const pass = (h: number) => { clock.at = new Date(+clock.at + h * 3600e3); };
  const login = async (phone: string) => {
    const r = await core.call('auth.requestCode', null, { phone });
    return (await core.call('auth.verifyCode', null, { phone, code: r.testCode, signup: { name: 'Pessoa Teste', terms: true } })).access;
  };
  return { core, deps, clock, pass, login, messenger, payments, mem };
}
let k = 0;
export const uuid = () => `00000000-0000-4000-8000-${String(++k).padStart(12, '0')}`;
export const pic = (x: object) => ({ id: uuid(), sha256: digest(base64ToBytes(SAMPLE)), mime: 'image/jpeg', takenAt: '2026-12-24T12:00:00.000Z', base64: SAMPLE, ...x });
export const car = { name: 'Marina Souza', model: 'Honda Civic', year: 2016, km: 88000, district: 'Pinheiros', visitDate: '2026-12-26', period: 'manha', terms: true } as const;
export type W = ReturnType<typeof setup>;
export async function approved(w: W, phone = '11988880002') {
  const ev = await w.login(phone), co = await w.login('11988880003'), docs = [pic({ kind: 'documento' }), pic({ kind: 'documento' })];
  for (const d of docs) await w.core.call('files.upload', ev, d);
  await w.core.call('appraiser.register', ev, { name: 'Carlos Mendes', experience: '5 a 10 anos', specialty: 'Geral', area: 'Pinheiros', reach: 'Em toda a cidade', availability: ['Manhã'], equipment: ['Tenho scanner OBD-II'], pixKey: 'c@x.com', docFileIds: docs.map((d) => d.id), independent: true, protocol: true });
  await w.core.call('coord.decideAppraiser', co, { userId: (await w.core.call('me.get', ev)).id, approve: true });
  return { ev, co };
}
export async function paid(w: W, bu: string, extra: object = {}) {
  const o = await w.core.call('orders.create', bu, { ...car, ...extra });
  await w.core.call('seller.respond', null, { token: o.sellerToken, accept: true, name: 'Paulo Lima', phone: '11988880009', address: 'Rua Um, 100', privacy: true });
  await w.core.call('orders.pay', bu, { orderId: o.id, method: 'pix', policy: true });
  return w.core.call('orders.simulatePayment', bu, { orderId: o.id, approve: true });
}
export const final = { verdict: 'negociar', summary: 'Resumo suficiente para o comprador decidir.', repairMinCents: 100, repairMaxCents: 200 } as const;
export async function inspect(w: W, ev: string, orderId: string) {
  await w.core.call('jobs.start', ev, { orderId });
  for (const groupKey of GROUP_KEYS) {
    await w.core.call('jobs.saveItem', ev, { orderId, groupKey, status: 'ok' });
    await w.core.call('files.upload', ev, pic({ kind: 'inspecao', orderId, groupKey }));
  }
  return w.core.call('jobs.submit', ev, { orderId, ...final });
}
