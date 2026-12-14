import { router } from 'expo-router';
import { View } from 'react-native';
import { articleById, ARTICLES } from '../../content/articles';
import { periodLength } from '../../domain/cycles.ts';
import { diffDays } from '../../domain/dates.ts';
import { fill, formatDayMonth } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { useCycle } from '../../state/useCycle';
import { Button, Card, Hero, Note, Pill, Screen, Tile, TopBar, Txt } from '../../ui/components';
import { CycleRing } from '../../ui/CycleRing';
import { PrivateGate } from '../../ui/PrivateGate';
import { SignalCard } from '../../ui/SignalCard';

const SUJET_ARTICLE: Record<string, string> = { cycle: 'phases-cycle', douleurs: 'douleurs-quotidien', corps: 'premieres-regles', hygiene: 'protections' };

function Accueil() {
  const s = useSession();
  const { t, lang, profil } = s;
  const c = useCycle();
  if (!profil) return null;
  const type = profil.type_profil;
  const nom = profil.pseudo?.trim();
  const article =
    articleById(SUJET_ARTICLE[profil.sujet_interet ?? ''] ?? '') ?? ARTICLES.find((a) => a.profils.includes(type)) ?? ARTICLES[0];
  const last = c.periodes.at(-1);
  const fc = c.forecast;

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Hero eyebrow={t.accueil.eyebrow} title={nom ? fill(t.accueil.bonjour, { nom }) : t.accueil.bonjourSansNom} text={t.accueil.sousTitre} />

      {type === 'avant_regles' ? (
        <Card>
          <Pill label={t.profil.types.avant_regles} tone="mint" />
          <Txt>{t.accueil.avantRegles}</Txt>
          <Button
            label={t.accueil.premieresArrivees}
            kind="secondary"
            onPress={async () => {
              const year = new Date().getFullYear();
              const age = profil.annee_naissance ? year - profil.annee_naissance : null;
              await s.saveProfil({ ...profil, premieres_regles: 'oui', type_profil: age !== null && age >= 18 ? 'adulte' : age !== null ? 'adolescente' : 'neutre' });
              router.push('/cycle');
            }}
          />
        </Card>
      ) : type === 'neutre' ? (
        <Card>
          <Txt>{t.accueil.neutre}</Txt>
          <Button label={t.tabs.profil} kind="secondary" onPress={() => router.push('/profil')} />
        </Card>
      ) : (
        <Card>
          {c.day && last ? (
            <>
              <CycleRing
                day={c.day}
                length={fc?.status === 'ok' ? Math.round(fc.moyenne) : 28}
                periodDays={periodLength(last, c.today) ?? 1}
                forecastFrom={fc?.status === 'ok' ? diffDays(last.date_debut, fc.debut) : undefined}
                forecastTo={fc?.status === 'ok' ? diffDays(last.date_debut, fc.fin) + 1 : undefined}
              />
              {c.ongoing ? <Pill label={fill(t.accueil.enCours, { n: c.day })} tone="period" /> : null}
            </>
          ) : (
            <Txt variant="muted">{t.accueil.pasDeDonnees}</Txt>
          )}
          {fc?.status === 'ok' ? (
            <>
              <Txt variant="h3">{t.accueil.prochaines}</Txt>
              <Txt variant="h2">{fill(t.accueil.entre, { debut: formatDayMonth(lang, fc.debut), fin: formatDayMonth(lang, fc.fin) })}</Txt>
              <Txt variant="small">{fill(t.accueil.estimation, { n: fc.cyclesUtilises })}</Txt>
              {fc.peuFiable ? <Note tone="warning">{t.accueil.peuFiable}</Note> : null}
            </>
          ) : c.periodes.length ? (
            <Txt variant="small">{t.accueil.pasAssez}</Txt>
          ) : null}
          <Button label={t.tabs.cycle} kind="secondary" icon="calendar" onPress={() => router.push('/cycle')} />
        </Card>
      )}

      <SignalCard signals={c.signals} />

      <Txt variant="h2" style={{ marginTop: 8 }}>
        {t.accueil.pourToi}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Tile icon="edit-3" title={t.accueil.ressenti} subtitle={t.accueil.ressentiSous} onPress={() => router.push('/ressenti')} />
        <Tile icon="message-circle" title={t.accueil.question} subtitle={t.accueil.questionSous} onPress={() => router.push('/assistant')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Tile icon="book-open" title={t.accueil.comprendre} subtitle={t.accueil.comprendreSous} onPress={() => router.push('/apprendre')} />
        <Tile icon="phone-call" title={t.accueil.aide} subtitle={t.accueil.aideSous} onPress={() => router.push('/aide')} tone="danger" />
      </View>

      <Txt variant="h2" style={{ marginTop: 8 }}>
        {t.accueil.aDecouvrir}
      </Txt>
      <Card onPress={() => router.push(`/article/${article.id}`)} label={article.titre[lang]}>
        <Pill label={fill(t.apprendre.lecture, { n: article.minutes })} />
        <Txt variant="h2">{article.titre[lang]}</Txt>
        <Txt variant="muted">{article.resume[lang]}</Txt>
        <Txt variant="h3" color={s.palette.primary}>
          {t.accueil.lireArticle} →
        </Txt>
      </Card>
      <Note icon="info">{t.common.remplacePas}</Note>
    </Screen>
  );
}

export default function AccueilTab() {
  return (
    <PrivateGate>
      <Accueil />
    </PrivateGate>
  );
}
