// Communauté (M12) : deux espaces séparés par âge, profil public ou privé, publications modérées.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { community, RUBRIQUES, type Publication, type Rubrique } from '../../community/api.ts';
import { espaceFor } from '../../community/moderation.ts';
import { useCommunityProfile } from '../../state/communityProfile';
import { useSession } from '../../state/session';
import { CommunityProfileForm } from '../../ui/CommunityProfileForm';
import { Button, Card, Choice, Note, Screen, TopBar, Txt } from '../../ui/components';
import { NdopPattern, Portrait } from '../../ui/Illustration';
import { useLayout } from '../../ui/layout';
import { FadeIn } from '../../ui/motion';
import { PostCard } from '../../ui/PostCard';
import { PrivateGate } from '../../ui/PrivateGate';

function Communaute() {
  const s = useSession();
  const { t, profil, palette: p } = s;
  const c = t.communaute;
  const L = useLayout();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const [rub, setRub] = useState<Rubrique | 'tout'>('tout');
  const [feed, setFeed] = useState<Publication[]>([]);
  const [mine, setMine] = useState<Publication[]>([]);

  const load = useCallback(async () => {
    if (!espace) return;
    setFeed(await community.feed(espace, rub === 'tout' ? null : rub));
    setMine((await community.mine()).filter((x) => x.statut === 'en_attente'));
  }, [espace, rub]);
  useFocusEffect(
    useCallback(() => {
      load().catch(() => {});
    }, [load]),
  );

  const react = async (id: string, r: Parameters<typeof community.react>[1]) => {
    await community.react(id, r);
    await load();
  };

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <View style={{ borderRadius: 28, overflow: 'hidden', backgroundColor: p.teal, padding: L.tablet ? 32 : 22 }}>
        <NdopPattern />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Txt variant="eyebrow" color="#D8F9F4">
              {c.eyebrow}
              {espace ? ` · ${espace === 'ado' ? c.espaceAdo : c.espaceAdulte}` : ''}
            </Txt>
            <Txt variant={L.tablet ? 'big' : 'title'} color="#FFFFFF">
              {c.titre}
            </Txt>
            <Txt color="#E6FFFB">{c.sousTitre}</Txt>
          </View>
          <View style={{ flexDirection: 'row' }}>
            <Portrait variant="femme" size={L.tablet ? 110 : 70} bg="#FFFFFF33" />
            <View style={{ marginLeft: -18, marginTop: 20 }}>
              <Portrait variant="jeune" size={L.tablet ? 90 : 58} bg="#FFFFFF55" />
            </View>
          </View>
        </View>
      </View>
      <Note icon="eye">{c.demo}</Note>

      {!espace ? (
        <Card>
          <Txt>{c.pasAcces}</Txt>
          <Button label={t.tabs.profil} kind="secondary" icon="user" onPress={() => router.push('/profil')} />
        </Card>
      ) : !cp.loaded ? null : !cp.profil ? (
        <Card>
          <Txt variant="h2">{c.profilTitre}</Txt>
          <Note icon="shield">{espace === 'ado' ? c.espaceAdoAide : c.espaceAdulteAide}</Note>
          <CommunityProfileForm espace={espace} initial={null} onSave={cp.save} cta={c.commencer} />
        </Card>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 2 }}>
              <Button label={c.publier} icon="feather" onPress={() => router.push('/publier')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={c.modifierProfil} kind="secondary" icon="user" onPress={() => router.push('/profil-communaute')} />
            </View>
          </View>
          <Note icon="shield">{espace === 'ado' ? c.espaceAdoAide : c.espaceAdulteAide}</Note>
          <Choice<Rubrique | 'tout'> value={rub} onChange={setRub} options={[{ value: 'tout', label: c.toutes }, ...RUBRIQUES.filter((r) => espace === 'adulte' || r !== 'contraception').map((r) => ({ value: r, label: c.rubriques[r] }))]} />
          {mine.length ? (
            <View style={{ gap: 10 }}>
              <Txt variant="h2">{c.mesPublications}</Txt>
              {mine.map((x) => (
                <PostCard key={x.id} post={x} onReact={() => {}} />
              ))}
            </View>
          ) : null}
          {feed.map((x, i) => (
            <FadeIn key={x.id} index={i}>
              <PostCard post={x} onOpen={() => router.push(`/publication/${x.id}`)} onReact={(r) => react(x.id, r)} />
            </FadeIn>
          ))}
        </>
      )}
    </Screen>
  );
}

export default function CommunauteTab() {
  return (
    <PrivateGate>
      <Communaute />
    </PrivateGate>
  );
}
