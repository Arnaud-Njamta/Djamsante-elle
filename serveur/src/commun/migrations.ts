// Migrations de la base du SERVEUR seulement. La base de santé du téléphone n'est jamais concernée.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import { COMPTE_SERVEUR } from '../reglages.ts';

export const DOSSIER_SQL = join(import.meta.dirname, '..', '..', 'sql');
const VERROU = 2_024_001;

type Fichier = { nom: string; sql: string; empreinte: string };

async function lireFichiers(dossier: string): Promise<Fichier[]> {
  const noms = (await readdir(dossier)).sort();
  const numeros = new Set<string>();
  const fichiers: Fichier[] = [];
  for (const nom of noms) {
    if (!/^\d{3}_[a-z0-9_]+\.sql$/.test(nom)) throw new Error(`Nom de migration invalide : ${nom}`);
    const numero = nom.slice(0, 3);
    if (numeros.has(numero)) throw new Error(`Numéro de migration en double : ${numero}`);
    numeros.add(numero);
    // Mêmes empreintes sous Windows et Linux.
    const sql = (await readFile(join(dossier, nom), 'utf8')).replaceAll('\r\n', '\n');
    fichiers.push({ nom, sql, empreinte: createHash('sha256').update(sql).digest('hex') });
  }
  return fichiers;
}

/** Compte limité du serveur : aucun droit par défaut, les migrations les accordent table par table. */
async function assurerCompteServeur(c: pg.Client, motDePasse: string) {
  const existe = await c.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [COMPTE_SERVEUR]);
  await c.query(`${existe.rowCount ? 'ALTER' : 'CREATE'} ROLE ${COMPTE_SERVEUR} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD ${c.escapeLiteral(motDePasse)}`);
}

/** Applique les fichiers manquants, chacun entièrement ou pas du tout. Renvoie les noms appliqués. */
export async function migrer(url: string, motDePasseServeur: string, dossier: string): Promise<string[]> {
  const fichiers = await lireFichiers(dossier);
  const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5_000 });
  await c.connect();
  try {
    // Le verrou se libère à la fermeture de la connexion, même après une panne.
    await c.query('SELECT pg_advisory_lock($1)', [VERROU]);
    await assurerCompteServeur(c, motDePasseServeur);
    await c.query(`CREATE SCHEMA IF NOT EXISTS technique;
      CREATE TABLE IF NOT EXISTS technique.migration (nom text PRIMARY KEY, empreinte text NOT NULL, appliquee_le timestamptz NOT NULL DEFAULT now())`);
    const faites = new Map((await c.query<{ nom: string; empreinte: string }>('SELECT nom, empreinte FROM technique.migration')).rows.map((r) => [r.nom, r.empreinte]));

    for (const nom of faites.keys()) if (!fichiers.some((f) => f.nom === nom)) throw new Error(`Migration déjà appliquée mais absente du dossier : ${nom}`);
    const derniere = [...faites.keys()].sort().at(-1) ?? '';
    const aFaire = fichiers.filter((f) => !faites.has(f.nom));
    for (const f of fichiers) {
      const empreinte = faites.get(f.nom);
      if (empreinte !== undefined && empreinte !== f.empreinte) throw new Error(`Migration déjà appliquée puis modifiée : ${f.nom}. Crée un nouveau fichier.`);
      if (empreinte === undefined && f.nom < derniere) throw new Error(`Migration placée avant une migration déjà appliquée : ${f.nom}`);
    }

    for (const f of aFaire) {
      try {
        await c.query('BEGIN');
        await c.query(f.sql);
        await c.query('INSERT INTO technique.migration (nom, empreinte) VALUES ($1, $2)', [f.nom, f.empreinte]);
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw new Error(`Échec de ${f.nom} : rien de ce fichier n’a été appliqué. ${e instanceof Error ? e.message : ''}`, { cause: e });
      }
    }
    return aFaire.map((f) => f.nom);
  } finally {
    await c.end();
  }
}
