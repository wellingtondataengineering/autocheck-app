import { conflict } from './errors';

/** Valores em centavos, sempre inteiros. */
export const PRICE = { inspection: 45000, payout: 31500, history: 3500 } as const;
export const DISPUTE_HOURS_DEFAULT = 48;
export const CANCEL_LIMIT_HOURS = 2;

/** Uma única frase sobre o dinheiro, igual em todas as telas. */
export const HOLD = 'O valor fica retido até você aceitar o laudo ou acabar o prazo de contestação';

export const GROUPS = [
  { key: 'motor', label: 'Motor e vazamentos', short: 'Motor' },
  { key: 'pintura', label: 'Pintura e lataria (medidor de tinta)', short: 'Lataria e pintura' },
  { key: 'pneus', label: 'Pneus e rodas', short: 'Pneus e rodas' },
  { key: 'suspensao', label: 'Suspensão e freios', short: 'Suspensão e freios' },
  { key: 'interior', label: 'Interior e acabamento', short: 'Interior' },
  { key: 'eletrica', label: 'Elétrica e ar-condicionado', short: 'Elétrica e ar' },
  { key: 'scanner', label: 'Scanner OBD-II', short: 'Scanner OBD-II' },
  { key: 'documento', label: 'Documento e chassi', short: 'Documento e chassi' },
] as const;
export type GroupKey = (typeof GROUPS)[number]['key'];
export const GROUP_KEYS = GROUPS.map((g) => g.key) as [GroupKey, ...GroupKey[]];

export const ITEM_STATUS = { ok: 'OK', warn: 'Atenção', crit: 'Crítico', nv: 'Não verificável' } as const;
export type ItemStatus = keyof typeof ITEM_STATUS;

export const VERDICTS = {
  comprar: 'Compra recomendada',
  negociar: 'Negocie antes de fechar',
  evitar: 'Compra não recomendada',
} as const;
export type Verdict = keyof typeof VERDICTS;

export const PERIODS = { manha: 'Manhã, 8h às 12h', tarde: 'Tarde, 13h às 17h' } as const;
export type Period = keyof typeof PERIODS;

export type OrderStatus =
  | 'criado' | 'recusado' | 'autorizado' | 'pago' | 'aceito' | 'em_inspecao'
  | 'em_revisao' | 'entregue' | 'contestado' | 'repassado' | 'estornado' | 'cancelado';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  criado: 'Aguardando o vendedor', recusado: 'Vendedor recusou', autorizado: 'Pronto para pagar',
  pago: 'Buscando avaliador', aceito: 'Avaliador confirmado', em_inspecao: 'Inspeção em andamento',
  em_revisao: 'Laudo em revisão', entregue: 'Laudo entregue', contestado: 'Em contestação',
  repassado: 'Concluído', estornado: 'Valor devolvido', cancelado: 'Cancelado',
};

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  criado: ['autorizado', 'recusado', 'cancelado'],
  recusado: ['criado', 'cancelado'],
  autorizado: ['criado', 'pago', 'cancelado'],
  pago: ['aceito', 'estornado'],
  aceito: ['pago', 'em_inspecao', 'estornado'],
  em_inspecao: ['em_revisao', 'estornado'],
  em_revisao: ['em_inspecao', 'entregue'],
  entregue: ['contestado', 'repassado'],
  contestado: ['repassado', 'estornado'],
  repassado: [], estornado: [], cancelado: [],
};
export const canMove = (from: OrderStatus, to: OrderStatus) => NEXT[from].includes(to);
export function assertMove(from: OrderStatus, to: OrderStatus) {
  if (!canMove(from, to)) throw conflict(`O pedido está em "${STATUS_LABEL[from]}" e não permite esta ação.`);
}
export const isClosed = (s: OrderStatus) => NEXT[s].length === 0;

/** Brasil não tem horário de verão desde 2019: São Paulo é sempre UTC-3. */
export const windowStart = (date: string, p: Period) => new Date(`${date}T${p === 'manha' ? '08' : '13'}:00:00-03:00`);
export const windowEnd = (date: string, p: Period) => new Date(`${date}T${p === 'manha' ? '12' : '17'}:00:00-03:00`);
export const dayInSP = (d: Date) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);

export const brl = (cents: number) => {
  const neg = cents < 0 ? '-' : '';
  const [i, d] = (Math.abs(cents) / 100).toFixed(2).split('.');
  return `${neg}R$ ${i!.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${d === '00' ? '' : ',' + d}`;
};
export const dateBR = (iso: string) => {
  const d = iso.length === 10 ? iso : dayInSP(new Date(iso));
  return d.split('-').reverse().join('/');
};
export const timeBR = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(11, 16);
export const onlyDigits = (s: string) => s.replace(/\D/g, '');
export const maskPhone = (v: string) => {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length < 3) return d;
  if (d.length < 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
};
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function suggestVerdict(st: ItemStatus[]): Verdict {
  const c = st.filter((s) => s === 'crit').length;
  if (c >= 3) return 'evitar';
  return c || st.includes('warn') ? 'negociar' : 'comprar';
}

/** Versão dos Termos e da Política em vigor. Mude a data quando o texto mudar: o app pede novo aceite. */
export const TERMS_VERSION = '2026-12-25';
