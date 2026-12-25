import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { pickFace, type Shot } from '../lib/photo';
import { useSession } from '../lib/session';
import { Icon, Link, T, useUI } from './kit';
import { F, useTheme } from './theme';
const initials = (n?: string | null) => { const w = (n ?? '').trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1]![0] : '')).toUpperCase(); };
/** Foto redonda da pessoa. Sem foto, mostra as iniciais. */
export function Avatar({ id, shot, name, size = 56 }: { id?: string | null; shot?: Shot | null; name?: string | null; size?: number }) {
  const { call } = useSession(), { c } = useTheme();
  const q = useQuery({ queryKey: ['foto', id], enabled: !!id && !shot, staleTime: Infinity, queryFn: async () => (await call('files.get', { fileId: id! })).uri });
  const uri = shot ? `data:image/jpeg;base64,${shot.base64}` : id ? q.data : undefined, letters = initials(name);
  return <View role="img" aria-label={name ? `Foto de ${name}` : 'Foto do perfil'} style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
    {uri ? <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" /> : letters ? <Text style={{ fontFamily: F.d7, fontSize: size * 0.36, color: c.main }}>{letters}</Text> : <Icon name="user" size={size * 0.46} color={c.main} />}</View>;
}
/** Escolha da foto do perfil. Quem usa decide quando enviar. */
export function PhotoPicker({ id, shot, name, hint, onPick, onRemove }: { id?: string | null; shot?: Shot | null; name?: string | null; hint: string; onPick(s: Shot): void | Promise<void>; onRemove?(): void }) {
  const { c } = useTheme(), { toast } = useUI(), [busy, setBusy] = useState(false), has = !!(shot || id);
  const go = async (from: 'camera' | 'galeria') => { if (busy) return; setBusy(true); try { const s = await pickFace(from); if (s) await onPick(s); } catch (e) { toast((e as Error).message, 'crit'); } finally { setBusy(false); } };
  return <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
    <Pressable role="button" aria-label={has ? 'Trocar foto do perfil' : 'Colocar foto do perfil'} onPress={() => go('galeria')} style={{ opacity: busy ? 0.5 : 1 }}><Avatar id={id} shot={shot} name={name} size={84} />
      <View style={{ position: 'absolute', right: -2, bottom: -2, width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: c.bg, backgroundColor: c.main, alignItems: 'center', justifyContent: 'center' }}><Icon name="camera" size={14} color={c.onMain} /></View></Pressable>
    <View style={{ flex: 1 }}><T v="strong">Foto do perfil</T><T v="small" color={c.mute}>{hint}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}><Link title="Tirar foto" onPress={() => void go('camera')} /><Link title="Galeria" onPress={() => void go('galeria')} />{has && onRemove ? <Link title="Remover" onPress={onRemove} /> : null}</View></View></View>;
}
