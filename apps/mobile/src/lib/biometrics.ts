import { getRandomBytes } from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const KEY = 'autocheck.chave', SESSION = 'autocheck.sessao';
/** Biometria forte cadastrada: é a única que o cofre do aparelho aceita para proteger a chave. */
export const available = async () => (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync()) && SecureStore.canUseBiometricAuthentication();
export async function createKey(): Promise<string> {
  const k = Array.from(getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY, k, { requireAuthentication: true, authenticationPrompt: 'Confirme para proteger sua conta', keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return k;
}
/** Só devolve a chave depois da digital ou do rosto. Nulo se a biometria do aparelho mudou. */
export const readKey = () => SecureStore.getItemAsync(KEY, { requireAuthentication: true, authenticationPrompt: 'Entrar na AutoCheck' });
export const dropKey = () => SecureStore.deleteItemAsync(KEY);
/** Confirmação antes de ação sensível. Sem biometria nem senha no aparelho, segue com a confirmação da tela. */
export async function confirmIdentity(reason: string): Promise<boolean> {
  if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return true;
  return (await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: 'Cancelar' })).success;
}
export const secret = {
  get: () => SecureStore.getItemAsync(SESSION),
  set: (v: string) => SecureStore.setItemAsync(SESSION, v, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }),
  del: () => SecureStore.deleteItemAsync(SESSION),
};
