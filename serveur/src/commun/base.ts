import pg from 'pg';

export function ouvrirBase(url: string): pg.Pool {
  const base = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 2_000, query_timeout: 5_000 });
  // Une connexion au repos coupée ne doit pas arrêter le serveur ; la suivante sera rouverte.
  base.on('error', () => {});
  return base;
}

/** Le serveur refuse de tourner avec un compte capable de changer les tables ou les comptes. */
export async function verifierCompte(base: pg.Pool): Promise<void> {
  const r = await base.query<{ trop: boolean }>(
    `SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls OR has_database_privilege(current_database(), 'CREATE') AS trop
       FROM pg_roles WHERE rolname = current_user`,
  );
  if (r.rows[0]?.trop !== false) throw new Error('Le compte de la base a trop de droits : démarrage refusé.');
}
