import { GROUPS, ITEM_STATUS, VERDICTS, brl, maskPhone, plural, suggestVerdict, type GroupKey, type ItemStatus, type Job, type Verdict, onlyDigits, dateBR, dayInSP } from '@autocheck/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import * as bio from '../src/lib/biometrics';
import { dropDraft, edit, openDraft, pendingOf, photoKey, sync, useDraft, type Draft } from '../src/lib/draft';
import { useStepBack } from '../src/lib/back';
import { useAct, useOp } from '../src/lib/hooks';
import { recoverPhoto, takePhoto, where, type Shot } from '../src/lib/photo';
import { useSession } from '../src/lib/session';
import { big, kv } from '../src/lib/storage';
import { Button, Card, Chips, Failure, Field, Loading, Need, Notice, Row, Screen, StatusTag, T, Timeline, short, useUI } from '../src/ui/kit';
import { Photo } from '../src/ui/photo';
import { useTheme } from '../src/ui/theme';
import { TestNext } from '../src/ui/test-next';
import { visitLabel } from '../src/ui/visit';
import { useJobs } from './avaliador';
export default function Inspection() {
  const { id } = useLocalSearchParams<{ id: string }>(), q = useJobs(), j = q.data?.find((x) => x.id === id), { draft } = useDraft(id);
  if (!j) return <Screen back="/avaliador">{q.isError ? <Failure error={q.error} retry={q.refetch} /> : q.data && !q.isPlaceholderData ? <Notice tone="main">Esta inspeção não está mais com você.</Notice> : <Loading />}</Screen>;
  if (j.status === 'em_inspecao' || (j.status === 'aceito' && draft?.started)) return <Checklist j={j} />;
  return j.status === 'aceito' ? <Before j={j} /> : <After j={j} />;
}
function Before({ j }: { j: Job }) {
  const { c } = useTheme(), r = useRouter(), { ask } = useUI(), { call } = useSession(), give = useAct('jobs.release', 'Inspeção devolvida.'), none = useAct('jobs.noAccess', 'Registrado. O comprador recebe o valor de volta.');
  const info = useOp('app.info', undefined, { every: false }), test = !!info.data?.testMode, early = dayInSP(new Date()) < j.visitDate, when = visitLabel(j.visitDate, j.period);
  const start = async () => { if (!(await ask({ ...(early ? { title: 'A visita ainda não é hoje', text: `Ela está marcada para ${when}. No uso real, a inspeção só começa no dia. No ambiente de teste, você pode seguir agora.` } : { title: 'Você está com o carro?', text: 'O comprador é avisado do início. Você pode seguir sem internet.' }), ok: 'Começar inspeção' }))) return; openDraft(j); edit(j.id, (d) => ({ ...d, started: true })); void where(); void call('jobs.start', { orderId: j.id }).catch(() => undefined); };
  const maps = () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${j.address}, São Paulo`)}`);
  return <Screen back="/avaliador" title={`${j.model} ${j.year}`} footer={<>{early && !test ? <Need text={`Libera no dia da visita: ${when}`} /> : null}<Button title="Começar inspeção" icon="play" disabled={early && !test} onPress={start} /></>}><StatusTag s={j.status} />
    <Card title="Visita"><T v="h2">{when}</T><T>{j.address}</T><Button title="Abrir no mapa" kind="ghost" icon="map-pin" onPress={maps} /><Row k="Vendedor" v={j.sellerName ?? ''} />{j.sellerPhone ? <Button title={maskPhone(j.sellerPhone)} kind="ghost" icon="phone" onPress={() => Linking.openURL(`tel:+55${j.sellerPhone}`)} /> : null}</Card>
    <Card title="Carro"><Row k="Quilometragem" v={`${j.km.toLocaleString('pt-BR')} km`} />{j.plate ? <Row k="Placa" v={j.plate} /> : null}<Row k="Comprador" v={j.buyer} /><Row k="Repasse" v={brl(j.payoutCents)} strong />{j.adUrl ? <Button title="Ver anúncio" kind="ghost" icon="external-link" onPress={() => Linking.openURL(j.adUrl!)} /> : null}</Card>
    <T v="small" color={c.mute}>Leve scanner OBD-II e medidor de tinta.</T>
    <Button title="Não consegui acesso ao carro" kind="ghost" busy={none.isPending} onPress={async () => { const t = await ask({ title: 'Sem acesso ao carro', text: 'A inspeção é encerrada, sem repasse, e o comprador recebe tudo de volta.', ok: 'Encerrar inspeção', danger: true, input: { label: 'O que aconteceu?', min: 10 } }); if (t) none.mutate({ orderId: j.id, reason: t }); }} />
    <Button title="Desistir desta inspeção" kind="danger" busy={give.isPending} onPress={async () => { if (await ask({ title: 'Desistir da inspeção?', text: 'Outro avaliador poderá aceitar.', ok: 'Desistir', danger: true })) give.mutate({ orderId: j.id }, { onSuccess: () => r.replace('/avaliador') }); }} /></Screen>;
}
const missing = (d: Draft) => GROUPS.flatMap((g) => { const i = d.items[g.key], ph = d.photos.some((p) => p.group === g.key && !p.removed), m: string[] = []; if (!i?.status) m.push('situação'); if (i?.status !== 'nv' && !ph) m.push('foto'); if (i?.status && i.status !== 'ok' && i.note.trim().length < 5) m.push(`${i.status === 'nv' ? 'motivo' : 'descrição'} (${short(i.note, 5)})`); return m.length ? [{ g, m }] : []; });
function Checklist({ j }: { j: Job }) {
  const { c } = useTheme(), { call } = useSession(), { toast, ask } = useUI(), { draft: d, sync: st } = useDraft(j.id), [cam, setCam] = useState<GroupKey | null>(null), [page, setPage] = useState<'itens' | 'laudo'>('itens'), submit = useAct('jobs.submit', 'Laudo enviado para revisão.'), timer = useRef<ReturnType<typeof setTimeout>>(undefined), pos = useRef<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  useStepBack(page === 'laudo', useCallback(() => setPage('itens'), []));
  const push = () => { clearTimeout(timer.current); timer.current = setTimeout(() => { void sync(j.id, call); }, 900); };
  const add = async (g: GroupKey, s: Shot) => { await big.set(photoKey(s.id), s.base64); edit(j.id, (x) => ({ ...x, photos: [...x.photos, { id: s.id, group: g, sha256: s.sha256, takenAt: s.takenAt, ...pos.current, sent: false, removed: false }] })); push(); };
  useEffect(() => { openDraft(j); edit(j.id, (x) => (x.started ? x : { ...x, started: true })); void where().then((p) => { pos.current = p; });
    const g = kv.get('camera') as GroupKey | null; if (g) { kv.del('camera'); recoverPhoto().then((s) => s && add(g, s)).catch(() => undefined); } return () => clearTimeout(timer.current); }, [j.id]); // eslint-disable-line
  if (!d) return <Screen back="/avaliador"><Loading /></Screen>;
  const shoot = async (g: GroupKey) => { setCam(g); kv.set('camera', g); try { const s = await takePhoto(); if (s) await add(g, s); } catch (e) { toast((e as Error).message, 'crit'); } finally { kv.del('camera'); setCam(null); } };
  const item = (g: GroupKey, p: { status?: ItemStatus; note?: string }) => { edit(j.id, (x) => { const o = x.items[g] ?? { status: null, note: '', dirty: false }; return { ...x, items: { ...x.items, [g]: { ...o, ...p, dirty: true } } }; }); push(); };
  const rm = async (pid: string) => { if (await ask({ title: 'Apagar esta foto?', ok: 'Apagar', danger: true })) { edit(j.id, (x) => ({ ...x, photos: x.photos.map((y) => (y.id === pid ? { ...y, removed: true } : y)) })); push(); } };
  const miss = missing(d), pend = pendingOf(d), done = GROUPS.length - miss.length, R = d.report, set = (p: Partial<Draft['report']>) => edit(j.id, (x) => ({ ...x, report: { ...x.report, ...p } }));
  const money = (v: string) => Number(onlyDigits(v) || 0) * 100, verdict: Verdict = R.verdict ?? suggestVerdict(Object.values(d.items).map((i) => i!.status!).filter(Boolean)), badMoney = money(R.max) < money(R.min);
  const send = async () => {
    if (!(await ask({ title: 'Enviar o laudo?', text: 'Ele segue para a revisão da coordenação e não pode mais ser alterado.', ok: 'Enviar laudo' }))) return;
    if (!(await bio.confirmIdentity('Confirme para assinar o laudo'))) return toast('Assinatura não confirmada.', 'crit');
    if (!(await sync(j.id, call))) return toast('Ainda há fotos para enviar. O laudo está salvo: tente quando a internet voltar.', 'crit');
    submit.mutate({ orderId: j.id, verdict, summary: R.summary, repairMinCents: money(R.min), repairMaxCents: money(R.max), nextSteps: R.next }, { onSuccess: () => { void dropDraft(j.id); } });
  };
  const bar = <Notice tone={st.s === 'erro' ? 'crit' : pend ? 'warn' : miss.length ? 'main' : 'ok'} title={st.s === 'erro' ? 'Não foi possível enviar' : pend ? (st.s === 'sem_internet' ? 'Sem internet: tudo salvo no aparelho' : 'Enviando…') : miss.length ? `${done} de ${GROUPS.length} grupos completos` : 'Checklist completo'}><T v="small">{st.s === 'erro' ? st.msg : pend ? `${plural(pend, 'item pendente', 'itens pendentes')}. O envio continua sozinho.` : 'O que você registrar é salvo na hora.'}</T>{st.s === 'erro' ? <Button title="Tentar de novo" kind="ghost" onPress={() => void sync(j.id, call)} /> : null}</Notice>;
  if (page === 'laudo') return <Screen back={() => setPage('itens')} eyebrow={j.model} title="Conclusão do laudo" footer={<><Button title="Assinar e enviar laudo" icon="send" busy={submit.isPending} need={[...(R.summary.trim().length < 20 ? [`resumo (${short(R.summary, 20)})`] : []), ...(badMoney ? ['valor dos reparos (corrigir)'] : [])]} onPress={send} /></>}>{bar}
    <Chips label="Veredito" value={verdict} onChange={(v) => set({ verdict: v })} options={(Object.keys(VERDICTS) as Verdict[]).map((v) => ({ v, label: VERDICTS[v] }))} /><Field label="Resumo para o comprador" value={R.summary} onChangeText={(v) => set({ summary: v })} multiline maxLength={1200} placeholder="Em linguagem simples: como está o carro e o que mais pesa na decisão" />
    <View style={{ flexDirection: 'row', gap: 12 }}><View style={{ flex: 1 }}><Field label="Reparos: de (R$)" value={R.min} onChangeText={(v) => set({ min: onlyDigits(v).slice(0, 6) })} keyboardType="number-pad" placeholder="0" /></View><View style={{ flex: 1 }}><Field label="até (R$)" value={R.max} onChangeText={(v) => set({ max: onlyDigits(v).slice(0, 6) })} keyboardType="number-pad" placeholder="0" error={badMoney ? 'Precisa ser maior ou igual ao mínimo.' : undefined} /></View></View><Field label="Próximos passos (um por linha)" value={R.next} onChangeText={(v) => set({ next: v })} multiline maxLength={1200} /></Screen>;
  return <Screen back="/avaliador" eyebrow="Checklist" title={`${j.model} ${j.year}`} footer={<>{miss.length ? <Need text={`Falta: ${miss[0]!.g.short}${miss.length > 1 ? ` e mais ${plural(miss.length - 1, 'grupo', 'grupos')}` : ''}`} /> : null}<Button title="Concluir laudo" disabled={!!miss.length} onPress={() => setPage('laudo')} /></>}>{j.report?.status === 'devolvido' ? <Notice tone="warn" title="Ajuste pedido pela coordenação">{j.report.reviewNote ?? ''}</Notice> : null}{bar}
    {GROUPS.map((g, n) => { const i = d.items[g.key], ph = d.photos.filter((p) => p.group === g.key && !p.removed), lack = miss.find((m) => m.g.key === g.key)?.m; return <Card key={g.key} style={lack ? undefined : { borderColor: c.ok }}><T v="h2">{n + 1}. {g.label}</T><Chips value={i?.status ?? null} options={(Object.keys(ITEM_STATUS) as ItemStatus[]).map((v) => ({ v, label: ITEM_STATUS[v] }))} onChange={(status) => item(g.key, { status })} />
      {i?.status ? <Field label={i.status === 'ok' ? 'Observação (opcional)' : i.status === 'nv' ? 'Por que não deu para verificar?' : 'O que você viu?'} value={i.note} onChangeText={(note) => item(g.key, { note })} multiline maxLength={600} /> : null}
      {ph.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 6 }}>{ph.map((p, x) => <Photo key={p.id} id={p.id} label={`foto ${x + 1} de ${g.short}`} pending={!p.sent} onRemove={() => rm(p.id)} />)}</View> : null}{lack ? <Need items={lack} /> : null}{ph.length >= 8 ? <T v="small" color={c.mute}>Limite de 8 fotos.</T> : null}{ph.length < 8 ? <Button title={Platform.OS === 'web' ? 'Adicionar foto' : 'Tirar foto'} kind="ghost" icon="camera" busy={Platform.OS !== 'web' && cam === g.key} disabled={Platform.OS !== 'web' && !!cam} onPress={() => shoot(g.key)} /> : null}</Card>; })}</Screen>;
}
function After({ j }: { j: Job }) {
  const paid = j.status === 'repassado', back = j.status === 'estornado', ok = !!j.deliveredAt;
  return <Screen back="/avaliador" title={`${j.model} ${j.year}`}><StatusTag s={j.status} />{back ? <Notice tone="main" title="Encerrada sem repasse">{j.closeReason ?? ''}</Notice> : <Card title={`Repasse de ${brl(j.payoutCents)}`}><Timeline steps={[{ title: 'Laudo enviado', state: 'done' }, { title: 'Revisão da coordenação', note: ok ? 'Laudo validado' : 'Conferindo itens e fotos', state: ok ? 'done' : 'now' }, { title: 'Prazo do comprador', note: paid ? undefined : j.status === 'contestado' ? 'Laudo contestado, em nova análise' : j.releaseAt ? `Termina em ${dateBR(j.releaseAt)}` : undefined, state: paid ? 'done' : ok ? 'now' : 'next' }, { title: 'Repasse por Pix', note: paid ? 'Enviado para a chave cadastrada' : undefined, state: paid ? 'done' : 'next' }]} /></Card>}{['em_revisao', 'contestado'].includes(j.status) ? <TestNext as="coordenacao" orderId={j.id} to={`/caso?id=${j.id}`} /> : null}</Screen>;
}
