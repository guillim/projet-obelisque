"""T1062 (docs/lieux/devantures-hd.md, « La maroquinerie ») : le dedans des maisons de sacs, des bagagistes et des selliers, sans nom ni motif de maison.

Même contrat que `metier_boulangerie.py` : un atlas, des pièces à taille réelle (`PIECES`), une salle dessinée à l'adresse (`salle`), une boutique modèle (`modele`).
Trois styles sortent du même atlas : 'sacs' (niches éclairées, travertin), 'bagages' (rayonnages de valises, parquet), 'malles' (l'atelier du sellier, vert sombre)."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
from devanture_pres import Atelier, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_restaurant import tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'maroquinerie', 9.6, 3.0, 2.95, 0.6, (1.06, 1.0, 0.9)      # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.0) for s in (1.1, 3.4, 5.8, 8.4)] + [(s, -1.7, 2.6, 1.05) for s in (1.4, 3.8, 6.2, 8.2)] + [(s, -2.5, 2.6, 0.9) for s in (0.9, 3.2, 5.6, 8.6)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'sacs': dict(mur=(0.0, 2.9), ton='c-sable', bas='c-sable', sol='travertin', bois='laiton'), 'bagages': dict(mur=(2.9, 5.7), ton='c-brume', bas='c-petrole', sol='parquet', bois='noyer'), 'malles': dict(mur=(5.7, 8.28), ton='c-ivoire', bas='noyer', sol='parquet', bois='noyer')}
CAISSE, HAUTEUR = 0.98, HAUT - SOL
C, FOND = SOL + CAISSE, -PROF + 0.02                                                # le dessus du comptoir ; `d` d'une pièce de mur
TABLE, B1, B2, B3 = SOL + 0.76, SOL + 0.24, SOL + 0.48, SOL + 0.78                  # le dessus de la table, des trois blocs

MATIERES = {
    'noyer': ((122, 78, 50), 'bois', 0.26, 0.55, 0.0, 5), 'parquet': ((188, 142, 96), 'bois', 0.2, 0.6, 0.0, 4), 'travertin': ((214, 200, 176), 'pierre', 0.16, 0.6, 0.0, 6), 'fauve': ((176, 104, 56), 'croute', 0.12, 0.45, 0.0, 9),
    'cuir-noir': ((42, 38, 40), 'croute', 0.16, 0.4, 0.0, 8), 'cuir-vin': ((112, 34, 44), 'croute', 0.14, 0.42, 0.0, 7), 'tresse': ((198, 146, 92), 'tresse', 0.2, 0.7, 0.0, 11), 'laiton': ((204, 160, 92), 'brosse', 0.12, 0.5, 0.55, 3)}
COULEURS = {
    'lumiere': (255, 248, 232), 'c-noir': (34, 32, 34), 'c-blanc': (244, 241, 234), 'c-ivoire': (232, 222, 202), 'c-sable': (216, 198, 172), 'c-brume': (206, 212, 210), 'c-petrole': (38, 74, 84), 'c-foret': (38, 64, 50),
    'c-vert': (52, 96, 72, 0.4), 'c-olive': (112, 112, 68, 0.45), 'c-bleu': (44, 70, 116, 0.4), 'c-ciel': (140, 176, 200, 0.4), 'c-moutarde': (212, 156, 52, 0.45), 'c-rose': (218, 150, 146, 0.45), 'c-brique': (180, 80, 52, 0.45), 'c-creme': (238, 226, 204, 0.45),
    'c-argile': (190, 122, 92), 'c-taupe': (138, 116, 100, 0.45), 'c-chocolat': (74, 46, 34, 0.4), 'c-piqure': (240, 216, 170), 'c-gris': (142, 144, 146), 'c-acier': (186, 190, 194, 0.3), 'c-coque': (196, 202, 206, 0.35), 'c-kraft': (196, 160, 114),
    'c-ombre': (58, 44, 36), 'c-toile': (168, 146, 110), 'c-corail': (222, 104, 80, 0.45), 'c-lilas': (170, 152, 186, 0.45), 'c-feuille': (72, 112, 64), 'c-terre': (190, 112, 78), 'c-doublure': (150, 104, 76), 'c-marine': (30, 42, 66, 0.4)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 608, 576), (608, 256, 704, 576)))
CUIRS = ((176, 104, 56), (42, 38, 40), (112, 34, 44), (52, 96, 72), (238, 226, 204), (212, 156, 52), (44, 70, 116), (180, 80, 52), (138, 116, 100), (218, 150, 146))


# ---------------------------------------------------------------- le mur du fond
def _sac(p, R, m, y, l, h, c, forme):
    """Un sac peint, posé en `y` : corps, rabat piqué, fermoir, anse. `forme` : 0 rabat, 1 cabas, 2 seau, 3 demi-lune, 4 polochon."""
    z, X, Y = p._zone(m - l * 0.7, m + l * 0.7, y, y + h * 2.1)
    if X is None: return
    u, v = (X - m) / (l / 2), (Y - y) / h; sombre = tuple(q * 0.62 for q in c); fil = tuple(min(255, q * 1.35 + 28) for q in c); or_ = (214, 172, 96)
    if forme in (0, 4): a = np.abs(np.hypot(u * 1.25, (v - 0.9) * 1.15) - 0.8) < 0.06; a &= v > 0.9
    elif forme == 2: a = (np.abs(np.abs(u) - 0.55 * np.sqrt(np.clip(1 - ((v - 0.9) / 1.1) ** 2, 0, 1))) < 0.06) & (v > 0.9)
    elif forme == 3: a = (np.abs(np.hypot(u, (v - 0.55) * 0.85) - 0.92) < 0.06) & (v > 0.55)
    else: a = (np.abs(np.hypot(u * 1.9, (v - 0.95) * 1.5) - 0.9) < 0.1) & (v > 0.95)
    p._poser(z, a, np.full(X.shape, 0.05), sombre); w = (0.9 + 0.1 * (1 - v)) if forme == 0 else (0.86 + 0.14 * v) if forme == 1 else (1.0 - 0.28 * v) if forme == 2 else 1.0
    if forme == 3: corps = (np.hypot(u, (v - 1.0) * 1.0) < 1) & (v < 0.72 + 0.4 * u * u)
    elif forme == 4: corps = (np.abs(u) ** 5 + np.abs(2 * v - 1) ** 2.6) < 1
    else: corps = (np.abs(u) < w) & (v < 1) & ((np.maximum(np.abs(u) / w - 0.86, 0) / 0.14) ** 2 + (np.maximum(0.14 - v, 0) / 0.14) ** 2 < 1.0)
    p._poser(z, corps, 0.075 + 0.035 * np.sqrt(np.clip(1 - u * u * 0.9, 0, 1)), c)
    if forme == 0: b = 0.4 + 0.12 * np.abs(u) ** 3; p._poser(z, corps & (v > b), np.full(X.shape, 0.125), tuple(q * 1.08 for q in c)); p._poser(z, corps & (np.abs(v - b - 0.05) < 0.018), np.full(X.shape, 0.126), fil); p._poser(z, (np.abs(u) < 0.1) & (np.abs(v - 0.42) < 0.09), np.full(X.shape, 0.14), or_)
    if forme == 1: p._poser(z, corps & (np.abs(v - 0.86) < 0.02), np.full(X.shape, 0.12), fil); [p._poser(z, corps & (np.abs(np.abs(u) - 0.45) < 0.05) & (v > 0.62), np.full(X.shape, 0.125), sombre)]
    if forme == 2: p._poser(z, corps & (np.abs(v - 0.8) < 0.035), np.full(X.shape, 0.12), fil); p._poser(z, corps & (v > 0.84) & (np.sin(u * 26) > 0.2), np.full(X.shape, 0.09), sombre)
    if forme == 4: [p._poser(z, corps & (np.abs(np.abs(u) - 0.48) < 0.05), np.full(X.shape, 0.125), sombre)]
def _niche(p, x0, x1, y0, y1, c, bord, force=1.0, e=0.09):
    """Une niche éclairée par le haut : cadre saillant, fond dégradé, l'ombre du linteau."""
    p.boite(x0 - 0.022, x1 + 0.022, y0 - 0.022, y1 + 0.022, e, bord); z, X, Y = p._zone(x0, x1, y0, y1); t = (Y - y0) / (y1 - y0); p.e[z] = 0; m = (x0 + x1) / 2
    p.c[z] = lin(c) * (force * (0.62 + 0.75 * np.exp(-((1 - t) / 0.45) ** 2) * (0.75 + 0.25 * np.exp(-((X - m) / (0.5 * (x1 - x0))) ** 2))))[..., None]
def _valise(p, R, x, y, l, h, c, cuir=False):
    """Une valise peinte de face : coque à côtes, roulettes, poignée ; `cuir` : la valise à l'ancienne, coins et courroies."""
    if cuir:
        p.boite(x, x + l, y, y + h, 0.12, c); p.boite(x, x + l, y + h * 0.68, y + h * 0.71, 0.121, tuple(q * 0.45 for q in c)); b = tuple(q * 0.55 for q in c)
        [p.boite(x + l * a - 0.014, x + l * a + 0.014, y, y + h, 0.13, b) or p.boite(x + l * a - 0.018, x + l * a + 0.018, y + h * 0.55, y + h * 0.63, 0.135, (214, 172, 96)) for a in (0.24, 0.76)]; [p.boite(x + a, x + a + 0.045, y + d, y + d + 0.045, 0.128, b) for a in (0, l - 0.045) for d in (0, h - 0.045)]
        z, X, Y = p._zone(x, x + l, y + h, y + h + 0.06); p._poser(z, np.abs(np.hypot((X - x - l / 2) / 0.07, (Y - y - h) / 0.04) - 0.85) < 0.18, np.full(X.shape, 0.1), b); return
    [p.boite(x + l * a - 0.02, x + l * a + 0.02, y, y + 0.045, 0.1, (40, 40, 42)) for a in (0.14, 0.86)]; z, X, Y = p._zone(x, x + l, y + 0.03, y + h); u, v = 2 * (X - x) / l - 1, 2 * (Y - y - 0.03) / (h - 0.03) - 1
    p._poser(z, np.abs(u) ** 7 + np.abs(v) ** 9 < 1, 0.12 + 0.012 * np.sin(u * 15), c); p.boite(x + l * 0.36, x + l * 0.64, y + h - 0.075, y + h - 0.05, 0.15, (40, 40, 42)); p.boite(x + l * 0.3, x + l * 0.7, y + h + 0.16, y + h + 0.185, 0.1, (60, 60, 62)); [p.boite(x + l * a - 0.006, x + l * a + 0.006, y + h, y + h + 0.17, 0.09, (176, 180, 184)) for a in (0.33, 0.67)]
def _malle(p, R, x, y, l, h, c, lattes=(92, 58, 38)):
    """Une malle peinte : toile, lattes, cornières et serrure de laiton."""
    p.boite(x, x + l, y, y + h, 0.13, c); [p.boite(x, x + l, y + h * a - 0.014, y + h * a + 0.014, 0.142, lattes) for a in (0.24, 0.6)]; p.boite(x, x + l, y + h * 0.77, y + h * 0.79, 0.12, tuple(q * 0.4 for q in c)); o = (200, 156, 84)
    for a, b, d, e in ((0, l, 0, 0.022), (0, l, h - 0.022, h), (0, 0.022, 0, h), (l - 0.022, l, 0, h)): p.boite(x + a, x + b, y + d, y + e, 0.145, lattes)
    [p.boite(x + a, x + a + 0.055, y + d, y + d + 0.055, 0.15, o) for a in (0, l - 0.055) for d in (0, h - 0.055)]; p.boite(x + l / 2 - 0.035, x + l / 2 + 0.035, y + h * 0.66, y + h * 0.86, 0.155, o); p.boule(x + l / 2, y + h * 0.73, 0.01, 0.014, 0.156, (50, 36, 24)); [p.boite(x + l * a - 0.02, x + l * a + 0.02, y + h * 0.7, y + h * 0.84, 0.15, o) for a in (0.2, 0.8)]


def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (216, 198, 172)); R = random.Random(17); p.c *= (1 + 0.04 * bruit(p.h, p.w, (24, 34), 5))[..., None]; laiton = (206, 162, 92)
    # 1. la maison de sacs : un mur de plâtre sable, neuf niches de tailles inégales, le rayon des petites pièces, un cordon de laiton
    p.boite(0, 2.9, 0, 0.09, 0.03, laiton); q = 0
    for x0, x1, rangs in ((0.14, 1.2, ((0.5, 0.86), (0.98, 1.38), (1.5, 1.9), (2.02, 2.42))), (1.36, 1.86, ((0.5, 1.12), (1.24, 1.82), (1.94, 2.42))), (2.02, 2.78, ((0.98, 1.38), (1.5, 1.9), (2.02, 2.42)))):
        for y0, y1 in rangs:
            _niche(p, x0, x1, y0, y1, (226, 206, 174), laiton, 1.12); n = 3 if x1 - x0 > 1 else 1 if x1 - x0 < 0.6 else 2
            for k in range(n):
                q += 1; w = (x1 - x0) / n; f = (0, 2, 1, 0, 3, 4, 0, 1, 2, 3)[q % 10]; l = min(w * 0.72, 0.32) * R.uniform(0.86, 1.0); h = l * (0.72, 0.8, 0.95, 0.75, 0.6)[f]; h = min(h, (y1 - y0) * 0.56)
                if n > 1 and q % 7 == 3: p.boite(x0 + w * k + 0.06, x0 + w * (k + 1) - 0.06, y0, y0 + 0.09, 0.06, (190, 122, 92)); _sac(p, R, x0 + w * (k + 0.5), y0 + 0.09, l * 0.75, h * 0.72, CUIRS[(q * 3) % 10], f)
                else: _sac(p, R, x0 + w * (k + 0.5) + R.uniform(-0.02, 0.02), y0, l, h, CUIRS[(q * 3) % 10], f)
    for k in range(3): p.boite(2.02, 2.78, 0.16 + 0.24 * k, 0.38 + 0.24 * k, 0.06, (196, 172, 140)); p.boite(2.34, 2.46, 0.29 + 0.24 * k, 0.305 + 0.24 * k, 0.09, laiton)
    # 2. le bagagiste : trois hauteurs de valises entre des montants noirs, des sacs de voyage au-dessus, les sacs à dos pendus
    p.boite(2.9, 5.7, 0, 2.85, 0.0, (206, 212, 210)); p.boite(2.9, 5.7, 0, 0.12, 0.04, (122, 78, 50)); z, X, Y = p._zone(2.98, 4.86, 0.12, 2.5); p.c[z] = lin((92, 122, 126)) * (0.8 + 0.3 * np.exp(-((Y - 2.0) / 0.7) ** 2))[..., None]
    for y in (0.2, 0.98, 1.72): p.boite(2.98, 4.86, y - 0.05, y, 0.17, (140, 92, 58))
    p.boite(2.96, 4.88, 2.5, 2.56, 0.18, (140, 92, 58)); [p.boite(x - 0.018, x + 0.018, 0, 2.52, 0.18, (44, 42, 42)) for x in (2.98, 3.92, 4.86)]; coques = ((196, 202, 206), (44, 70, 116), (212, 156, 52), (180, 80, 52), (52, 96, 72), (42, 42, 46), (218, 150, 146))
    for a, l in ((3.03, ((0.34, 0.6, 1), (0.28, 0.5, 1), (0.22, 0.42, 1))), (3.97, ((0.24, 0.44, 5), (0.24, 0.44, 5), (0.32, 0.56, 3)))):
        x = a
        for w, h, c in l: _valise(p, R, x, 0.2, w, h, coques[c]); x += w + 0.025
    for a, l in ((3.03, ((0.3, 0.52, 2), (0.24, 0.44, 0), (0.24, 0.44, 0))), (3.99, ((0.24, 0.42, 6), (0.24, 0.42, 4), (0.3, 0.5, 4)))):
        x = a
        for w, h, c in l: _valise(p, R, x, 0.98, w, h, coques[c]); x += w + 0.03
    [_sac(p, R, x, 1.72, l, h, c, 4) for x, l, h, c in ((3.22, 0.42, 0.24, (176, 104, 56)), (3.67, 0.4, 0.22, (112, 112, 68)), (4.4, 0.6, 0.3, (74, 46, 34)))]
    p.boite(4.98, 5.62, 0.98, 2.42, 0.03, (38, 74, 84)); p.boite(4.98, 5.62, 0.12, 0.9, 0.05, (122, 78, 50)); [p.boite(5.0, 5.6, a, a + 0.22, 0.07, (140, 92, 58)) or p.boite(5.25, 5.35, a + 0.1, a + 0.115, 0.09, laiton) for a in (0.15, 0.4, 0.65)]
    for x, y, c in ((5.15, 1.82, (176, 104, 56)), (5.45, 1.76, (44, 70, 116)), (5.15, 1.14, (112, 112, 68)), (5.45, 1.08, (42, 42, 46))):     # un sac à dos pendu : corps rond, rabat, poche, courroies
        z, X, Y = p._zone(x - 0.13, x + 0.13, y, y + 0.42); u, v = (X - x) / 0.125, (Y - y) / 0.36; b = np.abs(u) ** 4 + np.abs(2 * v - 1) ** 5 < 1; p._poser(z, b, 0.08 + 0.06 * np.sqrt(np.clip(1 - u * u, 0, 1)), c); p._poser(z, b & (v > 0.56 + 0.06 * u * u), np.full(X.shape, 0.15), tuple(q * 1.12 for q in c)); p._poser(z, b & (np.abs(u) < 0.62) & (v < 0.42) & (v > 0.08), np.full(X.shape, 0.15), tuple(q * 0.85 for q in c)); [p.boite(x + g * 0.05 - 0.008, x + g * 0.05 + 0.008, y + 0.13, y + 0.27, 0.16, (214, 180, 120)) for g in (-1, 1)]; p.boite(x - 0.012, x + 0.012, y + 0.36, y + 0.43, 0.08, (60, 44, 34))
    # 3. le sellier : malles empilées sur leurs rayons, cuirs roulés en casiers, l'outillage à son râtelier
    p.boite(5.7, 8.28, 0, 2.85, 0.0, (44, 72, 58)); p.boite(5.7, 8.28, 0, 0.12, 0.04, (92, 58, 38)); p.boite(5.74, 7.12, 2.42, 2.5, 0.2, (122, 78, 50)); [p.boite(x, x + 0.045, 0, 2.44, 0.2, (122, 78, 50)) for x in (5.72, 7.1)]
    for y in (0.16, 0.98, 1.74): p.boite(5.74, 7.12, y - 0.05, y, 0.19, (122, 78, 50))
    _malle(p, R, 5.8, 0.16, 0.76, 0.42, (168, 146, 110)); _malle(p, R, 5.86, 0.585, 0.62, 0.28, (74, 46, 34), (176, 104, 56)); _malle(p, R, 6.6, 0.16, 0.46, 0.6, (150, 60, 46))
    _malle(p, R, 5.8, 0.98, 0.56, 0.36, (52, 84, 68)); _valise(p, R, 6.42, 0.98, 0.6, 0.3, (176, 104, 56), True); _valise(p, R, 6.48, 1.29, 0.48, 0.24, (112, 34, 44), True)
    p.tour(5.98, 1.74, [(0, 0.17), (0.17, 0.17), (0.171, 0.1785), (0.24, 0.1785)], 0.05, (238, 226, 204)); p.tour(5.99, 1.99, [(0, 0.14), (0.13, 0.14), (0.131, 0.15), (0.19, 0.15)], 0.05, (190, 122, 92)); _malle(p, R, 6.24, 1.74, 0.8, 0.4, (168, 146, 110))
    for j in range(3):                                                              # les cuirs roulés, vus par le bout
        for k in range(5): x, y = 7.3 + 0.2 * k + (0.02 if j % 2 else 0), 0.24 + 0.21 * j; c = teinte(R, CUIRS[(3 * j + 2 * k) % 9], 0.06); p.boite(x - 0.1, x + 0.1, y - 0.105, y + 0.105, 0.0, (52, 34, 26)); p.boule(x, y, 0.088, 0.088, 0.06, c); [p.boule(x, y, 0.088 * f, 0.088 * f, 0.12 + 0.02 * (1 - f), tuple(q * g for q in c)) for f, g in ((0.72, 0.5), (0.64, 1.1), (0.4, 0.5), (0.32, 1.1))]
    p.boite(7.2, 8.22, 0.12, 0.135, 0.12, (122, 78, 50)); p.boite(7.2, 8.22, 0.77, 0.82, 0.2, (140, 92, 58)); p.boite(7.22, 8.2, 1.02, 2.3, 0.04, (150, 104, 66)); [p.boite(7.22, 8.2, y, y + 0.03, 0.09, (74, 46, 34)) for y in (1.36, 1.98)]
    for k in range(9):                                                              # alênes, couteaux, maillets, compas
        x = 7.31 + 0.1 * k; h = R.uniform(0.09, 0.13); p.tour(x, 2.0, [(0, 0.012), (h * 0.5, 0.019), (h, 0.013)], 0.07, ((186, 120, 70), (122, 34, 44), (52, 40, 34))[k % 3]); p.boite(x - 0.005, x + 0.005, 2.0 - R.uniform(0.09, 0.16), 2.0, 0.08, (186, 190, 194))
    for x, c in ((7.4, (212, 156, 52)), (7.52, (180, 80, 52)), (7.64, (52, 96, 72)), (7.76, (44, 70, 116)), (7.88, (238, 226, 204)), (8.0, (112, 34, 44))): p.boite(x - 0.034, x + 0.034, 1.39, 1.4, 0.1, (150, 104, 66)); p.boite(x - 0.04, x + 0.04, 1.48, 1.49, 0.1, (150, 104, 66)); p.tour(x, 1.4, [(0, 0.032), (0.08, 0.032)], 0.05, c)
    [p.boite(x, x + 0.028, 1.6, 1.92, 0.07, c) or p.boite(x - 0.006, x + 0.034, 1.88, 1.93, 0.09, laiton) for x, c in ((7.36, (176, 104, 56)), (7.44, (42, 38, 40)), (7.52, (112, 34, 44)))]; z, X, Y = p._zone(7.66, 8.14, 1.56, 1.94); p.boite(7.68, 8.12, 1.58, 1.92, 0.06, (214, 160, 104)); [p._poser(z, np.abs(np.hypot((X - 7.9) / a, (Y - 1.72) / b) - 1) < 0.07, np.full(X.shape, 0.061), (110, 66, 40)) for a, b in ((0.17, 0.11), (0.09, 0.05))]      # le patron tracé sur la peau
    def lampe(X, Y): return 0.8 + 0.4 * np.exp(-((Y - 1.8) / 0.9) ** 2) * (0.86 + 0.14 * np.cos((X - 0.7) * 2 * math.pi / 1.4)) + np.where(X > 5.7, 0.16, np.where(X > 2.9, 0.06, 0.0))
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : le patron, le voyage, la couture sellier
def _patron(d, w, h):
    d.rectangle([0, 0, w, h], fill=(236, 226, 206)); n = (92, 58, 40)
    for q, f in (([(0.16, 0.5), (0.84, 0.5), (0.9, 0.86), (0.1, 0.86)], (190, 122, 92)), ([(0.2, 0.12), (0.8, 0.12), (0.76, 0.32), (0.62, 0.42), (0.38, 0.42), (0.24, 0.32)], (176, 104, 56))):
        P = [(w * x, h * y) for x, y in q]; d.polygon(P, fill=f); m = (sum(x for x, _ in P) / len(P), sum(y for _, y in P) / len(P)); I = [(m[0] + (x - m[0]) * 0.88, m[1] + (y - m[1]) * 0.84) for x, y in P]
        for (x0, y0), (x1, y1) in zip(I, I[1:] + I[:1]): r = max(1, int(math.hypot(x1 - x0, y1 - y0) / (w * 0.05))); [d.line([(x0 + (x1 - x0) * (k + 0.2) / r, y0 + (y1 - y0) * (k + 0.2) / r), (x0 + (x1 - x0) * (k + 0.75) / r, y0 + (y1 - y0) * (k + 0.75) / r)], fill=(248, 232, 196), width=max(2, int(w * 0.012))) for k in range(r)]
    d.ellipse([w * 0.46, h * 0.3, w * 0.54, h * 0.36], fill=(214, 172, 96)); d.line([(w * 0.08, h * 0.93), (w * 0.92, h * 0.93)], fill=n, width=int(w * 0.01)); [d.line([(w * (0.08 + 0.07 * k), h * 0.93), (w * (0.08 + 0.07 * k), h * (0.915 if k % 2 else 0.9))], fill=n, width=max(1, int(w * 0.008))) for k in range(13)]
def _voyage(d, w, h):
    """Un soleil, des collines, un train qui passe : le départ, sans mot."""
    for k in range(40): t = k / 39; d.rectangle([0, h * k / 40, w, h * (k + 1) / 40 + 1], fill=tuple(int(a + (b - a) * t) for a, b in zip((232, 150, 96), (248, 220, 170))))
    d.ellipse([w * 0.52, h * 0.12, w * 0.9, h * 0.41], fill=(250, 236, 196)); d.polygon([(0, h * 0.5), (w * 0.3, h * 0.34), (w * 0.62, h * 0.52), (w * 0.8, h * 0.42), (w, h * 0.5), (w, h), (0, h)], fill=(120, 136, 128)); d.polygon([(0, h * 0.62), (w * 0.4, h * 0.52), (w, h * 0.64), (w, h), (0, h)], fill=(70, 102, 98)); d.rectangle([0, h * 0.72, w, h], fill=(38, 74, 84))
    for k in range(7): x = w * (0.02 + 0.15 * k); d.rectangle([x, h * 0.72, x + w * 0.03, h * 0.86], fill=(206, 190, 160))
    d.rectangle([0, h * 0.7, w, h * 0.735], fill=(206, 190, 160)); d.rounded_rectangle([w * 0.1, h * 0.61, w * 0.88, h * 0.7], radius=int(w * 0.04), fill=(180, 60, 48)); [d.rectangle([w * (0.16 + 0.11 * k), h * 0.63, w * (0.23 + 0.11 * k), h * 0.662], fill=(252, 232, 180)) for k in range(6)]; d.rectangle([w * 0.1, h * 0.675, w * 0.88, h * 0.682], fill=(244, 226, 190))
def _couture(d, w, h):
    """Le point sellier en gros plan : un cuir vert, deux aiguilles, le fil de lin."""
    d.rectangle([0, 0, w, h], fill=(52, 88, 70)); d.polygon([(0, 0), (w * 0.62, 0), (w * 0.44, h), (0, h)], fill=(186, 112, 62)); d.line([(w * 0.62, 0), (w * 0.44, h)], fill=(120, 68, 38), width=int(w * 0.02))
    for k in range(11): y = h * (0.03 + 0.09 * k); x = w * (0.545 - 0.18 * y / h); d.line([(x - w * 0.012, y), (x + w * 0.012, y + h * 0.052)], fill=(250, 234, 200), width=int(w * 0.03))
    d.arc([w * 0.36, h * 0.3, w * 0.98, h * 0.78], 200, 60, fill=(250, 234, 200), width=int(w * 0.016)); d.line([(w * 0.8, h * 0.76), (w * 0.62, h * 0.94)], fill=(214, 218, 220), width=int(w * 0.024)); d.line([(w * 0.1, h * 0.2), (w * 0.36, h * 0.34)], fill=(214, 218, 220), width=int(w * 0.024))
AFFICHES = {'patron': _patron, 'voyage': _voyage, 'couture': _couture}
def _toile_malle(d, w, h):
    """La toile d'une malle : de larges raies ton sur ton et leur filet, à personne."""
    d.rectangle([0, 0, w, h], fill=(176, 152, 114)); n = 9
    for k in range(n): x = w * k / n; d.rectangle([x, 0, x + w * 0.5 / n, h], fill=(150, 122, 86)); d.rectangle([x + w * 0.7 / n, 0, x + w * 0.76 / n, h], fill=(206, 184, 146))


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(4)
    CA._colonnes(Q, 'parquet', [z for k in range(7) for c in [teinte(R, (244, 238, 230), 0.09)] for z in ((72 * k, 72 * (k + 1), c), (72 * k, 72 * k + 2, (186, 158, 130)))]); CA._colonnes(Q, 'travertin', [z for k in range(5) for c in [teinte(R, (250, 248, 244), 0.03)] for z in ((100 * k, 100 * (k + 1), c), (100 * k, 100 * k + 1, (206, 196, 178)))]); _mur(Q)
    for n, f in AFFICHES.items(): Q.tuile(n, feuille(94, 124, (244, 240, 230), f) * 1.15, 0.7)
    Q.tuile('rayures', feuille(94, 62, (172, 148, 110), _toile_malle) * 1.05, 0.6)


# ---------------------------------------------------------------- les outils de forme
def loft(A, S, m, n=12, c=3.2, demi=True, axe='z', haut=None, k=None):
    """Un corps souple : des anneaux arrondis empilés, `S` [(hauteur, demi-largeur, demi-profondeur, avancée)] ; `c` : 2 rond, 6 presque carré ; `demi` : le dos, que la rue ne voit pas, n'est pas dessiné ; `axe='s'` : couché."""
    e = 2 / c; T = [(math.pi * (i / n) if demi else 2 * math.pi * i / n) for i in range(n + 1)]; g = lambda v, p: math.copysign(abs(v) ** p, v)
    def pt(t, s): x, y = s[1] * g(math.cos(t), e), (s[3] if len(s) > 3 else 0) + s[2] * g(math.sin(t), e); return (x, y, s[0]) if axe == 'z' else (s[0], y, x + max(q[1] for q in S))
    def nr(t, s, p): v = np.array((g(math.cos(t), 2 - e) / max(s[1], 0.01), g(math.sin(t), 2 - e) / max(s[2], 0.01))); v = v / np.linalg.norm(v); return (v[0], v[1], p) if axe == 'z' else (p, v[1], v[0])
    P = [(a[2] - b[2] + a[1] - b[1]) / 2 / max(1e-3, b[0] - a[0]) for a, b in zip(S, S[1:])]; lis = [P[0]] + [(a + b) / 2 for a, b in zip(P, P[1:])] + [P[-1]]; lis = [max(-1.5, min(1.5, v)) for v in lis]
    for i, (a, b) in enumerate(zip(S, S[1:])):
        for t, w in zip(T, T[1:]):
            N = [nr(t, a, lis[i]), nr(w, a, lis[i]), nr(w, b, lis[i + 1]), nr(t, b, lis[i + 1])]; Q = [pt(t, a), pt(w, a), pt(w, b), pt(t, b)]; r = max(S[0][1], S[-1][1], 0.05); A.face(Q, m, np.mean(N, 0), normales=N, k=k, u=[t * r, w * r, w * r, t * r] if A.mat[m][3] else None)
    if haut:
        s = S[-1]; w = s[1] * 0.96; y = s[3] if len(s) > 3 else 0
        A.face([(-w, y - s[2] * (0.0 if demi else 0.9), s[0] - 0.004), (w, y - s[2] * (0.0 if demi else 0.9), s[0] - 0.004), (w * 0.9, y + s[2] * 0.95, s[0] - 0.004), (-w * 0.9, y + s[2] * 0.95, s[0] - 0.004)], haut, (0, 0, 1))
def anse(A, w, z, h, y, m, r=0.007, n=7, q=3, penche=0.0):
    """Une anse en arceau, de -w à w, au-dessus de `z`."""
    tube(A, [(-w * math.cos(math.pi * k / n), y + penche * math.sin(math.pi * k / n), z + h * math.sin(math.pi * k / n) ** 0.75) for k in range(n + 1)], r, m, q)
def rabat(A, w, z0, z1, y, m, fil='c-piqure', creux=0.35, ventre=0.012, n=8, coin=0.05, fuite=0.024):
    """Le rabat d'un sac, bombé, aux coins arrondis, sa piqûre et son épaisseur."""
    X = [-w + 2 * w * k / n for k in range(n + 1)]; bas = lambda x: z0 + coin * max(0, (abs(x) / w - creux) / (1 - creux)) ** 2.4; av = lambda x: y + ventre * (1 - (x / w) ** 2) - fuite * (abs(x) / w) ** 6
    for a, b in zip(X, X[1:]):
        za, zb = bas(a), bas(b); N = [(x / w * 0.35, 1, v) for x, v in ((a, -0.05), (b, -0.05), (b, 0.25), (a, 0.25))]
        A.face([(a, av(a), za), (b, av(b), zb), (b, av(b) - 0.006, z1), (a, av(a) - 0.006, z1)], m, (0, 1, 0.1), normales=N); A.face([(a, av(a), za), (b, av(b), zb), (b, av(b) - 0.012, zb), (a, av(a) - 0.012, za)], m, (0, 0.2, -1))
        A.face([(a * 0.93, av(a) + 0.0015, za + 0.013), (b * 0.93, av(b) + 0.0015, zb + 0.013), (b * 0.93, av(b) + 0.0015, zb + 0.017), (a * 0.93, av(a) + 0.0015, za + 0.017)], fil, (0, 1, 0))
def boucle(A, x, z, y, w=0.016, m='laiton'): A.bloc(x - w, x + w, y - 0.004, y + 0.005, z - w * 0.8, z + w * 0.8, m, 'fgdh')


# ---------------------------------------------------------------- les sacs : chacun sa coupe, vus de la rue
def sac_rabat(m, l=0.28, h=0.19, chaine=True, fil='c-piqure'):
    """Le sac à rabat : corps gonflé, rabat piqué, fermoir, chaîne ou courroie d'épaule."""
    def f(A):
        w = l / 2; loft(A, [(0, w * 0.94, 0.042), (0.015, w, 0.052), (h * 0.55, w * 1.01, 0.056), (h - 0.012, w * 0.95, 0.044), (h, w * 0.9, 0.034)], m, 10, 4.2, haut=m); rabat(A, w * 0.985, h * 0.36, h - 0.002, 0.057, m, fil); A.bloc(-0.017, 0.017, 0.064, 0.076, h * 0.34, h * 0.34 + 0.03, 'laiton', 'fgdhb')
        anse(A, w * 0.82, h - 0.03, 0.27 if chaine else 0.14, 0.0, 'laiton' if chaine else m, 0.0055 if chaine else 0.009, 8, 3, -0.03); [boucle(A, g * w * 0.82, h - 0.02, 0.022, 0.01) for g in (-1, 1)]
    return f
def cabas(m, bord, l=0.36, h=0.27):
    """Le cabas : évasé, bord franc, deux anses, une étiquette de cuir pendue."""
    def f(A):
        w = l / 2; loft(A, [(0, w * 0.8, 0.062), (0.012, w * 0.84, 0.07), (h * 0.5, w * 0.93, 0.064), (h, w, 0.05)], m, 10, 4.6, haut='c-ombre')
        for y, r in ((0.052, 1), (-0.03, 0.9)): anse(A, w * 0.42, h - 0.05, 0.19 * r, y, bord, 0.0075, 8, 4, -0.012)
        [A.pan(g * w * 0.42 - 0.012, g * w * 0.42 + 0.012, h - 0.075, h - 0.035, 0.066 if g else 0, bord) for g in (-1, 1)]; tube(A, [(w * 0.42, 0.06, h - 0.02), (w * 0.44, 0.074, h - 0.09)], 0.003, bord, 3); A.bloc(w * 0.44 - 0.018, w * 0.44 + 0.018, 0.07, 0.076, h - 0.15, h - 0.09, bord, 'fgdhb')
    return f
def seau(m, bord, h=0.25):
    """Le seau : fond rond, bouche froncée par un cordon, courroie d'épaule."""
    def f(A):
        loft(A, [(0, 0.105, 0.09), (0.012, 0.115, 0.1), (h * 0.55, 0.122, 0.105), (h * 0.8, 0.108, 0.092)], m, 10, 2.3); A.tour(0, 0, 0, [(0.119, 0), (0.121, 0.03)], bord, 14, None, True); n = 14
        for k in range(n):
            a, b = math.pi * k / n, math.pi * (k + 1) / n; r, s = (1.1, 0.9) if k % 2 else (0.9, 1.1); q = lambda t, f_, z: (0.108 * f_ * math.cos(t), 0.092 * f_ * math.sin(t), z); A.face([q(a, 1, h * 0.8), q(b, 1, h * 0.8), q(b, s, h), q(a, r, h)], m, (math.cos((a + b) / 2), math.sin((a + b) / 2), 0.1))
        A.plat(-0.09, 0.09, 0, 0.07, h - 0.02, 'c-ombre'); tube(A, [(0.11 * math.cos(math.pi * k / 6), 0.096 * math.sin(math.pi * k / 6), h * 0.81) for k in range(7)], 0.0055, bord, 3); [tube(A, [(x, 0.094, h * 0.81), (x * 2.2, 0.112, h * 0.6), (x * 2.4, 0.113, h * 0.42)], 0.0045, bord, 3) for x in (-0.012, 0.014)]; [A.fuseau((x, 0.113, h * 0.43), (x, 0.113, h * 0.32), 0.011, bord, 5, 1, 1, 0.8) for x in (-0.029, 0.034)]
        anse(A, 0.105, h * 0.78, 0.24, -0.01, bord, 0.008, 8, 3)
    return f
def demi_lune(m, l=0.36):
    """La demi-lune : un croissant souple, la bretelle courte sur l'épaule."""
    def f(A):
        w = l / 2; n = 12; X = [-math.cos(math.pi * k / n) * w for k in range(n + 1)]; bas = lambda x: 0.19 - 0.19 * math.sqrt(max(0, 1 - (x / w) ** 2)) + 0.0; hau = lambda x: 0.172 + 0.05 * (abs(x) / w) ** 2; v = lambda x: math.sqrt(max(0.03, 1 - (x / w) ** 2))
        for a, b in zip(X, X[1:]):
            R = [(0.0, 0.012, -0.8), (0.3, 0.052, -0.35), (0.72, 0.054, 0.2), (1.0, 0.02, 0.9)]; pt = lambda x, q: (x, q[1] * v(x), bas(x) + (hau(x) - bas(x)) * q[0])
            for p, q in zip(R, R[1:]): A.face([pt(a, p), pt(b, p), pt(b, q), pt(a, q)], m, (0, 1, 0), normales=[(x / w * 0.7, 1, s[2]) for x, s in ((a, p), (b, p), (b, q), (a, q))], u=[a + w, b + w, b + w, a + w] if A.mat[m][3] else None)
        tube(A, [(x, 0.018 * v(x), hau(x)) for x in X[1:-1:2]], 0.004, 'laiton', 3); anse(A, w * 0.94, 0.2, 0.15, 0.0, m, 0.011, 8, 4); [A.tour(g * w * 0.97, 0, 0.19, [(0.013, 0), (0.013, 0.022)], 'laiton', 6) for g in (-1, 1)]
    return f
def cartable(m, bord, l=0.4, h=0.29):
    """Le porte-documents : rabat à mi-hauteur, deux pattes à boucle, poignée."""
    def f(A):
        w = l / 2; loft(A, [(0, w * 0.98, 0.05), (0.01, w, 0.056), (h - 0.012, w, 0.05), (h, w * 0.97, 0.042)], m, 10, 7, haut=m); rabat(A, w * 0.99, h * 0.4, h - 0.002, 0.056, m, creux=0.8, ventre=0.005, n=8, coin=0.03, fuite=0.02)
        for g in (-1, 1): A.bloc(g * w * 0.52 - 0.014, g * w * 0.52 + 0.014, 0.05, 0.068, h * 0.24, h * 0.72, bord, 'fgdb'); boucle(A, g * w * 0.52, h * 0.42, 0.07, 0.019)
        anse(A, 0.065, h, 0.045, 0.0, bord, 0.011, 6, 4); [A.bloc(g * 0.065 - 0.012, g * 0.065 + 0.012, -0.012, 0.014, h - 0.002, h + 0.012, 'laiton', 'fgdh') for g in (-1, 1)]
    return f
def polochon(m, bord, l=0.5):
    """Le sac de voyage : un boudin de cuir, deux sangles cousues, des bouts renforcés."""
    def f(A):
        w = l / 2; r = 0.135; loft(A, [(-w, r * 0.86, r * 0.8), (-w + 0.02, r * 0.97, r * 0.92), (0, r, r), (w - 0.02, r * 0.97, r * 0.92), (w, r * 0.86, r * 0.8)], m, 10, 2.5, axe='s')
        for g in (-1, 1): A.face([(g * w, 0, 0.02), (g * w, 0.1, 0.06), (g * w, 0.1, 0.21), (g * w, 0, 0.25)], bord, (g, 0, 0))
        for x in (-w * 0.45, w * 0.45):
            q = [(math.pi * k / 7) for k in range(8)]; e = 2 / 2.5; P = [(math.copysign(abs(math.cos(t)) ** e, math.cos(t)), abs(math.sin(t)) ** e) for t in q]
            for (c0, s0), (c1, s1) in zip(P, P[1:]): A.face([(x - 0.016, (r + 0.004) * s0, r + 0.005 + (r + 0.004) * c0), (x + 0.016, (r + 0.004) * s0, r + 0.005 + (r + 0.004) * c0), (x + 0.016, (r + 0.004) * s1, r + 0.005 + (r + 0.004) * c1), (x - 0.016, (r + 0.004) * s1, r + 0.005 + (r + 0.004) * c1)], bord, (0, s0 + s1, c0 + c1))
        anse(A, w * 0.45, 0.245, 0.13, 0.05, bord, 0.01, 8, 4); A.pan(-w * 0.9, w * 0.9, 0.262, 0.266, 0.035, 'laiton'); boucle(A, w * 0.45, 0.17, r + 0.006, 0.017); boucle(A, -w * 0.45, 0.17, r + 0.006, 0.017)
    return f
def sac_a_dos(m, bord):
    """Le sac à dos : corps rond, rabat à patte, poche bombée, poignée."""
    def f(A):
        loft(A, [(0, 0.125, 0.06), (0.02, 0.142, 0.078), (0.2, 0.146, 0.082), (0.34, 0.128, 0.068), (0.395, 0.09, 0.045), (0.41, 0.05, 0.03)], m, 10, 3.0); loft(A, [(0.035, 0.085, 0.02, 0.072), (0.05, 0.095, 0.034, 0.072), (0.15, 0.095, 0.034, 0.072), (0.17, 0.085, 0.018, 0.072)], m, 8, 4)
        rabat(A, 0.125, 0.225, 0.385, 0.088, m, creux=0.2, n=8, ventre=0.004, coin=0.05); [A.bloc(g * 0.05 - 0.01, g * 0.05 + 0.01, 0.09, 0.1, 0.16, 0.29, bord, 'fgdb') or boucle(A, g * 0.05, 0.205, 0.104, 0.013) for g in (-1, 1)]; anse(A, 0.032, 0.4, 0.05, 0.0, bord, 0.008, 5, 4)
        for g in (-1, 1): tube(A, [(g * 0.09, -0.03, 0.36), (g * 0.16, -0.05, 0.3), (g * 0.17, -0.04, 0.12), (g * 0.12, -0.03, 0.04)], 0.011, bord, 3)
    return f
def vanity(m, bord):
    """La boîte ronde à chapeau, courroie et serrure."""
    def f(A):
        A.tour(0, 0, 0, [(0.165, 0), (0.17, 0.008), (0.17, 0.17), (0.178, 0.172), (0.178, 0.235), (0.17, 0.245), (0, 0.248)], m, 20, None, True); A.tour(0, 0, 0.166, [(0.1795, 0), (0.1795, 0.012)], bord, 20, None, True); A.bloc(-0.02, 0.02, 0.16, 0.185, 0.15, 0.2, 'laiton', 'fgdhb'); anse(A, 0.06, 0.247, 0.05, 0.0, bord, 0.009, 6, 4)
        [A.bloc(x - 0.012, x + 0.012, 0.13, 0.166, 0.0, 0.246, bord, 'fgdh') for x in (-0.09, 0.09)]
    return f


# ---------------------------------------------------------------- les bagages
def valise(m, h=0.66, l=0.42, p=0.25, sortie=0.0):
    """La valise à quatre roulettes : coque à côtes, coins arrondis, serrure ; `sortie` : la poignée tirée."""
    def f(A):
        w, y1, z0 = l / 2, p / 2, 0.055; b = 0.035; n = 6; q = (2 * w - 2 * b) / n
        for k in range(n):
            a = -w + b + q * k; e = 0.007 if k % 2 else 0.0; A.pan(a, a + q, z0 + b, h - b, y1 + e, m, k=1.0 if k % 2 else 0.78); [A.joue(x, y1, y1 + 0.007, z0 + b, h - b, m, g) for x, g in ((a, -1), (a + q, 1)) if k % 2]
            for za, zb, s in ((h - b, h, 1), (z0 + b, z0, -1)): A.face([(a, y1 + e, za), (a + q, y1 + e, za), (a + q, y1 - b, zb), (a, y1 - b, zb)], m, (0, 1, s), normales=[(0, 1, s * 0.2)] * 2 + [(0, 0.35, s)] * 2)
        for g in (-1, 1):
            A.face([(g * (w - b), y1, z0 + b), (g * w, y1 - b, z0 + b), (g * w, y1 - b, h - b), (g * (w - b), y1, h - b)], m, (g, 1, 0), normales=[(g * 0.2, 1, 0), (g, 0.3, 0), (g, 0.3, 0), (g * 0.2, 1, 0)]); A.joue(g * w, -y1, y1 - b, z0 + b, h - b, m, g)
            for za, zb, s in ((h - b, h, 1), (z0 + b, z0, -1)): P = [(g * (w - b), y1, za), (g * w, y1 - b, za), (g * (w - b), y1 - b, zb)]; A.face(P, m, (g, 1, s), u=[0, 0.05, 0.1]); A.face([(g * w, -y1, za), (g * w, y1 - b, za), (g * (w - b), y1 - b, zb), (g * (w - b), -y1, zb)], m, (g, 0, s))
        A.plat(-w + b, w - b, -y1, y1 - b, h, m); A.joue(w + 0.001, -0.004, 0.004, z0 + b, h - b, 'c-noir', 1); A.joue(-w - 0.001, -0.004, 0.004, z0 + b, h - b, 'c-noir', -1); A.bloc(-0.055, 0.055, y1 + 0.004, y1 + 0.02, h - 0.17, h - 0.14, 'c-noir', 'fgdhb')
        for x in (-w + 0.055, w - 0.055): A.tour(x, y1 - 0.04, 0, [(0.022, 0), (0.026, 0.02), (0.022, 0.045), (0.016, 0.058)], 'c-noir', 8, None, True)
        [A.bloc(x - 0.02, x + 0.02, -y1 + 0.02, -y1 + 0.05, 0, 0.055, 'c-noir', 'fgd') for x in (-w + 0.055, w - 0.055)]; anse(A, 0.06, h - 0.002, 0.024, 0.0, 'c-noir', 0.009, 4, 4)
        if sortie: [tube(A, [(g * 0.09, -y1 + 0.03, h), (g * 0.09, -y1 + 0.03, h + sortie)], 0.008, 'c-acier', 4) for g in (-1, 1)]; A.fuseau((-0.11, -y1 + 0.03, h + sortie), (0.11, -y1 + 0.03, h + sortie), 0.017, 'c-noir', 5, 2, 1, 0.8)
    return f
def valise_cuir(m, bord, l=0.56, h=0.36, p=0.17):
    """La valise à l'ancienne, debout : coins rapportés, deux courroies, serrures, poignée."""
    def f(A):
        w, y = l / 2, p / 2; A.bloc(-w, w, -y, y, 0.008, h, m, 'fgdh', 0.35); A.plat(-w, w, 0.027, 0.033, h + 0.001, 'c-ombre')
        for g in (-1, 1):
            for z0, z1 in ((0.004, 0.075), (h - 0.07, h + 0.003)): x0, x1 = sorted((g * (w + 0.003), g * (w - 0.07))); A.pan(x0, x1, z0, z1, y + 0.004, bord); A.joue(g * (w + 0.004), y - 0.07, y + 0.004, z0, z1, bord, g); z1 > h and A.plat(x0, x1, y - 0.07, y + 0.004, h + 0.004, bord)
            x = g * w * 0.56; A.bloc(x - 0.015, x + 0.015, y, y + 0.007, 0.0, h + 0.005, bord, 'fgd'); A.plat(x - 0.015, x + 0.015, -y, y + 0.007, h + 0.006, bord); boucle(A, x, h * 0.72, y + 0.01, 0.022)
            A.bloc(g * 0.13 - 0.016, g * 0.13 + 0.016, 0.02, 0.045, h, h + 0.012, 'laiton', 'fgdh')
        for z in (0.022, h - 0.022): A.pan(-w * 0.5, w * 0.5, z - 0.002, z + 0.002, y + 0.0015, 'c-piqure')
        anse(A, 0.07, h + 0.004, 0.046, 0.0, bord, 0.012, 6, 4)
    return f
def malle(l=0.86, h=0.5, p=0.48):
    """La malle plate : toile rayée, lattes de noyer, cornières, serrure et poignées de cuir."""
    def f(A):
        w, y = l / 2, p / 2; A.pan(-w, w, 0.02, h, y, ('rayures', (0, 0, 1, 1)), 0.45); [A.joue(g * w, -y, y, 0.02, h, ('rayures', (0, 0, 0.55, 1)), g) for g in (-1, 1)]; A.plat(-w, w, -y, y, h, ('rayures', (0, 0, 1, 0.9)), fin=0.45); A.pan(-w, w, h * 0.73, h * 0.74, y + 0.002, 'c-ombre')
        for z in (0.16, h * 0.56): A.bloc(-w - 0.008, w + 0.008, y, y + 0.012, z - 0.02, z + 0.02, 'noyer', 'fhb'); [A.joue(g * (w + 0.009), -y, y + 0.012, z - 0.02, z + 0.02, 'noyer', g) for g in (-1, 1)]
        for s in (-w * 0.5, w * 0.5): A.bloc(s - 0.022, s + 0.022, -y, y + 0.012, h, h + 0.012, 'noyer', 'fgdh')
        for z0, z1 in ((0.0, 0.035), (h - 0.03, h + 0.006)): A.bloc(-w - 0.01, w + 0.01, y - 0.03, y + 0.01, z0, z1, 'fauve', 'fh')
        for g in (-1, 1):
            a, b = sorted((g * (w + 0.012), g * (w - 0.028))); A.pan(a, b, 0, h, y + 0.011, 'fauve'); A.joue(g * (w + 0.012), y - 0.04, y + 0.011, 0, h, 'fauve', g)
            for z in (0.0, h - 0.065): a, b = sorted((g * (w + 0.016), g * (w - 0.06))); A.bloc(a, b, y - 0.05, y + 0.017, z, z + 0.072, 'laiton', 'fhgd')
            A.bloc(g * w * 0.6 - 0.018, g * w * 0.6 + 0.018, y, y + 0.018, h * 0.66, h * 0.82, 'laiton', 'fgdh'); tube(A, [(g * (w + 0.012), -0.09, h * 0.5), (g * (w + 0.045), -0.05, h * 0.46), (g * (w + 0.045), 0.05, h * 0.46), (g * (w + 0.012), 0.09, h * 0.5)], 0.013, 'fauve', 4)
        A.bloc(-0.04, 0.04, y, y + 0.02, h * 0.62, h * 0.86, 'laiton', 'fgdh'); A.pan(-0.006, 0.006, h * 0.68, h * 0.74, y + 0.021, 'c-noir')
    return f
def malle_armoire(A):
    """La malle-armoire debout, ouverte à plat vers la rue : cinq tiroirs à gauche, la penderie et sa boîte à chapeau à droite."""
    h, l, p = 1.12, 0.46, 0.16
    for x0 in (-l - 0.004, 0.004):
        x1 = x0 + l; A.bloc(x0 + 0.004, x1 - 0.004, -p, p, 0.03, h - 0.004, ('rayures', (0, 0, 1, 1)), 'gdh', 0.5); [A.bloc(a, b, -p, p + 0.004, c, d, 'fauve', 'fgdhb') for a, b, c, d in ((x0, x0 + 0.026, 0.0, h), (x1 - 0.026, x1, 0.0, h), (x0 + 0.026, x1 - 0.026, h - 0.026, h), (x0 + 0.026, x1 - 0.026, 0.0, 0.03))]; A.pan(x0 + 0.026, x1 - 0.026, 0.03, h - 0.026, -p + 0.03, 'c-doublure', 0.3)
        [A.bloc(a - 0.03, a + 0.03, p - 0.04, p + 0.008, z, z + 0.06, 'laiton', 'fgdh') for a in (x0 + 0.03, x1 - 0.03) for z in (0.0, h - 0.055)]
    x0, x1 = -l + 0.026, -0.03
    for k in range(5): z = 0.045 + 0.205 * k; A.bloc(x0, x1, -0.1, p - 0.03, z, z + 0.19, 'c-creme', 'fh'); A.pan(x0 + 0.02, x1 - 0.02, z + 0.02, z + 0.17, p - 0.028, 'fauve'); A.bloc((x0 + x1) / 2 - 0.03, (x0 + x1) / 2 + 0.03, p - 0.028, p - 0.012, z + 0.085, z + 0.105, 'laiton', 'fhb')
    A.bloc(0.03, l - 0.03, -0.01, 0.006, h - 0.08, h - 0.064, 'laiton', 'fhb')
    for k, (m, z) in enumerate((('c-petrole', 0.42), ('c-creme', 0.36), ('c-argile', 0.4), ('c-foret', 0.38))): x = 0.09 + 0.09 * k; A.face([(x - 0.036, 0.06, h - 0.13), (x + 0.036, 0.1, h - 0.13), (x + 0.042, 0.1, z), (x - 0.042, 0.06, z)], m, (0.1, 1, 0)); A.face([(x - 0.036, 0.06, h - 0.13), (x - 0.036, -0.1, h - 0.13), (x - 0.042, -0.1, z), (x - 0.042, 0.06, z)], m, (-1, 0, 0)); tube(A, [(x, 0.03, h - 0.13), (x, 0.0, h - 0.07)], 0.004, 'c-acier', 3)
    A.tour(0.235, 0.0, 0.03, [(0.13, 0), (0.13, 0.13), (0.138, 0.132), (0.138, 0.19), (0, 0.195)], 'c-rose', 16, None, True)


# ---------------------------------------------------------------- les petites pièces et le mobilier
def bloc(h, m='travertin', l=0.36, p=0.32):
    """Un bloc de présentation, chant de laiton."""
    return lambda A: (A.bloc(-l / 2, l / 2, -p / 2, p / 2, 0.0, h - 0.018, m, 'fgd', 0.5), A.bloc(-l / 2 - 0.004, l / 2 + 0.004, -p / 2, p / 2 + 0.004, h - 0.018, h, 'laiton' if m == 'travertin' else m, 'fgd'), A.plat(-l / 2 - 0.004, l / 2 + 0.004, -p / 2, p / 2 + 0.004, h, m))
def table(A):
    """La table de vente, 1,3 m : plateau de noyer gainé de cuir, tiroirs, tablette basse garnie de deux boîtes."""
    w, p, h = 0.65, 0.32, 0.76; A.bloc(-w, w, -p, p, h - 0.13, h, 'noyer', 'fgdb', 0.6); A.plat(-w, w, -p, p, h, 'noyer', fin=0.5); A.plat(-w + 0.06, w - 0.06, -p + 0.06, p - 0.05, h + 0.002, 'c-foret', fin=0.4)
    [A.pan(a, a + 0.57, h - 0.115, h - 0.015, p + 0.004, 'noyer') or A.bloc(a + 0.255, a + 0.315, p + 0.004, p + 0.02, h - 0.07, h - 0.057, 'laiton', 'fhb') for a in (-0.6, 0.03)]; [A.bloc(a, a + 0.045, b, b + 0.045, 0, h - 0.13, 'noyer', 'fagd') for a in (-w + 0.02, w - 0.065) for b in (-p + 0.02, p - 0.065)]
    A.bloc(-w + 0.04, w - 0.04, -p + 0.04, p - 0.05, 0.16, 0.185, 'noyer', 'fgdh', 0.6); [A.bloc(a, a + l, -0.14, 0.14, 0.185, 0.185 + q, m, 'fgdh') or A.bloc(a - 0.005, a + l + 0.005, -0.145, 0.145, 0.185 + q * 0.7, 0.185 + q, m, 'fgd') for a, l, q, m in ((-0.48, 0.36, 0.12, 'c-argile'), (0.05, 0.4, 0.14, 'c-ivoire'))]
def portefeuilles(tons):
    """Cinq portefeuilles debout, entrouverts, sur un plateau de noyer ; deux porte-cartes à plat."""
    def f(A):
        A.bloc(-0.27, 0.27, -0.12, 0.13, 0, 0.018, 'noyer', 'fgdh')
        for k, m in enumerate(tons):
            x, y, l, h, z = -0.2 + 0.1 * k, -0.05 + 0.012 * (k % 2), 0.085, 0.1 + 0.02 * (k % 2), 0.018; a = 0.2 - 0.09 * k; c, s = math.cos(a), math.sin(a); q = lambda u, v, w: (x + u * c - v * s, y + u * s + v * c, z + w)
            A.face([q(-l / 2, 0.035, 0), q(l / 2, 0.035, 0), q(l / 2, 0.006, h), q(-l / 2, 0.006, h)], m, (-s, c, 0.3)); A.face([q(-l / 2, 0.035, 0), q(-l / 2, 0.006, h), q(-l / 2, -0.03, 0)], m, (-c, -s, 0), u=[0, 0.1, 0.05]); A.face([q(l / 2, 0.035, 0), q(l / 2, 0.006, h), q(l / 2, -0.03, 0)], m, (c, s, 0), u=[0, 0.1, 0.05]); A.face([q(-l * 0.42, 0.034, 0.012), q(l * 0.42, 0.034, 0.012), q(l * 0.42, 0.033, 0.016), q(-l * 0.42, 0.033, 0.016)], 'c-piqure', (0, 1, 0.3)); A.face([q(-0.008, 0.024, h * 0.45), q(0.008, 0.024, h * 0.45), q(0.008, 0.02, h * 0.58), q(-0.008, 0.02, h * 0.58)], 'laiton', (0, 1, 0.3))
        for x, m in ((-0.13, tons[2]), (0.1, tons[0])): A.bloc(x - 0.045, x + 0.045, 0.055, 0.115, 0.018, 0.027, m, 'fgdh')
    return f
def ceintures(A):
    """Quatre ceintures enroulées sur un plateau, la boucle vers la rue."""
    A.bloc(-0.3, 0.3, -0.11, 0.11, 0, 0.02, 'noyer', 'fgdh')
    for x, m, r in ((-0.21, 'fauve', 0.056), (-0.07, 'cuir-noir', 0.05), (0.07, 'cuir-vin', 0.055), (0.21, 'c-chocolat', 0.05)): A.tour(x, 0, 0.02, [(r, 0), (r, 0.034), (r * 0.72, 0.034), (r * 0.7, 0.026), (r * 0.42, 0.034), (0, 0.022)], m, 12); A.bloc(x - 0.024, x + 0.024, r - 0.002, r + 0.008, 0.021, 0.054, 'laiton', 'fgdh'); A.pan(x - 0.013, x + 0.013, 0.029, 0.046, r + 0.0085, m)
def ceintures_mur(A):
    """La barre aux ceintures, au mur : sept cuirs pendus par leur boucle."""
    A.bloc(-0.4, 0.4, 0, 0.02, 0.0, 0.09, 'noyer', 'fgdhb')
    for k, m in enumerate(('fauve', 'cuir-noir', 'c-chocolat', 'cuir-vin', 'c-creme', 'c-olive', 'fauve')): x = -0.33 + 0.11 * k; l = 0.98 + 0.05 * (k * 3 % 4); A.bloc(x - 0.016, x + 0.016, 0.028, 0.038, 0.0 - l, 0.0, m, 'fgdb', 0.5); tube(A, [(x, 0.0, 0.05), (x, 0.05, 0.04), (x, 0.055, 0.06)], 0.005, 'laiton', 3); [A.bloc(x + a, x + b, 0.03, 0.044, c, d, 'laiton', 'fgdhb') for a, b, c, d in ((-0.024, 0.024, 0.036, 0.044), (-0.024, 0.024, -0.004, 0.004), (-0.024, -0.017, 0.004, 0.036), (0.017, 0.024, 0.004, 0.036))]
def gants(m, m2):
    """Une paire de gants sur deux mains de bois : paume, quatre doigts, le pouce, le poignet piqué."""
    def f(A):
        for g, c in ((-1, m), (1, m2)):
            i = len(A.F); loft(A, [(0.05, 0.033, 0.02), (0.1, 0.029, 0.019), (0.15, 0.04, 0.02), (0.2, 0.041, 0.018)], c, 8, 2.6); A.tour(0, 0, 0, [(0.05, 0), (0.05, 0.016), (0.02, 0.026), (0.02, 0.05)], 'noyer', 8, None, True)
            for k, h in enumerate((0.262, 0.285, 0.29, 0.268)): A.fuseau((-0.03 + 0.02 * k, 0, 0.19), (-0.036 + 0.024 * k, 0.004, h), 0.0105, c, 5, 2, 1, 0.7)
            A.fuseau((-g * 0.034, 0.004, 0.13), (-g * 0.066, 0.012, 0.2), 0.012, c, 5, 2, 1, 0.7); A.pan(-0.032, 0.032, 0.062, 0.066, 0.0215, 'c-piqure'); decale(A, i, (g * 0.075, 0, 0))
    return f
def decale(A, i, v):
    """Pousse de `v` tout ce qui a été dessiné depuis la face `i` (dans le repère de la pièce)."""
    v = A.tourner(np.array([v], float))[0] if A.pose is not None else np.array(v, float)
    for k in range(i, len(A.F)): q = A.F[k]; A.F[k] = (q[0] + v, *q[1:])
def rouleaux(A):
    """Un casier bas et ses cuirs roulés, debout, chacun sa hauteur."""
    A.bloc(-0.3, 0.3, -0.17, 0.17, 0, 0.3, 'noyer', 'fgd'); A.plat(-0.28, 0.28, -0.15, 0.15, 0.29, 'c-ombre'); A.bloc(-0.31, 0.31, 0.165, 0.18, 0.27, 0.31, 'laiton', 'fh')
    for x, y, r, h, m in ((-0.22, 0.05, 0.06, 0.74, 'fauve'), (-0.09, -0.04, 0.065, 0.92, 'c-vert'), (0.03, 0.07, 0.055, 0.66, 'c-creme'), (0.13, -0.05, 0.065, 0.86, 'cuir-vin'), (0.23, 0.06, 0.055, 0.78, 'c-moutarde')): A.tour(x, y, 0.29, [(r, 0), (r, h - 0.29), (r * 0.78, h - 0.29), (r * 0.74, h - 0.32), (r * 0.5, h - 0.29), (0, h - 0.31)], m, 10, None, True)
def parapluies(A):
    """Le pot de cuir et ses cannes : quatre parapluies roulés, manches de bois courbés."""
    A.tour(0, 0, 0, [(0.13, 0), (0.14, 0.02), (0.14, 0.48), (0.128, 0.48), (0.12, 0.42), (0, 0.42)], 'fauve', 14); [A.tour(0, 0, z, [(0.1425, 0), (0.1425, 0.022)], 'laiton', 14, None, True) for z in (0.06, 0.41)]
    for k, (x, y, m) in enumerate(((-0.07, 0.02, 'c-marine'), (0.02, 0.06, 'cuir-vin'), (0.07, -0.02, 'c-foret'), (-0.01, -0.06, 'c-noir'))): X, Y = x * 1.7, y * 1.7; A.fuseau((x * 0.6, y * 0.6, 0.3), (X, Y, 0.76), 0.026, m, 6, 2, 1, 0.6); g = 1 if x > 0 else -1; tube(A, [(X, Y, 0.74), (X * 1.05, Y * 1.05, 0.88), (X * 1.05 + g * 0.012, Y * 1.05, 0.925), (X * 1.05 + g * 0.045, Y * 1.05, 0.94), (X * 1.05 + g * 0.075, Y * 1.05, 0.915), (X * 1.05 + g * 0.08, Y * 1.05, 0.885)], 0.011, 'noyer', 4)
def etabli(A):
    """L'établi du sellier : la pince à coudre et son sac en cours, bobines, peau déroulée, maillet, lampe à bras."""
    w, h = 0.65, 0.8; A.bloc(-w, w, -0.28, 0.28, h - 0.07, h, 'parquet', 'fgdhb', 0.6); [A.bloc(a, a + 0.07, b, b + 0.07, 0, h - 0.07, 'parquet', 'fagd') for a in (-w + 0.04, w - 0.11) for b in (-0.25, 0.18)]; A.bloc(-w + 0.08, w - 0.08, -0.22, 0.22, 0.2, 0.225, 'parquet', 'fgdh', 0.6); A.bloc(0.1, 0.5, -0.16, 0.16, 0.225, 0.42, 'c-kraft', 'fgdh')
    A.face([(-0.6, 0.285, h - 0.14), (-0.14, 0.285, h - 0.18), (-0.12, 0.28, h + 0.004), (-0.6, 0.28, h + 0.004)], 'fauve', (0, 1, 0)); A.face([(-0.6, 0.283, h + 0.004), (-0.12, 0.283, h + 0.004), (-0.18, -0.12, h + 0.004), (-0.56, -0.16, h + 0.004)], 'fauve', (0, 0, 1))
    i = len(A.F); loft(A, [(0, 0.1, 0.03), (0.01, 0.11, 0.038), (0.12, 0.108, 0.034), (0.15, 0.1, 0.02)], 'c-vert', 8, 4, haut='c-ombre'); decale(A, i, (0.12, 0.02, h + 0.17)); A.face([(0.06, 0.045, h), (0.18, 0.045, h), (0.17, 0.057, h + 0.24), (0.07, 0.057, h + 0.24)], 'noyer', (0, 1, 0.1)); A.bloc(0.04, 0.2, -0.05, 0.06, h, h + 0.03, 'noyer', 'fgdh')
    for x, y, m in ((0.33, 0.12, 'c-moutarde'), (0.41, 0.16, 'c-brique'), (0.38, 0.04, 'c-bleu')): A.tour(x, y, h, [(0.028, 0), (0.028, 0.008), (0.02, 0.01), (0.022, 0.05), (0.028, 0.052), (0.028, 0.06), (0, 0.06)], m, 8, None, True)
    A.fuseau((0.28, 0.2, h + 0.012), (0.44, 0.235, h + 0.012), 0.011, 'noyer', 5, 1, 1, 0.9); A.tour(0.54, 0.16, h, [(0.045, 0), (0.045, 0.012), (0.012, 0.02), (0.012, 0.09)], 'c-noir', 8, None, True); tube(A, [(0.54, -0.18, h), (0.54, -0.18, h + 0.3), (0.42, -0.05, h + 0.52)], 0.009, 'laiton', 4); A.tour(0.4, -0.02, h + 0.43, [(0.085, 0), (0.05, 0.075), (0.02, 0.1), (0, 0.1)], 'c-foret', 10); A.tour(0.4, -0.02, h + 0.44, [(0.07, 0), (0, 0.02)], 'lumiere', 8, k=2.0)
def etagere(A):
    """Le portique de laiton, 1 m × 1,55 m : trois tablettes de noyer ; les sacs y sont posés par l'adresse."""
    [tube(A, [(x, y, 0), (x, y, 1.55)], 0.011, 'laiton', 4) for x in (-0.49, 0.49) for y in (-0.14, 0.14)]; [tube(A, [(x, -0.14, 1.55), (x, 0.14, 1.55)], 0.011, 'laiton', 3) for x in (-0.49, 0.49)]; [A.bloc(-0.5, 0.5, -0.16, 0.16, z - 0.028, z, 'noyer', 'fgdhb', 0.5) for z in (0.12, 0.62, 1.12)]; [tube(A, [(-0.49, y, 1.55), (0.49, y, 1.55)], 0.011, 'laiton', 3) for y in (-0.14, 0.14)]
RAYONS = (0.12, 0.62, 1.12)
def paravent(m, nom=None):
    """Le fond de vitrine : un panneau haut à sommet rond, 85 cm × 1,5 m, sur deux patins ; une image de l'atelier au milieu."""
    def f(A):
        w, h, n = 0.43, 1.5, 10; r = w; A.pan(-w, w, 0.0, h - r, 0.02, m, 0.5); A.pan(-w, w, 0.0, h - r, -0.02, m, 0.7, dos=True); q = lambda k, e=0.0: ((r + e) * math.cos(math.pi * k / n), h - r + (r + e) * math.sin(math.pi * k / n))
        for k in range(n): (a, b), (c, d) = q(k), q(k + 1); [A.face([(0, y, h - r), (a, y, b), (c, y, d)], m, (0, g, 0)) for y, g in ((0.02, 1), (-0.02, -1))]; A.face([(a, 0.02, b), (c, 0.02, d), (c, -0.02, d), (a, -0.02, b)], 'laiton', (a + c, 0, b + d - 2 * (h - r)))
        for g in (-1, 1): A.joue(g * w, -0.02, 0.02, 0.0, h - r, 'laiton', g); A.bloc(g * 0.3 - 0.02, g * 0.3 + 0.02, -0.14, 0.14, 0, 0.03, 'laiton', 'fgdh')
        if nom: A.pan(-0.25, 0.25, 0.66, 1.32, 0.03, (nom, (0, 0, 1, 1))); [A.bloc(*b, 0.02, 0.036, c, d, 'laiton', 'fgdhb') for b, c, d in (((-0.262, 0.262), 1.32, 1.332), ((-0.262, 0.262), 0.648, 0.66), ((-0.262, -0.25), 0.66, 1.32), ((0.25, 0.262), 0.66, 1.32))]
    return f
def cadre(nom, m='noyer'):
    """La même image au mur."""
    def f(A): w, h = 0.26, 0.343; A.pan(-w, w, -h, h, 0.012, (nom, (0, 0, 1, 1))); [A.bloc(-w - 0.022, w + 0.022, 0, 0.026, z, z + 0.022, m, 'fhb') for z in (-h - 0.022, h)]; [A.bloc(x, x + 0.022, 0, 0.026, -h, h, m, 'fgd') for x in (-w - 0.022, w)]
    return f
def paquets(A):
    """Le bout du comptoir : deux sacs de papier ficelés, une boîte et son ruban."""
    for x, y, l, h, m in ((-0.2, -0.04, 0.2, 0.26, 'c-argile'), (0.0, -0.07, 0.17, 0.21, 'c-ivoire')): A.bloc(x - l / 2, x + l / 2, y - 0.045, y + 0.045, 0, h, m, 'fgd'); A.plat(x - l / 2, x + l / 2, y - 0.045, y + 0.045, h - 0.02, 'c-ombre'); i = len(A.F); anse(A, l * 0.24, h - 0.005, 0.07, 0.045, 'c-piqure', 0.004, 6, 3); decale(A, i, (x, y, 0)); A.pan(x - 0.03, x + 0.03, h * 0.42, h * 0.42 + 0.036, y + 0.0465, 'laiton')
    A.bloc(0.1, 0.32, -0.08, 0.1, 0, 0.08, 'c-ivoire', 'fgdh'); A.bloc(0.097, 0.323, -0.083, 0.103, 0.05, 0.083, 'c-ivoire', 'fgdh'); A.bloc(0.2, 0.22, -0.084, 0.105, 0, 0.0845, 'c-argile', 'fh')
def fauteuil(m):
    """Le fauteuil bas de cuir, arrondi, coussin épais, pieds de noyer. Le dossier est vers le fond."""
    def f(A):
        [A.fuseau((x, y, 0.0), (x * 0.92, y * 0.92, 0.17), 0.018, 'noyer', 5, 1, 1, 0.9) for x in (-0.19, 0.19) for y in (-0.19, 0.17)]; n = 10; K = [-1.9 + 3.8 * k / n for k in range(n + 1)]; h = lambda t: 0.72 - 0.16 * (abs(t) / 1.9) ** 2; pt = lambda t, r, z: (r * math.sin(t) * 1.06, 0.0 - r * math.cos(t), z)
        for a, b in zip(K, K[1:]):
            c = (a + b) / 2; v = (math.sin(c), -math.cos(c), 0); N = [(math.sin(t), -math.cos(t), 0) for t in (a, b, b, a)]; A.face([pt(a, 0.33, 0.16), pt(b, 0.33, 0.16), pt(b, 0.345, h(b)), pt(a, 0.345, h(a))], m, v, normales=N); A.face([pt(a, 0.255, 0.38), pt(b, 0.255, 0.38), pt(b, 0.27, h(b)), pt(a, 0.27, h(a))], m, (-v[0], -v[1], 0.1), normales=[(-x, -y, 0.15) for x, y, _ in N]); A.face([pt(a, 0.27, h(a)), pt(b, 0.27, h(b)), pt(b, 0.345, h(b)), pt(a, 0.345, h(a))], m, (0, 0, 1))
        for t in (K[0], K[-1]): A.face([pt(t, 0.255, 0.16), pt(t, 0.33, 0.16), pt(t, 0.345, h(t)), pt(t, 0.27, h(t))], m, (0, 1, 0))
        A.tour(0, 0.02, 0.17, [(0.24, 0), (0.262, 0.04), (0.262, 0.2), (0.235, 0.245), (0, 0.255)], m, 14)
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def _fil(A, x, z, m='c-noir'): A.tour(x, 0, z, [(0.003, 0), (0.003, HAUT - 2.15 - z)], m, 3)
def cloche(m):
    """Une cloche de tôle laquée, blanche dedans."""
    def f(A): A.tour(0, 0, 0, [(0.19, 0), (0.17, 0.06), (0.09, 0.14), (0.045, 0.19), (0.03, 0.25), (0, 0.255)], m, 14); A.tour(0, 0, 0.012, [(0.17, 0), (0, 0.004)], 'lumiere', 12, 2.0); _fil(A, 0, 0.25)
    return f
def cierges(A):
    """Trois tubes de laiton pendus, la lumière au bout, à trois hauteurs."""
    for x, z in ((-0.17, 0.12), (0.0, 0.0), (0.17, 0.2)): A.tour(x, 0, z, [(0.028, 0), (0.028, 0.32), (0, 0.325)], 'laiton', 9); A.tour(x, 0, z - 0.035, [(0, 0), (0.022, 0.006), (0.024, 0.036)], 'lumiere', 8, 2.3); _fil(A, x, z + 0.32)
    A.bloc(-0.25, 0.25, -0.03, 0.03, HAUT - 2.15 - 0.025, HAUT - 2.15, 'laiton', 'fgdb')


PIECES = {
    'rabat-fauve': sac_rabat('fauve'), 'rabat-vert': sac_rabat('c-vert', 0.24, 0.17), 'rabat-vin': sac_rabat('cuir-vin', 0.26, 0.18, False), 'rabat-rose': sac_rabat('c-rose', 0.22, 0.16), 'cabas-noir': cabas('cuir-noir', 'fauve'), 'cabas-tresse': cabas('tresse', 'fauve', 0.38, 0.25), 'cabas-creme': cabas('c-creme', 'fauve', 0.34, 0.27),
    'seau-moutarde': seau('c-moutarde', 'c-chocolat'), 'seau-fauve': seau('fauve', 'c-chocolat', 0.27), 'lune-bleue': demi_lune('c-bleu'), 'lune-brique': demi_lune('c-brique', 0.34), 'cartable-fauve': cartable('fauve', 'c-chocolat'), 'cartable-noir': cartable('cuir-noir', 'cuir-noir', 0.38, 0.28),
    'polochon-chocolat': polochon('c-chocolat', 'fauve'), 'polochon-olive': polochon('c-olive', 'fauve', 0.46), 'dos-fauve': sac_a_dos('fauve', 'c-chocolat'), 'dos-marine': sac_a_dos('c-marine', 'fauve'), 'boite-creme': vanity('c-creme', 'fauve'), 'boite-vin': vanity('cuir-vin', 'fauve'),
    'valise-grise': valise('c-coque', 0.7, 0.46, 0.27, 0.3), 'valise-bleue': valise('c-bleu', 0.66, 0.42, 0.25), 'valise-moutarde': valise('c-moutarde', 0.54, 0.36, 0.22, 0.34), 'valise-corail': valise('c-corail', 0.54, 0.36, 0.22), 'valise-verte': valise('c-vert', 0.76, 0.5, 0.29), 'valise-cuir': valise_cuir('fauve', 'c-chocolat'), 'valise-cuir-vin': valise_cuir('cuir-vin', 'c-chocolat', 0.48, 0.31, 0.15),
    'malle': malle(), 'malle-haute': malle(0.62, 0.56, 0.44), 'malle-armoire': malle_armoire, 'bloc-bas': bloc(0.24, l=0.5), 'bloc-moyen': bloc(0.48), 'bloc-haut': bloc(0.78, l=0.32, p=0.3), 'bloc-noyer': bloc(0.48, 'noyer', 0.42, 0.34), 'table': table, 'portefeuilles-vifs': portefeuilles(('c-moutarde', 'c-vert', 'c-corail', 'c-bleu', 'c-rose')), 'portefeuilles-cuir': portefeuilles(('fauve', 'cuir-noir', 'cuir-vin', 'c-chocolat', 'c-olive')),
    'ceintures': ceintures, 'ceintures-mur': ceintures_mur, 'gants-fauves': gants('fauve', 'fauve'), 'gants-verts': gants('c-vert', 'c-vert'), 'rouleaux': rouleaux, 'parapluies': parapluies, 'etabli': etabli, 'etagere': etagere, 'paquets': paquets, 'fauteuil-cognac': fauteuil('fauve'), 'fauteuil-vert': fauteuil('c-foret'),
    'paravent-argile': paravent('c-argile', 'patron'), 'paravent-petrole': paravent('c-petrole', 'voyage'), 'paravent-foret': paravent('c-foret', 'couture'), **{'cadre-' + n: cadre(n) for n in AFFICHES}, 'cloche-verte': cloche('c-foret'), 'cloche-argile': cloche('c-argile'), 'cierges': cierges}
SIEGES = {'fauteuil-cognac': (0, 1), 'fauteuil-vert': (0, 1)}                       # la sonde : de quel côté on s'y assoit, à 0°
MURALES = ('ceintures-mur', *('cadre-' + n for n in AFFICHES))                      # la sonde : le dos au mur
# la boutique modèle, 9,6 m : toutes les pièces y sont, c'est là que leur lumière est cuite
def _modele():
    """Range toutes les pièces : trois rangées, chaque sac sur son bloc, les murales au mur."""
    M = []; pose = lambda *q: M.append(q); T = TABLE
    for k, (n, h, b) in enumerate((('rabat-fauve', B3, 'bloc-haut'), ('cabas-noir', B2, 'bloc-moyen'), ('seau-moutarde', B1, 'bloc-bas'), ('lune-bleue', B2, 'bloc-noyer'))): pose(b, 0.4 + 0.56 * k, -0.4, SOL); pose(n, 0.4 + 0.56 * k, -0.4, h)
    pose('table', 1.1, -1.35, SOL); [pose(n, x, -1.35, T) for n, x in (('portefeuilles-vifs', 0.75), ('ceintures', 1.4))]; pose('table', 2.6, -1.35, SOL); [pose(n, x, -1.35, T) for n, x in (('portefeuilles-cuir', 2.3), ('gants-fauves', 2.72), ('gants-verts', 3.02))]
    for x, l in ((3.0, ('rabat-vert', 'cabas-tresse')), (6.15, ('dos-fauve', 'dos-marine'))): pose('etagere', x, -0.4, SOL); [pose(n, x + 0.22 * (1 if i % 2 else -1), -0.4, SOL + RAYONS[1 + i]) for i, n in enumerate(l)]
    pose('rabat-rose', 3.2, -0.4, SOL + RAYONS[0]); pose('seau-fauve', 5.95, -0.4, SOL + RAYONS[0]); pose('table', 4.1, -1.35, SOL); pose('cabas-creme', 3.75, -1.35, T); pose('lune-brique', 4.1, -1.35, T); pose('rabat-vin', 4.5, -1.35, T); pose('table', 5.6, -1.35, SOL); pose('cartable-fauve', 5.3, -1.35, T); pose('cartable-noir', 5.85, -1.35, T)
    pose('table', 7.1, -1.35, SOL); pose('polochon-chocolat', 6.8, -1.35, T + 0.012); pose('boite-creme', 7.35, -1.35, T); [pose(n, x, d, SOL, a) for n, x, d, a in (('valise-grise', 7.0, -0.45, 12), ('valise-bleue', 7.55, -0.4, 0), ('valise-moutarde', 8.0, -0.45, -10), ('valise-corail', 8.42, -0.4, 0), ('valise-verte', 8.95, -0.42, -12))]
    pose('malle', 8.6, -1.3, SOL); pose('valise-cuir', 8.6, -1.32, SOL + 0.52); pose('malle-haute', 0.5, -2.4, SOL); pose('valise-cuir-vin', 0.5, -2.4, SOL + 0.58); pose('malle-armoire', 1.45, -2.6, SOL); pose('rouleaux', 2.4, -2.6, SOL); pose('parapluies', 2.95, -2.6, SOL); pose('etabli', 3.8, -2.5, SOL); pose('fauteuil-cognac', 4.95, -2.45, SOL, 10); pose('fauteuil-vert', 5.75, -2.45, SOL, -10)
    pose('paravent-argile', 6.55, -2.6, SOL); pose('paravent-petrole', 7.45, -2.6, SOL); pose('paravent-foret', 8.35, -2.6, SOL); pose('bloc-bas', 9.15, -2.5, SOL); pose('polochon-olive', 9.15, -2.5, B1); pose('boite-vin', 9.2, -2.05, SOL); pose('paquets', 4.6, -0.42, SOL); pose('ceintures-mur', 2.65, FOND, 2.1); [pose('cadre-' + n, x, FOND, 1.95) for n, x in zip(AFFICHES, (3.5, 4.3, 5.35))]
    pose('cloche-verte', 1.1, -1.3, 2.15); pose('cierges', 4.2, -1.3, 2.15); pose('cloche-argile', 7.1, -1.3, 2.15); return M
MODELE = _modele()


# ---------------------------------------------------------------- l'adresse
def salle(A, style='sacs', comptoirs=(), depart=0.0, ton=None, bas=None, spots=True, prof=PROF, haut=HAUT):
    """La salle à ses vraies cotes, dans l'un des trois `STYLES`. `comptoirs` [(s0, s1)] : la caisse, face à la rue, façade à 1,55 m de la vitre, dessus à `CAISSE` ; `depart` (m) : où commence le mur peint, lu en aller et
    retour ; `ton`, `bas` : la couleur des murs de côté et de leur soubassement ; `spots` : les réglettes du plafond."""
    coquille(A, STYLES[style], MUR, HAUTEUR, depart, ton, bas, spots, prof, haut, plinthe=0.09 if style == 'sacs' else 1.0)
    with A.dedans():
        for a, b in comptoirs: comptoir(A, a, b, style)
def coquille(A, S, large, hauteur, depart=0.0, ton=None, bas=None, spots=True, prof=PROF, haut=HAUT, plinthe=1.0, plafond='c-blanc', pas=0.78, joint='c-ombre'):
    """Le sol, le plafond, les murs de côté et le mur peint d'une salle : `S`, un style ({'mur': (m0, m1), 'ton', 'bas', 'sol', 'bois'}) ; `large` : la largeur peinte ; `plinthe` : le haut du soubassement ; `pas` : la largeur d'un rang de sol. Servi aussi par la couture et la lingerie."""
    s0, s1 = 0.06, A.L - 0.06; ton, bas = ton or S['ton'], bas or S['bas']; y = (haut - SOL) / hauteur
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, SOL + hauteur))
    with A.dedans():
        A.part = 'sol'; n = max(1, round((prof - 0.07) / pas)); e = (prof - 0.07) / n
        for r in range(n): b = -0.07 - e * r; a = b - e; A.face([(s0, b, SOL), (s1, b, SOL), (s1, a, SOL), (s0, a, SOL)], S['sol'], (0, 0, 1), 1.6, u=[0.83 * r, 0.83 * r + s1 - s0, 0.83 * r + s1 - s0, 0.83 * r]); A.plat(s0, s1, a, a + 0.006, SOL + 0.0008, joint)
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, plafond, False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, plafond, 1.5, dos=True); h = SOL + plinthe
        for x, g in ((s0, 1), (s1, -1)): A.joue(x, -prof, -0.07, h, haut, ton, g, 0.75); A.joue(x, -prof, -0.07, SOL, h, bas, g, 1.0); b = x + g * 0.022; A.face([(b, -prof, h - 0.04), (b, -0.07, h - 0.04), (b, -0.07, h), (b, -prof, h)], S['bois'], (g, 0, 0)); A.plat(min(x, b), max(x, b), -prof, -0.07, h, S['bois'])
        m0, m1 = S['mur']; w = m1 - m0; s = s0
        while s < s1 - 1e-6: k, v = divmod(depart + s - s0, w); k, v = (k + 1, 0.0) if w - v < 1e-6 else (k, v); q = min(w - v, s1 - s); i, j = (v, v + q) if k % 2 == 0 else (w - v, w - v - q); A.face([(s, -prof, SOL), (s + q, -prof, SOL), (s + q, -prof, haut), (s, -prof, haut)], ('fond', ((m0 + i) / large, 0, (m0 + j) / large, y)), (0, 1, 0)); s += q
        if spots:
            n = max(1, round((s1 - s0) / 1.6)); p = (s1 - s0) / n
            for k in range(n): x = s0 + p * (k + 0.5); [A.plat(x - 0.09, x + 0.09, d - 0.09, d + 0.09, haut - 0.01, 'lumiere', False, k=2.6) for d in (-0.6, -1.5, -2.4)]
def comptoir(A, a, b, style):
    """La caisse : un bloc de travertin à filets de laiton (sacs), des lames de noyer (bagages), une grande malle gainée (malles)."""
    A.part = 'comptoir'; d, f, z = -1.55, -2.0, C
    if style == 'sacs': A.bloc(a, b, f, d, SOL + 0.06, z - 0.03, 'travertin', 'fgda', 0.8); A.pan(a + 0.04, b - 0.04, SOL, SOL + 0.06, d - 0.04, 'c-ombre'); A.bloc(a - 0.02, b + 0.02, f - 0.02, d + 0.02, z - 0.03, z, 'travertin', 'fgdhab', 0.8); [A.pan(a, b, h, h + 0.012, d + 0.003, 'laiton') for h in (SOL + 0.3, SOL + 0.62)]
    elif style == 'bagages':
        A.bloc(a, b, f, d - 0.02, SOL, z - 0.04, 'c-ombre', 'fgda', 1.0); n = max(4, round((b - a) / 0.1)); w = (b - a) / n; [A.bloc(a + w * (k + 0.14), a + w * (k + 0.86), d - 0.02, d, SOL + 0.08, z - 0.04, 'noyer', 'fgd') for k in range(n)]; A.bloc(a - 0.02, b + 0.02, f - 0.02, d + 0.03, z - 0.04, z, 'noyer', 'fgdhab', 0.8)
    else:
        A.bloc(a, b, f, d, SOL + 0.03, z, ('rayures', (0, 0, 1, 1)), 'gd', 0.5); n = max(1, round((b - a) / 0.75)); w = (b - a) / n; [A.pan(a + w * k, a + w * (k + 1), SOL + 0.03, z, d, ('rayures', (0, 0, 0.9, 1)), 0.5) for k in range(n)]; A.plat(a, b, f, d, z, 'fauve', fin=0.8); A.pan(a, b, SOL, z, f, 'noyer', 1.5, dos=True)
        for h in (SOL + 0.3, SOL + 0.62): A.bloc(a, b, d, d + 0.014, h - 0.022, h + 0.022, 'noyer', 'fhb')
        for h0, h1 in ((SOL, SOL + 0.045), (z - 0.04, z + 0.006)): A.bloc(a - 0.012, b + 0.012, f, d + 0.014, h0, h1, 'fauve', 'fgdh', 0.9)
        for x in (a, b): A.bloc(x - 0.025, x + 0.025, d - 0.02, d + 0.016, SOL, z, 'fauve', 'fgd'); [A.bloc(x - 0.045, x + 0.045, d - 0.03, d + 0.022, h, h + 0.08, 'laiton', 'fgdh') for h in (SOL, z - 0.072)]
        for k in range(1, n): A.bloc(a + w * k - 0.02, a + w * k + 0.02, d, d + 0.016, SOL, z, 'fauve', 'fgd')
        m = (a + b) / 2; A.bloc(m - 0.05, m + 0.05, d, d + 0.026, z - 0.3, z - 0.1, 'laiton', 'fgdhb')
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(style='sacs')


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 4.0), (5.6, 9.4)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'noyer', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'noyer', 'fab')
        for a, b in ((0.0, 0.2), (4.0, 4.2), (5.4, 5.6), (9.4, 9.6)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'noyer', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'noyer', 'fbh')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
def _sur(b, n, s, d, a=0): return [(b, s, d, SOL), (n, s, d, {'bloc-bas': B1, 'bloc-moyen': B2, 'bloc-noyer': B2, 'bloc-haut': B3}[b], a)]
DEMOS = {
    # la maison de sacs, porte à droite
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='sacs', depart=0.0), pieces=[
        *_sur('bloc-haut', 'rabat-fauve', 0.55, -0.42, 12), *_sur('bloc-moyen', 'cabas-noir', 1.05, -0.5), *_sur('bloc-bas', 'seau-moutarde', 1.6, -0.4), *_sur('bloc-moyen', 'lune-bleue', 2.5, -0.44, -12), ('table', 1.5, -1.7, SOL), ('portefeuilles-vifs', 1.15, -1.66, TABLE), ('rabat-vert', 1.8, -1.7, TABLE, -10), ('fauteuil-vert', 2.75, -2.3, SOL, 12), ('cierges', 1.5, -1.7, 2.15), ('cadre-patron', 0.08, -1.4, 1.75, 90)]),
    # le sellier : malles, établi, la malle-armoire
    'large': dict(largeur=9.6, porte=(5.0, 6.2), salle=dict(style='malles', comptoirs=((6.5, 7.9),), depart=0.0), pieces=[
        ('malle', 0.8, -0.5, SOL), ('valise-cuir', 0.8, -0.52, SOL + 0.52, 6), ('paravent-foret', 2.0, -0.66, SOL), *_sur('bloc-noyer', 'cartable-fauve', 3.0, -0.45, -8), ('malle-armoire', 4.2, -0.6, SOL), ('etabli', 2.6, -2.0, SOL), ('rouleaux', 4.0, -2.65, SOL), ('parapluies', 0.5, -1.6, SOL), ('polochon-chocolat', 7.55, -1.78, C + 0.012), ('paquets', 6.95, -1.78, C), ('malle-haute', 7.1, -0.5, SOL), ('valise-cuir-vin', 7.1, -0.5, SOL + 0.58, -8), *_sur('bloc-noyer', 'dos-marine', 8.7, -0.45, -10), ('cloche-verte', 2.6, -1.8, 2.15), ('cloche-verte', 7.2, -1.7, 2.15), ('cadre-couture', 9.52, -1.5, 1.8, -90)])}
