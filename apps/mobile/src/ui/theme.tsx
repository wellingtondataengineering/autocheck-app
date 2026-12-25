import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { kv } from '../lib/storage';
const light = { bg: '#f3f6fc', card: '#ffffff', card2: '#edf2f8', line: '#d5dce5', edge: 'rgba(16,32,72,.06)', main: '#2e64ea', main2: '#1b3c9e', hero: '#2e64ea', hero2: '#1b3c9e', onHero: '#ffffff', soft: '#e6edfd', onMain: '#ffffff', text: '#071123', mute: '#56606e', ok: '#1a7f2c', okBg: '#e4f5e7', warn: '#8f5d00', warnBg: '#fdf1d8', crit: '#c81e1e', critBg: '#fde7e7', nvBg: '#e9edf2', shade: 'rgba(7,17,35,.45)',
  shadow: '0px 1px 2px rgba(16,32,72,0.06), 0px 10px 24px rgba(16,32,72,0.09)', up: '0px -6px 20px rgba(16,32,72,0.08)', glow: '0px 8px 18px rgba(46,100,234,0.32)' };
/** Preto, branco e cinza no padrão do Uber: ação em branco, verde só para o que deu certo. */
const dark: typeof light = { bg: '#000000', card: '#161616', card2: '#292929', line: '#3d3d3d', edge: '#262626', main: '#ffffff', main2: '#e2e2e2', hero: '#000000', hero2: '#1f1f1f', onHero: '#ffffff', soft: '#2b2b2b', onMain: '#000000', text: '#ffffff', mute: '#afafaf', ok: '#06c167', okBg: '#0b2b1b', warn: '#ffc043', warnBg: '#33270d', crit: '#ff7a6b', critBg: '#3a1512', nvBg: '#292929', shade: 'rgba(0,0,0,.6)',
  shadow: '0px 10px 24px rgba(0,0,0,0.45)', up: '0px -6px 20px rgba(0,0,0,0.5)', glow: 'none' };
export type Colors = typeof light;
export const F = { d6: 'Sora6', d7: 'Sora7', b4: 'Source4', b6: 'Source6', b7: 'Source7' };
const C = createContext<{ c: Colors; dark: boolean; toggle(): void }>(null as never);
export const useTheme = () => useContext(C);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, set] = useState(() => kv.get('tema') === 'escuro');
  const v = useMemo(() => ({ c: isDark ? dark : light, dark: isDark, toggle: () => { kv.set('tema', isDark ? 'claro' : 'escuro'); set(!isDark); } }), [isDark]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
