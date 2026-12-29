import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold, useFonts } from '@expo-google-fonts/manrope';
import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { Stack } from 'expo-router';
import { enableAppSwitcherProtectionAsync, usePreventScreenCapture } from 'expo-screen-capture';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DEMONSTRATION } from '../state/compte';
import { SessionProvider, useSession } from '../state/session';
import { AmbianceProvider } from '../ui/Fond';
import { PUBLIQUE } from '../version.ts';
import { useSynchroRappels } from '../state/synchroRappels';

/** Écrans remplis de messages inventés : fermés dès que l'application parle à un vrai serveur. */
const ECRANS_DEMONSTRATION = ['cercle/[id]', 'publication/[id]', 'signaler/[id]', 'on-en-parle', 'publier', 'publication-envoyee', 'profil-communaute', 'enregistrements', 'admin'];

/** Écrans qui n'ont de sens qu'avec un serveur. Les salons (salon/…) marchent aussi en démonstration. */
const ECRANS_EN_LIGNE = ['fil', 'equipe'];

/** Contenu d'exemple et outils de l'équipe : absents de la version des magasins. */
const ECRANS_PROTOTYPE = ['salon', 'magazine/[id]', 'dossier/[id]', 'actualite/[id]', 'design-system', 'preuve'];

function Root() {
  const s = useSession();
  useSynchroRappels();
  const dark = s.palette.paper !== '#FAF9F7';
  if (!s.ready)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: s.palette.paper }}>
        <ActivityIndicator color={s.palette.primary} />
      </View>
    );
  return (
    // Toute interaction repousse le verrouillage pour inactivité.
    <View style={{ flex: 1 }} onTouchStart={s.touched}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: s.palette.paper } }}>
        <Stack.Screen name="ressenti" options={{ presentation: 'modal' }} />
        <Stack.Screen name="aide" options={{ presentation: 'modal' }} />
        <Stack.Screen name="recit" options={{ animation: 'fade' }} />
        <Stack.Protected guard={DEMONSTRATION && !PUBLIQUE}>
          {ECRANS_DEMONSTRATION.map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
        <Stack.Protected guard={!PUBLIQUE}>
          {ECRANS_PROTOTYPE.map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
        <Stack.Protected guard={!DEMONSTRATION}>
          <Stack.Screen name="compte" />
          {ECRANS_EN_LIGNE.map((name) => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  // SEC-08 : capture et enregistrement d'écran bloqués ; aperçu masqué dans le sélecteur d'applications.
  usePreventScreenCapture();
  useEffect(() => {
    if (Platform.OS === 'ios') enableAppSwitcherProtectionAsync(1.0).catch(() => {});
  }, []);
  const [loaded] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold, Fraunces_600SemiBold, Fraunces_700Bold });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <AmbianceProvider>
          <Root />
        </AmbianceProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
