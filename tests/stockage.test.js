import { test } from 'node:test';
import assert from 'node:assert/strict';
import { charger, sauver } from '../js/metier/stockage.js';

/** localStorage de remplacement (absent de Node). */
function telephone(contenu) {
  const m = new Map(contenu ? [['suivi-muscu', contenu]] : []);
  globalThis.localStorage = {
    getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), key: (i) => [...m.keys()][i], get length() { return m.size; },
  };
  return m;
}

test('téléphone neuf, puis relecture de ce qui est enregistré', () => {
  telephone();
  const { donnees, illisible } = charger();
  assert.equal(illisible, false);
  donnees.notes.presse = 'cran 4';
  assert.ok(sauver(donnees));
  assert.equal(charger().donnees.notes.presse, 'cran 4');
});

test('données coupées : une copie est mise de côté, une seule fois', () => {
  const brut = '{"version":1,"historique":[{"id":"s1","da';
  const m = telephone(brut);
  assert.equal(charger().illisible, true);
  charger();
  const copies = [...m.entries()].filter(([k]) => k.includes('illisible'));
  assert.equal(copies.length, 1);
  assert.equal(copies[0][1], brut);
});

test('une séance inutilisable : le reste est lu, et une copie complète est gardée', () => {
  const m = telephone(JSON.stringify({ version: 1, historique: [{ id: 'a', date: '2026-12-01', exercices: [] }, { id: 'b' }] }));
  const { donnees, illisible } = charger();
  assert.deepEqual([donnees.historique.length, illisible, m.size], [1, true, 2]);
});
