"""Boulevard de Courcelles jusqu'à la place des Ternes, et la place (docs/details-ternes.md) : terre-plein planté, halles vertes du marché
aux fleurs, étals, entrée de métro d'Hector Guimard. Constructeur `ternes`, de ce seul lieu, posé sur `courcelles`."""
import json, math, os

import numpy as np

import brouillon as B
import sol_lieu as SL
from repere import RepereLieu
from courcelles import Courcelles, Nu
from villiers import PLUS, Mur

VERT, VERT_C, VERT_S, TOIT, TOIT_C = (20, 84, 66), (30, 108, 86), (12, 46, 38), (96, 168, 146), (150, 196, 178)
FLEURS = [(214, 66, 92), (240, 196, 70), (236, 232, 220), (170, 84, 170), (236, 130, 60), (228, 128, 160)]

PLUS.update({'K': (0.68, [(0.08, 0, 0.08, 1), (0.08, 0.45, 0.58, 1), (0.24, 0.6, 0.62, 0)]), 'W': (0.98, [(0.04, 1, 0.25, 0), (0.25, 0, 0.48, 0.8), (0.48, 0.8, 0.71, 0), (0.71, 0, 0.92, 1)]),
             'Q': (0.84, [(0.24, 0.05, 0.08, 0.28), (0.08, 0.28, 0.08, 0.72), (0.08, 0.72, 0.24, 0.95), (0.24, 0.95, 0.56, 0.95), (0.56, 0.95, 0.72, 0.72), (0.72, 0.72, 0.72, 0.28), (0.72, 0.28, 0.56, 0.05), (0.56, 0.05, 0.24, 0.05), (0.48, 0.28, 0.76, -0.06)])})      # les lettres de ces enseignes que `villiers` n'a pas


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Ternes(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class MurNu(Mur):
    """Les lettres de `villiers.Mur` sur un mur de biais."""
    def __init__(self, n): self.nu, self.n = n, 1

    def plan(self, P, c, d=0.0, k=1.0): self.nu.plan(P, c, d)

    def rect(self, a, b, z0, z1, c, d=0.0, k=1.0): self.nu.rect(a, b, z0, z1, c, d)


class Ternes(Courcelles):
    def __init__(self, nom, fiche, d):
        st = fiche['paquet']['style']; rl = RepereLieu(*st['repere']); m = st['marche']['guimard']
        d['oeuvres'] = d.get('oeuvres', []) + [{'name': 'Édicule Guimard', 'p': b['p']} for b in d['bouches'] if 'p' in b and math.dist(rl.lieu(*b['p']), m) < 6]      # celle du terre-plein seulement
        super().__init__(nom, fiche, d)

    def meubler_rue(self):
        for i, q in enumerate(self.st['marche']['halles']): self.halle(i, *q)
        for i, q in enumerate(self.st['biais']): self.devanture_biais(i, *q)
        if 'cathedrale' in self.st: self.cathedrale(*self.st['cathedrale'])
        super().meubler_rue()

    def halle(self, i, c, cap, L, l):
        """Une halle du marché aux fleurs : dos de tôle verte, étal ouvert sous un auvent, toit à deux pentes verdi, lanterneau. `cap` : degrés du grand côté depuis l'axe y vers x > 0."""
        a = math.radians(cap); u, m = (math.sin(a), math.cos(a)), (math.cos(a), -math.sin(a)); V = self.V; P = lambda s, t: (c[0] + u[0] * s + m[0] * t, c[1] + u[1] * s + m[1] * t); z = SL.SLAB_H
        C = [P(-L / 2, -l / 2), P(L / 2, -l / 2), P(L / 2, l / 2), P(-L / 2, l / 2)]
        for k in range(4):                                                         # murs, dehors à droite du sens de tracé
            n = Nu(V, C[k], C[(k + 1) % 4]); e = n.L
            if (n.m[0] * (n.a[0] - c[0]) + n.m[1] * (n.a[1] - c[1])) < 0: n = Nu(V, C[(k + 1) % 4], C[k])
            n.rect(0, e, 0, 0.5, VERT_S); n.rect(0, e, 0.5, 2.7, VERT); n.rect(0, e, 2.7, 3.0, VERT_C, 0.04)
            for j in range(round(e / 1.2) + 1): s = e * j / round(e / 1.2); n.rect(max(0, s - 0.05), min(e, s + 0.05), 0, 3.0, VERT_C, 0.05)
            if k in (0, 2):
                n.rect(0.5, e - 0.5, 0.75, 2.45, (44, 40, 34), 0.06)
                r = np.random.RandomState(7 * i + k)
                for h in range(3):                                                  # gradins de bouquets
                    d = 1.25 - 0.36 * h; n.bloc(0.4, e - 0.4, 0.05 + 0.3 * h, 0.35 + 0.3 * h, d, VERT_S, 'h')
                    for j in range(int((e - 1.2) / 0.62)):
                        s = 0.7 + 0.62 * j + 0.15 * r.rand(); f = FLEURS[r.randint(6)]; self.bouquet(n, s, 0.35 + 0.3 * h, d - 0.2, f, r)
                p, q = n.p(0, 2.75, 0.05), n.p(e, 2.75, 0.05); p1, q1 = n.p(0, 2.4, 1.7), n.p(e, 2.4, 1.7)          # auvent
                V.plan([p1, q1, q, p], TOIT, (0, 0, 1)); V.plan([p, q, q1, p1], VERT_S, (0, 0, -1)); n.rect(0, e, 2.22, 2.42, VERT_C, 1.7)
        h0, h1 = 2.96, z + 4.1; F0, F1 = P(-L / 2 - 0.3, 0), P(L / 2 + 0.3, 0)
        for t in (-1, 1):
            A, D = P(-L / 2 - 0.3, t * (l / 2 + 0.35)), P(L / 2 + 0.3, t * (l / 2 + 0.35)); N = (m[0] * t * 0.4, m[1] * t * 0.4, 0.92); Q = [(*A, h0), (*D, h0), (*F1, h1), (*F0, h1)]
            V.plan(Q if t > 0 else Q[::-1], TOIT, N)
        for F_, t in ((-1, -1), (1, 1)):
            e = t * (L / 2); T = [(*P(e, -l / 2), h0), (*P(e, l / 2), h0), (*P(e, 0), h1)]; V.plan(T if t > 0 else T[::-1], VERT, (u[0] * t, u[1] * t, 0))
        self.solide(*c, L / 2, l / 2 + 1.2, 'zone-kiosque', 4.0, *u)

    def bouquet(self, n, s, z, d, c, r):
        """Un bouquet posé sur son gradin : un dôme à cinq pans irréguliers, feuillage au pied, chaque pan de sa nuance. Le dos, contre l'étal, n'est pas dessiné."""
        V, a0, R, H = self.V, r.rand() * 6.28, 0.25 + 0.06 * r.rand(), 0.24 + 0.1 * r.rand(); T = [a0 + 2 * math.pi * (k + 0.3 * r.rand()) / 5 for k in range(5)]
        bas, haut = [n.p(s + 0.7 * R * math.cos(t), z, d + 0.5 * R * math.sin(t)) for t in T], [n.p(s + R * math.cos(t), z + H * 0.55, d + 0.75 * R * math.sin(t)) for t in T]; cime = n.p(s, z + H, d)
        for k in range(5):
            j = (k + 1) % 5; t = (T[k] + (T[j] if j else T[0] + 2 * math.pi)) / 2; o, w = n.p(0, 0, 0), n.p(math.cos(t), 0, math.sin(t)); N = (w[0] - o[0], w[1] - o[1]); q = 0.78 + 0.34 * r.rand(); f = tuple(min(255, round(v * q)) for v in c)
            pan = lambda P, col, v: V.plan(P if sum(x * y for x, y in zip(np.cross(np.subtract(P[1], P[0]), np.subtract(P[2], P[0])), v)) > 0 else P[::-1], col, v)
            if math.sin(t) > -0.3: pan([bas[k], bas[j], haut[j], haut[k]], (70, 110, 52), (N[0], N[1], -0.2))
            pan([haut[k], haut[j], cime], f, (0.6 * N[0], 0.6 * N[1], 0.8))

    def cathedrale(self, c, n):
        """Saint-Alexandre-Nevsky au bout de la rue Pierre-le-Grand, vue à cent mètres : porche à grand arc et mosaïque, flèches de pierre à bulbes dorés.
        `c` : milieu du front ; `n` : direction de la rue vers le boulevard. Le sol du bout de la rue en plus : le plan du lieu s'arrête avant."""
        V = self.V; l = math.hypot(*n); n = (n[0] / l, n[1] / l); t = (-n[1], n[0]); q = lambda s, d, z: (c[0] + t[0] * s + n[0] * d, c[1] + t[1] * s + n[1] * d, z)
        N = lambda s, d, z=0.0: (t[0] * s + n[0] * d, t[1] * s + n[1] * d, z); r = lambda a, b, z0, z1, d, col: V.plan([q(a, d, z0), q(b, d, z0), q(b, d, z1), q(a, d, z1)], col, N(0, 1))
        P, C, O, OR, BL = (196, 188, 170), (212, 204, 186), (156, 146, 126), (226, 176, 62), (54, 84, 128)
        V.plan([q(-9, 0, 0.02), q(9, 0, 0.02), q(9, 36, 0.02), q(-9, 36, 0.02)], (92, 92, 92), (0, 0, 1))
        def corps(a, b, d0, d1, z0, z1, col=P):
            r(a, b, z0, z1, d1, col); V.plan([q(a, d1, z1), q(b, d1, z1), q(b, d0, z1), q(a, d0, z1)], O, (0, 0, 1))
            for s, e in ((a, -1), (b, 1)): V.plan([q(s, d0, z0), q(s, d1, z0), q(s, d1, z1), q(s, d0, z1)], O, N(e, 0))
        def arc(s, z, R, d, col, k=10):
            for i in range(k): a, b = math.pi * i / k, math.pi * (i + 1) / k; V.plan([q(s, d, z), q(s + R * math.cos(a), d, z + R * math.sin(a)), q(s + R * math.cos(b), d, z + R * math.sin(b))], col, N(0, 1))
        def fleche(s, d, R, z0, z1, z2, z3):
            F = [(math.cos(math.pi * (i + 0.5) / 4), math.sin(math.pi * (i + 0.5) / 4)) for i in range(9)]
            for i in range(8):                                                    # tambour à baies, flèche à huit pans, bulbe doré
                (a, b), (e, f) = F[i], F[i + 1]; M = N((a + e) / 2, (b + f) / 2); g = lambda R_, z: [q(s + R_ * a, d + R_ * b, z), q(s + R_ * e, d + R_ * f, z)]; col = C if i % 2 else P
                V.plan([*g(R, z0), *g(R, z1)[::-1]], col, M); h = z1 - z0; m = lambda k, z: q(s + R * 1.01 * (a + (e - a) * k), d + R * 1.01 * (b + (f - b) * k), z)
                V.plan([m(0.32, z0 + 0.15 * h), m(0.68, z0 + 0.15 * h), m(0.68, z0 + 0.8 * h), m(0.32, z0 + 0.8 * h)], (74, 68, 60), M)
                G0, G1 = g(R * 1.08, z1), g(R * 0.13, z2); V.plan([*G0, *G1[::-1]], col, (*M[:2], 0.3))
                Z = z3 - z2; B_ = [(0.13, 0), (0.3, 0.28), (0.26, 0.5), (0.05, 0.85), (0.02, 1.0)]
                for (r0, h0), (r1, h1) in zip(B_, B_[1:]): V.plan([*g(R * r0, z2 + Z * h0), *g(R * r1, z2 + Z * h1)[::-1]], OR, (*M[:2], 0.3))
            r(s - 0.06, s + 0.06, z3, z3 + R * 0.6, d, OR); r(s - R * 0.16, s + R * 0.16, z3 + R * 0.32, z3 + R * 0.4, d, OR)
        corps(-10, 10, -23, 0, 0, 15.5); r(-10.2, 10.2, 14.9, 15.7, 0.25, C); r(-10.2, 10.2, 8.6, 9.0, 0.2, C)
        for s in (-8.2, 8.2):                                                     # baies géminées des côtés
            for e in (-0.8, 0.8): r(s + e - 0.5, s + e + 0.5, 10.2, 12.8, 0.06, (74, 68, 60)); arc(s + e, 12.8, 0.5, 0.06, (74, 68, 60), 6)
        corps(-6.4, 6.4, 0, 3.2, 0, 17.0); r(-6.6, 6.6, 16.5, 17.2, 3.4, C)       # corps du milieu : lunette de mosaïque, puis le porche
        arc(0, 11.2, 4.6, 3.24, C, 12); arc(0, 11.2, 4.0, 3.28, BL, 12); arc(0, 11.2, 1.3, 3.32, OR, 8); r(-0.7, 0.7, 11.2, 14.4, 3.32, OR)
        corps(-5.0, 5.0, 3.2, 7.4, 0, 7.6, C); V.plan([q(-5.4, 7.4, 7.6), q(5.4, 7.4, 7.6), q(0, 7.4, 10.6)], P, N(0, 1))
        for e in (-1, 1): V.plan([q(5.4 * e, 7.5, 7.6), q(5.4 * e, 3.2, 7.6), q(0, 3.2, 10.8), q(0, 7.5, 10.8)], O, N(e * 0.5, 0, 0.85))
        r(-2.6, 2.6, 0, 4.2, 7.44, (60, 50, 42)); arc(0, 4.2, 2.6, 7.44, (60, 50, 42), 10); r(-0.8, 0.8, 8.2, 9.3, 7.44, OR)
        fleche(0, -11, 5.6, 15.5, 25.5, 43.5, 48.0)
        for s, d in ((-7.4, -4), (7.4, -4), (-7.4, -18.5), (7.4, -18.5)): fleche(s, d, 2.5, 15.5, 20.0, 29.0, 31.6)

    def devanture_biais(self, i, a, b, s0, s1, nom, bois, store, terrasse):
        """Un commerce sur un front de biais, que les rangées de `commerces` n'atteignent pas : glaces sur fond clair, bandeau à lettres, store et haies en bacs."""
        n = Nu(self.V, a, b); R, B_ = n.rect, n.bloc; fonce = tuple(int(c * 0.6) for c in bois); r = np.random.RandomState(40 + i)
        B_(s0, s1, 0, 0.45, 0.14, fonce, 'h'); R(s0, s1, 0.45, 2.75, (66, 52, 38), 0.05); B_(s0, s1, 2.75, 3.4, 0.2, tuple(bois), 'hb')
        k = max(2, round((s1 - s0) / 1.7)); p = (s1 - s0) / k; m = k // 2
        for j in range(k):
            u, w = s0 + p * j + 0.09, s0 + p * (j + 1) - 0.09
            R(u, w, 0.1 if j == m else 0.55, 2.6, (206, 164, 104) if store else (176, 172, 160), 0.07); R(u, w, 1.9, 2.6, (238, 206, 150), 0.08)
            if j != m:
                for h in range(3): q = u + (w - u) * (0.18 + 0.3 * h); R(q, q + 0.3, 0.55, 0.95 + 0.5 * r.rand(), FLEURS[r.randint(6)] if not store else (92, 62, 44), 0.09)
        for j in range(k + 1): s = s0 + p * j; B_(max(s0, s - 0.09), min(s1, s + 0.09), 0, 2.8, 0.17, tuple(bois))
        self.mot_nu(n, s0 + 0.15, s1 - 0.15, 2.86, 0.42, nom, 0.22, (240, 222, 170))
        if store:
            c = tuple(store); P = [n.p(s0, 2.72, 0.2), n.p(s1, 2.72, 0.2), n.p(s1, 2.2, 1.6), n.p(s0, 2.2, 1.6)]
            self.V.plan(P, c, (n.m[0] * 0.3, n.m[1] * 0.3, 0.9)); self.V.plan(P, fonce, (0, 0, -1)); R(s0, s1, 1.95, 2.2, c, 1.6)
        if terrasse:
            for j in range(int((s1 - s0) / 2.2)):
                s = s0 + 0.5 + 2.2 * j
                if abs(s + 0.8 - (s0 + p * (m + 0.5))) < 1.5: continue
                B_(s, s + 1.7, 0, 0.42, 1.75, fonce, 'h', 1.35); B_(s + 0.04, s + 1.66, 0.42, 1.0, 1.72, (38, 72, 36), 'h', 1.38); x, y, _ = n.p(s + 0.85, 0, 1.55); self.solide(x, y, 0.85, 0.2, 'zone-jardiniere', 1.0, *n.u)

    def mot_nu(self, n, a, b, z, h, texte, d, c):
        l = min(b - a, 0.46 * len(texte)); m = (a + b) / 2; a, b = m - l / 2, m + l / 2; MurNu(n).mot(a, b, z, h, texte, d, c)
