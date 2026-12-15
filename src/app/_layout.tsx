import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold, useFonts } from '@expo-google-fonts/manrope';
import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { Stack } from 'expo-router';
import { enableAppSwitcherProtectionAsync, usePreventScreenCapture } from 'expo-screen-capture';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '../state/session';

function Root() {
  const s = useSession();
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
        <Root />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
