// Table des droits du lot 2A, recopiée du plan : la moindre différence fait échouer ce test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS, droits, peut, type Action, type Membre, type Sujet } from '../src/droits/droits.ts';

const membre = (m: Partial<Membre> = {}): Sujet => ({ genre: 'membre', code: 'actif', statut: 'actif', espace: 'adulte', ...m });
const COLONNES: Sujet[] = [membre({ espace: null }), membre(), membre({ espace: 'ado' }), membre({ statut: 'suspendu' })];
const SA = 'acces_non_accorde', EF = 'espace_ferme', CS = 'compte_suspendu';
const PLAN: Record<Action, (true | string)[]> = {
  //                 sans accès  adulte  13-17  suspendu
  voir_compte:       [true, true, true, true],
  supprimer_compte:  [true, true, true, true],
  gerer_telephones:  [true, true, true, true],
  exporter:          [true, true, true, true],
  retirer_profil:    [true, true, true, true],
  modifier_profil:   [SA, true, true, CS],
  afficher_nom:      [SA, true, 'nom_interdit', CS],
  lire_categories:   [SA, true, EF, CS],
  choisir_favoris:   [SA, true, EF, CS],
};

test('droits : la table du plan, case par case', () => {
  assert.deepEqual(Object.keys(PLAN).sort(), [...ACTIONS].sort());
  for (const a of ACTIONS) COLONNES.forEach((s, i) => assert.equal(peut(s, a), PLAN[a]?.[i], `${a}, colonne ${i}`));
});

test('droits : sans code confirmé, on gère son compte mais on ne participe pas', () => {
  const s = membre({ code: 'code_a_confirmer' });
  for (const a of ACTIONS) assert.equal(peut(s, a), PLAN[a]?.every((x) => x === true) ? true : 'code_a_confirmer', a);
});

test('droits : aucun rôle de l’équipe n’agit sur le compte d’une personne', () => {
  for (const role of ['moderatrice', 'responsable', 'technique'] as const) for (const a of ACTIONS) assert.equal(peut({ genre: 'equipe', role }, a), 'reserve_au_membre');
});

test('droits : valeur inconnue, refus', () => {
  assert.notEqual(peut(membre(), 'tout_faire' as Action), true);
  assert.notEqual(peut(membre({ espace: 'autre' as never }), 'lire_categories'), true);
  assert.notEqual(peut(membre({ statut: 'autre' as never }), 'modifier_profil'), true);
  assert.notEqual(peut(membre({ code: 'autre' as never }), 'modifier_profil'), true);
  assert.notEqual(peut({ genre: 'autre' } as never, 'voir_compte'), true);
});

test('droits : la liste envoyée au téléphone est la même décision', () => {
  const s = membre({ espace: 'ado' });
  assert.deepEqual(droits(s), Object.fromEntries(ACTIONS.map((a) => [a, peut(s, a)])));
});
