import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { Debit } from '../commun/debit.ts';
import { estAdressePrivee } from '../commun/reseau.ts';

/** Volontairement pauvre : ni adresse IP, ni adresse complète, ni en-tête, ni texte, ni message d'erreur. */
export type LigneJournal = { heure: string; methode: string; route: string; statut: number; ms: number; type?: string };
export type Dependances = { baseRepond: () => Promise<void>; journal: (l: LigneJournal) => void };

const SERVICE = { service: 'djamsante-communaute', mode: 'local' } as const;

export function creerServeur({ baseRepond, journal }: Dependances): FastifyInstance {
  const types = new WeakMap<FastifyRequest, string>();
  const entetes = (rep: FastifyReply) => rep.header('cache-control', 'no-store').header('x-content-type-options', 'nosniff');
  const enErreur = (e: unknown, q: FastifyRequest, rep: FastifyReply) => {
    const statut = (e as { statusCode?: number }).statusCode ?? 500;
    if (statut >= 400 && statut < 500) return entetes(rep).code(statut).send({ erreur: 'demande_invalide' });
    types.set(q, e instanceof Error ? e.name : 'inconnu');
    return entetes(rep).code(500).send({ erreur: 'interne' });
  };

  // Un salon ouvert demande 12 appels par minute. L'adresse a plus de marge : un opérateur mobile y met beaucoup de monde.
  const parAppareil = new Debit(300, 3);
  const parAdresse = new Debit(3000, 50);

  const app = Fastify({
    logger: false,
    trustProxy: false,
    bodyLimit: 32 * 1024,
    requestTimeout: 10_000,
    // Un champ inconnu est refusé, et non retiré ou converti en silence.
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
    frameworkErrors: enErreur,
  });

  app.addHook('onRequest', async (q, rep) => {
    entetes(rep);
    if (!estAdressePrivee(q.socket.remoteAddress)) return rep.code(403).send({ erreur: 'interdit' });
    const connexion = q.headers.authorization;
    const attente = parAdresse.prendre(q.socket.remoteAddress ?? '') || (connexion ? parAppareil.prendre(connexion) : 0);
    if (attente) return rep.code(429).header('retry-after', String(attente)).send({ erreur: 'trop_essais' });
  });
  app.addHook('onResponse', async (q, rep) => {
    const type = types.get(q);
    journal({ heure: new Date().toISOString(), methode: q.method, route: q.routeOptions.url ?? 'inconnue', statut: rep.statusCode, ms: Math.round(rep.elapsedTime), ...(type ? { type } : {}) });
  });
  app.setErrorHandler(enErreur);
  app.setNotFoundHandler((_q, rep) => rep.code(404).send({ erreur: 'introuvable' }));

  app.get('/v1/etat', async (_q, rep) => {
    try {
      await baseRepond();
      return { ...SERVICE, etat: 'pret' };
    } catch {
      return rep.code(503).send({ ...SERVICE, etat: 'base_indisponible' });
    }
  });
  return app;
}
