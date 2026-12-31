"""T778 (docs/lieux/devantures-hd.md, « Le café et le salon de thé ») : le dedans des cafés au zinc, des coffee shops et des salons de thé.

Même contrat que `metier_boulangerie.py` : un atlas (matières, mur du fond, images), des pièces à taille réelle dans leur repère (`PIECES`), une salle
dessinée à l'adresse (`salle`), une boutique modèle où la lumière des pièces est cuite (`modele`). Trois genres sortent du même atlas : l'adresse
choisit son sol, ses murs, son lambris, son comptoir et, morceau par morceau, ce qui est peint au fond (`MURS`). Le bois courbé, la machine à café,
la tireuse et les bouteilles viennent du restaurant. Les pièces de mur et de comptoir se lisent des deux côtés : au soleil (B1087) on les tourne."""
import math, random

import numpy as np

import etalages_pres as E
import metier_restaurant as RE
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_restaurant import pied, tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'cafe', 8.4, 3.0, 2.95, 0.54, (1.1, 1.0, 0.86)          # la boutique modèle
LAMPES = [(s, -0.8, 1.88, 0.9) for s in (1.1, 3.0, 4.9, 7.4)] + [(s, -1.35, 2.3, 0.85) for s in (0.9, 2.3, 4.0, 5.7, 7.4)] + [(s, -2.45, 2.6, 0.75) for s in (1.4, 4.2, 7.0)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
MURS = {'zinc': (0.0, 2.84), 'coffee': (2.84, 5.6), 'salon': (5.6, 8.28)}           # ce qui y est peint, de quel mètre à quel mètre ; un pan plus long repart en sens inverse
TABLE, COMPTOIR, ASSISE = 0.74, 1.08, 0.45                                          # dessus d'une table, du comptoir et de la banquette, depuis le sol de la salle
T, C = SOL + TABLE, SOL + COMPTOIR                                                  # les mêmes en `z` de la façade
FOND = -PROF + 0.13                                                                 # `d` du milieu d'une étagère de mur (et, dans `MODELE`, de toute pièce de mur : l'y changer changerait le paquet)
PLAT = -PROF + 0.05                                                                 # celui d'une pièce plate : carte, cadre, horloge, journaux
DALLE, CANNE, METRO = 26, 6, 21                                                     # en texels : carreau de sol (20 cm), brin de rotin (4,7 cm), carreau de métro (16 cm)

# un intérieur à part les reprend dans son propre atlas (`{**MATIERES, …}`, `{**COULEURS, …}`, puis `peindre(A)`)
MATIERES = {
    'laiton': ((200, 150, 78), 'brosse', 0.12, 0.34, 0.65, 3), 'chene': ((190, 142, 92), 'bois', 0.26, 0.62, 0.0, 4), 'vert': ((42, 74, 60), 'peint', 0.12, 0.5, 0.0, 6), 'zinc': ((168, 172, 174), 'brosse', 0.2, 0.36, 0.55, 8),
    'croute': ((208, 134, 62), 'croute', 0.3, 0.7, 0.0, 5), 'rotin': ((236, 226, 204), 'tresse', 0.12, 0.6, 0.0, 7), 'carreau': ((236, 232, 220), 'pierre', 0.09, 0.42, 0.0, 9), 'metro': ((236, 234, 226), 'pierre', 0.05, 0.42, 0.0, 10)}
COULEURS = {
    'lumiere': (255, 246, 228), 'c-noir': (34, 32, 32), 'c-blanc': (240, 236, 226), 'c-creme': (226, 212, 186), 'c-porcelaine': (246, 243, 236, 0.3), 'c-verre': (204, 216, 214, 0.12), 'c-vert': (40, 72, 46, 0.18), 'c-ambre': (156, 86, 30, 0.18),
    'c-inox': (188, 190, 192, 0.26), 'c-cuivre': (178, 92, 50, 0.25), 'c-vin': (74, 40, 24), 'c-canne': (190, 128, 66), 'c-mie': (236, 198, 138), 'c-chocolat': (74, 42, 28), 'c-rouge': (184, 44, 46, 0.5), 'c-citron': (240, 204, 92),
    'c-pistache': (158, 182, 108), 'c-etiquette': (238, 228, 200), 'c-feuille': (64, 104, 52), 'c-feuille2': (106, 142, 72), 'c-terre': (188, 104, 70), 'c-sauge': (150, 172, 152, 0.4), 'c-bleu': (70, 104, 128, 0.4), 'c-rose': (232, 188, 178),
    'c-kraft': (188, 150, 104), 'c-marbre': (232, 230, 226, 0.3), 'c-velours': (132, 82, 36), 'c-cuir': (142, 78, 42, 0.5)}


def _colonnes(A, nom, couleurs):
    """Peint une bande de matière colonne par colonne (texel du trait, couleur) : la hauteur reste la lumière, le motif court en longueur."""
    y = int(A.mat[nom][2]); c = np.ones((512, 3))
    for x0, x1, v in couleurs: c[4 + x0:4 + x1] = lin(v) / lin((255, 255, 255))
    A.atlas[y:y + RANG, :512] *= c


# ---------------------------------------------------------------- le mur du fond
def _tasse(p, x, y, r, c, e=0.03, h=None): h = h or r * 1.5; p.tour(x, y, [(0, r * 0.6), (h * 0.25, r * 0.85), (h, r)], e, c); p.boite(x + r * 0.9, x + r * 1.45, y + h * 0.35, y + h * 0.8, e + 0.01, c); p.boite(x + r * 0.9, x + r * 1.18, y + h * 0.48, y + h * 0.68, e + 0.012, tuple(v * 0.45 for v in c))
def _theiere(p, x, y, r, c, e=0.04):
    p.boule(x + r * 1.35, y + r * 0.95, r * 0.42, r * 0.5, e - 0.02, c); p.boule(x + r * 1.33, y + r * 0.95, r * 0.24, r * 0.3, e + 0.012, tuple(v * 0.4 for v in c)); p.boite(x - r * 1.5, x - r * 0.7, y + r * 0.8, y + r * 1.05, e, c); p.boite(x - r * 1.6, x - r * 1.3, y + r * 0.9, y + r * 1.4, e, c)
    p.tour(x, y, [(0, r * 0.6), (r * 0.7, r), (r * 1.3, r * 0.75), (r * 1.55, r * 0.35), (r * 1.6, r * 0.12), (r * 1.85, r * 0.14)], e, c)
def _plante(p, R, x, y, chute, large):
    """Un lierre qui retombe d'une étagère : des feuilles en désordre, plus claires vers le bas."""
    for _ in range(int(70 * chute * large / 0.12)): q = R.random(); p.boule(x + R.gauss(0, large * (0.55 - 0.25 * q)), y + 0.07 - q * chute, R.uniform(0.015, 0.026), R.uniform(0.01, 0.017), 0.11 + R.uniform(0, 0.03), teinte(R, (64, 100, 50) if R.random() < 0.6 else (108, 140, 74), 0.2), R.uniform(-1, 1), 0.4)
def _boite_the(p, R, x, y, c):
    l, h = R.uniform(0.085, 0.12), R.uniform(0.12, 0.19); p.tour(x + l / 2, y, [(0, l / 2), (h * 0.8, l / 2)], 0.02, c); p.tour(x + l / 2, y, [(h * 0.8, l / 2 + 0.003), (h, l / 2 + 0.003)], 0.02, tuple(v * 0.72 for v in c)); p.boite(x + l * 0.2, x + l * 0.8, y + h * 0.22, y + h * 0.62, 0.075, (236, 226, 200)); p.boite(x + l * 0.3, x + l * 0.7, y + h * 0.38, y + h * 0.45, 0.08, (110, 84, 60)); return l


def _mur(A):
    p = Peinture(MUR, HAUT - SOL, (704, 256), (226, 214, 190)); R = random.Random(31); p.c *= (1 + 0.07 * bruit(p.h, p.w, (30, 44), 31))[..., None]
    # 1. le zinc : lambris vert bouteille, carreaux de métro, un grand miroir cintré de laiton derrière deux rayons de verres et de sirops
    x0, x1 = MURS['zinc']; p.boite(x0, x1, 0, 1.12, 0.03, (40, 70, 57)); p.boite(x0, x1, 1.08, 1.14, 0.07, (52, 88, 72)); [p.boite(x0 + 0.05 + 0.47 * k, x0 + 0.44 + 0.47 * k, 0.16, 1.0, 0.045, (47, 80, 66)) for k in range(6)]
    for j in range(16):
        for k in range(20): a = x0 + 0.15 * k - 0.075 * (j % 2); p.boite(max(x0, a + 0.003), min(x1, a + 0.147), 1.15 + 0.082 * j, 1.227 + 0.082 * j, 0.02, teinte(R, (232, 230, 220), 0.035)); p.boite(max(x0, a + 0.016), min(x1, a + 0.134), 1.163 + 0.082 * j, 1.214 + 0.082 * j, 0.028, teinte(R, (240, 238, 230), 0.03))
    p.boite(x0, x1, 2.46, 2.54, 0.06, (52, 88, 72)); a, b = x0 + 0.2, x1 - 0.2; p.boite(a, b, 1.2, 2.42, 0.05, (170, 120, 58)); p.boite(a + 0.035, b - 0.035, 1.235, 2.385, 0.055, (216, 168, 92)); p.boite(a + 0.05, b - 0.05, 1.25, 2.37, 0.0, (104, 112, 106)); z, X, Y = p._zone(a + 0.05, b - 0.05, 1.25, 2.37)
    u, v = (X - a) / (b - a), (Y - 1.25) / 1.12; g = lin((112, 118, 110)) * (0.6 + 0.6 * v[..., None]); m = (u > 0.3) & (u < 0.8) & (v > 0.15); g[m] = lin((190, 202, 204)) * (0.55 + 0.4 * v[m][:, None])                   # le jour de la rue, dans le miroir
    for q in (0.3, 0.55, 0.8): g[(abs(u - q) < 0.007) & (v > 0.15)] = lin((44, 60, 52))
    for q, w in ((0.16, 0.84), (0.46, 0.9), (0.9, 0.82)): g += np.exp(-(((u - q) * (b - a)) ** 2 + ((v - w) * 1.12) ** 2) / 0.0022)[..., None] * lin((255, 232, 184)) * 1.7
    p.c[z] = g; p.e[z] = 0.02
    SIROPS = ((178, 40, 44), (226, 150, 40), (62, 120, 60), (120, 60, 30), (208, 196, 170), (90, 40, 80), (60, 90, 50))
    for i, y in enumerate((1.29, 1.71)):
        p.boite(a + 0.05, b - 0.05, y - 0.03, y, 0.13, (206, 158, 86)); x = a + 0.12
        while x < b - 0.14:
            g_ = R.random()
            if g_ < 0.42:
                for _ in range(R.randint(3, 6)):
                    if x > b - 0.14: break
                    r, h = R.uniform(0.03, 0.04), R.uniform(0.25, 0.32); c = teinte(R, R.choice(SIROPS), 0.12); p.tour(x, y, [(0, r), (h * 0.62, r), (h * 0.78, 0.013), (h, 0.013)], 0.04, c); p.tour(x, y, [(h * 0.94, 0.017), (h * 1.03, 0.017)], 0.045, (46, 42, 40)); p.tour(x, y, [(h * 0.16, r * 1.04), (h * 0.44, r * 1.04)], 0.042, teinte(R, (236, 226, 200), 0.08)); x += 2 * r + R.uniform(0.003, 0.018)
            elif g_ < 0.75:
                for _ in range(R.randint(2, 4)):
                    if x > b - 0.14: break
                    [p.tour(x, y + 0.038 * k, [(0, 0.026), (0.036, 0.04), (0.042, 0.04)], 0.04 + 0.002 * k, teinte(R, (240, 236, 226), 0.05)) for k in range(R.randint(3, 6))]; x += 0.092
            else:
                for _ in range(R.randint(4, 6)):
                    if x > b - 0.14: break
                    p.tour(x, y, [(0, 0.024), (0.11, 0.034)], 0.04, teinte(R, (196, 208, 206), 0.08), R.choice((1.0, 1.25))); p.tour(x, y, [(0.1, 0.03), (0.105, 0.03)], 0.05, (236, 242, 240)); x += 0.076
            x += R.uniform(0.02, 0.06)
    # 2. le coffee shop : zelliges blanc cassé, planches de chêne sur équerres noires, tasses de grès, paquets de café, plantes
    x0, x1 = MURS['coffee']; p.boite(x0, x1, 0, 0.98, 0.02, (186, 140, 92)); [p.boite(x0 + 0.075 * k, x0 + 0.045 + 0.075 * k, 0, 0.98, 0.05, teinte(R, (196, 148, 98), 0.07)) for k in range(37)]
    for j in range(15):
        for k in range(28): p.boite(x0 + 0.1 * k + 0.003, min(x1, x0 + 0.1 * k + 0.098), 1.0 + 0.1 * j, 1.097 + 0.1 * j, 0.02 + R.uniform(0, 0.004), teinte(R, (226, 220, 204), 0.07), 1.0)
    p.boite(x0, x1, 2.5, 2.54, 0.04, (196, 148, 98))
    for i, y in enumerate((1.42, 1.86, 2.26)):
        p.boite(x0 + 0.12, x1 - 0.12, y - 0.045, y, 0.16, teinte(R, (198, 150, 98), 0.04)); [p.boite(x, x + 0.022, y - 0.16, y - 0.04, 0.1, (40, 38, 38)) for x in (x0 + 0.4, (x0 + x1) / 2, x1 - 0.42)]; x = x0 + 0.2
        while x < x1 - 0.24:
            g_ = R.random()
            if g_ < 0.4:
                c = R.choice(((232, 224, 206), (150, 170, 152), (76, 104, 124), (202, 150, 120), (60, 58, 56)))
                for _ in range(R.randint(2, 5)):
                    if x > x1 - 0.24: break
                    r = R.uniform(0.036, 0.044); q = teinte(R, c, 0.07); [_tasse(p, x + r, y + 0.062 * k, r, q, 0.04 + 0.003 * k) for k in range(R.randint(1, 2 + (i < 2)))]; x += 2.9 * r + 0.012
            elif g_ < 0.7:
                for _ in range(R.randint(2, 5)):
                    if x > x1 - 0.26: break
                    l, h, c = R.uniform(0.1, 0.125), R.uniform(0.2, 0.25), teinte(R, R.choice(((190, 150, 104), (62, 58, 56), (230, 222, 206), (190, 150, 104))), 0.08); p.boite(x, x + l, y, y + h, 0.06, c); p.boite(x, x + l, y + h - 0.03, y + h, 0.075, tuple(v * 0.82 for v in c)); p.boite(x + l * 0.18, x + l * 0.82, y + h * 0.28, y + h * 0.62, 0.065, R.choice(((238, 232, 216), (204, 120, 76), (120, 150, 132)))); p.boite(x + l * 0.3, x + l * 0.7, y + h * 0.42, y + h * 0.47, 0.07, (70, 60, 54)); x += l + R.uniform(0.008, 0.03)
            elif g_ < 0.86:
                for _ in range(R.randint(1, 3)):
                    if x > x1 - 0.24: break
                    c = R.choice(((110, 66, 38), (206, 170, 112), (150, 96, 52))); p.tour(x + 0.055, y, [(0, 0.05), (0.13, 0.05), (0.145, 0.04)], 0.03, teinte(R, c, 0.08)); p.tour(x + 0.055, y, [(0.13, 0.052), (0.17, 0.05)], 0.035, (200, 196, 184)); p.tour(x + 0.055, y, [(0.165, 0.045), (0.2, 0.045)], 0.04, (190, 142, 92)); x += 0.125
            elif i: p.tour(x + 0.07, y, [(0, 0.045), (0.1, 0.065)], 0.05, (226, 220, 208)); _plante(p, R, x + 0.07, y + 0.12, R.uniform(0.25, 0.42), 0.12); x += 0.2
            x += R.uniform(0.03, 0.08)
    # 3. le salon de thé : papier peint sauge à rameaux, lambris clair, deux niches cintrées pleines de théières et de boîtes
    x0, x1 = MURS['salon']; p.boite(x0, x1, 0, 2.85, 0.01, (150, 168, 146)); p.boite(x0, x1, 0, 0.98, 0.03, (226, 214, 190)); p.boite(x0, x1, 0.95, 1.01, 0.06, (236, 226, 204)); [p.boite(x0 + 0.07 + 0.52 * k, x0 + 0.5 + 0.52 * k, 0.16, 0.86, 0.045, (232, 220, 198)) for k in range(5)]
    for k in range(18):
        for j in range(10):
            x, y = x0 + 0.08 + 0.155 * k, 1.1 + 0.18 * j + 0.09 * (k % 2)
            if x < x1 - 0.05: p.boite(x - 0.002, x + 0.002, y - 0.05, y + 0.05, 0.012, (204, 206, 176)); [p.boule(x + g * 0.017, y + q, 0.017, 0.006, 0.012, (206, 208, 180), g * 0.7) for g, q in ((1, 0.03), (-1, 0.012), (1, -0.008), (-1, -0.028))]
    for a, b in ((x0 + 0.22, x0 + 1.26), (x0 + 1.44, x0 + 2.48)):
        m_, r = (a + b) / 2, (b - a) / 2
        for q, c, e in ((0.055, (238, 228, 206), 0.05), (0.0, (120, 134, 116), 0.0)):
            z, X, Y = p._zone(a - q, b + q, 1.12 - q, 2.02 + (r + q) * 0.75); m = (X > a - q) & (X < b + q) & ((Y < 2.02) | (((X - m_) / (r + q)) ** 2 + ((Y - 2.02) / ((r + q) * 0.75)) ** 2 < 1)); p.e[z] = np.where(m, e, p.e[z]); p.c[z] = np.where(m[..., None], lin(c), p.c[z])
        for i, y in enumerate((1.12, 1.46, 1.8, 2.12)):
            t = r if y < 2.02 else r * math.sqrt(1 - ((y + 0.1 - 2.02) / (r * 0.75)) ** 2); y and p.boite(m_ - t, m_ + t, y - 0.028, y, 0.12, (240, 230, 210)); x = m_ - t + 0.05
            while x < m_ + t - 0.14:
                g_ = R.random(); c = R.choice(((240, 234, 222), (206, 130, 116), (84, 116, 134), (222, 178, 90), (110, 134, 108), (232, 192, 182)))
                if g_ < 0.4 and x < m_ + t - 0.3: r_ = R.uniform(0.062, 0.078); _theiere(p, x + r_ * 1.6, y, r_, teinte(R, c, 0.08)); x += r_ * 3.5
                elif g_ < 0.8:
                    for _ in range(R.randint(2, 4)):
                        if x > m_ + t - 0.13: break
                        x += _boite_the(p, R, x, y, teinte(R, R.choice(((46, 74, 62), (176, 60, 52), (214, 164, 76), (64, 88, 112), (120, 66, 60), (54, 50, 50))), 0.1)) + R.uniform(0.004, 0.016)
                else: r_ = 0.042; [_tasse(p, x + r_, y + 0.052 * k, r_, teinte(R, c, 0.06), 0.04 + 0.003 * k) for k in range(R.randint(1, 3))]; x += 0.13
                x += R.uniform(0.01, 0.05)
    def lampe(X, Y): return 0.62 + 0.62 * np.exp(-((Y - 1.95) / 0.7) ** 2) * (0.82 + 0.18 * np.cos((X - 1.42) * 2 * math.pi / 1.38)) + 0.12 * np.exp(-((Y - 0.4) / 0.4) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : la carte, l'ardoise du trottoir, le journal, une affiche
def _carte(d, w, h):
    d.rectangle([w * 0.03, h * 0.04, w * 0.97, h * 0.96], outline=(206, 180, 130), width=5); mot(d, w * 0.5, h * 0.24, h * 0.12, 'LA CARTE', (246, 218, 152), 0.13)
    for i, (a, b) in enumerate((('CAFÉ', 'THÉ VERT'), ('CRÈME', 'THÉ NOIR'), ('NOISETTE', 'TISANE'), ('CHOCOLAT', 'LIMONADE'))): y = h * (0.42 + 0.15 * i); mot(d, w * 0.27, y, h * 0.072, a, (236, 234, 226), 0.14); mot(d, w * 0.74, y, h * 0.072, b, (236, 234, 226), 0.14)
    d.line([(w * 0.5, h * 0.33), (w * 0.5, h * 0.9)], fill=(206, 180, 130), width=4)
def _ardoise(d, w, h):
    mot(d, w / 2, h * 0.17, h * 0.085, 'GOÛTER', (246, 206, 140), 0.14); d.line([(w * 0.2, h * 0.215), (w * 0.8, h * 0.215)], fill=(214, 196, 158), width=5)
    for i, t in enumerate(('CAKE', 'COOKIE', 'TARTE')): mot(d, w / 2, h * (0.335 + 0.115 * i), h * 0.062, t, (234, 232, 224), 0.14)
    c = (240, 238, 230); d.ellipse([w * 0.2, h * 0.9, w * 0.72, h * 0.945], outline=c, width=7); d.polygon([(w * 0.27, h * 0.7), (w * 0.65, h * 0.7), (w * 0.57, h * 0.905), (w * 0.35, h * 0.905)], outline=c, fill=(196, 116, 70)); d.arc([w * 0.56, h * 0.73, w * 0.78, h * 0.86], -100, 110, fill=c, width=8); [d.line([(w * (x + 0.02 * math.sin(k)), h * (0.68 - 0.012 * k)) for k in range(7)], fill=c, width=6) for x in (0.38, 0.47, 0.56)]
def _journal(d, w, h):
    R = random.Random(3); mot(d, w / 2, h * 0.13, h * 0.075, 'NOUVELLES', (36, 34, 34), 0.17, genre='plume'); d.line([(w * 0.06, h * 0.165), (w * 0.94, h * 0.165)], fill=(60, 56, 54), width=4); d.rectangle([w * 0.07, h * 0.2, w * 0.6, h * 0.5], fill=(150, 148, 142)); d.polygon([(w * 0.07, h * 0.5), (w * 0.3, h * 0.3), (w * 0.44, h * 0.42), (w * 0.6, h * 0.34), (w * 0.6, h * 0.5)], fill=(88, 88, 86))
    for a, b, y0 in ((0.07, 0.33, 0.55), (0.37, 0.63, 0.55), (0.67, 0.93, 0.2)):
        y = y0
        while y < 0.95: d.line([(w * a, h * y), (w * (b - (0.1 if R.random() < 0.2 else 0)), h * y)], fill=(120, 116, 110), width=5); y += 0.034
def _affiche(d, w, h):
    d.rectangle([0, 0, w, h], fill=(222, 186, 128)); d.ellipse([w * 0.16, h * 0.08, w * 0.84, h * 0.56], fill=(214, 118, 72)); d.rectangle([0, h * 0.72, w, h], fill=(58, 84, 72)); d.ellipse([w * 0.12, h * 0.76, w * 0.8, h * 0.88], fill=(238, 230, 210))
    d.arc([w * 0.6, h * 0.5, w * 0.88, h * 0.72], -90, 110, fill=(244, 238, 222), width=16); d.pieslice([w * 0.2, h * 0.2, w * 0.72, h * 0.82], 0, 180, fill=(244, 238, 222)); d.ellipse([w * 0.2, h * 0.46, w * 0.72, h * 0.56], fill=(96, 56, 36)); d.ellipse([w * 0.36, h * 0.48, w * 0.6, h * 0.535], fill=(212, 164, 108))
def _cadran(d, w, h):
    d.ellipse([w * 0.02, h * 0.02, w * 0.98, h * 0.98], fill=(246, 240, 224)); c = (40, 36, 34)
    for k in range(12): t = k * math.pi / 6; d.line([(w * (0.5 + q * math.sin(t)), h * (0.5 - q * math.cos(t))) for q in (0.36 if k % 3 else 0.32, 0.43)], fill=c, width=9 if k % 3 == 0 else 5)
    for t, q, l in ((2 * math.pi * 10.15 / 12, 0.22, 11), (2 * math.pi * 9 / 60, 0.33, 7)): d.line([(w / 2, h / 2), (w * (0.5 + q * math.sin(t)), h * (0.5 - q * math.cos(t)))], fill=c, width=l)


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, (704, 576), 256, ((512, 256, 704, 576),)); peindre(A); return A


def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; [Q.mat.setdefault(a, Q.mat[b]) for a, b in (('hetre', 'chene'), ('bois', 'chene'))]              # les noms qu'emploient les pièces du restaurant
    for n, m in (('c-verre', 0.35), ('c-vert', 0.1), ('c-ambre', 0.1), ('c-inox', 0.75), ('c-cuivre', 0.7)): x, l, y, long, _ = Q.mat[n]; Q.mat[n] = (x, l, y, long, True); Q.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)       # ceux-là renvoient la rue
    R = random.Random(4); g = lambda c, f: teinte(R, c, f)
    _colonnes(Q, 'rotin', [(CANNE * k + j, CANNE * k + j + 1, tuple(v * (1.0, 1.0, 1.0, 0.93, 0.93, 0.74)[j] for v in ((58, 104, 80) if k % 2 else (250, 244, 228)))) for k in range(84) for j in range(CANNE)])
    _colonnes(Q, 'carreau', [z for k in range(19) for c in [g((84, 98, 92) if k % 2 else (246, 242, 232), 0.07)] for z in ((DALLE * k, DALLE * (k + 1), c), (DALLE * k, DALLE * k + 1, (150, 144, 132)))])
    _colonnes(Q, 'metro', [z for k in range(24) for c in [g((246, 244, 236), 0.035)] for z in ((METRO * k, METRO * (k + 1), c), (METRO * k, METRO * k + 1, (150, 146, 136)), (METRO * k + 1, METRO * k + 3, (255, 255, 252)), (METRO * k + METRO - 2, METRO * k + METRO, tuple(0.86 * v for v in c)))])
    _mur(Q)
    Q.tuile('carte', feuille(128, 88, (36, 40, 40), _carte) * 1.4, 0.95); Q.tuile('cadran', feuille(64, 64, (60, 40, 30), _cadran) * 1.15, 0.5)
    Q.tuile('ardoise', feuille(72, 112, (38, 41, 42), _ardoise) * 1.35, 0.95); Q.tuile('journal', feuille(56, 80, (232, 228, 216), _journal) * 1.05, 0.95); Q.tuile('affiche', feuille(64, 88, (222, 186, 128), _affiche) * 1.15, 0.8)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def deux(A, P, mat, n):
    """Une face que l'on voit des deux côtés."""
    A.face(P, mat, n); A.face(P, mat, [-v for v in n])
def image(A, nom, l, z0, z1, d, ep=0.012):
    """La même image des deux côtés d'un panneau de `l` × (z1 - z0), à `d` ± `ep`."""
    A.face([(-l / 2, d + ep, z0), (l / 2, d + ep, z0), (l / 2, d + ep, z1), (-l / 2, d + ep, z1)], (nom, (0, 0, 1, 1)), (0, 1, 0)); A.face([(l / 2, d - ep, z0), (-l / 2, d - ep, z0), (-l / 2, d - ep, z1), (l / 2, d - ep, z1)], (nom, (0, 0, 1, 1)), (0, -1, 0))


def chaise_rotin(A):
    """La chaise de terrasse : arceau de rotin clair, assise et dossier tressés vert et crème. Le dossier est vers le fond."""
    z, e = 0.45, CANNE / 128; A.tour(0, 0, z - 0.028, [(0.19, 0), (0.205, 0.014), (0.195, 0.03)], 'c-canne', 10)
    for r in range(8):                                                              # l'assise, un rang de tressage à la fois, coupée au rond
        y0, y1 = -0.195 + 0.0488 * r, -0.195 + 0.0488 * (r + 1); a, b = (math.sqrt(max(0.0009, 0.195 ** 2 - y * y)) for y in (y0, y1)); o = e * (r % 2); A.face([(-a, y0, z), (a, y0, z), (b, y1, z), (-b, y1, z)], 'rotin', (0, 0, 1), u=[o + 0.3 - a, o + 0.3 + a, o + 0.3 + b, o + 0.3 - b])
    pt = lambda t, h: ((0.19 + 0.012 * h) * math.sin(t), -0.185 - 0.05 * h + 0.2 * (1 - math.cos(t)), z + 0.13 + 0.27 * h); n = 6
    for r in range(n):
        for k in range(3):
            t0, t1 = -0.95 + 1.9 * k / 3, -0.95 + 1.9 * (k + 1) / 3; h0, h1 = r / n, (r + 1) / n; q = lambda t, h: pt(t * (1 - 0.32 * max(0, h - 0.6) / 0.4), h); P = [q(t0, h0), q(t1, h0), q(t1, h1), q(t0, h1)]; o = e * (r % 2) + 0.3; m = (t0 + t1) / 2; U = [o + 0.21 * t0, o + 0.21 * t1, o + 0.21 * t1, o + 0.21 * t0]
            A.face(P, 'rotin', (-math.sin(m), math.cos(m), 0.1), u=U); A.face(P, 'rotin', (math.sin(m), -math.cos(m), 0), u=U)
    tube(A, [(-0.2, -0.2, 0.0), (-0.185, -0.12, 0.3), *[pt(-1.0 * (1 - 0.32 * max(0, h - 0.6) / 0.4), h) for h in (0.0, 0.55)], *[pt(t, h) for t, h in ((-0.62, 1.0), (0.0, 1.06), (0.62, 1.0))], *[pt(1.0 * (1 - 0.32 * max(0, h - 0.6) / 0.4), h) for h in (0.55, 0.0)], (0.185, -0.12, 0.3), (0.2, -0.2, 0.0)], 0.0135, 'c-canne')
    for x in (-1, 1): tube(A, [(0.15 * x, 0.12, z - 0.02), (0.185 * x, 0.17, 0.0)], 0.0135, 'c-canne'); tube(A, [(0.165 * x, 0.14, 0.2), (0.188 * x, -0.15, 0.2)], 0.008, 'c-canne')
def chaise_chene(A):
    """La chaise des coffee shops : assise de contreplaqué cintré, dossier en bandeau, quatre pieds noirs évasés."""
    z = 0.45; A.moulure(-0.2, 0.2, [(0.21, z - 0.03), (0.215, z - 0.012), (0.19, z), (-0.12, z - 0.012), (-0.2, z + 0.004)], 'chene'); A.pan(-0.2, 0.2, z - 0.02, z, -0.2, 'chene', dos=True); [A.joue(g * 0.2, -0.2, 0.2, z - 0.022, z - 0.004, 'chene', g) for g in (-1, 1)]
    pt = lambda t, h: (0.215 * math.sin(t), -0.24 + 0.13 * (1 - math.cos(t)) - 0.03 * h, z + 0.23 + 0.17 * h); K = [-1.1, -0.55, 0.0, 0.55, 1.1]
    for a, b in zip(K, K[1:]): m = (a + b) / 2; P = [pt(a, 0), pt(b, 0), pt(b, 1), pt(a, 1)]; N = [(-math.sin(t), math.cos(t), 0.1) for t in (a, b, b, a)]; A.face(P, 'chene', (-math.sin(m), math.cos(m), 0.1), normales=N, u=[a * 0.22, b * 0.22, b * 0.22, a * 0.22]); A.face([(x, y - 0.014, h) for x, y, h in P], 'chene', (math.sin(m), -math.cos(m), 0), u=[a * 0.22, b * 0.22, b * 0.22, a * 0.22]); A.face([pt(a, 1), pt(b, 1), (pt(b, 1)[0], pt(b, 1)[1] - 0.014, pt(b, 1)[2]), (pt(a, 1)[0], pt(a, 1)[1] - 0.014, pt(a, 1)[2])], 'chene', (0, 0, 1))
    for x in (-1, 1): tube(A, [(0.155 * x, 0.15, z - 0.02), (0.195 * x, 0.2, 0.0)], 0.0125, 'c-noir', 4); tube(A, [(0.2 * x, -0.255, 0.0), (0.165 * x, -0.19, z - 0.02), (0.165 * x, -0.2, z + 0.3)], 0.0125, 'c-noir', 4)
def fauteuil(A):
    """Le petit fauteuil de velours des salons de thé : dossier enveloppant, coussin rebondi, pieds de chêne. L'ouverture est vers la rue."""
    n = 8; K = [math.pi * (1.5 + (i / n - 0.5) * 1.32) for i in range(n + 1)]; h = lambda t: 0.5 + 0.26 * max(0.0, -math.sin(t)) ** 1.5
    p = lambda t, r, z: (r * math.cos(t), r * math.sin(t), z); c = 'c-velours'
    for a, b in zip(K, K[1:]):
        for r0, z0, r1, z1, s, q in ((0.27, 0.2, 0.325, 1, 1, -0.1), (0.325, 1, 0.255, 1.0001, 0, 1), (0.255, 1, 0.235, 0.36, -1, 0.2)):
            f = lambda t, r, z: p(t, r, h(t) + (0.018 if r == 0.255 else 0) if z >= 1 else z); N = [(s * math.cos(t), s * math.sin(t), q) for t in (a, b, b, a)]; A.face([f(a, r0, z0), f(b, r0, z0), f(b, r1, z1), f(a, r1, z1)], c, np.mean(N, 0), normales=N)
    for t, g in ((K[0], 1), (K[-1], -1)): A.face([p(t, 0.27, 0.2), p(t, 0.325, h(t)), p(t, 0.255, h(t) + 0.018), p(t, 0.235, 0.2)], c, (g * math.sin(t), -g * math.cos(t), 0))
    A.tour(0, 0.03, 0.2, [(0.25, 0), (0.262, 0.1)], c, 11); A.tour(0, 0.03, 0.3, [(0.262, 0), (0.275, 0.05), (0.262, 0.11), (0.2, 0.145), (0, 0.155)], c, 11)
    for x, y in ((-0.17, 0.19), (0.17, 0.19), (-0.17, -0.18), (0.17, -0.18)): A.tour(x * 1.1, y * 1.1, 0, [(0.011, 0), (0.02, 0.21)], 'chene', 5)
def tabouret(A):
    """Le tabouret de comptoir : assise de cuir cousue, quatre pieds de métal noir, repose-pieds de laiton."""
    A.tour(0, 0, 0.7, [(0.15, 0), (0.17, 0.02), (0.172, 0.045), (0.15, 0.07), (0, 0.078)], 'c-cuir', 12); A.tour(0, 0, 0.685, [(0.156, 0), (0.156, 0.018)], 'laiton', 10); [tube(A, [(0.12 * x, 0.12 * y, 0.69), (0.17 * x, 0.17 * y, 0.0)], 0.012, 'c-noir', 4) for x in (-1, 1) for y in (-1, 1)]; tube(A, [(0.217 * math.cos(t), 0.217 * math.sin(t), 0.27) for t in (2 * math.pi * (k + 0.5) / 8 for k in range(8))], 0.009, 'laiton', 4, True)


def gueridon(A):
    """Le guéridon de bistrot : marbre blanc, cerclage de laiton, pied de fonte."""
    A.tour(0, 0, TABLE - 0.032, [(0.29, 0), (0.306, 0.004), (0.306, 0.03), (0.3, 0.032)], 'laiton', 18); A.tour(0, 0, TABLE, [(0.3, 0), (0, 0)], 'c-marbre', 18); pied(A); R = random.Random(6)
    for k in range(5):                                                              # les veines du marbre, grises, très fines
        a = 0.9 + R.uniform(-0.3, 0.3); x, y = R.uniform(-0.16, 0.16), R.uniform(-0.16, 0.16); l, w = R.uniform(0.06, 0.12), R.uniform(0.002, 0.004); c, q = math.cos(a), math.sin(a); A.face([(x - l * c, y - l * q, TABLE + 0.001), (x + w * q, y - w * c, TABLE + 0.001), (x + l * c, y + l * q, TABLE + 0.001), (x - w * q, y + w * c, TABLE + 0.001)], 'zinc', (0, 0, 1))
def table_chene(A):
    """Une table de chêne clair à bords ronds, pied noir."""
    l, b = 0.34, 0.05; P = [(l, -l + b), (l, l - b), (l - b, l), (-l + b, l), (-l, l - b), (-l, -l + b), (-l + b, -l), (l - b, -l)]
    for k in range(4): y0, y1 = -l + 2 * l * k / 4, -l + 2 * l * (k + 1) / 4; a, c = (l - b if abs(y) > l - 0.01 else l for y in (y0, y1)); A.face([(-a, y0, TABLE), (a, y0, TABLE), (c, y1, TABLE), (-c, y1, TABLE)], 'chene', (0, 0, 1), u=[0.7 * k, 0.7 * k + 2 * a, 0.7 * k + 2 * c, 0.7 * k])
    for p, q in zip(P, P[1:] + P[:1]): A.face([(*p, TABLE - 0.032), (*q, TABLE - 0.032), (*q, TABLE), (*p, TABLE)], 'chene', (p[0] + q[0], p[1] + q[1], 0))
    pied(A)


def soucoupe(A, s, d, z, r=0.07, m='c-porcelaine'): A.tour(s, d, z, [(r * 0.55, 0), (r, 0.013), (0, 0.004)], m, 9)
def tasse(A, s, d, z, r, h, m, dedans='c-vin', a=0.0, n=8):
    """Une tasse ronde et son anse, tournée de `a` ; `dedans` None : une autre est posée dessus, l'intérieur ne se voit pas."""
    A.tour(s, d, z, [(r * 0.55, 0), (r * 0.9, h * 0.4), (r, h)], m, n); dedans and A.tour(s, d, z, [(r, h), (0, h * 0.78)], dedans, n); c, q = math.cos(a), math.sin(a); P = [(s + x * c, d + x * q, z + y) for x, y in ((r * 0.9, h * 0.88), (r * 1.6, h * 0.66), (r * 0.82, h * 0.28))]; tube(A, P, 0.0045, m, 3)
def cuillere(A, s, d, z, a, l=0.1): c, q = math.cos(a), math.sin(a); f = lambda u, v: (s + u * c - v * q, d + u * q + v * c, z); A.face([f(0, -0.003), f(l, -0.004), f(l, 0.004), f(0, 0.003)], 'c-inox', (0, 0.2, 1)); A.face([f(-0.03, 0), f(-0.014, -0.01), f(0.004, 0), f(-0.014, 0.01)], 'c-inox', (0, 0.2, 1))
def theiere(A, s, d, z, r, m, a=0.0, bouton='laiton'):
    """Une théière ventrue : panse, couvercle et son bouton, anse, bec vers `a`."""
    A.tour(s, d, z, [(r * 0.6, 0), (r, r * 0.62), (r * 0.78, r * 1.28), (r * 0.42, r * 1.5), (0, r * 1.7)], m, 9); A.tour(s, d, z + r * 1.64, [(r * 0.13, 0), (r * 0.13, r * 0.14), (0, r * 0.2)], bouton, 5)
    c, q = math.cos(a), math.sin(a); f = lambda x, y: (s + x * r * c, d + x * r * q, z + y * r); tube(A, [f(0.85, 0.55), f(1.3, 0.85), f(1.55, 1.35)], r * 0.13, m, 4); tube(A, [f(-0.85, 1.2), f(-1.45, 1.25), f(-1.6, 0.8), f(-0.95, 0.42)], r * 0.075, m, 3)
def croissant(A, s, d, z, r, a): E.croissant(A, s, d, z, r, a, 'croute')
def assiette(A, s, d, z, r, m): A.tour(s, d, z, [(r * 0.6, 0), (r, 0.012), (r * 0.7, 0.007), (0, 0.006)], m, 11)
def part(A, s, d, z, a, l, h, bandes, dessus):
    """Une part de gâteau : la tranche en couches, le dessus, la pointe vers `a`."""
    P = [np.array((s, d)) + l * np.array((math.cos(a + t), math.sin(a + t))) for t in (0.3, 0.0, -0.3)]; o = np.array((s, d)) - 0.35 * l * np.array((math.cos(a), math.sin(a))); P = [p - 0.35 * l * np.array((math.cos(a), math.sin(a))) for p in P]; C_ = [o, P[2], P[1], P[0]]; y = 0.0
    for q, m in bandes:
        for i in range(4): u, v = C_[i], C_[(i + 1) % 4]; w = (u + v) / 2 - (np.array((s, d)) + 0.2 * l * np.array((math.cos(a), math.sin(a)))); A.face([(*u, z + y * h), (*v, z + y * h), (*v, z + (y + q) * h), (*u, z + (y + q) * h)], m, (*w, 0))
        y += q
    A.face([(*p, z + h) for p in C_], dessus, (0, 0, 1))
CAROTTE = ((0.36, 'c-canne'), (0.1, 'c-blanc'), (0.36, 'c-canne'), (0.18, 'c-blanc'))
CHOCOLAT = ((0.4, 'c-chocolat'), (0.12, 'c-rose'), (0.36, 'c-chocolat'), (0.12, 'c-vin'))


# ce qui se boit et se mange, posé sur une table : autour de son milieu, le buveur est à gauche (`s` négatif)
def creme(A):
    """Un grand crème, sa cuiller, un verre d'eau et un croissant."""
    soucoupe(A, 0, 0, 0, 0.074); tasse(A, 0, 0, 0.007, 0.047, 0.058, 'c-porcelaine', 'c-canne', 0.7); cuillere(A, 0.012, 0.058, 0.016, 0.5); assiette(A, -0.03, -0.17, 0, 0.085, 'c-porcelaine'); croissant(A, -0.03, -0.17, 0.01, 0.062, 0.5); RE.gobelet(A, 0.11, -0.07, 0, 0.095)
def express(A):
    """Deux petits noirs, l'un en face de l'autre."""
    for x, y, a in ((-0.12, 0.03, 0.5), (0.13, -0.04, 3.4)): soucoupe(A, x, y, 0, 0.056); tasse(A, x, y, 0.007, 0.03, 0.045, 'c-porcelaine', 'c-vin', a); cuillere(A, x + 0.03 * math.cos(a + 1.6), y + 0.035, 0.012, a + 1.2, 0.07)
    A.tour(0.01, 0.13, 0, [(0.03, 0), (0.036, 0.04)], 'c-inox', 8); [A.bloc(x - 0.011, x + 0.011, 0.12, 0.142, 0.028, 0.05 + q, 'c-blanc' if q else 'c-kraft', 'fgdh') for x, q in ((-0.002, 0.004), (0.024, 0.0))]
def flat_white(A):
    """Une tasse de grès large, son dessin de lait, et un cookie sur une planchette de chêne."""
    soucoupe(A, 0, 0, 0, 0.076, 'c-bleu'); tasse(A, 0, 0, 0.007, 0.05, 0.052, 'c-bleu', 'c-canne', 0.6, 10); A.tour(0, 0, 0.05, [(0.026, 0), (0, 0.0006)], 'c-blanc', 7); A.bloc(-0.11, 0.05, -0.215, -0.115, 0, 0.012, 'chene', 'fgdh'); cookie(A, -0.035, -0.165, 0.012, 0.043, 3)
def the(A):
    """Le thé pour deux : la théière de grès, deux tasses, le petit pot de lait."""
    theiere(A, 0.03, -0.1, 0, 0.068, 'c-sauge', 0.5, 'chene'); [(soucoupe(A, x, y, 0, 0.066), tasse(A, x, y, 0.007, 0.044, 0.05, 'c-porcelaine', 'c-ambre', a)) for x, y, a in ((-0.12, 0.06, 0.8), (0.14, 0.08, 2.6))]; A.tour(-0.1, -0.1, 0, [(0.022, 0), (0.032, 0.03), (0.026, 0.072)], 'c-porcelaine', 7); A.tour(-0.1, -0.1, 0.055, [(0.027, 0), (0, 0)], 'c-blanc', 7)
def gouter(A):
    """Une part de gâteau au chocolat, sa fourchette, et des macarons sur un petit pied."""
    assiette(A, -0.02, 0.03, 0, 0.095, 'c-rose'); part(A, -0.03, 0.03, 0.009, 0.5, 0.115, 0.06, CHOCOLAT, 'c-vin'); A.tour(-0.045, 0.02, 0.069, [(0.013, 0), (0.011, 0.01), (0, 0.015)], 'c-rouge', 6); cuillere(A, 0.02, 0.085, 0.013, 0.2, 0.1)
def cookie(A, s, d, z, r, g):
    """Un cookie aux bords inégaux, ses pépites."""
    R = random.Random(g); n = 8; t0 = R.uniform(0, 3); P = [(s + r * q * math.cos(t0 + 2 * math.pi * k / n), d + r * q * math.sin(t0 + 2 * math.pi * k / n)) for k in range(n) for q in [R.uniform(0.9, 1.08)]]; h = r * R.uniform(0.28, 0.36)
    for p, q in zip(P, P[1:] + P[:1]): u = lambda v, k: (s + (v[0] - s) * k, d + (v[1] - d) * k); m = (p[0] + q[0] - 2 * s, p[1] + q[1] - 2 * d); A.face([(*p, z), (*q, z), (*u(q, 0.86), z + h), (*u(p, 0.86), z + h)], 'croute', (*m, r)); A.face([(*u(p, 0.86), z + h), (*u(q, 0.86), z + h), (s, d, z + h * 1.12)], 'croute', (0, 0, 1), u=[0, r * 0.7, r * 0.35])
    for _ in range(5): t, q = R.uniform(0, 6.3), R.uniform(0.1, 0.7) * r; x, y = s + q * math.cos(t), d + q * math.sin(t); w = r * 0.13; A.face([(x - w, y, z + h * 1.1), (x, y - w, z + h * 1.1), (x + w * 1.2, y, z + h * 1.16), (x, y + w, z + h * 1.1)], 'c-chocolat', (0, 0, 1))


# le comptoir
def percolateur(A):
    """La machine à café des vieux zincs : une colonne de laiton et de cuivre, son dôme, son manomètre et ses robinets. Aucune marque."""
    A.tour(0, 0, 0, [(0.21, 0), (0.205, 0.035), (0.165, 0.06)], 'laiton', 14); A.tour(0, 0, 0.06, [(0.155, 0), (0.155, 0.36)], 'laiton', 14)
    for z in (0.2, 0.38): A.tour(0, 0, z, [(0.155, 0), (0.172, 0.018), (0.155, 0.036)], 'c-cuivre', 14)
    A.tour(0, 0, 0.42, [(0.165, 0), (0.15, 0.07), (0.09, 0.14), (0.03, 0.165)], 'laiton', 14); A.tour(0, 0, 0.585, [(0.016, 0), (0.04, 0.05), (0.02, 0.09), (0, 0.105)], 'laiton', 8)
    for t in (0.35, 1.57, 2.8, -1.57):                                              # quatre robinets, dont un vers le bar
        c, q = math.cos(t), math.sin(t); f = lambda x, z, y=0.0: (x * c - y * q, x * q + y * c, z); tube(A, [f(0.16, 0.29), f(0.24, 0.29), f(0.255, 0.23)], 0.013, 'laiton', 4); A.fuseau(f(0.225, 0.33, -0.045), f(0.225, 0.33, 0.045), 0.012, 'c-noir', 4, 1, 1.0, 0.8)
    P = [(0.036 * math.cos(k * math.pi / 5), 0.16, 0.315 + 0.036 * math.sin(k * math.pi / 5)) for k in range(10)]; [A.face([(0, 0.17, 0.315), P[k], P[(k + 1) % 10]], 'c-blanc', (0, 1, 0)) for k in range(10)]; A.face([(-0.003, 0.172, 0.306), (0.004, 0.172, 0.31), (0.016, 0.172, 0.338)], 'c-noir', (0, 1, 0))
def moulin(A):
    """Le moulin à café : trémie de verre pleine de grains, corps noir, bec et plateau."""
    A.bloc(-0.08, 0.08, -0.1, 0.12, 0, 0.03, 'c-inox', 'fgdha'); A.bloc(-0.062, 0.062, -0.1, 0.03, 0.03, 0.34, 'c-noir', 'fgdha'); A.bloc(-0.035, 0.035, 0.03, 0.085, 0.2, 0.27, 'c-inox', 'fgdhb'); A.tour(0, 0.06, 0.075, [(0.034, 0), (0.034, 0.05), (0.03, 0.05), (0, 0.045)], 'c-inox', 8); A.bloc(0.062, 0.075, -0.06, -0.01, 0.12, 0.2, 'laiton', 'fgdha')
    A.tour(0, -0.035, 0.34, [(0.045, 0), (0.05, 0.02), (0.088, 0.13)], 'c-vin', 9); A.tour(0, -0.035, 0.47, [(0.088, 0), (0.094, 0.055)], 'c-verre', 9); A.tour(0, -0.035, 0.525, [(0.098, 0), (0.098, 0.014), (0, 0.022)], 'c-noir', 9)
def piles(A):
    """Tasses empilées sur un torchon, prêtes à servir : des piles inégales, jamais droites."""
    R = random.Random(8); A.plat(-0.25, 0.25, -0.11, 0.11, 0.004, 'c-creme')
    for i, (x, y, n) in enumerate(((-0.19, -0.03, 4), (-0.085, 0.03, 3), (0.02, -0.035, 5), (0.125, 0.035, 3), (0.2, -0.045, 2))):
        for k in range(n): a, b = x + R.uniform(-0.006, 0.006), y + R.uniform(-0.006, 0.006); z = 0.004 + 0.042 * k; A.tour(a, b, z, [(0.024, 0), (0.039, 0.028), (0.042, 0.052)] if k == 0 else [(0.034, 0.01), (0.042, 0.052)], 'c-porcelaine' if i != 2 else 'c-sauge', 9); k == n - 1 and A.tour(a, b, z, [(0.042, 0.052), (0.034, 0.024), (0, 0.014)], 'c-porcelaine', 9)
def cloche(A):
    """Un kouglof sucré sous sa cloche de verre : le verre se lit par son bord, ses arêtes et son bouton."""
    A.tour(0, 0, 0, [(0.08, 0), (0.028, 0.03), (0.03, 0.09), (0.166, 0.112), (0.168, 0.122), (0, 0.12)], 'c-porcelaine', 14)
    n = 9
    for k in range(n):                                                              # les côtes du moule : un creux, une bosse
        t = [2 * math.pi * (k + q) / n for q in (0.0, 0.5, 1.0)]; pr = lambda x, g: [((0.03 + (r - 0.03) * g) * math.cos(x) if i < 4 else 0.02 * math.cos(x), (0.03 + (r - 0.03) * g) * math.sin(x) if i < 4 else 0.02 * math.sin(x), 0.12 + h) for i, (r, h) in enumerate(((0.108, 0.0), (0.112, 0.04), (0.092, 0.082), (0.055, 0.1), (0.02, 0.08)))]
        for a, b, g0, g1 in ((t[0], t[1], 0.86, 1.08), (t[1], t[2], 1.08, 0.86)):
            U, V, m = pr(a, g0), pr(b, g1), (a + b) / 2 + (0.35 if g0 > 1 else -0.35)
            for i in range(4): A.face([U[i], V[i], V[i + 1], U[i + 1]], 'croute' if i < 2 else 'c-blanc', (math.cos(m), math.sin(m), (0.1, 0.6, 1.4, 2)[i]))
    dome = [(0.15, 0.122), (0.152, 0.2), (0.135, 0.265), (0.09, 0.31), (0.03, 0.326)]; A.tour(0, 0, 0.12, [(0.155, 0), (0.15, 0.012)], 'c-verre', 14); A.tour(0, 0, 0.322, [(0.012, 0), (0.024, 0.03), (0, 0.046)], 'c-verre', 7)
    for k in range(6):
        t = math.pi * (k + 0.25) / 3; w = 0.016 if k in (0, 4) else 0.006
        for (r0, z0), (r1, z1) in zip(dome, dome[1:]): c, q = math.cos(t), math.sin(t); f = lambda r, z, e: (r * c - e * q, r * q + e * c, z); deux(A, [f(r0, z0, -w * r0 / 0.15), f(r0, z0, w * r0 / 0.15), f(r1, z1, w * r1 / 0.15), f(r1, z1, -w * r1 / 0.15)], 'c-verre', (c, q, 0.3))
def vitrine(genre):
    """La vitrine à gâteaux, à poser sur le comptoir : socle de chêne, arêtes de laiton, deux étages garnis."""
    def f(A):
        R = random.Random(genre); w, p = 0.46, 0.2; A.bloc(-w, w, -p, p, 0, 0.055, 'chene', 'fgda'); A.plat(-w, w, -p, p, 0.055, 'c-marbre', True, 0.35); A.bloc(-w, w, -p, 0.06, 0.232, 0.244, 'c-verre', 'fgha')
        for x in (-w + 0.008, w - 0.008): tube(A, [(x, p - 0.01, 0.05), (x, p - 0.02, 0.3), (x, p - 0.09, 0.42), (x, -p + 0.01, 0.42), (x, -p + 0.01, 0.05)], 0.008, 'laiton', 3)
        for y, z in ((p - 0.09, 0.42), (-p + 0.01, 0.42)): tube(A, [(-w, y, z), (w, y, z)], 0.008, 'laiton', 3)
        A.face([(-w, p - 0.09, 0.425), (w, p - 0.09, 0.425), (w, p - 0.13, 0.427), (-w, p - 0.13, 0.427)], 'c-verre', (0, 0, 1)); r = lambda e: R.uniform(-e, e); bas, haut_ = 0.057, 0.245
        if genre == 1:
            for k in range(5): croissant(A, -0.37 + 0.13 * k + r(0.012), 0.07 + r(0.02), bas, R.uniform(0.056, 0.066), 0.5 + r(0.45))
            for k in range(4): x = 0.21 + 0.062 * k; A.fuseau((x - 0.02 + r(0.008), 0.0, bas + 0.03), (x + 0.02 + r(0.008), 0.13 + r(0.01), bas + 0.03), 0.031, 'croute', 6, 3, 0.75, 0.75)
            for k in range(7): cookie(A, -0.36 + 0.118 * k + r(0.01), -0.05 + r(0.012), haut_ + (0.012 if k % 3 == 1 else 0), R.uniform(0.043, 0.053), k)
        else:
            for k in range(4): x = -0.36 + 0.13 * k + r(0.008); part(A, x, 0.09 + r(0.01), bas, 1.57 + r(0.25), 0.115, R.uniform(0.07, 0.078), CAROTTE if k % 2 else CHOCOLAT, 'c-blanc' if k % 2 else 'c-vin'); A.tour(x, 0.075, bas + 0.076, [(0.012, 0), (0, 0.014)], 'c-canne' if k % 2 else 'c-rouge', 6)
            for k in range(3): x = 0.17 + 0.115 * k; A.tour(x, 0.08 + r(0.012), bas, [(0.038, 0), (0.049, 0.026), (0.042, 0.024)], 'croute', 9); A.tour(x, 0.08, bas + 0.022, [(0.043, 0), (0, 0.014 + 0.012 * (k == 1))], ('c-citron', 'c-rouge', 'c-pistache')[k], 8)
            for k in range(8): x = -0.36 + 0.1 * k + r(0.012); y = -0.05 + r(0.015); A.tour(x, y, haut_, [(0.026, 0), (0.034, 0.034)], 'c-kraft', 6); A.tour(x, y, haut_ + 0.032, [(0.039, 0), (0.033, 0.02 + r(0.004)), (0, 0.034 + r(0.005))], ('croute', 'c-chocolat', 'croute')[k % 3], 6)
    return f
def gateau(bandes, nappage, graine):
    """Un gâteau entamé sur son pied : une part manque, les couches se voient, le tour est lissé à la spatule."""
    def f(A):
        R = random.Random(graine); r, h, z = 0.125, 0.105, 0.11; A.tour(0, 0, 0, [(0.075, 0), (0.024, 0.03), (0.03, 0.085), (0.166, 0.1), (0.168, 0.11), (0, 0.109)], 'c-porcelaine', 14)
        a0, a1 = math.radians(112), math.radians(112 + 306); n = 14; K = [a0 + (a1 - a0) * i / n for i in range(n + 1)]; P = [(r * q * math.cos(t), r * q * math.sin(t)) for t in K for q in [R.uniform(0.975, 1.02)]]; H = [z + h + R.uniform(-0.002, 0.004) for _ in K]
        for i in range(n): u, v = P[i], P[i + 1]; A.face([(*u, z), (*v, z), (*v, H[i + 1] - 0.01), (*u, H[i] - 0.01)], nappage, (u[0] + v[0], u[1] + v[1], 0), normales=[(*u, 0), (*v, 0), (*v, 0.05), (*u, 0.05)]); A.face([(*u, H[i] - 0.01), (*v, H[i + 1] - 0.01), (v[0] * 0.92, v[1] * 0.92, H[i + 1]), (u[0] * 0.92, u[1] * 0.92, H[i])], nappage, (u[0] + v[0], u[1] + v[1], 0.2)); A.face([(u[0] * 0.92, u[1] * 0.92, H[i]), (v[0] * 0.92, v[1] * 0.92, H[i + 1]), (0, 0, z + h)], nappage, (0, 0, 1))
        for p, g in ((P[0], 1), (P[-1], -1)):
            y = 0.0
            for q, m in bandes: A.face([(0, 0, z + y * h), (*p, z + y * h), (*p, z + (y + q) * h), (0, 0, z + (y + q) * h)], m, (-g * p[1], g * p[0], 0)) if g < 0 else A.face([(0, 0, z + y * h), (*p, z + y * h), (*p, z + (y + q) * h), (0, 0, z + (y + q) * h)], m, (p[1], -p[0], 0)); y += q
        for k in range(9): t = a0 + (a1 - a0) * (k + 0.5) / 9; x, y = 0.095 * math.cos(t), 0.095 * math.sin(t); q = R.uniform(0.9, 1.15); A.tour(x, y, z + h, [(0.015 * q, 0), (0, 0.021 * q)], ('c-rouge', 'c-rouge', 'c-citron')[k % 3] if graine == 2 else ('c-canne', 'c-pistache')[k % 2], 6)
    return f
def bocaux(A):
    """Trois bocaux : des grains, des meringues, des biscuits ; couvercles de chêne."""
    R = random.Random(12)
    for x, y, r, h, m in ((-0.13, 0, 0.056, 0.17, 'c-vin'), (0.0, 0.02, 0.062, 0.2, 'c-rose'), (0.135, -0.01, 0.055, 0.15, 'croute')):
        A.tour(x, y, 0, [(r, 0), (r, h * 0.62)], m, 10); [A.tour(x + r * 0.55 * math.cos(t), y + r * 0.55 * math.sin(t), h * 0.6, [(r * 0.38, 0), (0, r * R.uniform(0.3, 0.5))], m, 6) for t in (0.4, 2.0, 3.7, 5.2)]; A.tour(x, y, h * 0.62, [(r * 1.004, 0), (r * 1.004, 0.004)], 'c-verre', 10); A.tour(x, y, h * 0.86, [(r, 0), (r * 0.9, h * 0.1), (r * 0.9, h * 0.14)], 'c-verre', 10); [tube(A, [(x + r * math.cos(t), y + r * math.sin(t), h * 0.6), (x + r * math.cos(t), y + r * math.sin(t), h * 0.88)], 0.0035, 'c-verre', 3) for t in (0.3, 1.7, 2.7, 4.4)]; A.tour(x, y, h, [(r * 0.98, 0), (r * 0.98, 0.022), (0, 0.024)], 'chene', 10)
def pot(A, s, d, z, r, h, m): A.tour(s, d, z, [(r * 0.72, 0), (r, h), (r * 0.9, h), (r * 0.86, h * 0.86)], m, 10); A.tour(s, d, z + h * 0.86, [(r * 0.87, 0), (0, 0.004)], 'c-vin', 8)
def feuille_(A, b, t, l, w, m, plie=0.35):
    """Une feuille pliée sur sa nervure, de `b` vers `t` ; large de `w`, vue des deux côtés."""
    b, t = np.array(b, float), np.array(t, float); v = t - b; v = v / np.linalg.norm(v); c = np.cross(v, (0, 0, 1.0)); c = c / (np.linalg.norm(c) + 1e-9); u = np.cross(c, v); e = b + v * l; q = b + v * l * 0.42 + u * l * 0.1; e = e - u * l * 0.18
    for g in (-1, 1): a = q + c * g * w / 2 + u * w * plie * 0.5; n = np.cross(c * g, v) * g; n = n if n[2] >= 0 else -n; deux(A, [b, a, e, q], m, n - c * g * plie)
def plante_haute(A):
    """Un caoutchouc dans son pot de terre, à poser au sol : 1,35 m, larges feuilles en désordre."""
    R = random.Random(14); pot(A, 0, 0, 0, 0.16, 0.28, 'c-terre'); T_ = [[(0, 0, 0.24), (0.02, 0.02, 0.7), (-0.01, 0.0, 1.12)], [(0.04, -0.02, 0.24), (0.1, 0.02, 0.62), (0.13, 0.0, 0.9)], [(-0.04, 0.0, 0.24), (-0.1, -0.02, 0.6), (-0.15, 0.03, 0.84)]]; [tube(A, t, 0.009, 'c-chocolat', 3) for t in T_]
    for i, t in enumerate(T_):
        for k in range((9, 6, 6)[i]): q = 0.3 + 0.7 * k / (8, 5, 5)[i]; p = np.array(t[0]) * (1 - q) + np.array(t[2]) * q; a = 2.4 * k + i * 1.3; e = R.uniform(0.35, 0.9) if q < 0.9 else 1.6; l = R.uniform(0.17, 0.25); feuille_(A, p, p + (math.cos(a), math.sin(a), e), l, l * 0.5, 'c-feuille2' if q > 0.85 else 'c-feuille')
def plante_tombante(A):
    """Un pothos dans un pot blanc, le pot au ras du bord d'une étagère ou du comptoir (`d` = le bord − 0,085) : ses tiges passent devant et retombent de 45 cm."""
    R = random.Random(15); pot(A, 0, 0, 0, 0.075, 0.12, 'c-porcelaine')
    for k in range(6):
        a = 0.3 + 0.52 * k; c = [0.45, 0.3, 0.4, 0.22, 0.36, 0.16][k]; x, y = 0.07 * math.cos(a), 0.07 * math.sin(a); v = 0.105 + 0.03 * math.sin(a); P = [(x, y, 0.12), (x * 1.7, v, 0.1), (x * 1.9, v + 0.01, 0.1 - c)]; deux(A, [P[1], P[2], (P[2][0] + 0.006, P[2][1], P[2][2]), (P[1][0] + 0.006, P[1][1], P[1][2])], 'c-feuille', (x, y, 0)); n = int(c / 0.085) + 1
        for j in range(n): h = 0.1 - c * j / n; b = a + (0.8 if j % 2 else -0.8); p = np.array((x * 1.8, v + 0.005, h)); feuille_(A, p, p + (math.cos(b), max(0.1, math.sin(b)), 0.1 if j < 1 else -0.6), R.uniform(0.06, 0.085), 0.05, 'c-feuille2' if R.random() < 0.45 else 'c-feuille')
    for k in range(6): a = 1.05 * k + 0.4; feuille_(A, (0, 0, 0.11), (math.cos(a), math.sin(a), 0.11 + R.uniform(0.6, 1.4)), R.uniform(0.09, 0.12), 0.055, 'c-feuille')
def bouquet(A):
    """Trois tiges dans une petite bouteille, pour une table."""
    A.tour(0, 0, 0, [(0.026, 0), (0.03, 0.05), (0.013, 0.085), (0.015, 0.11)], 'c-ambre', 7)
    for a, h, m in ((0.4, 0.24, 'c-rouge'), (2.4, 0.21, 'c-citron'), (4.4, 0.265, 'c-rose')): x, y = 0.035 * math.cos(a), 0.035 * math.sin(a); tube(A, [(0, 0, 0.1), (x, y, h)], 0.0025, 'c-feuille', 3); A.tour(x, y, h - 0.008, [(0.004, 0), (0.021, 0.014), (0, 0.028)], m, 6); feuille_(A, (x * 0.5, y * 0.5, 0.15), (x * 3, y * 3, 0.22), 0.06, 0.022, 'c-feuille2')
def journal(A):
    """Un journal plié, laissé de travers sur une table."""
    c, q = math.cos(0.3), math.sin(0.3); f = lambda x, y, z: (x * c - y * q, x * q + y * c, z); A.face([f(-0.09, -0.13, 0.008), f(0.09, -0.13, 0.008), f(0.09, 0.13, 0.012), f(-0.09, 0.13, 0.012)][::-1], ('journal', (0, 0, 1, 1)), (0, 0, 1)); [A.face([f(x0, y0, 0), f(x1, y1, 0), f(x1, y1, 0.01), f(x0, y0, 0.01)], 'c-blanc', f(x0 + x1, y0 + y1, 0)) for x0, y0, x1, y1 in ((-0.09, 0.13, 0.09, 0.13), (0.09, -0.13, 0.09, 0.13), (-0.09, -0.13, -0.09, 0.13))]


# les murs : autour du milieu de leur épaisseur, à poser à `d` = FOND ; les mêmes des deux côtés
def carte(A):
    """La grande ardoise de la carte, sous son cadre de chêne."""
    w, h = 0.55, 0.378; image(A, 'carte', 2 * w, -h, h, 0.0, 0.008)
    for z in (-h - 0.03, h): A.bloc(-w - 0.03, w + 0.03, -0.022, 0.022, z, z + 0.03, 'chene', 'fahb')
    for x in (-w - 0.03, w): A.bloc(x, x + 0.03, -0.022, 0.022, -h, h, 'chene', 'fagd')
def chevalet(A):
    """L'ardoise du goûter sur son chevalet, à poser au sol."""
    for x in (-0.25, 0.25): A.bloc(x - 0.016, x + 0.016, -0.018, 0.018, 0.0, 1.13, 'chene', 'fgdah')
    A.bloc(-0.25, 0.25, -0.014, 0.014, 0.2, 0.25, 'chene', 'fahb'); A.bloc(-0.25, 0.25, -0.014, 0.014, 1.05, 1.1, 'chene', 'fahb'); image(A, 'ardoise', 0.47, 0.27, 1.04, 0.0, 0.008)
def cadre(A):
    """L'affiche à la tasse, sous une baguette noire."""
    w, h = 0.24, 0.33; image(A, 'affiche', 2 * w, -h, h, 0.0, 0.006); [A.bloc(-w - 0.018, w + 0.018, -0.016, 0.016, z, z + 0.018, 'c-noir', 'fahb') for z in (-h - 0.018, h)]; [A.bloc(x, x + 0.018, -0.016, 0.016, -h, h, 'c-noir', 'fagd') for x in (-w - 0.018, w)]
def horloge(A):
    """La pendule de café : un cadran crème cerclé de laiton."""
    n, r = 16, 0.19; K = [2 * math.pi * k / n for k in range(n + 1)]
    for a, b in zip(K, K[1:]):
        p = lambda t, q, d: (q * math.cos(t), d, q * math.sin(t))
        for s in (1, -1): A.face([p(a, r, 0.03 * s), p(b, r, 0.03 * s), p(b, r - 0.025, 0.034 * s), p(a, r - 0.025, 0.034 * s)], 'laiton', (0, s, 0))
        A.face([p(a, r, -0.03), p(b, r, -0.03), p(b, r, 0.03), p(a, r, 0.03)], 'laiton', (math.cos((a + b) / 2), 0, math.sin((a + b) / 2)))
    Y = [-0.163, -0.1515, -0.1237, -0.0875, 0.0875, 0.1237, 0.1515, 0.163]; x = lambda v: 0.5 + v / 0.35
    for a, b in zip(Y, Y[1:]):                                                      # l'image est carrée : des bandes qui finissent sous le cercle de laiton
        w = math.sqrt(0.185 ** 2 - max(a * a, b * b)); w = min(w, 0.17)
        for g in (1, -1): A.face([(-w * g, 0.026 * g, a), (w * g, 0.026 * g, a), (w * g, 0.026 * g, b), (-w * g, 0.026 * g, b)], ('cadran', (x(-w), x(a), x(w), x(b))), (0, g, 0))
def journaux(A):
    """Trois journaux pendus à leur baguette, sur une réglette de bois."""
    A.bloc(-0.36, 0.36, -0.02, 0.02, 0.3, 0.34, 'chene', 'fahbgd'); R = random.Random(4)
    for x in (-0.23, 0.0, 0.23): w, h, g = 0.1, R.uniform(0.27, 0.3), R.uniform(-0.008, 0.008); tube(A, [(x, 0.0, 0.33), (x + g, 0.0, -0.06)], 0.008, 'c-canne', 4); A.face([(x - w + g, 0.018, 0.25 - h), (x + w + g, 0.018, 0.25 - h), (x + w, 0.014, 0.27), (x - w, 0.014, 0.27)], ('journal', (0, 0, 1, 1)), (0, 1, 0)); A.face([(x + w + g, -0.018, 0.25 - h), (x - w + g, -0.018, 0.25 - h), (x - w, -0.014, 0.27), (x + w, -0.014, 0.27)], ('journal', (0, 0, 1, 1)), (0, -1, 0))
def etagere(genre):
    """Une étagère ouverte de 0,96 m, deux planches et leurs équerres, garnie d'objets ronds : elle se lit des deux côtés."""
    def f(A):
        R = random.Random(40 + genre); w, p = 0.48, 0.105
        for z in (0.0, 0.36): A.bloc(-w, w, -p, p, z - 0.028, z, 'chene', 'fahbgd', 0.5)
        for x in (-0.36, 0.36): [A.bloc(x - 0.01, x + 0.01, -p, -p + 0.012, z - 0.14, z - 0.028, 'c-noir', 'fgda') for z in (0.0, 0.36)]
        def tasses(x, z, m, n):
            for k in range(n): tasse(A, x + R.uniform(-0.004, 0.004), R.uniform(-0.02, 0.02), z + 0.056 * k, 0.042, 0.062, m, m if k == n - 1 else None, R.uniform(-0.4, 0.4), 8)
        def boite(x, z, r, h, m): y = R.uniform(-0.02, 0.02); A.tour(x, y, z, [(r, 0), (r, h)], m, 9); A.tour(x, y, z + h * 0.82, [(r * 1.06, 0), (r * 1.06, h * 0.18), (0, h * 0.2)], m, 9); [A.pan(x - r * 0.62, x + r * 0.62, z + h * 0.2, z + h * 0.62, y + g * r * 1.01, 'c-etiquette', dos=g < 0) for g in (1, -1)]
        if genre:
            theiere(A, -0.34, 0, 0, 0.07, 'c-rose', 0.2); [boite(x, 0, r, h, m) for x, r, h, m in ((-0.14, 0.046, 0.16, 'c-bleu'), (-0.035, 0.05, 0.135, 'c-rouge'), (0.07, 0.043, 0.175, 'c-noir'))]; theiere(A, 0.29, 0, 0, 0.078, 'c-bleu', 2.9)
            [boite(x, 0.36, r, h, m) for x, r, h, m in ((-0.4, 0.05, 0.15, 'c-sauge'), (-0.29, 0.045, 0.18, 'c-velours'))]; theiere(A, -0.07, 0, 0.36, 0.072, 'c-noir', 0.1); tasses(0.17, 0.36, 'c-porcelaine', 2); tasses(0.29, 0.36, 'c-rose', 2); boite(0.41, 0.36, 0.046, 0.14, 'c-terre')
        else:
            [tasses(x, 0, m, n) for x, m, n in ((-0.4, 'c-porcelaine', 2), (-0.27, 'c-porcelaine', 3), (-0.14, 'c-bleu', 2), (0.0, 'c-bleu', 1))]
            for i, x in enumerate((0.14, 0.265, 0.39)):                             # des paquets de café, un peu de travers, le haut roulé
                l, h, y = R.uniform(0.05, 0.056), R.uniform(0.19, 0.225), R.uniform(-0.012, 0.012); m = ('c-kraft', 'c-noir', 'c-kraft')[i]; A.bloc(x - l, x + l, y - 0.036, y + 0.036, 0, h * 0.86, m, 'fagd'); [A.face([(x - l, y + g * 0.036, h * 0.86), (x + l, y + g * 0.036, h * 0.86), (x + l * 0.97, y, h), (x - l * 0.97, y, h)], m, (0, g, 0.4)) for g in (1, -1)]; [A.pan(x - l * 0.66, x + l * 0.66, h * 0.26, h * 0.58, y + g * 0.0375, ('c-blanc', 'c-terre', 'c-sauge')[i], dos=g < 0) for g in (1, -1)]
            [boite(x, 0.36, r, h, m) for x, r, h, m in ((-0.39, 0.05, 0.17, 'c-noir'), (-0.275, 0.048, 0.145, 'c-terre'))]; tasses(-0.13, 0.36, 'c-sauge', 2); tasses(0.0, 0.36, 'c-sauge', 1); pot(A, 0.17, 0, 0.36, 0.06, 0.1, 'c-terre'); [feuille_(A, (0.17, 0, 0.45), (0.17 + math.cos(1.05 * k), math.sin(1.05 * k), 0.45 + R.uniform(0.5, 1.5)), R.uniform(0.1, 0.13), 0.055, 'c-feuille2' if k % 3 == 0 else 'c-feuille') for k in range(7)]; tasses(0.38, 0.36, 'c-porcelaine', 2)
    return f


# les lampes, posées à z = 1,95 : leur tige finit au plafond de 2,95
def fil(A, z, m='c-noir', r=0.004): A.tour(0, 0, z, [(r, 0), (r, HAUT - 1.95 - z)], m, 3); A.tour(0, 0, HAUT - 1.95 - 0.03, [(0.045, 0), (0.05, 0.03)], m, 6)
def globe(A): A.tour(0, 0, 0.13, [(0.13 * math.sin(x), -0.13 * math.cos(x)) for x in np.linspace(0, math.pi * 0.86, 7)], 'lumiere', 14, k=2.45); A.tour(0, 0, 0.23, [(0.062, 0), (0.05, 0.03), (0.012, 0.055)], 'laiton', 10); fil(A, 0.28, 'laiton', 0.007)
def cone(A): A.tour(0, 0, 0, [(0.19, 0), (0.19, 0.012), (0.06, 0.14), (0.045, 0.19), (0.012, 0.21)], 'vert', 12); A.tour(0, 0, 0, [(0, 0.09), (0.184, 0.002)], 'c-blanc', 12, k=1.9); A.tour(0, 0, 0.005, [(0.0, 0), (0.045, 0.03), (0.0, 0.08)], 'lumiere', 8, k=2.6); fil(A, 0.2)
def paille(A):
    """Un abat-jour de rotin tressé, la lampe derrière les brins."""
    A.tour(0, 0, 0, [(0.2, 0), (0.235, 0.05), (0.225, 0.13), (0.15, 0.22), (0.05, 0.26)], 'c-canne', 14, k=1.55); A.tour(0, 0, 0.004, [(0, 0.12), (0.196, 0)], 'lumiere', 12, k=2.0)
    for r, z in ((0.204, 0.0), (0.229, 0.13)): A.tour(0, 0, z, [(r, -0.005), (r + 0.003, 0.007)], 'c-chocolat', 14, k=1.0)
    for k in range(14):
        t = 2 * math.pi * k / 14; c, q = math.cos(t), math.sin(t); f = lambda r, z, e: (r * c - e * q, r * q + e * c, z)
        for (r0, z0), (r1, z1) in zip(((0.203, 0.0), (0.234, 0.05), (0.224, 0.13), (0.151, 0.22)), ((0.234, 0.05), (0.224, 0.13), (0.151, 0.22), (0.052, 0.26))): A.face([f(r0, z0, -0.006), f(r0, z0, 0.006), f(r1, z1, 0.004), f(r1, z1, -0.004)], 'c-chocolat', (c, q, 0.2), k=1.1)
    fil(A, 0.25)


PIECES = {
    'chaise-rotin': chaise_rotin, 'chaise-chene': chaise_chene, 'chaise-bois': RE.chaise, 'fauteuil': fauteuil, 'tabouret': tabouret, 'gueridon': gueridon, 'table-chene': table_chene,
    'creme': creme, 'express': express, 'flat-white': flat_white, 'the': the, 'gouter': gouter, 'journal': journal, 'bouquet': bouquet,
    'machine-cafe': RE.machine, 'percolateur': percolateur, 'moulin': moulin, 'piles-tasses': piles, 'tireuse': RE.tireuse, 'sirops': RE.bouteilles(3, 5),
    'vitrine-viennoiseries': vitrine(1), 'vitrine-gateaux': vitrine(2), 'gateau-carotte': gateau(CAROTTE, 'c-blanc', 1), 'gateau-chocolat': gateau(CHOCOLAT, 'c-chocolat', 2), 'cloche': cloche, 'bocaux': bocaux,
    'plante-haute': plante_haute, 'plante-tombante': plante_tombante, 'carte': carte, 'chevalet': chevalet, 'cadre': cadre, 'horloge': horloge, 'journaux': journaux, 'etagere-tasses': etagere(0), 'etagere-theieres': etagere(1),
    'globe': globe, 'cone': cone, 'abat-jour': paille}


def dresser(s, d, table, gauche=None, droite=None, milieu=(), jeu=0.0):
    """Une table et ce qui va avec, en poses de `poser` : `gauche`, `droite` : la chaise de chaque côté, face à la table (ou rien) ; `milieu` : [(pièce, ds, dd, angle)] ; `jeu` : de travers (degrés)."""
    G = [(table, s, d, SOL, jeu if table == 'table-chene' else 0)]; loin = lambda n: 0.6 if n == 'fauteuil' else 0.53
    for g, n in ((-1, gauche), (1, droite)): n and G.append((n, s + g * loin(n), d + 0.03 * g, SOL, -90 * g + jeu * 2 - 9 * g))
    return G + [(p, s + a, d + b, T, *(r or (0,))) for p, a, b, *r in milieu]


# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'chaise-rotin': (0, 1), 'chaise-chene': (0, 1), 'chaise-bois': (0, 1), 'fauteuil': (0, 1), 'tabouret': None}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
MURALES = ('carte', 'cadre', 'horloge', 'journaux', 'etagere-tasses', 'etagere-theieres')  # la sonde : le dos au mur
MODELE = [
    *dresser(1.0, -0.62, 'gueridon', 'chaise-rotin', 'chaise-rotin', (('creme', -0.05, 0.03), ('journal', 0.16, 0.05))), *dresser(2.75, -0.62, 'table-chene', 'chaise-chene', 'chaise-chene', (('flat-white', -0.12, 0.0), ('bouquet', 0.14, -0.14))),
    *dresser(4.55, -0.62, 'gueridon', 'fauteuil', 'chaise-bois', (('the', 0.0, 0.0),)), ('gueridon', 7.4, -0.6, SOL), ('express', 7.4, -0.55, T), ('gouter', 7.4, -0.8, T), ('plante-haute', 8.0, -1.15, SOL), ('chevalet', 5.95, -0.95, SOL),
    *[('tabouret', s, -1.2, SOL) for s in (0.9, 1.6)], ('percolateur', 0.6, -2.0, C), ('sirops', 1.2, -2.0, C), ('piles-tasses', 1.75, -1.9, C), ('vitrine-viennoiseries', 2.55, -1.85, C), ('tireuse', 3.3, -1.9, C), ('machine-cafe', 4.1, -1.95, C), ('moulin', 4.65, -1.95, C),
    ('vitrine-gateaux', 5.35, -1.85, C), ('cloche', 6.1, -1.85, C), ('gateau-carotte', 6.5, -1.85, C), ('gateau-chocolat', 6.9, -1.9, C), ('bocaux', 7.35, -1.9, C), ('plante-tombante', 7.75, -1.535, C),
    ('globe', 1.0, -0.8, 1.95), ('cone', 2.75, -0.8, 1.95), ('abat-jour', 4.55, -0.8, 1.95), ('globe', 7.4, -0.8, 1.95),
    ('horloge', 0.6, FOND, 2.3), ('carte', 1.7, FOND, 2.1), ('etagere-tasses', 3.2, FOND, 1.75), ('etagere-theieres', 4.9, FOND, 1.75), ('cadre', 6.1, FOND, 2.0), ('journaux', 7.0, FOND, 1.75)]


# ---------------------------------------------------------------- l'adresse
def salle(A, comptoir=None, facade='zinc', dessus='zinc', murs=(), ton='c-creme', lambris=('vert', 1.05), sol='carreau', banquettes=(), coussins=('c-velours', 'c-sauge'), prof=PROF, haut=HAUT, peints=(MUR, MURS, {'zinc': 'vert', 'coffee': 'chene', 'salon': 'c-blanc'})):
    """La salle à ses vraies cotes, au choix de l'adresse (`peints` : la largeur peinte, ses morceaux et leurs montants ; l'épicerie donne les siens) :
    `comptoir` (s0, s1), sa `facade` ('zinc' : panneaux verts à filet de laiton ; 'chene' : tasseaux ; 'metro' : carreaux blancs) et son `dessus` ('zinc' à boudin ou 'c-marbre') ;
    `murs` : ce qui est peint au fond, [(s0, s1, 'zinc' | 'coffee' | 'salon', départ en m)] ; le reste du mur est nu, de la couleur `ton`, à garnir de pièces de mur ;
    `lambris` (matière, hauteur) ou None ; `sol` : 'carreau' (damier) ou 'chene' (lames) ; `banquettes` [(s0, s1)] de chêne au fond, `coussins` leurs couleurs."""
    s0, s1 = 0.06, A.L - 0.06
    if haut > HAUT + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    with A.dedans():
        e = DALLE / 128 if sol == 'carreau' else 0.18; n = math.ceil((prof - 0.07) / e); R = random.Random(17); U = R.uniform(0, 3)
        for r in range(n):
            A.part = 'sol' if sol == 'carreau' else 'sol%d' % (r % 5); y1 = -0.07 - e * r; y0 = max(-prof, y1 - e); k = 0; s = s0; o = R.uniform(0.4, 2.4)
            while s < s1 - 1e-6:
                f = min(s1, s + (6 * e if sol == 'carreau' else o if k == 0 else 2.4)); x = (r % 2) * e if sol == 'carreau' else U * k + 0.37 * r; A.face([(s, y1, SOL), (f, y1, SOL), (f, y0, SOL), (s, y0, SOL)], sol, (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f; k += 1
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-blanc', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True); bas = SOL + (lambris[1] if lambris else 0)
        for x, g in ((s0, 1), (s1, -1)):
            A.joue(x, -prof, -0.07, bas, haut, ton, g, 0.75)
            if lambris: A.joue(x, -prof, -0.07, SOL, bas, lambris[0], g, 1.0); a, b = x, x + g * 0.03; A.face([(b, -prof, bas - 0.05), (b, -0.07, bas - 0.05), (b, -0.07, bas), (b, -prof, bas)], lambris[0], (g, 0, 0)); A.plat(min(a, b), max(a, b), -prof, -0.07, bas, lambris[0])
        x = s0; libres = []
        for a, b, *_ in sorted(murs): a > x + 1e-3 and libres.append((x, a)); x = b
        x < s1 - 1e-3 and libres.append((x, s1))
        for a, b in libres:
            A.pan(a, b, bas, haut, -prof, ton, 0.7)
            if lambris: A.pan(a, b, SOL, bas, -prof, lambris[0], 1.0); n = max(1, round((b - a) / 0.55)); w = (b - a) / n; A.bloc(a, b, -prof, -prof + 0.03, bas - 0.05, bas, lambris[0], 'fh', 1.2); [E.panneau(A, a + w * k + 0.03, a + w * (k + 1) - 0.03, SOL + 0.14, bas - 0.08, -prof + 0.012, lambris[0], 0.01, 0.05) for k in range(n)]
        for a, b, nom, *d in murs:
            m0, m1 = peints[1][nom]; l0 = m1 - m0; s = a; d = d[0] if d else 0.0; b = min(b, s1)
            while s < b - 1e-6: k, v = divmod(d + s - a, l0); k, v = (k + 1, 0.0) if l0 - v < 1e-9 else (k, v); l = min(l0 - v, b - s); q0, q1 = ((m0 + v) / peints[0], (m0 + v + l) / peints[0]) if k % 2 == 0 else ((m1 - v) / peints[0], (m1 - v - l) / peints[0]); A.face([(s, -prof, SOL), (s + l, -prof, SOL), (s + l, -prof, haut), (s, -prof, haut)], ('fond', (q0, 0, q1, (haut - SOL) / (HAUT - SOL))), (0, 1, 0)); s += l
            c = peints[2][nom]; [A.bloc(x - 0.035, x + 0.035, -prof, -prof + 0.05, SOL, haut, c, 'fgd', 1.2) for x in (a, b) if s0 + 0.1 < x < s1 - 0.1]
        for a, b in banquettes: banquette(A, a, b, coussins, prof)
        if comptoir: bar(A, *comptoir, facade, dessus)
def banquette(A, a, b, coussins, prof=PROF):
    """Un banc de chêne à dossier de lattes, son assise de toile et des coussins dépareillés."""
    d, z = -prof, SOL + ASSISE; A.part = 'banquette'; A.pan(a, b, SOL, z - 0.09, d + 0.5, 'chene', 1.2); [A.bloc(x, x + 0.035, d, d + 0.53, SOL, z + 0.14, 'chene', 'fgdh') for x in (a, b - 0.035)]; A.moulure(a + 0.035, b - 0.035, [(d + 0.5, z - 0.09), (d + 0.54, z - 0.075), (d + 0.54, z - 0.02), (d + 0.5, z), (d + 0.06, z - 0.008)], 'c-creme', fin=0.6)
    for k in range(4): A.part = 'latte%d' % k; A.bloc(a, b, d, d + 0.045, z + 0.05 + 0.115 * k, z + 0.14 + 0.115 * k, 'chene', 'fh', 1.4)
    R = random.Random(int(a * 100)); x = a + 0.3; k = 0
    while coussins and x < b - 0.25: l = R.uniform(0.36, 0.44); E.coussin(A, x, d + 0.17 + R.uniform(0, 0.02), z, l, coussins[k % len(coussins)]); x += l + R.uniform(0.08, 0.5); k += 1
def bar(A, a, b, facade, dessus):
    """Le comptoir : 60 cm de profondeur, sa façade et son dessus."""
    A.part = 'comptoir'; m = {'zinc': 'vert', 'chene': 'chene', 'metro': 'metro'}[facade]; h = C - 0.05
    if facade == 'metro':
        A.bloc(a, b, -2.2, -1.62, SOL, h, 'c-kraft', 'f'); e = 0.076; n = int((h - SOL - 0.1) / e); w = METRO / 128; A.bloc(a, b, -2.2, -1.595, SOL, SOL + 0.1, 'c-noir', 'fgd')
        for r in range(n):
            z0 = SOL + 0.1 + e * r; o = w / 2 * (r % 2)
            for s, f in ((s, min(b, s + 6 * w)) for s in np.arange(a, b - 1e-6, 6 * w)): A.face([(s, -1.6, z0), (f, -1.6, z0), (f, -1.6, z0 + e - 0.005), (s, -1.6, z0 + e - 0.005)], 'metro', (0, 1, 0), u=[o, o + f - s, o + f - s, o])
            for x, g in ((a, -1), (b, 1)): A.face([(x, -2.2, z0), (x, -1.6, z0), (x, -1.6, z0 + e - 0.005), (x, -2.2, z0 + e - 0.005)], 'metro', (g, 0, 0), u=[o, o + 0.6, o + 0.6, o])
        A.pan(a, b, SOL + 0.1 + e * n, h, -1.6, 'metro')
    elif facade == 'chene':
        A.bloc(a, b, -2.2, -1.62, SOL, h, 'c-chocolat', 'fgd'); n = max(4, round((b - a) / 0.115)); w = (b - a) / n; R = random.Random(2)
        for k in range(n): x = a + w * k + 0.006; u = R.uniform(0, 3); A.part = 'comptoir%d' % (k % 4); A.face([(x, -1.59, SOL + 0.06), (x + w - 0.026, -1.59, SOL + 0.06), (x + w - 0.026, -1.59, h), (x, -1.59, h)], 'chene', (0, 1, 0), u=[u, u, u + 0.95, u + 0.95]); [A.joue(y, -1.62, -1.59, SOL + 0.06, h, 'chene', g) for y, g in ((x, -1), (x + w - 0.026, 1))]
    else:
        A.bloc(a, b, -2.2, -1.62, SOL, h, m, 'gd', 0.7); n = max(1, round((b - a) / 0.62)); w = (b - a) / n; A.moulure(a, b, [(-1.6, SOL), (-1.585, SOL + 0.02), (-1.585, SOL + 0.12), (-1.63, SOL + 0.14)], m)
        A.pan(a, b, SOL + 0.14, h, -1.625, m, 0.8)
        for k in range(n):                                                          # des panneaux en relief, un filet de laiton dans chacun
            x, y = a + w * k + 0.05, a + w * (k + 1) - 0.05; z0, z1 = SOL + 0.22, h - 0.07; E.panneau(A, x, y, z0, z1, -1.59, m, 0.02, 0.045); x, y, z0, z1 = x + 0.085, y - 0.085, z0 + 0.085, z1 - 0.085; f = 0.012
            for q in ((x, y, z0, z0 + f), (x, y, z1 - f, z1), (x, x + f, z0, z1), (y - f, y, z0, z1)): A.pan(*q, -1.587, 'laiton')
    A.part = 'dessus'
    if dessus == 'zinc': A.moulure(a - 0.04, b + 0.04, [(-1.6, C - 0.075), (-1.55, C - 0.07), (-1.525, C - 0.05), (-1.525, C - 0.02), (-1.55, C)], 'zinc', fin=0.7); f = -1.55
    else: A.moulure(a - 0.04, b + 0.04, [(-1.6, C - 0.045), (-1.54, C - 0.045), (-1.535, C - 0.04), (-1.535, C - 0.005), (-1.54, C)], dessus, fin=0.7); f = -1.54
    A.plat(a - 0.04, b + 0.04, -2.2, f, C, dessus, True, 0.5); [A.joue(x, -2.2, f - 0.005, C - 0.05, C, dessus, g) for x, g in ((a - 0.04, -1), (b + 0.04, 1))]
    if facade == 'zinc': tube(A, [(a + 0.02, -1.46, 0.27), (b - 0.02, -1.46, 0.27)], 0.017, 'laiton', 5); [tube(A, [(x, -1.6, 0.24), (x, -1.46, 0.27)], 0.01, 'laiton', 4) for x in (a + 0.15, (a + b) / 2, b - 0.15)]
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(comptoir=(0.3, 8.1), murs=((0.06, 2.4, 'zinc'), (2.4, 4.2, 'coffee')))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, [*LAMPES, (2.55, -1.45, 1.8, 0.5), (5.35, -1.45, 1.8, 0.5)], AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.55), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.5, 'chene', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.62, 2.69, 'chene', 'fab')
        for a, b in ((0.0, 0.2), (2.05, 2.12), (3.85, 3.92), (5.5, 5.64), (6.86, 7.0), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.69, 'chene', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh'); A.face([(0, 0.15, 3.4), (L, 0.15, 3.4), (L, 1.2, 3.18), (0, 1.2, 3.18)], 'chene', (0, 0, 1)); A.pan(0, L, 2.76, 3.18, 1.2, 'chene')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le café au zinc : damier, lambris vert, miroir et sirops, percolateur, guéridons et rotin
    'etroite': dict(largeur=4.7, porte=(3.4, 4.5), salle=dict(comptoir=(0.35, 3.3), murs=((0.06, 2.9, 'zinc'),)), pieces=[
        *dresser(0.95, -0.62, 'gueridon', 'chaise-rotin', 'chaise-rotin', (('creme', -0.08, 0.02), ('journal', 0.17, 0.0)), 4), *dresser(2.6, -0.66, 'gueridon', 'chaise-rotin', None, (('express', 0.0, 0.0),), -5),
        ('tabouret', 1.75, -1.2, SOL), ('percolateur', 0.8, -1.93, C), ('tireuse', 2.05, -1.85, C), ('piles-tasses', 1.45, -1.78, C), ('cloche', 2.85, -1.85, C), ('globe', 0.95, -0.8, 1.95), ('globe', 2.6, -0.8, 1.95), ('horloge', 3.45, PLAT, 2.2)]),
    # le coffee shop et salon de thé : parquet, chêne clair, zelliges, vitrine à gâteaux, plantes
    'large': dict(largeur=10.6, porte=(0.45, 1.6), salle=dict(comptoir=(5.1, 9.3), facade='chene', dessus='c-marbre', murs=((1.95, 4.63, 'salon'), (4.63, 7.39, 'coffee')), lambris=None, sol='chene', banquettes=((2.0, 4.58),)),
        lampes=[*LAMPES, (9.3, -0.8, 1.88, 0.9), (9.1, -1.35, 2.3, 0.85), (9.8, -2.45, 2.6, 0.75)], pieces=[
        *dresser(2.75, -0.62, 'table-chene', 'chaise-chene', 'chaise-chene', (('flat-white', -0.12, 0.0), ('bouquet', 0.14, -0.14)), 3), *dresser(5.0, -0.66, 'table-chene', None, 'fauteuil', (('the', 0.0, 0.0),), -6), ('gouter', 7.0, -0.7, T), ('gueridon', 7.0, -0.7, SOL),
        ('machine-cafe', 6.0, -1.95, C), ('moulin', 6.55, -1.95, C), ('vitrine-gateaux', 7.55, -1.85, C), ('gateau-carotte', 8.45, -1.85, C), ('plante-haute', 9.95, -0.9, SOL),
        ('cone', 2.75, -0.8, 1.95), ('cone', 4.75, -0.8, 1.95), ('cone', 6.3, -0.8, 1.95), ('carte', 9.0, PLAT, 2.0), ('cadre', 0.8, PLAT, 1.9)]),
}
