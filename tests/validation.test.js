import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valider, vide } from '../js/metier/validation.js';

const serie = { reps: 10, charge: 40, ressenti: 'dur' };
const complete = () => ({
  ...vide(),
  historique: [
    { id: 's1', date: '2026-12-01', debut: 1, fin: 2, seance: 'push', nom: 'Push', plan: 'p1', exercices: [{ exo: 'dc-barre', nom: 'Développé', series: [serie] }] },
    { id: 'h1', date: '2026-12-02', debut: 1, fin: 2, seance: 'hyrox:ergo', nom: 'Ergo', exercices: [], hyrox: { total: 100, splits: [{ b: 0, t: 0, e: 0, texte: 'a', duree: 10, passe: false, repos: false, mesure: null }], ressenti: 'facile', ajustAvant: -1 } },
  ],
  exclus: ['dips'], records: { arrache: 60 }, haltero: { arrache: -2.5 }, hyroxAjust: { ergo: -1 }, notes: { presse: 'cran 4' },
  alertes: { presse: { date: '2026-12-01', zone: 'genou', note: '' } }, recupCat: { base: 90 }, recupExo: { presse: 60 }, recupAuto: false,
  seancesPerso: [{ id: 'p', nom: 'Haut', base: 'push', exercices: ['dips'], cibles: { dips: { series: 4, repsMin: 6, repsMax: 12, recup: 90 } } }],
  circuits: [{ id: 'c', nom: 'Stations', tours: 2, etapes: [{ type: 'course', unite: 'm', valeur: 500, charge: null }] }],
  semaineType: { 0: ['push'] }, semaines: { '2026-12-21': { '2026-12-22': [{ id: 'x', cle: 'pull', compo: [{ exo: 'face-pull', role: 'Dos', cible: null }] }] } },
  hyroxProfil: { mode: 'competition', date: '2027-04-11', niveau: 'open', format: 'duo', genre: 'femme', hyroxParSemaine: 2, reperes: { course10k: 3300 }, debutPlan: '2026-12-21' },
});

test('des données saines ressortent identiques (rien ne se perd)', () => {
  const d = complete();
  assert.deepEqual(valider(JSON.parse(JSON.stringify(d))), d);
});

test('données d\'une ancienne version : les champs manquants sont ajoutés', () => {
  const d = valider({ version: 1, historique: [] });
  assert.deepEqual(d, vide());
});

test('ce qui n\'est pas une sauvegarde est refusé', () => {
  for (const x of [null, 3, [], {}, { version: 2, historique: [] }, { version: 1, historique: 'x' }]) assert.equal(valider(x), null);
});

test('valeurs abîmées ou trafiquées : remplacées ou écartées', () => {
  const piege = '<img src=x onerror=alert(1)>';
  const d = valider({
    version: 1,
    historique: [
      { id: 'a', date: '2026-12-01', exercices: [{ exo: 'dc-barre', series: [{ reps: piege, charge: '40', ressenti: piege }] }] },
      { id: 'b', date: piege, exercices: [] }, null, { date: '2026-12-01' },
      { id: 'c', date: '2026-12-03' },
      { id: 'd', date: '2026-12-04', hyrox: { total: piege, ressenti: piege, splits: 'x' } },
    ],
    recupCat: { base: piege }, semaines: { [piege]: {} }, semaineType: { 9: ['push'] }, enCours: { exercices: [] }, enCoursHyrox: { blocs: [], b: 0, e: 0 },
  });
  assert.deepEqual(d.historique.map((s) => s.id), ['a', 'c', 'd']);
  assert.deepEqual(d.historique[0].exercices[0].series, [{ reps: 0, charge: 40, ressenti: null }]);
  assert.deepEqual(d.historique[1].exercices, []);
  assert.deepEqual(d.historique[2].hyrox, { total: 0, splits: [], ressenti: null });
  assert.deepEqual([d.recupCat, d.semaines, d.semaineType, d.enCours, d.enCoursHyrox], [{}, {}, {}, null, null]);
  assert.ok(!JSON.stringify(d).includes('onerror'));
});

test('séance en cours : gardée, même avec un exercice inconnu ; récup incohérente retirée', () => {
  const ex = { exo: 'exercice-supprime', cible: { series: 3, repsMin: 8, repsMax: 10 }, reps: 8, series: [serie], charge: 40, conseillee: 40, raison: '' };
  const d = valider({ version: 1, historique: [], enCours: { seance: 'push', nom: 'Push', debut: 5, index: 7, exercices: [ex], recup: { exoIndex: 3, serieIndex: 0, fin: 1, duree: 60 } } });
  assert.equal(d.enCours.index, 0);
  assert.equal(d.enCours.recup, null);
  assert.equal(d.enCours.exercices[0].series.length, 1);
});
