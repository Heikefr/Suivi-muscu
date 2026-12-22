// =====================================================================
// Animations
// ---------------------------------------------------------------------
//   - chargerDisque : le disque de la série validée glisse sur la barre du haut ;
//   - vague         : l'écran se remplit à la fin d'un temps et dit quoi faire ensuite ;
//   - fermerFenetre : une fenêtre qu'on ferme repart vers le bas.
// Les autres animations (arrivée d'un écran, chiffre qui roule…) sont de simples classes CSS.
// Avec « Réduire les animations » (réglage de l'iPhone), tout reste immobile.
// =====================================================================

import { esc } from './outils.js';

const calme = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Taille d'un grand titre selon sa longueur : '' (court), 'moyen' ou 'long'. */
export function tailleTitre(texte, moyen = 8, long = 14) {
  return texte.length > long ? 'long' : texte.length > moyen ? 'moyen' : '';
}

/**
 * Fait glisser le disque en cours sur la barre, puis appelle `suite`.
 * Tout est déjà enregistré quand elle démarre : fermer l'appli pendant l'animation ne perd rien.
 */
export function chargerDisque(suite) {
  const disque = document.querySelector('.barres .cours');
  if (!disque || calme()) { suite(); return; }
  disque.className = 'fait glisse';
  const $app = document.getElementById('app');
  const bouton = document.querySelector('[data-action="valider"]');
  if (bouton) bouton.textContent = `${bouton.textContent.replace('Valider la série', 'Série')} validée`;
  $app.classList.add('fige');
  setTimeout(() => { $app.classList.remove('fige'); suite(); }, 600);
}

/** Durée de la vague (voir .vague dans style.css) : elle couvre l'écran de 0,55 s à 1,7 s. */
const DUREE_VAGUE = 2250;

/**
 * Remplit l'écran de la couleur de l'univers avec un message. Un appui l'enlève.
 * Posée à côté de l'appli, pas dedans : l'écran peut être redessiné en dessous.
 * @param o { haut, titre, bas, theme } : theme = 'theme-hyrox', 'theme-haltero' ou ''
 */
export function vague({ haut = '', titre, bas = '', theme = '' }) {
  document.querySelector('.vague')?.remove();
  const v = document.createElement('div');
  v.className = `vague ${theme}`;
  v.setAttribute('role', 'status');
  v.innerHTML = `${haut ? `<div class="haut">${esc(haut)}</div>` : ''}<div class="titre ${tailleTitre(titre, 9, 13)}">${esc(titre)}</div>${bas ? `<div class="bas">${esc(bas)}</div>` : ''}`;
  v.addEventListener('click', () => v.remove());
  document.body.appendChild(v);
  setTimeout(() => v.remove(), DUREE_VAGUE);
}

/** Copie la fenêtre qu'on ferme et la fait descendre, pendant que l'écran est déjà à jour dessous. */
export function fermerFenetre(voile) {
  if (calme()) return;
  const copie = voile.cloneNode(true);
  copie.className = 'voile ferme';
  copie.setAttribute('aria-hidden', 'true');
  copie.inert = true;
  for (const el of copie.querySelectorAll('[id]')) el.removeAttribute('id');
  document.body.appendChild(copie);
  copie.querySelector('.feuille').scrollTop = voile.querySelector('.feuille').scrollTop;
  setTimeout(() => copie.remove(), 200);
}
