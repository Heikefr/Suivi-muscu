// =====================================================================
// Séance Hyrox en cours
// ---------------------------------------------------------------------
// Écran de la séance, chronos (étape, repos, EMOM), passage d'une étape à l'autre
// et écran de fin. La séance en cours vit dans d.enCoursHyrox :
//   b = bloc courant, t = tour courant, e = étape courante.
// =====================================================================

import { ICONES } from '../commun.js';
import { ecranHyrox, ligneEtape } from './hyrox.js';
import { clignoter, d, enregistrer, rendre, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import {
  ajustement, allureTexte, ecrireTemps, niveauCharges, noteCharge, reperesDepuisTest, seanceHyrox,
} from '../metier/hyrox.js';
import { dateLongue, esc, jourDe, mmss } from '../outils.js';
import { garderEcranAllume, libererEcran } from '../moteur/seance.js';

/** L'étape en cours. */
function etapeCourante() {
  const h = d.enCoursHyrox;
  return h.blocs[h.b].etapes[h.e];
}

/** Écran de la séance en cours. */
export function ecranHyroxSeance() {
  const h = d.enCoursHyrox;
  const bloc = h.blocs[h.b];
  const reperes = d.hyroxProfil?.reperes || {};
  const barres = h.blocs.map((b, i) => `<div class="${i < h.b ? 'fait' : i === h.b ? 'encours' : ''}" style="flex:${b.nom === 'Échauffement' || b.nom === 'Retour au calme' ? 1 : 3}"></div>`).join('');
  const et = etapeCourante();
  const lignes = bloc.etapes.map((e, i) => {
    if (i < h.e) {
      const sp = h.splits.find((x) => x.b === h.b && x.t === h.t && x.e === i);
      return ligneEtape(e, reperes, 'faite', sp ? (sp.passe ? 'passé' : mmss(sp.duree)) : '');
    }
    if (i === h.e) {
      return `<div class="etape active">
        <span class="mini-dessin">${illustration(e.dessin, e.texte, 40)}</span>
        <span class="txt"><span class="nom u-t-17">${esc(e.texte)}</span>
        ${[allureTexte(e, reperes), noteCharge(e, niveauCharges(d.hyroxProfil)), e.detail].filter(Boolean).map((x) => `<span class="petit">${esc(x)}</span>`).join('')}
        ${e.conseil ? `<span class="petit u-c-texte u-opacite-85">${esc(e.conseil)}</span>` : ''}</span>
      </div>`;
    }
    return ligneEtape(e, reperes, 'avenir');
  }).join('');
  const toursFaits = [];
  for (let t = 0; t < h.t; t++) {
    const tot = h.splits.filter((x) => x.b === h.b && x.t === t).reduce((s, x) => s + x.duree, 0);
    toursFaits.push(`tour ${t + 1} en ${mmss(tot)}`);
  }
  // Étape en durée d'un circuit : elle passe toute seule, le bouton permet d'avancer plus tôt.
  const libelle = et.auto && (et.repos || et.duree) ? (et.repos ? 'Passer le repos' : 'Étape suivante')
    : et.repos ? 'Repos terminé' : 'Étape terminée';
  return `<main class="ecran theme-hyrox">
    <div class="pile u-ecart-8">
      <div class="ligne u-ecart-8">
        <button class="btn-icone" data-action="quitter-h" aria-label="Quitter la séance">${ICONES.retour}</button>
        <div class="sur-titre u-flex-1">${esc(h.nom)}${h.blocs.length > 1 ? ` · bloc ${h.b + 1} sur ${h.blocs.length}` : ''}</div>
        <button class="btn-terminer" data-action="fin-h">Terminer</button>
      </div>
      <div class="barres-h">${barres}</div>
    </div>
    <div class="ligne u-items-baseline">
      <h1 class="u-flex-1 u-t-26">${esc(bloc.nom)}</h1>
      ${bloc.tours > 1 ? `<span class="u-t-15 u-gras-700 u-c-accent">Tour ${h.t + 1} sur ${bloc.tours}</span>` : ''}
    </div>
    <div class="pile u-items-center u-ecart-2 u-pad-4-0">
      <div class="temps-h" id="h-temps" role="timer">0:00</div>
      <div class="petit" id="h-sous">&nbsp;</div>
      ${toursFaits.length ? `<div class="petit">${toursFaits.join(' · ')}</div>` : ''}
    </div>
    <div class="pile u-ecart-8">${lignes}</div>
    <div class="pousse"></div>
    ${h.pause ? '<div class="bandeau u-aligne-center">En pause</div>' : ''}
    <button class="btn-principal u-h-64" data-action="${h.pause ? 'pause-toggle' : 'etape-ok'}">${h.pause ? 'Reprendre' : libelle}</button>
    <div class="ligne u-justifie-space-between">
      <button class="btn-lien" data-action="pause-toggle">${h.pause ? 'Reprendre' : 'Pause'}</button>
      ${h.splits.length ? '<button class="btn-lien" data-action="etape-retour">Étape précédente</button>' : ''}
      <button class="btn-lien" data-action="etape-passer">Passer l'étape</button>
    </div>
  </main>`;
}

// Chronos Hyrox : étape (chrono), repos et durées (compte à rebours), EMOM (minute par minute).
export function ticHyrox() {
  const h = d.enCoursHyrox;
  if (ui.ecran !== 'hyrox-seance' || !h) return;
  const temps = document.getElementById('h-temps');
  const sous = document.getElementById('h-sous');
  if (!temps) return;
  const maintenant = h.pause || Date.now();
  const el = (maintenant - h.debutEtape) / 1000;
  const total = (maintenant - h.debut) / 1000;
  const et = etapeCourante();
  const signal = (cle) => {
    if (h.signal === cle || h.pause) return;
    h.signal = cle;
    enregistrer();
    if (document.visibilityState === 'visible') clignoter();
  };
  if (et.repos || et.duree) {
    const reste = (et.repos || et.duree) - el;
    // Circuit : l'étape en durée passe toute seule à la suivante, à l'heure exacte où elle a fini
    // (même si le téléphone était verrouillé : les étapes suivantes sont rattrapées).
    if (et.auto && reste <= 0 && !h.pause) {
      // On avance d'abord, puis on clignote : redessiner avant d'avancer relancerait ce même passage.
      const vu = -reste < 3 && document.visibilityState === 'visible';
      avancerHyrox(false, h.debutEtape + (et.repos || et.duree) * 1000);
      if (vu && d.enCoursHyrox) clignoter();
      return;
    }
    if (reste > 0) {
      temps.textContent = mmss(Math.ceil(reste));
      sous.textContent = `${et.repos ? 'de repos' : 'restantes'} · total ${mmss(total)}`;
    } else {
      temps.textContent = '0:00';
      sous.textContent = `Terminé · touche le bouton pour continuer · total ${mmss(total)}`;
      signal(`fin-${h.b}-${h.t}-${h.e}`);
    }
  } else if (et.emom) {
    const minute = Math.floor(el / 60) + 1;
    if (minute > et.emom) {
      temps.textContent = '0:00';
      sous.textContent = `EMOM terminé · total ${mmss(total)}`;
      signal(`fin-${h.b}-${h.t}-${h.e}`);
    } else {
      temps.textContent = mmss(60 - (el % 60));
      sous.textContent = `Minute ${minute} sur ${et.emom} · total ${mmss(total)}`;
      if (minute > 1) signal(`emom-${h.b}-${h.t}-${h.e}-${minute}`);
    }
  } else {
    temps.textContent = mmss(el);
    sous.textContent = `total ${mmss(total)}`;
  }
}

/**
 * Démarre une séance Hyrox : on copie ses blocs pour qu'elle ne change pas en route.
 * S'il y en a déjà une en cours, elle n'est pas écrasée : on propose de la reprendre.
 * @param plan  séance prévue au planning qu'elle réalise (ou null)
 */
export function lancerSeanceHyrox({ id, nom, blocs, plan = null }) {
  if (d.enCoursHyrox) {
    ui.modal = { type: 'deja-en-cours', hyrox: true };
    rendre();
    return;
  }
  const maintenant = Date.now();
  d.enCoursHyrox = {
    id, nom, debut: maintenant, blocs: JSON.parse(JSON.stringify(blocs)),
    b: 0, t: 0, e: 0, debutEtape: maintenant, splits: [], pause: null, signal: null, plan,
  };
  ui.planHyrox = null;
  enregistrer();
  ui.ecran = 'hyrox-seance';
  garderEcranAllume();
  rendre();
  window.scrollTo(0, 0);
}

/** Démarre une séance type (plan ou libre). */
function demarrerHyrox(id) {
  const s = seanceHyrox(id);
  lancerSeanceHyrox({ id, nom: s.nom, blocs: s.blocs(s.fixe ? 0 : d.hyroxAjust[id] || 0), plan: ui.planHyrox || null });
}

/**
 * Note le temps de l'étape et passe à la suivante.
 * @param passe  étape sautée
 * @param quand  heure de fin de l'étape (par défaut : maintenant)
 */
function avancerHyrox(passe, quand = null) {
  const h = d.enCoursHyrox;
  const et = etapeCourante();
  const maintenant = quand ?? Date.now();
  h.splits.push({ b: h.b, t: h.t, e: h.e, texte: et.texte, duree: Math.round((maintenant - h.debutEtape) / 1000), passe: Boolean(passe), repos: Boolean(et.repos), mesure: et.mesure || null });
  h.e++;
  const bloc = h.blocs[h.b];
  if (h.e >= bloc.etapes.length) { h.e = 0; h.t++; }
  if (h.t >= bloc.tours) { h.t = 0; h.b++; }
  h.debutEtape = maintenant;
  h.signal = null;
  if (h.b >= h.blocs.length) { finirHyrox(); return; }
  enregistrer();
  rendre();
  window.scrollTo(0, 0);
}

/** Revient à l'étape précédente (appui de trop) : son chrono reprend comme si elle n'était pas finie. */
function revenirHyrox() {
  const h = d.enCoursHyrox;
  const x = h.splits.pop();
  if (!x) return;
  Object.assign(h, { b: x.b, t: x.t, e: x.e, signal: null });
  // Une étape qui passe toute seule repart du début, sinon elle repasserait aussitôt.
  h.debutEtape = etapeCourante().auto ? h.pause || Date.now() : h.debutEtape - x.duree * 1000;
  enregistrer();
}

/** Heure de fin d'une séance : maintenant, ou la fin de la dernière étape si la séance a été oubliée (plus d'1 h). */
function heureDeFin(h) {
  if (h.b >= h.blocs.length) return h.debutEtape; // toutes les étapes sont faites : heure de fin de la dernière
  if (h.pause) return h.pause;
  const maintenant = Date.now();
  const limite = Math.max(3600, 2 * (etapeCourante().duree || 0)) * 1000;
  return maintenant - h.debutEtape > limite ? h.debutEtape : maintenant;
}

/** Clôt la séance et l'enregistre ; une séance test met aussi à jour les repères. */
function finirHyrox() {
  const h = d.enCoursHyrox;
  const fin = heureDeFin(h);
  ui.modal = null; // la fenêtre « Quitter » ou « Terminer » pouvait être ouverte
  ui.finInfos = [];
  // Séance test : les temps mesurés deviennent les repères.
  const mesures = {};
  for (const x of h.splits) if (x.mesure && !x.passe) mesures[x.mesure] = x.duree;
  if (Object.keys(mesures).length) {
    const r = reperesDepuisTest(mesures);
    d.hyroxProfil = d.hyroxProfil || { mode: 'libre', reperes: {}, hyroxParSemaine: 2 };
    d.hyroxProfil.reperes = { ...(d.hyroxProfil.reperes || {}), ...r };
    if (r.course10k) ui.finInfos.push(`10 km estimé à ${ecrireTemps(r.course10k)} (${mmss(r.course10k / 10)} /km)`);
    if (r.ski1k) ui.finInfos.push(`SkiErg : ${mmss(r.ski1k / 2)} /500 m`);
    if (r.rameur1k) ui.finInfos.push(`Rameur : ${mmss(r.rameur1k / 2)} /500 m`);
  }
  const s = {
    id: `h${h.debut}`, date: jourDe(h.debut), debut: h.debut, fin, seance: `hyrox:${h.id}`, nom: h.nom, exercices: [],
    hyrox: { total: Math.round((fin - h.debut) / 1000), splits: h.splits, ressenti: null, ajustAvant: d.hyroxAjust[h.id] || 0 },
  };
  if (h.plan) s.plan = h.plan;
  d.historique.push(s);
  d.enCoursHyrox = null;
  libererEcran();
  enregistrer();
  ui.ecran = 'hyrox-fin';
  ui.finId = s.id;
  rendre();
  window.scrollTo(0, 0);
}

/** Effet du ressenti sur la prochaine fois ; '' pour un circuit libre ou une séance qui ne change jamais. */
function texteRessenti(s) {
  const type = seanceHyrox(s.seance.slice(6));
  if (!type || type.fixe) return '';
  const pas = type.pasMinutes ? `${type.pasMinutes} min` : 'un tour';
  return `Facile : ${pas} de plus la prochaine fois. Dur : ${pas} de moins.`;
}

/** Écran de fin : temps total, détail et ressenti. */
export function ecranHyroxFin() {
  const s = d.historique.find((x) => x.id === ui.finId);
  if (!s?.hyrox) { ui.ecran = 'hyrox'; return ecranHyrox(); }
  const sp = s.hyrox.splits;
  const btnR = (v, t) => `<button data-action="ressenti-h" data-v="${v}" class="${s.hyrox.ressenti === v ? 'on' : ''}" aria-pressed="${s.hyrox.ressenti === v}">${t}</button>`;
  // Temps par tour des blocs à plusieurs tours, détail par étape sinon.
  const blocs = [...new Set(sp.map((x) => x.b))];
  const detail = blocs.map((b) => {
    const de = sp.filter((x) => x.b === b);
    const nbTours = Math.max(...de.map((x) => x.t)) + 1;
    if (nbTours > 1) {
      return Array.from({ length: nbTours }, (_, t) => `<div><span>Tour ${t + 1}</span><span class="petit u-t-14">${mmss(de.filter((x) => x.t === t).reduce((a, x) => a + x.duree, 0))}</span></div>`).join('');
    }
    return de.filter((x) => !x.repos).map((x) => `<div><span>${esc(x.texte)}</span><span class="petit u-t-14">${x.passe ? 'passé' : mmss(x.duree)}</span></div>`).join('');
  }).join('');
  return `<main class="ecran theme-hyrox">
    <div class="pile u-ecart-6"><div class="sur-titre">${esc(s.nom)} · ${dateLongue(s.date)}</div><h1>Séance terminée</h1></div>
    ${(ui.finInfos || []).map((t) => `<div class="bandeau">${esc(t)}</div>`).join('')}
    <div class="carte pile u-items-center u-ecart-2 u-pad-18">
      <div class="petit">Temps total</div><div class="temps-h">${mmss(s.hyrox.total)}</div>
    </div>
    <div class="carte pile u-ecart-12 u-pad-16">
      <div class="u-t-15 u-gras-600">Comment était cette séance&nbsp;?</div>
      <div class="grille3 choix-ressenti u-ecart-8">${btnR('facile', 'Facile')}${btnR('correct', 'Correct')}${btnR('dur', 'Dur')}</div>
      ${texteRessenti(s) ? `<div class="petit">${texteRessenti(s)}</div>` : ''}
    </div>
    <div class="carte liste-perf">${detail}</div>
    ${s.seance.startsWith('hyrox:circuit:') ? '<button class="btn-principal" data-action="onglet" data-id="seances">Retour à l\'accueil</button>'
    : '<button class="btn-principal" data-action="onglet" data-id="hyrox">Retour</button>'}
  </main>`;
}

/** Fenêtres de la séance Hyrox (voir fenetres.js). */
export const fenetres = {
  'quitter-h': {
    theme: 'theme-hyrox',
    html: () => `<h2>Quitter la séance&nbsp;?</h2>
      <button class="btn-secondaire" data-action="pause-h">Revenir plus tard (garder en cours)</button>
      ${d.enCoursHyrox.splits.length ? '<button class="btn-secondaire" data-action="terminer-h">Terminer et enregistrer</button>' : ''}
      <button class="btn-secondaire btn-danger" data-action="abandonner-h">Abandonner sans enregistrer</button>
      <button class="btn-principal" data-action="fermer">Continuer la séance</button>`,
  },
  // Partir avant la fin : les étapes faites sont enregistrées, le reste ignoré.
  'fin-h': {
    theme: 'theme-hyrox',
    html: () => {
      const faites = d.enCoursHyrox.splits.filter((x) => !x.repos && !x.passe).length;
      return faites ? `<h2>Terminer la séance&nbsp;?</h2>
        <div class="u-t-15">${faites} étape${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''}. Le reste n'est pas enregistré.</div>
        <button class="btn-principal" data-action="terminer-h">Terminer et enregistrer</button>
        <button class="btn-secondaire" data-action="fermer">Continuer la séance</button>`
        : `<h2>Aucune étape faite</h2>
        <div class="petit">Il n'y a rien à enregistrer pour l'instant.</div>
        <button class="btn-secondaire btn-danger" data-action="abandonner-h">Arrêter sans enregistrer</button>
        <button class="btn-principal" data-action="fermer">Continuer la séance</button>`;
    },
  },
};

/** Moment du dernier changement d'étape à la main (horloge interne, insensible aux changements d'heure). */
let dernierAppui = -Infinity;
/** Change d'étape, sauf si c'est un double appui (doigts humides, geste trop vif) : le deuxième est ignoré. */
function changerEtape(passe) {
  if (performance.now() - dernierAppui < 700) return;
  dernierAppui = performance.now();
  if (d.enCoursHyrox.pause) actions['pause-toggle']();
  avancerHyrox(passe);
}

/** Actions des boutons de ce fichier (attribut data-action dans le HTML). */
export const actions = {
  'go-hyrox'(el) { demarrerHyrox(el.dataset.id); return false; },
  'reprendre-h'() {
    ui.modal = null;
    if (d.enCoursHyrox.pause) actions['pause-toggle']();
    ui.ecran = 'hyrox-seance';
    garderEcranAllume();
    window.scrollTo(0, 0);
  },
  'etape-ok'() { changerEtape(false); return false; },
  'etape-retour'() { revenirHyrox(); },
  'etape-passer'() { changerEtape(true); return false; },
  'pause-toggle'() {
    const h = d.enCoursHyrox;
    if (h.pause) {
      const decalage = Date.now() - h.pause;
      h.debut += decalage;
      h.debutEtape += decalage;
      h.pause = null;
    } else h.pause = Date.now();
    enregistrer();
  },
  'quitter-h'() { ui.modal = { type: 'quitter-h' }; },
  'fin-h'() { ui.modal = { type: 'fin-h' }; },
  // « Revenir plus tard » : le chrono s'arrête, « Reprendre » le relance.
  'pause-h'() {
    ui.modal = null;
    if (!d.enCoursHyrox.pause) actions['pause-toggle']();
    ui.ecran = 'hyrox';
    libererEcran();
  },
  'terminer-h'() { ui.modal = null; finirHyrox(); return false; },
  'abandonner-h'() {
    d.enCoursHyrox = null;
    libererEcran();
    enregistrer();
    ui.modal = null;
    ui.ecran = 'hyrox';
  },
  'ressenti-h'(el) {
    const s = d.historique.find((x) => x.id === ui.finId);
    s.hyrox.ressenti = s.hyrox.ressenti === el.dataset.v ? null : el.dataset.v;
    const id = s.seance.slice(6);
    // Un circuit libre garde ses tours, comme les séances types fixes (simulations, test…).
    const type = seanceHyrox(id);
    if (type && !type.fixe) d.hyroxAjust[id] = s.hyrox.ressenti ? ajustement(s.hyrox.ajustAvant, s.hyrox.ressenti) : s.hyrox.ajustAvant;
    enregistrer();
  },
};
