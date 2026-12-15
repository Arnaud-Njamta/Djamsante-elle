import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/** Expo Go ne contient pas SQLCipher : la base y est en clair, quelle que soit la configuration. */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Une version compilée (build de développement ou de production) doit chiffrer, sinon on refuse d'ouvrir. */
export const mustEncrypt = Platform.OS !== 'web' && !isExpoGo;

export function runtimeLabel(): string {
  if (Platform.OS === 'web') return 'navigateur (aperçu)';
  return `${isExpoGo ? 'Expo Go' : 'version compilée'} · ${__DEV__ ? 'mode développement' : 'mode production'}`;
}
