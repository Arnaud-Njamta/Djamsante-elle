// Parcours du questionnaire adaptatif (M15) : la suite dépend de l'âge et des premières règles.
// 10 questions au plus, toutes facultatives.
import type { PremieresRegles } from './profile.ts';

export type Step = 'age' | 'premieres' | 'dernieres' | 'rythme' | 'dureeCycle' | 'dureeRegles' | 'regularite' | 'douleurs' | 'contraception' | 'diagnostics' | 'sujet';

export const MAX_QUESTIONS = 10;

export function stepsFor(age: number | null, premieres: PremieresRegles | null): Step[] {
  if (premieres !== 'oui') return ['age', 'premieres', 'sujet'];
  if (age !== null && age < 18) return ['age', 'premieres', 'dernieres', 'rythme', 'dureeRegles', 'douleurs', 'sujet'];
  return ['age', 'premieres', 'dernieres', 'dureeCycle', 'dureeRegles', 'regularite', 'douleurs', 'contraception', 'diagnostics', 'sujet'];
}

/** Ton du questionnaire : ludique sous 18 ans, sobre sinon (âge inconnu compris). */
export const toneFor = (age: number | null): 'ludique' | 'sobre' => (age !== null && age < 18 ? 'ludique' : 'sobre');
