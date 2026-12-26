// Phrase de récupération (12 mots, liste BIP39 française).
// Elle protège une seconde copie de la clé de données, chiffrée en AES-256-GCM.
// La phrase n'est jamais enregistrée : seule l'utilisatrice la connaît.
import { gcm } from '@noble/ciphers/aes.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist as french } from '@scure/bip39/wordlists/french.js';
import { bytesToHex, hexToBytes, utf8ToBytes, wipeBytes, type RandomSource } from './bytes.ts';

const INFO = utf8ToBytes('djamsante-femme/recovery/kek/v1');
const AAD = utf8ToBytes('djamsante-femme/data-key/v1');

export type WrappedKey = { v: 1; salt: string; nonce: string; ct: string };

const sansAccent = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '');
/** Les 2 048 mots restent distincts sans accent, et par leurs 4 premières lettres (vérifié par les tests). */
const MOTS = new Map(french.map((w) => [sansAccent(w), w.normalize('NFKD')]));
const DEBUTS = new Map(french.map((w) => [sansAccent(w).slice(0, 4), w.normalize('NFKD')]));

/**
 * Remet une phrase recopiée à la main dans sa forme exacte : accents absents, majuscules, numéros,
 * retours à la ligne et mots abrégés ne la font pas échouer. Un mot inconnu reste tel quel, donc refusé.
 */
export function normalizeMnemonic(input: string): string {
  const mots = sansAccent(input).toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return mots
    .map((m) => {
      const debut = m.length >= 4 ? DEBUTS.get(m.slice(0, 4)) : undefined;
      return MOTS.get(m) ?? (debut && sansAccent(debut).startsWith(m) ? debut : m);
    })
    .join(' ');
}

function normalizedWordlist(): string[] {
  return french.map((w) => w.normalize('NFKD'));
}

function kekFrom(entropy: Uint8Array, salt: Uint8Array): Uint8Array {
  // L'entropie fait 128 bits tirés au hasard : une dérivation lente n'ajouterait rien.
  return hkdf(sha256, entropy, salt, INFO, 32);
}

export function createRecovery(dataKey: Uint8Array, random: RandomSource): { mnemonic: string; wrapped: WrappedKey } {
  const entropy = random(16); // 128 bits → 12 mots
  const salt = random(16);
  const nonce = random(12);
  const kek = kekFrom(entropy, salt);
  const ct = gcm(kek, nonce, AAD).encrypt(dataKey);
  const mnemonic = entropyToMnemonic(entropy, french);
  wipeBytes(entropy, kek);
  return { mnemonic, wrapped: { v: 1, salt: bytesToHex(salt), nonce: bytesToHex(nonce), ct: bytesToHex(ct) } };
}

export function isValidMnemonic(input: string): boolean {
  return validateMnemonic(normalizeMnemonic(input), normalizedWordlist());
}

/** Renvoie la clé de données, ou lève une erreur si la phrase est fausse. */
export function recoverDataKey(input: string, wrapped: WrappedKey): Uint8Array {
  const mnemonic = normalizeMnemonic(input);
  const list = normalizedWordlist();
  if (!validateMnemonic(mnemonic, list)) throw new Error('Phrase de récupération invalide');
  const entropy = mnemonicToEntropy(mnemonic, list);
  const kek = kekFrom(entropy, hexToBytes(wrapped.salt));
  try {
    return gcm(kek, hexToBytes(wrapped.nonce), AAD).decrypt(hexToBytes(wrapped.ct));
  } finally {
    wipeBytes(entropy, kek);
  }
}
