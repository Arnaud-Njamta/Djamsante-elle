// Échanges entre adultes : ce que le téléphone demande au serveur. Aucune donnée de santé ne passe ici.
// Les règles (droits, filtre, présence de la modération) sont décidées par le serveur, jamais par le téléphone.
import type { MotifSignalement } from './moderation.ts';

export type Bilingue = { fr: string; en: string };
export type Reaction = 'soutien' | 'merci' | 'moi_aussi';
export const REACTIONS: readonly Reaction[] = ['soutien', 'merci', 'moi_aussi'];
export type Nature = 'temoignage' | 'question' | 'astuce';
export const NATURES: readonly Nature[] = ['temoignage', 'question', 'astuce'];
export type Etat = 'visible' | 'en_attente' | 'retiree' | 'supprimee';
export type AuteurEnLigne = { nom: string | null; avatar: string; couleur: string; role: 'membre' | 'equipe'; anonyme: boolean };

export type Texte = {
  id: string; ordre: number; auteur: AuteurEnLigne | null; titre: string | null; texte: string | null; date: string; version: number;
  modifiee: boolean; mienne: boolean; etat: Etat; mesReactions: Reaction[]; reactionsRecues?: Reaction[];
};
export type PublicationEnLigne = Texte & { categorie: string; sousTheme: string | null; nature: Nature; aReponses: boolean };
export type ReponseEnLigne = Texte & { repondA: string | null };
export type MessageSalon = Texte & { cite: { id: string; auteur: AuteurEnLigne | null; extrait: string } | null };
export type Ecriture = 'ouverte' | 'salon_ferme' | 'pas_membre' | 'salon_lecture_seule';
export type Salon = {
  id: string; categorie: string; emoji: string; couleur: string; titre: Bilingue; description: Bilingue;
  visibilite: 'apercu' | 'description' | 'cache'; entree: 'libre' | 'fermee'; ouvert: boolean; membre: boolean; ecriture: Ecriture;
};
/** `jusqua` : heure de fin de la présence en cours, ou rien si aucune modératrice n'est là. */
export type Presence = { jusqua: string | null; prochaines: { debut: string; fin: string }[] };
export type VueSalon = { inchange: true; revision: string } | { inchange: false; revision: string; salon: Salon; moderation: Presence; suite: boolean; messages: MessageSalon[] };
export type Envoye = { id: string; etat: Etat; detresse: boolean };
export type Modifie = { version: number; etat: Etat; detresse: boolean };
export type MonTexte = Texte & {
  genre: 'publication' | 'reponse' | 'message'; categorie: string | null; sousTheme: string | null; nature: Nature | null; fil: string | null;
  salon: { id: string; titre: string } | null; versions: { numero: number; titre: string | null; texte: string; date: string }[];
  decision: { id: string; motif: MotifSignalement; recours: boolean; issue: 'maintenir' | 'retablir' | null } | null;
};
export type MonSignalement = { id: string; motif: MotifSignalement; date: string; issue: 'retiree' | 'laissee' | null };
export type Blocage = { id: string; nom: string | null; le: string };
export type ReglageSalon = { categorie: string; titreFr: string; titreEn: string; descriptionFr: string; descriptionEn: string; visibilite: Salon['visibilite']; entree: Salon['entree']; ouvert: boolean };
export type ARelire = {
  id: string; genre: 'publication' | 'reponse' | 'message'; date: string; version: number; etat: Etat; attention: 'detresse' | 'signalements' | 'reprise' | null; prioritaire: boolean;
  auteur: AuteurEnLigne; titre: string | null; texte: string; categorie: string | null; salon: string | null; contexte: string | null; versionSignalee: string | null; motifs: MotifSignalement[];
};
export type RecoursEnLigne = { id: string; motif: MotifSignalement; recours: string; date: string; aUneAutre: boolean; version: number; auteur: AuteurEnLigne; titre: string | null; texte: string };
export type Permanence = { id: string; debut: string; fin: string; mienne: boolean };
export type SuspensionEnLigne = { id: string; motif: MotifSignalement; debut: string; fin: string };

/** Ce qu'il faut à un écran de discussion. La démonstration sans serveur offre exactement la même chose. */
export type Discussions = {
  salons(): Promise<{ moderation: Presence; salons: Salon[] }>;
  salon(id: string, f?: { avant?: number; revision?: string }): Promise<VueSalon>;
  entrer(id: string): Promise<void>;
  sortir(id: string): Promise<void>;
  ecrire(id: string, texte: string, repondA: string | null): Promise<Envoye>;
  modifier(id: string, titre: string | null, texte: string, version: number): Promise<Modifie>;
  supprimer(id: string): Promise<void>;
  reagir(id: string, types: Reaction[]): Promise<Reaction[]>;
  signaler(id: string, motif: MotifSignalement): Promise<void>;
  bloquer(id: string): Promise<void>;
};

export type Appel = <T>(methode: 'GET' | 'POST' | 'PUT' | 'DELETE', chemin: string, corps?: object) => Promise<T>;

const question = (f: Record<string, string | number | undefined>) => {
  const s = Object.entries(f).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  return s ? `?${s}` : '';
};

export class Echanges implements Discussions {
  private readonly appel: Appel;
  constructor(appel: Appel) {
    this.appel = appel;
  }

  // Publications
  fil(f: { categorie?: string; avant?: number; q?: string; favoris?: boolean } = {}) {
    return this.appel<{ publications: PublicationEnLigne[]; suite: boolean }>('GET', `/v1/publications${question({ categorie: f.categorie, avant: f.avant, q: f.q?.trim(), favoris: f.favoris ? 1 : undefined })}`);
  }
  publication(id: string) {
    return this.appel<{ publication: PublicationEnLigne; reponses: ReponseEnLigne[] }>('GET', `/v1/publications/${id}`);
  }
  publier(p: { categorie: string; sousTheme: string | null; nature: Nature; titre: string | null; texte: string; anonyme: boolean }) {
    return this.appel<Envoye>('POST', '/v1/publications', { categorie: p.categorie, sousTheme: p.sousTheme, nature: p.nature, titre: p.titre, texte: p.texte, anonyme: p.anonyme });
  }
  repondre(id: string, texte: string, anonyme: boolean, repondA: string | null) {
    return this.appel<Envoye>('POST', `/v1/publications/${id}/reponses`, { texte, anonyme, repondA });
  }

  // Sur un texte
  reagir(id: string, types: Reaction[]) {
    return this.appel<Reaction[]>('PUT', `/v1/contributions/${id}/reactions`, { types });
  }
  signaler(id: string, motif: MotifSignalement) {
    return this.appel<void>('POST', `/v1/contributions/${id}/signaler`, { motif });
  }
  bloquer(id: string) {
    return this.appel<void>('POST', `/v1/contributions/${id}/bloquer`);
  }

  // Ses textes et ses protections
  miens() {
    return this.appel<MonTexte[]>('GET', '/v1/moi/contributions');
  }
  modifier(id: string, titre: string | null, texte: string, version: number) {
    return this.appel<Modifie>('PUT', `/v1/moi/contributions/${id}`, { titre, texte, version });
  }
  supprimer(id: string) {
    return this.appel<void>('DELETE', `/v1/moi/contributions/${id}`);
  }
  recourir(id: string, texte: string) {
    return this.appel<void>('POST', `/v1/moi/contributions/${id}/recours`, { texte });
  }
  mesSignalements() {
    return this.appel<MonSignalement[]>('GET', '/v1/moi/signalements');
  }
  blocages() {
    return this.appel<Blocage[]>('GET', '/v1/moi/blocages');
  }
  debloquer(id: string) {
    return this.appel<void>('DELETE', `/v1/moi/blocages/${id}`);
  }
  accepterCharte() {
    return this.appel<void>('PUT', '/v1/moi/charte', { version: 'v1' });
  }

  // Salons
  salons() {
    return this.appel<{ moderation: Presence; salons: Salon[] }>('GET', '/v1/salons');
  }
  salon(id: string, f: { avant?: number; revision?: string } = {}) {
    return this.appel<VueSalon>('GET', `/v1/salons/${id}${question(f)}`);
  }
  entrer(id: string) {
    return this.appel<void>('POST', `/v1/salons/${id}/entrer`);
  }
  sortir(id: string) {
    return this.appel<void>('POST', `/v1/salons/${id}/sortir`);
  }
  ecrire(id: string, texte: string, repondA: string | null) {
    return this.appel<Envoye>('POST', `/v1/salons/${id}/messages`, { texte, repondA });
  }

  // Équipe
  creerSalon(r: ReglageSalon) {
    return this.appel<{ id: string }>('POST', '/v1/equipe/salons', r);
  }
  reglerSalon(id: string, r: ReglageSalon) {
    return this.appel<void>('PUT', `/v1/equipe/salons/${id}`, r);
  }
  aRelire() {
    return this.appel<ARelire[]>('GET', '/v1/equipe/file');
  }
  decider(id: string, version: number, action: 'laisser' | 'retirer', motif: MotifSignalement | null) {
    return this.appel<void>('POST', `/v1/equipe/contributions/${id}/decision`, { version, action, motif });
  }
  suspendre(id: string, jours: 1 | 7 | 30, motif: MotifSignalement) {
    return this.appel<void>('POST', `/v1/equipe/contributions/${id}/suspendre`, { jours, motif });
  }
  suspensions() {
    return this.appel<SuspensionEnLigne[]>('GET', '/v1/equipe/suspensions');
  }
  lever(id: string) {
    return this.appel<void>('DELETE', `/v1/equipe/suspensions/${id}`);
  }
  recours() {
    return this.appel<RecoursEnLigne[]>('GET', '/v1/equipe/recours');
  }
  juger(id: string, version: number, issue: 'maintenir' | 'retablir') {
    return this.appel<void>('POST', `/v1/equipe/recours/${id}`, { version, issue });
  }
  permanences() {
    return this.appel<Permanence[]>('GET', '/v1/equipe/permanences');
  }
  prevoir(debut: Date, fin: Date) {
    return this.appel<{ id: string }>('POST', '/v1/equipe/permanences', { debut: debut.toISOString(), fin: fin.toISOString() });
  }
  arreter(id: string) {
    return this.appel<void>('DELETE', `/v1/equipe/permanences/${id}`);
  }
}

/** Coche ou décoche une réaction. */
export const basculer = (types: readonly Reaction[], r: Reaction): Reaction[] => (types.includes(r) ? types.filter((x) => x !== r) : [...types, r]);
