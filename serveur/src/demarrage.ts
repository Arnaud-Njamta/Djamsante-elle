import { networkInterfaces } from 'node:os';
import { ouvrirBase, verifierCompte } from './commun/base.ts';
import { Limites } from './commun/limites.ts';
import { adressesLocales } from './commun/reseau.ts';
import { brancherComptes } from './comptes/adresses.ts';
import { creerServeur } from './http/serveur.ts';
import { ErreurReglage, lireReglages } from './reglages.ts';

async function demarrer() {
  const r = lireReglages(process.env, process.argv.slice(2));
  const base = ouvrirBase(r.base);
  try {
    await verifierCompte(base);
  } catch (e) {
    await base.end();
    if (e instanceof Error && e.message.startsWith('Le compte')) throw new ErreurReglage(e.message);
    throw new ErreurReglage('Base injoignable. Lance « npm run base », puis « npm run migrer ».');
  }
  const app = creerServeur({ baseRepond: async () => void (await base.query('SELECT 1')), journal: (l) => console.log(JSON.stringify(l)) });
  brancherComptes(app, base, new Limites());
  app.addHook('onClose', () => base.end());
  await app.listen({ host: r.hote, port: r.port });

  console.log(`Serveur local prêt : http://127.0.0.1:${r.port}/v1/etat`);
  if (r.wifi) {
    console.log('Ouvert au réseau Wi-Fi, sans chiffrement : données fictives seulement.');
    for (const a of adressesLocales(networkInterfaces())) console.log(`Depuis l’iPad, essaie : http://${a}:${r.port}/v1/etat`);
  }
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void app.close());
}

demarrer().catch((e: unknown) => {
  if (e instanceof ErreurReglage) console.error(e.message);
  else if ((e as NodeJS.ErrnoException).code === 'EADDRINUSE') console.error('Ce port est déjà utilisé. Ferme l’autre serveur ou change DJAM_PORT.');
  else console.error('Démarrage impossible.', (e as Error).name);
  process.exit(1);
});
