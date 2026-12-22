// =====================================================================
// Onglets Progression et Exercices
// ---------------------------------------------------------------------
// Muscles de la semaine, charges par exercice, records, historique complet,
// catalogue et fiche d'un exercice.
// =====================================================================

import { ICONES, cibleTexte, estHaltero, nav, nomExo } from '../commun.js';
import { d, enregistrer, toast, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { EXERCICES, GROUPES, SEANCES, correspond, exo } from '../metier/donnees.js';
import { chargeDe, historiqueExo, seancesMemeCharge, tendance } from '../metier/progression.js';
import { aujourdhui, dateCourte, dateLongue, debutSemaine, esc, ilYa, mmss, nb } from '../outils.js';
import { dureeMinutes, musclesOublies, niveauMuscle, records, seriesParMuscle } from '../metier/bilan.js';
import { carteMuscles } from '../carte-muscles.js';
import { listeMuscles, resumeSeries, texteRecord } from './seance-fin.js';

/** Exercices ayant au moins une séance enregistrée, les plus récents d'abord. */
function exosAvecHistorique() {
  const ids = new Map();
  for (const s of d.historique) for (const e of s.exercices) ids.set(e.exo, { nom: e.nom, date: s.date > (ids.get(e.exo)?.date || '') ? s.date : ids.get(e.exo).date });
  return [...ids.entries()].map(([id, v]) => ({ id, nom: nomExo(id, v.nom), date: v.date }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.nom.localeCompare(b.nom)));
}

/** Muscles travaillés cette semaine (du lundi à aujourd'hui), et ce qu'il reste à travailler. */
function blocMuscles() {
  const { compte, series } = seriesParMuscle(d.historique, debutSemaine(), aujourdhui(), exo);
  if (!series) return '<div class="sur-titre">Pas encore de musculation cette semaine : tes muscles s\'allumeront ici après ta prochaine séance.</div>';
  const niveaux = Object.fromEntries(Object.entries(compte).map(([m, n]) => [m, niveauMuscle(n)]));
  const oublies = musclesOublies(compte);
  const enPhrase = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}` : l[0]);
  return `<div class="muscles-semaine">
      ${carteMuscles(niveaux)}
      ${listeMuscles(compte, 'séries par muscle', 'Cette semaine')}
    </div>
    ${oublies.muscles.length ? `<div class="sur-titre u-interligne-1-45">Encore à travailler : <strong class="u-c-texte">${esc(enPhrase(oublies.muscles.map((m) => m.toLowerCase())))}</strong>. ${enPhrase(oublies.seances)} ${oublies.seances.length > 1 ? 'les couvrent' : 'les couvre'}.</div>` : ''}`;
}

/** Page « Mes records » : la meilleure série de chaque exercice, les plus récents d'abord. */
export function ecranRecords() {
  const tous = Object.entries(records(d.historique)).filter(([id]) => !estHaltero(exo(id)))
    .sort((a, b) => (a[1].date < b[1].date ? 1 : a[1].date > b[1].date ? -1 : nomExo(a[0], a[1].nom).localeCompare(nomExo(b[0], b[1].nom))));
  const haltero = Object.entries(d.records).filter(([id, v]) => v && exo(id));
  const ligne = (nom, valeur, sous) => `<div class="ligne-record"><span class="pile u-ecart-3 u-flex-1"><span class="nom">${esc(nom)}</span><span class="petit">${sous}</span></span><span class="valeur">${valeur}</span></div>`;
  return `<main class="ecran">
    <div class="ligne">
      <button class="btn-icone" data-action="onglet" data-id="progression" aria-label="Retour">${ICONES.retour}</button>
      <h1 class="u-flex-1">Mes records</h1>
    </div>
    <div class="petit">Ta meilleure série par exercice : la plus lourde, puis le plus de répétitions.</div>
    ${tous.length ? `<div>${tous.map(([id, r]) => ligne(nomExo(id, r.nom), texteRecord(r, exo(id)), ilYa(r.date))).join('')}</div>`
    : '<div class="sur-titre">Aucun record pour l\'instant : ils apparaîtront après ta première séance.</div>'}
    ${haltero.length ? `<div class="theme-haltero"><div class="groupe-titre h">Haltérophilie, sur 1 répétition</div>
      ${haltero.map(([id, v]) => ligne(nomExo(id), `${nb(v)} kg`, d.recordsEstimes[id] ? 'estimé par l\'appli' : 'sert à calculer tes charges')).join('')}</div>` : ''}
  </main>`;
}

/** Nombre de séances affichées d'un coup dans l'historique. */
const PAR_PAGE = 60;

/** Historique complet : toutes les séances, mois par mois, avec un filtre muscu / Hyrox. */
export function ecranHistorique() {
  const h = ui.histo;
  const garde = { tout: () => true, muscu: (s) => !s.hyrox, hyrox: (s) => Boolean(s.hyrox) }[h.filtre];
  const toutes = d.historique.filter(garde).sort((a, b) => (a.date === b.date ? (b.debut || 0) - (a.debut || 0) : a.date < b.date ? 1 : -1));
  const parMois = {};
  for (const s of toutes) parMois[s.date.slice(0, 7)] = (parMois[s.date.slice(0, 7)] || 0) + 1;
  const anneeCourante = aujourdhui().slice(0, 4);
  const nomMois = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', ...(m.startsWith(anneeCourante) ? {} : { year: 'numeric' }) });
  const puce = (id, t) => `<button class="puce ${h.filtre === id ? 'on' : ''}" data-action="histo-filtre" data-id="${id}" aria-pressed="${h.filtre === id}">${t}</button>`;
  let mois = '';
  const lignes = toutes.slice(0, h.combien).map((s) => {
    const m = s.date.slice(0, 7);
    const titre = m === mois ? '' : `<div class="mois"><h2>${nomMois(m)}</h2><span class="sur-titre">${parMois[m]} séance${parMois[m] > 1 ? 's' : ''}</span></div>`;
    mois = m;
    // Ancien tableur importé : ni heure ni durée.
    const duree = s.hyrox ? mmss(s.hyrox.total) : s.importee || !s.debut ? '' : `${dureeMinutes(s)} min`;
    return `${titre}<button class="choix" data-action="voir-seance" data-id="${esc(s.id)}">
      <span class="repere-disque ${s.hyrox ? 'hyrox' : ''}"></span><span><span class="nom">${esc(s.nom || s.seance)}</span><span class="petit">${dateLongue(s.date).replace(/ \S+$/, '')}</span></span>
      <span class="sur-titre">${duree}</span></button>`;
  }).join('');
  return `<main class="ecran">
    <div class="ligne">
      <button class="btn-icone" data-action="onglet" data-id="progression" aria-label="Retour">${ICONES.retour}</button>
      <h1 class="u-flex-1">Historique</h1><span class="sur-titre">${toutes.length}</span>
    </div>
    <div class="puces">${puce('tout', 'Tout')}${puce('muscu', 'Muscu')}${puce('hyrox', 'Hyrox')}</div>
    <div>${lignes || '<div class="sur-titre">Aucune séance ici pour l\'instant.</div>'}</div>
    ${toutes.length > h.combien ? `<button class="btn-secondaire" data-action="histo-suite">Voir les séances plus anciennes</button>` : ''}
  </main>`;
}

/** Lignes du bas de l'onglet : records et historique. */
function liensProgression(avecRecords) {
  const lien = (attrs, icone, nom) => `<button class="choix" ${attrs}><span class="icone">${icone}</span><span><span class="nom">${nom}</span></span>${ICONES.suite}</button>`;
  return `<div>${avecRecords ? lien('data-action="ecran" data-id="records"', ICONES.trophee, 'Mes records') : ''}
    ${lien('data-action="historique"', ICONES.calendrier, 'Historique complet')}</div>`;
}

/** Onglet Progression. */
export function ecranProgression() {
  const liste = exosAvecHistorique();
  if (!liste.length) {
    // Aucune séance de muscu : rien à tracer, mais les séances Hyrox restent consultables.
    const hyrox = d.historique.length > 0;
    return `<main class="ecran avec-nav">
      <h1>Progression</h1>
      <div class="sur-titre u-interligne-1-45">${hyrox ? 'Tes charges et tes records apparaîtront après ta première séance de musculation.' : 'Aucune séance pour l\'instant. Fais ta première séance, ou importe ton ancien suivi depuis les réglages.'}</div>
      ${hyrox ? liensProgression(false) : '<button class="btn-secondaire" data-action="ecran" data-id="reglages">Ouvrir les réglages</button>'}
    </main>${nav('progression')}`;
  }
  const sel = liste.find((x) => x.id === ui.exoProg) || liste[0];
  const def = exo(sel.id);
  const passe = historiqueExo(d.historique, sel.id).slice(-8);
  const n = passe.length;
  // Exercice au poids du corps : on suit la meilleure série (reps ou secondes) au lieu de la charge.
  const poidsCorps = def?.poidsDuCorps || Math.max(...passe.map((p) => chargeDe(p.series))) === 0;
  const valeurs = passe.map((p) => (poidsCorps ? Math.max(...p.series.map((s) => s.reps)) : chargeDe(p.series)));
  const vmax = Math.max(...valeurs, 1);
  const delta = valeurs[n - 1] - valeurs[0];
  const unite = poidsCorps ? (def?.unite === 's' ? 's' : 'reps') : 'kg';
  const choisi = Math.min(ui.barreProg ?? n - 1, n - 1);
  const barres = valeurs.map((v, i) => `<button class="${i === choisi ? 'on' : ''}" data-action="barre-prog" data-i="${i}" aria-label="${nb(v)} ${unite}, ${dateLongue(passe[i].date)}">${i === choisi ? `<span>${nb(v)}</span>` : ''}<span class="barre" style="height:${Math.round((v / vmax) * 108)}px"></span></button>`).join('');
  return `<main class="ecran avec-nav">
    <h1>Progression</h1>
    ${blocMuscles()}
    <div class="pile u-ecart-6">
      <button class="choix-prog" data-action="choisir-prog" aria-label="${esc(sel.nom)} : choisir un autre exercice">${esc(sel.nom)}${ICONES.bas}</button>
      <div class="valeur-prog"><span class="chiffre">${nb(valeurs[choisi])}<span class="unite"> ${unite}</span></span><span class="sur-titre">${dateLongue(passe[choisi].date)}</span></div>
      <div class="graph">${barres}</div>
      ${n > 1 ? `<div class="dates"><span>${dateCourte(passe[0].date)}</span><span class="${delta > 0 ? 'hausse' : delta < 0 ? 'baisse' : 'stable'}">${delta ? `${delta > 0 ? '+' : '−'}${nb(Math.abs(delta))} ${unite} en ${n} séances` : `stable sur ${n} séances`}</span><span>${dateCourte(passe[n - 1].date)}</span></div>` : ''}
    </div>
    ${liensProgression(true)}
  </main>${nav('progression')}`;
}

/** Fenêtre de choix de l'exercice suivi : charge actuelle et tendance de chacun. */
function fenetreChoixProg() {
  const liste = exosAvecHistorique();
  const actuel = (liste.find((x) => x.id === ui.exoProg) || liste[0]).id;
  return `<h2>Suivre un exercice</h2>
    <div>${liste.map((x) => {
    const p = historiqueExo(d.historique, x.id);
    const t = tendance(p);
    const c = chargeDe(p[p.length - 1].series);
    const memes = seancesMemeCharge(p);
    const sous = c === 0 ? `${p.length} séance${p.length > 1 ? 's' : ''}`
      : memes > 1 ? `${nb(c)} kg depuis ${memes} séances` : `${nb(c)} kg le ${dateCourte(p[p.length - 1].date)}`;
    return `<button class="choix" data-action="prog" data-id="${esc(x.id)}">
      <span><span class="nom">${esc(x.nom)}</span><span class="petit">${sous}</span></span>
      <span class="${t} u-gras-700">${{ hausse: 'En hausse', stable: 'Stable', baisse: 'En baisse' }[t]}</span>${x.id === actuel ? ICONES.coche : ''}</button>`;
  }).join('')}</div>
    <button class="btn-principal" data-action="fermer">Fermer</button>`;
}

/** Catalogue filtré par la recherche ou par le muscle choisi. */
function listeExos() {
  const q = ui.qExos || '';
  // Une recherche porte sur tout le catalogue, quel que soit le muscle choisi.
  const groupes = !q && ui.groupeExos ? [ui.groupeExos] : GROUPES;
  const html = groupes.map((g) => {
    // Une ligne par exercice : la fiche, et à droite le cadenas qui le bloque (plus proposé en Push, Pull, Jambes…).
    const items = EXERCICES.filter((e) => e.groupe === g && correspond(e, q)).map((e) => {
      const bloque = d.exclus.includes(e.id);
      return `<div class="ligne-exo ${bloque ? 'bloque' : ''}">
        <button class="choix" data-action="detail" data-id="${e.id}">
          <span class="mini-dessin">${illustration(e.dessin, e.nom, 72)}</span>
          <span><span class="nom">${esc(e.nom)}</span><span class="petit">${bloque ? 'Bloqué, plus proposé' : esc(e.muscles.replaceAll(' · ', ', '))}</span></span>
        </button>
        <button class="btn-cadenas" data-action="exclure" data-id="${e.id}" aria-pressed="${bloque}" aria-label="${bloque ? 'Débloquer' : 'Bloquer'} ${esc(e.nom)}">${bloque ? ICONES.cadenas : ICONES.cadenasOuvert}</button>
      </div>`;
    }).join('');
    return items ? `${groupes.length > 1 ? `<div class="groupe-titre ${g === 'Haltérophilie' ? 'h' : ''}">${esc(g)}</div>` : ''}${items}` : '';
  }).join('');
  return html || '<div class="sur-titre">Aucun exercice ne correspond.</div>';
}

/** Met à jour la liste pendant la frappe, sans redessiner (le clavier reste ouvert). */
export function majExos() {
  const liste = document.getElementById('liste-exos');
  if (liste) liste.innerHTML = listeExos();
}

/** Onglet Exercices : recherche, muscles, puis le catalogue. */
export function ecranExercices() {
  const puce = (g, t = g) => `<button class="puce ${(ui.groupeExos || '') === g ? 'on' : ''} ${g === 'Haltérophilie' ? 'h' : ''}" data-action="groupe-exos" data-g="${esc(g)}" aria-pressed="${(ui.groupeExos || '') === g}">${esc(t)}</button>`;
  return `<main class="ecran avec-nav">
    <div class="ligne u-items-baseline"><h1 class="u-flex-1">Exercices</h1><span class="sur-titre">${EXERCICES.length}${d.exclus.length ? `, ${d.exclus.length} bloqué${d.exclus.length > 1 ? 's' : ''}` : ''}</span></div>
    <label class="recherche">${ICONES.loupe}<input id="recherche-exos" type="search" placeholder="Nom ou muscle" aria-label="Rechercher un exercice" value="${esc(ui.qExos || '')}" autocomplete="off"></label>
    <div class="puces defile" id="groupes-exos">${puce('', 'Tous')}${GROUPES.map((g) => puce(g)).join('')}</div>
    <div id="liste-exos">${listeExos()}</div>
  </main>${nav('exercices')}`;
}

/** Fiche d'un exercice : schéma, conseil, record, dernières fois. */
export function ecranDetail() {
  const def = exo(ui.exoDetail);
  const passe = historiqueExo(d.historique, def.id).slice(-6).reverse();
  const exclu = d.exclus.includes(def.id);
  const dans = SEANCES.filter((s) => s.cases.some((c) => c.options.includes(def.id))).map((s) => s.nom);
  const h = estHaltero(def);
  const rec = h ? null : records(d.historique)[def.id];
  return `<main class="ecran ${h ? 'theme-haltero' : ''}">
    <div class="ligne u-ecart-4">
      <button class="btn-icone" data-action="retour-detail" aria-label="Retour">${ICONES.retour}</button>
      <div class="u-flex-1 u-gras-600 u-t-17">${esc(def.muscles.replaceAll(' · ', ', '))}</div>
    </div>
    <div class="grand-dessin">${illustration(def.dessin, def.nom, 236)}</div>
    <h1 class="${def.nom.length > 20 ? 'u-t-34' : 'u-t-44'}">${esc(def.nom)}</h1>
    <div class="u-t-18 u-interligne-1-45">${esc(def.conseil)}</div>
    <div class="petit">Par défaut ${cibleTexte(def.cible, def)}${dans.length ? `, proposé en ${dans.join(', ')}` : ''}.</div>
    ${rec ? `<div class="pile u-ecart-6"><div class="chiffre">${texteRecord(rec, def)}</div><div class="sur-titre">record, ${ilYa(rec.date)}</div></div>` : ''}
    ${h ? `<div class="pile">
      <div class="pile u-ecart-6"><div class="chiffre">${d.records[def.id] ? nb(d.records[def.id]) + ' kg' : 'Inconnu'}</div><div class="sur-titre">record sur 1 rep${d.recordsEstimes[def.id] ? ', estimé par l\'appli et réajusté à chaque séance réussie' : ''}</div></div>
      <div class="petit">Tes charges sont calculées en % de ce record : ${def.pcts.map((x) => x + ' %').join(', ')}.</div>
      <button class="btn-secondaire" data-action="record" data-id="${def.id}">Modifier mon record</button>
    </div>` : ''}
    ${d.notes[def.id] ? `<div class="pile u-ecart-2"><div class="sur-titre">Mes réglages</div><div class="texte-note">${esc(d.notes[def.id])}</div></div>` : ''}
    ${passe.length ? `<div class="liste-perf">${passe.map((p) => `<div><span class="petit">${dateLongue(p.date)}</span><span class="u-gras-600">${resumeSeries(p.series, def)}</span></div>`).join('')}</div>` : '<div class="sur-titre">Jamais fait pour l\'instant.</div>'}
    <div class="pousse"></div>
    <button class="btn-secondaire u-aff-flex u-items-center u-justifie-center u-ecart-8" data-action="exclure" data-id="${def.id}">${exclu ? `${ICONES.cadenasOuvert} Débloquer cet exercice` : `${ICONES.cadenas} Bloquer cet exercice`}</button>
    <div class="petit">${exclu ? 'Il n\'est' : 'Bloqué, il n\'est'} plus proposé en Push, Pull ou Jambes, ni dans les listes d'exercices.</div>
  </main>`;
}

/** Fenêtres de la progression (voir fenetres.js). */
export const fenetres = {
  'choix-prog': { html: fenetreChoixProg },
  // Résumé d'une séance de l'historique (depuis la progression, ou un jour de l'accueil : m.jour).
  seance: {
    html: (m) => {
      const s = d.historique.find((h) => h.id === m.id);
      return `<h2>${esc(s.nom || s.seance)}</h2>
        <div class="petit">${dateLongue(s.date)}${s.importee ? ' · importée' : ''}${s.hyrox ? ` · ${mmss(s.hyrox.total)}${s.hyrox.ressenti ? ` · ${s.hyrox.ressenti}` : ''}` : ''}</div>
        ${s.hyrox ? `<div class="liste-perf">${s.hyrox.splits.filter((x) => !x.repos).map((x) => `<div><span>${esc(x.texte)}</span><span class="u-gras-700">${x.passe ? 'passé' : mmss(x.duree)}</span></div>`).join('')}</div>` : ''}
        ${s.exercices.length ? `<div class="liste-perf">${s.exercices.map((e) => `<div><span class="u-gras-600">${esc(nomExo(e.exo, e.nom))}</span><span class="petit">${resumeSeries(e.series, exo(e.exo))}</span></div>`).join('')}</div>` : ''}
        ${m.confirmer ? `<div class="petit">Supprimer définitivement cette séance&nbsp;?</div>
          <button class="btn-secondaire btn-danger" data-action="supprimer-seance" data-id="${esc(s.id)}">Oui, supprimer</button>`
    : '<button class="btn-secondaire btn-danger" data-action="confirmer-suppr">Supprimer cette séance</button>'}
        ${m.jour ? `<button class="btn-secondaire" data-action="retour-jour" data-date="${m.jour}">Voir toute la journée</button>` : ''}
        <button class="btn-principal" data-action="fermer">Fermer</button>`;
    },
  },
};

/** Actions des boutons de ce fichier (attribut data-action dans le HTML). */
export const actions = {
  'choisir-prog'() { ui.modal = { type: 'choix-prog' }; },
  prog(el) { ui.exoProg = el.dataset.id; ui.barreProg = null; ui.modal = null; },
  'barre-prog'(el) { ui.barreProg = Number(el.dataset.i); },
  historique() { ui.histo = { filtre: 'tout', combien: PAR_PAGE }; ui.ecran = 'historique'; window.scrollTo(0, 0); },
  'histo-filtre'(el) { ui.histo = { filtre: el.dataset.id, combien: PAR_PAGE }; },
  'histo-suite'() { ui.histo.combien += PAR_PAGE; },
  'groupe-exos'(el) {
    // La liste change seule : la rangée des muscles garde sa position.
    ui.groupeExos = el.dataset.g;
    ui.qExos = '';
    document.getElementById('recherche-exos').value = '';
    for (const b of document.querySelectorAll('#groupes-exos .puce')) { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }
    majExos();
    return false;
  },
  'voir-seance'(el) { ui.modal = { type: 'seance', id: el.dataset.id, jour: el.dataset.jour || null }; },
  'confirmer-suppr'() { ui.modal.confirmer = true; ui.modalGardeScroll = true; },
  'supprimer-seance'(el) {
    d.historique = d.historique.filter((h) => h.id !== el.dataset.id);
    enregistrer();
    ui.modal = null;
    toast('Séance supprimée');
    return false;
  },
  detail(el) {
    // On retient la position dans la liste pour y revenir au retour.
    ui.scrollExos = window.scrollY;
    ui.exoDetail = el.dataset.id;
    ui.retour = 'exercices';
    ui.ecran = 'detail';
    window.scrollTo(0, 0);
  },
  'retour-detail'() { ui.ecran = ui.retour; ui.restaurerScroll = ui.scrollExos || 0; },
  exclure(el) {
    const id = el.dataset.id;
    d.exclus = d.exclus.includes(id) ? d.exclus.filter((x) => x !== id) : [...d.exclus, id];
    enregistrer();
  },
  reinclure() { d.exclus = []; enregistrer(); toast('Tous les exercices sont débloqués'); return false; },
};
