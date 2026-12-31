"""Abords d'une gare (T387 ; ses façades sont dans facade_gare.py) : cadran, passerelle de fer, édicule, potelets d'acier, abri, autocar arrêté,
barrière basse de ville. Volumes seulement ; ni nom, ni enseigne, ni publicité. Chaque pièce se dessine dans un `Repere` : x le long de la
façade, qui regarde vers -y. Champs : docs/lieux/fiche.md, « Croisée de rues »."""
import math

from repere import Repere
from volumes import ARDOISE, OMBRE, PIERRE

FER, METAL, VERRE_CLAIR = (46, 52, 60), (118, 134, 146), (104, 132, 136)

BLANC, ZINC = (236, 236, 230), (138, 144, 150)


def front(F, a, b, poser=None):
    """Repère posé en `a`, x vers `b`, la façade regardant à droite de ce sens."""
    return Repere(F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), poser)


def cadran(R, x, z, ray, d):
    """Cadran blanc sans marque : cercle de fer, douze repères, deux aiguilles."""
    rond = lambda r, e, c: R.plan([(x + r * math.cos(2 * math.pi * k / 24), d - e, z + r * math.sin(2 * math.pi * k / 24)) for k in range(24)], c, (0, -1, 0))
    rond(ray + 0.3, 0.06, OMBRE); rond(ray + 0.08, 0.1, FER); rond(ray, 0.14, BLANC)
    def trait(a, r0, r1, g, e): u, w = math.cos(a), math.sin(a); R.plan([(x + u * r - w * s, d - e, z + w * r + u * s) for r, s in ((r0, -g), (r1, -g), (r1, g), (r0, g))], FER, (0, -1, 0))
    for k in range(12): trait(math.pi * k / 6, ray * 0.78, ray * 0.94, 0.06 if k % 3 else 0.1, 0.17)
    trait(math.radians(62), -0.2, ray * 0.74, 0.07, 0.2); trait(math.radians(150), -0.2, ray * 0.5, 0.11, 0.2)


def passerelle_fer(F, f):
    """Passerelle de fer à treillis, galerie vitrée et toit à deux pans, de `a` à `b`."""
    a, b = f['a'], f['b']; L = math.dist(a, b); w = f['large'] / 2; z0, z1 = f['z0'], f['z1']; R = Repere(F, *a, math.atan2(b[1] - a[1], b[0] - a[0])); nb = max(3, round(L / 2.6)); p = L / nb
    R.bloc(0, -w, L, w, z0, z0 + 0.45, FER, 'hbsn'); R.bloc(0, -w + 0.15, L, w - 0.15, z0 + 1.9, z1 - 0.3, VERRE_CLAIR, 'sn'); R.bloc(0, -w + 0.12, L, w - 0.12, z0 + 0.45, z0 + 1.9, (70, 76, 84), 'sn'); R.bloc(0, -w - 0.1, L, w + 0.1, z1 - 0.3, z1, FER, 'bsn')
    for s in (-1, 1):
        R.plan([(0, s * (w + 0.25), z1), (L, s * (w + 0.25), z1), (L, 0, z1 + 1.3), (0, 0, z1 + 1.3)], ZINC, (0, s * 0.5, 1)); y = s * (w + 0.02)
        for i in range(nb + 1): R.plan([(i * p - 0.09, y, z0), (i * p + 0.09, y, z0), (i * p + 0.09, y, z1), (i * p - 0.09, y, z1)], FER, (0, s, 0))
        for i in range(nb):
            for u, v in ((i * p, i * p + p), (i * p + p, i * p)): R.plan([(u - 0.07, y, z0 + 0.4), (u + 0.07, y, z0 + 0.4), (v + 0.07, y, z0 + 1.9), (v - 0.07, y, z0 + 1.9)], FER, (0, s, 0))


def edicule(R, hw, hh, h, glace):
    """Petit pavillon de verre et d'acier (accès du sous-sol), qu'on voit au travers. `glace(points)` pose une vitre."""
    R.bloc(-hw, -hh, hw, hh, 0, 0.3, (150, 148, 142), 'snoe'); R.bloc(-hw - 0.4, -hh - 0.4, hw + 0.4, hh + 0.4, h - 0.4, h, METAL, 'hbsnoe')
    x, y = hw - 0.05, hh - 0.05; C = [(-x, -y), (x, -y), (x, y), (-x, y)]; R.plan([(*q, 0.31) for q in C], (74, 74, 74), (0, 0, 1)); R.plan([(-x * 0.5, y * 0.8, 0.32), (x * 0.5, y * 0.8, 0.32), (x * 0.5, -y * 0.5, 0.32), (-x * 0.5, -y * 0.5, 0.32)], (24, 24, 26), (0, 0, 1))      # la trémie de l'escalier
    for a, b in zip(C, C[1:] + C[:1]): glace([(*R.p(*q), z) for q, z in ((a, 0.3), (b, 0.3), (b, h - 0.4), (a, h - 0.4))])
    for a, b, faces in ((-1, 1, 'x'), (0, 0, 'y')):
        L, D = (hw, hh) if faces == 'x' else (hh, hw); nb = max(2, round(2 * L / 2.2))
        for i in range(nb + 1):
            s = -L + 2 * L * i / nb
            for e in (-D, D): (lambda q: R.bloc(*q, 0.3, h - 0.4, BLANC, 'snoe'))((s - 0.06, e - 0.06, s + 0.06, e + 0.06) if faces == 'x' else (e - 0.06, s - 0.06, e + 0.06, s + 0.06))
    R.solide(0, 0, hw, hh, 'zone-pavillon', h)


def abri(R, glace):
    """Abri d'arrêt : dos et côtés de verre, toit mince, assise haute ; aucun panneau. Ouvert vers -y.
    T557 : le toit est à 2,68 m, au-dessus de la caméra à pied (2,35 m) ; à 2,3 m elle entrait dans son épaisseur et n'en voyait plus que la tranche, flottante.
    T571 : son dos est la glace des vitrines (`glace(points)`), sans texture ni appel de plus ; c'était un panneau gris plein qui cachait les boutiques."""
    glace([(*R.p(x, 0.62), z) for x, z in ((-2.05, 0.25), (2.05, 0.25), (2.05, 2.4), (-2.05, 2.4))]); R.bloc(-2.3, -0.8, 2.3, 0.8, 2.68, 2.8, (84, 88, 92), 'hbsnoe'); R.bloc(-1.5, 0.25, 1.5, 0.5, 0.7, 0.76, (120, 104, 82), 'hbsoe')
    for x in (-2.1, 0.0, 2.1): R.bloc(x - 0.05, 0.55, x + 0.05, 0.65, 0, 2.68, (84, 88, 92), 'snoe')
    R.solide(0, 0.45, 2.15, 0.25, 'zone-pavillon', 2.8)


def autocar(R, c=(226, 224, 214)):
    """Autocar à l'arrêt, sans numéro ni publicité, long de 12 m le long de x."""
    R.bloc(-6, -1.25, 6, 1.25, 0.35, 1.25, (84, 104, 98), 'snoeb'); R.bloc(-6, -1.25, 6, 1.25, 1.25, 2.95, c, 'hsnoe')
    for s in (-1, 1):
        for i in range(6): x = -5.6 + i * 1.88; R.plan([(x, s * 1.27, 1.45), (x + 1.7, s * 1.27, 1.45), (x + 1.7, s * 1.27, 2.55), (x, s * 1.27, 2.55)], (52, 60, 66), (0, s, 0))
        for x in (-3.8, 3.6): R.plan([(x + 0.5 * math.cos(math.pi * k / 3), s * 1.28, 0.5 + 0.5 * math.sin(math.pi * k / 3)) for k in range(6)], (30, 30, 32), (0, s, 0))
        R.plan([(s * 6.02, -1.1, 1.35), (s * 6.02, 1.1, 1.35), (s * 6.02, 1.1, 2.7), (s * 6.02, -1.1, 2.7)], (52, 60, 66), (s, 0, 0))
        for y in (-0.9, 0.9): R.plan([(s * 6.03, y - 0.18, 0.7), (s * 6.03, y + 0.18, 0.7), (s * 6.03, y + 0.18, 0.9), (s * 6.03, y - 0.18, 0.9)], (240, 236, 214) if s > 0 else (150, 36, 32), (s, 0, 0))
    R.solide(0, 0, 6, 1.25, 'zone-pavillon', 3.0)


def barriere(R, L, c=(58, 66, 62), pas=1.9, dos=True):
    """Barrière basse de ville le long de x, 1 m de haut : poteaux, deux lisses, une diagonale par travée, alternée."""
    k = max(1, round(L / pas)); p = L / k
    for i in range(k + 1): x = i * p; R.bloc(x - 0.05, -0.05, x + 0.05, 0.05, 0, 1.05, c, 'hsnoe' if dos else 'hs')
    for z in (0.22, 0.92): R.bloc(0, -0.03, L, 0.03, z, z + 0.07, c, 'hsn' if dos else 'hs')
    for i in range(k):
        for a, b in ((0.25, 0.92), (0.92, 0.25))[i % 2:i % 2 + 1]:
            for s in (-1, 1) if dos else (-1,): R.plan([(i * p, s * 0.02, a), (i * p + p, s * 0.02, b), (i * p + p, s * 0.02, b + 0.06), (i * p, s * 0.02, a + 0.06)], c, (0, s, 0))
    R.solide(L / 2, 0, L / 2, 0.1, 'zone-borne', 1.0)


def potelets(F, solide, a, b, n):
    """Rangée de `n` potelets d'acier brossé au bord d'un parvis (T453)."""
    for k in range(n):
        x, y = (a[i] + (b[i] - a[i]) * k / max(1, n - 1) for i in (0, 1)); F.prisme(x, y, 0.055, 0.055, 0, 0.98, 6, (158, 160, 160)); F.prisme(x, y, 0.055, 0.0, 0.98, 1.02, 6, (190, 192, 192)); solide(x, y, 0.07, 0.07, 'zone-potelet', 1.0)
