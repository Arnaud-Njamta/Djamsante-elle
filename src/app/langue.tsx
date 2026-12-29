import { router } from 'expo-router';
import { DICTS, type Lang } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Txt } from '../ui/components';
import { EcranScene } from '../ui/SceneImmersive';

export default function Langue() {
  const s = useSession();
  const pick = async (l: Lang) => {
    await s.setLang(l);
    router.replace('/bienvenue');
  };
  return (
    <EcranScene scene="luteale">
      <Txt variant="big" color="#FFFFFF">
        {DICTS.fr.langue.titre}
      </Txt>
      <Txt variant="h2" color="#E4DCFF">
        {DICTS.en.langue.titre}
      </Txt>
      <Txt color="#E4DCFF">{s.t.langue.sousTitre}</Txt>
      <Button label="Français" kind="light" onPress={() => pick('fr')} />
      <Button label="English" kind="light" onPress={() => pick('en')} />
    </EcranScene>
  );
}
