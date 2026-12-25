import { describe, expect, it } from 'vitest';
import { MemoryStore, ops, reportHtml, seed, TEST_ACCOUNTS, brl, canMove, windowStart, base64ToBytes, ROUTES } from './lib';
import { approved, car, final, inspect, paid, pic, setup } from './harness';

const signup = { name: 'Pessoa Teste', terms: true } as const;
const all = (w: any, t: any) => w.deps.store.tx((tx: any) => tx.find(t, {}));
const balance = async (w: any) => (await all(w, 'ledger')).reduce((s: number, l: any) => s + l.amountCents, 0);

describe('acesso', () => {
  it('bloqueia depois de 5 códigos errados, mesmo com o certo depois', async () => {
    const w = setup(), phone = '11977770001', { testCode } = await w.core.call('auth.requestCode', null, { phone });
    const wrong = testCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await expect(w.core.call('auth.verifyCode', null, { phone, code: wrong })).rejects.toThrow('incorreto');
    await expect(w.core.call('auth.verifyCode', null, { phone, code: testCode })).rejects.toThrow('incorreto');
  });
  it('código vence, não serve duas vezes e tem limite de envio', async () => {
    const w = setup(), phone = '11977770001';
    const a = await w.core.call('auth.requestCode', null, { phone });
    await expect(w.core.call('auth.requestCode', null, { phone })).rejects.toThrow('Aguarde');
    w.pass(0.2); await expect(w.core.call('auth.verifyCode', null, { phone, code: a.testCode })).rejects.toThrow();
    const b = await w.core.call('auth.requestCode', null, { phone });
    await w.core.call('auth.verifyCode', null, { phone, code: b.testCode, signup });
    await expect(w.core.call('auth.verifyCode', null, { phone, code: b.testCode })).rejects.toThrow();
    for (let i = 0; i < 3; i++) { w.pass(0.02); await w.core.call('auth.requestCode', null, { phone }); }
    w.pass(0.02); await expect(w.core.call('auth.requestCode', null, { phone })).rejects.toThrow('Muitos');
  });
  it('entrar não cria conta: avisa e aproveita o mesmo código no cadastro', async () => {
    const w = setup(), phone = '11977770001', { testCode: code } = await w.core.call('auth.requestCode', null, { phone });
    await expect(w.core.call('auth.verifyCode', null, { phone, code })).rejects.toMatchObject({ code: 'sem_conta' });
    expect(await all(w, 'users')).toHaveLength(0);
    await expect(w.core.call('auth.verifyCode', null, { phone, code, signup: { name: 'Ana', terms: true } })).rejects.toThrow('sobrenome');
    await expect(w.core.call('auth.verifyCode', null, { phone, code, signup: { name: 'Ana Lima', terms: false as any } })).rejects.toThrow('aceitar');
    const a = await w.core.call('auth.verifyCode', null, { phone, code, signup: { name: 'Ana Lima', terms: true } });
    expect(a).toMatchObject({ isNew: true, me: { name: 'Ana Lima', termsOk: true } });
    expect((await all(w, 'users'))[0].termsAt).toBeTruthy();
    w.pass(0.1);
    const again = await w.core.call('auth.requestCode', null, { phone });
    const b = await w.core.call('auth.verifyCode', null, { phone, code: again.testCode, signup: { name: 'Outro Nome', terms: true } });
    expect(b).toMatchObject({ isNew: false, me: { id: a.me.id, name: 'Ana Lima' } });
  });
  it('contato do vendedor: convite, correção e apagado se ele não autorizar', async () => {
    const w = setup(), bu = await w.login('11977770001'), seller = { sellerName: 'Paulo', sellerPhone: '(11) 98888-0009', sellerEmail: ' Paulo@Exemplo.com ' };
    const o = await w.core.call('orders.create', bu, { ...car, ...seller });
    expect(o).toMatchObject({ sellerName: 'Paulo', sellerPhone: '11988880009', sellerEmail: 'paulo@exemplo.com' });
    const v = await w.core.call('seller.view', null, { token: o.sellerToken }); expect(v).toMatchObject({ sellerName: 'Paulo', sellerPhone: '11988880009', address: null }); expect(JSON.stringify(v)).not.toMatch(/exemplo/);
    await expect(w.core.call('orders.create', bu, { ...car, ...seller, sellerPhone: '11977770001' })).rejects.toThrow('seu número');
    await expect(w.core.call('orders.create', bu, { ...car, ...seller, sellerEmail: 'paulo@' })).rejects.toThrow('e-mail');
    expect((await w.core.call('orders.change', bu, { orderId: o.id, seller: { ...seller, sellerPhone: '11988880008', sellerEmail: null } })).sellerPhone).toBe('11988880008');
    const x = await w.core.call('orders.cancel', bu, { orderId: o.id }); expect([x.sellerName, x.sellerPhone, x.sellerEmail]).toEqual([null, null, null]);
    const p = await paid(w, bu, seller); expect(p).toMatchObject({ sellerName: 'Paulo Lima', sellerEmail: 'paulo@exemplo.com' });
    expect(await w.core.call('seller.view', null, { token: p.sellerToken })).toMatchObject({ sellerName: null, sellerPhone: null, address: null });
    await expect(w.core.call('orders.change', bu, { orderId: p.id, seller })).rejects.toThrow('Depois do pagamento');
    // Remarcar: o vendedor não digita de novo o que já informou; outro vendedor não vê o endereço dele.
    const r = await w.core.call('orders.create', bu, { ...car, ...seller });
    await w.core.call('seller.respond', null, { token: r.sellerToken, accept: true, name: 'Paulo Lima', phone: '11988880009', address: 'Rua Um, 100', privacy: true });
    const n = await w.core.call('orders.change', bu, { orderId: r.id, visitDate: car.visitDate, period: 'tarde' });
    expect(await w.core.call('seller.view', null, { token: n.sellerToken })).toMatchObject({ sellerName: 'Paulo Lima', sellerPhone: '11988880009', address: 'Rua Um, 100' });
    const m = await w.core.call('orders.change', bu, { orderId: r.id, seller: { ...seller, sellerPhone: '11988880007' } });
    expect(await w.core.call('seller.view', null, { token: m.sellerToken })).toMatchObject({ sellerPhone: '11988880007', address: null });
  });
  it('foto do perfil: troca apaga a antiga, some com a conta e só quem precisa vê', async () => {
    const w = setup(), bu = await w.login('11977770001'), ot = await w.login('11977770002'), { ev, co } = await approved(w), a = pic({ kind: 'perfil' }), b = pic({ kind: 'perfil' });
    const send = async (t: string, f: any) => { await w.core.call('files.upload', t, f); return w.core.call('me.setPhoto', t, { fileId: f.id }); }, see = (t: string, id: string) => w.core.call('files.get', t, { fileId: id });
    expect((await send(ev, a)).photoFileId).toBe(a.id); expect((await send(ev, b)).photoFileId).toBe(b.id); expect(w.mem.has(a.id)).toBe(false);
    await expect(w.core.call('me.setPhoto', bu, { fileId: b.id })).rejects.toThrow('Foto');
    await expect(see(bu, b.id)).rejects.toThrow('Foto');
    const o = await paid(w, bu); await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true });
    expect((await w.core.call('orders.get', bu, { orderId: o.id })).appraiser!.photoFileId).toBe(b.id);
    await see(bu, b.id); await see(co, b.id); await expect(see(ot, b.id)).rejects.toThrow('Foto');
    const mine = pic({ kind: 'perfil' }); await send(bu, mine); await expect(see(ev, mine.id)).rejects.toThrow('Foto');
    const last = pic({ kind: 'perfil' }); await send(ot, last); await w.core.call('me.delete', ot); expect(w.mem.has(last.id)).toBe(false);
    expect((await w.core.call('me.setPhoto', bu, { fileId: null })).photoFileId).toBeNull(); expect(w.mem.has(mine.id)).toBe(false);
  });
  it('fora do ambiente de teste não revela o código nem simula pagamento', async () => {
    const w = setup({ testMode: false });
    expect((await w.core.call('auth.requestCode', null, { phone: '11977770001' })).testCode).toBeNull();
    const code = /\d{6}/.exec(w.messenger.sent[0]!.text)![0];
    const s = await w.core.call('auth.verifyCode', null, { phone: '11977770001', code, signup });
    const o = await w.core.call('orders.create', s.access, car);
    await expect(w.core.call('orders.simulatePayment', s.access, { orderId: o.id, approve: true })).rejects.toThrow('permissão');
    await expect(seed(w.deps)).rejects.toThrow('ambiente de teste');
  });
  it('renova a sessão, derruba no reuso do token antigo e exige a biometria', async () => {
    const w = setup(), phone = '11977770001', { testCode } = await w.core.call('auth.requestCode', null, { phone });
    const s = await w.core.call('auth.verifyCode', null, { phone, code: testCode, signup });
    const lock = 'k'.repeat(40); await w.core.call('auth.setLock', s.access, { lock });
    await expect(w.core.call('auth.refresh', null, { refresh: s.refresh })).rejects.toThrow('biometria');
    await w.core.call('auth.refresh', null, { refresh: s.refresh, lock }); // resposta perdida na rede
    const n = await w.core.call('auth.refresh', null, { refresh: s.refresh, lock }); await w.core.call('me.get', n.access);
    w.pass(0.3); await expect(w.core.call('me.get', n.access)).rejects.toThrow('sessão');
    await expect(w.core.call('auth.refresh', null, { refresh: s.refresh, lock })).rejects.toThrow();
    await expect(w.core.call('auth.refresh', null, { refresh: n.refresh, lock })).rejects.toThrow();
  });
});

describe('fluxo completo', () => {
  it('do pedido ao repasse, com dinheiro conferido', async () => {
    const w = setup(), { ev, co } = await approved(w), bu = await w.login('11988880001');
    const o = await paid(w, bu); expect(o.status).toBe('pago');
    const open = await w.core.call('jobs.open', ev); expect(open).toHaveLength(1); expect(JSON.stringify(open)).not.toContain('Rua Um');
    expect((await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true })).address).toBe('Rua Um, 100');
    await inspect(w, ev, o.id);
    expect((await w.core.call('orders.get', bu, { orderId: o.id })).report).toBeNull();
    await w.core.call('coord.review', co, { orderId: o.id, approve: true });
    const d = await w.core.call('orders.get', bu, { orderId: o.id }); expect(d.status).toBe('entregue'); expect(d.report!.items).toHaveLength(8);
    expect((await w.core.call('files.get', bu, { fileId: d.report!.items[0]!.fileIds[0] })).uri).toMatch(/^data:image/);
    expect((await w.core.call('report.verify', null, { code: d.report!.verifyCode.toLowerCase() })).code).toBe(o.code);
    expect((await w.core.call('orders.acceptReport', bu, { orderId: o.id })).status).toBe('repassado');
    await expect(w.core.call('orders.acceptReport', bu, { orderId: o.id })).rejects.toThrow();
    await w.core.tick(); await w.core.tick();
    expect(w.payments.log).toEqual([`repasse:${o.id}`]);
    const s = await w.core.call('coord.summary', co);
    expect(s.money).toMatchObject({ heldCents: 0, paidOutCents: 31500, revenueCents: 13500, balanced: true });
    await w.core.call('orders.feedback', bu, { orderId: o.id, understood: 'Tudo', decision: 'Negociaria', again: 'Sim', price: 'Justo' });
  });
  it('laudo devolvido gera nova versão e a antiga não muda', async () => {
    const w = setup(), { ev, co } = await approved(w), bu = await w.login('11988880001'), o = await paid(w, bu);
    await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true });
    const j = await inspect(w, ev, o.id);
    await w.core.call('coord.review', co, { orderId: o.id, approve: false, note: 'Refaça a foto do motor.' });
    await w.core.call('files.remove', ev, { orderId: o.id, fileId: j.files.find((f) => f.groupKey === 'motor')!.id });
    await expect(w.core.call('jobs.submit', ev, { orderId: o.id, ...final })).rejects.toThrow('Falta foto');
    await w.core.call('files.upload', ev, pic({ kind: 'inspecao', orderId: o.id, groupKey: 'motor' }));
    await w.core.call('jobs.submit', ev, { orderId: o.id, ...final });
    const c = await w.core.call('coord.review', co, { orderId: o.id, approve: true });
    expect(c.reports.map((r) => [r.version, r.status])).toEqual([[2, 'validado'], [1, 'devolvido']]);
    expect((await w.core.call('files.get', co, { fileId: c.reports[1]!.items[0]!.fileIds[0] })).uri).toContain('data:');
  });
  it('contestação devolve o valor ou libera o repasse', async () => {
    for (const keep of [true, false]) {
      const w = setup(), { ev, co } = await approved(w), bu = await w.login('11988880001'), o = await paid(w, bu);
      await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true }); await inspect(w, ev, o.id);
      await w.core.call('coord.review', co, { orderId: o.id, approve: true });
      await w.core.call('orders.dispute', bu, { orderId: o.id, reason: 'O pneu trocado não aparece no laudo.' });
      w.pass(100); await w.core.tick();
      const c2 = await w.login('11988880003');
      const r = await w.core.call('coord.resolve', c2, { orderId: o.id, keepReport: keep, note: 'Analisamos as fotos de novo.' });
      expect(r.status).toBe(keep ? 'repassado' : 'estornado'); await w.core.tick();
      expect(w.payments.log).toHaveLength(1); expect(w.payments.log[0]).toMatch(keep ? /^repasse/ : /^estorno/); expect(await balance(w)).toBe(0);
    }
  });
});

describe('prazos e dinheiro', () => {
  it('sem avaliador até o horário, devolve tudo', async () => {
    const w = setup(), bu = await w.login('11988880001'), o = await paid(w, bu, { history: true });
    expect(o.priceCents).toBe(48500); w.pass(72); await w.core.tick(); await w.core.tick();
    const b2 = await w.login('11988880001'); expect((await w.core.call('orders.get', b2, { orderId: o.id })).status).toBe('estornado');
    expect(w.payments.log.filter((x) => x.startsWith('estorno'))).toHaveLength(1); expect(await balance(w)).toBe(0);
  });
  it('fim do prazo de contestação libera o repasse', async () => {
    const w = setup(), { ev, co } = await approved(w), bu = await w.login('11988880001'), o = await paid(w, bu);
    await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true }); await inspect(w, ev, o.id); await w.core.call('coord.review', co, { orderId: o.id, approve: true });
    w.pass(47); await w.core.tick(); expect(w.payments.log).toEqual([]); w.pass(2); await w.core.tick(); expect(w.payments.log).toEqual([`repasse:${o.id}`]);
  });
  it('aviso de pagamento repetido não lança duas vezes; pagamento após cancelar é devolvido', async () => {
    const w = setup(), bu = await w.login('11988880001'), o = await paid(w, bu);
    const [p] = await all(w, 'payments'); await w.core.paymentEvent(p.providerRef, true); expect(await all(w, 'ledger')).toHaveLength(2);
    const q = await w.core.call('orders.create', bu, car);
    await w.core.call('seller.respond', null, { token: q.sellerToken, accept: true, name: 'Paulo Lima', phone: '11988880009', address: 'Rua Um, 100', privacy: true });
    await w.core.call('orders.pay', bu, { orderId: q.id, method: 'pix', policy: true }); await w.core.call('orders.cancel', bu, { orderId: q.id });
    const late = (await all(w, 'payments')).find((x: any) => x.orderId === q.id); await w.core.paymentEvent(late.providerRef, true);
    expect((await all(w, 'payments')).find((x: any) => x.orderId === q.id).status).toBe('estornado'); expect(await balance(w)).toBe(0); expect(o.status).toBe('pago');
  });
  it('cancela até 2 horas antes; depois, não', async () => {
    for (const hours of [1, 3]) {
      const w = setup(), { ev } = await approved(w), o = await paid(w, await w.login('11988880001'));
      await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true });
      w.clock.at = new Date(+windowStart('2026-12-26', 'manha') - hours * 3600e3);
      const p = w.core.call('orders.cancel', await w.login('11988880001'), { orderId: o.id });
      if (hours === 1) await expect(p).rejects.toThrow('prazo'); else expect((await p).status).toBe('estornado');
    }
  });
  it('troca de chave Pix segura o repasse por 24 horas', async () => {
    const w = setup(), { ev, co } = await approved(w), bu = await w.login('11988880001'), o = await paid(w, bu);
    await w.core.call('appraiser.setPix', ev, { pixKey: 'nova@x.com' });
    await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true }); await inspect(w, ev, o.id); await w.core.call('coord.review', co, { orderId: o.id, approve: true });
    await w.core.call('orders.acceptReport', bu, { orderId: o.id }); await w.core.tick(); expect(w.payments.log).toEqual([]);
    w.pass(25); await w.core.tick(); expect(w.payments.log).toHaveLength(1);
  });
});

describe('permissões', () => {
  it('ninguém vê pedido, foto ou painel de outra pessoa', async () => {
    const w = setup(), { ev } = await approved(w), bu = await w.login('11988880001'), x = await w.login('11988880005'), o = await paid(w, bu);
    await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true }); const j = await inspect(w, ev, o.id);
    for (const [n, i] of [['orders.get', { orderId: o.id }], ['orders.cancel', { orderId: o.id }], ['files.get', { fileId: j.files[0]!.id }]] as const) await expect(w.core.call(n, x, i)).rejects.toMatchObject({ status: 404 });
    await expect(w.core.call('files.get', bu, { fileId: j.files[0]!.id })).rejects.toMatchObject({ status: 404 }); // antes da validação
    for (const n of Object.keys(ops) as (keyof typeof ops)[]) {
      const a = ops[n].access; if (a === 'publico') continue;
      await expect(w.core.call(n, null, valid(n, o.id, j.files[0]!.id))).rejects.toMatchObject({ status: 401 });
      if (a !== 'logado') await expect(w.core.call(n, bu, valid(n, o.id, j.files[0]!.id))).rejects.toMatchObject({ status: 403 });
    }
  });
  it('avaliador não avalia o próprio pedido e só um aceita', async () => {
    const w = setup(), { ev } = await approved(w), mine = await paid(w, ev);
    await expect(w.core.call('jobs.accept', ev, { orderId: mine.id, noConflict: true })).rejects.toThrow('você mesmo');
    w.pass(0.1); const w2 = await approved(w, '11988880006'), o = await paid(w, await w.login('11988880001'));
    const r = await Promise.allSettled([ev, w2.ev].map((t) => w.core.call('jobs.accept', t, { orderId: o.id, noConflict: true })));
    expect(r.filter((q) => q.status === 'fulfilled')).toHaveLength(1);
  });
  it('foto corrompida é recusada e reenvio não duplica', async () => {
    const w = setup(), { ev } = await approved(w), o = await paid(w, await w.login('11988880001'));
    await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true }); await w.core.call('jobs.start', ev, { orderId: o.id });
    const p = pic({ kind: 'inspecao', orderId: o.id, groupKey: 'motor' });
    await expect(w.core.call('files.upload', ev, { ...p, sha256: '0'.repeat(64) })).rejects.toThrow('incompleta');
    await w.core.call('files.upload', ev, p); await w.core.call('files.upload', ev, p);
    expect((await w.core.call('jobs.mine', ev))[0]!.files).toHaveLength(1);
  });
  it('exclui a conta sem deixar dados pessoais', async () => {
    const w = setup(), bu = await w.login('11988880001'), o = await w.core.call('orders.create', bu, car);
    await expect(w.core.call('me.delete', bu)).rejects.toThrow('em aberto'); await w.core.call('orders.cancel', bu, { orderId: o.id }); await w.core.call('me.delete', bu);
    const u = await all(w, 'users'); expect(JSON.stringify(u)).not.toContain('11988880001'); expect(JSON.stringify(u)).not.toContain('Marina'); await expect(w.core.call('me.get', bu)).rejects.toThrow();
  });
});

function valid(n: string, orderId: string, fileId: string): unknown {
  const m: Record<string, object> = {
    'auth.setLock': { lock: null }, 'me.rename': { name: 'Ana Lima' }, 'orders.create': car, 'appraiser.setPix': { pixKey: 'abcde@x' }, 'files.upload': pic({ kind: 'documento' }), 'files.get': { fileId }, 'me.setPhoto': { fileId: null }, 'files.remove': { orderId, fileId },
    'coord.decideAppraiser': { userId: orderId, approve: true }, 'coord.resolve': { orderId, keepReport: true, note: 'motivo bem descrito' }, 'coord.review': { orderId, approve: true }, 'coord.refund': { orderId, reason: 'motivo bem descrito' },
    'orders.pay': { orderId, method: 'pix', policy: true }, 'orders.simulatePayment': { orderId, approve: true }, 'orders.dispute': { orderId, reason: 'motivo bem descrito aqui' }, 'orders.feedback': { orderId, understood: 'Tudo', decision: 'Compraria', again: 'Sim', price: 'Justo' },
    'jobs.accept': { orderId, noConflict: true }, 'jobs.noAccess': { orderId, reason: 'portão fechado' }, 'jobs.saveItem': { orderId, groupKey: 'motor', status: 'ok' }, 'jobs.submit': { orderId, ...final },
    'appraiser.register': { name: 'Ana Lima', experience: 'Até 5 anos', specialty: 'Geral', area: 'Centro', reach: 'Em toda a cidade', availability: ['Manhã'], equipment: ['Tenho scanner OBD-II'], pixKey: 'abcde', docFileIds: [orderId, fileId], independent: true, protocol: true },
  };
  return m[n] ?? { orderId };
}

describe('dia da visita e avisos', () => {
  it('fora do teste, a inspeção não começa antes do dia; o aviso diz o papel da pessoa', async () => {
    const w = setup(), { ev } = await approved(w), bu = await w.login('11988880001'), o = await paid(w, bu);
    await w.core.call('jobs.accept', ev, { orderId: o.id, noConflict: true });
    w.deps.config.testMode = false;
    await expect(w.core.call('jobs.start', ev, { orderId: o.id })).rejects.toThrow('dia da visita');
    w.pass(39); // 26/12, 0h em São Paulo
    const ev2 = (w.deps.config.testMode = true, await w.login('11988880002')); w.deps.config.testMode = false;
    await w.core.call('jobs.start', ev2, { orderId: o.id });
    w.deps.config.testMode = true;
    const n = await w.core.call('notifications.list', await w.login('11988880001'));
    expect(n.find((x) => x.orderId === o.id)!.as).toBe('comprador'); expect(n.some((x) => !x.orderId && x.as === null)).toBe(true);
  });
});

describe('apoio', () => {
  it('exemplos, laudo em HTML e utilidades', async () => {
    const w = setup({ coordinatorPhones: [TEST_ACCOUNTS[2].phone] }); await seed(w.deps); await seed(w.deps);
    const bu = await w.login(TEST_ACCOUNTS[0].phone), [o] = await w.core.call('orders.list', bu); expect(o!.status).toBe('entregue');
    const full = await w.core.call('orders.get', bu, { orderId: o!.id }); full.model = '<script>x</script>';
    const h = reportHtml(full, {}, 'https://exemplo'); expect(h).not.toContain('<script>'); expect(h).toContain('Negocie antes de fechar');
    expect(await w.core.call('jobs.open', await w.login(TEST_ACCOUNTS[1].phone))).toHaveLength(2);
    expect(brl(123456)).toBe('R$ 1.234,56'); expect(canMove('repassado', 'estornado')).toBe(false); expect(Buffer.from(base64ToBytes('b2zDoQ==')).toString()).toBe('olá');
    expect(Object.keys(ROUTES).sort()).toEqual(Object.keys(ops).sort()); expect(new Set(Object.values(ROUTES)).size).toBe(Object.keys(ops).length);
  });
  it('erro no meio desfaz tudo', async () => {
    const s = new MemoryStore(); await expect(s.tx(async (t) => { await t.insert('waitlist', { id: 'a', phone: '1', city: 'x', createdAt: '' }); throw new Error('x'); })).rejects.toThrow();
    expect(await s.tx((t) => t.find('waitlist', {}))).toEqual([]);
  });
});
