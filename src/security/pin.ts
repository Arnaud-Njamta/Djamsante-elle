// Vérification du PIN par Argon2id. Le PIN ne sert qu'à ouvrir la porte : il ne chiffre rien.
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { bytesToHex, hexToBytes, utf8ToBytes, constantTimeEqual, type RandomSource } from './bytes.ts';

export type Argon2Params = { t: number; m: number; p: number };

/** Recommandation OWASP pour Argon2id : 19 Mio, 2 passes, 1 fil. À confirmer par la mesure sur téléphone d'entrée de gamme. */
export const DEFAULT_ARGON2: Argon2Params = { t: 2, m: 19456, p: 1 };

/** Jeux de paramètres comparés pendant la preuve technique (même coût mémoire × temps environ). */
export const ARGON2_PRESETS: { label: string; params: Argon2Params }[] = [
  { label: 'OWASP 19 Mio × 2', params: { t: 2, m: 19456, p: 1 } },
  { label: 'OWASP 12 Mio × 3', params: { t: 3, m: 12288, p: 1 } },
  { label: 'OWASP 7 Mio × 5', params: { t: 5, m: 7168, p: 1 } },
];

export type PinRecord = { v: 1; salt: string; hash: string } & Argon2Params;

export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 8;

export function validatePinFormat(pin: string): string | null {
  if (!/^\d+$/.test(pin)) return 'Le code ne doit contenir que des chiffres.';
  if (pin.length < PIN_MIN_LENGTH || pin.length > PIN_MAX_LENGTH)
    return `Le code doit contenir entre ${PIN_MIN_LENGTH} et ${PIN_MAX_LENGTH} chiffres.`;
  if (/^(\d)\1+$/.test(pin)) return 'Évitez un code fait d’un seul chiffre répété.';
  return null;
}

async function derive(pin: string, salt: Uint8Array, params: Argon2Params): Promise<Uint8Array> {
  return argon2idAsync(utf8ToBytes(pin), salt, { ...params, dkLen: 32 });
}

export async function hashPin(pin: string, random: RandomSource, params: Argon2Params = DEFAULT_ARGON2): Promise<PinRecord> {
  const problem = validatePinFormat(pin);
  if (problem) throw new Error(problem);
  const salt = random(16);
  const hash = await derive(pin, salt, params);
  return { v: 1, salt: bytesToHex(salt), hash: bytesToHex(hash), ...params };
}

export async function verifyPin(pin: string, record: PinRecord): Promise<boolean> {
  const hash = await derive(pin, hexToBytes(record.salt), { t: record.t, m: record.m, p: record.p });
  return constantTimeEqual(hash, hexToBytes(record.hash));
}
