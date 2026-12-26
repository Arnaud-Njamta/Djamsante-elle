// Barrière entre la communauté et la santé : le serveur et l'application ne se mélangent pas.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { ecartsApplication, ecartsCompte, ecartsServeur } from './separation.ts';

const racine = resolve(import.meta.dirname, '../..');

test('séparation : le serveur n’atteint jamais le code de santé, même indirectement', () => {
  assert.deepEqual(ecartsServeur(racine), []);
});

test('séparation : l’application n’importe jamais le serveur', () => {
  assert.deepEqual(ecartsApplication(racine), []);
});

test('séparation : le contrôle détecte vraiment les écarts', async () => {
  const r = await mkdtemp(join(tmpdir(), 'djam-sep-'));
  const ecrire = async (f: string, t: string) => { await mkdir(join(r, f, '..'), { recursive: true }); await writeFile(join(r, f), t); };
  await ecrire('src/data/repository.ts', 'export const x = 1;');
  await ecrire('src/community/distress.ts', "import { x } from '../data/repository.ts'; export const d = x;");
  await ecrire('src/community/moderation.ts', "export * from './distress.ts';");
  await ecrire('serveur/src/a.ts', "import {\n  d,\n} from '../../src/community/moderation.ts';\nimport 'inconnu';");
  await ecrire('serveur/src/b.ts', "const m = await import('../../src/data/repository.ts');");
  await ecrire('src/app/ecran.tsx', "import { a } from '../../serveur/src/a';");
  const s = ecartsServeur(r).join('\n');
  assert.match(s, /distress\.ts → src\/data\/repository\.ts/);
  assert.match(s, /b\.ts → src\/data\/repository\.ts/);
  assert.match(s, /inconnu/);
  assert.equal(ecartsApplication(r).length, 1);
});

test('séparation : le compte communautaire n’atteint ni la santé, ni le journal intime, ni la phrase de 12 mots', async () => {
  assert.deepEqual(ecartsCompte(racine), []);
  const r = await mkdtemp(join(tmpdir(), 'djam-sep-'));
  await mkdir(join(r, 'src/community'), { recursive: true });
  await writeFile(join(r, 'src/community/compteTelephone.ts'), "import '../security/recovery.ts';\nimport { sha256 } from '@noble/hashes/sha2.js';");
  assert.deepEqual(ecartsCompte(r), ['src/community/compteTelephone.ts → src/security/recovery.ts']);
});
