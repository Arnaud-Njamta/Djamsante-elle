import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import type { RessentiComplet } from '../data/repository.ts';
import { localToday } from '../domain/dates.ts';
import { SYMPTOMES, urgencySignals, type EffetActivites, type Symptome } from '../domain/signals.ts';
import { formatDayMonth } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { useDraft } from '../state/useDraft';
import { DraftNotice } from '../ui/DraftNotice';
import { Button, Choice, Grid, Note, Screen, Section, TopBar, Txt } from '../ui/components';
import { PainSlider } from '../ui/PainSlider';
import { PrivateGate } from '../ui/PrivateGate';
import { font, radius } from '../ui/theme';
import { Input } from '../ui/Input';

function Ressenti() {
  const s = useSession();
  const { t, lang, repo, palette: p } = s;
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= localToday() ? params.date : localToday();
  const r = t.ressenti;
  const vide: RessentiComplet = { date, douleur: null, localisations: [], symptomes: [], effet_activites: null, humeur: null, energie: null, sommeil: null, note: '' };
  const [v, setV] = useState<RessentiComplet>(vide);
  /** Ce qui est déjà enregistré pour ce jour ; null tant que la lecture n'est pas finie. */
  const [base, setBase] = useState<RessentiComplet | null>(null);
  const saisie = `ressenti:${date}`;
  const draft = useDraft(saisie, v, JSON.stringify(v) === JSON.stringify(base), setV, base?.date === date);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    repo?.listRessentis().then((all) => {
      const existing = all.find((x) => x.date === date);
      const depart = existing ? { ...existing, note: existing.note ?? '' } : vide;
      setV(depart);
      setBase(depart);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- « vide » ne dépend que de la date
  }, [repo, date]);

  if (!repo) return null;
  const toggle = <T extends string>(list: T[] | undefined, x: T) => (list ?? []).includes(x) ? (list ?? []).filter((y) => y !== x) : [...(list ?? []), x];

  const save = async () => {
    setBusy(true);
    try {
      await draft.flush();
      await repo.saveRessenti({ ...v, note: v.note?.trim() ? v.note.trim() : null }, saisie);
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

      <DraftNotice
        visible={draft.retrouve}
        onErase={() => {
          setV(base ?? vide);
          void draft.discard();
        }}
      />
      <Section title={r.douleur}>
        <PainSlider value={v.douleur ?? null} onChange={(n) => setV({ ...v, douleur: n })} />
      </Section>

      <Grid>
        <Section title={r.localisation}>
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
        </Section>
        <Section title={r.effet}>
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
        </Section>
        <Section title={r.humeur}>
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
        </Section>
        <Section title={r.energie}>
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
        </Section>
        <Section title={r.sommeil}>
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
        </Section>
        <Section title={r.symptomes}>
        <Choice<Symptome>
          multiple
          label={r.symptomes}
          value={v.symptomes ?? []}
          onChange={(x) => setV({ ...v, symptomes: toggle(v.symptomes, x) })}
          options={SYMPTOMES.map((x) => ({ value: x, label: r.symptomesList[x] }))}
        />
        </Section>
      </Grid>

      <Txt variant="h3">{r.note}</Txt>
      <Input
        value={v.note ?? ''}
        editable={draft.loaded}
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
