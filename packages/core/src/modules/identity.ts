import { z } from 'zod';
import { AppError, conflict, notFound, unauthorized } from '../errors';
import { CommitAndFail, op, type Actor, type Ctx } from '../kernel';
import { TERMS_VERSION, isClosed, onlyDigits } from '../rules';
import type { Role, User } from '../types';
import { fullName, id, phone, signup } from '../validation';

const OTP_MIN = 10, OTP_TRIES = 5, COOLDOWN_S = 30, MAX_PER_HOUR = 5;
const plus = (c: Ctx, ms: number) => new Date(c.at.getTime() + ms).toISOString();
export interface Me { id: string; phone: string; name: string | null; photoFileId: string | null; roles: Role[]; appraiserStatus: string | null; termsOk: boolean; locked: boolean }
export interface AuthResult { access: string; accessExpiresAt: string; refresh: string; isNew: boolean; me: Me }
export const acceptTerms = (c: Ctx) => ({ termsAt: c.iso, termsVersion: TERMS_VERSION });

export async function meOf(c: Ctx, u: User, locked = !!c.session?.lockHash): Promise<Me> {
  const a = await c.tx.get('appraisers', u.id);
  return { id: u.id, phone: u.phone, name: u.name, photoFileId: u.photoFileId ?? null, roles: u.roles, appraiserStatus: a?.status ?? null, termsOk: u.termsVersion === TERMS_VERSION, locked };
}
export async function addRole(c: Ctx, userId: string, role: Role) {
  const u = await c.tx.get('users', userId, true);
  if (u && !u.roles.includes(role)) await c.tx.update('users', userId, { roles: [...u.roles, role] });
}

/** Deixa a pessoa só com a foto indicada; as outras fotos de perfil dela são apagadas. */
async function keepPhoto(c: Actor, keep: string | null) {
  const u = await c.tx.update('users', c.user.id, { photoFileId: keep });
  for (const f of await c.tx.find('files', { ownerId: c.user.id, kind: 'perfil' })) if (f.id !== keep) { await c.tx.remove('files', f.id); c.after(() => c.blobs.remove(f.id)); }
  return u;
}

export const identity = {
  'auth.requestCode': op('publico', z.object({ phone }), async (c, i) => {
    const old = await c.tx.get('otps', i.phone, true);
    const inHour = old && c.at.getTime() - +new Date(old.firstSentAt) < 3600e3;
    if (c.config.otpLimit && old && c.at.getTime() - +new Date(old.lastSentAt) < COOLDOWN_S * 1000) throw new AppError('aguarde', `Aguarde ${COOLDOWN_S} segundos para pedir outro código.`, 429);
    if (c.config.otpLimit && old && inHour && old.sentCount >= MAX_PER_HOUR) throw new AppError('muitos_pedidos', 'Muitos códigos pedidos. Tente de novo em 1 hora.', 429);
    let n: number;
    do { const b = c.random(4); n = ((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0; } while (n >= 4294000000);
    const code = String(n % 1_000_000).padStart(6, '0');
    const row = { codeHash: c.hash(`${i.phone}:${code}`), expiresAt: plus(c, OTP_MIN * 60e3), attempts: 0, lastSentAt: c.iso, sentCount: inHour ? old.sentCount + 1 : 1, firstSentAt: inHour ? old.firstSentAt : c.iso };
    if (old) await c.tx.update('otps', i.phone, row); else await c.tx.insert('otps', { id: i.phone, ...row });
    c.after(() => c.messenger.send({ to: i.phone, text: `Seu código AutoCheck é ${code}. Ele vale por ${OTP_MIN} minutos. Não compartilhe.` }));
    return { minutes: OTP_MIN, testCode: c.config.testMode ? code : null };
  }),

  /** Entrar não cria conta. Sem cadastro, o código certo continua valendo para a pessoa se cadastrar em seguida. */
  'auth.verifyCode': op('publico', z.object({ phone, code: z.string().regex(/^\d{6}$/, 'O código tem 6 números.'), device: z.string().trim().max(80).default('Aparelho'), signup: signup.optional() }), async (c, i) => {
    const bad = new CommitAndFail(new AppError('codigo_incorreto', 'Código incorreto ou vencido. Confira a mensagem ou peça outro.', 401));
    const o = await c.tx.get('otps', i.phone, true);
    if (!o || o.expiresAt <= c.iso || o.attempts >= OTP_TRIES) return bad;
    if (o.codeHash !== c.hash(`${i.phone}:${i.code}`)) { await c.tx.update('otps', i.phone, { attempts: o.attempts + 1 }); return bad; }
    let [u] = await c.tx.find('users', { phone: i.phone });
    if (!u && !i.signup) {
      await c.tx.update('otps', i.phone, { expiresAt: plus(c, OTP_MIN * 60e3) });
      return new CommitAndFail(new AppError('sem_conta', 'Não encontramos uma conta com este número.', 404));
    }
    await c.tx.update('otps', i.phone, { expiresAt: c.iso });
    const isNew = !u;
    if (!u) u = await c.tx.insert('users', { id: c.id(), phone: i.phone, name: i.signup!.name, roles: ['comprador'], ...acceptTerms(c), createdAt: c.iso, deletedAt: null });
    else if (i.signup) u = await c.tx.update('users', u.id, { ...acceptTerms(c), name: u.name ?? i.signup.name });
    const coord = c.config.coordinatorPhones.map(onlyDigits).includes(i.phone);
    if (coord !== u.roles.includes('coordenacao')) {
      u = await c.tx.update('users', u.id, { roles: coord ? [...u.roles, 'coordenacao'] : u.roles.filter((r) => r !== 'coordenacao') });
    }
    const access = c.token(), refresh = c.token(), sid = c.id();
    const accessExpiresAt = plus(c, 15 * 60e3);
    await c.tx.insert('sessions', { id: sid, userId: u.id, device: i.device, accessHash: c.hash(access), accessExpiresAt, refreshHash: c.hash(refresh), prevRefreshHash: null, rotationSeen: true, refreshExpiresAt: plus(c, 60 * 864e5), lockHash: null, revokedAt: null, createdAt: c.iso });
    if (i.signup) await c.audit('termos_aceitos', u.id, { versao: TERMS_VERSION });
    if (!isNew) await c.notify(u.id, 'Novo acesso à sua conta.', `Entrada feita em: ${i.device}. Se não foi você, saia de todos os aparelhos no menu da conta.`);
    await c.tx.insert('audit', { id: c.id(), actorId: u.id, action: 'acesso', entityId: sid, data: { device: i.device }, createdAt: c.iso });
    return { access, accessExpiresAt, refresh, isNew, me: await meOf(c, u, false) } as AuthResult;
  }),

  /**
   * Troca o token de renovação a cada uso. Reuso de um token antigo derruba a sessão, exceto quando
   * a resposta anterior se perdeu na rede: aí o token novo nunca foi usado e a troca pode ser refeita.
   */
  'auth.refresh': op('publico', z.object({ refresh: z.string().min(20), lock: z.string().nullable().default(null) }), async (c, i) => {
    const h = c.hash(i.refresh);
    const [old] = await c.tx.find('sessions', { prevRefreshHash: h });
    if (old && old.rotationSeen) { await c.tx.update('sessions', old.id, { revokedAt: c.iso }); return new CommitAndFail(unauthorized()); }
    const found = old ?? (await c.tx.find('sessions', { refreshHash: h }))[0];
    const s = found && await c.tx.get('sessions', found.id, true);
    if (!s || (s.refreshHash !== h && (s.prevRefreshHash !== h || s.rotationSeen)) || s.revokedAt || s.refreshExpiresAt <= c.iso) throw unauthorized();
    if (s.lockHash && (!i.lock || c.hash(i.lock) !== s.lockHash)) throw new AppError('biometria', 'Confirme sua biometria para entrar.', 401);
    const u = await c.tx.get('users', s.userId);
    if (!u || u.deletedAt) throw unauthorized();
    const access = c.token(), refresh = c.token(), accessExpiresAt = plus(c, 15 * 60e3);
    await c.tx.update('sessions', s.id, { accessHash: c.hash(access), accessExpiresAt, refreshHash: c.hash(refresh), prevRefreshHash: h, rotationSeen: false, refreshExpiresAt: plus(c, 60 * 864e5) });
    return { access, accessExpiresAt, refresh, isNew: false, me: await meOf(c, u, !!s.lockHash) } as AuthResult;
  }),

  /** Liga ou desliga a biometria: a sessão passa a exigir uma chave que só a digital ou o rosto libera. */
  'auth.setLock': op('logado', z.object({ lock: z.string().min(32).nullable() }), async (c, i) => {
    await c.tx.update('sessions', c.session.id, { lockHash: i.lock ? c.hash(i.lock) : null });
    return { locked: !!i.lock };
  }),
  'auth.logout': op('logado', z.object({ everywhere: z.boolean().default(false) }), async (c, i) => {
    const list = i.everywhere ? await c.tx.find('sessions', { userId: c.user.id, revokedAt: null }) : [c.session];
    for (const s of list) await c.tx.update('sessions', s.id, { revokedAt: c.iso });
    return { ok: true };
  }),
  'me.get': op('logado', null, async (c) => meOf(c, c.user)),
  'me.rename': op('logado', z.object({ name: fullName }), async (c, i) => meOf(c, await c.tx.update('users', c.user.id, { name: i.name }))),
  /** A foto é enviada antes por files.upload, com o tipo "perfil". Sem fileId, a foto é removida. */
  'me.setPhoto': op('logado', z.object({ fileId: id.nullable() }), async (c, i) => {
    if (i.fileId) { const f = await c.tx.get('files', i.fileId); if (!f || f.ownerId !== c.user.id || f.kind !== 'perfil') throw notFound('Foto'); }
    return meOf(c, await keepPhoto(c, i.fileId));
  }),
  'me.delete': op('logado', null, async (c) => {
    const open = [...await c.tx.find('orders', { buyerId: c.user.id }), ...await c.tx.find('orders', { appraiserId: c.user.id })].filter((o) => !isClosed(o.status));
    if (open.length) throw conflict('Conclua ou cancele seus pedidos em aberto antes de excluir a conta.');
    const a = await c.tx.get('appraisers', c.user.id);
    if (a) {
      for (const f of a.docFileIds) { await c.tx.remove('files', f); c.after(() => c.blobs.remove(f)); }
      await c.tx.update('appraisers', a.id, { status: 'recusado', name: 'Conta excluída', pixKey: '', docFileIds: [], reviewNote: 'Conta excluída pelo titular' });
    }
    await keepPhoto(c, null);
    for (const s of await c.tx.find('sessions', { userId: c.user.id })) await c.tx.remove('sessions', s.id);
    for (const n of await c.tx.find('notifications', { userId: c.user.id })) await c.tx.remove('notifications', n.id);
    await c.tx.remove('otps', c.user.phone);
    await c.audit('conta_excluida', c.user.id);
    await c.tx.update('users', c.user.id, { phone: `excluida:${c.user.id}`, name: null, roles: [], deletedAt: c.iso });
    return { ok: true };
  }),
  /** "as" diz em que papel a pessoa participa do pedido, para o aviso abrir a tela certa. */
  'notifications.list': op('logado', null, async (c) => {
    const list = await c.tx.find('notifications', { userId: c.user.id }, { orderBy: 'createdAt', desc: true, limit: 50 }), role = new Map<string, 'comprador' | 'avaliador' | null>();
    for (const id of new Set(list.map((n) => n.orderId))) if (id) { const o = await c.tx.get('orders', id); role.set(id, o?.buyerId === c.user.id ? 'comprador' : o?.appraiserId === c.user.id ? 'avaliador' : null); }
    return list.map((n) => ({ ...n, as: (n.orderId && role.get(n.orderId)) || null }));
  }),
  'notifications.read': op('logado', null, async (c) => {
    for (const n of await c.tx.find('notifications', { userId: c.user.id, readAt: null })) await c.tx.update('notifications', n.id, { readAt: c.iso });
    return { ok: true };
  }),
  'app.info': op('publico', null, async (c) => ({ testMode: c.config.testMode, disputeHours: c.config.disputeHours, supportWhatsapp: c.config.supportWhatsapp })),
  'waitlist.join': op('publico', z.object({ phone, city: z.string().trim().min(2, 'Informe a cidade.').max(60) }), async (c, i) => {
    const [w] = await c.tx.find('waitlist', { phone: i.phone });
    if (!w) await c.tx.insert('waitlist', { id: c.id(), ...i, createdAt: c.iso });
    return { ok: true };
  }),
};
export { id };
