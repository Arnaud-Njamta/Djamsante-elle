// Le moment du jour : noter humeur et énergie en deux gestes, et recevoir tout de suite une réponse utile.
// Aucune série de jours, aucun score : un jour oublié ne se voit pas comme une faute.
import type { RessentiComplet } from '../data/repository.ts';
import { addDays, diffDays, type CivilDate } from './dates.ts';
import type { Motif } from './motifs.ts';
import type { Phase } from './phases.ts';

export type Geste = { humeur?: string | null; energie?: string | null };

/** Ajoute le geste à la journée sans toucher au reste (douleur, signes, note…). */
export function fusionner(jour: RessentiComplet | undefined, date: CivilDate, g: Geste): RessentiComplet {
  return { ...(jour ?? { date, douleur: null, localisations: [], symptomes: [], effet_activites: null, humeur: null, energie: null, sommeil: null, note: null }), ...g };
}

export type Reponse = { cle: 'bien' | 'variable' | 'difficile' | 'difficileAvant' | 'difficileRegles' | 'fatigue' | 'energie' | 'note' } | { cle: 'habituel'; a: number; b: number };

export function reponse(o: { humeur: string | null; energie: string | null; phase: Phase | null; motifs: Motif[] }): Reponse | null {
  if (!o.humeur && !o.energie) return null;
  const moment = o.phase === 'premenstruelle' ? 'avant' : o.phase === 'regles' ? 'debut' : null;
  const connu = (signe: Motif['signe']) => o.motifs.find((m) => m.signe === signe && m.moment === moment);
  const motif = (o.humeur === 'difficile' && connu('humeur')) || (o.energie === 'faible' && connu('energie'));
  if (motif) return { cle: 'habituel', a: motif.cyclesAvecSigne, b: motif.cyclesNotes };
  if (o.humeur === 'difficile') return { cle: moment === 'avant' ? 'difficileAvant' : moment === 'debut' ? 'difficileRegles' : 'difficile' };
  if (o.energie === 'faible') return { cle: 'fatigue' };
  if (o.humeur === 'bien') return { cle: 'bien' };
  if (o.humeur === 'variable') return { cle: 'variable' };
  return { cle: o.energie === 'bonne' ? 'energie' : 'note' };
}

export type JourSemaine = { date: CivilDate; note: boolean; humeur: string | null };
export function semaine(ressentis: RessentiComplet[], today: CivilDate): JourSemaine[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const r = ressentis.find((x) => x.date === date);
    return { date, note: !!r, humeur: r?.humeur ?? null };
  });
}

/** Repère provisoire, à valider par des professionnelles : au moins 5 journées difficiles notées sur 14. */
export function periodeDifficile(ressentis: RessentiComplet[], today: CivilDate): boolean {
  return ressentis.filter((r) => r.humeur === 'difficile' && diffDays(r.date, today) >= 0 && diffDays(r.date, today) < 14).length >= 5;
}
