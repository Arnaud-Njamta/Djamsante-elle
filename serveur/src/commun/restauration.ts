// Après la restauration d'une sauvegarde : refaire disparaître ce qui avait été supprimé, corrigé ou retiré entre-temps.
import pg from 'pg';

export type LigneJournal = { objet: 'compte' | 'contribution' | 'modification' | 'retrait'; id: string; version: number | null };

async function avec<T>(url: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5_000 });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/** À copier souvent, ailleurs que dans la base. Ne contient que des identifiants tirés au hasard. */
export const lireJournal = (url: string): Promise<LigneJournal[]> =>
  avec(url, async (c) => (await c.query<LigneJournal>('SELECT objet, id, version FROM communaute.journal_suppression ORDER BY le, objet, id')).rows);

const valide = (l: LigneJournal) =>
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(l?.id) &&
  (l.objet === 'compte' || l.objet === 'contribution' ? l.version === null : (l.objet === 'modification' || l.objet === 'retrait') && Number.isInteger(l.version));

/** Avec le compte de migration, serveur arrêté. Tout est appliqué, ou rien. */
export async function rejouer(url: string, journal: LigneJournal[]): Promise<{ comptes: number; textes: number; aRelire: number }> {
  if (!Array.isArray(journal) || !journal.every(valide)) throw new Error('Ce fichier n’est pas un journal valide. Rien n’a été changé.');
  const ids = (o: LigneJournal['objet']) => journal.filter((l) => l.objet === o).map((l) => l.id);
  return avec(url, async (c) => {
    await c.query('BEGIN');
    try {
      const textes = (await c.query<{ n: number }>(
        'SELECT communaute.vider_contributions(ARRAY(SELECT id FROM communaute.contribution WHERE id = ANY($1) OR auteur = ANY($2))) AS n',
        [ids('contribution'), ids('compte')],
      )).rows[0]!.n;
      const comptes = (await c.query('DELETE FROM communaute.compte WHERE id = ANY($1)', [ids('compte')])).rowCount ?? 0;
      // La correction est perdue : l'ancien texte ne redevient pas public. Son autrice le retrouve et peut le corriger.
      const aRelire = (await c.query(
        `UPDATE communaute.contribution k SET etat = 'en_attente', attention = 'reprise'
           FROM jsonb_to_recordset($1::jsonb) AS j(objet text, id uuid, version int)
          WHERE k.id = j.id AND k.etat = 'visible' AND ((j.objet = 'modification' AND k.version < j.version) OR (j.objet = 'retrait' AND k.version <= j.version))`,
        [JSON.stringify(journal)],
      )).rowCount ?? 0;
      await c.query(
        `INSERT INTO communaute.journal_suppression (objet, id, version) SELECT * FROM jsonb_to_recordset($1::jsonb) AS j(objet text, id uuid, version int)
          ON CONFLICT (objet, id) DO NOTHING`,
        [JSON.stringify(journal)],
      );
      await c.query('COMMIT');
      return { comptes, textes, aRelire };
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      throw e;
    }
  });
}
