// Invitation d'essai, à usage unique. Créée seulement par la commande locale, jamais par le réseau.
import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';

const SIGNES = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const empreinteTexte = (t: string) => createHash('sha256').update(t, 'utf8').digest();

/** Accès FICTIF donné au futur compte d'essai. Ce n'est pas une preuve d'âge. */
export type AccesMembre = 'adulte' | 'ado';
/** Compte d'équipe d'essai. Le rôle n'existe que par cette invitation : le serveur ne peut pas en donner un. */
export type RoleEquipe = 'moderatrice' | 'responsable';
export type Acces = AccesMembre | RoleEquipe;
export const ACCES: readonly Acces[] = ['adulte', 'ado', 'moderatrice', 'responsable'];

export async function creerInvitation(url: string, acces?: Acces): Promise<string> {
  // 256 est un multiple de 32 : chaque signe a la même chance. 20 signes = 100 bits.
  const invitation = [...randomBytes(20)].map((o) => SIGNES.charAt(o % 32)).join('');
  const equipe = acces === 'moderatrice' || acces === 'responsable';
  const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5_000 });
  await c.connect();
  try {
    await c.query('INSERT INTO communaute.invitation (empreinte, acces_fictif, role_fictif) VALUES ($1, $2, $3)', [empreinteTexte(invitation), equipe ? null : (acces ?? null), equipe ? acces : null]);
  } finally {
    await c.end();
  }
  return invitation;
}
