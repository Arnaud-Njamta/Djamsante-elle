// Nettoyage et filtre des textes. Les mêmes règles servent à la création et à la modification (décision Q12).
import { createHash } from 'node:crypto';
import { detecteDetresse } from '../../../src/community/distress.ts';
import { screenText } from '../../../src/community/moderation.ts';
import { Refus } from '../comptes/comptes.ts';

const COMPOSE = /(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})/gu;

/** Garde les retours à la ligne, retire les signes invisibles (ils servent à contourner le filtre). */
export function nettoyerTexte(texte: string, max: number): string {
  const t = texte
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(COMPOSE, '\uE000')
    .replace(/[^\n\P{Cc}]|\p{Cf}|\p{Cs}/gu, (x) => (x === '\t' ? ' ' : ''))
    .replace(/\uE000/g, '\u200D')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!t) throw new Refus(422, 'texte_refuse', { champ: 'texte', raison: 'vide' });
  if (t.length > max) throw new Refus(422, 'texte_refuse', { champ: 'texte', raison: 'trop_long' });
  return t;
}

/** Refuse numéro, lien, contact, vente et insulte. Renvoie vrai si le texte contient des mots de détresse. */
export function examiner(titre: string | null, texte: string): boolean {
  const tout = `${titre ?? ''}\n${texte}`;
  const raison = screenText(tout);
  if (raison) throw new Refus(422, 'texte_refuse', { champ: 'texte', raison });
  return detecteDetresse(tout);
}

export const empreinteVersion = (titre: string | null, texte: string) => createHash('sha256').update(JSON.stringify([titre, texte])).digest();

const SUITE = 6;
const suites = (t: string) => {
  const mots = t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(mots.slice(0, Math.max(0, mots.length - SUITE + 1)).map((_, i) => mots.slice(i, i + SUITE).join(' ')));
};
/** Vrai si `autre` recopie au moins six mots de suite que l'autrice vient de retirer. */
export function reprend(ancien: string, nouveau: string, autre: string): boolean {
  const restees = suites(nouveau);
  const retirees = [...suites(ancien)].filter((x) => !restees.has(x));
  if (!retirees.length) return false;
  const la = suites(autre);
  return retirees.some((x) => la.has(x));
}
