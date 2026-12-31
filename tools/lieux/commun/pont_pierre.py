"""T824, `style.fleuve.ponts_pierre` : un pont de pierre où l'on marche et où l'on roule (docs/lieux/fiche.md, « Fleuve »). Son tablier est le sol ordinaire du lieu
(chaussée, trottoirs, bordures et ombres du relevé) : `terre.contour` suit ses deux rives par `{"pont": i, "cote": "g" ou "d"}`. Ici ne se dessine que la pierre : parapets et
leurs solides, demi-lunes en encorbellement, avant-becs, tympans, voussoirs et voûtes, dans la pierre des quais (`t111-quai`), donc aucun appel de plus.

    axe [[x, y], [x, y]] mètres du jeu, d'une rive à l'autre ; large ; debut, fin [gauche, droite] : où finit chaque rive, en mètres le long de l'axe (biais des culées)
    piles [[gauche, droite], ...] : milieu de chaque pile sur chaque rive (l'écart fait le biais) ; pile : demi-épaisseur
    demi_lune [demi-corde, saillie] (absent : parapet droit) ; bec : saillie de l'avant-bec ; naissance, clef : hauteurs de l'arche (0 = le quai) ; culee : retrait de la première et de la dernière arche
    mascarons, corniche, bancs, candelabres : facultatifs, dessinés par `pont_sculpture.py`
    T825, facultatifs : bossages (hauteur d'un rang : ses refends en creux d'ombre) ; modillons [saillie, haut] : corniche sous le parapet ; medaillons (rayon : un N couronné dans sa couronne de laurier, sur chaque pile)"""
import math

from facade_quais import EAU, PALE, PIERRE, SOMBRE

MOUILLE, PANS, BAS, FACE = (112, 112, 92), 6, -0.95, 0.42
ton = lambda c, k: tuple(min(255.0, v * k) for v in c)


class Pont:
    def __init__(self, g, l):
        """`l` : du jeu au repère droit du lieu."""
        A, E = l(g['axe'][0]), l(g['axe'][1]); L = math.dist(A, E); self.g, self.A, self.d = g, A, ((E[0] - A[0]) / L, (E[1] - A[1]) / L)
        self.lunes = 'demi_lune' in g; self.W = g['large'] / 2; self.debut, self.fin = g.get('debut', [0.0, 0.0]), g.get('fin', [L, L])

    def P(self, k, t, u, *z):
        """Le point à `t` m le long de l'axe et `u` m au-delà de la rive `k` (0 gauche, 1 droite)."""
        s = (self.W + u) * (1 if k else -1); return (self.A[0] + self.d[0] * t + self.d[1] * s, self.A[1] + self.d[1] * t - self.d[0] * s, *z)

    def dessus(self, x, y):
        """Le point est-il sur le tablier, d'une rive à l'autre ?"""
        u, v = x - self.A[0], y - self.A[1]; t = u * self.d[0] + v * self.d[1]; return min(self.debut) < t < max(self.fin) and abs(u * self.d[1] - v * self.d[0]) < self.W

    def lune(self, k, m, f=1.0, u=0.0):
        """Le contour d'une demi-lune, de proche en proche le long de l'axe ; `f` : sa taille, `u` : son décalage."""
        c, s = self.g['demi_lune']; return [self.P(k, m - c * f * math.cos(math.pi * i / PANS), s * f * math.sin(math.pi * i / PANS) + u) for i in range(PANS + 1)]

    def rive(self, k):
        """La ligne de la rive, le fleuve à sa droite : la droite dans le sens de l'axe, la gauche à rebours."""
        r = [self.P(k, self.debut[k], 0)]
        for p in self.g['piles']: r += self.lune(k, p[k]) if 'demi_lune' in self.g else []
        r.append(self.P(k, self.fin[k], 0)); return r if k else r[::-1]

    def dessiner(self, FL):
        """`FL` : le fleuve, qui prête sa pierre (`Q`), ses parapets et ses solides."""
        g, Q, P = self.g, FL.Q, self.P; e, zi, zc, cul = g.get('pile', 2.2), g.get('naissance', -5.2), g.get('clef', -1.35), g.get('culee', 1.5); bec = g.get('bec', 4.6); d = self.d; n = g.get('voute', 10); zb = g.get('chaperon', -3.0)
        N = [(-d[1], d[0]), (d[1], -d[0])]; J = [[], []]
        for k in (0, 1):
            FL.parapet(self.rive(k), BAS, pont=True, corniche=g.get('corniche', 0.46) if g.get('mascarons') else 0.0); M = [p[k] for p in g['piles']]; J[k] = list(zip([self.debut[k] + cul] + [m + e for m in M], [m - e for m in M] + [self.fin[k] - cul])); n3 = (*N[k], 0)
            for a, b in ((self.debut[k], J[k][0][0]), (J[k][-1][1], self.fin[k])): Q.plan([P(k, a, FACE, EAU - 0.4), P(k, b, FACE, EAU - 0.4), P(k, b, FACE, BAS), P(k, a, FACE, BAS)], ton(PIERRE, 0.95), n3)
            for m in M: self.pile(Q, k, m, e, bec, zb, n3)
            for a, b in J[k]:
                C = self.arc(a, b, zi, zc, n)
                for i, ((x, zx), (y, zy)) in enumerate(zip(C, C[1:])):
                    Q.plan([P(k, x, FACE, zx), P(k, y, FACE, zy), P(k, y, FACE, BAS), P(k, x, FACE, BAS)], PIERRE, n3)
                    # voussoirs : un bandeau clair qui suit l'arche, un claveau sur deux à peine plus sombre
                    o = lambda t, z: (t + (t - (a + b) / 2) / (b - a) * 1.2, min(BAS, z + 0.62 - 0.3 * abs(2 * t - a - b) / (b - a))); (p, zp), (q, zq) = o(x, zx), o(y, zy)
                    Q.plan([P(k, x, FACE + 0.06, zx), P(k, y, FACE + 0.06, zy), P(k, q, FACE + 0.06, zq), P(k, p, FACE + 0.06, zp)], ton(PALE, 1.0 if i % 2 else 0.93), n3)
            self.orner(Q, k, J[k], M, zi, zc, n3)
        # voûtes et flancs des piles, d'une rive à l'autre ; le jour y entre par les deux bouts, le milieu est à l'ombre
        for (a0, b0), (a1, b1) in zip(*J):
            G, D = self.arc(a0, b0, zi, zc, n), self.arc(a1, b1, zi, zc, n); u = lambda q, r, f: tuple(v + (w - v) * f for v, w in zip(q, r))
            G, D = [(a0, EAU - 0.4), *G, (b0, EAU - 0.4)], [(a1, EAU - 0.4), *D, (b1, EAU - 0.4)]
            for i in range(len(G) - 1):
                q = [P(0, G[i][0], FACE, G[i][1]), P(0, G[i + 1][0], FACE, G[i + 1][1]), P(1, D[i + 1][0], FACE, D[i + 1][1]), P(1, D[i][0], FACE, D[i][1])]; mi = ((a0 + b0) / 2 + (a1 + b1) / 2) / 2; h = (G[i][0] + G[i + 1][0] + D[i][0] + D[i + 1][0]) / 4 - mi; w = (-d[0] * h, -d[1] * h, -abs(9 - abs(h)))
                for f0, f1, c in ((0.0, 0.16, 0.95), (0.16, 0.84, 0.62), (0.84, 1.0, 0.95)): Q.plan([u(q[0], q[3], f0), u(q[1], q[2], f0), u(q[1], q[2], f1), u(q[0], q[3], f1)], ton(SOMBRE, c), w)

    def orner(self, Q, k, J, M, zi, zc, n3):
        """Refends des tympans, corniche à modillons et médaillons d'une rive ; rien sans leurs clés."""
        g, P = self.g, self.P; R = lambda a, b, u, z0, z1, c: Q.plan([P(k, a, u, z0), P(k, b, u, z0), P(k, b, u, z1), P(k, a, u, z1)], c, n3)
        if 'bossages' in g:
            z = BAS - g['bossages']
            while z > zi:
                X = []
                for a, b in J: l, f = (b - a) / 2, zc - zi; r = (l * l + f * f) / (2 * f); q = z - zc + r; X.append(((a + b) / 2, math.sqrt(max(0.0, r * r - q * q)) + 0.75 if z < zc else 0.0))
                T = [self.debut[k], *(v for m, w in X for v in (m - w, m + w)), self.fin[k]]
                for a, b in zip(T[::2], T[1::2]): R(a, b, FACE + 0.02, z, z + 0.07, ton(SOMBRE, 0.9)) if b - a > 0.2 else None
                z -= g['bossages']
        if 'modillons' in g:
            s, h = g['modillons']; a, b, n = self.debut[k], self.fin[k], round((self.fin[k] - self.debut[k]) / 0.9); R(a, b, FACE + s, BAS - h, BAS + 0.05, PALE); Q.plan([P(k, a, FACE, BAS - h), P(k, b, FACE, BAS - h), P(k, b, FACE + s, BAS - h), P(k, a, FACE + s, BAS - h)], SOMBRE, (0, 0, -1)); Q.plan([P(k, a, FACE + s, BAS + 0.05), P(k, b, FACE + s, BAS + 0.05), P(k, b, 0, BAS + 0.05), P(k, a, 0, BAS + 0.05)], PALE, (0, 0, 1))
            for i in range(n): t = a + (b - a) * (i + 0.5) / n; R(t - 0.2, t + 0.2, FACE + s * 0.7, BAS - h - 0.28, BAS - h, ton(PALE, 0.96)) if all(abs(t - (p + q) / 2) > (q - p) / 4 for p, q in J) else None
        for m in M if 'medaillons' in g else []:
            r = g['medaillons']; y = zc - 0.95; u = FACE + 0.1; C = lambda f, i: (m + r * f * math.cos(math.pi * i / 7), y + r * f * math.sin(math.pi * i / 7)); F = lambda c, d, *L: Q.plan([P(k, t, u + d, z) for t, z in L], c, n3); o = 1 if k else -1; N = lambda *L: F(PALE, 0.08, *[(m + o * r * a, y + r * b) for a, b in L])
            F(ton(SOMBRE, 0.95), 0.0, *[C(0.8, i) for i in range(14)]); [F(ton(PALE, 1.04 if i % 2 else 0.86), 0.1, C(0.74, i), C(1.0, i), C(1.0, i + 1), C(0.74, i + 1)) for i in range(14)]
            N((-0.42, -0.45), (-0.24, -0.45), (-0.24, 0.45), (-0.42, 0.45)); N((0.24, -0.45), (0.42, -0.45), (0.42, 0.45), (0.24, 0.45)); N((-0.42, 0.45), (-0.2, 0.45), (0.42, -0.45), (0.2, -0.45))
            N((-0.45, 0.98), (0.45, 0.98), (0.5, 1.16), (-0.5, 1.16)); [N((x - 0.12, 1.16), (x + 0.12, 1.16), (x, 1.5)) for x in (-0.38, 0.0, 0.38)]

    @staticmethod
    def arc(a, b, zi, zc, n):
        l, f = (b - a) / 2, zc - zi; r = (l * l + f * f) / (2 * f); return [((a + b) / 2 + l * (2 * i / n - 1), zc - r + math.sqrt(max(0.0, r * r - (l * (2 * i / n - 1)) ** 2))) for i in range(n + 1)]

    def pile(self, Q, k, m, e, bec, zb, n3):
        """Avant-bec en éperon et son chaperon ; au-dessus, la demi-lune, dont la tour se resserre vers le bas (cul-de-lampe)."""
        P, d = self.P, self.d; tour = 'demi_lune' in self.g; haut = zb + 0.9
        if not tour or self.g['demi_lune'][0] < e: Q.plan([P(k, m - e, FACE, zb), P(k, m + e, FACE, zb), P(k, m + e, FACE, BAS), P(k, m - e, FACE, BAS)], PIERRE, n3)
        for o in (-1, 1):
            v = (n3[0] * 0.5 + d[0] * o, n3[1] * 0.5 + d[1] * o)
            for z0, z1, c, x in ((EAU - 0.4, EAU + 0.8, MOUILLE, 0.12), (EAU + 0.8, zb, PIERRE, 0.0), (zb - 0.18, zb + 0.06, PALE, 0.14)): Q.plan([P(k, m + o * (e + x), FACE, z0), P(k, m, bec + x, z0), P(k, m, bec + x, z1), P(k, m + o * (e + x), FACE, z1)], c, (*v, 0))
            Q.plan([P(k, m + o * (e + 0.14), FACE, zb + 0.06), P(k, m, bec + 0.14, zb + 0.06), P(k, m, FACE, haut + 0.5)], ton(PALE, 0.9), (*v, 1.2))
        if not tour: return
        R = [(self.lune(k, m, f, FACE * f), z) for f, z in ((1.0, BAS), (1.0, BAS - 0.9), (0.6, zb + 0.1))]; w = lambda i: (n3[0] * math.sin(math.pi * (i + 0.5) / PANS) - d[0] * math.cos(math.pi * (i + 0.5) / PANS), n3[1] * math.sin(math.pi * (i + 0.5) / PANS) - d[1] * math.cos(math.pi * (i + 0.5) / PANS))
        for j, ((A, za), (B, zb_)) in enumerate(zip(R, R[1:])):
            for i in range(PANS): Q.plan([(*B[i], zb_), (*B[i + 1], zb_), (*A[i + 1], za), (*A[i], za)], ton(PIERRE, 0.97 if j == 0 else 0.84), (*w(i), -0.6 * j))
