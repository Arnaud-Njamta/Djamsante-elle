import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useSession } from '../state/session';
import { Button, Screen, Txt } from '../ui/components';
import { NdopPattern, Portrait } from '../ui/Illustration';
import { useLayout } from '../ui/layout';
import { Float } from '../ui/motion';

export default function Bienvenue() {
  const s = useSession();
  const { t, palette: p } = s;
  const L = useLayout();
  const big = L.tablet ? 210 : 150;
  return (
    <Screen center>
      {/* Bandeau d'accueil : deux générations, motif ndop en fond, sur le dégradé lavande-rose du prototype. */}
      <LinearGradient colors={['#E8DBFA', '#F8E3ED']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: L.tablet ? 340 : 230, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginTop: 8, overflow: 'hidden' }}>
        <NdopPattern color="#5034A3" opacity={0.08} cell={L.tablet ? 44 : 34} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <Float amplitude={4} period={3600}>
            <Portrait variant="femme" size={big} bg="#FFFFFF" />
          </Float>
          <View style={{ marginLeft: -big * 0.18, marginBottom: -big * 0.06 }}>
            <Float amplitude={5} period={3000}>
              <Portrait variant="jeune" size={big * 0.78} bg="#D9F4EF" />
            </Float>
          </View>
        </View>
      </LinearGradient>
      <View style={{ gap: 10, marginTop: 8 }}>
        <Txt variant="eyebrow">{t.bienvenue.eyebrow}</Txt>
        <Txt variant="big">{t.bienvenue.titre}</Txt>
        <Txt variant="muted">{t.bienvenue.texte}</Txt>
      </View>
      <View style={{ gap: 10, marginTop: 8, flexDirection: L.wide ? 'row' : 'column' }}>
        <View style={{ flex: L.wide ? 1 : undefined }}>
          <Button label={t.bienvenue.commencer} icon="arrow-right" onPress={() => router.push('/questionnaire')} />
        </View>
        <View style={{ flex: L.wide ? 1 : undefined }}>
          <Button
            label={t.bienvenue.decouvrir}
            kind="secondary"
            onPress={async () => {
              await s.setAccueil('decouverte');
              router.replace('/apprendre');
            }}
          />
        </View>
      </View>
      <Txt variant="small" center style={{ marginTop: 8, color: p.muted }}>
        {t.tagline}
      </Txt>
    </Screen>
  );
}
