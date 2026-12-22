// =====================================================================
// Séance de musculation : écran de fin
// ---------------------------------------------------------------------
// Résumé (durée, séries, volume), records battus, ressenti de la dernière série.
// =====================================================================

import { carteMuscles } from '../carte-muscles.js';
import { ICONES, barre, estHaltero, nomExo, repsTexte } from '../commun.js';
import { d, enregistrer, ui } from '../etat.js';
import { CORPS_ENTIER, derniereSerie, dureeMinutes, seriesParMuscle } from '../metier/bilan.js';
import { exo } from '../metier/donnees.js';
import { chargeDe } from '../metier/progression.js';
import { dateLongue, esc, nb } from '../outils.js';
import { ecranAccueil } from './accueil.js';

/** Texte d'une série record : « 62,5 kg × 8 » ou « 12 reps » au poids du corps. */
export function texteRecord(r, def) {
  return r.charge > 0 ? `${nb(r.charge)} kg × ${r.reps}` : repsTexte(r.reps, def || {});
}

/** Résumé d'un exercice fait : « 40 kg × 10 / 10 / 9 ». */
export function resumeSeries(series, def) {
  if (def?.unite === 's') return `${series.length} × ${series.map((s) => s.reps).join(' / ')} s`;
  if (estHaltero(def)) return series.map((s) => `${nb(s.charge)} × ${s.reps}`).join(', ');
  const reps = series.map((s) => s.reps).join(' / ');
  if (def?.poidsDuCorps || chargeDe(series) === 0) return `${series.length} × ${reps} reps`;
  return `${nb(chargeDe(series))} kg × ${reps}`;
}

/** Carte « Nouveau record » : un seul en grand, plusieurs en liste. */
function carteRecords(liste) {
  if (!liste.length) return '';
  const nom = (r) => esc(nomExo(r.exo, r.nom));
  const contenu = liste.length === 1
    ? `<span class="quoi">Nouveau record, ${nom(liste[0])}</span><strong>${texteRecord(liste[0], exo(liste[0].exo))}</strong><span class="quoi">avant : ${texteRecord(liste[0].avant, exo(liste[0].exo))}</span>`
    : `<strong>${liste.length} nouveaux records</strong>${liste.map((r) => `<div class="ligne-battu"><span>${nom(r)}</span><span>${texteRecord(r, exo(r.exo))}</span></div>`).join('')}`;
  return `<div class="record-battu"><span class="icone">${ICONES.trophee}</span><div class="pile u-ecart-2 u-flex-1">${contenu}</div></div>`;
}

/** Écran de fin de séance : résumé et ressenti global. */
export function ecranFin() {
  const s = d.historique.find((h) => h.id === ui.finId);
  if (!s) { ui.ecran = 'accueil'; return ecranAccueil(); }
  const nbSeries = s.exercices.reduce((t, e) => t + e.series.length, 0);
  const volume = s.exercices.reduce((t, e) => t + e.series.reduce((v, x) => v + (exo(e.exo)?.unite === 's' ? 0 : x.reps * x.charge), 0), 0);
  // La dernière série faite, même si les exercices ont été faits dans le désordre.
  const { e: derExo, serie: der } = derniereSerie(s.exercices);
  const derDef = exo(derExo.exo);
  const btnR = (v, t) => `<button data-action="ressenti-fin" data-v="${v}" class="${der.ressenti === v ? 'on' : ''}" aria-pressed="${der.ressenti === v}">${t}</button>`;
  // Muscles de cette séance seulement : 6 séries ou plus = rouge vif, 3 = moyen, moins = léger.
  const { compte } = seriesParMuscle([{ ...s, importee: false }], s.date, s.date, exo);
  const niveaux = Object.fromEntries(Object.entries(compte).map(([m, n]) => [m, n >= 6 ? 3 : n >= 3 ? 2 : 1]));
  const chiffre = (v, u) => `<div class="case"><span class="chiffre">${v}</span><span class="sur-titre">${u}</span></div>`;
  return `<main class="ecran fin-seance">
    <div class="pile u-ecart-6"><h1 class="u-t-44">${esc(s.nom)}</h1><div class="sur-titre">Séance terminée, ${dateLongue(s.date)}</div></div>
    ${barre(s.exercices.map((e) => ({ total: e.series.length, faits: e.series.length })), 'aria-hidden="true"').replace('class="barres"', 'class="barres barre-fin"')}
    <div class="chiffres-cles">
      ${chiffre(dureeMinutes(s), `minute${dureeMinutes(s) > 1 ? 's' : ''}`)}${chiffre(nbSeries, `série${nbSeries > 1 ? 's' : ''}`)}${volume ? chiffre(Math.round(volume).toLocaleString('fr-FR'), 'kg soulevés') : ''}
    </div>
    ${carteRecords(ui.finRecords || [])}
    ${(ui.finInfos || []).map((t) => `<div class="bandeau">${esc(t)}</div>`).join('')}
    <div class="pile">
      <div class="sur-titre">Comment était la dernière série&nbsp;? ${esc(nomExo(derExo.exo, derExo.nom))}, ${texteRecord(der, derDef)}</div>
      <div class="grille3 choix-ressenti">${btnR('facile', 'Facile')}${btnR('correct', 'Correct')}${btnR('dur', 'Dur')}</div>
    </div>
    <div class="muscles-semaine">
      ${carteMuscles(niveaux)}
      ${listeMuscles(compte, 'séries par muscle')}
    </div>
    <div class="liste-perf">
      ${s.exercices.map((e) => `<div><span class="u-gras-600">${esc(nomExo(e.exo, e.nom))}</span><span class="petit">${resumeSeries(e.series, exo(e.exo))}</span></div>`).join('')}
    </div>
    <button class="btn-principal" data-action="onglet" data-id="seances">Retour à l'accueil</button>
  </main>`;
}

/** Nombre de séries par muscle, du plus travaillé au moins travaillé (à côté des silhouettes). */
export function listeMuscles(compte, dessous, dessus = '') {
  const lignes = Object.entries(compte).sort((a, b) => b[1] - a[1]);
  return `<div class="compte-muscles ${lignes.length > 4 ? 'serre' : ''}">
    ${dessus ? `<div class="petit">${dessus}</div>` : ''}
    ${lignes.map(([m, n]) => `<div><strong>${n}</strong>${esc(m === CORPS_ENTIER ? 'Haltéro' : m)}</div>`).join('')}
    <div class="petit">${dessous}</div>
  </div>`;
}

/** Actions des boutons de cet écran (attribut data-action dans le HTML). */
export const actions = {
  'ressenti-fin'(el) {
    const s = d.historique.find((h) => h.id === ui.finId);
    const { serie } = derniereSerie(s.exercices);
    serie.ressenti = serie.ressenti === el.dataset.v ? null : el.dataset.v;
    enregistrer();
  },
};
