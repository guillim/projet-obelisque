"""Magasins de sport posés tout seuls (T1062) : course, football, yoga, vélo, montagne. Contrat : `garnitures.py`. Trois salles : le stade, le refuge, le studio."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'sport': 'course'}
BOUTIQUES = {'capfoot': 'football', 'louloucitron': 'yoga', 'oleyoga': 'yoga', 'rouefolle': 'velo', 'salamandre': 'montagne', 'heptathlon': 'multi', 'wa-sport': 'multi'}        # relevé : chaque enseigne a son sport
SAUF = {}

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]), sur une estrade profonde de 0,9 m.
SUR = lambda socle, h, q, w, a=0, d=-0.52: (w, [(socle, 0, -0.52, 0, 0), (q, 0, d, h, a)])
SEUL = lambda q, w, a=0, d=-0.52: (w, [(q, 0, d, 0, a)])
PAIRE, SOBRE = SUR('cube-rouge', 0.3, 'chaussures-vives', 0.86), SUR('cube-blanc', 0.44, 'chaussures-sobres', 0.7)
COUREUR, PODIUM = SEUL('coureur', 1.0, 0, -0.5), SEUL('podium', 1.1)
ROUTE, VILLE = SEUL('velo-rouge', 1.76, 0, -0.55), SEUL('velo-ville', 1.76, 0, -0.55)
VITRINES = {
    'course': (
        [COUREUR, PAIRE, SEUL('portant', 1.2, 0, -0.55), SOBRE, PODIUM],
        [PODIUM, COUREUR, SOBRE, SEUL('maillot-jaune', 0.56), PAIRE, SEUL('halteres', 1.2)]),
    'football': (
        [SEUL('footballeur', 0.92), SEUL('maillot-raies', 0.54), SUR('cube-blanc', 0.44, 'ballons', 0.86), SEUL('maillot-rouge', 0.54), SEUL('ratelier', 0.98), SEUL('maillot-jaune', 0.54), SUR('cube-rouge', 0.3, 'coupe', 0.5)],
        [SEUL('maillot-jaune', 0.54), SEUL('footballeur', 0.92), SUR('cube-rouge', 0.3, 'coupe', 0.5), SEUL('maillot-rouge', 0.54), SUR('cube-blanc', 0.44, 'ballons', 0.86), SEUL('maillot-raies', 0.54), SOBRE]),
    'yoga': (
        [SEUL('yogi', 0.86), SEUL('tapis', 1.1), SEUL('panier-tapis', 0.5), SEUL('gros-ballon', 0.66), SUR('cube-bouleau', 0.28, 'gourdes', 0.62), SEUL('portant', 1.2, 0, -0.55)],
        [SEUL('panier-tapis', 0.5), SEUL('gros-ballon', 0.66), SEUL('yogi', 0.86), SUR('cube-bouleau', 0.28, 'gourdes', 0.62), SEUL('plante', 0.6), SEUL('tapis', 1.1), SEUL('halteres', 1.2)]),
    'velo': (
        [ROUTE, SUR('cube-bouleau', 0.28, 'casques-velo', 0.7), VILLE, SUR('caisse-bois', 0.3, 'gourdes', 0.62), SEUL('maillot-jaune', 0.54)],
        [VILLE, SEUL('maillot-jaune', 0.54), SUR('caisse-bois', 0.3, 'casques-velo', 0.7), ROUTE, SUR('cube-bouleau', 0.28, 'gourdes', 0.62), SUR('caisse-bois', 0.3, 'sacs', 0.84)]),
    'montagne': (
        [SEUL('randonneur', 1.0, 0, -0.5), SUR('caisse-bois', 0.3, 'sacs', 0.84), SEUL('tente', 1.24, 0, -0.5), SEUL('chaussures-montagne', 0.7), SEUL('skis', 0.5)],
        [SEUL('chaussures-montagne', 0.7), SEUL('skis', 0.5), SEUL('randonneur', 1.0, 0, -0.5), SEUL('tente', 1.24, 0, -0.5), SUR('caisse-bois', 0.3, 'sacs', 0.84)]),
    'multi': (
        [COUREUR, SUR('cube-blanc', 0.44, 'ballons', 0.86), ROUTE, PAIRE, SEUL('footballeur', 0.92), SEUL('tente', 1.24, 0, -0.5)],
        [SEUL('footballeur', 0.92), PAIRE, SEUL('tente', 1.24, 0, -0.5), SUR('cube-blanc', 0.44, 'ballons', 0.86), COUREUR, ROUTE])}
#        style, murales, posé au comptoir, milieu de salle (large d'environ 1,2 m, puis étroit), lampe
SALLES = {
    'course': ('stade', ('affiche-courir', 'affiche-sommets'), 'gourdes', ('banc', 'ratelier'), 'tubes'),
    'football': ('stade', ('tableau-terrain', 'affiche-courir'), 'coupe', ('portant', 'ratelier'), 'tubes'),
    'multi': ('stade', ('affiche-courir', 'tableau-terrain'), 'gourdes', ('banc', 'ratelier'), 'tubes'),
    'yoga': ('studio', ('affiche-souffle', 'affiche-souffle'), 'gourdes', ('portant', 'plante'), 'globe'),
    'velo': ('sommet', ('affiche-sommets', 'affiche-courir'), 'casques-velo', ('portant', 'caisse-bois'), 'lanterne'),
    'montagne': ('sommet', ('affiche-sommets', 'affiche-sommets'), 'boites', ('banc', 'chaussures-montagne'), 'lanterne')}


def garnir(P):
    import metier_sport as M
    L, v, g, C, q = P.L, P.v, P.sens, M.C, P.genre; style, murs, pose, milieu, lampe = SALLES[q]; w = min(2.8, max(1.15, L * 0.3)); a, b = P.comptoir(w, 0.3); c, l = (a + b) / 2, b - a; p = P.porte or (-9, -9)
    P.met('caisse', c - (l / 2 - 0.3) * g, -2.25, C, 0)
    if l > 1.5: P.met(pose, c + (l / 2 - 0.45) * g, -2.24, C)
    # le milieu de la salle : banc d'essayage ou portant, puis le râtelier ; le passage de la porte reste libre
    libre = P.libres([(a - 0.15, b + 0.15)] + ([(p[0] - 0.02, p[1] + 0.02)] if P.porte else []), 0.2)
    for x, y in sorted(libre, key=lambda z: z[0] - z[1]):
        if y - x > 1.35: P.met(milieu[0], x + 0.68, -1.8, SOL); y - x > 2.5 and P.met(milieu[1], x + 1.9, -1.9, SOL); y - x > 4.2 and P.met('tapis-course' if style != 'sommet' else 'portant', x + 3.4, -1.85, SOL)
        elif y - x > 0.95: P.met(milieu[1], (x + y) / 2, -1.9, SOL)
    for s, r, k in ((0.09, 90, 0), (L - 0.09, -90, 1)): P.met(murs[(v + k) % 2], s, -1.45, 1.8, r)
    P.vitrines(VITRINES[q][v % 2], P.Z, 0.92, (0.1, 0.16)[v // 6 % 2], 0.1)
    [P.met(lampe, s, -1.6, 2.15) for s in file(0.5, L - 0.5, 1.2, 1.3)]
    return M, lambda A: salle(A, M.salle, style, ((a, b),), depart=(0.0, 1.35, 2.6, 0.7)[v % 4]), rampes(L, (-0.8, 2.6, 1.05, 2.0), (-1.7, 2.6, 1.0, 2.1), (-2.5, 2.6, 0.95, 2.2)), {'stade': 'c-blanc', 'sommet': 'sapin', 'studio': 'bouleau'}[style]
