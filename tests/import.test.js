import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completer, fusionner, importerCsv, lireCsv, restaurer, telephoneUtilise } from '../js/metier/import.js';
import { valider, vide } from '../js/metier/validation.js';

// Exemple inventé, au format de l'export CSV Google Sheets (virgules décimales entre guillemets).
const CSV = `Date,Type Séance,Exercice,Séries,Reps / série,Charge (kg),Volume Total (kg),RPE,Notes
03/01/2026,Push (Pecs/Tri),Développé Couché Haltères,3,8,20,"480,0",8,Exemple
03/01/2026,Push (Pecs/Tri),Pec Fly / Pec Deck,3,8,25,"600,0","8,5",
05/01/2026,Leg Day,Mollets Assis (Hammer),3,15,20,900,7,
05/01/2026,Leg Day,Tibialis raises,3,15,0,0,7,
05/01/2026,Leg Day,Exercice maison,2,12,10,240,8,
`;

test('lecture CSV avec guillemets', () => {
  const l = lireCsv('a,"b,c",d\n1,2,3');
  assert.deepEqual(l[0], ['a', 'b,c', 'd']);
});

test('import du suivi Google Sheet', () => {
  const { seances, inconnus } = importerCsv(CSV);
  assert.equal(seances.length, 2);
  assert.equal(seances[0].date, '2026-01-03');
  assert.equal(seances[0].seance, 'push');
  assert.equal(seances[1].seance, 'jambes');
  const dc = seances[0].exercices[0];
  assert.equal(dc.exo, 'dc-halteres');
  assert.equal(dc.series.length, 3);
  assert.deepEqual(dc.series[0], { reps: 8, charge: 20, ressenti: 'correct' });
  assert.equal(seances[0].exercices[1].exo, 'pec-deck');
  assert.equal(seances[0].exercices[1].series[0].ressenti, 'dur');
  assert.equal(seances[1].exercices[0].exo, 'mollets-assis');
  assert.equal(seances[1].exercices[1].exo, 'tibialis');
  assert.deepEqual(inconnus, ['Exercice maison']);
});

test('réimporter ne crée pas de doublon', () => {
  const { seances } = importerCsv(CSV);
  const a = fusionner([], seances);
  const b = fusionner(a.historique, seances);
  assert.equal(b.historique.length, 2);
  assert.equal(b.ajoutees, 0);
});

// ---------- Sauvegardes de l'appli ----------

const plein = () => valider({
  version: 1, historique: [{ id: 'a', date: '2026-12-01', nom: 'fichier', exercices: [] }, { id: 'b', date: '2026-12-02', exercices: [] }],
  exclus: ['dips'], records: { arrache: 60, 'epaule-jete': 70 }, haltero: { arrache: 5, 'epaule-jete': 2.5 }, recordsEstimes: { 'epaule-jete': true },
  hyroxProfil: { mode: 'libre', genre: 'femme' }, hyroxAjust: { ergo: 1 }, notes: { presse: 'cran 4', dips: 'large' }, alertes: { presse: { date: '2026-12-01', zone: 'genou', note: '' } },
  recupCat: { base: 90 }, recupExo: { presse: 60 }, recupAuto: false, sauvegarde: { derniere: '2026-11-01', rappel: 30 },
  seancesPerso: [{ id: 'p', nom: 'Haut', exercices: ['dips'] }], circuits: [{ id: 'c', nom: 'x', tours: 2, etapes: [] }],
  semaineType: { 0: ['push'] }, semaines: { '2026-12-21': {} },
});

test('tout restaurer : aucun champ oublié', () => {
  const s = plein();
  const r = restaurer(vide(), s, '2026-12-20');
  assert.deepEqual(r, { ...s, sauvegarde: { derniere: '2026-12-20', rappel: 30 } });
  // Une séance commencée sur le téléphone n'est pas perdue.
  assert.equal(restaurer({ ...vide(), enCours: 'ici' }, s).enCours, 'ici');
});

test('ajouter ce qui manque : le téléphone garde la main, sans séance en double', () => {
  const tel = { ...vide(), historique: [{ id: 'a', date: '2026-12-01', nom: 'téléphone', exercices: [] }], notes: { presse: 'cran 6' }, records: { arrache: 65 }, haltero: {} };
  assert.ok(telephoneUtilise(tel) && !telephoneUtilise(vide()));
  const { donnees, ajoutees } = completer(tel, plein());
  assert.equal(ajoutees, 1);
  assert.deepEqual(donnees.historique.map((s) => s.nom), ['téléphone', '']);
  assert.deepEqual(donnees.notes, { presse: 'cran 6', dips: 'large' });
  // Le record du téléphone reste, sans prendre l'ajustement calculé pour un autre record.
  assert.deepEqual([donnees.records, donnees.haltero, donnees.recordsEstimes], [{ arrache: 65, 'epaule-jete': 70 }, { 'epaule-jete': 2.5 }, { 'epaule-jete': true }]);
  assert.equal(donnees.recupAuto, true);
  assert.deepEqual([donnees.hyroxAjust, donnees.recupExo, Object.keys(donnees.alertes), Object.keys(donnees.semaines)], [{ ergo: 1 }, { presse: 60 }, ['presse'], ['2026-12-21']]);
});
