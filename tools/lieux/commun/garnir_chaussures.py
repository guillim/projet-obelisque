"""Chausseur, baskets, bottines, posés tout seuls (T1049). Contrat : `garnitures.py`. Les souliers vont par paires, le second un peu tourné : alignés un par un, ils font rayon d'entrepôt."""
from garnitures import HAUT, PROF, SOL, file, rampes, salle

COMMERCES = {'chaussures': 'ville', 'baskets': 'baskets', 'bottines': 'bottines'}


def garnir(P):
    import metier_chaussures as M
    T, C, g, L, v = M.TABLE, M.COMPTOIR, P.genre, P.L, P.v; sport = g == 'baskets'
    paire = lambda q, x, d, z=0.0, a=12: [(q, x - 0.04, d, z, a), (q, x + 0.05, d - 0.13, z, a - 14)]
    seul = lambda q, x, d, z=0.0, a=10: [(q, x, d, z, a)]
    def marches(bloc, *l): return (1.0, [(bloc, 0, -0.55, 0, 0), *[(q, x, d, z, a) for q, (x, d, z, a) in zip(l, ((-0.24, -0.35, 0.12, 12), (0.22, -0.35, 0.12, -8), (0.02, -0.55, 0.27, 6), (-0.2, -0.75, 0.42, -10), (0.26, -0.75, 0.42, 14), (0.33, -0.55, 0.27, -12)))], *([(l[k], x, -0.17, 0, a) for k, x, a in ((3, -0.16, 9), (5, 0.24, -12))])])
    bouleau = lambda q, r: (0.74, [('gradins-bouleau', 0, -0.55, 0, 0), (q, -0.12, -0.44, 0.1, 10), (r, 0.1, -0.66, 0.24, -12)])
    cube = lambda c, h, q, *plus: (0.46, [(c, 0, -0.6, 0, 8), (q, 0, -0.6, h, 22), *plus])
    VILLE = [marches('gradins-noyer', 'richelieu', 'derby', 'escarpin', 'chelsea', 'bottine', 'mocassin'), (0.6, [('podium-noyer', 0, -0.62, 0, 0), ('presentoir-escarpin', 0, -0.62, 0.16, -10), *seul('escarpin', 0.02, -0.24, 0, 14)]), (0.5, [('boite-maison', 0, -0.6, 0, 10), *paire('babies', 0, -0.22)]),
             cube('cube-noyer', 0.28, 'bottine', *paire('derby', 0.0, -0.22, 0, 10)), (0.44, [('podium-haut', 0, -0.62, 0, 0), ('chelsea', 0, -0.62, 0.34, -16), ('mocassin', 0.02, -0.22, 0, 12)]), (0.56, [('boites-maison', -0.06, -0.7, 0, 8), *paire('boucle', 0.04, -0.28, 0, -10)]), (0.56, [('cirage', 0, -0.2, 0, 4), ('cube-noyer', 0, -0.62, 0, -6), ('richelieu', 0, -0.62, 0.28, 18)]), bouleau('mocassin', 'babies')]
    BASKETS = [marches('gradins-blancs', 'course-corail', 'ville-blanche', 'course-menthe', 'montante-rouge', 'course-bleue', 'toile'), cube('cube-corail', 0.3, 'course-bleue', *seul('ville-rose', 0.0, -0.24, 0, 14)), (0.7, [('podium-blanc', 0, -0.55, 0, 0), ('presentoir-course', 0, -0.55, 0.1, -10)]), (0.5, [('boite-vive', 0, -0.6, 0, -8), *paire('toile', 0, -0.22)]),
               cube('cube-canard', 0.2, 'montante-rouge', *seul('course-menthe', 0.0, -0.24, 0, -10)), bouleau('ville-blanche', 'montante-noire'), (0.5, [('boites-vives', 0, -0.7, 0, 8), *paire('montante-noire', 0, -0.3, 0, 12)]), (0.44, [('podium-haut', 0, -0.62, 0, 0), ('course-corail', 0, -0.62, 0.34, -18), ('ville-rose', 0.02, -0.22, 0, 10)])]
    BOTTINES = [marches('gradins-noyer', 'bottine', 'chelsea', 'bottine', 'chelsea', 'bottine', 'boucle'), cube('cube-noyer', 0.28, 'chelsea', *paire('bottine', 0.0, -0.22, 0, 10)), (0.6, [('podium-noyer', 0, -0.62, 0, 0), ('bottine', -0.04, -0.56, 0.16, 16), ('bottine', 0.05, -0.72, 0.16, 2), *seul('chelsea', 0, -0.22, 0, -8)]), (0.56, [('boites-maison', -0.06, -0.7, 0, 8), *paire('chelsea', 0.04, -0.28, 0, -10)]),
                (0.44, [('podium-haut', 0, -0.62, 0, 0), ('bottine', 0, -0.62, 0.34, -16), ('boucle', 0.02, -0.22, 0, 12)]), (0.56, [('cirage', 0, -0.2, 0, 4), ('cube-noyer', 0, -0.62, 0, -6), ('chelsea', 0, -0.62, 0.28, 18)]), bouleau('chelsea', 'bottine')]
    suite = {'ville': VILLE, 'baskets': BASKETS, 'bottines': BOTTINES}[g]; k = (0, 3, 1, 5, 4, 2)[v % 6]
    P.vitrines(suite[k:] + suite[:k], P.Z, 0.8, 0.05, 0.05)
    # le mur du fond : des rayons entiers, un pan nu où pendre un cadre, des cartons dans ce qui reste
    fonds = {'ville': ('souliers', None, 'bottes', 'souliers~', 'cartons', 'bottes~'), 'baskets': ('baskets', 'courses', None, 'baskets~', 'courses~', 'cartons'), 'bottines': ('bottes', 'souliers', None, 'bottes~', 'cartons', 'souliers~')}[g]; w = lambda f: 0.5 if f == 'cartons' else 1.24
    mur, i, reste = [], v, L - 0.12 - 0.16
    while any(w(f) <= reste for f in fonds):
        f = fonds[i % 6]; i += 1
        if w(f) <= reste and not (f is None and (None in mur or reste < 1.6 and not mur)): mur.append(f); reste -= w(f) + 0.06
        elif reste < 1.24: mur.append('cartons'); reste -= 0.56
    e = (L - 0.12 - sum(w(f) for f in mur)) / (len(mur) + 1); x = 0.06 + e; affiche, haut = ('affiche-course', 1.35) if sport else ('cadre-patron', 1.5)
    for f in mur:
        if f is None: [P.met(affiche, x + 0.62 + q, -PROF, haut) for q in ((0,) if sport or v % 2 else (-0.31, 0.31))]
        x += w(f) + e
    P.met(affiche, 0.06 if P.sens > 0 else L - 0.06, -1.55, haut, 90 * P.sens)
    for d in ((-1.3,) if sport else (-1.25, -1.8)): P.met(affiche, L - 0.06 if P.sens > 0 else 0.06, d, haut, -90 * P.sens)
    peint, meuble, sol, estrade = [('c-vert', 'noyer', 'chene', 'noyer'), ('mur', 'noyer', 'chene', 'chene'), ('c-sauge', 'bouleau', 'chene', 'bouleau'), ('c-bordeaux', 'noyer', 'chene', 'noyer'), ('c-ecru', 'c-laque', 'sol-clair', 'bouleau')][v % 5] if not sport else \
        [('c-canard', 'c-laque', 'sol-clair', 'bouleau'), ('mur', 'bouleau', 'sol-clair', 'c-laque'), ('c-ardoise', 'c-laque', 'chene', 'bouleau'), ('c-corail', 'c-laque', 'sol-clair', 'c-laque')][v % 4]
    bar = P.comptoir(min(1.6, max(0.95, L * 0.22))); m = sum(bar) / 2; P.met('caisse', m, -1.92, C) if bar[1] - bar[0] > 0.9 else None
    # l'essayage : fauteuil, tabouret et miroir, ou banc et miroir, sur leur tapis
    pris = [(bar[0] - 0.4, bar[1] + 0.4)] + ([(P.porte[0] - 0.05, P.porte[1] + 0.05)] if P.porte else []); tapis, j = None, v
    for a, b in sorted(P.libres(pris, 0.25), key=lambda q: q[0] - q[1]):
        if b - a >= 1.7 and not tapis:
            s = (a + b) / 2; tapis = (max(a, s - 1.15), min(b, s + 1.15), -2.4, -1.1, ('moquette', 'cuir-vert', 'c-tan')[v % 3] if not sport else ('c-jaune', 'c-corail', 'toile')[v % 3])
            P.groupe([('banc-toile', -0.28, -1.75, 0, 14), ('miroir-clair', 0.6, -2.15, 0, -30)] if sport else [('banc-cuir', -0.25, -1.75, 0, -10), ('miroir-bas', 0.62, -2.1, 0, -30)] if v % 3 == 2 else [(('fauteuil-cuir', 'fauteuil-vert')[v % 2], -0.42, -1.95, 0, 28), ('tabouret-noyer', 0.45, -1.6, 0, -70), ('miroir-bas', 0.62, -2.25, 0, -14)], s, SOL + 0.008)
        else:
            for s in file(a, b, 0.95, 0.4)[:2]:
                j += 1; P.groupe([('table-bouleau' if sport else 'table-basse', 0, -1.75, 0, 0), ('boite-vive' if sport else 'boite-maison', -0.2, -1.74, 0.432, 8), ('ville-blanche' if sport else ('derby', 'bottine')[j % 2], 0.24, -1.7, 0.432, -14)] if j % 2 else [('boites-vives' if sport else 'boites-crues', -0.2, -2.1, 0, 7), ('boites-maison' if not sport else 'boites-vives', 0.22, -2.2, 0, -5)], s, SOL)
    for s in file(0.2, L - 0.2, 1.3, 0.9): P.met('spots', s, -0.95, HAUT - 0.01)
    P.met('suspension-jaune' if sport else 'suspension-laiton', m, -1.45, 2.15)
    return M, lambda A: salle(A, M.salle, mur, (), bar, sol, peint, meuble, None, tapis), rampes(L, (-0.25, 2.6, 0.95, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), estrade
