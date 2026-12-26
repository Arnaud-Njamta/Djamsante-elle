// Frein aux essais répétés. Ne bloque jamais un compte : un tiers pourrait sinon enfermer sa propriétaire dehors.
// Gardé en mémoire seulement : aucune adresse IP n'est écrite. Un seul serveur ; à revoir s'il y en a plusieurs.
import { createHmac, randomBytes } from 'node:crypto';
import { isIPv6 } from 'node:net';

const LIBRES = 5;
const MINUTE = 60_000;
const ATTENTE_MAX = 60 * MINUTE;
const OUBLI = 24 * 60 * MINUTE;
const TAILLE_MAX = 10_000;

export type Usage = 'invitation' | 'code' | 'appairage';
type Ligne = { echecs: number; bloqueJusqua: number; dernier: number };

/** Une personne reçoit souvent tout un réseau IPv6 (/64) : il compte pour une seule adresse. */
function reseau(ip: string): string {
  const v4 = ip.replace(/^::ffff:(?=\d+\.)/i, '');
  if (!isIPv6(v4)) return v4;
  const [debut = '', fin] = (v4.split('%')[0] ?? '').split('::');
  const gauche = debut ? debut.split(':') : [];
  const droite = fin ? fin.split(':') : [];
  const zeros = fin === undefined ? 0 : Math.max(0, 8 - gauche.length - droite.length);
  return [...gauche, ...Array<string>(zeros).fill('0'), ...droite].slice(0, 4).map((x) => parseInt(x, 16)).join(':');
}

export class Limites {
  readonly lignes = new Map<string, Ligne>();
  private readonly cle = randomBytes(32);
  private readonly heure: () => number;
  constructor(heure: () => number = Date.now) {
    this.heure = heure;
  }

  private nom(usage: Usage, ip: string) {
    return createHmac('sha256', this.cle).update(`${usage}|${reseau(ip)}`).digest('base64');
  }

  /** Compte l'essai AVANT de le vérifier. Renvoie 0 s'il est permis, sinon l'attente en secondes. */
  essayer(usage: Usage, ip: string): number {
    const t = this.heure();
    const nom = this.nom(usage, ip);
    let l = this.lignes.get(nom);
    if (l && t - l.dernier >= OUBLI) l = undefined;
    if (l && l.bloqueJusqua > t) return Math.ceil((l.bloqueJusqua - t) / 1000);
    l ??= { echecs: 0, bloqueJusqua: 0, dernier: t };
    l.echecs++;
    l.dernier = t;
    if (l.echecs >= LIBRES) l.bloqueJusqua = t + Math.min(MINUTE * 2 ** (l.echecs - LIBRES), ATTENTE_MAX);
    // La plus ancienne sort en premier quand la mémoire est pleine.
    this.lignes.delete(nom);
    this.lignes.set(nom, l);
    if (this.lignes.size > TAILLE_MAX) this.lignes.delete(this.lignes.keys().next().value!);
    return 0;
  }

  /** L'essai était bon : il n'est plus compté, mais les échecs précédents restent. */
  reussi(usage: Usage, ip: string): void {
    const nom = this.nom(usage, ip);
    const l = this.lignes.get(nom);
    if (!l) return;
    l.echecs--;
    if (l.echecs < LIBRES) l.bloqueJusqua = 0;
    if (l.echecs <= 0) this.lignes.delete(nom);
  }
}
