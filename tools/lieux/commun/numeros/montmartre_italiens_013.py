"""13, boulevard des Italiens (lieu `montmartre`, T915). `qui_est_la.py` : une banque (nom de métier « Banque », aucun emblème) dans OpenStreetMap (2025-10-28), rien de plus
récent contre elle ; des bureaux partagés (2026-04-30) sans devanture. Vue sur les photos Panoramax du 29 oct. 2026, regardées seulement ; Le Gramont (n° 15) à sa droite.
Mesures en pixels de la façade redressée (1100 × 600, soit environ 11 m ; la hauteur est ramenée à H).

La banque (`mita13-banque`)
  police : « BANQUE » en petites capitales bâton larges, grasses, très espacées, blanc argenté en relief (non lumineuses), sur le bandeau sombre de la grande arche de droite
  couleurs : front gris neutre moyen à joints, bandeaux gris foncé, huisseries et soubassement presque noirs, glaces sombres à reflets, bas des vitres dépoli vert d'eau, irrégulier
  forme en gros : trois arches à angles arrondis sur deux niveaux (large, étroite, large) entre quatre piliers ; porte vitrée dans l'arche étroite, seconde porte au bord droit
  enseigne sur la rue : aucune (ni la fiche ni une photo n'en prouve)
  signes distinctifs : les arches arrondies, le rail métallique de l'arche de gauche"""
import numpy as np
from PIL import Image, ImageDraw

from devantures_outils import Panneau, aplat

LIEU = 'montmartre'
GRIS, FONCE, NOIR, VERRE = (116, 110, 94), (72, 68, 58), (34, 32, 25), (44, 50, 44)
LP, HP = 1100, 600                                                                  # la façade redressée
PX = 0.17                                                                           # texels par pixel de la façade redressée
NOM_L, NOM_H = 2.57, 0.22
MOT_L, MOT_H = 2.45, 0.17                                                            # le mot : 58 % de la baie, un tiers du bandeau


def plaque(l, h, fond, px=PX):
    return Panneau(l, h, px, fond)


def mont(t, x, c, z0=0, z1=None, l=6): t.rect(x - l / 2, z0, x + l / 2, t.h if z1 is None else z1, c)


def taches(t, liste):
    """Reflets : polygones (teinte, [(x, z), …]) en pixels de la façade."""
    for c, P in liste: t.d.polygon([t.P(*p) for p in P], fill=c)


def branches(t, x, z, h, c):
    for a, b, w in (((0, 0), (0.1, 0.55), 5), ((0.1, 0.55), (-0.25, 0.9), 3), ((0.1, 0.55), (0.35, 1.0), 3), ((0.05, 0.35), (0.45, 0.6), 2), ((-0.02, 0.2), (-0.4, 0.5), 2)):
        t.d.line([t.P(x + a[0] * h, z + a[1] * h), t.P(x + b[0] * h, z + b[1] * h)], fill=c, width=round(w * t.k))


def arrondi(t, l, h, r=55, bombe=12):
    """Le gris du front autour du haut de l'arche (angles arrondis, cintre à peine bombé) et son huisserie noire."""
    R = []
    for i in range(9): a = np.pi - i * np.pi / 16; R.append((r + r * np.cos(a), h - bombe - r + r * np.sin(a)))
    R += [(l / 2, h - 1)]
    for i in range(9): a = np.pi / 2 - i * np.pi / 16; R.append((l - r + r * np.cos(a), h - bombe - r + r * np.sin(a)))
    haut = [(0, 0)] + R + [(l, 0)]
    for cote in (R[:9] + [R[9]], R[9:]):
        coin = (0, h) if cote[0][0] < l / 2 else (l, h)
        bords = [t.P(*p) for p in cote]
        t.d.polygon(bords + [t.P(l if cote[-1][0] > l / 2 + 1 else l / 2, h), t.P(*coin)], fill=GRIS)
    t.d.line([t.P(x, z) for x, z in [(4, 0)] + [(min(max(x, 4), l - 4), z - 4) for x, z in R] + [(l - 4, 0)]], fill=NOIR, width=round(9 * t.k), joint='curve')


def haut_large():
    l, h = 420, 175
    t = plaque(l, h, VERRE)
    taches(t, [((128, 122, 108), [(18, 20), (20, 130), (70, 148), (96, 96), (90, 20)]), ((106, 118, 126), [(96, 60), (110, 158), (158, 150), (150, 20), (100, 20)]),
               ((112, 148, 190), [(170, 70), (170, 165), (244, 165), (240, 112), (214, 96)]), ((150, 140, 116), [(182, 20), (184, 74), (214, 96), (240, 80), (244, 20)]),
               ((86, 102, 124), [(256, 40), (260, 160), (312, 156), (330, 80)]), ((138, 130, 110), [(340, 30), (344, 112), (384, 130), (400, 60), (396, 20)])])
    for x, z, a in ((46, 8, 110), (150, 0, 90), (298, 14, 78)): branches(t, x, z, a, (50, 54, 52))
    for x in (84, 164, 253, 326): mont(t, x, NOIR, l=7)
    t.rect(0, 0, l, 8, NOIR); arrondi(t, l, h)
    return t.fini()


def haut_etroit():
    l, h = 161, 175
    t = plaque(l, h, VERRE)
    taches(t, [((116, 112, 100), [(12, 12), (16, 150), (58, 164), (78, 96), (60, 12)]), ((150, 166, 154), [(46, 26), (46, 116), (116, 112), (112, 28)]), ((96, 110, 124), [(104, 60), (106, 160), (148, 146), (146, 12)])])
    branches(t, 34, 6, 118, (52, 56, 54)); branches(t, 128, 40, 76, (70, 70, 64))
    t.rect(0, 0, l, 8, NOIR); arrondi(t, l, h, 48, 8)
    return t.fini()


def bas_large():
    l, h = 413, 222
    t = plaque(l, h, (36, 42, 36))
    taches(t, [((74, 84, 82), [(14, 70), (18, 210), (70, 210), (90, 130), (64, 60)]), ((92, 100, 100), [(150, 90), (152, 214), (190, 214), (196, 118)]),
               ((58, 72, 68), [(228, 40), (232, 206), (268, 186), (262, 60)]), ((104, 112, 108), [(300, 100), (302, 212), (352, 212), (346, 150), (322, 126)])])
    taches(t, [((150, 184, 158), [(10, 6), (10, 74), (38, 88), (64, 70), (96, 80), (122, 58), (150, 72), (150, 6)]), ((130, 166, 146), [(166, 6), (166, 58), (196, 76), (232, 66), (262, 84), (300, 52), (300, 6)]),
               ((160, 190, 162), [(318, 6), (318, 68), (342, 82), (366, 60), (403, 78), (403, 6)])])
    for x, z, w, h_, c in ((104, 34, 28, 22, (200, 196, 188)), (112, 34, 12, 8, (170, 52, 44)), (206, 30, 22, 26, (188, 204, 214)), (262, 38, 30, 17, (208, 202, 190)), (268, 36, 16, 6, (150, 50, 46))): t.rect(x, z, x + w, z + h_, c)
    for x in (4, 82, 165, 312, 409): mont(t, x, NOIR, l=9)
    t.rect(0, 214, l, 222, NOIR); t.rect(0, 0, l, 7, NOIR)
    return t.fini()


def porte(l=161, h=282, droite=False):
    """La porte vitrée et ses impostes : l'arche étroite (`l` 161) ou le bord droit (82)."""
    t = plaque(l, h, VERRE)
    if droite:
        t.rect(0, 0, l, h, NOIR); t.rect(8, 192, l - 8, 270, (42, 46, 40)); t.rect(8, 14, l - 8, 178, (84, 98, 98))
        taches(t, [((150, 156, 150), [(20, 90), (22, 172), (54, 176), (58, 120)]), ((40, 46, 46), [(36, 14), (40, 92), (62, 96), (66, 14)])])
        taches(t, [((140, 174, 152), [(8, 14), (8, 58), (30, 70), (52, 52), (74, 64), (74, 14)])])
        t.rect(8, 170, l - 8, 178, NOIR)
    else:
        taches(t, [((70, 84, 84), [(16, 110), (18, 264), (46, 264), (54, 170)]), ((98, 104, 98), [(112, 140), (116, 262), (146, 262), (144, 190), (128, 176)])])
        for x in (4, 46, 116, 157): mont(t, x, NOIR, l=8)
        t.rect(0, 176, l, 186, NOIR); t.rect(0, 274, l, 282, NOIR)
        t.rect(56, 0, 114, 176, NOIR); t.rect(64, 14, 106, 164, (48, 52, 50))
        for x, z, w, c in ((74, 98, 12, (190, 192, 188)), (90, 98, 10, (190, 192, 188)), (72, 68, 8, (176, 180, 176)), (84, 66, 16, (150, 154, 150))): t.rect(x, z, x + w, z + 6, c)
        t.rect(105, 8, 110, 148, (178, 176, 168))                                       # la barre de tirage
        t.rect(122, 96, 148, 118, (196, 198, 196)); t.rect(8, 56, 34, 68, (170, 172, 170))
    return t.fini()


def rail():
    """Arche de gauche : à mi-hauteur, le caisson sombre et son rail de métal ajouré."""
    l, h = 413, 77
    t = plaque(l, h, NOIR)
    t.rect(0, 56, l, 66, (84, 84, 80))
    for x in range(14, l, 58): t.rect(x, 12, x + 7, 58, (112, 112, 108))
    t.rect(4, 38, l - 4, 46, (136, 136, 130)); t.rect(4, 8, l - 4, 20, (118, 118, 112))
    return t.fini()


def joints():
    """Le haut du front, au-dessus des arches : panneaux gris et leurs joints."""
    l, h = 1100, 72
    t = plaque(l, h, GRIS, 0.12)
    for x in (130, 226, 345, 450, 563, 640, 745, 860, 975, 1085): mont(t, x, (90, 85, 72), l=5)
    t.rect(0, 66, l, 72, (140, 134, 118))
    return t.fini()


def nom():
    t = Panneau(NOM_L, NOM_H, 80, FONCE)
    x = (NOM_L - MOT_L) / 2
    t.baton(x, x + MOT_L, (NOM_H - MOT_H) / 2, MOT_H, 'BANQUE', (222, 226, 232), e=0.3, esp=0.5)
    return t.fini()


def images():
    return {'italiens013-joints': joints(), 'italiens013-nom': nom(), 'italiens013-haut': haut_large(), 'italiens013-etroit': haut_etroit(), 'italiens013-bas': bas_large(),
            'italiens013-porte': porte(), 'italiens013-porte2': porte(82, droite=True), 'italiens013-rail': rail()}


# les teintes unies sont prises dans un coin uni d'une plaque : aucune image de plus
UNIS = {'gris': ('italiens013-joints', (0.02, 0.05), (0.3, 0.6)), 'fonce': ('italiens013-nom', (0.005, 0.02), (0.3, 0.7)), 'noir': ('italiens013-rail', (0.004, 0.006), (0.45, 0.5))}


PILIERS = ((0, 22), (435, 464), (625, 652), (1072, 1100))
AV, FOND = 0.12, 0.02                                                               # saillie du front ; les glaces en retrait


def banque(F, s0, s1, H):
    k = (s1 - s0) / LP; X = lambda p: s0 + p * k; Z = lambda py: (HP - py) / HP * (H - 0.02)
    def pose(p0, p1, py0, py1, nom_, d=FOND, u=(0, 1)): F.mur(X(p0), X(p1), Z(py1), Z(py0), d, 'italiens013-' + nom_, u, (0, 1))
    def uni_(p0, p1, py0, py1, nom_, d): aplat(F, X(p0), X(p1), Z(py1), Z(py0), d, UNIS[nom_])
    pose(0, LP, 0, 68, 'joints', AV)
    for a, b in PILIERS: uni_(a, b, 68, HP, 'gris', AV)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, AV, 0.0, H - 0.02, GRIS, g)
    for a, b in ((22, 435), (464, 625), (652, 1072)):
        for p, g in ((a, 1), (b, -1)): F.joue(X(p), FOND, AV, 0.0, Z(100), NOIR, g)
    # arche de gauche
    pose(22, 435, 68, 243, 'haut'); pose(22, 435, 243, 320, 'rail'); pose(22, 435, 320, 542, 'bas'); uni_(22, 435, 542, HP, 'noir', FOND)
    # arche étroite : la porte
    pose(464, 625, 68, 243, 'etroit'); uni_(464, 625, 243, 318, 'fonce', FOND); pose(464, 625, 318, HP, 'porte')
    # grande arche au nom, porte au bord droit
    pose(652, 1072, 68, 243, 'haut'); uni_(652, 1072, 243, 320, 'fonce', FOND)
    pose(652, 990, 320, 542, 'bas', u=(0, 0.82)); uni_(652, 990, 542, HP, 'noir', FOND); pose(990, 1072, 320, HP, 'porte2')
    m, z = X(862), Z(281)
    F.mur(m - NOM_L / 2, m + NOM_L / 2, z - NOM_H / 2, z + NOM_H / 2, FOND + 0.03, 'italiens013-nom')


FACADES = {'mita13-banque': banque}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mita13-banque': ((0.0, 0.4, 0.0, NOIR), (0.4, 1.9, -0.02, VERRE), (1.9, 2.4, 0.0, FONCE), (2.4, 3.5, -0.02, VERRE), (3.5, None, 0.02, GRIS))}
