// =====================================================================
// Séance de musculation : écran de l'exercice
// ---------------------------------------------------------------------
// Échauffement (facultatif), exercice de musculation (poids et répétitions réglables
// sur place), mouvement d'haltérophilie (charges en % du record, réussi / raté).
// La récupération est dans seance-recup.js, l'écran de fin dans seance-fin.js et
// les fenêtres (options, saisie, gêne…) dans seance-fenetres.js.
// =====================================================================

import { ICONES, chargeTexte, estHaltero, repsTexte } from '../commun.js';
import { d, enregistrer, toast, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { records } from '../metier/bilan.js';
import { ECHAUFFEMENTS, LIBELLES_ZONE } from '../metier/conseils.js';
import { exo, seance } from '../metier/donnees.js';
import { historiqueExo } from '../metier/progression.js';
import { chargeSerie, exoCourant, garderEcranAllume, libererEcran, terminer, validerSerie } from '../moteur/seance.js';
import { proposerEtirements } from './etirements.js';
import { esc, ilYa, nb } from '../outils.js';

/** Haut de l'écran : bouton quitter, nom de la séance, avancement, « Terminer » et « Ma séance ». */
function enteteSeance() {
  const ec = d.enCours;
  // Une barre par exercice, découpée en un morceau par série (prévue ou ajoutée).
  const barres = ec.exercices.map((x, i) => {
    const morceaux = Array.from({ length: Math.max(x.cible.series, x.series.length) },
      (_, k) => `<i class="${k < x.series.length ? 'fait' : ''}"></i>`).join('');
    return `<div class="${i === ec.index ? 'encours' : ''}">${morceaux}</div>`;
  }).join('');
  const faits = ec.exercices.filter((x) => x.series.length >= x.cible.series).length;
  return `<div class="pile u-ecart-8">
      <div class="ligne u-ecart-8">
        <button class="btn-icone" data-action="quitter" aria-label="Quitter la séance">${ICONES.retour}</button>
        <div class="sur-titre u-flex-1">${esc(ec.nom || seance(ec.seance)?.nom)} · ${faits} fait${faits > 1 ? 's' : ''} sur ${ec.exercices.length}</div>
        <button class="btn-terminer" data-action="fin-anticipee">Terminer</button>
        <button class="btn-icone" data-action="ma-seance" aria-label="Ma séance : tous les exercices">${ICONES.tuiles}</button>
      </div>
      <div class="barres">${barres}</div>
    </div>`;
}

/** Lien « Mes réglages » d'un exercice (hauteur du siège, prise…), ou le lien pour en ajouter. */
function blocNote(def) {
  const note = d.notes[def.id];
  return `<button class="btn-lien lien-note ${note ? 'remplie' : ''}" data-action="note" data-id="${def.id}">${note ? `Mes réglages : ${esc(note)}` : '+ Ajouter mes réglages (siège, prise…)'}</button>`;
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
  const premier = exo(exoCourant().exo);
  const cases = Array.from({ length: ch.series }, (_, i) => (i < n
    ? `<div class="faite"><span>Série ${i + 1}</span><strong>faite</strong></div>`
    : `<div class="${i === n ? 'encours' : ''}"><span>Série ${i + 1}</span><strong>${i === n ? 'en cours' : 'à venir'}</strong></div>`)).join('');
  return `<main class="ecran">
    ${enteteSeance()}
    <div class="sur-titre u-c-accent">Échauffement · facultatif</div>
    <div class="exo-tete">
      <div class="dessin">${illustration(ch.dessin, ch.nom, 78)}</div>
      <div class="texte"><h1>${esc(ch.nom)}</h1><div class="petit">${esc(ch.pourquoi)}. Ne compte pas dans ta progression.</div></div>
    </div>
    <div class="carte saisie">
      <div class="u-gras-700">Série ${Math.min(n + 1, ch.series)} sur ${ch.series}</div>
      <div class="u-t-20 u-gras-600">${esc(ch.consigne)}</div>
      <div class="petit">Sans forcer : tu dois finir en ayant chaud, pas fatigué.</div>
    </div>
    <div class="cases-series" style="grid-template-columns:repeat(${ch.series},minmax(0,1fr))">${cases}</div>
    <div class="pousse"></div>
    <div class="carte ligne u-ecart-12"><span class="mini-dessin">${illustration(premier.dessin, premier.nom, 40)}</span>
      <span class="pile u-ecart-2 u-flex-1"><span class="petit">Ensuite</span><span class="u-gras-600">${esc(premier.nom)}</span></span></div>
    <div class="pile u-ecart-6">
      <button class="btn-principal" data-action="chauffe-ok">Série ${n + 1} faite</button>
      <button class="btn-lien" data-action="chauffe-passer">Passer l'échauffement</button>
    </div>
  </main>`;
}

/**
 * Écran d'un exercice de musculation (délègue à ecranHaltero pour l'haltérophilie).
 * Disposition compacte : le poids et les répétitions se règlent directement ici,
 * les séries tiennent sur une ligne, et le bouton « Valider » reste visible.
 */
export function ecranExercice() {
  const e = exoCourant();
  const def = exo(e.exo);
  if (chauffeAFaire()) return ecranEchauffement();
  if (estHaltero(def)) return ecranHaltero(e, def);
  const fait = e.series.length;
  const total = e.cible.series;
  const pas = def.unite === 's' ? 5 : 1;

  // Réglage du poids : absent au poids du corps.
  const unite = def.materiel === 'halteres' ? 'par haltère · ' : '';
  const sousPoids = unite + (e.charge !== e.conseillee ? 'modifié pour cette séance' : e.raison);
  const poids = def.poidsDuCorps
    ? `<div class="reglage"><div class="centre"><div class="valeur petit-texte">Poids du corps</div><div class="petit">${esc(e.raison)}</div></div></div>`
    : `<div class="reglage">
        <button data-action="charge" data-d="-1" aria-label="Moins lourd">−</button>
        <div class="centre"><button class="valeur valeur-saisie ${e.charge == null ? 'petit-texte' : nb(e.charge).length >= 5 ? 'long' : ''}" data-action="saisie" data-quoi="charge" aria-label="Taper la charge : ${chargeTexte(e.charge, def)}" aria-live="polite">${e.charge == null ? 'À choisir' : `${nb(e.charge)}<span class="unite">kg</span>`}${ICONES.crayon}</button><div class="petit">${esc(sousPoids)}</div></div>
        <button data-action="charge" data-d="1" aria-label="Plus lourd">+</button>
      </div>`;

  // Une case par série : faite (avec son résultat), en cours, à venir.
  const cases = Array.from({ length: total }, (_, i) => {
    if (i < fait) {
      const sr = e.series[i];
      return `<div class="faite"><span>Série ${i + 1}</span><strong>${def.poidsDuCorps ? repsTexte(sr.reps, def) : `${nb(sr.charge)} × ${sr.reps}`}</strong></div>`;
    }
    return i === fait ? `<div class="encours"><span>Série ${i + 1}</span><strong>en cours</strong></div>`
      : `<div><span>Série ${i + 1}</span><strong>à venir</strong></div>`;
  }).join('');

  return `<main class="ecran">
    ${enteteSeance()}
    <div class="exo-tete">
      <div class="dessin">${illustration(def.dessin, def.nom, 78)}</div>
      <div class="texte">
        <h1>${esc(def.nom)}</h1>
        <div class="petit">${esc(def.conseil)}</div>
        ${blocNote(def)}
      </div>
    </div>
    ${blocAlerte(def)}
    ${blocReperes(def)}
    <div class="carte saisie">
      <div class="ligne"><div class="u-flex-1 u-gras-700">Série ${fait + 1} sur ${total}</div>
        <div class="petit">Objectif ${e.cible.repsMin} à ${e.cible.repsMax} ${def.unite === 's' ? 's' : 'reps'}</div></div>
      ${poids}
      <div class="trait"></div>
      <div class="reglage">
        <button data-action="reps" data-d="-${pas}" aria-label="Moins">−</button>
        <div class="centre"><div class="valeur" aria-live="polite">${repsTexte(e.reps, def)}</div><div class="petit">${def.unite === 's' ? 'secondes tenues' : 'répétitions faites'}</div></div>
        <button data-action="reps" data-d="${pas}" aria-label="Plus">+</button>
      </div>
    </div>
    <div class="cases-series" style="grid-template-columns:repeat(${Math.min(total, 6)},minmax(0,1fr))">${cases}</div>
    <div class="pousse"></div>
    <div class="pile u-ecart-6">
      ${fait === 0 ? lienMachinePrise() : ''}
      <button class="btn-principal" data-action="valider">Valider la série ${fait + 1}</button>
      <div class="ligne liens-series">
        <button class="btn-lien" data-action="retrait-serie" aria-label="Retirer une série" ${total > Math.max(1, fait + 1) ? '' : 'disabled'}>− Série</button>
        <button class="btn-lien" data-action="ajout-serie" aria-label="Ajouter une série">+ Série</button>
        <span class="u-flex-1"></span>
        <button class="btn-lien" data-action="options">Options</button>
      </div>
    </div>
  </main>`;
}

/**
 * Repères de l'exercice : la dernière série faite la dernière fois, et le record
 * (meilleure série de tout l'historique). Rien si l'exercice n'a jamais été fait.
 */
function blocReperes(def) {
  const passe = historiqueExo(d.historique, def.id);
  const derniere = passe[passe.length - 1];
  const serie = derniere && [...derniere.series].reverse().find((sr) => sr.reps > 0);
  const rec = records(d.historique)[def.id];
  if (!serie || !rec) return '';
  const texte = (sr) => (def.poidsDuCorps || !sr.charge ? repsTexte(sr.reps, def) : `${nb(sr.charge)} kg × ${sr.reps}`);
  const carte = (label, sr, date, cls = '') => `<div class="repere-exo ${cls}"><span class="label">${label}</span><strong>${texte(sr)}</strong><span class="petit">${ilYa(date)}</span></div>`;
  return `<div class="grille2 u-ecart-8">${carte('Dernière fois', serie, derniere.date)}${carte(`${ICONES.trophee} Record`, rec, rec.date, 'record')}</div>`;
}

/** Écran d'un mouvement d'haltérophilie : charges en % du record, réussi / raté. */
function ecranHaltero(e, def) {
  const fait = e.series.length;
  const total = e.cible.series;
  const reps = e.cible.repsMin;
  const charge = chargeSerie(e, fait);
  const record = d.records[def.id];
  const pcts = def.pcts.slice();
  while (pcts.length < total) pcts.push(pcts[pcts.length - 1]);
  const dec = d.haltero[def.id] || 0;
  const pct = pcts[Math.min(fait, pcts.length - 1)] + dec;
  const faites = e.series.map((sr, i) => `<div class="serie faite">${ICONES.coche}<div class="titre">Série ${i + 1} · ${nb(sr.charge)} kg</div><div class="petit u-t-14">${sr.reps} sur ${reps}</div></div>`).join('');
  const reste = total - fait - 1;
  const boutons = Array.from({ length: reps + 1 }, (_, n) => `<button class="${n === reps ? 'on' : ''}" data-action="valider-h" data-n="${n}">${n === reps && reps > 1 ? `${n} · toutes` : n}</button>`).join('');
  return `<main class="ecran theme-haltero">
    ${enteteSeance()}
    <h1>${esc(def.nom)}</h1>
    ${blocNote(def)}
    ${blocAlerte(def)}
    <div class="carte pile u-ecart-12 u-pad-16 u-rayon-18">
      <div class="ligne u-items-flex-end">
        <div class="pile u-flex-1 u-ecart-4">
          <div class="petit">Série ${fait + 1} sur ${total} · ${repsTexte(reps, def)}</div>
          <button class="chiffre lien-chiffre valeur-saisie" data-action="saisie" data-quoi="charge" aria-label="Taper la charge" style="font-size:${charge == null ? 30 : 52}px">${charge == null ? 'À choisir' : nb(charge) + ' kg'}${ICONES.crayon}</button>
        </div>
        ${record ? `<div class="pile u-items-flex-end u-ecart-4"><div class="chiffre u-t-28 u-c-accent">${nb(pct)} %</div><div class="petit u-t-12">de ton record ${nb(record)} kg</div></div>` : ''}
      </div>
      <div class="petit">${record ? `Montée en charge : ${pcts.map((x, i) => (i === fait ? `<strong class="u-c-texte">${nb(x + dec)} %</strong>` : `${nb(x + dec)} %`)).join(' · ')}` : esc(e.raison)}</div>
    </div>
    <div class="pile u-ecart-8">
      ${faites}
      ${reste > 0 ? `<div class="serie avenir"><div class="rond"></div><div class="titre">${reste > 1 ? `Séries ${fait + 2} à ${total}` : `Série ${total}`}</div><div class="u-t-14">à venir</div></div>` : ''}
    </div>
    <div class="carte illu u-pad-12">
      <div class="dessin u-l-88 u-h-88">${illustration(def.dessin, def.nom, 80)}</div>
      <div class="texte"><div class="label u-c-accent">Conseil</div><div>${esc(def.conseil)}</div></div>
    </div>
    <div class="pousse"></div>
    <div class="pile u-ecart-10">
      ${fait === 0 ? lienMachinePrise() : ''}
      <div class="u-t-14 u-gras-600 u-aligne-center">Combien de reps réussies sur ${reps}&nbsp;?</div>
      <div class="choix-reps" style="grid-template-columns:repeat(${reps + 1},minmax(0,1fr))">${boutons}</div>
      <div class="ligne u-justifie-space-between">
        <button class="btn-lien" data-action="ajout-serie">+ Ajouter une série</button>
        <button class="btn-lien" data-action="options">Poids · record</button>
      </div>
    </div>
  </main>`;
}

/** Lien « Machine prise ? », avant la première série d'un exercice. */
function lienMachinePrise() {
  return '<button class="btn-machine" data-action="changer-exo">Machine prise ? Changer d\'exercice</button>';
}

/** Actions des boutons de cet écran (attribut data-action dans le HTML). */
export const actions = {
  reprendre() {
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
    e.reps = Math.max(0, Math.min(600, e.reps + Number(el.dataset.d)));
    enregistrer();
  },
  charge(el) {
    const e = exoCourant();
    const def = exo(e.exo);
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
    enregistrer();
    ui.modalGardeScroll = true;
  },
  'ajout-serie'() {
    const e = exoCourant();
    e.cible.series += 1;
    if (e.plan) e.plan.push(e.plan[e.plan.length - 1]);
    enregistrer();
    toast(`Série ${e.cible.series} ajoutée`);
    return false;
  },
  'retrait-serie'() {
    const e = exoCourant();
    // On ne descend pas sous la série en cours (pour arrêter l'exercice : « Remplacer · passer »).
    if (e.cible.series <= Math.max(1, e.series.length + 1)) return false;
    e.cible.series -= 1;
    enregistrer();
    toast(`${e.cible.series} série${e.cible.series > 1 ? 's' : ''} prévue${e.cible.series > 1 ? 's' : ''}`);
    return false;
  },
  valider() { validerSerie(); return false; },
  'valider-h'(el) { validerSerie(Number(el.dataset.n)); return false; },
  options() { ui.modal = { type: 'options' }; },
  'changer-exo'() { ui.modal = { type: 'changer-exo' }; },
  'alerte-ok'(el) { delete d.alertes[el.dataset.id]; enregistrer(); toast('Alerte effacée'); },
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
