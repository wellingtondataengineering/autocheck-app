import { PRICE, brl, maskPhone, newOrder, onlyDigits, type Period } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useStepBack } from '../src/lib/back';
import { useAct } from '../src/lib/hooks';
import { kv } from '../src/lib/storage';
import { useSession } from '../src/lib/session';
import { Bullet, Button, Card, Check, Chips, Field, Group, Link, Need, Notice, Progress, Row, Screen, T, needs, useUI } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { VisitPicker, visitLabel, visitOk } from '../src/ui/visit';
const KEY = 'novo-pedido';
const STEPS = [{ title: 'o carro', keys: ['name', 'model', 'year', 'km', 'askingCents', 'plate', 'adUrl'] }, { title: 'a visita e o vendedor', keys: ['district', 'visitDate', 'period', 'sellerName', 'sellerPhone', 'sellerEmail'] }, { title: 'conferir e pedir', keys: ['terms'] }];
const LABEL = { name: 'seu nome', model: 'modelo', year: 'ano', km: 'km', askingCents: 'preço', plate: 'placa', adUrl: 'link', district: 'bairro', visitDate: 'dia', period: 'período', sellerName: 'nome do vendedor', sellerPhone: 'WhatsApp', sellerEmail: 'e-mail', terms: 'aceitar os termos' };
const empty = { name: '', model: '', year: '', km: '', asking: '', plate: '', adUrl: '', district: '', city: 'São Paulo' as 'São Paulo' | 'Outra cidade', other: '', date: '', period: null as Period | null, sName: '', sPhone: '', sMail: '', chat: false, history: false, terms: false };
/** O pedido começado fica guardado no aparelho até ser criado ou a pessoa sair da conta. */
function saved(): typeof empty | null {
  try { const s = kv.get(KEY); if (!s) return null; const f = { ...empty, ...(JSON.parse(s) as Partial<typeof empty>), terms: false }; return f.date && !(f.period ? visitOk(f.date, f.period) : visitOk(f.date, 'tarde')) ? { ...f, date: '', period: null } : f; } catch { return null; }
}
export default function NewOrder() {
  const { me } = useSession(), { c } = useTheme(), r = useRouter(), { toast } = useUI();
  const [old, setOld] = useState(saved), [f, setF] = useState(() => old ?? { ...empty, name: me?.name ?? '' });
  const started = [f.model, f.year, f.km, f.asking, f.plate, f.adUrl, f.district, f.other, f.date, f.sName, f.sPhone, f.sMail].some(Boolean) || f.history;
  useEffect(() => { if (started) kv.set(KEY, JSON.stringify(f)); else kv.del(KEY); }, [f, started]);
  const reset = () => { setF({ ...empty, name: me?.name ?? '' }); setTouched({}); setTried(0); setMore(false); setOld(null); };
  const [touched, setTouched] = useState<Record<string, boolean>>({}), [tried, setTried] = useState(0), [tick, setTick] = useState(0), [step, setStep] = useState(0);
  const [more, setMore] = useState(() => !!(f.asking || f.plate || f.adUrl));
  const set = (k: keyof typeof f, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const create = useAct('orders.create'), wait = useAct('waitlist.join', 'Você está na lista. Avisamos quando chegarmos aí.');
  const num = (v: string) => (v ? Number(onlyDigits(v)) : undefined);
  const data = { name: me?.name ?? f.name, model: f.model, year: num(f.year), km: num(f.km), askingCents: f.asking ? num(f.asking)! * 100 : null, plate: f.plate, adUrl: f.adUrl, district: f.district, visitDate: f.date || undefined, period: f.period ?? undefined, sellerName: f.sName, sellerPhone: f.chat || !f.sPhone ? null : f.sPhone, sellerEmail: f.chat || !f.sMail.trim() ? null : f.sMail, history: f.history, terms: f.terms || !!me?.termsOk };
  const p = newOrder.safeParse(data), errs: Record<string, string> = {};
  if (!p.success) for (const i of p.error.issues) errs[String(i.path[0])] ??= i.message;
  if (!f.chat && !f.sPhone && !f.sMail.trim()) errs.sellerPhone = 'Informe o WhatsApp ou o e-mail do vendedor.';
  if (!f.chat && me && onlyDigits(f.sPhone) === me.phone) errs.sellerPhone = 'Este é o seu número. Informe o do vendedor.';
  const er = (k: string) => (tried > step || touched[k] ? errs[k] : undefined), blur = (k: string) => ({ onBlur: () => setTouched((t) => ({ ...t, [k]: true })), error: er(k) });
  const away = f.city === 'Outra cidade', bad = STEPS[step]!.keys.filter((k) => errs[k]).length;
  const need = needs(STEPS[step]!.keys, errs, f.sPhone || f.sMail.trim() ? LABEL : { ...LABEL, sellerPhone: 'WhatsApp ou e-mail' }, { name: f.name, model: f.model, year: f.year, km: f.km, askingCents: f.asking, plate: f.plate, adUrl: f.adUrl, district: f.district, sellerName: f.sName, sellerPhone: f.sPhone, sellerEmail: f.sMail });
  const back = useCallback(() => setStep((x) => Math.max(0, x - 1)), []);
  useStepBack(step > 0, back);
  const next = async () => {
    setTried((x) => Math.max(x, step + 1));
    if (bad) return setTick((x) => x + 1);
    if (step < STEPS.length - 1) return setStep(step + 1);
    if (!p.success) return toast(p.error.issues[0]!.message, 'crit');
    const o = await create.mutateAsync(p.data as never).catch(() => null);
    if (o) { kv.del(KEY); r.replace(`/pedido?id=${o.id}`); }
  };
  const Edit = ({ to, what }: { to: number; what: string }) => <Link title={`Alterar ${what}`} onPress={() => setStep(to)} />;
  return <Screen key={step} back={step ? back : true} title="Pedir inspeção" errorTick={tick} footer={away && !step ? <>{wait.isSuccess ? <T v="small" center color={c.mute}>Pronto: você já está na lista. Avisamos quando chegarmos aí.</T> : null}<Button title="Entrar na lista de espera" busy={wait.isPending} disabled={wait.isSuccess} need={f.other.trim().length < 2 ? ['cidade'] : []} onPress={() => wait.mutate({ phone: me!.phone, city: f.other })} /></> :
    <><Need items={need} crit={tried > step} /><Button title={step < 2 ? 'Continuar' : 'Criar pedido'} busy={create.isPending} onPress={() => void next()} /></>}>
    {away && !step ? null : <Progress at={step + 1} of={STEPS.length} title={STEPS[step]!.title} />}
    {step === 0 ? <>
      {old ? <Notice tone="main"><T>Guardamos o que você já tinha preenchido.</T><Link title="Começar de novo" onPress={reset} /></Notice> : null}
      <Chips label="Cidade onde o carro está" options={['São Paulo', 'Outra cidade'] as const} value={f.city} onChange={(v) => set('city', v)} />
      {away ? <><Notice tone="main" title="Ainda não atendemos sua cidade">Começamos por São Paulo. Entre na lista e avisamos quando chegarmos aí.</Notice><Field label="Qual cidade?" value={f.other} onChangeText={(v) => set('other', v)} /></> : <>
        {me?.name ? null : <Field label="Seu nome" value={f.name} onChangeText={(v) => set('name', v)} placeholder="Nome e sobrenome" autoComplete="name" {...blur('name')} />}
        <Field label="Marca e modelo do carro" value={f.model} onChangeText={(v) => set('model', v)} placeholder="Ex.: Honda Civic EXL" {...blur('model')} />
        <View style={{ flexDirection: 'row', gap: 12 }}><View style={{ flex: 1 }}><Field label="Ano" value={f.year} onChangeText={(v) => set('year', onlyDigits(v).slice(0, 4))} placeholder="2016" keyboardType="number-pad" {...blur('year')} /></View><View style={{ flex: 1 }}><Field label="Quilometragem" value={f.km && Number(f.km).toLocaleString('pt-BR')} onChangeText={(v) => set('km', onlyDigits(v).slice(0, 7))} placeholder="88.000" keyboardType="number-pad" {...blur('km')} /></View></View>
        {more ? <Card title="Opcional: ajuda o avaliador a se preparar"><Field label="Preço anunciado (R$)" value={f.asking && Number(f.asking).toLocaleString('pt-BR')} onChangeText={(v) => set('asking', onlyDigits(v).slice(0, 8))} placeholder="82.900" keyboardType="number-pad" {...blur('askingCents')} />
          <Field label="Placa" value={f.plate} onChangeText={(v) => set('plate', v.toUpperCase())} autoCapitalize="characters" maxLength={8} placeholder="ABC1D23" {...blur('plate')} /><Field label="Link do anúncio" value={f.adUrl} onChangeText={(v) => set('adUrl', v)} autoCapitalize="none" keyboardType="url" placeholder="https://" {...blur('adUrl')} /></Card>
          : <Link title="Adicionar preço, placa ou link do anúncio (opcional)" onPress={() => setMore(true)} />}</>}</> : null}
    {step === 1 ? <>
      <Field label="Bairro onde o carro está" value={f.district} onChangeText={(v) => set('district', v)} placeholder="Ex.: Pinheiros" {...blur('district')} />
      <Group error={er('visitDate') ?? er('period')}><VisitPicker date={f.date} period={f.period} onChange={(date, period) => setF((x) => ({ ...x, date, period }))} /></Group>
      <T v="h2">Para quem vai o convite</T><T color={c.mute}>O vendedor recebe um link com esse horário e pode aceitar ou recusar. Use os dados que estão no anúncio.</T>
      <Field label="Nome do vendedor" value={f.sName} onChangeText={(v) => set('sName', v)} placeholder="Como aparece no anúncio" autoComplete="off" {...blur('sellerName')} />
      {f.chat ? null : <><Field label="WhatsApp do vendedor" value={f.sPhone} onChangeText={(v) => set('sPhone', maskPhone(v))} placeholder="(11) 98765-4321" keyboardType="phone-pad" autoComplete="off" {...blur('sellerPhone')} />
        <Field label="E-mail do vendedor (se tiver)" value={f.sMail} onChangeText={(v) => set('sMail', v)} placeholder="nome@exemplo.com" keyboardType="email-address" autoCapitalize="none" autoComplete="off" {...blur('sellerEmail')} /></>}
      <Check on={f.chat} onChange={(v) => set('chat', v)}>Só falo com ele pelo chat do anúncio</Check></> : null}
    {step === 2 ? <>
      <Card title="Carro"><T v="h2">{f.model} {f.year}</T><T color={c.mute}>{Number(f.km).toLocaleString('pt-BR')} km{f.plate ? ` · ${f.plate}` : ''}</T><Edit to={0} what="o carro" /></Card>
      <Card title="Visita"><T v="h2">{f.date && f.period ? visitLabel(f.date, f.period) : ''}</T><T color={c.mute}>{f.district}, São Paulo</T><Edit to={1} what="a visita" /></Card>
      <Card title="Convite ao vendedor"><T v="h2">{f.sName}</T><T color={c.mute}>{f.chat ? 'Pelo chat do anúncio' : [f.sPhone, f.sMail.trim()].filter(Boolean).join(' · ')}</T><Edit to={1} what="o vendedor" /></Card>
      <Check on={f.history} onChange={(v) => set('history', v)}><T v="strong">Adicionar consulta de histórico (+{brl(PRICE.history)})</T><T v="small" color={c.mute}>Débitos, multas, sinistro e leilão.</T></Check>
      <Card title="Preço fechado"><Row k="Inspeção no local" v={brl(PRICE.inspection)} />{f.history ? <Row k="Histórico" v={brl(PRICE.history)} /> : null}<Row k="Total" v={brl(PRICE.inspection + (f.history ? PRICE.history : 0))} strong /><Bullet>Você só paga depois que o vendedor autorizar a visita</Bullet><Bullet>8 grupos verificados, com fotos, scanner OBD-II e medidor de tinta</Bullet><Bullet icon="x" color={c.mute}>Não inclui desmontagem nem garantia contra defeitos futuros</Bullet></Card>
      {me?.termsOk ? null : <Group error={er('terms')}><Check on={f.terms} onChange={(v) => set('terms', v)}>Li e aceito os Termos de Uso e a Política de Privacidade.</Check>
        <View style={{ flexDirection: 'row', gap: 20 }}><Link title="Ler os termos" onPress={() => r.push('/documentos?d=termos')} /><Link title="Ler a política" onPress={() => r.push('/documentos?d=privacidade')} /></View></Group>}</> : null}
  </Screen>;
}
