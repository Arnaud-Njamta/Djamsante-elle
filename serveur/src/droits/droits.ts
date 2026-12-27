// Table des droits : une seule fonction décide, et tout ce qui n'est pas permis ici est refusé.
export const ACTIONS = ['voir_compte', 'supprimer_compte', 'gerer_telephones', 'exporter', 'retirer_profil', 'modifier_profil', 'afficher_nom', 'lire_categories', 'choisir_favoris'] as const;
export type Action = (typeof ACTIONS)[number];
export type Espace = 'adulte' | 'ado';
export type Membre = { genre: 'membre'; code: 'code_a_confirmer' | 'actif'; statut: 'actif' | 'suspendu'; espace: Espace | null };
/** L'équipe aura ses propres comptes et ses propres actions, avec le noyau de modération. */
export type Sujet = Membre | { genre: 'equipe'; role: 'moderatrice' | 'responsable' | 'technique' };
export type Motif = 'reserve_au_membre' | 'code_a_confirmer' | 'compte_suspendu' | 'acces_non_accorde' | 'espace_ferme' | 'nom_interdit' | 'refus';

/** Gérer son propre compte reste possible sans accès, sans modération et pendant une suspension. */
const TOUJOURS: readonly Action[] = ['voir_compte', 'supprimer_compte', 'gerer_telephones', 'exporter', 'retirer_profil'];
/** L'espace 13-17 ans est fermé (décision D2) : seul un profil sans nom y est prévu. */
const PAR_ESPACE: Record<Espace, Partial<Record<Action, true | Motif>>> = {
  adulte: { modifier_profil: true, afficher_nom: true, lire_categories: true, choisir_favoris: true },
  ado: { modifier_profil: true, afficher_nom: 'nom_interdit', lire_categories: 'espace_ferme', choisir_favoris: 'espace_ferme' },
};

export function peut(s: Sujet, action: Action): true | Motif {
  if (s.genre !== 'membre') return 'reserve_au_membre';
  if (TOUJOURS.includes(action)) return true;
  if (s.code !== 'actif') return 'code_a_confirmer';
  if (s.statut !== 'actif') return 'compte_suspendu';
  if (s.espace === null) return 'acces_non_accorde';
  return PAR_ESPACE[s.espace]?.[action] ?? 'refus';
}

export const droits = (s: Sujet) => Object.fromEntries(ACTIONS.map((a) => [a, peut(s, a)])) as Record<Action, true | Motif>;
