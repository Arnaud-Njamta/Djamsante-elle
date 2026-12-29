import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, diffDays } from '../src/domain/dates.ts';
import { prevoir } from '../src/domain/prevision.ts';
import { fenetreFertile, phaseDuJour } from '../src/domain/phases.ts';
import { trouverMotifs } from '../src/domain/motifs.ts';
import type { Periode } from '../src/domain/cycles.ts';

const suite = (durees: number[], debut = '2025-01-06'): Periode[] => {
  const out: Periode[] = [{ date_debut: debut, date_fin: addDays(debut, 4) }];
  for (const d of durees) {
    const x = addDays(out.at(-1)!.date_debut, d);
    out.push({ date_debut: x, date_fin: addDays(x, 4) });
  }
  return out;
};
const dernier = (p: Periode[]) => p.at(-1)!.date_debut;
const ok = (f: ReturnType<typeof prevoir>) => {
  assert.equal(f.status, 'ok');
  return f as Extract<typeof f, { status: 'ok' }>;
};
const largeur = (f: { debut: string; fin: string }) => diffDays(f.debut, f.fin) + 1;

test('sans aucune règle notée, aucune date n’est inventée', () => {
  assert.equal(prevoir([], { profil: 'adulte', today: '2025-06-01' }).status, 'aucune');
});

test('une seule date et aucune durée déclarée : pas de prévision', () => {
  assert.equal(prevoir(suite([]), { profil: 'adulte', today: '2025-01-10' }).status, 'aucune');
});

test('la durée déclarée donne une prévision provisoire et large', () => {
  const p = suite([]);
  const f = ok(prevoir(p, { profil: 'adulte', today: '2025-01-10', dureeCycle: 33 }));
  assert.equal(f.provisoire, true);
  assert.ok(Math.abs(f.moyenne - 33) <= 1.5, String(f.moyenne));
  assert.ok(largeur(f) >= 7);
});

test('des cycles réguliers donnent une fourchette étroite centrée sur leur durée', () => {
  const p = suite([28, 28, 29, 28, 28, 28]);
  const f = ok(prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 6) }));
  assert.equal(diffDays(dernier(p), f.centre), 28);
  assert.equal(largeur(f), 5);
  assert.equal(f.peuFiable, false);
});

test('un cycle exceptionnel ne décale presque pas la prévision', () => {
  const p = suite([28, 29, 28, 52, 28, 28]);
  const f = ok(prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 3) }));
  assert.ok(Math.abs(diffDays(dernier(p), f.centre) - 28) <= 1);
});

test('la prévision suit un changement de rythme récent', () => {
  const p = suite([28, 28, 28, 28, 33, 33, 33, 34]);
  const f = ok(prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 3) }));
  // Au moins la moitié du chemin en quatre cycles : au-delà, les mesures (docs/prevision.md) sont moins bonnes.
  assert.ok(diffDays(dernier(p), f.centre) >= 31);
});

test('des cycles irréguliers élargissent la fourchette', () => {
  const p = suite([24, 39, 28, 45, 31, 26]);
  const f = ok(prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 3) }));
  assert.ok(largeur(f) >= 9);
  assert.equal(f.peuFiable, true);
});

test('chez une adolescente la fourchette garde au moins 4 jours de chaque côté', () => {
  const p = suite([28, 28, 28, 28, 28]);
  const f = ok(prevoir(p, { profil: 'adolescente', today: addDays(dernier(p), 3) }));
  assert.ok(largeur(f) >= 9);
});

test('en retard, la fourchette se recale à partir d’aujourd’hui et le retard est compté', () => {
  const p = suite([28, 28, 29, 28, 28]);
  const today = addDays(dernier(p), 35);
  const f = ok(prevoir(p, { profil: 'adulte', today }));
  assert.ok(f.debut >= today);
  assert.equal(f.retard, 5); // la fourchette initiale finissait au 30e jour
});

test('avant la fin de la fourchette, il n’y a pas de retard', () => {
  const p = suite([28, 28, 29, 28, 28]);
  assert.equal(ok(prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 29) })).retard, 0);
});

test('au-delà de 90 jours sans règles, la prévision s’arrête', () => {
  const p = suite([28, 28, 28]);
  const f = prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 91) });
  assert.equal(f.status, 'aucune');
  assert.equal(f.status === 'aucune' && f.raison, 'trop_longtemps');
});

test('grossesse et après-naissance suspendent la prévision', () => {
  for (const situation of ['grossesse', 'apres_naissance'] as const) {
    const f = prevoir(suite([28, 28, 28]), { profil: 'adulte', today: '2025-04-10', situation });
    assert.equal(f.status === 'aucune' && f.raison, 'suspendue');
  }
});

test('un cycle deux fois trop long est signalé comme oubli probable', () => {
  const p = suite([28, 29, 57, 28, 28]);
  const f = ok(prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 3) }));
  assert.deepEqual(f.oublisPossibles.map((c) => c.duree), [57]);
});

test('le calcul reste rapide', () => {
  const p = suite(Array.from({ length: 60 }, (_, i) => 26 + (i % 6)));
  prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 3) });
  const t = performance.now();
  prevoir(p, { profil: 'adulte', today: addDays(dernier(p), 4) });
  assert.ok(performance.now() - t < 60);
});

// --- Phases ---
const reguliere = suite([28, 28, 28, 28, 28]);
const prev = (jour: number, profil: 'adulte' | 'adolescente' = 'adulte') => ok(prevoir(reguliere, { profil, today: addDays(dernier(reguliere), jour) }));

test('les phases se suivent dans l’ordre', () => {
  const d = dernier(reguliere);
  const f = prev(1);
  const ph = (n: number) => phaseDuJour(addDays(d, n), reguliere, f, addDays(d, 5))?.phase;
  assert.equal(ph(1), 'regles');
  assert.equal(ph(7), 'folliculaire');
  assert.equal(ph(14), 'ovulation');
  assert.equal(ph(20), 'luteale');
  assert.equal(ph(26), 'premenstruelle');
});

test('la fenêtre fertile est large, prudente et contient l’ovulation estimée', () => {
  const w = fenetreFertile(reguliere, prev(3), { profil: 'adulte', contraception: 'aucune' })!;
  const d = dernier(reguliere);
  assert.ok(diffDays(d, w.debut) <= 9 && diffDays(d, w.fin) >= 16);
  assert.ok(w.ovulation >= w.debut && w.ovulation <= w.fin);
});

test('pas de fenêtre fertile pour une mineure, sous hormones, ou avec trop peu de cycles', () => {
  assert.equal(fenetreFertile(reguliere, prev(3), { profil: 'adolescente', contraception: null }), null);
  for (const c of ['pilule', 'implant', 'diu_hormonal']) assert.equal(fenetreFertile(reguliere, prev(3), { profil: 'adulte', contraception: c }), null);
  const court = suite([28, 28]);
  assert.equal(fenetreFertile(court, ok(prevoir(court, { profil: 'adulte', today: addDays(dernier(court), 3) })), { profil: 'adulte', contraception: 'aucune' }), null);
});

// --- Motifs personnels ---
const jours = (p: Periode[], offsets: number[], r: object) => p.flatMap((x) => offsets.map((o) => ({ date: addDays(x.date_debut, o), douleur: 0, symptomes: [], ...r })));

test('un signe répété avant les règles est repéré, avec ses chiffres', () => {
  const r = [...jours(reguliere, [-2], { symptomes: ['maux_de_tete'] }), ...jours(reguliere, [8, 12, 16], {})];
  const m = trouverMotifs(reguliere, r as never);
  const x = m.find((y) => y.signe === 'maux_de_tete')!;
  assert.equal(x.moment, 'avant');
  assert.equal(x.cyclesAvecSigne, x.cyclesNotes);
  assert.ok(x.cyclesNotes >= 3);
});

test('un signe présent tout le temps n’est pas un motif', () => {
  const r = jours(reguliere, [-2, 1, 6, 10, 14, 18], { symptomes: ['acne'] });
  assert.deepEqual(trouverMotifs(reguliere, r as never), []);
});

test('deux cycles ne suffisent pas pour annoncer un motif', () => {
  const p = suite([28]);
  const r = [...jours(p, [-2], { symptomes: ['maux_de_tete'] }), ...jours(p, [8, 12, 16], {})];
  assert.deepEqual(trouverMotifs(p, r as never), []);
});
