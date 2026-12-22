# Suivi muscu

Appli web pour suivre mes séances de musculation sur iPhone.

- Programme Push · Pull · Jambes, 3 séances par semaine
- Poids conseillé par double progression : quand toutes les séries atteignent le haut de la fourchette de reps, la charge suivante augmente ; l'exercice ne change que s'il stagne (3 séances au même poids sans rep gagnée)
- Validation série par série, minuteur de récup automatique (calé sur l'heure de fin, juste à la seconde même après un verrouillage). À la fin, « la vague » remplit l'écran et annonce la série suivante
- Une série validée se corrige ou se supprime : toucher sa case, ou « Corriger la série » pendant la récup
- Progression par exercice, historique complet mois par mois, catalogue avec conseils d'exécution (recherche, tri par muscle)
- Planning de la semaine : semaine type (Réglages), semaine modifiable, séances faites / prévues / pas faites
- Séances enregistrées (« Mes séances ») et circuits Hyrox libres composés étape par étape
- Poids tapé au clavier (virgule acceptée : disques de 1,25 kg) ; choix du prochain exercice pendant la récup (machine prise)
- Pendant l'exercice : dernière série de la dernière fois et record ; une barre d'haltères se charge d'un disque à chaque série
- Cadenas dans l'onglet Exercices : un exercice bloqué n'est plus proposé
- « Comme la dernière fois » : exactement les exercices de la dernière séance, ajouts compris
- Étirements de fin de séance (muscu), choisis d'après les exercices faits : un à la fois, temps conseillé, chrono facultatif, « Passer » à tout moment
- Fonctionne hors ligne une fois installée

## Installation sur iPhone

Ouvrir l'adresse GitHub Pages dans Safari, puis Partager → « Sur l'écran d'accueil ».

## Données

Tout reste sur le téléphone (aucune donnée personnelle dans ce dépôt).
Réglages → « Exporter une sauvegarde » pour garder une copie ; « Importer un fichier » accepte
une sauvegarde de l'appli (tout remplacer, ou ajouter seulement ce qui manque) ou l'ancien suivi Google Sheet exporté en CSV.

## Développement

Aucun outil de compilation : HTML, CSS et JavaScript modules.
Tests : `npm test` (Node 22). Une mise à jour s'installe seule, mais attend la fin d'une séance ou d'une saisie. Penser à changer `VERSION` dans `js/etat.js` et `sw.js` à chaque mise en ligne,
et à lister tout nouveau fichier JS dans `sw.js` (les tests le vérifient).

Police : celle de l'iPhone (San Francisco), rien à télécharger.

Idée visuelle : une barre d'haltères qui se charge. Disque plein = fait, vide = en cours ou prévu, petit et sombre = à venir (semaine, séance, plan Hyrox). Fond noir, pas de contours, un seul élément fort par écran, gros chiffres. Les animations s'arrêtent si l'iPhone est réglé sur « Réduire les animations ».

Couleurs : musculation en gris argent, Hyrox en jaune, haltérophilie en orange (variables en tête de `css/style.css`).

Hyrox : profil (compétition à date ou libre), plan semaine par semaine jusqu'à la compétition (sa date de départ est enregistrée dans le profil), séances types guidées avec chronos (étapes, repos, EMOM), allures calculées depuis les repères, séance test.

## Organisation du code

Pas d'outil de construction : du HTML, du CSS et du JavaScript en modules, lus tels quels par le navigateur.

| Dossier / fichier | Rôle |
| --- | --- |
| `js/app.js` | Point d'entrée : choix de l'écran, clics, démarrage, mise à jour |
| `js/etat.js` | Données enregistrées (`d`) et état de l'affichage (`ui`) |
| `js/outils.js`, `js/commun.js` | Outils (dates, nombres) et éléments d'interface partagés |
| `js/animations.js` | Le disque qui glisse sur la barre, la vague, la fermeture d'une fenêtre |
| `js/moteur/` | Ce qui modifie la séance en cours, sans affichage : `composition.js` (choisir les exercices), `seance.js` (démarrer, avancer, terminer une séance de musculation) |
| `js/fenetres.js` | Registre des fenêtres qui s'ouvrent par-dessus l'écran : chaque écran déclare les siennes (`export const fenetres`) |
| `js/carte-muscles.js` | Silhouettes face et dos de la carte des muscles travaillés |
| `js/illustrations.js` | Schémas des exercices, dessinés par du code (muscle travaillé en rouge) |
| `js/ecrans/` | Un fichier par écran (l'accueil « Ma semaine » est dans `accueil.js`) ou groupe d'écrans, avec les actions de ses boutons et ses fenêtres. Séance de musculation : `seance-exercice.js` (échauffement, exercice), `seance-recup.js` (récup, choix du suivant, « Ma séance »), `seance-fin.js`, `seance-fenetres.js` (réglages d'un exercice, saisie au clavier, note, gêne…), `etirements.js` (étirements avant d'enregistrer). `planning.js` : fenêtre d'un jour, semaine type, « Mes séances » ; `circuit.js` : circuit Hyrox libre |
| `js/metier/` | Calculs sans affichage, couverts par les tests : catalogue, progression, bilans (muscles, records, sauvegarde), règles de récup, erreurs à éviter et échauffements (`conseils.js`), Hyrox et circuits libres, planning de la semaine (`planning.js`), étirements de fin de séance (`etirements.js`), import, stockage, forme des données (`validation.js` : tout ce qui est lu passe par elle) |
| `css/style.css` | Rangé par écran (sommaire en tête) : bases, composants communs, fenêtres, thèmes, puis un bloc par écran et les classes utilitaires (`u-…`) |
| `tests/*.test.js` | Tests des calculs : `npm test`. `code-mort.test.js` signale le code oublié (export ou action inutilisés, classe CSS sans élément, fichier absent de `sw.js`) |
| `tests/e2e/` | Parcours complet dans un iPhone simulé (`parcours.py`, pour comparer deux versions) et test des minuteurs avec la vraie horloge (`minuteur.py` : récup, vague, retour automatique à l'exercice, chrono Hyrox, étapes automatiques d'un circuit, chrono des étirements) barre d'avancement de la séance (`barres.py`) bugs corrigés rejoués un par un (`corrections.py`) et nouveautés de la 0.13 (`nouveautes.py`) |
