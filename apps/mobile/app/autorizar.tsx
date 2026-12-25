import { fullName, maskPhone, phone as phoneRule } from '@autocheck/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useAct, useOp } from '../src/lib/hooks';
import { useSession } from '../src/lib/session';
import { Bullet, Button, Card, Check, Failure, Field, Link, Loading, Notice, Screen, T, useUI } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';
import { visitLabel } from '../src/ui/visit';
export default function Seller() {
  const { t = '' } = useLocalSearchParams<{ t: string }>(), { state } = useSession(), { c } = useTheme(), r = useRouter(), { ask } = useUI(), q = useOp('seller.view', { token: t }, { every: false }), respond = useAct('seller.respond');
  const [name, setName] = useState(''), [phone, setPhone] = useState(''), [address, setAddress] = useState(''), [ok, setOk] = useState(false), o = q.data, known = o?.sellerPhone ? maskPhone(o.sellerPhone) : '';
  useEffect(() => { if (!o) return; setName((x) => x || o.sellerName || ''); setPhone((x) => x || known); setAddress((x) => x || o.address || ''); }, [o?.sellerName, known, o?.address]);
  const back = state === 'dentro' ? <Button title="Voltar ao app" kind="ghost" onPress={() => (r.canGoBack() ? r.back() : r.replace('/'))} /> : null;
  if (!o) return <Screen title="Convite para inspeção">{q.isError ? <Failure error={q.error} retry={q.refetch} /> : <Loading />}</Screen>;
  if (o.status !== 'criado' || o.expired) return <Screen title={respond.data?.accepted ? 'Visita autorizada' : 'Convite encerrado'} footer={back}><Notice tone={respond.data?.accepted ? 'ok' : 'main'}>{respond.data?.accepted ? `Obrigado! Já avisamos ${o.buyer}. O avaliador entra em contato antes da visita.` : respond.data ? 'Obrigado por avisar. O comprador pode propor outro horário.' : o.expired ? 'O horário deste convite já passou.' : 'Este convite já foi respondido ou cancelado.'}</Notice></Screen>;
  const need = [...(fullName.safeParse(name).success ? [] : [name.trim() ? 'sobrenome' : 'nome']), ...(phoneRule.safeParse(phone).success ? [] : ['WhatsApp']), ...(address.trim().length < 8 ? ['endereço'] : []), ...(ok ? [] : ['aceite'])];
  const no = async () => { if (await ask({ title: 'Recusar este horário?', text: 'O comprador pode propor outro dia.', ok: 'Recusar', danger: true })) respond.mutate({ token: t, accept: false }); };
  return <Screen title={`${o.buyer} quer inspecionar seu ${o.model} ${o.year}`} footer={<><Button title="Autorizar a visita" icon="check" busy={respond.isPending} need={need} onPress={() => respond.mutate({ token: t, accept: true, name, phone, address, privacy: true })} /><Button title="Não posso neste horário" kind="ghost" onPress={no} /></>}>
    <Card title="Horário proposto"><T v="h2">{visitLabel(o.visitDate, o.period)}</T><T color={c.mute}>{o.district}, São Paulo · cerca de 2 horas</T></Card>
    <Card title="Como funciona"><Bullet>Um avaliador independente verifica o carro, com você presente</Bullet><Bullet>Sem desmontar nada e sem custo para você</Bullet><Bullet>As fotos vão para o laudo do comprador</Bullet></Card>
    <Field label="Seu nome" value={name} onChangeText={setName} placeholder="Nome e sobrenome" autoComplete="name" /><Field label="Seu WhatsApp" value={phone} onChangeText={(v) => setPhone(maskPhone(v))} keyboardType="phone-pad" placeholder="(11) 98765-4321" hint={known && phone === known && !o.address ? `Informado por ${o.buyer}. Corrija se precisar.` : undefined} /><Field label="Endereço onde o carro está" value={address} onChangeText={setAddress} placeholder="Rua, número e bairro" hint="Só o comprador e o avaliador confirmado veem o endereço." />
    <Check on={ok} onChange={setOk}>Concordo com o uso do meu nome, telefone e endereço para esta visita, e com as fotos do carro no laudo.</Check><Link title="Como cuidamos dos seus dados" onPress={() => r.push('/documentos?d=vendedor')} />
  </Screen>;
}
