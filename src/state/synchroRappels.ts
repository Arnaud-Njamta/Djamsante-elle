// Garde les rappels programmés en accord avec les données : à l'ouverture et après chaque modification.
import { useEffect, useRef } from 'react';
import { localToday } from '../domain/dates.ts';
import { planifier } from '../domain/rappels.ts';
import { programmer, RAPPELS_POSSIBLES } from '../platform/notifications.ts';
import { useSession } from './session';
import { calculerPrevision } from './useCycle';

export function useSynchroRappels() {
  const { repo, profil, dataVersion, t } = useSession();
  const dernier = useRef<string | null>(null);
  const titre = t.brandDiscret;
  const message = t.suivi.rappels.message;
  useEffect(() => {
    if (!repo) dernier.current = null;
    if (!RAPPELS_POSSIBLES || !repo || !profil) return;
    let annule = false;
    (async () => {
      try {
        const [rappels, periodes] = await Promise.all([repo.listRappels(), repo.listPeriodes()]);
        const d = new Date();
        const maintenant = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        const plan = planifier(rappels, calculerPrevision(periodes, profil, localToday()), localToday(), maintenant);
        const cle = JSON.stringify([plan, titre, message]);
        // Aucun rappel et rien de programmé pendant cette session : inutile de réveiller le module.
        if (annule || cle === dernier.current || (!plan.length && dernier.current === null && !rappels.some((r) => r.actif))) return;
        dernier.current = cle;
        await programmer(plan, { titre, message });
      } catch (e) {
        dernier.current = null;
        if (__DEV__) console.warn(e);
      }
    })();
    return () => {
      annule = true;
    };
  }, [repo, profil, dataVersion, titre, message]);
}
