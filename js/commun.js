// =====================================================================
// Éléments d'interface communs à plusieurs écrans
// ---------------------------------------------------------------------
// Libellés d'un exercice (nom, charge, répétitions), icônes et barre d'onglets.
// =====================================================================

import { tailleTitre } from './animations.js';
import { d } from './etat.js';
import { illustration } from './illustrations.js';
import { EXERCICES, GROUPES, exo } from './metier/donnees.js';
import { chargeDe, historiqueExo, seancesMemeCharge } from './metier/progression.js';
import { esc, ilYa, nb } from './outils.js';

/** Nom d'un exercice ; `secours` sert pour un exercice importé qui n'est plus au catalogue. */
export function nomExo(id, secours) {
  return exo(id)?.nom || secours || id;
}

/** Vrai pour un mouvement d'haltérophilie (affiché différemment, charges en % du record). */
export const estHaltero = (def) => def?.type === 'haltero';

/** Charge lisible : « 40 kg », « Poids du corps », « +5 kg ». */
export function chargeTexte(c, def) {
  if (def?.poidsDuCorps) return 'Poids du corps';
  if (c == null) return 'À choisir';
  return `${nb(c)} kg`;
}

/** Répétitions lisibles (ou secondes pour un exercice tenu). */
export function repsTexte(n, def) {
  return def?.unite === 's' ? `${n} s` : `${n} reps`;
}

/** Objectif lisible : « 3 × 8-12 ». */
export function cibleTexte(c, def) {
  const u = def?.unite === 's' ? ' s' : '';
  return c.repsMin === c.repsMax ? `${c.series} × ${c.repsMin}${u}` : `${c.series} × ${c.repsMin}–${c.repsMax}${u}`;
}

export function infoExo(id) {
  const def = exo(id);
  if (estHaltero(def)) {
    const r = d.records[id];
    return r ? `record ${d.recordsEstimes[id] ? 'estimé ' : ''}${nb(r)} kg` : 'record à définir';
  }
  const passe = historiqueExo(d.historique, id);
  if (!passe.length) return def.poidsDuCorps ? 'Poids du corps · jamais fait' : 'jamais fait';
  if (def.poidsDuCorps) return `dernière fois ${ilYa(passe[passe.length - 1].date)}`;
  const c = chargeDe(passe[passe.length - 1].series);
  const memes = seancesMemeCharge(passe);
  const suffixe = def.materiel === 'halteres' ? ' par haltère' : '';
  return memes > 1 ? `${nb(c)} kg${suffixe} depuis ${memes} séances` : `${nb(c)} kg${suffixe}`;
}

export const ICONES = {
  retour: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4l-6 6 6 6"></path></svg>',
  suite: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="var(--doux)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4l6 6-6 6"></path></svg>',
  coche: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10l4 4 8-9"></path></svg>',
  trophee: '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8v5a4 4 0 0 1-8 0z"></path><path d="M6 5H3v1a3 3 0 0 0 3 3M14 5h3v1a3 3 0 0 1-3 3M10 12v3M7 17h6"></path></svg>',
  cadenas: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="12" height="8" rx="2"></rect><path d="M7 9V6.5a3 3 0 0 1 6 0V9"></path></svg>',
  cadenasOuvert: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="12" height="8" rx="2"></rect><path d="M7 9V6.5a3 3 0 0 1 5.9-.8"></path></svg>',
  chrono: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="11.5" r="6"></circle><path d="M10 11.5V8.5M8 2.5h4"></path></svg>',
  croix: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"></path></svg>',
  plus: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"><path d="M10 4v12M4 10h12"></path></svg>',
  reglages: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"></path></svg>',
  seances: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 11h16M5 7v8M17 7v8M2 9v4M20 9v4"></path></svg>',
  progression: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-6 4 3 7-9"></path></svg>',
  exercices: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h14M4 11h14M4 16h14"></path></svg>',
  hyrox: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="12" r="7"></circle><path d="M11 12V8.5M9 2.5h4M16.5 5.5l1.5-1.5"></path></svg>',
  tuiles: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="6" height="6" rx="1.5"></rect><rect x="11" y="3" width="6" height="6" rx="1.5"></rect><rect x="3" y="11" width="6" height="6" rx="1.5"></rect><rect x="11" y="11" width="6" height="6" rx="1.5"></rect></svg>',
  crayon: '<svg class="crayon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="M14 6l4 4"></path></svg>',
  signet: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v16l-5-4-5 4z"></path></svg>',
  lecture: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l11 7-11 7z"></path></svg>',
  boucle: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"></path></svg>',
  calendrier: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>',
  haltere: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"></path></svg>',
  ajout: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>',
  bas: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg>',
  gauche: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"></path></svg>',
  droite: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"></path></svg>',
  monter: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"></path></svg>',
  loupe: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="var(--doux)" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="8" r="5"></circle><path d="M12 12l4 4"></path></svg>',
};

/**
 * La barre d'haltères du haut des séances : un groupe par exercice (ou bloc), un disque par série (ou tour).
 * @param groupes  [{ total, faits, ici }] : ici = groupe en cours, son prochain disque est dessiné vide
 * @param attrs    attributs HTML de la barre (action, texte lu par VoiceOver…) ; un bouton s'il y a une action
 * @param glisse   vrai pour faire arriver le dernier disque posé
 */
export function barre(groupes, attrs = '', glisse = false) {
  const dernier = groupes.reduce((m, g, i) => (g.faits ? i : m), -1);
  // 27 px par disque, espace compris ; les groupes se tassent tous ensemble quand la séance est longue.
  let rang = 0; // ordre du disque sur toute la barre (écran de fin : ils arrivent l'un après l'autre)
  const html = groupes.map((g, n) => {
    const disques = Array.from({ length: g.total }, (_, i) => {
      const ordre = rang++;
      if (i < g.faits) return `<i class="fait ${glisse && n === dernier && i === g.faits - 1 ? 'glisse' : ''}" style="--n:${ordre}"></i>`;
      return g.ici && i === g.faits ? '<i class="cours"></i>' : '<i></i>';
    }).join('');
    return `<div class="${g.ici ? 'encours' : ''}" style="flex:0 1 ${g.total * 27}px">${disques}</div>`;
  }).join('');
  return attrs.includes('data-action') ? `<button class="barres" ${attrs}>${html}</button>` : `<div class="barres" ${attrs}>${html}</div>`;
}

// ---------- Grande carte : la chose à faire maintenant (accueil, onglet Hyrox) ----------

/**
 * @param o { univers, quand, titre, sous, bouton, attrs, visuel } : attrs = action du bouton (toute la carte se touche)
 */
export function grandeCarte({ univers, quand, titre, sous = '', bouton, attrs, visuel = '' }) {
  return `<button class="grande ${univers}" ${attrs}>
    ${visuel}
    <span class="infos"><span class="quand">${esc(quand)}</span><span class="titre ${tailleTitre(titre, 7, 15)}">${esc(titre)}</span>${sous ? `<span>${esc(sous)}</span>` : ''}</span>
    <span class="bouton">${bouton}</span>
  </button>`;
}

/** Schéma d'un exercice ou d'une étape, posé en bas à droite de la grande carte. */
export const visuelDessin = (dessin, nom) => (dessin ? `<span class="visuel">${illustration(dessin, nom, 150)}</span>` : '');

/** Barre d'onglets du bas ; `actif` = onglet surligné. */
export function nav(actif) {
  const b = (id, nom) => `<button data-action="onglet" data-id="${id}" class="${actif === id ? 'actif' : ''}" ${actif === id ? 'aria-current="page"' : ''}>${ICONES[id]}${nom}</button>`;
  return `<nav class="nav ${actif === 'hyrox' ? 'theme-hyrox' : ''}"><div>${b('seances', 'Semaine')}${b('hyrox', 'Hyrox')}${b('progression', 'Progression')}${b('exercices', 'Exercices')}</div></nav>`;
}

// ---------- Pastilles : le petit logo à côté du titre ----------

/** Haltère (musculation). */
const LOGO_MUSCU = '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 512 512" fill="currentColor"><rect x="150" y="238" width="212" height="36" rx="10"></rect><rect x="116" y="170" width="46" height="172" rx="16"></rect><rect x="350" y="170" width="46" height="172" rx="16"></rect><rect x="70" y="204" width="36" height="104" rx="14"></rect><rect x="406" y="204" width="36" height="104" rx="14"></rect></svg>';

/** Athlète qui pousse le traîneau chargé (Hyrox). Dessin original. */
const LOGO_HYROX = `<svg aria-hidden="true" width="38" height="38" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
  <path d="M3 85H93" stroke-width="2" opacity=".45"></path>
  <!-- traîneau : patin relevé à l'avant, deux montants, disques empilés sur leur axe -->
  <path d="M54 80H88Q94 80 94 72" stroke-width="4.5"></path>
  <path d="M59 80V33M86 80V47" stroke-width="4"></path>
  <path d="M59 46H86" stroke-width="2.5" opacity=".7"></path>
  <path d="M72.5 76V50" stroke-width="2.5"></path>
  <rect x="62.5" y="69" width="20" height="6.5" rx="2.2" fill="currentColor" stroke="none"></rect>
  <rect x="64" y="61" width="17" height="6.5" rx="2.2" fill="currentColor" stroke="none"></rect>
  <rect x="65.5" y="53.5" width="14" height="6" rx="2.2" fill="currentColor" stroke="none"></rect>
  <!-- athlète : buste penché, bras tendus sur les montants, jambes en poussée -->
  <path d="M20 57L11 68L4 80" stroke-width="7"></path>
  <path d="M2.5 81.5H9" stroke-width="4.5"></path>
  <path d="M38 41L20 57" stroke-width="11.5"></path>
  <path d="M20 57L33 66L27 80" stroke-width="7.5"></path>
  <path d="M25.5 81.5H33" stroke-width="4.5"></path>
  <path d="M38 40L58 37.5" stroke-width="6"></path>
  <circle cx="37" cy="27.5" r="7" fill="currentColor" stroke="none"></circle>
</svg>`;

/** Pastille de couleur avec le logo de l'univers : 'muscu', 'hyrox' ou 'appli' (haltère sur fond jaune, comme l'icône). */
export function pastille(univers) {
  return `<span class="pastille ${univers === 'appli' ? 'pastille-appli' : ''}">${univers === 'hyrox' ? LOGO_HYROX : LOGO_MUSCU}</span>`;
}

// ---------- Listes d'exercices des fenêtres (choix, ajout, étape de circuit) ----------

/** Exercices du catalogue regroupés par groupe musculaire, dans l'ordre donné. */
export function parGroupe(ordre, garde, ligne) {
  return ordre.map((g) => {
    const items = EXERCICES.filter((e) => e.groupe === g && garde(e));
    return items.length ? `<div class="groupe-titre ${g === 'Haltérophilie' ? 'h' : ''}">${esc(g)}</div>${items.map(ligne).join('')}` : '';
  }).join('') || '<div class="carte petit">Aucun exercice ne correspond.</div>';
}

/** Groupes musculaires, ceux des familles données d'abord. */
export function groupesDabord(familles) {
  return [...GROUPES].sort((a, b) => {
    const fa = EXERCICES.some((e) => e.groupe === a && familles.has(e.famille)) ? 0 : 1;
    const fb = EXERCICES.some((e) => e.groupe === b && familles.has(e.famille)) ? 0 : 1;
    return fa - fb;
  });
}

/** Champ de recherche d'une fenêtre (la liste en dessous se met à jour sans fermer le clavier). */
export function champRecherche(m) {
  return `<label class="recherche">${ICONES.loupe}<input id="recherche-feuille" type="search" placeholder="Rechercher un exercice" aria-label="Rechercher un exercice" value="${esc(m.q || '')}" autocomplete="off"></label>`;
}
