// Garde le texte en cours d'écriture (C2). Attendre le verrouillage serait trop tard : Android peut
// suspendre l'application. On écrit donc après chaque pause, et au moins toutes les 3 secondes.
export const PAUSE_MS = 600;
export const INTERVALLE_MAX_MS = 3_000;

export type Minuteur = { set: (fn: () => void, ms: number) => unknown; clear: (id: unknown) => void };
const REEL: Minuteur = { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>) };

export class DraftSaver<T> {
  private readonly write: (value: T) => Promise<void>;
  private readonly timer: Minuteur;
  private readonly now: () => number;
  private pending: { value: T } | null = null;
  private since = 0;
  private timerId: unknown = null;
  /** Écritures à la file : la plus récente gagne toujours. */
  private chain: Promise<void> = Promise.resolve();

  constructor(write: (value: T) => Promise<void>, timer: Minuteur = REEL, now: () => number = Date.now) {
    this.write = write;
    this.timer = timer;
    this.now = now;
  }

  change(value: T): void {
    if (!this.pending) this.since = this.now();
    this.pending = { value };
    this.cancelTimer();
    if (this.now() - this.since >= INTERVALLE_MAX_MS) void this.flush();
    else this.timerId = this.timer.set(() => void this.flush(), PAUSE_MS);
  }

  /** Écrit tout de suite ce qui attend. Ne lève jamais : en cas d'échec, le texte reste en attente. */
  flush(): Promise<void> {
    this.cancelTimer();
    const p = this.pending;
    this.pending = null;
    if (p)
      this.chain = this.chain.then(() => this.write(p.value)).catch(() => {
        this.pending ??= p;
      });
    return this.chain;
  }

  /** Oublie ce qui attend, et attend la fin d'une écriture déjà lancée : la suppression peut suivre. */
  async stop(): Promise<void> {
    this.cancelTimer();
    this.pending = null;
    await this.chain;
    this.pending = null;
  }

  private cancelTimer() {
    if (this.timerId !== null) this.timer.clear(this.timerId);
    this.timerId = null;
  }
}

/** Avant de fermer la base : écrit les saisies en attente, sans jamais bloquer la fermeture. */
export async function finishDrafts(savers: Iterable<Pick<DraftSaver<unknown>, 'flush'>>, timeoutMs: number): Promise<void> {
  let id: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([Promise.allSettled([...savers].map((s) => s.flush())), new Promise<void>((r) => (id = setTimeout(r, timeoutMs)))]);
  clearTimeout(id);
}
