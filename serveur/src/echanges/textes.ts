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
export type VersionDatee = { texte: string; le: Date };
const premieres = (versions: VersionDatee[]) => {
  const m = new Map<string, number>();
  for (const v of versions) for (const x of suites(v.texte)) m.set(x, Math.min(m.get(x) ?? Infinity, v.le.getTime()));
  return m;
};
/**
 * Dit si le texte actuel d'une autre personne recopie au moins six mots de suite que l'autrice vient de retirer.
 * Seule compte une copie écrite APRÈS l'original : sinon, recopier quelqu'un puis s'effacer suffirait à cacher son texte.
 */
export function chercheurDeReprises(ancien: string, nouveau: string, miennes: VersionDatee[]): (autre: VersionDatee[]) => boolean {
  const restees = suites(nouveau);
  const originales = premieres(miennes);
  const retirees = [...suites(ancien)].filter((x) => !restees.has(x));
  return (autre) => {
    const actuel = autre.at(-1);
    if (!retirees.length || !actuel) return false;
    const la = suites(actuel.texte);
    const communes = retirees.filter((x) => la.has(x));
    if (!communes.length) return false;
    const siennes = premieres(autre);
    return communes.some((x) => originales.get(x)! < siennes.get(x)!);
  };
}
