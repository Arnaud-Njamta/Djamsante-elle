// Signaux à signaler (section 5). Seuils PROVISOIRES : à remplacer par ceux signés par le comité médical.
// Chaque signal garde la version des règles qui l'a produit.
import { diffDays, type CivilDate } from './dates.ts';
import { cyclesFrom, periodLength, sortPeriods, type Periode } from './cycles.ts';
import { ageFromBirthYear, type TypeProfil } from './profile.ts';

export const RULES_VERSION = '2026-12-14-provisoire';

export type Flux = 'leger' | 'moyen' | 'abondant' | 'tres_abondant';
export type EffetActivites = 'aucun' | 'ralenti' | 'arret' | 'absence';
export const SYMPTOMES = ['maux_de_tete', 'ballonnements', 'acne', 'nausees', 'pertes', 'malaise', 'vertiges', 'fievre', 'seins_sensibles', 'mal_de_dos', 'jambes_lourdes', 'envies', 'digestion', 'bouffees_chaleur'] as const;
export type Symptome = (typeof SYMPTOMES)[number];

export type Ressenti = {
  date: CivilDate;
  douleur?: number | null; // 0 à 10
  symptomes?: Symptome[];
  effet_activites?: EffetActivites | null;
};
export type JourFlux = { date: CivilDate; flux: Flux };

export type SignalCode =
  | 'urgence_douleur_10'
  | 'urgence_malaise'
  | 'urgence_saignement_vertiges'
  | 'urgence_fievre_douleur'
  | 'douleur_forte_arret'
  | 'douleur_7_deux_cycles'
  | 'regles_longues'
  | 'cycles_courts'
  | 'cycle_long'
  | 'absence_regles'
  | 'flux_tres_abondant'
  | 'pas_de_premieres_regles_15_ans'
  | 'cycle_a_verifier';

export type Signal = { code: SignalCode; niveau: 1 | 2 | 3; version: string; date: CivilDate; valeur?: number };

const sig = (code: SignalCode, niveau: 1 | 2 | 3, date: CivilDate, valeur?: number): Signal => ({ code, niveau, version: RULES_VERSION, date, valeur });

export const SEUILS = {
  adolescente: { cycleCourt: 21, cycleLong: 45, cycleLongRepete: 1, reglesLongues: 7 },
  adulte: { cycleCourt: 24, cycleLong: 38, cycleLongRepete: 3, reglesLongues: 8 },
};

/** Niveau 3 : règles fixes, hors ligne, jamais décidées par l'IA. Actif pour tous les profils. */
export function urgencySignals(r: Ressenti, fluxDuJour?: Flux | null): Signal[] {
  const out: Signal[] = [];
  const s = new Set(r.symptomes ?? []);
  const d = r.douleur ?? 0;
  if (d >= 10) out.push(sig('urgence_douleur_10', 3, r.date, d));
  if (s.has('malaise')) out.push(sig('urgence_malaise', 3, r.date));
  if (s.has('vertiges') && fluxDuJour === 'tres_abondant') out.push(sig('urgence_saignement_vertiges', 3, r.date));
  if (s.has('fievre') && d >= 7) out.push(sig('urgence_fievre_douleur', 3, r.date, d));
  return out;
}

export type SignalInput = {
  profil: TypeProfil;
  birthYear?: number | null;
  today: CivilDate;
  periodes: Periode[];
  ressentis: Ressenti[];
  flux: JourFlux[];
};

export function evaluateSignals(input: SignalInput): Signal[] {
  const { profil, today } = input;
  const out: Signal[] = [];
  const fluxByDate = new Map(input.flux.map((f) => [f.date, f.flux]));

  for (const r of input.ressentis) out.push(...urgencySignals(r, fluxByDate.get(r.date)));

  if (profil === 'avant_regles') {
    const age = ageFromBirthYear(input.birthYear, Number(today.slice(0, 4)));
    if (age !== null && age >= 15) out.push(sig('pas_de_premieres_regles_15_ans', 2, today, age));
    return out;
  }
  if (profil === 'neutre') return out; // pas de niveau 1 ou 2 tant que le profil n'est pas précisé

  const seuils = SEUILS[profil];
  const periodes = sortPeriods(input.periodes);
  const cycles = cyclesFrom(periodes);
  const valides = cycles.filter((c) => c.valide);

  // Niveau 1 : saisie probablement incomplète.
  for (const c of cycles) if (!c.valide) out.push(sig('cycle_a_verifier', 1, c.debut, c.duree));

  // Douleur ≥ 8 avec arrêt des activités : dès la première fois.
  for (const r of input.ressentis)
    if ((r.douleur ?? 0) >= 8 && (r.effet_activites === 'arret' || r.effet_activites === 'absence'))
      out.push(sig('douleur_forte_arret', 2, r.date, r.douleur!));

  // Douleur ≥ 7 pendant les deux derniers cycles (cycle en cours compris).
  if (periodes.length >= 2) {
    const starts = periodes.map((p) => p.date_debut);
    const maxPainIn = (from: CivilDate, to: CivilDate | null) =>
      Math.max(0, ...input.ressentis.filter((r) => diffDays(from, r.date) >= 0 && (to === null || diffDays(r.date, to) > 0)).map((r) => r.douleur ?? 0));
    const n = starts.length;
    const current = maxPainIn(starts[n - 1], null);
    const previous = maxPainIn(starts[n - 2], starts[n - 1]);
    if (current >= 7 && previous >= 7) out.push(sig('douleur_7_deux_cycles', 2, today, Math.min(current, previous)));
  }

  // Règles longues.
  for (const p of periodes) {
    const len = periodLength(p, today);
    if (len !== null && len > seuils.reglesLongues) out.push(sig('regles_longues', 2, p.date_debut, len));
  }

  // Cycles courts : 3 fois de suite.
  const last3 = valides.slice(-3);
  if (last3.length === 3 && last3.every((c) => c.duree < seuils.cycleCourt)) out.push(sig('cycles_courts', 2, last3[2].debut, last3[2].duree));

  // Cycle long : une fois (adolescente) ou 3 fois de suite (adulte).
  const lastN = valides.slice(-seuils.cycleLongRepete);
  if (lastN.length === seuils.cycleLongRepete && lastN.every((c) => c.duree > seuils.cycleLong))
    out.push(sig('cycle_long', 2, lastN[lastN.length - 1].debut, lastN[lastN.length - 1].duree));

  // Absence de règles plus de 90 jours (adolescente : seulement si les règles étaient installées).
  const last = periodes.at(-1);
  if (last && !last.en_cours) {
    const sinceStart = diffDays(last.date_debut, today);
    const installed = profil === 'adulte' || periodes.length >= 3;
    if (installed && sinceStart > 90) out.push(sig('absence_regles', 2, today, sinceStart));
  }

  // Flux très abondant deux jours de suite.
  const heavy = input.flux.filter((f) => f.flux === 'tres_abondant').map((f) => f.date).sort();
  for (let i = 0; i + 1 < heavy.length; i++)
    if (diffDays(heavy[i], heavy[i + 1]) === 1) {
      out.push(sig('flux_tres_abondant', 2, heavy[i + 1]));
      break;
    }

  return out;
}

export const highestLevel = (signals: Signal[]) => signals.reduce((m, s) => Math.max(m, s.niveau), 0);
