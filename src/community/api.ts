// Interface de la communauté et des actualités (M12, M13). Le vrai service passera par le serveur
// (phase 2) ; en attendant, une version de démonstration garde tout en mémoire, sans réseau.
import { moderate, type Espace, type Refus, type TypePublication, visibleIdentity } from './moderation.ts';
import { SEED_ARTICLES, SEED_POSTS } from './seed.ts';

export type Rubrique = 'douleurs' | 'cycle' | 'astuces' | 'contraception' | 'bien_etre' | 'premieres_regles';
export const RUBRIQUES: Rubrique[] = ['astuces', 'douleurs', 'cycle', 'premieres_regles', 'contraception', 'bien_etre'];
export type Reaction = 'soutien' | 'merci' | 'moi_aussi';

export type Auteur = { nom: string | null; avatar: string; couleur: string; role: 'membre' | 'admin' | 'pro'; anonyme: boolean };
export type Reponse = { id: string; auteur: Auteur; texte: string; date: string };
export type Publication = {
  id: string;
  espace: Espace | 'tous';
  type: TypePublication;
  rubrique: Rubrique;
  titre?: string;
  texte: string;
  image?: string;
  auteur: Auteur;
  date: string;
  minutes?: number;
  statut: 'publie' | 'en_attente' | 'refuse';
  reactions: Record<Reaction, number>;
  mesReactions: Reaction[];
  reponses: Reponse[];
  aLaUne?: boolean;
  demo: boolean;
};

export type ProfilCommunaute = { espace: Espace; public: boolean; pseudo: string; nomReel: string | null; avatar: string; couleur: string };

export type Brouillon = { type: TypePublication; rubrique: Rubrique; titre?: string; texte: string; anonyme: boolean };
export type Resultat = { statut: 'publie' | 'en_attente'; id: string } | { statut: 'refuse'; raison: Refus };

export interface CommunityApi {
  readonly demo: boolean;
  feed(espace: Espace, rubrique?: Rubrique | null): Promise<Publication[]>;
  mine(): Promise<Publication[]>;
  articles(): Promise<Publication[]>;
  get(id: string): Promise<Publication | null>;
  publish(profil: ProfilCommunaute, b: Brouillon): Promise<Resultat>;
  react(id: string, r: Reaction): Promise<Publication | null>;
  reply(profil: ProfilCommunaute, id: string, texte: string): Promise<Resultat>;
  report(id: string, motif: string): Promise<void>;
}

const nowIso = () => new Date().toISOString();
let seq = 0;

function authorOf(p: ProfilCommunaute, anonyme: boolean): Auteur {
  const v = visibleIdentity(p, anonyme);
  return { nom: v.nom, avatar: v.anonyme ? '🌙' : p.avatar, couleur: v.anonyme ? '#6B6580' : p.couleur, role: 'membre', anonyme: v.anonyme };
}

/** Démonstration : contenus d'exemple, publications gardées en mémoire jusqu'à la fermeture de l'application. */
export class DemoCommunity implements CommunityApi {
  readonly demo = true;
  private posts: Publication[] = [...SEED_ARTICLES, ...SEED_POSTS].map((x) => ({ ...x, reactions: { ...x.reactions }, mesReactions: [], reponses: [...x.reponses] }));
  private miennes = new Set<string>();

  async feed(espace: Espace, rubrique?: Rubrique | null) {
    return this.posts
      .filter((x) => x.type === 'publication' && x.statut === 'publie' && (x.espace === espace || x.espace === 'tous'))
      .filter((x) => !rubrique || x.rubrique === rubrique)
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  async mine() {
    return this.posts.filter((x) => this.miennes.has(x.id)).sort((a, b) => b.date.localeCompare(a.date));
  }
  async articles() {
    // Actualités : articles d'admins et articles de membres validés ; visibles de toutes.
    return this.posts.filter((x) => x.type === 'article' && x.statut === 'publie').sort((a, b) => Number(!!b.aLaUne) - Number(!!a.aLaUne) || b.date.localeCompare(a.date));
  }
  async get(id: string) {
    return this.posts.find((x) => x.id === id) ?? null;
  }
  async publish(profil: ProfilCommunaute, b: Brouillon): Promise<Resultat> {
    const v = moderate({ espace: profil.espace, type: b.type, titre: b.titre, texte: b.texte });
    if (v.statut === 'refuse') return v;
    const id = `local-${++seq}`;
    this.posts.push({
      id,
      espace: profil.espace,
      type: b.type,
      rubrique: b.rubrique,
      titre: b.titre?.trim() || undefined,
      texte: b.texte.trim(),
      auteur: authorOf(profil, b.anonyme),
      date: nowIso(),
      minutes: b.type === 'article' ? Math.max(1, Math.round(b.texte.split(/\s+/).length / 200)) : undefined,
      statut: v.statut,
      reactions: { soutien: 0, merci: 0, moi_aussi: 0 },
      mesReactions: [],
      reponses: [],
      demo: true,
    });
    this.miennes.add(id);
    return { statut: v.statut, id };
  }
  async react(id: string, r: Reaction) {
    const x = this.posts.find((y) => y.id === id);
    if (!x) return null;
    const on = x.mesReactions.includes(r);
    x.mesReactions = on ? x.mesReactions.filter((y) => y !== r) : [...x.mesReactions, r];
    x.reactions[r] += on ? -1 : 1;
    return { ...x };
  }
  async reply(profil: ProfilCommunaute, id: string, texte: string): Promise<Resultat> {
    const x = this.posts.find((y) => y.id === id);
    const v = moderate({ espace: profil.espace, type: 'publication', texte: texte.slice(0, 501) });
    if (v.statut === 'refuse') return v;
    if (!x) return { statut: 'refuse', raison: 'vide' };
    const rid = `r-${++seq}`;
    // Espace 13-17 ans : la réponse attend la relecture ; ailleurs elle s'affiche tout de suite.
    if (v.statut === 'publie') x.reponses.push({ id: rid, auteur: authorOf(profil, !profil.public), texte: texte.trim(), date: nowIso() });
    return { statut: v.statut, id: rid };
  }
  async report() {
    // Démonstration : le signalement serait envoyé à l'équipe de modération (retrait sous 24 h).
  }
}

export const community: CommunityApi = new DemoCommunity();
