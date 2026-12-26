// Lot 1, C4 : la communauté reste une démonstration, et rien d'inventé ne passe pour une activité réelle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEED_COMPTES, SEED_POSTS, SEED_REPONSES_QUESTION } from '../src/community/seed.ts';
import { fr } from '../src/i18n/fr.ts';
import { en } from '../src/i18n/en.ts';

function leaves(o: unknown, p = ''): [string, string][] {
  if (typeof o === 'string') return [[p, o]];
  if (typeof o !== 'object' || o === null) return [];
  return Object.entries(o).flatMap(([k, v]) => leaves(v, `${p}.${k}`));
}
const lire = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('C4 : chaque personne inventée est marquée « exemple »', () => {
  const auteurs = [...SEED_POSTS.flatMap((x) => [x.auteur, ...x.reponses.map((r) => r.auteur)]), ...SEED_REPONSES_QUESTION.map((r) => r.auteur)];
  for (const a of auteurs) assert.ok(a.anonyme || a.nom?.includes('(exemple)'), `${a.nom}`);
  for (const c of SEED_COMPTES) assert.match(c.pseudo, /\(exemple\)/);
  for (const m of lire('content/magazine.ts').matchAll(/\{ nom: '([^']+)'/g)) assert.match(m[1], /\(exemple\)/);
});

test('C4 : tous les écrans de la communauté affichent le bandeau de démonstration', () => {
  for (const f of ['app/(tabs)/communaute.tsx', 'app/cercle/[id].tsx', 'app/publication/[id].tsx', 'app/on-en-parle.tsx', 'app/publier.tsx', 'app/publication-envoyee.tsx', 'app/signaler/[id].tsx', 'app/profil-communaute.tsx', 'app/actualite/[id].tsx', 'app/admin.tsx'])
    assert.match(lire(f), /<DemoBanner/, f);
});

test('C4 : le bandeau dit que la communauté n’est pas ouverte, que tout est inventé et que rien n’est envoyé', () => {
  assert.match(fr.social.demo, /pas ouverte/);
  assert.match(fr.social.demo, /inventés/);
  assert.match(fr.social.demo, /n’est envoyé/);
  assert.match(en.social.demo, /not open/);
  assert.match(en.social.demo, /made up/);
  assert.match(en.social.demo, /is sent/);
});

test('C4 : aucun texte n’affirme qu’une équipe lit, relit ou répond aujourd’hui', () => {
  const affirme = [
    /l’équipe(?: éditoriale)? (?:lit|le relit|va|peut|choisit)\b/i, /par l’équipe/i, /(?:sera|est) relu/i, /quelques heures|rapidement|trait(?:é|és) en priorité|bonnes mains/i, /^C’est publié/, /^Modéré/, /Bientôt lue/,
    /the (?:editorial )?team (?:reads|reviews|will|can|chooses)/i, /by the (?:DjamSanté |editorial )?team/i, /is reviewed before/i, /few hours|quickly|handled first|good hands/i, /^It’s published|^Posted/, /Soon read/,
  ];
  for (const [k, v] of [...leaves(fr.social), ...leaves(en.social), ...leaves(fr.communaute), ...leaves(en.communaute), ...leaves(fr.detresse), ...leaves(en.detresse)])
    for (const r of affirme) assert.ok(!r.test(v), `${k} = ${v}`);
});

test('C4 : pas de faux soutien ni de faux délai de réponse', () => {
  assert.match(lire('ui/PostCard.tsx'), /post\.soutenue && !post\.demo/);
  assert.doesNotMatch(lire('app/admin.tsx'), /delaiMoyenH|garde prévenue/);
});
