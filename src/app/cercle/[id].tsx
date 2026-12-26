// Un cercle thématique : présentation, règles, publications associées, partager dans ce cercle.
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { cercleById, community } from '../../community/api.ts';
import { espaceFor } from '../../community/moderation.ts';
import { useSession } from '../../state/session';
import { Button, Screen, TopBar, Txt } from '../../ui/components';
import { NdopPattern } from '../../ui/Illustration';
import { useLayout } from '../../ui/layout';
import { FadeIn } from '../../ui/motion';
import { PostCard } from '../../ui/PostCard';
import { PrivateGate } from '../../ui/PrivateGate';
import { EmptyState, RemoteView, useRemote } from '../../ui/states';
import { font } from '../../ui/theme';
import { usePostActions } from '../../ui/usePostActions';
import { DemoBanner } from '../../ui/DemoBanner';

function CercleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useSession();
  const { t, profil } = s;
  const so = t.social;
  const L = useLayout();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const c = cercleById(id ?? '');
  // Un cercle de l'autre espace n'existe pas pour cette utilisatrice.
  const ok = !!c && !!espace && c.espaces.includes(espace);
  const feed = useRemote(() => (ok ? community.feed(espace!, { cercle: c!.id }) : Promise.resolve([])), [id, espace]);
  const acts = usePostActions(feed.reload);
  useFocusEffect(
    useCallback(() => {
      feed.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  if (!ok)
    return (
      <Screen header={<TopBar onBack={() => router.back()} />}>
        <EmptyState emoji="🔒" title={so.detail.introuvable} />
      </Screen>
    );
  const txt = so.cercles[c.id];
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <LinearGradient colors={[c.couleur, c.couleur + 'CC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: L.tablet ? 30 : 22, overflow: 'hidden', gap: 8 }}>
        <NdopPattern opacity={0.1} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ width: L.tablet ? 84 : 64, height: L.tablet ? 84 : 64, borderRadius: 24, backgroundColor: '#FFFFFF2E', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: L.tablet ? 42 : 32 }}>{c.emoji}</Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="eyebrow" color="#FFFFFFCC">
              {so.cercle.eyebrow} · {espace === 'ado' ? t.communaute.espaceAdo : t.communaute.espaceAdulte}
            </Txt>
            <Txt variant={L.tablet ? 'big' : 'title'} color="#FFFFFF">
              {txt.titre}
            </Txt>
          </View>
        </View>
        <Txt color="#FFFFFFEE">{txt.description}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
          {[c.pro ? so.cercle.proRepond : null, so.cercle.modere].filter(Boolean).map((x) => (
            <View key={x} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF26', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Feather name={x === so.cercle.modere ? 'shield' : 'check-circle'} size={13} color="#FFFFFF" />
              <Text style={{ fontFamily: font.bold, fontSize: 12, color: '#FFFFFF' }}>{x}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>
      <DemoBanner />
      <Txt variant="small">{so.cercle.regles}</Txt>
      <Button label={so.cercle.partagerIci} icon="feather" onPress={() => router.push({ pathname: '/publier', params: { cercle: c.id } })} />
      <RemoteView r={feed} skeleton={2}>
        {(list) =>
          !list.filter((x) => !acts.hidden.has(x.id)).length ? (
            <EmptyState emoji={c.emoji} title={so.cercle.vide} text={so.cercle.videTexte} />
          ) : (
            list
              .filter((x) => !acts.hidden.has(x.id))
              .map((x, i) => (
                <FadeIn key={x.id} index={Math.min(i, 6)}>
                  <PostCard post={x} onOpen={() => router.push(`/publication/${x.id}`)} onReact={(r) => community.react(x.id, r).then(feed.reload).catch(() => {})} saved={acts.saved.has(x.id)} onSave={acts.saved.available ? acts.onSave(x.id) : undefined} onMore={() => acts.open(x)} />
                </FadeIn>
              ))
          )
        }
      </RemoteView>
      {acts.sheet}
    </Screen>
  );
}

export default function Cercle() {
  return (
    <PrivateGate>
      <CercleScreen />
    </PrivateGate>
  );
}
