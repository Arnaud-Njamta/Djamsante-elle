// Choix d'affichage de l'utilisatrice (C6). Le calcul lui-même reste dans cycles.ts et ne change pas.
import type { Forecast } from './cycles.ts';

export function previsionAffichee(f: Forecast | null, masquer: boolean | undefined): Forecast | null {
  return masquer ? null : f;
}
