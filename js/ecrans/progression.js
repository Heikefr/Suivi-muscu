// =====================================================================
// Onglets Progression et Exercices
// ---------------------------------------------------------------------
// Courbe et historique par exercice, liste des séances, catalogue et fiche d'un exercice.
// =====================================================================

import { ICONES, cibleTexte, estHaltero, nav, nomExo } from '../commun.js';
import { d, enregistrer, toast, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { EXERCICES, GROUPES, SEANCES, correspond, exo } from '../metier/donnees.js';
import { chargeDe, historiqueExo, seancesMemeCharge, tendance } from '../metier/progression.js';
import { aujourdhui, dateCourte, dateLongue, debutSemaine, esc, ilYa, mmss, nb } from '../outils.js';
import { musclesOublies, niveauMuscle, records, seriesParMuscle } from '../metier/bilan.js';
import { carteMuscles } from '../carte-muscles.js';
import { resumeSeries, texteRecord } from './seance-fin.js';

/** Exercices ayant au moins une séance enregistrée, les plus récents d'abord. */
function exosAvecHistorique() {
  const ids = new Map();
  for (const s of d.historique) for (const e of s.exercices) ids.set(e.exo, { nom: e.nom, date: s.date > (ids.get(e.exo)?.date || '') ? s.date : ids.get(e.exo).date });
  return [...ids.entries()].map(([id, v]) => ({ id, nom: nomExo(id, v.nom), date: v.date }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.nom.localeCompare(b.nom)));
}

/** Carte « Muscles travaillés » de la semaine en cours (du lundi à aujourd'hui). */
function blocMuscles() {
  const { compte, seances, series } = seriesParMuscle(d.historique, debutSemaine(), aujourdhui(), exo);
  if (!series) {
    return `<div class="carte pile u-ecart-6"><div class="u-gras-600">Muscles travaillés cette semaine</div>
      <div class="petit">Pas encore de séance de musculation cette semaine. La carte se remplira après ta prochaine séance.</div></div>`;
  }
  const niveaux = Object.fromEntries(Object.entries(compte).map(([m, n]) => [m, niveauMuscle(n)]));
  const max = Math.max(...Object.values(compte), 12);
  const barres = Object.entries(compte).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<div class="ligne-muscle">
      <span class="nom">${esc(m === 'Corps entier' ? 'Haltéro' : m)}</span>
      <span class="jauge"><span class="n${niveauMuscle(n)}" style="width:${Math.round((n / max) * 100)}%"></span></span>
      <span class="petit">${n} série${n > 1 ? 's' : ''}</span>
    </div>`).join('');
  const oublies = musclesOublies(compte);
  const liste = oublies.muscles.map((m) => m.toLowerCase()).join(', ');
  const noms = oublies.seances;
  const couvre = noms.length === 1 ? `La séance ${noms[0]} les couvre.` : `Les séances ${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]} les couvrent.`;
  return `<div class="carte pile u-ecart-12">
      <div class="pile u-ecart-2"><div class="u-gras-600">Muscles travaillés cette semaine</div><div class="petit">${seances} séance${seances > 1 ? 's' : ''} · ${series} série${series > 1 ? 's' : ''}</div></div>
      ${carteMuscles(niveaux)}
      <div class="legende-muscles petit"><span><i class="n1"></i>un peu</span><span><i class="n2"></i>correct</span><span><i class="n3"></i>beaucoup</span></div>
      <div class="pile u-ecart-8">${barres}</div>
      <div class="petit">Chaque exercice compte pour son muscle principal.</div>
    </div>
    ${oublies.muscles.length ? `<div class="bandeau">Pas encore travaillés cette semaine : <strong>${esc(liste)}</strong>. ${couvre}</div>` : ''}`;
}

/** Page « Mes records » : la meilleure série de chaque exercice, les plus récents d'abord. */
export function ecranRecords() {
  const tous = Object.entries(records(d.historique)).filter(([id]) => !estHaltero(exo(id)))
    .sort((a, b) => (a[1].date < b[1].date ? 1 : a[1].date > b[1].date ? -1 : nomExo(a[0], a[1].nom).localeCompare(nomExo(b[0], b[1].nom))));
  const haltero = Object.entries(d.records).filter(([id, v]) => v && exo(id));
  const ligne = (nom, valeur, sous) => `<div class="ligne-record"><span class="pile u-ecart-2 u-flex-1"><span class="nom">${esc(nom)}</span><span class="petit">${sous}</span></span><span class="valeur">${valeur}</span></div>`;
  return `<main class="ecran">
    <div class="ligne">
      <button class="btn-icone" data-action="onglet" data-id="progression" aria-label="Retour">${ICONES.retour}</button>
      <h1 class="u-flex-1 u-t-26">Mes records</h1>
    </div>
    <div class="petit">Ta meilleure série par exercice : la plus lourde, puis le plus de répétitions.</div>
    ${tous.length ? `<div class="carte liste-records">${tous.map(([id, r]) => ligne(nomExo(id, r.nom), texteRecord(r, exo(id)), ilYa(r.date))).join('')}</div>`
    : '<div class="carte petit u-t-15">Aucun record pour l\'instant : ils apparaîtront après ta première séance.</div>'}
    ${haltero.length ? `<div class="sur-titre">Haltérophilie · record sur 1 répétition</div>
      <div class="carte liste-records theme-haltero">${haltero.map(([id, v]) => ligne(nomExo(id), `${nb(v)} kg`, `${d.recordsEstimes[id] ? 'estimé par l\'appli · ' : ''}sert à calculer tes charges`)).join('')}</div>` : ''}
  </main>`;
}

/** Les 12 dernières séances, muscu et Hyrox. */
function blocDernieresSeances() {
  const lignes = [...d.historique].sort((a, b) => (a.date === b.date ? (b.debut || 0) - (a.debut || 0) : a.date < b.date ? 1 : -1)).slice(0, 12).map((s) => `
    <button class="choix u-hmin-56" data-action="voir-seance" data-id="${esc(s.id)}">
      <span><span class="nom u-t-15">${esc(s.nom || s.seance)}</span><span class="petit">${dateLongue(s.date)} · ${s.hyrox ? `Hyrox · ${mmss(s.hyrox.total)}` : `${s.exercices.length} exercice${s.exercices.length > 1 ? 's' : ''}`}</span></span>
      ${ICONES.suite}
    </button>`).join('');
  return `<div class="pile u-ecart-8"><div class="sur-titre">Dernières séances</div>${lignes}</div>`;
}

/** Onglet Progression. */
export function ecranProgression() {
  const liste = exosAvecHistorique();
  if (!liste.length) {
    // Aucune séance de muscu : rien à tracer, mais les séances Hyrox restent consultables.
    const hyrox = d.historique.length > 0;
    return `<main class="ecran avec-nav">
      <div class="pile u-ecart-6"><div class="sur-titre">Tes charges séance après séance</div><h1>Progression</h1></div>
      <div class="carte petit u-t-15">${hyrox ? 'Tes courbes et tes records apparaîtront après ta première séance de musculation.' : 'Aucune séance pour l\'instant. Fais ta première séance, ou importe ton ancien suivi depuis les réglages.'}</div>
      ${hyrox ? blocDernieresSeances() : '<button class="btn-secondaire" data-action="ecran" data-id="reglages">Ouvrir les réglages</button>'}
    </main>${nav('progression')}`;
  }
  const sel = liste.find((x) => x.id === ui.exoProg) || liste[0];
  const def = exo(sel.id);
  const passe = historiqueExo(d.historique, sel.id).slice(-8);
  const n = passe.length;
  const cols = `grid-template-columns:repeat(${n},minmax(0,1fr))`;
  // Exercice au poids du corps : on suit la meilleure série (reps ou secondes) au lieu de la charge.
  const poidsCorps = def?.poidsDuCorps || Math.max(...passe.map((p) => chargeDe(p.series))) === 0;
  const valeurs = passe.map((p) => (poidsCorps ? Math.max(...p.series.map((s) => s.reps)) : chargeDe(p.series)));
  const vmax = Math.max(...valeurs, 1);
  const vmin = Math.min(...valeurs);
  const hautV = (v) => (vmax === vmin ? 100 : 35 + ((v - vmin) / (vmax - vmin)) * 65);
  const deltaV = valeurs[valeurs.length - 1] - valeurs[0];
  const uniteV = poidsCorps ? (def?.unite === 's' ? ' s' : '') : ' kg';

  const lignes = liste.map((x) => {
    const p = historiqueExo(d.historique, x.id);
    const t = tendance(p);
    const c = chargeDe(p[p.length - 1].series);
    const memes = seancesMemeCharge(p);
    const sous = c === 0 ? `${p.length} séance${p.length > 1 ? 's' : ''}`
      : memes > 1 ? `${nb(c)} kg depuis ${memes} séances` : `${nb(c)} kg · ${dateCourte(p[p.length - 1].date)}`;
    const mot = { hausse: 'En hausse', stable: 'Stable', baisse: 'En baisse' }[t];
    return `<button class="choix ${x.id === sel.id ? 'selection' : ''} u-hmin-60" data-action="prog" data-id="${esc(x.id)}">
      <span><span class="nom u-t-15">${esc(x.nom)}</span><span class="petit">${sous}</span></span>
      <span class="${t} u-t-14 u-gras-700">${mot}</span>
    </button>`;
  }).join('');

  return `<main class="ecran avec-nav">
    <div class="pile u-ecart-6"><div class="sur-titre">Tes charges séance après séance</div><h1>Progression</h1></div>
    ${blocMuscles()}
    <button class="choix u-hmin-56" data-action="ecran" data-id="records">
      <span><span class="nom u-t-15">Mes records</span><span class="petit">Ta meilleure série par exercice</span></span>${ICONES.suite}
    </button>
    <div class="carte pile u-ecart-14 u-pad-16 u-rayon-18">
      <div class="ligne u-items-flex-end">
        <div class="pile u-flex-1 u-ecart-3"><div class="u-t-16 u-gras-600">${esc(sel.nom)}</div><div class="petit">${poidsCorps ? 'Meilleure série' : 'Charge par séance'} · ${n} dernière${n > 1 ? 's' : ''}</div></div>
        <div class="chiffre ${deltaV > 0 ? 'hausse' : deltaV < 0 ? 'baisse' : 'stable'} u-t-26">${deltaV > 0 ? '+' : ''}${nb(deltaV)}${uniteV}</div>
      </div>
      <div class="graph" style="${cols}">
        ${valeurs.map((v, i) => `<div class="col ${i === n - 1 ? 'der' : ''}"><div class="v">${nb(v)}</div><div class="barre" style="height:${Math.round(hautV(v) * 1.1)}px"></div></div>`).join('')}
      </div>
      <div class="dates" style="${cols}">${passe.map((p) => `<div>${dateCourte(p.date)}</div>`).join('')}</div>
    </div>
    <div class="pile u-ecart-8"><div class="sur-titre">Tous les exercices</div>${lignes}</div>
    ${blocDernieresSeances()}
  </main>${nav('progression')}`;
}

/** Catalogue filtré par la recherche de l'onglet Exercices. */
function listeExos() {
  const q = ui.qExos || '';
  const html = GROUPES.map((g) => {
    // Une ligne par exercice : la fiche, et à droite le cadenas qui le bloque (plus proposé en Push, Pull, Jambes…).
    const items = EXERCICES.filter((e) => e.groupe === g && correspond(e, q)).map((e) => {
      const bloque = d.exclus.includes(e.id);
      return `<div class="ligne-exo ${bloque ? 'bloque' : ''}">
        <button class="choix u-hmin-64" data-action="detail" data-id="${e.id}">
          <span class="mini-dessin">${illustration(e.dessin, e.nom, 40)}</span>
          <span><span class="nom u-t-15">${esc(e.nom)}</span><span class="petit">${bloque ? 'Bloqué · plus proposé' : esc(e.muscles)}</span></span>
        </button>
        <button class="btn-cadenas" data-action="exclure" data-id="${e.id}" aria-pressed="${bloque}" aria-label="${bloque ? 'Débloquer' : 'Bloquer'} ${esc(e.nom)}">${bloque ? ICONES.cadenas : ICONES.cadenasOuvert}</button>
      </div>`;
    }).join('');
    return items ? `<div class="groupe-titre ${g === 'Haltérophilie' ? 'h' : ''}">${esc(g)}</div>${items}` : '';
  }).join('');
  return html || '<div class="carte petit u-t-15">Aucun exercice ne correspond.</div>';
}

/** Met à jour la liste pendant la frappe, sans redessiner (le clavier reste ouvert). */
export function majExos() {
  const liste = document.getElementById('liste-exos');
  if (liste) liste.innerHTML = listeExos();
}

/** Onglet Exercices : recherche, puis le catalogue par groupe. */
export function ecranExercices() {
  return `<main class="ecran avec-nav">
    <div class="pile u-ecart-6"><div class="sur-titre">${EXERCICES.length} exercices${d.exclus.length ? ` · ${d.exclus.length} bloqué${d.exclus.length > 1 ? 's' : ''}` : ''}</div><h1>Exercices</h1></div>
    <label class="recherche">${ICONES.loupe}<input id="recherche-exos" type="search" placeholder="Rechercher (nom, muscle…)" aria-label="Rechercher un exercice" value="${esc(ui.qExos || '')}" autocomplete="off"></label>
    <div class="petit">Le cadenas bloque un exercice : il n'est plus proposé en Push, Pull ou Jambes.</div>
    <div class="pile u-ecart-8" id="liste-exos">${listeExos()}</div>
  </main>${nav('exercices')}`;
}

/** Fiche d'un exercice : schéma, conseil, historique. */
export function ecranDetail() {
  const def = exo(ui.exoDetail);
  const passe = historiqueExo(d.historique, def.id).slice(-6).reverse();
  const exclu = d.exclus.includes(def.id);
  const dans = SEANCES.filter((s) => s.cases.some((c) => c.options.includes(def.id))).map((s) => s.nom);
  const h = estHaltero(def);
  return `<main class="ecran ${h ? 'theme-haltero' : ''}">
    <div class="ligne">
      <button class="btn-icone" data-action="retour-detail" aria-label="Retour">${ICONES.retour}</button>
      <div class="sur-titre u-flex-1">${esc(def.groupe)}</div>
    </div>
    <h1 class="u-t-28">${esc(def.nom)}</h1>
    <div class="carte u-aff-flex u-justifie-center u-pad-20">${illustration(def.dessin, def.nom, 180)}</div>
    <div class="carte pile u-ecart-6">
      <div class="label u-c-accent">Conseil</div>
      <div class="u-t-15 u-interligne-1-45">${esc(def.conseil)}</div>
      <div class="petit">${esc(def.muscles)} · par défaut ${cibleTexte(def.cible, def)}${dans.length ? ` · proposé en ${dans.join(', ')}` : ''}</div>
    </div>
    ${d.notes[def.id] ? `<div class="carte pile u-ecart-2"><div class="petit">Mes réglages</div><div class="texte-note">${esc(d.notes[def.id])}</div></div>` : ''}
    ${h ? `<div class="carte pile u-ecart-8">
      <div class="ligne"><div class="u-flex-1 u-gras-600">Ton record (1 rep)</div><div class="chiffre u-t-24">${d.records[def.id] ? nb(d.records[def.id]) + ' kg' : '—'}</div></div>
      <div class="petit">${d.recordsEstimes[def.id] ? 'Record estimé par l\'appli, réajusté à chaque séance réussie. ' : ''}Les charges sont calculées en % de ce record : ${def.pcts.map((x) => x + ' %').join(' · ')}.</div>
      <button class="btn-secondaire" data-action="record" data-id="${def.id}">Modifier mon record</button>
    </div>` : ''}
    <div class="carte pile u-ecart-8">
      <div class="u-gras-600">Dernières fois</div>
      ${passe.length ? `<div class="liste-perf">${passe.map((p) => `<div><span>${dateCourte(p.date)}</span><span class="petit u-t-14">${resumeSeries(p.series, def)}</span></div>`).join('')}</div>` : '<div class="petit">Jamais fait pour l\'instant.</div>'}
    </div>
    <button class="btn-secondaire u-aff-flex u-items-center u-justifie-center u-ecart-8" data-action="exclure" data-id="${def.id}">${exclu ? `${ICONES.cadenasOuvert} Débloquer cet exercice` : `${ICONES.cadenas} Bloquer cet exercice`}</button>
    <div class="petit">${exclu ? 'Bloqué : il' : 'Une fois bloqué, il'} n'est plus proposé en Push, Pull ou Jambes, ni dans les listes d'exercices.</div>
  </main>`;
}

/** Fenêtres de la progression (voir fenetres.js). */
export const fenetres = {
  // Résumé d'une séance de l'historique (depuis la progression, ou un jour de l'accueil : m.jour).
  seance: {
    html: (m) => {
      const s = d.historique.find((h) => h.id === m.id);
      return `<h2>${esc(s.nom || s.seance)}</h2>
        <div class="petit">${dateLongue(s.date)}${s.importee ? ' · importée' : ''}${s.hyrox ? ` · ${mmss(s.hyrox.total)}${s.hyrox.ressenti ? ` · ${s.hyrox.ressenti}` : ''}` : ''}</div>
        ${s.hyrox ? `<div class="carte liste-perf">${s.hyrox.splits.filter((x) => !x.repos).map((x) => `<div><span>${esc(x.texte)}</span><span class="petit u-t-14">${x.passe ? 'passé' : mmss(x.duree)}</span></div>`).join('')}</div>` : ''}
        ${s.exercices.map((e) => `<div class="carte"><div class="u-gras-600">${esc(nomExo(e.exo, e.nom))}</div><div class="petit">${resumeSeries(e.series, exo(e.exo))}</div></div>`).join('')}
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
  prog(el) { ui.exoProg = el.dataset.id; window.scrollTo({ top: 0, behavior: 'smooth' }); },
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
