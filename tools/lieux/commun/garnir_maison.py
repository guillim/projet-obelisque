"""Les meubles, la literie, les rideaux et les tapis posés tout seuls (T1062, lot C). Contrat : `garnitures.py`."""
from garnitures import HAUT, PROF, SOL, file, rampes, salle

COMMERCES = {'meubles': 'meubles', 'maison': 'meubles', 'literie': 'literie', 'rideaux': 'rideaux'}
BOUTIQUES = {'p-tapis': 'tapis', 'wa-literie': 'literie'}
SAUF = {'retouches': 'retouches', 'fay-angle': 'grand magasin'}


def garnir(P):
    import metier_maison as M
    import salle_commune as SC
    g, L, v, F, sol = P.genre, P.L, P.v, M.FOND, SOL; T = M.TABLE - SOL; B = M.BUFFET - SOL + 0.012          # 12 mm : le sol relevé de `pres_auto.debout`
    haut = P.Z > sol + 0.5 and g in ('meubles', 'literie'); z = P.Z if haut else sol          # un soubassement haut cacherait un meuble posé par terre : une estrade
    if g == 'meubles':
        vitrine = [(1.95, [('fauteuil-coque', -0.5, -0.55, 0, 28), ('gigogne', 0.4, -0.5, 0, 0)]), (1.6, [('buffet', 0, -0.52, 0, 0), ('lampe-sauge', 0.5, -0.52, B - 0.012 * haut, 0), ('couvert', -0.3, -0.5, B - 0.012 * haut, 0)]), (1.15, [('chaise-canne', -0.28, -0.5, 0, 18), ('chaise-noyer', 0.29, -0.48, 0, -20)]), (0.85, [('fauteuil-coque', 0, -0.5, 0, -18)]), (0.55, [('chaise-noyer', 0, -0.5, 0, 14)])]
        if not haut: vitrine.insert(1, (2.0, [('table-ronde', 0, -0.68, 0, 0), ('couvert', 0, -0.68, T, 0), ('chaise-canne', -0.78, -0.66, 0, 90), ('chaise-noyer', 0.78, -0.7, 0, -90)]))
        fond = [(2.35, [('canape-angle', 0, -2.5, 0, 0), ('chaises-mur', 0.1, F, 1.4, 0)]), (0.95, [('bibliotheque', 0, -2.78, 0, 0)]), (1.55, [('buffet', 0, -2.75, 0, 0), ('lampe-sauge', 0.5, -2.75, B, 0), ('miroir', -0.1, F, 1.3, 0)]), (0.65, [('plante', 0, -2.55, 0, 0)])]
        style, bord = 'salon', 0.62
    elif g == 'literie':
        vitrine = [(1.3, [('matelas-coupe', 0, -0.47, 0, 0)]), (0.75, [('oreillers', 0, -0.45, 0, 8)]), (0.55, [('chevet', 0, -0.45, 0, -8)]), (0.55, [('linge', 0, -0.45, 0, -10)])]
        if not haut and P.Z - sol > 0.12: haut, z = True, P.Z
        fond = [(1.65, [('lit', 0, -1.95, 0, 0)]), (0.5, [('chevet', 0, -2.76, 0, 0)]), (1.5, [('matelas-debout', 0, -2.99, 0, 0)])]
        style, bord = 'nuit', 0.45
    elif g == 'rideaux':
        vitrine = [(1.75, [(('rideau-terre', 'rideau-sapin', 'rideau-raye')[v % 3], 0, -0.4, 0, 0)]), (0.82, [('etoffe-fleurs', 0, -0.45, 0, 0)]), (0.92, [('rouleaux', 0, -0.55, 0, 0)]), (1.75, [(('rideau-sapin', 'rideau-raye', 'rideau-terre')[v % 3], 0, -0.4, 0, 0)]), (0.75, [('etoffe-raye', 0, -0.45, 0, 0)]), (0.65, [('etoffe-ocre', 0, -0.4, 0, 0)])]
        vitrine = vitrine[v % 6:] + vitrine[:v % 6]
        fond = [(1.7, [('table-coupe', 0, -1.75, 0, 0)]), (0.92, [('rouleaux', 0, -2.72, 0, 0)]), (0.8, [('etoffe-fleurs', 0, -2.8, 0, 0)]), (0.75, [('etoffe-raye', 0, -2.85, 0, 0)])]
        style, bord = 'etoffes', 0.5
    else:
        vitrine = [(1.0, [('tapis-roules', 0, -0.8, 0, 0)]), (1.4, [('pile-tapis', 0, -0.55, 0, 0)]), (0.85, [('fauteuil-coque', 0, -0.5, 0, 15)])]
        fond = [(1.4, [('tapis-mur', 0, F, 0.75, 0), ('pile-tapis', 0, -2.5, 0, 0)]), (1.4, [('tapis-bleu', 0, F, 0.6, 0)]), (1.05, [('tapis-roules', 0, -2.2, 0, 0)])]
        style, bord = 'salon', 0.55
    bar = P.comptoir(min(1.9, max(1.1, L * 0.17))) if L > 3.4 else None; C = M.COMPTOIR
    P.vitrines(vitrine, z, bord if L > 5 else 0.7, 0.14, 0.08)
    if bar: P.met('caisse', sum(bar) / 2, -2.2, C)
    zones = P.libres([(bar[0] - 0.12, bar[1] + 0.12)] if bar else [], 0.16); SC.remplir(P, zones, fond, v)
    for s in file(0.2, L - 0.2, 1.2, 1.4): P.met('spots', s, -1.0, HAUT - 0.01)
    if bar and g != 'literie': P.met('osier' if v % 2 else 'papier', sum(bar) / 2, -1.5, 2.12 if v % 2 else 2.16)
    if g in ('meubles', 'tapis') and L > 5.5: P.met('papier' if v % 2 else 'osier', L * 0.5 + (0.9 if P.axe <= L / 2 else -0.9), -1.35, 2.16 if v % 2 else 2.12)
    meuble = ('chene', 'pin', 'noyer')[v % 3] if haut else None
    return M, lambda A: salle(A, M.salle, style, [bar] if bar else [], depart=0.7 * v), rampes(L, (-0.25, 2.6, 0.9, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), meuble
