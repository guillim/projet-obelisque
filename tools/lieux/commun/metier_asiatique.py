"""T1052 (docs/lieux/devantures-hd.md, « La cantine asiatique ») : le dedans des comptoirs japonais, chinois, vietnamiens et coréens.

Même contrat que `metier_cafe.py`, qui prête sa salle, son comptoir et quelques objets : un atlas, des pièces à taille réelle (`PIECES`), une salle
dessinée à l'adresse (`salle`), une boutique modèle où la lumière est cuite (`modele`). Le fonds commun (bois, comptoir ouvert, tabourets, bols, vapeur)
va à toutes ; l'adresse choisit son genre par le mur du fond et quelques pièces typées (`GENRES`). Aucun idéogramme : les motifs sont à nous."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
import metier_restaurant as RE
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import deux, feuille_, image, tasse, theiere
from metier_restaurant import tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'asiatique', 9.6, 3.0, 2.95, 0.54, (1.1, 1.0, 0.86)      # la boutique modèle
LAMPES = [(s, -0.8, 1.88, 0.9) for s in (1.1, 3.0, 4.9, 6.8, 8.7)] + [(s, -1.35, 2.3, 0.85) for s in (0.9, 2.3, 4.0, 5.7, 7.4, 8.9)] + [(s, -2.45, 2.6, 0.75) for s in (1.4, 4.2, 7.0, 8.8)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
MURS = {'cuisine': (0.0, 2.9), 'cedre': (2.9, 5.6), 'laque': (5.6, 8.28)}           # ce qui y est peint ; un pan plus long repart en sens inverse
TABLE, COMPTOIR, ASSISE = CA.TABLE, CA.COMPTOIR, CA.ASSISE
T, C, FOND, PLAT = CA.T, CA.C, -PROF + 0.13, -PROF + 0.05                           # dessus d'une table, du comptoir ; `d` d'une étagère, d'une pièce plate
LAMPE = 1.95                                                                        # `z` des lampes, du noren et de la hotte : leur tige finit au plafond
DALLE, BAGUETTE = CA.DALLE, 7                                                       # en texels : carreau de sol, petit carreau debout du comptoir (5,5 cm)

MATIERES = {
    'laiton': ((200, 150, 78), 'brosse', 0.12, 0.34, 0.65, 3), 'chene': ((214, 170, 118), 'bois', 0.24, 0.62, 0.0, 4), 'sombre': ((84, 54, 38), 'bois', 0.3, 0.5, 0.0, 1), 'vert': ((150, 34, 28), 'peint', 0.08, 0.34, 0.0, 6),
    'osier': ((214, 172, 108), 'tresse', 0.3, 0.75, 0.0, 7), 'croute': ((168, 74, 32), 'croute', 0.34, 0.4, 0.0, 5), 'carreau': ((236, 232, 224), 'pierre', 0.13, 0.5, 0.0, 9), 'metro': ((236, 236, 230), 'pierre', 0.06, 0.38, 0.0, 10), 'zinc': ((172, 176, 178), 'brosse', 0.2, 0.36, 0.55, 8)}
COULEURS = {
    'lumiere': (255, 246, 228), 'c-noir': (34, 32, 32, 0.4), 'c-blanc': (240, 236, 226), 'c-creme': (232, 220, 196), 'c-porcelaine': (246, 243, 236, 0.3), 'c-verre': (204, 216, 214, 0.12), 'c-vert': (44, 84, 56, 0.18), 'c-ambre': (156, 86, 30, 0.18),
    'c-inox': (188, 190, 192, 0.26), 'c-cuivre': (190, 104, 62, 0.25), 'c-vin': (66, 34, 24, 0.3), 'c-canne': (206, 160, 98), 'c-mie': (236, 200, 140), 'c-chocolat': (74, 46, 32), 'c-rouge': (188, 38, 34, 0.45), 'c-citron': (238, 200, 84),
    'c-riz': (246, 242, 232), 'c-saumon': (240, 124, 74, 0.4), 'c-thon': (176, 40, 48, 0.4), 'c-crevette': (244, 172, 140, 0.4), 'c-algue': (32, 44, 34, 0.4), 'c-feuille': (60, 104, 50), 'c-feuille2': (116, 158, 74), 'c-indigo': (38, 56, 92),
    'c-celadon': (150, 180, 164, 0.3), 'c-bleu': (60, 92, 136, 0.3), 'c-pierre': (58, 56, 56, 0.6), 'c-braise': (255, 116, 40), 'c-ocre': (222, 176, 98), 'c-gris': (176, 172, 164), 'c-sauge': (166, 180, 160), 'c-kraft': (188, 150, 104),
    'c-rouge2': (150, 32, 28), 'c-or': (222, 172, 84, 0.3), 'c-piment': (214, 60, 34), 'c-marbre': (226, 224, 220, 0.3)}
ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640),))


# ---------------------------------------------------------------- le mur du fond
def _bol(p, R, x, y, r, c, e=0.05, n=1, bord=None):
    """Une pile de bols vue de face, le filet du bord d'une autre couleur."""
    for k in range(n): q = r * R.uniform(0.95, 1.03); a = x + R.uniform(-0.004, 0.004); z = y + 0.03 * k; p.tour(a, z, [(0, q * 0.45), (0.008, q * 0.48), (0.03, q * 0.82), (q * 0.78, q)], e + 0.004 * k, teinte(R, c, 0.06)); p.tour(a, z, [(q * 0.68, q * 0.99), (q * 0.78, q * 1.01)], e + 0.004 * k + 0.004, bord or tuple(v * 0.7 for v in c))
def _sake(p, R, x, y, h, c, papier):
    r = h * 0.155; p.tour(x, y, [(0, r), (h * 0.56, r), (h * 0.74, r * 0.36), (h * 0.95, r * 0.32)], 0.05, teinte(R, c, 0.1)); p.tour(x, y, [(h * 0.92, r * 0.42), (h, r * 0.42)], 0.055, R.choice(((214, 170, 84), (176, 40, 34), (232, 228, 214)))); p.boite(x - r * 0.8, x + r * 0.8, y + h * 0.1, y + h * 0.5, 0.05 + r, papier)
    p.boule(x + R.uniform(-0.2, 0.2) * r, y + h * 0.33, r * 0.4, r * 0.55, 0.052 + r, R.choice(((168, 36, 32), (40, 44, 60), (206, 158, 70))), R.uniform(-0.5, 0.5), 0.15); p.boite(x - r * 0.45, x + r * 0.45, y + h * 0.15, y + h * 0.18, 0.056 + r, (70, 60, 54))
def _vapeur(p, R, x, y, r, n):
    for k in range(n): q = r * R.uniform(0.98, 1.02); z = y + 0.085 * k; p.tour(x, z, [(0, q), (0.078, q)], 0.02, teinte(R, (206, 162, 98), 0.07)); p.tour(x, z, [(0.058, q * 1.02), (0.078, q * 1.02)], 0.024, teinte(R, (176, 126, 68), 0.07)); p.tour(x, z, [(0, q * 1.02), (0.01, q * 1.02)], 0.024, (160, 112, 62))
    z = y + 0.085 * n; p.tour(x, z, [(0, r), (0.02, r * 0.96), (0.045, r * 0.6), (0.055, 0.02)], 0.03, (222, 180, 114)); p.tour(x, z, [(0.05, 0.016), (0.075, 0.016)], 0.05, (150, 104, 58))
def _bambou(p, R, x, y0, y1, c, e):
    y = y0; r = R.uniform(0.014, 0.022)
    while y < y1: h = R.uniform(0.2, 0.32); p.tour(x, y, [(0, r * 1.15), (0.012, r), (h - 0.012, r), (h, r * 1.15)], e, teinte(R, c, 0.08)); y += h + 0.004


def _mur(A):
    p = Peinture(MUR, HAUT - SOL, (704, 256), (226, 214, 190)); R = random.Random(52)
    # 1. la cuisine ouverte : carreaux blancs, hotte d'inox, marmites et paniers vapeur, ustensiles pendus, piles de bols
    x0, x1 = MURS['cuisine']; p.boite(x0, x1, 0, 0.86, 0.05, (150, 154, 156)); [p.boite(x0 + 0.03 + 0.72 * k, x0 + 0.7 + 0.72 * k, 0.12, 0.76, 0.06, teinte(R, (176, 180, 182), 0.05)) for k in range(4)]; [p.boite(x0 + 0.1 + 0.72 * k, x0 + 0.62 + 0.72 * k, 0.66, 0.69, 0.1, (214, 216, 216)) for k in range(4)]
    for j in range(8):
        for k in range(65): x = x0 + 0.045 * k; p.boite(x + 0.002, min(x1, x + 0.043), 0.92 + 0.155 * j, 1.071 + 0.155 * j, 0.012 + R.uniform(0, 0.004), teinte(R, (232, 230, 220), 0.06))
    p.boite(x0, x1, 0.86, 0.92, 0.16, (206, 208, 208)); x = x0 + 0.24
    for g, r in (('m', 0.19), ('v', 0.16), ('m', 0.15), ('v', 0.19), ('v', 0.13), ('m', 0.2)):
        if x > x1 - 0.2: break
        if g == 'm':
            h = R.uniform(0.27, 0.38); p.tour(x, 0.92, [(0, r), (h, r)], 0.02, (166, 170, 174)); p.tour(x, 0.92, [(h - 0.02, r * 1.04), (h, r * 1.04)], 0.03, (214, 216, 216)); [p.boite(x + q * r - 0.03, x + q * r + 0.03, 0.92 + h * 0.7, 0.92 + h * 0.78, 0.2, (92, 94, 98)) for q in (-0.98, 0.98)]; p.tour(x, 0.92 + h, [(0, r * 1.0), (0.018, r * 0.7), (0.03, 0.02)], 0.03, (190, 194, 196)); p.boite(x - 0.03, x + 0.03, 0.945 + h, 0.97 + h, 0.12, (70, 72, 76))
        else: _vapeur(p, R, x, 0.92, r, R.choice((2, 3, 4)))
        x += r + 0.24
    p.boite(x0, x1, 1.76, 1.775, 0.1, (206, 208, 208)); x = x0 + 0.12                       # la barre et ses ustensiles
    while x < x1 - 0.1:
        g = R.randrange(4); h = R.uniform(0.2, 0.32); p.boite(x - 0.006, x + 0.006, 1.76 - h, 1.79, 0.09, (150, 152, 154) if g != 2 else (150, 100, 56))
        if g == 0: p.boule(x, 1.74 - h, 0.045, 0.04, 0.08, (196, 200, 200))
        elif g == 1: p.boule(x, 1.72 - h, 0.06, 0.06, 0.08, (178, 182, 184)); [p.boule(x + 0.018 * a, 1.72 - h + 0.018 * b, 0.006, 0.006, 0.15, (70, 72, 74)) for a in (-1, 0, 1) for b in (-1, 0, 1)]
        elif g == 2: p.boule(x, 1.73 - h, 0.075, 0.075, 0.08, (206, 162, 98)); p.boule(x, 1.73 - h, 0.06, 0.06, 0.1, (176, 130, 74))
        else: p.boite(x - 0.035, x + 0.035, 1.6 - h, 1.76 - h, 0.09, (204, 208, 210))
        x += R.uniform(0.12, 0.21)
    p.boite(x0, x1, 1.86, 1.9, 0.2, (206, 160, 104)); x = x0 + 0.12
    while x < x1 - 0.12:
        g = R.random()
        if g < 0.62:
            c, b = R.choice((((240, 236, 226), (54, 86, 136)), ((46, 44, 46), (176, 44, 36)), ((184, 42, 36), (214, 170, 84)), ((240, 236, 226), (184, 42, 36)), ((150, 178, 162), (92, 126, 110))))
            for _ in range(R.randint(1, 3)):
                if x < x1 - 0.12: _bol(p, R, x, 1.9, 0.078, c, 0.08, R.randint(2, 6), b); x += 0.172
        else: _sake(p, R, x, 1.9, R.uniform(0.27, 0.32), R.choice(((52, 84, 58), (110, 62, 30), (60, 52, 48))), (236, 226, 200)); x += 0.12
    p.boite(x0, x1, 2.36, HAUT, 0.24, (170, 174, 176)); p.boite(x0, x1, 2.34, 2.4, 0.3, (212, 214, 214)); [p.boite(x0 + 0.72 * k, x0 + 0.72 * k + 0.012, 2.4, HAUT, 0.245, (120, 124, 126)) for k in range(1, 5)]
    # 2. le cèdre : des tasseaux serrés, trois planches de céramiques et de sakés, une fenêtre ronde de papier où passe un bambou
    x0, x1 = MURS['cedre']; p.boite(x0, x1, 0, HAUT, 0.0, (74, 46, 30))
    for k in range(45): x = x0 + 0.06 * k; p.boite(x + 0.006, x + 0.048, 0, HAUT, 0.035, teinte(R, (202, 154, 102), 0.09))
    a, b = x0 + 0.12, x0 + 1.52; p.boite(a, b, 1.08, 2.56, 0.05, (176, 124, 76)); p.boite(a + 0.035, b - 0.035, 1.115, 2.525, 0.06, (232, 214, 180)); z = p._zone(a + 0.035, b - 0.035, 1.115, 2.525)[0]; p.e[z] = 0.0; p.c[z] = lin((226, 204, 166))
    for i, y in enumerate((1.14, 1.5, 1.86, 2.2)):
        p.boite(a, b, y - 0.028, y, 0.15, (190, 136, 84)); x = a + 0.12
        while x < b - 0.1:
            g = R.random()
            if g < 0.36 and i != 3:
                for _ in range(R.randint(2, 3)):
                    if x < b - 0.09: _sake(p, R, x, y, R.uniform(0.25, 0.31), R.choice(((44, 78, 54), (104, 60, 30), (44, 44, 50), (206, 214, 206))), R.choice(((238, 230, 208), (238, 230, 208), (206, 60, 44)))); x += 0.1
            elif g < 0.78: c = R.choice(((66, 98, 142), (54, 50, 50), (156, 184, 168), (206, 120, 74), (238, 232, 218))); _bol(p, R, x + 0.02, y, R.uniform(0.06, 0.08), c, 0.05, R.randint(1, 4)); x += 0.19
            else: r = R.uniform(0.05, 0.065); p.tour(x, y, [(0, r * 0.6), (r, r), (r * 1.7, r * 0.8), (r * 2.2, r * 0.35), (r * 2.6, r * 0.45)], 0.05, teinte(R, R.choice(((70, 92, 116), (150, 86, 54), (70, 70, 66))), 0.1)); x += 2 * r + 0.05
    m, n, r = x0 + 2.1, 1.82, 0.47                                                          # la fenêtre ronde, allumée par derrière
    for q, c, e in ((0.05, (92, 56, 36), 0.075), (0.02, (150, 98, 60), 0.09), (0.0, (250, 234, 200), 0.045)): p.boule(m, n, r + q, r + q, e, c, 0, 0.02)
    z, X, Y = p._zone(m - r, m + r, n - r, n + r); D = (X - m) ** 2 + (Y - n) ** 2 < r * r
    p.e[z] = np.where(D, 0.0, p.e[z]); p.g[z] = np.where(D, 1.5, p.g[z]); p.c[z] = np.where(D[..., None], lin((250, 228, 180)), p.c[z])
    def ombre(M, k): M = M & D; p.c[z] = np.where(M[..., None], lin((84, 112, 70)) * k + lin((240, 214, 160)) * (1 - k), p.c[z])
    for q, g, k in ((-0.2, 0.05, 0.75), (0.02, -0.07, 0.5), (0.24, 0.03, 0.8)): ombre((abs(X - m - q - g * (Y - n)) < 0.014) & (np.mod(Y + q, 0.24) > 0.012), k)
    for _ in range(34): a, x, y, l = R.choice((-0.6, -0.9, 0.5, 0.8, -2.4)), m + R.uniform(-0.38, 0.38), n + R.uniform(-0.3, 0.42), R.uniform(0.06, 0.1); u, v = (X - x) * math.cos(a) + (Y - y) * math.sin(a), (Y - y) * math.cos(a) - (X - x) * math.sin(a); ombre((abs(u) < l) & (abs(v) < 0.013 * (1 - (u / l) ** 2)), R.uniform(0.45, 0.85))
    for q in (-0.16, 0.16): p.boite(m + q - 0.007, m + q + 0.007, n - 0.44, n + 0.44, 0.1, (110, 70, 44)); p.boite(m - 0.44, m + 0.44, n + q - 0.007, n + q + 0.007, 0.1, (110, 70, 44))
    p.boite(x0 + 1.62, x1 - 0.1, 1.08, 1.12, 0.14, (190, 136, 84)); p.boite(x0, x1, 2.66, 2.72, 0.07, (150, 100, 62))
    # 3. la laque : un mur rouge sombre, une frise de grecques dorées, un meuble ajouré de porcelaines et de thés, une lune peinte
    x0, x1 = MURS['laque']; p.boite(x0, x1, 0, HAUT, 0.0, (142, 32, 28)); p.boite(x0, x1, 0, 0.96, 0.03, (62, 34, 26)); p.boite(x0, x1, 0.94, 1.0, 0.06, (206, 154, 74)); [p.boite(x0 + 0.05 + 0.44 * k, x0 + 0.45 + 0.44 * k, 0.14, 0.86, 0.045, (74, 40, 30)) for k in range(6)]
    p.boite(x0, x1, 2.52, 2.78, 0.04, (66, 32, 26)); p.boite(x0, x1, 2.5, 2.525, 0.06, (214, 164, 80)); p.boite(x0, x1, 2.775, 2.8, 0.06, (214, 164, 80))
    for k in range(13): x = x0 + 0.03 + 0.206 * k; [p.boite(x + a, x + b, 2.57 + c, 2.57 + d, 0.055, (220, 170, 84)) for a, b, c, d in ((0, 0.16, 0, 0.018), (0, 0.018, 0, 0.16), (0, 0.16, 0.142, 0.16), (0.142, 0.16, 0.05, 0.16), (0.05, 0.16, 0.05, 0.068), (0.05, 0.068, 0.05, 0.11))]
    a, b = x0 + 0.14, x0 + 1.5; p.boite(a, b, 1.08, 2.44, 0.0, (52, 24, 20)); z = p._zone(a, b, 1.08, 2.44)[0]; p.e[z] = 0.0; p.c[z] = lin((168, 96, 52))
    cases = ((0, 0.46, 0, 0.5), (0.46, 1.36, 0, 0.32), (0.46, 0.94, 0.32, 0.84), (0.94, 1.36, 0.32, 0.66), (0, 0.46, 0.5, 0.94), (0.94, 1.36, 0.66, 1.36), (0, 0.94, 0.94, 1.36), (0.46, 0.94, 0.84, 0.94))
    for i, (u, v, c, d) in enumerate(cases):                                                # un meuble aux cases inégales, comme un puzzle
        for q in ((u, v, c, c + 0.03), (u, v, d - 0.004, d + 0.026), (u, u + 0.028, c, d), (v - 0.002, v + 0.026, c, d)): p.boite(a + q[0], a + q[1], 1.08 + q[2], 1.08 + q[3], 0.14, (58, 28, 22))
        x, y, h = a + u + 0.05, 1.08 + c + 0.03, d - c - 0.07
        while h > 0.12 and x < a + v - 0.07:
            r = min(0.085, h * 0.3) * R.uniform(0.8, 1.0); g = (i + int(x * 37)) % 3
            if x + 2 * r > a + v - 0.01: break
            if g == 0: c_ = R.choice(((70, 104, 156), (236, 236, 230), (156, 190, 172))); H = min(h, r * 3.0); p.tour(x + r, y, [(0, r * 0.55), (H * 0.35, r), (H * 0.65, r * 0.75), (H * 0.82, r * 0.32), (H, r * 0.5)], 0.03, teinte(R, c_, 0.06)); [p.boule(x + r * (1 + q), y + H * 0.38, r * 0.2, r * 0.26, 0.03 + r * 0.95, (226, 230, 232) if c_[0] < 100 else (60, 94, 150), 0.4) for q in (-0.45, 0.05, 0.5)]
            elif g == 1: CA._theiere(p, x + r * 1.4, y, r * 0.75, teinte(R, R.choice(((62, 46, 42), (176, 58, 44), (150, 178, 162))), 0.08)); x += r
            else: H = min(h, r * 2.2); p.tour(x + r, y, [(0, r * 0.8), (H, r * 0.8)], 0.03, teinte(R, R.choice(((176, 46, 38), (206, 160, 74), (44, 74, 62), (40, 40, 44))), 0.08)); p.boite(x + r * 0.5, x + r * 1.5, y + H * 0.25, y + H * 0.7, 0.1 + r * 0.5, (238, 228, 200)); p.boule(x + r, y + H * 0.48, r * 0.25, r * 0.25, 0.1 + r * 0.6, (176, 46, 38))
            x += 2 * r + R.uniform(0.02, 0.05)
    m, n, r = x0 + 2.08, 1.78, 0.47                                                         # la lune : une brume, trois collines, une branche en fleurs
    for q, c, e in ((0.045, (214, 164, 80), 0.05), (0.02, (96, 40, 30), 0.055), (0.0, (240, 226, 190), 0.02)): p.boule(m, n, r + q, r + q, e, c, 0, 0.02)
    z, X, Y = p._zone(m - r, m + r, n - r, n + r); D = (X - m) ** 2 + (Y - n) ** 2 < r * r
    for h, a, f, c in ((0.02, 0.1, 9, (170, 186, 178)), (-0.13, 0.08, 13, (116, 146, 138)), (-0.27, 0.05, 11, (66, 98, 92))): M = D & (Y - n < h + a * np.sin((X - m) * f + h * 20)); p.c[z] = np.where(M[..., None], lin(c) * (0.8 + 1.1 * np.clip((h + a - (Y - n)) * 1.5, 0, 0.7))[..., None], p.c[z])
    p.c[z] = np.where((D & ((X - m + 0.16) ** 2 + (Y - n - 0.22) ** 2 < 0.0075))[..., None], lin((208, 62, 44)), p.c[z])
    for k in range(18): x, y = m + 0.44 - 0.032 * k, n + 0.18 + 0.05 * math.sin(k * 0.5) + 0.008 * k; p.boule(x, y, 0.024, 0.009, 0.07, (70, 44, 34), 0.3 * math.cos(k * 0.5)); k % 2 and [p.boule(x + R.uniform(-0.035, 0.035), y + R.uniform(-0.04, 0.05), 0.017, 0.015, 0.075, teinte(R, (240, 150, 150), 0.12), R.uniform(0, 3)) for _ in range(2)]
    def lampe(X, Y): return 0.7 + 0.62 * np.exp(-((Y - 1.9) / 0.72) ** 2) * (0.84 + 0.16 * np.cos((X - 1.42) * 2 * math.pi / 1.38)) + 0.12 * np.exp(-((Y - 0.4) / 0.4) ** 2) + 0.25 * (X > MURS['laque'][0]) * np.exp(-((Y - 1.8) / 0.6) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images
def _plat(genre):
    """Un plat vu de dessus : des nouilles, un œuf, des herbes. Le carré entier est peint, `rond` le plie dans le cercle du bol."""
    def f(d, w, h):
        R = random.Random(ord(genre[0]) + len(genre)); P = lambda x, y: (w * x, h * y)
        def rond_(x, y, r, c, q=1.0): d.ellipse([w * (x - r), h * (y - r * q), w * (x + r), h * (y + r * q)], fill=c)
        def fils(n, tons, zone, l=5):
            for _ in range(n): x, y, a, r = R.uniform(*zone[0]), R.uniform(*zone[1]), R.uniform(0, 360), R.uniform(0.12, 0.3); d.arc([w * (x - r), h * (y - r), w * (x + r), h * (y + r)], a, a + R.uniform(60, 130), fill=(120, 76, 36), width=l + 3); d.arc([w * (x - r), h * (y - r), w * (x + r), h * (y + r)], a, a + R.uniform(60, 130), fill=teinte_(R, R.choice(tons)), width=l)
        def ciboule(n, zone):
            for _ in range(n): x, y, r = R.uniform(*zone[0]), R.uniform(*zone[1]), R.uniform(0.016, 0.026); rond_(x, y, r, (70, 124, 48)); rond_(x, y, r * 0.5, (190, 214, 130))
        def oeuf(x, y, r): rond_(x, y, r, (250, 246, 232)); rond_(x + 0.01, y, r * 0.6, (240, 150, 40)); rond_(x - 0.015, y - 0.02, r * 0.22, (252, 196, 110))
        if genre == 'ramen':
            [rond_(R.uniform(0.05, 0.95), R.uniform(0.05, 0.95), R.uniform(0.02, 0.05), (222, 150, 74)) for _ in range(26)]; fils(46, ((248, 216, 140), (238, 200, 118)), ((0.2, 0.8), (0.3, 0.9)), 6)
            for x, y in ((0.3, 0.3), (0.5, 0.22)): rond_(x, y, 0.16, (140, 74, 40)); rond_(x, y, 0.14, (222, 160, 124)); d.arc([w * (x - 0.09), h * (y - 0.09), w * (x + 0.09), h * (y + 0.09)], 20, 300, fill=(246, 220, 196), width=6)
            d.rectangle([*P(0.72, 0.06), *P(0.98, 0.5)], fill=(30, 40, 32)); oeuf(0.7, 0.62, 0.14); oeuf(0.45, 0.72, 0.13); ciboule(26, ((0.1, 0.42), (0.45, 0.8)))
        elif genre == 'pho':
            fils(40, ((250, 244, 226), (240, 232, 208)), ((0.2, 0.8), (0.2, 0.8)), 6)
            for _ in range(7): x, y, a = R.uniform(0.25, 0.75), R.uniform(0.2, 0.55), R.uniform(0, 3); d.polygon([P(x + 0.15 * math.cos(a + t), y + 0.12 * math.sin(a + t)) for t in (0, 0.9, 1.8, 3.1, 4.2, 5.2)], fill=teinte_(R, (178, 104, 84), 0.15))
            for _ in range(20): x, y, a, l = R.uniform(0.15, 0.6), R.uniform(0.5, 0.88), R.uniform(0, 6.3), R.uniform(0.05, 0.09); d.polygon([P(x + l * math.cos(a), y + l * math.sin(a)), P(x + 0.4 * l * math.cos(a + 1.5), y + 0.4 * l * math.sin(a + 1.5)), P(x - l * math.cos(a), y - l * math.sin(a)), P(x - 0.4 * l * math.cos(a + 1.5), y - 0.4 * l * math.sin(a + 1.5))], fill=teinte_(R, (74, 134, 54), 0.2))
            ciboule(16, ((0.5, 0.9), (0.45, 0.85))); [rond_(R.uniform(0.6, 0.9), R.uniform(0.6, 0.85), 0.022, (206, 44, 34)) for _ in range(6)]
        else:                                                                       # le riz et ses légumes en éventail autour d'un œuf
            for k, c in enumerate(((228, 118, 40), (84, 136, 58), (240, 226, 186), (150, 74, 42), (206, 60, 40), (120, 88, 56), (236, 196, 90))):
                t = k * 2 * math.pi / 7; d.polygon([P(0.5, 0.5), P(0.5 + 0.8 * math.cos(t), 0.5 + 0.8 * math.sin(t)), P(0.5 + 0.8 * math.cos(t + 0.92), 0.5 + 0.8 * math.sin(t + 0.92))], fill=c)
                for _ in range(26): a, r, l, e = t + R.uniform(0.05, 0.85), R.uniform(0.2, 0.55), R.uniform(0.04, 0.09), R.uniform(-0.5, 0.5); x, y = 0.5 + r * math.cos(a), 0.5 + r * math.sin(a); d.line([P(x, y), P(x + l * math.cos(a + e), y + l * math.sin(a + e))], fill=teinte_(R, c, 0.3), width=5)
            rond_(0.5, 0.5, 0.19, (252, 248, 236)); rond_(0.5, 0.5, 0.1, (246, 168, 40)); rond_(0.47, 0.46, 0.03, (255, 220, 140)); [rond_(R.uniform(0.3, 0.7), R.uniform(0.3, 0.7), 0.01, (250, 240, 210)) for _ in range(24)]
    return f
def teinte_(R, c, f=0.09): return tuple(int(v) for v in teinte(R, c, f))
def _noren(genre):
    """Le rideau de l'entrée, quatre pans d'un seul dessin : des vagues sous un soleil, ou un bol fumant. Dessins à nous."""
    def f(d, w, h):
        c = (238, 230, 210)
        if genre:
            for j in range(3):
                for k in range(-1, 9):
                    x, y = w * (0.125 * k + 0.0625 * (j % 2)), h * (1.02 - 0.13 * j)
                    for r in (0.062, 0.042, 0.022): d.arc([x - w * r, y - w * r, x + w * r, y + w * r], 180, 360, fill=c, width=6)
            d.ellipse([w * 0.4, h * 0.14, w * 0.6, h * 0.14 + w * 0.2], fill=(214, 66, 48)); [d.line([(w * a, h * y), (w * b, h * y)], fill=c, width=7) for a, b, y in ((0.08, 0.26, 0.3), (0.14, 0.34, 0.4), (0.68, 0.9, 0.26), (0.64, 0.8, 0.38))]
        else:
            d.pieslice([w * 0.34, h * 0.22, w * 0.66, h * 0.22 + w * 0.32], 0, 180, fill=c); d.rectangle([w * 0.43, h * 0.22 + w * 0.3, w * 0.57, h * 0.22 + w * 0.34], fill=c); d.line([(w * 0.5, h * 0.42), (w * 0.74, h * 0.12)], fill=c, width=8); d.line([(w * 0.55, h * 0.42), (w * 0.78, h * 0.16)], fill=c, width=8)
            [d.line([(w * (x + 0.012 * math.sin(k * 1.1)), h * (0.4 - 0.035 * k)) for k in range(8)], fill=c, width=7) for x in (0.4, 0.45)]; [d.line([(0, h * y), (w, h * y)], fill=(226, 176, 92), width=6) for y in (0.05, 0.93)]
            for k in range(8): x = w * (0.04 + 0.13 * k); (0.3 * w < x < 0.68 * w) or d.ellipse([x, h * 0.44, x + w * 0.035, h * 0.44 + w * 0.035], outline=(226, 176, 92), width=5)
    return f
def _menu(d, w, h):
    """Sept lattes : un dessin par plat et son prix."""
    n = 7; e = (52, 40, 34)
    for k in range(n):
        x, l = w * k / n, w / n; X = lambda q: x + l * q; Y = lambda q: h * q; R = random.Random(k); d.rectangle([x, 0, x + l, h], fill=teinte_(R, (226, 188, 138), 0.06)); [d.line([(X(q), 0), (X(q + 0.05), h)], fill=(206, 164, 112), width=2) for q in (0.2, 0.55, 0.8)]
        if k in (0, 4): d.pieslice([X(0.18), Y(0.14), X(0.82), Y(0.52)], 0, 180, fill=(176, 40, 34) if k else e); d.line([(X(0.5), Y(0.3)), (X(0.85), Y(0.1))], fill=e, width=5)
        elif k in (1, 6): d.rounded_rectangle([X(0.14), Y(0.24), X(0.86), Y(0.4)], 10, fill=(250, 246, 236)); d.rounded_rectangle([X(0.08), Y(0.16), X(0.92), Y(0.28)], 10, fill=(232, 112, 66) if k == 1 else (178, 42, 48))
        elif k == 2: d.ellipse([X(0.16), Y(0.14), X(0.84), Y(0.14) + l * 0.68], fill=e); d.ellipse([X(0.26), Y(0.14) + l * 0.1, X(0.74), Y(0.14) + l * 0.58], fill=(250, 246, 236)); d.ellipse([X(0.4), Y(0.14) + l * 0.24, X(0.6), Y(0.14) + l * 0.44], fill=(232, 112, 66))
        elif k == 3: d.pieslice([X(0.14), Y(0.12), X(0.86), Y(0.56)], 180, 360, fill=(246, 238, 220)); d.line([(X(0.1), Y(0.36)), (X(0.9), Y(0.36))], fill=(176, 120, 64), width=9)
        else: d.ellipse([X(0.2), Y(0.18), X(0.72), Y(0.42)], fill=(82, 126, 96)); d.polygon([(X(0.68), Y(0.3)), (X(0.95), Y(0.18)), (X(0.72), Y(0.38))], fill=(82, 126, 96))
        d.line([(X(0.25), Y(0.56)), (X(0.75), Y(0.56))], fill=(176, 40, 34), width=4); mot(d, X(0.5), Y(0.86), h * 0.2, ('12', '9', '7', '6', '14', '4', '11')[k], e, 0.17)
def _ardoise(d, w, h):
    mot(d, w / 2, h * 0.16, h * 0.085, 'MIDI', (246, 206, 140), 0.14); d.line([(w * 0.2, h * 0.205), (w * 0.8, h * 0.205)], fill=(214, 196, 158), width=5)
    for i, t in enumerate(('NOUILLES', 'RAVIOLIS', 'RIZ')): mot(d, w / 2, h * (0.32 + 0.11 * i), h * 0.056, t, (234, 232, 224), 0.14)
    c = (240, 238, 230); d.pieslice([w * 0.18, h * 0.58, w * 0.82, h * 0.96], 0, 180, fill=(188, 52, 42)); d.ellipse([w * 0.18, h * 0.73, w * 0.82, h * 0.81], fill=(240, 206, 130), outline=c, width=5); d.line([(w * 0.5, h * 0.76), (w * 0.86, h * 0.62)], fill=c, width=7); d.line([(w * 0.56, h * 0.77), (w * 0.9, h * 0.65)], fill=c, width=7); [d.line([(w * (x + 0.02 * math.sin(k)), h * (0.71 - 0.012 * k)) for k in range(7)], fill=c, width=5) for x in (0.32, 0.42)]
def _estampe(genre):
    """Deux images à nous : une barque devant des monts, un lotus."""
    def f(d, w, h):
        if genre:
            d.rectangle([0, 0, w, h], fill=(236, 222, 190)); d.ellipse([w * 0.56, h * 0.1, w * 0.84, h * 0.1 + w * 0.28], fill=(212, 74, 50)); d.polygon([(0, h * 0.6), (w * 0.3, h * 0.24), (w * 0.62, h * 0.6)], fill=(92, 120, 142)); d.polygon([(w * 0.2, h * 0.36), (w * 0.3, h * 0.24), (w * 0.4, h * 0.35), (w * 0.33, h * 0.39), (w * 0.27, h * 0.36)], fill=(246, 240, 226)); d.polygon([(w * 0.4, h * 0.62), (w * 0.76, h * 0.38), (w, h * 0.62)], fill=(128, 156, 162)); d.rectangle([0, h * 0.6, w, h], fill=(54, 86, 118))
            for j in range(6): [d.arc([w * (0.2 * k - 0.1 + 0.1 * (j % 2)), h * (0.64 + 0.06 * j), w * (0.2 * k + 0.1 + 0.1 * (j % 2)), h * (0.72 + 0.06 * j)], 190, 350, fill=(178, 200, 206), width=4) for k in range(7)]
            d.pieslice([w * 0.2, h * 0.62, w * 0.7, h * 0.8], 10, 170, fill=(76, 46, 34)); d.polygon([(w * 0.44, h * 0.7), (w * 0.44, h * 0.46), (w * 0.64, h * 0.68)], fill=(244, 236, 214))
        else:
            d.rectangle([0, 0, w, h], fill=(222, 196, 140)); d.ellipse([w * 0.02, h * 0.62, w * 0.7, h * 0.84], fill=(72, 112, 78)); d.ellipse([w * 0.44, h * 0.74, w * 1.05, h * 0.94], fill=(94, 134, 88)); d.line([(w * 0.5, h * 0.8), (w * 0.52, h * 0.44)], fill=(86, 118, 70), width=9)
            for a, c in ((-1.1, (214, 96, 104)), (1.1, (214, 96, 104)), (-0.62, (228, 126, 128)), (0.62, (228, 126, 128)), (0.0, (242, 168, 162))): x, y, l = w * 0.52, h * 0.48, h * 0.32; q = lambda t, r: (x + l * r * math.sin(a + t), y - l * r * math.cos(a + t)); d.polygon([(x, y), q(-0.36, 0.55), q(-0.16, 0.85), q(0, 1), q(0.16, 0.85), q(0.36, 0.55)], fill=c, outline=(170, 62, 78))
            d.line([(w * 0.8, h * 0.78), (w * 0.82, h * 0.4)], fill=(86, 118, 70), width=7); d.ellipse([w * 0.75, h * 0.3, w * 0.89, h * 0.43], fill=(226, 120, 124))
    return f


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; [Q.mat.setdefault(a, Q.mat[b]) for a, b in (('hetre', 'chene'), ('bois', 'chene'))]
    for n, m in (('c-verre', 0.35), ('c-vert', 0.1), ('c-ambre', 0.1), ('c-inox', 0.75), ('c-cuivre', 0.7), ('c-or', 0.6)): x, l, y, long, _ = Q.mat[n]; Q.mat[n] = (x, l, y, long, True); Q.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)
    R = random.Random(9); g = lambda c, f: teinte(R, c, f)
    CA._colonnes(Q, 'carreau', [z for k in range(19) for c in [g((118, 114, 108), 0.12)] for z in ((DALLE * k, DALLE * (k + 1), c), (DALLE * k, DALLE * k + 1, (70, 68, 66)))])            # de l'ardoise
    CA._colonnes(Q, 'metro', [z for k in range(72) for c in [g(R.choice(((96, 150, 140), (74, 128, 122), (118, 168, 152))), 0.1)] for z in ((BAGUETTE * k, BAGUETTE * (k + 1), c), (BAGUETTE * k, BAGUETTE * k + 1, (206, 204, 192)))])      # des baguettes de grès vert d'eau
    _mur(Q)
    for n, c in (('ramen', (176, 100, 42)), ('pho', (196, 148, 82)), ('riz', (240, 232, 214))): Q.tuile(n, feuille(48, 48, c, _plat(n)) * 1.25, 0.45)
    Q.tuile('soupe', feuille(48, 48, (188, 128, 66), lambda d, w, h: [d.ellipse([w * x, h * y, w * (x + r), h * (y + r)], fill=c) for x, y, r, c in ((0.2, 0.2, 0.22, (246, 238, 214)), (0.55, 0.3, 0.2, (246, 238, 214)), (0.3, 0.6, 0.2, (240, 230, 204)), (0.62, 0.62, 0.1, (74, 124, 54)), (0.5, 0.12, 0.08, (74, 124, 54)), (0.12, 0.5, 0.09, (92, 140, 64)), (0.75, 0.15, 0.09, (32, 44, 34)))]) * 1.25, 0.4)
    Q.tuile('noren-indigo', feuille(96, 40, (38, 56, 92), _noren(1)) * 1.25, 0.95); Q.tuile('noren-rouge', feuille(96, 40, (172, 36, 30), _noren(0)) * 1.25, 0.95)
    Q.tuile('menu', feuille(128, 52, (226, 188, 138), _menu) * 1.2, 0.9); Q.tuile('estampe', feuille(64, 88, (236, 222, 190), _estampe(1)) * 1.15, 0.85); Q.tuile('lotus', feuille(64, 88, (222, 196, 140), _estampe(0)) * 1.15, 0.85); Q.tuile('ardoise', feuille(64, 104, (38, 41, 42), _ardoise) * 1.35, 0.95)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def rond(A, nom, s, d, z, r, a=0.0, bombe=0.0):
    """Une image pliée dans un disque : quatre quartiers, un carré de l'image chacun."""
    K = [(s + r * math.cos(a + k * math.pi / 4), d + r * math.sin(a + k * math.pi / 4), z) for k in range(8)]; m = (s, d, z + bombe); u = (nom,)
    for P, q in (((m, K[0], K[1], K[2]), (0.5, 0.5, 1, 1)), ((K[4], m, K[2], K[3]), (0, 0.5, 0.5, 1)), ((K[5], K[6], m, K[4]), (0, 0, 0.5, 0.5)), ((K[6], K[7], K[0], m), (0.5, 0, 1, 0.5))): A.face(list(P), (nom, q), (0, 0, 1))
def bol(A, s, d, z, r, m, dedans=None, plat=None, a=0.0, n=9, bord=None):
    """Un bol sur son pied ; `plat` : l'image de ce qu'il contient, sinon il est vide."""
    A.tour(s, d, z, [(r * 0.42, 0), (r * 0.46, r * 0.12), (r * 0.86, r * 0.42), (r, r * 0.8)], m, n); A.tour(s, d, z + r * 0.8, [(r, 0), (r * 0.94, 0.002), (r * 0.9, -r * 0.16)], bord or dedans or m, n)
    rond(A, plat, s, d, z + r * 0.66, r * 0.95, a, r * 0.09) if plat else A.tour(s, d, z, [(r * 0.9, r * 0.64), (0, r * 0.3)], dedans or m, n)
def baguettes(A, s, d, z, a, l=0.22, m='sombre'):
    """Une paire de baguettes sur son repose-baguettes."""
    c, q = math.cos(a), math.sin(a); f = lambda x, y, h: (s + x * c - y * q, d + x * q + y * c, z + h); A.bloc(*sorted((f(l * 0.3, 0, 0)[0] - 0.012, f(l * 0.3, 0, 0)[0] + 0.012)), *sorted((f(l * 0.3, 0, 0)[1] - 0.012, f(l * 0.3, 0, 0)[1] + 0.012)), z, z + 0.01, 'c-celadon', 'fgdh')
    for y in (-0.006, 0.006): tube(A, [f(-l / 2, y * 1.6, 0.006), f(l / 2, y, 0.014)], 0.0035, m, 4)
def coupelle(A, s, d, z, r, m, contenu, tas=0.0): A.tour(s, d, z, [(r * 0.6, 0), (r, r * 0.45)], m, 8); A.tour(s, d, z + r * 0.34, [(r * 0.94, 0), (r * 0.5, tas * 0.8), (0, tas)], contenu, 8)
def poke(A, s, d, z, r, m): A.tour(s, d, z, [(r * 0.8, 0), (r, r * 0.3), (0, r * 0.3)], m, 8)
def feuilles(A, R, s, d, z, n, l, r=0.04):
    for k in range(n): a = 2.4 * k + R.uniform(-0.3, 0.3); p = (s + r * 0.4 * math.cos(a), d + r * 0.4 * math.sin(a), z); feuille_(A, p, (p[0] + math.cos(a), p[1] + math.sin(a), z + R.uniform(0.3, 0.9)), l * R.uniform(0.8, 1.15), l * 0.5, 'c-feuille2' if k % 3 else 'c-feuille')


def tabouret(A):
    """Le tabouret du comptoir : une rondelle de bois clair creusée, quatre pieds droits, un cadre pour les pieds."""
    A.tour(0, 0, 0.68, [(0.15, 0), (0.17, 0.012), (0.17, 0.04), (0.155, 0.05), (0, 0.042)], 'chene', 12); q = 0.115
    for x in (-1, 1):
        for y in (-1, 1): tube(A, [(q * 0.85 * x, q * 0.85 * y, 0.69), (0.155 * x, 0.155 * y, 0.0)], 0.016, 'chene', 4)
        tube(A, [(0.143 * x, -0.143, 0.26), (0.143 * x, 0.143, 0.26)], 0.011, 'chene', 4); tube(A, [(-0.136, 0.136 * x, 0.32), (0.136, 0.136 * x, 0.32)], 0.011, 'chene', 4)
def chaise(assise, m):
    """La chaise de salle : pieds droits, trois lattes au dossier, une galette. Le dossier est vers le fond."""
    def f(A):
        for x in (-1, 1): A.bloc(0.17 * x - 0.016, 0.17 * x + 0.016, 0.155, 0.187, 0, 0.43, m, 'fgda'); tube(A, [(0.17 * x, -0.2, 0.0), (0.17 * x, -0.17, 0.44), (0.17 * x, -0.225, 0.86)], 0.019, m, 4); tube(A, [(0.17 * x, 0.17, 0.2), (0.17 * x, -0.18, 0.2)], 0.01, m, 4)
        A.bloc(-0.2, 0.2, -0.19, 0.195, 0.41, 0.44, m, 'fgda'); A.moulure(-0.185, 0.185, [(0.185, 0.44), (0.185, 0.462), (0.165, 0.475), (-0.15, 0.475), (-0.17, 0.44)], assise); [A.joue(0.185 * g, -0.16, 0.18, 0.44, 0.47, assise, g) for g in (-1, 1)]
        for z in (0.6, 0.7, 0.8): y = -0.17 - 0.055 * (z - 0.44) / 0.42; deux(A, [(-0.165, y, z - 0.03), (0.165, y, z - 0.03), (0.165, y - 0.008, z + 0.03), (-0.165, y - 0.008, z + 0.03)], m, (0, 1, 0.1))
    return f
def tabouret_bas(A):
    """Le petit tabouret des soupes de rue : une assise tressée, un pied en X."""
    A.tour(0, 0, 0.41, [(0.165, 0), (0.18, 0.015), (0.175, 0.045), (0.12, 0.052), (0, 0.045)], 'osier', 12, rangs=True)
    for x in (-1, 1): [tube(A, [(0.14 * x, 0.13 * y, 0.0), (-0.12 * x, 0.12 * y, 0.415)], 0.014, 'sombre', 4) for y in (-1, 1)]
    for x in (-1, 1): tube(A, [(0.105 * x, -0.128, 0.056), (0.105 * x, 0.128, 0.056)], 0.009, 'sombre', 4)
def table(m):
    """Une table à deux, plateau épais et piètement en H."""
    def f(A):
        A.bloc(-0.37, 0.37, -0.32, 0.32, TABLE - 0.038, TABLE, m, 'fgdah', 0.5); A.bloc(-0.31, 0.31, -0.025, 0.025, 0.24, 0.28, m, 'fah')
        for x in (-0.31, 0.27): [A.bloc(x, x + 0.04, y - 0.02, y + 0.02, 0, TABLE - 0.038, m, 'fgda') for y in (-0.25, 0.25)]; A.bloc(x + 0.005, x + 0.035, -0.23, 0.23, 0.22, 0.26, m, 'gdh')
    return f
def table_grill(A):
    """La table à griller : un foyer rond dans le plateau, sa grille, les braises, la viande et les poivrons."""
    table('sombre')(A); z = TABLE; R = random.Random(3); A.tour(0, 0, z, [(0.19, 0), (0.19, 0.012), (0.165, 0.014), (0.16, 0.002)], 'c-inox', 16); A.tour(0, 0, z + 0.003, [(0.162, 0), (0, 0)], 'c-braise', 14, k=1.35)
    for k in range(9): y = -0.14 + 0.035 * k; l = math.sqrt(0.164 ** 2 - y * y); A.bloc(-l, l, y - 0.004, y + 0.004, z + 0.012, z + 0.017, 'c-pierre', 'fh')
    for k in range(8): a = 0.8 * k; x, y, l = 0.085 * math.cos(a) * R.uniform(0.5, 1.1), 0.085 * math.sin(a) * R.uniform(0.7, 1.1), R.uniform(0.03, 0.042); c, q = math.cos(a * 1.7), math.sin(a * 1.7); P = [(x + u * l * c - v * 0.017 * q, y + u * l * q + v * 0.017 * c, z + 0.018 + w) for u, v, w in ((-1, -1, 0.002), (1, -0.8, 0.008), (0.9, 1, 0.003), (-1, 0.8, 0.009))]; A.face(P, 'croute' if k % 3 else 'c-feuille2', (0, 0, 1))


# ce qui se mange, posé sur une table ou au bord du comptoir : le mangeur est à gauche (`s` négatif)
def ramen(A): bol(A, 0.0, 0.0, 0, 0.108, 'c-rouge', 'c-noir', 'ramen', 0.6, 10); baguettes(A, -0.02, -0.165, 0, 0.1); tube(A, [(0.05, 0.03, 0.08), (0.12, 0.07, 0.115)], 0.006, 'c-noir', 4); coupelle(A, 0.14, -0.1, 0, 0.032, 'c-porcelaine', 'c-vin'); tasse(A, 0.12, 0.17, 0, 0.034, 0.07, 'c-celadon', 'c-vert', 1.0)
def pho(A):
    """La soupe, son assiette d'herbes, le citron vert et le piment."""
    R = random.Random(5); bol(A, 0.0, -0.02, 0, 0.115, 'c-porcelaine', None, 'pho', 1.1, 10, 'c-bleu'); CA.assiette(A, 0.05, 0.19, 0, 0.085, 'c-porcelaine'); feuilles(A, R, 0.045, 0.19, 0.012, 9, 0.062); [A.tour(x, y, 0.01, [(0.017, 0), (0.012, 0.012), (0, 0.015)], 'c-feuille2', 6) for x, y in ((0.1, 0.16), (0.095, 0.215))]
    A.fuseau((0.02, 0.13, 0.018), (0.07, 0.135, 0.02), 0.006, 'c-piment', 5, 2); baguettes(A, -0.03, -0.175, 0, -0.12, m='c-rouge2'); coupelle(A, 0.15, -0.09, 0, 0.03, 'c-porcelaine', 'c-piment')
def bibimbap(A):
    """Le bol de pierre brûlant sur son socle, trois petits plats d'accompagnement, la cuiller et les baguettes de métal."""
    A.bloc(-0.12, 0.12, -0.12, 0.12, 0, 0.016, 'sombre', 'fgdh'); A.tour(0, 0, 0.016, [(0.07, 0), (0.1, 0.035), (0.108, 0.078), (0.098, 0.08), (0.094, 0.066)], 'c-pierre', 12); rond(A, 'riz', 0, 0, 0.082, 0.096, 0.4, 0.014)
    for x, y, m, h in ((0.17, -0.12, 'c-piment', 0.018), (0.185, 0.0, 'c-feuille2', 0.014), (0.17, 0.12, 'c-citron', 0.012)): coupelle(A, x, y, 0, 0.044, 'c-porcelaine', m, h)
    baguettes(A, -0.04, 0.185, 0, 0.0, 0.2, 'c-inox'); CA.cuillere(A, 0.03, 0.215, 0.004, 0.0, 0.12)
def nigiri(A, s, d, z, m, a, R):
    c, q = math.cos(a), math.sin(a); f = lambda x, y, h: (s + x * c - y * q, d + x * q + y * c, z + h); l, w = 0.027 * R.uniform(0.94, 1.06), 0.0125
    for (x0, y0), (x1, y1) in (((-l, -w), (l, -w)), ((l, -w), (l, w)), ((l, w), (-l, w)), ((-l, w), (-l, -w))): A.face([f(x0, y0, 0), f(x1, y1, 0), f(x1 * 0.92, y1 * 0.9, 0.018), f(x0 * 0.92, y0 * 0.9, 0.018)], 'c-riz', (c * (x0 + x1) - q * (y0 + y1), q * (x0 + x1) + c * (y0 + y1), 0.01))
    P = [(-l * 1.18, 0.011), (-l * 0.7, 0.024), (l * 0.7, 0.025), (l * 1.2, 0.012)]
    for (x0, h0), (x1, h1) in zip(P, P[1:]): A.face([f(x0, -w * 1.1, h0), f(x1, -w * 1.1, h1), f(x1, w * 1.1, h1), f(x0, w * 1.1, h0)], m, (0, 0, 1)); [A.face([f(x0, g * w * 1.1, h0 - 0.006), f(x1, g * w * 1.1, h1 - 0.006), f(x1, g * w * 1.1, h1), f(x0, g * w * 1.1, h0)], m, (-g * q, g * c, 0)) for g in (1, -1)]
    if m != 'c-algue': [A.face([f(x, -w * 1.1, 0.0256), f(x + 0.004, -w * 1.1, 0.0256), f(x + 0.009, w * 1.1, 0.0256), f(x + 0.005, w * 1.1, 0.0256)], 'c-creme', (0, 0, 1)) for x in (-l * 0.5, l * 0.05)]
def maki(A, s, d, z, m, r=0.0155, h=0.024): A.tour(s, d, z, [(r, 0), (r, h)], 'c-algue', 8); A.tour(s, d, z + h, [(r * 0.9, 0), (0, 0.002)], 'c-riz', 8); A.tour(s, d, z + h, [(r * 0.4, 0.0022), (0, 0.004)], m, 5)
def sushis(A):
    """Six nigiris et des makis sur une planchette à deux pieds, le gingembre, la sauce."""
    R = random.Random(8); A.bloc(-0.075, 0.075, -0.15, 0.15, 0.022, 0.034, 'chene', 'fgdh'); [A.bloc(-0.07, 0.07, y - 0.008, y + 0.008, 0, 0.022, 'chene', 'fgd') for y in (-0.09, 0.09)]
    for k in range(6): nigiri(A, -0.036, -0.118 + 0.047 * k + R.uniform(-0.004, 0.004), 0.034, ('c-saumon', 'c-thon', 'c-crevette', 'c-saumon', 'c-citron', 'c-thon')[k], 0.1 + R.uniform(-0.12, 0.12), R)
    for k in range(5): maki(A, 0.038 + 0.012 * (k % 2), -0.118 + 0.04 * k, 0.034, ('c-saumon', 'c-feuille2', 'c-thon', 'c-saumon', 'c-feuille2')[k])
    A.tour(0.042, 0.105, 0.034, [(0.018, 0), (0.012, 0.012), (0, 0.016)], 'c-crevette', 6); A.tour(0.043, 0.135, 0.034, [(0.01, 0), (0, 0.013)], 'c-feuille2', 5); coupelle(A, 0.13, 0.08, 0, 0.034, 'c-bleu', 'c-vin'); baguettes(A, -0.14, 0.0, 0, 1.55)
def bento(A):
    """La boîte laquée à cases : riz au sésame, saumon, légumes, beignets."""
    R = random.Random(6); w, p, h = 0.135, 0.1, 0.045
    for q in ((-w, -w + 0.008, -p, p), (w - 0.008, w, -p, p), (-w, w, -p, -p + 0.008), (-w, w, p - 0.008, p), (-0.004, 0.004, -p, p), (-w, w, -0.004, 0.004)): A.bloc(*q, 0, h, 'c-noir', 'fgdah')
    for x, y, m, z in ((-0.067, 0.05, 'c-riz', 0.034), (0.067, 0.05, 'c-feuille2', 0.022), (-0.067, -0.05, 'c-rouge2', 0.016), (0.067, -0.05, 'c-rouge2', 0.016)): A.plat(x - 0.062, x + 0.062, y - 0.045, y + 0.045, z, m)
    A.tour(-0.067, 0.05, 0.034, [(0.035, 0), (0.022, 0.012), (0, 0.016)], 'c-riz', 8); A.tour(-0.067, 0.05, 0.049, [(0.009, 0), (0, 0.007)], 'c-thon', 6); [A.fuseau((-0.105 + 0.035 * k, -0.08, 0.034), (-0.1 + 0.035 * k, -0.02, 0.036), 0.016, 'c-saumon', 5, 2, 0.6, 0.6) for k in range(3)]
    for k in range(4): x, y = 0.04 + 0.018 * k, -0.05 + R.uniform(-0.02, 0.02); A.fuseau((x - 0.012, y - 0.025, 0.036), (x + 0.012, y + 0.025, 0.046), 0.013, 'c-mie', 6, 2, 0.8, 0.5)
    for k in range(5): A.tour(0.03 + 0.019 * k, 0.05 + R.uniform(-0.024, 0.024), 0.022, [(0.014, 0), (0.009, 0.014), (0, 0.018)], ('c-feuille', 'c-saumon', 'c-feuille2', 'c-citron', 'c-feuille')[k], 6)
    bol(A, 0.0, -0.185, 0, 0.055, 'c-rouge2', 'c-noir', 'soupe', 0.3, 10); baguettes(A, 0.0, 0.135, 0, 0.0)
def panier(A, s, d, z, r, h=0.062, n=12, bas=True): b = 0.014; bas and A.tour(s, d, z, [(r + 0.002, 0), (r + 0.002, b)], 'c-canne', n); A.tour(s, d, z, [(r, b if bas else 0), (r, h - b)], 'osier', n); A.tour(s, d, z, [(r + 0.002, h - b), (r + 0.002, h)], 'c-canne', n)
def bouchee(A, s, d, z, r, m, a): A.tour(s, d, z, [(r * 0.85, 0), (r, r * 0.4), (r * 0.62, r * 0.92), (0, r * 1.08)], m, 6); A.tour(s, d, z + r * 1.0, [(r * 0.16, 0), (0, r * 0.14)], 'c-citron' if a else 'c-riz', 5)
def vapeur(A):
    """Un panier ouvert de brioches et de bouchées, son couvercle posé contre, la sauce."""
    R = random.Random(4); panier(A, 0, 0, 0, 0.115, 0.062, 10); panier(A, 0, 0, 0.062, 0.115, 0.05, 10, False); A.tour(0, 0, 0.09, [(0.112, 0), (0, 0)], 'c-feuille2', 12)
    for k in range(6): a = 2 * math.pi * k / 6 + 0.2; q = R.uniform(0.92, 1.08); bouchee(A, 0.067 * math.cos(a), 0.067 * math.sin(a), 0.09, 0.034 * q, 'c-riz' if k % 2 else 'c-mie', k % 2 == 0)
    bouchee(A, 0, 0, 0.092, 0.03, 'c-crevette', 1); coupelle(A, 0.165, 0.06, 0, 0.034, 'c-porcelaine', 'c-vin'); coupelle(A, 0.17, -0.03, 0, 0.03, 'c-porcelaine', 'c-piment'); baguettes(A, -0.03, 0.165, 0, 0.08, m='c-rouge2')
def the(A):
    """La théière de fonte et deux gobelets de grès sans anse."""
    theiere(A, 0.02, -0.03, 0, 0.066, 'c-pierre', 0.5, 'c-or'); [(A.tour(x, y, 0, [(0.022, 0), (0.032, 0.02), (0.033, 0.058)], m, 9), A.tour(x, y, 0.046, [(0.0325, 0), (0, 0)], 'c-feuille2', 9)) for x, y, m in ((-0.13, 0.07, 'c-celadon'), (0.14, 0.1, 'c-bleu'))]
def pot_baguettes(A):
    """Ce qui reste sur chaque table : un pot de baguettes, la sauce brune, l'huile pimentée."""
    R = random.Random(7); A.tour(0, 0, 0, [(0.034, 0), (0.038, 0.1), (0.033, 0.1), (0.031, 0.08)], 'c-bleu', 9)
    for k in range(9): a = 2.4 * k; r = 0.02 * math.sqrt((k + 0.5) / 9); x, y = r * math.cos(a), r * math.sin(a); tube(A, [(x, y, 0.06), (x * 2.3, y * 2.3, 0.2 + R.uniform(-0.012, 0.012))], 0.0032, 'c-canne' if k % 3 else 'c-rouge2', 3)
    A.tour(0.085, 0.02, 0, [(0.027, 0), (0.029, 0.05), (0.013, 0.085), (0.012, 0.1)], 'c-vin', 8); A.tour(0.085, 0.02, 0.1, [(0.016, 0), (0.014, 0.022), (0, 0.026)], 'c-rouge', 7); A.tour(-0.08, 0.03, 0, [(0.028, 0), (0.028, 0.05)], 'c-piment', 8); A.tour(-0.08, 0.03, 0.05, [(0.029, 0), (0.029, 0.014), (0, 0.018)], 'c-inox', 8)


# le comptoir
def caisse_sushi(A):
    """La vitrine froide du maître sushi : filets de poisson, crevettes et rouleaux sur la glace, derrière un verre bombé."""
    R = random.Random(9); w, p = 0.62, 0.16; A.bloc(-w, w, -p, p, 0, 0.075, 'c-inox', 'fgda'); A.plat(-w, w, -p, p, 0.075, 'c-porcelaine', True, 0.4)
    for x in (-w + 0.006, w - 0.006): tube(A, [(x, p - 0.008, 0.07), (x, p - 0.015, 0.19), (x, p - 0.07, 0.25), (x, -p + 0.01, 0.26), (x, -p + 0.01, 0.07)], 0.006, 'c-inox', 3)
    for y, z in ((p - 0.07, 0.25), (-p + 0.01, 0.26), (p - 0.012, 0.13)): tube(A, [(-w, y, z), (w, y, z)], 0.004, 'c-verre', 3)
    A.face([(-w, p - 0.07, 0.253), (w, p - 0.07, 0.253), (w, p - 0.1, 0.255), (-w, p - 0.1, 0.255)], 'c-verre', (0, 0, 1)); x = -w + 0.08; k = 0
    while x < w - 0.06:
        m = ('c-saumon', 'c-thon', 'c-riz', 'c-crevette', 'c-saumon', 'c-citron', 'c-thon')[k % 7]; l = R.uniform(0.05, 0.075)
        if k % 7 == 3: [A.fuseau((x - 0.035 + 0.03 * j, -0.05 + R.uniform(-0.01, 0.01), 0.092), (x - 0.03 + 0.03 * j, 0.1, 0.09), 0.013, m, 5, 2, 0.8, 0.3) for j in range(4)]; x += 0.15; k += 1; continue
        A.moulure(x - l, x + l, [(0.12, 0.076), (0.115, 0.1 + R.uniform(0, 0.01)), (0.05, 0.12 + R.uniform(0, 0.012)), (-0.09, 0.11), (-0.11, 0.076)], m); [A.face([(x + g * l, 0.12, 0.076), (x + g * l, 0.115, 0.1), (x + g * l, 0.05, 0.118), (x + g * l, -0.1, 0.09)], m, (g, 0, 0)) for g in (-1, 1)]
        if m != 'c-citron': [A.face([(x + q, 0.1165, 0.1), (x + q + 0.006, 0.1165, 0.1), (x + q + 0.022, 0.052, 0.1335), (x + q + 0.016, 0.052, 0.1335)], 'c-creme' if m != 'c-riz' else 'c-crevette', (0, 0.4, 1)) for q in (-l * 0.7, -l * 0.15, l * 0.4)]
        else: A.bloc(x - l * 0.1, x + l * 0.1, -0.09, 0.121, 0.077, 0.133, 'c-algue', 'fh')
        x += 2 * l + 0.022; k += 1
    feuilles(A, R, w - 0.05, 0.1, 0.076, 4, 0.05); feuilles(A, R, -w + 0.03, 0.12, 0.076, 3, 0.045)
def tour_vapeur(n, graine):
    """Une pile de paniers vapeur, un peu de travers, sur sa marmite."""
    def f(A):
        R = random.Random(graine); A.tour(0, 0, 0, [(0.158, 0), (0.158, 0.1), (0.168, 0.108), (0.14, 0.11)], 'c-inox', 12); [tube(A, [(g * 0.155, 0.03, 0.075), (g * 0.19, 0.0, 0.08), (g * 0.155, -0.03, 0.075)], 0.007, 'c-inox', 4) for g in (-1, 1)]; z = 0.108
        for k in range(n): x, y = R.uniform(-0.007, 0.007), R.uniform(-0.007, 0.007); panier(A, x, y, z, 0.14, 0.068, 12, k == 0); z += 0.068
        A.tour(0, 0, z, [(0.146, 0), (0.138, 0.016), (0.07, 0.034), (0, 0.04)], 'osier', 12); tube(A, [(-0.03, 0, z + 0.034), (0, 0, z + 0.062), (0.03, 0, z + 0.034)], 0.006, 'c-canne', 4)
    return f
def marmite(A):
    """La marmite de bouillon, sa louche, un oignon et des os qui flottent."""
    A.tour(0, 0, 0, [(0.18, 0), (0.18, 0.27), (0.19, 0.275), (0.19, 0.285), (0.172, 0.285), (0.17, 0.25)], 'c-inox', 13); rond(A, 'soupe', 0, 0, 0.252, 0.172, 0.2, 0.004)
    for x in (-1, 1): tube(A, [(0.18 * x, 0.045, 0.2), (0.232 * x, 0.04, 0.21), (0.232 * x, -0.04, 0.21), (0.18 * x, -0.045, 0.2)], 0.008, 'c-inox', 4)
    tube(A, [(0.03, 0.02, 0.25), (0.1, 0.03, 0.4), (0.125, 0.03, 0.46), (0.145, 0.03, 0.45)], 0.007, 'c-inox', 4); [A.tour(x, y, 0.25, [(r, 0), (r * 0.8, r * 0.5), (0, r * 0.75)], m, 7) for x, y, r, m in ((-0.07, 0.05, 0.04, 'c-mie'), (0.04, -0.08, 0.034, 'c-riz'), (-0.05, -0.07, 0.022, 'c-feuille2'))]
def bols(A):
    """Des bols empilés, prêts à servir : trois couleurs, des piles inégales."""
    R = random.Random(12)
    for x, y, n, r, m, b in ((-0.2, -0.02, 4, 0.085, 'c-rouge', 'c-noir'), (0.0, 0.03, 3, 0.09, 'c-porcelaine', 'c-bleu'), (0.19, -0.02, 4, 0.072, 'c-celadon', 'c-celadon')):
        for k in range(n):
            a, c = x + R.uniform(-0.004, 0.004), y + R.uniform(-0.004, 0.004); z = 0.026 * k
            if k == n - 1: bol(A, a, c, z, r, m, b, n=8)
            else: A.tour(a, c, z, [(r * 0.42, 0), (r * 0.46, r * 0.12)] * (k == 0) + [(r * 0.86, r * 0.42), (r * 0.965, r * 0.68)], m, 8); A.tour(a, c, z, [(r * 0.965, r * 0.68), (r, r * 0.8)], b, 8)
def sakes(A):
    """Trois grandes bouteilles et un petit tonnelet, étiquettes blanches à dessin rond."""
    R = random.Random(14)
    for x, y, h, m, t in ((-0.2, 0.0, 0.37, 'c-vert', 'c-rouge'), (-0.09, 0.03, 0.34, 'c-ambre', 'c-indigo'), (0.025, -0.01, 0.38, 'c-bleu', 'c-or')):
        r = 0.048; A.tour(x, y, 0, [(r * 0.94, 0), (r, 0.012), (r, h * 0.55), (r * 0.8, h * 0.66), (r * 0.32, h * 0.8), (r * 0.3, h * 0.93)], m, 8); A.tour(x, y, h * 0.92, [(r * 0.4, 0), (r * 0.4, h * 0.07), (0, h * 0.075)], 'c-or' if t != 'c-or' else 'c-rouge', 7)
        K = [math.pi / 2 + (k - 1.5) * 0.55 for k in range(4)]
        for a, b in zip(K, K[1:]): A.face([(x + r * 1.02 * math.cos(q), y + r * 1.02 * math.sin(q), z) for q, z in ((a, h * 0.1), (b, h * 0.1), (b, h * 0.5), (a, h * 0.5))], 'c-riz', (math.cos((a + b) / 2), math.sin((a + b) / 2), 0))
        q = [(x + 0.018 * math.cos(t_), y + r * 1.03, h * 0.32 + 0.022 * math.sin(t_)) for t_ in (2 * math.pi * k / 8 for k in range(8))]; [A.face([(x, y + r * 1.03, h * 0.32), q[k], q[(k + 1) % 8]], t, (0, 1, 0)) for k in range(8)]
    A.tour(0.18, 0, 0, [(0.075, 0), (0.092, 0.07), (0.092, 0.12), (0.08, 0.19), (0, 0.19)], 'osier', 10); [A.tour(0.18, 0, z, [(0.094 - q, 0), (0.094 - q, 0.012)], 'c-canne', 10) for z, q in ((0.045, 0.004), (0.095, 0.0), (0.145, 0.004))]; A.tour(0.18, 0, 0.19, [(0.02, 0), (0.02, 0.012), (0, 0.014)], 'c-rouge', 6)
def chat(A):
    """Le chat de porcelaine qui salue, collier rouge et grelot : le nôtre a une tache sur l'œil."""
    A.tour(0, 0, 0, [(0.07, 0), (0.09, 0.008), (0.09, 0.022), (0, 0.022)], 'c-rouge', 9); A.tour(0, 0, 0.022, [(0.066, 0), (0.078, 0.035), (0.068, 0.09), (0.045, 0.125)], 'c-porcelaine', 9); A.tour(0, 0, 0.14, [(0.046, 0), (0.05, 0.007), (0.046, 0.015)], 'c-rouge', 10); A.tour(0, 0.052, 0.125, [(0, 0), (0.012, 0.01), (0, 0.022)], 'c-or', 6)
    A.tour(0, 0.004, 0.15, [(0.044, 0), (0.063, 0.025), (0.064, 0.05), (0.046, 0.08), (0, 0.094)], 'c-porcelaine', 9)
    for g in (-1, 1):
        a, b, c = (g * 0.018, 0.006, 0.233), (g * 0.058, 0.006, 0.208), (g * 0.05, 0.006, 0.262); deux(A, [a, b, c], 'c-porcelaine', (0, 1, 0.2)); A.face([(0.8 * a[0] + 0.1 * (b[0] + c[0]) , 0.009, 0.8 * a[2] + 0.1 * (b[2] + c[2])), (0.8 * b[0] + 0.1 * (a[0] + c[0]), 0.009, 0.8 * b[2] + 0.1 * (a[2] + c[2])), (0.8 * c[0] + 0.1 * (a[0] + b[0]), 0.009, 0.8 * c[2] + 0.1 * (a[2] + b[2]))], 'c-crevette', (0, 1, 0))
        A.face([(g * 0.032, 0.063, 0.195), (g * 0.016, 0.0685, 0.196), (g * 0.017, 0.0675, 0.205), (g * 0.03, 0.062, 0.207)], 'c-noir', (0, 1, 0)); A.fuseau((g * 0.03, 0.055, 0.026), (g * 0.03, 0.085, 0.03), 0.02, 'c-porcelaine', 6, 2, 0.9, 0.5)
    A.face([(-0.006, 0.069, 0.188), (0.006, 0.069, 0.188), (0, 0.07, 0.181)], 'c-crevette', (0, 1, 0)); A.fuseau((0.062, 0.02, 0.1), (0.085, 0.045, 0.245), 0.019, 'c-porcelaine', 7, 3, 1.0, 0.7); A.fuseau((-0.055, 0.045, 0.1), (-0.03, 0.075, 0.075), 0.017, 'c-porcelaine', 6, 2, 1.0, 0.7)
    P = [(0.022 * math.cos(t) - 0.012, 0.081, 0.078 + 0.033 * math.sin(t)) for t in (2 * math.pi * k / 10 for k in range(10))]; [A.face([(-0.012, 0.084, 0.078), P[k], P[(k + 1) % 10]], 'c-or', (0, 1, 0.1)) for k in range(10)]
def canards(A):
    """Le portant des rôtisseurs : trois canards laqués et une échine, pendus au-dessus de leur bac."""
    w = 0.36; A.bloc(-w, w, -0.12, 0.12, 0, 0.03, 'c-inox', 'fgdah'); [tube(A, [(g * (w - 0.015), 0, 0.03), (g * (w - 0.015), 0, 0.56)], 0.009, 'c-inox', 4) for g in (-1, 1)]; tube(A, [(-w, 0, 0.555), (w, 0, 0.555)], 0.009, 'c-inox', 4); R = random.Random(2)
    for k, x in enumerate((-0.25, -0.085, 0.085)):
        g, h = R.uniform(-0.012, 0.012), R.uniform(-0.015, 0.015); tube(A, [(x, 0, 0.565), (x + g, 0, 0.5 + h)], 0.004, 'c-inox', 3); tube(A, [(x + g, 0, 0.505 + h), (x + g * 1.5, 0.012, 0.45 + h), (x, 0.0, 0.38 + h)], 0.016, 'croute', 4)
        A.tour(x, 0, 0.13 + h, [(0.012, 0), (0.054, 0.055), (0.064, 0.13), (0.05, 0.2), (0.014, 0.275)], 'croute', 7); [A.fuseau((x + q * 0.05, 0.01, 0.33 + h), (x + q * 0.072, 0.015, 0.22 + h), 0.016, 'croute', 4, 2, 0.8, 0.3) for q in (-1, 1)]; [A.fuseau((x + q * 0.03, 0.01, 0.19 + h), (x + q * 0.036, 0.02, 0.085 + h), 0.018, 'croute', 4, 2, 1.0, 0.35) for q in (-1, 1)]
    tube(A, [(0.24, 0, 0.565), (0.24, 0.01, 0.52), (0.24, 0, 0.5)], 0.004, 'c-inox', 3); [A.fuseau((0.215 + 0.045 * k, 0, 0.5), (0.22 + 0.042 * k, 0.006, 0.17 + 0.05 * k), 0.026, 'croute' if k else 'c-rouge2', 6, 3, 0.7, 0.6) for k in range(2)]


# les murs et le sol
def noren(nom, m):
    """Le rideau court pendu au-dessus du comptoir : quatre pans fendus sous leur tringle, 1,5 m ; à poser à z = `LAMPE`, ses attaches finissent au plafond."""
    def f(A):
        w = 0.75; R = random.Random(len(nom)); tube(A, [(-w - 0.05, 0, 0.5), (w + 0.05, 0, 0.5)], 0.014, 'c-canne', 5); [tube(A, [(x, 0, 0.51), (x, 0, HAUT - LAMPE)], 0.005, 'c-noir', 3) for x in (-w + 0.03, w - 0.03)]
        for k in range(4):
            a, b = -w + 2 * w * k / 4 + 0.006, -w + 2 * w * (k + 1) / 4 - 0.006; q = [R.uniform(-0.03, 0.03) for _ in range(3)]; X = [a, (a + b) / 2, b]; Z = [0.5, 0.24, 0.0]; D = lambda i, j: (0.012 if i == 1 else 0) * (0.4 + j) + q[i] * (j / 2) ** 2
            for i in range(2):
                for j in range(2):
                    P = [(X[i], D(i, j + 1), Z[j + 1]), (X[i + 1], D(i + 1, j + 1), Z[j + 1]), (X[i + 1], D(i + 1, j), Z[j]), (X[i], D(i, j), Z[j])]; U = [(x + w) / (2 * w) for x in (X[i], X[i + 1])]; g = 0.25 if i == 0 else -0.25
                    A.face(P, (nom, (U[0], Z[j + 1] / 0.5, U[1], Z[j] / 0.5)), (-g, 1, 0)); A.face([P[1], P[0], P[3], P[2]], (nom, (1 - U[1], Z[j + 1] / 0.5, 1 - U[0], Z[j] / 0.5)), (g, -1, 0))
            for x in (a + 0.06, b - 0.06): A.bloc(x - 0.014, x + 0.014, -0.017, 0.017, 0.485, 0.518, m, 'fah')
    return f
def lattes(A):
    """La carte à la japonaise : sept lattes de bois pendues à une réglette, un dessin et un prix sur chacune."""
    A.bloc(-0.56, 0.56, -0.02, 0.02, 0.2, 0.235, 'sombre', 'fahbgd'); R = random.Random(3)
    for k in range(7): x = -0.465 + 0.155 * k; h, g = R.uniform(-0.006, 0.006), R.uniform(-0.004, 0.004); [A.face([(x + s * 0.066 + g, 0.012 * s, h - 0.21) if 0 else (x - s * 0.066 + g, 0.012 * s, -0.2 + h), (x + s * 0.066 + g, 0.012 * s, -0.2 + h), (x + s * 0.066, 0.012 * s, 0.19 + h), (x - s * 0.066, 0.012 * s, 0.19 + h)], ('menu', (k / 7 + 0.004, 0, (k + 1) / 7 - 0.004, 1)), (0, s, 0)) for s in (1, -1)]; [A.joue(x + q * 0.066, -0.012, 0.012, -0.2 + h, 0.19 + h, 'chene', q) for q in (-1, 1)]
def cadre(nom):
    """Une image sous baguette sombre."""
    def f(A): w, h = 0.24, 0.33; image(A, nom, 2 * w, -h, h, 0.0, 0.006); [A.bloc(-w - 0.022, w + 0.022, -0.016, 0.016, z, z + 0.022, 'sombre', 'fahb') for z in (-h - 0.022, h)]; [A.bloc(x, x + 0.022, -0.016, 0.016, -h, h, 'sombre', 'fagd') for x in (-w - 0.022, w)]
    return f
def chapeaux(A):
    """Trois chapeaux coniques accrochés au mur, la pointe vers la salle."""
    for x, z, r, h in ((-0.3, 0.1, 0.2, 0.12), (0.06, -0.16, 0.215, 0.13), (0.36, 0.17, 0.18, 0.11)):
        n = 14; K = [2 * math.pi * k / n for k in range(n + 1)]; p = lambda t, q, d: (x + r * q * math.cos(t), d, z + r * q * math.sin(t)); y = -0.045
        for a, b in zip(K, K[1:]):
            m = (a + b) / 2; N = lambda t: (h * math.cos(t), r, h * math.sin(t)); j = 0
            for q0, q1 in ((1.0, 0.5), (0.5, 0.06)): A.face([p(a, q0, y + h * (1 - q0)), p(b, q0, y + h * (1 - q0)), p(b, q1, y + h * (1 - q1)), p(a, q1, y + h * (1 - q1))], 'osier', N(m), normales=[N(a), N(b), N(b), N(a)], u=[r * q0, r * q0, r * q1, r * q1])
            A.face([p(a, 1.0, y), p(b, 1.0, y), p(b, 1.02, y + 0.008), p(a, 1.02, y + 0.008)], 'c-chocolat', (math.cos(m), 0.3, math.sin(m)))
            A.face([p(a, 0.06, y + h * 0.94), p(b, 0.06, y + h * 0.94), (x, y + h, z)], 'c-rouge', (0, 1, 0))
def eventail(A):
    """Un grand éventail de papier rouge plissé, brins de bois et bord doré."""
    n = 14; o = (0, 0, -0.22); K = [math.pi * (0.06 + 0.88 * k / n) for k in range(n + 1)]; p = lambda k, r: (r * math.cos(K[k]), 0.012 if k % 2 else -0.012, o[2] + r * math.sin(K[k]))
    for k in range(n):
        g = 1 if k % 2 else -1; m = (K[k] + K[k + 1]) / 2; e = (-0.35 * g * math.sin(m), 1, 0.35 * g * math.cos(m))
        for r0, r1, c in ((0.22, 0.45, 'c-rouge'), (0.45, 0.475, 'c-or')): A.face([p(k, r0), p(k + 1, r0), p(k + 1, r1), p(k, r1)], c, e); A.face([p(k, r0), p(k + 1, r0), p(k + 1, r1), p(k, r1)], c, [-v for v in e])
        k % 2 == 0 and deux(A, [(-0.004, 0, o[2]), (0.004, 0, o[2]), p(k + 1, 0.23), p(k, 0.23)], 'sombre', (0, 1, 0))
def etagere(A):
    """Une étagère de 0,96 m garnie de bols, de vases et de théières : elle se lit des deux côtés."""
    w, p = 0.48, 0.105; R = random.Random(21)
    for z in (0.0, 0.36): A.bloc(-w, w, -p, p, z - 0.028, z, 'chene', 'fahbgd', 0.5); [A.bloc(x - 0.01, x + 0.01, -p, -p + 0.012, z - 0.14, z - 0.028, 'c-noir', 'fgda') for x in (-0.36, 0.36)]
    def pile(x, z, n, r, m, b):
        for k in range(n): A.tour(x + R.uniform(-0.003, 0.003), 0, z + 0.03 * k, [(r * 0.45, 0)] * (k == 0) + [(r * 0.86, r * 0.42), (r * 0.965, r * 0.68)], m, 7); A.tour(x, 0, z + 0.03 * k, [(r * 0.965, r * 0.68), (r, r * 0.8)], b, 7)
    def vase(x, z, h, m): E.vase(A, x, 0, z, h, m, 0.34, 7)
    pile(-0.39, 0, 3, 0.07, 'c-porcelaine', 'c-bleu'); vase(-0.24, 0, 0.23, 'c-celadon'); theiere(A, -0.05, 0, 0, 0.066, 'c-pierre', 0.2, 'c-or'); pile(0.17, 0, 2, 0.078, 'c-rouge', 'c-noir'); vase(0.33, 0, 0.17, 'c-bleu')
    vase(-0.4, 0.36, 0.2, 'c-bleu'); pile(-0.24, 0.36, 3, 0.072, 'c-celadon', 'c-celadon'); vase(-0.08, 0.36, 0.27, 'c-porcelaine'); [A.tour(-0.08 + 0.03 * g, 0.0, 0.62, [(0.003, 0), (0.002, 0.2)], 'c-feuille', 3) for g in (-0.3, 0.3)]; feuilles(A, R, -0.08, 0, 0.72, 5, 0.07); theiere(A, 0.12, 0, 0.36, 0.058, 'c-bleu', 2.9, 'c-or'); pile(0.33, 0.36, 4, 0.066, 'c-noir', 'c-rouge')
def bambou(A):
    """Un bouquet de bambous dans un bac sombre, à poser au sol : 1,75 m."""
    R = random.Random(18); A.bloc(-0.2, 0.2, -0.13, 0.13, 0, 0.3, 'sombre', 'fgda'); A.bloc(-0.215, 0.215, -0.145, 0.145, 0.28, 0.32, 'sombre', 'fgdah'); A.plat(-0.19, 0.19, -0.12, 0.12, 0.321, 'c-pierre')
    for k, (x, y, h) in enumerate(((-0.13, 0.03, 1.55), (0.02, -0.05, 1.75), (0.13, 0.02, 1.4))):
        g, z = R.uniform(-0.05, 0.05), 0.32; f = lambda t: (x + g * t, y, 0.32 + (h - 0.32) * t); n = 4; r = 0.0125; m = 'c-feuille2' if k % 2 else 'c-feuille'
        for j in range(n): tube(A, [f(j / n), f((j + 0.97) / n)], r * (1 - 0.08 * j), m, 4); tube(A, [f((j + 0.965) / n), f((j + 0.99) / n)], r * 1.35 * (1 - 0.08 * j), 'c-canne', 4)
        for j in range(7): t = 0.42 + 0.58 * j / 6; a = 2.4 * j + k; p = f(t); feuille_(A, p, (p[0] + math.cos(a), p[1] + 0.8 * math.sin(a), p[2] + R.uniform(-0.5, 0.5)), R.uniform(0.15, 0.22), 0.032, 'c-feuille2' if R.random() < 0.5 else 'c-feuille', 0.2)


# les lampes, posées à z = 1,95 : leur tige finit au plafond de 2,95
def lanterne_rouge(A):
    """La lanterne ronde de soie rouge : côtes, bagues dorées, gland."""
    P = [(0.075, 0.0), (0.16, 0.055), (0.185, 0.12), (0.16, 0.185), (0.075, 0.24)]; A.tour(0, 0, 0, P, 'c-rouge', 10, k=1.75)
    for z in (-0.018, 0.238): A.tour(0, 0, z, [(0.082, 0), (0.082, 0.02)], 'c-or', 10, k=1.2)
    for k in range(5):
        t = 2 * math.pi * k / 5; c, q = math.cos(t), math.sin(t); f = lambda r, z, e: (r * c - e * q, r * q + e * c, z)
        for (r0, z0), (r1, z1) in zip(P, P[1:]): A.face([f(r0 + 0.002, z0, -0.003), f(r0 + 0.002, z0, 0.003), f(r1 + 0.002, z1, 0.003), f(r1 + 0.002, z1, -0.003)], 'c-or', (c, q, 0), k=1.5)
    A.tour(0, 0, -0.16, [(0.02, 0), (0.014, 0.12), (0.004, 0.145)], 'c-rouge', 6, k=1.2); CA.fil(A, 0.25)
def lanterne_papier(A):
    """Le cylindre de papier clair cerclé de bois, comme devant les comptoirs de nuit."""
    P = [(0.09, 0.0)] + [q for k in range(4) for r in ((0.13, 0.148, 0.148, 0.13)[k],) for q in ((r, 0.041 + 0.082 * k), (r - (0.012 if k < 3 else 0.03), 0.082 + 0.082 * k))]
    for k, e in enumerate((1.2, 1.42, 1.32, 1.1)): A.tour(0, 0, 0, P[2 * k:2 * k + 3], 'c-mie', 12, k=e)            # le papier est chaud, plus clair au niveau de l'ampoule : blanc, il brûlait à 3 m (T1052)
    [A.tour(0, 0, z, [(r, 0), (r, 0.024)], 'sombre', 12, k=1.0) for z, r in ((-0.018, 0.092), (0.324, 0.103))]; CA.fil(A, 0.345)
def lanterne_soie(m):
    """La lanterne en goutte des ruelles du Sud : soie de couleur, arêtes de bambou."""
    def f(A):
        P = [(0.03, 0.0), (0.1, 0.06), (0.15, 0.15), (0.14, 0.21), (0.05, 0.28)]; A.tour(0, 0, 0, P, m, 8, k=1.85); A.tour(0, 0, -0.012, [(0.032, 0), (0.032, 0.014)], 'c-canne', 6, k=1.0); A.tour(0, 0, 0.275, [(0.054, 0), (0.05, 0.016)], 'c-canne', 8, k=1.0); A.tour(0, 0, -0.13, [(0.014, 0), (0.009, 0.09), (0.003, 0.12)], m, 5, k=1.3)
        for k in range(8):
            t = 2 * math.pi * k / 8; c, q = math.cos(t), math.sin(t); g = lambda r, z, e: (r * c - e * q, r * q + e * c, z)
            for (r0, z0), (r1, z1) in zip(P, P[1:]): A.face([g(r0 + 0.002, z0, -0.003), g(r0 + 0.002, z0, 0.003), g(r1 + 0.002, z1, 0.003), g(r1 + 0.002, z1, -0.003)], 'c-canne', (c, q, 0), k=1.1)
        CA.fil(A, 0.29)
    return f
def hotte(A):
    """Le bras d'aspiration de cuivre au-dessus d'une table à griller ; à poser à z = `LAMPE`, son tuyau finit au plafond."""
    A.tour(0, 0, -0.36, [(0.15, 0), (0.153, 0.012), (0.075, 0.13), (0.062, 0.16)], 'c-cuivre', 14); A.tour(0, 0, -0.352, [(0.0, 0.05), (0.145, 0.0)], 'c-noir', 10); A.tour(0, 0, -0.2, [(0.06, 0), (0.06, HAUT - LAMPE + 0.2)], 'c-cuivre', 12); [A.tour(0, 0, z, [(0.066, 0), (0.066, 0.035)], 'laiton', 12) for z in (-0.2, 0.45)]; tube(A, [(0.15, 0, -0.33), (0.21, 0.0, -0.33), (0.21, 0, -0.27), (0.12, 0, -0.27)], 0.006, 'c-noir', 4)


PIECES = {
    'tabouret': tabouret, 'tabouret-bas': tabouret_bas, 'chaise-claire': chaise('c-indigo', 'chene'), 'chaise-sombre': chaise('c-rouge', 'sombre'), 'table-claire': table('chene'), 'table-sombre': table('sombre'), 'table-grill': table_grill,
    'ramen': ramen, 'pho': pho, 'bibimbap': bibimbap, 'sushis': sushis, 'bento': bento, 'vapeur': vapeur, 'the': the, 'pot-baguettes': pot_baguettes,
    'caisse-sushi': caisse_sushi, 'tour-vapeur-1': tour_vapeur(4, 1), 'tour-vapeur-2': tour_vapeur(2, 2), 'marmite': marmite, 'bols': bols, 'sakes': sakes, 'chat': chat, 'canards': canards,
    'noren-indigo': noren('noren-indigo', 'c-indigo'), 'noren-rouge': noren('noren-rouge', 'c-rouge2'), 'lattes': lattes, 'estampe': cadre('estampe'), 'lotus': cadre('lotus'), 'chapeaux': chapeaux, 'eventail': eventail, 'etagere': etagere, 'bambou': bambou, 'chevalet': CA.chevalet,
    'lanterne-rouge': lanterne_rouge, 'lanterne-papier': lanterne_papier, 'lanterne-jaune': lanterne_soie('c-citron'), 'lanterne-verte': lanterne_soie('c-feuille2'), 'hotte': hotte}


def sans_dos(f):
    """La pièce sans ses faces tournées vers le fond : on ne la voit que de la rue. Elle se pose donc à 25° de travers au plus."""
    def g(A):
        i, c = len(A.F), dict(A.compte); f(A); G = [k for k in range(i, len(A.F)) if A.tourner(np.mean(A.F[k][1], 0), True)[1] > -0.78]; F, e = [A.F[k] for k in G], [A.de[k] for k in G]; A.F[i:], A.de[i:] = F, e
        A.compte.clear(); A.compte.update(c)
        for q in F: A.compte[q[4]] = A.compte.get(q[4], 0) + len(q[0]) - 2
    g.__doc__ = f.__doc__; return g
TOURNANTES = ('tabouret', 'tabouret-bas', 'chaise-claire', 'chaise-sombre', 'table-claire', 'table-sombre', 'table-grill', 'chevalet')      # celles-là se posent dans tous les sens
PIECES = {n: f if n in TOURNANTES else sans_dos(f) for n, f in PIECES.items()}


def dresser(s, d, table, gauche=None, droite=None, milieu=(), jeu=0.0):
    """Une table et ce qui va avec, en poses de `poser` : `gauche`, `droite` : le siège de chaque côté (ou rien) ; `milieu` : [(pièce, ds, dd, angle)] ; `jeu` : de travers (degrés)."""
    G = [(table, s, d, SOL, jeu)]
    for g, n in ((-1, gauche), (1, droite)): n and G.append((n, s + g * 0.58, d + 0.03 * g, SOL, -90 * g + jeu * 2 - 8 * g))
    return G + [(p, s + a, d + b, T, *(r or (0,))) for p, a, b, *r in milieu]


SIEGES = {'tabouret': None, 'tabouret-bas': None, 'chaise-claire': (0, 1), 'chaise-sombre': (0, 1)}
MURALES = ('lattes', 'estampe', 'lotus', 'chapeaux', 'eventail', 'etagere')
MODELE = [
    *dresser(1.1, -0.62, 'table-claire', 'chaise-claire', 'chaise-claire', (('sushis', -0.14, 0.05), ('bento', 0.17, 0.02))), *dresser(3.0, -0.62, 'table-sombre', 'chaise-sombre', 'chaise-sombre', (('ramen', -0.12, 0.03), ('vapeur', 0.15, 0.0))),
    *dresser(4.9, -0.62, 'table-grill', 'chaise-sombre', 'tabouret-bas'), ('table-claire', 7.9, -0.62, SOL), ('pho', 7.73, -0.6, T), ('bibimbap', 8.05, -0.62, T), ('the', 1.8, -1.85, C), ('pot-baguettes', 2.25, -1.75, C), ('bambou', 9.15, -0.9, SOL), ('chevalet', 6.15, -0.95, SOL),
    *[('tabouret', s, -1.2, SOL) for s in (2.0, 4.0)], ('caisse-sushi', 1.0, -1.85, C), ('tour-vapeur-1', 2.75, -1.9, C), ('tour-vapeur-2', 3.2, -1.9, C), ('marmite', 3.75, -1.9, C), ('bols', 4.4, -1.8, C), ('sakes', 5.15, -1.85, C), ('chat', 5.65, -1.8, C), ('canards', 6.3, -1.85, C),
    ('noren-indigo', 1.2, -1.42, LAMPE), ('noren-rouge', 3.9, -1.42, LAMPE), ('hotte', 4.9, -0.62, LAMPE), ('lanterne-papier', 1.1, -0.8, LAMPE), ('lanterne-rouge', 3.0, -0.8, LAMPE), ('lanterne-jaune', 7.6, -0.8, LAMPE), ('lanterne-verte', 8.3, -0.8, LAMPE),
    ('lattes', 1.0, PLAT, 2.1), ('estampe', 2.2, PLAT, 2.0), ('lotus', 3.1, PLAT + 0.005, 2.0), ('chapeaux', 4.3, PLAT, 2.0), ('eventail', 5.6, PLAT, 2.0), ('etagere', 7.0, FOND, 1.75)]


# ---------------------------------------------------------------- l'adresse
FACADES = {'bois': 'chene', 'gres': 'metro', 'laque': 'zinc'}
def salle(A, comptoir=None, facade='bois', dessus='chene', murs=(), ton='c-creme', lambris=None, sol='carreau', banquettes=(), coussins=('c-indigo', 'c-rouge'), prof=PROF, haut=HAUT):
    """La salle du café, peinte à nous : `facade` du comptoir 'bois' (tasseaux), 'gres' (baguettes vert d'eau) ou 'laque' (panneaux rouges à filet de laiton), `dessus` 'chene', 'sombre' ou 'c-marbre' ;
    `murs` : [(s0, s1, 'cuisine' | 'cedre' | 'laque', départ en m)] ; `ton` des murs nus ('c-creme', 'c-ocre', 'c-gris', 'c-sauge') ; `lambris` (matière, hauteur) ou None ; `sol` 'carreau' (ardoise), 'chene' ou 'sombre'."""
    CA.salle(A, comptoir, FACADES[facade], dessus, murs, ton, lambris, sol, banquettes, coussins, prof, haut, (MUR, MURS, {'cuisine': 'chene', 'cedre': 'chene', 'laque': 'sombre'}))
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(comptoir=(0.3, 6.8), murs=((0.06, 2.96, 'cuisine'), (2.96, 5.66, 'cedre')))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, [*LAMPES, (1.0, -1.45, 1.8, 0.5), (6.3, -1.45, 1.8, 0.5)], AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.55), (6.95, 9.4)): A.bloc(a, b, -0.07, 0.08, SOL, 0.5, 'chene', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.62, 2.69, 'chene', 'fab')
        for a, b in ((0.0, 0.2), (2.05, 2.12), (3.85, 3.92), (5.5, 5.64), (6.86, 7.0), (9.4, 9.6)): A.bloc(a, b, -0.07, 0.1, SOL, 2.69, 'chene', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh'); A.face([(0, 0.15, 3.4), (L, 0.15, 3.4), (L, 1.2, 3.18), (0, 1.2, 3.18)], 'chene', (0, 0, 1)); A.pan(0, L, 2.76, 3.18, 1.2, 'chene')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le comptoir à sushis : bois clair, noren indigo, caisse froide, cèdre et fenêtre ronde
    'etroite': dict(largeur=4.7, porte=(3.4, 4.5), salle=dict(comptoir=(0.75, 3.3), murs=((0.06, 2.76, 'cedre'),), lambris=('chene', 1.0)), pieces=[
        *dresser(1.0, -0.6, 'table-claire', 'chaise-claire', 'chaise-claire', (('sushis', -0.14, 0.03), ('the', 0.17, 0.0)), 3), ('tabouret', 2.15, -1.2, SOL), ('tabouret', 2.75, -1.17, SOL),
        ('caisse-sushi', 1.45, -1.8, C), ('bento', 2.3, -1.72, C), ('sakes', 2.72, -1.85, C), ('chat', 3.12, -1.75, C), ('noren-indigo', 1.5, -1.42, LAMPE), ('lanterne-papier', 1.0, -0.8, LAMPE), ('lanterne-papier', 2.5, -0.8, LAMPE), ('lattes', 3.55, PLAT, 2.05), ('bambou', 0.42, -2.45, SOL)]),
    # la cantine à raviolis et à nouilles : laque, cuisine ouverte, vapeur, canards, lanternes rouges
    'large': dict(largeur=10.6, porte=(0.45, 1.6), salle=dict(comptoir=(5.0, 9.6), facade='laque', dessus='sombre', murs=((1.95, 4.63, 'laque'), (4.95, 7.85, 'cuisine')), ton='c-ocre', lambris=('sombre', 0.98), sol='carreau', banquettes=((2.0, 4.58),)),
        lampes=[*LAMPES, (9.5, -1.35, 2.3, 0.85)], pieces=[
        *dresser(2.75, -0.62, 'table-sombre', None, 'chaise-sombre', (('ramen', -0.15, 0.02), ('pot-baguettes', 0.13, -0.2)), 3), *dresser(5.2, -0.66, 'table-sombre', None, 'chaise-sombre', (('the', -0.04, 0.0),), -5),
        ('tour-vapeur-1', 5.5, -1.9, C), ('canards', 6.4, -1.85, C), ('marmite', 7.35, -1.9, C), ('chat', 9.1, -1.8, C), ('noren-rouge', 8.6, -1.42, LAMPE), ('bambou', 10.15, -0.9, SOL),
        ('lanterne-rouge', 2.75, -0.8, LAMPE), ('lanterne-rouge', 4.3, -0.8, LAMPE), ('lotus', 0.9, PLAT + 0.005, 1.9)]),
}
