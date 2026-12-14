// Page « Besoin d'aide » : publique, sans code, sans aucune donnée personnelle.
import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Card, Note, Screen, TopBar, Txt } from '../ui/components';

export default function Aide() {
  const { t } = useSession();
  const a = t.aide;
  const numbers: { num: string; label: string }[] = [
    { num: '112', label: a.urgences },
    { num: '1515', label: a.urgencesMedicales },
    { num: '117', label: a.police },
    { num: '118', label: a.pompiers },
  ];
  return (
    <Screen header={<TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace('/apprendre'))} backLabel={t.common.fermer} />}>
      <Txt variant="eyebrow">{a.eyebrow}</Txt>
      <Txt variant="title">{a.titre}</Txt>
      <Txt variant="muted">{a.sousTitre}</Txt>
      {numbers.map((n) => (
        <Card key={n.num}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt variant="h2">{n.label}</Txt>
            <Txt variant="big">{n.num}</Txt>
          </View>
          <Button label={fill(a.appeler, { num: n.num })} icon="phone" kind={n.num === '112' ? 'danger' : 'secondary'} onPress={() => Linking.openURL(`tel:${n.num}`)} />
        </Card>
      ))}
      <Card>
        <Txt variant="h2">{a.violencesTitre}</Txt>
        <Txt>{a.violencesTexte}</Txt>
        <Note icon="shield">{a.violencesMineures}</Note>
      </Card>
    </Screen>
  );
}
