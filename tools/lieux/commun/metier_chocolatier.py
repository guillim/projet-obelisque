"""T845 (docs/lieux/devantures-hd.md, « Le chocolatier ») : le dedans des chocolatiers, des confiseurs et des boutiques de macarons, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Deux décors dans un seul atlas : `maison` (laque brune, laiton, vitrine-comptoir de bonbons rangés, tablettes et coffrets
au mur) et `confiserie` (boiseries pastel, bocaux de couleur, macarons, carrelage en damier). Le chocolat est sombre : chaque pièce le pose sur un support clair, lui
donne un éclat (`luit`), un décor clair ou un papier doré. Aucune marque : une étiquette ne porte que des filets."""
import math, random

import numpy as np

import etalages_pres as E
import metier_beaute as BE
from devanture_pres import Atelier, Palette, Peinture, bruit, flou, lin
from etalages_pres import SOL, teinte
from metier_beaute import lueur, ombre, tourne
from metier_bijoux import luit, poly

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'chocolatier', 8.4, 3.0, 2.95, 0.56, (1.1, 1.0, 0.86)      # la boutique modèle
LAMPES = [(s, -1.15, 2.6, 1.05) for s in (0.9, 2.5, 4.1, 5.7, 7.3)] + [(s, -2.0, 2.7, 0.8) for s in (1.6, 4.2, 6.8)] + [(s, -0.3, 2.55, 0.6) for s in (0.9, 2.7, 4.5, 6.3, 7.7)]
MUR, RAYONS = 8.28, (0.95, 2.45)                                                    # largeur peinte du mur du fond (m) ; de quelle hauteur à quelle hauteur il porte des rayons, depuis le sol de la salle
VITRINE, MARCHE, TABLE, COMPTOIR = 0.42, 0.62, SOL + 0.8, SOL + 1.0                  # dessus du podium de vitrine, de sa marche arrière, d'une table et du comptoir (`z` de la façade)

# un intérieur à part les reprend dans son propre atlas (`{**MATIERES, …}`, `{**COULEURS, …}`, `Palette(…, **ATLAS)`, puis `peindre(A)`)
MATIERES = {
    'laiton': ((210, 162, 92), 'brosse', 0.12, 0.34, 0.65, 3), 'cacao': ((72, 41, 30), 'peint', 0.05, 0.5, 0.0, 4), 'menthe': ((160, 200, 184), 'peint', 0.04, 0.6, 0.0, 5),
    'chene': ((176, 132, 90), 'bois', 0.2, 0.75, 0.0, 6), 'marbre': ((226, 217, 204), 'pierre', 0.09, 0.45, 0.0, 9), 'creme': ((234, 222, 202), 'peint', 0.03, 0.7, 0.0, 7)}
COULEURS = {'lumiere': (255, 249, 238), 'c-noir': (36, 28, 27, 0.5), 'c-blanc': (246, 243, 238), 'c-ivoire': (240, 226, 198), 'c-choco': (98, 54, 32, 0.45), 'c-lait': (158, 96, 56, 0.45), 'c-or': (232, 160, 68, 0.42), 'c-rose': (238, 164, 176),
            'c-framboise': (190, 40, 78), 'c-pistache': (164, 192, 108), 'c-citron': (246, 212, 92), 'c-lavande': (178, 160, 210), 'c-caramel': (204, 134, 64), 'c-lagon': (44, 132, 140), 'c-rouge': (178, 30, 40), 'c-orange': (232, 124, 48),
            'c-verre': (206, 218, 218, 0.4), 'c-petale': (248, 216, 212), 'c-champagne': (222, 196, 156), 'c-papier': (238, 228, 206), 'c-nuit': (40, 54, 84), 'c-ciel': (160, 200, 224), 'c-feuille': (82, 112, 62), 'c-damier': (222, 158, 160)}
ATLAS = dict(taille=(704, 640), y0=256, libres=((0, 512, 512, 640), (512, 256, 704, 640)))
OR, NOIR, LAIT, BLANC = (226, 172, 80), (92, 48, 28), (156, 92, 50), (244, 226, 192)
VIFS = ((190, 40, 78), (44, 132, 140), (232, 150, 56), (112, 140, 70), (92, 74, 140))
MACARONS = {'rose': (240, 150, 170), 'pistache': (164, 196, 104), 'citron': (250, 214, 90), 'lavande': (180, 158, 216), 'framboise': (204, 52, 92), 'caramel': (210, 142, 72), 'vanille': (246, 226, 184), 'ciel': (150, 200, 228), 'cacao': (128, 76, 48)}
DAMIER = {'maison': ('marbre', 'marbre'), 'confiserie': ('c-blanc', 'c-damier')}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A


# ---------------------------------------------------------------- la peinture
def bonbon(p, x, y, l, h, ton, decor, forme='carre', jour=1.5, coupe=None, a=0.0):
    """Un bonbon de chocolat vu de dessus : biseau éclairé en haut à gauche, éclat, décor clair ; `coupe` : sa caissette plissée."""
    q = 1.25; z, X, Y = p._zone(x - l * 0.5 * q, x + l * 0.5 * q, y - h * 0.5 * q, y + h * 0.5 * q)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / (h / 2); u, v = u * math.cos(a) + v * math.sin(a), v * math.cos(a) - u * math.sin(a); R = np.hypot(u, v); T = np.arctan2(v, u)
    r = {'carre': (np.abs(u) ** 6 + np.abs(v) ** 6) ** (1 / 6), 'rond': R, 'coeur': np.hypot(u * 1.02, v * 1.05 + 0.28 - 0.62 * np.sqrt(np.abs(u) + 0.02)) * 1.0}[forme]
    p.c[z] *= (0.45 + 0.55 * np.clip((np.hypot(u - 0.08, v + 0.12) - 0.75) / 0.5, 0, 1))[..., None]                         # son ombre sur le plateau
    if coupe: p._poser(z, R < 1.24, np.full(X.shape, 0.01), lin(coupe) * (jour * (0.62 + 0.5 * (np.sin(T * 15) > 0)))[..., None], 1.0001)
    f = (-u + v) * 0.7 / np.maximum(R, 0.05) if forme != 'carre' else np.where(np.abs(u) > np.abs(v), -np.sign(u), np.sign(v)); b = np.clip((r - 0.7) / 0.12, 0, 1)
    g = jour * (0.95 + 0.18 * (v - u)) * (1 - b) + jour * np.where(f > 0, 1.9, 0.5) * b; c = lin(ton) * g[..., None]
    if forme == 'rond': c = lin(ton) * (jour * (0.62 + 0.6 * np.clip(1 - r * r, 0, 1) + 0.35 * (v - u)))[..., None]
    c += (0.5 * jour * np.exp(-((u + 0.42) / 0.2) ** 2 - ((v - 0.46) / 0.12) ** 2))[..., None] * lin((255, 226, 190))
    clair = lin(BLANC if np.mean(ton) < 170 else (120, 62, 36)) * 1.5; d = r < 0.74
    M = {'raies': np.abs(((u + v * 0.6) * 2.2) % 1 - 0.5) < 0.17, 'croix': (np.abs(u - v) < 0.13) | (np.abs(u + v) < 0.13), 'filet': np.abs(v - 0.3 * np.sin(u * 7)) < 0.15, 'point': R < 0.34, 'cadre': (r > 0.5) & (r < 0.66), 'feuille': (u * u / 0.3 + (v - 0.4 * u) ** 2 / 0.05) < 1, 'noix': (u * u / 0.34 + v * v / 0.2) < 1, 'demi': u + v > 0.25}.get(decor)
    if M is not None: c = np.where((d & M)[..., None], {'point': lin(OR) * 1.9, 'feuille': lin(OR) * 1.8, 'noix': lin((206, 146, 84)) * (1.1 + 0.8 * (v - u))[..., None], 'demi': lin((206, 60, 84)) * 1.6}.get(decor, clair), c)
    p._poser(z, r < 1, np.full(X.shape, 0.03), np.clip(c, 0, 2.55), 1.0001)


def macaron(p, x, y, l, h, c, jour=1.5):
    """Un macaron vu de chant : deux coques bombées, leur collerette, la crème entre elles."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y - h / 2, y + h / 2)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / (h / 2); r = np.where(np.abs(u) < 0.3, 0.86, np.sqrt(np.clip(1 - ((np.abs(u) - 0.3) / 0.75) ** 2.6, 0, 1))); g = jour * (0.72 + 0.5 * v * (v > 0) + 0.3 * v * (v < 0) + 0.8 * np.exp(-((v - 0.5) / 0.16) ** 2) * (np.abs(u) > 0.3) - 0.2 * u)
    col = np.where((np.abs(u) < 0.2)[..., None], (0.35 * lin(c) + 0.6 * lin((250, 236, 214))) * 1.1, lin(c)); col = np.where(((np.abs(u) > 0.2) & (np.abs(u) < 0.36))[..., None], col * 0.62, col); p._poser(z, np.abs(v) < r, np.full(X.shape, 0.03), np.clip(col * g[..., None], 0, 2.5), 1.0001)


def grains(p, x0, x1, y0, y1, R, tons, r, genre, jour=1.3):
    """Des bonbons en vrac derrière un verre : billes, dragées, caramels emballés, bâtons rayés ; des creux sombres, des éclats."""
    z, X, Y = p._zone(x0, x1, y0, y1)
    if X is None: return
    p.c[z] = lin(tons[0]) * 0.35; p.g[z] = 1.0001; p.e[z] = 0
    if genre == 'batons':
        n = max(3, round((x1 - x0) / (r * 1.5))); w = (x1 - x0) / n; k = np.clip(((X - x0) / w).astype(int), 0, n - 1); t = ((X - x0) / w) % 1 * 2 - 1; T = np.array([lin(tons[i % len(tons)]) for i in range(n)])[k]; b = ((Y / (r * 1.7) + t * 0.35 + k * 0.37) % 1 < 0.45)[..., None]; p.c[z] = np.clip(np.where(b, lin((250, 244, 236)), T) * (jour * (0.5 + 0.75 * (1 - t * t) + 0.4 * (np.abs(t + 0.35) < 0.18)))[..., None], 0, 2.5); return
    rang = 0; y = y0 - r * 0.2
    while y < y1 + r * 0.4:
        x = x0 - r * (0.2 + 0.9 * (rang % 2))
        while x < x1 + r:
            c = teinte(R, R.choice(tons), 0.1); a, b = r * R.uniform(0.92, 1.12), r * R.uniform(0.92, 1.12); t = R.uniform(-0.8, 0.8)
            if genre == 'dragees': a, b = a * 1.25, b * 0.8
            xx, yy = x + R.uniform(-0.2, 0.2) * r, y + R.uniform(-0.2, 0.2) * r; q, U, V = p._zone(max(x0, xx - a * 1.2), min(x1, xx + a * 1.2), max(y0, yy - a * 1.2), min(y1, yy + a * 1.2))
            if U is not None:
                u, v = (U - xx) * math.cos(t) + (V - yy) * math.sin(t), (V - yy) * math.cos(t) - (U - xx) * math.sin(t); u, v = u / a, v / b; m = (np.maximum(np.abs(u) * 0.95, np.abs(v)) if genre == 'papillotes' else np.hypot(u, v)); s = ((V - yy) - (U - xx) * 0.6) / r; g = jour * (0.72 + 0.5 * s) + 1.1 * jour * np.exp(-(((U - xx) / r + 0.32) / 0.2) ** 2 - (((V - yy) / r - 0.38) / 0.2) ** 2)
                if genre == 'papillotes': g = g * (0.8 + 0.5 * (np.abs(u) < 0.45))
                p._poser(q, m < 1, np.full(U.shape, 0.0), np.clip(lin(c) * np.clip(g, 0.2, 3)[..., None], 0, 2.5), 1.0001)
            x += r * 1.8
        y += r * 1.5; rang += 1


SUCRES = {'billes': (((214, 44, 60), (246, 190, 60), (70, 150, 90), (60, 120, 190), (240, 130, 50)), 'billes', 0.86), 'dragees': (((246, 190, 200), (250, 244, 236), (176, 208, 230), (206, 190, 226)), 'dragees', 0.9), 'caramels': (((232, 176, 78), (206, 128, 50), (244, 206, 120)), 'papillotes', 0.8),
          'gommes': (((196, 30, 60), (226, 60, 90), (240, 120, 130)), 'billes', 0.88), 'menthes': (((130, 206, 178), (226, 244, 236), (90, 180, 150)), 'dragees', 0.82), 'batons': (((214, 50, 66), (240, 150, 170), (84, 160, 120), (244, 180, 60)), 'batons', 0.94)}
def vitre(v, plein):
    """Le verre d'un bocal, posé sur l'image de son contenu : bords plus sombres, deux reflets, le vide au-dessus des bonbons."""
    h, l = v.shape[:2]; Y, X = np.meshgrid(1 - (np.arange(h) + 0.5) / h, (np.arange(l) + 0.5) / l * 2 - 1, indexing='ij'); vide = Y > plein
    v = np.where(vide[..., None], lin((206, 216, 212)) * (0.7 + 0.35 * X ** 2)[..., None], v); v = v * np.where(np.abs(X) > 0.86, 0.6, 1.0)[..., None] * (1 - 0.35 * (np.abs(Y - 0.03) < 0.03))[..., None]
    return np.clip(v + (1.1 * np.exp(-((X + 0.55) / 0.07) ** 2) + 0.45 * np.exp(-((X - 0.62) / 0.05) ** 2))[..., None] * (0.5 + 0.5 * (Y > 0.12))[..., None], 0, 2.5)
def bocal(p, R, x, y, l, h, sucre, jour=1.3, couvercle=OR):
    """Un bocal peint sur le mur : corps de verre plein de bonbons, épaule, couvercle, étiquette à filets."""
    tons, genre, plein = SUCRES[sucre]; H = h * 0.82; grains(p, x - l / 2, x + l / 2, y, y + H * plein, R, tons, 0.017, genre, jour); z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + H); u, v = (X - x) / (l / 2), (Y - y) / H; vide = v > plein
    c = np.where(vide[..., None], lin((222, 226, 216)) * (jour * (0.62 + 0.3 * u * u))[..., None], p.c[z]) * np.where(np.abs(u) > 0.84, 0.55, 1.0)[..., None] + (1.0 * np.exp(-((u + 0.55) / 0.1) ** 2))[..., None]
    e = (np.abs(u) < 0.5) & (v > 0.3) & (v < 0.62); c = np.where(e[..., None], lin((250, 240, 216)) * 1.35, c); c = np.where((e & (np.abs(v - 0.48) < 0.05) & (np.abs(u) < 0.34))[..., None], lin((110, 60, 50)), c); p.c[z] = np.clip(c, 0, 2.5); p.g[z] = 1.0001; p.e[z] = 0.05
    for a, b, w in ((H, H + 0.018, 0.84), (H + 0.012, h - 0.02, 1.0)): p._poser(*(lambda z, X, Y: (z, np.abs(X - x) < l / 2 * w, np.full(X.shape, 0.06), BE.metal((X - x) / (l / 2 * w), couvercle), 1.0001))(*p._zone(x - l / 2 * w, x + l / 2 * w, y + a, y + b)))
    p.boite(x - 0.014, x + 0.014, y + h - 0.02, y + h, 0.06, couvercle, 1.7)


def tablette(p, x, y, l, h, c, jour=1.4, filet=OR):
    """Une tablette dans son papier : bande d'étiquette, filets d'or, arête claire à gauche, sombre à droite."""
    z, X, Y = p._zone(x, x + l, y, y + h)
    if X is None: return
    u, v = (X - x) / l, (Y - y) / h; g = jour * (0.86 + 0.25 * v) * np.where(u < 0.1, 1.45, np.where(u > 0.9, 0.5, 1.0)); q = lin(c) * g[..., None]; e = (u > 0.18) & (u < 0.82) & (v > 0.5) & (v < 0.8); q = np.where(e[..., None], lin((248, 236, 208) if np.mean(c) < 185 else (110, 60, 40)) * jour, q)
    q = np.where((np.abs(v - 0.16) < 0.025) | (np.abs(v - 0.22) < 0.012) | (np.abs(v - 0.9) < 0.025), 1, 0)[..., None] * (lin(filet) * jour * 1.25 - q) + q; q = np.where((e & (np.abs(v - 0.65) < 0.04) & (np.abs(u - 0.5) < 0.2))[..., None], lin(OR) * jour, q); p._poser(z, np.ones(X.shape, bool), np.full(X.shape, 0.05), np.clip(q, 0, 2.5), 1.0001)
def ballotin(p, x, y, l, h, c, rub, jour=1.3):
    """Un ballotin peint : boîte évasée, rabats, ruban et nœud."""
    z, X, Y = p._zone(x - l * 0.6, x + l * 0.6, y, y + h * 1.25)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / h; w = 0.8 + 0.2 * np.clip(v, 0, 1); q = lin(c) * (jour * (0.72 + 0.36 * v) * np.where(u > 0.62 * w, 0.62, 1.0))[..., None]; q = np.where((np.abs(v - 0.82) < 0.015)[..., None], q * 0.5, q); q = np.where(((np.abs(u) < 0.1) | (np.abs(v - 0.45) < 0.07))[..., None], lin(rub) * jour * 1.1, q); p._poser(z, (np.abs(u) < w) & (v < 1), np.full(X.shape, 0.05), q, 1.0001)
    n = ((np.abs(u) - 0.26) / 0.24) ** 2 + ((v - 1.08 - 0.14 * np.abs(u)) / 0.13) ** 2 < 1; p._poser(z, n, np.full(X.shape, 0.06), lin(rub) * (jour * (0.8 + 0.8 * (np.abs(u) < 0.26)))[..., None], 1.0001)


def cabosses(u, v):
    """Des cabosses de cacao, l'une ouverte sur ses fèves : l'image de la maison, sans nom."""
    c = np.ones((*u.shape, 3)) * lin((236, 206, 160)) * (0.55 + 0.7 * v)[..., None]
    for x, y, a, l, w, t in ((0.66, 0.68, 1.1, 0.34, 0.17, (206, 92, 34)), (0.28, 0.6, 1.9, 0.36, 0.18, (228, 160, 48)), (0.52, 0.27, 0.25, 0.42, 0.2, (150, 48, 34))):
        X, Y = (u - x), (v - y) * 1.5; s, q = (X * math.cos(a) + Y * math.sin(a)) / l, (Y * math.cos(a) - X * math.sin(a)) / w; r = np.sqrt(np.clip(1 - np.abs(s) ** 2.4, 0, 1)) * (1 - 0.18 * s); m = np.abs(q) < r; t_ = q / np.maximum(r, 0.05); g = (0.55 + 0.75 * np.clip(0.4 + 0.6 * t_, 0, 1)) * (0.75 + 0.3 * np.cos(np.arcsin(np.clip(t_, -1, 1)) * 8))
        c *= (1 - 0.45 * np.clip(1.25 - np.hypot(s, q + 0.35), 0, 1))[..., None]; c = np.where(m[..., None], lin(t) * (1.7 * g)[..., None], c)
        if y < 0.3:
            n = (np.abs(s) < 0.8) & (np.abs(q - 0.05) < r * 0.72); c = np.where(n[..., None], lin((250, 232, 200)) * 1.35, c)
            for k in range(12): a_, b_ = -0.62 + 0.25 * (k % 6), 0.3 - 0.5 * (k // 6); e = ((s - a_) / 0.11) ** 2 + ((q - b_) / 0.21) ** 2; c = np.where((e < 1)[..., None], lin((206, 150, 120)) * (0.7 + 0.8 * (1 - np.clip(e, 0, 1)))[..., None], c)
    return c
def pastilles(u, v):
    """Des sucettes et des berlingots, très près : l'image de la confiserie."""
    c = np.ones((*u.shape, 3)) * lin((250, 214, 206)) * (0.8 + 0.4 * v)[..., None]
    for x, y, r, a, b in ((0.34, 0.7, 0.25, (214, 44, 76), (255, 246, 240)), (0.72, 0.47, 0.21, (44, 150, 150), (250, 236, 150)), (0.3, 0.32, 0.18, (240, 150, 50), (255, 244, 226))):
        X, Y = u - x, (v - y) * 1.5; R, T = np.hypot(X, Y), np.arctan2(Y, X); c = np.where(((np.abs(X) < 0.014) & (Y < 0))[..., None], lin((250, 246, 238)) * 1.5, c); m = R < r; s = ((T / (2 * math.pi) * 5 + R / r * 1.1) % 1) < 0.5; c = np.where(m[..., None], np.where(s[..., None], lin(a), lin(b)) * (1.4 * (1 - 0.45 * (R / r) ** 5) + 0.6 * np.exp(-((X + r * 0.4) / (r * 0.3)) ** 2 - ((Y - r * 0.45) / (r * 0.18)) ** 2))[..., None], c)
    return c


def _mur_maison():
    """Laque brune et filets de laiton : des niches éclairées, chacune son rayon (tablettes debout, coffrets à ruban, ballotins, truffes sous verre), l'image des cabosses."""
    p = Peinture(MUR, RAYONS[1] - RAYONS[0], (704, 128), (70, 40, 29)); R = random.Random(41); Y = (0.05, 0.41, 0.77, 1.13, 1.46)
    travees = [(0.0, 1.3, 'tablettes'), (1.3, 2.3, 'coffrets'), (2.3, 3.5, 'tablettes'), (3.5, 4.3, 'image'), (4.3, 5.4, 'ballotins'), (5.4, 6.6, 'tablettes'), (6.6, 7.4, 'truffes'), (7.4, 8.28, 'coffrets')]
    for a, b, genre in travees:
        x0, x1 = a + 0.05, b - 0.05
        if genre == 'image': z, X, V = p._zone(x0 + 0.03, x1 - 0.03, 0.1, 1.4); p.c[z] = cabosses((X - x0) / (x1 - x0), (V - 0.1) / 1.3) * 1.15; p.g[z] = 1.0001; [p.boite(*q, 0.06, OR, 1.3) for q in ((x0 + 0.01, x1 - 0.01, 0.08, 0.1), (x0 + 0.01, x1 - 0.01, 1.4, 1.42), (x0 + 0.01, x0 + 0.03, 0.08, 1.42), (x1 - 0.03, x1 - 0.01, 0.08, 1.42))]; continue
        for i, (y, y1) in enumerate(zip(Y, Y[1:])):
            h = y1 - y - 0.03; lueur(p, x0, x1, y, y + h, (232, 184, 124), 1.25, 0.5, 0.42); x = x0 + 0.03 + R.uniform(0, 0.03); n = 0
            while x < x1 - 0.1:
                s = x
                if genre == 'tablettes':
                    c = teinte(R, R.choice(((112, 58, 36), (240, 224, 190), (196, 60, 48), (44, 116, 124), (232, 150, 56), (150, 48, 80), (226, 178, 90), (70, 92, 66), (246, 236, 220))), 0.06); H = h * R.uniform(0.62, 0.8); l = H * 0.5
                    for k in range(R.randint(3, 6)):
                        if x + l > x1 - 0.02: break
                        tablette(p, x, y, l, H, c); x += l + R.uniform(0.006, 0.014)
                elif genre == 'ballotins':
                    c, r = R.choice((((122, 70, 46), (240, 200, 120)), ((246, 234, 208), (178, 40, 56)), ((226, 170, 84), (104, 54, 34)), ((44, 110, 116), (246, 226, 176)))); H = h * R.uniform(0.5, 0.68); l = H * 1.05
                    for k in range(R.randint(2, 3)):
                        if x + l > x1 - 0.02: break
                        ballotin(p, x + l / 2, y, l, H, c, r); x += l + 0.02
                elif genre == 'truffes': l = 0.17; bocal(p, R, min(x + l / 2, x1 - l / 2), y, l, h * 0.92, 'caramels' if (n + i) % 2 else 'dragees'); x += l + 0.035
                else:
                    l = R.uniform(0.2, 0.32); c = R.choice(((124, 72, 48), (242, 228, 198), (178, 46, 52), (226, 176, 92), (46, 104, 112))); r = (246, 220, 160) if np.mean(c) < 150 else (120, 62, 40); yy = y
                    if x + l > x1: break
                    for k in range(R.randint(2, 4)):
                        q = R.uniform(0.055, 0.085); dx = 0.012 * k; z, X, V = p._zone(x + dx, x + l - dx, yy, yy + q); g = 1.35 * (0.8 + 0.35 * (V - yy) / q) * np.where(V > yy + q * 0.6, 1.12, 0.92) * np.where(np.abs(V - yy - q * 0.6) < 0.007, 0.5, 1); w = np.abs(X - x - l / 2) < 0.014; p._poser(z, np.ones(X.shape, bool), np.full(X.shape, 0.05), np.where(w[..., None], lin(r), lin(c)) * g[..., None], 1.0001); yy += q
                    for g in (-1, 1): p.boule(x + l / 2 + g * 0.026, yy + 0.014, 0.028, 0.015, 0.06, r, g * 0.5, 0.5, 1.4)
                    x += l + 0.02
                ombre(p, s, x, y, 0.025); x += R.uniform(0.015, 0.05); n += 1
            p.boite(x0, x1, y1 - 0.03, y1 - 0.01, 0.06, OR, 1.45); p.boite(x0, x1, y1 - 0.01, y1, 0.06, (92, 54, 38), 1.2)
        for q in ((x0 - 0.012, x0), (x1, x1 + 0.012)): p.boite(*q, 0.05, 1.46, 0.07, OR, 1.1)
    p.boite(0, MUR, 0, 0.03, 0.08, OR, 1.1); return p.finir(lambda X, Y: 0.95 + 0.4 * np.exp(-((Y - 1.4) / 0.5) ** 2))


def _mur_confiserie():
    """Des boiseries menthe à colonnettes et frontons ronds : bocaux par couleurs, tiroirs de faïence, bouquets de sucettes, boîtes rayées."""
    p = Peinture(MUR, RAYONS[1] - RAYONS[0], (704, 128), (160, 200, 184)); R = random.Random(52); noms = list(SUCRES)
    travees = [(0.0, 1.24, 'bocaux'), (1.24, 2.2, 'boites'), (2.2, 3.44, 'bocaux'), (3.44, 4.2, 'image'), (4.2, 5.44, 'bocaux'), (5.44, 6.2, 'tiroirs'), (6.2, 7.36, 'bocaux'), (7.36, 8.28, 'boites')]
    for j, (a, b, genre) in enumerate(travees):
        x0, x1 = a + 0.07, b - 0.07; m = (a + b) / 2
        if genre == 'image': z, X, V = p._zone(x0, x1, 0.03, 1.2); p.c[z] = pastilles((X - x0) / (x1 - x0), (V - 0.03) / 1.17) * 1.15; p.g[z] = 1.0001; [p.boite(*q, 0.05, (252, 246, 236), 1.2) for q in ((x0 - 0.02, x1 + 0.02, 0.0, 0.04), (x0 - 0.02, x1 + 0.02, 1.2, 1.23), (x0 - 0.02, x0, 0.0, 1.23), (x1, x1 + 0.02, 0.0, 1.23))]
        elif genre == 'tiroirs':
            for i in range(4):
                for k in range(3): w = (x1 - x0) / 3; xx, yy = x0 + w * k, 0.05 + 0.3 * i; p.boite(xx + 0.008, xx + w - 0.008, yy, yy + 0.28, 0.03, teinte(R, ((244, 190, 192), (250, 236, 206), (186, 214, 232))[(i + k) % 3], 0.04), 1.1); p.boite(xx + w * 0.2, xx + w * 0.8, yy + 0.15, yy + 0.21, 0.03, (252, 248, 238), 1.25); p.boite(xx + w * 0.32, xx + w * 0.68, yy + 0.175, yy + 0.184, 0.031, (120, 80, 80), 0.9); p.boule(xx + w / 2, yy + 0.085, 0.018, 0.018, 0.03, OR, g=1.0)
        else:
            for i, y in enumerate((0.04, 0.44, 0.84)):
                h = 0.365; lueur(p, x0, x1, y, y + h, (252, 224, 214), 1.4, 0.85, 0.85); x = x0 + 0.02
                if genre == 'bocaux':
                    n = 5 if i else 4; w = (x1 - x0 - 0.02) / n
                    for k in range(n): bocal(p, R, x + w * (k + 0.5), y, min(0.2, w * R.uniform(0.8, 0.9)), h * R.uniform(0.76, 0.92) if i else h * 0.92, noms[(k * 2 + i * 3 + j) % 6 if k % 2 else (k + i + j) % 6], 1.35, OR if (i + j) % 2 else (240, 236, 228))
                else:
                    while x < x1 - 0.14:
                        l = R.uniform(0.14, 0.2); c = R.choice(((236, 120, 140), (120, 190, 180), (246, 200, 90), (180, 160, 216), (250, 240, 226))); H = h * R.uniform(0.45, 0.72); s = x
                        if R.random() < 0.45: ballotin(p, x + l / 2, y, l, H * 0.85, c, (252, 246, 238) if np.mean(c) < 225 else (214, 60, 90))
                        else: z, X, V = p._zone(x, x + l, y, y + H); u = (X - x) / l * 2 - 1; t = np.arcsin(np.clip(u, -1, 1)); g = 1.3 * (0.55 + 0.55 * np.cos(t) + 0.4 * np.exp(-((u + 0.45) / 0.14) ** 2)); r = (t * 5.2) % 2 < 1; co = V > y + H * 0.8; p._poser(z, np.ones(X.shape, bool), np.full(X.shape, 0.05), np.clip(np.where((r & ~co)[..., None], lin((252, 246, 236)), lin(c)) * (g * np.where(np.abs(V - y - H * 0.8) < 0.008, 0.5, 1))[..., None], 0, 2.5), 1.0001)
                        x += l + R.uniform(0.012, 0.03); ombre(p, s, x, y, 0.025)
                p.boite(x0, x1, y - 0.035, y, 0.07, (250, 244, 232), 1.15)
        z, X, V = p._zone(x0, x1, 1.2 if genre != 'image' else 1.23, 1.5); p._poser(z, ((X - m) / ((x1 - x0) / 2)) ** 2 + ((V - 1.2) / 0.2) ** 2 > 1, np.full(X.shape, 0.09), (166, 206, 190), 1.0)   # le fronton rond
        t = np.abs(np.sqrt(((X - m) / ((x1 - x0) / 2)) ** 2 + ((V - 1.2) / 0.2) ** 2) - 1.03) < 0.045; p._poser(z, t, np.full(X.shape, 0.1), (252, 246, 234), 1.2)
        for x in (a, b): p.boite(max(0, x - 0.07), min(MUR, x + 0.07), 0, 1.5, 0.1, (172, 210, 194)); p.boite(max(0, x - 0.03), min(MUR, x + 0.03), 0.06, 1.36, 0.12, (250, 244, 232), 1.05); p.boite(max(0, x - 0.05), min(MUR, x + 0.05), 1.36, 1.4, 0.13, (240, 196, 110), 1.15)
    p.boite(0, MUR, 0, 0.03, 0.12, (250, 244, 232), 1.1); p.boite(0, MUR, 1.47, 1.5, 0.12, (250, 244, 232), 1.1); return p.finir(lambda X, Y: 1.0 + 0.3 * np.exp(-((Y - 1.35) / 0.5) ** 2))


def plateau_peint(rangs, texels=(128, 80), fond=(232, 210, 172), l=0.36, h=0.225):
    """Un plateau de comptoir : une rangée par recette, jamais deux voisines pareilles, une petite étiquette blanche devant chacune ; `rangs` [(ton, décor, forme, caissette)] ou un nom de macaron."""
    p = Peinture(l, h, texels, fond); R = random.Random(len(rangs) * 7 + sum(len(str(r)) for r in rangs)); n = len(rangs); w = l / n; p.g[:] = 1.0001; p.c *= 0.8
    for k, r in enumerate(rangs):
        x = w * (k + 0.5)
        if isinstance(r, str):
            m = 9; s = (h - 0.04) / m; z, X, Y = p._zone(x - w * 0.46, x + w * 0.46, 0.03, h); p.c[z] *= 0.55
            for i in range(m): _couche(p, x + R.uniform(-0.001, 0.001), 0.034 + s * (i + 0.5), w * 0.84, s * 1.02, teinte(R, MACARONS[r], 0.05))
        else:
            ton, decor, forme, coupe = r; m = round((h - 0.035) / (w * 0.88)); s = (h - 0.035) / m
            for i in range(m): bonbon(p, x + R.uniform(-0.0012, 0.0012), 0.03 + s * (i + 0.5), w * (0.74 if coupe else 0.86), w * (0.74 if coupe else 0.86), teinte(R, ton, 0.06), decor, forme, 1.65, coupe, R.uniform(-0.07, 0.07))
        p.boite(x - w * 0.36, x + w * 0.36, 0.005, 0.021, 0.01, (255, 252, 244), 1.5); p.boite(x - w * 0.22, x + w * 0.22, 0.011, 0.014, 0.011, (110, 70, 54), 0.9)
    return p.finir()
def _couche(p, x, y, l, h, c):
    """Un macaron d'une rangée, vu de trois quarts : la tranche de deux coques et de leur crème."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y - h / 2, y + h / 2)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / (h / 2); r = np.sqrt(np.clip(1 - np.abs(v * 0.8) ** 3, 0, 1)); g = 1.45 * (0.62 + 0.5 * np.sqrt(np.clip(1 - u * u, 0, 1)) + 0.28 * v + 0.7 * np.exp(-((u + 0.4) / 0.16) ** 2) * (np.abs(v) > 0.3)); q = np.where((np.abs(v) < 0.26)[..., None], 0.3 * lin(c) + 0.65 * lin((252, 238, 216)), lin(c)); q = np.where((np.abs(v) > 0.86)[..., None], q * 0.45, q); p._poser(z, np.abs(u) < r, np.full(X.shape, 0.02), np.clip(q * g[..., None], 0, 2.5), 1.0001)


DESSUS = ((NOIR, 'raies'), (LAIT, 'point'), (BLANC, 'raies'), (NOIR, 'croix'), (LAIT, 'noix'), (NOIR, 'feuille'), (VIFS[0], 'filet'), (VIFS[1], 'filet'), (NOIR, 'point'), (LAIT, 'filet'), (NOIR, 'demi'), (OR, 'cadre'), (VIFS[2], 'raies'), (NOIR, 'cadre'), (VIFS[3], 'point'), (LAIT, 'croix'))
PAPIERS = ((120, 62, 40), (244, 228, 194), (190, 46, 62), (44, 122, 130), (234, 154, 60), (76, 100, 72), (238, 186, 196), (54, 62, 96))
def peindre(A):
    """Les images du métier, dans une palette ou un atelier : les deux murs l'un sous l'autre, les plateaux, puis les petites images."""
    A.fond(np.concatenate([_mur_maison(), _mur_confiserie()]) * np.array((1.04, 1.0, 0.93))); C = (228, 178, 92)
    A.tuile('plateau-0', plateau_peint(((NOIR, 'raies', 'carre', None), (LAIT, 'point', 'rond', C), (BLANC, 'raies', 'carre', None), (NOIR, 'feuille', 'carre', None), (VIFS[0], 'filet', 'coeur', None), (LAIT, 'noix', 'carre', None), (NOIR, 'croix', 'carre', None))), 0.5)
    A.tuile('plateau-1', plateau_peint(((LAIT, 'filet', 'carre', None), (VIFS[1], 'filet', 'rond', None), (NOIR, 'point', 'carre', None), (BLANC, 'demi', 'rond', C), (NOIR, 'cadre', 'carre', None), (VIFS[2], 'raies', 'rond', None), (LAIT, 'croix', 'carre', None))), 0.5)
    A.tuile('plateau-2', plateau_peint(('rose', 'pistache', 'citron', 'framboise', 'lavande', 'caramel')), 0.8)
    A.tuile('plateau-3', plateau_peint((((226, 60, 60), '', 'carre', None), ((250, 190, 60), '', 'carre', None), ((120, 170, 70), '', 'carre', None), ((160, 40, 90), '', 'carre', None), ((244, 130, 50), '', 'carre', None), ((250, 232, 200), 'noix', 'carre', None))), 0.8)
    p = Peinture(0.27, 0.18, (96, 64), (104, 58, 38)); R = random.Random(5); p.g[:] = 1.3                                  # l'intérieur d'un coffret ouvert
    for i in range(24): x, y = 0.0225 + 0.045 * (i % 6), 0.0225 + 0.045 * (i // 6); t, d = DESSUS[(i * 5 + i // 6) % 16]; bonbon(p, x, y, 0.031, 0.031, teinte(R, t, 0.05), d, 'rond' if i % 3 == 1 else 'carre', 1.8, (240, 196, 110))
    boite = p.finir(); p = Peinture(0.64, 0.16, (192, 48))
    for i, c in enumerate(PAPIERS): tablette(p, 0.08 * i, 0, 0.08, 0.16, c, 1.5)
    A.tuile('tablettes', p.finir(), 0.5); p = Peinture(0.72, 0.18, (128, 32), (60, 34, 24))
    for i, (t, d) in enumerate(DESSUS): x, y = 0.045 + 0.09 * (i % 8), 0.135 - 0.09 * (i // 8); z, X, Y = p._zone(x - 0.045, x + 0.045, y - 0.045, y + 0.045); p.c[z] = lin(t) * 1.7; p.g[z] = 1.0001; bonbon(p, x, y, 0.088, 0.088, t, d, 'carre', 1.75)
    A.tuile('dessus', p.finir(), 0.45); p = Peinture(0.6, 0.2, (96, 32)); v = 1 - 2 * (np.arange(64) + 0.5) / 64
    for i, (a, b) in enumerate((((214, 40, 72), (255, 246, 240)), ((40, 150, 150), (250, 232, 130)), ((240, 140, 40), (250, 200, 214)))): X, Y = (np.arange(64) + 0.5) / 32 - 1, v; X, Y = np.meshgrid(X, Y); r, t = np.hypot(X, Y), np.arctan2(Y, X); s = ((t / (2 * math.pi) * 4 + r * 1.2) % 1) < 0.5; p.c[:, 64 * i:64 * i + 64] = np.where(s[..., None], lin(a), lin(b)) * (1.45 * (1 - 0.4 * r ** 5) + 0.7 * np.exp(-((X + 0.4) / 0.25) ** 2 - ((Y - 0.45) / 0.14) ** 2))[..., None]
    p.g[:] = 1.0001; A.tuile('sucettes', p.finir(), 0.4)
    for n, (tons, genre, plein) in SUCRES.items(): p = Peinture(0.2, 0.15, (64, 48)); R = random.Random(len(n) * 3); grains(p, 0, 0.2, 0, 0.15, R, tons, 0.0135, genre, 1.5); A.tuile('v-' + n, vitre(p.finir(), plein), 0.3)
    V, U = np.meshgrid(1 - (np.arange(144) + 0.5) / 144, (np.arange(96) + 0.5) / 96, indexing='ij'); A.tuile('image-cacao', cabosses(U, V) * 1.25, 0.7); A.tuile('image-sucre', pastilles(U, V) * 1.25, 0.7); A.tuile('coffret', boite, 0.5)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def brille(A, P, mat, n, k=1.5, dur=0.7): A.face(P, mat, n, k=luit(n, k, dur))
def bonbons(tops, graine, fond='c-ivoire'):
    """Un plateau de bonbons en relief, cinq rangs de six : le dessus peint d'un décor, les flancs brillants, chacun un peu de travers."""
    def f(A):
        R = random.Random(graine); w, p = 0.2, 0.155; A.bloc(-w, w, -p, p, 0.02, 0.032, fond, 'fgdah'); A.bloc(-w - 0.004, w + 0.004, -p - 0.004, p + 0.004, 0.012, 0.02, 'laiton', 'fgdah'); [A.bloc(x - 0.012, x + 0.012, -p + 0.02, p - 0.02, 0, 0.012, 'laiton', 'fgd') for x in (-w + 0.03, w - 0.03)]
        for i in range(5):
            for k in range(6):
                if R.random() < 0.06: continue                                       # un bonbon déjà vendu
                x, y, a, r, h = (k - 2.5) * 0.064 + R.uniform(-0.002, 0.002), (i - 2) * 0.058 + R.uniform(-0.002, 0.002), R.uniform(-0.09, 0.09), 0.0215 * R.uniform(0.95, 1.05), 0.021 * R.uniform(0.92, 1.1); t = tops[(k + (i // 3) * 3) % len(tops)]; m = ('c-choco', 'c-lait', 'c-ivoire', 'c-choco', 'c-lait', 'c-choco', 'c-framboise', 'c-lagon', 'c-choco', 'c-lait', 'c-choco', 'c-or', 'c-orange', 'c-choco', 'c-pistache', 'c-lait')[t]; c, q = math.cos(a), math.sin(a)
                B, H = ([(x + (u * c - v * q) * r * e, y + (u * q + v * c) * r * e) for u, v in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for e in (1.12, 0.94)); z = 0.032
                for j, n in enumerate(((0, 1), (1, 0), (-1, 0))): g = (0, 1, 3)[j]; g1 = (g + 1) % 4; n = (n[0] * c - n[1] * q, n[0] * q + n[1] * c, 0.35); brille(A, [(*B[g], z), (*B[g1], z), (*H[g1], z + h), (*H[g], z + h)], m, n, 1.35)
                u0, v0 = (t % 8) / 8, 0.5 - (t // 8) * 0.5; A.face([(*H[3], z + h), (*H[2], z + h), (*H[1], z + h), (*H[0], z + h)][::-1], ('dessus', (u0 + 0.006, v0 + 0.024, u0 + 0.119, v0 + 0.476)), (0, 0, 1))
    return f
def presente(nom, cadre='laiton', l=0.36, p=0.2, monte=0.12):
    """Un plateau peint, incliné vers la rue sur son pupitre : le même qu'au comptoir."""
    def f(A):
        a, b = (-l / 2, l / 2); A.face([(a, p / 2, 0.02), (b, p / 2, 0.02), (b, -p / 2, 0.02 + monte), (a, -p / 2, 0.02 + monte)], (nom, (0, 0, 1, 1)), (0, monte, p)); A.pan(a - 0.008, b + 0.008, 0, 0.03, p / 2 + 0.008, cadre); A.plat(a - 0.008, b + 0.008, p / 2, p / 2 + 0.008, 0.03, cadre); A.pan(a - 0.008, b + 0.008, 0, 0.03 + monte, -p / 2 - 0.004, cadre, dos=True)
        for x, g in ((a - 0.008, -1), (b + 0.008, 1)): A.face([(x, p / 2 + 0.008, 0), (x, -p / 2 - 0.004, 0), (x, -p / 2 - 0.004, 0.03 + monte), (x, p / 2 + 0.008, 0.03)], cadre, (g, 0, 0)); A.face([(x, p / 2, 0.03), (x, -p / 2, 0.03 + monte), (x - g * 0.008, -p / 2, 0.03 + monte), (x - g * 0.008, p / 2, 0.03)], cadre, (0, monte, p))
    return f
def ouvert(mat, rub):
    """Un coffret ouvert : vingt-quatre bonbons dans leurs caissettes dorées, le couvercle debout derrière, doublé d'ivoire."""
    def f(A):
        l, p, h = 0.33, 0.22, 0.05; z = 0.034; A.bloc(-l / 2, l / 2, -p / 2, p / 2, 0, h, mat, 'fgda'); e = 0.01; A.face([(-l / 2 + e, p / 2 - e, z), (l / 2 - e, p / 2 - e, z), (l / 2 - e, -p / 2 + e, z + 0.006), (-l / 2 + e, -p / 2 + e, z + 0.006)], ('coffret', (0, 0, 1, 1)), (0, 0, 1))
        for a, b, c, d in ((-l / 2, l / 2, p / 2 - e, p / 2), (-l / 2, l / 2, -p / 2, -p / 2 + e), (-l / 2, -l / 2 + e, -p / 2, p / 2), (l / 2 - e, l / 2, -p / 2, p / 2)): A.plat(a, b, c, d, h, 'c-or')
        A.pan(-l / 2 + e, l / 2 - e, z, h, -p / 2 + e, 'c-ivoire'); [A.joue(x, -p / 2, p / 2, z, h, 'c-ivoire', g) for x, g in ((-l / 2 + e, 1), (l / 2 - e, -1))]
        def q(x, y, w): return (x, -p / 2 - 0.004 - y * 0.26 - w * 0.96, h * 0.5 + y * 0.96 - w * 0.26)                   # le couvercle, penché en arrière
        H = 0.23; A.face([q(-l / 2, 0, 0.03), q(l / 2, 0, 0.03), q(l / 2, H, 0.03), q(-l / 2, H, 0.03)], 'c-ivoire', (0, 1, 0.27), k=1.25); A.face([q(-l / 2, 0, 0.034), q(l / 2, 0, 0.034), q(l / 2, H, 0.034), q(-l / 2, H, 0.034)], mat, (0, -1, -0.27))
        for u0, u1, v0, v1 in ((-l / 2, l / 2, 0, 0.012), (-l / 2, l / 2, H - 0.012, H), (-l / 2, -l / 2 + 0.012, 0, H), (l / 2 - 0.012, l / 2, 0, H)): A.face([q(u0, v0, 0), q(u1, v0, 0), q(u1, v1, 0), q(u0, v1, 0)], mat, (0, 1, 0.27))
        for x, g in ((-l / 2, -1), (l / 2, 1)): [A.face([q(x + g * -t, 0, 0), q(x + g * -t, H, 0), q(x + g * -t, H, 0.034), q(x + g * -t, 0, 0.034)], mat, (g * s, 0, 0)) for t, s in ((0, 1), (0.012, -1))]
        for y, s in ((H, 1), (H - 0.012, -1)): A.face([q(-l / 2, y, 0), q(l / 2, y, 0), q(l / 2, y, 0.034), q(-l / 2, y, 0.034)], mat, (0, 0, s))
        A.pan(-l / 2, l / 2, 0.018, 0.028, p / 2 + 0.001, rub)
    return f
def tablettes(ordre, graine):
    """Sept tablettes debout dans leur râtelier de laiton, un peu décalées ; une huitième couchée devant."""
    def f(A):
        R = random.Random(graine); A.bloc(-0.31, 0.31, -0.06, 0.06, 0, 0.014, 'laiton', 'fgdah'); A.pan(-0.31, 0.31, 0.04, 0.052, 0.062, 'laiton'); [A.bloc(x - 0.004, x + 0.004, 0.05, 0.062, 0.014, 0.052, 'laiton', 'fgd') for x in (-0.306, 0.306)]
        for i, t in enumerate(ordre):
            x = (i - 3) * 0.087; h, w, y, a = 0.175 * R.uniform(0.96, 1.05), 0.04, R.uniform(-0.01, 0.018), R.uniform(-0.03, 0.03); q = lambda u, v, e: (x + u + a * v, y + e - v * 0.2, 0.014 + v); u0 = t / 8; m = ('c-choco', 'c-ivoire', 'c-framboise', 'c-lagon', 'c-orange', 'c-feuille', 'c-rose', 'c-nuit')[t]
            for e, n, s in ((0.02, (0, 1, 0.2), 1), (0.006, (0, -1, -0.2), -1)): A.face([q(-s * w, 0, e), q(s * w, 0, e), q(s * w, h, e), q(-s * w, h, e)], ('tablettes', (u0 + 0.004, 0.01, u0 + 0.121, 0.99)), n)
            for g in (-1, 1): A.face([q(g * w, 0, 0.006), q(g * w, 0, 0.02), q(g * w, h, 0.02), q(g * w, h, 0.006)], m, (g, 0, 0))
            A.face([q(-w, h, 0.02), q(w, h, 0.02), q(w, h, 0.006), q(-w, h, 0.006)], 'c-or', (0, 0, 1))
    return f
def geante(mat, choc, k_=1.4):
    """La tablette géante à demi déballée, debout sur sa plinthe : douze carrés en relief, la feuille d'or déchirée, le papier et son étiquette. Lisible à 8 m."""
    def f(A):
        A.bloc(-0.21, 0.21, -0.07, 0.09, 0, 0.03, 'laiton', 'fgdah'); w, c, s = 0.175, math.cos(0.17), math.sin(0.17); q = lambda u, v, e: (u, 0.03 - v * s + e * c, 0.03 + v * c + e * s); N = lambda x, y, z: (x, z * c - y * s, y * c + z * s); H, a, b = 0.56, 2 * w / 3, 0.118; v0 = H - 4 * b
        for i in range(4):
            for j in range(3):
                x0, y0 = -w + a * j, v0 + b * i; O = [(x0, y0), (x0 + a, y0), (x0 + a, y0 + b), (x0, y0 + b)]; t = 0.022; I = [(x0 + t, y0 + t), (x0 + a - t, y0 + t), (x0 + a - t, y0 + b - t), (x0 + t, y0 + b - t)]
                for g, n in enumerate(((0, -1, 0.7), (1, 0, 0.7), (0, 1, 0.7), (-1, 0, 0.7))): h = (g + 1) % 4; brille(A, [q(*O[g], 0), q(*O[h], 0), q(*I[h], 0.02), q(*I[g], 0.02)], choc, N(*n), k_)
                A.face([q(*x, 0.02) for x in I], choc, N(0, 0, 1), k=k_ * (1.05 + 0.13 * ((i * 2 + j) % 3)))
        for x, g in ((-w, -1), (w, 1)): A.face([q(x, 0, -0.03), q(x, 0, 0), q(x, H, 0), q(x, H, -0.03)], choc, (g, 0, 0), k=1.0)
        A.face([q(-w, H, 0), q(w, H, 0), q(w, H, -0.03), q(-w, H, -0.03)], choc, (0, 0, 1), k=1.7); A.face([q(-w, 0, -0.03), q(w, 0, -0.03), q(w, H, -0.03), q(-w, H, -0.03)], mat, N(0, 0, -1)); R = random.Random(3); e = 0.03; W = w + 0.006; n = 9; X = [-W + 2 * W * i / n for i in range(n + 1)]; Y = [v0 + 0.035 + (0.04 if i % 2 else -0.01) + R.uniform(-0.012, 0.012) for i in range(n + 1)]
        for i in range(n): brille(A, [q(X[i], v0 - 0.04, e), q(X[i + 1], v0 - 0.04, e), q(X[i + 1], Y[i + 1], e + 0.012 * (i % 2)), q(X[i], Y[i], e + 0.012 * ((i + 1) % 2))], 'c-or', N(0.8 * (1 if i % 2 else -1), 0.2, 1), 1.35, 1.0)
        A.face([q(-W, 0, e + 0.004), q(W, 0, e + 0.004), q(W, v0 - 0.02, e + 0.004), q(-W, v0 - 0.02, e + 0.004)], mat, N(0, 0, 1))
        for y0, y1, x, m in ((v0 - 0.034, v0 - 0.027, W, 'c-or'), (0.012, 0.019, W, 'c-or')): A.face([q(-x, y0, e + 0.006), q(x, y0, e + 0.006), q(x, y1, e + 0.006), q(-x, y1, e + 0.006)], m, N(0, 0, 1))
        for x, g in ((-W, -1), (W, 1)): A.face([q(x, 0, -0.032), q(x, 0, e + 0.004), q(x, v0 + 0.01, e + 0.004), q(x, v0 + 0.01, -0.032)], mat, (g, 0, 0))
    return f
def cabosse(A):
    """Une cabosse de chocolat moulée, à demi dorée, debout sur son pied de laiton : dix côtes, chacune son éclat."""
    A.tour(0, 0, 0, [(0.085, 0), (0.085, 0.014), (0.02, 0.03), (0.02, 0.075), (0.05, 0.095)], 'laiton', 12); n = 20; P = [(0.03, 0.085), (0.062, 0.115), (0.085, 0.16), (0.094, 0.215), (0.092, 0.27), (0.08, 0.325), (0.061, 0.375), (0.038, 0.415), (0.014, 0.44)]; w = lambda i, j: (lambda t, r, h: (r * (0.88 if i % 2 else 1.07) * math.cos(t) + 0.02 * ((h - 0.085) / 0.35) ** 2, r * (0.88 if i % 2 else 1.07) * math.sin(t), h))(2 * math.pi * i / n, *P[j])
    for j in range(len(P) - 1):
        for i in range(n): t = 2 * math.pi * (i + 0.5) / n + (0.42 if i % 2 == 0 else -0.42); brille(A, [w(i, j), w(i + 1, j), w(i + 1, j + 1), w(i, j + 1)], 'c-or' if j >= 5 else 'c-choco', (math.cos(t), math.sin(t), (P[j][0] - P[j + 1][0]) / (P[j + 1][1] - P[j][1])), 1.35 if j < 5 else 1.0, 0.9)
    A.tour(0.02, 0, 0.43, [(0.016, 0), (0.011, 0.045), (0, 0.047)], 'c-or', 6)
def rocher(A, x, y, z, r, a, mat='c-or'):
    """Une bouchée dans son papier doré : une boule à facettes froissées, sa caissette brune."""
    n, G = 9, (0, 0, r * 0.95); H = [(0.62, 0.0), (1.06, 0.62), (0.98, 1.12), (0.62, 1.68)]; p = lambda i, j: (x + r * H[j][0] * math.cos(a + 2 * math.pi * (i + 0.5 * (j % 2)) / n), y + r * H[j][0] * math.sin(a + 2 * math.pi * (i + 0.5 * (j % 2)) / n), z + r * (H[j][1] + (0.1 * (i % 2) if j == 1 else 0)))
    def f(Q, m, v): e = np.mean(Q, 0) - (x, y, z + r * 0.85); A.face(Q, m, e, k=luit(e, v, 0.95))
    for i in range(n):
        f([p(i, 0), p(i + 1, 0), p(i + 1, 1), p(i, 1)], 'c-choco', (1.0, 1.5)[i % 2]); v = (1.0, 1.35, 0.85, 1.2, 0.95)[(i * 3) % 5]                  # la caissette plissée, puis la feuille froissée
        f([p(i, 1), p(i + 1, 1), p(i + 1, 2)], mat, v); f([p(i, 1), p(i + 1, 2), p(i, 2)], mat, 1.9 - v); f([p(i, 2), p(i + 1, 2), p(i, 3)], mat, 2.05 - v); f([p(i + 1, 2), p(i + 1, 3), p(i, 3)], mat, v); f([p(i, 3), p(i + 1, 3), (x, y, z + r * 1.9)], mat, (1.0, 1.2, 1.1)[i % 3])
def rochers(A):
    """Une pyramide de bouchées dorées dans une coupe de porcelaine sur pied."""
    A.tour(0, 0, 0, [(0.07, 0), (0.02, 0.02), (0.02, 0.07), (0.145, 0.095), (0.155, 0.115), (0, 0.105)], 'c-blanc', 14); R = random.Random(9); r = 0.034
    for z, q, n, a0 in ((0.105, 0.105, 9, 0.2), (0.152, 0.062, 5, 0.6), (0.2, 0.0, 1, 0)):
        for i in range(n):
            t = a0 + 2 * math.pi * i / n
            if q > 0.1 and math.sin(t) < -0.5: continue                             # ceux du fond ne se voient pas
            rocher(A, q * math.cos(t), q * math.sin(t), z + R.uniform(-0.003, 0.003), r * R.uniform(0.94, 1.05), R.uniform(0, 1))
def boite_evasee(A, x, y, l, p, h, mat, rub, a=0.0):
    """Un ballotin : boîte évasée, rabats fermés, ruban en croix, nœud."""
    c, q = math.cos(a), math.sin(a); t = lambda u, v, w: (x + u * c - v * q, y + u * q + v * c, w); f = 0.82; B, H = ([(-l / 2 * e, p / 2 * e), (l / 2 * e, p / 2 * e), (l / 2 * e, -p / 2 * e), (-l / 2 * e, -p / 2 * e)] for e in (f, 1)); n = lambda i: (lambda v: (v[0] * c - v[1] * q, v[0] * q + v[1] * c, -0.12))(((0, 1), (1, 0), (0, -1), (-1, 0))[i])
    for i in range(4): j = (i + 1) % 4; A.face([t(*B[i], 0), t(*B[j], 0), t(*H[j], h), t(*H[i], h)], mat, n(i))
    for g in (-1, 1): A.face([t(-l / 2, g * p / 2, h), t(l / 2, g * p / 2, h), t(l / 2, 0, h + 0.014), t(-l / 2, 0, h + 0.014)], mat, (0, g * 0.25, 1))
    A.face([t(-l / 2, p / 2, h), t(-l / 2, -p / 2, h), t(-l / 2, 0, h + 0.014)], mat, (-1, 0, 0), u=[0, 0.01, 0.02] if A.mat[mat][3] else None); A.face([t(l / 2, p / 2, h), t(l / 2, -p / 2, h), t(l / 2, 0, h + 0.014)], mat, (1, 0, 0), u=[0, 0.01, 0.02] if A.mat[mat][3] else None); e, w = 0.002, 0.011
    for g in (-1, 1): A.face([t(-w, g * (p / 2 * f + e), 0), t(w, g * (p / 2 * f + e), 0), t(w, g * (p / 2 + e), h), t(-w, g * (p / 2 + e), h)], rub, (-g * q, g * c, 0)); A.face([t(-w, g * (p / 2 + e), h + e), t(w, g * (p / 2 + e), h + e), t(w, 0, h + 0.016), t(-w, 0, h + 0.016)], rub, (0, 0, 1))
    r = l * 0.34; z = h + 0.014
    for g in (-1, 1):
        P = [(0, 0, z), (g * r * 0.5, 0.0, z + r * 0.62), (g * r, 0.0, z + r * 0.34), (g * r * 0.55, 0.0, z + 0.004)]
        for y_ in (0.014, -0.014): A.face([t(u, v + y_, k) for u, v, k in P], rub, (-(1 if y_ > 0 else -1) * q, (1 if y_ > 0 else -1) * c, 0.4))
        A.face([t(P[1][0], 0.014, P[1][2]), t(P[2][0], 0.014, P[2][2]), t(P[2][0], -0.014, P[2][2]), t(P[1][0], -0.014, P[1][2])], rub, (g * 0.4, 0, 1)); A.face([t(0, 0.012, z), t(g * r * 0.75, 0.04, z - 0.003), t(g * r * 0.95, 0.02, z - 0.003), t(g * 0.01, 0.0, z)], rub, (0, 0.2, 1))
def ballotins(tons):
    def f(A): [boite_evasee(A, x, y, l, l * 0.62, l * 0.72, m, r, a) for (x, y, l, a), (m, r) in zip(((-0.13, -0.03, 0.17, 0.12), (0.06, -0.05, 0.15, -0.16), (-0.02, 0.09, 0.115, 0.05)), tons)]
    return f
def coque(A, C, axe, r, mat, n=10, creme='c-ivoire', bombe=False):
    """Une coque de macaron tournée vers `axe` : la crème et la collerette, puis le dôme lisse ; `bombe` : une épaule de plus, pour celui qu'on voit de profil."""
    w = np.array(axe, float); w /= np.linalg.norm(w); u = np.cross(w, (0, 0, 1)) if abs(w[2]) < 0.95 else np.array((1.0, 0, 0)); u /= np.linalg.norm(u); v = np.cross(u, w); C = np.array(C, float); P = lambda i, q, h: C + (u * math.cos(2 * math.pi * i / n) + v * math.sin(2 * math.pi * i / n)) * r * q + w * r * h; D = lambda i, e: (u * math.cos(2 * math.pi * i / n) + v * math.sin(2 * math.pi * i / n)) + w * e
    for i in range(n):
        A.face([P(i, 0.93, 0), P(i + 1, 0.93, 0), P(i + 1, 1, 0.3), P(i, 1, 0.3)], creme, D(i + 0.5, 0), normales=[D(i, 0), D(i + 1, 0), D(i + 1, 0), D(i, 0)])
        if bombe: A.face([P(i, 1, 0.3), P(i + 1, 1, 0.3), P(i + 1, 0.8, 0.62), P(i, 0.8, 0.62)], mat, D(i + 0.5, 0.7), normales=[D(i, 0.3), D(i + 1, 0.3), D(i + 1, 1.4), D(i, 1.4)]); A.face([P(i, 0.8, 0.62), P(i + 1, 0.8, 0.62), C + w * r * 0.76], mat, w + D(i + 0.5, 0) * 0.3, normales=[D(i, 1.4), D(i + 1, 1.4), w])
        else: A.face([P(i, 1, 0.3), P(i + 1, 1, 0.3), C + w * r * 0.66], mat, w + D(i + 0.5, 0) * 0.3, normales=[D(i, 0.45), D(i + 1, 0.45), w])
def pyramide(tons, pied='c-blanc'):
    """La pyramide de macarons, 46 cm : cinq rangs dressés sur leur cône, une couleur par rang en spirale, un macaron entier au sommet. Le dos, que nul ne voit, reste nu."""
    def f(A):
        A.tour(0, 0, 0, [(0.08, 0), (0.022, 0.02), (0.026, 0.055), (0.17, 0.07), (0.17, 0.08), (0, 0.08)], pied, 14); A.tour(0, 0, 0.08, [(0.135, 0), (0.02, 0.34), (0, 0.345)], 'c-champagne', 10); R = random.Random(len(tons))
        for j, n in enumerate((11, 10, 8, 7, 5)):
            z = 0.116 + 0.066 * j; q = 0.13 - 0.0215 * j
            for i in range(n):
                t = 2 * math.pi * (i + 0.5 * (j % 2)) / n
                if math.sin(t) < -0.35: continue
                r = 0.0355 * R.uniform(0.95, 1.05); coque(A, (q * math.cos(t), q * math.sin(t), z + R.uniform(-0.002, 0.002)), (math.cos(t + R.uniform(-0.1, 0.1)), math.sin(t), 0.34), r, tons[(i + j * 2) % len(tons)])
        z = 0.442; coque(A, (0, 0, z), (0, 0, -1), 0.034, tons[1], 12, bombe=True); coque(A, (0, 0, z), (0, 0, 1), 0.034, tons[1], 12, bombe=True)
    return f
def bocal3(A, s, d, z, r, h, sucre, couvercle='laiton', n=12):
    """Un bocal en volume : le corps droit, l'épaule de verre, un couvercle tourné à bouton."""
    tourne(A, s, d, z, [(r * 0.94, 0), (r, h * 0.06), (r, h * 0.74)], sucre, n); A.tour(s, d, z + h * 0.74, [(r, 0), (r * 0.82, h * 0.07)], 'c-verre', n); A.tour(s, d, z + h * 0.81, [(r * 0.9, 0), (r * 0.9, h * 0.07), (r * 0.2, h * 0.12), (r * 0.26, h * 0.17), (0, h * 0.19)], couvercle, 10)
def bocaux(groupe, couvercle):
    def f(A): [bocal3(A, *q, couvercle) for q in groupe]
    return f
def sucettes(A):
    """Un bocal de sucettes en éventail, bien rondes, sur leurs bâtons."""
    A.tour(0, 0, 0, [(0.055, 0), (0.062, 0.02), (0.062, 0.12)], 'c-rose', 12); A.tour(0, 0, 0.12, [(0.066, -0.012), (0.066, 0.004), (0.056, 0.004)], 'c-blanc', 12); A.tour(0, 0, 0.112, [(0.058, 0), (0, 0.004)], 'c-blanc', 12); R = random.Random(2)
    for i, (x, z, y) in enumerate(((-0.13, 0.25, -0.01), (-0.075, 0.33, -0.03), (0.0, 0.265, 0.035), (0.065, 0.345, -0.03), (0.13, 0.26, 0.0), (0.0, 0.39, -0.045), (-0.062, 0.215, 0.05), (0.075, 0.21, 0.045))):
        r = 0.041 * R.uniform(0.94, 1.08); k = i % 3; n = 12; w = np.array((x * 1.2, 1, 0.12)); w /= np.linalg.norm(w); u = np.cross(w, (0, 0, 1)); u /= np.linalg.norm(u); u = -u if u[0] < 0 else u; v = np.cross(w, u); v = v if v[2] > 0 else -v; C = np.array((x, y, z)); o = [(math.cos(2 * math.pi * j / n), math.sin(2 * math.pi * j / n)) for j in range(n)]
        for g in (1, -1):
            poly(A, [C + (u * a + v * b) * r + w * g * 0.006 for a, b in o], 'sucettes', [((k + 0.5 + 0.47 * a) / 3, 0.5 + 0.47 * b) for a, b in o], w * g)
        for j in range(n): a, b = o[j], o[(j + 1) % n]; A.face([C + (u * a[0] + v * a[1]) * r + w * e for e in (-0.006, 0.006)] + [C + (u * b[0] + v * b[1]) * r + w * e for e in (0.006, -0.006)], ('c-framboise', 'c-lagon', 'c-orange')[k], u * a[0] + v * a[1])
        b = np.array((x * 0.16, y * 0.4, 0.1)); t = C - v * r * 0.9; [A.face([b - q * 0.003, b + q * 0.003, t + q * 0.003, t - q * 0.003], 'c-blanc', n_) for q, n_ in ((np.array((1, 0, 0)), (0, 1, 0)), (np.array((0, 1, 0)), (1, 0, 0)), (np.array((0, 1, 0)), (-1, 0, 0)))]
def balance(A):
    """La balance de confiseur : colonne et fléau de laiton, deux plateaux pendus, des dragées dans l'un, les poids dans l'autre."""
    A.bloc(-0.13, 0.13, -0.06, 0.06, 0, 0.03, 'chene', 'fgdah'); A.tour(0, 0, 0.03, [(0.035, 0), (0.012, 0.03), (0.01, 0.28), (0.018, 0.3), (0, 0.33)], 'laiton', 8); z0, z1 = 0.305, 0.325; R = random.Random(6)
    A.fuseau((-0.17, 0, z0), (0, 0, 0.318), 0.009, 'laiton', 5, 2, 1, 0.5); A.fuseau((0, 0, 0.318), (0.17, 0, z1), 0.009, 'laiton', 5, 2, 1, 0.5)
    for x, z in ((-0.17, z0), (0.17, z1)):
        for t in (0.5, 2.6, 4.7): a = np.array((x, 0, z)); b = np.array((x + 0.07 * math.cos(t), 0.07 * math.sin(t), z - 0.2)); [A.face([a - q * 0.0018, a + q * 0.0018, b + q * 0.0018, b - q * 0.0018], 'laiton', n) for q, n in ((np.array((1, 0, 0)), (0, 1, 0)), (np.array((0, 1, 0)), (1, 0, 0)))]
        A.tour(x, 0, z - 0.22, [(0.03, 0), (0.074, 0.02), (0.066, 0.02), (0.0, 0.008)], 'laiton', 12)
    for i in range(9): t = 2.4 * i; q = 0.014 * math.sqrt(i + 0.3); A.fuseau((-0.17 + q * math.cos(t) - 0.011, q * math.sin(t), z0 - 0.2 + 0.012 * (i < 4)), (-0.17 + q * math.cos(t) + 0.011, q * math.sin(t) + R.uniform(-0.01, 0.01), z0 - 0.2 + 0.012 * (i < 4)), 0.0095, ('c-rose', 'c-blanc', 'c-ciel', 'c-lavande')[i % 4], 5, 2, 0.9, 0.4)
    for x, r, h in ((0.15, 0.019, 0.04), (0.19, 0.014, 0.03)): A.tour(x, 0, z1 - 0.21, [(r, 0), (r, h), (r * 0.4, h + 0.004), (r * 0.5, h + 0.013), (0, h + 0.015)], 'laiton', 8)


ROSES, VERTS = ('c-rose', 'c-framboise', 'c-petale', 'c-ivoire'), ('c-pistache', 'c-citron', 'c-ivoire', 'c-caramel', 'c-lavande')
PIECES = {
    'bonbons-noirs': bonbons((0, 1, 5, 2, 3, 4), 1, 'c-champagne'), 'bonbons-couleurs': bonbons((6, 8, 7, 9, 12, 13), 2), 'coffret-ouvert-brun': ouvert('cacao', 'c-or'), 'coffret-ouvert-rouge': ouvert('c-rouge', 'c-ivoire'),
    'plateau-bonbons': presente('plateau-0'), 'plateau-ganaches': presente('plateau-1'), 'plateau-macarons': presente('plateau-2', 'c-blanc'), 'plateau-fruits': presente('plateau-3', 'c-blanc'),
    'tablettes-1': tablettes((0, 4, 1, 3, 5, 2, 1), 1), 'tablettes-2': tablettes((6, 1, 7, 2, 3, 6, 4), 2), 'tablette-geante': geante('c-lagon', 'c-choco'), 'tablette-geante-lait': geante('c-framboise', 'c-lait', 1.2), 'cabosse': cabosse, 'rochers': rochers,
    'ballotins-bruns': ballotins((('cacao', 'c-or'), ('c-ivoire', 'c-rouge'), ('c-or', 'c-choco'))), 'ballotins-pastel': ballotins((('c-rose', 'c-blanc'), ('c-ciel', 'c-framboise'), ('c-citron', 'c-blanc'))),
    'coffrets-1': BE.coffrets(((0.32, 0.24, 0.08, 'cacao', 0), (0.25, 0.18, 0.07, 'c-ivoire', 0)), 'c-or'), 'coffrets-2': BE.coffrets(((0.28, 0.22, 0.08, 'c-ivoire', 0), (0.22, 0.17, 0.07, 'c-rouge', 0), (0.15, 0.12, 0.05, 'c-ivoire', 0)), 'c-caramel'), 'coffrets-3': BE.coffrets(((0.28, 0.22, 0.09, 'c-lavande', 0), (0.2, 0.16, 0.08, 'c-petale', 0)), 'c-framboise'),
    'macarons-roses': pyramide(ROSES), 'macarons-verts': pyramide(VERTS), 'bocaux-1': bocaux(((-0.14, -0.02, 0, 0.066, 0.25, 'billes'), (0.01, 0.0, 0, 0.074, 0.31, 'dragees'), (0.155, 0.01, 0, 0.062, 0.22, 'gommes')), 'laiton'), 'bocaux-2': bocaux(((-0.15, 0.0, 0, 0.07, 0.24, 'menthes'), (0.0, -0.03, 0, 0.062, 0.33, 'batons'), (0.14, 0.01, 0, 0.068, 0.23, 'caramels')), 'c-blanc'),
    'sucettes': sucettes, 'balance': balance, 'socle-bas': BE.socle(0.36, 0.12, 'creme'), 'socle-haut': BE.socle(0.28, 0.3, 'cacao'), 'socle-menthe': BE.socle(0.36, 0.2, 'menthe'),
    'table-brune': BE.table('marbre', 'cacao', 'laiton'), 'table-menthe': BE.table('marbre', 'menthe', 'c-blanc'), 'image-cacao': BE.image('image-cacao', 'laiton'), 'image-sucre': BE.image('image-sucre', 'c-blanc'),
    'caisse': BE.caisse, 'sac-brun': BE.sac('cacao', 'c-or'), 'sac-rose': BE.sac('c-rose', 'c-framboise'), 'suspension': lambda A: E.suspension(A, 0, 0, 0, HAUT - 2.4, 0.1, 'lumiere', 'laiton'), 'lustre': BE.lustre}


# ---------------------------------------------------------------- l'adresse
STYLES = {'maison': dict(mur=(0.5025, 0.9975), bois='cacao', meuble='cacao', dessus='marbre', bar='cacao', joue='cacao', plafond='creme', plateaux=(0, 1), vitrine='cacao', nappe='creme'),
          'confiserie': dict(mur=(0.0025, 0.4975), bois='creme', meuble='menthe', dessus='creme', bar='menthe', joue='menthe', plafond='creme', plateaux=(2, 3), vitrine='menthe', nappe='c-petale')}
def salle(A, style='maison', vitrines=(), comptoir=None, depart=0.0, sol=None, plateaux=None, meuble=None, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes, dans l'un des deux `STYLES`. `vitrines` : [(s0, s1)] ou [(s0, s1, True)], les podiums au ras des glaces, dessus à `VITRINE`, avec leur marche arrière à `MARCHE` ;
    `comptoir` : (s0, s1), la vitrine-comptoir éclairée, dessus à `COMPTOIR` ; `depart` : où commence le mur peint (8,28 m, repris du début au-delà). `sol` : 'damier', 'marbre' ou 'chene' ;
    `plateaux` : les plateaux du comptoir (0, 1 : bonbons ; 2 : macarons ; 3 : pâtes de fruits) ; `meuble` : une autre matière pour les meubles, que deux adresses diffèrent."""
    if style not in STYLES: raise SystemExit('%s : décor inconnu : %s' % (A.cle, style))
    if haut > HAUT + 1e-9: raise SystemExit('%s : plafond à %.2f m, les suspensions finissent à %.2f' % (A.cle, haut, HAUT))
    S = {**STYLES[style], **({'meuble': meuble, 'bar': meuble, 'joue': meuble, 'vitrine': meuble} if meuble else {})}; brun = style == 'maison'; v0, v1 = S['mur']; s0, s1 = 0.06, A.L - 0.06; z0, z1 = SOL + RAYONS[0], SOL + RAYONS[1]; sol = sol or ('chene' if brun else 'damier')
    def rayons(a, b, depuis, pose):
        """Le mur peint de `a` à `b` mètres, lu depuis `depuis` ; `pose(a, b)` met un morceau en place."""
        while a < b - 1e-6: v = (depuis + 1e-9) % MUR; l = min(MUR - v, b - a); P, n = pose(a, a + l); A.face(P, ('fond', (v / MUR, v0, (v + l) / MUR, v1)), n); a += l; depuis += l
    with A.dedans():
        A.part = 'sol'
        if sol == 'damier':
            n, m = round((s1 - s0) / 0.42), 7; w, q = (s1 - s0) / n, (prof - 0.07) / m
            for i in range(n):
                for j in range(m): A.part = 'sol%d' % ((i + j) % 2); A.plat(s0 + w * i, s0 + w * (i + 1), -prof + q * j, -prof + q * (j + 1), SOL, ('c-blanc', 'c-damier')[(i + j) % 2])
        else:
            n = round((prof - 0.07) / 0.24) if sol == 'chene' else 4
            for k in range(n): A.part = 'sol%d' % k; A.plat(s0, s1, -prof + (prof - 0.07) * k / n, -prof + (prof - 0.07) * (k + 1) / n, SOL, sol, True, 1.6)
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, S['plafond'], False, 1.2); A.pan(s0, s1, 2.62, haut, -0.08, S['plafond'], 1.5, dos=True)
        rayons(s0, s1, depart, lambda a, b: ([(a, -prof, z0), (b, -prof, z0), (b, -prof, z1), (a, -prof, z1)], (0, 1, 0)))
        f = -prof + 0.3; n = max(1, round((s1 - s0) / 0.72)); w = (s1 - s0) / n; A.part = 'bas'                                   # le meuble bas, ses portes, son dessus
        A.pan(s0, s1, SOL, SOL + 0.09, f - 0.03, 'c-noir'); A.plat(s0, s1, -prof, f + 0.02, z0, S['dessus']); A.pan(s0, s1, z0 - 0.03, z0, f + 0.02, S['dessus'], 1.5); A.pan(s0, s1, SOL + 0.09, z0 - 0.03, f, S['meuble'], 1.5)
        for k in range(n):
            x = s0 + w * k
            if brun: A.pan(x + 0.03, x + w - 0.03, z0 - 0.09, z0 - 0.082, f + 0.004, 'laiton'); A.pan(x + w - 0.05, x + w - 0.042, SOL + 0.35, SOL + 0.62, f + 0.01, 'laiton')
            else: E.panneau(A, x + 0.02, x + w - 0.02, SOL + 0.11, z0 - 0.05, f + 0.012, S['meuble'], 0.012, 0.05)
        A.part = 'haut'; c, g = z1, -prof + 0.2                                      # la corniche et sa gorge éclairée
        A.moulure(s0, s1, [(-prof, c), (g - 0.02, c), (g, c + 0.03), (g, haut - 0.12), (g + 0.08, haut)] if brun else [(-prof, c), (g - 0.06, c), (g - 0.03, c + 0.05), (g - 0.03, c + 0.16), (g + 0.05, c + 0.24), (g + 0.05, c + 0.29), (g + 0.13, haut)], S['bois'], fin=1.5); A.plat(s0, s1, -prof + 0.03, g - 0.06, c - 0.004, 'lumiere', False, k=2.5); A.pan(s0, s1, c + 0.05, c + 0.062, g + 0.003 if brun else g - 0.027, 'laiton')
        for x, q in ((s0, 1), (s1, -1)):
            d1 = -1.05; A.joue(x, -prof, -0.07, SOL, z0, S['joue'], q, 1.1); A.joue(x, d1, -0.07, z0, z1, 'cacao' if brun else 'c-petale', q, 1.0); A.joue(x, -prof, -0.07, z1, haut, S['bois'], q, 1.1)
            rayons(0, prof + d1, depart + (5.4 if q > 0 else 2.3), lambda a, b: ([(x, -prof + a, z0), (x, -prof + b, z0), (x, -prof + b, z1), (x, -prof + a, z1)] if q < 0 else [(x, d1 - a, z0), (x, d1 - b, z0), (x, d1 - b, z1), (x, d1 - a, z1)], (q, 0, 0)))
            i, j = min(x, x + q * 0.05), max(x, x + q * 0.05); A.bloc(i, j, d1 - 0.03, d1 + 0.05, SOL, haut, S['bois'], 'fgd', 1.2); [A.bloc(i, j, -prof, d1, z - 0.035, z, S['bois'] if z > 2 else S['dessus'], 'gdhb') for z in (z0, z1 + 0.035)]; A.bloc(*sorted((x, x + q * 0.012)), d1 + 0.05, -0.07, z0 - 0.02, z0, 'laiton' if brun else 'creme', 'gdh', 1.5)
        if brun: [A.plat(s - 0.06, s + 0.06, d - 0.06, d + 0.06, haut - 0.006, 'lumiere', False, k=2.6) for d in (-0.75, -1.75) for s in np.arange(s0 + 0.7, s1 - 0.3, 1.25)]
        if comptoir: vitre_comptoir(A, *comptoir, S, plateaux or S['plateaux'])
        for a, b, *m in vitrines: podium(A, a, b, bool(m and m[0]), S)
def podium(A, a, b, marche, S):
    A.part = 'vitrine'; z = VITRINE; A.plat(a, b, -0.5 if marche else -0.85, -0.06, z, S['nappe'], True, 0.7); A.pan(a, b, z - 0.05, z, -0.06, S['vitrine'], 1.2); A.pan(a, b, SOL, MARCHE if marche else z, -0.85, S['vitrine'], 0.9, dos=True); [A.joue(x, -0.85, -0.06, SOL, z, S['vitrine'], g) for x, g in ((a, -1), (b, 1))]
    if marche: A.pan(a, b, z, MARCHE - 0.012, -0.5, S['nappe'], 0.7); A.pan(a, b, MARCHE - 0.012, MARCHE, -0.498, 'laiton'); A.plat(a, b, -0.85, -0.498, MARCHE, S['nappe'], True, 0.7); [A.joue(x, -0.85, -0.5, z, MARCHE, S['vitrine'], g) for x, g in ((a, -1), (b, 1))]
def vitre_comptoir(A, a, b, S, plateaux):
    """La vitrine-comptoir : soubassement à caissons, cage de laiton éclairée du dedans, plateaux inclinés vers la rue, dessus de marbre sur sa part arrière et de verre devant."""
    A.part = 'comptoir'; m = S['bar']; d, f, z0, z1 = -1.55, -2.15, 0.62, COMPTOIR; n = max(1, round((b - a) / 0.8)); w = (b - a) / n
    [E.panneau(A, a + w * k, a + w * (k + 1), SOL + 0.08, z0 - 0.03, d, m, 0.016, 0.05) for k in range(n)]; A.pan(a, b, SOL, SOL + 0.08, d - 0.02, 'c-noir'); A.moulure(a, b, [(d, z0 - 0.03), (d + 0.012, z0 - 0.025), (d + 0.012, z0), (d - 0.01, z0)], 'laiton', fin=1.5)
    [A.bloc(*sorted((x, x + g * 0.03)), f, d, SOL, z1 - 0.03, m, 'fgd') for x, g in ((a, 1), (b, -1))]; A.pan(a, b, z0, z1 - 0.03, -1.86, 'c-champagne', k=1.0); A.plat(a, b, -1.86, d - 0.01, z0, 'c-champagne', k=1.1); A.pan(a, b, SOL, z1, f, m, 1.5, dos=True)
    A.pan(a + 0.03, b - 0.03, z1 - 0.05, z1 - 0.034, d - 0.02, 'lumiere', k=2.6)                                                 # la réglette sous le dessus
    for x in [a + w * k for k in range(1, n)]: A.bloc(x - 0.007, x + 0.007, d - 0.014, d, z0, z1 - 0.03, 'laiton', 'fgd')
    A.bloc(a - 0.02, b + 0.02, f - 0.02, d + 0.015, z1 - 0.03, z1, S['dessus'], 'fgdha', 1.2); A.pan(a - 0.02, b + 0.02, z1 - 0.036, z1 - 0.03, d + 0.016, 'laiton'); N = max(1, int((b - a - 0.08) / 0.385)); v = (b - a - 0.08) / N
    for k in range(N): x = a + 0.04 + v * (k + 0.5); j = plateaux[k % len(plateaux)]; A.face([(x - 0.18, d - 0.05, z0 + 0.03), (x + 0.18, d - 0.05, z0 + 0.03), (x + 0.18, d - 0.27, z0 + 0.25), (x - 0.18, d - 0.27, z0 + 0.25)], ('plateau-%d' % j, (0, 0, 1, 1)), (0, 1, 1)); A.pan(x - 0.18, x + 0.18, z0, z0 + 0.03, d - 0.05, 'laiton')
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)


V, M, T, C = VITRINE, MARCHE, TABLE, COMPTOIR
SALLE = dict(style='maison', vitrines=((0.2, 5.44), (6.95, 8.2)), comptoir=(4.3, 7.4))
# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MURALES = ('image-cacao', 'image-sucre')  # la sonde : le dos au mur
MODELE = [
    ('tablette-geante', 0.45, -0.62, V), ('bonbons-noirs', 0.45, -0.28, V), ('socle-bas', 0.95, -0.6, V), ('cabosse', 0.95, -0.6, V + 0.12), ('coffret-ouvert-brun', 0.93, -0.2, V), ('socle-haut', 1.42, -0.6, V), ('rochers', 1.42, -0.6, V + 0.3), ('bonbons-couleurs', 1.42, -0.27, V), ('tablettes-1', 2.0, -0.55, V), ('plateau-bonbons', 1.95, -0.25, V), ('ballotins-bruns', 2.52, -0.6, V), ('coffret-ouvert-rouge', 2.42, -0.25, V),
    ('macarons-roses', 3.05, -0.5, V), ('socle-menthe', 3.5, -0.55, V), ('macarons-verts', 3.5, -0.55, V + 0.2), ('plateau-macarons', 3.4, -0.2, V), ('bocaux-1', 4.0, -0.6, V), ('plateau-fruits', 3.95, -0.25, V), ('bocaux-2', 4.5, -0.55, V), ('sucettes', 4.9, -0.55, V), ('ballotins-pastel', 5.2, -0.3, V), ('tablettes-2', 7.35, -0.3, V), ('tablette-geante-lait', 7.9, -0.55, V), ('plateau-ganaches', 7.45, -0.65, V),
    ('table-brune', 1.3, -1.6, SOL), ('coffrets-1', 1.05, -1.6, T), ('sac-brun', 1.55, -1.6, T), ('table-menthe', 3.1, -1.6, SOL), ('coffrets-3', 2.85, -1.6, T), ('sac-rose', 3.35, -1.6, T), ('coffrets-2', 4.7, -1.85, C), ('caisse', 5.4, -1.85, C), ('balance', 6.2, -1.85, C),
    ('image-cacao', 0.09, -0.6, 1.7, 90), ('image-sucre', L - 0.09, -0.6, 1.7, -90), ('suspension', 5.4, -1.3, 2.4), ('suspension', 6.6, -1.3, 2.4), ('lustre', 2.2, -1.4, 2.3)]


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.45), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.4, 'chene', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'chene', 'fab')
        for a, b in ((0.0, 0.27), (2.79, 2.86), (5.38, 5.64), (6.76, 7.02), (8.13, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'chene', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh'); A.face([(0, 0.15, 3.31), (L, 0.15, 3.31), (L, 1.2, 3.19), (0, 1.2, 3.19)], 'chene', (0, 0, 1)); A.pan(0, L, 2.77, 3.19, 1.2, 'chene')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc : un confiseur étroit, une grande maison de chocolat ; `modele()` ne les lit pas
DEMOS = {
    'etroite': dict(largeur=4.5, porte=(3.2, 4.3), salle=dict(style='confiserie', vitrines=((0.2, 3.0, True),), comptoir=(1.0, 2.9), depart=0.0), lampes=[(s, -1.2, 2.35, 1.2) for s in (0.9, 2.3, 3.7)] + [(s, -0.3, 2.55, 0.6) for s in (0.8, 2.2)] + [(s, -2.0, 2.6, 0.9) for s in (1.5, 3.4)], pieces=[
        ('macarons-roses', 0.55, -0.66, M), ('bocaux-1', 1.1, -0.68, M), ('sucettes', 1.62, -0.68, M), ('bocaux-2', 2.15, -0.68, M), ('plateau-macarons', 0.55, -0.24, V, 6), ('ballotins-pastel', 1.08, -0.27, V), ('plateau-fruits', 1.62, -0.24, V, -4), ('coffrets-3', 2.62, -0.67, M, 12), ('coffret-ouvert-rouge', 2.2, -0.28, V, -6),
        ('balance', 1.4, -1.85, C), ('caisse', 2.5, -1.85, C), ('lustre', 1.6, -1.2, 2.3), ('image-cacao', 0.09, -0.6, 1.72, 90)]),
    'large': dict(largeur=11.0, porte=(5.0, 6.2), salle=dict(style='maison', vitrines=((0.2, 4.8), (6.4, 10.8)), comptoir=(6.9, 9.9), depart=0.0),
        lampes=[*LAMPES, (9.0, -1.15, 2.6, 1.05), (10.3, -1.15, 2.6, 1.05), (9.6, -2.0, 2.7, 0.8), (10.0, -0.3, 2.55, 0.6)], pieces=[
        ('socle-bas', 0.75, -0.6, V), ('tablette-geante', 0.75, -0.6, V + 0.12, 8), ('bonbons-noirs', 1.3, -0.35, V, 5), ('ballotins-bruns', 1.9, -0.55, V), ('coffret-ouvert-brun', 2.5, -0.35, V, -7), ('socle-haut', 3.15, -0.55, V), ('cabosse', 3.15, -0.55, V + 0.3), ('tablettes-1', 3.95, -0.45, V),
        ('tablettes-2', 7.05, -0.45, V), ('bonbons-couleurs', 7.7, -0.35, V, -5), ('socle-bas', 8.3, -0.55, V), ('rochers', 8.3, -0.55, V + 0.12), ('plateau-ganaches', 8.85, -0.35, V), ('coffrets-2', 9.4, -0.5, V, 14), ('coffret-ouvert-rouge', 10.1, -0.4, V, -10),
        ('table-brune', 2.6, -1.6, SOL), ('coffrets-1', 2.35, -1.6, T, 8), ('sac-brun', 2.95, -1.6, T), ('caisse', 7.6, -1.85, C), ('sac-brun', 9.4, -1.85, C, 10), ('suspension', 7.6, -1.35, 2.4), ('suspension', 9.2, -1.35, 2.4)]),
}
