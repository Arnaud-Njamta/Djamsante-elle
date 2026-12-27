import { router } from 'expo-router';
import { View } from 'react-native';
import { articleById, ARTICLES } from '../../content/articles';
import { periodLength } from '../../domain/cycles.ts';
import { diffDays } from '../../domain/dates.ts';
import { fill, formatDayMonth } from '../../i18n/index.ts';
import { DEMONSTRATION } from '../../state/compte';
import { useSession } from '../../state/session';
import { useCycle } from '../../state/useCycle';
import { Button, Card, Grid, Hero, Note, Pill, Screen, Tile, TopBar, Txt } from '../../ui/components';
import { Portrait } from '../../ui/Illustration';
import { useLayout } from '../../ui/layout';
import { CycleRing } from '../../ui/CycleRing';
import { PrivateGate } from '../../ui/PrivateGate';
import { SignalCard } from '../../ui/SignalCard';
import { espaceFor } from '../../community/moderation.ts';
import { visibleMagazine } from '../../content/magazine';
import { QuestionTeaser } from '../../ui/community';
import { SectionTitle } from '../../ui/kit';
import { MagCard } from '../../ui/MagCard';

function salut(h: number, a: { matin: string; apresMidi: string; soir: string }) {
  return h < 12 ? a.matin : h < 18 ? a.apresMidi : a.soir;
}

const SUJET_ARTICLE: Record<string, string> = { cycle: 'phases-cycle', douleurs: 'douleurs-quotidien', corps: 'premieres-regles', hygiene: 'protections' };

function Accueil() {
  const s = useSession();
  const { t, lang, profil } = s;
  const c = useCycle();
  const L = useLayout();
  if (!profil) return null;
  const type = profil.type_profil;
  const nom = profil.pseudo?.trim();
  const article =
    articleById(SUJET_ARTICLE[profil.sujet_interet ?? ''] ?? '') ?? ARTICLES.find((a) => a.profils.includes(type)) ?? ARTICLES[0];
  const last = c.periodes.at(-1);
  const fc = c.forecast;
  const so = t.social;
  const espace = espaceFor(profil.annee_naissance, new Date().getFullYear());
  const mag = visibleMagazine(type === 'adulte');
  const une = mag.find((x) => x.une);
  const reco = mag.filter((x) => x !== une && (type === 'adulte' ? x.audience !== 'ado' : x.audience !== 'adulte')).slice(0, 2);
  const greeting = salut(new Date().getHours(), so.accueil);

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Hero
        eyebrow={t.accueil.eyebrow}
        title={nom ? fill(so.accueil.avecNom, { salut: greeting, nom }) : greeting}
        text={so.accueil.sousTitre}
        art={s.discret ? null : <Portrait variant={type === 'adulte' ? 'femme' : 'jeune'} size={L.tablet ? 150 : 96} bg="#FFFFFF2A" />}
      />

      {s.codeFaible ? (
        <Card>
          <Txt variant="h3">{t.code.faibleTitre}</Txt>
          <Txt variant="muted">{t.code.faibleTexte}</Txt>
          <Button label={t.code.changer} icon="lock" onPress={() => router.push('/changer-code')} />
          <Button label={t.code.plusTard} kind="ghost" onPress={s.ignorerCodeFaible} />
        </Card>
      ) : null}

      {type === 'avant_regles' ? (
        <Card>
          <View style={{ alignItems: 'center' }}>
            <Portrait variant="jeune" size={L.tablet ? 160 : 120} />
          </View>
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
          <View style={{ flexDirection: L.wide ? 'row' : 'column', alignItems: 'center', gap: L.wide ? 36 : 12 }}>
            {c.day && last ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <CycleRing
                  day={c.day}
                  length={fc?.status === 'ok' ? Math.round(fc.moyenne) : 28}
                  sansDuree={profil.masquer_estimation}
                  periodDays={periodLength(last, c.today) ?? 1}
                  forecastFrom={fc?.status === 'ok' ? diffDays(last.date_debut, fc.debut) : undefined}
                  forecastTo={fc?.status === 'ok' ? diffDays(last.date_debut, fc.fin) + 1 : undefined}
                />
                {c.ongoing ? <Pill label={fill(t.accueil.enCours, { n: c.day })} tone="period" /> : null}
              </View>
            ) : (
              <Txt variant="muted">{t.accueil.pasDeDonnees}</Txt>
            )}
            <View style={{ flex: L.wide ? 1 : undefined, alignSelf: 'stretch', gap: 8, justifyContent: 'center' }}>
              {fc?.status === 'ok' ? (
                <>
                  <Txt variant="eyebrow">{t.accueil.prochaines}</Txt>
                  <Txt variant={L.tablet ? 'title' : 'h2'}>{fill(t.accueil.entre, { debut: formatDayMonth(lang, fc.debut), fin: formatDayMonth(lang, fc.fin) })}</Txt>
                  {fc.provisoire ? <Note icon="info">{t.accueil.provisoire}</Note> : <Txt variant="small">{fill(t.accueil.estimation, { n: fc.cyclesUtilises })}</Txt>}
                  {fc.peuFiable ? <Note tone="warning">{t.accueil.peuFiable}</Note> : null}
                </>
              ) : profil.masquer_estimation ? (
                <Txt variant="small">{t.accueil.estimationMasquee}</Txt>
              ) : c.periodes.length ? (
                <Txt variant="small">{t.accueil.pasAssez}</Txt>
              ) : null}
              <View style={{ marginTop: 6 }}>
                <Button label={t.tabs.cycle} kind="secondary" icon="calendar" onPress={() => router.push('/cycle')} />
              </View>
            </View>
          </View>
        </Card>
      )}

      <SignalCard signals={c.signals} />

      {!s.discret && une ? (
        <>
          <SectionTitle title={so.magazine.une} action={so.accueil.voirTout} onAction={() => router.push('/apprendre')} />
          <MagCard item={une} layout="une" />
        </>
      ) : null}

      {DEMONSTRATION && !s.discret && espace ? <QuestionTeaser espace={espace} /> : null}

      {!DEMONSTRATION ? (
        <Card>
          <Txt variant="h2">{so.accueil.communaute}</Txt>
          <Txt variant="muted">{t.compte.accueil}</Txt>
          <Button label={t.compte.accueilBouton} icon="users" onPress={() => router.push('/communaute')} />
        </Card>
      ) : espace ? (
        <Card style={{ backgroundColor: espace === 'ado' ? s.palette.periodSoft : s.palette.mint, borderColor: 'transparent' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Txt variant="eyebrow" color={espace === 'ado' ? s.palette.period : s.palette.onMint}>
                {so.accueil.communaute}
              </Txt>
              <Txt variant="h2">{espace === 'ado' ? so.heroAdo.titre : so.heroAdulte.titre}</Txt>
              <Txt variant="muted">{espace === 'ado' ? so.accueil.communauteAdo : so.accueil.communauteAdulte}</Txt>
            </View>
            {!s.discret ? <Portrait variant={espace === 'ado' ? 'jeune' : 'femme'} size={L.tablet ? 110 : 78} bg={s.palette.surface} /> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button label={so.accueil.voirVoix} icon="message-square" onPress={() => router.push('/communaute')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={so.accueil.voirCercles} kind="secondary" icon="circle" onPress={() => router.push({ pathname: '/communaute', params: { vue: 'cercles' } })} />
            </View>
          </View>
        </Card>
      ) : null}

      <SectionTitle title={so.accueil.outils} />
      <Grid cols={L.wide ? 3 : 2}>
        <Tile icon="edit-3" title={t.accueil.ressenti} subtitle={t.accueil.ressentiSous} onPress={() => router.push('/ressenti')} />
        <Tile icon="book" title={t.accueil.journal} subtitle={t.accueil.journalSous} onPress={() => router.push('/journal')} />
        {type !== 'avant_regles' ? <Tile icon="bar-chart-2" title={t.accueil.stats} subtitle={t.accueil.statsSous} onPress={() => router.push('/statistiques')} /> : null}
        <Tile icon="message-circle" title={t.accueil.question} subtitle={t.accueil.questionSous} onPress={() => router.push('/assistant')} />
        <Tile icon="book-open" title={t.accueil.comprendre} subtitle={t.accueil.comprendreSous} onPress={() => router.push('/apprendre')} />
        <Tile icon="phone-call" title={t.accueil.aide} subtitle={t.accueil.aideSous} onPress={() => router.push('/aide')} tone="danger" />
      </Grid>

      <SectionTitle title={so.accueil.recommandations} action={so.accueil.voirTout} onAction={() => router.push('/apprendre')} />
      <Grid cols={L.wide ? 2 : 1}>
        <Card fill onPress={() => router.push(`/article/${article.id}`)} label={article.titre[lang]}>
          <Pill label={fill(t.apprendre.lecture, { n: article.minutes })} />
          <Txt variant="h2">{article.titre[lang]}</Txt>
          <Txt variant="muted">{article.resume[lang]}</Txt>
          <Txt variant="h3" color={s.palette.primary}>
            {t.accueil.lireArticle} →
          </Txt>
        </Card>
        {!s.discret && reco[0] ? <MagCard item={reco[0]} /> : null}
      </Grid>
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
