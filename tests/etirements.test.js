import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ETIREMENTS, dureeTexte, etirementsPour, minutes } from '../js/metier/etirements.js';
import { GROUPES } from '../js/metier/donnees.js';
import { dessinExiste } from '../js/illustrations.js';

test('chaque étirement a un schéma, un conseil et un temps', () => {
  for (const [id, x] of Object.entries(ETIREMENTS)) {
    assert.ok(dessinExiste(x.dessin), `${id} : schéma ${x.dessin} introuvable`);
    assert.ok(x.nom && x.conseil.length > 20, id);
    assert.ok(x.duree >= 15 && x.duree <= 60, id);
  }
});

test('Push, Pull, Jambes : les étirements correspondent aux muscles travaillés', () => {
  assert.deepEqual(etirementsPour(['Pecs', 'Pecs', 'Épaules', 'Triceps']), ['pecs-poteau', 'epaule-croise', 'triceps-tete', 'poitrine-dos']);
  const pull = etirementsPour(['Dos', 'Dos', 'Biceps']);
  assert.deepEqual(pull.slice(0, 2), ['dorsaux-appui', 'biceps-mur']);
  assert.ok(pull.includes('enfant'));
  const jambes = etirementsPour(['Quadriceps et fessiers', 'Ischios et fessiers', 'Mollets et tibias']);
  assert.deepEqual(jambes.slice(0, 3), ['quadri-debout', 'ischios-banc', 'mollets-mur']);
});

test('jamais de doublon, 5 au plus, rien si aucun exercice', () => {
  const tous = etirementsPour(GROUPES);
  assert.equal(new Set(tous).size, tous.length);
  assert.equal(tous.length, 5);
  assert.deepEqual(etirementsPour([]), []);
  assert.deepEqual(etirementsPour([undefined, 'Inconnu']), []);
});

test('chaque groupe d\'exercices a au moins un étirement', () => {
  for (const g of GROUPES) assert.ok(etirementsPour([g]).length, g);
});

test('temps conseillé et durée totale lisibles', () => {
  assert.equal(dureeTexte('pecs-poteau'), '30 s · chaque côté');
  assert.equal(dureeTexte('poitrine-dos'), '30 s');
  // 3 × (30 s × 2 côtés + 10 s) + (30 s + 10 s) = 250 s → environ 4 min
  assert.equal(minutes(['pecs-poteau', 'epaule-croise', 'triceps-tete', 'poitrine-dos']), 4);
  assert.equal(minutes(['poitrine-dos']), 1);
});
