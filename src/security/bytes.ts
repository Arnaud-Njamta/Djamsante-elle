// Petits utilitaires d'octets, sans dépendance à la plateforme.
import { bytesToHex, hexToBytes, utf8ToBytes, concatBytes } from '@noble/hashes/utils.js';

export { bytesToHex, hexToBytes, utf8ToBytes, concatBytes };

/** Source d'aléa cryptographique : expo-crypto sur le téléphone, node:crypto en test. */
export type RandomSource = (byteCount: number) => Uint8Array;

/** Comparaison en temps constant (évite de révéler où deux empreintes diffèrent). */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Remet un tampon à zéro dès qu'il ne sert plus (au mieux de ce que permet JavaScript). */
export function wipeBytes(...buffers: Uint8Array[]): void {
  for (const b of buffers) b.fill(0);
}
