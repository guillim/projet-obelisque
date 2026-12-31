"""T825, étape 3 : la planche de la Sainte-Chapelle et des piliers de la cour du Mai, 1024 x 480 (rvb et découpe), peinte par le code : aucun pixel de photo.
Chaque morceau est un champ de hauteur (`cathedrale_atlas.Cellule`) dessiné en mètres, x depuis le milieu et y depuis le pied ; le relief des remplages, des gâbles
et des crochets est éclairé une fois pour toutes, surtout par le ciel : tout ce qu'on voit du boulevard est à l'ombre l'après-midi."""
import functools
import io
import math

import numpy as np
from PIL import Image

import cathedrale_atlas as CA
from zones_outils import lin

L, H, SUR = 1024, 480, 3
PIERRE, PLOMB, OR = (214, 204, 182), (134, 139, 145), (206, 166, 82)
VIDE = -999.0
# nom : (x, y du haut, largeur, hauteur) en texels, puis la taille en mètres
ZONES = {'baie4': (0, 0, 128, 480, 5.4, 18.0), 'baie2': (128, 0, 72, 480, 2.8, 18.0), 'pilier': (200, 0, 112, 480, 1.2, 5.0), 'contrefort': (312, 0, 40, 480, 1.25, 20.0),
         'gable4': (352, 0, 176, 288, 5.6, 10.6), 'gable2': (528, 0, 112, 288, 3.2, 10.6), 'mur': (352, 288, 128, 192, 4.0, 6.0), 'toit': (480, 288, 160, 192, 5.4, 7.0),
         'etage1': (640, 0, 64, 176, 1.55, 6.4), 'etage2': (704, 0, 64, 176, 1.2, 5.6), 'souche': (768, 0, 64, 176, 1.9, 5.0), 'pinacle': (832, 0, 64, 176, 1.25, 3.4), 'pointe': (896, 0, 64, 176, 1.9, 5.0),
         'aiguille': (960, 0, 64, 304, 1.0, 17.0), 'croix': (960, 304, 64, 88, 1.3, 1.8), 'nu': (960, 392, 64, 88, 1.0, 1.4), 'crochets': (640, 176, 32, 304, 0.5, 5.0), 'ange': (672, 176, 128, 160, 3.4, 4.2),
         **{f'apotre{i}': (800 + 40 * i, 176, 40, 120, 0.8, 2.4) for i in range(4)}, 'feuilles': (800, 296, 160, 40, 1.4, 0.35), 'balustrade': (672, 336, 288, 56, 5.4, 1.25), 'corniche': (672, 392, 288, 44, 5.4, 1.0), 'crete': (672, 436, 288, 44, 5.4, 0.9)}


def uv(nom, a, b): x, y, l, h = ZONES[nom][:4]; return (x + 0.75 + a * (l - 1.5)) / L, 1 - (y + h - 0.75 - b * (h - 1.5)) / H


class Morceau(CA.Cellule):
    def __init__(self, nom, teinte=PIERRE, fond=0.0):
        _, _, l, h, w, t = ZONES[nom]; self.nom, self.l, self.h, self.w, self.t_ = nom, l * SUR, h * SUR, w, t; self.r = np.random.RandomState(sum(map(ord, nom))); self.coupe = None
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.full((self.h, self.l), float(fond)); self.kx, self.ky = self.l / w, self.h / t; self.p = min(self.kx, self.ky)
        self.x, self.y = self.X / self.kx - w / 2, self.Y / self.ky; self.teinte = np.ones((self.h, self.l, 1)) * np.array(lin(teinte))

    def boudin(self, *a, **k):
        """Celui de `Champ` remonte à zéro tout ce qu'il ne couvre pas : ici les creux et les jours restent."""
        z = self.z; self.z = np.zeros_like(z); super().boudin(*a, **k); self.z = np.where(self.z > 0, np.maximum(z, self.z), z)

    def lieu(self, d, r, base=0.0):
        """Moulure ronde de `r` mètres où la distance `d` (m) est nulle."""
        z = np.where(np.abs(d) < r, (base + np.sqrt(np.maximum(0, r * r - d * d))) * self.p, VIDE); np.maximum(self.z, z, out=self.z)

    def cadre(self, x0, x1, y0, y1, z): m = (self.x >= x0) & (self.x < x1) & (self.y >= y0) & (self.y < y1); self.z[m] = np.maximum(self.z[m], z * self.p)

    def barre(self, a, b, r, base=0.0, r1=None): q = lambda p: ((p[0] + self.w / 2) * self.kx, p[1] * self.ky); self.boudin(q(a), q(b), r * self.p, (r if r1 is None else r1) * self.p, base * self.p)

    def rond(self, x, y, r, base=0.0, haut=1.0): d = np.hypot(self.x - x, (self.y - y) / haut); np.maximum(self.z, np.where(d < r, (np.sqrt(np.maximum(0, r * r - d * d)) + base) * self.p, VIDE), out=self.z)

    def peindre(self, m, c): self.teinte[m] = np.array(lin(c)) if len(c) == 3 and max(c) > 1 else c

    def assises(self, h=0.34, l=0.9):
        """Joints de pierre de taille et pierres un peu différentes."""
        j = np.floor(self.y / h).astype(int); q = self.x / l + 0.5 * (j % 2); i = np.floor(q).astype(int); m = (np.abs(self.y / h - np.round(self.y / h)) * h < 0.018) | (np.abs(q - np.round(q)) * l < 0.014)
        self.z = np.where(m & (self.z < 0.02 * self.p), self.z - 0.03 * self.p, self.z); g = self.r.rand(4096)[(i * 37 + j * 101) % 4096]; self.teinte = self.teinte * (0.90 + 0.18 * g)[..., None]


def ogive(c, x0, w, y0, k=1.5):
    """Distance signée (m) au contour d'un arc brisé de demi-largeur `w` né à `y0` ; négative dedans."""
    y = c.y - y0; R = k * w; return np.where(y > 0, np.hypot(np.abs(c.x - x0) + R - w, y) - R, np.abs(c.x - x0) - w)


def lobes(c, x, y, r, n, tour=0.0):
    """Distance au contour d'une rosace de `n` lobes inscrite dans un cercle de rayon `r`."""
    d = np.hypot(c.x - x, c.y - y); a = np.arctan2(c.y - y, c.x - x) + tour; p = 2 * math.pi / n; u = (a % p) - p / 2; k = r * (0.52 if n > 4 else 0.46); return np.minimum(np.hypot(d * np.sin(u), d * np.cos(u) - (r - k)) - k, d - r * 0.35)


def vitrer(c, m, large):
    """Verre vu du dehors : sombre, un peu bleu, médaillons cernés de plomb, bordures et barlotières."""
    x, y = c.x, c.y; k = np.floor(x / large).astype(int); u = x - (k + 0.5) * large; pas = large * 1.06; j = np.floor(y / pas).astype(int); v = y - (j + 0.5) * pas; d = np.hypot(u, v); R = large * 0.33
    cel = (k * 13 + j * 7 + np.where(d < R, 3 + np.floor(np.arctan2(v, u) / (math.pi / 3)), 0) * 5 + (np.abs(u) > large * 0.38) * 31).astype(int) % 512
    T = np.array([[60, 72, 98], [84, 68, 78], [58, 82, 96], [96, 90, 78], [70, 64, 86], [76, 86, 92]], float); g = c.r.rand(512); f = 0.8 + 0.45 * c.r.rand(512); q = T[(g[cel] * 6).astype(int)] * f[cel][..., None]
    q = np.where((np.abs(d - R) < 0.035)[..., None], np.array([38, 38, 42.0]), q); q = np.where((np.abs(v + pas / 2) < 0.045)[..., None], np.array([44, 44, 48.0]), q)
    # le ciel dans le verre : plus clair vers le haut de la baie
    q = np.clip(q * (0.86 + 0.32 * (y / c.t_))[..., None] / 255, 0, 1); rgb = np.where(q <= 0.04045, q / 12.92, ((q + 0.055) / 1.055) ** 2.4); c.teinte[m] = rgb[m]; c.z[m] = -0.22 * c.p


def baie(nom):
    """Haute baie : lancettes, rosaces à lobes et leur verre, dans l'arc brisé qui remplit la travée ; pied à 10,6 m, naissance de l'arc à 22,4 m, clef à 27,6 m environ."""
    c = Morceau(nom); c.assises(); g = nom == 'baie4'; w = c.w / 2 - 0.17; ys = 11.8 if g else 13.9; k = 1.42 if g else 1.7; e = ogive(c, 0, w, ys, k); dans = (e < 0) & (c.y > 1.1); r = 0.075
    vitrer(c, dans, w / (2 if g else 1))
    for s in (-1, 1) if g else (0,):
        q = w / 2 if g else w; cx = s * w / 2; o = ogive(c, cx, q, ys - (1.0 if g else 0), 1.5 if g else k)
        if g: c.lieu(np.where(dans, o, 9), r * 1.15, 0.02)
        for i in (-1, 1): h = ogive(c, cx + i * q / 2, q / 2, ys - (2.5 if g else 1.5), 1.25); c.lieu(np.where(dans, h, 9), r, 0.0); t = lobes(c, cx + i * q / 2, ys - (2.35 if g else 1.35), q * 0.40, 3, -math.pi / 6); c.lieu(np.where(dans & (c.y > ys - (2.5 if g else 1.5)), t, 9), r * 0.5)
        y, R = (ys + 0.15, q * 0.46) if g else (ys + 0.75, q * 0.50); m = (np.hypot(c.x - cx, c.y - y) < R) & dans; c.lieu(np.where(dans, np.hypot(c.x - cx, c.y - y) - R, 9), r); c.lieu(np.where(m, lobes(c, cx, y, R * 0.94, 4 if g else 6), 9), r * 0.5)
        c.barre((cx, 1.0), (cx, ys - (1.6 if g else 0.6)), r, 0.02)
    if g: c.barre((0, 1.0), (0, ys + 0.2), r * 1.3, 0.03); y, R = ys + 2.25, w * 0.44; m = np.hypot(c.x, c.y - y) < R; c.lieu(np.hypot(c.x, c.y - y) - R, r * 1.15); c.lieu(np.where(m, lobes(c, 0, y, R * 0.94, 6), 9), r * 0.55)
    # la pierre pleine entre les rosaces et l'arc
    c.lieu(np.where(c.y > 1.0, e, 9), 0.16, 0.03); c.cadre(-9, 9, 0, 1.0, 0.05); c.lieu(c.y - 1.02, 0.12, 0.06); c.peindre(dans & (c.z > -0.2 * c.p), PIERRE)
    c.nuit = np.where(e < 0, 1 - 0.42 * np.clip((c.y - 12.6) / 4.6, 0, 1), 0.62); return c


def gable(nom):
    """Gâble à jour devant la baie : archivolte, rosace de l'écoinçon, rampants à crochets, fleuron. Le pied est à 22,4 m."""
    c = Morceau(nom); g = nom == 'gable4'; w = (5.4 if g else 2.8) / 2 - 0.17; ys = 0.0 if g else 2.1; k = 1.42 if g else 1.7; e = ogive(c, 0, w, ys, k); b, s = (3.0, 9.0) if g else (4.3, 9.0); W = c.w / 2 - 0.16; c.assises(0.3, 0.7)
    n = math.hypot(s - b, W); r = ((c.y - b) * W + (np.abs(c.x) - W) * (s - b)) / n                                   # distance au rampant, négative dessous
    plein = (e > 0) & ((r < 0) | ((c.y < b) & (np.abs(c.x) < W))) & (e < 9); c.z = np.where(plein, np.maximum(c.z, 0.02 * c.p), VIDE); c.lieu(np.where(c.y > ys - 2, e - 0.10, 9), 0.12, 0.10); c.lieu(np.where(c.y > ys - 2, e - 0.34, 9), 0.09, 0.05)
    y, R = (6.05, 0.86) if g else (6.75, 0.42); m = lobes(c, 0, y, R, 3, -math.pi / 6); c.z = np.where(m < 0, -0.18 * c.p, c.z); c.teinte = np.where((m < 0)[..., None], c.teinte * 0.42, c.teinte); c.lieu(m, 0.06, 0.05); c.lieu(np.hypot(c.x, c.y - y) - R * 1.16, 0.06, 0.04)
    if g:
        for i in (-1, 1): m = lobes(c, i * 1.55, 4.05, 0.30, 3, -math.pi / 6); c.z = np.where(m < 0, -0.12 * c.p, c.z); c.teinte = np.where((m < 0)[..., None], c.teinte * 0.5, c.teinte); c.lieu(m, 0.045, 0.03)
    c.lieu(np.where(c.y > b - 0.1, r + 0.10, 9), 0.13, 0.10); q = 9 if g else 7
    for i in range(q):
        t = (i + 0.35) / q
        for j in (-1, 1): x, y = j * W * (1 - t), b + (s - b) * t; f = ((s - b) / n, W / n); c.barre((x, y), (x + j * f[0] * 0.30, y + f[1] * 0.30 + 0.05), 0.085, 0.06, 0.12)
    c.barre((0, s - 0.3), (0, s + 0.95), 0.10, 0.08, 0.06); [c.rond(i * 0.24, s + 0.62, 0.17, 0.06) for i in (-1, 1)]; c.rond(0, s + 1.05, 0.20, 0.08, 1.4); c.coupe = c.z > -0.5 * c.p; c.z = np.maximum(c.z, -0.2 * c.p); return c


def contrefort():
    """Face d'un contrefort, de 10,6 à 30,6 m : assises, deux glacis, larmiers, gâblet aveugle en haut."""
    c = Morceau('contrefort'); c.assises(0.36, 0.7)
    for y in (6.4, 14.6): m = (c.y > y) & (c.y < y + 0.9); c.z = np.where(m, (0.35 - 0.38 * (c.y - y)) * c.p, c.z); c.lieu(c.y - y, 0.13, 0.22)
    for y in (2.2, 10.4): c.lieu(c.y - y, 0.09, 0.05)
    d = ogive(c, 0, 0.36, 17.3); c.z = np.where((d < 0) & (c.y > 15.9), -0.10 * c.p, c.z); c.lieu(np.where(c.y > 15.9, d, 9), 0.06, 0.04); c.lieu(c.y - 19.75, 0.16, 0.10); return c


def mur(): c = Morceau('mur'); c.assises(0.4, 1.0); return c


def toit():
    """Comble de plomb : tables à joints debout, recouvrements en quinconce, coulures."""
    c = Morceau('toit', PLOMB); p = c.w / 6; i = np.floor(c.x / p + 0.0001).astype(int); u = c.x - (np.floor(c.x / p) + 0.5) * p; c.lieu(np.abs(u) - p / 2, 0.05, 0.02); q = c.y / 1.75 + 0.5 * (i % 2); v = (q - np.floor(q)) * 1.75; c.z += 0.05 * c.p * np.clip(1 - v / 0.10, 0, 1)
    f = c.r.rand(64)[(i * 7 + np.floor(q).astype(int) * 11) % 64]; g = np.interp(c.X[0], np.linspace(0, c.l, 60), c.r.rand(60)); c.teinte = c.teinte * ((0.86 + 0.24 * f) * (0.9 + 0.22 * g[None, :]))[..., None]; return c


def a_jour(nom, w, ys, gab, n=2):
    """Étage de la flèche, une face : arcade à jour, petit gâble, balustre ; plomb sombre, arêtes dorées."""
    c = Morceau(nom, (112, 117, 124)); D = c.w / 2; e = ogive(c, 0, w, ys, 1.6); r = 0.06; s = c.t_ - 0.5; c.z = np.where((e < 0) & (c.y > 0.9), VIDE, 0.02 * c.p); W = D - 0.03; m = math.hypot(s - gab, W); q = ((c.y - gab) * W + (np.abs(c.x) - W) * (s - gab)) / m; c.z = np.where((q > 0) & (c.y > gab), VIDE, c.z)
    c.lieu(np.where(c.y > 0.9, e, 9), r, 0.05); c.barre((0, 0.9), (0, ys + 0.1), 0.045, 0.02); [c.lieu(np.where((c.y > 0.9) & (np.abs(c.x) < w), ogive(c, i * w / 2, w / 2, ys - 0.7, 1.3), 9), 0.045) for i in (-1, 1)]; c.lieu(np.where(e < 0, np.hypot(c.x, c.y - ys - 0.35) - w * 0.42, 9), 0.045)
    c.lieu(np.where(c.y > gab - 0.1, q + 0.05, 9), 0.06, 0.05); [c.rond(j * W * (1 - t), gab + (s - gab) * t + 0.03, 0.075, 0.03) for t in (0.2, 0.45, 0.7) for j in (-1, 1)]; c.barre((0, s - 0.2), (0, s + 0.4), 0.05, 0.04, 0.03); c.rond(0, s + 0.3, 0.09, 0.03)
    for y in (0.08, 0.86): c.lieu(c.y - y, 0.07, 0.05)
    [c.lieu(np.where((c.y > 0.1) & (c.y < 0.85), lobes(c, i * D * 0.5, 0.47, 0.2, 4), 9), 0.03, 0.02) for i in (-1, 0, 1)]; bord = np.abs(np.abs(c.x) - D + 0.045) < 0.045; c.z = np.where(bord & (c.y < gab), 0.08 * c.p, c.z); c.peindre((bord & (c.y < gab)) | ((np.abs(q + 0.05) < 0.05) & (c.y > gab)), OR); c.coupe = c.z > -1 * c.p; c.z = np.maximum(c.z, -0.2 * c.p); return c


def souche():
    """Base de la flèche : arcature aveugle entre deux moulures, semis de fleurs de lys dorées."""
    c = Morceau('souche', (112, 117, 124)); D = c.w / 2
    for i in (-1, 1): d = ogive(c, i * D * 0.47, D * 0.38, 2.6, 1.4); c.z = np.where((d < 0) & (c.y > 0.7), -0.12 * c.p, c.z); c.lieu(np.where(c.y > 0.7, d, 9), 0.05, 0.03); [c.peindre((np.abs(c.x - i * D * 0.47) * 1.6 + np.abs(c.y - y) < 0.13) & (d < 0), OR) for y in (1.3, 2.1, 2.9)]
    for y in (0.15, 0.6, 3.9, 4.7): c.lieu(c.y - y, 0.10, 0.04)
    c.peindre(np.abs(c.y - 3.9) < 0.05, OR); return c


def pinacle():
    """Fût d'un pinacle : panneau en arc brisé sous un gâblet à crochets."""
    c = Morceau('pinacle'); d = ogive(c, 0, 0.34, 1.5, 1.4); c.z = np.where((d < 0) & (c.y > 0.35), -0.14 * c.p, 0.02 * c.p); c.teinte = np.where(((d < 0) & (c.y > 0.35))[..., None], c.teinte * 0.6, c.teinte); c.lieu(np.where(c.y > 0.35, d, 9), 0.06, 0.04); c.barre((0, 0.35), (0, 1.6), 0.04); W, b, s = 0.6, 1.95, 3.0; n = math.hypot(s - b, W); q = ((c.y - b) * W + (np.abs(c.x) - W) * (s - b)) / n
    c.z = np.where((q > 0) & (c.y > b), VIDE, c.z); c.lieu(np.where(c.y > b - 0.05, q + 0.05, 9), 0.07, 0.05); [c.rond(j * W * (1 - t), b + (s - b) * t + 0.05, 0.08, 0.04) for t in (0.1, 0.4, 0.7) for j in (-1, 1)]; c.barre((0, s - 0.1), (0, s + 0.3), 0.06, 0.03, 0.04); c.lieu(c.y - 0.12, 0.10, 0.05); c.coupe = c.z > -1 * c.p; c.z = np.maximum(c.z, -0.2 * c.p); return c


def pointe():
    """Flèche d'un pinacle, de face : pan, arêtes à crochets, fleuron, découpés sur le ciel."""
    c = Morceau('pointe'); h = 4.1; w = 0.56 * (1 - c.y / h); c.z = np.where((np.abs(c.x) < w) & (c.y < h), 0.10 * c.p, VIDE)
    for i in range(7): y = 0.3 + 0.52 * i; x = 0.56 * (1 - y / h); [c.barre((j * x, y), (j * (x + 0.20), y + 0.16), 0.055, 0.08, 0.09) for j in (-1, 1)]; c.rond(0, y, 0.075, 0.08)
    c.barre((0, h - 0.4), (0, h + 0.7), 0.07, 0.05, 0.05); [c.rond(j * 0.16, h + 0.32, 0.12, 0.05) for j in (-1, 1)]; c.rond(0, h + 0.62, 0.13, 0.05, 1.5); c.coupe = c.z > 0; c.z = np.maximum(c.z, -0.1 * c.p); return c


def aiguille():
    """Un pan de l'aiguille : tables de plomb, joints soulignés d'or, fleurs de lys dorées, bagues."""
    c = Morceau('aiguille', (108, 113, 120));
    for i in range(12): y = 0.7 + 1.38 * i; c.z = np.where(np.abs(c.y - y) < 0.06, 0.05 * c.p, c.z); c.peindre(np.abs(c.y - y) < 0.03, OR); c.peindre((np.abs(c.x) * 1.5 + np.abs(c.y - y - 0.7) * 0.8 < 0.15) | ((np.abs(c.y - y - 0.62) < 0.05) & (np.abs(c.x) < 0.24)), OR)
    c.peindre(np.abs(c.x) > 0.455, OR); return c


def crochets():
    """Arête à crochets, dressée : la tige au bord gauche."""
    c = Morceau('crochets', (118, 112, 96), -9.0); c.barre((-0.25, -1), (-0.25, 6), 0.07)
    for i in range(6): y = 0.1 + 5.0 / 6 * i; c.barre((-0.22, y), (0.02, y + 0.26), 0.07, 0.0, 0.09); c.rond(0.05, y + 0.36, 0.12)
    c.coupe = c.z > 0; c.z = np.maximum(c.z, -5); return c


def croix():
    c = Morceau('croix', OR, -9.0); c.rond(0, 0.22, 0.2); c.barre((0, 0.1), (0, 1.7), 0.06); c.barre((-0.42, 1.05), (0.42, 1.05), 0.055); [c.rond(x, y, 0.10) for x, y in ((-0.45, 1.05), (0.45, 1.05), (0, 1.66))]; c.lieu(np.hypot(c.x, c.y - 1.05) - 0.24, 0.04); c.coupe = c.z > 0; c.z = np.maximum(c.z, -5); return c


def ange():
    """L'archange du chevet, vu de face : robe à plis, ailes ouvertes, bras croisés sur la hampe d'une croix."""
    c = Morceau('ange', (128, 136, 132), -9.0); q = lambda x, y: ((x + c.w / 2) * c.kx, y * c.ky)
    for g in (-1, 1):
        for i in range(10): t = i / 9; a = (g * (0.28 + 1.05 * t), 2.75 + 0.95 * math.sin(2.3 * t)); c.barre(a, (g * (0.42 + 1.12 * t), 1.25 + 1.05 * t * t), 0.12, 0.02 + 0.02 * (i % 2), 0.06)
        c.barre((g * 0.2, 2.7), (g * 0.75, 3.62), 0.13, 0.08); c.barre((g * 0.75, 3.62), (g * 1.36, 3.55), 0.13, 0.08, 0.07)
    c.boudin(q(0, 0.1), q(0, 1.75), 0.50 * c.p, 0.34 * c.p, 0.1 * c.p, 0.6, 0.18); c.boudin(q(0, 1.7), q(0, 2.6), 0.33 * c.p, 0.36 * c.p, 0.16 * c.p, 0.35, 0.2); [c.barre((g * 0.36, 2.62), (g * 0.46, 2.0), 0.13, 0.28, 0.11) for g in (-1, 1)]; [c.barre((g * 0.46, 2.0), (g * -0.02, 2.12), 0.11, 0.42, 0.09) for g in (-1, 1)]
    c.rond(0, 3.0, 0.21, 0.3, 1.2); c.lieu(np.hypot(c.x, c.y - 3.05) - 0.36, 0.035, 0.1); c.barre((0.12, 0.1), (0.12, 3.9), 0.045, 0.5); c.barre((-0.14, 3.55), (0.38, 3.55), 0.045, 0.5); c.coupe = c.z > 0; c.z = np.maximum(c.z, -5); return c


def apotre(i):
    c = Morceau(f'apotre{i}', (128, 136, 132), -9.0); c.r = np.random.RandomState(11 + 7 * i); c.figure(c.l / 2, 0.03 * c.h, 0.90 * c.h, -1 if i % 2 else 1, 'debout', 3); c.lieu(np.hypot(c.x, c.y - 2.1) - 0.2, 0.03, 0.02); c.coupe = c.z > 0; c.z = np.maximum(c.z, -5); return c


def feuilles():
    """Rang de feuilles d'acanthe d'un chapiteau, avec son astragale."""
    c = Morceau('feuilles', fond=-0.0); p = c.w / 7
    for i in range(7): x = -c.w / 2 + p * (i + 0.5); c.barre((x, 0.03), (x, 0.24), p * 0.30, 0.0, p * 0.38); c.rond(x, 0.27, p * 0.34, 0.03); [c.barre((x, 0.05 + 0.07 * k), (x + j * p * 0.42, 0.11 + 0.07 * k), 0.022, 0.03, 0.014) for k in range(3) for j in (-1, 1)]
    c.lieu(c.y - 0.02, 0.025, 0.03); return c


def balustrade():
    """Garde-corps à jour : arcature trilobée entre deux lisses."""
    c = Morceau('balustrade', fond=-9.0); p = c.w / 9; k = np.floor(c.x / p + 0.5); u = c.x - k * p; x, c.x = c.x, u
    c.lieu(np.abs(u) - p / 2, 0.06, 0.03); e = ogive(c, 0, p / 2 - 0.04, 0.62, 1.2); c.z = np.where((e > 0) & (c.y > 0.6), np.maximum(c.z, 0.02 * c.p), c.z); c.lieu(np.where((c.y > 0.45) & (e < 0.03), lobes(c, 0, 0.66, 0.25, 3, -math.pi / 6), 9), 0.045); c.x = x; c.cadre(-9, 9, 0, 0.16, 0.05); c.cadre(-9, 9, 1.05, 1.25, 0.08); c.lieu(c.y - 1.12, 0.10, 0.06)
    c.coupe = c.z > -1 * c.p; c.z = np.maximum(c.z, -0.2 * c.p); return c


def corniche():
    """Corniche à crochets de feuillage, larmier dessus."""
    c = Morceau('corniche', fond=-0.04); p = c.w / 14; k = np.floor(c.x / p) + 0.5
    for i in range(-7, 7): x = p * (i + 0.5); c.barre((x - 0.05, 0.12), (x + 0.03, 0.46), 0.07, 0.0, 0.10); c.rond(x + 0.02, 0.54, 0.13, 0.06)
    c.lieu(c.y - 0.05, 0.05, 0.04); c.lieu(c.y - 0.78, 0.13, 0.10); c.cadre(-9, 9, 0.86, 1.0, 0.18); return c


def crete():
    """Crête du faîtage, à jour : fleurs de lys de plomb doré sur une lisse."""
    c = Morceau('crete', (150, 138, 104), -9.0); p = c.w / 12; c.cadre(-9, 9, 0, 0.16, 0.05)
    for i in range(-6, 6): x = p * (i + 0.5); c.barre((x, 0.1), (x, 0.82), 0.045, 0.03, 0.02); c.rond(x, 0.56, 0.075, 0.03, 1.7); [c.barre((x, 0.36), (x + j * 0.13, 0.54), 0.035, 0.02, 0.045) for j in (-1, 1)]; c.barre((x - p / 2, 0.12), (x - p / 2, 0.34), 0.05, 0.0, 0.03)
    c.coupe = c.z > 0; c.z = np.maximum(c.z, -5); return c


def pilier():
    """Une face du fût d'un pilier de la cour du Mai, de 5 m : table encadrée, chute de feuilles et de fruits nouée en haut, bouclier au milieu, rosace en bas."""
    c = Morceau('pilier'); c.assises(0.62, 9.0); d = np.maximum(np.abs(c.x) - 0.42, np.abs(c.y - 2.5) - 2.22); c.z = np.where(d < 0, -0.035 * c.p, c.z); c.lieu(d, 0.035, 0.012); c.lieu(d + 0.07, 0.014, -0.02)
    for g in (-1, 1): c.barre((0, 4.55), (g * 0.20, 4.42), 0.03, 0.02, 0.05); c.barre((g * 0.20, 4.42), (g * 0.27, 4.05), 0.045, 0.0, 0.015); c.barre((g * 0.02, 4.55), (g * 0.13, 4.63), 0.05, 0.02, 0.03)
    r = c.r
    for i in range(30):
        y = 4.42 - 0.047 * i; e = 0.05 + 0.09 * math.sin(math.pi * min(1, (i + 3) / 30)); [c.barre((j * 0.02, y), (j * (e + 0.05 * r.rand()), y - 0.06 - 0.03 * r.rand()), 0.030, 0.02, 0.012) for j in (-1, 1)]; i % 3 == 0 and c.rond((r.rand() - 0.5) * e, y, 0.045, 0.035)
    y0 = 2.35; q = np.hypot(c.x / 0.29, (c.y - y0) / 0.40); c.z = np.where(q < 1, (0.03 + 0.05 * np.sqrt(np.maximum(0, 1 - q * q))) * c.p, c.z); c.lieu((q - 1) * 0.33, 0.032, 0.03)
    for g in (-1, 1): c.barre((g * 0.14, y0 + 0.47), (g * 0.33, y0 + 0.28), 0.045, 0.03, 0.03); c.barre((g * 0.33, y0 - 0.22), (g * 0.10, y0 - 0.50), 0.03, 0.03, 0.05)
    for x, y, s in ((-0.10, y0 + 0.12, 1), (0.10, y0 + 0.12, 1), (0, y0 - 0.14, 1)): c.barre((x, y - 0.07), (x, y + 0.08), 0.022, 0.085, 0.012); [c.barre((x, y - 0.01), (x + j * 0.055, y + 0.035), 0.016, 0.085, 0.014) for j in (-1, 1)]
    for i in range(14): y = 1.72 - 0.06 * i; e = 0.16 * (1 - i / 15); [c.barre((0, y), (j * e, y + 0.07), 0.028, 0.0, 0.012) for j in (-1, 1)]
    m = lobes(c, 0, 0.58, 0.22, 6); c.lieu(np.hypot(c.x, c.y - 0.58) - 0.25, 0.025, 0.0); c.z = np.where(m < 0, 0.05 * c.p, c.z); c.rond(0, 0.58, 0.06, 0.04); return c


FAB = dict(baie4=lambda: baie('baie4'), baie2=lambda: baie('baie2'), pilier=pilier, contrefort=contrefort, gable4=lambda: gable('gable4'), gable2=lambda: gable('gable2'), mur=mur, toit=toit, etage1=lambda: a_jour('etage1', 0.52, 3.4, 4.3), etage2=lambda: a_jour('etage2', 0.40, 2.9, 3.7),
           souche=souche, pinacle=pinacle, pointe=pointe, aiguille=aiguille, croix=croix, nu=lambda: Morceau('nu'), crochets=crochets, ange=ange, feuilles=feuilles, balustrade=balustrade, corniche=corniche, crete=crete, **{f'apotre{i}': functools.partial(apotre, i) for i in range(4)})


def planche():
    """La planche réduite en moyenne pondérée : aucun liseré sombre au bord d'une découpe."""
    A = np.zeros((H, L, 4), np.uint8)
    for nom, (x, y, l, h, _, _) in ZONES.items():
        c = FAB[nom](); rgb = CA.rendre(c, 0.5, 1.25, 0.02) * getattr(c, 'nuit', np.ones(c.z.shape))[..., None]; a = np.ones(c.z.shape) if c.coupe is None else c.coupe.astype(float)
        bloc = lambda v: v.reshape(h, SUR, l, SUR, -1).mean((1, 3)); w = bloc(a); m = bloc(rgb * a[..., None]) / np.maximum(w, 1e-3); q = np.where(w > 0.02, m, c.teinte.mean((0, 1)) * 0.45)
        s = np.where(q <= 0.0031308, q * 12.92, 1.055 * np.maximum(q, 1e-6) ** (1 / 2.4) - 0.055); A[y:y + h, x:x + l, :3] = np.clip(s * 255 + 0.5, 0, 255); A[y:y + h, x:x + l, 3] = np.clip(w[..., 0] * 255 + 0.5, 0, 255)
    return Image.fromarray(A, 'RGBA')


def textures():
    b = io.BytesIO(); planche().transpose(1).save(b, 'WEBP', quality=80, method=6, alpha_quality=70)      # 1 : retournée, le bas de la planche d'abord
    return [dict(nom='sainte-chapelle', l=L, h=H, c=0, data=b.getvalue(), rep=0, aniso=8, srgb=1, type='image/webp')]


if __name__ == '__main__':
    import sys
    im = planche(); f = Image.new('RGBA', im.size, (90, 130, 190, 255)); f.alpha_composite(im); f.convert('RGB').save(sys.argv[1]); print(len(textures()[0]['data']))
