// Salons de groupe, présence de la modération, décisions, recours et suspensions.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { Monde, type Compte } from './monde.ts';

const m = new Monde();
let resp: Compte, mod: Compte, a: Compte, b: Compte, salon: string;
before(async () => m.ouvrir());
after(async () => m.fermer());
beforeEach(async () => {
  await m.sql('TRUNCATE communaute.salon, communaute.contribution, communaute.permanence CASCADE');
  [resp, mod, a, b] = [await m.compte('responsable'), await m.compte('moderatrice'), await m.compte('adulte'), await m.compte('adulte')];
  salon = await m.salon(resp);
});
const lire = async (qui: Compte, q = '', id = salon) => (await m.appel('GET', `/v1/salons/${id}${q}`, qui)).corps;
const textes = async (qui: Compte) => (await lire(qui)).messages.map((x: { texte: string }) => x.texte);
const entrer = async (...qui: Compte[]) => { for (const q of qui) assert.equal((await m.appel('POST', `/v1/salons/${salon}/entrer`, q)).statut, 204); };
const erreur = (r: { statut: number; corps: { erreur: string } }) => [r.statut, r.corps?.erreur];

test('salons : créés par une responsable seulement', async () => {
  for (const q of [a, mod]) assert.deepEqual(erreur(await m.appel('POST', '/v1/equipe/salons', q, { categorie: 'bien_etre', titreFr: 'Abc', titreEn: 'Abc', descriptionFr: 'Abc', descriptionEn: 'Abc', visibilite: 'apercu', entree: 'libre', ouvert: true })), [403, 'reserve_a_l_equipe']);
  assert.equal((await m.appel('GET', '/v1/salons', a)).corps.salons[0].titre.fr, 'Pause du soir');
});

test('discuter : plusieurs personnes, dans l’ordre, avec citation toujours à jour', async () => {
  await m.presence(mod);
  await entrer(a, b);
  const un = (await m.message(a, salon, 'Bonsoir à toutes')).corps.id;
  assert.equal((await m.message(b, salon, 'Bonsoir !', un)).statut, 201);
  let v = await lire(b);
  assert.deepEqual(v.messages.map((x: { texte: string; mienne: boolean }) => [x.texte, x.mienne]), [['Bonsoir à toutes', false], ['Bonsoir !', true]]);
  assert.equal(v.messages[1].cite.extrait, 'Bonsoir à toutes');
  assert.match(v.messages[0].auteur.nom, /^Fleur/);
  assert.deepEqual(await lire(b, `?revision=${v.revision}`), { inchange: true, revision: v.revision });
  await m.appel('PUT', `/v1/moi/contributions/${un}`, a, { titre: null, texte: 'Bonsoir', version: 1 });
  v = await lire(b, `?revision=${v.revision}`);
  assert.deepEqual([v.inchange, v.messages[1].cite.extrait], [false, 'Bonsoir']);
  await m.appel('DELETE', `/v1/moi/contributions/${un}`, a);
  v = await lire(b);
  assert.deepEqual([v.messages.length, v.messages[0].cite], [1, null]);
});

test('lecture seule : sans modératrice prévue, partie, ou inactive ; ses propres messages restent modifiables', async () => {
  const p = await m.presence(mod);
  await entrer(a);
  const id = (await m.message(a, salon, 'Pendant la présence')).corps.id;
  await m.sql("UPDATE communaute.equipe SET vue_le = now() - interval '16 minutes'");
  assert.deepEqual(erreur(await m.message(a, salon, 'Personne n’est là')), [403, 'salon_lecture_seule']);
  assert.equal((await lire(a)).salon.ecriture, 'salon_lecture_seule');
  await m.appel('GET', '/v1/equipe/file', mod); // elle revient
  assert.equal((await m.message(a, salon, 'Elle est revenue')).statut, 201);
  await m.appel('DELETE', `/v1/equipe/permanences/${p}`, mod);
  assert.deepEqual(erreur(await m.message(a, salon, 'Trop tard')), [403, 'salon_lecture_seule']);
  assert.equal((await m.appel('PUT', `/v1/moi/contributions/${id}`, a, { titre: null, texte: 'Corrigé', version: 1 })).statut, 200);
  assert.equal((await m.appel('DELETE', `/v1/moi/contributions/${id}`, a)).statut, 204);
  assert.equal((await m.message(mod, salon, 'Nous revenons demain à 18 h')).statut, 201);
  assert.equal((await lire(a)).messages.at(-1).auteur.role, 'equipe');
});

test('horaires : une présence future est annoncée mais n’ouvre rien ; durées absurdes refusées', async () => {
  const dans = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
  assert.equal((await m.appel('POST', '/v1/equipe/permanences', mod, { debut: dans(2), fin: dans(4) })).statut, 201);
  const v = (await m.appel('GET', '/v1/salons', a)).corps;
  assert.equal(v.moderation.jusqua, null);
  assert.equal(v.moderation.prochaines.length, 1);
  for (const [d, f] of [[2, 1], [0, 9], [-5, -1], [24 * 90, 24 * 90 + 1]] as const) assert.equal((await m.appel('POST', '/v1/equipe/permanences', mod, { debut: dans(d), fin: dans(f) })).statut, 400);
});

test('visibilité et entrée : deux réglages indépendants', async () => {
  await m.presence(mod);
  await m.message(mod, salon, 'Bienvenue');
  const regler = (x: object) => m.appel('PUT', `/v1/equipe/salons/${salon}`, resp, { categorie: 'bien_etre', titreFr: 'Pause du soir', titreEn: 'Evening break', descriptionFr: 'Souffler ensemble.', descriptionEn: 'Take a breath.', visibilite: 'description', entree: 'libre', ouvert: true, ...x });
  assert.deepEqual(await textes(a), []);
  await regler({ visibilite: 'apercu', entree: 'fermee' });
  assert.deepEqual(await textes(a), ['Bienvenue']);
  assert.deepEqual(erreur(await m.appel('POST', `/v1/salons/${salon}/entrer`, a)), [403, 'entree_fermee']);
  await regler({ entree: 'libre' });
  await entrer(a);
  await regler({ visibilite: 'cache' });
  assert.equal((await m.appel('GET', `/v1/salons/${salon}`, b)).statut, 404);
  assert.deepEqual(await textes(a), ['Bienvenue']);
  await regler({ ouvert: false });
  assert.deepEqual(erreur(await m.message(a, salon, 'Fermé ?')), [403, 'salon_ferme']);
});

test('hors du salon : ni lecture, ni écriture, ni réaction', async () => {
  await m.presence(mod);
  await entrer(a);
  const id = (await m.message(a, salon, 'Entre nous')).corps.id;
  assert.deepEqual(await textes(b), []);
  assert.deepEqual(erreur(await m.message(b, salon, 'Coucou')), [403, 'pas_membre']);
  assert.equal((await m.appel('PUT', `/v1/contributions/${id}/reactions`, b, { types: ['merci'] })).statut, 404);
  assert.equal((await m.appel('POST', `/v1/salons/${salon}/sortir`, a)).statut, 204);
  assert.deepEqual(await textes(a), []);
});

test('détresse dans un salon : retenue, sauf pour l’autrice', async () => {
  await m.presence(mod);
  await entrer(a, b);
  const r = (await m.message(a, salon, 'J’ai envie de mourir')).corps;
  assert.deepEqual([r.etat, r.detresse], ['en_attente', true]);
  assert.deepEqual([await textes(b), (await textes(a)).length], [[], 1]);
});

test('décision : jamais sur une version non lue ; le retrait est immédiat et motivé', async () => {
  const p = await m.publier(a);
  await m.appel('POST', `/v1/contributions/${p}/signaler`, b, { motif: 'faux_conseil' });
  const decider = (version: number, action: string, motif: string | null) => m.appel('POST', `/v1/equipe/contributions/${p}/decision`, mod, { version, action, motif });
  await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'Autre texte', version: 1 });
  assert.deepEqual(erreur(await decider(1, 'retirer', 'faux_conseil')), [409, 'version_changee']);
  assert.equal((await m.appel('GET', '/v1/equipe/file', mod)).corps[0].versionSignalee, 'Marcher un peu le matin me fait du bien.');
  assert.equal((await decider(2, 'retirer', null)).statut, 400);
  assert.equal((await decider(2, 'retirer', 'faux_conseil')).statut, 204);
  assert.deepEqual(await m.textes(b), []);
  assert.deepEqual((await m.appel('GET', '/v1/equipe/file', mod)).corps, []);
  const mienne = (await m.appel('GET', '/v1/moi/contributions', a)).corps[0];
  assert.deepEqual([mienne.etat, mienne.decision.motif, mienne.decision.recours], ['retiree', 'faux_conseil', false]);
  assert.equal((await m.appel('GET', '/v1/moi/signalements', b)).corps[0].issue, 'retiree');
  assert.deepEqual(erreur(await decider(2, 'laisser', null)), [409, 'deja_decide']);
  // Modifier un texte retiré ne le fait pas réapparaître.
  await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'Encore autre chose', version: 2 });
  assert.deepEqual(await m.textes(b), []);
});

test('recours : un seul, jugé par une autre personne de l’équipe', async () => {
  const p = await m.publier(a);
  await m.appel('POST', `/v1/equipe/contributions/${p}/decision`, mod, { version: 1, action: 'retirer', motif: 'autre' });
  const recourir = () => m.appel('POST', `/v1/moi/contributions/${p}/recours`, a, { texte: 'Je parlais de mon expérience.' });
  assert.equal((await recourir()).statut, 204);
  assert.deepEqual(erreur(await recourir()), [409, 'recours_deja_fait']);
  const [r] = (await m.appel('GET', '/v1/equipe/recours', mod)).corps;
  assert.equal(r.aUneAutre, true);
  const juger = (q: Compte, issue = 'retablir') => m.appel('POST', `/v1/equipe/recours/${r.id}`, q, { version: 1, issue });
  assert.deepEqual(erreur(await juger(mod)), [403, 'recours_independant']);
  assert.equal((await juger(resp)).statut, 204);
  assert.equal((await m.textes(b)).length, 1);
  assert.equal((await juger(resp)).statut, 404);
  // La base elle-même refuse la même personne deux fois.
  await assert.rejects(m.sql('UPDATE communaute.decision SET recours_par = par WHERE id = $1', [r.id]));
});

test('suspension : limitée, motivée, levable ; la personne garde la main sur ses textes', async () => {
  const p = await m.publier(a, { anonyme: true });
  assert.deepEqual(erreur(await m.appel('POST', `/v1/equipe/contributions/${p}/suspendre`, mod, { jours: 7, motif: 'harcelement' })), [403, 'reserve_a_l_equipe']);
  assert.equal((await m.appel('POST', `/v1/equipe/contributions/${p}/suspendre`, resp, { jours: 7, motif: 'harcelement' })).statut, 204);
  const moi = (await m.appel('GET', '/v1/moi', a)).corps;
  assert.deepEqual([moi.statut, moi.suspension.motif], ['suspendu', 'harcelement']);
  assert.deepEqual(erreur(await m.appel('GET', '/v1/publications', a)), [403, 'compte_suspendu']);
  const [s] = (await m.appel('GET', '/v1/equipe/suspensions', resp)).corps;
  assert.ok(!JSON.stringify(s).includes(a.id));
  await m.appel('DELETE', `/v1/equipe/suspensions/${s.id}`, resp);
  assert.equal((await m.appel('GET', '/v1/publications', a)).statut, 200);
  await m.appel('POST', `/v1/equipe/contributions/${p}/suspendre`, resp, { jours: 1, motif: 'autre' });
  assert.equal((await m.appel('DELETE', `/v1/moi/contributions/${p}`, a)).statut, 204);
});

test('équipe : ne participe pas comme membre et ne voit aucun identifiant de compte', async () => {
  const p = await m.publier(a, { anonyme: true });
  await m.appel('POST', `/v1/contributions/${p}/signaler`, b, { motif: 'danger' });
  const f = await m.app.inject({ method: 'GET', url: '/v1/equipe/file', headers: { authorization: `Bearer ${mod.secret}` } });
  assert.ok(!f.body.includes(a.id) && !f.body.includes(b.id) && !/Fleur/.test(f.body));
  for (const u of ['/v1/equipe/file', '/v1/equipe/recours', '/v1/equipe/suspensions', '/v1/equipe/permanences']) assert.deepEqual(erreur(await m.appel('GET', u, a)), [403, 'reserve_a_l_equipe']);
  assert.deepEqual(erreur(await m.appel('PUT', '/v1/moi/favoris', mod, { favoris: [] })), [403, 'reserve_au_membre']);
  assert.deepEqual(erreur(await m.appel('POST', `/v1/contributions/${p}/signaler`, mod, { motif: 'danger' })), [403, 'reserve_au_membre']);
});
