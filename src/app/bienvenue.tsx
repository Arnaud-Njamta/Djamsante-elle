import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useSession } from '../state/session';
import { Button, Screen, Txt } from '../ui/components';

export default function Bienvenue() {
  const s = useSession();
  const { t, palette: p } = s;
  return (
    <Screen>
      {/* Symbole d'accueil repris du prototype : cercles concentriques sur dégradé lavande-rose. */}
      <LinearGradient colors={['#E8DBFA', '#F8E3ED']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 190, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginTop: 16 }}>
        <View style={{ width: 150, height: 150, borderRadius: 75, backgroundColor: '#A689DC', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 106, height: 106, borderRadius: 53, backgroundColor: '#DFD5F6', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 44, color: '#5034A3' }} accessible={false}>
              ✦
            </Text>
          </View>
        </View>
      </LinearGradient>
      <Txt variant="eyebrow" style={{ marginTop: 20 }}>
        {t.bienvenue.eyebrow}
      </Txt>
      <Txt variant="big">{t.bienvenue.titre}</Txt>
      <Txt variant="muted">{t.bienvenue.texte}</Txt>
      <View style={{ gap: 10, marginTop: 12 }}>
        <Button label={t.bienvenue.commencer} icon="arrow-right" onPress={() => router.push('/questionnaire')} />
        <Button
          label={t.bienvenue.decouvrir}
          kind="secondary"
          onPress={async () => {
            await s.setAccueil('decouverte');
            router.replace('/apprendre');
          }}
        />
      </View>
      <Txt variant="small" center style={{ marginTop: 8, color: p.muted }}>
        {t.tagline}
      </Txt>
    </Screen>
  );
}
