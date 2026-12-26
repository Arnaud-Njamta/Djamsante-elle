import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { test } from 'node:test';
import { ErreurReglage, lireReglages, lireReglagesMigration } from '../src/reglages.ts';
import { preparer } from '../src/preparer.ts';

const bon = {
  DJAM_MODE: 'local',
  DJAM_PORT: '4100',
  DJAM_BASE_SERVEUR: 'postgres://djam_serveur:motsecret@127.0.0.1:5433/djamsante_communaute',
  DJAM_BASE_MIGRATION: 'postgres://djam_migration:autresecret@127.0.0.1:5433/djamsante_communaute',
};
const refuse = (change: Record<string, string | undefined>, motif: RegExp) =>
  assert.throws(
    () => lireReglages({ ...bon, ...change }, []),
    (e) => e instanceof ErreurReglage && motif.test(e.message) && !e.message.includes('motsecret'),
  );

test('réglages : par défaut, seul cet ordinateur peut joindre le serveur', () => {
  const r = lireReglages(bon, []);
  assert.equal(r.hote, '127.0.0.1');
  assert.equal(r.port, 4100);
  assert.equal(r.wifi, false);
});

test('réglages : le Wi-Fi ne s’ouvre que sur demande explicite', () => {
  const r = lireReglages(bon, ['--wifi']);
  assert.equal(r.hote, '0.0.0.0');
  assert.equal(r.wifi, true);
});

test('réglages : tout mode autre que local est refusé', () => {
  refuse({ DJAM_MODE: undefined }, /DJAM_MODE/);
  refuse({ DJAM_MODE: 'production' }, /DJAM_MODE/);
  refuse({ NODE_ENV: 'production' }, /NODE_ENV/);
});

test('réglages : une base distante est refusée, sans afficher le mot de passe', () => {
  refuse({ DJAM_BASE_SERVEUR: 'postgres://djam_serveur:motsecret@base.exemple.com:5432/x' }, /cet ordinateur/);
  // pg accepte aussi « ?host= », qui remplacerait l'adresse contrôlée.
  refuse({ DJAM_BASE_SERVEUR: `${bon.DJAM_BASE_SERVEUR}?host=base.exemple.com` }, /option/);
  refuse({ DJAM_BASE_SERVEUR: 'motsecret' }, /DJAM_BASE_SERVEUR/);
  refuse({ DJAM_BASE_SERVEUR: undefined }, /DJAM_BASE_SERVEUR/);
});

test('réglages : le serveur ne peut pas utiliser le compte de migration', () => {
  refuse({ DJAM_BASE_SERVEUR: bon.DJAM_BASE_MIGRATION.replace('autresecret', 'motsecret') }, /djam_serveur/);
});

test('réglages : port invalide et option inconnue refusés', () => {
  for (const p of ['0', '80', '70000', '41x', '']) refuse({ DJAM_PORT: p }, /DJAM_PORT/);
  assert.throws(() => lireReglages(bon, ['--public']), /--public/);
});

test('réglages de migration : mêmes limites, deux comptes différents et une seule base', () => {
  assert.equal(lireReglagesMigration(bon).motDePasseServeur, 'motsecret');
  assert.throws(() => lireReglagesMigration({ ...bon, DJAM_BASE_MIGRATION: bon.DJAM_BASE_SERVEUR }), ErreurReglage);
  assert.throws(() => lireReglagesMigration({ ...bon, DJAM_BASE_MIGRATION: bon.DJAM_BASE_MIGRATION.replace('djamsante_communaute', 'autre') }), /même base/);
});

test('préparation : réglages valides, secrets différents, fichier existant jamais remplacé', async () => {
  const fichier = join(await mkdtemp(join(tmpdir(), 'djam-')), '.env.local');
  assert.equal(await preparer(fichier), true);
  const texte = await readFile(fichier, 'utf8');
  const env = parseEnv(texte);
  assert.equal(lireReglages(env, []).mode, 'local');
  const m = lireReglagesMigration(env);
  assert.notEqual(new URL(m.base).password, m.motDePasseServeur);
  assert.equal(new URL(m.base).password, env.DJAM_MOT_DE_PASSE_MIGRATION);
  assert.equal(new URL(env.DJAM_TEST_BASE ?? '').password, env.DJAM_MOT_DE_PASSE_ESSAIS);
  assert.notEqual(new URL(env.DJAM_TEST_BASE ?? '').port, new URL(m.base).port);
  assert.ok(m.motDePasseServeur.length >= 32);
  assert.equal(await preparer(fichier), false);
  assert.equal(await readFile(fichier, 'utf8'), texte);
});
