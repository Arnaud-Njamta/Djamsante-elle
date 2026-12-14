import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { enableAppSwitcherProtectionAsync, usePreventScreenCapture } from 'expo-screen-capture';
import { StatusBar } from 'expo-status-bar';
import { LockGate } from '../ui/LockGate';
import { colors } from '../ui/theme';

export default function RootLayout() {
  // SEC-08 : capture d'écran, enregistrement et aperçu « applications récentes » bloqués partout.
  // Sur iOS, les captures ne peuvent pas être interdites : l'enregistrement d'écran est masqué,
  // et l'aperçu du sélecteur d'applications est flouté.
  usePreventScreenCapture();
  useEffect(() => {
    if (Platform.OS === 'ios') enableAppSwitcherProtectionAsync(1.0).catch(() => {});
  }, []);
  return (
    <LockGate>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
          title: 'Preuve technique',
        }}
      />
    </LockGate>
  );
}
