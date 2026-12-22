// =====================================================================
// Étirements de fin de séance (musculation)
// ---------------------------------------------------------------------
// Proposés quand on termine une séance : un étirement à la fois, avec le temps
// conseillé et un chrono que l'on lance seulement si on veut. « Passer »
// enregistre la séance tout de suite, à tout moment ; la flèche revient à la séance.
// =====================================================================

import { ICONES } from '../commun.js';
import { clignoter, d, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { exo } from '../metier/donnees.js';
import { ETIREMENTS, dureeTexte, etirementsPour, minutes } from '../metier/etirements.js';
import { terminer } from '../moteur/seance.js';
import { esc, mmss } from '../outils.js';

/**
 * Au lieu d'enregistrer tout de suite, ouvre les étirements adaptés aux exercices faits.
 * Renvoie faux s'il n'y a rien à proposer (aucun exercice fait) : on termine alors normalement.
 */
export function proposerEtirements() {
  const groupes = d.enCours.exercices.filter((e) => e.series.length).map((e) => exo(e.exo)?.groupe);
  const ids = etirementsPour(groupes);
  if (!ids.length) return false;
  ui.etir = { ids, i: 0, chrono: null };
  ui.modal = null;
  ui.ecran = 'etirements';
  window.scrollTo(0, 0);
  return true;
}

/** Où en est le chrono de l'étirement affiché : côté en cours, secondes restantes, fini ou non. */
function etatChrono(e) {
  const x = ETIREMENTS[e.ids[e.i]];
  const cotes = x.cotes ? 2 : 1;
  const ecoule = (Date.now() - e.chrono.debut) / 1000;
  const fini = ecoule >= x.duree * cotes;
  const cote = Math.min(cotes, Math.floor(ecoule / x.duree) + 1);
  return { fini, cote, cotes, reste: fini ? 0 : Math.ceil(x.duree * cote - ecoule) };
}

function texteChrono(e) {
  const x = ETIREMENTS[e.ids[e.i]];
  if (!e.chrono) return `${ICONES.chrono} Lancer le chrono (${x.duree} s${x.cotes ? ' × 2' : ''})`;
  const c = etatChrono(e);
  if (c.fini) return `${ICONES.coche} Temps tenu`;
  return `${ICONES.chrono} ${mmss(c.reste)}${c.cotes > 1 ? ` · côté ${c.cote}` : ''}`;
}

export function ecranEtirements() {
  const e = ui.etir;
  const id = e.ids[e.i];
  const x = ETIREMENTS[id];
  const dernier = e.i === e.ids.length - 1;
  const barres = e.ids.map((_, k) => `<i class="${k < e.i ? 'fait' : k === e.i ? 'encours' : ''}"></i>`).join('');
  const fini = e.chrono && etatChrono(e).fini;
  return `<main class="ecran">
    <div class="ligne">
      <button class="btn-icone" data-action="etir-retour" aria-label="Revenir à la séance">${ICONES.retour}</button>
      <div class="pile u-ecart-2 u-flex-1"><div class="sur-titre">${esc(d.enCours.nom || 'Séance')} · séance finie</div>
        <h2>Étirements <span class="petit u-t-15">· ${minutes(e.ids)} min</span></h2></div>
      <button class="btn-terminer" data-action="etir-passer">Passer</button>
    </div>
    <div class="barres-etir" aria-hidden="true">${barres}</div>
    <div class="carte u-aff-flex u-justifie-center u-pad-12">${illustration(x.dessin, x.nom, 220)}</div>
    <div class="pile u-ecart-8">
      <div class="sur-titre">${e.i + 1} sur ${e.ids.length}</div>
      <h1 class="u-t-26">${esc(x.nom)}</h1>
      <div class="duree-etir">${ICONES.chrono} Tiens ${dureeTexte(id)}</div>
      <div class="u-t-15 u-interligne-1-45">${esc(x.conseil)}</div>
    </div>
    <div class="pousse"></div>
    <div class="pile u-ecart-8">
      <button class="btn-secondaire chrono-etir ${e.chrono ? 'on' : ''} ${fini ? 'fini' : ''}" id="etir-chrono" data-action="etir-chrono">${texteChrono(e)}</button>
      <button class="btn-principal" data-action="etir-suivant">${dernier ? 'Terminer la séance' : 'Étirement suivant'}</button>
    </div>
  </main>`;
}

/** Fait tourner le chrono (appelé 4 fois par seconde) : clignote à chaque changement de côté et à la fin. */
export function ticEtirement() {
  const e = ui.etir;
  if (ui.ecran !== 'etirements' || !e?.chrono) return;
  const bouton = document.getElementById('etir-chrono');
  if (!bouton) return;
  const c = etatChrono(e);
  const etape = c.fini ? c.cotes : c.cote - 1;
  if (etape > e.chrono.signale) { e.chrono.signale = etape; clignoter(); }
  const html = texteChrono(e);
  if (bouton.innerHTML !== html) bouton.innerHTML = html;
  bouton.classList.toggle('fini', c.fini);
}

/** Actions des boutons de ce fichier (attribut data-action dans le HTML). */
export const actions = {
  'etir-passer'() { ui.etir = null; terminer(); return false; },
  // Pas fini, finalement : retour là où on était.
  'etir-retour'() { ui.etir = null; ui.ecran = d.enCours.recup ? 'recup' : 'exercice'; window.scrollTo(0, 0); },
  'etir-suivant'() {
    const e = ui.etir;
    if (e.i >= e.ids.length - 1) { ui.etir = null; terminer(); return false; }
    e.i += 1;
    e.chrono = null;
    window.scrollTo(0, 0);
  },
  // Lance le chrono ; un nouvel appui l'arrête (ou le relance une fois le temps tenu).
  'etir-chrono'() {
    const e = ui.etir;
    e.chrono = e.chrono && !etatChrono(e).fini ? null : { debut: Date.now(), signale: 0 };
  },
};
