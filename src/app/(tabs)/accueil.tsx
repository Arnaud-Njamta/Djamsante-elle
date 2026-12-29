import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { View } from 'react-native';
import { articleById, ARTICLES } from '../../content/articles';
import { dernierRecit } from '../../domain/recit.ts';
import { fill } from '../../i18n/index.ts';
import { DEMONSTRATION } from '../../state/compte';
import { useSession } from '../../state/session';
import { useCycle } from '../../state/useCycle';
import { Button, Card, Grid, Note, Pill, Screen, Tile, TopBar, Txt } from '../../ui/components';
import { Portrait } from '../../ui/Illustration';
import { useLayout } from '../../ui/layout';
import { CycleVivant, SceneFond, TEINTES } from '../../ui/CycleVivant';
import { MomentDuJour } from '../../ui/MomentDuJour';
import { SuiviNotes } from '../../ui/SuiviNotes';
import { PrivateGate } from '../../ui/PrivateGate';
import { SignalCard } from '../../ui/SignalCard';
import { espaceFor } from '../../community/moderation.ts';
import { visibleMagazine } from '../../content/magazine';
import { QuestionTeaser } from '../../ui/community';
import { SectionTitle } from '../../ui/kit';
import { PUBLIQUE } from '../../version.ts';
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
  const so = t.social;
  const espace = espaceFor(profil.annee_naissance, new Date().getFullYear());
  const mag = visibleMagazine(type === 'adulte');
  const une = mag.find((x) => x.une);
  const reco = mag.filter((x) => x !== une && (type === 'adulte' ? x.audience !== 'ado' : x.audience !== 'adulte')).slice(0, 2);
  const recit = dernierRecit(c);
  const suspendue = profil.situation === 'grossesse' || profil.situation === 'apres_naissance';
  // Même geste que dans le calendrier : début ou fin des règles aujourd'hui.
  const noterRegles = async () => {
    if (!s.repo) return;
    try {
      const p = c.ongoing;
      await s.repo.savePeriode(p ? { id: p.id, date_debut: p.date_debut, date_fin: c.today } : { date_debut: c.today, date_fin: null, en_cours: true });
      s.bump();
    } catch {
      // Chevauchement avec des règles déjà notées : le calendrier explique et permet de corriger.
      router.push('/cycle');
    }
  };
  const greeting = salut(new Date().getHours(), so.accueil);

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Txt variant={L.tablet ? 'big' : 'title'}>{nom && !s.discret ? fill(so.accueil.avecNom, { salut: greeting, nom }) : greeting}</Txt>
          <Txt variant="muted">{so.accueil.sousTitre}</Txt>
        </View>
      </View>

      {s.codeFaible ? (
        <Card>
          <Txt variant="h3">{t.code.faibleTitre}</Txt>
          <Txt variant="muted">{t.code.faibleTexte}</Txt>
          <Button label={t.code.changer} icon="lock" onPress={() => router.push('/changer-code')} />
          <Button label={t.code.plusTard} kind="ghost" onPress={s.ignorerCodeFaible} />
        </Card>
      ) : null}

      {type === 'avant_regles' ? (
        <View style={{ gap: 12 }}>
        <SceneFond scene="folliculaire" height={L.tablet ? 340 : 230} />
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
        </View>
      ) : type === 'neutre' ? (
        <Card>
          <Txt>{t.accueil.neutre}</Txt>
          <Button label={t.tabs.profil} kind="secondary" onPress={() => router.push('/profil')} />
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          <CycleVivant c={c} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {suspendue ? null : (
              <View style={{ flex: 1 }}>
                <Button label={c.ongoing ? t.cycle.finRegles : t.cycle.debutRegles} icon={c.ongoing ? 'check-circle' : 'droplet'} onPress={noterRegles} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Button label={t.cycle.noterRessenti} kind="secondary" icon="edit-3" onPress={() => router.push('/ressenti')} />
            </View>
          </View>
          {profil.masquer_estimation ? <Txt variant="small">{t.accueil.estimationMasquee}</Txt> : null}
          <SuiviNotes c={c} />
        </View>
      )}

      <MomentDuJour c={c} />

      {recit?.recent && !suspendue ? (
        <SceneFond scene="ovulation" style={{ minHeight: s.discret ? undefined : 330, justifyContent: 'flex-end' }}>
          <LinearGradient colors={[`${TEINTES.ovulation}00`, `${TEINTES.ovulation}E0`, TEINTES.ovulation]} locations={[0, 0.5, 1]} style={{ padding: 20, paddingTop: 60, gap: 4 }}>
            <Txt variant="eyebrow" color="#FFFFFF">
              {t.moment.recit.carteSur}
            </Txt>
            <Txt variant="title" color="#FFFFFF">
              {t.moment.recit.carteTitre}
            </Txt>
            <Txt color="#FFF3EA">{fill(t.moment.recit.carteTexte, { n: recit.duree })}</Txt>
            <View style={{ marginTop: 10 }}>
              <Button label={t.moment.recit.ouvrir} kind="light" icon="play" onPress={() => router.push('/recit')} />
            </View>
          </LinearGradient>
        </SceneFond>
      ) : null}

      <SignalCard signals={c.signals} />

      {!s.discret && une ? (
        <>
          <SectionTitle title={so.magazine.une} action={so.accueil.voirTout} onAction={() => router.push('/apprendre')} />
          <MagCard item={une} layout="une" />
        </>
      ) : null}

      {DEMONSTRATION && !PUBLIQUE && !s.discret && espace ? <QuestionTeaser espace={espace} /> : null}

      {PUBLIQUE ? null : !DEMONSTRATION ? (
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
        <Tile icon={s.discret ? 'bookmark' : 'shield'} title={s.discret ? t.securite.discret : t.securite.titre} subtitle={s.discret ? t.securite.discretSous : t.securite.tuile} onPress={() => router.push('/securite')} />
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
