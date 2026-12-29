// Pièces communes aux publications, aux salons et à la modération.
import type pg from 'pg';
import { Refus, type Moi } from '../comptes/comptes.ts';
import type { Sujet } from '../droits/droits.ts';
import { chercheurDeReprises, empreinteVersion, examiner, nettoyerTexte } from './textes.ts';

export type Genre = 'publication' | 'reponse' | 'message';
export type Etat = 'visible' | 'en_attente' | 'retiree' | 'supprimee';
export type Reaction = 'soutien' | 'merci' | 'moi_aussi';
export type Auteur = { nom: string | null; avatar: string; couleur: string; role: 'membre' | 'equipe'; anonyme: boolean };

export type Ligne = {
  id: string; ordre: string; genre: Genre; auteur: string | null; etat: Etat; version: number; anonyme: boolean; date: Date;
  categorie_id: string | null; sous_theme_id: string | null; nature: string | null; salon_id: string | null; fil: string | null; repond_a: string | null; attention: string | null;
  titre: string | null; texte: string | null;
  p_public: boolean | null; pseudonyme: string | null; nom_affiche: string | null; avatar: string | null; couleur: string | null; equipe: boolean;
  mes_reactions: Reaction[]; recues: Reaction[]; a_reponses: boolean;
};

/** Toute lecture d'une contribution passe par cette requête. $1 est toujours la personne qui regarde. */
export const LIRE = `
  SELECT k.id, k.ordre, k.genre, k.auteur, k.etat, k.version, k.anonyme, k.creee_le AS date, k.categorie_id, k.sous_theme_id, k.nature, k.salon_id, k.fil, k.repond_a, k.attention,
         v.titre, v.texte, p.public AS p_public, p.pseudonyme, p.nom_affiche, p.avatar, p.couleur, e.compte_id IS NOT NULL AS equipe,
         ARRAY(SELECT r.type FROM communaute.reaction r WHERE r.contribution_id = k.id AND r.compte_id = $1 ORDER BY 1) AS mes_reactions,
         ARRAY(SELECT DISTINCT r.type FROM communaute.reaction r WHERE r.contribution_id = k.id AND k.auteur = $1 AND r.compte_id <> $1 ORDER BY 1) AS recues,
         EXISTS (SELECT 1 FROM communaute.contribution x WHERE x.fil = k.id AND x.etat = 'visible') AS a_reponses
    FROM communaute.contribution k
    LEFT JOIN communaute.version v ON v.contribution_id = k.id AND v.numero = k.version
    LEFT JOIN communaute.profil p ON p.compte_id = k.auteur
    LEFT JOIN communaute.equipe e ON e.compte_id = k.auteur`;

/** Ce que voit une personne : le visible, plus ses propres textes en attente ou retirés, sans les personnes qu'elle a bloquées. */
export const VISIBLE = `(k.etat = 'visible' OR (k.auteur = $1 AND k.etat <> 'supprimee'))
  AND NOT EXISTS (SELECT 1 FROM communaute.blocage b WHERE b.compte_id = $1 AND b.cible = k.auteur
                   AND b.anonyme = (k.genre <> 'message' AND (k.anonyme OR NOT coalesce(p.public, false))))`;

const ANONYME: Auteur = { nom: null, avatar: '🌙', couleur: '#6B6580', role: 'membre', anonyme: true };
/** Dans un salon, le pseudonyme est toujours visible (annoncé avant d'entrer). Ailleurs, l'anonymat est respecté. */
export function auteurPublic(l: Ligne): Auteur {
  if (l.equipe) return { nom: null, avatar: '💜', couleur: '#5034A3', role: 'equipe', anonyme: false };
  if (!l.pseudonyme || !l.avatar || !l.couleur) return ANONYME;
  if (l.genre !== 'message' && (l.anonyme || !l.p_public)) return ANONYME;
  return { nom: (l.p_public && l.nom_affiche) || l.pseudonyme, avatar: l.avatar, couleur: l.couleur, role: 'membre', anonyme: false };
}

export function vue(l: Ligne, moi: Moi) {
  const mienne = l.auteur === moi.compte;
  return {
    id: l.id,
    ordre: Number(l.ordre),
    auteur: l.etat === 'supprimee' ? null : auteurPublic(l),
    titre: l.titre,
    texte: l.texte,
    date: l.date,
    version: l.version,
    modifiee: l.version > 1,
    mienne,
    etat: l.etat,
    mesReactions: l.mes_reactions,
    ...(mienne ? { reactionsRecues: l.recues } : {}),
  };
}
export type Vue = ReturnType<typeof vue>;

export async function profilRequis(c: pg.PoolClient, moi: Moi, s: Sujet) {
  if (s.genre === 'equipe') return;
  if (!(await c.query('SELECT 1 FROM communaute.profil WHERE compte_id = $1', [moi.compte])).rowCount) throw new Refus(409, 'profil_requis');
  if (!(await c.query('SELECT 1 FROM communaute.charte WHERE compte_id = $1', [moi.compte])).rowCount) throw new Refus(409, 'charte_requise');
}

/** Frein contre l'envoi en masse : 5 publications par jour, 30 réponses et messages par dix minutes. */
export async function freiner(c: pg.PoolClient, moi: Moi, genre: Genre) {
  const [ou, max] = genre === 'publication' ? ["genre = 'publication' AND creee_le > now() - interval '1 day'", 5] : ["genre <> 'publication' AND creee_le > now() - interval '10 minutes'", 30];
  const n = (await c.query<{ n: number }>(`SELECT count(*)::int AS n FROM communaute.contribution WHERE auteur = $1 AND ${ou}`, [moi.compte])).rows[0]!.n;
  if (n >= max) throw new Refus(429, 'trop_vite');
}

export type Nouvelle = { genre: Genre; titre?: string | null; texte: string; max: number; categorie?: string; sousTheme?: string | null; nature?: string; salon?: string; fil?: string; repondA?: string | null; versionVue?: number; anonyme?: boolean };

/** Un texte avec des mots de détresse est retenu et placé en tête de la file. Les autres paraissent tout de suite. */
export async function ecrire(c: pg.PoolClient, moi: Moi, n: Nouvelle): Promise<{ id: string; etat: Etat; detresse: boolean }> {
  await freiner(c, moi, n.genre);
  const titre = n.titre?.trim() ? nettoyerTexte(n.titre, 120).replace(/\n/g, ' ') : null;
  const texte = nettoyerTexte(n.texte, n.max);
  const detresse = examiner(titre, texte);
  const etat: Etat = detresse ? 'en_attente' : 'visible';
  const id = (await c.query<{ id: string }>(
    `INSERT INTO communaute.contribution (genre, auteur, categorie_id, sous_theme_id, nature, salon_id, fil, repond_a, version_vue, anonyme, etat, attention)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [n.genre, moi.compte, n.categorie ?? null, n.sousTheme ?? null, n.nature ?? null, n.salon ?? null, n.fil ?? null, n.repondA ?? null, n.versionVue ?? null, n.anonyme ?? false, etat, detresse ? 'detresse' : null],
  )).rows[0]!.id;
  await c.query('INSERT INTO communaute.version (contribution_id, numero, titre, texte, empreinte) VALUES ($1, 1, $2, $3, $4)', [id, titre, texte, empreinteVersion(titre, texte)]);
  return { id, etat, detresse };
}

/**
 * Un texte retiré par son autrice ne doit pas survivre dans la réponse d'une autre personne.
 * Si une réponse en recopie un passage, elle est cachée et relue par une modératrice ; les autres restent en place.
 */
export async function cacherReprises(c: pg.PoolClient, moi: Moi, l: { id: string; genre: Genre; fil: string | null; salon_id: string | null; ordre: string; titre: string | null; texte: string | null }, nouveau: string) {
  const VERSIONS = `(SELECT json_agg(json_build_object('texte', concat_ws(E'\\n', v.titre, v.texte), 'le', v.le) ORDER BY v.numero) FROM communaute.version v WHERE v.contribution_id = k.id) AS versions`;
  type Brute = { id: string; versions: { texte: string; le: string }[] };
  const dater = (b: Brute) => b.versions.map((v) => ({ texte: v.texte, le: new Date(v.le) }));
  const moiMeme = (await c.query<Brute>(`SELECT k.id, ${VERSIONS} FROM communaute.contribution k WHERE k.id = $1`, [l.id])).rows[0]!;
  const reprend = chercheurDeReprises(`${l.titre ?? ''}\n${l.texte ?? ''}`, nouveau, dater(moiMeme));
  const autres = (await c.query<Brute>(
    `SELECT k.id, ${VERSIONS} FROM communaute.contribution k
      WHERE k.etat = 'visible' AND k.auteur <> $1 AND k.id <> $2 AND CASE WHEN $3::uuid IS NULL THEN $4 IN (k.fil, k.id) ELSE k.salon_id = $3 END`,
    [moi.compte, l.id, l.salon_id, l.fil ?? l.id],
  )).rows;
  const ids = autres.filter((a) => reprend(dater(a))).map((a) => a.id);
  if (ids.length) await c.query("UPDATE communaute.contribution SET etat = 'en_attente', attention = 'reprise' WHERE id = ANY($1)", [ids]);
}
