import { PRICE, brl } from '@autocheck/core';
import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSession } from '../src/lib/session';
import { ActionCard, ExampleCard, Features, HowItWorks } from '../src/ui/intro';
import { CarArt } from '../src/ui/car-art';
import { Button, Card, IconTile, Link, Mark, Screen, T } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
export default function Welcome() {
  const { state } = useSession(), { c } = useTheme(), r = useRouter();
  if (state === 'dentro') return <Redirect href="/inicio" />;
  return <Screen overlap hero={<View style={{ alignItems: 'center', gap: 10 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Mark size={40} light /><T v="big" color={c.onHero}>AutoCheck</T></View><CarArt width={210} /><T v="h1" center color={c.onHero}>Saiba o que está comprando antes de fechar negócio</T><T center color={c.onHero}>Um avaliador independente vai até o carro usado que você escolheu e entrega um laudo com fotos.</T></View>}
    footer={<><Button title="Quero inspecionar um carro" onPress={() => r.push('/cadastro?p=comprador')} /><Button kind="ghost" title="Entrar na minha conta" onPress={() => r.push('/entrar')} /></>}>
    <HowItWorks /><Features /><ExampleCard />
    <Card><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><IconTile icon="tag" tone="ok" /><View style={{ flex: 1 }}><T v="strong">{brl(PRICE.inspection)} por inspeção</T><T color={c.mute}>Você só paga depois que o vendedor autorizar a visita.</T></View></View></Card>
    <ActionCard icon="tool" title="Quero ser avaliador" text={`Receba ${brl(PRICE.payout)} por inspeção concluída.`} onPress={() => r.push('/cadastro?p=avaliador')} />
    <View style={{ alignItems: 'center' }}><Link title="Conferir a autenticidade de um laudo" onPress={() => r.push('/verificar')} /></View></Screen>;
}
