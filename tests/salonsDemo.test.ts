// Salons de démonstration : mêmes règles visibles que le serveur, sans réseau ni personne en face.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ErreurCompte } from '../src/community/compteTelephone.ts';
import { basculer } from '../src/community/echanges.ts';
import { creerSalonsDemo } from '../src/community/salonsDemo.ts';

const creer = () => creerSalonsDemo(() => ({ nom: 'Lune', avatar: '🌙', couleur: '#5034A3' }));
const refus = (motif: string, raison?: string) => (e: unknown) => e instanceof ErreurCompte && e.motif === motif && e.raison === raison;
const lire = async (d: ReturnType<typeof creer>, id: string) => {
  const v = await d.salon(id);
  assert.ok(!v.inchange);
  return v;
};

test('démonstration : toute personne inventée est marquée « exemple »', async () => {
  const d = creer();
  for (const s of (await d.salons()).salons) {
    await d.entrer(s.id);
    for (const m of (await lire(d, s.id)).messages) assert.ok(m.auteur?.role === 'equipe' || m.auteur?.nom?.endsWith('(exemple)'));
  }
});

test('démonstration : entrer, écrire, citer, modifier, supprimer, sortir', async () => {
  const d = creer(), id = 'demo-soir';
  await assert.rejects(d.ecrire(id, 'Bonsoir', null), refus('pas_membre'));
  assert.equal((await lire(d, 'demo-confiance')).messages.length, 0);
  await d.entrer(id);
  const un = await d.ecrire(id, ' Bonsoir ', null);
  const deux = await d.ecrire(id, 'Je me réponds', un.id);
  await d.modifier(un.id, null, 'Bonsoir à toutes', 1);
  let v = await lire(d, id);
  assert.deepEqual([v.messages.at(-2)?.texte, v.messages.at(-2)?.modifiee, v.messages.at(-1)?.cite?.extrait], ['Bonsoir à toutes', true, 'Bonsoir à toutes']);
  assert.deepEqual(await d.salon(id, { revision: v.revision }), { inchange: true, revision: v.revision });
  await assert.rejects(d.modifier(un.id, null, 'x', 1), refus('version_changee'));
  await d.supprimer(un.id);
  v = await lire(d, id);
  assert.equal(v.messages.at(-1)?.cite, null);
  await d.supprimer(deux.id);
  await d.sortir(id);
  assert.equal((await lire(d, id)).salon.ecriture, 'pas_membre');
});

test('démonstration : même filtre et même retenue qu’avec le serveur', async () => {
  const d = creer(), id = 'demo-soir';
  await d.entrer(id);
  await assert.rejects(d.ecrire(id, 'Mon numéro 699 11 22 33', null), refus('texte_refuse', 'numero'));
  await assert.rejects(d.ecrire(id, '  ', null), refus('texte_refuse', 'vide'));
  assert.deepEqual((await d.ecrire(id, 'J’ai envie de mourir', null)).etat, 'en_attente');
  const autre = (await lire(d, id)).messages[1]!;
  await d.bloquer(autre.id);
  assert.ok(!(await lire(d, id)).messages.some((m) => m.auteur?.nom === autre.auteur?.nom));
});

test('réactions : cocher puis décocher', () => {
  assert.deepEqual(basculer(['merci'], 'soutien'), ['merci', 'soutien']);
  assert.deepEqual(basculer(['merci', 'soutien'], 'merci'), ['soutien']);
});
