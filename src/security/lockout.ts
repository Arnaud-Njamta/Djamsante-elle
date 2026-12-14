// Compteur d'essais du PIN. Règle du cahier des charges (SEC-03) :
// 5 erreurs sans attente, puis 30 s, 1 min, 5 min, 15 min, puis 1 h à chaque nouvelle erreur.
// Effacement après 10 erreurs : option désactivée par défaut.
export type LockoutState = { failures: number; lockedUntil: number };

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

export function remainingWait(state: LockoutState, now: number): number {
  return Math.max(0, state.lockedUntil - now);
}

export function registerFailure(state: LockoutState, now: number): LockoutState {
  const failures = state.failures + 1;
  return { failures, lockedUntil: now + delayAfterFailure(failures) };
}

export function registerSuccess(): LockoutState {
  return { ...INITIAL_LOCKOUT };
}

export function shouldWipe(state: LockoutState, wipeOptionEnabled: boolean): boolean {
  return wipeOptionEnabled && state.failures >= WIPE_AFTER_FAILURES;
}
