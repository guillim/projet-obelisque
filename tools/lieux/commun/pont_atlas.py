"""T824, étape 3 : la sculpture du Pont Neuf en une planche de 1024 × 416 (rvb et découpe) : huit consoles à mascaron vues de face, deux profils découpés, les deux
bas-reliefs de bronze du socle d'Henri IV et deux mètres de sa grille. Tout est un champ de hauteur composé par le code (`zones_royale_sculpture.Champ`), éclairé par
`cathedrale_atlas.rendre` ; aucun pixel de photo. Têtes originales, dans l'esprit des divinités des bois et des champs qui portent la corniche : aucune n'en copie une."""
import functools
import io
import math

import numpy as np
from PIL import Image

import cathedrale_atlas as CA
from zones_outils import lin
from zones_royale_sculpture import Champ

L, H, SUR, TETES = 1024, 416, 3, 8
BRONZE, FER = (156, 158, 134), (30, 33, 31)
ZONES = {**{f'tete-{i}': (96 * i, 0, 96, 208) for i in range(TETES)}, 'profil-0': (768, 0, 112, 208), 'profil-1': (880, 0, 112, 208), 'relief-0': (0, 208, 384, 208), 'relief-1': (384, 208, 384, 208), 'grille': (768, 208, 256, 160)}
# part de la hauteur prise par la tête, sous la console
COUPE = 0.54


def uv(nom, a, b):
    x, y, l, h = ZONES[nom]; return (x + 0.75 + a * (l - 1.5)) / L, 1 - (y + h - 0.75 - b * (h - 1.5)) / H


class Cellule(Champ):
    """Un morceau, en pixels suréchantillonnés, y vers le haut ; mêmes outils que ceux de Notre-Dame."""
    trait, creuser, jonc = CA.Cellule.trait, CA.Cellule.creuser, CA.Cellule.jonc

    def __init__(self, nom, graine=1):
        _, _, l, h = ZONES[nom]; self.nom, self.l, self.h = nom, l * SUR, h * SUR; self.r = np.random.RandomState(graine); self.coupe = None; self.teinte = None
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l))


def console(c):
    """Console en S vue de face, sous la corniche : tailloir, deux listels, la feuille qui descend entre eux."""
    l, h = c.l, c.h; m = l / 2; y0 = h * COUPE
    c.bloc(0, h * 0.945, l, h, 40); c.bloc(l * 0.03, h * 0.90, l * 0.97, h * 0.945, 28); c.bloc(l * 0.10, y0 - 0.05 * h, l * 0.90, h * 0.90, 16)
    for g in (-1, 1): c.trait([(m + g * 0.36 * l, y0 - 0.03 * h), (m + g * 0.36 * l, h * 0.89)], 0.035 * l, 14); c.trait([(m + g * 0.05 * l, h * 0.86), (m + g * 0.19 * l, h * 0.76), (m + g * 0.15 * l, h * 0.62)], 0.06 * l, 12, 0.03 * l)
    c.trait([(m, h * 0.89), (m, h * 0.60)], 0.05 * l, 18, 0.03 * l)
    for y in (0.82, 0.74, 0.67): c.creuser(m, h * y, 0.30 * l, 0.012 * h, 9)


def tete(i):
    """Un mascaron de face. Chacun a sa coiffure (feuilles, cornes, bandeau, épis), son front, sa bouche et sa barbe."""
    c = Cellule(f'tete-{i}', 60 + i); l, h = c.l, c.h; console(c); m = l / 2; H_ = h * COUPE; r = c.r; k = H_ / 330.0; cy = H_ * 0.56
    large = [1.0, 0.92, 1.06, 0.95, 1.08, 0.9, 1.0, 1.04][i]; a, b = 84 * k * large, 112 * k
    feuilles, cornes, bandeau, epis = i in (1, 4, 6), i in (0, 5), i in (3, 7), i in (2, 6); ouverte, barbe = i in (0, 3, 4, 7), i != 3; jeune = i == 3
    # masse du crâne et chevelure en mèches rayonnantes
    c.boule(m, cy + 10 * k, a * 1.14, 0, b * 1.14)
    for j in range(17):
        t = math.pi * (-0.16 + 1.32 * j / 16); q = 1.0 + 0.10 * (j % 2); x, y = m + math.cos(t) * a * 1.04, cy + 18 * k + math.sin(t) * b * 0.92
        c.trait([(x, y), (m + math.cos(t) * a * 1.34 * q, cy + 14 * k + math.sin(t) * b * 1.17 * q), (m + math.cos(t - 0.14) * a * 1.48 * q, cy - 6 * k + math.sin(t) * b * 1.18 * q)], 15 * k, 34 * k, 7 * k)
    # visage
    z0 = 34 * k; c.boule(m, cy, a, z0, b); f = z0 + a * 0.90
    for g in (-1, 1):
        c.boule(m + g * 0.50 * a, cy - 0.16 * b, 0.36 * a, f - 0.28 * a); c.trait([(m + g * 0.13 * a, cy + 0.29 * b), (m + g * 0.48 * a, cy + (0.45 if i % 3 else 0.36) * b), (m + g * 0.86 * a, cy + 0.24 * b)], 0.115 * a, f - 0.03 * a, 0.07 * a)
        c.creuser(m + g * 0.40 * a, cy + 0.16 * b, 0.29 * a, 0.15 * b, 0.42 * a); c.boule(m + g * 0.40 * a, cy + 0.15 * b, 0.155 * a, f - 0.22 * a, 0.125 * a); c.creuser(m + g * 0.38 * a, cy + 0.145 * b, 0.05 * a, 0.05 * a, 0.12 * a)
        c.trait([(m + g * 0.16 * a, cy + 0.17 * b), (m + g * 0.40 * a, cy + 0.255 * b), (m + g * 0.66 * a, cy + 0.14 * b)], 0.05 * a, f - 0.08 * a, 0.03 * a)
        c.boule(m + g * 0.17 * a, cy - 0.20 * b, 0.125 * a, f + 0.06 * a); c.creuser(m + g * 0.16 * a, cy - 0.285 * b, 0.07 * a, 0.03 * b, 0.25 * a)
    c.boudin((m, cy + 0.26 * b), (m, cy - 0.17 * b), 0.10 * a, 0.19 * a, f + 0.02 * a)
    yb = cy - 0.50 * b
    if ouverte: c.boule(m, yb, 0.34 * a, f - 0.32 * a, 0.25 * a); c.creuser(m, yb, 0.27 * a, 0.17 * b, 0.95 * a)
    else: c.trait([(m - 0.34 * a, yb), (m, yb + 0.03 * b), (m + 0.34 * a, yb)], 0.075 * a, f - 0.10 * a); c.creuser(m, yb - 0.045 * b, 0.36 * a, 0.028 * b, 0.35 * a); c.trait([(m - 0.24 * a, yb - 0.11 * b), (m + 0.24 * a, yb - 0.11 * b)], 0.08 * a, f - 0.14 * a)
    if i == 7: c.boudin((m, yb - 0.02 * b), (m, yb - 0.34 * b), 0.17 * a, 0.15 * a, f - 0.10 * a)
    if barbe:
        for g in (-1, 1): c.trait([(m + g * 0.06 * a, cy - 0.33 * b), (m + g * 0.42 * a, cy - 0.40 * b), (m + g * 0.74 * a, cy - 0.62 * b)], 0.12 * a, f - 0.06 * a, 0.05 * a)
        n = 5 if i % 2 else 6
        for j in range(n):
            u = -1 + 2 * (j + 0.5) / n; x = m + u * 0.78 * a; y = cy - (0.50 + 0.26 * (1 - u * u)) * b; w = 9 * k * (1 if j % 2 else -1)
            c.trait([(x, y), (x * 0.92 + m * 0.08 + w, y - 0.28 * b), (x * 0.78 + m * 0.22 - w, y - (0.42 + 0.20 * (1 - u * u)) * b)], 0.185 * a, f - (0.36 + 0.25 * u * u) * a, 0.05 * a)
    else: c.boule(m, cy - 0.80 * b, 0.26 * a, f - 0.42 * a)
    if cornes:
        for g in (-1, 1): c.trait([(m + g * 0.34 * a, cy + 0.72 * b), (m + g * 0.78 * a, cy + 1.10 * b), (m + g * 1.20 * a, cy + 0.98 * b), (m + g * 1.30 * a, cy + 0.62 * b)], 0.20 * a, f - 0.25 * a, 0.06 * a)
    for g in (-1, 1) if i in (0, 2, 5) else (): c.trait([(m + g * 0.94 * a, cy + 0.10 * b), (m + g * 1.46 * a, cy + 0.26 * b)], 0.17 * a, z0 + 0.3 * a, 0.04 * a)
    if feuilles:
        for j in range(7): t = math.pi * (0.06 + 0.88 * j / 6); x, y = m + math.cos(t) * a * 0.82, cy + math.sin(t) * b * 0.80; e = (m + math.cos(t) * a * 1.38, cy + 10 * k + math.sin(t) * b * 1.24); c.boudin((x, y), e, 0.23 * a, 0.09 * a, f - 0.36 * a); c.trait([(x, y), e], 0.035 * a, f - 0.10 * a, 0.02 * a)
    if bandeau: c.trait([(m - 0.96 * a, cy + 0.40 * b), (m - 0.5 * a, cy + 0.66 * b), (m, cy + 0.73 * b), (m + 0.5 * a, cy + 0.66 * b), (m + 0.96 * a, cy + 0.40 * b)], 0.12 * a, f - 0.30 * a); [c.boule(m + g * 0.46 * a, cy + 0.68 * b, 0.10 * a, f - 0.12 * a) for g in (-1, 0, 1)]
    if epis:
        for g in (-1, 1): [c.boule(m + g * (1.02 - 0.07 * j) * a, cy + (0.05 - 0.17 * j) * b, 0.15 * a, z0 + 0.45 * a) for j in range(5)]
    c.z += 2.0 * np.sin(c.Y * 0.09 + c.X * 0.05) * (c.z > 40 * k)
    c.coupe = (c.z > 6) | (c.Y > H_); return c


def profil(i):
    """La même console vue de côté, découpée : volute en haut, tête au nez saillant en bas ; le mur est à gauche."""
    c = Cellule(f'profil-{i}', 90 + i); l, h = c.l, c.h; H_ = h * COUPE; k = H_ / 330.0; Y = c.Y / h
    bord = np.interp(Y, [0.44, 0.50, 0.58, 0.66, 0.74, 0.82, 0.90, 0.901, 1.0], [0.50, 0.52, 0.55, 0.62, 0.74, 0.87, 0.92, 1.0, 1.0]) * l; masse = (c.X < bord) & (Y > 0.44); c.z = np.where(masse, 24.0, 0.0)
    c.jonc(np.where(masse, bord - c.X - 10, 99), 9, 22)
    for (x, y, q) in ((0.62, 0.80, 0.17), (0.32, 0.565, 0.115)): d = np.hypot(c.X - x * l, c.Y - y * h); c.jonc(d - q * l, 9, 22); c.jonc(d - q * l * 0.5, 8, 22); c.boule(x * l, y * h, 12, 22)
    c.bloc(0, h * 0.90, l, h, 44)
    # tête : crâne, front, nez, lèvres, barbe ou menton, oreille, mèches vers l'arrière
    cy = H_ * 0.56; x0 = 0.30 * l; c.boule(x0, cy + 10 * k, 98 * k, 8, 122 * k); c.boule(0.42 * l, cy, 92 * k, 14, 104 * k)
    c.trait([(0.60 * l, cy + 40 * k), (0.685 * l, cy + 34 * k)], 17 * k, 60 * k); c.trait([(0.645 * l, cy + 20 * k), (0.765 * l, cy - 26 * k)], 14 * k, 60 * k, 18 * k)
    c.creuser(0.585 * l, cy + 14 * k, 20 * k, 13 * k, 46 * k); c.trait([(0.52 * l, cy + 18 * k), (0.60 * l, cy + 24 * k)], 6 * k, 66 * k)
    c.trait([(0.52 * l, cy - 46 * k), (0.70 * l, cy - 50 * k)], 14 * k, 58 * k); c.trait([(0.54 * l, cy - 74 * k), (0.68 * l, cy - 74 * k)], 11 * k, 56 * k); c.creuser(0.63 * l, cy - 62 * k, 34 * k, 6 * k, 40 * k)
    if i == 0:
        for j in range(5): c.trait([((0.30 + 0.075 * j) * l, cy - (52 + 8 * j) * k), ((0.36 + 0.075 * j) * l, cy - (112 + 4 * j) * k), ((0.34 + 0.055 * j) * l, cy - (166 - 5 * j) * k)], 21 * k, 44 * k, 6 * k)
        c.trait([(0.42 * l, cy + 88 * k), (0.62 * l, cy + 122 * k), (0.56 * l, cy + 66 * k)], 17 * k, 50 * k, 6 * k)
    else: c.boule(0.585 * l, cy - 96 * k, 24 * k, 50 * k); c.trait([(0.22 * l, cy + 98 * k), (0.44 * l, cy + 96 * k), (0.60 * l, cy + 62 * k)], 15 * k, 52 * k)
    c.trait([(0.31 * l, cy + 20 * k), (0.33 * l, cy - 6 * k), (0.30 * l, cy - 26 * k)], 13 * k, 62 * k, 7 * k)
    for j in range(6): t = 0.55 + 0.30 * j; c.trait([(x0 + math.cos(t) * 84 * k, cy + 14 * k + math.sin(t) * 100 * k), (x0 + math.cos(t + 0.35) * 66 * k, cy + 10 * k + math.sin(t + 0.35) * 88 * k), (0.06 * l, cy + (66 - 34 * j) * k)], 13 * k, 52 * k, 8 * k)
    c.coupe = c.z > 7; return c


def _cadre(c):
    l, h = c.l, c.h; q = 15
    for x0, y0, x1, y1 in ((0, 0, l, q), (0, h - q, l, h), (0, 0, q, h), (l - q, 0, l, h)): c.bloc(x0, y0, x1, y1, 34)
    for y in (q + 5, h - q - 5): c.trait([(q, y), (l - q, y)], 4, 14)
    c.teinte = np.ones((h, l, 1)) * np.array(lin(BRONZE)); return c


def _cheval(c, x, y, e, g):
    """Un cheval de profil au pas, tourné vers `g`, `e` : le quart de sa hauteur."""
    p = lambda u, v: (x + g * u * e, y + v * e)
    for (a, b), r0, r1, z in (((p(-1.2, 2.1), p(1.0, 2.2)), 0.62, 0.58, 10), ((p(1.0, 2.3), p(1.75, 3.5)), 0.46, 0.27, 12), ((p(1.7, 3.55), p(2.35, 2.85)), 0.27, 0.15, 14), ((p(-1.6, 2.4), p(-2.0, 0.9)), 0.2, 0.12, 8)): c.boudin(a, b, r0 * e, r1 * e, z)
    for q in ([(-1.4, 1.9), (-1.55, 1.0), (-1.4, 0)], [(-1.0, 1.9), (-0.8, 1.0), (-1.0, 0)], [(0.9, 1.9), (0.9, 1.0), (0.85, 0)], [(1.2, 1.9), (1.75, 1.45), (1.6, 0.7)]): c.trait([p(*v) for v in q], 0.24 * e, 9, 0.12 * e)


def relief(i):
    """0 : le pain porté aux Parisiens sous les murs ; 1 : l'entrée dans Paris, la paix devant une cathédrale. Foules composées, aucun portrait."""
    c = _cadre(Cellule(f'relief-{i}', 120 + i)); l, h = c.l, c.h; b = 0.08 * h
    if i == 0:
        c.bloc(l * 0.56, b, l * 0.975, h * 0.70, 8)
        for j in range(3): x = l * (0.60 + 0.155 * j); c.boudin((x, b), (x, h * 0.86), 0.042 * l, 0.042 * l, 4); c.creuser(x, h * 0.74, 7, 18, 18)
        for j in range(13): c.bloc(l * (0.565 + 0.032 * j), h * 0.70, l * (0.582 + 0.032 * j), h * 0.755, 12)
        for j in range(5): c.figure(l * (0.62 + 0.075 * j), h * 0.70, h * 0.17, -1, 'debout', 4)
        _cheval(c, l * 0.21, b, 0.135 * h, 1); c.figure(l * 0.205, h * 0.37, h * 0.50, 1, 'assise', 22)
        for j, (x, t, s, g) in enumerate(((0.045, 0.60, 1, 'debout'), (0.375, 0.56, 1, 'debout'), (0.45, 0.60, 1, 'debout'), (0.535, 0.40, -1, 'genoux'), (0.62, 0.56, -1, 'debout'), (0.70, 0.52, -1, 'debout'), (0.78, 0.36, -1, 'genoux'), (0.86, 0.57, -1, 'debout'), (0.94, 0.50, -1, 'debout'))): c.figure(l * x, b, h * t, s, g, 14 + 5 * (j % 2))
        for x in (0.41, 0.49, 0.575): [c.boule(l * x + 9 * q, h * 0.44 + 5 * (q % 2), 9, 40) for q in range(3)]
    else:
        for g, x in ((-1, 0.68), (1, 0.90)): c.bloc(l * (x - 0.06), b, l * (x + 0.06), h * 0.92, 8); c.creuser(l * x, h * 0.76, 12, 38, 14)
        c.bloc(l * 0.74, b, l * 0.84, h * 0.72, 8); d = np.hypot(c.X - l * 0.79, c.Y - h * 0.60); c.jonc(d - 26, 5, 8); c.jonc(d - 12, 4, 8)
        for x in (0.68, 0.79, 0.90): d = np.maximum(np.abs(c.X - l * x) / 26, 0) ** 2 + np.maximum((c.Y - h * 0.30) / (0.16 * h), 0) ** 2; c.jonc((d - 1) * 14, 5, 8)
        _cheval(c, l * 0.42, b, 0.140 * h, 1); c.figure(l * 0.415, h * 0.38, h * 0.52, 1, 'assise', 22)
        for j in range(7): x = l * (0.05 + 0.045 * j); c.trait([(x, b + 0.3 * h), (x + 14, h * (0.86 + 0.03 * (j % 2)))], 4, 8)
        for j, (x, t, s, g) in enumerate(((0.05, 0.58, 1, 'debout'), (0.125, 0.62, 1, 'debout'), (0.20, 0.57, 1, 'debout'), (0.275, 0.60, 1, 'debout'), (0.575, 0.40, -1, 'genoux'), (0.64, 0.58, -1, 'debout'), (0.72, 0.55, -1, 'debout'), (0.79, 0.60, -1, 'debout'), (0.865, 0.42, -1, 'genoux'), (0.94, 0.57, -1, 'debout'))): c.figure(l * x, b, h * t, s, g, 14 + 5 * (j % 2))
    return c


def grille():
    """Deux mètres de grille de fer : quatorze barreaux à pointe, deux lisses."""
    c = Cellule('grille', 5); l, h = c.l, c.h; p = l / 14; x = np.abs(c.X % p - p / 2); y = c.Y / h
    pointe = np.interp(y, [0.86, 0.90, 1.0], [0.22, 0.34, 0.0]) * p; c.z = np.where((x < 0.22 * p) & (y < 0.88) | (x < pointe) & (y >= 0.86), 9.0, 0.0)
    for a, b in ((0.05, 0.09), (0.76, 0.80)): c.z = np.where((y > a) & (y < b), 14.0, c.z)
    c.teinte = np.ones((h, l, 1)) * np.array(lin(FER)); c.coupe = c.z > 0; return c


@functools.lru_cache(None)
def morceau(nom): g, *k = nom.split('-'); return dict(tete=tete, profil=profil, relief=relief, grille=grille)[g](*map(int, k))


def planche():
    A = np.zeros((H, L, 4), np.uint8)
    for nom, (x, y, l, h) in ZONES.items():
        c = morceau(nom); rgb = CA.rendre(c, 0.42, 1.0 if c.teinte is None else 0.9); a = np.ones(c.z.shape) if c.coupe is None else c.coupe.astype(float)
        if nom == 'grille': a = np.where(c.coupe | (c.Y > c.h * 0.86), a, 0.12)      # de loin les barreaux se fondent : sans ce fond, la découpe effacerait la grille
        bloc = lambda v: v.reshape(h, SUR, l, SUR, -1).mean((1, 3)); w = bloc(a); m = bloc(rgb * a[..., None]) / np.maximum(w, 1e-3); q = np.where(w > 0.02, m, np.array(lin(FER if nom == 'grille' else CA.PIERRE)) * 0.6)
        s = np.where(q <= 0.0031308, q * 12.92, 1.055 * np.maximum(q, 1e-6) ** (1 / 2.4) - 0.055); A[y:y + h, x:x + l, :3] = np.clip(s * 255 + 0.5, 0, 255); A[y:y + h, x:x + l, 3] = np.clip(w[..., 0] * 255 + 0.5, 0, 255)
    return Image.fromarray(A, 'RGBA')


def textures():
    b = io.BytesIO(); planche().transpose(1).save(b, 'WEBP', quality=80, method=6, alpha_quality=70)      # 1 : retournée, le bas de la planche d'abord
    return [dict(nom='sculpture-pn', l=L, h=H, c=0, data=b.getvalue(), rep=0, aniso=8, srgb=1, type='image/webp')]


if __name__ == '__main__':
    import sys
    planche().save(sys.argv[1])
