"""T1062 (docs/lieux/devantures-hd.md, « Le sport ») : le dedans des boutiques de sport, sans marque, sans logo ni prix ; mannequins sans visage.

Même contrat que `metier_agence.py`, outils de `commerce_pres.py`. Trois styles sortent du même atlas : 'stade' (blanc et rouge de piste, mur de chaussures, maillots, ballons), 'sommet' (sapin, mur d'escalade,
sacs, cordes ; il sert à la montagne et aux vélos), 'studio' (bois pâle et vieux rose, tapis roulés, haltères : le yoga)."""
import math, random, sys

import numpy as np

import commerce_pres as K
import metier_cafe as CA
from commerce_pres import balle, tourne_bloc, tuile, tube
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_souvenirs import _repere, poly, tee

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'sport', 10.4, 3.0, 2.95, 0.66, (1.04, 1.0, 0.95)    # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.05) for s in (1.1, 3.6, 6.2, 9.0)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 5.0, 8.6)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.5, 6.3, 9.2)]
MUR = 8.8                                                                           # largeur peinte du mur du fond (m)
STYLES = {'stade': dict(mur=(0.0, 3.9), ton='c-blanc', bas='c-nuit', sol='piste', dalle=1.2, filet='c-rouge'), 'sommet': dict(mur=(3.9, 6.8), ton='c-mousse', bas='sapin', sol='chene', dalle=0.9, filet='c-orange'), 'studio': dict(mur=(6.8, 8.8), ton='c-rosee', bas='c-ecru', sol='bouleau', dalle=0.9, filet='c-ecru')}
COMPTOIR, HAUTEUR = 1.0, HAUT - SOL                                                 # dessus du comptoir, depuis le sol de la salle
C, FOND = SOL + COMPTOIR, -PROF + 0.03

MATIERES = {
    'piste': ((176, 70, 54), 'pierre', 0.14, 0.9, 0.0, 4), 'chene': ((172, 126, 80), 'bois', 0.24, 0.6, 0.0, 6), 'bouleau': ((224, 200, 164), 'bois', 0.18, 0.6, 0.0, 9), 'sapin': ((116, 82, 54), 'bois', 0.3, 0.75, 0.0, 5),
    'acier': ((176, 180, 186), 'brosse', 0.12, 0.45, 0.5, 3), 'caoutchouc': ((40, 41, 45), 'pierre', 0.14, 0.9, 0.0, 8), 'toile': ((196, 188, 170), 'toile', 0.2, 0.9, 0.0, 7)}
COULEURS = {
    'lumiere': (255, 250, 240), 'c-blanc': (244, 244, 242), 'c-noir': (28, 29, 33, 0.5), 'c-gris': (146, 150, 156), 'c-nuit': (34, 46, 78, 0.6), 'c-rouge': (208, 44, 44, 0.5), 'c-orange': (240, 124, 40, 0.55), 'c-jaune': (246, 206, 56, 0.55),
    'c-vert': (54, 146, 84, 0.6), 'c-ciel': (92, 172, 224, 0.55), 'c-bleu': (34, 92, 184, 0.55), 'c-violet': (120, 88, 176, 0.6), 'c-rose': (238, 122, 158, 0.6), 'c-citron': (206, 236, 60, 0.55), 'c-menthe': (146, 212, 190, 0.6), 'c-mousse': (88, 108, 80),
    'c-rosee': (232, 208, 198), 'c-ecru': (242, 234, 220), 'c-peau': (198, 200, 204, 0.55), 'c-cuir': (150, 92, 50, 0.6), 'c-ballon': (214, 110, 46, 0.75), 'c-creme': (246, 238, 214), 'c-kraft': (204, 172, 126), 'c-graphite': (74, 78, 86, 0.4),
    'c-or': (222, 178, 74, 0.3), 'c-argent': (204, 208, 214, 0.3), 'c-bronze': (180, 116, 66, 0.35), 'c-feuille': (62, 122, 66), 'c-terre': (176, 98, 66), 'c-lilas': (190, 170, 214), 'c-sable': (212, 190, 152), 'c-petrole': (28, 104, 116, 0.6)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 704, 576),))
VIFS = ((208, 44, 44), (34, 92, 184), (244, 244, 242), (246, 206, 56), (28, 29, 33), (92, 172, 224), (240, 124, 40), (54, 146, 84), (206, 236, 60), (238, 122, 158), (120, 88, 176))


# ---------------------------------------------------------------- le mur du fond
def _chaussure(p, x, y, l, c, c2, e, montante=0.0):
    """Une chaussure de profil, `l` m de long, posée à `y` : la tige, le talon, la semelle, un éclair de couleur."""
    p.boule(x + l * 0.62, y + l * 0.13, l * 0.37, l * 0.16, e, c, a=1.0, p=0.04, g=1.0); p.boule(x + l * 0.24, y + l * (0.2 + montante * 0.6), l * 0.21, l * (0.26 + montante), e + 0.002, c, a=1.0, p=0.04, g=1.0); p.boule(x + l * 0.24, y + l * (0.4 + 1.5 * montante), l * 0.13, l * 0.06, e + 0.045, tuple(v * 0.35 for v in c), p=0.001); p.boite(x + l * 0.4, x + l * 0.52, y + l * 0.1, y + l * 0.26, e + 0.046, c2); p.boite(x + l * 0.02, x + l, y, y + l * 0.09, e + 0.047, (244, 244, 242) if sum(c) < 640 else c2)
def _maillot(p, x, y, l, c, c2, e, genre=0):
    """Un maillot pendu : le corps, les manches, le col ; uni, rayé ou à bande."""
    h = l * 1.15; p.boite(x + l * 0.2, x + l * 0.8, y, y + h, e, c)
    for q in (0, 1): u = x + l * (0.02 if q == 0 else 0.8); p.boite(u, u + l * 0.18, y + h * 0.64, y + h * 0.97, e - 0.006, c2)
    if genre == 1: [p.boite(x + l * (0.26 + 0.2 * k), x + l * (0.36 + 0.2 * k), y, y + h, e + 0.001, c2) for k in range(3)]
    elif genre == 2: p.boite(x + l * 0.2, x + l * 0.8, y + h * 0.5, y + h * 0.68, e + 0.001, c2)
    p.boule(x + l * 0.5, y + h, l * 0.11, h * 0.09, e + 0.002, tuple(v * 0.4 for v in c), p=0.001); p.boite(x + l * 0.49, x + l * 0.51, y + h * 1.0, y + h * 1.12, e, (190, 194, 200))
def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (240, 240, 238)); R = random.Random(31)
    # 1. le stade : chaussures sur tablettes éclairées, maillots, ballons
    p.boite(0.06, 2.42, 0.42, 2.34, 0.02, (222, 224, 226))
    for i in range(7):
        y = 0.5 + 0.265 * i; p.boite(0.08, 2.4, y - 0.022, y, 0.16, (250, 250, 248)); p.boite(0.08, 2.4, y - 0.036, y - 0.022, 0.15, (255, 244, 222), 1.6)
        for k in range(7):
            if R.random() < 0.06: continue
            c, c2 = VIFS[(k * 3 + i * 4 + R.randrange(2)) % 11], VIFS[(k + i * 3 + 5) % 11]; _chaussure(p, 0.12 + 0.328 * k + R.uniform(-0.012, 0.012), y, R.uniform(0.27, 0.285), teinte(R, c, 0.08), c2 if c2 != c else (244, 244, 242), 0.05)
    p.boite(0.06, 2.42, 0.1, 0.4, 0.12, (34, 46, 78)); [p.boite(0.06 + 0.59 * k, 0.066 + 0.59 * k, 0.1, 0.4, 0.13, (20, 28, 52)) for k in (1, 2, 3)]
    p.boite(2.54, 3.84, 0.86, 2.34, 0.015, (34, 46, 78)); [p.boite(2.54, 3.84, y, y + 0.015, 0.12, (190, 194, 200)) for y in (1.62, 2.3)]
    for i, y in enumerate((1.66, 0.98)):
        for k in range(3): c, c2, g = (((208, 44, 44), (244, 244, 242), 0), ((244, 244, 242), (34, 92, 184), 1), ((246, 206, 56), (54, 146, 84), 2), ((92, 172, 224), (244, 244, 242), 1), ((28, 29, 33), (206, 236, 60), 2), ((54, 146, 84), (246, 206, 56), 0))[i * 3 + k]; _maillot(p, 2.57 + 0.425 * k, y, 0.4 + 0.0, c, c2, 0.07, g)
    p.boite(2.54, 3.84, 0.1, 0.8, 0.03, (150, 154, 160)); [p.boite(2.54, 3.84, y - 0.02, y, 0.2, (90, 94, 102)) for y in (0.14, 0.48)]
    for i, y in enumerate((0.14, 0.48)):
        for k in range(5):
            x = 2.68 + 0.255 * k; g = (k + i * 2) % 3; c = ((214, 110, 46), (246, 246, 244), (246, 206, 56))[g]; p.boule(x, y + 0.12, 0.12, 0.12, 0.05, c, p=0.09)
            if g == 1: [p.boule(x + 0.07 * math.cos(t), y + 0.12 + 0.07 * math.sin(t), 0.026, 0.026, 0.15, (28, 29, 33), p=0.001) for t in (0.3, 1.56, 2.8, 4.1, 5.3)]; p.boule(x, y + 0.12, 0.026, 0.026, 0.16, (28, 29, 33), p=0.001)
            else: p.boite(x - 0.115, x + 0.115, y + 0.116, y + 0.124, 0.145, (60, 34, 24)); p.boite(x - 0.004, x + 0.004, y + 0.005, y + 0.235, 0.145, (60, 34, 24))
    p.boite(0, 3.9, 2.4, 2.64, 0.05, (208, 44, 44)); [p.boite(0, 3.9, 2.45 + 0.055 * k, 2.458 + 0.055 * k, 0.051, (246, 240, 236)) for k in range(4)]; p.boite(0, 3.9, 0, 0.08, 0.05, (40, 41, 45))
    # 2. le sommet : planches, mur d'escalade, sacs, cordes, chaussures montantes
    a = 3.9; n = 22
    for k in range(n): c = teinte(R, (128, 92, 60), 0.1); u = a + 2.9 * k / n; p.boite(u, u + 2.9 / n - 0.008, 0, HAUTEUR, 0.01, c)
    p.boite(a + 0.08, a + 1.12, 0.1, 2.36, 0.06, (196, 200, 200)); [p.boite(a + 0.08, a + 1.12, y, y + 0.006, 0.055, (150, 156, 158)) for y in (0.85, 1.6)]; [p.boule(a + 0.2 + 0.2 * k, 0.24 + 0.24 * i, 0.007, 0.007, 0.066, (110, 114, 118), p=0.001) for k in range(5) for i in range(9)]
    for k in range(26): x, y = a + 0.18 + 0.84 * R.random(), 0.2 + 2.06 * (k + R.random() * 0.6) / 26; c = VIFS[(0, 3, 7, 6, 1, 9)[k % 6]]; r = R.uniform(0.03, 0.062); p.boule(x, y, r * 1.3, r, 0.07, c, p=0.06); p.boule(x, y, 0.008, 0.008, 0.135, (40, 40, 44), p=0.001)
    for k, c in enumerate(((208, 44, 44), (28, 104, 116), (246, 206, 56))):           # les cordes lovées
        x = a + 1.34 + 0.24 * k; p.boite(x - 0.012, x + 0.012, 2.2, 2.27, 0.08, (190, 194, 200)); p.boule(x, 1.96, 0.095, 0.25, 0.04, c, p=0.04); p.boule(x, 1.94, 0.045, 0.17, 0.085, (110, 78, 50), p=0.001); [p.boite(x - 0.095, x + 0.095, 2.05 + 0.03 * j, 2.062 + 0.03 * j, 0.083, tuple(v * 0.6 for v in c)) for j in range(3)]
    p.boite(a + 1.2, a + 2.84, 1.56, 1.6, 0.16, (172, 126, 80))
    for k, c in enumerate(((240, 124, 40), (28, 104, 116), (208, 44, 44))):           # les sacs à dos
        x = a + 2.02 + 0.28 * k; p.boite(x, x + 0.24, 1.62, 2.06, 0.1, c); p.boule(x + 0.12, 2.06, 0.12, 0.075, 0.1, tuple(v * 0.8 for v in c), p=0.03); p.boite(x + 0.04, x + 0.2, 1.65, 1.82, 0.13, tuple(v * 0.75 for v in c)); [p.boite(x + q, x + q + 0.015, 1.62, 2.08, 0.135, (30, 30, 34)) for q in (0.05, 0.175)]; p.boite(x + 0.02, x + 0.22, 2.14, 2.2, 0.08, ((54, 146, 84), (246, 206, 56), (34, 92, 184))[k])
    for i, y in enumerate((0.42, 0.8, 1.18)):
        p.boite(a + 1.2, a + 2.84, y - 0.03, y, 0.16, (172, 126, 80)); p.boite(a + 1.2, a + 2.84, y - 0.042, y - 0.03, 0.15, (255, 236, 200), 1.5)
        for k in range(5): c = ((150, 92, 50), (74, 78, 86), (88, 108, 80), (176, 98, 66), (28, 104, 116))[(k * 2 + i) % 5]; _chaussure(p, a + 1.24 + 0.32 * k, y, 0.28, teinte(R, c, 0.08), VIFS[(0, 3, 6)[(k + i) % 3]], 0.05, 0.12)
    p.boite(a + 1.2, a + 2.84, 0.08, 0.34, 0.1, (96, 66, 42)); p.boite(a, a + 2.9, 2.42, 2.64, 0.08, (88, 108, 80)); [p.tour(a + 0.2 + 0.42 * k, 2.44, [(0, 0.11), (0.13 + 0.05 * (k % 2), 0)], 0.09, (228, 234, 226)) for k in range(7)]
    # 3. le studio : bois pâle, tapis roulés, haltères, miroir rond
    b = 6.8; p.boite(b, MUR, 0, HAUTEUR, 0.0, (232, 208, 198)); p.boite(b, b + 1.14, 0.1, 2.3, 0.05, (224, 200, 164)); PAS = ((190, 170, 214), (146, 212, 190), (28, 104, 116), (238, 122, 158), (246, 238, 214), (120, 88, 176), (212, 190, 152))
    for i in range(7):                                                                # les tapis roulés, vus par le bout, dans leurs casiers
        for k in range(6):
            x, y = b + 0.1 + 0.188 * k, 0.86 + 0.198 * i; p.boule(x, y, 0.086, 0.09, 0.02, (120, 92, 66), p=0.001)
            if R.random() < 0.08: continue
            c = teinte(R, PAS[(k * 2 + i * 3) % 7], 0.06); p.boule(x, y, 0.076, 0.08, 0.09, c, p=0.004); [p.boule(x, y, 0.076 * q, 0.08 * q, 0.095 + 0.003 * (1 - q), tuple(v * w for v in c), p=0.001) for q, w in ((0.76, 0.72), (0.62, 1.0), (0.4, 0.7), (0.26, 1.0))]
    [p.boite(b + 0.02, b + 1.12, y - 0.025, y, 0.16, (200, 172, 134)) for y in (0.16, 0.46)]
    for k in range(5):                                                                # haltères et briques
        x = b + 0.06 + 0.215 * k; c = PAS[(k + 1) % 7]; p.boite(x + 0.04, x + 0.13, 0.21, 0.235, 0.1, (170, 174, 180)); [p.boule(x + q, 0.222, 0.036, 0.055, 0.1, c) for q in (0.03, 0.145)]; p.boite(x, x + 0.18, 0.46, 0.54, 0.12, PAS[(k * 3) % 7]); k % 2 and p.boite(x + 0.01, x + 0.18, 0.54, 0.62, 0.12, PAS[(k * 3 + 2) % 7])
    p.boule(b + 1.58, 1.62, 0.37, 0.47, 0.03, (200, 172, 134), p=0.012); p.boule(b + 1.58, 1.62, 0.345, 0.445, 0.05, (206, 220, 224), p=0.001, g=1.1); [p.boule(b + 1.5 + 0.1 * q, 1.7 + 0.12 * q, 0.03, 0.2, 0.052, (230, 240, 242), p=0.001, g=1.15) for q in (0, 1)]
    p.boite(b + 1.2, b + 1.96, 0.1, 0.72, 0.08, (242, 234, 220)); p.boite(b + 1.18, b + 1.98, 0.72, 0.76, 0.12, (200, 172, 134)); [p.boule(b + x, 0.76 + r, r * 0.9, r, 0.1, c) for x, r, c in ((1.32, 0.07, (28, 104, 116)), (1.5, 0.05, (242, 234, 220)), (1.82, 0.08, (176, 98, 66)))]; [p.boule(b + 1.82 + 0.1 * math.cos(t), 1.0 + 0.09 * math.sin(t), 0.035, 0.07, 0.11, (62, 122, 66), p=0.01) for t in (0.2, 1.0, 1.7, 2.4, 3.1)]
    p.boite(b, MUR, 2.4, 2.64, 0.04, (242, 234, 220)); p.boite(b, MUR, 2.385, 2.4, 0.06, (255, 244, 224), 1.6); p.boite(b, MUR, 0, 0.09, 0.05, (242, 234, 220))
    def lampe(X, Y): return 0.88 + 0.42 * np.exp(-((Y - 1.8) / 0.85) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images, dessinées pour ce métier
def _ciel(d, w, h, haut, bas): [d.rectangle([0, h * k / 30, w, h * (k + 1) / 30 + 1], fill=tuple(int(a + (b - a) * k / 29) for a, b in zip(haut, bas))) for k in range(30)]
def _silhouette(d, w, h, P, c, e): [(d.line([(w * x, h * y) for x, y in q], fill=c, width=max(1, int(w * e)), joint='curve'), [d.ellipse([w * x - w * e / 2, h * y - w * e / 2, w * x + w * e / 2, h * y + w * e / 2], fill=c) for x, y in q]) for q in P]
def _courir(d, w, h):
    _ciel(d, w, h, (250, 190, 90), (226, 70, 60)); d.ellipse([w * 0.5, h * 0.12, w * 0.92, h * 0.12 + w * 0.42], fill=(255, 236, 180)); d.rectangle([0, h * 0.72, w, h], fill=(110, 34, 44)); [d.line([(w * (0.5 + x), h * 0.72), (w * (0.5 + 3.4 * x), h)], fill=(250, 220, 200), width=max(1, int(w * 0.012))) for x in (-0.3, -0.1, 0.1, 0.3)]; c = (30, 24, 44)
    d.ellipse([w * 0.5, h * 0.18, w * 0.62, h * 0.18 + w * 0.13], fill=c); _silhouette(d, w, h, [[(0.53, 0.32), (0.48, 0.5)]], c, 0.13); _silhouette(d, w, h, [[(0.5, 0.5), (0.66, 0.55), (0.61, 0.68)], [(0.47, 0.5), (0.4, 0.63), (0.24, 0.68)], [(0.53, 0.32), (0.66, 0.4), (0.75, 0.34)], [(0.52, 0.32), (0.38, 0.36), (0.36, 0.46)]], c, 0.06); mot(d, w / 2, h * 0.93, h * 0.1, 'COURIR', (255, 246, 226), 0.16, 0.24)
def _sommets(d, w, h):
    _ciel(d, w, h, (60, 130, 170), (240, 226, 200)); [d.polygon([(w * (x - r), h), (w * x, h * y), (w * (x + r), h)], fill=c) for x, y, r, c in ((0.3, 0.32, 0.6, (90, 124, 140)), (0.72, 0.2, 0.6, (52, 84, 100)))]; d.polygon([(w * 0.62, h * 0.34), (w * 0.72, h * 0.2), (w * 0.82, h * 0.34), (w * 0.75, h * 0.3), (w * 0.7, h * 0.38), (w * 0.67, h * 0.31)], fill=(250, 250, 250)); d.polygon([(0, h), (0, h * 0.74), (w * 0.5, h * 0.68), (w, h * 0.8), (w, h)], fill=(88, 108, 80)); d.polygon([(w * 0.2, h * 0.78), (w * 0.34, h * 0.6), (w * 0.48, h * 0.78)], fill=(240, 124, 40)); d.polygon([(w * 0.31, h * 0.78), (w * 0.34, h * 0.64), (w * 0.38, h * 0.78)], fill=(110, 48, 20)); mot(d, w / 2, h * 0.93, h * 0.1, 'SOMMETS', (250, 246, 230), 0.16, 0.24)
def _souffle(d, w, h):
    d.rectangle([0, 0, w, h], fill=(242, 226, 212)); d.ellipse([w * 0.16, h * 0.1, w * 0.84, h * 0.1 + w * 0.68], fill=(232, 160, 130)); c = (60, 60, 84); d.ellipse([w * 0.44, h * 0.22, w * 0.56, h * 0.22 + w * 0.13], fill=c); _silhouette(d, w, h, [[(0.5, 0.36), (0.5, 0.58)]], c, 0.14); _silhouette(d, w, h, [[(0.48, 0.62), (0.22, 0.68), (0.56, 0.72)], [(0.52, 0.62), (0.78, 0.68), (0.44, 0.72)], [(0.46, 0.36), (0.34, 0.5), (0.24, 0.63)], [(0.54, 0.36), (0.66, 0.5), (0.76, 0.63)]], c, 0.06); mot(d, w / 2, h * 0.93, h * 0.1, 'SOUFFLE', c, 0.16, 0.24)
def _terrain(d, w, h):
    [d.rectangle([w * k / 8, 0, w * (k + 1) / 8, h], fill=(58, 150, 78) if k % 2 else (48, 134, 68)) for k in range(8)]; b, e = (246, 250, 246), max(1, int(w * 0.012)); d.rectangle([w * 0.05, h * 0.07, w * 0.95, h * 0.93], outline=b, width=e); d.line([(w / 2, h * 0.07), (w / 2, h * 0.93)], fill=b, width=e); d.ellipse([w * 0.4, h * 0.34, w * 0.6, h * 0.66], outline=b, width=e); [d.rectangle([w * x, h * 0.28, w * (x + 0.13), h * 0.72], outline=b, width=e) for x in (0.05, 0.82)]
    [d.ellipse([w * x - w * 0.026, h * y - w * 0.026, w * x + w * 0.026, h * y + w * 0.026], fill=c) for x, y, c in ((0.15, 0.5, (246, 206, 56)), (0.3, 0.25, (208, 44, 44)), (0.32, 0.72, (208, 44, 44)), (0.46, 0.45, (208, 44, 44)), (0.62, 0.3, (34, 92, 184)), (0.66, 0.66, (34, 92, 184)), (0.8, 0.5, (34, 92, 184)))]; d.line([(w * 0.46, h * 0.45), (w * 0.6, h * 0.5), (w * 0.72, h * 0.42)], fill=(255, 255, 255), width=e)
def _maille(c, c2, genre, n):
    def f(d, w, h):
        d.rectangle([0, 0, w, h], fill=c)
        if genre == 'raies': [d.rectangle([w * (0.02 + 0.28 * k), 0, w * (0.14 + 0.28 * k), h], fill=c2) for k in range(4)]; d.rectangle([w * 0.24, h * 0.3, w * 0.76, h * 0.82], fill=c)
        else: d.rectangle([0, h * 0.02, w, h * 0.16], fill=c2)
        mot(d, w / 2, h * 0.76, h * 0.36, n, c2, 0.22, 0.2)
    return f
def _cadran(d, w, h): d.rectangle([0, 0, w, h], fill=(18, 22, 30)); [d.rectangle([w * (0.08 + 0.1 * k), h * (0.8 - q), w * (0.15 + 0.1 * k), h * 0.84], fill=(206, 236, 60) if k < 6 else (240, 124, 40)) for k, q in enumerate((0.1, 0.2, 0.34, 0.28, 0.44, 0.5, 0.4, 0.24))]; d.ellipse([w * 0.08, h * 0.08, w * 0.2, h * 0.08 + w * 0.12], fill=(208, 44, 44))
# rangées par étagères dans 192 × 320 : l'ordre compte
IMAGES = {'courir': (64, 86, _courir), 'sommets': (64, 86, _sommets), 'souffle': (64, 86, _souffle), 'terrain': (96, 64, _terrain), 'maille-raies': (44, 60, _maille((244, 244, 242), (34, 92, 184), 'raies', '10')), 'maille-rouge': (44, 60, _maille((208, 44, 44), (250, 240, 220), 'uni', '7')), 'maille-jaune': (44, 60, _maille((246, 206, 56), (24, 100, 60), 'uni', '9')), 'cadran': (48, 32, _cadran)}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(12)
    CA._colonnes(Q, 'piste', [z for k in range(4) for z in ((128 * k, 128 * k + 6, (255, 420, 520)), (128 * k + 6, 128 * (k + 1), teinte(R, (250, 250, 250), 0.02)))])
    for m, n in (('chene', 8), ('bouleau', 8)): CA._colonnes(Q, m, [z for k in range(n) for z in ((512 // n * k, 512 // n * (k + 1), teinte(R, (250, 250, 250), 0.07)), (512 // n * k, 512 // n * k + 1, (170, 164, 156)))])
    _mur(Q); [Q.tuile(n, feuille(l, h, (240, 238, 230), f) * 1.15, 0.5) for n, (l, h, f) in IMAGES.items()]


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def cadre(s, d, z, a=0.0, tangage=0.0):
    """Un repère posé à (s, d, z), tourné de `a`, pointe baissée de `tangage` : (point, direction)."""
    c, q, t, u = math.cos(a), math.sin(a), math.cos(tangage), math.sin(tangage)
    def V(x, y, e=0.0): x, e = x * t + e * u, e * t - x * u; return x * c - y * q, x * q + y * c, e
    def M(x, y, e): v = V(x, y, e); return s + v[0], d + v[1], z + v[2]
    return M, V
def gaine(A, S, mat, V=lambda *v: v, n=10, bas=False, haut=False):
    """Une peau tendue sur des anneaux ovales [(centre, demi-largeur en x, demi-largeur en y)], normales douces."""
    T = [2 * math.pi * k / n for k in range(n)]; P = lambda q, t: (q[0][0] + q[1] * math.cos(t), q[0][1] + q[2] * math.sin(t), q[0][2]); O = np.array(V(0, 0, 0))
    def N(q, t): v = np.array(V(math.cos(t) * q[2], math.sin(t) * q[1], 0.0)) - O; return v / max(1e-6, np.linalg.norm(v))
    for q, r in zip(S, S[1:]):
        for k in range(n): a, b = T[k], T[(k + 1) % n]; A.face([V(*P(q, a)), V(*P(q, b)), V(*P(r, b)), V(*P(r, a))], mat, tuple(N(q, (a + (b if b > a else 2 * math.pi)) / 2)), normales=[tuple(N(q, a)), tuple(N(q, b)), tuple(N(r, b)), tuple(N(r, a))])
    for on, q, g in ((bas, S[0], -1), (haut, S[-1], 1)): on and poly(A, [V(*P(q, t)) for t in T], mat, tuple(np.array(V(0, 0, g)) - O))
def basket(A, M, V, tige, trait, semelle='c-blanc', l=0.28, montante=0.0, simple=False):
    """Une chaussure de `l` m, talon en x < 0, sur le repère (M, V) : semelle épaisse, tige arrondie, col sombre, un trait de couleur."""
    X = [(-0.5, 0.13, 0.36), (-0.36, 0.165, 0.42), (-0.1, 0.15, 0.36), (0.12, 0.17, 0.27), (0.33, 0.18, 0.17), (0.47, 0.13, 0.11)]; X = [X[i] for i in (0, 1, 3, 5)] if simple else X; S = [(x * l, w * l, (h + (montante if x < -0.05 else 0)) * l) for x, w, h in X]; e = 0.085 * l
    n = len(S); D = [(S[max(0, i - 1)], S[min(n - 1, i + 1)]) for i in range(n)]      # normales partagées d'une tranche à l'autre : la tige est ronde, et le paquet plus léger
    cote = lambda i, g: V((D[i][0][1] - D[i][1][1]) * 0.6, g * (D[i][1][0] - D[i][0][0]), 0.0); pente = lambda i, g: V((D[i][0][2] - D[i][1][2]), g * (D[i][1][0] - D[i][0][0]) * 0.8, (D[i][1][0] - D[i][0][0]) * 0.8); unit = lambda v: tuple(np.array(v) / max(1e-9, np.linalg.norm(v)))
    for i, ((x0, w0, h0), (x1, w1, h1)) in enumerate(zip(S, S[1:])):
        for g in (1, -1):
            a, b, c, f = (unit(q) for q in (cote(i, g), cote(i + 1, g), pente(i, g), pente(i + 1, g))); m = tuple(np.array(a) + np.array(b)); t = tuple(np.array(c) + np.array(f)); k0, k1 = e + (h0 - e) * 0.55, e + (h1 - e) * 0.55
            A.face([M(x0, g * w0 * 1.06, 0), M(x1, g * w1 * 1.06, 0), M(x1, g * w1 * 1.06, e), M(x0, g * w0 * 1.06, e)], semelle, m, normales=[a, b, b, a])
            A.face([M(x0, g * w0, e), M(x1, g * w1, e), M(x1, g * w1 * 0.92, k1), M(x0, g * w0 * 0.92, k0)], tige, m, normales=[a, b, f, c]); A.face([M(x0, g * w0 * 0.92, k0), M(x1, g * w1 * 0.92, k1), M(x1, g * w1 * 0.4, h1), M(x0, g * w0 * 0.4, h0)], tige, t, normales=[c, f, f, c])
        A.face([M(x0, -w0 * 0.4, h0), M(x1, -w1 * 0.4, h1), M(x1, w1 * 0.4, h1), M(x0, w0 * 0.4, h0)], 'c-noir' if x0 < -0.3 * l and tige != trait else trait if x0 < 0.2 * l else tige, V(h0 - h1, 0, x1 - x0))
    for (x, w, h), g in ((S[0], -1), (S[-1], 1)): A.face([M(x, -w * 1.06, 0), M(x, w * 1.06, 0), M(x, w * 1.06, e), M(x, -w * 1.06, e)], semelle, V(g, 0, 0)); A.face([M(x, -w, e), M(x, w, e), M(x, w * 0.4, h), M(x, -w * 0.4, h)], trait if g < 0 else tige, V(g, 0, 0.3))
    for g in (1, -1): A.face([M(-0.12 * l, g * 0.158 * l, 0.12 * l), M(0.02 * l, g * 0.166 * l, 0.12 * l), M(-0.04 * l, g * 0.155 * l, 0.24 * l), M(-0.15 * l, g * 0.15 * l, 0.25 * l)], trait, V(0, g, 0.1))
def corps(A, s, d, z, a, J, haut, bas, manches=None, jambes=None, pieds=('c-citron', 'c-noir'), socle='c-noir', tete='c-peau', penche=0.0, ample=1.0, montante=0.0, tibias=True):
    """Un mannequin sans visage, articulé : `J` donne hanches, genoux, chevilles, épaules, coudes, mains, tangage des pieds ; `haut`, `bas`, `manches`, `jambes` : les habits."""
    M, V = cadre(s, d, z, a); peau = 'c-peau'; h = J['bassin']; T = lambda x, y, e: M(h[0] + x + penche * e, y, h[2] + e)
    gaine(A, [((0, 0, -0.07), 0.1, 0.155), ((0, 0, 0.09), 0.106, 0.155)], bas, T, 10)
    gaine(A, [((0, 0, 0.07), 0.104 * ample, 0.156 * ample), ((0, 0, 0.2), 0.094 * ample, 0.138 * ample), ((0.012, 0, 0.36), 0.122, 0.178), ((0.0, 0, 0.46), 0.108, 0.186), ((-0.005, 0, 0.515), 0.07, 0.12), ((-0.005, 0, 0.535), 0.05, 0.062)], haut, T, 10)
    A.fuseau(T(-0.005, 0, 0.5), T(0.012, 0, 0.63), 0.052, peau, 7, 1, 1, 0.98); gaine(A, [((0.02, 0, e), r, r * 0.82) for e, r in ((0.605, 0.04), (0.65, 0.082), (0.735, 0.098), (0.8, 0.078), (0.84, 0.02))], tete, T, 9)
    for g, q in ((1, 'g'), (-1, 'd')):
        ha, ge, ch = (h[0], 0.085 * g, h[2] - 0.02), J['genou-' + q], J['cheville-' + q]; ep, co, ma = T(0.0, 0.2 * g, 0.455), J['coude-' + q], J['main-' + q]
        A.fuseau(M(*ha), M(*ge), 0.078, jambes or peau, 6, 2, 1, 0.66); tibias and A.fuseau(M(*ge), M(*ch), 0.056, jambes or peau, 6, 2, 1, 0.62); m = [ha[i] + (ge[i] - ha[i]) * 0.62 for i in range(3)]; A.fuseau(M(ha[0], ha[1], ha[2] + 0.02), M(*m), 0.098, bas, 8, 1, 1, 0.98)
        A.fuseau(ep, M(*co), 0.044, manches or peau, 6, 2, 1, 0.72); A.fuseau(M(*co), M(*ma), 0.037, peau, 6, 2, 1, 0.68); u = np.array(M(*ma)); w = u - np.array(M(*co)); w /= np.linalg.norm(w); A.fuseau(tuple(u - 0.01 * w), tuple(u + 0.1 * w), 0.03, peau, 5, 1, 0.6, 0.6)
        if haut and manches: e = np.array(ep); f = np.array(M(*co)); A.fuseau(tuple(e - 0.02 * (f - e)), tuple(e + 0.62 * (f - e)), 0.062, manches, 7, 1, 1, 0.95)
        r = J['pied-' + q]; F, W = cadre(*M(ch[0], ch[1], ch[2]), a + r[0], r[1]); basket(A, lambda x, y, e, F=F: F(x + 0.055, y, e - 0.085), W, *pieds, montante=montante, simple=True)
    if socle: A.tour(s, d, z - 0.0, [(0.24, 0), (0.24, 0.012), (0, 0.014)], socle, 11)
    return M, V, T
def coureur(A):
    """Le coureur en pleine foulée, vu de profil, tenu par une tige."""
    J = {'bassin': (0, 0, 0.97), 'genou-g': (0.37, 0.09, 0.80), 'cheville-g': (0.24, 0.09, 0.41), 'pied-g': (0, 0.12), 'genou-d': (-0.13, -0.09, 0.56), 'cheville-d': (-0.42, -0.09, 0.27), 'pied-d': (0, 0.95), 'coude-d': (0.14, -0.27, 1.2), 'main-d': (0.37, -0.2, 1.33), 'coude-g': (-0.2, 0.28, 1.29), 'main-g': (0.0, 0.27, 1.12)}
    corps(A, 0, 0, 0, 0, J, 'c-citron', 'c-nuit', penche=0.16, pieds=('c-orange', 'c-noir')); tube(A, [(0, 0, 0.012), (0, 0, 0.92)], 0.012, 'acier', 6)
def footballeur(A):
    """Le footballeur, un pied sur le ballon, mains aux hanches."""
    J = {'bassin': (0, 0, 0.93), 'genou-g': (0.2, 0.12, 0.62), 'cheville-g': (0.13, 0.13, 0.31), 'pied-g': (0.1, 0.1), 'genou-d': (0.02, -0.1, 0.51), 'cheville-d': (-0.02, -0.11, 0.1), 'pied-d': (-0.25, 0), 'coude-g': (-0.1, 0.41, 1.18), 'main-g': (0.03, 0.22, 1.01), 'coude-d': (-0.1, -0.41, 1.18), 'main-d': (0.03, -0.22, 1.01)}
    M, V, T = corps(A, 0, 0, 0, math.pi / 2, J, 'c-rouge', 'c-blanc', 'c-rouge', pieds=('c-noir', 'c-blanc'), ample=1.08, tibias=False)
    for q in 'gd': c, g = J['cheville-' + q], J['genou-' + q]; A.fuseau(M(c[0], c[1], c[2] - 0.0), M(*[c[i] + (g[i] - c[i]) * 0.8 for i in range(3)]), 0.058, 'c-rouge', 6, 1, 1, 0.92); A.fuseau(M(*[c[i] + (g[i] - c[i]) * 0.76 for i in range(3)]), M(*g), 0.05, 'c-peau', 7, 1, 1, 0.98)
    ballon(A, *M(0.18, 0.135, 0.0), 0.11)
def yogi(A):
    """La posture de l'arbre, bras levés."""
    J = {'bassin': (0, 0, 0.92), 'genou-g': (0.16, 0.44, 0.74), 'cheville-g': (0.07, 0.11, 0.60), 'pied-g': (-1.35, 0.9), 'genou-d': (0.02, -0.06, 0.51), 'cheville-d': (0, -0.05, 0.1), 'pied-d': (0, 0), 'coude-g': (0.0, 0.26, 1.63), 'main-g': (0.02, 0.05, 1.8), 'coude-d': (0.0, -0.26, 1.63), 'main-d': (0.02, -0.05, 1.8)}
    corps(A, 0, 0, 0, math.pi / 2, J, 'c-petrole', 'c-violet', jambes='c-violet', pieds=('c-peau', 'c-peau', 'c-peau'), socle='bouleau')
def randonneur(A):
    """Le randonneur en marche, sac au dos, bâton en main."""
    J = {'bassin': (0, 0, 0.94), 'genou-g': (0.2, 0.09, 0.55), 'cheville-g': (0.24, 0.09, 0.12), 'pied-g': (0, -0.05), 'genou-d': (-0.02, -0.09, 0.51), 'cheville-d': (-0.24, -0.09, 0.15), 'pied-d': (0, 0.25), 'coude-g': (0.03, 0.29, 1.15), 'main-g': (0.26, 0.31, 1.13), 'coude-d': (-0.12, -0.27, 1.14), 'main-d': (0.08, -0.27, 1.05)}
    M, V, T = corps(A, 0, 0, 0, 0.35, J, 'c-orange', 'c-graphite', 'c-orange', 'c-graphite', pieds=('c-cuir', 'c-rouge', 'c-noir'), montante=0.2, ample=1.08); tube(A, [M(0.36, 0.31, 0.012), M(0.33, 0.31, 1.22)], 0.01, 'c-argent', 5); A.fuseau(M(0.335, 0.31, 1.08), M(0.33, 0.31, 1.24), 0.018, 'c-noir', 6, 1, 1, 0.9)
    sac(A, *M(-0.2, 0, 1.0), 0.35 - math.pi / 2, 'c-petrole', 'c-jaune', 0.86); [tube(A, [T(-0.1, 0.1 * g, 0.5), T(0.06, 0.11 * g, 0.53), T(0.135, 0.11 * g, 0.38), T(0.07, 0.14 * g, 0.16)], 0.014, 'c-noir', 4) for g in (-1, 1)]
def sac(A, s, d, z, a, m, m2, g=1.0):
    """Un sac à dos : la poche, le rabat, la petite poche, le tapis roulé dessous ; la face est du côté d > 0."""
    M, V = cadre(s, d, z, a); W = lambda x, y, e: M(x * g, y * g, e * g); gaine(A, [((0, 0, 0), 0.12, 0.08), ((0, 0, 0.04), 0.155, 0.105), ((0, 0, 0.3), 0.165, 0.11), ((0, 0, 0.44), 0.14, 0.095)], m, W, 10, bas=True); gaine(A, [((0, 0.005, 0.43), 0.16, 0.118), ((0, 0.005, 0.49), 0.15, 0.108), ((0, 0, 0.53), 0.08, 0.05)], m2, W, 10, bas=True, haut=True)
    gaine(A, [((0, 0.085, 0.06), 0.1, 0.05), ((0, 0.09, 0.22), 0.105, 0.055), ((0, 0.085, 0.25), 0.08, 0.035)], m2, W, 8, bas=True, haut=True); A.fuseau(W(-0.17, 0.02, -0.05), W(0.17, 0.02, -0.05), 0.055 * g, 'c-gris', 8, 1, 1, 0.98); [A.face([W(x - 0.01, 0.118, 0.28), W(x + 0.01, 0.118, 0.28), W(x + 0.01, 0.125, 0.45), W(x - 0.01, 0.125, 0.45)], 'c-noir', V(0, 1, 0)) for x in (-0.07, 0.07)]
def ballon(A, s, d, z, r):
    """Un ballon de football : blanc, ses pentagones noirs."""
    balle(A, s, d, z, r, 'c-blanc', 10, 6); f = (1 + 5 ** 0.5) / 2; c = np.array((s, d, z + r))
    for v in [q for a in (1, -1) for b in (f, -f) for q in ((0, a, b), (a, b, 0), (b, 0, a))]:
        w = np.array(v) / np.linalg.norm(v); u = np.cross(w, (0.3, 0.5, 0.8)); u /= np.linalg.norm(u); t = np.cross(w, u)
        if (c + r * w)[2] > z + 0.5 * r: poly(A, [tuple(c + 1.012 * r * (0.93 * w + 0.36 * (u * math.cos(q) + t * math.sin(q)))) for q in (2 * math.pi * k / 5 for k in range(5))], 'c-noir', tuple(w))
def basketball(A, s, d, z, r, a=0.0):
    balle(A, s, d, z, r, 'c-ballon', 10, 6)
    for ax in ((1, 0, 0), (0, 0, 1)):
        w = np.array((ax[0] * math.cos(a) - ax[1] * math.sin(a), ax[0] * math.sin(a) + ax[1] * math.cos(a), ax[2])); u = np.array((0, 0, 1.0)) if ax[2] == 0 else np.array((1.0, 0, 0)); t = np.cross(w, u); c = np.array((s, d, z + r)); O = [u * math.cos(q) + t * math.sin(q) for q in (2 * math.pi * k / 10 for k in range(10))]
        for k in range(10): p, q = O[k], O[(k + 1) % 10]; A.face([tuple(c + 1.014 * r * p - 0.004 * w), tuple(c + 1.014 * r * q - 0.004 * w), tuple(c + 1.014 * r * q + 0.004 * w), tuple(c + 1.014 * r * p + 0.004 * w)], 'c-noir', tuple(p + q))
def ballons(A): ballon(A, -0.17, 0.02, 0, 0.11); basketball(A, 0.09, -0.05, 0, 0.12, 0.5); gaine(A, [((0, 0, e), q, q) for e, q in ((-0.14, 0.02), (-0.09, 0.062), (0, 0.088), (0.09, 0.062), (0.14, 0.02))], 'c-cuir', lambda x, y, e: (0.34 + 0.85 * e + 0.5 * y, 0.08 - 0.5 * e + 0.85 * y, 0.088 + x), 8, bas=True, haut=True)
def chaussures(T):
    """Trois chaussures de course sur leurs présentoirs inclinés, de hauteurs différentes."""
    def f(A):
        for x, h, a, (m, t) in zip((-0.25, 0.02, 0.28) if len(T) > 2 else (-0.17, 0.17), (0.1, 0.26, 0.16) if len(T) > 2 else (0.24, 0.1), (0.35, 0.2, 0.45), T): A.tour(x, 0, 0, [(0.075, 0), (0.075, 0.01), (0.012, 0.02), (0.012, h)], 'acier', 6); tourne_bloc(A, x, 0, h, 0.26, 0.11, 0.008, a, 'c-blanc'); M, V = cadre(x, 0, h + 0.008, a); basket(A, M, V, m, t, 'c-blanc', 0.29)
    return f
def podium(A):
    """Le podium, trois marches et leurs chaussures or, argent, bronze."""
    for x, h, m, k in ((0, 0.42, 'c-rouge', 0), (-0.36, 0.28, 'c-blanc', 1), (0.36, 0.18, 'c-blanc', 2)):
        A.bloc(x - 0.18, x + 0.18, -0.19, 0.19, 0, h, m, 'fgdah', 0.6); M, V = cadre(x, 0.0, h, 0.35 - 0.1 * k); basket(A, M, V, ('c-citron', 'c-ciel', 'c-orange')[k], ('c-noir', 'c-blanc', 'c-nuit')[k], 'c-blanc', 0.3, simple=True);
        n = 8; r, z = 0.062, h * 0.5; [A.face([(x, 0.194, z), (x + r * math.cos(t), 0.194, z + r * math.sin(t)), (x + r * math.cos(t + math.pi / n), 0.194, z + r * math.sin(t + math.pi / n)), (x + r * math.cos(t + 2 * math.pi / n), 0.194, z + r * math.sin(t + 2 * math.pi / n))], ('c-or', 'c-argent', 'c-bronze')[k], (0, 1, 0)) for t in (2 * math.pi * i / n for i in range(n))]
def maillot(image, m):
    """Un maillot numéroté sur son buste de vitrine."""
    def f(A): A.tour(0, 0, 0, [(0.14, 0), (0.14, 0.018), (0.014, 0.03), (0.014, 0.8)], 'c-noir', 12); tee(A, 0, 0, 0.72, 0.5, m, 0, None, 0.13); A.face([(-0.165, 0.068, 0.74), (0.165, 0.068, 0.74), (0.165, 0.068, 1.2), (-0.165, 0.068, 1.2)], (image, (0, 0, 1, 1)), (0, 1, 0)); A.tour(0, 0, 1.36, [(0.055, 0), (0.05, 0.05), (0, 0.06)], 'c-peau', 9)
    return f
def ratelier(A):
    """Un râtelier de fil, neuf ballons sur trois étages. Se voit de tous côtés."""
    [tube(A, [(x, y, 0), (x, y, 1.32)], 0.012, 'c-noir', 4) for x in (-0.42, 0.42) for y in (-0.15, 0.15)]
    for i, z in enumerate((0.12, 0.54, 0.96)):
        [tube(A, [(-0.42, y, z), (0.42, y, z)], 0.009, 'c-noir', 3) for y in (-0.1, 0.1)]
        for k in range(3): x = -0.27 + 0.27 * k; g = (i + k) % 3; balle(A, x, 0, z + 0.02, 0.118, (('c-ballon',), ('c-jaune', 'c-bleu', 'c-blanc'), ('c-citron',))[g], 8, 4, 0.4 * k)
def portant(A):
    """Un portant de vestes et de maillots, en éventail."""
    w = 0.55; [(tube(A, [(g * w, 0, 0.03), (g * w, 0, 1.45)], 0.014, 'c-noir', 5), A.bloc(g * w - 0.02, g * w + 0.02, -0.22, 0.22, 0, 0.03, 'c-noir', 'fgdah')) for g in (-1, 1)]; tube(A, [(-w, 0, 1.45), (w, 0, 1.45)], 0.014, 'c-noir', 5); R = random.Random(8)
    for k, m in enumerate(('c-rouge', 'c-citron', 'c-bleu', 'c-noir', 'c-orange', 'c-ciel', 'c-nuit')): x = -0.42 + 0.14 * k; tee(A, x, 0, 0.8 + R.uniform(-0.02, 0.01), 0.42, m, 1.12 + R.uniform(-0.08, 0.08), None, 0.045); A.tour(x, 0, 1.33, [(0.004, 0), (0.004, 0.12)], 'acier', 3)
def halteres(A):
    """Un petit râtelier d'haltères de couleur et deux poids à anse."""
    A.bloc(-0.57, 0.15, -0.13, 0.13, 0, 0.03, 'c-noir', 'fgdah'); [tube(A, [(x, -0.1, 0.03), (x, 0.0, 0.4)], 0.014, 'c-noir', 5) for x in (-0.54, 0.12)]
    for i, (z, y) in enumerate(((0.12, 0.05), (0.3, -0.03))):
        A.bloc(-0.55, 0.13, y - 0.04, y + 0.04, z - 0.012, z, 'c-gris', 'fgdah')
        for k in range(3): x = -0.43 + 0.22 * k; m = ('c-petrole', 'c-rose', 'c-violet', 'c-menthe', 'c-orange', 'c-noir')[i * 3 + k]; r = 0.032 + 0.006 * k; tube(A, [(x - 0.05, y, z + r), (x + 0.05, y, z + r)], 0.012, 'acier', 4); [A.fuseau((x + g * 0.035, y, z + r), (x + g * 0.082, y, z + r), r, m, 6, 1, 1, 0.98) for g in (-1, 1)]
    for x, m, r in ((0.26, 'c-petrole', 0.085), (0.47, 'c-noir', 0.1)): A.tour(x, 0, 0, [(r * 0.6, 0), (r, r * 0.6), (r, r * 1.1), (r * 0.6, r * 1.8), (0, r * 1.95)], m, 8); tube(A, [(x - r * 0.55, 0, r * 1.6), (x - r * 0.65, 0, r * 2.5), (x - r * 0.3, 0, r * 2.9), (x + r * 0.3, 0, r * 2.9), (x + r * 0.65, 0, r * 2.5), (x + r * 0.55, 0, r * 1.6)], r * 0.17, m, 4)
def spirale(A, x, y, z, r, m, axe):
    """Le bout d'un tapis roulé : deux anneaux sombres sur le disque."""
    n = 8; P = (lambda t, q: (x + q * math.cos(t), y + q * math.sin(t), z)) if axe == 'z' else (lambda t, q: (x + q * math.cos(t), y, z + q * math.sin(t))); N = (0, 0, 1) if axe == 'z' else (0, 1, 0); e = 0.002; T = [2 * math.pi * k / n for k in range(n)]; poly(A, [P(t, r) for t in T], m, N)
    for q in (0.62,): [A.face([tuple(np.array(P(a, r * q)) + e * np.array(N)), tuple(np.array(P(b, r * q)) + e * np.array(N)), tuple(np.array(P(b, r * (q - 0.13))) + e * np.array(N)), tuple(np.array(P(a, r * (q - 0.13))) + e * np.array(N))], 'c-graphite', N) for a, b in zip(T, T[1:] + T[:1])]
def panier_tapis(A):
    """Un panier de toile, quatre tapis roulés debout."""
    A.tour(0, 0, 0, [(0.17, 0), (0.2, 0.36), (0.18, 0.36), (0.16, 0.05)], 'toile', 14); [tube(A, [(x * 0.99, -0.05, 0.3), (x * 1.18, 0, 0.36), (x * 0.99, 0.05, 0.3)], 0.01, 'c-cuir', 4) for x in (-0.2, 0.2)]
    for x, y, h, m in ((-0.08, -0.06, 0.66, 'c-lilas'), (0.08, -0.07, 0.7, 'c-petrole'), (-0.07, 0.07, 0.6, 'c-rose'), (0.075, 0.06, 0.64, 'c-menthe')): A.tour(x, y, 0.3, [(0.055, 0), (0.055, h - 0.3)], m, 8); spirale(A, x, y, h, 0.055, m, 'z')
def tapis(A):
    """Un tapis déroulé, son bout encore roulé, deux briques et une gourde."""
    A.bloc(-0.55, 0.34, -0.26, 0.26, 0, 0.012, 'c-lilas', 'fgdah'); A.fuseau((0.38, -0.26, 0.05), (0.38, 0.26, 0.05), 0.05, 'c-lilas', 12, 1, 1, 1.0); spirale(A, 0.38, 0.262, 0.05, 0.048, 'c-lilas', 'd'); [tourne_bloc(A, x, y, z, 0.22, 0.12, 0.075, a, m) for x, y, z, a, m in ((-0.34, -0.1, 0.012, 0.3, 'c-petrole'), (-0.33, -0.09, 0.087, -0.25, 'c-rose'))]
    A.tour(-0.05, 0.05, 0.012, [(0.032, 0), (0.034, 0.17), (0.02, 0.19), (0.02, 0.215), (0, 0.22)], 'c-menthe', 9)
def gros_ballon(A): balle(A, 0, 0, 0.012, 0.3, 'c-menthe', 12, 7); tube(A, [(0.17 * math.cos(t), 0.17 * math.sin(t), 0.02) for t in (2 * math.pi * k / 10 for k in range(10))], 0.02, 'c-graphite', 3, True)
def roue(A, x, z, r, rais=8, d=0.0):
    n = 16; tube(A, [(x + r * math.cos(t), d, z + r * math.sin(t)) for t in (2 * math.pi * k / n for k in range(n))], 0.018, 'c-noir', 3, True); [[A.face([(x + q * math.cos(a), d, z + q * math.sin(a)) for q, a in ((r - 0.014, t), (r - 0.014, t + 2 * math.pi / n), (r - 0.036, t + 2 * math.pi / n), (r - 0.036, t))], 'c-argent', (0, 1, 0))] for t in (2 * math.pi * k / n for k in range(n))]; A.fuseau((x, d - 0.045, z), (x, d + 0.045, z), 0.022, 'c-argent', 5, 1, 1, 0.9)
    [A.face([(x + 0.018 * math.cos(t) - q * math.sin(t), d + 0.02 * (-1) ** k, z + 0.018 * math.sin(t) + q * math.cos(t)) for q in (-0.0022, 0.0022)] + [(x + (r - 0.03) * math.cos(t + 0.15) - q * math.sin(t), d, z + (r - 0.03) * math.sin(t + 0.15) + q * math.cos(t)) for q in (0.0022, -0.0022)], 'c-argent', (0, 1, 0)) for k, t in enumerate(2 * math.pi * i / rais for i in range(rais))]
def velo(m, m2, droit=False):
    """Un vélo sur sa béquille, vu de profil : cadre, roues à rayons, selle, guidon, pédalier, chaîne."""
    def f(A):
        r = 0.34; ar, av, pe, se, di = (-0.5, 0, r), (0.52, 0, r), (-0.07, 0, 0.29), (-0.2, 0, 0.78), (0.36, 0, 0.8); [roue(A, x, r, r - 0.018) for x in (ar[0], av[0])]; bas = (0.385, 0, 0.68)
        for p, q, e in ((pe, se, 0.017), (pe, bas, 0.02), (se if not droit else (-0.16, 0, 0.62), di, 0.017), (di, bas, 0.02)): tube(A, [p, q], e, m, 6)
        for g in (-1, 1): tube(A, [(pe[0], 0.03 * g, pe[2]), (ar[0], 0.055 * g, r)], 0.009, m, 4); tube(A, [(se[0] + 0.02, 0.015 * g, 0.7), (ar[0], 0.055 * g, r)], 0.008, m, 4); tube(A, [(0.4, 0.03 * g, 0.66), (0.44, 0.05 * g, 0.52), (av[0], 0.055 * g, r)], 0.011, m2, 4)
        tube(A, [se, (-0.235, 0, 0.93)], 0.013, 'c-argent', 6); poly(A, [(-0.38, -0.075, 0.95), (-0.38, 0.075, 0.95), (-0.24, 0.045, 0.955), (-0.1, 0.014, 0.945), (-0.1, -0.014, 0.945), (-0.24, -0.045, 0.955)], 'c-cuir', (0, 0, 1)); B = [(-0.38, -0.075), (-0.38, 0.075), (-0.24, 0.045), (-0.1, 0.014), (-0.1, -0.014), (-0.24, -0.045)]; [A.face([(a[0], a[1], 0.915), (b[0], b[1], 0.915), (b[0], b[1], 0.95), (a[0], a[1], 0.95)], 'c-cuir', (a[0] + b[0] + 0.48, 6 * (a[1] + b[1]), 0)) for a, b in zip(B, B[1:] + B[:1])]
        tube(A, [di, (0.335, 0, 0.92)], 0.014, 'c-argent', 6); G = [(0.32, -0.3, 0.98), (0.38, -0.16, 0.95), (0.36, 0, 0.93), (0.38, 0.16, 0.95), (0.32, 0.3, 0.98)] if droit else [(0.36, -0.21, 0.78), (0.47, -0.21, 0.82), (0.47, -0.2, 0.92), (0.36, -0.18, 0.94), (0.35, 0, 0.94), (0.36, 0.18, 0.94), (0.47, 0.2, 0.92), (0.47, 0.21, 0.82), (0.36, 0.21, 0.78)]; tube(A, G, 0.012, 'c-noir', 5)
        n = 10; y = 0.05; O = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n)]
        for g in (-1, 1): poly(A, [(pe[0] + 0.085 * a, g * y, pe[2] + 0.085 * b) for a, b in O], 'c-argent', (0, g, 0)); poly(A, [(pe[0] + 0.055 * a, g * (y + 0.002), pe[2] + 0.055 * b) for a, b in O], 'c-noir', (0, g, 0))
        [tube(A, [(pe[0], g * 0.06, pe[2]), (pe[0] + g * 0.12, g * 0.065, pe[2] - g * 0.12)], 0.01, 'c-argent', 4) for g in (-1, 1)]; [A.bloc(pe[0] + g * 0.12 - 0.04, pe[0] + g * 0.12 + 0.04, min(g * 0.07, g * 0.15), max(g * 0.07, g * 0.15), pe[2] - g * 0.12 - 0.01, pe[2] - g * 0.12 + 0.01, 'c-noir', 'fgdahb') for g in (-1, 1)]
        [tube(A, [(pe[0], y, pe[2] + e), (ar[0], y, r + e * 0.45)], 0.0045, 'c-graphite', 3) for e in (0.083, -0.083)]; tube(A, [(-0.05, -0.03, 0.28), (-0.1, -0.2, 0.008)], 0.009, 'c-noir', 4)
        if droit: [A.bloc(-0.72, -0.4, y0, y0 + 0.012, 0.72, 0.732, 'c-noir', 'fgdahb') for y0 in (-0.07, 0.0, 0.058)]; [tube(A, [(-0.58, g * 0.06, 0.72), (ar[0], g * 0.06, r)], 0.006, 'c-noir', 4) for g in (-1, 1)]; [A.bloc(x, x + 0.012, -0.07, 0.07, 0.715, 0.735, 'c-noir', 'fgdah') for x in (-0.72, -0.41)]
        else: A.fuseau((0.03, 0, 0.44), (0.12, 0, 0.6), 0.034, m2, 8, 2, 1, 0.8)
    return f
def casques_velo(A):
    """Deux casques de vélo sur leurs têtes de bois."""
    for x, m, h in ((-0.17, 'c-rouge', 0.12), (0.17, 'c-menthe', 0.24)):
        A.tour(x, 0, 0, [(0.075, 0), (0.075, 0.012), (0.03, 0.02), (0.03, h)], 'bouleau', 7); gaine(A, [((x, 0, h + e), a, b) for e, a, b in ((0.0, 0.098, 0.125), (0.055, 0.105, 0.135), (0.095, 0.084, 0.108), (0.125, 0.04, 0.052))], m, n=9, haut=True)
        for u in (-0.045, 0, 0.045): A.face([(x + u - 0.009, 0.128 - abs(u) * 0.4, h + 0.058), (x + u + 0.009, 0.128 - abs(u) * 0.4, h + 0.058), (x + u * 0.7 + 0.007, 0.07, h + 0.119), (x + u * 0.7 - 0.007, 0.07, h + 0.119)], 'c-graphite' if m != 'c-noir' else 'c-citron', (0, 1, 0.8))
        tube(A, [(x - 0.09, 0.03, h + 0.01), (x - 0.03, 0.08, h - 0.07), (x + 0.03, 0.08, h - 0.07), (x + 0.09, 0.03, h + 0.01)], 0.005, 'c-noir', 3)
def tapis_course(A):
    """Un tapis de course, écran allumé, de profil."""
    A.bloc(-0.72, 0.62, -0.32, 0.32, 0.03, 0.15, 'c-graphite', 'fgdah'); A.bloc(-0.7, 0.4, -0.22, 0.22, 0.15, 0.156, 'caoutchouc', 'gdahf'); A.bloc(0.4, 0.68, -0.3, 0.3, 0.15, 0.22, 'c-noir', 'fgdah'); [A.bloc(x, x + 0.06, -0.34, 0.34, 0, 0.03, 'c-noir', 'fgd') for x in (-0.66, 0.5)]
    for g in (-1, 1): tube(A, [(0.54, 0.31 * g, 0.12), (0.62, 0.31 * g, 1.12)], 0.028, 'acier', 7); tube(A, [(0.61, 0.31 * g, 1.0), (0.2, 0.31 * g, 0.95), (0.16, 0.31 * g, 0.9)], 0.018, 'c-noir', 6)
    A.face([(0.54, -0.33, 1.08), (0.54, 0.33, 1.08), (0.68, 0.33, 1.32), (0.68, -0.33, 1.32)], 'c-noir', (-1, 0, 0.6)); A.face([(0.557, -0.18, 1.115), (0.557, 0.18, 1.115), (0.656, 0.18, 1.285), (0.656, -0.18, 1.285)], ('cadran', (0, 0, 1, 1)), (-1, 0, 0.6), k=1.6); A.face([(0.68, -0.33, 1.32), (0.68, 0.33, 1.32), (0.7, 0.33, 1.06), (0.7, -0.33, 1.06)], 'c-graphite', (1, 0, 0)); [A.face([(0.54, y, 1.08), (0.7, y, 1.06), (0.68, y, 1.32)], 'c-graphite', (0, y, 0)) for y in (-0.33, 0.33)]; A.face([(0.54, -0.33, 1.08), (0.54, 0.33, 1.08), (0.7, 0.33, 1.06), (0.7, -0.33, 1.06)], 'c-graphite', (0, 0, -1))
def sacs(A): sac(A, -0.24, 0, 0.09, 0.25, 'c-orange', 'c-noir', 0.95); sac(A, 0.24, 0.02, 0.09, -0.2, 'c-petrole', 'c-jaune', 0.86)
def tente(A):
    """Une petite tente de démonstration, ouverte, un sac de couchage dedans."""
    w, p, h = 0.62, 0.36, 0.78; F, T_ = 'c-orange', 'c-graphite'; X = [(-w, 0), (-w * 0.62, h * 0.62), (0, h), (w * 0.62, h * 0.62), (w, 0)]
    for (x0, z0), (x1, z1) in zip(X, X[1:]): A.face([(x0, -p, z0), (x1, -p, z1), (x1, p, z1), (x0, p, z0)], F, (z0 - z1, 0, x1 - x0)); A.face([(x0, -p, z0), (x1, -p, z1), (x1, p, z1), (x0, p, z0)], 'c-sable', (z1 - z0, 0, x0 - x1))
    poly(A, [(x, -p, z) for x, z in X], 'c-sable', (0, 1, 0)); poly(A, [(x, -p - 0.002, z) for x, z in X], F, (0, -1, 0)); A.face([(-w, p, 0), (-w * 0.62, p, h * 0.62), (-w * 0.3, p + 0.004, h * 0.3), (-w * 0.45, p + 0.004, 0)], T_, (0, 1, 0)); A.face([(w, p, 0), (w * 0.62, p, h * 0.62), (w * 0.3, p + 0.004, h * 0.3), (w * 0.45, p + 0.004, 0)], T_, (0, 1, 0)); A.face([(-w * 0.62, p, h * 0.62), (0, p, h), (w * 0.62, p, h * 0.62), (0, p + 0.004, h * 0.6)], F, (0, 1, 0)); [A.face([(-g * w * 0.62, p + 0.001, h * 0.62), (0, p + 0.004, h * 0.6), (-g * w * 0.3, p + 0.004, h * 0.3)], T_, (0, 1, 0)) for g in (-1, 1)]
    tube(A, [(x * 1.01, p + 0.006, z * 1.01) for x, z in X], 0.009, 'c-argent', 4); A.plat(-w, w, -p, p, 0.006, 'c-gris'); A.fuseau((-0.2, 0.1, 0.09), (0.2, -0.12, 0.09), 0.09, 'c-bleu', 10, 3, 1, 0.7)
def chaussures_montagne(A):
    """Une chaussure montante de chaque modèle sur une souche."""
    A.tour(0, 0, 0, [(0.31, 0), (0.29, 0.06), (0.29, 0.2)], 'sapin', 9); A.tour(0, 0, 0.2, [(0.29, 0), (0, 0.001)], 'bouleau', 9)
    for x, y, a, m, t in ((-0.13, 0.08, 0.35, 'c-cuir', 'c-rouge'), (0.17, 0.02, 1.15, 'c-graphite', 'c-citron')): M, V = cadre(x, y, 0.202, a); basket(A, M, V, m, t, 'c-noir', 0.28, 0.22)
def skis(A):
    """Une paire de skis et ses bâtons, dressés."""
    A.bloc(-0.22, 0.22, -0.12, 0.12, 0, 0.05, 'sapin', 'fgdah')
    for x, m in ((-0.08, 'c-rouge'), (0.05, 'c-rouge')):
        Z = [(0.05, 0, 0.045), (0.7, 0, 0.034), (1.45, 0, 0.045), (1.6, 0.05, 0.02)]
        for (z0, y0, w0), (z1, y1, w1), q in zip(Z, Z[1:], (m, 'c-blanc', m)): [A.face([(x - w0, y0 + e, z0), (x + w0, y0 + e, z0), (x + w1, y1 + e, z1), (x - w1, y1 + e, z1)], q if g > 0 else 'c-noir', (0, g, 0)) for g, e in ((1, 0.012), (-1, 0))]; [A.face([(x + g * w0, y0, z0), (x + g * w0, y0 + 0.012, z0), (x + g * w1, y1 + 0.012, z1), (x + g * w1, y1, z1)], 'c-noir', (g, 0, 0)) for g in (-1, 1)]
        A.bloc(x - 0.032, x + 0.032, 0.012, 0.05, 0.6, 0.86, 'c-graphite', 'fgdhb')
    for x in (0.15, 0.19): tube(A, [(x, 0.03, 0.05), (x + 0.01, 0.0, 1.2)], 0.008, 'c-argent', 5); A.fuseau((x + 0.009, 0.001, 1.08), (x + 0.011, 0, 1.24), 0.017, 'c-noir', 6, 1, 1, 0.9); A.tour(x, 0.028, 0.12, [(0.035, 0), (0.035, 0.006), (0, 0.007)], 'c-noir', 7)
def gourdes(A):
    """Des gourdes de couleur, de tailles différentes."""
    for x, y, h, r, m in ((-0.24, 0, 0.23, 0.036, 'c-petrole'), (-0.13, 0.05, 0.18, 0.034, 'c-rose'), (-0.04, -0.03, 0.27, 0.038, 'c-blanc'), (0.08, 0.04, 0.2, 0.036, 'c-citron'), (0.18, -0.02, 0.25, 0.036, 'c-noir')): A.tour(x, y, 0, [(r, 0), (r, h * 0.76), (r * 0.6, h * 0.86)], m, 7); A.tour(x, y, h * 0.86, [(r * 0.62, 0), (r * 0.62, h * 0.12), (0, h * 0.14)], 'c-noir' if m != 'c-noir' else 'c-argent', 6)
def coupe(A):
    """La coupe du club, sur son socle."""
    A.bloc(-0.08, 0.08, -0.08, 0.08, 0, 0.09, 'sapin', 'fgdah'); A.tour(0, 0, 0.09, [(0.05, 0), (0.016, 0.03), (0.016, 0.07), (0.03, 0.09), (0.085, 0.17), (0.1, 0.28), (0.09, 0.28), (0.02, 0.15)], 'c-or', 11); [tube(A, [(g * 0.09, 0, 0.34), (g * 0.15, 0, 0.34), (g * 0.15, 0, 0.26), (g * 0.07, 0, 0.22)], 0.008, 'c-or', 5) for g in (-1, 1)]
def banc(A):
    """Le banc d'essayage, une boîte ouverte, une paire à lacer."""
    A.bloc(-0.6, 0.6, -0.19, 0.19, 0.36, 0.44, 'c-nuit', 'fgdahb'); [A.bloc(x - 0.02, x + 0.02, -0.17, 0.17, 0, 0.36, 'acier', 'fgda') for x in (-0.5, 0.5)]; tourne_bloc(A, 0.3, 0, 0.44, 0.3, 0.19, 0.1, 0.15, 'c-rouge', 'c-blanc', bandeau='c-blanc'); M, V = cadre(-0.15, 0.05, 0.442, 0.2); basket(A, M, V, 'c-ciel', 'c-blanc', simple=True); M, V = cadre(-0.2, 0.32, 0.002, 0.45); basket(A, M, V, 'c-ciel', 'c-blanc', simple=True)
def boites(A):
    """Des boîtes à chaussures empilées de travers."""
    R = random.Random(4); T = ('c-rouge', 'c-blanc', 'c-nuit', 'c-kraft', 'c-citron')
    for x, n in ((-0.18, 3), (0.17, 2)): [tourne_bloc(A, x, 0, 0.115 * i, 0.31, 0.19, 0.112, R.uniform(-0.1, 0.1), T[(i * 2 + n) % 5], faces='fgdah', bandeau=T[(i + n + 1) % 5]) for i in range(n)]
def plante(A):
    """Un grand pot et ses feuilles."""
    A.tour(0, 0, 0, [(0.13, 0), (0.17, 0.3), (0.15, 0.3), (0.14, 0.26), (0, 0.26)], 'c-terre', 12); R = random.Random(2)
    for k in range(9): t = 2 * math.pi * k / 9 + R.uniform(-0.2, 0.2); r, h = R.uniform(0.16, 0.26), R.uniform(0.6, 1.0); c, q = math.cos(t), math.sin(t); tube(A, [(0.03 * c, 0.03 * q, 0.26), (r * 0.6 * c, r * 0.6 * q, h * 0.8)], 0.006, 'c-feuille', 3); P = [(r * 0.5 * c, r * 0.5 * q, h * 0.74), (r * 0.9 * c - 0.07 * q, r * 0.9 * q + 0.07 * c, h * 0.95), (r * 1.35 * c, r * 1.35 * q, h * 0.92), (r * 0.9 * c + 0.07 * q, r * 0.9 * q - 0.07 * c, h * 0.95)]; [A.face(P, 'c-feuille', (g * -c * 0.4, g * -q * 0.4, g)) for g in (1, -1)]
def cube(mat, l, h, filet=None):
    """Un socle de vitrine, dessus à `h`."""
    def f(A): A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0, h, mat, 'fgdah', 0.6); filet and A.bloc(-l / 2 - 0.004, l / 2 + 0.004, -l / 2 - 0.004, l / 2 + 0.004, h - 0.05, h - 0.02, filet, 'fgda')
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def tubes(A):
    """Deux longs tubes de lumière en biais."""
    for x, y in ((-0.12, -0.12), (0.12, 0.12)):
        A.bloc(x - 0.6, x + 0.6, y - 0.03, y + 0.03, 0.36, 0.41, 'c-noir', 'fgdah');
        A.face([(x - 0.59, y - 0.022, 0.359), (x + 0.59, y - 0.022, 0.359), (x + 0.59, y + 0.022, 0.359), (x - 0.59, y + 0.022, 0.359)], 'lumiere', (0, 0, -1), k=2.6); [A.tour(x + e, y, 0.41, [(0.003, 0), (0.003, HAUT - 2.56)], 'c-noir', 3) for e in (-0.5, 0.5)]
def globe(A): A.tour(0, 0, 0.36, [(0.003, 0), (0.003, HAUT - 2.51)], 'c-ecru', 3); balle(A, 0, 0, 0.0, 0.18, 'c-creme', 10, 6); A.tour(0, 0, 0.345, [(0.05, 0), (0.05, 0.03), (0, 0.035)], 'bouleau', 6)
def lanterne(A):
    """Une cloche émaillée orange."""
    A.tour(0, 0, 0.3, [(0.004, 0), (0.004, HAUT - 2.45)], 'c-noir', 3); A.tour(0, 0, 0.02, [(0.2, 0), (0.17, 0.08), (0.06, 0.18), (0.045, 0.28), (0, 0.29)], 'c-orange', 11); [A.face([(0.195 * math.cos(a), 0.195 * math.sin(a), 0.022), (0.195 * math.cos(b), 0.195 * math.sin(b), 0.022), (0.06 * math.cos(b), 0.06 * math.sin(b), 0.17), (0.06 * math.cos(a), 0.06 * math.sin(a), 0.17)], 'c-creme', (-math.cos(a), -math.sin(a), -1), k=1.5) for a, b in ((2 * math.pi * k / 14, 2 * math.pi * (k + 1) / 14) for k in range(14))]; balle(A, 0, 0, 0.0, 0.055, 'lumiere', 8, 5)


PIECES = {
    'coureur': coureur, 'footballeur': footballeur, 'yogi': yogi, 'randonneur': randonneur, 'velo-rouge': velo('c-rouge', 'c-blanc'), 'velo-ville': velo('c-menthe', 'c-ecru', True), 'chaussures-vives': chaussures((('c-citron', 'c-noir'), ('c-orange', 'c-blanc'), ('c-ciel', 'c-nuit'))), 'chaussures-sobres': chaussures((('c-blanc', 'c-rouge'), ('c-nuit', 'c-blanc'))), 'podium': podium,
    'maillot-raies': maillot('maille-raies', 'c-blanc'), 'maillot-rouge': maillot('maille-rouge', 'c-rouge'), 'maillot-jaune': maillot('maille-jaune', 'c-jaune'), 'ballons': ballons, 'ratelier': ratelier, 'portant': portant, 'halteres': halteres, 'panier-tapis': panier_tapis, 'tapis': tapis, 'gros-ballon': gros_ballon, 'casques-velo': casques_velo, 'tapis-course': tapis_course,
    'sacs': sacs, 'tente': tente, 'chaussures-montagne': chaussures_montagne, 'skis': skis, 'gourdes': gourdes, 'coupe': coupe, 'banc': banc, 'boites': boites, 'plante': plante, 'cube-rouge': cube('c-rouge', 0.46, 0.3), 'cube-blanc': cube('c-blanc', 0.44, 0.44), 'caisse-bois': cube('chene', 0.46, 0.3, 'sapin'), 'cube-bouleau': cube('bouleau', 0.46, 0.28),
    'affiche-courir': K.tableau('courir', 0.36, 0.48, 'c-noir'), 'affiche-sommets': K.tableau('sommets', 0.36, 0.48, 'sapin'), 'affiche-souffle': K.tableau('souffle', 0.36, 0.48, 'bouleau'), 'tableau-terrain': K.tableau('terrain', 0.6, 0.4, 'c-argent'), 'caisse': K.caisse('c-noir', 'c-gris'), 'tubes': tubes, 'globe': globe, 'lanterne': lanterne}


SIEGES = {'banc': None}
MURALES = ('affiche-courir', 'affiche-sommets', 'affiche-souffle', 'tableau-terrain')
# la boutique modèle, 10,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    ('coureur', 0.75, -0.5, SOL), ('footballeur', 1.75, -0.5, SOL), ('yogi', 2.75, -0.5, SOL), ('randonneur', 3.7, -0.5, SOL), ('velo-rouge', 5.0, -0.5, SOL), ('velo-ville', 6.9, -0.5, SOL), ('chaussures-vives', 8.3, -0.45, SOL), ('chaussures-sobres', 9.2, -0.45, SOL), ('podium', 1.0, -1.4, SOL),
    ('maillot-raies', 2.0, -1.3, SOL), ('maillot-rouge', 2.75, -1.3, SOL), ('maillot-jaune', 3.5, -1.3, SOL), ('ballons', 4.4, -1.3, SOL), ('ratelier', 0.7, -2.4, SOL), ('portant', 2.1, -2.3, SOL), ('halteres', 5.5, -1.1, SOL), ('panier-tapis', 6.55, -1.0, SOL), ('tapis', 7.55, -1.2, SOL), ('gros-ballon', 8.5, -1.35, SOL), ('casques-velo', 9.6, -1.1, SOL), ('tapis-course', 3.6, -2.35, SOL),
    ('sacs', 9.5, -1.7, SOL), ('tente', 9.5, -2.4, SOL), ('chaussures-montagne', 8.45, -2.4, SOL), ('skis', 8.3, -1.85, SOL), ('gourdes', 6.72, -2.3, C), ('coupe', 6.05, -2.25, C), ('banc', 6.35, -1.7, SOL), ('boites', 7.4, -2.25, C), ('plante', 4.8, -2.4, SOL), ('cube-rouge', 1.2, -1.85, SOL), ('cube-blanc', 3.0, -1.75, SOL), ('caisse-bois', 4.75, -1.7, SOL), ('cube-bouleau', 7.75, -1.75, SOL),
    ('affiche-courir', 0.6, FOND, 1.9), ('affiche-sommets', 1.6, FOND, 1.9), ('affiche-souffle', 2.6, FOND, 1.9), ('tableau-terrain', 0.09, -1.5, 1.9, 90), ('caisse', 5.45, -2.25, C), ('tubes', 3.7, -1.6, 2.15), ('globe', 6.9, -1.6, 2.15), ('lanterne', 9.5, -1.6, 2.15)]


# ---------------------------------------------------------------- l'adresse
def comptoir(A, a, b, style):
    """Le comptoir, à 2 m de la vitre : stade, bleu nuit à trois lignes de piste ; sommet, rondins de sapin ; studio, tasseaux de bouleau."""
    A.part = 'comptoir'; d, f, z = -2.0, -2.5, C; m, t = {'stade': ('c-nuit', 'c-blanc'), 'sommet': ('sapin', 'chene'), 'studio': ('c-ecru', 'bouleau')}[style]; A.pan(a, b, SOL, SOL + 0.07, d - 0.04, 'c-noir'); [A.joue(x, f, d, SOL, z - 0.04, m, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z - 0.04, f, m, 1.5, dos=True); A.pan(a, b, SOL + 0.07, z - 0.04, d, m, 0.7); A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.05, z - 0.04, z, t, 'fgdhab', 0.8)
    if style == 'stade': [A.pan(a, b, SOL + e, SOL + e + q, d + w, c) for e, q, w, c in ((0.3, 0.2, 0.002, 'c-rouge'), (0.29, 0.012, 0.004, 'c-blanc'), (0.394, 0.012, 0.004, 'c-blanc'), (0.498, 0.012, 0.004, 'c-blanc'))]
    elif style == 'sommet': n = max(4, round((b - a) / 0.3)); [A.fuseau((a + (b - a) * (k + 0.5) / n, d - 0.0, SOL + 0.07), (a + (b - a) * (k + 0.5) / n, d - 0.0, z - 0.04), 0.045, 'chene', 6, 1, 0.8, 0.98) for k in range(n)]
    else: n = max(6, round((b - a) / 0.12)); [A.bloc(a + (b - a) * (k + 0.3) / n, a + (b - a) * (k + 0.7) / n, d, d + 0.02, SOL + 0.07, z - 0.04, 'bouleau', 'fgd') for k in range(n)]
def salle(A, style='stade', comptoirs=(), depart=0.0, ton=None, bas=None, prof=PROF, haut=HAUT, meubles=True):
    """La salle, dans l'un des trois `STYLES`. `comptoirs` [(s0, s1)] : façade à 2 m de la vitre, dessus à `COMPTOIR` ; `depart` (m) : où commence le mur peint, lu en aller et retour."""
    K.coque(A, sys.modules[__name__], STYLES[style], depart, ton, bas, prof, haut)
    with A.dedans(): [comptoir(A, a, b, style) for a, b in comptoirs]
def poser(A, liste): K.poser(A, PIECES, liste)
SALLE = dict(style='stade', comptoirs=((5.2, 7.6),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE); K.devanture_modele(A, L, 'c-graphite'); A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # la course : coureur en vitrine, chaussures sur présentoirs, mur de chaussures au fond
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='stade', comptoirs=((2.5, 4.1),), depart=0.0), pieces=[
        ('caisse', 2.85, -2.25, C), ('gourdes', 3.7, -2.2, C), ('banc', 1.2, -1.7, SOL), ('coureur', 0.85, -0.55, SOL), ('cube-rouge', 2.15, -0.5, SOL), ('chaussures-vives', 2.15, -0.5, SOL + 0.3), ('affiche-courir', 0.09, -1.7, 1.75, 90), ('tubes', 1.3, -1.6, 2.15), ('tubes', 3.4, -1.6, 2.15)]),
    # la montagne : randonneur, tente, sacs, vélo, mur d'escalade
    'large': dict(largeur=10.4, porte=(4.6, 5.8), salle=dict(style='sommet', comptoirs=((4.4, 6.3),), depart=0.0), lampes=[(s, -0.8, 2.6, 1.05) for s in (1.1, 3.2, 5.2, 7.3, 9.4)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 4.4, 7.2, 9.4)] + [(s, -2.5, 2.6, 0.95) for s in (0.9, 3.2, 5.4, 7.6, 9.6)], pieces=[
        ('caisse', 4.9, -2.25, C), ('boites', 5.9, -2.25, C), ('randonneur', 0.75, -0.55, SOL), ('tente', 1.95, -0.6, SOL), ('caisse-bois', 3.2, -0.52, SOL), ('sacs', 3.2, -0.52, SOL + 0.3), ('velo-rouge', 7.1, -0.55, SOL), ('chaussures-montagne', 8.5, -0.5, SOL), ('skis', 9.4, -0.55, SOL), ('affiche-sommets', 0.09, -1.6, 1.8, 90), ('affiche-courir', 10.31, -1.6, 1.8, -90), ('lanterne', 2.0, -1.6, 2.15), ('lanterne', 8.4, -1.6, 2.15)]),
}
