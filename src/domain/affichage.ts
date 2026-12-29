// Choix d'affichage de l'utilisatrice (C6). Le calcul lui-même ne change pas : on ne montre simplement aucune date estimée.
export function previsionAffichee<T>(f: T | null, masquer: boolean | undefined): T | null {
  return masquer ? null : f;
}
