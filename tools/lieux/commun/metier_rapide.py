"""T1051 (docs/lieux/devantures-hd.md, « Le comptoir rapide ») : le dedans des kebabs, des burgers et des rôtisseries, sans marque ni prix.

Même contrat que `metier_boulangerie.py`. Trois styles sortent du même atlas : 'grec' (carreaux turquoise, broche, crudités), 'burger' (mur anthracite,
passe-plat, plaque et frites) et 'roti' (carreaux crème à frise verte, rôtissoire). Le comptoir est au milieu de la salle, le plan de cuisine contre le mur."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import image
from metier_restaurant import tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'rapide', 8.4, 3.0, 2.95, 0.56, (1.08, 1.0, 0.88)         # la boutique modèle
LAMPES = [(s, -0.8, 2.5, 1.0) for s in (1.1, 3.1, 5.1, 7.2)] + [(s, -1.5, 2.45, 1.1) for s in (0.9, 2.9, 4.9, 6.9)] + [(s, -2.45, 2.6, 0.9) for s in (1.0, 3.2, 5.4, 7.5)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'grec': dict(mur=(0.0, 2.76), ton='c-creme', bas='zellige', sol='carreau', face='zellige', dessus='inox'), 'burger': dict(mur=(2.76, 5.52), ton='c-anthracite', bas='metro', sol='chene', face='c-noir', dessus='chene'),
          'roti': dict(mur=(5.52, 8.28), ton='c-creme', bas='c-sapin', sol='carreau', face='c-sapin', dessus='c-marbre')}
TABLE, COMPTOIR, PLAN, BARRE = 0.74, 1.02, 0.9, 1.0                                  # dessus d'une table, du comptoir, du plan de cuisine, de la tablette de vitrine, depuis le sol de la salle
T, C, K, B = SOL + TABLE, SOL + COMPTOIR, SOL + PLAN, SOL + BARRE
D0, D1, DP = -1.95, -1.4, -2.42                                                     # le comptoir : arrière, façade ; le bord du plan de cuisine
FOND, HAUTEUR = -PROF + 0.03, HAUT - SOL
DALLE = 32                                                                          # en texels : un carreau du sol (25 cm)

MATIERES = {
    'chene': ((204, 158, 104), 'bois', 0.22, 0.55, 0.0, 4), 'inox': ((190, 194, 197), 'brosse', 0.1, 0.5, 0.5, 3), 'metro': ((236, 236, 228), 'peint', 0.03, 0.2, 0.0, 5), 'zellige': ((38, 138, 142), 'peint', 0.05, 0.2, 0.0, 6),
    'carreau': ((206, 200, 188), 'pierre', 0.08, 0.5, 0.0, 7), 'viande': ((150, 82, 46), 'croute', 0.34, 0.5, 0.0, 8), 'poulet': ((206, 124, 52), 'croute', 0.26, 0.32, 0.0, 9), 'pain': ((222, 160, 90), 'croute', 0.16, 0.6, 0.0, 10)}
COULEURS = {
    'lumiere': (255, 246, 226), 'braise': (255, 122, 40), 'c-noir': (34, 34, 36), 'c-blanc': (244, 242, 234), 'c-creme': (240, 226, 196), 'c-anthracite': (66, 68, 72), 'c-sapin': (30, 84, 66), 'c-marbre': (234, 230, 220, 0.3),
    'c-rouge': (204, 52, 38), 'c-jaune': (242, 178, 48), 'c-frite': (246, 194, 84), 'c-frite2': (224, 158, 58), 'c-salade': (112, 164, 58), 'c-salade2': (168, 200, 96), 'c-tomate': (214, 58, 40), 'c-oignon': (196, 128, 168), 'c-chou': (122, 48, 98),
    'c-concombre': (186, 210, 138), 'c-mais': (246, 204, 74), 'c-fromage': (250, 184, 52), 'c-steak': (96, 54, 34), 'c-grille': (92, 48, 28), 'c-patate': (228, 178, 92), 'c-kraft': (198, 158, 110), 'c-verre': (206, 220, 218, 0.12), 'c-turquoise': (40, 144, 146),
    'c-feuille': (62, 106, 56), 'c-feuille2': (110, 146, 78), 'c-terre': (184, 104, 72), 'c-vin': (64, 44, 32), 'c-chocolat': (84, 58, 40), 'c-bleu': (62, 108, 158), 'c-orange': (236, 124, 44), 'c-papier': (250, 246, 236), 'c-gris': (128, 132, 134)}
ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640),))


# ---------------------------------------------------------------- le mur du fond
def _carreaux(p, x0, x1, y0, y1, l, h, c, R, joint, e=0.012, decale=0.5):
    """Un pan de carreaux posés à joints croisés, chacun sa nuance."""
    p.boite(x0, x1, y0, y1, e - 0.004, joint); j = 0; y = y0
    while y < y1 - 0.01:
        x = x0 - l * decale * (j % 2)
        while x < x1 - 0.005: a, b = max(x0, x + 0.004), min(x1, x + l - 0.004); b - a > 0.01 and p.boite(a, b, y + 0.004, min(y1, y + h - 0.004), e, teinte(R, c, 0.09)); x += l
        y += h; j += 1
def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (238, 224, 196)); R = random.Random(8); p.c *= (1 + 0.04 * bruit(p.h, p.w, (30, 44), 8))[..., None]
    # 1. le grec : carreaux turquoise, frise, hotte d'inox, une étagère de bocaux et de boîtes, une rangée de louches
    _carreaux(p, 0, 2.76, 0, 1.62, 0.12, 0.12, (44, 146, 150), R, (196, 214, 208), decale=0); [p.boite(0.12 * k + 0.004, 0.12 * k + 0.116, 1.62, 1.7, 0.02, ((232, 172, 62), (206, 82, 50), (238, 230, 210))[k % 3]) for k in range(23)]
    p.boite(0.2, 1.5, 1.98, 2.56, 0.1, (184, 188, 190)); p.boite(0.16, 1.54, 1.9, 2.0, 0.14, (208, 212, 214)); p.boite(0.62, 1.08, 2.56, 2.85, 0.08, (172, 176, 178)); [p.boite(0.28 + 0.31 * k, 0.55 + 0.31 * k, 1.91, 1.94, 0.15, (255, 214, 150), 1.5) for k in range(4)]
    p.boite(0.24, 1.46, 1.44, 1.46, 0.03, (206, 210, 212))
    for k in range(7): x = 0.32 + 0.17 * k + R.uniform(-0.02, 0.02); h = R.uniform(0.26, 0.36); p.boite(x, x + 0.016, 1.46 - h, 1.45, 0.035, (214, 216, 216)); p.boule(x + 0.008, 1.46 - h, (0.045, 0.03)[k % 2], (0.04, 0.05)[k % 2], 0.04, (198, 202, 204))
    for y in (1.8, 2.2):
        p.boite(1.66, 2.68, y - 0.03, y, 0.12, (196, 150, 98)); x = 1.7
        while x < 2.56:
            l = R.uniform(0.09, 0.14); h = R.uniform(0.15, 0.27); c = R.choice(((206, 62, 44), (238, 184, 74), (120, 150, 70), (230, 214, 180), (152, 82, 46), (90, 60, 90)))
            if R.random() < 0.5: p.tour(x + l / 2, y, [(0, l * 0.44), (h * 0.8, l * 0.44), (h, l * 0.36)], 0.03, c); p.boite(x + l * 0.12, x + l * 0.88, y + h, y + h + 0.03, 0.07, (216, 216, 210))
            else: p.boite(x, x + l, y, y + h, 0.07, c); p.boite(x + 0.012, x + l - 0.012, y + h * 0.3, y + h * 0.68, 0.074, (244, 236, 214)); p.boule(x + l / 2, y + h * 0.5, l * 0.22, h * 0.12, 0.078, teinte(R, c, 0.1))
            x += l + R.uniform(0.012, 0.05)
    # 2. le burger : brique anthracite, bande de faïence blanche, passe-plat allumé sur la cuisine, étagère de boîtes et de gobelets
    a = 2.76; _carreaux(p, a, a + 2.76, 0, 1.12, 0.2, 0.1, (232, 232, 224), R, (150, 150, 146)); _carreaux(p, a, a + 2.76, 1.12, 2.85, 0.24, 0.08, (82, 82, 86), R, (56, 56, 60)); x0, x1, y0, y1 = a + 0.22, a + 1.72, 1.16, 1.98
    z, X, Y = p._zone(x0, x1, y0, y1); p.e[z] = 0; p.c[z] = lin((226, 206, 170)) * (0.75 + 0.55 * np.exp(-((X - x0 - 0.75) / 0.55) ** 2 - ((Y - 1.75) / 0.4) ** 2))[..., None]
    p.boite(x0, x1, 1.52, 1.545, 0.04, (190, 194, 196)); [p.boite(x0 + q, x0 + q + l, 1.545, 1.545 + h, 0.04, teinte(R, c, 0.06)) for q, l, h, c in ((0.08, 0.2, 0.1, (196, 200, 202)), (0.32, 0.2, 0.16, (176, 180, 184)), (0.58, 0.14, 0.2, (206, 74, 52)), (0.78, 0.2, 0.09, (226, 190, 130)), (1.02, 0.18, 0.18, (196, 200, 202)), (1.24, 0.17, 0.12, (232, 180, 80)))]
    p.boite(x0, x1, y0 - 0.02, y0 + 0.03, 0.12, (206, 210, 212)); [p.boite(x, x + 0.05, y0, y1 + 0.05, 0.035, (44, 44, 46)) for x in (x0 - 0.05, x1)]; p.boite(x0 - 0.05, x1 + 0.05, y1, y1 + 0.06, 0.04, (44, 44, 46))
    for k in range(3): q = x0 + 0.3 + 0.45 * k; p.tour(q, y1 - 0.16, [(0, 0.09), (0.05, 0.07), (0.1, 0.02), (0.16, 0.012)], 0.06, (212, 74, 46)); p.boule(q, y1 - 0.17, 0.07, 0.02, 0.08, (255, 226, 160), g=1.6)
    for q in (0.3, 0.86, 1.34): p.boule(x0 + q, y0 + 0.055, 0.075, 0.03, 0.13, (200, 120, 56)); p.boule(x0 + q, y0 + 0.085, 0.072, 0.045, 0.13, (228, 164, 88)); p.boite(x0 + q - 0.08, x0 + q + 0.08, y0 + 0.055, y0 + 0.068, 0.15, (120, 168, 66))
    for y in (1.36, 1.78, 2.2):
        p.boite(a + 1.86, a + 2.66, y - 0.03, y, 0.12, (196, 150, 98)); x = a + 1.9
        while x < a + 2.52:
            if R.random() < 0.55: l = 0.13; n = R.randint(2, 4); [p.boite(x, x + l, y + 0.058 * i, y + 0.058 * i + 0.052, 0.07, teinte(R, (206, 164, 112), 0.08)) for i in range(n)]
            else: l = 0.085; n = R.randint(3, 6); p.tour(x + l / 2, y, [(0, 0.03), (0.09, 0.04)], 0.03, (240, 236, 224)); [p.boite(x + 0.002, x + l - 0.002, y + 0.09 + 0.024 * i, y + 0.108 + 0.024 * i, 0.06, (212, 62, 44) if i % 2 == 0 else (240, 236, 224)) for i in range(n)]
            x += l + R.uniform(0.02, 0.06)
    # 3. le rôti : carreaux crème, frise verte, grande étagère de chêne (bouteilles, bocaux, paniers), torchons et tresses d'ail
    a = 5.52; _carreaux(p, a, a + 2.76, 0, 2.85, 0.15, 0.15, (240, 230, 206), R, (206, 194, 168), decale=0); p.boite(a, a + 2.76, 1.35, 1.44, 0.02, (36, 98, 76)); [p.boule(a + 0.075 + 0.15 * k, 1.395, 0.03, 0.03, 0.022, (236, 196, 104), p=0.2) for k in range(18)]
    p.boite(a + 0.24, a + 1.96, 1.56, 2.62, 0.02, (120, 82, 50))
    for y in (1.56, 1.92, 2.28):
        p.boite(a + 0.2, a + 2.0, y - 0.035, y, 0.13, (188, 138, 86)); x = a + 0.28
        while x < a + 1.84:
            g = R.random()
            if g < 0.5:
                for _ in range(R.randint(2, 4)):
                    if x > a + 1.88: break
                    c = R.choice(((56, 84, 52), (196, 158, 60), (110, 40, 38), (206, 198, 160))); r = 0.034; p.tour(x + r, y, [(0, r), (0.16, r), (0.2, r * 0.45), (0.28, r * 0.4)], 0.04, c); p.boite(x + 0.006, x + 2 * r - 0.006, y + 0.05, y + 0.12, 0.08, (244, 236, 214)); x += 2 * r + 0.008
            elif g < 0.8: l = 0.13; p.tour(x + l / 2, y, [(0, 0.055), (0.13, 0.06), (0.15, 0.045)], 0.04, R.choice(((206, 96, 52), (228, 188, 104), (132, 152, 76)))); p.boite(x + 0.015, x + l - 0.015, y + 0.15, y + 0.18, 0.08, (188, 138, 86)); x += l
            else: l = 0.26; p.boite(x, x + l, y, y + 0.13, 0.08, (176, 126, 72)); [p.boule(x + 0.04 + 0.036 * i, y + 0.14 + R.uniform(-0.01, 0.015), 0.03, 0.03, 0.09, teinte(R, (222, 176, 104), 0.12)) for i in range(6)]; x += l
            x += R.uniform(0.02, 0.07)
    [p.boite(a + x, a + x + 0.05, 1.5, 2.66, 0.13, (188, 138, 86)) for x in (0.2, 1.95)]; p.boite(a + 0.2, a + 2.0, 2.62, 2.67, 0.14, (188, 138, 86)); p.boite(a + 2.1, a + 2.7, 2.2, 2.22, 0.03, (60, 60, 62))
    for x, n in ((2.2, 7), (2.42, 9), (2.62, 6)): [p.boule(a + x + 0.028 * (-1) ** i + R.uniform(-0.008, 0.008), 2.14 - 0.062 * i, 0.04, 0.036, 0.05 + 0.004 * i, teinte(R, (238, 226, 204) if x != 2.42 else (196, 96, 58), 0.07)) for i in range(n)]
    def lampe(X, Y): return 0.74 + 0.5 * np.exp(-((Y - 1.75) / 0.75) ** 2) * (0.84 + 0.16 * np.cos((X - 0.69) * 2 * math.pi / 1.38)) + 0.2 * np.exp(-((X - 3.7) / 0.7) ** 2 - ((Y - 1.6) / 0.5) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : quatre panneaux de menu allumés, trois affiches ; des plats et des traits, aucun prix
def _burger(d, x, y, r):
    B = lambda a, b, c, e, col, q=0.03: d.rounded_rectangle([x + a * r, y + b * r, x + c * r, y + e * r], radius=int(q * r * 3) + 1, fill=col)
    B(-0.92, 0.42, 0.92, 0.78, (206, 132, 62), 0.08); B(-1.0, 0.2, 1.0, 0.46, (92, 50, 32), 0.05); d.polygon([(x - 0.95 * r, y + 0.18 * r), (x + 0.95 * r, y + 0.18 * r), (x + 0.5 * r, y + 0.42 * r), (x + 0.1 * r, y + 0.2 * r), (x - 0.4 * r, y + 0.36 * r)], fill=(250, 186, 56)); B(-0.92, 0.04, 0.92, 0.2, (214, 58, 40), 0.03)
    [d.ellipse([x + (-1.06 + 0.265 * k) * r, y - 0.1 * r, x + (-0.76 + 0.265 * k) * r, y + 0.13 * r], fill=(118, 172, 62) if k % 2 else (142, 190, 80)) for k in range(8)]; d.pieslice([x - 0.96 * r, y - 0.9 * r, x + 0.96 * r, y + 0.86 * r], 180, 360, fill=(222, 148, 72)); d.arc([x - 0.78 * r, y - 0.74 * r, x + 0.78 * r, y + 0.7 * r], 205, 275, fill=(244, 188, 116), width=max(2, int(r * 0.1)))
    [d.ellipse([x + a * r - r * 0.045, y - b * r - r * 0.03, x + a * r + r * 0.045, y - b * r + r * 0.03], fill=(252, 232, 190)) for a, b in ((-0.45, 0.42), (-0.15, 0.6), (0.2, 0.5), (0.5, 0.36), (0.05, 0.3), (-0.62, 0.18))]
def _frites(d, x, y, r):
    R = random.Random(4); [d.polygon([(x + (a - 0.07) * r, y), (x + (a + 0.07) * r, y), (x + (a * 1.25 + 0.07) * r, y - h * r), (x + (a * 1.25 - 0.07) * r, y - h * r)], fill=(248, 202, 92) if k % 2 else (232, 172, 66)) for k, (a, h) in enumerate((-0.5 + 0.1 * i, R.uniform(0.55, 0.95)) for i in range(11))]; d.polygon([(x - 0.62 * r, y - 0.25 * r), (x + 0.62 * r, y - 0.25 * r), (x + 0.46 * r, y + 0.8 * r), (x - 0.46 * r, y + 0.8 * r)], fill=(208, 52, 40)); d.ellipse([x - 0.24 * r, y + 0.05 * r, x + 0.24 * r, y + 0.5 * r], fill=(250, 232, 196))
def _verre(d, x, y, r, c=(204, 60, 44)): d.line([(x + 0.05 * r, y - 0.5 * r), (x + 0.3 * r, y - 1.15 * r)], fill=(248, 240, 224), width=max(2, int(r * 0.1))); d.polygon([(x - 0.46 * r, y - 0.5 * r), (x + 0.46 * r, y - 0.5 * r), (x + 0.34 * r, y + 0.8 * r), (x - 0.34 * r, y + 0.8 * r)], fill=c); d.rectangle([x - 0.52 * r, y - 0.62 * r, x + 0.52 * r, y - 0.48 * r], fill=(248, 240, 224)); d.rectangle([x - 0.42 * r, y - 0.05 * r, x + 0.42 * r, y + 0.3 * r], fill=(248, 240, 224))
def _plat(d, x, y, r): d.ellipse([x - 1.25 * r, y + 0.12 * r, x + 1.25 * r, y + 0.88 * r], fill=(250, 246, 236)); d.ellipse([x - 1.0 * r, y + 0.2 * r, x + 1.0 * r, y + 0.76 * r], fill=(226, 220, 206))
def _poulet(d, x, y, r):
    _plat(d, x, y, r); [d.ellipse([x + a * r - 0.17 * r, y + b * r - 0.12 * r, x + a * r + 0.17 * r, y + b * r + 0.12 * r], fill=c) for a, b, c in ((-0.86, 0.42, (236, 186, 92)), (0.86, 0.44, (236, 186, 92)), (-0.6, 0.6, (222, 166, 72)), (0.58, 0.62, (222, 166, 72)), (-1.0, 0.3, (112, 164, 58)))]
    d.ellipse([x - 0.78 * r, y - 0.62 * r, x + 0.66 * r, y + 0.56 * r], fill=(198, 112, 44)); d.ellipse([x - 0.6 * r, y - 0.56 * r, x + 0.3 * r, y + 0.12 * r], fill=(226, 146, 68)); d.ellipse([x + 0.02 * r, y - 0.2 * r, x + 0.82 * r, y + 0.48 * r], fill=(180, 94, 36)); d.line([(x + 0.7 * r, y - 0.02 * r), (x + 1.06 * r, y - 0.36 * r)], fill=(238, 214, 176), width=max(3, int(r * 0.12))); d.ellipse([x + 0.98 * r, y - 0.5 * r, x + 1.16 * r, y - 0.32 * r], fill=(246, 230, 200)); d.arc([x - 0.5 * r, y - 0.48 * r, x + 0.2 * r, y + 0.1 * r], 190, 290, fill=(248, 192, 116), width=max(2, int(r * 0.07)))
def _galette(d, x, y, r):
    """Un pain rond garni : viande, salade, tomate."""
    d.pieslice([x - r, y - 0.86 * r, x + r, y + 1.0 * r], 0, 180, fill=(216, 156, 86)); R = random.Random(3)
    for k in range(9): a = -0.82 + 0.2 * k; c = ((150, 82, 46), (120, 172, 64), (214, 58, 40), (170, 98, 54))[k % 4]; d.ellipse([x + a * r - 0.17 * r, y - R.uniform(0.2, 0.4) * r, x + a * r + 0.19 * r, y + 0.16 * r], fill=c)
    d.pieslice([x - r, y - 0.8 * r, x + r, y + 0.96 * r], 8, 172, fill=(232, 178, 108)); [d.ellipse([x + a * r - 0.09 * r, y + b * r - 0.05 * r, x + a * r + 0.09 * r, y + b * r + 0.05 * r], fill=(200, 134, 68)) for a, b in ((-0.4, 0.42), (0.1, 0.6), (0.45, 0.36), (-0.1, 0.28))]
def _brochette(d, x, y, r): _plat(d, x, y, r); [(d.line([(x - 0.95 * r, y + (0.4 - 0.34 * i) * r), (x + 0.95 * r, y + (0.2 - 0.34 * i) * r)], fill=(214, 190, 150), width=max(2, int(r * 0.05))), [d.rounded_rectangle([x + (-0.7 + 0.28 * k) * r, y + (0.22 - 0.034 * k - 0.34 * i) * r, x + (-0.46 + 0.28 * k) * r, y + (0.5 - 0.034 * k - 0.34 * i) * r], radius=max(2, int(r * 0.07)), fill=((150, 80, 44), (206, 60, 44), (166, 92, 50), (124, 168, 70))[k % 4]) for k in range(5)]) for i in range(2)]
def _menu(fond, tete, titre, plats):
    """Un panneau : son titre, trois plats dans des cartouches, sous chacun deux traits en guise de texte."""
    def f(d, w, h):
        d.rectangle([0, 0, w, h], fill=fond); d.rectangle([0, 0, w, h * 0.21], fill=tete); mot(d, w / 2, h * 0.165, h * 0.125, titre, (252, 244, 224), 0.2)
        for k, q in enumerate(plats): x = w * (1 / 6 + k / 3); d.rounded_rectangle([x - w * 0.148, h * 0.27, x + w * 0.148, h * 0.95], radius=int(h * 0.05), fill=(250, 240, 214)); q(d, x, h * 0.55, h * 0.19); [d.rounded_rectangle([x - w * l, h * y, x + w * l, h * (y + 0.035)], radius=3, fill=c) for l, y, c in ((0.1, 0.8, (84, 58, 44)), (0.066, 0.87, tete))]
    return f
MENUS = {'grec': _menu((26, 92, 96), (196, 66, 42), 'GRILLADES', (_galette, _brochette, _frites)), 'burger': _menu((40, 40, 44), (206, 60, 42), 'BURGERS', (_burger, _frites, _burger)), 'roti': _menu((30, 84, 66), (178, 104, 40), 'ROTISSERIE', (_poulet, _plat_legumes := (lambda d, x, y, r: (_plat(d, x, y, r), [d.ellipse([x + a * r - 0.2 * r, y + b * r - 0.15 * r, x + a * r + 0.2 * r, y + b * r + 0.15 * r], fill=c) for a, b, c in ((-0.6, 0.4, (236, 186, 92)), (-0.2, 0.5, (222, 166, 72)), (0.25, 0.46, (236, 186, 92)), (0.62, 0.38, (214, 158, 66)), (-0.38, 0.14, (228, 176, 82)), (0.05, 0.2, (236, 190, 100)), (0.42, 0.12, (112, 164, 58)))])), _poulet)),
         'boissons': _menu((206, 146, 48), (88, 56, 40), 'BOISSONS', (lambda d, x, y, r: _verre(d, x, y, r), lambda d, x, y, r: _verre(d, x, y, r, (58, 124, 150)), lambda d, x, y, r: _verre(d, x, y, r, (92, 146, 70))))}
def _affiche(fond, disque, plat, bas, titre):
    def f(d, w, h): d.rectangle([0, 0, w, h], fill=fond); d.ellipse([w * 0.06, h * 0.1, w * 0.94, h * 0.1 + w * 0.88], fill=disque); plat(d, w * 0.5, h * 0.43, w * 0.36); d.rectangle([0, h * 0.8, w, h], fill=bas); mot(d, w / 2, h * 0.935, h * 0.08, titre, (252, 244, 224), 0.12)
    return f
AFFICHES = {'grec': _affiche((238, 180, 78), (252, 228, 170), _galette, (30, 112, 116), 'MIDI'), 'burger': _affiche((206, 60, 42), (246, 188, 70), _burger, (40, 40, 44), 'MAISON'), 'roti': _affiche((40, 104, 80), (246, 214, 140), _poulet, (160, 72, 36), 'DORÉ')}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(12)
    for n, m in (('c-verre', 0.3),): x, l, y, long, _ = Q.mat[n]; Q.mat[n] = (x, l, y, long, True); Q.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)
    CA._colonnes(Q, 'carreau', [z for k in range(16) for c in [teinte(R, (255, 255, 255) if k % 2 else (150, 142, 132), 0.03)] for z in ((DALLE * k, DALLE * (k + 1), c), (DALLE * k, DALLE * k + 1, (150, 146, 138)))])
    for n, l, j in (('metro', 25, (170, 170, 166)), ('zellige', 15, (168, 206, 204))): CA._colonnes(Q, n, [z for k in range(512 // l) for c in [teinte(R, (244, 244, 244), 0.07)] for z in ((l * k, l * (k + 1), c), (l * k, l * k + 1, j if n == 'metro' else (120, 130, 130)))])
    CA._colonnes(Q, 'viande', [(8 * k, 8 * k + R.randint(4, 8), teinte(R, R.choice(((255, 236, 214), (178, 160, 150), (238, 206, 180), (140, 122, 112))), 0.05)) for k in range(63)]); _mur(Q)
    for n, f in MENUS.items(): Q.tuile('menu-' + n, feuille(188, 70, (240, 230, 206), f) * 1.6, 0.5)
    for n, f in AFFICHES.items(): Q.tuile('affiche-' + n, feuille(60, 78, (240, 230, 206), f) * 1.15, 0.7)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def oeuf(A, c, r, m, n=8, h=4, R=None, a=0.0, dos=False):
    """Un volume rond un peu bosselé, de rayons `r` ; tourné de `a` ; sans sa moitié du fond, sauf `dos`."""
    ca, sa = math.cos(a), math.sin(a); e = lambda: R.uniform(0.93, 1.06) if R else 1.0; G = [[e() for _ in range(n + 1)] for _ in range(h + 1)]
    def pt(i, j): t = 2 * math.pi * j / n if dos else -0.35 + (math.pi + 0.7) * j / n; f = math.pi * i / h; q = G[i][j % n if dos else j] if 0 < i < h else 1.0; x, y, z = q * r[0] * math.sin(f) * math.cos(t), q * r[1] * math.sin(f) * math.sin(t), -r[2] * math.cos(f) * q; return x, y, z
    def nr(p): v = (p[0] / r[0] ** 2, p[1] / r[1] ** 2, p[2] / r[2] ** 2); return v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca, v[2]
    pos = lambda p: (c[0] + p[0] * ca - p[1] * sa, c[1] + p[0] * sa + p[1] * ca, c[2] + p[2])
    for i in range(h):
        for j in range(n):
            P = [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)]; P = P[1:] if i == 0 else P[:3] if i == h - 1 else P; P = P if i else [pt(0, j), pt(1, j + 1), pt(1, j)]; N = [nr(q) for q in P]; A.face([pos(q) for q in P], m, tuple(np.mean(N, 0)), normales=N, **(dict(u=[0.11 * j, 0.11 * (j + 1), 0.11 * (j + 1), 0.11 * j][:len(P)]) if A.mat[m][3] else {}))
def poulet(A, s, d, z, R, g=1, dos=False):
    """Un poulet rôti de 24 cm : le coffre, deux pilons ramenés, une aile ; les os clairs dépassent."""
    a = R.uniform(-0.12, 0.12); oeuf(A, (s, d, z), (0.115, 0.082, 0.078), 'poulet', 8, 4, R, a, dos)
    for y in (0.05, -0.03) if dos else (0.05,): p, q = (s + g * 0.03, d + y + 0.012, z + 0.02), (s + g * 0.125, d + y * 1.15 + 0.012, z + 0.03); A.fuseau(p, q, 0.042, 'poulet', 6, 3, 0.9, 0.35); A.fuseau((q[0] - g * 0.012, q[1], q[2]), (q[0] + g * 0.028, q[1], q[2] + 0.008), 0.01, 'c-creme', 3, 2, 1, 0.9)
    A.fuseau((s - g * 0.075, d + 0.062, z + 0.012), (s + g * 0.01, d + 0.08, z - 0.022), 0.024, 'viande', 5, 2, 0.7, 0.4)
def _disque(A, s, d, z, r, e, h, m, R=None, n=10):
    """Une rondelle un peu irrégulière : tranche et dessus."""
    P = [(s + r * k * math.cos(t), d + r * k * math.sin(t)) for t in (2 * math.pi * i / n for i in range(n)) for k in [R.uniform(0.93, 1.07) if R else 1.0]]
    for p, q in zip(P, P[1:] + P[:1]): A.face([(*p, z), (*q, z), (*q, z + h), (*p, z + h)], m, (p[0] + q[0] - 2 * s, p[1] + q[1] - 2 * d, 0)); A.face([(s, d, z + h), (*p, z + h), (*q, z + h)], m, (0, 0, 1), u=[0.0, r, 1.3 * r] if A.mat[m][3] else None)
def burger(A, s, d, z, R, t=1.0):
    r = 0.062 * t; A.tour(s, d, z, [(r * 0.9, 0), (r, 0.01 * t), (r * 0.98, 0.022 * t)], 'pain', 10); A.tour(s, d, z + 0.022 * t, [(r * 1.06, 0), (r * 1.04, 0.017 * t), (r * 0.8, 0.018 * t)], 'c-steak', 10); q = z + 0.039 * t; a = R.uniform(0, 1.5)
    for k in range(4): x = a + k * math.pi / 2; e = lambda y, g: (s + r * g * math.cos(y), d + r * g * math.sin(y)); A.face([(s, d, q + 0.004), (*e(x - 0.7, 1.0), q + 0.004), (*e(x, 1.28), q - 0.012 * t), (*e(x + 0.7, 1.0), q + 0.004)], 'c-fromage', (math.cos(x) * 0.5, math.sin(x) * 0.5, 1))
    A.tour(s + 0.003, d, q + 0.004, [(r * 0.98, 0), (r * 0.98, 0.009 * t)], 'c-tomate', 10); n = 12; q += 0.012 * t; P = [(1.0 if i % 2 else 1.2 * R.uniform(0.95, 1.08), 2 * math.pi * i / n, (0.009 if i % 2 else -0.004) * t) for i in range(n)]
    for (f, x, h), (g, y, i) in zip(P, P[1:] + P[:1]): A.face([(s, d, q + 0.01 * t), (s + r * f * math.cos(x), d + r * f * math.sin(x), q + h), (s + r * g * math.cos(y), d + r * g * math.sin(y), q + i)], 'c-salade' if R.random() < 0.6 else 'c-salade2', (math.cos(x) * 0.6, math.sin(x) * 0.6, 1))
    A.tour(s, d, q + 0.008 * t, [(r * 0.96, 0), (r * 1.03, 0.014 * t), (r * 0.93, 0.034 * t), (r * 0.6, 0.052 * t), (0, 0.058 * t)], 'pain', 10); [_grain(A, s + r * u * math.cos(v), d + r * u * math.sin(v), q + (0.008 + 0.0585 - 0.03 * u * u) * t) for u, v in ((0.2, 0.6), (0.5, 1.4), (0.45, 2.6), (0.3, 4.1), (0.62, 0.4), (0.68, 2.0), (0.6, 5.4))]
def _grain(A, s, d, z): A.face([(s - 0.0045, d, z), (s, d - 0.003, z), (s + 0.0045, d, z), (s, d + 0.003, z)], 'c-creme', (0, 0, 1))
def frites(A, s, d, z, R, n=14, m='c-rouge', t=1.0):
    """Un cornet de carton et ses frites dressées."""
    B, H = [(-0.034, 0.02), (0.034, 0.02), (0.034, -0.02), (-0.034, -0.02)], [(-0.055, 0.03), (0.055, 0.03), (0.055, -0.03), (-0.055, -0.03)]
    for i, v in enumerate(((0, 1, 0), (1, 0, 0), (0, -1, 0), (-1, 0, 0))): j = (i + 1) % 4; h = lambda k: 0.085 if k < 2 else 0.115; A.face([(s + B[i][0] * t, d + B[i][1] * t, z), (s + B[j][0] * t, d + B[j][1] * t, z), (s + H[j][0] * t, d + H[j][1] * t, z + h(j) * t), (s + H[i][0] * t, d + H[i][1] * t, z + h(i) * t)], m, v)
    for k in range(n): x = (-0.046 + 0.092 * k / (n - 1)) * t; y = R.uniform(-0.02, 0.02) * t; h = R.uniform(0.12, 0.165) * t; a = x * 0.35 + R.uniform(-0.012, 0.012); _baton(A, (s + x * 0.9, d + y, z + 0.055 * t), (s + x + a, d + y + R.uniform(-0.01, 0.014), z + h), 0.0052 * t, 'c-frite' if R.random() < 0.65 else 'c-frite2')
def _baton(A, p, q, r, m):
    """Une frite dressée : trois pans et un bout."""
    A.face([(p[0] - r, p[1] + r, p[2]), (p[0] + r, p[1] + r, p[2]), (q[0] + r, q[1] + r, q[2]), (q[0] - r, q[1] + r, q[2])], m, (0, 1, 0)); [A.face([(p[0] + g * r, p[1] + r, p[2]), (p[0] + g * r, p[1] - r, p[2]), (q[0] + g * r, q[1] - r, q[2]), (q[0] + g * r, q[1] + r, q[2])], m, (g, 0, 0)) for g in (-1, 1)]; A.face([(q[0] - r, q[1] + r, q[2]), (q[0] + r, q[1] + r, q[2]), (q[0] + r, q[1] - r, q[2]), (q[0] - r, q[1] - r, q[2])], m, (0, 0.2, 1))
def verre(A, s, d, z, m, t=1.0): A.tour(s, d, z, [(0.03 * t, 0), (0.0365 * t, 0.055 * t)], m, 8); A.tour(s, d, z + 0.055 * t, [(0.0365 * t, 0), (0.038 * t, 0.03 * t)], 'c-papier', 8); A.tour(s, d, z + 0.085 * t, [(0.038 * t, 0), (0.044 * t, 0.045 * t)], m, 8); A.tour(s, d, z + 0.13 * t, [(0.047 * t, 0), (0.045 * t, 0.012 * t), (0, 0.016 * t)], 'c-papier', 8); A.fuseau((s, d, z + 0.14 * t), (s + 0.02 * t, d - 0.01, z + 0.21 * t), 0.004, 'c-rouge', 3, 2, 1, 0.98)


def broche(A):
    """La broche verticale, 1 m : bac d'inox, dos chauffant rougeoyant, cône de viande en tranches irrégulières, sa couronne de tomate et d'oignon."""
    R = random.Random(5); A.bloc(-0.25, 0.25, -0.24, 0.22, 0, 0.05, 'inox', 'fgdh'); [A.bloc(*q, 0.05, 0.075, 'inox', 'fagdh') for q in ((-0.25, 0.25, 0.2, 0.22), (-0.25, -0.23, -0.24, 0.2), (0.23, 0.25, -0.24, 0.2))]
    A.bloc(-0.19, 0.19, -0.29, -0.23, 0.05, 0.98, 'inox', 'fagdh')
    for k in range(4): z = 0.14 + 0.2 * k; A.pan(-0.15, 0.15, z, z + 0.17, -0.226, 'braise', k=2.3); [A.pan(-0.15, 0.15, z + 0.035 + 0.05 * i, z + 0.041 + 0.05 * i, -0.2225, 'c-grille', k=0.9) for i in range(3)]
    for g in (-1, 1): A.face([(g * 0.19, -0.23, 0.08), (g * 0.25, -0.1, 0.08), (g * 0.25, -0.1, 0.94), (g * 0.19, -0.23, 0.94)], 'inox', (-g, 0.45, 0)); A.face([(g * 0.192, -0.235, 0.08), (g * 0.252, -0.1, 0.08), (g * 0.252, -0.1, 0.94), (g * 0.192, -0.235, 0.94)], 'inox', (g, -0.45, 0))
    n, H = 13, 10; r = lambda t: 0.075 + 0.095 * t ** 0.85 - 0.05 * max(0, t - 0.82) / 0.18; G = []
    for i in range(H): b = [R.uniform(0.93, 1.05) for _ in range(n)]; t0, t1 = i / H, (i + 1) / H; z0, z1 = 0.13 + 0.7 * t0, 0.13 + 0.7 * t1; G += [([r(t0) * q * 0.93 for q in b], z0), ([r(t1) * q * 1.03 for q in b], z1 - 0.012)]
    for (a, z0), (b, z1) in zip(G, G[1:]):
        o = R.uniform(0, 2)
        for j in range(n): t, u = 2 * math.pi * j / n, 2 * math.pi * (j + 1) / n; i = (j + 1) % n; e = 0.45 if z1 - z0 > 0.02 else -0.6; A.face([(a[j] * math.cos(t), a[j] * math.sin(t) - 0.02, z0), (a[i] * math.cos(u), a[i] * math.sin(u) - 0.02, z0), (b[i] * math.cos(u), b[i] * math.sin(u) - 0.02, z1), (b[j] * math.cos(t), b[j] * math.sin(t) - 0.02, z1)], 'c-grille' if e < 0 and R.random() < 0.6 else 'viande', (math.cos((t + u) / 2), math.sin((t + u) / 2), 0.1), normales=[(math.cos(t), math.sin(t), 0.1), (math.cos(u), math.sin(u), 0.1), (math.cos(u), math.sin(u), 0.1), (math.cos(t), math.sin(t), 0.1)], u=[o + 0.07 * j, o + 0.07 * (j + 1), o + 0.07 * (j + 1), o + 0.07 * j])
    b, z = G[-1]; [A.face([(0, -0.02, z + 0.02), (b[j] * math.cos(t), b[j] * math.sin(t) - 0.02, z), (b[(j + 1) % n] * math.cos(u), b[(j + 1) % n] * math.sin(u) - 0.02, z)], 'viande', (0, 0, 1), u=[0.1, 0.07 * j, 0.07 * j + 0.07]) for j in range(n) for t, u in ((2 * math.pi * j / n, 2 * math.pi * (j + 1) / n),)]
    oeuf(A, (0, -0.02, z + 0.05), (0.052, 0.052, 0.042), 'c-tomate', 9, 4, None, 0, True); oeuf(A, (0, -0.02, z + 0.112), (0.036, 0.036, 0.03), 'c-jaune', 8, 3, None, 0, True); A.tour(0, -0.02, 0.05, [(0.011, 0), (0.011, 0.09)], 'inox', 6); A.tour(0, -0.02, 0.075, [(0.1, 0), (0.1, 0.012), (0, 0.014)], 'inox', 12); A.tour(0, -0.02, z + 0.13, [(0.007, 0), (0.007, 0.06), (0, 0.062)], 'inox', 5)
def crudites(A):
    """La vitrine à crudités du comptoir, 1,1 m : six bacs d'inox pleins, une vitre bombée devant."""
    R = random.Random(7); w, p = 0.55, 0.2; A.bloc(-w, w, -p, p, 0, 0.1, 'inox', 'fgdha'); L_ = (('c-salade', 'c-salade2'), ('c-tomate', 'c-tomate'), ('c-oignon', 'c-blanc'), ('c-chou', 'c-oignon'), ('c-concombre', 'c-salade2'), ('c-mais', 'c-frite'))
    for k, (m, q) in enumerate(L_):
        x = -w + 0.095 + 0.182 * k; [A.bloc(*r, 0.1, 0.122, 'inox', f) for *r, f in ((x - 0.084, x + 0.084, 0.15, 0.158, 'fh'), (x - 0.084, x + 0.084, -0.17, -0.162, 'fh'), (x - 0.084, x - 0.076, -0.162, 0.15, 'gdh'), (x + 0.076, x + 0.084, -0.162, 0.15, 'gdh'))]; N = 5; Z = [[0.108 + 0.05 * (1 - abs(i - 2) / 2.6) * (1 - abs(j - 2) / 2.8) + R.uniform(-0.006, 0.01) for j in range(N)] for i in range(N)]; P = lambda i, j: (x - 0.075 + 0.0375 * i, -0.16 + 0.0775 * j, Z[i][j])
        for i in range(N - 1):
            for j in range(N - 1): a, b, c, d = P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1); v = np.cross(np.subtract(b, a), np.subtract(d, a)); A.face([a, b, c, d], q if R.random() < 0.3 else m, tuple(v))
        for _ in range(9):
            a = R.uniform(0, 6.3); y0, y1 = R.uniform(-0.055, 0.055), R.uniform(-0.12, 0.13); h = 0.125 + 0.045 * (1 - abs(y0) / 0.09) * (1 - abs(y1) / 0.2); l = 0.03 if m in ('c-salade', 'c-chou', 'c-oignon') else 0.02 if m != 'c-mais' else 0.009; b = 0.007 if l == 0.03 else l * 0.8; c, s = math.cos(a), math.sin(a)
            A.face([(x + y0 + u * c - v * s, y1 + u * s + v * c, h + e) for u, v, e in ((-l, -b, 0), (l, -b, R.uniform(0, 0.012)), (l, b, R.uniform(0.004, 0.014)), (-l, b, 0.006))], R.choice((m, m, q)), (0, 0.3, 1))
    for x in (-w + 0.008, w - 0.008): tube(A, [(x, p - 0.01, 0.1), (x, p - 0.03, 0.26), (x, p - 0.13, 0.33), (x, -0.06, 0.34)], 0.007, 'inox', 4)
    for y, z in ((p - 0.01, 0.105), (p - 0.13, 0.33), (-0.06, 0.34)): tube(A, [(-w, y, z), (w, y, z)], 0.006, 'inox', 4)
def sauces(A):
    """Trois flacons souples : rouge, crème, moutarde ; un pot de serviettes."""
    for x, m, h in ((-0.09, 'c-rouge', 0.17), (-0.02, 'c-creme', 0.16), (0.05, 'c-jaune', 0.17)): A.tour(x, 0.01 * (x < -0.03), 0, [(0.028, 0), (0.03, 0.02), (0.029, h * 0.72), (0.02, h * 0.8)], m, 7); A.tour(x, 0.01 * (x < -0.03), h * 0.8, [(0.02, 0), (0.007, 0.03), (0.003, 0.06)], m, 5)
    A.bloc(0.1, 0.19, -0.045, 0.045, 0, 0.09, 'inox', 'fagd'); [A.bloc(0.107 + 0.013 * k, 0.117 + 0.013 * k, -0.04, 0.04, 0.03, 0.125 + 0.012 * (k % 2), 'c-papier', 'fgh') for k in range(5)]
def plateau_burger(A):
    """Un plateau : le burger dans son papier, un cornet de frites, un gobelet."""
    R = random.Random(2); A.bloc(-0.2, 0.2, -0.14, 0.14, 0, 0.012, 'c-noir', 'fagdh'); A.face([(-0.185, -0.12, 0.0135), (0.18, -0.128, 0.0135), (0.185, 0.122, 0.0135), (-0.18, 0.128, 0.0135)], 'c-kraft', (0, 0, 1)); burger(A, -0.09, 0.03, 0.014, R, 1.12); frites(A, 0.06, 0.03, 0.014, R); verre(A, 0.145, -0.06, 0.014, 'c-rouge', 0.95)
def plateau_grec(A):
    """Un plateau : le pain rond garni dans son papier, des frites en barquette."""
    R = random.Random(8); A.bloc(-0.2, 0.2, -0.14, 0.14, 0, 0.012, 'c-turquoise', 'fagdh'); s, z = -0.085, 0.014; n = 9
    for k in range(n): t, u = (math.pi * (0.06 + 0.88 * q / n) for q in (k, k + 1)); f = lambda q, y, r=0.088: (s + r * math.cos(q), 0.03 + y, z + 0.004 + r * (math.sin(q)) * 0.0 + r * (1 - math.sin(q)) * 1.0); [A.face([(s, 0.03 + g * 0.038, z + 0.092), f(t, g * 0.03), f(u, g * 0.03)], 'pain', (0, g, 0.3), u=[0.05, 0.03 * k, 0.03 * k + 0.03]) for g in (-1, 1)]; A.face([f(t, -0.03), f(u, -0.03), f(u, 0.03), f(t, 0.03)], 'pain', (math.cos((t + u) / 2), 0, -1), u=[0.03 * k, 0.03 * k + 0.03, 0.03 * k + 0.03, 0.03 * k])
    for k in range(11): x = -0.075 + 0.015 * k; oeuf(A, (s + x, 0.03 + R.uniform(-0.016, 0.016), z + 0.09 + R.uniform(0, 0.012)), (0.018, 0.02, 0.014), ('viande', 'c-salade', 'c-tomate', 'viande', 'c-oignon')[k % 5], 5, 3, R, R.uniform(0, 3), True)
    A.face([(s - 0.085, 0.066, z), (s + 0.085, 0.066, z), (s + 0.095, 0.075, z + 0.052), (s - 0.095, 0.075, z + 0.045)], 'c-papier', (0, 1, 0)); frites(A, 0.09, 0.02, 0.014, R, 13, 'c-jaune')
def bac_frites(A):
    """Le bac à frites sous sa lampe chaude, 56 cm, et trois cornets prêts."""
    R = random.Random(11); w = 0.28; A.bloc(-w, w, -0.2, 0.2, 0, 0.07, 'inox', 'fgdha'); [A.bloc(*q, 0.07, 0.1, 'inox', 'fagdh') for q in ((-w, w, 0.19, 0.2), (-w, w, -0.2, -0.19), (-w, -w + 0.01, -0.19, 0.19), (w - 0.01, w, -0.19, 0.19))]; N, M = 7, 5; Z = [[0.075 + 0.085 * math.sin(math.pi * (i + 0.4) / N) * math.sin(math.pi * (j + 0.5) / M) for j in range(M)] for i in range(N)]; P = lambda i, j: (-w + 0.012 + (2 * w - 0.024) * i / (N - 1), -0.188 + 0.376 * j / (M - 1), Z[i][j])
    for i in range(N - 1):
        for j in range(M - 1): a, b, c, d = P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1); A.face([a, b, c, d], 'c-frite2', tuple(np.cross(np.subtract(b, a), np.subtract(d, a))))
    for k in range(52):
        x, y = R.uniform(-w + 0.05, w - 0.05), R.uniform(-0.15, 0.16); z = 0.085 + 0.085 * math.sin(math.pi * (x + w) / (2 * w)) * math.sin(math.pi * (y + 0.2) / 0.4) + R.uniform(-0.004, 0.014); a = R.uniform(0, math.pi); l, r = R.uniform(0.024, 0.04), 0.0058; c, s = math.cos(a), math.sin(a); e = R.uniform(-0.012, 0.012); F = lambda u, v, h: (x + u * c - v * s, y + u * s + v * c, z + h + e * u / l); m = 'c-frite' if k % 3 else 'c-frite2'
        A.face([F(-l, -r, r), F(l, -r, r), F(l, r, r), F(-l, r, r)], m, (0, 0, 1)); g = 1 if c > 0 else -1; A.face([F(-l, g * r, -r), F(l, g * r, -r), F(l, g * r, r), F(-l, g * r, r)], m, (-s * g, c * g, 0))
    tube(A, [(-w + 0.03, -0.19, 0.07), (-w + 0.03, -0.19, 0.5), (0, -0.02, 0.56)], 0.011, 'inox', 5); A.tour(0, 0, 0.44, [(0.1, 0), (0.085, 0.05), (0.03, 0.1), (0.012, 0.13)], 'c-rouge', 12); A.tour(0, 0, 0.445, [(0, 0.04), (0.095, 0.0)], 'lumiere', 10, k=2.6)
def plaque(A):
    """La plaque de cuisson, 80 cm : inox, sept steaks à des degrés de cuisson, fromage qui fond, une spatule."""
    R = random.Random(4); w = 0.4; A.bloc(-w, w, -0.24, 0.24, 0, 0.16, 'inox', 'fgda'); A.plat(-w, w, -0.24, 0.24, 0.16, 'c-noir'); [A.bloc(*q, 0.16, 0.23, 'inox', 'fagdh') for q in ((-w, w, -0.24, -0.225), (-w, -w + 0.012, -0.225, 0.2), (w - 0.012, w, -0.225, 0.2))]; [A.fuseau((x, 0.24, 0.07), (x, 0.27, 0.07), 0.022, 'c-noir', 7, 2, 1, 0.98) for x in (-0.25, -0.08, 0.09, 0.26)]
    for k in range(7):
        x, y = -0.28 + 0.165 * (k % 4) + 0.08 * (k // 4) + R.uniform(-0.012, 0.012), -0.1 + 0.2 * (k // 4) + R.uniform(-0.015, 0.015); _disque(A, x, y, 0.161, 0.062, 0, 0.018, ('c-steak', 'viande', 'c-grille')[k % 3], R, 9)
        if k % 2 == 0: a = R.uniform(0, 1.5); A.face([(x + 0.066 * math.cos(a + i * math.pi / 2), y + 0.066 * math.sin(a + i * math.pi / 2), 0.181) for i in range(4)], 'c-fromage', (0, 0, 1))
    A.face([(0.24, 0.04, 0.166), (0.33, 0.07, 0.166), (0.3, 0.15, 0.17), (0.21, 0.12, 0.17)], 'inox', (0, 0, 1)); A.fuseau((0.255, 0.135, 0.172), (0.2, 0.27, 0.21), 0.012, 'c-noir', 5, 2, 0.8, 0.8)
def pains(A, m='pain'):
    """Une corbeille de pains ronds empilés, chacun sa cuisson."""
    R = random.Random(13); A.bloc(-0.24, 0.24, -0.16, 0.16, 0, 0.02, 'chene', 'fgdh'); [A.bloc(*q, 0.02, 0.075, 'chene', 'fgdh') for q in ((-0.24, 0.24, 0.145, 0.16), (-0.24, 0.24, -0.16, -0.145), (-0.24, -0.225, -0.145, 0.145), (0.225, 0.24, -0.145, 0.145))]
    for x, y, z in ((-0.15, 0.07, 0), (0.0, 0.075, 0), (0.15, 0.068, 0), (-0.14, -0.07, 0), (0.01, -0.07, 0), (0.15, -0.07, 0), (-0.07, 0.03, 1), (0.08, 0.02, 1), (0.0, -0.04, 1.7)): oeuf(A, (x + R.uniform(-0.008, 0.008), y, 0.07 + 0.055 * z), (0.07, 0.066, 0.04), 'pain' if R.random() < 0.75 else 'poulet', 7, 3, R, R.uniform(-0.3, 0.3))
def rotissoire(A):
    """La rôtissoire, à poser au sol : 1,06 m × 1,78 m, trois broches de quatre poulets devant la braise, un lit de pommes de terre dessous."""
    R = random.Random(6); w, p = 0.53, 0.3; A.bloc(-w, w, -p, p, 0.06, 0.52, 'c-sapin', 'fgd'); A.bloc(-w + 0.04, w - 0.04, -p, p - 0.04, 0, 0.06, 'c-noir', 'fgd'); A.bloc(-w, w, -p, p, 1.62, 1.78, 'c-sapin', 'fgdhab'); A.pan(-w, w, 0.06, 1.62, -p, 'c-sapin', dos=True)
    for x, g in ((-w, -1), (w, 1)): A.bloc(*sorted((x, x - g * 0.05)), -p, p, 0.52, 1.62, 'inox', 'fgd')
    for z in (0.52, 1.6): A.bloc(-w + 0.001, w - 0.001, p, p + 0.015, z - 0.025, z + 0.025, 'inox', 'fhbgd')
    A.pan(-w + 0.05, w - 0.05, 0.62, 1.62, -0.2, 'braise', 0.9); [A.pan(-w + 0.06, w - 0.06, z, z + 0.05, -0.19, 'braise', k=2.4) for z in (0.78, 1.07, 1.36, 1.57)]; [A.pan(x, x + 0.04, 0.17, 0.42, p + 0.004, 'inox') for x in (-0.4, 0.36)]; A.pan(-0.28, 0.28, 0.2, 0.38, p + 0.004, 'c-noir'); A.bloc(-0.4, 0.4, p, p + 0.03, 1.68, 1.72, 'inox', 'fghb')
    A.plat(-w + 0.05, w - 0.05, -0.2, p, 0.57, 'inox'); A.pan(-w + 0.05, w - 0.05, 0.545, 0.6, p - 0.02, 'inox'); [oeuf(A, (-0.42 + 0.0935 * (k % 10) + 0.045 * (k // 10 % 2) + R.uniform(-0.01, 0.01), 0.21 - 0.09 * (k // 10), 0.6 + 0.01 * (k // 10)), (R.uniform(0.04, 0.05), 0.034, 0.032), R.choice(('c-patate', 'c-patate', 'c-frite2', 'poulet')), 5, 3, R, R.uniform(-0.5, 0.5)) for k in range(20)]
    for i, z in enumerate((0.8, 1.09, 1.38)):
        tube(A, [(-w + 0.05, 0.05, z), (w - 0.05, 0.05, z)], 0.008, 'inox', 4)
        for k in range(4): poulet(A, -0.352 + 0.234 * k + R.uniform(-0.006, 0.006), 0.06, z + R.uniform(-0.01, 0.01), R, 1 if (k + i) % 2 else -1)
def poulets_plat(A):
    """Deux poulets rôtis sur leur planche, pommes de terre et herbes autour."""
    R = random.Random(15); A.bloc(-0.32, 0.32, -0.17, 0.17, 0, 0.03, 'chene', 'fagdh'); poulet(A, -0.14, 0.0, 0.104, R, 1, True); poulet(A, 0.15, -0.02, 0.104, R, -1, True)
    for k in range(13): x = -0.28 + 0.047 * k; oeuf(A, (x + R.uniform(-0.01, 0.01), 0.12 + R.uniform(-0.015, 0.015), 0.055), (R.uniform(0.026, 0.036), 0.026, 0.025), R.choice(('c-patate', 'c-patate', 'c-frite2')), 6, 3, R, R.uniform(0, 3), True)
    for k in range(5): a = 0.7 * k; CA.feuille_(A, (-0.02 + 0.03 * k - 0.05, 0.05, 0.03), (-0.02 + 0.05 * math.cos(a), 0.05 + 0.05 * math.sin(a), 0.09), 0.09, 0.035, 'c-salade')
def frigo(A):
    """L'armoire à boissons, 64 cm × 1,95 m : cinq rangs de canettes et de bouteilles de couleur, une bande claire pour étiquette, aucun nom."""
    R = random.Random(9); w, p = 0.32, 0.29; A.pan(-w, w, 0, 1.95, -p, 'c-noir', dos=True); [A.bloc(*sorted((g * w, g * (w - 0.035))), -p, p, 0, 1.95, 'c-noir', 'fgd') for g in (-1, 1)]; A.bloc(-w, w, -p, p, 1.8, 1.95, 'c-noir', 'fhb'); A.pan(-w + 0.05, w - 0.05, 1.83, 1.92, p + 0.002, 'c-orange', k=1.5); A.bloc(-w, w, -p, p, 0, 0.16, 'c-noir', 'fh'); A.pan(-w + 0.035, w - 0.035, 0.16, 1.8, -0.1, 'c-blanc', k=1.35); [A.pan(g * 0.27 - 0.006, g * 0.27 + 0.006, 0.18, 1.78, 0.2, 'lumiere', k=2.5) for g in (-1, 1)]
    for i in range(5):
        z = 0.2 + 0.32 * i; A.plat(-w + 0.035, w - 0.035, -0.1, 0.2, z, 'c-gris'); A.pan(-w + 0.035, w - 0.035, z - 0.018, z + 0.004, 0.2, 'inox'); T_ = [R.choice(('c-rouge', 'c-orange', 'c-bleu', 'c-salade', 'c-jaune', 'c-chou')) for _ in range(3)]; k = 0; x = -0.245
        while x < 0.235:
            m = T_[min(2, k // 3)]; y = 0.14 + R.uniform(-0.012, 0.01); r = 0.031
            if i % 2 == 0: A.tour(x, y, z, [(r, 0), (r, 0.05)], 'c-papier', 6, demi=True); A.tour(x, y, z + 0.05, [(r, 0), (r, 0.06), (0, 0.068)], m, 6, demi=True)
            else: A.tour(x, y, z, [(r, 0), (r, 0.06)], m, 6, demi=True); A.tour(x, y, z + 0.06, [(r * 1.02, 0), (r * 1.02, 0.05)], 'c-papier', 6, demi=True); A.tour(x, y, z + 0.11, [(r, 0), (r, 0.03), (0.012, 0.1)], m, 6, demi=True)
            x += 0.077; k += 1
    A.bloc(0.27, 0.29, p, p + 0.03, 0.8, 1.25, 'inox', 'fgdhb')
def caisse(A): A.bloc(-0.1, 0.1, -0.08, 0.08, 0, 0.02, 'c-noir', 'fagdh'); A.bloc(-0.02, 0.02, -0.02, 0.0, 0.02, 0.12, 'c-noir', 'fgd'); A.face([(-0.15, 0.05, 0.1), (0.15, 0.05, 0.1), (0.15, -0.02, 0.32), (-0.15, -0.02, 0.32)], 'c-noir', (0, 1, 0.3)); A.face([(0.15, 0.035, 0.1), (-0.15, 0.035, 0.1), (-0.15, -0.035, 0.32), (0.15, -0.035, 0.32)], 'c-turquoise', (0, -1, -0.3), k=1.4); A.face([(-0.15, 0.05, 0.1), (-0.15, -0.02, 0.32), (-0.15, -0.035, 0.32), (-0.15, 0.035, 0.1)], 'c-noir', (-1, 0, 0)); A.face([(0.15, 0.05, 0.1), (0.15, -0.02, 0.32), (0.15, -0.035, 0.32), (0.15, 0.035, 0.1)], 'c-noir', (1, 0, 0)); A.bloc(0.2, 0.28, -0.04, 0.09, 0, 0.03, 'c-gris', 'fagdh')
def gobelets(A):
    """Des piles de gobelets et deux couvercles, un gobelet servi."""
    for x, m, n in ((-0.12, 'c-rouge', 7), (-0.01, 'c-papier', 5)): A.tour(x, 0, 0, [(0.034, 0), (0.043, 0.1)], m, 8); [A.tour(x, 0, 0.1 + 0.022 * k, [(0.04, 0), (0.0445, 0.021)], 'c-papier' if (k % 2 == 0) == (m == 'c-rouge') else 'c-rouge', 8, demi=True) for k in range(n)]; A.tour(x, 0, 0.1 + 0.022 * n, [(0.0445, -0.003), (0, -0.003)], 'c-kraft', 8)
    verre(A, 0.12, 0.03, 0, 'c-orange', 1.05)
def sacs(A): R = random.Random(3); [E.sac(A, x, y, 0, l, h, 'c-kraft', 'c-chocolat', p) for x, y, l, h, p in ((-0.12, -0.03, 0.2, 0.27, 0.11), (0.11, 0.03, 0.18, 0.22, 0.1))]


def tabouret(m):
    """Le tabouret haut d'acier peint, 72 cm : assise pliée, quatre pieds évasés, un cerceau."""
    def f(A):
        A.tour(0, 0, 0.7, [(0.155, -0.03), (0.165, 0), (0.15, 0.012), (0, 0.004)], m, 12); P = [(x, y) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; [tube(A, [(0.115 * x, 0.115 * y, 0.69), (0.17 * x, 0.17 * y, 0.0)], 0.014, m, 4) for x, y in P]; q = 0.151; [tube(A, [(q * a[0], q * a[1], 0.25), (q * b[0], q * b[1], 0.25)], 0.009, m, 3) for a, b in zip(P, P[1:] + P[:1])]
    return f
def chaise(m):
    """La chaise d'acier embouti : assise carrée, dossier à une lame large, pieds évasés. Le dossier est vers le fond."""
    def f(A):
        z = 0.45; A.bloc(-0.185, 0.185, -0.18, 0.19, z - 0.03, z, m, 'fagdh', 0.7); [tube(A, [(0.165 * x, 0.165, z - 0.02), (0.2 * x, 0.205, 0)], 0.013, m, 4) for x in (-1, 1)]; tube(A, [(-0.2, -0.22, 0), (-0.17, -0.18, z), (-0.165, -0.235, 0.78), (-0.12, -0.25, 0.85), (0.12, -0.25, 0.85), (0.165, -0.235, 0.78), (0.17, -0.18, z), (0.2, -0.22, 0)], 0.013, m, 4)
        for n, e in (((0, 1, 0.1), 0.004), ((0, -1, 0), -0.004)): A.face([(-0.075, -0.19 + e, z), (0.075, -0.19 + e, z), (0.085, -0.248 + e, 0.84), (-0.085, -0.248 + e, 0.84)], m, n)
    return f
def tablette(A):
    """La tablette de vitrine où l'on mange debout : 1,4 m de chêne, deux pieds noirs. À poser à 25 cm de la vitre."""
    A.bloc(-0.7, 0.7, -0.16, 0.16, BARRE - 0.04, BARRE, 'chene', 'fagdhb', 0.6)
    for x in (-0.55, 0.55): A.tour(x, 0, 0, [(0.13, 0), (0.13, 0.012), (0.025, 0.025), (0.022, BARRE - 0.04)], 'c-noir', 9)
def menu(n):
    """Un panneau de menu allumé, 1,3 m × 49 cm, pendu au plafond (à poser à z = 2,14)."""
    def f(A): w, h = 0.65, 0.485; A.pan(-w, w, 0, h, 0.022, ('menu-' + n, (0, 0, 1, 1)), k=1.7); A.pan(-w, w, 0, h, -0.022, 'c-noir', dos=True); [A.bloc(-w - 0.015, w + 0.015, -0.022, 0.03, z, z + 0.015, 'c-noir', 'fahb') for z in (-0.015, h)]; [A.bloc(x, x + 0.015, -0.022, 0.03, 0, h, 'c-noir', 'fagd') for x in (-w - 0.015, w)]; [A.tour(x, 0, h + 0.015, [(0.004, 0), (0.004, HAUT - 2.14 - h - 0.015)], 'c-noir', 3) for x in (-0.5, 0.5)]
    return f
def affiche(n):
    """L'affiche au mur, 46 × 60 cm."""
    def f(A): w, h = 0.23, 0.3; A.pan(-w, w, -h, h, 0.012, ('affiche-' + n, (0, 0, 1, 1))); [A.bloc(-w - 0.02, w + 0.02, 0, 0.018, z, z + 0.02, 'c-noir', 'fhb') for z in (-h - 0.02, h)]; [A.bloc(x, x + 0.02, 0, 0.018, -h, h, 'c-noir', 'fgd') for x in (-w - 0.02, w)]
    return f
def pendue(n):
    """L'affiche recto verso pendue derrière la vitre (à poser à z = 1,5)."""
    def f(A): w, h = 0.21, 0.546; image(A, 'affiche-' + n, 2 * w, 0, h, 0, 0.008); [A.bloc(-w - 0.01, w + 0.01, -0.012, 0.012, z, z + 0.014, 'chene', 'fahb') for z in (-0.014, h)]; [A.tour(x, 0, h, [(0.0025, 0), (0.0025, HAUT - 1.5 - h)], 'c-noir', 3) for x in (-0.16, 0.16)]
    return f
def cloche(m): return lambda A: (A.tour(0, 0, 0, [(0.17, 0), (0.165, 0.03), (0.11, 0.12), (0.05, 0.16), (0.045, 0.21), (0.012, 0.23)], m, 11), A.tour(0, 0, 0, [(0, 0.09), (0.164, 0.002)], 'c-blanc', 11, k=1.9), A.tour(0, 0, 0.0, [(0, 0), (0.045, 0.03), (0, 0.08)], 'lumiere', 6, k=2.6), A.tour(0, 0, 0.23, [(0.003, 0), (0.003, HAUT - 2.2 - 0.23)], 'c-noir', 3))


PIECES = {
    'broche': broche, 'crudites': crudites, 'sauces': sauces, 'plateau-burger': plateau_burger, 'plateau-grec': plateau_grec, 'bac-frites': bac_frites, 'plaque': plaque, 'pains': pains, 'rotissoire': rotissoire, 'poulets-plat': poulets_plat, 'frigo': frigo, 'caisse': caisse, 'gobelets': gobelets, 'sacs': sacs,
    'tabouret-rouge': tabouret('c-rouge'), 'tabouret-noir': tabouret('c-noir'), 'tabouret-sapin': tabouret('c-sapin'), 'chaise-turquoise': chaise('c-turquoise'), 'chaise-rouge': chaise('c-rouge'), 'chaise-sapin': chaise('c-sapin'), 'table-chene': CA.table_chene, 'tablette': tablette, 'plante-haute': CA.plante_haute,
    'cloche-rouge': cloche('c-rouge'), 'cloche-noire': cloche('c-noir'), 'cloche-verte': cloche('c-sapin'), 'cloche-jaune': cloche('c-jaune'), **{'menu-' + n: menu(n) for n in MENUS}, **{'affiche-' + n: affiche(n) for n in AFFICHES}, **{'pendue-' + n: pendue(n) for n in AFFICHES}}
SIEGES = {**{'tabouret-' + n: None for n in ('rouge', 'noir', 'sapin')}, **{'chaise-' + n: (0, 1) for n in ('turquoise', 'rouge', 'sapin')}}  # la sonde : de quel côté on s'y assoit, à 0°
MURALES = tuple('affiche-' + n for n in AFFICHES)                                  # la sonde : le dos au mur


def coin(s, d, chaises, a=0.0, dessus=None):
    """Une table et deux chaises face à face, tournées de `a` d'un bloc ; `dessus` : le plateau servi."""
    c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); P = lambda x, y: (s + x * c + y * q, d + y * c - x * q); return [('table-chene', s, d, SOL, a), (chaises, *P(-0.6, 0.02), SOL, a + 94), (chaises, *P(0.6, -0.02), SOL, a - 85), *([(dessus, *P(-0.1, 0.02), T, a + 6)] if dessus else [])]
# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    ('rotissoire', 0.75, -2.55, SOL), ('frigo', 7.95, -2.6, SOL), ('broche', 2.35, -1.68, C), ('crudites', 3.25, -1.62, C), ('sauces', 4.05, -1.6, C), ('plateau-burger', 4.55, -1.62, C), ('plateau-grec', 5.05, -1.62, C), ('caisse', 5.55, -1.6, C), ('poulets-plat', 6.15, -1.65, C), ('gobelets', 6.7, -1.65, C),
    ('bac-frites', 2.5, -2.7, K), ('plaque', 3.4, -2.7, K), ('pains', 4.4, -2.75, K), ('sacs', 5.2, -2.7, K), ('tablette', 1.6, -0.35, SOL), ('tabouret-rouge', 1.2, -0.75, SOL), ('tabouret-noir', 1.7, -0.75, SOL), ('tabouret-sapin', 2.2, -0.75, SOL),
    ('table-chene', 5.0, -0.75, SOL), ('chaise-turquoise', 4.4, -0.75, SOL, 90), ('chaise-rouge', 5.6, -0.75, SOL, -90), ('chaise-sapin', 6.6, -0.7, SOL, 180), ('plante-haute', 8.0, -0.6, SOL),
    *[('cloche-' + n, s, -0.8, 2.2) for n, s in zip(('rouge', 'noire', 'verte', 'jaune'), (1.0, 3.0, 5.0, 7.0))], *[('menu-' + n, s, -1.95, 2.14) for n, s in zip(MENUS, (1.6, 3.2, 4.8, 6.4))], *[('affiche-' + n, 0.09, d, 1.75, 90) for n, d in zip(AFFICHES, (-0.7, -1.3, -1.9))], *[('pendue-' + n, s, -0.18, 1.5) for n, s in zip(AFFICHES, (0.5, 6.0, 7.6))]]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='grec', comptoir=(3.0, 7.0), plan=None, depart=0.0, peint=None, ton=None, rails=True, prof=PROF, haut=HAUT):
    """La salle à ses vraies cotes, dans l'un des trois `STYLES`. `comptoir` (s0, s1) ou None : façade à 1,4 m de la vitre, dessus à `COMPTOIR` ; `plan` (s0, s1) : le plan de cuisine d'inox contre le mur, dessus à `PLAN` ;
    `depart` (m) : où commence le mur peint, lu en aller et retour ; `peint` (s0, s1) : le mur peint seulement là, le reste uni (une grande salle ne répète pas son passe-plat) ; `ton` : la couleur des murs ; `rails` : la rampe de lumière du plafond."""
    S = STYLES[style]; ton = ton or S['ton']; s0, s1 = 0.06, A.L - 0.06; m0, m1 = S['mur']; bois = S['sol'] == 'chene'; y = (haut - SOL) / HAUTEUR
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    with A.dedans():
        e = 0.18 if bois else DALLE / 128; R = random.Random(17)
        for r in range(math.ceil((prof - 0.07) / e)):
            A.part = 'sol%d' % (r % 5) if bois else 'sol'; b = -0.07 - e * r; a = max(-prof, b - e); s, k, o = s0, 0, R.uniform(0.4, 2.0)
            while s < s1 - 1e-6: f = min(s1, s + (14 * e if not bois else o if k == 0 else 1.9)); x = 0.83 * k + 0.37 * r if bois else (r % 2) * e; A.face([(s, b, SOL), (f, b, SOL), (f, a, SOL), (s, a, SOL)], S['sol'], (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f; k += 1
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-blanc' if style != 'burger' else 'c-anthracite', False, 1.0); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True); h = SOL + 1.2
        for x, g in ((s0, 1), (s1, -1)):
            A.joue(x, -prof, -0.07, h, haut, ton, g, 0.75); n = 8 if S['bas'] in ('zellige', 'metro') else 1; [A.joue(x, -prof, -0.07, SOL + 1.2 * k / n, SOL + 1.2 * (k + 1) / n - (0.006 if n > 1 else 0), S['bas'], g, 1.0) for k in range(n)]; n > 1 and A.joue(x - g * 0.002, -prof, -0.07, SOL, h, 'c-creme' if S['bas'] == 'zellige' else 'c-gris', g, 1.0)
            b = x + g * 0.02; A.face([(b, -prof, h - 0.03), (b, -0.07, h - 0.03), (b, -0.07, h + 0.01), (b, -prof, h + 0.01)], 'chene', (g, 0, 0)); A.plat(min(x, b), max(x, b), -prof, -0.07, h + 0.01, 'chene')
        f0, f1 = (max(s0, peint[0]), min(s1, peint[1])) if peint else (s0, s1)
        for x, z in ((s0, f0), (f1, s1)):
            if z - x < 0.02: continue
            A.pan(x, z, h, haut, -prof, ton, 0.75); [A.pan(x, z, SOL + 1.2 * k / n, SOL + 1.2 * (k + 1) / n - (0.006 if n > 1 else 0), -prof, S['bas'], 1.0) for k in range(n)]; n > 1 and A.pan(x, z, SOL, h, -prof - 0.002, 'c-creme' if S['bas'] == 'zellige' else 'c-gris'); A.bloc(x, z, -prof, -prof + 0.02, h - 0.03, h + 0.01, 'chene', 'fh')
        peint and [A.bloc(x - 0.03, x + 0.03, -prof, -prof + 0.03, SOL, haut, 'chene', 'fgd') for x in (f0, f1) if s0 + 0.1 < x < s1 - 0.1]; s, w = f0, m1 - m0
        while s < f1 - 1e-6: k, v = divmod(depart + s - f0, w); k, v = (k + 1, 0.0) if w - v < 1e-6 else (k, v); q = min(w - v, f1 - s); i, j = (v, v + q) if k % 2 == 0 else (w - v, w - v - q); A.face([(s, -prof, SOL), (s + q, -prof, SOL), (s + q, -prof, haut), (s, -prof, haut)], ('fond', ((m0 + i) / MUR, 0, (m0 + j) / MUR, y)), (0, 1, 0)); s += q
        if rails: A.bloc(s0 + 0.2, s1 - 0.2, -1.2, -1.16, haut - 0.05, haut - 0.01, 'c-noir', 'fab'); [A.plat(x - 0.32, x + 0.32, -1.2, -1.16, haut - 0.051, 'lumiere', False, k=2.6) for x in np.arange(s0 + 0.75, s1 - 0.5, 1.1)]
        if plan: a, b = plan; A.part = 'plan'; A.bloc(a, b, -prof + 0.02, DP, K - 0.05, K, 'inox', 'fagdh'); A.pan(a, b, SOL + 0.1, K - 0.05, DP - 0.03, 'inox', 0.7); A.pan(a, b, SOL, SOL + 0.1, DP - 0.06, 'c-noir'); [A.joue(x, -prof + 0.02, DP - 0.03, SOL, K - 0.05, 'inox', g, 0.7) for x, g in ((a, -1), (b, 1))]
        if comptoir: devant(A, *comptoir, style, S)
def devant(A, a, b, style, S):
    """Le comptoir de vente : carreaux au grec, tôle noire et lames de chêne au burger, caissons verts au rôti."""
    A.part = 'comptoir'; m, z, y = S['face'], C, SOL + 0.1; A.pan(a, b, SOL, y, D1 - 0.04, 'c-noir'); A.pan(a, b, SOL, z - 0.04, D0, 'inox', 1.2, dos=True); [A.joue(x, D0, D1, SOL, z - 0.04, m if style != 'grec' else 'c-turquoise', g) for x, g in ((a, -1), (b, 1))]
    if style == 'grec': n = 7; h = (z - 0.04 - y) / n; A.pan(a, b, y, z - 0.04, D1 - 0.004, 'c-creme'); [A.pan(a, b, y + h * k, y + h * (k + 1) - 0.006, D1, 'zellige' if k != 5 else 'c-jaune') for k in range(n)]
    elif style == 'burger':
        A.pan(a, b, y, z - 0.04, D1 - 0.025, m); n = max(3, round((b - a) / 0.16)); w = (b - a) / n
        for k in range(n): x = a + w * k; A.pan(x + 0.012, x + w - 0.012, y + 0.02, z - 0.1, D1, 'chene'); A.joue(x + 0.012, D1 - 0.025, D1, y + 0.02, z - 0.1, 'chene', -1)
    else: n = max(1, round((b - a) / 0.8)); w = (b - a) / n; [E.panneau(A, a + w * k, a + w * (k + 1), y, z - 0.04, D1, m, 0.02, 0.07) for k in range(n)]
    A.bloc(a - 0.03, b + 0.03, D0 - 0.02, D1 + 0.05, z - 0.04, z, S['dessus'], 'fgdhab', 0.8)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(style='burger', comptoir=(2.05, 7.0), plan=(1.5, 6.0))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 3.5), (4.9, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'chene', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'chene', 'fab')
        for a, b in ((0.0, 0.2), (3.5, 3.7), (4.7, 4.9), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'chene', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le grec : broche près de la vitre, crudités, menus allumés, une tablette
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='grec', comptoir=(0.4, 3.0), plan=(0.3, 3.4), depart=0.0), pieces=[
        ('broche', 0.75, -1.66, C), ('crudites', 1.65, -1.62, C), ('caisse', 2.6, -1.62, C), ('bac-frites', 0.9, -2.72, K), ('pains', 2.0, -2.75, K), ('sauces', 2.75, -2.62, K), ('menu-grec', 1.05, -1.95, 2.14), ('menu-boissons', 2.45, -1.95, 2.14), ('frigo', 4.05, -2.65, SOL), ('pendue-grec', 0.55, -0.2, 1.5),
        ('tablette', 2.1, -0.38, SOL), ('plateau-grec', 1.75, -0.38, B, 175), ('tabouret-rouge', 1.7, -0.8, SOL), ('tabouret-rouge', 2.4, -0.82, SOL, 20), ('cloche-jaune', 1.75, -0.75, 2.2), ('affiche-roti', 4.71, -1.3, 1.75, -90)]),
    # le burger : comptoir à lames, plaque et frites, tables, tablette en vitrine
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='burger', comptoir=(0.5, 4.3), plan=(0.35, 4.6), depart=0.0, peint=(0, 5.0)), lampes=[(s, -0.8, 2.5, 1.0) for s in (1.1, 3.2, 5.3, 7.4, 9.5)] + [(s, -1.5, 2.45, 1.1) for s in (0.9, 2.6, 4.4, 7.0, 9.3)] + [(s, -2.45, 2.6, 0.9) for s in (1.0, 3.2, 5.4, 7.6, 9.8)], pieces=[
        ('bac-frites', 1.5, -2.72, K), ('pains', 2.95, -2.75, K), ('sacs', 3.8, -2.7, K), ('plateau-burger', 1.35, -1.6, C, 8), ('caisse', 3.2, -1.62, C), ('menu-burger', 1.5, -1.95, 2.14), ('menu-boissons', 3.2, -1.95, 2.14), ('frigo', 5.35, -2.65, SOL),
        ('tablette', 1.3, -0.38, SOL), ('tabouret-noir', 0.95, -0.82, SOL), ('tabouret-noir', 1.65, -0.84, SOL, 20), ('pendue-burger', 3.6, -0.2, 1.5), ('cloche-rouge', 8.25, -1.35, 2.2), *coin(7.3, -1.3, 'chaise-rouge', 8, 'plateau-burger'), *coin(9.2, -1.5, 'chaise-rouge', -6),
        ('affiche-burger', 10.51, -1.2, 1.75, -90), ('affiche-roti', 7.3, -2.99, 1.95), ('affiche-grec', 9.2, -2.99, 1.95)]),
}
# la rôtisserie : `DEMOS` n'en veut que deux ; l'essai de garniture la photographie
ROTI = dict(largeur=6.0, porte=(4.6, 5.8), salle=dict(style='roti', comptoir=(1.75, 4.1), plan=(1.45, 4.3), depart=0.4), pieces=[
        ('rotissoire', 0.78, -1.5, SOL), ('poulets-plat', 2.2, -1.65, C), ('caisse', 3.0, -1.62, C), ('sacs', 3.7, -1.65, C), ('pains', 2.0, -2.75, K), ('bac-frites', 3.0, -2.72, K), ('menu-roti', 2.4, -1.95, 2.14), ('menu-boissons', 3.9, -1.95, 2.14), ('frigo', 5.2, -2.65, SOL), ('pendue-roti', 3.9, -0.2, 1.5), ('tabouret-sapin', 2.2, -0.8, SOL), ('tabouret-sapin', 2.9, -0.82, SOL, 15), ('tablette', 2.55, -0.38, SOL), ('cloche-verte', 2.5, -0.6, 2.2)])
