"""Les deux œuvres des parvis de la gare Saint-Lazare (T453) : « L'Heure de tous » (pile d'horloges, cour du Havre) et « Consigne à vie » (pile de
valises, cour de Rome), Arman, 1985. ŒUVRES ENCORE PROTÉGÉES, représentées sur décision du propriétaire du projet (docs/lieux/havre.md) : dessinées
ici d'après des photos regardées, sans fichier de tiers, cadrans et bagages sans marque. Chacune tient dans une fonction et une ligne `pieces` de
la fiche (`horloges`, `valises`) : ôter la ligne l'enlève du jeu."""
import math

import numpy as np

from zones_outils import Maille, lin

PORTEE, PIVOT = 24.0, 3.8                        # le modèle de près rétrécit vers le cœur de la pile, à cette hauteur
BRONZE, CLAIR = (150, 114, 78), (172, 134, 92)


class Metal(Maille):
    """Volumes sur `vcMetal` : la quatrième composante de la couleur est la part de métal ; normales données, lissées sur les arêtes rondes."""
    def __init__(self): super().__init__(dict(position=3, normal=3, color=4))

    def quad(self, P, N, c, a):
        k = self.n()
        for p, n in zip(P, N): q = math.sqrt(sum(v * v for v in n)) or 1.0; self.a['position'] += [p[0], p[2], -p[1]]; self.a['normal'] += [n[0] / q, n[2] / q, -n[1] / q]; self.a['color'] += [*lin(c), a]
        u, v = [P[1][i] - P[0][i] for i in range(3)], [P[2][i] - P[0][i] for i in range(3)]; g = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        o = range(len(P)) if sum(g[i] * sum(n[i] for n in N) for i in range(3)) >= 0 else [0, *range(len(P) - 1, 0, -1)]; o = list(o)
        for i in range(1, len(P) - 1): self.idx += [k + o[0], k + o[i], k + o[i + 1]]

    def centrer(self, recul, haut):
        """Remet l'origine au point (0, recul, haut) : c'est vers elle qu'une copie rétrécit au bout de sa portée."""
        p = np.array(self.a['position']).reshape(-1, 3) - (0.0, haut, -recul); self.a['position'] = p.reshape(-1).tolist(); return self

    def barre(self, x0, y0, x1, y1, z0, z1, c, a, faces):
        for f, P, n in (('h', ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), (0, 0, 1)), ('b', ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)), (0, 0, -1)), ('s', ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)), (0, -1, 0)),
                        ('o', ((x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)), (-1, 0, 0)), ('e', ((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)), (1, 0, 0))):
            if f in faces: self.quad(P, [n] * 4, c, a)


def _axes(lacet, tangage, roulis=0.0):
    """Repère d'une pièce qui regarde vers `lacet`, penchée : droite, haut, devant."""
    f = (math.cos(lacet) * math.cos(tangage), math.sin(lacet) * math.cos(tangage), math.sin(tangage)); d = (-math.sin(lacet), math.cos(lacet), 0.0); h = (f[1] * d[2] - f[2] * d[1], f[2] * d[0] - f[0] * d[2], f[0] * d[1] - f[1] * d[0])
    c, s = math.cos(roulis), math.sin(roulis); return [c * d[i] + s * h[i] for i in range(3)], [c * h[i] - s * d[i] for i in range(3)], f


def semis_horloges():
    """[(centre, repère, rayon du boîtier, côtés, cadran, épaisseur)] : une colonne tordue de 4,3 m, plus large au pied."""
    r = np.random.RandomState(85); S = []; n = 46
    for k in range(n):
        t = (k + 0.5) / n; z = 0.24 + 3.83 * t ** 0.94; a = k * 2.39996 + 0.25 * r.randn(); axe = (0.16 * math.sin(z * 1.7), 0.14 * math.cos(z * 1.3)); large = 0.62 - 0.22 * t + 0.09 * math.sin(z * 3.1)
        R = [0.4, 0.3, 0.35, 0.22, 0.38, 0.27][k % 6] * (1.04 - 0.14 * t); biais = (r.rand() - 0.5) * (2.3 if k % 5 == 3 else 0.8)
        S.append(((axe[0] + large * math.cos(a), axe[1] + large * math.sin(a), z), _axes(a + biais, 0.3 * (r.rand() - 0.42), 0.5 * (r.rand() - 0.5)), R, 4 if k % 9 == 5 else 8 if k % 7 == 2 else 0, k * 7 % 10, 0.17 + 0.1 * r.rand()))
    for k in range(4): S.append(((0.1 * math.cos(k * 1.7), 0.1 * math.sin(k * 1.7), 4.02 + 0.03 * k), _axes(k * 1.7 + 0.4, 0.45, 0.0), [0.33, 0.24, 0.3, 0.2][k], 0, (k * 3 + 1) % 10, 0.2))
    return S


def _point(c, A, u, v, w): return tuple(c[i] + A[0][i] * u + A[1][i] * v + A[2][i] * w for i in range(3))


def _contour(cotes, n):
    """Contour unité d'un boîtier : carré, octogone ou rond."""
    k = cotes or n; e = math.sqrt(2) if cotes == 4 else 1.04 if cotes else 1.0; return [(e * math.cos(2 * math.pi * (i + 0.5) / k), e * math.sin(2 * math.pi * (i + 0.5) / k)) for i in range(k)]


def horloges_pres(z0):
    """Les boîtiers de bronze : tore grossier à normales lissées, lèvre creuse autour du cadran."""
    m = Metal()
    for c, A, R, cotes, _, e in semis_horloges():
        c = (c[0], c[1], c[2] + z0); C = _contour(cotes, 11 if R > 0.3 else 9); col, vif = (BRONZE, 0.42) if cotes == 0 else (CLAIR, 0.36); q = 0.8
        anneaux = [(1.0, -e, (1.0, -0.2)), (1.0, -0.015, (1.0, 0.35)), (0.9, 0.05, (0.1, 1.0)), (q, 0.0, (-0.8, 0.5))]
        N = lambda i, n: tuple(A[0][j] * C[i][0] * n[0] + A[1][j] * C[i][1] * n[0] + A[2][j] * n[1] for j in range(3))
        for i in range(len(C)):
            j = (i + 1) % len(C); M = [(C[i][k] + C[j][k]) / 2 for k in (0, 1)]
            for (r0, w0, n0), (r1, w1, n1) in zip(anneaux, anneaux[1:] if R > 0.24 else anneaux[1:3]):
                P = [_point(c, A, C[a][0] * R * r, C[a][1] * R * r, w) for a, r, w in ((i, r0, w0), (j, r0, w0), (j, r1, w1), (i, r1, w1))]
                if cotes: g = lambda n: tuple(A[0][k] * M[0] * n[0] + A[1][k] * M[1] * n[0] + A[2][k] * n[1] for k in range(3)); m.quad(P, [g(n0), g(n0), g(n1), g(n1)], col, vif)
                else: m.quad(P, [N(i, n0), N(j, n0), N(j, n1), N(i, n1)], col, vif)
    return m


def horloges(E, x, y, cap, z0=1.75):
    """« L'Heure de tous », Arman, 1985 : socle de pierre claire, cadrans peints (toujours dessinés, comme les disques de bronze qui les portent, à deux faces),
    boîtiers en volume de près. `E` : le chantier (croisee.py)."""
    F, FA = E._place(dict(x=x, y=y, cap=cap)), E.FA; g = (186, 180, 168)
    F.bloc(-0.6, -0.6, 0.6, 0.6, 0, 0.06, (150, 146, 138), 'hsnoe'); F.bloc(-0.52, -0.52, 0.52, 0.52, 0.06, z0, g, 'hsnoe'); F.solide(0, 0, 0.56, 0.56, 'zone-pavillon', z0 + 4.3)
    [F.prisme(0.16 * math.sin((a + b) * 0.85), 0.14 * math.cos((a + b) * 0.65), ra, rb, z0 + a, z0 + b, 7, c, True, rot=a) for a, b, ra, rb, c in ((0, 1.35, 0.4, 0.42, (74, 55, 37)), (1.35, 2.7, 0.38, 0.33, (74, 55, 37)), (2.7, 4.05, 0.32, 0.2, (74, 55, 37)))]      # le noyau suit la colonne : au loin, il remplit la silhouette
    for c, A, R, cotes, dial, e in semis_horloges():
        c = (c[0], c[1], c[2] + z0); C = _contour(cotes, 8); n = (*F.v(*A[2][:2]), A[2][2]); w = lambda r, d: [(*F.p(*q[:2]), q[2]) for q in (_point(c, A, a * R * r, b * R * r, d) for a, b in C)]
        F.cible.plan(w(0.97, -0.04), (118, 88, 58), n); F.cible.plan(w(0.97, -0.09), (104, 78, 52), tuple(-v for v in n)); u, v, l = E.FA.CADRANS[dial]
        r = 0.84 if cotes == 4 else 0.82; FA.cadran_neuf(w(r, 0.004), n, [(u + a * r / 0.84 * l / 2 / (math.sqrt(2) if cotes == 4 else 1), v + b * r / 0.84 * l / 2 / (math.sqrt(2) if cotes == 4 else 1)) for a, b in C])
    return ('horloges', horloges_pres(z0).centrer(0.0, PIVOT))


CUIRS = [(82, 80, 80), (134, 96, 70), (68, 65, 63), (104, 78, 64), (92, 98, 84), (150, 110, 78), (74, 73, 74), (120, 104, 88), (98, 72, 64), (86, 84, 82), (70, 68, 68), (128, 112, 100)]


def semis_valises():
    """[(centre, repère, demi-largeur, demi-hauteur, demi-épaisseur, souple, couleur)] : neuf rangs inégaux sur quatre faces, plus serrés en haut."""
    r = np.random.RandomState(19); S = []
    for f in range(4):
        z = 0.0; k = 0
        while z < 4.75:
            h = [0.62, 0.46, 0.7, 0.5, 0.58, 0.44, 0.66, 0.52, 0.6][(k + f * 2) % 9]; t = z / 5.0; w = 1.3 - 0.28 * t; nb = 2 if (k * 5 + f) % 4 == 0 else 3; P = np.cumsum([0.0, *(0.7 + 0.6 * r.rand(nb))]); P = P / P[-1] * 2 * w - w
            for i in range(nb):
                u = (P[i] + P[i + 1]) / 2; l = (P[i + 1] - P[i]) / 2; e = 0.5 * h + 0.09 * r.randn(); a = f * math.pi / 2; p = w - 0.34 + 0.24 * r.rand(); q = (p * math.cos(a) - u * math.sin(a), p * math.sin(a) + u * math.cos(a), z + max(e, 0.17) + 0.03 * r.randn())
                S.append((q, _axes(a + 0.55 * (r.rand() - 0.5), 0.26 * (r.rand() - 0.5), 0.34 * (r.rand() - 0.5)), l * (0.96 + 0.16 * r.rand()), max(e, 0.17) * (0.98 + 0.16 * r.rand()), 0.2 + 0.1 * r.rand(), r.rand() < 0.45, CUIRS[r.randint(len(CUIRS))]))
            z += h * 0.98; k += 1
    return S


def valises_pres(z0):
    """Bagages en volume : arêtes abattues ; dur (faces planes, couture, poignée) ou souple (normales gonflées, sangles)."""
    m = Metal()
    for i, (c, A, l, h, e, souple, col) in enumerate(semis_valises()):
        c = (c[0], c[1], c[2] + z0); b = 0.08 if souple else 0.045; p = 0.7 if souple else 0.0; D = lambda n: tuple(sum(A[j][k] * n[j] for j in range(3)) for k in range(3)); Q = lambda u, v, w: _point(c, A, u, v, w); a = 0.1 if souple else 0.13
        X, Y = [-l, -l + b, l - b, l], [-h, -h + b, h - b, h]; sg = lambda q: -1 if q < 0 else 1
        n0 = lambda u, v: D((p * sg(u), p * sg(v), 1)); av = [(X[1], Y[1]), (X[2], Y[1]), (X[2], Y[2]), (X[1], Y[2])]
        if souple:                                                              # la toile gonfle : un sommet au milieu, poussé dehors
            for q, s in zip(av, av[1:] + av[:1]): m.quad([Q(*q, e), Q(*s, e), Q(0.08 * l, 0.12 * h, e + 0.07)], [n0(*q), n0(*s), D((0, 0, 1))], col, a)
        else: m.quad([Q(u, v, e) for u, v in av], [n0(u, v) for u, v in av], col, a)
        for (u0, v0), (u1, v1), n in ((av[0], av[1], (0, -1)), (av[1], av[2], (1, 0)), (av[2], av[3], (0, 1)), (av[3], av[0], (-1, 0))):
            g = lambda u, v: (u + n[0] * b, v + n[1] * b); m.quad([Q(u0, v0, e), Q(u1, v1, e), Q(*g(u1, v1), e - b), Q(*g(u0, v0), e - b)], [n0(u0, v0), n0(u1, v1), D((*n, 0.25)), D((*n, 0.25))], col, a)
            if n[1] >= 0 or v0 < 0 and i % 3 == 0: m.quad([Q(*g(u0, v0), e - b), Q(*g(u1, v1), e - b), Q(*g(u1, v1), -e * 0.5), Q(*g(u0, v0), -e * 0.5)], [D((*n, 0))] * 4, col, a)
        clair = tuple(min(255, int(v * 1.5 + 14)) for v in col)
        if souple:
            for u in (-0.45, 0.45): m.quad([Q(u * l - 0.025, -h, e + 0.012), Q(u * l + 0.025, -h, e + 0.012), Q(u * l + 0.025, h, e + 0.012), Q(u * l - 0.025, h, e + 0.012)], [D((0, 0, 1))] * 4, clair, 0.3)
        elif i % 2 == 0:
            m.quad([Q(-l, h * 0.5, e + 0.006), Q(l, h * 0.5, e + 0.006), Q(l, h * 0.5 + 0.022, e + 0.006), Q(-l, h * 0.5 + 0.022, e + 0.006)], [D((0, 0.4, 1))] * 4, clair, 0.6)
            m.quad([Q(-0.13, h * 0.5 - 0.1, e + 0.03), Q(0.13, h * 0.5 - 0.1, e + 0.03), Q(0.13, h * 0.5 - 0.05, e + 0.03), Q(-0.13, h * 0.5 - 0.05, e + 0.03)], [D((0, -0.3, 1))] * 4, (30, 28, 28), 0.3)
    return m


def valises(E, x, y, cap, z0=1.1):
    """« Consigne à vie », Arman, 1985 : socle de granit, noyau sombre et face de chaque bagage (toujours dessinés), bagages en volume de près."""
    F = E._place(dict(x=x, y=y, cap=cap)); g = (176, 172, 164)
    F.bloc(-1.62, -1.62, 1.62, 1.62, 0, 0.1, (140, 136, 130), 'hsnoe'); F.bloc(-1.5, -1.5, 1.5, 1.5, 0.1, z0, g, 'hsnoe'); F.solide(0, 0, 1.56, 1.56, 'zone-pavillon', z0 + 5.0)
    F.prisme(0, 0, 1.5, 1.18, z0, z0 + 4.5, 4, (30, 28, 28), True, rot=math.pi / 4)
    for c, A, l, h, e, _, col in semis_valises():
        c = (c[0], c[1], c[2] + z0); k = 0.93; P = lambda *q: (lambda p: (*F.p(*p[:2]), p[2]))(_point(c, A, *q)); N = lambda a: (*F.v(*a[:2]), a[2]); w = e - 0.06
        F.cible.plan([P(-l * k, -h * k, w), P(l * k, -h * k, w), P(l * k, h * k, w), P(-l * k, h * k, w)], col, N(A[2]))
        F.cible.plan([P(-l * k, h * k, w), P(l * k, h * k, w), P(l * k, h * k, -e), P(-l * k, h * k, -e)], col, N(A[1]))
    return ('valises', valises_pres(z0).centrer(0.0, PIVOT))
