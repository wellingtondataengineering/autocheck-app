import { TEST_ACCOUNTS } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { syncAll } from '../lib/draft';
import { IS_LOCAL, raw } from '../lib/gateway';
import { useSession, type Profile } from '../lib/session';
import { kv } from '../lib/storage';
import { Button, Notice, T, useUI } from './kit';
const WHO: Record<Profile, string> = { comprador: 'comprador', avaliador: 'avaliador', coordenacao: 'coordenação' };
const key = (id: string) => `teste:comprador:${id}`;
/** Só no ambiente de teste: a mesma pessoa segue o pedido no papel de quem age em seguida. */
export function TestNext({ as, orderId, to }: { as: Profile; orderId: string; to: string }) {
  const { me, profile, call, signIn, setLock } = useSession(), { toast } = useUI(), r = useRouter(), [busy, setBusy] = useState(false);
  const phone = as === 'comprador' ? kv.get(key(orderId)) : TEST_ACCOUNTS.find((a) => a.role === as)!.phone;
  if (!IS_LOCAL || !phone) return null;
  const go = async () => {
    setBusy(true);
    try {
      if (profile === 'comprador' && me) kv.set(key(orderId), me.phone);
      await syncAll(call); // trocar de conta limpa os rascunhos: nada pode ficar por enviar
      if (me?.locked) await setLock(false);
      const x = await raw('auth.requestCode', null, { phone });
      await signIn(phone, x.testCode!, { profile: as });
      if (r.canDismiss()) r.dismissAll();
      r.replace(to as never);
    } catch (e) { toast((e as Error).message, 'crit'); setBusy(false); }
  };
  return <Notice tone="main" title="Ambiente de teste"><T>{as === 'comprador' ? 'Agora é a vez do comprador ver o resultado.' : `Agora quem age é ${as === 'avaliador' ? 'o avaliador' : 'a coordenação'}. Siga o pedido no lugar dessa pessoa.`}</T><Button kind="ghost" icon="repeat" title={`Continuar como ${WHO[as]}`} busy={busy} onPress={go} /></Notice>;
}
