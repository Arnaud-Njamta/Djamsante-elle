// Table des droits (lots 2A et 3C), recopiée du plan : la moindre différence fait échouer ce test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS, droits, peut, type Action, type Membre, type Sujet } from '../src/droits/droits.ts';

const membre = (m: Partial<Membre> = {}): Sujet => ({ genre: 'membre', code: 'actif', statut: 'actif', espace: 'adulte', ...m });
const COLONNES: Sujet[] = [membre({ espace: null }), membre(), membre({ espace: 'ado' }), membre({ statut: 'suspendu' })];
const SA = 'acces_non_accorde', EF = 'espace_ferme', CS = 'compte_suspendu', RE = 'reserve_a_l_equipe';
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
  // Lot 3C
  gerer_contenus:    [true, true, true, true],
  lire_echanges:     [SA, true, EF, CS],
  publier:           [SA, true, EF, CS],
  signaler:          [SA, true, EF, CS],
  moderer:           [RE, RE, RE, RE],
  suspendre:         [RE, RE, RE, RE],
  gerer_salons:      [RE, RE, RE, RE],
};

test('droits : la table du plan, case par case', () => {
  assert.deepEqual(Object.keys(PLAN).sort(), [...ACTIONS].sort());
  for (const a of ACTIONS) COLONNES.forEach((s, i) => assert.equal(peut(s, a), PLAN[a]?.[i], `${a}, colonne ${i}`));
});

test('droits : sans code confirmé, on gère son compte mais on ne participe pas', () => {
  const s = membre({ code: 'code_a_confirmer' });
  for (const a of ACTIONS) assert.equal(peut(s, a), PLAN[a]?.every((x) => x === true) ? true : 'code_a_confirmer', a);
});

test('droits : l’équipe gère son propre compte et modère, sans jamais participer comme membre', () => {
  const PERSO = ['voir_compte', 'supprimer_compte', 'gerer_telephones', 'exporter', 'retirer_profil', 'gerer_contenus'];
  const MODERATRICE = [...PERSO, 'lire_categories', 'lire_echanges', 'publier', 'moderer'];
  const permises = (role: 'moderatrice' | 'responsable' | 'technique', code: 'actif' | 'code_a_confirmer' = 'actif') => ACTIONS.filter((a) => peut({ genre: 'equipe', code, role: role as 'moderatrice' }, a) === true).sort();
  assert.deepEqual(permises('moderatrice'), [...MODERATRICE].sort());
  assert.deepEqual(permises('responsable'), [...MODERATRICE, 'suspendre', 'gerer_salons'].sort());
  assert.deepEqual(permises('technique'), [...PERSO].sort());
  assert.deepEqual(permises('responsable', 'code_a_confirmer'), [...PERSO].sort());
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
