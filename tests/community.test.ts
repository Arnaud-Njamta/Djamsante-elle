import { test } from 'node:test';
import assert from 'node:assert/strict';
import { espaceFor, moderate, screenText, visibleIdentity } from '../src/community/moderation.ts';

test('communauté : espace selon l’âge, pas d’accès sous 13 ans ni sans âge', () => {
  assert.equal(espaceFor(2015, 2026), null); // 11 ans
  assert.equal(espaceFor(2013, 2026), 'ado'); // 13 ans
  assert.equal(espaceFor(2009, 2026), 'ado'); // 17 ans
  assert.equal(espaceFor(2008, 2026), 'adulte');
  assert.equal(espaceFor(null, 2026), null);
});

test('filtre : numéros, liens, contacts, vente, insultes', () => {
  assert.equal(screenText('Appelle-moi au 6 77 12 34 56'), 'numero');
  assert.equal(screenText('Va sur www.exemple.com'), 'lien');
  assert.equal(screenText('Écris-moi sur WhatsApp'), 'contact');
  assert.equal(screenText('ecris moi : moi@exemple.cm'), 'lien');
  assert.equal(screenText('Je vends du cytotec, livraison rapide'), 'vente');
  assert.equal(screenText('Quelle idiote'), 'insulte');
  assert.equal(screenText('Une bouillotte sur le ventre m’aide beaucoup pendant les règles.'), null);
  assert.equal(screenText('J’ai eu mal pendant 3 jours, 2 fois ce mois'), null);
});

test('modération : ado relue, article validé, adulte immédiat, admin direct', () => {
  const texte = 'La chaleur m’aide quand j’ai mal.';
  assert.deepEqual(moderate({ espace: 'ado', type: 'publication', texte }), { statut: 'en_attente' });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'article', titre: 'Mon expérience', texte }), { statut: 'en_attente' });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'publication', texte }), { statut: 'publie' });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'publication', texte: 'whatsapp moi' }), { statut: 'refuse', raison: 'contact' });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'publication', texte: '   ' }), { statut: 'refuse', raison: 'vide' });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'publication', texte: 'x'.repeat(1001) }), { statut: 'refuse', raison: 'trop_long' });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'article', titre: 'Info', texte, admin: true }), { statut: 'publie' });
});

test('identité visible : mineures sans nom réel ni photo, anonymat respecté', () => {
  const ado = { espace: 'ado' as const, public: true, pseudo: 'Lune', nomReel: 'Prénom Nom', photo: 'photo.jpg' };
  assert.deepEqual(visibleIdentity(ado, false), { nom: 'Lune', photo: null, anonyme: false });
  const adulte = { espace: 'adulte' as const, public: true, pseudo: 'Mama', nomReel: 'Prénom Nom', photo: 'p.jpg' };
  assert.deepEqual(visibleIdentity(adulte, false), { nom: 'Prénom Nom', photo: 'p.jpg', anonyme: false });
  assert.deepEqual(visibleIdentity(adulte, true), { nom: null, photo: null, anonyme: true });
  assert.deepEqual(visibleIdentity({ ...adulte, public: false }, false), { nom: null, photo: null, anonyme: true });
});

import { CommunityError, DemoCommunity, cerclesFor, type Brouillon, type ProfilCommunaute } from '../src/community/api.ts';

const ado: ProfilCommunaute = { espace: 'ado', public: true, pseudo: 'Lune', nomReel: null, avatar: '🌙', couleur: '#5034A3' };
const adulte: ProfilCommunaute = { espace: 'adulte', public: true, pseudo: 'Mama', nomReel: null, avatar: '🌸', couleur: '#08796F' };
const voix = (x: Partial<Brouillon> = {}): Brouillon => ({ type: 'publication', nature: 'astuce', cercle: 'douleurs', texte: 'Une bouillotte m’aide.', anonyme: false, consentement: true, ...x });

test('service : aucun compteur de popularité ne sort, seulement mes réactions', async () => {
  const c = new DemoCommunity({ latence: 0 });
  const [first] = await c.feed('adulte');
  assert.ok(!('reactions' in first) && !('remerciements' in first));
  const after = await c.react(first.id, 'merci');
  assert.deepEqual(after?.mesReactions, ['merci']);
  assert.equal(after?.soutenue, undefined); // pas mon message : aucune information de soutien
});

test('service : espaces étanches et cercles adaptés à l’âge', async () => {
  const c = new DemoCommunity({ latence: 0 });
  assert.ok((await c.feed('ado')).every((x) => x.espace === 'ado' || x.espace === 'tous'));
  assert.equal(await c.get('p1', 'ado'), null);
  assert.equal(await c.get('q1', 'adulte'), null);
  assert.ok(!cerclesFor('ado').some((x) => x.id === 'contraception'));
  assert.ok(!cerclesFor('adulte').some((x) => x.id === 'premieres_regles'));
});

test('parcours ado : consentement exigé, relecture, validation par l’équipe, puis visible', async () => {
  const c = new DemoCommunity({ latence: 0 });
  assert.deepEqual(await c.publish(ado, voix({ consentement: false })), { statut: 'refuse', raison: 'consentement' });
  const r = await c.publish(ado, voix());
  assert.equal(r.statut, 'en_attente');
  const id = r.statut === 'en_attente' ? r.id : '';
  assert.ok(!(await c.feed('ado')).some((x) => x.id === id));
  assert.equal((await c.get(id, 'ado'))?.statut, 'en_attente'); // visible de son autrice
  const file = await c.file();
  assert.equal(file[0].priorite, 'haute'); // les mineures passent d'abord
  assert.ok(file.some((x) => x.id === id));
  await c.decider('publication', id, 'valider');
  assert.ok((await c.feed('ado')).some((x) => x.id === id));
  assert.equal((await c.historique())[0].action, 'valider');
  const mine = await c.mine();
  await c.react(mine[0].id, 'soutien');
  assert.equal((await c.mine())[0].soutenue, true);
});

test('parcours adulte : publication immédiate, retrait, réponse, signalement traité', async () => {
  const c = new DemoCommunity({ latence: 0 });
  const r = await c.publish(adulte, voix({ anonyme: true }));
  assert.equal(r.statut, 'publie');
  const id = r.statut === 'publie' ? r.id : '';
  const p = await c.get(id, 'adulte');
  assert.equal(p?.auteur.anonyme, true);
  assert.equal(p?.auteur.nom, null);
  assert.equal((await c.reply(adulte, 'p1', 'Merci pour l’astuce', false)).statut, 'publie');
  assert.equal((await c.reply(ado, 'q1', 'Merci !', false)).statut, 'en_attente');
  await c.report('p3', 'adulte', 'danger', 'test');
  assert.equal((await c.tableau()).signalementsUrgents, 1);
  const s = (await c.signalements())[0];
  await c.decider('signalement', s.id, 'masquer', 'Test');
  assert.equal(await c.get('p3', 'adulte'), null);
  await c.retirer(id);
  assert.ok(!(await c.feed('adulte')).some((x) => x.id === id));
});

test('question du jour : réponse toujours relue, sélection par l’équipe', async () => {
  const c = new DemoCommunity({ latence: 0 });
  const q = await c.question('ado');
  assert.equal(q.courante.espace, 'ado');
  assert.ok(q.selection.every((x) => x.statut === 'selectionnee' && x.espace === 'ado'));
  const r = await c.answer(adulte, (await c.question('adulte')).courante.id, 'Parle de tes règles sans honte.', true, true);
  assert.equal(r.statut, 'en_attente');
  const id = r.statut === 'en_attente' ? r.id : '';
  await c.decider('question', id, 'selectionner');
  assert.ok((await c.question('adulte')).selection.some((x) => x.id === id));
});

test('scénarios de démonstration : vide, hors ligne, erreur', async () => {
  const c = new DemoCommunity({ latence: 0 });
  c.scenario = 'vide';
  assert.equal((await c.feed('adulte')).length, 0);
  c.scenario = 'hors_ligne';
  await assert.rejects(c.feed('adulte'), (e) => e instanceof CommunityError && e.kind === 'hors_ligne');
  c.scenario = 'erreur';
  await assert.rejects(c.feed('adulte'), (e) => e instanceof CommunityError && e.kind === 'serveur');
});
