// Motifs personnels : quels signes reviennent au même moment du cycle ?
// Règle simple et vérifiable, sans IA : le signe est présent dans au moins 3 cycles notés sur 4 à ce moment-là,
// et au moins deux fois plus souvent que le reste du temps. Un lien dans le temps n'est pas une cause.
import { sortPeriods, type Periode } from './cycles.ts';
import { diffDays } from './dates.ts';
import type { Ressenti, Symptome } from './signals.ts';

export type Signe = Symptome | 'douleur' | 'humeur' | 'energie' | 'sommeil';
export type Moment = 'avant' | 'debut';
export type Motif = { signe: Signe; moment: Moment; cyclesAvecSigne: number; cyclesNotes: number };
export type JourNote = Ressenti & { humeur?: string | null; energie?: string | null; sommeil?: string | null };

export const CYCLES_MINIMUM = 3;
const JOURS_AILLEURS = 5;
const FENETRES: Record<Moment, [number, number]> = { avant: [-5, -1], debut: [0, 2] };

function signes(r: JourNote): Signe[] {
  const out: Signe[] = [...(r.symptomes ?? [])];
  if ((r.douleur ?? 0) >= 5) out.push('douleur');
  if (r.humeur === 'difficile') out.push('humeur');
  if (r.energie === 'faible') out.push('energie');
  if (r.sommeil === 'mauvais') out.push('sommeil');
  return out;
}

export function trouverMotifs(periodes: Periode[], ressentis: JourNote[]): Motif[] {
  const debuts = sortPeriods(periodes).map((p) => p.date_debut);
  if (debuts.length < CYCLES_MINIMUM) return [];
  const notes = ressentis.map((r) => ({ date: r.date, signes: new Set(signes(r)) }));
  const tous = new Set(notes.flatMap((n) => [...n.signes]));
  const out: Motif[] = [];
  for (const moment of Object.keys(FENETRES) as Moment[]) {
    const [a, b] = FENETRES[moment];
    // Jours notés à ce moment du cycle, regroupés par début de règles ; les autres servent de comparaison.
    const parCycle = new Map<string, typeof notes>();
    const ailleurs: typeof notes = [];
    for (const n of notes) {
      const debut = debuts.find((d) => diffDays(d, n.date) >= a && diffDays(d, n.date) <= b);
      if (debut) parCycle.set(debut, [...(parCycle.get(debut) ?? []), n]);
      else if (n.date >= debuts[0]) ailleurs.push(n);
    }
    if (parCycle.size < CYCLES_MINIMUM || ailleurs.length < JOURS_AILLEURS) continue;
    const dedans = [...parCycle.values()].flat();
    for (const s of tous) {
      const avec = [...parCycle.values()].filter((js) => js.some((j) => j.signes.has(s))).length;
      const taux = dedans.filter((j) => j.signes.has(s)).length / dedans.length;
      const fond = ailleurs.filter((j) => j.signes.has(s)).length / ailleurs.length;
      if (avec >= CYCLES_MINIMUM && avec / parCycle.size >= 0.75 && taux >= 2 * fond) out.push({ signe: s, moment, cyclesAvecSigne: avec, cyclesNotes: parCycle.size });
    }
  }
  return out.sort((x, y) => y.cyclesAvecSigne / y.cyclesNotes - x.cyclesAvecSigne / x.cyclesNotes || y.cyclesNotes - x.cyclesNotes);
}
