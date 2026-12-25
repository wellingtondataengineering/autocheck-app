import type { Core } from './app';
import { createCore } from './app';
import { base64ToBytes } from './base64';
import { digest, type Deps } from './kernel';
import { GROUP_KEYS, dayInSP, type GroupKey, type ItemStatus } from './rules';
import type { Report } from './types';
import { SAMPLE_PHOTO } from './sample-photo';

/** Contas de exemplo do ambiente de teste. Pessoas e números fictícios. */
export const TEST_ACCOUNTS = [
  { role: 'comprador', phone: '11900000001', name: 'Marina Souza', label: 'Compradora' },
  { role: 'avaliador', phone: '11900000002', name: 'Carlos Mendes', label: 'Avaliador' },
  { role: 'coordenacao', phone: '11900000003', name: 'Coordenação AutoCheck', label: 'Coordenação' },
] as const;
const NOTES: Record<GroupKey, [ItemStatus, string]> = {
  motor: ['crit', 'Tampa de válvulas úmida, com pingos no protetor do cárter. Peça um orçamento do reparo antes de fechar.'],
  pintura: ['warn', 'Para-lama direito com 180 µm, contra 110 µm nas outras peças. Indica reparo de lataria.'],
  pneus: ['warn', 'Cerca de 30% de vida útil, com desgaste nas bordas. Provável alinhamento e troca em breve.'],
  suspensao: ['nv', 'Sem elevador no local. Avaliação feita só em baixa velocidade.'],
  interior: ['ok', ''], eletrica: ['ok', ''], scanner: ['ok', 'Nenhum código de falha ativo durante a leitura.'], documento: ['ok', ''],
};

const EXAMPLE = {
  verdict: 'negociar' as const, summary: 'Carro em bom estado geral, com vazamento de óleo a reparar e sinais de pintura refeita. O custo dos reparos é um argumento para negociar o preço.',
  repairMinCents: 180000, repairMaxCents: 260000, nextSteps: 'Orçar o reparo do vazamento e usar o valor na negociação.\nPedir ao vendedor a nota do reparo de pintura.\nConsiderar a troca dos pneus no cálculo.',
};
/** Laudo fictício mostrado a quem ainda não pediu uma inspeção. Não passa pelo banco. */
export const exampleReport = (): Report => ({
  id: 'exemplo', orderId: 'exemplo', version: 1, status: 'validado', ...EXAMPLE, contentHash: '', verifyCode: '', historyText: null, reviewNote: null, reviewedBy: null,
  submittedAt: new Date().toISOString(), reviewedAt: null, items: GROUP_KEYS.map((groupKey) => ({ groupKey, status: NOTES[groupKey][0], note: NOTES[groupKey][1], fileIds: [] })),
});

/** Cria os exemplos passando pelas mesmas regras do uso real. */
export async function seed(deps: Deps): Promise<void> {
  if (!deps.config.testMode) throw new Error('Dados de exemplo só podem ser criados no ambiente de teste');
  if ((await deps.store.tx((tx) => tx.find('users', {}, { limit: 1 }))).length) return;
  const real = deps.now();
  let at = new Date(+real - 6 * 864e5);
  const core: Core = createCore({ ...deps, now: () => at });
  const pass = (min: number) => { at = new Date(+at + min * 60e3); };
  const uuid = () => { const h = digest(deps.random(16)); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
  const login = async (phone: string, name: string) => {
    const { testCode } = await core.call('auth.requestCode', null, { phone });
    return (await core.call('auth.verifyCode', null, { phone, code: testCode, device: 'Exemplo', signup: { name, terms: true } })).access;
  };
  const photo = async (t: string, x: { orderId?: string; groupKey?: GroupKey }) => {
    const id = uuid();
    await core.call('files.upload', t, { id, kind: x.orderId ? 'inspecao' : 'documento', ...x, sha256: digest(base64ToBytes(SAMPLE_PHOTO)), mime: 'image/jpeg', takenAt: at.toISOString(), base64: SAMPLE_PHOTO });
    return id;
  };
  const [A, B, C] = TEST_ACCOUNTS;
  let coord = await login(C.phone, C.name);
  await core.call('me.rename', coord, { name: C.name });
  let ev = await login(B.phone, B.name);
  const evId = (await core.call('me.get', ev)).id;
  await core.call('appraiser.register', ev, {
    name: B.name, experience: 'Mais de 10 anos', specialty: 'Mecânica', area: 'Pinheiros', reach: 'Em toda a cidade', availability: ['Manhã', 'Tarde'],
    equipment: ['Tenho scanner OBD-II', 'Tenho medidor de pintura'], pixKey: 'carlos@exemplo.com.br', docFileIds: [await photo(ev, {}), await photo(ev, {})], independent: true, protocol: true,
  });
  await core.call('coord.decideAppraiser', coord, { userId: evId, approve: true });

  const day = (n: number) => dayInSP(new Date(+at + n * 864e5));
  const order = async (t: string, name: string, car: { model: string; year: number; km: number; askingCents: number; district: string }, visitDate: string, period: 'manha' | 'tarde') => {
    const o = await core.call('orders.create', t, { name, ...car, visitDate, period, terms: true });
    await core.call('seller.respond', null, { token: o.sellerToken, accept: true, name: 'Paulo Lima', phone: '11900000009', address: `Rua de Exemplo, 100, ${car.district}`, privacy: true });
    await core.call('orders.pay', t, { orderId: o.id, method: 'pix', policy: true });
    await core.call('orders.simulatePayment', t, { orderId: o.id, approve: true });
    return o.id;
  };
  const buyer = await login(A.phone, A.name);
  const oid = await order(buyer, A.name, { model: 'Honda Civic EXL', year: 2016, km: 88000, askingCents: 8290000, district: 'Pinheiros' }, day(5), 'manha');
  await core.call('jobs.accept', ev, { orderId: oid, noConflict: true });
  at = new Date(+real - 20 * 3600e3);
  ev = await login(B.phone, B.name); coord = await login(C.phone, C.name);
  await core.call('jobs.start', ev, { orderId: oid });
  for (const g of GROUP_KEYS) {
    const [status, note] = NOTES[g];
    await core.call('jobs.saveItem', ev, { orderId: oid, groupKey: g, status, note });
    if (status !== 'nv') await photo(ev, { orderId: oid, groupKey: g });
  }
  pass(5);
  await core.call('jobs.submit', ev, {
    orderId: oid, ...EXAMPLE,
  });
  pass(5);
  await core.call('coord.review', coord, { orderId: oid, approve: true });
  at = new Date(+real - 5 * 60e3);
  const other = await login('11900000004', 'Bruno Alves');
  await order(other, 'Rafael Dias', { model: 'Volkswagen Gol 1.0', year: 2018, km: 61000, askingCents: 4850000, district: 'Vila Mariana' }, day(2), 'manha');
  await order(other, 'Rafael Dias', { model: 'Fiat Argo Drive', year: 2020, km: 39000, askingCents: 6790000, district: 'Santo Amaro' }, day(3), 'tarde');
}
