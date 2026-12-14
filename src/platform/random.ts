import { getRandomBytes } from 'expo-crypto';
import type { RandomSource } from '../security/bytes.ts';

/** Générateur du système (SecureRandom sur Android, SecRandomCopyBytes sur iOS). */
export const deviceRandom: RandomSource = (n) => getRandomBytes(n);
