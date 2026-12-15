// Profil de communauté (M12) : gardé dans le coffre du téléphone, effacé avec tout le reste.
import { useCallback, useEffect, useState } from 'react';
import type { ProfilCommunaute } from '../community/api.ts';
import type { Espace } from '../community/moderation.ts';
import { deviceSecretStore } from '../platform/secureStore';
import { SECRET_KEYS } from '../security/secretStore.ts';

export const AVATARS = ['🌸', '🌺', '🌻', '🌙', '⭐', '🦋', '🌿', '💜', '🌍', '🔥'];
export const COULEURS = ['#5034A3', '#08796F', '#B83A62', '#7055C6', '#785220'];

export function useCommunityProfile(espace: Espace | null) {
  const [profil, setProfil] = useState<ProfilCommunaute | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    deviceSecretStore
      .get(SECRET_KEYS.communaute)
      .then((raw) => {
        if (raw && espace) {
          const p = JSON.parse(raw) as ProfilCommunaute;
          // L'espace suit toujours l'âge ; une mineure n'a jamais de nom réel (F12.3).
          setProfil({ ...p, espace, nomReel: espace === 'ado' ? null : p.nomReel });
        }
      })
      .finally(() => setLoaded(true));
  }, [espace]);
  const save = useCallback(
    async (p: ProfilCommunaute) => {
      const clean = { ...p, espace: espace ?? p.espace, pseudo: p.pseudo.trim().slice(0, 24), nomReel: (espace ?? p.espace) === 'ado' ? null : p.nomReel?.trim().slice(0, 40) || null, bio: p.bio?.trim().slice(0, 140) || undefined };
      await deviceSecretStore.set(SECRET_KEYS.communaute, JSON.stringify(clean));
      setProfil(clean);
    },
    [espace],
  );
  /** Quitter la communauté : le profil est effacé du téléphone. */
  const leave = useCallback(async () => {
    await deviceSecretStore.delete(SECRET_KEYS.communaute);
    setProfil(null);
  }, []);
  return { profil, loaded, save, leave };
}
