import { AppError, base64ToBytes, digest } from '@autocheck/core';
import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

export interface Shot { id: string; base64: string; sha256: string; takenAt: string }
export async function prepare(a: { uri: string; width: number; height: number }): Promise<Shot> {
  const ctx = ImageManipulator.manipulate(a.uri), max = 1280;
  if (Math.max(a.width, a.height) > max) ctx.resize(a.width >= a.height ? { width: max } : { height: max });
  const r = await (await ctx.renderAsync()).saveAsync({ base64: true, compress: 0.65, format: SaveFormat.JPEG });
  const base64 = (r.base64 ?? '').replace(/^data:[^,]+,/, '');
  if (!base64) throw new AppError('foto', 'Não foi possível ler a foto. Tente de novo.');
  return { id: randomUUID(), base64, sha256: digest(base64ToBytes(base64)), takenAt: new Date().toISOString() };
}
/** Evidência da inspeção: sempre pela câmera. A galeria não é oferecida no app instalado. */
export async function takePhoto(): Promise<Shot | null> {
  if (Platform.OS !== 'web') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new AppError('camera', 'Permita o uso da câmera nas configurações do celular para fotografar.');
  }
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  return r.canceled || !r.assets[0] ? null : prepare(r.assets[0]);
}
/** O Android pode fechar o app enquanto a câmera está aberta. Aqui a foto é recuperada. */
export async function recoverPhoto(): Promise<Shot | null> {
  if (Platform.OS !== 'android') return null;
  const r = await ImagePicker.getPendingResultAsync();
  return r && 'assets' in r && r.assets?.[0] ? prepare(r.assets[0]) : null;
}
export async function pickDocument(): Promise<Shot | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return r.canceled || !r.assets[0] ? null : prepare(r.assets[0]);
}
/** Localização é um complemento da prova: sem permissão ou sinal, a inspeção continua. */
export async function where(): Promise<{ lat: number | null; lng: number | null }> {
  const none = { lat: null, lng: null };
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return none;
    const g = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), new Promise<null>((r) => setTimeout(() => r(null), 6000))]);
    return g ? { lat: g.coords.latitude, lng: g.coords.longitude } : none;
  } catch { return none; }
}
