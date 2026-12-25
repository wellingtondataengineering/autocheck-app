import { PRICE, brl } from '@autocheck/core';
import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSession, type Profile } from '../src/lib/session';
import { ExampleCard, HowItWorks, ReportContents } from '../src/ui/intro';
import { Button, Card, Icon, Link, Mark, Screen, T } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
export const HOME: Record<Profile, '/pedidos' | '/avaliador' | '/coordenacao'> = { comprador: '/pedidos', avaliador: '/avaliador', coordenacao: '/coordenacao' };
export default function Welcome() {
  const { state, me, profile } = useSession(), { c } = useTheme(), r = useRouter();
  if (state === 'dentro') return <Redirect href={HOME[profile === 'coordenacao' && !me?.roles.includes('coordenacao') ? 'comprador' : profile]} />;
  return <Screen hero={<View style={{ alignItems: 'center', gap: 10 }}><Mark size={64} light /><T v="big" center color={c.onMain}>AutoCheck</T><T v="h1" center color={c.onMain}>Saiba o que está comprando antes de fechar negócio</T><T center color={c.onMain}>Um avaliador independente vai até o carro usado que você escolheu e entrega um laudo com fotos.</T></View>}
    footer={<><Button title="Quero inspecionar um carro" onPress={() => r.push('/cadastro?p=comprador')} /><Button kind="ghost" title="Entrar na minha conta" onPress={() => r.push('/entrar')} /></>}>
    <HowItWorks /><ReportContents /><ExampleCard />
    <T center color={c.mute}><T v="strong">{brl(PRICE.inspection)} por inspeção.</T> Você só paga depois que o vendedor autorizar a visita.</T>
    <Card label="Quero ser avaliador" onPress={() => r.push('/cadastro?p=avaliador')}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Icon name="tool" size={22} color={c.main} /><View style={{ flex: 1 }}><T v="strong">Quero ser avaliador</T><T color={c.mute}>Receba {brl(PRICE.payout)} por inspeção concluída.</T></View><Icon name="chevron-right" /></View></Card>
    <View style={{ alignItems: 'center' }}><Link title="Conferir a autenticidade de um laudo" onPress={() => r.push('/verificar')} /></View></Screen>;
}
