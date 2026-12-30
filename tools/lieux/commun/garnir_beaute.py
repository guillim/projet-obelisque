"""Parfums et savons posés tout seuls (T995). Contrat : `garnitures.py`."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'beaute': 'parfum', 'savon': 'savon'}
SAUF = {'ongles': 'onglerie'}                                                      # rangée sous `beaute`, et ce n'est pas tout à fait son commerce


def garnir(P):
    import metier_beaute as M
    T, C, L, v = M.TABLE if hasattr(M, 'TABLE') else SOL + 0.8, SOL + 0.96, P.L, P.v; ancien = P.genre == 'savon' or v % 2 == 1; savon = P.genre == 'savon'
    sur = lambda socle, h, q, a=0, w=0.42: (w, [(socle, 0, -0.42, 0, 0), (q, 0, -0.42, h, a)]); pose = lambda q, w, d=-0.42, a=0: (w, [(q, 0, d, 0, a)])
    CLAIR = [sur('socle-haut', 0.32, 'flacon-geant-rose', 8), pose('gradin-clair', 0.92), sur('socle-bas', 0.14, 'flacon-geant-goutte'), pose('maquillage', 0.62), sur('socle-bas', 0.14, 'flacon-geant-noir', -10), pose('coffrets-1', 0.4, -0.4, 12), pose('soins', 0.7), pose('bouquet', 0.42)]
    ANCIEN = [sur('socle-noyer', 0.2, 'bonbonne'), pose('gradin-ancien', 0.92), sur('socle-haut', 0.32, 'flacon-geant-goutte'), pose('coffrets-2', 0.36, -0.4, -10), pose('vaporisateur-1', 0.34, -0.36, 15), sur('socle-noyer', 0.2, 'flacon-geant-rose', 8), pose('bouquet', 0.42), pose('coffrets-1', 0.4, -0.4, 10)]
    SAVON = [pose('savons', 0.68), sur('socle-noyer', 0.2, 'bonbonne'), pose('gradin-ancien', 0.92), pose('savons-emballes', 0.6), pose('bouquet', 0.42), sur('socle-noyer', 0.2, 'flacon-geant-goutte'), pose('savons-emballes', 0.6, -0.42, 8), pose('coffrets-2', 0.36, -0.4, -10), pose('savons', 0.68, -0.44, -6), pose('bouquet', 0.42)]
    P.vitrines(SAVON if savon else ANCIEN if ancien else CLAIR, P.Z, 0.55, 0.12, 0.16); bar = P.comptoir(min(2.3, max(1.3, L * 0.3)), 0.75); c = sum(bar) / 2
    P.met('caisse', c, -1.95, C); P.met(('sac-clair', 'sac-sombre')[ancien], c + 0.42 * P.sens, -1.9, C, 12); bar[1] - bar[0] > 1.6 and P.met('plateau-ancien' if ancien else 'plateau-clair', c - 0.6 * P.sens, -1.9, C)
    for a, b in P.libres([(bar[0] - 0.4, bar[1] + 0.4)] + ([tuple(P.porte)] if P.porte else []), 0.45):
        for s in file(a, b, 1.25, 0.6): P.groupe([('table-noyer' if ancien else 'table-claire', 0, -1.55, SOL, 0), ('savons' if savon else 'plateau-ancien' if ancien else 'plateau-clair', -0.25, -1.55, T, 0), ('sac-sombre' if ancien else 'sac-clair', 0.4, -1.52, T, -10)], s, 0)
    for s in file(bar[0], bar[1], 0.4, 0.7)[:2]: P.met('lustre' if ancien else 'suspension', s, -1.4, 2.3 if ancien else 2.4)
    P.met('image-rose' if ancien else 'miroir-mural', 0.08 if not ancien else 0.09, -0.62, 1.7, 90); P.met('image-fleur', L - 0.08, -0.6, 1.7, -90)
    meuble = 'noyer' if ancien else 'chene'
    return M, lambda A: salle(A, M.salle, 'ancien' if ancien else 'clair', comptoir=bar, depart=1.7 * v), rampes(L, (-1.15, 2.6, 1.05, 1.6), (-2.0, 2.7, 0.8, 2.6), (-0.3, 2.55, 0.6, 1.8)), meuble
