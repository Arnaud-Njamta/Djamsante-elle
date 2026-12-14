import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { MemorySecretStore, type SecretStore } from '../security/secretStore.ts';

// « Cet appareil seulement, une fois déverrouillé » : jamais copié dans une sauvegarde
// ni transféré sur un nouveau téléphone. Sur Android, la valeur est chiffrée par une clé du Keystore.
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const nativeStore: SecretStore = {
  get: (key) => SecureStore.getItemAsync(key, OPTIONS),
  set: (key, value) => SecureStore.setItemAsync(key, value, OPTIONS),
  delete: (key) => SecureStore.deleteItemAsync(key, OPTIONS),
};

// Le web n'a pas de coffre sécurisé : aperçu visuel seulement, tout reste en mémoire et disparaît au rechargement.
const webPreviewStore = new MemorySecretStore();

export const deviceSecretStore: SecretStore = Platform.OS === 'web' ? webPreviewStore : nativeStore;
