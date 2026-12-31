"""Silhouettes des vitrines de magasin (T530) : « théâtre de papier ». Chaque pièce est peinte par le code sur un fond vide, puis découpée en
polygone (contour suivi, simplifié) : elle se pose en opaque, sans transparence ni programme de plus. Sujets inventés ; ni marque, ni personnage connu."""
import functools
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SUR, PX, PX_FOND = 3, 67, 50                                                     # suréchantillonnage ; texels par mètre d'une silhouette, d'un fond
OR, ENCRE, IVOIRE = (236, 194, 98), (44, 42, 56), (252, 244, 228)
ROUGE, SARCELLE, ORANGE, ROSE, MAUVE, VERT = (206, 58, 60), (46, 122, 128), (232, 148, 82), (240, 176, 164), (186, 166, 212), (92, 146, 100)
L_FOND, H_FOND = 3.5, 2.3


class Toile:
    """Un calque en mètres, x vers la droite, z vers le haut."""
    def __init__(self, l, h, px=PX): self.l, self.h, self.px, self.k = l, h, px, px * SUR; self.im = Image.new('RGBA', (round(l * self.k), round(h * self.k)), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)
    def p(self, x, z): return x * self.k, (self.h - z) * self.k
    def poly(self, Q, c): self.d.polygon([self.p(*q) for q in Q], fill=c)
    def ell(self, x, z, rx, rz, c): self.d.ellipse([*self.p(x - rx, z + rz), *self.p(x + rx, z - rz)], fill=c)
    def rect(self, x0, z0, x1, z1, c, r=0.0): self.d.rounded_rectangle([*self.p(x0, z1), *self.p(x1, z0)], r * self.k, fill=c)
    def ligne(self, Q, c, e): self.d.line([self.p(*q) for q in Q], fill=c, width=max(1, int(e * self.k)), joint='curve'); [self.ell(*q, e / 2, e / 2, c) for q in Q]
    def trait(self, Q, c, e): self.ligne(courbe(Q), c, e)

    def modele(self, f=0.28):
        """Modelé doux, lumière en haut à gauche, tiré de l'épaisseur de la silhouette ; puis à la taille de l'atlas."""
        a = np.asarray(self.im).astype(float); b = np.asarray(Image.fromarray(np.asarray(self.im)[..., 3]).filter(ImageFilter.GaussianBlur(self.k * 0.05))).astype(float) / 255
        g = np.roll(np.roll(b, int(0.03 * self.k), 1), int(0.03 * self.k), 0) - b; a[..., :3] = np.clip(a[..., :3] * (1 + f * 2.2 * np.clip(-g, -0.5, 0.5))[..., None], 0, 255); return self.reduire(Image.fromarray(a.astype(np.uint8)))

    def reduire(self, im=None): return (im or self.im).resize((round(self.l * self.px), round(self.h * self.px)), Image.LANCZOS)


def courbe(Q, n=24):
    """Courbe de Bézier de points de contrôle Q."""
    r = []
    for i in range(n + 1):
        t, R = i / n, list(Q)
        while len(R) > 1: R = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(R, R[1:])]
        r.append(R[0])
    return r


def teinte(c, k): return tuple(int(max(0, min(255, v * k))) for v in c)


# ------------------------------------------------------------------ manège
def cheval(robe, crin, selle):
    t = Toile(1.3, 1.25); f = teinte(robe, 0.8)
    for q in ([(0.42, 0.5), (0.2, 0.42), (0.1, 0.18), (0.22, 0.1)], [(0.86, 0.5), (1.08, 0.42), (1.12, 0.2), (0.98, 0.12)]): t.trait(q, f, 0.075)
    t.trait([(0.28, 0.72), (0.05, 0.82), (0.02, 0.5), (0.1, 0.36)], crin, 0.1)
    for x, z, a, b in ((0.62, 0.62, 0.37, 0.19), (0.36, 0.64, 0.18, 0.2), (0.86, 0.66, 0.17, 0.19)): t.ell(x, z, a, b, robe)
    t.poly([(0.78, 0.78), (0.98, 0.56), (1.1, 0.98), (1.02, 1.1), (0.92, 1.06)], robe); t.poly([(0.95, 1.1), (1.08, 1.08), (1.27, 0.9), (1.24, 0.82), (1.16, 0.82), (1.0, 0.92)], robe); t.poly([(0.97, 1.06), (1.0, 1.2), (1.05, 1.07)], robe)
    t.trait([(0.98, 1.12), (0.84, 1.05), (0.84, 0.85), (0.76, 0.74)], crin, 0.085)
    for q in ([(0.32, 0.55), (0.38, 0.3), (0.2, 0.3), (0.24, 0.12)], [(0.9, 0.54), (1.0, 0.36), (0.84, 0.3), (0.9, 0.14)]): t.trait(q, robe, 0.085); t.ell(*q[-1], 0.05, 0.04, OR)
    t.poly([(0.42, 0.82), (0.78, 0.8), (0.8, 0.58), (0.44, 0.56)], selle); t.ligne([(0.44, 0.57), (0.8, 0.59)], OR, 0.03); t.ell(0.61, 0.84, 0.19, 0.07, OR); t.ell(0.61, 0.7, 0.05, 0.05, OR)
    t.ligne([(0.98, 0.92), (1.14, 1.02)], OR, 0.025); t.ligne([(0.98, 0.92), (0.62, 0.86)], OR, 0.018); t.ell(1.09, 0.99, 0.018, 0.018, (40, 30, 30)); return t


# ------------------------------------------------------------------ ours en voyage
def ours(poil, habit, chapeau):
    t = Toile(0.9, 1.45); c2 = teinte(poil, 1.13)
    for g in (-1, 1): t.ell(0.45 + g * 0.16, 0.1, 0.14, 0.1, poil); t.ell(0.45 + g * 0.2, 1.17, 0.09, 0.09, poil); t.ell(0.45 + g * 0.2, 1.17, 0.05, 0.05, (236, 170, 150))
    t.ell(0.45, 0.45, 0.29, 0.4, habit); t.trait([(0.22, 0.66), (0.06, 0.6), (0.1, 0.36)], habit, 0.15); t.ell(0.1, 0.34, 0.085, 0.085, poil); t.trait([(0.68, 0.66), (0.86, 0.76), (0.8, 0.98)], habit, 0.15); t.ell(0.8, 1.0, 0.085, 0.085, poil)
    t.ell(0.45, 0.99, 0.27, 0.235, poil); t.ell(0.45, 0.91, 0.12, 0.095, c2); t.ell(0.45, 0.95, 0.045, 0.032, (50, 36, 34)); t.trait([(0.38, 0.89), (0.45, 0.84), (0.52, 0.89)], (50, 36, 34), 0.016)
    for g in (-1, 1): t.ell(0.45 + g * 0.1, 1.04, 0.026, 0.032, (40, 28, 28)); t.ell(0.458 + g * 0.1, 1.052, 0.009, 0.01, (255, 255, 255)); t.ell(0.45 + g * 0.18, 0.93, 0.045, 0.03, (240, 160, 140))
    for z in (0.3, 0.46, 0.6): t.ell(0.45, z, 0.025, 0.025, (246, 214, 120))
    for x in (0.3, 0.6): t.poly([(x, 0.77), (0.45, 0.72), (x, 0.66)], chapeau)
    t.rect(0.27, 1.17, 0.63, 1.215, chapeau, 0.02); t.rect(0.33, 1.2, 0.57, 1.42, chapeau, 0.02); t.rect(0.33, 1.21, 0.57, 1.26, (250, 236, 200)); return t


def ballon(A, B):
    t = Toile(1.3, 1.9); n = 9; x = lambda k: 0.65 - 0.6 * math.cos(math.pi * k / n)
    for i in range(n):
        c = A if i % 2 == 0 else B; t.poly([(0.65 + (x(j) - 0.65) * math.cos(a), 1.27 + 0.58 * math.sin(a)) for j, P in ((i, np.linspace(-0.9, 1.57, 14)), (i + 1, np.linspace(1.57, -0.9, 14))) for a in P], c)
        t.poly([(0.65 + (x(i) - 0.65) * 0.62, 0.82), (0.65 + (x(i + 1) - 0.65) * 0.62, 0.82), (0.65 + (x(i + 1) - 0.65) * 0.24, 0.55), (0.65 + (x(i) - 0.65) * 0.24, 0.55)], c)
    t.trait([(0.1, 1.2), (0.65, 1.02), (1.2, 1.2)], (246, 214, 130), 0.035)
    t.poly([(0.51, 0.56), (0.79, 0.56), (0.78, 0.3), (0.52, 0.3)], (96, 66, 46)); t.poly([(0.54, 0.54), (0.76, 0.54), (0.75, 0.32), (0.55, 0.32)], (250, 206, 170)); t.rect(0.49, 0.06, 0.81, 0.32, (188, 130, 72), 0.04); t.rect(0.47, 0.28, 0.83, 0.34, (226, 176, 104), 0.02); return t


def loco():
    t = Toile(1.7, 1.15); r, n = (188, 46, 50), ENCRE
    t.rect(0.1, 0.3, 1.5, 0.42, n); t.rect(0.12, 0.4, 0.62, 0.98, (46, 110, 116), 0.02); t.rect(0.2, 0.62, 0.52, 0.88, (255, 232, 170), 0.03); t.rect(0.04, 0.96, 0.7, 1.04, r, 0.03); t.rect(0.6, 0.42, 1.42, 0.78, r, 0.1); t.ell(1.42, 0.6, 0.1, 0.18, (150, 34, 40))
    for x in (0.78, 1.0, 1.22): t.rect(x, 0.42, x + 0.03, 0.78, OR)
    t.poly([(1.2, 0.76), (1.32, 0.76), (1.36, 1.06), (1.16, 1.06)], n); t.rect(1.12, 1.04, 1.4, 1.1, OR, 0.02); t.ell(0.94, 0.82, 0.09, 0.09, OR)
    for x, q in ((0.28, 0.2), (0.66, 0.2), (1.02, 0.17), (1.34, 0.17)):
        t.ell(x, q, q, q, n); t.ell(x, q, q * 0.78, q * 0.78, OR); t.ell(x, q, q * 0.6, q * 0.6, r); [t.ligne([(x, q), (x + q * 0.7 * math.cos(a * 1.047), q + q * 0.7 * math.sin(a * 1.047))], OR, 0.018) for a in range(6)]; t.ell(x, q, q * 0.2, q * 0.2, n)
    t.poly([(1.45, 0.3), (1.68, 0.08), (1.45, 0.08)], OR); return t


def wagon(c):
    t = Toile(1.1, 0.62); t.poly([(0.06, 0.6), (1.04, 0.6), (0.96, 0.24), (0.14, 0.24)], c); t.rect(0.02, 0.54, 1.08, 0.61, OR, 0.02); t.ligne([(0.0, 0.26), (1.1, 0.26)], ENCRE, 0.05); [t.ell(0.2 + k * 0.175, 0.42, 0.05, 0.05, (250, 240, 214)) for k in range(5)]
    for x in (0.28, 0.82): [t.ell(x, 0.15, q, q, v) for q, v in ((0.15, ENCRE), (0.115, OR), (0.07, c))]
    return t


# ------------------------------------------------------------------ mode : fleurs de papier, robes
def fleur(c, n=6, cour=(246, 206, 110)):
    t = Toile(1.3, 1.3); f = teinte(c, 0.86)
    for tour, (col, r, e) in enumerate(((f, 0.36, 0.27), (c, 0.27, 0.22))):
        for i in range(n):
            a = 2 * math.pi * (i + tour * 0.5) / n; x, z = 0.65 + r * math.cos(a), 0.65 + r * math.sin(a)
            t.poly([(x + e * math.cos(a) * math.cos(b) - e * 0.78 * math.sin(a) * math.sin(b), z + e * math.sin(a) * math.cos(b) + e * 0.78 * math.cos(a) * math.sin(b)) for b in np.linspace(0, 6.283, 26)], col)
            t.ligne([(0.65 + 0.12 * math.cos(a), 0.65 + 0.12 * math.sin(a)), (x + e * 0.6 * math.cos(a), z + e * 0.6 * math.sin(a))], teinte(c, 0.78), 0.012)
    t.ell(0.65, 0.65, 0.13, 0.13, cour); [t.ell(0.65 + 0.09 * math.cos(i * 0.5236), 0.65 + 0.09 * math.sin(i * 0.5236), 0.018, 0.018, (210, 150, 70)) for i in range(12)]; return t


def tige():
    """Tige et feuilles des fleurs géantes accrochées à la façade."""
    t = Toile(0.8, 1.7); t.trait([(0.42, 0.0), (0.3, 0.6), (0.5, 1.1), (0.4, 1.7)], (70, 122, 74), 0.075)
    for x, z, g, e in ((0.36, 0.35, 1, 0.42), (0.38, 0.72, -1, 0.36), (0.43, 1.1, 1, 0.34)):
        Q = [(x, z), (x + g * e * 0.5, z + 0.05), (x + g * e, z + 0.34)]; R = [(x, z), (x + g * e * 0.2, z + 0.34), (x + g * e, z + 0.34)]; t.poly(courbe(Q) + courbe(R)[::-1], (112, 166, 98)); t.ligne([(x, z), (x + g * e * 0.8, z + 0.27)], (70, 122, 74), 0.016)
    return t


def robe(c, d, longue):
    """Mannequin d'atelier sans visage, en robe : corsage, ceinture, jupe à godets, chapeau ou chignon."""
    t = Toile(1.0, 1.95); peau, o = (238, 214, 190), teinte(c, 0.78); z0, j = (0.16, 0.42) if longue else (0.62, 0.36); t.ell(0.5, 0.05, 0.22, 0.05, (120, 92, 66)); t.rect(0.485, 0.05, 0.515, z0 + 0.2, (150, 118, 84))
    t.poly(courbe([(0.4, 1.18), (0.36, 0.9), (0.5 - j * 1.1, z0 + 0.2), (0.5 - j, z0)]) + [(0.5 - j * 0.5, z0 - 0.03), (0.5, z0), (0.5 + j * 0.5, z0 - 0.03)] + courbe([(0.5 + j, z0), (0.5 + j * 1.1, z0 + 0.2), (0.64, 0.9), (0.6, 1.18)]), c)
    for k in range(-2, 3): t.ligne([(0.5 + k * 0.035, 1.12), (0.5 + k * j * 0.4, z0 + 0.03)], o if k % 2 else teinte(c, 1.14), 0.03)
    t.poly(courbe([(0.4, 1.16), (0.36, 1.32), (0.32, 1.45), (0.36, 1.5)]) + [(0.44, 1.48), (0.5, 1.42), (0.56, 1.48)] + courbe([(0.64, 1.5), (0.68, 1.45), (0.64, 1.32), (0.6, 1.16)]), c); t.rect(0.39, 1.14, 0.61, 1.19, d, 0.01)
    t.trait([(0.34, 1.45), (0.2, 1.25), (0.3, 1.0), (0.38, 1.14)], peau, 0.055); t.trait([(0.66, 1.45), (0.82, 1.3), (0.8, 1.1), (0.76, 0.96)], peau, 0.055); t.rect(0.47, 1.45, 0.53, 1.62, peau, 0.02); t.ell(0.5, 1.69, 0.078, 0.105, peau)
    if longue: t.ell(0.5, 1.8, 0.26, 0.045, d); t.ell(0.5, 1.84, 0.12, 0.075, d); t.rect(0.39, 1.8, 0.61, 1.825, IVOIRE)
    else: t.ell(0.5, 1.76, 0.085, 0.06, (96, 62, 48)); t.ell(0.53, 1.85, 0.055, 0.05, (96, 62, 48)); t.rect(0.72, 0.72, 0.94, 0.94, d, 0.03); t.trait([(0.76, 0.93), (0.8, 1.05), (0.87, 1.05), (0.9, 0.93)], d, 0.018)
    return t


def flacons():
    """Présentoir à trois marches : flacons, chapeau, sac."""
    t = Toile(1.2, 1.25); [t.rect(x0, 0.0, x1, h, c, 0.01) for x0, x1, h, c in ((0.02, 0.44, 0.34, IVOIRE), (0.4, 0.82, 0.56, (246, 226, 200)), (0.78, 1.18, 0.24, IVOIRE))]
    t.rect(0.12, 0.34, 0.34, 0.62, (240, 176, 120), 0.04); t.rect(0.18, 0.62, 0.28, 0.72, OR, 0.01); t.ell(0.61, 0.62, 0.21, 0.035, SARCELLE); t.poly(courbe([(0.47, 0.62), (0.46, 0.92), (0.76, 0.92), (0.75, 0.62)]), SARCELLE); t.rect(0.475, 0.64, 0.745, 0.7, ROUGE); t.trait([(0.7, 0.68), (0.9, 0.84), (0.8, 1.1), (0.98, 1.2)], IVOIRE, 0.05)
    t.rect(0.82, 0.24, 1.14, 0.48, ROUGE, 0.04); t.trait([(0.88, 0.47), (0.92, 0.68), (1.04, 0.68), (1.08, 0.47)], teinte(ROUGE, 0.7), 0.025); t.rect(0.95, 0.4, 1.01, 0.46, OR); return t


def sacs():
    """T551 : deux sacs à main et une boîte ronde, sur un socle bas (une bande libre de la feuille ne laisse que 75 cm de haut)."""
    t = Toile(1.5, 0.74); t.rect(0.0, 0.0, 1.5, 0.1, IVOIRE, 0.01)
    for x, l, h, c in ((0.06, 0.52, 0.34, (58, 96, 150)), (0.94, 0.48, 0.3, (222, 160, 60))):
        t.trait([(x + l * 0.24, 0.1 + h * 0.9), (x + l * 0.3, 0.2 + h * 1.35), (x + l * 0.7, 0.2 + h * 1.35), (x + l * 0.76, 0.1 + h * 0.9)], teinte(c, 0.7), 0.035)
        t.rect(x, 0.1, x + l, 0.1 + h, c, 0.05); t.rect(x, 0.06 + h * 0.62, x + l, 0.1 + h * 0.66, teinte(c, 0.74)); t.rect(x + l * 0.42, 0.06 + h * 0.5, x + l * 0.58, 0.1 + h * 0.74, OR, 0.01)
    t.rect(0.62, 0.1, 0.9, 0.36, ROSE, 0.01); t.rect(0.6, 0.34, 0.92, 0.43, teinte(ROSE, 0.84), 0.01); t.rect(0.73, 0.1, 0.79, 0.43, IVOIRE); return t


def chapeaux():
    """T551 : trois chapeaux de couleur sur leurs pieds de bois."""
    t = Toile(1.5, 0.74); t.rect(0.0, 0.0, 1.5, 0.08, (150, 118, 84), 0.01)
    for x, z, c, d in ((0.27, 0.34, (120, 92, 164), IVOIRE), (0.76, 0.46, (236, 196, 96), (176, 60, 74)), (1.24, 0.3, (72, 142, 118), OR)):
        t.rect(x - 0.05, 0.06, x + 0.05, z, (238, 214, 190), 0.02); t.rect(x - 0.12, z, x + 0.12, z + 0.2, teinte(c, 1.08), 0.02); t.rect(x - 0.12, z + 0.01, x + 0.12, z + 0.075, d); t.ell(x, z, 0.24, 0.032, c)
    return t


# ------------------------------------------------------------------ bord de mer
def cabine(c):
    t = Toile(0.95, 1.7); t.rect(0.1, 0.0, 0.85, 1.22, IVOIRE)
    for k in range(4): x = 0.1 + k * 0.1875; t.rect(x, 0.0, x + 0.095, 1.22, c)
    t.rect(0.3, 0.0, 0.65, 0.95, IVOIRE, 0.02); t.rect(0.33, 0.02, 0.62, 0.92, teinte(c, 0.72), 0.02); t.ell(0.475, 0.74, 0.07, 0.07, (255, 236, 180)); t.ell(0.58, 0.45, 0.02, 0.02, OR)
    t.poly([(0.0, 1.18), (0.475, 1.6), (0.95, 1.18)], teinte(c, 0.8)); t.poly([(0.14, 1.22), (0.475, 1.5), (0.81, 1.22)], IVOIRE); t.ell(0.475, 1.32, 0.06, 0.06, c); t.rect(0.46, 1.55, 0.49, 1.7, (150, 118, 84)); return t


def poisson(c, d):
    """Poisson volant à ailes de papier."""
    t = Toile(1.3, 0.95); t.poly(courbe([(0.55, 0.5), (0.4, 0.9), (0.62, 0.96), (0.86, 0.9)]) + [(0.78, 0.52)], teinte(d, 0.85)); t.poly([(0.2, 0.42), (0.0, 0.66), (0.06, 0.42), (0.0, 0.2)], d)
    t.poly(courbe([(0.16, 0.42), (0.4, 0.68), (0.95, 0.72), (1.24, 0.44)]) + courbe([(1.24, 0.44), (0.95, 0.12), (0.4, 0.18), (0.16, 0.42)]), c); [t.d.arc([*t.p(x - 0.08, 0.56), *t.p(x + 0.08, 0.3)], 90, 270, fill=teinte(c, 0.78), width=int(0.018 * t.k)) for x in (0.42, 0.56, 0.7, 0.84)]
    t.poly(courbe([(0.66, 0.4), (0.4, 0.2), (0.34, 0.02), (0.6, 0.0)]) + [(0.82, 0.36)], d); [t.ligne([(0.7, 0.36), (x, 0.06)], teinte(d, 0.8), 0.014) for x in (0.45, 0.55, 0.64)]; t.ell(1.05, 0.48, 0.05, 0.05, IVOIRE); t.ell(1.06, 0.48, 0.026, 0.026, (40, 34, 40)); return t


def voilier():
    t = Toile(1.2, 1.35); t.poly([(0.05, 0.3), (1.15, 0.3), (0.95, 0.04), (0.25, 0.04)], ROUGE); t.rect(0.05, 0.27, 1.15, 0.33, IVOIRE, 0.01); t.rect(0.56, 0.3, 0.6, 1.34, (150, 118, 84)); t.poly([(0.53, 0.4), (0.53, 1.28), (0.12, 0.4)], IVOIRE); t.poly([(0.63, 0.4), (0.63, 1.2), (1.08, 0.4)], (248, 208, 120))
    for z in (0.56, 0.78): t.ligne([(0.53 - (1.28 - z) * 0.45, z), (0.53, z)], SARCELLE, 0.03)
    return t


def vagues():
    t = Toile(3.5, 0.6); x = np.linspace(0, 3.5, 106)
    for z0, a, c, p in ((0.4, 0.1, (92, 168, 184), 0.0), (0.2, 0.1, SARCELLE, 1.4)): y = z0 + a * np.abs(np.sin(x * 2.7 + p)) ** 0.8; t.poly([(0, 0), *zip(x, y), (3.5, 0)], c); t.ligne(list(zip(x, y - 0.02)), IVOIRE, 0.028)
    return t


# ------------------------------------------------------------------ orchestre de chats
def chat(poil, habit, instrument):
    t = Toile(1.05, 1.5); o, c2 = teinte(poil, 0.74), teinte(poil, 1.2)
    t.trait([(0.68, 0.16), (1.0, 0.1), (1.02, 0.5), (0.9, 0.62)], poil, 0.075); t.poly(courbe([(0.18, 0.02), (0.14, 0.5), (0.3, 0.8), (0.47, 0.84)]) + courbe([(0.47, 0.84), (0.66, 0.8), (0.82, 0.5), (0.76, 0.02)]), habit); t.poly([(0.38, 0.82), (0.47, 0.42), (0.57, 0.82)], IVOIRE); [t.ell(0.47, z, 0.018, 0.018, ENCRE) for z in (0.5, 0.6)]
    for g in (-1, 1): t.ell(0.47 + g * 0.17, 0.06, 0.13, 0.065, poil); t.poly([(0.47 + g * 0.25, 1.1), (0.47 + g * 0.24, 1.44), (0.47 + g * 0.05, 1.28)], poil); t.poly([(0.47 + g * 0.21, 1.18), (0.47 + g * 0.21, 1.36), (0.47 + g * 0.1, 1.27)], (238, 170, 156))
    t.ell(0.47, 1.06, 0.27, 0.235, poil); t.ell(0.47, 0.97, 0.13, 0.09, c2); [t.ligne([(0.47 + x, 1.27), (0.47 + x * 0.7, 1.17)], o, 0.028) for x in (-0.08, 0.0, 0.08)]
    for g in (-1, 1): t.ell(0.47 + g * 0.11, 1.09, 0.045, 0.052, (246, 226, 130)); t.ell(0.47 + g * 0.11, 1.09, 0.018, 0.045, (34, 30, 36)); t.trait([(0.47, 0.965), (0.47 + g * 0.03, 0.92), (0.47 + g * 0.08, 0.93)], (60, 42, 44), 0.013); [t.ligne([(0.47 + g * 0.1, 0.97 + k * 0.02), (0.47 + g * 0.33, 0.98 + k * 0.05)], IVOIRE, 0.008) for k in (-1, 0, 1)]
    t.poly([(0.44, 1.0), (0.5, 1.0), (0.47, 0.965)], (226, 120, 120)); [t.poly([(0.47, 0.79), (0.47 + g * 0.13, 0.85), (0.47 + g * 0.13, 0.72)], ROUGE) for g in (-1, 1)]
    bois = (178, 98, 48)
    if instrument == 'violon':
        t.ell(0.3, 0.6, 0.15, 0.12, bois); t.ell(0.47, 0.67, 0.12, 0.1, bois); t.ligne([(0.5, 0.68), (0.86, 0.85)], (70, 44, 34), 0.04); t.ligne([(0.22, 0.57), (0.84, 0.84)], IVOIRE, 0.01); t.ligne([(0.16, 0.86), (0.62, 0.44)], (236, 214, 170), 0.022); t.trait([(0.22, 0.6), (0.06, 0.6), (0.2, 0.82)], habit, 0.1); t.ell(0.2, 0.83, 0.06, 0.055, poil); t.ell(0.8, 0.8, 0.06, 0.055, poil)
    elif instrument == 'trompette':
        t.ligne([(0.5, 0.94), (0.86, 0.84)], OR, 0.05); t.poly([(0.8, 0.92), (0.8, 0.8), (1.04, 0.66), (1.04, 0.94)], OR); t.ell(1.02, 0.8, 0.03, 0.14, teinte(OR, 0.7)); t.trait([(0.24, 0.66), (0.4, 0.5), (0.62, 0.84)], habit, 0.1); [t.ell(x, 0.86, 0.055, 0.055, poil) for x in (0.6, 0.72)]
    else:
        t.ell(0.34, 0.26, 0.25, 0.23, bois); t.ell(0.36, 0.55, 0.19, 0.17, bois); t.ell(0.14, 0.42, 0.05, 0.06, habit); t.ell(0.56, 0.42, 0.05, 0.06, habit); t.ligne([(0.36, 0.5), (0.4, 0.98)], (70, 44, 34), 0.05); t.ligne([(0.34, 0.2), (0.4, 0.96)], IVOIRE, 0.012); t.ligne([(0.02, 0.5), (0.74, 0.34)], (236, 214, 170), 0.022); t.ell(0.73, 0.34, 0.06, 0.055, poil); t.ell(0.41, 0.86, 0.06, 0.055, poil)
    return t


# ------------------------------------------------------------------ atelier de jouets
def robot():
    t = Toile(0.95, 1.4); b, g = (96, 156, 172), (214, 214, 206); [t.rect(x, 0.0, x + 0.24, 0.12, ENCRE, 0.03) for x in (0.2, 0.52)]; [t.rect(x, 0.1, x + 0.14, 0.42, g, 0.02) for x in (0.26, 0.56)]
    t.rect(0.18, 0.38, 0.78, 0.92, b, 0.05); t.rect(0.28, 0.5, 0.68, 0.8, IVOIRE, 0.03); [t.ell(0.36 + k * 0.12, 0.72, 0.04, 0.04, (ROUGE, OR, VERT)[k]) for k in range(3)]; t.trait([(0.34, 0.62), (0.48, 0.52), (0.62, 0.62)], ENCRE, 0.02); t.trait([(0.18, 0.84), (0.0, 0.76), (0.06, 0.5)], g, 0.08); t.trait([(0.78, 0.84), (0.96, 0.92), (0.88, 1.14)], g, 0.08); t.ell(0.07, 0.5, 0.06, 0.06, ROUGE); t.ell(0.88, 1.14, 0.06, 0.06, ROUGE)
    t.rect(0.42, 0.9, 0.54, 0.98, g); t.rect(0.25, 0.95, 0.71, 1.27, b, 0.06); [t.ell(x, 1.13, 0.07, 0.07, IVOIRE) for x in (0.38, 0.58)]; [t.ell(x, 1.13, 0.03, 0.03, ENCRE) for x in (0.39, 0.59)]; t.rect(0.38, 1.0, 0.58, 1.04, ENCRE); t.ligne([(0.48, 1.26), (0.48, 1.34)], g, 0.03); t.ell(0.48, 1.35, 0.045, 0.045, ROUGE); return t


def cubes():
    """Tour de cubes de bois, toupie au sommet."""
    t = Toile(1.0, 1.4)
    for x, z, c in ((0.04, 0.0, ROUGE), (0.36, 0.0, (246, 206, 110)), (0.68, 0.0, SARCELLE), (0.2, 0.31, VERT), (0.52, 0.31, ORANGE), (0.36, 0.62, MAUVE)): t.rect(x, z, x + 0.3, z + 0.3, c, 0.02); t.rect(x + 0.04, z + 0.04, x + 0.26, z + 0.26, teinte(c, 1.2), 0.02); t.ell(x + 0.15, z + 0.15, 0.06, 0.06, c)
    t.poly([(0.51, 0.92), (0.33, 1.1), (0.69, 1.1)], ROUGE); t.ell(0.51, 1.11, 0.19, 0.055, OR); t.rect(0.49, 1.12, 0.53, 1.3, IVOIRE, 0.01); t.ell(0.51, 1.31, 0.035, 0.035, ROUGE); return t


def diable():
    """Boîte à ressort : un clown sans modèle en jaillit."""
    t = Toile(0.85, 1.5); t.rect(0.14, 0.0, 0.7, 0.46, SARCELLE, 0.02); t.rect(0.2, 0.06, 0.64, 0.4, (250, 222, 140), 0.02); t.poly([(0.42, 0.36), (0.47, 0.26), (0.58, 0.25), (0.5, 0.18), (0.53, 0.08), (0.42, 0.14), (0.31, 0.08), (0.34, 0.18), (0.26, 0.25), (0.37, 0.26)], ROUGE); t.poly([(0.7, 0.46), (0.84, 0.72), (0.8, 0.74), (0.62, 0.48)], teinte(SARCELLE, 0.8))
    t.rect(0.33, 0.44, 0.51, 0.86, (110, 114, 126)); [t.ligne([(0.31, 0.48 + k * 0.08), (0.53, 0.52 + k * 0.08)], (214, 214, 206), 0.035) for k in range(5)]; t.poly([(0.2, 0.86), (0.64, 0.86), (0.54, 1.0), (0.3, 1.0)], ORANGE); [t.ell(0.24 + k * 0.09, 0.86, 0.05, 0.045, IVOIRE) for k in range(5)]
    t.ell(0.42, 1.12, 0.17, 0.17, (250, 224, 204)); [t.ell(0.42 + g * 0.17, 1.15, 0.075, 0.075, ORANGE) for g in (-1, 1)]; [t.ell(0.42 + g * 0.065, 1.16, 0.022, 0.03, ENCRE) for g in (-1, 1)]; t.ell(0.42, 1.09, 0.035, 0.035, ROUGE); t.trait([(0.34, 1.05), (0.42, 0.97), (0.5, 1.05)], ROUGE, 0.022); t.poly([(0.28, 1.24), (0.56, 1.24), (0.46, 1.48)], ROUGE); t.ell(0.46, 1.46, 0.035, 0.035, IVOIRE); return t


# ------------------------------------------------------------------ paysages et fonds
def colline():
    t = Toile(3.5, 1.1); r = random.Random(2); c = (96, 150, 104); z = lambda x: 0.46 + 0.22 * math.sin(x * 1.7 + 2) + 0.09 * math.sin(x * 4.1); X = np.linspace(0, 3.5, 60)
    for i in range(7): x = 0.15 + 3.2 * (i + r.random() * 0.7) / 7; b = z(x) - 0.05; g = 0.16 + r.random() * 0.12; t.rect(x - 0.02, b, x + 0.02, b + 0.25, (120, 84, 60)); t.ell(x, b + 0.25 + g, g, g * 1.25, teinte(c, 0.8 + 0.4 * r.random())); t.ell(x - g * 0.3, b + 0.3 + g, g * 0.5, g * 0.6, teinte(c, 1.25))
    t.poly([(0, 0), *((x, z(x)) for x in X), (3.5, 0)], c); t.ligne([(x, z(x) - 0.02) for x in X], teinte(c, 1.2), 0.03); return t


def fond(haut, bas, motif, px=PX_FOND):
    t = Toile(L_FOND, H_FOND, px); W, H = t.im.size
    for j in range(H): k = (j / H) ** 0.9; t.d.line([(0, j), (W, j)], fill=(*[int(a + (b - a) * k) for a, b in zip(haut, bas)], 255))
    motif(t); return t


def rayons(t, cx, cz, c, n=18):
    for k in range(n): a = math.pi * k / n; t.poly([(cx, cz)] + [(cx + 4 * math.cos(b), cz + 4 * math.sin(b)) for b in (a, a + math.pi / n / 2)], c)


def nuages(t, L):
    for x, z, s in L: [t.ell(x + dx * s, z + dz * s, q * s, q * s * 0.8, (255, 246, 232)) for dx, dz, q in ((-0.2, 0, 0.13), (0, 0.06, 0.18), (0.2, 0, 0.14), (0.34, -0.02, 0.08), (-0.32, -0.02, 0.09))]


def f_ciel(t): rayons(t, 1.75, 0.35, (250, 196, 166)); nuages(t, ((0.6, 1.75, 1), (2.7, 1.95, 1.2), (1.9, 1.35, 0.7), (0.3, 1.1, 0.7), (3.2, 1.2, 0.8)))


def f_manege(t):
    r = random.Random(9); [t.rect(3.5 * (k + 0.5) / 9 - 0.2, 0, 3.5 * (k + 0.5) / 9 + 0.2, 2.3, (24, 94, 104) if k % 2 else (30, 108, 116)) for k in range(9)]
    for _ in range(70): x, z, q = r.random() * 3.5, r.random() * 2.3, 0.008 + r.random() * 0.014; t.ell(x, z, q, q, (255, 232, 176))
    for a in range(5): Q = [(0.7 * a, 2.25), (0.7 * a + 0.35, 1.9), (0.7 * a + 0.7, 2.25)]; t.trait(Q, OR, 0.02); [t.ell(*q, 0.028, 0.028, (255, 240, 200)) for q in courbe(Q, 7)]


def f_mer(t):
    rayons(t, 2.55, 1.0, (166, 218, 218), 14); t.ell(2.55, 1.55, 0.3, 0.3, (252, 214, 112)); t.rect(0, 0, 3.5, 0.95, (72, 156, 176)); r = random.Random(5); nuages(t, ((0.7, 1.85, 1.1), (1.7, 1.55, 0.7)))
    for _ in range(26): x, z = r.random() * 3.4, 0.3 + r.random() * 0.6; t.ligne([(x, z), (x + 0.1 + 0.2 * r.random(), z)], (150, 208, 214), 0.014)


def f_theatre(t):
    """Salle de concert : gradins de loges, grand rideau rouge ouvert."""
    t.rect(0.4, 0.3, 3.1, 2.1, (84, 48, 88)); r = random.Random(3); [t.ell(0.5 + r.random() * 2.5, 0.8 + r.random() * 1.2, 0.012 + 0.012 * r.random(), 0.016, (255, 232, 176)) for _ in range(46)]; t.ell(1.75, 1.55, 0.36, 0.36, (252, 232, 180)); t.ell(1.66, 1.6, 0.3, 0.3, (244, 214, 150))
    for g, x0 in ((1, 0.0), (-1, 3.5)):
        for k in range(6): a = x0 + g * k * 0.15; t.poly([(a, 2.3), (a + g * 0.16, 2.3), (a + g * (0.16 - 0.02 * k), 0.9), (a + g * 0.1, 0), (x0 + g * k * 0.09, 0), (x0 + g * k * 0.11, 0.9)], (176, 40, 48) if k % 2 else (140, 26, 38))
        t.ligne([(x0, 0.92), (x0 + g * 0.84, 0.88)], OR, 0.05)
    for k in range(7): t.ell(0.25 + k * 0.5, 2.3, 0.3, 0.3, (190, 48, 54) if k % 2 else (158, 32, 42)); t.d.arc([*t.p(-0.05 + k * 0.5, 2.6), *t.p(0.55 + k * 0.5, 2.0)], 0, 180, fill=OR, width=int(0.035 * t.k))


def f_atelier(t):
    """Étagères de jouets et de boîtes."""
    r = random.Random(8); P = [ROUGE, SARCELLE, ORANGE, ROSE, MAUVE, VERT, IVOIRE, (246, 206, 110)]
    for z in (0.12, 0.66, 1.2, 1.74):
        x = 0.1
        while x < 3.2:
            c, w, h, q = P[r.randrange(8)], 0.2 + 0.18 * r.random(), 0.2 + 0.18 * r.random(), r.randrange(4)
            if q == 0: t.ell(x + 0.15, z + 0.15, 0.15, 0.15, c); t.rect(x + 0.02, z + 0.13, x + 0.28, z + 0.17, teinte(c, 0.75)); w = 0.3
            elif q == 1: t.rect(x, z, x + w, z + h, c); t.rect(x + 0.03, z + 0.05, x + w - 0.03, z + h - 0.05, teinte(c, 1.2))
            elif q == 2: t.poly([(x, z), (x + w, z), (x + w / 2, z + 0.42)], c); t.poly([(x + w * 0.2, z + 0.168), (x + w * 0.8, z + 0.168), (x + w * 0.72, z + 0.235), (x + w * 0.28, z + 0.235)], teinte(c, 1.25))
            else: t.rect(x, z, x + w * 0.5, z + 0.36, c, 0.02); t.rect(x + w * 0.5 + 0.02, z, x + w, z + 0.3, P[r.randrange(8)], 0.02)
            x += w + 0.08
        t.rect(0, z - 0.06, 3.5, z, (150, 98, 58)); t.rect(0, z - 0.08, 3.5, z - 0.06, (104, 64, 42))


def f_clair(t): [t.d.arc([*t.p(1.75 - q, 0.4 + q), *t.p(1.75 + q, 0.4 - q)], 180, 360, fill=(255, 238, 214), width=int(0.05 * t.k)) for q in (0.7, 1.1, 1.5, 1.9)]


PIECES = {
    'cheval1': lambda: cheval((250, 242, 230), (214, 96, 80), (46, 120, 128)), 'cheval2': lambda: cheval((176, 206, 214), (250, 246, 236), (206, 70, 74)), 'cheval3': lambda: cheval((244, 196, 170), (120, 72, 92), (92, 132, 92)),
    'ours1': lambda: ours((196, 140, 92), (196, 58, 56), (54, 62, 92)), 'ours2': lambda: ours((246, 238, 224), (74, 104, 164), (236, 170, 74)), 'ballon1': lambda: ballon((214, 66, 62), (250, 240, 220)), 'ballon2': lambda: ballon((56, 132, 140), (248, 206, 110)),
    'loco': loco, 'wagon1': lambda: wagon((62, 128, 124)), 'wagon2': lambda: wagon((226, 142, 80)), 'fleur1': lambda: fleur((250, 232, 206)), 'fleur2': lambda: fleur((190, 170, 214), 8), 'tige': tige,
    'robe1': lambda: robe((206, 58, 60), (54, 48, 66), True), 'robe2': lambda: robe((40, 112, 118), (232, 176, 92), False), 'robe3': lambda: robe((240, 196, 120), (176, 60, 74), False), 'flacons': flacons, 'sacs': sacs, 'chapeaux': chapeaux,
    'cabine1': lambda: cabine(ROUGE), 'cabine2': lambda: cabine(SARCELLE), 'poisson1': lambda: poisson(ORANGE, IVOIRE), 'poisson2': lambda: poisson((96, 150, 190), ROSE), 'voilier': voilier, 'vagues': vagues,
    'chat1': lambda: chat((236, 168, 96), (48, 58, 96), 'violon'), 'chat2': lambda: chat((112, 112, 126), (168, 52, 60), 'trompette'), 'chat3': lambda: chat((246, 236, 222), (52, 96, 88), 'violoncelle'), 'robot': robot, 'cubes': cubes, 'diable': diable, 'colline': colline}
FONDS = {'f-ciel': ((250, 170, 150), (255, 222, 196), f_ciel), 'f-manege': ((20, 84, 96), (44, 134, 136), f_manege), 'f-mer': ((120, 198, 214), (190, 230, 226), f_mer), 'f-theatre': ((70, 40, 76), (110, 62, 96), f_theatre), 'f-atelier': ((246, 214, 160), (236, 190, 130), f_atelier), 'f-clair': ((248, 214, 192), (240, 188, 166), f_clair)}


def contour(al, tol):
    """Contour extérieur d'un masque : suivi de Moore, puis simplification de Douglas et Peucker."""
    m = np.pad(al > 40, 2); y, x = np.argwhere(m)[0]; o, c, k = [(x, y)], (x, y), 6; D = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
    while len(o) < 20000:
        for i in range(8):
            q = (k + 6 + i) % 8; n = (c[0] + D[q][0], c[1] + D[q][1])
            if m[n[1], n[0]]: k, c = q, n; break
        if c == o[0] and len(o) > 8: break
        o.append(c)
    def dp(P):
        if len(P) < 3: return P
        a, b = np.array(P[0], float), np.array(P[-1], float); v = b - a; L = np.hypot(*v); A = np.array(P, float) - a; d = abs(A[:, 0] * v[1] - A[:, 1] * v[0]) / L if L > 1.01 else np.hypot(A[:, 0], A[:, 1]); i = int(d.argmax())
        return [P[0], P[-1]] if d[i] < tol else dp(P[:i + 1])[:-1] + dp(P[i:])
    h = len(o) // 2; return [(x - 2, y - 2) for x, y in dp(o[:h + 1])[:-1] + dp(o[h:] + [o[0]])[:-1]]


def etaler(a):
    """Couleur étendue hors de la silhouette : le bord du polygone ne montre pas le vide."""
    c, f = a[..., :3].astype(float), a[..., 3] > 200
    for _ in range(6):
        s, w = np.zeros_like(c), np.zeros(f.shape)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): s += np.roll(c * f[..., None], (dy, dx), (0, 1)); w += np.roll(f, (dy, dx), (0, 1))
        g = ~f & (w > 0); c[g] = s[g] / w[g][:, None]; f = f | g
    return c.clip(0, 255).astype(np.uint8)


# T557 : pièces en tas, dont le bord dentelé coûterait des triangles que l'œil ne voit pas derrière la glace (tolérance du contour, en pixels)
SOBRES = {'guirlande': 5, 'table1': 6, 'table2': 6, 'papiers': 6, 'plateaux': 6, 'casques': 5, 'beignet1': 5, 'beignet2': 5, 'broche': 3.5, 'brodequins': 3.5, 'hamburger': 5, 'pains': 3.5, 'piles1': 3.5, 'piles2': 3.5}


def decoupees(P, fonds, px=PX_FOND):
    """{nom: (image RGB, largeur m, hauteur m, contour en parts 0..1 depuis le pied)} ; les fonds sont des rectangles, sans contour."""
    r = {}
    for n, f in P.items():
        t = f(); im = np.asarray(t.modele(0.4 if n.startswith('fleur') else 0.28)); al = Image.fromarray(im[..., 3]).filter(ImageFilter.MaxFilter(3)); h, l = im.shape[:2]
        r[n] = etaler(im), t.l, t.h, [(min(1.0, max(0.0, x / l)), min(1.0, max(0.0, 1 - y / h))) for x, y in contour(np.asarray(al), SOBRES.get(n, 2.2))]
    for n, q in fonds.items(): t = fond(*q, px); r[n] = np.asarray(t.reduire().convert('RGB')), t.l, t.h, None
    return r


@functools.lru_cache(None)
def pieces(): return decoupees(PIECES, FONDS)


if __name__ == '__main__':                                                       # planche de travail : python3 silhouettes.py sortie.png
    import sys
    P = pieces(); L = [P[n][0] for n in P]; W = 1100; x = y = h = 0; S = Image.new('RGB', (W, 1100), (120, 120, 120))
    for n, a in zip(P, L):
        if x + a.shape[1] > W: x = 0; y += h + 6; h = 0
        S.paste(Image.fromarray(a), (x, y)); d = ImageDraw.Draw(S); q = P[n][3]; d.polygon([(x + u * a.shape[1], y + (1 - v) * a.shape[0]) for u, v in q], outline=(255, 0, 255)) if q else None; x += a.shape[1] + 6; h = max(h, a.shape[0])
    S.crop((0, 0, W, y + h)).save(sys.argv[1]); print({n: len(q[3]) for n, q in P.items() if q[3]}, sum(a.shape[0] * a.shape[1] for a in L))
