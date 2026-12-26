// Horloge du compteur d'essais (I5). L'heure affichée se change dans les réglages : elle ne prouve pas qu'un délai est passé.
// Horloge sûre : temps écoulé depuis le démarrage, veille comprise, et numéro du démarrage.
export type Reading = { wall: number; mono: { boot: string; elapsed: number } | null };
export type Clock = () => Reading;

/** Repli sans horloge sûre (Expo Go, web) : protection plus faible, à ne jamais prendre pour une preuve. */
export const wallClock: Clock = () => ({ wall: Date.now(), mono: null });
