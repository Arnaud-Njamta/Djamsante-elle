// Crée une seule fois les réglages locaux, avec des mots de passe tirés au hasard. Ce fichier n'est jamais envoyé sur GitHub.
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function preparer(fichier: string): Promise<boolean> {
  const secret = () => randomBytes(24).toString('hex');
  const migration = secret();
  const essais = secret();
  const texte = `# Réglages locaux, créés par « npm run preparer ». Ne pas partager.
DJAM_MODE=local
DJAM_PORT=4100
DJAM_MOT_DE_PASSE_MIGRATION=${migration}
DJAM_BASE_MIGRATION=postgres://djam_migration:${migration}@127.0.0.1:5433/djamsante_communaute
DJAM_BASE_SERVEUR=postgres://djam_serveur:${secret()}@127.0.0.1:5433/djamsante_communaute
# Base jetable, réservée aux tests automatiques.
DJAM_MOT_DE_PASSE_ESSAIS=${essais}
DJAM_TEST_BASE=postgres://djam_essais:${essais}@127.0.0.1:5434/postgres
`;
  try {
    await writeFile(fichier, texte, { flag: 'wx', mode: 0o600 });
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw e;
  }
}

if (import.meta.main) {
  const cree = await preparer(join(import.meta.dirname, '..', '.env.local'));
  console.log(cree ? 'Réglages créés dans serveur/.env.local' : 'serveur/.env.local existe déjà : rien n’a été changé.');
}
