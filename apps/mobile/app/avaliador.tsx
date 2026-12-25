import { PRICE, STATUS_LABEL, appraiserForm, brl, type Job } from '@autocheck/core';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import * as bio from '../src/lib/biometrics';
import { useStepBack } from '../src/lib/back';
import { useAct, useOp } from '../src/lib/hooks';
import { memo } from '../src/lib/memo';
import { PhotoPicker } from '../src/ui/avatar';
import { pickDocument, type Shot } from '../src/lib/photo';
import { useSession } from '../src/lib/session';
import { kv } from '../src/lib/storage';
import { BottomNav } from '../src/ui/nav';
import { Button, Card, Check, Chips, Empty, Failure, Field, Group, Icon, Link, Loading, Need, Notice, Progress, Row, Screen, StatusTag, T, Timeline, needs, useUI } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { InspectionSteps } from '../src/ui/intro';
import { visitLabel } from '../src/ui/visit';
export const first = (n?: string | null) => (n ? `, ${n.trim().split(/\s+/)[0]}` : '');
export function useJobs() {
  const { call, me } = useSession();
  return useQuery({ queryKey: ['jobs.mine'], enabled: !!me?.roles.includes('avaliador'), refetchInterval: 5000, queryFn: async () => { const j = await call('jobs.mine'); kv.set('cache:jobs', JSON.stringify(j)); return j; },
    placeholderData: () => { const s = kv.get('cache:jobs'); return s ? (JSON.parse(s) as Job[]) : undefined; } });
}
export default function AppraiserHome() {
  const { me, refreshMe } = useSession(), q = useOp('appraiser.me'), { c } = useTheme(), leave = useBuyerMode(), approved = !!me?.roles.includes('avaliador');
  if (approved) return <Jobs />;
  if (q.isError) return <Screen nav={<BottomNav />}><Failure error={q.error} retry={q.refetch} /></Screen>;
  if (q.data === undefined) return <Screen nav={<BottomNav />}><Loading /></Screen>;
  if (q.data?.status === 'aprovado') void refreshMe().catch(() => undefined);
  if (q.data && q.data.status !== 'recusado') return <Screen title="Cadastro em análise" nav={<BottomNav />}><T color={c.mute}>Olá{first(me?.name)}. Assim que a coordenação liberar, os pedidos perto de você aparecem nesta tela.</T><Card title="Seu cadastro"><Timeline steps={[{ title: 'Cadastro enviado', state: 'done' }, { title: 'Conferência dos documentos', note: 'A coordenação confere seus documentos e sua experiência', state: 'now' }, { title: 'Liberado para inspecionar', note: 'Você recebe um aviso aqui no app', state: 'next' }]} /></Card><InspectionSteps /><Link title="Voltar ao início" onPress={leave} /></Screen>;
  return <Register note={q.data?.reviewNote ?? null} />;
}
type Form = { name: string; experience: string | null; specialty: string | null; area: string; reach: string | null; availability: string[]; equipment: string[]; pixKey: string; independent: boolean; protocol: boolean };
/** Saída para quem desistiu ou está esperando. */
function useBuyerMode() {
  const { setProfile } = useSession(), r = useRouter();
  return useCallback(() => { setProfile('comprador'); r.dismissTo('/inicio'); }, [setProfile, r]);
}
const PARTS = [{ title: 'sua experiência', keys: ['name', 'experience', 'specialty', 'docFileIds'] }, { title: 'onde e como você atende', keys: ['area', 'reach', 'availability', 'equipment'] }, { title: 'recebimento e compromisso', keys: ['pixKey', 'independent', 'protocol'] }];
const LABEL = { name: 'nome', experience: 'experiência', specialty: 'especialidade', area: 'bairro', reach: 'deslocamento', availability: 'disponibilidade', equipment: 'equipamentos', pixKey: 'chave Pix', independent: 'declaração', protocol: 'protocolo' };
function Register({ note }: { note: string | null }) {
  const { me, call, setPhoto } = useSession(), { c } = useTheme(), { toast } = useUI(), send = useAct('appraiser.register', 'Cadastro enviado para análise.');
  const kept = memo.get('avaliador') as { f: Form; docs: (Shot | null)[]; step: number; face: Shot | null } | undefined;
  const [f, setF] = useState<Form>(kept?.f ?? { name: me?.name ?? '', experience: null, specialty: null, area: '', reach: null, availability: [], equipment: [], pixKey: '', independent: false, protocol: false }), [docs, setDocs] = useState<(Shot | null)[]>(kept?.docs ?? [null, null]), [face, setFace] = useState<Shot | null>(kept?.face ?? null);
  const [step, setStep] = useState(kept?.step ?? 0), [tried, setTried] = useState(0), [tick, setTick] = useState(0), [busy, setBusy] = useState(false);
  useEffect(() => { memo.set('avaliador', { f, docs, step, face }); }, [f, docs, step, face]); // Trocar de tela não apaga o cadastro.
  const leave = useBuyerMode(), back = useCallback(() => { if (step) setStep(step - 1); else leave(); }, [step, leave]);
  const quit = () => { memo.delete('avaliador'); leave(); toast('Cadastro de avaliador cancelado.'); }; // Desistir zera a tentativa; a seta de voltar guarda.
  useStepBack(true, back);
  const set = (k: keyof typeof f, v: unknown) => setF((x) => ({ ...x, [k]: v })), flip = (k: 'availability' | 'equipment', v: string) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);
  const p = appraiserForm.safeParse({ ...f, docFileIds: docs.filter(Boolean).map((d) => d!.id), experience: f.experience ?? undefined, specialty: f.specialty ?? undefined, reach: f.reach ?? undefined }), errs: Record<string, string> = {};
  if (!p.success) for (const i of p.error.issues) errs[String(i.path[0])] ??= i.message;
  const er = (k: string) => (tried > step ? errs[k] : undefined), bad = PARTS[step]!.keys.filter((k) => errs[k]).length;
  const pick = async (i: number) => { try { const s = await pickDocument(); if (s) setDocs((d) => d.map((x, j) => (j === i ? s : x))); } catch (e) { toast((e as Error).message, 'crit'); } };
  const next = async () => {
    setTried((x) => Math.max(x, step + 1));
    if (bad) return setTick((x) => x + 1);
    if (step < PARTS.length - 1) return setStep(step + 1);
    if (!p.success) return toast(p.error.issues[0]!.message, 'crit');
    setBusy(true);
    try { for (const d of docs) await call('files.upload', { ...d!, kind: 'documento', mime: 'image/jpeg' }); if (face) await setPhoto(face); await send.mutateAsync(p.data); memo.delete('avaliador'); } catch (e) { if (!send.isError) toast((e as Error).message, 'crit'); } finally { setBusy(false); }
  };
  return <Screen key={step} back={back} title="Seja um avaliador" nav={<BottomNav />} errorTick={tick} footer={<><Need items={needs(PARTS[step]!.keys, errs, { ...LABEL, docFileIds: ['documento', 'comprovante'].filter((_, i) => !docs[i]).join('|') }, { name: f.name, area: f.area, pixKey: f.pixKey }).flatMap((x) => x.split('|'))} crit={tried > step} /><Button title={step < 2 ? 'Continuar' : 'Enviar para análise'} busy={busy} onPress={() => void next()} /></>}>
    <Progress at={step + 1} of={PARTS.length} title={PARTS[step]!.title} />
    {step === 0 ? <><T color={c.mute}>Receba pedidos de inspeção perto de você: {brl(PRICE.payout)} por inspeção concluída.</T>{note ? <Notice tone="crit" title="Cadastro anterior não aprovado">{note}</Notice> : null}
      <PhotoPicker id={me?.photoFileId} shot={face} name={me?.name ?? f.name} hint="Opcional. O comprador vê quem vai até o carro." onPick={setFace} onRemove={face ? () => setFace(null) : undefined} />
      {me?.name && !errs.name ? null : <Field label="Nome completo" value={f.name} onChangeText={(v) => set('name', v)} error={er('name')} autoComplete="name" />}
      <Group error={er('experience')}><Chips label="Experiência na área automotiva" options={['Até 5 anos', '5 a 10 anos', 'Mais de 10 anos']} value={f.experience} onChange={(v) => set('experience', v)} /></Group>
      <Group error={er('specialty')}><Chips label="Especialidade" options={['Mecânica', 'Elétrica', 'Lataria e pintura', 'Geral']} value={f.specialty} onChange={(v) => set('specialty', v)} /></Group>
      <Group error={er('docFileIds')}><T v="label" color={c.mute}>Documentos</T>{['Documento com foto', 'Comprovante de experiência'].map((l, i) => <Button key={l} kind="ghost" icon={docs[i] ? 'check-circle' : 'upload'} title={docs[i] ? `${l}: pronto` : `Enviar ${l.toLowerCase()}`} onPress={() => pick(i)} />)}</Group>
      <Link title="Agora não, voltar ao início" onPress={quit} /></> : null}
    {step === 1 ? <><Field label="Bairro ou região de base" value={f.area} onChangeText={(v) => set('area', v)} error={er('area')} placeholder="Ex.: Pinheiros" />
      <Group error={er('reach')}><Chips label="Até onde você se desloca" options={['Perto da minha base', 'Na minha zona da cidade', 'Em toda a cidade']} value={f.reach} onChange={(v) => set('reach', v)} /></Group>
      <Group error={er('availability')}><Chips multi label="Disponibilidade" options={['Manhã', 'Tarde', 'Fim de semana']} value={f.availability} onChange={(v) => flip('availability', v)} /></Group>
      <Group error={er('equipment')}><Chips multi label="Equipamentos" options={['Tenho scanner OBD-II', 'Tenho medidor de pintura', 'Preciso do kit AutoCheck']} value={f.equipment} onChange={(v) => flip('equipment', v)} /></Group></> : null}
    {step === 2 ? <><Field label="Chave Pix para o repasse" value={f.pixKey} onChangeText={(v) => set('pixKey', v)} autoCapitalize="none" error={er('pixKey')} placeholder="E-mail, telefone ou chave aleatória" />
      <Group error={er('independent')}><Check on={f.independent} onChange={(v) => set('independent', v)}>Não tenho vínculo com revendas nem com os vendedores dos carros que vou avaliar.</Check></Group>
      <Group error={er('protocol')}><Check on={f.protocol} onChange={(v) => set('protocol', v)}>Aceito o protocolo de 8 grupos com fotos, os Termos de Uso e a Política de Privacidade.</Check></Group></> : null}
  </Screen>;
}
function Jobs() {
  const r = useRouter(), { c } = useTheme(), { ask, toast } = useUI(), a = useOp('appraiser.me'), open = useOp('jobs.open'), mine = useJobs(), [tab, setTab] = useState<'abertas' | 'minhas' | 'ganhos'>('abertas');
  const accept = useAct('jobs.accept', 'Inspeção aceita. O endereço já está liberado.'), pix = useAct('appraiser.setPix', 'Chave trocada. Os repasses esperam 24 horas, por segurança.');
  const live = (mine.data ?? []).filter((j) => !['repassado', 'estornado', 'cancelado'].includes(j.status));
  const take = async (o: { id: string; model: string; payoutCents: number }) => { if (await ask({ title: `Aceitar ${o.model}?`, text: `Repasse de ${brl(o.payoutCents)}. Ao aceitar, você declara que não tem vínculo com o vendedor nem com o comprador.`, ok: 'Aceitar e declarar' })) accept.mutate({ orderId: o.id, noConflict: true }, { onSuccess: () => r.push(`/inspecao?id=${o.id}`) }); };
  const change = async () => { const k = await ask({ title: 'Trocar chave Pix', text: 'Os próximos repasses esperam 24 horas depois da troca.', ok: 'Trocar', input: { label: 'Nova chave Pix', min: 5 } }); if (!k) return; if (await bio.confirmIdentity('Confirme para trocar a chave Pix')) pix.mutate({ pixKey: k }); else toast('Troca não confirmada.', 'crit'); };
  return <Screen title="Inspeções" nav={<BottomNav />}><Chips value={tab} onChange={setTab} options={[{ v: 'abertas', label: `Por perto (${open.data?.length ?? 0})` }, { v: 'minhas', label: `Minhas (${live.length})` }, { v: 'ganhos', label: 'Ganhos' }]} />
    {tab === 'abertas' ? (open.isError ? <Failure error={open.error} retry={open.refetch} /> : !open.data ? <Loading /> : !open.data.length ? <Empty icon="map-pin" title="Nenhum pedido agora" text={`Novos pedidos aparecem aqui assim que o comprador paga. Você recebe ${brl(PRICE.payout)} por inspeção concluída.`} /> : open.data.map((o) => <Card key={o.id}><View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><T v="h2" style={{ flex: 1 }}>{o.model} {o.year}</T><T v="h2" color={c.ok}>{brl(o.payoutCents)}</T></View><T color={c.mute}>{o.district} · {o.km.toLocaleString('pt-BR')} km</T><T color={c.mute}>{visitLabel(o.visitDate, o.period)} · cerca de 2 h</T><Button title="Aceitar inspeção" busy={accept.isPending && accept.variables?.orderId === o.id} onPress={() => take(o)} /></Card>)) : null}
    {tab === 'minhas' ? (!mine.data ? (mine.isError ? <Failure error={mine.error} retry={mine.refetch} /> : <Loading />) : !mine.data.length ? <Empty icon="clipboard" title="Nenhuma inspeção ainda" text="Aceite um pedido para começar." /> : mine.data.map((j) => <Card key={j.id} label={`${j.model} ${j.year}, ${STATUS_LABEL[j.status]}`} onPress={() => r.push(`/inspecao?id=${j.id}`)}><StatusTag s={j.status} /><T v="h2">{j.model} {j.year}</T><View style={{ flexDirection: 'row', gap: 6 }}><Icon name="calendar" /><T color={c.mute}>{visitLabel(j.visitDate, j.period)}</T></View></Card>)) : null}
    {tab === 'ganhos' ? (!a.data ? <Loading /> : <><Card><T v="label" color={c.mute}>Recebido neste mês</T><T v="big" color={c.ok}>{brl(a.data.monthCents)}</T><Row k="A receber" v={brl(a.data.heldCents)} /><Row k="Inspeções concluídas" v={String(a.data.jobsDone)} /></Card><Card title="Chave Pix"><T v="strong">{a.data.pixKey}</T><Button title="Trocar chave" kind="ghost" busy={pix.isPending} onPress={change} /></Card></>) : null}
  </Screen>;
}
