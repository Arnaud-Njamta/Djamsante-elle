// Porte d'entrée : relie le PIN, le compteur d'essais et le coffre.
// Le compteur est rangé dans le coffre et non en mémoire : tuer l'application ne le remet pas à zéro.
import type { RandomSource } from './bytes.ts';
import { hashPin, verifyPin, DEFAULT_ARGON2, type Argon2Params, type PinRecord } from './pin.ts';
import { INITIAL_LOCKOUT, registerFailure, registerSuccess, remainingWait, shouldWipe, type LockoutState } from './lockout.ts';
import { SECRET_KEYS, type SecretStore } from './secretStore.ts';

export type UnlockResult =
  | { status: 'ok' }
  | { status: 'wrong'; failures: number; waitMs: number }
  | { status: 'locked'; waitMs: number }
  | { status: 'wipe' }
  | { status: 'no-pin' };

export class PinGuard {
  private readonly store: SecretStore;
  private readonly random: RandomSource;
  private readonly now: () => number;
  private readonly params: Argon2Params;
  private readonly wipeOption: boolean;

  constructor(
    store: SecretStore,
    random: RandomSource,
    opts: { now?: () => number; params?: Argon2Params; wipeOption?: boolean } = {},
  ) {
    this.store = store;
    this.random = random;
    this.now = opts.now ?? Date.now;
    this.params = opts.params ?? DEFAULT_ARGON2;
    this.wipeOption = opts.wipeOption ?? false;
  }

  async hasPin(): Promise<boolean> {
    return (await this.store.get(SECRET_KEYS.pin)) !== null;
  }

  async setPin(pin: string): Promise<void> {
    const record = await hashPin(pin, this.random, this.params);
    await this.store.set(SECRET_KEYS.pin, JSON.stringify(record));
    await this.saveLockout(INITIAL_LOCKOUT);
  }

  async lockoutState(): Promise<LockoutState> {
    const raw = await this.store.get(SECRET_KEYS.lockout);
    return raw ? (JSON.parse(raw) as LockoutState) : { ...INITIAL_LOCKOUT };
  }

  private async saveLockout(state: LockoutState) {
    await this.store.set(SECRET_KEYS.lockout, JSON.stringify(state));
  }

  async unlock(pin: string): Promise<UnlockResult> {
    const raw = await this.store.get(SECRET_KEYS.pin);
    if (!raw) return { status: 'no-pin' };
    const state = await this.lockoutState();
    const wait = remainingWait(state, this.now());
    // Pendant l'attente, on ne calcule même pas Argon2 : l'essai ne compte pas et ne révèle rien.
    if (wait > 0) return { status: 'locked', waitMs: wait };

    if (await verifyPin(pin, JSON.parse(raw) as PinRecord)) {
      await this.saveLockout(registerSuccess());
      return { status: 'ok' };
    }
    const next = registerFailure(state, this.now());
    await this.saveLockout(next);
    if (shouldWipe(next, this.wipeOption)) return { status: 'wipe' };
    return { status: 'wrong', failures: next.failures, waitMs: remainingWait(next, this.now()) };
  }
}
