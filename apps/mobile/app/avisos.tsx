import { dateBR, timeBR } from '@autocheck/core';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useOp } from '../src/lib/hooks';
import { useSession } from '../src/lib/session';
import { Card, Empty, Failure, Icon, Loading, Screen, T } from '../src/ui/kit';
import { BottomNav } from '../src/ui/nav';
import { useTheme } from '../src/ui/theme';
const PAGE = { comprador: '/pedido', avaliador: '/inspecao' } as const;
export default function Notices() {
  const q = useOp('notifications.list', undefined, { every: 10_000 }), { call, profile, setProfile } = useSession(), { c } = useTheme(), r = useRouter(), qc = useQueryClient();
  // Ao sair da tela, tudo o que foi mostrado conta como lido.
  useFocusEffect(useCallback(() => () => { call('notifications.read').then(() => qc.invalidateQueries({ queryKey: ['notifications.list'] })).catch(() => undefined); }, [call, qc]));
  return <Screen nav={<BottomNav />} title="Avisos">{q.isError ? <Failure error={q.error} retry={q.refetch} /> : !q.data ? <Loading /> : !q.data.length ? <Empty icon="bell" title="Nenhum aviso" text="Cada mudança nos seus pedidos aparece aqui." /> : q.data.map((n) => {
    const as = n.as, open = as && n.orderId ? () => { if (profile !== as) setProfile(as); r.push(`${PAGE[as]}?id=${n.orderId}`); } : undefined;
    return <Card key={n.id} label={open ? `${n.title} ${n.body} Abrir` : undefined} onPress={open} style={n.readAt ? undefined : { borderColor: c.main }}><View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><View style={{ flex: 1, gap: 6 }}><T v="strong">{n.title}</T><T>{n.body}</T><T v="small" color={c.mute}>{dateBR(n.createdAt)}, {timeBR(n.createdAt)}</T></View>{open ? <Icon name="chevron-right" /> : null}</View></Card>; })}</Screen>;
}
