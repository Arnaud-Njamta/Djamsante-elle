import { Redirect } from 'expo-router';
import { useSession } from '../state/session';

// L'application s'ouvre sur l'espace public tant que l'espace personnel est verrouillé.
export default function Entry() {
  const s = useSession();
  if (s.accueil === 'aucun') return <Redirect href="/langue" />;
  return <Redirect href={s.unlocked ? '/accueil' : '/apprendre'} />;
}
