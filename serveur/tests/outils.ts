// Bases jetables pour les tests. Jamais la base de travail ni une base distante.
import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';

function adresseAdmin(): string {
  const a = process.env.DJAM_TEST_BASE;
  if (!a) throw new Error('DJAM_TEST_BASE manque : voir serveur/README.md, « Lancer les tests ».');
  const u = new URL(a);
  // Ces tests créent et effacent des bases et changent un compte.
  if (!['127.0.0.1', 'localhost'].includes(u.hostname) || u.port === '5433') throw new Error('DJAM_TEST_BASE doit désigner la base locale réservée aux tests.');
  return a;
}
export const admin = adresseAdmin();
export const MOT = randomBytes(16).toString('hex');

export const vers = (base: string, compte?: string) => {
  const u = new URL(admin);
  u.pathname = `/${base}`;
  if (compte) [u.username, u.password] = [compte, MOT];
  return u.href;
};
export const executer = async (url: string, sql: string, valeurs?: unknown[]) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try { return await c.query(sql, valeurs); } finally { await c.end(); }
};
export const nomDeBase = () => `djam_test_${randomBytes(6).toString('hex')}`;
export const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c;
export const empreinte = (hex: string) => createHash('sha256').update(Buffer.from(hex, 'hex')).digest('hex');
export const hexa = (n: number) => randomBytes(n).toString('hex');
