import { useContext, useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
export interface KeyboardState { /** Teclado na tela. */ open: boolean; /** Quanto ele cobre do app, já sem a área segura de baixo. */ height: number; /** Sobra pouca altura: só o campo importa. */ tight: boolean }
const CLOSED: KeyboardState = { open: false, height: 0, tight: false }, TIGHT = 440;
/** No Android atual e no iPhone o sistema não encolhe a tela: o teclado cobre o app, e é o app que abre espaço. */
export function useKeyboard(): KeyboardState {
  const [k, setK] = useState(CLOSED), bottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  useEffect(() => {
    if (Platform.OS === 'web') return web(setK);
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => { const h = e.endCoordinates.height; setK({ open: true, height: Math.max(0, ios ? h - bottom : h), tight: Dimensions.get('window').height - h < TIGHT }); });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setK(CLOSED));
    return () => { show.remove(); hide.remove(); };
  }, [bottom]);
  return k;
}
/** No navegador não há aviso de teclado: ele aparece como perda de altura com um campo em uso. */
function web(set: (k: KeyboardState) => void) {
  const vv = window.visualViewport; if (!vv) return;
  let full = window.innerHeight, wide = window.innerWidth;
  const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
  const check = () => {
    if (vv.scale > 1.05) return;
    if (!typing() || window.innerWidth !== wide) { full = window.innerHeight; wide = window.innerWidth; }
    const open = typing() && full - vv.height > 120;
    if (open) window.scrollTo(0, 0);
    set(open ? { open, height: Math.max(0, Math.round(window.innerHeight - vv.height)), tight: vv.height < TIGHT } : CLOSED);
  };
  vv.addEventListener('resize', check);
  return () => vv.removeEventListener('resize', check);
}
