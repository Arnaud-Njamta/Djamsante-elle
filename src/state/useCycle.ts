// Données du cycle et calculs dérivés (fourchette, jour du cycle, signaux), rechargés à chaque modification.
import { useEffect, useState } from 'react';
import type { PeriodeRow, Profil, RessentiComplet } from '../data/repository.ts';
import { previsionAffichee } from '../domain/affichage.ts';
import { cycleDay, ongoingPeriod, sortPeriods } from '../domain/cycles.ts';
import { trouverMotifs, type Motif } from '../domain/motifs.ts';
import { fenetreFertile } from '../domain/phases.ts';
import { prevoir, type Prevision } from '../domain/prevision.ts';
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
  forecast: Prevision | null;
  /** Seulement pour une adulte qui l'a demandé ; jamais sous contraception hormonale. */
  fertile: ReturnType<typeof fenetreFertile>;
  motifs: Motif[];
  day: number | null;
  ongoing: PeriodeRow | undefined;
  signals: Signal[];
};

export const calculerPrevision = (periodes: PeriodeRow[], profil: Profil, today: string): Prevision =>
  prevoir(periodes, {
    profil: profil.type_profil,
    today,
    dureeCycle: profil.duree_cycle_habituelle,
    irreguliere: profil.regularite === 'pas_toujours' || !!profil.diagnostics?.includes('sopk'),
    situation: profil.situation,
  });

/** Pendant une grossesse ou après une naissance, l'absence de règles est attendue : elle n'alerte pas. */
const attendu = (s: Signal, profil: Profil) => (profil.situation === 'grossesse' || profil.situation === 'apres_naissance') && (s.code === 'absence_regles' || s.code === 'cycle_long');

export function useCycle(): CycleData {
  const { repo, profil, dataVersion } = useSession();
  const today = localToday();
  const [data, setData] = useState<CycleData>({ loading: true, today, periodes: [], flux: [], ressentis: [], forecast: null, fertile: null, motifs: [], day: null, ongoing: undefined, signals: [] });

  useEffect(() => {
    if (!repo || !profil) return;
    let cancelled = false;
    (async () => {
      // La base peut être refermée (verrouillage) pendant la lecture : on abandonne alors sans bruit.
      try {
        const [periodes, flux, ressentis] = await Promise.all([repo.listPeriodes(), repo.listFlux(), repo.listRessentis()]);
        const signals = evaluateSignals({ profil: profil.type_profil, birthYear: profil.annee_naissance, today, periodes, ressentis, flux }).filter((x) => !attendu(x, profil));
        const forecast = calculerPrevision(periodes, profil, today);
        await repo.recordSignals(signals);
        if (cancelled) return;
        setData({
          loading: false,
          today,
          periodes: sortPeriods(periodes) as PeriodeRow[],
          flux,
          ressentis,
          forecast,
          fertile: profil.periode_fertile ? fenetreFertile(periodes, forecast, { profil: profil.type_profil, contraception: profil.contraception }) : null,
          motifs: trouverMotifs(periodes, ressentis),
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

  const masquer = profil?.masquer_estimation;
  return { ...data, forecast: previsionAffichee(data.forecast, masquer), fertile: previsionAffichee(data.fertile, masquer) };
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
