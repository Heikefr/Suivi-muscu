// Calcul du poids conseillé (double progression) et des tendances.
// Fonctions pures : testées par tests/progression.test.js et tests/catalogue.test.js.

import { cibleFinale, exo } from './donnees.js';

// Toutes les séances où l'exercice a été fait, de la plus ancienne à la plus récente.
export function historiqueExo(historique, exoId) {
  const res = [];
  for (const s of historique) {
    for (const e of s.exercices) {
      if (e.exo === exoId && e.series.length) {
        res.push({ date: s.date, debut: s.debut || 0, series: e.series });
      }
    }
  }
  res.sort((a, b) => (a.date === b.date ? a.debut - b.debut : a.date < b.date ? -1 : 1));
  return res;
}

// Charge de travail d'une séance : la plus lourde utilisée.
export function chargeDe(series) {
  return series.reduce((m, s) => Math.max(m, Number(s.charge) || 0), 0);
}

/** Arrondit au centième (disques de 1,25 kg). */
const arrondir = (x) => Math.round(x * 100) / 100;

/** Vrai si toutes les séries prévues ont été faites à la charge de travail, avec le maximum de répétitions. */
function toutAuMax(series, cible) {
  const charge = chargeDe(series);
  const aCharge = series.filter((s) => (Number(s.charge) || 0) === charge);
  return aCharge.length >= cible.series && aCharge.every((s) => s.reps >= cible.repsMax);
}
const jugeDur = (series) => series.some((s) => s.ressenti === 'dur');

// Renvoie { charge, raison } pour la prochaine séance.
// charge vaut null quand l'exercice n'a jamais été fait (à choisir sur place).
export function suggestion(def, cible, historique) {
  const passe = historiqueExo(historique, def.id);
  if (def.poidsDuCorps) {
    if (!passe.length) return { charge: 0, raison: 'Poids du corps' };
    const der = passe[passe.length - 1].series;
    const max = Math.max(...der.map((s) => s.reps));
    return { charge: 0, raison: `Poids du corps · dernière fois ${max} reps max` };
  }
  if (!passe.length) {
    return { charge: null, raison: 'Premier essai : choisis une charge confortable' };
  }

  const der = passe[passe.length - 1];
  const charge = chargeDe(der.series);
  const max = toutAuMax(der.series, cible);
  const dur = jugeDur(der.series);
  const sousObjectif = (seriesListe) => seriesListe.some((s) => s.reps < cible.repsMin);

  if (max && !dur) {
    return {
      charge: arrondir(charge + def.increment),
      raison: `${cible.repsMax} reps partout la dernière fois : +${String(def.increment).replace('.', ',')} kg`,
    };
  }
  if (max && dur) {
    return { charge, raison: 'Objectif atteint mais jugé dur : on confirme avant de monter' };
  }
  if (sousObjectif(der.series)) {
    // Deux séances d'affilée sous l'objectif à la même charge : on allège.
    const avant = passe[passe.length - 2];
    if (avant && chargeDe(avant.series) === charge && sousObjectif(avant.series) && charge - def.increment > 0) {
      return { charge: arrondir(charge - def.increment), raison: "Deux séances sous l'objectif : on allège un peu" };
    }
    return { charge, raison: `Même charge : vise ${cible.repsMin} reps sur chaque série` };
  }
  return { charge, raison: `Même charge : vise ${cible.repsMax} reps sur chaque série` };
}

// 'hausse' | 'stable' | 'baisse' en comparant la dernière charge à celle d'il y a 3 séances.
export function tendance(passe) {
  if (passe.length < 2) return 'stable';
  const der = chargeDe(passe[passe.length - 1].series);
  const ref = chargeDe(passe[Math.max(0, passe.length - 4)].series);
  if (der > ref) return 'hausse';
  if (der < ref) return 'baisse';
  return 'stable';
}

// ---------- Suggestion intelligente d'exercice pour une case de séance ----------

/** Copie de l'historique, de la séance la plus récente à la plus ancienne. */
function trierRecentes(historique) {
  return [...historique].sort((a, b) => (a.date === b.date ? (b.debut || 0) - (a.debut || 0) : a.date < b.date ? 1 : -1));
}

/** Vrai si l'exercice `id` a au moins une série dans la séance `s`. */
function fait(s, id) {
  return s.exercices.some((e) => e.exo === id && e.series.length);
}

// Date de la dernière fois où l'exercice a été fait ('' si jamais).
export function derniereDate(historique, id) {
  let d = '';
  for (const s of historique) if (fait(s, id) && s.date > d) d = s.date;
  return d;
}

/**
 * Vrai si l'exercice stagne : au moins 3 séances de suite à la même charge, sans répétition gagnée
 * entre la première et la dernière des 3 dernières, et sans augmentation de charge méritée.
 * (Passer de 8 à 10 reps au même poids, c'est progresser : on garde l'exercice.)
 */
export function stagne(passe, cible) {
  if (seancesMemeCharge(passe) < 3) return false;
  const [avant, , der] = passe.slice(-3);
  if (toutAuMax(der.series, cible) && !jugeDur(der.series)) return false;
  // Même nombre de séries des deux côtés : une série ajoutée n'est pas un progrès.
  const n = Math.min(avant.series.length, der.series.length);
  const reps = (p) => p.series.slice(0, n).reduce((t, s) => t + s.reps, 0);
  return reps(der) <= reps(avant);
}

// Choisit l'exercice d'une case : garde ce qui progresse, change ce qui stagne,
// change les exercices secondaires toutes les 2 séances.
// Renvoie { exo, raison } ; nomDe sert à écrire la raison.
export function choisirPourCase(cas, historique, exclus, seanceId, nomDe = (id) => id) {
  const options = cas.options.filter((o) => !exclus.includes(o));
  if (!options.length) return null;
  const recentes = trierRecentes(historique);
  const duType = recentes.filter((s) => s.seance === seanceId);

  let dernier = null;
  for (const s of duType) {
    dernier = options.find((o) => fait(s, o));
    if (dernier) break;
  }
  if (!dernier) {
    // Jamais fait dans ce type de séance : on prend celui déjà pratiqué ailleurs, sinon le premier.
    dernier = options.find((o) => derniereDate(historique, o)) || options[0];
    return { exo: dernier, raison: '' };
  }

  const autre = () => options
    .filter((o) => o !== dernier)
    .sort((a, b) => (derniereDate(historique, a) < derniereDate(historique, b) ? -1 : 1))[0];

  const passe = historiqueExo(historique, dernier);
  const charge = passe.length ? chargeDe(passe[passe.length - 1].series) : 0;
  if (options.length > 1 && charge > 0 && stagne(passe, cibleFinale(exo(dernier), cas.cible))) {
    return { exo: autre(), raison: `${nomDe(dernier)} au même poids depuis ${seancesMemeCharge(passe)} séances, sans progrès : on change de variante` };
  }

  if (!cas.principal && options.length > 1) {
    let suite = 0;
    for (const s of duType) {
      if (fait(s, dernier)) suite++;
      else break;
    }
    if (suite >= 2) return { exo: autre(), raison: 'Pour varier' };
  }
  return { exo: dernier, raison: '' };
}

// ---------- Haltérophilie : charges en % du record ----------

/** Arrondit une charge de barre au kilo entier (jamais négative). */
function arrondiBarre(kg) {
  return Math.max(0, Math.round(kg));
}

// Plan de charges pour chaque série. Record inconnu : null partout (charge à choisir).
export function planHaltero(def, record, decalage = 0) {
  return def.pcts.map((pct) => (record ? arrondiBarre((record * (pct + decalage)) / 100) : null));
}

/** Limite de l'ajustement, en points de %. */
export const DECALAGE_MAX = 15;

/**
 * Après une séance : nouvel ajustement (en points de %) et nouveau record éventuel.
 * Record inconnu : il est estimé (meilleure charge réussie ÷ 0,8), puis réestimé à chaque séance réussie,
 * pour qu'un départ prudent ne bloque pas les charges. Un record saisi, lui, n'est jamais réestimé.
 * @param estime  vrai si le record actuel est une estimation
 */
export function bilanHaltero(def, series, cibleReps, record, decalage = 0, estime = false) {
  const ratees = series.reduce((t, s) => t + Math.max(0, cibleReps - s.reps), 0);
  const dur = series.some((s) => s.ressenti === 'dur');
  let nouveauDecalage = decalage;
  const reussie = series.length > 0 && ratees === 0 && !dur;
  if (reussie) nouveauDecalage = Math.min(DECALAGE_MAX, decalage + 2.5);
  else if (ratees >= 2) nouveauDecalage = Math.max(-DECALAGE_MAX, decalage - 2.5);

  const reussies = series.filter((s) => s.reps >= cibleReps).map((s) => Number(s.charge) || 0);
  const meilleure = reussies.length ? Math.max(...reussies) : 0;
  let nouveauRecord = record;
  if (!record) {
    if (meilleure) nouveauRecord = arrondiBarre(meilleure / 0.8);
    return { decalage: nouveauDecalage, record: nouveauRecord, recordBattu: false, estime: Boolean(meilleure), reussie };
  }
  if (meilleure > record) nouveauRecord = meilleure;
  if (estime && reussie) {
    // La charge la plus lourde du plan est passée : le record vaut au moins cette charge ÷ son %.
    const deduit = arrondiBarre(meilleure / (Math.max(...def.pcts) / 100));
    if (deduit > nouveauRecord) {
      nouveauRecord = deduit;
      nouveauDecalage = 2.5;
    }
  }
  return { decalage: nouveauDecalage, record: nouveauRecord, recordBattu: !estime && meilleure > record, estime, reussie };
}

// Nombre de séances consécutives (les plus récentes) à la même charge.
export function seancesMemeCharge(passe) {
  if (!passe.length) return 0;
  const c = chargeDe(passe[passe.length - 1].series);
  let n = 0;
  for (let i = passe.length - 1; i >= 0 && chargeDe(passe[i].series) === c; i--) n++;
  return n;
}
