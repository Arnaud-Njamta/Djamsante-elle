// Moment du jour, récit de fin de cycle, page « En sécurité », fond.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARTICLES } from '../src/content/articles.ts';
import { FAITS, faitDuJour } from '../src/content/faits.ts';
import { NUMEROS } from '../src/content/numeros.ts';
import type { RessentiComplet } from '../src/data/repository.ts';
import { addDays } from '../src/domain/dates.ts';
import { fusionner, periodeDifficile, reponse, semaine } from '../src/domain/moment.ts';
import { dernierRecit } from '../src/domain/recit.ts';
import { DICTS } from '../src/i18n/index.ts';
import { AMBIANCES, HALO } from '../src/ui/ambiances.ts';
import { dark, light } from '../src/ui/palettes.ts';

const J = '2026-03-20';
const R = (date: string, x: Partial<RessentiComplet> = {}): RessentiComplet => ({ date, douleur: null, localisations: [], symptomes: [], effet_activites: null, humeur: null, energie: null, sommeil: null, note: null, ...x });
const P = (d: string) => ({ date_debut: d, date_fin: addDays(d, 4) });

test('noter son humeur en un geste ne perd rien de ce qui est déjà écrit ce jour-là', () => {
  const avant = R(J, { douleur: 6, symptomes: ['nausees'] as never, note: 'mal au dos', sommeil: 'bon' });
  assert.deepEqual(fusionner(avant, J, { humeur: 'bien' }), { ...avant, humeur: 'bien' });
  assert.deepEqual(fusionner(undefined, J, { energie: 'faible' }), R(J, { energie: 'faible' }));
});

test('la réponse suit ce qui est noté, et signale un motif personnel quand il existe', () => {
  assert.equal(reponse({ humeur: null, energie: null, phase: null, motifs: [] }), null);
  assert.deepEqual(reponse({ humeur: 'bien', energie: null, phase: null, motifs: [] }), { cle: 'bien' });
  assert.deepEqual(reponse({ humeur: 'difficile', energie: null, phase: 'premenstruelle', motifs: [] }), { cle: 'difficileAvant' });
  assert.deepEqual(reponse({ humeur: 'difficile', energie: null, phase: 'regles', motifs: [] }), { cle: 'difficileRegles' });
  assert.deepEqual(reponse({ humeur: null, energie: 'faible', phase: null, motifs: [] }), { cle: 'fatigue' });
  const m = { signe: 'humeur' as const, moment: 'avant' as const, cyclesAvecSigne: 3, cyclesNotes: 4 };
  assert.deepEqual(reponse({ humeur: 'difficile', energie: null, phase: 'premenstruelle', motifs: [m] }), { cle: 'habituel', a: 3, b: 4 });
  // Le même motif ne s'applique pas à un autre moment du cycle.
  assert.deepEqual(reponse({ humeur: 'difficile', energie: null, phase: 'folliculaire', motifs: [m] }), { cle: 'difficile' });
});

test('la semaine montre sept jours, sans jamais compter les jours oubliés', () => {
  const s = semaine([R(J, { humeur: 'bien' }), R(addDays(J, -2), { douleur: 3 }), R(addDays(J, -9), { humeur: 'bien' })], J);
  assert.equal(s.length, 7);
  assert.deepEqual(s.at(-1), { date: J, note: true, humeur: 'bien' });
  assert.deepEqual(s.at(-3), { date: addDays(J, -2), note: true, humeur: null });
  assert.equal(s.filter((x) => x.note).length, 2);
  for (const d of Object.values(DICTS)) assert.doesNotMatch(JSON.stringify(d.moment), /d’affilée|série|streak|in a row|manqué|missed/i);
});

test('plusieurs journées difficiles en deux semaines : une proposition d’en parler', () => {
  const j = (n: number) => R(addDays(J, -n), { humeur: 'difficile' });
  assert.equal(periodeDifficile([0, 2, 4, 6].map(j), J), false);
  assert.equal(periodeDifficile([0, 2, 4, 6, 13].map(j), J), true);
  assert.equal(periodeDifficile([0, 2, 4, 6, 14].map(j), J), false);
});

test('le savais-tu : un fait par jour, stable dans la journée, adapté au profil', () => {
  assert.equal(new Set(FAITS.map((f) => f.id)).size, FAITS.length);
  assert.equal(faitDuJour(J, null, 'adulte').id, faitDuJour(J, null, 'adulte').id);
  assert.notEqual(faitDuJour(J, null, 'adulte').id, faitDuJour(addDays(J, 1), null, 'adulte').id);
  for (let i = 0; i < 90; i++) {
    assert.ok(!faitDuJour(addDays(J, i), 'regles', 'avant_regles').pour?.includes('adulte'));
    const f = faitDuJour(addDays(J, i), 'luteale', 'adolescente');
    assert.ok(!f.phase || f.phase === 'luteale');
  }
  for (const f of FAITS) if (f.article) assert.ok(ARTICLES.some((a) => a.id === f.article), f.article);
});

test('récit : seulement le dernier cycle terminé, avec des faits comptés', () => {
  const periodes = ['2026-01-01', '2026-01-29', '2026-02-26', '2026-03-28'].map(P);
  const today = '2026-03-30';
  const r = dernierRecit({ periodes, today, ressentis: [R('2026-02-25', { humeur: 'bien' }), R('2026-02-26', { humeur: 'difficile', douleur: 7 }), R('2026-03-10', { humeur: 'bien', energie: 'bonne' }), R('2026-03-29', { humeur: 'bien' })] })!;
  assert.equal(r.duree, 30);
  assert.equal(r.ecart, 2);
  assert.equal(r.regles, 5);
  assert.equal(r.jours.length, 30);
  assert.deepEqual([r.notes, r.bien, r.difficile, r.douleurMax], [2, 1, 1, 7]);
  assert.equal(r.recent, true);
  assert.equal(dernierRecit({ periodes, today: '2026-04-20', ressentis: [] })!.recent, false);
});

test('récit : aucun sans cycle complet, ni après un oubli probable ; pas de comparaison sans repère', () => {
  assert.equal(dernierRecit({ periodes: [P('2026-01-01')], today: J, ressentis: [] }), null);
  assert.equal(dernierRecit({ periodes: [P('2025-08-01'), P('2026-03-01')], today: J, ressentis: [] }), null);
  assert.equal(dernierRecit({ periodes: [P('2026-02-01'), P('2026-03-01')], today: J, ressentis: [] })!.ecart, null);
});

test('numéros d’aide : une source et une date pour chacun, et le premier est la police', () => {
  assert.equal(NUMEROS[0].num, '117');
  for (const n of NUMEROS) {
    assert.match(n.source, /^https:\/\//);
    assert.match(n.verifie, /^\d{4}-\d{2}-\d{2}$/);
  }
  // Aucune source trouvée pour le 1515 : il ne doit pas revenir sans preuve.
  assert.ok(!NUMEROS.some((n) => n.num === '1515'));
  for (const d of [...Object.values(DICTS), readFileSync('src/content/guided.ts', 'utf8')]) assert.doesNotMatch(JSON.stringify(d), /\b1515\b/);
});

test('En sécurité : page ouverte sans code, sortie rapide, rien n’est enregistré', () => {
  const src = readFileSync('src/app/securite.tsx', 'utf8');
  assert.doesNotMatch(src, /PrivateGate|repo\b|saveSaisie|setSaisie|AsyncStorage|fetch\(/);
  assert.match(src, /quickExit/);
  for (const d of Object.values(DICTS)) {
    const x = JSON.stringify(d.securite);
    assert.match(x, /72/);
    assert.doesNotMatch(x, /score|résultat|diagnostic/i);
  }
});

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const melange = (fond: string, halo: string, o: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(fond.slice(i, i + 2), 16) * (1 - o) + parseInt(halo.slice(i, i + 2), 16) * o).toString(16).padStart(2, '0')).join('');
test('fond : tous les textes restent lisibles sur chaque ambiance, halos compris (4,5:1)', () => {
  for (const [theme, p] of [['clair', light], ['sombre', dark]] as const)
    for (const [nom, a] of Object.entries(AMBIANCES))
      for (const base of a[theme])
        for (const fond of [base, ...a.halos.map((h) => melange(base, h, HALO[theme]))])
          for (const c of ['ink', 'muted', 'primary'] as const) assert.ok(contraste(p[c], fond) >= 4.5, `${theme} ${nom} ${fond} ${c} ${contraste(p[c], fond).toFixed(2)}`);
});
