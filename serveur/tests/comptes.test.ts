// Comptes, connexions, récupération : par les vraies adresses, sur un vrai PostgreSQL.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { ouvrirBase } from '../src/commun/base.ts';
import { Limites } from '../src/commun/limites.ts';
import { DOSSIER_SQL, migrer } from '../src/commun/migrations.ts';
import { creerInvitation } from '../src/comptes/invitations.ts';
import { brancherComptes } from '../src/comptes/adresses.ts';
import { creerServeur, type LigneJournal } from '../src/http/serveur.ts';
import { admin, code, empreinte, executer, hexa, MOT, nomDeBase, vers } from './outils.ts';

const nom = nomDeBase();
let base: pg.Pool;
let app: FastifyInstance;
let journal: LigneJournal[];
let routes: string[];
const sql = (q: string, v?: unknown[]) => executer(vers(nom), q, v);

before(async () => {
  await executer(admin, `CREATE DATABASE ${nom}`);
  await migrer(vers(nom), MOT, DOSSIER_SQL);
  base = ouvrirBase(vers(nom, 'djam_serveur'));
});
after(async () => { await base?.end(); await executer(admin, `DROP DATABASE ${nom} WITH (FORCE)`); });
beforeEach(() => {
  journal = [];
  app = creerServeur({ baseRepond: async () => {}, journal: (l) => journal.push(l) });
  routes = [];
  app.addHook('onRoute', (r) => { if (r.method !== 'HEAD') routes.push(`${String(r.method)} ${r.url}`); });
  brancherComptes(app, base, new Limites());
});

type Methode = 'GET' | 'POST' | 'DELETE';
const appel = async (method: Methode, url: string, payload?: object, secret?: string) => {
  const r = await app.inject({ method, url, ...(payload ? { payload } : {}), headers: secret ? { authorization: `Bearer ${secret}` } : {} });
  return { statut: r.statusCode, corps: r.body ? r.json() : null, attendre: r.headers['retry-after'] };
};
const inviter = () => creerInvitation(vers(nom));
const neufCode = () => { const preuve = hexa(32); return { identifiant: hexa(16), preuve, verificateur: empreinte(preuve) }; };
type Code = ReturnType<typeof neufCode>;
const envoi = ({ identifiant, verificateur }: Code) => ({ identifiant, verificateur });
const confirmer = (secret: string, c: Code) => appel('POST', '/v1/moi/code/confirmer', { preuve: c.preuve, consequences: 'v1' }, secret);
async function compte() {
  const secret = hexa(32), c = neufCode();
  assert.equal((await appel('POST', '/v1/comptes', { invitation: await inviter(), session: empreinte(secret), appareil: 'telephone', code: envoi(c) })).statut, 201);
  assert.deepEqual((await confirmer(secret, c)).corps, { etat: 'actif' });
  return { secret, code: c };
}
const recuperer = (c: Code, secret: string) => appel('POST', '/v1/recuperation/code', { identifiant: c.identifiant, preuve: c.preuve, session: empreinte(secret), appareil: 'tablette' });
const etat = async (secret: string) => { const r = await appel('GET', '/v1/moi', undefined, secret); return r.statut === 200 ? r.corps.etat : r.statut; };

test('création : le compte n’est actif qu’après confirmation du code et des conséquences', async () => {
  const secret = hexa(32), c = neufCode();
  const r = await appel('POST', '/v1/comptes', { invitation: await inviter(), session: empreinte(secret), appareil: 'telephone', code: envoi(c) });
  assert.deepEqual(r.corps, { etat: 'code_a_confirmer' });
  assert.equal(await etat(secret), 'code_a_confirmer');
  assert.equal((await appel('POST', '/v1/moi/appairages', { code: 'ABCD1234' }, secret)).statut, 409);
  assert.equal((await appel('POST', '/v1/moi/code/confirmer', { preuve: c.preuve }, secret)).statut, 400);
  assert.equal((await confirmer(secret, neufCode())).statut, 403);
  assert.equal(await etat(secret), 'code_a_confirmer');
  // Un code jamais confirmé n'ouvre rien.
  assert.equal((await recuperer(c, hexa(32))).statut, 403);
  assert.deepEqual((await confirmer(secret, c)).corps, { etat: 'actif' });
  // Réponse perdue : la même confirmation peut être renvoyée.
  assert.equal((await confirmer(secret, c)).statut, 200);
});

test('création : le même envoi deux fois ou en même temps donne un seul compte', async () => {
  const invitation = await inviter(), secret = hexa(32);
  const n = async () => (await sql('SELECT count(*)::int AS n FROM communaute.compte')).rows[0].n as number;
  const avant = await n();
  const envoyer = (s: string) => appel('POST', '/v1/comptes', { invitation, session: empreinte(s), appareil: 'telephone', code: envoi(neufCode()) });
  assert.deepEqual((await Promise.all([envoyer(secret), envoyer(secret)])).map((r) => r.statut), [201, 201]);
  assert.equal(await n(), avant + 1);
  assert.equal((await envoyer(hexa(32))).statut, 403);
  const autre = await inviter();
  const course = await Promise.all(Array.from({ length: 4 }, () => appel('POST', '/v1/comptes', { invitation: autre, session: hexa(32), appareil: 'telephone', code: envoi(neufCode()) })));
  assert.deepEqual(course.map((r) => r.statut).sort(), [201, 403, 403, 403]);
  assert.equal(await n(), avant + 2);
});

test('création : un nouvel envoi ne peut pas remplacer un code déjà confirmé', async () => {
  const invitation = await inviter(), secret = hexa(32), c = neufCode();
  const corps = { invitation, session: empreinte(secret), appareil: 'telephone' };
  await appel('POST', '/v1/comptes', { ...corps, code: envoi(c) });
  await confirmer(secret, c);
  assert.equal((await appel('POST', '/v1/comptes', { ...corps, code: envoi(neufCode()) })).statut, 403);
  assert.equal(await etat(secret), 'actif');
});

test('champs : âge, nom, rôle, espace ou santé sont refusés', async () => {
  const bon = { invitation: await inviter(), session: hexa(32), appareil: 'telephone', code: envoi(neufCode()) };
  for (const c of ['annee_naissance', 'nom', 'pseudo', 'role', 'espace', 'cycle', 'phrase', 'fictif'])
    assert.equal((await appel('POST', '/v1/comptes', { ...bon, [c]: 'x' })).statut, 400, c);
  assert.equal((await appel('POST', '/v1/comptes', { ...bon, appareil: 'iPad de Marie' })).statut, 400);
  assert.equal((await appel('POST', '/v1/comptes', bon)).statut, 201);
});

test('connexion : secret absent, faux ou fermé, refus dès l’appel suivant', async () => {
  const a = await compte();
  for (const s of [undefined, hexa(32), 'x', `${a.secret}0`]) assert.equal((await appel('GET', '/v1/moi', undefined, s)).statut, 401);
  const { corps } = await appel('GET', '/v1/moi/sessions', undefined, a.secret);
  assert.equal(corps.length, 1);
  assert.equal(corps[0].actuelle, true);
  assert.equal((await appel('DELETE', `/v1/moi/sessions/${corps[0].id}`, undefined, a.secret)).statut, 204);
  assert.equal(await etat(a.secret), 401);
});

test('connexion : l’unique téléphone d’un compte sans code confirmé ne peut pas se fermer', async () => {
  const secret = hexa(32);
  await appel('POST', '/v1/comptes', { invitation: await inviter(), session: empreinte(secret), appareil: 'telephone', code: envoi(neufCode()) });
  const id = (await appel('GET', '/v1/moi/sessions', undefined, secret)).corps[0].id;
  assert.equal((await appel('DELETE', `/v1/moi/sessions/${id}`, undefined, secret)).statut, 409);
});

test('récupération : nouveau téléphone ouvert, anciens fermés, nouveau code exigé', async () => {
  const a = await compte(), neuf = hexa(32);
  assert.deepEqual((await recuperer(a.code, neuf)).corps, { etat: 'code_a_confirmer' });
  assert.equal(await etat(a.secret), 401);
  assert.equal(await etat(neuf), 'code_a_confirmer');
  // Réponse perdue : le même envoi réussit encore, sans seconde connexion.
  assert.equal((await recuperer(a.code, neuf)).statut, 200);
  assert.equal((await appel('GET', '/v1/moi/sessions', undefined, neuf)).corps.length, 1);
  const c2 = neufCode();
  assert.equal((await appel('POST', '/v1/moi/code', envoi(c2), neuf)).statut, 204);
  assert.deepEqual((await confirmer(neuf, c2)).corps, { etat: 'actif' });
  assert.equal((await recuperer(a.code, hexa(32))).statut, 403);
  const types = (await appel('GET', '/v1/moi', undefined, neuf)).corps.evenements.map((e: { type: string }) => e.type);
  assert.deepEqual(types, ['code_renouvele', 'compte_recupere', 'code_confirme', 'compte_cree']);
});

test('récupération : téléphone perdu avant le nouveau code, l’ancien code marche encore', async () => {
  const a = await compte();
  await recuperer(a.code, hexa(32));
  assert.equal((await recuperer(a.code, hexa(32))).statut, 200);
});

test('récupération : même refus pour un compte inconnu et une mauvaise preuve', async () => {
  const a = await compte();
  const faux = await recuperer({ ...a.code, preuve: hexa(32) }, hexa(32));
  const inconnu = await recuperer(neufCode(), hexa(32));
  assert.deepEqual(faux, inconnu);
  assert.deepEqual([faux.statut, faux.corps], [403, { erreur: 'refus' }]);
  // Une copie de la base ne suffit pas : l'empreinte enregistrée n'est pas la preuve.
  assert.equal((await recuperer({ ...a.code, preuve: a.code.verificateur }, hexa(32))).statut, 403);
  assert.equal(await etat(a.secret), 'actif');
});

test('récupération : essais répétés freinés, sans bloquer le compte pour sa propriétaire', async () => {
  const a = await compte();
  for (let i = 0; i < 5; i++) assert.equal((await recuperer({ ...a.code, preuve: hexa(32) }, hexa(32))).statut, 403);
  const r = await recuperer(a.code, hexa(32));
  assert.deepEqual([r.statut, r.corps, r.attendre], [429, { erreur: 'trop_essais' }, '60']);
  const ailleurs = await app.inject({ method: 'POST', url: '/v1/recuperation/code', remoteAddress: '192.168.1.50', payload: { identifiant: a.code.identifiant, preuve: a.code.preuve, session: hexa(32), appareil: 'telephone' } });
  assert.equal(ailleurs.statusCode, 200);
});

test('invitation et code court : essais répétés freinés aussi', async () => {
  for (const [url, corps] of [
    ['/v1/comptes', () => ({ invitation: 'A'.repeat(20), session: hexa(32), appareil: 'telephone', code: envoi(neufCode()) })],
    ['/v1/appairages/demander', () => ({ code: 'ABCD1234', session: hexa(32), appareil: 'telephone' })],
  ] as const) {
    for (let i = 0; i < 5; i++) assert.equal((await appel('POST', url, corps())).statut, 403);
    assert.equal((await appel('POST', url, corps())).statut, 429);
  }
});

test('renouvellement : l’ancien code marche jusqu’à la confirmation, puis plus jamais', async () => {
  const a = await compte(), b = neufCode(), c = neufCode();
  assert.equal((await appel('POST', '/v1/moi/code', envoi(b), a.secret)).statut, 204);
  // Recommencer remplace la proposition précédente.
  assert.equal((await appel('POST', '/v1/moi/code', envoi(c), a.secret)).statut, 204);
  assert.equal((await confirmer(a.secret, b)).statut, 403);
  assert.equal(await etat(a.secret), 'actif');
  assert.equal((await confirmer(a.secret, c)).statut, 200);
  assert.equal((await recuperer(a.code, hexa(32))).statut, 403);
  assert.equal((await recuperer(b, hexa(32))).statut, 403);
  assert.equal((await sql('SELECT 1 FROM communaute.code_recuperation WHERE identifiant = $1', [Buffer.from(a.code.identifiant, 'hex')])).rowCount, 0);
  assert.equal((await recuperer(c, hexa(32))).statut, 200);
});

test('renouvellement : proposer un code déjà utilisé, par soi ou une autre, est refusé', async () => {
  const a = await compte(), b = await compte();
  assert.equal((await appel('POST', '/v1/moi/code', envoi(a.code), a.secret)).statut, 409);
  assert.equal((await appel('POST', '/v1/moi/code', envoi(b.code), a.secret)).statut, 409);
  assert.equal(await etat(a.secret), 'actif');
});

async function proposer(secret: string, court: string) {
  const r = await appel('POST', '/v1/moi/appairages', { code: court }, secret);
  assert.equal(r.statut, 201);
  return r.corps.id as string;
}
const court = () => hexa(4).toUpperCase();

test('changement de téléphone : rien ne s’ouvre sans l’accord de l’ancien', async () => {
  const a = await compte(), neuf = hexa(32), p = court();
  const id = await proposer(a.secret, p);
  assert.deepEqual((await appel('GET', `/v1/moi/appairages/${id}`, undefined, a.secret)).corps, { etat: 'attente' });
  const d = await appel('POST', '/v1/appairages/demander', { code: p, session: empreinte(neuf), appareil: 'tablette' });
  assert.match(d.corps.controle, /^\d{6}$/);
  assert.equal(await etat(neuf), 401);
  assert.deepEqual((await appel('GET', `/v1/moi/appairages/${id}`, undefined, a.secret)).corps, { etat: 'demande', controle: d.corps.controle, appareil: 'tablette' });
  const faux = d.corps.controle === '000000' ? '000001' : '000000';
  assert.equal((await appel('POST', `/v1/moi/appairages/${id}/accepter`, { controle: faux }, a.secret)).statut, 409);
  assert.equal((await appel('POST', `/v1/moi/appairages/${id}/accepter`, { controle: d.corps.controle }, a.secret)).statut, 204);
  assert.equal(await etat(neuf), 'actif');
  assert.equal(await etat(a.secret), 'actif');
  assert.equal((await appel('POST', `/v1/moi/appairages/${id}/accepter`, { controle: d.corps.controle }, a.secret)).statut, 404);
  assert.equal((await appel('DELETE', '/v1/moi/sessions', undefined, neuf)).statut, 204);
  assert.equal(await etat(a.secret), 401);
  assert.equal(await etat(neuf), 'actif');
});

test('changement de téléphone : code court à un seul usage, qui expire et s’annule', async () => {
  const a = await compte();
  const demander = (p: string, s = hexa(32)) => appel('POST', '/v1/appairages/demander', { code: p, session: s, appareil: 'telephone' });
  const p1 = court(), s1 = hexa(32);
  await proposer(a.secret, p1);
  assert.equal((await demander(p1, s1)).statut, 200);
  assert.equal((await demander(p1, s1)).statut, 200); // réponse perdue
  assert.equal((await demander(p1)).statut, 403);
  const p2 = court();
  const id2 = await proposer(a.secret, p2);
  assert.equal((await demander(p1, s1)).statut, 403); // une seule proposition à la fois
  await sql("UPDATE communaute.appairage SET expire_le = now() - interval '1 second' WHERE id = $1", [id2]);
  assert.equal((await demander(p2)).statut, 403);
  assert.equal((await appel('GET', `/v1/moi/appairages/${id2}`, undefined, a.secret)).statut, 404);
  const p3 = court();
  const id3 = await proposer(a.secret, p3);
  assert.equal((await appel('DELETE', `/v1/moi/appairages/${id3}`, undefined, a.secret)).statut, 204);
  assert.equal((await demander(p3)).statut, 403);
});

test('changement de téléphone : une récupération annule la demande en cours', async () => {
  const a = await compte(), intrus = hexa(32), p = court();
  await proposer(a.secret, p);
  await appel('POST', '/v1/appairages/demander', { code: p, session: empreinte(intrus), appareil: 'telephone' });
  await recuperer(a.code, hexa(32));
  assert.equal((await sql('SELECT 1 FROM communaute.appairage WHERE demande_empreinte = $1', [Buffer.from(empreinte(intrus), 'hex')])).rowCount, 0);
  assert.equal(await etat(intrus), 401);
});

test('accès croisés : une autre personne ne voit ni ne ferme rien', async () => {
  const a = await compte(), b = await compte(), p = court();
  const sa = (await appel('GET', '/v1/moi/sessions', undefined, a.secret)).corps[0].id;
  const pa = await proposer(a.secret, p);
  const d = await appel('POST', '/v1/appairages/demander', { code: p, session: hexa(32), appareil: 'telephone' });
  for (const [m, u, c] of [
    ['DELETE', `/v1/moi/sessions/${sa}`, undefined],
    ['GET', `/v1/moi/appairages/${pa}`, undefined],
    ['DELETE', `/v1/moi/appairages/${pa}`, undefined],
    ['POST', `/v1/moi/appairages/${pa}/accepter`, { controle: d.corps.controle }],
  ] as const) assert.equal((await appel(m, u, c, b.secret)).statut, 404, u);
  assert.equal((await appel('DELETE', '/v1/moi/sessions', undefined, b.secret)).statut, 204);
  assert.equal(await etat(a.secret), 'actif');
  assert.equal((await appel('GET', '/v1/moi/sessions/pas-un-id', undefined, a.secret)).statut, 404);
  assert.equal((await appel('DELETE', '/v1/moi/sessions/pas-un-id', undefined, a.secret)).statut, 400);
});

test('course : fermer un téléphone pendant qu’il agit ne lui laisse rien', async () => {
  for (let i = 0; i < 8; i++) {
    const a = await compte(), neuf = hexa(32), c = neufCode();
    const [, r] = await Promise.all([recuperer(a.code, neuf), appel('POST', '/v1/moi/code', envoi(c), a.secret)]);
    assert.ok([204, 401].includes(r.statut));
    assert.equal(await etat(a.secret), 401);
    assert.equal((await confirmer(a.secret, c)).statut, 401);
  }
});

test('équipe : aucune adresse ne permet d’ouvrir, lire ou réinitialiser un compte', async () => {
  const a = await compte();
  for (const u of ['/v1/equipe/comptes', '/v1/comptes', '/v1/admin/reinitialiser', '/v1/recuperation/equipe', '/v1/recuperation/email'])
    for (const m of ['GET', 'POST'] as const) assert.ok([400, 404].includes((await appel(m, u, m === 'POST' ? {} : undefined, a.secret)).statut), `${m} ${u}`);
  // Liste fermée : toute nouvelle adresse doit être examinée ici.
  // Les adresses « /v1/equipe/… » agissent sur un texte, un salon ou une présence, jamais sur un compte désigné.
  assert.deepEqual(routes.sort(), [
    'DELETE /v1/equipe/permanences/:id', 'DELETE /v1/equipe/suspensions/:id',
    'DELETE /v1/moi', 'DELETE /v1/moi/appairages/:id', 'DELETE /v1/moi/blocages/:id', 'DELETE /v1/moi/contributions/:id', 'DELETE /v1/moi/profil', 'DELETE /v1/moi/sessions', 'DELETE /v1/moi/sessions/:id',
    'GET /v1/categories', 'GET /v1/equipe/file', 'GET /v1/equipe/permanences', 'GET /v1/equipe/recours', 'GET /v1/equipe/suspensions',
    'GET /v1/moi', 'GET /v1/moi/appairages/:id', 'GET /v1/moi/blocages', 'GET /v1/moi/contributions', 'GET /v1/moi/export', 'GET /v1/moi/favoris', 'GET /v1/moi/sessions', 'GET /v1/moi/signalements',
    'GET /v1/publications', 'GET /v1/publications/:id', 'GET /v1/salons', 'GET /v1/salons/:id',
    'POST /v1/appairages/demander', 'POST /v1/comptes', 'POST /v1/contributions/:id/bloquer', 'POST /v1/contributions/:id/signaler',
    'POST /v1/equipe/contributions/:id/decision', 'POST /v1/equipe/contributions/:id/suspendre', 'POST /v1/equipe/permanences', 'POST /v1/equipe/recours/:id', 'POST /v1/equipe/salons',
    'POST /v1/moi/appairages', 'POST /v1/moi/appairages/:id/accepter', 'POST /v1/moi/code', 'POST /v1/moi/code/confirmer', 'POST /v1/moi/contributions/:id/recours',
    'POST /v1/publications', 'POST /v1/publications/:id/reponses', 'POST /v1/recuperation/code', 'POST /v1/salons/:id/entrer', 'POST /v1/salons/:id/messages', 'POST /v1/salons/:id/sortir',
    'PUT /v1/contributions/:id/reactions', 'PUT /v1/equipe/salons/:id', 'PUT /v1/moi/charte', 'PUT /v1/moi/contributions/:id', 'PUT /v1/moi/favoris', 'PUT /v1/moi/profil',
  ]);
});

test('équipe : le compte du serveur ne peut modifier ni une connexion, ni un code, ni l’historique, ni créer d’invitation', async () => {
  const u = vers(nom, 'djam_serveur');
  for (const q of [
    "UPDATE communaute.session SET empreinte = '\\x00'",
    'UPDATE communaute.session SET compte_id = gen_random_uuid()',
    "UPDATE communaute.code_recuperation SET verificateur = '\\x00'",
    'UPDATE communaute.code_recuperation SET compte_id = gen_random_uuid()',
    "INSERT INTO communaute.invitation (empreinte) VALUES (sha256('x'))",
    'DELETE FROM communaute.evenement',
    "UPDATE communaute.evenement SET type = 'compte_cree'",
    'DELETE FROM communaute.compte',
    'TRUNCATE communaute.session',
  ]) await assert.rejects(executer(u, q), code('42501'), q);
});

test('comptes fictifs : la base refuse un compte réel', async () => {
  await assert.rejects(sql('INSERT INTO communaute.compte (fictif) VALUES (false)'), code('23514'));
});

test('secrets : rien d’utilisable dans la base ni dans le journal ; aucune colonne d’identité ou de santé', async () => {
  const a = await compte(), p = court(), inv = await inviter();
  await proposer(a.secret, p);
  let tout = JSON.stringify(journal);
  const tables = (await sql("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'communaute'")).rows.map((r) => r.t as string);
  for (const t of tables) tout += JSON.stringify((await sql(`SELECT t::text FROM communaute.${t} t`)).rows);
  for (const s of [a.secret, a.code.preuve, p, inv]) assert.equal(tout.toLowerCase().includes(s.toLowerCase()), false);
  assert.ok(tout.includes(empreinte(a.secret)));
  assert.equal(tout.includes('127.0.0.1'), false);
  const colonnes = (await sql("SELECT column_name AS c FROM information_schema.columns WHERE table_schema = 'communaute'")).rows.map((r) => r.c as string);
  assert.deepEqual(colonnes.filter((c) => /nom|mail|naiss|age$|phone|adresse|ip$|cycle|sante|phrase|journal/.test(c)).sort(), ['nom', 'nom_affiche']); // nom vu au moment d'un blocage ; nom choisi, facultatif, adultes seulement
});
