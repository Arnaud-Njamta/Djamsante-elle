// Partie téléphone du compte communautaire, sans serveur.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { CLES_COMPTE, CompteTelephone, ErreurCompte, type Envoi } from '../src/community/compteTelephone.ts';
import { TEXTES_COMPTE, VERSION_CONSEQUENCES } from '../src/community/compteTextes.ts';
import { createRecovery } from '../src/security/recovery.ts';
import { ALL_SECRET_KEYS, MemorySecretStore } from '../src/security/secretStore.ts';

const alea = (n: number) => new Uint8Array(randomBytes(n));
const motif = (m: string) => (e: unknown) => e instanceof ErreurCompte && e.motif === m;
function monter(repondre: (d: Envoi) => { statut: number; corps: unknown }) {
  const coffre = new MemorySecretStore();
  const envois: Envoi[] = [];
  const ordre: string[] = [];
  const t = new CompteTelephone({ coffre, alea, appareil: 'telephone', envoyer: async (d) => { ordre.push(`envoi, coffre ${coffre.data.size}`); envois.push(d); return { attendre: 0, ...repondre(d) }; } });
  return { t, coffre, envois, ordre };
}

test('téléphone : le secret de 256 bits est rangé dans le coffre avant tout envoi', async () => {
  const { t, coffre, envois, ordre } = monter(() => ({ statut: 201, corps: { etat: 'code_a_confirmer' } }));
  await t.creer('0'.repeat(20));
  assert.deepEqual(ordre, ['envoi, coffre 1']);
  assert.deepEqual([...coffre.data.keys()], [CLES_COMPTE.active]);
  const secret = coffre.data.get(CLES_COMPTE.active) ?? '';
  assert.match(secret, /^[0-9a-f]{64}$/);
  assert.equal(JSON.stringify(envois).includes(secret), false);
  assert.deepEqual(Object.keys(envois[0]?.corps ?? {}).sort(), ['appareil', 'code', 'invitation', 'session']);
});

test('téléphone : la phrase de santé ou un code mal tapé ne partent jamais sur le réseau', async () => {
  const { t, envois, coffre } = monter(() => ({ statut: 500, corps: null }));
  for (const s of [createRecovery(alea(32), alea).mnemonic, '123456', '']) {
    await assert.rejects(t.recuperer(s), motif('code_mal_saisi'));
    await assert.rejects(t.creer(s), motif('invitation_mal_saisie'));
    await assert.rejects(t.rejoindre(s), motif('code_court_mal_saisi'));
  }
  assert.equal(envois.length, 0);
  assert.equal(coffre.data.size, 0);
});

test('téléphone : une récupération refusée garde la connexion actuelle', async () => {
  let refuser = false;
  const { t, coffre } = monter(() => (refuser ? { statut: 403, corps: { erreur: 'refus' } } : { statut: 201, corps: {} }));
  await t.creer('0'.repeat(20));
  const avant = coffre.data.get(CLES_COMPTE.active);
  refuser = true;
  await assert.rejects(t.recuperer('00000-00000-00000-00000-00000'), motif('refus'));
  assert.deepEqual([...coffre.data], [[CLES_COMPTE.active, avant]]);
});

test('téléphone : oublier efface tout le compte du coffre, sans toucher aux clés de santé', async () => {
  const { t, coffre } = monter(() => ({ statut: 201, corps: {} }));
  for (const k of ALL_SECRET_KEYS) await coffre.set(k, 'santé');
  await t.creer('0'.repeat(20));
  await t.oublier();
  assert.deepEqual([...coffre.data.keys()], [...ALL_SECRET_KEYS]);
  assert.ok([...coffre.data.values()].every((v) => v === 'santé'));
});

test('téléphone : « tout effacer » devra connaître ces clés dès qu’un écran utilisera le compte', () => {
  const src = resolve(import.meta.dirname, '../src');
  const utilise = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !/compteTelephone\.ts$/.test(f))
    .some((f) => /from '[^']*compteTelephone/.test(readFileSync(join(src, f), 'utf8')));
  if (utilise) for (const k of Object.values(CLES_COMPTE)) assert.ok(ALL_SECRET_KEYS.includes(k), k);
});

test('textes : conséquences claires et complètes, en français et en anglais', () => {
  assert.equal(VERSION_CONSEQUENCES, 'v1');
  assert.deepEqual(Object.keys(TEXTES_COMPTE.fr).sort(), Object.keys(TEXTES_COMPTE.en).sort());
  for (const l of ['fr', 'en'] as const) {
    assert.equal(TEXTES_COMPTE[l].consequences.length, 4);
    for (const t of Object.values(TEXTES_COMPTE[l]).flat()) assert.ok(t.trim().length > 3);
  }
});
