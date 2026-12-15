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
