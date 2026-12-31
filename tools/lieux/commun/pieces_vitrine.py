"""Pièces de vitrine par métier (T553), pour les boutiques de toutes les rues (`boutiques.py`) : mannequins, objets sur leur socle, décors de fond.
Même « théâtre de papier » que les grands magasins (`silhouettes.py`) : peint par le code, découpé en polygone, posé opaque. Tout est inventé :
ni marque, ni produit copié. Une pièce de plus : une fonction qui rend une `Toile`, une ligne dans `PIECES`. `METIERS` : ce que montre chaque
métier. `python3 pieces_vitrine.py planche.png` les dessine toutes."""
import functools
import math
import random

from PIL import Image, ImageDraw

import silhouettes as SI
from silhouettes import ENCRE, IVOIRE, OR, courbe, teinte

PX, PX_FOND, PX_UNI = 48, 32, 18                                                            # texels par mètre d'une pièce, d'un fond garni, d'un fond uni
PEAU, BOIS, LAITON, BLANC = (232, 206, 180), (176, 128, 84), (206, 166, 92), (250, 248, 242)
Toile = functools.partial(SI.Toile, px=PX)


# ------------------------------------------------------------------ mannequins : 1 m de large, les pieds au sol
TORSE = [(0.96, 0.165), (1.14, 0.125), (1.32, 0.165), (1.44, 0.195), (1.5, 0.15), (1.54, 0.06)]


def demi(z):
    """Demi-largeur du buste à la hauteur z."""
    for (a, u), (b, v) in zip(TORSE, TORSE[1:]):
        if a <= z <= b: return u + (v - u) * (z - a) / (b - a)
    return TORSE[0][1] if z < TORSE[0][0] else TORSE[-1][1]


def corps(t, tete=True, x=0.5):
    """Pied de laiton, tige, cou et tête lisse sans visage."""
    t.ell(x, 0.035, 0.2, 0.035, LAITON); t.rect(x - 0.012, 0.04, x + 0.012, 1.0, LAITON); t.rect(x - 0.045, 1.46, x + 0.045, 1.64, PEAU)
    if tete: t.ell(x, 1.77, 0.088, 0.125, PEAU)
    else: t.ell(x, 1.64, 0.05, 0.018, LAITON)


def buste(t, c, bas=0.96, haut=1.52, plus=0.0, x=0.5):
    Z = [bas + (haut - bas) * k / 14 for k in range(15)]; t.poly([(x - demi(z) - plus, z) for z in Z] + [(x + demi(z) + plus, z) for z in Z[::-1]], c)


def bras(t, c, e, gauche, droit, main=True, x=0.5):
    """Deux bras [(épaule), coude, poignet] ; les manches de la couleur `c`."""
    for q in (gauche, droit):
        if q: Q = [(x + u, z) for u, z in q]; t.ligne(Q, c, e); t.ell(*Q[-1], 0.03, 0.04, PEAU) if main else None


HANCHE, POCHE, BAS = [(-0.17, 1.42), (-0.31, 1.18), (-0.15, 1.04)], [(0.17, 1.42), (0.27, 1.16), (0.19, 0.94)], [(-0.17, 1.42), (-0.25, 1.16), (-0.24, 0.9)]
LEVE = [(0.17, 1.42), (0.32, 1.3), (0.38, 1.52)]


def pantalon(t, c, large=0.075, evase=0.0, ourlet=0.09, x=0.5):
    for g in (-1, 1): t.poly([(x + g * 0.01, 1.0), (x + g * 0.17, 1.0), (x + g * (0.1 + large + evase), ourlet), (x + g * (0.09 - large * 0.5 - evase * 0.3), ourlet)], c); t.ligne([(x + g * 0.1, 0.95), (x + g * (0.11 + evase * 0.3), ourlet + 0.04)], teinte(c, 0.84), 0.012); t.ell(x + g * 0.13, 0.07, 0.075, 0.035, ENCRE)


def jambes(t, x=0.5):
    for g in (-1, 1): t.poly([(x + g * 0.03, 0.95), (x + g * 0.15, 0.95), (x + g * 0.1, 0.1), (x + g * 0.05, 0.1)], PEAU); t.ell(x + g * 0.09, 0.07, 0.07, 0.035, ENCRE)


def jupe(t, c, bas, large, plis=5, x=0.5):
    t.poly(courbe([(x - 0.125, 1.15), (x - 0.18, 0.95), (x - large, bas + 0.1), (x - large, bas)]) + courbe([(x + large, bas), (x + large, bas + 0.1), (x + 0.18, 0.95), (x + 0.125, 1.15)]), c)
    for k in range(plis): u = (k + 0.5) / plis * 2 - 1; t.ligne([(x + u * 0.1, 1.06), (x + u * large * 0.92, bas + 0.02)], teinte(c, 0.82 if k % 2 else 1.12), 0.014)


def rayures(t, c, z0, z1, pas=0.055, e=0.02, x=0.5):
    z = z0
    while z < z1: t.rect(x - demi(z) + 0.005, z, x + demi(z) - 0.005, z + e, c); z += pas


def manteau(c, d, sac=None):
    t = Toile(1.0, 1.92); corps(t); pantalon(t, d); t.poly([(0.33, 1.42), (0.375, 1.14), (0.26, 0.42), (0.74, 0.42), (0.625, 1.14), (0.67, 1.42), (0.58, 1.53), (0.42, 1.53)], c); t.poly([(0.44, 1.52), (0.5, 1.2), (0.56, 1.52)], IVOIRE)
    for g in (-1, 1): t.poly([(0.5 + g * 0.02, 1.16), (0.5 + g * 0.15, 1.42), (0.5 + g * 0.08, 1.55)], teinte(c, 0.84)); t.rect(0.5 + g * 0.14 - 0.05, 0.86, 0.5 + g * 0.14 + 0.05, 0.89, teinte(c, 0.76))
    t.ligne([(0.5, 1.12), (0.5, 0.42)], teinte(c, 0.74), 0.016); t.rect(0.36, 1.1, 0.64, 1.16, teinte(c, 0.7), 0.01); bras(t, teinte(c, 0.94), 0.1, HANCHE, POCHE)
    if sac: t.rect(0.62, 0.56, 0.9, 0.8, sac, 0.03); t.trait([(0.66, 0.79), (0.69, 0.95), (0.83, 0.95), (0.86, 0.79)], teinte(sac, 0.7), 0.02); t.rect(0.73, 0.72, 0.79, 0.75, OR)
    return t


def tailleur(c, chemise, homme=False):
    t = Toile(1.0, 1.92); corps(t); pantalon(t, c, 0.07 if homme else 0.085, 0.0 if homme else 0.05); buste(t, chemise); t.poly([(0.335, 1.44), (0.36, 1.14), (0.31, 0.84), (0.49, 0.84), (0.5, 1.16), (0.43, 1.52)], c); t.poly([(0.665, 1.44), (0.64, 1.14), (0.69, 0.84), (0.51, 0.84), (0.5, 1.16), (0.57, 1.52)], c)
    for g in (-1, 1): t.poly([(0.5 + g * 0.01, 1.14), (0.5 + g * 0.13, 1.4), (0.5 + g * 0.06, 1.53)], teinte(c, 1.35))
    if homme: t.poly([(0.485, 1.5), (0.515, 1.5), (0.53, 1.22), (0.5, 1.16), (0.47, 1.22)], (150, 40, 48))
    bras(t, teinte(c, 0.92), 0.09, BAS, POCHE); [t.ell(0.5, z, 0.012, 0.012, OR) for z in (1.08, 0.98)]; return t


def robe(c, d, bas=0.5, large=0.3, motif=0, manches=False):
    t = Toile(1.0, 1.92); corps(t); jambes(t); jupe(t, c, bas, large); buste(t, c, 1.1, 1.46); t.poly([(0.42, 1.47), (0.5, 1.33), (0.58, 1.47)], PEAU); t.rect(0.37, 1.1, 0.63, 1.15, d, 0.01)
    if motif:
        r = random.Random(motif)
        for _ in range(46):
            z = bas + 0.03 + r.random() * (1.38 - bas); w = demi(z) if z > 1.0 else 0.15 + (large - 0.17) * (1.0 - z) / (1.0 - bas); x = 0.5 + (r.random() * 2 - 1) * w * 0.88; t.ell(x, z, 0.02, 0.02, d)
    bras(t, c if manches else PEAU, 0.075 if manches else 0.052, HANCHE, LEVE if motif else POCHE); return t


def maille(c, j, col=True):
    """Gros pull à côtes et longue jupe."""
    t = Toile(1.0, 1.92); corps(t); jambes(t); jupe(t, j, 0.3, 0.24, 7); buste(t, c, 0.93, 1.5, 0.03); bras(t, teinte(c, 0.95), 0.115, HANCHE, POCHE); t.rect(0.42, 1.48, 0.58, 1.6, c, 0.03) if col else None
    for k in range(-3, 4): t.ligne([(0.5 + k * 0.042, 0.97), (0.5 + k * 0.045, 1.42)], teinte(c, 0.86 if k % 2 else 1.1), 0.012)
    t.rect(0.31, 0.92, 0.69, 0.97, teinte(c, 0.82), 0.01); return t


def marin(c, r, bas):
    t = Toile(1.0, 1.92); corps(t); pantalon(t, bas, 0.085, 0.03, 0.2); buste(t, c, 0.94, 1.48, 0.012); rayures(t, r, 0.99, 1.4); bras(t, c, 0.095, HANCHE, POCHE); [t.ligne([(0.5 + g * (0.2 + 0.09 * k), 1.36 - 0.17 * k), (0.5 + g * (0.27 + 0.05 * k), 1.32 - 0.17 * k)], r, 0.02) for g in (-1, 1) for k in (0, 1)]
    t.ell(0.5, 1.88, 0.1, 0.03, r); t.rect(0.41, 1.83, 0.59, 1.88, r, 0.02); return t


def chemise(c, cravate, rayee=None):
    """Buste d'homme sans tête, sur son pied de bois : chemise à col."""
    t = Toile(0.62, 1.5); x = 0.31; t.ell(x, 0.04, 0.17, 0.04, BOIS); t.rect(x - 0.02, 0.04, x + 0.02, 0.66, BOIS); t.poly([(x - 0.24, 1.3), (x - 0.19, 0.62), (x + 0.19, 0.62), (x + 0.24, 1.3), (x + 0.08, 1.42), (x - 0.08, 1.42)], c)
    if rayee: [t.ligne([(x + k * 0.045, 0.64), (x + k * 0.05, 1.32)], rayee, 0.012) for k in range(-4, 5)]
    for g in (-1, 1): t.ligne([(x + g * 0.22, 1.26), (x + g * 0.27, 0.98), (x + g * 0.24, 0.72)], teinte(c, 0.93), 0.1); t.poly([(x, 1.32), (x + g * 0.12, 1.36), (x + g * 0.07, 1.47), (x, 1.42)], teinte(c, 1.05))
    if cravate: t.poly([(x - 0.03, 1.36), (x + 0.03, 1.36), (x + 0.045, 0.86), (x, 0.79), (x - 0.045, 0.86)], cravate)
    else: [t.ell(x, 0.74 + 0.12 * k, 0.01, 0.01, teinte(c, 0.6)) for k in range(5)]
    return t


def bain(c, d, deux=False):
    t = Toile(1.0, 1.92); corps(t); jambes(t); buste(t, PEAU)
    if deux: t.poly([(0.33, 1.06), (0.67, 1.06), (0.76, 0.42), (0.6, 0.5), (0.36, 0.72)], d); t.ell(0.44, 1.32, 0.075, 0.07, c); t.ell(0.56, 1.32, 0.075, 0.07, c)
    else: buste(t, c, 0.98, 1.38); t.poly([(0.34, 1.0), (0.66, 1.0), (0.54, 0.86), (0.46, 0.86)], c); t.rect(0.37, 1.12, 0.63, 1.17, d)
    [t.ligne([(0.5 + g * 0.08, 1.36), (0.5 + g * 0.1, 1.5)], c, 0.018) for g in (-1, 1)]; bras(t, PEAU, 0.05, HANCHE, LEVE); t.ell(0.5, 1.84, 0.26, 0.04, (232, 206, 150)); t.ell(0.5, 1.87, 0.11, 0.05, (240, 218, 166)); t.rect(0.39, 1.835, 0.61, 1.86, d); return t


def mariee(voile):
    t = Toile(1.45 if voile else 1.1, 1.95); x = 0.5; c = (252, 249, 242); o = (216, 208, 198)
    if voile: t.poly(courbe([(x, 1.9), (x + 0.42, 1.5), (x + 0.6, 0.5), (1.42, 0.03)]) + [(x, 0.03)], (232, 232, 234))
    corps(t); w = 0.42 if voile else 0.24; t.poly(courbe([(x - 0.12, 1.16), (x - 0.18, 0.95), (x - w * 0.7, 0.4), (x - w, 0.02)]) + courbe([(x + w + (0.36 if voile else 0.2), 0.02), (x + w * 0.8, 0.4), (x + 0.18, 0.95), (x + 0.12, 1.16)]), c)
    for k in range(6): u = k / 2.5 - 1; t.ligne([(x + u * 0.09, 1.08), (x + u * w * 0.96 + (0.12 if u > 0 else 0), 0.05)], o, 0.012)
    buste(t, c, 1.12, 1.4); t.rect(x - 0.13, 1.12, x + 0.13, 1.16, o, 0.01); r = random.Random(4); [t.ell(x + (r.random() * 2 - 1) * 0.13, 1.18 + r.random() * 0.2, 0.012, 0.012, o) for _ in range(26)]
    bras(t, PEAU, 0.05, HANCHE, [(0.17, 1.4), (0.22, 1.16), (0.06, 1.06)]); [t.ell(x + 0.04 + dx, 1.05 + dz, 0.055, 0.055, q) for dx, dz, q in ((0, 0, (240, 196, 190)), (0.07, 0.03, (250, 236, 220)), (-0.06, 0.03, (222, 150, 150)), (0.01, 0.07, BLANC), (0.02, -0.07, (112, 146, 98)))]; t.ell(x, 1.88, 0.1, 0.022, (236, 220, 180)); return t


def enfant(haut, bas, d, sorte):
    """Mannequin d'enfant, 1,15 m."""
    t = Toile(0.72, 1.24); x = 0.36; t.ell(x, 0.03, 0.17, 0.03, LAITON); t.ell(x, 1.05, 0.095, 0.115, PEAU); t.rect(x - 0.03, 0.88, x + 0.03, 0.98, PEAU)
    for g in (-1, 1): t.rect(x + g * 0.065 - 0.035, 0.06, x + g * 0.065 + 0.035, 0.5, PEAU if bas is None else bas, 0.01); t.rect(x + g * 0.075 - 0.055, 0.02, x + g * 0.075 + 0.055, 0.2 if sorte == 'cire' else 0.08, d, 0.02)
    if sorte == 'robe': t.poly([(x - 0.1, 0.88), (x + 0.1, 0.88), (x + 0.11, 0.7), (x + 0.24, 0.32), (x - 0.24, 0.32), (x - 0.11, 0.7)], haut); r = random.Random(3); [t.ell(x + (r.random() * 2 - 1) * 0.15, 0.35 + r.random() * 0.45, 0.016, 0.016, d) for _ in range(22)]; t.poly([(x - 0.08, 0.92), (x + 0.08, 0.92), (x + 0.1, 0.84), (x - 0.1, 0.84)], BLANC)
    elif sorte == 'cire':
        t.poly([(x - 0.13, 0.88), (x + 0.13, 0.88), (x + 0.21, 0.36), (x - 0.21, 0.36)], haut); t.ligne([(x, 0.86), (x, 0.37)], teinte(haut, 0.74), 0.016); [t.ell(x + 0.035, 0.46 + 0.12 * k, 0.014, 0.014, d) for k in range(4)]; t.ell(x, 1.08, 0.135, 0.145, haut); t.ell(x, 1.03, 0.085, 0.1, PEAU); [t.rect(x + g * 0.11 - 0.04, 0.48, x + g * 0.11 + 0.04, 0.55, teinte(haut, 0.84)) for g in (-1, 1)]
    else:
        t.poly([(x - 0.13, 0.88), (x + 0.13, 0.88), (x + 0.14, 0.48), (x - 0.14, 0.48)], haut)
        if sorte == 'marin': [t.rect(x - 0.13, 0.53 + 0.055 * k, x + 0.13, 0.55 + 0.055 * k, d) for k in range(6)]
        if sorte == 'pierrot': [t.ell(x, 0.56 + 0.11 * k, 0.028, 0.028, d) for k in range(3)]; t.ell(x, 0.89, 0.17, 0.045, BLANC); t.poly([(x - 0.09, 1.12), (x + 0.09, 1.12), (x, 1.24)], d)
        if sorte == 'pull': t.poly([(x - 0.05, 0.62), (x + 0.05, 0.62), (x, 0.74)], d); t.rect(x - 0.14, 0.48, x + 0.14, 0.52, teinte(haut, 0.8))
    for g in (-1, 1): t.ligne([(x + g * 0.12, 0.84), (x + g * 0.21, 0.68), (x + g * (0.2 if g < 0 else 0.27), 0.54 if g < 0 else 0.8)], haut if sorte != 'robe' else PEAU, 0.07 if sorte != 'robe' else 0.045)
    return t


# ------------------------------------------------------------------ lingerie, bas, sous-vêtements
def dessous(c, d):
    """Buste d'atelier sur pied tourné : un ensemble bordé de dentelle."""
    t = Toile(0.6, 1.5); x = 0.3; t.ell(x, 0.04, 0.17, 0.04, LAITON); t.rect(x - 0.016, 0.04, x + 0.016, 0.62, LAITON); t.poly(courbe([(x - 0.15, 0.6), (x - 0.24, 0.8), (x - 0.06, 0.98), (x - 0.21, 1.22), (x - 0.16, 1.38)]) + courbe([(x + 0.16, 1.38), (x + 0.21, 1.22), (x + 0.06, 0.98), (x + 0.24, 0.8), (x + 0.15, 0.6)]), PEAU)
    t.poly([(x - 0.175, 0.82), (x + 0.175, 0.82), (x + 0.15, 0.68), (x + 0.04, 0.6), (x - 0.04, 0.6), (x - 0.15, 0.68)], c); t.rect(x - 0.175, 0.8, x + 0.175, 0.83, d)
    for g in (-1, 1): t.ell(x + g * 0.075, 1.13, 0.085, 0.08, c); t.ligne([(x + g * 0.09, 1.18), (x + g * 0.11, 1.38)], c, 0.016); [t.ell(x + g * (0.02 + 0.035 * k), 1.19 - 0.01 * abs(k - 2), 0.014, 0.014, d) for k in range(5)]
    t.rect(x - 0.14, 1.04, x + 0.14, 1.07, d); t.ell(x, 1.4, 0.055, 0.02, LAITON); return t


def portant(C, longs):
    """Portant de laiton, une pièce de soie par cintre."""
    t = Toile(1.15, 1.55); [t.rect(x, 0.0, x + 0.025, 1.45, LAITON) for x in (0.04, 1.085)]; t.rect(0.04, 1.42, 1.11, 1.45, LAITON); [t.rect(x - 0.05, 0.0, x + 0.09, 0.025, LAITON) for x in (0.04, 1.08)]
    for k, c in enumerate(C):
        x = 0.18 + k * 0.8 / (len(C) - 1); b = longs[k % len(longs)]; t.ligne([(x, 1.43), (x, 1.36)], ENCRE, 0.012); t.poly([(x - 0.075, 1.32), (x, 1.37), (x + 0.075, 1.32), (x + 0.1, b), (x - 0.1, b)], c); t.ligne([(x - 0.03, 1.28), (x - 0.045, b + 0.02)], teinte(c, 1.18), 0.014); t.rect(x - 0.1, b, x + 0.1, b + 0.03, teinte(c, 0.74))
    return t


def calecons(M):
    """Six caleçons à motifs pendus à deux fils, sur un cadre de bois."""
    t = Toile(1.3, 1.6); [t.rect(x, 0.0, x + 0.05, 1.58, BOIS) for x in (0.0, 1.25)]; [t.rect(0.0, z, 1.3, z + 0.03, teinte(BOIS, 0.8)) for z in (1.52, 0.78)]
    for i, (c, d, m) in enumerate(M):
        x, z = 0.25 + (i % 3) * 0.4, 1.48 - (i // 3) * 0.75; t.poly([(x - 0.15, z), (x + 0.15, z), (x + 0.19, z - 0.42), (x + 0.03, z - 0.42), (x, z - 0.2), (x - 0.03, z - 0.42), (x - 0.19, z - 0.42)], c); t.rect(x - 0.15, z - 0.055, x + 0.15, z, teinte(d, 0.9))
        P = [(-0.1, 0.12), (0.0, 0.12), (0.1, 0.12), (-0.13, 0.24), (-0.05, 0.22), (0.05, 0.22), (0.13, 0.24), (-0.12, 0.35), (0.12, 0.35)]
        for u, v in P:
            if m == 'pois': t.ell(x + u, z - v, 0.02, 0.02, d)
            elif m == 'ancre': t.ligne([(x + u, z - v - 0.025), (x + u, z - v + 0.025)], d, 0.012); t.ligne([(x + u - 0.02, z - v - 0.015), (x + u + 0.02, z - v - 0.015)], d, 0.012)
            else: t.rect(x + u - 0.02, z - v - 0.05, x + u + 0.02, z - v + 0.05, d)
    return t


def bas(C):
    """Jambes de vitrine, chacune dans son collant ou sa chaussette."""
    t = Toile(1.05, 1.05); t.rect(0.02, 0.0, 1.03, 0.12, BLANC, 0.02)
    for k, (c, h) in enumerate(C):
        x = 0.16 + k * 0.2; t.poly(courbe([(x - 0.07, 0.98), (x - 0.06, 0.6), (x - 0.085, 0.42), (x - 0.03, 0.22)]) + [(x + 0.09, 0.14), (x + 0.1, 0.18)] + courbe([(x + 0.04, 0.24), (x + 0.075, 0.45), (x + 0.05, 0.62), (x + 0.075, 0.98)]), PEAU if h < 0.9 else c)
        if h < 0.9: t.poly(courbe([(x - 0.075, h), (x - 0.085, 0.4), (x - 0.03, 0.22)]) + [(x + 0.09, 0.14), (x + 0.1, 0.18)] + courbe([(x + 0.04, 0.24), (x + 0.08, 0.42), (x + 0.07, h)]), c); [t.ligne([(x - 0.055, z), (x + 0.055, z)], teinte(c, 0.7), 0.018) for z in (h - 0.04, h - 0.1)]
    return t


# ------------------------------------------------------------------ objets, chacun sur son socle
def socle(t, x0, x1, z, c): t.rect(x0, 0.0, x1, z, c, 0.01); t.rect(x0 - 0.02, z - 0.04, x1 + 0.02, z, teinte(c, 1.12), 0.01); t.rect(x1 - 0.05, 0.0, x1, z - 0.04, teinte(c, 0.86))


def escarpin(t, x, z, c, g=1, k=1.0):
    P = lambda L: [(x + g * u * k, z + v * k) for u, v in L]
    t.poly(P([(-0.12, 0.13), (-0.13, 0.0), (-0.105, 0.0), (-0.09, 0.07), (0.02, 0.012), (0.15, 0.0), (0.17, 0.03), (0.06, 0.07), (0.0, 0.085), (-0.05, 0.12)]), c); t.trait(P([(-0.1, 0.12), (-0.05, 0.075), (0.04, 0.08)]), teinte(c, 1.3), 0.012)


def bottine(t, x, z, c): t.poly([(x - 0.08, z + 0.26), (x + 0.04, z + 0.26), (x + 0.05, z + 0.11), (x + 0.16, z + 0.05), (x + 0.16, z), (x - 0.02, z), (x - 0.03, z + 0.02), (x - 0.05, z), (x - 0.1, z)], c); t.ligne([(x - 0.02, z + 0.24), (x + 0.01, z + 0.12)], teinte(c, 0.6), 0.016); t.rect(x - 0.1, z - 0.005, x + 0.16, z + 0.02, teinte(c, 0.55))


def souliers(C, s):
    t = Toile(1.15, 1.2); [socle(t, a, b, h, s) for a, b, h in ((0.04, 0.42, 0.62), (0.42, 0.76, 0.86), (0.76, 1.1, 0.42))]
    escarpin(t, 0.24, 0.62, C[0]); escarpin(t, 0.6, 0.86, C[1], -1, 1.05); bottine(t, 0.9, 0.42, C[2]); return t


def cuir(t, x, z, l, h, c, anse=0.12): t.poly([(x - l * 0.44, z + h), (x + l * 0.44, z + h), (x + l * 0.5, z), (x - l * 0.5, z)], c); t.trait([(x - l * 0.26, z + h), (x - l * 0.24, z + h + anse * 1.4), (x + l * 0.24, z + h + anse * 1.4), (x + l * 0.26, z + h)], teinte(c, 0.7), 0.022); t.poly([(x - l * 0.44, z + h), (x + l * 0.44, z + h), (x + l * 0.36, z + h * 0.58), (x - l * 0.36, z + h * 0.58)], teinte(c, 1.18)); t.rect(x - 0.02, z + h * 0.5, x + 0.02, z + h * 0.64, OR)


def sacs(C, s):
    """Étagère à deux tablettes, quatre sacs."""
    t = Toile(1.15, 1.5); [t.rect(x, 0.0, x + 0.03, 1.46, s) for x in (0.02, 1.1)]; [t.rect(0.02, z, 1.13, z + 0.045, s) for z in (0.02, 0.5, 1.0)]
    for (x, z, l, h), c in zip(((0.3, 0.545, 0.36, 0.26), (0.83, 0.545, 0.3, 0.3), (0.32, 1.045, 0.32, 0.24), (0.82, 1.045, 0.4, 0.26)), C): cuir(t, x, z, l, h, c)
    t.rect(0.2, 0.065, 0.95, 0.4, teinte(C[0], 0.72), 0.04); [t.rect(x, 0.065, x + 0.05, 0.4, OR, 0.01) for x in (0.32, 0.78)]; t.rect(0.5, 0.36, 0.66, 0.42, ENCRE, 0.02); return t


def cocottes(C):
    """Pyramide de cocottes de fonte, de la plus grande à la plus petite."""
    t = Toile(1.5, 1.45); g = (222, 214, 200); t.rect(0.02, 0.0, 1.48, 0.16, g, 0.01); t.rect(0.3, 0.1, 1.24, 0.56, teinte(g, 0.9)); t.rect(0.56, 0.5, 0.98, 0.93, teinte(g, 0.82))
    for x, z, k, c in ((0.3, 0.16, 1.0, C[0]), (0.78, 0.16, 1.0, C[1]), (1.22, 0.16, 0.9, C[2]), (0.54, 0.56, 0.92, C[2]), (1.0, 0.56, 0.86, C[3]), (0.77, 0.93, 0.78, C[4])):
        w, h = 0.21 * k, 0.24 * k; t.rect(x - w, z, x + w, z + h, c, 0.06); [t.rect(x + g * w - 0.04, z + h * 0.62, x + g * w + 0.04, z + h * 0.8, teinte(c, 0.84), 0.015) for g in (-1, 1)]; t.ell(x, z + h, w * 1.04, 0.075 * k, teinte(c, 1.14)); t.rect(x - w * 1.04, z + h - 0.03 * k, x + w * 1.04, z + h, teinte(c, 0.78), 0.01); t.rect(x - 0.03, z + h + 0.06 * k, x + 0.03, z + h + 0.11 * k, OR, 0.012); t.ligne([(x - w * 0.6, z + h * 0.2), (x - w * 0.6, z + h * 0.7)], teinte(c, 1.4), 0.02)
    return t


def canape(c, d):
    t = Toile(1.9, 0.95); t.rect(0.12, 0.3, 1.78, 0.88, c, 0.1); t.rect(0.04, 0.14, 0.3, 0.64, teinte(c, 0.88), 0.09); t.rect(1.6, 0.14, 1.86, 0.64, teinte(c, 0.88), 0.09); t.rect(0.26, 0.16, 0.95, 0.46, teinte(c, 1.1), 0.05); t.rect(0.95, 0.16, 1.64, 0.46, teinte(c, 1.05), 0.05)
    [t.rect(x, 0.0, x + 0.05, 0.15, BOIS) for x in (0.14, 1.7)]; [t.poly([(x, 0.44), (x + 0.36, 0.48), (x + 0.32, 0.8), (x - 0.02, 0.77)], q) for x, q in ((0.4, d), (1.14, IVOIRE))]; t.ligne([(1.15, 0.6), (1.46, 0.64)], d, 0.03); return t


def lampe(c, pied=LAITON):
    t = Toile(0.6, 1.75); t.ell(0.3, 0.03, 0.17, 0.03, pied); t.rect(0.287, 0.03, 0.313, 1.3, pied); t.poly([(0.12, 1.72), (0.48, 1.72), (0.58, 1.28), (0.02, 1.28)], c); t.poly([(0.22, 1.7), (0.38, 1.7), (0.42, 1.3), (0.18, 1.3)], teinte(c, 1.16)); return t


def fauteuil(c):
    t = Toile(0.95, 1.05); [t.ligne([(x, 0.3), (y, 0.0)], BOIS, 0.045) for x, y in ((0.2, 0.1), (0.74, 0.84))]; t.poly(courbe([(0.16, 0.4), (0.0, 0.95), (0.3, 1.04), (0.5, 1.02)]) + courbe([(0.5, 1.02), (0.92, 1.0), (0.86, 0.5), (0.8, 0.3)]), c); t.rect(0.12, 0.26, 0.86, 0.48, teinte(c, 1.14), 0.08); t.ell(0.12, 0.5, 0.09, 0.09, teinte(c, 0.86)); t.ell(0.85, 0.5, 0.09, 0.09, teinte(c, 0.86)); return t


def tissus(C):
    """Rouleaux de toile dressés, un drapé qui tombe."""
    t = Toile(1.15, 1.45); t.rect(0.02, 0.0, 1.13, 0.14, BOIS)
    for k, c in enumerate(C): x = 0.13 + k * 0.18; h = 1.12 + 0.24 * ((k * 5) % 3) / 2; t.rect(x - 0.075, 0.12, x + 0.075, h, c, 0.03); t.rect(x - 0.05, 0.14, x - 0.02, h - 0.03, teinte(c, 1.22)); t.ell(x, h, 0.075, 0.03, teinte(c, 0.8)); t.ell(x, h, 0.025, 0.012, IVOIRE)
    c = C[1]; t.poly(courbe([(0.75, 0.96), (0.7, 0.4), (0.62, 0.1), (0.5, 0.0)]) + [(1.15, 0.0), (1.1, 0.96)], c); [t.ligne([(0.8 + 0.08 * k, 0.92), (0.66 + 0.13 * k, 0.03)], teinte(c, 0.8 if k % 2 else 1.18), 0.02) for k in range(4)]; return t


def bijoux(v, p):
    """Socle de velours, buste à collier, bagues et bracelets."""
    t = Toile(1.0, 1.35); socle(t, 0.05, 0.95, 0.52, v); t.poly(courbe([(0.16, 0.52), (0.2, 0.86), (0.36, 0.96), (0.37, 1.22)]) + courbe([(0.47, 1.22), (0.48, 0.96), (0.64, 0.86), (0.68, 0.52)]), p); t.trait([(0.31, 0.98), (0.36, 0.74), (0.48, 0.74), (0.53, 0.98)], OR, 0.028); t.ell(0.42, 0.76, 0.045, 0.05, (90, 190, 200)); [t.ell(0.42 + g * 0.06, 0.8, 0.02, 0.02, BLANC) for g in (-1, 1)]
    t.rect(0.7, 0.52, 0.92, 0.6, p, 0.02); t.ell(0.81, 0.68, 0.065, 0.075, OR); t.ell(0.81, 0.68, 0.042, 0.052, v); t.ell(0.81, 0.76, 0.03, 0.025, BLANC); return t


def montres(v, B):
    t = Toile(1.1, 1.25); [socle(t, a, b, h, v) for a, b, h in ((0.03, 0.36, 0.56), (0.38, 0.72, 0.74), (0.74, 1.07, 0.5))]
    for x, z, c in ((0.2, 0.56, B[0]), (0.55, 0.74, B[1]), (0.9, 0.5, B[2])): t.ell(x, z + 0.17, 0.115, 0.17, teinte(v, 1.7)); t.rect(x - 0.045, z + 0.0, x + 0.045, z + 0.36, c, 0.02); t.ell(x, z + 0.18, 0.09, 0.09, OR); t.ell(x, z + 0.18, 0.068, 0.068, BLANC); t.ligne([(x, z + 0.235), (x, z + 0.18), (x + 0.035, z + 0.165)], ENCRE, 0.014)
    return t


def coffrets(C, r):
    """Pyramide de coffrets à ruban, bol de chocolats ou de feuilles au sommet."""
    t = Toile(1.2, 1.35); t.rect(0.02, 0.0, 1.18, 0.3, (92, 62, 46), 0.01); t.rect(0.0, 0.27, 1.2, 0.32, (124, 86, 62), 0.01)
    for (x, z, w), c in zip(((0.23, 0.32, 0.38), (0.62, 0.32, 0.36), (1.0, 0.32, 0.34), (0.42, 0.58, 0.36), (0.81, 0.58, 0.34)), C): t.rect(x - w / 2, z, x + w / 2, z + 0.25, c, 0.01); t.rect(x - w / 2, z + 0.18, x + w / 2, z + 0.25, teinte(c, 1.2), 0.01); t.rect(x - 0.02, z, x + 0.02, z + 0.25, r); t.ell(x - 0.035, z + 0.26, 0.035, 0.022, r); t.ell(x + 0.035, z + 0.26, 0.035, 0.022, r)
    t.poly(courbe([(0.42, 1.04), (0.45, 0.86), (0.78, 0.86), (0.81, 1.04)]), BLANC); [t.ell(0.62 + u, 1.06 + v, 0.05, 0.045, q) for u, v, q in ((-0.13, 0, (96, 56, 38)), (-0.04, 0.01, (70, 40, 30)), (0.05, 0, (110, 66, 42)), (0.13, 0, (76, 44, 32)), (-0.08, 0.065, (120, 74, 48)), (0.01, 0.07, (84, 50, 36)), (0.09, 0.06, (232, 214, 184)), (0.0, 0.13, (92, 54, 38)))]; return t


def macarons(C):
    """Cône de macarons sur son présentoir : pâtissiers et confiseurs."""
    t = Toile(0.85, 1.4); t.ell(0.425, 0.03, 0.2, 0.03, LAITON); t.rect(0.4, 0.03, 0.45, 0.44, LAITON); t.rect(0.04, 0.42, 0.81, 0.47, BLANC, 0.02)
    for j in range(8):
        n = 5 - (j + 1) // 2; w = 0.145
        for i in range(n): x, z, c = 0.425 + (i - (n - 1) / 2) * w, 0.47 + j * 0.108, C[(i + j * 2) % len(C)]; t.rect(x - 0.066, z, x + 0.066, z + 0.042, c, 0.02); t.rect(x - 0.056, z + 0.04, x + 0.056, z + 0.062, IVOIRE); t.rect(x - 0.066, z + 0.06, x + 0.066, z + 0.102, teinte(c, 1.1), 0.02)
    return t


def boites(C):
    """Boîtes à thé rondes, en pile, étiquette claire."""
    t = Toile(1.2, 1.5); t.rect(0.02, 0.0, 1.18, 0.4, (70, 46, 36), 0.01)
    for i, (x, z) in enumerate(((0.18, 0.4), (0.46, 0.4), (0.74, 0.4), (1.02, 0.4), (0.32, 0.73), (0.6, 0.73), (0.88, 0.73), (0.46, 1.06), (0.74, 1.06))): c = C[i % len(C)]; t.rect(x - 0.12, z, x + 0.12, z + 0.31, c, 0.015); t.rect(x - 0.125, z + 0.25, x + 0.125, z + 0.32, teinte(c, 1.3), 0.02); t.rect(x - 0.075, z + 0.08, x + 0.075, z + 0.19, IVOIRE, 0.01); t.rect(x - 0.05, z + 0.125, x + 0.05, z + 0.14, OR)
    return t


def pains():
    """Panier de baguettes, miches et croissants : boulangers."""
    t = Toile(1.25, 1.4); t.rect(0.02, 0.0, 1.23, 0.46, BOIS, 0.01); [t.rect(0.02, 0.1 + 0.12 * k, 1.23, 0.12 + 0.12 * k, teinte(BOIS, 0.8)) for k in range(3)]; g = (214, 150, 82)
    for k in range(5): x = 0.16 + 0.085 * k; t.ligne([(x, 0.5), (x - 0.05 + 0.03 * k, 1.3)], teinte(g, 0.94 + 0.05 * (k % 2)), 0.085); [t.ligne([(x - 0.03 + 0.012 * k * j / 3, 0.72 + 0.17 * j), (x + 0.02, 0.77 + 0.17 * j)], (244, 206, 150), 0.02) for j in range(3)]
    t.poly([(0.06, 0.78), (0.62, 0.78), (0.56, 0.46), (0.12, 0.46)], (150, 104, 62)); [t.ell(x, z, 0.15, 0.1, q) for x, z, q in ((0.82, 0.54, (190, 122, 62)), (1.06, 0.54, (206, 140, 76)), (0.94, 0.68, (180, 112, 56)))]; [t.trait([(x - 0.07, z), (x, z + 0.06), (x + 0.07, z)], (240, 206, 156), 0.018) for x, z in ((0.82, 0.57), (1.06, 0.57), (0.94, 0.71))]
    for x in (0.8, 1.02): t.trait([(x - 0.09, 0.8), (x - 0.02, 0.96), (x + 0.06, 0.96), (x + 0.12, 0.8)], (222, 156, 84), 0.075)
    return t


def flacons(C, s):
    t = Toile(1.15, 1.35); [socle(t, a, b, h, s) for a, b, h in ((0.03, 0.4, 0.5), (0.4, 0.76, 0.72), (0.76, 1.12, 0.42))]
    for (x, z, w, h), c in zip(((0.215, 0.5, 0.25, 0.32), (0.58, 0.72, 0.22, 0.38), (0.94, 0.42, 0.27, 0.27)), C): t.rect(x - w / 2, z, x + w / 2, z + h, c, 0.03); t.rect(x - w / 2 + 0.03, z + 0.03, x - w / 2 + 0.06, z + h - 0.04, teinte(c, 1.35)); t.rect(x - 0.045, z + h, x + 0.045, z + h + 0.1, LAITON, 0.01); t.rect(x - w * 0.28, z + h * 0.3, x + w * 0.28, z + h * 0.6, IVOIRE); t.rect(x - w * 0.2, z + h * 0.43, x + w * 0.2, z + h * 0.48, ENCRE)
    return t


def bocaux():
    """Savons à la coupe et boules de bain dans leurs bocaux."""
    t = Toile(1.15, 1.4); t.rect(0.02, 0.0, 1.13, 0.5, (150, 112, 78), 0.01); t.rect(0.0, 0.46, 1.15, 0.52, (180, 140, 100), 0.01); P = [(240, 170, 176), (250, 226, 150), (160, 206, 196), (196, 176, 220)]
    for x, c in ((0.2, P[0]), (0.94, P[2])): t.rect(x - 0.15, 0.52, x + 0.15, 0.98, (222, 232, 230), 0.04); [t.ell(x - 0.09 + 0.09 * (k % 3), 0.58 + 0.095 * (k // 3), 0.046, 0.046, P[(k + int(x)) % 4] if k % 2 else c) for k in range(12)]; t.rect(x - 0.12, 0.98, x + 0.12, 1.03, LAITON, 0.01); t.ell(x, 1.06, 0.035, 0.035, LAITON)
    for k, c in enumerate(P): t.rect(0.41, 0.52 + 0.13 * k, 0.73, 0.64 + 0.13 * k, c, 0.01); t.ligne([(0.44, 0.6 + 0.13 * k), (0.7, 0.57 + 0.13 * k)], teinte(c, 1.14), 0.018)
    return t


def coiffes(C):
    """Têtes à postiches."""
    t = Toile(1.15, 1.2); t.rect(0.02, 0.0, 1.13, 0.44, BLANC, 0.01); t.rect(0.02, 0.36, 1.13, 0.4, (64, 190, 186))
    for k, c in enumerate(C): x = 0.21 + k * 0.365; z = 0.44 + 0.1 * (k % 2); t.rect(x - 0.02, 0.44, x + 0.02, z + 0.12, LAITON); t.ell(x, z + 0.4, 0.17, 0.2, c); t.rect(x - 0.17, z + 0.12, x + 0.17, z + 0.4, c, 0.06); t.ell(x, z + 0.33, 0.095, 0.15, PEAU); t.rect(x - 0.04, z + 0.1, x + 0.04, z + 0.22, PEAU); t.trait([(x - 0.1, z + 0.4), (x, z + 0.52), (x + 0.1, z + 0.4)], teinte(c, 1.2), 0.05)
    return t


def lunettes(C, s):
    t = Toile(1.1, 1.45); t.rect(0.08, 0.0, 1.02, 0.12, s); t.rect(0.05, 0.1, 1.05, 1.42, s, 0.02); t.rect(0.1, 0.15, 1.0, 1.37, teinte(s, 1.25), 0.01)
    for i, c in enumerate(C):
        x, z = 0.33 + (i % 2) * 0.44, 1.2 - (i // 2) * 0.29
        for g in (-1, 1): t.ell(x + g * 0.088, z, 0.078, 0.066, c); t.ell(x + g * 0.088, z, 0.052, 0.042, (206, 222, 226) if i % 3 else (96, 84, 78))
        t.rect(x - 0.03, z + 0.01, x + 0.03, z + 0.03, c)
    return t


def lames():
    """Panneau de couteaux, manches de bois et de corne, en éventail."""
    t = Toile(1.15, 1.45); t.rect(0.04, 0.0, 1.11, 1.42, (84, 32, 34), 0.02); t.rect(0.08, 0.04, 1.07, 1.38, (116, 40, 42), 0.01)
    for k in range(7): a = math.radians(24 + 22 * k); u, v = math.cos(a), math.sin(a); X = lambda r, e=0.0: (0.575 + u * r - v * e, 0.42 + v * r + u * e); t.poly([X(0.3, -0.022), X(0.62, -0.01), X(0.68, 0.0), X(0.6, 0.024), X(0.3, 0.024)], (222, 226, 228)); t.ligne([X(0.12), X(0.29)], (BOIS, (60, 42, 34), (232, 220, 196))[k % 3], 0.05); t.ell(*X(0.3), 0.02, 0.02, OR)
    for k in range(4): x = 0.2 + 0.25 * k; t.rect(x - 0.08, 0.16, x + 0.08, 0.2, (216, 220, 222), 0.01); t.rect(x - 0.02, 0.1, x + 0.1, 0.15, BOIS, 0.01)
    return t


def berceau():
    t = Toile(1.2, 1.5); b = (240, 236, 226); t.trait([(0.1, 0.1), (0.6, -0.04), (1.1, 0.1)], BOIS, 0.05); t.poly([(0.08, 0.66), (1.12, 0.66), (1.0, 0.16), (0.2, 0.16)], b); [t.rect(0.2 + 0.13 * k, 0.2, 0.225 + 0.13 * k, 0.62, (206, 200, 188)) for k in range(7)]; t.rect(0.04, 0.62, 1.16, 0.69, b, 0.02); t.poly(courbe([(0.16, 0.69), (0.4, 0.86), (0.8, 0.84), (1.04, 0.69)]), (176, 206, 214)); t.poly(courbe([(0.02, 0.6), (0.0, 1.1), (0.14, 1.42), (0.2, 1.48)]) + courbe([(0.2, 1.48), (0.36, 1.36), (0.52, 1.0), (0.56, 0.68)]), (250, 240, 236)); [t.ligne([(0.2, 1.44), (x, 0.7)], (226, 212, 210), 0.012) for x in (0.12, 0.26, 0.4)]; t.ell(0.2, 1.46, 0.045, 0.03, OR)
    t.ell(0.86, 0.86, 0.09, 0.09, (206, 160, 110)); [t.ell(0.86 + g * 0.07, 0.94, 0.035, 0.035, (206, 160, 110)) for g in (-1, 1)]; [t.ell(0.86 + g * 0.03, 0.87, 0.011, 0.011, ENCRE) for g in (-1, 1)]; return t


def comptoir(pat):
    """Comptoir de café : machine de laiton, cloche à gâteaux, tasses."""
    t = Toile(1.5, 1.45); t.rect(0.02, 0.0, 1.48, 0.66, pat, 0.01); [t.rect(0.08 + 0.35 * k, 0.08, 0.38 + 0.35 * k, 0.56, teinte(pat, 1.2), 0.01) for k in range(4)]; t.rect(0.0, 0.63, 1.5, 0.7, (214, 206, 192), 0.01)
    t.rect(0.12, 0.7, 0.68, 1.12, LAITON, 0.05); t.rect(0.18, 0.76, 0.62, 0.94, (70, 56, 46), 0.02); [t.rect(x, 0.86, x + 0.05, 0.95, (222, 222, 220)) for x in (0.28, 0.46)]; [t.ell(x, 0.79, 0.045, 0.035, BLANC) for x in (0.3, 0.49)]; [t.ell(0.2 + 0.1 * k, 1.15, 0.045, 0.035, BLANC) for k in range(5)]
    t.rect(0.84, 0.7, 1.4, 0.74, BLANC, 0.01); t.poly(courbe([(0.86, 0.74), (0.88, 1.2), (1.36, 1.2), (1.38, 0.74)]), (222, 230, 228)); t.ell(1.12, 1.1, 0.03, 0.03, LAITON); t.rect(0.94, 0.75, 1.3, 0.88, (132, 78, 48), 0.02); t.rect(0.94, 0.86, 1.3, 0.92, (250, 236, 220), 0.02); [t.ell(0.99 + 0.085 * k, 0.94, 0.022, 0.022, (206, 48, 54)) for k in range(4)]; return t


def image(c, s):
    """Grande image encadrée : `drap`, un drapé en noir et blanc ; `or`, un sac d'écus ; `volute`, une vapeur ; `louer`, une affiche unie."""
    t = SI.Toile(1.4, 1.9, 34); t.rect(0.02, 0.0, 1.38, 1.88, teinte(c, 0.5)); t.rect(0.07, 0.05, 1.33, 1.83, c)
    if s == 'drap':
        for k in range(9): a = 0.12 + 0.13 * k; q = (0.35, 0.95, 1.25, 0.7)[k % 4]; t.trait([(a, 1.78), (a + 0.22, 1.2), (a - 0.12, 0.7), (min(1.25, a + 0.18), 0.1)], teinte((150, 148, 146), q), 0.09)
        t.poly(courbe([(0.42, 1.7), (0.7, 1.4), (0.52, 1.0), (0.78, 0.6), (0.6, 0.12)]) + courbe([(0.86, 0.12), (1.06, 0.6), (0.84, 1.0), (1.0, 1.4), (0.74, 1.72)]), (236, 233, 230)); t.trait([(0.62, 1.6), (0.82, 1.2), (0.66, 0.9), (0.86, 0.5)], (196, 193, 190), 0.03)
    elif s == 'or': [t.ell(0.7 + u, z, 0.17, 0.06, q) for u, z, q in ((-0.26, 0.4, OR), (0.24, 0.4, OR), (-0.26, 0.5, (250, 214, 120)), (0.24, 0.5, (250, 214, 120)), (0.0, 0.62, OR), (0.0, 0.72, (252, 222, 136)))]; t.ell(0.7, 1.24, 0.28, 0.28, OR); t.ell(0.7, 1.24, 0.22, 0.22, (250, 216, 126)); t.poly([(0.7 + (0.15 if k % 2 == 0 else 0.065) * math.sin(k * math.pi / 5), 1.24 + (0.15 if k % 2 == 0 else 0.065) * math.cos(k * math.pi / 5)) for k in range(10)], (196, 144, 60))
    elif s == 'volute': [t.trait([(0.4 + 0.2 * k, 0.2), (0.1 + 0.3 * k, 0.8), (1.1 - 0.2 * k, 1.1), (0.5 + 0.2 * k, 1.7)], q, 0.07) for k, q in enumerate(((90, 220, 214), (236, 120, 190), (150, 150, 250)))]
    else: t.rect(0.2, 1.2, 1.2, 1.5, IVOIRE); t.rect(0.2, 0.3, 1.2, 1.05, teinte(c, 1.3)); [t.rect(0.3, z, 0.3 + w, z + 0.05, IVOIRE) for z, w in ((0.85, 0.7), (0.7, 0.55), (0.55, 0.62))]; t.rect(0.32, 1.3, 1.08, 1.4, teinte(c, 0.7))
    return t


# ------------------------------------------------------------------ rues de gare (T557) : bazars, beignets, disques et livres, restauration, téléphones
GAI = [(238, 96, 72), (250, 200, 66), (70, 160, 168), (244, 160, 176), (96, 150, 92), (250, 246, 236), (92, 96, 168), (240, 138, 50)]


def piles(C, m):
    """Bazar : cageots de couleur empilés, tasses et bougies posées dessus."""
    t = Toile(1.4, 1.6); k = 0
    for x, w, n in ((0.03, 0.44, 3), (0.49, 0.42, 4), (0.93, 0.44, 2)):
        for j in range(n): z = 0.27 * j; c = C[(k * 3 + m) % len(C)]; k += 1; t.rect(x, z, x + w, z + 0.255, c, 0.015); t.rect(x + 0.03, z + 0.2, x + w - 0.03, z + 0.235, teinte(c, 0.72)); [t.ell(x + 0.07 + (w - 0.14) * q / 3, z + 0.1, 0.042, 0.055, teinte(C[(k + q) % len(C)], 0.96)) for q in range(4)]
        z = 0.27 * n; c = C[(k + m + 2) % len(C)]
        if n == 3: [(t.rect(x + 0.03 + 0.14 * q, z, x + 0.14 + 0.14 * q, z + 0.14, C[(q + m) % len(C)], 0.02), t.rect(x + 0.05 + 0.14 * q, z + 0.05, x + 0.12 + 0.14 * q, z + 0.09, BLANC)) for q in range(3)]
        elif n == 4: t.poly([(x + 0.06, z), (x + 0.36, z), (x + 0.4, z + 0.18), (x + 0.02, z + 0.18)], c); t.poly(courbe([(x + 0.04, z + 0.17), (x + 0.1, z + 0.42), (x + 0.32, z + 0.42), (x + 0.38, z + 0.17)]), teinte(c, 1.2)); t.ell(x + 0.21, z + 0.36, 0.035, 0.035, BLANC)
        else: [t.rect(x + 0.05 + 0.13 * q, z, x + 0.13 + 0.13 * q, z + 0.2 + 0.09 * (q % 2 + m % 2), GAI[(q + 5 + m) % 8], 0.01) for q in range(3)]
    return t


def papiers(C):
    """Boules, éventails et fleurs de papier plissé sur leur mât : décor de fête."""
    t = Toile(1.2, 2.0); t.rect(0.56, 0.0, 0.62, 1.7, BOIS); t.rect(0.3, 0.0, 0.88, 0.07, BOIS, 0.02)
    for (x, z, r), c in zip(((0.33, 1.5, 0.27), (0.86, 1.62, 0.29), (0.6, 1.08, 0.27), (0.9, 0.84, 0.23), (0.32, 0.66, 0.25)), C):
        t.ligne([(x, z), (0.59, z - 0.16)], BOIS, 0.03); t.ell(x, z, r, r, c); [t.poly([(x, z), (x + r * math.cos(a), z + r * math.sin(a)), (x + r * math.cos(a + 0.2), z + r * math.sin(a + 0.2))], teinte(c, 0.82 if q % 2 else 1.16)) for q in range(16) for a in (q * math.pi / 8,)]; t.ell(x, z, r * 0.24, r * 0.24, teinte(C[0], 1.3))
    return t


def anneau(t, x, z, r, pate, nappe, graines, k=0):
    """Un beignet vu de face, son glaçage à bord coulant, ses éclats de sucre."""
    t.ell(x, z, r, r, pate); t.poly([(x + r * (0.87 + 0.055 * math.sin(5 * a + k)) * math.cos(a), z + r * (0.87 + 0.055 * math.sin(5 * a + k)) * math.sin(a)) for a in (2 * math.pi * q / 40 for q in range(40))], nappe)
    q = random.Random(k)
    if graines: [t.ligne([(x + u * r * math.cos(a), z + u * r * math.sin(a)), (x + u * r * math.cos(a) + 0.09 * r * math.cos(b), z + u * r * math.sin(a) + 0.09 * r * math.sin(b))], graines[i % len(graines)], r * 0.05) for i in range(22) for a, u, b in ((i * 0.93, 0.44 + 0.34 * q.random(), 6.3 * q.random()),)]
    t.d.arc([*t.p(x - r * 0.72, z + r * 0.72), *t.p(x + r * 0.72, z - r * 0.72)], 200, 280, fill=teinte(nappe, 1.3), width=max(1, int(r * 0.07 * t.k))); t.ell(x, z, r * 0.36, r * 0.36, teinte(pate, 0.9)); t.ell(x, z, r * 0.29, r * 0.29, (52, 40, 36))


ROSE, CACAO, SUCRE, PATE = (246, 142, 172), (92, 50, 34), (250, 236, 214), (224, 160, 86)
SUCRES = [(250, 216, 80), (92, 180, 200), BLANC, (238, 92, 84), (128, 190, 110)]


def beignet(nappe, graines, k):
    """Beignet géant de vitrine, debout sur son pied."""
    t = Toile(1.2, 1.55); t.rect(0.3, 0.0, 0.9, 0.08, BLANC, 0.02); t.rect(0.54, 0.05, 0.66, 0.45, BLANC); anneau(t, 0.6, 0.94, 0.58, PATE, nappe, graines, k); return t


def plateaux():
    """Présentoir de beignets à trois étages."""
    t = Toile(1.15, 1.5); t.rect(0.54, 0.0, 0.61, 1.3, LAITON); t.ell(0.575, 1.36, 0.05, 0.05, LAITON); t.rect(0.02, 0.0, 1.13, 0.2, (30, 84, 58), 0.02); k = 0
    for z, n in ((0.2, 5), (0.62, 4), (1.02, 3)):
        l = 0.108 * n; t.rect(0.575 - l, z, 0.575 + l, z + 0.04, BLANC, 0.015)
        for i in range(n): x = 0.575 + (i - (n - 1) / 2) * 0.21; c = (ROSE, CACAO, SUCRE)[k % 3]; k += 1; anneau(t, x, z + 0.145, 0.103, PATE, c, SUCRES if k % 2 else None, k)
    return t


def livres(C, m):
    """Table de librairie : piles à plat, couvertures debout."""
    t = Toile(1.5, 1.35); t.rect(0.02, 0.0, 1.48, 0.46, (58, 50, 48), 0.01); t.rect(0.0, 0.43, 1.5, 0.49, (92, 78, 70), 0.01); r = random.Random(m)
    for i in range(4):
        x = 0.04 + 0.365 * i; n = 3 + (i * 3 + m) % 4
        for j in range(n): d = 0.02 * r.random(); z = 0.49 + 0.058 * j; t.rect(x + d, z, x + 0.32 + d, z + 0.053, C[(i * 2 + j + m) % len(C)]); t.rect(x + 0.27 + d, z + 0.01, x + 0.315 + d, z + 0.043, IVOIRE)
        z = 0.49 + 0.058 * n; c = C[(i * 3 + m + 1) % len(C)]; t.rect(x + 0.05, z, x + 0.28, z + 0.34, c, 0.005); t.rect(x + 0.08, z + 0.2, x + 0.25, z + 0.27, IVOIRE); t.ell(x + 0.165, z + 0.11, 0.05, 0.05, teinte(c, 1.5))
    return t


def casques(C):
    """Trois casques d'écoute sur leur buste, disques debout devant."""
    t = Toile(1.4, 1.5); t.rect(0.02, 0.0, 1.38, 0.42, (40, 40, 46), 0.01); t.rect(0.02, 0.38, 1.38, 0.43, (238, 170, 44))
    for x, c in zip((0.27, 0.7, 1.13), C): t.rect(x - 0.05, 0.42, x + 0.05, 0.72, (206, 202, 196)); t.ell(x, 0.96, 0.14, 0.2, (226, 222, 216)); t.d.arc([*t.p(x - 0.2, 1.24), *t.p(x + 0.2, 0.82)], 180, 360, fill=c, width=int(0.055 * t.k)); [t.rect(x + g * 0.19 - 0.05, 0.84, x + g * 0.19 + 0.05, 1.08, teinte(c, 1.25), 0.04) for g in (-1, 1)]
    for k, x in enumerate((0.1, 0.49, 0.92)): c = GAI[(k * 3) % 8]; t.rect(x, 0.42, x + 0.26, 0.68, c); t.ell(x + 0.13, 0.55, 0.1, 0.1, (32, 30, 34)); t.ell(x + 0.13, 0.55, 0.035, 0.035, teinte(c, 1.3))
    return t


def telephones():
    """Téléphones géants inclinés sur leurs socles blancs, écrans allumés sans dessin de marque."""
    t = Toile(1.4, 1.5)
    for (x, h), c in zip(((0.26, 0.5), (0.7, 0.72), (1.14, 0.42)), ((255, 140, 46), (92, 172, 210), (236, 110, 150))): socle(t, x - 0.22, x + 0.22, h, (232, 232, 230)); t.rect(x - 0.17, h, x + 0.17, h + 0.68, (30, 30, 34), 0.045); t.rect(x - 0.145, h + 0.03, x + 0.145, h + 0.65, c, 0.03); t.ell(x + 0.03, h + 0.24, 0.12, 0.12, teinte(c, 1.3)); t.rect(x - 0.1, h + 0.52, x + 0.1, h + 0.56, BLANC); [t.rect(x - 0.1 + 0.075 * q, h + 0.07, x - 0.05 + 0.075 * q, h + 0.12, BLANC, 0.01) for q in range(3)]
    return t


def hamburger():
    """Hamburger géant sur son socle, cornet de frites à côté."""
    t = Toile(1.9, 1.6); t.rect(0.02, 0.0, 1.88, 0.3, (70, 40, 30), 0.01); t.rect(0.0, 0.26, 1.9, 0.32, (196, 74, 52), 0.01); x = 0.68
    t.poly(courbe([(x - 0.6, 0.52), (x - 0.62, 0.3), (x + 0.62, 0.3), (x + 0.6, 0.52)]), (214, 142, 70)); t.rect(x - 0.6, 0.44, x + 0.6, 0.56, (224, 156, 82), 0.05); t.rect(x - 0.63, 0.55, x + 0.63, 0.72, (92, 50, 34), 0.07); t.poly([(x - 0.62, 0.74), (x + 0.62, 0.74), (x + 0.4, 0.62), (x + 0.2, 0.72), (x - 0.1, 0.58), (x - 0.34, 0.72)], (250, 190, 60)); t.rect(x - 0.6, 0.74, x + 0.6, 0.83, (206, 52, 44), 0.03)
    [t.ell(x - 0.56 + 0.16 * k, 0.86, 0.11, 0.06, (112, 172, 70) if k % 2 else (142, 196, 88)) for k in range(8)]; t.poly([(x - 0.62, 0.9)] + courbe([(x - 0.62, 0.9), (x - 0.6, 1.58), (x + 0.6, 1.58), (x + 0.62, 0.9)]) + [(x + 0.62, 0.9)], (222, 146, 70)); t.trait([(x - 0.48, 1.06), (x - 0.36, 1.3), (x - 0.1, 1.36)], (246, 190, 120), 0.05); r = random.Random(4); [t.ell(x - 0.42 + 0.84 * r.random(), 1.1 + 0.22 * r.random(), 0.028, 0.016, (250, 232, 190)) for _ in range(24)]
    for k in range(7): t.ligne([(1.44 + 0.055 * k, 0.6), (1.4 + 0.07 * k, 1.02 + 0.1 * (k * 3 % 4) / 3)], (250, 206, 96) if k % 2 else (240, 184, 72), 0.05)
    t.poly([(1.36, 0.82), (1.84, 0.82), (1.76, 0.32), (1.44, 0.32)], (196, 52, 40)); t.ell(1.6, 0.56, 0.1, 0.1, (250, 236, 210)); return t


def broche():
    """La broche verticale devant sa rôtissoire rouge, piments et tomates au comptoir."""
    t = Toile(1.4, 1.6); t.rect(0.02, 0.0, 1.38, 0.5, (150, 152, 154), 0.01); t.rect(0.0, 0.46, 1.4, 0.52, (206, 208, 208)); t.rect(0.72, 0.52, 1.32, 1.5, (70, 66, 66), 0.02); [t.rect(0.78, 0.6 + 0.22 * k, 1.26, 0.74 + 0.22 * k, (250, 112, 40), 0.03) for k in range(4)]
    t.rect(0.42, 0.5, 0.46, 1.56, (190, 190, 190)); t.poly(courbe([(0.3, 0.6), (0.06, 1.0), (0.1, 1.4), (0.24, 1.42)]) + courbe([(0.64, 1.42), (0.78, 1.4), (0.82, 1.0), (0.58, 0.6)]), (164, 92, 50)); [t.ligne([(0.18 + 0.02 * (k % 2), 0.72 + 0.095 * k), (0.68, 0.7 + 0.095 * k)], (208, 136, 78) if k % 2 else (126, 66, 38), 0.035) for k in range(8)]; [t.ell(0.12 + 0.12 * k, 0.56, 0.055, 0.05, ((206, 48, 40), (96, 150, 60))[k % 2]) for k in range(3)]; return t


def table(nappe, chaud):
    """Table dressée : nappe, verres, pot fleuri ou tarte sur sa planche, et une chaise cannée."""
    t = Toile(1.6, 1.4); t.rect(1.18, 0.0, 1.23, 0.95, (124, 78, 48)); t.rect(1.5, 0.0, 1.55, 0.46, (124, 78, 48)); t.rect(1.16, 0.43, 1.57, 0.49, (206, 170, 108), 0.02); t.rect(1.14, 0.52, 1.27, 1.0, (190, 62, 50), 0.04)
    t.rect(0.5, 0.0, 0.6, 0.7, (48, 46, 48)); t.rect(0.3, 0.0, 0.8, 0.05, (48, 46, 48), 0.02); t.poly([(0.06, 0.74), (1.06, 0.74), (1.0, 0.46), (0.84, 0.52), (0.66, 0.44), (0.44, 0.52), (0.24, 0.44), (0.12, 0.5)], nappe); t.rect(0.03, 0.72, 1.09, 0.77, teinte(nappe, 1.1), 0.02)
    for x in (0.18, 0.92): t.poly([(x - 0.055, 1.05), (x + 0.055, 1.05), (x + 0.035, 0.92), (x - 0.035, 0.92)], (150, 40, 56)); t.rect(x - 0.01, 0.77, x + 0.01, 0.93, (226, 232, 232)); t.rect(x - 0.05, 0.765, x + 0.05, 0.785, (226, 232, 232))
    if chaud: t.rect(0.3, 0.77, 0.82, 0.81, BOIS); t.ell(0.56, 0.85, 0.24, 0.055, (232, 180, 100)); [t.ell(0.42 + 0.07 * k, 0.875, 0.028, 0.02, (176, 84, 60)) for k in range(5)]
    else: t.rect(0.5, 0.77, 0.62, 0.93, (62, 98, 130), 0.02); [t.ell(0.56 + u, 1.02 + v, 0.065, 0.06, c) for u, v, c in ((-0.09, 0, (92, 132, 78)), (0.09, 0.01, (92, 132, 78)), (0, 0.09, (236, 110, 100)), (-0.05, 0.03, (250, 206, 90)), (0.06, 0.05, (240, 150, 160)))]
    return t


def brodequins(C):
    """Bottines à lacets sur trois caisses de bois."""
    t = Toile(1.4, 1.35)
    for x, h, c in zip((0.05, 0.5, 0.95), (0.42, 0.7, 0.3), C):
        t.rect(x, 0.0, x + 0.42, h, (150, 108, 70)); [t.rect(x, z, x + 0.42, z + 0.02, (108, 74, 48)) for z in (0.13, 0.27, 0.41, 0.55) if z < h]; u, z = x + 0.08, h
        t.poly([(u, z + 0.56), (u + 0.19, z + 0.56), (u + 0.18, z + 0.24), (u + 0.32, z + 0.16), (u + 0.33, z + 0.05), (u - 0.02, z + 0.05), (u - 0.02, z + 0.2)], c); t.rect(u - 0.03, z, u + 0.34, z + 0.06, teinte(c, 0.45), 0.01); t.ligne([(u - 0.01, z + 0.07), (u + 0.32, z + 0.07)], (246, 208, 84), 0.018); [t.ligne([(u + 0.12, z + 0.26 + 0.065 * k), (u + 0.18, z + 0.29 + 0.065 * k)], BLANC, 0.014) for k in range(4)]
    return t


def guichet(c):
    """Borne d'une banque, écran allumé ; à côté, un cadre au graphique qui monte."""
    t = Toile(1.4, 1.75); t.rect(0.04, 0.0, 0.6, 1.5, (206, 208, 210), 0.03); t.rect(0.04, 1.3, 0.6, 1.5, c, 0.03); t.rect(0.12, 0.86, 0.52, 1.2, (40, 74, 110), 0.01); t.rect(0.16, 1.04, 0.42, 1.09, BLANC); t.rect(0.16, 0.94, 0.34, 0.98, (160, 200, 226)); t.rect(0.16, 0.66, 0.48, 0.76, (96, 98, 102), 0.01); t.rect(0.2, 0.5, 0.44, 0.54, (40, 40, 44))
    t.rect(0.6, 0.0, 0.8, 0.05, (150, 150, 150)); t.rect(0.78, 0.0, 0.84, 1.7, (120, 122, 126)); t.rect(0.76, 0.5, 1.38, 1.72, BLANC, 0.01); t.rect(0.81, 0.55, 1.33, 1.67, teinte(c, 0.95)); [t.rect(0.87 + 0.11 * k, 0.66, 0.95 + 0.11 * k, 0.8 + 0.13 * k, IVOIRE) for k in range(4)]; t.rect(0.87, 1.46, 1.27, 1.54, IVOIRE); return t


def guirlande():
    """Fleurs géantes de papier et leurs feuilles, en arc : l'entrée du passage."""
    t = SI.Toile(5.0, 2.1, 34); r = random.Random(9); arc = lambda a, k=1.0: (2.5 + 2.2 * k * math.cos(a), 0.05 + 1.75 * k * math.sin(a))
    for i in range(34): a = math.pi * (i + 0.5) / 34; x, z = arc(a, 0.86 + 0.12 * r.random()); b = 6.3 * r.random(); u, v = math.cos(b), math.sin(b); t.poly(courbe([(x, z), (x + 0.2 * u - 0.16 * v, z + 0.2 * v + 0.16 * u), (x + 0.46 * u, z + 0.46 * v)]) + courbe([(x + 0.46 * u, z + 0.46 * v), (x + 0.2 * u + 0.16 * v, z + 0.2 * v - 0.16 * u), (x, z)]), ((58, 132, 74), (96, 170, 84), (40, 118, 112))[i % 3])
    for i in range(15):
        a = math.pi * (i + 0.5) / 15; x, z = arc(a, 0.92 + 0.07 * (-1) ** i); q = 0.27 + 0.08 * (i * 3 % 4) / 3; c = ((236, 84, 130), (250, 196, 60), (146, 92, 190), (244, 122, 56), (250, 150, 180), (70, 150, 200))[i % 6]
        for k in range(7): b = 2 * math.pi * k / 7 + i; t.ell(x + q * 0.62 * math.cos(b), z + q * 0.62 * math.sin(b), q * 0.42, q * 0.42, teinte(c, 0.88 if k % 2 else 1.06))
        t.ell(x, z, q * 0.38, q * 0.38, (252, 226, 110) if i % 6 != 1 else (150, 84, 50))
    return t


B, K, R, V, J, O_ = (46, 62, 108), (40, 38, 44), (188, 48, 52), (64, 104, 84), (240, 194, 74), (232, 120, 50)
# ------------------------------------------------------------------ B980 : métiers de quartier (fleuriste, primeur, épicerie, caviste, laverie, animalerie, voyages, motos, agences, clefs, outils, billard)
FEUILLE, ZINC, PNEU, ACIER = (74, 122, 72), (168, 174, 176), (34, 34, 38), (190, 192, 196)


def bouquet(t, x, z, r, c, coeur):
    t.ell(x, z - r * 0.1, r * 1.12, r, FEUILLE); [t.poly([(x + r * 0.5 * s, z - r * 0.5), (x + r * 1.5 * s, z - r * 0.2), (x + r * 0.9 * s, z - r * 0.9)], teinte(FEUILLE, 0.8)) for s in (-1, 1)]
    for k in range(7): u, v = (x, z) if k == 6 else (x + r * 0.66 * math.cos(k * 1.047 + 0.4), z + r * 0.6 * math.sin(k * 1.047 + 0.4)); t.ell(u, v, r * 0.36, r * 0.36, teinte(c, 0.9 + 0.1 * (k % 3))); t.ell(u, v, r * 0.13, r * 0.13, coeur)


def bouquets(C):
    """Seaux de zinc sur deux gradins, un bouquet rond par seau : fleuristes."""
    t = Toile(1.3, 1.5); t.rect(0.02, 0.0, 1.28, 0.1, (96, 70, 50), 0.01); t.rect(0.3, 0.1, 1.28, 0.5, (120, 88, 60), 0.01)
    for k, (x, z) in enumerate(((0.5, 0.5), (0.82, 0.5), (1.12, 0.5), (0.18, 0.1), (0.52, 0.1), (0.88, 0.1))):
        t.poly([(x - 0.1, z), (x + 0.1, z), (x + 0.13, z + 0.3), (x - 0.13, z + 0.3)], ZINC); t.rect(x - 0.14, z + 0.27, x + 0.14, z + 0.31, teinte(ZINC, 1.2)); t.ligne([(x - 0.06, z + 0.04), (x - 0.08, z + 0.25)], teinte(ZINC, 1.25), 0.02)
        bouquet(t, x, z + 0.52, 0.19 if k < 3 else 0.17, C[k % len(C)], C[(k + 2) % len(C)])
    return t


def plantes():
    """Grande plante verte à larges feuilles dans son pot de terre, une orchidée sur un tabouret."""
    t = Toile(1.0, 1.7); t.rect(0.02, 0.0, 0.98, 0.08, (96, 70, 50), 0.01); F = ((0.17, 0.95, 0.14, 0.2), (0.4, 1.22, 0.17, 0.24), (0.6, 0.92, 0.14, 0.2), (0.28, 1.5, 0.13, 0.17), (0.56, 1.46, 0.12, 0.17), (0.38, 0.8, 0.13, 0.16))
    for k, (x, z, rx, rz) in enumerate(F): t.ligne([(0.36, 0.46), (x, z)], teinte(FEUILLE, 0.7), 0.03)
    for k, (x, z, rx, rz) in enumerate(F): c = teinte(FEUILLE, 0.78 + 0.12 * (k % 3)); t.ell(x, z, rx, rz, c); t.ligne([(x, z - rz * 0.8), (x, z + rz * 0.8)], teinte(c, 1.3), 0.016)
    t.poly([(0.2, 0.08), (0.52, 0.08), (0.58, 0.46), (0.14, 0.46)], (196, 110, 72)); t.rect(0.12, 0.42, 0.6, 0.5, (214, 128, 86), 0.01)
    t.rect(0.66, 0.08, 0.96, 0.5, BOIS, 0.01); t.rect(0.64, 0.46, 0.98, 0.52, teinte(BOIS, 1.15), 0.01); t.rect(0.73, 0.52, 0.89, 0.68, BLANC, 0.02); t.ligne([(0.81, 0.68), (0.84, 1.0), (0.9, 1.14)], teinte(FEUILLE, 0.8), 0.022)
    [t.ell(x, z, 0.085, 0.045, FEUILLE) for x, z in ((0.74, 0.72), (0.89, 0.72))]; [t.ell(x, z, 0.06, 0.06, c) for x, z, c in ((0.79, 0.92, (236, 150, 190)), (0.88, 1.02, (246, 196, 220)), (0.92, 1.15, (236, 150, 190)))]
    return t


def etal(C):
    """Étal en gradin, neuf cagettes, un fruit ou un légume par cagette : primeurs, épiceries."""
    t = Toile(1.5, 1.25); t.rect(0.02, 0.0, 1.48, 1.17, (70, 52, 40), 0.02)
    for j in (2, 1, 0):
        for i in range(3):
            x, z = 0.05 + 0.48 * i, 0.14 + 0.34 * j; c = C[(i + j * 3) % len(C)]
            for k in range(11): t.ell(x + 0.05 + 0.07 * (k % 6) + (0.035 if k > 5 else 0), z + 0.21 + (0.065 if k > 5 else 0), 0.047, 0.047, teinte(c, 0.86 + 0.08 * (k % 3)))
            t.rect(x, z, x + 0.44, z + 0.2, (206, 168, 116), 0.01); t.rect(x, z + 0.08, x + 0.44, z + 0.11, (150, 112, 72))
    return t


def bouteille(t, x, z, h, c, cap=LAITON):
    t.rect(x - 0.045, z, x + 0.045, z + h * 0.62, c, 0.015); t.poly([(x - 0.045, z + h * 0.6), (x + 0.045, z + h * 0.6), (x + 0.017, z + h * 0.76), (x - 0.017, z + h * 0.76)], c); t.rect(x - 0.017, z + h * 0.74, x + 0.017, z + h, c); t.rect(x - 0.02, z + h * 0.9, x + 0.02, z + h, cap); t.rect(x - 0.037, z + h * 0.18, x + 0.037, z + h * 0.44, IVOIRE)


def cabas():
    """Panier d'osier garni (baguette, poireau, bouteille, pommes) et pyramide de conserves : épiceries, supérettes."""
    t = Toile(1.05, 1.2); t.rect(0.02, 0.0, 1.03, 0.08, (104, 78, 56), 0.01); o = (190, 150, 96)
    t.trait([(0.08, 0.46), (0.3, 0.9), (0.54, 0.46)], teinte(o, 0.75), 0.035); t.ligne([(0.4, 0.4), (0.56, 1.1)], (214, 150, 82), 0.09); [t.ligne([(0.4 + 0.045 * k, 0.6 + 0.19 * k), (0.47 + 0.045 * k, 0.62 + 0.19 * k)], (244, 206, 150), 0.02) for k in range(3)]
    t.ligne([(0.2, 0.44), (0.15, 0.78)], (236, 236, 214), 0.05); t.ligne([(0.15, 0.78), (0.1, 1.0)], FEUILLE, 0.06); bouteille(t, 0.31, 0.42, 0.46, (44, 70, 50)); [t.ell(x, 0.5, 0.06, 0.06, c) for x, c in ((0.12, (206, 52, 46)), (0.49, (230, 150, 50)))]
    t.poly([(0.07, 0.08), (0.55, 0.08), (0.62, 0.48), (0.0, 0.48)], o); [t.rect(0.02, 0.16 + 0.1 * k, 0.6, 0.18 + 0.1 * k, teinte(o, 0.78)) for k in range(3)]; t.rect(0.0, 0.44, 0.62, 0.5, teinte(o, 1.15), 0.02)
    for k, (x, z) in enumerate(((0.7, 0.08), (0.82, 0.08), (0.94, 0.08), (0.76, 0.25), (0.88, 0.25), (0.82, 0.42))): c = ((206, 60, 50), (56, 110, 160), (240, 190, 70))[k % 3]; t.rect(x - 0.055, z, x + 0.055, z + 0.16, c, 0.01); t.rect(x - 0.055, z + 0.05, x + 0.055, z + 0.11, IVOIRE); t.rect(x - 0.057, z + 0.145, x + 0.057, z + 0.17, ZINC)
    return t


VINS = [(44, 66, 48), (78, 26, 38), (36, 40, 38), (150, 108, 52)]


def tonneau():
    """Tonneau debout, trois bouteilles dessus, une caisse de bois et un magnum : cavistes."""
    t = Toile(1.2, 1.5); t.rect(0.02, 0.0, 1.18, 0.08, (70, 52, 40), 0.01); b = (156, 108, 66)
    t.rect(0.1, 0.08, 0.64, 0.9, b, 0.1); t.ell(0.37, 0.49, 0.31, 0.4, b); [t.ligne([(0.37 + d, 0.12), (0.37 + d * 1.25, 0.49), (0.37 + d, 0.86)], teinte(b, 0.8), 0.014) for d in (-0.16, -0.05, 0.06, 0.17)]
    [t.rect(0.37 - w, z, 0.37 + w, z + 0.05, (62, 58, 60)) for z, w in ((0.16, 0.28), (0.47, 0.31), (0.78, 0.28))]; t.rect(0.08, 0.88, 0.66, 0.93, teinte(b, 1.2), 0.01)
    [bouteille(t, x, 0.93, h, c, cap) for x, h, c, cap in ((0.22, 0.42, VINS[0], (170, 40, 48)), (0.37, 0.46, VINS[1], LAITON), (0.52, 0.42, VINS[2], IVOIRE))]
    t.rect(0.7, 0.08, 1.16, 0.44, (212, 176, 124), 0.01); [t.rect(0.7, z, 1.16, z + 0.02, (170, 132, 86)) for z in (0.2, 0.32)]; t.rect(0.86, 0.22, 1.0, 0.3, (120, 60, 50)); bouteille(t, 0.82, 0.44, 0.44, VINS[3], (60, 90, 60)); bouteille(t, 1.02, 0.44, 0.62, VINS[1], (26, 26, 28))
    return t


def casier():
    """Casier à bouteilles couchées, les capsules vers la rue : cavistes."""
    t = Toile(1.2, 1.4); t.rect(0.02, 0.0, 1.18, 1.36, (120, 82, 54), 0.01); t.rect(0.07, 0.07, 1.13, 1.31, (52, 36, 28))
    for j in range(9):
        for i in range(8 - j % 2): x, z = 0.15 + 0.129 * i + 0.064 * (j % 2), 0.16 + 0.132 * j; t.ell(x, z, 0.058, 0.058, VINS[(i * 3 + j) % 3]); t.ell(x, z, 0.026, 0.026, ((170, 40, 48), LAITON, IVOIRE, (60, 100, 66))[(i + j * 2) % 4])
    [t.rect(0.59, 0.07, 0.61, 1.31, (120, 82, 54)), t.rect(0.07, 0.68, 1.13, 0.7, (120, 82, 54))]
    return t


def linge():
    """Panier de linge qui déborde et pile de serviettes pliées : laveries, pressings."""
    t = Toile(1.0, 1.05); t.rect(0.02, 0.0, 0.98, 0.08, (150, 156, 162), 0.01); p = (70, 124, 184)
    [t.ell(x, z, 0.13, 0.1, c) for x, z, c in ((0.16, 0.6, BLANC), (0.34, 0.66, (236, 120, 110)), (0.5, 0.6, (250, 214, 110)), (0.26, 0.74, (120, 190, 170)), (0.42, 0.76, BLANC))]; t.ligne([(0.5, 0.62), (0.62, 0.42), (0.6, 0.26)], (236, 120, 110), 0.07)
    t.poly([(0.08, 0.08), (0.52, 0.08), (0.6, 0.58), (0.0, 0.58)], p); [t.rect(0.1 + 0.09 * k, 0.16, 0.13 + 0.09 * k, 0.48, teinte(p, 0.7)) for k in range(5)]; t.rect(0.0, 0.54, 0.6, 0.6, teinte(p, 1.25), 0.02)
    t.rect(0.66, 0.08, 0.96, 0.44, BLANC, 0.01); t.rect(0.64, 0.42, 0.98, 0.47, (206, 210, 214), 0.01); [t.rect(0.67, 0.47 + 0.085 * k, 0.95, 0.545 + 0.085 * k, c, 0.03) for k, c in enumerate(((250, 246, 236), (120, 170, 210), (250, 214, 110), (236, 150, 160), (250, 246, 236), (120, 190, 170)))]
    return t


def aquarium():
    """Aquarium sur son meuble : poissons, plantes, gravier. Animaleries."""
    t = Toile(1.2, 1.4); t.rect(0.06, 0.0, 1.14, 0.6, (70, 52, 44), 0.01); t.rect(0.12, 0.08, 0.58, 0.52, (92, 70, 58)); t.rect(0.62, 0.08, 1.08, 0.52, (92, 70, 58)); t.rect(0.03, 0.58, 1.17, 1.36, (34, 34, 38), 0.02); t.rect(0.07, 0.62, 1.13, 1.26, (84, 168, 204)); t.rect(0.07, 1.12, 1.13, 1.26, (140, 204, 226)); t.rect(0.07, 0.62, 1.13, 0.72, (222, 196, 142))
    [t.trait([(x, 0.7), (x + 0.04 * s, 0.86), (x - 0.03 * s, 1.0), (x + 0.02 * s, h)], (56, 130, 80), 0.03) for x, s, h in ((0.18, 1, 1.12), (0.26, -1, 1.02), (0.9, 1, 1.16), (1.02, -1, 1.0), (0.6, 1, 0.94))]
    for x, z, c, s, k in ((0.4, 1.02, (244, 130, 40), 1, 1.0), (0.74, 0.9, (250, 214, 70), -1, 0.8), (0.52, 0.82, (232, 70, 60), 1, 0.7), (0.86, 1.1, (250, 246, 236), -1, 0.7), (0.3, 0.86, (244, 130, 40), -1, 0.6)): t.poly([(x - 0.07 * s * k, z), (x - 0.16 * s * k, z + 0.06 * k), (x - 0.16 * s * k, z - 0.06 * k)], teinte(c, 0.85)); t.ell(x, z, 0.1 * k, 0.06 * k, c); t.ell(x + 0.055 * s * k, z + 0.012, 0.012, 0.012, ENCRE)
    [t.ell(x, z, 0.014, 0.014, (226, 244, 250)) for x, z in ((0.66, 0.84), (0.67, 0.96), (0.65, 1.06))]
    return t


def arbre_chat():
    """Arbre à chat, un chat noir assis dessus, une balle qui pend."""
    t = Toile(0.95, 1.72); f = (206, 186, 150); t.rect(0.04, 0.0, 0.91, 0.08, f, 0.01); t.rect(0.4, 0.08, 0.52, 1.22, (184, 150, 104)); [t.rect(0.4, 0.14 + 0.07 * k, 0.52, 0.16 + 0.07 * k, (150, 118, 78)) for k in range(15)]
    t.rect(0.5, 0.08, 0.9, 0.5, f, 0.02); t.ell(0.7, 0.28, 0.12, 0.13, (60, 50, 44)); t.rect(0.08, 0.62, 0.62, 0.7, f, 0.02); t.rect(0.22, 1.2, 0.88, 1.28, f, 0.02); t.ligne([(0.16, 0.62), (0.16, 0.44)], (150, 118, 78), 0.014); t.ell(0.16, 0.4, 0.05, 0.05, (222, 70, 60))
    n = (44, 42, 48); t.trait([(0.66, 1.34), (0.82, 1.26), (0.84, 1.06), (0.78, 0.96)], n, 0.04); t.ell(0.55, 1.42, 0.15, 0.17, n); t.ell(0.56, 1.6, 0.09, 0.08, n); [t.poly([(0.56 + s * 0.085, 1.61), (0.56 + s * 0.07, 1.71), (0.56 + s * 0.015, 1.66)], n) for s in (-1, 1)]; [t.ell(0.56 + s * 0.035, 1.61, 0.014, 0.014, (240, 206, 80)) for s in (-1, 1)]
    return t


def valises():
    """Trois valises en pile, un globe dessus : agences de voyages."""
    t = Toile(1.1, 1.52); t.rect(0.02, 0.0, 1.08, 0.08, (104, 78, 56), 0.01)
    for x0, x1, z0, z1, c in ((0.08, 1.02, 0.08, 0.58, (196, 84, 54)), (0.16, 0.94, 0.58, 0.94, (52, 96, 120)), (0.26, 0.82, 0.94, 1.16, (222, 176, 84))):
        t.rect(x0, z0, x1, z1, c, 0.05); [t.rect(x, z0, x + 0.05, z1, teinte(c, 0.62)) for x in (x0 + 0.14, x1 - 0.19)]; t.rect((x0 + x1) / 2 - 0.09, z1 - 0.08, (x0 + x1) / 2 + 0.09, z1 - 0.035, teinte(c, 0.5), 0.02); [t.rect(x, z0, x + 0.07, z0 + 0.07, LAITON) for x in (x0, x1 - 0.07)]
    t.rect(0.5, 1.16, 0.58, 1.22, LAITON); t.ell(0.54, 1.36, 0.15, 0.15, (70, 150, 200)); [t.ell(0.54 + x, 1.36 + z, rx, rz, (110, 170, 96)) for x, z, rx, rz in ((-0.05, 0.05, 0.06, 0.07), (0.06, -0.03, 0.05, 0.08), (-0.03, -0.09, 0.04, 0.03))]; t.d.arc([*t.p(0.37, 1.53), *t.p(0.71, 1.19)], 300, 110, fill=LAITON, width=int(0.02 * t.k))
    return t


def plage():
    """Affiche sur chevalet, sans un mot : ciel, soleil, mer, palmier."""
    t = Toile(0.95, 1.5); [t.ligne([(x, 0.0), (0.475 + (x - 0.475) * 0.5, 0.5)], BOIS, 0.04) for x in (0.12, 0.83)]; t.rect(0.04, 0.4, 0.91, 1.48, BLANC, 0.01); t.rect(0.09, 0.45, 0.86, 1.43, (120, 198, 234)); t.ell(0.66, 1.2, 0.11, 0.11, (252, 222, 100)); t.rect(0.09, 0.72, 0.86, 0.92, (40, 134, 176)); t.poly([(0.09, 0.45), (0.86, 0.45), (0.86, 0.66), (0.5, 0.78), (0.09, 0.74)], (240, 216, 164))
    t.trait([(0.3, 0.6), (0.33, 0.9), (0.4, 1.14)], (140, 100, 64), 0.035); [t.trait([(0.4, 1.14), (0.4 + dx * 0.55, 1.14 + dz + 0.07), (0.4 + dx, 1.14 + dz)], FEUILLE, 0.035) for dx, dz in ((-0.24, -0.05), (-0.18, 0.12), (0.02, 0.2), (0.2, 0.1), (0.24, -0.07))]
    return t


def moto(c):
    """Moto de profil : deux roues, réservoir de couleur, selle, fourche, phare."""
    t = Toile(2.0, 1.16); [(t.ell(x, 0.34, 0.33, 0.33, PNEU), t.ell(x, 0.34, 0.24, 0.24, ACIER), t.ell(x, 0.34, 0.2, 0.2, (58, 58, 64)), t.ell(x, 0.34, 0.06, 0.06, ACIER)) for x in (0.36, 1.62)]
    t.ligne([(0.36, 0.34), (0.98, 0.42)], (58, 58, 64), 0.06); t.ligne([(1.62, 0.34), (1.4, 0.98)], ACIER, 0.05); t.poly([(0.72, 0.26), (1.22, 0.26), (1.32, 0.64), (0.78, 0.68)], (72, 74, 80)); [t.ligne([(0.86 + 0.1 * k, 0.34), (0.9 + 0.1 * k, 0.6)], (120, 122, 128), 0.022) for k in range(4)]
    t.ligne([(1.14, 0.3), (0.72, 0.24), (0.16, 0.38)], (206, 206, 210), 0.065); t.poly([(0.84, 0.66), (1.3, 0.7), (1.4, 0.86), (1.2, 0.97), (0.9, 0.9)], c); t.ligne([(0.98, 0.86), (1.2, 0.9)], teinte(c, 1.4), 0.025); t.poly([(0.4, 0.74), (0.92, 0.7), (0.94, 0.85), (0.5, 0.88), (0.36, 0.84)], (40, 38, 40)); t.poly([(0.16, 0.7), (0.48, 0.72), (0.46, 0.84), (0.26, 0.86)], c)
    t.trait([(1.32, 0.6), (1.6, 0.74), (1.88, 0.6)], c, 0.055); t.ligne([(1.4, 0.98), (1.28, 1.08)], (40, 38, 40), 0.04); t.ell(1.25, 1.1, 0.05, 0.04, (40, 38, 40)); t.ell(1.5, 0.9, 0.1, 0.11, (40, 38, 40)); t.ell(1.52, 0.9, 0.07, 0.085, (244, 238, 212))
    return t


def annonces(C, fiches):
    """Panneau lumineux sur pieds, douze annonces sans un mot : une vue de couleur et deux lignes (agences), ou des fiches à bandeau (emploi)."""
    t = Toile(1.3, 1.75); [t.rect(x, 0.0, x + 0.06, 0.2, (60, 62, 68)) for x in (0.2, 1.04)]; t.rect(0.04, 0.12, 1.26, 1.73, (60, 62, 68), 0.02); t.rect(0.07, 0.15, 1.23, 1.7, (236, 238, 240))
    for j in range(4):
        for i in range(3):
            x, z = 0.13 + 0.37 * i, 0.21 + 0.375 * j; c = C[(i + j * 2) % len(C)]; t.rect(x, z, x + 0.3, z + 0.32, BLANC); t.rect(x, z, x + 0.3, z + 0.32, None) if False else None
            if fiches: t.rect(x, z + 0.25, x + 0.3, z + 0.32, c); [t.rect(x + 0.03, z + 0.05 + 0.05 * k, x + (0.27 if k % 2 else 0.2), z + 0.07 + 0.05 * k, (120, 124, 132)) for k in range(4)]
            else: t.rect(x + 0.02, z + 0.12, x + 0.28, z + 0.3, c); t.poly([(x + 0.02, z + 0.12), (x + 0.28, z + 0.12), (x + 0.28, z + 0.17), (x + 0.16, z + 0.22), (x + 0.02, z + 0.16)], teinte(c, 0.6)); [t.rect(x + 0.03, z + 0.03 + 0.04 * k, x + (0.26 if k else 0.16), z + 0.05 + 0.04 * k, (120, 124, 132)) for k in range(2)]
    return t


def bureau():
    """Bureau d'accueil : écran, dossier de fauteuil, plante, classeurs."""
    t = Toile(1.5, 1.28); t.rect(0.3, 0.7, 0.64, 1.2, (56, 88, 132), 0.08); t.rect(0.1, 0.0, 1.4, 0.72, (232, 230, 224), 0.01); t.rect(0.1, 0.0, 1.4, 0.08, (150, 150, 156)); t.rect(0.2, 0.3, 1.3, 0.34, (206, 204, 198)); t.rect(0.04, 0.7, 1.46, 0.77, (196, 160, 118), 0.01)
    t.rect(1.0, 0.77, 1.08, 0.86, (44, 46, 52)); t.rect(0.8, 0.84, 1.28, 1.16, (44, 46, 52), 0.02); t.rect(0.83, 0.87, 1.25, 1.13, (150, 190, 226)); [t.rect(0.86, 0.92 + 0.06 * k, 1.1 + 0.03 * k, 0.94 + 0.06 * k, BLANC) for k in range(3)]
    t.rect(0.12, 0.77, 0.26, 0.9, (196, 110, 72), 0.01); [t.ell(x, z, 0.06, 0.1, teinte(FEUILLE, k)) for x, z, k in ((0.13, 1.0, 0.9), (0.25, 1.02, 1.05), (0.19, 1.12, 0.8))]; [t.rect(0.68 + 0.035 * k, 0.77, 0.71 + 0.035 * k, 0.99, c) for k, c in enumerate(((206, 60, 50), (56, 110, 160), (240, 190, 70)))]
    return t


def clefs():
    """Grande clef de laiton sur un panneau, des clefs brutes pendues dessous, deux cadenas : serruriers, cordonniers."""
    t = Toile(1.2, 1.55); r = (128, 36, 40); [t.rect(x, 0.0, x + 0.06, 0.14, (60, 56, 56)) for x in (0.18, 0.96)]; t.rect(0.04, 0.1, 1.16, 1.52, r, 0.02); t.ell(0.34, 1.14, 0.2, 0.2, LAITON); t.ell(0.34, 1.14, 0.1, 0.1, r); t.ligne([(0.47, 1.01), (0.98, 0.5)], LAITON, 0.075); [t.ligne([(x, z), (x + 0.11, z + 0.11)], LAITON, 0.065) for x, z in ((0.86, 0.5), (0.74, 0.62))]
    for k in range(9): x = 0.14 + 0.115 * k; t.rect(x - 0.008, 0.3, x + 0.008, 0.42, ACIER); t.ell(x, 0.28, 0.035, 0.035, ACIER if k % 3 else LAITON); t.rect(x - 0.015, 0.14, x + 0.015, 0.26, ACIER if k % 3 else LAITON)
    for x, z in ((0.84, 1.2), (1.02, 1.02)): t.d.arc([*t.p(x - 0.05, z + 0.17), *t.p(x + 0.05, z + 0.05)], 180, 360, fill=ACIER, width=int(0.022 * t.k)); t.rect(x - 0.075, z - 0.04, x + 0.075, z + 0.11, LAITON, 0.015); t.ell(x, z + 0.04, 0.016, 0.016, ENCRE)
    return t


def outils():
    """Panneau d'outils (marteau, scie, truelle, clef plate, tournevis) et pots de peinture : quincailleries, plombiers."""
    t = Toile(1.3, 1.6); t.rect(0.04, 0.0, 1.26, 1.57, (206, 186, 150), 0.01); t.rect(0.04, 0.0, 1.26, 0.06, (120, 90, 62)); a = (150, 154, 160)
    t.ligne([(0.22, 0.86), (0.22, 1.4)], BOIS, 0.055); t.rect(0.09, 1.36, 0.42, 1.47, (70, 72, 78), 0.01); t.poly([(0.56, 1.46), (1.18, 1.36), (1.18, 1.24), (0.56, 1.26)], a); t.ell(0.56, 1.36, 0.11, 0.13, (196, 84, 50)); t.ell(0.55, 1.36, 0.045, 0.06, (206, 186, 150))
    t.poly([(0.5, 0.74), (0.68, 0.98), (0.86, 0.74), (0.68, 0.68)], a); t.ligne([(0.68, 0.98), (0.68, 1.1)], a, 0.03); t.ligne([(0.68, 1.08), (0.84, 1.14)], BOIS, 0.055); t.ligne([(1.0, 0.76), (1.12, 1.12)], a, 0.05); t.ell(1.13, 1.14, 0.07, 0.07, a); t.ell(1.15, 1.18, 0.03, 0.03, (206, 186, 150))
    for k, c in enumerate(((206, 52, 46), (240, 190, 60), (52, 104, 168))): x = 0.3 + 0.07 * k; t.rect(x - 0.02, 0.98 - 0.0, x + 0.02, 1.14, c, 0.01); t.rect(x - 0.008, 0.78, x + 0.008, 0.98, a)
    t.rect(0.04, 0.5, 1.26, 0.55, (120, 90, 62))
    for k, c in enumerate(((236, 232, 222), (70, 130, 170), (214, 96, 60), (120, 160, 110))): x = 0.2 + 0.3 * k; t.rect(x - 0.11, 0.06 if k % 2 else 0.55, x + 0.11, (0.06 if k % 2 else 0.55) + 0.26, ZINC, 0.01); t.rect(x - 0.11, (0.06 if k % 2 else 0.55) + 0.07, x + 0.11, (0.06 if k % 2 else 0.55) + 0.2, c); t.rect(x - 0.12, (0.06 if k % 2 else 0.55) + 0.25, x + 0.12, (0.06 if k % 2 else 0.55) + 0.28, teinte(ZINC, 0.8))
    return t


def billard():
    """Table de billard vue de trois quarts : tapis vert, boules en triangle, queue posée."""
    t = Toile(1.9, 1.02); b = (120, 70, 44); [t.rect(x, 0.0, x + 0.16, 0.56, teinte(b, 0.8), 0.02) for x in (0.14, 1.6)]; t.rect(0.04, 0.5, 1.86, 0.74, b, 0.02); t.poly([(0.04, 0.72), (1.86, 0.72), (1.62, 0.99), (0.28, 0.99)], teinte(b, 1.2)); t.poly([(0.14, 0.74), (1.76, 0.74), (1.56, 0.96), (0.34, 0.96)], (40, 132, 92))
    [t.ell(x, z, 0.04, 0.025, (30, 26, 26)) for x, z in ((0.15, 0.75), (1.75, 0.75), (0.95, 0.745), (0.35, 0.95), (1.55, 0.95), (0.95, 0.955))]; t.ell(0.56, 0.83, 0.03, 0.026, BLANC)
    [t.ell(1.2 + 0.055 * i + 0.0 * j, 0.85 + 0.05 * (j - i / 2), 0.028, 0.024, ((206, 52, 46), (240, 190, 60), (52, 104, 168), (30, 26, 26), (120, 60, 130), (230, 120, 50))[(i + j) % 6]) for i in range(3) for j in range(i + 1)]; t.ligne([(0.4, 0.9), (1.0, 0.8)], (226, 196, 140), 0.018)
    return t


def damier():
    """Grand échiquier de bois debout sur sa tablette, ses pions, un roi et une dame, deux dés (B961) : magasins de jeux."""
    t = Toile(1.25, 1.5); n, i = (58, 38, 30), (240, 226, 196); t.rect(0.04, 0.0, 1.21, 0.3, (128, 36, 40), 0.01); t.rect(0.02, 0.28, 1.23, 0.34, BOIS, 0.01); t.rect(0.15, 0.36, 1.1, 1.48, (110, 68, 42), 0.02)
    [t.rect(0.2 + 0.10625 * a, 0.56 + 0.10625 * b, 0.30625 + 0.10625 * a, 0.66625 + 0.10625 * b, i if (a + b) % 2 else n) for a in range(8) for b in range(8)]
    def pion(x, h, c, tete): t.poly([(x - 0.06, 0.34), (x + 0.06, 0.34), (x + 0.022, 0.34 + 0.7 * h), (x - 0.022, 0.34 + 0.7 * h)], c); t.rect(x - 0.065, 0.34, x + 0.065, 0.375, c); t.ell(x, 0.34 + 0.8 * h, 0.036, 0.036, tete)
    for x, h, c in ((0.24, 0.34, i), (0.4, 0.24, i), (0.54, 0.24, i), (0.86, 0.24, n), (1.0, 0.36, n)): pion(x, h, c, c if h < 0.3 else LAITON)
    for x, c in ((0.65, (206, 52, 46)), (0.74, BLANC)): t.rect(x - 0.04, 0.34, x + 0.04, 0.42, c, 0.008); [t.ell(x + u, 0.38 + v, 0.008, 0.008, BLANC if x < 0.7 else ENCRE) for u, v in ((-0.02, -0.02), (0.0, 0.0), (0.02, 0.02))]
    return t


def jeux():
    """Pile de boîtes de jeux de société, chacune son motif (cases, disque, losange), sans un mot (B961)."""
    t = Toile(1.3, 1.35); z = 0.0
    for k, (c, d, l) in enumerate((((40, 84, 140), (244, 206, 84), 1.2), ((196, 52, 46), BLANC, 1.1), ((52, 128, 92), (246, 226, 170), 1.14), ((236, 170, 60), (120, 44, 60), 0.94))):
        x = 0.05 + 0.04 * (k % 3); h = 0.17; t.rect(x, z, x + l, z + h, c, 0.008); t.rect(x, z, x + l, z + 0.03, teinte(c, 0.7)); [t.rect(x + 0.1 + 0.09 * i, z + 0.06, x + 0.16 + 0.09 * i, z + 0.13, d if i % 2 else teinte(c, 1.35)) for i in range(4 + k % 3)]; t.ell(x + l - 0.16, z + 0.095, 0.05, 0.05, d); z += h + 0.004
    t.rect(0.3, z, 0.94, z + 0.62, (92, 52, 110), 0.01); t.rect(0.34, z + 0.04, 0.9, z + 0.58, (246, 226, 170)); t.poly([(0.62, z + 0.1), (0.84, z + 0.31), (0.62, z + 0.52), (0.4, z + 0.31)], (206, 52, 46)); t.ell(0.62, z + 0.31, 0.09, 0.09, (244, 206, 84))
    return t


PIECES = {
    'manteau1': lambda: manteau((200, 156, 104), (58, 56, 64), (120, 56, 44)), 'manteau2': lambda: manteau((72, 92, 86), (214, 202, 184)), 'tailleur1': lambda: tailleur((58, 66, 96), BLANC), 'tailleur2': lambda: tailleur((196, 184, 166), (250, 240, 226)), 'costume': lambda: tailleur((70, 72, 80), (226, 234, 244), True),
    'robe1': lambda: robe((222, 92, 76), (250, 226, 180), 0.5, 0.31, 7), 'robe2': lambda: robe((38, 36, 44), (196, 160, 96), 0.62, 0.2), 'robe3': lambda: robe((92, 132, 112), (240, 232, 208), 0.24, 0.3, 3, True), 'maille1': lambda: maille((240, 230, 210), (166, 84, 54)), 'maille2': lambda: maille((178, 62, 58), (72, 70, 80), False),
    'marin1': lambda: marin(BLANC, B, B), 'marin2': lambda: marin(B, BLANC, (226, 214, 192)), 'chemise1': lambda: chemise((178, 204, 230), None, BLANC), 'chemise2': lambda: chemise(BLANC, B), 'chemise3': lambda: chemise((236, 176, 180), None),
    'bain1': lambda: bain((236, 92, 74), (250, 214, 90)), 'bain2': lambda: bain((44, 160, 166), (250, 232, 206), True), 'bain3': lambda: bain(K, (220, 214, 204)), 'mariee1': lambda: mariee(True), 'mariee2': lambda: mariee(False),
    'enfant1': lambda: enfant(J, None, B, 'cire'), 'enfant2': lambda: enfant(BLANC, B, B, 'marin'), 'enfant3': lambda: enfant((190, 208, 226), None, (176, 74, 78), 'robe'), 'enfant4': lambda: enfant(BLANC, BLANC, K, 'pierrot'), 'enfant5': lambda: enfant((196, 74, 60), (196, 170, 130), (250, 226, 170), 'pull'), 'enfant6': lambda: enfant((232, 150, 178), None, (250, 222, 120), 'robe'),
    'dessous1': lambda: dessous((250, 240, 226), (222, 196, 176)), 'dessous2': lambda: dessous((128, 40, 72), (226, 150, 164)), 'dessous3': lambda: dessous((36, 34, 42), (150, 146, 156)), 'soies': lambda: portant([(240, 208, 200), (132, 44, 74), (246, 236, 220), (44, 42, 56), (186, 200, 190)], [0.52, 0.7, 0.42]), 'penderie': lambda: portant([(64, 80, 128), (232, 222, 204), (196, 88, 66), (108, 128, 104), (56, 52, 58)], [0.62, 0.5, 0.7]),
    'calecons1': lambda: calecons([(B, BLANC, 'ancre'), ((240, 226, 190), R, 'pois'), (R, BLANC, 'raie'), ((116, 176, 190), BLANC, 'raie'), (V, J, 'pois'), (J, B, 'ancre')]), 'calecons2': lambda: calecons([(BLANC, B, 'raie'), (K, O_, 'pois'), ((214, 150, 170), BLANC, 'pois'), (O_, BLANC, 'ancre'), ((96, 120, 180), J, 'raie'), (V, BLANC, 'ancre')]),
    'bas': lambda: bas([(K, 1.0), ((150, 44, 60), 1.0), ((92, 128, 168), 0.56), ((222, 176, 84), 0.5), ((86, 112, 92), 0.6)]), 'souliers1': lambda: souliers([(196, 40, 46), (34, 32, 38), (150, 92, 56)], (236, 226, 210)), 'souliers2': lambda: souliers([(236, 196, 90), (44, 92, 120), (60, 44, 40)], (214, 164, 140)), 'sacs1': lambda: sacs([(150, 82, 46), (186, 48, 50), (52, 70, 104), (214, 176, 116)], BLANC), 'sacs2': lambda: sacs([(66, 96, 82), (228, 160, 70), (124, 52, 60), (60, 56, 62)], BOIS),
    'cocottes1': lambda: cocottes([(206, 60, 24), (228, 88, 32), (240, 116, 44), (248, 148, 62), (252, 186, 98)]), 'cocottes2': lambda: cocottes([(34, 84, 128), (62, 122, 160), (120, 168, 184), (196, 214, 206), (240, 226, 190)]), 'canape': lambda: canape((228, 176, 60), (52, 96, 112)), 'lampe1': lambda: lampe((252, 232, 190)), 'lampe2': lambda: lampe((222, 124, 78), K), 'fauteuil': lambda: fauteuil((92, 122, 110)), 'tissus': lambda: tissus([(200, 84, 60), (62, 104, 118), (236, 220, 188), (150, 108, 70), (120, 136, 92)]),
    'bijoux': lambda: bijoux((222, 214, 206), (246, 242, 236)), 'montres': lambda: montres((40, 40, 52), [(206, 70, 52), (56, 104, 168), (238, 234, 226)]), 'coffrets': lambda: coffrets([(132, 60, 44), (232, 214, 184), (64, 44, 40), (222, 158, 88), (150, 44, 52)], OR), 'macarons': lambda: macarons([(240, 176, 186), (186, 206, 150), (232, 190, 120), (176, 140, 110), (206, 186, 222)]), 'boites': lambda: boites([(38, 58, 110), (170, 50, 46), (48, 102, 82), (222, 164, 72)]), 'pains': pains,
    'flacons1': lambda: flacons([(244, 196, 130), (226, 140, 150), (150, 196, 206)], BLANC), 'flacons2': lambda: flacons([(92, 150, 116), (250, 224, 150), (176, 146, 196)], (70, 130, 96)), 'bocaux': bocaux, 'coiffes': lambda: coiffes([(74, 46, 34), (214, 168, 98), (150, 58, 40)]), 'lunettes': lambda: lunettes([K, (150, 92, 52), R, B, (206, 160, 90), V, (120, 64, 90), K], (96, 66, 46)), 'lames': lames, 'berceau': berceau, 'comptoir': lambda: comptoir((104, 58, 42)),
    'drap': lambda: image((58, 57, 58), 'drap'), 'ecus': lambda: image((36, 48, 92), 'or'), 'volute': lambda: image((40, 34, 72), 'volute'), 'piles1': lambda: piles(GAI, 0), 'piles2': lambda: piles([(206, 52, 50), (250, 246, 236), (240, 172, 60), (90, 140, 160)], 1), 'papiers': lambda: papiers([(250, 196, 70), (238, 92, 92), (86, 170, 178), (244, 150, 180), (120, 176, 100)]),
    'beignet1': lambda: beignet(ROSE, SUCRES, 1), 'beignet2': lambda: beignet(CACAO, SUCRES, 2), 'plateaux': plateaux, 'livres1': lambda: livres([(44, 74, 122), (196, 62, 50), (238, 180, 60), (70, 120, 100), (232, 222, 200), (120, 70, 110)], 0), 'livres2': lambda: livres([(230, 120, 54), (52, 60, 70), (236, 226, 204), (170, 44, 58), (92, 150, 170)], 2), 'casques': lambda: casques([(196, 48, 46), (44, 44, 50), (60, 110, 160)]), 'telephones': telephones, 'hamburger': hamburger, 'broche': broche,
    'table1': lambda: table((236, 230, 218), False), 'table2': lambda: table((186, 60, 48), True), 'brodequins': lambda: brodequins([(96, 32, 34), (38, 36, 38), (170, 116, 62)]), 'guichet1': lambda: guichet((190, 40, 44)), 'guichet2': lambda: guichet((206, 48, 44)), 'guirlande': guirlande, 'louer1': lambda: image((176, 52, 48), 'louer'), 'louer2': lambda: image((52, 84, 128), 'louer'), 'voilier': SI.voilier,
    'bouquets1': lambda: bouquets([(236, 96, 120), (250, 206, 80), (246, 240, 232), (232, 120, 60), (176, 120, 200), (226, 60, 70)]), 'bouquets2': lambda: bouquets([(250, 206, 80), (246, 240, 232), (240, 150, 180), (150, 110, 200), (236, 96, 60), (250, 226, 150)]), 'plantes': plantes,
    'etal1': lambda: etal([(238, 140, 40), (200, 44, 40), (246, 214, 70), (110, 170, 70), (214, 60, 48), (120, 60, 110), (150, 190, 80), (240, 170, 60), (190, 40, 60)]), 'etal2': lambda: etal([(120, 176, 76), (240, 196, 60), (206, 50, 44), (236, 130, 44), (86, 140, 66), (246, 226, 110), (200, 44, 40), (160, 200, 96), (232, 150, 50)]), 'cabas': cabas,
    'tonneau': tonneau, 'casier': casier, 'linge': linge, 'aquarium': aquarium, 'arbre-chat': arbre_chat, 'valises': valises, 'plage': plage, 'moto1': lambda: moto((196, 44, 40)), 'moto2': lambda: moto((40, 92, 76)),
    'annonces1': lambda: annonces([(120, 190, 226), (236, 196, 140), (150, 196, 130), (226, 150, 120), (176, 170, 210)], False), 'annonces2': lambda: annonces([(206, 60, 50), (56, 110, 160), (240, 170, 50)], True), 'bureau': bureau, 'clefs': clefs, 'outils': outils, 'billard': billard, 'damier': damier, 'jeux': jeux}


# ------------------------------------------------------------------ fonds : 3,5 × 2,3 m
def spots(t, c=(255, 246, 222), n=3):
    """Nappes de lumière des lampes du plafond."""
    v = Image.new('RGBA', t.im.size, (*c, 0)); a = Image.new('L', t.im.size, 0); d = ImageDraw.Draw(a)
    for j in range(8):
        for k in range(n): x, u = 3.5 * (k + 0.5) / n, 0.03 + 0.05 * (8 - j) / 8; d.polygon([t.p(x - u, 2.3), t.p(x + u, 2.3), t.p(x + u + 0.05 * (8 - j), 0.9), t.p(x - u - 0.05 * (8 - j), 0.9)], fill=12 * (j + 1))
    v.putalpha(a); t.im.alpha_composite(v); t.d = ImageDraw.Draw(t.im)


def panneaux(c, n=4):
    def f(t):
        for k in range(n): x = 3.5 * k / n; t.rect(x + 0.08, 0.7, x + 3.5 / n - 0.08, 2.12, teinte(c, 0.88), 0.01); t.rect(x + 0.11, 0.73, x + 3.5 / n - 0.11, 2.09, teinte(c, 1.05), 0.01); t.rect(x + 0.08, 0.1, x + 3.5 / n - 0.08, 0.56, teinte(c, 0.88), 0.01); t.rect(x + 0.11, 0.13, x + 3.5 / n - 0.11, 0.53, teinte(c, 1.03), 0.01)
    return f


def velours(c):
    def f(t): [t.rect(3.5 * k / 22, 0, 3.5 * (k + 1) / 22, 2.3, teinte(c, (0.72, 0.92, 1.12, 0.94)[k % 4])) for k in range(22)]; t.rect(0, 2.16, 3.5, 2.3, teinte(c, 0.6))
    return f


def etagere(genre, bois, C, graine):
    """Quatre tablettes éclairées, garnies serré : boîtes, flacons, vêtements pliés, livres et bibelots."""
    def f(t):
        r = random.Random(graine)
        for z in (0.12, 0.66, 1.2, 1.74):
            t.rect(0.05, z, 3.45, z + 0.46, teinte(bois, 0.6)); x = 0.1
            while x < 3.3:
                c = C[r.randrange(len(C))]
                if genre == 'plis': w = 0.34; [t.rect(x, z + 0.075 * k, x + w - 0.04, z + 0.075 * k + 0.066, C[(r.randrange(len(C)))], 0.02) for k in range(4 + r.randrange(2))]
                elif genre == 'livres': w, h = 0.035 + 0.04 * r.random(), 0.26 + 0.13 * r.random(); t.rect(x, z, x + w, z + h, c); t.rect(x, z + h * 0.7, x + w, z + h * 0.78, IVOIRE); w += 0.006
                elif genre == 'bouteilles': w, h = 0.09, 0.32 + 0.06 * r.random(); bouteille(t, x + 0.045, z, h, c, (LAITON, (170, 40, 48), IVOIRE)[r.randrange(3)]); w += 0.025
                elif genre == 'flacons': w, h = 0.1 + 0.07 * r.random(), 0.16 + 0.16 * r.random(); t.rect(x, z, x + w, z + h, c, 0.015); t.rect(x + w * 0.35, z + h, x + w * 0.65, z + h + 0.06, LAITON); w += 0.04
                else: w, h = 0.15 + 0.17 * r.random(), 0.17 + 0.2 * r.random(); t.rect(x, z, x + w, z + h, c); t.rect(x, z + h * 0.72, x + w, z + h, teinte(c, 1.18)); w += 0.03
                x += w
            t.rect(0, z - 0.05, 3.5, z, bois); t.rect(0, z - 0.065, 3.5, z - 0.05, teinte(bois, 0.6)); t.rect(0.05, z + 0.42, 3.45, z + 0.46, (255, 238, 196))
        [t.rect(x, 0, x + 0.05, 2.3, bois) for x in (0, 1.15, 2.3, 3.45)]
    return f


def f_penderie(t):
    r = random.Random(6); C = [(64, 80, 128), (232, 222, 204), (196, 88, 66), (108, 128, 104), (56, 52, 58), (214, 176, 116), (150, 60, 70)]; t.rect(0.1, 1.92, 3.4, 1.95, LAITON); x = 0.16
    while x < 3.3: w = 0.07 + 0.05 * r.random(); c = C[r.randrange(7)]; b = 0.75 + 0.5 * r.random(); t.poly([(x, 1.8), (x + w / 2, 1.9), (x + w, 1.8), (x + w, b), (x, b)], c); t.rect(x + w * 0.65, b, x + w, 1.8, teinte(c, 0.78)); x += w + 0.012
    t.rect(0, 0.0, 3.5, 0.5, (150, 118, 88)); t.rect(0, 0.46, 3.5, 0.5, (190, 156, 120)); [t.rect(0.15 + 0.42 * k, 0.5, 0.45 + 0.42 * k, 0.62, C[k % 7], 0.02) for k in range(8)]


def f_marine(t):
    t.rect(0, 0, 3.5, 0.85, (92, 158, 190)); [t.rect(0.35 * k, 0, 0.35 * k + 0.175, 0.3, (236, 240, 238)) for k in range(10)]; r = random.Random(2); [t.ligne([(x, z), (x + 0.22, z)], (190, 220, 228), 0.014) for x, z in ((r.random() * 3.2, 0.36 + r.random() * 0.45) for _ in range(20))]
    t.poly([(1.62, 0.72), (1.92, 0.72), (1.86, 1.72), (1.68, 1.72)], (250, 248, 240)); [t.rect(1.655, z, 1.885, z + 0.18, (222, 92, 76)) for z in (0.86, 1.22, 1.52)]; t.rect(1.66, 1.72, 1.88, 1.9, (250, 214, 110)); t.poly([(1.62, 1.9), (1.92, 1.9), (1.77, 2.08)], (60, 78, 116))      # un phare
    for x, k in ((0.7, 1.0), (2.85, 0.8)): t.poly(courbe([(x - 0.42 * k, 0.78), (x - 0.2 * k, 0.78 + 0.3 * k), (x + 0.3 * k, 0.78)]) + [(x - 0.42 * k, 0.78)], (60, 92, 136)); t.poly([(x + 0.36 * k, 0.78), (x + 0.44 * k, 0.78 + 0.24 * k), (x + 0.3 * k, 0.78 + 0.34 * k), (x + 0.46 * k, 0.78 + 0.31 * k), (x + 0.6 * k, 0.78 + 0.37 * k), (x + 0.52 * k, 0.78 + 0.22 * k), (x + 0.48 * k, 0.78)], (60, 92, 136)); [t.ligne([(x - 0.16 * k, 0.8 + 0.3 * k), (x - 0.16 * k + g * 0.09, 0.8 + 0.5 * k)], (244, 250, 250), 0.03) for g in (-1, 1)]      # deux baleines


def f_fete(t):
    """Chambre d'enfant : nuages de papier et fanions."""
    SI.nuages(t, ((0.6, 1.2, 1.1), (1.9, 1.5, 1.3), (3.0, 1.1, 1.0), (1.2, 0.7, 0.8), (2.5, 0.6, 0.9))); C = [(232, 112, 96), (246, 206, 110), (112, 170, 176), (238, 170, 180)]; t.trait([(0, 2.2), (1.75, 1.75), (3.5, 2.2)], BLANC, 0.012)
    for k, (x, z) in enumerate(courbe([(0, 2.2), (1.75, 1.75), (3.5, 2.2)], 15)): t.poly([(x - 0.09, z), (x + 0.09, z), (x, z - 0.2)], C[k % 4])


def f_rideaux(t):
    C = [(196, 84, 62), (236, 222, 194), (64, 108, 122), (222, 170, 76)]
    for i, c in enumerate(C):
        x = 0.05 + 0.86 * i
        for k in range(6): a = x + 0.13 * k; t.poly([(a, 2.2), (a + 0.14, 2.2), (a + 0.05 + 0.07 * abs(k - 2.5) + 0.1, 1.05), (a + 0.14, 0), (a, 0), (a + 0.02 + 0.06 * abs(k - 2.5), 1.05)], teinte(c, (0.82, 1.0, 1.16)[k % 3]))
        t.rect(x + 0.06, 1.0, x + 0.82, 1.08, OR, 0.03)
    t.rect(0, 2.18, 3.5, 2.24, LAITON)


def f_cuisine(t):
    for j in range(11):
        for i in range(17): t.rect(i * 0.21 + 0.006, j * 0.21 + 0.006, i * 0.21 + 0.2, j * 0.21 + 0.2, (238, 234, 222) if (i * 7 + j * 5) % 6 else (206, 220, 216))
    for z, C in ((1.3, ((224, 88, 34), (58, 118, 158), (240, 190, 80), (196, 44, 46), (112, 150, 104), (240, 130, 50))), (0.72, ((120, 168, 184), (232, 110, 40), (250, 236, 206), (70, 110, 90), (246, 160, 70), (180, 50, 52)))):
        t.rect(0, z - 0.06, 3.5, z, BOIS); t.rect(0, z - 0.09, 3.5, z - 0.06, teinte(BOIS, 0.6))
        for k, c in enumerate(C): x = 0.3 + 0.58 * k; t.rect(x - 0.19, z, x + 0.19, z + 0.22, c, 0.04); t.ell(x, z + 0.22, 0.2, 0.055, teinte(c, 1.16)); t.ell(x, z + 0.29, 0.03, 0.03, OR)


def f_bistro(t):
    t.rect(0, 0, 3.5, 0.85, (124, 40, 38)); [t.rect(0.5 * k + 0.02, 0.06, 0.5 * k + 0.48, 0.78, (158, 52, 46), 0.03) for k in range(7)]; t.rect(0, 0.82, 3.5, 0.9, LAITON)
    for k in range(3): x = 0.12 + 1.14 * k; t.rect(x, 1.0, x + 1.0, 2.1, LAITON, 0.03); t.rect(x + 0.05, 1.05, x + 0.95, 2.05, (176, 158, 130), 0.02); t.poly([(x + 0.2, 1.05), (x + 0.45, 1.05), (x + 0.8, 2.05), (x + 0.6, 2.05)], (206, 192, 164)); r = random.Random(k); [t.rect(x + 0.1 + 0.1 * j, 1.06, x + 0.155 + 0.1 * j, 1.26 + 0.14 * r.random(), ((60, 92, 66), (150, 84, 44), (190, 160, 90))[r.randrange(3)], 0.01) for j in range(8)]
    [(t.ell(x, 1.95, 0.13, 0.13, (255, 240, 200)), t.rect(x - 0.01, 2.06, x + 0.01, 2.3, LAITON)) for x in (0.05, 1.18, 2.32, 3.45)]


def f_hall(t):
    [t.rect(3.5 * k / 7, 0, 3.5 * k / 7 + 0.02, 2.3, (196, 178, 148)) for k in range(8)]; t.rect(0, 0, 3.5, 0.5, (120, 82, 56)); t.rect(1.05, 0, 2.45, 0.95, (92, 58, 42), 0.02); t.rect(1.0, 0.92, 2.5, 1.0, (222, 214, 200), 0.01); [t.rect(1.25 + 0.25 * k, 1.35 + 0.2 * j, 1.42 + 0.25 * k, 1.5 + 0.2 * j, (150, 108, 70)) for k in range(4) for j in range(3)]
    for x in (0.5, 3.0): t.poly([(x - 0.13, 1.7), (x + 0.13, 1.7), (x + 0.2, 1.42), (x - 0.2, 1.42)], (255, 236, 186)); t.rect(x - 0.02, 1.1, x + 0.02, 1.42, LAITON); t.ell(x, 0.62, 0.24, 0.3, (76, 118, 78)); t.rect(x - 0.13, 0.1, x + 0.13, 0.42, (206, 196, 176), 0.02)


def f_noir(t): [t.rect(0.3 + 0.62 * k, 0.4, 0.34 + 0.62 * k, 2.3, (52, 50, 54)) for k in range(6)]; spots(t, (255, 236, 200), 4)


def f_beignets(t):
    """Mur vert sombre semé de beignets géants."""
    [t.rect(x + 0.2 * (j % 2), z, x + 0.04 + 0.2 * (j % 2), z + 0.012, SUCRES[(i + j) % 5]) for i, x in enumerate((0.1, 0.55, 1.05, 1.5, 1.95, 2.4, 2.9, 3.3)) for j, z in enumerate((0.2, 0.7, 1.2, 1.65, 2.15))]
    for k, (x, z, r) in enumerate(((0.42, 1.78, 0.36), (1.32, 1.2, 0.4), (2.2, 1.82, 0.34), (3.02, 1.32, 0.4), (0.5, 0.62, 0.3), (2.16, 0.56, 0.34))): anneau(t, x, z, r, PATE, (ROSE, CACAO, SUCRE)[k % 3], SUCRES if k % 3 < 2 else None, k)


def f_grill(t):
    """Carreaux bruns, trois tableaux de menu allumés, sans texte ni prix."""
    [t.rect(0.29 * i + 0.008, 0.16 * j + 0.006, 0.29 * i + 0.282, 0.16 * j + 0.154, ((112, 62, 42), (126, 72, 48), (104, 56, 40))[(i * 3 + j) % 3]) for i in range(13) for j in range(15)]
    for k in range(3): x = 0.1 + 1.14 * k; t.rect(x, 1.3, x + 1.02, 2.1, (36, 26, 24), 0.02); t.rect(x + 0.03, 1.33, x + 0.99, 2.07, ((250, 232, 200), (206, 64, 44), (250, 206, 110))[k]); t.ell(x + 0.32, 1.72, 0.2, 0.16, (206, 130, 62)); t.rect(x + 0.12, 1.66, x + 0.52, 1.72, (96, 52, 34)); [t.rect(x + 0.6, 1.5 + 0.15 * q, x + 0.9, 1.55 + 0.15 * q, ((120, 70, 50), (250, 236, 210), (120, 70, 50))[k]) for q in range(3)]


def f_mosaique(t):
    """Mosaïque dorée de 1900 : grands iris et tiges en coup de fouet entre deux bordures turquoise."""
    r = random.Random(12); n = 70; [t.rect(3.5 * i / n, 0.05 * j, 3.5 * (i + 1) / n - 0.006, 0.05 * j + 0.044, teinte((222, 178, 92), 0.82 + 0.34 * r.random())) for i in range(n) for j in range(46)]
    for z in (0.06, 2.1): [t.rect(0.1 * i, z, 0.1 * i + 0.09, z + 0.13, ((38, 122, 124), (60, 156, 150), (236, 222, 184))[i % 3]) for i in range(35)]
    for k in range(4):
        x = 0.44 + 0.875 * k; t.trait([(x, 0.2), (x - 0.34, 0.9), (x + 0.3, 1.2), (x, 1.62)], (52, 110, 72), 0.045); t.trait([(x, 0.2), (x + 0.36, 0.7), (x + 0.32, 1.3), (x + 0.1, 1.1)], (76, 136, 84), 0.035); t.trait([(x, 0.2), (x - 0.4, 0.5), (x - 0.4, 1.1), (x - 0.2, 1.2)], (76, 136, 84), 0.035); c = ((120, 76, 160), (196, 72, 60))[k % 2]
        for g in (-1, 1): t.poly(courbe([(x, 1.6), (x + g * 0.36, 1.66), (x + g * 0.34, 1.98), (x + g * 0.05, 1.86)]), teinte(c, 1.2)); t.poly(courbe([(x, 1.62), (x + g * 0.3, 1.6), (x + g * 0.24, 1.3), (x + g * 0.06, 1.42)]), c)
        t.poly(courbe([(x - 0.06, 1.6), (x - 0.16, 1.92), (x, 2.04), (x + 0.16, 1.92), (x + 0.06, 1.6)]), teinte(c, 1.4)); t.ell(x, 1.62, 0.05, 0.07, (250, 214, 90))


def f_mer(t):
    """Banc d'huîtres : glace pilée, coquilles, citrons, deux homards."""
    r = random.Random(5); [t.poly([(x, z), (x + 0.12, z + 0.05), (x + 0.07, z + 0.12)], ((250, 252, 252), (206, 224, 232), (232, 240, 244))[k % 3]) for k in range(420) for x, z in ((3.5 * r.random(), 2.3 * r.random()),)]
    for i in range(9):
        for j in range(4): x, z = 0.2 + 0.39 * i + 0.1 * (j % 2), 0.3 + 0.55 * j; t.ell(x, z, 0.16, 0.12, (96, 98, 96)); t.ell(x, z, 0.13, 0.095, (222, 224, 214)); t.ell(x + 0.02, z, 0.075, 0.05, (176, 178, 162))
    [t.ell(0.4 + 0.62 * k, 0.56 + 1.1 * (k % 2), 0.09, 0.075, (250, 216, 70)) for k in range(6)]
    for x in (0.95, 2.7): t.trait([(x - 0.4, 1.1), (x, 1.24), (x + 0.36, 1.06)], (206, 62, 40), 0.2); [t.ell(x - 0.5, 1.12 + g * 0.17, 0.15, 0.09, (222, 74, 46)) for g in (-1, 1)]


def f_galerie(t):
    """Le passage couvert en perspective : verrière, arcades, boutiques allumées, dallage ; peint pour une baie de 5,4 m."""
    X, Z, u, v = 1.75, 1.0, 0.3, 0.26; p = lambda x, z, k: (X + (x - X) * (1 - k * (1 - u)), Z + (z - Z) * (1 - k * (1 - v)))
    q = lambda c, *L: t.poly([p(*e) for e in L], c)
    q((214, 206, 190), (0, 0, 0), (3.5, 0, 0), (3.5, 0, 1), (0, 0, 1)); q((196, 220, 232), (0, 1.7, 0), (0.9, 2.3, 0), (2.6, 2.3, 0), (3.5, 1.7, 0), (3.5, 1.7, 1), (2.6, 2.3, 1), (0.9, 2.3, 1), (0, 1.7, 1))
    K = [0.0, 0.3, 0.52, 0.69, 0.82, 0.92, 1.0]
    for j, (a, b) in enumerate(zip(K, K[1:])):
        q((186, 176, 158) if j % 2 else (226, 218, 202), (0.3, 0, a), (3.2, 0, a), (3.2, 0, b), (0.3, 0, b))
        for g in (0, 1):
            x = 3.5 * g; c = ((250, 220, 160), (246, 196, 130), (252, 236, 200))[(j + g) % 3]; q((236, 226, 206), (x, 0, a), (x, 0, b), (x, 1.72, b), (x, 1.72, a)); m = (b - a) * 0.12; q((58, 44, 38), (x, 0, a + m), (x, 0, b - m), (x, 1.3, b - m), (x, 1.3, a + m)); q(c, (x, 0.2, a + 2 * m), (x, 0.2, b - 2 * m), (x, 1.05, b - 2 * m), (x, 1.05, a + 2 * m)); q(GAI[(j * 2 + g * 3) % 8], (x, 1.12, a + 2 * m), (x, 1.12, b - 2 * m), (x, 1.26, b - 2 * m), (x, 1.26, a + 2 * m)); q(GAI[(j * 3 + g) % 8], (x, 0.2, a + 3 * m), (x, 0.2, b - 3 * m), (x, 0.55, b - 3 * m), (x, 0.55, a + 3 * m))
        for w in (a, (a + b) / 2): t.d.line([t.p(*p(x, z, w)) for x, z in ((0, 1.7), (0.9, 2.3), (2.6, 2.3), (3.5, 1.7))], fill=(64, 78, 84), width=max(1, int(0.045 * t.k * (1 - w * 0.7))))
        x, z = p(1.75, 1.72, a + 0.06); e = 0.09 * (1 - 0.7 * a); t.ell(x, z, e, e, (255, 244, 206))
    for x in (0.9, 1.75, 2.6): t.ligne([p(x, 2.3, 0), p(x, 2.3, 1)], (64, 78, 84), 0.02)
    q((246, 236, 206), (0, 0, 1), (3.5, 0, 1), (3.5, 1.7, 1), (0, 1.7, 1)); q((120, 160, 180), (0.7, 0, 1), (2.8, 0, 1), (2.8, 1.5, 1), (0.7, 1.5, 1))


def f_laverie(t):
    """B980 : deux rangs de machines à hublot, lave-linge en bas, séchoirs en haut."""
    for j, (z, rh) in enumerate(((0.08, 0.2), (1.12, 0.27))):
        for k in range(5):
            x = 0.07 + 0.68 * k; t.rect(x, z, x + 0.64, z + 0.96, (238, 240, 242), 0.02); t.rect(x + 0.04, z + 0.8, x + 0.6, z + 0.92, (196, 204, 212), 0.01); [t.ell(x + 0.12 + 0.1 * q, z + 0.86, 0.025, 0.025, (90, 98, 110)) for q in range(2)]; t.rect(x + 0.36, z + 0.83, x + 0.56, z + 0.89, (60, 150, 200))
            t.ell(x + 0.32, z + 0.4, rh + 0.07, rh + 0.07, (170, 176, 184)); t.ell(x + 0.32, z + 0.4, rh, rh, (44, 60, 88)); t.ell(x + 0.32, z + 0.34, rh * 0.8, rh * 0.5, ((236, 120, 110), (250, 246, 236), (250, 214, 110), (120, 170, 210), (120, 190, 170))[(k * 2 + j) % 5]) if (k + j) % 3 else None; t.ligne([(x + 0.2, z + 0.5), (x + 0.26, z + 0.56)], (226, 236, 246), 0.02)


MODE = [(222, 206, 180), (90, 104, 140), (190, 96, 74), (236, 230, 218), (120, 132, 106), (60, 58, 66)]
FONDS = {'f-blanc': ((226, 222, 212), (200, 194, 182), panneaux((218, 213, 202))), 'f-sable': ((236, 218, 190), (214, 190, 158), spots), 'f-rose': ((250, 216, 210), (238, 186, 184), panneaux((246, 208, 204), 3)), 'f-prune': ((92, 34, 54), (60, 24, 40), velours((106, 38, 60))), 'f-nuit': ((40, 50, 88), (26, 32, 60), velours((46, 58, 100))), 'f-noir': ((40, 38, 42), (58, 54, 56), f_noir),
         'f-penderie': ((232, 222, 206), (214, 200, 180), f_penderie), 'f-plis': ((200, 170, 130), (170, 136, 98), etagere('plis', (196, 160, 118), MODE, 3)), 'f-boites': ((90, 60, 44), (70, 46, 34), etagere('boites', (112, 74, 50), [(222, 164, 72), (232, 214, 184), (150, 44, 52), (48, 102, 82), (38, 58, 110), (196, 110, 70)], 5)), 'f-flacons': ((240, 236, 228), (226, 220, 210), etagere('flacons', (232, 228, 220), [(244, 196, 130), (226, 140, 150), (150, 196, 206), (120, 170, 130), (190, 160, 206), (250, 230, 170)], 7)),
         'f-marine': ((206, 228, 238), (240, 244, 240), f_marine), 'f-fete': ((186, 216, 226), (228, 238, 236), f_fete), 'f-rideaux': ((240, 230, 212), (226, 212, 190), f_rideaux), 'f-cuisine': ((214, 210, 198), (206, 200, 188), f_cuisine), 'f-bistro': ((196, 176, 140), (170, 148, 112), f_bistro), 'f-hall': ((222, 206, 176), (206, 188, 156), f_hall),
         'f-rayons': ((244, 240, 230), (222, 216, 204), etagere('boites', (244, 240, 232), GAI, 9)), 'f-livres': ((90, 72, 60), (70, 56, 48), etagere('livres', (150, 116, 84), [(44, 74, 122), (196, 62, 50), (238, 180, 60), (70, 120, 100), (232, 222, 200), (120, 70, 110), (40, 40, 46)], 11)), 'f-beignets': ((30, 58, 48), (24, 46, 38), f_beignets), 'f-grill': ((96, 52, 38), (70, 40, 30), f_grill), 'f-mosaique': ((196, 150, 74), (120, 62, 44), f_mosaique), 'f-mer': ((226, 236, 240), (206, 220, 228), f_mer), 'f-galerie': ((226, 218, 202), (206, 198, 182), f_galerie),
         'f-vert': ((52, 84, 64), (36, 60, 46), velours((60, 96, 72))), 'f-cave': ((70, 48, 38), (52, 36, 28), etagere('bouteilles', (120, 82, 54), VINS, 13)), 'f-laverie': ((176, 208, 226), (150, 186, 208), f_laverie)}

# métier : (fonds, sol, joues, pièces dans l'ordre où elles se suivent) ; une boutique part de son rang dans les deux listes, ou donne les siennes
METIERS = {
    'mode': (('f-penderie', 'f-sable', 'f-plis', 'f-blanc'), (190, 158, 124), (226, 214, 194), ('manteau1', 'robe1', 'tailleur1', 'maille1', 'robe3', 'manteau2', 'robe2', 'tailleur2')),
    'homme': (('f-plis', 'f-sable'), (150, 116, 84), (206, 184, 152), ('chemise1', 'costume', 'chemise2', 'chemise3')), 'maille': (('f-plis', 'f-sable'), (190, 158, 124), (222, 204, 176), ('maille1', 'maille2', 'manteau2')), 'marin': (('f-marine',), (206, 186, 152), (214, 230, 236), ('marin1', 'marin2', 'voilier')),
    'lingerie': (('f-rose', 'f-prune', 'f-noir'), (206, 170, 160), (238, 200, 196), ('dessous1', 'soies', 'dessous2', 'dessous3')), 'calecon': (('f-sable', 'f-plis'), (170, 126, 86), (226, 204, 170), ('calecons1', 'calecons2')), 'bas': (('f-blanc',), (196, 204, 210), (226, 230, 232), ('bas', 'dessous1')), 'bain': (('f-marine', 'f-sable'), (236, 214, 168), (206, 228, 234), ('bain1', 'bain2', 'bain3')),
    'enfant': (('f-fete', 'f-marine'), (222, 200, 164), (206, 226, 230), ('enfant1', 'enfant2', 'enfant3', 'voilier', 'enfant5')), 'costume-enfant': (('f-prune', 'f-fete'), (150, 84, 62), (120, 44, 60), ('enfant4', 'enfant6', 'enfant5')), 'bebe': (('f-fete',), (236, 226, 206), (222, 234, 236), ('berceau', 'enfant3')), 'mariee': (('f-blanc', 'f-rose'), (232, 224, 212), (240, 236, 228), ('mariee1', 'mariee2')),
    'chaussures': (('f-sable', 'f-blanc'), (214, 176, 150), (240, 216, 196), ('souliers1', 'souliers2')), 'sacs': (('f-blanc', 'f-sable'), (206, 184, 156), (236, 230, 220), ('sacs1', 'sacs2')), 'cuisine': (('f-cuisine',), (196, 160, 120), (232, 228, 216), ('cocottes1', 'cocottes2')), 'couteaux': (('f-noir', 'f-boites'), (120, 82, 58), (90, 66, 52), ('lames',)),
    'rideaux': (('f-rideaux',), (176, 128, 88), (236, 222, 196), ('canape', 'lampe1', 'tissus', 'fauteuil', 'lampe2')), 'meubles': (('f-blanc', 'f-sable'), (190, 160, 124), (232, 228, 218), ('fauteuil', 'lampe2', 'canape', 'lampe1')), 'bijoux': (('f-blanc', 'f-nuit'), (226, 220, 212), (236, 232, 226), ('bijoux',)), 'montres': (('f-nuit', 'f-noir'), (52, 54, 72), (44, 50, 80), ('montres',)),
    'chocolat': (('f-boites',), (120, 82, 58), (112, 74, 52), ('coffrets', 'macarons')), 'the': (('f-boites',), (110, 78, 56), (96, 66, 48), ('boites', 'coffrets')), 'pain': (('f-bistro',), (190, 150, 104), (206, 176, 130), ('pains', 'macarons')), 'beaute': (('f-flacons',), (232, 226, 216), (240, 236, 228), ('flacons1', 'flacons2')), 'savon': (('f-flacons',), (190, 156, 118), (222, 206, 180), ('bocaux', 'flacons1')),
    'coiffure': (('f-blanc',), (206, 226, 224), (226, 238, 236), ('coiffes',)), 'optique': (('f-flacons', 'f-sable'), (150, 112, 80), (206, 180, 146), ('lunettes',)), 'cafe': (('f-bistro',), (130, 86, 60), (170, 140, 104), ('comptoir',)), 'hotel': (('f-hall',), (150, 110, 78), (222, 206, 176), ()), 'ecran': (('f-nuit',), (60, 60, 84), (52, 58, 92), ('volute',)), 'or': (('f-nuit',), (60, 60, 84), (52, 58, 92), ('ecus',)), 'image': (('f-noir',), (80, 76, 78), (62, 60, 64), ('drap',)),
    'bazar': (('f-rayons',), (214, 206, 190), (240, 236, 226), ('piles1', 'papiers', 'piles2')), 'beignets': (('f-beignets',), (222, 214, 200), (34, 66, 54), ('beignet1', 'plateaux', 'beignet2')), 'culture': (('f-livres',), (96, 82, 72), (64, 58, 60), ('livres1', 'casques', 'livres2')), 'telephones': (('f-noir',), (206, 204, 200), (60, 58, 62), ('telephones',)), 'grill': (('f-grill',), (120, 84, 64), (104, 58, 42), ('hamburger', 'table2')), 'rotisserie': (('f-grill',), (150, 146, 140), (96, 54, 40), ('broche', 'table2')),
    'tables': (('f-bistro',), (130, 86, 60), (170, 140, 104), ('table1', 'comptoir', 'table2')), 'brasserie': (('f-mosaique',), (120, 72, 48), (196, 150, 82), ('table1', 'comptoir')), 'banque': (('f-blanc',), (176, 176, 174), (222, 220, 214), ('guichet1',)), 'bottines': (('f-noir', 'f-boites'), (120, 92, 66), (62, 56, 54), ('brodequins',)),
    'vide': (('f-blanc',), (170, 166, 158), (206, 202, 194), ('louer1', 'louer2')),
    # B980 : métiers de quartier
    'fleurs': (('f-vert',), (150, 140, 120), (60, 88, 68), ('bouquets1', 'plantes', 'bouquets2')), 'primeur': (('f-vert', 'f-sable'), (176, 150, 116), (226, 214, 190), ('etal1', 'etal2')), 'epicerie': (('f-rayons',), (214, 206, 190), (240, 236, 226), ('etal1', 'cabas', 'etal2')),
    'cave': (('f-cave',), (110, 78, 56), (86, 58, 44), ('tonneau', 'casier')), 'laverie': (('f-laverie',), (190, 196, 200), (206, 222, 232), ('linge',)), 'animaux': (('f-sable', 'f-vert'), (190, 170, 130), (226, 220, 200), ('aquarium', 'arbre-chat')), 'voyages': (('f-sable', 'f-nuit'), (200, 180, 150), (236, 228, 210), ('valises', 'plage')),
    'motos': (('f-blanc', 'f-sable'), (150, 150, 152), (220, 220, 218), ('moto1', 'moto2')), 'agence': (('f-nuit', 'f-sable'), (150, 150, 156), (228, 226, 220), ('annonces1', 'bureau')), 'jeux': (('f-boites',), (120, 82, 58), (112, 74, 52), ('damier', 'jeux')), 'emploi': (('f-sable', 'f-nuit'), (150, 150, 156), (228, 226, 220), ('annonces2', 'bureau')),
    'cles': (('f-noir', 'f-boites'), (120, 100, 84), (90, 70, 58), ('clefs', 'outils')), 'outils': (('f-boites', 'f-noir'), (120, 100, 84), (90, 70, 58), ('outils', 'clefs')), 'billard': (('f-prune', 'f-noir'), (90, 70, 60), (70, 40, 48), ('billard', 'lampe2'))}


def rogner(im, l, h, C):
    """La pièce sans son vide autour : un tiers de feuille en moins."""
    H, W = im.shape[:2]; x0, x1 = max(0, math.floor(min(a for a, _ in C) * W) - 1), min(W, math.ceil(max(a for a, _ in C) * W) + 1); z0, z1 = max(0, math.floor(min(b for _, b in C) * H) - 1), min(H, math.ceil(max(b for _, b in C) * H) + 1)
    return im[H - z1:H - z0, x0:x1], l * (x1 - x0) / W, h * (z1 - z0) / H, [((a * W - x0) / (x1 - x0), (b * H - z0) / (z1 - z0)) for a, b in C]


@functools.lru_cache(None)
def pieces():
    uni = ('f-blanc', 'f-sable', 'f-rose', 'f-prune', 'f-nuit', 'f-noir', 'f-vert'); r = SI.decoupees(PIECES, {n: q for n, q in FONDS.items() if n not in uni}, PX_FOND); r.update(SI.decoupees({}, {n: FONDS[n] for n in uni}, PX_UNI))
    return {n: q if q[3] is None else rogner(*q) for n, q in r.items()}


if __name__ == '__main__':
    import sys
    P = pieces(); W = 1500; x = y = h = 0; S = Image.new('RGB', (W, 1800), (120, 120, 120)); d = ImageDraw.Draw(S)
    for n, (a, _, _, q) in P.items():
        if x + a.shape[1] > W: x = 0; y += h + 14; h = 0
        im = Image.fromarray(a); m = Image.new('L', im.size, 0 if q else 255); ImageDraw.Draw(m).polygon([(u * im.width, (1 - v) * im.height) for u, v in q], fill=255) if q else None
        S.paste(im, (x, y), m); d.text((x, y + im.height), n, fill=(255, 255, 255)); x += im.width + 6; h = max(h, im.height)
    S.crop((0, 0, W, y + h + 14)).save(sys.argv[1]); L = {n: len(q[3]) - 2 for n, q in P.items() if q[3]}; print(L, 'moyenne', sum(L.values()) / len(L), 'texels', sum(q[0].shape[0] * q[0].shape[1] for q in P.values()))
