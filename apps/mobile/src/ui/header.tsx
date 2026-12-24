import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useOp } from '../lib/hooks';
import { IconButton } from './kit';
export function HeaderActions() {
  const r = useRouter(), n = useOp('notifications.list', undefined, { every: 10_000 });
  return <View style={{ flexDirection: 'row', gap: 8 }}><IconButton icon="bell" label="Avisos" badge={n.data?.filter((x) => !x.readAt).length} onPress={() => r.push('/avisos')} /><IconButton icon="user" label="Minha conta" onPress={() => r.push('/conta')} /></View>;
}
