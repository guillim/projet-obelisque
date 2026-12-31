"""T824, étape 3 : ce qu'on vient voir de près au Pont Neuf. Tout est demandé par des clés facultatives de la fiche (docs/lieux/fiche.md, « Fleuve ») ; sans elles rien ne change.

    ponts_pierre[i].mascarons : combien de consoles à tête sous la corniche de ce pont ; bancs : 1, un banc de pierre au pied de chaque demi-lune ; candelabres : 1, deux par demi-lune
    cavaliers[i].modele = "henri4" : la statue en métal lissé, son socle de marbre à deux bas-reliefs, ses emmarchements ; grilles[i].planche : 1, la grille lue sur la planche

Trois supports : la planche découpée (`z-pn-sculpture`, sans éclairage : soleil et ombre sont dans la couleur des sommets, comme à Notre-Dame), le métal de la place (`vcMetal`),
et la pierre ordinaire des quais. Les candélabres sont des copies à deux niveaux."""
import math

import numpy as np

import pont_atlas as PA
from facade_quais import PALE, PIERRE
from oeuvres import Metal
from repere import Repere
from zones_outils import Maille, lin

SOLEIL, CIEL = (1.19, 1.05, 0.94), (0.40, 0.40, 0.42)
BRONZE, PATINE, FONTE, VERRE, MARBRE, GRIS = (44, 47, 40), (74, 96, 82), (34, 32, 29), (238, 230, 204), (226, 220, 206), (138, 136, 130)
# console et tête : largeur, hauteur, saillies (haut, sous la console, menton), en mètres depuis le nu du mur
LARGE, HAUTE, SAILLIE = 0.46, 0.96, (0.405, 0.265, 0.235)
DE, SOCLE = 1.15, 1.26
ton = lambda c, k: tuple(min(255.0, v * k) for v in c)


class Sculpture:
    def __init__(self, FL):
        self.FL, self.B = FL, FL.B; self.M = Maille({'position': 3, 'normal': 3, 'uv': 2, 'color': 3}); self.X = Metal(); self.poses = []; self.tetes = 0
        # le soleil dans le repère droit du lieu
        import zones_outils as ZO
        self.s = ZO.VERS_SOLEIL

    # --------------------------------------------------------------- planche découpée
    def jour(self, n, ao=1.0, vu=1.0):
        h = math.hypot(self.s[0], self.s[1]); nl = max(0.0, sum(a * b for a, b in zip(n, self.s))) / h
        return [min(2.0, (c * ao * (0.86 + 0.14 * n[2]) + (1 - c) * vu * nl * (0.4 + 0.6 * ao)) * s) for c, s in zip(CIEL, SOLEIL)]

    def piece(self, P, nom, uv, n, ao=(1.0, 1.0, 1.0, 1.0), vu=1.0):
        """Un quadrilatère de la planche, vu du côté de `n` ; `uv` : quatre (a, b) de la cellule, 0 à 1."""
        self.M.face(P, n, uv=[PA.uv(nom, *q) for q in uv], color=[self.jour(n, a, vu) for a in ao])

    def tete(self, p, s, z, i):
        """Une console à mascaron au point `p` du nu du mur, qui regarde vers `s` ; `z` : le dessous de la corniche."""
        t = (-s[1], s[0]); w = LARGE / 2; k = i % PA.TETES; nom = f'tete-{k}'; prof = f'profil-{1 if k == 3 else 0}'; m = z - HAUTE * (1 - PA.COUPE); b = z - HAUTE; q = lambda a, u, h: (p[0] + t[0] * a + s[0] * u, p[1] + t[1] * a + s[1] * u, h); self.tetes += 1
        f0, f1, f2 = SAILLIE; self.piece([q(-w, f1, m), q(w, f1, m), q(w, f0, z), q(-w, f0, z)], nom, ((0, PA.COUPE), (1, PA.COUPE), (1, 1), (0, 1)), (s[0], s[1], -0.25), (0.86, 0.86, 0.5, 0.5))
        self.piece([q(-w, f2, b), q(w, f2, b), q(w, f1, m), q(-w, f1, m)], nom, ((0, 0), (1, 0), (1, PA.COUPE), (0, PA.COUPE)), (*s, 0), (0.98, 0.98, 0.84, 0.84))
        for g in (-1, 1): a = g * 0.17; l = SAILLIE[0] / 0.92; self.piece([q(a, 0, b), q(a, l, b), q(a, l, z), q(a, 0, z)], prof, ((0, 0), (1, 0), (1, 1), (0, 1)), (t[0] * g, t[1] * g, 0), (0.6, 0.95, 0.6, 0.42))

    def corniche(self, ponts):
        """Les têtes de chaque pont : une par pan de demi-lune, le reste à pas égal sur les parties droites."""
        for p in ponts:
            n = p.g.get('mascarons'); c = p.g.get('corniche', 0.46)
            if not n: continue
            R = [p.rive(k) for k in (0, 1)]; S = [(a, b, i % 7 == 0) for L in R for i, (a, b) in enumerate(zip(L, L[1:]))]; pans = sum(not d for *_, d in S); D = [math.dist(a, b) - 1.1 for a, b, d in S if d]; reste = n - pans
            part = [reste * l / sum(D) for l in D]; N = [int(v) for v in part]
            for j in sorted(range(len(D)), key=lambda j: N[j] - part[j])[:reste - sum(N)]: N[j] += 1
            N = iter(N); i = 0
            for a, b, droit in S:
                l = math.dist(a, b); t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); s = (t[1], -t[0]); m = next(N) if droit else 1
                for j in range(m): v = 0.55 + (l - 1.1) * (j + 0.5) / m if droit else l / 2; self.tete((a[0] + t[0] * v + s[0] * 0.42, a[1] + t[1] * v + s[1] * 0.42), s, -0.24, i * 3 + i // 8); i += 1

    # --------------------------------------------------------------- demi-lunes
    def demi_lunes(self, p):
        """Banc de pierre courbe au pied du parapet, deux fois trois places ; un dé de pierre et son candélabre à chaque angle."""
        from fleuve import decale
        Q, B = self.FL.Q, self.B; rot = math.atan2(p.d[1], p.d[0])
        for k in (0, 1):
            for e in p.g['piles']:
                L = p.lune(k, e[k]); L = L if k else L[::-1]
                if p.g.get('bancs'):
                    A, C, E = decale(L, 0.02), decale(L, -0.46), decale(L, -0.41)
                    for i, (a, b) in enumerate(zip(L, L[1:])):
                        l = math.dist(a, b); s = ((b[1] - a[1]) / l, -(b[0] - a[0]) / l); v = (-s[0], -s[1], 0); g = 1.0 - 0.05 * (i % 2)
                        Q.plan([(*A[i], 0.5), (*A[i + 1], 0.5), (*C[i + 1], 0.5), (*C[i], 0.5)], ton(PALE, g), (0, 0, 1)); Q.plan([(*E[i], 0.0), (*E[i + 1], 0.0), (*C[i + 1], 0.5), (*C[i], 0.5)], ton(PIERRE, 0.84 * g), v)
                        h = math.atan2(v[1], v[0]); x, y = (a[0] + b[0]) / 2 + v[0] * 0.23, (a[1] + b[1]) / 2 + v[1] * 0.23; B.solide(x, y, 0.23, 0.70, 'zone-banc', 0.5, math.cos(h), math.sin(h))
                        if i in (1, 4): B.mobilier.append(['banc', round(x, 2), round(y, 2), round(h, 2), 'pierre'])
                if p.g.get('candelabres'):
                    for o in (-1, 1):
                        x, y, z = p.P(k, e[k] + o * (p.g['demi_lune'][0] + 0.12), 0.2, 0.0); R = Repere(Q, x, y, rot, B.solide); a = 0.36
                        R.bloc(-a, -a, a, a, 0.0, DE, ton(PIERRE, 1.02), 'snoe'); R.bloc(-a - 0.07, -a - 0.07, a + 0.07, a + 0.07, DE - 0.13, DE, PALE, 'hsnoe')
                        self.poses += [x, DE, -y, rot, 1.0]; R.solide(0, 0, a + 0.02, a + 0.02, 'zone-reverbere', 5.0); B.mobilier.append(['reverbere', round(x, 2), round(y, 2), 0]); B.ombre(x, y, 0.1, 0.1, 4.8, 0.6)

    # --------------------------------------------------------------- métal lissé
    def nappe(self, G, c, a, ferme=False, dehors=None, patine=0.0):
        """Une grille de points, lissée : `G` [rangs][points] ; `ferme` : chaque rang est un anneau ; `dehors` : le cœur de chaque rang, dont on s'éloigne."""
        m = self.X; r, n = len(G), len(G[0]); P = np.array(G, float); N = np.zeros_like(P); F = []
        for i in range(r - 1):
            for j in range(n if ferme else n - 1):
                q = [(i, j), (i, (j + 1) % n), (i + 1, (j + 1) % n), (i + 1, j)]; u, v = P[q[2]] - P[q[0]], P[q[3]] - P[q[1]]; w = np.cross(u, v)
                ext = sum(P[k] for k in q) / 4 - (np.asarray(dehors[i]) + np.asarray(dehors[i + 1])) / 2
                if w @ ext < 0: w = -w; q = q[::-1]
                F.append(q)
                for k in q: N[k] += w
        N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); k0 = m.n(); base, vert = np.array(lin(c)), np.array(lin(PATINE))
        for i in range(r):
            for j in range(n):
                p, w = P[i, j], N[i, j]; f = patine * max(0.0, 0.25 + 0.75 * w[2]) * (0.5 + 0.5 * math.sin(p[0] * 7.1 + p[1] * 5.3) * math.sin(p[2] * 3.7 + p[0] * 2.0)); q = (base + (vert - base) * f) * (0.62 + 0.38 * min(1.0, 1.0 + 0.9 * w[2]))
                m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += [w[0], w[2], -w[1]]; m.a['color'] += [*q.tolist(), a]
        for q in F:
            i = [k0 + u * n + v for u, v in q]; T = [P[k] for k in q]
            for t in ((0, 1, 2), (0, 2, 3)):
                if np.linalg.norm(np.cross(T[t[1]] - T[t[0]], T[t[2]] - T[t[0]])) > 1e-7: m.idx += [i[v] for v in t]

    def membre(self, R, pts, n, c=BRONZE, a=0.6, patine=0.55, ouvert=(False, False)):
        """Un membre arrondi : `pts` [(x, y, z, demi-largeur, demi-épaisseur)] ; ses deux bouts se ferment en pointe douce."""
        G, K = [], []; X = [np.array(p[:3], float) for p in pts]
        for i, p in enumerate(pts):
            t = X[min(i + 1, len(X) - 1)] - X[max(0, i - 1)]; t /= np.linalg.norm(t); s = np.array((0.0, 1.0, 0.0)); s = s - t * (s @ t); s = s / np.linalg.norm(s) if np.linalg.norm(s) > 0.3 else np.array((1.0, 0.0, 0.0)); o = np.cross(t, s)
            G.append([X[i] + s * p[3] * math.cos(q) + o * p[4] * math.sin(q) for q in (2 * math.pi * (j + 0.5) / n for j in range(n))]); K.append(X[i])
        for bout, i, j in ((ouvert[0], 0, 1), (ouvert[1], -1, -2)):
            if not bout: d = K[i] - K[j]; d = d / np.linalg.norm(d) * min(pts[i][3], pts[i][4]) * 0.6; e = [K[i] + d] * n; (G.insert(0, e), K.insert(0, K[0])) if i == 0 else (G.append(e), K.append(K[-1]))
        f = lambda v: (*R.p(v[0], v[1]), v[2]); self.nappe([[f(v) for v in g] for g in G], c, a, True, [f(v) for v in K], patine)

    # --------------------------------------------------------------- la statue
    def henri(self, x, y, rot, g, solide):
        """Le roi à cheval, vu sur place : cheval au pas, antérieur gauche levé, encolure arquée ; cavalier droit, tête nue, le bâton bas contre la cuisse droite. x vers l'avant, y à sa gauche."""
        V = self.B.V; H, haut = g.get('socle', 3.8), g.get('haut', 4.15); D = g.get('degres', 4); hm = 0.16; z0 = 0.05 + hm * D; R = Repere(V, x, y, rot, solide)
        for i in range(D): a, b = 4.5 - 0.45 * i, 3.35 - 0.45 * i; R.bloc(-a, -b, a, b, 0.0 if i == 0 else 0.05 + hm * i, 0.05 + hm * (i + 1), ton(GRIS, 1.1 - 0.22 * (i % 2)), 'hsnoe')
        # socle : plinthe, talus, dé un peu fuyant, doucine et tablette
        a, b = g['emprise'][0] / 2, g['emprise'][1] / 2; prof = [(0.20, 0.20, 0.0), (0.20, 0.20, 0.34), (-0.04, -0.04, 0.66), (-0.16, -0.13, 0.72), (-0.21, -0.18, H - 0.58), (-0.05, -0.05, H - 0.24), (0.0, 0.0, H - 0.22), (0.0, 0.0, H)]; tons = (0.93, 1.0, 0.86, 1.0, 0.9, 0.82, 1.04)
        for (u, v, p), (w, r, q), c in zip(prof, prof[1:], tons):
            for s in (-1, 1): R.plan([(-a - u, s * (b + v), z0 + p), (a + u, s * (b + v), z0 + p), (a + w, s * (b + r), z0 + q), (-a - w, s * (b + r), z0 + q)], ton(MARBRE, c), (0, s, 0.01)); R.plan([(s * (a + u), -b - v, z0 + p), (s * (a + u), b + v, z0 + p), (s * (a + w), b + r, z0 + q), (s * (a + w), -b - r, z0 + q)], ton(MARBRE, c), (s, 0, 0.01))
        z = z0 + H; R.plan([(-a, -b, z), (a, -b, z), (a, b, z), (-a, b, z)], ton(MARBRE, 0.95), (0, 0, 1)); f = lambda p, q, r: (*R.p(p, q), r); zb, zh = z0 + 1.18, z0 + 2.58; e = b - 0.13
        for i, s in enumerate((-1, 1)):
            c, d = (b - 0.13 - 0.05 * (zb - z0 - 0.72) / (H - 1.3) + 0.035, b - 0.13 - 0.05 * (zh - z0 - 0.72) / (H - 1.3) + 0.035); w = 1.29
            self.piece([f(-w * s * -1, s * c, zb), f(w * s * -1, s * c, zb), f(w * s * -1, s * d, zh), f(-w * s * -1, s * d, zh)], f'relief-{i}', ((0, 0), (1, 0), (1, 1), (0, 1)), (*R.v(0, s), 0.04), (1.0, 1.0, 0.86, 0.86))
            for u0, u1, v0, v1 in ((-w - 0.07, w + 0.07, zb - 0.07, zb), (-w - 0.07, w + 0.07, zh, zh + 0.07)): R.plan([(u0, s * (c + 0.01), v0), (u1, s * (c + 0.01), v0), (u1, s * (c + 0.01), v1), (u0, s * (c + 0.01), v1)], ton(MARBRE, 0.88), (0, s, 0))
        # bronze : une terrasse, puis le cheval et le cavalier
        k = haut / 3.9; P = lambda *Q: [(u * k, v * k, z + 0.13 + w * (k - 0.13 / 3.9), p * k, q * k) for u, v, w, p, q in Q]; M = lambda *Q, n=8, **o: self.membre(R, P(*Q), n, **o)
        u, v = 1.55 * k, 0.52 * k
        for A in (((-u, -v), (u, -v)), ((u, -v), (u, v)), ((u, v), (-u, v)), ((-u, v), (-u, -v))): n = (A[1][1] - A[0][1], A[0][0] - A[1][0], 0); q = R.v(*n[:2]); self.X.quad([f(*A[0], z), f(*A[1], z), f(*A[1], z + 0.13), f(*A[0], z + 0.13)], [(*q, 0)] * 4, BRONZE, 0.5)
        self.X.quad([f(-u, -v, z + 0.13), f(u, -v, z + 0.13), f(u, v, z + 0.13), f(-u, v, z + 0.13)], [(0, 0, 1)] * 4, ton(BRONZE, 0.8), 0.4)
        M((-1.10, 0, 1.98, .20, .24), (-.98, 0, 1.97, .36, .40), (-.70, 0, 1.92, .455, .48), (-.28, 0, 1.80, .43, .44), (.18, 0, 1.77, .44, .47), (.56, 0, 1.82, .42, .53), (.84, 0, 1.91, .31, .44), (.98, 0, 1.94, .15, .24), n=10)
        M((.50, 0, 2.00, .28, .46), (.80, 0, 2.38, .20, .35), (1.00, 0, 2.70, .145, .25), (1.13, 0, 2.90, .115, .17), n=8)
        M((1.05, 0, 2.95, .09, .11), (1.21, 0, 2.87, .125, .19), (1.33, 0, 2.66, .105, .165), (1.43, 0, 2.42, .075, .10), (1.49, 0, 2.27, .08, .095), n=8)
        # crinière en brosse, toupet, oreilles, queue
        M((.34, 0, 2.42, .05, .08), (.62, 0, 2.74, .06, .13), (.84, 0, 3.00, .06, .13), (1.05, 0, 3.10, .05, .09), (1.22, 0, 3.00, .04, .05), n=4, patine=0.8)
        for s in (-1, 1): M((1.10, .075 * s, 3.00, .035, .045), (1.10, .10 * s, 3.18, .012, .015), n=4)
        M((-1.05, 0, 2.18, .07, .08), (-1.28, 0, 2.16, .09, .11), (-1.45, 0, 1.80, .13, .14), (-1.52, 0, 1.30, .15, .13), (-1.44, 0, .92, .10, .09), (-1.33, 0, .72, .03, .03), n=6)
        for J in (((-.82, .22, 1.84, .22, .38), (-.92, .24, 1.38, .155, .23), (-1.17, .24, 1.00, .085, .12), (-1.14, .24, .52, .058, .068), (-1.18, .24, .22, .07, .078), (-1.09, .24, .09, .085, .095), (-1.06, .24, .02, .10, .12)),
                  ((-.78, -.22, 1.84, .22, .38), (-.60, -.24, 1.34, .155, .22), (-.71, -.24, .95, .085, .12), (-.50, -.24, .52, .058, .068), (-.42, -.24, .25, .07, .078), (-.33, -.24, .10, .085, .095), (-.29, -.24, .02, .10, .12)),
                  ((.64, -.21, 1.74, .17, .30), (.67, -.22, 1.32, .11, .16), (.70, -.22, .94, .085, .095), (.69, -.22, .52, .055, .06), (.68, -.22, .24, .07, .072), (.75, -.22, .09, .08, .088), (.78, -.22, .02, .095, .115)),
                  ((.68, .21, 1.78, .17, .30), (.93, .22, 1.46, .11, .155), (1.22, .22, 1.33, .088, .095), (1.17, .22, .98, .055, .06), (1.10, .22, .78, .068, .072), (1.14, .22, .63, .082, .08), (1.20, .22, .55, .09, .07))): M(*J, n=6)
        # tapis de selle et selle, sur le dos
        tour = lambda x_, cz, w, h: [(*R.p(x_ * k, w * k * math.sin(q)), z + 0.13 + (cz + h * math.cos(q)) * (k - 0.13 / 3.9)) for q in (math.radians(-118 + 236 * j / 8) for j in range(9))]; S = ((-.62, 1.90, .485, .505), (-.28, 1.80, .47, .485), (.10, 1.77, .475, .50), (.30, 1.78, .47, .52))
        self.nappe([tour(*q) for q in S], ton(BRONZE, 1.12), 0.42, False, [(*R.p(q[0] * k, 0), z + 0.13 + q[1] * k) for q in S], 0.7)
        M((-.48, 0, 2.42, .20, .07), (-.34, 0, 2.34, .26, .08), (.20, 0, 2.38, .16, .07), n=6)
        # cavalier
        M((-.13, 0, 2.32, .30, .29), (-.12, 0, 2.50, .27, .23), (-.12, 0, 2.62, .215, .175), (-.10, 0, 2.90, .285, .225), (-.09, 0, 3.14, .33, .205), (-.09, 0, 3.30, .24, .14), (-.08, 0, 3.38, .11, .10), n=10)
        M((-.12, 0, 2.55, .255, .21), (-.12, 0, 2.61, .27, .225), (-.12, 0, 2.67, .245, .20), n=10, c=ton(BRONZE, 1.15)); M((-.12, .26, 2.60, .07, .06), (-.16, .33, 2.36, .09, .05), (-.24, .37, 2.10, .05, .03), n=5)
        M((-.08, 0, 3.37, .13, .13), (-.07, 0, 3.41, .215, .205), (-.06, 0, 3.45, .12, .13), n=10, c=ton(BRONZE, 1.15)); M((-.05, 0, 3.44, .08, .09), (-.02, 0, 3.53, .105, .125), (-.01, 0, 3.66, .125, .15), (-.03, 0, 3.78, .115, .135), (-.05, 0, 3.85, .06, .08), n=8)
        M((.09, 0, 3.60, .075, .045), (.13, 0, 3.52, .06, .05), (.14, 0, 3.41, .025, .025), n=5); M((.10, 0, 3.72, .018, .02), (.155, 0, 3.655, .024, .03), n=4)
        for s in (-1, 1):
            M((-.10, .20 * s, 2.40, .16, .18), (.20, .42 * s, 2.24, .15, .17), (.36, .53 * s, 1.92, .125, .14), (.37, .55 * s, 1.72, .11, .12), (.35, .56 * s, 1.44, .105, .115), (.40, .56 * s, 1.08, .07, .078), n=6); M((.32, .56 * s, 1.04, .06, .055), (.46, .57 * s, 1.02, .07, .07), (.72, .61 * s, .99, .045, .035), n=5)
            M((-.09, .28 * s, 3.27, .12, .09), (-.09, .38 * s, 3.19, .125, .14), (-.09, .45 * s, 3.05, .11, .12), n=5)
        M((-.09, -.42, 3.12, .10, .11), (-.14, -.53, 2.82, .088, .092), (.02, -.55, 2.60, .075, .078), (.27, -.50, 2.46, .055, .06), (.36, -.49, 2.42, .06, .06), n=6); M((.16, -.48, 2.36, .028, .028), (.86, -.55, 2.62, .032, .032), n=5)
        M((-.09, .42, 3.12, .10, .11), (-.06, .55, 2.82, .088, .092), (.20, .40, 2.70, .07, .075), (.42, .20, 2.72, .055, .06), n=6); M((.02, .42, 2.44, .03, .03), (-.80, .60, 1.72, .022, .022), n=4)
        # rênes, de la bouche à la main gauche
        for s in (-1, 1): M((1.40, .075 * s, 2.38, .012, .02), (.96, .20 * s, 2.44, .012, .02), (.42, .20, 2.72, .012, .02), n=3)
        R.solide(0, 0, *g.get('enclos', (a + 1.1, b + 1.1)), 'zone-statue', round(z0 + H, 2))

    def grille(self, a, b, z, h):
        """Un pan de grille de la planche, par longueurs de 2 m environ, vu des deux côtés."""
        l = math.dist(a, b); n = max(1, round(l / 2.0)); t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
        for i in range(n):
            p, q = [(a[0] + t[0] * l * j / n, a[1] + t[1] * l * j / n) for j in (i, i + 1)]
            for s in (-1, 1): self.piece([(*p, z), (*q, z), (*q, z + h), (*p, z + h)], 'grille', ((0, 0), (1, 0), (1, 1), (0, 1)), (t[1] * s, -t[0] * s, 0.3))

    # --------------------------------------------------------------- candélabre
    def candelabre(self, loin):
        """Fonte presque noire : pied renflé à quatre lobes, fût cannelé et bagué, chapiteau évasé, lanterne à six pans et sa couronne. L'origine est sur le dé."""
        S = Sculpture.__new__(Sculpture); S.X = m = Metal(); n = 3 if loin else 8
        prof = [(0, .30), (.09, .30), (.20, .22), (.42, .25), (.64, .13), (.78, .075), (2.42, .052), (2.62, .15), (2.76, .08)] if not loin else [(0, .30), (.42, .24), (.74, .08), (2.76, .055)]
        anneau = lambda r, z, k, lobe=0.0: [(r * (1 + lobe * math.cos(4 * q)) * math.cos(q), r * (1 + lobe * math.cos(4 * q)) * math.sin(q), z) for q in (2 * math.pi * (j + 0.5 * (k == 4)) / k for j in range(k))]
        S.nappe([anneau(r, z, n, 0.16 if not loin and 0.1 < z < 0.7 else 0.0) for z, r in prof], FONTE, 0.55, True, [(0, 0, z - 0.02) for z, _ in prof], 0.0)
        k = 4 if loin else 6; verre = [(2.76, .13), (3.34, .235)]; S.nappe([anneau(r, z, k) for z, r in verre], VERRE, 1.8, True, [(0, 0, z) for z, _ in verre])
        toit = [(3.33, .275), (3.78, .03)] if loin else [(3.32, .24), (3.34, .275), (3.56, .11), (3.70, .13), (3.88, .015)]; S.nappe([anneau(r, z, k) for z, r in toit], FONTE, 0.55, True, [(0, 0, 3.3)] * len(toit))
        if not loin:
            for j in range(k):
                q = 2 * math.pi * j / k; c, s = math.cos(q), math.sin(q)
                m.quad([(.135 * c - .012 * s, .135 * s + .012 * c, 2.76), (.135 * c + .012 * s, .135 * s - .012 * c, 2.76), (.243 * c + .012 * s, .243 * s - .012 * c, 3.34), (.243 * c - .012 * s, .243 * s + .012 * c, 3.34)], [(c, s, 0)] * 4, FONTE, 0.5)
        return m

    # --------------------------------------------------------------- sorties
    def mailles(self, nom):
        r = ([dict(nom=nom + '-sculpture', mat='z-pn-sculpture', m=self.M)] if self.M.tri() else []) + ([dict(nom=nom + '-bronze', mat='vcMetal', m=self.X)] if self.X.tri() else [])
        return r + ([dict(nom=k, mat='vcMetal', m=self.candelabre(q), modele=True) for k, q in (('candelabre-pn', False), ('candelabre-pn-loin', True))] if self.poses else [])

    def mats(self): return [dict(nom='z-pn-sculpture', base='ajoure', tex={'map': 'sculpture-pn'})] if self.M.tri() else []

    def textures(self): return PA.textures() if self.M.tri() else []

    def copies(self): return [dict(nom='i-candelabre-pn', modele='candelabre-pn', mat='vcMetal', niveaux=[['candelabre-pn-loin', 13], ['', 230]], poses=self.poses)] if self.poses else []
