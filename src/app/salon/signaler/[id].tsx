// Signaler un texte en ligne : l'autrice ne sait pas qui signale, l'équipe voit seulement le motif.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { MOTIFS_SIGNALEMENT, type MotifSignalement } from '../../../community/moderation.ts';
import { DEMONSTRATION, discussions, useAction } from '../../../state/compte';
import { useSession } from '../../../state/session';
import { OptionList } from '../../../ui/choices';
import { Alerte, versCommunaute } from '../../../ui/compte';
import { Button, Note, Screen, TopBar, Txt } from '../../../ui/components';

export default function SignalerEnLigne() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSession();
  const s = t.echanges.signaler;
  const motifs = t.social.signaler.motifs;
  const [motif, setMotif] = useState<MotifSignalement | null>(null);
  const [fait, setFait] = useState(false);
  const { occupe, message, lancer } = useAction(t);
  const retour = () => (router.canGoBack() ? router.back() : versCommunaute());
  return (
    <Screen header={<TopBar onBack={retour} onHelp={() => router.push('/aide')} />}>
      <Txt variant="title">{fait ? s.fait : s.titre}</Txt>
      {fait ? (
        <>
          <Note icon="check-circle">{DEMONSTRATION ? s.faitDemo : s.faitTexte}</Note>
          {motif === 'danger' ? <Button label={t.common.besoinAide} kind="danger" icon="phone-call" onPress={() => router.push('/aide')} /> : null}
          <Button label={t.common.retour} icon="arrow-left" onPress={retour} />
        </>
      ) : (
        <>
          <Note icon="eye-off">{s.texte}</Note>
          <OptionList<MotifSignalement> value={motif} onChange={setMotif} options={MOTIFS_SIGNALEMENT.map((m) => ({ value: m, label: motifs[m].label, hint: m === 'autre' ? undefined : motifs[m].hint }))} />
          {motif === 'danger' ? <Note tone="danger" icon="phone-call">{s.urgence}</Note> : null}
          <Alerte>{message}</Alerte>
          <Button
            label={s.envoyer}
            kind="danger"
            icon="flag"
            disabled={!motif}
            busy={occupe}
            onPress={() =>
              lancer(async () => {
                await discussions.signaler(id, motif!);
                setFait(true);
              })
            }
          />
        </>
      )}
    </Screen>
  );
}
