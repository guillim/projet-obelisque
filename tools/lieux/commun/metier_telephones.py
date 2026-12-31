"""T1062 (docs/lieux/devantures-hd.md, « Les téléphones et les télévisions ») : le dedans des boutiques d'écrans, sans marque ni prix ; tous les fonds d'écran sont dessinés par nous.

Même contrat que `metier_agence.py`, outils de `commerce_pres.py`. Deux styles sortent du même atlas : 'boutique' (blanc et chêne clair, mur de coques de couleur, niches éclairées, tables à téléphones ;
il sert aussi au réparateur) et 'ecrans' (anthracite, mur de télévisions allumées, enceintes, machines à laver, ordinateurs)."""
import math, random, sys

import numpy as np

import enseignes_rue as ER
import commerce_pres as K
import metier_cafe as CA
from commerce_pres import balle, tourne_bloc, tuile, tube
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import deux, image

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'telephones', 9.6, 3.0, 2.95, 0.68, (1.02, 1.0, 0.97)    # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.05) for s in (1.1, 3.4, 5.8, 8.4)] + [(s, -1.7, 2.6, 1.0) for s in (1.5, 4.7, 8.0)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.3, 5.9, 8.6)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'boutique': dict(mur=(0.0, 4.6), ton='c-blanc', bas='c-perle', sol='resine', dalle=0.9, filet='chene'), 'ecrans': dict(mur=(4.6, 8.28), ton='c-ardoise', bas='c-nuit', sol='moquette', dalle=0.5, filet='c-cyan')}
COMPTOIR, HAUTEUR = 0.98, HAUT - SOL                                                # dessus du comptoir, depuis le sol de la salle
C, FOND = SOL + COMPTOIR, -PROF + 0.03

MATIERES = {
    'resine': ((206, 208, 208), 'pierre', 0.06, 0.4, 0.0, 4), 'moquette': ((74, 80, 90), 'toile', 0.16, 0.9, 0.0, 9), 'chene': ((206, 170, 124), 'bois', 0.22, 0.55, 0.0, 6),
    'acier': ((184, 188, 194), 'brosse', 0.1, 0.45, 0.5, 3), 'tissu': ((62, 66, 74), 'toile', 0.2, 0.9, 0.0, 8), 'liege': ((120, 128, 138), 'toile', 0.12, 0.8, 0.0, 5)}
COULEURS = {
    'lumiere': (250, 250, 255), 'c-blanc': (246, 247, 247), 'c-noir': (24, 25, 29, 0.35), 'c-gris': (150, 154, 160), 'c-perle': (224, 228, 230), 'c-ardoise': (58, 64, 76), 'c-nuit': (34, 38, 48), 'c-turquoise': (30, 172, 176, 0.5),
    'c-corail': (244, 106, 86, 0.5), 'c-soleil': (250, 200, 66, 0.5), 'c-violet': (126, 92, 190, 0.5), 'c-rose': (244, 160, 186, 0.5), 'c-ciel': (132, 186, 232, 0.5), 'c-menthe': (156, 216, 190, 0.5), 'c-marine': (36, 56, 110, 0.5), 'c-rouge': (206, 44, 48, 0.4),
    'c-argent': (206, 210, 214, 0.25), 'c-graphite': (76, 78, 84, 0.3), 'c-or': (226, 200, 164, 0.3), 'c-cyan': (90, 220, 236), 'c-verre': (188, 214, 226, 0.2), 'c-tambour': (120, 126, 134, 0.3), 'c-kraft': (204, 172, 126), 'c-tapis': (36, 104, 150, 0.8),
    'c-vert': (70, 164, 96, 0.5), 'c-orange': (240, 132, 50, 0.5), 'c-circuit': (32, 110, 84, 0.5), 'c-creme': (238, 230, 214), 'c-cuivre': (206, 130, 92, 0.3), 'c-brume': (196, 206, 214), 'c-prune': (92, 52, 96), 'c-olive': (120, 130, 80)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 704, 576),))
VIFS = ((30, 172, 176), (244, 106, 86), (250, 200, 66), (126, 92, 190), (244, 160, 186), (132, 186, 232), (156, 216, 190), (36, 56, 110), (240, 240, 240), (40, 42, 48))


# ---------------------------------------------------------------- le mur du fond
def _degrade(p, x0, x1, y0, y1, haut, bas, e, g=1.5, n=14):
    for k in range(n): t = (k + 0.5) / n; p.boite(x0, x1, y0 + (y1 - y0) * k / n, y0 + (y1 - y0) * (k + 1) / n, e, tuple(b + (h - b) * t for h, b in zip(haut, bas)), g)
def _paysage(p, x0, x1, y0, y1, k, e, g=1.5):
    """Un paysage inventé sur un écran de télévision : mer, montagne, prairie, ville de nuit."""
    ciel = (((250, 176, 120), (250, 226, 170)), ((70, 130, 210), (200, 226, 246)), ((110, 190, 240), (236, 246, 240)), ((24, 26, 66), (120, 70, 130)))[k % 4]; w, h = x1 - x0, y1 - y0; _degrade(p, x0, x1, y0, y1, *ciel, e, g)
    if k % 4 == 0: p.boite(x0, x1, y0, y0 + h * 0.36, e + 0.001, (36, 110, 150), g); p.boule(x0 + w * 0.64, y0 + h * 0.44, h * 0.13, h * 0.13, e + 0.001, (255, 244, 200), p=0.001, g=1.8); [p.boite(x0 + w * a, x0 + w * (a + 0.12), y0 + h * b, y0 + h * b + 0.012, e + 0.003, (250, 210, 160), g) for a, b in ((0.58, 0.27), (0.6, 0.18), (0.56, 0.1))]
    elif k % 4 == 1: [p.tour(x0 + w * a, y0, [(0, h * r), (h * r * 1.1, 0)], e + 0.001, c, g) for a, r, c in ((0.3, 0.5, (90, 110, 150)), (0.62, 0.66, (70, 92, 136)), (0.84, 0.36, (52, 74, 116)))]; p.boite(x0, x1, y0, y0 + h * 0.16, e + 0.002, (50, 110, 80), g)
    elif k % 4 == 2: p.boite(x0, x1, y0, y0 + h * 0.4, e + 0.001, (110, 176, 70), g); [p.boule(x0 + w * a, y0 + h * 0.36, w * 0.09, h * 0.17, e + 0.002, (56, 120, 60), p=0.001, g=g) for a in (0.2, 0.3, 0.78)]; [p.boule(x0 + w * a, y0 + h * b, 0.015, 0.015, e + 0.003, (250, 226, 90), p=0.001, g=1.8) for a, b in ((0.12, 0.1), (0.36, 0.2), (0.5, 0.08), (0.64, 0.24), (0.88, 0.12))]
    else: [p.boite(x0 + w * (0.1 * i), x0 + w * (0.1 * i + 0.09), y0, y0 + h * q, e + 0.001, (22, 24, 48), g) for i, q in enumerate((0.3, 0.5, 0.36, 0.62, 0.44, 0.7, 0.34, 0.56, 0.4, 0.5))]; [p.boite(x0 + w * (0.1 * i + 0.02 + 0.03 * j), x0 + w * (0.1 * i + 0.035 + 0.03 * j), y0 + h * (0.06 + 0.1 * q), y0 + h * (0.1 + 0.1 * q), e + 0.002, (255, 220, 130), 1.7) for i in range(10) for j in range(2) for q in range(3) if (i * 5 + j * 3 + q) % 3]
def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (240, 242, 242)); R = random.Random(29)
    # 1. la boutique : mur de coques, niches de chêne éclairées, écran d'accueil, accessoires
    def niche(x0, x1, y0, y1, c=(228, 200, 160)): p.boite(x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, 0.08, (206, 170, 124)); z, X, Y = p._zone(x0, x1, y0, y1); p.e[z] = 0.0; p.c[z] = lin(c); p.g[z] = 1.05; p.boite(x0, x1, y1 - 0.02, y1, 0.03, (255, 250, 236), 1.8)
    p.boite(0.08, 1.5, 0.55, 2.3, 0.03, (30, 34, 42))                                 # les coques, sur fond sombre
    for i in range(8):
        for k in range(12):
            if R.random() < 0.05: continue
            x, y = 0.12 + 0.114 * k, 0.6 + 0.21 * i; c = teinte(R, VIFS[(k + 2 * i + R.randrange(2)) % 10], 0.08); p.boite(x + 0.012, x + 0.092, y, y + 0.17, 0.055, c); p.boite(x + 0.022, x + 0.046, y + 0.125, y + 0.155, 0.062, tuple(v * 0.45 for v in c)); (i + k) % 3 == 0 and p.boule(x + 0.055, y + 0.065, 0.022, 0.022, 0.06, VIFS[(k + i + 4) % 9]); p.boite(x + 0.045, x + 0.059, y + 0.172, y + 0.186, 0.08, (200, 204, 210))
    p.boite(0.08, 1.5, 0.12, 0.5, 0.06, (206, 170, 124)); [p.boite(a, a + 0.005, 0.12, 0.5, 0.07, (150, 118, 80)) for a in (0.55, 1.02)]
    for i, y in enumerate((0.42, 0.88, 1.34, 1.8)):                                   # les casques et les enceintes, dans quatre niches
        niche(1.68, 2.68, y, y + 0.38); x = 1.8
        while x < 2.58:
            c = teinte(R, VIFS[R.randrange(10)], 0.06); g = (i + int(x * 7)) % 3
            if g == 0: p.boule(x + 0.03, y + 0.19, 0.095, 0.12, 0.05, c); p.boule(x + 0.03, y + 0.16, 0.074, 0.108, 0.1, (222, 194, 154), p=0.001); [p.boule(x + 0.03 + q * 0.085, y + 0.11, 0.032, 0.055, 0.12, c) for q in (-1, 1)]; p.boite(x + 0.02, x + 0.04, y, y + 0.08, 0.05, (240, 240, 240)); x += 0.27
            elif g == 1: p.boite(x - 0.05, x + 0.06, y, y + 0.26, 0.08, tuple(v * 0.5 for v in c)); p.boule(x + 0.005, y + 0.08, 0.042, 0.042, 0.1, (28, 30, 34)); p.boule(x + 0.005, y + 0.19, 0.028, 0.028, 0.1, (28, 30, 34)); x += 0.19
            else: q = R.uniform(0.11, 0.16); p.boite(x - 0.05, x - 0.05 + q, y, y + 0.17, 0.07, (246, 246, 246)); p.boite(x - 0.03, x - 0.07 + q, y + 0.04, y + 0.15, 0.075, c); x += q + 0.05
    p.boite(1.65, 2.71, 0.12, 0.36, 0.06, (206, 170, 124))
    p.boite(2.86, 3.78, 0.5, 2.3, 0.07, (24, 25, 29)); _degrade(p, 2.89, 3.75, 0.53, 2.27, (28, 100, 190), (246, 130, 120), 0.075, 1.45, 30)      # le grand écran : une vague et un téléphone
    for k in range(4): p.boule(3.12 + 0.133 * k, 0.68 + 0.06 * (k % 2), 0.22, 0.2, 0.076, ((250, 200, 90), (244, 106, 86), (126, 92, 190), (30, 172, 176))[k], p=0.0, g=1.4)
    p.boite(2.86, 3.78, 0.42, 0.53, 0.082, (24, 25, 29)); p.boite(3.12, 3.52, 0.92, 1.86, 0.085, (24, 25, 29)); _degrade(p, 3.14, 3.5, 0.95, 1.83, (90, 220, 236), (126, 92, 190), 0.09, 1.6); [p.boite(3.175 + 0.08 * k, 3.225 + 0.08 * k, 1.05 + 0.13 * i, 1.115 + 0.13 * i, 0.095, VIFS[(k * 3 + i) % 9], 1.5) for i in range(4) for k in range(4)]; p.boite(3.27, 3.37, 1.785, 1.805, 0.095, (24, 25, 29))
    p.boite(3.92, 4.54, 0.4, 2.3, 0.03, (214, 218, 220))                              # chargeurs, écouteurs, câbles, sur broches
    for i in range(9):
        for k in range(5):
            x, y = 3.95 + 0.118 * k, 0.45 + 0.205 * i; c = VIFS[(i // 2 * 3 + k // 2) % 9]; p.boite(x, x + 0.095, y, y + 0.165, 0.05, (250, 250, 250)); p.boite(x, x + 0.095, y + 0.125, y + 0.165, 0.053, c); g = i % 3
            if g == 0: p.boule(x + 0.047, y + 0.065, 0.032, 0.032, 0.06, (60, 62, 70)); p.boule(x + 0.047, y + 0.065, 0.018, 0.018, 0.061, (250, 250, 250))
            elif g == 1: p.boite(x + 0.025, x + 0.07, y + 0.03, y + 0.1, 0.07, (60, 62, 70))
            else: [p.boule(x + q, y + 0.07, 0.014, 0.02, 0.065, (60, 62, 70)) for q in (0.03, 0.065)]
    p.boite(0, 4.6, 2.36, 2.64, 0.12, (246, 247, 247)); p.boite(0, 4.6, 2.345, 2.37, 0.13, (255, 250, 240), 1.7); p.boite(0, 4.6, 0, 0.1, 0.05, (196, 200, 204)); [p.boite(0.2 + 0.38 * k, 0.2 + 0.38 * k + 0.22, 2.47, 2.53, 0.13, VIFS[k % 7]) for k in range(12)]
    # 2. les écrans : anthracite, télévisions allumées sur trois rangs, enceintes et machines dessous
    a = 4.6; p.boite(a, MUR, 0, HAUTEUR, 0.0, (58, 64, 76)); [p.boite(a, MUR, 0.1 * k, 0.1 * k + 0.012, 0.0, (40, 44, 54)) for k in range(27)]
    for k, (x0, y0, w) in enumerate(((4.68, 1.52, 1.3), (6.06, 1.52, 1.3), (7.44, 1.52, 0.78), (4.68, 1.02, 0.78), (5.54, 1.02, 0.78), (6.4, 1.02, 0.78), (7.26, 0.98, 0.96))):
        h = {1.3: 0.74, 0.96: 0.5}.get(w, 0.44); p.boite(x0, x0 + w, y0, y0 + h, 0.08, (18, 19, 22)); _paysage(p, x0 + 0.02, x0 + w - 0.02, y0 + 0.025, y0 + h - 0.018, (0, 1, 2, 3, 2, 0, 1)[k], 0.082, 1.5)
    p.boite(a, MUR, 0.9, 0.94, 0.16, (24, 26, 32)); p.boite(a, MUR, 0.89, 0.9, 0.15, (90, 220, 236), 1.7)
    for k in range(6):                                                                # machines à laver et enceintes, tour à tour
        x = a + 0.04 + 0.614 * k; c = (242, 243, 244) if k % 4 != 2 else (150, 154, 160)
        if k % 3 != 2: p.boite(x, x + 0.57, 0.05, 0.86, 0.1, c); p.boite(x + 0.02, x + 0.55, 0.72, 0.84, 0.11, (226, 228, 230)); p.boite(x + 0.3, x + 0.46, 0.75, 0.81, 0.115, (40, 90, 110), 1.3); p.boule(x + 0.12, 0.78, 0.035, 0.035, 0.13, (120, 124, 130)); p.boule(x + 0.285, 0.39, 0.205, 0.205, 0.12, (170, 174, 180)); p.boule(x + 0.285, 0.39, 0.16, 0.16, 0.13, (38, 46, 58)); p.boule(x + 0.24, 0.45, 0.06, 0.04, 0.17, (120, 150, 170))
        else: [(p.boite(x + q, x + q + 0.24, 0.05, 0.84, 0.1, (28, 28, 32)), p.boule(x + q + 0.12, 0.24, 0.09, 0.09, 0.12, (70, 74, 82)), p.boule(x + q + 0.12, 0.46, 0.09, 0.09, 0.12, (70, 74, 82)), p.boule(x + q + 0.12, 0.68, 0.05, 0.05, 0.12, (206, 130, 92))) for q in (0.02, 0.31)]
    p.boite(a, MUR, 2.36, 2.64, 0.1, (34, 38, 48)); p.boite(a, MUR, 2.345, 2.365, 0.12, (90, 220, 236), 1.7)
    def lampe(X, Y): return np.where(X < a, 0.92 + 0.36 * np.exp(-((Y - 1.8) / 0.8) ** 2), 0.8 + 0.4 * np.exp(-((Y - 2.0) / 0.7) ** 2))
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : des fonds d'écran dessinés, aucune icône d'une vraie marque
def _ciel(d, w, h, haut, bas, y0=0): [d.rectangle([0, y0 + (h - y0) * k / 30, w, y0 + (h - y0) * (k + 1) / 30 + 1], fill=tuple(int(a + (b - a) * k / 29) for a, b in zip(haut, bas))) for k in range(30)]
def _heure(d, x, y, t, heure, c=(255, 255, 255), e=0.16, esp=0.24):
    """`10:08` : l'alphabet des enseignes n'a pas les deux points, ils se posent dans le blanc entre heures et minutes."""
    a, b = heure.split(':'); u, v = (ER.large(q, esp, e) * t for q in (a, b)); r = e * 0.6 * t; m = x + (u - v) / 2
    mot(d, x, y, t, a + ' ' + b, c, e, esp); [d.ellipse([m - r, y - t * z - r, m + r, y - t * z + r], fill=c) for z in (0.24, 0.72)]
def _accueil(haut, bas, heure):
    def f(d, w, h):
        _ciel(d, w, h, haut, bas); _heure(d, w / 2, h * 0.24, h * 0.1, heure)
        for i in range(4):
            for k in range(4): x, y = w * (0.09 + 0.22 * k), h * (0.36 + 0.115 * i); d.rounded_rectangle([x, y, x + w * 0.16, y + w * 0.16], w * 0.04, fill=VIFS[(k * 3 + i * 2) % 9])
        d.rounded_rectangle([w * 0.06, h * 0.86, w * 0.94, h * 0.97], w * 0.06, fill=(240, 244, 248)); [d.ellipse([w * (0.13 + 0.21 * k), h * 0.88, w * (0.13 + 0.21 * k) + w * 0.13, h * 0.88 + w * 0.13], fill=VIFS[(k * 2 + 1) % 8]) for k in range(4)]; d.rounded_rectangle([w * 0.38, h * 0.02, w * 0.62, h * 0.045], 2, fill=(20, 20, 24))
    return f
def _vagues(d, w, h):
    _ciel(d, w, h, (30, 40, 110), (244, 120, 110)); [d.ellipse([w * (x - 0.6), h * y, w * (x + 0.6), h * (y + 0.7)], fill=c) for x, y, c in ((0.9, 0.45, (126, 92, 190)), (0.2, 0.55, (244, 106, 86)), (0.8, 0.68, (250, 200, 66)), (0.2, 0.8, (30, 172, 176)))]; d.rounded_rectangle([w * 0.38, h * 0.02, w * 0.62, h * 0.045], 2, fill=(20, 20, 24))
def _mer(d, w, h):
    _ciel(d, w, h * 0.62, (246, 150, 110), (252, 226, 170)); d.ellipse([w * 0.56, h * 0.36, w * 0.56 + h * 0.3, h * 0.66], fill=(255, 250, 220)); d.rectangle([0, h * 0.58, w, h], fill=(26, 104, 150)); [d.rectangle([w * a, h * b, w * (a + l), h * b + 1], fill=(252, 214, 160)) for a, b, l in ((0.56, 0.62, 0.16), (0.58, 0.68, 0.12), (0.52, 0.74, 0.2), (0.6, 0.82, 0.1), (0.1, 0.7, 0.08), (0.24, 0.86, 0.12))]; d.polygon([(w * 0.2, h * 0.6), (w * 0.2, h * 0.3), (w * 0.31, h * 0.58)], fill=(255, 255, 255)); d.polygon([(w * 0.12, h * 0.61), (w * 0.33, h * 0.61), (w * 0.29, h * 0.68), (w * 0.16, h * 0.68)], fill=(150, 50, 46))
def _monts(d, w, h):
    _ciel(d, w, h, (50, 120, 210), (220, 236, 250)); [d.polygon([(w * (x - r), h), (w * x, h * y), (w * (x + r), h)], fill=c) for x, y, r, c in ((0.25, 0.34, 0.4, (110, 130, 170)), (0.66, 0.2, 0.45, (80, 100, 146)), (0.95, 0.44, 0.3, (60, 80, 124)))]; [d.polygon([(w * (x - r), h * (y + 0.16)), (w * x, h * y), (w * (x + r), h * (y + 0.16)), (w * x, h * (y + 0.1))], fill=(250, 252, 255)) for x, y, r in ((0.25, 0.34, 0.08), (0.66, 0.2, 0.09))]; d.rectangle([0, h * 0.84, w, h], fill=(60, 130, 80))
def _bureau(d, w, h): _ciel(d, w, h, (30, 40, 90), (60, 160, 180)); d.rectangle([w * 0.08, h * 0.14, w * 0.62, h * 0.74], fill=(246, 248, 250)); d.rectangle([w * 0.08, h * 0.14, w * 0.62, h * 0.22], fill=(200, 208, 216)); [d.rectangle([w * 0.13, h * (0.3 + 0.1 * k), w * (0.13 + l), h * (0.34 + 0.1 * k)], fill=c) for k, (l, c) in enumerate(((0.4, (90, 100, 120)), (0.3, (30, 172, 176)), (0.42, (150, 158, 170)), (0.24, (244, 106, 86))))]; d.rectangle([w * 0.68, h * 0.3, w * 0.94, h * 0.62], fill=(250, 200, 66)); d.rectangle([0, h * 0.92, w, h], fill=(24, 28, 50))
def _clavier(d, w, h):
    d.rectangle([0, 0, w, h], fill=(150, 154, 160)); [d.rectangle([w * (0.02 + 0.08 * k), h * (0.06 + 0.23 * i), w * (0.085 + 0.08 * k), h * (0.24 + 0.23 * i)], fill=(40, 42, 48)) for i in range(4) for k in range(12) if not (i == 3 and 3 <= k <= 7)]; d.rectangle([w * 0.26, h * 0.75, w * 0.645, h * 0.93], fill=(40, 42, 48))
def _coques(d, w, h):
    R = random.Random(6); d.rectangle([0, 0, w, h], fill=(36, 40, 50))
    for i in range(4):
        for k in range(6):
            x, y, l, m = w * (k + 0.12) / 6, h * (i + 0.1) / 4, w * 0.76 / 6, h * 0.84 / 4; c = VIFS[(k * 3 + i * 5) % 10]; d.rounded_rectangle([x, y, x + l, y + m], 3, fill=c); d.rounded_rectangle([x + l * 0.12, y + m * 0.07, x + l * 0.5, y + m * 0.28], 2, fill=tuple(int(v * 0.45) for v in c)); g = (i + k) % 4; q = VIFS[(k + i * 2 + 4) % 9]
            if g == 0: d.ellipse([x + l * 0.24, y + m * 0.45, x + l * 0.76, y + m * 0.72], fill=q)
            elif g == 1: [d.line([(x, y + m * (0.45 + 0.14 * j)), (x + l, y + m * (0.38 + 0.14 * j))], fill=q, width=1) for j in range(4)]
            elif g == 2: d.polygon([(x + l * 0.2, y + m * 0.8), (x + l * 0.5, y + m * 0.42), (x + l * 0.8, y + m * 0.8)], fill=q)
def _montre(d, w, h): d.rectangle([0, 0, w, h], fill=(16, 17, 22)); d.ellipse([w * 0.1, h * 0.1, w * 0.9, h * 0.9], outline=(30, 172, 176), width=2); d.line([(w / 2, h / 2), (w / 2, h * 0.24)], fill=(255, 255, 255), width=1); d.line([(w / 2, h / 2), (w * 0.72, h * 0.6)], fill=(244, 106, 86), width=1)
def _caisson(texte, fond, encre):
    def f(d, w, h): d.rectangle([0, 0, w, h], fill=fond); mot(d, w / 2, h * 0.68, h * 0.38, texte, encre, 0.16, 0.24)
    return f
def _affiche(haut, bas, titre, g):
    def f(d, w, h):
        _ciel(d, w, h, haut, bas)
        if g == 'casque': d.ellipse([w * 0.26, h * 0.14, w * 0.74, h * 0.74], fill=(250, 250, 250)); d.ellipse([w * 0.33, h * 0.22, w * 0.67, h * 0.76], fill=tuple(int((a + b) / 2) for a, b in zip(haut, bas))); [d.rounded_rectangle([w * x, h * 0.42, w * (x + 0.16), h * 0.7], 3, fill=(40, 42, 50)) for x in (0.2, 0.64)]
        else: d.rounded_rectangle([w * 0.3, h * 0.08, w * 0.7, h * 0.74], 4, fill=(24, 25, 29)); d.rounded_rectangle([w * 0.33, h * 0.11, w * 0.67, h * 0.71], 3, fill=(90, 220, 236)); d.line([(w * 0.36, h * 0.2), (w * 0.5, h * 0.38), (w * 0.42, h * 0.46), (w * 0.62, h * 0.66)], fill=(255, 255, 255), width=1); d.line([(w * 0.5, h * 0.38), (w * 0.64, h * 0.3)], fill=(255, 255, 255), width=1)
        mot(d, w / 2, h * 0.93, h * 0.11, titre, (255, 255, 255), 0.16, 0.22)
    return f
# rangées par étagères dans 192 × 320 : l'ordre compte
def _arrondi(f):
    """Le fond d'écran d'un téléphone, coins ronds sur le noir du cadre."""
    def g(d, w, h):
        f(d, w, h); r = w * 0.15
        for x, y, a, b in ((0, 0, r, r), (w, 0, w - r, r), (0, h, r, h - r), (w, h, w - r, h - r)): d.polygon([(x, y)] + [(a + (r if x else -r) * math.sin(t), b + (r if y else -r) * math.cos(t)) for t in (math.pi / 2 * k / 6 for k in range(7))], fill=(24, 25, 29))
    return g
IMAGES = {'accueil-a': (40, 80, _arrondi(_accueil((90, 200, 226), (126, 92, 190), '10:08'))), 'accueil-b': (40, 80, _arrondi(_accueil((250, 180, 110), (206, 70, 100), '14:30'))), 'vagues': (40, 80, _arrondi(_vagues)), 'bureau': (68, 44, _bureau), 'mer': (96, 54, _mer), 'monts': (96, 54, _monts),
          'coques': (108, 100, _coques), 'clavier': (56, 24, _clavier), 'montre': (24, 24, _montre), 'reparation': (96, 26, _caisson('RÉPARATION', (250, 250, 250), (30, 130, 140))), 'reprise': (90, 26, _caisson('REPRISE', (30, 172, 176), (255, 255, 255))),
          'affiche-casque': (56, 54, _affiche((244, 106, 86), (250, 200, 66), 'LE SON', 'casque')), 'affiche-ecran': (56, 54, _affiche((36, 56, 110), (30, 172, 176), 'ÉCRANS', 'ecran'))}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(12)
    CA._colonnes(Q, 'resine', [z for k in range(4) for z in ((128 * k, 128 * (k + 1), teinte(R, (250, 251, 252), 0.012)), (128 * k, 128 * k + 1, (196, 200, 202)))]); CA._colonnes(Q, 'moquette', [(64 * k, 64 * (k + 1), teinte(R, (250, 250, 252) if k % 2 else (214, 218, 226), 0.02)) for k in range(8)])
    _mur(Q); [Q.tuile(n, feuille(l, h, (240, 238, 230), f) * 1.15, 0.35) for n, (l, h, f) in IMAGES.items()]


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def plaque(A, s, d, z, l, h, ep, a, penche, corps, ecran, k=1.5, dos='c-graphite', coin=0.0):
    """Un écran mince debout, bas à `z`, tourné de `a`, incliné en arrière de `penche` radians : tranche, face noire, image."""
    c, q, C_, S_ = math.cos(a), math.sin(a), math.cos(penche), math.sin(penche); M = lambda x, y, e: (s + x * c - (y - 0) * q * C_ + e * S_ * q, d + x * q + y * c * C_ - e * S_ * c, z + e * C_ + y * S_); N = lambda x, y, e: (x * c - (y * C_ - e * S_) * q, x * q + (y * C_ - e * S_) * c, e * C_ + y * S_); w = l / 2; b = min(l, h) * 0.035
    K_ = min(l, h) * coin; T = [(-w + K_, 0), (w - K_, 0), (w, K_), (w, h - K_), (w - K_, h), (-w + K_, h), (-w, h - K_), (-w, K_)] if coin else [(-w, 0), (w, 0), (w, h), (-w, h)]; F = [(0, 1, 4, 5), (1, 2, 3, 4), (0, 5, 6, 7)] if coin else [(0, 1, 2, 3)]
    for y, m in ((0, 'c-noir'), (-ep, dos)): [A.face([M(T[i][0], y, T[i][1]) for i in f], m, N(0, 1 if y == 0 else -1, 0)) for f in F]
    A.face([M(-w + b, 0.0012, b), M(w - b, 0.0012, b), M(w - b, 0.0012, h - b), M(-w + b, 0.0012, h - b)], (ecran, (0, 0, 1, 1)), N(0, 1, 0), k=k)
    for (x0, e0), (x1, e1) in zip(T, T[1:] + T[:1]):
        if e0 or e1: A.face([M(x0, -ep, e0), M(x1, -ep, e1), M(x1, 0, e1), M(x0, 0, e0)], corps, N(e1 - e0, 0, x0 - x1))
def telephone(A, s, d, z, a=0.0, ecran='accueil-a', corps='c-argent', g=1.0, socle='c-blanc'):
    """Un téléphone de démonstration, un quart plus grand que nature pour se lire du trottoir, sur son socle."""
    A.tour(s, d, z, [(0.042 * g, 0), (0.038 * g, 0.012), (0.014, 0.016), (0.012, 0.05)], socle, 8); plaque(A, s, d + 0.012, z + 0.035, 0.092 * g, 0.19 * g, 0.01, a, 0.28, corps, ecran, coin=0.07)
def telephones(A): [telephone(A, x, y, 0, a, e, c, 1.15) for x, y, a, e, c in ((-0.2, 0, 0.12, 'accueil-a', 'c-argent'), (0.0, -0.05, -0.08, 'vagues', 'c-graphite'), (0.2, 0.02, -0.18, 'accueil-b', 'c-or'))]
def geant(ecran, corps):
    """Un téléphone géant de vitrine, 1,35 m, sur son plateau."""
    def f(A): A.bloc(-0.32, 0.32, -0.16, 0.16, 0, 0.04, 'c-blanc', 'fgdah'); plaque(A, 0, 0.05, 0.04, 0.64, 1.3, 0.07, 0, 0.05, corps, ecran, 1.45, 'c-graphite', 0.07); [A.bloc(x - 0.03, x + 0.03, -0.19, -0.14, 0.04 + 1.12, 0.04 + 1.18, 'c-noir', 'fgdahb') for x in (-0.2, -0.1)]
    return f
def tablettes(A):
    """Deux tablettes debout et leur chevalet."""
    for x, y, a, l, h, e, c in ((-0.19, 0, 0.15, 0.34, 0.24, 'bureau', 'c-argent'), (0.2, 0.03, -0.2, 0.2, 0.28, 'vagues', 'c-graphite')): tourne_bloc(A, x, y - 0.03, 0, l * 0.5, 0.12, 0.02, a, 'c-blanc'); plaque(A, x, y, 0.02, l, h, 0.01, a, 0.25, c, e)
def table_demo(A):
    """Une table d'essai de chêne : six téléphones, deux tablettes, leurs câbles. Se voit de tous côtés."""
    A.bloc(-0.8, 0.8, -0.38, 0.38, 0.84, 0.9, 'chene', 'fgdahb', 0.8); A.bloc(-0.74, 0.74, -0.32, 0.32, 0.78, 0.84, 'c-blanc', 'fgda'); [A.bloc(x - 0.035, x + 0.035, y - 0.035, y + 0.035, 0, 0.84, 'chene', 'fgda') for x in (-0.73, 0.73) for y in (-0.31, 0.31)]
    for x, e, c in ((-0.6, 'accueil-a', 'c-argent'), (-0.36, 'vagues', 'c-graphite'), (0.12, 'accueil-b', 'c-or'), (0.38, 'accueil-a', 'c-rose')): telephone(A, x, 0.2, 0.9, 0.05 - 0.1 * x, e, c)
    [telephone(A, x, -0.16, 0.9, math.pi + a, e, c) for x, a, e, c in ((-0.45, 0.1, 'accueil-b', 'c-graphite'), (0.3, -0.1, 'vagues', 'c-ciel'))]
    for x, a, e in ((-0.12, 0.0, 'bureau'), (0.62, -0.3, 'vagues')): w, h = (0.28, 0.2) if e == 'bureau' else (0.17, 0.24); tourne_bloc(A, x, 0.12, 0.9, 0.1, 0.1, 0.016, a, 'c-blanc'); plaque(A, x, 0.14, 0.912, w, h, 0.01, a, 0.3, 'c-argent', e)
def montres(A):
    """Trois montres sur leurs coussins."""
    for x, m, h in ((-0.15, 'c-corail', 0.12), (0.0, 'c-graphite', 0.17), (0.15, 'c-menthe', 0.1)):
        A.tour(x, 0, 0, [(0.05, 0), (0.05, 0.01), (0.014, 0.018), (0.014, h)], 'c-blanc', 8); z = h + 0.045; O = [(x, 0.036 * math.cos(t), z + 0.05 * math.sin(t)) for t in (2 * math.pi * k / 10 for k in range(10))]
        for k in range(10): p, q = O[k], O[(k + 1) % 10]; t = 2 * math.pi * (k + 0.5) / 10; A.face([(x - 0.02, *p[1:]), (x + 0.02, *p[1:]), (x + 0.02, *q[1:]), (x - 0.02, *q[1:])], m, (0, math.cos(t), math.sin(t)))
        A.bloc(x - 0.028, x + 0.028, 0.03, 0.048, z - 0.032, z + 0.032, 'c-argent', 'gdhb'); tuile(A, 'montre', x - 0.028, x + 0.028, z - 0.032, z + 0.032, 0.0482, 1.4)
def casque(A, s, d, z, m, a, coussin='c-noir'):
    """Un casque sur son pied : arceau, deux oreillettes."""
    c, q = math.cos(a), math.sin(a); M = lambda x, y, e: (s + x * c - y * q, d + x * q + y * c, z + e); A.tour(s, d, z, [(0.07, 0), (0.07, 0.012), (0.01, 0.02), (0.01, 0.262)], 'chene', 8); tube(A, [M(-0.03, 0, 0.268), M(0.03, 0, 0.268)], 0.016, 'chene', 5)
    tube(A, [M(0.084 * math.cos(t), 0, 0.19 + 0.098 * math.sin(t)) for t in (math.pi * k / 7 for k in range(8))], 0.012, m, 5)
    for g in (-1, 1): A.fuseau(M(g * 0.07, 0, 0.155), M(g * 0.11, 0, 0.155), 0.046, m, 9, 2, 1, 0.8); A.fuseau(M(g * 0.05, 0, 0.155), M(g * 0.075, 0, 0.155), 0.042, coussin, 8, 1, 1, 0.9)
def casques(A): casque(A, -0.24, 0.0, 0, 'c-corail', 0.35); casque(A, 0.02, -0.06, 0, 'c-blanc', -0.1, 'c-gris'); casque(A, 0.27, 0.03, 0, 'c-turquoise', -0.45)
def enceinte(A, s, d, z, l, p, h, a, corps, cones):
    """Une enceinte : la caisse, sa façade de tissu, ses haut-parleurs [(hauteur, rayon)]."""
    tourne_bloc(A, s, d, z, l, p, h, a, corps, faces='fgdah'); c, q = math.cos(a), math.sin(a); M = lambda x, y, e: (s + x * c - y * q, d + x * q + y * c, z + e)
    for e, r in cones:
        n = 10; C_ = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n)]; y = p / 2
        for k in range(n):
            (x0, z0), (x1, z1) = C_[k], C_[(k + 1) % n]; A.face([M(r * x0, y + 0.004, e + r * z0), M(r * x1, y + 0.004, e + r * z1), M(r * 0.84 * x1, y + 0.006, e + r * 0.84 * z1), M(r * 0.84 * x0, y + 0.006, e + r * 0.84 * z0)], 'c-argent', (-q, c, 0)); A.face([M(r * 0.84 * x0, y + 0.005, e + r * 0.84 * z0), M(r * 0.84 * x1, y + 0.005, e + r * 0.84 * z1), M(0, y + 0.002, e)], 'c-graphite', (-q, c, 0))
        A.fuseau(M(0, y, e), M(0, y + 0.014, e), r * 0.3, 'c-cuivre', 8, 1, 1, 0.6)
def enceintes(A): enceinte(A, -0.19, -0.02, 0, 0.2, 0.2, 0.36, 0.2, 'chene', ((0.12, 0.075), (0.27, 0.045))); enceinte(A, 0.2, -0.02, 0, 0.2, 0.2, 0.36, -0.2, 'chene', ((0.12, 0.075), (0.27, 0.045))); A.tour(0, 0.06, 0, [(0.055, 0), (0.06, 0.01), (0.06, 0.13), (0.05, 0.145), (0, 0.145)], 'tissu', 10); A.tour(0, 0.06, 0.1445, [(0.0, 0.002), (0.036, 0.0)], 'c-turquoise', 8)
def colonne(A): enceinte(A, 0, 0, 0.03, 0.24, 0.3, 1.02, 0, 'c-noir', ((0.2, 0.085), (0.46, 0.085), (0.74, 0.085), (0.91, 0.04))); A.bloc(-0.15, 0.15, -0.18, 0.18, 0, 0.03, 'c-graphite', 'fgdah')
def nomades(A):
    """Trois petites enceintes rondes, à dragonne."""
    for x, y, m, r in ((-0.2, 0, 'c-corail', 0.055), (0.03, -0.05, 'c-marine', 0.07), (0.22, 0.04, 'c-soleil', 0.05)): A.fuseau((x - 1.5 * r, y, r), (x + 1.5 * r, y, r), r, m, 10, 3, 1, 0.85); [A.fuseau((x + g * 1.42 * r, y, r), (x + g * 1.56 * r, y, r), r * 0.82, 'c-noir', 10, 1, 1, 0.8) for g in (-1, 1)]; tube(A, [(x + 1.4 * r, y + 0.02, 1.9 * r), (x + 1.8 * r, y + 0.03, 1.5 * r), (x + 1.7 * r, y + 0.03, 0.4 * r)], 0.006, 'c-noir', 3)
def tourniquet(A):
    """Le tourniquet à coques, 1,6 m, quatre faces."""
    A.tour(0, 0, 0, [(0.24, 0), (0.24, 0.025), (0.05, 0.05)], 'c-noir', 12); A.bloc(-0.19, 0.19, -0.19, 0.19, 0.3, 1.5, 'c-noir', 'hb'); A.tour(0, 0, 0.05, [(0.03, 0), (0.03, 0.25)], 'acier', 8); A.tour(0, 0, 1.5, [(0.16, 0), (0.16, 0.08), (0, 0.08)], 'c-turquoise', 12); R = random.Random(7); T = ('c-corail', 'c-soleil', 'c-violet', 'c-rose', 'c-ciel', 'c-menthe', 'c-marine', 'c-blanc')
    for g in range(4):
        t = math.pi / 2 * g; c, q = round(math.cos(t)), round(math.sin(t)); M = lambda u, v, z: (u * c - v * q, u * q + v * c, z); N = (-q, c, 0); [A.face([M(-0.19, 0.19, z), M(0.19, 0.19, z), M(0.19, 0.19, z + 0.6), M(-0.19, 0.19, z + 0.6)], ('coques', (0, 0, 1, 1) if (g + i) % 2 else (0, 0.5, 1, 1)) if (g + i) % 2 else ('coques', (0, 0, 1, 1)), N) for i, z in enumerate((0.3, 0.9))]
        for k in range(5): x, z = R.choice((-0.13, 0, 0.13)), 0.35 + 0.24 * k; m = T[(k * 3 + g) % 8]; F = [M(x - 0.04, 0.225, z), M(x + 0.04, 0.225, z), M(x + 0.04, 0.225, z + 0.165), M(x - 0.04, 0.225, z + 0.165)]; A.face(F, m, N); [A.face([M(x + e * 0.04, 0.2, z), M(x + e * 0.04, 0.225, z), M(x + e * 0.04, 0.225, z + 0.165), M(x + e * 0.04, 0.2, z + 0.165)], m, (e * c, e * q, 0)) for e in (-1, 1)]; A.face([M(x - 0.03, 0.2262, z + 0.11), M(x, 0.2262, z + 0.11), M(x, 0.2262, z + 0.15), M(x - 0.03, 0.2262, z + 0.15)], 'c-noir', N)
def boites(A):
    """Des boîtes de téléphones empilées de travers."""
    R = random.Random(3)
    for x, y, n in ((-0.16, 0, 4), (0.05, -0.03, 6), (0.22, 0.05, 2)):
        for i in range(n): m = ('c-blanc', 'c-noir', 'c-blanc', 'c-violet', 'c-blanc', 'c-turquoise')[(i + n) % 6]; tourne_bloc(A, x, y, 0.052 * i, 0.105, 0.19, 0.05, R.uniform(-0.12, 0.12), m, faces='fgdh', bandeau='c-argent')
def etabli(A):
    """L'établi du réparateur : tapis bleu, loupe à lumière, téléphone ouvert, pièces et tournevis."""
    A.plat(-0.42, 0.42, -0.2, 0.2, 0.004, 'c-tapis'); tourne_bloc(A, -0.02, 0.05, 0.004, 0.09, 0.18, 0.012, 0.3, 'c-graphite', 'c-circuit'); [tourne_bloc(A, x, y, 0.016, l, p, 0.004, 0.3, m) for x, y, l, p, m in ((-0.03, 0.07, 0.05, 0.05, 'c-argent'), (-0.01, 0.01, 0.06, 0.03, 'c-cuivre'))]; tourne_bloc(A, 0.12, 0.06, 0.004, 0.09, 0.18, 0.006, 0.45, 'c-noir')
    A.tour(-0.33, -0.12, 0, [(0.075, 0), (0.075, 0.03), (0.014, 0.04), (0.014, 0.06)], 'c-blanc', 10); tube(A, [(-0.33, -0.12, 0.05), (-0.38, -0.12, 0.34), (-0.18, -0.06, 0.52), (-0.06, 0.02, 0.4)], 0.012, 'c-blanc', 5); A.tour(-0.05, 0.03, 0.355, [(0.07, 0.0), (0.095, 0.01), (0.095, 0.035), (0.03, 0.05), (0, 0.05)], 'c-blanc', 12); A.tour(-0.05, 0.03, 0.352, [(0, 0), (0.075, 0.004)], 'lumiere', 12, k=2.4)
    A.bloc(0.24, 0.4, -0.16, -0.02, 0, 0.08, 'chene', 'fgdah'); [(tube(A, [(x, y, 0.08), (x, y, 0.13)], 0.003, 'acier', 3), A.fuseau((x, y, 0.12), (x, y, 0.2), 0.012, m, 5, 2, 1, 0.7)) for x, y, m in ((0.27, -0.12, 'c-rouge'), (0.32, -0.07, 'c-soleil'), (0.37, -0.12, 'c-turquoise'), (0.3, -0.04, 'c-violet'))]
    for k in range(3): A.bloc(0.24 + 0.06 * k, 0.29 + 0.06 * k, 0.05, 0.13, 0, 0.03, ('c-corail', 'c-menthe', 'c-ciel')[k], 'fgdh')
def televiseur(l, img, pied=True):
    """Une télévision de `l` m ; `pied` : posée sur ses deux pattes, sinon au mur, centrée."""
    h = l * 0.575
    def f(A):
        z = 0.07 if pied else -h / 2; b = 0.014; A.bloc(-l / 2, l / 2, -0.035 if pied else -0.03, 0, z, z + h, 'c-noir', 'fgdah' if pied else 'fgdhb'); tuile(A, img, -l / 2 + b, l / 2 - b, z + b * 1.6, z + h - b, 0.0015, 1.55)
        if pied: [(tube(A, [(x, 0.1, 0.008), (x * 0.94, -0.018, 0.075), (x, -0.13, 0.008)], 0.01, 'c-graphite', 4)) for x in (-l * 0.36, l * 0.36)]
    return f
def meuble_tele(A):
    """Un meuble bas de chêne, une barre de son dessus, prêt pour une télévision posée à 0,45."""
    A.bloc(-0.72, 0.72, -0.2, 0.2, 0.1, 0.45, 'chene', 'fgdahb', 0.8); [A.bloc(x - 0.34, x + 0.34, 0.2, 0.212, 0.14, 0.41, 'c-ardoise', 'fgdhb') for x in (-0.355, 0.355)]; [A.tour(x, y, 0, [(0.018, 0), (0.024, 0.1)], 'c-noir', 6) for x in (-0.62, 0.62) for y in (-0.14, 0.14)]
def barre(A): A.bloc(-0.45, 0.45, -0.045, 0.045, 0, 0.065, 'tissu', 'fgdah'); A.bloc(-0.03, 0.03, 0.045, 0.047, 0.028, 0.036, 'c-cyan', 'f'); A.bloc(0.52, 0.74, -0.12, 0.1, 0, 0.32, 'tissu', 'fgdah'); A.bloc(0.52, 0.74, -0.12, 0.1, 0.32, 0.33, 'c-noir', 'fgdah')
def lave_linge(A):
    """Une machine à laver, son hublot, son bandeau."""
    A.bloc(-0.3, 0.3, -0.29, 0.29, 0.02, 0.85, 'c-blanc', 'fgdah', 0.6); A.bloc(-0.28, 0.28, -0.27, 0.27, 0, 0.02, 'c-noir', 'fgd'); A.pan(-0.285, -0.08, 0.73, 0.82, 0.2925, 'c-perle'); A.pan(0.06, 0.26, 0.745, 0.805, 0.2925, 'c-noir'); A.pan(0.08, 0.16, 0.76, 0.79, 0.2935, 'c-cyan', k=1.4); n = 14; z = 0.4; O = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n)]
    for (r0, y0, r1, y1, m) in ((0.21, 0.291, 0.2, 0.318, 'c-argent'), (0.2, 0.318, 0.155, 0.322, 'c-argent'), (0.155, 0.322, 0.1, 0.3, 'c-graphite'), (0.1, 0.3, 0.001, 0.296, 'c-tambour')):
        for k in range(n): (a, b), (c, e) = O[k], O[(k + 1) % n]; A.face([(r0 * a, y0, z + r0 * b), (r0 * c, y0, z + r0 * e), (r1 * c, y1, z + r1 * e), (r1 * a, y1, z + r1 * b)], m, (a + c, 1.2 if r0 == 0.21 else 40, b + e))
    A.fuseau((0.015, 0.29, 0.775), (0.015, 0.325, 0.775), 0.032, 'c-argent', 10, 1, 1, 0.85)
def petit_menager(A):
    """Une bouilloire, un grille-pain, un mixeur : le petit électroménager de couleur."""
    x = -0.24; A.tour(x, 0, 0, [(0.075, 0), (0.08, 0.015), (0.078, 0.03), (0.088, 0.05), (0.066, 0.19), (0.05, 0.205), (0.012, 0.215), (0.014, 0.235), (0, 0.24)], 'c-rouge', 12); tube(A, [(x + 0.066, 0, 0.18), (x + 0.13, 0, 0.17), (x + 0.125, 0, 0.07), (x + 0.085, 0, 0.055)], 0.011, 'c-noir', 5); A.fuseau((x - 0.055, 0, 0.14), (x - 0.115, 0, 0.19), 0.02, 'c-rouge', 5, 1, 1, 0.5)
    A.bloc(-0.12, 0.13, -0.09, 0.07, 0.015, 0.18, 'c-menthe', 'fgdah'); A.bloc(-0.11, 0.12, -0.08, 0.06, 0, 0.015, 'c-noir', 'fgd'); [A.bloc(-0.08, 0.09, y, y + 0.03, 0.18, 0.183, 'c-noir', 'fgdh') for y in (-0.055, 0.005)]; A.bloc(-0.07, 0.07, -0.05, -0.03, 0.18, 0.235, 'c-kraft', 'fgdah'); A.bloc(0.13, 0.15, -0.02, 0.01, 0.1, 0.12, 'c-argent', 'fgdhb'); x = 0.28
    A.tour(x, 0, 0, [(0.075, 0), (0.07, 0.09), (0.05, 0.12)], 'c-soleil', 10); A.tour(x, 0, 0.12, [(0.045, 0), (0.068, 0.17)], 'c-verre', 10); A.tour(x, 0, 0.29, [(0.072, 0), (0.07, 0.03), (0.02, 0.035), (0.018, 0.055), (0, 0.055)], 'c-noir', 10); A.fuseau((x, 0.068, 0.05), (x, 0.082, 0.05), 0.016, 'c-argent', 7, 1, 1, 0.8)
def aspirateur(A):
    """Un aspirateur-balai sur son socle, 1,15 m."""
    A.bloc(-0.13, 0.13, -0.1, 0.12, 0, 0.02, 'c-perle', 'fgdh'); A.bloc(-0.12, 0.12, 0.0, 0.1, 0.02, 0.075, 'c-violet', 'fgdah'); tube(A, [(0, 0.04, 0.07), (0, -0.02, 0.75)], 0.016, 'c-argent', 6); A.fuseau((0, 0.05, 0.78), (0, -0.09, 0.9), 0.05, 'c-violet', 9, 2, 1, 0.8); A.tour(0, 0.045, 0.72, [(0.045, 0), (0.05, 0.02), (0.05, 0.15), (0.03, 0.17), (0, 0.17)], 'c-verre', 9); tube(A, [(0, -0.07, 0.95), (0, -0.12, 1.08), (0, -0.05, 1.13), (0, 0.0, 1.02), (0, -0.02, 0.92)], 0.015, 'c-graphite', 5)
def portable(A, s, d, z, a, l, corps, ecran='bureau'):
    """Un ordinateur portable ouvert : clavier, écran allumé."""
    c, q = math.cos(a), math.sin(a); M = lambda x, y, e: (s + x * c - y * q, d + x * q + y * c, z + e); p = l * 0.66; tourne_bloc(A, s, d, z, l, p, 0.014, a, corps, faces='fgdah'); A.face([M(-l * 0.43, p * 0.12, 0.0148), M(l * 0.43, p * 0.12, 0.0148), M(l * 0.43, -p * 0.38, 0.0148), M(-l * 0.43, -p * 0.38, 0.0148)], ('clavier', (0, 0, 1, 1)), (0, 0, 1)); A.face([M(-l * 0.13, p * 0.44, 0.0148), M(l * 0.13, p * 0.44, 0.0148), M(l * 0.13, p * 0.18, 0.0148), M(-l * 0.13, p * 0.18, 0.0148)], 'c-gris', (0, 0, 1)); plaque(A, *M(0, -p / 2 + 0.006, 0.014)[:2], z + 0.014, l, l * 0.63, 0.008, a, 0.3, corps, ecran, 1.5, corps)
def portables(A): portable(A, -0.24, 0, 0, 0.18, 0.36, 'c-argent'); portable(A, 0.22, 0.0, 0, -0.15, 0.32, 'c-graphite', 'monts')
def poste(A):
    """Un poste de bureau : écran, clavier, souris, l'unité centrale à vitre éclairée."""
    plaque(A, -0.1, -0.1, 0.13, 0.58, 0.34, 0.02, 0.06, 0.03, 'c-noir', 'monts'); A.bloc(-0.13, -0.07, -0.15, -0.13, 0.0, 0.3, 'c-graphite', 'fgdah'); A.bloc(-0.22, -0.0, -0.2, -0.02, 0, 0.012, 'c-graphite', 'fgdah'); tourne_bloc(A, -0.1, 0.13, 0, 0.4, 0.13, 0.015, 0.04, 'c-graphite'); A.face([(-0.29, 0.185, 0.0158), (0.09, 0.2, 0.0158), (0.095, 0.078, 0.0158), (-0.285, 0.063, 0.0158)], ('clavier', (0, 0, 1, 1)), (0, 0, 1)); A.fuseau((0.17, 0.1, 0.014), (0.17, 0.19, 0.014), 0.028, 'c-noir', 7, 3, 0.55, 0.4)
    A.bloc(0.3, 0.52, -0.24, 0.18, 0.015, 0.46, 'c-noir', 'fgdah');
    for z, m in ((0.12, 'c-cyan'), (0.24, 'c-violet'), (0.36, 'c-corail')): n = 12; O = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n)]; [A.face([(0.41 + r * a, 0.1815, z + r * b), (0.41 + r * c, 0.1815, z + r * e), (0.41 + 0.8 * r * c, 0.1815, z + 0.8 * r * e), (0.41 + 0.8 * r * a, 0.1815, z + 0.8 * r * b)], m, (0, 1, 0), k=1.7) for r in (0.052,) for (a, b), (c, e) in ((O[k], O[(k + 1) % n]) for k in range(n))]
def table_ecrans(A):
    """Un îlot sombre à deux niveaux, pour les ordinateurs : trois portables, deux casques, des enceintes nomades. Se voit de tous côtés."""
    A.bloc(-0.8, 0.8, -0.36, 0.36, 0, 0.78, 'c-ardoise', 'fgda', 0.6); A.bloc(-0.83, 0.83, -0.39, 0.39, 0.78, 0.82, 'chene', 'fgdahb', 0.8); A.pan(-0.8, 0.8, 0.72, 0.735, 0.362, 'c-cyan', k=1.5); portable(A, -0.52, 0.08, 0.82, 0.12, 0.36, 'c-argent'); portable(A, 0.0, 0.1, 0.82, 0.0, 0.34, 'c-graphite', 'monts'); portable(A, 0.5, 0.08, 0.82, -0.14, 0.36, 'c-or', 'mer')
def cube(mat, l, h, filet=None):
    """Un socle de vitrine, dessus à `h`."""
    def f(A): A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0, h, mat, 'fgdah', 0.6); filet and A.pan(-l / 2, l / 2, 0.01, 0.025, l / 2 + 0.002, filet, k=1.6)
    return f
def caisson(nom, m):
    """Un caisson lumineux de vitrine, à deux faces, pendu au plafond (à poser à z = 2,25)."""
    def f(A): A.bloc(-0.46, 0.46, -0.03, 0.03, -0.12, 0.12, m, 'gdhb'); [A.face([(-0.46 * g, y, -0.12), (0.46 * g, y, -0.12), (0.46 * g, y, 0.12), (-0.46 * g, y, 0.12)], (nom, (0, 0, 1, 1)), (0, g, 0), k=1.6) for g, y in ((1, 0.03), (-1, -0.03))]; [A.tour(x, 0, 0.12, [(0.004, 0), (0.004, HAUT - 2.37)], 'c-gris', 3) for x in (-0.36, 0.36)]
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def anneau(A):
    """Un cercle de lumière, un mètre de large."""
    n = 20
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; P = lambda t, r, z: (r * math.cos(t), r * math.sin(t), z); m = (a + b) / 2
        A.face([P(a, 0.42, 0.3), P(b, 0.42, 0.3), P(b, 0.36, 0.3), P(a, 0.36, 0.3)], 'lumiere', (0, 0, -1), k=2.6); A.face([P(a, 0.42, 0.3), P(b, 0.42, 0.3), P(b, 0.42, 0.35), P(a, 0.42, 0.35)], 'c-blanc', (math.cos(m), math.sin(m), 0)); A.face([P(a, 0.36, 0.3), P(b, 0.36, 0.3), P(b, 0.36, 0.35), P(a, 0.36, 0.35)], 'c-blanc', (-math.cos(m), -math.sin(m), 0))
    for k in range(3): t = 2 * math.pi * k / 3 + 0.5; tube(A, [(0.39 * math.cos(t), 0.39 * math.sin(t), 0.35), (0.02 * math.cos(t), 0.02 * math.sin(t), HAUT - 2.15)], 0.003, 'c-gris', 3)
def rail(A):
    """Un rail de trois projecteurs."""
    A.bloc(-0.6, 0.6, -0.015, 0.015, 0.77, 0.8, 'c-noir', 'fagdb')
    for x, y in ((-0.42, 0.05), (0.0, -0.05), (0.42, 0.05)): A.tour(x, 0, 0.7, [(0.006, 0), (0.006, 0.07)], 'c-noir', 4); A.fuseau((x, -y, 0.72), (x, y, 0.58), 0.045, 'c-noir', 8, 2, 1, 0.85); A.tour(x, y * 0.98, 0.574, [(0, 0), (0.036, 0.004)], 'lumiere', 8, k=2.6)


PIECES = {
    'geant-bleu': geant('accueil-a', 'c-argent'), 'geant-vague': geant('vagues', 'c-graphite'), 'telephones': telephones, 'tablettes': tablettes, 'table-demo': table_demo, 'montres': montres, 'casques': casques, 'enceintes': enceintes, 'nomades': nomades, 'tourniquet': tourniquet, 'boites': boites, 'etabli': etabli,
    'tele-mer': televiseur(1.24, 'mer'), 'tele-monts': televiseur(0.94, 'monts'), 'ecran-mural': televiseur(1.1, 'monts', False), 'ecran-mer': televiseur(1.1, 'mer', False), 'meuble-tele': meuble_tele, 'barre-son': barre, 'colonne': colonne, 'lave-linge': lave_linge, 'petit-menager': petit_menager, 'aspirateur': aspirateur, 'portables': portables, 'poste': poste, 'table-ecrans': table_ecrans,
    'cube-blanc': cube('c-blanc', 0.44, 0.26), 'cube-corail': cube('c-corail', 0.42, 0.42), 'cube-turquoise': cube('c-turquoise', 0.44, 0.3), 'cube-ardoise': cube('c-ardoise', 0.46, 0.28, 'c-cyan'), 'cube-nuit': cube('c-nuit', 0.42, 0.46, 'c-cyan'),
    'affiche-casque': K.tableau('affiche-casque', 0.4, 0.4, 'c-blanc', 1.25), 'affiche-ecran': K.tableau('affiche-ecran', 0.4, 0.4, 'c-blanc', 1.25), 'caisson-reparation': caisson('reparation', 'c-turquoise'), 'caisson-reprise': caisson('reprise', 'c-blanc'),
    'caisse': K.caisse('c-blanc', 'c-gris'), 'anneau': anneau, 'rail': rail}


SIEGES = {}
MURALES = ('affiche-casque', 'affiche-ecran', 'ecran-mural', 'ecran-mer')
# la boutique modèle, 9,6 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    ('geant-bleu', 0.55, -0.45, SOL), ('geant-vague', 1.3, -0.45, SOL), ('telephones', 2.05, -0.45, SOL), ('tablettes', 2.75, -0.45, SOL), ('table-demo', 1.1, -1.6, SOL), ('montres', 3.45, -0.45, SOL), ('casques', 4.05, -0.45, SOL), ('enceintes', 4.8, -0.45, SOL), ('nomades', 5.5, -0.45, SOL), ('tourniquet', 2.4, -1.4, SOL), ('boites', 5.6, -2.2, C), ('etabli', 6.4, -2.24, C),
    ('meuble-tele', 6.75, -0.5, SOL), ('tele-mer', 6.75, -0.5, SOL + 0.45), ('tele-monts', 8.35, -0.45, SOL), ('barre-son', 3.4, -1.0, SOL), ('colonne', 9.15, -0.55, SOL), ('lave-linge', 0.55, -2.55, SOL), ('petit-menager', 1.5, -2.5, SOL), ('aspirateur', 2.2, -2.5, SOL), ('portables', 4.9, -1.0, SOL), ('poste', 7.8, -1.2, SOL), ('table-ecrans', 3.5, -1.9, SOL),
    ('cube-blanc', 5.6, -1.4, SOL), ('cube-corail', 6.15, -1.4, SOL), ('cube-turquoise', 6.7, -1.4, SOL), ('cube-ardoise', 7.8, -1.75, SOL), ('cube-nuit', 8.6, -1.5, SOL),
    ('affiche-casque', 0.6, FOND, 1.9), ('affiche-ecran', 1.6, FOND, 1.9), ('ecran-mural', 0.09, -1.5, 1.9, 90), ('ecran-mer', L - 0.09, -1.5, 1.9, -90), ('caisson-reparation', 1.6, -0.3, 2.25), ('caisson-reprise', 4.2, -0.3, 2.25), ('caisse', 4.95, -2.25, C), ('anneau', 1.6, -1.6, 2.15), ('anneau', 4.6, -1.6, 2.15), ('rail', 6.7, -1.6, 2.15), ('rail', 8.4, -1.6, 2.15)]


# ---------------------------------------------------------------- l'adresse
def comptoir(A, a, b, style):
    """Le comptoir, à 2 m de la vitre : boutique, bloc blanc sous un dessus de chêne qui descend d'un côté ; écrans, bloc sombre à filet de lumière."""
    A.part = 'comptoir'; d, f, z = -2.0, -2.5, C; noir = style == 'ecrans'; m = 'c-ardoise' if noir else 'c-blanc'; A.pan(a, b, SOL, SOL + 0.07, d - 0.04, 'c-noir'); [A.joue(x, f, d, SOL, z - 0.04, m if noir or g > 0 else 'chene', g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z - 0.04, f, m, 1.5, dos=True); A.pan(a, b, SOL + 0.07, z - 0.04, d, m, 0.7)
    A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.05, z - 0.04, z, 'chene', 'fgdhab', 0.8)
    if noir: A.pan(a, b, z - 0.09, z - 0.07, d + 0.002, 'c-cyan', k=1.6); n = max(2, round((b - a) / 0.4)); [A.pan(a + (b - a) * k / n - 0.004, a + (b - a) * k / n + 0.004, SOL + 0.07, z - 0.1, d + 0.002, 'c-nuit') for k in range(1, n)]
    else: A.pan(a, a + min(0.5, (b - a) / 3), SOL + 0.07, z - 0.04, d + 0.003, 'chene', 0.7); A.pan(a + min(0.5, (b - a) / 3), b, SOL + 0.07, SOL + 0.1, d + 0.002, 'c-turquoise')
def salle(A, style='boutique', comptoirs=(), depart=0.0, ton=None, bas=None, prof=PROF, haut=HAUT, meubles=True):
    """La salle, dans l'un des deux `STYLES`. `comptoirs` [(s0, s1)] : façade à 2 m de la vitre, dessus à `COMPTOIR` ; `depart` (m) : où commence le mur peint, lu en aller et retour."""
    K.coque(A, sys.modules[__name__], STYLES[style], depart, ton, bas, prof, haut)
    with A.dedans(): [comptoir(A, a, b, style) for a, b in comptoirs]
def poser(A, liste): K.poser(A, PIECES, liste)
SALLE = dict(style='boutique', comptoirs=((4.5, 7.0),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE); K.devanture_modele(A, L, 'c-graphite'); A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le téléphoniste : téléphone géant en vitrine, table d'essai, comptoir blanc et chêne, réparation annoncée
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='boutique', comptoirs=((2.4, 4.0),), depart=0.0), pieces=[
        ('caisse', 2.75, -2.25, C), ('boites', 3.6, -2.2, C), ('table-demo', 1.15, -1.7, SOL), ('geant-bleu', 0.6, -0.55, SOL), ('cube-blanc', 1.5, -0.5, SOL), ('casques', 1.5, -0.5, SOL + 0.26), ('cube-turquoise', 2.4, -0.5, SOL), ('telephones', 2.4, -0.5, SOL + 0.3), ('caisson-reparation', 1.75, -0.3, 2.25), ('affiche-casque', 0.09, -1.7, 1.75, 90), ('anneau', 1.3, -1.6, 2.15), ('anneau', 3.3, -1.6, 2.15)]),
    # les écrans : mur de télévisions, machines, enceintes, ordinateurs
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='ecrans', comptoirs=((4.4, 6.3),), depart=0.0), lampes=[(s, -0.8, 2.6, 1.05) for s in (1.1, 3.2, 5.3, 7.4, 9.5)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 4.4, 7.2, 9.6)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.2, 5.4, 7.6, 9.8)], pieces=[
        ('caisse', 4.9, -2.25, C), ('table-ecrans', 2.2, -1.75, SOL), ('meuble-tele', 1.15, -0.55, SOL), ('tele-mer', 1.15, -0.55, SOL + 0.45), ('colonne', 2.2, -0.55, SOL), ('cube-ardoise', 3.0, -0.52, SOL), ('petit-menager', 3.0, -0.52, SOL + 0.28), ('lave-linge', 6.9, -0.55, SOL), ('aspirateur', 7.55, -0.55, SOL), ('cube-nuit', 8.3, -0.52, SOL), ('portables', 8.3, -0.52, SOL + 0.46), ('tele-monts', 9.4, -0.6, SOL), ('ecran-mural', 0.09, -1.6, 1.9, 90), ('ecran-mer', 10.51, -1.6, 1.9, -90), ('rail', 1.8, -1.4, 2.15), ('rail', 8.6, -1.4, 2.15)]),
}
