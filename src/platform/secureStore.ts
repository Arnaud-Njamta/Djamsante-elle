import * as SecureStore from 'expo-secure-store';
import type { SecretStore } from '../security/secretStore.ts';

// « Cet appareil seulement, une fois déverrouillé » : jamais copié dans une sauvegarde
// ni transféré sur un nouveau téléphone. Sur Android, la valeur est chiffrée par une clé du Keystore.
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const deviceSecretStore: SecretStore = {
  get: (key) => SecureStore.getItemAsync(key, OPTIONS),
  set: (key, value) => SecureStore.setItemAsync(key, value, OPTIONS),
  delete: (key) => SecureStore.deleteItemAsync(key, OPTIONS),
};
