import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSession, type Profile } from '../src/lib/session';
import { Button, Card, Icon, Link, Mark, Screen, T, type IconName } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
export const HOME: Record<Profile, '/pedidos' | '/avaliador' | '/coordenacao'> = { comprador: '/pedidos', avaliador: '/avaliador', coordenacao: '/coordenacao' };
export default function Welcome() {
  const { state, me, profile } = useSession(), { c } = useTheme(), r = useRouter();
  if (state === 'dentro') return <Redirect href={HOME[profile === 'coordenacao' && !me?.roles.includes('coordenacao') ? 'comprador' : profile]} />;
  const Opt = ({ p, icon, title, text }: { p: Profile; icon: IconName; title: string; text: string }) => <Card label={title} onPress={() => r.push(`/cadastro?p=${p}`)}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
    <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: c.main, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} color="#fff" /></View><View style={{ flex: 1, gap: 2 }}><T v="h2">{title}</T><T color={c.mute}>{text}</T></View><Icon name="chevron-right" /></View></Card>;
  return <Screen bare><View style={{ alignItems: 'center', gap: 12, paddingTop: 56, paddingBottom: 18 }}><Mark size={72} /><T v="h1" center>Bem-vindo à AutoCheck</T><T center color={c.mute}>O laudo independente antes de você fechar a compra de um carro usado.</T></View>
    <Opt p="comprador" icon="search" title="Quero inspecionar um carro" text="Um avaliador independente vai até o carro que você escolheu." /><Opt p="avaliador" icon="tool" title="Quero ser avaliador" text="Receba inspeções perto de você, com repasse claro." />
    <View style={{ gap: 8, paddingTop: 10 }}><T center color={c.mute}>Já usa a AutoCheck?</T><Button kind="ghost" title="Entrar na minha conta" onPress={() => r.push('/entrar')} /></View>
    <View style={{ alignItems: 'center' }}><Link title="Conferir a autenticidade de um laudo" onPress={() => r.push('/verificar')} /></View></Screen>;
}
