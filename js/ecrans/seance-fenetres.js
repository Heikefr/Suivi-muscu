// =====================================================================
// Séance de musculation : fenêtres
// ---------------------------------------------------------------------
// Options d'un exercice (poids, record, remplacer, récup), saisie d'un poids au clavier,
// réglages perso (siège, prise…), douleur ou gêne, ajout d'un exercice, « Machine prise »,
// correction d'une série déjà validée,
// quitter ou terminer la séance. Chaque fenêtre est décrite dans `fenetres`
// (voir fenetres.js) ; ses boutons sont dans `actions`.
// =====================================================================

import { ICONES, champRecherche, estHaltero, groupesDabord, infoExo, nomExo, parGroupe, repsTexte } from '../commun.js';
import { d, enregistrer, toast, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import {
  CATEGORIES_RECUP, RECUP_MAX, RECUP_MIN, RECUP_PAS, ZONES, categorieRecup, dureeRecup, recupCategorie,
} from '../metier/conseils.js';
import { EXERCICES, correspond, exo } from '../metier/donnees.js';
import {
  chargeSerie, corrigerSerie, definirRecord, exoCourant, ficheDe, preparerExo, prochainIndex, retirerSerie,
} from '../moteur/seance.js';
import { aujourdhui, esc, lireNombre, mmss, nb } from '../outils.js';
import { tuilesSuivant } from './seance-recup.js';

/** Thème haltérophilie (orange) si l'exercice en cours en est un. */
const themeExo = () => (d.enCours && estHaltero(ficheDe(exoCourant())) ? 'theme-haltero' : '');

/** Réglage du temps de récup propre à un exercice (fenêtre Options). */
function blocRecupExo(def) {
  const perso = d.recupExo[def.id] != null;
  const cat = CATEGORIES_RECUP.find((c) => c.id === categorieRecup(def));
  return `<div class="carte pile">
    <div class="ligne"><div class="u-flex-1 u-gras-600">Récup après chaque série</div>
      <div class="stepper"><button data-action="recup-exo" data-d="-1" aria-label="Récup plus courte">−</button><div class="val">${mmss(dureeRecup(def, d))}</div><button data-action="recup-exo" data-d="1" aria-label="Récup plus longue">+</button></div>
    </div>
    <div class="petit">${perso ? `Réglage propre à cet exercice. Règle « ${esc(cat.nom.toLowerCase())} » : ${mmss(recupCategorie(cat.id, d.recupCat))}.` : `Règle « ${esc(cat.nom.toLowerCase())} ». Modifiable pour toutes les catégories dans les Réglages.`}</div>
    ${perso ? '<button class="btn-lien" data-action="recup-exo-regle">Revenir à la règle</button>' : ''}
  </div>`;
}

/** Stepper d'un poids, la valeur se touche pour être tapée au clavier. */
function stepperPoids(valeur, { moins, plus, quoi = 'charge', id = '', aria = 'Taper le poids' }) {
  return `<div class="stepper">${moins}<button class="val val-saisie" data-action="saisie" data-quoi="${quoi}" ${id ? `data-id="${id}"` : ''} aria-label="${aria}">${valeur == null ? '—' : nb(valeur) + ' kg'}</button>${plus}</div>`;
}

/** Fenêtre Options : poids (et record en haltérophilie), remplacer, récup, passer. */
function fenetreOptions() {
  const e = exoCourant();
  const def = ficheDe(e);
  const dansSeance = d.enCours.exercices.map((x) => x.exo);
  const alts = EXERCICES.filter((x) => x.groupe === def.groupe && x.id !== def.id && !d.exclus.includes(x.id) && !dansSeance.includes(x.id));
  const fait = e.series.length;
  const bas = `${blocRecupExo(def)}
    <button class="btn-secondaire" data-action="passer-exo">Passer : le faire en dernier</button>
    <button class="btn-principal" data-action="fermer">OK</button>`;
  const remplacer = (dessin) => (fait === 0 && alts.length ? `<div class="sur-titre">Remplacer par</div>${alts.map((a) => `<button class="choix" data-action="remplacer" data-id="${a.id}">${dessin ? `<span class="mini-dessin">${illustration(a.dessin, a.nom, 60)}</span>` : ''}<span><span class="nom">${esc(a.nom)}</span><span class="petit">${esc(infoExo(a.id))}</span></span></button>`).join('')}` : '');
  const btnCharge = (sens, aria, t) => `<button data-action="charge" data-d="${sens}" aria-label="${aria}">${t}</button>`;
  if (estHaltero(def)) {
    const record = d.records[def.id];
    const btnRecord = (sens, aria, t) => `<button data-action="record-pas" data-id="${def.id}" data-d="${sens}" aria-label="${aria}">${t}</button>`;
    return `<h2>${esc(def.nom)}</h2>
      <div class="carte pile">
        <div class="ligne"><div class="u-flex-1 u-gras-600">Poids de cette série</div>
          ${stepperPoids(chargeSerie(e, fait), { moins: btnCharge(-1, 'Moins lourd', '−'), plus: btnCharge(1, 'Plus lourd', '+') })}
        </div>
        <div class="petit">Par pas de 1 kg, ou touche le poids pour le taper. Ne change que la série en cours.</div>
      </div>
      <div class="carte pile">
        <div class="ligne"><div class="u-flex-1 u-gras-600">Record (1 rep)</div>
          ${stepperPoids(record, { moins: btnRecord(-1, 'Record moins', '−'), plus: btnRecord(1, 'Record plus', '+'), quoi: 'record', id: def.id, aria: 'Taper le record' })}
        </div>
        <div class="petit">Recalcule les séries restantes en % du record.</div>
        ${record ? `<button class="btn-lien" data-action="record-inconnu" data-id="${def.id}">Je ne connais pas mon record</button>` : ''}
      </div>
      ${remplacer(false)}
      ${bas}`;
  }
  return `<h2>${esc(def.nom)}</h2>
    ${def.poidsDuCorps ? '' : `<div class="carte pile">
      <div class="ligne"><div class="u-flex-1 u-gras-600">Poids${def.materiel === 'halteres' ? ' par haltère' : ''}</div>
        ${stepperPoids(e.charge, { moins: btnCharge(-1, 'Moins lourd', '−'), plus: btnCharge(1, 'Plus lourd', '+') })}
      </div>
      <div class="petit">Par pas de ${nb(def.increment)} kg, ou touche le poids pour le taper${e.conseillee != null ? ` · conseillé ${nb(e.conseillee)} kg` : ''}. Vaut pour la suite de cet exercice.</div>
    </div>`}
    ${remplacer(true)}
    ${bas}`;
}

/** Texte d'une série faite : « 22 kg × 10 », « 12 reps », « 45 s ». */
const texteSerie = (sr, def) => (def.poidsDuCorps || !sr.charge ? repsTexte(sr.reps, def) : `${nb(sr.charge)} kg × ${sr.reps}`);

/** Correction d'une série déjà validée. m = { e : exercice, i : série, charge, reps, retour } */
function fenetreCorriger(m) {
  const def = ficheDe(d.enCours.exercices[m.e]);
  const btn = (quoi, sens, aria, t) => `<button data-action="corriger-pas" data-quoi="${quoi}" data-d="${sens}" aria-label="${aria}">${t}</button>`;
  return `<div class="pile u-ecart-4"><h2>Corriger la série ${m.i + 1}</h2><div class="petit">${esc(def.nom)}. Le record et le prochain poids conseillé suivront.</div></div>
    ${def.poidsDuCorps ? '' : `<div class="ligne"><span class="u-flex-1 u-gras-600 u-t-18">Poids${def.materiel === 'halteres' ? ' par haltère' : ''}</span>
      ${stepperPoids(m.charge, { moins: btn('charge', -1, 'Moins lourd', '−'), plus: btn('charge', 1, 'Plus lourd', '+'), quoi: 'corriger' })}</div>`}
    <div class="ligne"><span class="u-flex-1 u-gras-600 u-t-18">${def.unite === 's' ? 'Secondes tenues' : estHaltero(def) ? 'Reps réussies' : 'Répétitions'}</span>
      <div class="stepper">${btn('reps', -1, 'Moins', '−')}<div class="val">${m.reps}</div>${btn('reps', 1, 'Plus', '+')}</div></div>
    <button class="btn-principal" data-action="corriger-ok">Enregistrer la correction</button>
    <button class="btn-secondaire btn-danger" data-action="corriger-retirer">${m.confirmer ? 'Oui, supprimer cette série' : 'Supprimer cette série'}</button>
    <button class="btn-lien" data-action="corriger-annuler">Annuler</button>`;
}

/** Ajout d'un exercice pendant la séance : la famille de la séance d'abord. */
function listeAjout(m) {
  const dans = d.enCours.exercices.map((x) => x.exo);
  const familles = new Set(dans.map((id) => exo(id)?.famille));
  return parGroupe(groupesDabord(familles), (e) => !d.exclus.includes(e.id) && !dans.includes(e.id) && correspond(e, (m.q || '').trim()),
    (e) => `<button class="choix" data-action="ajouter-seance" data-id="${e.id}">
      <span class="mini-dessin">${illustration(e.dessin, e.nom, 60)}</span><span><span class="nom">${esc(e.nom)}</span><span class="petit">${esc(e.muscles)}</span></span></button>`);
}

/** Fenêtres de la séance (voir fenetres.js) : html, liste filtrable, thème. */
export const fenetres = {
  options: { html: fenetreOptions, theme: themeExo },
  corriger: { html: fenetreCorriger, theme: (m) => (estHaltero(ficheDe(d.enCours.exercices[m.e])) ? 'theme-haltero' : '') },
  // Exercice fini touché dans « Ma séance » : ses séries, à corriger une par une.
  'series-faites': {
    html: (m) => {
      const e = d.enCours.exercices[m.e];
      const def = ficheDe(e);
      return `<h2>${esc(def.nom)}</h2>
        <div>${e.series.map((sr, i) => `<button class="choix" data-action="corriger-serie" data-e="${m.e}" data-i="${i}">
          <span><span class="nom">Série ${i + 1}</span></span><span class="u-t-18">${texteSerie(sr, def)}</span>${ICONES.suite}</button>`).join('')}</div>
        <button class="btn-principal" data-action="fermer">Fermer</button>`;
    },
  },
  'ajout-seance': {
    liste: listeAjout,
    html: (m) => `<h2>Ajouter un exercice</h2>
      ${champRecherche(m)}
      <div class="pile u-ecart-8" id="liste-feuille">${listeAjout(m)}</div>
      <button class="btn-principal" data-action="fermer">Fermer</button>`,
  },
  // Nombre tapé au clavier : la virgule est acceptée (disques de 1,25 kg).
  saisie: {
    theme: (m) => (m.quoi === 'etape' ? 'theme-hyrox' : themeExo()),
    html: (m) => {
      const titre = m.quoi === 'record' ? 'Record (1 rep)' : 'Charge';
      return `<div class="label petit">${esc(m.sous)}</div><h2>${titre}</h2>
        <label class="saisie-nombre">
          <input id="saisie-valeur" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${m.refuse != null ? esc(m.refuse) : m.valeur == null ? '' : nb(m.valeur)}" placeholder="0" aria-label="${titre} en kilos">
          <span>kg</span>
        </label>
        <div class="petit">Virgule acceptée : 1,25 · 21,25 · 102,5…${m.quoi === 'etape' ? ' Laisse vide pour la charge de compétition.' : ''}</div>
        <div class="grille2">
          <button class="btn-secondaire" data-action="saisie-annuler">Annuler</button>
          <button class="btn-principal" data-action="saisie-ok">OK</button>
        </div>`;
    },
  },
  record: {
    html: (m) => {
      const def = exo(m.id);
      const r = d.records[def.id];
      const btn = (sens, aria, t) => `<button data-action="record-pas" data-id="${def.id}" data-d="${sens}" aria-label="${aria}">${t}</button>`;
      return `<h2>Record · ${esc(def.nom)}</h2>
        <div class="carte ligne"><div class="u-flex-1 u-gras-600">1 rep max</div>
          ${stepperPoids(r, { moins: btn(-1, 'Moins', '−'), plus: btn(1, 'Plus', '+'), quoi: 'record', id: def.id, aria: 'Taper le record' })}
        </div>
        <div class="ligne u-ecart-8">${[-10, -5, 5, 10].map((x) => `<button class="btn-secondaire" data-action="record-pas" data-id="${def.id}" data-d="${x}">${x > 0 ? '+' : '−'}${Math.abs(x)}</button>`).join('')}</div>
        ${r ? `<button class="btn-lien" data-action="record-inconnu" data-id="${def.id}">Je ne connais pas mon record</button>` : ''}
        <button class="btn-principal" data-action="fermer">OK</button>`;
    },
  },
  note: {
    html: (m) => `<h2>Mes réglages</h2>
      <div class="petit">${esc(nomExo(m.exo))}</div>
      <label class="pile u-ecart-6"><span class="petit">Hauteur du siège, cran, prise… tout ce que tu veux retrouver la prochaine fois.</span>
        <textarea id="note-texte" class="champ zone-texte" maxlength="140" rows="3" placeholder="Ex. siège cran 4, prise large">${esc(d.notes[m.exo] || '')}</textarea>
      </label>
      <button class="btn-principal" data-action="note-ok">Enregistrer</button>
      <button class="btn-secondaire" data-action="fermer">Annuler</button>`,
  },
  gene: {
    html: (m) => {
      const a = d.alertes[m.exo];
      return `<h2>Douleur ou gêne</h2>
        <div class="petit">${esc(nomExo(m.exo))} · un rappel s'affichera la prochaine fois que tu feras cet exercice.</div>
        <div class="sur-titre">Où&nbsp;?</div>
        <div class="puces">${ZONES.map(([z, t]) => `<button class="puce ${m.zone === z ? 'on' : ''}" data-action="gene-zone" data-z="${z}" aria-pressed="${m.zone === z}">${t}</button>`).join('')}</div>
        <label class="pile u-ecart-6"><span class="petit">Ce que tu as ressenti (facultatif)</span>
          <textarea id="gene-note" class="champ zone-texte" maxlength="140" rows="3" placeholder="Ex. pincement en haut du mouvement">${esc(m.note ?? (a?.date === aujourdhui() ? a.note : ''))}</textarea>
        </label>
        <div class="petit">Si une douleur revient ou persiste, parles-en à un professionnel de santé.</div>
        <button class="btn-principal" data-action="gene-ok">Enregistrer</button>
        ${a ? '<button class="btn-secondaire btn-danger" data-action="gene-effacer">Effacer l\'alerte</button>' : ''}
        <button class="btn-secondaire" data-action="fermer">Annuler</button>`;
    },
  },
  // « Machine prise » : les autres exercices de la séance, ou un exercice du catalogue.
  'changer-exo': {
    html: () => `<h2>Faire un autre exercice</h2>
      <div class="petit">${esc(nomExo(exoCourant().exo))} reviendra juste après.</div>
      ${tuilesSuivant(-1, d.enCours.index)}
      <button class="btn-principal" data-action="fermer">Annuler</button>`,
  },
  // « Passer » sur le dernier exercice à faire : il ne reste rien d'autre, on demande avant de finir.
  'passer-dernier': {
    html: () => {
      const e = exoCourant();
      const reste = e.cible.series - e.series.length;
      return `<h2>C'est le dernier exercice</h2>
        <div>Il reste ${reste} série${reste > 1 ? 's' : ''} de ${esc(ficheDe(e).nom)}, et tous les autres exercices sont faits.</div>
        <button class="btn-principal" data-action="fermer">Continuer l'exercice</button>
        <button class="btn-secondaire" data-action="terminer">Terminer la séance sans le finir</button>`;
    },
  },
  // On ne démarre pas une séance par-dessus une autre : elle serait perdue.
  'deja-en-cours': {
    theme: (m) => (m.hyrox ? 'theme-hyrox' : ''),
    html: (m) => `<h2>Une séance est déjà en cours</h2>
      <div>« ${esc((m.hyrox ? d.enCoursHyrox : d.enCours).nom || 'Séance')} » n'est pas terminée. Finis-la ou arrête-la avant d'en commencer une autre.</div>
      <button class="btn-principal" data-action="${m.hyrox ? 'reprendre-h' : 'reprendre'}">Reprendre cette séance</button>
      <button class="btn-secondaire" data-action="fermer">Annuler</button>`,
  },
  quitter: {
    html: () => {
      const faites = d.enCours.exercices.reduce((t, e) => t + e.series.length, 0);
      return `<h2>Quitter la séance&nbsp;?</h2>
        <button class="btn-secondaire" data-action="pause">Revenir plus tard (garder en cours)</button>
        ${faites ? '<button class="btn-secondaire" data-action="terminer">Terminer et enregistrer</button>' : ''}
        <button class="btn-secondaire btn-danger" data-action="abandonner">Abandonner sans enregistrer</button>
        <button class="btn-principal" data-action="fermer">Continuer la séance</button>`;
    },
  },
  // Partir de la salle avant la fin : ce qui est fait est enregistré, le reste ignoré.
  'fin-anticipee': {
    html: () => {
      const ec = d.enCours;
      const series = ec.exercices.reduce((t, e) => t + e.series.length, 0);
      const faits = ec.exercices.filter((e) => e.series.length).length;
      const restants = ec.exercices.filter((e) => e.series.length < e.cible.series).length;
      return series ? `<h2>Terminer la séance&nbsp;?</h2>
        <div>${faits} exercice${faits > 1 ? 's' : ''} commencé${faits > 1 ? 's' : ''} · ${series} série${series > 1 ? 's' : ''} validée${series > 1 ? 's' : ''}.</div>
        <div class="petit">${restants ? 'Ce qui n\'est pas fait n\'est pas enregistré et ne compte pas dans ta progression.' : 'Tout est fait.'}</div>
        <button class="btn-principal" data-action="terminer">Terminer et enregistrer</button>
        <button class="btn-secondaire" data-action="fermer">Continuer la séance</button>`
        : `<h2>Aucune série validée</h2>
        <div class="petit">Il n'y a rien à enregistrer pour l'instant.</div>
        <button class="btn-secondaire btn-danger" data-action="abandonner">Arrêter sans enregistrer</button>
        <button class="btn-principal" data-action="fermer">Continuer la séance</button>`;
    },
  },
};

/** Actions des boutons de ces fenêtres (attribut data-action dans le HTML). */
export const actions = {
  'series-faites'(el) { ui.modal = { type: 'series-faites', e: Number(el.dataset.i) }; },
  'corriger-serie'(el) {
    const [e, i] = [Number(el.dataset.e), Number(el.dataset.i)];
    const { charge, reps } = d.enCours.exercices[e].series[i];
    ui.modal = { type: 'corriger', e, i, charge, reps, retour: ui.modal };
  },
  'corriger-pas'(el) {
    const m = ui.modal;
    const x = d.enCours.exercices[m.e];
    const def = ficheDe(x);
    const sens = Number(el.dataset.d);
    if (el.dataset.quoi === 'charge') m.charge = Math.max(0, Math.round(((m.charge || 0) + sens * (x.plan ? 1 : def.increment || 1)) * 100) / 100);
    // En haltéro, on ne réussit pas plus de reps que prévu.
    else m.reps = Math.max(0, Math.min(x.plan ? x.cible.repsMin : 600, m.reps + sens * (def.unite === 's' ? 5 : 1)));
    ui.modalGardeScroll = true;
  },
  'corriger-ok'() {
    const m = ui.modal;
    corrigerSerie(m.e, m.i, m);
    ui.modal = m.retour;
    toast('Série corrigée');
    return false;
  },
  'corriger-retirer'() {
    const m = ui.modal;
    if (!m.confirmer) { m.confirmer = true; ui.modalGardeScroll = true; return; }
    retirerSerie(m.e, m.i);
    ui.modal = null;
    toast('Série supprimée');
    return false;
  },
  'corriger-annuler'() { ui.modal = ui.modal.retour; },
  note(el) { ui.modal = { type: 'note', exo: el.dataset.id }; },
  'note-ok'() {
    const texte = (document.getElementById('note-texte')?.value || '').trim();
    if (texte) d.notes[ui.modal.exo] = texte; else delete d.notes[ui.modal.exo];
    enregistrer();
    ui.modal = null;
  },
  record(el) { ui.modal = { type: 'record', id: el.dataset.id }; },
  'record-pas'(el) {
    const id = el.dataset.id;
    const actuel = d.records[id] || 0;
    const pas = Number(el.dataset.d);
    // Sans record, on part de 20 kg (barre olympique).
    definirRecord(id, Math.max(0, actuel ? actuel + pas : (pas > 0 ? 20 : 0)));
    ui.modalGardeScroll = true;
  },
  'record-inconnu'(el) { definirRecord(el.dataset.id, null); },
  remplacer(el) {
    // L'objectif de reps est celui du nouvel exercice ; le nombre de séries prévu ne change pas.
    const cible = { ...exo(el.dataset.id).cible, series: exoCourant().cible.series };
    d.enCours.exercices[d.enCours.index] = preparerExo({ exo: el.dataset.id, cible });
    enregistrer();
    ui.modal = null;
  },
  // L'exercice passé repart en fin de séance : il reviendra après tous les autres (ou pas, si on termine avant).
  'passer-exo'() {
    const ec = d.enCours;
    if (prochainIndex(ec.index) < 0) { ui.modal = { type: 'passer-dernier' }; return; }
    ui.modal = null;
    const [passe] = ec.exercices.splice(ec.index, 1);
    ec.exercices.push(passe);
    ec.index = prochainIndex(ec.exercices.length - 1);
    enregistrer();
  },
  'recup-exo'(el) {
    const def = ficheDe(exoCourant());
    const actuel = dureeRecup(def, d);
    d.recupExo[def.id] = Math.min(RECUP_MAX, Math.max(RECUP_MIN, actuel + Number(el.dataset.d) * RECUP_PAS));
    enregistrer();
    ui.modalGardeScroll = true;
  },
  'recup-exo-regle'() { delete d.recupExo[exoCourant().exo]; enregistrer(); ui.modalGardeScroll = true; },
  'gene-zone'(el) {
    // Le texte déjà tapé ne doit pas se perdre quand on choisit la zone.
    ui.modal.note = document.getElementById('gene-note')?.value ?? ui.modal.note;
    ui.modal.zone = ui.modal.zone === el.dataset.z ? null : el.dataset.z;
    ui.modalGardeScroll = true;
  },
  'gene-ok'() {
    const note = (document.getElementById('gene-note')?.value || '').trim();
    if (!ui.modal.zone && !note) { toast('Choisis une zone ou écris une note'); return false; }
    d.alertes[ui.modal.exo] = { date: aujourdhui(), zone: ui.modal.zone, note };
    enregistrer();
    ui.modal = null;
    toast('Gêne notée');
  },
  'gene-effacer'() { delete d.alertes[ui.modal.exo]; enregistrer(); ui.modal = null; },
  // Saisie d'un nombre au clavier (charge, record d'haltéro, charge d'une étape de circuit).
  saisie(el) {
    const quoi = el.dataset.quoi;
    const retour = ui.modal;
    let valeur = null;
    let sous = '';
    if (quoi === 'charge') {
      const e = exoCourant();
      const def = ficheDe(e);
      const i = e.series.length;
      valeur = e.plan ? chargeSerie(e, i) : (e.charge ?? e.conseillee);
      sous = `${def.nom} · série ${i + 1}${def.materiel === 'halteres' ? ' · par haltère' : ''}`;
    } else if (quoi === 'record') {
      valeur = d.records[el.dataset.id] ?? null;
      sous = exo(el.dataset.id).nom;
    } else if (quoi === 'corriger') {
      valeur = retour.charge;
      sous = `${ficheDe(d.enCours.exercices[retour.e]).nom} · série ${retour.i + 1}`;
    } else if (quoi === 'etape') {
      // Le nom d'une étape libre, déjà tapé, ne doit pas se perdre.
      const nom = document.getElementById('etape-nom');
      if (nom) retour.e.nom = nom.value.trim();
      valeur = retour.e.charge;
      sous = 'Étape du circuit';
    }
    ui.modal = { type: 'saisie', quoi, id: el.dataset.id || null, sous, valeur, retour, focus: true };
  },
  'saisie-annuler'() { ui.modal = ui.modal.retour || null; ui.modalGardeScroll = true; },
  'saisie-ok'() {
    const m = ui.modal;
    const texte = document.getElementById('saisie-valeur')?.value || '';
    const v = lireNombre(texte);
    const vide = !texte.trim();
    if ((v == null && !(vide && !['charge', 'corriger'].includes(m.quoi))) || v > 500) {
      Object.assign(m, { refuse: texte, focus: true }); // ce qui est tapé reste affiché, prêt à être corrigé
      toast('Tape un poids, par exemple 21,25');
      return false;
    }
    if (m.quoi === 'charge') {
      const e = exoCourant();
      if (e.plan) {
        e.plan[e.series.length] = v;
        // Record inconnu : la charge choisie vaut aussi pour les séries suivantes.
        if (!d.records[e.exo]) e.charge = v;
      } else e.charge = v;
    } else if (m.quoi === 'record') {
      definirRecord(m.id, v);
    } else if (m.quoi === 'corriger') {
      m.retour.charge = v; // enregistré par « Enregistrer la correction »
    } else if (m.quoi === 'etape') {
      // Vide : retour à la charge de compétition (stations Hyrox) ou sans charge.
      m.retour.e.charge = vide ? null : v;
    }
    if (m.quoi !== 'etape') enregistrer();
    ui.modal = m.retour || null;
    ui.modalGardeScroll = true;
  },
};
