import * as SQLite from 'expo-sqlite';
import { HARDENING_PRAGMAS, KEY_CHECK_SQL, keyPragma } from '../security/sqlcipher.ts';

/**
 * Ouvre une base SQLCipher. La clé est posée avant toute autre requête ;
 * une clé fausse fait échouer la lecture de sqlite_master et la connexion est refermée.
 */
export async function openEncryptedDatabase(name: string, key: Uint8Array): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(name, { useNewConnection: true });
  try {
    await db.execAsync(keyPragma(key));
    await db.getFirstAsync(KEY_CHECK_SQL);
    for (const pragma of HARDENING_PRAGMAS) await db.execAsync(pragma);
    return db;
  } catch (e) {
    await db.closeAsync().catch(() => {});
    throw e;
  }
}

/** SQLCipher renvoie sa version ; SQLite ordinaire ne connaît pas ce PRAGMA et ne renvoie rien. */
export async function cipherVersion(db: SQLite.SQLiteDatabase): Promise<string | null> {
  const row = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version;');
  return row?.cipher_version ?? null;
}

export const deleteDatabase = (name: string) => SQLite.deleteDatabaseAsync(name);
