// Seul endroit de l'application qui parle au serveur de la communauté. Rien n'est écrit dans un journal.
import type { Envoyer } from './compteTelephone.ts';

export function creerEnvoyer(url: string, appeler: typeof fetch, delaiMs = 10_000): Envoyer {
  return async ({ methode, chemin, corps, secret }) => {
    const arret = new AbortController();
    const minuterie = setTimeout(() => arret.abort(), delaiMs);
    try {
      const r = await appeler(url + chemin, {
        method: methode,
        headers: { ...(corps ? { 'content-type': 'application/json' } : {}), ...(secret ? { authorization: `Bearer ${secret}` } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
        credentials: 'omit',
        cache: 'no-store',
        signal: arret.signal,
      });
      const texte = await r.text();
      return { statut: r.status, corps: lireJson(texte), attendre: Number(r.headers.get('retry-after')) || 0 };
    } finally {
      clearTimeout(minuterie);
    }
  };
}

function lireJson(texte: string): unknown {
  try {
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null;
  }
}
