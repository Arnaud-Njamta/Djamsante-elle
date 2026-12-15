// Réponses du questionnaire, gardées en mémoire jusqu'à la création du code
// (rien n'est écrit sur le disque avant que la base chiffrée existe).
import type { CivilDate } from '../domain/dates.ts';
import type { PremieresRegles } from '../domain/profile.ts';

export type Draft = {
  annee_naissance: number | null;
  premieres_regles: PremieresRegles | null;
  dernieres_regles: CivilDate | null;
  regularite: string | null;
  douleurs: string | null;
  sujet_interet: string | null;
  duree_cycle_habituelle: number | null;
  duree_regles_habituelle: number | null;
  contraception: string | null;
  diagnostics: string[];
};

export const emptyDraft = (): Draft => ({
  annee_naissance: null,
  premieres_regles: null,
  dernieres_regles: null,
  regularite: null,
  douleurs: null,
  sujet_interet: null,
  duree_cycle_habituelle: null,
  duree_regles_habituelle: null,
  contraception: null,
  diagnostics: [],
});

export const draft: { current: Draft } = { current: emptyDraft() };
