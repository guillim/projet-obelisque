"""T1062 (docs/lieux/devantures-hd.md, « Les métiers du lot C ») : le dedans d'un serrurier et d'un magasin d'outillage, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Trois murs dans le même atlas (`STYLES`) : `outils` (panneau perforé, un outil par crochet et son ombre peinte), `clefs` (tableau vert sapin, des centaines de clefs de
laiton et de nickel en rangs) et `tiroirs` (l'ancienne quincaillerie : petits tiroirs de chêne, une poignée de laiton chacun). Aucune marque sur les machines, les pots ni les coffrets."""
import math, random, sys

import numpy as np
from PIL import Image, ImageDraw

import metier_cafe as CA
import metier_cave as CV
import salle_commune as SC
from devanture_pres import Atelier, Palette, Peinture, lin
from etalages_pres import SOL, teinte
from metier_bijoux import anneaux, tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'quincaillerie', 4.0, 3.0, 2.95, 0.54, (1.04, 1.0, 0.93)
LAMPES = [(0.9 + 1.7 * k, -0.45, 2.6, 0.9) for k in range(int(L / 1.7))] + [(1.6 + 2.2 * k, -1.5, 2.5, 1.2) for k in range(int(L / 2.2))] + [(0.8 + 1.8 * k, -2.35, 2.7, 0.9) for k in range(int(L / 1.8))]
PART = 2.76; MUR, HAUTEUR, FOND = 3 * PART, HAUT - SOL, -PROF + 0.004
COMPTOIR, ETABLI, RAYON = SOL + 1.0, SOL + 0.82, SOL + 0.74                             # les dessus où l'on pose
STYLES = {n: dict(sol=s, mur=(PART * i + 0.02, PART * (i + 1) - 0.02)) for i, (n, s) in enumerate((('outils', ('beton', 'dalles', 0.5)), ('clefs', ('beton', 'dalles', 0.4)), ('tiroirs', ('chene', 'lames', 0.12))))}

MATIERES = {
    'chene': ((172, 122, 74), 'bois', 0.26, 0.6, 0.0, 4), 'blond': ((218, 184, 132), 'bois', 0.22, 0.7, 0.0, 5), 'rouge': ((190, 42, 36), 'peint', 0.03, 0.4, 0.15, 3), 'acier': ((176, 182, 188), 'brosse', 0.05, 0.4, 0.5, 5),
    'laiton': ((204, 172, 112), 'brosse', 0.06, 0.4, 0.5, 5), 'fonte': ((70, 76, 82), 'peint', 0.06, 0.6, 0.2, 5), 'beton': ((168, 166, 160), 'pierre', 0.12, 0.9, 0.0, 6), 'corde': ((204, 172, 122), 'toile', 0.3, 0.9, 0.0, 22)}
COULEURS = {'lumiere': (255, 246, 226), 'c-noir': (34, 34, 36), 'c-blanc': (242, 240, 232), 'c-rouge': (194, 44, 38), 'c-orange': (232, 118, 36), 'c-jaune': (240, 194, 54), 'c-vert': (52, 116, 74), 'c-sapin': (30, 66, 52), 'c-bleu': (42, 92, 158), 'c-nuit': (34, 44, 70), 'c-gris': (128, 132, 136), 'c-perle': (196, 198, 196), 'c-fer': (78, 82, 86), 'c-terre': (164, 94, 60), 'c-creme': (234, 222, 194), 'c-ciel': (130, 180, 200),
            'c-lilas': (166, 140, 184), 'c-tilleul': (164, 180, 100), 'c-corail': (226, 122, 98), 'c-turquoise': (44, 142, 146), 'c-carton': (190, 152, 106), 'c-caout': (48, 46, 46)}


# ---------------------------------------------------------------- les images
def _lisser(im, l, h): return Atelier.image(im.resize((l, h), Image.LANCZOS))
def _clef(d, x, y, h, c, k=0, l=8):
    """Une clef pendue par son anneau (haut en `y`), en pixels : ronde, trèfle ou plate."""
    r = h * 0.17
    if k % 3 == 0: d.ellipse([x - r, y, x + r, y + 2 * r], None, c, max(2, int(l * 0.8)))
    elif k % 3 == 1: d.rounded_rectangle([x - r * 1.05, y, x + r * 1.05, y + 1.9 * r], r * 0.5, c); d.ellipse([x - r * 0.3, y + r * 0.3, x + r * 0.3, y + r * 0.9], (30, 40, 36))
    else: [d.ellipse([x + a * r - r * 0.62, y + b * r - r * 0.62, x + a * r + r * 0.62, y + b * r + r * 0.62], c) for a, b in ((-0.55, 1.1), (0.55, 1.1), (0, 0.6))]; d.ellipse([x - r * 0.25, y + r * 0.6, x + r * 0.25, y + r * 1.1], (30, 40, 36))
    d.rectangle([x - l / 2, y + 1.8 * r, x + l / 2, y + h], c); [d.rectangle([x, y + h * q, x + l * 1.3, y + h * (q + 0.07)], c) for q in ((0.8, 0.92) if k % 2 else (0.74, 0.84, 0.93))]
def tableau(l=128, h=112):
    """Le panneau de clefs : cinq rangs sur feutre, laiton, nickel et quelques têtes de couleur."""
    m = 5; im = Image.new('RGB', (l * m, h * m), (30, 62, 50)); d = ImageDraw.Draw(im); R = random.Random(4)
    for j in range(5):
        d.rectangle([10, 14 + j * 108, l * m - 10, 22 + j * 108], (110, 84, 50))
        for i in range(15): x = 30 + i * 41.5; y = 22 + j * 108; c = tuple(int(v) for v in teinte(R, ((226, 186, 104), (206, 208, 208), (212, 170, 90), (190, 194, 198))[(j + i // 5) % 4], 0.08)); _clef(d, x + 3, y + 5, 84 if j % 2 else 76, (16, 34, 28), i + j, 9); _clef(d, x, y, 84 if j % 2 else 76, c, i + j, 9)
    return _lisser(im, l, h)
def cadran(l=64, h=64):
    """Le cadran d'un coffre-fort."""
    m = 6; im = Image.new('RGB', (l * m, h * m), (70, 76, 82)); d = ImageDraw.Draw(im); c = l * m / 2; d.ellipse([10, 10, 2 * c - 10, 2 * c - 10], (28, 28, 30), (200, 200, 200), 8)
    for i in range(60): a = i * math.pi / 30; r = c * (0.72 if i % 5 else 0.62); d.line([(c + r * math.cos(a), c + r * math.sin(a)), (c + c * 0.86 * math.cos(a), c + c * 0.86 * math.sin(a))], (236, 236, 230), 6 if i % 5 else 11)
    d.ellipse([c * 0.52, c * 0.52, c * 1.48, c * 1.48], (190, 194, 198), (90, 90, 94), 6); d.rectangle([c * 0.93, c * 0.55, c * 1.07, c * 1.45], (110, 114, 118)); return _lisser(im, l, h)
def scie(l=96, h=32):
    """La lame dentée d'une égoïne, sur son fond noir."""
    m = 5; im = Image.new('RGB', (l * m, h * m), (190, 194, 198)); d = ImageDraw.Draw(im); [d.line([(0, y), (l * m, y)], (204 + (y * 7) % 20, 208 + (y * 7) % 18, 210), 3) for y in range(0, h * m, 7)]; d.line([(20, 24), (l * m - 40, 24)], (120, 124, 130), 5); return _lisser(im, l, h)


GRIS, NOIR_, BOIS_ = (196, 200, 204), (44, 46, 50), (198, 140, 78)
def _outil(p, x, y, k, c, e=0.03):
    """Un outil accroché (haut en `y`), avec son manche de couleur."""
    b = lambda x0, x1, y0, y1, c, u=e: p.boite(x + x0, x + x1, y - y1, y - y0, u, c)
    if k == 0: b(-0.07, 0.07, 0.0, 0.045, (90, 94, 100), 0.045); b(-0.014, 0.014, 0.045, 0.3, c)                                            # marteau
    elif k == 1: b(-0.022, 0.022, 0.0, 0.1, c, 0.04); b(-0.006, 0.006, 0.1, 0.26, GRIS)                                                    # tournevis
    elif k == 2: b(-0.016, 0.016, 0.06, 0.25, GRIS); p.boule(x, y - 0.045, 0.036, 0.036, e, GRIS, 0, 0.02); p.boule(x, y - 0.035, 0.018, 0.02, e, (60, 62, 66), 0, 0); p.boule(x, y - 0.26, 0.03, 0.03, e, GRIS, 0, 0.02); p.boule(x, y - 0.262, 0.014, 0.014, e, (60, 62, 66), 0, 0)   # clé mixte
    elif k == 3: b(-0.035, -0.012, 0.1, 0.28, c); b(0.012, 0.035, 0.1, 0.28, c); b(-0.026, 0.026, 0.06, 0.1, (110, 114, 120), 0.04); b(-0.02, 0.02, 0.0, 0.06, GRIS)     # pince
    elif k == 4: b(-0.19, 0.1, 0.02, 0.1, GRIS); b(-0.19, 0.1, 0.1, 0.112, (120, 124, 130)); b(0.1, 0.2, 0.0, 0.13, c, 0.045); b(0.13, 0.17, 0.04, 0.09, (60, 50, 44), 0.0)   # égoïne
    elif k == 5: b(-0.09, 0.09, 0.0, 0.08, c, 0.07); b(-0.13, -0.09, 0.025, 0.055, NOIR_, 0.05); b(0.02, 0.07, 0.08, 0.19, NOIR_, 0.06); b(-0.01, 0.1, 0.19, 0.24, c, 0.07)     # perceuse
    elif k == 6: b(-0.15, 0.15, 0.0, 0.055, c, 0.04); [b(q - 0.016, q + 0.016, 0.014, 0.041, (190, 226, 120), 0.045) for q in (-0.1, 0, 0.1)]                              # niveau
    else: p.boule(x, y - 0.1, 0.09, 0.1, 0.05, c, 0, 0.03, 0.8); p.boule(x, y - 0.1, 0.045, 0.05, 0.02, (90, 80, 66), 0, 0)                    # rouleau de câble
def _mur(A):
    """Trois murs de 2,76 m."""
    p = Peinture(MUR, HAUTEUR, (704, 256), (196, 192, 184)); R = random.Random(17); halos = []; T = ((198, 46, 38), (232, 120, 36), (240, 196, 56), (44, 96, 164), (54, 124, 78), BOIS_, (46, 48, 52)); w = PART / 3
    # 1. les outils : panneau perforé crème, rangs d'outils, bacs de vis en bas, coffrets en haut
    p.boite(0, PART, 0, HAUTEUR, 0.0, (216, 210, 194)); z, X, Y = p._zone(0, PART, 0.98, 2.36); m = (((X * 100) % 5 < 1.3) & ((Y * 100) % 5 < 1.3)); p.c[z] = np.where(m[..., None], lin((150, 144, 130)), lin((226, 220, 204)))
    rangs = ((2.3, (4, 0, 1, 1, 1, 5, 3, 3, 2, 2, 4)), (1.92, (2, 2, 2, 2, 6, 0, 0, 7, 1, 1, 5, 3)), (1.54, (5, 7, 0, 3, 3, 4, 1, 1, 1, 2, 2, 6)), (1.22, (1, 1, 1, 3, 3, 1, 1, 2, 2, 2, 1, 1, 3, 3, 1, 1, 1, 2, 2)))
    lg = {0: 0.19, 1: 0.08, 2: 0.105, 3: 0.12, 4: 0.44, 5: 0.29, 6: 0.36, 7: 0.23}
    for y, K in rangs:
        x = 0.05; k = 0
        while k < 40:
            t = K[k % len(K)]
            if x + lg[t] > PART - 0.04: break
            c = T[(k // 2 + int(y * 7)) % 7]; X_ = x + lg[t] * (0.45 if t == 4 else 0.5); q = 0.24 if y < 1.3 else 0; _outil(p, X_, y, t, c); x += lg[t] + R.uniform(0.008, 0.03); k += 1
    for j in range(3):                                                                  # les bacs à bec, quatre teintes
        for i in range(16): x0 = PART * i / 16; c = T[(i // 4 + j) % 5]; y = 0.42 + 0.17 * j; p.boite(x0 + 0.008, x0 + PART / 16 - 0.008, y, y + 0.09, 0.1, c); p.boite(x0 + 0.012, x0 + PART / 16 - 0.012, y + 0.09, y + 0.145, 0.0, (74, 70, 66)); [p.boule(x0 + 0.04 + 0.03 * q, y + 0.095, 0.018, 0.016, 0.02, (GRIS, (214, 176, 96))[(i + j) % 2], 0, 0.1) for q in range(4)]; p.boite(x0 + 0.05, x0 + PART / 16 - 0.05, y + 0.025, y + 0.055, 0.105, (244, 240, 228))
    [p.boite(PART * i / 5 + 0.012, PART * (i + 1) / 5 - 0.012, 0.09, 0.37, 0.12, (72, 78, 86)) or p.boite(PART * (i + 0.5) / 5 - 0.09, PART * (i + 0.5) / 5 + 0.09, 0.28, 0.3, 0.14, GRIS) for i in range(5)]; p.boite(0, PART, 0, 0.08, 0.06, (40, 42, 46)); p.boite(0, PART, 0.935, 0.975, 0.1, (196, 146, 86)); p.boite(0, PART, 2.4, 2.44, 0.2, (196, 146, 86)); x = 0.02
    while x < PART - 0.2: l = min(R.uniform(0.22, 0.38), PART - 0.01 - x); h = R.uniform(0.18, 0.3); c = T[R.randrange(7)]; p.boite(x, x + l - 0.015, 2.44, 2.44 + h, 0.14, c); p.boite(x + l * 0.35, x + l * 0.62, 2.44 + h, 2.44 + h + 0.03, 0.12, NOIR_); p.boite(x + 0.04, x + l * 0.5, 2.44 + h * 0.4, 2.44 + h * 0.6, 0.145, (240, 236, 226)); x += l
    halos += [(w * (t + 0.5), 2.2, 0.35) for t in range(3)]
    # 2. les clefs : grands cadres sapin, rangs de clefs, serrures et poignées au-dessous, trois clefs anciennes en haut
    a = PART; p.boite(a, a + PART, 0, HAUTEUR, 0.0, (206, 196, 170))
    for t in range(3):
        x0, x1 = a + w * t + 0.04, a + w * (t + 1) - 0.04; p.boite(x0, x1, 0.98, 2.32, 0.05, (150, 104, 60)); z, X, Y = p._zone(x0 + 0.035, x1 - 0.035, 1.015, 2.285); p.e[z] = 0.01; p.c[z] = lin((30, 66, 52)) * (0.75 + 0.6 * np.exp(-((Y - 2.2) / 0.5) ** 2))[..., None]
        for j in range(10):
            y = 2.255 - 0.125 * j; p.boite(x0 + 0.04, x1 - 0.04, y, y + 0.008, 0.03, (170, 126, 70)); c = ((222, 180, 96), (206, 208, 210), (196, 154, 78))[(j + t) % 3]
            for i in range(20): X_ = x0 + 0.062 + (x1 - x0 - 0.124) * i / 19; C = teinte(R, c, 0.12) if (i * 7 + j * 3) % 11 else T[(i + j) % 5]; H = 0.092 + 0.012 * ((i // 5) % 2); p.boule(X_, y - 0.017, 0.015, 0.016, 0.03, C, 0, 0.03, 1.2); p.boite(X_ - 0.0045, X_ + 0.0045, y - H, y - 0.03, 0.035, C); p.boite(X_, X_ + 0.011, y - H, y - H + 0.022, 0.035, C)
        for j in range(2):                                                              # poignées et serrures sur plaques
            for i in range(4): X_ = x0 + (x1 - x0) * (i + 0.5) / 4; y = 0.56 + 0.21 * j; C = ((214, 170, 90), (200, 204, 208), (60, 62, 66))[(i + j + t) % 3]; p.boite(X_ - 0.085, X_ + 0.085, y - 0.085, y + 0.1, 0.05, (238, 230, 210)); p.boite(X_ - 0.05, X_ - 0.02, y - 0.07, y + 0.085, 0.06, C); p.boite(X_ - 0.045, X_ + 0.06, y + 0.03, y + 0.05, 0.085, C); p.boule(X_ - 0.035, y - 0.03, 0.007, 0.01, 0.062, (30, 28, 26), 0, 0)
        p.boite(x0, x1, 0.1, 0.42, 0.1, (34, 74, 58)); [p.boite(x0 + (x1 - x0) * q + 0.015, x0 + (x1 - x0) * (q + 1 / 3) - 0.015, 0.13, 0.39, 0.12, (42, 88, 70)) or p.boule(x0 + (x1 - x0) * (q + 1 / 6), 0.3, 0.02, 0.013, 0.14, (220, 178, 96), 0, 0.2) for q in (0, 1 / 3, 2 / 3)]; X_ = (x0 + x1) / 2; C = ((206, 160, 80), (120, 124, 130), (190, 110, 66))[t]
        p.boule(X_ - 0.24, 2.6, 0.085, 0.085, 0.05, C, 0, 0.03, 1.3); p.boule(X_ - 0.24, 2.6, 0.05, 0.05, 0.0, (206, 196, 170), 0, 0); p.boite(X_ - 0.16, X_ + 0.3, 2.585, 2.615, 0.05, C); [p.boite(X_ + q, X_ + q + 0.035, 2.5, 2.59, 0.05, C) for q in (0.18, 0.25)]; halos.append((X_, 2.25, 0.5))
    p.boite(a, a + PART, 0, 0.09, 0.05, (30, 40, 36)); p.boite(a, a + PART, 0.43, 0.46, 0.14, (150, 104, 60)); p.boite(a, a + PART, 2.8, HAUTEUR, 0.1, (150, 104, 60))
    # 3. les tiroirs : meuble de chêne à cent soixante tiroirs, bocaux et rouleaux de chaîne au-dessus
    a = 2 * PART; p.boite(a, a + PART, 0, HAUTEUR, 0.0, (222, 208, 180)); p.boite(a, a + PART, 0.0, 2.02, 0.06, (128, 84, 48))
    for t in range(3):
        for j in range(12):
            n = 4 if j < 3 else 7; y0 = 0.1 + (0.2 * j if j < 3 else 0.6 + 0.153 * (j - 3)); h = 0.185 if j < 3 else 0.138
            for i in range(n):
                q0, q1 = a + w * t + 0.035 + (w - 0.07) * i / n + 0.006, a + w * t + 0.035 + (w - 0.07) * (i + 1) / n - 0.006; c = teinte(R, (178, 124, 72), 0.1); p.boite(q0, q1, y0, y0 + h, 0.085, c); X_ = (q0 + q1) / 2; p.boite(X_ - 0.028, X_ + 0.028, y0 + h * 0.52, y0 + h * 0.86, 0.09, (240, 230, 204)); p.boite(X_ - 0.018, X_ + 0.018, y0 + h * 0.66, y0 + h * 0.72, 0.092, (120, 90, 60)); p.boule(X_, y0 + h * 0.3, 0.02, 0.014, 0.11, (222, 178, 92), 0, 0.2)
        [p.boite(a + w * (t + q) - 0.03 * (q == 0), a + w * (t + q) + 0.03 * (q == 0), 0, 2.02, 0.12, (150, 100, 58)) for q in (0, 1)]
    p.boite(a, a + PART, 2.02, 2.07, 0.17, (166, 114, 66)); x = a + 0.12; k = 0
    while x < a + PART - 0.1:
        c = (T[(k * 2) % 6], (196, 158, 100), (150, 156, 162))[k % 3]
        if k % 4 == 3: p.boule(x + 0.05, 2.23, 0.14, 0.15, 0.1, (208, 172, 118), 0, 0.03, 0.9); p.boule(x + 0.05, 2.23, 0.055, 0.06, 0.02, (120, 90, 60), 0, 0); x += 0.32
        else: p.tour(x, 2.07, [(0, 0.075), (0.2, 0.075), (0.24, 0.05), (0.27, 0.055)], 0.08, c, 0.8); p.boite(x - 0.05, x + 0.05, 2.12, 2.21, 0.16, (242, 234, 212)); p.boite(x - 0.06, x + 0.06, 2.33, 2.36, 0.15, NOIR_); x += 0.19
        k += 1
    p.boite(a, a + PART, 2.56, 2.6, 0.14, (166, 114, 66)); [p.boite(a + 0.03 + PART * i / 9, a + PART * (i + 1) / 9 - 0.02, 2.6, 2.6 + 0.16 + 0.05 * (i % 3), 0.12, teinte(R, (190, 152, 106), 0.12)) for i in range(9)]; p.boite(a, a + PART, 0, 0.08, 0.05, (70, 46, 30)); halos += [(a + w * (t + 0.5), 2.0, 0.35) for t in range(3)]
    def lampe(X, Y):
        v = 0.9 + 0.26 * np.exp(-((Y - 2.4) / 0.7) ** 2)
        for c, y, f in halos: v = v + f * 0.55 * np.exp(-((X - c) / 0.45) ** 2 - ((Y - y) / 0.35) ** 2)
        return v
    A.fond(p.finir(lampe) * np.array((1.04, 1.0, 0.94)))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 576, 512, 640)))
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A
    for nom, C in (('acier', ((182, 188, 194), (242, 244, 246), (116, 122, 130), (210, 214, 218), (146, 152, 160))), ('laiton', ((204, 172, 112), (244, 222, 168), (148, 118, 72), (218, 186, 124), (170, 138, 86)))): CA._colonnes(P, nom, [(x, x + w, C[i]) for k in range(9) for i, (x, w) in enumerate(((56 * k, 16), (56 * k + 16, 8), (56 * k + 24, 12), (56 * k + 36, 14), (56 * k + 50, 6)))])
    _mur(A); A.tuile('tableau', tableau(), 0.4); A.tuile('cadran', cadran(), 0.3); A.tuile('scie', scie(), 0.3)


# ---------------------------------------------------------------- les pièces : `s` à droite, `d` vers la rue, `z` depuis leur support
VIF = ('c-rouge', 'c-orange', 'c-jaune', 'c-bleu', 'c-vert')
def prisme(A, pts, y0, y1, m, flanc=None):
    """Un contour convexe (s, z), épais de `y0` à `y1` (vers la rue)."""
    c = np.mean(pts, 0); n = len(pts); O = lambda i: (0, 1, 0)
    for i in range(1, n - 1, 2): q = [pts[0], pts[i], pts[i + 1]] + ([pts[i + 2]] if i + 2 < n else []); [A.face([(x, y, z) for x, z in q], m, (0, g, 0), u=[0, 0.01, 0.02] if len(q) == 3 else None) for y, g in ((y1, 1), (y0, -1))]
    for (a, b), (e, f) in zip(pts, list(pts[1:]) + [pts[0]]): N = (f - b, 0, -(e - a)); g = 1 if N[0] * ((a + e) / 2 - c[0]) + N[2] * ((b + f) / 2 - c[1]) > 0 else -1; A.face([(a, y0, b), (e, y0, f), (e, y1, f), (a, y1, b)], flanc or m, tuple(g * v for v in N))
def anneau(A, x, z, R0, R1, y0, y1, m, n=16, a0=0.0, a1=2 * math.pi):
    """Un anneau plat vu de face (secteur `a0` à `a1`)."""
    P = lambda i, r: (x + r * math.cos(a0 + (a1 - a0) * i / n), z + r * math.sin(a0 + (a1 - a0) * i / n))
    for i in range(n):
        (a, b), (c, d), (e, f), (g, h) = P(i, R0), P(i, R1), P(i + 1, R1), P(i + 1, R0); u = math.cos(a0 + (a1 - a0) * (i + 0.5) / n); v = math.sin(a0 + (a1 - a0) * (i + 0.5) / n); [A.face([(a, y, b), (c, y, d), (e, y, f), (g, y, h)], m, (0, q, 0)) for y, q in ((y1, 1), (y0, -1))]; A.face([(c, y0, d), (e, y0, f), (e, y1, f), (c, y1, d)], m, (u, 0, v)); A.face([(a, y0, b), (g, y0, h), (g, y1, h), (a, y1, b)], m, (-u, 0, -v))
def grande_clef(m, h=1.45):
    """La clef géante de l'enseigne, debout sur son socle : anneau ouvragé, tige ronde, panneton."""
    def f(A):
        A.bloc(-0.2, 0.2, -0.13, 0.13, 0, 0.05, 'chene', 'fagdh'); u = h / 1.45; A.tour(0, 0, 0.05, [(0.05 * u, 0), (0.034 * u, 0.03), (0.034 * u, 0.98 * u), (0.05 * u, 1.0 * u), (0.05 * u, 1.03 * u), (0.03 * u, 1.05 * u)], m, 12); z = 0.05 + 1.19 * u; anneau(A, 0, z, 0.09 * u, 0.15 * u, -0.022, 0.022, m, 18); [anneau(A, q * 0.11 * u, z + 0.17 * u * (q == 0), 0.018 * u, 0.045 * u, -0.018, 0.018, m, 8) for q in (0,)]
        [A.bloc(0.03 * u, x * u, -0.016, 0.016, 0.05 + z0 * u, 0.05 + z1 * u, m, 'fagdhb') for x, z0, z1 in ((0.17, 0.08, 0.15), (0.12, 0.15, 0.2), (0.17, 0.2, 0.27))]
    return f
def cadenas(A):
    """Le cadenas géant de laiton, anse d'acier."""
    A.bloc(-0.17, 0.17, -0.06, 0.06, 0, 0.3, 'laiton', 'fagdh'); A.bloc(-0.15, 0.15, 0.06, 0.066, 0.02, 0.28, 'laiton', 'fgdhb', k=1.12); A.tour(0, 0.0662, 0.165, [(0, -0.026), (0.026, 0), (0, 0.026)], 'c-noir', 10); A.pan(-0.009, 0.009, 0.085, 0.16, 0.0675, 'c-noir'); anneau(A, 0, 0.36, 0.075, 0.115, -0.02, 0.02, 'acier', 12, 0.0, math.pi); [A.bloc(x0, x1, -0.02, 0.02, 0.3, 0.36, 'acier', 'fagd') for x0, x1 in ((-0.115, -0.075), (0.075, 0.115))]
def coffre(A):
    """Le coffre-fort entrouvert, 0,55 × 0,7 m : porte à cadran et volant, deux lingots de papier dedans."""
    A.bloc(-0.28, 0.28, -0.25, 0.2, 0.03, 0.7, 'fonte', 'agdhb'); [A.bloc(x0, x1, 0.2, 0.215, z0, z1, 'fonte', 'fagdhb') for x0, x1, z0, z1 in ((-0.28, -0.24, 0.03, 0.7), (0.24, 0.28, 0.03, 0.7), (-0.24, 0.24, 0.03, 0.07), (-0.24, 0.24, 0.66, 0.7))]; [A.bloc(x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0, 0.03, 'c-noir', 'fagd') for x in (-0.22, 0.22) for y in (-0.18, 0.14)]
    A.bloc(-0.236, 0.236, 0.2, 0.235, 0.074, 0.656, 'c-sapin', 'fgdh'); A.pan(-0.2, 0.2, 0.11, 0.62, 0.2365, 'c-vert'); q = 0.075; A.face([(0.02 - q, 0.2385, 0.46 - q), (0.02 + q, 0.2385, 0.46 - q), (0.02 + q, 0.2385, 0.46 + q), (0.02 - q, 0.2385, 0.46 + q)], ('cadran', (0, 0, 1, 1)), (0, 1, 0)); c = (0.02, 0.25)
    anneaux(A, (c[0], 0.236, c[1]), (0, 1, 0), [(0.03, 0), (0.026, 0.035), (0, 0.04)], 'acier', 10); [tube(A, [(c[0], 0.262, c[1]), (c[0] + 0.095 * math.cos(a), 0.262, c[1] + 0.095 * math.sin(a))], 0.009, 'acier', 5) or A.tour(c[0] + 0.1 * math.cos(a), 0.262, c[1] + 0.1 * math.sin(a), [(0, -0.018), (0.018, 0), (0, 0.018)], 'laiton', 6) for a in (0.5, 0.5 + 2.094, 0.5 + 4.188)]; [A.bloc(-0.25, -0.232, 0.215, 0.245, z, z + 0.09, 'acier', 'fgdh') for z in (0.15, 0.5)]
def presentoir(A):
    """Le grand panneau de clefs sur pied, 0,75 × 1,45 m, un rang de vraies clefs en relief au milieu."""
    [A.bloc(x - 0.02, x + 0.02, -0.17, 0.17, 0, 0.03, 'fonte', 'fagdh') for x in (-0.33, 0.33)]; [A.bloc(x - 0.015, x + 0.015, -0.015, 0.015, 0.03, 0.75, 'fonte', 'fagd') for x in (-0.33, 0.33)]; A.bloc(-0.39, 0.39, -0.025, 0.0, 0.72, 1.46, 'chene', 'fagdhb'); A.face([(-0.36, 0.002, 0.75), (0.36, 0.002, 0.75), (0.36, 0.002, 1.43), (-0.36, 0.002, 1.43)], ('tableau', (0, 0, 1, 1)), (0, 1, 0))
    for i in range(7): clef(A, -0.3 + 0.1 * i, 0.02, 0.68, 0.15 + 0.03 * (i % 3), ('laiton', 'acier')[i % 2])
    A.bloc(-0.36, 0.36, 0.0, 0.03, 0.68, 0.7, 'chene', 'fgdhb')
def clef(A, x, y, z, h, m):
    """Une clef pendue, son anneau en haut (`z`)."""
    r = h * 0.16; anneau(A, x, z - r, r * 0.5, r, y - 0.004, y + 0.004, m, 8); A.bloc(x - r * 0.24, x + r * 0.24, y - 0.004, y + 0.004, z - h, z - 1.9 * r, m, 'fagd'); [A.bloc(x + r * 0.24, x + r * 0.95, y - 0.003, y + 0.003, z - h * q, z - h * (q - 0.07), m, 'fdhb') for q in (0.99, 0.85)]
def serrures(A):
    """Quatre blocs-portes d'exposition en gradins : poignée, plaque, cylindre, chacun d'un métal."""
    for i, (x, m, n, b) in enumerate(((-0.42, 'laiton', 'chene', 1), (-0.14, 'acier', 'c-nuit', 0), (0.14, 'c-noir', 'blond', 1), (0.42, 'laiton', 'c-sapin', 0))):
        A.bloc(x - 0.12, x + 0.12, -0.05, 0.0, 0, 0.4 + 0.05 * b, n, 'fagdh'); A.bloc(x - 0.07, x - 0.025, 0.0, 0.01, 0.09, 0.33, m, 'fgdhb'); anneaux(A, (x - 0.047, 0.008, 0.25), (0, 1, 0), [(0.015, 0), (0.012, 0.04)], m, 7, dur=0.3); tube(A, [(x - 0.052, 0.048, 0.25), (x + 0.03, 0.05, 0.25), (x + 0.075, 0.04, 0.245)], 0.011, m, 6); A.tour(x - 0.047, 0.0105, 0.15, [(0, -0.013), (0.011, 0), (0, 0.013)], 'c-noir', 6)
        if b: A.tour(x + 0.055, 0.002, 0.36, [(0, -0.022), (0.02, 0), (0, 0.022)], m, 8)
def machine(A):
    """La machine à tailler les clefs : bâti rouge, deux étaux, meule, une clef prise."""
    A.bloc(-0.27, 0.27, -0.17, 0.17, 0, 0.09, 'rouge', 'fagdh'); A.bloc(-0.25, 0.02, -0.15, -0.01, 0.09, 0.27, 'rouge', 'fagdh'); A.bloc(-0.22, -0.02, -0.01, -0.006, 0.13, 0.23, 'c-noir', 'f'); anneaux(A, (0.02, -0.07, 0.2), (1, 0, 0), [(0.03, 0), (0.03, 0.06), (0.078, 0.062), (0.078, 0.08), (0.02, 0.083), (0.02, 0.12), (0, 0.121)], 'acier', 14)
    [A.bloc(x - 0.04, x + 0.04, 0.03, 0.11, 0.09, 0.145, 'acier', 'fagdh') for x in (-0.13, 0.09)]; [A.tour(x, 0.07, 0.145, [(0.014, 0), (0.014, 0.03), (0.03, 0.032), (0.03, 0.045), (0, 0.047)], 'c-noir', 8) for x in (-0.13, 0.09)]; A.bloc(-0.09, 0.05, 0.075, 0.08, 0.12, 0.134, 'laiton', 'fagdhb'); tube(A, [(0.24, 0.05, 0.08), (0.24, 0.12, 0.2)], 0.009, 'acier', 5); A.tour(0.24, 0.125, 0.2, [(0, 0), (0.022, 0.02), (0, 0.045)], 'c-noir', 8); [A.tour(x, 0.171, 0.045, [(0, -0.013), (0.013, 0), (0, 0.013)], m, 7) for x, m in ((-0.2, 'c-vert'), (-0.15, 'c-jaune'))]
def etabli(A):
    """L'établi de hêtre, 1,25 × 0,5 m : gros pieds, tablette, étau de fonte au bout ; dessus à 0,82 m."""
    A.bloc(-0.625, 0.625, -0.25, 0.25, 0.75, 0.82, 'blond', 'fagdhb'); [A.bloc(x - 0.04, x + 0.04, y - 0.04, y + 0.04, 0, 0.75, 'chene', 'fagd') for x in (-0.54, 0.54) for y in (-0.19, 0.19)]; A.bloc(-0.5, 0.5, -0.19, 0.19, 0.2, 0.23, 'chene', 'fagdh'); A.bloc(-0.5, 0.5, 0.17, 0.21, 0.63, 0.75, 'chene', 'fagdb'); A.bloc(-0.2, 0.2, 0.21, 0.225, 0.645, 0.735, 'blond', 'fgdhb'); A.bloc(-0.04, 0.04, 0.225, 0.24, 0.68, 0.7, 'c-noir', 'fgdhb')
    boite_outils(A, -0.22, 0.0, 0.23, 'c-bleu'); [pot(A, x, y, 0.23, m) for x, y, m in ((0.12, 0.02, 'c-corail'), (0.32, 0.0, 'c-turquoise'))]
def etau(A):
    """L'étau de fonte bleue, mors ouverts sur une clef."""
    A.tour(0, 0, 0, [(0.09, 0), (0.085, 0.02), (0.05, 0.03), (0.045, 0.06)], 'fonte', 12); A.bloc(-0.11, 0.02, -0.045, 0.045, 0.06, 0.13, 'c-bleu', 'fagdhb'); A.bloc(-0.04, 0.02, -0.075, 0.075, 0.13, 0.19, 'c-bleu', 'fagdhb'); A.bloc(0.05, 0.1, -0.075, 0.075, 0.08, 0.19, 'c-bleu', 'fagdhb'); [A.bloc(x0, x1, -0.076, 0.076, 0.165, 0.191, 'acier', 'fagdh') for x0, x1 in ((0.018, 0.03), (0.04, 0.052))]; anneaux(A, (0.1, 0, 0.11), (1, 0, 0), [(0.016, 0), (0.016, 0.06), (0.024, 0.062), (0.024, 0.09), (0, 0.092)], 'acier', 8); tube(A, [(0.176, -0.02, 0.2), (0.176, 0.02, 0.02)], 0.007, 'acier', 5); A.bloc(0.03, 0.04, -0.01, 0.014, 0.12, 0.3, 'laiton', 'fagdh')
def boite_outils(A, s=0.0, d=0.0, z=0.0, m='c-rouge'):
    """La boîte à outils de tôle, poignée et deux fermoirs."""
    A.bloc(s - 0.21, s + 0.21, d - 0.1, d + 0.1, z, z + 0.13, m, 'fagd'); [A.face([(s - 0.21, d + g * 0.1, z + 0.13), (s + 0.21, d + g * 0.1, z + 0.13), (s + 0.21, d + g * 0.03, z + 0.2), (s - 0.21, d + g * 0.03, z + 0.2)], m, (0, g, 1)) for g in (1, -1)]; A.plat(s - 0.21, s + 0.21, d - 0.03, d + 0.03, z + 0.2, m); [A.face([(s + g * 0.21, d - 0.1, z + 0.13), (s + g * 0.21, d + 0.1, z + 0.13), (s + g * 0.21, d + 0.03, z + 0.2), (s + g * 0.21, d - 0.03, z + 0.2)], m, (g, 0, 0)) for g in (1, -1)]; A.pan(s - 0.21, s + 0.21, z + 0.124, z + 0.13, d + 0.101, 'c-noir'); [A.bloc(s + x - 0.018, s + x + 0.018, d + 0.1, d + 0.108, z + 0.1, z + 0.15, 'acier', 'fgdh') for x in (-0.12, 0.12)]; tube(A, [(s - 0.09, d, z + 0.2), (s - 0.08, d, z + 0.24), (s + 0.08, d, z + 0.24), (s + 0.09, d, z + 0.2)], 0.009, 'c-noir', 5)
def pot(A, s, d, z, m, r=0.075, h=0.16):
    """Un pot de peinture, sa bande de couleur et son anse."""
    A.tour(s, d, z, [(r, 0), (r, h)], 'acier', 12); A.tour(s, d, z + h * 0.18, [(r + 0.0015, 0), (r + 0.0015, h * 0.6)], m, 12); A.tour(s, d, z + h, [(r, 0), (r * 0.86, 0.001), (r * 0.84, -0.006), (0, -0.005)], m, 12); tube(A, [(s - (r + 0.004) * math.cos(t), d + (r + 0.004) * math.sin(t), z + h * (0.9 - 0.42 * math.sin(t))) for t in (0.1, 0.6, 1.1, 1.57, 2.04, 2.54, 3.04)], 0.0028, 'c-fer', 3)
def pots(A):
    """La pyramide de pots de peinture, six teintes, un pinceau posé."""
    for i, (x, z, m) in enumerate(((-0.17, 0, 'c-corail'), (0.0, 0, 'c-turquoise'), (0.17, 0, 'c-jaune'), (-0.085, 0.163, 'c-lilas'), (0.085, 0.163, 'c-tilleul'), (0.0, 0.326, 'c-ciel'))): pot(A, x, 0, z, m)
    A.bloc(-0.02, 0.02, -0.02, 0.05, 0.482, 0.496, 'acier', 'fagdh'); A.bloc(-0.018, 0.018, 0.05, 0.1, 0.484, 0.494, 'c-creme', 'fgdhb'); A.bloc(-0.01, 0.01, -0.13, -0.02, 0.484, 0.496, 'chene', 'agdh')
def caisse_outils(A): boite_outils(A)
def perceuse(A):
    """La perceuse debout sur sa batterie, et son coffret de mèches ouvert."""
    x = -0.13; A.bloc(x - 0.045, x + 0.06, -0.045, 0.045, 0, 0.06, 'c-noir', 'fagdh'); A.bloc(x - 0.022, x + 0.03, -0.025, 0.025, 0.06, 0.19, 'c-orange', 'fagd'); A.bloc(x - 0.03, x - 0.022, -0.012, 0.012, 0.14, 0.18, 'c-noir', 'fagdb'); anneaux(A, (x + 0.09, 0, 0.23), (-1, 0, 0), [(0, 0), (0.042, 0.0), (0.048, 0.03), (0.048, 0.13), (0.036, 0.17), (0.026, 0.175), (0.02, 0.23), (0.006, 0.232), (0.005, 0.3), (0, 0.31)], 'c-orange', 12); anneaux(A, (x - 0.082, 0, 0.23), (-1, 0, 0), [(0.03, 0), (0.028, 0.03), (0.021, 0.062)], 'c-noir', 10); anneaux(A, (x - 0.14, 0, 0.23), (-1, 0, 0), [(0.0065, 0), (0.006, 0.075), (0, 0.085)], 'acier', 6)
    A.bloc(0.06, 0.32, -0.08, 0.08, 0, 0.03, 'c-fer', 'fagdh'); A.face([(0.06, -0.08, 0.03), (0.32, -0.08, 0.03), (0.32, -0.12, 0.17), (0.06, -0.12, 0.17)], 'c-orange', (0, 1, 0.3)); A.face([(0.06, -0.085, 0.03), (0.32, -0.085, 0.03), (0.32, -0.125, 0.17), (0.06, -0.125, 0.17)], 'c-fer', (0, -1, -0.3)); [A.tour(0.085 + 0.03 * i, 0.0, 0.03, [(0.004 + 0.0007 * i, 0), (0.004 + 0.0007 * i, 0.05 + 0.009 * i), (0, 0.055 + 0.009 * i)], ('acier', 'laiton')[i % 2], 5) for i in range(8)]
def outils(A):
    """Le râtelier d'établi : marteau, trois tournevis, deux pinces, une clé, plantés dans leur bloc de bois."""
    A.bloc(-0.38, 0.38, -0.06, 0.06, 0, 0.09, 'blond', 'fagdh'); z = 0.088
    A.bloc(-0.335, -0.31, -0.014, 0.014, z, 0.33, 'chene', 'fagd'); A.bloc(-0.385, -0.265, -0.02, 0.02, 0.33, 0.375, 'fonte', 'fagdhb'); [A.tour(x, 0, z, [(0.0045, 0), (0.0045, 0.07)], 'acier', 5) or A.tour(x, 0, z + 0.07, [(0.01, 0), (0.019, 0.02), (0.017, 0.1), (0.01, 0.115), (0, 0.117)], m, 8) for x, m in ((-0.2, 'c-rouge'), (-0.13, 'c-jaune'), (-0.06, 'c-bleu'))]
    for x, m in ((0.04, 'c-orange'), (0.15, 'c-bleu')): A.bloc(x - 0.014, x + 0.014, -0.01, 0.01, z, z + 0.06, 'acier', 'fagd'); A.bloc(x - 0.02, x + 0.02, -0.012, 0.012, z + 0.06, z + 0.09, 'fonte', 'fagdh'); [prisme(A, [(x + g * 0.004, z + 0.09), (x + g * 0.02, z + 0.09), (x + g * 0.042, z + 0.21), (x + g * 0.026, z + 0.21)], -0.009, 0.009, m) for g in (-1, 1)]
    A.bloc(0.245, 0.27, -0.005, 0.005, z, z + 0.2, 'acier', 'fagd'); anneau(A, 0.2575, z + 0.22, 0.013, 0.03, -0.007, 0.007, 'acier', 10); A.bloc(0.325, 0.345, -0.004, 0.004, z, z + 0.16, 'acier', 'fagd'); anneau(A, 0.335, z + 0.182, 0.014, 0.03, -0.007, 0.007, 'acier', 8, -math.pi * 0.25, math.pi * 1.25)
def scies(A):
    """Deux égoïnes debout dans leur bloc, une scie à métaux."""
    A.bloc(-0.32, 0.32, -0.07, 0.07, 0, 0.05, 'chene', 'fagdh')
    for x, y, m in ((-0.2, 0.03, 'chene'), (0.02, -0.03, 'c-rouge')):
        A.face([(x - 0.03, y + 0.002, 0.048), (x + 0.045, y + 0.002, 0.048), (x + 0.075, y + 0.002, 0.5), (x - 0.075, y + 0.002, 0.5)], ('scie', (0, 0, 1, 1)), (0, 1, 0)); A.face([(x - 0.03, y - 0.002, 0.048), (x + 0.045, y - 0.002, 0.048), (x + 0.075, y - 0.002, 0.5), (x - 0.075, y - 0.002, 0.5)], 'acier', (0, -1, 0)); n = 11
        for i in range(n): t0, t1 = i / n, (i + 1) / n; X = lambda t: x - 0.03 - 0.045 * t; Z = lambda t: 0.048 + 0.452 * t; A.face([(X(t0), y + 0.002, Z(t0)), (X(t1), y + 0.002, Z(t1)), (X(t1) - 0.016, y + 0.002, Z(t1))], 'acier', (0, 1, 0), u=[0, 0.01, 0.02])
        [A.bloc(x + a, x + b, y - 0.013, y + 0.013, z0, z1, m, 'fagdhb') for a, b, z0, z1 in ((-0.085, 0.085, 0.49, 0.53), (-0.085, -0.045, 0.53, 0.61), (0.035, 0.085, 0.53, 0.59), (-0.07, 0.07, 0.6, 0.64))]; prisme(A, [(x + 0.035, 0.59), (x + 0.085, 0.59), (x + 0.07, 0.61), (x + 0.035, 0.61)], y - 0.013, y + 0.013, m)
    A.bloc(0.17, 0.182, -0.006, 0.006, 0.05, 0.4, 'acier', 'fagd'); A.bloc(0.26, 0.275, -0.008, 0.008, 0.05, 0.4, 'c-bleu', 'fagd'); A.bloc(0.17, 0.275, -0.008, 0.008, 0.38, 0.4, 'c-bleu', 'fagdhb'); A.bloc(0.2, 0.235, -0.014, 0.014, 0.4, 0.51, 'c-noir', 'fagdhb')
def servante(A):
    """La servante d'atelier rouge à roulettes, 0,65 × 0,42 m, cinq tiroirs ; dessus à 0,86 m."""
    A.bloc(-0.32, 0.32, -0.2, 0.19, 0.1, 0.82, 'rouge', 'fagdh'); [A.bloc(x0, x1, y0, y1, 0.82, 0.86, 'rouge', 'fagdh') for x0, x1, y0, y1 in ((-0.32, 0.32, 0.175, 0.19), (-0.32, 0.32, -0.2, -0.185), (-0.32, -0.305, -0.185, 0.175), (0.305, 0.32, -0.185, 0.175))]; A.plat(-0.305, 0.305, -0.185, 0.175, 0.825, 'c-noir'); z = 0.12
    for h in (0.2, 0.15, 0.12, 0.09, 0.09): A.bloc(-0.295, 0.295, 0.19, 0.203, z, z + h - 0.012, 'rouge', 'fgdhb', k=1.08); A.bloc(-0.25, 0.25, 0.203, 0.215, z + h - 0.035, z + h - 0.02, 'acier', 'fgdhb'); z += h
    [anneaux(A, (x - 0.015, y, 0.045), (1, 0, 0), [(0, 0), (0.045, 0), (0.045, 0.03), (0, 0.03)], 'c-caout', 10) or A.bloc(x - 0.022, x + 0.022, y - 0.02, y + 0.02, 0.06, 0.1, 'acier', 'fagd') for x in (-0.25, 0.25) for y in (-0.14, 0.13)]; tube(A, [(0.32, -0.12, 0.76), (0.37, -0.1, 0.78), (0.37, 0.09, 0.78), (0.32, 0.11, 0.76)], 0.011, 'acier', 5)
    boite = [(-0.18, 0.0, 'c-bleu'), (-0.08, 0.04, 'c-jaune'), (0.03, 0.0, 'c-vert')]; [A.bloc(x - 0.035, x + 0.035, y - 0.06, y + 0.06, 0.825, 0.9, m, 'fagdh') for x, y, m in boite]; A.tour(0.18, 0.02, 0.825, [(0.07, 0), (0.075, 0.03), (0.04, 0.035), (0.036, 0.0)], 'c-orange', 12)
def gondole(A):
    """Le rayon bas, 1,2 × 0,44 m : bacs à bec pleins de vis sur trois rangs inclinés ; dessus à 0,74 m."""
    A.bloc(-0.6, 0.6, -0.22, 0.2, 0.7, 0.74, 'chene', 'fagdhb'); [A.bloc(x0, x1, -0.2, 0.19, 0, 0.7, 'fonte', 'fagd') for x0, x1 in ((-0.59, -0.565), (0.565, 0.59))]; A.pan(-0.565, 0.565, 0, 0.7, -0.19, 'fonte'); A.pan(-0.59, 0.59, 0, 0.7, -0.2, 'fonte', dos=True); R = random.Random(8)
    for j in range(3):
        z = 0.05 + 0.215 * j; A.bloc(-0.565, 0.565, -0.19, 0.13, z - 0.015, z, 'fonte', 'fh')
        for i in range(6): x0 = -0.557 + 0.187 * i; x1 = x0 + 0.178; m = VIF[(i // 2 + j) % 5]; A.pan(x0, x1, z, z + 0.075, 0.17, m); [A.face([(x, -0.1, z), (x, 0.17, z), (x, 0.17, z + 0.075), (x, -0.1, z + 0.14)], m, (g, 0, 0)) for x, g in ((x0, -1), (x1, 1))]; A.face([(x0, 0.165, z + 0.055), (x1, 0.165, z + 0.055), (x1, -0.1, z + 0.12), (x0, -0.1, z + 0.12)], ('acier', 'laiton', 'c-fer')[(i + j) % 3], (0, 0.25, 1)); A.pan(x0 + 0.05, x1 - 0.05, z + 0.02, z + 0.052, 0.1712, 'c-blanc')
def bobines(A):
    """Le dévidoir : corde, chaîne et câble sur trois axes, 0,7 × 1,3 m."""
    [A.bloc(x - 0.02, x + 0.02, -0.2, 0.2, 0, 0.03, 'fonte', 'fagdh') for x in (-0.33, 0.33)]; [A.bloc(x - 0.015, x + 0.015, -0.015, 0.015, 0.03, 1.3, 'fonte', 'fagdh') for x in (-0.33, 0.33)]
    for z, r, l in ((0.32, 0.17, ((-0.15, 'c-orange'), (0.15, 'c-bleu'))), (0.72, 0.15, ((-0.15, 'corde'), (0.15, 'acier'))), (1.08, 0.13, ((-0.15, 'c-jaune'), (0.15, 'corde')))):
        tube(A, [(-0.33, 0, z), (0.33, 0, z)], 0.012, 'acier', 5)
        for x, m in l: anneaux(A, (x - 0.125, 0, z), (1, 0, 0), [(0.0, 0), (r, 0), (r, 0.012), (r * 0.76, 0.014)], 'blond', 12); anneaux(A, (x + 0.111, 0, z), (1, 0, 0), [(r * 0.76, 0), (r, 0.002), (r, 0.014), (0, 0.014)], 'blond', 12); anneaux(A, (x - 0.111, 0, z), (1, 0, 0), [(r * 0.74, 0), (r * 0.8, 0.074), (r * 0.76, 0.148), (r * 0.79, 0.222)], m, 12); tube(A, [(x + 0.05, r * 0.77, z), (x + 0.055, r * 0.8, z - 0.14)], 0.009, m, 4)
def escabeau(A):
    """L'escabeau d'aluminium, quatre marches, 1,25 m."""
    for x in (-0.2, 0.2): A.face([(x - 0.014, 0.3, 0.004), (x + 0.014, 0.3, 0.004), (x + 0.014, 0.0, 1.25), (x - 0.014, 0.0, 1.25)], 'acier', (0, 1, 0.2)); [A.face([(x + g * 0.014, 0.3, 0.004), (x + g * 0.014, 0.25, 0.004), (x + g * 0.014, -0.05, 1.25), (x + g * 0.014, 0.0, 1.25)], 'acier', (g, 0, 0)) for g in (-1, 1)]; tube(A, [(x, -0.3, 0.012), (x, -0.05, 1.16)], 0.011, 'acier', 4); A.bloc(x - 0.02, x + 0.02, 0.24, 0.31, 0, 0.04, 'c-noir', 'fagdh')
    [A.bloc(-0.19, 0.19, 0.3 - 0.24 * z - 0.09, 0.3 - 0.24 * z + 0.01, z - 0.025, z, 'c-noir', 'fagdhb') for z in (0.25, 0.5, 0.75, 1.0)]; A.bloc(-0.21, 0.21, -0.1, 0.06, 1.22, 1.25, 'rouge', 'fagdhb')
def balais(A):
    """Le seau de zinc : balai de paille, pelle, râteau, têtes en l'air."""
    A.tour(0, 0, 0, [(0.12, 0), (0.16, 0.3), (0.165, 0.31), (0.155, 0.3), (0.13, 0.1)], 'acier', 14); A.tour(0, 0, 0.1, [(0.13, 0), (0, 0.001)], 'c-noir', 10)
    for (x, y), (u, v), h in (((-0.05, 0.0), (-0.14, 0.0), 1.15), ((0.05, 0.03), (0.06, 0.02), 1.0), ((0.03, -0.05), (0.2, -0.03), 1.12)): tube(A, [(x, y, 0.1), (x + u, y + v, h)], 0.012, 'chene', 6)
    prisme(A, [(-0.215, 1.12), (-0.165, 1.12), (-0.07, 1.42), (-0.31, 1.42)], -0.025, 0.025, 'corde'); A.bloc(-0.23, -0.15, -0.028, 0.028, 1.15, 1.17, 'c-rouge', 'fagdhb'); prisme(A, [(0.09, 0.97), (0.13, 0.97), (0.185, 1.03), (0.185, 1.2), (0.11, 1.28), (0.035, 1.2), (0.035, 1.03)], 0.045, 0.055, 'acier'); A.bloc(0.12, 0.34, -0.09, -0.07, 1.1, 1.125, 'c-vert', 'fagdhb'); [A.bloc(0.125 + 0.034 * i, 0.133 + 0.034 * i, -0.085, -0.077, 1.125, 1.2, 'c-vert', 'fagdh') for i in range(7)]
def suspension(A):
    """L'abat-jour d'atelier en tôle émaillée ; à pendre à 2,1 m."""
    A.tour(0, 0, 0, [(0.2, 0), (0.19, 0.03), (0.075, 0.13), (0.05, 0.2), (0.02, 0.22)], 'c-sapin', 18); A.tour(0, 0, 0.0, [(0.0, 0.035), (0.185, 0.03), (0.2, 0.0)][::-1], 'c-blanc', 18, k=1.3); A.tour(0, 0, -0.03, [(0, 0), (0.035, 0.02), (0.045, 0.05), (0.0, 0.066)], 'lumiere', 10, k=2.6); tube(A, [(0, 0, 0.2), (0, 0, 0.85)], 0.006, 'c-noir', 4)
def caisse(A):
    """Sur le comptoir : la caisse à tiroir, un bocal de clefs à trier, un mètre."""
    A.bloc(0.08, 0.4, -0.14, 0.12, 0, 0.1, 'c-fer', 'fagdh'); A.bloc(0.12, 0.36, -0.06, -0.04, 0.12, 0.3, 'c-noir', 'fagdhb'); A.bloc(0.22, 0.26, -0.08, -0.05, 0.1, 0.16, 'c-fer', 'fagd'); A.tour(-0.13, 0.03, 0, [(0.07, 0), (0.075, 0.12)], 'c-perle', 12); A.tour(-0.13, 0.03, 0.12, [(0.075, 0), (0.05, 0.02), (0, 0.03)], 'laiton', 10); A.bloc(-0.37, -0.29, 0.02, 0.07, 0, 0.075, 'c-jaune', 'fagdh'); A.bloc(-0.29, -0.25, 0.035, 0.05, 0.005, 0.01, 'c-jaune', 'fgdh')


PIECES = {
    'clef-laiton': grande_clef('laiton'), 'clef-acier': grande_clef('acier', 1.1), 'cadenas': cadenas, 'coffre-fort': coffre, 'panneau-clefs': presentoir, 'serrures': serrures, 'machine': machine,
    'etabli': etabli, 'etau': etau, 'boite-outils': caisse_outils, 'pots': pots, 'perceuse': perceuse, 'outils': outils, 'scies': scies, 'servante': servante, 'rayon': gondole, 'bobines': bobines, 'escabeau': escabeau, 'balais': balais,
    'suspension': suspension, 'caisse': caisse, 'spots': CV.spots}
MURALES = ()
SIEGES = {}
PENDUS = {'suspension': 2.1}                                                           # la hauteur de ce qui pend au plafond
MODELE = [
    ('etabli', 0.74, -2.7, SOL), ('rayon', 0.72, -2.2, SOL), ('coffre-fort', 0.4, -1.7, SOL), ('servante', 0.44, -1.15, SOL), ('bobines', 0.47, -0.7, SOL), ('escabeau', 1.09, -1.65, SOL), ('panneau-clefs', 0.51, -0.3, SOL), ('balais', 1.18, -1.1, SOL),
    ('caisse', 1.24, -0.75, SOL), ('machine', 1.24, -0.4, SOL), ('spots', 0.72, -2.9, 2.94), ('suspension', 0.32, -2.55, 2.1), ('perceuse', 1.72, -2.25, SOL), ('serrures', 1.91, -2.05, SOL), ('pots', 1.62, -1.8, SOL), ('clef-laiton', 1.57, -1.5, SOL),
    ('clef-acier', 1.62, -2.8, SOL), ('outils', 1.8, -2.55, SOL), ('scies', 1.89, -1.25, SOL), ('boite-outils', 1.78, -0.45, SOL), ('etau', 1.68, -1.05, SOL), ('cadenas', 1.74, -0.25, SOL)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='outils', comptoirs=(), depart=0.0, prof=PROF, haut=HAUT):
    """La pièce dans l'un des trois `STYLES` ; `comptoirs` [(s0, s1)], dessus à `COMPTOIR`, la façade à 2 m de la vitre. Le mur peint en fait le tour, lu depuis `depart`."""
    with A.dedans():
        SC.coque(A, STYLES[style], MUR, depart, prof, haut); c = {'outils': ('fonte', 'blond', 'rouge', 'lames'), 'clefs': ('c-sapin', 'chene', 'laiton', 'cadres'), 'tiroirs': ('chene', 'blond', 'laiton', 'cadres')}[style]
        for a, b in comptoirs: SC.comptoir(A, a, b, COMPTOIR, *c)
def poser(A, liste): SC.poser(A, liste, PIECES)
SALLE = dict(style='outils')
def modele(): return SC.modele(sys.modules[__name__], 'chene')


DEMOS = {
    'etroite': dict(largeur=4.6, porte=(3.4, 4.4), salle=dict(style='clefs'), pieces=[('clef-laiton', 0.6, -0.5, SOL), ('rayon', 1.7, -0.5, SOL), ('cadenas', 1.5, -0.5, RAYON), ('panneau-clefs', 2.8, -0.5, SOL), ('suspension', 1.6, -1.5, 2.1)]),
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='outils', comptoirs=((5.5, 7.0),)), pieces=[('etabli', 0.95, -0.5, SOL), ('outils', 0.8, -0.5, ETABLI), ('servante', 2.3, -0.5, SOL), ('rayon', 3.6, -0.5, SOL), ('pots', 3.6, -0.5, RAYON), ('caisse', 6.2, -2.2, COMPTOIR), ('escabeau', 7.0, -0.5, SOL), ('bobines', 8.6, -2.5, SOL)]),
}
