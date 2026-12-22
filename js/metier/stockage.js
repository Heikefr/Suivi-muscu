// Données enregistrées sur le téléphone (localStorage). Leur forme est décrite dans validation.js.

import { valider, vide } from './validation.js';

const CLE = 'suivi-muscu';

/** Met de côté des données illisibles (une seule fois), plutôt que de les écraser au prochain enregistrement. */
function mettreDeCote(brut) {
  for (let i = 0; i < localStorage.length; i++) {
    const cle = localStorage.key(i);
    if (cle.startsWith(`${CLE}-illisible-`) && localStorage.getItem(cle) === brut) return;
  }
  localStorage.setItem(`${CLE}-illisible-${Date.now()}`, brut);
}

/**
 * Lit les données du téléphone (ou repart de zéro).
 * @returns { donnees, illisible } — illisible : des données existaient mais n'ont pas pu être lues en entier ;
 *          une copie a été mise de côté.
 */
export function charger() {
  let brut = null;
  try {
    brut = localStorage.getItem(CLE);
  } catch (e) {
    // localStorage indisponible : l'appli marche, mais sans mémoire.
  }
  if (!brut) return { donnees: vide(), illisible: false };
  let donnees = null;
  let perdues = false;
  try {
    const lu = JSON.parse(brut);
    donnees = valider(lu);
    perdues = Boolean(donnees) && donnees.historique.length < lu.historique.length;
  } catch (e) {
    // Fichier coupé ou abîmé : donnees reste vide.
  }
  if (donnees && !perdues) return { donnees, illisible: false };
  try { mettreDeCote(brut); } catch (e) { /* plus de place : rien de mieux à faire */ }
  return { donnees: donnees || vide(), illisible: true };
}

/** Écrit les données ; renvoie false si le téléphone refuse (stockage plein, navigation privée). */
export function sauver(d) {
  try {
    localStorage.setItem(CLE, JSON.stringify(d));
    return true;
  } catch (e) {
    return false;
  }
}

/** Demande à iOS de ne pas effacer les données. */
export function demanderPersistance() {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) { /* sans effet */ }
}
