// Données du cycle et calculs dérivés (fourchette, jour du cycle, signaux), rechargés à chaque modification.
import { useEffect, useState } from 'react';
import type { PeriodeRow, RessentiComplet } from '../data/repository.ts';
import { cycleDay, forecastNextPeriod, ongoingPeriod, sortPeriods, type Forecast } from '../domain/cycles.ts';
import { previsionAffichee } from '../domain/affichage.ts';
import { localToday } from '../domain/dates.ts';
import { evaluateSignals, type JourFlux, type Signal } from '../domain/signals.ts';
import { useSession } from './session';

export type CycleData = {
  loading: boolean;
  today: string;
  periodes: PeriodeRow[];
  flux: JourFlux[];
  ressentis: RessentiComplet[];
  /** Null aussi quand l'utilisatrice a choisi de masquer l'estimation. */
  forecast: Forecast | null;
  day: number | null;
  ongoing: PeriodeRow | undefined;
  signals: Signal[];
};

export function useCycle(): CycleData {
  const { repo, profil, dataVersion } = useSession();
  const today = localToday();
  const [data, setData] = useState<CycleData>({ loading: true, today, periodes: [], flux: [], ressentis: [], forecast: null, day: null, ongoing: undefined, signals: [] });

  useEffect(() => {
    if (!repo || !profil) return;
    let cancelled = false;
    (async () => {
      // La base peut être refermée (verrouillage) pendant la lecture : on abandonne alors sans bruit.
      try {
        const [periodes, flux, ressentis] = await Promise.all([repo.listPeriodes(), repo.listFlux(), repo.listRessentis()]);
        const signals = evaluateSignals({ profil: profil.type_profil, birthYear: profil.annee_naissance, today, periodes, ressentis, flux });
        await repo.recordSignals(signals);
        if (cancelled) return;
        setData({
          loading: false,
          today,
          periodes: sortPeriods(periodes) as PeriodeRow[],
          flux,
          ressentis,
          forecast: forecastNextPeriod(periodes, profil.type_profil, { dureeCycle: profil.duree_cycle_habituelle, today }),
          day: cycleDay(periodes, today),
          ongoing: ongoingPeriod(periodes) as PeriodeRow | undefined,
          signals,
        });
      } catch (e) {
        if (!cancelled && __DEV__) console.warn(e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, profil, dataVersion, today]);

  return { ...data, forecast: previsionAffichee(data.forecast, profil?.masquer_estimation) };
}

/** Un message par type de signal, le plus récent. */
export function uniqueSignals(signals: Signal[]): Signal[] {
  const byCode = new Map<string, Signal>();
  for (const s of signals) {
    const prev = byCode.get(s.code);
    if (!prev || prev.date < s.date) byCode.set(s.code, s);
  }
  return [...byCode.values()].sort((a, b) => b.niveau - a.niveau);
}
