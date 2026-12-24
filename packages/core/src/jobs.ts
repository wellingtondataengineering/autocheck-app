import { makeCtx, type Deps } from './kernel';
import { windowStart } from './rules';
import { moveOrder } from './modules/orders-state';
import { payOut, refundOrder } from './modules/payments';

/** Prazos: libera repasses vencidos, devolve o valor quando ninguém aceitou e encerra pedidos não pagos. */
export async function runDeadlines(d: Deps): Promise<number> {
  const due = await d.store.tx(async (tx) => {
    const now = d.now(), list = await tx.find('orders', { status: ['entregue', 'pago', 'criado', 'recusado', 'autorizado'] });
    return list.filter((o) => (o.status === 'entregue' ? !!o.releaseAt && o.releaseAt <= now.toISOString() : +windowStart(o.visitDate, o.period) <= +now)).map((o) => o.id);
  });
  for (const id of due) {
    await d.store.tx(async (tx) => {
      const c = makeCtx(d, tx, null, null, []), o = await tx.get('orders', id, true);
      if (!o) return;
      if (o.status === 'entregue' && o.releaseAt && o.releaseAt <= c.iso) await payOut(c, o, 'Fim do prazo de contestação');
      else if (o.status !== 'entregue' && +windowStart(o.visitDate, o.period) <= +c.at) {
        if (o.status === 'pago') await refundOrder(c, o, 'Nenhum avaliador disponível no prazo');
        else if (['criado', 'recusado', 'autorizado'].includes(o.status)) {
          await moveOrder(c, o, 'cancelado', { closeReason: 'O horário da visita passou.' });
          await c.notify(o.buyerId, 'Pedido encerrado.', `O horário da visita do ${o.model} passou. Nada foi cobrado.`, o.id);
        }
      }
    });
  }
  return due.length;
}

/** Fila de saída: mensagens, estornos e repasses. Cada envio leva uma chave única, então repetir não duplica. */
export async function drainOutbox(d: Deps, max = 50): Promise<number> {
  const rows = await d.store.tx((tx) => tx.find('outbox', { processedAt: null }, { orderBy: 'createdAt', limit: 500 }));
  let n = 0;
  for (const r0 of rows.filter((r) => r.attempts < 10 && !(typeof r.payload.notBefore === 'string' && r.payload.notBefore > d.now().toISOString())).slice(0, max)) {
    await d.store.tx(async (tx) => {
      const r = await tx.get('outbox', r0.id, true);
      if (!r || r.processedAt) return;
      try {
        const p = r.payload as any;
        if (r.topic === 'mensagem') await d.messenger.send(p);
        else if (r.topic === 'estorno') await d.payments.refund(p);
        else await d.payments.payout(p);
        await tx.update('outbox', r.id, { processedAt: d.now().toISOString(), payload: r.topic === 'mensagem' ? {} : r.payload });
        n++;
      } catch (e) {
        await tx.update('outbox', r.id, { attempts: r.attempts + 1, lastError: String((e as Error).message).slice(0, 300) });
      }
    });
  }
  return n;
}
