// Ordres SQL d'ouverture de la base chiffrée, partagés entre le téléphone (expo-sqlite + SQLCipher)
// et les tests Node. La clé est passée en hexadécimal brut : SQLCipher n'applique alors
// aucune dérivation PBKDF2 (inutile, la clé est déjà aléatoire sur 256 bits).
import { bytesToHex } from './bytes.ts';

export function keyPragma(key: Uint8Array): string {
  if (key.length !== 32) throw new Error('La clé SQLCipher doit faire 32 octets');
  return `PRAGMA key = "x'${bytesToHex(key)}'";`;
}

/** À exécuter juste après la clé. */
export const HARDENING_PRAGMAS = [
  'PRAGMA temp_store = MEMORY;', // pas de fichiers temporaires en clair sur le disque
  'PRAGMA secure_delete = ON;', // les pages libérées sont écrasées par des zéros
  'PRAGMA journal_mode = WAL;', // le journal WAL est chiffré par SQLCipher comme la base
  'PRAGMA foreign_keys = ON;',
] as const;

/** Lève une erreur (« file is not a database ») si la clé est fausse. */
export const KEY_CHECK_SQL = 'SELECT count(*) AS n FROM sqlite_master;';

export const PROOF_SCHEMA = `
CREATE TABLE IF NOT EXISTS journal_preuve (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jour TEXT NOT NULL,
  note TEXT NOT NULL
);`;
