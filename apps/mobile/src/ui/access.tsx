import { AppError, TEST_ACCOUNTS, maskPhone, onlyDigits, phone as phoneRule, signup } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { IS_LOCAL, raw } from '../lib/gateway';
import type { Shot } from '../lib/photo';
import { useStepBack } from '../lib/back';
import { memo } from '../lib/memo';
import { useSession, type Profile } from '../lib/session';
import { Button, Card, Check, Chips, Field, Link, Need, Notice, Screen, T, useUI } from './kit';
import { PhotoPicker } from './avatar';
import { useTheme } from './theme';

type Typed = { name: string; phone: string; face?: Shot | null };
type Step = 'dados' | 'codigo' | 'semconta';
const TEXT: Record<'comprador' | 'avaliador', [string, string]> = {
  comprador: ['Conta de comprador', 'Leva menos de 1 minuto. Você confirma o número com um código, sem senha.'],
  avaliador: ['Conta de avaliador', 'Primeiro crie sua conta. Depois você informa experiência e documentos para a nossa análise.'],
};

/** Cadastro e entrada usam os mesmos passos: dados, código e, se o número não tiver conta, a oferta de criar uma. */
export function Access({ mode, role = 'comprador' }: { mode: 'cadastro' | 'entrar'; role?: 'comprador' | 'avaliador' }) {
  const { signIn, setPhoto, state } = useSession(), { c } = useTheme(), { toast } = useUI(), r = useRouter();
  const [step, setStep] = useState<Step>('dados'), [as, setAs] = useState<'comprador' | 'avaliador'>(role);
  const [name, setName] = useState(() => (memo.get('acesso') as Typed | undefined)?.name ?? ''), [phone, setPhone] = useState(() => (memo.get('acesso') as Typed | undefined)?.phone ?? ''), [face, setFace] = useState<Shot | null>(() => (memo.get('acesso') as Typed | undefined)?.face ?? null), [terms, setTerms] = useState(false), [code, setCode] = useState('');
  const [test, setTest] = useState<string | null>(null), [err, setErr] = useState(''), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [wait, setWait] = useState(0), [examples, setExamples] = useState(false), [asked, setAsked] = useState('');
  // Só na memória: quem volta para a tela inicial não digita tudo de novo.
  useEffect(() => { if (state === 'fora') memo.set('acesso', { name, phone, face } satisfies Typed); }, [name, phone, face, state]);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { if (state !== 'dentro') return; if (r.canDismiss()) r.dismissAll(); r.replace('/inicio'); }, [state, r]);

  const creating = mode === 'cadastro' || step === 'semconta';
  const ph = phoneRule.safeParse(phone), form = signup.safeParse({ name, terms });
  const lack = (withPhone: boolean, withForm: boolean) => [...(withForm && !form.success && form.error.issues.some((i) => i.path[0] === 'name') ? [name.trim() ? 'sobrenome' : 'nome'] : []), ...(withPhone && !ph.success ? ['WhatsApp'] : []), ...(withForm && !terms ? ['termos'] : [])];
  const issue = (k: string) => (show && !form.success ? form.error.issues.find((i) => i.path[0] === k)?.message : undefined);
  const phoneErr = show && !ph.success ? ph.error.issues[0]!.message : undefined;
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };

  const ask = () => { setShow(true); if (!ph.success || (creating && !form.success)) return; if (wait && asked === phone && step === 'dados') { setShow(false); setErr(''); setStep('codigo'); return; } void run(async () => {
    const x = await raw('auth.requestCode', null, { phone }); setTest(x.testCode); setAsked(phone); setCode(''); setShow(false); setStep('codigo'); setWait(30);
    toast(x.testCode ? 'Código gerado.' : 'Código enviado para o seu WhatsApp.');
  }); };
  const finish = (v: string) => run(async () => {
    try {
      const had = await signIn(phone, v, creating ? { signup: { name, terms: true }, profile: as } : {});
      if (creating) toast(had ? 'Este número já tinha conta. Entramos nela.' : 'Conta criada.');
      if (creating && !had && face) await setPhoto(face).catch(() => toast('Sua conta foi criada, mas a foto não foi enviada. Tente de novo em Conta.', 'crit'));
    } catch (e) {
      if (e instanceof AppError && e.code === 'sem_conta') { setShow(false); setStep('semconta'); return; }
      if (step === 'semconta') { setCode(''); setStep('codigo'); }
      throw e;
    }
  });
  const create = () => { setShow(true); if (form.success) void finish(code); };
  const restart = useCallback(() => { setStep('dados'); setErr(''); setCode(''); setShow(false); }, []);
  useStepBack(step !== 'dados', restart);
  const example = (a: (typeof TEST_ACCOUNTS)[number]) => run(async () => {
    const x = await raw('auth.requestCode', null, { phone: a.phone });
    await signIn(a.phone, x.testCode!, { signup: { name: a.name, terms: true }, profile: a.role as Profile });
  });

  const person = <>
    <PhotoPicker shot={face} name={name} hint={(step === 'semconta' ? as : role) === 'avaliador' ? 'Opcional. O comprador vê quem vai até o carro.' : 'Opcional. Você pode colocar depois.'} onPick={setFace} onRemove={() => setFace(null)} />
    <Field label="Nome e sobrenome" value={name} onChangeText={setName} autoComplete="name" autoCapitalize="words" error={issue('name')} />
  </>;
  const consent = <View style={{ gap: 6 }}>
    <Check on={terms} onChange={setTerms}>Li e aceito os Termos de Uso e a Política de Privacidade.</Check>
    {issue('terms') ? <T v="small" color={c.crit}>{issue('terms')}</T> : null}
    <View style={{ flexDirection: 'row', gap: 20 }}><Link title="Ler os Termos" onPress={() => r.push('/documentos?d=termos')} /><Link title="Ler a Privacidade" onPress={() => r.push('/documentos?d=privacidade')} /></View>
  </View>;
  const failure = err ? <Notice tone="crit">{err}</Notice> : null;

  if (step === 'semconta') return <Screen back={restart} title="Este número ainda não tem conta" footer={<><Need items={lack(false, true)} crit={show} /><Button title="Criar conta" busy={busy} onPress={create} /></>}>
    <T color={c.mute}>Não encontramos uma conta com {maskPhone(phone)}. Confira o número ou crie sua conta agora, sem pedir outro código.</T>
    <Link title="Usar outro número" onPress={restart} />
    <Chips label="Como você vai usar a AutoCheck?" options={[{ v: 'comprador', label: 'Quero inspecionar um carro' }, { v: 'avaliador', label: 'Quero ser avaliador' }]} value={as} onChange={setAs} />
    {person}{consent}{failure}
  </Screen>;

  if (step === 'codigo') return <Screen back={restart} title="Digite o código" footer={<Button title={creating ? 'Criar conta' : 'Entrar'} busy={busy} need={code.length === 6 ? [] : [code.length ? `mais ${6 - code.length} ${code.length === 5 ? 'número' : 'números'} do código` : 'código de 6 números']} onPress={() => void finish(code)} />}>
    <T color={c.mute}>{test ? `Código para ${maskPhone(phone)}.` : `Enviamos 6 números para o WhatsApp ${maskPhone(phone)}.`}</T>
    <Field label="Código de 6 números" value={code} onChangeText={(v) => { const x = onlyDigits(v).slice(0, 6); setCode(x); setErr(''); if (x.length === 6 && !busy) void finish(x); }} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} autoFocus error={err || undefined} style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center' }} />
    {test ? <Notice tone="main" title="Ambiente de teste"><T>Nenhuma mensagem foi enviada. Seu código é {test}.</T></Notice> : null}
    <View style={{ flexDirection: 'row', gap: 20 }}><Link title="Trocar número" onPress={restart} />{wait ? <T v="small" color={c.mute} style={{ paddingVertical: 12 }}>Novo código em {wait} s</T> : <Link title="Enviar outro código" onPress={ask} />}</View>
  </Screen>;

  const whats = <Field label="Seu WhatsApp" value={phone} onChangeText={(v) => setPhone(maskPhone(v))} placeholder="(11) 98765-4321" keyboardType="phone-pad" autoComplete="tel" error={phoneErr} onSubmitEditing={ask} />;
  if (mode === 'cadastro') return <Screen back="/" eyebrow={TEXT[role][0]} title="Crie sua conta" footer={<><Need items={lack(true, true)} crit={show} /><Button title="Continuar" busy={busy} onPress={ask} /></>}>
    <T color={c.mute}>{TEXT[role][1]}</T>{person}{whats}{consent}{failure}
    <Link title="Já tenho conta: entrar" onPress={() => r.replace('/entrar')} />
  </Screen>;
  return <Screen back="/" title="Entrar na sua conta" footer={<><Need items={lack(true, false)} crit={show} /><Button title="Receber código" busy={busy} onPress={ask} /></>}>
    <T color={c.mute}>Informe o WhatsApp do seu cadastro. Enviamos um código, sem senha.</T>{whats}{failure}
    <Link title="Primeira vez aqui? Crie sua conta" onPress={() => r.replace('/cadastro')} />
    {IS_LOCAL ? examples ? <Card title="Ambiente de teste: contas de exemplo"><T v="small" color={c.mute}>Os dados ficam só neste aparelho e nenhum valor é cobrado.</T>{TEST_ACCOUNTS.map((a) => <Button key={a.phone} kind="ghost" title={a.label} disabled={busy} onPress={() => void example(a)} />)}</Card>
      : <Link title="Testar com conta de exemplo" onPress={() => setExamples(true)} /> : null}
  </Screen>;
}
