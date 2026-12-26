// Profil communautaire : ce que les autres voient (et ne verront jamais), mes publications et leur statut,
// mes enregistrements, mes brouillons. Modifier ou quitter à tout moment.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { community } from '../community/api.ts';
import { espaceFor } from '../community/moderation.ts';
import type { BrouillonLocal } from '../data/repository.ts';
import { useCommunityProfile } from '../state/communityProfile';
import { useSession } from '../state/session';
import { CommunityProfileForm } from '../ui/CommunityProfileForm';
import { Button, Card, Note, Pill, Screen, TopBar, Txt } from '../ui/components';
import { ActionSheet, Avatar, Segmented } from '../ui/kit';
import { useLayout } from '../ui/layout';
import { PostCard } from '../ui/PostCard';
import { PrivateGate } from '../ui/PrivateGate';
import { SavedList } from '../ui/SavedList';
import { EmptyState, RemoteView, useRemote } from '../ui/states';
import { font } from '../ui/theme';
import { usePostActions } from '../ui/usePostActions';
import { DemoBanner } from '../ui/DemoBanner';

type Onglet = 'publications' | 'enregistrees' | 'brouillons';

function ProfilCommunaute() {
  const s = useSession();
  const { t, profil, palette: p, repo } = s;
  const so = t.social;
  const L = useLayout();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const [edit, setEdit] = useState(false);
  const [onglet, setOnglet] = useState<Onglet>('publications');
  const [quit, setQuit] = useState(false);
  const [drafts, setDrafts] = useState<BrouillonLocal[]>([]);
  const mine = useRemote(() => community.mine(), []);
  const acts = usePostActions(mine.reload);
  useFocusEffect(
    useCallback(() => {
      mine.reload();
      repo?.listBrouillons().then(setDrafts).catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [repo]),
  );
  if (!espace || !cp.loaded) return null;
  const header = <TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />;
  if (!cp.profil)
    return (
      <Screen header={header}>
        <EmptyState emoji="🌱" title={so.profil.titre} action={t.communaute.commencer} onAction={() => router.replace('/communaute')} />
      </Screen>
    );
  const pr = cp.profil;
  const shown = pr.public ? (espace === 'adulte' && pr.nomReel ? pr.nomReel : pr.pseudo) : t.communaute.anonyme;

  return (
    <Screen header={header}>
      <Txt variant="eyebrow">{espace === 'ado' ? t.communaute.espaceAdo : t.communaute.espaceAdulte}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{so.profil.titre}</Txt>
      <DemoBanner />
      {edit ? (
        <Card>
          <CommunityProfileForm
            espace={espace}
            initial={pr}
            onSave={async (x) => {
              await cp.save(x);
              setEdit(false);
            }}
            cta={t.communaute.enregistrer}
          />
        </Card>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Avatar emoji={pr.public ? pr.avatar : '🌙'} color={pr.public ? pr.couleur : '#6B6580'} size={L.tablet ? 96 : 76} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 26 : 22, color: p.ink }}>{shown}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Pill label={pr.public ? t.communaute.profilPublic : t.communaute.profilPrive} tone={pr.public ? 'mint' : 'lavender'} />
              </View>
            </View>
          </View>
          {pr.public && pr.bio ? <Txt>{pr.bio}</Txt> : null}
          <View style={{ backgroundColor: p.paper, borderRadius: 16, padding: 14, gap: 6 }}>
            <Txt variant="h3">{so.profil.voient}</Txt>
            <Txt variant="muted">{pr.public ? so.profil.voientPseudo : so.profil.voientAnonyme}</Txt>
            <Txt variant="small" color={p.teal}>
              🔒 {so.profil.jamais}
            </Txt>
          </View>
          {espace === 'ado' ? <Note icon="shield">{t.communaute.nomReelAdo}</Note> : null}
          <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: 10 }}>
            <View style={{ flex: L.wide ? 1 : undefined }}>
              <Button label={so.profil.modifier} kind="secondary" icon="edit-3" onPress={() => setEdit(true)} />
            </View>
            <View style={{ flex: L.wide ? 1 : undefined }}>
              <Button label={so.profil.quitter} kind="ghost" icon="log-out" onPress={() => setQuit(true)} />
            </View>
          </View>
        </Card>
      )}

      <Segmented<Onglet>
        value={onglet}
        onChange={setOnglet}
        options={[
          { value: 'publications', label: so.profil.onglets.publications, icon: 'message-square' },
          { value: 'enregistrees', label: so.profil.onglets.enregistrees, icon: 'bookmark' },
          { value: 'brouillons', label: so.profil.onglets.brouillons, icon: 'edit' },
        ]}
      />
      {onglet === 'publications' ? (
        <RemoteView r={mine} skeleton={1}>
          {(list) =>
            !list.length ? (
              <EmptyState emoji="✍🏾" title={so.profil.videPublications} action={so.actions.partager} icon="feather" onAction={() => router.push('/publier')} />
            ) : (
              list.map((x) => <PostCard key={x.id} post={x} onOpen={x.statut === 'retire' ? undefined : () => router.push(`/publication/${x.id}`)} onMore={x.statut === 'retire' ? undefined : () => acts.open(x)} />)
            )
          }
        </RemoteView>
      ) : onglet === 'enregistrees' ? (
        <>
          <Txt variant="small">🔒 {so.profil.enregistreesTexte}</Txt>
          <SavedList espace={espace} />
        </>
      ) : !drafts.length ? (
        <EmptyState emoji="📝" title={so.profil.videBrouillons} />
      ) : (
        <>
          <Txt variant="small">🔒 {so.publier.brouillonOk}</Txt>
          {drafts.map((b) => (
            <Card key={b.id} onPress={() => router.push('/publier')} label={b.texte.slice(0, 60)}>
              <Pill label={so.natures[(b.nature as 'astuce') in so.natures ? (b.nature as 'astuce') : 'astuce']} />
              {b.titre ? <Txt variant="h3">{b.titre}</Txt> : null}
              <Txt>{b.texte.length > 180 ? `${b.texte.slice(0, 170).trim()}…` : b.texte}</Txt>
              <Txt variant="small" color={p.primary}>
                {so.publier.reprendre} →
              </Txt>
            </Card>
          ))}
        </>
      )}
      {acts.sheet}
      <ActionSheet
        visible={quit}
        title={so.profil.quitterTexte}
        onClose={() => setQuit(false)}
        actions={[
          {
            label: so.profil.quitter,
            icon: 'log-out',
            tone: 'danger',
            onPress: async () => {
              await cp.leave();
              router.replace('/communaute');
            },
          },
        ]}
      />
    </Screen>
  );
}

export default function ProfilCommunauteScreen() {
  return (
    <PrivateGate>
      <ProfilCommunaute />
    </PrivateGate>
  );
}
