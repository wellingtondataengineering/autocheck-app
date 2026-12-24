import { STATUS_LABEL, brl } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useOp } from '../src/lib/hooks';
import { HeaderActions } from '../src/ui/header';
import { Button, Card, Empty, Failure, Loading, Screen, StatusTag, T } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { visitLabel } from '../src/ui/visit';
export default function Orders() {
  const q = useOp('orders.list'), r = useRouter(), { c } = useTheme();
  return <Screen title="Suas inspeções" right={<HeaderActions />} footer={<Button title="Pedir inspeção" icon="plus" onPress={() => r.push('/novo')} />}>
    {q.isError ? <Failure error={q.error} retry={q.refetch} /> : !q.data ? <Loading /> : !q.data.length ? <Empty icon="search" title="Escolheu um carro?" text="Informe os dados do carro e receba um laudo independente antes de fechar negócio." /> :
      q.data.map((o) => <Card key={o.id} label={`${o.model} ${o.year}, ${STATUS_LABEL[o.status]}`} onPress={() => r.push(`/pedido?id=${o.id}`)}><StatusTag s={o.status} /><T v="h2">{o.model} {o.year}</T><T v="small" color={c.mute}>{o.district} · {visitLabel(o.visitDate, o.period)}</T><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small" color={c.mute}>{o.code}</T><T v="strong">{brl(o.priceCents)}</T></View></Card>)}
  </Screen>;
}
