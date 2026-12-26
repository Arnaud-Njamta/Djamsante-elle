// Lot 1, C3 : phrase de secours, sur une vraie base SQLCipher et de vrais fichiers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { wordlist as french } from '@scure/bip39/wordlists/french.js';
import Database from 'better-sqlite3-multiple-ciphers';
import { nodeSqlDb } from './nodeSqlDb.ts';
import { FAST_ARGON2, FakeClock, nodeRandom } from './helpers.ts';
import { getOrCreateDataKey } from '../src/security/keyManager.ts';
import { PinGuard } from '../src/security/pinGuard.ts';
import { createRecovery, isValidMnemonic, recoverDataKey } from '../src/security/recovery.ts';
import { RecoveryVault, type FileOps } from '../src/security/recoveryVault.ts';
import { MemorySecretStore, SECRET_KEYS, type SecretStore } from '../src/security/secretStore.ts';
import { HARDENING_PRAGMAS, KEY_CHECK_SQL, keyPragma } from '../src/security/sqlcipher.ts';
import { wipeEverything } from '../src/security/wipe.ts';
import { migrate } from '../src/data/schema.ts';
import { Repository } from '../src/data/repository.ts';

const CODE = '258046';
const NOUVEAU = '730418';
class Coupure extends Error {}

function openDb(path: string, key: Uint8Array) {
  const raw = new Database(path);
  try {
    raw.exec("PRAGMA cipher = 'sqlcipher'; PRAGMA legacy = 4;");
    raw.exec(keyPragma(key));
    raw.prepare(KEY_CHECK_SQL).get();
    for (const p of HARDENING_PRAGMAS) raw.exec(p);
    return raw;
  } catch (e) {
    raw.close();
    throw e;
  }
}

/** Un téléphone : coffre, fichiers et base sur disque. `coupe` simule un arrêt brutal à la n-ième écriture. */
class Phone {
  dir = mkdtempSync(join(tmpdir(), 'dsf-secours-'));
  base = join(this.dir, 'djamsante.db');
  coffre = new MemorySecretStore();
  ecritures = 0;
  coupe = Infinity;
  private pas() {
    if (++this.ecritures >= this.coupe) throw new Coupure('arrêt brutal');
  }
  store: SecretStore = {
    get: (k) => this.coffre.get(k),
    set: async (k, v) => {
      this.pas();
      await this.coffre.set(k, v);
    },
    delete: async (k) => {
      this.pas();
      await this.coffre.delete(k);
    },
  };
  files: FileOps = {
    read: async (n) => (existsSync(join(this.dir, n)) ? readFileSync(join(this.dir, n), 'utf8') : null),
    write: async (n, texte) => {
      // Une coupure pendant l'écriture laisse un fichier à moitié écrit.
      if (this.ecritures + 1 >= this.coupe) writeFileSync(join(this.dir, n), texte.slice(0, texte.length / 2));
      this.pas();
      writeFileSync(join(this.dir, n), texte);
    },
    remove: async (n) => {
      this.pas();
      rmSync(join(this.dir, n), { force: true });
    },
  };
  clock = new FakeClock();
  /** Nouvelles instances, comme après un redémarrage de l'application. */
  guard = () => new PinGuard(this.store, nodeRandom, { clock: () => ({ wall: this.clock.now(), mono: null }), params: FAST_ARGON2 });
  vault = () => new RecoveryVault({ store: this.store, files: this.files, random: nodeRandom, checkKey: async (key) => void openDb(this.base, key).close() });

  async installe() {
    await this.guard().setPin(CODE);
    const { key } = await getOrCreateDataKey(this.store, nodeRandom);
    const raw = openDb(this.base, key);
    const db = nodeSqlDb(raw);
    await migrate(db);
    await new Repository({ db, uuid: randomUUID, today: () => '2026-12-26' }).saveJournal({ date: '2026-12-26', texte: 'ma page', humeur: null, etiquettes: [], question: null });
    raw.close();
    return this;
  }
  async active() {
    const { mnemonic, wrapped } = await this.vault().prepare();
    await this.vault().activate(wrapped);
    return mnemonic;
  }
  /** Lit la page avec la clé présente dans le coffre. */
  async lit(): Promise<string> {
    const raw = openDb(this.base, (await getOrCreateDataKey(this.coffre, nodeRandom)).key);
    try {
      return (raw.prepare('SELECT texte FROM journal').get() as { texte: string }).texte;
    } finally {
      raw.close();
    }
  }
}

test('C3 : code oublié, la phrase permet un nouveau code et les données reviennent', async () => {
  const p = await new Phone().installe();
  const phrase = await p.active();
  assert.deepEqual(await p.vault().recover(phrase), { status: 'ok' });
  await p.guard().setPin(NOUVEAU);
  assert.deepEqual(await p.guard().unlock(NOUVEAU), { status: 'ok' });
  assert.equal((await p.guard().unlock(CODE)).status, 'wrong');
  assert.equal(await p.lit(), 'ma page');
});

test('C3 : coffre du téléphone vidé, la phrase remet la clé', async () => {
  const p = await new Phone().installe();
  const phrase = await p.active();
  p.coffre.data.clear();
  assert.equal(await p.guard().hasPin(), false);
  assert.equal(await p.vault().exists(), true);
  assert.deepEqual(await p.vault().recover(phrase), { status: 'ok' });
  assert.equal(await p.lit(), 'ma page');
});

test('C3 : phrase sans accents, en majuscules, numérotée ou abrégée à 4 lettres : acceptée', () => {
  for (let i = 0; i < 300; i++) {
    const key = nodeRandom(32);
    const { mnemonic, wrapped } = createRecovery(key, nodeRandom);
    const nu = mnemonic.normalize('NFD').replace(/\p{M}/gu, '');
    const variantes = [nu, nu.toUpperCase(), mnemonic.normalize('NFC'), nu.split(' ').map((w, n) => `${n + 1}. ${w}`).join('\n'), nu.split(' ').map((w) => w.slice(0, 4)).join(' ')];
    for (const v of variantes) {
      assert.ok(isValidMnemonic(v), v);
      assert.deepEqual(recoverDataKey(v, wrapped), key);
    }
  }
});

test('C3 : les 2 048 mots restent distincts sans accent et par leurs 4 premières lettres', () => {
  const nus = french.map((w) => w.normalize('NFD').replace(/\p{M}/gu, ''));
  assert.equal(new Set(nus).size, 2048);
  assert.equal(new Set(nus.map((w) => w.slice(0, 4))).size, 2048);
});

test('C3 : mot inconnu, mots manquants ou autre phrase : refusé sans rien changer', async () => {
  const p = await new Phone().installe();
  const phrase = await p.active();
  const avant = JSON.stringify([...p.coffre.data]);
  const autre = createRecovery(nodeRandom(32), nodeRandom).mnemonic;
  assert.deepEqual(await p.vault().recover('bonjour ' + phrase.split(' ').slice(1).join(' ')), { status: 'mots' });
  assert.deepEqual(await p.vault().recover(phrase.split(' ').slice(0, 11).join(' ')), { status: 'mots' });
  assert.deepEqual(await p.vault().recover(''), { status: 'mots' });
  assert.deepEqual(await p.vault().recover(autre), { status: 'fausse' });
  assert.equal(JSON.stringify([...p.coffre.data]), avant);
  assert.equal(await p.lit(), 'ma page');
});

test('C3 : sans phrase créée, la récupération le dit', async () => {
  const p = await new Phone().installe();
  assert.equal(await p.vault().exists(), false);
  assert.deepEqual(await p.vault().recover(createRecovery(nodeRandom(32), nodeRandom).mnemonic), { status: 'absente' });
});

test('C3 : si la base ne s’ouvre pas avec la clé retrouvée, la clé en place n’est pas remplacée', async () => {
  const p = await new Phone().installe();
  const phrase = await p.active();
  // Nouvelle base, nouvelle clé, mais ancien fichier de secours resté là.
  rmSync(p.base);
  await p.coffre.delete(SECRET_KEYS.dataKey);
  const { key } = await getOrCreateDataKey(p.coffre, nodeRandom);
  openDb(p.base, key).exec('CREATE TABLE t (x)');
  assert.deepEqual(await p.vault().recover(phrase), { status: 'base' });
  assert.deepEqual((await getOrCreateDataKey(p.coffre, nodeRandom)).key, key);
});

test('C3 : la clé de la base et la phrase ne sont jamais écrites en clair dans le fichier', async () => {
  const p = await new Phone().installe();
  const phrase = await p.active();
  const cle = p.coffre.data.get(SECRET_KEYS.dataKey)!;
  const noms = readdirSync(p.dir).filter((n) => n.startsWith('secours'));
  assert.equal(noms.length, 1);
  const contenu = readFileSync(join(p.dir, noms[0]), 'utf8');
  assert.ok(!contenu.includes(cle));
  for (const mot of phrase.split(' ')) assert.ok(!contenu.includes(mot), mot);
});

test('C3 : une phrase préparée mais pas confirmée n’active rien', async () => {
  const p = await new Phone().installe();
  await p.vault().prepare();
  assert.equal(await p.vault().exists(), false);
});

test('C3 : une nouvelle phrase remplace l’ancienne', async () => {
  const p = await new Phone().installe();
  const ancienne = await p.active();
  const nouvelle = await p.active();
  assert.deepEqual(await p.vault().recover(ancienne), { status: 'fausse' });
  assert.deepEqual(await p.vault().recover(nouvelle), { status: 'ok' });
});

test('C3 : supprimer la phrase la rend inutilisable', async () => {
  const p = await new Phone().installe();
  const phrase = await p.active();
  await p.vault().revoke();
  assert.equal(await p.vault().exists(), false);
  assert.deepEqual(await p.vault().recover(phrase), { status: 'absente' });
  assert.equal(await p.lit(), 'ma page');
});

test('C3 : arrêt brutal à chaque écriture du remplacement : l’une des deux phrases marche toujours', async () => {
  for (let n = 1; ; n++) {
    const p = await new Phone().installe();
    const ancienne = await p.active();
    const { mnemonic, wrapped } = await p.vault().prepare();
    p.ecritures = 0;
    p.coupe = n;
    let coupe = false;
    await p.vault().activate(wrapped).catch((e) => {
      assert.ok(e instanceof Coupure);
      coupe = true;
    });
    p.coupe = Infinity;
    const r = [await p.vault().recover(ancienne), await p.vault().recover(mnemonic)].map((x) => x.status);
    assert.ok(r.includes('ok'), `coupure ${n} : ${r}`);
    assert.equal(await p.lit(), 'ma page');
    if (!coupe) {
      assert.ok(n >= 3, 'au moins deux coupures essayées');
      break;
    }
  }
});

test('C3 : arrêt brutal à chaque écriture de la récupération : on peut toujours recommencer', async () => {
  for (const coffreVide of [false, true]) {
    for (let n = 1; ; n++) {
      const p = await new Phone().installe();
      const phrase = await p.active();
      if (coffreVide) p.coffre.data.clear();
      p.ecritures = 0;
      p.coupe = n;
      let coupe = false;
      try {
        assert.equal((await p.vault().recover(phrase)).status, 'ok');
        await p.guard().setPin(NOUVEAU);
      } catch (e) {
        assert.ok(e instanceof Coupure);
        coupe = true;
      }
      p.coupe = Infinity;
      // Redémarrage : même parcours, de nouvelles instances.
      assert.deepEqual(await p.vault().recover(phrase), { status: 'ok' }, `coupure ${n}`);
      await p.guard().setPin(NOUVEAU);
      assert.deepEqual(await p.guard().unlock(NOUVEAU), { status: 'ok' });
      assert.equal(await p.lit(), 'ma page');
      if (!coupe) {
        assert.ok(n >= 3);
        break;
      }
    }
  }
});

test('C3 : l’écriture du fichier est relue ; un disque qui ment ne donne pas une fausse assurance', async () => {
  const p = await new Phone().installe();
  const { wrapped } = await p.vault().prepare();
  const muet = new RecoveryVault({ store: p.store, files: { ...p.files, write: async () => {} }, random: nodeRandom, checkKey: async () => {} });
  await assert.rejects(muet.activate(wrapped), /secours_non_ecrit/);
});

test('C3 : tout effacer supprime aussi le fichier de secours', async () => {
  const p = await new Phone().installe();
  const phrase = await p.active();
  const r = await wipeEverything({ store: p.store, closeDatabase: async () => {}, deleteDatabase: async () => rmSync(p.base), deleteAppFiles: () => p.vault().revoke() });
  assert.equal(r.complete, true);
  assert.deepEqual(readdirSync(p.dir).filter((n) => n.startsWith('secours')), []);
  assert.deepEqual(await p.vault().recover(phrase), { status: 'absente' });
});

test('C3 : si le fichier de secours résiste à l’effacement, l’effacement est dit incomplet', async () => {
  const p = await new Phone().installe();
  await p.active();
  const vault = new RecoveryVault({ store: p.store, files: { ...p.files, remove: async () => { throw new Error('refusé'); } }, random: nodeRandom, checkKey: async () => {} });
  const r = await wipeEverything({ store: p.store, closeDatabase: async () => {}, deleteDatabase: async () => {}, deleteAppFiles: () => vault.revoke() });
  assert.equal(r.complete, false);
});
