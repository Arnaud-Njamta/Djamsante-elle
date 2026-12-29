// Page « Besoin d'aide » : publique, sans code, sans aucune donnée personnelle.
import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { NUMEROS } from '../content/numeros.ts';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Card, Note, Screen, TopBar, Txt } from '../ui/components';

export default function Aide() {
  const { t } = useSession();
  const a = t.aide;
  const noms = t.securite.numeros;
  return (
    <Screen header={<TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace('/apprendre'))} backLabel={t.common.fermer} />}>
      <Txt variant="eyebrow">{a.eyebrow}</Txt>
      <Txt variant="title">{a.titre}</Txt>
      <Txt variant="muted">{a.sousTitre}</Txt>
      <Card>
        <Txt variant="h2">{a.violencesTitre}</Txt>
        <Txt>{a.violencesTexte}</Txt>
        <Note icon="shield">{a.violencesMineures}</Note>
        <Button label={t.securite.lien} icon="shield" onPress={() => router.push('/securite')} />
      </Card>
      {NUMEROS.map((n) => (
        <Card key={n.num}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Txt variant="h2">{noms[n.nom].nom}</Txt>
              <Txt variant="small">{noms[n.nom].aide}</Txt>
            </View>
            <Txt variant="big">{n.num}</Txt>
          </View>
          <Button label={fill(a.appeler, { num: n.num })} icon="phone" kind={n.num === '117' ? 'danger' : 'secondary'} onPress={() => Linking.openURL(`tel:${n.num}`)} />
        </Card>
      ))}
    </Screen>
  );
}
