// Porte d'entrée de toutes les actions : connexion vérifiée, situation relue dans la base, puis table des droits.
import type pg from 'pg';
import { Refus, type Comptes, type Moi } from '../comptes/comptes.ts';
import { peut, type Action, type Espace, type Membre, type Role, type Sujet } from './droits.ts';

export function exiger(s: Sujet, action: Action) {
  const r = peut(s, action);
  if (r !== true) throw new Refus(r === 'code_a_confirmer' ? 409 : 403, r);
}

export class Acces {
  readonly comptes: Comptes;
  constructor(comptes: Comptes) {
    this.comptes = comptes;
  }

  /** Rien ne vient du téléphone : rôle, espace et suspension sont lus ici, à chaque demande. */
  async sujet(c: pg.PoolClient, moi: Moi): Promise<Sujet> {
    const code = await this.comptes.etat(c, moi.compte);
    const e = (await c.query<{ role: Role }>('SELECT role FROM communaute.equipe WHERE compte_id = $1', [moi.compte])).rows[0];
    if (e) {
      await c.query("UPDATE communaute.equipe SET vue_le = now() WHERE compte_id = $1 AND vue_le < now() - interval '20 seconds'", [moi.compte]);
      return { genre: 'equipe', code, role: e.role };
    }
    const r = (await c.query<{ statut: Membre['statut']; espace: Espace | null }>(
      `SELECT CASE WHEN EXISTS (SELECT 1 FROM communaute.suspension s WHERE s.compte_id = c.id AND s.levee_le IS NULL AND s.fin > now()) THEN 'suspendu' ELSE c.statut END AS statut, a.espace
         FROM communaute.compte c LEFT JOIN communaute.attestation_age a ON a.compte_id = c.id AND a.expire_le > now() WHERE c.id = $1`,
      [moi.compte],
    )).rows[0]!;
    return { genre: 'membre', code, ...r };
  }

  agir<T>(secret: string, action: Action, fn: (c: pg.PoolClient, moi: Moi, s: Sujet) => Promise<T>): Promise<T> {
    return this.comptes.avecSession(secret, async (c, moi) => {
      const s = await this.sujet(c, moi);
      exiger(s, action);
      return fn(c, moi, s);
    });
  }
}
