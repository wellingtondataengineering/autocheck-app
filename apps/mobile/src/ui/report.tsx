import { GROUPS, VERDICTS, brl, dateBR, type Report, type ItemStatus } from '@autocheck/core';
import { View } from 'react-native';
import { Bullet, Card, ItemTag, Notice, T } from './kit';
import { Photo } from './photo';
import { useTheme } from './theme';
const ORDER: ItemStatus[] = ['crit', 'warn', 'nv', 'ok'];
export function ReportBody({ r }: { r: Report }) {
  const { c } = useTheme(), sorted = [...r.items].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)), n = (s: ItemStatus) => r.items.filter((i) => i.status === s).length;
  return <>
    <Notice tone={r.verdict === 'comprar' ? 'ok' : r.verdict === 'negociar' ? 'warn' : 'crit'}><T v="label">Veredito do avaliador</T><T v="h1">{VERDICTS[r.verdict]}</T><T>{r.summary}</T>
      {r.repairMaxCents ? <T v="strong">Reparos estimados: {brl(r.repairMinCents)} a {brl(r.repairMaxCents)}</T> : null}</Notice>
    <Card title="Resumo dos 8 itens"><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{([['crit', n('crit') === 1 ? 'crítico' : 'críticos'], ['warn', 'de atenção'], ['ok', 'sem problema'], ['nv', n('nv') === 1 ? 'não visto' : 'não vistos']] as const).map(([s, l]) => <View key={s} style={{ alignItems: 'center', flex: 1 }}><T v="big" color={{ crit: c.crit, warn: c.warn, ok: c.ok, nv: c.mute }[s]}>{n(s)}</T><T v="small" center color={c.mute}>{l}</T></View>)}</View></Card>
    <Card title="Itens inspecionados">{sorted.map((i, k) => { const g = GROUPS.find((x) => x.key === i.groupKey)!; return (
      <View key={i.groupKey} style={{ gap: 6, paddingVertical: 10, borderTopWidth: k ? 1 : 0, borderColor: c.line }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><T v="strong" style={{ flex: 1 }}>{g.label}</T><ItemTag s={i.status} /></View>
        {i.note ? <T color={c.mute}>{i.note}</T> : null}{i.fileIds.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{i.fileIds.map((f, x) => <Photo key={f} id={f} label={`Foto ${x + 1} de ${g.short}`} />)}</View> : null}</View>); })}</Card>
    {r.historyText ? <Card title="Histórico do veículo"><T>{r.historyText}</T></Card> : null}
    {r.nextSteps ? <Card title="Próximos passos">{r.nextSteps.split('\n').filter(Boolean).map((s) => <Bullet key={s} icon="arrow-right" color={c.main}>{s}</Bullet>)}</Card> : null}
    <T v="small" color={c.mute}>O laudo registra o estado do carro em {dateBR(r.submittedAt)} e não garante ausência de defeitos futuros. Itens não verificáveis trazem o motivo.</T>
  </>;
}
