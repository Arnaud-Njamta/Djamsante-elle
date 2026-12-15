import { router } from 'expo-router';
import { espaceFor } from '../community/moderation.ts';
import { useCommunityProfile } from '../state/communityProfile';
import { useSession } from '../state/session';
import { CommunityProfileForm } from '../ui/CommunityProfileForm';
import { Card, Screen, TopBar, Txt } from '../ui/components';
import { PrivateGate } from '../ui/PrivateGate';

function ProfilCommunaute() {
  const { t, profil } = useSession();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  if (!espace || !cp.loaded) return null;
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{espace === 'ado' ? t.communaute.espaceAdo : t.communaute.espaceAdulte}</Txt>
      <Txt variant="title">{t.communaute.profilTitre}</Txt>
      <Card>
        <CommunityProfileForm
          espace={espace}
          initial={cp.profil}
          cta={t.communaute.enregistrer}
          onSave={async (x) => {
            await cp.save(x);
            router.back();
          }}
        />
      </Card>
    </Screen>
  );
}

export default function Screen_() {
  return (
    <PrivateGate>
      <ProfilCommunaute />
    </PrivateGate>
  );
}
