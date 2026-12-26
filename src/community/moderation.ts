// Règles de la communauté (M12, M13), appliquées sur le téléphone avant l'envoi
// et de nouveau par le serveur (le téléphone n'est jamais seul juge).
import { detecteDetresse } from './distress.ts';

export type Espace = 'ado' | 'adulte';
export type TypePublication = 'publication' | 'article';
export type Refus = 'numero' | 'lien' | 'contact' | 'insulte' | 'vente' | 'vide' | 'trop_long' | 'consentement';
/** `detresse` : le texte contient des mots de détresse. Repère imparfait, jamais une garantie (C1). */
export type Verdict = { statut: 'publie' | 'en_attente'; detresse?: true } | { statut: 'refuse'; raison: Refus };

export const AGE_MIN_COMMUNAUTE = 13;
export const LIMITES = { publication: 1000, article: 8000, titre: 120, reponse: 500, bio: 140 } as const;

/** Motifs de signalement proposés (F12.6). « danger » remonte en priorité haute. */
export const MOTIFS_SIGNALEMENT = ['danger', 'harcelement', 'donnees_perso', 'faux_conseil', 'vente', 'inapproprie', 'autre'] as const;
export type MotifSignalement = (typeof MOTIFS_SIGNALEMENT)[number];

/** Aucune messagerie privée en V1, et jamais pour les mineures (F12.4). */
export const MESSAGES_PRIVES = { ado: false, adulte: false } as const;

/** Espace attribué selon l'année de naissance ; pas d'accès sous 13 ans ni sans âge. */
export function espaceFor(birthYear: number | null | undefined, currentYear: number): Espace | null {
  if (!birthYear) return null;
  const age = currentYear - birthYear;
  if (age < AGE_MIN_COMMUNAUTE) return null;
  return age < 18 ? 'ado' : 'adulte';
}

const RULES: [Refus, RegExp][] = [
  ['numero', /(?:\+|00)?\d[\d\s.\-]{7,}\d/],
  ['lien', /(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|cm|net|org|fr|info|biz|xyz)\b/i],
  ['contact', /\b(?:whats?app|telegram|wa\.me|snap(?:chat)?|insta(?:gram)?|tiktok|inbox|en privé|dm moi|écris[- ]moi)\b|[\w.+-]+@[\w-]+\.\w+/i],
  ['vente', /\b(?:vend\w*|vente|achet\w*|prix|livr\w*|commande\w*)\b.{0,60}\b(?:médicament\w*|medicament\w*|pilule\w*|comprimé\w*|cytotec|misoprostol|tramadol|tisane\w*|produit\w*)\b/i],
  ['insulte', /\b(?:salope|pute|connasse|conne|idiote|imbécile|grosse vache|bitch|whore|slut)\b/i],
];

/** Filtre automatique : refuse numéros, liens, contacts privés, vente de produits, insultes. */
export function screenText(text: string): Refus | null {
  for (const [raison, re] of RULES) if (re.test(text)) return raison;
  return null;
}

/**
 * Décide du sort d'une publication :
 * espace 13-17 ans → toujours relue avant affichage ; article long → validé par un admin ;
 * publication d'adulte → immédiate si le filtre passe, sauf mots de détresse : retenue et prioritaire. Les admins publient directement.
 */
export function moderate({ espace, type, titre, texte, admin }: { espace: Espace; type: TypePublication; titre?: string; texte: string; admin?: boolean }): Verdict {
  const body = texte.trim();
  if (!body) return { statut: 'refuse', raison: 'vide' };
  if (body.length > LIMITES[type] || (titre?.length ?? 0) > LIMITES.titre) return { statut: 'refuse', raison: 'trop_long' };
  if (admin) return { statut: 'publie' };
  const r = screenText(`${titre ?? ''}\n${body}`);
  if (r) return { statut: 'refuse', raison: r };
  if (detecteDetresse(`${titre ?? ''}\n${body}`)) return { statut: 'en_attente', detresse: true };
  if (espace === 'ado' || type === 'article') return { statut: 'en_attente' };
  return { statut: 'publie' };
}

/** Ce qu'un profil montre aux autres. Mineures : pseudo et avatar seulement, jamais de nom ni de photo (F12.3). */
export function visibleIdentity(p: { espace: Espace; public: boolean; pseudo: string; nomReel?: string | null; photo?: string | null }, anonyme: boolean) {
  if (anonyme || !p.public) return { nom: null, photo: null, anonyme: true };
  if (p.espace === 'ado') return { nom: p.pseudo, photo: null, anonyme: false };
  return { nom: p.nomReel?.trim() || p.pseudo, photo: p.photo ?? null, anonyme: false };
}
