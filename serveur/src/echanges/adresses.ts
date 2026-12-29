// Adresses des échanges. Chaque champ accepté est nommé ici ; tout autre champ est refusé.
import type { FastifyInstance } from 'fastify';
import { MOTIFS_SIGNALEMENT, type MotifSignalement } from '../../../src/community/moderation.ts';
import { ID, objet, secretDe, type Repondre } from '../comptes/adresses.ts';
import type { Acces } from '../droits/acces.ts';
import type { Reaction } from './commun.ts';
import { Contributions, type Publication } from './contributions.ts';
import { Moderation } from './moderation.ts';
import { Salons, type ReglageSalon } from './salons.ts';

type Id = { Params: { id: string } };

export function brancherEchanges(app: FastifyInstance, acces: Acces, repondre: Repondre): void {
  const contributions = new Contributions(acces);
  const salons = new Salons(acces);
  const moderation = new Moderation(acces);

  const uuid = ID.properties.id!;
  const ouNul = (x: object) => ({ anyOf: [x, { type: 'null' }] });
  const texte = { type: 'string', maxLength: 4000 }; // longueur exacte vérifiée après nettoyage
  const titre = ouNul({ type: 'string', maxLength: 400 });
  const mot = { type: 'string', pattern: '^[a-z_]{2,40}$' };
  const oui = { type: 'boolean' };
  const un = (...v: string[]) => ({ type: 'string', enum: v });
  const motif = un(...MOTIFS_SIGNALEMENT);
  const version = { type: 'integer', minimum: 1, maximum: 1_000_000 };
  const facultatif = (properties: Record<string, object>) => ({ type: 'object', additionalProperties: false, properties });
  const AVANT = { type: 'string', pattern: '^[1-9][0-9]{0,14}$' };
  const nombre = (x?: string) => (x ? Number(x) : undefined);

  // Lire et écrire ------------------------------------------------------------------------------------
  app.get<{ Querystring: { categorie?: string; avant?: string; q?: string; favoris?: string } }>(
    '/v1/publications',
    { schema: { querystring: facultatif({ categorie: mot, avant: AVANT, q: { type: 'string', maxLength: 60 }, favoris: un('1') }) } },
    (q, rep) => repondre(rep, 200, async () => contributions.fil(secretDe(q), { categorie: q.query.categorie, avant: nombre(q.query.avant), q: q.query.q, favoris: q.query.favoris === '1' })),
  );
  app.post<{ Body: Publication }>(
    '/v1/publications',
    { schema: { body: objet({ categorie: mot, sousTheme: ouNul(mot), nature: un('temoignage', 'question', 'astuce'), titre, texte, anonyme: oui }) } },
    (q, rep) => repondre(rep, 201, async () => contributions.publier(secretDe(q), q.body)),
  );
  app.get<Id>('/v1/publications/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 200, async () => contributions.publication(secretDe(q), q.params.id)));
  app.post<Id & { Body: { texte: string; anonyme: boolean; repondA: string | null } }>(
    '/v1/publications/:id/reponses',
    { schema: { params: ID, body: objet({ texte, anonyme: oui, repondA: ouNul(uuid) }) } },
    (q, rep) => repondre(rep, 201, async () => contributions.repondre(secretDe(q), q.params.id, q.body)),
  );

  // Agir sur un texte, quel que soit son genre ----------------------------------------------------------
  app.put<Id & { Body: { types: Reaction[] } }>(
    '/v1/contributions/:id/reactions',
    { schema: { params: ID, body: objet({ types: { type: 'array', maxItems: 3, uniqueItems: true, items: un('soutien', 'merci', 'moi_aussi') } }) } },
    (q, rep) => repondre(rep, 200, async () => contributions.reagir(secretDe(q), q.params.id, q.body.types)),
  );
  app.post<Id & { Body: { motif: MotifSignalement } }>('/v1/contributions/:id/signaler', { schema: { params: ID, body: objet({ motif }) } }, (q, rep) => repondre(rep, 204, async () => contributions.signaler(secretDe(q), q.params.id, q.body.motif)));
  app.post<Id>('/v1/contributions/:id/bloquer', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => contributions.bloquer(secretDe(q), q.params.id)));

  // Ses propres textes ----------------------------------------------------------------------------------
  app.get('/v1/moi/contributions', (q, rep) => repondre(rep, 200, async () => contributions.miennes(secretDe(q))));
  app.put<Id & { Body: { titre: string | null; texte: string; version: number } }>(
    '/v1/moi/contributions/:id',
    { schema: { params: ID, body: objet({ titre, texte, version }) } },
    (q, rep) => repondre(rep, 200, async () => contributions.modifier(secretDe(q), q.params.id, q.body)),
  );
  app.delete<Id>('/v1/moi/contributions/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => contributions.supprimer(secretDe(q), q.params.id)));
  app.post<Id & { Body: { texte: string } }>('/v1/moi/contributions/:id/recours', { schema: { params: ID, body: objet({ texte }) } }, (q, rep) => repondre(rep, 204, async () => contributions.recourir(secretDe(q), q.params.id, q.body.texte)));
  app.get('/v1/moi/signalements', (q, rep) => repondre(rep, 200, async () => contributions.mesSignalements(secretDe(q))));
  app.get('/v1/moi/blocages', (q, rep) => repondre(rep, 200, async () => contributions.blocages(secretDe(q))));
  app.delete<Id>('/v1/moi/blocages/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => contributions.debloquer(secretDe(q), q.params.id)));

  // Salons ----------------------------------------------------------------------------------------------
  app.get('/v1/salons', (q, rep) => repondre(rep, 200, async () => salons.liste(secretDe(q))));
  app.get<Id & { Querystring: { avant?: string; revision?: string } }>(
    '/v1/salons/:id',
    { schema: { params: ID, querystring: facultatif({ avant: AVANT, revision: { type: 'string', pattern: '^[0-9a-f]{16}$' } }) } },
    (q, rep) => repondre(rep, 200, async () => salons.lire(secretDe(q), q.params.id, { avant: nombre(q.query.avant), revision: q.query.revision })),
  );
  app.post<Id>('/v1/salons/:id/entrer', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => salons.entrer(secretDe(q), q.params.id)));
  app.post<Id>('/v1/salons/:id/sortir', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => salons.sortir(secretDe(q), q.params.id)));
  app.post<Id & { Body: { texte: string; repondA: string | null } }>(
    '/v1/salons/:id/messages',
    { schema: { params: ID, body: objet({ texte, repondA: ouNul(uuid) }) } },
    (q, rep) => repondre(rep, 201, async () => salons.ecrire(secretDe(q), q.params.id, q.body)),
  );

  // Équipe ----------------------------------------------------------------------------------------------
  const SALON = objet({ categorie: mot, titreFr: texte, titreEn: texte, descriptionFr: texte, descriptionEn: texte, visibilite: un('apercu', 'description', 'cache'), entree: un('libre', 'fermee'), ouvert: oui });
  app.post<{ Body: ReglageSalon }>('/v1/equipe/salons', { schema: { body: SALON } }, (q, rep) => repondre(rep, 201, async () => salons.creer(secretDe(q), q.body)));
  app.put<Id & { Body: ReglageSalon }>('/v1/equipe/salons/:id', { schema: { params: ID, body: SALON } }, (q, rep) => repondre(rep, 204, async () => salons.regler(secretDe(q), q.params.id, q.body)));
  app.get('/v1/equipe/file', (q, rep) => repondre(rep, 200, async () => moderation.file(secretDe(q))));
  app.post<Id & { Body: { version: number; action: 'laisser' | 'retirer'; motif: MotifSignalement | null } }>(
    '/v1/equipe/contributions/:id/decision',
    { schema: { params: ID, body: objet({ version, action: un('laisser', 'retirer'), motif: ouNul(motif) }) } },
    (q, rep) => repondre(rep, 204, async () => moderation.decider(secretDe(q), q.params.id, q.body)),
  );
  app.post<Id & { Body: { jours: number; motif: MotifSignalement } }>(
    '/v1/equipe/contributions/:id/suspendre',
    { schema: { params: ID, body: objet({ jours: { type: 'integer', enum: [1, 7, 30] }, motif }) } },
    (q, rep) => repondre(rep, 204, async () => moderation.suspendre(secretDe(q), q.params.id, q.body)),
  );
  app.get('/v1/equipe/suspensions', (q, rep) => repondre(rep, 200, async () => moderation.suspensions(secretDe(q))));
  app.delete<Id>('/v1/equipe/suspensions/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => moderation.lever(secretDe(q), q.params.id)));
  app.get('/v1/equipe/recours', (q, rep) => repondre(rep, 200, async () => moderation.recours(secretDe(q))));
  app.post<Id & { Body: { version: number; issue: 'maintenir' | 'retablir' } }>(
    '/v1/equipe/recours/:id',
    { schema: { params: ID, body: objet({ version, issue: un('maintenir', 'retablir') }) } },
    (q, rep) => repondre(rep, 204, async () => moderation.juger(secretDe(q), q.params.id, q.body.version, q.body.issue)),
  );
  app.get('/v1/equipe/permanences', (q, rep) => repondre(rep, 200, async () => moderation.permanences(secretDe(q))));
  const DATE = { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]{5,12}Z$' };
  app.post<{ Body: { debut: string; fin: string } }>('/v1/equipe/permanences', { schema: { body: objet({ debut: DATE, fin: DATE }) } }, (q, rep) => repondre(rep, 201, async () => moderation.prevoir(secretDe(q), q.body.debut, q.body.fin)));
  app.delete<Id>('/v1/equipe/permanences/:id', { schema: { params: ID } }, (q, rep) => repondre(rep, 204, async () => moderation.arreter(secretDe(q), q.params.id)));
}
