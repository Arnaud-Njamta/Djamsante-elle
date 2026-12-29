// Communauté (M12) : « Les voix », « Cercles », « On en parle ? ». Deux espaces étanches selon l'âge,
// pensés chacun pour leur public : ludique et très protégé pour les 13-17 ans, sobre pour les adultes.
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { CercleCard, CommunityHero, QuestionTeaser } from '../../ui/community';
import { Text, View } from 'react-native';
import { cerclesFor, community, NATURES, type Nature, type ProfilCommunaute } from '../../community/api.ts';
import { espaceFor, type Espace } from '../../community/moderation.ts';
import { useCommunityProfile } from '../../state/communityProfile';
import { choisirProfilDemo, DEMONSTRATION } from '../../state/compte';
import { useSession } from '../../state/session';
import { EspaceEnLigne } from '../../ui/EspaceEnLigne';
import { Pile } from '../../ui/compte';
import { ListeSalons } from '../../ui/ListeSalons';
import { PUBLIQUE } from '../../version.ts';
import { CommunityProfileForm } from '../../ui/CommunityProfileForm';
import { Button, Card, Grid, IconButton, Note, Screen, TopBar, Txt } from '../../ui/components';

import { CheckRow, Chip, HScroll, Segmented } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { FadeIn } from '../../ui/motion';
import { PostCard } from '../../ui/PostCard';
import { PrivateGate } from '../../ui/PrivateGate';
import { EmptyState, RemoteView, useRemote } from '../../ui/states';
import { font } from '../../ui/theme';
import { usePostActions } from '../../ui/usePostActions';
import { DemoBanner } from '../../ui/DemoBanner';

type Vue = 'voix' | 'salons' | 'cercles' | 'question';

/** Première visite : la charte, puis le profil (pseudo, avatar, visibilité). */
function Onboarding({ espace, onSave }: { espace: Espace; onSave: (p: ProfilCommunaute) => Promise<void> }) {
  const { t, palette: p } = useSession();
  const s = t.social;
  const [ok, setOk] = useState(false);
  const [step, setStep] = useState<'charte' | 'profil'>('charte');
  if (step === 'charte')
    return (
      <Card>
        <Txt variant="h2">{s.charte.titre}</Txt>
        {(['un', 'deux', 'trois', 'quatre'] as const).map((k, i) => (
          <View key={k} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.extrabold, color: p.primary }}>{i + 1}</Text>
            </View>
            <Txt style={{ flex: 1 }}>{s.charte.points[k]}</Txt>
          </View>
        ))}
        <Note icon="shield">{espace === 'ado' ? s.securiteAdo : s.securiteAdulte}</Note>
        <CheckRow checked={ok} onChange={setOk} label={s.charte.accepte} />
        <Button label={s.charte.suivant} icon="arrow-right" disabled={!ok} onPress={() => setStep('profil')} />
      </Card>
    );
  return (
    <Card>
      <Txt variant="h2">{t.communaute.profilTitre}</Txt>
      <CommunityProfileForm espace={espace} initial={null} onSave={onSave} cta={t.communaute.commencer} />
    </Card>
  );
}

function Voix({ espace }: { espace: Espace }) {
  const { t } = useSession();
  const s = t.social;
  const [nature, setNature] = useState<Nature | null>(null);
  const feed = useRemote(() => community.feed(espace, { nature }), [espace, nature]);
  const mine = useRemote(() => community.mine(), [espace]);
  const reload = () => {
    feed.reload();
    mine.reload();
  };
  const acts = usePostActions(reload);
  useFocusEffect(
    useCallback(() => {
      feed.reload();
      mine.reload();
      acts.saved.reload();
      acts.hidden.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  const pending = (mine.data ?? []).filter((x) => x.statut === 'en_attente' && x.type === 'publication');
  const react = (id: string) => (r: Parameters<typeof community.react>[1]) => community.react(id, r).then(feed.reload).catch(() => {});
  return (
    <Pile>
      <HScroll>
        <Chip label={s.tout} on={!nature} onPress={() => setNature(null)} />
        {NATURES.map((n) => (
          <Chip key={n} label={s.natures[n]} on={nature === n} onPress={() => setNature(n)} emoji={n === 'temoignage' ? '💬' : n === 'question' ? '❓' : '💡'} />
        ))}
      </HScroll>
      {pending.map((x) => (
        <PostCard key={x.id} post={x} onOpen={() => router.push(`/publication/${x.id}`)} onMore={() => acts.open(x)} />
      ))}
      <RemoteView r={feed} skeleton={3}>
        {(list) => {
          const visible = list.filter((x) => !acts.hidden.has(x.id));
          if (!visible.length) return <EmptyState emoji="💬" title={s.videVoix} text={s.videVoixTexte} action={s.actions.partager} icon="feather" onAction={() => router.push('/publier')} />;
          return visible.map((x, i) => (
            <FadeIn key={x.id} index={Math.min(i, 6)}>
              <PostCard post={x} onOpen={() => router.push(`/publication/${x.id}`)} onReact={react(x.id)} saved={acts.saved.has(x.id)} onSave={acts.saved.available ? acts.onSave(x.id) : undefined} onMore={() => acts.open(x)} />
            </FadeIn>
          ));
        }}
      </RemoteView>
      {acts.sheet}
    </Pile>
  );
}

function Cercles({ espace }: { espace: Espace }) {
  const L = useLayout();
  return (
    <Grid cols={L.wide ? 2 : 1}>
      {cerclesFor(espace).map((c) => (
        <CercleCard key={c.id} c={c} onPress={() => router.push(`/cercle/${c.id}`)} />
      ))}
    </Grid>
  );
}

function Communaute() {
  const s = useSession();
  const { t, profil } = s;
  const so = t.social;
  const params = useLocalSearchParams<{ vue?: Vue }>();
  const [vue, setVue] = useState<Vue>(params.vue === 'salons' || params.vue === 'cercles' || params.vue === 'question' ? params.vue : 'voix');
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const profilDemo = cp.profil;
  useEffect(() => {
    if (profilDemo) choisirProfilDemo({ nom: profilDemo.pseudo, avatar: profilDemo.avatar, couleur: profilDemo.couleur });
  }, [profilDemo]);

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      {espace ? <CommunityHero espace={espace} /> : null}
      <DemoBanner />

      {!espace ? (
        <EmptyState emoji="🔒" title={t.tabs.communaute} text={t.communaute.pasAcces} action={t.tabs.profil} icon="user" onAction={() => router.push('/profil')} />
      ) : !cp.loaded ? null : !cp.profil ? (
        <Onboarding espace={espace} onSave={cp.save} />
      ) : (
        <Pile>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Button label={so.actions.partager} icon="feather" onPress={() => router.push('/publier')} />
            </View>
            <IconButton icon="bookmark" label={so.actions.enregistrees} onPress={() => router.push('/enregistrements')} />
            <IconButton icon="user" label={so.actions.monProfil} onPress={() => router.push('/profil-communaute')} />
          </View>
          <Segmented<Vue>
            value={vue}
            onChange={setVue}
            tone={espace === 'adulte' ? 'teal' : 'primary'}
            options={[
              { value: 'voix', label: so.vues.voix, icon: 'message-square' },
              ...(espace === 'adulte' ? [{ value: 'salons' as const, label: t.echanges.onglets.salons, icon: 'users' as const }] : []),
              { value: 'cercles', label: so.vues.cercles, icon: 'circle' },
              { value: 'question', label: so.vues.question, icon: 'help-circle' },
            ]}
          />
          <Note icon="shield">{espace === 'ado' ? so.securiteAdo : so.securiteAdulte}</Note>
          {vue === 'voix' ? <Voix espace={espace} /> : vue === 'salons' && espace === 'adulte' ? <ListeSalons /> : vue === 'cercles' ? <Cercles espace={espace} /> : <QuestionTeaser espace={espace} />}
        </Pile>
      )}
    </Screen>
  );
}

export default function CommunauteTab() {
  if (PUBLIQUE) return <Redirect href="/accueil" />;
  return (
    <PrivateGate>
      {DEMONSTRATION ? <Communaute /> : <EspaceEnLigne />}
    </PrivateGate>
  );
}
