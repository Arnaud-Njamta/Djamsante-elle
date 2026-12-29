import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, View } from 'react-native';
import { periodEnd, periodOn } from '../../domain/cycles.ts';
import { addDays, diffDays, type CivilDate } from '../../domain/dates.ts';
import type { Flux } from '../../domain/signals.ts';
import { fill, formatDayMonth } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { useCycle } from '../../state/useCycle';
import { Button, Card, Choice, Screen, TopBar, Txt } from '../../ui/components';
import { Legend, MonthCalendar, type DayMark } from '../../ui/MonthCalendar';
import { PrivateGate } from '../../ui/PrivateGate';
import { useLayout } from '../../ui/layout';
import { Portrait } from '../../ui/Illustration';
import { SuiviNotes } from '../../ui/SuiviNotes';
import { SignalCard } from '../../ui/SignalCard';

const ERREURS: Record<string, 'erreurChevauchement' | 'erreurFuture' | 'erreurFin'> = {
  chevauchement: 'erreurChevauchement',
  date_future: 'erreurFuture',
  fin_avant_debut: 'erreurFin',
};

function Cycle() {
  const s = useSession();
  const { t, lang, repo, profil, palette: p } = s;
  const c = useCycle();
  const [cal, setCal] = useState({ y: Number(c.today.slice(0, 4)), m: Number(c.today.slice(5, 7)) });
  const [day, setDay] = useState<CivilDate | null>(null);
  const L = useLayout();

  const marks = useMemo(() => {
    const m: Record<CivilDate, DayMark> = {};
    for (const per of c.periodes) {
      const end = periodEnd(per, c.today);
      for (let d = per.date_debut; d <= end; d = addDays(d, 1)) m[d] = { ...m[d], period: true };
    }
    if (c.forecast?.status === 'ok') for (let d = c.forecast.debut; d <= c.forecast.fin; d = addDays(d, 1)) m[d] = { ...m[d], forecast: true };
    if (c.fertile) for (let d = c.fertile.debut; d <= c.fertile.fin; d = addDays(d, 1)) m[d] = { ...m[d], fertile: true };
    for (const r of c.ressentis) m[r.date] = { ...m[r.date], feeling: true };
    return m;
  }, [c]);

  if (!repo || !profil) return null;

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      s.bump();
      setDay(null);
    } catch (e) {
      const key = ERREURS[e instanceof Error ? e.message : ''];
      Alert.alert(t.cycle.titre, key ? t.cycle[key] : String(e));
    }
  };

  const start = (d: CivilDate) => run(() => repo.savePeriode({ date_debut: d, date_fin: null, en_cours: true }));
  const end = (d: CivilDate) => {
    // La période à terminer : celle qui contient ce jour, ou la plus récente commencée avant (prolongation).
    const target = periodOn(c.periodes, d, c.today) ?? [...c.periodes].reverse().find((per) => per.date_debut <= d);
    if (!target) return start(d);
    return run(() => repo.savePeriode({ id: target.id, date_debut: target.date_debut, date_fin: d }));
  };

  const shift = (delta: number) => {
    let m = cal.m + delta;
    let y = cal.y;
    if (m < 1) [m, y] = [12, y - 1];
    if (m > 12) [m, y] = [1, y + 1];
    setCal({ y, m });
  };

  if (profil.type_profil === 'avant_regles')
    return (
      <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
        <Txt variant="eyebrow">{t.cycle.eyebrow}</Txt>
        <View style={{ alignItems: 'center' }}>
          <Portrait variant="jeune" size={L.tablet ? 180 : 130} />
        </View>
        <Txt variant="title">{t.cycle.pasEncoreActif}</Txt>
        <Button label={t.accueil.premieresArrivees} onPress={() => router.push('/accueil')} />
      </Screen>
    );

  const sel = day;
  const selPeriod = sel ? periodOn(c.periodes, sel, c.today) : undefined;
  const selFlux = sel ? c.flux.find((f) => f.date === sel)?.flux ?? null : null;
  const selFeeling = sel ? c.ressentis.find((r) => r.date === sel) : undefined;
  const prev = sel ? [...c.periodes].reverse().find((per) => per.date_debut < sel) : undefined;
  // Terminer une période déjà notée : fin connue (prolongation jusqu'à 7 jours) ou fin pas encore notée (jusqu'à 14 jours après le début).
  const canExtend = !!(
    sel &&
    !selPeriod &&
    prev &&
    !prev.en_cours &&
    (prev.date_fin ? diffDays(prev.date_fin, sel) <= 7 : diffDays(prev.date_debut, sel) <= 14)
  );
  const weekday = sel ? t.cycle.joursLongs[(new Date(`${sel}T12:00:00Z`).getUTCDay() + 6) % 7] : '';

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="eyebrow">{t.cycle.eyebrow}</Txt>
      <Txt variant="title">{t.cycle.titre}</Txt>
      <Txt variant="muted">{t.cycle.sousTitre}</Txt>

      <View style={{ flexDirection: L.split ? 'row' : 'column', gap: L.tablet ? 20 : 12, alignItems: 'flex-start' }}>
        <View style={{ flex: L.split ? 1.5 : undefined, width: L.split ? undefined : '100%' }}>
          <Card>
            <MonthCalendar
              year={cal.y}
              month={cal.m}
              marks={marks}
              today={c.today}
              selected={day}
              onSelect={setDay}
              onPrev={() => shift(-1)}
              onNext={() => shift(1)}
              onToday={() => setCal({ y: Number(c.today.slice(0, 4)), m: Number(c.today.slice(5, 7)) })}
              disableFuture={false}
            />
            <Legend sansEstimation={profil.masquer_estimation} fertile={!!c.fertile} />
          </Card>
        </View>
        <View style={{ flex: L.split ? 1 : undefined, width: L.split ? undefined : '100%', gap: 12 }}>
          {/* Une touche depuis l'onglet : début ou fin des règles aujourd'hui. */}
          <Card style={{ backgroundColor: p.periodSoft, borderColor: p.periodSoft }}>
            <Txt variant="eyebrow" color={p.period}>
              {formatDayMonth(lang, c.today)}
            </Txt>
            <Txt variant="h2">{c.ongoing ? t.cycle.reglesCeJour : t.cycle.pasDeRegles}</Txt>
            {c.ongoing ? (
              <Button label={t.cycle.finRegles} icon="check-circle" onPress={() => end(c.today)} />
            ) : (
              <Button label={t.cycle.debutRegles} icon="droplet" onPress={() => start(c.today)} />
            )}
          </Card>
          <Button label={t.cycle.noterRessenti} kind="secondary" icon="edit-3" onPress={() => router.push('/ressenti')} />
          <Button label={t.accueil.stats} kind="secondary" icon="bar-chart-2" onPress={() => router.push('/statistiques')} />
          <SuiviNotes c={c} />
          <SignalCard signals={c.signals} />
        </View>
      </View>

      <Modal visible={!!sel} transparent animationType="slide" onRequestClose={() => setDay(null)}>
        <View style={{ flex: 1, backgroundColor: '#00000055' }}>
        <Pressable style={{ flex: 1 }} onPress={() => setDay(null)} accessibilityLabel={t.common.fermer} />
        <View style={{ backgroundColor: p.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: L.tablet ? 32 : 20, paddingBottom: 36, gap: 12, width: '100%', maxWidth: 620, alignSelf: 'center' }}>
          <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: p.line, marginBottom: 4 }} />
          {sel ? (
            <>
              <Txt variant="h2">
                {weekday} {formatDayMonth(lang, sel)}
              </Txt>
              <Txt variant="muted">{selPeriod ? t.cycle.reglesCeJour : t.cycle.pasDeRegles}</Txt>
              {selFeeling?.douleur != null ? <Txt variant="small">{fill(t.cycle.ressentiCeJour, { d: selFeeling.douleur })}</Txt> : null}
              {sel > c.today ? null : selPeriod ? (
                <>
                  <Txt variant="h3">{t.cycle.flux}</Txt>
                  <Choice<Flux>
                    label={t.cycle.flux}
                    value={selFlux}
                    onChange={(v) => run(() => repo.setFlux(sel, selFlux === v ? null : v))}
                    options={[
                      { value: 'leger', label: t.cycle.fluxLeger },
                      { value: 'moyen', label: t.cycle.fluxMoyen },
                      { value: 'abondant', label: t.cycle.fluxAbondant },
                      { value: 'tres_abondant', label: t.cycle.fluxTresAbondant },
                    ]}
                  />
                  <Button label={t.cycle.finirIci} kind="secondary" onPress={() => end(sel)} />
                  <Button
                    label={t.cycle.supprimerPeriode}
                    kind="danger"
                    onPress={() =>
                      Alert.alert(t.cycle.supprimerPeriode, '', [
                        { text: t.common.annuler, style: 'cancel' },
                        { text: t.common.supprimer, style: 'destructive', onPress: () => run(() => repo.deletePeriode(selPeriod.id!)) },
                      ])
                    }
                  />
                </>
              ) : (
                <>
                  <Button label={t.cycle.commencerIci} onPress={() => start(sel)} />
                  {canExtend ? <Button label={t.cycle.finirIci} kind="secondary" onPress={() => end(sel)} /> : null}
                </>
              )}
              {sel <= c.today ? (
                <Button
                  label={t.cycle.noterRessenti}
                  kind="ghost"
                  icon="edit-3"
                  onPress={() => {
                    setDay(null);
                    router.push({ pathname: '/ressenti', params: { date: sel } });
                  }}
                />
              ) : null}
            </>
          ) : null}
        </View>
        </View>
      </Modal>
    </Screen>
  );
}

export default function CycleTab() {
  return (
    <PrivateGate>
      <Cycle />
    </PrivateGate>
  );
}
