import { usePathname, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { homeOf } from '../lib/home';
import { useOp } from '../lib/hooks';
import { useSession } from '../lib/session';
import { Icon, type IconName } from './kit';
import { F, useTheme } from './theme';
/** Menu das telas principais. Entre elas a pilha não cresce: voltar sempre leva ao início. */
export function BottomNav() {
  const { me, profile } = useSession(), { c } = useTheme(), r = useRouter(), path = usePathname(), home = homeOf(profile, me);
  const n = useOp('notifications.list', undefined, { every: 10_000 }), news = n.data?.filter((x) => !x.readAt).length ?? 0;
  const go = (to: string) => { if (to === path) return; if (to === '/inicio') r.dismissTo('/inicio'); else if (path === '/inicio') r.push(to as never); else r.replace(to as never); };
  const items: [string, string, IconName][] = [['/inicio', 'Início', 'home'], [home, { '/pedidos': 'Pedidos', '/avaliador': 'Inspeções', '/coordenacao': 'Painel' }[home], 'clipboard'], ['/avisos', 'Avisos', 'bell'], ['/ajuda', 'Ajuda', 'help-circle'], ['/conta', 'Conta', 'user']];
  return <View role="tablist" style={{ flexDirection: 'row' }}>{items.map(([to, label, icon]) => { const on = path === to, badge = to === '/avisos' ? news : 0; return (
    <Pressable key={to} role="tab" aria-selected={on} aria-label={badge ? `${label}, ${badge} ${badge === 1 ? 'novo' : 'novos'}` : label} onPress={() => go(to)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 66, paddingVertical: 8 }}>
      <View style={{ width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.soft : 'transparent' }}><Icon name={icon} size={22} color={on ? c.main : c.mute} />{badge ? <View style={{ position: 'absolute', top: -4, left: 28, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: c.crit, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Text style={{ color: c.card, fontSize: 11, fontFamily: F.b7 }}>{badge > 9 ? '9+' : badge}</Text></View> : null}</View>
      <Text style={{ fontFamily: on ? F.b7 : F.b6, fontSize: 13, color: on ? c.main : c.mute }}>{label}</Text></Pressable>); })}</View>;
}
