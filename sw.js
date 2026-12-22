// Fonctionnement hors ligne (salle sans réseau).
// Changer VERSION à chaque mise en ligne pour que le téléphone récupère la nouvelle version.
const VERSION = 'suivi-muscu-0.13.0';
/** Début du nom des caches de l'appli : d'autres applis du même site (heikefr.github.io) ont les leurs. */
const PREFIXE = 'suivi-muscu-';
const FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
  'js/animations.js',
  'js/carte-muscles.js',
  'js/commun.js',
  'js/etat.js',
  'js/fenetres.js',
  'js/illustrations.js',
  'js/outils.js',
  'js/moteur/composition.js',
  'js/moteur/seance.js',
  'js/ecrans/accueil.js',
  'js/ecrans/circuit.js',
  'js/ecrans/etirements.js',
  'js/ecrans/composition.js',
  'js/ecrans/hyrox-seance.js',
  'js/ecrans/hyrox.js',
  'js/ecrans/planning.js',
  'js/ecrans/progression.js',
  'js/ecrans/reglages.js',
  'js/ecrans/seance-exercice.js',
  'js/ecrans/seance-fenetres.js',
  'js/ecrans/seance-fin.js',
  'js/ecrans/seance-recup.js',
  'js/metier/bilan.js',
  'js/metier/conseils.js',
  'js/metier/donnees.js',
  'js/metier/etirements.js',
  'js/metier/hyrox.js',
  'js/metier/import.js',
  'js/metier/planning.js',
  'js/metier/progression.js',
  'js/metier/stockage.js',
  'js/metier/validation.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' : toujours les fichiers du site, jamais une ancienne copie gardée par le navigateur.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith(PREFIXE) && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'activer') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)),
  );
});
