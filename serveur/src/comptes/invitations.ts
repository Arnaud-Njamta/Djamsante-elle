// Invitation d'essai, à usage unique. Créée seulement par la commande locale, jamais par le réseau.
import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';

const SIGNES = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const empreinteTexte = (t: string) => createHash('sha256').update(t, 'utf8').digest();

export async function creerInvitation(url: string): Promise<string> {
  // 256 est un multiple de 32 : chaque signe a la même chance. 20 signes = 100 bits.
  const invitation = [...randomBytes(20)].map((o) => SIGNES.charAt(o % 32)).join('');
  const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5_000 });
  await c.connect();
  try {
    await c.query('INSERT INTO communaute.invitation (empreinte) VALUES ($1)', [empreinteTexte(invitation)]);
  } finally {
    await c.end();
  }
  return invitation;
}
