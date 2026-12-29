// Relie le compte communautaire au téléphone : coffre, hasard et serveur d'essai. Aucune donnée de santé ne passe ici.
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Dimensions, Platform } from 'react-native';
import { lireAdresse } from '../community/adresseServeur.ts';
import type { ProfilCommunaute } from '../community/api.ts';
import { CompteTelephone, ErreurCompte, type Envoyer, type Ouverture } from '../community/compteTelephone.ts';
import { Echanges, type Discussions } from '../community/echanges.ts';
import { creerSalonsDemo } from '../community/salonsDemo.ts';
import { creerEnvoyer } from '../community/envoiHttp.ts';
import { fill, type Dict } from '../i18n/index.ts';
import { deviceRandom } from '../platform/random.ts';
import { deviceSecretStore } from '../platform/secureStore.ts';
import { SECRET_KEYS } from '../security/secretStore.ts';

export const ADRESSE = lireAdresse(process.env.EXPO_PUBLIC_COMMUNAUTE_URL, __DEV__);
/** Sans adresse de serveur, l'application garde sa démonstration, inchangée. */
export const DEMONSTRATION = ADRESSE.mode === 'demonstration';

const sansServeur: Envoyer = async () => {
  throw new Error('aucun serveur');
};
const { width, height } = Dimensions.get('window');
export const compte = new CompteTelephone({
  coffre: deviceSecretStore,
  alea: deviceRandom,
  envoyer: ADRESSE.mode === 'serveur' ? creerEnvoyer(ADRESSE.url, (u, o) => fetch(u, o)) : sansServeur,
  appareil: Math.min(width, height) >= 600 || (Platform.OS === 'ios' && Platform.isPad) ? 'tablette' : 'telephone',
});

/** Publications, salons et modération : mêmes adresses et même connexion que le compte. */
export const echanges = new Echanges((methode, chemin, corps) => compte.connecte(methode, chemin, corps));

let profilDemo = { nom: 'Moi', avatar: '🌸', couleur: '#5034A3' };
const salonsDemo = creerSalonsDemo(() => profilDemo);
export const choisirProfilDemo = (p: typeof profilDemo) => {
  profilDemo = p;
};
/** Mêmes écrans de discussion avec ou sans serveur ; sans serveur, tout reste sur ce téléphone. */
export const discussions: Discussions = DEMONSTRATION ? salonsDemo : echanges;

export function texteErreur(t: Dict, e: unknown): string {
  const x = t.compte.erreurs;
  if (!(e instanceof ErreurCompte)) return x.interne;
  if (e.motif === 'trop_essais') return fill(x.trop_essais, { temps: e.attendre >= 60 ? `${Math.ceil(e.attendre / 60)} min` : `${e.attendre} s` });
  const raisons: Record<string, string> = { ...t.communaute.refus, equipe: x.equipe };
  if (e.motif === 'texte_refuse') return raisons[e.raison ?? ''] ?? x.demande_invalide;
  return ({ ...x, ...t.echanges.erreurs } as Record<string, string>)[e.motif] ?? x.interne;
}

/** Donnée du serveur relue à chaque passage sur l'écran. Une coupure garde la dernière version affichée. */
export function useServeur<T>(lire: () => Promise<T>) {
  const [vue, setVue] = useState<T | null>(null);
  const [erreur, setErreur] = useState<unknown>(null);
  const lireRef = useRef(lire);
  const recharger = useCallback(async () => {
    try {
      setVue(await lireRef.current());
      setErreur(null);
    } catch (e) {
      setErreur(e);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void recharger();
    }, [recharger]),
  );
  return { vue, erreur, recharger };
}
export const useOuverture = () => useServeur<Ouverture>(() => compte.ouvrir());

/** Lance une action, empêche le double appui et traduit l'erreur. */
export function useAction(t: Dict) {
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState('');
  const enCours = useRef(false);
  const lancer = async (fn: () => Promise<void>) => {
    if (enCours.current) return;
    enCours.current = true;
    setOccupe(true);
    setMessage('');
    try {
      await fn();
    } catch (e) {
      setMessage(texteErreur(t, e));
    } finally {
      enCours.current = false;
      setOccupe(false);
    }
  };
  return { occupe, message, lancer };
}

/** Profil de la démonstration, gardé sur le téléphone. Seulement proposé : il ne part jamais tout seul. */
export async function ancienProfil(): Promise<ProfilCommunaute | null> {
  try {
    const brut = await deviceSecretStore.get(SECRET_KEYS.communaute);
    return brut ? (JSON.parse(brut) as ProfilCommunaute) : null;
  } catch {
    return null;
  }
}
