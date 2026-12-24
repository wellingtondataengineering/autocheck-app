import { dateBR, timeBR } from '@autocheck/core';
import { useEffect } from 'react';
import { useOp } from '../src/lib/hooks';
import { useSession } from '../src/lib/session';
import { Card, Empty, Failure, Loading, Screen, T } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
export default function Notices() {
  const q = useOp('notifications.list', undefined, { every: 10_000 }), { call } = useSession(), { c } = useTheme();
  useEffect(() => () => { call('notifications.read').catch(() => undefined); }, [call]);
  return <Screen back title="Avisos">{q.isError ? <Failure error={q.error} retry={q.refetch} /> : !q.data ? <Loading /> : !q.data.length ? <Empty icon="bell" title="Nenhum aviso" text="Cada mudança nos seus pedidos aparece aqui." /> : q.data.map((n) => <Card key={n.id} style={n.readAt ? undefined : { borderColor: c.main }}><T v="strong">{n.title}</T><T>{n.body}</T><T v="small" color={c.mute}>{dateBR(n.createdAt)}, {timeBR(n.createdAt)}</T></Card>)}</Screen>;
}
