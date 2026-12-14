import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { RessentiComplet } from '../data/repository.ts';
import { localToday } from '../domain/dates.ts';
import { SYMPTOMES, urgencySignals, type EffetActivites, type Symptome } from '../domain/signals.ts';
import { fill, formatDayMonth } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Choice, Note, Screen, TopBar, Txt } from '../ui/components';
import { PrivateGate } from '../ui/PrivateGate';
import { font, radius } from '../ui/theme';

// Visages pour le curseur de douleur (lisibles sans savoir lire les chiffres).
const FACES = ['😌', '🙂', '😐', '😕', '😣', '😖', '😫'];
const face = (n: number) => FACES[Math.min(FACES.length - 1, Math.floor((n / 10) * (FACES.length - 1) + 0.0001))];

function Ressenti() {
  const s = useSession();
  const { t, lang, repo, palette: p } = s;
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= localToday() ? params.date : localToday();
  const r = t.ressenti;
  const [v, setV] = useState<RessentiComplet>({ date, douleur: null, localisations: [], symptomes: [], effet_activites: null, humeur: null, energie: null, sommeil: null, note: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    repo?.listRessentis().then((all) => {
      const existing = all.find((x) => x.date === date);
      if (existing) setV({ ...existing, note: existing.note ?? '' });
    });
  }, [repo, date]);

  if (!repo) return null;
  const toggle = <T extends string>(list: T[] | undefined, x: T) => (list ?? []).includes(x) ? (list ?? []).filter((y) => y !== x) : [...(list ?? []), x];

  const save = async () => {
    setBusy(true);
    try {
      await repo.saveRessenti({ ...v, note: v.note?.trim() ? v.note.trim() : null });
      s.bump();
      const flux = (await repo.listFlux()).find((f) => f.date === date)?.flux;
      // Niveau 3 : la page d'aide s'affiche immédiatement, sans attendre.
      if (urgencySignals(v, flux).length) router.replace('/aide');
      else router.back();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<TopBar onBack={() => router.back()} backLabel={t.common.fermer} onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{r.eyebrow}</Txt>
      <Txt variant="title">{r.titre}</Txt>
      <Txt variant="muted">
        {formatDayMonth(lang, date)} · {r.sousTitre}
      </Txt>

      <Txt variant="h3">{r.douleur}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 40 }} accessible={false}>
          {face(v.douleur ?? 0)}
        </Text>
        <Txt variant="h2">{v.douleur == null ? t.common.nePasPreciser : fill(r.douleurValeur, { n: v.douleur })}</Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={r.douleur}>
        {Array.from({ length: 11 }, (_, n) => (
          <Pressable
            key={n}
            onPress={() => setV({ ...v, douleur: v.douleur === n ? null : n })}
            accessibilityRole="radio"
            accessibilityLabel={fill(r.douleurValeur, { n })}
            accessibilityState={{ selected: v.douleur === n }}
            style={{
              width: 48,
              height: 48,
              borderRadius: radius.chip,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: v.douleur === n ? p.primary : p.line,
              backgroundColor: v.douleur === n ? p.primary : p.surface,
            }}
          >
            <Text style={{ fontFamily: font.bold, fontSize: 16, color: v.douleur === n ? p.onPrimary : p.ink }}>{n}</Text>
          </Pressable>
        ))}
      </View>

      <Txt variant="h3">{r.localisation}</Txt>
      <Choice
        multiple
        label={r.localisation}
        value={v.localisations ?? []}
        onChange={(x) => setV({ ...v, localisations: toggle(v.localisations, x) })}
        options={[
          { value: 'ventre', label: r.locVentre },
          { value: 'dos', label: r.locDos },
          { value: 'tete', label: r.locTete },
          { value: 'jambes', label: r.locJambes },
          { value: 'seins', label: r.locSeins },
        ]}
      />

      <Txt variant="h3">{r.effet}</Txt>
      <Choice<EffetActivites>
        label={r.effet}
        value={v.effet_activites ?? null}
        onChange={(x) => setV({ ...v, effet_activites: v.effet_activites === x ? null : x })}
        options={[
          { value: 'aucun', label: r.effetAucun },
          { value: 'ralenti', label: r.effetRalenti },
          { value: 'arret', label: r.effetArret },
          { value: 'absence', label: r.effetAbsence },
        ]}
      />

      <Txt variant="h3">{r.humeur}</Txt>
      <Choice
        label={r.humeur}
        value={v.humeur ?? null}
        onChange={(x) => setV({ ...v, humeur: v.humeur === x ? null : x })}
        options={[
          { value: 'bien', label: r.humeurBien },
          { value: 'variable', label: r.humeurVariable },
          { value: 'difficile', label: r.humeurDifficile },
        ]}
      />

      <Txt variant="h3">{r.energie}</Txt>
      <Choice
        label={r.energie}
        value={v.energie ?? null}
        onChange={(x) => setV({ ...v, energie: v.energie === x ? null : x })}
        options={[
          { value: 'bonne', label: r.energieBonne },
          { value: 'moyenne', label: r.energieMoyenne },
          { value: 'faible', label: r.energieFaible },
        ]}
      />

      <Txt variant="h3">{r.sommeil}</Txt>
      <Choice
        label={r.sommeil}
        value={v.sommeil ?? null}
        onChange={(x) => setV({ ...v, sommeil: v.sommeil === x ? null : x })}
        options={[
          { value: 'bon', label: r.sommeilBon },
          { value: 'moyen', label: r.sommeilMoyen },
          { value: 'mauvais', label: r.sommeilMauvais },
        ]}
      />

      <Txt variant="h3">{r.symptomes}</Txt>
      <Choice<Symptome>
        multiple
        label={r.symptomes}
        value={v.symptomes ?? []}
        onChange={(x) => setV({ ...v, symptomes: toggle(v.symptomes, x) })}
        options={SYMPTOMES.map((x) => ({ value: x, label: r.symptomesList[x] }))}
      />

      <Txt variant="h3">{r.note}</Txt>
      <TextInput
        value={v.note ?? ''}
        onChangeText={(x) => setV({ ...v, note: x.slice(0, 300) })}
        placeholder={r.notePlaceholder}
        placeholderTextColor={p.muted}
        multiline
        maxLength={300}
        accessibilityLabel={r.note}
        style={{ minHeight: 96, borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink, backgroundColor: p.surface, textAlignVertical: 'top' }}
      />
      <Txt variant="small">{(v.note ?? '').length} / 300</Txt>

      <Button label={r.ajouter} icon="check" onPress={save} busy={busy} />
      <Note tone="warning" icon="alert-triangle">
        {r.prudence}
      </Note>
    </Screen>
  );
}

export default function RessentiScreen() {
  return (
    <PrivateGate>
      <Ressenti />
    </PrivateGate>
  );
}
