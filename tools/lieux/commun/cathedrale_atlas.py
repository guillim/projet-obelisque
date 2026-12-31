"""T826, étape 2 : la sculpture de Notre-Dame en une planche de 1024 × 640 (rvb et découpe). Chaque morceau est un champ de hauteur composé par le code
(boudins, plis, gravures : `zones_royale_sculpture.Champ`), éclairé d'où vient le soleil de l'après-midi sur la façade (d'en haut à droite), avec son ombre
portée au texel et ses creux noircis. Aucun pixel de photo, aucun scan : sujets et places d'après les œuvres (docs/details-notredame.md), modelé stylisé.
`cathedrale_sculpture.py` en tire aussi la saillie des statues et des tympans (`saillie`), posée en vrai relief."""
import functools
import math

import numpy as np
from PIL import Image

from zones_outils import lin
from zones_royale_sculpture import Champ

L, H, SUR = 1024, 640, 3
PIERRE, BOIS, FER = (211, 203, 186), (104, 74, 56), (66, 58, 54)
# (x, y du haut, largeur, hauteur) en texels. Les huit statues : quatre apôtres ou saints, trois rois, la Vierge
STATUES = ('livre', 'clef', 'rouleau', 'epee', 'roi-a', 'roi-b', 'roi-c', 'vierge')
ZONES = {**{n: (80 * i, 0, 80, 256) for i, n in enumerate(STATUES)}, 'jugement': (640, 0, 256, 256), 'voussure': (896, 0, 128, 256),
         'couronnement': (0, 256, 208, 192), 'majeste': (208, 256, 208, 192), 'soubassement': (416, 256, 208, 192), 'porte': (624, 256, 192, 160), 'frise': (624, 416, 192, 32), 'rose': (816, 256, 208, 192),
         'rose-t': (0, 448, 192, 192), 'lancette': (192, 448, 112, 192), 'vitrail': (304, 448, 144, 192), 'arcature': (448, 448, 96, 192), 'colonnes': (544, 448, 96, 192), 'dais': (640, 448, 112, 128),
         'crochets': (640, 576, 192, 64), 'arc-roi': (752, 448, 80, 80), 'claire-voie': (832, 448, 192, 128), 'pierre': (752, 528, 80, 48), 'abat-son': (832, 576, 96, 64), 'nu': (928, 576, 96, 64)}


def uv(nom, a, b):
    x, y, l, h = ZONES[nom]; return (x + 0.75 + a * (l - 1.5)) / L, 1 - (y + h - 0.75 - b * (h - 1.5)) / H


class Cellule(Champ):
    """Un morceau, en pixels suréchantillonnés, y vers le haut ; `coupe` : ce qui reste opaque (tout, par défaut)."""
    def __init__(self, nom, graine=1):
        _, _, l, h = ZONES[nom]; self.nom, self.l, self.h = nom, l * SUR, h * SUR; self.r = np.random.RandomState(graine); self.coupe = None; self.teinte = None
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l))

    def trait(self, pts, r, base=0.0, bout=None):
        """Ligne moulurée ; `bout` : rayon au dernier point."""
        n = len(pts) - 1; e = r if bout is None else bout
        for i, (a, b) in enumerate(zip(pts, pts[1:])): self.boudin(a, b, r + (e - r) * i / n, r + (e - r) * (i + 1) / n, base)

    def jonc(self, d, r, base=0.0):
        """Moulure ronde de rayon `r` le long du lieu où la distance `d` est nulle."""
        z = np.where(np.abs(d) < r, base + np.sqrt(np.maximum(0, r * r - d * d)), 0); np.maximum(self.z, z, out=self.z)

    def creuser(self, x, y, rx, ry, p): m = ((self.X - x) / rx) ** 2 + ((self.Y - y) / ry) ** 2; self.z -= p * np.clip(1 - m, 0, 1)


def flou(z, k):
    """Moyenne sur un carré de côté 2k + 1, deux fois (assez pour un creux doux)."""
    for _ in range(2):
        for ax in (0, 1):
            q = np.cumsum(np.concatenate([np.take(z, [0] * (k + 1), ax), z, np.take(z, [-1] * k, ax)], ax), ax); n = z.shape[ax]; z = (np.take(q, np.arange(2 * k, n + 2 * k), ax) - np.concatenate([np.zeros_like(np.take(q, [0], ax)), np.take(q, np.arange(0, n - 1), ax)], ax)) / (2 * k + 1) if n > 1 else z
    return z


def rendre(c, gris=0.34, creux=1.0, grain=0.035):
    """Le champ éclairé, en rvb linéaire : `gris`, part de la lumière du ciel ; le reste est le soleil, ombre portée comprise. Un plan nu vaut 1."""
    z = c.z; gx = np.gradient(z, axis=1); gu = -np.gradient(z, axis=0); n = np.sqrt(1 + gx * gx + gu * gu); de_face = c.nom.startswith('rose'); nl = np.clip((1 - 0.42 * gx - 0.64 * gu) / n, 0, 1.45) if not de_face else 1 / n      # un quart de rose sert quatre fois, retourné : son relief ne prend pas de côté
    ombre = np.zeros(z.shape); h, l = z.shape; pas = 1.6
    for k in range(1, 34 if not de_face else 1):
        t = k * pas; i, j = int(round(0.64 * t)), int(round(0.42 * t)); q = np.zeros_like(z); q[i:, :l - j] = z[:h - i, j:]; ombre = np.maximum(ombre, np.clip((q - z - t) / 2.0, 0, 1))
    occ = sum(np.clip((flou(z, k) - z) / (k * 0.75), 0, 1) for k in (5, 14, 34)) / 2.0; occ = np.clip(occ * creux, 0, 1)
    # arêtes un peu lavées par la pluie, creux chargés de poussière
    arete = np.clip((z - flou(z, 4)) / 4.0, 0, 1); ton = (gris * (1 - 0.86 * occ) + (1 - gris) * nl * (1 - ombre) * (1 - 0.45 * occ)) * (1 + 0.14 * arete)
    base = np.array(lin(PIERRE)) if c.teinte is None else c.teinte; a = base * ton[..., None]; a = a * (1 - np.array([0.0, 0.05, 0.12]) * occ[..., None])
    b = c.r.rand(h // 24 + 2, l // 24 + 2); nappe = np.asarray(Image.fromarray((b * 255).astype(np.uint8)).resize((l, h), Image.BICUBIC), float) / 255 - 0.5
    return np.clip(a * (1 + 0.16 * nappe + grain * c.r.randn(h, l))[..., None], 0, 1)


# ------------------------------------------------------------------ figures
def statue(nom):
    """Figure debout de face, robe à longs plis, manteau en tablier, sur sa console à feuilles."""
    k = STATUES.index(nom); c = Cellule(nom, 40 + k); l, h = c.l, c.h; m = l / 2; pied = 0.085 * h; t = h * (0.885 if k > 3 else 0.875); e = t / 7.3; X, Y = c.X - m, c.Y; roi, vierge = k in (4, 5, 6), k == 7; s = -1 if k % 2 else 1
    v = np.clip((Y - pied) / (t * 0.83), 0, 1); w = e * np.interp(v, [0, 0.12, 0.45, 0.62, 0.80, 0.93, 1.0], [1.32, 1.2, 1.12, 1.02, 1.12, 1.02, 0.36]); u = np.clip(X / w, -1, 1)
    corps = np.sqrt(np.maximum(0, 1 - np.abs(u) ** 2.4)) * e * 1.05
    # robe : tuyaux verticaux, cassés sur les pieds ; manteau : plis en bec entre les bras, tombant d'un côté
    pl = 0.55 * np.sin(u * 10.5 + 1.1 * k + 0.5 * np.sin(v * 7)) + 0.35 * np.sin(u * 19 + 2.3 * k); robe = corps * (0.76 + 0.17 * pl * (1 - 0.5 * v))
    bas = np.interp(u * s, [-1, -0.2, 0.55, 1], [0.13, 0.34, 0.24, 0.05]); pan = (v > bas) & (v < 0.98); bec = np.sin((v * t + 0.30 * e * (3.2 * (u * s - 0.15)) ** 2) / e * 6.6 + k); q = np.clip((0.68 - v) / 0.18, 0, 1)
    mant = corps * (0.95 + 0.105 * bec * q + 0.10 * np.sin(u * 13 + k + 2.5 * v) * (1 - q)) + 0.09 * e; z = np.where(pan, mant, robe); c.z = np.where((np.abs(X) < w) & (Y > pied) & (v < 1), np.maximum(z, 0.05 * e), 0)
    ep = pied + t * 0.80; tete = pied + t * 0.925
    for g in (-1, 1): c.boudin((m + g * 0.38 * e, pied + 0.02 * t), (m + g * 0.44 * e, pied - 0.004 * t), 0.24 * e, 0.17 * e, 0.75 * e)
    # bras : l'un porte l'attribut contre la poitrine, l'autre bénit, tient le sceptre ou le manteau
    ma, mb = (m + s * 0.24 * e, pied + t * 0.615), (m - s * (0.50 if roi else 0.36) * e, pied + t * (0.63 if roi else 0.70))
    for g, q in ((s, ma), (-s, mb)):
        cx, cy = m + g * 1.02 * e, pied + t * 0.585; c.boudin((m + g * 0.86 * e, ep - 0.12 * e), (cx, cy), 0.36 * e, 0.33 * e, 0.42 * e, 0.3, 12 / e); c.boudin((cx, cy), q, 0.31 * e, 0.19 * e, 0.85 * e, 0.25, 14 / e)
        c.boudin((cx - g * 0.10 * e, cy - 0.1 * e), (cx - g * 0.06 * e, cy - 1.25 * e), 0.30 * e, 0.10 * e, 0.55 * e, 0.4, 16 / e); c.boule(*q, 0.17 * e, 1.12 * e, 0.2 * e)
    if k == 0: c.bloc(ma[0] - 0.42 * e, ma[1] - 0.05 * e, ma[0] + 0.30 * e, ma[1] + 0.92 * e, 1.38 * e); c.bloc(ma[0] - 0.33 * e, ma[1] + 0.04 * e, ma[0] + 0.21 * e, ma[1] + 0.83 * e, 1.44 * e)
    elif k == 1: c.trait([(ma[0], ma[1] - 0.2 * e), (ma[0] + 0.1 * e, ma[1] + 1.35 * e)], 0.075 * e, 1.3 * e); c.bloc(ma[0] - 0.02 * e, ma[1] + 1.05 * e, ma[0] + 0.40 * e, ma[1] + 1.4 * e, 1.36 * e); c.boule(ma[0], ma[1] - 0.32 * e, 0.17 * e, 1.25 * e)
    elif k == 2: c.boudin((ma[0] - 0.1 * e, ma[1] + 0.35 * e), (ma[0] - 0.55 * e, ma[1] - 1.6 * e), 0.21 * e, 0.25 * e, 1.15 * e)
    elif k == 3: c.trait([(ma[0], ma[1] + 0.35 * e), (ma[0] - 0.12 * e, pied + 0.35 * e)], 0.10 * e, 1.2 * e, 0.05 * e); c.trait([(ma[0] - 0.33 * e, ma[1] + 0.2 * e), (ma[0] + 0.33 * e, ma[1] + 0.24 * e)], 0.075 * e, 1.25 * e)
    elif roi: c.trait([(mb[0], mb[1] - 0.5 * e), (mb[0] - s * 0.18 * e, mb[1] + 1.7 * e)], 0.07 * e, 1.25 * e); [c.boule(mb[0] - s * 0.19 * e + g * 0.13 * e, mb[1] + (1.75 + 0.12 * (g == 0)) * e, 0.11 * e, 1.28 * e) for g in (-1, 0, 1)]
    else:                                                                          # l'Enfant assis sur le bras
        x, y = m + s * 0.72 * e, pied + t * 0.70; c.boudin((x, y - 0.75 * e), (x, y + 0.05 * e), 0.36 * e, 0.27 * e, 1.0 * e, 0.4, 14 / e); c.boule(x, y + 0.40 * e, 0.23 * e, 1.2 * e, 0.28 * e); c.boudin((x - s * 0.2 * e, y), (x - s * 0.55 * e, y + 0.2 * e), 0.11 * e, 0.08 * e, 1.3 * e)
    # col, tête, coiffure
    c.boudin((m, ep), (m, tete), 0.24 * e, 0.22 * e, 0.55 * e); c.boudin((m - 0.55 * e, ep + 0.02 * e), (m + 0.55 * e, ep + 0.02 * e), 0.26 * e, 0.26 * e, 0.62 * e)
    if k in (0, 1, 3): r = np.hypot(X, Y - tete); c.z = np.where((r < 0.78 * e) & (c.z < 0.22 * e), 0.22 * e + 0.07 * e * (np.abs(r - 0.68 * e) < 0.07 * e), c.z)
    if vierge: c.boudin((m, tete + 0.16 * e), (m, tete - 0.42 * e), 0.50 * e, 0.62 * e, 0.42 * e, 0.12, 12 / e)
    else:
        for g in (-1, 1): c.trait([(m + g * 0.30 * e, tete + 0.30 * e), (m + g * 0.43 * e, tete), (m + g * 0.40 * e, tete - 0.42 * e), (m + g * 0.50 * e, tete - 0.60 * e)], 0.17 * e, 0.60 * e, 0.12 * e)
        c.boule(m, tete + 0.26 * e, 0.40 * e, 0.55 * e)
    c.boule(m, tete, 0.335 * e, 0.86 * e, 0.46 * e); c.boudin((m, tete + 0.10 * e), (m, tete - 0.10 * e), 0.05 * e, 0.09 * e, 1.18 * e)
    for g in (-1, 1): c.creuser(m + g * 0.145 * e, tete + 0.06 * e, 0.115 * e, 0.075 * e, 0.20 * e)
    c.creuser(m, tete - 0.215 * e, 0.13 * e, 0.035 * e, 0.10 * e)
    if not vierge and k != 3: c.boudin((m, tete - 0.24 * e), (m, tete - (0.62 if k != 5 else 0.5) * e), 0.25 * e, 0.09 * e, 0.92 * e, 0.3, 30 / e); c.creuser(m, tete - 0.20 * e, 0.12 * e, 0.035 * e, 0.12 * e)
    if roi or vierge:
        c.bloc(m - 0.42 * e, tete + 0.30 * e, m + 0.42 * e, tete + 0.46 * e, 1.16 * e)
        for g in (-0.36, -0.12, 0.12, 0.36): c.boudin((m + g * e, tete + 0.44 * e), (m + g * 1.1 * e, tete + 0.62 * e), 0.075 * e, 0.10 * e, 1.02 * e)
    # console : tailloir et corbeille de feuilles
    c.bloc(m - 1.18 * e, pied - 0.17 * e, m + 1.18 * e, pied - 0.01 * e, 1.25 * e)
    for g in np.linspace(-0.85, 0.85, 5): c.boudin((m + g * 0.6 * e, 0), (m + g * e, pied - 0.24 * e), 0.13 * e, 0.21 * e, 0.62 * e)
    c.coupe = c.z > 0.03 * e; return c


# ------------------------------------------------------------------ tympans
def _registre(c, y): c.bloc(0, y - 0.013 * c.h, c.l, y + 0.013 * c.h, 15); c.trait([(0, y + 0.018 * c.h), (c.l, y + 0.018 * c.h)], 0.010 * c.h, 11)


def _trone(c, x, y, e, large=1.6): c.bloc(x - large * e, y, x + large * e, y + 2.0 * e, 0.45 * e); [c.boudin((x + g * large * e, y), (x + g * large * e, y + 3.4 * e), 0.14 * e, 0.14 * e, 0.5 * e) for g in (-1, 1)]


def _nimbe(c, x, y, r): q = np.hypot(c.X - x, c.Y - y); c.z = np.where((q < r) & (c.z < 7), 7 + 3 * (np.abs(q - r * 0.88) < r * 0.09), c.z)


def _aile(c, x, y, e, g): [c.boudin((x + g * 0.5 * e, y - 0.1 * i * e), (x + g * (1.5 - 0.22 * i) * e, y + (1.1 - 1.15 * i) * e), 0.24 * e, 0.12 * e, 0.2 * e) for i in range(4)]


def jugement():
    """Portail du centre, de bas en haut : la résurrection, la pesée entre élus et damnés, le Christ juge entre deux anges, la Vierge et saint Jean."""
    c = Cellule('jugement', 3); l, h = c.l, c.h
    for i in range(13):
        x = l * (0.045 + 0.0758 * i); g = 1 if i < 6 else -1
        if i in (0, 12): c.figure(x, 0.015 * h, 0.21 * h, g, 'debout', 5); _aile(c, x, 0.17 * h, 0.028 * h, -g); c.trait([(x + g * 10, 0.185 * h), (x + g * 44, 0.215 * h)], 3, 20, 7)
        else: c.figure(x, (0.012 + 0.025 * (i % 3)) * h, (0.185 if i % 2 else 0.165) * h, g if i % 3 else -g, 'debout' if i % 2 else 'genoux', 5)
    for i in range(6): c.bloc(l * (0.10 + 0.15 * i), 0, l * (0.17 + 0.15 * i), 0.045 * h, 16)
    _registre(c, 0.245 * h)
    for i in range(6):
        for g in (-1, 1): x = l / 2 + g * l * (0.13 + 0.063 * i); c.figure(x, 0.268 * h, (0.215 - 0.008 * (i % 2)) * h, -1 if g > 0 else 1, 'debout', 5)
    c.figure(l * 0.465, 0.268 * h, 0.235 * h, 1, 'debout', 8); _aile(c, l * 0.465, 0.45 * h, 0.03 * h, -1); c.figure(l * 0.565, 0.268 * h, 0.19 * h, -1, 'debout', 5); c.trait([(l * 0.485, 0.45 * h), (l * 0.56, 0.45 * h)], 2.5, 22); [c.boule(x * l, 0.40 * h, 7, 18) for x in (0.487, 0.552)]
    c.trait([(l * 0.60, 0.36 * h), (l * 0.97, 0.345 * h)], 3.5, 24)
    _registre(c, 0.515 * h); e = 0.4 * h / 6.4
    _trone(c, l / 2, 0.54 * h, e); _nimbe(c, l / 2, 0.90 * h, 0.95 * e); c.figure(l / 2, 0.54 * h, 0.40 * h, 1, 'assise', 9)
    for g in (-1, 1): c.boudin((l / 2 + g * 0.7 * e, 0.80 * h), (l / 2 + g * 1.45 * e, 0.83 * h), 0.24 * e, 0.17 * e, 16); c.figure(l / 2 + g * 0.195 * l, 0.54 * h, 0.275 * h, -g, 'debout', 7); _aile(c, l / 2 + g * 0.195 * l, 0.75 * h, 0.036 * h, g); c.figure(l / 2 + g * 0.315 * l, 0.54 * h, 0.175 * h, -g, 'genoux', 7)
    c.trait([(l * 0.265, 0.55 * h), (l * 0.265, 0.80 * h)], 3, 14); c.trait([(l * 0.725, 0.55 * h), (l * 0.725, 0.80 * h)], 3, 14); c.trait([(l * 0.235, 0.755 * h), (l * 0.295, 0.755 * h)], 3, 14); return c


def couronnement():
    """Portail de la Vierge : prophètes et rois autour de l'Arche, la Dormition, le couronnement."""
    c = Cellule('couronnement', 5); l, h = c.l, c.h
    for i in range(6): x = l * (0.09 + 0.133 * i + (0.155 if i > 2 else 0)); _trone(c, x, 0, 0.03 * h, 1.7); c.figure(x, 0.01 * h, 0.235 * h, 1 if i < 3 else -1, 'assise', 7)
    c.bloc(l * 0.445, 0.02 * h, l * 0.555, 0.13 * h, 20); c.trait([(l * 0.435, 0.135 * h), (l / 2, 0.20 * h), (l * 0.565, 0.135 * h)], 6, 14)
    _registre(c, 0.275 * h)
    for i in range(12): x = l * (0.06 + 0.08 * i); c.figure(x, 0.33 * h, (0.185 + 0.02 * (i % 2)) * h, 1 if i < 6 else -1, 'debout', 4)
    c.bloc(l * 0.16, 0.30 * h, l * 0.84, 0.385 * h, 19); c.figure(l * 0.55, 0.375 * h, 0.17 * h, -1, 'couchee', 20)
    _registre(c, 0.565 * h)
    for g, n in ((-1, 0.335), (1, 0.35)): x = l / 2 + g * 0.115 * l; _trone(c, x, 0.59 * h, 0.04 * h); c.figure(x, 0.59 * h, n * h, -g, 'assise', 8); _nimbe(c, x - g * 0.02 * l, 0.875 * h, 0.05 * h); c.figure(l / 2 + g * 0.29 * l, 0.59 * h, 0.19 * h, -g, 'genoux', 6); _aile(c, l / 2 + g * 0.29 * l, 0.73 * h, 0.028 * h, g)
    return c


def majeste():
    """Portail Sainte-Anne : deux linteaux de petites scènes, la Vierge en majesté sous son dais, deux anges, un évêque et un roi."""
    c = Cellule('majeste', 7); l, h = c.l, c.h
    for i in range(11): c.figure(l * (0.055 + 0.089 * i), 0.01 * h, (0.17 + 0.02 * (i % 3 == 0)) * h, 1 if i % 4 < 2 else -1, ('debout', 'debout', 'assise')[i % 3], 5)
    _registre(c, 0.215 * h)
    for i in range(10): c.figure(l * (0.07 + 0.0955 * i), 0.235 * h, (0.185 + 0.015 * (i % 2)) * h, -1 if i % 3 else 1, 'debout' if i % 5 != 2 else 'genoux', 5)
    _registre(c, 0.45 * h); x = l / 2; _trone(c, x, 0.475 * h, 0.055 * h, 1.9); c.figure(x, 0.475 * h, 0.36 * h, 1, 'assise', 9); c.figure(x + 2, 0.60 * h, 0.13 * h, 1, 'assise', 34); _nimbe(c, x + 4, 0.80 * h, 0.055 * h)
    for g in (-1, 1): c.boudin((x + g * 0.145 * l, 0.475 * h), (x + g * 0.145 * l, 0.84 * h), 5, 5, 10); c.figure(x + g * 0.235 * l, 0.475 * h, 0.25 * h, -g, 'debout', 7); _aile(c, x + g * 0.235 * l, 0.665 * h, 0.034 * h, g); c.figure(x + g * 0.37 * l, 0.475 * h, 0.165 * h, -g, 'genoux', 6)
    c.trait([(x - 0.17 * l, 0.845 * h), (x, 0.90 * h), (x + 0.17 * l, 0.845 * h)], 9, 14); [c.bloc(x + q * l - 5, 0.87 * h, x + q * l + 5, 0.94 * h, 16) for q in (-0.09, 0, 0.09)]; return c


# ------------------------------------------------------------------ architecture
def voussure():
    """Un cordon des voussures, de la naissance (en bas) vers la clef : tore, gorge à quatre anges sous leurs dais, tore."""
    c = Cellule('voussure', 9); l, h = c.l, c.h
    for x, r in ((0.06, 0.055), (0.17, 0.030), (0.83, 0.030), (0.94, 0.055)): c.boudin((x * l, -20), (x * l, h + 20), r * l, r * l, 4)
    c.z += np.where((c.X > 0.21 * l) & (c.X < 0.79 * l), 0, 6); m = l / 2
    for i in range(4):
        y = h * i / 4; t = h * 0.178
        c.figure(m, y + 0.035 * h, t, 1 if i % 2 else -1, 'assise' if i % 2 else 'debout', 9); [_aile(c, m, y + 0.17 * h, 0.032 * h, g) for g in ((-1, 1) if i != 2 else ())]
        for q in (-0.2, 0, 0.2): c.boudin((m + q * l, y + 0.222 * h), (m + q * l * 0.8, y + 0.248 * h), 0.085 * l, 0.02 * l, 22)
        c.bloc(m - 0.27 * l, y + 0.012 * h, m + 0.27 * l, y + 0.030 * h, 22)
    return c


def soubassement():
    """Bas des ébrasements : deux rangs de médaillons à figures assises (vertus et vices, mois), sous une moulure ; plinthe nue."""
    c = Cellule('soubassement', 11); l, h = c.l, c.h; c.bloc(0, 0, l, 0.10 * h, 10); c.trait([(0, 0.105 * h), (l, 0.105 * h)], 0.018 * h, 6); c.trait([(0, 0.955 * h), (l, 0.955 * h)], 0.035 * h, 10); c.trait([(0, 0.89 * h), (l, 0.89 * h)], 0.015 * h, 4)
    for i in range(4):
        x = l * (i + 0.5) / 4; c.boudin((l * i / 4, 0.12 * h), (l * i / 4, 0.86 * h), 5, 5, 8)
        for y, q in ((0.33, 0), (0.70, 1)):
            r = l * 0.105; d = np.max([-np.hypot(c.X - x - a * r * 0.42, c.Y - y * h - b * r * 0.42) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))], axis=0) + r * 0.60 if q else r - np.hypot(c.X - x, c.Y - y * h)
            c.z = np.where(d > 0, np.minimum(c.z, 0) - 9, c.z); c.jonc(d, 6, 5); c.figure(x + (3 if i % 2 else -3), y * h - 0.80 * r, 1.62 * r, 1 if (i + q) % 2 else -1, 'assise' if (i + q) % 3 else 'debout', -5)
    return c


def porte():
    """Un tiers de vantail : la penture forgée, sa grande tige et ses rinceaux, sur les planches rouge brun."""
    c = Cellule('porte', 13); l, h = c.l, c.h; bois = np.array(lin(BOIS)); c.teinte = np.ones((h, l, 1)) * bois; p = l / 7; j = np.abs((c.X + p / 2) % p - p / 2); c.z -= 5 * np.clip(1 - j / 3.0, 0, 1); c.teinte = c.teinte * (1 + 0.16 * (np.floor((c.X + p / 2) / p) * 1.7 % 1 - 0.5) + 0.10 * np.sin(c.X * 0.9 + 3 * np.sin(c.Y * 0.012)))[..., None]
    f = Cellule('porte', 13); y = h / 2; f.trait([(0, y), (l * 0.94, y)], 10, 2, 6)
    def crosse(x0, y0, sx, sy, r, tours=1.55):
        q = [(x0 + sx * r * (1.0 - (1 - 0.78 * k / 26) * math.cos(tours * 2 * math.pi * k / 26)), y0 + sy * r * (0.35 * k / 26 + (1 - 0.78 * k / 26) * math.sin(tours * 2 * math.pi * k / 26))) for k in range(27)]; f.trait(q, 5.0, 2, 3.2); f.boule(*q[-1], 9, 3)
        for k in (8, 15): f.boule(q[k][0], q[k][1], 7.5, 2); f.boudin(q[k], (q[k][0] + sx * 9, q[k][1] + sy * 15), 4, 2.5, 2)
    for i in range(4):
        for g in (-1, 1): crosse(l * (0.05 + 0.225 * i), y + g * 6, 1, g, h * (0.165 if i % 2 else 0.19))
    for i in range(4):
        for g in (-1, 1): x = l * (0.17 + 0.225 * i); f.trait([(x, y), (x + 14, y + g * h * 0.25), (x + 2, y + g * h * 0.40), (x - 16, y + g * h * 0.455)], 4, 2, 2.6); f.boule(x - 17, y + g * h * 0.455, 7.5, 2)
    m = f.z > 0; c.z = np.where(m, f.z + 3, c.z); c.teinte = np.where(m[..., None], np.array(lin(FER)) * 1.25, c.teinte); return c


def frise():
    """Cordon de feuillage : crosses alternées entre deux listels."""
    c = Cellule('frise', 15); l, h = c.l, c.h; c.bloc(0, 0, l, 0.16 * h, 9); c.bloc(0, 0.84 * h, l, h, 13); n = 9; p = l / n
    for i in range(n + 1): x = i * p; c.trait([(x - p * 0.35, 0.2 * h), (x - p * 0.15, 0.55 * h), (x + p * 0.12, 0.70 * h), (x + p * 0.26, 0.52 * h)], 7, 3, 11); c.boudin((x + p * 0.3, 0.2 * h), (x + p * 0.42, 0.42 * h), 9, 6, 2)
    return c


def crochets():
    """Archivolte vue de face : boudin, gorge et crochets de feuilles au bord, découpés sur le vide."""
    c = Cellule('crochets', 17); l, h = c.l, c.h; c.boudin((-9, 0.14 * h), (l + 9, 0.14 * h), 0.13 * h, 0.13 * h, 4); c.boudin((-9, 0.42 * h), (l + 9, 0.42 * h), 0.10 * h, 0.10 * h, 9); c.bloc(0, 0, l, 0.52 * h, 2); n = 6; p = l / n
    for i in range(n): x = (i + 0.5) * p; c.trait([(x - 0.22 * p, 0.48 * h), (x - 0.08 * p, 0.72 * h), (x + 0.12 * p, 0.86 * h), (x + 0.24 * p, 0.70 * h)], 0.10 * h, 8, 0.15 * h)
    c.coupe = c.z > 1; return c


def arcature():
    """Arcature aveugle des contreforts : deux lancettes tréflées, un trèfle au-dessus, fonds en creux."""
    c = Cellule('arcature', 19); l, h = c.l, c.h; c.z += 12
    for i in (0, 1):
        x = l * (0.28 + 0.44 * i); w = 0.155 * l; dedans = (np.abs(c.X - x) < w) & (c.Y > 0.05 * h) & (c.Y < 0.60 * h); y = c.Y - 0.60 * h; o = (y >= 0) & (np.hypot(np.abs(c.X - x) + 0.9 * w, y) < 1.9 * w); d = dedans | o; c.z = np.where(d, -12, c.z)
        for g in (-1, 1): c.boudin((x + g * w, 0.05 * h), (x + g * w, 0.60 * h), 7, 7, 8); c.boule(x + g * w, 0.60 * h, 11, 9); c.boule(x + g * 0.62 * w, 0.665 * h, 10, 2)
        c.jonc(np.where(y > 0, np.hypot(np.abs(c.X - x) + 0.9 * w, y) - 1.9 * w - 5, 99), 6, 10)
    d = np.min([np.hypot(c.X - l / 2 - a * 0.10 * l, c.Y - 0.845 * h - b * 0.10 * l) for a, b in ((0, 0.8), (-0.8, -0.5), (0.8, -0.5))], axis=0) - 0.095 * l; c.z = np.where(d < 0, -12, c.z); c.jonc(d - 5, 6, 10); c.trait([(0, 0.985 * h), (l, 0.985 * h)], 10, 10); return c


def colonnes():
    """Fond des ébrasements, derrière les statues : colonnettes en délit et leurs ombres profondes."""
    c = Cellule('colonnes', 21); l, h = c.l, c.h; c.z -= 26
    for i in range(5): x = l * i / 4; c.boudin((x, -20), (x, h + 20), 0.062 * l, 0.062 * l, -6); c.boudin((x + l / 8, -20), (x + l / 8, h + 20), 0.030 * l, 0.030 * l, -22)
    for y in (0.02, 0.95): c.trait([(0, y * h), (l, y * h)], 9, -2)
    return c


def dais():
    """Dais d'architecture au-dessus des statues : trois petits gâbles, tourelles, dessous creux."""
    c = Cellule('dais', 23); l, h = c.l, c.h; c.z += np.where(c.Y > 0.30 * h, 14, -20)
    for i in range(3):
        x = l * (i + 0.5) / 3; w = l / 6; c.z = np.where((np.abs(c.X - x) < 0.60 * w) & (c.Y < 0.42 * h + 0.30 * h * (1 - np.abs(c.X - x) / (0.60 * w))) & (c.Y > 0.18 * h), -16, c.z)
        c.trait([(x - w, 0.36 * h), (x, 0.82 * h), (x + w, 0.36 * h)], 7, 20); c.boule(x, 0.86 * h, 11, 20); c.boudin((x - w, 0.10 * h), (x - w, 0.92 * h), 8, 7, 22); c.bloc(x - 0.25 * w, 0.80 * h, x + 0.25 * w, h, 18)
    c.boudin((l, 0.10 * h), (l, 0.92 * h), 8, 7, 22); c.trait([(0, 0.97 * h), (l, 0.97 * h)], 9, 18); return c


def arc_roi():
    """Arc tréflé de la galerie des rois, découpé."""
    c = Cellule('arc-roi', 25); l, h = c.l, c.h; m = l / 2; vide = np.minimum(np.hypot(c.X - m, c.Y - 0.42 * h) - 0.27 * l, np.minimum(np.hypot(np.abs(c.X - m) - 0.22 * l, c.Y - 0.20 * h) - 0.20 * l, np.maximum(np.abs(c.X - m) - 0.40 * l, c.Y - 0.20 * h)))
    c.z = np.where(vide < 0, 0, 6.0); c.jonc(vide - 7, 8, 6); c.jonc(c.Y - 0.90 * h, 12, 8); [c.boule(m + g * 0.40 * l, 0.74 * h, 13, 5) for g in (-1, 1)]; c.coupe = vide > 0; return c


def _roue(c, n, rayons, t):
    """Remplage d'un quart de rose de `n` pétales puis 2n : cercles, rais à colonnettes, têtes en arc et trèfles, écoinçons ; centre en bas à gauche."""
    R = c.l * 0.985; r = np.hypot(c.X, c.Y); a = np.arctan2(c.Y, c.X); r0, r1, r2 = (q * R for q in rayons); c.jonc(r - r0, t, 2); c.jonc(r - r0 * 0.62, t * 0.6, 0)
    for k, ra, rb in ((n, r0, r1), (2 * n, r1, r2)):
        p = 2 * math.pi / k; u = (a % p) - p / 2; q = rb * math.sin(p / 2) * 0.93; rc = rb - q * 1.12; x, y = r * np.sin(np.abs(u)), r * np.cos(u)
        rai = np.where((r > ra) & (r < rc + 0.3 * q), r * np.sin(p / 2 - np.abs(u)), 99); c.jonc(rai, t * 0.85, 2); c.jonc(np.where((r > ra) & (r < ra + 3.2 * t), rai, 99), t * 1.5, 3); c.jonc(np.where(np.abs(r - rc) < 1.6 * t, rai, 99), t * 1.5, 3)
        tete = np.hypot(x, y - rc) - q * 0.86; c.jonc(np.where(y > rc * 0.995, tete, 99), t * 0.9, 2); plein = (y > rc) & (tete > 0) & (r < rb); c.z = np.where(plein, np.maximum(c.z, 3), c.z); trou = np.hypot(r * np.sin(p / 2 - np.abs(u)), r * np.cos(p / 2 - np.abs(u)) - rb * 0.985) - q * 0.26; c.z = np.where((trou < 0) & (r < rb), 0, c.z); c.jonc(np.where(r < rb, trou - 2, 99), t * 0.5, 2)
        for g in (0.55,): c.jonc(np.where(y > rc - q, np.hypot(x - q * g, y - rc + 0.1 * q) - q * 0.32, 99) * np.where(x < q * 0.62, 9, 1), t * 0.55, 0)
        c.jonc(r - rb, t * 1.05, 3)
    c.jonc(r - (r2 + R) / 2, (R - r2) / 2, 3); c.z = np.where((r > r2) & (r < R), np.maximum(c.z, 5), c.z); c.coupe = (c.z > 0.6) & (r < R + 2); return c


def rose(): return _roue(Cellule('rose', 27), 12, (0.17, 0.52, 0.93), 6.2)
def rose_t(): return _roue(Cellule('rose-t', 29), 16, (0.12, 0.47, 0.94), 5.0)


def lancette():
    """Remplage d'une baie : deux lancettes tréflées sous une rosace à six lobes, dans son arc brisé ; le verre est derrière."""
    c = Cellule('lancette', 31); l, h = c.l, c.h; m = l / 2; t = 6.5
    def ogive(x0, w, y0, k=1.55): y = c.Y - y0; R = k * w; return np.where(y > 0, np.hypot(np.abs(c.X - x0) + R - w, y) - R, np.abs(c.X - x0) - w)
    ext = ogive(m, 0.485 * l, 0.62 * h, 1.42); c.jonc(ext + 9, 11, 4)
    for g in (-1, 1): d = ogive(m + g * 0.225 * l, 0.205 * l, 0.52 * h, 1.3); c.jonc(np.where(c.Y > 0, d, 99), t, 3); c.jonc(np.hypot(c.X - m - g * 0.225 * l, c.Y - 0.555 * h) - 0.15 * l, t * 0.5, 0)
    c.boudin((m, -20), (m, 0.56 * h), t * 1.15, t * 1.15, 4); q = np.hypot(c.X - m, c.Y - 0.755 * h); c.jonc(q - 0.215 * l, t, 3); a = np.arctan2(c.Y - 0.755 * h, c.X - m); p = math.pi / 3; u = (a % p) - p / 2; c.jonc(np.hypot(q * np.sin(u), q * np.cos(u) - 0.125 * l) - 0.062 * l, t * 0.55, 1)
    c.trait([(0, 5), (l, 5)], 12, 3); c.coupe = (c.z > 0.6) & (ext < 0); return c


def vitrail():
    """Verre vu du dehors, en plein jour : peu de couleur, gris bleuté et brun, ses plombs, ses médaillons, ses barlotières."""
    c = Cellule('vitrail', 33); l, h = c.l, c.h; r = c.r; X, Y = c.X, c.Y; T = np.array([[86, 98, 116], [98, 92, 88], [74, 92, 116], [112, 104, 92], [92, 80, 86], [82, 100, 98]], float); pl = np.zeros((h, l)); cel = np.zeros((h, l), int)
    # fond en losanges, médaillons ronds et en amande un rang sur deux
    p = l / 9; a, b = (X + Y * 0.72) / p, (X - Y * 0.72) / p; pl = np.maximum(pl, (np.abs(a - np.round(a)) < 0.055) | (np.abs(b - np.round(b)) < 0.055)); cel = (np.floor(a) * 7 + np.floor(b) * 13).astype(int)
    for i in range(3):
        for j in range(4):
            x, y = l * (i + 0.5) / 3, h * (j + 0.5) / 4; d = np.hypot(X - x, (Y - y) * (1.0 if (i + j) % 2 else 0.86)); R = l * 0.137; g = np.arctan2(Y - y, X - x); m = d < R; k = np.floor(g / (math.pi / 4 if (i + j) % 2 else math.pi / 3) + 0.3 * j) + 20 * (d < 0.5 * R)
            cel = np.where(m, (31 * i + 57 * j + 5 * k).astype(int), cel); f = g / (math.pi / 4 if (i + j) % 2 else math.pi / 3) + 0.3 * j; pl = np.where(m, (np.abs(d - 0.5 * R) < 2.4) | ((np.abs(f - np.round(f)) * d < 2.0) & (d > 0.5 * R)), pl); pl = np.maximum(pl, np.abs(d - R) < 3.4)
    alea = r.rand(512); cel = np.abs(cel) % 512; coul = T[(alea[cel] * 6).astype(int)] * (0.78 + 0.5 * r.rand(512)[cel])[..., None]
    bar = (np.abs((Y + 6) % (h / 8) - 6) < 3.2) | (np.abs((X + 5) % (l / 3) - 5) < 3.0)
    coul = np.where((pl > 0)[..., None], np.array([132, 132, 128.0]), coul); coul = np.where(bar[..., None], np.array([58, 57, 58.0]), coul); q = np.clip(coul / 255, 0, 1); c.lineaire = np.where(q <= 0.04045, q / 12.92, ((q + 0.055) / 1.055) ** 2.4); return c


def claire_voie():
    """Galerie ajourée : quatre lancettes et leurs trèfles, découpés ; pour les triforiums de verre et la haute galerie."""
    c = Cellule('claire-voie', 35); l, h = c.l, c.h; n = 4; p = l / n; X = (c.X % p) - p / 2; c.jonc(np.abs(X) - p / 2, 8, 4); y = c.Y - 0.56 * h; w = 0.42 * p; d = np.hypot(np.abs(X) + 0.35 * w, y) - 1.35 * w; c.jonc(np.where(y > 0, d, 99), 7, 3); z = (y > 0) & (d > 0) & (c.Y < 0.95 * h); o = np.hypot(np.abs(np.abs(X) - p / 2), c.Y - 0.83 * h) - 0.17 * p; c.z = np.where(z, np.maximum(c.z, 4), c.z); c.z = np.where(o < 0, 0, c.z); c.jonc(o - 3, 5, 3)
    c.jonc(np.hypot(X, y + 2) - 0.30 * p, 3.5, 0); c.boudin((-9, 0.965 * h), (l + 9, 0.965 * h), 0.04 * h, 0.04 * h, 6); c.boudin((-9, 0.02 * h), (l + 9, 0.02 * h), 0.05 * h, 0.05 * h, 6); c.coupe = c.z > 0.6; return c


def pierre(nom='pierre'):
    c = Cellule(nom, 37); l, h = c.l, c.h
    if nom == 'pierre':
        for i in range(3): c.z -= 4 * np.clip(1 - np.abs(c.Y - h * i / 3) / 2.5, 0, 1); q = l * (0.3 if i % 2 else 0.75); c.z -= 4 * ((np.abs(c.X - q) < 2) & (c.Y > h * i / 3) & (c.Y < h * (i + 1) / 3))
    return c


def abat_son():
    """Lames de bois des baies des tours, sous leur ombre."""
    c = Cellule('abat-son', 39); l, h = c.l, c.h; n = 5; p = h / n; y = c.Y % p; c.z = np.where(y < 0.62 * p, 20 * (1 - y / (0.62 * p)) + 4, -16); c.teinte = np.ones((h, l, 1)) * np.array(lin((132, 120, 104))); return c


FABRIQUES = {**{n: functools.partial(statue, n) for n in STATUES}, 'jugement': jugement, 'voussure': voussure, 'couronnement': couronnement, 'majeste': majeste, 'soubassement': soubassement, 'porte': porte, 'frise': frise, 'rose': rose, 'rose-t': rose_t,
             'lancette': lancette, 'vitrail': vitrail, 'arcature': arcature, 'colonnes': colonnes, 'dais': dais, 'crochets': crochets, 'arc-roi': arc_roi, 'claire-voie': claire_voie, 'pierre': pierre, 'abat-son': abat_son, 'nu': functools.partial(pierre, 'nu')}


@functools.lru_cache(None)
def morceau(nom): return FABRIQUES[nom]()


def saillie(nom, nx, nz):
    """Saillie du morceau aux nœuds d'une grille de nx × nz mailles, du pied vers le haut, en fraction de la largeur du morceau."""
    c = morceau(nom); z = flou(np.maximum(c.z, 0), max(3, c.l // (4 * nx))); j = np.clip((np.arange(nx + 1) / nx * (c.l - 1)).astype(int), 0, c.l - 1); i = np.clip(((1 - np.arange(nz + 1) / nz) * (c.h - 1)).astype(int), 0, c.h - 1); return z[np.ix_(i, j)] / c.l


def planche():
    """La planche, rvb et découpe, réduite en moyenne pondérée : aucun liseré sombre au bord d'une découpe."""
    A = np.zeros((H, L, 4), np.uint8)
    for nom, (x, y, l, h) in ZONES.items():
        c = morceau(nom); rgb = getattr(c, 'lineaire', None); rgb = rendre(c) if rgb is None else rgb; a = np.ones(c.z.shape) if c.coupe is None else c.coupe.astype(float)
        bloc = lambda v: v.reshape(h, SUR, l, SUR, -1).mean((1, 3)); w = bloc(a); m = bloc(rgb * a[..., None]) / np.maximum(w, 1e-3); q = np.where(w > 0.02, m, np.array(lin(PIERRE)) * 0.45)
        s = np.where(q <= 0.0031308, q * 12.92, 1.055 * np.maximum(q, 1e-6) ** (1 / 2.4) - 0.055); A[y:y + h, x:x + l, :3] = np.clip(s * 255 + 0.5, 0, 255); A[y:y + h, x:x + l, 3] = np.clip(w[..., 0] * 255 + 0.5, 0, 255)
    return Image.fromarray(A, 'RGBA')


if __name__ == '__main__':
    import sys
    planche().save(sys.argv[1])
