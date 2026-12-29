// Salons de groupe : créés par l'équipe, texte et réactions seulement, sans message privé.
// Ils passent seuls en lecture seule dès qu'aucune modératrice n'est prévue ET active.
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { LIMITES, screenText } from '../../../src/community/moderation.ts';
import { Refus, type Moi } from '../comptes/comptes.ts';
import type { Acces } from '../droits/acces.ts';
import type { Sujet } from '../droits/droits.ts';
import { ecrire, LIRE, profilRequis, VISIBLE, vue, type Ligne } from './commun.ts';

const PAGE = 60;
const APERCU = 5;
/** Sans activité depuis ce délai, une modératrice prévue n'est plus considérée comme présente. */
export const PRESENCE_MINUTES = 15;

export type ReglageSalon = { categorie: string; titreFr: string; titreEn: string; descriptionFr: string; descriptionEn: string; visibilite: string; entree: string; ouvert: boolean };
type Salon = { id: string; categorie_id: string; titre_fr: string; titre_en: string; description_fr: string; description_en: string; visibilite: 'apercu' | 'description' | 'cache'; entree: 'libre' | 'fermee'; ouvert: boolean; membre: boolean; emoji: string; couleur: string };
type Couverture = { jusqua: Date | null; prochaines: { debut: Date; fin: Date }[] };

const LIRE_SALON = `SELECT s.*, g.emoji, g.couleur, EXISTS (SELECT 1 FROM communaute.salon_membre m WHERE m.salon_id = s.id AND m.compte_id = $1) AS membre
  FROM communaute.salon s JOIN communaute.categorie g ON g.id = s.categorie_id AND g.active`;

export class Salons {
  private readonly acces: Acces;
  constructor(acces: Acces) {
    this.acces = acces;
  }

  private async couverture(c: pg.PoolClient): Promise<Couverture> {
    const jusqua = (await c.query<{ fin: Date | null }>(
      `SELECT max(p.fin) AS fin FROM communaute.permanence p JOIN communaute.equipe e USING (compte_id)
        WHERE p.debut <= now() AND p.fin > now() AND e.vue_le > now() - make_interval(mins => $1)`,
      [PRESENCE_MINUTES],
    )).rows[0]!.fin;
    const prochaines = (await c.query<{ debut: Date; fin: Date }>('SELECT DISTINCT debut, fin FROM communaute.permanence WHERE fin > now() ORDER BY debut LIMIT 6')).rows;
    return { jusqua, prochaines };
  }

  private versSalon(s: Salon, k: Couverture, sujet: Sujet) {
    const raison = !s.ouvert ? 'salon_ferme' : sujet.genre === 'membre' && !s.membre ? 'pas_membre' : sujet.genre === 'membre' && !k.jusqua ? 'salon_lecture_seule' : null;
    return {
      id: s.id, categorie: s.categorie_id, emoji: s.emoji, couleur: s.couleur,
      titre: { fr: s.titre_fr, en: s.titre_en }, description: { fr: s.description_fr, en: s.description_en },
      visibilite: s.visibilite, entree: s.entree, ouvert: s.ouvert, membre: s.membre, ecriture: raison ?? 'ouverte',
    };
  }

  /** Un salon caché n'existe que pour ses membres et l'équipe. */
  private async salon(c: pg.PoolClient, moi: Moi, s: Sujet, id: string): Promise<Salon> {
    const x = (await c.query<Salon>(`${LIRE_SALON} WHERE s.id = $2`, [moi.compte, id])).rows[0];
    if (!x || (x.visibilite === 'cache' && !x.membre && s.genre !== 'equipe')) throw new Refus(404, 'introuvable');
    return x;
  }

  liste(secret: string) {
    return this.acces.agir(secret, 'lire_echanges', async (c, moi, s) => {
      const k = await this.couverture(c);
      const r = (await c.query<Salon>(`${LIRE_SALON} ORDER BY g.ordre, s.cree_le`, [moi.compte])).rows;
      return { moderation: k, salons: r.filter((x) => s.genre === 'equipe' || x.membre || x.visibilite !== 'cache').map((x) => this.versSalon(x, k, s)) };
    });
  }

  /** Relu toutes les quelques secondes par le téléphone : si rien n'a changé, la réponse tient en une ligne. */
  lire(secret: string, id: string, f: { avant?: number; revision?: string }) {
    return this.acces.agir(secret, 'lire_echanges', async (c, moi, s) => {
      const x = await this.salon(c, moi, s, id);
      const dedans = x.membre || s.genre === 'equipe';
      const k = await this.couverture(c);
      let lignes: Ligne[] = [];
      let suite = false;
      if (dedans || x.visibilite === 'apercu') {
        const max = dedans ? PAGE : APERCU;
        const v: unknown[] = [moi.compte, id, max + 1];
        const avant = dedans && f.avant ? `AND k.ordre < $${v.push(f.avant)}` : '';
        const r = (await c.query<Ligne>(`${LIRE} WHERE k.salon_id = $2 AND ${VISIBLE} ${avant} ORDER BY k.ordre DESC LIMIT $3`, v)).rows;
        suite = dedans && r.length > max;
        lignes = r.slice(0, max).reverse();
      }
      const cites = await this.citations(c, moi, lignes);
      const corps = {
        salon: this.versSalon(x, k, s), moderation: k, suite,
        messages: lignes.map((l) => ({ ...vue(l, moi), cite: (l.repond_a && cites.get(l.repond_a)) || null })),
      };
      const revision = createHash('sha256').update(JSON.stringify(corps)).digest('hex').slice(0, 16);
      return revision === f.revision ? { inchange: true as const, revision } : { inchange: false as const, revision, ...corps };
    });
  }

  /** L'extrait cité vient toujours de la version actuelle : une citation ne garde jamais un texte modifié ou supprimé. */
  private async citations(c: pg.PoolClient, moi: Moi, lignes: Ligne[]) {
    const ids = [...new Set(lignes.flatMap((l) => (l.repond_a ? [l.repond_a] : [])))];
    const r = ids.length ? (await c.query<Ligne>(`${LIRE} WHERE k.id = ANY($2) AND ${VISIBLE}`, [moi.compte, ids])).rows : [];
    return new Map(r.map((l) => [l.id, { id: l.id, auteur: vue(l, moi).auteur, extrait: (l.texte ?? '').slice(0, 90) }]));
  }

  entrer(secret: string, id: string): Promise<void> {
    return this.acces.agir(secret, 'publier', async (c, moi, s) => {
      await profilRequis(c, moi, s);
      const x = await this.salon(c, moi, s, id);
      if (s.genre === 'equipe' || x.membre) return;
      if (x.entree === 'fermee' || !x.ouvert) throw new Refus(403, 'entree_fermee');
      await c.query('INSERT INTO communaute.salon_membre (salon_id, compte_id) VALUES ($1, $2)', [id, moi.compte]);
    });
  }

  /** Quitter reste toujours possible. Ses messages restent, et se suppriment un par un ou avec le compte. */
  sortir(secret: string, id: string): Promise<void> {
    return this.acces.agir(secret, 'gerer_contenus', async (c, moi) => {
      await c.query('DELETE FROM communaute.salon_membre WHERE salon_id = $1 AND compte_id = $2', [id, moi.compte]);
    });
  }

  ecrire(secret: string, id: string, m: { texte: string; repondA: string | null }) {
    return this.acces.agir(secret, 'publier', async (c, moi, s) => {
      await profilRequis(c, moi, s);
      const x = await this.salon(c, moi, s, id);
      const { ecriture } = this.versSalon(x, await this.couverture(c), s);
      if (ecriture !== 'ouverte') throw new Refus(403, ecriture);
      if (m.repondA && !(await c.query(`${LIRE} WHERE k.id = $2 AND k.salon_id = $3 AND k.etat = 'visible' AND ${VISIBLE}`, [moi.compte, m.repondA, id])).rowCount) throw new Refus(404, 'introuvable');
      return ecrire(c, moi, { genre: 'message', texte: m.texte, max: LIMITES.reponse, salon: id, repondA: m.repondA });
    });
  }

  // Équipe ------------------------------------------------------------------------------------------

  private valeurs(r: ReglageSalon) {
    const v = [r.titreFr, r.titreEn, r.descriptionFr, r.descriptionEn].map((t) => t.normalize('NFC').replace(/\s+/g, ' ').trim());
    if (v.some((t, i) => t.length < 3 || t.length > (i < 2 ? 60 : 280))) throw new Refus(400, 'demande_invalide');
    const raison = v.map(screenText).find(Boolean);
    if (raison) throw new Refus(422, 'texte_refuse', { champ: 'salon', raison });
    return [r.categorie, ...v, r.visibilite, r.entree, r.ouvert];
  }
  private async categorieAdulte(c: pg.PoolClient, id: string) {
    if (!(await c.query("SELECT 1 FROM communaute.categorie g JOIN communaute.categorie_espace e ON e.categorie_id = g.id AND e.espace = 'adulte' WHERE g.id = $1 AND g.active", [id])).rowCount) throw new Refus(403, 'categorie_refusee');
  }
  creer(secret: string, r: ReglageSalon): Promise<{ id: string }> {
    return this.acces.agir(secret, 'gerer_salons', async (c) => {
      await this.categorieAdulte(c, r.categorie);
      return (await c.query<{ id: string }>('INSERT INTO communaute.salon (categorie_id, titre_fr, titre_en, description_fr, description_en, visibilite, entree, ouvert) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id', this.valeurs(r))).rows[0]!;
    });
  }
  regler(secret: string, id: string, r: ReglageSalon): Promise<void> {
    return this.acces.agir(secret, 'gerer_salons', async (c) => {
      await this.categorieAdulte(c, r.categorie);
      const fait = await c.query('UPDATE communaute.salon SET categorie_id = $1, titre_fr = $2, titre_en = $3, description_fr = $4, description_en = $5, visibilite = $6, entree = $7, ouvert = $8 WHERE id = $9', [...this.valeurs(r), id]);
      if (!fait.rowCount) throw new Refus(404, 'introuvable');
    });
  }
}
