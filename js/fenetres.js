// =====================================================================
// Fenêtres qui s'ouvrent par-dessus l'écran (feuilles du bas)
// ---------------------------------------------------------------------
// ui.modal décrit la fenêtre ouverte ; ui.modal.type dit laquelle.
// Chaque écran déclare ses fenêtres dans un objet `fenetres` :
//   { type: { html(m), liste(m) (facultatif), theme (facultatif : texte ou fonction de m) } }
//   - html   : le contenu de la fenêtre ;
//   - liste  : la partie qui se met à jour pendant une recherche, sans redessiner (voir app.js) ;
//   - theme  : 'theme-hyrox' ou 'theme-haltero' pour les couleurs.
// Ce fichier les rassemble et dessine le cadre commun.
// =====================================================================

import { fenetres as circuit } from './ecrans/circuit.js';
import { fenetres as composition } from './ecrans/composition.js';
import { fenetres as hyroxSeance } from './ecrans/hyrox-seance.js';
import { fenetres as hyrox } from './ecrans/hyrox.js';
import { fenetres as planning } from './ecrans/planning.js';
import { fenetres as progression } from './ecrans/progression.js';
import { fenetres as reglages } from './ecrans/reglages.js';
import { fenetres as seance } from './ecrans/seance-fenetres.js';
import { ui } from './etat.js';

/** Toutes les fenêtres, par type (un même type ne doit apparaître qu'une fois : voir tests/actions.test.js). */
export const FENETRES = { ...composition, ...seance, ...hyroxSeance, ...hyrox, ...circuit, ...planning, ...progression, ...reglages };

/** La liste filtrable de la fenêtre ouverte, appelée à chaque lettre tapée dans sa recherche. */
export function listeFeuille(m) {
  return FENETRES[m.type]?.liste?.(m) ?? '';
}

/** HTML de la fenêtre ouverte (chaîne vide s'il n'y en a pas). */
export function modalHtml() {
  const m = ui.modal;
  const f = m && FENETRES[m.type];
  if (!f) return '';
  const theme = typeof f.theme === 'function' ? f.theme(m) : f.theme || '';
  return `<div class="voile" data-action="voile"><div class="feuille ${theme}" role="dialog" aria-modal="true">${f.html(m)}</div></div>`;
}
