import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, Platform } from 'react-native';
/** O botão voltar do Android volta uma etapa, em vez de sair da tela. `fn` precisa ser estável. */
export const useStepBack = (on: boolean, fn: () => void) => useFocusEffect(useCallback(() => {
  if (Platform.OS !== 'android' || !on) return;
  const s = BackHandler.addEventListener('hardwareBackPress', () => { fn(); return true; });
  return () => s.remove();
}, [on, fn]));
