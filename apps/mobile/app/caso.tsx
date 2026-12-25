import { STATUS_LABEL, brl, dateBR, timeBR, type OrderStatus } from '@autocheck/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAct, useOp } from '../src/lib/hooks';
import { Button, Card, Failure, Field, Loading, Notice, Row, Screen, StatusTag, T, useUI } from '../src/ui/kit';
import { ReportBody } from '../src/ui/report';
import { useTheme } from '../src/ui/theme';
import { TestNext } from '../src/ui/test-next';
import { visitLabel } from '../src/ui/visit';
const ACC: Record<string, string> = { provedor: 'Provedor de pagamento', garantia: 'Garantia', repasse_avaliador: 'Repasse ao avaliador', receita_autocheck: 'Receita AutoCheck', estorno_comprador: 'Devolução ao comprador' };
export default function Case() {
  const { id } = useLocalSearchParams<{ id: string }>(), q = useOp('coord.case', { orderId: id }), { c } = useTheme(), { ask } = useUI(), [h, setH] = useState(''), i = { orderId: id }, o = q.data;
  const review = useAct('coord.review', (x) => (x.status === 'entregue' ? 'Laudo validado e entregue.' : 'Laudo devolvido ao avaliador.')), solve = useAct('coord.resolve', 'Contestação decidida.'), refund = useAct('coord.refund', 'Valor devolvido ao comprador.');
  if (!o) return <Screen wide back="/coordenacao">{q.isError ? <Failure error={q.error} retry={q.refetch} /> : <Loading />}</Screen>;
  const r = o.reports[0], write = (title: string, text: string, ok: string, danger = false) => ask({ title, text, ok, danger, input: { label: 'Explique a decisão', min: 10 } });
  const keep = async () => { const note = await write('Manter o laudo?', `${brl(o.payoutCents)} vão para o avaliador.`, 'Manter laudo'); if (note) solve.mutate({ ...i, keepReport: true, note }); };
  const giveBack = async () => { const note = await write('Devolver o valor?', `${brl(o.priceCents)} voltam para o comprador.`, 'Devolver', true); if (note) solve.mutate({ ...i, keepReport: false, note }); };
  const adjust = async () => { const note = await write('Pedir ajuste', 'O avaliador recebe este texto e envia uma nova versão.', 'Enviar pedido'); if (note) review.mutate({ ...i, approve: false, note }); };
  const noHistory = o.history && h.trim().length < 10;
  const actions = o.status === 'em_revisao' ? <>{noHistory ? <T v="small" center color={c.mute}>Para validar, preencha o resultado da consulta de histórico.</T> : null}<View style={{ flexDirection: 'row', gap: 10 }}><Button style={{ flex: 1 }} title="Pedir ajuste" kind="ghost" onPress={adjust} /><Button style={{ flex: 1.3 }} title="Validar e entregar" busy={review.isPending} disabled={noHistory} onPress={() => review.mutate({ ...i, approve: true, historyText: h })} /></View></>
    : o.status === 'contestado' && o.dispute ? <View style={{ flexDirection: 'row', gap: 10 }}><Button style={{ flex: 1 }} title="Devolver valor" kind="danger" onPress={giveBack} /><Button style={{ flex: 1 }} title="Manter laudo" busy={solve.isPending} onPress={keep} /></View> : undefined;
  return <Screen wide back="/coordenacao" eyebrow={o.code} title={`${o.model} ${o.year}`} footer={actions}><StatusTag s={o.status} />
    {['entregue', 'repassado', 'estornado'].includes(o.status) ? <TestNext as="comprador" orderId={o.id} to={`/pedido?id=${o.id}`} /> : o.status === 'em_inspecao' && r ? <TestNext as="avaliador" orderId={o.id} to={`/inspecao?id=${o.id}`} /> : null}
    {o.status === 'contestado' && o.dispute ? <Card title="Contestação do comprador" style={{ borderColor: c.warn }}><T>{o.dispute.reason}</T></Card> : null}
    <Card title="Pedido"><Row k="Comprador" v={o.buyerName ?? 'Sem nome'} /><Row k="Avaliador" v={o.appraiserName ?? 'Ainda não definido'} /><Row k="Vendedor" v={o.sellerName ?? 'Ainda não respondeu'} /><Row k="Local" v={o.address ?? o.district} /><Row k="Visita" v={visitLabel(o.visitDate, o.period)} /><Row k="Valor" v={brl(o.priceCents)} strong />{o.closeReason ? <Row k="Encerramento" v={o.closeReason} /> : null}</Card>
    {o.status === 'em_revisao' && o.history ? <Card title="Consulta de histórico" style={{ borderColor: c.main }}><Field label="Resultado da consulta de histórico" value={h} onChangeText={setH} multiline maxLength={2000} hint="O comprador pagou por esta consulta." /></Card> : null}
    {r ? <><T v="h2">Laudo, versão {r.version}</T><ReportBody r={r} /></> : null}
    {o.reports.slice(1).map((x) => <Notice key={x.id} tone="warn" title={`Versão ${x.version} devolvida`}>{x.reviewNote ?? ''}</Notice>)}
    {o.ledger.length ? <Card title="Lançamentos">{o.ledger.map((l) => <Row key={l.id} k={ACC[l.account] ?? l.account} v={brl(l.amountCents)} />)}</Card> : null}
    <Card title="Histórico do pedido">{o.trail.map((a) => <Row key={a.id} k={`${dateBR(a.createdAt)}, ${timeBR(a.createdAt)}`} v={a.action === 'pedido_estado' ? STATUS_LABEL[a.data.para as OrderStatus] : a.action === 'pedido_criado' ? 'Pedido criado' : 'Independência declarada'} />)}</Card>
    {['pago', 'aceito', 'em_inspecao'].includes(o.status) ? <Button title="Encerrar e devolver o valor" kind="danger" busy={refund.isPending} onPress={async () => { const reason = await write('Encerrar o pedido?', `Use quando o avaliador faltar ou o vendedor desmarcar. ${brl(o.priceCents)} voltam para o comprador.`, 'Devolver valor', true); if (reason) refund.mutate({ ...i, reason }); }} /> : null}
  </Screen>;
}
