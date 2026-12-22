import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Repère le code oublié : fonctions exportées que personne n'utilise, actions sans bouton,
// classes CSS sans élément, icônes inutilisées, fichiers absents du mode hors ligne.
// Ces vérifications lisent le texte des fichiers : elles ne lancent pas l'appli.

const RACINE = new URL('..', import.meta.url).pathname;
const lire = (f) => readFileSync(join(RACINE, f), 'utf8');

function fichiersJs(dossier) {
  return readdirSync(join(RACINE, dossier)).flatMap((f) => {
    const p = `${dossier}/${f}`;
    if (statSync(join(RACINE, p)).isDirectory()) return fichiersJs(p);
    return p.endsWith('.js') ? [p] : [];
  });
}

const JS = fichiersJs('js');
const SOURCES = Object.fromEntries(JS.map((f) => [f, lire(f)]));
const TESTS = readdirSync(join(RACINE, 'tests')).filter((f) => f.endsWith('.test.js')).map((f) => lire(`tests/${f}`)).join('\n');
const TOUT_JS = Object.values(SOURCES).join('\n');
const sansCommentaires = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const compte = (texte, mot) => (texte.match(new RegExp(`(?<![\\w$])${mot.replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) || []).length;

test('chaque fonction exportée sert ailleurs (dans un autre fichier ou un test)', () => {
  const orphelins = [];
  for (const [f, s] of Object.entries(SOURCES)) {
    for (const [, nom] of s.matchAll(/^export (?:async )?(?:function\*?|const|let|class) (\w+)/gm)) {
      const ailleurs = Object.entries(SOURCES).some(([g, x]) => g !== f && compte(sansCommentaires(x), nom));
      if (!ailleurs && !compte(TESTS, nom)) orphelins.push(`${f} : ${nom}`);
    }
  }
  assert.deepEqual(orphelins, [], 'export inutile : retirer « export » ou la fonction');
});

test('chaque fonction ou constante interne est utilisée dans son fichier', () => {
  const orphelins = [];
  for (const [f, s] of Object.entries(SOURCES)) {
    const code = sansCommentaires(s);
    for (const [, nom] of code.matchAll(/^(?:async )?(?:function\*?|const|let|class) (\w+)/gm)) {
      if (compte(code, nom) < 2) orphelins.push(`${f} : ${nom}`);
    }
  }
  assert.deepEqual(orphelins, []);
});

// Écrans qui déclarent des actions (clic sur [data-action]). app.js gère la navigation.
const ECRANS = JS.filter((f) => f.startsWith('js/ecrans/') && /export const actions\b/.test(SOURCES[f]));
const NAVIGATION = ['onglet', 'ecran', 'fermer', 'voile'];

test('chaque action a un bouton, et chaque bouton une action', async () => {
  const declarees = new Set(NAVIGATION);
  const sansBouton = [];
  // Un nom d'action est « utilisé » s'il apparaît entre guillemets ailleurs que dans sa déclaration
  // (data-action="x", ou un nom choisi par le code : cond ? 'a' : 'b', bouton('x', …)).
  const code = sansCommentaires(TOUT_JS);
  for (const f of ECRANS) {
    const { actions } = await import(`../${f}`);
    for (const nom of Object.keys(actions)) {
      declarees.add(nom);
      const e = nom.replace(/[-$]/g, '\\$&');
      const cites = (code.match(new RegExp(`['"\`]${e}['"\`]`, 'g')) || []).length;
      const declaration = new RegExp(`^\\s*(?:async )?'${e}'\\s*\\(`, 'm').test(SOURCES[f]) ? 1 : 0;
      if (cites - declaration < 1) sansBouton.push(`${f} : ${nom}`);
    }
  }
  assert.deepEqual(sansBouton, [], 'action jamais appelée');
  // « importer » est un champ fichier : app.js l'écoute sur l'événement change.
  const boutons = new Set([...code.matchAll(/data-action="([\w-]+)"/g)].map((m) => m[1]));
  const orphelins = [...boutons].filter((a) => !declarees.has(a) && a !== 'importer');
  assert.deepEqual(orphelins, [], 'bouton sans action');
});

test('chaque icône sert', () => {
  const commun = SOURCES['js/commun.js'];
  const bloc = commun.slice(commun.indexOf('export const ICONES'));
  const noms = [...bloc.slice(0, bloc.indexOf('\n};')).matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1]);
  assert.ok(noms.length > 10);
  // Les icônes du menu du bas sont prises par leur nom d'onglet (ICONES[id]).
  const onglets = [...commun.matchAll(/\bb\('(\w+)'/g)].map((m) => m[1]);
  const inutiles = noms.filter((n) => !new RegExp(`ICONES\\.${n}\\b`).test(TOUT_JS) && !onglets.includes(n));
  assert.deepEqual(inutiles, []);
});

const CSS = lire('css/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
// Classes fabriquées par le code (`prevu-${…}`) : introuvables telles quelles dans le texte.
const CLASSES_CALCULEES = ['prevu-muscu', 'prevu-hyrox', 'roule-haut', 'roule-bas'];

test('chaque classe CSS est utilisée par un écran', () => {
  const balisage = TOUT_JS + lire('index.html');
  const classes = new Set([...CSS.replace(/\{[^}]*\}/g, '{}').matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  const e = (c) => c.replace(/-/g, '\\-');
  const inutiles = [...classes].filter((c) => !CLASSES_CALCULEES.includes(c)
    && !new RegExp(`(?<![\\w-])${e(c)}(?![\\w-])`).test(balisage));
  assert.deepEqual(inutiles, [], 'classe sans élément : la retirer de style.css');
  for (const c of CLASSES_CALCULEES) assert.ok(CSS.includes(`.${c}`), `${c} n'est plus dans style.css : la retirer de la liste`);
});

test('chaque sélecteur CSS est déclaré une seule fois', () => {
  const vus = new Map();
  const sansAnimations = CSS.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  for (const [, s] of sansAnimations.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    for (const un of s.split(',').map((x) => x.trim().replace(/\s+/g, ' '))) vus.set(un, (vus.get(un) || 0) + 1);
  }
  const doublons = [...vus].filter(([, n]) => n > 1).map(([s]) => s);
  assert.deepEqual(doublons, [], 'sélecteur en double : fusionner les deux règles');
});

test('le mode hors ligne (sw.js) connaît tous les fichiers, et rien de plus', () => {
  const sw = lire('sw.js');
  const liste = [...sw.slice(sw.indexOf('FICHIERS')).matchAll(/^\s+'([^']+)',?$/gm)].map((m) => m[1]);
  for (const f of JS) assert.ok(liste.includes(f), `${f} manque dans sw.js`);
  for (const f of liste) assert.ok(f === './' || existsSync(join(RACINE, f)), `${f} est dans sw.js mais n'existe pas`);
  assert.equal(new Set(liste).size, liste.length, 'fichier en double dans sw.js');
});

test('même numéro de version dans etat.js et sw.js', () => {
  const app = lire('js/etat.js').match(/VERSION = '([\d.]+)'/)?.[1];
  const sw = lire('sw.js').match(/VERSION = 'suivi-muscu-([\d.]+)'/)?.[1];
  assert.ok(app && sw);
  assert.ok(sw === app || sw === `${app}.0`, `etat.js ${app} / sw.js ${sw}`);
});
