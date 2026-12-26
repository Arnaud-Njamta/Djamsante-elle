// Porte d'entrée : relie le PIN, le compteur d'essais et le coffre.
// Le compteur est rangé dans le coffre et non en mémoire : tuer l'application ne le remet pas à zéro.
import type { RandomSource } from './bytes.ts';
import { hashPin, verifyPin, DEFAULT_ARGON2, type Argon2Params, type PinRecord } from './pin.ts';
import { wallClock, type Clock } from './clock.ts';
import { INITIAL_LOCKOUT, registerFailure, registerSuccess, settle, shouldWipe, type LockoutState } from './lockout.ts';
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
  private readonly clock: Clock;
  private readonly params: Argon2Params;
  private readonly wipeOption: boolean;

  constructor(
    store: SecretStore,
    random: RandomSource,
    opts: { clock?: Clock; params?: Argon2Params; wipeOption?: boolean } = {},
  ) {
    this.store = store;
    this.random = random;
    this.clock = opts.clock ?? wallClock;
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

  /** Change le code après vérification de l'actuel ; les erreurs comptent comme au déverrouillage. La clé des données ne change pas. */
  async changePin(actuel: string, nouveau: string): Promise<UnlockResult> {
    const r = await this.unlock(actuel);
    if (r.status === 'ok') await this.setPin(nouveau);
    return r;
  }

  async lockoutState(): Promise<LockoutState> {
    const raw = await this.store.get(SECRET_KEYS.lockout);
    return raw ? (JSON.parse(raw) as LockoutState) : { ...INITIAL_LOCKOUT };
  }

  private async saveLockout(state: LockoutState) {
    await this.store.set(SECRET_KEYS.lockout, JSON.stringify(state));
  }

  /** Attente restante ; enregistre l'état s'il a dû être ré-ancré. */
  async lockoutWait(): Promise<number> {
    const state = await this.lockoutState();
    const s = settle(state, this.clock());
    if (s.state !== state) await this.saveLockout(s.state);
    return s.waitMs;
  }

  async unlock(pin: string): Promise<UnlockResult> {
    const raw = await this.store.get(SECRET_KEYS.pin);
    if (!raw) return { status: 'no-pin' };
    const wait = await this.lockoutWait();
    // Pendant l'attente, on ne calcule même pas Argon2 : l'essai ne compte pas et ne révèle rien.
    if (wait > 0) return { status: 'locked', waitMs: wait };

    // L'erreur est comptée avant la vérification : fermer l'application pendant le calcul n'offre pas d'essai gratuit.
    const next = registerFailure(await this.lockoutState(), this.clock());
    await this.saveLockout(next);
    if (await verifyPin(pin, JSON.parse(raw) as PinRecord)) {
      await this.saveLockout(registerSuccess());
      return { status: 'ok' };
    }
    if (shouldWipe(next, this.wipeOption)) return { status: 'wipe' };
    return { status: 'wrong', failures: next.failures, waitMs: settle(next, this.clock()).waitMs };
  }
}
