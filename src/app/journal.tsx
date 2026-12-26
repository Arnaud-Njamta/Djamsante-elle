// Journal intime (M11) : dans l'espace protégé, chiffré, jamais envoyé (ni IA, ni étude, ni résumé PDF).
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { JOURNAL_MAX, type EntreeJournal } from '../data/repository.ts';
import { localToday } from '../domain/dates.ts';
import { questionOfDay, writingStreak } from '../domain/journal.ts';
import { isMinor } from '../domain/profile.ts';
import { fill, formatDayMonth } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { useDraft } from '../state/useDraft';
import { DraftNotice } from '../ui/DraftNotice';
import { Button, Card, Choice, Pill, Screen, TopBar, Txt } from '../ui/components';
import { NdopPattern } from '../ui/Illustration';
import { useLayout } from '../ui/layout';
import { FadeIn, PressableScale } from '../ui/motion';
import { PrivateGate } from '../ui/PrivateGate';
import { font, radius } from '../ui/theme';
import { Input } from '../ui/Input';

const HUMEURS = [
  { key: 'rayonnante', emoji: '🤩' },
  { key: 'bien', emoji: '🙂' },
  { key: 'neutre', emoji: '😐' },
  { key: 'fatiguee', emoji: '😴' },
  { key: 'triste', emoji: '😢' },
] as const;
const SAISIE = 'journal';
const emojiOf = (h: string | null) => HUMEURS.find((x) => x.key === h)?.emoji ?? '📝';

function Journal() {
  const s = useSession();
  const { t, lang, repo, profil, palette: p } = s;
  const j = t.journal;
  const L = useLayout();
  const today = localToday();
  const [entries, setEntries] = useState<EntreeJournal[]>([]);
  const [shift, setShift] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [texte, setTexte] = useState('');
  const [humeur, setHumeur] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [useQuestion, setUseQuestion] = useState(false);
  /** Question choisie dans une saisie retrouvée : celle du jour peut avoir changé depuis. */
  const [questionGardee, setQuestionGardee] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ado = isMinor(profil?.annee_naissance ?? null, Number(today.slice(0, 4)));
  const question = questionGardee ?? questionOfDay(ado ? j.questionsAdo : j.questionsAdulte, today, shift);
  const origine = editing ? entries.find((e) => e.id === editing) : undefined;
  const inchange = origine
    ? texte === origine.texte && humeur === origine.humeur && JSON.stringify(tags) === JSON.stringify(origine.etiquettes)
    : !texte.trim() && !humeur && !tags.length;
  const draft = useDraft(SAISIE, { editing, texte, humeur, tags, question: useQuestion ? question : null }, inchange, (d) => {
    setEditing(d.editing);
    setTexte(d.texte);
    setHumeur(d.humeur);
    setTags(d.tags);
    setUseQuestion(d.question !== null);
    setQuestionGardee(d.question);
  });

  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- pas de React Compiler dans ce projet
  const load = useCallback(async () => {
    if (repo) setEntries(await repo.listJournal());
  }, [repo]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement ou resynchronisation asynchrone des données, voulu
    load().catch(() => {});
  }, [load]);

  const streak = useMemo(() => writingStreak(entries.map((e) => e.date), today), [entries, today]);
  if (!repo) return null;

  const reset = () => {
    setEditing(null);
    setTexte('');
    setHumeur(null);
    setTags([]);
    setUseQuestion(false);
    setQuestionGardee(null);
    draft.oublier();
  };
  const save = async () => {
    setBusy(true);
    try {
      const old = origine;
      await draft.flush();
      // Page d'origine supprimée entre-temps : le texte devient une nouvelle page, il n'est jamais perdu.
      await repo.saveJournal({ id: old?.id, date: old?.date ?? today, texte, humeur, etiquettes: tags, question: old ? old.question : useQuestion ? question : null }, SAISIE);
      reset();
      await load();
    } finally {
      setBusy(false);
    }
  };
  const edit = (e: EntreeJournal) => {
    setEditing(e.id);
    setTexte(e.texte);
    setHumeur(e.humeur);
    setTags(e.etiquettes);
  };
  const remove = (e: EntreeJournal) =>
    Alert.alert(j.supprimer, j.supprimerConfirm, [
      { text: t.common.annuler, style: 'cancel' },
      {
        text: t.common.supprimer,
        style: 'destructive',
        onPress: async () => {
          await repo.deleteJournal(e.id);
          if (editing === e.id) reset();
          await load();
        },
      },
    ]);

  // Pages regroupées par mois, les plus récentes d'abord.
  const groups: { key: string; label: string; items: EntreeJournal[] }[] = [];
  for (const e of entries) {
    const key = e.date.slice(0, 7);
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, label: `${t.cycle.mois[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`, items: [] }));
    g.items.push(e);
  }

  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="eyebrow">{j.eyebrow}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{j.titre}</Txt>
      <Txt variant="muted">{j.sousTitre}</Txt>
      {entries.length ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Pill label={entries.length === 1 ? j.page1 : fill(j.pages, { n: entries.length })} />
          {streak > 1 ? <Pill label={`🔥 ${fill(j.serie, { n: streak })}`} tone="period" /> : null}
        </View>
      ) : null}

      {/* Question du jour : touchée, elle devient le début de la page. */}
      {!editing ? (
        <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: p.heroFrom, padding: L.tablet ? 28 : 20, gap: 10 }}>
          <NdopPattern />
          <Txt variant="eyebrow" color={p.heroEyebrow}>
            {j.questionDuJour}
          </Txt>
          <Txt variant="h2" color={p.onHero}>
            {question}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <PressableScale
              onPress={() => setUseQuestion(!useQuestion)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: useQuestion }}
              style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: useQuestion ? '#FFFFFF' : '#FFFFFF22', borderRadius: 999, paddingHorizontal: 14, minHeight: 40 }}
            >
              <Feather name={useQuestion ? 'check' : 'edit-3'} size={15} color={useQuestion ? p.heroFrom : '#FFFFFF'} />
              <Text style={{ fontFamily: font.bold, fontSize: 14, color: useQuestion ? '#4D329C' : '#FFFFFF' }}>{t.journal.nouvelle}</Text>
            </PressableScale>
            <PressableScale onPress={() => {
              setQuestionGardee(null);
              setShift(shift + 1);
            }} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#FFFFFF22', borderRadius: 999, paddingHorizontal: 14, minHeight: 40 }}>
              <Feather name="refresh-cw" size={15} color="#FFFFFF" />
              <Text style={{ fontFamily: font.bold, fontSize: 14, color: '#FFFFFF' }}>{j.autreQuestion}</Text>
            </PressableScale>
          </View>
        </View>
      ) : null}

      <DraftNotice
        visible={draft.retrouve}
        onErase={() => {
          reset();
          void draft.discard();
        }}
      />
      <Card>
        <Txt variant="h3">{j.humeur}</Txt>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }} accessibilityRole="radiogroup">
          {HUMEURS.map((h) => {
            const on = humeur === h.key;
            return (
              <PressableScale
                key={h.key}
                onPress={() => setHumeur(on ? null : h.key)}
                accessibilityRole="radio"
                accessibilityLabel={j.humeurs[h.key]}
                accessibilityState={{ selected: on }}
                pressedScale={0.88}
                containerStyle={{ flex: 1 }}
                style={{ alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 18, backgroundColor: on ? p.lavender : 'transparent', borderWidth: 2, borderColor: on ? p.primary : 'transparent' }}
              >
                <Text style={{ fontSize: L.tablet ? 36 : 28, opacity: humeur && !on ? 0.45 : 1 }}>{h.emoji}</Text>
                <Text style={{ fontFamily: font.bold, fontSize: 12, color: on ? p.primary : p.muted }} numberOfLines={1}>
                  {j.humeurs[h.key]}
                </Text>
              </PressableScale>
            );
          })}
        </View>
        {useQuestion && !editing ? <Txt variant="h3" color={p.primary}>« {question} »</Txt> : null}
        <Input
          value={texte}
          editable={draft.loaded}
          onChangeText={(v) => setTexte(v.slice(0, JOURNAL_MAX))}
          placeholder={j.placeholder}
          placeholderTextColor={p.muted}
          multiline
          maxLength={JOURNAL_MAX}
          accessibilityLabel={j.titre}
          style={{ minHeight: L.tablet ? 220 : 160, borderRadius: radius.chip, padding: 16, backgroundColor: p.paper, fontFamily: font.regular, fontSize: Math.round(17 * L.scale), lineHeight: Math.round(26 * L.scale), color: p.ink, textAlignVertical: 'top' }}
        />
        <Txt variant="small">{fill(j.caracteres, { n: texte.length })}</Txt>
        <Txt variant="h3">{j.etiquettes}</Txt>
        <Choice
          multiple
          value={tags}
          onChange={(x) => setTags(tags.includes(x) ? tags.filter((y) => y !== x) : [...tags, x])}
          options={(Object.keys(j.tags) as (keyof typeof j.tags)[]).map((k) => ({ value: k, label: j.tags[k] }))}
        />
        <Button label={j.enregistrer} icon="book" onPress={save} busy={busy} disabled={!texte.trim()} />
        {editing ? <Button label={j.annuler} kind="ghost" onPress={reset} /> : null}
      </Card>

      {entries.length === 0 ? (
        <Card style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 44 }}>📔</Text>
          <Txt variant="muted" center>
            {j.vide}
          </Txt>
        </Card>
      ) : (
        groups.map((g) => (
          <View key={g.key} style={{ gap: 10 }}>
            <Txt variant="eyebrow" style={{ textTransform: 'capitalize' }}>
              {g.label}
            </Txt>
            {g.items.map((e, k) => (
              <FadeIn key={e.id} index={k}>
                <Card>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Text style={{ fontSize: 30 }}>{emojiOf(e.humeur)}</Text>
                    <View style={{ flex: 1 }}>
                      <Txt variant="h3">{formatDayMonth(lang, e.date)}</Txt>
                      {e.humeur ? <Txt variant="small">{j.humeurs[e.humeur as keyof typeof j.humeurs]}</Txt> : null}
                    </View>
                    <PressableScale onPress={() => edit(e)} accessibilityLabel={j.modifier} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <Feather name="edit-2" size={18} color={p.primary} />
                    </PressableScale>
                    <PressableScale onPress={() => remove(e)} accessibilityLabel={j.supprimer} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <Feather name="trash-2" size={18} color={p.danger} />
                    </PressableScale>
                  </View>
                  {e.question ? <Txt variant="h3" color={p.primary}>« {e.question} »</Txt> : null}
                  <Txt>{e.texte}</Txt>
                  {e.etiquettes.length ? (
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      {e.etiquettes.map((x) => (
                        <Pill key={x} label={j.tags[x as keyof typeof j.tags] ?? x} tone="mint" />
                      ))}
                    </View>
                  ) : null}
                </Card>
              </FadeIn>
            ))}
          </View>
        ))
      )}
    </Screen>
  );
}

export default function JournalScreen() {
  return (
    <PrivateGate>
      <Journal />
    </PrivateGate>
  );
}
