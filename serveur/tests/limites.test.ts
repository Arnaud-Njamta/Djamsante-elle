import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Limites } from '../src/commun/limites.ts';

const MIN = 60_000;
function monter() {
  let t = 1_000_000;
  const l = new Limites(() => t);
  return { l, avancer: (ms: number) => (t += ms) };
}

test('essais : 5 échecs, puis attente de 1 minute qui double jusqu’à 1 heure', () => {
  const { l, avancer } = monter();
  for (let i = 0; i < 5; i++) assert.equal(l.essayer('code', '192.168.1.2'), 0);
  let attendu = MIN;
  for (let i = 0; i < 9; i++) {
    assert.equal(l.essayer('code', '192.168.1.2'), attendu / 1000);
    avancer(attendu - 1);
    assert.ok(l.essayer('code', '192.168.1.2') > 0);
    avancer(1);
    assert.equal(l.essayer('code', '192.168.1.2'), 0);
    attendu = Math.min(attendu * 2, 60 * MIN);
  }
});

test('essais : une réussite ne compte pas, mais n’efface pas les échecs précédents', () => {
  const { l } = monter();
  for (let i = 0; i < 4; i++) l.essayer('code', 'a');
  for (let i = 0; i < 20; i++) { assert.equal(l.essayer('code', 'a'), 0); l.reussi('code', 'a'); }
  assert.equal(l.essayer('code', 'a'), 0);
  assert.ok(l.essayer('code', 'a') > 0);
});

test('essais : cent demandes au même instant n’en laissent passer que cinq', () => {
  const { l } = monter();
  assert.equal(Array.from({ length: 100 }, () => l.essayer('code', 'a')).filter((x) => x === 0).length, 5);
});

test('essais : adresses et usages séparés ; un même réseau IPv6 compte pour un', () => {
  const { l } = monter();
  for (let i = 0; i < 5; i++) l.essayer('code', '192.168.1.2');
  assert.equal(l.essayer('code', '192.168.1.3'), 0);
  assert.equal(l.essayer('invitation', '192.168.1.2'), 0);
  assert.ok(l.essayer('code', '::ffff:192.168.1.2') > 0);
  for (let i = 0; i < 5; i++) assert.equal(l.essayer('code', `fd00:1:2:3::${i + 1}`), 0);
  assert.ok(l.essayer('code', 'fd00:1:2:3:9::9') > 0);
});

test('essais : oubli après 24 h, mémoire bornée, aucune adresse lisible', () => {
  const { l, avancer } = monter();
  for (let i = 0; i < 5; i++) l.essayer('code', '192.168.1.2');
  assert.equal(JSON.stringify([...l.lignes.keys()]).includes('192.168'), false);
  avancer(24 * 60 * MIN);
  for (let i = 0; i < 5; i++) assert.equal(l.essayer('code', '192.168.1.2'), 0);
  for (let i = 0; i < 12_000; i++) l.essayer('code', `10.0.${i >> 8}.${i & 255}`);
  assert.ok(l.lignes.size <= 10_000);
});
