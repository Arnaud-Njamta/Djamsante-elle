// Petites règles du journal intime (M11) : question du jour stable sur la journée, série de jours d'écriture.
import { addDays, toDayNumber, type CivilDate } from './dates.ts';

/** La même question toute la journée ; « décalage » permet d'en demander une autre. */
export function questionOfDay<T>(questions: readonly T[], day: CivilDate, decalage = 0): T {
  const n = toDayNumber(day) + decalage;
  return questions[((n % questions.length) + questions.length) % questions.length];
}

/** Nombre de jours consécutifs avec au moins une page, en finissant aujourd'hui ou hier. */
export function writingStreak(dates: CivilDate[], today: CivilDate): number {
  const set = new Set(dates);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
