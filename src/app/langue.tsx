import { router } from 'expo-router';
import { View } from 'react-native';
import { DICTS, type Lang } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Screen, Txt } from '../ui/components';

export default function Langue() {
  const s = useSession();
  const pick = async (l: Lang) => {
    await s.setLang(l);
    router.replace('/bienvenue');
  };
  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
        <Txt variant="title">
          {DICTS.fr.langue.titre}
          {'\n'}
          {DICTS.en.langue.titre}
        </Txt>
        <Txt variant="muted">{s.t.langue.sousTitre}</Txt>
        <Button label="Français" onPress={() => pick('fr')} />
        <Button label="English" kind="secondary" onPress={() => pick('en')} />
      </View>
    </Screen>
  );
}
