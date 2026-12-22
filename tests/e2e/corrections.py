"""Bugs corrigés dans la 0.12 : chacun est rejoué dans un iPhone simulé, pour qu'il ne revienne pas.

    python3 tests/e2e/corrections.py

Prérequis : serveur local (python3 -m http.server 8765 à la racine du dépôt), Playwright, Chrome.
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:8765/')
resultats = []
MAINTENANT = int(time.time() * 1000)
AUJ = time.strftime('%Y-%m-%d')
serie = lambda reps, charge, **k: {'reps': reps, 'charge': charge, 'ressenti': None, **k}


def exo(i, n, series):
    return {'exo': i, 'cible': {'series': n, 'repsMin': 8, 'repsMax': 10}, 'reps': 8, 'series': series, 'charge': 20, 'conseillee': 20, 'raison': ''}


def muscu(exercices, index=0, debut=MAINTENANT - 3000000):
    return {'version': 1, 'historique': [], 'enCours': {'seance': 'push', 'nom': 'Push', 'debut': debut, 'index': index, 'recup': None, 'chauffe': None, 'exercices': exercices}}


def circuit(etapes, debut, debut_etape=None, e=0):
    splits = [{'b': 0, 't': 0, 'e': i, 'texte': 'x', 'duree': 5, 'passe': False, 'repos': False, 'mesure': None} for i in range(e)]
    return {'version': 1, 'historique': [], 'enCoursHyrox': {'id': 'circuit:libre', 'nom': 'Test', 'debut': debut, 'blocs': [{'nom': 'Circuit', 'tours': 1, 'etapes': etapes}],
            'b': 0, 't': 0, 'e': e, 'debutEtape': debut_etape or debut, 'splits': splits, 'pause': None, 'signal': None, 'plan': None}}


minutee = lambda nom, s: {'texte': nom, 'dessin': 'h-repos', 'conseil': '', 'auto': True, 'duree': s}
libre = lambda nom: {'texte': nom, 'dessin': 'h-course', 'conseil': ''}


def verifier(nom, ok, detail=''):
    resultats.append(ok)
    print(('OK    ' if ok else 'ÉCART ') + nom + (f' : {detail}' if detail != '' else ''))


with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])

    def ouvrir(donnees=None, brut=None):
        ctx = nav.new_context(viewport={'width': 440, 'height': 956}, is_mobile=True, has_touch=True, locale='fr-FR', timezone_id='Europe/Paris')
        pg = ctx.new_page()
        pg.erreurs = []
        pg.on('pageerror', lambda e: pg.erreurs.append(str(e)))
        pg.goto(URL + 'manifest.webmanifest')
        if brut or donnees:
            pg.evaluate("v => localStorage.setItem('suivi-muscu', v)", brut or json.dumps(donnees))
        pg.goto(URL)
        pg.wait_for_selector('h1')
        return pg

    lire = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('suivi-muscu'))")

    def importer(pg, contenu):
        pg.click('[aria-label="Réglages"]')
        pg.set_input_files('input[type=file]', {'name': 's.json', 'mimeType': 'application/json', 'buffer': json.dumps(contenu).encode()})
        pg.wait_for_selector('.feuille')

    # --- Sauvegardes ---
    sauvegarde = {'version': 1, 'exporte': '2026-12-20T10:00:00.000Z', 'historique': [{'id': 'a', 'date': '2026-12-01', 'seance': 'push', 'nom': 'Push', 'exercices': []}],
                  'notes': {'presse': 'cran 4'}, 'recupExo': {'presse': 60}, 'recupAuto': False, 'hyroxProfil': {'mode': 'libre', 'genre': 'femme', 'reperes': {'course10k': 3300}}, 'hyroxAjust': {'ergo': 1}}
    pg = ouvrir()
    importer(pg, sauvegarde)
    d = lire(pg)
    verifier('import sur un téléphone neuf : tout revient', d['notes'] == {'presse': 'cran 4'} and d['recupExo'] == {'presse': 60} and d['recupAuto'] is False and d['hyroxProfil']['reperes'] == {'course10k': 3300} and d['hyroxAjust'] == {'ergo': 1}, pg.inner_text('.feuille h2'))
    pg = ouvrir({'version': 1, 'historique': [{'id': 'b', 'date': '2026-12-10', 'seance': 'pull', 'nom': 'Pull', 'exercices': []}], 'notes': {'presse': 'cran 6'}})
    importer(pg, sauvegarde)
    pg.click('[data-action="import-completer"]')
    d = lire(pg)
    verifier('ajouter ce qui manque : le téléphone garde ses données', len(d['historique']) == 2 and d['notes'] == {'presse': 'cran 6'})
    pg = ouvrir({'version': 1, 'historique': [{'id': 'b', 'date': '2026-12-10', 'seance': 'pull', 'nom': 'Pull', 'exercices': []}]})
    importer(pg, sauvegarde)
    pg.click('[data-action="import-restaurer"]')
    verifier('tout remplacer', [s['id'] for s in lire(pg)['historique']] == ['a'])
    pg = ouvrir()
    piege = {'version': 1, 'historique': [{'id': 'h', 'date': AUJ, 'debut': 1, 'fin': 2, 'seance': 'hyrox:ergo', 'nom': '<img src=x onerror="window.PIEGE=1">', 'exercices': [], 'hyrox': {'total': 100, 'splits': [], 'ressenti': '<img src=x onerror="window.PIEGE=1">'}}]}
    importer(pg, piege)
    pg.click('.feuille >> text=OK')
    pg.click('[aria-label="Retour"]')
    pg.click('.jour.auj')
    pg.click('.feuille [data-action="voir-seance"]')
    pg.wait_for_timeout(200)
    verifier('fichier piégé : aucun code lancé', not pg.evaluate('window.PIEGE'))
    pg = ouvrir(brut='{"version":1,"historique":[{"id":"s1","date":"2026-12-01","exerc')
    verifier('données abîmées : prévenu, copie gardée', pg.locator('h2:has-text("abîmées")').count() == 1 and pg.evaluate("Object.keys(localStorage).some(k => k.includes('illisible'))"))

    # --- Musculation ---
    pg = ouvrir(muscu([exo('dc-barre', 3, [serie(8, 20)] * 3), exo('pec-deck', 3, [serie(8, 20)])], 1))
    pg.click('[data-action="options"]')
    pg.click('[data-action="passer-exo"]')
    demande = pg.locator('h2:has-text("dernier exercice")').count() == 1
    pg.click('.feuille [data-action="fermer"]')
    verifier('passer le dernier exercice : on demande avant', demande and pg.locator('h1:has-text("Pec deck")').count() == 1)
    pg.click('[data-action="fin-anticipee"]')
    pg.click('.feuille [data-action="terminer"]')
    pg.click('[data-action="etir-retour"]')
    verifier('étirements : retour possible à la séance', pg.locator('h1:has-text("Pec deck")').count() == 1)
    pg = ouvrir(muscu([exo('dc-barre', 1, []), exo('pec-deck', 1, [serie(8, 20, t=MAINTENANT - 60000)])]))
    pg.click('[data-action="valider"]')
    pg.click('[data-action="terminer-seance"]')
    pg.click('[data-action="etir-passer"]')
    pg.click('.choix-ressenti >> text=Dur')
    verifier('fin de séance : « dur » va à la série faite en dernier', [e['exo'] for e in lire(pg)['historique'][-1]['exercices'] if e['series'][-1]['ressenti'] == 'dur'] == ['dc-barre'])
    hier = MAINTENANT - 15 * 3600000  # commencée il y a 15 h, dernière série 40 min plus tard, jamais terminée
    pg = ouvrir(muscu([exo('dc-barre', 3, [serie(8, 20, t=hier + 15 * 60000), serie(8, 20, t=hier + 40 * 60000)])], debut=hier))
    pg.click('[data-action="fin-anticipee"]')
    pg.click('.feuille [data-action="terminer"]')
    pg.click('[data-action="etir-passer"]')
    verifier('séance oubliée : durée réelle', pg.inner_text('.case >> nth=0').split() == ['40', 'minutes'], pg.inner_text('.case >> nth=0').replace('\n', ' '))
    pg = ouvrir(muscu([exo('exercice-supprime', 3, [])]))
    pg.click('[data-action="valider"]')
    pg.wait_for_selector('#temps')
    verifier('exercice retiré du catalogue : la séance continue', pg.locator('#temps').count() == 1 and not pg.erreurs)
    pg.click('[data-action="gene"]')
    pg.fill('#gene-note', 'Pincement')
    pg.click('.feuille .puce:has-text("Épaule")')
    verifier('gêne : le texte reste quand on choisit la zone', pg.input_value('#gene-note') == 'Pincement')

    # --- Hyrox ---
    n = int(time.time() * 1000)
    pg = ouvrir(circuit([minutee('Vélo', 300), minutee('Rameur', 300)], n - 30000))
    pg.click('[data-action="quitter-h"]')
    pg.click('[data-action="pause-h"]')
    pg.evaluate("() => { const V = Date.now; Date.now = () => V.call(Date) + 3600e3; }")
    pg.click('[data-action="reprendre-h"]')
    pg.wait_for_timeout(600)
    verifier('« Revenir plus tard » : le chrono Hyrox attend', pg.locator('.etape-h h1:has-text("Vélo")').count() == 1, pg.inner_text('#h-temps') + ' restantes')
    pg = ouvrir(circuit([libre('Course'), libre('Sled push'), libre('Course 2')], n - 60000))
    b = pg.locator('[data-action="etape-ok"]').bounding_box()
    for _ in range(2):
        pg.touchscreen.tap(b['x'] + 100, b['y'] + 30)
        pg.wait_for_timeout(120)
    verifier('double appui : une seule étape passée', lire(pg)['enCoursHyrox']['e'] == 1)
    pg.click('[data-action="etape-retour"]')
    pg.wait_for_timeout(300)
    verifier('étape précédente : son chrono continue', lire(pg)['enCoursHyrox']['e'] == 0 and pg.inner_text('#h-temps') >= '1:00', pg.inner_text('#h-temps'))
    n = int(time.time() * 1000)
    pg = ouvrir(circuit([minutee('Vélo', 5), minutee('Rameur', 3)], n - 5000, n, 1))
    pg.click('[data-action="quitter-h"]')
    pg.wait_for_selector('text=Séance terminée', timeout=8000)
    verifier('circuit fini pendant que « Quitter » est ouvert', not pg.locator('.feuille').count() and not pg.erreurs)
    pg = ouvrir(circuit([libre('Course')], n))
    pg.click('[data-action="quitter-h"]')
    pg.click('[data-action="pause-h"]')
    pg.click('text=Voir les séances Hyrox')
    pg.click('button.choix >> nth=1')
    pg.click('[data-action="go-hyrox"]')
    verifier('une séance en cours n\'est jamais écrasée', lire(pg)['enCoursHyrox']['nom'] == 'Test' and pg.locator('h2:has-text("déjà en cours")').count() == 1)
    profil = {'mode': 'competition', 'date': '2099-04-11', 'niveau': 'open', 'format': 'duo', 'genre': 'femme', 'hyroxParSemaine': 1, 'reperes': {}}
    pg = ouvrir({'version': 1, 'hyroxProfil': profil, 'historique': [{'id': 'a', 'date': AUJ, 'seance': 'push', 'nom': 'Push', 'debut': 1, 'fin': 2, 'exercices': [{'exo': 'dc-barre', 'nom': 'x', 'series': [serie(8, 20)]}]}]})
    pg.click('.nav >> text=Hyrox')
    faite = pg.locator('.ligne-plan.faite').all_inner_texts()
    verifier('plan : bon nom de la muscu faite, et de la suivante', len(faite) == 1 and 'Push' in faite[0] and pg.locator('button:has-text("Muscu, Pull")').count() == 1)
    verifier('plan : la date de départ est enregistrée', bool(lire(pg)['hyroxProfil'].get('debutPlan')))
    pg.click('[data-action="hyrox-profil"]')
    pg.locator('[data-repere="course10k"]').press_sequentially('5500')
    verifier('temps tapé sans « : »', pg.input_value('[data-repere="course10k"]') == '55:00', pg.input_value('[data-repere="course10k"]'))
    pg = ouvrir({'version': 1, 'historique': [{'id': 'h', 'date': AUJ, 'debut': 1, 'fin': 2, 'seance': 'hyrox:ergo', 'nom': 'Intervalles ergo', 'exercices': [], 'hyrox': {'total': 3000, 'splits': [], 'ressenti': None}}]})
    pg.click('.nav >> text=Progression')
    pg.click('[data-action="historique"]')
    verifier('Historique : les séances Hyrox s\'affichent sans séance de muscu', pg.locator('button:has-text("Intervalles ergo")').count() == 1)
    nav.close()

print(f"\n{len(resultats)} vérifications · {resultats.count(False)} écart(s)")
sys.exit(0 if all(resultats) else 1)
