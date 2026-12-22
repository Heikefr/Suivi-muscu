// =====================================================================
// Point d'entrée de l'appli
// ---------------------------------------------------------------------
// Ce fichier fait le lien entre tout le reste :
//   1. rendre()  : choisit l'écran à afficher et redessine la page ;
//   2. les écouteurs : un clic sur un bouton [data-action="x"] lance actions.x ;
//   3. le démarrage : reprise d'une séance en cours, mise à jour hors ligne.
//
// Principe d'affichage : chaque écran est une fonction qui renvoie du HTML.
// Après chaque action, on redessine tout l'écran à partir des données (d)
// et de l'état d'affichage (ui). Simple, et suffisant pour une appli de cette taille.
// =====================================================================

import { fermerFenetre } from './animations.js';
import { ecranAccueil } from './ecrans/accueil.js';
import { actions as actionsCircuit, ecranCircuit } from './ecrans/circuit.js';
import { actions as actionsComposition, ecranComposer, ecranPerso, majPerso } from './ecrans/composition.js';
import { actions as actionsHyroxSeance, ecranHyroxFin, ecranHyroxSeance, ticHyrox } from './ecrans/hyrox-seance.js';
import {
  actions as actionsHyrox, ecranHyrox, ecranHyroxApercu, ecranHyroxLibre, ecranHyroxProfil,
} from './ecrans/hyrox.js';
import { actions as actionsPlanning } from './ecrans/planning.js';
import {
  actions as actionsProgression, ecranDetail, ecranExercices, ecranHistorique, ecranProgression, ecranRecords, majExos,
} from './ecrans/progression.js';
import { actions as actionsReglages, ecranReglages, importerFichier } from './ecrans/reglages.js';
import { actions as actionsExercice, ecranExercice } from './ecrans/seance-exercice.js';
import { actions as actionsFenetresSeance } from './ecrans/seance-fenetres.js';
import { actions as actionsFin, ecranFin } from './ecrans/seance-fin.js';
import { actions as actionsEtirements, ecranEtirements, ticEtirement } from './ecrans/etirements.js';
import { actions as actionsRecup, ecranMaSeance, ecranRecup, tic } from './ecrans/seance-recup.js';
import { d, definirRendu, donneesIllisibles, enregistrer, ui } from './etat.js';
import { listeFeuille, modalHtml } from './fenetres.js';
import { exo } from './metier/donnees.js';
import { completerProfil, formaterTemps, lireTemps, seanceHyrox } from './metier/hyrox.js';
import { nettoyer } from './metier/planning.js';
import { demanderPersistance } from './metier/stockage.js';
import { aujourdhui, esc, mmss } from './outils.js';
import { garderEcranAllume } from './moteur/seance.js';

const $app = document.getElementById('app');

/** Rang de chaque écran : plus grand = plus profond. Il donne le sens de l'animation d'arrivée. */
const RANGS = {
  accueil: 0, hyrox: 0, progression: 0, exercices: 0,
  reglages: 1, records: 1, historique: 1, detail: 1, composer: 1, perso: 1, circuit: 1, 'hyrox-libre': 1, 'hyrox-profil': 1,
  'hyrox-apercu': 2, exercice: 3, 'hyrox-seance': 3, recup: 4, 'ma-seance': 5, etirements: 5, fin: 6, 'hyrox-fin': 6,
};
/** Dernier écran dessiné, pour n'animer que les changements d'écran. */
let ecranAvant = null;
/** Dernier message affiché, pour ne pas le faire glisser à nouveau si l'écran est redessiné. */
let messageAvant = null;

/** Classe d'animation de l'écran qui arrive ('' si c'est le même, redessiné). */
function arrivee() {
  const avant = ecranAvant;
  ecranAvant = ui.ecran;
  if (!avant || avant === ui.ecran) return '';
  const ecart = RANGS[ui.ecran] - RANGS[avant];
  // Récup et exercice s'enchaînent sans arrêt : un simple fondu.
  const enchaine = [avant, ui.ecran].every((e) => e === 'recup' || e === 'exercice');
  return !ecart || enchaine ? 'entre-fondu' : ecart > 0 ? 'entre-avant' : 'entre-retour';
}

/** Redessine la page : l'écran courant, puis la fenêtre ouverte et le message éventuels. */
function rendre() {
  let html;
  if (ui.ecran === 'exercice' && d.enCours) html = ecranExercice();
  else if (ui.ecran === 'recup' && d.enCours?.recup) html = ecranRecup();
  else if (ui.ecran === 'ma-seance' && d.enCours) html = ecranMaSeance();
  else if (ui.ecran === 'composer' && ui.compo) html = ecranComposer();
  else if (ui.ecran === 'perso' && ui.perso) html = ecranPerso();
  else if (ui.ecran === 'etirements' && d.enCours && ui.etir) html = ecranEtirements();
  else if (ui.ecran === 'fin') html = ecranFin();
  else if (ui.ecran === 'progression') html = ecranProgression();
  else if (ui.ecran === 'exercices') html = ecranExercices();
  else if (ui.ecran === 'detail' && exo(ui.exoDetail)) html = ecranDetail();
  else if (ui.ecran === 'reglages') html = ecranReglages();
  else if (ui.ecran === 'records') html = ecranRecords();
  else if (ui.ecran === 'historique') html = ecranHistorique();
  else if (ui.ecran === 'hyrox-seance' && d.enCoursHyrox) html = ecranHyroxSeance();
  else if (ui.ecran === 'hyrox-fin') html = ecranHyroxFin();
  else if (ui.ecran === 'hyrox-profil') html = ecranHyroxProfil();
  else if (ui.ecran === 'hyrox-apercu' && seanceHyrox(ui.hyroxApercu)) html = ecranHyroxApercu();
  else if (ui.ecran === 'hyrox-libre') html = ecranHyroxLibre(true);
  else if (ui.ecran === 'circuit' && ui.circuit) html = ecranCircuit();
  else if (ui.ecran === 'hyrox' || ui.ecran === 'hyrox-seance') { ui.ecran = 'hyrox'; html = ecranHyrox(); }
  else { ui.ecran = 'accueil'; html = ecranAccueil(); }
  const voileAvant = $app.querySelector('.voile');
  const scrollFeuille = voileAvant?.querySelector('.feuille').scrollTop || 0;
  const classe = arrivee();
  if (classe) html = html.replace('<main class="ecran', `<main class="${classe} ecran`);
  if (voileAvant && !ui.modal) fermerFenetre(voileAvant);
  $app.innerHTML = html + modalHtml() + (ui.toast ? `<div class="toast ${ui.toast === messageAvant ? '' : 'neuf'}" role="status">${esc(ui.toast)}</div>` : '');
  messageAvant = ui.toast;
  ui.roule = null;
  const f = $app.querySelector('.feuille');
  if (f && !voileAvant) f.parentElement.classList.add('ouvre');
  if (f && ui.modalGardeScroll) f.scrollTop = scrollFeuille;
  ui.modalGardeScroll = false;
  // Fenêtre de saisie qui vient de s'ouvrir : le clavier s'ouvre tout de suite, valeur sélectionnée.
  if (ui.modal?.focus) {
    const champ = document.getElementById('saisie-valeur');
    if (champ) { champ.focus(); champ.select(); }
    ui.modal.focus = false;
  }
  // Retour à une liste : on retrouve l'endroit où l'on était (onglet Exercices).
  if (ui.restaurerScroll != null) { window.scrollTo(0, ui.restaurerScroll); ui.restaurerScroll = null; }
  if (ui.ecran === 'recup') tic();
  if (ui.ecran === 'hyrox-seance') ticHyrox();
  if (ui.ecran === 'etirements') ticEtirement();
}
definirRendu(rendre);

// Fait avancer les minuteurs (récup, Hyrox, étirements) 4 fois par seconde. Indispensable : sans cette ligne,
// l'affichage ne bougeait qu'à chaque toucher (bug de la 0.4 à la 0.6, testé par tests/e2e/minuteur.py).
setInterval(() => { tic(); ticHyrox(); ticEtirement(); }, 250);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    tic();
    ticHyrox();
    ticEtirement();
    garderEcranAllume();
  }
});

// ---------- Actions ----------

const actionsNavigation = {
  onglet(el) {
    ui.ecran = { seances: 'accueil', hyrox: 'hyrox', progression: 'progression', exercices: 'exercices' }[el.dataset.id] || 'accueil';
    if (ui.ecran === 'accueil') ui.semaine = 0;
    ui.modal = null;
    ui.planHyrox = null;
    window.scrollTo(0, 0);
  },
  ecran(el) { ui.ecran = el.dataset.id; ui.modal = null; window.scrollTo(0, 0); },
  fermer() { ui.modal = null; },
  voile(el, ev) { if (ev.target === el) ui.modal = null; else return false; },
};

const actions = {
  ...actionsNavigation, ...actionsComposition, ...actionsExercice, ...actionsRecup, ...actionsFin, ...actionsEtirements,
  ...actionsFenetresSeance, ...actionsProgression, ...actionsReglages, ...actionsHyrox, ...actionsHyroxSeance,
  ...actionsPlanning, ...actionsCircuit,
};

// Sans cet écouteur, Safari n'applique pas le léger enfoncement des boutons (:active).
$app.addEventListener('touchstart', () => {}, { passive: true });

$app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.tagName === 'INPUT' || el.disabled) return;
  const f = actions[el.dataset.action];
  if (!f) return;
  const res = f(el, ev);
  if (res instanceof Promise) return;
  if (res !== false) rendre();
});

// Touche « OK » du clavier dans une fenêtre de saisie : comme le bouton OK.
$app.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'saisie-valeur') {
    ev.preventDefault();
    document.querySelector('[data-action="saisie-ok"]')?.click();
  }
});

$app.addEventListener('input', (ev) => {
  const el = ev.target;
  if (ui.hp && el.dataset.repere) {
    // Le clavier à chiffres de l'iPhone n'a pas de « : » : il s'ajoute tout seul.
    const propre = formaterTemps(el.value);
    if (propre !== el.value) el.value = propre;
    ui.hp.reperes[el.dataset.repere] = el.value;
    const s = lireTemps(el.value);
    const span = document.getElementById(`al-${el.dataset.repere}`);
    if (span) span.textContent = s ? `${mmss(s / (el.dataset.repere === 'course10k' ? 10 : 2))} ${el.dataset.repere === 'course10k' ? '/km' : '/500 m'}` : (el.value ? 'mm:ss' : 'Je ne sais pas');
    return;
  }
  if (ui.hp && el.id === 'hp-date') { ui.hp.date = el.value; return; }
  if (ev.target.id === 'recherche' && ui.perso) {
    ui.perso.q = ev.target.value;
    majPerso();
  }
  // Recherche dans une fenêtre (choix d'exercice…) ou dans l'onglet Exercices : seule la liste change.
  if (el.id === 'recherche-feuille' && ui.modal) {
    ui.modal.q = el.value;
    const liste = document.getElementById('liste-feuille');
    if (liste) liste.innerHTML = listeFeuille(ui.modal);
  }
  if (el.id === 'recherche-exos') {
    ui.qExos = el.value;
    majExos();
  }
});

$app.addEventListener('change', (ev) => {
  const el = ev.target;
  if (ui.hp && el.id === 'hp-date') { ui.hp.date = el.value; rendre(); return; }
  if (el.dataset.action === 'importer' && el.files?.[0]) {
    importerFichier(el.files[0]);
    el.value = '';
  }
});

// ---------- Démarrage ----------

demanderPersistance();
nettoyer(d, aujourdhui());
if (completerProfil(d.hyroxProfil, aujourdhui())) enregistrer();
if (donneesIllisibles) ui.modal = { type: 'illisible' };
if (d.enCours) {
  ui.ecran = d.enCours.recup ? 'recup' : 'exercice';
  garderEcranAllume();
} else if (d.enCoursHyrox) {
  ui.ecran = 'hyrox-seance';
  garderEcranAllume();
}
rendre();

// ---------- Mise à jour ----------

/** Écrans où l'on compose quelque chose qui n'est pas encore enregistré : une mise à jour l'effacerait. */
const ECRANS_BROUILLON = ['composer', 'perso', 'circuit', 'hyrox-profil', 'etirements'];
/** Vrai si l'appli peut se recharger sans rien interrompre. */
const tranquille = () => !d.enCours && !d.enCoursHyrox && !ui.modal && !ECRANS_BROUILLON.includes(ui.ecran);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const dejaInstallee = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    // Une nouvelle version prête s'installe seule, sinon elle attend le prochain retour dans l'appli.
    const appliquer = () => { if (reg.waiting && navigator.serviceWorker.controller && tranquille()) reg.waiting.postMessage('activer'); };
    appliquer();
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed') appliquer(); });
    });
    // Vérifie s'il y a une mise à jour à chaque retour dans l'appli.
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      appliquer();
      reg.update().catch(() => {});
    });
  }).catch(() => {});
  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Première installation : rien à recharger, les fichiers sont déjà les bons.
    if (dejaInstallee && !recharge) { recharge = true; location.reload(); }
  });
}
