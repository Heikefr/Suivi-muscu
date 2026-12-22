// =====================================================================
// Composition d'une séance Push / Pull / Jambes
// ---------------------------------------------------------------------
// Quelle séance proposer, et quels exercices mettre dedans (suggestion intelligente
// ou reprise de la dernière fois).
// =====================================================================

import { nomExo } from '../commun.js';
import { d, ui } from '../etat.js';
import { dureeRecup } from '../metier/conseils.js';
import { SEANCES, cibleFinale, exo, seance } from '../metier/donnees.js';
import { choisirPourCase } from '../metier/progression.js';
import { ilYa } from '../outils.js';

/** Séance à conseiller : la suivante dans l'ordre Push, Pull, Jambes ; `apres` = celle d'après (1), etc. */
export function prochaineSeance(apres = 0) {
  const ordre = SEANCES.map((s) => s.id);
  const derniere = [...d.historique].sort((a, b) => (a.date === b.date ? (a.debut || 0) - (b.debut || 0) : a.date < b.date ? -1 : 1))
    .reverse().find((s) => ordre.includes(s.seance));
  return ordre[((derniere ? ordre.indexOf(derniere.seance) + 1 : 0) + apres) % ordre.length];
}

/** « il y a 3 jours », « hier »… pour une séance donnée. */
export function derniereFois(seanceId) {
  const s = d.historique.filter((h) => h.seance === seanceId).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return s ? ilYa(s.date) : 'jamais faite';
}

/** Case d'un exercice : celle du programme s'il y figure, sinon une case à part (exercice ajouté à la main). */
function caseDe(s, id) {
  const c = s.cases.find((x) => x.options.includes(id));
  return c ? { role: c.role, options: c.options, principal: c.principal, cible: c.cible, exo: id, raison: '' }
    : { role: exo(id).groupe, options: [], cible: exo(id).cible, exo: id, raison: '' };
}

/** Exercices proposés par l'appli : on garde ce qui progresse, on change ce qui stagne. */
function casesSuggerees(s) {
  return s.cases.map((c) => {
    const choix = choisirPourCase(c, d.historique, d.exclus, s.id, (id) => nomExo(id));
    return choix && { role: c.role, options: c.options, principal: c.principal, cible: c.cible, ...choix };
  }).filter(Boolean);
}

/**
 * Exactement les exercices de la dernière fois, dans le même ordre, ajouts à la main compris.
 * Un exercice bloqué depuis est remplacé par une variante de la même case, s'il y en a une.
 * Renvoie null si la séance n'a jamais été faite.
 */
function casesDerniereFois(s) {
  const fois = d.historique.filter((h) => h.seance === s.id && h.exercices.some((e) => exo(e.exo)))
    .sort((a, b) => (a.date === b.date ? (b.debut || 0) - (a.debut || 0) : a.date < b.date ? 1 : -1))[0];
  if (!fois) return null;
  const ids = [...new Set(fois.exercices.map((e) => e.exo))].filter((id) => exo(id));
  const pris = new Set(ids);
  const libre = (id) => !d.exclus.includes(id) && !pris.has(id);
  return ids.map((id) => {
    if (!d.exclus.includes(id)) return caseDe(s, id);
    const autre = caseDe(s, id).options.find(libre);
    if (autre) pris.add(autre);
    return autre ? caseDe(s, autre) : null;
  }).filter(Boolean);
}

/** Prépare ui.compo : les exercices d'une séance, en mode « suggestion », « derniere » ou « courte ». */
export function composer(seanceId, mode = 'suggestion') {
  const s = seance(seanceId);
  const memes = mode === 'derniere' ? casesDerniereFois(s) : null;
  const cases = memes || casesSuggerees(s);
  ui.compo = { seance: seanceId, mode, cases: mode === 'courte' ? cases.slice(0, 4) : cases, jamaisFaite: mode === 'derniere' && !memes };
}

/** Cases d'une séance composée à l'avance (un exercice retiré du catalogue depuis est ignoré). */
export function casesPrevues(compo) {
  return compo.filter((k) => exo(k.exo)).map((k) => ({ role: k.role || '', options: [], cible: k.cible, exo: k.exo, raison: '' }));
}

/**
 * Durée estimée en minutes, arrondie à 5 (45 s d'effort + la récupération, par série).
 * @param items  [{ exo: id, cible: { series } }]
 */
export function dureeEstimee(items) {
  const total = items.reduce((t, c) => t + c.cible.series * (45 + dureeRecup(exo(c.exo), d)), 0);
  return Math.max(5, Math.round(total / 60 / 5) * 5);
}

/** « 6 exercices, environ 55 min » pour une séance suggérée, ou composée à l'avance (`compo`). */
export function resumeSeance(seanceId, compo = null) {
  const cases = compo?.length ? casesPrevues(compo) : casesSuggerees(seance(seanceId));
  const items = cases.map((k) => ({ exo: k.exo, cible: cibleFinale(exo(k.exo), k.cible) }));
  return `${items.length} exercice${items.length > 1 ? 's' : ''}, environ ${dureeEstimee(items)} min`;
}
