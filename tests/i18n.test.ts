import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fr } from '../src/i18n/fr.ts';
import { en } from '../src/i18n/en.ts';
import { fill } from '../src/i18n/index.ts';

function keys(o: unknown, prefix = ''): string[] {
  if (typeof o !== 'object' || o === null) return [prefix];
  if (Array.isArray(o)) return [`${prefix}[${o.length}]`];
  return Object.entries(o).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
function leaves(o: unknown, prefix = ''): [string, string][] {
  if (typeof o === 'string') return [[prefix, o]];
  if (typeof o !== 'object' || o === null) return [];
  return Object.entries(o).flatMap(([k, v]) => leaves(v, `${prefix}.${k}`));
}

test('français et anglais complets : mêmes clés, aucun texte vide', () => {
  assert.deepEqual(keys(en), keys(fr));
  for (const [k, v] of [...leaves(fr), ...leaves(en)]) assert.ok(v.trim().length > 0, `texte vide : ${k}`);
});

test('mêmes paramètres {…} dans les deux langues', () => {
  const enMap = new Map(leaves(en));
  for (const [k, v] of leaves(fr)) assert.equal(placeholders(enMap.get(k)!), placeholders(v), k);
});

test('aucun mot de diagnostic attribué à l’utilisatrice dans les messages de signal', () => {
  const banned = /endométriose|sopk|fibrome|maladie|tu as un|tu souffres/i;
  for (const [k, v] of leaves(fr.signaux)) assert.ok(!banned.test(v), k);
});

test('fill remplace les paramètres', () => {
  assert.equal(fill('Jour {n}', { n: 3 }), 'Jour 3');
  assert.equal(fill('{x} reste', {}), '{x} reste');
});

// Lot 1, C5 : aucune relecture médicale n'a eu lieu ; aucun texte ne doit l'affirmer.
test('C5 : aucun texte n’affirme une relecture ou une réponse par des professionnelles de santé', () => {
  const affirme = /((?<!pas encore )relus? par des pro|articles(?![^.]*pas encore relus)[^.]*de pros de santé|professionnelles de santé répondent|médecins répondent|(?<!not yet )reviewed by health prof|articles(?![^.]*not yet reviewed)[^.]*health pro|professionals answer|doctors answer)/i;
  for (const [k, v] of [...leaves(fr), ...leaves(en)]) assert.ok(!affirme.test(v), `promesse non tenue : ${k} = ${v}`);
});

test('C5 : le magazine dit que ses contenus attendent une relecture médicale', () => {
  assert.match(fr.social.magazine.sousTitre, /pas encore relus/);
  assert.match(en.social.magazine.sousTitre, /not yet reviewed/);
});
