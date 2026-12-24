import type { Messenger, PaymentProvider } from './kernel';
/** Provedores de teste: não enviam mensagem nem movimentam dinheiro. */
export const sandboxPayments = (): PaymentProvider & { log: string[] } => {
  const log: string[] = [];
  const once = (k: string) => { if (!log.includes(k)) log.push(k); };
  return {
    log,
    createCharge: async (i) => ({ ref: `teste_${i.key}`, pixCode: i.method === 'pix' ? `PIX-DE-TESTE-${i.orderCode}-SEM-VALOR` : null, checkoutUrl: null }),
    refund: async (i) => once(i.key),
    payout: async (i) => once(i.key),
  };
};
export const silentMessenger = (): Messenger & { sent: { to: string; text: string }[] } => {
  const sent: { to: string; text: string }[] = [];
  return { sent, send: async (m) => { sent.push(m); if (sent.length > 200) sent.shift(); } };
};
