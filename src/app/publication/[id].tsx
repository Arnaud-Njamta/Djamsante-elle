// Une publication et ses réponses ; signalement en une touche (F12.6).
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { community, type Publication } from '../../community/api.ts';
import { espaceFor, LIMITES, screenText } from '../../community/moderation.ts';
import { useCommunityProfile } from '../../state/communityProfile';
import { useSession } from '../../state/session';
import { Button, Card, Note, Screen, TopBar, Txt } from '../../ui/components';
import { FadeIn, PressableScale } from '../../ui/motion';
import { AuthorLine, PostCard } from '../../ui/PostCard';
import { PrivateGate } from '../../ui/PrivateGate';
import { font, radius } from '../../ui/theme';

function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useSession();
  const { t, profil, palette: p } = s;
  const c = t.communaute;
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const [post, setPost] = useState<Publication | null>(null);
  const [texte, setTexte] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const x = id ? await community.get(id) : null;
    // Une publication de l'autre espace n'est jamais affichée.
    setPost(x && (x.espace === espace || x.espace === 'tous') ? { ...x, reponses: [...x.reponses] } : null);
  }, [id, espace]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement ou resynchronisation asynchrone des données, voulu
    load().catch(() => {});
  }, [load]);
  if (!post) return null;
  const live = texte.trim() ? screenText(texte) : null;

  const reply = async () => {
    if (!cp.profil) return router.push('/communaute');
    const r = await community.reply(cp.profil, post.id, texte);
    if (r.statut === 'refuse') return setMsg(c.refus[r.raison]);
    setTexte('');
    setMsg(r.statut === 'en_attente' ? c.attente : null);
    await load();
  };
  const report = () =>
    Alert.alert(c.signaler, '', [
      { text: t.common.annuler, style: 'cancel' },
      {
        text: c.signaler,
        style: 'destructive',
        onPress: async () => {
          await community.report(post.id, 'utilisatrice');
          setMsg(c.signale);
        },
      },
    ]);

  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <PostCard
        post={post}
        full
        onReact={async (r) => {
          await community.react(post.id, r);
          await load();
        }}
      />
      <PressableScale onPress={report} accessibilityRole="button" style={{ flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-end', paddingHorizontal: 10, minHeight: 40 }}>
        <Feather name="flag" size={15} color={p.danger} />
        <Txt variant="small" color={p.danger}>
          {c.signaler}
        </Txt>
      </PressableScale>
      <Txt variant="h2">{fillN(c.reponses, post.reponses.length)}</Txt>
      {post.reponses.map((r, i) => (
        <FadeIn key={r.id} index={i}>
          <Card>
            <AuthorLine a={r.auteur} date={r.date} />
            <Txt>{r.texte}</Txt>
          </Card>
        </FadeIn>
      ))}
      {post.type === 'publication' ? (
        <Card>
          <TextInput
            value={texte}
            onChangeText={(v) => setTexte(v.slice(0, LIMITES.reponse))}
            placeholder={c.reponsePlaceholder}
            placeholderTextColor={p.muted}
            multiline
            accessibilityLabel={c.repondre}
            style={{ minHeight: 90, borderRadius: radius.chip, padding: 14, backgroundColor: p.paper, fontFamily: font.regular, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
          />
          {live ? <Note tone="warning">{c.refus[live]}</Note> : null}
          <Button label={c.repondre} icon="send" onPress={reply} disabled={!texte.trim() || !!live} />
        </Card>
      ) : null}
      {msg ? <Note icon="info">{msg}</Note> : null}
      <View style={{ height: 8 }} />
    </Screen>
  );
}
const fillN = (tpl: string, n: number) => tpl.replace('{n}', String(n));

export default function DetailScreen() {
  return (
    <PrivateGate>
      <Detail />
    </PrivateGate>
  );
}
