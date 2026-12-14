// Effacement complet (SEC-06). Chaque étape est tentée même si une autre échoue,
// et le rapport dit ce qui a réussi : un effacement « à moitié » ne doit jamais passer pour complet.
import { ALL_SECRET_KEYS, type SecretStore } from './secretStore.ts';

export type WipeDeps = {
  store: SecretStore;
  closeDatabase: () => Promise<void>;
  deleteDatabase: () => Promise<void>; // base + -wal, -shm, -journal
  deleteAppFiles: () => Promise<void>; // PDF, exports, historique de l'assistante
  deleteRemoteBackup?: () => Promise<void>; // sauvegarde en ligne, si l'utilisatrice en a une
};

export type WipeStep = { step: string; ok: boolean; error?: string };

export async function wipeEverything(deps: WipeDeps): Promise<{ complete: boolean; steps: WipeStep[] }> {
  const steps: WipeStep[] = [];
  const run = async (step: string, fn: () => Promise<void>) => {
    try {
      await fn();
      steps.push({ step, ok: true });
    } catch (e) {
      steps.push({ step, ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  };
  await run('fermer la base', deps.closeDatabase);
  await run('supprimer la base et ses journaux', deps.deleteDatabase);
  await run('supprimer les fichiers', deps.deleteAppFiles);
  if (deps.deleteRemoteBackup) await run('supprimer la sauvegarde en ligne', deps.deleteRemoteBackup);
  // Les clés en dernier : si la suppression de la base échoue, la clé effacée rend quand même les données illisibles.
  for (const key of ALL_SECRET_KEYS) await run(`supprimer ${key}`, () => deps.store.delete(key));
  // « fermer la base » peut échouer si elle n'était pas ouverte : cela ne rend pas l'effacement incomplet.
  const complete = steps.filter((s) => s.step !== 'fermer la base').every((s) => s.ok);
  return { complete, steps };
}
