// =====================================================================
// Séance de musculation : récupération et « Ma séance »
// ---------------------------------------------------------------------
// Minuteur de récup (juste à la seconde même après un verrouillage, retour automatique
// à l'exercice), ressenti, conseils et la suite : prochaine série, choix du prochain
// exercice en tuiles à la fin d'un exercice, ou propositions quand tout est fait.
// =====================================================================

import { vague } from '../animations.js';
import { ICONES, chargeTexte, cibleTexte, estHaltero, nomExo } from '../commun.js';
import { d, enregistrer, toast, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { LIBELLES_ZONE, erreurAEviter } from '../metier/conseils.js';
import { EXERCICES, exo } from '../metier/donnees.js';
import { ajouterExo, allerExo, chargeSerie, exoCourant, ficheDe, finRecup, terminer } from '../moteur/seance.js';
import { aujourdhui, esc, mmss, nb } from '../outils.js';
import { proposerEtirements } from './etirements.js';
import { resumeSeries } from './seance-fin.js';

/** Charge et objectif de la prochaine série : « 22 kg × 8 à 10 », « 8 à 12 reps », « 30 à 45 s ». */
function objectifSerie(e, def) {
  const charge = def.poidsDuCorps ? null : chargeSerie(e, e.series.length);
  const n = e.cible.repsMin === e.cible.repsMax ? e.cible.repsMin : `${e.cible.repsMin} à ${e.cible.repsMax}`;
  return charge ? `${nb(charge)} kg × ${n}` : `${n} ${def.unite === 's' ? 's' : 'reps'}`;
}

/** Fin de la récup : la vague annonce la prochaine série (ou le prochain exercice). */
function annoncerSuite(r) {
  const e = exoCourant();
  const def = ficheDe(e);
  const theme = estHaltero(def) ? 'theme-haltero' : '';
  const haut = d.recupAuto ? "C'est reparti" : 'Récup terminée';
  const serie = `Série ${e.series.length + 1}`;
  if (r.finSeance) vague({ haut: 'Récup terminée', titre: 'Bravo', bas: 'Tous tes exercices sont faits', theme });
  else if (e === d.enCours.exercices[r.exoIndex]) vague({ haut, titre: serie, bas: objectifSerie(e, def), theme });
  else vague({ haut, titre: def.nom, bas: `${serie}, ${objectifSerie(e, def)}`, theme });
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
    <div class="u-gras-700 u-t-18">${esc(defConseil.nom)}</div>
    <div class="u-t-16 u-interligne-1-45">${esc(defConseil.conseil)}</div>
    ${erreurAEviter(defConseil.id) ? `<div class="a-eviter"><strong>À éviter :</strong> ${esc(erreurAEviter(defConseil.id))}</div>` : ''}
  </div>`;

  // La suite : aperçu de la prochaine série, ou choix du prochain exercice, ou fin de séance.
  let suite;
  if (r.finSeance) {
    const sug = suggestionsFin();
    suite = `<button class="btn-principal" data-action="terminer-seance">Terminer la séance</button>
    <div class="pile u-ecart-4">
      <h2>Tous les exercices sont faits</h2>
      ${sug.length ? `<div class="petit">Encore de l'énergie ? Enchaîne avec :</div>
      ${sug.map((x) => `<button class="choix" data-action="ajouter-seance" data-id="${x.id}">
        <span class="mini-dessin">${illustration(x.dessin, x.nom, 60)}</span>
        <span><span class="nom">${esc(x.nom)}</span><span class="petit">${esc(x.muscles)}</span></span>${ICONES.plus}</button>`).join('')}` : ''}
      <button class="btn-lien" data-action="ajout-seance">Choisir dans tous les exercices</button>
    </div>`;
  } else if (exoTermine) {
    // Fin d'un exercice : on choisit le suivant pendant la récup (machine prise…).
    suite = `<div class="pile">
      <h2>Choisis le suivant</h2>
      <div class="petit">Sans choix, « Suivant » démarre à la fin de la récup.</div>
      ${tuilesSuivant(d.enCours.index)}
    </div>`;
  } else {
    // Même exercice : « Série 3 » et son poids ; un autre (repris en route) : son nom.
    const meme = e === exoFait;
    const charge = def.poidsDuCorps ? null : chargeSerie(e, e.series.length);
    suite = `<div class="ensuite">
      <div class="pile u-ecart-6"><div class="sur-titre">Ensuite</div><div class="quoi ${meme ? '' : 'long'}">${meme ? `Série ${e.series.length + 1}` : esc(def.nom)}</div></div>
      <div class="quoi">${charge ? `${nb(charge)} kg` : `${e.cible.repsMin} ${def.unite === 's' ? 's' : 'reps'}`}</div>
    </div>`;
  }

  return `<main class="ecran ${theme}">
    <div class="ligne">
      <h1 class="u-flex-1 u-t-28" id="recup-titre">Récupération</h1>
      ${r.finSeance ? '' : '<button class="btn-terminer" data-action="fin-anticipee">Terminer</button>'}
      <button class="btn-icone" data-action="ma-seance" aria-label="Ma séance : tous les exercices">${ICONES.tuiles}</button>
    </div>
    <div class="minuteur ${exoTermine ? 'reduit' : ''}">
      <svg aria-hidden="true" viewBox="0 0 356 356" fill="none">
        <circle cx="178" cy="178" r="150" stroke="var(--creux)" stroke-width="52"></circle>
        <circle id="anneau" class="anneau" cx="178" cy="178" r="150" stroke="var(--accent)" stroke-width="52" stroke-dasharray="942.5 942.5"></circle>
        <circle cx="178" cy="178" r="163" stroke="#000" stroke-opacity=".16" stroke-width="2"></circle>
      </svg>
      <div class="centre" role="timer" aria-live="off">
        <div class="temps" id="temps">${mmss(r.duree)}</div>
        <div class="petit" id="temps-sous"></div>
      </div>
    </div>
    <div class="grille3">
      <button class="btn-secondaire" data-action="ajuster" data-d="-15">− 15 s</button>
      ${r.finSeance ? '<span></span>' : '<button class="btn-secondaire" data-action="fin-recup" aria-label="Passer la récup">Passer</button>'}
      <button class="btn-secondaire" data-action="ajuster" data-d="15">+ 15 s</button>
    </div>
    ${suite}
    <div class="pile">
      <div class="sur-titre">Comment était la série ${r.serieIndex + 1}${exoTermine ? ` de ${esc(defFait.nom)}` : ''}&nbsp;?</div>
      <div class="grille3 choix-ressenti">${btnR('facile', 'Facile')}${btnR('correct', 'Correct')}${btnR('dur', 'Dur')}</div>
      <div class="liens-seance">
        <button class="btn-lien" data-action="corriger-serie" data-e="${r.exoIndex}" data-i="${r.serieIndex}">Corriger la série</button>
        <button class="btn-lien lien-gene ${geneDuJour ? 'notee' : ''}" data-action="gene" data-id="${defFait.id}">${geneDuJour ? `Gêne notée ${esc(LIBELLES_ZONE[alerte.zone] || '')}` : 'Signaler une gêne'}</button>
      </div>
    </div>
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
    const detail = `${reste} série${reste > 1 ? 's' : ''}${n ? ` restante${reste > 1 ? 's' : ''}` : ''}, ${x.cible.repsMin === x.cible.repsMax ? x.cible.repsMin : `${x.cible.repsMin} à ${x.cible.repsMax}`} ${def.unite === 's' ? 's' : 'reps'}`;
    return `<button class="tuile tuile-suivant ${i === choisi ? 'choisi' : ''}" data-action="choisir-suivant" data-i="${i}" aria-pressed="${i === choisi}">
      ${i === choisi ? '<span class="badge">Suivant</span>' : ''}
      <span class="dessin-tuile">${illustration(def.dessin, def.nom, 72)}</span>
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
    const detail = n >= total ? resumeSeries(x.series, def) : `${cibleTexte(x.cible, def)}${def.poidsDuCorps || x.charge == null ? '' : `, ${chargeTexte(chargeSerie(x, n), def)}`}`;
    // Un exercice fini se touche aussi : ses séries peuvent être corrigées.
    return `<button class="tuile ${etat}" data-action="${n >= total ? 'series-faites' : 'aller-exo'}" data-i="${i}">
      <span class="badge">${badge}</span>
      <span class="dessin-tuile">${illustration(def.dessin, def.nom, 96)}</span>
      <span class="nom">${esc(def.nom)}</span>
      <span class="petit">${esc(detail)}</span>
      ${d.alertes[def.id] ? '<span class="gene-tuile">Gêne signalée</span>' : ''}
    </button>`;
  }).join('');
  return `<main class="ecran">
    <div class="ligne">
      <button class="btn-icone" data-action="retour-seance" aria-label="Retour">${ICONES.retour}</button>
      <h1 class="u-flex-1">Ma séance</h1>
      <span class="sur-titre">${faits} sur ${ec.exercices.length}</span>
    </div>
    <div class="petit">Touche un exercice pour le faire maintenant. Un exercice fini s'ouvre pour corriger une série.</div>
    <div class="tuiles">
      ${tuiles}
      <button class="tuile ajout" data-action="ajout-seance"><span class="carre-plus">${ICONES.plus}</span><span class="nom">Ajouter un exercice</span></button>
    </div>
    <div class="pousse"></div>
    <button class="btn-secondaire" data-action="fin-anticipee">Terminer la séance maintenant</button>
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
    sous.textContent = '';
    anneau.setAttribute('stroke-dasharray', `${((942.5 * Math.min(reste, r.duree)) / r.duree).toFixed(1)} 942.5`);
    titre.textContent = 'Récupération';
  } else {
    temps.textContent = '0:00';
    const depuis = Math.floor(-reste);
    sous.textContent = depuis < 3 ? '' : `finie depuis ${depuis < 60 ? depuis + ' s' : mmss(depuis)}`;
    anneau.setAttribute('stroke-dasharray', '0 942.5');
    titre.textContent = 'Récup terminée';
    if (!r.flashe) {
      r.flashe = true;
      enregistrer();
      // La vague ne passe que si la fin vient d'arriver sous tes yeux.
      if (depuis < 5 && document.visibilityState === 'visible') annoncerSuite(r);
    }
    // Retour automatique à l'exercice (réglable) : 1 seconde après la fin, quand la vague couvre l'écran.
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
