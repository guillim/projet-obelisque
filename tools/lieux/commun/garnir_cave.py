"""Les cavistes, les maisons de champagne et de whisky posés tout seuls (T1062, lot C). Contrat : `garnitures.py`."""
from garnitures import HAUT, SOL, file, rampes, salle

COMMERCES = {'cavistes': 'vin', 'cave': 'vin'}
BOUTIQUES = {'chardon': 'eau-de-vie', 'm-rodrere': 'bulles', 'am-quille': 'vin'}                         # une cave à whiskies, une maison de champagne
SAUF = {}


def garnir(P):
    import metier_cave as M
    import salle_commune as SC
    g, L, v, sol = P.genre, P.L, P.v, SOL; G, T = M.GONDOLE - SOL + 0.012, M.TONNEAU - SOL + 0.01
    haut = P.Z > sol + 0.5; z = P.Z if haut else sol                                    # un soubassement haut : une estrade, la marchandise posée dessus
    def sur(l, *o): return (l, [(n, s, d, 0, 0) for n, s, d in o] if haut else [('gondole', 0, -0.5, 0, 0), *((n, s, d, G, 0) for n, s, d in o)])
    if g == 'vin':
        vitrine = [(0.75, [('degustation', 0, -0.5, 0, 0)]), (0.62, [('caisses', 0, -0.45, 0, 0)]), sur(1.24, (('rouges', 'blancs', 'roses')[v % 3], -0.19, -0.48), ('panier', 0.41, -0.48)), (0.66, [('ardoise', 0, -0.5, 0, 0)]), sur(1.24, (('blancs', 'roses', 'rouges')[v % 3], 0.215, -0.48), ('coffret', -0.425, -0.45)), (0.85, [('dames-jeannes', 0, -0.5, 0, 0)])]
        if haut: vitrine = [(0.62, [('caisses', 0, -0.45, 0, 0)]), vitrine[2], (0.6, [('magnum', 0, -0.45, 0, 0)]), vitrine[4], (0.6, [('caisse-ouverte', 0, -0.45, 0, 0)])]
        fond = [(1.0, [('casier', 0, -2.82, 0, 0)]), (0.75, [('degustation', 0, -2.35, 0, 0)]), (0.65, [('caisses', 0, -2.7, 0, 0)]), (0.6, [('echelle', 0, -2.93, 0, 0)])]; style = 'casiers'
    elif g == 'bulles':
        vitrine = [(0.95, [('pupitre', 0, -0.62, 0, 0)]), sur(1.24, ('bulles', -0.215, -0.48), ('seau', 0.43, -0.48)), (0.75, [('fut', 0, -0.5, 0, 0), ('pyramide', 0, -0.5, T, 0)]), sur(1.24, ('magnum', -0.26, -0.48), ('pyramide', 0.25, -0.48))]
        if haut: vitrine = [vitrine[1], (0.7, [('caisse-ouverte', 0, -0.45, 0, 0)]), vitrine[3]]
        fond = [(0.75, [('fut', 0, -2.4, 0, 0), ('magnum', 0, -2.4, T, 0)]), (0.65, [('caisses', 0, -2.7, 0, 0)]), (0.6, [('echelle', 0, -2.93, 0, 0)])]; style = 'craie'
    else:
        vitrine = [(1.2, [('alambic', 0, -0.52, 0, 0)]), sur(1.24, ('ambres', -0.19, -0.48), ('tonnelet', 0.41, -0.5)), (0.75, [('fut', 0, -0.5, 0, 0), ('coffret', 0, -0.5, T, 0)]), sur(1.24, ('ambres', 0.215, -0.48), ('coffret', -0.425, -0.45))]
        fond = [(0.75, [('fut', 0, -2.6, 0, 0), ('tonnelet', 0, -2.6, T, 0)]), (0.65, [('caisses', 0, -2.7, 0, 0)]), (0.6, [('echelle', 0, -2.93, 0, 0)])]; style = 'ambre'
    k = v % len(vitrine); vitrine = vitrine[k:] + vitrine[:k]; bar = P.comptoir(min(1.9, max(1.1, L * 0.17))) if L > 3.4 else None
    P.vitrines(vitrine, z, 0.66 if L > 5 else 0.72, 0.14, 0.08)
    if bar: P.met('caisse', sum(bar) / 2, -2.2, M.COMPTOIR)
    SC.remplir(P, P.libres([(bar[0] - 0.12, bar[1] + 0.12)] if bar else [], 0.16), fond, v)
    for s in file(0.2, L - 0.2, 1.2, 1.4): P.met('spots', s, -1.0, HAUT - 0.01)
    P.met('lustre', sum(bar) / 2 if bar else L / 2, -1.5, 2.2)
    if L > 7: P.met('lustre', L * 0.5 + (0.9 if P.axe <= L / 2 else -0.9), -1.45, 2.24)
    return M, lambda A: salle(A, M.salle, style, [bar] if bar else [], depart=0.6 * v), rampes(L, (-0.25, 2.6, 0.9, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), ('noyer', 'chene', 'pin')[v % 3] if haut else None
