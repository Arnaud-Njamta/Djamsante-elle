// Compte en ligne : une seule porte pour tous les écrans, le code de l'application.
import { Stack } from 'expo-router';
import { useSession } from '../../state/session';
import { PrivateGate } from '../../ui/PrivateGate';

export default function CompteLayout() {
  const { palette } = useSession();
  return (
    <PrivateGate>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.paper } }} />
    </PrivateGate>
  );
}
