"""Plan de la butte Montmartre (T1244), dans le repère du lieu : u vers la droite, v vers la basilique, hauteurs en mètres sur le bas du square.

Une seule description pour le relief (`tools/lieux/butte/relief.py`) et pour le dessin et les solides (`butte.py`) : le pied et la marche
dessinée lisent la même cote. Tout tombe sur des mètres entiers, parce que la grille du jeu a ses sommets là : une plaque tient ses sommets,
un mur occupe la case d'un mètre où le sol saute, une volée est une rampe dont les marches sont dessinées à cheval sur la pente.
"""
import math

import numpy as np

GRILLE = (-66, -60, 62, 180)                    # la grille du jeu, au pas d'un mètre
DESSIN = (-82, -68, 126, 274)                   # le sol dessiné ; hors de la grille, terrain au pas de 4 m
GROS = 4
PENTE_MAX = 0.8
HAUT_GC = 0.95                                  # garde-corps et balustrades


# ------------------------------------------------------------------ plaques : (u0, v0, u1, v1, cote en (u0, v0), pente en u, pente en v)
RUE = [(-62, 112), (-40, 114), (-20, 120.5), (-8, 124), (32, 124), (48, 127)]      # axe de la rue du Cardinal-Dubois
RUE_DEMI = 5


def axe_rue(u): return np.interp(u, [p[0] for p in RUE], [p[1] for p in RUE])
def cote_rue(u): return 44.0 - 0.03 * u


BAS, PARVIS, HAUT, PORCHE = 5.5, 51.2, 52.7, 54.2      # PORCHE : zéro de la basilique (T1242), parvis à -3
AVANT = [                                       # posées avant les volées
    (-21, -34, 44, -29, BAS, 0, 0.04), (45, -29, 52, -25, 5.7, 0, 5.3 / 30), (-14, -28, 38, 0, 5.7, 0, 0.025), (-21, -29, -15, 1, 5.7, 0, 5.3 / 30), (39, -29, 45, 1, 5.7, 0, 5.3 / 30),
    (-21, 1, 45, 11, 11.0, 0, 0.12), (-8, 12, 30, 15, 12.54, 0, 0.34), (-8, 16, 30, 22, 13.9, 0, 0.03), (-9, 47, 31, 53, 21.6, 0, 0.4 / 6),
    (-24, 78, 39, 96, 30.2, 0, 0.04), (-30, 78, 45, 82, 30.2, 0, 0.04), (-24, 97, 39, 108, 39.9, 0, 0.0091), (-30, 104, 45, 108, 39.964, 0, 0.0091),
    # parvis des deux gares du funiculaire, de niveau avec leurs portes (T1249)
    (-51, -14, -37, -6, 9.1, 0, 0), (-50, 106, -38, 109, 45.32, 0, 0),
    (-31, 109, -13, 110, 43.4, -0.18, 0.6), (28, 133, 43, 146, 43.4, 0, 7.8 / 14)]
APRES = [(-34, 147, 43, 162, PARVIS, 0, 0), (-36, 163, 43, 180, HAUT, 0, 0)]

# ------------------------------------------------------------------ volées droites : (u0, v0, u1, v1, cote en v0, cote en v1, marches), montée selon v
VOLEES = [
    (7, -38, 15, -34, 4.3, 5.5, 8), (47, -39, 51, -29, 1.9, 5.7, 26), (8, 11, 15, 16, 12.2, 13.9, 12),
    (-3, 22, 2, 47, 14.08, 21.6, 52), (17, 22, 22, 47, 14.08, 21.6, 52), (-3, 53, 2, 78, 22.0, 30.2, 56), (17, 53, 22, 78, 22.0, 30.2, 56),
    (-30, 82, -25, 92, 30.36, 35.18, 32), (-30, 94, -25, 104, 35.18, 40.0, 32), (40, 82, 44, 92, 30.36, 35.18, 32), (40, 94, 44, 104, 35.18, 40.0, 32),
    (1, 108, 8, 119, 40.0, 43.9, 27), (-1, 129, 7, 147, 43.9, PARVIS, 50), (-12, 161, 12, 164, PARVIS, HAUT, 10),
    # degrés de la basilique : ses dix marches de 30 cm sont recouvertes par vingt de 15 cm, le pied reste à 9 cm du dessin
    (-12, 167, 12, 170, HAUT, PORCHE, 10)]
PALIERS = [(-12, 170, 12, 180, PORCHE, 0, 0), (-30, 92, -25, 94, 35.18, 0, 0), (40, 92, 44, 94, 35.18, 0, 0)]


def _foyatier():
    """Rue Foyatier, du bas au passage de la rue du Cardinal-Dubois, puis jusqu'à la hauteur du parvis : volées et paliers."""
    v, z, vol, pal = -2, 9.3, [], []
    def monter(l, h, n):
        nonlocal v, z
        vol.append((-61, v, -54, v + l, z, round(z + h, 3), n)); v += l; z = round(z + h, 3)
    def palier(l, h):
        nonlocal v, z
        pal.append((-61, v, -54, v + l, z, 0, h / l)); v += l; z = round(z + h, 3)
    monter(9, 3.1, 21); palier(4, 0.6)
    p = 15.02 / 35
    for q, (l, n) in enumerate(((9, 26), (9, 26), (9, 26), (8, 23))):
        monter(l, round(p * l, 3), n)
        if q < 3: palier(2, 0.06)
    palier(7, 1.2)
    p = (45.5 - z - 0.18) / 39
    for q, (l, n) in enumerate(((10, 28), (10, 28), (10, 28), (9, 25))):
        monter(l, round(p * l, 3), n)
        if q < 3: palier(2, 0.06)
    pal.append((-61, v, -54, 107, z, 0, (45.8 - z) / (107 - v)))
    vol.append((-61, 118, -54, 134, 45.8, 52.0, 43))
    return vol, pal


_V, _P = _foyatier()
VOLEES += _V; PALIERS += _P
HAUT_FOYATIER = [(-62, 134, -45, 152, 52.0, -0.8 / 28, 0), (-45, 139, -34, 152, 52.0 - 0.8 * 17 / 28, -0.8 / 28, 0)]

# ------------------------------------------------------------------ allées en pas d'âne : (ua, va, za, ub, vb, zb, largeur)
LACETS = [
    (-8, 20, 14.0, -19, 28.5, 17.5, 3), (-20, 36, 18.6, -9, 46.5, 21.6, 3), (-9, 53, 22.0, -19.5, 60, 25.5, 3), (-20, 67, 26.8, -11, 78, 30.2, 3),
    (30, 20, 14.0, 38, 32, 17.2, 3), (36.5, 41, 18.5, 31, 47.5, 21.6, 3), (30, 53, 22.0, 37.5, 62, 25.0, 3), (37.5, 70.5, 26.7, 26, 77, 30.0, 3)]
LIENS = [(-24, 28, -19, 37, 17.5, 0, 1.1 / 9), (-24, 59, -19, 68, 25.5, 0, 1.4 / 9), (36, 32, 41, 41, 17.2, 0, 1.3 / 9), (35, 62, 40, 71, 25.0, 0, 0.2)]

# ------------------------------------------------------------------ murs de soutènement : l'axe tombe au milieu d'une case
# (ua, va, ub, vb, genre) ; genre : 'fer' (en fer à cheval autour du parterre), 'grand', 'limon' (entre une volée et un étage), 'perron'
MURS = [
    (-14.5, -28, -14.5, -5, 'fer'), (-14.5, -5, -9, 0.5, 'biais'), (-9, 0.5, 33, 0.5, 'fer'), (33, 0.5, 38.5, -5, 'biais'), (38.5, -5, 38.5, -28, 'fer'),
    (-24, 96.5, 39, 96.5, 'grand'), (-24.5, 82, -24.5, 104, 'limon'), (39.5, 82, 39.5, 104, 'limon'),
    (-36, 162.5, -12, 162.5, 'perron'), (12, 162.5, 43, 162.5, 'perron'), (-12.5, 161, -12.5, 164, 'perron'), (12.5, 161, 12.5, 164, 'perron'),
    (-30.5, 77, -30.5, 109, 'limon'), (-31, 108.5, -13, 108.5, 'fer')]
DEMI = {'biais': 1.06}                          # demi-épaisseur : un mur droit couvre sa case, un biais les cases qu'il coupe

# ------------------------------------------------------------------ sol praticable (rectangles droits, repère du lieu)
AIRE = [(-62, -51.6, 57, -38), (-62, -39, -33, -11), (-62, -12, -52.6, 152), (-34, -39, 43, -28), (-34, -29, 45, 9), (46.5, -40, 52, -28), (44, -29, 52, -25.5), (-33.5, 8, 42.5, 79),
        (-31, 78, 45, 111), (-62, 106.5, -50, 120), (-51.5, 107, -38, 112), (-62, 110, 46, 132), (-62, 131, 43, 148), (-62, 147, 43, 152), (-36, 147, 43, 162.5), (-18.5, 160, 18.5, 176.5), (-12.4, 169, 12.4, 178.2)]
FUNICULAIRE = (-50, -10, -38, 106)              # voie et gares : hors du sol praticable, vide
# monuments posés d'une pièce (T1245, T1249) : x, y, cap (radians), hauteur du seuil. Seul endroit où ces poses s'écrivent
MONUMENTS = {'funiculaire': (-44.0, -6.5, 0.0, 9.1), 'halle': (93.5, 0.0, 0.0, 3.0), 'manege': (-2.5, -10.5, 0.0, 6.1)}
PORTES_GARES = ((-50.2, -37.8, -11), (-50.2, -37.8, 107))      # devant les gares, le bord du sol praticable reste ouvert
COULOIR = (4, -20, 16, 140)                     # couloir de descente : ni arbre ni mobilier
POSE_BASILIQUE = (419.7, 2821.4, 30.1)          # dans le jeu, comme `sacre_coeur.POSE`
BASILIQUE = (-26, 163, 26, 274)                 # sol plat à HAUT, sous la basilique (T1242)


def dans_aire(u, v, marge=0.0):
    r = np.zeros(np.broadcast(u, v).shape, bool)
    for a, b, c, d in AIRE: r |= (u >= a + marge) & (u <= c - marge) & (v >= b + marge) & (v <= d - marge)
    return r


def bande(l, u, v):
    """Abscisse et écart d'un point sur une allée en biais."""
    ua, va, _, ub, vb, _, _ = l; L = math.hypot(ub - ua, vb - va); d = ((ub - ua) / L, (vb - va) / L)
    return (u - ua) * d[0] + (v - va) * d[1], (v - va) * d[0] - (u - ua) * d[1], L


def tenir(H, tenu, U, V):
    """Écrit dans H les cotes de toutes les plaques et marque les sommets tenus ; la dernière plaque posée l'emporte."""
    def plaque(p, q=None):
        u0, v0, u1, v1, z, pu, pv = p; q = (U >= u0) & (U <= u1) & (V >= v0) & (V <= v1) if q is None else q
        H[q] = (z + pu * (U - u0) + pv * (V - v0))[q]; tenu[q] = True
    c = axe_rue(U); q = (np.abs(V - c) <= RUE_DEMI + 0.75) & (U <= 50) & (U >= -62)
    H[q] = cote_rue(U)[q]; tenu[q] = True
    for p in AVANT: plaque(p)
    # coins du fer à cheval : du côté haut du biais, la cote de l'allée qui monte
    for k in ((V - U >= 10) & (U >= -16) & (U <= -9), (V + U >= 34) & (U >= 33) & (U <= 40)):
        q = k & (V >= -5) & (V <= 1); H[q] = (5.7 + 5.3 / 30 * (V + 29))[q]; tenu[q] = True
    for l in LACETS:
        s, e, L = bande(l, U, V); q = (s >= -0.6) & (s <= L + 0.6) & (np.abs(e) <= l[6] / 2 + 0.5) & ~tenu
        H[q] = (l[2] + (l[5] - l[2]) * np.clip(s / L, 0, 1))[q]; tenu[q] = True
    for p in LIENS: plaque(p)
    for p in APRES: plaque(p)
    for p in HAUT_FOYATIER: plaque(p)
    for p in PALIERS: plaque(p)
    for u0, v0, u1, v1, z0, z1, n in VOLEES: plaque((u0, v0, u1, v1, z0, 0, (z1 - z0) / (v1 - v0)))
