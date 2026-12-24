import { TEST_ACCOUNTS, maskPhone, onlyDigits } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { IS_LOCAL, raw } from '../src/lib/gateway';
import { useSession } from '../src/lib/session';
import { Button, Card, Field, Link, Notice, Screen, T, useUI } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
export default function SignIn() {
  const { signIn, setProfile, state } = useSession(), { c } = useTheme(), { toast } = useUI(), r = useRouter();
  const [phone, setPhone] = useState(''), [sent, setSent] = useState(false), [code, setCode] = useState(''), [test, setTest] = useState<string | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { if (state === 'dentro') r.replace('/'); }, [state, r]);
  const d = onlyDigits(phone), valid = d.length >= 10;
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const ask = () => run(async () => { const x = await raw('auth.requestCode', null, { phone }); setTest(x.testCode); setSent(true); setCode(''); setWait(30); toast(x.testCode ? 'Código gerado.' : 'Código enviado para o seu WhatsApp.'); });
  const enter = (v = code) => run(async () => { await signIn(phone, v); });
  const quick = (a: (typeof TEST_ACCOUNTS)[number]) => run(async () => { const x = await raw('auth.requestCode', null, { phone: a.phone }); setProfile(a.role); await signIn(a.phone, x.testCode!); });
  return <Screen back="/" eyebrow="Acesso" title="Entre na AutoCheck" footer={sent ? <Button title="Entrar" busy={busy} disabled={code.length !== 6} onPress={() => enter()} /> : <Button title="Receber código pelo WhatsApp" busy={busy} disabled={!valid} onPress={ask} />}>
    <T color={c.mute}>Sem senha: enviamos um código para o seu WhatsApp. No primeiro acesso, sua conta é criada na hora.</T>
    <Field label="Seu WhatsApp" value={phone} onChangeText={(v) => setPhone(maskPhone(v))} editable={!sent} placeholder="(11) 98765-4321" keyboardType="phone-pad" autoComplete="tel" error={!sent && err ? err : undefined} onSubmitEditing={() => valid && ask()} />
    {sent ? <><Field label="Código de 6 números" value={code} onChangeText={(v) => { const x = onlyDigits(v).slice(0, 6); setCode(x); setErr(''); if (x.length === 6 && !busy) void enter(x); }} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} autoFocus error={err || undefined} style={{ fontSize: 24, letterSpacing: 8, textAlign: 'center' }} />
      {test ? <Notice tone="main" title="Ambiente de teste"><T>Nenhuma mensagem foi enviada. Seu código é {test}.</T></Notice> : null}
      <View style={{ flexDirection: 'row', gap: 20 }}><Link title="Trocar número" onPress={() => { setSent(false); setErr(''); setTest(null); }} />{wait ? <T v="small" color={c.mute} style={{ paddingVertical: 12 }}>Novo código em {wait} s</T> : <Link title="Enviar outro código" onPress={ask} />}</View></> : null}
    {IS_LOCAL && !sent ? <Card title="Ambiente de teste: entrar com uma conta de exemplo"><T v="small" color={c.mute}>Os dados ficam só neste aparelho e nenhum valor é cobrado.</T>{TEST_ACCOUNTS.map((a) => <Button key={a.phone} kind="ghost" title={a.label} disabled={busy} onPress={() => quick(a)} />)}</Card> : null}
    <View><T v="small" color={c.mute}>Ao continuar, você concorda com os documentos abaixo.</T><View style={{ flexDirection: 'row', gap: 20 }}><Link title="Termos de Uso" onPress={() => r.push('/documentos?d=termos')} /><Link title="Privacidade" onPress={() => r.push('/documentos?d=privacidade')} /></View></View>
  </Screen>;
}
