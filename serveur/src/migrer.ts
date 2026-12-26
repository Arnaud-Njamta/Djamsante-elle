import { DOSSIER_SQL, migrer } from './commun/migrations.ts';
import { lireReglagesMigration } from './reglages.ts';

try {
  const r = lireReglagesMigration(process.env);
  const faites = await migrer(r.base, r.motDePasseServeur, DOSSIER_SQL);
  console.log(faites.length ? `Appliqué : ${faites.join(', ')}` : 'La base est déjà à jour.');
} catch (e) {
  // 28P01 : la base garde le mot de passe d'un ancien .env.local.
  if ((e as { code?: string }).code === '28P01') console.error('Mot de passe refusé par la base. Si .env.local a été recréé : « npm run base:effacer », puis « npm run base ».');
  else console.error(e instanceof Error && e.message ? e.message : 'Base injoignable. Lance « npm run base ».');
  process.exitCode = 1;
}
