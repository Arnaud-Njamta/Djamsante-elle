// Phases du cycle et période fertile ESTIMÉES à partir des dates seulement.
// Repère : entre l'ovulation et les règles suivantes, il s'écoule en moyenne 12,4 jours (écart type 2,4),
// d'après 612 613 cycles (Bull et al., npj Digital Medicine, 2019). Sans test ni température, on ne peut pas
// savoir si une ovulation a eu lieu : ces dates informent, elles ne servent jamais de contraception.
import { periodEnd, periodOn, sortPeriods, type Periode } from './cycles.ts';
import { addDays, diffDays, type CivilDate } from './dates.ts';
import type { Prevision } from './prevision.ts';
import type { TypeProfil } from './profile.ts';

export type Phase = 'regles' | 'folliculaire' | 'ovulation' | 'luteale' | 'premenstruelle';
export const PHASES: Phase[] = ['regles', 'folliculaire', 'ovulation', 'luteale', 'premenstruelle'];

const AVANT_REGLES = 13; // du jour d'ovulation au premier jour des règles suivantes
const INCERTITUDE = 2;
const SURVIE_SPERMATOZOIDES = 5;
export const HORMONALES = ['pilule', 'implant', 'diu_hormonal'];

type Ok = Extract<Prevision, { status: 'ok' }>;

/** Dates qui séparent les phases du cycle en cours. */
export function reperes(periodes: Periode[], f: Ok, today: CivilDate) {
  const dernier = sortPeriods(periodes).at(-1)!;
  const finRegles = periodEnd(dernier, today);
  const suivantes = addDays(dernier.date_debut, Math.max(f.moyenne, diffDays(dernier.date_debut, f.centre)));
  let ovulation = addDays(suivantes, -AVANT_REGLES);
  if (ovulation <= finRegles) ovulation = addDays(finRegles, 1);
  return { debut: dernier.date_debut, finRegles, ovulation, suivantes };
}

export function phaseDuJour(jour: CivilDate, periodes: Periode[], f: Prevision | null, today: CivilDate): { phase: Phase } | null {
  if (periodOn(periodes, jour, today)) return { phase: 'regles' };
  if (!f || f.status !== 'ok') return null;
  const r = reperes(periodes, f, today);
  if (jour < r.debut || jour >= r.suivantes) return null;
  const ecart = diffDays(r.ovulation, jour);
  if (ecart < -1) return { phase: 'folliculaire' };
  if (ecart <= 1) return { phase: 'ovulation' };
  return { phase: diffDays(jour, r.suivantes) <= 4 ? 'premenstruelle' : 'luteale' };
}

/**
 * Jours où une grossesse est la plus probable, volontairement larges.
 * Rien pour une mineure, sous contraception hormonale, avec moins de 3 cycles notés ou un rythme trop variable.
 */
export function fenetreFertile(
  periodes: Periode[],
  f: Prevision | null,
  o: { profil: TypeProfil; contraception?: string | null },
): { debut: CivilDate; fin: CivilDate; ovulation: CivilDate } | null {
  if (!f || f.status !== 'ok' || o.profil !== 'adulte' || HORMONALES.includes(o.contraception ?? '')) return null;
  if (f.cyclesUtilises < 3 || f.peuFiable || f.retard > 0) return null;
  const debutCycle = sortPeriods(periodes).at(-1)!.date_debut;
  const premier = addDays(f.debut, -(AVANT_REGLES + INCERTITUDE + SURVIE_SPERMATOZOIDES));
  return {
    debut: premier < debutCycle ? debutCycle : premier,
    ovulation: addDays(f.centre, -AVANT_REGLES),
    fin: addDays(f.fin, -(AVANT_REGLES - INCERTITUDE)),
  };
}
