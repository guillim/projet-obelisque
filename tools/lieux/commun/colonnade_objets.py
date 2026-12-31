"""T823 : deux objets de la place du Louvre dessinés d'après photo, en couleurs de sommet (aucune texture, aucun appel de plus).
- Entourage Guimard de la station Louvre-Rivoli (Panoramax 8c95b971, 1c1a1f6b, 9c44d661, 8dc667c6, f5f1cb82 ; inscrit en 2016, PA00085988) : bordure
  de pierre claire, garde-corps de fonte vert-de-gris à écussons sur trois côtés, arceau porteur du panneau « METROPOLITAIN », deux lampes ambrées ;
  au fond le plan vert à fronton jaune. L'entrée regarde la rue de Rivoli. Cotes estimées à l'œil. Ni carte ni sigle sur le plan.
- Stèle de verre de la pelouse nord (OpenStreetMap n8629879559 ; Panoramax d8caa2d1, d3a6b5d9, 54109eef) : lame verte à tête ronde, texte illisible."""
import math

import enseignes_rue as ER
from zones_outils import SLAB_H

BRONZE, CLAIR, OMBRE, PIERRE = (86, 128, 112), (138, 182, 162), (42, 68, 58), (206, 192, 166)
AMBRE, CREME, ENCRE, PLAN_V, JAUNE = (236, 130, 38), (232, 222, 146), (24, 44, 34), (34, 122, 92), (222, 200, 84)
NOM = 'METROPOLITAIN'


def tige(F, pts, c, n=6):
    """Tube de fonte dans un plan x, z : `pts` [(x, y, z, rayon)], sections en travers du trajet."""
    A = []
    for i, (x, y, z, r) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; tx, tz = b[0] - a[0], b[2] - a[2]; l = math.hypot(tx, tz) or 1.0; tx, tz = tx / l, tz / l
        A.append([(x + tz * r * math.cos(q), y + r * math.sin(q), z - tx * r * math.cos(q)) for q in (math.tau * k / n for k in range(n))])
    for U, W, p, q in zip(A, A[1:], pts, pts[1:]):
        for k in range(n):
            Z = [U[k], U[(k + 1) % n], W[(k + 1) % n], W[k]]; F.plan(Z, c, [sum(v[j] for v in Z) / 4 - (p[j] + q[j]) / 2 for j in range(3)])


def ecusson(F, P, d):
    """Un écusson de fonte et ses deux volutes, vu d'un côté : `P(t, z, e)` donne le point, `d` la direction vers l'œil."""
    f = lambda Q, c, e: F.plan([P(t, z, e) for t, z in Q], c, d)
    f([(-0.12, 0.44), (0.12, 0.44), (0.2, 0.62), (0.19, 0.86), (0.1, 0.97), (-0.1, 0.97), (-0.19, 0.86), (-0.2, 0.62)], BRONZE, 0.03)
    f([(-0.06, 0.52), (0.06, 0.52), (0.12, 0.66), (0.1, 0.84), (0.0, 0.9), (-0.1, 0.84), (-0.12, 0.66)], CLAIR, 0.045)
    f([(-0.035, 0.6), (0.035, 0.6), (0.05, 0.72), (0.0, 0.8), (-0.05, 0.72)], OMBRE, 0.055)
    for s in (-1, 1): f([(s * 0.2, 0.8), (s * 0.36, 0.95), (s * 0.36, 0.99), (s * 0.17, 0.88)], BRONZE, 0.02); f([(s * 0.14, 0.48), (s * 0.36, 0.38), (s * 0.36, 0.42), (s * 0.17, 0.56)], BRONZE, 0.02)


def mots(F, y, z0, haut, large, v):
    """Le nom en traits, centré, lu du côté `v` ; les hautes lettres du début et du milieu, comme sur l'original."""
    u = [ER.glyphe(c)[0] for c in NOM]; k = large / (sum(u) + 0.2 * (len(u) - 1)); s = -large / 2; e = 0.021
    for i, (c, w) in enumerate(zip(NOM, u)):
        kz = haut * (1.12 if i in (0, 6) else 0.94)
        for Q in ER.glyphe(c)[1]:
            pas = max(1, len(Q) // 6); Q = Q[::pas] + ([Q[-1]] if (len(Q) - 1) % pas else [])
            for a, b in zip(Q, Q[1:]):
                xa, za, xb, zb = s + a[0] * k, z0 + a[1] * kz, s + b[0] * k, z0 + b[1] * kz; L = math.hypot(xb - xa, zb - za) or 1.0; tx, tz = (xb - xa) / L, (zb - za) / L; m = 0.008
                F.plan([(-v * p, y, q) for p, q in ((xa - tx * m + tz * e, za - tz * m - tx * e), (xb + tx * m + tz * e, zb + tz * m - tx * e), (xb + tx * m - tz * e, zb + tz * m + tx * e), (xa - tx * m - tz * e, za - tz * m + tx * e))], ENCRE, (0, v, 0))
        s += (w + 0.2) * k


def guimard(F, solide):
    """L'entourage, entrée vers +y (Rivoli), autour de l'origine de `F`."""
    X, Y, S = 1.12, 2.0, SLAB_H; sol = lambda x0, y0, x1, y1, z, c: F.plan([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], c, (0, 0, 1))
    sol(-X, -Y, X, Y, S + 0.015, (14, 14, 16))
    # les marches s'assombrissent en descendant vers le fond
    for j in range(7): t = 1 - j / 7.5; y = Y - 0.3 * (j + 1); sol(-X, y, X, y + 0.24, S + 0.025, tuple(int(q * t * t) for q in (176, 170, 158)))
    for x0, y0, x1, y1 in ((-X - 0.13, -Y - 0.13, -X + 0.09, Y + 0.1), (X - 0.09, -Y - 0.13, X + 0.13, Y + 0.1), (-X + 0.09, -Y - 0.13, X - 0.09, -Y + 0.09)): F.bloc(x0, y0, x1, y1, 0, S + 0.3, PIERRE, 'hsnoe')
    for a, b, d in (((-X, -Y), (-X, Y - 0.1), (1, 0)), ((X, -Y), (X, Y - 0.1), (1, 0)), ((-X, -Y), (X, -Y), (0, 1))):
        L = math.dist(a, b); n = round(L / 0.76); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        for k in range(n + 1):
            x, y = a[0] + t[0] * L * k / n, a[1] + t[1] * L * k / n
            if k or d[0]: F.prisme(x, y, 0.035, 0.022, 0.3, 1.12, 5, BRONZE)
            if k == n: continue
            m = L * (k + 0.5) / n; w = L / n / 2
            for v in (-1, 1): ecusson(F, lambda q, z, e: (a[0] + t[0] * (m + q * w / 0.38) + d[0] * v * e, a[1] + t[1] * (m + q * w / 0.38) + d[1] * v * e, z + S), (d[0] * v, d[1] * v, 0))
        # deux lisses qui font le tour
        for z, e in ((0.36, 0.018), (1.06, 0.026)): F.bloc(min(a[0], b[0]) - e, min(a[1], b[1]) - e, max(a[0], b[0]) + e, max(a[1], b[1]) + e, z + S, z + S + 0.04, BRONZE, 'hbsnoe')
    y = Y + 0.02
    for s in (-1, 1):
        # le pied évasé, la tige, puis la lampe en bouton sous ses sépales
        tige(F, [(s * x, y, z, r) for x, z, r in ((X + 0.05, 0.0, 0.17), (X + 0.03, 0.3, 0.1), (X, 1.1, 0.07), (X + 0.02, 2.2, 0.06), (X + 0.1, 3.1, 0.05), (X + 0.14, 3.75, 0.045), (X + 0.1, 4.12, 0.04), (X - 0.02, 4.22, 0.05), (X - 0.12, 4.14, 0.06))], BRONZE)
        x = s * (X - 0.12)
        for r0, r1, z0, z1, c in ((0.15, 0.05, 4.08, 4.2, OMBRE), (0.13, 0.15, 3.9, 4.08, AMBRE), (0.03, 0.13, 3.72, 3.9, AMBRE)): F.prisme(x, y, r0, r1, z0, z1, 6, c)
        # l'arceau qui part de la tige et porte le panneau, dessus et dessous
        tige(F, [(s * u, y, z, r) for u, z, r in ((X, 2.0, 0.06), (X - 0.05, 2.45, 0.055), (X - 0.2, 2.85, 0.05), (X - 0.45, 3.08, 0.048), (0.45, 3.17, 0.042), (0.0, 3.2, 0.042))], BRONZE)
        tige(F, [(s * u, y, z, r) for u, z, r in ((X - 0.1, 2.62, 0.035), (X - 0.24, 2.6, 0.035), (0.55, 2.52, 0.035), (0.0, 2.5, 0.035))], BRONZE, 5)
        F.prisme(s * (X - 0.4), y, 0.08, 0.04, 3.04, 3.18, 5, BRONZE)
    o = [(sx * u, z) for sx, L in ((1, ((0.7, 2.58), (0.83, 2.68), (0.88, 2.85), (0.8, 3.0), (0.6, 3.08))), (-1, ((0.6, 3.08), (0.8, 3.0), (0.88, 2.85), (0.83, 2.68), (0.7, 2.58)))) for u, z in L]
    for v in (-1, 1): F.plan([(u * 1.04, y + v * 0.022, 2.83 + (z - 2.83) * 1.12) for u, z in o], BRONZE, (0, v, 0)); F.plan([(u, y + v * 0.032, z) for u, z in o], CREME, (0, v, 0)); mots(F, y + v * 0.04, 2.7, 0.27, 1.42, v)
    # au fond, le plan : cadre, panneau vert à anneau clair, fronton jaune
    y = -Y; F.bloc(-0.52, y - 0.05, 0.52, y + 0.05, S + 1.12, S + 2.02, BRONZE, 'hbsnoe')
    for v in (-1, 1):
        f = lambda Q, c, e: F.plan([(p, y + v * e, S + z) for p, z in Q], c, (0, v, 0))
        f([(-0.46, 1.18), (0.46, 1.18), (0.46, 1.96), (-0.46, 1.96)], PLAN_V, 0.054); rond = lambda r: [(r * math.cos(math.tau * i / 14), 1.56 + r * math.sin(math.tau * i / 14)) for i in range(14)]
        f(rond(0.29), (206, 220, 206), 0.058); f(rond(0.25), PLAN_V, 0.062); f([(-0.5, 2.0), (0.5, 2.0), (0.4, 2.13), (0.0, 2.2), (-0.4, 2.13)], BRONZE, 0.03); f([(-0.4, 2.02), (0.4, 2.02), (0.3, 2.11), (0.0, 2.15), (-0.3, 2.11)], JAUNE, 0.036)
    solide(0.0, -0.02, X + 0.13, Y + 0.12, 'zone-borne', 1.1); [solide(s * (X + 0.04), Y + 0.02, 0.1, 0.1, 'zone-potelet', 4.2) for s in (-1, 1)]


STELE = (17.95, 43.3)                                                              # [O] 40 cm à l'est du point du relevé, derrière sa barrière


def stele(self):
    """Lame de verre vert de 2,5 m sur 0,75 (estimé d'après les passants de la photo), large face au nord et au sud."""
    F = self.F; x, y = STELE; e = 0.05; verre, bord, trait = (112, 148, 132), (176, 208, 192), (150, 182, 166); w = 0.375; z0, zc = 0.12, 2.15
    F.bloc(x - 0.55, y - 0.3, x + 0.55, y + 0.3, 0, 0.12, (150, 146, 138), 'hsnoe')
    T = [(-w, z0), (w, z0)] + [(w * math.cos(math.pi * i / 10), zc + w * math.sin(math.pi * i / 10)) for i in range(11)]
    for v in (-1, 1):
        F.plan([(x + p, y + v * e, z) for p, z in T], verre, (0, v, 0))
        for i in range(9): z = 1.95 - i * 0.13; l = (0.24, 0.27, 0.2, 0.26, 0.27, 0.22, 0.26, 0.18, 0.1)[i]; F.plan([(x - l, y + v * (e + 0.004), z), (x + l, y + v * (e + 0.004), z), (x + l, y + v * (e + 0.004), z + 0.035), (x - l, y + v * (e + 0.004), z + 0.035)], trait, (0, v, 0))
    for (p, a), (q, b) in zip(T[1:], T[2:] + T[:1]): F.plan([(x + p, y - e, a), (x + p, y + e, a), (x + q, y + e, b), (x + q, y - e, b)], bord, ((p + q) / 2, 0, max(0.0, (a + b) / 2 - zc)))
    self.solide(x, y, 0.55, 0.3, 'zone-borne', 2.5); self.ombre(x, y, 0.4, 0.08, 2.4, 0.6)
