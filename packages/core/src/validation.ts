import { z } from 'zod';
import { GROUP_KEYS, dayInSP, onlyDigits } from './rules';

export const text = (label: string, min: number, max: number) =>
  z.string({ error: `Informe ${label}.` }).trim().min(min, `Informe ${label}.`).max(max, `Texto longo demais em ${label}.`);
export const id = z.string().regex(/^[0-9a-f-]{36}$/, 'Identificador inválido.');
export const phone = z.string({ error: 'Informe o WhatsApp.' }).transform(onlyDigits)
  .refine((d) => /^[1-9][1-9]9?\d{8}$/.test(d), 'Use DDD + número, ex.: (11) 98765-4321.');
export const fullName = text('nome e sobrenome', 3, 80).refine((v) => v.split(/\s+/).length >= 2, 'Informe nome e sobrenome.');
export const signup = z.object({ name: fullName, terms: z.literal(true, { error: 'É preciso aceitar os Termos e a Política de Privacidade.' }) });
export const byOrder = z.object({ orderId: id });
export const isoDate = z.string().datetime({ message: 'Data inválida.' });

const plate = z.string().trim().transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''))
  .refine((v) => v === '' || /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(v), 'Placa inválida. Ex.: ABC1D23.');
const url = z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v), 'O link do anúncio precisa começar com http.');

/** Para quem vai o convite. Sem WhatsApp e sem e-mail, o comprador envia pelo chat do anúncio. */
export const sellerContact = {
  sellerName: text('o nome do vendedor', 2, 80).nullable().default(null),
  sellerPhone: phone.nullable().default(null),
  sellerEmail: z.string().trim().toLowerCase().max(120).pipe(z.email('Confira o e-mail do vendedor.')).nullable().default(null),
};
export const newOrder = z.object({
  name: fullName,
  model: text('a marca e o modelo do carro', 3, 80),
  year: z.number({ error: 'Informe o ano.' }).int().min(1980, 'Ano a partir de 1980.').max(new Date().getFullYear() + 1, 'Confira o ano do carro.'),
  km: z.number({ error: 'Informe a quilometragem.' }).int().min(0).max(999999, 'Quilometragem acima do esperado.'),
  askingCents: z.number().int().min(0).max(1e10).nullable().default(null),
  plate: plate.default(''),
  adUrl: url.default(''),
  district: text('o bairro onde o carro está', 2, 60),
  visitDate: z.string({ error: 'Escolha o dia da visita.' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha o dia da visita.'),
  period: z.enum(['manha', 'tarde'], { error: 'Escolha o período da visita.' }),
  history: z.boolean().default(false),
  ...sellerContact,
  terms: z.literal(true, { error: 'É preciso aceitar os Termos e a Política de Privacidade.' }),
});
export type NewOrder = z.input<typeof newOrder>;

export const appraiserForm = z.object({
  name: fullName,
  experience: z.enum(['Até 5 anos', '5 a 10 anos', 'Mais de 10 anos'], { error: 'Escolha sua experiência.' }),
  specialty: z.enum(['Mecânica', 'Elétrica', 'Lataria e pintura', 'Geral'], { error: 'Escolha sua especialidade.' }),
  area: text('seu bairro ou região de base', 2, 60),
  reach: z.enum(['Perto da minha base', 'Na minha zona da cidade', 'Em toda a cidade'], { error: 'Escolha até onde você se desloca.' }),
  availability: z.array(z.enum(['Manhã', 'Tarde', 'Fim de semana'])).min(1, 'Marque sua disponibilidade.'),
  equipment: z.array(z.enum(['Tenho scanner OBD-II', 'Tenho medidor de pintura', 'Preciso do kit AutoCheck'])).min(1, 'Marque seus equipamentos.'),
  pixKey: text('a chave Pix', 5, 80),
  docFileIds: z.array(id).min(2, 'Envie o documento e um comprovante de experiência.').max(5),
  independent: z.literal(true, { error: 'É preciso declarar independência.' }),
  protocol: z.literal(true, { error: 'É preciso aceitar o protocolo.' }),
});
export type AppraiserForm = z.input<typeof appraiserForm>;

export const itemInput = z.object({
  orderId: id, groupKey: z.enum(GROUP_KEYS), status: z.enum(['ok', 'warn', 'crit', 'nv']), note: z.string().trim().max(600).default(''),
});
export const fileInput = z.object({
  id, orderId: id.nullable().default(null), kind: z.enum(['inspecao', 'documento', 'perfil']), groupKey: z.enum(GROUP_KEYS).nullable().default(null),
  sha256: z.string().regex(/^[0-9a-f]{64}$/), mime: z.enum(['image/jpeg', 'image/png', 'image/webp'], { error: 'Envie uma imagem JPG, PNG ou WebP.' }),
  takenAt: isoDate, lat: z.number().min(-90).max(90).nullable().default(null), lng: z.number().min(-180).max(180).nullable().default(null),
  base64: z.string().min(20).max(4_000_000, 'Imagem grande demais.').regex(/^[A-Za-z0-9+/]+=*$/, 'Imagem inválida.'),
});
export const reportInput = z.object({
  orderId: id,
  verdict: z.enum(['comprar', 'negociar', 'evitar'], { error: 'Escolha o veredito.' }),
  summary: text('o resumo do laudo', 20, 1200),
  repairMinCents: z.number().int().min(0).max(1e9).default(0),
  repairMaxCents: z.number().int().min(0).max(1e9).default(0),
  nextSteps: z.string().trim().max(1200).default(''),
}).refine((r) => r.repairMaxCents >= r.repairMinCents, 'O valor máximo do reparo precisa ser maior que o mínimo.');
export const tomorrow = (now: Date) => dayInSP(new Date(now.getTime() + 24 * 3600e3));
