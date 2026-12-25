import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useOp } from '../src/lib/hooks';
import { ExampleCard } from '../src/ui/intro';
import { Bullet, Button, Card, Failure, IconTile, Link, Loading, Screen, T } from '../src/ui/kit';
import { BottomNav } from '../src/ui/nav';
import { OrderCard, TODO, isLive } from '../src/ui/order-card';
export default function Orders() {
  const q = useOp('orders.list'), r = useRouter(), go = () => r.push('/novo'), title = 'Meus pedidos';
  if (!q.data) return <Screen title={title} nav={<BottomNav />}>{q.isError ? <Failure error={q.error} retry={q.refetch} /> : <Loading />}</Screen>;
  const live = q.data.filter(isLive), past = q.data.filter((o) => !isLive(o));
  const start = <Card style={{ gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><IconTile icon="car" size={52} /><T v="h2" style={{ flex: 1 }}>{q.data.length ? 'Vai ver outro carro?' : 'Já escolheu o carro?'}</T></View><T>Tenha em mãos:</T><Bullet>Modelo, ano e quilometragem</Bullet><Bullet>Bairro onde o carro está</Bullet><Button title="Pedir inspeção" icon="plus" onPress={go} /></Card>;
  return <Screen title={title} nav={<BottomNav />} footer={live.length ? <Button title="Pedir inspeção" icon="plus" kind={live.some((o) => TODO[o.status]) ? 'ghost' : 'main'} onPress={go} /> : undefined}>
    {live.length ? <T v="h2">Em andamento</T> : start}{live.map((o) => <OrderCard key={o.id} o={o} />)}{past.length ? <T v="h2">Anteriores</T> : null}{past.map((o) => <OrderCard key={o.id} o={o} />)}
    {q.data.some((o) => ['entregue', 'contestado', 'repassado'].includes(o.status)) ? null : <ExampleCard />}<Link title="Dúvidas sobre preço, cancelamento e devolução" onPress={() => r.push('/ajuda')} /></Screen>;
}
