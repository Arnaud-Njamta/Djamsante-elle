import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, diffDays, monthGrid, weekdayMondayFirst, toDayNumber } from '../src/domain/dates.ts';
import { classifyProfile, isMinor } from '../src/domain/profile.ts';
import { cycleDay, cyclesFrom, forecastNextPeriod, overlaps, periodLength, type Periode } from '../src/domain/cycles.ts';
import { evaluateSignals, urgencySignals, RULES_VERSION, type Ressenti, type JourFlux } from '../src/domain/signals.ts';

/** Périodes de 5 jours à partir de dates de début successives. */
const periods = (start: string, gaps: number[], len = 5): Periode[] => {
  const out: Periode[] = [];
  let d = start;
  out.push({ date_debut: d, date_fin: addDays(d, len - 1) });
  for (const g of gaps) {
    d = addDays(d, g);
    out.push({ date_debut: d, date_fin: addDays(d, len - 1) });
  }
  return out;
};
const codes = (s: { code: string }[]) => s.map((x) => x.code);

test('dates civiles : passage d’année, années bissextiles, dates invalides', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(diffDays('2026-03-28', '2026-03-30'), 2); // changement d'heure européen : sans effet
  assert.throws(() => toDayNumber('2026-02-30'));
  assert.throws(() => toDayNumber('14/12/2026'));
  assert.equal(weekdayMondayFirst('2026-12-14'), 0); // lundi
  assert.equal(weekdayMondayFirst('2026-12-20'), 6); // dimanche
});

test('grille du mois : commence le lundi', () => {
  const g = monthGrid(2026, 12); // 1er décembre 2026 = mardi
  assert.deepEqual(g[0].slice(0, 2), [null, '2026-12-01']);
  assert.equal(g.flat().filter(Boolean).length, 31);
  assert.ok(g.every((w) => w.length === 7));
});

test('classification du profil, dans l’ordre de la section 2', () => {
  const y = 2026;
  assert.equal(classifyProfile({ birthYear: 2000, premieresRegles: 'pas_encore', currentYear: y }), 'avant_regles');
  assert.equal(classifyProfile({ birthYear: 2012, premieresRegles: 'oui', currentYear: y }), 'adolescente');
  assert.equal(classifyProfile({ birthYear: 2008, premieresRegles: 'oui', currentYear: y }), 'adulte'); // 18 ans
  assert.equal(classifyProfile({ birthYear: 1995, premieresRegles: 'ne_sait_pas', currentYear: y }), 'adulte');
  assert.equal(classifyProfile({ premieresRegles: 'oui', currentYear: y }), 'neutre'); // âge inconnu
  assert.equal(classifyProfile({ birthYear: 2013, premieresRegles: 'ne_sait_pas', currentYear: y }), 'neutre');
  assert.equal(classifyProfile({ currentYear: y }), 'neutre');
  assert.equal(isMinor(null, y), true, 'âge inconnu : protections des mineures');
  assert.equal(isMinor(2008, y), false);
});

test('cycles : durée, exclusion hors 15–90 jours, jour du cycle', () => {
  const p = periods('2026-01-01', [28, 10, 30]);
  const c = cyclesFrom(p);
  assert.deepEqual(c.map((x) => [x.duree, x.valide]), [[28, true], [10, false], [30, true]]);
  assert.equal(c[0].fin, '2026-01-28');
  assert.equal(cycleDay(p, p.at(-1)!.date_debut), 1);
  assert.equal(periodLength({ date_debut: '2026-12-10', date_fin: null, en_cours: true }, '2026-12-14'), 5);
  assert.equal(periodLength({ date_debut: '2026-12-10', date_fin: null, en_cours: false }, '2026-12-14'), null, 'fin non notée : durée inconnue');
});

test('fourchette : rien avant 2 cycles valides', () => {
  const f = forecastNextPeriod(periods('2026-01-01', [28]), 'adulte');
  assert.equal(f.status, 'aucune');
  // L'ordre de saisie ne compte pas.
  const f2 = forecastNextPeriod(periods('2026-01-01', [28, 28]).reverse(), 'adulte');
  assert.equal(f2.status, 'ok');
});

test('fourchette : centre = dernières règles + moyenne, demi-largeur bornée', () => {
  const f = forecastNextPeriod(periods('2026-01-01', [28, 28, 28]), 'adulte');
  assert.equal(f.status, 'ok');
  if (f.status !== 'ok') return;
  assert.equal(f.centre, addDays('2026-03-26', 28));
  assert.equal(f.demiLargeur, 2, 'écart type nul → minimum 2 jours');
  assert.equal(f.cyclesUtilises, 3);
  assert.equal(f.peuFiable, false);

  const ado = forecastNextPeriod(periods('2026-01-01', [28, 28, 28]), 'adolescente');
  assert.equal(ado.status === 'ok' && ado.demiLargeur, 4, 'adolescente : minimum 4 jours');

  const wide = forecastNextPeriod(periods('2026-01-01', [20, 40, 20, 40]), 'adulte');
  assert.equal(wide.status === 'ok' && wide.demiLargeur, 7, 'plafonnée à 7 jours');
  assert.equal(wide.status === 'ok' && wide.peuFiable, true, 'écart > 10 jours : peu fiable');
});

test('fourchette : seuls les 6 derniers cycles valides comptent', () => {
  const f = forecastNextPeriod(periods('2025-01-01', [40, 40, 40, 28, 28, 28, 28, 28, 28]), 'adulte');
  assert.equal(f.status === 'ok' && f.moyenne, 28);
  assert.equal(f.status === 'ok' && f.cyclesUtilises, 6);
});

test('chevauchement de périodes', () => {
  const a = { date_debut: '2026-12-01', date_fin: '2026-12-05' };
  assert.equal(overlaps(a, { date_debut: '2026-12-05', date_fin: '2026-12-07' }, '2026-12-14'), true);
  assert.equal(overlaps(a, { date_debut: '2026-12-06', date_fin: null }, '2026-12-14'), false);
});

const base = (over: Partial<Parameters<typeof evaluateSignals>[0]>) => ({
  profil: 'adulte' as const,
  birthYear: 1995,
  today: '2026-12-14',
  periodes: [] as Periode[],
  ressentis: [] as Ressenti[],
  flux: [] as JourFlux[],
  ...over,
});

test('niveau 3 : urgences, pour tous les profils, même neutre', () => {
  assert.deepEqual(codes(urgencySignals({ date: '2026-12-14', douleur: 10 })), ['urgence_douleur_10']);
  assert.deepEqual(codes(urgencySignals({ date: '2026-12-14', symptomes: ['malaise'] })), ['urgence_malaise']);
  assert.deepEqual(codes(urgencySignals({ date: '2026-12-14', symptomes: ['vertiges'] }, 'moyen')), []);
  assert.deepEqual(codes(urgencySignals({ date: '2026-12-14', symptomes: ['vertiges'] }, 'tres_abondant')), ['urgence_saignement_vertiges']);
  assert.deepEqual(codes(urgencySignals({ date: '2026-12-14', douleur: 7, symptomes: ['fievre'] })), ['urgence_fievre_douleur']);
  assert.deepEqual(codes(urgencySignals({ date: '2026-12-14', douleur: 4, symptomes: ['fievre'] })), []);
  const neutral = evaluateSignals(base({ profil: 'neutre', ressentis: [{ date: '2026-12-14', douleur: 10, effet_activites: 'absence' }] }));
  assert.deepEqual(codes(neutral), ['urgence_douleur_10'], 'profil neutre : niveau 3 seulement');
});

test('niveau 2 : douleur ≥ 8 avec arrêt, dès la première fois', () => {
  const s = evaluateSignals(base({ ressentis: [{ date: '2026-12-14', douleur: 8, effet_activites: 'absence' }] }));
  assert.deepEqual(codes(s), ['douleur_forte_arret']);
  assert.equal(s[0].version, RULES_VERSION);
  const ok = evaluateSignals(base({ ressentis: [{ date: '2026-12-14', douleur: 8, effet_activites: 'ralenti' }] }));
  assert.deepEqual(codes(ok), []);
});

test('niveau 2 : douleur ≥ 7 deux cycles de suite', () => {
  const p = periods('2026-10-20', [28]); // débuts 20/10 et 17/11
  const one = evaluateSignals(base({ periodes: p, ressentis: [{ date: '2026-11-17', douleur: 7 }] }));
  assert.ok(!codes(one).includes('douleur_7_deux_cycles'));
  const two = evaluateSignals(base({ periodes: p, ressentis: [{ date: '2026-10-21', douleur: 7 }, { date: '2026-11-17', douleur: 8 }] }));
  assert.ok(codes(two).includes('douleur_7_deux_cycles'));
});

test('niveau 2 : règles longues (adolescente > 7 j, adulte > 8 j)', () => {
  const p8 = [{ date_debut: '2026-12-01', date_fin: '2026-12-08' }];
  assert.ok(codes(evaluateSignals(base({ profil: 'adolescente', birthYear: 2011, periodes: p8 }))).includes('regles_longues'));
  assert.ok(!codes(evaluateSignals(base({ periodes: p8 }))).includes('regles_longues'));
  const p9 = [{ date_debut: '2026-12-01', date_fin: '2026-12-09' }];
  assert.ok(codes(evaluateSignals(base({ periodes: p9 }))).includes('regles_longues'));
});

test('fin non notée : pas d’alerte « règles longues », mais le début compte pour les cycles', () => {
  const p = [{ date_debut: '2026-11-20', date_fin: null, en_cours: false }];
  assert.deepEqual(codes(evaluateSignals(base({ periodes: p }))), []);
  const ongoing = [{ date_debut: '2026-12-01', date_fin: null, en_cours: true }];
  assert.ok(codes(evaluateSignals(base({ periodes: ongoing }))).includes('regles_longues'), 'règles « en cours » depuis 14 jours');
});

test('niveau 2 : cycles courts 3 fois de suite', () => {
  assert.ok(codes(evaluateSignals(base({ periodes: periods('2026-08-01', [23, 23, 23]) }))).includes('cycles_courts'));
  assert.ok(!codes(evaluateSignals(base({ periodes: periods('2026-08-01', [23, 23, 28]) }))).includes('cycles_courts'));
  assert.ok(!codes(evaluateSignals(base({ profil: 'adolescente', birthYear: 2011, periodes: periods('2026-08-01', [23, 23, 23]) }))).includes('cycles_courts'));
});

test('niveau 2 : cycle long (adolescente une fois > 45, adulte 3 fois > 38)', () => {
  assert.ok(codes(evaluateSignals(base({ profil: 'adolescente', birthYear: 2011, periodes: periods('2026-08-01', [46]) }))).includes('cycle_long'));
  assert.ok(!codes(evaluateSignals(base({ periodes: periods('2026-01-01', [39, 39]) }))).includes('cycle_long'));
  assert.ok(codes(evaluateSignals(base({ periodes: periods('2026-01-01', [39, 39, 39]) }))).includes('cycle_long'));
});

test('niveau 2 : absence de règles plus de 90 jours', () => {
  const p = [{ date_debut: '2026-09-01', date_fin: '2026-09-05' }];
  assert.ok(codes(evaluateSignals(base({ periodes: p, today: '2026-12-01' }))).includes('absence_regles'));
  assert.ok(!codes(evaluateSignals(base({ periodes: p, today: '2026-11-29' }))).includes('absence_regles'));
  // Adolescente dont les règles ne sont pas encore installées : pas de signal.
  assert.ok(!codes(evaluateSignals(base({ profil: 'adolescente', birthYear: 2013, periodes: p, today: '2026-12-01' }))).includes('absence_regles'));
});

test('niveau 2 : flux très abondant 2 jours de suite', () => {
  const f = (d: string[]) => d.map((date) => ({ date, flux: 'tres_abondant' as const }));
  assert.ok(codes(evaluateSignals(base({ flux: f(['2026-12-01', '2026-12-02']) }))).includes('flux_tres_abondant'));
  assert.ok(!codes(evaluateSignals(base({ flux: f(['2026-12-01', '2026-12-03']) }))).includes('flux_tres_abondant'));
});

test('niveau 2 : pas de premières règles à 15 ans', () => {
  assert.deepEqual(codes(evaluateSignals(base({ profil: 'avant_regles', birthYear: 2011 }))), ['pas_de_premieres_regles_15_ans']);
  assert.deepEqual(codes(evaluateSignals(base({ profil: 'avant_regles', birthYear: 2012 }))), []);
});

test('niveau 1 : cycle à vérifier (saisie probablement incomplète)', () => {
  assert.deepEqual(codes(evaluateSignals(base({ periodes: periods('2026-01-01', [100]), today: '2026-04-20' }))), ['cycle_a_verifier']);
});

test('estimation provisoire : durée déclarée, fourchette élargie, remplacée dès 2 cycles', () => {
  const une = [{ date_debut: '2026-12-02', date_fin: null }];
  const f = forecastNextPeriod(une, 'adulte', { dureeCycle: 30, today: '2026-12-15' });
  assert.equal(f.status, 'ok');
  if (f.status !== 'ok') return;
  assert.equal(f.provisoire, true);
  assert.equal(f.centre, '2027-01-01');
  assert.equal(f.demiLargeur, 5); // 2 + 3
  const ado = forecastNextPeriod(une, 'adolescente', { dureeCycle: 30, today: '2026-12-15' });
  assert.equal(ado.status === 'ok' && ado.demiLargeur, 7); // 4 + 3
  // Date dépassée sans nouvelles règles : on projette le cycle suivant.
  const tard = forecastNextPeriod(une, 'adulte', { dureeCycle: 30, today: '2027-01-20' });
  assert.equal(tard.status === 'ok' && tard.centre, '2027-01-31');
  // Sans durée déclarée ou durée hors bornes : pas d'estimation.
  assert.equal(forecastNextPeriod(une, 'adulte').status, 'aucune');
  assert.equal(forecastNextPeriod(une, 'adulte', { dureeCycle: 120 }).status, 'aucune');
  // Avec 2 cycles notés, le calcul normal reprend la main.
  const normal = forecastNextPeriod(periods('2026-01-01', [28, 28]), 'adulte', { dureeCycle: 35 });
  assert.equal(normal.status === 'ok' && normal.provisoire, false);
  assert.equal(normal.status === 'ok' && Math.round(normal.moyenne), 28);
});

test('questionnaire adaptatif : parcours selon l’âge, 10 questions au plus', async () => {
  const { stepsFor, toneFor, MAX_QUESTIONS } = await import('../src/domain/questionnaire.ts');
  assert.deepEqual(stepsFor(14, 'pas_encore'), ['age', 'premieres', 'sujet']);
  const ado = stepsFor(15, 'oui');
  assert.ok(ado.includes('rythme') && !ado.includes('contraception') && !ado.includes('diagnostics'));
  const adulte = stepsFor(30, 'oui');
  assert.ok(adulte.includes('dureeCycle') && adulte.includes('contraception'));
  for (const s of [ado, adulte, stepsFor(null, 'oui')]) assert.ok(s.length <= MAX_QUESTIONS);
  assert.equal(toneFor(12), 'ludique');
  assert.equal(toneFor(18), 'sobre');
  assert.equal(toneFor(null), 'sobre');
});

test('journal : question du jour stable, série de jours d’écriture', async () => {
  const { questionOfDay, writingStreak } = await import('../src/domain/journal.ts');
  const qs = ['a', 'b', 'c'];
  assert.equal(questionOfDay(qs, '2026-12-15'), questionOfDay(qs, '2026-12-15'));
  assert.notEqual(questionOfDay(qs, '2026-12-15'), questionOfDay(qs, '2026-12-15', 1));
  assert.notEqual(questionOfDay(qs, '2026-12-15'), questionOfDay(qs, '2026-12-16'));
  assert.equal(writingStreak(['2026-12-15', '2026-12-14', '2026-12-13', '2026-12-10'], '2026-12-15'), 3);
  assert.equal(writingStreak(['2026-12-14', '2026-12-13'], '2026-12-15'), 2); // pas encore écrit aujourd'hui
  assert.equal(writingStreak(['2026-12-12'], '2026-12-15'), 0);
});

test('statistiques : moyennes, régularité, douleur par jour du cycle, symptômes', async () => {
  const { computeStats } = await import('../src/domain/stats.ts');
  const per = periods('2026-06-01', [28, 30, 27, 29]);
  const ressentis: Ressenti[] = [
    { date: '2026-06-01', douleur: 8, symptomes: ['maux_de_tete'] },
    { date: '2026-06-29', douleur: 6 }, // jour 1 du 2e cycle
    { date: '2026-06-30', douleur: 3 },
    { date: '2026-09-23', douleur: 9, symptomes: ['maux_de_tete', 'nausees'] },
  ];
  const s = computeStats({ periodes: per, ressentis, today: '2026-10-20', profil: 'adulte' });
  assert.equal(s.cycles.length, 4);
  assert.equal(s.cycleMoyen, 28.5);
  assert.equal(s.cycleMin, 27);
  assert.equal(s.cycleMax, 30);
  assert.equal(s.regularite, 'reguliere');
  assert.equal(s.reglesMoyennes, 5);
  assert.ok(Math.abs((s.douleurParJour[0] ?? 0) - 23 / 3) < 1e-9); // jours 1 : 8, 6, 9
  assert.equal(s.douleurParJour[1], 3);
  assert.equal(s.douleurParJour.length >= 28, true);
  assert.deepEqual(s.symptomes[0], { code: 'maux_de_tete', n: 1 }); // 90 derniers jours seulement
  assert.equal(s.joursDouleurForte90, 1);
  assert.deepEqual(s.repere, { cycleMin: 24, cycleMax: 38, reglesMax: 8 });
  assert.equal(computeStats({ periodes: [], ressentis: [], today: '2026-10-20', profil: 'adolescente' }).regularite, 'inconnue');
});
