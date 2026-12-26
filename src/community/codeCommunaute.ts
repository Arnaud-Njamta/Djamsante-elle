// Code de récupération du compte COMMUNAUTAIRE. Sans aucun lien avec la phrase de 12 mots, la base ou les clés de santé.
// Le code ne quitte jamais le téléphone : seules les valeurs de `deriver` sont envoyées.
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

export type Alea = (octets: number) => Uint8Array;

/** 32 signes sans I, L, O ni U, trop faciles à confondre. */
const SIGNES = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ALEATOIRES = 24;
const LONGUEUR = 25;
const COURT = 8;

const versSignes = (octets: Uint8Array): string => {
  let bits = '';
  for (const o of octets) bits += o.toString(2).padStart(8, '0');
  return (bits.match(/.{5}/g) ?? []).map((b) => SIGNES.charAt(parseInt(b, 2))).join('');
};

/** Caractère de contrôle : somme pondérée dans GF(32). Détecte toute faute isolée et toute inversion de voisins. */
function controle(corps: string): string {
  let s = 0;
  for (const c of corps) {
    s ^= SIGNES.indexOf(c);
    s <<= 1;
    if (s & 32) s ^= 0b100101;
  }
  return SIGNES.charAt(s);
}

const nettoyer = (saisie: string) => saisie.toUpperCase().replace(/[\s\-–—]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
const lisible = (s: string, longueur: number) => s.length === longueur && [...s].every((c) => SIGNES.includes(c));

/** 120 bits tirés au hasard, plus un caractère de contrôle. */
export function creerCode(alea: Alea): string {
  const corps = versSignes(alea((ALEATOIRES * 5) / 8));
  return corps + controle(corps);
}

/** Le code remis en forme, ou null s'il contient une faute. */
export function lireCode(saisie: string): string | null {
  const c = nettoyer(saisie);
  return lisible(c, LONGUEUR) && controle(c.slice(0, ALEATOIRES)) === c.charAt(ALEATOIRES) ? c : null;
}

export const afficherCode = (code: string): string => (code.match(/.{5}/g) ?? []).join('-');

/** Code court pour ajouter un téléphone : utilisable une fois, quelques minutes, avec l'accord de l'ancien. */
export const codeCourt = (alea: Alea): string => versSignes(alea((COURT * 5) / 8));
export function lireCodeCourt(saisie: string): string | null {
  const c = nettoyer(saisie);
  return lisible(c, COURT) ? c : null;
}

export type Derive = { identifiant: string; preuve: string; verificateur: string };

/** Le code est déjà du pur hasard : une dérivation lente n'ajouterait rien. */
export function deriver(code: string): Derive {
  const tirer = (usage: string, n: number) => hkdf(sha256, utf8ToBytes(code), undefined, utf8ToBytes(`djamsante-communaute/recuperation/${usage}/v1`), n);
  const preuve = tirer('preuve', 32);
  return { identifiant: bytesToHex(tirer('identifiant', 16)), preuve: bytesToHex(preuve), verificateur: bytesToHex(sha256(preuve)) };
}

/** Deux groupes différents parmi cinq, à retaper pour prouver que le code est noté. */
export function groupesAVerifier(alea: Alea): readonly [number, number] {
  const paires = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] as const;
  for (;;) {
    const paire = paires[(alea(1)[0] ?? 255) >> 4];
    if (paire) return paire;
  }
}

export function verifierGroupes(code: string, groupes: readonly [number, number], saisies: readonly string[]): boolean {
  return groupes.every((g, i) => nettoyer(saisies[i] ?? '') === code.slice(g * 5, g * 5 + 5));
}
