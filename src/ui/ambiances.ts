// Dégradé de fond de chaque moment du cycle : haut, milieu, bas. Contraste vérifié par tests/attachement.test.ts.
import type { Phase } from '../domain/phases.ts';

export type NomAmbiance = Phase | 'ensemble';
/** Opacité des halos posés sur le dégradé. */
export const HALO = { clair: 0.32, sombre: 0.05 };
type Trois = readonly [string, string, string];
export const AMBIANCES: Record<NomAmbiance, { clair: Trois; sombre: Trois; halos: readonly [string, string] }> = {
  regles: { clair: ['#FCEBF0', '#FBF5F7', '#F3EAF9'], sombre: ['#3A1230', '#1A1129', '#1E1238'], halos: ['#FF9DB5', '#C9B4FF'] },
  folliculaire: { clair: ['#E0F5EF', '#F6FAF7', '#ECF1FB'], sombre: ['#0E3238', '#161530', '#1D1640'], halos: ['#8FE6D6', '#B9CCFF'] },
  ovulation: { clair: ['#FDEEDD', '#FCF7F2', '#FBE9EC'], sombre: ['#42241F', '#1D142C', '#2C1533'], halos: ['#FFCB94', '#FFA9B8'] },
  luteale: { clair: ['#EBE4FB', '#F8F5FC', '#FBEBF1'], sombre: ['#2F1F5E', '#17122D', '#2A1540'], halos: ['#C3AEFF', '#FFB7CC'] },
  premenstruelle: { clair: ['#E3E8FB', '#F5F6FC', '#EDE6F8'], sombre: ['#1A2558', '#151230', '#281747'], halos: ['#A9B9FF', '#D3B8F5'] },
  ensemble: { clair: ['#F0E8FB', '#FAF7F9', '#FCEBE8'], sombre: ['#2C1C58', '#17122D', '#33173A'], halos: ['#CDB9FF', '#FFC2B8'] },
};
