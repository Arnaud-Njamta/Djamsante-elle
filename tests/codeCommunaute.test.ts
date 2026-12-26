// Code de récupération du compte communautaire : robuste, relu sans erreur, étranger à la santé.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { afficherCode, codeCourt, creerCode, deriver, groupesAVerifier, lireCode, lireCodeCourt, verifierGroupes } from '../src/community/codeCommunaute.ts';
import { createRecovery, isValidMnemonic } from '../src/security/recovery.ts';

const alea = (n: number) => new Uint8Array(randomBytes(n));
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

test('code : 25 caractères lisibles, 120 bits de hasard, jamais deux fois le même', () => {
  const vus = new Set<string>();
  const parPlace = Array.from({ length: 24 }, () => new Set<string>());
  for (let i = 0; i < 2000; i++) {
    const c = creerCode(alea);
    assert.match(c, /^[0-9A-HJKMNP-TV-Z]{25}$/);
    [...c].slice(0, 24).forEach((x, k) => parPlace[k]?.add(x));
    vus.add(c);
  }
  assert.equal(vus.size, 2000);
  // 24 places × 32 signes possibles (5 bits) = 120 bits.
  for (const p of parPlace) assert.equal(p.size, 32);
});

test('code : affiché en 5 groupes, relu malgré minuscules, espaces et lettres confondues', () => {
  const c = creerCode(() => new Uint8Array(15));
  assert.equal(afficherCode(c), '00000-00000-00000-00000-00000');
  assert.equal(lireCode('ooooo OOOOO 00000–00000 00000'), c);
  const d = creerCode(alea);
  assert.equal(lireCode(` ${afficherCode(d).toLowerCase().replaceAll('1', 'l')}\n`), d);
});

test('code : toute faute d’un caractère et toute inversion de voisins sont arrêtées sur le téléphone', () => {
  const c = creerCode(alea);
  for (let i = 0; i < 25; i++) {
    for (const x of ALPHABET) if (x !== c[i]) assert.equal(lireCode(c.slice(0, i) + x + c.slice(i + 1)), null);
    if (i < 24 && c[i] !== c[i + 1]) assert.equal(lireCode(c.slice(0, i) + c[i + 1] + c[i] + c.slice(i + 2)), null);
  }
  for (const faux of ['', '1234', '123456', c.slice(1), `${c}0`, `U${c.slice(1)}`]) assert.equal(lireCode(faux), null, faux);
});

test('code : les valeurs envoyées ne contiennent pas le code et ne se déduisent pas l’une de l’autre', () => {
  const c = creerCode(alea);
  const a = deriver(c);
  assert.deepEqual(a, deriver(c));
  assert.match(a.identifiant, /^[0-9a-f]{32}$/);
  assert.match(a.preuve, /^[0-9a-f]{64}$/);
  assert.match(a.verificateur, /^[0-9a-f]{64}$/);
  assert.equal(new Set([a.preuve, a.verificateur, a.identifiant, a.preuve.slice(0, 32), a.verificateur.slice(0, 32)]).size, 5);
  assert.equal(JSON.stringify(a).toUpperCase().includes(c), false);
  assert.notEqual(deriver(creerCode(alea)).identifiant, a.identifiant);
});

test('confirmation : deux groupes différents, tirés au hasard, à retaper exactement', () => {
  const c = creerCode(alea);
  const tirages = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const g = groupesAVerifier(alea);
    assert.ok(g[0] < g[1] && g[0] >= 0 && g[1] <= 4);
    tirages.add(g.join());
  }
  assert.equal(tirages.size, 10);
  const g = [1, 3] as const;
  assert.equal(verifierGroupes(c, g, [c.slice(5, 10).toLowerCase(), ` ${c.slice(15, 20)} `]), true);
  assert.equal(verifierGroupes(c, g, [c.slice(15, 20), c.slice(5, 10)]), c.slice(5, 10) === c.slice(15, 20));
  assert.equal(verifierGroupes(c, g, ['', '']), false);
});

test('code court : 8 caractères, 40 bits, jamais pris pour un code de récupération', () => {
  const p = codeCourt(alea);
  assert.match(p, /^[0-9A-HJKMNP-TV-Z]{8}$/);
  assert.equal(lireCodeCourt(`${p.slice(0, 4)}-${p.slice(4)}`.toLowerCase()), p);
  assert.equal(lireCodeCourt('1234'), null);
  assert.equal(lireCode(p), null);
  assert.equal(lireCodeCourt(creerCode(alea)), null);
});

test('santé : la phrase de 12 mots et le code ne sont jamais acceptés l’un pour l’autre', () => {
  for (let i = 0; i < 50; i++) {
    const { mnemonic } = createRecovery(alea(32), alea);
    assert.equal(lireCode(mnemonic), null);
    assert.equal(isValidMnemonic(afficherCode(creerCode(alea))), false);
  }
});
