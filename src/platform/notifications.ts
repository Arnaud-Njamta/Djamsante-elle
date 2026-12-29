// Notifications locales : programmées sur le téléphone, aucun serveur ni jeton d'envoi.
import { Platform } from 'react-native';
import type { Echeance } from '../domain/rappels.ts';

export const RAPPELS_POSSIBLES = Platform.OS !== 'web';
const CANAL = 'rappels';

// Chargé seulement au besoin : inutile dans le navigateur, et rien ne démarre tant qu'aucun rappel n'existe.
let charge: Promise<typeof import('expo-notifications')> | null = null;
const module_ = () =>
  (charge ??= import('expo-notifications').then((N) => {
    N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
    return N;
  }));

export async function demanderPermission(): Promise<boolean> {
  if (!RAPPELS_POSSIBLES) return false;
  const N = await module_();
  if (Platform.OS === 'android') {
    // Android 13 demande la permission seulement si un canal existe déjà. Contenu masqué sur l'écran verrouillé.
    await N.setNotificationChannelAsync(CANAL, { name: 'Notes', importance: N.AndroidImportance.DEFAULT, lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE });
  }
  const deja = await N.getPermissionsAsync();
  if (deja.granted) return true;
  if (!deja.canAskAgain) return false;
  return (await N.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } })).granted;
}

/** Remplace tous les rappels programmés. Le texte est le même pour tous. */
export async function programmer(echeances: Echeance[], texte: { titre: string; message: string }): Promise<void> {
  if (!RAPPELS_POSSIBLES) return;
  const N = await module_();
  await N.cancelAllScheduledNotificationsAsync();
  if (!echeances.length || !(await N.getPermissionsAsync()).granted) return;
  for (const e of echeances) {
    const [hour, minute] = e.heure.split(':').map(Number);
    let trigger: import('expo-notifications').SchedulableNotificationTriggerInput;
    if (e.quotidien) trigger = { type: N.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CANAL };
    else {
      const [y, m, d] = e.date.split('-').map(Number);
      trigger = { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(y, m - 1, d, hour, minute), channelId: CANAL };
    }
    // Aucune donnée jointe : rien ne dit au système à quoi sert ce rappel.
    await N.scheduleNotificationAsync({ content: { title: texte.titre, body: texte.message, sound: false }, trigger });
  }
}

export async function toutAnnuler(): Promise<void> {
  if (!RAPPELS_POSSIBLES) return;
  const N = await module_();
  await N.cancelAllScheduledNotificationsAsync();
  await N.dismissAllNotificationsAsync();
}
