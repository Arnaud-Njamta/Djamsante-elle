// Rappels programmés sur le téléphone, sans serveur. Le texte affiché est toujours le même, neutre :
// quelqu'un qui voit l'écran verrouillé n'apprend rien, ni le sujet, ni le nom de l'application en mode discret.
import { addDays, type CivilDate } from './dates.ts';
import type { Prevision } from './prevision.ts';

export type TypeRappel = 'regles' | 'ressenti' | 'comprime';
export type Rappel = { type: TypeRappel; actif: boolean; heure: string; /** Jours avant la date estimée (règles seulement). */ avance: number };

export const RAPPELS_DEFAUT: Rappel[] = [
  { type: 'regles', actif: false, heure: '18:00', avance: 2 },
  { type: 'ressenti', actif: false, heure: '20:00', avance: 0 },
  { type: 'comprime', actif: false, heure: '21:00', avance: 0 },
];

export type Echeance = { type: TypeRappel; quotidien: true; heure: string } | { type: TypeRappel; quotidien: false; date: CivilDate; heure: string };

/** Ce qu'il faut programmer. « maintenant » = heure locale HH:MM ; une échéance déjà passée est ignorée. */
export function planifier(rappels: Rappel[], prevision: Prevision | null, today: CivilDate, maintenant: string): Echeance[] {
  const out: Echeance[] = [];
  for (const r of rappels) {
    if (!r.actif) continue;
    if (r.type !== 'regles') {
      out.push({ type: r.type, quotidien: true, heure: r.heure });
      continue;
    }
    if (prevision?.status !== 'ok' || prevision.retard > 0) continue;
    const date = addDays(prevision.debut, -r.avance);
    if (date > today || (date === today && r.heure > maintenant)) out.push({ type: r.type, quotidien: false, date, heure: r.heure });
  }
  return out;
}
