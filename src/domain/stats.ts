// Statistiques personnelles (M14, F14.1) : calculées sur le téléphone, rien n'est envoyé.
// Les repères viennent des seuils de la section 5 (provisoires, à valider par le comité médical).
import { cyclesFrom, periodLength, sortPeriods, type Periode } from './cycles.ts';
import { diffDays, addDays, type CivilDate } from './dates.ts';
import type { TypeProfil } from './profile.ts';
import { SEUILS, type Ressenti, type Symptome } from './signals.ts';

export type Regularite = 'reguliere' | 'variable' | 'tres_variable' | 'inconnue';

export type Stats = {
  cycles: { debut: CivilDate; duree: number; valide: boolean }[];
  cycleMoyen: number | null;
  cycleMin: number | null;
  cycleMax: number | null;
  regularite: Regularite;
  regles: { debut: CivilDate; duree: number }[];
  reglesMoyennes: number | null;
  /** Douleur moyenne par jour du cycle (index 0 = jour 1), null si aucune donnée ce jour-là. */
  douleurParJour: (number | null)[];
  symptomes: { code: Symptome; n: number }[];
  joursDouleurForte90: number;
  ressentis90: number;
  repere: { cycleMin: number; cycleMax: number; reglesMax: number };
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function computeStats({ periodes, ressentis, today, profil }: { periodes: Periode[]; ressentis: Ressenti[]; today: CivilDate; profil: TypeProfil }): Stats {
  const sorted = sortPeriods(periodes);
  const cycles = cyclesFrom(sorted).slice(-12).map((c) => ({ debut: c.debut, duree: c.duree, valide: c.valide }));
  const valides = cycles.filter((c) => c.valide).map((c) => c.duree);
  const ecart = valides.length >= 3 ? Math.max(...valides) - Math.min(...valides) : null;
  const regularite: Regularite = ecart === null ? 'inconnue' : ecart <= 7 ? 'reguliere' : ecart <= 20 ? 'variable' : 'tres_variable';

  const regles = sorted
    .slice(-12)
    .map((p) => ({ debut: p.date_debut, duree: p.en_cours ? null : periodLength(p, today) }))
    .filter((r): r is { debut: CivilDate; duree: number } => r.duree !== null);

  // Jour du cycle de chaque ressenti : rapport au dernier début de règles qui le précède.
  const sums = new Array<number>(45).fill(0);
  const counts = new Array<number>(45).fill(0);
  for (const r of ressentis) {
    if (r.douleur == null) continue;
    const start = [...sorted].reverse().find((p) => p.date_debut <= r.date);
    if (!start) continue;
    const day = diffDays(start.date_debut, r.date);
    if (day < 0 || day >= 45) continue;
    sums[day] += r.douleur;
    counts[day]++;
  }
  const lastDay = counts.reduce((m, c, i) => (c ? i : m), -1);
  const douleurParJour = counts.slice(0, Math.max(28, lastDay + 1)).map((c, i) => (c ? sums[i] / c : null));

  const since = addDays(today, -89);
  const recent = ressentis.filter((r) => r.date >= since && r.date <= today);
  const freq = new Map<Symptome, number>();
  for (const r of recent) for (const s of r.symptomes ?? []) freq.set(s, (freq.get(s) ?? 0) + 1);

  const seuil = profil === 'adolescente' ? SEUILS.adolescente : SEUILS.adulte;
  return {
    cycles,
    cycleMoyen: mean(valides),
    cycleMin: valides.length ? Math.min(...valides) : null,
    cycleMax: valides.length ? Math.max(...valides) : null,
    regularite,
    regles,
    reglesMoyennes: mean(regles.map((r) => r.duree)),
    douleurParJour,
    symptomes: [...freq.entries()].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n).slice(0, 6),
    joursDouleurForte90: recent.filter((r) => (r.douleur ?? 0) >= 7).length,
    ressentis90: recent.length,
    repere: { cycleMin: seuil.cycleCourt, cycleMax: seuil.cycleLong, reglesMax: seuil.reglesLongues },
  };
}
