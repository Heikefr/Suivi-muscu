// =====================================================================
// Séance de musculation : écran de fin
// ---------------------------------------------------------------------
// Résumé (durée, séries, volume), records battus, ressenti de la dernière série.
// =====================================================================

import { estHaltero, nomExo, repsTexte } from '../commun.js';
import { d, enregistrer, ui } from '../etat.js';
import { derniereSerie, dureeMinutes } from '../metier/bilan.js';
import { exo } from '../metier/donnees.js';
import { chargeDe } from '../metier/progression.js';
import { dateLongue, esc, nb } from '../outils.js';
import { ecranAccueil } from './accueil.js';

/** Texte d'une série record : « 62,5 kg × 8 » ou « 12 reps » au poids du corps. */
export function texteRecord(r, def) {
  return r.charge > 0 ? `${nb(r.charge)} kg × ${r.reps}` : repsTexte(r.reps, def || {});
}

/** Résumé d'un exercice fait : « 3 × 10 à 40 kg ». */
export function resumeSeries(series, def) {
  if (def?.unite === 's') return `${series.length} × ${series.map((s) => s.reps).join(' / ')} s`;
  if (estHaltero(def)) return series.map((s) => `${nb(s.charge)} kg×${s.reps}`).join(' · ');
  const reps = series.map((s) => s.reps).join(' / ');
  if (def?.poidsDuCorps || chargeDe(series) === 0) return `${series.length} × ${reps} reps`;
  return `${series.length} série${series.length > 1 ? 's' : ''} · ${reps} reps · ${nb(chargeDe(series))} kg`;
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
  return `<main class="ecran">
    <div class="pile u-ecart-6">
      <div class="sur-titre">${esc(s.nom)} · ${dateLongue(s.date)}</div>
      <h1>Séance terminée</h1>
    </div>
    ${(ui.finInfos || []).map((t) => `<div class="bandeau">${esc(t)}</div>`).join('')}
    ${ui.finRecords?.length ? `<div class="conseillee">
      <div class="label">${ui.finRecords.length > 1 ? `${ui.finRecords.length} nouveaux records` : 'Nouveau record'}</div>
      ${ui.finRecords.map((r) => `<div class="u-t-15 u-gras-600">${esc(nomExo(r.exo, r.nom))} : ${texteRecord(r, exo(r.exo))} <span class="u-gras-500">(avant ${texteRecord(r.avant, exo(r.exo))})</span></div>`).join('')}
    </div>` : ''}
    <div class="grille3">
      <div class="carte case"><span class="petit">Durée</span><span class="chiffre u-t-24">${dureeMinutes(s)} min</span></div>
      <div class="carte case"><span class="petit">Séries</span><span class="chiffre u-t-24">${nbSeries}</span></div>
      <div class="carte case"><span class="petit">Volume</span><span class="chiffre u-t-24">${Math.round(volume)} kg</span></div>
    </div>
    <div class="carte pile u-ecart-12 u-pad-16">
      <div class="pile u-ecart-2"><div class="u-t-15 u-gras-600">Comment était la dernière série&nbsp;?</div>
        <div class="petit">${esc(nomExo(derExo.exo, derExo.nom))} · ${texteRecord(der, derDef)}</div></div>
      <div class="grille3 choix-ressenti u-ecart-8">${btnR('facile', 'Facile')}${btnR('correct', 'Correct')}${btnR('dur', 'Dur')}</div>
    </div>
    <div class="pile">
      ${s.exercices.map((e) => `<div class="carte"><div class="u-gras-600">${esc(nomExo(e.exo, e.nom))}</div><div class="petit">${resumeSeries(e.series, exo(e.exo))}</div></div>`).join('')}
    </div>
    <button class="btn-principal" data-action="onglet" data-id="seances">Retour à l'accueil</button>
  </main>`;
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
