import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Debit } from '../src/commun/debit.ts';
import { creerServeur } from '../src/http/serveur.ts';

test('débit : une réserve, puis un rythme, et chacun a la sienne', () => {
  let t = 0;
  const d = new Debit(3, 1, () => t); // 3 d'un coup, puis 1 par seconde
  assert.deepEqual([d.prendre('a'), d.prendre('a'), d.prendre('a')], [0, 0, 0]);
  assert.equal(d.prendre('a'), 1);
  assert.equal(d.prendre('b'), 0);
  t = 1000;
  assert.equal(d.prendre('a'), 0);
  assert.equal(d.prendre('a'), 1);
});

test('débit : la mémoire reste bornée', () => {
  const d = new Debit(1, 1, () => 0, 100);
  for (let i = 0; i < 1000; i++) d.prendre(`x${i}`);
  assert.equal(d.taille, 100);
});

test('débit : un appareil qui insiste reçoit 429 et un délai, avant toute lecture de la base', async () => {
  let lectures = 0;
  const app = creerServeur({ baseRepond: async () => void lectures++, journal: () => {} });
  const appel = (secret: string) => app.inject({ url: '/v1/etat', headers: { authorization: `Bearer ${secret.repeat(64)}` } });
  let r = await appel('a');
  for (let i = 0; i < 400 && r.statusCode === 200; i++) r = await appel('a');
  assert.equal(r.statusCode, 429);
  assert.deepEqual(r.json(), { erreur: 'trop_essais' });
  assert.ok(Number(r.headers['retry-after']) >= 1);
  assert.ok(lectures <= 300);
  assert.equal((await appel('b')).statusCode, 200);
});

test('débit : changer de secret à chaque appel ne contourne pas la limite de l’adresse', async () => {
  const app = creerServeur({ baseRepond: async () => {}, journal: () => {} });
  let statut = 200;
  for (let i = 0; i < 3500 && statut === 200; i++) statut = (await app.inject({ url: '/rien', headers: { authorization: `Bearer ${i}` } })).statusCode === 429 ? 429 : 200;
  assert.equal(statut, 429);
});
