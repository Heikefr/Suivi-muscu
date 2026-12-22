// =====================================================================
// Séance de musculation : écran de l'exercice
// ---------------------------------------------------------------------
// Échauffement (facultatif), exercice de musculation (poids et répétitions réglables
// sur place), mouvement d'haltérophilie (charges en % du record, réussi / raté).
// La récupération est dans seance-recup.js, l'écran de fin dans seance-fin.js et
// les fenêtres (options, saisie, gêne…) dans seance-fenetres.js.
// =====================================================================

import { ICONES, barre, estHaltero, repsTexte } from '../commun.js';
import { d, enregistrer, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { records } from '../metier/bilan.js';
import { ECHAUFFEMENTS, LIBELLES_ZONE } from '../metier/conseils.js';
import { seance } from '../metier/donnees.js';
import { historiqueExo } from '../metier/progression.js';
import { chargeSerie, exoCourant, ficheDe, garderEcranAllume, libererEcran, terminer, validerSerie } from '../moteur/seance.js';
import { proposerEtirements } from './etirements.js';
import { esc, ilYa, nb } from '../outils.js';

/**
 * Haut de l'écran : quitter, nom de la séance, « Terminer », et la barre qui se charge.
 * Le nom et la barre ouvrent « Ma séance » (tous les exercices).
 */
function enteteSeance() {
  const ec = d.enCours;
  const faits = ec.exercices.filter((x) => x.series.length >= x.cible.series).length;
  const groupes = ec.exercices.map((x, i) => ({ total: Math.max(x.cible.series, x.series.length), faits: x.series.length, ici: i === ec.index }));
  return `<div class="entete-seance">
      <button class="btn-icone" data-action="quitter" aria-label="Quitter la séance">${ICONES.retour}</button>
      <button class="titre-seance" data-action="ma-seance" aria-label="Ma séance : tous les exercices"><span>${esc(ec.nom || seance(ec.seance)?.nom)}</span>${ICONES.bas}</button>
      <button class="btn-terminer" data-action="fin-anticipee">Terminer</button>
    </div>
    ${barre(groupes, `data-action="ma-seance" aria-label="${faits} exercice${faits > 1 ? 's' : ''} fait${faits > 1 ? 's' : ''} sur ${ec.exercices.length}"`)}`;
}

/** Nom, conseil et schéma de l'exercice. */
function teteExo(nom, conseil, dessin) {
  return `<div class="exo-tete">
      <div class="texte"><h1 class="${nom.length > 27 ? 'long' : ''}">${esc(nom)}</h1><div class="petit">${esc(conseil)}</div></div>
      <div class="dessin">${illustration(dessin, nom, 140)}</div>
    </div>`;
}

/** Bouton « Mes réglages » d'un exercice (hauteur du siège, prise…). */
function blocNote(def) {
  const note = d.notes[def.id];
  return `<button class="note ${(note || '').length > 12 ? 'texte-long' : ''}" data-action="note" data-id="${def.id}" aria-label="Mes réglages : ${esc(note || 'à ajouter')}">Mes réglages<strong>${note ? esc(note) : 'Ajouter'}</strong></button>`;
}

/** Rappel d'une douleur ou gêne signalée la dernière fois sur cet exercice (« prévenir seulement »). */
function blocAlerte(def) {
  const a = d.alertes[def.id];
  if (!a) return '';
  return `<div class="alerte">
    <div class="u-flex-1 pile u-ecart-2">
      <strong>Gêne ${a.zone ? `${esc(LIBELLES_ZONE[a.zone] || a.zone)} ` : ''}signalée ${ilYa(a.date)}</strong>
      ${a.note ? `<span>${esc(a.note)}</span>` : ''}
      <span class="petit">Écoute ton corps : allège ou remplace l'exercice si ça revient.</span>
    </div>
    <button class="btn-lien" data-action="alerte-ok" data-id="${def.id}">C'est passé</button>
  </div>`;
}

/** Vrai tant que l'échauffement de la séance n'est ni fait ni passé (seulement avant la toute première série). */
function chauffeAFaire() {
  const ec = d.enCours;
  const c = ec.chauffe;
  // Une séance commencée avant la version 0.7 n'a pas de type d'échauffement.
  return Boolean(c && c.type && !c.finie && ec.exercices.every((x) => !x.series.length));
}

/** Écran d'échauffement : un exercice léger à part, 2 séries faciles, non enregistrées. */
function ecranEchauffement() {
  const ec = d.enCours;
  const ch = ECHAUFFEMENTS[ec.chauffe.type];
  const n = ec.chauffe.faites;
  const premier = ficheDe(exoCourant());
  const cases = Array.from({ length: ch.series }, (_, i) => (i < n
    ? `<div class="faite"><span>Série ${i + 1}</span><strong>faite</strong></div>`
    : `<div class="${i === n ? 'encours' : ''}"><span>Série ${i + 1}</span><strong>${i === n ? 'en cours' : 'à venir'}</strong></div>`)).join('');
  return `<main class="ecran seance-ecran">
    ${enteteSeance()}
    ${teteExo(ch.nom, `${ch.pourquoi}. Ne compte pas dans ta progression.`, ch.dessin)}
    <div class="saisie u-aligne-center">
      <div class="sur-titre u-c-accent">Échauffement, facultatif</div>
      <h2>${esc(ch.consigne)}</h2>
      <div class="petit">Sans forcer : le but est d'avoir chaud, sans fatigue.</div>
    </div>
    <div class="cases-series" style="grid-template-columns:repeat(${ch.series},minmax(0,1fr))">${cases}</div>
    <div class="ligne"><span class="mini-dessin">${illustration(premier.dessin, premier.nom, 60)}</span>
      <span class="pile u-ecart-2 u-flex-1"><span class="petit">Ensuite</span><span class="u-gras-700 u-t-18">${esc(premier.nom)}</span></span></div>
    <button class="btn-principal" data-action="chauffe-ok">Série ${n + 1} faite</button>
    <button class="btn-lien" data-action="chauffe-passer">Passer l'échauffement</button>
  </main>`;
}

/** Les cases des séries. Une série faite se touche pour être corrigée. */
function casesSeries(e, def, texteFaite) {
  const fait = e.series.length;
  const total = Math.max(e.cible.series, fait);
  const cases = Array.from({ length: total }, (_, i) => {
    if (i < fait) return `<button class="faite" data-action="corriger-serie" data-e="${d.enCours.index}" data-i="${i}" aria-label="Corriger la série ${i + 1}"><span>Série ${i + 1}</span><strong>${texteFaite(e.series[i])}</strong></button>`;
    return `<div class="${i === fait ? 'encours' : ''}"><span>Série ${i + 1}</span><strong>${i === fait ? 'en cours' : 'à venir'}</strong></div>`;
  }).join('');
  return `<div class="cases-series ${total > 4 ? 'serrees' : ''}" style="grid-template-columns:repeat(${Math.min(total, 6)},minmax(0,1fr))">${cases}</div>`;
}

/** Classe qui fait rouler un chiffre juste après un appui sur − ou +. */
const roule = (quoi) => (ui.roule?.startsWith(quoi) ? ui.roule.replace(quoi, 'roule') : '');

/** Réglage du poids : − , le poids (se touche pour être tapé), +, et ce qu'il faut savoir en dessous. */
function reglagePoids(charge, unite, sous) {
  const texte = charge == null ? 'À choisir' : nb(charge);
  const taille = charge == null ? 'petit-texte' : texte.length >= 5 ? 'long' : '';
  return `<div class="reglage">
      <button data-action="charge" data-d="-1" aria-label="Moins lourd">−</button>
      <div class="centre">
        <button class="valeur-saisie" data-action="saisie" data-quoi="charge" aria-label="Taper la charge : ${charge == null ? 'à choisir' : `${texte} kg`}" aria-live="polite"><span class="valeur ${taille} ${roule('charge')}">${texte}</span><span class="unite">${unite}${ICONES.crayon}</span></button>
        ${sous ? `<div class="petit">${sous}</div>` : ''}
      </div>
      <button data-action="charge" data-d="1" aria-label="Plus lourd">+</button>
    </div>`;
}

/**
 * Écran d'un exercice de musculation (délègue à ecranHaltero pour l'haltérophilie).
 * Le poids et les répétitions se règlent directement ici, en très gros,
 * et le bouton « Valider » reste en bas.
 */
export function ecranExercice() {
  const e = exoCourant();
  const def = ficheDe(e);
  if (chauffeAFaire()) return ecranEchauffement();
  if (estHaltero(def)) return ecranHaltero(e, def);
  const fait = e.series.length;
  const enSecondes = def.unite === 's';
  const pas = enSecondes ? 5 : 1;
  const poids = def.poidsDuCorps
    ? `<div class="reglage"><div class="centre"><div class="valeur petit-texte">Poids du corps</div><div class="petit">${esc(e.raison)}</div></div></div>`
    : reglagePoids(e.charge, def.materiel === 'halteres' ? 'kg par haltère' : 'kg', esc(e.charge !== e.conseillee ? 'modifié pour cette séance' : e.raison));
  return `<main class="ecran seance-ecran">
    ${enteteSeance()}
    ${teteExo(def.nom, def.conseil, def.dessin)}
    ${blocAlerte(def)}
    ${blocReperes(def)}
    <div class="saisie">
      ${poids}
      <div class="reglage">
        <button data-action="reps" data-d="-${pas}" aria-label="Moins">−</button>
        <div class="centre"><div class="valeur ${roule('reps')}" aria-live="polite">${e.reps}</div><div class="unite">${enSecondes ? 'secondes' : 'reps'}, objectif ${e.cible.repsMin === e.cible.repsMax ? e.cible.repsMin : `${e.cible.repsMin} à ${e.cible.repsMax}`}</div></div>
        <button data-action="reps" data-d="${pas}" aria-label="Plus">+</button>
      </div>
    </div>
    ${casesSeries(e, def, (sr) => (def.poidsDuCorps ? repsTexte(sr.reps, def) : `${nb(sr.charge)} × ${sr.reps}`))}
    <button class="btn-principal" data-action="valider">Valider la série ${fait + 1}</button>
    ${liensSeance(e)}
  </main>`;
}

/** Liens sous le bouton : machine prise (avant la première série), nombre de séries, options. */
function liensSeance(e) {
  const fait = e.series.length;
  const retirer = e.cible.series > Math.max(1, fait + 1) ? '<button class="btn-lien" data-action="retrait-serie" aria-label="Retirer une série">− Série</button>' : '';
  return `<div class="liens-seance">
      ${fait === 0 ? '<button class="btn-lien" data-action="changer-exo">Machine prise ?</button>' : ''}
      ${retirer}
      <button class="btn-lien" data-action="ajout-serie" aria-label="Ajouter une série">+ Série</button>
      <button class="btn-lien" data-action="options">Options</button>
    </div>`;
}

/**
 * Repères de l'exercice : la dernière série faite la dernière fois, le record
 * (meilleure série de tout l'historique) et les réglages perso.
 */
function blocReperes(def) {
  const passe = historiqueExo(d.historique, def.id);
  const derniere = passe[passe.length - 1];
  const serie = derniere && [...derniere.series].reverse().find((sr) => sr.reps > 0);
  const rec = records(d.historique)[def.id];
  const texte = (sr) => (def.poidsDuCorps || !sr.charge ? repsTexte(sr.reps, def) : `${nb(sr.charge)} × ${sr.reps}`);
  return `<div class="reperes">
      <div>Dernière fois<strong>${serie ? texte(serie) : 'Jamais'}</strong></div>
      <div>Record<strong>${rec ? texte(rec) : 'Aucun'}</strong></div>
      ${blocNote(def)}
    </div>`;
}

/** Écran d'un mouvement d'haltérophilie : charges en % du record, réussi / raté. */
function ecranHaltero(e, def) {
  const fait = e.series.length;
  const total = e.cible.series;
  const reps = e.cible.repsMin;
  const record = d.records[def.id];
  const pcts = def.pcts.slice();
  while (pcts.length < total) pcts.push(pcts[pcts.length - 1]);
  const dec = d.haltero[def.id] || 0;
  const pct = pcts[Math.min(fait, pcts.length - 1)] + dec;
  const boutons = Array.from({ length: reps + 1 }, (_, n) => `<button class="${n === reps ? 'on' : ''}" data-action="valider-h" data-n="${n}">${n === reps && reps > 1 ? `${n}, toutes` : n}</button>`).join('');
  return `<main class="ecran seance-ecran theme-haltero">
    ${enteteSeance()}
    ${teteExo(def.nom, def.conseil, def.dessin)}
    ${blocAlerte(def)}
    <div class="reperes">
      <div>Record${d.recordsEstimes[def.id] ? ' estimé' : ''}<strong>${record ? `${nb(record)} kg` : 'Inconnu'}</strong></div>
      <div>Cette série<strong>${repsTexte(reps, def)}</strong></div>
      ${blocNote(def)}
    </div>
    <div class="saisie">
      ${reglagePoids(chargeSerie(e, fait), record ? `kg, ${nb(pct)} % du record` : 'kg', record ? '' : esc(e.raison))}
      ${record ? `<div class="montee">${pcts.map((x, i) => (i === fait ? `<strong>${nb(x + dec)} %</strong>` : `${nb(x + dec)} %`)).join('&ensp;')}</div>` : ''}
    </div>
    ${casesSeries(e, def, (sr) => `${nb(sr.charge)} × ${sr.reps}`)}
    <div class="u-t-16 u-gras-600 u-aligne-center">Combien de reps réussies sur ${reps}&nbsp;?</div>
    <div class="choix-reps" style="grid-template-columns:repeat(${reps + 1},minmax(0,1fr))">${boutons}</div>
    ${liensSeance(e)}
  </main>`;
}

/** Actions des boutons de cet écran (attribut data-action dans le HTML). */
export const actions = {
  reprendre() {
    ui.modal = null;
    ui.ecran = d.enCours.recup ? 'recup' : 'exercice';
    garderEcranAllume();
    window.scrollTo(0, 0);
  },
  'chauffe-ok'() {
    const c = d.enCours.chauffe;
    c.faites++;
    if (c.faites >= ECHAUFFEMENTS[c.type].series) c.finie = true;
    enregistrer();
    window.scrollTo(0, 0);
  },
  'chauffe-passer'() { d.enCours.chauffe.finie = true; enregistrer(); },
  reps(el) {
    const e = exoCourant();
    const sens = Number(el.dataset.d);
    e.reps = Math.max(0, Math.min(600, e.reps + sens));
    ui.roule = sens > 0 ? 'reps-haut' : 'reps-bas';
    enregistrer();
  },
  charge(el) {
    const e = exoCourant();
    const def = ficheDe(e);
    const sens = Number(el.dataset.d);
    if (e.plan) {
      const i = e.series.length;
      const base = chargeSerie(e, i);
      const v = base == null ? (sens > 0 ? 20 : 0) : Math.max(0, base + sens);
      e.plan[i] = v;
      // Record inconnu : la charge choisie vaut aussi pour les séries suivantes.
      if (!d.records[def.id]) e.charge = v;
    } else {
      const pas = def.increment || 1;
      const base = e.charge ?? e.conseillee ?? 0;
      e.charge = e.charge == null && sens > 0 && base === 0 ? pas : Math.max(0, Math.round((base + sens * pas) * 100) / 100);
    }
    ui.roule = sens > 0 ? 'charge-haut' : 'charge-bas';
    enregistrer();
    ui.modalGardeScroll = true;
  },
  'ajout-serie'() {
    const e = exoCourant();
    e.cible.series += 1;
    if (e.plan) e.plan.push(e.plan[e.plan.length - 1]);
    enregistrer();
  },
  'retrait-serie'() {
    const e = exoCourant();
    // On ne descend pas sous la série en cours (pour arrêter l'exercice : « Remplacer · passer »).
    if (e.cible.series <= Math.max(1, e.series.length + 1)) return false;
    e.cible.series -= 1;
    enregistrer();
  },
  valider() { validerSerie(); return false; },
  'valider-h'(el) { validerSerie(Number(el.dataset.n)); return false; },
  options() { ui.modal = { type: 'options' }; },
  'changer-exo'() { ui.modal = { type: 'changer-exo' }; },
  'alerte-ok'(el) { delete d.alertes[el.dataset.id]; enregistrer(); },
  // Finir avant la fin (départ de la salle) : ce qui est fait est enregistré, le reste ignoré.
  'fin-anticipee'() { ui.modal = { type: 'fin-anticipee' }; },
  quitter() { ui.modal = { type: 'quitter' }; },
  pause() { ui.modal = null; ui.ecran = 'accueil'; libererEcran(); },
  terminer() { ui.modal = null; if (proposerEtirements()) return; terminer(); return false; },
  abandonner() {
    d.enCours = null;
    libererEcran();
    enregistrer();
    ui.modal = null;
    ui.ecran = 'accueil';
  },
};
