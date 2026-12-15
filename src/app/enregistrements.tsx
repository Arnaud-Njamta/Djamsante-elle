// Mes enregistrements : publications et articles gardés de côté, chiffrés sur le téléphone.
import { router } from 'expo-router';
import { espaceFor } from '../community/moderation.ts';
import { useSession } from '../state/session';
import { Note, Screen, TopBar, Txt } from '../ui/components';
import { useLayout } from '../ui/layout';
import { PrivateGate } from '../ui/PrivateGate';
import { SavedList } from '../ui/SavedList';

function Enregistrements() {
  const s = useSession();
  const { t, profil } = s;
  const L = useLayout();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="eyebrow">{t.tabs.communaute}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{t.social.actions.enregistrees}</Txt>
      <Note icon="lock">{t.social.profil.enregistreesTexte}</Note>
      <SavedList espace={espace} />
    </Screen>
  );
}

export default function EnregistrementsScreen() {
  return (
    <PrivateGate>
      <Enregistrements />
    </PrivateGate>
  );
}
