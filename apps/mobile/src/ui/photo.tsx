import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { photoKey } from '../lib/draft';
import { useSession } from '../lib/session';
import { big } from '../lib/storage';
import { Icon, IconButton } from './kit';
import { useTheme } from './theme';
export function Photo({ id, label, size = 84, onRemove, pending }: { id: string; label: string; size?: number; onRemove?(): void; pending?: boolean }) {
  const { call } = useSession(), { c } = useTheme(), [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['foto', id], staleTime: Infinity, queryFn: async () => { const l = await big.get(photoKey(id)); return l ? `data:image/jpeg;base64,${l}` : (await call('files.get', { fileId: id })).uri; } });
  return <View>
    <Pressable role="button" aria-label={`Ampliar ${label}`} onPress={() => q.data && setOpen(true)} style={{ width: size, height: size, borderRadius: 10, overflow: 'hidden', backgroundColor: c.card2, alignItems: 'center', justifyContent: 'center' }}>
      {q.data ? <Image source={{ uri: q.data }} style={{ width: size, height: size }} contentFit="cover" alt={label} /> : <Icon name={q.isError ? 'image' : 'loader'} />}
      {pending ? <View style={{ position: 'absolute', bottom: 4, left: 4, backgroundColor: c.warnBg, borderRadius: 10, padding: 3 }}><Icon name="upload-cloud" size={13} color={c.warn} /></View> : null}
    </Pressable>
    {onRemove ? <Pressable role="button" aria-label={`Apagar ${label}`} hitSlop={10} onPress={onRemove} style={{ position: 'absolute', top: -7, right: -7, width: 28, height: 28, borderRadius: 14, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={15} color={c.text} /></Pressable> : null}
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}><View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.92)', justifyContent: 'center' }}>{q.data ? <Image source={{ uri: q.data }} style={{ width: '100%', height: '80%' }} contentFit="contain" alt={label} /> : null}<View style={{ position: 'absolute', top: 48, right: 20 }}><IconButton icon="x" label="Fechar foto" onPress={() => setOpen(false)} /></View></View></Modal>
  </View>;
}
