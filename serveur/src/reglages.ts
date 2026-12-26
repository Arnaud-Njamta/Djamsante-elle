// Réglages du serveur. Au moindre doute, il refuse de démarrer.
// Seul le mode local existe : aucun hébergement n'est décidé (lot 2A, étape 1).
export class ErreurReglage extends Error {}

export const COMPTE_SERVEUR = 'djam_serveur';
type Env = Record<string, string | undefined>;
export type Reglages = { mode: 'local'; hote: string; port: number; wifi: boolean; base: string };

function exigerLocal(env: Env) {
  if (env.DJAM_MODE !== 'local') throw new ErreurReglage('DJAM_MODE doit valoir « local ». Aucun autre mode n’est autorisé.');
  if (env.NODE_ENV === 'production') throw new ErreurReglage('NODE_ENV=production est refusé : ce serveur est réservé aux essais locaux.');
}

/** Les messages d'erreur ne citent jamais l'adresse reçue : elle contient un mot de passe. */
function lireBase(env: Env, nom: string): URL {
  let u: URL;
  try {
    u = new URL(env[nom] ?? '');
  } catch {
    throw new ErreurReglage(`${nom} manque ou n’est pas une adresse valide. Lance « npm run preparer ».`);
  }
  if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') throw new ErreurReglage(`${nom} doit commencer par postgres://`);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)) throw new ErreurReglage(`${nom} doit désigner une base sur cet ordinateur.`);
  if (u.search || u.hash) throw new ErreurReglage(`${nom} ne doit contenir aucune option après l’adresse.`);
  if (!u.username || !u.password || u.pathname.length < 2) throw new ErreurReglage(`${nom} doit contenir un compte, un mot de passe et un nom de base.`);
  return u;
}

function lireBaseServeur(env: Env): URL {
  const u = lireBase(env, 'DJAM_BASE_SERVEUR');
  if (u.username !== COMPTE_SERVEUR) throw new ErreurReglage(`DJAM_BASE_SERVEUR doit utiliser le compte limité ${COMPTE_SERVEUR}.`);
  return u;
}

export function lireReglages(env: Env, args: readonly string[]): Reglages {
  exigerLocal(env);
  const inconnue = args.find((a) => a !== '--wifi');
  if (inconnue !== undefined) throw new ErreurReglage(`Option inconnue : ${inconnue}`);
  const port = /^\d{4,5}$/.test(env.DJAM_PORT ?? '') ? Number(env.DJAM_PORT) : 0;
  if (port < 1024 || port > 65535) throw new ErreurReglage('DJAM_PORT doit être un nombre entre 1024 et 65535.');
  const wifi = args.includes('--wifi');
  return { mode: 'local', hote: wifi ? '0.0.0.0' : '127.0.0.1', port, wifi, base: lireBaseServeur(env).href };
}

export function lireReglagesMigration(env: Env): { base: string; motDePasseServeur: string } {
  exigerLocal(env);
  const serveur = lireBaseServeur(env);
  const migration = lireBase(env, 'DJAM_BASE_MIGRATION');
  if (migration.username === COMPTE_SERVEUR) throw new ErreurReglage('DJAM_BASE_MIGRATION doit utiliser un autre compte que le serveur.');
  if (migration.host !== serveur.host || migration.pathname !== serveur.pathname) throw new ErreurReglage('Les deux adresses doivent désigner la même base.');
  return { base: migration.href, motDePasseServeur: decodeURIComponent(serveur.password) };
}
