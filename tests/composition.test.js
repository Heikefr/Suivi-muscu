import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d, ui } from '../js/etat.js';
import { composer, prochaineSeance } from '../js/moteur/composition.js';
import { cibleFinale, exo } from '../js/metier/donnees.js';

const serie = { reps: 10, charge: 40, ressenti: null };
const fois = (date, seance, ids) => ({ id: date, date, debut: 1, seance, exercices: ids.map((id) => ({ exo: id, nom: id, series: [serie] })) });
const ids = () => ui.compo.cases.map((c) => c.exo);

test('« Comme la dernière fois » : exactement les mêmes exercices, ajouts à la main compris', () => {
  d.historique = [fois('2026-12-01', 'push', ['dc-halteres', 'pec-deck']), fois('2026-12-08', 'push', ['dc-barre', 'pompes', 'triceps-poulie']), fois('2026-12-10', 'pull', ['shrugs'])];
  composer('push', 'derniere');
  assert.deepEqual(ids(), ['dc-barre', 'pompes', 'triceps-poulie']);
  assert.equal(ui.compo.jamaisFaite, false);
});

test('« Comme la dernière fois » : un exercice bloqué depuis est remplacé, une séance jamais faite est suggérée', () => {
  d.exclus = ['dc-barre', 'pompes'];
  composer('push', 'derniere');
  assert.deepEqual(ids(), ['dc-halteres', 'triceps-poulie']);
  d.exclus = [];
  composer('jambes', 'derniere');
  assert.equal(ui.compo.jamaisFaite, true);
  assert.equal(ids().length, 6);
});

test('séance conseillée : Push, Pull, Jambes, à partir de la dernière faite', () => {
  assert.deepEqual([0, 1, 2].map((n) => prochaineSeance(n)), ['jambes', 'push', 'pull']);
  d.historique = [];
  assert.deepEqual([0, 1].map((n) => prochaineSeance(n)), ['push', 'pull']);
});

test('gainage : chaque exercice garde l\'objectif de sa fiche', () => {
  composer('jambes');
  const c = ui.compo.cases.find((x) => x.role === 'Gainage');
  const objectif = (id) => { const x = cibleFinale(exo(id), c.cible); return [x.repsMin, x.repsMax]; };
  assert.deepEqual(['planche', 'releve-jambes', 'crunch-poulie'].map(objectif), [[30, 60], [8, 15], [12, 15]]);
  // Même avec un ancien objectif enregistré par la 0.11 (30 à 60).
  assert.equal(cibleFinale(exo('releve-jambes'), { series: 3, repsMin: 30, repsMax: 60 }).repsMax, 15);
});
