// Verrouillage automatique (SEC-05) : dès le passage en arrière-plan,
// et après 2 minutes sans interaction. L'horloge est injectée pour les tests.
export const INACTIVITY_MS = 2 * 60_000;

export type AppStateLike = 'active' | 'background' | 'inactive' | string;

export class AutoLock {
  private lastActivity: number;
  private locked = false;
  private readonly onLock: (reason: 'background' | 'inactivity') => void;
  private readonly now: () => number;
  private readonly timeoutMs: number;

  constructor(
    onLock: (reason: 'background' | 'inactivity') => void,
    now: () => number = Date.now,
    timeoutMs = INACTIVITY_MS,
  ) {
    this.onLock = onLock;
    this.now = now;
    this.timeoutMs = timeoutMs;
    this.lastActivity = now();
  }

  get isLocked() {
    return this.locked;
  }

  unlock() {
    this.locked = false;
    this.lastActivity = this.now();
  }

  activity() {
    if (!this.locked) this.lastActivity = this.now();
  }

  appStateChanged(state: AppStateLike) {
    // 'inactive' (iOS) couvre le sélecteur d'applications : on verrouille aussi.
    if (state !== 'active') this.lock('background');
  }

  /** À appeler régulièrement (minuterie) ; verrouille si le délai d'inactivité est dépassé. */
  tick() {
    if (!this.locked && this.now() - this.lastActivity >= this.timeoutMs) this.lock('inactivity');
  }

  private lock(reason: 'background' | 'inactivity') {
    if (this.locked) return;
    this.locked = true;
    this.onLock(reason);
  }
}
