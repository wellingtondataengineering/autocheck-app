import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Bullet, Card, Icon, T, Tag } from './kit';
import { useTheme } from './theme';
function Steps({ title, steps }: { title: string; steps: [string, string][] }) {
  const { c } = useTheme();
  return <View style={{ gap: 14 }}><T v="h2">{title}</T>{steps.map(([a, b], i) => <View key={a} style={{ flexDirection: 'row', gap: 14 }}>
    <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><T v="strong" color={c.main}>{String(i + 1)}</T></View>
    <View style={{ flex: 1 }}><T v="strong">{a}</T><T color={c.mute}>{b}</T></View></View>)}</View>;
}
export const HowItWorks = () => <Steps title="Como funciona" steps={[['Você escolhe o carro e o horário', 'Informe o modelo e o bairro onde ele está.'], ['O vendedor autoriza a visita', 'Só depois disso você paga.'], ['Você recebe o laudo no app', 'O avaliador vai até o carro e a nossa coordenação confere tudo.']]} />;
export const InspectionSteps = () => <Steps title="Como será a inspeção" steps={[['Aceite um pedido perto de você', 'O valor do repasse aparece antes de aceitar.'], ['Siga o checklist de 8 grupos', 'Com fotos de cada um. Funciona mesmo sem internet.'], ['Envie o laudo e receba por Pix', 'Depois que o comprador aceita ou o prazo de contestação acaba.']]} />;
export const ReportContents = () => <Card title="O que vem no laudo"><Bullet>Veredito claro: comprar, negociar ou desistir</Bullet><Bullet>Fotos e situação de 8 partes do carro</Bullet><Bullet>Custo estimado dos reparos, para você negociar</Bullet></Card>;
/** Prévia que abre o laudo de exemplo. */
export function ExampleCard() {
  const { c } = useTheme(), r = useRouter();
  return <Card label="Ver um exemplo de laudo" onPress={() => r.push('/exemplo')}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><View style={{ flex: 1, gap: 6 }}>
    <T v="h2">Ver um exemplo de laudo</T><T color={c.mute}>Veja o que você recebe antes de pedir.</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Tag tone="crit">1 crítico</Tag><Tag tone="warn">2 de atenção</Tag><Tag tone="ok">4 sem problema</Tag></View></View><Icon name="chevron-right" /></View></Card>;
}
