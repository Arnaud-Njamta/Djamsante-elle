// Profil, catégories, favoris, export et suppression : par les vraies adresses, sur un vrai PostgreSQL.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { ouvrirBase } from '../src/commun/base.ts';
import { Limites } from '../src/commun/limites.ts';
import { DOSSIER_SQL, migrer } from '../src/commun/migrations.ts';
import { brancherComptes } from '../src/comptes/adresses.ts';
import { creerInvitation, type Acces } from '../src/comptes/invitations.ts';
import { AVATARS, COULEURS } from '../src/comptes/profils.ts';
import { creerServeur, type LigneJournal } from '../src/http/serveur.ts';
import { admin, code, empreinte, executer, hexa, MOT, nomDeBase, vers } from './outils.ts';

const nom = nomDeBase();
let base: pg.Pool;
let app: FastifyInstance;
let journal: LigneJournal[];
const sql = (q: string, v?: unknown[]) => executer(vers(nom), q, v);
before(async () => {
  await executer(admin, `CREATE DATABASE ${nom}`);
  await migrer(vers(nom), MOT, DOSSIER_SQL);
  base = ouvrirBase(vers(nom, 'djam_serveur'));
});
after(async () => { await base?.end(); await executer(admin, `DROP DATABASE ${nom} WITH (FORCE)`); });
beforeEach(async () => {
  await sql('DELETE FROM communaute.profil'); // un pseudonyme ne sert qu'à une personne
  journal = [];
  app = creerServeur({ baseRepond: async () => {}, journal: (l) => journal.push(l) });
  brancherComptes(app, base, new Limites());
});

const appel = async (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, secret?: string, payload?: object) => {
  const r = await app.inject({ method, url, ...(payload ? { payload } : {}), headers: secret ? { authorization: `Bearer ${secret}` } : {} });
  return { statut: r.statusCode, corps: r.body ? r.json() : null };
};
async function compte(acces?: Acces, confirmer = true) {
  const secret = hexa(32), preuve = hexa(32), invitation = await creerInvitation(vers(nom), acces);
  const r = await appel('POST', '/v1/comptes', undefined, { invitation, session: empreinte(secret), appareil: 'telephone', code: { identifiant: hexa(16), verificateur: empreinte(preuve) } });
  assert.equal(r.statut, 201);
  if (confirmer) await appel('POST', '/v1/moi/code/confirmer', secret, { preuve, consequences: 'v1' });
  const id = (await sql('SELECT compte_id AS id FROM communaute.session WHERE empreinte = $1', [Buffer.from(empreinte(secret), 'hex')])).rows[0].id as string;
  return { secret, id, invitation };
}
const PROFIL = { public: true, pseudonyme: 'Lune', nomAffiche: null, avatar: AVATARS[0], couleur: COULEURS[0], bio: null };
const mettre = (s: string, p: object = {}) => appel('PUT', '/v1/moi/profil', s, { ...PROFIL, ...p });

test('accès : refusé par défaut ; seule la méthode fictive existe, et la base refuse toute autre', async () => {
  const a = await compte();
  const { corps } = await appel('GET', '/v1/moi', a.secret);
  assert.equal(corps.espace, null);
  assert.equal(corps.droits.lire_categories, 'acces_non_accorde');
  assert.deepEqual(await mettre(a.secret), { statut: 403, corps: { erreur: 'acces_non_accorde' } });
  assert.deepEqual(await appel('GET', '/v1/categories', a.secret), { statut: 403, corps: { erreur: 'acces_non_accorde' } });
  for (const m of ['declaration', 'document', 'invitation']) await assert.rejects(sql("INSERT INTO communaute.attestation_age (compte_id, espace, methode) VALUES ($1, 'adulte', $2)", [a.id, m]), code('23514'));
});

test('accès : une attestation expirée referme tout, sans bloquer la gestion du compte', async () => {
  const a = await compte('adulte');
  assert.equal((await mettre(a.secret)).statut, 200);
  await sql("UPDATE communaute.attestation_age SET expire_le = now() - interval '1 second' WHERE compte_id = $1", [a.id]);
  assert.equal((await mettre(a.secret)).statut, 403);
  assert.equal((await appel('GET', '/v1/categories', a.secret)).statut, 403);
  assert.equal((await appel('GET', '/v1/moi/export', a.secret)).statut, 200);
  assert.equal((await appel('DELETE', '/v1/moi/profil', a.secret)).statut, 204);
});

test('accès : le téléphone ne choisit jamais son espace, son statut ni son rôle', async () => {
  const a = await compte('ado');
  for (const c of ['espace', 'role', 'statut', 'annee_naissance', 'age', 'acces']) assert.equal((await mettre(a.secret, { [c]: 'adulte' })).statut, 400, c);
  assert.equal((await appel('GET', '/v1/moi', a.secret)).corps.espace, 'ado');
});

test('13-17 ans : pseudonyme seulement, catégories et favoris fermés', async () => {
  const a = await compte('ado');
  assert.deepEqual(await mettre(a.secret, { nomAffiche: 'Awa N.' }), { statut: 403, corps: { erreur: 'nom_interdit' } });
  assert.equal((await mettre(a.secret)).statut, 200);
  for (const [m, u, c] of [['GET', '/v1/categories', undefined], ['GET', '/v1/moi/favoris', undefined], ['PUT', '/v1/moi/favoris', { favoris: [] }]] as const)
    assert.deepEqual(await appel(m, u, a.secret, c), { statut: 403, corps: { erreur: 'espace_ferme' } });
});

test('profil : créé, modifié, relu, retiré', async () => {
  const a = await compte('adulte');
  assert.equal((await appel('GET', '/v1/moi', a.secret)).corps.profil, null);
  const p = { ...PROFIL, pseudonyme: '  Lune   bleue ', nomAffiche: 'Awa', bio: ' Bonjour ' };
  const attendu = { ...p, pseudonyme: 'Lune bleue', bio: 'Bonjour' };
  assert.deepEqual(await mettre(a.secret, p), { statut: 200, corps: attendu });
  assert.deepEqual((await appel('GET', '/v1/moi', a.secret)).corps.profil, attendu);
  assert.deepEqual((await mettre(a.secret, { nomAffiche: ' ', bio: '' })).corps, PROFIL);
  assert.equal((await appel('DELETE', '/v1/moi/profil', a.secret)).statut, 204);
  assert.equal((await appel('GET', '/v1/moi', a.secret)).corps.profil, null);
  assert.equal((await appel('DELETE', '/v1/moi/profil', a.secret)).statut, 204);
});

test('profil : numéro, lien, contact, insulte et faux compte d’équipe refusés dans chaque texte', async () => {
  const a = await compte('adulte');
  for (const champ of ['pseudonyme', 'nomAffiche', 'bio'])
    for (const [t, raison] of [['677 12 34 56 78', 'numero'], ['va sur abc.com', 'lien'], ['whatsapp moi', 'contact'], ['grosse vache', 'insulte']] as const)
      assert.deepEqual(await mettre(a.secret, { [champ]: t }), { statut: 422, corps: { erreur: 'texte_refuse', champ, raison } });
  for (const champ of ['pseudonyme', 'nomAffiche'])
    for (const t of ['DjamSanté', 'djam sante', 'Équipe Femme', 'Admin', 'Modératrice', 'm0dératrice'.replace('0', 'o')])
      assert.deepEqual((await mettre(a.secret, { [champ]: t })).corps, { erreur: 'texte_refuse', champ, raison: 'equipe' }, t);
  assert.equal((await mettre(a.secret, { pseudonyme: 'Administrée' })).statut, 200);
});

test('profil : longueurs, caractères invisibles, avatar et couleur contrôlés', async () => {
  const a = await compte('adulte');
  for (const p of [{ pseudonyme: '' }, { pseudonyme: ' a ' }, { pseudonyme: 'x'.repeat(25) }, { nomAffiche: 'x'.repeat(41) }, { bio: 'x'.repeat(141) }, { avatar: '💀' }, { couleur: '#000000' }, { public: 'oui' }, { pseudonyme: 'Lu\u202Ene' }, { pseudonyme: 'Lu\u200Bne' }, { bio: 'a\u0000b' }])
    assert.equal((await mettre(a.secret, p)).statut, 400, JSON.stringify(p));
  assert.equal((await appel('GET', '/v1/moi', a.secret)).corps.profil, null);
  assert.equal((await mettre(a.secret, { pseudonyme: 'Ngo’o Élé 👩🏾‍🦱' })).statut, 200);
});

test('catégories : celles des adultes, dans l’ordre, avec leurs textes FR/EN', async () => {
  const a = await compte('adulte');
  const { corps } = await appel('GET', '/v1/categories', a.secret);
  assert.deepEqual(corps.map((c: { id: string }) => c.id), ['comprendre_cycle', 'douleurs', 'bien_etre', 'confiance', 'hygiene', 'contraception', 'question_pro']);
  assert.deepEqual(corps[0], { id: 'comprendre_cycle', emoji: '🌙', couleur: '#5034A3', pro: false, titre: { fr: 'Comprendre son cycle', en: 'Understanding your cycle' }, description: { fr: 'Rythme, retards, phases : apprendre à se connaître.', en: 'Rhythm, delays, phases: getting to know yourself.' }, sousThemes: [] });
  await sql("INSERT INTO communaute.sous_theme (id, categorie_id, titre_fr, titre_en, ordre) VALUES ('retards', 'comprendre_cycle', 'Retards', 'Delays', 1)");
  await sql("UPDATE communaute.categorie SET active = false WHERE id = 'hygiene'");
  try {
    const r = (await appel('GET', '/v1/categories', a.secret)).corps;
    assert.deepEqual(r[0].sousThemes, [{ id: 'retards', titre: { fr: 'Retards', en: 'Delays' } }]);
    assert.equal(r.some((c: { id: string }) => c.id === 'hygiene'), false);
  } finally {
    await sql('DELETE FROM communaute.sous_theme');
    await sql("UPDATE communaute.categorie SET active = true WHERE id = 'hygiene'");
  }
});

test('catégories : les neuf cercles de l’application, sans exemple de contenu', async () => {
  const chemin = '../../src/community/api.ts';
  const { CERCLES } = (await import(chemin)) as { CERCLES: { id: string; espaces: string[]; emoji: string; couleur: string; pro?: boolean }[] };
  const r = (await sql('SELECT c.id, c.emoji, c.couleur, c.pro, array_agg(e.espace ORDER BY e.espace) AS espaces FROM communaute.categorie c JOIN communaute.categorie_espace e ON e.categorie_id = c.id GROUP BY c.id')).rows;
  const tri = (l: { id: string }[]) => [...l].sort((x, y) => x.id.localeCompare(y.id));
  assert.deepEqual(tri(r), tri(CERCLES.map((c) => ({ id: c.id, emoji: c.emoji, couleur: c.couleur, pro: c.pro ?? false, espaces: [...c.espaces].sort() }))));
});

test('favoris : facultatifs, remplacés d’un coup, jamais une catégorie d’un autre espace', async () => {
  const a = await compte('adulte'), b = await compte('adulte');
  assert.deepEqual((await appel('GET', '/v1/moi/favoris', a.secret)).corps, []);
  const choisir = (favoris: string[]) => appel('PUT', '/v1/moi/favoris', a.secret, { favoris });
  assert.deepEqual((await choisir(['hygiene', 'douleurs'])).corps, ['douleurs', 'hygiene']);
  for (const f of ['premieres_regles', 'inconnue']) assert.deepEqual(await choisir(['bien_etre', f]), { statut: 403, corps: { erreur: 'categorie_refusee' } });
  assert.equal((await choisir(['douleurs', 'douleurs'])).statut, 400);
  assert.deepEqual((await appel('GET', '/v1/moi/favoris', a.secret)).corps, ['douleurs', 'hygiene']);
  assert.deepEqual((await appel('GET', '/v1/moi/favoris', b.secret)).corps, []);
  assert.deepEqual((await choisir([])).corps, []);
});

test('compte suspendu : consulte, exporte, retire son profil et supprime, mais ne modifie rien', async () => {
  const a = await compte('adulte');
  await mettre(a.secret);
  await sql("UPDATE communaute.compte SET statut = 'suspendu' WHERE id = $1", [a.id]);
  assert.equal((await appel('GET', '/v1/moi', a.secret)).corps.statut, 'suspendu');
  assert.deepEqual((await mettre(a.secret)).corps, { erreur: 'compte_suspendu' });
  assert.equal((await appel('PUT', '/v1/moi/favoris', a.secret, { favoris: [] })).statut, 403);
  assert.equal((await appel('GET', '/v1/moi/export', a.secret)).statut, 200);
  assert.equal((await appel('DELETE', '/v1/moi/profil', a.secret)).statut, 204);
  assert.equal((await appel('DELETE', '/v1/moi', a.secret, { confirmation: 'supprimer' })).statut, 204);
});

test('export : tout ce qui concerne la personne, rien des autres, aucun secret', async () => {
  const a = await compte('adulte'), b = await compte('adulte');
  await mettre(a.secret, { pseudonyme: 'Lune', bio: 'Bio de A' });
  await mettre(b.secret, { pseudonyme: 'Soleil', bio: 'Bio de B' });
  await appel('PUT', '/v1/moi/favoris', a.secret, { favoris: ['douleurs'] });
  const { corps } = await appel('GET', '/v1/moi/export', a.secret);
  assert.deepEqual(Object.keys(corps).sort(), ['acces', 'blocages', 'charte', 'code', 'compte', 'contributions', 'decisions', 'equipe', 'favoris', 'format', 'historique', 'profil', 'reactions', 'salons', 'signalements', 'suspensions', 'telephones']);
  assert.equal(corps.profil.pseudonyme, 'Lune');
  assert.deepEqual(corps.favoris, ['douleurs']);
  assert.equal(corps.acces.methode, 'fictive');
  assert.equal(corps.telephones.length, 1);
  assert.deepEqual(corps.historique.map((e: { type: string }) => e.type), ['compte_cree', 'code_confirme']);
  const t = JSON.stringify(corps);
  for (const x of ['Soleil', 'Bio de B', b.id, a.secret, empreinte(a.secret), 'verificateur', 'empreinte']) assert.equal(t.includes(x), false, x);
  // Toute nouvelle table liée au compte doit être ajoutée à l'export, ou écartée ici avec une raison.
  const tables = (await sql("SELECT table_name AS t FROM information_schema.columns WHERE table_schema = 'communaute' AND column_name = 'compte_id' ORDER BY 1")).rows.map((r) => r.t);
  assert.deepEqual(tables, ['appairage' /* 10 minutes, sans contenu */, 'attestation_age', 'blocage', 'charte', 'code_recuperation', 'equipe', 'evenement', 'favori', 'permanence' /* équipe seulement, effacée avec le compte */, 'profil', 'reaction', 'salon_membre', 'session', 'signalement', 'suspension']);
});

test('suppression : confirmation exigée, puis plus aucune trace, et les autres comptes intacts', async () => {
  const a = await compte('adulte'), b = await compte('adulte');
  await mettre(a.secret);
  await appel('PUT', '/v1/moi/favoris', a.secret, { favoris: ['douleurs'] });
  await appel('POST', '/v1/moi/appairages', a.secret, { code: 'ABCD1234' });
  assert.equal((await appel('DELETE', '/v1/moi', a.secret)).statut, 400);
  assert.equal((await appel('DELETE', '/v1/moi', a.secret, { confirmation: 'oui' })).statut, 400);
  assert.equal((await appel('GET', '/v1/moi', a.secret)).statut, 200);
  assert.equal((await appel('DELETE', '/v1/moi', a.secret, { confirmation: 'supprimer' })).statut, 204);
  assert.equal((await appel('GET', '/v1/moi', a.secret)).statut, 401);
  const tables = (await sql("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'communaute'")).rows.map((r) => r.t as string);
  // Seul reste, dans le journal des suppressions, un numéro tiré au hasard que plus rien ne relie à personne.
  for (const t of tables.filter((x) => x !== 'journal_suppression')) assert.equal((await sql(`SELECT 1 FROM communaute.${t} t WHERE t::text LIKE '%' || $1 || '%'`, [a.id])).rowCount, 0, t);
  assert.equal((await appel('GET', '/v1/moi', b.secret)).statut, 200);
  // L'invitation reste usée : elle ne recrée pas de compte.
  assert.equal((await appel('POST', '/v1/comptes', undefined, { invitation: a.invitation, session: hexa(32), appareil: 'telephone', code: { identifiant: hexa(16), verificateur: hexa(32) } })).statut, 403);
});

test('suppression : possible même sans code confirmé', async () => {
  const a = await compte(undefined, false);
  assert.equal((await appel('DELETE', '/v1/moi', a.secret, { confirmation: 'supprimer' })).statut, 204);
});

test('suppression : pendant une autre action, rien ne réapparaît', async () => {
  for (let i = 0; i < 6; i++) {
    const a = await compte('adulte');
    const [d, p] = await Promise.all([appel('DELETE', '/v1/moi', a.secret, { confirmation: 'supprimer' }), mettre(a.secret)]);
    assert.equal(d.statut, 204);
    assert.ok([200, 401].includes(p.statut));
    assert.equal((await sql('SELECT 1 FROM communaute.profil WHERE compte_id = $1', [a.id])).rowCount, 0);
  }
});

test('base : le serveur ne peut ni suspendre, ni changer un accès, ni toucher aux catégories, ni supprimer librement', async () => {
  const a = await compte('adulte'), u = vers(nom, 'djam_serveur');
  for (const q of [
    "UPDATE communaute.compte SET statut = 'actif'",
    "UPDATE communaute.attestation_age SET espace = 'adulte'",
    'DELETE FROM communaute.attestation_age',
    "UPDATE communaute.categorie SET titre_fr = 'x'",
    "INSERT INTO communaute.categorie_espace VALUES ('contraception', 'ado')",
    'DELETE FROM communaute.compte',
  ]) await assert.rejects(executer(u, q), code('42501'), q);
  // La fonction de suppression n'accepte qu'une connexion ouverte, jamais un numéro de compte.
  await executer(u, 'SELECT communaute.supprimer_compte($1)', [Buffer.alloc(32)]);
  assert.equal((await appel('GET', '/v1/moi', a.secret)).statut, 200);
});

test('journal : ni pseudonyme, ni nom, ni bio, ni favori', async () => {
  const a = await compte('adulte');
  await mettre(a.secret, { pseudonyme: 'Lunexyz', nomAffiche: 'Awaxyz', bio: 'Bioxyz' });
  await mettre(a.secret, { bio: 'xyz 677123456789' });
  await appel('PUT', '/v1/moi/favoris', a.secret, { favoris: ['contraception'] });
  assert.equal(/xyz|contraception|677/.test(JSON.stringify(journal)), false);
});

test('profil : mêmes avatars et couleurs que l’application', async () => {
  const source = await readFile(new URL('../../src/state/communityProfile.ts', import.meta.url), 'utf8');
  const liste = (n: string) => [...(new RegExp(`${n} = \\[(.*?)\\]`).exec(source)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual([liste('AVATARS'), liste('COULEURS')], [AVATARS, COULEURS]);
});
