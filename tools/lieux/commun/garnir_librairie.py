"""Les librairies, les papeteries et les magasins de jeux posés tout seuls (T1062, lot C). Contrat : `garnitures.py`."""
from garnitures import HAUT, SOL, file, rampes, salle

COMMERCES = {'culture': 'livres', 'livres': 'livres', 'papeterie': 'papier', 'jeux': 'jeux', 'figurines': 'jeux'}
BOUTIQUES = {'p-papeterie': 'papier', 'mt-encrier': 'papier', 'cy-plume': 'papier', 'am-joujou': 'jeux', 'cy-wagon': 'jeux'}      # classées « culture » ou « bazar » au relevé, leur enseigne dit le reste
SAUF = {}


def garnir(P):
    import metier_librairie as M
    import salle_commune as SC
    g, L, v, sol = P.genre, P.L, P.v, SOL; e = 0.012; T, B, S = M.TABLE - SOL + e, M.PLANS - SOL + e, M.SOCLE - SOL + e
    haut = P.Z > sol + 0.5; z = P.Z if haut else sol                                    # un soubassement haut : une estrade, la marchandise posée dessus
    def sur(support, h, l, *o): return (l, [(n, s, d, 0, 0) for n, s, d in o] if haut else [(support, 0, -0.5, 0, 0), *((n, s, d, h, 0) for n, s, d in o)])
    if g == 'livres':
        q = lambda k: ('piles-1', 'piles-2')[(v + k) % 2]
        vitrine = [sur('table', T, 1.24, (q(0), 0, -0.48)), (0.5, [('tourniquet', 0, -0.5, 0, 0)]), sur('table', T, 1.24, ('livre-ouvert', -0.27, -0.46), ('globe', 0.32, -0.5)), (0.46, [('colonne', 0, -0.5, 0, 0)]), sur('table', T, 1.24, ('lampe', -0.42, -0.5), (q(1), 0.16, -0.48))]
        fond = [(0.46, [('escabeau', 0, -2.55, 0, 0)]), (1.24, [('table', 0, -2.3, 0, 0), (q(1), 0, -2.3, T, 0)]), (0.5, [('tourniquet', 0, -2.4, 0, 0)]), (0.46, [('colonne', 0, -2.6, 0, 0)])]; style, pendu = 'livres', 'suspension'
    elif g == 'papier':
        vitrine = [sur('plans', B, 1.2, ('pots', 0.0, -0.48)), (0.4, [('crayon-jaune', 0, -0.5, 0, 0)]), sur('plans', B, 1.2, ('carnets', -0.17, -0.48), ('globe', 0.41, -0.5)), (0.56, [('rouleaux', 0, -0.5, 0, 0)]), sur('plans', B, 1.2, ('encres', 0.0, -0.45)), (0.4, [('crayon-bleu', 0, -0.5, 0, 0)])]
        fond = [(1.2, [('plans', 0, -2.4, 0, 0), ('carnets', 0, -2.4, B, 0)]), (0.5, [('tourniquet', 0, -2.4, 0, 0)]), (0.56, [('rouleaux', 0, -2.6, 0, 0)])]; style, pendu = 'papier', 'suspension'
    else:
        vitrine = [(1.24, [('socles', 0, -0.5, 0, 0), ('boites-2', 0, -0.5, S, 0), ('cubes', -0.4, -0.5, 0.4 + e, 0), ('cubes', 0.4, -0.5, 0.4 + e, 90)]), (0.42, [('boites-1', 0, -0.5, 0, 0)]), sur('table-jeu', S, 1.24, ('echecs', -0.3, -0.5), ('des', 0.27, -0.45)), sur('table-jeu', S, 1.24, ('train', -0.02, -0.4), ('boites-face', -0.05, -0.62)), sur('table-jeu', S, 1.24, ('figurines', 0, -0.48))]
        if haut: vitrine = [(0.42, [('boites-2', 0, -0.45, 0, 0)]), vitrine[2], (0.46, [('cubes', 0, -0.45, 0, 0)]), vitrine[3], vitrine[4]]
        fond = [(0.42, [('boites-1', 0, -2.6, 0, 0)]), (1.24, [('table-jeu', 0, -2.3, 0, 0), ('boites-face', 0, -2.3, S, 0)]), (0.42, [('boites-2', 0, -2.6, 0, 0)])]; style, pendu = 'jeux', 'fanions'
    k = v % len(vitrine); vitrine = vitrine[k:] + vitrine[:k]; bar = P.comptoir(min(1.9, max(1.1, L * 0.17))) if L > 3.4 else None
    P.vitrines(vitrine, z, 0.66 if L > 5 else 0.72, 0.14, 0.08)
    if bar: P.met('caisse', sum(bar) / 2, -2.2, M.COMPTOIR)
    SC.remplir(P, P.libres([(bar[0] - 0.12, bar[1] + 0.12)] if bar else [], 0.16), fond, v)
    for s in file(0.2, L - 0.2, 1.2, 1.4): P.met('spots', s, -1.0, HAUT - 0.01)
    if pendu == 'fanions':
        for s in file(0.3, L - 0.3, 1.8, 2.0): P.met('fanions', s, -1.35, 2.45)
    else:
        P.met('suspension', sum(bar) / 2 if bar else L / 2, -1.5, 2.3)
        if L > 7: P.met('suspension', L * 0.5 + (0.9 if P.axe <= L / 2 else -0.9), -1.45, 2.3)
    return M, lambda A: salle(A, M.salle, style, [bar] if bar else [], depart=0.6 * v), rampes(L, (-0.25, 2.6, 0.9, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), (('noyer', 'chene', 'blond') if g == 'livres' else ('blond', 'chene', 'blond') if g == 'papier' else ('c-rouge', 'c-turquoise', 'c-jaune'))[v % 3] if haut else None
