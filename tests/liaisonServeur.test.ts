// Lot 2A, étape 5 : liaison de l'application avec le serveur local.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { lireAdresse } from '../src/community/adresseServeur.ts';
import { creerEnvoyer } from '../src/community/envoiHttp.ts';
import { CLES_COMPTE, CompteTelephone } from '../src/community/compteTelephone.ts';
import { ALL_SECRET_KEYS, MemorySecretStore } from '../src/security/secretStore.ts';
import { wipeEverything } from '../src/security/wipe.ts';

const lire = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('adresse : sans réglage, ou dans une version publiée, l’application reste en démonstration', () => {
  for (const v of [undefined, '', '   ']) assert.deepEqual(lireAdresse(v, true), { mode: 'demonstration' });
  assert.deepEqual(lireAdresse('http://192.168.1.20:4100', false), { mode: 'demonstration' });
});

test('adresse : seul un ordinateur du réseau local est accepté', () => {
  for (const v of ['http://192.168.1.20:4100', 'http://127.0.0.1:4100/', 'http://localhost:4100', 'http://10.0.2.2:4100', 'http://172.20.10.3:4100'])
    assert.deepEqual(lireAdresse(` ${v} `, true), { mode: 'serveur', url: v.replace(/\/$/, '') });
  for (const v of ['http://8.8.8.8:4100', 'https://exemple.com', 'http://192.168.1.20.exemple.com', 'http://172.32.0.1:4100', 'http://192.168.1.999:4100', 'http://a@192.168.1.2:4100', 'http://192.168.1.2:4100/v1', '192.168.1.2:4100', 'file:///etc'])
    assert.deepEqual(lireAdresse(v, true), { mode: 'invalide' }, v);
});

test('envoi : secret dans l’en-tête seulement, corps JSON, attente et réponse vide comprises', { timeout: 10_000 }, async () => {
  const recus: { url?: string; auth?: string; type?: string; corps: string }[] = [];
  const s = createServer((q, r) => {
    let corps = '';
    q.on('data', (d) => (corps += d)).on('end', () => {
      recus.push({ url: q.url, auth: q.headers.authorization, type: q.headers['content-type'], corps });
      if (q.url === '/lent') return;
      if (q.url === '/html') return r.writeHead(502).end('<html>');
      if (q.url === '/trop') return r.writeHead(429, { 'retry-after': '60' }).end('{"erreur":"trop_essais"}');
      return r.writeHead(204).end();
    });
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  try {
    const envoyer = creerEnvoyer(`http://127.0.0.1:${(s.address() as AddressInfo).port}`, fetch, 200);
    assert.deepEqual(await envoyer({ methode: 'POST', chemin: '/x', corps: { a: 1 }, secret: 'abc' }), { statut: 204, corps: null, attendre: 0 });
    assert.deepEqual(recus[0], { url: '/x', auth: 'Bearer abc', type: 'application/json', corps: '{"a":1}' });
    assert.deepEqual(await envoyer({ methode: 'GET', chemin: '/trop' }), { statut: 429, corps: { erreur: 'trop_essais' }, attendre: 60 });
    assert.equal(recus[1]?.auth, undefined);
    assert.deepEqual(await envoyer({ methode: 'GET', chemin: '/html' }), { statut: 502, corps: null, attendre: 0 });
    await assert.rejects(envoyer({ methode: 'GET', chemin: '/lent' }), 'un serveur muet ne bloque pas l’écran');
  } finally {
    s.closeAllConnections();
    s.close();
  }
});

function monter(cles: Partial<Record<keyof typeof CLES_COMPTE, string>>, repondre: (secret?: string) => { statut: number; corps: unknown } | null) {
  const coffre = new MemorySecretStore();
  for (const [k, v] of Object.entries(cles)) coffre.data.set(CLES_COMPTE[k as keyof typeof CLES_COMPTE], v);
  let envois = 0;
  const t = new CompteTelephone({
    coffre, alea: (n) => new Uint8Array(n), appareil: 'telephone',
    envoyer: async (d) => { envois++; const r = repondre(d.secret); if (!r) throw new Error('coupure'); return { attendre: 0, ...r }; },
  });
  return { t, coffre, envois: () => envois };
}

test('ouverture : sans compte sur ce téléphone, rien ne part sur le réseau', async () => {
  const { t, envois } = monter({}, () => ({ statut: 200, corps: {} }));
  assert.deepEqual(await t.ouvrir(), { etat: 'aucun' });
  assert.equal(envois(), 0);
});

test('ouverture : une connexion fermée ailleurs est annoncée, sans rien effacer d’elle-même', async () => {
  const { t, coffre } = monter({ active: 'a' }, () => ({ statut: 401, corps: { erreur: 'connexion_requise' } }));
  assert.deepEqual(await t.ouvrir(), { etat: 'ferme' });
  assert.equal(coffre.data.get(CLES_COMPTE.active), 'a');
});

test('ouverture : une coupure n’est jamais prise pour un compte absent', async () => {
  for (const c of [{ active: 'a' }, { attente: 'b' }]) await assert.rejects(monter(c, () => null).t.ouvrir(), /hors_ligne/);
});

test('ouverture : une demande interrompue est reprise si le serveur l’avait acceptée', async () => {
  const oui = monter({ attente: 'b' }, (s) => (s === 'b' ? { statut: 200, corps: { etat: 'code_a_confirmer' } } : null));
  assert.deepEqual(await oui.t.ouvrir(), { etat: 'ouvert', compte: { etat: 'code_a_confirmer' } });
  assert.deepEqual([...oui.coffre.data], [[CLES_COMPTE.active, 'b']]);
  const non = monter({ attente: 'b' }, () => ({ statut: 401, corps: { erreur: 'connexion_requise' } }));
  assert.deepEqual(await non.t.ouvrir(), { etat: 'aucun' });
  assert.equal(non.coffre.data.get(CLES_COMPTE.attente), 'b');
});

test('effacer ce téléphone : le compte part du téléphone, et rien n’est demandé au serveur', async () => {
  for (const k of Object.values(CLES_COMPTE)) assert.ok(ALL_SECRET_KEYS.includes(k), k);
  const { t, coffre, envois } = monter({ active: 'a', attente: 'b' }, () => null);
  const rien = async () => {};
  assert.equal((await wipeEverything({ store: coffre, closeDatabase: rien, deleteDatabase: rien, deleteAppFiles: rien })).complete, true);
  assert.equal(coffre.data.size, 0);
  assert.deepEqual(await t.ouvrir(), { etat: 'aucun' });
  assert.equal(envois(), 0);
});

test('supprimer le compte en ligne : aucune clé de santé ne bouge ; après un échec, le compte reste sur le téléphone', async () => {
  let enPanne = true;
  const { t, coffre } = monter({ active: 'a' }, () => (enPanne ? null : { statut: 204, corps: null }));
  const sante = ALL_SECRET_KEYS.filter((k) => !(Object.values(CLES_COMPTE) as string[]).includes(k));
  for (const k of sante) coffre.data.set(k, 'santé');
  await assert.rejects(t.supprimerCompte(), /hors_ligne/);
  assert.equal(coffre.data.get(CLES_COMPTE.active), 'a');
  enPanne = false;
  await t.supprimerCompte();
  assert.deepEqual([...coffre.data.keys()], sante);
});

test('actions sensibles : ces trois écrans passent par le code de l’application', () => {
  for (const [f, action] of [['supprimer', 'supprimerCompte'], ['ajouter', 'proposerTelephone'], ['code', 'renouveler']] as const) {
    const src = lire(`app/compte/${f}.tsx`);
    assert.match(src, /<DemanderCode/, f);
    assert.match(src, new RegExp(`\\.${action}\\(`), f);
  }
  const ailleurs = readdirSync(new URL('../src', import.meta.url), { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => /\.tsx$/.test(f) && /\.(supprimerCompte|proposerTelephone|renouveler)\(/.test(lire(f)));
  assert.deepEqual(ailleurs.sort(), ['app/compte/ajouter.tsx', 'app/compte/code.tsx', 'app/compte/supprimer.tsx']);
});

test('santé : aucun écran du compte n’ouvre la base, le journal ou le profil de santé', () => {
  const fichiers = readdirSync(new URL('../src/app/compte', import.meta.url)).map((f) => `app/compte/${f}`).concat('ui/EspaceEnLigne.tsx', 'ui/compte.tsx', 'state/compte.ts');
  for (const f of fichiers) {
    const src = lire(f);
    assert.doesNotMatch(src, /\/(data|domain)\/|\brepo\b|annee_naissance|type_profil|useCycle|useDraft/, f);
    assert.doesNotMatch(src, /\{[^}]*\bprofil\b[^}]*\} = useSession|\b(?:s|session)\.profil\b/, f);
  }
});

test('mode serveur : les écrans de démonstration sont fermés et l’accueil ne les propose plus', () => {
  const racine = lire('app/_layout.tsx');
  assert.match(racine, /<Stack\.Protected guard=\{DEMONSTRATION && !PUBLIQUE\}>/);
  for (const r of ['cercle/[id]', 'publication/[id]', 'signaler/[id]', 'on-en-parle', 'publier', 'publication-envoyee', 'profil-communaute', 'enregistrements', 'admin']) assert.ok(racine.includes(`'${r}'`), r);
});
