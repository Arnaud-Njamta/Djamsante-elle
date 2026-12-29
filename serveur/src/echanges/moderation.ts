// Travail de l'équipe : file à relire, décisions, recours, présence et suspensions.
// L'équipe agit sur un TEXTE. Elle ne voit ni compte, ni adresse, et « Anonyme » reste anonyme pour elle aussi.
import type pg from 'pg';
import type { MotifSignalement } from '../../../src/community/moderation.ts';
import { Refus, type Moi } from '../comptes/comptes.ts';
import type { Acces } from '../droits/acces.ts';
import { auteurPublic, LIRE, type Ligne } from './commun.ts';

const introuvable = () => new Refus(404, 'introuvable');
type Signale = { motif: MotifSignalement; version: number };
type LigneFile = Ligne & { signalements: Signale[] | null; signalee: string | null; contexte: string | null; salon: string | null; priorite: boolean };

export class Moderation {
  private readonly acces: Acces;
  constructor(acces: Acces) {
    this.acces = acces;
  }

  /** Détresse et danger d'abord, puis du plus ancien au plus récent : personne n'est oublié. */
  file(secret: string) {
    return this.acces.agir(secret, 'moderer', async (c, moi) => {
      const r = (await c.query<LigneFile>(
        `SELECT q.*, s.titre_fr AS salon,
                (SELECT json_agg(json_build_object('motif', x.motif, 'version', x.version) ORDER BY x.le) FROM communaute.signalement x WHERE x.contribution_id = q.id AND x.issue IS NULL) AS signalements,
                (SELECT v.texte FROM communaute.signalement x JOIN communaute.version v ON v.contribution_id = x.contribution_id AND v.numero = x.version
                  WHERE x.contribution_id = q.id AND x.issue IS NULL AND x.version < q.version ORDER BY x.le DESC LIMIT 1) AS signalee,
                (SELECT v.texte FROM communaute.contribution k2 JOIN communaute.version v ON v.contribution_id = k2.id AND v.numero = k2.version WHERE k2.id = coalesce(q.repond_a, q.fil)) AS contexte,
                (q.attention = 'detresse' OR EXISTS (SELECT 1 FROM communaute.signalement x WHERE x.contribution_id = q.id AND x.issue IS NULL AND x.motif IN ('danger', 'harcelement', 'donnees_perso'))) AS priorite
           FROM (${LIRE} WHERE k.etat <> 'supprimee' AND (k.attention IS NOT NULL OR k.etat = 'en_attente')) q LEFT JOIN communaute.salon s ON s.id = q.salon_id
          ORDER BY priorite DESC, q.ordre LIMIT 100`,
        [moi.compte],
      )).rows;
      return r.map((l) => ({
        id: l.id, genre: l.genre, date: l.date, version: l.version, etat: l.etat, attention: l.attention, prioritaire: l.priorite, auteur: auteurPublic(l),
        titre: l.titre, texte: l.texte, categorie: l.categorie_id, salon: l.salon, contexte: l.contexte?.slice(0, 280) ?? null, versionSignalee: l.signalee,
        motifs: [...new Set((l.signalements ?? []).map((x) => x.motif))],
      }));
    });
  }

  private async relire(c: pg.PoolClient, moi: Moi, id: string, version?: number): Promise<Ligne> {
    await c.query('SELECT 1 FROM communaute.contribution WHERE id = $1 FOR UPDATE', [id]);
    const l = (await c.query<Ligne>(`${LIRE} WHERE k.id = $2 AND k.etat <> 'supprimee'`, [moi.compte, id])).rows[0];
    if (!l) throw introuvable();
    // On ne juge jamais un texte que l'on n'a pas lu.
    if (version !== undefined && l.version !== version) throw new Refus(409, 'version_changee');
    if (l.auteur === moi.compte) throw new Refus(409, 'son_propre_texte');
    return l;
  }

  decider(secret: string, id: string, d: { version: number; action: 'laisser' | 'retirer'; motif: MotifSignalement | null }): Promise<void> {
    return this.acces.agir(secret, 'moderer', async (c, moi) => {
      const l = await this.relire(c, moi, id, d.version);
      if (d.action === 'retirer' && !d.motif) throw new Refus(400, 'demande_invalide');
      // Un texte déjà retiré ne revient que par le recours, donc par une autre personne.
      if (l.etat === 'retiree') throw new Refus(409, 'deja_decide');
      await c.query('INSERT INTO communaute.decision (contribution_id, version, par, action, motif) VALUES ($1, $2, $3, $4, $5)', [id, d.version, moi.compte, d.action, d.action === 'retirer' ? d.motif : null]);
      await c.query('UPDATE communaute.contribution SET etat = $2, attention = NULL WHERE id = $1', [id, d.action === 'retirer' ? 'retiree' : 'visible']);
      await c.query('UPDATE communaute.signalement SET issue = $2 WHERE contribution_id = $1 AND issue IS NULL', [id, d.action === 'retirer' ? 'retiree' : 'laissee']);
    });
  }

  recours(secret: string) {
    return this.acces.agir(secret, 'moderer', async (c, moi) => {
      const r = (await c.query<Ligne & { d_id: string; d_motif: string; d_texte: string; d_le: Date; mien: boolean }>(
        `SELECT q.*, d.id AS d_id, d.motif AS d_motif, d.recours_texte AS d_texte, d.recours_le AS d_le, coalesce(d.par = $1, false) AS mien
           FROM communaute.decision d JOIN (${LIRE}) q ON q.id = d.contribution_id WHERE d.recours_le IS NOT NULL AND d.recours_issue IS NULL ORDER BY d.recours_le LIMIT 100`,
        [moi.compte],
      )).rows;
      // `aUneAutre` : décision prise par la personne connectée, donc à juger par quelqu'un d'autre.
      return r.map((l) => ({ id: l.d_id, motif: l.d_motif, recours: l.d_texte, date: l.d_le, aUneAutre: l.mien, version: l.version, auteur: auteurPublic(l), titre: l.titre, texte: l.texte }));
    });
  }

  juger(secret: string, decision: string, version: number, issue: 'maintenir' | 'retablir'): Promise<void> {
    return this.acces.agir(secret, 'moderer', async (c, moi) => {
      const d = (await c.query<{ contribution_id: string; par: string | null }>('SELECT contribution_id, par FROM communaute.decision WHERE id = $1 AND recours_le IS NOT NULL AND recours_issue IS NULL FOR UPDATE', [decision])).rows[0];
      if (!d) throw introuvable();
      if (d.par === moi.compte) throw new Refus(403, 'recours_independant');
      await this.relire(c, moi, d.contribution_id, version);
      await c.query('UPDATE communaute.decision SET recours_par = $2, recours_issue = $3 WHERE id = $1', [decision, moi.compte, issue]);
      if (issue === 'retablir') await c.query("UPDATE communaute.contribution SET etat = 'visible', attention = NULL WHERE id = $1 AND etat = 'retiree'", [d.contribution_id]);
    });
  }

  // Présence ----------------------------------------------------------------------------------------

  permanences(secret: string) {
    return this.acces.agir(secret, 'moderer', async (c, moi) =>
      (await c.query('SELECT id, debut, fin, compte_id = $1 AS mienne FROM communaute.permanence WHERE fin > now() ORDER BY debut', [moi.compte])).rows);
  }
  prevoir(secret: string, debut: string, fin: string): Promise<{ id: string }> {
    return this.acces.agir(secret, 'moderer', async (c, moi) => {
      const [d, f] = [Date.parse(debut), Date.parse(fin)];
      if (!(d < f) || f - d > 8 * 3_600_000 || f <= Date.now() || d > Date.now() + 60 * 86_400_000) throw new Refus(400, 'demande_invalide');
      return (await c.query<{ id: string }>('INSERT INTO communaute.permanence (compte_id, debut, fin) VALUES ($1, $2, $3) RETURNING id', [moi.compte, new Date(d), new Date(f)])).rows[0]!;
    });
  }
  arreter(secret: string, id: string): Promise<void> {
    return this.acces.agir(secret, 'moderer', async (c, moi) => {
      if (!(await c.query('DELETE FROM communaute.permanence WHERE id = $1 AND compte_id = $2', [id, moi.compte])).rowCount) throw introuvable();
    });
  }

  // Suspensions : 30 jours au plus, et toujours levables ----------------------------------------------

  suspendre(secret: string, id: string, s: { jours: number; motif: MotifSignalement }): Promise<void> {
    return this.acces.agir(secret, 'suspendre', async (c, moi) => {
      const l = await this.relire(c, moi, id);
      if (l.equipe) throw new Refus(403, 'refus');
      await c.query('INSERT INTO communaute.suspension (compte_id, par, motif, fin) VALUES ($1, $2, $3, now() + make_interval(days => $4))', [l.auteur, moi.compte, s.motif, s.jours]);
    });
  }
  suspensions(secret: string) {
    return this.acces.agir(secret, 'suspendre', async (c) =>
      (await c.query('SELECT s.id, s.motif, s.debut, s.fin FROM communaute.suspension s WHERE s.levee_le IS NULL AND s.fin > now() ORDER BY s.debut DESC')).rows);
  }
  lever(secret: string, id: string): Promise<void> {
    return this.acces.agir(secret, 'suspendre', async (c) => {
      if (!(await c.query('UPDATE communaute.suspension SET levee_le = now() WHERE id = $1 AND levee_le IS NULL', [id])).rowCount) throw introuvable();
    });
  }
}
