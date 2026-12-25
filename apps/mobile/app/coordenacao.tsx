import { STATUS_LABEL, brl, plural } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAct, useOp } from '../src/lib/hooks';
import { BottomNav } from '../src/ui/nav';
import { Button, Card, Chips, Empty, Failure, Loading, Notice, Row, Screen, StatusTag, T, useUI } from '../src/ui/kit';
import { Avatar } from '../src/ui/avatar';
import { Photo } from '../src/ui/photo';
import { useTheme } from '../src/ui/theme';
import { visitLabel } from '../src/ui/visit';
export default function Coordination() {
  const q = useOp('coord.summary'), { c } = useTheme(), r = useRouter(), { ask } = useUI(), decide = useAct('coord.decideAppraiser', 'Decisão registrada.'), [tab, setTab] = useState<'fila' | 'pedidos' | 'numeros'>('fila'), s = q.data;
  if (!s) return <Screen wide nav={<BottomNav />}>{q.isError ? <Failure error={q.error} retry={q.refetch} /> : <Loading />}</Screen>;
  const queue = s.appraisers.length + s.reviews.length + s.disputes.length, pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : 'sem dados');
  const Item = ({ id }: { id: string }) => { const o = s.orders.find((x) => x.id === id); return o ? <Card label={`${o.model} ${o.year}, ${STATUS_LABEL[o.status]}`} onPress={() => r.push(`/caso?id=${o.id}`)}><StatusTag s={o.status} /><T v="h2">{o.model} {o.year}</T><T v="small" color={c.mute}>{o.code} · {o.district} · {visitLabel(o.visitDate, o.period)}</T></Card> : null; };
  const no = async (userId: string) => { const note = await ask({ title: 'Recusar cadastro', text: 'O motivo é enviado para a pessoa.', ok: 'Recusar', danger: true, input: { label: 'Motivo', min: 5 } }); if (note) decide.mutate({ userId, approve: false, note }); };
  return <Screen wide title="Coordenação" nav={<BottomNav />}><Chips value={tab} onChange={setTab} options={[{ v: 'fila', label: `Para decidir (${queue})` }, { v: 'pedidos', label: 'Pedidos' }, { v: 'numeros', label: 'Números' }]} />
    {!s.money.balanced ? <Notice tone="crit" title="O livro-caixa não fecha">Pare os repasses e investigue antes de continuar.</Notice> : null}{s.stuck ? <Notice tone="crit" title="Envios parados">{plural(s.stuck, 'envio falhou', 'envios falharam')} 5 vezes ou mais.</Notice> : null}
    {tab === 'fila' ? <>{!queue ? <Empty icon="check-circle" title="Fila vazia" text="Laudos, contestações e cadastros novos aparecem aqui." /> : null}
      {s.disputes.length ? <T v="h2">Contestações</T> : null}{s.disputes.map((id) => <Item key={id} id={id} />)}{s.reviews.length ? <T v="h2">Laudos para revisar</T> : null}{s.reviews.map((id) => <Item key={id} id={id} />)}{s.appraisers.length ? <T v="h2">Cadastros de avaliador</T> : null}
      {s.appraisers.map((a) => <Card key={a.id}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Avatar id={a.photoFileId} name={a.name} /><T v="h2" style={{ flex: 1 }}>{a.name}</T></View><T color={c.mute}>{a.specialty} · {a.experience} · {a.area} · {a.reach}</T><T color={c.mute}>{[...a.availability, ...a.equipment].join(' · ')}</T><View style={{ flexDirection: 'row', gap: 10 }}>{a.docFileIds.map((f, i) => <Photo key={f} id={f} size={110} label={`Documento ${i + 1} de ${a.name}`} />)}</View><View style={{ flexDirection: 'row', gap: 10 }}><Button style={{ flex: 1 }} title="Aprovar" busy={decide.isPending} onPress={() => decide.mutate({ userId: a.id, approve: true })} /><Button style={{ flex: 1 }} title="Recusar" kind="danger" onPress={() => no(a.id)} /></View></Card>)}</> : null}
    {tab === 'pedidos' ? (s.orders.length ? s.orders.map((o) => <Item key={o.id} id={o.id} />) : <Empty icon="inbox" title="Nenhum pedido" text="Os pedidos aparecem aqui." />) : null}
    {tab === 'numeros' ? <><Card title="Dinheiro"><Row k="Retido em garantia" v={brl(s.money.heldCents)} /><Row k="Repassado a avaliadores" v={brl(s.money.paidOutCents)} /><Row k="Receita da AutoCheck" v={brl(s.money.revenueCents)} /><Row k="Devolvido a compradores" v={brl(s.money.refundedCents)} /><Row k="Livro-caixa" v={s.money.balanced ? 'Fecha' : 'Não fecha'} strong /></Card>
      <Card title="Piloto"><Row k="Pedidos criados" v={String(s.pilot.orders)} /><Row k="Pedidos pagos" v={String(s.pilot.paid)} /><Row k="Inspeções concluídas" v={String(s.pilot.done)} /><Row k="Inspeções por comprador (meta 1,7)" v={s.pilot.perBuyer.toFixed(1).replace('.', ',')} /><Row k="Entenderam tudo" v={pct(s.pilot.understood, s.pilot.answers)} /><Row k="Contratariam de novo" v={pct(s.pilot.again, s.pilot.answers)} /><Row k="Preço justo ou barato" v={pct(s.pilot.fair, s.pilot.answers)} /><Row k="Lista de espera" v={String(s.waitlist)} /></Card></> : null}
  </Screen>;
}
