// Une image 3D plein écran avec le contenu posé dessus, en bas : ouverture de l'application, choix de la langue.
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../state/session';
import { Txt } from './components';
import { SceneFond, TEINTES, type Scene } from './CycleVivant';

export function EcranScene({ scene, children }: { scene: Scene; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const teinte = TEINTES[scene];
  return (
    <View style={{ flex: 1, backgroundColor: teinte }}>
      <StatusBar style="light" />
      <SceneFond scene={scene} largeur={width} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 0 }} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: insets.top + height * 0.36 }}>
        {/* Le voile suit le contenu : le blanc reste lisible même avec de grands caractères. */}
        <LinearGradient colors={[`${teinte}00`, `${teinte}F0`, teinte]} locations={[0, 0.3, 1]} style={{ paddingTop: 90, paddingHorizontal: 24, paddingBottom: insets.bottom + 28 }}>
          <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', gap: 14 }}>{children}</View>
        </LinearGradient>
      </ScrollView>
    </View>
  );
}

/** Bandeau de tête : image, titre, une phrase. */
export function BandeauScene({ scene, sur, titre, texte, compact }: { scene: Scene; sur?: string; titre: string; texte?: string; compact?: boolean }) {
  const { discret } = useSession();
  const teinte = TEINTES[scene];
  return (
    <SceneFond scene={scene} style={{ minHeight: compact || discret ? undefined : 186, justifyContent: 'flex-end' }}>
      <LinearGradient colors={[`${teinte}00`, `${teinte}E6`]} style={{ padding: 20, paddingTop: compact || discret ? 28 : 70, gap: 2 }}>
        {sur ? (
          <Txt variant="eyebrow" color="#FFFFFF">
            {sur}
          </Txt>
        ) : null}
        <Txt variant="title" color="#FFFFFF">
          {titre}
        </Txt>
        {texte ? <Txt color="#EFEAFF">{texte}</Txt> : null}
      </LinearGradient>
    </SceneFond>
  );
}
