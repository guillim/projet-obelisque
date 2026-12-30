"""T1062 (docs/lieux/devantures-hd.md, « La lingerie ») : le dedans d'une boutique de linge de nuit et de jour, d'un caleçonnier et d'un marchand de bas et chaussettes, sans nom ni marque.

Même contrat que `metier_boulangerie.py`. Le linge est plié en tiroir, roulé en casier, mis en boîte sous papier de soie, pendu à un cintre ou sur un buste de couturière en toile : jamais de personne, d'image de personne ni d'anatomie.
Trois styles sortent du même atlas : 'lingerie' (rose poudré, niches cintrées, cabine de velours), 'calecon' (bleu nuit, casiers de bois), 'bas' (crème et vert, mur de boîtes en dégradé)."""
import math, random

import numpy as np

import metier_cafe as CA
import metier_couture as CO
from devanture_pres import Atelier, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, teinte
from metier_couture import drape, poly
from metier_maroquinerie import coquille, decale
from metier_restaurant import tube
from metier_vetements import membre

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'lingerie', 9.6, 3.0, 2.95, 0.62, (1.05, 1.0, 0.92)     # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.0) for s in (1.1, 3.4, 5.8, 8.4)] + [(s, -1.7, 2.6, 1.05) for s in (1.4, 3.8, 6.2, 8.2)] + [(s, -2.5, 2.6, 0.9) for s in (0.9, 3.2, 5.6, 8.6)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'lingerie': dict(mur=(0.0, 2.8), ton='c-poudre', bas='c-prune', sol='moquette', bois='or'), 'calecon': dict(mur=(2.8, 5.6), ton='c-nuit', bas='c-nuit', sol='hetre', bois='hetre'), 'bas': dict(mur=(5.6, 8.28), ton='c-creme', bas='c-sapin', sol='hetre', bois='hetre')}
CAISSE, HAUTEUR = 0.94, HAUT - SOL
C, FOND, TABLE = SOL + CAISSE, -PROF + 0.02, SOL + 0.78                             # le dessus du comptoir ; `d` d'une pièce de mur ; le dessus de la table ronde

MATIERES = {
    'hetre': ((204, 168, 124), 'bois', 0.16, 0.6, 0.0, 6), 'moquette': ((206, 178, 172), 'toile', 0.12, 0.95, 0.0, 5), 'terrazzo': ((230, 220, 212), 'pierre', 0.2, 0.4, 0.0, 9), 'lin': ((226, 210, 190), 'toile', 0.16, 0.9, 0.0, 10),
    'rayure': ((244, 244, 240), 'toile', 0.08, 0.85, 0.0, 7), 'velours': ((104, 44, 66), 'toile', 0.1, 0.85, 0.0, 8), 'cotes': ((236, 232, 224), 'toile', 0.1, 0.95, 0.0, 12), 'or': ((206, 166, 98), 'brosse', 0.1, 0.35, 0.55, 3)}
COULEURS = {
    'lumiere': (255, 246, 232), 'c-noir': (34, 32, 36), 'c-blanc': (248, 246, 240), 'c-poudre': (232, 206, 198), 'c-prune': (112, 58, 78), 'c-nuit': (38, 50, 76), 'c-creme': (240, 232, 214), 'c-sapin': (44, 82, 70),
    'c-ivoire': (246, 238, 222, 0.35), 'c-rose': (232, 168, 172, 0.36), 'c-peche': (240, 196, 160, 0.36), 'c-lilas': (178, 160, 204, 0.38), 'c-celadon': (164, 198, 178, 0.38), 'c-encre': (48, 60, 104, 0.36), 'c-grenat': (138, 30, 52, 0.36), 'c-perle': (212, 210, 208, 0.36),
    'c-ciel': (150, 188, 214, 0.8), 'c-moutarde': (214, 160, 58, 0.8), 'c-brique': (190, 84, 60, 0.8), 'c-menthe': (118, 176, 150, 0.8), 'c-gris': (128, 132, 138, 0.9), 'c-marine': (40, 54, 92, 0.8), 'c-tomate': (206, 62, 54, 0.8), 'c-carton': (222, 204, 176),
    'c-soie': (252, 248, 242, 0.6), 'c-noyer': (110, 72, 48), 'c-ombre': (74, 60, 60), 'c-lavande': (134, 112, 176), 'c-tige': (128, 140, 98), 'c-osier': (188, 148, 96), 'c-glace': (204, 214, 216, 0.15), 'c-opale': (252, 244, 230, 0.3)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 608, 576), (608, 256, 704, 576)))
VIFS = ((150, 188, 214), (214, 160, 58), (190, 84, 60), (118, 176, 150), (128, 132, 138), (40, 54, 92), (206, 62, 54), (244, 244, 238), (232, 168, 172))
TENDRES = ((246, 238, 222), (232, 168, 172), (240, 196, 160), (178, 160, 204), (164, 198, 178), (212, 210, 208), (138, 30, 52), (48, 60, 104))


# ---------------------------------------------------------------- le mur du fond
def _nuit(p, m, y0, y1, w, c, forme=0):
    """Une pièce de soie peinte sur son cintre, à plat : 0 chemise de nuit à bretelles, 1 peignoir croisé à ceinture, 2 veste de pyjama."""
    z, X, Y = p._zone(m - w / 2 - 0.02, m + w / 2 + 0.02, y0, y1 + 0.12); v = (y1 - Y) / (y1 - y0); u = (X - m) / (w / 2); clair = tuple(min(255, q + 26) for q in c)
    if forme == 0: l = np.interp(v, (0, 0.14, 0.3, 1), (0.44, 0.5, 0.52, 0.92)); d = (np.abs(u) < l) & (v > 0.12 + 0.05 * np.abs(np.abs(u) - 0.22)) & (v < 1 - 0.02 * np.cos(u * 9)); p._poser(z, (np.abs(np.abs(u) - 0.3) < 0.035) & (v > -0.02) & (v < 0.16), np.full(X.shape, 0.06), clair)
    else: l = np.interp(v, (0, 0.1, 0.42, 0.421, 1), (0.36, 0.95, 1.0, 0.56, 0.68)) if forme == 1 else np.interp(v, (0, 0.14, 0.72, 0.721, 1), (0.4, 0.98, 1.0, 0.62, 0.64)); d = (np.abs(u) < l) & (v > 0) & (v < 1)
    pl = np.sin(u * 11 + m * 5) * np.clip(v, 0.15, 1); p._poser(z, d, 0.07 + 0.03 * np.sqrt(np.clip(1 - u * u, 0, 1)) + 0.01 * pl, c); p.c[z] *= np.where(d, 1 + 0.17 * pl, 1.0)[..., None]
    if forme == 0: p._poser(z, d & ((v < 0.2) | (v > 0.95)), np.full(X.shape, 0.115), clair)
    else: p._poser(z, d & (np.abs(np.abs(u) - np.clip(0.3 * (1 - v * 2.4), 0.03, 1)) < 0.05) & (v < 0.98), np.full(X.shape, 0.115), clair)
    if forme == 1: p._poser(z, d & (np.abs(v - 0.44) < 0.025), np.full(X.shape, 0.12), clair)
    p.boite(m - w * 0.3, m + w * 0.3, y1 - 0.002, y1 + 0.012, 0.06, (206, 166, 98)); p.boite(m - 0.004, m + 0.004, y1 + 0.012, y1 + 0.08, 0.06, (206, 166, 98))
def _plis(p, R, x0, x1, y, h, c, n, raye=None):
    """Une pile de linge plié vue par la tranche ; `raye` : la couleur d'un liseré."""
    for k in range(n): e = h / n; a, b = x0 + R.uniform(0, 0.012), x1 - R.uniform(0, 0.012); q = teinte(R, c[k % len(c)], 0.05); p.boite(a, b, y + e * k + 0.003, y + e * (k + 1), 0.09 + 0.006 * (k % 2), q); p.boite(a, b, y + e * (k + 0.44), y + e * (k + 0.5), 0.1, tuple(v * 0.72 for v in q)); raye and k % 2 == 0 and p.boite(a, b, y + e * (k + 0.66), y + e * (k + 0.8), 0.102, raye)


def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (232, 206, 198)); R = random.Random(31); p.c *= (1 + 0.025 * bruit(p.h, p.w, (24, 34), 5))[..., None]; or_ = (206, 166, 98); prune = (112, 58, 78)
    # 1. la lingerie : deux niches cintrées et leurs chemises de nuit, la cabine de velours, la commode aux tiroirs entrouverts
    p.boite(0, 2.8, 0, 0.1, 0.05, prune); p.boite(0, 2.8, 2.66, 2.72, 0.07, (244, 226, 218))
    for m in (0.55, 2.25):
        z, X, Y = p._zone(m - 0.52, m + 0.52, 0.84, 2.6); q = np.hypot((X - m) / 0.46, np.maximum(Y - 2.02, 0) / 0.46); p._poser(z, (q < 1.09) & (q >= 1) & (Y > 0.9), np.full(X.shape, 0.06), or_); d = (q < 1) & (Y > 0.9); p.c[z] = np.where(d[..., None], lin((250, 226, 212)) * (0.72 + 0.6 * np.exp(-(((X - m) / 0.4) ** 2 + ((Y - 2.0) / 0.6) ** 2)))[..., None], p.c[z])
        p.boite(m - 0.44, m + 0.44, 2.04, 2.054, 0.08, or_)
        for k in range(4): x = m - 0.32 + 0.215 * k; _nuit(p, x, 1.0 + 0.09 * ((k + (m > 1)) % 3), 1.95, 0.24, TENDRES[(k * 3 + (m > 1) * 2) % 8], (0, 1, 0, 0)[(k + (m > 1)) % 4])
        p.boite(m - 0.5, m + 0.5, 0.12, 0.82, 0.16, (244, 228, 220)); p.boite(m - 0.52, m + 0.52, 0.8, 0.84, 0.2, or_)                        # la commode
        for j in range(3):
            for i in range(2):
                a, b, y = m - 0.47 + 0.48 * i, m - 0.01 + 0.48 * i, 0.15 + 0.215 * j; ouvert = (i + j + (m > 1)) % 3 == 0; p.boite(a, b, y, y + (0.13 if ouvert else 0.195), 0.24 if ouvert else 0.19, (236, 214, 206)); [p.boule(a + 0.12 + 0.22 * k, y + (0.07 if ouvert else 0.1), 0.014, 0.014, 0.26, or_) for k in (0, 1)]
                if ouvert: [p.boule(a + 0.045 + 0.074 * k, y + 0.145, 0.036, 0.028, 0.2, teinte(R, TENDRES[(j * 3 + k) % 8], 0.05)) for k in range(6)]
    z, X, Y = p._zone(1.08, 1.72, 0.1, 2.5); u = (X - 1.08) / 0.64; t = 1 - 0.34 * np.exp(-((Y - 1.05) / 0.4) ** 2); d = u < t; f = np.sin(u / t * 40); p.c[z] = lin((190, 150, 146)) * 0.7; p._poser(z, d, 0.12 + 0.03 * f, (104, 44, 66)); p.c[z] *= np.where(d, 1 + 0.2 * f, 1.0)[..., None]; p.boite(1.04, 1.76, 2.46, 2.52, 0.2, or_); p.boite(1.06, 1.5, 1.03, 1.065, 0.2, or_)
    # 2. le caleçonnier : casiers de hêtre, piles rayées et à carreaux, rouleaux, la corde à linge peinte en haut
    p.boite(2.8, 5.6, 0, 2.85, 0.0, (38, 50, 76)); p.boite(2.8, 5.6, 0, 0.1, 0.06, (204, 168, 124)); hetre = (204, 168, 124)
    for i in range(5):
        a = 2.84 + 0.545 * i; p.boite(a, a + 0.52, 0.72, 2.12, 0.0, (74, 60, 54))
        for j in range(4):
            y = 0.76 + 0.34 * j; k = (i * 3 + j * 2) % 5; c = [VIFS[(i * 2 + j + q) % 9] for q in range(2)]
            if k == 0:                                                              # des paires roulées, vues du bout
                for q in range(4):
                    for r in range(2 + (q % 2)): p.boule(a + 0.075 + 0.122 * q, y + 0.06 + 0.1 * r, 0.054, 0.05, 0.1, VIFS[(q + r * 2 + i) % 9]); p.boule(a + 0.075 + 0.122 * q, y + 0.06 + 0.1 * r, 0.02, 0.018, 0.12, tuple(v * 0.6 for v in VIFS[(q + r * 2 + i) % 9]))
            elif k == 1: [p.boite(a + 0.03 + 0.24 * q, a + 0.25 + 0.24 * q, y + 0.06 * r, y + 0.055 + 0.06 * r, 0.1, (222, 204, 176) if (q + r) % 2 else (40, 54, 92)) for q in (0, 1) for r in range(4 - q)]
            else: [_plis(p, R, a + 0.03 + 0.24 * q, a + 0.25 + 0.24 * q, y, R.choice((0.2, 0.24, 0.27)), (c[q], (244, 244, 238)), 5, (244, 244, 238) if q else (40, 54, 92)) for q in (0, 1)]
            p.boite(a, a + 0.52, y - 0.03, y, 0.17, hetre)
        p.boite(a - 0.024, a + 0.004, 0.7, 2.16, 0.18, hetre); p.boite(a, a + 0.25, 0.14, 0.66, 0.12, hetre); p.boite(a + 0.262, a + 0.52, 0.14, 0.66, 0.12, hetre); [p.boite(x, x + 0.05, y, y + 0.016, 0.16, or_) for x in (a + 0.1, a + 0.36) for y in (0.32, 0.56)]; [p.boite(a, a + 0.52, 0.395, 0.405, 0.125, (120, 92, 64))]
    p.boite(2.8, 5.6, 2.12, 2.16, 0.19, hetre); p.boite(2.8, 5.6, 0.68, 0.72, 0.2, hetre); z, X, Y = p._zone(2.8, 5.6, 2.16, 2.8); f = 2.72 - 0.05 * np.sin((X - 2.8) / 2.8 * 3 * math.pi) ** 2; p._poser(z, np.abs(Y - f) < 0.009, np.full(X.shape, 0.05), (236, 226, 204))
    for k in range(8):                                                              # les caleçons sur la corde
        m = 2.99 + 0.348 * k; y = 2.72 - 0.05 * math.sin((m - 2.8) / 2.8 * 3 * math.pi) ** 2; z, X, Y = p._zone(m - 0.15, m + 0.15, y - 0.4, y); v = (y - Y) / 0.32; u = (X - m) / 0.13; d = (np.abs(u) < 0.78 + 0.25 * v) & (v > 0) & (v < 1 + 0.03 * np.sin(u * 8)) & ~((v > 0.52) & (np.abs(u) < 0.1 * (v - 0.4) * 2)); c = VIFS[(k * 4 + 1) % 9]; p._poser(z, d, np.full(X.shape, 0.07), c)
        g = (np.sin(X * 210) > 0.35) if k % 3 == 0 else (np.sin(X * 160) * np.sin(Y * 160) > 0.35) if k % 3 == 1 else np.zeros(X.shape, bool); p._poser(z, d & g, np.full(X.shape, 0.071), tuple(min(255, q * 0.45 + 140) for q in c)); p._poser(z, d & (v < 0.13), np.full(X.shape, 0.08), tuple(q * 0.7 for q in c)); [p.boite(m + e - 0.008, m + e + 0.008, y - 0.03, y + 0.025, 0.12, hetre) for e in (-0.08, 0.08)]
    # 3. les bas : le mur de boîtes plates en dégradé, l'échelle, les paires pendues à leur tringle
    p.boite(5.6, 8.28, 0, 2.85, 0.0, (240, 232, 214)); p.boite(5.6, 8.28, 0, 0.1, 0.06, (44, 82, 70)); p.boite(5.64, 7.12, 0.1, 2.56, 0.0, (52, 60, 54)); rampe = ((246, 238, 222), (240, 196, 160), (232, 168, 172), (190, 84, 60), (138, 30, 52), (178, 160, 204), (150, 188, 214), (118, 176, 150), (44, 82, 70), (40, 54, 92))
    for i in range(4):
        x = 5.67 + 0.365 * i
        for j in range(30):
            y = 0.13 + 0.08 * j + 0.006 * (j // 6)
            if R.random() < 0.045: continue
            c = teinte(R, rampe[min(9, int(j / 3 + (i % 2) * 0.5))], 0.06); e = R.uniform(0, 0.012); p.boite(x + e, x + 0.335 + e / 2, y, y + 0.07, 0.1 + 0.02 * R.random(), c); p.boite(x + 0.12 + e, x + 0.215 + e, y + 0.02, y + 0.05, 0.125, (250, 246, 236)); p.boite(x + 0.14 + e, x + 0.195 + e, y + 0.033, y + 0.038, 0.13, (110, 100, 96))
        p.boite(x - 0.025, x - 0.002, 0.1, 2.58, 0.17, hetre)
    p.boite(7.12, 7.145, 0.1, 2.58, 0.17, hetre); p.boite(5.64, 7.145, 2.55, 2.6, 0.18, hetre)
    for x in (6.52, 6.86): p.boite(x, x + 0.03, 0.1, 2.5, 0.27, (150, 108, 70))      # l'échelle
    [p.boite(6.54, 6.87, 0.36 + 0.3 * k, 0.385 + 0.3 * k, 0.26, (164, 120, 80)) for k in range(7)]
    p.boite(7.2, 8.24, 1.0, 2.5, 0.02, (222, 226, 208)); p.boite(7.2, 8.24, 0.12, 0.86, 0.14, (44, 82, 70)); p.boite(7.18, 8.26, 0.84, 0.88, 0.2, hetre); [p.boite(7.23 + 0.255 * i, 7.465 + 0.255 * i, 0.15 + 0.235 * j, 0.365 + 0.235 * j, 0.17, (56, 98, 84)) or p.boule(7.348 + 0.255 * i, 0.26 + 0.235 * j, 0.014, 0.014, 0.2, or_) for i in range(4) for j in range(3)]
    for j, y in enumerate((2.42, 1.72)):
        p.boite(7.22, 8.22, y, y + 0.014, 0.1, or_)
        for k in range(8):                                                          # une chaussette de profil, bande et talon contrastés
            x = 7.27 + 0.122 * k; c = VIFS[(k * 2 + j * 5) % 9]; b = VIFS[(k * 2 + j * 5 + 3) % 9]; z, X, Y = p._zone(x - 0.02, x + 0.12, y - 0.52, y); v = y - Y; l = 0.36 + 0.06 * (k % 3); d = (np.abs(X - x - 0.018) < 0.03) & (v < l) | (np.hypot((X - x - 0.04) / 0.058, (v - l) / 0.034) < 1); p._poser(z, d, np.full(X.shape, 0.09), c); p._poser(z, d & ((v < 0.05) | (X > x + 0.066)), np.full(X.shape, 0.1), b); k % 2 == 0 and p._poser(z, d & (np.sin(v * 130) > 0.2) & (v > 0.06) & (v < l - 0.04), np.full(X.shape, 0.095), b); p.boite(x + 0.008, x + 0.03, y - 0.012, y + 0.02, 0.14, hetre)
    [_plis(p, R, 7.24 + 0.2 * k, 7.41 + 0.2 * k, 0.88, 0.1 + 0.03 * (k % 2), (VIFS[(k * 3) % 9], VIFS[(k * 3 + 4) % 9]), 3) for k in range(5)]
    def lampe(X, Y): return 0.82 + 0.36 * np.exp(-((Y - 1.8) / 0.9) ** 2) * (0.86 + 0.14 * np.cos((X - 0.7) * 2 * math.pi / 1.4)) + np.where((X > 2.8) & (X < 5.6), 0.1, 0.0)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : trois planches d'articles à plat, une glace
def _planche(d, w, h, quoi):
    """Une affiche d'article dessiné à plat, sans personne ni texte."""
    fond = dict(caleçon=(228, 220, 200), chaussette=(40, 82, 72), dentelle=(112, 50, 72))[quoi]; d.rectangle([0, 0, w, h], fill=fond); X, Y = lambda x: w * x, lambda y: h * y
    if quoi == 'caleçon':
        P = [(0.2, 0.26), (0.8, 0.26), (0.9, 0.7), (0.55, 0.72), (0.5, 0.52), (0.45, 0.72), (0.1, 0.7)]; Q = [(X(a), Y(b)) for a, b in P]; d.polygon(Q, fill=(40, 54, 92)); [d.ellipse([X(a) - w * 0.018, Y(b) - w * 0.018, X(a) + w * 0.018, Y(b) + w * 0.018], fill=(244, 236, 214)) for i in range(7) for j in range(5) for a, b in ((0.2 + 0.1 * i + 0.05 * (j % 2), 0.38 + 0.075 * j),) if abs(a - 0.5) < 0.27 + 0.1 * (b - 0.26) and not (b > 0.5 and abs(a - 0.5) < 0.07)]
        d.rectangle([X(0.19), Y(0.24), X(0.81), Y(0.31)], fill=(206, 62, 54)); d.line([(X(0.5), Y(0.31)), (X(0.5), Y(0.52))], fill=(24, 34, 62), width=2); d.line([(X(0.05), Y(0.16)), (X(0.95), Y(0.14))], fill=(120, 90, 60), width=2); [d.rectangle([X(a) - w * 0.018, Y(0.13), X(a) + w * 0.018, Y(0.27)], fill=(196, 156, 106)) for a in (0.28, 0.72)]
    elif quoi == 'chaussette':
        for dx, c, b in ((0.1, (240, 196, 160), (190, 84, 60)), (0.42, (244, 238, 222), (214, 160, 58))):
            d.rounded_rectangle([X(dx), Y(0.16), X(dx + 0.2), Y(0.72)], w * 0.05, fill=c); d.rounded_rectangle([X(dx), Y(0.62), X(dx + 0.44), Y(0.78)], w * 0.09, fill=c); d.rectangle([X(dx), Y(0.16), X(dx + 0.2), Y(0.23)], fill=b); [d.rectangle([X(dx), Y(0.3 + 0.09 * k), X(dx + 0.2), Y(0.335 + 0.09 * k)], fill=b) for k in range(3)]; d.pieslice([X(dx + 0.26), Y(0.62), X(dx + 0.44), Y(0.78)], -90, 90, fill=b); d.pieslice([X(dx - 0.05), Y(0.62), X(dx + 0.13), Y(0.78)], 90, 270, fill=b)
    else:
        for r, n in ((0.42, 16), (0.3, 12), (0.18, 8)):
            for k in range(n): t = 2 * math.pi * k / n; x, y = 0.5 + r * math.cos(t), 0.5 + r * 0.76 * math.sin(t); q = r * 0.22 + 0.02; d.ellipse([X(x - q), Y(y) - w * q, X(x + q), Y(y) + w * q], outline=(244, 222, 214), width=2)
            d.ellipse([X(0.5 - r), Y(0.5 - r * 0.76), X(0.5 + r), Y(0.5 + r * 0.76)], outline=(244, 222, 214), width=2)
        for k in range(8): t = math.pi * k / 4; d.line([(X(0.5), Y(0.5)), (X(0.5 + 0.42 * math.cos(t)), Y(0.5 + 0.32 * math.sin(t)))], fill=(230, 196, 190), width=1)
AFFICHES = {n: (lambda d, w, h, q=q: _planche(d, w, h, q)) for n, q in (('calecon', 'caleçon'), ('chaussette', 'chaussette'), ('dentelle', 'dentelle'))}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(4)
    CA._colonnes(Q, 'hetre', [z for k in range(7) for c in [teinte(R, (246, 240, 232), 0.07)] for z in ((72 * k, 72 * (k + 1), c), (72 * k, 72 * k + 2, (194, 170, 144)))]); CA._colonnes(Q, 'rayure', [(12 * k, 12 * k + 5, (92, 124, 168)) for k in range(42)]); CA._colonnes(Q, 'cotes', [(6 * k, 6 * k + 2, (206, 204, 200)) for k in range(84)]); _mur(Q)
    for n, f in AFFICHES.items(): Q.tuile(n, feuille(94, 124, (240, 232, 214), f) * 1.1, 0.7)
    Q.tuile('glace', feuille(94, 62, (210, 218, 220), CO._glace) * 1.1, 0.12)


# ---------------------------------------------------------------- le linge de nuit, sur buste de toile ou sur cintre
def _bouton(A): A.tour(0, -0.005, 1.44, [(0.056, 0), (0.05, 0.014), (0.014, 0.022), (0.02, 0.05), (0, 0.062)], 'c-noyer', 8)
def _devant(S, x, z, e=0.012):
    """Le point d'un vêtement tendu sur les anneaux `S`, à (x, z) et `e` devant l'étoffe."""
    for a, b in zip(S, S[1:]):
        if a[0] >= z >= b[0]: q = (a[0] - z) / (a[0] - b[0]); rx, ry = (a[k] * (1 - q) + b[k] * q for k in (1, 2)); return (x, ry * math.sqrt(max(0.0, 1 - (x / rx) ** 2)) + e, z)
    raise ValueError(z)
def chemise_nuit(m, bord, bas=0.42):
    """La chemise de nuit de soie : bretelles, haut froncé bordé, longue jupe droite à plis souples. Sur le buste de toile."""
    def f(A):
        CO.pied(A, 0.5); _bouton(A); drape(A, [CO.CORPS[0], CO.CORPS[1], (1.375, 0.166, 0.084), (1.26, 0.168, 0.1)], 'lin', 8, 0, 0.5, 0); B = [s[:3] for s in CO.CORPS]; [tube(A, [_devant(B, g * x, z, 0.006) for x, z in ((0.085, 1.42), (0.092, 1.4), (0.098, 1.37), (0.098, 1.3))], 0.007, bord, 4) for g in (-1, 1)]
        drape(A, [(1.315, 0.174, 0.108, 0), (1.275, 0.177, 0.114, 0.01)], bord, 12, 6, 0.5, 0.2); drape(A, [(1.28, 0.176, 0.112, 0.01), (1.12, 0.148, 0.112, 0.03), (0.92, 0.176, 0.134, 0.05), (0.66, 0.2, 0.156, 0.08), (bas, 0.225, 0.176, 0.11)], m, 18, 5, 0.4, 0.24, 3); drape(A, [(bas + 0.012, 0.226, 0.177, 0.11), (bas - 0.035, 0.23, 0.18, 0.115)], bord, 18, 5, 0.4, 0.24, 3)
    return f
def peignoir(m, bord):
    """Le peignoir de soie croisé : col châle contrasté, larges manches, ceinture nouée, long pan."""
    def f(A):
        CO.pied(A, 0.4); _bouton(A); drape(A, [(1.43, 0.085, 0.062, 0), (1.375, 0.18, 0.094, 0), (1.24, 0.182, 0.12, 0.01), (1.07, 0.142, 0.112, 0.02)], m, 12, 5, 0.5, 0.2); drape(A, [(1.085, 0.146, 0.116, 0), (1.035, 0.148, 0.118, 0)], bord, 10, 0, 0.5, 0); drape(A, [(1.05, 0.142, 0.112, 0.02), (0.88, 0.19, 0.144, 0.05), (0.6, 0.21, 0.165, 0.08), (0.24, 0.245, 0.19, 0.11)], m, 18, 5, 0.4, 0.24, 5)
        for g in (-1, 1): membre(A, [(g * 0.165, -0.005, 1.375), (g * 0.225, -0.01, 1.22), (g * 0.262, 0.01, 1.04), (g * 0.27, 0.04, 0.9)], (0.052, 0.066, 0.078, 0.088), m, 7); membre(A, [(g * 0.269, 0.038, 0.915), (g * 0.271, 0.045, 0.87)], 0.092, bord, 7)
        H = [(1.43, 0.085, 0.062), (1.375, 0.18, 0.094), (1.24, 0.182, 0.12), (1.07, 0.142, 0.112), (1.0, 0.142, 0.112)]     # le col châle suit l'étoffe : deux bandes croisées, celle de droite dessus
        for a, e, y in ((-1, 0.02, 0.012), (1, -0.02, 0.017)):
            G = [(a * 0.03 * (1 - q) + e * q, a * (0.075 + 0.028 * math.sin(math.pi * q)) * (1 - q) + (e + a * 0.05) * q, 1.42 - 0.34 * q) for q in (0, 0.14, 0.4, 0.7, 1)]
            for (x0, w0, z0), (x1, w1, z1) in zip(G, G[1:]): A.face([_devant(H, x0, z0, y), _devant(H, w0, z0, y), _devant(H, w1, z1, y), _devant(H, x1, z1, y)], bord, (0, 1, 0.3))
        A.face([(-0.02, 0.122, 1.04), (0.012, 0.122, 1.04), (0.02, 0.196, 0.27), (-0.012, 0.196, 0.27)], bord, (0, 1, 0)); [A.fuseau((0.03, 0.125, 1.06), (0.03 + g * 0.06, 0.14, 1.03 + 0.03 * (g > 0)), 0.02, bord, 5, 2, 0.5, 0.7) for g in (-1, 1)]; [A.fuseau((0.03, 0.128, 1.05), (0.03 + x, 0.19, z), 0.014, bord, 4, 1, 0.4, 0.9) for x, z in ((0.03, 0.74), (0.075, 0.8))]
    return f
def pyjama(m, bord):
    """Le pyjama : veste à passepoil et poche sur le buste, le pantalon plié sur la barre du pied."""
    def f(A):
        CO.pied(A, 0.7); _bouton(A); drape(A, [(1.43, 0.088, 0.066, 0), (1.375, 0.186, 0.1, 0), (1.22, 0.19, 0.128, 0.01), (1.0, 0.184, 0.136, 0.03), (0.74, 0.204, 0.152, 0.05)], m, 14, 4, 0.45, 0.2, 4); drape(A, [(0.752, 0.206, 0.154, 0.05), (0.735, 0.207, 0.155, 0.05)], bord, 14, 4, 0.45, 0, 4)
        for g in (-1, 1): membre(A, [(g * 0.17, -0.005, 1.375), (g * 0.228, -0.01, 1.22), (g * 0.258, 0.01, 1.03), (g * 0.255, 0.05, 0.86)], (0.054, 0.062, 0.062, 0.06), m, 6); membre(A, [(g * 0.255, 0.047, 0.872), (g * 0.255, 0.054, 0.845)], 0.064, bord, 6); A.face([(g * 0.008, 0.13, 1.24), (g * 0.03, 0.068, 1.43), (g * 0.095, 0.064, 1.41), (g * 0.1, 0.116, 1.3)], m, (g * 0.2, 1, 0.3), k=1.12); A.fuseau((g * 0.1, 0.119, 1.3), (g * 0.008, 0.135, 1.24), 0.005, bord, 3, 1, 1, 1)
        A.face([(-0.006, 0.138, 1.24), (0.006, 0.138, 1.24), (0.006, 0.158, 0.75), (-0.006, 0.158, 0.75)], bord, (0, 1, 0)); [A.fuseau((0.02, y, z), (0.02, y + 0.008, z), 0.01, 'c-blanc', 5, 1, 1, 0.9) for y, z in ((0.137, 1.17), (0.14, 1.04), (0.146, 0.91))]; A.pan(0.06, 0.145, 1.12, 1.215, 0.127, m, k=1.1); A.pan(0.058, 0.147, 1.205, 1.217, 0.129, bord)
        A.bloc(-0.17, 0.17, -0.012, 0.012, 0.62, 0.635, 'or', 'fgdh'); drape(A, [(0.645, 0.11, 0.03, 0, 0.02), (0.6, 0.112, 0.042, 0.02, 0.02), (0.22, 0.118, 0.056, 0.08, 0.02)], m, 8, 3, 0.1, 0.2, 6)
    return f
def portant(A):
    """Le petit portant doré : cinq chemises de nuit à bretelles et un peignoir, de face, sur leurs cintres."""
    for x in (-0.56, 0.56): tube(A, [(x, 0, 0.02), (x, 0, 1.46)], 0.013, 'or', 5); tube(A, [(x, -0.2, 0.02), (x, 0.2, 0.02)], 0.013, 'or', 4)
    tube(A, [(-0.56, 0, 1.46), (0.56, 0, 1.46)], 0.013, 'or', 5)
    for k, (m, b, l) in enumerate((('c-rose', 'c-soie', 0.5), ('c-ivoire', 'c-peche', 0.72), ('c-encre', 'c-perle', 0.42), ('c-celadon', 'c-soie', 0.66), ('c-grenat', 'c-rose', 0.5), ('c-lilas', 'c-soie', 0.74))):
        i = len(A.F); [tube(A, [(g * 0.045, 0, 1.36), (g * 0.05, 0.01, 1.24)], 0.004, b, 3) for g in (-1, 1)]; tube(A, [(-0.07, 0, 1.352), (0, 0, 1.38), (0.07, 0, 1.352)], 0.005, 'or', 3); tube(A, [(0, 0, 1.38), (0, 0.012, 1.465)], 0.004, 'or', 3); drape(A, [(1.25, 0.07, 0.03, 0), (1.21, 0.072, 0.034, 0.02)], b, 6, 3, 0.0, 0.1, k); drape(A, [(1.215, 0.071, 0.032, 0.02), (1.05, 0.062, 0.034, 0.05), (l, 0.095, 0.05, 0.14)], m, 8, 3, 0.0, 0.22, k); decale(A, i, (-0.43 + 0.172 * k, 0.03 * (k % 2), 0))


# ---------------------------------------------------------------- le linge plié, roulé, en boîte
def _plie(A, x, d, z, l, p, h, m, bord=None, a=0.0):
    """Une pièce pliée : dessus un peu bombé, tranche ronde devant, un liseré."""
    c, s = math.cos(a), math.sin(a); q = lambda u, v, w: (x + u * c - v * s, d + u * s + v * c, z + w); n = (-s, c); P = ((p, 0.12), (p + 0.008, 0.5), (p - 0.004, 0.88), (p - 0.05, 1.0), (-p, 0.96)); l /= 2
    for (v0, w0), (v1, w1), e in zip(P, P[1:], (-0.2, 0.4, 1.6, 9)): A.face([q(-l, v0, w0 * h), q(l, v0, w0 * h), q(l, v1, w1 * h), q(-l, v1, w1 * h)], m, (*n, e))
    [poly(A, [q(g * l, -p, 0), q(g * l, p, 0.1 * h), q(g * l, p + 0.006, 0.6 * h), q(g * l, p - 0.05, h), q(g * l, -p, 0.96 * h)], m, (g * c, g * s, 0), k=0.88) for g in (-1, 1)]
    if bord: A.face([q(-l, p + 0.0095, 0.5 * h), q(l, p + 0.0095, 0.5 * h), q(l, p + 0.0065, 0.68 * h), q(-l, p + 0.0065, 0.68 * h)], bord, (*n, 0.2))
def pile(ms, bord, l=0.26, p=0.11, h=0.032):
    """Une pile de linge plié, jamais d'équerre."""
    def f(A): R = random.Random(len(ms) + len(ms[0])); [_plie(A, R.uniform(-0.007, 0.007), R.uniform(-0.006, 0.006), h * k, l + R.uniform(-0.012, 0.006), p, h * 0.97, m, bord if k % 2 == 0 else None, R.uniform(-0.05, 0.05)) for k, m in enumerate(ms)]
    return f
def ecrin(m, dedans, bord):
    """L'écrin ouvert : la boîte, le papier de soie froissé, la pièce pliée au ruban, le couvercle appuyé derrière."""
    def f(A):
        a, b, h = 0.18, 0.125, 0.06; A.bloc(-a, a, -b, b, 0, h, m, 'fgd'); [A.pan(-a, a, 0, h, -b + 0.004, m, k=0.8)]
        for x0, y0, x1, y1, o in ((-a, b, a, b, (0, 1)), (-a, -b, -a, b, (-1, 0)), (a, -b, a, b, (1, 0))):        # la soie qui déborde
            n = 4
            for k in range(n): t0, t1 = k / n, (k + 1) / n; e = lambda t: 0.018 + 0.014 * math.sin(t * 17 + x0 * 9); q = lambda t, r, z: (x0 + (x1 - x0) * t - o[0] * r, y0 + (y1 - y0) * t - o[1] * r, z); A.face([q(t0, 0.004, h - 0.01), q(t1, 0.004, h - 0.01), q(t1, 0.022, h + e(t1)), q(t0, 0.022, h + e(t0))], 'c-soie', (*o, 0.5)); A.face([q(t0, 0.022, h + e(t0)), q(t1, 0.022, h + e(t1)), q(t1, 0.06, h - 0.012), q(t0, 0.06, h - 0.012)], 'c-soie', (-o[0], -o[1], 1.2))
        A.face([(-a, -b, h - 0.014), (a, -b, h - 0.014), (a, b, h - 0.014), (-a, b, h - 0.014)], 'c-soie', (0, 0, 1)); _plie(A, 0, -0.005, h - 0.013, 0.22, 0.07, 0.034, dedans, bord); A.face([(-0.01, 0.07, h + 0.0235), (0.01, 0.07, h + 0.0235), (0.01, -0.07, h + 0.0235), (-0.01, -0.07, h + 0.0235)], bord, (0, 0, 1)); [A.fuseau((0, 0, h + 0.026), (g * 0.045, 0.012, h + 0.036), 0.014, bord, 4, 2, 0.5, 0.6) for g in (-1, 1)]
        A.face([(-a, -b - 0.01, 0.0), (a, -b - 0.01, 0.0), (a, -b - 0.075, 0.25), (-a, -b - 0.075, 0.25)], m, (0, 1, 0.25), k=1.05); [A.face([(g * a, -b - 0.01, 0), (g * a, -b - 0.075, 0.25), (g * a, -b - 0.04, 0.258), (g * a, -b + 0.0, 0.03)], m, (g, 0, 0)) for g in (-1, 1)]; A.face([(-a, -b - 0.075, 0.25), (a, -b - 0.075, 0.25), (a, -b - 0.04, 0.258), (-a, -b - 0.04, 0.258)], m, (0, 0, 1)); A.face([(-a, -b - 0.012, 0), (a, -b - 0.012, 0), (a, -b - 0.077, 0.25), (-a, -b - 0.077, 0.25)], m, (0, -1, -0.2), k=0.7)
    return f
def colonne_boites(ms):
    """Une colonne de boîtes plates, étiquette sans texte, l'une de travers."""
    def f(A):
        R = random.Random(len(ms)); h = 0.058
        for k, m in enumerate(ms): e = R.uniform(-0.012, 0.012); g = R.uniform(-0.008, 0.008); A.bloc(-0.16 + e, 0.16 + e, -0.11 + g, 0.11 + g, h * k, h * k + h - 0.002, m, 'fgdh' if k == len(ms) - 1 else 'fgdh'); A.pan(-0.045 + e, 0.045 + e, h * k + 0.015, h * k + 0.043, 0.1115 + g, 'c-blanc'); A.pan(-0.03 + e, 0.03 + e, h * k + 0.026, h * k + 0.031, 0.1125 + g, 'c-ombre')
    return f
def corbeille(A):
    """La corbeille d'osier aux paires roulées : chaque rouleau montre sa spirale et son revers."""
    n = 14; [A.face([(r0 * math.cos(a), r0 * 0.78 * math.sin(a), z0), (r0 * math.cos(b), r0 * 0.78 * math.sin(b), z0), (r1 * math.cos(b), r1 * 0.78 * math.sin(b), z1), (r1 * math.cos(a), r1 * 0.78 * math.sin(a), z1)], 'c-osier', (math.cos(a + 0.2), math.sin(a + 0.2), 0), k=1.1 if (i + j) % 2 else 0.86) for j, (r0, z0, r1, z1) in enumerate(((0.2, 0, 0.225, 0.045), (0.225, 0.045, 0.245, 0.09), (0.245, 0.09, 0.262, 0.14))) for i in range(n) for a, b in ((2 * math.pi * i / n, 2 * math.pi * (i + 1) / n),)]
    A.tour(0, 0, 0.12, [(0.2, 0), (0, 0.0)], 'c-ombre', 8); R = random.Random(6); m = ('c-ciel', 'c-moutarde', 'c-brique', 'c-menthe', 'c-gris', 'c-marine', 'c-tomate', 'cotes', 'rayure')
    for k in range(10): t = 2.4 * k + 0.4; r = 0.06 * math.sqrt(k); x, y, z = r * math.cos(t), r * 0.76 * math.sin(t), 0.165 + 0.05 * (k < 4); a = R.uniform(-0.5, 0.5); u = (0.055 * math.cos(a), 0.055 * math.sin(a)); A.fuseau((x - u[0], y - u[1], z), (x + u[0], y + u[1], z), 0.042, m[(k * 4) % 9], 7, 2, 1, 0.8)
def _calecon(A, m, ceint, bord=None, l=0.17, h=0.3):
    """Un caleçon large pendu par la taille, de face : ceinture froncée, deux jambes, la patte du milieu. L'origine est au milieu de la taille."""
    n = 6; y = lambda x: 0.012 * math.cos(x * 60)
    for g in (-1, 1):
        for k in range(n // 2):
            a, b = k / 3, (k + 1) / 3; q = lambda t, z: (g * (0.09 * l / 0.17 * max(0, z - 0.45) * (1 - t) + l * (0.92 + 0.13 * z) * t), 0.022 + y(t * l + g) * (0.4 + z), -0.03 - (h - 0.03) * z)
            for z0, z1 in ((0, 0.45), (0.45, 1.0)): A.face([q(a, z0), q(b, z0), q(b, z1), q(a, z1)], m, (g * 0.25 * (k - 1), 1, 0), k=1 + 0.1 * (k % 2)); A.face([(p[0], -p[1], p[2]) for p in (q(a, z0), q(b, z0), q(b, z1), q(a, z1))], m, (0, -1, 0), k=0.8)
            if bord: A.face([(p[0], p[1] + 0.002, p[2]) for p in (q(a, 0.93), q(b, 0.93), q(b, 1.0), q(a, 1.0))], bord, (0, 1, 0))
    [A.face([(-l * 0.92, e * 0.026, -0.032), (l * 0.92, e * 0.026, -0.032), (l * 0.9, e * 0.02, 0), (-l * 0.9, e * 0.02, 0)], ceint, (0, e, 0)) for e in (-1, 1)]; A.pan(-0.014, 0.014, -0.17, -0.03, 0.036, m, k=0.86)
LINGE = (('rayure', 'c-marine', None), ('c-tomate', 'c-blanc', 'c-blanc'), ('c-ciel', 'c-marine', 'c-marine'), ('c-moutarde', 'c-noir', None), ('c-menthe', 'c-sapin', 'c-blanc'))
def corde(A):
    """La corde à linge de vitrine, 1,7 m : deux poteaux de hêtre, une corde qui fléchit, quatre caleçons et leurs pinces."""
    for g in (-1, 1): A.tour(g * 0.84, 0, 0, [(0.13, 0), (0.13, 0.03), (0.03, 0.035), (0.022, 0.05), (0.02, 1.72), (0.03, 1.73), (0, 1.77)], 'hetre', 8)
    f = lambda x: 1.62 - 0.07 * math.cos(x / 0.84 * math.pi / 2); tube(A, [(0.84 * k / 5, 0, f(0.84 * k / 5)) for k in range(-5, 6)], 0.005, 'c-carton', 3)
    for k, (m, c, b) in enumerate((LINGE[0], LINGE[1], LINGE[3], LINGE[2])): x = -0.6 + 0.4 * k; i = len(A.F); _calecon(A, m, c, b); decale(A, i, (x, 0, f(x) - 0.012)); [A.bloc(x + e - 0.007, x + e + 0.007, -0.014, 0.03, f(x) - 0.045, f(x) + 0.035, 'hetre', 'fgdh') for e in (-0.11, 0.11)]
def calecon_cintre(k, seul=True):
    """Un caleçon sur sa potence de comptoir, 48 cm."""
    m, c, b = LINGE[k]
    def f(A): A.tour(0, -0.03, 0, [(0.08, 0), (0.08, 0.012), (0.008, 0.02), (0.008, 0.45)], 'or', 8); tube(A, [(-0.13, 0, 0.445), (0, -0.03, 0.452), (0.13, 0, 0.445)], 0.006, 'or', 3); i = len(A.F); _calecon(A, m, c, b, 0.155, 0.3); decale(A, i, (0, 0.0, 0.44))
    return f
def _chaussette(A, x, d, z, m, b, l=0.3, g=1):
    """Une chaussette pendue par le revers, de profil : tige, talon, pied, pointe contrastée ; à plat, un peu gonflée."""
    P = ((-0.034, 0), (0.034, 0), (0.032, -l), (0.05, -l - 0.02), (0.1, -l - 0.034), (0.108, -l - 0.062), (0.09, -l - 0.08), (0.0, -l - 0.08), (-0.032, -l - 0.055), (-0.036, -l)); q = lambda i, e=0.0: (x + g * P[i][0], d + e, z + P[i][1])
    for e, k in ((0.012, 1.0), (-0.012, 0.8)): o = (0, 1 if e > 0 else -1, 0); A.face([q(i, e) for i in (0, 1, 2, 9)], m, o, k=k, u=[g * P[i][0] for i in (0, 1, 2, 9)] if A.mat[m][3] else None); poly(A, [q(i, e) for i in (9, 2, 3, 6, 7, 8)], m, o, k=k * 0.96, u=[g * P[i][0] for i in (9, 2, 3, 6, 7, 8)] if A.mat[m][3] else None); A.face([q(i, e) for i in (3, 4, 5, 6)], b, o, k=k)
    [A.face([q(i, -0.012), q(j, -0.012), q(j, 0.012), q(i, 0.012)], m if i not in (3, 4, 5) else b, (g * (P[j][1] - P[i][1]) * -1, 0, (P[j][0] - P[i][0])), k=0.92) for i, j in ((1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (7, 8), (8, 9), (9, 0))]; A.bloc(x - 0.037, x + 0.037, d - 0.015, d + 0.015, z - 0.05, z, b, 'fagd')
def rateau(A):
    """Le portant à chaussettes, 1 m : deux barres, huit paires de couleurs, pinces de hêtre."""
    for g in (-1, 1): tube(A, [(g * 0.5, 0, 0), (g * 0.5, 0, 1.5)], 0.013, 'c-noyer', 5); A.bloc(g * 0.5 - 0.02, g * 0.5 + 0.02, -0.17, 0.17, 0, 0.03, 'c-noyer', 'fagdh')
    M = (('c-moutarde', 'c-brique'), ('rayure', 'c-tomate'), ('c-ciel', 'c-marine'), ('cotes', 'c-menthe'), ('c-tomate', 'c-blanc'), ('c-marine', 'c-moutarde'), ('c-menthe', 'c-sapin'), ('c-gris', 'c-rose'))
    for j, z in enumerate((1.48, 0.92)):
        tube(A, [(-0.5, 0, z), (0.5, 0, z)], 0.011, 'c-noyer', 5)
        for k in range(4): m, b = M[j * 4 + k]; x = -0.38 + 0.235 * k; _chaussette(A, x, 0.016, z - 0.03, m, b, 0.27 + 0.05 * (k % 2)); _chaussette(A, x + 0.022, -0.018, z - 0.036, m, b, 0.27 + 0.05 * (k % 2)); A.bloc(x - 0.006, x + 0.016, -0.028, 0.034, z - 0.055, z + 0.02, 'hetre', 'fgdh')


# ---------------------------------------------------------------- les meubles
def chiffonnier(A):
    """Le chiffonnier laqué, 80 cm : cinq tiroirs, deux ouverts sur leurs pièces roulées, boutons de laiton."""
    w, p, h = 0.4, 0.21, 1.0; A.bloc(-w, w, -p, p, 0.06, h - 0.03, 'c-blanc', 'gda', 0.95); A.bloc(-w - 0.02, w + 0.02, -p, p + 0.02, h - 0.03, h, 'terrazzo', 'fgdhb'); A.bloc(-w + 0.03, w - 0.03, -p + 0.03, p - 0.03, 0, 0.06, 'c-prune', 'fgd'); A.pan(-w, w, 0.06, h - 0.03, p - 0.02, 'c-ombre'); H = (h - 0.09) / 5
    for j in range(5):
        z = 0.06 + H * j; o = {1: 0.13, 3: 0.2}.get(j, 0.0); A.bloc(-w + 0.01, w - 0.01, p - 0.02, p + o, z + 0.008, z + H - (0.05 if o else 0.008), 'c-poudre', 'fgdhb' if o else 'fh'); [A.fuseau((x, p + o, z + H * 0.42), (x, p + o + 0.025, z + H * 0.42), 0.014, 'or', 6, 1, 1, 0.9) for x in (-0.2, 0.2)]
        if o:
            z1 = z + H - 0.05; m = ('c-rose', 'c-ivoire', 'c-lilas', 'c-grenat', 'c-celadon', 'c-peche', 'c-encre')
            for k in range(7): x = -w + 0.062 + 0.113 * k; [A.fuseau((x, p + a, z1 + 0.012), (x, p + b, z1 + 0.012), 0.046, m[(k * 3 + j) % 7], 6, 1, 0.75, 0.85) for a, b in ((-0.01, o - 0.02),)]
def table(A):
    """La table ronde à deux plateaux de terrazzo, colonne tournée : la pose des piles et des écrins."""
    A.tour(0, 0, 0, [(0.26, 0), (0.26, 0.025), (0.06, 0.05), (0.045, 0.12), (0.045, 0.74)], 'or', 10); A.tour(0, 0, 0.74, [(0.2, -0.05), (0.5, -0.0), (0.505, 0.0), (0.505, 0.04), (0, 0.04)], 'terrazzo', 20); A.tour(0, -0.23, 0.78, [(0.03, 0), (0.03, 0.24)], 'or', 6); A.tour(0, -0.23, 1.02, [(0.1, -0.02), (0.21, 0), (0.21, 0.025), (0, 0.025)], 'terrazzo', 16)
def presentoir(A):
    """L'escalier de hêtre à trois marches pour vitrine : 90 cm de large."""
    for k, (d0, d1, z) in enumerate(((0.04, 0.32, 0.22), (-0.2, 0.04, 0.44), (-0.42, -0.2, 0.68))): A.bloc(-0.45, 0.45, d0, d1, 0 if k == 0 else (0.22, 0.44)[k - 1], z, 'hetre', 'fh', 0.8); [A.joue(g * 0.45, d0, d1, 0, z, 'hetre', g) for g in (-1, 1)]
    A.pan(-0.45, 0.45, 0, 0.68, -0.42, 'hetre', dos=True)
def cabine(A):
    """La cabine : tringle ronde dorée, rideau de velours à demi tiré, la toile claire du fond, un tabouret."""
    r = 0.52; n = 16; tube(A, [(r * math.cos(math.pi * 2 * k / n), r * 0.8 * math.sin(math.pi * 2 * k / n), 2.1) for k in range(n + 1)], 0.014, 'or', 4); m = 18
    for a0, a1, c, g in ((-0.35, 1.55, 'velours', 1), (1.95, 3.5, 'velours', -1)):
        P = [(lambda t, e: ((r + e) * math.cos(t), (r + e) * 0.8 * math.sin(t)))(a0 + (a1 - a0) * k / m, 0.028 * (1 if k % 2 else -1)) for k in range(m + 1)]
        for k in range(m): (x0, y0), (x1, y1) = P[k], P[k + 1]; t = a0 + (a1 - a0) * (k + 0.5) / m; o = np.array((y1 - y0, x0 - x1)); o = o / np.hypot(*o); o = o if o @ (math.cos(t), math.sin(t)) > 0 else -o; A.face([(x0, y0, 0.03), (x1, y1, 0.03), (x1, y1, 2.09), (x0, y0, 2.09)], c, (*o, 0)); A.face([(x0, y0, 0.03), (x1, y1, 0.03), (x1, y1, 2.09), (x0, y0, 2.09)], c, (*(-o), 0), k=0.65)
    [A.face([(r * math.cos(a), r * 0.8 * math.sin(a), 0.03), (r * math.cos(b), r * 0.8 * math.sin(b), 0.03), (r * math.cos(b), r * 0.8 * math.sin(b), 2.09), (r * math.cos(a), r * 0.8 * math.sin(a), 2.09)], 'c-poudre', (-math.cos(a), -math.sin(a), 0), k=0.8) for k in range(6) for a, b in ((3.5 + 0.41 * k, 3.5 + 0.41 * (k + 1)),)]
    A.tour(0, -0.05, 0, [(0.15, 0), (0.15, 0.36), (0.165, 0.4), (0.15, 0.46), (0, 0.47)], 'velours', 10)
def pouf(m):
    """Le pouf rond à franges."""
    def f(A): A.tour(0, 0, 0, [(0.25, 0.02), (0.255, 0.11)], 'or', 16, None, False); A.tour(0, 0, 0.11, [(0.25, 0), (0.275, 0.06), (0.275, 0.2), (0.24, 0.28), (0.1, 0.3), (0, 0.29)], m, 16); A.fuseau((0, 0, 0.395), (0, 0, 0.415), 0.022, 'or', 6, 1, 1, 0.8)
    return f
def glace(A):
    """La psyché ovale sur pied, cadre doré."""
    n = 18; E_ = [(0.27 * math.cos(2 * math.pi * k / n), 0.62 * math.sin(2 * math.pi * k / n)) for k in range(n)]; q = lambda x, z, e=0.0, s=1.0: (x * s, -0.1 * z * s + e, 0.95 + z * s); poly(A, [q(x, z, -0.012) for x, z in E_], 'c-noyer', (0, -1, 0)); T = [-math.pi / 2 + math.pi * k / 9 for k in range(10)]
    for a, b in zip(T, T[1:]): (x0, z0), (x1, z1) = ((0.27 * math.cos(t), 0.62 * math.sin(t)) for t in (a, b)); w = max(x0, x1) / 0.54; x0, x1 = max(x0, 1e-3), max(x1, 1e-3); A.face([q(-x0, z0, 0.01), q(x0, z0, 0.01), q(x1, z1, 0.01), q(-x1, z1, 0.01)], ('glace', (0.5 - w, 0.5 + z0 / 1.24, 0.5 + w, 0.5 + z1 / 1.24)), (0, 1, 0.1))
    [A.face([q(*E_[k], 0.02), q(*E_[(k + 1) % n], 0.02), q(*E_[(k + 1) % n], 0.012, 1.09), q(*E_[k], 0.012, 1.09)], 'or', (E_[k][0], 1, E_[k][1])) for k in range(n)]; [tube(A, [(g * 0.32, 0, 1.0), (g * 0.32, 0, 0.12), (g * 0.34, 0.2, 0.0)], 0.014, 'or', 4) for g in (-1, 1)]; [tube(A, [(g * 0.32, 0, 0.12), (g * 0.34, -0.2, 0)], 0.014, 'or', 4) for g in (-1, 1)]; tube(A, [(-0.32, 0, 0.2), (0.32, 0, 0.2)], 0.012, 'or', 4)
def chaussons(m):
    """La paire de mules d'intérieur, pompon devant."""
    def f(A):
        for g, a in ((-1, 0.12), (1, -0.2)):
            c, s = math.cos(a), math.sin(a); q = lambda x, y, z: (g * 0.065 + x * c - y * s, x * s + y * c, z); P = ((-0.12, 0.026), (-0.08, 0.036), (0.0, 0.033), (0.07, 0.042), (0.115, 0.03), (0.13, 0.01)); [A.face([q(-w0, y0, 0.016), q(w0, y0, 0.016), q(w1, y1, 0.016), q(-w1, y1, 0.016)], 'c-soie', (0, 0, 1)) or [A.face([q(t * w0, y0, 0), q(t * w1, y1, 0), q(t * w1, y1, 0.016), q(t * w0, y0, 0.016)], m, (t * c, t * s, 0)) for t in (-1, 1)] for (y0, w0), (y1, w1) in zip(P, P[1:])]
            n = 6; Z = ((0.015, 0.041, 0.05), (0.065, 0.047, 0.052), (0.11, 0.037, 0.036), (0.137, 0.016, 0.018)); [A.face([q(w0 * math.cos(t0), y0, 0.008 + h0 * math.sin(t0)), q(w1 * math.cos(t0), y1, 0.008 + h1 * math.sin(t0)), q(w1 * math.cos(t1), y1, 0.008 + h1 * math.sin(t1)), q(w0 * math.cos(t1), y0, 0.008 + h0 * math.sin(t1))], m, (math.cos((t0 + t1) / 2), 0.3, math.sin((t0 + t1) / 2))) for (y0, w0, h0), (y1, w1, h1) in zip(Z, Z[1:]) for k in range(n) for t0, t1 in ((math.pi * k / n, math.pi * (k + 1) / n),)]; A.fuseau(q(0, 0.05, 0.055), q(0, 0.075, 0.08), 0.024, 'c-soie', 6, 2, 1, 0.6)
    return f
def lavande(A):
    """Le vase aux brins de lavande et deux sachets noués."""
    A.tour(0, 0, 0, [(0.04, 0), (0.06, 0.05), (0.045, 0.12), (0.03, 0.15), (0.036, 0.17)], 'c-opale', 10); R = random.Random(5)
    for k in range(9): t = 2.4 * k; r = 0.03 + 0.012 * k; x, y, z = r * math.cos(t), r * math.sin(t), 0.33 + R.uniform(-0.04, 0.05); tube(A, [(0.01 * math.cos(t), 0.01 * math.sin(t), 0.16), (x * 0.8, y * 0.8, z - 0.05)], 0.003, 'c-tige', 3); A.fuseau((x * 0.8, y * 0.8, z - 0.06), (x * 1.1, y * 1.1, z + 0.03), 0.012, 'c-lavande', 5, 2, 1, 0.4)
    for x, y, m in ((0.12, 0.05, 'c-ivoire'), (-0.12, 0.06, 'c-lilas')): A.tour(x, y, 0, [(0.03, 0), (0.04, 0.02), (0.03, 0.05), (0.01, 0.06), (0.026, 0.085)], m, 8); A.tour(x, y, 0.056, [(0.014, 0), (0.014, 0.008)], 'c-lavande', 6)
def caisse(A):
    """L'écran de caisse, le rouleau de papier de soie et le ruban."""
    A.tour(-0.16, 0, 0, [(0.05, 0), (0.05, 0.01), (0.012, 0.015), (0.012, 0.1)], 'c-noir', 8); [A.face([(-0.28, 0.04 - e, 0.08), (-0.04, 0.04 - e, 0.08), (-0.04, -0.02 - e, 0.25), (-0.28, -0.02 - e, 0.25)], 'c-noir', (0, s, 0.3 * s)) for e, s in ((0, 1), (0.006, -1))]; A.fuseau((0.02, -0.04, 0.045), (0.32, -0.04, 0.045), 0.04, 'c-soie', 8, 1, 1, 0.95); A.face([(0.04, 0, 0.05), (0.3, 0, 0.05), (0.31, 0.12, 0.004), (0.05, 0.12, 0.004)], 'c-soie', (0, 0.3, 1)); A.tour(0.0, 0.09, 0, [(0.036, 0), (0.036, 0.02), (0.012, 0.02)], 'c-grenat', 10)
def sachets(m, r):
    """Deux sacs de papier à poignées de ruban, soie qui dépasse, sans nom."""
    def f(A):
        for x, y, w, h in ((-0.09, 0, 0.2, 0.25), (0.12, 0.04, 0.15, 0.19)): p = w * 0.24; A.bloc(x - w / 2, x + w / 2, y - p, y + p, 0, h, m, 'fagd'); A.face([(x - w * 0.42, y - p * 0.7, h - 0.004), (x + w * 0.42, y - p * 0.7, h - 0.004), (x + w * 0.36, y, h + 0.04), (x - w * 0.36, y, h + 0.03)], 'c-soie', (0, 0.6, 1)); A.face([(x - w * 0.42, y + p * 0.8, h - 0.004), (x + w * 0.42, y + p * 0.8, h - 0.004), (x + w * 0.36, y, h + 0.03), (x - w * 0.36, y, h + 0.04)], 'c-soie', (0, 1, 0.6)); tube(A, [(x - w * 0.2, y + p, h), (x - w * 0.12, y + p, h + 0.07), (x + w * 0.12, y + p, h + 0.07), (x + w * 0.2, y + p, h)], 0.005, r, 3); A.pan(x - w / 2, x + w / 2, h * 0.7, h * 0.75, y + p + 0.001, r)
    return f
def cadre(nom):
    """Une planche encadrée, pour un mur."""
    def f(A): w, h = 0.24, 0.317; A.pan(-w, w, -h, h, 0.012, (nom, (0, 0, 1, 1))); [A.bloc(-w - 0.018, w + 0.018, 0, 0.024, z, z + 0.018, 'c-noyer', 'fhb') for z in (-h - 0.018, h)]; [A.bloc(x, x + 0.018, 0, 0.024, -h, h, 'c-noyer', 'fgd') for x in (-w - 0.018, w)]
    return f
def socle(h, m='terrazzo', r=0.19):
    """Le cylindre d'exposition."""
    def f(A): A.tour(0, 0, 0, [(r * 0.94, 0), (r * 0.94, 0.03), (r, 0.03), (r, h)], m, 16, None, True); A.tour(0, 0, h - 0.0005, [(r, 0), (0, 0.0)], m, 16)
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def opale(A):
    """Trois globes d'opale en grappe."""
    A.tour(0, 0, HAUT - 2.15 - 0.03, [(0.09, 0), (0.09, 0.03)], 'or', 10, None, False); [(A.fuseau((x, y, z - r), (x, y, z + r), r, 'lumiere', 10, 4, 1, 0.12), A.tour(x, y, z + r * 0.96, [(0.022, 0), (0.022, 0.03), (0.003, 0.034), (0.003, HAUT - 2.15 - z - r)], 'or', 6)) for x, y, z, r in ((-0.13, 0, 0.12, 0.1), (0.12, 0.03, 0.24, 0.085), (0.02, -0.08, 0.4, 0.07))]
def cloche(m):
    """La suspension d'émail."""
    def f(A): A.tour(0, 0, 0, [(0.2, 0), (0.18, 0.06), (0.1, 0.13), (0.03, 0.17), (0.02, 0.21), (0.003, 0.22), (0.003, HAUT - 2.15)], m, 16); A.tour(0, 0, 0.02, [(0.17, 0), (0, 0.0)], 'lumiere', 12, k=1.7); A.fuseau((0, 0, -0.02), (0, 0, 0.07), 0.035, 'lumiere', 6, 2, 1, 0.5)
    return f


PIECES = {
    'nuit-rose': chemise_nuit('c-rose', 'c-soie'), 'nuit-encre': chemise_nuit('c-encre', 'c-perle', 0.3), 'nuit-ivoire': chemise_nuit('c-ivoire', 'c-peche', 0.52), 'peignoir-grenat': peignoir('c-grenat', 'c-rose'), 'peignoir-celadon': peignoir('c-celadon', 'c-ivoire'), 'pyjama-raye': pyjama('rayure', 'c-marine'), 'pyjama-lilas': pyjama('c-lilas', 'c-blanc'), 'portant': portant,
    'pile-tendre': pile(('c-ivoire', 'c-rose', 'c-lilas', 'c-celadon', 'c-peche'), 'c-soie'), 'pile-soir': pile(('c-encre', 'c-grenat', 'c-perle', 'c-encre'), 'c-soie'), 'pile-rayee': pile(('c-marine', 'c-ciel', 'c-tomate', 'c-gris', 'c-moutarde', 'c-ciel'), 'c-blanc'), 'pile-cotes': pile(('c-menthe', 'c-brique', 'c-gris', 'c-moutarde', 'c-marine'), 'c-creme', 0.22, 0.09, 0.028),
    'ecrin-rose': ecrin('c-prune', 'c-rose', 'c-soie'), 'ecrin-ivoire': ecrin('c-poudre', 'c-encre', 'c-peche'), 'ecrin-calecon': ecrin('c-carton', 'c-ciel', 'c-marine'), 'boites-poudre': colonne_boites(('c-prune', 'c-poudre', 'c-ivoire', 'c-rose', 'c-prune')), 'boites-vives': colonne_boites(('c-marine', 'c-brique', 'c-moutarde', 'c-menthe', 'c-ciel', 'c-carton')), 'corbeille': corbeille,
    'corde': corde, 'calecon-raye': calecon_cintre(0), 'calecon-tomate': calecon_cintre(1), 'calecon-menthe': calecon_cintre(4), 'rateau': rateau, 'chiffonnier': chiffonnier, 'table': table, 'presentoir': presentoir, 'cabine': cabine, 'pouf-prune': pouf('velours'), 'pouf-sapin': pouf('c-sapin'), 'psyche': glace, 'mules-rose': chaussons('c-rose'), 'mules-marine': chaussons('c-marine'), 'lavande': lavande,
    'caisse': caisse, 'sachets-prune': sachets('c-prune', 'or'), 'sachets-carton': sachets('c-carton', 'c-marine'), **{'cadre-' + n: cadre(n) for n in AFFICHES}, 'socle-haut': socle(0.8), 'socle-bas': socle(0.45), 'socle-nuit': socle(0.62, 'c-nuit'), 'socle-sapin': socle(0.62, 'c-sapin'), 'opale': opale, 'cloche-marine': cloche('c-marine'), 'cloche-sapin': cloche('c-sapin')}
SIEGES = {'pouf-prune': None, 'pouf-sapin': None}                                   # la sonde : sans dossier
MURALES = tuple('cadre-' + n for n in AFFICHES)                                     # la sonde : le dos au mur
HAUTS = {'socle-haut': 0.8, 'socle-bas': 0.45, 'socle-nuit': 0.62, 'socle-sapin': 0.62}; MARCHES = ((0.178, 0.22), (-0.08, 0.44), (-0.3, 0.68))      # le dessus des socles ; (d, z) des marches du présentoir
def sur(nom, n, x, d): return [(nom, x, d, SOL), (n, x, d, SOL + HAUTS[nom] + 0.012)]
# la boutique modèle, 9,6 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [*((n, 0.5 + 0.8 * k, -0.6, SOL) for k, n in enumerate(('nuit-rose', 'nuit-encre', 'nuit-ivoire', 'peignoir-grenat', 'peignoir-celadon', 'pyjama-raye', 'pyjama-lilas'))), ('corde', 6.95, -0.6, SOL), ('portant', 8.7, -0.6, SOL), ('table', 0.75, -1.45, SOL), ('pile-tendre', 0.5, -1.31, TABLE + 0.012), ('ecrin-rose', 0.95, -1.25, TABLE + 0.012), ('lavande', 0.75, -1.68, SOL + 1.057),
          ('presentoir', 2.0, -1.6, SOL), ('pile-soir', 1.75, -1.422, SOL + 0.232), ('mules-rose', 2.2, -1.422, SOL + 0.232), ('mules-marine', 1.75, -1.89, SOL + 0.692), ('chiffonnier', 3.2, -1.7, SOL), ('pile-cotes', 3.35, -1.72, SOL + 1.012), ('rateau', 4.4, -1.65, SOL),
          *sur('socle-haut', 'pile-rayee', 5.3, -1.6), *sur('socle-bas', 'boites-vives', 5.85, -1.6), *sur('socle-nuit', 'calecon-raye', 6.4, -1.6), *sur('socle-sapin', 'corbeille', 6.98, -1.6), *sur('socle-nuit', 'calecon-tomate', 7.5, -1.6), *sur('socle-sapin', 'calecon-menthe', 8.0, -1.6), *sur('socle-haut', 'ecrin-calecon', 8.55, -1.6), *sur('socle-bas', 'boites-poudre', 9.1, -1.6),
          ('cabine', 0.7, -2.53, SOL), ('psyche', 1.8, -2.6, SOL), ('pouf-prune', 2.5, -2.4, SOL), ('pouf-sapin', 3.2, -2.45, SOL), *sur('socle-haut', 'ecrin-ivoire', 3.9, -2.45), ('sachets-prune', 4.7, -2.4, SOL), ('sachets-carton', 5.4, -2.4, SOL), ('caisse', 6.2, -2.4, SOL),
          ('cadre-calecon', 7.0, FOND, 2.0), ('cadre-chaussette', 7.8, FOND, 2.0), ('cadre-dentelle', 8.6, FOND, 2.0), ('opale', 1.4, -1.3, 2.15), ('cloche-marine', 4.4, -1.3, 2.15), ('cloche-sapin', 7.2, -1.3, 2.15)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='lingerie', comptoirs=(), depart=0.0, ton=None, bas=None, spots=True, prof=PROF, haut=HAUT):
    """La salle à ses vraies cotes, dans l'un des trois `STYLES`. `comptoirs` [(s0, s1)] : la caisse, face à la rue, façade à 1,55 m de la vitre, dessus à `CAISSE` ; `depart` (m) : où commence le mur peint, lu en aller et
    retour ; `ton`, `bas` : la couleur des murs de côté et de leur soubassement ; `spots` : les réglettes du plafond."""
    coquille(A, STYLES[style], MUR, HAUTEUR, depart, ton, bas, spots, prof, haut, plinthe={'lingerie': 0.12, 'calecon': 0.12, 'bas': 0.9}[style], pas=0.98 if style == 'lingerie' else 0.78, joint='moquette' if style == 'lingerie' else 'c-ombre')
    s0, s1 = 0.06, A.L - 0.06
    with A.dedans():
        A.part = 'piece'
        for x, g in ((s0, 1), (s1, -1)):                                            # les murs de côté : arches dorées, frise de hêtre à patères, cimaise
            y = x + g * 0.014; F = lambda a, b, c, e, m: A.face([(y, a, c), (y, b, c), (y, b, e), (y, a, e)], m, (g, 0, 0))
            if style == 'lingerie':
                for m in (-0.95, -2.2):
                    T = [(m + r * math.cos(t), SOL + 1.7 + r * math.sin(t)) for r in (0.44, 0.456) for t in [math.pi * k / 10 for k in range(11)]]
                    for k in range(10): (a, b), (c, d), (e, f), (i, j) = T[k], T[k + 1], T[k + 12], T[k + 11]; A.face([(y, a, b), (y, c, d), (y, e, f), (y, i, j)], 'or', (g, 0, 0))
                    [F(m + q - 0.008, m + q + 0.008, SOL + 0.3, SOL + 1.7, 'or') for q in (-0.448, 0.448)]; F(m - 0.456, m + 0.456, SOL + 0.284, SOL + 0.3, 'or')
            elif style == 'calecon': F(-prof, -0.3, SOL + 1.12, SOL + 1.2, 'hetre'); [A.fuseau((y, -0.55 - 0.4 * k, SOL + 1.16), (y + g * 0.05, -0.55 - 0.4 * k, SOL + 1.17), 0.014, 'or', 5, 1, 1, 1.2) for k in range(6)]
            else: A.bloc(min(x, x + g * 0.03), max(x, x + g * 0.03), -prof, -0.3, SOL + 0.9, SOL + 0.94, 'hetre', 'fgdhb')
        for a, b in comptoirs: comptoir(A, a, b, style)
def comptoir(A, a, b, style):
    """La caisse : cannelures rose poudré (lingerie), tiroirs de hêtre (caleçons), casiers à boîtes (bas)."""
    A.part = 'comptoir'; d, f, z = -1.55, -2.0, C; A.bloc(a - 0.02, b + 0.02, f - 0.02, d + 0.03, z - 0.035, z, 'terrazzo' if style != 'calecon' else 'hetre', 'fgdhab', 0.8); m = {'lingerie': 'c-poudre', 'calecon': 'c-nuit', 'bas': 'c-sapin'}[style]
    if style == 'lingerie':
        n = max(6, round((b - a) / 0.09)); w = (b - a) / n; A.bloc(a, b, f, d - 0.03, SOL, z - 0.035, m, 'gda', 0.9); A.bloc(a, b, d - 0.03, d + 0.004, SOL, SOL + 0.07, 'or', 'fh')
        for k in range(n): x = a + w * k; T = [(x + w / 2 - w / 2 * math.cos(math.pi * i / 4), d - 0.03 + 0.03 * math.sin(math.pi * i / 4)) for i in range(5)]; [A.face([(x0, y0, SOL + 0.07), (x1, y1, SOL + 0.07), (x1, y1, z - 0.035), (x0, y0, z - 0.035)], m, (i - 1.5, 1.6, 0), normales=[(-math.cos(math.pi * j / 4), 0.25 + math.sin(math.pi * j / 4), 0) for j in (i, i + 1, i + 1, i)]) for i, ((x0, y0), (x1, y1)) in enumerate(zip(T, T[1:]))]
        return
    A.bloc(a, b, f, d - 0.012, SOL, z - 0.035, m, 'fgda', 0.9); n = max(2, round((b - a) / 0.42)); w = (b - a) / n; h = (z - 0.035 - SOL - 0.08) / 3; R = random.Random(2)
    for k in range(n):
        for j in range(3):
            x0, x1, z0, z1 = a + w * k + 0.015, a + w * (k + 1) - 0.015, SOL + 0.08 + h * j, SOL + 0.065 + h * (j + 1)
            if style == 'calecon': A.pan(x0, x1, z0, z1, d, 'hetre'); A.bloc((x0 + x1) / 2 - 0.05, (x0 + x1) / 2 + 0.05, d, d + 0.016, z1 - 0.07, z1 - 0.055, 'or', 'fhb')
            else: A.pan(x0, x1, z0, z1, d - 0.01, 'c-ombre'); [A.bloc(x0 + 0.012, x1 - 0.012 - 0.03 * R.random(), d - 0.01, d + 0.004, z0 + 0.058 * i, z0 + 0.054 + 0.058 * i, ('c-ivoire', 'c-peche', 'c-brique', 'c-ciel', 'c-menthe', 'c-marine', 'c-moutarde')[(i + j * 2 + k * 3) % 7], 'fh') for i in range(int((z1 - z0) / 0.058) - R.randrange(2))]
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(style='lingerie')


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 4.0), (5.6, 9.4)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'c-noyer', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'c-noyer', 'fab')
        for a, b in ((0.0, 0.2), (4.0, 4.2), (5.4, 5.6), (9.4, 9.6)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'c-noyer', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'c-noyer', 'fbh')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # la lingerie, porte à droite : le peignoir, l'écrin sur son socle, la chemise de nuit, la psyché
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='lingerie', depart=0.0), pieces=[
        ('peignoir-grenat', 0.7, -0.6, SOL, 10), *sur('socle-bas', 'ecrin-ivoire', 1.5, -0.45), ('nuit-ivoire', 2.4, -0.6, SOL, -10), ('psyche', 1.1, -2.3, SOL, 12), ('pouf-prune', 2.0, -2.0, SOL), ('opale', 1.9, -1.6, 2.15), ('cadre-dentelle', 0.08, -0.95, 1.85, 90)]),
    # le caleçonnier : la corde à linge, le présentoir, la caisse
    'large': dict(largeur=9.6, porte=(5.0, 6.2), salle=dict(style='calecon', comptoirs=((6.6, 7.9),), depart=0.0), pieces=[
        ('corde', 1.3, -0.6, SOL), ('presentoir', 3.0, -0.6, SOL), ('pile-rayee', 2.8, -0.422, SOL + 0.232), ('mules-marine', 3.2, -0.422, SOL + 0.232), ('boites-vives', 2.8, -0.9, SOL + 0.692), ('pyjama-raye', 4.2, -0.6, SOL, -8), ('table', 2.0, -1.9, SOL), ('ecrin-calecon', 2.2, -1.7, TABLE + 0.012), ('caisse', 7.0, -1.76, C + 0.012), ('sachets-carton', 7.6, -1.78, C + 0.012), *sur('socle-nuit', 'calecon-tomate', 6.9, -0.5), ('rateau', 8.4, -0.65, SOL), ('cloche-marine', 2.2, -1.7, 2.15), ('cloche-marine', 7.2, -1.7, 2.15), ('cadre-calecon', 9.52, -1.0, 1.85, -90)])}
