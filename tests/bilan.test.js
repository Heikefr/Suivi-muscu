import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCICES, exo } from '../js/metier/donnees.js';
import {
  musclePrincipal, seriesParMuscle, niveauMuscle, musclesOublies, meilleureSerie, records, nouveauxRecords,
  rappelSauvegarde, CORPS_ENTIER, bornesSeance, derniereSerie, dureeMinutes,
} from '../js/metier/bilan.js';
import { MUSCLES_CARTE } from '../js/carte-muscles.js';

const serie = (charge, reps) => ({ charge, reps, ressenti: null });
const seance = (date, exos, extra = {}) => ({ id: date, date, seance: 'push', exercices: exos.map(([id, series]) => ({ exo: id, nom: id, series })), ...extra });

test('chaque exercice a un muscle principal que la carte sait montrer', () => {
  for (const e of EXERCICES) {
    const m = musclePrincipal(e);
    assert.ok(m === CORPS_ENTIER || MUSCLES_CARTE.includes(m), `${e.nom} → ${m}`);
  }
  assert.equal(musclePrincipal(exo('dc-barre')), 'Pecs');
});

test('séries par muscle sur la semaine', () => {
  const h = [
    seance('2026-11-09', [['dc-barre', [serie(60, 8), serie(60, 8), serie(60, 7)]]]),
    seance('2026-11-11', [['dc-halteres', [serie(20, 10)]]]),
    seance('2026-11-01', [['dc-barre', [serie(60, 8)]]]),
    seance('2026-11-10', [['dc-barre', [serie(60, 8)]]], { importee: true }),
  ];
  const r = seriesParMuscle(h, '2026-11-09', '2026-11-15', exo);
  assert.deepEqual(r, { compte: { Pecs: 4 }, seances: 2, series: 4 });
  assert.deepEqual([0, 5, 6, 11, 12].map(niveauMuscle), [0, 1, 2, 2, 3]);
  const o = musclesOublies(r.compte);
  assert.ok(!o.muscles.includes('Pecs') && o.muscles.includes('Dos'));
  assert.deepEqual(o.seances, ['Push', 'Pull', 'Jambes']);
});

test('records : la plus lourde, puis le plus de répétitions', () => {
  assert.deepEqual(meilleureSerie([serie(60, 8), serie(62.5, 5), serie(62.5, 6), serie(70, 0)]), { charge: 62.5, reps: 6 });
  const avant = [seance('2026-11-01', [['dc-barre', [serie(60, 8)]], ['dips', [serie(0, 10)]]])];
  const s = seance('2026-11-08', [['dc-barre', [serie(60, 9)]], ['dips', [serie(0, 10)]], ['squat', [serie(80, 5)]]]);
  const n = nouveauxRecords(avant, s);
  assert.equal(n.length, 1);
  assert.deepEqual([n[0].exo, n[0].reps, n[0].avant.reps], ['dc-barre', 9, 8]);
  assert.equal(records([...avant, s])['dc-barre'].date, '2026-11-08');
});

test('rappel de sauvegarde', () => {
  const h = (dates) => dates.map((d) => seance(d, []));
  assert.equal(rappelSauvegarde({ derniere: null, rappel: 7 }, h(['2026-11-01']), '2026-11-15'), null);
  assert.deepEqual(rappelSauvegarde(undefined, h(['2026-11-01', '2026-11-03', '2026-11-05']), '2026-11-15'), { jours: null });
  assert.deepEqual(rappelSauvegarde({ derniere: '2026-11-06', rappel: 7 }, h(['2026-11-10']), '2026-11-15'), { jours: 9 });
  assert.equal(rappelSauvegarde({ derniere: '2026-11-10', rappel: 7 }, h(['2026-11-12']), '2026-11-15'), null);
  assert.equal(rappelSauvegarde({ derniere: '2026-11-06', rappel: 7 }, h(['2026-11-01']), '2026-11-15'), null);
  assert.equal(rappelSauvegarde({ derniere: '2026-11-01', rappel: 0 }, h(['2026-11-10']), '2026-11-15'), null);
});

test('dernière série faite, même si les exercices ont été faits dans le désordre', () => {
  const e = (exo, ...t) => ({ exo, series: t.map((x) => ({ reps: 8, charge: 20, t: x })) });
  assert.equal(derniereSerie([e('a', 50, 60), e('b', 10, 20)]).e.exo, 'a');
  const sansHeure = [{ exo: 'a', series: [{ reps: 8 }] }, { exo: 'b', series: [{ reps: 8 }, { reps: 7 }] }];
  assert.equal(derniereSerie(sansHeure).serie.reps, 7);
});

test('date et durée : minuit, séance oubliée, reprise le lendemain', () => {
  const min = 60000;
  const debut = new Date(2026, 11, 21, 23, 30).getTime();
  const e = (...minutes) => [{ series: minutes.map((m) => ({ t: debut + m * min })) }];
  const duree = (b) => dureeMinutes({ debut, ...b });
  // Finie à 0 h 30 : reste au 21.
  const minuit = bornesSeance(debut, e(10, 30, 55), debut + 60 * min);
  assert.deepEqual([minuit.date, duree(minuit)], ['2026-12-21', 60]);
  // Oubliée puis terminée 15 h plus tard : elle s'arrête à la dernière série.
  const oubliee = bornesSeance(debut, e(10, 30, 50), debut + 900 * min);
  assert.deepEqual([oubliee.date, duree(oubliee)], ['2026-12-21', 50]);
  // Mise en pause puis reprise le lendemain : la nuit ne compte pas.
  const reprise = bornesSeance(debut, e(10, 20, 900, 910), debut + 912 * min);
  assert.deepEqual([reprise.date, duree(reprise)], ['2026-12-22', 32]);
  // Séance commencée avec la 0.11 (séries sans heure).
  assert.equal(duree(bornesSeance(debut, [{ series: [{ reps: 8 }] }], debut + 45 * min)), 45);
});
