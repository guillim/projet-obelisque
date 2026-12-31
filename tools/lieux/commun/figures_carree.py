"""Figures sculptées de la cour Carrée (T498, étape 2) : un corps d'attitude donnée (articulations en têtes, huit têtes de haut), modelé en volumes fondus,
puis ses étoffes, ses ailes et ses attributs. D'après les photos citées dans docs/details-louvre-carree.md, aucun pixel repris. Sert `atlas_carree.py`."""
import math

import numpy as np

# attitudes : pieds en y 0, x vers le côté où la figure se tourne ; (tête, épaules, coudes, mains, poitrine, taille, bassin, genoux, pieds), le côté proche d'abord
DEBOUT = dict(tete=(0.05, 7.45), ep=((0.80, 6.45), (-0.78, 6.38)), co=((1.12, 5.25), (-1.05, 5.15)), ma=((0.72, 4.25), (-0.30, 5.35)), po=(0.0, 5.85), ta=(0.05, 4.85), ba=(0.10, 3.95), ge=((0.52, 2.15), (-0.20, 2.10)), pi=((0.42, 0.15), (-0.42, 0.12)))
CROISE = {**DEBOUT, 'co': ((1.02, 5.35), (-1.08, 5.45)), 'ma': ((-0.10, 5.70), (0.62, 6.15)), 'ge': ((0.42, 2.10), (-0.10, 2.05)), 'pi': ((0.10, 0.12), (-0.40, 0.12))}
LEVE = {**DEBOUT, 'tete': (0.16, 7.40), 'co': ((1.42, 6.85), (-1.10, 5.20)), 'ma': ((1.00, 7.75), (-0.75, 4.05))}
# celles de Goujon : le corps se cambre autour de l'œil-de-bœuf, les pieds en dedans, l'étoffe emportée
NYMPHE = dict(tete=(0.30, 7.05), ep=((0.72, 6.05), (-0.62, 6.15)), co=((1.38, 6.55), (-1.20, 5.35)), ma=((1.75, 7.35), (-0.72, 4.45)), po=(0.02, 5.55), ta=(-0.18, 4.65), ba=(-0.22, 3.80), ge=((0.62, 2.30), (0.02, 1.95)), pi=((0.95, 0.35), (0.40, 0.10)))
NYMPHE_B = {**NYMPHE, 'tete': (0.10, 7.15), 'co': ((1.30, 5.60), (-1.05, 6.90)), 'ma': ((1.05, 6.45), (-0.45, 7.65)), 'ge': ((0.40, 2.35), (-0.25, 1.95)), 'pi': ((1.10, 0.30), (0.20, 0.10))}
ASSISE = dict(tete=(0.10, 5.75), ep=((0.82, 4.75), (-0.80, 4.75)), co=((1.45, 3.75), (-1.45, 3.85)), ma=((1.75, 2.75), (-1.95, 4.75)), po=(0.0, 4.15), ta=(0.0, 3.15), ba=(0.0, 2.25), ge=((1.05, 2.15), (-0.75, 2.05)), pi=((0.85, 0.12), (-0.45, 0.12)))
GENOUX = dict(tete=(0.55, 5.30), ep=((0.95, 4.25), (-0.45, 4.55)), co=((0.95, 3.10), (-1.10, 3.60)), ma=((0.05, 2.85), (-0.60, 2.65)), po=(0.28, 3.80), ta=(0.05, 2.85), ba=(-0.10, 2.00), ge=((1.30, 1.95), (0.30, 0.40)), pi=((1.10, 0.15), (-1.40, 0.20)))
VOLE = dict(tete=(0.40, 3.35), ep=((0.55, 2.45), (-0.40, 2.85)), co=((1.45, 2.05), (0.30, 3.60)), ma=((1.95, 2.75), (1.35, 3.85)), po=(-0.35, 2.25), ta=(-1.20, 1.75), ba=(-2.05, 1.40), ge=((-3.45, 1.45), (-3.20, 0.85)), pi=((-5.00, 0.65), (-5.10, 0.30)))
COUCHE = dict(tete=(0.95, 2.95), ep=((0.85, 1.95), (-0.10, 2.35)), co=((1.45, 1.05), (-0.30, 1.35)), ma=((1.90, 0.40), (-1.10, 1.25)), po=(0.10, 1.75), ta=(-0.80, 1.20), ba=(-1.60, 0.85), ge=((-2.55, 1.75), (-3.00, 0.55)), pi=((-3.50, 0.25), (-4.60, 0.18)))


def figure(c, x, y, t, J, sens=1, base=2.0, nu=False, robe=None, voiles=(), aile=None, objet=None, homme=False, tetes=8.0):
    """Pose sur le champ `c` une figure de `t` m (sa hauteur debout) ; pieds en (x, y). `robe`, `voiles` : étoffes (trois points, trois demi-largeurs, plis) ;
    `aile` : direction en degrés ; `objet(cap)` : dessine l'attribut avec les mêmes volumes."""
    e = t * c.mz / tetes; X0, Y0 = x * c.mx, y * c.mz; w = 6.2 * e; i0, i1 = max(0, int(c.h - Y0 - 8.6 * e)), min(c.h, int(c.h - Y0 + 0.4 * e)); j0, j1 = max(0, int(X0 - w)), min(c.l, int(X0 + w))
    if i0 >= i1 or j0 >= j1: return
    U, V = (c.X[i0:i1, j0:j1] - X0) / (sens * e), (c.Y[i0:i1, j0:j1] - Y0) / e; G = np.full(U.shape, -9.0)

    def fond(z, m, k):
        a, b = G[m], z[m]; h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); G[m] = np.where(a < -5, b, a * (1 - h) + b * h + k * h * (1 - h))

    def cap(a, b, ra, rb, h=0.0, k=0.14, plat=1.0):
        dx, dy = b[0] - a[0], b[1] - a[1]; s = np.clip(((U - a[0]) * dx + (V - a[1]) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1); r = ra + (rb - ra) * s; d = (U - a[0] - s * dx) ** 2 + (V - a[1] - s * dy) ** 2; m = d < r * r; fond(np.sqrt(np.maximum(0, r * r - d)) * plat + h, m, k)

    def tissu(P, L, n, amp=0.13, h=-0.05, ph=0.0):
        """Étoffe le long d'une courbe à trois points : bombée, creusée de plis qui s'ouvrent vers le bas."""
        N = 26; Q = [((1 - s) ** 2 * P[0][0] + 2 * s * (1 - s) * P[1][0] + s * s * P[2][0], (1 - s) ** 2 * P[0][1] + 2 * s * (1 - s) * P[1][1] + s * s * P[2][1]) for s in np.linspace(0, 1, N + 1)]; D, S, T = np.full(U.shape, 1e9), np.zeros(U.shape), np.zeros(U.shape)
        for i, (a, b) in enumerate(zip(Q, Q[1:])):
            dx, dy = b[0] - a[0], b[1] - a[1]; q = math.hypot(dx, dy) + 1e-6; s = np.clip(((U - a[0]) * dx + (V - a[1]) * dy) / q / q, 0, 1); ex, ey = U - a[0] - s * dx, V - a[1] - s * dy; d = ex * ex + ey * ey; m = d < D; D[m] = d[m]; S[m] = ((i + s) / N)[m]; T[m] = ((dx * ey - dy * ex) / q)[m]
        W = (1 - S) ** 2 * L[0] + 2 * S * (1 - S) * L[1] + S * S * L[2]; u = T / W; m = (np.abs(u) < 1) & (D < W * W) & ((S < 1) | (np.sqrt(D) - np.abs(T) < 0.12 + 0.10 * np.sin(u * n * 3.1)))
        pli = np.abs(np.sin(math.pi * (n * u / 2 + 0.22 * np.sin(4.2 * S + ph) + ph))) ** 0.8; fond(h + 0.30 * W * np.sqrt(np.clip(1 - u * u, 0, 1)) + amp * (0.25 + S) * (pli - 0.35), m, 0.06)

    if aile is not None:                                                             # trois rangs de plumes en éventail, derrière l'épaule
        a0 = math.radians(aile); r0 = J['ep'][1]
        for lg, n, h, k in ((2.7, 8, -0.30, 0.20), (1.8, 7, -0.16, 0.17), (1.0, 5, -0.04, 0.16)):
            for i in range(n): a = a0 + (i / (n - 1) - 0.35) * 1.25; q = lg * (1 - 0.30 * abs(i / (n - 1) - 0.3)); o = (r0[0] + 0.55 * math.cos(a0 + 0.9) * i / n, r0[1] + 0.55 * math.sin(a0 + 0.9) * i / n); cap(o, (o[0] + q * math.cos(a), o[1] + q * math.sin(a)), 0.13, k, h, 0.03, 0.8)
    for P, L, n in voiles: tissu(P, L, n, 0.11, -0.22, 0.4)
    if robe: tissu(*robe)
    v = 0.10 if not nu else 0.05; b, a, p = J['ba'], J['ta'], J['po']; ax = lambda q, r, s: (q[0] + r, q[1] + s)
    for i in (1, 0):                                                                 # jambes : la proche devant, prise dans l'étoffe mouillée
        g, q = J['ge'][i], J['pi'][i]; h = (0.12, -0.08)[i] - (0 if nu else 0.02); o = ax(b, (0.24, -0.24)[i] * (1 if abs(J['ge'][0][0] - b[0]) < 2 else 0.4), -0.05); cap(o, g, 0.42, 0.29, h); cap(g, ((g[0] * 0.7 + q[0] * 0.3), (g[1] * 0.7 + q[1] * 0.3)), 0.27, 0.27, h); cap(((g[0] * 0.7 + q[0] * 0.3), (g[1] * 0.7 + q[1] * 0.3)), q, 0.27, 0.13, h - 0.04); cap(q, ax(q, 0.34, -0.08), 0.13, 0.10, h)
    k = 1.12 if homme else 1.0; cap(b, a, 0.60 / k, 0.44 * k, 0.05); cap(a, p, 0.44 * k, 0.56 * k, 0.08); cap(J['ep'][0], J['ep'][1], 0.27 * k, 0.27 * k, 0.10, 0.25); n_ = ((J['ep'][0][0] + J['ep'][1][0]) / 2, (J['ep'][0][1] + J['ep'][1][1]) / 2); th = J['tete']
    vx, vy = J['ep'][0][0] - J['ep'][1][0], J['ep'][0][1] - J['ep'][1][1]; q = math.hypot(vx, vy); vx, vy = vx / q, vy / q
    for i in (-1, 1): cap((p[0] + 0.27 * i * vx, p[1] + 0.05 + 0.27 * i * vy), (p[0] + 0.28 * i * vx, p[1] + 0.27 * i * vy), 0.29, 0.29, 0.26 if not homme else 0.20, 0.10, 0.75)
    if not nu:                                                                       # ceinture haute et plis du corsage
        for i in range(5): f = -0.42 + 0.21 * i; cap((n_[0] + f * 1.25, n_[1] - 0.12), (a[0] + f * 0.8, a[1] + 0.25), 0.055, 0.075, 0.40, 0.05)
        cap((a[0] - 0.44 * vx, a[1] + 0.32 - 0.44 * vy), (a[0] + 0.44 * vx, a[1] + 0.32 + 0.44 * vy), 0.08, 0.08, 0.40, 0.04)
    else: cap((p[0], p[1] - 0.25), ax(b, 0, 0.5), 0.05, 0.04, 0.42, 0.10)
    if objet: objet(cap)
    for i in (1, 0): h = (0.24, 0.12)[i]; s, o, m = J['ep'][i], J['co'][i], J['ma'][i]; cap(s, o, 0.235 * k, 0.17 * k, h); cap(o, m, 0.175 * k, 0.105, h + 0.06); cap(m, m, 0.15, 0.15, h + 0.06)
    cap(n_, ax(th, -0.03, -0.35), 0.20, 0.17, 0.12); cap(ax(th, -0.10, 0.06), ax(th, -0.06, 0.12), 0.43, 0.43, 0.02, 0.06); cap(ax(th, 0.05, 0.10), ax(th, 0.07, -0.22), 0.30, 0.20, 0.30, 0.05)
    for i in range(7): q = 0.3 + i * 0.55; cap(ax(th, 0.02, 0.30), (th[0] - 0.05 + 0.42 * math.cos(q), th[1] + 0.12 + 0.40 * math.sin(q)), 0.07, 0.09, 0.24, 0.03)
    cap(ax(th, -0.42, 0.05), ax(th, -0.50, 0.0), 0.17, 0.15, 0.10, 0.05)            # chignon, ou les boucles de la nuque
    cap(ax(th, 0.13, 0.06), ax(th, 0.15, -0.10), 0.045, 0.07, 0.53, 0.04)
    for i in (-0.03, 0.27): m = ((U - th[0] - i) / 0.075) ** 2 + ((V - th[1] - 0.05) / 0.045) ** 2 < 1; G[m] -= 0.05
    if not nu: G[(V < b[1]) & (G > -5)] += (v * 0.5 * np.sin(U * 13 + 1.6 * np.sin(V * 1.1) + V * 0.8))[(V < b[1]) & (G > -5)]
    m = G > -0.6; z = c.z[i0:i1, j0:j1]; z[m] = np.maximum(z[m], base + np.maximum(G[m] + 0.42, 0.05) * e * 0.78)


JUPE = (((0.0, 4.95), (0.05, 2.4), (0.02, 0.08)), (0.44, 0.78, 0.98), 7)              # tunique droite d'une figure debout
JUPE_VENT = (((-0.18, 4.75), (-0.75, 2.3), (0.75, 0.12)), (0.42, 1.05, 1.30), 8)      # la même, emportée vers le pied
VOILE_DOS = (((-0.55, 6.2), (-1.75, 4.2), (-1.35, 1.0)), (0.16, 0.42, 0.62), 5)


def trompette(cap): cap((0.62, 6.95), (2.25, 7.75), 0.05, 0.06, 0.45, 0.02); cap((2.15, 7.70), (2.55, 7.92), 0.09, 0.26, 0.40, 0.02)
def couronne(cap): [cap((1.75 + 0.34 * math.cos(a), 7.55 + 0.30 * math.sin(a)), (1.75 + 0.34 * math.cos(a + 0.5), 7.55 + 0.30 * math.sin(a + 0.5)), 0.10, 0.10, 0.35, 0.02) for a in np.arange(0, 6.2, 0.5)]
def torche(cap): cap((1.05, 5.3), (1.05, 7.0), 0.07, 0.11, 0.45, 0.02); [cap((1.05, 7.0), (1.05 + d, 7.7 + 0.2 * (d == 0)), 0.17, 0.05, 0.42, 0.05) for d in (-0.18, 0.0, 0.2)]
def rameau(cap): cap((1.0, 5.9), (1.75, 7.7), 0.045, 0.03, 0.4, 0.02); [cap((1.0 + 0.75 * q, 5.9 + 1.8 * q), (1.0 + 0.75 * q + d, 6.2 + 1.8 * q), 0.05, 0.09, 0.38, 0.02) for q in (0.15, 0.35, 0.55, 0.75, 0.95) for d in (-0.28, 0.3)]
def tablette(cap): [cap((0.75, 5.75 + 0.18 * i), (1.55, 6.05 + 0.18 * i), 0.10, 0.10, 0.42, 0.02) for i in range(6)]
def lance(cap): cap((1.8, 0.2), (1.8, 7.4), 0.05, 0.05, 0.3, 0.02); cap((1.8, 7.3), (1.8, 7.9), 0.15, 0.03, 0.3, 0.02)


def chiffre(c, x, y, h, z=5):
    """H couronné, un croissant enlacé (le chiffre d'Henri II), `h` m de haut."""
    k = h / 1.0; [c.pan(x + s * 0.26 * k - 0.055 * k, y, x + s * 0.26 * k + 0.055 * k, y + 0.62 * k, z) for s in (-1, 1)]; c.pan(x - 0.26 * k, y + 0.27 * k, x + 0.26 * k, y + 0.36 * k, z)
    for s in (-1, 1): c.cable([(x + s * (0.04 + 0.30 * math.cos(a)) * k, y + (0.31 + 0.31 * math.sin(a)) * k) for a in np.linspace(-1.5, 1.5, 9)], 0.035 * k, z + 1)
    c.pan(x - 0.27 * k, y + 0.70 * k, x + 0.27 * k, y + 0.76 * k, z + 1); [c.bosse(x + 0.115 * i * k, y + (0.88 - 0.02 * abs(i)) * k, 0.06 * k, 0.12 * k, 5, z) for i in range(-2, 3)]


def trophee(c, x, y0, y1, g, k=1.0):
    """Trophée d'armes pendu à un ruban : casque à cimier, cuirasse, bouclier, carquois, glaives croisés (attique, d'après photo)."""
    h = y1 - y0; Y = lambda q: y0 + h * q; a = -1 if g % 2 else 1
    for s in (-1, 1): c.cable([(x + s * 0.36 * k, Y(0.10)), (x - s * 0.30 * k, Y(0.86))], 0.030, 2); c.cable([(x + s * 0.40 * k, Y(0.30)), (x - s * 0.34 * k, Y(0.62))], 0.045, 3)
    c.cable([(x - 0.10, Y(0.99)), (x, Y(0.93)), (x + 0.10, Y(0.99))], 0.045, 3)
    c.bosse(x + a * 0.02, Y(0.82), 0.17 * k, 0.17 * k, 11, 4); c.bosse(x + a * 0.12 * k, Y(0.79), 0.10 * k, 0.12 * k, 9, 5); c.cable([(x - a * 0.17 * k, Y(0.74)), (x - a * 0.18 * k, Y(0.86)), (x - a * 0.02 * k, Y(0.93)), (x + a * 0.15 * k, Y(0.90))], 0.050, 9, 0.4)
    for s in (-1, 1): c.bosse(x + s * 0.115 * k, Y(0.615), 0.16 * k, 0.17 * k, 9, 6); c.bosse(x + s * 0.27 * k, Y(0.655), 0.10 * k, 0.09 * k, 8, 4); [c.cable([(x + s * 0.06 * i * k, Y(0.44)), (x + s * 0.075 * i * k, Y(0.37))], 0.032, 7) for i in range(4)]
    c.bosse(x, Y(0.52), 0.21 * k, 0.20 * k, 8, 6); c.pan(x - 0.21 * k, Y(0.445), x + 0.21 * k, Y(0.465), 13)
    u = x + a * 0.10 * k; r = np.hypot((c.x - u) / (0.27 * k), (c.y - Y(0.22)) / (0.30 * k)); c.met((r < 1) & (c.z < 40), 11); c.met(r < 0.82, 8); c.bosse(u, Y(0.22), 0.15 * k, 0.17 * k, 8, 8); [c.bosse(u + 0.20 * k * math.cos(t), Y(0.22) + 0.23 * k * math.sin(t), 0.035, 0.035, 5, 9) for t in np.linspace(0, 5.5, 8)]
    c.cable([(x - a * 0.26 * k, Y(0.05)), (x - a * 0.16 * k, Y(0.36))], 0.075, 5); c.cable([(x - 0.2 * k, Y(0.03)), (x, Y(0.0) + 0.04), (x + 0.22 * k, Y(0.05))], 0.045, 4)
