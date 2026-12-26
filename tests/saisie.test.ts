// Lot 1, C2 : un texte en cours d'écriture ne doit jamais être perdu au verrouillage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3-multiple-ciphers';
import { nodeSqlDb } from './nodeSqlDb.ts';
import { FakeClock, nodeRandom } from './helpers.ts';
import { HARDENING_PRAGMAS, keyPragma } from '../src/security/sqlcipher.ts';
import { migrate } from '../src/data/schema.ts';
import { Repository, SAISIE_JOURS_MAX } from '../src/data/repository.ts';
import { DraftSaver, finishDrafts } from '../src/state/draftSaver.ts';
import { AutoLock } from '../src/security/autoLock.ts';

function open(path: string, key: Uint8Array) {
  const raw = new Database(path);
  raw.exec("PRAGMA cipher = 'sqlcipher'; PRAGMA legacy = 4;");
  raw.exec(keyPragma(key));
  for (const p of HARDENING_PRAGMAS) raw.exec(p);
  return raw;
}
async function setup(now = () => '2026-12-26T10:00:00.000Z') {
  const dir = mkdtempSync(join(tmpdir(), 'dsf-saisie-'));
  const path = join(dir, 'test.db');
  const key = nodeRandom(32);
  const raw = open(path, key);
  const db = nodeSqlDb(raw);
  await migrate(db);
  return { dir, path, key, raw, repo: new Repository({ db, uuid: randomUUID, today: () => '2026-12-26', nowUtc: now }) };
}
const page = { date: '2026-12-26', texte: 'Ma page', humeur: null, etiquettes: [], question: null };
/** Minuteur commandé par le test. */
function manualTimer() {
  let fn: (() => void) | null = null;
  return {
    set: (f: () => void) => {
      fn = f;
      return 1;
    },
    clear: () => {
      fn = null;
    },
    fire: () => {
      const f = fn;
      fn = null;
      f?.();
    },
    get armed() {
      return fn !== null;
    },
  };
}

test('C2 : la frappe repousse le verrouillage, 2 minutes sans frappe verrouillent', () => {
  const clock = new FakeClock();
  let locked = 0;
  const lock = new AutoLock(() => locked++, clock.now);
  for (let i = 0; i < 10; i++) {
    clock.advance(60_000);
    lock.activity();
    lock.tick();
  }
  assert.equal(locked, 0, '10 minutes de frappe continue');
  clock.advance(120_000);
  lock.tick();
  assert.equal(locked, 1);
});

test('C2 : la saisie est retrouvée après fermeture brutale et réouverture de la base', async () => {
  const { path, key, raw, repo } = await setup();
  await repo.setSaisie('journal', { texte: 'Début de page' });
  raw.close();
  const again = new Repository({ db: nodeSqlDb(open(path, key)), uuid: randomUUID, today: () => '2026-12-26' });
  assert.deepEqual((await again.getSaisie<{ texte: string }>('journal'))?.contenu, { texte: 'Début de page' });
});

test('C2 : la saisie n’apparaît jamais en clair sur le disque', async () => {
  const { dir, repo } = await setup();
  await repo.setSaisie('journal', { texte: 'MARQUEUR_SAISIE_4K9' });
  const files = readdirSync(dir);
  assert.ok(files.length >= 1);
  for (const f of files) assert.ok(!readFileSync(join(dir, f)).includes('MARQUEUR_SAISIE_4K9'), f);
});

test('C2 : enregistrer la page supprime la saisie dans la même opération', async () => {
  const { repo } = await setup();
  await repo.setSaisie('journal', { texte: 'Ma page' });
  await repo.saveJournal(page, 'journal');
  assert.equal(await repo.getSaisie('journal'), null);
  assert.equal((await repo.listJournal()).length, 1);
});

test('C2 : si l’enregistrement échoue, la saisie est conservée', async () => {
  const { repo } = await setup();
  await repo.setSaisie('journal', { texte: 'Ma page' });
  await assert.rejects(repo.saveJournal({ ...page, date: '2027-01-01' }, 'journal'), /date_future/);
  assert.notEqual(await repo.getSaisie('journal'), null);
});

test('C2 : panne au milieu de l’opération, ni page en double ni saisie perdue', async () => {
  const { raw, repo } = await setup();
  await repo.setSaisie('journal', { texte: 'Ma page' });
  raw.exec("CREATE TRIGGER panne BEFORE DELETE ON saisie_en_cours BEGIN SELECT RAISE(ABORT, 'panne'); END;");
  await assert.rejects(repo.saveJournal(page, 'journal'), /panne/);
  assert.equal((await repo.listJournal()).length, 0);
  assert.notEqual(await repo.getSaisie('journal'), null);
});

test('C2 : le ressenti supprime aussi sa saisie, sans toucher à celle d’un autre jour', async () => {
  const { repo } = await setup();
  await repo.setSaisie('ressenti:2026-12-26', { note: 'a' });
  await repo.setSaisie('ressenti:2026-12-25', { note: 'b' });
  await repo.saveRessenti({ date: '2026-12-26', douleur: 3, symptomes: [] } as never, 'ressenti:2026-12-26');
  assert.equal(await repo.getSaisie('ressenti:2026-12-26'), null);
  assert.notEqual(await repo.getSaisie('ressenti:2026-12-25'), null);
});

test('C2 : une saisie abandonnée est supprimée après la durée maximale', async () => {
  let now = '2026-12-01T10:00:00.000Z';
  const { repo } = await setup(() => now);
  await repo.setSaisie('journal', { texte: 'ancien' });
  now = new Date(Date.parse(now) + (SAISIE_JOURS_MAX - 1) * 86_400_000).toISOString();
  await repo.purgeSaisies();
  assert.notEqual(await repo.getSaisie('journal'), null);
  now = new Date(Date.parse(now) + 2 * 86_400_000).toISOString();
  await repo.purgeSaisies();
  assert.equal(await repo.getSaisie('journal'), null);
});

test('C2 : l’export contient les saisies en cours', async () => {
  const { repo } = await setup();
  await repo.setSaisie('journal', { texte: 'à moi' });
  assert.deepEqual((await repo.exportAll()).saisies_en_cours.map((x) => x.contenu), [{ texte: 'à moi' }]);
});

test('C2 : la saisie est écrite après une pause, avec le dernier texte seulement', async () => {
  const t = manualTimer();
  const writes: string[] = [];
  const s = new DraftSaver<string>(async (v) => void writes.push(v), t);
  s.change('a');
  s.change('ab');
  assert.deepEqual(writes, []);
  t.fire();
  await s.flush();
  assert.deepEqual(writes, ['ab']);
});

test('C2 : pendant une frappe sans pause, la saisie est quand même écrite régulièrement', async () => {
  const t = manualTimer();
  const clock = new FakeClock();
  const writes: string[] = [];
  const s = new DraftSaver<string>(async (v) => void writes.push(v), t, clock.now);
  for (let i = 1; i <= 12; i++) {
    clock.advance(500);
    s.change('x'.repeat(i));
  }
  await s.flush();
  assert.ok(writes.length >= 2, `écritures : ${writes.length}`);
  assert.equal(writes.at(-1), 'x'.repeat(12));
});

test('C2 : verrouiller écrit la saisie en attente avant de fermer', async () => {
  const t = manualTimer();
  const writes: string[] = [];
  const s = new DraftSaver<string>(async (v) => void writes.push(v), t);
  s.change('derniers mots');
  await finishDrafts([s], 1000);
  assert.deepEqual(writes, ['derniers mots']);
});

test('C2 : une écriture bloquée ne retarde pas la fermeture au-delà du délai', async () => {
  const s = new DraftSaver<string>(() => new Promise(() => {}), manualTimer());
  s.change('x');
  const t0 = Date.now();
  await finishDrafts([s], 50);
  assert.ok(Date.now() - t0 < 1000);
});

test('C2 : après l’abandon, une écriture déjà lancée ne fait pas revenir la saisie', async () => {
  const order: string[] = [];
  let release = () => {};
  const s = new DraftSaver<string>(async (v) => {
    await new Promise<void>((r) => (release = r));
    order.push(v);
  }, manualTimer());
  s.change('x');
  void s.flush();
  await Promise.resolve();
  const stop = s.stop().then(() => order.push('arrêt'));
  release();
  await stop;
  assert.deepEqual(order, ['x', 'arrêt'], 'la suppression peut suivre sans course');
});

test('C2 : une écriture en échec garde le texte pour l’essai suivant', async () => {
  let fail = true;
  const writes: string[] = [];
  const s = new DraftSaver<string>(async (v) => {
    if (fail) throw new Error('disque');
    writes.push(v);
  }, manualTimer());
  s.change('important');
  await s.flush();
  fail = false;
  await s.flush();
  assert.deepEqual(writes, ['important']);
});
