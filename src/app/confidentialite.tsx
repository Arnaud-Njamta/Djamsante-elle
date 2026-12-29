// Lisible sans code : on doit pouvoir savoir ce que fait l'application avant de lui confier quoi que ce soit.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';
import { DEMONSTRATION } from '../state/compte';
import { useSession } from '../state/session';
import { Card, Screen, TopBar, Txt, type IconName } from '../ui/components';

export default function Confidentialite() {
  const { t, palette: p } = useSession();
  const c = t.confidentialite;
  return (
    <Screen header={<TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} onHelp={() => router.push('/aide')} />}>
      <Txt variant="title">{c.titre}</Txt>
      <Txt variant="muted">{c.intro}</Txt>
      {[...c.parties, ...(DEMONSTRATION ? [] : [c.enLigne])].map((x) => (
        <Card key={x.titre}>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={x.icone as IconName} size={19} color={p.primary} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt variant="h3">{x.titre}</Txt>
              <Txt variant="muted">{x.texte}</Txt>
            </View>
          </View>
        </Card>
      ))}
    </Screen>
  );
}
