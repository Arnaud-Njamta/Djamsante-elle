import { router } from 'expo-router';
import { View } from 'react-native';
import { DICTS, type Lang } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Screen, Txt } from '../ui/components';
import { Portrait } from '../ui/Illustration';
import { useLayout } from '../ui/layout';
import { Float } from '../ui/motion';

export default function Langue() {
  const s = useSession();
  const L = useLayout();
  const pick = async (l: Lang) => {
    await s.setLang(l);
    router.replace('/bienvenue');
  };
  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', marginBottom: 8 }}>
          <Float>
            <Portrait variant="femme" size={L.tablet ? 180 : 130} />
          </Float>
        </View>
        <Txt variant="big" center>
          {DICTS.fr.langue.titre}
        </Txt>
        <Txt variant="h2" center color={s.palette.muted}>
          {DICTS.en.langue.titre}
        </Txt>
        <Txt variant="muted" center>
          {s.t.langue.sousTitre}
        </Txt>
        <Button label="Français" onPress={() => pick('fr')} />
        <Button label="English" kind="secondary" onPress={() => pick('en')} />
      </View>
    </Screen>
  );
}
