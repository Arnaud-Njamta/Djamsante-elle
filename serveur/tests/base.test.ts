// Demande un vrai PostgreSQL : DJAM_TEST_BASE = adresse d'un compte administrateur LOCAL et jetable.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { ouvrirBase, verifierCompte } from '../src/commun/base.ts';
import { DOSSIER_SQL, migrer } from '../src/commun/migrations.ts';

const admin = process.env.DJAM_TEST_BASE;
if (!admin) throw new Error('DJAM_TEST_BASE manque : voir serveur/README.md, « Lancer les tests ».');
// Ces tests créent et effacent des bases et changent un compte : jamais sur la base de travail ni sur une base distante.
const cible = new URL(admin);
if (!['127.0.0.1', 'localhost'].includes(cible.hostname) || cible.port === '5433') throw new Error('DJAM_TEST_BASE doit désigner la base locale réservée aux tests.');
const MOT = randomBytes(16).toString('hex');
const nom = `djam_test_${randomBytes(6).toString('hex')}`;
const vers = (base: string, compte?: string) => {
  const u = new URL(admin);
  u.pathname = `/${base}`;
  if (compte) [u.username, u.password] = [compte, MOT];
  return u.href;
};
const executer = async (url: string, sql: string) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try { return await c.query(sql); } finally { await c.end(); }
};
const creees: string[] = [];
const nouvelleBase = async (n: string) => { await executer(admin, `CREATE DATABASE ${n}`); creees.push(n); return vers(n); };
const dossier = async (fichiers: Record<string, string>) => {
  const d = await mkdtemp(join(tmpdir(), 'djam-sql-'));
  for (const [f, t] of Object.entries(fichiers)) await writeFile(join(d, f), t);
  return d;
};
const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c;

before(async () => { await nouvelleBase(nom); });
after(async () => { for (const b of creees) await executer(admin, `DROP DATABASE ${b} WITH (FORCE)`); });

test('migration : base vide, puis second passage sans effet', async () => {
  assert.deepEqual(await migrer(vers(nom), MOT, DOSSIER_SQL), ['001_acces.sql']);
  assert.deepEqual(await migrer(vers(nom), MOT, DOSSIER_SQL), []);
});

test('compte du serveur : il se connecte, mais ne crée, ne modifie et ne lit rien d’autre', async () => {
  const u = vers(nom, 'djam_serveur');
  assert.equal((await executer(u, 'SELECT current_user AS u')).rows[0].u, 'djam_serveur');
  for (const sql of ['CREATE TABLE public.x (a int)', 'CREATE TABLE communaute.x (a int)', 'CREATE SCHEMA x', 'CREATE TEMP TABLE x (a int)', 'SELECT * FROM technique.migration', 'CREATE ROLE x'])
    await assert.rejects(executer(u, sql), code('42501'), sql);
});

test('démarrage : le compte limité est accepté, un compte trop puissant est refusé', async () => {
  const limite = ouvrirBase(vers(nom, 'djam_serveur'));
  const puissant = ouvrirBase(vers(nom));
  try {
    await verifierCompte(limite);
    await assert.rejects(verifierCompte(puissant), /trop de droits/);
  } finally { await limite.end(); await puissant.end(); }
});

test('migration : une panne au milieu n’applique rien de ce fichier', async () => {
  const b = await nouvelleBase(`${nom}_panne`);
  const ok = { '001_a.sql': 'CREATE TABLE a (x int);' };
  await assert.rejects(migrer(b, MOT, await dossier({ ...ok, '002_b.sql': 'CREATE TABLE b (x int); SELECT erreur_voulue;' })), /002_b\.sql/);
  const r = await executer(b, "SELECT to_regclass('a') IS NOT NULL AS a, to_regclass('b') IS NOT NULL AS b");
  assert.deepEqual(r.rows[0], { a: true, b: false });
  assert.deepEqual(await migrer(b, MOT, await dossier({ ...ok, '002_b.sql': 'CREATE TABLE b (x int);' })), ['002_b.sql']);
});

test('migration : fichier déjà appliqué modifié, retiré ou inséré avant : refus', async () => {
  const b = await nouvelleBase(`${nom}_ordre`);
  const deux = { '001_a.sql': 'CREATE TABLE a (x int);\n', '003_c.sql': 'CREATE TABLE c (x int);\n' };
  await migrer(b, MOT, await dossier(deux));
  await assert.rejects(migrer(b, MOT, await dossier({ ...deux, '001_a.sql': 'CREATE TABLE a (x text);\n' })), /modifié/);
  await assert.rejects(migrer(b, MOT, await dossier({ '001_a.sql': deux['001_a.sql'] })), /absent/);
  await assert.rejects(migrer(b, MOT, await dossier({ ...deux, '002_b.sql': 'SELECT 1;' })), /avant/);
  // Windows peut changer les fins de ligne : ce n'est pas une modification.
  assert.deepEqual(await migrer(b, MOT, await dossier({ '001_a.sql': deux['001_a.sql'].replace('\n', '\r\n'), '003_c.sql': deux['003_c.sql'] })), []);
});

test('migration : nom invalide ou numéro en double refusés', async () => {
  const b = await nouvelleBase(`${nom}_noms`);
  await assert.rejects(migrer(b, MOT, await dossier({ 'a.sql': 'SELECT 1;' })), /a\.sql/);
  await assert.rejects(migrer(b, MOT, await dossier({ '001_a.sql': 'SELECT 1;', '001_b.sql': 'SELECT 1;' })), /double/);
});

test('migration : deux lancements au même instant ne s’appliquent qu’une fois', async () => {
  const b = await nouvelleBase(`${nom}_course`);
  const d = await dossier({ '001_a.sql': 'CREATE TABLE a (x int); SELECT pg_sleep(0.2);' });
  const r = await Promise.all([migrer(b, MOT, d), migrer(b, MOT, d)]);
  assert.deepEqual(r.flat(), ['001_a.sql']);
});
