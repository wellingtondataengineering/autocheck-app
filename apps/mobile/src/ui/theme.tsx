import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { kv } from '../lib/storage';
const light = { bg: '#f6f9fc', card: '#ffffff', card2: '#edf2f8', line: '#d5dce5', main: '#2e64ea', soft: '#e6edfd', onMain: '#ffffff', text: '#071123', mute: '#56606e', ok: '#1a7f2c', okBg: '#e4f5e7', warn: '#8f5d00', warnBg: '#fdf1d8', crit: '#c81e1e', critBg: '#fde7e7', nvBg: '#e9edf2', shade: 'rgba(7,17,35,.45)' };
const dark: typeof light = { bg: '#0a0a0f', card: '#16161e', card2: '#1d1d27', line: '#34343f', main: '#ed145b', soft: '#34121f', onMain: '#ffffff', text: '#f4f4f7', mute: '#a8a8b8', ok: '#3ddc97', okBg: '#12301f', warn: '#f5b83d', warnBg: '#35290f', crit: '#ff7a7e', critBg: '#381718', nvBg: '#262631', shade: 'rgba(0,0,0,.6)' };
export type Colors = typeof light;
export const F = { d6: 'Sora6', d7: 'Sora7', b4: 'Source4', b6: 'Source6', b7: 'Source7' };
const C = createContext<{ c: Colors; dark: boolean; toggle(): void }>(null as never);
export const useTheme = () => useContext(C);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, set] = useState(() => kv.get('tema') === 'escuro');
  const v = useMemo(() => ({ c: isDark ? dark : light, dark: isDark, toggle: () => { kv.set('tema', isDark ? 'claro' : 'escuro'); set(!isDark); } }), [isDark]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
