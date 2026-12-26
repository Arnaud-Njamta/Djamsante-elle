// Adresses des comptes. Chaque champ accepté est nommé ici ; tout autre champ est refusé.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import type { Limites, Usage } from '../commun/limites.ts';
import { Comptes, Refus, type Appareil, type CodePropose } from './comptes.ts';

const texte = (pattern: string) => ({ type: 'string', pattern });
const HEX32 = texte('^[0-9a-f]{64}$');
const HEX16 = texte('^[0-9a-f]{32}$');
const COURT = texte('^[0-9A-HJKMNP-TV-Z]{8}$');
const APPAREIL = { type: 'string', enum: ['telephone', 'tablette'] };
const objet = (properties: Record<string, object>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const CODE = objet({ identifiant: HEX16, verificateur: HEX32 });
const ID = objet({ id: texte('^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$') });

function secretDe(q: FastifyRequest): string {
  const m = /^Bearer ([0-9a-f]{64})$/.exec(q.headers.authorization ?? '');
  if (!m?.[1]) throw new Refus(401, 'connexion_requise');
  return m[1];
}

export function brancherComptes(app: FastifyInstance, base: pg.Pool, limites: Limites): void {
  const comptes = new Comptes(base);

  const repondre = async (rep: FastifyReply, statut: number, fn: () => Promise<unknown>) => {
    try {
      const r = await fn();
      return await rep.code(statut).send(r);
    } catch (e) {
      if (e instanceof Refus) return rep.code(e.statut).send({ erreur: e.motif });
      // Valeur déjà prise : jamais dire par qui.
      if ((e as { code?: string }).code === '23505') return rep.code(409).send({ erreur: 'conflit' });
      throw e;
    }
  };
  /** Pour les adresses ouvertes sans connexion : l'essai est compté avant d'être vérifié. */
  const freiner = async (usage: Usage, q: FastifyRequest, rep: FastifyReply, statut: number, fn: () => Promise<unknown>) => {
    const ip = q.socket.remoteAddress ?? '';
    const attente = limites.essayer(usage, ip);
    if (attente) return rep.code(429).header('retry-after', String(attente)).send({ erreur: 'trop_essais' });
    return repondre(rep, statut, async () => {
      const r = await fn();
      limites.reussi(usage, ip);
      return r;
    });
  };

  app.post<{ Body: { invitation: string; session: string; appareil: Appareil; code: CodePropose } }>(
    '/v1/comptes',
    { schema: { body: objet({ invitation: texte('^[0-9A-HJKMNP-TV-Z]{20}$'), session: HEX32, appareil: APPAREIL, code: CODE }) } },
    (q, rep) => freiner('invitation', q, rep, 201, async () => ({ etat: await comptes.creer(q.body) })),
  );
  app.post<{ Body: { identifiant: string; preuve: string; session: string; appareil: Appareil } }>(
    '/v1/recuperation/code',
    { schema: { body: objet({ identifiant: HEX16, preuve: HEX32, session: HEX32, appareil: APPAREIL }) } },
    (q, rep) => freiner('code', q, rep, 200, async () => ({ etat: await comptes.recuperer(q.body) })),
  );
  app.post<{ Body: { code: string; session: string; appareil: Appareil } }>(
    '/v1/appairages/demander',
    { schema: { body: objet({ code: COURT, session: HEX32, appareil: APPAREIL }) } },
    (q, rep) => freiner('appairage', q, rep, 200, async () => ({ controle: await comptes.demanderAjout(q.body) })),
  );

  app.get('/v1/moi', (q, rep) => repondre(rep, 200, async () => comptes.moi(secretDe(q))));
  app.post<{ Body: CodePropose }>('/v1/moi/code', { schema: { body: CODE } }, (q, rep) => repondre(rep, 204, async () => comptes.renouveler(secretDe(q), q.body)));
  app.post<{ Body: { preuve: string; consequences: string } }>(
    '/v1/moi/code/confirmer',
    { schema: { body: objet({ preuve: HEX32, consequences: { type: 'string', enum: ['v1'] } }) } },
    (q, rep) => repondre(rep, 200, async () => ({ etat: await comptes.confirmerCode(secretDe(q), q.body) })),
  );
  app.get('/v1/moi/sessions', (q, rep) => repondre(rep, 200, async () => comptes.sessions(secretDe(q))));
  app.delete('/v1/moi/sessions', (q, rep) => repondre(rep, 204, async () => comptes.fermerAutres(secretDe(q))));
  app.delete<{ Params: { id: string } }>('/v1/moi/sessions/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => comptes.fermer(secretDe(q), q.params.id)));
  app.post<{ Body: { code: string } }>('/v1/moi/appairages', { schema: { body: objet({ code: COURT }) } }, (q, rep) => repondre(rep, 201, async () => comptes.proposerTelephone(secretDe(q), q.body.code)));
  app.get<{ Params: { id: string } }>('/v1/moi/appairages/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 200, async () => comptes.voirAjout(secretDe(q), q.params.id)));
  app.delete<{ Params: { id: string } }>('/v1/moi/appairages/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => comptes.annulerAjout(secretDe(q), q.params.id)));
  app.post<{ Params: { id: string }; Body: { controle: string } }>(
    '/v1/moi/appairages/:id/accepter',
    { schema: { params: ID, body: objet({ controle: texte('^[0-9]{6}$') }) } },
    (q, rep) => repondre(rep, 204, async () => comptes.accepterAjout(secretDe(q), q.params.id, q.body.controle)),
  );
}
