import { ACCES, creerInvitation, type Acces } from './comptes/invitations.ts';
import { lireReglagesMigration } from './reglages.ts';

// « adulte » ou « ado » : accès fictif d'essai. « moderatrice » ou « responsable » : compte d'équipe d'essai.
// Sans rien, le compte existe mais tout accès lui est refusé.
const choix = process.argv[2];
try {
  if (choix !== undefined && !ACCES.includes(choix as Acces)) throw new Error(`Choix possibles après « npm run inviter -- » : ${ACCES.join(', ')}, ou rien.`);
  const i = await creerInvitation(lireReglagesMigration(process.env).base, choix as Acces | undefined);
  console.log(`Invitation pour un compte FICTIF (accès : ${choix ?? 'aucun'}), une seule fois : ${i.match(/.{5}/g)?.join('-')}`);
} catch (e) {
  console.error((e as { code?: string }).code === '42P01' || (e as { code?: string }).code === '42703' ? 'Lance d’abord « npm run migrer ».' : e instanceof Error && e.message ? e.message : 'Base injoignable. Lance « npm run base ».');
  process.exitCode = 1;
}
