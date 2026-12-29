// Récit du dernier cycle terminé : des faits comptés, racontés en images. Rien n'est deviné.
import type { RessentiComplet } from '../data/repository.ts';
import { cyclesFrom, periodLength, sortPeriods, type Periode } from './cycles.ts';
import { addDays, diffDays, type CivilDate } from './dates.ts';

export type JourRecit = { date: CivilDate; humeur: string | null; regles: boolean };
export type Recit = {
  debut: CivilDate;
  fin: CivilDate;
  duree: number;
  /** Écart avec la durée habituelle ; null avec moins de deux cycles précédents. */
  ecart: number | null;
  regles: number | null;
  jours: JourRecit[];
  notes: number;
  bien: number;
  difficile: number;
  douleurMax: number | null;
  /** Le cycle vient de se terminer : l'accueil le propose pendant dix jours. */
  recent: boolean;
};

export function dernierRecit(o: { periodes: Periode[]; ressentis: RessentiComplet[]; today: CivilDate }): Recit | null {
  const cycles = cyclesFrom(o.periodes);
  const c = cycles.at(-1);
  // Au-delà de 90 jours, des règles ont sans doute été oubliées : on ne raconte pas un cycle faux.
  if (!c?.valide) return null;
  const avant = cycles.slice(0, -1).filter((x) => x.valide).slice(-6).map((x) => x.duree).sort((a, b) => a - b);
  const n = avant.length;
  const habituel = n >= 2 ? (avant[Math.floor((n - 1) / 2)] + avant[Math.ceil((n - 1) / 2)]) / 2 : null;
  const p = sortPeriods(o.periodes).find((x) => x.date_debut === c.debut)!;
  const regles = p.en_cours ? null : periodLength(p, o.today);
  const notes = o.ressentis.filter((r) => r.date >= c.debut && r.date <= c.fin);
  const douleurs = notes.flatMap((r) => (r.douleur == null ? [] : [r.douleur]));
  return {
    debut: c.debut,
    fin: c.fin,
    duree: c.duree,
    ecart: habituel === null ? null : Math.round(c.duree - habituel),
    regles,
    jours: Array.from({ length: c.duree }, (_, i) => {
      const date = addDays(c.debut, i);
      return { date, humeur: notes.find((r) => r.date === date)?.humeur ?? null, regles: i < (regles ?? 1) };
    }),
    notes: notes.length,
    bien: notes.filter((r) => r.humeur === 'bien').length,
    difficile: notes.filter((r) => r.humeur === 'difficile').length,
    douleurMax: douleurs.length ? Math.max(...douleurs) : null,
    recent: diffDays(c.fin, o.today) <= 10,
  };
}
