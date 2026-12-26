// « On en parle ? » : la question de la semaine. Réponse libre (anonyme si on veut), relue par l'équipe,
// qui choisit une sélection partagée avec la communauté. Consentement explicite pour être citée.
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { community } from '../community/api.ts';
import { detecteDetresse } from '../community/distress.ts';
import { espaceFor, LIMITES, screenText } from '../community/moderation.ts';
import { useCommunityProfile } from '../state/communityProfile';
import { useSession } from '../state/session';
import { Button, Card, Grid, Note, Pill, Screen, ToggleRow, TopBar, Txt } from '../ui/components';
import { NdopPattern, Portrait } from '../ui/Illustration';
import { CheckRow } from '../ui/kit';
import { useLayout } from '../ui/layout';
import { FadeIn, Float } from '../ui/motion';
import { AuthorLine } from '../ui/PostCard';
import { PrivateGate } from '../ui/PrivateGate';
import { EmptyState, RemoteView, useRemote } from '../ui/states';
import { font, radius } from '../ui/theme';
import { DistressCard, useGarderPourMoi } from '../ui/DistressCard';
import { Input } from '../ui/Input';
import { DemoBanner } from '../ui/DemoBanner';

function OnEnParle() {
  const s = useSession();
  const { t, profil, palette: p } = s;
  const q = t.social.question;
  const L = useLayout();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const r = useRemote(() => (espace ? community.question(espace) : Promise.reject(new Error('age'))), [espace]);
  const [texte, setTexte] = useState('');
  const [anonyme, setAnonyme] = useState(true);
  const [citable, setCitable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);
  /** Après l'envoi d'une réponse en détresse, l'aide reste affichée. */
  const [aider, setAider] = useState(false);
  const versJournal = useGarderPourMoi();
  const garder = () =>
    versJournal(texte)
      .then(() => setTexte(''))
      .catch(() => setMsg({ tone: 'warning', text: t.detresse.nonGarde }));
  const detresse = detecteDetresse(texte);
  const live = texte.trim() ? screenText(texte) : null;
  const header = <TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />;
  if (!espace)
    return (
      <Screen header={header}>
        <EmptyState emoji="🔒" title={q.titre} text={t.communaute.pasAcces} />
      </Screen>
    );

  const send = async (questionId: string) => {
    if (!cp.profil) return router.replace('/communaute');
    setBusy(true);
    try {
      const res = await community.answer(cp.profil, questionId, texte, anonyme || !cp.profil.public, citable);
      if (res.statut === 'refuse') return setMsg({ tone: 'warning', text: t.communaute.refus[res.raison] });
      setTexte('');
      setAider(!!res.detresse);
      setCitable(false);
      setMsg({ tone: 'info', text: q.merci });
      r.reload();
    } catch {
      setMsg({ tone: 'warning', text: t.social.etats.erreurTexte });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={header}>
      <DemoBanner />
      <RemoteView r={r} skeleton={2}>
        {(d) => (
          <>
            <LinearGradient colors={espace === 'ado' ? ['#7055C6', '#B83A62'] : ['#5034A3', '#7055C6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 30, padding: L.tablet ? 36 : 24, overflow: 'hidden', gap: 12 }}>
              <NdopPattern opacity={0.1} />
              <View style={{ alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
                <Text style={{ fontFamily: font.extrabold, fontSize: 12, letterSpacing: 1, color: '#5034A3' }}>{q.eyebrow.toUpperCase()}</Text>
              </View>
              <View style={{ flexDirection: L.wide ? 'row' : 'column', alignItems: L.wide ? 'center' : 'flex-start', gap: 16 }}>
                <View style={{ flex: L.wide ? 1 : undefined, gap: 10 }}>
                  <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 44 : 34, letterSpacing: -1.4, color: '#FFFFFF' }}>{q.titre}</Text>
                  <Text style={{ fontFamily: font.bold, fontSize: L.tablet ? 24 : 20, lineHeight: L.tablet ? 33 : 28, color: '#FFFFFF' }}>{d.courante.texte}</Text>
                </View>
                <Float>
                  <View>
                    <Portrait variant={espace === 'ado' ? 'jeune' : 'femme'} size={L.tablet ? 170 : 120} bg="#FFFFFF30" />
                    <Text style={{ position: 'absolute', right: -8, top: -10, fontSize: L.tablet ? 48 : 36 }}>{d.courante.emoji}</Text>
                  </View>
                </Float>
              </View>
            </LinearGradient>

            <Card>
              <Txt variant="h3">{q.taReponse}</Txt>
              <Input
                value={texte}
                onChangeText={(v) => setTexte(v.slice(0, LIMITES.reponse))}
                placeholder={q.placeholder}
                placeholderTextColor={p.muted}
                multiline
                accessibilityLabel={q.taReponse}
                style={{ minHeight: 120, borderRadius: radius.chip, padding: 14, backgroundColor: p.paper, borderWidth: 1, borderColor: p.line, fontFamily: font.regular, fontSize: 17, lineHeight: 25, color: p.ink, textAlignVertical: 'top' }}
              />
              <Txt variant="small" style={{ textAlign: 'right' }}>
                {texte.length} / {LIMITES.reponse}
              </Txt>
              {live ? <Note tone="warning" icon="alert-triangle">{t.communaute.refus[live]}</Note> : null}
              {cp.profil?.public ? <ToggleRow title={q.anonyme} value={anonyme} onChange={setAnonyme} /> : <Note icon="eye-off">{t.social.publier.profilPrive}</Note>}
              <CheckRow checked={citable} onChange={setCitable} label={q.citable} />
              {detresse ? null : <Button label={q.envoyer} icon="send" onPress={() => send(d.courante.id)} busy={busy} disabled={!texte.trim() || !!live || !cp.profil} />}
            </Card>
            {detresse && !live && cp.profil ? (
              <DistressCard choix={{ envoyer: () => void send(d.courante.id), garder: () => void garder(), effacer: () => setTexte('') }} busy={busy} />
            ) : detresse || aider ? (
              <DistressCard />
            ) : null}
            {msg ? <Note tone={msg.tone} icon={msg.tone === 'info' ? 'check-circle' : 'alert-triangle'}>{msg.text}</Note> : null}

            {d.miennes.length ? (
              <Card style={{ backgroundColor: p.lavender, borderColor: p.lavender }}>
                <Txt variant="h3">{q.tesReponses}</Txt>
                {d.miennes.map((m) => (
                  <View key={m.id} style={{ gap: 4 }}>
                    <Txt>« {m.texte} »</Txt>
                    <Pill label={q.statuts[m.statut]} tone={m.statut === 'selectionnee' ? 'mint' : 'lavender'} />
                  </View>
                ))}
              </Card>
            ) : null}

            <Txt variant="h2">{q.selection}</Txt>
            {d.selection.length === 0 ? <Txt variant="muted">{q.selectionVide}</Txt> : null}
            <Grid cols={L.wide ? 2 : 1}>
              {d.selection.map((x, i) => (
                <FadeIn key={x.id} index={i}>
                  <Card fill style={{ backgroundColor: i % 2 ? p.periodSoft : p.surface }}>
                    <Text style={{ fontFamily: font.extrabold, fontSize: 40, lineHeight: 40, color: p.primary }}>“</Text>
                    <Txt style={{ fontSize: Math.round(17 * L.scale), lineHeight: Math.round(26 * L.scale) }}>{x.texte}</Txt>
                    <AuthorLine a={x.auteur} date={x.date} size={32} />
                    {x.mienne ? null : <Pill label={t.actualites.exemple} />}
                  </Card>
                </FadeIn>
              ))}
            </Grid>

            <Card>
              <Txt variant="h3">{q.comment}</Txt>
              {(['un', 'deux', 'trois'] as const).map((k, i) => (
                <View key={k} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: font.extrabold, color: p.primary }}>{i + 1}</Text>
                  </View>
                  <Txt style={{ flex: 1 }}>{q.etapes[k]}</Txt>
                </View>
              ))}
            </Card>

            {d.archives.length ? <Txt variant="h2">{q.archives}</Txt> : null}
            {d.archives.map((a) => (
              <Card key={a.question.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontSize: 28 }}>{a.question.emoji}</Text>
                  <Txt variant="h3" style={{ flex: 1 }}>
                    {a.question.texte}
                  </Txt>
                </View>
                {a.selection.slice(0, 3).map((x) => (
                  <Txt key={x.id} variant="muted">
                    « {x.texte} »
                  </Txt>
                ))}
              </Card>
            ))}
          </>
        )}
      </RemoteView>
    </Screen>
  );
}

export default function OnEnParleScreen() {
  return (
    <PrivateGate>
      <OnEnParle />
    </PrivateGate>
  );
}
