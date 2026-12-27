// Adresse du serveur d'essai (EXPO_PUBLIC_COMMUNAUTE_URL). Sans elle, l'application reste une démonstration.
export type Adresse = { mode: 'demonstration' } | { mode: 'invalide' } | { mode: 'serveur'; url: string };

/** Le réseau local n'est pas chiffré : une adresse d'Internet est donc refusée. L'hébergement demandera HTTPS. */
function locale(hote: string): boolean {
  if (hote === 'localhost') return true;
  const n = hote.split('.').map(Number);
  if (n.length !== 4 || n.some((x) => x > 255)) return false;
  const [a, b] = n;
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

export function lireAdresse(valeur: string | undefined, developpement: boolean): Adresse {
  const v = valeur?.trim();
  if (!v || !developpement) return { mode: 'demonstration' };
  const m = /^(http:\/\/(localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?)\/?$/.exec(v);
  return m && locale(m[2]) ? { mode: 'serveur', url: m[1] } : { mode: 'invalide' };
}
