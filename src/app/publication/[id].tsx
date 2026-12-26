// Une publication en entier, ses réponses, et toutes les actions : réagir, répondre (en anonyme si on veut),
// enregistrer, signaler, ne plus voir, retirer la sienne.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { community } from '../../community/api.ts';
import { detecteDetresse } from '../../community/distress.ts';
import { espaceFor, LIMITES, screenText } from '../../community/moderation.ts';
import { useCommunityProfile } from '../../state/communityProfile';
import { useSession } from '../../state/session';
import { Button, Card, Note, Pill, Screen, ToggleRow, TopBar, Txt } from '../../ui/components';
import { FadeIn } from '../../ui/motion';
import { AuthorLine, PostCard } from '../../ui/PostCard';
import { PrivateGate } from '../../ui/PrivateGate';
import { EmptyState, ErrorState, SkeletonCard, useRemote } from '../../ui/states';
import { font, radius } from '../../ui/theme';
import { usePostActions } from '../../ui/usePostActions';
import { DistressCard, useGarderPourMoi } from '../../ui/DistressCard';
import { Input } from '../../ui/Input';
import { DemoBanner } from '../../ui/DemoBanner';

function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useSession();
  const { t, profil, palette: p } = s;
  const so = t.social;
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const r = useRemote(() => (id && espace ? community.get(id, espace) : Promise.resolve(null)), [id, espace]);
  const acts = usePostActions(() => r.reload());
  const [texte, setTexte] = useState('');
  const [anonyme, setAnonyme] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Après l'envoi d'une réponse en détresse, l'aide reste affichée. */
  const [aider, setAider] = useState(false);
  const versJournal = useGarderPourMoi();
  const garder = () =>
    versJournal(texte)
      .then(() => setTexte(''))
      .catch(() => setMsg({ tone: 'warning', text: t.detresse.nonGarde }));
  const [msg, setMsg] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);
  const header = <TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />;

  if (r.loading && !r.data)
    return (
      <Screen header={header} animate={false}>
        <SkeletonCard lines={5} />
        <SkeletonCard lines={2} />
      </Screen>
    );
  if (r.error && !r.data)
    return (
      <Screen header={header}>
        <ErrorState kind={r.error} onRetry={r.reload} />
      </Screen>
    );
  const post = r.data;
  if (!post || acts.hidden.has(post.id) || post.statut === 'retire')
    return (
      <Screen header={header}>
        <EmptyState emoji="🍃" title={acts.hidden.has(id ?? '') ? so.signaler.masque : so.detail.introuvable} action={so.envoye.retour} onAction={() => router.replace('/communaute')} />
      </Screen>
    );

  const live = texte.trim() ? screenText(texte) : null;
  const detresse = detecteDetresse(texte);
  const anonymeForce = !cp.profil?.public;
  const reply = async () => {
    if (!cp.profil) return router.push('/communaute');
    setBusy(true);
    try {
      const res = await community.reply(cp.profil, post.id, texte, anonyme || anonymeForce);
      if (res.statut === 'refuse') return setMsg({ tone: 'warning', text: t.communaute.refus[res.raison] });
      setTexte('');
      setAider(!!res.detresse);
      setMsg(res.statut === 'en_attente' ? { tone: 'info', text: so.detail.attente } : null);
      r.reload();
    } catch {
      setMsg({ tone: 'warning', text: so.etats.erreurTexte });
    } finally {
      setBusy(false);
    }
  };
  const reponses = post.reponses;

  return (
    <Screen header={header}>
      <DemoBanner />
      <PostCard post={post} full onReact={(x) => community.react(post.id, x).then(r.reload).catch(() => {})} saved={acts.saved.has(post.id)} onSave={acts.saved.available ? acts.onSave(post.id) : undefined} onMore={() => acts.open(post)} />
      <Txt variant="h2">{so.detail.reponses}</Txt>
      {reponses.length === 0 ? <Txt variant="muted">{so.detail.reponsesVide}</Txt> : null}
      {reponses.map((x, i) => (
        <FadeIn key={x.id} index={Math.min(i, 6)}>
          <Card style={x.auteur.role === 'pro' ? { borderColor: p.teal, borderWidth: 1.5 } : undefined}>
            <AuthorLine a={x.auteur} date={x.date} size={36} />
            {community.demo && !x.mienne ? <Pill label={t.actualites.exemple} /> : null}
            <Txt>{x.texte}</Txt>
            {x.statut === 'en_attente' ? <Txt variant="small" color={p.primary}>{so.statuts.en_attente}</Txt> : null}
            {x.auteur.role === 'pro' ? <Txt variant="small">{so.detail.proNote}</Txt> : null}
          </Card>
        </FadeIn>
      ))}
      {post.statut === 'publie' && post.type === 'publication' ? (
        <Card>
          <Input
            value={texte}
            onChangeText={(v) => setTexte(v.slice(0, LIMITES.reponse))}
            placeholder={so.detail.placeholder}
            placeholderTextColor={p.muted}
            multiline
            accessibilityLabel={so.actions.repondre}
            style={{ minHeight: 96, borderRadius: radius.chip, padding: 14, backgroundColor: p.paper, borderWidth: 1, borderColor: p.line, fontFamily: font.regular, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
          />
          <Txt variant="small" style={{ textAlign: 'right' }}>
            {texte.length} / {LIMITES.reponse}
          </Txt>
          {live ? <Note tone="warning" icon="alert-triangle">{t.communaute.refus[live]}</Note> : null}
          {anonymeForce ? <Note icon="eye-off">{so.publier.profilPrive}</Note> : <ToggleRow title={so.detail.anonyme} value={anonyme} onChange={setAnonyme} />}
          {espace === 'ado' ? <Txt variant="small">{so.publier.moderationAdo}</Txt> : null}
          {detresse ? null : <Button label={so.actions.repondre} icon="send" onPress={reply} busy={busy} disabled={!texte.trim() || !!live} />}
        </Card>
      ) : null}
      {detresse && !live ? <DistressCard choix={{ envoyer: reply, garder: () => void garder(), effacer: () => setTexte('') }} busy={busy} /> : detresse || aider ? <DistressCard /> : null}
      {msg ? <Note tone={msg.tone} icon={msg.tone === 'info' ? 'check-circle' : 'alert-triangle'}>{msg.text}</Note> : null}
      <View style={{ height: 8 }} />
      {acts.sheet}
    </Screen>
  );
}

export default function DetailScreen() {
  return (
    <PrivateGate>
      <Detail />
    </PrivateGate>
  );
}
