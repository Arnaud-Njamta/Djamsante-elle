// Horloge sûre du téléphone (I5) : module natif local, présent seulement dans les versions Android compilées.
import { requireOptionalNativeModule } from 'expo';
import { wallClock, type Clock } from '../security/clock.ts';

type HorlogeSure = { releve(): { demarrage: number; ecoule: number } };
const natif = requireOptionalNativeModule<HorlogeSure>('HorlogeSure');

/** Faux dans Expo Go, sur le web et sur iOS : l'attente y suit l'heure affichée, contournable. */
export const horlogeSure = natif !== null;

export const deviceClock: Clock = () => {
  if (!natif) return wallClock();
  const r = natif.releve();
  return { wall: Date.now(), mono: { boot: String(r.demarrage), elapsed: r.ecoule } };
};
