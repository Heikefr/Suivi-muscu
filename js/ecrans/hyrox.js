// =====================================================================
// Onglet Hyrox : profil, plan et choix d'une séance
// ---------------------------------------------------------------------
// Sans profil : présentation. Avec une compétition à venir : le plan de la semaine.
// Sinon : le mode libre. La séance elle-même est dans hyrox-seance.js.
// =====================================================================

import { ICONES, grandeCarte, nav, pastille, visuelDessin } from '../commun.js';
import { prochaineSeance } from '../moteur/composition.js';
import { d, enregistrer, toast, ui } from '../etat.js';
import { illustration } from '../illustrations.js';
import { seance } from '../metier/donnees.js';
import {
  CHARGES, LIBRES, allureTexte, debutDePlan, dureeCircuit, dureeSeance, ecrireTemps, genererPlan, joursRestants, lireTemps, niveauCharges,
  noteCharge, repartitionConseillee, seanceHyrox, semaineEnCours, semainesRestantes, suggestionLibre,
} from '../metier/hyrox.js';
import { aujourdhui, dateCourte, dateLongue, esc, ilYa, mmss } from '../outils.js';

/** Nom d'un élément du plan (séance Hyrox, muscu ou jour J). */
function nomItem(it) {
  if (it.type === 'hyrox') return seanceHyrox(it.id).nom;
  if (it.type === 'muscu') return 'Muscu';
  return 'Jour J';
}

/** Les blocs d'une séance type, adaptés au ressenti. */
const blocsDe = (s) => s.blocs(s.fixe ? 0 : d.hyroxAjust[s.id] || 0);

/** Durée estimée d'une séance : « environ 65 min ». */
function dureeSeanceHyrox(s) {
  return `environ ${dureeSeance(blocsDe(s), d.hyroxProfil?.reperes)} min`;
}

/** Schéma de la première étape du bloc principal d'une séance type. */
export function dessinHyrox(id) {
  const blocs = seanceHyrox(id).blocs(0);
  return (blocs.find((b) => b.nom !== 'Échauffement') || blocs[0]).etapes[0].dessin;
}

/** Ce que le ressenti a changé dans une séance : « +1 tour », « −5 min » ; '' si rien. */
function texteAjust(s) {
  const a = s.fixe ? 0 : d.hyroxAjust[s.id] || 0;
  if (!a) return '';
  const signe = a > 0 ? '+' : '−';
  return s.pasMinutes ? `${signe}${Math.abs(a) * s.pasMinutes} min` : `${signe}${Math.abs(a)} tour${Math.abs(a) > 1 ? 's' : ''}`;
}

/** Résumé en une ligne du bloc principal d'une séance. */
function resumeEtapes(s) {
  const blocs = blocsDe(s);
  const p = blocs.find((b) => b.nom !== 'Échauffement' && b.nom !== 'Retour au calme') || blocs[0];
  const etapes = p.etapes.filter((e) => !e.repos).map((e) => e.texte);
  const liste = etapes.length > 4 ? `${etapes.slice(0, 4).join(', ')}…` : etapes.join(', ');
  return p.tours > 1 ? `${p.tours} tours : ${liste}` : liste;
}

/** Circuits enregistrés (en lignes), et les deux boutons du bas. */
function blocCircuits(avecLibre = false) {
  const liste = d.circuits.map((c) => `<button class="choix" data-action="circuit-ouvrir" data-id="${esc(c.id)}">
      <span class="repere-disque vide hyrox"></span><span><span class="nom">${esc(c.nom)}</span><span class="petit">Circuit de ${c.tours} tour${c.tours > 1 ? 's' : ''}, environ ${dureeCircuit(c)} min</span></span>${ICONES.suite}</button>`).join('');
  return `${liste ? `<div>${liste}</div>` : ''}
    <div class="${avecLibre ? 'grille2' : 'pile'}">
      ${avecLibre ? '<button class="btn-ajout" data-action="hyrox-libre">Séance libre</button>' : ''}
      <button class="btn-ajout" data-action="circuit-nouveau">Nouveau circuit</button>
    </div>`;
}

/** Présentation, tant qu'aucun profil n'existe. */
function ecranHyroxIntro() {
  return `<main class="ecran avec-nav theme-hyrox">
    <div class="entete">${pastille('hyrox')}<div><h1>Prépare ton Hyrox</h1></div></div>
    ${carteReprise()}
    <div class="u-t-18 u-interligne-1-45">Indique une date de compétition et l'appli construit ton plan semaine par semaine. Ou entraîne-toi librement, sans date.</div>
    <div class="petit">Tes repères (10 km, rameur, SkiErg) servent à calculer tes allures. Si tu ne les connais pas, la séance test les mesure.</div>
    <button class="btn-principal" data-action="hyrox-profil">Créer mon profil Hyrox</button>
    <button class="btn-secondaire" data-action="hyrox-libre">Voir les séances Hyrox</button>
    ${blocCircuits()}
  </main>${nav('hyrox')}`;
}

/** Grande carte « Séance en cours », s'il y en a une. */
function carteReprise() {
  const h = d.enCoursHyrox;
  if (!h) return '';
  return grandeCarte({ univers: 'hyrox', quand: 'Séance en cours', titre: h.nom, bouton: 'Reprendre', attrs: 'data-action="reprendre-h"', visuel: visuelDessin(h.blocs[h.b]?.etapes[h.e]?.dessin, h.nom) });
}

/** Grande carte d'une séance type. */
function carteSeance(id, quand) {
  const s = seanceHyrox(id);
  return grandeCarte({ univers: 'hyrox', quand, titre: s.nom, sous: dureeSeanceHyrox(s), bouton: 'Voir la séance', attrs: `data-action="hyrox-apercu" data-id="${id}"`, visuel: visuelDessin(dessinHyrox(id), s.nom) });
}

/** Ce qui a déjà été fait dans la semaine `w` du plan : séances Hyrox par identifiant, séances de muscu dans l'ordre. */
function faitesSemaine(w) {
  const dans = d.historique.filter((s) => s.date >= w.debut && s.date <= w.fin && !s.importee);
  const hy = {};
  const mu = [];
  for (const s of dans) {
    if (s.seance?.startsWith('hyrox:')) {
      const id = s.seance.slice(6);
      (hy[id] = hy[id] || []).push(s);
    } else mu.push(s);
  }
  return { hy, mu };
}

/**
 * Ce que la carte Hyrox de l'accueil doit montrer, selon la situation.
 * etat : 'encours' (séance commencée), 'sans-profil', 'plan' (prochaine séance du plan),
 *        'plan-fait' (séances Hyrox de la semaine déjà faites) ou 'libre' (séance suggérée).
 */
export function resumeHyrox() {
  if (d.enCoursHyrox) return { etat: 'encours' };
  const p = d.hyroxProfil;
  if (!p) return { etat: 'sans-profil' };
  const auj = aujourdhui();
  if (p.mode !== 'competition' || semainesRestantes(p.date, auj) === 0) {
    const s = seanceHyrox(suggestionLibre(d.historique));
    return { etat: 'libre', id: s.id, titre: s.nom };
  }
  const w = semaineEnCours(genererPlan(p, auj), auj);
  const { hy } = faitesSemaine(w);
  // Première séance Hyrox de la semaine qui n'a pas encore été faite.
  const reste = w.items.filter((it) => it.type === 'hyrox').find((it) => {
    if (hy[it.id]?.length) { hy[it.id].shift(); return false; }
    return true;
  });
  if (!reste) return { etat: 'plan-fait' };
  const s = seanceHyrox(reste.id);
  return { etat: 'plan', id: s.id, titre: s.nom };
}

/** Écran principal de l'onglet : le plan de la semaine, ou les séances libres sans compétition à venir. */
export function ecranHyrox() {
  const p = d.hyroxProfil;
  if (!p) return ecranHyroxIntro();
  const auj = aujourdhui();
  if (p.mode !== 'competition' || semainesRestantes(p.date, auj) === 0) return ecranHyroxLibre(false);

  const plan = genererPlan(p, auj);
  const w = semaineEnCours(plan, auj);
  const j = joursRestants(p.date, auj);
  const { hy, mu } = faitesSemaine(w);
  let muscuAVenir = 0;
  let prochaine = '';
  const lignes = w.items.map((it) => {
    if (it.type === 'competition') {
      return `<div class="choix"><span class="repere-disque hyrox"></span><span><span class="nom">Jour J</span><span class="petit">${dateLongue(p.date)}, bonne compétition&nbsp;!</span></span></div>`;
    }
    let faite = null;
    if (it.type === 'hyrox' && hy[it.id]?.length) faite = hy[it.id].shift();
    if (it.type === 'muscu' && mu.length) faite = mu.shift();
    const u = it.type === 'hyrox' ? 'hyrox' : '';
    // Muscu : le nom de la séance faite, sinon la suivante dans l'ordre Push, Pull, Jambes.
    const muscuId = it.type === 'muscu' && !faite ? prochaineSeance(muscuAVenir++) : null;
    const titre = it.type === 'hyrox' ? seanceHyrox(it.id).nom : `Muscu, ${faite ? faite.nom || 'séance' : seance(muscuId).nom}`;
    if (faite) {
      const info = `Faite ${ilYa(faite.date)}${faite.hyrox?.ressenti ? `, ${faite.hyrox.ressenti}` : ''}`;
      return `<div class="choix ligne-plan faite"><span class="repere-disque ${u}"></span><span><span class="nom">${esc(titre)}</span><span class="petit">${info}</span></span>${ICONES.coche}</div>`;
    }
    // La prochaine séance Hyrox de la semaine a droit à la grande carte.
    if (it.type === 'hyrox' && !prochaine) { prochaine = carteSeance(it.id, 'Prochaine séance'); return ''; }
    const action = it.type === 'hyrox' ? `data-action="hyrox-apercu" data-id="${it.id}"` : `data-action="composer" data-id="${muscuId}"`;
    const sous = it.type === 'hyrox' ? `${esc(resumeEtapes(seanceHyrox(it.id)))}, ${dureeSeanceHyrox(seanceHyrox(it.id))}` : 'À faire cette semaine';
    return `<button class="choix ligne-plan" ${action}><span class="repere-disque vide ${u}"></span><span><span class="nom">${esc(titre)}</span><span class="petit">${sous}</span></span>${ICONES.suite}</button>`;
  }).join('');
  const nbHy = w.items.filter((x) => x.type === 'hyrox').length;
  const nbMu = w.items.filter((x) => x.type === 'muscu').length;
  const contenu = [`${nbHy} Hyrox`, nbMu ? `${nbMu} muscu` : ''].filter(Boolean).join(' et ');
  return `<main class="ecran avec-nav theme-hyrox">
    <div class="entete">
      ${pastille('hyrox')}
      <div><h1 class="u-t-44">${j <= 0 ? "C'est le jour J" : `J-${j}`}</h1><div class="petit">Compétition le ${dateLongue(p.date)}</div></div>
      <button class="btn-icone" data-action="hyrox-profil" aria-label="Profil Hyrox">${ICONES.reglages}</button>
    </div>
    ${carteReprise()}
    ${barrePlan(plan, w)}
    <div class="ligne u-justifie-space-between"><div class="u-t-16"><strong>Semaine ${w.index + 1} sur ${plan.length}</strong><span class="sur-titre">, ${contenu}</span></div><button class="btn-lien u-c-accent" data-action="voir-plan">Tout le plan</button></div>
    ${d.enCoursHyrox ? '' : prochaine}
    <div>${lignes}</div>
    ${blocCircuits(true)}
  </main>${nav('hyrox')}`;
}

/** Le plan en une barre : un disque par semaine, groupés par phase, le jour J au bout. */
function barrePlan(plan, w) {
  const phases = [];
  for (const x of plan) {
    if (phases[phases.length - 1]?.nom !== x.phase) phases.push({ nom: x.phase, semaines: [] });
    phases[phases.length - 1].semaines.push(x);
  }
  const etat = (x) => (x.index < w.index ? 'fait' : x.index === w.index && x.phase !== 'Compétition' ? 'cours' : x.phase === 'Compétition' ? 'jour-j' : '');
  // « Compétition » est trop long pour un seul disque d'un plan de 16 semaines.
  const nom = (n) => (n !== 'Compétition' ? n : plan.length <= 8 ? 'Jour J' : '');
  return `<button class="barre-plan" data-action="voir-plan" aria-label="Phase ${w.phase}, semaine ${w.index + 1} sur ${plan.length} : voir tout le plan">${phases.map((f) => `<span style="flex:${f.semaines.length}"><span class="semaines">${f.semaines.map((x) => `<i class="${etat(x)}"></i>`).join('')}</span><span class="phase ${f.nom === w.phase ? 'ici' : ''}">${nom(f.nom)}</span></span>`).join('')}</button>`;
}

/** Liste des séances libres ; `avecRetour` = ouverte depuis le plan. */
export function ecranHyroxLibre(avecRetour) {
  const p = d.hyroxProfil;
  const sug = suggestionLibre(d.historique);
  const derniere = (id) => d.historique.filter((s) => s.seance === `hyrox:${id}`).reduce((m, s) => (s.date > m ? s.date : m), '');
  const carte = (id) => {
    const s = seanceHyrox(id);
    const der = derniere(id);
    return `<button class="choix" data-action="hyrox-apercu" data-id="${id}">
      <span class="mini-dessin">${illustration(dessinHyrox(id), s.nom, 60)}</span>
      <span><span class="nom">${esc(s.nom)}</span><span class="petit">${dureeSeanceHyrox(s)}${der ? `, faite ${ilYa(der)}` : ''}</span></span>${ICONES.suite}</button>`;
  };
  const passee = p?.mode === 'competition' && semainesRestantes(p.date, aujourdhui()) === 0;
  const der = derniere(sug);
  return `<main class="ecran ${avecRetour ? '' : 'avec-nav'} theme-hyrox">
    <div class="entete">
      ${avecRetour ? `<button class="btn-icone" data-action="onglet" data-id="hyrox" aria-label="Retour">${ICONES.retour}</button>` : pastille('hyrox')}
      <div><h1>Hyrox libre</h1></div>
      ${avecRetour ? '' : `<button class="btn-icone" data-action="hyrox-profil" aria-label="Profil Hyrox">${ICONES.reglages}</button>`}
    </div>
    ${avecRetour ? '' : carteReprise()}
    ${passee ? `<div class="bandeau">Ta compétition du ${dateCourte(p.date)} est passée. Entre une nouvelle date dans ton profil pour un nouveau plan.</div>` : ''}
    ${carteSeance(sug, `Suggérée, ${der ? `faite ${ilYa(der)}` : 'jamais faite'}`)}
    <div>${LIBRES.filter((x) => x !== sug).map(carte).join('')}
      <button class="choix" data-action="hyrox-apercu" data-id="test">
        <span class="mini-dessin">${illustration('h-repos', 'Séance test', 60)}</span>
        <span><span class="nom">Séance test</span><span class="petit">Mesure tes repères : 1 km course, SkiErg et rameur</span></span>${ICONES.suite}</button>
    </div>
    ${blocCircuits()}
  </main>${avecRetour ? '' : nav('hyrox')}`;
}

/** Allure, charge et précisions d'une étape, dans l'ordre. */
export function infosEtape(e, reperes) {
  const al = allureTexte(e, reperes);
  return [al && /\d/.test(al) ? `à ${al}` : al, noteCharge(e, niveauCharges(d.hyroxProfil)), e.detail].filter(Boolean);
}

/** Sépare la quantité du nom : « 25 m sled push » → ['25 m', 'Sled push'], « 20 wall balls » → ['20 reps', 'Wall balls']. */
export function partiesEtape(e) {
  if (e.repos) return [e.texte.replace(/^Repos /, ''), 'Repos'];
  const m = e.texte.match(/^(\d[\d\s,]*?)(?:\s?(km|m|min|s))?\s+(\D.*)$/);
  if (!m) return ['', e.texte];
  return [`${m[1].trim()} ${m[2] || 'reps'}`, m[3].charAt(0).toUpperCase() + m[3].slice(1)];
}

/** Ligne d'une étape (schéma, allure, charge) ; `etat` : faite, active… ; `duree` : son temps, une fois faite. */
export function ligneEtape(e, reperes, etat = '', duree = null) {
  if (e.repos) return `<div class="etape-repos ${etat}">${esc(e.texte)}</div>`;
  const info = infosEtape(e, reperes).join(', ');
  return `<div class="etape ${etat}">
    <span class="mini-dessin">${illustration(e.dessin, e.texte, 60)}</span>
    <span class="txt"><span class="nom">${esc(e.texte)}</span>${info ? `<span class="petit">${esc(info)}</span>` : ''}</span>
    ${duree != null ? `<span class="petit">${duree}</span>` : ''}
  </div>`;
}

/** Aperçu d'une séance avant de la démarrer. */
export function ecranHyroxApercu() {
  const s = seanceHyrox(ui.hyroxApercu);
  const reperes = d.hyroxProfil?.reperes || {};
  const ajust = texteAjust(s);
  // Échauffement et retour au calme : en petit, côte à côte. Le reste : une ligne par étape, avec la charge.
  const court = (e) => {
    const [quantite, nom] = partiesEtape(e);
    return `<div>${illustration(e.dessin, e.texte, 84)}<strong>${esc(quantite)}</strong><span class="petit">${esc(nom.replace(/ facile$/, ''))}</span></div>`;
  };
  const blocs = blocsDe(s).map((b) => {
    const annexe = b.nom === 'Échauffement' || b.nom === 'Retour au calme';
    return `<div class="bloc-seance"><div class="bloc-tete"><h2>${esc(b.nom)}</h2>${b.tours > 1 ? `<span>${b.tours} tours</span>` : ''}</div>
      ${annexe && b.etapes.length <= 3 ? `<div class="etapes-courtes">${b.etapes.map(court).join('')}</div>` : b.etapes.map((e) => ligneEtape(e, reperes)).join('')}
    </div>`;
  }).join('');
  return `<main class="ecran theme-hyrox">
    <div class="entete-seance">
      <button class="btn-icone" data-action="onglet" data-id="hyrox" aria-label="Retour">${ICONES.retour}</button>
      <div class="u-gras-600 u-t-17">${dureeSeanceHyrox(s)}</div><span></span>
    </div>
    <div class="pile u-ecart-8"><h1 class="u-t-44">${esc(s.nom)}</h1><div class="sur-titre">${esc(s.description)}</div>
      ${ajust ? `<div class="u-c-accent u-gras-600">Adaptée à ton ressenti : ${ajust}</div>` : ''}</div>
    ${blocs}
    ${Object.keys(reperes).length ? '' : '<div class="petit">Sans repères, les allures sont données en sensations. Renseigne-les dans ton profil ou fais la séance test.</div>'}
    <div class="barre-action"><button class="btn-principal" data-action="go-hyrox" data-id="${s.id}">Démarrer</button></div>
  </main>`;
}

/** Formulaire du profil Hyrox (le brouillon est dans ui.hp). */
export function ecranHyroxProfil() {
  const f = ui.hp;
  const auj = aujourdhui();
  const restantes = f.mode === 'competition' ? semainesRestantes(f.date, auj) : 0;
  const conseil = repartitionConseillee(restantes);
  const puce = (champ, v, t) => `<button class="puce ${f[champ] === v ? 'on' : ''}" data-action="hp" data-champ="${champ}" data-v="${v}" aria-pressed="${f[champ] === v}">${t}</button>`;
  const repere = (cle, label, unite, diviseur) => {
    const s = lireTemps(f.reperes[cle]);
    return `<label class="repere"><span class="lib">${label}</span>
      <input data-repere="${cle}" inputmode="numeric" placeholder="mm:ss" value="${esc(f.reperes[cle] || '')}" aria-label="${label}, temps">
      <span class="petit al" id="al-${cle}">${s ? `${mmss(s / diviseur)} ${unite}` : 'Je ne sais pas'}</span></label>`;
  };
  return `<main class="ecran theme-hyrox">
    <div class="ligne">
      <button class="btn-icone" data-action="onglet" data-id="hyrox" aria-label="Retour">${ICONES.retour}</button>
      <h1 class="u-flex-1">Ton profil Hyrox</h1>
    </div>
    <div class="segment">
      <button class="${f.mode === 'competition' ? 'on' : ''}" data-action="hp" data-champ="mode" data-v="competition">Préparer une compétition</button>
      <button class="${f.mode === 'libre' ? 'on' : ''}" data-action="hp" data-champ="mode" data-v="libre">Hyrox libre</button>
    </div>
    ${f.mode === 'competition' ? `<label class="carte ligne">
      <span class="pile u-ecart-2 u-flex-1"><span class="petit">Date de la compétition</span>
      <input type="date" id="hp-date" class="champ-date" min="${auj}" value="${esc(f.date || '')}"></span>
      <span class="label u-c-accent">${restantes ? `${restantes} semaine${restantes > 1 ? 's' : ''}` : ''}</span>
    </label>` : ''}
    <div class="pile u-ecart-8">
      <div class="sur-titre">Catégorie</div>
      <div class="puces">${puce('niveau', 'open', 'Open')}${puce('niveau', 'pro', 'Pro')}</div>
      <div class="puces">${puce('format', 'solo', 'Solo')}${puce('format', 'duo', 'Duo')}${puce('format', 'relais', 'Relais')}</div>
      <div class="puces">${puce('genre', 'femme', 'Femme')}${puce('genre', 'homme', 'Homme')}${f.format === 'duo' ? puce('genre', 'mixte', 'Mixte') : ''}</div>
      ${f.format === 'relais' ? '<div class="petit">En relais, chacun prend les charges de son sexe : choisis le tien.</div>' : ''}
      <div class="carte petit u-interligne-1-5">${(() => {
    const n = niveauCharges(f);
    if (!n) return 'Choisis femme ou homme pour voir tes charges de compétition.';
    const c = CHARGES[n];
    return `<strong class="u-c-accent">Charges niveau ${n}</strong> · sled push ${c.sledPush} kg · sled pull ${c.sledPull} kg (traîneau compris) · farmers 2 × ${c.farmers} kg · sac ${c.fentes} kg · wall ball ${c.wallball} kg`;
  })()}</div>
    </div>
    <div class="pile u-ecart-8">
      <div class="sur-titre">Tes 3 séances par semaine</div>
      <div class="carte pile u-ecart-10">
        <div class="ligne"><span class="u-flex-1 u-gras-600">Hyrox</span>
          <div class="stepper"><button data-action="hp-h" data-d="-1" aria-label="Moins d'Hyrox">−</button><div class="val u-lmin-40">${f.hyroxParSemaine}</div><button data-action="hp-h" data-d="1" aria-label="Plus d'Hyrox">+</button></div></div>
        <div class="ligne"><span class="u-flex-1 u-gras-600">Muscu</span><div class="val chiffre u-t-20 u-lmin-40 u-aligne-center u-md-48">${3 - f.hyroxParSemaine}</div></div>
        <div class="petit u-c-accent">${f.mode === 'competition' && restantes ? `Conseillé à ${restantes} semaine${restantes > 1 ? 's' : ''} de la compétition : ${conseil} Hyrox + ${3 - conseil} muscu` : `Conseillé : ${conseil} Hyrox + ${3 - conseil} muscu`}</div>
      </div>
    </div>
    <div class="pile u-ecart-8">
      <div class="sur-titre">Tes repères (pour calculer tes allures)</div>
      <div class="carte pile u-ecart-0 u-pad-4-14">
        ${repere('course10k', '10 km course', '/km', 10)}
        ${repere('rameur1k', '1 000 m rameur', '/500 m', 2)}
        ${repere('ski1k', '1 000 m SkiErg', '/500 m', 2)}
      </div>
      <div class="petit">Tape seulement les chiffres : 5500 donne 55:00. Laisse vide si tu ne sais pas, la séance test les mesure pour toi.</div>
    </div>
    <div class="barre-action">
      <button class="btn-principal" data-action="hp-ok">${f.mode === 'competition' ? (d.hyroxProfil ? 'Enregistrer et mettre à jour le plan' : 'Créer mon plan') : 'Enregistrer'}</button>
    </div>
  </main>`;
}

/** Fenêtres de l'onglet Hyrox (voir fenetres.js). */
export const fenetres = {
  plan: {
    theme: 'theme-hyrox',
    html: () => {
      const plan = genererPlan(d.hyroxProfil, aujourdhui());
      const ici = semaineEnCours(plan, aujourdhui()).index;
      return `<h2>Tout le plan</h2>
      <div>${plan.map((w, i) => `${w.phase !== plan[i - 1]?.phase ? `<div class="groupe-titre">${w.phase}</div>` : ''}<div class="semaine-plan ${w.index < ici ? 'passee' : w.index === ici ? 'ici' : ''}">
        <div class="titre-plan"><span>Semaine ${w.index + 1}${w.index === ici ? ', en ce moment' : ''}</span><span>${dateCourte(w.debut)} au ${dateCourte(w.fin)}</span></div>
        <div class="petit">${w.items.map(nomItem).join(', ')}</div>
      </div>`).join('')}</div>
      <button class="btn-principal" data-action="fermer">Fermer</button>`;
    },
  },
};

/** Actions des boutons de ce fichier (attribut data-action dans le HTML). */
export const actions = {
  'hyrox-profil'() {
    const p = d.hyroxProfil;
    const r = p?.reperes || {};
    ui.hp = {
      mode: p?.mode || 'competition', date: p?.date || '', niveau: p?.niveau || 'open', format: p?.format || 'solo',
      genre: p?.genre || '', hyroxParSemaine: p?.hyroxParSemaine || 2,
      reperes: { course10k: ecrireTemps(r.course10k), rameur1k: ecrireTemps(r.rameur1k), ski1k: ecrireTemps(r.ski1k) },
    };
    ui.ecran = 'hyrox-profil';
    window.scrollTo(0, 0);
  },
  hp(el) {
    ui.hp[el.dataset.champ] = el.dataset.v;
    // Mixte n'existe qu'en duo.
    if (ui.hp.format !== 'duo' && ui.hp.genre === 'mixte') ui.hp.genre = '';
  },
  'hp-h'(el) { ui.hp.hyroxParSemaine = Math.min(3, Math.max(1, ui.hp.hyroxParSemaine + Number(el.dataset.d))); },
  'hp-ok'() {
    const f = ui.hp;
    if (f.mode === 'competition' && (!f.date || f.date < aujourdhui())) { toast('Choisis une date de compétition à venir'); return false; }
    if (!f.genre) { toast('Choisis femme ou homme, pour tes charges'); return false; }
    const reperes = {};
    for (const [k, v] of Object.entries(f.reperes)) {
      const s = lireTemps(v);
      if (v && !s) { toast('Vérifie tes temps : 5500 pour 55:00'); return false; }
      if (s) reperes[k] = s;
    }
    // Le plan garde sa date de départ, sauf si la compétition change : il repart alors de cette semaine.
    const avant = d.hyroxProfil;
    const memePlan = avant?.mode === 'competition' && avant.date === f.date && avant.debutPlan;
    const debutPlan = f.mode !== 'competition' ? null : memePlan ? avant.debutPlan : debutDePlan(aujourdhui());
    d.hyroxProfil = { mode: f.mode, date: f.mode === 'competition' ? f.date : (avant?.date || ''), debutPlan, niveau: f.niveau, format: f.format, genre: f.genre, hyroxParSemaine: f.hyroxParSemaine, reperes };
    enregistrer();
    ui.ecran = 'hyrox';
    toast(f.mode === 'competition' && !memePlan ? 'Plan créé' : 'Profil enregistré');
    return false;
  },
  'hyrox-libre'() { ui.ecran = 'hyrox-libre'; window.scrollTo(0, 0); },
  'hyrox-apercu'(el) { ui.hyroxApercu = el.dataset.id; ui.planHyrox = null; ui.ecran = 'hyrox-apercu'; window.scrollTo(0, 0); },
  'voir-plan'() { ui.modal = { type: 'plan' }; },
};
