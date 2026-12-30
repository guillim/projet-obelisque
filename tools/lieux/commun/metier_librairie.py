"""T1062 (docs/lieux/devantures-hd.md, « Les métiers du lot C ») : le dedans d'une librairie, d'une papeterie et d'un magasin de jeux, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Trois murs dans le même atlas (`STYLES`) : `livres` (boiserie verte, dos serrés jusqu'à la corniche), `papier` (casiers blonds, carnets, crayons et rouleaux par
teintes) et `jeux` (étagères bleu nuit, boîtes de toutes tailles, figures). Couvertures et boîtes sont dessinées ici, sans un mot : aucun titre, aucun auteur, aucun personnage connu."""
import math, random, sys

import numpy as np
from PIL import Image, ImageDraw

import metier_cafe as CA
import metier_cave as CV
import salle_commune as SC
from devanture_pres import Atelier, Palette, Peinture, lin
from etalages_pres import SOL, teinte
from metier_bijoux import anneaux, tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'librairie', 4.0, 3.0, 2.95, 0.54, (1.06, 1.0, 0.9)
LAMPES = [(0.9 + 1.7 * k, -0.45, 2.6, 0.9) for k in range(int(L / 1.7))] + [(1.6 + 2.2 * k, -1.5, 2.5, 1.2) for k in range(int(L / 2.2))] + [(0.8 + 1.8 * k, -2.35, 2.7, 0.9) for k in range(int(L / 1.8))]
PART = 2.76; MUR, HAUTEUR, FOND = 3 * PART, HAUT - SOL, -PROF + 0.004
COMPTOIR, TABLE, PLANS, SOCLE = SOL + 1.0, SOL + 0.72, SOL + 0.78, SOL + 0.6            # les dessus où l'on pose
STYLES = {n: dict(sol=s, mur=(PART * i + 0.02, PART * (i + 1) - 0.02)) for i, (n, s) in enumerate((('livres', ('chene', 'chevrons', 0.12)), ('papier', ('chene', 'lames', 0.14)), ('jeux', ('gris', 'dalles', 0.5))))}

MATIERES = {
    'chene': ((186, 138, 88), 'bois', 0.24, 0.6, 0.0, 4), 'noyer': ((98, 62, 42), 'bois', 0.24, 0.5, 0.0, 4), 'blond': ((222, 192, 144), 'bois', 0.18, 0.7, 0.0, 6), 'pages': ((236, 226, 200), 'toile', 0.16, 0.9, 0.0, 26),
    'laque': ((40, 74, 62), 'peint', 0.03, 0.55, 0.1, 3), 'laiton': ((198, 160, 92), 'brosse', 0.06, 0.5, 0.45, 5), 'gris': ((176, 178, 178), 'pierre', 0.1, 0.9, 0.0, 6), 'cuir': ((132, 62, 42), 'toile', 0.12, 0.7, 0.05, 12)}
COULEURS = {'lumiere': (255, 242, 216), 'c-noir': (34, 32, 34), 'c-blanc': (244, 240, 230), 'c-creme': (234, 220, 188), 'c-rouge': (186, 48, 42), 'c-bordeaux': (112, 32, 44), 'c-orange': (226, 128, 48), 'c-jaune': (236, 192, 66), 'c-vert': (66, 128, 84), 'c-sapin': (34, 70, 58), 'c-tilleul': (164, 182, 96), 'c-ciel': (124, 178, 204), 'c-bleu': (46, 96, 158), 'c-nuit': (32, 44, 82), 'c-violet': (112, 74, 136),
            'c-rose': (226, 138, 148), 'c-gris': (132, 134, 138), 'c-fer': (72, 74, 78), 'c-carton': (194, 156, 110), 'c-terre': (166, 96, 64), 'c-mine': (56, 54, 56), 'c-bois': (226, 192, 142), 'c-turquoise': (44, 152, 150), 'c-ivoire': (240, 230, 206), 'c-ebene': (58, 40, 34)}
DOS = ((122, 36, 40), (34, 62, 92), (222, 206, 170), (44, 86, 66), (196, 134, 56), (78, 46, 40), (164, 70, 48), (232, 226, 210), (90, 78, 116), (54, 54, 60), (178, 164, 120), (58, 118, 128))
VIVES = ((198, 52, 46), (240, 190, 60), (52, 120, 178), (78, 152, 92), (232, 132, 52), (130, 82, 152), (44, 156, 152), (228, 138, 152), (244, 238, 224), (40, 48, 84))


# ---------------------------------------------------------------- les images
def _lisser(im, l, h): return Atelier.image(im.resize((l, h), Image.LANCZOS))
def _motif(d, X, Y, w, h, k, c):
    """Une image de couverture sans un mot : lune, montagnes, voilier, feuille, soleil, maison, vagues, oiseau."""
    a, b, e, f = c; d.rectangle([X, Y, X + w, Y + h], a); P = lambda *l: [(X + w * x, Y + h * y) for x, y in l]; R = lambda x, y, r, col: d.ellipse([X + w * x - w * r, Y + h * y - w * r, X + w * x + w * r, Y + h * y + w * r], col)
    if k == 0: R(0.62, 0.34, 0.2, b); R(0.52, 0.3, 0.18, a); d.polygon(P((0, 1), (0, 0.72), (0.3, 0.6), (0.6, 0.74), (1, 0.58), (1, 1)), e); [R(x, y, 0.02, f) for x, y in ((0.2, 0.2), (0.34, 0.42), (0.86, 0.14), (0.16, 0.5))]
    elif k == 1: d.polygon(P((0, 1), (0.34, 0.36), (0.6, 0.76), (0.72, 0.56), (1, 1)), b); d.polygon(P((0.34, 0.36), (0.23, 0.57), (0.32, 0.53), (0.38, 0.6), (0.47, 0.56)), f); R(0.78, 0.24, 0.1, e)
    elif k == 2: d.rectangle([X, Y + h * 0.7, X + w, Y + h], b); d.polygon(P((0.5, 0.16), (0.5, 0.62), (0.16, 0.62)), f); d.polygon(P((0.54, 0.26), (0.54, 0.62), (0.82, 0.62)), e); d.polygon(P((0.14, 0.66), (0.86, 0.66), (0.7, 0.78), (0.28, 0.78)), (94, 54, 40))
    elif k == 3: d.line(P((0.5, 0.92), (0.5, 0.2)), b, int(w * 0.035)); [d.ellipse([X + w * (0.5 + (0.03 if g > 0 else -0.35)), Y + h * y, X + w * (0.5 + (0.35 if g > 0 else -0.03)), Y + h * (y + 0.12)], (b, e)[i % 2]) for i, y in enumerate((0.22, 0.38, 0.54, 0.7)) for g in (-1, 1)]
    elif k == 4: R(0.5, 0.42, 0.24, b); [d.line([(X + w * (0.5 + 0.3 * math.cos(t)), Y + h * 0.42 + w * 0.3 * math.sin(t)), (X + w * (0.5 + 0.42 * math.cos(t)), Y + h * 0.42 + w * 0.42 * math.sin(t))], e, int(w * 0.04)) for t in np.arange(12) * math.pi / 6]
    elif k == 5: d.rectangle([X + w * 0.26, Y + h * 0.46, X + w * 0.74, Y + h * 0.82], b); d.polygon(P((0.18, 0.48), (0.5, 0.2), (0.82, 0.48)), e); d.rectangle([X + w * 0.44, Y + h * 0.62, X + w * 0.56, Y + h * 0.82], f); d.rectangle([X, Y + h * 0.82, X + w, Y + h], e)
    elif k == 6:
        for j in range(5): [d.arc([X + w * (0.25 * i - 0.125 * (j % 2)), Y + h * (0.32 + 0.13 * j), X + w * (0.25 * i + 0.25 - 0.125 * (j % 2)), Y + h * (0.32 + 0.13 * j) + w * 0.25], 180, 360, (b, e)[j % 2], int(w * 0.045)) for i in range(5)]
    else: d.polygon(P((0.16, 0.5), (0.5, 0.34), (0.88, 0.2), (0.62, 0.56), (0.36, 0.64)), b); d.polygon(P((0.44, 0.46), (0.36, 0.14), (0.62, 0.36)), e); R(0.2, 0.47, 0.07, b); d.polygon(P((0.14, 0.45), (0.04, 0.5), (0.15, 0.51)), f)
def couvertures(l=192, h=136):
    """Huit couvertures, 4 × 2 : une image, un bandeau clair et son filet là où serait le titre."""
    m = 4; im = Image.new('RGB', (l * m, h * m)); d = ImageDraw.Draw(im); w, H = l * m / 4, h * m / 2; J = (((36, 52, 96), (244, 214, 120), (58, 84, 130), (240, 236, 220)), ((226, 158, 96), (120, 66, 66), (198, 60, 50), (248, 240, 226)), ((150, 200, 214), (40, 92, 132), (222, 90, 60), (250, 246, 236)), ((238, 228, 200), (60, 110, 76), (128, 156, 78), (90, 60, 40)), ((196, 58, 50), (246, 198, 80), (246, 226, 170), (60, 30, 30)), ((132, 160, 120), (240, 226, 196), (150, 60, 48), (60, 50, 60)), ((240, 236, 226), (44, 110, 142), (120, 176, 190), (40, 40, 60)), ((94, 66, 118), (240, 188, 70), (228, 128, 130), (250, 240, 220)))
    for k in range(8): X, Y = w * (k % 4), H * (k // 4); _motif(d, X, Y, w, H, k, J[k]); c = J[k][3]; q = 0.05 + 0.82 * (k % 3 == 1); d.rectangle([X + w * 0.14, Y + H * q, X + w * 0.86, Y + H * (q + 0.09)], c); d.rectangle([X + w * 0.24, Y + H * (q + 0.035), X + w * 0.76, Y + H * (q + 0.055)], J[k][0]); d.rectangle([X, Y, X + w * 0.05, Y + H], tuple(int(v * 0.72) for v in J[k][0]))
    return _lisser(im, l, h)
def boites(l=192, h=96):
    """Huit dessus de boîtes de jeu, 4 × 2 : damier, dés, château, cartes, fusée, labyrinthe, dragon, cases."""
    m = 4; im = Image.new('RGB', (l * m, h * m)); d = ImageDraw.Draw(im); w = l * m / 4; F = ((186, 52, 46), (44, 104, 168), (240, 192, 74), (66, 136, 92), (46, 48, 92), (232, 132, 60), (112, 72, 138), (52, 154, 152)); B, N = (250, 244, 230), (40, 36, 44)
    for k in range(8):
        X, Y = w * (k % 4), w * (k // 4); c = F[k]; d.rectangle([X, Y, X + w, Y + w], c); d.rectangle([X + w * 0.05, Y + w * 0.05, X + w * 0.95, Y + w * 0.95], None, B, 5); P = lambda *q: [(X + w * x, Y + w * y) for x, y in q]
        if k == 0: [d.rectangle([X + w * (0.2 + 0.1 * i), Y + w * (0.2 + 0.1 * j), X + w * (0.3 + 0.1 * i), Y + w * (0.3 + 0.1 * j)], (B, N)[(i + j) % 2]) for i in range(6) for j in range(6)]
        elif k == 1:
            for x, y, n in ((0.36, 0.38, 5), (0.62, 0.64, 3)): d.rounded_rectangle([X + w * (x - 0.17), Y + w * (y - 0.17), X + w * (x + 0.17), Y + w * (y + 0.17)], 14, B, N, 4); [d.ellipse([X + w * (x + a) - 9, Y + w * (y + b) - 9, X + w * (x + a) + 9, Y + w * (y + b) + 9], N) for a, b in ((0, 0), (0.09, 0.09), (-0.09, -0.09), (0.09, -0.09), (-0.09, 0.09))[:n]]
        elif k == 2: d.rectangle([X + w * 0.26, Y + w * 0.44, X + w * 0.74, Y + w * 0.82], (150, 70, 60)); [d.rectangle([X + w * x, Y + w * 0.32, X + w * (x + 0.15), Y + w * 0.82], (178, 88, 72)) for x in (0.18, 0.67)]; [d.polygon(P((x - 0.03, 0.33), (x + 0.075, 0.14), (x + 0.18, 0.33)), (44, 84, 140)) for x in (0.18, 0.67)]; d.pieslice([X + w * 0.4, Y + w * 0.56, X + w * 0.6, Y + w * 0.96], 180, 360, N)
        elif k == 3: [d.polygon([(X + w * (0.5 + 0.55 * math.sin(t + s) * r), Y + w * (0.92 - 0.72 * math.cos(t + s) * r)) for s, r in ((-0.15, 0.3), (-0.15, 1), (0.15, 1), (0.15, 0.3))], (B, (246, 208, 100), B, (240, 150, 130), B)[i], N) for i, t in enumerate((-0.6, -0.3, 0, 0.3, 0.6))]
        elif k == 4: d.polygon(P((0.5, 0.12), (0.64, 0.4), (0.64, 0.7), (0.36, 0.7), (0.36, 0.4)), B); d.polygon(P((0.36, 0.56), (0.22, 0.78), (0.78, 0.78), (0.64, 0.56)), (222, 76, 62)); d.ellipse([X + w * 0.43, Y + w * 0.36, X + w * 0.57, Y + w * 0.5], (96, 170, 210)); d.polygon(P((0.42, 0.8), (0.5, 0.94), (0.58, 0.8)), (246, 188, 70))
        elif k == 5: [d.arc([X + w * (0.5 - r), Y + w * (0.5 - r), X + w * (0.5 + r), Y + w * (0.5 + r)], 40 * i, 40 * i + 310, B, 12) for i, r in enumerate((0.1, 0.19, 0.28, 0.37))]
        elif k == 6: d.arc([X + w * 0.2, Y + w * 0.3, X + w * 0.75, Y + w * 0.85], 20, 270, (126, 200, 120), 34); d.ellipse([X + w * 0.44, Y + w * 0.18, X + w * 0.74, Y + w * 0.42], (126, 200, 120)); d.ellipse([X + w * 0.6, Y + w * 0.24, X + w * 0.66, Y + w * 0.3], N); [d.polygon(P((x, y), (x - 0.08, y - 0.09), (x + 0.03, y - 0.09)), (246, 200, 80)) for x, y in ((0.3, 0.4), (0.24, 0.55), (0.42, 0.33))]
        else: [d.rounded_rectangle([X + w * (0.16 + 0.17 * i), Y + w * (0.16 + 0.17 * j), X + w * (0.31 + 0.17 * i), Y + w * (0.31 + 0.17 * j)], 8, (B, (240, 192, 74), (222, 90, 70), (40, 80, 120))[(i * 3 + j * 2 + i * j) % 4]) for i in range(4) for j in range(4)]
    return _lisser(im, l, h)
def globe_(l=128, h=64):
    """Une mappemonde librement peinte : mers, terres ocre et vertes, méridiens."""
    m = 4; im = Image.new('RGB', (l * m, h * m), (92, 148, 172)); d = ImageDraw.Draw(im); T = (((60, 60), (130, 40), (170, 80), (130, 130), (90, 110)), ((130, 130), (170, 150), (150, 220), (120, 180)), ((250, 50), (330, 40), (400, 60), (440, 100), (370, 120), (300, 100), (260, 90)), ((250, 100), (310, 110), (320, 160), (280, 210), (250, 150)), ((400, 160), (450, 160), (450, 195), (410, 195)))
    [d.polygon(q, c) for q, c in zip(T, ((206, 176, 108), (150, 168, 96), (214, 188, 122), (222, 164, 92), (196, 150, 96)))]; [d.line([(x, 0), (x, h * m)], (130, 176, 190), 2) for x in range(0, l * m, 64)]; [d.line([(0, y), (l * m, y)], (130, 176, 190), 2) for y in range(32, h * m, 32)]; return _lisser(im, l, h)
def damier(l=64, h=64):
    m = 4; im = Image.new('RGB', (l * m, h * m), (92, 56, 38)); d = ImageDraw.Draw(im); w = (l * m - 24) / 8; [d.rectangle([12 + w * i, 12 + w * j, 12 + w * (i + 1), 12 + w * (j + 1)], ((236, 212, 168), (124, 74, 48))[(i + j) % 2]) for i in range(8) for j in range(8)]; return _lisser(im, l, h)
def faces(l=96, h=32):
    """Trois faces de dé : un, deux… cinq et trois points."""
    m = 6; im = Image.new('RGB', (l * m, h * m), (244, 238, 224)); d = ImageDraw.Draw(im); w = h * m; Q = ((0, 0), (0.24, 0.24), (-0.24, -0.24), (0.24, -0.24), (-0.24, 0.24))
    for k, n in enumerate((5, 3, 1)): [d.ellipse([w * (k + 0.5 + a - 0.09), w * (0.5 + b - 0.09), w * (k + 0.5 + a + 0.09), w * (0.5 + b + 0.09)], (176, 44, 40) if n == 1 else (44, 40, 44)) for a, b in Q[:n]]; d.rectangle([w * k, 0, w * (k + 1), w], None, (206, 198, 180), 5)
    return _lisser(im, l, h)


def _mur(A):
    """Trois murs de 2,76 m."""
    p = Peinture(MUR, HAUTEUR, (704, 256), (196, 182, 156)); R = random.Random(31); halos = []; w = PART / 3
    # 1. la librairie : boiserie verte, cinq rayons de dos, des livres de face au milieu, tiroirs en bas
    p.boite(0, PART, 0, HAUTEUR, 0.0, (28, 44, 38)); V = (46, 84, 70)
    for t in range(3):
        x0, x1 = w * t + 0.05, w * (t + 1) - 0.05
        for n, (y, h) in enumerate(((0.62, 0.36), (1.02, 0.34), (1.4, 0.34), (1.78, 0.34), (2.16, 0.32))):
            z, X, Y = p._zone(x0, x1, y, y + h); p.e[z] = -0.05; p.c[z] = lin((64, 60, 50)); x = x0 + 0.01; k = 0
            if (t + n) % 4 == 1:
                for i in range(4): X0 = x0 + 0.035 + (x1 - x0 - 0.05) * i / 4; X1 = X0 + 0.15; c = VIVES[(i * 3 + n + t) % 10]; p.boite(X0, X1, y, y + 0.23, 0.05, c); p.boite(X0 + 0.02, X1 - 0.02, y + 0.15, y + 0.19, 0.052, (240, 230, 206)); p.boule((X0 + X1) / 2, y + 0.08, 0.042, 0.042, 0.054, VIVES[(i + 5 + n) % 10], 0, 0.02)
            else:
                while x < x1 - 0.02:
                    e = R.uniform(0.016, 0.042); H = h * R.uniform(0.66, 0.9); c = teinte(R, DOS[R.randrange(12)] if R.random() < 0.75 else DOS[(n + t) % 12], 0.12); e = min(e, x1 - x)
                    if k % 13 == 12: x += 0.035
                    p.boite(x, x + e - 0.003, y, y + H, 0.03 + R.uniform(0, 0.02), c); q = R.uniform(0.62, 0.8); p.boite(x + 0.003, x + e - 0.006, y + H * q, y + H * (q + 0.07), 0.052, (226, 194, 116) if sum(c) < 420 else (110, 60, 50)); x += e; k += 1
            p.boite(x0 - 0.01, x1 + 0.01, y - 0.035, y, 0.08, V); halos.append(((x0 + x1) / 2, y + 0.3, 0.2))
        for q in range(2): X0 = x0 + (x1 - x0) * q / 2 + 0.012; X1 = X0 + (x1 - x0) / 2 - 0.024; p.boite(X0, X1, 0.12, 0.54, 0.1, V); p.boite(X0 + 0.05, X1 - 0.05, 0.17, 0.49, 0.085, (38, 70, 58)); p.boule((X0 + X1) / 2, 0.45, 0.014, 0.014, 0.12, (214, 176, 98), 0, 0.2)
    [p.boite(max(0, w * t - 0.05), min(PART, w * t + 0.05), 0, 2.52, 0.12, (54, 96, 80)) for t in range(4)]; p.boite(0, PART, 0, 0.1, 0.1, (30, 52, 44)); p.boite(0, PART, 2.5, 2.62, 0.16, (54, 96, 80)); p.boite(0, PART, 2.54, 2.555, 0.17, (214, 176, 98)); p.boite(0, PART, 2.62, HAUTEUR, 0.02, (226, 214, 186))
    # 2. la papeterie : casiers blonds ; carnets par teintes, crayons debout, feuilles à plat, rouleaux
    a = PART; p.boite(a, a + PART, 0, HAUTEUR, 0.0, (232, 222, 200)); G = [(206, 60, 52), (232, 128, 56), (242, 194, 76), (158, 180, 92), (70, 140, 96), (58, 156, 158), (62, 118, 174), (44, 58, 108), (124, 84, 146), (222, 134, 150), (240, 234, 220), (70, 70, 76)]
    for i in range(6):
        for j in range(5):
            x0, x1, y = a + PART * i / 6 + 0.022, a + PART * (i + 1) / 6 - 0.022, 0.56 + 0.4 * j; z, X, Y = p._zone(x0, x1, y, y + 0.355); p.e[z] = -0.1; p.c[z] = lin((206, 178, 132)); g = (i * 2 + j * 3) % 4; c = G[(i * 2 + j) % 12]; l = x1 - x0
            if g == 0: [p.boite(x0 + 0.02, x1 - 0.03 - 0.02 * (q % 2), y + 0.026 * q, y + 0.026 * q + 0.022, -0.03, teinte(R, G[(i * 2 + j + q // 3) % 12], 0.1)) for q in range(9 + (i + j) % 4)]
            elif g == 1: [p.boite(x0 + 0.015 + 0.035 * q, x0 + 0.045 + 0.035 * q, y, y + 0.24 + 0.012 * (q % 3), -0.03, teinte(R, G[(i * 2 + j + q // 4) % 12], 0.08)) for q in range(int((l - 0.03) / 0.035))]
            elif g == 2:
                for q in range(3): X0 = x0 + 0.03 + (l - 0.05) * q / 3; p.boite(X0, X0 + 0.095, y, y + 0.12, -0.02, G[(i + j + q * 4) % 12]); [p.boite(X0 + 0.008 + 0.014 * k, X0 + 0.018 + 0.014 * k, y + 0.12, y + 0.2 + 0.03 * ((k * 5 + q) % 3), -0.035, G[(k * 3 + q + i) % 12]) for k in range(6)]
            else: [p.boule(x0 + 0.05 + 0.075 * q + 0.037 * (r % 2), y + 0.04 + 0.066 * r, 0.036, 0.036, -0.02, teinte(R, G[(q + r * 2 + i) % 12], 0.08), 0, 0.03) for r in range(4) for q in range(int((l - 0.05 - 0.037 * (r % 2)) / 0.075))]; [p.boule(x0 + 0.05 + 0.075 * q + 0.037 * (r % 2), y + 0.04 + 0.066 * r, 0.012, 0.012, 0.0, (70, 56, 44), 0, 0.0) for r in range(4) for q in range(int((l - 0.05 - 0.037 * (r % 2)) / 0.075))]
        [p.boite(a + PART * i / 6 + 0.02, a + PART * (i + 1) / 6 - 0.02, y, y + 0.115, 0.05, (222, 192, 144)) or p.boite(a + PART * (i + 0.5) / 6 - 0.05, a + PART * (i + 0.5) / 6 + 0.05, y + 0.05, y + 0.085, 0.06, (246, 240, 224)) for y in (0.11, 0.24, 0.37)]
    [p.boite(a, a + PART, 0.52 + 0.4 * j, 0.555 + 0.4 * j, 0.05, (226, 198, 150)) for j in range(6)]; [p.boite(max(a, a + PART * i / 6 - 0.018), min(a + PART, a + PART * i / 6 + 0.018), 0, 2.55, 0.05, (226, 198, 150)) for i in range(7)]; p.boite(a, a + PART, 0, 0.09, 0.02, (120, 96, 70)); halos += [(a + PART * (i + 0.5) / 3, 2.4, 0.4) for i in range(3)]
    # 3. les jeux : étagères bleu nuit, boîtes de tranche et de face, quelques figures
    a = 2 * PART; p.boite(a, a + PART, 0, HAUTEUR, 0.0, (44, 58, 104)); w = PART / 3
    for t in range(3):
        x0, x1 = a + w * t + 0.035, a + w * (t + 1) - 0.035
        for n, (y, h) in enumerate(((0.16, 0.44), (0.66, 0.42), (1.14, 0.4), (1.6, 0.4), (2.06, 0.38))):
            z, X, Y = p._zone(x0, x1, y, y + h); p.e[z] = -0.1; p.c[z] = lin((74, 90, 140)); g = (t * 2 + n) % 4; x = x0 + 0.02
            if g in (0, 2):
                while x < x1 - 0.1:                                                     # des piles de boîtes à plat, deux tailles par pile
                    l = min(R.uniform(0.24, 0.34), x1 - 0.01 - x); q = y
                    while q < y + h - 0.12: e = R.uniform(0.05, 0.085); c = teinte(R, VIVES[R.randrange(10)], 0.1); r = R.uniform(0, 0.03); p.boite(x + r, x + l - 0.012, q, q + e - 0.004, -0.02, c); p.boite(x + r + 0.03, x + r + 0.13, q + e * 0.3, q + e * 0.62, -0.018, (248, 240, 220) if sum(c) < 560 else (60, 50, 70)); q += e
                    x += l
            elif g == 1:
                for i in range(3): X0 = x0 + 0.02 + (x1 - x0 - 0.02) * i / 3; X1 = X0 + 0.24; c = VIVES[(i * 3 + n * 2 + t) % 10]; p.boite(X0, X1, y, y + 0.26, 0.0, c); p.boite(X0 + 0.02, X1 - 0.02, y + 0.02, y + 0.24, 0.002, tuple(min(255, q + 30) for q in c)); C = VIVES[(i * 3 + n * 2 + t + 4) % 10]; p.boule(X0 + 0.12, y + 0.11, 0.06, 0.06, 0.006, C, 0, 0.02); p.boite(X0 + 0.05, X1 - 0.05, y + 0.19, y + 0.22, 0.006, (250, 244, 230))
            else:
                for i in range(5): X0 = x0 + 0.09 + (x1 - x0 - 0.14) * i / 4.4; c = VIVES[(i * 3 + n + t) % 9]; p.tour(X0, y, [(0, 0.05), (0.02, 0.05), (0.1, 0.028), (0.17, 0.045), (0.2, 0.02)], -0.05, c, 0.8); p.boule(X0, y + 0.23, 0.04, 0.042, -0.05, tuple(min(255, q + 26) for q in c), 0, 0.05); p.boule(X0 - 0.013, y + 0.236, 0.006, 0.007, 0.01, (30, 28, 34), 0, 0); p.boule(X0 + 0.013, y + 0.236, 0.006, 0.007, 0.01, (30, 28, 34), 0, 0)
            p.boite(x0 - 0.01, x1 + 0.01, y - 0.035, y, 0.05, (240, 232, 214)); halos.append(((x0 + x1) / 2, y + 0.34, 0.24))
    [p.boite(max(a, a + w * t - 0.035), min(a + PART, a + w * t + 0.035), 0, 2.5, 0.06, (56, 74, 128)) for t in range(4)]; p.boite(a, a + PART, 0, 0.1, 0.06, (30, 40, 74)); p.boite(a, a + PART, 2.46, 2.52, 0.08, (240, 232, 214))
    [p.boite(a + 0.03 + PART * i / 12, a + PART * i / 12 + 0.2, 2.6, 2.77, 0.01, VIVES[(i * 3) % 8]) for i in range(12)]
    def lampe(X, Y):
        v = 0.9 + 0.26 * np.exp(-((Y - 2.4) / 0.7) ** 2)
        for c, y, f in halos: v = v + f * 0.6 * np.exp(-((X - c) / 0.4) ** 2 - ((Y - y) / 0.3) ** 2)
        return v
    A.fond(p.finir(lampe) * np.array((1.05, 1.0, 0.92)))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 576, 512, 640)))
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A; C = ((198, 160, 92), (240, 210, 146), (138, 104, 56), (214, 178, 108), (164, 128, 70))
    CA._colonnes(P, 'laiton', [(x, x + w, C[i]) for k in range(9) for i, (x, w) in enumerate(((56 * k, 16), (56 * k + 16, 8), (56 * k + 24, 12), (56 * k + 36, 14), (56 * k + 50, 6)))])
    _mur(A); A.tuile('couv', couvertures(), 0.6); A.tuile('jeu', boites(), 0.5); A.tuile('monde', globe_(), 0.4); A.tuile('damier', damier(), 0.5); A.tuile('de', faces(), 0.4)


# ---------------------------------------------------------------- les pièces : `s` à droite, `d` vers la rue, `z` depuis leur support
VIF = ('c-rouge', 'c-jaune', 'c-bleu', 'c-vert', 'c-orange', 'c-violet', 'c-turquoise', 'c-rose'); SAGE = ('c-bordeaux', 'c-nuit', 'c-creme', 'c-sapin', 'c-terre', 'c-blanc', 'c-bleu', 'c-orange')
def cv(k): k %= 8; return ('couv', (k % 4 / 4 + 0.004, 0.5 - 0.5 * (k // 4) + 0.006, k % 4 / 4 + 0.246, 1 - 0.5 * (k // 4) - 0.006))
def bt(k): k %= 8; return ('jeu', (k % 4 / 4 + 0.004, 0.5 - 0.5 * (k // 4) + 0.008, k % 4 / 4 + 0.246, 1 - 0.5 * (k // 4) - 0.008))
def quad(A, s, d, z, l, p, a):
    """Les quatre coins d'un rectangle à plat tourné de `a`, l'avant d'abord (gauche, droite), puis l'arrière (droite, gauche)."""
    c, q = math.cos(a), math.sin(a); return [(s + x * c - y * q, d + x * q + y * c, z) for x, y in ((-l / 2, p / 2), (l / 2, p / 2), (l / 2, -p / 2), (-l / 2, -p / 2))]
def pave(A, s, d, z, l, p, h, a, cote, dessus, tranche=None, arriere=False):
    """Une boîte ou un livre à plat, tourné de `a` ; `tranche` : la matière des trois côtés qui montrent les pages."""
    B, H = quad(A, s, d, z, l, p, a), quad(A, s, d, z + h, l, p, a); c, q = math.cos(a), math.sin(a); N = ((-q, c, 0), (c, q, 0), (q, -c, 0), (-c, -q, 0)); [A.face([B[i], B[(i + 1) % 4], H[(i + 1) % 4], H[i]], cote if i == 0 or not tranche else tranche, N[i]) for i in ((0, 1, 2, 3) if arriere else (0, 1, 3))]; A.face(H, dessus, (0, 0, 1))
def dresse(A, s, d, z, l, h, k, ep=0.022, t=0.28, image=cv, dos='pages'):
    """Un livre (ou une boîte) dressé de face, penché de `t` en arrière ; son pied avant en `d`."""
    f = lambda x, y, e: (s + x, d - y * math.sin(t) - e * math.cos(t), z + y * math.cos(t) - e * math.sin(t) + ep * math.sin(t)); n = (0, math.cos(t), math.sin(t)); a, b = -l / 2, l / 2
    A.face([f(a, 0, 0), f(b, 0, 0), f(b, h, 0), f(a, h, 0)], image(k), n); A.face([f(a, h, 0), f(b, h, 0), f(b, h, ep), f(a, h, ep)], dos, (0, 0, 1)); [A.face([f(x, 0, 0), f(x, h, 0), f(x, h, ep), f(x, 0, ep)], dos, (g, 0, 0)) for x, g in ((a, -1), (b, 1))]; A.face([f(a, 0, ep), f(b, 0, ep), f(b, h, ep), f(a, h, ep)], dos, (0, -1, 0))
def pile(A, s, d, z, n, k, R, l=0.24, p=0.17, haut=True):
    """Une pile de livres à plat, chacun un peu de travers ; rend sa hauteur."""
    for i in range(n): e = R.uniform(0.02, 0.042); q = R.uniform(0.88, 1.06); pave(A, s + R.uniform(-0.008, 0.008), d + R.uniform(-0.008, 0.008), z, l * q, p * q, e, R.uniform(-0.09, 0.09), SAGE[(k + i * 3) % 8], cv(k + i) if haut and i == n - 1 else SAGE[(k + i * 3) % 8], 'pages'); z += e
    return z
def table_(A):
    """La table du libraire, 1,2 × 0,56 m : pieds tournés, tablette basse de livres ; dessus à 0,72 m."""
    A.bloc(-0.6, 0.6, -0.28, 0.28, 0.685, 0.72, 'noyer', 'fagdhb'); A.bloc(-0.55, 0.55, -0.24, 0.24, 0.61, 0.685, 'noyer', 'fagd', 0.85); [A.tour(x, y, 0, [(0.022, 0), (0.03, 0.05), (0.02, 0.09), (0.032, 0.36), (0.032, 0.61)], 'noyer', 7) for x in (-0.52, 0.52) for y in (-0.21, 0.21)]; A.bloc(-0.54, 0.54, -0.2, 0.2, 0.15, 0.175, 'noyer', 'fagdh'); R = random.Random(3); [pile(A, -0.38 + 0.25 * i, 0.04, 0.175, 4 + (i * 3) % 4, i * 2, R, 0.21, 0.15, False) for i in range(4)]
def piles(k):
    """Trois piles basses, un livre dressé derrière chacune."""
    def f(A):
        R = random.Random(k)
        for i in range(3): x = -0.29 + 0.29 * i; pile(A, x, 0.09, 0, 3 + (i * 2 + k) % 4, k * 3 + i, R); dresse(A, x + 0.01, -0.06, 0, 0.17, 0.25, k * 3 + i + 4)
    return f
def colonne(A):
    """La colonne de livres en vis, 1,15 m."""
    R = random.Random(6); z = 0.0
    for i in range(24): e = R.uniform(0.038, 0.058); q = R.uniform(0.92, 1.05); pave(A, 0, 0, z, 0.27 * q, 0.2 * q, e, 0.5 * math.sin(i * 0.4) + 0.12 * (i * 7 % 3 - 1), SAGE[(i * 3 + i // 5) % 8], cv(2) if i == 23 else SAGE[(i * 3 + i // 5) % 8], 'pages', True); z += e
def ouvert(A):
    """Le grand livre ouvert sur son lutrin."""
    A.bloc(-0.12, 0.12, -0.09, 0.09, 0, 0.022, 'noyer', 'fagdh'); A.bloc(-0.02, 0.02, -0.07, -0.03, 0.022, 0.2, 'noyer', 'fagd'); t = 0.45; f = lambda x, y, e=0.0: (x, 0.08 - y * math.sin(t) + e, 0.05 + y * math.cos(t) + e * 0.4)
    A.face([f(-0.25, -0.01, -0.012), f(0.25, -0.01, -0.012), f(0.25, 0.33, -0.012), f(-0.25, 0.33, -0.012)], 'cuir', (0, 1, 0.4)); A.face([f(-0.25, -0.01, -0.02), f(0.25, -0.01, -0.02), f(0.25, 0.33, -0.02), f(-0.25, 0.33, -0.02)], 'cuir', (0, -1, -0.4)); A.bloc(-0.2, 0.2, 0.05, 0.11, 0.03, 0.045, 'noyer', 'fagdh')
    for g in (-1, 1):
        X = [(0.0, 0.0), (0.06, 0.03), (0.14, 0.026), (0.235, 0.004)]
        for (a, e), (b, h) in zip(X, X[1:]): A.face([f(g * a, 0.0, e), f(g * b, 0.0, h), f(g * b, 0.32, h), f(g * a, 0.32, e)], 'c-blanc', (g * -(h - e) * 4, 1, 0.4)); A.face([f(g * a, 0.32, e), f(g * b, 0.32, h), f(g * b, 0.32, -0.01), f(g * a, 0.32, -0.01)], 'pages', (0, 0, 1))
        def feuille(a, b, y0, y1, m):                                                   # ce qui est imprimé suit la courbe de la page, juste au-dessus
            for (q0, e), (q1, h) in zip(X, X[1:]):
                a_, b_ = max(a, q0), min(b, q1)
                if b_ - a_ > 0.002: Z = lambda q: e + (h - e) * (q - q0) / (q1 - q0) + 0.0025; u = lambda q: (q - a) / (b - a); im = m if isinstance(m, str) else (m[0], (m[1][0] + (m[1][2] - m[1][0]) * (1 - u(a_)), m[1][1], m[1][0] + (m[1][2] - m[1][0]) * (1 - u(b_)), m[1][3])); A.face([f(g * a_, y0, Z(a_)), f(g * b_, y0, Z(b_)), f(g * b_, y1, Z(b_)), f(g * a_, y1, Z(a_))], im, (0, 1, 0.4))
        for j in range(8 if g > 0 else 3): y = 0.27 - 0.03 * j; feuille(0.065, 0.205 - 0.022 * (j % 3), y - 0.007, y, 'c-gris')
        if g < 0: feuille(0.075, 0.2, 0.035, 0.175, cv(2))
def lampe(A):
    """La lampe de bibliothèque : pied de laiton, abat-jour vert."""
    A.tour(0, 0, 0, [(0.085, 0), (0.08, 0.014), (0.02, 0.03), (0.012, 0.05), (0.012, 0.3)], 'laiton', 12); n = 8; R_ = lambda i: math.pi * i / n
    for i in range(n): a, b = R_(i), R_(i + 1); P = lambda t, x: (x, 0.03 + 0.085 * math.cos(t), 0.3 + 0.075 * math.sin(t)); A.face([P(a, -0.15), P(a, 0.15), P(b, 0.15), P(b, -0.15)], 'c-vert', (0, math.cos((a + b) / 2), math.sin((a + b) / 2)), 0.6, 1.3)
    [A.face([(g * 0.15, 0.03 + 0.085 * math.cos(R_(i)), 0.3 + 0.075 * math.sin(R_(i))) for i in range(0, n + 1, 2)], 'c-vert', (g, 0, 0)) for g in (-1, 1)]; A.plat(-0.145, 0.145, -0.05, 0.11, 0.302, 'lumiere', False, k=2.4); A.tour(0, 0.03, 0.37, [(0.014, 0), (0.01, 0.02), (0, 0.028)], 'laiton', 7)
def globe(A):
    """Le globe terrestre sur son pied, 0,46 m."""
    A.tour(0, 0, 0, [(0.12, 0), (0.115, 0.018), (0.03, 0.035), (0.018, 0.1)], 'noyer', 14); n, m, r, z = 14, 7, 0.15, 0.27; Q = lambda i, j: (r * math.sin(math.pi * j / m) * math.cos(2 * math.pi * i / n - 0.94), r * math.sin(math.pi * j / m) * math.sin(2 * math.pi * i / n - 0.94), z - r * math.cos(math.pi * j / m))
    for i in range(n):
        for j in range(m):
            q = [Q(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1)]; u = lambda x, y: (1 - x / n, y / m); c = np.mean(q, 0) - (0, 0, z); im = ('monde', (1 - i / n, j / m, 1 - (i + 1) / n, (j + 1) / m)); A.face(q, im, tuple(c), normales=[tuple(np.array(p) - (0, 0, z)) for p in q])
    tube(A, [(0.0, 0, 0.1), (0.13, 0, 0.13), (0.17, 0, 0.27), (0.12, 0, 0.4), (0, 0, 0.44)], 0.008, 'laiton', 5); A.tour(0, 0, 0.42, [(0.012, 0), (0.008, 0.03), (0, 0.035)], 'laiton', 6)
def tourniquet(A):
    """Le tourniquet de cartes et de livres de poche, 1,55 m : quatre faces, quatre rangs."""
    A.tour(0, 0, 0, [(0.21, 0), (0.2, 0.025), (0.03, 0.04), (0.018, 0.08), (0.018, 1.5), (0.03, 1.52), (0, 1.55)], 'c-fer', 12)
    for q in range(4):
        a = q * math.pi / 2 + 0.5; c, s = math.cos(a), math.sin(a); W = lambda x, y, z: (x * c - y * s, x * s + y * c, z)
        for j in range(4):
            z = 0.28 + 0.31 * j; A.face([W(-0.15, 0.155, z - 0.01), W(0.15, 0.155, z - 0.01), W(0.15, 0.155, z + 0.05), W(-0.15, 0.155, z + 0.05)], 'c-fer', (-s, c, 0)); A.face([W(-0.15, 0.155, z + 0.05), W(0.15, 0.155, z + 0.05), W(0.15, 0.11, z), W(-0.15, 0.11, z)], 'c-fer', (0, 0, 1))
            for i in (0, 1): x = -0.056 + 0.112 * i; A.face([W(x - 0.052, 0.14, z), W(x + 0.052, 0.14, z), W(x + 0.052, 0.112, z + 0.175), W(x - 0.052, 0.112, z + 0.175)], cv(q * 3 + j * 5 + i * 2), (-s, c, 0.15))
def escabeau(A):
    """Les trois marches du libraire, des livres oubliés dessus."""
    for i, (y, z) in enumerate(((0.17, 0.2), (0.0, 0.4), (-0.17, 0.6))): A.bloc(-0.2, 0.2, y - 0.09, y + 0.09, z - 0.03, z, 'noyer', 'fagdhb')
    for x in (-0.19, 0.19): [A.face([(x + e, 0.27, 0.0), (x + e, 0.19, 0.0), (x + e, -0.25, 0.58), (x + e, -0.17, 0.58)], 'noyer', (g, 0, 0)) for e, g in ((-0.012, -1), (0.012, 1))]; A.face([(x - 0.012, 0.27, 0), (x + 0.012, 0.27, 0), (x + 0.012, -0.17, 0.58), (x - 0.012, -0.17, 0.58)], 'noyer', (0, 1, 0.7)); A.bloc(x - 0.012, x + 0.012, -0.25, -0.21, 0, 0.57, 'noyer', 'fagd')
    pile(A, 0.03, -0.17, 0.6, 4, 2, random.Random(4))
def plans(A):
    """Le meuble à plans, 1,15 × 0,5 m : sept tiroirs plats à poignées de laiton ; dessus à 0,78 m."""
    A.bloc(-0.575, 0.575, -0.25, 0.25, 0.74, 0.78, 'blond', 'fagdhb'); A.bloc(-0.555, 0.555, -0.235, 0.215, 0.09, 0.74, 'c-turquoise', 'agdf', 0.9); A.bloc(-0.53, 0.53, -0.2, 0.19, 0, 0.09, 'c-noir', 'fagd')
    for j in range(7):
        z = 0.105 + 0.09 * j; A.bloc(-0.535, 0.535, 0.215, 0.232, z, z + 0.08, 'blond', 'fagdh'); [A.bloc(x - 0.035, x + 0.035, 0.232, 0.244, z + 0.03, z + 0.05, 'laiton', 'fgdh') for x in (-0.3, 0.3)]; A.pan(-0.04, 0.04, z + 0.02, z + 0.058, 0.2335, 'c-blanc')
def crayon(A, s, d, z, u, m, r=0.006, h=0.18, mine=None):
    """Un crayon à six pans planté dans son pot, penché de `u`."""
    w = (u[0], u[1], 1.0); anneaux(A, (s, d, z), w, [(r, 0), (r, h * 0.86)], m, 5, dur=0.3); q = np.array(w) / np.linalg.norm(w); anneaux(A, tuple(np.array((s, d, z)) + q * h * 0.86), w, [(r, 0), (r * 0.35, h * 0.1), (0, h * 0.14)], 'c-bois', 5, dur=0.3)
def pots(A):
    """Trois pots de crayons de couleur, un taille-crayon de laiton."""
    R = random.Random(12)
    for t, (x, y, m) in enumerate(((-0.24, 0.0, 'c-blanc'), (0.0, 0.03, 'c-turquoise'), (0.23, -0.01, 'c-jaune'))):
        A.tour(x, y, 0, [(0.05, 0), (0.054, 0.11), (0.046, 0.108), (0.04, 0.07)], m, 12); A.tour(x, y, 0.07, [(0.045, 0), (0, 0.001)], 'c-noir', 8)
        for i in range(9): a = i * 2.4; r = 0.032 * (0.4 + 0.6 * ((i * 5) % 3) / 2); crayon(A, x + r * math.cos(a), y + r * math.sin(a), 0.06, (0.24 * math.cos(a), 0.24 * math.sin(a)), VIF[(i + t * 3) % 8], 0.0065, R.uniform(0.15, 0.19))
    A.bloc(0.09, 0.13, 0.08, 0.11, 0, 0.02, 'laiton', 'fgdh')
def carnets(A):
    """Deux piles de carnets à élastique, un carnet dressé."""
    for x, n, k in ((-0.2, 7, 0), (0.0, 4, 3)):
        for i in range(n): m = VIF[(i + k) % 8]; pave(A, x + 0.004 * ((i * 7) % 3 - 1), 0.02, 0.022 * i, 0.15, 0.21, 0.021, 0.03 * ((i * 5) % 3 - 1), m, m, 'pages'); 
        A.face([(x + 0.045, 0.125, 0.022 * n + 0.0012), (x + 0.053, 0.125, 0.022 * n + 0.0012), (x + 0.053, -0.085, 0.022 * n + 0.0012), (x + 0.045, -0.085, 0.022 * n + 0.0012)], 'c-noir', (0, 0, 1))
    for x, m, h in ((0.17, 'c-nuit', 0.24), (0.3, 'c-orange', 0.2)): dresse(A, x, 0.03, 0, h * 0.68, h, 0, 0.02, 0.3, lambda k, m=m: m); f = lambda q, y: (x + q, 0.0315 - y * math.sin(0.3), 0.006 + y * math.cos(0.3)); A.face([f(h * 0.22, 0), f(h * 0.25, 0), f(h * 0.25, h), f(h * 0.22, h)], 'c-blanc', (0, 1, 0.3))
def encres(A):
    """Cinq encriers et leurs teintes, une grande plume sur son support."""
    for i, m in enumerate(('c-bleu', 'c-violet', 'c-turquoise', 'c-rouge', 'c-noir')): x = -0.28 + 0.095 * i; y = -0.02 + 0.05 * (i % 2); A.bloc(x - 0.032, x + 0.032, y - 0.028, y + 0.028, 0, 0.05, m, 'fgdh'); A.pan(x - 0.022, x + 0.022, 0.01, 0.034, y + 0.0285, 'c-blanc'); A.tour(x, y, 0.05, [(0.018, 0), (0.021, 0.006), (0.021, 0.026), (0, 0.027)], 'c-noir', 8)
    A.bloc(0.18, 0.36, -0.05, 0.05, 0, 0.025, 'noyer', 'fgdha'); w = np.array((0.42, 0.0, 1.0)); w /= np.linalg.norm(w); p = np.array((0.21, 0, 0.03)); anneaux(A, tuple(p), tuple(w), [(0.0, 0), (0.012, 0.045), (0.015, 0.05)], 'laiton', 8, dur=0.2); anneaux(A, tuple(p + w * 0.05), tuple(w), [(0.016, 0), (0.021, 0.05), (0.021, 0.16), (0.012, 0.27), (0, 0.275)], 'c-nuit', 9, dur=0.1); anneaux(A, tuple(p + w * 0.13), tuple(w), [(0.0225, 0), (0.0225, 0.02)], 'laiton', 9, dur=0.2)
def grand_crayon(m, h):
    """Le crayon géant de vitrine, sur son socle."""
    def f(A):
        A.tour(0, 0, 0, [(0.17, 0), (0.17, 0.04), (0, 0.045)], 'blond', 16); n = 6; r = 0.085; P = lambda i, q, z: (q * math.cos(math.pi * i / 3), q * math.sin(math.pi * i / 3), z)
        def anneau(q0, z0, q1, z1, m): [A.face([P(i, q0, z0), P(i + 1, q0, z0), P(i + 1, q1, z1), P(i, q1, z1)] if q1 > 0 else [P(i, q0, z0), P(i + 1, q0, z0), (0, 0, z1)], m[i % len(m)], (math.cos(math.pi * (i + 0.5) / 3), math.sin(math.pi * (i + 0.5) / 3), max(0, (q0 - q1) / max(0.01, z1 - z0)))) for i in range(n)]
        anneau(r, 0.03, r, 0.16, ('c-rose',)); anneau(r + 0.004, 0.16, r + 0.004, 0.25, ('laiton',)); anneau(r, 0.25, r, h - 0.24, m); anneau(r, h - 0.24, r * 0.3, h - 0.07, ('c-bois',)); anneau(r * 0.3, h - 0.07, 0, h, ('c-mine',))
    return f
def rouleaux(A):
    """Le bac de papiers en rouleaux, onze teintes."""
    A.tour(0, 0, 0, [(0.17, 0), (0.2, 0.42), (0.19, 0.42), (0.17, 0.3)], 'blond', 14); A.tour(0, 0, 0.3, [(0.18, 0), (0, 0.001)], 'c-noir', 10); R = random.Random(5)
    for i in range(11): a = i * 2.4; r = 0.135 * math.sqrt((i + 0.4) / 11); h = R.uniform(0.62, 0.85); u = (0.16 * math.cos(a) * r / 0.13, 0.16 * math.sin(a) * r / 0.13, 1.0); m = ('c-blanc', 'c-rose', 'c-ciel', 'c-jaune', 'c-tilleul', 'c-rouge', 'c-creme', 'c-turquoise', 'c-orange', 'c-carton', 'c-bleu')[i]; anneaux(A, (r * math.cos(a), r * math.sin(a), 0.14), u, [(0.031, 0), (0.031, h), (0.022, h), (0.02, h - 0.05)], m, 9, dur=0.4)
def socles(A):
    """Trois cubes de couleur en gradins, 1,2 m ; le milieu à 0,6 m, les bords à 0,4 m, pareil des deux côtés (le groupe se pose aussi à l'envers)."""
    [A.bloc(x0, x1, -0.2, 0.2, 0, z, m, 'fagdh') for x0, x1, z, m in ((-0.6, -0.202, 0.4, 'c-rouge'), (-0.2, 0.2, 0.6, 'c-jaune'), (0.202, 0.6, 0.4, 'c-turquoise'))]
def table_jeu(A):
    """La table de jeu basse, 1,2 × 0,5 m, quatre pieds de couleur ; dessus à 0,6 m."""
    A.bloc(-0.6, 0.6, -0.25, 0.25, 0.565, 0.6, 'c-blanc', 'fagdhb'); A.bloc(-0.54, 0.54, -0.2, 0.2, 0.5, 0.565, 'blond', 'fagd'); [A.tour(x, y, 0, [(0.02, 0), (0.034, 0.5)], m, 9) for (x, y), m in zip(((-0.5, 0.17), (0.5, 0.17), (-0.5, -0.17), (0.5, -0.17)), ('c-rouge', 'c-turquoise', 'c-jaune', 'c-bleu'))]
    A.bloc(-0.3, 0.3, -0.13, 0.17, 0, 0.22, 'c-bleu', 'fagd'); A.plat(-0.28, 0.28, -0.11, 0.15, 0.18, 'c-noir'); R = random.Random(9); [A.tour(-0.21 + 0.14 * i, 0.03 * (-1) ** i, 0.12, [(0.066, 0.05), (0.05, 0.11), (0, 0.13)], VIF[(i * 3 + 1) % 8], 9) for i in range(4)]
def tour_boites(k, n, l=0.3):
    """Une pile de boîtes de jeu, la dernière dressée de face."""
    def f(A):
        R = random.Random(k); z = 0.0
        for i in range(n): e = R.uniform(0.055, 0.08); q = l * R.uniform(0.88, 1.02); m = VIF[(k + i * 3) % 8]; a = R.uniform(-0.12, 0.12); pave(A, 0, 0, z, q, q, e, a, m, bt(k + i), None, True); c, s = math.cos(a), math.sin(a); W = lambda x, y, h: (x * c - y * s, x * s + y * c, h); A.face([W(-q * 0.3, q / 2 + 0.001, z + e * 0.3), W(q * 0.12, q / 2 + 0.001, z + e * 0.3), W(q * 0.12, q / 2 + 0.001, z + e * 0.68), W(-q * 0.3, q / 2 + 0.001, z + e * 0.68)], 'c-ivoire', (-s, c, 0)); z += e
        dresse(A, 0.0, 0.04, z, l * 0.86, l * 0.86, k + n, 0.06, 0.12, bt, VIF[(k + 5) % 8])
    return f
def boite_face(A):
    """Trois boîtes dressées de face, se chevauchant un peu."""
    for x, y, l, k in ((-0.24, 0.0, 0.27, 2), (0.07, 0.05, 0.24, 5), (0.32, 0.0, 0.2, 0)): dresse(A, x, y, 0, l, l, k, 0.055, 0.12, bt, VIF[k])
def _piece(A, s, d, z, h, m, tete):
    """Une pièce d'échecs : base, taille, sa tête."""
    r = 0.022 + 0.05 * h; A.tour(s, d, z, [(r, 0), (r * 0.95, h * 0.1), (r * 0.5, h * 0.2), (r * 0.36, h * 0.6), (r * 0.72, h * 0.68), (r * 0.4, h * 0.72)], m, 8); y = z + h * 0.7
    if tete == 'pion': A.tour(s, d, y, [(r * 0.35, 0), (r * 0.62, h * 0.14), (r * 0.4, h * 0.26), (0, h * 0.3)], m, 8)
    elif tete == 'tour': A.tour(s, d, y, [(r * 0.55, 0), (r * 0.7, h * 0.24), (r * 0.5, h * 0.24), (r * 0.5, h * 0.18), (0, h * 0.18)], m, 8)
    elif tete == 'cavalier': A.face([(s - r * 0.7, d + 0.007, y), (s + r * 0.6, d + 0.007, y), (s + r * 0.6, d + 0.007, y + h * 0.2), (s + r * 0.1, d + 0.007, y + h * 0.36)], m, (0, 1, 0)); A.face([(s - r * 0.7, d + 0.007, y), (s + r * 0.1, d + 0.007, y + h * 0.36), (s - r * 0.5, d + 0.007, y + h * 0.34), (s - r * 1.1, d + 0.007, y + h * 0.17)], m, (0, 1, 0)); [A.face([(a[0], d + 0.007, a[1]), (b[0], d + 0.007, b[1]), (b[0], d - 0.007, b[1]), (a[0], d - 0.007, a[1])], m, (0, 0, 1)) for a, b in (((s + r * 0.6, y + h * 0.2), (s + r * 0.1, y + h * 0.36)), ((s + r * 0.1, y + h * 0.36), (s - r * 0.5, y + h * 0.34)), ((s - r * 0.5, y + h * 0.34), (s - r * 1.1, y + h * 0.17)))]
    else: A.tour(s, d, y, [(r * 0.4, 0), (r * 0.74, h * 0.22), (r * 0.3, h * 0.26), (0, h * 0.31)], m, 8); (tete == 'roi') and [A.bloc(s - a, s + a, d - 0.004, d + 0.004, y + h * 0.3 + b, y + h * 0.3 + c, m, 'fgdh') for a, b, c in ((0.004, 0, 0.034), (0.013, 0.012, 0.021))]
def echecs(A):
    """Le jeu d'échecs, 0,46 m de côté : une partie commencée, onze pièces."""
    A.bloc(-0.23, 0.23, -0.23, 0.23, 0, 0.03, 'noyer', 'fagd'); A.plat(-0.23, 0.23, -0.23, 0.23, 0.03, ('damier', (0, 0, 1, 1))); c = lambda i, j: (-0.189 + 0.054 * i, 0.189 - 0.054 * j)
    for i, j, h, m, t in ((0, 0, 0.09, 'c-ivoire', 'tour'), (3, 0, 0.14, 'c-ivoire', 'roi'), (4, 1, 0.12, 'c-ivoire', 'fou'), (2, 2, 0.1, 'c-ivoire', 'cavalier'), (5, 1, 0.075, 'c-ivoire', 'pion'), (1, 1, 0.075, 'c-ivoire', 'pion'), (4, 3, 0.075, 'c-ebene', 'pion'), (4, 7, 0.14, 'c-ebene', 'roi'), (3, 6, 0.13, 'c-ebene', 'fou'), (6, 5, 0.1, 'c-ebene', 'cavalier'), (7, 6, 0.09, 'c-ebene', 'tour')): _piece(A, *c(i, j), 0.03, h, m, t)
def des(A):
    """Deux gros dés, un pion rouge géant."""
    for x, y, l, a in ((-0.17, 0.0, 0.16, 0.35), (0.05, 0.05, 0.12, -0.3)): f = lambda k: ('de', (k / 3 + 0.005, 0.01, (k + 1) / 3 - 0.005, 0.99)); B, H = quad(A, x, y, 0, l, l, a), quad(A, x, y, l, l, l, a); c, s = math.cos(a), math.sin(a); [A.face([B[i], B[(i + 1) % 4], H[(i + 1) % 4], H[i]], f(i % 2), n) for i, n in enumerate(((-s, c, 0), (c, s, 0), (s, -c, 0), (-c, -s, 0)))]; A.face(H, f(2), (0, 0, 1))
    A.tour(0.22, -0.02, 0, [(0.075, 0), (0.072, 0.02), (0.03, 0.06), (0.024, 0.13), (0.045, 0.15), (0.03, 0.16), (0.05, 0.2), (0.04, 0.245), (0, 0.262)], 'c-rouge', 12)
def train(A):
    """Le train de bois : une locomotive et deux wagons chargés de cubes."""
    def roues(x, l): [anneaux(A, (x + q * l, y, 0.034), (0, 1, 0), [(0, 0), (0.034, 0), (0.034, 0.014), (0, 0.014)], 'c-noir', 8, dur=0.3) for q in (-0.28, 0.28) for y in (0.05,)]; A.bloc(x - l / 2, x + l / 2, -0.05, 0.05, 0.03, 0.055, 'blond', 'fagdhb'); [A.bloc(x + q * l - 0.03, x + q * l + 0.03, -0.062, -0.05, 0.0, 0.06, 'c-noir', 'agd') for q in (-0.28, 0.28)]
    roues(-0.27, 0.2); A.bloc(-0.23, -0.17, -0.045, 0.045, 0.055, 0.17, 'c-rouge', 'fagd'); A.bloc(-0.245, -0.16, -0.055, 0.055, 0.17, 0.182, 'c-nuit', 'fagdhb'); anneaux(A, (-0.365, 0, 0.1), (1, 0, 0), [(0, 0), (0.042, 0), (0.042, 0.135)], 'c-bleu', 10, dur=0.3); A.tour(-0.325, 0, 0.135, [(0.012, 0), (0.012, 0.04), (0.024, 0.065), (0, 0.066)], 'c-jaune', 8)
    for x, M in ((-0.04, ('c-jaune', 'c-vert', 'c-orange')), (0.19, ('c-turquoise', 'c-rouge', 'c-violet'))): roues(x, 0.18); [A.bloc(x - 0.06 + 0.06 * i - 0.027, x - 0.06 + 0.06 * i + 0.027, -0.03, 0.03, 0.055, 0.105 + 0.02 * (i % 2), m, 'fagdh') for i, m in enumerate(M)]
    [A.bloc(x0, x1, -0.006, 0.006, 0.038, 0.047, 'c-noir', 'fh') for x0, x1 in ((-0.17, -0.13), (0.05, 0.1))]
def robot(A, s, d, z, h, m, n, q):
    """Une figurine inventée : corps, tête, bras, l'œil unique ou deux yeux."""
    u = h / 0.3; A.bloc(s - 0.05 * u, s + 0.05 * u, d - 0.035 * u, d + 0.035 * u, z + 0.07 * u, z + 0.17 * u, m, 'fagdh'); [A.bloc(s + x * u - 0.018 * u, s + x * u + 0.018 * u, d - 0.022 * u, d + 0.03 * u, z, z + 0.07 * u, n, 'fagd') for x in (-0.027, 0.027)]; [A.bloc(s + g * 0.066 * u - 0.013 * u, s + g * 0.066 * u + 0.013 * u, d - 0.016 * u, d + 0.016 * u, z + (0.08 if g * q > 0 else 0.13) * u, z + (0.165 if g * q > 0 else 0.24) * u, n, 'fagdh') for g in (-1, 1)]
    A.tour(s, d, z + 0.17 * u, [(0.02 * u, 0), (0.055 * u, 0.02 * u), (0.058 * u, 0.07 * u), (0.03 * u, 0.115 * u), (0, 0.12 * u)], m, 10); [A.tour(s + x * u, d + 0.052 * u, z + 0.215 * u, [(0, -0.015 * u), (0.015 * u, 0), (0, 0.015 * u)], 'c-blanc', 6) for x in ((0.0,) if q > 0 else (-0.022, 0.022))]; [A.tour(s + x * u, d + 0.0665 * u, z + 0.215 * u, [(0, -0.007 * u), (0.006 * u, 0), (0, 0.007 * u)], 'c-noir', 4) for x in ((0.0,) if q > 0 else (-0.022, 0.022))]; tube(A, [(s, d, z + 0.285 * u), (s + 0.01 * q, d, z + 0.33 * u)], 0.004 * u, n, 3)
def figurines(A):
    """Quatre figurines sur leurs socles ronds."""
    for i, (x, h, m, n) in enumerate(((-0.27, 0.27, 'c-turquoise', 'c-nuit'), (-0.09, 0.21, 'c-orange', 'c-bordeaux'), (0.09, 0.3, 'c-violet', 'c-jaune'), (0.28, 0.23, 'c-tilleul', 'c-sapin'))): A.tour(x, 0, 0, [(0.075, 0), (0.07, 0.018), (0, 0.019)], 'c-noir', 12); robot(A, x, 0, 0.018, h, m, n, 1 if i % 2 else -1)
def cubes(A):
    """La tour de cubes et d'arches de bois."""
    for x0, x1, z0, z1, m in ((-0.2, -0.12, 0, 0.16, 'c-bleu'), (-0.02, 0.06, 0, 0.16, 'c-rouge'), (0.1, 0.2, 0, 0.1, 'c-jaune'), (-0.21, 0.07, 0.16, 0.2, 'blond'), (-0.17, -0.09, 0.2, 0.28, 'c-orange'), (-0.05, 0.03, 0.2, 0.28, 'c-vert'), (-0.18, 0.04, 0.28, 0.32, 'c-turquoise')): A.bloc(x0 * 0.9, x1 * 0.9, -0.04, 0.04, z0, z1, m, 'fagdhb' if z0 else 'fagdh')
    A.tour(-0.07, 0, 0.32, [(0.05, 0), (0.05, 0.005), (0, 0.1)], 'c-rouge', 10); A.tour(0.135, 0, 0.1, [(0.036, 0), (0.036, 0.09), (0, 0.091)], 'c-violet', 10)
def suspension(A):
    """La suspension de laiton à trois globes opalins ; à pendre à 2,3 m."""
    A.bloc(-0.5, 0.5, -0.014, 0.014, 0.28, 0.306, 'laiton', 'fagdhb'); tube(A, [(0, 0, 0.3), (0, 0, 0.65)], 0.01, 'laiton', 5)
    for x in (-0.44, 0, 0.44): tube(A, [(x, 0, 0.29), (x, 0, 0.17)], 0.006, 'laiton', 4); A.tour(x, 0, 0.0, [(0.0, 0), (0.06, 0.02), (0.09, 0.075), (0.075, 0.13), (0.03, 0.17), (0, 0.18)], 'lumiere', 12, k=1.9)
def fanions(A):
    """La guirlande de fanions de couleur, 1,8 m ; à pendre à 2,45 m."""
    P = [(-0.9 + 0.2 * i, 0.0, 0.22 - 0.16 * math.sin(math.pi * i / 9)) for i in range(10)]; tube(A, P, 0.004, 'c-blanc', 3); [tube(A, [p, (p[0], 0, 0.5)], 0.003, 'c-blanc', 3) for p in (P[0], P[-1])]
    for i in range(9): (a, _, x), (b, _, y) = P[i], P[i + 1]; [A.face([(a + 0.02, 0.003 * g, x), (b - 0.02, 0.003 * g, y), ((a + b) / 2, 0.003 * g, (x + y) / 2 - 0.19)], VIF[(i * 3) % 8], (0, g, 0)) for g in (1, -1)]
def caisse(A):
    """Sur le comptoir : l'écran de dos, une pile de sacs de papier, une sonnette."""
    A.bloc(0.12, 0.42, -0.02, 0.0, 0.1, 0.32, 'c-fer', 'fagdhb'); A.bloc(0.25, 0.29, -0.05, -0.02, 0, 0.14, 'c-gris', 'fagd'); A.bloc(0.18, 0.36, -0.09, 0.05, 0, 0.012, 'c-fer', 'fgdh'); A.bloc(-0.36, -0.14, -0.1, 0.08, 0, 0.05, 'c-carton', 'fgdha'); A.bloc(-0.34, -0.15, -0.09, 0.07, 0.05, 0.08, 'c-creme', 'fgdha'); A.tour(0.0, 0.06, 0, [(0.045, 0), (0.045, 0.012), (0.036, 0.03), (0.01, 0.045), (0, 0.055)], 'laiton', 10)


PIECES = {
    'table': table_, 'piles-1': piles(1), 'piles-2': piles(2), 'colonne': colonne, 'livre-ouvert': ouvert, 'lampe': lampe, 'globe': globe, 'tourniquet': tourniquet, 'escabeau': escabeau,
    'plans': plans, 'pots': pots, 'carnets': carnets, 'encres': encres, 'crayon-jaune': grand_crayon(('c-jaune', 'c-orange'), 1.55), 'crayon-bleu': grand_crayon(('c-bleu', 'c-nuit'), 1.25), 'rouleaux': rouleaux,
    'socles': socles, 'table-jeu': table_jeu, 'boites-1': tour_boites(1, 8), 'boites-2': tour_boites(6, 5), 'boites-face': boite_face, 'echecs': echecs, 'des': des, 'train': train, 'figurines': figurines, 'cubes': cubes, 'suspension': suspension, 'fanions': fanions, 'caisse': caisse, 'spots': CV.spots}
MURALES = ()
SIEGES = {}
PENDUS = {'suspension': 2.3, 'fanions': 2.45}                                          # la hauteur de ce qui pend au plafond
MODELE = [
    ('table', 0.72, -2.65, SOL), ('table-jeu', 0.72, -2.05, SOL), ('plans', 0.7, -1.5, SOL), ('socles', 0.72, -1, SOL), ('piles-2', 0.55, -0.6, SOL), ('piles-1', 1.43, -0.6, SOL), ('rouleaux', 1.57, -1.5, SOL), ('escabeau', 1.57, -2.65, SOL),
    ('echecs', 1.6, -2.1, SOL), ('suspension', 0.65, -2.85, 2.3), ('tourniquet', 1.58, -1.05, SOL), ('spots', 0.72, -2.65, 2.94), ('caisse', 0.48, -0.25, SOL), ('carnets', 1.25, -0.25, SOL), ('des', 1.94, -0.25, SOL), ('crayon-jaune', 1.99, -2.75, SOL),
    ('crayon-bleu', 1.99, -1.05, SOL), ('colonne', 2.04, -2.35, SOL), ('pots', 2.18, -2.05, SOL), ('boites-face', 2.24, -1.8, SOL), ('boites-1', 2.03, -1.55, SOL), ('figurines', 2.26, -0.75, SOL), ('livre-ouvert', 2.17, -0.55, SOL), ('globe', 2.37, -2.8, SOL),
    ('boites-2', 2.37, -1.2, SOL), ('train', 2.59, -0.95, SOL), ('encres', 2.58, -2.55, SOL), ('lampe', 2.42, -2.35, SOL), ('cubes', 2.46, -1.65, SOL), ('fanions', 1.02, -2.5, 2.45)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='livres', comptoirs=(), depart=0.0, prof=PROF, haut=HAUT):
    """La pièce dans l'un des trois `STYLES` ; `comptoirs` [(s0, s1)], dessus à `COMPTOIR`, la façade à 2 m de la vitre. Le mur peint en fait le tour, lu depuis `depart`."""
    with A.dedans():
        SC.coque(A, STYLES[style], MUR, depart, prof, haut); c = {'livres': ('laque', 'noyer', 'laiton', 'cadres'), 'papier': ('c-turquoise', 'blond', 'blond', 'lames'), 'jeux': ('c-jaune', 'c-blanc', 'c-rouge', 'cadres')}[style]
        for a, b in comptoirs: SC.comptoir(A, a, b, COMPTOIR, *c)
def poser(A, liste): SC.poser(A, liste, PIECES)
SALLE = dict(style='livres')
def modele(): return SC.modele(sys.modules[__name__], 'noyer')


DEMOS = {
    'etroite': dict(largeur=4.6, porte=(3.4, 4.4), salle=dict(style='papier'), pieces=[('plans', 0.9, -0.45, SOL), ('pots', 0.7, -0.45, PLANS), ('crayon-jaune', 1.9, -0.5, SOL), ('rouleaux', 2.7, -0.5, SOL), ('suspension', 1.6, -1.5, 2.3), ('globe', 1.15, -0.45, PLANS)]),
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='livres', comptoirs=((5.5, 7.0),)), pieces=[('table', 0.95, -0.5, SOL), ('piles-1', 0.95, -0.5, TABLE), ('colonne', 2.2, -0.5, SOL), ('table', 3.5, -0.5, SOL), ('livre-ouvert', 3.5, -0.5, TABLE), ('caisse', 6.2, -2.2, COMPTOIR), ('tourniquet', 7.0, -0.5, SOL), ('escabeau', 8.6, -2.5, SOL)]),
}
