import type { Ctx } from '../kernel';
import { assertMove, isClosed, type OrderStatus } from '../rules';
import type { Order } from '../types';

/** Único ponto do sistema que muda o estado de um pedido. */
export async function moveOrder(c: Ctx, o: Order, to: OrderStatus, patch: Partial<Order> = {}): Promise<Order> {
  assertMove(o.status, to);
  await c.audit('pedido_estado', o.id, { de: o.status, para: to });
  return c.tx.update('orders', o.id, { ...patch, status: to, ...(isClosed(to) ? { closedAt: c.iso } : {}),
    // Quem não autorizou a visita não deixa dados guardados.
    ...(isClosed(to) && !o.authorizedAt ? { sellerName: null, sellerPhone: null, sellerEmail: null, address: null } : {}) });
}
