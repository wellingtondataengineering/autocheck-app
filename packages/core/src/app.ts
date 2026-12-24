import { AppError } from './errors';
import { execute, makeCtx, type Deps, type Op } from './kernel';
import { drainOutbox, runDeadlines } from './jobs';
import { appraisers } from './modules/appraisers';
import { coordination } from './modules/coordination';
import { identity } from './modules/identity';
import { inspections } from './modules/inspections';
import { orders } from './modules/orders';
import { confirmPayment } from './modules/payments';
import { reports } from './modules/reports';

export const ops = { ...identity, ...orders, ...appraisers, ...inspections, ...reports, ...coordination };
export type Ops = typeof ops;
export type OpName = keyof Ops;
type In<K extends OpName> = Ops[K] extends { input: infer S } ? (NonNullable<S> extends { _zod: { input: infer I } } ? I : void) : void;
export type OpInput<K extends OpName> = unknown extends In<K> ? any : In<K>;
export type OpOutput<K extends OpName> = Ops[K] extends Op<any, infer O> ? O : never;
export type Call = <K extends OpName>(name: K, input?: OpInput<K>) => Promise<OpOutput<K>>;

export function createCore(deps: Deps) {
  return {
    deps,
    call<K extends OpName>(name: K, token: string | null, input?: unknown): Promise<OpOutput<K>> {
      if (!Object.hasOwn(ops, name)) throw new AppError('operacao', 'Operação desconhecida.', 404);
      return execute(deps, ops[name] as unknown as Op<unknown, OpOutput<K>>, token, input);
    },
    /** Aviso do provedor de pagamento, já autenticado por quem chama. */
    paymentEvent: (ref: string, approved: boolean) => deps.store.tx((tx) => confirmPayment(makeCtx(deps, tx, null, null, []), ref, approved)),
    async tick() { return { deadlines: await runDeadlines(deps), sent: await drainOutbox(deps) }; },
  };
}
export type Core = ReturnType<typeof createCore>;
