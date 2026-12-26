// Compteur d'essais du PIN. Règle du cahier des charges (SEC-03) :
// 5 erreurs sans attente, puis 30 s, 1 min, 5 min, 15 min, puis 1 h à chaque nouvelle erreur.
// Effacement après 10 erreurs : option désactivée par défaut.
//
// L'attente est une durée ancrée sur une horloge que l'utilisatrice ne règle pas (I5, voir clock.ts).
import type { Reading } from './clock.ts';

/** Début de l'attente : durée restante à cet instant, et relevé des horloges. */
type Ancre = { reste: number; wall: number; mono: Reading['mono'] };
/** `lockedUntil` n'est plus lu une fois l'ancre posée ; il reste écrit pour permettre un retour à l'ancienne version. */
export type LockoutState = { failures: number; lockedUntil: number; ancre?: Ancre };

export const INITIAL_LOCKOUT: LockoutState = { failures: 0, lockedUntil: 0 };

export const FREE_ATTEMPTS = 5;
const DELAYS_MS = [30_000, 60_000, 5 * 60_000, 15 * 60_000];
const MAX_DELAY_MS = 60 * 60_000;
export const WIPE_AFTER_FAILURES = 10;

/** Attente imposée après la n-ième erreur consécutive. */
export function delayAfterFailure(failures: number): number {
  if (failures < FREE_ATTEMPTS) return 0;
  return DELAYS_MS[failures - FREE_ATTEMPTS] ?? MAX_DELAY_MS;
}

const poser = (failures: number, reste: number, r: Reading): LockoutState => ({ failures, lockedUntil: r.wall + reste, ancre: { reste, wall: r.wall, mono: r.mono } });

/** Temps vraiment passé depuis l'ancre, ou null si on ne peut pas le savoir (redémarrage, heure reculée). */
function ecoule(a: Ancre, r: Reading): number | null {
  if (a.mono || r.mono) {
    if (!a.mono || !r.mono || a.mono.boot !== r.mono.boot) return null;
    const d = r.mono.elapsed - a.mono.elapsed;
    return d >= 0 ? d : null;
  }
  return r.wall >= a.wall ? r.wall - a.wall : null;
}

/**
 * Attente restante. Si le temps écoulé est inconnu, l'attente prévue repart une fois : `state` est alors
 * un nouvel état à enregistrer. Elle ne dépasse jamais la durée prévue pour ce nombre d'erreurs.
 */
export function settle(state: LockoutState, r: Reading): { waitMs: number; state: LockoutState } {
  const prevu = delayAfterFailure(state.failures);
  if (!state.ancre) {
    // Compteur d'une version précédente : converti au premier passage.
    const reste = Math.min(prevu, Math.max(0, state.lockedUntil - r.wall));
    return { waitMs: reste, state: reste > 0 ? poser(state.failures, reste, r) : state };
  }
  if (state.ancre.reste === 0) return { waitMs: 0, state };
  const passe = ecoule(state.ancre, r);
  if (passe === null) return { waitMs: prevu, state: poser(state.failures, prevu, r) };
  const waitMs = Math.max(0, state.ancre.reste - passe);
  // Attente finie : on le note, pour qu'un redémarrage ne la relance pas.
  return { waitMs, state: waitMs === 0 ? poser(state.failures, 0, r) : state };
}

export function registerFailure(state: LockoutState, r: Reading): LockoutState {
  const failures = state.failures + 1;
  return poser(failures, delayAfterFailure(failures), r);
}

export function registerSuccess(): LockoutState {
  return { ...INITIAL_LOCKOUT };
}

export function shouldWipe(state: LockoutState, wipeOptionEnabled: boolean): boolean {
  return wipeOptionEnabled && state.failures >= WIPE_AFTER_FAILURES;
}
