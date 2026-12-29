// Parcours complets : la partie téléphone de l'application parle au vrai serveur et à un vrai PostgreSQL.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { CompteTelephone, ErreurCompte, type Envoyer } from '../../src/community/compteTelephone.ts';
import { Echanges } from '../../src/community/echanges.ts';
import { ouvrirBase } from '../src/commun/base.ts';
import { Limites } from '../src/commun/limites.ts';
import { DOSSIER_SQL, migrer } from '../src/commun/migrations.ts';
import { brancherComptes } from '../src/comptes/adresses.ts';
import { creerInvitation } from '../src/comptes/invitations.ts';
import { creerServeur } from '../src/http/serveur.ts';
import { admin, executer, MOT, nomDeBase, vers } from './outils.ts';

const nom = nomDeBase();
let base: pg.Pool;
let app: FastifyInstance;
let envois: string[];
before(async () => {
  await executer(admin, `CREATE DATABASE ${nom}`);
  await migrer(vers(nom), MOT, DOSSIER_SQL);
  base = ouvrirBase(vers(nom, 'djam_serveur'));
});
after(async () => { await base?.end(); await executer(admin, `DROP DATABASE ${nom} WITH (FORCE)`); });
beforeEach(() => {
  envois = [];
  app = creerServeur({ baseRepond: async () => {}, journal: () => {} });
  brancherComptes(app, base, new Limites());
});

const alea = (n: number) => new Uint8Array(randomBytes(n));
const envoyer: Envoyer = async ({ methode, chemin, corps, secret }) => {
  envois.push(JSON.stringify({ chemin, corps, secret }));
  const r = await app.inject({ method: methode, url: chemin, ...(corps ? { payload: corps } : {}), headers: secret ? { authorization: `Bearer ${secret}` } : {} });
  return { statut: r.statusCode, corps: r.body ? r.json() : null, attendre: Number(r.headers['retry-after'] ?? 0) };
};
function telephone(reseau: Envoyer = envoyer) {
  const coffre = new Map<string, string>();
  const t = new CompteTelephone({
    coffre: { get: async (k) => coffre.get(k) ?? null, set: async (k, v) => void coffre.set(k, v), delete: async (k) => void coffre.delete(k) },
    alea, envoyer: reseau, appareil: 'telephone',
  });
  return { t, coffre };
}
const groupes = (p: { code: string; groupes: readonly [number, number] }) => p.groupes.map((g) => p.code.split('-')[g] ?? '');
const motif = (m: string) => (e: unknown) => e instanceof ErreurCompte && e.motif === m;
async function membre() {
  const x = telephone();
  const p = await x.t.creer(await creerInvitation(vers(nom)));
  assert.equal(await x.t.confirmerCode(groupes(p), true), 'actif');
  return { ...x, code: p.code };
}

test('parcours : créer, confirmer, perdre le téléphone, récupérer, renouveler', async () => {
  const ancien = await membre();
  const neuf = telephone();
  const p = await neuf.t.recuperer(ancien.code.toLowerCase());
  assert.notEqual(p.code, ancien.code);
  assert.equal((await neuf.t.moi()).etat, 'code_a_confirmer');
  await assert.rejects(ancien.t.moi(), motif('connexion_requise'));
  assert.equal(await neuf.t.confirmerCode(groupes(p), true), 'actif');
  await assert.rejects(telephone().t.recuperer(ancien.code), motif('refus'));
  assert.ok(await telephone().t.recuperer(p.code));
});

test('parcours : ajouter un téléphone depuis l’ancien', async () => {
  const ancien = await membre(), neuf = telephone();
  const offre = await ancien.t.proposerTelephone();
  const chiffres = await neuf.t.rejoindre(offre.code);
  assert.equal(await neuf.t.ajoutAccepte(), false);
  const vue = await ancien.t.voirAjout(offre.id);
  assert.deepEqual(vue, { etat: 'demande', controle: chiffres, appareil: 'telephone' });
  await ancien.t.accepterAjout(offre.id, chiffres);
  assert.equal(await neuf.t.ajoutAccepte(), true);
  assert.equal((await neuf.t.telephones()).length, 2);
  await neuf.t.fermerAutres();
  await assert.rejects(ancien.t.moi(), motif('connexion_requise'));
});

test('parcours : ni les conséquences ignorées, ni un code mal recopié n’activent le compte', async () => {
  const x = telephone();
  const p = await x.t.creer(await creerInvitation(vers(nom)));
  await assert.rejects(x.t.confirmerCode(groupes(p), false), motif('consequences_non_acceptees'));
  await assert.rejects(x.t.confirmerCode(['AAAAA', 'BBBBB'], true), motif('groupes_faux'));
  assert.equal((await x.t.moi()).etat, 'code_a_confirmer');
  assert.equal(await x.t.confirmerCode(groupes(p), true), 'actif');
});

test('parcours : le code ne quitte jamais le téléphone et n’y est jamais enregistré', async () => {
  const x = await membre();
  const p = await x.t.renouveler();
  await x.t.confirmerCode(groupes(p), true);
  await telephone().t.recuperer(p.code);
  const tout = (envois.join() + JSON.stringify([...x.coffre])).toUpperCase();
  for (const c of [x.code, p.code]) for (const forme of [c, c.replaceAll('-', '')]) assert.equal(tout.includes(forme), false);
  for (const g of p.code.split('-')) assert.equal(JSON.stringify([...x.coffre]).toUpperCase().includes(`"${g}"`), false);
});

test('parcours : réponse perdue pendant la création, puis application relancée : un seul compte', async () => {
  const invitation = await creerInvitation(vers(nom));
  const n = async () => (await executer(vers(nom), 'SELECT count(*)::int AS n FROM communaute.compte')).rows[0].n;
  const avant = await n();
  let couper = true;
  const x = telephone(async (d) => { const r = await envoyer(d); if (couper) throw new Error('coupure'); return r; });
  await assert.rejects(x.t.creer(invitation), motif('hors_ligne'));
  couper = false;
  const p = await x.t.creer(invitation);
  assert.equal(await x.t.confirmerCode(groupes(p), true), 'actif');
  assert.equal(await n(), avant + 1);
});

test('parcours : réponse perdue pendant la récupération, le même code termine le travail', async () => {
  const a = await membre();
  let couper = true;
  const x = telephone(async (d) => { const r = await envoyer(d); if (couper) throw new Error('coupure'); return r; });
  await assert.rejects(x.t.recuperer(a.code), motif('hors_ligne'));
  couper = false;
  const p = await x.t.recuperer(a.code);
  assert.equal(await x.t.confirmerCode(groupes(p), true), 'actif');
  assert.equal((await x.t.telephones()).length, 1);
});

test('parcours : tout est perdu, rien n’ouvre le compte', async () => {
  await membre();
  const x = telephone();
  await assert.rejects(x.t.moi(), motif('aucune_connexion'));
  await assert.rejects(x.t.recuperer('je suis sa sœur, ouvrez'), motif('code_mal_saisi'));
});

test('parcours : trop d’essais, l’attente est transmise à l’écran', async () => {
  const x = telephone();
  for (let i = 0; i < 5; i++) await assert.rejects(x.t.creer('A'.repeat(20)), motif('refus'));
  await assert.rejects(x.t.creer('A'.repeat(20)), (e) => e instanceof ErreurCompte && e.motif === 'trop_essais' && e.attendre === 60);
});

test('parcours : profil, favoris, export, puis suppression du compte en ligne et du secret', async () => {
  const x = telephone();
  await x.t.confirmerCode(groupes(await x.t.creer(await creerInvitation(vers(nom), 'adulte'))), true);
  assert.equal((await x.t.moi()).droits.modifier_profil, true);
  const p = { public: true, pseudonyme: 'Lune', nomAffiche: null, avatar: '🌸', couleur: '#5034A3', bio: null };
  assert.deepEqual(await x.t.changerProfil({ ...p, annee_naissance: 2001, prenom: 'secret-sante' } as never), p);
  assert.equal(envois.some((e) => /annee_naissance|secret-sante/.test(e)), false);
  await assert.rejects(x.t.changerProfil({ ...p, bio: 'appelle le 677123456789' }), (e) => e instanceof ErreurCompte && e.motif === 'texte_refuse' && e.champ === 'bio' && e.raison === 'numero');
  assert.equal((await x.t.categories()).length, 7);
  assert.deepEqual(await x.t.choisirFavoris(['douleurs']), ['douleurs']);
  assert.deepEqual(await x.t.favoris(), ['douleurs']);
  assert.equal((await x.t.exporter()).profil?.pseudonyme, 'Lune');
  await x.t.supprimerCompte();
  assert.equal(x.coffre.size, 0);
});

test('parcours : hors ligne, la suppression échoue franchement et garde la connexion', async () => {
  let couper = false;
  const x = telephone(async (d) => { if (couper) throw new Error('coupure'); return envoyer(d); });
  await x.t.creer(await creerInvitation(vers(nom)));
  couper = true;
  await assert.rejects(x.t.supprimerCompte(), motif('hors_ligne'));
  assert.equal(x.coffre.size, 1);
});

test('parcours : réponse perdue pendant la suppression, recommencer termine sur le téléphone', async () => {
  let couper = false;
  const x = telephone(async (d) => { const r = await envoyer(d); if (couper) throw new Error('coupure'); return r; });
  await x.t.creer(await creerInvitation(vers(nom)));
  couper = true;
  await assert.rejects(x.t.supprimerCompte(), motif('hors_ligne'));
  couper = false;
  // Compte déjà supprimé, ou téléphone déjà fermé : l'écran doit pouvoir le dire sans mentir.
  await assert.rejects(x.t.supprimerCompte(), motif('connexion_requise'));
  await x.t.oublier();
  assert.equal(x.coffre.size, 0);
});

async function personne(acces: 'adulte' | 'moderatrice' | 'responsable', pseudonyme?: string) {
  const { t } = telephone();
  await t.confirmerCode(groupes(await t.creer(await creerInvitation(vers(nom), acces))), true);
  const e = new Echanges((methode, chemin, corps) => t.connecte(methode, chemin, corps));
  if (pseudonyme) {
    await t.changerProfil({ public: true, pseudonyme, nomAffiche: null, avatar: '🌸', couleur: '#5034A3', bio: null });
    await e.accepterCharte();
  }
  return { t, e };
}

test('parcours : deux femmes écrivent, répondent, modifient et suppriment dans le fil', async () => {
  const awa = await personne('adulte', 'Awa du fil'), fatou = await personne('adulte', 'Fatou du fil');
  const publie = await awa.e.publier({ categorie: 'douleurs', sousTheme: null, nature: 'question', titre: 'Au travail', texte: 'Comment faites-vous les jours difficiles ?', anonyme: true });
  const vue = (await fatou.e.fil({ q: 'jours difficiles' })).publications[0]!;
  assert.deepEqual([vue.id, vue.auteur?.nom, vue.auteur?.anonyme, vue.mienne], [publie.id, null, true, false]);
  await fatou.e.repondre(publie.id, 'Une bouillotte et une collègue prévenue.', false, null);
  assert.deepEqual(await fatou.e.reagir(publie.id, ['soutien']), ['soutien']);
  assert.deepEqual((await awa.e.publication(publie.id)).publication.reactionsRecues, ['soutien']);
  await awa.e.modifier(publie.id, 'Au travail', 'Comment faites-vous au bureau ?', vue.version);
  assert.equal((await fatou.e.publication(publie.id)).publication.modifiee, true);
  await assert.rejects(awa.e.modifier(publie.id, null, 'Encore', vue.version), motif('version_changee'));
  await awa.e.supprimer(publie.id);
  const apres = await fatou.e.publication(publie.id);
  assert.deepEqual([apres.publication.etat, apres.publication.texte, apres.reponses.length], ['supprimee', null, 1]);
});

test('parcours : le salon s’ouvre avec une modératrice, un message signalé est retiré puis jugé par une autre', async () => {
  const awa = await personne('adulte', 'Awa du salon'), fatou = await personne('adulte', 'Fatou du salon');
  const m = await personne('moderatrice'), r = await personne('responsable');
  const { id } = await r.e.creerSalon({ categorie: 'bien_etre', titreFr: 'Le soir', titreEn: 'Evening', descriptionFr: 'Pour souffler.', descriptionEn: 'To unwind.', visibilite: 'description', entree: 'libre', ouvert: true });
  await awa.e.entrer(id);
  await fatou.e.entrer(id);
  await assert.rejects(awa.e.ecrire(id, 'Bonsoir', null), motif('salon_lecture_seule'));
  await m.e.prevoir(new Date(), new Date(Date.now() + 3_600_000));
  const message = await awa.e.ecrire(id, 'Bonsoir à toutes', null);
  const lu = await fatou.e.salon(id);
  assert.ok(!lu.inchange && lu.messages.at(-1)?.texte === 'Bonsoir à toutes');
  assert.equal((await fatou.e.salon(id, { revision: lu.revision })).inchange, true);
  await fatou.e.signaler(message.id, 'autre');
  const [aRelire] = await m.e.aRelire();
  assert.equal(aRelire?.id, message.id);
  await m.e.decider(message.id, aRelire!.version, 'retirer', 'autre');
  await awa.e.recourir(message.id, 'Je disais seulement bonsoir.');
  const [second] = await r.e.recours();
  await assert.rejects(m.e.juger(second!.id, second!.version, 'maintenir'), motif('recours_independant'));
  await r.e.juger(second!.id, second!.version, 'retablir');
  assert.equal((await awa.e.miens())[0]?.etat, 'visible');
  await assert.rejects(awa.e.aRelire(), motif('reserve_a_l_equipe'));
});
