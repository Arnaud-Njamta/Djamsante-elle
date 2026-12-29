// Débit maximal par appareil et par adresse. En mémoire seulement, sous une forme brouillée ; un seul serveur.
import { createHmac, randomBytes } from 'node:crypto';

export class Debit {
  private readonly lignes = new Map<string, { reste: number; le: number }>();
  private readonly cle = randomBytes(32);
  private readonly reserve: number;
  private readonly parSeconde: number;
  private readonly heure: () => number;
  private readonly tailleMax: number;
  constructor(reserve: number, parSeconde: number, heure: () => number = Date.now, tailleMax = 10_000) {
    this.reserve = reserve;
    this.parSeconde = parSeconde;
    this.heure = heure;
    this.tailleMax = tailleMax;
  }
  get taille() {
    return this.lignes.size;
  }

  /** 0 si l'appel passe, sinon l'attente en secondes. */
  prendre(qui: string): number {
    const nom = createHmac('sha256', this.cle).update(qui).digest('base64');
    const t = this.heure();
    const l = this.lignes.get(nom) ?? { reste: this.reserve, le: t };
    l.reste = Math.min(this.reserve, l.reste + ((t - l.le) / 1000) * this.parSeconde);
    l.le = t;
    const passe = l.reste >= 1;
    if (passe) l.reste--;
    // La plus ancienne sort en premier quand la mémoire est pleine.
    this.lignes.delete(nom);
    this.lignes.set(nom, l);
    if (this.lignes.size > this.tailleMax) this.lignes.delete(this.lignes.keys().next().value!);
    return passe ? 0 : Math.ceil((1 - l.reste) / this.parSeconde);
  }
}
