import { router } from 'expo-router';
import { useSession } from '../state/session';
import { Button, Txt } from '../ui/components';
import { EcranScene } from '../ui/SceneImmersive';

export default function Bienvenue() {
  const s = useSession();
  const b = s.t.bienvenue;
  return (
    <EcranScene scene="ensemble">
      <Txt variant="eyebrow" color="#D9CFFF">
        {b.eyebrow}
      </Txt>
      <Txt variant="big" color="#FFFFFF">
        {b.titre}
      </Txt>
      <Txt color="#E9E4FF">{b.texte}</Txt>
      <Button label={b.commencer} kind="light" icon="arrow-right" onPress={() => router.push('/questionnaire')} />
      <Button
        label={b.decouvrir}
        onPress={async () => {
          await s.setAccueil('decouverte');
          router.replace('/apprendre');
        }}
      />
      <Txt variant="small" center color="#C9C2EA">
        {s.t.tagline}
      </Txt>
    </EcranScene>
  );
}
