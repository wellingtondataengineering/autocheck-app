import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { kv } from '../lib/storage';
const light = { bg: '#f3f6fc', card: '#ffffff', card2: '#edf2f8', line: '#d5dce5', edge: 'rgba(16,32,72,.06)', main: '#2e64ea', main2: '#1b3c9e', soft: '#e6edfd', onMain: '#ffffff', text: '#071123', mute: '#56606e', ok: '#1a7f2c', okBg: '#e4f5e7', warn: '#8f5d00', warnBg: '#fdf1d8', crit: '#c81e1e', critBg: '#fde7e7', nvBg: '#e9edf2', shade: 'rgba(7,17,35,.45)',
  shadow: '0px 1px 2px rgba(16,32,72,0.06), 0px 10px 24px rgba(16,32,72,0.09)', up: '0px -6px 20px rgba(16,32,72,0.08)', glow: '0px 8px 18px rgba(46,100,234,0.32)' };
const dark: typeof light = { bg: '#0a0a0f', card: '#16161e', card2: '#1d1d27', line: '#34343f', edge: '#292935', main: '#ed145b', main2: '#8a0d3f', soft: '#34121f', onMain: '#ffffff', text: '#f4f4f7', mute: '#a8a8b8', ok: '#3ddc97', okBg: '#12301f', warn: '#f5b83d', warnBg: '#35290f', crit: '#ff7a7e', critBg: '#381718', nvBg: '#262631', shade: 'rgba(0,0,0,.6)',
  shadow: '0px 10px 24px rgba(0,0,0,0.45)', up: '0px -6px 20px rgba(0,0,0,0.5)', glow: '0px 8px 18px rgba(237,20,91,0.3)' };
export type Colors = typeof light;
export const F = { d6: 'Sora6', d7: 'Sora7', b4: 'Source4', b6: 'Source6', b7: 'Source7' };
const C = createContext<{ c: Colors; dark: boolean; toggle(): void }>(null as never);
export const useTheme = () => useContext(C);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, set] = useState(() => kv.get('tema') === 'escuro');
  const v = useMemo(() => ({ c: isDark ? dark : light, dark: isDark, toggle: () => { kv.set('tema', isDark ? 'claro' : 'escuro'); set(!isDark); } }), [isDark]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
