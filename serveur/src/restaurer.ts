// npm run journal -- <fichier> : copie la liste des suppressions. npm run rejouer -- <fichier> : l'applique après une restauration.
import { readFile, writeFile } from 'node:fs/promises';
import { lireJournal, rejouer } from './commun/restauration.ts';
import { lireReglagesMigration } from './reglages.ts';

const [action, fichier] = process.argv.slice(2);
try {
  const { base } = lireReglagesMigration(process.env);
  if (!fichier) throw new Error('Indique un fichier, par exemple : npm run journal -- journal.json');
  if (action === 'journal') {
    const j = await lireJournal(base);
    await writeFile(fichier, JSON.stringify(j), { mode: 0o600 });
    console.log(`${j.length} lignes copiées dans ${fichier}. Garde ce fichier ailleurs que la base.`);
  } else {
    const r = await rejouer(base, JSON.parse(await readFile(fichier, 'utf8')));
    console.log(`Comptes supprimés de nouveau : ${r.comptes}. Textes supprimés : ${r.textes}. Textes cachés à relire : ${r.aRelire}.`);
  }
} catch (e) {
  console.error(e instanceof Error && e.message ? e.message : 'Base injoignable. Lance « npm run base ».');
  process.exitCode = 1;
}
