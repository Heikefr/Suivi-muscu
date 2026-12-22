// =====================================================================
// Séance Hyrox en cours
// ---------------------------------------------------------------------
// Écran de la séance, chronos (étape, repos, EMOM), passage d'une étape à l'autre
// et écran de fin. La séance en cours vit dans d.enCoursHyrox :
//   b = bloc courant, t = tour courant, e = étape courante.
// =====================================================================

import { vague } from '../animations.js';
import { ICONES, barre } from '../commun.js';
import { ecranHyrox, infosEtape, ligneEtape, partiesEtape } from './hyrox.js';
import { d, enregistrer, rendre, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { ajustement, ecrireTemps, reperesDepuisTest, seanceHyrox } from '../metier/hyrox.js';
import { dateLongue, esc, jourDe, mmss } from '../outils.js';
import { garderEcranAllume, libererEcran } from '../moteur/seance.js';

/** L'étape en cours. */
function etapeCourante() {
  const h = d.enCoursHyrox;
  return h.blocs[h.b].etapes[h.e];
}

/** L'étape d'après : { b, t, et }, ou null si c'était la dernière. */
function etapeSuivante() {
  const h = d.enCoursHyrox;
  let { b, t, e } = h;
  e++;
  if (e >= h.blocs[b].etapes.length) { e = 0; t++; }
  if (t >= h.blocs[b].tours) { t = 0; b++; }
  return b < h.blocs.length ? { b, t, et: h.blocs[b].etapes[e] } : null;
}

/**
 * La barre de la séance : un disque par tour ; pour un bloc à un seul tour (simulation…), un par étape hors repos ;
 * un seul pour l'échauffement et le retour au calme.
 */
function groupesHyrox() {
  const h = d.enCoursHyrox;
  return h.blocs.map((bloc, i) => {
    const annexe = bloc.nom === 'Échauffement' || bloc.nom === 'Retour au calme';
    const efforts = (n) => bloc.etapes.slice(0, n).filter((x) => !x.repos).length;
    const total = bloc.tours > 1 ? bloc.tours : annexe ? 1 : Math.max(1, efforts(bloc.etapes.length));
    const ici = i === h.b;
    const faits = i < h.b ? total : !ici ? 0 : bloc.tours > 1 ? h.t : annexe ? 0 : efforts(h.e);
    return { total, faits, ici };
  });
}

/** Annonce l'étape qui commence : « C'est reparti, Sled pull, 25 m, tour 2 sur 4 ». */
function annoncerEtape(haut) {
  const x = etapeSuivante();
  if (!x) { vague({ haut, titre: 'Bravo', bas: 'Séance finie', theme: 'theme-hyrox' }); return; }
  const [quantite, nom] = partiesEtape(x.et);
  const { tours } = d.enCoursHyrox.blocs[x.b];
  vague({ haut, titre: nom, bas: [quantite, tours > 1 ? `tour ${x.t + 1} sur ${tours}` : ''].filter(Boolean).join(', '), theme: 'theme-hyrox' });
}

/** Écran de la séance en cours : une étape à la fois, en très gros. */
export function ecranHyroxSeance() {
  const h = d.enCoursHyrox;
  const bloc = h.blocs[h.b];
  const et = etapeCourante();
  const infos = infosEtape(et, d.hyroxProfil?.reperes || {});
  const suivante = etapeSuivante();
  // Un disque de plus que la dernière fois : il arrive en glissant.
  const groupes = groupesHyrox();
  const poses = groupes.reduce((t, g) => t + g.faits, 0);
  const glisse = poses === ui.disquesHyrox + 1;
  ui.disquesHyrox = poses;
  const toursFaits = [];
  for (let t = 0; t < h.t; t++) {
    const tot = h.splits.filter((x) => x.b === h.b && x.t === t).reduce((s, x) => s + x.duree, 0);
    toursFaits.push(`tour ${t + 1} en ${mmss(tot)}`);
  }
  const libelle = et.repos ? 'Passer le repos' : et.auto && et.duree ? 'Étape suivante' : 'Étape terminée';
  const position = bloc.tours > 1 ? `${bloc.nom === 'Principal' || bloc.nom === 'Circuit' ? 'Tour' : `${bloc.nom}, tour`} ${h.t + 1} sur ${bloc.tours}` : bloc.nom;
  // Repos : le chrono est un disque qui se vide. Sinon : l'étape, puis le chrono en géant.
  const milieu = et.repos ? `<div class="chrono-h">
      <h1 class="u-t-28">Repos</h1>
      <div class="minuteur">
        <svg aria-hidden="true" viewBox="0 0 356 356" fill="none">
          <circle cx="178" cy="178" r="150" stroke="var(--creux)" stroke-width="52"></circle>
          <circle id="h-anneau" class="anneau" cx="178" cy="178" r="150" stroke="var(--accent)" stroke-width="52" stroke-dasharray="942.5 942.5"></circle>
          <circle cx="178" cy="178" r="163" stroke="#000" stroke-opacity=".16" stroke-width="2"></circle>
        </svg>
        <div class="centre"><div class="temps" id="h-temps" role="timer">0:00</div></div>
      </div>
      <div class="petit" id="h-sous">&nbsp;</div>
    </div>`
    : `<div class="etape-h">
      <div class="texte"><div class="tour">${esc(position)}</div><h1 class="${et.texte.length > 18 ? 'long' : ''}">${esc(et.texte)}</h1>${infos.map((x) => `<div class="petit">${esc(x)}</div>`).join('')}</div>
      ${illustration(et.dessin, et.texte, 156)}
    </div>
    ${et.conseil ? `<div class="petit">${esc(et.conseil)}</div>` : ''}
    <div class="chrono-h">
      <div class="temps-h" id="h-temps" role="timer">0:00</div>
      <div class="petit" id="h-sous">&nbsp;</div>
      ${toursFaits.length ? `<div class="petit">${toursFaits.slice(-3).join(', ')}</div>` : ''}
    </div>`;
  return `<main class="ecran seance-ecran theme-hyrox">
    <div class="entete-seance">
      <button class="btn-icone" data-action="quitter-h" aria-label="Quitter la séance">${ICONES.retour}</button>
      <button class="titre-seance" data-action="voir-etapes" aria-label="Toutes les étapes"><span>${esc(h.nom)}</span>${ICONES.bas}</button>
      <button class="btn-terminer" data-action="fin-h">Terminer</button>
    </div>
    ${barre(groupes, `data-action="voir-etapes" aria-label="${h.blocs.length > 1 ? `Bloc ${h.b + 1} sur ${h.blocs.length}` : 'Avancement'}"`, glisse)}
    ${milieu}
    ${h.pause ? '<div class="bandeau u-aligne-center">En pause</div>' : ''}
    <button class="suite-h" data-action="voir-etapes"><span>Ensuite</span><strong>${suivante ? esc(suivante.et.texte) : 'Fin de la séance'}</strong></button>
    <button class="btn-principal" data-action="${h.pause ? 'pause-toggle' : 'etape-ok'}">${h.pause ? 'Reprendre' : libelle}</button>
    <div class="liens-seance">
      <button class="btn-lien" data-action="pause-toggle">${h.pause ? 'Reprendre' : 'Pause'}</button>
      ${h.splits.length ? '<button class="btn-lien" data-action="etape-retour">Étape précédente</button>' : ''}
      ${et.repos ? '' : '<button class="btn-lien" data-action="etape-passer">Passer l\'étape</button>'}
    </div>
  </main>`;
}

/** Fenêtre « Toutes les étapes » : ce qui est fait (avec les temps), en cours, à venir. */
function fenetreEtapes() {
  const h = d.enCoursHyrox;
  const reperes = d.hyroxProfil?.reperes || {};
  return `<h2>Toutes les étapes</h2>
    ${h.blocs.map((bloc, b) => `<div class="bloc-seance"><div class="bloc-tete"><h2>${esc(bloc.nom)}</h2>${bloc.tours > 1 ? `<span>${b === h.b ? `tour ${h.t + 1} sur ${bloc.tours}` : `${bloc.tours} tours`}</span>` : ''}</div>
      ${bloc.etapes.map((e, i) => {
    const fini = b < h.b || (b === h.b && i < h.e);
    // Temps de l'étape : ceux du dernier tour fait.
    const sp = fini ? h.splits.findLast((x) => x.b === b && x.e === i) : null;
    return ligneEtape(e, reperes, fini ? 'faite' : b === h.b && i === h.e ? 'active' : '', sp ? (sp.passe ? 'passé' : mmss(sp.duree)) : null);
  }).join('')}</div>`).join('')}
    <button class="btn-principal" data-action="fermer">Fermer</button>`;
}

/** Temps laissé à la vague pour couvrir l'écran avant de passer à l'étape suivante (secondes). */
const TEMPS_VAGUE = 0.6;

// Chronos Hyrox : étape (chrono), repos et durées (compte à rebours), EMOM (minute par minute).
export function ticHyrox() {
  const h = d.enCoursHyrox;
  if (ui.ecran !== 'hyrox-seance' || !h) return;
  const temps = document.getElementById('h-temps');
  const sous = document.getElementById('h-sous');
  if (!temps) return;
  const maintenant = h.pause || Date.now();
  const el = (maintenant - h.debutEtape) / 1000;
  const total = mmss((maintenant - h.debut) / 1000);
  const et = etapeCourante();
  const visible = document.visibilityState === 'visible';
  /** Lance une annonce une seule fois par moment (`cle`), et seulement si ce moment vient d'arriver (`recent`). */
  const annoncer = (cle, recent, faire) => {
    if (h.signal === cle || h.pause) return;
    h.signal = cle;
    enregistrer();
    if (visible && recent) faire();
  };
  const cle = `fin-${h.b}-${h.t}-${h.e}`;
  const duree = et.repos || et.duree;
  const ecrire = (texte) => {
    temps.textContent = texte;
    temps.classList.toggle('heures', texte.length > 5 && temps.classList.contains('temps-h'));
  };
  if (duree) {
    const reste = duree - el;
    if (reste > 0) {
      ecrire(mmss(Math.ceil(reste)));
      sous.textContent = `${et.repos ? '' : 'restantes, '}total ${total}`;
      document.getElementById('h-anneau')?.setAttribute('stroke-dasharray', `${((942.5 * reste) / duree).toFixed(1)} 942.5`);
      return;
    }
    ecrire('0:00');
    document.getElementById('h-anneau')?.setAttribute('stroke-dasharray', '0 942.5');
    const sousLesYeux = visible && -reste < 3;
    // Passe tout seul à la suite : les étapes en durée d'un circuit (même téléphone verrouillé, les suivantes sont
    // rattrapées), et tous les repos qui finissent sous tes yeux. Sauf avant une étape chronométrée pour de vrai (séance test).
    if (!h.pause && (et.auto || (et.repos && sousLesYeux && !etapeSuivante()?.et.mesure))) {
      if (sousLesYeux) {
        annoncer(cle, true, () => annoncerEtape(et.repos ? "C'est reparti" : 'Ensuite'));
        if (-reste < TEMPS_VAGUE) return;
      }
      avancerHyrox(false, h.debutEtape + duree * 1000); // l'heure exacte de la fin, pas celle de l'animation
      return;
    }
    sous.textContent = `Terminé, touche le bouton pour continuer. Total ${total}`;
    annoncer(cle, sousLesYeux, () => annoncerEtape('Temps fini, ensuite'));
  } else if (et.emom) {
    const minute = Math.floor(el / 60) + 1;
    if (minute > et.emom) {
      ecrire('0:00');
      sous.textContent = `EMOM terminé, total ${total}`;
      annoncer(cle, el - et.emom * 60 < 3, () => annoncerEtape('EMOM fini, ensuite'));
    } else {
      ecrire(mmss(60 - (el % 60)));
      sous.textContent = `Minute ${minute} sur ${et.emom}, total ${total}`;
      if (minute > 1) annoncer(`emom-${h.b}-${h.t}-${h.e}-${minute}`, el % 60 < 3, () => vague({ haut: 'Nouvelle minute', titre: `Minute ${minute}`, bas: `sur ${et.emom}`, theme: 'theme-hyrox' }));
    }
  } else {
    ecrire(mmss(el));
    sous.textContent = `total ${total}`;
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
  ui.disquesHyrox = 0;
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
      return Array.from({ length: nbTours }, (_, t) => `<div><span>Tour ${t + 1}</span><span class="u-gras-700">${mmss(de.filter((x) => x.t === t).reduce((a, x) => a + x.duree, 0))}</span></div>`).join('');
    }
    return de.filter((x) => !x.repos).map((x) => `<div><span>${esc(x.texte)}</span><span class="u-gras-700">${x.passe ? 'passé' : mmss(x.duree)}</span></div>`).join('');
  }).join('');
  return `<main class="ecran theme-hyrox">
    <div class="pile u-ecart-6"><h1 class="u-t-44">${esc(s.nom)}</h1><div class="sur-titre">Séance terminée, ${dateLongue(s.date)}</div></div>
    ${(ui.finInfos || []).map((t) => `<div class="bandeau">${esc(t)}</div>`).join('')}
    <div class="chrono-h u-pad-24-0">
      <div class="temps-h ${s.hyrox.total >= 6000 ? 'heures' : ''}">${mmss(s.hyrox.total)}</div><div class="sur-titre">temps total</div>
    </div>
    <div class="pile">
      <div class="sur-titre">Comment était cette séance&nbsp;?</div>
      <div class="grille3 choix-ressenti">${btnR('facile', 'Facile')}${btnR('correct', 'Correct')}${btnR('dur', 'Dur')}</div>
      ${texteRessenti(s) ? `<div class="petit">${texteRessenti(s)}</div>` : ''}
    </div>
    <div class="liste-perf">${detail}</div>
    ${s.seance.startsWith('hyrox:circuit:') ? '<button class="btn-principal" data-action="onglet" data-id="seances">Retour à l\'accueil</button>'
    : '<button class="btn-principal" data-action="onglet" data-id="hyrox">Retour</button>'}
  </main>`;
}

/** Fenêtres de la séance Hyrox (voir fenetres.js). */
export const fenetres = {
  etapes: { theme: 'theme-hyrox', html: fenetreEtapes },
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
        <div>${faites} étape${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''}. Le reste n'est pas enregistré.</div>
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
  'voir-etapes'() { ui.modal = { type: 'etapes' }; },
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
