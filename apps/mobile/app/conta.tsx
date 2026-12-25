import { maskPhone } from '@autocheck/core';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as bio from '../src/lib/biometrics';
import { hasPending } from '../src/lib/draft';
import { IS_LOCAL } from '../src/lib/gateway';
import { homeOf } from '../src/lib/home';
import { useSession, type Profile } from '../src/lib/session';
import { Card, Icon, IconTile, Notice, Screen, T, useUI, type IconName } from '../src/ui/kit';
import type { Shot } from '../src/lib/photo';
import { PhotoPicker } from '../src/ui/avatar';
import { BottomNav } from '../src/ui/nav';
import { useTheme } from '../src/ui/theme';
const WHO: Record<Profile, string> = { comprador: 'comprador', avaliador: 'avaliador', coordenacao: 'coordenação' };
const LABEL: Record<Profile, [string, string, IconName]> = { comprador: ['Usar como comprador', 'Pedir a inspeção de um carro', 'search'], avaliador: ['Usar como avaliador', 'Receber inspeções perto de você', 'tool'], coordenacao: ['Painel da coordenação', 'Validar laudos e cadastros', 'clipboard'] };
export default function Account() {
  const { me, profile, setProfile, signOut, forget, setLock, setPhoto, call } = useSession(), { c, dark, toggle } = useTheme(), { ask, toast } = useUI(), r = useRouter(), [can, setCan] = useState(false);
  useEffect(() => { bio.available().then(setCan).catch(() => undefined); }, []);
  const go = async (fn: () => Promise<unknown>) => { try { await fn(); } catch (e) { toast((e as Error).message, 'crit'); } };
  const Item = ({ icon, title, text, onPress, danger }: { icon: IconName; title: string; text?: string; onPress(): void; danger?: boolean }) => <Pressable role="button" onPress={onPress} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 68, paddingVertical: 11, borderTopWidth: 1, marginTop: -1, borderColor: c.edge }}><IconTile icon={icon} size={42} tone={danger ? 'crit' : 'main'} /><View style={{ flex: 1 }}><T v="strong" color={danger ? c.crit : c.text}>{title}</T>{text ? <T v="small" color={c.mute}>{text}</T> : null}</View><Icon name="chevron-right" /></Pressable>;
  const photo = (s: Shot | null) => go(async () => { await setPhoto(s); toast(s ? 'Foto atualizada.' : 'Foto removida.'); });
  const leave = async (all: boolean) => { if (hasPending() && !(await ask({ title: 'Há fotos que ainda não foram enviadas', text: 'Ao sair agora, elas são apagadas deste aparelho.', ok: 'Sair e apagar', danger: true }))) return; await go(() => signOut(all)); if (r.canDismiss()) r.dismissAll(); r.replace('/'); };
  const remove = async () => { if (await ask({ title: 'Excluir sua conta?', text: 'Seus dados pessoais são apagados e isso não pode ser desfeito. Laudos já entregues e registros de pagamento são guardados pelo prazo da lei, sem seu nome e telefone.', ok: 'Excluir conta', danger: true })) await go(async () => { if (!(await bio.confirmIdentity('Confirme para excluir a conta'))) return; await call('me.delete'); await forget(); if (r.canDismiss()) r.dismissAll(); r.replace('/'); }); };
  return <Screen nav={<BottomNav />} title="Minha conta"><Card><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><View style={{ flex: 1 }}><T v="h2">{me?.name ?? 'Sem nome'}</T><T color={c.mute}>{me ? maskPhone(me.phone) : ''}</T><T v="small" color={c.mute}>Usando como {WHO[profile]}</T></View></View>
    <PhotoPicker id={me?.photoFileId} name={me?.name} hint={me?.appraiserStatus ? 'Os compradores dos seus pedidos veem esta foto.' : 'Só você e a coordenação veem esta foto.'} onPick={(s) => photo(s)} onRemove={() => void photo(null)} /></Card><Card style={{ gap: 0, paddingVertical: 0, overflow: 'hidden' }}>
    {(Object.keys(LABEL) as Profile[]).filter((p) => p !== profile && (p !== 'coordenacao' || me?.roles.includes('coordenacao'))).map((p) => <Item key={p} icon={LABEL[p][2]} title={LABEL[p][0]} text={LABEL[p][1]} onPress={() => { setProfile(p); r.replace(homeOf(p, me)); }} />)}
    {can || me?.locked ? <Item icon="lock" title={me?.locked ? 'Desligar biometria' : 'Entrar com biometria'} text={me?.locked ? 'O app deixa de pedir digital ou rosto' : 'Digital ou rosto ao abrir o app'} onPress={() => go(async () => { const on = !me?.locked; await setLock(on); toast(on ? 'Biometria ligada.' : 'Biometria desligada.'); })} /> : null}
    <Item icon={dark ? 'sun' : 'moon'} title={dark ? 'Tema claro' : 'Tema escuro'} onPress={toggle} /><Item icon="file-text" title="Termos e privacidade" onPress={() => r.push('/documentos?d=privacidade')} />
    <Item icon="log-out" title="Sair" onPress={() => leave(false)} /><Item icon="smartphone" title="Sair de todos os aparelhos" onPress={() => leave(true)} /><Item icon="trash-2" title="Excluir conta" danger onPress={remove} /></Card>
    {IS_LOCAL ? <Notice tone="main" title="Ambiente de teste">Os dados ficam só neste aparelho. Mensagens e pagamentos são simulados.</Notice> : null}</Screen>;
}
