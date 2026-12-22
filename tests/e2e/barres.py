"""Barre d'avancement en haut de la séance : est-ce qu'elle suit bien la séance ?

Une barre d'haltères : un groupe par exercice, un disque par série (prévue ou ajoutée).
Chaque scénario joue une vraie séance dans un iPhone simulé et lit la barre à l'écran
après chaque geste. Deux vérifications :
  1. cohérence : pour chaque exercice, autant de traits que de séries prévues (ou faites,
     si on en a ajouté), autant de traits pleins que de séries faites, et l'exercice en
     cours est marqué (d'après les données de la séance) ;
  2. attendu : les exercices finis qu'on s'attend à voir à ce moment du scénario.

    python3 tests/e2e/barres.py [dossier des captures]

Prérequis : serveur local (python3 -m http.server 8765 à la racine du dépôt), Playwright, Chrome.
"""
import json, os, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:8765/')
SORTIE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/barres'
os.makedirs(SORTIE, exist_ok=True)

# Heure figée (comme parcours.py) : la récup ne se termine jamais toute seule.
HORLOGE = """(() => {
  const FIXE = new Date(2026, 10, 18, 10, 0, 0).getTime();
  const Vraie = Date; let n = 0;
  class Figee extends Vraie { constructor(...a) { if (a.length) super(...a); else super(FIXE); } static now() { return FIXE + (n++); } }
  window.Date = Figee;
})();"""

resultats = []  # (scénario, étape, ok, détail)


def dessin(barres):
    return ''.join('■' if b else '□' for b in barres)


def traits(groupes):
    """Barre lisible : « ■■■ ■□□□ □□□ » (un groupe par exercice)."""
    return ' '.join('■' * f + '□' * (t - f) for f, t, _ in groupes)


class Seance:
    def __init__(self, ctx, nom):
        self.pg = ctx.new_page()
        self.nom = nom
        self.erreurs = []
        self.pg.on('pageerror', lambda e: self.erreurs.append(str(e)))
        self.pg.goto(URL)
        self.pg.wait_for_selector('h1')

    # --- Lecture ---
    def etat(self):
        return self.pg.evaluate("JSON.parse(localStorage.getItem('suivi-muscu')).enCours")

    def barres(self):
        """Pour chaque exercice : [traits pleins, traits en tout, en cours ?]."""
        return self.pg.eval_on_selector_all('.barres > div', 'els => els.map(e => [e.querySelectorAll("i.fait").length, e.querySelectorAll("i").length, e.classList.contains("encours")])')

    def titre(self):
        return self.pg.inner_text('h1')

    def ligne_haut(self):
        return self.pg.get_attribute('.barres', 'aria-label')

    def verifier(self, etape, attendu=None, photo=False):
        """Lit la barre (écran exercice) et la compare aux données et à l'attendu."""
        pg = self.pg
        pg.wait_for_selector('.barres')
        g = self.barres()
        ec = self.etat()
        reel = [[len(x['series']), max(x['cible']['series'], len(x['series'])), i == ec['index']] for i, x in enumerate(ec['exercices'])]
        b = [f >= t for f, t, _ in g]
        detail = f"{traits(g)}  ({self.ligne_haut()} · {self.titre()})"
        ok = True
        if len(g) != len(ec['exercices']):
            ok = False
            detail += f" | {len(g)} barres pour {len(ec['exercices'])} exercices"
        elif g != reel:
            ok = False
            detail += f" | données : {traits(reel)}, en cours {ec['index']}"
        if attendu is not None and dessin(b) != attendu:
            ok = False
            detail += f" | attendu : {attendu}"
        if self.erreurs:
            ok = False
            detail += f" | erreur JS : {self.erreurs[-1]}"
        resultats.append((self.nom, etape, ok, detail))
        if photo:
            n = f"{self.nom[:2]}-{len(resultats):02d}"
            pg.screenshot(path=f'{SORTIE}/{n}.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 260})
        return b

    def noter(self, etape, ok, detail):
        resultats.append((self.nom, etape, ok, detail))

    # --- Gestes ---
    def demarrer(self, seance='push'):
        pg = self.pg
        pg.click(f'.tuile-a[data-action="composer"][data-id="{seance}"]')
        pg.click('[data-action="go-compo"]')
        pg.wait_for_selector('[data-action="chauffe-passer"]')

    def demarrer_perso(self, noms):
        pg = self.pg
        pg.click('.tuile-a:has-text("Perso")')
        pg.wait_for_selector('#recherche')
        for nom in noms:
            pg.fill('#recherche', nom)
            pg.click(f'.ligne-coche:has-text("{nom}") >> nth=0')
        pg.fill('#recherche', '')
        pg.click('[data-action="go-perso"]')
        pg.wait_for_selector('[data-action="chauffe-passer"]')

    def passer_chauffe(self):
        self.pg.click('[data-action="chauffe-passer"]')

    def serie(self):
        """Valide une série, puis termine la récup (retour à l'écran exercice si la séance continue)."""
        pg = self.pg
        if pg.locator('.choix-reps').count():  # haltérophilie
            if pg.locator('.valeur-saisie:has-text("À choisir")').count():
                pg.click('.valeur-saisie')
                pg.fill('#saisie-valeur', '40')
                pg.click('.feuille [data-action="saisie-ok"]')
            pg.click('.choix-reps button.on')
        else:
            if pg.locator('.valeur-saisie:has-text("À choisir")').count():
                for _ in range(4):
                    pg.click('.reglage [aria-label="Plus lourd"]')
            pg.click('[data-action="valider"]')
        pg.wait_for_selector('#temps')
        ec = self.etat()
        if not ec['recup']['finSeance']:
            pg.click('[data-action="fin-recup"]')
        return ec

    def series(self, n):
        for _ in range(n):
            self.serie()

    def finir_exo(self):
        """Toutes les séries restantes de l'exercice affiché."""
        ec = self.etat()
        i = ec['index']
        e = ec['exercices'][i]
        for _ in range(e['cible']['series'] - len(e['series'])):
            self.serie()
        return i

    def cible(self, i):
        return self.etat()['exercices'][i]['cible']['series']

    def fermer(self):
        self.pg.close()


def attendu(n, pleins):
    return ''.join('■' if i in pleins else '□' for i in range(n))


with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])

    def contexte():
        ctx = nav.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='fr-FR')
        ctx.add_init_script(HORLOGE)
        return ctx

    # 1. Séance faite dans l'ordre : un morceau se remplit à la fin de chaque exercice.
    s = Seance(contexte(), '1 Dans l\'ordre')
    s.demarrer('push')
    n = len(s.etat()['exercices'])
    s.noter('début', True, f'{n} exercices dans la séance Push')
    s.passer_chauffe()
    s.verifier('échauffement passé', attendu(n, []), photo=True)
    s.serie()
    s.verifier('après la série 1 du 1er exercice', attendu(n, []), photo=True)
    pleins = set()
    for k in range(n - 1):
        pleins.add(s.finir_exo())
        s.verifier(f'exercice {k + 1} fini', attendu(n, pleins), photo=(k == 0))
    s.finir_exo()
    s.noter('dernier exercice fini', s.pg.locator('[data-action="terminer-seance"]').count() == 1, 'écran « Tous les exercices prévus sont faits »')
    s.fermer()

    # 2. Machine prise dès le début : on fait le 3e exercice avant le 1er.
    s = Seance(contexte(), '2 Machine prise')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    s.pg.click('[data-action="changer-exo"]')
    s.pg.click('.feuille .tuile-suivant[data-i="2"]')
    s.verifier('3e exercice choisi', attendu(n, []), photo=True)
    s.finir_exo()
    s.verifier('3e exercice fini, retour au 1er', attendu(n, {2}), photo=True)
    s.noter('exercice proposé ensuite', s.etat()['index'] == 0, f"index {s.etat()['index']} (attendu 0 : le 1er revient)")
    s.fermer()

    # 3. Choix du suivant pendant la récup (fin du 1er exercice → on prend le 4e).
    s = Seance(contexte(), '3 Choix du suivant')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    c = s.cible(0)
    s.series(c - 1)
    s.pg.click('[data-action="valider"]')
    s.pg.wait_for_selector('.tuile-suivant')
    s.pg.click('.tuile-suivant[data-i="3"]')
    s.pg.click('[data-action="fin-recup"]')
    s.verifier('1er fini, 4e choisi', attendu(n, {0}), photo=True)
    s.noter('exercice affiché', s.etat()['index'] == 3, f"index {s.etat()['index']}")
    s.finir_exo()
    s.verifier('4e fini', attendu(n, {0, 3}))
    s.noter('exercice proposé ensuite', s.etat()['index'] == 1, f"index {s.etat()['index']} (attendu 1)")
    s.fermer()

    # 4. Exercice commencé (2 séries) puis machine prise : il reste vide, puis revient.
    s = Seance(contexte(), '4 Commencé puis quitté')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    s.series(2)
    s.verifier('2 séries du 1er faites', attendu(n, []), photo=True)
    # Après une série, « Machine prise » disparaît : on change par « Ma séance ».
    s.pg.click('[aria-label="Ma séance : tous les exercices"]')
    s.pg.click('.tuile[data-i="1"]')
    s.finir_exo()
    s.verifier('2e fini, le 1er revient', attendu(n, {1}))
    s.noter('le 1er revient avec ses séries restantes', s.etat()['index'] == 0 and len(s.etat()['exercices'][0]['series']) == 2, f"index {s.etat()['index']}, {len(s.etat()['exercices'][0]['series'])} séries déjà faites")
    s.finir_exo()
    s.verifier('1er fini', attendu(n, {0, 1}))
    s.fermer()

    # 5. Ajouter une série : le morceau attend la série en plus.
    s = Seance(contexte(), '5 Série ajoutée')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    c = s.cible(0)
    s.pg.click('[data-action="ajout-serie"] >> nth=0')
    s.series(c)
    s.verifier(f'{c} séries faites sur {c + 1}', attendu(n, []))
    s.serie()
    s.verifier(f'{c + 1} séries faites', attendu(n, {0}))
    s.fermer()

    # 6. Retirer une série : le morceau se remplit plus tôt.
    s = Seance(contexte(), '6 Série retirée')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    c = s.cible(0)
    s.pg.click('[data-action="retrait-serie"]')
    s.series(c - 1)
    s.verifier(f'{c - 1} séries faites (1 retirée)', attendu(n, {0}))
    s.fermer()

    # 7. « Passer » (Options) : l'exercice passé repart en fin de séance et revient en dernier.
    s = Seance(contexte(), '7 Exercice passé')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    passe = s.etat()['exercices'][0]['exo']
    s.pg.click('[data-action="options"]')
    s.pg.click('.feuille [data-action="passer-exo"]')
    s.verifier('1er passé', attendu(n, []), photo=True)
    s.noter('exercice passé envoyé à la fin', s.etat()['exercices'][-1]['exo'] == passe and s.etat()['index'] == 0, f"dernier : {s.etat()['exercices'][-1]['exo']}, en cours : {s.titre()}")
    s.finir_exo()
    s.verifier('2e fini (désormais 1er)', attendu(n, {0}))
    s.noter('ensuite', s.etat()['index'] == 1, f"index {s.etat()['index']} ({s.titre()})")
    ordre = []
    for _ in range(60):
        if s.pg.locator('[data-action="terminer-seance"]').count():
            break
        if s.pg.locator('.barres').count():
            ordre.append(s.etat()['exercices'][s.etat()['index']]['exo'])
            s.finir_exo()
    s.noter("l'exercice passé revient en dernier", ordre[-1] == passe, f"ordre : {' → '.join(ordre)}")
    s.fermer()

    # 8. Remplacer l'exercice (Options) : la barre ne bouge pas.
    s = Seance(contexte(), '8 Remplacer')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    s.pg.click('[data-action="options"]')
    if s.pg.locator('.feuille [data-action="remplacer"]').count():
        s.pg.click('.feuille [data-action="remplacer"] >> nth=0')
        s.verifier('1er remplacé', attendu(n, []))
        s.finir_exo()
        s.verifier('exercice de remplacement fini', attendu(n, {0}))
    else:
        s.noter('1er remplacé', True, 'pas d\'exercice de remplacement proposé')
    s.fermer()

    # 9. Ajouter un exercice pendant la séance (Ma séance → +) : un morceau en plus.
    s = Seance(contexte(), '9 Exercice ajouté')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    s.pg.click('[aria-label="Ma séance : tous les exercices"]')
    s.pg.click('.tuile.ajout')
    s.pg.fill('#recherche-feuille', 'dips')
    s.pg.click('.feuille button.choix:has-text("Dips") >> nth=0')
    if s.pg.locator('[data-action="retour-seance"]').count():
        s.pg.click('[data-action="retour-seance"]')
    s.verifier('exercice ajouté', attendu(n + 1, []), photo=True)
    s.noter('exercice affiché après l\'ajout', True, s.titre())
    s.finir_exo()
    s.verifier('exercice ajouté fini', None)
    s.fermer()

    # 10. Quitter puis reprendre (appli fermée) : la barre est conservée.
    ctx = contexte()
    s = Seance(ctx, '10 Reprise')
    s.demarrer('push'); s.passer_chauffe()
    n = len(s.etat()['exercices'])
    s.finir_exo()
    s.pg.click('[aria-label="Quitter la séance"]')
    s.pg.click('text=Revenir plus tard')
    s.pg.reload()
    s.pg.wait_for_selector('h1')
    # À la réouverture, l'appli revient d'elle-même dans la séance en cours.
    if s.pg.locator('[data-action="reprendre"]').count():
        s.pg.click('[data-action="reprendre"]')
    s.verifier('après réouverture', attendu(n, {0}))
    s.fermer()

    # 11. Haltérophilie (séance perso : Snatch + Tirage horizontal).
    s = Seance(contexte(), '11 Haltéro')
    s.demarrer_perso(['Snatch', 'Tirage horizontal'])
    s.passer_chauffe()
    n = len(s.etat()['exercices'])
    s.serie()
    s.verifier('1 série de Snatch', attendu(n, []), photo=True)
    s.finir_exo()
    s.verifier('Snatch fini', attendu(n, {0}))
    s.fermer()

    # 12. Hyrox : séance guidée et circuit libre (barre par bloc).
    ctx = contexte()
    pg = ctx.new_page()
    pg.goto(URL); pg.wait_for_selector('h1')
    pg.click('.nav >> text=Hyrox')
    pg.click('text=Voir les séances Hyrox')
    pg.click('button.choix:has-text("Force Hyrox")')
    pg.click('[data-action="go-hyrox"]')
    pg.wait_for_selector('#h-temps')
    h = pg.evaluate("JSON.parse(localStorage.getItem('suivi-muscu')).enCoursHyrox")
    blocs = [b['nom'] for b in h['blocs']]
    etapes = sum(len(b['etapes']) * b.get('tours', 1) for b in h['blocs'])
    lire = lambda: pg.eval_on_selector_all('.barres > div', 'els => els.map(e => [e.querySelectorAll("i.fait").length, e.querySelectorAll("i").length, e.className === "encours"])')

    def attendus(hh):
        """Disques attendus par bloc : un par tour ; un seul pour l'échauffement et le retour au calme ; sinon un par étape hors repos."""
        res = []
        for i, b in enumerate(hh['blocs']):
            annexe = b['nom'] in ('Échauffement', 'Retour au calme')
            efforts = lambda n: sum(1 for e in b['etapes'][:n] if not e.get('repos'))
            total = b['tours'] if b['tours'] > 1 else 1 if annexe else max(1, efforts(len(b['etapes'])))
            ici = i == hh['b']
            faits = total if i < hh['b'] else 0 if not ici else hh['t'] if b['tours'] > 1 else 0 if annexe else efforts(hh['e'])
            res.append([faits, total, ici])
        return res

    vus = []
    for _ in range(400):
        if not pg.locator('#h-temps').count():
            break
        hh = pg.evaluate("JSON.parse(localStorage.getItem('suivi-muscu')).enCoursHyrox")
        b = lire()
        if b != attendus(hh):
            resultats.append(('12 Hyrox', f"bloc {hh['b']}, tour {hh['t'] + 1}", False, f"{traits(b)} | attendu : {traits(attendus(hh))}"))
        vus.append(hh['b'])
        if pg.locator('[data-action="etape-ok"]').count():
            pg.wait_for_timeout(720)  # un double appui est ignoré pendant 0,7 s
            pg.click('[data-action="etape-ok"]')
        elif pg.locator('[data-action="etape-passer"]').count():
            pg.click('[data-action="etape-passer"]')
        else:
            break
    changements = sum(1 for a, b in zip(vus, vus[1:]) if a != b)
    resultats.append(('12 Hyrox', 'Force Hyrox', True, f"{traits(b)} ({', '.join(blocs)}) pour {etapes} étapes : la barre avance {changements} fois en {len(vus)} gestes"))
    pg.close()

    # Circuit libre : 3 étapes, 3 tours.
    pg = ctx.new_page()
    pg.goto(URL); pg.wait_for_selector('h1')
    pg.click('.tuile-a:has-text("Circuit libre")')
    for t in ['ski', 'wallBalls', 'course']:
        pg.click('[data-action="etape-ajout"]')
        pg.click(f'[data-action="etape-type"][data-t="{t}"]')
        pg.click('[data-action="c-etape-ok"]')
    pg.click('[aria-label="Un tour de plus"]')
    pg.click('[aria-label="Un tour de plus"]')
    pg.click('[data-action="circuit-go"]')
    pg.wait_for_selector('#h-temps')
    pg.screenshot(path=f'{SORTIE}/12-circuit.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 260})
    b = lire()
    resultats.append(('12 Circuit', '3 étapes, 5 tours', b == [[0, 5, True]], traits(b)))
    pg.close()

    nav.close()

ecarts = [r for r in resultats if not r[2]]
for sc, et, ok, det in resultats:
    print(f"{'OK ' if ok else 'ÉCART'} [{sc}] {et} : {det}")
print(f"\n{len(resultats)} vérifications · {len(ecarts)} écart(s)")
json.dump(resultats, open(f'{SORTIE}/resultats.json', 'w'), ensure_ascii=False, indent=1)
sys.exit(1 if ecarts else 0)
