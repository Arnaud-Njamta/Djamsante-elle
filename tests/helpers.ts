import { randomBytes } from 'node:crypto';
import type { RandomSource } from '../src/security/bytes.ts';

export const nodeRandom: RandomSource = (n) => new Uint8Array(randomBytes(n));
/** Paramètres Argon2 réduits : les tests vérifient la logique, pas la résistance. */
export const FAST_ARGON2 = { t: 1, m: 256, p: 1 };

export class FakeClock {
  t = 1_700_000_000_000;
  now = () => this.t;
  advance(ms: number) {
    this.t += ms;
  }
}
