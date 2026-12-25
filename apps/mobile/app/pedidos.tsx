import { STATUS_LABEL, brl, type OpOutput, type OrderStatus } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useOp } from '../src/lib/hooks';
import { useSession } from '../src/lib/session';
import { HeaderActions } from '../src/ui/header';
import { ExampleCard } from '../src/ui/intro';
import { Bullet, Button, Card, Failure, Icon, Link, Loading, Screen, StatusTag, T } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { visitLabel } from '../src/ui/visit';
import { first } from './avaliador';
type Item = OpOutput<'orders.list'>[number];
/** Etapas em que o próximo passo é do comprador. */
const TODO: Partial<Record<OrderStatus, string>> = { criado: 'Enviar convite ao vendedor', recusado: 'Propor outro horário', autorizado: 'Pagar e confirmar a visita', entregue: 'Ver o laudo' };
const WAIT: Partial<Record<OrderStatus, string>> = { pago: 'Estamos buscando um avaliador. Você não precisa fazer nada.', aceito: 'O avaliador vai até o carro no horário marcado.', em_inspecao: 'O avaliador está com o carro agora.', em_revisao: 'A coordenação está conferindo o laudo.', contestado: 'A coordenação está analisando sua contestação.' };
export default function Orders() {
  const q = useOp('orders.list'), { me } = useSession(), r = useRouter(), { c } = useTheme(), hi = `Olá${first(me?.name)}`, go = () => r.push('/novo');
  if (!q.data) return <Screen title={hi} right={<HeaderActions />}>{q.isError ? <Failure error={q.error} retry={q.refetch} /> : <Loading />}</Screen>;
  const Start = ({ title }: { title: string }) => <Card style={{ backgroundColor: c.soft, borderColor: c.main, padding: 20, gap: 12 }}><T v="h1">{title}</T><T>Tenha em mãos:</T><Bullet>Modelo, ano e quilometragem</Bullet><Bullet>Bairro onde o carro está</Bullet><Button title="Pedir inspeção" icon="plus" onPress={go} /></Card>;
  const help = <Link title="Dúvidas sobre preço, cancelamento e devolução" onPress={() => r.push('/ajuda')} />;
  if (!q.data.length) return <Screen title={hi} right={<HeaderActions />}><Start title="Já escolheu o carro?" /><ExampleCard />{help}</Screen>;
  const live = q.data.filter((o) => TODO[o.status] || WAIT[o.status]), past = q.data.filter((o) => !live.includes(o));
  const One = (o: Item) => { const todo = TODO[o.status]; return <Card key={o.id} label={`${o.model} ${o.year}, ${STATUS_LABEL[o.status]}`} style={todo ? { borderColor: c.main } : undefined} onPress={() => r.push(`/pedido?id=${o.id}`)}><StatusTag s={o.status} /><T v="h2">{o.model} {o.year}</T>
    <T v="small" color={c.mute}>{o.district} · {visitLabel(o.visitDate, o.period)} · {brl(o.priceCents)}</T>{WAIT[o.status] ? <T>{WAIT[o.status]}</T> : null}
    {todo ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.main, borderRadius: 10, minHeight: 46, paddingHorizontal: 14, marginTop: 4 }}><T v="strong" color={c.onMain}>{todo}</T><Icon name="arrow-right" color={c.onMain} /></View> : null}</Card>; };
  return <Screen title={hi} right={<HeaderActions />} footer={live.length ? <Button title="Pedir inspeção" icon="plus" kind={live.some((o) => TODO[o.status]) ? 'ghost' : 'main'} onPress={go} /> : undefined}>
    {live.length ? <T v="h2">Em andamento</T> : <Start title="Vai ver outro carro?" />}{live.map(One)}{past.length ? <T v="h2">Anteriores</T> : null}{past.map(One)}
    {q.data.some((o) => ['entregue', 'contestado', 'repassado'].includes(o.status)) ? null : <ExampleCard />}{help}</Screen>;
}
