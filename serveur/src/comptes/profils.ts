// Profil, catégories, favoris, export et suppression. Chaque action passe par la table des droits.
import type pg from 'pg';
import { LIMITES, screenText } from '../../../src/community/moderation.ts';
import { droits, peut, type Action, type Espace, type Membre } from '../droits/droits.ts';
import { Refus, type Comptes, type Moi } from './comptes.ts';

export const AVATARS = ['🌸', '🌺', '🌻', '🌙', '⭐', '🦋', '🌿', '💜', '🌍', '🔥'];
export const COULEURS = ['#5034A3', '#08796F', '#B83A62', '#7055C6', '#785220'];

export type Profil = { public: boolean; pseudonyme: string; nomAffiche: string | null; avatar: string; couleur: string; bio: string | null };
const LIRE_PROFIL = 'SELECT public, pseudonyme, nom_affiche AS "nomAffiche", avatar, couleur, bio FROM communaute.profil WHERE compte_id = $1';

const EQUIPE = /djam\s*sante|\b(?:admin|administrat(?:eur|rice)|moderat(?:eur|rice)|moderator|equipe|team|support|officiel(?:le)?|official)\b/;
const sansAccent = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Espaces réduits ; caractères invisibles refusés, car ils servent à imiter un autre nom (sauf dans un emoji composé). */
function nettoyer(texte: string, min: number, max: number): string {
  if (texte.includes('\0')) throw new Refus(400, 'demande_invalide');
  const t = texte.normalize('NFC').replace(/\s+/g, ' ').trim();
  const visible = t.replace(/(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})/gu, '');
  if (t.length < min || t.length > max || /[\p{Cc}\p{Cf}\p{Cs}\p{Co}]/u.test(visible)) throw new Refus(400, 'demande_invalide');
  return t;
}

function filtrer(champ: string, texte: string | null, nomme: boolean) {
  if (texte === null) return;
  const raison = screenText(texte) ?? (nomme && EQUIPE.test(sansAccent(texte)) ? 'equipe' : null);
  if (raison) throw new Refus(422, 'texte_refuse', { champ, raison });
}

export class Profils {
  private readonly comptes: Comptes;
  constructor(comptes: Comptes) {
    this.comptes = comptes;
  }

  private async membre(c: pg.PoolClient, moi: Moi): Promise<Membre> {
    const r = (await c.query<{ statut: Membre['statut']; espace: Espace | null }>(
      'SELECT c.statut, a.espace FROM communaute.compte c LEFT JOIN communaute.attestation_age a ON a.compte_id = c.id AND a.expire_le > now() WHERE c.id = $1',
      [moi.compte],
    )).rows[0]!;
    return { genre: 'membre', code: await this.comptes.etat(c, moi.compte), ...r };
  }

  private exiger(m: Membre, action: Action) {
    const r = peut(m, action);
    if (r !== true) throw new Refus(r === 'code_a_confirmer' ? 409 : 403, r);
  }

  private agir<T>(secret: string, action: Action, fn: (c: pg.PoolClient, moi: Moi, m: Membre) => Promise<T>): Promise<T> {
    return this.comptes.avecSession(secret, async (c, moi) => {
      const m = await this.membre(c, moi);
      this.exiger(m, action);
      return fn(c, moi, m);
    });
  }

  private async lireProfil(c: pg.PoolClient, moi: Moi): Promise<Profil | null> {
    return (await c.query<Profil>(LIRE_PROFIL, [moi.compte])).rows[0] ?? null;
  }

  moi(secret: string) {
    return this.agir(secret, 'voir_compte', async (c, moi, m) => ({
      etat: m.code,
      statut: m.statut,
      espace: m.espace,
      droits: droits(m),
      profil: await this.lireProfil(c, moi),
      evenements: await this.comptes.evenements(c, moi.compte, 'recents'),
    }));
  }

  changer(secret: string, p: Profil): Promise<Profil> {
    return this.agir(secret, 'modifier_profil', async (c, moi, m) => {
      const facultatif = (t: string | null, max: number) => (t?.trim() ? nettoyer(t, 1, max) : null);
      const pseudonyme = nettoyer(p.pseudonyme, 2, 24);
      const nomAffiche = facultatif(p.nomAffiche, 40);
      const bio = facultatif(p.bio, LIMITES.bio);
      if (nomAffiche) this.exiger(m, 'afficher_nom');
      filtrer('pseudonyme', pseudonyme, true);
      filtrer('nomAffiche', nomAffiche, true);
      filtrer('bio', bio, false);
      await c.query(
        `INSERT INTO communaute.profil (compte_id, public, pseudonyme, nom_affiche, avatar, couleur, bio) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (compte_id) DO UPDATE SET public = $2, pseudonyme = $3, nom_affiche = $4, avatar = $5, couleur = $6, bio = $7`,
        [moi.compte, p.public, pseudonyme, nomAffiche, p.avatar, p.couleur, bio],
      );
      return (await this.lireProfil(c, moi))!;
    });
  }

  retirer(secret: string): Promise<void> {
    return this.agir(secret, 'retirer_profil', async (c, moi) => {
      await c.query('DELETE FROM communaute.profil WHERE compte_id = $1', [moi.compte]);
    });
  }

  categories(secret: string) {
    return this.agir(secret, 'lire_categories', async (c, _moi, m) =>
      (await c.query(
        `SELECT c.id, c.emoji, c.couleur, c.pro,
                json_build_object('fr', c.titre_fr, 'en', c.titre_en) AS titre,
                json_build_object('fr', c.description_fr, 'en', c.description_en) AS description,
                coalesce((SELECT json_agg(json_build_object('id', s.id, 'titre', json_build_object('fr', s.titre_fr, 'en', s.titre_en)) ORDER BY s.ordre, s.id)
                            FROM communaute.sous_theme s WHERE s.categorie_id = c.id), '[]') AS "sousThemes"
           FROM communaute.categorie c JOIN communaute.categorie_espace e ON e.categorie_id = c.id AND e.espace = $1
          WHERE c.active ORDER BY c.ordre`,
        [m.espace],
      )).rows);
  }

  /** Toujours limités à l'espace actuel : un ancien favori d'un autre espace ne réapparaît pas. */
  private async lireFavoris(c: pg.PoolClient, moi: Moi, espace: Espace | null): Promise<string[]> {
    return (await c.query<{ id: string }>(
      `SELECT c.id FROM communaute.favori f JOIN communaute.categorie c ON c.id = f.categorie_id AND c.active
         JOIN communaute.categorie_espace e ON e.categorie_id = c.id AND e.espace = $2 WHERE f.compte_id = $1 ORDER BY c.ordre`,
      [moi.compte, espace],
    )).rows.map((r) => r.id);
  }

  favoris(secret: string) {
    return this.agir(secret, 'choisir_favoris', (c, moi, m) => this.lireFavoris(c, moi, m.espace));
  }

  choisirFavoris(secret: string, ids: string[]): Promise<string[]> {
    return this.agir(secret, 'choisir_favoris', async (c, moi, m) => {
      await c.query('DELETE FROM communaute.favori WHERE compte_id = $1', [moi.compte]);
      const r = await c.query(
        `INSERT INTO communaute.favori (compte_id, categorie_id)
         SELECT $1, c.id FROM communaute.categorie c JOIN communaute.categorie_espace e ON e.categorie_id = c.id AND e.espace = $3 WHERE c.active AND c.id = ANY($2)`,
        [moi.compte, ids, m.espace],
      );
      if (r.rowCount !== ids.length) throw new Refus(403, 'categorie_refusee');
      return this.lireFavoris(c, moi, m.espace);
    });
  }

  /** Copie lisible de tout ce que le serveur garde sur la personne. Les empreintes sont écartées : elles ne lui apprennent rien. */
  exporter(secret: string) {
    return this.agir(secret, 'exporter', async (c, moi) => {
      const un = async (q: string) => (await c.query(q, [moi.compte])).rows[0] ?? null;
      return {
        format: 'djamsante-communaute/1',
        compte: await un("SELECT to_char(cree_le, 'YYYY-MM-DD') AS \"creeLe\", statut, fictif FROM communaute.compte WHERE id = $1"),
        acces: await un('SELECT espace, methode, expire_le AS "expireLe" FROM communaute.attestation_age WHERE compte_id = $1'),
        profil: await this.lireProfil(c, moi),
        favoris: (await c.query<{ id: string }>('SELECT categorie_id AS id FROM communaute.favori WHERE compte_id = $1 ORDER BY 1', [moi.compte])).rows.map((r) => r.id),
        telephones: (await c.query("SELECT appareil, origine, to_char(creee_le, 'YYYY-MM-DD') AS \"creeLe\", to_char(vue_le, 'YYYY-MM-DD') AS \"vueLe\" FROM communaute.session WHERE compte_id = $1 ORDER BY creee_le, id", [moi.compte])).rows,
        code: await un("SELECT confirme_le AS \"confirmeLe\", utilise_le AS \"utiliseLe\", consequences AS \"consequencesAcceptees\" FROM communaute.code_recuperation WHERE compte_id = $1 AND etat = 'actif'"),
        historique: await this.comptes.evenements(c, moi.compte, 'tous'),
      };
    });
  }

  /** Immédiat et définitif : tout ce qui dépend du compte part avec lui. */
  supprimer(secret: string): Promise<void> {
    return this.agir(secret, 'supprimer_compte', async (c, moi) => {
      const r = await c.query<{ fait: boolean }>('SELECT communaute.supprimer_compte(empreinte) AS fait FROM communaute.session WHERE id = $1', [moi.session]);
      if (!r.rows[0]?.fait) throw new Error('suppression_impossible');
    });
  }
}
