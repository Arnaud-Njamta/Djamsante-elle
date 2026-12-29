// Même porte que le reste de l'espace personnel : le code de l'application.
import { Stack } from 'expo-router';
import { useSession } from '../../state/session';
import { PrivateGate } from '../../ui/PrivateGate';

export default function PorteLayout() {
  const { palette } = useSession();
  return (
    <PrivateGate>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }} />
    </PrivateGate>
  );
}
