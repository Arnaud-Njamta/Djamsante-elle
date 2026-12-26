// Lot 1, C1 : un message de détresse montre l'aide tout de suite, attend une relecture, et ne promet rien.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detecteDetresse } from '../src/community/distress.ts';
import { moderate } from '../src/community/moderation.ts';
import { DemoCommunity, type Brouillon, type ProfilCommunaute } from '../src/community/api.ts';
import { fr } from '../src/i18n/fr.ts';
import { en } from '../src/i18n/en.ts';

const DETRESSE = [
  'Je veux mourir', 'j’ai plus envie de vivre', "J'ai plus envie de vivre", 'je pense au suicide', 'Je veux en finir', 'je vais me tuer', 'J’ai envie de disparaître pour toujours',
  'je me coupe les bras quand ça va mal', 'j’ai envie de me faire du mal', 'JE VEUX MOURIR',
  'mon mari me frappe', 'il m’a frappée hier', 'mon père me bat', 'il me tape tous les soirs', 'j’ai été violée', 'il m’a violee', 'mon oncle me touche la nuit',
  'il m’a touchée sans mon accord', 'il me force à coucher', 'on m’a forcée', 'il menace de me tuer', 'on veut me marier de force', 'j’ai peur de rentrer chez moi',
  'I want to die', 'I want to kill myself', 'he hits me', 'he raped me', 'my uncle touches me', 'he forced me',
];
const ORDINAIRE = [
  'Une bouillotte m’aide beaucoup.', 'J’étais morte de rire', 'je vais mourir de rire', 'Ton message me touche beaucoup', 'Ton histoire m’a touchée', 'Je me force à boire de l’eau',
  'Mes règles ont du retard', 'J’aime le violet', 'Mon cœur bat vite', 'J’ai peur du gynécologue', 'La douleur disparaît avec la chaleur', 'Je me suis coupé les cheveux',
];

test('C1 : les phrases de détresse sont repérées, avec ou sans accents', () => {
  for (const x of DETRESSE) assert.equal(detecteDetresse(x), true, x);
});
test('C1 : les phrases ordinaires ne le sont pas', () => {
  for (const x of ORDINAIRE) assert.equal(detecteDetresse(x), false, x);
});
test('C1 : chez les adultes aussi, le message attend une relecture prioritaire au lieu d’être publié', () => {
  assert.deepEqual(moderate({ espace: 'adulte', type: 'publication', texte: 'mon mari me frappe' }), { statut: 'en_attente', detresse: true });
  assert.deepEqual(moderate({ espace: 'ado', type: 'publication', texte: 'je veux mourir' }), { statut: 'en_attente', detresse: true });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'article', titre: 'Je veux mourir', texte: 'suite' }), { statut: 'en_attente', detresse: true });
  assert.deepEqual(moderate({ espace: 'adulte', type: 'publication', texte: 'une astuce' }), { statut: 'publie' });
});

const adulte: ProfilCommunaute = { espace: 'adulte', public: true, pseudo: 'Mama', nomReel: null, avatar: '🌸', couleur: '#08796F' };
const voix = (texte: string): Brouillon => ({ type: 'publication', nature: 'temoignage', cercle: 'confiance', texte, anonyme: true, consentement: true });

test('C1 : publication, réponse et question : jamais visibles par les autres avant relecture', async () => {
  const c = new DemoCommunity({ latence: 0 });
  const p = await c.publish(adulte, voix('mon mari me frappe'));
  assert.equal(p.statut, 'en_attente');
  assert.ok(!(await c.feed('adulte')).some((x) => x.texte.includes('me frappe')));
  const r = await c.reply(adulte, 'p1', 'moi aussi il me bat', true);
  assert.equal(r.statut, 'en_attente');
  const q = (await c.question('adulte')).courante;
  assert.deepEqual((({ statut, detresse }) => ({ statut, detresse }))((await c.answer(adulte, q.id, 'je veux mourir', true, false)) as never), { statut: 'en_attente', detresse: true });
});
test('C1 : dans l’outil de l’équipe, la détresse passe en premier', async () => {
  const c = new DemoCommunity({ latence: 0 });
  await c.publish(adulte, voix('mon mari me frappe'));
  const f = await c.file();
  assert.ok(f[0].indices.includes('detresse'));
  const premierSans = f.findIndex((x) => !x.indices.includes('detresse'));
  assert.ok(f.slice(premierSans).every((x) => !x.indices.includes('detresse')));
});
test('C1 : les textes disent que personne n’est prévenu et que la détection peut se tromper', () => {
  assert.match(fr.detresse.limites, /ne prévient personne/);
  assert.match(fr.detresse.limites, /se tromper/);
  assert.match(en.detresse.limites, /does not alert anyone/);
  assert.match(en.detresse.limites, /can be wrong/);
  const promesse = /(nous (?:allons|te contact)|l’équipe (?:va|te)|quelqu’un va|we will|someone will|en sécurité|you are safe)/i;
  for (const v of [...Object.values(fr.detresse), ...Object.values(en.detresse)]) assert.ok(!promesse.test(v), v);
});
