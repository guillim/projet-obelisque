"""Autour des jardins des Champs-Élysées (T562), d'après photos et relevé : grille du Coq, théâtre Marigny, rocher de Clemenceau, vasque des trois fontaines.
Volumes à couleurs de sommet, comme les palais ; chaque pièce se dessine dans un repère `R`, 0 au sol."""
import math

from champs_bords import baie
from palais import CLAIRE, OMBRE, PIERRE, dome
from repere import Repere

FER_VERT, DORE, BLANC, GRIS = (24, 52, 44), (222, 170, 58), (233, 229, 217), (126, 134, 138)


def ruban(R, pts, e, c, y=0.0, deux=True):
    """Fer plat le long de `pts` [(x, z)], large de `e`, vu des deux côtés."""
    for (xa, za), (xb, zb) in zip(pts, pts[1:]):
        l = math.hypot(xb - xa, zb - za) or 1.0; u, v = -(zb - za) / l * e / 2, (xb - xa) / l * e / 2; q = [(xa + u, y, za + v), (xb + u, y, zb + v), (xb - u, y, zb - v), (xa - u, y, za - v)]
        for s in (-1, 1) if deux else (-1,): R.plan(q, c, (0, s, 0))


def losange(R, x, z, a, b, c, y=0.0):
    """Ornement doré : quatre pans autour d'une arête, des deux côtés."""
    for s in (-1, 1):
        for p, q in (((-a, 0), (0, b)), ((0, b), (a, 0)), ((a, 0), (0, -b)), ((0, -b), (-a, 0))): R.plan([(x + p[0], y, z + p[1]), (x + q[0], y, z + q[1]), (x, y + s * 0.35 * a, z)], c, (p[0] + q[0], s * 2 * (a + b), p[1] + q[1]))


def grille_du_coq(R, solide, cote=12.0):
    """Porte de fer vert sombre et or : deux piles ajourées, arc surmonté de l'écu et du coq, deux vantaux, deux travées basses, puis la grille à pointes dorées.
    La rue est vers -y ; x le long de la grille, 0 au milieu de la porte."""
    X, H, r = 2.75, 5.0, 2.45                                                       # axe des piles, leur hauteur, rayon de l'arc
    for s in (-1, 1):
        for x, h, l in ((s * X, H, 0.3), (s * 5.05, 3.0, 0.22)):
            R.bloc(x - l - 0.08, -l - 0.08, x + l + 0.08, l + 0.08, 0, 0.45, FER_VERT, 'hsnoe'); R.bloc(x - l, -l, x + l, l, 0.45, h, FER_VERT, 'snoe'); R.bloc(x - l - 0.14, -l - 0.14, x + l + 0.14, l + 0.14, h - 0.14, h + 0.14, DORE, 'hbsnoe')
            for f in (-1, 1):
                for u in (-0.55, 0.55): R.plan([(x + u * l - 0.03, f * (l + 0.015), 0.7), (x + u * l + 0.03, f * (l + 0.015), 0.7), (x + u * l + 0.03, f * (l + 0.015), h - 0.4), (x + u * l - 0.03, f * (l + 0.015), h - 0.4)], DORE, (0, f, 0))
            losange(R, x, h + 0.55, 0.26, 0.45, DORE)
        R.bloc(s * 3.9 - 0.86, -0.03, s * 3.9 + 0.86, 0.03, 0.15, 1.9, FER_VERT, 'hsn'); ruban(R, [(s * 3.05, 2.75), (s * 4.85, 2.75)], 0.1, FER_VERT); ruban(R, [(s * 3.05, 3.7), (s * 3.5, 3.05), (s * 4.2, 2.85), (s * 4.85, 3.1)], 0.09, FER_VERT)
        for k in range(5): x = s * (3.25 + k * 0.33); ruban(R, [(x, 1.9), (x, 2.75)], 0.05, FER_VERT)
        # vantail : tôle pleine en bas, barreaux qui montent en cavalier vers le milieu, feuillages dorés
        R.bloc(min(s * 0.03, s * 2.42), -0.03, max(s * 0.03, s * 2.42), 0.03, 0.12, 1.75, FER_VERT, 'hsn'); T = lambda x: 2.75 + 0.85 * (1 - x / 2.42) ** 1.5
        for k in range(8): x = 0.12 + k * 0.31; ruban(R, [(s * x, 1.75), (s * x, T(x))], 0.055, FER_VERT)
        ruban(R, [(s * x, T(x)) for x in (0.06, 0.5, 1.1, 1.8, 2.42)], 0.09, FER_VERT); ruban(R, [(s * 0.04, 1.75), (s * 0.04, 3.9)], 0.08, FER_VERT); losange(R, s * 0.52, 2.5, 0.16, 0.6, DORE); losange(R, s * 0.3, 3.35, 0.22, 0.3, DORE)
        for x in (1.05, 1.67, 2.29): losange(R, s * x, T(x) + 0.12, 0.05, 0.14, DORE)
    losange(R, 0, 4.1, 0.3, 0.32, DORE)
    # arc à double bandeau, volutes, écu, coq
    A = lambda q, k, n=12: (-q * math.cos(math.pi * k / n), 3.0 + 1.06 * q * math.sin(math.pi * k / n))
    for q, e, c in ((r, 0.11, FER_VERT), (r + 0.17, 0.08, DORE), (r + 0.42, 0.14, FER_VERT)): ruban(R, [A(q, k) for k in range(13)], e, c)
    for k in range(2, 11): ruban(R, [A(r + 0.05, k), A(r + 0.36, k)], 0.07, FER_VERT)
    for s in (-1, 1): ruban(R, [(s * 2.3, 5.05), (s * 1.9, 5.7), (s * 1.45, 5.75), (s * 1.4, 5.4), (s * 1.75, 5.35)], 0.09, FER_VERT); ruban(R, [(s * 1.25, 5.75), (s * 0.95, 6.5), (s * 1.2, 6.95), (s * 1.35, 6.6)], 0.09, FER_VERT); losange(R, s * 0.82, 6.35, 0.12, 0.55, DORE); ruban(R, [(s * 0.7, 6.9), (s * 0.4, 7.15), (0, 7.2)], 0.1, DORE)
    for f in (-1, 1): R.plan([(x, f * 0.12, z) for x, z in ((-0.5, 6.95), (0.5, 6.95), (0.5, 6.2), (0.28, 5.75), (0, 5.55), (-0.28, 5.75), (-0.5, 6.2))], DORE, (0, f, 0)); R.plan([(x, f * 0.14, z) for x, z in ((-0.36, 6.82), (0.36, 6.82), (0.36, 6.25), (0, 5.8), (-0.36, 6.25))], FER_VERT, (0, f, 0)); R.plan([(x, f * 0.16, z) for x, z in ((-0.2, 6.7), (0.2, 6.7), (0.2, 6.3), (0, 6.05), (-0.2, 6.3))], DORE, (0, f, 0))
    coq(R, 0, 7.2)
    # grille basse de part et d'autre, pointes dorées
    for s in (-1, 1):
        n = round((cote - 5.3) / 0.42)
        for z in (0.3, 1.95): ruban(R, [(s * 5.3, z), (s * cote, z)], 0.07, FER_VERT)
        for k in range(n + 1): x = s * (5.3 + (cote - 5.3) * k / n); ruban(R, [(x, 0), (x, 2.2)], 0.045, FER_VERT); R.plan([(x - 0.05, 0, 2.2), (x + 0.05, 0, 2.2), (x, 0, 2.46)], DORE, (0, -1, 0))
    solide(0, 0, cote, 0.35, 'zone-borne', 3.0)


def coq(R, x, z):
    """Le coq d'or, de profil, ailes ouvertes : plaques épaisses, reconnaissable à la queue en faucille et à la crête."""
    for s in (-1, 1):
        y = s * 0.09; P = lambda q, c=DORE: R.plan([(x + u, y, z + v) for u, v in q], c, (0, s, 0))
        P([(-0.3, 0.25), (0.05, 0.12), (0.32, 0.4), (0.3, 0.75), (0.1, 0.7), (-0.2, 0.55)]); P([(0.12, 0.6), (0.34, 0.6), (0.36, 0.98), (0.2, 1.02)]); P([(0.34, 0.92), (0.52, 0.84), (0.35, 0.8)]); P([(0.18, 1.0), (0.2, 1.17), (0.28, 1.06), (0.33, 1.15), (0.38, 0.97)], (196, 120, 44))
        P([(-0.2, 0.5), (-0.42, 1.0), (-0.68, 1.02), (-0.85, 0.72), (-0.66, 0.76), (-0.5, 0.6), (-0.34, 0.28)]); P([(-0.05, 0.6), (-0.3, 1.1), (-0.08, 1.05), (0.12, 0.66)]); P([(-0.02, 0.0), (0.08, 0.0), (0.08, 0.2), (-0.02, 0.2)])


def marigny(R):
    """Théâtre Marigny : rotonde blanche à douze pans (relevé), rez-de-chaussée sous auvents rayés, fenêtres basses à l'étage, haut mur aveugle, toit bas à
    lanternon ; à l'est, l'entrée : avant-corps à pilastres et fronton. Origine au centre de la rotonde, x vers l'est."""
    r, h = 22.6, 14.2; P = lambda k, d=0.0: ((r + d) * math.cos(math.radians(15 + 30 * k)), (r + d) * math.sin(math.radians(15 + 30 * k)))
    for k in range(12):
        a, b = P(k - 1), P(k); am = math.radians(30 * k); n = (math.cos(am), math.sin(am)); vu = n[0] > -0.6
        Q = lambda t, d, z: (a[0] + (b[0] - a[0]) * t + n[0] * d, a[1] + (b[1] - a[1]) * t + n[1] * d, z); F = lambda t0, t1, z0, z1, d, c, q=1.0: R.plan([Q(t0, d, z0), Q(t1, d, z0), Q(t1, d, z1), Q(t0, d, z1)], c, (*n, 0), q)
        F(0, 1, 0, h, 0, BLANC); F(-0.02, 1.02, h - 0.9, h, 0.55, BLANC); R.plan([Q(0, 0, h - 0.9), Q(1, 0, h - 0.9), Q(1, 0.55, h - 0.9), Q(0, 0.55, h - 0.9)], OMBRE, (0, 0, -1)); R.plan([Q(0, 0.55, h), Q(1, 0.55, h), Q(0.8, -3, h), Q(0.2, -3, h)], GRIS, (0, 0, 1))
        R.plan([Q(0, 0, h), Q(1, 0, h), (0.36 * b[0], 0.36 * b[1], 18.4), (0.36 * a[0], 0.36 * a[1], 18.4)], GRIS, (*n, 2), 0.94 + 0.06 * (k % 2))
        F(0, 1, 7.6, 8.0, 0.3 if vu else 0.1, CLAIRE); F(0.1, 0.9, 8.9, h - 2.3, 0.08, PIERRE)      # bandeau et table lisse du mur aveugle, sur les douze pans
        for t in (0.2, 0.5, 0.8): F(t - 0.07, t + 0.07, 4.9, 6.9, 0.05, (70, 76, 80))
        if not vu: continue                                                          # T855 : les trois pans de l'ouest, vus du Rond-Point, sans pilastres ni auvents
        F(0, 1, h - 1.6, h - 1.3, 0.12, OMBRE)
        for t in (0.0, 0.93): F(t, t + 0.07, 0, h - 1.6, 0.16, CLAIRE)
        for t in (0.2, 0.5, 0.8): F(t - 0.1, t + 0.1, 6.9, 7.15, 0.2, CLAIRE)
        if k in (0, 1, 11): continue
        F(0.08, 0.92, 0, 3.0, 0.06, (52, 50, 48))
        for i in range(8): t0, t1 = 0.08 + 0.105 * i, 0.08 + 0.105 * (i + 1); R.plan([Q(t0, 0.1, 3.9), Q(t1, 0.1, 3.9), Q(t1, 2.6, 2.9), Q(t0, 2.6, 2.9)], (228, 226, 220) if i % 2 else (112, 112, 114), (*n, 2))
    R.prisme(0, 0, 8.2, 8.0, 18.2, 20.0, 12, BLANC); dome(R, 0, 0, 8.4, 20.0, 2.6, GRIS, 12, 2, None); R.prisme(0, 0, 0.9, 0.05, 22.4, 25.0, 4, GRIS)
    # entrée vers l'avenue de Marigny : quatre pilastres, trois hautes baies, fronton, auvent de verre
    x0, x1, w, hc = 19.0, 31.4, 10.4, 9.4; R.bloc(x0, -w, x1, w, 0, hc, BLANC, 'sne'); R.bloc(x0, -w - 0.4, x1 + 0.4, w + 0.4, hc, hc + 0.9, CLAIRE, 'hbsne')
    for y in (-w + 0.6, -3.6, 3.6, w - 0.6): R.bloc(x1, y - 0.5, x1 + 0.3, y + 0.5, 0, hc, CLAIRE, 'sne')
    for y in (-6.6, 0.0, 6.6):
        q = Repere(R, x1 + 0.02, y, -math.pi / 2); baie(q, 0, 3.0, 4.4, 8.2)
        for k in (-1, 1): R.plan([(x1 + 0.09, y + k * 0.75 - 0.05, 4.4), (x1 + 0.09, y + k * 0.75 + 0.05, 4.4), (x1 + 0.09, y + k * 0.75 + 0.05, 8.2), (x1 + 0.09, y + k * 0.75 - 0.05, 8.2)], CLAIRE, (1, 0, 0))
        R.plan([(x1 + 0.05, y - 1.5, 0), (x1 + 0.05, y + 1.5, 0), (x1 + 0.05, y + 1.5, 3.2), (x1 + 0.05, y - 1.5, 3.2)], (92, 66, 44), (1, 0, 0)); R.plan([(x1 + 0.07, y - 0.05, 0), (x1 + 0.07, y + 0.05, 0), (x1 + 0.07, y + 0.05, 3.2), (x1 + 0.07, y - 0.05, 3.2)], (52, 38, 28), (1, 0, 0))
    R.plan([(x1 + 0.3, -6.4, hc + 0.9), (x1 + 0.3, 6.4, hc + 0.9), (x1 + 0.3, 0, hc + 3.7)], BLANC, (1, 0, 0)); R.bloc(x1, -7.6, x1 + 2.8, 7.6, 3.5, 3.75, (74, 84, 80), 'hbsne')
    for s in (-1, 1): R.plan([(x0, s * 6.8, hc + 0.9), (x1 + 0.7, s * 6.8, hc + 0.9), (x1 + 0.7, 0, hc + 4.0), (x0, 0, hc + 4.0)], GRIS, (0, s, 2)); R.plan([(x1 + 0.7, s * 6.8, hc + 0.9), (x1 + 0.7, 0, hc + 4.0), (x1 + 0.7, 0, hc + 3.4), (x1 + 0.7, s * 5.6, hc + 0.9)], CLAIRE, (1, 0, 0))


def rocher(R, solide):
    """Bloc de grès couché, surplombant à un bout, dessus en pente douce : le socle de Clemenceau. Rend la hauteur sous les pieds."""
    n = 15; rangs = ((2.6, 1.6, 0.0, 0.10), (3.15, 1.95, 0.45, 0.14), (3.2, 2.0, 0.95, 0.12), (2.75, 1.7, 1.38, 0.10), (1.75, 1.05, 1.6, 0.05)); C = ((78, 75, 64), (104, 98, 82), (120, 113, 94), (134, 127, 106))
    def P(i, k):
        k %= n; a, b, z, v = rangs[i]; t = 2 * math.pi * k / n; q = 1 + v * math.sin(k * 2.4 + i * 1.3) + 0.6 * v * math.sin(k * 5.1 + i * 2.9); return a * q * math.cos(t) - 0.5 - 0.12 * z, b * q * math.sin(t), z + (0.13 * math.sin(k * 1.7 + i) - 0.12 * math.cos(t) * z if 0 < i < 4 else 0)
    for i in range(4):
        for k in range(n):
            v = (math.cos(2 * math.pi * (k + 0.5) / n), math.sin(2 * math.pi * (k + 0.5) / n), 0.5 * i - 0.2)
            for q in ((P(i, k), P(i, k + 1), P(i + 1, k + 1)), (P(i, k), P(i + 1, k + 1), P(i + 1, k))): R.plan(q, C[i], v, 0.84 + 0.3 * ((k * 7 + i * 3 + len(q)) % 5) / 4)
    for k in range(n): R.plan([P(4, k), P(4, k + 1), (-0.5, 0, 1.64)], C[3], (0, 0, 1), 0.95 + 0.1 * (k % 2))
    [solide(-0.5, 0, a, b, 'zone-statue', 5.0) for a, b in ((3.35, 1.15), (2.55, 1.8), (1.5, 2.25))]; return 1.6


def vasque(R):
    """Fontaine des jardins : pied mouluré, vasque de pierre large et plate, dé au milieu, où s'assoit une figure de bronze vert (champs.py)."""
    B = (172, 166, 146); C = lambda r, z, c, n=12: R.plan([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)], c, (0, 0, 1))
    for r0, r1, z0, z1, n in ((0.85, 0.8, 0, 0.4, 8), (0.55, 0.42, 0.4, 1.2, 8), (0.45, 2.15, 1.2, 1.62, 12), (2.3, 2.3, 1.62, 1.8, 12)): R.prisme(0, 0, r0, r1, z0, z1, n, B)
    C(0.8, 0.4, B, 8); C(2.3, 1.8, B); C(2.0, 1.82, (96, 116, 108)); R.bloc(-0.45, -0.45, 0.45, 0.45, 1.8, 2.55, B, 'snoe'); R.bloc(-0.55, -0.55, 0.55, 0.55, 2.55, 2.75, B, 'hbsnoe')
