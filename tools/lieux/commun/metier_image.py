"""T1062 (docs/lieux/devantures-hd.md, « La photo et le cinéma ») : le dedans des magasins de photo et des halls de cinéma, sans marque ni prix ; films et affiches inventés.

Même contrat que `metier_agence.py`, outils de `commerce_pres.py`. Deux styles sortent du même atlas : 'studio' (ardoise et béton clair, mur d'appareils et d'objectifs, tirages pendus au fil),
'cinema' (rouge et or, rideaux, bar à popcorn, portes capitonnées de la salle)."""
import math, random, sys

import numpy as np

import commerce_pres as K
import metier_cafe as CA
from commerce_pres import balle, tourne_bloc, tube
from devanture_pres import Atelier, Palette, Peinture
from etalages_pres import SOL, feuille, mot, teinte
from metier_souvenirs import _repere, poly
from metier_sport import _ciel, cube, gaine

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'image', 10.4, 3.0, 2.95, 0.62, (1.05, 1.0, 0.93)    # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.05) for s in (1.1, 3.6, 6.2, 9.0)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 5.0, 8.6)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.5, 6.3, 9.2)]
MUR = 8.8                                                                           # largeur peinte du mur du fond (m)
STYLES = {'studio': dict(mur=(0.0, 4.4), ton='c-perle', bas='c-ardoise', sol='beton', dalle=1.2, filet='c-ambre'), 'cinema': dict(mur=(4.4, 8.8), ton='c-bordeaux', bas='c-nuit', sol='moquette', dalle=1.2, filet='c-or')}
COMPTOIR, HAUTEUR = 1.0, HAUT - SOL                                                 # dessus du comptoir, depuis le sol de la salle
C, FOND = SOL + COMPTOIR, -PROF + 0.03

MATIERES = {
    'beton': ((186, 184, 178), 'pierre', 0.16, 0.85, 0.0, 4), 'moquette': ((112, 26, 36), 'toile', 0.24, 0.95, 0.0, 6), 'noyer': ((104, 70, 46), 'bois', 0.28, 0.55, 0.0, 5),
    'acier': ((178, 181, 186), 'brosse', 0.12, 0.42, 0.5, 3), 'gainage': ((38, 38, 42), 'pierre', 0.3, 0.85, 0.0, 8)}
COULEURS = {
    'lumiere': (255, 246, 226), 'c-blanc': (244, 244, 242), 'c-noir': (28, 29, 33, 0.45), 'c-gris': (142, 146, 152), 'c-perle': (214, 214, 208), 'c-ardoise': (62, 72, 80), 'c-nuit': (30, 30, 48, 0.6), 'c-ambre': (238, 158, 48, 0.55),
    'c-rouge': (190, 30, 40, 0.6), 'c-bordeaux': (126, 28, 40), 'c-sombre': (92, 16, 28), 'c-or': (218, 170, 76, 0.3), 'c-argent': (204, 207, 212, 0.28), 'c-creme': (248, 236, 206), 'c-mais': (250, 220, 128), 'c-cuir': (150, 92, 50, 0.6),
    'c-verre': (58, 78, 128, 0.12), 'c-reflet': (170, 196, 236, 0.15), 'c-prune': (104, 66, 122, 0.4), 'c-petrole': (30, 104, 116, 0.6), 'c-menthe': (150, 212, 192, 0.6), 'c-rose': (238, 148, 166, 0.6), 'c-ciel': (112, 178, 220, 0.55), 'c-vert': (62, 130, 78, 0.6),
    'c-feuille': (66, 124, 66), 'c-terre': (176, 98, 66), 'c-film': (70, 48, 40, 0.35), 'c-graphite': (82, 86, 94, 0.4), 'c-kraft': (204, 172, 126), 'c-papier': (236, 232, 222), 'c-citron': (244, 212, 74, 0.55), 'c-orange': (228, 106, 44, 0.55)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 704, 576),))


# ---------------------------------------------------------------- le mur du fond
def _appareil(p, x, y, l, c, c2, e):
    """Un appareil de face : le boîtier, son capot clair, le viseur, l'objectif et son reflet."""
    h = l * 0.58; p.boite(x, x + l, y, y + h, e, c); p.boite(x, x + l, y + h * 0.74, y + h, e + 0.004, c2); p.boite(x + l * 0.33, x + l * 0.67, y + h, y + h * 1.24, e, c2); p.boite(x + l * 0.08, x + l * 0.2, y + h, y + h * 1.1, e, (190, 194, 200))
    for r, k, d in ((0.275, (24, 25, 28), 0.05), (0.235, (120, 124, 132), 0.052), (0.2, (22, 23, 27), 0.054), (0.13, (52, 72, 128), 0.056)): p.boule(x + l * 0.5, y + h * 0.45, l * r, l * r, e + d, k, p=0.001)
    p.boule(x + l * 0.45, y + h * 0.57, l * 0.045, l * 0.045, e + 0.058, (210, 226, 250), p=0.001, g=1.3)
def _objectif(p, x, y, r, h, R):
    p.boite(x - r, x + r, y, y + h, 0.1, (30, 31, 35)); p.boite(x - r * 0.9, x + r * 0.9, y + h * R.uniform(0.3, 0.45), y + h * 0.62, 0.104, (58, 60, 66)); p.boite(x - r, x + r, y + h * 0.7, y + h * 0.74, 0.106, R.choice(((190, 40, 40), (222, 176, 84), (210, 212, 216)))); p.boite(x - r * 1.06, x + r * 1.06, y + h * 0.9, y + h, 0.106, (20, 21, 24))
VUES = (((120, 186, 226), (232, 206, 156)), ((250, 176, 110), (90, 60, 110)), ((176, 214, 232), (70, 128, 74)), ((232, 226, 214), (196, 120, 90)), ((60, 80, 140), (28, 34, 60)), ((214, 214, 214), (90, 90, 90)), ((244, 196, 204), (176, 70, 96)))
def _tirage(p, x, y, l, h, v, R):
    """Une photo tirée : la marge blanche, le ciel, la terre, un sujet."""
    a, b = VUES[v % 7]; m = 0.014; p.boite(x, x + l, y, y + h, 0.03, (246, 246, 242)); p.boite(x + m, x + l - m, y + m, y + h - m, 0.032, a); q = y + h * R.uniform(0.32, 0.5); p.boite(x + m, x + l - m, y + m, q, 0.034, b)
    r = l * 0.11; p.boule(x + l * R.uniform(0.3, 0.7), min(q + h * 0.2, y + h - m - r), r, r, 0.036, (255, 240, 200) if v % 2 else tuple(c * 0.55 for c in b), p=0.001); v % 3 == 2 and [p.boule(x + l * u, q, l * 0.1, h * 0.12, 0.035, (44, 92, 56), p=0.001) for u in (0.24, 0.42, 0.72)]
def _plis(p, a, b, n, y0=0.0):
    """Un rideau rouge : `n` plis bombés, clairs sur la bosse, sombres au creux."""
    w = (b - a) / n
    for k in range(n): x = a + w * k; [p.boite(x + w * i / 6, x + w * (i + 1) / 6, y0, 2.4, 0.03 + 0.05 * math.sin(math.pi * (i + 0.5) / 6), (int(96 + 112 * q), int(12 + 20 * q), int(20 + 22 * q))) for i, q in enumerate((0.05, 0.45, 0.85, 1.0, 0.6, 0.2))]
def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (74, 84, 92)); R = random.Random(23); clair = (255, 244, 218)
    # 1. le studio : la vitrine d'appareils et d'objectifs
    p.boite(0.06, 2.34, 0.5, 2.34, 0.01, (48, 54, 60))
    for i, y in enumerate((0.56, 0.93, 1.3, 1.67, 2.02)):
        p.boite(0.08, 2.32, y - 0.024, y, 0.18, (236, 236, 230)); p.boite(0.08, 2.32, y - 0.04, y - 0.024, 0.16, clair, 1.7)
        if i in (0, 2, 3):
            for k in range(8): R.random() > 0.05 and _appareil(p, 0.13 + 0.275 * k + R.uniform(-0.012, 0.012), y, R.uniform(0.185, 0.225), *((((34, 35, 39), (34, 35, 39)), ((40, 40, 44), (204, 207, 212)), ((150, 92, 50), (210, 212, 216)), ((36, 37, 41), (60, 62, 68)), ((30, 104, 116), (226, 226, 222)))[(k * 2 + i * 3 + (k > 4)) % 5]), 0.1)
        else:
            x = 0.17
            while x < 2.24: r = R.uniform(0.034, 0.056); _objectif(p, x, y, r, R.uniform(0.11, 0.27), R); x += 2 * r + R.uniform(0.026, 0.075)
    p.boite(0.06, 2.34, 0.08, 0.5, 0.14, (228, 228, 222)); [(p.boite(0.06 + 0.57 * k, 0.068 + 0.57 * k, 0.08, 0.5, 0.15, (120, 124, 128)), p.boite(0.27 + 0.57 * k, 0.42 + 0.57 * k, 0.42, 0.436, 0.17, (238, 158, 48))) for k in range(4)]
    # les tirages pendus au fil
    p.boite(2.42, 3.62, 0.08, 2.34, 0.012, (226, 224, 216))
    for i, y in enumerate((2.24, 1.78, 1.32, 0.86)):
        p.boite(2.42, 3.62, y, y + 0.007, 0.05, (60, 60, 64)); x = 2.46 + 0.03 * (i % 2)
        for k in range(5):
            l, h = ((0.2, 0.27), (0.25, 0.19), (0.2, 0.2))[(k + i * 2) % 3]
            if x + l > 3.6: break
            _tirage(p, x, y - h - 0.012, l, h, k * 3 + i * 2, R); p.boite(x + l / 2 - 0.008, x + l / 2 + 0.008, y - 0.03, y + 0.022, 0.08, (204, 172, 126)); x += l + 0.03
    p.boite(2.44, 3.6, 0.1, 0.4, 0.14, (62, 72, 80)); [p.boite(2.5 + 0.105 * k, 2.585 + 0.105 * k, 0.14, 0.24 + 0.1 * R.random(), 0.16, ((238, 158, 48), (150, 92, 50), (244, 244, 242), (30, 104, 116), (190, 30, 40))[(k * 2) % 5]) for k in range(10)]
    # les sacs, les cadres vides
    for i, y in enumerate((0.1, 0.56, 1.02)):
        p.boite(3.7, 4.36, y - 0.022, y, 0.18, (236, 236, 230))
        for k, c in enumerate((((34, 35, 39), (150, 92, 50)), ((30, 104, 116), (40, 42, 48)), ((150, 92, 50), (84, 92, 84)))[i]): x = 3.73 + 0.32 * k; p.boite(x, x + 0.28, y, y + 0.23, 0.12, c); p.boite(x - 0.004, x + 0.284, y + 0.1, y + 0.245, 0.135, tuple(v * 0.78 for v in c)); p.boite(x + 0.12, x + 0.16, y + 0.08, y + 0.12, 0.15, (214, 190, 120)); p.boule(x + 0.14, y + 0.245, 0.09, 0.075, 0.1, tuple(v * 0.6 for v in c), p=0.02); p.boule(x + 0.14, y + 0.243, 0.07, 0.055, 0.122, (74, 84, 92), p=0.001)
    for x, y, l, h, c, v in ((3.72, 1.5, 0.3, 0.4, (28, 29, 33), 1), (4.06, 1.5, 0.29, 0.24, (218, 170, 76), 2), (4.06, 1.8, 0.29, 0.46, (244, 244, 242), 5), (3.72, 1.96, 0.3, 0.3, (104, 70, 46), 0)): p.boite(x, x + l, y, y + h, 0.08, c); p.boite(x + 0.022, x + l - 0.022, y + 0.022, y + h - 0.022, 0.082, (248, 246, 240)); _t = 0.05; p.boite(x + _t, x + l - _t, y + _t, y + h - _t, 0.084, VUES[v][0]); p.boite(x + _t, x + l - _t, y + _t, y + h * 0.42, 0.086, VUES[v][1])
    p.boite(0, 4.4, 2.38, 2.64, 0.04, (62, 72, 80)); p.boite(0, 4.4, 2.44, 2.58, 0.05, (30, 31, 35)); [p.boite(0.03 + 0.1 * k, 0.085 + 0.1 * k, y, y + 0.02, 0.051, (226, 226, 220)) for k in range(44) for y in (2.45, 2.55)]; p.boite(0, 4.4, 0, 0.08, 0.05, (40, 42, 46))
    # 2. le cinéma : les rideaux, le bar, les portes capitonnées
    a = 4.4; p.boite(a, MUR, 0, HAUTEUR, 0.0, (112, 24, 36)); _plis(p, a, a + 0.76, 6); _plis(p, MUR - 0.72, MUR, 6)
    b = a + 0.84; p.boite(b, b + 1.86, 0.08, 2.34, 0.02, (46, 22, 28)); p.boite(b, b + 1.86, 1.86, 2.32, 0.12, (255, 238, 200), 1.45)
    for k in range(3): x = b + 0.05 + 0.6 * k; p.boite(x, x + 0.56, 1.9, 2.28, 0.13, ((190, 30, 40), (30, 30, 48), (190, 30, 40))[k], 1.1); [p.boite(x + 0.27, x + 0.27 + R.uniform(0.14, 0.25), 2.19 - 0.075 * j, 2.215 - 0.075 * j, 0.131, (250, 236, 200), 1.4) for j in range(4)]; p.boite(x + 0.06, x + 0.2, 1.95, 2.1, 0.132, (244, 244, 242), 1.2); [p.boite(x + 0.075 + 0.045 * j, x + 0.095 + 0.045 * j, 1.95, 2.1, 0.133, (210, 60, 50)) for j in range(3)]; [p.boule(x + 0.075 + 0.028 * j, 2.11 + 0.02 * (j % 2), 0.025, 0.025, 0.12, (252, 226, 140), g=1.2) for j in range(5)]
    for i, y in enumerate((0.72, 1.1, 1.48)):
        p.boite(b, b + 1.86, y - 0.022, y, 0.2, (104, 70, 46)); p.boite(b, b + 1.86, y - 0.036, y - 0.022, 0.19, clair, 1.8); x = b + 0.05
        while x < b + 1.72:
            if i == 0:                                                                # les cornets de popcorn
                l = 0.13; p.boite(x, x + l, y, y + 0.17, 0.12, (246, 242, 234)); [p.boite(x + 0.018 + 0.036 * j, x + 0.036 + 0.036 * j, y, y + 0.17, 0.122, (200, 36, 44)) for j in range(3)]; [p.boule(x + 0.015 + 0.025 * j, y + 0.18 + 0.022 * (j % 2), 0.022, 0.022, 0.12, teinte(R, (252, 224, 140), 0.08)) for j in range(5)]; x += l + R.uniform(0.02, 0.05)
            elif i == 1:                                                              # les bocaux de bonbons
                l = 0.15; c = ((238, 148, 166), (150, 212, 192), (244, 212, 74), (228, 106, 44), (112, 178, 220))[int((x - b) / 0.18) % 5]; p.boite(x, x + l, y, y + 0.21, 0.1, (214, 220, 222)); [p.boule(x + R.uniform(0.02, l - 0.02), y + 0.02 + 0.15 * j / 14, 0.021, 0.021, 0.11, teinte(R, c, 0.2)) for j in range(15)]; p.boite(x + 0.01, x + l - 0.01, y + 0.21, y + 0.24, 0.12, (190, 30, 40)); x += l + 0.03
            else: l = R.uniform(0.07, 0.085); c = R.choice(((190, 30, 40), (30, 30, 48), (218, 170, 76))); p.boite(x, x + l, y, y + 0.15, 0.1, c); p.boite(x, x + l, y + 0.05, y + 0.09, 0.104, (246, 242, 234)); p.boite(x - 0.004, x + l + 0.004, y + 0.15, y + 0.165, 0.11, (246, 246, 244)); p.boite(x + l * 0.6, x + l * 0.7, y + 0.165, y + 0.23, 0.08, (238, 80, 80)); x += l + R.uniform(0.016, 0.04)
    p.boite(b, b + 1.86, 0.08, 0.66, 0.14, (74, 18, 28)); [p.boite(b + 0.465 * k, b + 0.012 + 0.465 * k, 0.08, 0.66, 0.15, (218, 170, 76)) for k in range(5)]
    c = b + 1.94; p.boite(c, c + 1.12, 0, 2.18, 0.04, (190, 146, 66)); p.boite(c + 0.05, c + 1.07, 0, 2.12, 0.05, (40, 10, 16))
    for k in (0, 1):                                                                  # les deux battants, leurs losanges, leur hublot
        x = c + 0.06 + 0.505 * k; p.boite(x, x + 0.495, 0.02, 2.1, 0.07, (150, 26, 38)); [p.boule(x + 0.0625 + 0.123 * u + (0.0615 if j % 2 else 0), 0.12 + 0.1 * j, 0.06, 0.06, 0.055, (184, 38, 50), p=0.35) for j in range(19) for u in range(3 if j % 2 else 4)]
        p.boule(x + 0.2475, 1.56, 0.125, 0.125, 0.16, (218, 170, 76), p=0.001); p.boule(x + 0.2475, 1.56, 0.1, 0.1, 0.17, (250, 214, 140), p=0.001, g=1.2); u = x + (0.42 if k == 0 else 0.04); p.boite(u, u + 0.035, 0.86, 1.24, 0.2, (218, 170, 76))
    p.boite(c + 0.44, c + 0.68, 2.2, 2.36, 0.14, (255, 240, 206), 1.5); p.boite(c + 0.55, c + 0.585, 2.22, 2.34, 0.141, (190, 30, 40))
    p.boite(a, MUR, 2.38, 2.64, 0.08, (30, 30, 48)); p.boite(a, MUR, 2.38, 2.405, 0.1, (218, 170, 76)); p.boite(a, MUR, 2.6, 2.64, 0.1, (218, 170, 76)); [p.boule(a + 0.07 + 0.1467 * k, 2.5, 0.036, 0.036, 0.1, (255, 236, 180), g=1.75) for k in range(30)]
    def lampe(X, Y): return np.where(X < 4.4, 0.9, 0.86) + 0.42 * np.exp(-((Y - 1.75) / 0.85) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images, dessinées pour ce métier
def _film_nuit(d, w, h):
    _ciel(d, w, h, (18, 24, 58), (58, 74, 130)); d.ellipse([w * 0.5, h * 0.12, w * 0.86, h * 0.12 + w * 0.36], fill=(250, 238, 196)); R = random.Random(5); [d.point((R.randrange(int(w)), R.randrange(int(h * 0.5))), fill=(230, 234, 255)) for _ in range(int(w) // 2)]
    [(d.rectangle([w * x, h * y, w * (x + l), h], fill=(14, 14, 28)), [d.rectangle([w * (x + l * u), h * (y + 0.06 + 0.09 * j), w * (x + l * u + 0.035), h * (y + 0.09 + 0.09 * j)], fill=(250, 206, 100)) for u in (0.2, 0.6) for j in range(3) if (j + int(u * 5) + int(x * 10)) % 3]) for x, y, l in ((0, 0.52, 0.24), (0.24, 0.6, 0.2), (0.44, 0.48, 0.22), (0.66, 0.58, 0.34))]; d.polygon([(w * 0.5, h * 0.48), (w * 0.53, h * 0.38), (w * 0.57, h * 0.48)], fill=(14, 14, 28)); d.ellipse([w * 0.52, h * 0.355, w * 0.56, h * 0.355 + w * 0.045], fill=(14, 14, 28)); d.rectangle([0, h * 0.73, w, h], fill=(14, 14, 28)); mot(d, w / 2, h * 0.84, h * 0.08, 'NUIT', (250, 220, 130), 0.17, 0.24); mot(d, w / 2, h * 0.95, h * 0.08, 'DES TOITS', (250, 220, 130), 0.17, 0.2)
def _film_lune(d, w, h):
    d.rectangle([0, 0, w, h], fill=(214, 60, 44)); d.ellipse([w * 0.12, h * 0.12, w * 0.88, h * 0.12 + w * 0.76], fill=(250, 226, 180)); [d.ellipse([w * x, h * y, w * (x + r), h * y + w * r], fill=(232, 196, 140)) for x, y, r in ((0.3, 0.24, 0.12), (0.58, 0.36, 0.17), (0.36, 0.45, 0.09))]; d.polygon([(w * 0.42, h * 0.72), (w * 0.42, h * 0.42), (w * 0.5, h * 0.27), (w * 0.58, h * 0.42), (w * 0.58, h * 0.72)], fill=(40, 34, 60)); d.ellipse([w * 0.46, h * 0.42, w * 0.54, h * 0.42 + w * 0.08], fill=(150, 212, 220)); d.polygon([(w * 0.42, h * 0.58), (w * 0.3, h * 0.72), (w * 0.42, h * 0.7)], fill=(40, 34, 60)); d.polygon([(w * 0.58, h * 0.58), (w * 0.7, h * 0.72), (w * 0.58, h * 0.7)], fill=(40, 34, 60)); d.polygon([(w * 0.44, h * 0.73), (w * 0.5, h * 0.82), (w * 0.56, h * 0.73)], fill=(250, 176, 60)); mot(d, w / 2, h * 0.94, h * 0.11, 'LUNE 7', (40, 34, 60), 0.18, 0.24)
def _film_phare(d, w, h):
    _ciel(d, w, h, (40, 130, 140), (244, 214, 150)); d.polygon([(w * 0.62, h * 0.24), (0, h * 0.1), (0, h * 0.34)], fill=(255, 244, 190)); d.polygon([(w * 0.54, h * 0.74), (w * 0.58, h * 0.3), (w * 0.72, h * 0.3), (w * 0.76, h * 0.74)], fill=(248, 244, 236)); [d.polygon([(w * (0.54 + 0.04 * q), h * (0.74 - 0.44 * q)), (w * (0.54 + 0.04 * (q + 0.2)), h * (0.74 - 0.44 * (q + 0.2))), (w * (0.76 - 0.04 * (q + 0.2)), h * (0.74 - 0.44 * (q + 0.2))), (w * (0.76 - 0.04 * q), h * (0.74 - 0.44 * q))], fill=(200, 44, 44)) for q in (0.1, 0.5)]; d.rectangle([w * 0.59, h * 0.2, w * 0.71, h * 0.3], fill=(250, 220, 110)); d.polygon([(w * 0.57, h * 0.2), (w * 0.65, h * 0.13), (w * 0.73, h * 0.2)], fill=(60, 40, 50)); d.rectangle([0, h * 0.74, w, h], fill=(24, 70, 90)); [d.arc([w * (x - 0.12), h * y, w * (x + 0.12), h * (y + 0.06)], 180, 360, fill=(200, 230, 230), width=max(1, int(w * 0.012))) for x, y in ((0.2, 0.78), (0.5, 0.8), (0.8, 0.77))]; mot(d, w / 2, h * 0.94, h * 0.1, 'LE PHARE', (250, 236, 190), 0.17, 0.22)
def _vue(ciel, bas, genre):
    def f(d, w, h):
        _ciel(d, w, h, *ciel); d.rectangle([0, h * 0.62, w, h], fill=bas)
        if genre == 'mer': d.ellipse([w * 0.6, h * 0.36, w * 0.76, h * 0.36 + w * 0.16], fill=(255, 244, 200)); d.polygon([(w * 0.24, h * 0.62), (w * 0.31, h * 0.2), (w * 0.31, h * 0.62)], fill=(250, 250, 250)); d.polygon([(w * 0.33, h * 0.62), (w * 0.33, h * 0.26), (w * 0.44, h * 0.62)], fill=(244, 236, 226)); d.polygon([(w * 0.18, h * 0.64), (w * 0.48, h * 0.64), (w * 0.42, h * 0.73), (w * 0.23, h * 0.73)], fill=(150, 50, 44)); [d.rectangle([w * x, h * y, w * (x + 0.16), h * (y + 0.02)], fill=(190, 220, 230)) for x, y in ((0.6, 0.7), (0.52, 0.84), (0.12, 0.88), (0.74, 0.9))]
        elif genre == 'mont': d.polygon([(w * -0.1, h * 0.8), (w * 0.3, h * 0.24), (w * 0.66, h * 0.8)], fill=(96, 110, 134)); d.polygon([(w * 0.21, h * 0.37), (w * 0.3, h * 0.24), (w * 0.39, h * 0.38), (w * 0.31, h * 0.34)], fill=(250, 250, 252)); d.polygon([(w * 0.36, h * 0.8), (w * 0.72, h * 0.36), (w * 1.1, h * 0.8)], fill=(66, 82, 108)); d.rectangle([0, h * 0.78, w, h], fill=bas); [d.polygon([(w * (x - 0.05), h * 0.92), (w * x, h * 0.64), (w * (x + 0.05), h * 0.92)], fill=(28, 60, 44)) for x in (0.1, 0.2, 0.78, 0.9)]
        else: d.rectangle([w * 0.47, h * 0.5, w * 0.5, h], fill=(60, 110, 56)); [d.ellipse([w * 0.485 + h * 0.2 * math.cos(t) - h * 0.13, h * 0.42 + h * 0.2 * math.sin(t) - h * 0.13, w * 0.485 + h * 0.2 * math.cos(t) + h * 0.13, h * 0.42 + h * 0.2 * math.sin(t) + h * 0.13], fill=(238, 110, 130) if k % 2 else (250, 150, 160)) for k, t in enumerate(2 * math.pi * k / 7 for k in range(7))]; d.ellipse([w * 0.485 - h * 0.11, h * 0.31, w * 0.485 + h * 0.11, h * 0.53], fill=(250, 210, 90))
    return f
MER, MONT, FLEUR = _vue(((90, 170, 220), (250, 226, 190)), (40, 110, 140), 'mer'), _vue(((250, 190, 130), (252, 226, 190)), (80, 120, 74), 'mont'), _vue(((190, 220, 200), (232, 240, 214)), (120, 164, 96), 'fleur')
def _planche(d, w, h):
    """Une planche de petites photos, comme on en colle au mur du labo."""
    from PIL import Image, ImageDraw
    d.rectangle([0, 0, w, h], fill=(246, 246, 242)); O = (MER, FLEUR, MONT); im = d._image
    for k in range(12): x, y = k % 4, k // 4; l, m = int(w * 0.225), int(h * 0.29); t = Image.new('RGB', (l, m)); O[(k * 2 + y) % 3](ImageDraw.Draw(t), l, m); t = t.convert('L').convert('RGB') if k in (2, 5, 11) else t; im.paste(t, (int(w * (0.02 + 0.245 * x)), int(h * (0.03 + 0.325 * y))))
def _programme(d, w, h):
    d.rectangle([0, 0, w, h], fill=(24, 24, 38)); mot(d, w / 2, h * 0.17, h * 0.12, 'SEANCES', (250, 214, 120), 0.18, 0.24)
    for k, (n, t) in enumerate((('NUIT DES TOITS', '14H'), ('LUNE 7', '16H'), ('LE PHARE', '18H'), ('LUNE 7', '21H'))): y = h * (0.37 + 0.17 * k); mot(d, w * 0.36, y, h * 0.075, n, (240, 240, 236), 0.17, 0.2); mot(d, w * 0.85, y, h * 0.085, t, (236, 90, 80), 0.18, 0.2)
def _caisson(texte, fond, encre):
    def f(d, w, h): d.rectangle([0, 0, w, h], fill=fond); mot(d, w / 2, h * 0.74, h * 0.46, texte, encre, 0.19, 0.24)
    return f
def _popcorn(d, w, h):
    R = random.Random(9); d.rectangle([0, 0, w, h], fill=(206, 158, 74))
    for k in range(150): x, y, r = R.uniform(0, w), R.uniform(0, h), w * R.uniform(0.035, 0.065); c = teinte(R, (252, 230, 164), 0.07); d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(int(v * 0.8) for v in c)); d.ellipse([x - r, y - r * 1.15, x + r * 0.7, y + r * 0.6], fill=tuple(int(min(255, v)) for v in c))
def _clap(d, w, h): d.rectangle([0, 0, w, h], fill=(30, 31, 36)); b = (240, 240, 236); e = max(1, int(h * 0.02)); [d.line([(w * 0.04, h * y), (w * 0.96, h * y)], fill=b, width=e) for y in (0.36, 0.68)]; [d.line([(w * x, h * 0.36), (w * x, h * 0.68)], fill=b, width=e) for x in (0.35, 0.66)]; mot(d, w / 2, h * 0.26, h * 0.15, 'LUNE 7', b, 0.17, 0.2); [mot(d, w * x, h * 0.6, h * 0.16, t, b, 0.18, 0.2) for x, t in ((0.2, '3'), (0.5, '12'), (0.81, '2'))]; mot(d, w / 2, h * 0.9, h * 0.13, 'EXT NUIT', b, 0.17, 0.2)
def _raies(d, w, h): d.rectangle([0, 0, w, h], fill=(248, 244, 236)); [d.rectangle([w * (0.06 + 0.25 * k), 0, w * (0.185 + 0.25 * k), h], fill=(196, 32, 42)) for k in range(4)]
# rangées par étagères dans 192 × 320 : l'ordre compte
IMAGES = {'film-nuit': (64, 88, _film_nuit), 'film-lune': (64, 88, _film_lune), 'film-phare': (64, 88, _film_phare), 'planche': (96, 66, _planche), 'programme': (88, 66, _programme), 'mer': (60, 45, MER), 'mont': (60, 45, MONT), 'fleur': (60, 45, FLEUR),
          'popcorn': (44, 44, _popcorn), 'clap': (64, 44, _clap), 'raies': (32, 32, _raies), 'identite': (92, 24, _caisson('IDENTITE', (250, 248, 240), (62, 72, 80))), 'tirages': (92, 24, _caisson('TIRAGES', (238, 158, 48), (30, 31, 35))), 'tickets': (92, 24, _caisson('TICKETS', (250, 236, 200), (176, 26, 36))), 'mais': (92, 24, _caisson('POPCORN', (190, 30, 40), (252, 232, 170)))}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A
    _mur(Q); [Q.tuile(n, feuille(l, h, (240, 238, 230), f) * 1.15, 0.5) for n, (l, h, f) in IMAGES.items()]


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def fut(A, M, N, u, e, S, n=12, bout=None, axe='v'):
    """Un fût couché, pointé vers `v` (ou `u`) : S = [(avance, rayon, matière de la tranche qui part de là)] ; `bout` : la matière du disque final."""
    P = (lambda t, y, r: M(u + r * math.cos(t), y, e + r * math.sin(t))) if axe == 'v' else (lambda t, y, r: M(y, u + r * math.cos(t), e + r * math.sin(t))); D = (lambda t, k: N(math.cos(t), k, math.sin(t))) if axe == 'v' else (lambda t, k: N(k, math.cos(t), math.sin(t)))
    for (y0, r0, m), (y1, r1, _) in zip(S, S[1:]):
        k = (r0 - r1) / max(1e-4, abs(y1 - y0)); k = max(-4.0, min(4.0, k)) * (1 if y1 >= y0 else -1); k = k if y1 != y0 else 6.0 if r0 > r1 else -6.0
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; q = [P(a, y0, r0), P(b, y0, r0), P(b, y1, r1), P(a, y1, r1)]; g = [D(a, k), D(b, k), D(b, k), D(a, k)]; A.face(q, m, D((a + b) / 2, k), normales=[tuple(np.array(v) / np.linalg.norm(v)) for v in g])
    if bout: poly(A, [P(2 * math.pi * i / n, S[-1][0], S[-1][1]) for i in range(n)], bout, D(0, 1e4))
def appareil(A, s, d, z, l, a=0.0, corps='gainage', capot='c-noir', long=0.42, n=12, viseur=True):
    """Un appareil photo de `l` m de large tourné de `a` : le boîtier gainé, son capot, le viseur, les molettes, l'objectif et son verre."""
    M, N = _repere(s, d, z, a); p, h = l * 0.3, l * 0.6; tourne_bloc(A, s, d, z, l, p, h * 0.72, a, corps, faces='fgd'); tourne_bloc(A, s, d, z + h * 0.72, l * 1.0, p, h * 0.28, a, capot, faces='fgdh')
    if viseur: X = [(-0.19, 0), (-0.12, 0.21), (0.12, 0.21), (0.19, 0)]; poly(A, [M(x * l, p * 0.5, h + y * h) for x, y in X], capot, N(0, 1)); [A.face([M(x0 * l, -p * 0.5, h + y0 * h), M(x0 * l, p * 0.5, h + y0 * h), M(x1 * l, p * 0.5, h + y1 * h), M(x1 * l, -p * 0.5, h + y1 * h)], capot, N((y0 - y1), 0, (x1 - x0) * 0.6)) for (x0, y0), (x1, y1) in zip(X, X[1:])]; tourne_bloc(A, *M(0, 0, h * 1.21)[:2], z + h * 1.21, l * 0.13, p * 0.5, h * 0.05, a, 'c-argent', faces='fgdh')
    for x, r in ((-0.36, 0.075), (0.34, 0.06)): c = M(x * l, 0, h); A.tour(*c, [(r * l, 0), (r * l, h * 0.1), (0, h * 0.1)], 'c-argent', 8 if n > 12 else 5)
    y = p * 0.5; f = long * l; fut(A, M, N, 0, h * 0.46, [(y, 0.27 * l, 'c-argent'), (y + 0.05 * l, 0.27 * l, 'c-noir'), (y + 0.05 * l, 0.245 * l, 'c-graphite'), (y + f * 0.55, 0.245 * l, 'c-noir'), (y + f * 0.6, 0.262 * l, 'c-noir'), (y + f, 0.262 * l, 'c-argent'), (y + f, 0.225 * l, 'c-noir'), (y + f * 0.82, 0.17 * l, 'c-verre')], n, 'c-verre')
    poly(A, [M(-0.06 * l + 0.04 * l * math.cos(t), y + f * 0.82 + 0.002, h * 0.46 + 0.07 * l + 0.03 * l * math.sin(t)) for t in (0.3, 1.5, 2.8, 4.0, 5.2)], 'c-reflet', N(0, 1)); A.face([M(0.32 * l, y + 0.002, h * 0.78), M(0.44 * l, y + 0.002, h * 0.78), M(0.44 * l, y + 0.002, h * 0.93), M(0.32 * l, y + 0.002, h * 0.93)], 'c-reflet', N(0, 1))
def objectif(A, s, d, z, r, h, filet='c-rouge', n=12, clair=False):
    """Un objectif debout, verre en l'air : bagues, filet de couleur, lentille creuse."""
    m = 'c-papier' if clair else 'c-noir'; A.tour(s, d, z, [(r * 0.86, 0), (r * 0.86, h * 0.06)], 'c-argent', n); A.tour(s, d, z, [(r * 0.94, h * 0.06), (r * 0.94, h * 0.3)], m, n); A.tour(s, d, z, [(r, h * 0.3), (r, h * 0.62)], 'c-graphite', n); A.tour(s, d, z, [(r * 0.95, h * 0.62), (r * 0.95, h * 0.66)], filet, n); A.tour(s, d, z, [(r * 0.95, h * 0.66), (r * 1.08, h * 0.8), (r * 1.08, h), (r * 0.94, h), (r * 0.8, h * 0.9)], m, n); A.tour(s, d, z + h * 0.9, [(r * 0.8, 0), (r * 0.4, r * 0.14), (0, r * 0.18)], 'c-prune', n)
def trepied(A, s, d, z, h, r=0.3, mat='c-noir', a=0.5, n=5):
    """Trois jambes et leur tête : le haut est à `h`."""
    for k in range(3): t = a + 2 * math.pi * k / 3; c, q = math.cos(t), math.sin(t); tube(A, [(s + 0.03 * c, d + 0.03 * q, z + h - 0.06), (s + r * 0.55 * c, d + r * 0.55 * q, z + h * 0.45)], 0.014, mat, n); tube(A, [(s + r * 0.53 * c, d + r * 0.53 * q, z + h * 0.48), (s + r * c, d + r * q, z + 0.01)], 0.009, 'c-argent', n); tube(A, [(s, d, z + h * 0.5), (s + r * 0.52 * c, d + r * 0.52 * q, z + h * 0.5)], 0.005, mat, 3)
    A.tour(s, d, z + h * 0.45, [(0.012, 0), (0.012, h * 0.55 - 0.05)], mat, 6); A.tour(s, d, z + h - 0.09, [(0.045, 0), (0.045, 0.05), (0.025, 0.09), (0, 0.09)], mat, 8)
def pose(A, nom, s, d, z, l, h, mat='c-noir', a=0.0, penche=0.14, marge=0.0, k=None):
    """Un cadre debout, tourné de `a`, son haut reculé de `penche` × sa hauteur ; `marge` : le passe-partout blanc."""
    M, N = _repere(s, d, z, a); e = 0.022; y = lambda v: 0.05 - penche * v; b = 0.02; Q = lambda x0, x1, z0, z1, o, m, u=None: A.face([M(x0, y(z0) + o, z0), M(x1, y(z0) + o, z0), M(x1, y(z1) + o, z1), M(x0, y(z1) + o, z1)], m, N(0, 1 if o >= 0 else -1, penche), k=u); w = l / 2; Q(-w, w, 0, h, 0.0, mat); Q(-w, w, 0, h, -e, mat)
    if marge: Q(-w + b, w - b, b, h - b, 0.001, 'c-blanc')
    j = b + marge; Q(-w + j, w - j, j, h - j, 0.002, (nom, (0, 0, 1, 1)), k); [A.face([M(x, y(0), 0), M(x, y(h), h), M(x, y(h) - e, h), M(x, y(0) - e, 0)], mat, N(g, 0)) for x, g in ((-w, -1), (w, 1))]; A.face([M(-w, y(h), h), M(w, y(h), h), M(w, y(h) - e, h), M(-w, y(h) - e, h)], mat, (0, 0, 1)); A.face([M(-0.03, y(h * 0.7) - e, h * 0.7), M(0.03, y(h * 0.7) - e, h * 0.7), M(0.03, -penche * h - 0.07, 0), M(-0.03, -penche * h - 0.07, 0)], mat, N(0, -1)); A.face([M(-0.03, y(h * 0.7) - e, h * 0.7), M(0.03, y(h * 0.7) - e, h * 0.7), M(0.03, -penche * h - 0.07, 0), M(-0.03, -penche * h - 0.07, 0)], mat, N(0, 1))
def appareil_geant(A):
    """L'enseigne de vitrine : un appareil de 0,8 m sur son socle."""
    A.bloc(-0.34, 0.34, -0.17, 0.17, 0, 0.06, 'noyer', 'fgdah'); appareil(A, 0, -0.03, 0.06, 0.8, 0.12, 'gainage', 'c-argent', 0.4, 20)
def appareil_pied(A): trepied(A, 0, 0, 0, 1.12, 0.36); appareil(A, 0, 0.0, 1.12, 0.17, 0.35, 'gainage', 'c-noir', 0.85, 12)
def appareils(A):
    """Quatre boîtiers différents, sur des gradins blancs."""
    A.bloc(-0.36, 0.36, -0.17, 0.17, 0, 0.04, 'c-blanc', 'fgdah'); A.bloc(-0.36, 0.36, -0.17, -0.005, 0.04, 0.17, 'c-blanc', 'fgdah')
    for x, y, z, l, a, m, t, f in ((-0.21, 0.08, 0.042, 0.15, 0.3, 'c-cuir', 'c-argent', 0.3), (0.15, 0.075, 0.042, 0.155, -0.2, 'gainage', 'c-noir', 0.5), (-0.13, -0.1, 0.172, 0.14, 0.1, 'c-petrole', 'c-blanc', 0.28), (0.2, -0.1, 0.172, 0.145, -0.35, 'gainage', 'c-argent', 0.42)): appareil(A, x, y, z, l, a, m, t, f, 9)
def objectifs(A):
    """Des objectifs debout, du plus long au plus court, l'un couché."""
    A.bloc(-0.3, 0.3, -0.13, 0.13, 0, 0.025, 'noyer', 'fgdah'); [objectif(A, x, y, 0.026, r, h, m, 9, q) for x, y, r, h, m, q in ((-0.22, -0.03, 0.05, 0.31, 'c-noir', True), (-0.09, -0.05, 0.043, 0.2, 'c-rouge', False), (0.03, -0.03, 0.038, 0.13, 'c-or', False), (0.14, -0.05, 0.046, 0.24, 'c-ambre', False))]; M, N = _repere(0.22, 0.0, 0.066, 0.35); fut(A, M, N, 0, 0, [(-0.05, 0.034, 'c-argent'), (-0.04, 0.036, 'c-noir'), (0.02, 0.036, 'c-graphite'), (0.05, 0.04, 'c-noir'), (0.075, 0.04, 'c-noir'), (0.068, 0.03, 'c-verre')], 10, 'c-prune')
def boite_lumiere(A):
    """La boîte à lumière du studio, sur son pied, tournée vers la rue."""
    trepied(A, 0, -0.12, 0, 1.35, 0.32, 'c-noir', 0.5, 4); a, b = 0.34, 0.09; z = 1.55; y0, y1 = -0.18, 0.12; P = lambda r, y, t: [(-r, y, z - r * 1.25 + t), (r, y, z - r * 1.25 + t), (r, y, z + r * 1.25 + t), (-r, y, z + r * 1.25 + t)]; F, G = P(a, y1, 0), P(b, y0, 0)
    for i in range(4): j = (i + 1) % 4; n = ((0, -0.4, -1), (1, -0.4, 0), (0, -0.4, 1), (-1, -0.4, 0))[i]; A.face([G[i], G[j], F[j], F[i]], 'c-noir', n)
    A.face([(x, y - 0.014, e) for x, y, e in F], 'c-noir', (0, 1, 0)); A.face([(x * 0.89, y - 0.008, z + (e - z) * 0.91) for x, y, e in F], 'lumiere', (0, 1, 0), k=1.7); A.face(G, 'c-noir', (0, -1, 0)); [A.bloc(*q, y1 - 0.012, y1 + 0.004, *r, 'c-noir', 'fgdhb') for q, r in (((-a, a), (z + a * 1.2, z + a * 1.25)), ((-a, a), (z - a * 1.25, z - a * 1.2)))]; A.bloc(-0.06, 0.06, y0 - 0.1, y0, z - 0.08, z + 0.08, 'c-graphite', 'fagdhb')
def parapluie(A):
    """Le flash et son parapluie blanc."""
    trepied(A, 0, 0, 0, 1.3, 0.3, 'c-noir', 0.2, 4); z, n = 1.42, 10; M, N = _repere(0, 0, z, 0.35); P = lambda r, k, y: M(r * math.cos(2 * math.pi * k / n), y, r * math.sin(2 * math.pi * k / n))
    for (r0, y0), (r1, y1) in zip(((0.02, -0.3), (0.26, -0.22)), ((0.26, -0.22), (0.42, -0.04))):
        for k in range(n): q = [P(r0, k, y0), P(r0, k + 1, y0), P(r1, k + 1, y1), P(r1, k, y1)]; t = 2 * math.pi * (k + 0.5) / n; A.face(q, 'c-blanc', N(-math.cos(t) * 0.4, 1, -math.sin(t) * 0.4), k=1.15); A.face(q, 'c-noir', N(math.cos(t) * 0.4, -1, math.sin(t) * 0.4))
    fut(A, M, N, 0, 0, [(-0.32, 0.006, 'c-argent'), (0.12, 0.006, 'c-argent')], 4); fut(A, M, N, 0, -0.05, [(0.16, 0.05, 'c-graphite'), (0.02, 0.05, 'c-noir'), (0.0, 0.062, 'c-noir'), (-0.03, 0.062, 'lumiere')], 9); poly(A, [M(0.055 * math.cos(t), -0.031, -0.05 + 0.055 * math.sin(t)) for t in [2 * math.pi * k / 9 for k in range(9)]], 'lumiere', N(0, -1)); poly(A, [M(0.05 * math.cos(t), 0.161, -0.05 + 0.05 * math.sin(t)) for t in [2 * math.pi * k / 9 for k in range(9)]], 'c-noir', N(0, 1)); tube(A, [(0, 0, 1.28), (0, 0, 1.34)], 0.018, 'c-noir', 6)
def fond_studio(A):
    """Le fond de papier déroulé, un tabouret et son bouquet qui posent."""
    w, y = 0.6, -0.32; S = [(1.86, y), (0.5, y), (0.24, y + 0.03), (0.08, y + 0.13), (0.022, y + 0.32), (0.012, 0.34)]
    for (z0, d0), (z1, d1) in zip(S, S[1:]): A.face([(-w, d1, z1), (w, d1, z1), (w, d0, z0), (-w, d0, z0)], 'c-menthe', (0, z0 - z1, d1 - d0)); A.face([(-w, d1, z1), (w, d1, z1), (w, d0, z0), (-w, d0, z0)], 'c-papier', (0, z1 - z0, d0 - d1))
    M, N = _repere(0, 0, 0, 0); fut(A, M, N, y - 0.025, 1.88, [(-w - 0.04, 0.035, 'c-papier'), (w + 0.04, 0.035, 'c-papier')], 8, 'c-menthe', 'u')
    for g in (-1, 1): x = g * (w + 0.05); A.tour(x, y - 0.025, 0, [(0.012, 0), (0.012, 1.93)], 'c-noir', 5); [tube(A, [(x, y - 0.025, 0.25), (x + u * 0.1, y - 0.025 + v, 0.01)], 0.008, 'c-noir', 3) for u, v in ((0, 0.16), (0, -0.05))]
    A.tour(0.02, 0.05, 0.47, [(0.15, 0), (0.155, 0.02), (0.155, 0.04), (0.145, 0.05), (0, 0.05)], 'noyer', 12); [tube(A, [(0.02 + 0.09 * math.cos(t), 0.05 + 0.09 * math.sin(t), 0.47), (0.02 + 0.15 * math.cos(t), 0.05 + 0.15 * math.sin(t), 0.02)], 0.012, 'noyer', 5) for t in (0.6, 2.2, 3.8, 5.4)]; bouquet(A, 0.02, 0.05, 0.52)
def bouquet(A, s, d, z):
    A.tour(s, d, z, [(0.045, 0), (0.065, 0.08), (0.05, 0.17), (0.035, 0.2), (0.042, 0.22)], 'c-petrole', 10); R = random.Random(6)
    for k in range(9): t = 2.4 * k; r, h = 0.03 + 0.012 * k, 0.4 - 0.011 * k + R.uniform(-0.03, 0.03); x, y = s + r * math.cos(t), d + r * math.sin(t); tube(A, [(s, d, z + 0.2), (x, y, z + h)], 0.004, 'c-feuille', 3); balle(A, x, y, z + h - 0.02, R.uniform(0.026, 0.038), ('c-rose', 'c-citron', 'c-blanc', 'c-orange')[k % 4], 5, 3)
def tirages(A):
    """Un chevalet de labo : la planche de photos, deux tirages devant."""
    for x in (-0.32, 0.32): tube(A, [(x * 1.1, 0.06, 0), (x * 0.86, -0.12, 1.42)], 0.013, 'noyer', 5)
    tube(A, [(0, -0.34, 0), (0, -0.12, 1.38)], 0.012, 'noyer', 4); pose(A, 'planche', 0, 0.0, 0.62, 0.98, 0.7, 'c-blanc', 0, 0.12); A.bloc(-0.42, 0.42, 0.0, 0.09, 0.595, 0.62, 'noyer', 'fgdhba'); pose(A, 'mer', -0.22, 0.14, 0.0, 0.42, 0.33, 'noyer', 0.18, 0.2, 0.03); pose(A, 'mont', 0.24, 0.16, 0.0, 0.36, 0.28, 'c-noir', -0.2, 0.2, 0.03)
def cadres(A):
    """Trois cadres debout, de bois, de noir et d'or."""
    pose(A, 'mont', -0.2, -0.05, 0, 0.46, 0.36, 'noyer', 0.16, 0.16, 0.035); pose(A, 'fleur', 0.2, 0.0, 0, 0.32, 0.25, 'c-noir', -0.15, 0.18, 0.025); pose(A, 'mer', -0.05, 0.12, 0, 0.22, 0.175, 'c-or', 0.05, 0.2)
def albums(A):
    """Des albums empilés, un dernier dressé et ouvert."""
    z = 0.0
    for l, p, h, a, m in ((0.34, 0.27, 0.045, 0.06, 'c-petrole'), (0.33, 0.26, 0.05, -0.08, 'c-cuir'), (0.3, 0.25, 0.04, 0.12, 'c-ambre')): tourne_bloc(A, -0.12, 0, z, l, p, h, a, m, faces='fgdah'); tourne_bloc(A, -0.12, 0.0, z + h * 0.16, l * 0.97, p + 0.004, h * 0.68, a, 'c-papier', faces='fd'); z += h
    M, N = _repere(0.2, 0.0, 0.0, 0)
    for g in (-1, 1): Q = [M(0, -0.06, 0), M(g * 0.17, 0.05, 0), M(g * 0.17, 0.05, 0.24), M(0, -0.06, 0.24)]; A.face(Q, 'c-papier', N(-g * 0.5, 1)); A.face([(x, y - 0.006, e) for x, y, e in Q], 'c-rouge', N(g * 0.5, -1)); f = lambda t, e: M(g * 0.17 * t, -0.06 + 0.11 * t + 0.003, e); A.face([f(0.88, 0.06), f(0.12, 0.06), f(0.12, 0.2), f(0.88, 0.2)] if g < 0 else [f(0.12, 0.06), f(0.88, 0.06), f(0.88, 0.2), f(0.12, 0.2)], ('fleur' if g < 0 else 'mer', (0, 0, 1, 1)), N(-g * 0.5, 1))
def pellicules(A):
    """Des bobines de pellicule 35 mm, leurs boîtes, une amorce qui dépasse."""
    for x, y, m, a in ((-0.17, 0.04, 'c-ambre', 0.3), (-0.08, -0.04, 'c-vert', 1.0), (0.01, 0.05, 'c-petrole', 2.0), (0.1, -0.03, 'c-rouge', 0.6)):
        A.tour(x, y, 0, [(0.026, 0), (0.026, 0.008), (0.023, 0.008)], 'c-noir', 9); A.tour(x, y, 0.008, [(0.023, 0), (0.023, 0.052)], m, 9); A.tour(x, y, 0.06, [(0.023, 0), (0.026, 0), (0.026, 0.008), (0.011, 0.008), (0.011, 0.02), (0, 0.02)], 'c-noir', 9); M, N = _repere(x, y, 0.012, a); [A.face([M(0.0, 0.023, 0), M(0.075, 0.029, 0), M(0.075, 0.029, 0.045), M(0.0, 0.023, 0.045)], 'c-film', N(0, g)) for g in (1, -1)]
    [tourne_bloc(A, x, y, z, 0.05, 0.05, 0.075, a, m, 'c-blanc', bandeau='c-blanc') for x, y, z, a, m in ((0.18, 0.02, 0, 0.2, 'c-ambre'), (0.245, -0.01, 0, -0.1, 'c-petrole'), (0.21, 0.0, 0.075, 0.5, 'c-vert'), (-0.24, -0.04, 0, 0.1, 'c-rouge'))]
def instantanes(A):
    """Deux appareils à tirage immédiat, leurs photos carrées éparses."""
    for x, y, m, a in ((-0.15, -0.03, 'c-menthe', 0.2), (0.13, -0.04, 'c-rose', -0.25)):
        M, N = _repere(x, y, 0, a); tourne_bloc(A, x, y, 0, 0.13, 0.1, 0.05, a, m, 'c-blanc'); tourne_bloc(A, *M(0, -0.015, 0.05)[:2], 0.05, 0.12, 0.07, 0.06, a, 'c-blanc', m); fut(A, M, N, 0.0, 0.08, [(0.02, 0.034, 'c-noir'), (0.05, 0.03, 'c-noir'), (0.045, 0.02, 'c-verre')], 10, 'c-verre'); A.face([M(-0.045, 0.051, 0.018), M(0.045, 0.051, 0.018), M(0.045, 0.051, 0.026), M(-0.045, 0.051, 0.026)], 'c-noir', N(0, 1)); A.face([M(0.03, 0.021, 0.085), M(0.055, 0.021, 0.085), M(0.055, 0.021, 0.105), M(0.03, 0.021, 0.105)], 'c-reflet', N(0, 1))
    for x, y, a, q in ((-0.26, 0.09, 0.3, 'fleur'), (-0.02, 0.1, -0.2, 'mer'), (0.24, 0.1, 0.15, 'mont')): pose(A, q, x, y - 0.03, 0, 0.09, 0.105, 'c-blanc', a, 0.3)
def borne(A):
    """La borne où l'on tire ses photos : écran incliné, fente, bacs de tirages."""
    A.bloc(-0.28, 0.28, -0.2, 0.2, 0.03, 0.86, 'c-ardoise', 'fagd'); A.bloc(-0.25, 0.25, -0.17, 0.17, 0, 0.03, 'c-noir', 'fgda'); A.bloc(-0.3, 0.3, -0.22, 0.24, 0.86, 0.9, 'c-blanc', 'fagdhb'); A.pan(-0.23, 0.23, 0.54, 0.66, 0.203, ('tirages', (0, 0, 1, 1))); A.bloc(-0.16, 0.16, 0.2, 0.3, 0.42, 0.44, 'acier', 'fgdhb'); A.bloc(-0.16, 0.16, 0.203, 0.206, 0.44, 0.47, 'c-noir', 'f'); tourne_bloc(A, 0, 0.25, 0.441, 0.18, 0.12, 0.012, 0.1, 'c-papier'); tourne_bloc(A, 0, -0.1, 0.9, 0.06, 0.05, 0.12, 0, 'c-noir', faces='fagd')
    pose(A, 'planche', 0, 0.0, 0.94, 0.56, 0.4, 'c-noir', 0, 0.3, k=1.3)
def agrandisseur(A):
    """L'agrandisseur du labo argentique."""
    A.bloc(-0.23, 0.23, -0.2, 0.2, 0, 0.03, 'noyer', 'fagdh'); A.plat(-0.13, 0.13, -0.03, 0.15, 0.032, 'c-papier'); A.bloc(-0.02, 0.02, -0.18, -0.14, 0.03, 0.78, 'c-argent', 'fagdh'); A.bloc(-0.04, 0.04, -0.19, 0.0, 0.5, 0.56, 'c-graphite', 'fagdhb'); A.tour(0, 0.05, 0.5, [(0.07, 0), (0.085, 0.03), (0.085, 0.16), (0.06, 0.23), (0.025, 0.25), (0, 0.25)], 'c-noir', 12)
    A.tour(0, 0.05, 0.42, [(0.03, 0), (0.03, 0.02), (0.05, 0.05), (0.07, 0.08)], 'c-noir', 10); poly(A, [(0.03 * math.cos(t), 0.05 + 0.03 * math.sin(t), 0.42) for t in [2 * math.pi * k / 9 for k in range(9)]], 'lumiere', (0, 0, -1)); M, N = _repere(0, 0, 0, 0); fut(A, M, N, -0.09, 0.53, [(0.04, 0.012, 'c-argent'), (0.09, 0.012, 'c-noir'), (0.09, 0.032, 'c-noir'), (0.12, 0.032, 'c-noir')], 9, 'c-noir', 'u')
def ampoule(A, s, d, z, r, n=4, k=2.2):
    """Une ampoule allumée, centrée en (s, d, z)."""
    P = [(s + r * math.cos(2 * math.pi * i / n + 0.4), d + r * math.sin(2 * math.pi * i / n + 0.4), z) for i in range(n)]
    for i in range(n): a, b = P[i], P[(i + 1) % n]; m = ((a[0] + b[0]) / 2 - s, (a[1] + b[1]) / 2 - d); [A.face([a, b, (s, d, z + g * r)], 'lumiere', (*m, g * r * 0.6), k=k) for g in (1, -1)]
def tabouret(A):
    """Le tabouret haut du photographe."""
    A.tour(0, 0, 0.6, [(0.16, 0), (0.18, 0.02), (0.18, 0.06), (0.15, 0.08), (0, 0.085)], 'c-cuir', 13); A.tour(0, 0, 0.04, [(0.018, 0), (0.018, 0.56)], 'c-argent', 7); A.tour(0, 0, 0, [(0.19, 0), (0.19, 0.012), (0.03, 0.04), (0.018, 0.05)], 'acier', 13)
# --- le cinéma
def bobine(A, M, N, u, v, e, r, mat='c-argent', n=15, p=0.03, phase=0.0):
    """Une bobine de film face à `v` : le film, sa jante, le moyeu, cinq rayons ; l'arrière est plein."""
    c = lambda q, k, y, o=0.0: M(u + q * r * math.cos(2 * math.pi * k / n + o), y, e + q * r * math.sin(2 * math.pi * k / n + o))
    for k in range(n): t = 2 * math.pi * (k + 0.5) / n; A.face([c(0.84, k, v + p), c(1, k, v + p), c(1, k + 1, v + p), c(0.84, k + 1, v + p)], mat, N(0, 1)); A.face([c(1, k, v), c(1, k + 1, v), c(1, k + 1, v + p), c(1, k, v + p)], mat, N(math.cos(t), 0, math.sin(t)))
    poly(A, [c(0.86, k, v + p * 0.6) for k in range(n)], 'c-film', N(0, 1)); poly(A, [c(1, k, v) for k in range(n)], mat, N(0, -1)); poly(A, [M(u + 0.24 * r * math.cos(t), v + p, e + 0.24 * r * math.sin(t)) for t in [2 * math.pi * k / 10 for k in range(10)]], mat, N(0, 1)); poly(A, [M(u + 0.07 * r * math.cos(t), v + p + 0.001, e + 0.07 * r * math.sin(t)) for t in [2 * math.pi * k / 6 for k in range(6)]], 'c-noir', N(0, 1))
    for k in range(5): t = phase + 2 * math.pi * k / 5; a, b = math.cos(t), math.sin(t); Q = lambda q, s: M(u + r * (q * a - s * b), v + p, e + r * (q * b + s * a)); A.face([Q(0.2, -0.09), Q(0.86, -0.13), Q(0.86, 0.13), Q(0.2, 0.09)], mat, N(0, 1))
def projecteur(A):
    """Un vieux projecteur de cabine, de profil : deux bobines, la lanterne, l'objectif, son pied."""
    trepied(A, 0, 0, 0, 0.78, 0.34, 'c-noir', 0.52, 4); z = 0.8; M, N = _repere(0, 0, z, 0.0); A.bloc(-0.26, 0.2, -0.09, 0.09, z - 0.02, z + 0.03, 'c-noir', 'fagdhb'); A.bloc(-0.25, 0.02, -0.08, 0.08, z + 0.03, z + 0.29, 'c-petrole', 'fagdh'); A.bloc(0.02, 0.15, -0.065, 0.065, z + 0.03, z + 0.24, 'c-graphite', 'fagdh'); [A.pan(-0.21 + 0.035 * k, -0.195 + 0.035 * k, z + 0.08, z + 0.2, 0.081, 'c-noir') for k in range(5)]; A.pan(-0.25, 0.02, z + 0.235, z + 0.25, 0.0815, 'c-or')
    A.tour(-0.13, 0, z + 0.29, [(0.05, 0), (0.05, 0.08), (0.07, 0.09), (0.07, 0.105), (0, 0.13)], 'c-noir', 10); fut(A, M, N, 0, 0.15, [(0.15, 0.045, 'c-or'), (0.22, 0.045, 'c-noir'), (0.22, 0.055, 'c-or'), (0.31, 0.055, 'c-or'), (0.31, 0.046, 'c-noir'), (0.29, 0.036, 'c-reflet')], 12, 'c-reflet', 'u'); fut(A, M, N, 0.08, 0.14, [(0.065, 0.035, 'c-or'), (0.085, 0.035, 'c-or')], 10, 'c-argent'); fut(A, M, N, 0.08, 0.215, [(0.065, 0.016, 'c-or'), (0.08, 0.016, 'c-or')], 8, 'c-argent')
    tube(A, [(0.08, 0.0, z + 0.22), (0.2, 0.0, z + 0.56)], 0.014, 'c-noir', 5); tube(A, [(-0.2, 0.0, z + 0.1), (-0.36, 0.0, z + 0.02)], 0.014, 'c-noir', 5); bobine(A, M, N, 0.2, 0.012, 0.56, 0.21, 'c-argent', 16, 0.034); bobine(A, M, N, -0.38, 0.012, 0.05, 0.19, 'c-argent', 16, 0.034, 0.6); tube(A, [(0.02, 0.028, z + 0.47), (0.055, 0.028, z + 0.3), (0.085, 0.09, z + 0.255)], 0.003, 'c-film', 3)
def bobines(A):
    """Des boîtes de film empilées, une bobine dressée contre elles."""
    z = 0.0
    for x, r, h, m in ((0.1, 0.19, 0.04, 'c-argent'), (0.12, 0.19, 0.04, 'c-graphite'), (0.09, 0.17, 0.035, 'c-or'), (0.11, 0.17, 0.035, 'c-argent')): A.tour(x, -0.03, z, [(r * 0.98, 0), (r * 0.98, h * 0.5)], m, 14); A.tour(x, -0.03, z, [(r, h * 0.5), (r, h * 0.94), (r * 0.94, h)], m, 14); z += h; poly(A, [(x + r * 0.94 * math.cos(t), -0.03 + r * 0.94 * math.sin(t), z) for t in [2 * math.pi * k / 14 for k in range(14)]], m, (0, 0, 1))
    A.bloc(-0.31, -0.07, -0.05, 0.09, 0, 0.025, 'noyer', 'fagdh'); M, N = _repere(-0.19, 0.0, 0.0, 0.15); bobine(A, M, N, 0, 0, 0.19, 0.17, 'c-argent', 15, 0.034, 0.3)
def clap(A):
    """Un clap de cinéma ouvert, debout sur son chant."""
    l, h, e = 0.42, 0.28, 0.025; y = 0.0; A.bloc(-l / 2, l / 2, y - e, y, 0, h, 'c-noir', 'agdh'); A.pan(-l / 2, l / 2, 0, h, y, ('clap', (0, 0, 1, 1))); b = 0.055
    for a, z in ((0.0, h), (0.33, h + b + 0.004)):
        c, q = math.cos(a), math.sin(a); P = lambda x, w, v: (-l / 2 + x * c - w * q, v, z + x * q + w * c); A.face([P(0, 0, y + 0.004), P(l, 0, y + 0.004), P(l, b, y + 0.004), P(0, b, y + 0.004)], 'c-noir', (0, 1, 0)); A.face([P(0, 0, y - e), P(l, 0, y - e), P(l, b, y - e), P(0, b, y - e)], 'c-noir', (0, -1, 0)); A.face([P(0, b, y - e), P(l, b, y - e), P(l, b, y + 0.004), P(0, b, y + 0.004)], 'c-noir', (-q, 0, c)); A.face([P(l, 0, y - e), P(l, b, y - e), P(l, b, y + 0.004), P(l, 0, y + 0.004)], 'c-noir', (c, 0, q)); A.face([P(0, 0, y - e), P(0, b, y - e), P(0, b, y + 0.004), P(0, 0, y + 0.004)], 'c-noir', (-c, 0, -q)); a and A.face([P(0, 0, y - e), P(l, 0, y - e), P(l, 0, y + 0.004), P(0, 0, y + 0.004)], 'c-noir', (q, 0, -c))
        [A.face([P(0.02 + 0.1 * k, 0, y + 0.006), P(0.065 + 0.1 * k, 0, y + 0.006), P(0.095 + 0.1 * k, b, y + 0.006), P(0.05 + 0.1 * k, b, y + 0.006)], 'c-blanc', (0, 1, 0)) for k in range(4)]
    tourne_bloc(A, 0, -0.06, 0, 0.2, 0.07, 0.05, 0, 'noyer', faces='agdh')
def _grains(A, s, d, z, r, h, n, R, combien):
    """Un tas de popcorn : un dôme peint, des grains qui en dépassent."""
    P = lambda k, q, u: (s + q * r * math.cos(2 * math.pi * k / n), d + q * r * math.sin(2 * math.pi * k / n), z + u * h)
    for k in range(n): t = 2 * math.pi * (k + 0.5) / n; a = 0.12 + 0.1 * (k % 4); A.face([P(k, 1, 0), P(k + 1, 1, 0), P(k + 1, 0.72, 0.62), P(k, 0.72, 0.62)], ('popcorn', (a, 0.1, a + 0.34, 0.5)), (math.cos(t), math.sin(t), 0.9))
    for k in range(0, n, 2): t = 2 * math.pi * (k + 1) / n; A.face([P(k, 0.72, 0.62), P(k + 1, 0.72, 0.62), P(k + 2, 0.72, 0.62), P(0, 0, 1)], ('popcorn', (0.1 * (k % 4), 0.4, 0.1 * (k % 4) + 0.5, 0.95)), (math.cos(t), math.sin(t), 2))
    for _ in range(combien): t, q = R.uniform(0, 6.28), R.uniform(0.1, 0.9); balle(A, s + q * r * math.cos(t), d + q * r * math.sin(t), z + h * (1 - q ** 2) * 0.92 - 0.006, R.uniform(0.014, 0.021), R.choice(('c-mais', 'c-creme', 'c-mais')), 4, 2, R.uniform(0, 1))
def cornet(A, s, d, z, l, h, a, R, combien=7):
    M, N = _repere(s, d, z, a); b, t = l * 0.36, l * 0.5; [A.face([M(*p0, 0), M(*p1, 0), M(*q1, h), M(*q0, h)], ('raies', (0, 0, 1, 1)), N(*n)) for p0, p1, q0, q1, n in (((-b, b), (b, b), (-t, t), (t, t), (0, 1)), ((b, b), (b, -b), (t, t), (t, -t), (1, 0)), ((b, -b), (-b, -b), (t, -t), (-t, -t), (0, -1)), ((-b, -b), (-b, b), (-t, -t), (-t, t), (-1, 0)))]; _grains(A, s, d, z + h * 0.94, l * 0.56, l * 0.42, 8, R, combien)
def cornets(A):
    """Trois cornets de popcorn rayés, quelques grains tombés, un gobelet et sa paille."""
    R = random.Random(8); cornet(A, -0.2, 0.0, 0, 0.17, 0.23, 0.25, R); cornet(A, 0.02, -0.03, 0, 0.2, 0.29, -0.12, R, 9); cornet(A, 0.2, 0.05, 0, 0.13, 0.17, 0.5, R, 5); A.tour(-0.06, 0.11, 0, [(0.032, 0), (0.042, 0.13), (0.045, 0.13), (0.045, 0.142), (0, 0.145)], 'c-rouge', 10); tube(A, [(-0.06, 0.11, 0.14), (-0.045, 0.11, 0.21), (-0.02, 0.12, 0.225)], 0.004, 'c-blanc', 4); [balle(A, x, y, 0, 0.014, 'c-mais', 4, 2, x * 9) for x, y in ((-0.13, 0.13), (0.09, 0.14), (0.13, 0.11), (-0.27, 0.12))]
def machine(A):
    """La machine à popcorn de comptoir : le tas doré derrière ses montants, la marmite, le fronton lumineux."""
    w, p = 0.25, 0.2; A.bloc(-w, w, -p, p, 0, 0.16, 'c-rouge', 'fagdh'); A.pan(-w + 0.02, w - 0.02, 0.03, 0.045, p + 0.002, 'c-or'); A.pan(-w + 0.02, w - 0.02, 0.115, 0.13, p + 0.002, 'c-or'); [A.bloc(x - 0.012, x + 0.012, y - 0.012, y + 0.012, 0.16, 0.64, 'c-argent', 'fagd') for x in (-w + 0.012, w - 0.012) for y in (-p + 0.012, p - 0.012)]
    A.bloc(-w - 0.015, w + 0.015, -p - 0.015, p + 0.015, 0.64, 0.82, 'c-rouge', 'fagdhb'); A.pan(-w, w, 0.665, 0.795, p + 0.018, ('mais', (0, 0, 1, 1)), k=1.35); A.plat(-0.1, 0.1, -0.08, 0.08, 0.638, 'lumiere', haut=False, k=2.0); A.pan(-w + 0.012, w - 0.012, 0.16, 0.64, -p + 0.013, 'c-creme', k=1.1); A.tour(0, -0.02, 0.44, [(0, 0), (0.07, 0.01), (0.08, 0.09), (0.05, 0.11), (0, 0.12)], 'c-argent', 12); tube(A, [(0, -0.02, 0.56), (0, -0.02, 0.64)], 0.01, 'c-noir', 5); tube(A, [(0.07, 0, 0.5), (0.15, 0.03, 0.52)], 0.007, 'c-noir', 4)
    R = random.Random(3); n = 12; a, b = w - 0.03, p - 0.03; P = lambda t, q: (a * q * max(-1, min(1, 1.35 * math.cos(t))), b * q * max(-1, min(1, 1.35 * math.sin(t))))
    for k in range(n):
        t0, t1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; t = (t0 + t1) / 2; H = (0.17, 0.27, 0.36); z = lambda t, i: H[i] + (0.02 * math.sin(3 * t) if i == 1 else 0); u = 0.1 + 0.12 * (k % 4)
        A.face([(*P(t0, 1), z(t0, 0)), (*P(t1, 1), z(t1, 0)), (*P(t1, 0.8), z(t1, 1)), (*P(t0, 0.8), z(t0, 1))], ('popcorn', (u, 0, u + 0.35, 0.45)), (math.cos(t), math.sin(t), 0.4))
    for k in range(0, n, 2): t0, t1, t2 = (2 * math.pi * (k + q) / n for q in (0, 1, 2)); z = lambda t: 0.27 + 0.02 * math.sin(3 * t); u = 0.1 * (k % 5); A.face([(*P(t0, 0.8), z(t0)), (*P(t1, 0.8), z(t1)), (*P(t2, 0.8), z(t2)), (0, 0, 0.36)], ('popcorn', (u, 0.4, u + 0.5, 0.95)), (math.cos(t1) * 0.5, math.sin(t1) * 0.5, 1))
    [balle(A, R.uniform(-0.17, 0.17), R.uniform(0.0, 0.14), R.uniform(0.25, 0.29), R.uniform(0.014, 0.02), R.choice(('c-mais', 'c-creme')), 4, 2, k) for k in range(14)]
def potelets(A):
    """Deux potelets dorés et leur cordon de velours."""
    for x in (-0.46, 0.46): A.tour(x, 0, 0, [(0.15, 0), (0.15, 0.015), (0.05, 0.045), (0.02, 0.06), (0.02, 0.86), (0.04, 0.88), (0.04, 0.9), (0.022, 0.915)], 'c-or', 12); balle(A, x, 0, 0.905, 0.038, 'c-or', 9, 5)
    tube(A, [(0.46 * u, 0.0, 0.84 - 0.26 * (1 - u * u)) for u in (-0.95, -0.72, -0.45, -0.15, 0.15, 0.45, 0.72, 0.95)], 0.024, 'c-rouge', 7)
def fauteuils(A):
    """Deux fauteuils de salle, velours rouge et accoudoirs partagés."""
    for x in (-0.29, 0.29):
        V = lambda u, v, e, x=x: (x + u, v - 0.2 - 0.12 * (e - 0.45), e); gaine(A, [((0, 0, 0.4), 0.21, 0.05), ((0, 0, 0.55), 0.225, 0.065), ((0, 0, 0.85), 0.225, 0.06), ((0, 0, 0.98), 0.19, 0.045), ((0, 0, 1.02), 0.12, 0.02)], 'c-rouge', V, 12, haut=True); W = lambda u, v, e, x=x: (x + u, e - 0.62, 0.42 + v); gaine(A, [((0, 0, 0.45), 0.2, 0.04), ((0, 0, 0.5), 0.225, 0.06), ((0, 0, 0.8), 0.225, 0.06), ((0, 0, 0.88), 0.2, 0.035)], 'c-rouge', W, 12, bas=True, haut=True); A.bloc(x - 0.16, x + 0.16, -0.2, 0.18, 0.3, 0.37, 'c-noir', 'fgda')
    for x in (-0.57, 0, 0.57): A.bloc(x - 0.035, x + 0.035, -0.22, 0.2, 0, 0.6, 'c-sombre', 'fagd'); A.bloc(x - 0.045, x + 0.045, -0.22, 0.24, 0.6, 0.64, 'noyer', 'fagdhb')
def rideau(A):
    """Un pan de rideau rouge retenu par son embrasse, du plafond au sol."""
    n = 9; Z = [(2.3, -0.3, 0.3, 0.045), (1.55, -0.29, 0.17, 0.045), (1.02, -0.28, -0.1, 0.032), (0.9, -0.28, -0.11, 0.032), (0.4, -0.29, 0.0, 0.045), (0.01, -0.3, 0.05, 0.05)]; P = lambda i, k: (Z[i][1] + (Z[i][2] - Z[i][1]) * k / (2 * n), Z[i][3] * (1 if k % 2 else -1), Z[i][0])
    for i in range(len(Z) - 1):
        for k in range(2 * n): a, b, c, e = P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k); v = np.cross(np.array(b) - a, np.array(e) - a); v = v if v[1] > 0 else -v; m = 'c-rouge' if k % 2 == 0 else 'c-bordeaux'; A.face([e, c, b, a], m, tuple(v))
    A.bloc(-0.29, -0.09, -0.042, 0.042, 0.925, 0.995, 'c-or', 'fagdhb'); A.bloc(-0.32, 0.32, -0.05, 0.05, 2.3, 2.36, 'c-or', 'fagdhb')
def porte_affiche(nom, mat='c-or'):
    """Une affiche dans son caisson lumineux, sur pied."""
    def f(A): A.bloc(-0.32, 0.32, -0.14, 0.14, 0, 0.05, 'c-noir', 'fagdh'); A.bloc(-0.35, 0.35, -0.045, 0.045, 0.05, 1.03, mat, 'fagdh'); A.pan(-0.31, 0.31, 0.11, 0.97, 0.047, (nom, (0, 0, 1, 1)), k=1.4)
    return f
def etoile(A):
    """Une étoile dorée bordée d'ampoules, sur son socle."""
    A.tour(0, 0, 0, [(0.17, 0), (0.17, 0.04), (0.03, 0.07), (0.03, 0.16)], 'c-noir', 12); z, y = 0.52, 0.05; R0, r0 = 0.4, 0.17; P = [((R0 if k % 2 == 0 else r0) * math.sin(math.pi * k / 5), (R0 if k % 2 == 0 else r0) * math.cos(math.pi * k / 5)) for k in range(10)]
    for k in range(10): (x0, e0), (x1, e1) = P[k], P[(k + 1) % 10]; t = math.pi * (k + 0.5) / 5; [A.face([(0, g * (y + 0.05), z), (x0, g * y, z + e0), (x1, g * y, z + e1)], 'c-or' if k % 2 else 'c-citron', (math.sin(t) * 0.3, g, math.cos(t) * 0.3)) for g in (1, -1)]; A.face([(x0, -y, z + e0), (x0, y, z + e0), (x1, y, z + e1), (x1, -y, z + e1)], 'c-rouge', (e0 - e1, 0, x1 - x0) if (e0 - e1) * (x0 + x1) + (x1 - x0) * (e0 + e1) > 0 else (e1 - e0, 0, x0 - x1))
    for k in range(10):
        (x0, e0), (x1, e1) = P[k], P[(k + 1) % 10]
        for q in (0.0, 0.5): x, e = (x0 + (x1 - x0) * q) * 0.93, (e0 + (e1 - e0) * q) * 0.93; ampoule(A, x, y + 0.008, z + e, 0.02)
def plante(A):
    """Un pot noir, de longues feuilles dressées."""
    A.tour(0, 0, 0, [(0.13, 0), (0.16, 0.32), (0.14, 0.32), (0.13, 0.28), (0, 0.28)], 'c-graphite', 12); R = random.Random(4)
    for k in range(11): t = 2.4 * k; c, q = math.cos(t), math.sin(t); r, h, l = 0.02 + 0.008 * k, R.uniform(0.75, 1.2), 0.035; f = R.uniform(0.08, 0.2); B, D, E = (r * c, r * q, 0.28), ((r + f * 0.4) * c, (r + f * 0.4) * q, h * 0.68), ((r + f) * c, (r + f) * q, h); [A.face([(B[0] - l * 0.6 * q, B[1] + l * 0.6 * c, B[2]), (B[0] + l * 0.6 * q, B[1] - l * 0.6 * c, B[2]), (D[0] + l * q, D[1] - l * c, D[2]), (D[0] - l * q, D[1] + l * c, D[2])], m, (g * c, g * q, 0.2)) for g, m in ((1, 'c-feuille'), (-1, 'c-vert'))]; [A.face([(D[0] - l * q, D[1] + l * c, D[2]), (D[0] + l * q, D[1] - l * c, D[2]), E], m, (g * c, g * q, 0.3)) for g, m in ((1, 'c-feuille'), (-1, 'c-vert'))]
def caisson(nom, m):
    """Un caisson lumineux à deux faces, pendu au plafond (à poser à z = 2,25)."""
    def f(A): A.bloc(-0.46, 0.46, -0.04, 0.04, 0, 0.25, m, 'gdhb'); A.pan(-0.46, 0.46, 0, 0.25, 0.04, (nom, (0, 0, 1, 1)), k=1.5); A.pan(-0.46, 0.46, 0, 0.25, -0.04, m, dos=True); [A.tour(x, 0, 0.25, [(0.004, 0), (0.004, HAUT - 2.5)], 'c-noir', 3) for x in (-0.36, 0.36)]
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def spots(A):
    """Un rail et ses trois projecteurs de théâtre."""
    A.bloc(-0.6, 0.6, -0.018, 0.018, 0.4, 0.44, 'c-noir', 'fagdhb'); [A.tour(x, 0, 0.44, [(0.006, 0), (0.006, HAUT - 2.59)], 'c-noir', 3) for x in (-0.5, 0.5)]
    for x, a in ((-0.42, 0.35), (0.0, -0.1), (0.42, -0.4)):
        c, q = math.cos(a), math.sin(a); B = lambda t, r, h: (x + r * math.cos(t) * c - h * q, r * math.sin(t), 0.33 + r * math.cos(t) * q + h * c)
        for k in range(9): t0, t1 = 2 * math.pi * k / 9, 2 * math.pi * (k + 1) / 9; t = (t0 + t1) / 2; A.face([B(t0, 0.075, -0.2), B(t1, 0.075, -0.2), B(t1, 0.05, 0.04), B(t0, 0.05, 0.04)], 'c-graphite', (math.cos(t) * c, math.sin(t), math.cos(t) * q))
        poly(A, [B(2 * math.pi * k / 9, 0.069, -0.19) for k in range(9)], 'lumiere', (q, 0, -c)); poly(A, [B(2 * math.pi * k / 9, 0.05, 0.04) for k in range(9)], 'c-graphite', (-q, 0, c)); A.bloc(x - 0.012, x + 0.012, -0.012, 0.012, 0.35, 0.41, 'c-noir', 'fagd')
def lustre(A):
    """Un cercle doré et ses ampoules de fronton."""
    n = 12; r = 0.34; q = lambda k, r, z: (r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z)
    for k in range(n): t = 2 * math.pi * (k + 0.5) / n; [A.face([q(k, r, 0.3), q(k + 1, r, 0.3), q(k + 1, r, 0.4), q(k, r, 0.4)], m, (g * math.cos(t), g * math.sin(t), 0)) for g, m in ((1, 'c-or'), (-1, 'c-creme'))]; ampoule(A, r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), 0.268, 0.04, 6)
    [tube(A, [q(k, r, 0.38), (0, 0, 0.62)], 0.004, 'c-or', 3) for k in (0, 4, 8)]; A.tour(0, 0, 0.6, [(0.008, 0), (0.008, HAUT - 2.75)], 'c-or', 4)


PIECES = {
    'appareil-geant': appareil_geant, 'appareil-pied': appareil_pied, 'appareils': appareils, 'objectifs': objectifs, 'boite-lumiere': boite_lumiere, 'parapluie': parapluie, 'fond-studio': fond_studio, 'tirages': tirages, 'cadres': cadres, 'albums': albums, 'pellicules': pellicules, 'instantanes': instantanes, 'borne': borne, 'agrandisseur': agrandisseur, 'tabouret': tabouret,
    'projecteur': projecteur, 'bobines': bobines, 'clap': clap, 'cornets': cornets, 'machine': machine, 'potelets': potelets, 'fauteuils': fauteuils, 'rideau': rideau, 'affiche-nuit': porte_affiche('film-nuit'), 'affiche-lune': porte_affiche('film-lune', 'c-noir'), 'affiche-phare': porte_affiche('film-phare'), 'etoile': etoile, 'plante': plante,
    'cube-blanc': cube('c-blanc', 0.46, 0.4), 'cube-ambre': cube('c-ambre', 0.46, 0.28), 'cube-noir': cube('c-noir', 0.46, 0.3, 'c-or'), 'cube-rouge': cube('c-rouge', 0.46, 0.44, 'c-or'), 'caisson-identite': caisson('identite', 'c-ardoise'), 'caisson-tirages': caisson('tirages', 'c-ambre'), 'caisson-tickets': caisson('tickets', 'c-or'),
    'cadre-mer': K.tableau('mer', 0.48, 0.36, 'c-noir'), 'cadre-mont': K.tableau('mont', 0.48, 0.36, 'noyer'), 'mur-nuit': K.tableau('film-nuit', 0.36, 0.5, 'c-or', 1.2), 'mur-phare': K.tableau('film-phare', 0.36, 0.5, 'c-or', 1.2), 'programme': K.tableau('programme', 0.56, 0.42, 'c-or', 1.3), 'caisse': K.caisse('c-noir', 'c-gris'), 'spots': spots, 'lustre': lustre}


SIEGES = {'tabouret': None, 'fauteuils': 0}
MURALES = ('cadre-mer', 'cadre-mont', 'mur-nuit', 'mur-phare', 'programme')
# la boutique modèle, 10,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    ('appareil-geant', 0.7, -0.45, SOL), ('appareil-pied', 1.7, -0.5, SOL), ('appareils', 2.6, -0.45, SOL), ('objectifs', 3.4, -0.4, SOL), ('boite-lumiere', 4.2, -0.55, SOL), ('parapluie', 5.15, -0.5, SOL), ('projecteur', 6.3, -0.5, SOL), ('bobines', 7.2, -0.45, SOL), ('clap', 7.95, -0.45, SOL), ('cornets', 8.65, -0.42, SOL), ('potelets', 9.65, -0.45, SOL),
    ('fond-studio', 0.85, -1.5, SOL), ('tirages', 2.15, -1.4, SOL), ('cadres', 3.1, -1.2, SOL), ('albums', 3.95, -1.25, SOL), ('pellicules', 4.7, -1.2, SOL), ('instantanes', 5.5, -1.2, SOL), ('fauteuils', 6.75, -1.3, SOL), ('rideau', 7.9, -1.35, SOL), ('affiche-nuit', 8.7, -1.2, SOL), ('affiche-lune', 9.75, -1.25, SOL), ('borne', 0.6, -2.45, SOL), ('agrandisseur', 7.15, -2.25, C), ('tabouret', 1.5, -2.35, SOL),
    ('machine', 6.45, -2.25, C), ('affiche-phare', 9.75, -1.8, SOL), ('etoile', 8.3, -2.3, SOL), ('plante', 9.8, -2.45, SOL), ('cube-blanc', 2.4, -2.3, SOL), ('cube-ambre', 3.1, -1.9, SOL), ('cube-noir', 3.8, -1.9, SOL), ('cube-rouge', 4.6, -1.9, SOL), ('caisson-identite', 0.9, -0.95, 2.25), ('caisson-tirages', 2.6, -0.95, 2.25), ('caisson-tickets', 4.6, -0.95, 2.25),
    ('cadre-mer', 0.8, FOND, 1.9), ('cadre-mont', 2.0, FOND, 1.9), ('mur-nuit', 3.2, FOND, 1.9), ('mur-phare', 4.2, FOND, 1.9), ('programme', 0.09, -1.5, 1.9, 90), ('caisse', 5.45, -2.25, C), ('spots', 3.7, -1.7, 2.15), ('lustre', 6.9, -1.6, 2.15)]


# ---------------------------------------------------------------- l'adresse
def comptoir(A, a, b, style):
    """Le comptoir, à 2 m de la vitre : studio, blanc et sa bande de film ; cinéma, panneaux rouges entre des montants dorés, un filet de lumière sous le dessus."""
    A.part = 'comptoir'; d, f, z = -2.0, -2.5, C; m, t = {'studio': ('c-blanc', 'noyer'), 'cinema': ('c-bordeaux', 'c-noir')}[style]; A.pan(a, b, SOL, SOL + 0.07, d - 0.04, 'c-noir'); [A.joue(x, f, d, SOL, z - 0.04, m, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z - 0.04, f, m, 1.5, dos=True); A.pan(a, b, SOL + 0.07, z - 0.04, d, m, 0.7); A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.05, z - 0.04, z, t, 'fgdhab', 0.8)
    if style == 'studio':
        A.pan(a, b, SOL + 0.36, SOL + 0.72, d + 0.002, 'c-noir'); n = max(3, round((b - a) / 0.44)); w = (b - a) / n
        for k in range(n): x = a + w * k; A.pan(x + 0.03, x + w - 0.03, SOL + 0.42, SOL + 0.66, d + 0.004, (('mer', 'fleur', 'mont')[k % 3], (0, 0, 1, 1))); [A.pan(x + w * (j + 0.3) / 4, x + w * (j + 0.7) / 4, SOL + e, SOL + e + 0.02, d + 0.004, 'c-blanc') for j in range(4) for e in (0.378, 0.682)]
    else:
        n = max(2, round((b - a) / 0.55)); w = (b - a) / n; [A.bloc(a + w * k + 0.06, a + w * (k + 1) - 0.06, d, d + 0.02, SOL + 0.16, z - 0.18, 'c-rouge', 'fgdhb') for k in range(n)]; [A.bloc(max(a, a + w * k - 0.02), min(b, a + w * k + 0.02), d, d + 0.03, SOL + 0.07, z - 0.04, 'c-or', 'fgd') for k in range(n + 1)]; A.pan(a, b, z - 0.075, z - 0.045, d + 0.004, 'lumiere', k=1.8)
def salle(A, style='studio', comptoirs=(), depart=0.0, ton=None, bas=None, prof=PROF, haut=HAUT, meubles=True):
    """La salle, dans l'un des deux `STYLES`. `comptoirs` [(s0, s1)] : façade à 2 m de la vitre, dessus à `COMPTOIR` ; `depart` (m) : où commence le mur peint, lu en aller et retour."""
    K.coque(A, sys.modules[__name__], STYLES[style], depart, ton, bas, prof, haut, plafond='c-nuit' if style == 'cinema' else 'c-blanc')
    with A.dedans(): [comptoir(A, a, b, style) for a, b in comptoirs]
def poser(A, liste): K.poser(A, PIECES, liste)
SALLE = dict(style='studio', comptoirs=((5.2, 7.6),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE); K.devanture_modele(A, L, 'c-graphite'); A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # la photo : appareil géant et objectifs en vitrine, mur d'appareils au fond
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='studio', comptoirs=((2.5, 4.1),), depart=0.0), pieces=[
        ('caisse', 2.85, -2.25, C), ('pellicules', 3.7, -2.2, C), ('tabouret', 1.9, -1.7, SOL), ('parapluie', 0.75, -1.6, SOL), ('cube-ambre', 0.7, -0.5, SOL), ('appareil-geant', 0.7, -0.5, SOL + 0.28), ('cube-blanc', 1.6, -0.5, SOL), ('appareils', 1.6, -0.5, SOL + 0.4), ('cube-ambre', 2.5, -0.5, SOL), ('objectifs', 2.5, -0.5, SOL + 0.28), ('cadre-mer', 0.09, -1.7, 1.75, 90), ('spots', 1.3, -1.6, 2.15), ('spots', 3.4, -1.6, 2.15)]),
    # le cinéma : projecteur, affiches, étoile, popcorn au comptoir, fauteuils
    'large': dict(largeur=10.4, porte=(4.6, 5.8), salle=dict(style='cinema', comptoirs=((4.4, 6.3),), depart=0.0), lampes=[(s, -0.8, 2.6, 1.05) for s in (1.1, 3.2, 5.2, 7.3, 9.4)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 4.4, 7.2, 9.4)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.2, 5.4, 7.6, 9.6)], pieces=[
        ('caisse', 4.9, -2.25, C), ('machine', 5.9, -2.25, C), ('affiche-nuit', 0.55, -0.55, SOL), ('projecteur', 1.75, -0.52, SOL), ('cube-noir', 2.8, -0.52, SOL), ('bobines', 2.8, -0.52, SOL + 0.3), ('affiche-lune', 3.75, -0.55, SOL), ('cube-rouge', 6.5, -0.52, SOL), ('cornets', 6.5, -0.52, SOL + 0.44), ('etoile', 7.5, -0.5, SOL), ('affiche-phare', 8.5, -0.55, SOL), ('rideau', 9.7, -0.6, SOL),
        ('fauteuils', 2.0, -1.8, SOL), ('potelets', 8.0, -1.7, SOL), ('mur-nuit', 0.09, -1.6, 1.8, 90), ('programme', 10.31, -1.6, 1.8, -90), ('caisson-tickets', 5.2, -0.95, 2.25), ('lustre', 2.0, -1.6, 2.15), ('lustre', 8.4, -1.6, 2.15)]),
}
