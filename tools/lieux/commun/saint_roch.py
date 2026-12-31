"""La rue Saint-Roch vue de la rue de Rivoli (B876) : ses deux rangs jusqu'à la rue Saint-Honoré, le coin de la façade de l'église, et la suite de la rue
derrière. Emprises d'OpenStreetMap, en repère du jeu ; hauteurs lues sur les photos de Panoramax. D'aucun endroit où l'on marche on ne voit la façade au-delà de
8,5 m de son angle : le reste (portail, fronton entier) n'est pas dessiné."""
import math

import rue_arcades as RU

OUEST = [(737.5, 284.0)]                                                      # bord ouest, du sud au nord : du fond des îlots de Rivoli (y 223) à la rue Saint-Honoré
EST = [(750.6, 236.4), (749.6, 256.0), (748.6, 279.5)]
OUEST_N = [(738.2, 296.6), (736.5, 323.0), (735.2, 345.0), (730.5, 440.0), (728.4, 484.0)]
EST_N = [(747.4, 345.0), (744.6, 400.0), (740.4, 440.0), (737.6, 484.0)]      # derrière l'église
COIN, SUITE = (743.9, 302.5), (750.9, 301.4)                                  # l'angle de la façade, et un point de son nu
FLANC = [(747.1, 341.0), (745.3, 307.0)]                                      # chapelles basses, le long de la rue
VU = 8.5                                                                      # largeur de façade visible
HAUTS = (17.4, 16.2, 18.3, 15.4, 17.0, 18.8, 16.0)
PARVIS, BASE, CHAP, CORN, ATTIQUE = 1.8, 2.7, 11.2, 13.3, 15.8


class SaintRoch:
    def __init__(self, P, rl): self.P, self.rl = P, rl; self.G = lambda *p: tuple(rl.lieu(*p)[:2])

    def pan(self, a, b): return RU.Pan(self.G(*a), self.G(*b))

    def rang(self, pts, inverse=False, pas=3.6, graine=0):
        """Un bord de rue : des immeubles de trois à cinq travées, hauteurs inégales, commerces au pied ; `pts` du sud au nord, le dehors à droite de la marche."""
        P = self.P; pts = pts[::-1] if inverse else pts; j = graine
        for a, b in zip(pts, pts[1:]):
            F = self.pan(a, b); n = max(1, round(F.L / pas)); w = F.L / n; i = 0
            while i < n:
                k = min(n - i, 3 + (j * 5 + 1) % 3); h = HAUTS[j % len(HAUTS)]; s0, s1 = i * w, (i + k) * w; case = ('etage', 'etage2')[j % 2]
                for t in range(k):
                    s = s0 + t * w; P.lame(F, s, s + w, 0, 0, RU.ZC, 0, RU.VITRINES[(j + t // 2) % 3]); P.lame(F, s, s + w, RU.ZC, 0, h, 0, case)
                P.lame(F, s0, s1, h - 0.45, 0.02, h, 0.4, 'console', (0, 0.05, 1, 0.9)); P.lame(F, s0, s1, h, 0.4, h + 4.0, -1.9, 'zinc')
                for s, q in ((s0, -1), (s1, 1)): P.flanc(F, s, 0, -6.0, h - 3.4, h, q, 'nu'); P.face([F.P(s, h, 0.4), F.P(s, h + 4.0, -1.9), F.P(s, h, -6.0)], F.v(q, 0), [RU.AR.uv('nu', *u) for u in ((0, 0), (0.4, 0.8), (1, 0))])
                if j % 2: P.bloc(F, s1 - 1.0, s1 - 0.1, -3.4, -1.2, h + 1.5, h + 6.0, 'souche')
                i += k; j += 1

    def mur(self, F, s0, s1, d, z0, z1, case='nu', lum=None):
        """Pierre nue, en carreaux de moins de 4 m : l'image ne s'étire pas."""
        n, m = max(1, math.ceil((s1 - s0) / 4)), max(1, math.ceil((z1 - z0) / 4.4)); w, h = (s1 - s0) / n, (z1 - z0) / m
        for i in range(n):
            for j in range(m): self.P.pan(F, s0 + i * w, z0 + j * h, s0 + (i + 1) * w, z0 + (j + 1) * h, d, case, (0, 0, min(1, w / 3.6), min(1, h / 4.4)), lum)

    def fut(self, F, s, d, r, z0, z1, n=5):
        """Colonne engagée : cinq pans, tailloir et base carrés."""
        A = [math.pi * i / n for i in range(n + 1)]; Q = lambda a, k: (s - r * k * math.cos(a), d + r * k * math.sin(a))
        for i, (a, b) in enumerate(zip(A, A[1:])):
            (sa, da), (sb, db) = Q(a, 1), Q(b, 1); (ta, ea), (tb, eb) = Q(a, 0.86), Q(b, 0.86); m = (a + b) / 2; u = i / n
            self.P.face([F.P(sa, z0, da), F.P(sb, z0, db), F.P(tb, z1, eb), F.P(ta, z1, ea)], F.v(-math.cos(m), math.sin(m)), [RU.AR.uv('nu', *q) for q in ((u * 0.5, 0), (u * 0.5 + 0.1, 0), (u * 0.5 + 0.1, 1), (u * 0.5, 1))])
        for a, b, e in ((z0 - 0.35, z0, 1.22), (z1, z1 + 0.32, 1.2)): self.P.bloc(F, s - r * e, s + r * e, d, d + r * e, a, b, 'nu', (0, 0, 0.3, 0.1), dessous=a > 5)

    def eglise(self):
        P = self.P; F = self.pan(COIN, SUITE); nu = lambda a, b, d0, d1, z0, z1, **k: P.bloc(F, a, b, d0, d1, z0, z1, 'nu', (0, 0, min(1, (b - a) / 3.6), min(1, (z1 - z0) / 4.4)), **k)
        # emmarchement : treize degrés en six ressauts, le muret du coin, le parvis
        for i in range(6): P.bloc(F, 1.3, VU + 2, 0.0, 5.6 - 0.62 * i, PARVIS * i / 6, PARVIS * (i + 1) / 6, 'nu', (0, 0, 1, 0.08), lum=None)
        nu(0.0, 1.3, 0.0, 6.4, 0, 2.5); nu(-0.1, 1.4, 5.0, 6.5, 2.5, 2.75)
        # le bas-côté : mur, porte sous son arc aveugle, puis l'avant-corps qui porte le portail
        x0, x1, zp, c, r = 2.95, 4.85, 6.4, 3.9, 1.45; e = 0.45
        self.mur(F, 0, x0, 0, PARVIS, CHAP + 0.3); self.mur(F, x1, 5.6, 0, PARVIS, CHAP + 0.3); self.mur(F, x0, x1, 0, zp, CHAP + 0.3)
        P.pan(F, x0, PARVIS, x1, zp, -e, 'sombre'); [P.flanc(F, x, 0, -e, PARVIS, zp, k, 'nu', (0, 0, 0.1, 0.9)) for x, k in ((x0, 1), (x1, -1))]; nu(2.3, 5.5, 0, 0.3, 6.55, 6.95, dessous=True)
        A = [(c - r * math.cos(math.pi * i / 6), 7.5 + r * 0.95 * math.sin(math.pi * i / 6)) for i in range(7)]; O = lambda x, z, k: F.P(c + (x - c) * k, 7.5 + (z - 7.5) * k, 0.14)
        for (a, za), (b, zb) in zip(A, A[1:]):
            P.face([O(a, za, 1), O(b, zb, 1), O(b, zb, 1.17), O(a, za, 1.17)], F.v(0, 1), [RU.AR.uv('nu', *q) for q in ((0.1, 0.1), (0.3, 0.1), (0.3, 0.2), (0.1, 0.2))])
            P.face([F.P(c, 7.5, 0.02), F.P(a, za, 0.02), F.P(b, zb, 0.02)], F.v(0, 1), [RU.AR.uv('nu', *q) for q in ((0.3, 0.3), (0, 0.6), (0.3, 0.6))], 'ombre')
        self.mur(F, 5.6, VU, 0.7, PARVIS, CHAP + 0.3); P.flanc(F, 5.6, 0.7, 0, PARVIS, CHAP + 0.3, -1, 'nu', (0, 0, 0.2, 1))
        # l'ordre du bas sur ses dés
        nu(-0.1, 2.45, 0, 1.0, PARVIS, BASE - 0.35); nu(5.55, VU, 0.7, 1.75, PARVIS, BASE - 0.35)
        for s, d in ((0.55, 0.3), (1.8, 0.3), (6.25, 1.0), (7.8, 1.0)): self.fut(F, s, d, 0.55, BASE, CHAP)
        # entablement : architrave, frise, corniche qui déborde et file en retour sur la rue
        for a, b, d0, d in ((-0.12, 5.5, -1.0, 0.95), (5.5, VU, -1.0, 1.7)):
            nu(a, b, d0, d - 0.1, CHAP + 0.32, 12.45, dessous=True); n = max(1, round((b - a) / 1.8)); w = (b - a) / n
            for i in range(n): P.lame(F, a + i * w, a + (i + 1) * w, 12.45, d - 0.08, 12.9, d + 0.42, 'console', (0, 0.05, 1, 0.7))
            nu(a - 0.45, b + (0.45 if b < VU else 0), d0, d + 0.6, 12.9, CORN, dessous=True); P.flanc(F, a, d, d0, 12.45, 12.9, -1, 'nu', (0, 0, 0.3, 0.1))
        # attique, le groupe assis au coin, la volute qui monte au second ordre
        nu(0.0, 6.0, -1.4, 0.2, CORN, 14.7); nu(0.1, 2.7, -1.5, 0.75, CORN, ATTIQUE); nu(-0.05, 2.85, -1.6, 0.9, ATTIQUE - 0.22, ATTIQUE); self.groupe(F, 1.4, -0.3, ATTIQUE)
        V = [(3.2, 14.7), (4.6, 15.2), (5.4, 16.5), (5.9, 18.6)]; U = RU.AR.uv
        for (a, za), (b, zb) in zip(V, V[1:]): P.face([F.P(a, 14.6, 0), F.P(b, 14.6, 0), F.P(b, zb, 0), F.P(a, za, 0)], F.v(0, 1), [U('nu', *q) for q in ((0, 0), (0.4, 0), (0.4, 0.8), (0, 0.6))]); P.face([F.P(a, za, 0.1), F.P(b, zb, 0.1), F.P(b, zb, -0.9), F.P(a, za, -0.9)], F.v(za - zb, 0, b - a), [U('nu', *q) for q in ((0, 0), (0.4, 0), (0.4, 0.2), (0, 0.2))])
        self.mur(F, 5.9, VU, 0.35, CORN, 23.0); P.flanc(F, 5.9, 0.35, -1.6, CORN, 18.2, -1, 'nu', (0, 0, 0.5, 1)); P.flanc(F, 5.9, 0.35, -1.6, 18.2, 23.0, -1, 'nu', (0, 0, 0.5, 1)); nu(5.8, VU, 0.35, 1.6, CORN, 14.6)
        for s in (6.55, 7.9): self.fut(F, s, 0.65, 0.46, 15.0, 21.4)
        nu(5.8, VU, -1.6, 1.25, 21.72, 22.6, dessous=True); nu(5.35, VU, -1.6, 1.9, 22.6, 23.2, dessous=True)
        w = VU - 5.35; P.face([F.P(5.35, 23.2, 1.7), F.P(VU, 23.2, 1.7), F.P(VU, 23.2 + w * 0.42, 1.7)], F.v(0, 1), [U('nu', *q) for q in ((0, 0), (0.9, 0), (0.9, 0.5))]); P.face([F.P(5.2, 23.2, 2.0), F.P(VU, 23.2 + w * 0.46, 2.0), F.P(VU, 23.2 + w * 0.46, -1.6), F.P(5.2, 23.2, -1.6)], F.v(-0.42, 0, 1), [U('nu', *q) for q in ((0, 0), (0.9, 0), (0.9, 0.3), (0, 0.3))])
        # la nef d'ardoise derrière le groupe ; le flanc le long de la rue : mur du bas-côté, chapelles basses et leur toit
        self.mur(F, 2.2, 6.0, -6.0, CORN, 14.9); P.face([F.P(2.2, 14.9, -5.8), F.P(6.5, 14.9, -5.8), F.P(6.5, 18.6, -5.8), F.P(4.6, 18.6, -5.8)], F.v(0, 1), [U('ardoise', *q) for q in ((0, 0), (1, 0), (1, 1), (0.5, 1))]); P.face([F.P(2.2, 14.9, -5.8), F.P(4.6, 18.6, -5.8), F.P(4.6, 18.6, -40.0), F.P(2.2, 14.9, -40.0)], F.v(-1, 0, 0.7), [U('ardoise', *q) for q in ((0, 0), (0, 1), (1, 1), (1, 0))])
        for a, b in ((0.95, -1.2), (-1.2, -3.0)):
            for z0, z1 in ((0, 4.0), (4.0, 8.0), (8.0, CHAP + 0.32)): P.flanc(F, 0, min(a, 0.0), b, z0, z1, -1, 'nu', (0, 0, 0.6, 0.9))
        C = self.pan(*FLANC); n = round(C.L / 5.6); w = C.L / n
        for i in range(n):
            s = i * w; self.mur(C, s, s + w, 0, 0, 7.6); P.pan(C, s + 1.9, 3.2, s + w - 1.9, 6.4, 0.03, 'sombre', (0, 0, 1, 1)); P.lame(C, s, s + w, 7.3, 0.02, 7.6, 0.35, 'console', (0, 0.05, 1, 0.7)); P.lame(C, s, s + w, 7.6, 0.35, 10.2, -4.2, 'ardoise', (0, 0, 1, 0.7))
        P.flanc(C, C.L, 0, -5, 0, 7.6, 1, 'nu')

    def groupe(self, F, s, d, z):
        """Un docteur de l'Église assis et un enfant : une masse drapée, un buste, deux têtes ; à 110 m, sa silhouette."""
        P = self.P
        def cone(s, d, r0, r1, z0, z1, n=5, du=0.0):
            A = [2 * math.pi * i / n for i in range(n + 1)]; q = [RU.AR.uv('nu', *u) for u in ((0, 0), (0.15, 0), (0.15, 0.3), (0, 0.3))]
            for a, b in zip(A, A[1:]):
                m = (a + b) / 2; P.face([F.P(s + r0 * math.cos(a), z0, d + r0 * math.sin(a)), F.P(s + r0 * math.cos(b), z0, d + r0 * math.sin(b)), F.P(s + du + r1 * math.cos(b), z1, d + r1 * math.sin(b)), F.P(s + du + r1 * math.cos(a), z1, d + r1 * math.sin(a))], F.v(math.cos(m), math.sin(m), (r0 - r1) / (z1 - z0)), q)
        cone(s, d, 0.85, 0.62, z, z + 0.95); cone(s, d, 0.6, 0.3, z + 0.95, z + 1.85, du=0.05); cone(s + 0.08, d, 0.2, 0.13, z + 1.85, z + 2.3); cone(s + 0.95, d + 0.1, 0.36, 0.2, z, z + 1.0); cone(s + 0.95, d + 0.1, 0.16, 0.08, z + 1.0, z + 1.32)

    def poser(self, a, b, plan, enrobe, trottoir):
        """`a`, `b` : les deux coins de la rue au nu de l'îlot, dans le repère du lieu ; `plan` : le sol peint à plat."""
        J = self.rl.jeu; o, e = J(-36.0, a)[:2], J(-36.0, b)[:2]; up = (0, 0, 1); G = self.G; sol = lambda pts, c, z=0.0: plan([(*G(*p), z) for p in pts], c, up)
        ouest, est = [o] + OUEST, [e] + EST; self.rang(ouest, graine=1); self.rang(est, True, graine=4); self.rang(OUEST_N, pas=7.2, graine=2); self.rang(EST_N, True, pas=7.2, graine=6)
        for p, q in ((OUEST[-1], (730.0, 283.4)), ((730.0, 296.2), OUEST_N[0]), ((757.0, 278.7), EST[-1])):             # retours sur la rue Saint-Honoré
            F = self.pan(p, q); n = max(1, round(F.L / 3.6)); w = F.L / n
            for i in range(n): self.P.lame(F, i * w, (i + 1) * w, 0, 0, RU.ZC, 0, 'vitrine2'); self.P.lame(F, i * w, (i + 1) * w, RU.ZC, 0, 17.0, 0, 'etage2'); self.P.lame(F, i * w, (i + 1) * w, 17.0, 0.4, 21.0, -1.9, 'zinc')
        self.P.fond_de_rue(self.pan((724.0, 483.0), (742.0, 484.5))); self.eglise()
        bords = [o, *OUEST, *OUEST_N], [e, *EST, (750.0, 296.0), *EST_N]; w = 1.6
        sol([o, e, EST[-1], OUEST[-1]], enrobe); sol([(730.0, 284.2), (758.0, 278.7), (758.0, 296.0), (730.0, 296.2)], enrobe); sol([OUEST_N[0], (750.0, 296.0), (750.0, 345.0), OUEST_N[2]], enrobe); sol([OUEST_N[2], (750.0, 345.0), EST_N[-1], OUEST_N[-1]], enrobe)
        for B, k in ((ouest, 1), (est, -1), (OUEST_N, 1)):                    # trottoirs
            for p, q in zip(B, B[1:]): v = [p, q, (q[0] + k * w, q[1]), (p[0] + k * w, p[1])]; sol(v, trottoir, 0.06)
