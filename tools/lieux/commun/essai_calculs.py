"""T717 : essai court des calculs raccourcis, lancé par client/test/t717-calculs.test.mjs.

    python3 tools/lieux/commun/essai_calculs.py tournee      # sans numpy : de front = l'un après l'autre, et --tours
    python3 tools/lieux/commun/essai_calculs.py limite      # B1272, B1187 (`brouillon`) : numpy et Pillow ; une erreur claire plutôt qu'un plantage
    python3 tools/lieux/commun/essai_calculs.py pixels       # numpy et cc : le dessin écourté de caches.c = le dessin entier"""
import hashlib, os, subprocess, sys, tempfile, threading, time

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]


def tournee():
    import tournee as T
    noms = ['d', 'e', 'c', 'b', 'a']; lies = {'d': {'c'}, 'e': {'c'}, 'c': {'d', 'e', 'b'}, 'b': {'c', 'a'}, 'a': {'b'}}; duree = {'d': 0.12, 'e': 0.02, 'c': 0.03, 'b': 0.05, 'a': 0.01}

    def essai(de_front, tours, oubli=(), agite=False):
        """Des lieux de papier : le paquet de chacun est l'empreinte des paquets de ses voisins (coupée : deux tours suffisent à la calmer) ; son premier octet, celui de son rang de départ."""
        with tempfile.TemporaryDirectory() as d:
            f = lambda n: os.path.realpath(os.path.join(d, n)); faits, ensemble, pic, V = [], set(), [0], threading.Lock()
            for n in noms: open(f(n), 'w').write('0')
            lire = lambda n: open(f(n)).read()
            def batir(n):
                with V:
                    if ensemble & (lies[n] - set(oubli)): raise SystemExit('%s bâti en même temps que son voisin' % n)
                    ensemble.add(n); pic[0] = max(pic[0], len(ensemble)); faits.append(n)
                avant = [lire(v) for v in sorted(lies[n])]; time.sleep(duree[n])
                h = hashlib.sha256(''.join(avant).encode()).hexdigest() if agite else str(min(9, 1 + max(int(v) for v in avant))) if n != 'a' else '5'
                open(f(n) + '.x', 'w').write(h); os.replace(f(n) + '.x', f(n))
                with V: ensemble.discard(n)
                return True
            permis = {n: v - set(oubli) for n, v in lies.items()}
            rates, reste = T.tournee(noms, permis, batir, lambda n: ({f(v) for v in lies[n]}, {f(n)}), lambda: T.etat([d]), de_front, tours, lambda q: None)
            return [lire(n) for n in noms], reste, faits, pic[0]
    suite, reste, faits, pic = essai(1, 1, agite=True); assert faits == noms and pic == 1, faits
    for _ in range(3):
        P = essai(4, 1, agite=True); assert P[0] == suite, 'de front, les paquets changent'; assert P[3] > 1, 'rien ne tourne de front'; assert P[1] == reste, 'de front, un autre reste à refaire'
    assert reste == ['d', 'e', 'c', 'b'], reste                                    # tous ont lu un voisin bâti après eux, sauf le dernier
    U, T4 = essai(1, 20), essai(4, 20); assert U[1] == T4[1] == [] and U[0] == T4[0] and sorted(U[2]) == sorted(T4[2]), (U, T4)
    assert len(noms) < len(U[2]) < 20 * len(noms)                                  # arrêté dès que c'est stable
    assert essai(4, 3, agite=True)[1], 'une chaîne qui ne se calme pas doit être dite'
    # le journal : ce qu'une construction écrit puis relit n'est pas une entrée
    with tempfile.TemporaryDirectory() as d:
        j, a, b = (os.path.join(d, n) for n in 'jab'); open(a, 'w').write('x')
        code = "import sys, os; j, a, b, ici = sys.argv[1:]; sys.path.insert(0, ici); import tournee as T; T.noter(j); open(a).read(); open(b + 'x', 'w').write('y'); os.replace(b + 'x', b); open(b).read()"
        subprocess.run([sys.executable, '-c', code, j, a, b, os.path.dirname(os.path.abspath(__file__))], check=True); L, E = T.entrees(j); assert os.path.realpath(a) in L and os.path.realpath(b) not in L and os.path.realpath(b) in E, (L, E)
    # un échec arrête la suite et se dit
    vus = []; assert T.tournee(noms, lies, lambda n: vus.append(n) or n != 'c', lambda n: (set(), set()), dict, 1) == (['c'], []) and vus == ['d', 'e', 'c']


def pixels():

    import numpy as np

    import caches as CA
    r = np.random.default_rng(717)
    # une rue de boîtes et d'éclats, dont des triangles jumeaux (à profondeur égale, le premier gagne) et des presque plats
    c = r.uniform((-30, -10, 0), (30, 70, 12), (700, 3)); T = c[:, None] + r.normal(0, 1, (700, 3, 3)) * r.choice([0.1, 1.0, 6.0], (700, 1, 1)); T = np.concatenate([T, T[:60], T[60:90] * (1, 1, 1e-9)])
    T = np.concatenate([T, r.permutation(T[:, ::-1])]).astype('<f4').reshape(-1, 9); T = np.concatenate([T, T + np.float32(0.02)])
    T = T[np.lexsort((T[:, 0] // 6, T[:, 1] // 6))]                                # rangés par endroit, comme un vrai maillage : des blocs entiers tombent hors du cadre
    E = np.concatenate([r.uniform((-30, -10, 0.5), (30, 70, 9.5), (24, 3)), r.uniform(-3, 3, (2, 3)) + (0, 200, 3)]).astype('<f4')
    K = np.column_stack([E, r.uniform(0, 6.28, len(E)), r.uniform(-0.6, 0.4, len(E))]).astype('<f4')
    hasard = r.random(len(T))                                                     # part déjà vue au départ : à 0.98 il ne reste que quelques tuiles à dessiner
    for source, Y, reg in (('caches', E, []), ('caches', E, ['-DR=300', '-DFOC=0.25f', '-DHORIZON=0.5f', '-DPOINTS=1']), ('caches_epreuve', K, [])):
        for part in (0.3, 0.98):
            connus = hasard < part
            with tempfile.TemporaryDirectory() as d: court = CA.dessiner(d, source, T, Y, connus, reg); entier = CA.dessiner(d, source, T, Y, connus, [*reg, '-DTOUT'])
            assert (court == entier).all() and 5 < (~entier).sum() and 5 < (entier & ~connus).sum(), '%s : %d triangles de différence' % (source, (court != entier).sum())


def limite():
    """B1272 : un triangle de sol au-delà de la dernière marche arrête la construction au lieu de disparaître."""
    import limite as LM
    from zones_outils import Maille
    l = {'repere': [0, 0, 90], 'ligne': [[-1000, 0], [1000, 0]], 'sol': [[50, 0], [2000, 0]], 'cote': 'sud'}
    def sol(marches):
        m = Maille({'position': 3, 'normal': 3}); m.face([(-5, 0, 0), (5, 0, 0), (0, 100, 0)], (0, 0, 1)); return LM.Limite({**l, 'sol': marches}).sol(m)
    moi, lui = sol(l['sol']); assert moi.tri() and lui.tri()
    try: sol(l['sol'][:1])
    except SystemExit as e: assert 'au-delà' in str(e), e
    else: raise AssertionError('sol jeté en silence')


def sansrue():
    """T1241 : un lieu sans rue (`catalogue.sansRue`) et la grille de hauteurs de `paquet.relief` (B1645)."""
    import json
    with tempfile.TemporaryDirectory() as d:
        os.environ['LIEUX_RACINE'] = d; os.makedirs(os.path.join(d, 'tools', 'lieux', 'loin')); import fiches as F
        cat = {'aire': [[445, 2809, 60, 80]], 'x': 445, 'y': 2735, 'nx': 0, 'ny': 1, 'fermeture': 'aucune', 'porte': -2, 'sansRue': True, 'carte': {'noms': [['Loin', 445, 2809]]}}
        grille = {'//': 'source', 'x0': 385, 'y0': 2729.5, 'pas': 40, 'nx': 3, 'ny': 2, 'cap': 0, 'z': [0, 0, 0, 300, 400, 500]}
        def refuse(mot, f):
            try: f()
            except SystemExit as e: assert mot in str(e), (mot, str(e))
            else: raise AssertionError('accepté : ' + mot)
        def chaine(plus={}, autre=None):
            tous = {'loin': {'rang': 1, 'paquet': {}, 'catalogue': {**cat, **plus}}}
            if autre: tous['autre'] = {'rang': 2, 'paquet': {}, 'catalogue': {**{k: v for k, v in cat.items() if k != 'sansRue'}, 'fermeture': 'barriere', **autre}}
            F.verifier_chaine(tous)
        chaine()
        refuse('à retirer du catalogue : sansPlace', lambda: chaine({'sansPlace': 40})); refuse('"aucune" et `porte` -2', lambda: chaine({'porte': -1}))
        refuse('seulement pour un lieu sans rue', lambda: chaine({'sansRue': False})); refuse('est un lieu sans rue', lambda: chaine(autre={'parent': 'loin'}))
        refuse('un lieu sans rue', lambda: chaine(autre={'liens': [{'avec': 'loin', 'x': 0, 'y': 0, 'nx': 0, 'ny': 1}]}))
        def relief(plus={}, nom='hauteurs.json'):
            json.dump({**grille, **plus}, open(os.path.join(d, 'tools', 'lieux', 'loin', 'hauteurs.json'), 'w')); return F.relief('loin', {'paquet': {'relief': nom}})
        assert F.relief('loin', {'paquet': {}}) is None and relief() == {k: v for k, v in grille.items() if k != '//'}
        refuse('6 hauteurs attendues', lambda: relief({'z': [0] * 5})); refuse('centimètres entiers', lambda: relief({'z': [0.5] * 6})); refuse('pas > 0', lambda: relief({'pas': 0}))
        refuse('pas > 0', lambda: relief({'nx': 1})); refuse('a les champs', lambda: relief({'echelle': 2})); refuse('manque', lambda: relief(nom='autre.json')); refuse('dossier du lieu', lambda: relief(nom='../x.json'))


def brouillon():
    """B1187 : `style.aire` sans `repere`, et un `repli` en dictionnaire : la porte est celle de la sortie (AttributeError `porte` avant)."""
    import brouillon as BR
    fiche = {'catalogue': {'x': 0, 'y': 0, 'nx': 0, 'ny': 1}, 'paquet': {'style': {'aire': [[-20, -20, 20, 20]], 'repli': {'nom': 'x'}}, 'releve': {'cadre': [-30, 30, -30, 30]}}}
    B = BR.Brouillon('essai', fiche, {}); B.pris, B.FL = [], None
    assert B.porte == (0, 0, 0, 1) and B.ok(0, 5, 0.3) and not B.ok(0, -5, 0.3)


if __name__ == '__main__': globals()[sys.argv[1]](); print('%s : ok' % sys.argv[1])
