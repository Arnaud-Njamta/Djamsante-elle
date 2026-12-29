// Publications, réponses, réactions, versions, suppression et protection entre membres.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { cacherReprises } from '../src/echanges/commun.ts';
import { nettoyerTexte, chercheurDeReprises } from '../src/echanges/textes.ts';
import { Monde, type Compte } from './monde.ts';
import { code } from './outils.ts';

const m = new Monde();
let a: Compte, b: Compte, d: Compte;
before(async () => m.ouvrir());
after(async () => m.fermer());
beforeEach(async () => {
  await m.sql('TRUNCATE communaute.contribution CASCADE');
  [a, b, d] = [await m.compte('adulte'), await m.compte('adulte'), await m.compte('adulte')];
});
const lire = (qui: Compte, id: string) => m.appel('GET', `/v1/publications/${id}`, qui);
const erreur = (r: { statut: number; corps: { erreur: string } }) => [r.statut, r.corps.erreur];

test('espace 13-17 ans : fermé par le serveur ET par la base', async () => {
  const ado = await m.compte('ado');
  for (const [v, u, c] of [['GET', '/v1/publications'], ['GET', '/v1/salons'], ['POST', '/v1/publications', { categorie: 'bien_etre', sousTheme: null, nature: 'question', titre: null, texte: 'x', anonyme: true }]] as const)
    assert.deepEqual(erreur(await m.appel(v, u, ado, c)), [403, 'espace_ferme']);
  await assert.rejects(m.sql("INSERT INTO communaute.contribution (genre, espace, auteur, categorie_id, nature, etat) VALUES ('publication', 'ado', $1, 'bien_etre', 'question', 'visible')", [ado.id]), code('23514'));
});

test('publier demande un profil, puis la charte', async () => {
  const n = await m.compte('adulte', false);
  const corps = { categorie: 'bien_etre', sousTheme: null, nature: 'question', titre: null, texte: 'Bonjour', anonyme: true };
  assert.deepEqual(erreur(await m.appel('POST', '/v1/publications', n, corps)), [409, 'profil_requis']);
  await m.appel('PUT', '/v1/moi/profil', n, { public: true, pseudonyme: 'Sans charte', nomAffiche: null, avatar: '🌸', couleur: '#5034A3', bio: null });
  assert.deepEqual(erreur(await m.appel('POST', '/v1/publications', n, corps)), [409, 'charte_requise']);
});

test('fil : du plus récent au plus ancien, par pages, par catégorie, par recherche et par favoris', async () => {
  for (let i = 0; i < 23; i++) await m.sql("WITH k AS (INSERT INTO communaute.contribution (genre, auteur, categorie_id, nature, etat) VALUES ('publication', $1, $2, 'astuce', 'visible') RETURNING id) INSERT INTO communaute.version (contribution_id, numero, texte, empreinte) SELECT id, 1, $3, sha256('x') FROM k", [a.id, i === 5 ? 'douleurs' : 'bien_etre', i === 5 ? 'Une BOUILLOTTE chaude, ça m’a aidée' : `Texte ${i}`]);
  const un = (await m.appel('GET', '/v1/publications', b)).corps;
  assert.equal(un.publications.length, 20);
  assert.equal(un.suite, true);
  assert.equal(un.publications[0].texte, 'Texte 22');
  const deux = (await m.appel('GET', `/v1/publications?avant=${un.publications[19].ordre}`, b)).corps;
  assert.deepEqual([deux.publications.length, deux.suite], [3, false]);
  assert.equal((await m.textes(b, '?categorie=douleurs')).length, 1);
  assert.equal((await m.textes(b, `?q=${encodeURIComponent('aidee bouillotte')}`)).length, 1);
  assert.equal((await m.textes(b, `?q=${encodeURIComponent("%' OR 1=1")}`)).length, 0);
  await m.appel('PUT', '/v1/moi/favoris', b, { favoris: ['douleurs'] });
  assert.equal((await m.textes(b, '?favoris=1')).length, 1);
});

test('identité : pseudonyme, nom choisi, « Anonyme », profil privé ; jamais d’identifiant de compte', async () => {
  await m.publier(a, { texte: 'Sous mon pseudo' });
  await m.publier(a, { texte: 'Sans mon nom', anonyme: true });
  const r = await m.app.inject({ method: 'GET', url: '/v1/publications', headers: { authorization: `Bearer ${b.secret}` } });
  assert.ok(!r.body.includes(a.id));
  const [anonyme, nomme] = r.json().publications;
  assert.deepEqual([anonyme.auteur.nom, anonyme.auteur.anonyme], [null, true]);
  assert.match(nomme.auteur.nom, /^Fleur/);
  const p = (await m.appel('GET', '/v1/moi', a)).corps.profil;
  await m.appel('PUT', '/v1/moi/profil', a, { ...p, public: false });
  assert.equal((await m.appel('GET', '/v1/publications', b)).corps.publications[1].auteur.nom, null);
});

test('pseudonyme : une seule personne à la fois, sans jouer sur les accents, les majuscules ou les espaces', async () => {
  const p = (await m.appel('GET', '/v1/moi', a)).corps.profil;
  await m.appel('PUT', '/v1/moi/profil', a, { ...p, pseudonyme: 'Étoile du Nord' });
  assert.deepEqual(erreur(await m.appel('PUT', '/v1/moi/profil', b, { ...p, pseudonyme: 'ETOILE  du-nord' })), [409, 'pseudonyme_pris']);
  assert.equal((await m.appel('PUT', '/v1/moi/profil', a, { ...p, pseudonyme: 'Etoile du nord' })).statut, 200);
});

test('filtre : numéro, lien, contact, insulte et vente refusés à l’envoi, même avec des signes invisibles', async () => {
  for (const [texte, raison] of [['Mon numéro : 699 11 22 33', 'numero'], ['Va sur www.exemple.org', 'lien'], ['Écris-moi sur Whats\u200Bapp', 'contact'], ['   \u200B ', 'vide'], ['a'.repeat(1001), 'trop_long']] as const) {
    const r = await m.appel('POST', '/v1/publications', a, { categorie: 'bien_etre', sousTheme: null, nature: 'question', titre: null, texte, anonyme: false });
    assert.deepEqual([r.statut, r.corps.raison], [422, raison], texte.slice(0, 30));
  }
  assert.equal(nettoyerTexte('  a\t b \r\n\r\n\r\n\r\n c 👩🏾‍⚕️\u0000', 100), 'a b\n\nc 👩🏾‍⚕️');
});

test('détresse : le texte est retenu, visible de son autrice seule, et passe en tête de la file', async () => {
  const mod = await m.compte('moderatrice');
  const id = await m.publier(a, { texte: 'Je n’ai plus envie de vivre' });
  assert.equal((await lire(b, id)).statut, 404);
  assert.equal((await lire(a, id)).corps.publication.etat, 'en_attente');
  const f = (await m.appel('GET', '/v1/equipe/file', mod)).corps;
  assert.deepEqual([f[0].id, f[0].attention, f[0].prioritaire], [id, 'detresse', true]);
});

test('réponses : un seul niveau, version vue gardée, identité respectée', async () => {
  const p = await m.publier(a);
  const r1 = await m.repondre(b, p);
  const r2 = await m.repondre(a, p, { repondA: r1, texte: 'Avec plaisir' });
  await m.repondre(b, p, { repondA: r2, texte: 'À bientôt', anonyme: true });
  const v = (await lire(d, p)).corps;
  assert.deepEqual(v.reponses.map((x: { repondA: string | null }) => x.repondA), [null, r1, r1]);
  assert.equal(v.reponses[2].auteur.nom, null);
  assert.equal(v.publication.aReponses, true);
  assert.deepEqual((await m.sql('SELECT DISTINCT version_vue FROM communaute.contribution WHERE fil = $1', [p])).rows, [{ version_vue: 1 }]);
  const autre = await m.publier(b);
  assert.equal((await m.appel('POST', `/v1/publications/${autre}/reponses`, a, { texte: 'x', anonyme: false, repondA: r1 })).statut, 404);
});

test('réactions : jamais un total, ni un nom ; l’autrice sait seulement lesquelles elle a reçues', async () => {
  const p = await m.publier(a);
  assert.deepEqual((await m.appel('PUT', `/v1/contributions/${p}/reactions`, b, { types: ['soutien'] })).corps, ['soutien']);
  await m.appel('PUT', `/v1/contributions/${p}/reactions`, d, { types: ['soutien', 'merci'] });
  const vueB = (await lire(b, p)).corps.publication, vueA = (await lire(a, p)).corps.publication;
  assert.deepEqual(vueB.mesReactions, ['soutien']);
  assert.ok(!('reactionsRecues' in vueB));
  assert.deepEqual(vueA.reactionsRecues, ['merci', 'soutien']);
  assert.deepEqual(erreur(await m.appel('PUT', `/v1/contributions/${p}/reactions`, a, { types: ['soutien'] })), [409, 'son_propre_texte']);
  await m.appel('PUT', `/v1/contributions/${p}/reactions`, b, { types: [] });
  assert.deepEqual((await lire(b, p)).corps.publication.mesReactions, []);
});

test('modifier : libre, sans relecture, nouvelle version, seule l’actuelle est publique', async () => {
  const p = await m.publier(a, { texte: 'Premier texte' });
  await m.appel('PUT', `/v1/contributions/${p}/reactions`, b, { types: ['merci'] });
  assert.deepEqual((await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'Deuxième texte', version: 1 })).corps, { version: 2, etat: 'visible', detresse: false });
  const r = await m.app.inject({ method: 'GET', url: `/v1/publications/${p}`, headers: { authorization: `Bearer ${b.secret}` } });
  assert.ok(!r.body.includes('Premier texte'));
  assert.deepEqual([r.json().publication.texte, r.json().publication.modifiee, r.json().publication.mesReactions], ['Deuxième texte', true, ['merci']]);
  assert.equal((await m.appel('GET', '/v1/moi/contributions', a)).corps[0].versions.length, 2);
  assert.deepEqual(erreur(await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'Trop tard', version: 1 })), [409, 'version_changee']);
  assert.equal((await m.appel('PUT', `/v1/moi/contributions/${p}`, b, { titre: null, texte: 'Pas à moi', version: 2 })).statut, 404);
  await assert.rejects(m.base.query("UPDATE communaute.version SET texte = 'x'"), code('42501'));
});

test('Q12 : le filtre s’applique aussi aux modifications ; la détresse prévient sans bloquer', async () => {
  const p = await m.publier(a, { texte: 'Texte correct' });
  const r = await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'Appelle-moi au 699 11 22 33', version: 1 });
  assert.deepEqual([r.statut, r.corps.raison], [422, 'numero']);
  assert.equal((await lire(b, p)).corps.publication.texte, 'Texte correct');
  assert.deepEqual((await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'J’ai envie de mourir', version: 1 })).corps, { version: 2, etat: 'visible', detresse: true });
  assert.equal((await m.appel('GET', '/v1/equipe/file', await m.compte('moderatrice'))).corps[0].attention, 'detresse');
});

test('supprimer : disparaît tout de suite et partout, les réponses des autres restent', async () => {
  const p = await m.publier(a, { titre: 'Mon titre', texte: 'Un secret à moi' });
  const r = await m.repondre(b, p, { texte: 'Courage à toi' });
  assert.equal((await m.appel('DELETE', `/v1/moi/contributions/${p}`, b)).statut, 404);
  assert.equal((await m.appel('DELETE', `/v1/moi/contributions/${p}`, a)).statut, 204);
  assert.deepEqual(await m.textes(d), []);
  const v = (await lire(d, p)).corps;
  assert.deepEqual([v.publication.etat, v.publication.auteur, v.publication.texte, v.publication.titre], ['supprimee', null, null, null]);
  assert.equal(v.reponses[0].texte, 'Courage à toi');
  assert.equal((await m.sql("SELECT 1 FROM communaute.version WHERE texte LIKE '%secret%'")).rowCount, 0);
  assert.equal((await m.sql('SELECT 1 FROM communaute.journal_suppression WHERE id = $1', [p])).rowCount, 1);
  // La dernière réponse partie, la place vide disparaît aussi.
  await m.appel('DELETE', `/v1/moi/contributions/${r}`, b);
  assert.equal((await lire(d, p)).statut, 404);
  assert.equal((await m.sql('SELECT 1 FROM communaute.contribution')).rowCount, 0);
});

test('reprise : une réponse qui recopie un passage supprimé ou modifié est cachée, les autres restent', async () => {
  const p = await m.publier(a, { texte: 'Je travaille à la boutique bleue près du grand marché. Voilà.' });
  const copie = await m.repondre(b, p, { texte: 'Tu dis « à la boutique bleue près du grand marché » mais pourquoi ?' });
  const libre = await m.repondre(d, p, { texte: 'Merci pour ton message' });
  await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'Je travaille en ville. Voilà.', version: 1 });
  assert.deepEqual((await lire(d, p)).corps.reponses.map((x: { id: string }) => x.id), [libre]);
  assert.equal((await m.sql('SELECT attention FROM communaute.contribution WHERE id = $1', [copie])).rows[0].attention, 'reprise');
  const v = (texte: string, jour: number) => [{ texte, le: new Date(jour) }];
  assert.equal(chercheurDeReprises('un deux trois quatre cinq', '', v('un deux trois quatre cinq', 1))(v('un deux trois quatre cinq', 2)), false);
  assert.equal(chercheurDeReprises('un deux trois quatre cinq six', '', v('un deux trois quatre cinq six', 1))(v('un deux trois quatre cinq six', 2)), true);
  assert.equal(typeof cacherReprises, 'function');
});

test('compte supprimé : ses textes partent, y compris leurs copies ; ceux des autres restent', async () => {
  const p = await m.publier(a, { texte: 'Je travaille à la boutique bleue près du grand marché.' });
  const copie = await m.repondre(b, p, { texte: 'la boutique bleue près du grand marché, je connais' });
  const seule = await m.publier(a, { texte: 'Sans réponse' });
  const q = await m.publier(b, { texte: 'Chez moi' });
  const ra = await m.repondre(a, q, { texte: 'Coucou' });
  await m.repondre(d, q, { texte: 'Coucou aussi', repondA: ra });
  assert.equal((await m.appel('DELETE', '/v1/moi', a, { confirmation: 'supprimer' })).statut, 204);
  assert.equal((await lire(d, seule)).statut, 404);
  assert.equal((await m.sql('SELECT etat FROM communaute.contribution WHERE id = $1', [copie])).rows[0].etat, 'en_attente');
  const v = (await lire(d, q)).corps;
  assert.deepEqual(v.reponses.map((x: { texte: string | null; etat: string }) => [x.etat, x.texte]), [['supprimee', null], ['visible', 'Coucou aussi']]);
  assert.equal((await m.sql("SELECT 1 FROM communaute.journal_suppression WHERE objet = 'compte' AND id = $1", [a.id])).rowCount, 1);
});

test('signaler : trois personnes différentes cachent le texte ; relu et gardé, il ne peut plus l’être', async () => {
  const p = await m.publier(a), mod = await m.compte('moderatrice');
  const s = (q: Compte) => m.appel('POST', `/v1/contributions/${p}/signaler`, q, { motif: 'inapproprie' });
  assert.deepEqual(erreur(await s(a)), [409, 'son_propre_texte']);
  await s(b); await s(b); await s(b); await s(d);
  assert.equal((await lire(b, p)).statut, 200);
  await s(await m.compte('adulte'));
  assert.equal((await lire(b, p)).statut, 404);
  assert.equal((await m.appel('POST', `/v1/equipe/contributions/${p}/decision`, mod, { version: 1, action: 'laisser', motif: null })).statut, 204);
  for (let i = 0; i < 3; i++) await s(await m.compte('adulte'));
  assert.equal((await lire(b, p)).statut, 200);
  assert.equal((await m.appel('GET', '/v1/moi/signalements', b)).corps[0].issue, 'laissee');
});

test('bloquer : la personne ne se voit plus ; un blocage anonyme ne révèle pas qui elle est', async () => {
  const anonyme = await m.publier(a, { texte: 'Anonyme', anonyme: true });
  const nomme = await m.publier(a, { texte: 'Nommé' });
  await m.appel('POST', `/v1/contributions/${anonyme}/bloquer`, b);
  assert.deepEqual(await m.textes(b), ['Nommé']);
  assert.deepEqual((await m.appel('GET', '/v1/moi/blocages', b)).corps[0].nom, null);
  await m.appel('POST', `/v1/contributions/${nomme}/bloquer`, b);
  assert.deepEqual(await m.textes(b), []);
  assert.equal((await lire(b, nomme)).statut, 404);
  assert.equal((await m.textes(d)).length, 2);
  for (const x of (await m.appel('GET', '/v1/moi/blocages', b)).corps) assert.equal((await m.appel('DELETE', `/v1/moi/blocages/${x.id}`, b)).statut, 204);
  assert.equal((await m.textes(b)).length, 2);
});

test('frein : cinq publications par jour, trente réponses par dix minutes', async () => {
  const p = await m.publier(b);
  for (let i = 0; i < 5; i++) await m.publier(a);
  assert.deepEqual(erreur(await m.appel('POST', '/v1/publications', a, { categorie: 'bien_etre', sousTheme: null, nature: 'question', titre: null, texte: 'Encore', anonyme: false })), [429, 'trop_vite']);
  for (let i = 0; i < 30; i++) await m.repondre(a, p);
  assert.deepEqual(erreur(await m.appel('POST', `/v1/publications/${p}/reponses`, a, { texte: 'Encore', anonyme: false, repondA: null })), [429, 'trop_vite']);
});

test('export : ses textes et leurs versions, rien des autres ; journal : aucun texte, ni recherche', async () => {
  const p = await m.publier(a, { texte: 'Version une' });
  await m.appel('PUT', `/v1/moi/contributions/${p}`, a, { titre: null, texte: 'Version deux', version: 1 });
  await m.repondre(b, p, { texte: 'Texte de quelqu’un d’autre' });
  await m.appel('GET', '/v1/publications?q=introuvable', a);
  const e = JSON.stringify((await m.appel('GET', '/v1/moi/export', a)).corps);
  assert.ok(e.includes('Version une') && e.includes('Version deux') && !e.includes('quelqu’un d’autre') && !e.includes(b.id));
  const j = JSON.stringify(m.journal);
  for (const x of ['Version', 'introuvable', p, a.id, a.secret]) assert.ok(!j.includes(x), x);
});

test('base : le serveur ne peut ni effacer un texte librement, ni se donner un rôle, ni lire le journal des suppressions', async () => {
  for (const q of ['DELETE FROM communaute.contribution', 'DELETE FROM communaute.version', 'DELETE FROM communaute.signalement', 'DELETE FROM communaute.decision', "INSERT INTO communaute.equipe (compte_id, role) SELECT id, 'responsable' FROM communaute.compte", "UPDATE communaute.equipe SET role = 'responsable'", 'SELECT * FROM communaute.journal_suppression', 'UPDATE communaute.contribution SET auteur = NULL', 'SELECT communaute.donner_role()'])
    await assert.rejects(m.base.query(q), (e: { code?: string }) => ['42501', '0A000'].includes(e.code ?? ''), q);
});

test('reprise : recopier le texte d’une autre puis l’effacer ne cache jamais l’original', async () => {
  const awa = await m.compte('adulte'), pirate = await m.compte('adulte'), fidele = await m.compte('adulte');
  const phrase = 'chaque dimanche je prépare une grande tisane pour toute la semaine';
  const fil = await m.publier(pirate, { texte: 'Vos habitudes du dimanche ?' });
  const original = await m.repondre(awa, fil, { texte: `Chez moi, ${phrase}.` });
  const etat = async (id: string) => (await m.sql('SELECT etat FROM communaute.contribution WHERE id = $1', [id])).rows[0].etat;
  // La publication est plus ancienne que la réponse, mais le passage y arrive après.
  assert.equal((await m.appel('PUT', `/v1/moi/contributions/${fil}`, pirate, { titre: null, texte: `Vos habitudes ? ${phrase}.`, version: 1 })).statut, 200);
  const copie = await m.repondre(fidele, fil, { texte: `Moi aussi, ${phrase} !` });
  // Même si l'autrice de l'original corrige sa réponse ensuite.
  assert.equal((await m.appel('PUT', `/v1/moi/contributions/${original}`, awa, { titre: null, texte: `Chez moi aussi, ${phrase}.`, version: 1 })).statut, 200);
  assert.equal((await m.appel('PUT', `/v1/moi/contributions/${fil}`, pirate, { titre: null, texte: 'Vos habitudes ?', version: 2 })).statut, 200);
  assert.equal(await etat(original), 'visible');
  assert.equal(await etat(copie), 'en_attente');
});
