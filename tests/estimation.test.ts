// Lot 1, C6 : modifier sa contraception et masquer l'estimation, sans toucher au calcul.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3-multiple-ciphers';
import { nodeSqlDb } from './nodeSqlDb.ts';
import { migrate } from '../src/data/schema.ts';
import { Repository, type Profil } from '../src/data/repository.ts';
import { forecastNextPeriod } from '../src/domain/cycles.ts';
import { previsionAffichee } from '../src/domain/affichage.ts';

const base: Omit<Profil, 'id'> = { pseudo: null, annee_naissance: 1995, premieres_regles: 'oui', type_profil: 'adulte', regularite: null, douleurs: null, sujet_interet: null, langue: 'fr', theme: 'systeme', mode_discret: false, duree_cycle_habituelle: 28, duree_regles_habituelle: null, contraception: 'aucune', diagnostics: ['sopk'] };
async function repo() {
  const db = nodeSqlDb(new Database(':memory:'));
  await migrate(db);
  return new Repository({ db, uuid: randomUUID, today: () => '2026-12-26' });
}

test('C6 : la réponse contraception se modifie et se retire, le reste du profil ne bouge pas', async () => {
  const r = await repo();
  const p = await r.saveProfil(base);
  const q = await r.saveProfil({ ...p, contraception: 'implant' });
  assert.deepEqual(q, { ...p, contraception: 'implant' });
  await r.saveProfil({ ...q, contraception: null });
  assert.equal((await r.getProfil())?.contraception, null);
  assert.deepEqual((await r.getProfil())?.diagnostics, ['sopk']);
});

test('C6 : l’estimation est visible par défaut, et le choix de la masquer est gardé', async () => {
  const r = await repo();
  const p = await r.saveProfil(base);
  assert.equal(p.masquer_estimation, false);
  await r.saveProfil({ ...p, masquer_estimation: true });
  assert.equal((await r.getProfil())?.masquer_estimation, true);
  assert.equal((await r.exportAll()).profil?.masquer_estimation, true);
});

test('C6 : masquer change seulement l’affichage ; réafficher rend la même estimation', () => {
  const f = forecastNextPeriod([{ date_debut: '2026-12-10', date_fin: '2026-12-14', en_cours: false }] as never, 'adulte', { dureeCycle: 28, today: '2026-12-26' });
  assert.equal(f.status, 'ok');
  assert.equal(previsionAffichee(f, true), null);
  assert.deepEqual(previsionAffichee(f, false), f);
  assert.deepEqual(previsionAffichee(f, undefined), f);
});
