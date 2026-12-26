// Fichiers de la phrase de secours (C3) : dossier privé de l'application, hors du coffre et hors de la base.
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { FileOps } from '../security/recoveryVault.ts';

const nativeFiles: FileOps = {
  async read(nom) {
    const f = new File(Paths.document, nom);
    return f.exists ? await f.text() : null;
  },
  async write(nom, texte) {
    await new File(Paths.document, nom).write(texte);
  },
  async remove(nom) {
    const f = new File(Paths.document, nom);
    if (f.exists) f.delete();
  },
};

// Web : aperçu visuel seulement, tout reste en mémoire comme le coffre.
const memoire = new Map<string, string>();
const webFiles: FileOps = {
  read: async (nom) => memoire.get(nom) ?? null,
  write: async (nom, texte) => void memoire.set(nom, texte),
  remove: async (nom) => void memoire.delete(nom),
};

export const recoveryFiles: FileOps = Platform.OS === 'web' ? webFiles : nativeFiles;
