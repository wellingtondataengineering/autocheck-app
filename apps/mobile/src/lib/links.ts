import * as Clipboard from 'expo-clipboard';
import { Linking, Platform, Share } from 'react-native';
const SITE = (process.env.EXPO_PUBLIC_SITE_URL ?? 'https://wellingtondataengineering.github.io/autocheck-app').replace(/\/$/, '');
const site = () => (Platform.OS === 'web' ? `${location.origin}${location.pathname.startsWith('/autocheck-app') ? '/autocheck-app' : ''}` : SITE);
export const inviteUrl = (token: string) => `${site()}/autorizar?t=${token}`;
export const verifyUrl = (code: string) => `${site()}/verificar?c=${code}`;
export const whatsapp = (text: string, phone = '') => Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`);
export const email = (to: string, subject: string, body: string) => Linking.openURL(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
/** Devolve true quando só copiou o texto. */
export async function share(text: string): Promise<boolean> {
  if (Platform.OS === 'web' && !(navigator as Navigator & { share?: unknown }).share) { await Clipboard.setStringAsync(text); return true; }
  try { await Share.share({ message: text }); } catch (e) { if ((e as Error).name !== 'AbortError') throw e; }
  return false;
}
