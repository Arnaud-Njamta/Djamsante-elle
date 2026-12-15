// Questionnaire adaptatif (M15) : la suite dépend des réponses. Ton ludique et cartes illustrées
// pour les moins de 18 ans ; questions sobres et précises pour les adultes. 10 questions au plus, toutes facultatives.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { localToday } from '../domain/dates.ts';
import { stepsFor } from '../domain/questionnaire.ts';
import { fill } from '../i18n/index.ts';
import { draft, emptyDraft, type Draft } from '../state/draft';
import { useSession } from '../state/session';
import { AgePicker } from '../ui/AgePicker';
import { CardChoice, OptionList, Stepper, type Opt } from '../ui/choices';
import { Button, Card, Note, Screen, TopBar, Txt } from '../ui/components';
import { Portrait } from '../ui/Illustration';
import { useLayout } from '../ui/layout';
import { MonthCalendar } from '../ui/MonthCalendar';
import { FadeIn, useAnimatedValue } from '../ui/motion';
import { font } from '../ui/theme';

const REGLES: Record<string, number> = { r23: 3, r45: 5, r67: 7, r8: 8 };
const reglesKey = (n: number | null) => (n == null ? null : n <= 3 ? 'r23' : n <= 5 ? 'r45' : n <= 7 ? 'r67' : 'r8');

// Un même composant de réponse, en cartes (moins de 18 ans) ou en liste (adultes).
function Pick<T extends string>({ ado, options, value, onChange, multiple }: { ado: boolean; options: Opt<T>[]; value: T | T[] | null; onChange: (v: T) => void; multiple?: boolean }) {
  return ado ? (
    <CardChoice options={options} value={value} onChange={onChange} multiple={multiple} />
  ) : (
    <OptionList options={options.map((o) => ({ ...o, emoji: undefined }))} value={value} onChange={onChange} multiple={multiple} />
  );
}

export default function Questionnaire() {
  const s = useSession();
  const { t, palette: p } = s;
  const q = t.questionnaire;
  const L = useLayout();
  const [d, setD] = useState<Draft>(() => (draft.current = emptyDraft()));
  const [i, setI] = useState(0);
  const [age, setAge] = useState<number | null>(null);
  const today = localToday();
  const thisYear = Number(today.slice(0, 4));
  const [cal, setCal] = useState({ y: thisYear, m: Number(today.slice(5, 7)) });

  const ado = age !== null && age < 18;
  const steps = useMemo(() => stepsFor(age, d.premieres_regles), [age, d.premieres_regles]);
  const step = steps[Math.min(i, steps.length - 1)];
  const progress = useAnimatedValue((i + 1) / steps.length);

  const update = (patch: Partial<Draft>) => {
    const next = { ...d, ...patch };
    draft.current = next;
    setD(next);
  };
  const advance = () => (i + 1 < steps.length ? setI(i + 1) : router.push('/code'));
  const next = () => {
    if (step === 'age') update({ annee_naissance: age === null ? null : thisYear - age });
    advance();
  };
  const skip = () => {
    if (step === 'age') {
      setAge(null);
      update({ annee_naissance: null });
    }
    advance();
  };
  const shift = (delta: number) => {
    let m = cal.m + delta;
    let y = cal.y;
    if (m < 1) [m, y] = [12, y - 1];
    if (m > 12) [m, y] = [1, y + 1];
    setCal({ y, m });
  };

  const toggle = (list: string[], x: string) => {
    if (x === 'aucun') return list.includes('aucun') ? [] : ['aucun'];
    const l = list.filter((y) => y !== 'aucun');
    return l.includes(x) ? l.filter((y) => y !== x) : [...l, x];
  };

  const title = (text: string, help?: string) => (
    <View style={{ gap: 6 }}>
      <Txt variant={L.tablet ? 'big' : 'title'}>{text}</Txt>
      {help ? <Txt variant="muted">{help}</Txt> : null}
    </View>
  );

  const body = (() => {
    switch (step) {
      case 'age':
        return (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <View style={{ flex: 1 }}>{title(q.quelAge, q.ageAide)}</View>
              <Portrait variant={age !== null && age >= 18 ? 'femme' : 'jeune'} size={L.tablet ? 130 : 92} bg={p.lavender} />
            </View>
            <AgePicker value={age} onChange={setAge} thisYear={thisYear} />
          </View>
        );
      case 'premieres':
        return (
          <>
            {title(q.premieres)}
            <Pick
              ado={ado}
              value={d.premieres_regles}
              onChange={(v) => update({ premieres_regles: v })}
              options={[
                { value: 'oui', label: q.premieresOui, emoji: '🌸' },
                { value: 'pas_encore', label: q.premieresPasEncore, emoji: '🌱' },
                { value: 'ne_sait_pas', label: q.premieresNeSaitPas, emoji: '🤔' },
              ]}
            />
            {d.premieres_regles === 'ne_sait_pas' ? <Note icon="book-open">{q.neSaitPasAide}</Note> : null}
          </>
        );
      case 'dernieres':
        return (
          <>
            {title(q.dernieres, q.dernieresAide)}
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
        );
      case 'rythme':
        return (
          <>
            {title(q.rythme, q.rythmeAide)}
            <Pick
              ado={ado}
              value={d.duree_cycle_habituelle === 30 ? 'mois' : d.regularite === 'pas_toujours' ? 'change' : d.regularite === 'ne_sait_pas' ? 'nsp' : null}
              onChange={(v) =>
                update(v === 'mois' ? { duree_cycle_habituelle: 30, regularite: 'oui' } : v === 'change' ? { duree_cycle_habituelle: null, regularite: 'pas_toujours' } : { duree_cycle_habituelle: null, regularite: 'ne_sait_pas' })
              }
              options={[
                { value: 'mois', label: q.rythmeMois, emoji: '🗓️' },
                { value: 'change', label: q.rythmeChange, emoji: '🎢' },
                { value: 'nsp', label: q.rythmeNsp, emoji: '🤷🏾‍♀️' },
              ]}
            />
          </>
        );
      case 'dureeCycle':
        return (
          <>
            {title(q.dureeCycle, q.dureeCycleAide)}
            <Card>
              <Stepper value={d.duree_cycle_habituelle} onChange={(v) => update({ duree_cycle_habituelle: v })} min={15} max={90} initial={28} unit={(n) => fill(q.jours, { n })} unknownLabel={q.nsp} />
            </Card>
          </>
        );
      case 'dureeRegles':
        return ado ? (
          <>
            {title(q.dureeRegles, q.dureeReglesAide)}
            <Pick
              ado={ado}
              value={reglesKey(d.duree_regles_habituelle)}
              onChange={(v) => update({ duree_regles_habituelle: REGLES[v] })}
              options={[
                { value: 'r23', label: q.regles23, emoji: '💧' },
                { value: 'r45', label: q.regles45, emoji: '💧💧' },
                { value: 'r67', label: q.regles67, emoji: '🌊' },
                { value: 'r8', label: q.regles8, emoji: '⏳' },
              ]}
            />
          </>
        ) : (
          <>
            {title(q.dureeRegles, q.dureeReglesAide)}
            <Card>
              <Stepper value={d.duree_regles_habituelle} onChange={(v) => update({ duree_regles_habituelle: v })} min={1} max={15} initial={5} unit={(n) => fill(q.jours, { n })} unknownLabel={q.nsp} />
            </Card>
          </>
        );
      case 'regularite':
        return (
          <>
            {title(q.regularite)}
            <Pick
              ado={ado}
              value={d.regularite}
              onChange={(v) => update({ regularite: v })}
              options={[
                { value: 'oui', label: q.regulierOui },
                { value: 'pas_toujours', label: q.regulierPasToujours },
                { value: 'ne_sait_pas', label: q.regulierNeSaitPas },
              ]}
            />
          </>
        );
      case 'douleurs':
        return (
          <>
            {title(q.douleurs)}
            <Pick
              ado={ado}
              value={d.douleurs}
              onChange={(v) => update({ douleurs: v })}
              options={[
                { value: 'non', label: ado ? q.douleursAdoNon : q.douleursNon, emoji: '😌' },
                { value: 'parfois', label: ado ? q.douleursAdoParfois : q.douleursParfois, emoji: '😕' },
                { value: 'souvent', label: ado ? q.douleursAdoSouvent : q.douleursSouvent, emoji: '😣' },
              ]}
            />
          </>
        );
      case 'contraception':
        return (
          <>
            {title(q.contraception, q.contraceptionAide)}
            <Pick
              ado={ado}
              value={d.contraception}
              onChange={(v) => update({ contraception: d.contraception === v ? null : v })}
              options={(Object.keys(q.contraceptions) as (keyof typeof q.contraceptions)[]).map((k) => ({ value: k, label: q.contraceptions[k] }))}
            />
          </>
        );
      case 'diagnostics':
        return (
          <>
            {title(q.diagnostics, q.diagnosticsAide)}
            <Pick
              ado={ado}
              multiple
              value={d.diagnostics}
              onChange={(v) => update({ diagnostics: toggle(d.diagnostics, v) })}
              options={(Object.keys(q.diagnosticsListe) as (keyof typeof q.diagnosticsListe)[]).map((k) => ({ value: k, label: q.diagnosticsListe[k] }))}
            />
          </>
        );
      case 'sujet':
        return (
          <>
            {title(q.sujet)}
            <Pick
              ado={ado}
              value={d.sujet_interet}
              onChange={(v) => update({ sujet_interet: v })}
              options={[
                { value: 'cycle', label: q.sujetCycle, emoji: '🔄' },
                { value: 'douleurs', label: q.sujetDouleurs, emoji: '🩹' },
                { value: 'corps', label: q.sujetCorps, emoji: '🌺' },
                { value: 'hygiene', label: q.sujetHygiene, emoji: '🧼' },
              ]}
            />
          </>
        );
    }
  })();

  return (
    <Screen header={<TopBar onBack={() => (i > 0 ? setI(i - 1) : router.back())} onHelp={() => router.push('/aide')} />} animate={false}>
      <Txt variant="eyebrow">{q.titre}</Txt>
      {ado ? (
        // Moins de 18 ans : étapes en pastilles et petit mot d'encouragement.
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 6, flex: 1, flexWrap: 'wrap' }} accessible accessibilityLabel={fill(q.etape, { n: i + 1, total: steps.length })}>
            {steps.map((_, k) => (
              <View key={k} style={{ width: k === i ? 28 : 12, height: 12, borderRadius: 6, backgroundColor: k <= i ? p.primary : p.lavender }} />
            ))}
          </View>
          <View style={{ backgroundColor: p.mint, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text style={{ fontFamily: font.extrabold, fontSize: 13, color: p.onMint }}>{q.bravo[Math.min(i, q.bravo.length - 1)]}</Text>
          </View>
        </View>
      ) : (
        <>
          <Txt variant="small">{fill(q.progression, { n: i + 1, total: steps.length })}</Txt>
          <View style={{ height: 6, borderRadius: 6, backgroundColor: p.lavender, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length, now: i + 1 }}>
            <Animated.View style={{ width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), height: '100%', backgroundColor: p.primary, borderRadius: 6 }} />
          </View>
        </>
      )}
      {i === 0 ? <Txt variant="muted">{q.intro}</Txt> : i === 1 ? <Txt variant="muted">{ado ? q.introAdo : age !== null ? q.introAdulte : q.intro}</Txt> : null}

      <FadeIn key={step}>
        <View style={{ gap: 14 }}>{body}</View>
      </FadeIn>

      <View style={{ gap: 8, marginTop: 8 }}>
        <Button label={i + 1 === steps.length ? q.terminer : t.common.continuer} onPress={next} icon={i + 1 === steps.length ? 'arrow-right' : undefined} />
        <Button label={t.common.passer} kind="ghost" onPress={skip} />
      </View>
      <Note icon="lock">{q.confidentialite}</Note>
    </Screen>
  );
}
