// Table des droits : une seule fonction décide, et tout ce qui n'est pas permis ici est refusé.
export const ACTIONS = [
  'voir_compte', 'supprimer_compte', 'gerer_telephones', 'exporter', 'retirer_profil', 'gerer_contenus',
  'modifier_profil', 'afficher_nom', 'lire_categories', 'choisir_favoris',
  'lire_echanges', 'publier', 'signaler',
  'moderer', 'suspendre', 'gerer_salons',
] as const;
export type Action = (typeof ACTIONS)[number];
export type Espace = 'adulte' | 'ado';
type Code = 'code_a_confirmer' | 'actif';
export type Membre = { genre: 'membre'; code: Code; statut: 'actif' | 'suspendu'; espace: Espace | null };
export type Role = 'moderatrice' | 'responsable';
/** Un compte d'équipe est à part : il ne sert jamais à participer comme membre. */
export type Equipe = { genre: 'equipe'; code: Code; role: Role };
export type Sujet = Membre | Equipe;
export type Motif = 'reserve_au_membre' | 'reserve_a_l_equipe' | 'code_a_confirmer' | 'compte_suspendu' | 'acces_non_accorde' | 'espace_ferme' | 'nom_interdit' | 'refus';

/** Sur son propre compte seulement : possible sans accès, sans modération et pendant une suspension. */
const TOUJOURS: readonly Action[] = ['voir_compte', 'supprimer_compte', 'gerer_telephones', 'exporter', 'retirer_profil', 'gerer_contenus'];
const RESERVE_EQUIPE: readonly Action[] = ['moderer', 'suspendre', 'gerer_salons'];
/** L'espace 13-17 ans est fermé (décision D2) : seul un profil sans nom y est prévu. */
const PAR_ESPACE: Record<Espace, Partial<Record<Action, true | Motif>>> = {
  adulte: { modifier_profil: true, afficher_nom: true, lire_categories: true, choisir_favoris: true, lire_echanges: true, publier: true, signaler: true },
  ado: { modifier_profil: true, afficher_nom: 'nom_interdit', lire_categories: 'espace_ferme', choisir_favoris: 'espace_ferme', lire_echanges: 'espace_ferme', publier: 'espace_ferme', signaler: 'espace_ferme' },
};
/** L'équipe lit, écrit sous le nom « Équipe » et modère. Suspendre et créer un salon : responsable seulement. */
const PAR_ROLE: Record<Role, readonly Action[]> = {
  moderatrice: ['lire_categories', 'lire_echanges', 'publier', 'moderer'],
  responsable: ['lire_categories', 'lire_echanges', 'publier', 'moderer', 'suspendre', 'gerer_salons'],
};

export function peut(s: Sujet, action: Action): true | Motif {
  if (s.genre !== 'membre' && s.genre !== 'equipe') return 'refus';
  if (TOUJOURS.includes(action)) return true;
  if (s.code !== 'actif') return 'code_a_confirmer';
  if (s.genre === 'equipe') return PAR_ROLE[s.role]?.includes(action) ? true : RESERVE_EQUIPE.includes(action) ? 'reserve_a_l_equipe' : 'reserve_au_membre';
  if (RESERVE_EQUIPE.includes(action)) return 'reserve_a_l_equipe';
  if (s.statut !== 'actif') return 'compte_suspendu';
  if (s.espace === null) return 'acces_non_accorde';
  return PAR_ESPACE[s.espace]?.[action] ?? 'refus';
}

export const droits = (s: Sujet) => Object.fromEntries(ACTIONS.map((a) => [a, peut(s, a)])) as Record<Action, true | Motif>;
