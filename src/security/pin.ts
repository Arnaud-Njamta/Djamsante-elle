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

export const PIN_MIN_LENGTH = 6;
export const PIN_MAX_LENGTH = 8;

export type PinProblem = 'chiffres' | 'longueur' | 'repetition' | 'suite' | 'trace' | 'courant' | 'naissance';

/** Lignes du clavier (rangées, colonnes, diagonales), dans les deux sens. */
const LIGNES = ['123', '456', '789', '147', '258', '369', '159', '357'].flatMap((l) => [l, [...l].reverse().join('')]);
/** Codes très répandus que les règles ci-dessous n'attrapent pas. */
const COURANTS = ['147896', '112358', '314159', '520131', '142857', '258025', '25802580', '31415926'];

const pas = (n: number[], mod: number) => n.slice(1).map((x, i) => (x - n[i] + mod) % mod);
const constant = (d: number[]) => d.every((x) => x === d[0]);
const blocs = (pin: string, taille: number) => pin.match(new RegExp(`.{${taille}}`, 'g')) ?? [];

function estSuite(pin: string): boolean {
  const c = [...pin].map(Number);
  if (constant(pas(c, 10))) return true; // 123456, 890123, 135791
  if (c.slice(1).every((x, i) => Math.abs(x - c[i]) <= 1)) return true; // 1234321
  if (pin.length % 2) return false;
  if (constant(pas(blocs(pin, 2).map(Number), 100))) return true; // 010203, 142536
  // Deux moitiés qui se suivent : 456123, 123654
  return blocs(pin, pin.length / 2).every((m) => ['1', '9'].includes(String(pas([...m].map(Number), 10)[0])) && constant(pas([...m].map(Number), 10)));
}

/** Année de naissance visible dans le code, seule ou dans une date ; une date complète est toujours refusée. */
function estNaissance(pin: string, annee: number | null): boolean {
  const jm = '(0[1-9]|[12]\\d|3[01])(0[1-9]|1[0-2])';
  const mj = '(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])';
  const date = (a: string) => new RegExp(`^(${jm}${a}|${mj}${a}|${a}${mj}|${a}${jm})$`).test(pin);
  if (date('(19[2-9]\\d|20[0-2]\\d)')) return true;
  if (annee === null) return false;
  return pin.includes(String(annee)) || date(String(annee).slice(2));
}

/** Pourquoi ce code est refusé, ou null s'il convient. Les textes sont dans i18n (code.refus). */
export function pinProblem(pin: string, anneeNaissance: number | null = null): PinProblem | null {
  if (/\D/.test(pin)) return 'chiffres';
  if (pin.length < PIN_MIN_LENGTH || pin.length > PIN_MAX_LENGTH) return 'longueur';
  if (new Set(pin).size <= 2 || /^(\d{2,4})\1+$/.test(pin) || /^((\d)\2)+$/.test(pin)) return 'repetition';
  if (estSuite(pin)) return 'suite';
  if (blocs(pin, 3).every((b) => LIGNES.includes(b))) return 'trace';
  if (estNaissance(pin, anneeNaissance)) return 'naissance';
  if (COURANTS.includes(pin)) return 'courant';
  return null;
}

async function derive(pin: string, salt: Uint8Array, params: Argon2Params): Promise<Uint8Array> {
  return argon2idAsync(utf8ToBytes(pin), salt, { ...params, dkLen: 32 });
}

export async function hashPin(pin: string, random: RandomSource, params: Argon2Params = DEFAULT_ARGON2): Promise<PinRecord> {
  const problem = pinProblem(pin);
  if (problem) throw new Error(`code_refuse:${problem}`);
  return derivePinRecord(pin, random, params);
}

/** Empreinte seule, sans contrôle : passer par hashPin pour créer un code. */
export async function derivePinRecord(pin: string, random: RandomSource, params: Argon2Params = DEFAULT_ARGON2): Promise<PinRecord> {
  const salt = random(16);
  const hash = await derive(pin, salt, params);
  return { v: 1, salt: bytesToHex(salt), hash: bytesToHex(hash), ...params };
}

export async function verifyPin(pin: string, record: PinRecord): Promise<boolean> {
  const hash = await derive(pin, hexToBytes(record.salt), { t: record.t, m: record.m, p: record.p });
  return constantTimeEqual(hash, hexToBytes(record.hash));
}
