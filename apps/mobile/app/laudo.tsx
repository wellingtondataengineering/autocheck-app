import { brl, dateBR, reportHtml, timeBR } from '@autocheck/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAct, useOp } from '../src/lib/hooks';
import { share, verifyUrl } from '../src/lib/links';
import { openPdf } from '../src/lib/pdf';
import { useSession } from '../src/lib/session';
import { Button, Card, Chips, Failure, Loading, Notice, Row, Screen, T, useUI } from '../src/ui/kit';
import { ReportBody } from '../src/ui/report';
import { useTheme } from '../src/ui/theme';
const Q = { understood: ['Você entendeu os principais achados?', ['Tudo', 'Quase tudo', 'Pouco']], decision: ['O que você faria com este laudo?', ['Compraria', 'Negociaria', 'Desistiria']], again: ['Contrataria de novo para outro carro?', ['Sim', 'Talvez', 'Não']], price: ['O preço foi…', ['Barato', 'Justo', 'Caro']] } as const;
const NAME = { understood: 'achados', decision: 'decisão', again: 'nova contratação', price: 'preço' };
export default function ReportPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), q = useOp('orders.get', { orderId: id }), { c } = useTheme(), { call } = useSession(), { ask, toast } = useUI(), [busy, setBusy] = useState(false), [f, setF] = useState<Record<string, string>>({});
  const accept = useAct('orders.acceptReport', 'Laudo aceito. Obrigado!'), dispute = useAct('orders.dispute', 'Contestação registrada.'), fb = useAct('orders.feedback', 'Obrigado pela sua opinião!');
  const o = q.data, r = o?.report;
  if (!o || !r) return <Screen back={`/pedido?id=${id}`}>{q.isError ? <Failure error={q.error} retry={q.refetch} /> : o ? <Notice tone="main">O laudo ainda não foi entregue.</Notice> : <Loading />}</Screen>;
  const pdf = async () => { setBusy(true); try { const ph: Record<string, string> = {}; for (const f of r.items.flatMap((i) => i.fileIds)) ph[f] = (await call('files.get', { fileId: f })).uri; await openPdf(reportHtml(o, ph, verifyUrl(r.verifyCode)), `Laudo ${o.code}`); } catch (e) { toast((e as Error).message, 'crit'); } finally { setBusy(false); } };
  const send = async () => { if (await share(`Laudo AutoCheck ${o.code} do ${o.model} ${o.year}. Confira a autenticidade: ${verifyUrl(r.verifyCode)}`)) toast('Link copiado.'); };
  const contest = async () => { const t = await ask({ title: 'Contestar o laudo', text: 'A coordenação analisa de novo e o repasse ao avaliador fica retido.', ok: 'Enviar contestação', input: { label: 'O que está errado?', placeholder: 'Diga o item e o que você encontrou', min: 15 } }); if (t) dispute.mutate({ orderId: o.id, reason: t }); };
  const ok = async () => { if (await ask({ title: 'Aceitar o laudo?', text: `O repasse de ${brl(o.payoutCents)} é liberado ao avaliador e não será mais possível contestar.`, ok: 'Aceitar laudo' })) accept.mutate({ orderId: o.id }); };
  return <Screen back={`/pedido?id=${o.id}`} eyebrow={`Laudo ${o.code}`} title={`${o.model} ${o.year}`} footer={o.status === 'entregue' ? <><T v="small" center color={c.mute}>Conteste até {dateBR(o.releaseAt!)}, {timeBR(o.releaseAt!)}. Depois, o repasse é liberado.</T><View style={{ flexDirection: 'row', gap: 10 }}><Button style={{ flex: 1 }} title="Contestar" kind="danger" busy={dispute.isPending} onPress={contest} /><Button style={{ flex: 1 }} title="Aceitar laudo" busy={accept.isPending} onPress={ok} /></View></> : undefined}>
    <T color={c.mute}>{o.km.toLocaleString('pt-BR')} km · {o.district} · {dateBR(r.submittedAt)}</T>
    <ReportBody r={r} />
    <View style={{ flexDirection: 'row', gap: 10 }}><Button style={{ flex: 1 }} kind="ghost" icon="download" title="Baixar PDF" busy={busy} onPress={pdf} /><Button style={{ flex: 1 }} kind="ghost" icon="share-2" title="Compartilhar" onPress={send} /></View>
    <Card title="Quem assina"><Row k="Avaliador" v={o.appraiser?.name ?? ''} /><Row k="Revisão" v="Coordenação AutoCheck" /><Row k="Versão" v={String(r.version)} /><Row k="Código de verificação" v={r.verifyCode} /></Card>
    {o.dispute ? <Card title="Sua contestação"><T>{o.dispute.reason}</T>{o.dispute.resolution ? <Notice tone="main" title={o.dispute.status === 'laudo_mantido' ? 'Laudo mantido' : 'Valor devolvido'}>{o.dispute.resolution}</Notice> : <T color={c.mute}>Em análise pela coordenação.</T>}</Card> : null}
    {o.feedback ? null : <Card title="O laudo ajudou você?">{(Object.keys(Q) as (keyof typeof Q)[]).map((k) => <Chips key={k} label={Q[k][0]} options={Q[k][1] as readonly string[]} value={f[k] ?? null} onChange={(v) => setF({ ...f, [k]: v })} />)}<Button kind="ghost" title="Enviar respostas" need={(Object.keys(Q) as (keyof typeof Q)[]).filter((k) => !f[k]).map((k) => NAME[k])} busy={fb.isPending} onPress={() => fb.mutate({ orderId: o.id, ...f } as never)} /></Card>}
  </Screen>;
}
