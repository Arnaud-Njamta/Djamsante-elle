// Partie téléphone du compte communautaire (fonctionnement : serveur/COMPTES.md).
// Les écrans sont dans src/app/compte et src/ui/EspaceEnLigne.tsx.
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { afficherCode, codeCourt, creerCode, deriver, groupesAVerifier, lireCode, lireCodeCourt, verifierGroupes, type Alea } from './codeCommunaute.ts';
import { VERSION_CONSEQUENCES } from './compteTextes.ts';

/** Aussi dans SECRET_KEYS, pour que « effacer ce téléphone » les supprime : un test l'exige. */
export const CLES_COMPTE = { active: 'dsf.communaute.session.v1', attente: 'dsf.communaute.attente.v1' } as const;

export type Coffre = { get(cle: string): Promise<string | null>; set(cle: string, valeur: string): Promise<void>; delete(cle: string): Promise<void> };
export type Envoi = { methode: 'GET' | 'POST' | 'PUT' | 'DELETE'; chemin: string; corps?: object; secret?: string };
export type Reponse = { statut: number; corps: unknown; attendre: number };
export type Envoyer = (d: Envoi) => Promise<Reponse>;
export type EtatCompte = 'code_a_confirmer' | 'actif';
export type CodeAPresenter = { code: string; groupes: readonly [number, number] };
export type VueAjout = { etat: 'attente' } | { etat: 'demande'; controle: string; appareil: string };
export type Telephone = { id: string; appareil: string; origine: string; vueLe: string; actuelle: boolean };

export type ProfilEnLigne = { public: boolean; pseudonyme: string; nomAffiche: string | null; avatar: string; couleur: string; bio: string | null };
type Bilingue = { fr: string; en: string };
export type Categorie = { id: string; emoji: string; couleur: string; pro: boolean; titre: Bilingue; description: Bilingue; sousThemes: { id: string; titre: Bilingue }[] };
type Evenement = { type: string; le: string };
/** `droits` : true, ou la raison du refus. Sert à l'affichage ; le serveur vérifie de toute façon. */
export type MonCompte = { etat: EtatCompte; statut: 'actif' | 'suspendu'; espace: 'adulte' | 'ado' | null; droits: Record<string, true | string>; profil: ProfilEnLigne | null; role: 'moderatrice' | 'responsable' | null; suspension: { motif: string; fin: string } | null; charte: string | null; evenements: Evenement[] };
/** `ferme` : ce téléphone n'est plus relié (compte récupéré ailleurs, connexion fermée ou compte supprimé). */
export type Ouverture = { etat: 'aucun' } | { etat: 'ferme' } | { etat: 'ouvert'; compte: MonCompte };
export type ExportCommunaute = { format: string; compte: object; acces: object | null; profil: ProfilEnLigne | null; favoris: string[]; telephones: object[]; code: object | null; historique: Evenement[] };

export class ErreurCompte extends Error {
  readonly motif: string;
  /** Secondes à attendre après trop d'essais. */
  readonly attendre: number;
  /** Texte refusé : quel champ, et pourquoi. */
  readonly champ?: string;
  readonly raison?: string;
  constructor(motif: string, attendre = 0, details: { champ?: string; raison?: string } = {}) {
    super(motif);
    this.champ = details.champ;
    this.raison = details.raison;
    this.motif = motif;
    this.attendre = attendre;
  }
}

export class CompteTelephone {
  private readonly d: { coffre: Coffre; alea: Alea; envoyer: Envoyer; appareil: 'telephone' | 'tablette' };
  /** Code affiché, pas encore confirmé. En mémoire seulement : après un redémarrage, on en crée un autre. */
  private enCours: { code: string; groupes: readonly [number, number] } | null = null;

  constructor(deps: CompteTelephone['d']) {
    this.d = deps;
  }

  private async appeler<T>(d: Envoi): Promise<T> {
    const r = await this.d.envoyer(d).catch(() => {
      throw new ErreurCompte('hors_ligne');
    });
    if (r.statut >= 200 && r.statut < 300) return r.corps as T;
    const refus = (r.corps ?? {}) as { erreur?: string; champ?: string; raison?: string };
    throw new ErreurCompte(refus.erreur ?? 'interne', r.attendre, refus);
  }

  /** Demande signée par la connexion de ce téléphone. Sert aussi aux échanges (echanges.ts). */
  async connecte<T>(methode: Envoi['methode'], chemin: string, corps?: object): Promise<T> {
    const secret = await this.d.coffre.get(CLES_COMPTE.active);
    if (!secret) throw new ErreurCompte('aucune_connexion');
    return this.appeler<T>({ methode, chemin, secret, ...(corps ? { corps } : {}) });
  }

  /** Rangé avant l'envoi, et repris après une coupure : le serveur reconnaît alors la même demande. */
  private async secretEnAttente(): Promise<string> {
    const deja = await this.d.coffre.get(CLES_COMPTE.attente);
    if (deja) return deja;
    const secret = bytesToHex(this.d.alea(32));
    await this.d.coffre.set(CLES_COMPTE.attente, secret);
    return secret;
  }

  private async activer(secret: string): Promise<void> {
    await this.d.coffre.set(CLES_COMPTE.active, secret);
    await this.d.coffre.delete(CLES_COMPTE.attente);
  }

  /** Envoie une demande avec l'empreinte d'un nouveau secret. Un refus net l'abandonne ; une coupure le garde. */
  private async presenter<T>(chemin: string, corps: object): Promise<{ secret: string; reponse: T }> {
    const secret = await this.secretEnAttente();
    try {
      const session = bytesToHex(sha256(hexToBytes(secret)));
      return { secret, reponse: await this.appeler<T>({ methode: 'POST', chemin, corps: { ...corps, session, appareil: this.d.appareil } }) };
    } catch (e) {
      if (e instanceof ErreurCompte && (e.motif === 'refus' || e.motif === 'conflit')) await this.d.coffre.delete(CLES_COMPTE.attente);
      throw e;
    }
  }

  private montrer(code: string): CodeAPresenter {
    this.enCours = { code, groupes: groupesAVerifier(this.d.alea) };
    return { code: afficherCode(code), groupes: this.enCours.groupes };
  }

  async creer(invitation: string): Promise<CodeAPresenter> {
    const i = invitation.toUpperCase().replace(/[\s-]/g, '');
    if (!/^[0-9A-HJKMNP-TV-Z]{20}$/.test(i)) throw new ErreurCompte('invitation_mal_saisie');
    if (await this.d.coffre.get(CLES_COMPTE.active)) throw new ErreurCompte('deja_connecte');
    const code = creerCode(this.d.alea);
    const { identifiant, verificateur } = deriver(code);
    const { secret } = await this.presenter('/v1/comptes', { invitation: i, code: { identifiant, verificateur } });
    await this.activer(secret);
    return this.montrer(code);
  }

  /** Propose un nouveau code. L'ancien marche jusqu'à `confirmerCode`. L'écran doit d'abord redemander le code de l'application. */
  async renouveler(): Promise<CodeAPresenter> {
    const code = creerCode(this.d.alea);
    const { identifiant, verificateur } = deriver(code);
    await this.connecte('POST', '/v1/moi/code', { identifiant, verificateur });
    return this.montrer(code);
  }

  async confirmerCode(saisies: readonly string[], consequencesAcceptees: boolean): Promise<EtatCompte> {
    if (!this.enCours) throw new ErreurCompte('aucun_code');
    if (!consequencesAcceptees) throw new ErreurCompte('consequences_non_acceptees');
    const { code, groupes } = this.enCours;
    if (!verifierGroupes(code, groupes, saisies)) throw new ErreurCompte('groupes_faux');
    const r = await this.connecte<{ etat: EtatCompte }>('POST', '/v1/moi/code/confirmer', { preuve: deriver(code).preuve, consequences: VERSION_CONSEQUENCES });
    this.enCours = null;
    return r.etat;
  }

  /** Ouvre le compte sur ce téléphone, ferme tous les autres, puis exige un nouveau code. */
  async recuperer(saisie: string): Promise<CodeAPresenter> {
    const code = lireCode(saisie);
    if (!code) throw new ErreurCompte('code_mal_saisi');
    const { identifiant, preuve } = deriver(code);
    const { secret } = await this.presenter('/v1/recuperation/code', { identifiant, preuve });
    await this.activer(secret);
    return this.renouveler();
  }

  /** État du compte sur ce téléphone. Reprend aussi une demande que le serveur avait acceptée avant une coupure. */
  async ouvrir(): Promise<Ouverture> {
    if (!(await this.d.coffre.get(CLES_COMPTE.active)) && !(await this.ajoutAccepte())) return { etat: 'aucun' };
    try {
      return { etat: 'ouvert', compte: await this.moi() };
    } catch (e) {
      if (e instanceof ErreurCompte && e.motif === 'connexion_requise') return { etat: 'ferme' };
      throw e;
    }
  }

  moi() {
    return this.connecte<MonCompte>('GET', '/v1/moi');
  }

  // Ancien téléphone. L'écran doit d'abord redemander le code de l'application.
  async proposerTelephone(): Promise<{ id: string; code: string; expireLe: string }> {
    const code = codeCourt(this.d.alea);
    const r = await this.connecte<{ id: string; expireLe: string }>('POST', '/v1/moi/appairages', { code });
    return { ...r, code: `${code.slice(0, 4)}-${code.slice(4)}` };
  }
  voirAjout(id: string) {
    return this.connecte<VueAjout>('GET', `/v1/moi/appairages/${id}`);
  }
  accepterAjout(id: string, controle: string) {
    return this.connecte<void>('POST', `/v1/moi/appairages/${id}/accepter`, { controle });
  }
  annulerAjout(id: string) {
    return this.connecte<void>('DELETE', `/v1/moi/appairages/${id}`);
  }

  // Nouveau téléphone. Renvoie les 6 chiffres à comparer avec l'ancien.
  async rejoindre(saisie: string): Promise<string> {
    const code = lireCodeCourt(saisie);
    if (!code) throw new ErreurCompte('code_court_mal_saisi');
    return (await this.presenter<{ controle: string }>('/v1/appairages/demander', { code })).reponse.controle;
  }
  async ajoutAccepte(): Promise<boolean> {
    const secret = await this.d.coffre.get(CLES_COMPTE.attente);
    if (!secret) return false;
    try {
      await this.appeler({ methode: 'GET', chemin: '/v1/moi', secret });
    } catch (e) {
      if (e instanceof ErreurCompte && e.motif === 'connexion_requise') return false;
      throw e;
    }
    await this.activer(secret);
    return true;
  }

  telephones() {
    return this.connecte<Telephone[]>('GET', '/v1/moi/sessions');
  }
  fermer(id: string) {
    return this.connecte<void>('DELETE', `/v1/moi/sessions/${id}`);
  }
  fermerAutres() {
    return this.connecte<void>('DELETE', '/v1/moi/sessions');
  }

  /** Champs recopiés un par un : rien d'autre ne peut partir, même si l'objet reçu en contient plus. */
  changerProfil(p: ProfilEnLigne) {
    const { public: visible, pseudonyme, nomAffiche, avatar, couleur, bio } = p;
    return this.connecte<ProfilEnLigne>('PUT', '/v1/moi/profil', { public: visible, pseudonyme, nomAffiche, avatar, couleur, bio });
  }
  retirerProfil() {
    return this.connecte<void>('DELETE', '/v1/moi/profil');
  }
  categories() {
    return this.connecte<Categorie[]>('GET', '/v1/categories');
  }
  favoris() {
    return this.connecte<string[]>('GET', '/v1/moi/favoris');
  }
  choisirFavoris(favoris: string[]) {
    return this.connecte<string[]>('PUT', '/v1/moi/favoris', { favoris });
  }
  exporter() {
    return this.connecte<ExportCommunaute>('GET', '/v1/moi/export');
  }

  /** Supprime le compte EN LIGNE, définitivement, puis l'efface d'ici. Si l'envoi échoue, rien n'est effacé. */
  async supprimerCompte(): Promise<void> {
    await this.connecte<void>('DELETE', '/v1/moi', { confirmation: 'supprimer' });
    await this.oublier();
  }

  /** Efface le compte de CE téléphone. Le compte en ligne existe toujours. */
  async oublier(): Promise<void> {
    this.enCours = null;
    await this.d.coffre.delete(CLES_COMPTE.active);
    await this.d.coffre.delete(CLES_COMPTE.attente);
  }
}
