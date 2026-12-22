"""Nouveautés de la 0.13, jouées dans un iPhone simulé avec la vraie horloge :
correction et suppression d'une série, historique complet, vague Hyrox, écran qui se remet en veille.

    python3 tests/e2e/nouveautes.py

Prérequis : serveur local (python3 -m http.server 8765 à la racine du dépôt), Playwright, Chrome.
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:8765/')
resultats = []
ms = lambda: int(time.time() * 1000)
serie = lambda reps, charge: {'reps': reps, 'charge': charge, 'ressenti': None, 't': ms()}


def exo(i, n, series, **k):
    return {'exo': i, 'cible': {'series': n, 'repsMin': 8, 'repsMax': 10}, 'reps': 8, 'series': series, 'charge': 20, 'conseillee': 20, 'raison': '', **k}


def muscu(exercices, index=0, recup=None):
    return {'version': 1, 'historique': [], 'enCours': {'seance': 'push', 'nom': 'Push', 'debut': ms() - 3000000, 'index': index, 'recup': recup, 'chauffe': None, 'exercices': exercices}}


def hyrox(etapes, e=0, depuis=0, tours=2, nom='Sled'):
    n = ms()
    return {'version': 1, 'historique': [], 'enCoursHyrox': {'id': 'force-hyrox', 'nom': 'Test', 'debut': n - 60000, 'blocs': [{'nom': nom, 'tours': tours, 'etapes': etapes}],
            'b': 0, 't': 0, 'e': e, 'debutEtape': n - depuis * 1000, 'splits': [], 'pause': None, 'signal': None, 'plan': None}}


effort = lambda t, **k: {'texte': t, 'dessin': 'h-course', 'conseil': '', **k}
repos = lambda s: {'texte': f'Repos {s} s', 'dessin': 'h-repos', 'repos': s}


def verifier(nom, ok, detail=''):
    resultats.append(bool(ok))
    print(('OK    ' if ok else 'ÉCART ') + nom + (f' : {detail}' if detail != '' else ''))


with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    erreurs = []

    def ouvrir(donnees, script=None, **options):
        ctx = nav.new_context(viewport={'width': 440, 'height': 956}, is_mobile=True, has_touch=True, locale='fr-FR', timezone_id='Europe/Paris', **options)
        if script:
            ctx.add_init_script(script)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: erreurs.append(str(e)))
        pg.goto(URL + 'manifest.webmanifest')
        pg.evaluate("v => localStorage.setItem('suivi-muscu', v)", json.dumps(donnees))
        pg.goto(URL)
        pg.wait_for_selector('h1')
        return pg

    lire = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('suivi-muscu'))")
    pret = lambda pg: pg.wait_for_function("!document.querySelector('#app.fige, .voile.ferme')")

    # --- Valider : le disque glisse, sans jamais compter deux fois ni rien perdre ---
    pg = ouvrir(muscu([exo('dc-barre', 3, []), exo('pec-deck', 3, [])]))
    b = pg.locator('[data-action="valider"]').bounding_box()
    for _ in range(3):
        pg.touchscreen.tap(b['x'] + 100, b['y'] + 30)
        pg.wait_for_timeout(120)
    pg.wait_for_selector('#temps')
    verifier('trois appuis rapides sur « Valider » : une seule série', len(lire(pg)['enCours']['exercices'][0]['series']) == 1)
    pg = ouvrir(muscu([exo('dc-barre', 3, [])]))
    pg.click('[data-action="valider"]')
    pg.reload()
    pg.wait_for_selector('#temps')
    verifier('appli fermée pendant l\'animation : la série est enregistrée', len(lire(pg)['enCours']['exercices'][0]['series']) == 1)

    pg = ouvrir(muscu([exo('dc-barre', 3, [serie(8, 20)] * 2), exo('pec-deck', 3, [])]))
    # Largeur de la page mesurée à chaque image pendant l'animation : elle ne doit pas bouger.
    pg.evaluate("() => { window.largeur = 0; const f = () => { window.largeur = Math.max(window.largeur, document.documentElement.scrollWidth); requestAnimationFrame(f); }; f(); }")
    pg.click('[data-action="valider"]')
    pg.wait_for_selector('#temps')
    pg.click('[data-action="fin-anticipee"]')
    pg.click('.feuille [data-action="terminer"]')
    pg.click('[data-action="etir-passer"]')
    pg.wait_for_timeout(1500)
    verifier('les animations ne font jamais déborder la page', pg.evaluate('window.largeur') == 440, f"{pg.evaluate('window.largeur')} px")

    # --- Corriger une série ---
    pg = ouvrir(muscu([exo('dc-barre', 3, [serie(8, 20), serie(8, 200)])]))
    pg.click('.cases-series .faite >> nth=1')
    pg.click('.feuille .val-saisie')
    pg.fill('#saisie-valeur', '21,25')
    pg.press('#saisie-valeur', 'Enter')
    pg.click('.feuille [aria-label="Plus"]')
    pg.click('[data-action="corriger-ok"]')
    s = lire(pg)['enCours']['exercices'][0]['series']
    verifier('série corrigée au clavier (200 → 21,25 kg)', (s[1]['charge'], s[1]['reps'], s[0]['charge']) == (21.25, 9, 20), pg.inner_text('.cases-series .faite >> nth=1').replace('\n', ' '))
    pg = ouvrir(muscu([exo('snatch', 3, [serie(1, 40)], plan=[40, 40, 40], cible={'series': 3, 'repsMin': 2, 'repsMax': 2})]))
    pg.click('.cases-series .faite')
    for _ in range(4):
        pg.click('.feuille [aria-label="Plus"]')
    pg.click('[data-action="corriger-ok"]')
    verifier('haltéro : jamais plus de reps réussies que prévu', lire(pg)['enCours']['exercices'][0]['series'][0]['reps'] == 2)
    pg = ouvrir(muscu([exo('dc-barre', 3, [serie(8, 20)])]))
    pg.click('[data-action="valider"]')
    pg.click('[data-action="corriger-serie"]')
    pg.click('[data-action="corriger-retirer"]')
    pg.click('[data-action="corriger-retirer"]')
    pret(pg)
    ec = lire(pg)['enCours']
    verifier('série validée par erreur : supprimée, retour à l\'exercice', len(ec['exercices'][0]['series']) == 1 and ec['recup'] is None and pg.locator('[data-action="valider"]').inner_text() == 'Valider la série 2')
    fini = {'fin': ms() + 60000, 'duree': 60, 'exoIndex': 1, 'serieIndex': 0, 'flashe': False, 'finSeance': True}
    pg = ouvrir(muscu([exo('dc-barre', 1, [serie(8, 20)]), exo('pec-deck', 1, [serie(8, 20)])], 1, fini))
    pg.click('[data-action="ma-seance"]')
    pg.click('.tuile.faite >> nth=0')
    pg.click('.feuille [data-action="corriger-serie"]')
    pg.click('[data-action="corriger-retirer"]')
    pg.click('[data-action="corriger-retirer"]')
    pret(pg)
    pg.click('[data-action="retour-seance"]')
    ec = lire(pg)['enCours']
    verifier('tout était fini, une série retirée d\'un autre exercice : il redevient le suivant', ec['index'] == 0 and ec['recup']['finSeance'] is False and pg.locator('[data-action="terminer-seance"]').count() == 0)

    # --- Hyrox : les repos passent tout seuls, sous tes yeux seulement ---
    pg = ouvrir(hyrox([effort('25 m sled push'), repos(2), effort('25 m sled pull')], 1))
    pg.wait_for_selector('.vague', timeout=6000)
    annonce = pg.inner_text('.vague').replace('\n', ' / ')
    pg.wait_for_timeout(1000)
    h = lire(pg)['enCoursHyrox']
    verifier('repos fini : la vague annonce l\'étape, qui démarre', 'Sled pull / 25 m, tour 1 sur 2' in annonce and h['e'] == 2 and h['splits'][-1]['duree'] == 2, annonce)
    pg = ouvrir(hyrox([repos(2), effort('1 km course', mesure='course1k')], 0, tours=1))
    pg.wait_for_timeout(4000)
    verifier('séance test : le chrono d\'une étape mesurée attend ton appui', lire(pg)['enCoursHyrox']['e'] == 0 and 'Terminé' in pg.inner_text('#h-sous'))
    pg = ouvrir(hyrox([repos(30), effort('25 m sled push')], 0, depuis=120))
    pg.wait_for_timeout(900)
    verifier('repos fini pendant que le téléphone était rangé : il attend ton appui', lire(pg)['enCoursHyrox']['e'] == 0 and pg.locator('.vague').count() == 0)
    pg = ouvrir(hyrox([effort('25 m sled push'), repos(60)], tours=3))
    pg.click('.suite-h')
    verifier('« Ensuite » ouvre toutes les étapes', pg.locator('.feuille .etape.active').count() == 1 and pg.locator('.feuille .etape-repos').count() == 1)

    # --- Écran allumé seulement pendant la séance ---
    VERROU = "window.demandes = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.demandes++; return { release() {}, addEventListener() {} }; } } });"
    pg = ouvrir(muscu([exo('dc-barre', 3, [serie(8, 20)])]), VERROU)
    pendant = pg.evaluate('window.demandes')
    pg.click('[data-action="quitter"]')
    pg.click('[data-action="pause"]')
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_timeout(100)
    verifier('« Revenir plus tard » : le téléphone peut se mettre en veille', pendant == 1 and pg.evaluate('window.demandes') == 1)
    pg.click('[data-action="reprendre"]')
    pg.wait_for_timeout(100)
    verifier('reprise : l\'écran reste allumé à nouveau', pg.evaluate('window.demandes') == 2)

    # --- Historique complet ---
    jours = lambda n: time.strftime('%Y-%m-%d', time.localtime(time.time() - n * 86400))
    h = [{'id': f's{i}', 'date': jours(i * 3), 'debut': 1000000 + i, 'fin': 1000000 + i + 3000000, 'seance': 'push', 'nom': 'Push', 'exercices': [{'exo': 'dc-barre', 'nom': 'x', 'series': [serie(8, 20)]}]} for i in range(150)]
    h.append({'id': 'h', 'date': jours(400), 'debut': 1, 'fin': 2, 'seance': 'hyrox:ergo', 'nom': 'Intervalles ergo', 'exercices': [], 'hyrox': {'total': 3000, 'splits': [], 'ressenti': None}})
    pg = ouvrir({'version': 1, 'historique': h})
    pg.click('.nav >> text=Progression')
    pg.click('[data-action="historique"]')
    n1 = pg.locator('[data-action="voir-seance"]').count()
    while pg.locator('[data-action="histo-suite"]').count():
        pg.click('[data-action="histo-suite"]')
    n2 = pg.locator('[data-action="voir-seance"]').count()
    pg.click('.puce:has-text("Hyrox")')
    pg.click('[data-action="voir-seance"]')
    verifier('historique : 151 séances, même celle d\'il y a plus d\'un an', (n1, n2) == (60, 151) and pg.inner_text('.feuille h2') == 'Intervalles ergo', f'{n1} puis {n2}')

    # --- Animations réduites : rien ne bouge, tout marche ---
    pg = ouvrir(muscu([exo('dc-barre', 3, [])]), reduced_motion='reduce')
    pg.click('[data-action="valider"]')
    verifier('« Réduire les animations » : passage direct à la récup', pg.locator('#temps').count() == 1 and pg.locator('#app.fige').count() == 0)
    verifier('aucune erreur', not erreurs, erreurs or '')
    nav.close()

print(f"\n{len(resultats)} vérifications · {resultats.count(False)} écart(s)")
sys.exit(0 if all(resultats) else 1)
