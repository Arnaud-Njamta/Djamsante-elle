// Communauté (M12) et témoignages du magazine (M13). Le vrai service passera par le serveur (phase 2) ;
// en attendant, une version de DÉMONSTRATION garde tout en mémoire, sans réseau.
//
// Principes appliqués dès l'interface du service :
// - aucun compteur de popularité ne sort du service (ni « j'aime », ni vues, ni abonnés) ;
// - les espaces 13-17 ans et adultes sont étanches : une publication de l'autre espace est introuvable ;
// - pas de messagerie privée ; signalement et retrait toujours possibles ;
// - les données du cycle et du journal ne passent jamais par ici.
import { detecteDetresse } from './distress.ts';
import { LIMITES, moderate, type Espace, type MotifSignalement, type Refus, type TypePublication, visibleIdentity } from './moderation.ts';
import { SEED_COMPTES, SEED_HISTORIQUE, SEED_POSTS, SEED_QUESTIONS, SEED_REPONSES_QUESTION, SEED_SIGNALEMENTS } from './seed.ts';

export type CercleId = 'premieres_regles' | 'corps_change' | 'comprendre_cycle' | 'douleurs' | 'bien_etre' | 'confiance' | 'hygiene' | 'question_pro' | 'contraception';
export type Cercle = { id: CercleId; espaces: Espace[]; emoji: string; couleur: string; pro?: boolean };

/** Cercles thématiques, chacun ouvert à un ou deux espaces (jamais mélangés : chaque espace a son propre fil). */
export const CERCLES: Cercle[] = [
  { id: 'premieres_regles', espaces: ['ado'], emoji: '🌸', couleur: '#B83A62' },
  { id: 'corps_change', espaces: ['ado'], emoji: '🌱', couleur: '#08796F' },
  { id: 'comprendre_cycle', espaces: ['ado', 'adulte'], emoji: '🌙', couleur: '#5034A3' },
  { id: 'douleurs', espaces: ['ado', 'adulte'], emoji: '🫶🏾', couleur: '#A03142' },
  { id: 'bien_etre', espaces: ['ado', 'adulte'], emoji: '🌿', couleur: '#08796F' },
  { id: 'confiance', espaces: ['ado', 'adulte'], emoji: '✨', couleur: '#7055C6' },
  { id: 'hygiene', espaces: ['ado', 'adulte'], emoji: '💧', couleur: '#135A56' },
  { id: 'contraception', espaces: ['adulte'], emoji: '🗓️', couleur: '#785220' },
  { id: 'question_pro', espaces: ['ado', 'adulte'], emoji: '🩺', couleur: '#08796F', pro: true },
];
export const cerclesFor = (espace: Espace) => CERCLES.filter((c) => c.espaces.includes(espace));
export const cercleById = (id: string) => CERCLES.find((c) => c.id === id);

export type Nature = 'temoignage' | 'question' | 'astuce';
export const NATURES: Nature[] = ['temoignage', 'question', 'astuce'];
export type Reaction = 'soutien' | 'merci' | 'moi_aussi';
export const REACTIONS: Reaction[] = ['soutien', 'merci', 'moi_aussi'];

export type Role = 'membre' | 'admin' | 'pro';
export type Auteur = { nom: string | null; avatar: string; couleur: string; role: Role; anonyme: boolean };
export type Statut = 'publie' | 'en_attente' | 'refuse' | 'retire' | 'masque';

export type Reponse = { id: string; auteur: Auteur; texte: string; date: string; statut: Statut; mienne?: boolean };

/** Ce que voit une utilisatrice : pas de compteur, seulement ses propres réactions. */
export type Publication = {
  id: string;
  espace: Espace | 'tous';
  type: TypePublication;
  nature: Nature;
  cercle: CercleId;
  titre?: string;
  texte: string;
  auteur: Auteur;
  date: string;
  minutes?: number;
  statut: Statut;
  motif?: string;
  mesReactions: Reaction[];
  reponses: Reponse[];
  mienne: boolean;
  /** Pour l'autrice seulement : des membres lui ont témoigné du soutien (jamais un nombre). */
  soutenue?: boolean;
  demo: boolean;
};

export type ProfilCommunaute = { espace: Espace; public: boolean; pseudo: string; nomReel: string | null; avatar: string; couleur: string; bio?: string; charte?: boolean };

export type Brouillon = { type: TypePublication; nature: Nature; cercle: CercleId; titre?: string; texte: string; anonyme: boolean; consentement: boolean };
export type Resultat = { statut: 'publie' | 'en_attente'; id: string; detresse?: true } | { statut: 'refuse'; raison: Refus };

export type QuestionJour = { id: string; espace: Espace | 'tous'; texte: string; date: string; emoji: string; courante: boolean };
export type ReponseQuestion = { id: string; questionId: string; espace: Espace; auteur: Auteur; texte: string; date: string; statut: 'en_attente' | 'selectionnee' | 'non_retenue'; citable: boolean; mienne?: boolean };

export type Signalement = { id: string; cible: string; espace: Espace; motif: MotifSignalement; details?: string; date: string; statut: 'ouvert' | 'traite'; decision?: string };
export type Compte = { id: string; pseudo: string; avatar: string; couleur: string; espace: Espace; depuis: string; publications: number; signalements: number; statut: 'actif' | 'averti' | 'suspendu' };
export type ActionModeration = 'valider' | 'refuser' | 'demander_modif' | 'masquer' | 'retablir' | 'selectionner' | 'ne_pas_retenir' | 'classer' | 'avertir' | 'suspendre' | 'reactiver';
export type EntreeHistorique = { id: string; date: string; moderatrice: string; action: ActionModeration; cible: string; resume: string; motif?: string };
export type ElementFile = { kind: 'publication' | 'reponse' | 'article' | 'question'; id: string; parentId?: string; espace: Espace; titre?: string; texte: string; auteur: Auteur; date: string; cercle?: CercleId; priorite: 'haute' | 'normale'; indices: string[] };

export type Scenario = 'normal' | 'vide' | 'lent' | 'hors_ligne' | 'erreur';
export class CommunityError extends Error {
  readonly kind: 'hors_ligne' | 'serveur';
  constructor(kind: 'hors_ligne' | 'serveur') {
    super(kind);
    this.kind = kind;
  }
}

export interface CommunityApi {
  readonly demo: boolean;
  scenario: Scenario;
  feed(espace: Espace, filtre?: { cercle?: CercleId | null; nature?: Nature | null }): Promise<Publication[]>;
  get(id: string, espace: Espace): Promise<Publication | null>;
  mine(): Promise<Publication[]>;
  articles(): Promise<Publication[]>;
  publish(profil: ProfilCommunaute, b: Brouillon): Promise<Resultat>;
  retirer(id: string): Promise<void>;
  react(id: string, r: Reaction): Promise<Publication | null>;
  reply(profil: ProfilCommunaute, id: string, texte: string, anonyme: boolean): Promise<Resultat>;
  report(cible: string, espace: Espace, motif: MotifSignalement, details?: string): Promise<void>;
  question(espace: Espace): Promise<{ courante: QuestionJour; selection: ReponseQuestion[]; miennes: ReponseQuestion[]; archives: { question: QuestionJour; selection: ReponseQuestion[] }[] }>;
  answer(profil: ProfilCommunaute, questionId: string, texte: string, anonyme: boolean, citable: boolean): Promise<Resultat>;
}

/** Outil de l'équipe (prototype) : en production, application web séparée avec comptes nominatifs et double authentification. */
export interface ModerationApi {
  file(): Promise<ElementFile[]>;
  signalements(): Promise<(Signalement & { contenu: string; auteur: Auteur })[]>;
  comptes(): Promise<Compte[]>;
  historique(): Promise<EntreeHistorique[]>;
  reponsesQuestion(): Promise<{ question: QuestionJour; reponses: ReponseQuestion[] }[]>;
  decider(kind: ElementFile['kind'] | 'signalement' | 'compte', id: string, action: ActionModeration, motif?: string): Promise<void>;
  tableau(): Promise<{ aValider: number; aValiderAdo: number; signalements: number; signalementsUrgents: number; articles: number; reponses: number; delaiMoyenH: number }>;
}

const nowIso = () => new Date().toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ANONYME: Pick<Auteur, 'avatar' | 'couleur'> = { avatar: '🌙', couleur: '#6B6580' };

type Interne = Omit<Publication, 'mesReactions' | 'mienne' | 'soutenue'> & { remerciements: number; mesReactions: Reaction[]; mienne: boolean };

function authorOf(p: ProfilCommunaute, anonyme: boolean): Auteur {
  const v = visibleIdentity(p, anonyme);
  return { nom: v.nom, avatar: v.anonyme ? ANONYME.avatar : p.avatar, couleur: v.anonyme ? ANONYME.couleur : p.couleur, role: 'membre', anonyme: v.anonyme };
}

const visibleFor = (x: { espace: Espace | 'tous' }, espace: Espace) => x.espace === espace || x.espace === 'tous';

/** Démonstration : contenus d'exemple, publications gardées en mémoire jusqu'à la fermeture de l'application. */
export class DemoCommunity implements CommunityApi, ModerationApi {
  readonly demo = true;
  scenario: Scenario = 'normal';
  private latence: number;
  private posts: Interne[];
  private questions = SEED_QUESTIONS.map((q) => ({ ...q }));
  private reponsesQ: ReponseQuestion[] = SEED_REPONSES_QUESTION.map((r) => ({ ...r }));
  private signals: Signalement[] = SEED_SIGNALEMENTS.map((s) => ({ ...s }));
  private accounts: Compte[] = SEED_COMPTES.map((c) => ({ ...c }));
  private log: EntreeHistorique[] = SEED_HISTORIQUE.map((h) => ({ ...h }));
  private seq = 0;
  private moi: ProfilCommunaute | null = null;

  constructor(opts: { latence?: number } = {}) {
    this.latence = opts.latence ?? 320;
    this.posts = SEED_POSTS.map((x) => ({ ...x, mesReactions: [], mienne: false, reponses: x.reponses.map((r) => ({ ...r })) }));
  }

  /** Simule le réseau : délai, hors-ligne, panne du serveur. */
  private async net() {
    if (this.latence) await sleep(this.scenario === 'lent' ? this.latence * 5 : this.latence);
    if (this.scenario === 'hors_ligne') throw new CommunityError('hors_ligne');
    if (this.scenario === 'erreur') throw new CommunityError('serveur');
  }
  private vide() {
    return this.scenario === 'vide';
  }
  private id(prefix: string) {
    return `${prefix}-local-${++this.seq}`;
  }

  /** Vue d'une publication : sans aucun compteur, réponses en attente visibles par leur seule autrice. */
  private view(x: Interne): Publication {
    const { remerciements, ...rest } = x;
    return {
      ...rest,
      mesReactions: [...x.mesReactions],
      reponses: x.reponses.filter((r) => r.statut === 'publie' || r.mienne).map((r) => ({ ...r })),
      soutenue: x.mienne ? remerciements > 0 : undefined,
    };
  }

  // --- Utilisatrice ---
  async feed(espace: Espace, filtre: { cercle?: CercleId | null; nature?: Nature | null } = {}) {
    await this.net();
    if (this.vide()) return [];
    return this.posts
      .filter((x) => x.type === 'publication' && x.statut === 'publie' && visibleFor(x, espace))
      .filter((x) => !filtre.cercle || x.cercle === filtre.cercle)
      .filter((x) => !filtre.nature || x.nature === filtre.nature)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((x) => this.view(x));
  }

  async get(id: string, espace: Espace) {
    await this.net();
    const x = this.posts.find((y) => y.id === id);
    // Étanchéité des espaces ; une publication non publiée n'est visible que de son autrice.
    if (!x || !visibleFor(x, espace) || (x.statut !== 'publie' && !x.mienne)) return null;
    return this.view(x);
  }

  async mine() {
    await this.net();
    return this.posts.filter((x) => x.mienne).sort((a, b) => b.date.localeCompare(a.date)).map((x) => this.view(x));
  }

  async articles() {
    await this.net();
    if (this.vide()) return [];
    return this.posts.filter((x) => x.type === 'article' && x.statut === 'publie').sort((a, b) => b.date.localeCompare(a.date)).map((x) => this.view(x));
  }

  async publish(profil: ProfilCommunaute, b: Brouillon): Promise<Resultat> {
    if (!b.consentement) return { statut: 'refuse', raison: 'consentement' };
    const v = moderate({ espace: profil.espace, type: b.type, titre: b.titre, texte: b.texte });
    if (v.statut === 'refuse') return v;
    await this.net();
    this.moi = profil;
    const id = this.id('p');
    this.posts.push({
      id,
      espace: profil.espace,
      type: b.type,
      nature: b.nature,
      cercle: b.cercle,
      titre: b.titre?.trim() || undefined,
      texte: b.texte.trim(),
      auteur: authorOf(profil, b.anonyme),
      date: nowIso(),
      minutes: b.type === 'article' ? Math.max(1, Math.round(b.texte.split(/\s+/).length / 200)) : undefined,
      statut: v.statut,
      remerciements: 0,
      mesReactions: [],
      reponses: [],
      mienne: true,
      demo: true,
    });
    this.compteDeMoi().publications++;
    return { ...v, id };
  }

  async retirer(id: string) {
    await this.net();
    const x = this.posts.find((y) => y.id === id && y.mienne);
    if (x) x.statut = 'retire';
  }

  async react(id: string, r: Reaction) {
    await this.net();
    const x = this.posts.find((y) => y.id === id);
    if (!x || x.statut !== 'publie') return null;
    const on = x.mesReactions.includes(r);
    x.mesReactions = on ? x.mesReactions.filter((y) => y !== r) : [...x.mesReactions, r];
    x.remerciements = Math.max(0, x.remerciements + (on ? -1 : 1));
    return this.view(x);
  }

  async reply(profil: ProfilCommunaute, id: string, texte: string, anonyme: boolean): Promise<Resultat> {
    if (texte.trim().length > LIMITES.reponse) return { statut: 'refuse', raison: 'trop_long' };
    const v = moderate({ espace: profil.espace, type: 'publication', texte });
    if (v.statut === 'refuse') return v;
    await this.net();
    const x = this.posts.find((y) => y.id === id && visibleFor(y, profil.espace));
    if (!x) return { statut: 'refuse', raison: 'vide' };
    this.moi = profil;
    const rid = this.id('r');
    // Espace 13-17 ans : la réponse attend la relecture ; chez les adultes elle s'affiche tout de suite.
    x.reponses.push({ id: rid, auteur: authorOf(profil, anonyme), texte: texte.trim(), date: nowIso(), statut: v.statut, mienne: true });
    return { ...v, id: rid };
  }

  async report(cible: string, espace: Espace, motif: MotifSignalement, details?: string) {
    await this.net();
    this.signals.unshift({ id: this.id('s'), cible, espace, motif, details: details?.trim().slice(0, 300) || undefined, date: nowIso(), statut: 'ouvert' });
  }

  async question(espace: Espace) {
    await this.net();
    const qs = this.questions.filter((q) => visibleFor(q, espace));
    const courante = qs.find((q) => q.courante) ?? qs[0];
    const sel = (qid: string) => this.reponsesQ.filter((r) => r.questionId === qid && r.espace === espace && r.statut === 'selectionnee');
    return {
      courante,
      selection: this.vide() ? [] : sel(courante.id),
      miennes: this.reponsesQ.filter((r) => r.questionId === courante.id && r.mienne),
      archives: this.vide() ? [] : qs.filter((q) => q !== courante).map((q) => ({ question: q, selection: sel(q.id) })),
    };
  }

  async answer(profil: ProfilCommunaute, questionId: string, texte: string, anonyme: boolean, citable: boolean): Promise<Resultat> {
    const v = moderate({ espace: profil.espace, type: 'publication', texte });
    if (v.statut === 'refuse') return v;
    if (texte.trim().length > LIMITES.reponse) return { statut: 'refuse', raison: 'trop_long' };
    await this.net();
    this.moi = profil;
    const id = this.id('qr');
    // Toutes les réponses sont lues par l'équipe, qui choisit celles qui seront partagées.
    this.reponsesQ.push({ id, questionId, espace: profil.espace, auteur: authorOf(profil, anonyme), texte: texte.trim(), date: nowIso(), statut: 'en_attente', citable, mienne: true });
    return { ...v, statut: 'en_attente', id };
  }

  // --- Équipe de modération (prototype) ---
  private compteDeMoi(): Compte {
    const p = this.moi;
    let c = this.accounts.find((a) => a.id === 'moi');
    if (!c) {
      c = { id: 'moi', pseudo: p?.pseudo ?? 'Moi', avatar: p?.avatar ?? '🌸', couleur: p?.couleur ?? '#5034A3', espace: p?.espace ?? 'adulte', depuis: nowIso(), publications: 0, signalements: 0, statut: 'actif' };
      this.accounts.unshift(c);
    }
    return c;
  }

  async file(): Promise<ElementFile[]> {
    await this.net();
    const out: ElementFile[] = [];
    for (const x of this.posts) {
      if (x.statut === 'en_attente') {
        out.push({ kind: x.type === 'article' ? 'article' : 'publication', id: x.id, espace: x.espace === 'tous' ? 'adulte' : x.espace, titre: x.titre, texte: x.texte, auteur: x.auteur, date: x.date, cercle: x.cercle, priorite: x.espace === 'ado' ? 'haute' : 'normale', indices: indices(x.espace, `${x.titre ?? ''}\n${x.texte}`) });
      }
      for (const r of x.reponses)
        if (r.statut === 'en_attente') out.push({ kind: 'reponse', id: r.id, parentId: x.id, espace: x.espace === 'tous' ? 'adulte' : x.espace, texte: r.texte, auteur: r.auteur, date: r.date, cercle: x.cercle, priorite: x.espace === 'ado' ? 'haute' : 'normale', indices: indices(x.espace, r.texte) });
    }
    const detresse = (x: ElementFile) => Number(x.indices.includes('detresse'));
    return out.sort((a, b) => detresse(b) - detresse(a) || Number(b.priorite === 'haute') - Number(a.priorite === 'haute') || a.date.localeCompare(b.date));
  }

  async signalements() {
    await this.net();
    return this.signals.map((s) => {
      const post = this.posts.find((p) => p.id === s.cible);
      const rep = this.posts.flatMap((p) => p.reponses).find((r) => r.id === s.cible);
      return { ...s, contenu: post?.texte ?? rep?.texte ?? '—', auteur: post?.auteur ?? rep?.auteur ?? { nom: null, ...ANONYME, role: 'membre' as const, anonyme: true } };
    });
  }

  async comptes() {
    await this.net();
    return this.accounts.map((c) => ({ ...c }));
  }

  async historique() {
    await this.net();
    return [...this.log].sort((a, b) => b.date.localeCompare(a.date));
  }

  async reponsesQuestion() {
    await this.net();
    return this.questions.map((q) => ({ question: q, reponses: this.reponsesQ.filter((r) => r.questionId === q.id) }));
  }

  async tableau() {
    const f = await this.file();
    const s = this.signals.filter((x) => x.statut === 'ouvert');
    return {
      aValider: f.filter((x) => x.kind !== 'article').length,
      aValiderAdo: f.filter((x) => x.espace === 'ado').length,
      signalements: s.length,
      signalementsUrgents: s.filter((x) => x.motif === 'danger' || x.motif === 'harcelement').length,
      articles: f.filter((x) => x.kind === 'article').length,
      reponses: this.reponsesQ.filter((r) => r.statut === 'en_attente').length,
      delaiMoyenH: 3,
    };
  }

  async decider(kind: ElementFile['kind'] | 'signalement' | 'compte', id: string, action: ActionModeration, motif?: string) {
    await this.net();
    let resume = '';
    if (kind === 'publication' || kind === 'article') {
      const x = this.posts.find((p) => p.id === id);
      if (!x) return;
      resume = x.titre ?? x.texte.slice(0, 60);
      if (action === 'valider' || action === 'retablir') x.statut = 'publie';
      // Un article validé rejoint le magazine, lisible par toutes.
      if (action === 'valider' && x.type === 'article') x.espace = 'tous';
      if (action === 'refuser' || action === 'demander_modif') Object.assign(x, { statut: 'refuse', motif });
      if (action === 'masquer') Object.assign(x, { statut: 'masque', motif });
    } else if (kind === 'reponse') {
      const r = this.posts.flatMap((p) => p.reponses).find((y) => y.id === id);
      if (!r) return;
      resume = r.texte.slice(0, 60);
      r.statut = action === 'valider' || action === 'retablir' ? 'publie' : action === 'masquer' ? 'masque' : 'refuse';
    } else if (kind === 'question') {
      const r = this.reponsesQ.find((y) => y.id === id);
      if (!r) return;
      resume = r.texte.slice(0, 60);
      r.statut = action === 'selectionner' ? 'selectionnee' : 'non_retenue';
    } else if (kind === 'signalement') {
      const s = this.signals.find((y) => y.id === id);
      if (!s) return;
      s.statut = 'traite';
      s.decision = action;
      resume = `Signalement « ${s.motif} »`;
      if (action === 'masquer') {
        const x = this.posts.find((p) => p.id === s.cible);
        if (x) Object.assign(x, { statut: 'masque', motif });
        const r = this.posts.flatMap((p) => p.reponses).find((y) => y.id === s.cible);
        if (r) r.statut = 'masque';
      }
    } else if (kind === 'compte') {
      const c = this.accounts.find((y) => y.id === id);
      if (!c) return;
      resume = c.pseudo;
      c.statut = action === 'avertir' ? 'averti' : action === 'suspendre' ? 'suspendu' : 'actif';
    }
    this.log.unshift({ id: this.id('h'), date: nowIso(), moderatrice: 'Vous (démo)', action, cible: kind, resume, motif });
  }
}

/** Indices pour l'équipe (jamais un verdict automatique) : espace mineures, mots qui demandent une attention. */
function indices(espace: Espace | 'tous', texte: string): string[] {
  const out: string[] = [];
  if (espace === 'ado') out.push('ado');
  if (detecteDetresse(texte)) out.push('detresse');
  if (/\b(?:enceinte|retard|avortement|pilule du lendemain)\b/i.test(texte)) out.push('sensible');
  return out;
}

const demo = new DemoCommunity();
export const community: CommunityApi = demo;
export const moderation: ModerationApi = demo;
