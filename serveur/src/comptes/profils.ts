// Profil, catégories, favoris, export et suppression. Chaque action passe par la table des droits.
import type pg from 'pg';
import { LIMITES, screenText } from '../../../src/community/moderation.ts';
import { exiger, type Acces } from '../droits/acces.ts';
import { droits, type Espace, type Sujet } from '../droits/droits.ts';
import { cacherToutesReprises } from '../echanges/contributions.ts';
import { Refus, type Moi } from './comptes.ts';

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

const espaceDe = (s: Sujet): Espace | null => (s.genre === 'equipe' ? 'adulte' : s.espace);

function filtrer(champ: string, texte: string | null, nomme: boolean) {
  if (texte === null) return;
  const raison = screenText(texte) ?? (nomme && EQUIPE.test(sansAccent(texte)) ? 'equipe' : null);
  if (raison) throw new Refus(422, 'texte_refuse', { champ, raison });
}

/** Même clé pour « Lune », « LUNE » et « Lùne » : un pseudonyme ne peut pas en imiter un autre aussi simplement. */
const clePseudonyme = (t: string) => sansAccent(t).replace(/[\s._-]+/g, '');

export class Profils {
  private readonly acces: Acces;
  constructor(acces: Acces) {
    this.acces = acces;
  }

  private async lireProfil(c: pg.PoolClient, moi: Moi): Promise<Profil | null> {
    return (await c.query<Profil>(LIRE_PROFIL, [moi.compte])).rows[0] ?? null;
  }

  moi(secret: string) {
    return this.acces.agir(secret, 'voir_compte', async (c, moi, m) => ({
      etat: m.code,
      statut: m.genre === 'membre' ? m.statut : 'actif',
      espace: m.genre === 'membre' ? m.espace : null,
      role: m.genre === 'equipe' ? m.role : null,
      suspension: await this.suspension(c, moi),
      charte: (await c.query<{ version: string }>('SELECT version FROM communaute.charte WHERE compte_id = $1', [moi.compte])).rows[0]?.version ?? null,
      droits: droits(m),
      profil: await this.lireProfil(c, moi),
      evenements: await this.acces.comptes.evenements(c, moi.compte, 'recents'),
    }));
  }

  private async suspension(c: pg.PoolClient, moi: Moi) {
    return (await c.query<{ motif: string; fin: Date }>('SELECT motif, fin FROM communaute.suspension WHERE compte_id = $1 AND levee_le IS NULL AND fin > now() ORDER BY fin DESC LIMIT 1', [moi.compte])).rows[0] ?? null;
  }

  accepterCharte(secret: string, version: string): Promise<void> {
    return this.acces.agir(secret, 'modifier_profil', async (c, moi) => {
      await c.query('INSERT INTO communaute.charte (compte_id, version) VALUES ($1, $2) ON CONFLICT (compte_id) DO UPDATE SET version = $2, acceptee_le = current_date', [moi.compte, version]);
    });
  }

  changer(secret: string, p: Profil): Promise<Profil> {
    return this.acces.agir(secret, 'modifier_profil', async (c, moi, m) => {
      const facultatif = (t: string | null, max: number) => (t?.trim() ? nettoyer(t, 1, max) : null);
      const pseudonyme = nettoyer(p.pseudonyme, 2, 24);
      const nomAffiche = facultatif(p.nomAffiche, 40);
      const bio = facultatif(p.bio, LIMITES.bio);
      if (nomAffiche) exiger(m, 'afficher_nom');
      filtrer('pseudonyme', pseudonyme, true);
      filtrer('nomAffiche', nomAffiche, true);
      filtrer('bio', bio, false);
      const cle = clePseudonyme(pseudonyme);
      const pris = await c.query('SELECT 1 FROM communaute.profil WHERE pseudonyme_cle = $1 AND compte_id <> $2', [cle, moi.compte]);
      if (pris.rowCount) throw new Refus(409, 'pseudonyme_pris');
      await c.query(
        `INSERT INTO communaute.profil (compte_id, public, pseudonyme, nom_affiche, avatar, couleur, bio, pseudonyme_cle) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (compte_id) DO UPDATE SET public = $2, pseudonyme = $3, nom_affiche = $4, avatar = $5, couleur = $6, bio = $7, pseudonyme_cle = $8`,
        [moi.compte, p.public, pseudonyme, nomAffiche, p.avatar, p.couleur, bio, cle],
      );
      return (await this.lireProfil(c, moi))!;
    });
  }

  retirer(secret: string): Promise<void> {
    return this.acces.agir(secret, 'retirer_profil', async (c, moi) => {
      await c.query('DELETE FROM communaute.profil WHERE compte_id = $1', [moi.compte]);
    });
  }

  categories(secret: string) {
    return this.acces.agir(secret, 'lire_categories', async (c, _moi, m) =>
      (await c.query(
        `SELECT c.id, c.emoji, c.couleur, c.pro,
                json_build_object('fr', c.titre_fr, 'en', c.titre_en) AS titre,
                json_build_object('fr', c.description_fr, 'en', c.description_en) AS description,
                coalesce((SELECT json_agg(json_build_object('id', s.id, 'titre', json_build_object('fr', s.titre_fr, 'en', s.titre_en)) ORDER BY s.ordre, s.id)
                            FROM communaute.sous_theme s WHERE s.categorie_id = c.id), '[]') AS "sousThemes"
           FROM communaute.categorie c JOIN communaute.categorie_espace e ON e.categorie_id = c.id AND e.espace = $1
          WHERE c.active ORDER BY c.ordre`,
        [espaceDe(m)],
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
    return this.acces.agir(secret, 'choisir_favoris', (c, moi, m) => this.lireFavoris(c, moi, espaceDe(m)));
  }

  choisirFavoris(secret: string, ids: string[]): Promise<string[]> {
    return this.acces.agir(secret, 'choisir_favoris', async (c, moi, m) => {
      await c.query('DELETE FROM communaute.favori WHERE compte_id = $1', [moi.compte]);
      const r = await c.query(
        `INSERT INTO communaute.favori (compte_id, categorie_id)
         SELECT $1, c.id FROM communaute.categorie c JOIN communaute.categorie_espace e ON e.categorie_id = c.id AND e.espace = $3 WHERE c.active AND c.id = ANY($2)`,
        [moi.compte, ids, espaceDe(m)],
      );
      if (r.rowCount !== ids.length) throw new Refus(403, 'categorie_refusee');
      return this.lireFavoris(c, moi, espaceDe(m));
    });
  }

  /** Copie lisible de tout ce que le serveur garde sur la personne. Les empreintes sont écartées : elles ne lui apprennent rien. */
  exporter(secret: string) {
    return this.acces.agir(secret, 'exporter', async (c, moi) => {
      const liste = async (q: string) => (await c.query(q, [moi.compte])).rows;
      const un = async (q: string) => (await c.query(q, [moi.compte])).rows[0] ?? null;
      return {
        format: 'djamsante-communaute/1',
        compte: await un("SELECT to_char(cree_le, 'YYYY-MM-DD') AS \"creeLe\", statut, fictif FROM communaute.compte WHERE id = $1"),
        acces: await un('SELECT espace, methode, expire_le AS "expireLe" FROM communaute.attestation_age WHERE compte_id = $1'),
        profil: await this.lireProfil(c, moi),
        favoris: (await c.query<{ id: string }>('SELECT categorie_id AS id FROM communaute.favori WHERE compte_id = $1 ORDER BY 1', [moi.compte])).rows.map((r) => r.id),
        telephones: (await c.query("SELECT appareil, origine, to_char(creee_le, 'YYYY-MM-DD') AS \"creeLe\", to_char(vue_le, 'YYYY-MM-DD') AS \"vueLe\" FROM communaute.session WHERE compte_id = $1 ORDER BY creee_le, id", [moi.compte])).rows,
        code: await un("SELECT confirme_le AS \"confirmeLe\", utilise_le AS \"utiliseLe\", consequences AS \"consequencesAcceptees\" FROM communaute.code_recuperation WHERE compte_id = $1 AND etat = 'actif'"),
        equipe: await un('SELECT role FROM communaute.equipe WHERE compte_id = $1'),
        charte: await un("SELECT version, to_char(acceptee_le, 'YYYY-MM-DD') AS \"accepteeLe\" FROM communaute.charte WHERE compte_id = $1"),
        contributions: await liste(
          `SELECT k.genre, k.categorie_id AS categorie, k.nature, s.titre_fr AS salon, k.anonyme, k.etat, k.creee_le AS "creeeLe",
                  (SELECT json_agg(json_build_object('numero', v.numero, 'titre', v.titre, 'texte', v.texte, 'le', v.le) ORDER BY v.numero) FROM communaute.version v WHERE v.contribution_id = k.id) AS versions
             FROM communaute.contribution k LEFT JOIN communaute.salon s ON s.id = k.salon_id WHERE k.auteur = $1 ORDER BY k.ordre`),
        reactions: await liste('SELECT type FROM communaute.reaction WHERE compte_id = $1 ORDER BY type'),
        signalements: await liste('SELECT motif, le, issue FROM communaute.signalement WHERE compte_id = $1 ORDER BY le'),
        blocages: await liste("SELECT nom, anonyme, to_char(le, 'YYYY-MM-DD') AS le FROM communaute.blocage WHERE compte_id = $1 ORDER BY le"),
        salons: await liste("SELECT s.titre_fr AS salon, to_char(m.depuis, 'YYYY-MM-DD') AS depuis FROM communaute.salon_membre m JOIN communaute.salon s ON s.id = m.salon_id WHERE m.compte_id = $1 ORDER BY 1"),
        decisions: await liste('SELECT d.action, d.motif, d.le, d.recours_texte AS recours, d.recours_issue AS "issueDuRecours" FROM communaute.decision d JOIN communaute.contribution k ON k.id = d.contribution_id WHERE k.auteur = $1 ORDER BY d.le'),
        suspensions: await liste('SELECT motif, debut, fin, levee_le AS "leveeLe" FROM communaute.suspension WHERE compte_id = $1 ORDER BY debut'),
        historique: await this.acces.comptes.evenements(c, moi.compte, 'tous'),
      };
    });
  }

  /** Immédiat et définitif : tout ce qui dépend du compte part avec lui. */
  supprimer(secret: string): Promise<void> {
    return this.acces.agir(secret, 'supprimer_compte', async (c, moi) => {
      await cacherToutesReprises(c, moi);
      const r = await c.query<{ fait: boolean }>('SELECT communaute.supprimer_compte(empreinte) AS fait FROM communaute.session WHERE id = $1', [moi.session]);
      if (!r.rows[0]?.fait) throw new Error('suppression_impossible');
    });
  }
}
