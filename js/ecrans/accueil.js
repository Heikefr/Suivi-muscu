// =====================================================================
// Écran d'accueil : « Ma semaine »
// ---------------------------------------------------------------------
// De haut en bas :
//   1. la semaine, dessinée comme une barre d'haltères : disque plein = séance faite
//      (gris = muscu, jaune = Hyrox), disque vide = prévue, pointillé = prévue mais pas faite.
//      Toucher un jour l'ouvre (résumé, planning). Les flèches passent aux semaines voisines ;
//   2. la grande carte : la séance en cours, sinon celle prévue aujourd'hui, sinon la conseillée ;
//   3. toutes les séances : Push, Pull, Jambes, Perso, Hyrox, Circuit libre ;
//   4. « Mes séances enregistrées », puis les rappels (installation, sauvegarde).
// =====================================================================

import { silhouetteMuscles } from '../carte-muscles.js';
import { ICONES, grandeCarte, nav, pastille, visuelDessin } from '../commun.js';
import { d, ui } from '../etat.js';
import { rappelSauvegarde } from '../metier/bilan.js';
import { SEANCES, exo, seance } from '../metier/donnees.js';
import { joursRestants, station } from '../metier/hyrox.js';
import { categorie, cleDeSeance, etatSemaine, joursDe, lundiDe } from '../metier/planning.js';
import { derniereFois, prochaineSeance, resumeSeance } from '../moteur/composition.js';
import { ajouterJours, aujourdhui, dateCourte, esc } from '../outils.js';
import { dessinHyrox, resumeHyrox } from './hyrox.js';
import { nomCle } from './planning.js';

const INITIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
/** Silhouette de la grande carte : la vue et les muscles de chaque séance (3 = le plus travaillé). */
const MUSCLES_SEANCE = {
  push: { vue: 'face', niveaux: { Pecs: 3, 'Épaules': 2, Triceps: 2 } },
  pull: { vue: 'dos', niveaux: { Dos: 3, 'Trapèzes': 2, 'Épaules': 1, Lombaires: 1 } },
  jambes: { vue: 'face', niveaux: { Quadriceps: 3, Adducteurs: 1, Tibias: 2 }, bas: true },
};

/** Libellé de la semaine affichée : « Cette semaine », « Semaine prochaine »… */
function nomSemaine(decalage, lundi) {
  if (decalage === 0) return 'Cette semaine';
  if (decalage === 1) return 'Semaine prochaine';
  if (decalage === -1) return 'Semaine dernière';
  return `Semaine du ${dateCourte(lundi)}`;
}

/** « 1 faite et 3 prévues », « 2 faites, 1 pas faite »… pour la semaine affichée ; '' si elle est vide. */
function bilanSemaine(etat) {
  const jours = Object.values(etat);
  const faites = jours.reduce((t, j) => t + j.faites.length, 0);
  const compte = (statut) => jours.reduce((t, j) => t + j.prevus.filter((p) => p.statut === statut).length, 0);
  const s = (n) => (n > 1 ? 's' : '');
  const mots = [[faites, 'faite'], [compte('prevue'), 'prévue'], [compte('pas-faite'), 'pas faite']]
    .filter(([n]) => n).map(([n, mot]) => `${n} ${mot}${s(n)}`);
  return mots.length > 1 ? `${mots.slice(0, -1).join(', ')} et ${mots[mots.length - 1]}` : mots.join('');
}

/** Les disques d'un jour : un par univers (muscu, Hyrox), faits d'abord, sinon prévus, sinon pas faits. */
function disquesJour({ faites, prevus }) {
  const fait = new Set(faites.map((s) => categorie(cleDeSeance(s))));
  const prevu = new Set(prevus.filter((p) => p.statut === 'prevue').map((p) => categorie(p.cle)));
  const disques = ['muscu', 'hyrox'].flatMap((u) => (fait.has(u) ? [u] : prevu.has(u) ? [`prevu-${u}`] : []));
  if (!disques.length) disques.push(prevus.some((p) => p.statut === 'pas-faite') ? 'pas-faite' : '');
  return disques.map((c) => `<span class="disque ${c} ${disques.length > 1 ? 'double' : ''}"></span>`).join('');
}

/** La semaine, avec les séances faites et prévues. */
function barreSemaine(lundi, etat) {
  const auj = aujourdhui();
  const decalage = ui.semaine || 0;
  const jours = joursDe(lundi).map((date, i) => {
    const { faites, prevus } = etat[date];
    const n = Number(date.slice(8));
    const dit = [
      ...faites.map((s) => `${s.nom || s.seance} faite`),
      ...prevus.filter((p) => p.statut !== 'faite').map((p) => `${nomCle(p.cle)} ${p.statut === 'pas-faite' ? 'pas faite' : 'prévue'}`),
    ].join(', ') || 'rien';
    return `<button class="jour ${date === auj ? 'auj' : ''}" data-action="jour" data-date="${date}" aria-label="${JOURS[i]} ${n} : ${esc(dit)}">
      <span class="case-jour">${disquesJour(etat[date])}</span><span>${INITIALES[i]} ${n}</span></button>`;
  }).join('');
  const bilan = bilanSemaine(etat);
  return `<div class="ligne nav-semaine">
      <button class="btn-icone" data-action="semaine" data-d="-1" aria-label="Semaine précédente">${ICONES.gauche}</button>
      <span><strong>${nomSemaine(decalage, lundi)}</strong>${bilan ? `, ${bilan}` : ''}</span>
      <button class="btn-icone" data-action="semaine" data-d="1" aria-label="Semaine suivante" ${decalage >= 4 ? 'disabled' : ''}>${ICONES.droite}</button>
    </div>
    <div class="semaine">${jours}</div>`;
}

// ---------- La grande carte ----------

/** Corps humain avec les muscles de la séance en rouge (Push, Pull, Jambes). */
function visuelMuscles(id) {
  const m = MUSCLES_SEANCE[id];
  return m ? `<span class="visuel corps ${m.bas ? 'bas' : ''}">${silhouetteMuscles(m.vue, m.niveaux)}</span>` : '';
}

/** Séances en cours (muscu ou Hyrox) : les reprendre passe avant tout. */
function cartesEnCours() {
  let html = '';
  if (d.enCours) {
    const n = d.enCours.exercices.reduce((t, e) => t + e.series.length, 0);
    html += grandeCarte({
      univers: 'muscu', quand: 'Séance en cours', titre: d.enCours.nom || seance(d.enCours.seance)?.nom || 'Séance',
      sous: `${n} série${n > 1 ? 's' : ''} validée${n > 1 ? 's' : ''}`, bouton: 'Reprendre', attrs: 'data-action="reprendre"',
      visuel: visuelMuscles(d.enCours.seance),
    });
  }
  if (d.enCoursHyrox) {
    const h = d.enCoursHyrox;
    html += grandeCarte({
      univers: 'hyrox', quand: 'Séance en cours', titre: h.nom, bouton: 'Reprendre', attrs: 'data-action="reprendre-h"',
      visuel: visuelDessin(h.blocs[h.b]?.etapes[h.e]?.dessin, h.nom),
    });
  }
  return html;
}

/** Grande carte d'une séance prévue aujourd'hui. */
function cartePrevue(p, date) {
  const base = { univers: categorie(p.cle), quand: 'Prévue aujourd\'hui', titre: nomCle(p.cle), bouton: 'Commencer', attrs: `data-action="demarrer-prevu" data-date="${date}" data-id="${esc(p.id)}"` };
  if (seance(p.cle)) return grandeCarte({ ...base, sous: resumeSeance(p.cle, p.compo), visuel: visuelMuscles(p.cle) });
  if (p.cle === 'hyrox') {
    const r = resumeHyrox();
    return grandeCarte({ ...base, titre: r.titre || 'Hyrox', visuel: r.id ? visuelDessin(dessinHyrox(r.id), r.titre) : '' });
  }
  if (p.cle.startsWith('circuit:')) {
    const c = d.circuits.find((x) => `circuit:${x.id}` === p.cle);
    return grandeCarte({ ...base, sous: c ? `Circuit de ${c.tours} tour${c.tours > 1 ? 's' : ''}` : '', visuel: c?.etapes[0] ? visuelDessin(station(c.etapes[0].type)?.dessin, c.nom) : '' });
  }
  const s = d.seancesPerso.find((x) => `perso:${x.id}` === p.cle);
  const premier = s && exo(s.exercices[0]);
  return grandeCarte({ ...base, sous: s ? `${s.exercices.length} exercice${s.exercices.length > 1 ? 's' : ''}` : '', visuel: premier ? visuelDessin(premier.dessin, premier.nom) : '' });
}

/** Ce qu'il y a à faire maintenant : séance en cours, prévue aujourd'hui, ou conseillée. */
function aFaire(etat) {
  const auj = aujourdhui();
  const enCours = cartesEnCours();
  const prevus = (etat[auj]?.prevus || []).filter((p) => p.statut === 'prevue');
  let carte = enCours;
  if (!enCours && prevus.length) carte = cartePrevue(prevus.shift(), auj);
  else if (!enCours) {
    const id = prochaineSeance();
    carte = grandeCarte({
      univers: 'muscu', quand: 'Conseillée', titre: seance(id).nom, sous: resumeSeance(id), bouton: 'Commencer',
      attrs: `data-action="composer" data-id="${id}"`, visuel: visuelMuscles(id),
    });
  }
  // Les autres séances prévues aujourd'hui, en lignes sous la grande carte.
  const lignes = prevus.map((p) => {
    const u = categorie(p.cle);
    const occupe = u === 'muscu' ? d.enCours : d.enCoursHyrox;
    return `<div class="ligne"><span class="repere-disque vide ${u}"></span>
      <span class="pile u-ecart-2 u-flex-1"><span class="u-gras-700 u-t-18">${esc(nomCle(p.cle))}</span><span class="petit">Aussi prévue aujourd'hui</span></span>
      <button class="btn-demarrer ${u}" data-action="demarrer-prevu" data-date="${auj}" data-id="${esc(p.id)}" ${occupe ? 'disabled' : ''}>Démarrer</button></div>`;
  }).join('');
  return `<div class="aujourdhui">${carte}${lignes}</div>`;
}

// ---------- Les autres séances ----------

/** « il y a 6 jours » → « il y a 6 j » : tient dans une petite tuile. */
const court = (t) => t.replace(' jours', ' j').replace('jamais faite', 'jamais').replace("aujourd'hui", 'ce jour');

/** Petite tuile de musculation. */
function tuileMuscu(attrs, nom, sous, icone) {
  return `<button class="tuile-a" ${attrs} ${d.enCours ? 'disabled' : ''}>${icone}<span class="bas"><span class="titre">${nom}</span><span class="sous">${sous}</span></span></button>`;
}

/** Tuile Hyrox : `haut` = petite ligne du dessus, à gauche et à droite. */
function tuileHyrox({ attrs, haut, droite = '', titre, off = false, sombre = false }) {
  return `<button class="tuile-a ${sombre ? 'hyrox-sombre' : 'hyrox'}" ${attrs} ${off ? 'disabled' : ''}>
    <span class="haut"><span>${haut}</span><span>${droite}</span></span><span class="titre">${esc(titre)}</span></button>`;
}

/** Selon le profil : la prochaine séance du plan, la séance libre suggérée, ou le profil à créer. */
function tuilePlanHyrox() {
  const r = resumeHyrox();
  const p = d.hyroxProfil;
  const j = p?.mode === 'competition' && p.date ? joursRestants(p.date, aujourdhui()) : null;
  const droite = j == null ? '' : j <= 0 ? 'Jour J' : `J-${j}`;
  switch (r.etat) {
    case 'sans-profil': return tuileHyrox({ attrs: 'data-action="hyrox-profil"', haut: 'Hyrox', titre: 'Crée ton profil' });
    case 'plan': return tuileHyrox({ attrs: `data-action="hyrox-apercu" data-id="${r.id}"`, haut: 'Plan Hyrox', droite, titre: r.titre });
    case 'plan-fait': return tuileHyrox({ attrs: 'data-action="onglet" data-id="hyrox"', haut: 'Plan Hyrox', droite, titre: 'Semaine faite' });
    case 'encours': return tuileHyrox({ attrs: 'data-action="reprendre-h"', haut: 'Hyrox', titre: 'Séance en cours' });
    default: return tuileHyrox({ attrs: `data-action="hyrox-apercu" data-id="${r.id}"`, haut: 'Hyrox libre', titre: r.titre });
  }
}

export function ecranAccueil() {
  const auj = aujourdhui();
  const decalage = ui.semaine || 0;
  const lundi = ajouterJours(lundiDe(auj), decalage * 7);
  const etat = etatSemaine(d, lundi, auj);
  const etatCourant = decalage === 0 ? etat : etatSemaine(d, lundiDe(auj), auj);
  const nbEnreg = d.seancesPerso.length + d.circuits.length;

  // Rappel de sauvegarde : jamais pendant une séance, pour ne pas gêner.
  const rappel = d.enCours || d.enCoursHyrox ? null : rappelSauvegarde(d.sauvegarde, d.historique, auj);
  const standalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;

  return `<main class="ecran avec-nav">
    <div class="entete">
      ${pastille('appli')}
      <h1 class="u-flex-1">Ma semaine</h1>
      <button class="btn-icone" data-action="ecran" data-id="reglages" aria-label="Réglages">${ICONES.reglages}</button>
    </div>
    ${barreSemaine(lundi, etat)}
    ${aFaire(etatCourant)}
    <div class="grille-seances">
      ${SEANCES.map((s) => tuileMuscu(`data-action="composer" data-id="${s.id}"`, s.nom, court(derniereFois(s.id)), ICONES.haltere)).join('')}
      ${tuileMuscu('data-action="perso"', 'Perso', 'au choix', ICONES.ajout)}
    </div>
    <div class="grille2">
      ${tuilePlanHyrox()}
      ${tuileHyrox({ attrs: 'data-action="circuit-nouveau"', haut: ICONES.boucle, titre: 'Circuit libre', off: Boolean(d.enCoursHyrox), sombre: true })}
    </div>
    <button class="ligne-mes-seances" data-action="mes-seances">
      ${ICONES.signet}<span class="u-flex-1">Mes séances enregistrées</span><span class="petit">${nbEnreg}</span>${ICONES.suite}
    </button>
    ${rappel ? `<div class="bandeau rappel-sauvegarde">
      <span><strong>${rappel.jours == null ? 'Tu n\'as pas encore fait de sauvegarde.' : `Dernière sauvegarde il y a ${rappel.jours} jours.`}</strong><br>Mets tes données à l'abri dans Fichiers ou iCloud.</span>
      <button class="btn-secondaire" data-action="exporter">Sauvegarder</button>
    </div>` : ''}
    ${standalone ? '' : `<div class="bandeau"><strong>Installe l'appli :</strong> dans Safari, touche Partager puis « Sur l'écran d'accueil ». C'est indispensable pour que tes données restent bien sur le téléphone.</div>`}
  </main>${nav('seances')}`;
}
