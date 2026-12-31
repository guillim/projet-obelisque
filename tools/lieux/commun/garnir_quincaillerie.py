"""Les serruriers et les magasins d'outillage posés tout seuls (T1062, lot C). Contrat : `garnitures.py`."""
from garnitures import HAUT, SOL, file, rampes, salle

COMMERCES = {'bricolage': 'outils', 'quincaillerie': 'outils', 'outillage': 'outils', 'outils': 'outils', 'serrurerie': 'clefs', 'cles': 'clefs'}
BOUTIQUES = {'serrurerie': 'clefs'}                                                     # relevée « vide », son enseigne dit serrurier
SAUF = {}


def garnir(P):
    import metier_quincaillerie as M
    import salle_commune as SC
    g, L, v, sol = P.genre, P.L, P.v, SOL; e = 0.012; E, R = M.ETABLI - SOL + e, M.RAYON - SOL + e
    haut = P.Z > sol + 0.5; z = P.Z if haut else sol                                    # un soubassement haut : une estrade, la marchandise posée dessus
    def sur(support, h, l, *o): return (l, [(n, s, d, 0, 0) for n, s, d in o] if haut else [(support, 0, -0.5, 0, 0), *((n, s, d, h, 0) for n, s, d in o)])
    if g == 'outils':
        vitrine = [sur('etabli', E, 1.3, ('outils', -0.17, -0.45), ('etau', 0.43, -0.5)), (0.75, [('servante', 0, -0.5, 0, 0)]), sur('rayon', R, 1.24, ('perceuse', -0.2, -0.48), ('boite-outils', 0.37, -0.48)), (0.68, [('balais', 0, -0.5, 0, 0)]), sur('rayon', R, 1.24, ('scies', -0.26, -0.5), ('pots', 0.32, -0.5)), (0.5, [('escabeau', 0, -0.5, 0, 0)])]
        if haut: vitrine = [vitrine[0], (0.55, [('pots', 0, -0.45, 0, 0)]), vitrine[2], (0.68, [('scies', 0, -0.45, 0, 0)])]
        fond = [*([(0.72, [('bobines', 0, -2.6, 0, 0)])] if L < 9 else []), (0.75, [('servante', 0, -2.5, 0, 0)]), (0.5, [('escabeau', 0, -2.55, 0, 0)])]; style = 'tiroirs' if v % 3 == 2 else 'outils'
    else:
        vitrine = [(0.44, [('clef-laiton', 0, -0.5, 0, 0)]), sur('rayon', R, 1.24, ('serrures', 0, -0.48)), (0.8, [('panneau-clefs', 0, -0.5, 0, 0)]), (0.6, [('coffre-fort', 0, -0.5, 0, 0)]), sur('rayon', R, 1.24, ('machine', -0.29, -0.5), ('cadenas', 0.25, -0.48))]
        if haut: vitrine = [vitrine[1], (0.44, [('clef-acier', 0, -0.45, 0, 0)]), vitrine[4], (0.6, [('coffre-fort', 0, -0.5, 0, 0)])]
        fond = [(0.44, [('clef-acier', 0, -2.75, 0, 0)]), (0.5, [('escabeau', 0, -2.55, 0, 0)]), (0.8, [('panneau-clefs', 0, -2.6, 0, 0)])]; style = 'clefs'
    k = v % len(vitrine); vitrine = vitrine[k:] + vitrine[:k]; bar = P.comptoir(min(1.9, max(1.1, L * 0.17))) if L > 3.4 else None
    P.vitrines(vitrine, z, 0.88 if L > 9 else 0.7 if L > 5 else 0.74, 0.14, 0.08)
    if bar: P.met('caisse', sum(bar) / 2, -2.2, M.COMPTOIR)
    SC.remplir(P, P.libres([(bar[0] - 0.12, bar[1] + 0.12)] if bar else [], 0.16), fond, v)
    for s in file(0.2, L - 0.2, 1.2, 1.4): P.met('spots', s, -1.0, HAUT - 0.01)
    for s in ([sum(bar) / 2 - 0.35, sum(bar) / 2 + 0.35] if bar else [L / 2]): P.met('suspension', s, -1.7, 2.1)
    return M, lambda A: salle(A, M.salle, style, [bar] if bar else [], depart=0.6 * v), rampes(L, (-0.25, 2.6, 0.9, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), ('chene', 'fonte', 'blond')[v % 3] if haut else None
