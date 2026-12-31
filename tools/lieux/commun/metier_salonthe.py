"""T1052 (docs/lieux/devantures-hd.md, « Le salon et le marchand de thé ») : le dedans des salons où l'on goûte et des maisons qui vendent le thé en boîtes.

Même contrat que `metier_cafe.py`, qui prête sa salle, son comptoir et ses gâteaux : un atlas, des pièces à taille réelle (`PIECES`), une salle dessinée à
l'adresse (`salle`), une boutique modèle où la lumière est cuite (`modele`). Deux boutiques en un fonds : le salon (petites tables, fauteuils, vitrine à gâteaux,
présentoirs à étages, papier peint) et le marchand (mur de grandes boîtes numérotées, vrac, balance, samovar) ; l'adresse prend l'un ou l'autre."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
import metier_restaurant as RE
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_asiatique import rond, sans_dos, teinte_
from metier_cafe import assiette, cuillere, deux, feuille_, image, part, soucoupe, tasse, theiere
from metier_restaurant import tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'salonthe', 9.6, 3.0, 2.95, 0.55, (1.1, 1.0, 0.87)      # la boutique modèle
LAMPES = [(s, -0.8, 1.88, 0.9) for s in (1.1, 3.0, 4.9, 6.8, 8.7)] + [(s, -1.35, 2.3, 0.85) for s in (0.9, 2.3, 4.0, 5.7, 7.4, 8.9)] + [(s, -2.45, 2.6, 0.75) for s in (1.4, 4.2, 7.0, 8.8)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
MURS = {'boites': (0.0, 2.9), 'vaisselier': (2.9, 5.6), 'papier': (5.6, 8.28)}      # ce qui y est peint ; un pan plus long repart en sens inverse
TABLE, COMPTOIR, ASSISE, T, C, FOND, PLAT, LAMPE = CA.TABLE, CA.COMPTOIR, CA.ASSISE, CA.T, CA.C, -PROF + 0.13, -PROF + 0.05, 1.95
DALLE = CA.DALLE

MATIERES = {
    'laiton': ((206, 158, 84), 'brosse', 0.12, 0.34, 0.65, 3), 'chene': ((186, 136, 88), 'bois', 0.26, 0.6, 0.0, 4), 'sombre': ((92, 52, 34), 'bois', 0.3, 0.45, 0.0, 1), 'vert': ((158, 178, 156), 'peint', 0.07, 0.5, 0.0, 6),
    'croute': ((208, 134, 62), 'croute', 0.3, 0.7, 0.0, 5), 'rotin': ((226, 196, 146), 'tresse', 0.18, 0.65, 0.0, 7), 'carreau': ((236, 232, 220), 'pierre', 0.09, 0.42, 0.0, 9), 'velours': ((176, 92, 92), 'toile', 0.16, 0.9, 0.0, 2)}
COULEURS = {
    'lumiere': (255, 246, 228), 'c-noir': (34, 32, 32, 0.4), 'c-blanc': (242, 238, 230), 'c-creme': (234, 220, 194), 'c-porcelaine': (246, 243, 236, 0.3), 'c-verre': (204, 216, 214, 0.12), 'c-vert': (44, 78, 58, 0.35), 'c-ambre': (176, 98, 34, 0.18),
    'c-inox': (188, 190, 192, 0.26), 'c-cuivre': (188, 104, 62, 0.25), 'c-vin': (74, 40, 24), 'c-canne': (198, 138, 74), 'c-mie': (238, 204, 146), 'c-chocolat': (74, 42, 28), 'c-rouge': (184, 44, 46, 0.45), 'c-citron': (240, 204, 92),
    'c-pistache': (166, 188, 118), 'c-etiquette': (240, 230, 204), 'c-feuille': (64, 104, 52), 'c-feuille2': (112, 146, 76), 'c-terre': (188, 104, 70), 'c-sauge': (150, 172, 152, 0.4), 'c-bleu': (52, 78, 116, 0.35), 'c-rose': (236, 184, 180, 0.6),
    'c-kraft': (188, 150, 104), 'c-marbre': (232, 230, 226, 0.3), 'c-velours': (178, 98, 96), 'c-cuir': (120, 62, 40, 0.5), 'c-or': (222, 176, 92, 0.3), 'c-lilas': (178, 158, 196, 0.6), 'c-ciel': (160, 192, 206, 0.5), 'c-moutarde': (210, 156, 58, 0.45),
    'c-brique': (158, 62, 42, 0.4), 'c-the': (62, 48, 32), 'c-petrole': (44, 82, 84), 'c-framboise': (196, 62, 92, 0.6), 'c-chantilly': (252, 246, 232), 'c-nappe': (244, 240, 232), 'c-nappe2': (228, 220, 208)}
ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640),))
TONS = ((44, 78, 58), (36, 34, 34), (158, 62, 42), (52, 74, 106), (210, 156, 58), (120, 38, 40), (226, 212, 184), (92, 58, 40), (70, 110, 108))
DOUX = ((236, 184, 180), (166, 188, 160), (240, 224, 190), (160, 192, 206), (178, 158, 196), (232, 200, 120), (246, 242, 234))


# ---------------------------------------------------------------- le mur du fond
def _tin(p, R, x, y, r, h, c, e=0.03):
    """Une boîte à thé peinte : corps, couvercle à collerette, étiquette claire et son médaillon."""
    c = teinte(R, c, 0.12); p.tour(x, y, [(0, r), (h * 0.8, r)], e, c); p.tour(x, y, [(h * 0.78, r * 1.04), (h * 0.84, r * 1.04)], e + 0.003, (206, 158, 84)); p.tour(x, y, [(h * 0.84, r * 0.95), (h * 0.95, r * 0.9), (h, r * 0.3)], e, tuple(v * 0.85 for v in c))
    p.boite(x - r * 0.62, x + r * 0.62, y + h * 0.18, y + h * 0.62, e + r * 0.99, teinte(R, (236, 224, 192), 0.06)); g = R.randrange(3); m = y + h * 0.42; o = R.choice(((150, 44, 36), (52, 88, 62), (60, 48, 40)))
    if g == 0: p.boule(x, m, r * 0.26, r * 0.26, e + r, o, 0, 0.1)
    elif g == 1: p.boule(x - r * 0.14, m, r * 0.26, r * 0.12, e + r, o, 0.6, 0.1); p.boule(x + r * 0.16, m + r * 0.05, r * 0.26, r * 0.12, e + r, o, -0.6, 0.1)
    else: p.boite(x - r * 0.4, x + r * 0.4, m - r * 0.04, m + r * 0.05, e + r, o)
    p.boite(x - r * 0.42, x + r * 0.42, y + h * 0.24, y + h * 0.27, e + r, (120, 96, 70))


def _mur(A):
    p = Peinture(MUR, HAUT - SOL, (704, 256), (226, 214, 190)); R = random.Random(77)
    # 1. le mur du marchand : un meuble d'acajou, trois rangs de tiroirs à étiquette, quatre planches de grandes boîtes numérotées, la tringle de l'échelle
    x0, x1 = MURS['boites']; bois = (92, 52, 34); p.boite(x0, x1, 0, HAUT, 0.02, (58, 32, 22)); p.boite(x0, x1, 0, 0.94, 0.1, bois); p.boite(x0, x1, 0, 0.09, 0.12, (52, 30, 22))
    for j in range(3):
        for k in range(7): a, b = x0 + 0.04 + 0.408 * k, x0 + 0.42 + 0.408 * k; y = 0.13 + 0.262 * j; p.boite(a, b, y, y + 0.235, 0.125, teinte(R, (112, 64, 40), 0.1)); m = (a + b) / 2; p.boite(m - 0.075, m + 0.075, y + 0.125, y + 0.185, 0.135, (232, 218, 184)); p.boite(m - 0.05, m + 0.05, y + 0.15, y + 0.16, 0.14, (110, 84, 62)); p.boule(m, y + 0.07, 0.02, 0.016, 0.14, (222, 176, 96))
    p.boite(x0, x1, 0.94, 0.985, 0.2, (122, 72, 44))
    for i, y in enumerate((0.985, 1.4, 1.79, 2.16)):
        i and p.boite(x0, x1, y - 0.032, y, 0.16, (118, 70, 44)); i and p.boite(x0, x1, y - 0.034, y - 0.028, 0.165, (206, 158, 84)); x = x0 + 0.06; c = R.choice(TONS[:6])
        while x < x1 - 0.12:
            r, h = ((0.092, 0.3), (0.082, 0.27), (0.076, 0.25), (0.082, 0.27))[i]; q = R.uniform(0.94, 1.04)
            if R.random() < 0.55: c = R.choice(TONS)
            if R.random() < 0.13: [_tin(p, R, x + 0.06, y + 0.115 * k, 0.056, 0.11, R.choice(TONS)) for k in range(2)]; x += 0.132
            elif R.random() < 0.08: CA._theiere(p, x + 0.12, y, 0.065, teinte(R, R.choice(((236, 232, 222), (60, 84, 118), (52, 46, 44))), 0.08)); x += 0.25
            else: _tin(p, R, x + r, y, r * q, h * q, c); x += 2 * r + R.uniform(0.012, 0.03)
    for x in (x0 + 0.97, x0 + 1.94): p.boite(x - 0.025, x + 0.025, 0.985, 2.5, 0.17, (112, 66, 42)); p.boite(x - 0.008, x + 0.008, 1.02, 2.46, 0.18, (134, 82, 52))
    p.boite(x0, x1, 2.5, 2.66, 0.2, (104, 60, 38)); p.boite(x0, x1, 2.66, 2.72, 0.26, (126, 74, 46)); p.boite(x0, x1, 2.72, HAUT, 0.1, (76, 44, 30)); p.boite(x0, x1, 2.56, 2.585, 0.24, (218, 172, 94)); [p.boite(x0 + 0.24 + 0.48 * k, x0 + 0.27 + 0.48 * k, 2.54, 2.605, 0.25, (190, 142, 72)) for k in range(6)]
    # 2. le vaisselier du salon : trois niches cintrées dans une boiserie vert tendre, services, boîtes pastel et gâteaux sous cloche
    x0, x1 = MURS['vaisselier']; b_ = (166, 184, 162); p.boite(x0, x1, 0, HAUT, 0.08, b_); p.boite(x0, x1, 0.92, 0.97, 0.18, (232, 228, 218)); p.boite(x0, x1, 0, 0.1, 0.1, (138, 156, 136)); p.boite(x0, x1, 2.74, 2.79, 0.14, (196, 208, 190)); p.boite(x0, x1, 2.79, HAUT, 0.09, (232, 226, 212))
    for k in range(3):
        a, b = x0 + 0.08 + 0.87 * k, x0 + 0.88 + 0.87 * k; m = (a + b) / 2; r = (b - a) / 2
        for u, v in ((a, m - 0.01), (m + 0.01, b)): p.boite(u, v, 0.16, 0.86, 0.1, (176, 194, 172)); p.boite(u + 0.05, v - 0.05, 0.22, 0.8, 0.09, (158, 176, 154)); p.boule(m + (-0.04 if u == a else 0.04), 0.56, 0.014, 0.014, 0.13, (222, 176, 96))
        z, X, Y = p._zone(a - 0.05, b + 0.05, 0.97, 2.68); rr = lambda q: ((Y < 2.2) & (abs(X - m) < r + q)) | ((Y >= 2.2) & ((X - m) ** 2 + (Y - 2.2) ** 2 * 1.1 < (r + q) ** 2)); M, N = rr(0.0), rr(0.035); p.e[z] = np.where(N, 0.11, p.e[z]); p.c[z] = np.where(N[..., None], lin((214, 222, 206)), p.c[z]); p.e[z] = np.where(M, 0.0, p.e[z]); p.c[z] = np.where(M[..., None], lin((226, 190, 178)), p.c[z])
        for j, y in enumerate((0.97, 1.4, 1.79, 2.17)):
            j and p.boite(a, b, y - 0.026, y, 0.075, (238, 232, 220)); x = a + 0.05; fin = b - (0.06 if j < 3 else 0.16); x += 0.1 * (j == 3)
            while x < fin - 0.09:
                g = R.random() + (0.0 if j else -0.12)
                if g < 0.12 and fin - x > 0.3: q = 0.125; p.tour(x + q, y, [(0, 0.05), (0.02, 0.02), (0.06, 0.025), (0.07, q), (0.085, q)], 0.02, (246, 242, 234)); c = R.choice(((236, 184, 180), (90, 50, 34), (246, 236, 210))); p.tour(x + q, y, [(0.085, q * 0.72), (0.18, q * 0.72), (0.188, q * 0.6)], 0.02, c); [p.boule(x + q + t, y + 0.195, 0.014, 0.014, 0.1, (196, 50, 60)) for t in (-0.05, 0.0, 0.05)]; x += 0.28
                elif g < 0.4 and fin - x > 0.22: CA._theiere(p, x + 0.1, y, 0.058, teinte(R, R.choice(DOUX), 0.06)); x += 0.22
                elif g < 0.72: c = R.choice(DOUX); [CA._tasse(p, x + 0.045, y + 0.05 * q, 0.04, teinte(R, c, 0.05), 0.03 + 0.004 * q, 0.056) for q in range(R.randint(1, 4))]; x += 0.125
                else: _tin(p, R, x + 0.05, y, 0.05, R.uniform(0.15, 0.2), R.choice(DOUX[:6])); x += 0.115
    # 3. le papier peint : feuillages, camélias et oiseaux sur un vert profond, soubassement crème, miroir ovale doré entre deux appliques
    x0, x1 = MURS['papier']; p.boite(x0, x1, 0, HAUT, 0.0, (50, 78, 72))
    for _ in range(330): x, y, a, l = R.uniform(x0, x1), R.uniform(1.0, HAUT), R.uniform(0, 3.1), R.uniform(0.05, 0.11); x0 + l < x < x1 - l and p.boule(x, y, l, l * 0.3, 0.004, teinte(R, R.choice(((86, 122, 96), (66, 100, 84), (122, 150, 112), (72, 108, 74))), 0.12), a, 0.35)
    for _ in range(40):
        x, y, r = R.uniform(x0 + 0.1, x1 - 0.1), R.uniform(1.1, HAUT - 0.1), R.uniform(0.045, 0.07); c = R.choice(((232, 164, 156), (240, 208, 196), (206, 98, 96)))
        for k in range(6): t = k * 1.05; p.boule(x + r * 0.5 * math.cos(t), y + r * 0.5 * math.sin(t), r * 0.5, r * 0.42, 0.006, teinte(R, c, 0.08), t, 0.4)
        p.boule(x, y, r * 0.24, r * 0.24, 0.012, (226, 178, 84))
    for x, y, g in ((0.36, 1.42, 1), (2.3, 2.42, -1), (0.62, 2.5, 1), (2.42, 1.36, -1)): x += x0; p.boule(x, y, 0.075, 0.034, 0.014, (222, 186, 120), 0.35 * g, 0.4); p.boule(x + 0.07 * g, y + 0.045, 0.026, 0.024, 0.016, (206, 110, 80)); p.boule(x - 0.1 * g, y - 0.045, 0.07, 0.012, 0.012, (120, 148, 150), 0.45 * g, 0.3)
    p.boite(x0, x1, 0, 0.98, 0.03, (232, 224, 206)); p.boite(x0, x1, 0.95, 1.01, 0.07, (240, 234, 220)); p.boite(x0, x1, 0, 0.12, 0.05, (224, 216, 198)); [(p.boite(x0 + 0.07 + 0.53 * k, x0 + 0.49 + 0.53 * k, 0.2, 0.87, 0.045, (240, 234, 220)), p.boite(x0 + 0.095 + 0.53 * k, x0 + 0.465 + 0.53 * k, 0.225, 0.845, 0.03, (228, 219, 200))) for k in range(5)]
    m, n = x0 + 1.34, 1.88
    for q, c, e in ((0.06, (176, 124, 58), 0.05), (0.035, (232, 188, 104), 0.075), (0.012, (150, 102, 48), 0.055)): p.boule(m, n, 0.36 + q, 0.52 + q, e, c, 0, 0.02)
    z, X, Y = p._zone(m - 0.36, m + 0.36, n - 0.52, n + 0.52); D = ((X - m) / 0.36) ** 2 + ((Y - n) / 0.52) ** 2 < 1; f = np.clip((Y - n) / 1.04 + 0.5, 0, 1) + 0.16 * np.exp(-(((X - m) * 0.8 + (Y - n) * 0.6 - 0.06) / 0.05) ** 2); p.e[z] = np.where(D, 0.0, p.e[z]); p.c[z] = np.where(D[..., None], lin((150, 150, 138)) * (1 - f)[..., None] + lin((250, 238, 210)) * f[..., None], p.c[z]); p.g[z] = np.where(D, 1.02, p.g[z])
    for t in range(9): a = math.pi * (0.3 + 0.05 * t); p.boule(m + 0.4 * math.cos(a), n + 0.57 * math.sin(a), 0.03, 0.018, 0.09, (238, 196, 112), a + 1.2)
    for x in (m - 0.72, m + 0.72): p.boite(x - 0.012, x + 0.012, 1.66, 1.92, 0.06, (214, 166, 88)); p.boule(x, 1.68, 0.035, 0.05, 0.05, (222, 176, 96)); p.tour(x, 1.9, [(0, 0.085), (0.15, 0.055)], 0.05, (255, 232, 180), 1.55)
    def lampe(X, Y): s = X - MURS['papier'][0] - 1.34; return 0.7 + 0.62 * np.exp(-((Y - 1.9) / 0.72) ** 2) * (0.84 + 0.16 * np.cos((X - 1.42) * 2 * math.pi / 1.38)) + 0.12 * np.exp(-((Y - 0.4) / 0.4) ** 2) + (s > -1.34) * 0.75 * sum(np.exp(-(((s - q) / 0.26) ** 2 + ((Y - 2.02) / 0.34) ** 2)) for q in (-0.72, 0.72))
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images
def _etiquettes(d, w, h):
    """Six étiquettes de boîtes : un numéro dans un cadre d'or."""
    n = 6
    for k in range(n): x = w * k / n; l = w / n; d.rectangle([x, 0, x + l, h], fill=(240, 230, 204)); d.rectangle([x + l * 0.08, h * 0.08, x + l * 0.92, h * 0.92], outline=(178, 130, 62), width=5); mot(d, x + l / 2, h * 0.62, h * 0.38, ('7', '12', '3', '21', '9', '16')[k], (70, 46, 34), 0.17); d.line([(x + l * 0.25, h * 0.78), (x + l * 0.75, h * 0.78)], fill=(150, 44, 36), width=5)
def _vrac(ton, eclats):
    """Des feuilles de thé en vrac, roulées, dans tous les sens, et quelques pétales."""
    def f(d, w, h):
        R = random.Random(sum(ton))
        for k in range(620): x, y, a, l = R.uniform(0, w), R.uniform(0, h), R.uniform(0, 3.15), R.uniform(0.03, 0.075) * w; c = teinte_(R, ton, 0.4); d.line([(x - l * math.cos(a), y - l * math.sin(a)), (x + 2, y + l * 0.3), (x + l * math.cos(a), y + l * math.sin(a))], fill=c, width=R.randint(5, 11))
        for k in range(34): x, y, r = R.uniform(0, w), R.uniform(0, h), R.uniform(0.015, 0.032) * w; d.ellipse([x - r * 1.4, y - r, x + r * 1.4, y + r], fill=teinte_(R, R.choice(eclats), 0.12))
    return f
def _plancher(genre):
    """Deux planches botaniques à nous : la branche de théier, la camomille."""
    def f(d, w, h):
        e = (110, 92, 70); d.rectangle([w * 0.06, h * 0.045, w * 0.94, h * 0.955], outline=(206, 188, 150), width=4)
        def feuille__(x, y, a, l, c): q = lambda u, v: (x + l * (u * math.cos(a) - v * math.sin(a)), y - l * (u * math.sin(a) + v * math.cos(a))); d.polygon([q(0, 0), q(0.3, 0.17), q(0.65, 0.16), q(1, 0), q(0.65, -0.16), q(0.3, -0.17)], fill=c); d.line([q(0, 0), q(0.95, 0)], fill=(196, 206, 160), width=3)
        if genre:
            d.line([(w * 0.42, h * 0.9), (w * 0.47, h * 0.6), (w * 0.56, h * 0.2)], fill=(116, 86, 58), width=8)
            for k in range(9): t = k / 8; x, y = w * (0.43 + 0.12 * t), h * (0.8 - 0.58 * t); feuille__(x, y, 0.5 + 0.12 * k if k % 2 else 2.6 - 0.1 * k, w * (0.36 - 0.02 * k), (74, 112, 66) if k % 3 else (112, 146, 84))
            for x, y in ((0.3, 0.36), (0.7, 0.58)): [d.ellipse([w * (x + 0.07 * math.cos(t) - 0.055), h * y + w * (0.07 * math.sin(t) - 0.055), w * (x + 0.07 * math.cos(t) + 0.055), h * y + w * (0.07 * math.sin(t) + 0.055)], fill=(250, 246, 236), outline=(206, 196, 172), width=2) for t in (0, 1.26, 2.5, 3.77, 5.0)]; d.ellipse([w * (x - 0.045), h * y - w * 0.045, w * (x + 0.045), h * y + w * 0.045], fill=(228, 176, 70))
        else:
            for x, y, b in ((0.3, 0.32, 0.44), (0.52, 0.2, 0.5), (0.72, 0.38, 0.55)):
                d.line([(w * b, h * 0.9), (w * (b + x) / 2, h * 0.6), (w * x, h * y)], fill=(104, 134, 76), width=6); [d.line([(w * (b + x) / 2, h * (0.52 + 0.08 * k)), (w * ((b + x) / 2 + 0.11 * g), h * (0.46 + 0.08 * k))], fill=(122, 150, 88), width=5) for k in range(3) for g in (-1, 1)]
                for t in range(12): a = t * math.pi / 6; X, Y = w * x + w * 0.1 * math.cos(a), h * y + w * 0.1 * math.sin(a); d.ellipse([X - w * 0.036, Y - w * 0.036, X + w * 0.036, Y + w * 0.036], fill=(252, 250, 242), outline=(214, 204, 184), width=2)
                d.ellipse([w * (x - 0.06), h * y - w * 0.06, w * (x + 0.06), h * y + w * 0.06], fill=(232, 180, 62))
        d.line([(w * 0.34, h * 0.925), (w * 0.66, h * 0.925)], fill=e, width=4)
    return f
def _ardoise(genre):
    def f(d, w, h):
        c = (240, 236, 224); mot(d, w / 2, h * 0.17, h * 0.085, 'GOUTER' if genre else 'EN VRAC', (246, 206, 140), 0.14); d.line([(w * 0.18, h * 0.215), (w * 0.82, h * 0.215)], fill=(214, 196, 158), width=5)
        for i, t in enumerate(('SCONES', 'TARTES', 'MACARONS') if genre else ('NOIRS', 'VERTS', 'INFUSIONS')): mot(d, w / 2, h * (0.33 + 0.11 * i), h * 0.052, t, (234, 232, 224), 0.14)
        y = h * 0.78; d.pieslice([w * 0.26, y - w * 0.24, w * 0.7, y + w * 0.2], 0, 180, outline=c, width=7); d.line([(w * 0.26, y - w * 0.02), (w * 0.7, y - w * 0.02)], fill=c, width=7); d.arc([w * 0.63, y - w * 0.02, w * 0.82, y + w * 0.13], -100, 110, fill=c, width=7); d.line([(w * 0.2, y + w * 0.25), (w * 0.76, y + w * 0.25)], fill=c, width=7); [d.line([(w * (x + 0.02 * math.sin(k)), y - w * (0.09 + 0.022 * k)) for k in range(8)], fill=(214, 196, 158), width=5) for x in (0.4, 0.55)]
    return f


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; [Q.mat.setdefault(a, Q.mat[b]) for a, b in (('hetre', 'chene'), ('bois', 'chene'), ('zinc', 'c-inox'))]
    for n, m in (('c-verre', 0.35), ('c-inox', 0.75), ('c-cuivre', 0.7), ('c-or', 0.6)): x, l, y, long, _ = Q.mat[n]; Q.mat[n] = (x, l, y, long, True); Q.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)
    R = random.Random(9); g = lambda c, f: teinte(R, c, f)
    CA._colonnes(Q, 'carreau', [z for k in range(19) for c in [g((232, 224, 208) if k % 2 else (176, 122, 112), 0.05)] for z in ((DALLE * k, DALLE * (k + 1), c), (DALLE * k, DALLE * k + 1, (150, 138, 124)))])      # un damier crème et rose ancien
    _mur(Q); Q.tuile('etiquettes', feuille(144, 28, (240, 230, 204), _etiquettes) * 1.2, 0.8)
    for n, c, e in (('the-noir', (74, 52, 36), ((214, 156, 74), (120, 70, 40))), ('the-vert', (104, 122, 66), ((170, 186, 116), (236, 226, 190))), ('the-fleurs', (120, 62, 40), ((206, 62, 74), (240, 200, 90), (70, 98, 160)))): Q.tuile(n, feuille(48, 48, tuple(int(v * 0.55) for v in c), _vrac(c, e)) * 1.3, 0.95)
    Q.tuile('theier', feuille(64, 88, (244, 236, 214), _plancher(1)) * 1.15, 0.85); Q.tuile('camomille', feuille(64, 88, (232, 226, 208), _plancher(0)) * 1.15, 0.85); Q.tuile('ardoise', feuille(64, 104, (38, 41, 42), _ardoise(1)) * 1.35, 0.95); Q.tuile('ardoise-vrac', feuille(64, 104, (44, 56, 50), _ardoise(0)) * 1.35, 0.95)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def boite(A, s, d, z, r, h, m, k=0, a=0.0, n=7):
    """Une boîte à thé ronde, son couvercle à collerette et son étiquette numérotée, tournée de `a` (radians) vers la rue."""
    A.tour(s, d, z, [(r, 0), (r, h * 0.8)], m, n); A.tour(s, d, z, [(r * 1.05, h * 0.78), (r * 1.05, h * 0.84), (r * 0.9, h * 0.94), (0, h)], 'c-or' if k % 3 == 0 else m, n); K = [math.pi / 2 + a + (q - 1) * 0.6 for q in range(3)]; u = (k % 6) / 6
    for q in range(2): t0, t1 = K[1 - q + 1], K[1 - q]; A.face([(s + r * 1.05 * math.cos(t), d + r * 1.05 * math.sin(t), y) for t, y in ((t0, z + h * 0.18), (t1, z + h * 0.18), (t1, z + h * 0.62), (t0, z + h * 0.62))], ('etiquettes', (u + 0.004 + q / 12, 0, u - 0.004 + (q + 1) / 12, 1)), (math.cos((t0 + t1) / 2), math.sin((t0 + t1) / 2), 0))
def tas(A, nom, s, d, z, r, h, n=0):
    """Un tas de thé en vrac : l'image pliée en cône."""
    rond(A, nom, s, d, z, r, n * 0.7, h)
def pelle(A, s, d, z, a, m='laiton'):
    """La petite pelle ronde, plantée de biais."""
    c, q = math.cos(a), math.sin(a); f = lambda x, y, h: (s + x * c - y * q, d + x * q + y * c, z + h); P = [f(0, -0.022, 0.008), f(0.07, -0.026, 0.0), f(0.07, 0.026, 0.0), f(0, 0.022, 0.008)]; A.face(P, m, (0, 0, 1)); [A.face([f(0, g * 0.022, 0.008), f(0.07, g * 0.026, 0), f(0.055, g * 0.03, 0.022), f(0, g * 0.024, 0.03)], m, (-q * g, c * g, 0)) for g in (-1, 1)]; tube(A, [f(0, 0, 0.012), f(-0.075, 0, 0.045)], 0.006, 'sombre', 4)
def macaron(A, s, d, z, r, m, n=6, demi=False): A.tour(s, d, z, [(r * 0.94, 0), (r, r * 0.35)], m, n, demi=demi); A.tour(s, d, z, [(r * 0.9, r * 0.35), (r * 0.9, r * 0.55)], 'c-chantilly', n, demi=demi); A.tour(s, d, z, [(r, r * 0.55), (r * 0.78, r * 0.9), (0, r * 1.0)], m, n)
def scone(A, s, d, z, r, R): h = r * R.uniform(0.95, 1.15); A.tour(s, d, z, [(r, 0), (r * 0.95, h * 0.85), (0, h * 1.15)], 'croute', 7)
def sandwich(A, s, d, z, a, l=0.05):
    """Un triangle de pain de mie, sa garniture sur la tranche."""
    P = [(s + l * math.cos(a + t), d + l * math.sin(a + t)) for t in (0, 2.2, -2.2)]
    for p, q in zip(P, P[1:] + P[:1]):
        for y0, y1, m in ((0, 0.012, 'c-chantilly'), (0.012, 0.02, 'c-pistache'), (0.02, 0.032, 'c-chantilly')): A.face([(*p, z + y0), (*q, z + y0), (*q, z + y1), (*p, z + y1)], m, (p[0] + q[0] - 2 * s, p[1] + q[1] - 2 * d, 0))
    A.face([(*p, z + 0.032) for p in P], 'c-chantilly', (0, 0, 1))
def tartelette(A, s, d, z, r, m, k=0): A.tour(s, d, z, [(r * 0.8, 0), (r, r * 0.5), (r * 0.9, r * 0.46)], 'croute', 8); A.tour(s, d, z + r * 0.42, [(r * 0.9, 0), (0, r * 0.12)], m, 8); [A.tour(s + r * 0.42 * math.cos(t + k), d + r * 0.42 * math.sin(t + k), z + r * 0.46, [(r * 0.26, 0), (r * 0.18, r * 0.25), (0, r * 0.32)], 'c-framboise' if m != 'c-framboise' else 'c-chantilly', 5) for t in (0.3, 2.4, 4.5)]


def chaise_medaillon(A):
    """La chaise à médaillon : bois peint crème, dossier ovale tendu de velours, assise ronde. Le dossier est vers le fond."""
    A.tour(0, 0.0, 0.40, [(0.2, 0), (0.215, 0.01), (0.215, 0.04), (0.2, 0.045)][1:3], 'c-creme', 11); A.tour(0, 0, 0.44, [(0.214, 0), (0.185, 0.04), (0, 0.055)], 'velours', 11)
    for x in (-1, 1): tube(A, [(0.14 * x, 0.13, 0.41), (0.15 * x, 0.145, 0.2), (0.14 * x, 0.15, 0)], 0.016, 'c-creme', 3); tube(A, [(0.13 * x, -0.23, 0.0), (0.13 * x, -0.175, 0.42), (0.09 * x, -0.2, 0.56)], 0.016, 'c-creme', 3)
    n = 11; y = lambda z: -0.2 - 0.09 * (z - 0.56) / 0.4; e = lambda t, a, b: (a * math.cos(t), y(0.75 + b * math.sin(t)), 0.75 + b * math.sin(t)); K = [2 * math.pi * k / n for k in range(n + 1)]; tube(A, [e(t, 0.17, 0.2) for t in K[:-1]], 0.019, 'c-creme', 3, True)
    for g in (1, -1):
        m = (0, y(0.75) + 0.022 * g, 0.75)
        for a, b in zip(K, K[1:]): A.face([m, e(a, 0.165, 0.195), e(b, 0.165, 0.195)], 'velours', (0, g, 0.2 * g), u=[0.1, 0.0, 0.05])
def pouf(A):
    """Le pouf capitonné, frangé de laiton."""
    A.tour(0, 0, 0.0, [(0.2, 0), (0.2, 0.05)], 'laiton', 14); A.tour(0, 0, 0.05, [(0.21, 0), (0.235, 0.1), (0.235, 0.28), (0.21, 0.36), (0.12, 0.395), (0, 0.38)], 'velours', 14); A.tour(0, 0, 0.44, [(0.02, 0), (0, 0.012)], 'c-or', 6)
def table_nappe(A):
    """La table ronde sous sa nappe : elle tombe en plis jusqu'au sol, un napperon de dentelle par-dessus."""
    n = 20; K = [2 * math.pi * k / n for k in range(n + 1)]; h = TABLE; r = lambda k, z: 0.335 + (0.05 if k % 2 else -0.012) * (1 - z / h) + 0.02 * (1 - z / h); p = lambda k, z: (r(k, z) * math.cos(K[k]), r(k, z) * math.sin(K[k]), z)
    A.tour(0, 0, h, [(0.335, -0.006), (0.32, 0), (0, 0.0)], 'c-nappe', n)
    for k in range(n): m = (K[k] + K[k + 1]) / 2; g = 0.5 if k % 2 else -0.5; A.face([p(k, 0.02), p(k + 1, 0.02), p(k + 1, h - 0.006), p(k, h - 0.006)], 'c-nappe' if k % 2 else 'c-nappe2', (math.cos(m + g), math.sin(m + g), 0))
    for k in range(0, n, 2): a, b, c = K[k], K[k + 1], K[k + 2]; f = lambda t, z, q=0.0: ((0.343 + q) * math.cos(t), (0.343 + q) * math.sin(t), z); A.face([f(a, h - 0.004), f(c, h - 0.004), f(b, h - 0.13, 0.012)], 'velours', (math.cos(b), math.sin(b), 0.1), u=[0, 0.1, 0.05])
    rr = 0.337; [A.face([(0.24 * math.cos(a), 0.24 * math.sin(a), h + 0.001), (rr * math.cos(a), rr * math.sin(a), h + 0.0005), (rr * math.cos(b), rr * math.sin(b), h + 0.0005), (0.24 * math.cos(b), 0.24 * math.sin(b), h + 0.001)], 'velours', (0, 0, 1)) for a, b in zip(K, K[1:])]
def table_degustation(A):
    """La table haute du marchand : bois sombre, bord de laiton, pour goûter debout ou montrer."""
    h = 0.92; A.tour(0, 0, h - 0.04, [(0.3, 0), (0.33, 0.012), (0.33, 0.034), (0.32, 0.04), (0, 0.04)], 'sombre', 16); A.tour(0, 0, h - 0.028, [(0.333, 0), (0.333, 0.012)], 'laiton', 16); A.tour(0, 0, 0, [(0.24, 0), (0.23, 0.025), (0.07, 0.05), (0.035, 0.12), (0.03, 0.5), (0.05, 0.62), (0.03, 0.7), (0.09, 0.88)], 'sombre', 10)


# sur une table
def the_porcelaine(A):
    """Le service du salon : théière fleurie, deux tasses à soucoupe, pot à lait, sucrier."""
    theiere(A, 0.03, -0.09, 0, 0.07, 'c-rose', 0.5, 'c-or'); [(soucoupe(A, x, y, 0, 0.066), tasse(A, x, y, 0.007, 0.043, 0.05, 'c-porcelaine', 'c-ambre', a)) for x, y, a in ((-0.13, 0.07, 0.8), (0.13, 0.1, 2.6))]; A.tour(-0.12, -0.1, 0, [(0.022, 0), (0.032, 0.03), (0.026, 0.07)], 'c-porcelaine', 7); A.tour(-0.12, -0.1, 0.055, [(0.027, 0), (0, 0)], 'c-chantilly', 7); cuillere(A, -0.12, 0.13, 0.013, 0.3, 0.09)
def the_vert(A):
    """Le plateau de dégustation : théière de verre ambrée, trois gobelets, un bol de feuilles."""
    A.bloc(-0.2, 0.2, -0.13, 0.13, 0, 0.018, 'chene', 'fgdh'); theiere(A, -0.06, -0.03, 0.018, 0.058, 'c-ambre', 0.3, 'c-verre'); [(A.tour(x, y, 0.018, [(0.018, 0), (0.028, 0.02), (0.028, 0.036)], 'c-porcelaine', 8), A.tour(x, y, 0.046, [(0.0275, 0), (0, 0)], 'c-ambre', 8)) for x, y in ((-0.1, 0.085), (-0.02, 0.09), (0.06, 0.08))]; A.tour(0.13, -0.02, 0.018, [(0.03, 0), (0.052, 0.03)], 'c-bleu', 9); tas(A, 'the-vert', 0.13, -0.02, 0.044, 0.05, 0.016)
def presentoir(A):
    """Le serviteur à trois étages : petits pains, scones et macarons, sa tige de laiton."""
    R = random.Random(16); tube(A, [(0, 0, 0.01), (0, 0, 0.42)], 0.005, 'laiton', 4); tube(A, [(0.028 * math.cos(t), 0, 0.445 + 0.028 * math.sin(t)) for t in (2 * math.pi * k / 7 for k in range(7))], 0.004, 'laiton', 3, True)
    for z, r in ((0.012, 0.135), (0.155, 0.11), (0.29, 0.082)): A.tour(0, 0, z, [(r * 0.6, -0.012), (r, 0.01)], 'c-porcelaine', 12); A.tour(0, 0, z, [(r * 0.93, 0.004), (0, 0.002)], 'c-porcelaine', 12); A.tour(0, 0, z, [(r, 0.01), (r * 0.93, 0.004)], 'c-or', 12)
    [sandwich(A, 0.082 * math.cos(t), 0.082 * math.sin(t), 0.016, t + 0.4) for t in (0.3, 1.5, 2.7)]; [scone(A, 0.066 * math.cos(t), 0.066 * math.sin(t), 0.158, 0.03 * R.uniform(0.9, 1.1), R) for t in (0.1, 1.3, 2.5, 3.7, 4.9)]; [macaron(A, 0.047 * math.cos(t), 0.047 * math.sin(t), 0.293, 0.022, m) for t, m in ((0.3, 'c-rose'), (1.5, 'c-pistache'), (2.7, 'c-lilas'), (4.2, 'c-citron'))]
def goutte(A):
    """Une part de gâteau à la framboise, une tartelette, une fourchette."""
    assiette(A, -0.06, 0.03, 0, 0.09, 'c-ciel'); part(A, -0.07, 0.03, 0.009, 0.5, 0.115, 0.065, ((0.3, 'c-mie'), (0.14, 'c-framboise'), (0.3, 'c-mie'), (0.26, 'c-chantilly')), 'c-chantilly'); A.tour(-0.085, 0.02, 0.074, [(0.012, 0), (0.01, 0.01), (0, 0.015)], 'c-framboise', 6); cuillere(A, -0.02, 0.085, 0.013, 0.2, 0.1); assiette(A, 0.13, -0.05, 0, 0.07, 'c-porcelaine'); tartelette(A, 0.13, -0.05, 0.01, 0.04, 'c-citron')


# le comptoir
def macarons(A):
    """La pyramide de macarons, cinq couleurs mêlées, sur un pied de porcelaine."""
    R = random.Random(5); A.tour(0, 0, 0, [(0.07, 0), (0.024, 0.025), (0.028, 0.07), (0.15, 0.085), (0.152, 0.094), (0, 0.093)], 'c-porcelaine', 13); M = ('c-rose', 'c-pistache', 'c-citron', 'c-lilas', 'c-chocolat', 'c-framboise')
    for j, (n, r) in enumerate(((9, 0.112), (7, 0.078), (4, 0.04))): [macaron(A, r * math.cos(t), r * math.sin(t), 0.094 + 0.026 * j, 0.03 * R.uniform(0.95, 1.05), R.choice(M), 6, True) for t in (2 * math.pi * k / n + 0.4 * j + R.uniform(-0.1, 0.1) for k in range(n)) if math.sin(t) > -0.3]
def balance(A):
    """La balance de laiton : colonne, fléau, un plateau de thé, un de poids."""
    A.bloc(-0.17, 0.17, -0.07, 0.07, 0, 0.035, 'sombre', 'fgdh'); A.tour(0, 0, 0.035, [(0.05, 0), (0.018, 0.03), (0.013, 0.2), (0.022, 0.24), (0.012, 0.3), (0, 0.33)], 'laiton', 8); tube(A, [(-0.19, 0, 0.285), (-0.09, 0, 0.32), (0, 0, 0.305), (0.09, 0, 0.312), (0.19, 0, 0.265)], 0.008, 'laiton', 4)
    for x, z in ((-0.19, 0.135), (0.19, 0.115)):
        for t in (0.5, 2.6, 4.7): tube(A, [(x, 0, z + 0.15), (x + 0.066 * math.cos(t), 0.066 * math.sin(t), z + 0.012)], 0.0022, 'laiton', 3)
        A.tour(x, 0, z, [(0.02, -0.012), (0.055, -0.006), (0.072, 0.012)], 'laiton', 11); A.tour(x, 0, z, [(0.072, 0.012), (0, 0.0)], 'laiton', 11)
    tas(A, 'the-noir', -0.19, 0, 0.145, 0.055, 0.028); [A.tour(x, y, 0.116, [(r, 0), (r, h), (r * 0.4, h + 0.002), (r * 0.5, h + r * 0.8), (0, h + r)], 'c-or', 7) for x, y, r, h in ((0.17, 0.0, 0.02, 0.035), (0.215, 0.015, 0.015, 0.025))]
def samovar(A):
    """Le samovar : panse de laiton, son robinet, ses anses, la théière tenue au chaud dessus."""
    A.bloc(-0.11, 0.11, -0.11, 0.11, 0, 0.03, 'laiton', 'fgdh'); A.tour(0, 0, 0.03, [(0.09, 0), (0.05, 0.04), (0.055, 0.07), (0.12, 0.13), (0.15, 0.24), (0.145, 0.33), (0.1, 0.39), (0.105, 0.41), (0.05, 0.44), (0.05, 0.47)], 'laiton', 14)
    A.tour(0, 0, 0.235, [(0.153, 0), (0.153, 0.02)], 'c-cuivre', 14); tube(A, [(0, 0.13, 0.15), (0, 0.2, 0.15), (0, 0.205, 0.115)], 0.011, 'laiton', 5); A.fuseau((-0.03, 0.18, 0.18), (0.03, 0.18, 0.18), 0.008, 'sombre', 4, 1, 1, 0.8); [tube(A, [(0.135 * g, 0, 0.3), (0.2 * g, 0, 0.32), (0.205 * g, 0, 0.24), (0.15 * g, 0, 0.22)], 0.009, 'sombre', 4) for g in (-1, 1)]; theiere(A, 0, 0, 0.5, 0.062, 'c-porcelaine', 0.6, 'c-or')
def bocaux_the(A):
    """Trois bocaux de verre pleins de thé en vrac, couvercles de bois ; les feuilles se voient à travers."""
    for x, y, r, h, m in ((-0.155, 0, 0.066, 0.23, 'the-noir'), (0.0, 0.02, 0.07, 0.26, 'the-fleurs'), (0.155, -0.01, 0.064, 0.21, 'the-vert')):
        n = 10; K = [2 * math.pi * k / n for k in range(n + 1)]; p = lambda t, z, q=1.0: (x + r * q * math.cos(t), y + r * q * math.sin(t), z); z1 = h * 0.66
        for k in range(n): u = (k % 5) / 5; A.face([p(K[k + 1], 0.004), p(K[k], 0.004), p(K[k], z1), p(K[k + 1], z1)], (m, (u, 0, u + 0.2, 1)), (math.cos((K[k] + K[k + 1]) / 2), math.sin((K[k] + K[k + 1]) / 2), 0))
        tas(A, m, x, y, z1, r, 0.016); A.tour(x, y, h * 0.86, [(r, 0), (r * 1.01, h * 0.04), (r * 0.86, h * 0.08)], 'c-verre', n); [tube(A, [p(t, z1), p(t, h * 0.87)], 0.004, 'c-verre', 3) for t in (0.5, 1.2, 1.95, 2.7)]; A.tour(x, y, h * 0.92, [(r * 0.96, 0), (r * 0.96, h * 0.1), (0, h * 0.11)], 'chene', n); A.tour(x, y, h * 1.02, [(0.014, 0), (0.02, 0.018), (0, 0.028)], 'chene', 6)
def pile_boites(graine, tons):
    """Une petite pyramide de boîtes numérotées, un peu de travers."""
    def f(A):
        R = random.Random(graine); r, h = 0.056, 0.145
        for k, (x, y, z) in enumerate(((-0.13, 0.0, 0), (0.0, 0.035, 0), (0.13, -0.01, 0), (-0.066, 0.01, h * 0.955), (0.066, 0.015, h * 0.955), (0.0, 0.01, h * 1.91))): q = R.uniform(0.96, 1.03); boite(A, x + R.uniform(-0.004, 0.004), y, z, r * q, h, tons[k % len(tons)], graine + k * 5 % 7, R.uniform(-0.35, 0.35))
    return f
def coffrets(A):
    """Des coffrets cadeaux empilés, chacun son ruban, une boîte ouverte de sachets."""
    R = random.Random(23); z = 0
    for l, p, h, m, q, a in ((0.15, 0.1, 0.07, 'c-petrole', 'c-or', 0.0), (0.12, 0.085, 0.06, 'c-rose', 'c-brique', 0.12), (0.075, 0.06, 0.07, 'c-moutarde', 'c-chantilly', -0.2)):
        c, w = math.cos(a), math.sin(a); f = lambda x, y, zz: (-0.08 + x * c - y * w, x * w + y * c, z + zz)
        for (x0, y0), (x1, y1) in (((-l, p), (l, p)), ((l, p), (l, -p)), ((-l, -p), (-l, p))): A.face([f(x0, y0, 0), f(x1, y1, 0), f(x1, y1, h), f(x0, y0, h)], m, (c * (x0 + x1) - w * (y0 + y1), w * (x0 + x1) + c * (y0 + y1), 0))
        A.face([f(-l, -p, h), f(l, -p, h), f(l, p, h), f(-l, p, h)], m, (0, 0, 1)); b = l * 0.12; A.face([f(-b, p + 0.001, 0), f(b, p + 0.001, 0), f(b, p + 0.001, h), f(-b, p + 0.001, h)], q, (-w, c, 0)); A.face([f(-b, -p, h + 0.001), f(b, -p, h + 0.001), f(b, p, h + 0.001), f(-b, p, h + 0.001)], q, (0, 0, 1)); z += h
    [deux(A, [(-0.08, 0, z), (-0.08 + g * 0.035, 0.01, z + 0.035), (-0.08 + g * 0.05, 0.015, z + 0.012)], 'c-chantilly', (0, 1, 0.3)) for g in (-1, 1)]
    A.bloc(0.12, 0.3, -0.07, 0.08, 0, 0.05, 'sombre', 'fgd'); A.plat(0.125, 0.295, -0.065, 0.075, 0.03, 'c-creme'); [A.bloc(0.13 + 0.032 * k, 0.153 + 0.032 * k, -0.05, 0.06, 0.03, 0.066 + R.uniform(-0.004, 0.004), ('c-rose', 'c-sauge', 'c-moutarde', 'c-ciel', 'c-brique')[k], 'fgdh') for k in range(5)]; A.face([(0.12, -0.07, 0.05), (0.3, -0.07, 0.05), (0.3, -0.12, 0.17), (0.12, -0.12, 0.17)], 'c-creme', (0, 1, 0.4))


# la vitrine et le sol
def caisse_the(A):
    """La caisse des marchands : bois clouté à cornières, pleine de thé noir en vrac, la pelle plantée dedans. À poser au sol."""
    w, p, h = 0.24, 0.2, 0.4; A.bloc(-w, w, -p, p, 0, h, 'chene', 'fgda'); A.bloc(-w + 0.02, w - 0.02, -p + 0.02, p - 0.02, h, h + 0.0005, 'sombre', 'h'); [A.bloc(x, x + 0.035, p - 0.03, p + 0.004, 0, h + 0.004, 'laiton', 'fgdh') for x in (-w - 0.003, w - 0.032)]; [A.bloc(-w, w, p, p + 0.003, z, z + 0.03, 'sombre', 'fh') for z in (0.01, h - 0.045)]
    X, Y, H = [-w + 0.02, 0, w - 0.02], [-p + 0.02, 0, p - 0.02], lambda i, j: h - 0.01 + (0.085 if i == j == 1 else 0.035 if 1 in (i, j) else 0)
    for i in range(2):
        for j in range(2): A.face([(X[i], Y[j], H(i, j)), (X[i + 1], Y[j], H(i + 1, j)), (X[i + 1], Y[j + 1], H(i + 1, j + 1)), (X[i], Y[j + 1], H(i, j + 1))], ('the-noir', (i / 2, j / 2, i / 2 + 0.5, j / 2 + 0.5)), (0.3 * (2 * i - 1), 0.3 * (2 * j - 1), 1))
    pelle(A, 0.05, 0.05, h + 0.045, 2.6)
def meuble_vrac(A):
    """Le présentoir à vrac : trois bacs penchés vers la rue, leurs thés, leurs pelles et leurs étiquettes, sur un meuble à tiroirs."""
    w = 0.46; A.bloc(-w, w, -0.2, 0.2, 0, 0.62, 'sombre', 'fgda'); A.bloc(-w - 0.01, w + 0.01, -0.21, 0.21, 0.0, 0.06, 'sombre', 'fgd')
    for k in range(3):
        x = -w + 0.02 + 0.3067 * k; E.panneau(A, x, x + 0.287, 0.1, 0.32, 0.2, 'sombre', 0.012, 0.03); E.panneau(A, x, x + 0.287, 0.35, 0.57, 0.2, 'sombre', 0.012, 0.03); [A.tour(x + 0.143, 0.222, z, [(0.012, 0), (0.016, 0.01), (0, 0.02)], 'laiton', 6) for z in (0.2, 0.45)]; m = ('the-vert', 'the-noir', 'the-fleurs')[k]; a, b = x, x + 0.287
        A.face([(a, 0.2, 0.655), (b, 0.2, 0.655), (b, -0.2, 0.8), (a, -0.2, 0.8)], (m, (0, 0, 1, 1)), (0, 0.35, 1)); rond(A, m, (a + b) / 2, -0.01, 0.728, 0.11, 0.4, 0.035); A.face([(x + 0.09, 0.218, 0.585), (x + 0.197, 0.218, 0.585), (x + 0.197, 0.214, 0.645), (x + 0.09, 0.214, 0.645)], ('etiquettes', ((k + 1) / 6 + 0.004, 0, (k + 2) / 6 - 0.004, 1)), (0, 1, 0)); pelle(A, (a + b) / 2 + 0.02, 0.04, 0.755, 0.9 + 0.5 * k)
    for x in (-w, -w + 0.3067, -w + 0.6133, w - 0.014): A.face([(x, 0.21, 0.62), (x, 0.21, 0.69), (x, -0.2, 0.84), (x, -0.2, 0.62)], 'sombre', (-1, 0, 0)); A.face([(x + 0.014, 0.21, 0.62), (x + 0.014, 0.21, 0.69), (x + 0.014, -0.2, 0.84), (x + 0.014, -0.2, 0.62)], 'sombre', (1, 0, 0)); A.face([(x, 0.21, 0.69), (x + 0.014, 0.21, 0.69), (x + 0.014, -0.2, 0.84), (x, -0.2, 0.84)], 'laiton', (0, 0.35, 1))
    A.bloc(-w, w, 0.2, 0.212, 0.62, 0.675, 'sombre', 'fh')
def etage(A):
    """Un gradin de vitrine garni : grandes boîtes, théières de couleur, un bol de feuilles. À poser au sol, face à la rue."""
    [A.bloc(-0.42, 0.42, y0, y1, 0, z, 'chene', 'fgdh') for y0, y1, z in ((0.02, 0.2, 0.3), (-0.2, 0.02, 0.58))]
    for k, (x, r, h, m) in enumerate(((-0.32, 0.075, 0.25, 'c-vert'), (-0.14, 0.07, 0.23, 'c-brique'), (0.04, 0.078, 0.26, 'c-noir'))): boite(A, x, -0.09, 0.58, r, h, m, k + 1, 0.15 - 0.15 * k)
    theiere(A, 0.28, -0.09, 0.58, 0.08, 'c-moutarde', 2.8, 'c-or'); theiere(A, -0.26, 0.11, 0.3, 0.068, 'c-petrole', 0.3, 'c-or'); A.tour(0.0, 0.11, 0.3, [(0.03, 0), (0.07, 0.05)], 'c-porcelaine', 9); tas(A, 'the-fleurs', 0.0, 0.11, 0.345, 0.067, 0.022); boite(A, 0.18, 0.11, 0.3, 0.045, 0.13, 'c-rose', 4); boite(A, 0.31, 0.105, 0.3, 0.05, 0.15, 'c-bleu', 5, -0.3)


# les murs
def cadre(nom):
    """Une planche botanique sous baguette dorée."""
    def f(A): w, h = 0.21, 0.29; image(A, nom, 2 * w, -h, h, 0.0, 0.006); [A.bloc(-w - 0.02, w + 0.02, -0.014, 0.014, z, z + 0.02, 'laiton', 'fahb') for z in (-h - 0.02, h)]; [A.bloc(x, x + 0.02, -0.014, 0.014, -h, h, 'laiton', 'fagd') for x in (-w - 0.02, w)]
    return f
def assiettes(A):
    """Cinq assiettes de porcelaine accrochées en bouquet, chacune son filet."""
    for x, z, r, m in ((0, 0, 0.14, 'c-bleu'), (-0.28, 0.09, 0.11, 'c-rose'), (0.27, 0.12, 0.1, 'c-sauge'), (-0.17, -0.23, 0.1, 'c-citron'), (0.2, -0.2, 0.12, 'c-framboise')):
        n = 11; K = [2 * math.pi * k / n for k in range(n + 1)]; p = lambda t, q, y: (x + r * q * math.cos(t), y, z + r * q * math.sin(t))
        for a, b in zip(K, K[1:]):
            c = (math.cos((a + b) / 2), math.sin((a + b) / 2))
            for q0, y0, q1, y1, t, e in ((1.0, 0.012, 0.88, 0.006, 'c-or', 0.2), (0.88, 0.006, 0.66, -0.012, m, -0.5)): A.face([p(a, q0, y0), p(b, q0, y0), p(b, q1, y1), p(a, q1, y1)], t, (e * c[0], 1, e * c[1]))
            A.face([p(a, 0.66, -0.012), p(b, 0.66, -0.012), (x, -0.014, z)], 'c-porcelaine', (0, 1, 0))
        [A.face([(x + r * 0.3 * math.cos(t) - 0.016, -0.009, z + r * 0.3 * math.sin(t)), (x + r * 0.3 * math.cos(t), -0.009, z + r * 0.3 * math.sin(t) - 0.016), (x + r * 0.3 * math.cos(t) + 0.016, -0.009, z + r * 0.3 * math.sin(t)), (x + r * 0.3 * math.cos(t), -0.009, z + r * 0.3 * math.sin(t) + 0.016)], m, (0, 1, 0)) for t in (0.3, 2.4, 4.5)]
def etagere_boites(A):
    """Une étagère de 0,96 m et ses boîtes numérotées, sur deux planches."""
    w, p = 0.48, 0.105; R = random.Random(33)
    for z in (0.0, 0.36): A.bloc(-w, w, -p, p, z - 0.028, z, 'sombre', 'fahbgd', 0.5); [A.bloc(x - 0.01, x + 0.01, -p, -p + 0.012, z - 0.14, z - 0.028, 'laiton', 'fgda') for x in (-0.36, 0.36)]
    M = ('c-vert', 'c-brique', 'c-noir', 'c-moutarde', 'c-bleu', 'c-rose', 'c-petrole')
    for j, X in enumerate(((-0.39, -0.23, -0.07, 0.14, 0.3), (-0.4, -0.26, 0.05, 0.21, 0.37))): [boite(A, x, R.uniform(-0.01, 0.01), 0.36 * j, 0.066 * R.uniform(0.92, 1.05), R.uniform(0.2, 0.245), M[(3 * k + 2 * j) % 7], k + 2 * j, R.uniform(-0.25, 0.25)) for k, x in enumerate(X)]
    theiere(A, -0.1, 0, 0.36, 0.055, 'c-porcelaine', 0.3, 'c-or')


# les lampes, posées à z = 1,95 : leur tige finit au plafond de 2,95
def opaline(A):
    """La suspension d'opaline à bord ondulé, son collier de laiton."""
    n = 14; P = [(0.185, 0.0), (0.15, 0.08), (0.05, 0.15)]; K = [2 * math.pi * k / n for k in range(n + 1)]; q = lambda k, r, z: (r * math.cos(K[k]), r * math.sin(K[k]), z + ((0.022 if k % 2 else 0) if z < 0.01 else 0))
    for (r0, z0), (r1, z1) in zip(P, P[1:]):
        for k in range(n): m = (K[k] + K[k + 1]) / 2; A.face([q(k, r0, z0), q(k + 1, r0, z0), q(k + 1, r1, z1), q(k, r1, z1)], 'lumiere' if z0 > 0.01 else 'c-chantilly', (math.cos(m), math.sin(m), 0.6), k=2.0 if z0 > 0.01 else 1.7)
    A.tour(0, 0, 0.02, [(0.0, 0), (0.035, 0.03), (0, 0.06)], 'lumiere', 8, k=2.6); A.tour(0, 0, 0.145, [(0.052, 0), (0.05, 0.03), (0.012, 0.055)], 'laiton', 10); CA.fil(A, 0.2, 'laiton')
def franges(A):
    """L'abat-jour de velours à franges, comme dans un boudoir."""
    A.tour(0, 0, 0.0, [(0.2, 0), (0.17, 0.09), (0.08, 0.17)], 'c-velours', 14, k=1.15); A.tour(0, 0, 0, [(0, 0.05), (0.196, 0.003)], 'c-chantilly', 14, k=2.0); A.tour(0, 0, -0.045, [(0.196, 0), (0.202, 0.048)], 'c-or', 14, k=1.1); A.tour(0, 0, 0.168, [(0.08, 0), (0.02, 0.03)], 'laiton', 10); CA.fil(A, 0.19, 'laiton')
def globe_laiton(A):
    """La lampe du marchand : une cloche de laiton, son ampoule."""
    A.tour(0, 0, 0, [(0.17, 0), (0.172, 0.014), (0.13, 0.1), (0.05, 0.17), (0.03, 0.22)], 'laiton', 14); A.tour(0, 0, 0, [(0, 0.1), (0.166, 0.003)], 'c-chantilly', 14, k=1.9); A.tour(0, 0, -0.02, [(0, 0), (0.035, 0.03), (0.02, 0.07)], 'lumiere', 8, k=2.6); CA.fil(A, 0.22, 'c-noir')


TOURNANTES = ('fauteuil', 'chaise-medaillon', 'pouf', 'gueridon', 'table-nappe', 'table-degustation', 'chevalet', 'chevalet-vrac')      # celles-là se posent dans tous les sens
def chevalet_vrac(A):
    """Le chevalet du café, l'ardoise du marchand."""
    f = A.face; A.face = lambda P, mat, *b, **c: f(P, ('ardoise-vrac', *mat[1:]) if isinstance(mat, tuple) and mat[0] == 'ardoise' else mat, *b, **c)
    try: CA.chevalet(A)
    finally: del A.face
PIECES = {
    'fauteuil': CA.fauteuil, 'chaise-medaillon': chaise_medaillon, 'pouf': pouf, 'gueridon': CA.gueridon, 'table-nappe': table_nappe, 'table-degustation': table_degustation,
    'the-porcelaine': the_porcelaine, 'the-vert': the_vert, 'presentoir': presentoir, 'gouter': goutte, 'bouquet': CA.bouquet,
    'vitrine-gateaux': CA.vitrine(2), 'gateau-fraise': CA.gateau(((0.3, 'c-mie'), (0.16, 'c-framboise'), (0.3, 'c-mie'), (0.24, 'c-chantilly')), 'c-rose', 2), 'cloche': CA.cloche, 'macarons': macarons,
    'balance': balance, 'samovar': samovar, 'bocaux-the': bocaux_the, 'pile-sombre': pile_boites(3, ('c-vert', 'c-noir', 'c-brique', 'c-moutarde', 'c-bleu')), 'pile-pastel': pile_boites(8, ('c-rose', 'c-sauge', 'c-citron', 'c-ciel', 'c-lilas')), 'coffrets': coffrets,
    'caisse-the': caisse_the, 'meuble-vrac': meuble_vrac, 'etage': etage, 'plante-haute': CA.plante_haute, 'chevalet': CA.chevalet, 'chevalet-vrac': chevalet_vrac,
    'theier': cadre('theier'), 'camomille': cadre('camomille'), 'assiettes': assiettes, 'etagere-boites': etagere_boites,
    'opaline': opaline, 'franges': franges, 'lampe-laiton': globe_laiton}
PIECES = {n: f if n in TOURNANTES else sans_dos(f) for n, f in PIECES.items()}


def dresser(s, d, table, gauche=None, droite=None, milieu=(), jeu=0.0):
    """Une table et ce qui va avec, en poses de `poser` : `gauche`, `droite` : le siège de chaque côté (ou rien) ; `milieu` : [(pièce, ds, dd, angle)] ; `jeu` : de travers (degrés)."""
    G = [(table, s, d, SOL, jeu)]
    for g, n in ((-1, gauche), (1, droite)): n and G.append((n, s + g * (0.62 if n == 'fauteuil' else 0.6), d + 0.03 * g, SOL, -90 * g + jeu * 2 - 8 * g))
    return G + [(p, s + a, d + b, T, *(r or (0,))) for p, a, b, *r in milieu]


SIEGES = {'fauteuil': (0, 1), 'chaise-medaillon': (0, 1), 'pouf': None}
MURALES = ('theier', 'camomille', 'assiettes', 'etagere-boites')
MODELE = [
    *dresser(1.1, -0.62, 'gueridon', 'fauteuil', 'chaise-medaillon', (('the-porcelaine', -0.02, 0.02),)), *dresser(3.0, -0.62, 'table-nappe', 'chaise-medaillon', 'pouf', (('presentoir', 0.05, -0.06),)), ('gueridon', 4.75, -0.62, SOL), ('gouter', 4.72, -0.55, T), ('bouquet', 4.88, -0.8, T),
    ('table-degustation', 7.75, -0.55, SOL), ('the-vert', 7.75, -0.55, SOL + 0.92), ('meuble-vrac', 8.75, -0.5, SOL), ('caisse-the', 5.75, -1.1, SOL), ('etage', 7.6, -1.45, SOL), ('plante-haute', 9.1, -1.25, SOL), ('chevalet', 6.3, -0.95, SOL), ('chevalet-vrac', 5.2, -1.1, SOL),
    ('vitrine-gateaux', 0.95, -1.85, C), ('gateau-fraise', 1.75, -1.85, C), ('cloche', 2.2, -1.85, C), ('macarons', 2.65, -1.85, C), ('balance', 3.2, -1.85, C), ('samovar', 3.75, -1.9, C), ('bocaux-the', 4.35, -1.85, C), ('pile-sombre', 4.95, -1.85, C), ('pile-pastel', 5.45, -1.85, C), ('coffrets', 6.0, -1.85, C),
    ('opaline', 1.1, -0.8, LAMPE), ('franges', 3.0, -0.8, LAMPE), ('lampe-laiton', 7.75, -0.8, LAMPE), ('theier', 1.0, PLAT, 2.0), ('camomille', 1.8, PLAT, 2.0), ('assiettes', 3.0, PLAT, 2.0), ('etagere-boites', 4.5, FOND, 1.75)]


# ---------------------------------------------------------------- l'adresse
FACADES = {'peint': 'zinc', 'acajou': 'zinc', 'chene': 'chene'}
def salle(A, comptoir=None, facade='peint', dessus='c-marbre', murs=(), ton='c-creme', lambris=('vert', 1.0), sol='carreau', banquettes=(), coussins=('c-velours', 'c-sauge'), prof=PROF, haut=HAUT):
    """La salle du café, à nous : `facade` du comptoir 'peint' (vert tendre à filets de laiton), 'acajou' (les mêmes panneaux en bois sombre) ou 'chene' (tasseaux), `dessus` 'c-marbre', 'sombre' ou 'chene' ;
    `murs` : [(s0, s1, 'boites' | 'vaisselier' | 'papier', départ en m)] ; `ton` des murs nus ('c-creme', 'c-rose', 'c-sauge', 'c-petrole') ; `lambris` ('vert' | 'sombre' | 'c-creme', hauteur) ou None ; `sol` 'carreau' (damier rose et crème), 'chene' ou 'sombre'."""
    debut = len(A.F); CA.salle(A, comptoir, FACADES[facade], dessus, murs, ton, lambris, sol, banquettes, coussins, prof, haut, (MUR, MURS, {'boites': 'sombre', 'vaisselier': 'c-blanc', 'papier': 'c-creme'}))
    if facade == 'acajou': A.F[debut:] = [(*f[:2], 'sombre', *f[3:]) if f[2] == 'vert' and f[4] == 'comptoir' else f for f in A.F[debut:]]
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(comptoir=(0.3, 6.6), murs=((0.06, 2.96, 'boites'), (2.96, 5.66, 'vaisselier')))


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
    # le marchand : le mur de boîtes, le comptoir d'acajou, la balance et le samovar, le vrac en vitrine
    'etroite': dict(largeur=4.7, porte=(3.4, 4.5), salle=dict(comptoir=(0.4, 3.2), facade='acajou', dessus='sombre', murs=((0.06, 2.96, 'boites'),), ton='c-petrole', lambris=('sombre', 1.0), sol='chene'), pieces=[
        ('meuble-vrac', 0.95, -0.5, SOL), ('caisse-the', 1.85, -0.55, SOL, -12), ('table-degustation', 2.75, -0.55, SOL), ('the-vert', 2.75, -0.55, SOL + 0.92),
        ('bocaux-the', 0.85, -1.8, C), ('balance', 1.5, -1.8, C), ('samovar', 2.1, -1.88, C), ('pile-sombre', 2.75, -1.8, C), ('lampe-laiton', 1.3, -0.8, LAMPE), ('lampe-laiton', 2.6, -0.8, LAMPE), ('theier', 3.6, PLAT, 1.95), ('camomille', 4.2, PLAT, 1.95)]),
    # le salon : papier peint et miroir, vaisselier, vitrine à gâteaux, petites tables
    'large': dict(largeur=10.6, porte=(0.45, 1.6), salle=dict(comptoir=(5.9, 8.9), murs=((1.95, 4.63, 'papier'), (5.35, 8.95, 'vaisselier')), ton='c-rose', lambris=('vert', 1.0), banquettes=((2.0, 4.58),)),
        lampes=[*LAMPES, (9.5, -1.35, 2.3, 0.85)], pieces=[
        *dresser(2.8, -0.64, 'gueridon', 'chaise-medaillon', 'fauteuil', (('the-porcelaine', -0.02, 0.02),), 4), *dresser(5.1, -0.64, 'table-nappe', None, 'chaise-medaillon', (('presentoir', 0.0, 0.0),), -5),
        ('vitrine-gateaux', 6.6, -1.82, C), ('macarons', 7.45, -1.8, C), ('coffrets', 8.25, -1.82, C), ('plante-haute', 9.95, -1.3, SOL), ('camomille', 9.45, PLAT, 1.95), ('theier', 10.1, PLAT, 1.95),
        ('opaline', 2.8, -0.8, LAMPE), ('opaline', 5.1, -0.8, LAMPE)]),
}
