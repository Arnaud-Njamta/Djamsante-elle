// Publications et réponses, puis tout ce qu'une personne peut faire sur SES textes.
import type pg from 'pg';
import { LIMITES, type MotifSignalement } from '../../../src/community/moderation.ts';
import { Refus, type Moi } from '../comptes/comptes.ts';
import type { Acces } from '../droits/acces.ts';
import { cacherReprises, ecrire, LIRE, profilRequis, VISIBLE, vue, type Ligne, type Reaction } from './commun.ts';
import { empreinteVersion, examiner, nettoyerTexte } from './textes.ts';

const PAGE = 20;
/** Signalements de personnes différentes qui cachent un texte en attendant une relecture humaine. */
export const SEUIL = 3;
const introuvable = () => new Refus(404, 'introuvable');

export type Publication = { categorie: string; sousTheme: string | null; nature: string; titre: string | null; texte: string; anonyme: boolean };

export class Contributions {
  private readonly acces: Acces;
  constructor(acces: Acces) {
    this.acces = acces;
  }

  private versPublication = (l: Ligne, moi: Moi) => ({ ...vue(l, moi), categorie: l.categorie_id, sousTheme: l.sous_theme_id, nature: l.nature, aReponses: l.a_reponses });

  /** Du plus récent au plus ancien : aucun classement par popularité. */
  fil(secret: string, f: { categorie?: string; avant?: number; q?: string; favoris?: boolean }) {
    return this.acces.agir(secret, 'lire_echanges', async (c, moi) => {
      const v: unknown[] = [moi.compte, PAGE + 1];
      const ou = ["k.genre = 'publication'", VISIBLE, 'EXISTS (SELECT 1 FROM communaute.categorie g WHERE g.id = k.categorie_id AND g.active)'];
      const ajouter = (sql: (n: string) => string, x: unknown) => ou.push(sql(`$${v.push(x)}`));
      if (f.categorie) ajouter((n) => `k.categorie_id = ${n}`, f.categorie);
      if (f.avant) ajouter((n) => `k.ordre < ${n}`, f.avant);
      if (f.favoris) ou.push('k.categorie_id IN (SELECT categorie_id FROM communaute.favori WHERE compte_id = $1)');
      const sans = (x: string) => `translate(lower(${x}), 'àâäéèêëîïôöùûüç''’', 'aaaeeeeiioouuuc  ')`;
      for (const mot of (f.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 5)) ajouter((n) => `position(${sans(`${n}::text`)} IN ${sans("concat_ws(' ', v.titre, v.texte)")}) > 0`, mot);
      const r = (await c.query<Ligne>(`${LIRE} WHERE ${ou.join(' AND ')} ORDER BY k.ordre DESC LIMIT $2`, v)).rows;
      return { publications: r.slice(0, PAGE).map((l) => this.versPublication(l, moi)), suite: r.length > PAGE };
    });
  }

  publication(secret: string, id: string) {
    return this.acces.agir(secret, 'lire_echanges', async (c, moi) => {
      const l = (await c.query<Ligne>(`${LIRE} WHERE k.id = $2 AND k.genre = 'publication' AND (k.etat = 'supprimee' OR (${VISIBLE}))`, [moi.compte, id])).rows[0];
      if (!l) throw introuvable();
      const reponses = (await c.query<Ligne>(`${LIRE} WHERE k.fil = $2 AND (k.etat = 'supprimee' OR (${VISIBLE})) ORDER BY k.ordre LIMIT 300`, [moi.compte, id])).rows;
      const la = new Set(reponses.map((r) => r.id));
      // Une réponse à un texte devenu invisible reste lisible, simplement sans son repère.
      return { publication: this.versPublication(l, moi), reponses: reponses.map((r) => ({ ...vue(r, moi), repondA: r.repond_a && la.has(r.repond_a) ? r.repond_a : null })) };
    });
  }

  publier(secret: string, p: Publication) {
    return this.acces.agir(secret, 'publier', async (c, moi, s) => {
      await profilRequis(c, moi, s);
      const cat = await c.query("SELECT 1 FROM communaute.categorie g JOIN communaute.categorie_espace e ON e.categorie_id = g.id AND e.espace = 'adulte' WHERE g.id = $1 AND g.active", [p.categorie]);
      const theme = p.sousTheme === null || (await c.query('SELECT 1 FROM communaute.sous_theme WHERE id = $1 AND categorie_id = $2', [p.sousTheme, p.categorie])).rowCount;
      if (!cat.rowCount || !theme) throw new Refus(403, 'categorie_refusee');
      return ecrire(c, moi, { ...p, genre: 'publication', max: LIMITES.publication, anonyme: s.genre === 'membre' && p.anonyme });
    });
  }

  repondre(secret: string, id: string, r: { texte: string; anonyme: boolean; repondA: string | null }) {
    return this.acces.agir(secret, 'publier', async (c, moi, s) => {
      await profilRequis(c, moi, s);
      const l = (await c.query<Ligne>(`${LIRE} WHERE k.id = $2 AND k.genre = 'publication' AND k.etat = 'visible' AND ${VISIBLE}`, [moi.compte, id])).rows[0];
      if (!l) throw introuvable();
      let parent: string | null = null;
      if (r.repondA) {
        const x = (await c.query<Ligne>(`${LIRE} WHERE k.id = $2 AND k.fil = $3 AND k.etat = 'visible' AND ${VISIBLE}`, [moi.compte, r.repondA, id])).rows[0];
        if (!x) throw introuvable();
        parent = x.repond_a ?? x.id; // un seul niveau d'imbrication : lisible sur un petit écran
      }
      return ecrire(c, moi, { genre: 'reponse', texte: r.texte, max: LIMITES.reponse, fil: id, repondA: parent, versionVue: l.version, anonyme: s.genre === 'membre' && r.anonyme });
    });
  }

  private async cible(c: pg.PoolClient, moi: Moi, id: string): Promise<Ligne> {
    const l = (await c.query<Ligne>(`${LIRE} WHERE k.id = $2 AND k.etat = 'visible' AND ${VISIBLE}`, [moi.compte, id])).rows[0];
    if (!l) throw introuvable();
    if (l.salon_id) {
      const la = await c.query('SELECT 1 FROM communaute.salon_membre WHERE salon_id = $1 AND compte_id = $2 UNION SELECT 1 FROM communaute.equipe WHERE compte_id = $2', [l.salon_id, moi.compte]);
      if (!la.rowCount) throw introuvable();
    }
    return l;
  }

  /** Aucun total n'est jamais calculé ni envoyé. */
  reagir(secret: string, id: string, types: Reaction[]): Promise<Reaction[]> {
    return this.acces.agir(secret, 'publier', async (c, moi) => {
      const l = await this.cible(c, moi, id);
      if (l.auteur === moi.compte) throw new Refus(409, 'son_propre_texte');
      await c.query('DELETE FROM communaute.reaction WHERE contribution_id = $1 AND compte_id = $2', [id, moi.compte]);
      await c.query('INSERT INTO communaute.reaction (contribution_id, compte_id, type) SELECT $1, $2, unnest($3::text[])', [id, moi.compte, types]);
      return [...types].sort();
    });
  }

  signaler(secret: string, id: string, motif: MotifSignalement): Promise<void> {
    return this.acces.agir(secret, 'signaler', async (c, moi) => {
      const l = await this.cible(c, moi, id);
      if (l.auteur === moi.compte) throw new Refus(409, 'son_propre_texte');
      await c.query('INSERT INTO communaute.signalement (contribution_id, version, compte_id, motif) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [id, l.version, moi.compte, motif]);
      // Une version déjà relue et gardée ne peut plus être cachée par des signalements groupés.
      const relue = await c.query("SELECT 1 FROM communaute.decision WHERE contribution_id = $1 AND version = $2 AND action = 'laisser'", [id, l.version]);
      const n = (await c.query<{ n: number }>('SELECT count(*)::int AS n FROM communaute.signalement WHERE contribution_id = $1 AND version = $2 AND issue IS NULL', [id, l.version])).rows[0]!.n;
      const cacher = n >= SEUIL && !relue.rowCount && !l.equipe;
      await c.query("UPDATE communaute.contribution SET attention = coalesce(attention, 'signalements'), etat = CASE WHEN $2 THEN 'en_attente' ELSE etat END WHERE id = $1", [id, cacher]);
    });
  }

  mesSignalements(secret: string) {
    return this.acces.agir(secret, 'gerer_contenus', async (c, moi) =>
      (await c.query('SELECT id, motif, le AS date, issue FROM communaute.signalement WHERE compte_id = $1 ORDER BY le DESC LIMIT 100', [moi.compte])).rows);
  }

  bloquer(secret: string, id: string): Promise<void> {
    return this.acces.agir(secret, 'signaler', async (c, moi) => {
      const l = await this.cible(c, moi, id);
      if (l.auteur === moi.compte) throw new Refus(409, 'son_propre_texte');
      if (l.equipe) throw new Refus(403, 'refus');
      const anonyme = l.genre !== 'message' && (l.anonyme || !l.p_public);
      await c.query('INSERT INTO communaute.blocage (compte_id, cible, anonyme, nom) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [moi.compte, l.auteur, anonyme, anonyme ? null : l.pseudonyme]);
    });
  }
  blocages(secret: string) {
    return this.acces.agir(secret, 'gerer_contenus', async (c, moi) =>
      (await c.query("SELECT id, nom, to_char(le, 'YYYY-MM-DD') AS le FROM communaute.blocage WHERE compte_id = $1 ORDER BY le DESC, id", [moi.compte])).rows);
  }
  debloquer(secret: string, id: string): Promise<void> {
    return this.acces.agir(secret, 'gerer_contenus', async (c, moi) => {
      if (!(await c.query('DELETE FROM communaute.blocage WHERE id = $1 AND compte_id = $2', [id, moi.compte])).rowCount) throw introuvable();
    });
  }

  // Ses propres textes ------------------------------------------------------------------------------

  miennes(secret: string) {
    return this.acces.agir(secret, 'gerer_contenus', async (c, moi) => {
      const r = (await c.query<Ligne & { salon: string | null; decision: object | null; versions: object[] }>(
        `SELECT q.*, s.titre_fr AS salon,
                (SELECT json_build_object('id', d.id, 'motif', d.motif, 'recours', d.recours_le IS NOT NULL, 'issue', d.recours_issue)
                   FROM communaute.decision d WHERE d.contribution_id = q.id AND d.action = 'retirer' ORDER BY d.le DESC LIMIT 1) AS decision,
                (SELECT json_agg(json_build_object('numero', v.numero, 'titre', v.titre, 'texte', v.texte, 'date', v.le) ORDER BY v.numero DESC) FROM communaute.version v WHERE v.contribution_id = q.id) AS versions
           FROM (${LIRE} WHERE k.auteur = $1 ORDER BY k.ordre DESC LIMIT 200) q LEFT JOIN communaute.salon s ON s.id = q.salon_id ORDER BY q.ordre DESC`,
        [moi.compte],
      )).rows;
      return r.map((l) => ({
        ...vue(l, moi), genre: l.genre, categorie: l.categorie_id, sousTheme: l.sous_theme_id, nature: l.nature, fil: l.fil, salon: l.salon_id ? { id: l.salon_id, titre: l.salon } : null, versions: l.versions,
        // Une décision ne se montre que tant que le texte est retiré.
        decision: l.etat === 'retiree' ? l.decision : null,
      }));
    });
  }

  private async mienne(c: pg.PoolClient, moi: Moi, id: string): Promise<Ligne> {
    await c.query('SELECT 1 FROM communaute.contribution WHERE id = $1 FOR UPDATE', [id]);
    const l = (await c.query<Ligne>(`${LIRE} WHERE k.id = $2 AND k.auteur = $1`, [moi.compte, id])).rows[0];
    if (!l) throw introuvable();
    return l;
  }

  /**
   * Libre à tout moment, sans relecture préalable, même quand le salon est en lecture seule.
   * Q12 : le même filtre qu'à l'envoi s'applique ; un refus laisse l'ancienne version en place.
   * Des mots de détresse ne bloquent pas la modification : ils préviennent la modération en priorité.
   */
  modifier(secret: string, id: string, m: { titre: string | null; texte: string; version: number }) {
    return this.acces.agir(secret, 'publier', async (c, moi) => {
      const l = await this.mienne(c, moi, id);
      if (l.version !== m.version) throw new Refus(409, 'version_changee');
      const titre = l.genre === 'publication' && m.titre?.trim() ? nettoyerTexte(m.titre, 120).replace(/\n/g, ' ') : null;
      const texte = nettoyerTexte(m.texte, LIMITES[l.genre === 'publication' ? 'publication' : 'reponse']);
      if (titre === l.titre && texte === l.texte) return { version: l.version, etat: l.etat, detresse: false };
      const detresse = examiner(titre, texte);
      await c.query('INSERT INTO communaute.version (contribution_id, numero, titre, texte, empreinte) VALUES ($1, $2, $3, $4, $5)', [id, l.version + 1, titre, texte, empreinteVersion(titre, texte)]);
      await c.query("UPDATE communaute.contribution SET version = version + 1, attention = CASE WHEN $2 THEN 'detresse' ELSE attention END WHERE id = $1", [id, detresse]);
      await cacherReprises(c, moi, l, `${titre ?? ''}\n${texte}`);
      return { version: l.version + 1, etat: l.etat, detresse };
    });
  }

  /** Immédiat, définitif et toujours possible, même suspendue ou sans modération. */
  supprimer(secret: string, id: string): Promise<void> {
    return this.acces.agir(secret, 'gerer_contenus', async (c, moi) => {
      const l = await this.mienne(c, moi, id);
      await cacherReprises(c, moi, l, '');
      await c.query('SELECT communaute.effacer_contributions(empreinte, $2) FROM communaute.session WHERE id = $1', [moi.session, id]);
    });
  }

  /** Un seul recours par décision, examiné par une autre personne de l'équipe. */
  recourir(secret: string, id: string, texte: string): Promise<void> {
    return this.acces.agir(secret, 'gerer_contenus', async (c, moi) => {
      const l = await this.mienne(c, moi, id);
      const d = (await c.query<{ id: string; recours_le: Date | null }>("SELECT id, recours_le FROM communaute.decision WHERE contribution_id = $1 AND action = 'retirer' ORDER BY le DESC LIMIT 1", [id])).rows[0];
      if (l.etat !== 'retiree' || !d) throw introuvable();
      if (d.recours_le) throw new Refus(409, 'recours_deja_fait');
      await c.query('UPDATE communaute.decision SET recours_texte = $2, recours_le = now() WHERE id = $1', [d.id, nettoyerTexte(texte, 500)]);
    });
  }
}

/** Avant la suppression d'un compte entier : mêmes règles que pour chaque texte supprimé. */
export async function cacherToutesReprises(c: pg.PoolClient, moi: Moi): Promise<void> {
  const r = (await c.query<Ligne>(`${LIRE} WHERE k.auteur = $1`, [moi.compte])).rows;
  for (const l of r) await cacherReprises(c, moi, l, '');
}
