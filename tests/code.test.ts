// Lot 1, I6 : refuser les codes faciles à deviner, inviter à changer les anciens, ne jamais bloquer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAST_ARGON2, FakeClock, nodeRandom } from './helpers.ts';
import { pinProblem } from '../src/security/pin.ts';
import { PinGuard } from '../src/security/pinGuard.ts';
import { MemorySecretStore, SECRET_KEYS } from '../src/security/secretStore.ts';
import { fr } from '../src/i18n/fr.ts';
import { en } from '../src/i18n/en.ts';

const refuse = (liste: string[], raison: string, annee: number | null = null) => {
  for (const c of liste) assert.equal(pinProblem(c, annee), raison, c);
};

test('I6 : suites montantes, descendantes ou par pas régulier refusées', () => {
  refuse(['123456', '654321', '012345', '890123', '135791', '024680', '123321', '1234321', '12344321', '456123', '142536', '123654', '010203', '102030', '10203040'], 'suite');
});
test('I6 : répétitions refusées', () => {
  refuse(['111111', '121212', '112233', '123123', '12341234', '111222', '100000', '332211', '775577'], 'repetition');
});
test('I6 : tracés sur le clavier refusés', () => {
  refuse(['147258', '258369', '159357', '963852', '753951', '14725836'], 'trace');
});
test('I6 : codes très courants refusés', () => {
  refuse(['147896', '112358', '314159'], 'courant');
});
test('I6 : année de naissance refusée, seule ou dans une date', () => {
  refuse(['201018', '182010', '200310', '100320', '20032010', '20100320'], 'naissance', 2010);
  assert.equal(pinProblem('200310', 1994), null, 'une autre année n’est pas concernée');
});
test('I6 : une date complète est refusée même sans année connue', () => {
  refuse(['20031994', '19940320'], 'naissance', null);
});
test('I6 : longueur et chiffres vérifiés d’abord', () => {
  refuse(['12a456'], 'chiffres');
  refuse(['12345', '123456789', ''], 'longueur');
});
test('I6 : les codes ordinaires restent acceptés, le refus reste rare', () => {
  for (const c of ['258046', '135792', '730418', '49027316']) assert.equal(pinProblem(c, 2010), null, c);
  let refus = 0;
  for (let i = 0; i < 1_000_000; i++) if (pinProblem(String(i).padStart(6, '0'), 2010)) refus++;
  assert.ok(refus > 1000 && refus < 20_000, `${refus} codes refusés sur 1 000 000`);
});
test('I6 : chaque refus a une explication dans les deux langues', () => {
  for (const r of ['chiffres', 'longueur', 'repetition', 'suite', 'trace', 'courant', 'naissance'] as const) {
    assert.ok(fr.code.refus[r]);
    assert.ok(en.code.refus[r]);
  }
});

async function porte(pin: string) {
  const store = new MemorySecretStore();
  const clock = new FakeClock();
  const guard = new PinGuard(store, nodeRandom, { clock: () => ({ wall: clock.now(), mono: null }), params: FAST_ARGON2 });
  await guard.setPin('258046');
  if (pin !== '258046') {
    // Ancien code faible, enregistré avant le lot 1 : l'empreinte est posée sans contrôle.
    const { derivePinRecord } = await import('../src/security/pin.ts');
    await store.set(SECRET_KEYS.pin, JSON.stringify(await derivePinRecord(pin, nodeRandom, FAST_ARGON2)));
  }
  return { store, guard };
}
test('I6 : un ancien code faible ouvre toujours l’espace', async () => {
  const { guard } = await porte('123456');
  assert.deepEqual(await guard.unlock('123456'), { status: 'ok' });
});
test('I6 : changer de code remplace l’ancien', async () => {
  const { guard } = await porte('123456');
  assert.deepEqual(await guard.changePin('123456', '730418'), { status: 'ok' });
  assert.equal((await guard.unlock('123456')).status, 'wrong');
  assert.deepEqual(await guard.unlock('730418'), { status: 'ok' });
});
test('I6 : changer de code exige l’ancien, et les erreurs comptent', async () => {
  const { guard } = await porte('258046');
  for (let i = 0; i < 5; i++) await guard.changePin('000123', '730418');
  assert.equal((await guard.changePin('258046', '730418')).status, 'locked');
});
test('I6 : un nouveau code faible est refusé sans toucher à l’ancien', async () => {
  const { guard } = await porte('258046');
  await assert.rejects(guard.changePin('258046', '123456'));
  assert.deepEqual(await guard.unlock('258046'), { status: 'ok' });
});
