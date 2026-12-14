// Clé de données : 256 bits aléatoires, tirés une fois par installation.
// Elle ne dérive jamais du PIN : un PIN à 4-6 chiffres se casse hors ligne en quelques secondes.
import { bytesToHex, hexToBytes, type RandomSource } from './bytes.ts';
import { SECRET_KEYS, type SecretStore } from './secretStore.ts';

export const DATA_KEY_BYTES = 32;

export type DataKeyResult = { key: Uint8Array; created: boolean };

export async function getOrCreateDataKey(store: SecretStore, random: RandomSource): Promise<DataKeyResult> {
  const existing = await store.get(SECRET_KEYS.dataKey);
  if (existing !== null) {
    const key = hexToBytes(existing);
    if (key.length !== DATA_KEY_BYTES) throw new Error('Clé de données corrompue dans le coffre');
    return { key, created: false };
  }
  const key = random(DATA_KEY_BYTES);
  if (key.length !== DATA_KEY_BYTES) throw new Error('Source d’aléa invalide');
  await store.set(SECRET_KEYS.dataKey, bytesToHex(key));
  return { key, created: true };
}

/** Remet en place une clé retrouvée grâce à la phrase de récupération. */
export async function restoreDataKey(store: SecretStore, key: Uint8Array): Promise<void> {
  if (key.length !== DATA_KEY_BYTES) throw new Error('Clé de longueur invalide');
  await store.set(SECRET_KEYS.dataKey, bytesToHex(key));
}
