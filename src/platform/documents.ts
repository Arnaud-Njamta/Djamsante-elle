// Document à partager : le PDF est écrit dans le dossier temporaire privé, partagé, puis supprimé aussitôt.
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export async function partagerPdf(html: string, titre: string): Promise<void> {
  if (Platform.OS === 'web') {
    // Aperçu dans le navigateur : page imprimable, sans rien écrire.
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  const [Print, Sharing] = await Promise.all([import('expo-print'), import('expo-sharing')]);
  const { uri } = await Print.printToFileAsync({ html });
  try {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: titre });
  } finally {
    const f = new File(uri);
    if (f.exists) f.delete();
  }
}

/** Retire un document qui serait resté après une interruption pendant le partage. */
export async function effacerDocuments(): Promise<void> {
  if (Platform.OS === 'web') return;
  const d = new Directory(Paths.cache, 'Print');
  if (d.exists) d.delete();
}
