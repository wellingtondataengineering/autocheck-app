import * as SplashScreen from 'expo-splash-screen';
import { Platform } from 'react-native';
export const holdSplash = () => { SplashScreen.preventAutoHideAsync().catch(() => undefined); };
export const hideSplash = () => { SplashScreen.hideAsync().catch(() => undefined); if (Platform.OS === 'web') document.getElementById('abertura')?.remove(); };
