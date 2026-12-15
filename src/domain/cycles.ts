// Calcul des cycles et de la fourchette des prochaines règles (section 5).
import { addDays, diffDays, type CivilDate } from './dates.ts';
import type { TypeProfil } from './profile.ts';

/**
 * date_fin null + en_cours : règles en cours.
 * date_fin null sans en_cours : fin non notée (ex. date donnée au questionnaire) ; la durée est alors inconnue.
 */
export type Periode = { id?: string; date_debut: CivilDate; date_fin: CivilDate | null; en_cours?: boolean };

export const CYCLE_MIN = 15;
export const CYCLE_MAX = 90;
export const CYCLES_RETENUS = 6;

export type Cycle = { debut: CivilDate; fin: CivilDate; duree: number; valide: boolean };

export function sortPeriods(periods: Periode[]): Periode[] {
  return [...periods].sort((a, b) => diffDays(b.date_debut, a.date_debut));
}

/** Un cycle va du premier jour de règles au jour précédant les règles suivantes. */
export function cyclesFrom(periods: Periode[]): Cycle[] {
  const p = sortPeriods(periods);
  const out: Cycle[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const duree = diffDays(p[i].date_debut, p[i + 1].date_debut);
    out.push({ debut: p[i].date_debut, fin: addDays(p[i + 1].date_debut, -1), duree, valide: duree >= CYCLE_MIN && duree <= CYCLE_MAX });
  }
  return out;
}

/** Durée des règles en jours ; une période en cours compte jusqu'à aujourd'hui ; null si la fin n'a pas été notée. */
export function periodLength(p: Periode, today: CivilDate): number | null {
  if (p.date_fin === null && !p.en_cours) return null;
  const end = p.date_fin ?? today;
  return diffDays(p.date_debut, end) + 1;
}

/** Dernier jour connu d'une période (début si la fin n'a pas été notée). */
export function periodEnd(p: Periode, today: CivilDate): CivilDate {
  if (p.date_fin) return p.date_fin;
  return p.en_cours ? today : p.date_debut;
}

/** La période qui contient ce jour, s'il y en a une. */
export function periodOn(periods: Periode[], day: CivilDate, today: CivilDate): Periode | undefined {
  return periods.find((p) => diffDays(p.date_debut, day) >= 0 && diffDays(day, periodEnd(p, today)) >= 0);
}

export function ongoingPeriod(periods: Periode[]): Periode | undefined {
  return periods.find((p) => p.en_cours && p.date_fin === null);
}

export function cycleDay(periods: Periode[], today: CivilDate): number | null {
  const p = sortPeriods(periods);
  if (!p.length) return null;
  const n = diffDays(p[p.length - 1].date_debut, today) + 1;
  return n >= 1 ? n : null;
}

export type Forecast =
  | { status: 'aucune'; raison: 'pas_assez_de_cycles'; cyclesValides: number; cyclesExclus: Cycle[] }
  | {
      status: 'ok';
      debut: CivilDate;
      fin: CivilDate;
      centre: CivilDate;
      moyenne: number;
      demiLargeur: number;
      cyclesUtilises: number;
      peuFiable: boolean;
      cyclesExclus: Cycle[];
      /** Estimation tirée de la durée habituelle déclarée, faute de 2 cycles notés (F15.4). */
      provisoire: boolean;
    };

/** Élargissement de la fourchette provisoire, en jours de chaque côté (F15.4). */
export const ELARGISSEMENT_PROVISOIRE = 3;

export function forecastNextPeriod(periods: Periode[], profil: TypeProfil, habituel?: { dureeCycle?: number | null; today?: CivilDate }): Forecast {
  const all = cyclesFrom(periods);
  const exclus = all.filter((c) => !c.valide);
  const valides = all.filter((c) => c.valide).slice(-CYCLES_RETENUS);
  const minimum = profil === 'adolescente' ? 4 : 2;
  if (valides.length < 2) {
    const d = habituel?.dureeCycle;
    const last = sortPeriods(periods).at(-1);
    if (!last || !d || d < CYCLE_MIN || d > CYCLE_MAX) return { status: 'aucune', raison: 'pas_assez_de_cycles', cyclesValides: valides.length, cyclesExclus: exclus };
    // Faute d'historique : la durée déclarée, avec une fourchette plus large, marquée « provisoire ».
    const demiLargeur = minimum + ELARGISSEMENT_PROVISOIRE;
    let centre = addDays(last.date_debut, d);
    // Si la date est déjà passée sans nouvelles règles notées, on projette le cycle suivant.
    if (habituel?.today) while (addDays(centre, demiLargeur) < habituel.today) centre = addDays(centre, d);
    return {
      status: 'ok',
      centre,
      debut: addDays(centre, -demiLargeur),
      fin: addDays(centre, demiLargeur),
      moyenne: d,
      demiLargeur,
      cyclesUtilises: valides.length,
      peuFiable: false,
      cyclesExclus: exclus,
      provisoire: true,
    };
  }

  const durees = valides.map((c) => c.duree);
  const moyenne = durees.reduce((a, b) => a + b, 0) / durees.length;
  const ecartType = Math.sqrt(durees.reduce((a, d) => a + (d - moyenne) ** 2, 0) / durees.length);
  const demiLargeur = Math.min(7, Math.max(minimum, Math.round(ecartType)));
  const last = sortPeriods(periods).at(-1)!;
  const centre = addDays(last.date_debut, Math.round(moyenne));
  return {
    status: 'ok',
    centre,
    debut: addDays(centre, -demiLargeur),
    fin: addDays(centre, demiLargeur),
    moyenne,
    demiLargeur,
    cyclesUtilises: valides.length,
    peuFiable: Math.max(...durees) - Math.min(...durees) > 10,
    cyclesExclus: exclus,
    provisoire: false,
  };
}

/** Une période chevauche-t-elle une autre ? (refusé à la saisie) */
export function overlaps(a: Periode, b: Periode, today: CivilDate): boolean {
  const aEnd = periodEnd(a, today);
  const bEnd = periodEnd(b, today);
  return diffDays(a.date_debut, bEnd) >= 0 && diffDays(b.date_debut, aEnd) >= 0;
}
