// =====================================================================
// Forme des données : téléphone neuf, et remise d'aplomb de ce qu'on lit
// ---------------------------------------------------------------------
// Tout ce qui vient du téléphone ou d'un fichier de sauvegarde passe par valider() :
// chaque champ a le bon type, et ce qui est inutilisable est écarté. Un fichier abîmé
// ou trafiqué ne peut donc ni bloquer l'appli, ni glisser du code dans les écrans.
// Les champs inconnus d'une séance sont gardés tels quels (données d'une autre version).
// Fonctions pures : testées par tests/validation.test.js.
// =====================================================================

/** Données d'un téléphone neuf. */
export function vide() {
  return {
    version: 1, historique: [], exclus: [], enCours: null,
    // recordsEstimes : records d'haltérophilie estimés par l'appli (et non saisis), réestimés à chaque séance.
    records: {}, recordsEstimes: {}, haltero: {}, seancesPerso: [],
    hyroxProfil: null, hyroxAjust: {}, enCoursHyrox: null,
    // notes : réglages personnels par exercice ; sauvegarde : date de la dernière et fréquence du rappel (jours, 0 = jamais)
    notes: {}, sauvegarde: { derniere: null, rappel: 7 },
    // alertes : douleur ou gêne signalée par exercice { date, zone, note } ;
    // recupCat / recupExo : temps de récup choisis par catégorie / par exercice (secondes).
    alertes: {}, recupCat: {}, recupExo: {},
    // recupAuto : à la fin de la récup, retour automatique à l'exercice (réglable).
    // circuits : circuits Hyrox libres enregistrés { id, nom, tours, etapes } (voir metier/hyrox.js).
    // semaineType : séances prévues par jour (0 = lundi … 6 = dimanche), répétées chaque semaine ;
    // semaines : semaines modifiées à la main, par lundi { date: [{ id, cle, compo }] } (voir metier/planning.js).
    recupAuto: true, circuits: [], semaineType: {}, semaines: {},
  };
}

// ---------- Briques ----------

const estObjet = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const objet = (v) => (estObjet(v) ? v : {});
const liste = (v) => (Array.isArray(v) ? v : []);
/** Nombre positif ou nul, sinon la valeur de secours. */
const nombre = (v, secours = 0) => (v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : secours);
const texte = (v, secours = '') => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : secours);
const estDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const parmi = (v, choix, secours = null) => (choix.includes(v) ? v : secours);
const RESSENTIS = ['facile', 'correct', 'dur'];

/** Garde les entrées d'un objet dont la valeur, une fois traitée, n'est pas nulle. */
function entrees(v, traiter) {
  return Object.fromEntries(Object.entries(objet(v)).map(([k, x]) => [k, traiter(x, k)]).filter(([, x]) => x != null));
}
const nombres = (v) => entrees(v, (x) => nombre(x, null));

// ---------- Séances ----------

const series = (v) => liste(v).filter(estObjet)
  .map((s) => ({ ...s, reps: nombre(s.reps), charge: nombre(s.charge), ressenti: parmi(s.ressenti, RESSENTIS) }));

const cible = (c) => {
  const repsMin = nombre(c?.repsMin, 8);
  return { ...objet(c), series: Math.max(1, Math.round(nombre(c?.series, 3))), repsMin, repsMax: Math.max(repsMin, nombre(c?.repsMax, repsMin)) };
};

const splits = (v) => liste(v).filter(estObjet)
  .map((x) => ({ ...x, b: nombre(x.b), t: nombre(x.t), e: nombre(x.e), texte: texte(x.texte), duree: nombre(x.duree) }));

/** Séance faite ; null si elle n'a ni date ni identifiant (inutilisable). */
function seanceFaite(s) {
  if (!estObjet(s) || !estDate(s.date) || !texte(s.id)) return null;
  const propre = {
    ...s, id: texte(s.id), debut: nombre(s.debut), fin: nombre(s.fin), seance: texte(s.seance), nom: texte(s.nom),
    exercices: liste(s.exercices).filter((e) => estObjet(e) && texte(e.exo))
      .map((e) => ({ ...e, exo: texte(e.exo), nom: texte(e.nom), series: series(e.series) })),
  };
  if (s.hyrox) propre.hyrox = { ...objet(s.hyrox), total: nombre(s.hyrox.total), splits: splits(s.hyrox.splits), ressenti: parmi(s.hyrox.ressenti, RESSENTIS) };
  return propre;
}

/** Séance de muscu en cours ; null si elle est inutilisable. */
function seanceEnCours(ec) {
  if (!estObjet(ec)) return null;
  const exercices = liste(ec.exercices).filter((e) => estObjet(e) && texte(e.exo)).map((e) => ({
    ...e, exo: texte(e.exo), cible: cible(e.cible), series: series(e.series), reps: nombre(e.reps, 8),
    charge: nombre(e.charge, null), conseillee: nombre(e.conseillee, null), raison: texte(e.raison),
    ...(Array.isArray(e.plan) ? { plan: e.plan.map((x) => nombre(x, null)) } : {}),
  }));
  if (!exercices.length) return null;
  const index = Math.min(exercices.length - 1, nombre(ec.index));
  const r = ec.recup;
  const recupOk = estObjet(r) && exercices[r.exoIndex]?.series[r.serieIndex];
  return {
    ...ec, exercices, index, debut: nombre(ec.debut, Date.now()), seance: texte(ec.seance), nom: texte(ec.nom),
    recup: recupOk ? { ...r, fin: nombre(r.fin), duree: Math.max(1, nombre(r.duree, 60)) } : null,
  };
}

/** Séance Hyrox en cours ; null si l'étape courante n'existe pas. */
function hyroxEnCours(h) {
  if (!estObjet(h) || !liste(h.blocs)[h.b]?.etapes?.[h.e]) return null;
  const blocs = h.blocs.filter((b) => estObjet(b) && Array.isArray(b.etapes));
  if (blocs.length !== h.blocs.length) return null;
  return {
    ...h, id: texte(h.id), nom: texte(h.nom), t: nombre(h.t), debut: nombre(h.debut, Date.now()), debutEtape: nombre(h.debutEtape, Date.now()),
    pause: h.pause ? nombre(h.pause, null) : null, splits: splits(h.splits),
    blocs: blocs.map((b) => ({ ...b, nom: texte(b.nom), tours: Math.max(1, nombre(b.tours, 1)) })),
  };
}

// ---------- Séances enregistrées, planning, profil ----------

function seancePerso(s) {
  if (!estObjet(s) || !texte(s.id)) return null;
  return { ...s, id: texte(s.id), nom: texte(s.nom, 'Ma séance'), exercices: liste(s.exercices).filter((x) => typeof x === 'string'), ...(s.cibles ? { cibles: entrees(s.cibles, cible) } : {}) };
}

function circuit(c) {
  if (!estObjet(c) || !texte(c.id) || !Array.isArray(c.etapes)) return null;
  return {
    ...c, id: texte(c.id), nom: texte(c.nom, 'Mon circuit'), tours: Math.max(1, Math.round(nombre(c.tours, 1))),
    etapes: c.etapes.filter(estObjet).map((e) => ({ ...e, type: texte(e.type), unite: parmi(e.unite, ['m', 'reps', 's'], 'reps'), valeur: nombre(e.valeur, 1), charge: nombre(e.charge, null) })),
  };
}

function semaine(s) {
  return entrees(s, (items, date) => (estDate(date) ? liste(items).filter((it) => estObjet(it) && texte(it.id) && texte(it.cle)).map((it) => ({
    ...it, id: texte(it.id), cle: texte(it.cle),
    ...(it.compo ? { compo: liste(it.compo).filter((k) => estObjet(k) && texte(k.exo)).map((k) => ({ ...k, exo: texte(k.exo), role: texte(k.role), cible: k.cible ? cible(k.cible) : null })) } : {}),
  })) : null));
}

function profilHyrox(p) {
  if (!estObjet(p)) return null;
  return {
    ...p, mode: parmi(p.mode, ['competition', 'libre'], 'libre'), date: estDate(p.date) ? p.date : '',
    hyroxParSemaine: Math.min(3, Math.max(1, Math.round(nombre(p.hyroxParSemaine, 2)))), reperes: nombres(p.reperes),
    debutPlan: estDate(p.debutPlan) ? p.debutPlan : null,
  };
}

const alerte = (a) => (estObjet(a) && estDate(a.date) ? { ...a, zone: texte(a.zone) || null, note: texte(a.note) } : null);

/**
 * Remet d'aplomb des données lues (ancienne version, fichier abîmé) : chaque champ a une valeur sûre.
 * Renvoie null si ce ne sont pas des données de l'appli.
 */
export function valider(d) {
  if (!estObjet(d) || d.version !== 1 || !Array.isArray(d.historique)) return null;
  // Champs propres au fichier exporté : ils n'ont rien à faire dans les données du téléphone.
  const { exporte, appli, versionAppli, ...reste } = d;
  return {
    ...vide(),
    ...reste,
    historique: d.historique.map(seanceFaite).filter(Boolean),
    enCours: seanceEnCours(d.enCours),
    enCoursHyrox: hyroxEnCours(d.enCoursHyrox),
    exclus: liste(d.exclus).filter((x) => typeof x === 'string'),
    records: nombres(d.records),
    recordsEstimes: entrees(d.recordsEstimes, (x) => (x === true ? true : null)),
    // Ajustements en points de % : ils peuvent être négatifs.
    haltero: entrees(d.haltero, (x) => (Number.isFinite(x) ? x : null)),
    hyroxAjust: entrees(d.hyroxAjust, (x) => (Number.isFinite(x) ? x : null)),
    seancesPerso: liste(d.seancesPerso).map(seancePerso).filter(Boolean),
    hyroxProfil: profilHyrox(d.hyroxProfil),
    notes: entrees(d.notes, (x) => texte(x) || null),
    alertes: entrees(d.alertes, alerte),
    recupCat: nombres(d.recupCat),
    recupExo: nombres(d.recupExo),
    sauvegarde: { derniere: estDate(d.sauvegarde?.derniere) ? d.sauvegarde.derniere : null, rappel: nombre(d.sauvegarde?.rappel, 7) },
    recupAuto: d.recupAuto !== false,
    circuits: liste(d.circuits).map(circuit).filter(Boolean),
    semaineType: entrees(d.semaineType, (x, j) => (/^[0-6]$/.test(j) ? liste(x).filter((c) => typeof c === 'string') : null)),
    semaines: entrees(d.semaines, (x, lundi) => (estDate(lundi) ? semaine(x) : null)),
  };
}
