// La version des magasins ne montre rien d'inventé ni aucun outil de l'équipe.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const magazine = (version: string) =>
  Number(execFileSync(process.execPath, ['--input-type=module', '-e', "const m = await import('./src/content/magazine.ts'); console.log(m.visibleMagazine(true).length)"], { env: { ...process.env, EXPO_PUBLIC_VERSION: version }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));

test('version publique : aucun article d’exemple', () => {
  assert.equal(magazine('publique'), 0);
  assert.ok(magazine('') > 5);
});

test('version publique : chaque écran est classé, et les écrans d’exemple sont fermés', () => {
  const racine = readFileSync('src/app/_layout.tsx', 'utf8');
  const liste = (nom: string) => [...(new RegExp(`const ${nom} = \\[([^\\]]*(?:\\[id\\][^\\]]*)*)\\];`).exec(racine)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const fermes = [...liste('ECRANS_DEMONSTRATION'), ...liste('ECRANS_EN_LIGNE'), ...liste('ECRANS_PROTOTYPE'), 'compte'].map((x) => x.split('/')[0]);
  const ouverts = ['(tabs)', 'aide', 'article', 'bienvenue', 'bilan', 'changer-code', 'code', 'confidentialite', 'index', 'journal', 'langue', 'parent', 'phrase-secours', 'questionnaire', 'rappels', 'recit', 'recuperation', 'ressenti', 'securite', 'statistiques'];
  const ecrans = readdirSync('src/app').filter((f) => f !== '_layout.tsx').map((f) => f.replace(/\.tsx$/, ''));
  assert.deepEqual(ecrans.sort(), [...new Set([...fermes, ...ouverts])].sort());
  assert.match(racine, /guard=\{DEMONSTRATION && !PUBLIQUE\}/);
  assert.match(racine, /guard=\{!PUBLIQUE\}/);
});

test('version publique : le profil « production » l’active, et seulement lui', () => {
  const { build } = JSON.parse(readFileSync('eas.json', 'utf8')) as { build: Record<string, { env?: Record<string, string> }> };
  assert.deepEqual(Object.keys(build).filter((k) => build[k].env?.EXPO_PUBLIC_VERSION === 'publique'), ['production']);
});
