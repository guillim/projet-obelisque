"""T1062 (docs/lieux/devantures-hd.md, « Les souvenirs ») : le dedans des boutiques de souvenirs, sans marque ni prix ; la ville y est dessinée par nous.

Même contrat que `metier_agence.py`, outils de `commerce_pres.py`. Deux styles sortent du même atlas : 'boulevard' (panneaux rainurés bleu nuit qui font le tour de la pièce : T-shirts,
tasses, aimants, tours dorées) et 'arcade' (vitrines de bois vert à niches éclairées : tours de bronze, boules de neige, assiettes, boîtes de fer)."""
import math, random, sys

import numpy as np

import commerce_pres as K
import metier_cafe as CA
from commerce_pres import balle, tourne_bloc, tuile, tube
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import deux, image

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'souvenirs', 9.6, 3.0, 2.95, 0.66, (1.05, 1.0, 0.92)     # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.05) for s in (1.1, 3.4, 5.8, 8.4)] + [(s, -1.7, 2.6, 1.0) for s in (1.5, 4.7, 8.0)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.3, 5.9, 8.6)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'boulevard': dict(mur=(0.0, 5.0), ton='c-nuit', bas='c-nuit', sol='dalle', dalle=0.45, filet='c-blanc', tour=True), 'arcade': dict(mur=(5.0, 8.28), ton='c-creme', bas='c-sapin', sol='chene', filet='laiton')}
COMPTOIR, HAUTEUR = 1.04, HAUT - SOL                                                # dessus du comptoir, depuis le sol de la salle
C, FOND = SOL + COMPTOIR, -PROF + 0.03

MATIERES = {
    'dalle': ((214, 208, 196), 'pierre', 0.09, 0.55, 0.0, 4), 'chene': ((158, 116, 74), 'bois', 0.3, 0.55, 0.0, 6), 'laiton': ((206, 158, 84), 'brosse', 0.12, 0.45, 0.5, 10), 'bronze': ((120, 92, 66), 'brosse', 0.16, 0.5, 0.4, 5),
    'acier': ((190, 194, 198), 'brosse', 0.1, 0.5, 0.4, 3), 'toile': ((232, 222, 200), 'toile', 0.12, 0.85, 0.0, 9), 'feutre': ((255, 255, 255), 'toile', 0.05, 0.95, 0.0, 8), 'mariniere': ((244, 242, 236), 'toile', 0.05, 0.9, 0.0, 7)}
COULEURS = {
    'lumiere': (255, 248, 234), 'c-blanc': (246, 246, 242), 'c-noir': (32, 33, 37), 'c-gris': (170, 174, 176), 'c-creme': (238, 226, 202), 'c-papier': (250, 247, 238), 'c-nuit': (28, 44, 86), 'c-bleu': (32, 74, 164, 0.5),
    'c-rouge': (206, 34, 42, 0.45), 'c-sapin': (30, 66, 54, 0.6), 'c-rose': (240, 134, 168, 0.5), 'c-ciel': (138, 196, 226, 0.5), 'c-jaune': (244, 200, 70, 0.5), 'c-menthe': (160, 214, 196, 0.5), 'c-violet': (124, 84, 160, 0.5), 'c-orange': (236, 128, 56, 0.5),
    'c-verre': (206, 228, 236, 0.25), 'c-neige': (252, 252, 255), 'c-toits': (112, 124, 140), 'c-brun': (92, 58, 40), 'c-plume': (238, 232, 220), 'c-crete': (214, 44, 40), 'c-kraft': (198, 164, 118), 'c-velours': (128, 26, 40, 0.8),
    'c-peau': (226, 190, 158), 'c-argent': (206, 210, 216, 0.3), 'c-cuivre': (206, 128, 92, 0.35), 'c-ambre': (255, 214, 140), 'c-olive': (104, 110, 70), 'c-gardenia': (250, 236, 214), 'c-marine': (22, 30, 56), 'c-herbe': (78, 140, 80)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 704, 576),))
OR, FER = (224, 176, 96), (134, 104, 76)
FLECHE = [(0, 0.19), (0.05, 0.165), (0.17, 0.112), (0.35, 0.062), (0.6, 0.03), (0.84, 0.014), (1.0, 0.002)]      # demi-largeur de la tour selon la hauteur


# ---------------------------------------------------------------- le mur du fond
def _tour(p, x, y, h, c, e=0.07):
    p.tour(x, y, [(t * h, r * h) for t, r in FLECHE], e, c); p.boite(x - 0.125 * h, x + 0.125 * h, y + 0.165 * h, y + 0.19 * h, e + 0.02, tuple(v * 1.12 for v in c)); p.boite(x - 0.075 * h, x + 0.075 * h, y + 0.345 * h, y + 0.365 * h, e + 0.02, tuple(v * 1.12 for v in c)); p.boule(x, y, 0.085 * h, 0.12 * h, e + 0.01, (40, 38, 44))
def _tasse(p, x, y, r, c, coeur): p.boule(x + r * 1.05, y + r, r * 0.5, r * 0.55, 0.03, c); p.boule(x + r * 1.05, y + r, r * 0.27, r * 0.32, 0.04, (40, 50, 84)); p.boite(x - r, x + r, y, y + 2 * r, 0.06, c); p.boite(x - r, x + r, y + 1.86 * r, y + 2 * r, 0.065, tuple(min(255, v * 1.1) for v in c)); [p.boule(x + g * r * 0.2, y + 1.1 * r, r * 0.26, r * 0.26, 0.075, coeur) for g in (-1, 1)]; p.boule(x, y + 0.82 * r, r * 0.24, r * 0.3, 0.075, coeur)
def _tee(p, x, y, w, c, motif):
    h = w * 1.2; p.boite(x - w * 0.34, x + w * 0.34, y, y + h, 0.05, c); [p.boite(x + g * w * 0.42 - w * 0.12, x + g * w * 0.42 + w * 0.12, y + h * 0.66, y + h, 0.045, tuple(v * 0.9 for v in c)) for g in (-1, 1)]; p.boule(x, y + h, w * 0.14, h * 0.07, 0.06, (36, 48, 84)); m = (206, 34, 42) if min(c) > 120 else (246, 246, 240)
    if motif == 'coeur': [p.boule(x + g * w * 0.09, y + h * 0.6, w * 0.12, w * 0.12, 0.056, m) for g in (-1, 1)]; p.boule(x, y + h * 0.5, w * 0.12, w * 0.16, 0.056, m)
    elif motif == 'tour': _tour(p, x, y + h * 0.2, h * 0.58, m, 0.052)
    else: [p.boite(x - w * 0.34, x + w * 0.34, y + h * (0.08 + 0.14 * k), y + h * (0.13 + 0.14 * k), 0.051, m) for k in range(6)]
def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (30, 46, 88)); R = random.Random(23)
    # 1. le boulevard : panneaux rainurés bleu nuit, cinq travées de marchandises
    for k in range(27): p.boite(0, 5.0, 0.1 * k, 0.1 * k + 0.012, 0.0, (16, 26, 54))
    T = ((250, 250, 246), (206, 40, 46), (30, 32, 38), (240, 140, 170), (150, 200, 226), (240, 206, 90))
    for i, y in enumerate((0.3, 1.12, 1.92)):                                         # les T-shirts pendus
        for k in range(3): _tee(p, 0.27 + 0.4 * k, y, 0.38, T[(k * 2 + i) % 6], ('tour', 'coeur', 'raies')[(k + i) % 3])
        p.boite(0.06, 1.28, y + 0.49, y + 0.505, 0.09, (210, 214, 218))
    for i, y in enumerate((0.3, 0.62, 0.94, 1.26, 1.58, 1.9)):                        # les tasses
        p.boite(1.4, 2.3, y - 0.03, y, 0.12, (246, 246, 242)); p.boite(1.4, 2.3, y - 0.045, y - 0.03, 0.1, (206, 40, 46)); [_tasse(p, 1.5 + 0.18 * k, y, 0.058, teinte(R, T[(i + k * (1 + i % 2)) % 6], 0.05), (206, 34, 42) if (i + k * (1 + i % 2)) % 6 != 1 else (250, 250, 246)) for k in range(5)]
    p.boite(2.42, 3.22, 0.3, 2.2, 0.03, (236, 236, 232))                              # le mur d'aimants
    for i in range(15):
        for k in range(8):
            x, y = 2.47 + 0.095 * k, 0.35 + 0.122 * i; c = teinte(R, R.choice(T + ((60, 150, 90), (236, 130, 60), (40, 90, 180))), 0.08); g = R.randrange(4)
            if g == 0: p.boite(x, x + 0.075, y, y + 0.075, 0.045, c); p.boite(x + 0.015, x + 0.06, y + 0.03, y + 0.06, 0.05, (250, 246, 230))
            elif g == 1: p.boule(x + 0.037, y + 0.045, 0.038, 0.045, 0.05, c)
            elif g == 2: _tour(p, x + 0.037, y, 0.11, OR if R.random() < 0.6 else c, 0.04)
            else: p.boite(x, x + 0.08, y + 0.02, y + 0.07, 0.045, c); p.boite(x, x + 0.08, y + 0.02, y + 0.035, 0.05, (250, 250, 246))
    for i, (y, h) in enumerate(((0.3, 0.42), (0.8, 0.36), (1.24, 0.3), (1.62, 0.26), (1.96, 0.26))):      # les tours
        p.boite(3.34, 4.2, y - 0.03, y, 0.13, (246, 246, 242)); n = round(0.86 / (h * 0.44)); w = 0.86 / n; [_tour(p, 3.34 + w * (k + 0.5), y, h * R.uniform(0.9, 1.0), teinte(R, (OR, (196, 200, 206), (206, 128, 92), OR, FER)[(k + i) % 5], 0.05)) for k in range(n)]
    for i in range(5):                                                                # les cartes, en grille
        for k in range(5): x, y = 4.32 + 0.126 * k, 0.32 + 0.38 * i; s = R.choice(((150, 196, 226), (246, 176, 120), (90, 110, 160), (236, 214, 170))); [(p.boite(x, x + 0.11, z, z + 0.155, 0.05, (250, 248, 240)), p.boite(x + 0.008, x + 0.102, z + 0.008, z + 0.147, 0.053, s), p.boite(x + 0.008, x + 0.102, z + 0.008, z + R.uniform(0.03, 0.06), 0.055, R.choice(((90, 120, 90), (110, 104, 110), (60, 90, 130)))), R.random() < 0.6 and _tour(p, x + R.uniform(0.04, 0.07), z + 0.02, 0.115, (80, 66, 70), 0.056)) for z in (y, y + 0.175)]
    p.boite(0, 5.0, 2.36, 2.62, 0.1, (244, 244, 240)); p.boite(0, 5.0, 2.36, 2.41, 0.11, (206, 34, 42)); p.boite(0, 5.0, 2.57, 2.62, 0.11, (32, 74, 164)); p.boite(0, 5.0, 0, 0.12, 0.06, (20, 28, 54))
    for k in range(10):                                                               # la frise des toits
        x = 0.5 * k + 0.25; [p.boite(x + a, x + a + l, 2.41, 2.41 + h, 0.115, (60, 78, 122)) for a, l, h in ((-0.23, 0.09, 0.06), (-0.13, 0.07, 0.085), (0.1, 0.08, 0.07), (0.17, 0.07, 0.05))]; k % 2 == 0 and _tour(p, x + 0.02, 2.41, 0.15, (60, 78, 122), 0.115); k % 2 and (p.boule(x + 0.02, 2.46, 0.05, 0.06, 0.12, (60, 78, 122)), p.boite(x - 0.03, x + 0.07, 2.41, 2.46, 0.12, (60, 78, 122)))
    for x in (0, 1.34, 2.36, 3.28, 4.26, 4.98): p.boite(x, x + 0.022, 0.12, 2.36, 0.14, (236, 236, 232))
    # 2. l'arcade : bois vert, trois travées de niches éclairées sous des cintres, tiroirs en bas, corniche de laiton
    a = 5.0; p.boite(a, MUR, 0, HAUTEUR, 0.0, (30, 66, 54)); p.boite(a, MUR, 0, 0.12, 0.05, (18, 40, 34)); w = (MUR - a) / 3
    for k in range(3):
        x0, x1 = a + w * k + 0.06, a + w * (k + 1) - 0.06; m = (x0 + x1) / 2
        for i in range(2):
            for u in (x0, m + 0.01): q = u + (x1 - x0) / 2 - 0.01; p.boite(u, q, 0.18 + 0.32 * i, 0.46 + 0.32 * i, 0.05, (38, 80, 66)); p.boite(u + 0.03, q - 0.03, 0.21 + 0.32 * i, 0.43 + 0.32 * i, 0.065, (44, 90, 74)); p.boule((u + q) / 2, 0.32 + 0.32 * i, 0.018, 0.018, 0.09, (224, 178, 100))
        p.boite(x0, x1, 0.9, 2.2, 0.0, (0, 0, 0)); p.boule(m, 2.2, (x1 - x0) / 2, 0.16, 0.0, (0, 0, 0), p=0.0); z, X, Y = p._zone(x0, x1, 0.9, 2.2); p.e[z] = 0; p.c[z] = lin((226, 188, 132)); p.g[z] = 1.05
        for i, (y, h) in enumerate(((0.92, 0.36), (1.36, 0.3), (1.76, 0.36))):
            p.boite(x0, x1, y - 0.028, y, 0.13, (52, 100, 82)); p.boite(x0, x1, y - 0.012, y, 0.135, (224, 178, 100)); g = (i + k) % 4; x = x0 + 0.09
            while x < x1 - 0.06:
                if g == 0: _tour(p, x, y, h * R.uniform(0.8, 0.98), teinte(R, R.choice((FER, OR, FER)), 0.08)); x += 0.155
                elif g == 1: p.tour(x, y, [(0, 0.062), (0.035, 0.05), (0.045, 0.045)], 0.05, teinte(R, R.choice(((120, 40, 40), (40, 60, 110), (150, 110, 60))), 0.08)); p.boule(x, y + 0.105, 0.07, 0.07, 0.06, (196, 222, 236), p=0.05); p.boule(x, y + 0.075, 0.055, 0.03, 0.1, (250, 252, 255)); _tour(p, x, y + 0.07, 0.09, FER, 0.11); p.boule(x - 0.025, y + 0.14, 0.012, 0.012, 0.14, (255, 255, 255), g=1.3); x += 0.175
                elif g == 2: r = 0.105; p.boule(x + 0.03, y + r, r, r, 0.03, (246, 242, 230), p=0.02); p.boule(x + 0.03, y + r, r * 0.86, r * 0.86, 0.052, teinte(R, (60, 96, 160), 0.1), p=0.0); p.boule(x + 0.03, y + r, r * 0.72, r * 0.72, 0.054, (246, 242, 230), p=0.0); _tour(p, x + 0.03, y + r * 0.45, r * 1.15, (60, 96, 160), 0.056); x += 0.24
                else: l = R.uniform(0.13, 0.17); c = R.choice(((150, 40, 46), (40, 70, 120), (214, 170, 90), (60, 110, 90), (236, 180, 190))); [(p.boite(x - 0.05, x - 0.05 + l, y + q, y + q + 0.075, 0.06, teinte(R, c, 0.12)), p.boite(x - 0.05, x - 0.05 + l, y + q + 0.065, y + q + 0.077, 0.07, (232, 196, 120)), p.boite(x - 0.05 + l * 0.3, x - 0.05 + l * 0.7, y + q + 0.018, y + q + 0.052, 0.064, (250, 244, 226))) for q in (0, 0.078, 0.156)[:R.randint(2, 3)]]; x += l + 0.03
        for x in (x0 - 0.045, x1): p.boite(x, x + 0.045, 0.14, 2.36, 0.12, (44, 90, 74)); p.boite(x + 0.018, x + 0.027, 0.9, 2.3, 0.13, (224, 178, 100))
        p.boite(x0, x1, 0.85, 0.892, 0.14, (60, 110, 90)); p.boite(x0, x1, 2.12, 2.36, 0.1, (36, 78, 64)); p.boite(x0, x1, 2.105, 2.12, 0.12, (255, 238, 196), 1.7); p.tour(m, 2.17, [(0, 0.12), (0.06, 0.16), (0.12, 0.05)], 0.12, (224, 178, 100))
    p.boite(a, MUR, 2.4, 2.52, 0.13, (44, 90, 74)); p.boite(a, MUR, 2.5, 2.525, 0.15, (224, 178, 100))
    def lampe(X, Y): return np.where(X < a, 0.9 + 0.38 * np.exp(-((Y - 1.8) / 0.8) ** 2), 0.8 + 0.5 * np.exp(-((Y - 1.6) / 0.7) ** 2))
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : la ville dessinée, aucune photo, aucune marque
def _fleche(d, x, y, h, c, l=1.0):
    """La tour, d'un trait : quatre pieds, une arche, deux étages."""
    P = [(x + r * h * l, y - t * h) for t, r in FLECHE]; d.polygon(P + [(2 * x - a, b) for a, b in P[::-1]], fill=c); return P
def _ciel(d, w, h, haut, bas): [d.rectangle([0, h * k / 24, w, h * (k + 1) / 24 + 1], fill=tuple(int(a + (b - a) * k / 23) for a, b in zip(haut, bas))) for k in range(24)]
def _vue(genre, haut, bas, encre=(60, 56, 72)):
    def f(d, w, h):
        _ciel(d, w, h, haut, bas)
        if genre == 'tour': d.ellipse([w * 0.62, h * 0.14, w * 0.84, h * 0.14 + w * 0.22], fill=(255, 238, 190)); d.rectangle([0, h * 0.86, w, h], fill=(92, 130, 84)); _fleche(d, w * 0.42, h * 0.88, h * 0.72, encre); d.ellipse([w * 0.36, h * 0.8, w * 0.48, h * 0.96], fill=(92, 130, 84)); d.rectangle([w * 0.33, h * 0.755, w * 0.51, h * 0.775], fill=encre)
        elif genre == 'arc': x0, x1, y0, y1 = w * 0.14, w * 0.86, h * 0.36, h * 0.86; d.rectangle([x0, y0, x1, y1], fill=(236, 220, 188)); d.rectangle([x0 - w * 0.03, y0, x1 + w * 0.03, y0 + h * 0.05], fill=(212, 192, 156)); d.rectangle([w * 0.38, h * 0.62, w * 0.62, y1], fill=encre); d.ellipse([w * 0.38, h * 0.54, w * 0.62, h * 0.7], fill=encre); d.rectangle([0, y1, w, h], fill=(120, 116, 124)); [d.rectangle([w * a, h * 0.5, w * (a + 0.12), h * 0.6], fill=(212, 192, 156)) for a in (0.2, 0.68)]
        elif genre == 'pont': d.rectangle([0, h * 0.62, w, h], fill=(70, 116, 156)); d.rectangle([0, h * 0.5, w, h * 0.6], fill=(226, 208, 174)); [(d.ellipse([w * (0.06 + 0.32 * k), h * 0.55, w * (0.3 + 0.32 * k), h * 0.85], fill=(46, 80, 116))) for k in range(3)]; [d.rectangle([w * (0.08 + 0.17 * k), h * (0.36 + 0.03 * (k % 2)), w * (0.23 + 0.17 * k), h * 0.5], fill=((236, 222, 196), (214, 200, 176))[k % 2]) for k in range(5)]
        elif genre == 'moulin':
            d.polygon([(w * 0.36, h * 0.9), (w * 0.42, h * 0.46), (w * 0.58, h * 0.46), (w * 0.64, h * 0.9)], fill=(150, 96, 62)); d.polygon([(w * 0.4, h * 0.46), (w * 0.5, h * 0.34), (w * 0.6, h * 0.46)], fill=(90, 60, 50)); d.rectangle([0, h * 0.88, w, h], fill=(96, 136, 82))
            for k in range(4): t = math.pi / 4 + math.pi / 2 * k; c, s = math.cos(t), math.sin(t); r = w * 0.36; d.polygon([(w * 0.5, h * 0.46), (w * 0.5 + r * c - 0.09 * r * 3 * s, h * 0.46 + r * s + 0.27 * r * c), (w * 0.5 + r * c, h * 0.46 + r * s)], fill=(250, 244, 226))
        elif genre == 'domes': d.polygon([(0, h), (0, h * 0.8), (w * 0.5, h * 0.68), (w, h * 0.8), (w, h)], fill=(96, 136, 82)); d.rectangle([w * 0.2, h * 0.52, w * 0.8, h * 0.74], fill=(248, 244, 234)); [(d.ellipse([w * (x - r), h * (y - r * 1.1), w * (x + r), h * (y + r * 0.9)], fill=(248, 244, 234)), d.rectangle([w * (x - 0.01), h * (y - r * 1.3), w * (x + 0.01), h * (y - r)], fill=(214, 206, 190))) for x, y, r in ((0.5, 0.4, 0.15), (0.26, 0.5, 0.08), (0.74, 0.5, 0.08))]; [d.rectangle([w * a, h * 0.6, w * (a + 0.07), h * 0.74], fill=encre) for a in (0.34, 0.465, 0.59)]
        else: d.rectangle([0, h * 0.8, w, h], fill=(110, 112, 126)); d.rectangle([w * 0.48, h * 0.3, w * 0.52, h * 0.86], fill=encre); d.ellipse([w * 0.4, h * 0.16, w * 0.6, h * 0.31], fill=(255, 226, 140)); [d.rectangle([w * a, h * b, w * (a + 0.22), h * 0.8], fill=c) for a, b, c in ((0.0, 0.42, (206, 190, 170)), (0.78, 0.36, (226, 208, 180)))]
    return f
VUES = (('tour', (120, 180, 226), (246, 226, 200)), ('moulin', (246, 170, 120), (252, 226, 170)), ('pont', (150, 196, 230), (240, 236, 220)), ('domes', (90, 150, 214), (200, 226, 240)), ('arc', (236, 150, 140), (252, 220, 170)), ('rue', (50, 64, 120), (150, 130, 170)), ('tour', (60, 60, 120), (236, 130, 110)), ('pont', (246, 180, 130), (250, 226, 180)))
def _cartes(d, w, h):
    from PIL import Image, ImageDraw
    for k, (g, a, b) in enumerate(VUES):
        l, m = int(w / 4), int(h / 2); im = Image.new('RGB', (l, m), (252, 250, 244)); q = Image.new('RGB', (int(l * 0.9), int(m * 0.92))); _vue(g, a, b)(ImageDraw.Draw(q), *q.size); im.paste(q, (int(l * 0.05), int(m * 0.04))); d._image.paste(im, (k % 4 * l, k // 4 * m))
def _affiche(genre, haut, bas, titre, c):
    def f(d, w, h): _vue(genre, haut, bas)(d, w, h * 0.86); d.rectangle([0, h * 0.8, w, h], fill=(250, 244, 228)); mot(d, w / 2, h * 0.95, h * (0.115 if len(titre) < 6 else 0.085), titre, c, 0.16, 0.22)
    return f
def _coeur(d, x, y, r, c): d.ellipse([x - r, y - r * 0.9, x + 0.06 * r, y + 0.15 * r], fill=c); d.ellipse([x - 0.06 * r, y - r * 0.9, x + r, y + 0.15 * r], fill=c); d.polygon([(x - 0.93 * r, y - 0.12 * r), (x + 0.93 * r, y - 0.12 * r), (x, y + r)], fill=c)
def _motif(fond, encre, coeur):
    def f(d, w, h): d.rectangle([0, 0, w, h], fill=fond); _coeur(d, w * 0.5, h * 0.36, w * 0.24, coeur); mot(d, w / 2, h * 0.88, h * 0.2, 'PARIS', encre, 0.18, 0.24)
    return f
def _brode(d, w, h): d.rectangle([0, 0, w, h], fill=(232, 222, 200)); _fleche(d, w / 2, h * 0.74, h * 0.62, (28, 44, 86)); d.ellipse([w * 0.42, h * 0.67, w * 0.58, h * 0.82], fill=(232, 222, 200)); mot(d, w / 2, h * 0.94, h * 0.13, 'PARIS', (206, 34, 42), 0.18, 0.24)
def _plaque(texte):
    def f(d, w, h): d.rectangle([0, 0, w, h], fill=(44, 100, 60)); d.rectangle([w * 0.03, h * 0.09, w * 0.97, h * 0.91], fill=(24, 54, 130)); mot(d, w / 2, h * 0.64, h * 0.26, texte, (250, 250, 246), 0.16, 0.26)
    return f
def _aimants(d, w, h):
    R = random.Random(4); d.rectangle([0, 0, w, h], fill=(238, 238, 234)); T = ((206, 40, 46), (32, 74, 164), (244, 200, 70), (240, 134, 168), (160, 214, 196), (60, 140, 90), (236, 128, 56))
    for i in range(6):
        for k in range(6):
            a = w / 6; x, y, c = a * (k + 0.5), a * (i + 0.5), T[(k * 3 + i * 2) % 7]; g = (k + 2 * i) % 5
            if g == 0: d.rectangle([x - a * 0.38, y - a * 0.3, x + a * 0.38, y + a * 0.3], fill=c); d.rectangle([x - a * 0.3, y - a * 0.02, x + a * 0.3, y + a * 0.2], fill=(250, 246, 232))
            elif g == 1: _fleche(d, x, y + a * 0.42, a * 0.84, (196, 146, 70))
            elif g == 2: _coeur(d, x, y, a * 0.34, c)
            elif g == 3: d.ellipse([x - a * 0.36, y - a * 0.36, x + a * 0.36, y + a * 0.36], fill=c); d.ellipse([x - a * 0.24, y - a * 0.24, x + a * 0.24, y + a * 0.24], fill=(250, 246, 232)); _fleche(d, x, y + a * 0.2, a * 0.4, (60, 56, 72))
            else: d.rectangle([x - a * 0.4, y - a * 0.18, x + a * 0.4, y + a * 0.18], fill=(24, 54, 130)); d.rectangle([x - a * 0.28, y - a * 0.05, x + a * 0.28, y + a * 0.05], fill=(250, 250, 246))
def _treillis(d, w, h):
    """Les croisillons de fer, clairs sur fond sombre ; la couleur vient de la pièce."""
    d.rectangle([0, 0, w, h], fill=(120, 84, 42)); e = max(2, int(w * 0.09)); n = 5
    for k in range(n): a, b = h * k / n, h * (k + 1) / n; d.line([(0, a), (w, b)], fill=(232, 184, 104), width=e); d.line([(w, a), (0, b)], fill=(232, 184, 104), width=e); d.line([(0, a), (w, a)], fill=(244, 200, 120), width=e)
    d.rectangle([0, 0, w * 0.12, h], fill=(244, 200, 120)); d.rectangle([w * 0.88, 0, w, h], fill=(244, 200, 120))
def _boite(d, w, h): d.rectangle([0, 0, w, h], fill=(150, 34, 44)); d.rectangle([w * 0.05, h * 0.1, w * 0.95, h * 0.9], fill=(232, 190, 110)); d.rectangle([w * 0.07, h * 0.14, w * 0.93, h * 0.86], fill=(250, 240, 214)); _fleche(d, w * 0.5, h * 0.8, h * 0.62, (150, 34, 44)); [_coeur(d, w * x, h * 0.5, h * 0.12, (32, 74, 164)) for x in (0.22, 0.78)]
# rangées par étagères dans 192 × 320 : l'ordre compte
IMAGES = {'cartes': (136, 92, _cartes), 'treillis': (22, 72, _treillis), 'affiche-tour': (46, 64, _affiche('tour', (30, 60, 110), (246, 170, 110), 'PARIS', (28, 44, 86))), 'affiche-moulin': (46, 64, _affiche('moulin', (246, 190, 90), (250, 226, 170), 'LA BUTTE', (150, 34, 44))), 'affiche-pont': (46, 64, _affiche('pont', (120, 180, 200), (246, 236, 210), 'LA SEINE', (30, 66, 54))), 'boite': (54, 34, _boite),
          'aimants': (72, 72, _aimants), 'toile': (64, 46, _vue('pont', (246, 190, 150), (250, 232, 200))), 'brode': (40, 48, _brode), 'motif-blanc': (56, 56, _motif((226, 226, 223), (32, 33, 37), (206, 34, 42))), 'motif-nuit': (56, 56, _motif((28, 44, 86), (246, 246, 242), (206, 34, 42))), 'plaque-lilas': (76, 22, _plaque('RUE DES LILAS')), 'plaque-quai': (76, 22, _plaque('QUAI DES ARTS'))}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(12)
    CA._colonnes(Q, 'dalle', [z for k in range(8) for c in [teinte(R, (255, 252, 246) if k % 2 else (222, 214, 204), 0.02)] for z in ((64 * k, 64 * (k + 1), c), (64 * k, 64 * k + 1, (180, 170, 158)))])
    CA._colonnes(Q, 'mariniere', [(8 * k, 8 * k + 3, (40, 56, 104)) for k in range(64)])
    _mur(Q); [Q.tuile(n, feuille(l, h, (240, 238, 230), f) * (1.5 if n == 'treillis' else 1.15), 0.5) for n, (l, h, f) in IMAGES.items()]


# ---------------------------------------------------------------- la tour, à toutes les tailles
def poly(A, P, mat, n):
    """Un polygone convexe de couleur unie, en éventail."""
    [A.face([P[0], *P[i:i + 3]], mat, n) for i in range(1, len(P) - 1, 2)]
def _r(t): return float(np.interp(t, [q[0] for q in FLECHE], [q[1] for q in FLECHE]))
def tronc(A, s, d, z, h, t0, t1, mat, cx=0.0, cy=0.0, r0=None, r1=None, dx=0.0, dy=0.0):
    """Un fût carré de la hauteur `t0` à `t1` (parts de `h`), centré en (cx, cy) en bas, (dx, dy) en haut."""
    r0, r1 = r0 if r0 is not None else _r(t0), r1 if r1 is not None else _r(t1); P = lambda u, v, k: (s + ((cx, dx)[k] + u * (r0, r1)[k]) * h, d + ((cy, dy)[k] + v * (r0, r1)[k]) * h, z + (t0, t1)[k] * h)
    for (a, b), (c, e), n in (((-1, 1), (1, 1), (0, 1)), ((1, 1), (1, -1), (1, 0)), ((1, -1), (-1, -1), (0, -1)), ((-1, -1), (-1, 1), (-1, 0))): A.face([P(a, b, 0), P(c, e, 0), P(c, e, 1), P(a, b, 1)], mat, (*n, 0.15))
def eiffel(A, s, d, z, h, mat, fin=False, trame=None):
    """La tour : quatre pieds écartés, deux étages, la flèche ; `fin` : des arches et des pieds doubles, `trame` : ses croisillons."""
    t = (trame, (0, 0, 1, 1)) if trame else mat
    for a, b, q0, q1 in ((0, 0.17, 0.045, 0.034), (0.19, 0.345, 0.03, 0.022))[:2 if fin else 1]:
        c0, c1 = _r(a) - q0, _r(b) - q1; [tronc(A, s, d, z, h, a, b, t, u * c0, v * c0, q0, q1, u * c1, v * c1) for u in (-1, 1) for v in (-1, 1)]
    if not fin: tronc(A, s, d, z, h, 0.19, 0.35, t)
    [tronc(A, s, d, z, h, a, b, t) for a, b in (((0.365, 0.6), (0.6, 0.84)) if fin else ((0.35, 0.84),))]
    for a, b, w in ((0.165, 0.192, 0.128), (0.34, 0.366, 0.076), (0.84, 0.87, 0.024)): A.bloc(s - w * h, s + w * h, d - w * h, d + w * h, z + a * h, z + b * h, mat, 'fgdahb' if b < 0.2 else 'fgdah')
    A.tour(s, d, z + 0.87 * h, [(0.014 * h, 0), (0.008 * h, 0.05 * h), (0, 0.13 * h)], mat, 4)
    if fin:
        for u, v in ((0, 1), (1, 0), (0, -1), (-1, 0)):                               # les quatre arches, sous le premier étage
            for k in range(6):
                q = [(-0.098 + 0.196 * j / 6, 0.05 + 0.09 * math.sin(math.pi * j / 6)) for j in (k, k + 1)]; M = lambda x, t: (s + (x * abs(v) + u * (_r(t) - 0.006)) * h, d + (x * abs(u) + v * (_r(t) - 0.006)) * h, z + t * h); deux(A, [M(q[0][0], q[0][1]), M(q[1][0], q[1][1]), M(q[1][0], q[1][1] + 0.022), M(q[0][0], q[0][1] + 0.022)], mat, (u, v, 0))
def tour_seule(h, mat, trame=None, fin=True):
    def f(A): w = 0.215 * h; A.bloc(-w, w, -w, w, 0, 0.03, 'c-noir' if mat == 'bronze' else 'c-blanc', 'fgdah'); eiffel(A, 0, 0, 0.03, h - 0.03, mat, fin, trame)
    return f


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def tours(liste):
    """Un rang de petites tours : [(s, d, hauteur, matière)]."""
    def f(A): [eiffel(A, x, y, 0, h, m) for x, y, h, m in liste]
    return f
def globe(A, s, d, r, socle, filet, dedans):
    """Une boule de neige : le socle, la neige, une tour ou des toits ; le verre est peint sur sa face du fond, on voit donc dedans de partout."""
    A.tour(s, d, 0, [(r * 0.95, 0), (r * 0.9, r * 0.35), (r * 0.72, r * 0.5), (r * 0.66, r * 0.56), (0, r * 0.56)], socle, 10); A.tour(s, d, r * 0.14, [(r * 0.955, 0), (r * 0.94, r * 0.1)], filet, 10); c = np.array((s, d, r * 1.42)); n, m = 10, 6
    P = lambda i, j: np.array((math.sin(math.pi * i / m) * math.cos(2 * math.pi * j / n), math.sin(math.pi * i / m) * math.sin(2 * math.pi * j / n), -math.cos(math.pi * i / m)))
    for j in range(n):
        for i in range(1, m): N = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; N = N[:3] if i == m - 1 else N; A.face([c + v * r for v in N], 'c-verre', -np.mean(N, 0), normales=[-v for v in N])
    A.tour(s, d, r * 0.56, [(r * 0.62, 0), (r * 0.66, r * 0.12), (r * 0.4, r * 0.26), (0, r * 0.32)], 'c-neige', 8); z = r * 0.8
    if dedans == 'tour': A.tour(s, d, z, [(q * r * 1.45, t * r * 1.45) for t, q in FLECHE], 'bronze', 4)
    else: [(tourne_bloc(A, s + x * r, d + y * r, z, 0.3 * r, 0.26 * r, q * r, a, m, faces='fgd'), A.tour(s + x * r, d + y * r, z + q * r, [(0.24 * r, 0), (0, 0.28 * r)], 'c-toits', 4)) for x, y, q, a, m in ((-0.3, 0.05, 0.42, 0.2, 'c-creme'), (0.05, -0.05, 0.66, -0.1, 'c-rose'), (0.36, 0.1, 0.36, 0.3, 'c-ciel'))]
    [A.tour(s + x * r, d + y * r, r * q, [(0, 0), (0.035 * r, 0.035 * r), (0, 0.07 * r)], 'c-neige', 4) for x, y, q in ((-0.5, 0.3, 1.5), (0.45, 0.35, 1.75), (0.1, 0.55, 2.0), (-0.25, 0.5, 1.9), (0.55, -0.1, 1.3))]
def boules(A): globe(A, -0.17, -0.02, 0.085, 'c-velours', 'laiton', 'tour'); globe(A, 0.06, -0.05, 0.11, 'c-nuit', 'c-argent', 'toits'); globe(A, 0.26, 0.05, 0.065, 'c-brun', 'laiton', 'tour')
def boule_geante(A): globe(A, 0, 0, 0.17, 'c-velours', 'laiton', 'toits')
def tasse(A, s, d, z, r, m, a, motif=None):
    h = 2.1 * r; A.tour(s, d, z, [(r * 0.94, 0), (r, h * 0.1), (r, h), (r * 0.86, h), (r * 0.82, h * 0.5), (0, h * 0.5)], m, 10); c, q = math.cos(a), math.sin(a); tube(A, [(s + c * r * x, d + q * r * x, z + h * y) for x, y in ((0.95, 0.8), (1.55, 0.76), (1.6, 0.36), (0.95, 0.22))], r * 0.13, m, 4)
    if motif: tuile(A, motif, s - r * 0.62, s + r * 0.62, z + h * 0.2, z + h * 0.82, d + r + 0.001)
def tasses(A):
    """Six tasses, deux empilées."""
    for k, (x, y, z, m, a, t) in enumerate(((-0.22, 0.03, 0, 'c-blanc', 2.8, 'motif-blanc'), (-0.07, -0.05, 0, 'c-rouge', 0.3, None), (0.08, 0.05, 0, 'c-nuit', 0.4, 'motif-nuit'), (0.23, -0.04, 0, 'c-jaune', 0.2, None), (-0.07, -0.05, 0.096, 'c-ciel', 2.6, None), (0.23, 0.12, 0, 'c-rose', 0.5, None))): tasse(A, x, y, z, 0.045, m, a, t)
def tourniquet_cartes(A):
    """Le tourniquet à cartes postales, 1,72 m : quatre faces de cinq rangs, deux cartes par rang."""
    A.tour(0, 0, 0, [(0.24, 0), (0.24, 0.025), (0.05, 0.05), (0.022, 0.07), (0.022, 1.66)], 'c-noir', 12); R = random.Random(3); w = 0.115
    for g in range(4):
        t = math.pi / 2 * g + 0.35; c, q = math.cos(t), math.sin(t); M = lambda u, v, z: (u * c - v * q, u * q + v * c, z); n = lambda v: (-v * q, v * c, 0)
        for x in (-0.12, 0.12): A.face([M(x, 0.1, 0.42), M(x + 0.008 * (1 if x < 0 else -1), 0.1, 0.42), M(x + 0.008 * (1 if x < 0 else -1), 0.1, 1.62), M(x, 0.1, 1.62)], 'acier', n(1))
        for i in range(6):
            z = 0.42 + 0.2 * i; A.face([M(-0.12, 0.135, z), M(0.12, 0.135, z), M(0.12, 0.135, z + 0.028), M(-0.12, 0.135, z + 0.028)], 'acier', n(1)); A.face([M(-0.12, 0.135, z + 0.001), M(0.12, 0.135, z + 0.001), M(0.12, 0.1, z + 0.001), M(-0.12, 0.1, z + 0.001)], 'acier', (0, 0, 1))
            for k in (0, 1):
                if R.random() < 0.06: continue
                e = R.randrange(8); x0 = -w + 0.004 + k * w; A.face([M(x0, 0.128, z + 0.004), M(x0 + w - 0.01, 0.128, z + 0.004), M(x0 + w - 0.01, 0.106, z + 0.165), M(x0, 0.106, z + 0.165)], ('cartes', (e % 4 / 4 + 0.004, 1 - (e // 4 + 1) / 2 + 0.005, (e % 4 + 1) / 4 - 0.004, 1 - e // 4 / 2 - 0.005)), n(1))
    A.tour(0, 0, 1.66, [(0.14, 0), (0.14, 0.05), (0.02, 0.06), (0, 0.06)], 'c-rouge', 12)
def porte_cles(A):
    """Le tourniquet à porte-clés du comptoir : trois couronnes, une pluie de petites tours et de cœurs."""
    A.tour(0, 0, 0, [(0.11, 0), (0.11, 0.015), (0.012, 0.03), (0.012, 0.5), (0.03, 0.51), (0, 0.53)], 'laiton', 10); T = ('laiton', 'c-rouge', 'c-argent', 'c-bleu', 'c-cuivre', 'c-rose', 'laiton', 'c-noir')
    for i, z in enumerate((0.19, 0.33, 0.47)):
        A.tour(0, 0, z, [(0.012, 0.004), (0.12, 0), (0.12, 0.008), (0.012, 0.012)], 'laiton', 10)
        for k in range(9):
            t = 2 * math.pi * (k + 0.5 * i) / 9; x, y = 0.114 * math.cos(t), 0.114 * math.sin(t); m = T[(k * 3 + i) % 8]; A.tour(x, y, z - 0.03, [(0.002, 0), (0.002, 0.03)], 'c-argent', 3)
            if (k + i) % 3: A.tour(x, y, z - 0.11, [(0.018, 0), (0.0055, 0.03), (0, 0.08)], m, 4)
            else: A.fuseau((x, y, z - 0.09), (x, y, z - 0.03), 0.022, m, 5, 2, 0.5, 0.1)
def _repere(s, d, z, a): c, q = math.cos(a), math.sin(a); return (lambda u, v, e: (s + u * c - v * q, d + u * q + v * c, z + e)), (lambda u, v, e=0: (u * c - v * q, u * q + v * c, e))
def tee(A, s, d, z, l, mat, a=0.0, motif=None, ep=0.045, dos=True):
    """Un T-shirt de `l` m de large aux épaules, bas à `z` : le corps, les manches, l'encolure ; `a` : tourné."""
    M, N = _repere(s, d, z, a); h = l * 1.3; w = l * 0.36; e = ep / 2; m = l * 0.6
    B = [(-w * 1.05, 0), (w * 1.05, 0), (w, h * 0.7), (l * 0.18, h), (-l * 0.18, h), (-w, h * 0.7)]; G = [(w, h * 0.66), (m, h * 0.6), (m * 0.96 + 0.03, h * 0.78), (l * 0.3, h * 0.955)]; E = [(w, h * 0.7), (l * 0.3, h * 0.955), (l * 0.18, h)]
    for v in (1, -1) if dos else (1,):
        A.face([M(x, v * e, y) for x, y in B[:3] + B[5:]], mat, N(0, v), u=[y for x, y in B[:3] + B[5:]]); A.face([M(x, v * e, y) for x, y in B[2:]], mat, N(0, v, 0.3), u=[y for x, y in B[2:]]); [A.face([M(g * x, v * e * 0.8, y) for x, y in Q], mat, N(0.2 * g, v), u=[y for x, y in Q]) for g in (1, -1) for Q in (G, E)]
    for g in (1, -1): A.face([M(g * w * 1.05, -e, 0), M(g * w * 1.05, e, 0), M(g * w, e, h * 0.7), M(g * w, -e, h * 0.7)], mat, N(g, 0)); A.face([M(g * m, -e * 0.8, h * 0.6), M(g * m, e * 0.8, h * 0.6), M(g * l * 0.3, e * 0.8, h * 0.955), M(g * l * 0.3, -e * 0.8, h * 0.955)], mat, N(g, 0, 1)); A.face([M(g * l * 0.3, -e, h * 0.955), M(g * l * 0.3, e, h * 0.955), M(g * l * 0.18, e, h), M(g * l * 0.18, -e, h)], mat, N(0.2 * g, 0, 1))
    A.face([M(-l * 0.13, e + 0.002, h * 1.0), M(-l * 0.06, e + 0.002, h * 0.93), M(l * 0.06, e + 0.002, h * 0.93), M(l * 0.13, e + 0.002, h * 1.0)], 'c-noir' if mat in ('c-blanc', 'mariniere') else 'c-gris', N(0, 1))
    if motif: x = l * 0.2; A.face([M(-x, e + 0.003, h * 0.44), M(x, e + 0.003, h * 0.44), M(x, e + 0.003, h * 0.44 + 2 * x), M(-x, e + 0.003, h * 0.44 + 2 * x)], (motif, (0, 0, 1, 1)), N(0, 1))
def tee_pendu(mat, motif):
    """Un T-shirt sur son pied de vitrine, cintre de bois."""
    def f(A): A.tour(0, 0, 0, [(0.13, 0), (0.13, 0.018), (0.014, 0.03), (0.014, 1.0)], 'c-noir', 10); A.tour(0, 0, 1.0, [(0.02, 0), (0.024, 0.02), (0, 0.045)], 'laiton', 8); tee(A, 0, 0.0, 0.42, 0.44, mat, 0, motif, 0.09)
    return f
def portant(A):
    """Un portant roulant de T-shirts, vus en éventail."""
    w = 0.52; [(tube(A, [(g * w, 0, 0.05), (g * w, 0, 1.42)], 0.014, 'acier', 5), tube(A, [(g * w, -0.22, 0.05), (g * w, 0.22, 0.05)], 0.014, 'acier', 4), [A.tour(g * w, y, 0, [(0.02, 0), (0.025, 0.02), (0.02, 0.04)], 'c-noir', 6) for y in (-0.2, 0.2)]) for g in (-1, 1)]; tube(A, [(-w, 0, 1.42), (w, 0, 1.42)], 0.014, 'acier', 5); R = random.Random(8)
    for k, m in enumerate(('c-blanc', 'c-rouge', 'mariniere', 'c-nuit', 'c-rose', 'c-blanc', 'c-ciel', 'c-noir')): x = -0.41 + 0.115 * k; tee(A, x, 0, 0.78 + R.uniform(-0.01, 0.01), 0.42, m, 1.12 + R.uniform(-0.08, 0.08), ('motif-blanc', None, None, 'motif-nuit')[k % 4] if m in ('c-blanc', 'c-nuit') else None, 0.03); A.tour(x, 0, 1.32, [(0.004, 0), (0.004, 0.115)], 'acier', 3)
def plies(A):
    """Trois piles de T-shirts pliés, le motif sur le dessus."""
    R = random.Random(5)
    for k, (x, n, T, t) in enumerate(((-0.3, 5, ('c-blanc', 'c-gris', 'c-blanc', 'c-ciel'), 'motif-blanc'), (0.0, 4, ('c-nuit', 'c-rouge', 'c-nuit', 'c-noir'), 'motif-nuit'), (0.3, 6, ('mariniere', 'c-rose', 'mariniere', 'c-blanc'), 'motif-blanc'))):
        for i in range(n): tourne_bloc(A, x, 0, 0.032 * i, 0.25, 0.3, 0.03, R.uniform(-0.05, 0.05), T[(n - 1 - i) % 4], faces='fgdh')
        z = 0.032 * n; A.face([(x - 0.075, 0.08, z), (x + 0.075, 0.08, z), (x + 0.075, -0.07, z), (x - 0.075, -0.07, z)], (t, (0, 0, 1, 1)), (0, 0, 1))
def sacs(A):
    """Un pied et trois sacs de toile brodés."""
    A.tour(0, 0, 0, [(0.16, 0), (0.16, 0.02), (0.016, 0.03), (0.016, 1.3), (0, 1.32)], 'c-noir', 10)
    for k, (t, z, g) in enumerate(((0.0, 0.66, 1.0), (2.1, 0.6, 0.94), (-2.1, 0.6, 0.94))):
        M, N = _repere(0.13 * math.sin(-t), 0.13 * math.cos(t), z, t); w, h = 0.18 * g, 0.4 * g; [A.face([M(-w, v, 0), M(w, v, 0), M(w * 0.96, v * 0.4, h), M(-w * 0.96, v * 0.4, h)], 'toile', N(0, v)) for v in (0.04, -0.03)]; [A.face([M(q * w, -0.03, 0), M(q * w, 0.04, 0), M(q * w * 0.96, 0.016, h), M(q * w * 0.96, -0.012, h)], 'toile', N(q, 0)) for q in (-1, 1)]
        A.face([M(-w * 0.7, 0.0395, h * 0.1), M(w * 0.7, 0.0395, h * 0.1), M(w * 0.7, 0.021, h * 0.9), M(-w * 0.7, 0.021, h * 0.9)], ('brode', (0, 0, 1, 1)), N(0, 1)); [tube(A, [M(-w * 0.5, v, h * 0.98), M(-w * 0.2, v - 0.05, h * 1.5), M(w * 0.2, v - 0.05, h * 1.5), M(w * 0.5, v, h * 0.98)], 0.008, 'c-nuit', 4) for v in (0.018,)]; tube(A, [(0, 0, z + h * 1.42), M(0, -0.03, h * 1.47)], 0.006, 'acier', 3)
def berets(A):
    """Trois bérets sur leurs pieds de bois, à trois hauteurs."""
    for x, y, h, m, a in ((-0.2, 0.0, 0.3, 'c-rouge', 0.3), (0.04, -0.08, 0.46, 'c-marine', -0.4), (0.24, 0.06, 0.22, 'c-gardenia', 0.9)):
        A.tour(x, y, 0, [(0.07, 0), (0.07, 0.015), (0.015, 0.03), (0.015, h - 0.05), (0.06, h - 0.02), (0.075, h + 0.02)], 'chene', 9); c, q = math.cos(a), math.sin(a); A.tour(x, y, h, [(0.088, 0), (0.09, 0.025)], m, 12); A.tour(x + 0.02 * c, y + 0.02 * q, h + 0.025, [(0.09, 0), (0.135, 0.02), (0.14, 0.04), (0.11, 0.065), (0.04, 0.075), (0, 0.075)], m, 12); A.tour(x + 0.02 * c, y + 0.02 * q, h + 0.098, [(0.006, 0), (0.004, 0.022), (0, 0.022)], m, 4)
def foulards(A):
    """Un porte-foulards : un cercle, sept carrés de soie noués qui tombent."""
    A.tour(0, 0, 0, [(0.15, 0), (0.15, 0.02), (0.014, 0.03), (0.014, 0.95), (0, 0.97)], 'laiton', 10); tube(A, [(0.15 * math.cos(math.pi * k / 5), 0.15 * math.sin(math.pi * k / 5), 0.9) for k in range(10)], 0.007, 'laiton', 4, True); tube(A, [(-0.15, 0, 0.9), (0.15, 0, 0.9)], 0.006, 'laiton', 3)
    for k, m in enumerate(('c-rouge', 'c-nuit', 'c-rose', 'c-jaune', 'c-menthe', 'c-violet', 'c-blanc')): t = 2 * math.pi * k / 7 + 0.25; x, y = 0.155 * math.cos(t), 0.155 * math.sin(t); b = 0.34 + 0.05 * (k % 3); A.tour(x, y, b, [(0.0, 0), (0.05, 0.03), (0.034, 0.26), (0.02, 0.5), (0.03, 0.54), (0, 0.925 - b)], m, 6); A.tour(x, y, b + 0.02, [(0.052, 0), (0.049, 0.03)], ('c-blanc', 'c-ciel', 'c-velours')[k % 3], 6)
def parapluie(A):
    """Un parapluie ouvert, pendu au plafond (à poser à z = 2,2) : huit quartiers bleus, blancs et rouges, sa canne dessous."""
    for k in range(8):
        a, b = 2 * math.pi * k / 8, 2 * math.pi * (k + 1) / 8; m = ('c-bleu', 'c-blanc', 'c-rouge', 'c-blanc')[k % 4]; P = lambda t, r, z: (r * math.cos(t), r * math.sin(t), z); n = (math.cos((a + b) / 2), math.sin((a + b) / 2), 1.6)
        for Q in ([P(a, 0.0, 0.42), P(b, 0.26, 0.36), P(a, 0.26, 0.36)], [P(a, 0.26, 0.36), P(b, 0.26, 0.36), P(b, 0.44, 0.22), P(a, 0.44, 0.22)]): deux(A, Q, m, n)
    A.tour(0, 0, 0.02, [(0.007, 0), (0.007, 0.46), (0.003, 0.47), (0.003, HAUT - 2.22)], 'c-noir', 4); tube(A, [(0, 0, 0.02), (0.01, 0, -0.03), (0.05, 0, -0.05), (0.08, 0, -0.02)], 0.011, 'chene', 5)
def coq(A):
    """Un coq de peluche tricolore, crête rouge."""
    A.fuseau((0, -0.12, 0.13), (0, 0.13, 0.13), 0.1, 'c-blanc', 9, 5, 1, 0.45); A.fuseau((0, 0.07, 0.15), (0, 0.13, 0.33), 0.062, 'c-blanc', 8, 4, 1, 0.6); balle(A, 0, 0.13, 0.28, 0.05, 'c-blanc', 8, 5); A.tour(0, 0.13, 0.36, [(0.012, 0)] + [(0.016, 0.01), (0, 0.045)], 'c-crete', 5); [A.fuseau((0, 0.1 + 0.03 * k, 0.36), (0, 0.095 + 0.03 * k, 0.42 - 0.01 * k), 0.014, 'c-crete', 5, 2, 1, 0.4) for k in range(3)]; A.fuseau((0, 0.17, 0.33), (0, 0.215, 0.32), 0.016, 'c-jaune', 5, 2, 1, 0.2); A.fuseau((0, 0.165, 0.31), (0, 0.17, 0.26), 0.012, 'c-crete', 5, 2, 1, 0.6)
    for g in (-1, 1): balle(A, g * 0.035, 0.158, 0.335, 0.009, 'c-noir', 5, 3); A.fuseau((g * 0.095, 0.07, 0.15), (g * 0.105, -0.1, 0.13), 0.055, 'c-bleu', 6, 3, 0.4, 0.4); A.fuseau((g * 0.05, 0.02, 0.0), (g * 0.05, 0.02, 0.07), 0.016, 'c-jaune', 5, 2, 1, 0.9); A.bloc(g * 0.05 - 0.03, g * 0.05 + 0.03, 0.0, 0.08, 0, 0.014, 'c-jaune', 'fgdh')
    for k, m in enumerate(('c-bleu', 'c-rouge', 'c-blanc', 'c-bleu', 'c-rouge')): t = 0.35 + 0.28 * k; tube(A, [(0.03 * (k - 2), -0.1, 0.16), (0.045 * (k - 2), -0.2, 0.28 + 0.03 * (k % 3)), (0.055 * (k - 2), -0.29, 0.25 + 0.04 * (k % 2))], 0.022, m, 5)
def assiettes(A):
    """Deux assiettes peintes sur leurs chevalets, une troisième devant."""
    for x, y, r, m, k in ((-0.2, -0.04, 0.13, 'c-bleu', 0), (0.12, -0.05, 0.15, 'c-sapin', 1), (0.31, 0.08, 0.08, 'c-velours', 3)):
        P = lambda q, dd: [(x + q * math.cos(t), y + dd - 0.25 * q * math.sin(t), 0.02 + r + q * math.sin(t) * 0.97) for t in (math.pi * j / 7 for j in range(14))]
        for q, dd, c in ((r, 0, 'c-blanc'), (r * 0.94, 0.003, m), (r * 0.76, 0.006, 'c-blanc')): poly(A, P(q, dd), c, (0, 1, 0.25))
        poly(A, P(r, -0.01), 'c-creme', (0, -1, -0.25)); q = r * 0.5; e = 0.25 * q; A.face([(x - q, y + 0.01 + e, 0.02 + r - q), (x + q, y + 0.01 + e, 0.02 + r - q), (x + q, y + 0.01 - e, 0.02 + r + q), (x - q, y + 0.01 - e, 0.02 + r + q)], ('cartes', (k / 4 + 0.02, 0.54, (k + 1) / 4 - 0.02, 0.96)), (0, 1, 0.25)); [tube(A, [(x + g * r * 0.5, y + 0.09, 0.02), (x + g * r * 0.5, y + 0.02, 0.012), (x + g * r * 0.4, y - 0.09, 0.012)], 0.006, 'laiton', 3) for g in (-1, 1)]
def boites(A):
    """Une pyramide de boîtes de biscuits en fer."""
    for z, l in ((0, (-0.2, 0.05, 0.3)), (0.13, (-0.08, 0.17)), (0.26, (0.05,))):
        for k, x in enumerate(l): a = (-0.06, 0.04, 0.08)[k]; tourne_bloc(A, x - 0.05, 0, z, 0.21, 0.13, 0.115, a, 'c-velours'); tourne_bloc(A, x - 0.05, 0, z + 0.1, 0.216, 0.136, 0.03, a, 'laiton'); M, N = _repere(x - 0.05, 0, z, a); A.face([M(-0.1, 0.067, 0.004), M(0.1, 0.067, 0.004), M(0.1, 0.067, 0.098), M(-0.1, 0.067, 0.098)], ('boite', (0, 0, 1, 1)), N(0, 1))
def casquettes(A):
    """Des casquettes sur un arbre de fil, visières tournées de tous côtés."""
    A.tour(0, 0, 0, [(0.13, 0), (0.13, 0.015), (0.01, 0.025), (0.01, 0.78), (0, 0.8)], 'acier', 10)
    for k, (z, m, v) in enumerate(((0.16, 'c-rouge', 'c-nuit'), (0.36, 'c-blanc', 'c-rouge'), (0.56, 'c-nuit', 'c-nuit'), (0.74, 'c-ciel', 'c-blanc'))):
        a = (1.2, 1.9, 1.45, 1.75)[k]; c, q = math.cos(a), math.sin(a); A.tour(0, 0, z, [(0.088, 0), (0.09, 0.04), (0.07, 0.085), (0.03, 0.105), (0, 0.108)], m, 10); M = lambda u, w, e: (u * c - w * q, u * q + w * c, z + e); V = [M(0.08 * math.sin(t) + (0.105 * math.sin(t) if 0 < t < math.pi else 0), 0.075 * math.cos(t), 0.004 - 0.02 * math.sin(t)) for t in (math.pi * j / 5 for j in range(6))]; poly(A, V, v, (0, 0, 1)); poly(A, V, v, (0, 0, -1)); A.tour(0, 0, z + 0.104, [(0.01, 0), (0, 0.012)], v, 5)
def drapeaux(A):
    """Un pot de petits drapeaux tricolores."""
    A.tour(0, 0, 0, [(0.06, 0), (0.075, 0.16), (0.066, 0.16), (0.06, 0.12), (0, 0.12)], 'c-blanc', 10); A.tour(0, 0, 0.06, [(0.0685, 0), (0.072, 0.04)], 'c-rouge', 10)
    for k in range(6):
        a = 1.05 * k + 0.4; r = 0.1 + 0.03 * (k % 2); x, y, z = r * math.cos(a), r * math.sin(a) * 0.7, 0.42 + 0.05 * (k % 3); tube(A, [(x * 0.3, y * 0.3, 0.122), (x, y, z)], 0.0035, 'c-creme', 3); b = 0.3 * math.sin(2 * k); c, q = math.cos(b), math.sin(b)
        for i, m in enumerate(('c-bleu', 'c-blanc', 'c-rouge')): u, v = 0.045 * i, 0.045 * (i + 1); e = lambda t: 0.008 * math.sin(t * 45); deux(A, [(x + u * c, y + u * q + e(u), z - 0.095), (x + v * c, y + v * q + e(v), z - 0.095), (x + v * c, y + v * q + e(v), z), (x + u * c, y + u * q + e(u), z)], m, (-q, c, 0))
def chevalet(A):
    """Un chevalet de peintre et sa toile : le pont, le fleuve, au couchant."""
    [tube(A, [(x * 1.2, y, 0), (x * 0.25, -0.02, 1.5)], 0.014, 'chene', 4) for x, y in ((-0.28, 0.16), (0.28, 0.16))]; tube(A, [(0, -0.36, 0), (0, -0.03, 1.45)], 0.014, 'chene', 4); A.bloc(-0.34, 0.34, 0.05, 0.13, 0.62, 0.65, 'chene', 'fgdhb'); w = 0.36; F = lambda x, z, e: (x, 0.1 + e - 0.075 * (z - 0.65) / 0.52, z)
    A.face([F(-w, 0.65, 0), F(w, 0.65, 0), F(w, 1.17, 0), F(-w, 1.17, 0)], ('toile', (0, 0, 1, 1)), (0, 1, 0.14)); A.face([F(w, 0.65, -0.025), F(-w, 0.65, -0.025), F(-w, 1.17, -0.025), F(w, 1.17, -0.025)], 'toile', (0, -1, -0.14)); [A.face([F(g * w, 0.65, -0.025), F(g * w, 0.65, 0), F(g * w, 1.17, 0), F(g * w, 1.17, -0.025)], 'toile', (g, 0, 0)) for g in (-1, 1)]; A.face([F(-w, 1.17, 0), F(w, 1.17, 0), F(w, 1.17, -0.025), F(-w, 1.17, -0.025)], 'toile', (0, 0, 1))
def reverbere(A):
    """Un réverbère de fonte, 2,15 m, sa lanterne allumée."""
    A.tour(0, 0, 0, [(0.15, 0), (0.15, 0.06), (0.1, 0.1), (0.085, 0.3), (0.05, 0.36), (0.035, 0.42), (0.028, 1.55), (0.05, 1.58), (0.05, 1.62), (0.025, 1.64), (0.025, 1.7)], 'c-sapin', 10); tube(A, [(-0.16, 0, 1.5), (0.16, 0, 1.5)], 0.012, 'c-sapin', 4); z = 1.7
    A.tour(0, 0, z, [(0.06, 0), (0.115, 0.28)], 'c-ambre', 4, k=1.9); A.tour(0, 0, z + 0.28, [(0.14, 0), (0.14, 0.02), (0.05, 0.1), (0.05, 0.13), (0.0, 0.17)], 'c-sapin', 4)
    for k in range(4): t = math.pi / 2 * k; tube(A, [(0.063 * math.cos(t), 0.063 * math.sin(t), z), (0.12 * math.cos(t), 0.12 * math.sin(t), z + 0.28)], 0.008, 'c-sapin', 3)
def aimants(A):
    """Un panneau d'aimants sur pied, incliné, un second rang en relief."""
    w = 0.34; F = lambda x, z, e: (x, 0.1 + e - 0.12 * z / 1.3, z); [tube(A, [(g * w, -0.2, 0), (g * w, -0.06, 1.3)], 0.012, 'c-blanc', 4) for g in (-1, 1)]; A.face([F(-w, 0.5, 0), F(w, 0.5, 0), F(w, 1.3, 0), F(-w, 1.3, 0)], ('aimants', (0, 0, 1, 1)), (0, 1, 0.1)); A.face([F(w, 0.0, -0.02), F(-w, 0.0, -0.02), F(-w, 1.3, -0.02), F(w, 1.3, -0.02)], 'c-blanc', (0, -1, -0.1)); A.face([F(-w, 0.0, 0), F(w, 0.0, 0), F(w, 0.5, 0), F(-w, 0.5, 0)], 'c-rouge', (0, 1, 0.1)); A.face([F(-w, 1.3, 0), F(w, 1.3, 0), F(w, 1.3, -0.02), F(-w, 1.3, -0.02)], 'c-blanc', (0, 0, 1)); [A.face([F(g * w, 0, -0.02), F(g * w, 0, 0), F(g * w, 1.3, 0), F(g * w, 1.3, -0.02)], 'c-blanc', (g, 0, 0)) for g in (-1, 1)]
    R = random.Random(2); T = ('c-jaune', 'c-rouge', 'c-ciel', 'laiton', 'c-rose', 'c-menthe')
    for k in range(12): x, z = -0.26 + 0.17 * (k % 4) + R.uniform(-0.02, 0.02), 0.6 + 0.25 * (k // 4) + R.uniform(-0.03, 0.03); y = F(0, z, 0)[1]; eiffel_plat(A, x, y + 0.004, z, 0.1, T[k % 6]) if k % 3 == 0 else A.bloc(x - 0.03, x + 0.03, y - 0.01, y + 0.012, z, z + 0.045, T[k % 6], 'fgdhb')
def eiffel_plat(A, s, d, z, h, m): [A.face([(s - r * h, d, z + t * h), (s + r * h, d, z + t * h), (s + q * h, d, z + v * h), (s - q * h, d, z + v * h)], m, (0, 1, 0)) for (t, r), (v, q) in zip(FLECHE[::2], FLECHE[2::2])]
def bac_cartes(A):
    """Un bac de cartes et de gravures sur tréteaux, à feuilleter."""
    [tube(A, [(x * 1.1, y * 1.25, 0), (x, y, 0.72)], 0.016, 'chene', 4) for x in (-0.36, 0.36) for y in (-0.18, 0.18)]; A.bloc(-0.45, 0.45, -0.25, 0.25, 0.72, 0.92, 'chene', 'fgda'); A.plat(-0.45, 0.45, -0.25, 0.25, 0.72, 'chene', False); [A.bloc(x - 0.008, x + 0.008, -0.24, 0.24, 0.74, 0.93, 'chene', 'gdh') for x in (-0.15, 0.15)]; A.plat(-0.44, 0.44, -0.24, 0.24, 0.76, 'c-brun')
    for i in range(3):
        for k in range(5): x, y = -0.3 + 0.3 * i, -0.2 + 0.09 * k; e = (3 * i + 2 * k) % 8; q = 0.012 * ((i + k) % 3); A.face([(x - 0.12, y, 0.77), (x + 0.12, y, 0.77), (x + 0.12, y - 0.05, 1.03 + q), (x - 0.12, y - 0.05, 1.03 + q)], ('cartes', (e % 4 / 4 + 0.004, 1 - (e // 4 + 1) / 2 + 0.005, (e % 4 + 1) / 4 - 0.004, 1 - e // 4 / 2 - 0.005)), (0, 1, 0.2)); A.face([(x + 0.12, y - 0.004, 0.77), (x - 0.12, y - 0.004, 0.77), (x - 0.12, y - 0.054, 1.03 + q), (x + 0.12, y - 0.054, 1.03 + q)], 'c-papier', (0, -1, -0.2))
def gradins(A):
    """Une table à trois gradins blancs filetés de rouge, garnie : tasses, tours, boules, boîtes. Se voit de tous côtés."""
    for l, p, z0, z1 in ((0.6, 0.36, 0, 0.62), (0.46, 0.24, 0.62, 0.86), (0.3, 0.12, 0.86, 1.1)): A.bloc(-l, l, -p, p, z0, z1, 'c-blanc', 'fgdah', 0.6); [A.pan(-l, l, z1 - 0.035, z1 - 0.012, g * (p + 0.002), 'c-rouge', dos=g < 0) for g in (1, -1)]
    [eiffel(A, x, 0, 1.1, h, m) for x, h, m in ((-0.2, 0.26, 'bronze'), (0.0, 0.36, 'laiton'), (0.2, 0.24, 'c-argent'))]; [tasse(A, x, 0.18, 0.86, 0.036, m, a) for x, m, a in ((-0.36, 'c-rouge', 0.3), (-0.2, 'c-blanc', 2.8), (0.02, 'c-nuit', 0.4), (0.3, 'c-jaune', 0.3))]
    for x, m, n in ((-0.48, 'c-rose', 'c-blanc'), (-0.24, 'c-nuit', 'c-rouge'), (0.06, 'mariniere', 'c-ciel'), (0.36, 'c-velours', 'laiton')): tourne_bloc(A, x, 0.3, 0.62, 0.17, 0.1, 0.05, 0.05, m, faces='fgdh'); tourne_bloc(A, x, 0.3, 0.67, 0.17, 0.1, 0.045, -0.06, n, faces='fgdh')
def cube(mat, l, h, filet=None):
    """Un socle de vitrine, dessus à `h`."""
    def f(A): A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0, h, mat, 'fgdah', 0.6); filet and A.pan(-l / 2, l / 2, h - 0.035, h - 0.015, l / 2 + 0.002, filet)
    return f
def plaque(nom):
    def f(A): A.pan(-0.32, 0.32, -0.095, 0.095, 0.014, (nom, (0, 0, 1, 1))); A.bloc(-0.32, 0.32, -0.01, 0.0135, -0.095, 0.095, 'c-herbe', 'gdhb')
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def rail(A):
    """Un rail de trois projecteurs."""
    A.bloc(-0.6, 0.6, -0.015, 0.015, 0.77, 0.8, 'c-noir', 'fagdb')
    for x, y in ((-0.42, 0.05), (0.0, -0.05), (0.42, 0.05)): A.tour(x, 0, 0.7, [(0.006, 0), (0.006, 0.07)], 'c-noir', 4); A.fuseau((x, -y, 0.72), (x, y, 0.58), 0.045, 'c-noir', 8, 2, 1, 0.85); A.tour(x, y * 0.98, 0.574, [(0, 0), (0.036, 0.004)], 'lumiere', 8, k=2.6)
def lanterne(A): A.tour(0, 0, 0, [(0, 0), (0.05, 0.0), (0.1, 0.24)], 'c-ambre', 6, k=1.9); A.tour(0, 0, 0.24, [(0.12, 0), (0.12, 0.015), (0.045, 0.08), (0.02, 0.1), (0.006, 0.11), (0.006, HAUT - 2.15 - 0.24)], 'laiton', 6); [tube(A, [(0.052 * math.cos(math.pi / 3 * k), 0.052 * math.sin(math.pi / 3 * k), 0), (0.103 * math.cos(math.pi / 3 * k), 0.103 * math.sin(math.pi / 3 * k), 0.24)], 0.005, 'laiton', 3) for k in range(6)]


PIECES = {
    'tour-geante': tour_seule(1.62, 'laiton', 'treillis'), 'tour-bronze': tour_seule(0.92, 'bronze'), 'tour-doree': tour_seule(0.62, 'laiton'), 'tours-metal': tours([(-0.27, 0, 0.2, 'c-cuivre'), (-0.13, 0.06, 0.13, 'laiton'), (0.0, -0.03, 0.3, 'laiton'), (0.13, 0.07, 0.12, 'c-argent'), (0.26, 0, 0.22, 'c-argent')]),
    'tours-couleur': tours([(-0.25, 0.03, 0.17, 'c-rose'), (-0.12, -0.03, 0.24, 'c-noir'), (0.02, 0.05, 0.15, 'c-bleu'), (0.14, -0.03, 0.22, 'c-rouge'), (0.27, 0.03, 0.16, 'c-blanc')]),
    'boules-neige': boules, 'boule-geante': boule_geante, 'tasses': tasses, 'tourniquet-cartes': tourniquet_cartes, 'porte-cles': porte_cles, 'aimants': aimants, 'bac-cartes': bac_cartes,
    'tee-blanc': tee_pendu('c-blanc', 'motif-blanc'), 'tee-nuit': tee_pendu('c-nuit', 'motif-nuit'), 'tee-mariniere': tee_pendu('mariniere', None), 'portant': portant, 'plies': plies, 'sacs': sacs, 'berets': berets, 'foulards': foulards, 'casquettes': casquettes, 'coq': coq,
    'assiettes': assiettes, 'boites': boites, 'drapeaux': drapeaux, 'chevalet': chevalet, 'reverbere': reverbere, 'gradins': gradins, 'parapluie': parapluie,
    'socle-rouge': cube('c-rouge', 0.42, 0.24), 'socle-bleu': cube('c-nuit', 0.4, 0.4), 'socle-vert': cube('c-sapin', 0.42, 0.24, 'laiton'), 'socle-vert-haut': cube('c-sapin', 0.4, 0.42, 'laiton'),
    'affiche-tour': K.tableau('affiche-tour', 0.3, 0.42, 'c-noir'), 'affiche-moulin': K.tableau('affiche-moulin', 0.3, 0.42, 'laiton'), 'affiche-pont': K.tableau('affiche-pont', 0.3, 0.42, 'chene'), 'plaque-lilas': plaque('plaque-lilas'), 'plaque-quai': plaque('plaque-quai'),
    'caisse': K.caisse('c-noir', 'c-gris'), 'rail': rail, 'lanterne': lanterne}


SIEGES = {}
MURALES = ('affiche-tour', 'affiche-moulin', 'affiche-pont', 'plaque-lilas', 'plaque-quai')
# la boutique modèle, 9,6 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    ('tour-geante', 0.6, -0.6, SOL), ('tour-bronze', 1.35, -0.45, SOL), ('tour-doree', 1.8, -0.45, SOL), ('tours-metal', 2.4, -0.4, SOL), ('tours-couleur', 3.1, -0.4, SOL), ('boules-neige', 5.3, -0.4, SOL), ('boule-geante', 5.85, -0.4, SOL), ('tasses', 6.4, -0.4, SOL), ('tourniquet-cartes', 0.5, -1.4, SOL), ('porte-cles', 5.95, -2.2, C), ('aimants', 1.2, -1.35, SOL), ('bac-cartes', 2.2, -1.35, SOL),
    ('tee-blanc', 7.05, -0.45, SOL), ('tee-nuit', 7.65, -0.45, SOL), ('tee-mariniere', 8.25, -0.45, SOL), ('portant', 0.95, -2.5, SOL), ('plies', 7.2, -1.2, SOL), ('sacs', 8.95, -0.6, SOL), ('berets', 7.95, -1.2, SOL), ('foulards', 8.75, -1.3, SOL), ('casquettes', 3.1, -1.1, SOL), ('coq', 3.75, -1.0, SOL),
    ('assiettes', 6.47, -2.2, C), ('boites', 7.25, -2.2, C), ('drapeaux', 4.8, -2.2, C), ('chevalet', 2.0, -2.4, SOL), ('reverbere', 2.75, -2.4, SOL), ('gradins', 3.7, -1.95, SOL), ('parapluie', 5.4, -1.0, 2.2), ('socle-rouge', 4.75, -1.3, SOL), ('socle-bleu', 5.3, -1.3, SOL), ('socle-vert', 5.85, -1.3, SOL), ('socle-vert-haut', 6.4, -1.3, SOL),
    ('affiche-tour', 0.6, FOND, 1.9), ('affiche-moulin', 1.4, FOND, 1.9), ('affiche-pont', 3.5, FOND, 1.9), ('plaque-lilas', 0.09, -1.4, 2.0, 90), ('plaque-quai', L - 0.09, -1.4, 2.0, -90), ('caisse', 5.35, -2.25, C), ('rail', 1.5, -1.5, 2.15), ('rail', 4.0, -1.5, 2.15), ('lanterne', 6.6, -1.6, 2.15), ('lanterne', 8.2, -1.8, 2.15)]


# ---------------------------------------------------------------- l'adresse
def comptoir(A, a, b, style):
    """Le comptoir, à 2 m de la vitre : boulevard, blanc, les trois couleurs en bandes ; arcade, panneaux de bois vert filetés de laiton, dessus de chêne."""
    A.part = 'comptoir'; d, f, z = -2.0, -2.5, C; vert = style == 'arcade'; m = 'c-sapin' if vert else 'c-blanc'; A.pan(a, b, SOL, SOL + 0.08, d - 0.04, 'c-noir'); [A.joue(x, f, d, SOL, z - 0.04, m, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z - 0.04, f, m, 1.5, dos=True)
    if vert:
        n = max(1, round((b - a) / 0.55)); w = (b - a) / n; A.pan(a, b, SOL + 0.08, z - 0.04, d, m, 0.7)
        for k in range(n): x0, x1, y0, y1 = a + w * k + 0.06, a + w * (k + 1) - 0.06, SOL + 0.18, z - 0.13; A.bloc(x0, x1, d - 0.01, d + 0.014, y0, y1, m, 'fgdh'); e = 0.012; [A.pan(*P, d + 0.017, 'laiton') for P in ((x0 + 0.05, x1 - 0.05, y0 + 0.05, y0 + 0.05 + e), (x0 + 0.05, x1 - 0.05, y1 - 0.05 - e, y1 - 0.05), (x0 + 0.05, x0 + 0.05 + e, y0 + 0.05 + e, y1 - 0.05 - e), (x1 - 0.05 - e, x1 - 0.05, y0 + 0.05 + e, y1 - 0.05 - e))]
        A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.06, z - 0.04, z, 'chene', 'fgdhab', 0.8)
    else:
        for y0, y1, c in ((SOL + 0.08, SOL + 0.52, m), (SOL + 0.52, SOL + 0.62, 'c-bleu'), (SOL + 0.62, SOL + 0.72, m), (SOL + 0.72, SOL + 0.82, 'c-rouge'), (SOL + 0.82, z - 0.04, m)): A.pan(a, b, y0, y1, d, c, 0.7)
        A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.04, z - 0.04, z, 'c-nuit', 'fgdhab', 0.8)
def salle(A, style='boulevard', comptoirs=(), depart=0.0, ton=None, bas=None, prof=PROF, haut=HAUT, meubles=True):
    """La salle, dans l'un des deux `STYLES`. `comptoirs` [(s0, s1)] : façade à 2 m de la vitre, dessus à `COMPTOIR` ; `depart` (m) : où commence le mur peint, lu en aller et retour."""
    K.coque(A, sys.modules[__name__], STYLES[style], depart, ton, bas, prof, haut)
    with A.dedans(): [comptoir(A, a, b, style) for a, b in comptoirs]
def poser(A, liste): K.poser(A, PIECES, liste)
SALLE = dict(style='arcade', comptoirs=((4.6, 7.6),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE); K.devanture_modele(A, L, 'c-sapin'); A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # l'arcade : niches éclairées, comptoir de bois vert, la grande tour en vitrine
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='arcade', comptoirs=((0.5, 2.6),), depart=0.0), pieces=[
        ('caisse', 0.95, -2.25, C), ('porte-cles', 1.6, -2.2, C), ('boites', 2.15, -2.2, C), ('tour-bronze', 0.5, -0.5, SOL), ('tourniquet-cartes', 3.0, -0.75, SOL), ('tee-blanc', 1.2, -0.6, SOL), ('sacs', 1.9, -0.7, SOL), ('affiche-tour', 0.09, -1.2, 1.9, 90), ('plaque-quai', 0.09, -2.1, 2.1, 90), ('lanterne', 1.2, -1.7, 2.15), ('lanterne', 2.8, -1.7, 2.15)]),
    # le boulevard : T-shirts, tasses et aimants tout autour, gradins, portant, tour dorée d'un mètre soixante
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='boulevard', comptoirs=((4.4, 6.1),), depart=0.3), lampes=[(s, -0.8, 2.6, 1.05) for s in (1.1, 3.2, 5.3, 7.4, 9.5)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 4.4, 7.2, 9.6)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.2, 5.4, 7.6, 9.8)], pieces=[
        ('caisse', 4.9, -2.25, C), ('porte-cles', 5.7, -2.2, C), ('gradins', 2.4, -1.6, SOL), ('portant', 8.0, -1.8, SOL, 20), ('tour-geante', 0.75, -0.65, SOL), ('tee-nuit', 1.75, -0.5, SOL), ('tourniquet-cartes', 3.9, -0.75, SOL), ('sacs', 6.7, -0.6, SOL), ('casquettes', 7.5, -0.5, SOL), ('tourniquet-cartes', 9.7, -1.0, SOL), ('parapluie', 7.4, -0.9, 2.2), ('rail', 1.8, -1.5, 2.15)]),
}
