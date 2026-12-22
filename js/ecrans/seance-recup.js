// =====================================================================
// Séance de musculation : récupération et « Ma séance »
// ---------------------------------------------------------------------
// Minuteur de récup (juste à la seconde même après un verrouillage, retour automatique
// à l'exercice), ressenti, conseils et la suite : prochaine série, choix du prochain
// exercice en tuiles à la fin d'un exercice, ou propositions quand tout est fait.
// =====================================================================

import { ICONES, chargeTexte, cibleTexte, estHaltero, nomExo } from '../commun.js';
import { clignoter, d, enregistrer, toast, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { LIBELLES_ZONE, erreurAEviter } from '../metier/conseils.js';
import { EXERCICES, exo } from '../metier/donnees.js';
import { ajouterExo, allerExo, chargeSerie, exoCourant, ficheDe, finRecup, terminer } from '../moteur/seance.js';
import { aujourdhui, esc, mmss } from '../outils.js';
import { proposerEtirements } from './etirements.js';
import { resumeSeries } from './seance-fin.js';

/** Résumé d'une série prévue : « Série 2 sur 4 · 60 kg · 8 à 10 reps ». */
function texteSerieSuivante(e, def) {
  const charge = chargeSerie(e, e.series.length);
  const obj = e.cible.repsMin === e.cible.repsMax ? e.cible.repsMin : `${e.cible.repsMin} à ${e.cible.repsMax}`;
  return `Série ${e.series.length + 1} sur ${e.cible.series}${def.poidsDuCorps ? '' : ` · ${chargeTexte(charge, def)}`} · ${obj} ${def.unite === 's' ? 's' : 'reps'}`;
}

/**
 * Exercices à proposer quand tout est fait : même famille que la séance, pas encore faits,
 * et de préférence d'un groupe musculaire qui n'a pas encore travaillé.
 */
function suggestionsFin() {
  const ec = d.enCours;
  const dans = ec.exercices.map((x) => x.exo);
  const groupes = new Set(dans.map((id) => exo(id)?.groupe));
  const familles = new Set(dans.map((id) => exo(id)?.famille));
  return EXERCICES
    .filter((x) => familles.has(x.famille) && !dans.includes(x.id) && !d.exclus.includes(x.id) && x.type !== 'haltero')
    .sort((a, b) => (groupes.has(a.groupe) ? 1 : 0) - (groupes.has(b.groupe) ? 1 : 0))
    .slice(0, 3);
}

/** Écran de récupération : minuteur, ressenti, conseils, et la suite de la séance. */
export function ecranRecup() {
  const ec = d.enCours;
  const r = ec.recup;
  const exoFait = ec.exercices[r.exoIndex];
  const defFait = ficheDe(exoFait);
  const derSerie = exoFait.series[r.serieIndex];
  const e = exoCourant();
  const def = ficheDe(e);
  const theme = estHaltero(defFait) ? 'theme-haltero' : '';
  const btnR = (v, t) => `<button data-action="ressenti" data-v="${v}" class="${derSerie?.ressenti === v ? 'on' : ''}" aria-pressed="${derSerie?.ressenti === v}">${t}</button>`;
  const exoTermine = exoFait.series.length >= exoFait.cible.series;
  const alerte = d.alertes[defFait.id];
  const geneDuJour = alerte && alerte.date === aujourdhui();

  // Conseils : ceux de l'exercice de la prochaine série (le même, sauf après sa dernière série).
  const defConseil = r.finSeance ? defFait : def;
  const conseils = `<div class="carte pile u-ecart-8">
    <div class="sur-titre">Conseils · ${esc(defConseil.nom)}</div>
    <div class="u-t-15 u-interligne-1-45">${esc(defConseil.conseil)}</div>
    ${erreurAEviter(defConseil.id) ? `<div class="a-eviter"><strong>À éviter :</strong> ${esc(erreurAEviter(defConseil.id))}</div>` : ''}
  </div>`;

  // La suite : aperçu de la prochaine série, ou choix du prochain exercice, ou fin de séance.
  let suite;
  if (r.finSeance) {
    const sug = suggestionsFin();
    suite = `<div class="carte pile u-ecart-10">
      <div class="u-gras-700 u-t-16">Tous les exercices prévus sont faits</div>
      ${sug.length ? `<div class="petit">Tu as encore de l'énergie ? Enchaîne avec :</div>
      ${sug.map((x) => `<button class="choix u-hmin-56" data-action="ajouter-seance" data-id="${x.id}">
        <span class="mini-dessin">${illustration(x.dessin, x.nom, 40)}</span>
        <span><span class="nom u-t-15">${esc(x.nom)}</span><span class="petit">${esc(x.muscles)}</span></span>${ICONES.plus}</button>`).join('')}` : ''}
      <button class="btn-lien" data-action="ajout-seance">Choisir dans tous les exercices</button>
    </div>
    <button class="btn-principal" data-action="terminer-seance">Terminer la séance</button>`;
  } else if (exoTermine) {
    // Fin d'un exercice : on choisit le suivant pendant la récup (machine prise…).
    suite = `<div class="pile u-ecart-8">
      <h2 class="u-t-20">Choisis le suivant</h2>
      <div class="petit">Machine prise ? Touche un autre exercice. Sans choix, « Suivant » démarre à la fin de la récup.</div>
      ${tuilesSuivant(d.enCours.index)}
    </div>`;
  } else {
    suite = `<div class="carte ligne u-ecart-12 suite">
      <span class="mini-dessin">${illustration(def.dessin, def.nom, 40)}</span>
      <span class="pile u-ecart-2 u-flex-1">
        <span class="petit">${exoTermine ? 'Exercice suivant' : 'Ensuite'}</span>
        <span class="u-gras-600">${e === exoFait ? '' : `${esc(def.nom)} · `}${esc(texteSerieSuivante(e, def))}</span>
      </span>
    </div>`;
  }

  return `<main class="ecran ${theme} u-ecart-18">
    <div class="ligne">
      <div class="pile u-ecart-6 u-flex-1">
        <div class="sur-titre">${esc(defFait.nom)} · série ${r.serieIndex + 1} validée</div>
        <h1 class="u-t-26" id="recup-titre">Récupération</h1>
      </div>
      ${r.finSeance ? '' : '<button class="btn-terminer" data-action="fin-anticipee">Terminer</button>'}
      <button class="btn-icone" data-action="ma-seance" aria-label="Ma séance : tous les exercices">${ICONES.tuiles}</button>
    </div>
    <div class="minuteur">
      <svg aria-hidden="true" width="240" height="240" viewBox="0 0 240 240" fill="none">
        <circle cx="120" cy="120" r="106" stroke="var(--carte2)" stroke-width="12"></circle>
        <circle id="anneau" class="anneau" cx="120" cy="120" r="106" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="666 666" transform="rotate(-90 120 120)"></circle>
      </svg>
      <div class="centre" role="timer" aria-live="off">
        <div class="temps" id="temps">${mmss(r.duree)}</div>
        <div class="petit" id="temps-sous">sur ${mmss(r.duree)}</div>
      </div>
    </div>
    <div class="grille3">
      <button class="btn-secondaire" data-action="ajuster" data-d="-15">− 15 s</button>
      <button class="btn-secondaire" data-action="ajuster" data-d="15">+ 15 s</button>
      ${r.finSeance ? '<span></span>' : '<button class="btn-secondaire" data-action="fin-recup">Passer la récup</button>'}
    </div>
    ${exoTermine && !r.finSeance ? suite : ''}
    <div class="carte pile u-ecart-12 u-pad-16">
      <div class="u-t-15 u-gras-600">Comment était cette série&nbsp;?</div>
      <div class="grille3 choix-ressenti u-ecart-8">${btnR('facile', 'Facile')}${btnR('correct', 'Correct')}${btnR('dur', 'Dur')}</div>
      <div class="petit">Facultatif. Sert à ajuster le poids conseillé de la prochaine séance.</div>
      <button class="btn-lien lien-gene ${geneDuJour ? 'notee' : ''}" data-action="gene" data-id="${defFait.id}">${geneDuJour ? `Gêne notée ${esc(LIBELLES_ZONE[alerte.zone] || '')} · modifier` : 'Signaler une douleur ou une gêne'}</button>
    </div>
    ${exoTermine && !r.finSeance ? '' : suite}
    ${conseils}
  </main>`;
}

/**
 * Tuiles des exercices qui restent à faire, plus « Autre exercice » (tout le catalogue).
 * @param choisi  index de l'exercice marqué « Suivant » (-1 : aucun)
 */
export function tuilesSuivant(choisi, exclure = -1) {
  const ec = d.enCours;
  const tuiles = ec.exercices.map((x, i) => {
    const n = x.series.length;
    if (n >= x.cible.series || i === exclure) return '';
    const def = ficheDe(x);
    const reste = x.cible.series - n;
    const detail = `${reste} série${reste > 1 ? 's' : ''}${n ? ` restante${reste > 1 ? 's' : ''}` : ''} · ${x.cible.repsMin === x.cible.repsMax ? x.cible.repsMin : `${x.cible.repsMin} à ${x.cible.repsMax}`} ${def.unite === 's' ? 's' : 'reps'}`;
    return `<button class="tuile tuile-suivant ${i === choisi ? 'choisi' : ''}" data-action="choisir-suivant" data-i="${i}" aria-pressed="${i === choisi}">
      ${i === choisi ? '<span class="badge">Suivant</span>' : ''}
      <span class="dessin-tuile">${illustration(def.dessin, def.nom, 52)}</span>
      <span class="nom">${esc(def.nom)}</span>
      <span class="petit">${esc(detail)}</span>
    </button>`;
  }).join('');
  return `<div class="tuiles">
    ${tuiles}
    <button class="tuile ajout" data-action="ajout-seance"><span class="carre-plus">${ICONES.plus}</span><span class="nom">Autre exercice</span><span class="petit">dans tout le catalogue</span></button>
  </div>`;
}

/** Écran « Ma séance » : une tuile par exercice prévu, pour voir toute la séance et choisir le suivant. */
export function ecranMaSeance() {
  const ec = d.enCours;
  const faits = ec.exercices.filter((x) => x.series.length >= x.cible.series).length;
  const tuiles = ec.exercices.map((x, i) => {
    const def = ficheDe(x);
    const n = x.series.length;
    const total = x.cible.series;
    const etat = n >= total ? 'faite' : i === ec.index ? 'encours' : n ? 'entamee' : '';
    const badge = n >= total ? `${ICONES.coche} Fait` : i === ec.index ? 'En cours' : n ? `${n}/${total} séries` : 'À faire';
    const detail = n >= total ? resumeSeries(x.series, def) : `${cibleTexte(x.cible, def)}${def.poidsDuCorps || x.charge == null ? '' : ` · ${chargeTexte(chargeSerie(x, n), def)}`}`;
    return `<button class="tuile ${etat}" data-action="aller-exo" data-i="${i}" ${n >= total ? 'disabled' : ''}>
      <span class="badge">${badge}</span>
      <span class="dessin-tuile">${illustration(def.dessin, def.nom, 72)}</span>
      <span class="nom">${esc(def.nom)}</span>
      <span class="petit">${esc(detail)}</span>
      ${d.alertes[def.id] ? '<span class="gene-tuile">Gêne signalée</span>' : ''}
    </button>`;
  }).join('');
  return `<main class="ecran">
    <div class="ligne">
      <button class="btn-icone" data-action="retour-seance" aria-label="Retour">${ICONES.retour}</button>
      <div class="pile u-flex-1 u-ecart-2"><div class="sur-titre">${faits} exercice${faits > 1 ? 's' : ''} fait${faits > 1 ? 's' : ''} sur ${ec.exercices.length}</div><h1 class="u-t-26">Ma séance</h1></div>
    </div>
    <div class="petit">Touche un exercice pour le faire maintenant (machine prise, envie de changer l'ordre…).</div>
    <div class="tuiles">
      ${tuiles}
      <button class="tuile ajout" data-action="ajout-seance"><span class="carre-plus">${ICONES.plus}</span><span class="nom">Ajouter un exercice</span></button>
    </div>
    <div class="pousse"></div>
    <button class="btn-secondaire u-h-52" data-action="fin-anticipee">Terminer la séance maintenant</button>
  </main>`;
}

// Minuteur : calculé à partir de l'heure de fin, donc juste à la seconde même après un verrouillage.
export function tic() {
  const r = d.enCours?.recup;
  if (ui.ecran !== 'recup' || !r) return;
  const reste = (r.fin - Date.now()) / 1000;
  const temps = document.getElementById('temps');
  const sous = document.getElementById('temps-sous');
  const anneau = document.getElementById('anneau');
  const titre = document.getElementById('recup-titre');
  if (!temps) return;
  if (reste > 0) {
    temps.textContent = mmss(Math.ceil(reste));
    sous.textContent = `sur ${mmss(r.duree)}`;
    anneau.setAttribute('stroke-dasharray', `${(666 * reste) / r.duree} 666`);
    titre.textContent = 'Récupération';
  } else {
    temps.textContent = '0:00';
    const depuis = Math.floor(-reste);
    sous.textContent = depuis < 3 ? 'Récup terminée' : `terminée il y a ${depuis < 60 ? depuis + ' s' : mmss(depuis)}`;
    anneau.setAttribute('stroke-dasharray', '0 666');
    titre.textContent = 'Récup terminée';
    if (!r.flashe) {
      r.flashe = true;
      enregistrer();
      // Clignote seulement si la fin vient d'arriver sous tes yeux.
      if (depuis < 5 && document.visibilityState === 'visible') {
        clignoter();
      }
    }
    // Retour automatique à l'exercice (réglable) : 1 seconde après la fin, le temps de voir « 0:00 ».
    // Pas après la dernière série (l'écran propose la suite), ni pendant une saisie dans une fenêtre.
    if (d.recupAuto && !r.finSeance && !ui.modal && depuis >= 1) finRecup();
  }
}

/** Actions des boutons de cet écran (attribut data-action dans le HTML). */
export const actions = {
  ajuster(el) {
    const r = d.enCours.recup;
    const maintenant = Date.now();
    r.fin = Math.max(maintenant, r.fin) + Number(el.dataset.d) * 1000;
    if (r.fin < maintenant) r.fin = maintenant;
    if (r.fin > maintenant) r.flashe = false;
    enregistrer();
    tic();
    return false;
  },
  'fin-recup'() { finRecup(); return false; },
  ressenti(el) {
    const r = d.enCours.recup;
    const serie = d.enCours.exercices[r.exoIndex].series[r.serieIndex];
    serie.ressenti = serie.ressenti === el.dataset.v ? null : el.dataset.v;
    enregistrer();
  },
  gene(el) {
    const a = d.alertes[el.dataset.id];
    ui.modal = { type: 'gene', exo: el.dataset.id, zone: a?.date === aujourdhui() ? a.zone : null };
  },
  'ma-seance'() { ui.ecran = 'ma-seance'; window.scrollTo(0, 0); },
  'retour-seance'() { ui.ecran = d.enCours.recup ? 'recup' : 'exercice'; window.scrollTo(0, 0); },
  'aller-exo'(el) {
    allerExo(Number(el.dataset.i));
    ui.ecran = d.enCours.recup ? 'recup' : 'exercice';
    window.scrollTo(0, 0);
  },
  // Fin d'exercice (récup) ou « Machine prise » : l'exercice choisi devient le suivant.
  'choisir-suivant'(el) {
    allerExo(Number(el.dataset.i));
    if (ui.modal?.type === 'changer-exo') { ui.modal = null; window.scrollTo(0, 0); }
    ui.modalGardeScroll = true;
  },
  'ajout-seance'() { ui.modal = { type: 'ajout-seance' }; },
  'ajouter-seance'(el) {
    ajouterExo(el.dataset.id);
    ui.modal = null;
    ui.ecran = d.enCours.recup ? 'recup' : 'exercice';
    toast(`${nomExo(el.dataset.id)} ajouté`);
    window.scrollTo(0, 0);
    return false;
  },
  'terminer-seance'() { if (proposerEtirements()) return; terminer(); return false; },
};
