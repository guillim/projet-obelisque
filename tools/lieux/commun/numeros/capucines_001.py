"""1, boulevard des Capucines (lieu `capucines`, T864). `qui_est_la.py` : Hippopotamus (OpenStreetMap, nov. 2026) reste, marque : « Hippopotamos » (`commerces.md`).
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement. Mètres depuis le bord gauche vu de la rue (l'angle de la rue Louis-le-Grand) et depuis le trottoir.

Hippopotamos (`cap1-restaurant`)
  police : capitales bâton grasses et serrées, blanches, sur un écusson noir à pointes et filet blanc au-dessus de l'entrée, « 1969 » petit dessous ; « STEAK HOUSE » blanc gras espacé sur le bandeau, de chaque côté
  couleurs : bandeau et menuiseries noir brun, stores rouges à lambrequin rose saumon et petits écussons dorés, lettres blanches
  forme en gros : long bandeau, deux stores de chaque côté d'une entrée noire saillante à double porte, baies étroites et hautes sur une plinthe basse
  enseigne sur la rue : à l'angle, bandeau vertical noir au nom écrit lettre sous lettre, crème, au-dessus du bandeau
  signes distinctifs : l'écusson, les deux « STEAK HOUSE », le rouge sur noir, une affiche rouge dans la vitre"""
from devantures_outils import Panneau, aplat, drapeau, uni

LIEU = 'capucines'

NOIR, SOMBRE, ROUGE, ROSE, OR, BLANC, CREME, FOND = (60, 54, 27), (28, 24, 20), (184, 80, 66), (242, 168, 148), (204, 164, 90), (238, 236, 230), (248, 224, 176), (62, 48, 40)
# les mètres du front dessiné (22 m) : l'entrée de `E0` à `E1`, les stores et leurs deux « STEAK HOUSE » de part et d'autre
L, E0, E1, ZV, ZB = 22.0, 8.0, 11.6, 2.85, 3.3
STORES = ((0.1, 3.95), (4.05, E0 - 0.1), (E1 + 0.1, 16.75), (16.85, L - 0.1))
BAIES = ((0.0, E0, 6), (E1, L, 8))                                                   # (de, à, baies)


def images():
    """Les trois plaques : le nom sur son écusson, « STEAK HOUSE », le bandeau vertical de l'angle."""
    r = {'cap001-noir': uni(NOIR)}
    t = Panneau(2.9, 0.82, 82, NOIR)                                                # écusson à pointes, filet blanc
    ecu = [(0.03, 0.4), (0.2, 0.76), (0.9, 0.72), (1.45, 0.8), (2.0, 0.72), (2.7, 0.76), (2.87, 0.4), (2.7, 0.04), (2.0, 0.09), (1.45, 0.02), (0.9, 0.09), (0.2, 0.04)]
    t.d.polygon([t.P(*p) for p in ecu], fill=(14, 12, 12)); t.d.line([t.P(*p) for p in ecu + ecu[:2]], fill=BLANC, width=round(0.028 * t.k), joint='curve')
    t.baton(0.22, 2.68, 0.27, 0.43, 'HIPPOPOTAMOS', BLANC, e=0.23, esp=0.24)
    t.baton(1.2, 1.7, 0.11, 0.12, '1969', BLANC, e=0.16, esp=0.3)
    r['cap001-nom'] = t.fini()
    s = Panneau(2.3, 0.4, 82, NOIR)
    s.baton(0.05, 2.25, 0.05, 0.3, 'STEAK HOUSE', BLANC, e=0.22, esp=0.3)
    r['cap001-steak'] = s.fini()
    v = Panneau(0.4, 3.0, 82, (16, 14, 14)); n = len('HIPPOPOTAMOS'); pas = 2.9 / n
    for k, q in enumerate('HIPPOPOTAMOS'):
        z = 2.96 - pas * (k + 1) + 0.025
        if q == 'I': v.rect(0.175, z, 0.225, z + pas * 0.76, CREME)                  # la chasse d'un I est nulle : un fût
        else: v.baton(0.09, 0.31, z, pas * 0.76, q, CREME, e=0.19, esp=0.0)
    r['cap001-vertical'] = v.fini()
    return r


def facade(F, s0, s1, H):
    """Bandeau noir, stores rouges, entrée saillante à écusson, baies noires ; derrière la glace, un fond sombre uni : les meubles d'avant
    ne tenaient pas sous les 200 triangles de la clef."""
    k = (s1 - s0) / L; X = lambda m: s0 + m * k
    for a, b, n in BAIES:                                                           # les baies : pièce, glace, montants, traverse, plinthe
        x, y = X(a + 0.1), X(b - 0.1); F.pan(x, y, 0.25, ZV, -0.3, FOND); F.verre(x, y, 0.25, ZV, 0.0, False)
        for i in range(n + 1): m = x + (y - x - 0.12 * k) * i / n; F.pan(m, m + 0.12 * k, 0.25, ZV, 0.05, SOMBRE)
        F.pan(x, y, 0.0, 0.25, 0.08, SOMBRE); F.pan(x, y, 2.2, 2.28, 0.04, SOMBRE)
    for a, b in ((0.0, E0), (E1, L)): F.pan(X(a), X(b), ZV, ZB, 0.06, SOMBRE); aplat(F, X(a), X(b), ZB, H, 0.1, 'cap001-noir')
    F.bloc(s0, s1, 0.0, 0.2, H - 0.06, H, NOIR, 'fhb')
    F.joue(s0, -0.02, 0.1, 0.0, H, NOIR, -1); F.joue(s1, -0.02, 0.1, 0.0, H, NOIR, 1)
    for a, b in STORES:                                                             # la toile rouge, son lambrequin rose, son écusson doré
        x, y = X(a), X(b); m = (x + y) / 2
        F.plat(x, y, 0.1, 0.75, ZB + 0.02, ROUGE, z1=2.86); F.pan(x, y, 2.56, 2.86, 0.75, ROSE); F.pan(m - 0.3, m + 0.3, 2.64, 2.79, 0.76, OR)
        for z, g in ((x, -1), (y, 1)): F.E.rel([F.q(z, 0.1, ZB + 0.02), F.q(z, 0.75, 2.86), F.q(z, 0.1, 2.86)], (F.t[0] * g, F.t[1] * g, 0), ROUGE)
    for c in (4.0, (E1 + L) / 2): F.mur(X(c - 1.15), X(c + 1.15), 3.43, 3.83, 0.11, 'cap001-steak')
    # l'entrée : deux piles noires, le panneau de l'écusson en saillie, la double porte
    for a, b in ((E0, E0 + 0.45), (E1 - 0.45, E1)): aplat(F, X(a), X(b), 0.0, 2.62, 0.3, 'cap001-noir'); F.joue(X(a), 0.0, 0.3, 0.0, 2.62, NOIR, -1); F.joue(X(b), 0.0, 0.3, 0.0, 2.62, NOIR, 1)
    aplat(F, X(E0), X(E1), 2.62, H + 0.08, 0.32, 'cap001-noir'); F.plat(X(E0), X(E1), 0.0, 0.32, 2.62, NOIR, False)
    for x, g in ((X(E0), -1), (X(E1), 1)): F.joue(x, 0.0, 0.32, 2.62, H + 0.08, NOIR, g)
    F.mur(X(E0 + 0.35), X(E1 - 0.35), 2.93, 3.75, 0.33, 'cap001-nom')
    a, b, m = X(E0 + 0.45), X(E1 - 0.45), X((E0 + E1) / 2)
    F.pan(a, b, 0.05, 2.62, -0.3, FOND); F.verre(a, b, 0.05, 2.62, 0.0, False)
    for x in (a, m - 0.09, b - 0.1): F.pan(x, x + 0.1 if x != m - 0.09 else m + 0.09, 0.05, 2.62, 0.05, SOMBRE)
    F.pan(a, b, 0.05, 0.3, 0.04, SOMBRE); F.pan(a, b, 2.2, 2.34, 0.04, SOMBRE)
    for x in (m - 0.2, m + 0.15): F.pan(x, x + 0.05, 0.9, 1.45, 0.07, OR)
    # l'affiche rouge de la vitre
    F.pan(X(12.55), X(13.35), 1.15, 2.2, 0.02, ROUGE); F.pan(X(12.65), X(13.25), 1.3, 1.75, 0.025, OR)
    drapeau(F, X(0.15), H + 0.15, 'cap001-vertical', 0.4, 3.0, SOMBRE, d0=0.22)


FACADES = {'cap1-restaurant': facade}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'cap1-restaurant': ((0.0, 2.55, -0.05, (44, 36, 32)), (2.55, 3.3, 0.05, ROUGE), (3.3, None, 0.02, NOIR))}
