import { creerInvitation } from './comptes/invitations.ts';
import { lireReglagesMigration } from './reglages.ts';

try {
  const i = await creerInvitation(lireReglagesMigration(process.env).base);
  console.log(`Invitation pour un compte FICTIF, une seule fois : ${i.match(/.{5}/g)?.join('-')}`);
} catch (e) {
  console.error((e as { code?: string }).code === '42P01' ? 'Lance d’abord « npm run migrer ».' : e instanceof Error && e.message ? e.message : 'Base injoignable. Lance « npm run base ».');
  process.exitCode = 1;
}
