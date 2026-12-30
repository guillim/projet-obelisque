"""T824, `style.fleuve.cavaliers` : une statue équestre en volumes, sur son socle à gradins ; ni traits, ni harnais ; une inscription si la fiche la donne (`grave`). x vers l'avant du cheval."""
import math

import enseignes_rue as ER
from repere import Repere

BRONZE, MARBRE = (66, 74, 66), (222, 214, 196)
ton = lambda c, k: tuple(min(255.0, v * k) for v in c)


def tube(R, pts, c, n=6):
    """Un membre : `pts` [(x, y, z, demi-largeur, demi-épaisseur)] ; la section est droite sur le trajet, la largeur en travers du cheval."""
    A = []
    for i, p in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; t = [b[j] - a[j] for j in range(3)]; l = math.sqrt(sum(v * v for v in t)); t = [v / l for v in t]
        s = (-t[1], t[0], 0) if abs(t[2]) < 0.2 and abs(t[1]) > abs(t[0]) else (0, 1, 0); o = (t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0])
        A.append([tuple(p[j] + s[j] * p[3] * math.cos(q) + o[j] * p[4] * math.sin(q) for j in range(3)) for q in (2 * math.pi * k / n for k in range(n))])
    for (U, p), (V, q) in zip(zip(A, pts), zip(A[1:], pts[1:])):
        for k in range(n):
            Z = [U[k], U[(k + 1) % n], V[(k + 1) % n], V[k]]; m = [sum(v[j] for v in Z) / 4 - (p[j] + q[j]) / 2 for j in range(3)]; R.plan(Z, c, m)
    for U, p, q in ((A[0], pts[0], pts[1]), (A[-1], pts[-1], pts[-2])): R.plan(U, c, [p[j] - q[j] for j in range(3)])


def suivre(T, sombre, clair):
    """Le roi : bras droit et sceptre levés, couronne, barbe, cape sur la croupe. Ses hommes : jambes en marche, tunique, tête casquée, un bras à la bride, une lance au poing."""
    T((-0.05, -0.44, 4.1, 0.15, 0.15), (0.3, -0.72, 4.0, 0.12, 0.12), (0.62, -0.78, 4.5, 0.08, 0.08), n=5); T((0.6, -0.78, 4.0, 0.04, 0.04), (0.66, -0.78, 5.75, 0.05, 0.05), c=clair, n=4)
    T((0.02, 0, 5.02, 0.22, 0.24), (0.02, 0, 5.3, 0.26, 0.28), c=clair); T((0.16, 0, 4.78, 0.15, 0.1), (0.24, 0, 4.3, 0.07, 0.06), n=5)
    T((-0.24, 0, 4.25, 0.42, 0.14), (-0.7, 0, 3.4, 0.62, 0.2), (-1.5, 0, 2.95, 0.7, 0.16), (-1.95, 0, 2.2, 0.55, 0.1), c=sombre)
    for s in (-1, 1):
        x, y = 1.35, 1.12 * s
        for d in (-1, 1): T((x, y + 0.13 * d, 1.2, 0.15, 0.17), (x + 0.3 * d * s, y + 0.13 * d, 0.14, 0.09, 0.11), n=4)
        T((x, y, 0.8, 0.34, 0.27), (x, y, 1.45, 0.24, 0.2), (x, y, 2.02, 0.32, 0.22), (x, y, 2.22, 0.12, 0.12)); T((x, y, 2.18, 0.12, 0.13), (x + 0.03, y, 2.42, 0.16, 0.18), (x, y, 2.72, 0.04, 0.04), n=5)
        T((x + 0.02, y - 0.3 * s, 2.0, 0.1, 0.1), (x + 0.4, y - 0.42 * s, 2.35, 0.08, 0.08), (x + 0.72, y - 0.75 * s, 2.95, 0.06, 0.06), n=4)
        T((x, y + 0.32 * s, 1.98, 0.1, 0.1), (x + 0.12, y + 0.42 * s, 1.5, 0.08, 0.08), (x + 0.4, y + 0.4 * s, 1.65, 0.06, 0.06), n=4); T((x + 0.4, y + 0.4 * s, 0.14, 0.035, 0.035), (x + 0.36, y + 0.4 * s, 3.5, 0.035, 0.035), c=clair, n=3)
        T((x - 0.2, y, 2.05, 0.28, 0.1), (x - 0.42, y, 0.75, 0.36, 0.08), c=sombre, n=4)


def socle_pierre(R, a, b, z0, H, c, texte):
    """`grave` (T826) : le dé en pierre de taille : assises d'un ton à peine différent et leurs joints, table moulurée de chaque face, `texte` gravé sur les deux longues.
    Les mots viennent des sources ; l'appareil, les moulures, la lettre et les faces qui la portent sont supposés."""
    y0, y1 = z0 + 1.15, z0 + H - 0.55; n = 5; h = (y1 - y0) / n; creux = ton(c, 0.5)
    for N, l, d in (((0, 1), a, b), ((0, -1), a, b), ((1, 0), b, a), ((-1, 0), b, a)):
        P = lambda s, z, e, N=N, d=d: (N[0] * (d + e) - N[1] * s, N[1] * (d + e) + N[0] * s, z)
        pan = lambda s0, s1, u, v, e, k: R.plan([P(s0, u, e), P(s1, u, e), P(s1, v, e), P(s0, v, e)], k, (*N, 0))
        for i in range(n):
            u, v = y0 + h * i, y0 + h * (i + 1); m = 3 if i % 2 else 4; J = [-l + 2 * l * j / m for j in range(m + 1)]
            for j, (p, q) in enumerate(zip(J, J[1:])): pan(p, q, u, v, 0.012, ton(c, 0.95 + 0.09 * ((i * 5 + j * 3) % 7) / 6)); j and pan(p - 0.012, p + 0.012, u, v, 0.02, ton(c, 0.72))
            i and pan(-l, l, u - 0.012, u + 0.012, 0.02, ton(c, 0.72))
        # la table : listel clair, gorge d'ombre en haut, fond lisse
        s, u, v = l - 0.42, z0 + 1.75, z0 + H - 1.05
        for k, (e, f) in enumerate(((0.0, 1.1), (0.1, 0.78), (0.17, 1.02))): pan(-s + e, s - e, u + e, v - e, 0.03 + 0.01 * k, ton(c, f))
        if l < a: continue
        G = [[(0.42, []) if ch == ' ' else ER.glyphe(ch) for ch in x] for x in texte]; larg = [sum(g[0] for g in L) + 0.2 * (len(L) - 1) for L in G]; k = min((2 * s - 0.9) / max(larg), 0.42); pas = k * 1.75; z = (u + v) / 2 + pas * (len(G) - 1) / 2 - k / 2
        for L, w in zip(G, larg):
            x = -w * k / 2
            for wl, traits in L:
                for Q in traits:
                    r = max(1, len(Q) // 5); Q = Q[::r] + ([Q[-1]] if (len(Q) - 1) % r else [])
                    for (p, q), (p1, q1) in zip(Q, Q[1:]):
                        lg = math.hypot(p1 - p, q1 - q) or 1.0; du, dv = -(q1 - q) / lg * 0.075 * k, (p1 - p) / lg * 0.075 * k; A, B, C, D = x + p * k, z + q * k, x + p1 * k, z + q1 * k
                        R.plan([P(A - du, B - dv, 0.06), P(C - du, D - dv, 0.06), P(C + du, D + dv, 0.06), P(A + du, B + dv, 0.06)], creux, (*N, 0))
                x += (wl + 0.2) * k
            z -= pas


def cavalier(M, x, y, rot, g, solide):
    """`socle` : hauteur du piédestal ; `haut` : du piédestal au sommet du cavalier ; `emprise` [long, large] du dé ;
    `enclos` : demi-côtés du solide quand une grille en fait le tour ; `bronze` : sa teinte ; `suite` (T826) : un roi couronné, barbu,
    en cape, le sceptre levé, et un homme d'armes à pied de chaque côté du cheval."""
    R = Repere(M, x, y, rot, solide); H, h = g.get('socle', 5.6), g.get('haut', 5.6); a, b = g['emprise'][0] / 2, g['emprise'][1] / 2; c = tuple(g.get('pierre', MARBRE)); z0 = g.get('pied', 0.0)
    for d, u, v, k in ((1.1, 0.0, 0.28, 0.9), (0.75, 0.28, 0.56, 0.94), (0.28, 0.56, 1.15, 1.0), (0.0, 1.15, H - 0.55, 0.98), (0.16, H - 0.55, H - 0.35, 0.86), (0.34, H - 0.35, H, 1.02)): R.bloc(-a - d, -b - d, a + d, b + d, z0 + u, z0 + v, ton(c, k), 'hsnoe')
    if 'grave' in g: socle_pierre(R, a, b, z0, H, c, g['grave'])
    # tables en creux des quatre faces, nues
    for s in () if 'grave' in g else (-1, 1): R.plan([(-a + 0.45, s * (b + 0.02), z0 + 1.6), (a - 0.45, s * (b + 0.02), z0 + 1.6), (a - 0.45, s * (b + 0.02), z0 + H - 1.0), (-a + 0.45, s * (b + 0.02), z0 + H - 1.0)], ton(c, 0.88), (0, s, 0)); R.plan([(s * (a + 0.02), -b + 0.4, z0 + 1.6), (s * (a + 0.02), b - 0.4, z0 + 1.6), (s * (a + 0.02), b - 0.4, z0 + H - 1.0), (s * (a + 0.02), -b + 0.4, z0 + H - 1.0)], ton(c, 0.88), (s, 0, 0))
    k = h / 5.6; z = z0 + H; q = lambda *P: [(u * k, v * k, z + w * k, r * k, e * k) for u, v, w, r, e in P]; br = tuple(g.get('bronze', BRONZE)); suite = g.get('suite'); T = lambda *P, c=br, n=6: tube(R, q(*P), c, n)
    R.bloc(-2.25 * k, -0.62 * k, 2.25 * k, 0.62 * k, z, z + 0.14 * k, ton(br, 0.8), 'hsnoe')
    T((-1.62, 0, 2.55, 0.28, 0.3), (-1.3, 0, 2.62, 0.56, 0.62), (-0.5, 0, 2.48, 0.6, 0.62), (0.5, 0, 2.5, 0.56, 0.62), (1.1, 0, 2.72, 0.46, 0.6), (1.42, 0, 2.86, 0.24, 0.36), n=8)
    T((1.0, 0, 2.85, 0.34, 0.52), (1.42, 0, 3.4, 0.24, 0.42), (1.72, 0, 3.95, 0.17, 0.3)); T((1.58, 0, 4.12, 0.17, 0.22), (1.95, 0, 3.86, 0.17, 0.21), (2.36, 0, 3.42, 0.1, 0.12)); T((-1.58, 0, 2.75, 0.1, 0.12), (-1.95, 0, 2.45, 0.15, 0.17), (-2.1, 0, 1.2, 0.06, 0.08))
    for p in (((-1.25, 0.3, 2.4, 0.2, 0.34), (-1.42, 0.3, 1.5, 0.12, 0.16), (-1.55, 0.3, 0.85, 0.08, 0.1), (-1.4, 0.3, 0.12, 0.1, 0.13)), ((-1.2, -0.3, 2.4, 0.2, 0.34), (-1.05, -0.3, 1.5, 0.12, 0.16), (-1.2, -0.3, 0.85, 0.08, 0.1), (-0.95, -0.3, 0.12, 0.1, 0.13)),
              ((0.95, 0.28, 2.4, 0.17, 0.26), (0.98, 0.28, 1.3, 0.1, 0.12), (0.95, 0.28, 0.12, 0.09, 0.12)), ((0.95, -0.28, 2.45, 0.17, 0.26), (1.55, -0.28, 1.95, 0.1, 0.13), (1.45, -0.28, 1.2, 0.08, 0.1))): T(*p, n=5)
    # cavalier : jambes le long des flancs, buste droit, tête nue, un bras tenant les rênes, l'autre le bâton contre la cuisse
    for s in (-1, 1): T((0.0, 0.3 * s, 3.05, 0.2, 0.22), (0.45, 0.66 * s, 2.7, 0.16, 0.19), (0.35, 0.72 * s, 1.95, 0.12, 0.14), (0.6, 0.72 * s, 1.72, 0.1, 0.09), n=5)
    T((-0.1, 0, 2.95, 0.36, 0.3), (-0.08, 0, 3.5, 0.32, 0.24), (-0.05, 0, 4.15, 0.46, 0.28), (-0.03, 0, 4.42, 0.18, 0.16)); T((-0.02, 0, 4.4, 0.13, 0.14), (0.02, 0, 4.72, 0.19, 0.22), (0.02, 0, 5.0, 0.18, 0.2), (0.0, 0, 5.2, 0.08, 0.1)); T((-0.05, 0.46, 4.1, 0.14, 0.14), (0.0, 0.62, 3.55, 0.11, 0.11), (0.62, 0.3, 3.42, 0.08, 0.08), n=5)
    if suite: suivre(T, ton(br, 0.8), ton(br, 1.25))
    else: T((-0.05, -0.46, 4.1, 0.14, 0.14), (-0.05, -0.68, 3.5, 0.11, 0.11), (0.5, -0.6, 3.3, 0.08, 0.08), n=5)
    R.solide(0, 0, *g.get('enclos', (a + 1.1, b + 1.1)), 'zone-statue', z0 + H)
