// Lot 1, I5 : changer l'heure du téléphone ne doit ni raccourcir ni allonger l'attente après des erreurs de code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAST_ARGON2, nodeRandom } from './helpers.ts';
import { PinGuard } from '../src/security/pinGuard.ts';
import { MemorySecretStore, SECRET_KEYS } from '../src/security/secretStore.ts';
import { wallClock, type Clock } from '../src/security/clock.ts';

const BON = '135792';
const FAUX = '000123';
const MIN = 60_000;

/** Téléphone simulé : heure affichée, compteur depuis le démarrage, numéro de démarrage. */
class Phone {
  wall = 1_700_000_000_000;
  elapsed = 5_000_000;
  boot = 7;
  sure = true;
  clock: Clock = () => ({ wall: this.wall, mono: this.sure ? { boot: String(this.boot), elapsed: this.elapsed } : null });
  passe(ms: number) {
    this.wall += ms;
    this.elapsed += ms;
  }
  redemarre() {
    this.boot++;
    this.elapsed = 20_000;
  }
}
async function porte(erreurs: number) {
  const phone = new Phone();
  const store = new MemorySecretStore();
  const make = () => new PinGuard(store, nodeRandom, { clock: phone.clock, params: FAST_ARGON2 });
  const guard = make();
  await guard.setPin(BON);
  for (let i = 0; i < erreurs; i++) {
    await guard.unlock(FAUX);
    if (i < erreurs - 1) phone.passe(61 * MIN);
  }
  return { phone, store, guard, make };
}
const attente = (r: Awaited<ReturnType<PinGuard['unlock']>>) => (r.status === 'locked' ? r.waitMs : 0);

test('I5 : avancer l’heure d’un jour ne lève pas l’attente', async () => {
  const { phone, guard } = await porte(5);
  phone.wall += 24 * 60 * MIN;
  assert.deepEqual(await guard.unlock(BON), { status: 'locked', waitMs: 30_000 });
});

test('I5 : reculer l’heure d’un an n’allonge pas l’attente', async () => {
  const { phone, guard } = await porte(5);
  phone.wall -= 365 * 24 * 60 * MIN;
  assert.deepEqual(await guard.unlock(BON), { status: 'locked', waitMs: 30_000 });
  phone.passe(30_000);
  assert.deepEqual(await guard.unlock(BON), { status: 'ok' });
});

test('I5 : le temps réel écoulé, écran éteint compris, lève l’attente', async () => {
  const { phone, guard } = await porte(6);
  phone.passe(59_000);
  assert.equal((await guard.unlock(BON)).status, 'locked');
  phone.passe(1_000);
  assert.deepEqual(await guard.unlock(BON), { status: 'ok' });
});

test('I5 : relancer l’application ne change pas l’attente', async () => {
  const { phone, make } = await porte(6);
  phone.passe(20_000);
  assert.deepEqual(await make().unlock(BON), { status: 'locked', waitMs: 40_000 });
});

test('I5 : redémarrer le téléphone relance l’attente une fois, puis elle s’écoule', async () => {
  const { phone, make } = await porte(6);
  phone.passe(50_000);
  phone.redemarre();
  assert.deepEqual(await make().unlock(BON), { status: 'locked', waitMs: MIN });
  phone.passe(45_000);
  assert.deepEqual(await make().unlock(BON), { status: 'locked', waitMs: 15_000 }, 'pas de nouvelle relance');
  phone.passe(15_000);
  assert.deepEqual(await make().unlock(BON), { status: 'ok' });
});

test('I5 : redémarrer et avancer l’heure ne lève pas l’attente', async () => {
  const { phone, make } = await porte(6);
  phone.redemarre();
  phone.wall += 48 * 60 * MIN;
  assert.equal(attente(await make().unlock(BON)), MIN);
});

test('I5 : un redémarrage sans attente en cours n’en crée pas', async () => {
  const { phone, make } = await porte(3);
  phone.redemarre();
  assert.deepEqual(await make().unlock(BON), { status: 'ok' });
});

test('I5 : une attente déjà finie ne revient pas après un redémarrage', async () => {
  const { phone, make } = await porte(6);
  phone.passe(MIN);
  await make().unlock(FAUX); // 7e erreur : 5 min
  phone.passe(5 * MIN);
  assert.equal((await make().lockoutWait()), 0);
  phone.redemarre();
  assert.deepEqual(await make().unlock(BON), { status: 'ok' });
});

test('I5 : jamais plus d’une heure d’attente, quel que soit l’état', async () => {
  const { phone, make } = await porte(20);
  phone.redemarre();
  phone.wall -= 1000 * 24 * 60 * MIN;
  assert.ok(attente(await make().unlock(BON)) <= 60 * MIN);
});

test('I5 : l’ancien compteur est converti sans enfermer ni libérer', async () => {
  const { phone, store, make } = await porte(0);
  const old = (failures: number, lockedUntil: number) => store.set(SECRET_KEYS.lockout, JSON.stringify({ failures, lockedUntil }));
  await old(6, phone.wall + 40_000);
  assert.equal(attente(await make().unlock(BON)), 40_000);
  phone.wall += 24 * 60 * MIN;
  assert.equal(attente(await make().unlock(BON)), 40_000, 'converti : l’heure ne compte plus');
  // Ancien blocage de plusieurs jours, créé en reculant l'heure : ramené à la durée prévue.
  await old(6, phone.wall + 90 * 24 * 60 * MIN);
  assert.equal(attente(await make().unlock(BON)), MIN);
});

test('I5 : l’ancien code de l’application peut encore lire le compteur (retour arrière)', async () => {
  const { phone, store } = await porte(6);
  const s = JSON.parse((await store.get(SECRET_KEYS.lockout))!);
  assert.equal(s.failures, 6);
  assert.equal(s.lockedUntil, phone.wall + MIN);
});

test('I5 : l’erreur est comptée avant la vérification, tuer l’application n’offre pas d’essai gratuit', async () => {
  const { store, phone } = await porte(0);
  const guard = new PinGuard(store, nodeRandom, { clock: phone.clock, params: FAST_ARGON2 });
  const essai = guard.unlock(FAUX);
  let vu = 0;
  for (let i = 0; i < 20 && !vu; i++) {
    await Promise.resolve();
    vu = JSON.parse((await store.get(SECRET_KEYS.lockout)) ?? '{"failures":0}').failures;
  }
  assert.equal(vu, 1);
  assert.deepEqual(await essai, { status: 'wrong', failures: 1, waitMs: 0 });
});

test('I5 : sans horloge sûre (Expo Go, web), reculer l’heure relance l’attente prévue, sans la dépasser', async () => {
  const { phone, guard } = await porte(5);
  phone.sure = false;
  assert.equal(attente(await guard.unlock(BON)), 30_000);
  phone.wall -= 10 * 24 * 60 * MIN;
  assert.equal(attente(await guard.unlock(BON)), 30_000);
  phone.wall += 30_000;
  assert.deepEqual(await guard.unlock(BON), { status: 'ok' });
});

test('I5 : l’horloge de repli se déclare non sûre', () => {
  assert.equal(wallClock().mono, null);
});
