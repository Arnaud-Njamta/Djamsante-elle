import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodeRandom, FAST_ARGON2, FakeClock } from './helpers.ts';
import { MemorySecretStore, SECRET_KEYS, ALL_SECRET_KEYS } from '../src/security/secretStore.ts';
import { getOrCreateDataKey, restoreDataKey } from '../src/security/keyManager.ts';
import { hashPin, verifyPin, validatePinFormat } from '../src/security/pin.ts';
import { delayAfterFailure, registerFailure, INITIAL_LOCKOUT, shouldWipe } from '../src/security/lockout.ts';
import { PinGuard } from '../src/security/pinGuard.ts';
import { createRecovery, recoverDataKey, isValidMnemonic } from '../src/security/recovery.ts';
import { AutoLock } from '../src/security/autoLock.ts';
import { wipeEverything } from '../src/security/wipe.ts';

test('SEC-01 : clé de données de 256 bits, créée une fois puis retrouvée', async () => {
  const store = new MemorySecretStore();
  const a = await getOrCreateDataKey(store, nodeRandom);
  const b = await getOrCreateDataKey(store, nodeRandom);
  assert.equal(a.key.length, 32);
  assert.equal(a.created, true);
  assert.equal(b.created, false);
  assert.deepEqual(a.key, b.key);
  // Deux installations n'ont jamais la même clé.
  const other = await getOrCreateDataKey(new MemorySecretStore(), nodeRandom);
  assert.notDeepEqual(a.key, other.key);
});

test('SEC-01 : une clé corrompue dans le coffre est refusée', async () => {
  const store = new MemorySecretStore();
  await store.set(SECRET_KEYS.dataKey, 'abcd');
  await assert.rejects(getOrCreateDataKey(store, nodeRandom), /corrompue/);
});

test('SEC-02 : format du PIN', () => {
  assert.equal(validatePinFormat('258046'), null);
  assert.match(validatePinFormat('12a456')!, /chiffres/);
  assert.match(validatePinFormat('12345')!, /entre/);
  assert.match(validatePinFormat('000000')!, /répété/);
});

test('SEC-02 : le PIN est stocké sous forme d’empreinte Argon2id salée, jamais en clair', async () => {
  const r1 = await hashPin('258046', nodeRandom, FAST_ARGON2);
  const r2 = await hashPin('258046', nodeRandom, FAST_ARGON2);
  assert.ok(!JSON.stringify(r1).includes('258046'));
  assert.notEqual(r1.hash, r2.hash, 'deux sels différents donnent deux empreintes différentes');
  assert.equal(await verifyPin('258046', r1), true);
  assert.equal(await verifyPin('258047', r1), false);
});

test('SEC-03 : calendrier des attentes après erreurs', () => {
  const s = (n: number) => delayAfterFailure(n) / 1000;
  assert.deepEqual([1, 2, 3, 4].map(s), [0, 0, 0, 0]);
  assert.deepEqual([5, 6, 7, 8, 9, 10, 15].map(s), [30, 60, 300, 900, 3600, 3600, 3600]);
});

test('SEC-03 : effacement après 10 erreurs seulement si l’option est activée', () => {
  let st = INITIAL_LOCKOUT;
  for (let i = 0; i < 10; i++) st = registerFailure(st, { wall: 0, mono: null });
  assert.equal(shouldWipe(st, false), false);
  assert.equal(shouldWipe(st, true), true);
});

test('SEC-03 : la porte refuse les essais pendant l’attente et garde le compteur dans le coffre', async () => {
  const store = new MemorySecretStore();
  const clock = new FakeClock();
  const guard = new PinGuard(store, nodeRandom, { clock: () => ({ wall: clock.now(), mono: null }), params: FAST_ARGON2 });
  assert.deepEqual(await guard.unlock('135792'), { status: 'no-pin' });
  await guard.setPin('135792');

  for (let i = 1; i <= 4; i++) assert.deepEqual(await guard.unlock('000123'), { status: 'wrong', failures: i, waitMs: 0 });
  assert.deepEqual(await guard.unlock('000123'), { status: 'wrong', failures: 5, waitMs: 30_000 });

  // Même le bon code est refusé pendant l'attente.
  const locked = await guard.unlock('135792');
  assert.equal(locked.status, 'locked');

  // Une nouvelle instance (application relancée) relit le compteur.
  const reborn = new PinGuard(store, nodeRandom, { clock: () => ({ wall: clock.now(), mono: null }), params: FAST_ARGON2 });
  assert.equal((await reborn.unlock('135792')).status, 'locked');

  clock.advance(30_000);
  assert.deepEqual(await reborn.unlock('135792'), { status: 'ok' });
  assert.equal((await reborn.lockoutState()).failures, 0);
});

test('SEC-03 : option d’effacement à la 10e erreur', async () => {
  const clock = new FakeClock();
  const guard = new PinGuard(new MemorySecretStore(), nodeRandom, { clock: () => ({ wall: clock.now(), mono: null }), params: FAST_ARGON2, wipeOption: true });
  await guard.setPin('135792');
  let last;
  for (let i = 0; i < 10; i++) {
    last = await guard.unlock('000123');
    clock.advance(3_600_000);
  }
  assert.deepEqual(last, { status: 'wipe' });
});

test('SEC-04 : la phrase de récupération rend la même clé', async () => {
  const { key } = await getOrCreateDataKey(new MemorySecretStore(), nodeRandom);
  const { mnemonic, wrapped } = createRecovery(key, nodeRandom);
  assert.equal(mnemonic.split(' ').length, 12);
  assert.ok(isValidMnemonic(mnemonic));
  assert.ok(!JSON.stringify(wrapped).includes(Buffer.from(key).toString('hex')));

  // Recopiée à la main : majuscules, espaces en trop.
  const sloppy = '  ' + mnemonic.toUpperCase().split(' ').join('   ') + ' ';
  assert.deepEqual(recoverDataKey(sloppy, wrapped), key);

  const store = new MemorySecretStore();
  await restoreDataKey(store, recoverDataKey(mnemonic, wrapped));
  assert.deepEqual((await getOrCreateDataKey(store, nodeRandom)).key, key);
});

test('SEC-04 : une autre phrase valide ne déchiffre pas la clé', async () => {
  const { key } = await getOrCreateDataKey(new MemorySecretStore(), nodeRandom);
  const { wrapped } = createRecovery(key, nodeRandom);
  const { mnemonic: other } = createRecovery(key, nodeRandom);
  assert.throws(() => recoverDataKey(other, wrapped));
  assert.throws(() => recoverDataKey('abaisser abaisser abaisser', wrapped), /invalide/);
});

test('SEC-04 : une clé enveloppée modifiée est rejetée (intégrité GCM)', async () => {
  const { key } = await getOrCreateDataKey(new MemorySecretStore(), nodeRandom);
  const { mnemonic, wrapped } = createRecovery(key, nodeRandom);
  const flipped = (wrapped.ct[0] === '0' ? '1' : '0') + wrapped.ct.slice(1);
  assert.throws(() => recoverDataKey(mnemonic, { ...wrapped, ct: flipped }));
});

test('SEC-05 : verrouillage au passage en arrière-plan et après 2 min d’inactivité', () => {
  const clock = new FakeClock();
  const reasons: string[] = [];
  const lock = new AutoLock((r) => reasons.push(r), clock.now);
  clock.advance(119_000);
  lock.tick();
  assert.equal(lock.isLocked, false);
  lock.activity();
  clock.advance(119_000);
  lock.tick();
  assert.equal(lock.isLocked, false, 'une interaction repousse le délai');
  clock.advance(1_000);
  lock.tick();
  assert.equal(lock.isLocked, true);
  lock.unlock();
  lock.appStateChanged('inactive');
  lock.appStateChanged('background');
  assert.deepEqual(reasons, ['inactivity', 'background'], 'un seul verrouillage par épisode');
});

test('SEC-06 : l’effacement supprime toutes les clés et signale un échec partiel', async () => {
  const store = new MemorySecretStore();
  for (const k of ALL_SECRET_KEYS) await store.set(k, 'x');
  const ok = await wipeEverything({
    store,
    closeDatabase: async () => {},
    deleteDatabase: async () => {},
    deleteAppFiles: async () => {},
  });
  assert.equal(ok.complete, true);
  assert.equal(store.data.size, 0);

  for (const k of ALL_SECRET_KEYS) await store.set(k, 'x');
  const partial = await wipeEverything({
    store,
    closeDatabase: async () => {
      throw new Error('déjà fermée');
    },
    deleteDatabase: async () => {
      throw new Error('fichier verrouillé');
    },
    deleteAppFiles: async () => {},
  });
  assert.equal(partial.complete, false);
  assert.equal(store.data.size, 0, 'les clés sont supprimées même si la base résiste');
});
