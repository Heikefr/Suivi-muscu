// =====================================================================
// Déroulé d'une séance de musculation
// ---------------------------------------------------------------------
// Démarrer, valider une série, lancer la récupération, passer à l'exercice suivant,
// terminer. La séance en cours vit dans d.enCours : elle survit donc à une
// fermeture de l'appli.
// =====================================================================

import { chargerDisque } from '../animations.js';
import { bornesSeance, nouveauxRecords } from '../metier/bilan.js';
import { dureeRecup, echauffementPour } from '../metier/conseils.js';
import { estHaltero, nomExo } from '../commun.js';
import { d, enregistrer, rendre, ui } from '../etat.js';
import { cibleFinale, exo, fiche, seance } from '../metier/donnees.js';
import { DECALAGE_MAX, bilanHaltero, planHaltero, suggestion } from '../metier/progression.js';
import { nb } from '../outils.js';

let verrouEcran = null;

/** Écrans d'une séance : ailleurs (« Revenir plus tard »), le téléphone peut se mettre en veille. */
const ECRANS_SEANCE = ['exercice', 'recup', 'ma-seance', 'etirements', 'hyrox-seance'];

/** Empêche l'écran de s'éteindre pendant la séance (si le téléphone le permet). */
export async function garderEcranAllume() {
  try {
    if ('wakeLock' in navigator && ECRANS_SEANCE.includes(ui.ecran) && !verrouEcran) {
      verrouEcran = await navigator.wakeLock.request('screen');
      verrouEcran.addEventListener('release', () => { verrouEcran = null; });
    }
  } catch (e) { /* refusé : pas grave */ }
}

/** Rend la main au téléphone pour la mise en veille. */
export function libererEcran() {
  try { verrouEcran?.release(); } catch (e) { /* déjà libéré */ }
  verrouEcran = null;
}

/** D'où viennent les charges d'un mouvement d'haltérophilie. */
function raisonHaltero(def, record) {
  if (!record) return 'Record inconnu : choisis une charge légère';
  return `Calculé sur ton record ${d.recordsEstimes[def.id] ? 'estimé ' : ''}de ${nb(record)} kg`;
}

/** Fiche de l'exercice `e` de la séance en cours (même s'il a quitté le catalogue). */
export const ficheDe = (e) => fiche(e.exo, e.nom);

/** Construit un exercice de séance : objectif, charge conseillée et raison affichée. */
export function preparerExo(item) {
  const def = exo(item.exo);
  const cible = cibleFinale(def, item.cible);
  const base = { exo: item.exo, nom: def.nom, cible, reps: cible.repsMin, series: [] };
  if (estHaltero(def)) {
    const record = d.records[def.id] || null;
    const dec = d.haltero[def.id] || 0;
    const plan = planHaltero(def, record, dec);
    while (plan.length < cible.series) plan.push(plan[plan.length - 1]);
    return {
      ...base, plan, charge: null, conseillee: plan[0],
      raison: raisonHaltero(def, record),
    };
  }
  const sug = suggestion(def, cible, d.historique);
  return { ...base, conseillee: sug.charge, charge: sug.charge, raison: sug.raison };
}

/**
 * Démarre une séance avec la liste d'exercices choisie. S'il y en a déjà une en cours, elle n'est
 * pas écrasée : on propose de la reprendre.
 * @param lien  { plan : séance prévue au planning, enregistree : séance enregistrée d'origine }
 */
export function demarrer(seanceId, nom, items, lien = {}) {
  if (!items.length) return;
  if (d.enCours) {
    ui.modal = { type: 'deja-en-cours', hyrox: false };
    rendre();
    return;
  }
  d.enCours = {
    seance: seanceId, nom, debut: Date.now(), index: 0, recup: null,
    plan: lien.plan || null, enregistree: lien.enregistree || null,
    // Échauffement : un exercice léger à part, adapté à la séance (voir ECHAUFFEMENTS).
    // type = clé de ECHAUFFEMENTS, faites = séries de chauffe faites, finie = fait ou passé.
    chauffe: { type: echauffementPour(seanceId, items.map((it) => exo(it.exo)?.famille)), faites: 0, finie: false },
    exercices: items.map(preparerExo),
  };
  enregistrer();
  ui.ecran = 'exercice';
  ui.modal = null;
  garderEcranAllume();
  rendre();
  window.scrollTo(0, 0);
}

/** L'exercice affiché en ce moment. */
export function exoCourant() {
  return d.enCours.exercices[d.enCours.index];
}

/** Charge prévue pour la série n° i (en haltéro, chaque série a la sienne). */
export function chargeSerie(e, i) {
  if (e.plan) return e.plan[i] ?? e.charge;
  return e.charge;
}

/** Index du prochain exercice qui a encore des séries à faire, ou -1 si tout est fait. */
export function prochainIndex(depuis) {
  const ex = d.enCours.exercices;
  // Le premier exercice pas fini dans l'ordre de la séance : un exercice laissé de côté
  // (machine prise) revient donc juste après celui fait à sa place.
  for (let i = 0; i < ex.length; i++) {
    if (i !== depuis && ex[i].series.length < ex[i].cible.series) return i;
  }
  return -1;
}

/** Enregistre la série faite, puis lance la récupération ou passe à la suite. */
export function validerSerie(reps) {
  const e = exoCourant();
  const def = ficheDe(e);
  const i = e.series.length;
  const charge = chargeSerie(e, i);
  if (!def.poidsDuCorps && charge == null) {
    ui.modal = { type: 'options' };
    rendre();
    return;
  }
  e.series.push({ reps: reps ?? e.reps, charge: def.poidsDuCorps ? 0 : charge, ressenti: null, t: Date.now() });
  if (d.enCours.chauffe) d.enCours.chauffe.finie = true; // une vraie série est faite : plus d'échauffement
  const exoIndex = d.enCours.index;
  const serieIndex = e.series.length - 1;
  // Dernière série de l'exercice : on passe au suivant. S'il n'y en a plus, la récup
  // proposera d'ajouter un exercice ou de terminer (finSeance).
  let finSeance = false;
  if (e.series.length >= e.cible.series) {
    const suivant = prochainIndex(d.enCours.index);
    if (suivant < 0) finSeance = true;
    else d.enCours.index = suivant;
  }
  const duree = dureeRecup(def, d);
  d.enCours.recup = { fin: Date.now() + duree * 1000, duree, exoIndex, serieIndex, flashe: false, finSeance };
  enregistrer();
  ui.ecran = 'recup';
  chargerDisque(() => { rendre(); window.scrollTo(0, 0); });
}

/** Corrige une série déjà validée (poids ou répétitions tapés trop vite). */
export function corrigerSerie(exoIndex, i, { charge, reps }) {
  Object.assign(d.enCours.exercices[exoIndex].series[i], { charge, reps });
  enregistrer();
}

/** Retire une série validée par erreur. Si c'était la dernière, sa récup s'arrête et on revient à l'exercice. */
export function retirerSerie(exoIndex, i) {
  const ec = d.enCours;
  const { recup } = ec;
  ec.exercices[exoIndex].series.splice(i, 1);
  const cetExo = recup?.exoIndex === exoIndex;
  if (cetExo && i >= recup.serieIndex) {
    ec.recup = null;
    ec.index = exoIndex;
    if (ui.ecran === 'recup') ui.ecran = 'exercice';
  } else if (recup) {
    if (cetExo) recup.serieIndex -= 1;
    // Tout était fait : il reste maintenant une série à cet exercice.
    if (recup.finSeance) { recup.finSeance = false; ec.index = exoIndex; }
  }
  enregistrer();
}

/** Choisit l'exercice à faire ensuite (écran « Ma séance ») ; la récup en cours continue. */
export function allerExo(i) {
  const ec = d.enCours;
  if (!ec.exercices[i] || ec.exercices[i].series.length >= ec.exercices[i].cible.series) return;
  ec.index = i;
  if (ec.recup) ec.recup.finSeance = false;
  enregistrer();
}

/** Ajoute un exercice à la séance en cours et le met en suivant. */
export function ajouterExo(id) {
  const def = exo(id);
  const ec = d.enCours;
  ec.exercices.push(preparerExo({ exo: id, cible: def.cible }));
  allerExo(ec.exercices.length - 1);
}

/** Fin de la récupération : retour à l'écran de l'exercice. */
export function finRecup() {
  d.enCours.recup = null;
  enregistrer();
  ui.ecran = 'exercice';
  rendre();
  window.scrollTo(0, 0);
}

/** Clôt la séance : la range dans l'historique et met à jour les réglages d'haltéro. */
export function terminer() {
  const ec = d.enCours;
  const faits = ec.exercices.filter((e) => e.series.length);
  d.enCours = null;
  libererEcran();
  ui.finInfos = [];
  ui.finRecords = [];
  if (!faits.length) {
    enregistrer();
    ui.ecran = 'accueil';
    rendre();
    return;
  }
  // Haltérophilie : ajustement des % et records.
  for (const e of faits) {
    const def = exo(e.exo);
    if (!estHaltero(def)) continue;
    const avant = d.haltero[def.id] || 0;
    const b = bilanHaltero(def, e.series, e.cible.repsMin, d.records[def.id] || null, avant, Boolean(d.recordsEstimes[def.id]));
    d.haltero[def.id] = b.decalage;
    if (b.estime) d.recordsEstimes[def.id] = true;
    if (b.record && b.record !== d.records[def.id]) {
      ui.finInfos.push(b.recordBattu ? `Nouveau record : ${def.nom} à ${nb(b.record)} kg` : `${def.nom} : record estimé à ${nb(b.record)} kg`);
      d.records[def.id] = b.record;
    } else if (b.reussie && avant === DECALAGE_MAX) {
      ui.finInfos.push(`${def.nom} : tes charges sont au maximum pour un record de ${nb(b.record)} kg. S'il a progressé, mets-le à jour dans l'onglet Exercices.`);
    }
  }
  const s = {
    id: `s${ec.debut}`, debut: ec.debut, ...bornesSeance(ec.debut, faits, Date.now()),
    seance: ec.seance, nom: ec.nom || seance(ec.seance)?.nom || ec.seance,
    exercices: faits.map((e) => ({ exo: e.exo, nom: nomExo(e.exo, e.nom), series: e.series })),
  };
  // Lien avec le planning et la séance enregistrée d'origine (seulement s'il existe).
  if (ec.plan) s.plan = ec.plan;
  if (ec.enregistree) s.enregistree = ec.enregistree;
  // Records battus (hors haltérophilie, qui a déjà son propre suivi du record).
  ui.finRecords = nouveauxRecords(d.historique, s).filter((r) => !estHaltero(exo(r.exo)));
  d.historique.push(s);
  enregistrer();
  ui.ecran = 'fin';
  ui.finId = s.id;
  rendre();
  window.scrollTo(0, 0);
}

/**
 * Haltéro : enregistre un record saisi à la main (null pour l'oublier). L'ajustement repart de zéro,
 * sinon les charges s'envoleraient avec un record plus haut ; les séries restantes sont recalculées.
 */
export function definirRecord(id, kg) {
  if (kg) d.records[id] = kg; else delete d.records[id];
  delete d.recordsEstimes[id];
  delete d.haltero[id];
  if (d.enCours && exoCourant()?.exo === id) recalculerPlan(exoCourant(), exo(id));
  enregistrer();
}

/** Recalcule les charges des séries restantes. */
function recalculerPlan(e, def) {
  const record = d.records[def.id] || null;
  const plan = planHaltero(def, record, d.haltero[def.id] || 0);
  while (plan.length < e.cible.series) plan.push(plan[plan.length - 1]);
  for (let i = e.series.length; i < plan.length; i++) e.plan[i] = plan[i];
  e.raison = raisonHaltero(def, record);
}
