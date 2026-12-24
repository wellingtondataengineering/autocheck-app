import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { z } from 'zod';
import { AppError, forbidden, unauthorized } from './errors';
import type { Store, Tx } from './store';
import type { OutboxRow, Role, Session, User } from './types';

export interface Messenger { send(m: { to: string; text: string }): Promise<void> }
export interface PaymentProvider {
  createCharge(i: { key: string; orderCode: string; amountCents: number; method: 'pix' | 'cartao' }): Promise<{ ref: string; pixCode: string | null; checkoutUrl: string | null }>;
  refund(i: { key: string; ref: string; amountCents: number }): Promise<void>;
  payout(i: { key: string; pixKey: string; amountCents: number }): Promise<void>;
}
export interface BlobStore { put(id: string, base64: string, mime: string): Promise<void>; get(id: string): Promise<{ base64: string; mime: string } | null>; remove(id: string): Promise<void> }
export interface Config {
  /** Ambiente de teste: mostra o código de acesso e permite simular o pagamento. Nunca ligar em produção. */
  testMode: boolean;
  /** Espera entre códigos de acesso e limite por hora. Desligado só quando não há servidor. */
  otpLimit: boolean;
  secret: string;
  coordinatorPhones: string[];
  disputeHours: number;
  supportWhatsapp: string | null;
}
export interface Deps {
  store: Store; now(): Date; random(n: number): Uint8Array; messenger: Messenger; payments: PaymentProvider; blobs: BlobStore; config: Config;
}

export interface Ctx extends Omit<Deps, 'now'> {
  tx: Tx; at: Date; iso: string; user: User | null; session: Session | null;
  id(): string; token(bytes?: number): string; hash(s: string): string;
  after(fn: () => Promise<void>): void;
  audit(action: string, entityId: string, data?: Record<string, unknown>): Promise<void>;
  notify(userId: string, title: string, body: string, orderId?: string): Promise<void>;
  enqueue(topic: OutboxRow['topic'], payload: Record<string, unknown>): Promise<void>;
}
export type Actor = Ctx & { user: User; session: Session };

/** Devolve erro, mas mantém o que foi gravado (ex.: contador de tentativas do código). */
export class CommitAndFail { constructor(public error: AppError) {} }

export interface Op<I, O> { access: 'publico' | 'logado' | Role; input: z.ZodType<I, any> | null; run(c: Actor, i: I): Promise<O | CommitAndFail> }
export const op = <O, I = void>(access: Op<I, O>['access'], input: z.ZodType<I, any> | null, run: (c: Actor, i: I) => Promise<O | CommitAndFail>): Op<I, O> => ({ access, input, run });

export const digest = (s: string | Uint8Array) => bytesToHex(sha256(typeof s === 'string' ? utf8ToBytes(s) : s));
const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeCtx(deps: Deps, tx: Tx, user: User | null, session: Session | null, hooks: (() => Promise<void>)[]): Ctx {
  const at = deps.now(), iso = at.toISOString();
  const c: Ctx = {
    ...deps, tx, at, iso, user, session,
    id: () => {
      const b = deps.random(16);
      b[6] = (b[6]! & 0x0f) | 0x40; b[8] = (b[8]! & 0x3f) | 0x80;
      const h = bytesToHex(b);
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    },
    token: (n = 32) => bytesToHex(deps.random(n)),
    hash: (s) => bytesToHex(hmac(sha256, utf8ToBytes(deps.config.secret), utf8ToBytes(s))),
    after: (fn) => { hooks.push(fn); },
    audit: async (action, entityId, data = {}) => { await tx.insert('audit', { id: c.id(), actorId: c.user?.id ?? null, action, entityId, data, createdAt: iso }); },
    notify: async (userId, title, body, orderId) => {
      await tx.insert('notifications', { id: c.id(), userId, title, body, orderId: orderId ?? null, readAt: null, createdAt: iso });
      const u = await tx.get('users', userId);
      if (u && !u.deletedAt) await c.enqueue('mensagem', { to: u.phone, text: `AutoCheck: ${title} ${body}` });
    },
    enqueue: async (topic, payload) => { await tx.insert('outbox', { id: c.id(), topic, payload, createdAt: iso, processedAt: null, attempts: 0, lastError: null }); },
  };
  return c;
}
export const shortCode = (c: Pick<Ctx, 'random'>, n: number) => Array.from(c.random(n), (b) => B32[b % 32]).join('');

export async function authenticate(deps: Deps, tx: Tx, accessToken: string | null): Promise<{ user: User; session: Session } | null> {
  if (!accessToken) return null;
  const c = makeCtx(deps, tx, null, null, []);
  const [s] = await tx.find('sessions', { accessHash: c.hash(accessToken) });
  if (!s || s.revokedAt || s.accessExpiresAt <= c.iso) return null;
  const user = await tx.get('users', s.userId);
  if (!user || user.deletedAt) return null;
  if (!s.rotationSeen) await tx.update('sessions', s.id, { rotationSeen: true });
  return { user, session: s };
}

export async function execute<I, O>(deps: Deps, o: Op<I, O>, accessToken: string | null, raw: unknown): Promise<O> {
  let input = raw as I;
  if (o.input) {
    const p = o.input.safeParse(raw ?? {});
    if (!p.success) throw new AppError('dados_invalidos', p.error.issues[0]?.message ?? 'Confira os dados.', 422);
    input = p.data;
  }
  const hooks: (() => Promise<void>)[] = [];
  const out = await deps.store.tx(async (tx) => {
    const who = await authenticate(deps, tx, accessToken);
    if (o.access !== 'publico') {
      if (!who) throw unauthorized();
      if (o.access !== 'logado' && !who.user.roles.includes(o.access)) throw forbidden();
    }
    return o.run(makeCtx(deps, tx, who?.user ?? null, who?.session ?? null, hooks) as Actor, input);
  });
  if (out instanceof CommitAndFail) throw out.error;
  for (const h of hooks) await h();
  return out;
}
