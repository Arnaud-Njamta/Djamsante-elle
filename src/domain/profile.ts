// Règle de classification (section 2), appliquée dans l'ordre.
export type TypeProfil = 'avant_regles' | 'adolescente' | 'adulte' | 'neutre';
export type PremieresRegles = 'oui' | 'pas_encore' | 'ne_sait_pas';

export const MAJORITE = 18;

export function ageFromBirthYear(birthYear: number | null | undefined, currentYear: number): number | null {
  if (!birthYear || birthYear > currentYear || currentYear - birthYear > 120) return null;
  return currentYear - birthYear;
}

export function classifyProfile(input: {
  birthYear?: number | null;
  premieresRegles?: PremieresRegles | null;
  currentYear: number;
}): TypeProfil {
  const age = ageFromBirthYear(input.birthYear, input.currentYear);
  if (input.premieresRegles === 'pas_encore') return 'avant_regles';
  if (input.premieresRegles === 'oui' && age !== null && age < MAJORITE) return 'adolescente';
  if (age !== null && age >= MAJORITE) return 'adulte';
  return 'neutre';
}

export const isMinor = (birthYear: number | null | undefined, currentYear: number) => {
  const age = ageFromBirthYear(birthYear, currentYear);
  return age === null || age < MAJORITE; // âge inconnu : on applique les protections des mineures
};
