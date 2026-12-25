import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSession } from '../lib/session';
import { Button, Mark, Notice, Screen, T } from './kit';
import { useTheme } from './theme';
export function LockScreen() {
  const { unlock, forget } = useSession(), { c } = useTheme(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), first = useRef(true);
  const go = useCallback(async () => { setBusy(true); setErr(''); try { await unlock(); } catch { setErr('Não foi possível confirmar sua biometria.'); setBusy(false); } }, [unlock]);
  useEffect(() => { if (first.current) { first.current = false; void go(); } }, [go]);
  return <Screen hero={<View style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}><Mark size={64} light /><T v="h1" center color={c.onHero}>AutoCheck bloqueado</T><T center color={c.onHero}>Use sua digital ou seu rosto para entrar.</T></View>}>
    {err ? <Notice tone="crit">{err}</Notice> : null}<Button title="Desbloquear" icon="unlock" busy={busy} onPress={go} /><Button title="Entrar com código" kind="ghost" onPress={() => forget(true)} /></Screen>;
}
