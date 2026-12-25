import { createHmac } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GROUP_KEYS, ROUTES, TEST_ACCOUNTS, base64ToBytes, buildRequest, dayInSP, digest, type OpName } from '../../../packages/core/src/index';
import { SAMPLE_PHOTO } from '../../../packages/core/src/sample-photo';
import { loadConfig } from '../src/config';
import { embedded, postgres } from '../src/db';
import { buildServer } from '../src/server';

let s: Awaited<ReturnType<typeof buildServer>>, base = '';
const cfg = loadConfig({ DATA_DIR: mkdtempSync(join(tmpdir(), 'ac-')), WEBHOOK_SECRET: 'w'.repeat(40) });
beforeAll(async () => {
  const db = process.env.TEST_DATABASE_URL ? postgres(process.env.TEST_DATABASE_URL) : await embedded();
  s = await buildServer(cfg, { db, authLimit: 1000 }); await s.app.listen(0, '127.0.0.1'); base = (await s.app.getUrl()).replace('[::1]', '127.0.0.1');
});
afterAll(() => s?.app.close());
async function call(name: OpName, token: string | null, input: Record<string, unknown> = {}): Promise<any> {
  const r = buildRequest(name, input);
  const x = await fetch(base + r.url, { method: r.method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: r.body && JSON.stringify(r.body) });
  const j = await x.json(); if (!x.ok) throw Object.assign(new Error(j.mensagem), { status: x.status }); return j;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const login = async (phone: string) => { await s.db.exec(`UPDATE otps SET last_sent_at = now() - interval '1 hour', sent_count = 0 WHERE id = '${phone}'`); const { testCode } = await call('auth.requestCode', null, { phone }); return (await call('auth.verifyCode', null, { phone, code: testCode, signup: { name: 'Pessoa Teste', terms: true } })).access as string; };
const N = (i: number) => TEST_ACCOUNTS[i]!.phone;
let k = 0; const pic = (x: object) => ({ id: `10000000-0000-4000-8000-${String(++k).padStart(12, '0')}`, kind: 'inspecao', sha256: digest(base64ToBytes(SAMPLE_PHOTO)), mime: 'image/jpeg', takenAt: new Date().toISOString(), base64: SAMPLE_PHOTO, ...x });
const newOrder = async (bu: string) => {
  const o = await call('orders.create', bu, { name: 'Ana Prado', model: 'Toyota Corolla', year: 2019, km: 50000, district: 'Butantã', visitDate: dayInSP(new Date(Date.now() + 2 * 864e5)), period: 'tarde', terms: true });
  await call('seller.respond', null, { token: o.sellerToken, accept: true, name: 'Paulo Lima', phone: '11900000009', address: 'Rua Dois, 200', privacy: true });
  return call('orders.pay', bu, { orderId: o.id, method: 'pix', policy: true });
};
const hook = (body: string, sig?: string) => fetch(`${base}/webhooks/pagamento`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Assinatura': sig ?? createHmac('sha256', cfg.webhookSecret).update(body).digest('hex') }, body });

describe('API com Postgres', () => {
  it('atende todas as rotas do contrato', async () => {
    for (const n of Object.keys(ROUTES) as OpName[]) {
      const r = buildRequest(n, { orderId: 'x', token: 'x', groupKey: 'x', id: 'x', fileId: 'x', userId: 'x', code: 'x' });
      const t = await (await fetch(base + r.url, { method: r.method, headers: { 'Content-Type': 'application/json' }, body: r.body && JSON.stringify(r.body) })).json();
      expect(t.codigo === 'requisicao', `${n} sem rota`).toBe(false);
    }
  });
  it('fluxo inteiro por HTTP, com o webhook confirmando o pagamento', async () => {
    const bu = await login('11900000010'), ev = await login(N(1)), co = await login(N(2)), o = await newOrder(bu);
    const { rows: [p] } = await s.db.tx((q) => q('SELECT provider_ref FROM payments WHERE order_id = $1', [o.id])), body = JSON.stringify({ referencia: p!.provider_ref, situacao: 'aprovado' });
    expect((await hook(body, 'ab'.repeat(32))).status).toBe(401); expect((await call('orders.get', bu, { orderId: o.id })).status).toBe('autorizado');
    const rs = await Promise.all([hook(body), hook(body), hook(body)]); expect(rs.map((r) => r.status)).toEqual([200, 200, 200]);
    expect((await call('orders.get', bu, { orderId: o.id })).status).toBe('pago');
    await call('jobs.accept', ev, { orderId: o.id, noConflict: true }); await call('jobs.start', ev, { orderId: o.id });
    for (const groupKey of GROUP_KEYS) { await call('jobs.saveItem', ev, { orderId: o.id, groupKey, status: 'ok' }); await call('files.upload', ev, pic({ orderId: o.id, groupKey })); }
    await call('jobs.submit', ev, { orderId: o.id, verdict: 'comprar', summary: 'Carro sem pontos críticos no dia da visita.' }); await call('coord.review', co, { orderId: o.id, approve: true });
    const d = await call('orders.get', bu, { orderId: o.id }); expect(d.report.items[0].fileIds).toHaveLength(1); expect(d.priceCents).toBe(45000);
    await call('orders.acceptReport', bu, { orderId: o.id }); await s.core.tick(); const m = (await call('coord.summary', co)).money; expect(m.balanced).toBe(true);
    const { rows } = await s.db.tx((q) => q('SELECT count(*)::int n, sum(amount_cents)::int s FROM ledger WHERE order_id = $1', [o.id])); expect(rows[0]).toEqual({ n: 5, s: 0 });
    expect((await s.db.tx((q) => q("SELECT count(*)::int n FROM outbox WHERE processed_at IS NULL OR last_error IS NOT NULL"))).rows[0]).toEqual({ n: 0 });
    await expect(s.db.exec(`UPDATE ledger SET amount_cents = 1 WHERE order_id = '${o.id}'`)).rejects.toThrow('somente inclusão');
    await expect(s.db.exec(`UPDATE reports SET summary = 'x' WHERE order_id = '${o.id}'`)).rejects.toThrow('não pode ser alterado');
  });
  it('dois aceites ao mesmo tempo: só um vence', async () => {
    const bu = await login('11900000011'), ev = await login(N(1)), o = await newOrder(bu); await call('orders.simulatePayment', bu, { orderId: o.id, approve: true });
    const r = await Promise.allSettled(Array.from({ length: 6 }, () => call('jobs.accept', ev, { orderId: o.id, noConflict: true }))); expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    const c = await Promise.allSettled(Array.from({ length: 4 }, () => call('orders.cancel', bu, { orderId: o.id }))); expect(c.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  });
  it('isola pessoas, valida entrada e não vaza erro interno', async () => {
    const x = await login('11900000012'), bu = await login('11900000013'), o = await newOrder(bu);
    await expect(call('orders.get', x, { orderId: o.id })).rejects.toMatchObject({ status: 404 }); await expect(call('coord.summary', x)).rejects.toMatchObject({ status: 403 }); await expect(call('orders.list', null)).rejects.toMatchObject({ status: 401 });
    await expect(call('orders.create', x, { name: "a'; DROP TABLE users;--" })).rejects.toMatchObject({ status: 422 });
    const j = await (await fetch(`${base}/v1/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{ruim' })).json(); expect(JSON.stringify(j)).not.toContain('SyntaxError');
    expect((await fetch(`${base}/pronto`)).status).toBe(200); const h = await fetch(`${base}/v1/me`, { headers: { Origin: 'https://malicioso.exemplo' } }); expect(h.headers.get('access-control-allow-origin')).toBeNull(); await wait(1);
  });
});
describe('configuração', () => {
  it('produção não sobe sem segredos nem com provedores de teste', async () => {
    expect(() => loadConfig({ APP_ENV: 'producao' })).toThrow('DATABASE_URL'); expect(() => loadConfig({ APP_ENV: 'producao', DATABASE_URL: 'x', APP_SECRET: 'curto' })).toThrow('APP_SECRET');
    await expect(buildServer(loadConfig({ APP_ENV: 'producao', DATABASE_URL: 'x', APP_SECRET: 'a'.repeat(32), WEBHOOK_SECRET: 'b'.repeat(32) }))).rejects.toThrow('provedores reais');
  });
});
