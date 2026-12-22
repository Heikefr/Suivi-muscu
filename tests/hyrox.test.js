import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SEANCES_HYROX, genererPlan, semainesRestantes, phaseSemaine, allureTexte, lireTemps, ecrireTemps,
  reperesDepuisTest, suggestionLibre, ajustement, repartitionConseillee, niveauCharges, noteCharge,
  completerProfil, dureeSeance, formaterTemps, semaineEnCours,
} from '../js/metier/hyrox.js';
import { dessinExiste } from '../js/illustrations.js';

test('toutes les étapes ont un schéma', () => {
  for (const s of SEANCES_HYROX) {
    for (const b of s.blocs(0)) for (const e of b.etapes) assert.ok(dessinExiste(e.dessin), `${s.id} : ${e.dessin}`);
  }
});

test('compétition du 20/12 vue le dimanche 15/11 : 5 semaines, construction puis pic puis compétition', () => {
  assert.equal(semainesRestantes('2026-12-20', '2026-11-15'), 5);
  assert.equal(semainesRestantes('2026-12-20', '2026-11-18'), 5);
  const plan = genererPlan({ date: '2026-12-20', hyroxParSemaine: 2 }, '2026-11-15');
  assert.deepEqual(plan.map((w) => w.phase), ['Construction', 'Construction', 'Construction', 'Pic', 'Compétition']);
  assert.equal(plan[0].debut, '2026-11-16');
  assert.equal(plan[4].fin, '2026-12-20');
  for (const w of plan.slice(0, 4)) assert.equal(w.items.length, 3);
  assert.equal(plan[0].items.filter((x) => x.type === 'hyrox').length, 2);
  assert.equal(plan[3].items[0].id, 'demi-simulation');
  assert.deepEqual(plan[4].items.map((x) => x.id || x.type), ['activation', 'competition']);
});

test('date passée : pas de plan', () => {
  assert.equal(genererPlan({ date: '2026-10-01', hyroxParSemaine: 2 }, '2026-11-15').length, 0);
});

test('phases et répartition conseillée', () => {
  assert.equal(phaseSemaine(12), 'Base');
  assert.equal(phaseSemaine(5), 'Construction');
  assert.equal(repartitionConseillee(12), 1);
  assert.equal(repartitionConseillee(5), 2);
});

test('allures calculées depuis les repères', () => {
  const r = { course10k: 3300, rameur1k: 250, ski1k: 270 };
  assert.equal(allureTexte({ allure: { type: 'course', mode: '10k' } }, r), '5:30 /km');
  assert.equal(allureTexte({ allure: { type: 'course', mode: 'compromis' } }, r), '5:45 /km');
  assert.equal(allureTexte({ allure: { type: 'rameur', delta: 3 } }, r), '2:08 /500 m');
  assert.equal(allureTexte({ allure: { type: 'ski', delta: 3 } }, {}), 'soutenu et régulier');
});

test('saisie des temps', () => {
  assert.equal(lireTemps('55:00'), 3300);
  assert.equal(lireTemps('1:02:30'), 3750);
  assert.equal(lireTemps('abc'), null);
  assert.equal(ecrireTemps(3750), '1:02:30');
  assert.equal(ecrireTemps(500), '8:20');
});

test('repères mesurés par la séance test', () => {
  assert.deepEqual(reperesDepuisTest({ course1k: 300, ski1k: 270 }), { course10k: 3360, ski1k: 270 });
});

test('suggestion libre et ajustement', () => {
  const h = [{ seance: 'hyrox:course-ateliers', date: '2026-11-10' }, { seance: 'hyrox:ergo', date: '2026-11-12' }];
  assert.equal(suggestionLibre(h), 'intervalles-course');
  assert.equal(ajustement(0, 'dur'), -1);
  assert.equal(ajustement(2, 'facile'), 2);
});

test('niveau de charges selon la catégorie', () => {
  assert.equal(niveauCharges({ niveau: 'open', format: 'duo', genre: 'femme' }), 1);
  assert.equal(niveauCharges({ niveau: 'pro', format: 'duo', genre: 'femme' }), 2);
  assert.equal(niveauCharges({ niveau: 'open', format: 'duo', genre: 'mixte' }), 2);
  assert.equal(niveauCharges({ niveau: 'open', format: 'solo', genre: 'homme' }), 2);
  assert.equal(niveauCharges({ niveau: 'pro', format: 'duo', genre: 'homme' }), 3);
  assert.equal(niveauCharges({ niveau: 'pro', format: 'relais', genre: 'homme' }), 2);
  assert.equal(niveauCharges({ niveau: 'open', format: 'relais', genre: 'femme' }), 1);
});

test('charges affichées', () => {
  assert.equal(noteCharge({ charge: 'sledPush', intensite: 'compet' }, 1), '102 kg, traîneau compris');
  assert.equal(noteCharge({ charge: 'sledPull', intensite: 'compet' }, 2), '103 kg, traîneau compris');
  assert.equal(noteCharge({ charge: 'farmers', intensite: 'compet' }, 3), '2 × 32 kg');
  assert.equal(noteCharge({ charge: 'wallball', intensite: 'compet' }, 1), 'balle de 4 kg');
  assert.equal(noteCharge({ charge: 'fentes', intensite: 'compet' }, 2), 'sac de 20 kg');
  assert.equal(noteCharge({ charge: 'sledPush', intensite: 'compet' }, null), 'charge de compétition');
  assert.equal(noteCharge({ texte: 'Repos' }, 1), '');
});

// ---------- Circuits libres ----------
import {
  STATIONS, blocsCircuit, circuitValide, dureeCircuit, etapeCircuit, texteEtapeCircuit,
} from '../js/metier/hyrox.js';

test('circuit : textes des étapes', () => {
  assert.equal(texteEtapeCircuit({ type: 'course', unite: 'm', valeur: 1000 }), '1 km course');
  assert.equal(texteEtapeCircuit({ type: 'ski', unite: 'm', valeur: 500 }), '500 m SkiErg');
  assert.equal(texteEtapeCircuit({ type: 'wallBalls', unite: 'reps', valeur: 25 }), '25 wall balls');
  assert.equal(texteEtapeCircuit({ type: 'repos', unite: 's', valeur: 90 }), 'Repos 1 min 30');
  assert.equal(texteEtapeCircuit({ type: 'velo', unite: 's', valeur: 300 }), '5 min vélo');
  assert.equal(texteEtapeCircuit({ type: 'muscu', exo: 'pompes', unite: 'reps', valeur: 15 }), '15 Pompes');
  assert.equal(texteEtapeCircuit({ type: 'libre', nom: 'Corde à sauter', unite: 's', valeur: 60 }), '1 min Corde à sauter');
});

test('circuit : étapes de séance (durée automatique, charges)', () => {
  const repos = etapeCircuit({ type: 'repos', unite: 's', valeur: 60 });
  assert.equal(repos.repos, 60);
  assert.ok(repos.auto);
  const velo = etapeCircuit({ type: 'velo', unite: 's', valeur: 300 });
  assert.equal(velo.duree, 300);
  // Sans charge choisie : charge de compétition selon le profil.
  const sled = etapeCircuit({ type: 'sledPush', unite: 'm', valeur: 50, charge: null });
  assert.equal(noteCharge(sled, 1), '102 kg, traîneau compris');
  const wb = etapeCircuit({ type: 'wallBalls', unite: 'reps', valeur: 20, charge: 6 });
  assert.equal(noteCharge(wb, 1), 'balle de 6 kg');
  assert.equal(allureTexte(etapeCircuit({ type: 'course', unite: 'm', valeur: 1000 }), { course10k: 3300 }), '5:45 /km');
  for (const st of STATIONS) assert.ok(dessinExiste(st.dessin), st.id);
});

test('circuit : blocs, validité, durée', () => {
  const c = { nom: 'Stations', tours: 4, etapes: [{ type: 'course', unite: 'm', valeur: 1000 }, { type: 'repos', unite: 's', valeur: 60 }] };
  const b = blocsCircuit(c);
  assert.equal(b.length, 1);
  assert.equal(b[0].tours, 4);
  assert.equal(b[0].etapes.length, 2);
  assert.ok(circuitValide(c));
  assert.ok(!circuitValide({ etapes: [{ type: 'repos', unite: 's', valeur: 60 }] }));
  assert.equal(dureeCircuit(c), 25); // (330 + 60) × 4 ≈ 26 min → 25
});

// ---------- Plan d'une semaine à l'autre, durées, saisie des temps ----------

test('le plan avance de semaine en semaine et fait tourner toutes les séances', () => {
  const profil = { mode: 'competition', date: '2027-04-11', hyroxParSemaine: 2 };
  assert.ok(completerProfil(profil, '2026-12-23')); // profil créé avant la 0.12
  assert.equal(profil.debutPlan, '2026-12-21');
  assert.equal(completerProfil(profil, '2027-01-20'), false); // la date de départ ne bouge plus
  const vues = [];
  for (let i = 0; i < 16; i++) {
    const jour = new Date(Date.UTC(2026, 11, 23 + i * 7)).toISOString().slice(0, 10);
    const w = semaineEnCours(genererPlan(profil, jour), jour);
    assert.equal(w.index, i);
    vues.push(w.items.filter((x) => x.id).map((x) => x.id));
  }
  assert.notDeepEqual(vues[0], vues[1]);
  for (const id of ['course-facile', 'ergo', 'force-hyrox', 'intervalles-course', 'course-ateliers']) assert.ok(vues.flat().filter((x) => x === id).length >= 3, id);
  assert.equal(vues[14][0], 'demi-simulation'); // la semaine du pic commence toujours par elle
  assert.deepEqual(vues[15], ['activation']);
});

test('le dimanche fait partie de la semaine en cours', () => {
  const plan = genererPlan({ date: '2027-04-11', debutPlan: '2026-12-21' }, '2027-01-10');
  assert.equal(semaineEnCours(plan, '2027-01-10').debut, '2027-01-04');
  assert.equal(semaineEnCours(plan, '2027-01-11').debut, '2027-01-11');
});

test('séances fixes : le ressenti n\'y change rien, et inversement', () => {
  for (const s of SEANCES_HYROX) assert.equal(JSON.stringify(s.blocs(0)) === JSON.stringify(s.blocs(1)), Boolean(s.fixe), s.id);
});

test('durée d\'une séance : allures moyennes, ou celles de la personne', () => {
  const blocs = SEANCES_HYROX.find((s) => s.id === 'intervalles-course').blocs(0);
  assert.equal(dureeSeance(blocs), 70);
  assert.ok(dureeSeance(blocs, { course10k: 4200 }) > 70);
  for (const s of SEANCES_HYROX) assert.ok(dureeSeance(s.blocs(0)) >= 30, s.id);
});

test('temps tapé sans « : » (clavier à chiffres de l\'iPhone)', () => {
  assert.deepEqual(['5', '55', '550', '5500', '10230', '55:00', ''].map(formaterTemps), ['5', '55', '5:50', '55:00', '1:02:30', '55:00', '']);
  assert.equal(lireTemps('55:75'), null);
});

test('catégorie pas encore choisie : pas de charge en kilos', () => {
  assert.equal(niveauCharges({ mode: 'libre' }), null);
});
