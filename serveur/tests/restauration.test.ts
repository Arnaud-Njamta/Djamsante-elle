// Une sauvegarde ancienne contient des textes supprimés depuis. Après restauration, ils doivent disparaître de nouveau.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { lireJournal, rejouer } from '../src/commun/restauration.ts';
import { Monde } from './monde.ts';
import { admin, executer, nomDeBase, vers } from './outils.ts';

const m = new Monde();
const copie = nomDeBase();
before(() => m.ouvrir());
after(async () => { await m.fermer(); await executer(admin, `DROP DATABASE IF EXISTS ${copie} WITH (FORCE)`); });

test('restauration : ce qui avait été supprimé après la sauvegarde l’est de nouveau', async () => {
  const awa = await m.compte('adulte'), fatou = await m.compte('adulte', { pseudonyme: 'Partie' });
  const garde = await m.publier(awa, { texte: 'Ce texte reste.' });
  const efface = await m.publier(awa, { texte: 'Ce texte sera supprimé.' });
  const reponse = await m.repondre(fatou, garde, { texte: 'Réponse de la personne partie.' });
  const corrige = await m.publier(awa, { texte: 'Mon vrai prénom est ici.' });
  const autre = await m.repondre(awa, garde, { texte: 'Je continue.', repondA: reponse });
  await m.base.end();
  await m.app.close();
  await executer(admin, `CREATE DATABASE ${copie} TEMPLATE ${m.nom}`); // la sauvegarde
  await m.rouvrir();

  assert.equal((await m.appel('DELETE', `/v1/moi/contributions/${efface}`, awa)).statut, 204);
  assert.equal((await m.appel('PUT', `/v1/moi/contributions/${corrige}`, awa, { titre: null, texte: 'Sans prénom.', version: 1 })).statut, 200);
  assert.equal((await m.appel('DELETE', '/v1/moi', fatou, { confirmation: 'supprimer' })).statut, 204);
  const journal = await lireJournal(vers(m.nom));
  assert.equal(/Ce texte|Partie/.test(JSON.stringify(journal)), false);

  const sql = (q: string) => executer(vers(copie), q);
  assert.equal((await sql('SELECT count(*)::int AS n FROM communaute.compte')).rows[0].n, 2);
  assert.deepEqual(await rejouer(vers(copie), journal), { comptes: 1, textes: 2, aRelire: 1 });
  assert.deepEqual((await sql('SELECT id FROM communaute.compte')).rows, [{ id: awa.id }]);
  assert.deepEqual((await sql('SELECT texte FROM communaute.version ORDER BY texte')).rows.map((r) => r.texte), ['Ce texte reste.', 'Je continue.', 'Mon vrai prénom est ici.']);
  assert.equal((await sql(`SELECT etat FROM communaute.contribution WHERE id = '${corrige}'`)).rows[0].etat, 'en_attente');
  assert.equal((await sql(`SELECT etat FROM communaute.contribution WHERE id = '${autre}'`)).rows[0].etat, 'visible');
  assert.deepEqual(await rejouer(vers(copie), journal), { comptes: 0, textes: 0, aRelire: 0 }); // sans effet la seconde fois
  assert.equal((await lireJournal(vers(copie))).length, journal.length);
});

test('restauration : un journal abîmé est refusé en entier', async () => {
  await assert.rejects(rejouer(vers(m.nom), [{ objet: 'compte', id: 'x' }] as never), /journal/);
});
