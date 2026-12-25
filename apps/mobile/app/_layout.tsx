import { Sora_600SemiBold } from '@expo-google-fonts/sora/600SemiBold';
import { Sora_700Bold } from '@expo-google-fonts/sora/700Bold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
import { SourceSans3_700Bold } from '@expo-google-fonts/source-sans-3/700Bold';
import Feather from '@expo/vector-icons/Feather';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, usePathname, useRouter } from 'expo-router';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineError } from '../src/lib/gateway';
import { hideSplash, holdSplash } from '../src/lib/splash';
import { syncAll } from '../src/lib/draft';
import { SessionProvider, useSession } from '../src/lib/session';
import { UIProvider } from '../src/ui/kit';
import { ThemeProvider, useTheme } from '../src/ui/theme';
import { LockScreen } from '../src/ui/lock';

holdSplash();
const qc = new QueryClient({ defaultOptions: { queries: { networkMode: 'always', staleTime: 1500, retry: (n, e) => n < 2 && e instanceof OfflineError }, mutations: { networkMode: 'always' } } });
const OPEN = ['/', '/entrar', '/cadastro', '/autorizar', '/verificar', '/documentos', '/ajuda', '/exemplo'];
export { ErrorBoundary } from '../src/ui/crash';

function Routes() {
  const { state, call } = useSession(), { c, dark } = useTheme(), path = usePathname(), r = useRouter(), open = OPEN.includes(path);
  useEffect(() => { if (state !== 'carregando') hideSplash(); }, [state]);
  useEffect(() => { if (state === 'fora' && !open) r.replace('/'); }, [state, open, r]);
  useEffect(() => {
    if (state !== 'dentro') return;
    const go = () => { syncAll(call).catch(() => undefined); };
    go(); const t = setInterval(go, 12_000); return () => clearInterval(t);
  }, [state, call]);
  if (state === 'carregando') return null;
  return <>
    <StatusBar style={dark || (path === '/' && state === 'fora') || path === '/inicio' || state === 'bloqueado' ? 'light' : 'dark'} />
    <NavigationBar style={dark ? 'light' : 'dark'} />
    {state === 'bloqueado' && !['/autorizar', '/verificar'].includes(path) ? <LockScreen /> : state === 'fora' && !open ? null :
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>{['pedidos', 'avaliador', 'coordenacao', 'avisos', 'ajuda', 'conta'].map((n) => <Stack.Screen key={n} name={n} options={{ animation: 'none' }} />)}</Stack>}
  </>;
}
export default function Root() {
  const [ok, err] = useFonts({ Sora6: Sora_600SemiBold, Sora7: Sora_700Bold, Source4: SourceSans3_400Regular, Source6: SourceSans3_600SemiBold, Source7: SourceSans3_700Bold, ...Feather.font });
  if (!ok && !err) return null;
  return <SafeAreaProvider><ThemeProvider><QueryClientProvider client={qc}><UIProvider><SessionProvider><Routes /></SessionProvider></UIProvider></QueryClientProvider></ThemeProvider></SafeAreaProvider>;
}
