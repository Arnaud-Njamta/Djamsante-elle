import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creerServeur, type LigneJournal } from '../src/http/serveur.ts';

function monter(baseRepond = true) {
  const journal: LigneJournal[] = [];
  const app = creerServeur({ baseRepond: async () => { if (!baseRepond) throw new Error('mot de passe motsecret refusé'); }, journal: (l) => journal.push(l) });
  return { app, journal };
}

test('état : service prêt, sans version ni détail technique', async () => {
  const { app } = monter();
  const r = await app.inject('/v1/etat');
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json(), { service: 'djamsante-communaute', mode: 'local', etat: 'pret' });
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.equal(r.headers['x-powered-by'], undefined);
});

test('état : base arrêtée, réponse 503 sans détail', async () => {
  const { app } = monter(false);
  const r = await app.inject('/v1/etat');
  assert.equal(r.statusCode, 503);
  assert.deepEqual(r.json(), { service: 'djamsante-communaute', mode: 'local', etat: 'base_indisponible' });
});

test('réseau : une adresse publique est refusée, même avec un en-tête trompeur', async () => {
  const { app } = monter();
  const r = await app.inject({ url: '/v1/etat', remoteAddress: '8.8.8.8', headers: { 'x-forwarded-for': '192.168.1.2' } });
  assert.equal(r.statusCode, 403);
  assert.deepEqual(r.json(), { erreur: 'interdit' });
  assert.equal((await app.inject({ url: '/v1/etat', remoteAddress: '192.168.1.2' })).statusCode, 200);
});

test('adresse inconnue : même réponse neutre partout', async () => {
  const { app } = monter();
  for (const url of ['/', '/v1/equipe', '/v1/comptes', '/admin']) {
    const r = await app.inject(url);
    assert.equal(r.statusCode, 404, url);
    assert.deepEqual(r.json(), { erreur: 'introuvable' });
    assert.equal(r.headers['cache-control'], 'no-store');
  }
});

test('erreur interne : rien ne fuit dans la réponse ni le journal', async () => {
  const { app, journal } = monter();
  app.get('/essai', async () => { throw new Error('motsecret'); });
  const r = await app.inject('/essai');
  assert.equal(r.statusCode, 500);
  assert.deepEqual(r.json(), { erreur: 'interne' });
  assert.equal(JSON.stringify(journal).includes('motsecret'), false);
  assert.equal(journal.at(-1)?.type, 'Error');
});

test('champs : un champ inconnu est refusé, pas ignoré ; un message trop gros aussi', async () => {
  const { app } = monter();
  app.post('/essai', { schema: { body: { type: 'object', required: ['a'], additionalProperties: false, properties: { a: { type: 'string' } } } } }, async (q) => q.body);
  assert.equal((await app.inject({ method: 'POST', url: '/essai', payload: { a: 'x' } })).statusCode, 200);
  const refus = await app.inject({ method: 'POST', url: '/essai', payload: { a: 'x', annee_naissance: 1990 } });
  assert.equal(refus.statusCode, 400);
  assert.deepEqual(refus.json(), { erreur: 'demande_invalide' });
  assert.equal((await app.inject({ method: 'POST', url: '/essai', payload: { a: 5 } })).statusCode, 400);
  const gros = await app.inject({ method: 'POST', url: '/essai', payload: { a: 'x'.repeat(40_000) } });
  assert.equal(gros.statusCode, 413);
  assert.deepEqual(gros.json(), { erreur: 'demande_invalide' });
});

test('journal : méthode, route et statut seulement', async () => {
  const { app, journal } = monter();
  await app.inject({ url: '/v1/etat?code=motsecret', headers: { authorization: 'Bearer motsecret' }, remoteAddress: '192.168.1.77' });
  await app.inject('/inconnu/motsecret');
  assert.deepEqual(journal.map(({ methode, route, statut }) => [methode, route, statut]), [['GET', '/v1/etat', 200], ['GET', 'inconnue', 404]]);
  const texte = JSON.stringify(journal);
  assert.equal(/motsecret|192\.168/.test(texte), false);
});
