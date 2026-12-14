// Vérifie sur un vrai fichier que la base est illisible sans la clé.
// better-sqlite3-multiple-ciphers, réglé sur le format SQLCipher 4, sert de stand-in à expo-sqlite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3-multiple-ciphers';
import { nodeRandom } from './helpers.ts';
import { keyPragma, HARDENING_PRAGMAS, KEY_CHECK_SQL, PROOF_SCHEMA } from '../src/security/sqlcipher.ts';

const MARKER = 'MARQUEUR_EN_CLAIR_DJAMSANTE_7Q3';

function open(path: string, key: Uint8Array) {
  const db = new Database(path);
  db.exec("PRAGMA cipher = 'sqlcipher'; PRAGMA legacy = 4;");
  db.exec(keyPragma(key));
  db.prepare(KEY_CHECK_SQL).get();
  for (const p of HARDENING_PRAGMAS) db.exec(p);
  return db;
}

function filesOf(path: string) {
  return [path, path + '-wal', path + '-shm', path + '-journal'].filter(existsSync);
}

test('SEC-T01 : aucun texte en clair dans les fichiers de la base, journal WAL compris', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsf-'));
  try {
    const path = join(dir, 'preuve.db');
    const key = nodeRandom(32);
    const db = open(path, key);
    db.exec(PROOF_SCHEMA);
    const insert = db.prepare('INSERT INTO journal_preuve (jour, note) VALUES (?, ?)');
    for (let i = 0; i < 200; i++) insert.run('2026-12-14', `${MARKER} ${i}`);
    assert.equal(db.pragma('journal_mode', { simple: true }), 'wal');
    assert.equal(db.pragma('secure_delete', { simple: true }), 1);
    assert.equal(db.pragma('temp_store', { simple: true }), 2); // 2 = MEMORY

    // Base encore ouverte : les données récentes sont dans le WAL.
    const scan = () => {
      const files = filesOf(path);
      assert.ok(files.length >= 1);
      for (const f of files) {
        const bytes = readFileSync(f);
        assert.ok(!bytes.includes(MARKER), `texte en clair trouvé dans ${f}`);
        assert.ok(!bytes.includes('SQLite format 3'), `en-tête SQLite en clair dans ${f}`);
      }
    };
    scan();
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
    scan();

    // Bonne clé : les données reviennent.
    const again = open(path, key);
    assert.equal((again.prepare('SELECT count(*) AS n FROM journal_preuve').get() as { n: number }).n, 200);
    again.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SEC-T02 : une autre clé, ou aucune clé, ne lit rien', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsf-'));
  try {
    const path = join(dir, 'preuve.db');
    const db = open(path, nodeRandom(32));
    db.exec(PROOF_SCHEMA);
    db.prepare('INSERT INTO journal_preuve (jour, note) VALUES (?, ?)').run('2026-12-14', MARKER);
    db.close();

    assert.throws(() => open(path, nodeRandom(32)), /not a database|encrypted/i);
    const plain = new Database(path);
    assert.throws(() => plain.prepare(KEY_CHECK_SQL).get(), /not a database|encrypted/i);
    plain.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SEC-T07 : la suppression des fichiers ne laisse ni WAL ni SHM', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsf-'));
  try {
    const path = join(dir, 'preuve.db');
    const db = open(path, nodeRandom(32));
    db.exec(PROOF_SCHEMA);
    db.prepare('INSERT INTO journal_preuve (jour, note) VALUES (?, ?)').run('2026-12-14', MARKER);
    db.close();
    // Même ordre que deleteDatabaseFiles() d'expo-sqlite sur Android.
    for (const f of filesOf(path)) rmSync(f);
    assert.deepEqual(filesOf(path), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Témoin : sans chiffrement, le même scan trouve bien le texte (le test SEC-T01 n’est pas aveugle)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsf-'));
  try {
    const path = join(dir, 'clair.db');
    const db = new Database(path);
    db.exec(PROOF_SCHEMA);
    db.prepare('INSERT INTO journal_preuve (jour, note) VALUES (?, ?)').run('2026-12-14', MARKER);
    db.close();
    assert.ok(readFileSync(path).includes(MARKER));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
