import { HOLD, PERIODS, brl, dateBR, maskPhone, timeBR, type BuyerOrder, type OrderStatus, type Period } from '@autocheck/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { IS_LOCAL } from '../src/lib/gateway';
import { useAct, useOp } from '../src/lib/hooks';
import { email, inviteUrl, share, whatsapp } from '../src/lib/links';
import { Linking, View } from 'react-native';
import { Avatar } from '../src/ui/avatar';
import { Bullet, Button, Card, Check, Chips, Failure, Field, Link, Loading, Notice, Row, Screen, StatusTag, T, Timeline, useUI } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { TestNext } from '../src/ui/test-next';
import { VisitPicker, visitLabel } from '../src/ui/visit';
const FLOW: OrderStatus[] = ['criado', 'autorizado', 'pago', 'aceito', 'em_inspecao', 'em_revisao', 'entregue'];
export default function OrderPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), q = useOp('orders.get', { orderId: id }, { every: 4000 }), info = useOp('app.info', undefined, { every: false });
  if (!q.data) return <Screen back="/pedidos">{q.isError ? <Failure error={q.error} retry={q.refetch} /> : <Loading />}</Screen>;
  return <Body o={q.data} test={!!info.data?.testMode} />;
}
function Body({ o, test }: { o: BuyerOrder; test: boolean }) {
  const { c } = useTheme(), r = useRouter(), { ask } = useUI(), cancel = useAct('orders.cancel', 'Pedido cancelado.'), id = { orderId: o.id };
  const at = FLOW.indexOf(o.status === 'recusado' ? 'criado' : o.status), delivered = !!o.deliveredAt, step = (i: number) => (delivered || i < at ? 'done' : i === at ? 'now' : 'next') as 'done' | 'now' | 'next';
  const stop = async () => { if (await ask({ title: 'Cancelar este pedido?', text: o.paidAt ? `${brl(o.priceCents)} voltam para você.` : 'Nada foi cobrado.', ok: 'Cancelar pedido', danger: true })) cancel.mutate(id); };
  const closed = ['estornado', 'cancelado'].includes(o.status);
  return <Screen back="/pedidos" title={`${o.model} ${o.year}`} footer={delivered ? <Button title="Abrir laudo" icon="file-text" onPress={() => r.push(`/laudo?id=${o.id}`)} /> : undefined}>
    <StatusTag s={o.status} />
    {closed ? <Notice tone="main" title={o.status === 'estornado' ? `${brl(o.payment?.amountCents ?? o.priceCents)} devolvidos` : 'Pedido encerrado'}>{o.closeReason ?? ''}</Notice> : null}
    {o.status === 'criado' ? <Invite o={o} test={test} /> : null}
    {o.status === 'recusado' ? <Notice tone="warn" title="O vendedor não pode neste horário">Nada foi cobrado. Proponha outro dia ou cancele sem custo.</Notice> : null}
    {o.status === 'autorizado' ? <Pay o={o} test={test} /> : null}
    {o.status === 'pago' ? <Notice tone="main" title="Buscando avaliador">Se ninguém aceitar até o horário da visita, você recebe tudo de volta.</Notice> : null}
    {o.status === 'entregue' && o.releaseAt ? <Notice tone="ok" title="Seu laudo está pronto">{`Você pode contestar até ${dateBR(o.releaseAt)}, ${timeBR(o.releaseAt)}.`}</Notice> : null}
    {o.status === 'contestado' ? <Notice tone="warn" title="Contestação em análise">O repasse ao avaliador está retido até a decisão da coordenação.</Notice> : null}
    {['pago', 'aceito', 'em_inspecao'].includes(o.status) ? <TestNext as="avaliador" orderId={o.id} to={o.status === 'pago' ? '/avaliador' : `/inspecao?id=${o.id}`} /> : null}
    {['em_revisao', 'contestado'].includes(o.status) ? <TestNext as="coordenacao" orderId={o.id} to={`/caso?id=${o.id}`} /> : null}
    {o.appraiser && !closed ? <Card title="Seu avaliador"><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Avatar id={o.appraiser.photoFileId} name={o.appraiser.name} /><View style={{ flex: 1 }}><T v="h2">{o.appraiser.name}</T><T color={c.mute}>{o.appraiser.specialty} · {o.appraiser.experience.toLowerCase()} de experiência</T></View></View>{o.appraiser.phone ? <Button kind="ghost" icon="phone" title={maskPhone(o.appraiser.phone)} onPress={() => Linking.openURL(`tel:+55${o.appraiser!.phone}`)} /> : null}</Card> : null}
    {!closed ? <Card title="Andamento"><Timeline steps={[
      { title: 'Vendedor autoriza a visita', state: step(0) }, { title: 'Pagamento protegido', note: HOLD, state: step(1) }, { title: 'Avaliador confirmado', state: step(2) },
      { title: 'Visita', note: visitLabel(o.visitDate, o.period), state: step(3) }, { title: 'Inspeção no carro', state: step(4) }, { title: 'Revisão da coordenação', state: step(5) }, { title: 'Laudo entregue', state: delivered ? 'done' : 'next' }]} /></Card> : null}
    {['criado', 'recusado', 'autorizado'].includes(o.status) ? <Reschedule o={o} open={o.status === 'recusado'} /> : null}
    <Card title="Detalhes"><Row k="Pedido" v={o.code} /><Row k="Quilometragem" v={`${o.km.toLocaleString('pt-BR')} km`} /><Row k="Local" v={o.address ?? o.district} /><Row k="Visita" v={visitLabel(o.visitDate, o.period)} />{o.history ? <Row k="Histórico" v="Incluído" /> : null}<Row k="Total" v={brl(o.priceCents)} strong /></Card>
    {o.canCancel ? <Button title="Cancelar pedido" kind="danger" busy={cancel.isPending} onPress={stop} /> : null}
  </Screen>;
}
/** O convite sai do celular do comprador, que já conversa com o vendedor. */
function Invite({ o, test }: { o: BuyerOrder; test: boolean }) {
  const { c } = useTheme(), r = useRouter(), { toast, ask } = useUI(), url = inviteUrl(o.sellerToken), tel = o.sellerPhone, mail = o.sellerEmail, [edit, setEdit] = useState(false);
  const hi = o.sellerName ? `Olá, ${o.sellerName.split(' ')[0]}!` : 'Olá!';
  const msg = `${hi} Tenho interesse no ${o.model} ${o.year}. Posso levar um avaliador independente? Seria em ${dateBR(o.visitDate)}, ${PERIODS[o.period].toLowerCase()}, em ${o.district}, e dura cerca de 2 horas. Responda por aqui: ${url}`;
  const other = async () => { if (await share(msg)) toast('Convite copiado. Cole no chat com o vendedor.'); };
  const go = async (real: () => unknown) => {
    if (!IS_LOCAL) return void real();
    if (await ask({ title: 'Ambiente de teste', text: 'Aqui nenhuma mensagem é enviada. Você pode abrir o convite e responder no lugar do vendedor.', ok: 'Abrir como vendedor' })) r.push(`/autorizar?t=${o.sellerToken}`);
  };
  return <Card title="Agora: envie o convite ao vendedor"><T>Ele abre o link, vê o horário e autoriza ou recusa, sem instalar o app. Quando responder, avisamos você.</T>
    {edit ? <SellerForm o={o} done={() => setEdit(false)} /> : <><Row k="Vendedor" v={o.sellerName ?? 'Não informado'} />{tel ? <Row k="WhatsApp" v={maskPhone(tel)} /> : null}{mail ? <Row k="E-mail" v={mail} /> : null}<Link title={tel || mail ? 'Corrigir os dados do vendedor' : 'Adicionar WhatsApp ou e-mail'} onPress={() => setEdit(true)} /></>}
    <T v="small" color={c.mute} style={{ backgroundColor: c.card2, padding: 12, borderRadius: 10 }}>{msg}</T>
    {tel ? <Button title="Enviar pelo WhatsApp" icon="message-circle" onPress={() => go(() => whatsapp(msg, `55${tel}`))} /> : null}
    {mail ? <Button title="Enviar por e-mail" icon="mail" kind={tel ? 'ghost' : 'main'} onPress={() => go(() => email(mail, `Inspeção do seu ${o.model} ${o.year}`, msg))} /> : null}
    <Button title={tel || mail ? 'Enviar de outra forma' : 'Enviar pelo chat do anúncio'} kind={tel || mail ? 'ghost' : 'main'} icon="share-2" onPress={() => go(other)} />
    {test && !IS_LOCAL ? <Notice tone="main" title="Ambiente de teste"><T>Responda você mesmo, no lugar do vendedor.</T><Button title="Abrir o convite do vendedor" kind="ghost" onPress={() => r.push(`/autorizar?t=${o.sellerToken}`)} /></Notice> : null}</Card>;
}
function SellerForm({ o, done }: { o: BuyerOrder; done(): void }) {
  const [name, setName] = useState(o.sellerName ?? ''), [tel, setTel] = useState(o.sellerPhone ? maskPhone(o.sellerPhone) : ''), [mail, setMail] = useState(o.sellerEmail ?? ''), save = useAct('orders.change', 'Dados do vendedor salvos.');
  return <><Field label="Nome do vendedor" value={name} onChangeText={setName} autoComplete="off" /><Field label="WhatsApp do vendedor" value={tel} onChangeText={(v) => setTel(maskPhone(v))} placeholder="(11) 98765-4321" keyboardType="phone-pad" autoComplete="off" /><Field label="E-mail do vendedor (se tiver)" value={mail} onChangeText={setMail} placeholder="nome@exemplo.com" keyboardType="email-address" autoCapitalize="none" autoComplete="off" />
    <Button title="Salvar" kind="ghost" busy={save.isPending} need={name.trim().length < 2 ? ['nome do vendedor'] : []} onPress={() => save.mutate({ orderId: o.id, seller: { sellerName: name, sellerPhone: tel || null, sellerEmail: mail.trim() || null } }, { onSuccess: done })} /><Link title="Cancelar" onPress={done} /></>;
}
function Pay({ o, test }: { o: BuyerOrder; test: boolean }) {
  const { c } = useTheme(), { toast } = useUI(), [method, setMethod] = useState<'pix' | 'cartao'>('pix'), [ok, setOk] = useState(false), pay = useAct('orders.pay'), sim = useAct('orders.simulatePayment', (x) => (x.status === 'pago' ? 'Pagamento confirmado.' : undefined));
  const p = o.payment, id = { orderId: o.id };
  if (p?.status === 'pendente') return <Card title="Aguardando o pagamento"><T v="big">{brl(p.amountCents)}</T>
    {test ? <Notice tone="main" title="Ambiente de teste"><T>Nenhum valor é cobrado. Escolha o resultado do pagamento.</T><Button title="Simular aprovado" busy={sim.isPending} onPress={() => sim.mutate({ ...id, approve: true })} /><Button title="Simular recusado" kind="ghost" disabled={sim.isPending} onPress={() => sim.mutate({ ...id, approve: false })} /></Notice> : <>
      {p.pixCode ? <><T selectable v="small" color={c.mute}>{p.pixCode}</T><Button title="Copiar código Pix" icon="copy" onPress={async () => { await Clipboard.setStringAsync(p.pixCode!); toast('Código copiado. Pague no app do seu banco.'); }} /></> : null}
      {p.checkoutUrl ? <Button title="Pagar com cartão" icon="credit-card" onPress={() => Linking.openURL(p.checkoutUrl!)} /> : null}<T v="small" color={c.mute}>Esta tela atualiza sozinha quando o pagamento for confirmado.</T></>}</Card>;
  return <Card title="Agora: pagamento protegido">{p?.status === 'recusado' ? <Notice tone="crit" title="Pagamento não aprovado">Nada foi cobrado. Tente de novo ou use outra forma.</Notice> : <Notice tone="ok">O vendedor autorizou a visita.</Notice>}
    <T v="big">{brl(o.priceCents)}</T><Chips label="Forma de pagamento" value={method} onChange={setMethod} options={[{ v: 'pix', label: 'Pix' }, { v: 'cartao', label: 'Cartão de crédito' }]} />
    <Bullet>{HOLD}</Bullet><Bullet>Cancelamento com devolução total até 2 horas antes da visita</Bullet><Bullet>Vendedor desmarcou ou avaliador faltou: devolução total</Bullet>
    <Check on={ok} onChange={setOk}>Li e concordo com a política de cancelamento e devolução.</Check><Button title={`Pagar ${brl(o.priceCents)}`} icon="lock" need={ok ? [] : ['concordar com a política']} busy={pay.isPending} onPress={() => pay.mutate({ ...id, method, policy: true })} /></Card>;
}
function Reschedule({ o, open: start }: { o: BuyerOrder; open: boolean }) {
  const [open, setOpen] = useState(start), [d, setD] = useState(''), [p, setP] = useState<Period | null>(null), change = useAct('orders.change', 'Novo horário criado. Envie o convite ao vendedor.');
  if (!open && !start) return <Button title="Mudar dia ou período" kind="ghost" icon="calendar" onPress={() => setOpen(true)} />;
  return <Card title="Propor outro horário"><VisitPicker date={d} period={p} onChange={(a, b) => { setD(a); setP(b); }} /><T v="small">O vendedor precisa autorizar de novo.</T><Button title="Salvar novo horário" need={[...(d ? [] : ['dia']), ...(p ? [] : ['período'])]} busy={change.isPending} onPress={() => change.mutate({ orderId: o.id, visitDate: d, period: p! }, { onSuccess: () => setOpen(false) })} /></Card>;
}
