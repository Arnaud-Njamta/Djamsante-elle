import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import Database from 'better-sqlite3-multiple-ciphers';
import { nodeSqlDb } from './nodeSqlDb.ts';
import { Repository } from '../src/data/repository.ts';
import { migrate } from '../src/data/schema.ts';
import { faireBilan, htmlBilan, moisAvant } from '../src/domain/bilan.ts';
import { addDays } from '../src/domain/dates.ts';
import { prevoir } from '../src/domain/prevision.ts';
import { planifier, RAPPELS_DEFAUT, type Rappel } from '../src/domain/rappels.ts';
import { DICTS } from '../src/i18n/index.ts';

const P = (d: string, f: string | null = addDays(d, 4)) => ({ date_debut: d, date_fin: f });
const periodes = [P('2025-01-01'), P('2025-01-29'), P('2025-02-26'), P('2025-03-26')];
const actif = (type: Rappel['type'], heure = '18:00', avance = 2): Rappel => ({ type, actif: true, heure, avance });

async function base() {
  const raw = new Database(':memory:');
  const db = nodeSqlDb(raw);
  await migrate(db);
  return { raw, db, repo: new Repository({ db, uuid: randomUUID, today: () => '2025-04-10' }) };
}

test('migration 5 : une base du lot 2 garde ses données et reçoit situation, période fertile et rappels', async () => {
  const { raw, db, repo } = await base();
  await repo.saveProfil({ pseudo: 'Awa', annee_naissance: 1998, premieres_regles: 'oui', type_profil: 'adulte', regularite: null, douleurs: null, sujet_interet: null, langue: 'fr', theme: 'systeme', mode_discret: false });
  raw.exec('DROP TABLE rappel; ALTER TABLE profil DROP COLUMN situation; ALTER TABLE profil DROP COLUMN periode_fertile; PRAGMA user_version = 4;');
  await migrate(db);
  const p = (await repo.getProfil())!;
  assert.equal(p.pseudo, 'Awa');
  assert.equal(p.situation, null);
  assert.equal(p.periode_fertile, false); // jamais affichée sans l'avoir demandé
});

test('situation et période fertile sont enregistrées ; une situation inconnue est refusée', async () => {
  const { repo } = await base();
  const p = { pseudo: null, annee_naissance: 1998, premieres_regles: 'oui' as const, type_profil: 'adulte' as const, regularite: null, douleurs: null, sujet_interet: null, langue: 'fr' as const, theme: 'systeme' as const, mode_discret: false };
  await repo.saveProfil({ ...p, situation: 'grossesse', periode_fertile: true });
  assert.equal((await repo.getProfil())!.situation, 'grossesse');
  assert.equal((await repo.getProfil())!.periode_fertile, true);
  await assert.rejects(repo.saveProfil({ ...p, situation: 'autre' as never }));
});

test('rappels : tous éteints au départ, gardés après modification, exportés', async () => {
  const { repo } = await base();
  assert.ok((await repo.listRappels()).every((r) => !r.actif));
  await repo.saveRappel(actif('ressenti', '07:30'));
  assert.deepEqual((await repo.listRappels()).find((r) => r.type === 'ressenti'), actif('ressenti', '07:30'));
  assert.equal((await repo.exportAll()).rappels.length, 3);
  await assert.rejects(repo.saveRappel(actif('ressenti', '25:00')), /heure_invalide/);
});

test('rappel des règles : avant la fourchette, jamais dans le passé, jamais sans prévision', () => {
  const f = prevoir(periodes, { profil: 'adulte', today: '2025-04-10' });
  assert.ok(f.status === 'ok');
  const date = addDays(f.debut, -2);
  assert.deepEqual(planifier([actif('regles')], f, '2025-04-10', '09:00'), [{ type: 'regles', quotidien: false, date, heure: '18:00' }]);
  assert.equal(planifier([actif('regles')], f, date, '17:59').length, 1);
  assert.equal(planifier([actif('regles')], f, date, '18:00').length, 0);
  assert.equal(planifier([actif('regles')], null, '2025-04-10', '09:00').length, 0);
  assert.equal(planifier(RAPPELS_DEFAUT, f, '2025-04-10', '09:00').length, 0);
});

test('le texte des rappels ne dit rien de l’application', () => {
  for (const d of Object.values(DICTS)) assert.doesNotMatch(`${d.suivi.rappels.message} ${d.brandDiscret}`, /règle|cycle|santé|period|health|comprim|pill|djam/i);
});

test('mois précédents : on reste sur un jour qui existe', () => {
  assert.equal(moisAvant('2025-05-31', 3), '2025-02-28');
  assert.equal(moisAvant('2025-02-10', 3), '2024-11-10');
});

test('bilan : seulement les faits de la période choisie', () => {
  const b = faireBilan({
    periodes: [P('2024-06-01'), ...periodes],
    ressentis: [
      { date: '2024-06-02', douleur: 10, symptomes: ['nausees'] },
      { date: '2025-02-26', douleur: 8, symptomes: ['maux_de_tete'], effet_activites: 'arret' },
      { date: '2025-03-10', douleur: 2, symptomes: ['maux_de_tete'] },
    ],
    flux: [{ date: '2025-02-26', flux: 'tres_abondant' }],
    today: '2025-04-10',
    mois: 6,
  });
  assert.deepEqual(b.cycles, { nombre: 3, median: 28, min: 28, max: 28 });
  assert.deepEqual(b.douleur, { notes: 2, cinq: 1, sept: 1, max: 8, arret: 1 });
  assert.deepEqual(b.signes, [{ code: 'maux_de_tete', jours: 2 }]);
  assert.equal(b.fluxTresAbondant, 1);
  assert.equal(b.regles.length, 4);
});

test('bilan : le document échappe tout texte et n’appelle aucune adresse extérieure', () => {
  const h = htmlBilan({ langue: 'fr', titre: '<script>x</script>', sousTitres: ['a & b'], sections: [{ titre: '"', texte: '<img src=x onerror=1>', lignes: [['<b>', '1']], tableau: { entetes: ['<i>'], rangs: [['<u>']] } }], limites: '</footer>' });
  assert.doesNotMatch(h, /<script>|<img|<b>|<i>|<u>|https?:/);
});
