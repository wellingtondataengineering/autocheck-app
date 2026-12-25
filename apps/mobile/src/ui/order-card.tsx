import { STATUS_LABEL, brl, type OpOutput, type OrderStatus } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Card, Icon, IconTile, StatusTag, T } from './kit';
import { useTheme } from './theme';
import { visitLabel } from './visit';
export type OrderItem = OpOutput<'orders.list'>[number];
/** Etapas em que o próximo passo é do comprador. */
export const TODO: Partial<Record<OrderStatus, string>> = { criado: 'Enviar convite ao vendedor', recusado: 'Propor outro horário', autorizado: 'Pagar e confirmar a visita', entregue: 'Ver o laudo' };
const WAIT: Partial<Record<OrderStatus, string>> = { pago: 'Estamos buscando um avaliador. Você não precisa fazer nada.', aceito: 'O avaliador vai até o carro no horário marcado.', em_inspecao: 'O avaliador está com o carro agora.', em_revisao: 'A coordenação está conferindo o laudo.', contestado: 'A coordenação está analisando sua contestação.' };
export const isLive = (o: OrderItem) => !!(TODO[o.status] || WAIT[o.status]);
const STAGE: Partial<Record<OrderStatus, number>> = { criado: 1, recusado: 1, autorizado: 2, pago: 3, aceito: 4, em_inspecao: 5, em_revisao: 6, entregue: 7 };
export function OrderCard({ o }: { o: OrderItem }) {
  const { c } = useTheme(), r = useRouter(), todo = TODO[o.status], wait = WAIT[o.status], at = STAGE[o.status];
  return <Card label={`${o.model} ${o.year}, ${STATUS_LABEL[o.status]}`} onPress={() => r.push(`/pedido?id=${o.id}`)} style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', gap: 14 }}><IconTile icon="car" size={52} /><View style={{ flex: 1, gap: 4 }}><StatusTag s={o.status} /><T v="h2">{o.model} {o.year}</T><T v="small" color={c.mute}>{o.district} · {visitLabel(o.visitDate, o.period)} · {brl(o.priceCents)}</T></View></View>
    {at ? <View style={{ flexDirection: 'row', gap: 4 }} role="progressbar" aria-label={`Etapa ${at} de 7`} aria-valuenow={at} aria-valuemin={1} aria-valuemax={7}>{Array.from({ length: 7 }, (_, i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < at ? c.main : c.card2 }} />)}</View> : null}
    {wait ? <T color={c.mute}>{wait}</T> : null}
    {todo ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.main, borderRadius: 14, minHeight: 48, paddingHorizontal: 14 }}><T v="strong" color={c.onMain}>{todo}</T><Icon name="arrow-right" color={c.onMain} /></View> : null}</Card>;
}
