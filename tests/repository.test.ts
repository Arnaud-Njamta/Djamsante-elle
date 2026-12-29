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

test('profil : champs du questionnaire adaptatif, diagnostics en liste', async () => {
  const { repo } = await setup();
  await repo.saveProfil({
    pseudo: null, annee_naissance: 1995, premieres_regles: 'oui', type_profil: 'adulte',
    regularite: 'oui', douleurs: 'souvent', sujet_interet: null, langue: 'fr', theme: 'systeme', mode_discret: false,
    duree_cycle_habituelle: 30, duree_regles_habituelle: 5, contraception: 'aucune', diagnostics: ['endometriose'],
  });
  const p = await repo.getProfil();
  assert.equal(p?.duree_cycle_habituelle, 30);
  assert.equal(p?.duree_regles_habituelle, 5);
  assert.deepEqual(p?.diagnostics, ['endometriose']);
  await assert.rejects(repo.saveProfil({ ...p!, duree_cycle_habituelle: 200 }));
});

test('journal : écrire, modifier, supprimer ; refus du vide, du trop long et du futur', async () => {
  const { repo, raw } = await setup();
  const id = await repo.saveJournal({ date: '2026-12-14', texte: '  Une bonne journée  ', humeur: 'bien', etiquettes: ['école'], question: null });
  let all = await repo.listJournal();
  assert.equal(all.length, 1);
  assert.equal(all[0].texte, 'Une bonne journée');
  assert.deepEqual(all[0].etiquettes, ['école']);
  await repo.saveJournal({ id, date: '2026-12-14', texte: 'Modifié', humeur: null, etiquettes: [], question: null });
  all = await repo.listJournal();
  assert.equal(all[0].texte, 'Modifié');
  await assert.rejects(repo.saveJournal({ date: '2026-12-14', texte: '   ', humeur: null, etiquettes: [], question: null }), /texte_vide/);
  await assert.rejects(repo.saveJournal({ date: '2026-12-14', texte: 'x'.repeat(2001), humeur: null, etiquettes: [], question: null }), /texte_trop_long/);
  await assert.rejects(repo.saveJournal({ date: '2026-12-20', texte: 'demain', humeur: null, etiquettes: [], question: null }), /date_future/);
  assert.equal((await repo.exportAll()).journal.length, 1);
  await repo.deleteJournal(id);
  assert.equal((await repo.listJournal()).length, 0);
  raw.close();
});

test('communauté : brouillons et enregistrements chiffrés, masquage distinct de l’enregistrement', async () => {
  const { repo, raw } = await setup();
  const id = await repo.saveBrouillon({ nature: 'astuce', cercle: 'douleurs', titre: null, texte: '  Une bouillotte  ', anonyme: true });
  await repo.saveBrouillon({ id, nature: 'question', cercle: 'douleurs', titre: null, texte: 'Une bouillotte ?', anonyme: false });
  const [b] = await repo.listBrouillons();
  assert.equal(b.texte, 'Une bouillotte ?');
  assert.equal(b.nature, 'question');
  assert.equal(b.anonyme, false);
  await assert.rejects(repo.saveBrouillon({ nature: 'astuce', cercle: 'x', titre: null, texte: '  ', anonyme: true }), /texte_vide/);
  assert.equal(await repo.toggleEnregistrement('p1', 'publication'), true);
  assert.equal(await repo.toggleEnregistrement('p1', 'masque'), true);
  assert.equal(await repo.toggleEnregistrement('mag-1', 'magazine'), true);
  assert.deepEqual((await repo.listEnregistrements('publication')).map((x) => x.cible), ['p1']);
  assert.equal(await repo.toggleEnregistrement('p1', 'publication'), false);
  assert.deepEqual((await repo.listEnregistrements('masque')).map((x) => x.cible), ['p1']);
  const exp = await repo.exportAll();
  assert.equal(exp.brouillons.length, 1);
  assert.equal(exp.enregistrements.length, 2);
  await repo.deleteBrouillon(id);
  assert.equal((await repo.listBrouillons()).length, 0);
  raw.close();
});

test('migration 4 : une base V4 existante garde ses données et reçoit les ajouts du lot 1', async () => {
  const { raw, db, repo } = await setup();
  await repo.saveJournal({ date: '2026-12-14', texte: 'avant', humeur: null, etiquettes: [], question: null });
  // Ramène la base à la version 3, comme un téléphone qui n'a pas encore reçu le lot 1.
  raw.exec('DROP TABLE saisie_en_cours; ALTER TABLE profil DROP COLUMN masquer_estimation; ALTER TABLE profil DROP COLUMN situation; ALTER TABLE profil DROP COLUMN periode_fertile; DROP TABLE rappel; PRAGMA user_version = 3;');
  assert.equal(await migrate(db), SCHEMA_VERSION);
  assert.equal((await repo.listJournal())[0].texte, 'avant');
  assert.equal((await db.all('SELECT * FROM saisie_en_cours;')).length, 0);
  assert.ok((await db.all<{ name: string }>('PRAGMA table_info(profil);')).some((c) => c.name === 'masquer_estimation'));
});
