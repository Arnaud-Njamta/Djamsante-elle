// Signaler une publication ou une réponse (F12.6) : anonyme pour l'autrice, motifs clairs, « danger » en priorité.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { community } from '../../community/api.ts';
import { espaceFor, MOTIFS_SIGNALEMENT, type MotifSignalement } from '../../community/moderation.ts';
import { useSaved } from '../../state/saved';
import { useSession } from '../../state/session';
import { OptionList } from '../../ui/choices';
import { Button, Card, Note, Screen, TopBar, Txt } from '../../ui/components';
import { Avatar } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { FadeIn } from '../../ui/motion';
import { PrivateGate } from '../../ui/PrivateGate';
import { font, radius } from '../../ui/theme';
import { Input } from '../../ui/Input';
import { DemoBanner } from '../../ui/DemoBanner';

function Signaler() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useSession();
  const { t, profil, palette: p } = s;
  const so = t.social.signaler;
  const L = useLayout();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const hidden = useSaved('masque');
  const [motif, setMotif] = useState<MotifSignalement | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState(false);

  const send = async () => {
    if (!motif || !id || !espace) return;
    setBusy(true);
    setErr(false);
    try {
      await community.report(id, espace, motif, details);
      setDone(true);
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<TopBar onBack={() => router.back()} backLabel={t.social.actions.fermer} onHelp={() => router.push('/aide')} />}>
      <DemoBanner />
      {done ? (
        <FadeIn>
          <Card style={{ alignItems: 'center', paddingVertical: 30 }}>
            <Avatar emoji="🛡️" color={p.teal} size={L.tablet ? 96 : 80} />
            <Txt variant="title" center>
              {so.merciTitre}
            </Txt>
            <Txt variant="muted" center>
              {so.merciTexte}
            </Txt>
            {motif === 'danger' ? <Note tone="danger" icon="phone-call">{so.urgence}</Note> : null}
            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 6 }}>
              {motif === 'danger' ? <Button label={so.aide} kind="danger" icon="phone-call" onPress={() => router.push('/aide')} /> : null}
              {hidden.available && !hidden.has(id ?? '') ? (
                <Button
                  label={so.masquerAussi}
                  kind="secondary"
                  icon="eye-off"
                  onPress={async () => {
                    await hidden.toggle(id!);
                    router.replace('/communaute');
                  }}
                />
              ) : null}
              <Button label={t.social.envoye.retour} kind="ghost" onPress={() => router.replace('/communaute')} />
            </View>
          </Card>
        </FadeIn>
      ) : (
        <>
          <Txt variant="eyebrow">{t.social.vues.voix}</Txt>
          <Txt variant={L.tablet ? 'big' : 'title'}>{so.titre}</Txt>
          <Note icon="eye-off">{so.texte}</Note>
          <OptionList<MotifSignalement> value={motif} onChange={setMotif} options={MOTIFS_SIGNALEMENT.map((m) => ({ value: m, label: so.motifs[m].label, hint: so.motifs[m].hint }))} />
          {motif === 'danger' ? <Note tone="danger" icon="phone-call">{so.urgence}</Note> : null}
          <Card>
            <Txt variant="h3">{so.details}</Txt>
            <Input
              value={details}
              onChangeText={(v) => setDetails(v.slice(0, 300))}
              multiline
              accessibilityLabel={so.details}
              style={{ minHeight: 90, borderRadius: radius.chip, padding: 14, backgroundColor: p.paper, borderWidth: 1, borderColor: p.line, fontFamily: font.regular, fontSize: 16, color: p.ink, textAlignVertical: 'top' }}
            />
          </Card>
          {err ? <Note tone="warning" icon="wifi-off">{t.social.etats.erreurTexte}</Note> : null}
          <Button label={so.envoyer} kind="danger" icon="flag" onPress={send} busy={busy} disabled={!motif} />
        </>
      )}
    </Screen>
  );
}

export default function SignalerScreen() {
  return (
    <PrivateGate>
      <Signaler />
    </PrivateGate>
  );
}
