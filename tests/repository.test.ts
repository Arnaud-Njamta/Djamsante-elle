import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3-multiple-ciphers';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nodeSqlDb } from './nodeSqlDb.ts';
import { nodeRandom } from './helpers.ts';
import { keyPragma } from '../src/security/sqlcipher.ts';
import { migrate, SCHEMA_VERSION } from '../src/data/schema.ts';
import { Repository } from '../src/data/repository.ts';
import { evaluateSignals } from '../src/domain/signals.ts';

async function setup() {
  const raw = new Database(join(mkdtempSync(join(tmpdir(), 'dsf-repo-')), 'test.db'));
  raw.exec("PRAGMA cipher = 'sqlcipher'; PRAGMA legacy = 4;");
  raw.exec(keyPragma(nodeRandom(32)));
  const db = nodeSqlDb(raw);
  await migrate(db);
  const repo = new Repository({ db, uuid: randomUUID, today: () => '2026-12-14' });
  return { raw, db, repo };
}

test('migrations : idempotentes, version enregistrée', async () => {
  const { db } = await setup();
  assert.equal(await migrate(db), SCHEMA_VERSION);
  const [{ user_version }] = await db.all<{ user_version: number }>('PRAGMA user_version;');
  assert.equal(user_version, SCHEMA_VERSION);
});

test('profil : une seule ligne, mise à jour en place', async () => {
  const { repo } = await setup();
  const p = await repo.saveProfil({
    pseudo: null, annee_naissance: 2010, premieres_regles: 'oui', type_profil: 'adolescente',
    regularite: null, douleurs: null, sujet_interet: null, langue: 'fr', theme: 'systeme', mode_discret: false,
  });
  await repo.saveProfil({ ...p, pseudo: 'Mimi', mode_discret: true });
  const again = await repo.getProfil();
  assert.equal(again?.id, p.id);
  assert.equal(again?.pseudo, 'Mimi');
  assert.equal(again?.mode_discret, true);
});

test('périodes : UUID, chevauchement, fin avant début et date future refusés', async () => {
  const { repo } = await setup();
  const a = await repo.savePeriode({ date_debut: '2026-11-01', date_fin: '2026-11-05' });
  assert.match(a.id, /^[0-9a-f-]{36}$/);
  await assert.rejects(repo.savePeriode({ date_debut: '2026-11-04', date_fin: '2026-11-08' }), /chevauchement/);
  await assert.rejects(repo.savePeriode({ date_debut: '2026-11-20', date_fin: '2026-11-18' }), /fin_avant_debut/);
  await assert.rejects(repo.savePeriode({ date_debut: '2026-12-20', date_fin: null }), /date_future/);
  const b = await repo.savePeriode({ date_debut: '2026-11-29', date_fin: null });
  assert.equal(b.en_cours, true);
  await repo.savePeriode({ id: b.id, date_debut: '2026-11-29', date_fin: '2026-12-03' }); // corriger sa propre période
  assert.deepEqual((await repo.listPeriodes()).map((p) => [p.date_debut, p.date_fin, p.en_cours]), [
    ['2026-11-01', '2026-11-05', false],
    ['2026-11-29', '2026-12-03', false],
  ]);
  const unknownEnd = await repo.savePeriode({ date_debut: '2026-10-01', date_fin: null, en_cours: false });
  assert.equal(unknownEnd.en_cours, false);
  await repo.deletePeriode(unknownEnd.id);
  await repo.deletePeriode(a.id);
  assert.equal((await repo.listPeriodes()).length, 1);
});

test('ressentis : un par jour, remplacé à la nouvelle saisie, limites contrôlées', async () => {
  const { repo } = await setup();
  await repo.saveRessenti({ date: '2026-12-14', douleur: 4, symptomes: ['acne'] });
  await repo.saveRessenti({ date: '2026-12-14', douleur: 8, symptomes: ['nausees'], effet_activites: 'absence', note: 'école manquée' });
  const all = await repo.listRessentis();
  assert.equal(all.length, 1);
  assert.equal(all[0].douleur, 8);
  assert.deepEqual(all[0].symptomes, ['nausees']);
  await assert.rejects(repo.saveRessenti({ date: '2026-12-13', douleur: 11 }), /douleur_hors_limites/);
  await assert.rejects(repo.saveRessenti({ date: '2026-12-13', note: 'x'.repeat(301) }), /note_trop_longue/);
});

test('consentements : désactivés par défaut, historique conservé, dernier choix retenu', async () => {
  const { repo, db } = await setup();
  assert.deepEqual(await repo.consents(), {});
  await repo.setConsent('ia', true);
  await repo.setConsent('ia', false);
  assert.deepEqual(await repo.consents(), { ia: false });
  assert.equal((await db.all<{ n: number }>('SELECT count(*) AS n FROM consentement;'))[0].n, 2);
});

test('signaux : enregistrés une seule fois, avec la version des règles', async () => {
  const { repo } = await setup();
  await repo.saveRessenti({ date: '2026-12-14', douleur: 9, effet_activites: 'arret' });
  const input = { profil: 'adulte' as const, birthYear: 1995, today: '2026-12-14', periodes: await repo.listPeriodes(), ressentis: await repo.listRessentis(), flux: await repo.listFlux() };
  const first = await repo.recordSignals(evaluateSignals(input));
  const second = await repo.recordSignals(evaluateSignals(input));
  assert.deepEqual(first.map((s) => s.code), ['douleur_forte_arret']);
  assert.deepEqual(second, []);
  const exp = await repo.exportAll();
  assert.equal(exp.signaux.length, 1);
  assert.equal(exp.ressentis.length, 1);
});
