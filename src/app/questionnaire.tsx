import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Animated, View } from 'react-native';
import { localToday } from '../domain/dates.ts';
import { fill } from '../i18n/index.ts';
import { draft, emptyDraft, type Draft } from '../state/draft';
import { useSession } from '../state/session';
import { Button, Card, Choice, Note, Screen, TopBar, Txt } from '../ui/components';
import { MonthCalendar } from '../ui/MonthCalendar';
import { AgePicker } from '../ui/AgePicker';
import { Portrait } from '../ui/Illustration';
import { useLayout } from '../ui/layout';
import { useAnimatedValue } from '../ui/motion';

type Step = 'age' | 'premieres' | 'dernieres' | 'regularite' | 'douleurs' | 'sujet';

export default function Questionnaire() {
  const s = useSession();
  const { t, palette: p } = s;
  const q = t.questionnaire;
  const [d, setD] = useState<Draft>(() => (draft.current = emptyDraft()));
  const [i, setI] = useState(0);
  const [age, setAge] = useState<number | null>(null);
  const L = useLayout();
  const today = localToday();
  const thisYear = Number(today.slice(0, 4));
  const [cal, setCal] = useState({ y: thisYear, m: Number(today.slice(5, 7)) });

  // Les questions sur le cycle n'ont de sens qu'après les premières règles.
  const steps: Step[] = useMemo(
    () => (d.premieres_regles === 'oui' ? ['age', 'premieres', 'dernieres', 'regularite', 'douleurs', 'sujet'] : ['age', 'premieres', 'sujet']),
    [d.premieres_regles],
  );
  const step = steps[i];
  const update = (patch: Partial<Draft>) => {
    const next = { ...d, ...patch };
    draft.current = next;
    setD(next);
  };
  const progress = useAnimatedValue((i + 1) / steps.length);

  const next = () => {
    if (step === 'age') update({ annee_naissance: age === null ? null : thisYear - age });
    if (i + 1 < steps.length) setI(i + 1);
    else router.push('/code');
  };
  const skip = () => {
    if (step === 'age') {
      setAge(null);
      update({ annee_naissance: null });
    }
    if (i + 1 < steps.length) setI(i + 1);
    else router.push('/code');
  };

  const shift = (delta: number) => {
    let m = cal.m + delta;
    let y = cal.y;
    if (m < 1) [m, y] = [12, y - 1];
    if (m > 12) [m, y] = [1, y + 1];
    setCal({ y, m });
  };

  return (
    <Screen header={<TopBar onBack={() => (i > 0 ? setI(i - 1) : router.back())} onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{q.titre}</Txt>
      <Txt variant="small">{fill(q.progression, { n: i + 1, total: steps.length })}</Txt>
      <View style={{ height: 8, borderRadius: 8, backgroundColor: p.lavender, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length, now: i + 1 }}>
        <Animated.View style={{ width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), height: '100%', backgroundColor: p.primary, borderRadius: 8 }} />
      </View>
      {i === 0 ? <Txt variant="muted">{q.intro}</Txt> : null}

      {step === 'age' ? (
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Txt variant={L.tablet ? 'big' : 'title'}>{q.quelAge}</Txt>
              <Txt variant="muted">{q.ageAide}</Txt>
            </View>
            <Portrait variant={age !== null && age >= 18 ? 'femme' : 'jeune'} size={L.tablet ? 130 : 92} bg={p.lavender} />
          </View>
          <AgePicker value={age} onChange={setAge} thisYear={thisYear} />
        </View>
      ) : null}

      {step === 'premieres' ? (
        <>
          <Txt variant={L.tablet ? 'big' : 'title'}>{q.premieres}</Txt>
          <Choice
            label={q.premieres}
            value={d.premieres_regles}
            onChange={(v) => update({ premieres_regles: v })}
            options={[
              { value: 'oui', label: q.premieresOui },
              { value: 'pas_encore', label: q.premieresPasEncore },
              { value: 'ne_sait_pas', label: q.premieresNeSaitPas },
            ]}
          />
          {d.premieres_regles === 'ne_sait_pas' ? <Note icon="book-open">{q.neSaitPasAide}</Note> : null}
        </>
      ) : null}

      {step === 'dernieres' ? (
        <>
          <Txt variant={L.tablet ? 'big' : 'title'}>{q.dernieres}</Txt>
          <Txt variant="muted">{q.dernieresAide}</Txt>
          <Card>
          <MonthCalendar
            year={cal.y}
            month={cal.m}
            marks={d.dernieres_regles ? { [d.dernieres_regles]: { period: true } } : {}}
            today={today}
            selected={d.dernieres_regles}
            onSelect={(day) => update({ dernieres_regles: d.dernieres_regles === day ? null : day })}
            onPrev={() => shift(-1)}
            onNext={() => shift(1)}
            onToday={() => setCal({ y: thisYear, m: Number(today.slice(5, 7)) })}
            disableFuture
          />
          </Card>
        </>
      ) : null}

      {step === 'regularite' ? (
        <>
          <Txt variant={L.tablet ? 'big' : 'title'}>{q.regularite}</Txt>
          <Choice
            label={q.regularite}
            value={d.regularite}
            onChange={(v) => update({ regularite: v })}
            options={[
              { value: 'oui', label: q.regulierOui },
              { value: 'pas_toujours', label: q.regulierPasToujours },
              { value: 'ne_sait_pas', label: q.regulierNeSaitPas },
            ]}
          />
        </>
      ) : null}

      {step === 'douleurs' ? (
        <>
          <Txt variant={L.tablet ? 'big' : 'title'}>{q.douleurs}</Txt>
          <Choice
            label={q.douleurs}
            value={d.douleurs}
            onChange={(v) => update({ douleurs: v })}
            options={[
              { value: 'non', label: q.douleursNon },
              { value: 'parfois', label: q.douleursParfois },
              { value: 'souvent', label: q.douleursSouvent },
            ]}
          />
        </>
      ) : null}

      {step === 'sujet' ? (
        <>
          <Txt variant={L.tablet ? 'big' : 'title'}>{q.sujet}</Txt>
          <Choice
            label={q.sujet}
            value={d.sujet_interet}
            onChange={(v) => update({ sujet_interet: v })}
            options={[
              { value: 'cycle', label: q.sujetCycle },
              { value: 'douleurs', label: q.sujetDouleurs },
              { value: 'corps', label: q.sujetCorps },
              { value: 'hygiene', label: q.sujetHygiene },
            ]}
          />
        </>
      ) : null}

      <View style={{ gap: 8, marginTop: 8 }}>
        <Button label={i + 1 === steps.length ? q.terminer : t.common.continuer} onPress={next} />
        <Button label={t.common.passer} kind="ghost" onPress={skip} />
      </View>
      <Note icon="lock">{q.confidentialite}</Note>
    </Screen>
  );
}
