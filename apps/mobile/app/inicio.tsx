import { PRICE, brl } from '@autocheck/core';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { holds, homeOf } from '../src/lib/home';
import { useOp } from '../src/lib/hooks';
import { memo } from '../src/lib/memo';
import { useSession, type Profile } from '../src/lib/session';
import { ActionCard, ExampleCard, Features } from '../src/ui/intro';
import { CarArt } from '../src/ui/car-art';
import { Link, Mark, Screen, T } from '../src/ui/kit';
import { BottomNav } from '../src/ui/nav';
import { OrderCard, TODO, isLive } from '../src/ui/order-card';
import { F, useTheme } from '../src/ui/theme';
import { first } from './avaliador';
const JOB: Record<string, string> = { aprovado: 'Veja os pedidos perto de você e acompanhe suas inspeções.', recusado: 'Seu cadastro não foi aprovado. Veja o motivo e envie de novo.' };
/** Boas-vindas de quem já tem conta. O app sempre abre aqui, e a pessoa escolhe o que quer fazer. */
export default function Home() {
  const { me, profile, setProfile } = useSession(), { c } = useTheme(), r = useRouter(), q = useOp('orders.list'), [wants, setWants] = useState(false);
  const now = useRef({ me, profile, setProfile }); now.current = { me, profile, setProfile };
  // Quem só olhou o cadastro de avaliador, sem enviar, não fica preso nele.
  useFocusEffect(useCallback(() => { const x = now.current; if (holds(x.profile, x.me)) return setWants(memo.has('avaliador')); setWants(x.profile === 'avaliador'); x.setProfile('comprador'); }, []));
  const open = (p: Profile) => { setProfile(p); r.push(p === 'comprador' && q.data && !q.data.length ? '/novo' : homeOf(p, me)); };
  const live = (q.data ?? []).filter(isLive), next = live.find((o) => TODO[o.status]) ?? live[0], st = me?.appraiserStatus, ask = wants && !st;
  const job = <ActionCard key="avaliador" icon="tool" main={ask} title={st ? 'Trabalhar como avaliador' : ask ? 'Continuar cadastro de avaliador' : 'Quero ser avaliador'} tag={st && !JOB[st] ? 'Cadastro em análise' : undefined}
    text={st ? JOB[st] ?? 'A coordenação está conferindo seus documentos.' : ask ? 'São 3 etapas rápidas. Você pode parar e voltar depois.' : `Tem experiência com carros? Receba ${brl(PRICE.payout)} por inspeção concluída.`} onPress={() => open('avaliador')} />;
  return <Screen overlap nav={<BottomNav />} hero={<View style={{ gap: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Mark size={26} light /><Text style={{ fontFamily: F.d7, fontSize: 19, color: c.onHero }}>AutoCheck</Text></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1, gap: 2 }}><T color={c.onHero}>Olá{first(me?.name)}</T><T v="h1" color={c.onHero}>O que você quer fazer hoje?</T></View><CarArt width={128} /></View>
    <T color={c.onHero}>A AutoCheck leva um avaliador independente até o carro usado que você quer comprar. Você recebe um laudo com fotos antes de fechar negócio.</T></View>}>
    {ask ? job : null}{next ? <OrderCard o={next} /> : null}
    <ActionCard icon="car" main={!ask} title={q.data?.length ? 'Meus pedidos de inspeção' : 'Inspecionar um carro'} text={q.data?.length ? 'Acompanhe seus pedidos ou peça outra inspeção.' : 'Informe o carro e o horário. O vendedor autoriza e só então você paga.'} onPress={() => open('comprador')} />
    {ask ? null : job}{me?.roles.includes('coordenacao') ? <ActionCard icon="clipboard" title="Painel da coordenação" text="Valide laudos, contestações e cadastros de avaliadores." onPress={() => open('coordenacao')} /> : null}
    <Features /><ExampleCard /><View style={{ alignItems: 'center' }}><Link title="Ver como funciona, preço e cancelamento" onPress={() => r.push('/ajuda')} /></View></Screen>;
}
