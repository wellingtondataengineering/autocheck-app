import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Bullet, Card, Icon, IconTile, T, Tag, type IconName } from './kit';
import { useTheme } from './theme';
function Steps({ title, steps }: { title: string; steps: [IconName | 'car', string, string][] }) {
  const { c } = useTheme();
  return <Card style={{ gap: 14 }}><T v="h2">{title}</T><View>{steps.map(([icon, a, b], i) => <View key={a} style={{ flexDirection: 'row', gap: 14 }}>
    <View style={{ alignItems: 'center' }}><IconTile icon={icon} size={42} />{i < steps.length - 1 ? <View style={{ flex: 1, width: 2, minHeight: 14, backgroundColor: c.soft }} /> : null}</View>
    <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 16 : 0 }}><T v="strong">{i + 1}. {a}</T><T color={c.mute}>{b}</T></View></View>)}</View></Card>;
}
export const HowItWorks = () => <Steps title="Como funciona" steps={[['car', 'Você escolhe o carro e o horário', 'Informe o modelo e o bairro onde ele está.'], ['user-check', 'O vendedor autoriza a visita', 'Só depois disso você paga.'], ['file-text', 'Você recebe o laudo no app', 'O avaliador vai até o carro e a nossa coordenação confere tudo.']]} />;
export const InspectionSteps = () => <Steps title="Como será a inspeção" steps={[['map-pin', 'Aceite um pedido perto de você', 'O valor do repasse aparece antes de aceitar.'], ['camera', 'Siga o checklist de 8 grupos', 'Com fotos de cada um. Funciona mesmo sem internet.'], ['dollar-sign', 'Envie o laudo e receba por Pix', 'Depois que o comprador aceita ou o prazo de contestação acaba.']]} />;
const FEATURES: [IconName, 'main' | 'ok' | 'warn' | 'crit', string, string][] = [
  ['user-check', 'main', 'Avaliador independente', 'Vai até o carro e não tem vínculo com o vendedor.'],
  ['check-square', 'ok', '8 partes verificadas', 'Motor, pintura, pneus, freios, parte elétrica e mais.'],
  ['camera', 'warn', 'Laudo com fotos', 'Diz se vale comprar, negociar ou desistir.'],
  ['lock', 'main', 'Pagamento protegido', 'Retido até você aceitar o laudo ou acabar o prazo de contestação.'],
];
/** O que o app faz, em quatro blocos. */
export function Features() {
  const { c } = useTheme();
  return <View style={{ gap: 12 }}><T v="h2">O que a AutoCheck faz por você</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{FEATURES.map(([icon, tone, a, b]) =>
    <Card key={a} style={{ flexGrow: 1, flexBasis: '46%', padding: 16, gap: 10 }}><IconTile icon={icon} tone={tone} size={42} /><View style={{ gap: 3 }}><T v="strong">{a}</T><T v="small" color={c.mute}>{b}</T></View></Card>)}</View></View>;
}
/** O que vem no laudo, com atalho para o exemplo. */
export function ExampleCard() {
  const { c } = useTheme(), r = useRouter();
  return <Card label="Ver um exemplo de laudo" onPress={() => r.push('/exemplo')} style={{ gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><IconTile icon="file-text" /><T v="h2" style={{ flex: 1 }}>O que vem no laudo</T></View>
    <View style={{ gap: 6 }}><Bullet>Veredito claro: comprar, negociar ou desistir</Bullet><Bullet>Fotos e situação de 8 partes do carro</Bullet><Bullet>Custo estimado dos reparos, para você negociar</Bullet></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Tag tone="crit">1 crítico</Tag><Tag tone="warn">2 de atenção</Tag><Tag tone="ok">4 sem problema</Tag></View>
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><T v="strong" color={c.main}>Ver um exemplo de laudo</T><Icon name="arrow-right" color={c.main} /></View></Card>;
}
/** Cartão grande de escolha. */
export function ActionCard({ icon, title, text, tag, main, onPress }: { icon: IconName | 'car'; title: string; text: string; tag?: string; main?: boolean; onPress(): void }) {
  const { c } = useTheme();
  return <Card label={title} onPress={onPress}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><IconTile icon={icon} size={56} tone={main ? 'solid' : 'main'} /><View style={{ flex: 1, gap: 4 }}>{tag ? <Tag tone="warn">{tag}</Tag> : null}<T v="h2">{title}</T><T color={c.mute}>{text}</T></View><Icon name="chevron-right" size={22} color={c.main} /></View></Card>;
}
