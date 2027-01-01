"""T914 : les deux édifices notables du lieu `capucines`, dessinés à la place des maisons ordinaires de leurs fronts : l'ancien siège du Crédit
lyonnais (19 bd des Italiens) et le Palais Berlitz (31, angle de la rue Louis-le-Grand). Hauteurs, avant-corps, combles et rythme des baies relevés
sur des vues Panoramax redressées (docs/details-capucines.md, « Édifices notables »). Aucune texture ni matière de plus : pierre et croisées de l'atlas
des façades, relief en couleurs de sommet dans les blocs du mobilier. Aucun nom sur les murs. Le Palais Berlitz (années 1930) reste un volume simple :
proue arrondie, bandeaux de fenêtres, étages en retrait ; ses ornements ne sont pas repris."""
import math

import maisons as MA
import maison_doree as MD
import zones_royale_facades as A
from zones_outils import VERS_SOLEIL

DOS = MA.DOS
GRISE, GRISE_F, CHAUDE, CHAUDE_C = (228, 211, 180), (198, 184, 158), (220, 204, 172), (232, 218, 190)      # pierre du bas, son creux ; pierre des étages, ses moulures
METAL, METAL_C, GLACE, GLACE_H, FER = (62, 66, 62), (112, 122, 114), (112, 110, 110), (142, 148, 150), (52, 52, 50)
ARDOISE, PLOMB, CADRAN = (92, 100, 112), (176, 182, 186), (236, 234, 222)
BLANCHE, BLANCHE_F, BRUNE, BRUNE_F, HUISSERIE = (234, 230, 220), (200, 196, 186), (186, 170, 150), (160, 145, 127), (62, 62, 60)
CIEL = ((110, 118, 120), (134, 142, 142), (120, 129, 132), (150, 156, 152))                                  # glaces des bandeaux, un ton par panneau


class Devant:
    """Ombre portée d'un mur, lue 70 cm devant lui : au nu même du relevé, un mur au soleil tombait à l'ombre de son propre immeuble, panneau par panneau."""
    def __init__(self, o, n): self.o, self.n = o, n

    def a_l_ombre(self, x, y, z): return self.o.a_l_ombre(x + self.n[0] * 0.7, y + self.n[1] * 0.7, z)


class Ruban:
    """Une suite de murs bout à bout, la rue à droite. `P(s, a, z)` : le point à `s` mètres du début, avancé de `a` vers la rue (angles en onglet)."""
    def __init__(self, V, FA, pts):
        self.V, self.FA, self.v = V, FA, pts; n = len(pts); self.l = [math.dist(a, b) for a, b in zip(pts, pts[1:])]; self.s = [sum(self.l[:i]) for i in range(n)]; self.L = self.s[-1]; self.mats = {}
        self.n = [((b[1] - a[1]) / l, (a[0] - b[0]) / l) for a, b, l in zip(pts, pts[1:], self.l)]; self.m = []
        for i in range(n):
            u, w = self.n[max(0, i - 1)], self.n[min(n - 2, i)]; f = 1 / (1 + u[0] * w[0] + u[1] * w[1]); self.m.append(((u[0] + w[0]) * f, (u[1] + w[1]) * f))

    def face(self, pts, c, n, k, av):
        """Face d'un mur : le fond d'une baie (av < -0,1) garde l'ombre de son tableau. Un ton très sombre est posé en gris exact :
        au pas de 1/64 du paquet, ses trois composantes s'arrondissaient chacune de leur côté et la glace virait au violet."""
        V = self.V; o = V.o
        if o is not None and av > -0.1 and abs(n[0]) + abs(n[1]) > 0.9: V.o = Devant(o, n)
        V.plan(pts, c, n, k); V.o = o; C = V.a['color']; t = C[-3:]
        if max(t) < 0.08: C[-3 * len(pts):] = [max(2, round(sum(t) / 3 * 64)) / 64] * (3 * len(pts))

    def seg(self, s): return next((i for i in range(len(self.l) - 1) if s < self.s[i + 1] - 1e-6), len(self.l) - 1)

    def mat(self, i, z):
        """Matière de l'atlas d'un mur : au soleil, à moins d'être à l'ombre de l'immeuble d'en face, comme son relief ; le soubassement est jugé à part."""
        bas = z < 2.5; c = i, bas
        if c not in self.mats:
            n, o = self.n[i], self.V.o; x, y, z = self.P(self.s[i] + self.l[i] / 2, 0.0, 1.5 if bas else 5.7, i); soleil = n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1] > DOS
            self.mats[c] = self.FA.soleil if soleil and not (o is not None and Devant(o, n).a_l_ombre(x, y, z)) else self.FA.dos
        return self.mats[c]

    def P(self, s, a, z, i=None):
        i = self.seg(s) if i is None else i; t = (s - self.s[i]) / self.l[i]; (x, y), (u, w), m, k = self.v[i], self.v[i + 1], self.m[i], self.m[i + 1]
        return x + m[0] * a + (u + k[0] * a - x - m[0] * a) * t, y + m[1] * a + (w + k[1] * a - y - m[1] * a) * t, z

    def morceaux(self, a, b):
        """[(début, fin, mur)] : l'intervalle coupé aux angles."""
        c = [a] + [s for s in self.s if a + 0.02 < s < b - 0.02] + [b]; return [(u, w, self.seg((u + w) / 2)) for u, w in zip(c, c[1:])]

    def bande(self, a, b, z0, z1, a0, c, a1=None, k=1.0, dz=0.0):
        """Bande de `a` à `b`, de (avancée a0, z0) à (a1, z1) : un mur, un talus, et un dessus ou un dessous si z0 = z1 (`dz` dit lequel)."""
        a1 = a0 if a1 is None else a1
        for u, w, i in self.morceaux(a, b):
            n = self.n[i]; self.face([self.P(u, a0, z0, i), self.P(w, a0, z0, i), self.P(w, a1, z1, i), self.P(u, a1, z1, i)], c, (n[0] * (dz == 0 or z1 > z0), n[1] * (dz == 0 or z1 > z0), dz), k, a0)

    def joue(self, s, vers, a0, a1, z0, z1, c, k=1.0):
        i = self.seg(s - 0.01 * vers) if vers > 0 else self.seg(s + 0.01); n = self.n[i]; self.V.plan([self.P(s, a0, z0, i), self.P(s, a1, z0, i), self.P(s, a1, z1, i), self.P(s, a0, z1, i)], c, (-n[1] * vers, n[0] * vers, 0), k)

    def bloc(self, a, b, z0, z1, av, c, f='bj', k=1.0, fond=0.0, rang=None):
        """Saillie : face, dessous (b), dessus (h), joues (j). `rang` (base, hauteur) : face en pierre à refends."""
        if rang: self.appareil(a, b, z0, z1, av, *rang)
        else: self.bande(a, b, z0, z1, av, c, k=k)
        if 'b' in f: self.bande(a, b, z0, z0, fond, c, av, 0.7 * k, -1)
        if 'h' in f: self.bande(a, b, z1, z1, fond, c, av, k, 1)
        if 'j' in f: self.joue(a, -1, fond, av, z0, z1, c, 0.95 * k); self.joue(b, 1, fond, av, z0, z1, c, 0.8 * k)

    def creux(self, a, b, z0, z1, r, c, av=0.0, appui=True):
        """Tableaux d'une baie, du mur (`av`) à son fond (-r)."""
        self.joue(a, 1, -r, av, z0, z1, c, 0.7); self.joue(b, -1, -r, av, z0, z1, c, 0.92); self.bande(a, b, z1, z1, -r, c, av, 0.55, -1)
        if appui: self.bande(a, b, z0, z0, -r, c, av, 1.0, 1)

    def atlas(self, a, b, z0, z1, av, u0, u1, v0, v1):
        for u, w, i in self.morceaux(a, b):
            n = self.n[i]; M = self.mat(i, z0); e = lambda s: (u0 + (u1 - u0) * (s - a) / (b - a)) / A.AL
            M.face([self.P(u, av, z0, i), self.P(w, av, z0, i), self.P(w, av, z1, i), self.P(u, av, z1, i)], (*n, 0), uv=[(e(u), v0 / A.AH), (e(w), v0 / A.AH), (e(w), v1 / A.AH), (e(u), v1 / A.AH)])

    def pierre(self, a, b, z0, z1, av=0.0):
        """Mur de pierre appareillée de l'atlas."""
        if b - a < 0.02: return
        n = max(1, round((z1 - z0) / 1.9)); m = max(1, math.ceil((b - a) / 9.0)); d = (b - a) / m
        for j in range(m):
            for q in range(n): o = (a + d * j) % 11; self.atlas(a + d * j, a + d * (j + 1), z0 + (z1 - z0) * q / n, z0 + (z1 - z0) * (q + 1) / n, av, o, o + d, MA.Z_REFEND + 0.01, MA.Z_REFEND + 1.29)

    def appareil(self, a, b, z0, z1, av=0.0, base=0.5, h=2.05):
        """Pierre à refends de l'atlas en rangs calés sur `base`, chaque rang de quatre assises haut de `h` : les joints se suivent d'un morceau de mur à l'autre."""
        if b - a < 0.02 or z1 - z0 < 0.02: return
        v = lambda z, j: MA.Z_REFEND + 0.01 + 1.28 * (z - base - h * j) / h; j0 = math.floor((z0 - base) / h + 1e-6); m = max(1, math.ceil((b - a) / 9.0)); d = (b - a) / m
        for j in range(j0, math.ceil((z1 - base) / h - 1e-6)):
            u, w = max(z0, base + h * j), min(z1, base + h * (j + 1))
            for i in range(m): o = (a + d * i) % 11; self.atlas(a + d * i, a + d * (i + 1), u, w, av, o, o + d, v(u, j), v(w, j))

    def croisee(self, a, b, z0, z1, r, k, av=0.0, v0=0.02, v1=1.98):
        """Croisée de l'atlas ; `v0`, `v1` : la part de sa hauteur gardée (0,25 : sans la traverse blanche du bas)."""
        q = k % 17 * MA.L_CROISEE; self.atlas(a, b, z0, z1, av - r, q + 0.03, q + MA.L_CROISEE - 0.03, MA.Z_CROISEE + v0, MA.Z_CROISEE + v1)

    def forme(self, P, av, c, k=1.0):
        """Polygone convexe de face, [(s, z)], tenu dans un seul mur."""
        i = self.seg(sum(q[0] for q in P) / len(P)); self.face([self.P(s, av, z, i) for s, z in P], c, (*self.n[i], 0), k, av)

    def tympan(self, P, av, base, h):
        """Polygone convexe de face, tenu dans un seul mur, en pierre à refends : taillé rang par rang."""
        def coupe(Q, z, g):
            r = []
            for a, b in zip(Q, Q[1:] + Q[:1]):
                da, db = (a[1] - z) * g, (b[1] - z) * g
                if da >= 0: r.append(a)
                if da * db < 0: t = da / (da - db); r.append((a[0] + (b[0] - a[0]) * t, z))
            return r
        i = self.seg(sum(q[0] for q in P) / len(P)); n = self.n[i]; M = self.mat(i, min(q[1] for q in P)); o = min(q[0] for q in P); Z = [q[1] for q in P]
        for j in range(math.floor((min(Z) - base) / h), math.ceil((max(Z) - base) / h)):
            Q = coupe(coupe(list(P), base + h * j, 1), base + h * (j + 1), -1)
            if len(Q) > 2 and max(q[1] for q in Q) - min(q[1] for q in Q) > 0.02: M.face([self.P(s, av, z, i) for s, z in Q], (*n, 0), uv=[((o % 11 + s - o) / A.AL, (MA.Z_REFEND + 0.01 + 1.28 * (z - base - h * j) / h) / A.AH) for s, z in Q])

    def arc(self, s, z, r, r1, av, c, a0=0.0, a1=math.pi, n=10, r0=0.0, k=1.0):
        """Anneau de face entre r et r1, d'un angle à l'autre ; `r0` : profondeur de son intrados."""
        i = self.seg(s); q = lambda t, d: (s - math.cos(t) * d, z + math.sin(t) * d); T = [a0 + (a1 - a0) * j / n for j in range(n + 1)]; N = self.n[i]
        for u, w in zip(T, T[1:]):
            (x0, y0), (x1, y1), (x2, y2), (x3, y3) = q(u, r), q(w, r), q(w, r1), q(u, r1)
            if r1 > r: self.V.plan([self.P(x0, av, y0, i), self.P(x1, av, y1, i), self.P(x2, av, y2, i), self.P(x3, av, y3, i)], c, (*N, 0), k)
            if r0: m = (u + w) / 2; t = (-N[1] * math.cos(m), N[0] * math.cos(m)); self.V.plan([self.P(x0, av, y0, i), self.P(x1, av, y1, i), self.P(x1, av - r0, y1, i), self.P(x0, av - r0, y0, i)], c, (t[0], t[1], -math.sin(m)), 0.7 * k)

    def disque(self, s, z, r, av, c, n=10): self.forme([(s + r * math.cos(2 * math.pi * j / n), z + r * math.sin(2 * math.pi * j / n)) for j in range(n)], av, c)

    def bosse(self, s, z, rs, rz, av, h, c, n=6):
        """Masse sculptée, sans détail : une calotte à facettes posée sur le mur."""
        i = self.seg(s); O = self.P(s, av, z, i); E = [(s + rs * math.cos(2 * math.pi * j / n), z + rz * math.sin(2 * math.pi * j / n)) for j in range(n)]; D = [(s + (x - s) * 0.6, z + (y - z) * 0.6) for x, y in E]
        for j in range(n):
            a, b, u, w = E[j], E[(j + 1) % n], D[j], D[(j + 1) % n]; Q = [self.P(a[0], av, a[1], i), self.P(b[0], av, b[1], i), self.P(w[0], av + h, w[1], i), self.P(u[0], av + h, u[1], i)]
            m = [sum(q[k] for q in Q) / 4 - O[k] for k in range(3)]; self.V.plan(Q, c, (m[0] + self.n[i][0] * 0.2, m[1] + self.n[i][1] * 0.2, m[2]))
        self.forme(D, av + h, c)


# --------------------------------------------------------------- ancien siège du Crédit lyonnais
BAIE, RIVE = 3.18, 3.1                                                                 # travée des ailes, massif nu de chaque bout
AVANT = (273.1, 285.9)                                                                  # avant-corps, le long du boulevard
BAS, HAUT, CORPS = (0.5, 2.05), (2.9, 5.65 / 3), (0.0, 2.4)                              # rangs de refends : soubassement, ordre colossal, avant-corps
PILES = (273.1, 273.95), (276.5, 277.35), (281.5, 282.3), (285.05, 285.9)              # ses quatre piles, au relevé


def _bandeaux(R, a, b, fin=True):
    """Ce qui court d'un bout à l'autre d'une aile : socle, cordon, entablement, balustrade, corniche, comble d'ardoise et sa crête."""
    B = R.bande; B(a, b, 0.0, 0.5, 0.1, GRISE_F); B(a, b, 0.5, 0.5, -0.04, GRISE_F, 0.1, 1.0, 1); B(a, b, 2.52, 2.93, 0.16, GRISE); B(a, b, 2.93, 2.93, -0.04, GRISE, 0.16, 1.0, 1); B(a, b, 2.52, 2.52, -0.04, GRISE, 0.16, 0.7, -1)
    B(a, b, 8.55, 9.55, 0.2, GRISE); B(a, b, 8.55, 8.55, -0.4, GRISE, 0.2, 0.62, -1); B(a, b, 9.55, 9.55, 0.2, GRISE, 0.55, 0.62, -1); B(a, b, 9.55, 9.95, 0.55, GRISE); B(a, b, 9.95, 9.95, 0.0, GRISE, 0.55, 1.0, 1)
    B(a, b, 9.95, 10.15, 0.45, GRISE_F); B(a, b, 10.78, 10.98, 0.47, GRISE); B(a, b, 10.98, 10.98, 0.2, GRISE, 0.47, 1.0, 1)
    B(a, b, 18.4, 19.0, 0.2, CHAUDE); B(a, b, 19.0, 19.12, 0.28, CHAUDE_C); B(a, b, 19.12, 20.1, 0.18, CHAUDE); B(a, b, 20.1, 20.1, 0.18, CHAUDE, 0.5, 0.6, -1); B(a, b, 20.1, 20.5, 0.5, CHAUDE_C, k=0.94); B(a, b, 20.5, 20.5, 0.5, CHAUDE, 0.85, 0.6, -1); B(a, b, 20.5, 21.1, 0.85, CHAUDE_C)
    B(a, b, 21.1, 25.3, -0.25, ARDOISE, -1.75, dz=0.35); B(a, b, 25.3, 25.55, -1.65, PLOMB); B(a, b, 25.55, 26.2, -1.75, PLOMB, k=0.8)


def _travee(R, a, b, k, riche):
    """Une travée d'aile. `riche` : relief entier, sur le boulevard ; les rues de côté gardent les baies et les pilastres."""
    m, d = (a + b) / 2, (b - a) / 2; g = 1.02; u, w = m - g, m + g; F, B = R.bloc, R.bande; pr = 0.34 if riche else 0.22
    # soubassement à refends et sa fenêtre basse : deux croisées au fond d'un tableau, chambranle et appui en saillie, grille
    for x, y, z0, z1 in ((a, u, 0.5, 2.55), (w, b, 0.5, 2.55), (u, w, 0.5, 0.8), (u, w, 2.2, 2.55)): R.appareil(x, y, z0, z1, 0.0, *BAS)
    for x, y, q in ((u, m, 0), (m, w, 7)): R.croisee(x, y, 0.8, 2.2, pr, k * 3 + q, v0=0.25)
    R.creux(u, w, 0.8, 2.2, pr, GRISE, appui=riche)
    # ordre colossal : grande baie de métal sombre sur deux niveaux, allège au milieu
    R.appareil(a, u, 2.9, 8.55, 0.0, *HAUT); R.appareil(w, b, 2.9, 8.55, 0.0, *HAUT); r = -0.4
    for z0, z1, q in ((2.9, 5.35, 2), (6.25, 8.55, 9)): R.croisee(u, m, z0, z1, -r, k * 5 + q, v0=0.25); R.croisee(m, w, z0, z1, -r, k * 5 + q + 4, v0=0.25)
    B(u, w, 5.35, 6.25, r + 0.08, METAL_C)
    for x, e in ((u + 0.05, 0.07), (m - 0.51, 0.045), (m, 0.09), (m + 0.51, 0.045), (w - 0.05, 0.07)) if riche else ((m, 0.09),): B(max(u, x - e), min(w, x + e), 2.9, 8.55, r + 0.1, METAL)
    for z in (2.9, 5.27, 6.21) + ((3.74, 7.04) if riche else ()): B(u, w, z, z + 0.1, r + 0.1, METAL)
    for x, v, q in ((u, 1, 0.66), (w, -1, 0.9)): R.joue(x, v, r, 0.0, 2.9, 8.55, GRISE, q)
    if riche:
        for x, y in ((u - 0.17, u), (w, w + 0.17)): F(x, y, 0.8, 2.37, 0.05, GRISE, 'j')
        F(u, w, 2.2, 2.37, 0.05, GRISE, 'b'); F(u - 0.24, w + 0.24, 0.66, 0.8, 0.12, GRISE, 'bhj')
        for j in range(7): x = u + 2 * g * (j + 0.5) / 7; B(x - 0.02, x + 0.02, 0.8, 2.2, -0.08, FER)
        for z in (1.02, 1.94): B(u, w, z, z + 0.035, -0.07, FER)
        for j in range(5): x = a + 0.66 + (b - a - 1.32) * j / 4; B(x - 0.075, x + 0.075, 10.15, 10.78, 0.4, GRISE)
    # deux étages de croisées
    for z0, z1, l in ((11.0, 13.75, 0.72), (15.0, 17.35, 0.62)):
        haut = z0 < 12; za, zb = (10.0, 14.6) if haut else (14.6, 18.4); R.pierre(a, m - l, za, zb); R.pierre(m + l, b, za, zb); R.pierre(m - l, m + l, z1, zb); R.pierre(m - l, m + l, za, z0)
        r = 0.32 if riche else 0.2; R.croisee(m - l, m + l, z0, z1, r, k * 5 + haut); R.creux(m - l, m + l, z0, z1, r, CHAUDE, appui=False)
        if not riche: continue
        for x, y in ((m - l - 0.2, m - l), (m + l, m + l + 0.2)): B(x, y, z0, z1 + 0.2, 0.08, CHAUDE_C)
        B(m - l, m + l, z1, z1 + 0.2, 0.08, CHAUDE_C)
        if haut: F(m - l - 0.35, m + l + 0.35, z1 + 0.42, z1 + 0.66, 0.36, CHAUDE_C)
        else: F(m - l - 0.18, m + l + 0.18, z0 - 0.18, z0, 0.32, CHAUDE_C, 'bh'); B(m - l - 0.1, m + l + 0.1, z0 + 0.72, z0 + 0.8, 0.27, FER); [B(x - 0.022, x + 0.022, z0, z0 + 0.72, 0.27, FER) for x in (m - l + 2 * l * j / 4 for j in range(5))]
    # lucarne de pierre à fronton cintré
    l, z = 0.72, 23.15
    if riche:
        for x, y in ((m - l, m - 0.42), (m + 0.42, m + l)): B(x, y, 21.1, z, 0.0, CHAUDE_C)
        B(m - 0.42, m + 0.42, 21.1, 21.6, 0.0, CHAUDE_C); B(m - 0.42, m + 0.42, 21.6, z, -0.12, GLACE); R.arc(m, z, 0.42, l, 0.0, CHAUDE_C, n=6); R.forme([(m - 0.42 * math.cos(math.pi * j / 6), z + 0.42 * math.sin(math.pi * j / 6)) for j in range(7)], -0.12, GLACE)
        for v in (-1, 1): R.joue(m + v * l, v, -1.1, 0.0, 21.1, z, CHAUDE, 0.8)
        i = R.seg(m); q = [(m - l * math.cos(math.pi * j / 6), z + l * math.sin(math.pi * j / 6)) for j in range(7)]
        for (x0, y0), (x1, y1) in zip(q, q[1:]): c = (x0 + x1) / 2 - m; t = R.n[i]; R.V.plan([R.P(x0, 0.0, y0, i), R.P(x1, 0.0, y1, i), R.P(x1, -1.5, y1, i), R.P(x0, -1.5, y0, i)], PLOMB, (-t[1] * c, t[0] * c, (y0 + y1) / 2 - z + 0.1))
    else: R.forme([(m - l, 21.1), (m + l, 21.1), (m + l, z), (m + 0.4, z + 0.6), (m - 0.4, z + 0.6), (m - l, z)], -0.05, CHAUDE_C); B(m - 0.4, m + 0.4, 21.6, z + 0.1, -0.02, GLACE)


def _pilastre(R, s, riche):
    F = R.bloc; F(s - 0.44, s + 0.44, 2.9, 8.55, 0.2, GRISE, 'j', rang=HAUT); F(s - 0.3, s + 0.3, 11.0, 18.4, 0.18, CHAUDE_C, 'j')
    if riche: F(s - 0.52, s + 0.52, 2.9, 3.35, 0.28, GRISE, 'bh'); F(s - 0.52, s + 0.52, 8.05, 8.55, 0.3, GRISE); F(s - 0.5, s + 0.5, 9.95, 10.98, 0.5, GRISE, 'j'); F(s - 0.38, s + 0.38, 17.7, 18.4, 0.3, CHAUDE_C)


def _aile(R, a, b, riche, rives=(0.0, 0.0)):
    """Une aile de `a` à `b`, en travées égales entre deux rives nues."""
    u, w = a + rives[0], b - rives[1]; n = max(1, round((w - u) / BAIE)); d = (w - u) / n
    for x, y in ((a, u), (w, b)):
        if y - x > 0.05: R.appareil(x, y, 0.5, 2.55, 0.0, *BAS); R.appareil(x, y, 2.9, 8.55, 0.2, *HAUT); R.pierre(x, y, 10.0, 18.4, 0.05)
    for j in range(n): _travee(R, u + d * j, u + d * (j + 1), j + round(a), riche)
    for j in range(n + 1): _pilastre(R, min(max(u + d * j, a + 0.55), b - 0.55), riche)


def _avant_corps(R, Y):
    """L'avant-corps : trois portes entre quatre piles, serlienne à l'étage, attique à l'horloge, fronton cintré, dôme carré d'ardoise. `Y` : y du lieu -> s."""
    a, b = sorted((Y(AVANT[0]), Y(AVANT[1]))); m = (a + b) / 2; P = sorted(tuple(sorted((Y(u), Y(w)))) for u, w in PILES); F, B, av = R.bloc, R.bande, 0.3
    cotes = ((P[0][1], P[1][0]), (P[2][1], P[3][0])); ca, cb = P[1][1], P[2][0]; c0 = (ca + cb) / 2; ray = 1.72
    def baie(z0, zs, zh, fond, c, pierre, prof):
        """La baie centrale en plein cintre : son mur, son intrados, son fond."""
        for x, y in ((ca, c0 - ray), (c0 + ray, cb)): R.appareil(x, y, z0, zh, 0.0, *CORPS) if z0 < 1 else B(x, y, z0, zh, 0.0, c)
        q = [(c0 - ray * math.cos(math.pi * j / 10), zs + ray * math.sin(math.pi * j / 10)) for j in range(11)]
        for u, w in zip(q, q[1:]): P_ = [u, w, (w[0], zh), (u[0], zh)]; R.tympan(P_, 0.0, *CORPS) if z0 < 1 else R.forme(P_, 0.0, c)
        R.arc(c0, zs, ray, ray + 0.3, 0.1, pierre, n=10, r0=prof + 0.1); R.joue(c0 - ray, 1, -prof, 0.1, z0, zs, c, 0.66); R.joue(c0 + ray, -1, -prof, 0.1, z0, zs, c, 0.9)
        R.forme(q, -prof, fond)
    # --- rez-de-chaussée : grande porte cintrée, deux portes droites sous un œil
    baie(0.0, 6.0, 9.6, GLACE, GRISE, GRISE, 0.5); B(c0 - ray, c0 + ray, 0.0, 5.7, -0.5, METAL_C); B(c0 - ray, c0 + ray, 5.7, 6.05, -0.38, METAL)
    for j in range(5): x = c0 - ray + 2 * ray * j / 4; B(max(c0 - ray, x - 0.07), min(c0 + ray, x + 0.07), 0.0, 5.7, -0.4, METAL)
    for x, q in ((c0 - ray, 3), (c0, 11)): R.croisee(x, x + ray, 1.1, 3.6, 0.44, q, v0=0.25); R.croisee(x, x + ray, 3.95, 5.4, 0.44, q + 2, v0=0.9)
    for j in range(1, 6): t = math.pi * j / 6; u, w = (c0 - ray * math.cos(t), 6.0 + ray * math.sin(t)), (-math.sin(t) * 0.05, -math.cos(t) * 0.05); R.forme([(c0 + w[0], 6.0 + abs(w[1])), (u[0] + w[0], u[1] + w[1]), (u[0] - w[0], u[1] - w[1]), (c0 - w[0], 6.0 + abs(w[1]))], -0.42, METAL)
    R.arc(c0, 6.0, 0.7, 0.82, -0.42, METAL, n=8)
    for x, y in cotes:
        s = (x + y) / 2; l = 0.82; [R.appareil(u, w, z, 9.6, 0.0, *CORPS) for u, w, z in ((x, s - l, 0.0), (s + l, y, 0.0), (s - l, s + l, 5.0))]; R.creux(s - l, s + l, 0.0, 5.0, 0.45, GRISE, appui=False); B(s - l, s + l, 0.0, 5.0, -0.45, METAL_C)
        R.croisee(s - 0.7, s + 0.7, 1.1, 3.5, 0.4, round(s) * 3, v0=0.25); B(s - 0.08, s + 0.08, 1.1, 3.8, -0.36, METAL)
        B(s - l, s + l, 3.8, 4.0, -0.36, METAL); R.croisee(s - 0.7, s + 0.7, 4.1, 4.9, 0.4, round(s) * 3 + 5, v0=1.2); F(s - l - 0.25, s + l + 0.25, 5.2, 5.5, 0.28, GRISE); R.disque(s, 7.15, 0.58, 0.02, GLACE); R.arc(s, 7.15, 0.55, 0.85, 0.12, GRISE, 0.0, 2 * math.pi, 12)
    for u, w in P: F(u, w, 0.0, 8.2, 0.38, GRISE, 'j', rang=CORPS); F(u - 0.06, w + 0.06, 0.0, 0.7, 0.42, GRISE_F, 'hj'); F(u - 0.05, w + 0.05, 8.2, 8.7, 0.5, GRISE); F(u + 0.08, w - 0.08, 8.7, 9.7, 0.95, GRISE, 'j'); B(u + 0.08, w - 0.08, 8.7, 8.7, 0.38, GRISE, 0.95, 0.6, -1)
    # --- bandeau (nu : le nom gravé n'est pas repris), balcon et balustrade
    F(a - 0.1, b + 0.1, 9.6, 10.85, 1.0, GRISE); F(a - 0.2, b + 0.2, 10.85, 11.15, 1.2, GRISE, 'bhj')
    F(a, b, 11.15, 11.3, 1.05, GRISE_F, 'j'); F(a, b, 11.95, 12.15, 1.08, GRISE, 'hj', fond=0.8)
    for u, w in P: F(u, w, 11.15, 12.15, 1.12, GRISE, 'j', fond=0.8)
    for x, y in (*cotes, (ca, cb)): n = round((y - x) / 0.42); [B(x + (y - x) * (j + 0.5) / n - 0.08, x + (y - x) * (j + 0.5) / n + 0.08, 11.3, 11.95, 1.0, GRISE) for j in range(n)]
    # --- étage noble : grande baie cintrée entre deux baies droites sous un œil
    baie(11.15, 16.65, 19.2, GLACE_H, CHAUDE, CHAUDE_C, 0.5); [R.croisee(c0 + x, c0 + y, z0, z1, 0.5, q, v0=0.25) for x, y, q in ((-ray, -0.62, 1), (-0.62, 0.62, 6), (0.62, ray, 12)) for z0, z1 in ((11.15, 13.95), (13.95, 16.65))]
    for x in (c0 - 0.62, c0 + 0.62): B(x - 0.07, x + 0.07, 11.15, 18.2, -0.42, METAL)
    for z in (13.9, 16.55): B(c0 - ray, c0 + ray, z, z + 0.18, -0.4, METAL)
    for x, y in cotes:
        s = (x + y) / 2; l = 0.72; B(x, s - l, 11.15, 19.2, 0.0, CHAUDE); B(s + l, y, 11.15, 19.2, 0.0, CHAUDE); B(s - l, s + l, 15.3, 19.2, 0.0, CHAUDE); R.croisee(s - l, s + l, 11.9, 15.3, 0.35, round(s)); B(s - l, s + l, 11.15, 11.9, -0.1, CHAUDE); R.creux(s - l, s + l, 11.9, 15.3, 0.35, CHAUDE)
        F(s - l - 0.2, s + l + 0.2, 15.5, 15.8, 0.3, CHAUDE_C); R.disque(s, 17.3, 0.55, 0.02, GLACE); R.arc(s, 17.3, 0.52, 0.8, 0.12, CHAUDE_C, 0.0, 2 * math.pi, 12)
    for u, w in P: F(u, w, 11.15, 18.5, 0.35, CHAUDE_C, 'j'); F(u - 0.08, w + 0.08, 18.5, 19.2, 0.5, CHAUDE_C)
    F(a - 0.05, b + 0.05, 19.2, 20.3, 0.45, CHAUDE); F(a - 0.2, b + 0.2, 20.3, 20.6, 0.75, CHAUDE_C); F(a - 0.35, b + 0.35, 20.6, 21.2, 1.15, CHAUDE_C, 'bhj')
    # --- attique : horloge entre deux figures (masses seules), corniche, fronton cintré
    F(a, b, 21.2, 28.6, av, CHAUDE, 'j', fond=-9.0)
    for u, w in P: F(u, w, 21.2, 28.0, av + 0.28, CHAUDE_C, 'j', fond=av); F(u - 0.08, w + 0.08, 28.0, 28.6, av + 0.42, CHAUDE_C, fond=av)
    z = 24.6; F(c0 - 1.75, c0 + 1.75, 21.2, 22.6, 0.75, CHAUDE_C, 'hj', fond=av); R.arc(c0, z, 1.15, 1.6, 0.72, CHAUDE_C, 0.0, 2 * math.pi, 16, r0=0.4); R.disque(c0, z, 1.17, 0.5, CADRAN, 16); F(c0 - 0.9, c0 + 0.9, 26.1, 26.7, 0.7, CHAUDE_C, fond=av)
    R.forme([(c0 - 0.06, z), (c0 + 0.06, z), (c0 + 0.02, z + 0.95), (c0 - 0.02, z + 0.95)], 0.54, FER); R.forme([(c0, z - 0.07), (c0, z + 0.07), (c0 + 0.62, z + 0.34), (c0 + 0.62, z + 0.28)], 0.54, FER)
    for v in (-1, 1):
        s = c0 + v * 2.75
        for ds, dz, rs, rz, h in ((0.15, 22.3, 0.95, 1.0, 0.75), (-0.1, 23.9, 0.6, 1.0, 0.65), (-0.2, 25.2, 0.28, 0.36, 0.55), (-0.75, 23.7, 0.5, 0.3, 0.6)): R.bosse(s + v * ds, dz, rs, rz, av, h, CHAUDE_C)
    F(a - 0.1, b + 0.1, 28.6, 29.1, av + 0.6, CHAUDE_C, fond=-9.0); F(a - 0.3, b + 0.3, 29.1, 29.8, av + 1.05, CHAUDE_C, 'bhj', fond=-9.0)
    corde, fl = (b - a) / 2 + 0.2, 3.9; r = (corde ** 2 + fl ** 2) / (2 * fl); zc = 29.8 + fl - r; t = math.asin(corde / r); a0, a1 = math.pi / 2 - t, math.pi / 2 + t; n = 14
    R.arc(m, zc, r - 0.75, r, av + 1.0, CHAUDE_C, a0, a1, n, r0=0.75); q = [(m - math.cos(a0 + (a1 - a0) * j / n) * r, zc + math.sin(a0 + (a1 - a0) * j / n) * r) for j in range(n + 1)]; R.forme(q, av + 0.2, CHAUDE, 0.92)
    i = R.seg(m)
    for (x0, y0), (x1, y1) in zip(q, q[1:]): c = ((x0 + x1) / 2 - m) / r; R.V.plan([R.P(x0, av + 1.0, y0, i), R.P(x1, av + 1.0, y1, i), R.P(x1, -1.2, y1, i), R.P(x0, -1.2, y0, i)], PLOMB, (-R.n[i][1] * c, R.n[i][0] * c, 1))
    for s, dz, rs, rz in ((0.0, 31.3, 0.9, 1.35), (-1.7, 30.9, 1.1, 0.9), (1.7, 30.9, 1.1, 0.9), (-3.4, 30.45, 0.9, 0.55), (3.4, 30.45, 0.9, 0.55)): R.bosse(m + s, dz, rs, rz, av + 0.2, 0.5, CHAUDE_C)
    # --- dôme carré : quatre pans d'ardoise galbés entre des arêtiers de plomb, terrasse et crête
    prof = [(5.9, 29.8), (5.75, 31.6), (5.3, 34.2), (4.75, 36.6), (4.1, 38.6)]; ec = -1.0; ctr = 5.9 - ec; pt = lambda x, y, z: R.P(m + x, -ctr + y, z, i); t_ = (-R.n[i][1], R.n[i][0])
    for x, y in ((0, 1), (-1, 0), (1, 0), (0, -1)):
        N = (t_[0] * x + R.n[i][0] * y, t_[1] * x + R.n[i][1] * y); K = lambda d, l, z: pt(x * d + y * l, y * d + x * l, z)
        for (d0, z0), (d1, z1) in zip(prof, prof[1:]):
            dz = (d0 - d1) / (z1 - z0); R.V.plan([K(d0, -d0, z0), K(d0, d0, z0), K(d1, d1, z1), K(d1, -d1, z1)], ARDOISE, (*N, dz))
            if y >= 0: [R.V.plan([K(d0 + 0.05, e * (d0 + 0.05), z0), K(d0 + 0.05, e * (d0 - 0.4), z0), K(d1 + 0.05, e * (d1 - 0.4), z1), K(d1 + 0.05, e * (d1 + 0.05), z1)], PLOMB, (*N, dz)) for e in (-1, 1)]
        R.V.plan([K(4.35, -4.35, 38.6), K(4.35, 4.35, 38.6), K(4.35, 4.35, 39.2), K(4.35, -4.35, 39.2)], PLOMB, (*N, 0)); R.V.plan([K(4.1, -4.1, 38.6), K(4.1, 4.1, 38.6), K(4.35, 4.35, 38.6), K(4.35, -4.35, 38.6)], PLOMB, (0, 0, -1), 0.6)
        if y >= 0: R.V.plan([K(5.62, 0, 32.6), K(5.45, 0.62, 33.5), K(5.25, 0, 34.5), K(5.45, -0.62, 33.5)], PLOMB, (*N, 0.2)); R.V.plan([K(5.66, 0, 33.0), K(5.49, 0.36, 33.5), K(5.33, 0, 34.05), K(5.49, -0.36, 33.5)], FER, (*N, 0.2))
    for x in (-1, 1): [R.V.plan([pt(x * 4.2 - 0.22 * u, 4.2 + 0.22 * w, 39.2), pt(x * 4.2 + 0.22 * w, 4.2 + 0.22 * u, 39.2), pt(x * 4.2, 4.2, 40.4)], PLOMB, (*[R.n[i][k] * (w + u) + t_[k] * (w - u) for k in (0, 1)], 0.3)) for u, w in ((1, 1), (-1, 1), (-1, -1), (1, -1))]


def lyonnais(R):
    Y = lambda y: R.s[4] + (R.v[4][1] - y) / (R.v[4][1] - R.v[5][1]) * R.l[4]                      # le mur du boulevard : le cinquième du ruban, vers les y décroissants
    a, b = sorted(Y(y) for y in AVANT); s = R.s
    _bandeaux(R, 0.0, a); _bandeaux(R, b, R.L)
    _aile(R, 0.0, s[1], False)
    for i in (1, 2, 3): _aile(R, s[i], s[i + 1], True)
    _aile(R, s[4], a, True, (RIVE, 0.0)); _aile(R, b, s[5], True, (0.0, RIVE)); _aile(R, s[5], R.L, False, (1.2, 0.0)); _avant_corps(R, Y)
    # une chaîne de pierre en saillie ferme chaque bout, dans les rues de côté : la façade du voisin bute contre elle, et non au nu de l'aile
    for a, b in ((0.0, 0.42), (R.L - 0.42, R.L)): [R.bloc(a, b, z0, z1, av, c, 'bj', rang=q) for z0, z1, av, c, q in ((0.5, 2.55, 0.12, GRISE, BAS), (2.9, 8.55, 0.24, GRISE, HAUT), (10.0, 18.4, 0.28, CHAUDE, (10.0, 2.1)))]


# --------------------------------------------------------------- Palais Berlitz
MODULE, PILE = 6.4, 0.6                                                                 # travée, demi-pile
RANGS = 6.05, 9.4, 12.75, 16.1                                                          # appuis des quatre bandeaux de fenêtres, hauts de 1,65 m


def _fenetres(R, a, b, z0, z1, av, k, r=0.28, joues=True):
    """Un bandeau de fenêtres : un fond de métal sombre, quatre glaces posées dessus ; ce qui reste du fond fait montants et cadre."""
    c = [a] + [s for s in R.s if a + 0.6 < s < b - 0.6] + [b]; c = c if len(c) > 4 else [a + (b - a) * j / 4 for j in range(5)]
    R.bande(a, b, z0, z1, av - r, HUISSERIE); [R.bande(u + 0.05, w - 0.05, z0 + 0.09, z1 - 0.09, av - r + 0.05, CIEL[(j * 3 + k) % 4]) for j, (u, w) in enumerate(zip(c, c[1:]))]
    R.bande(a, b, z1, z1, av - r, BLANCHE, av, 0.55, -1); R.bande(a, b, z0, z0, av - r, BLANCHE, av, 1.0, 1)
    if joues: R.joue(a, 1, av - r, av, z0, z1, BLANCHE, 0.7); R.joue(b, -1, av - r, av, z0, z1, BLANCHE, 0.92)


def berlitz(R, s0):
    """`s0` : le long du ruban, le bout du front droit de la rue Louis-le-Grand, d'où partent les travées."""
    B, F = R.bande, R.bloc; piles = [s0 + 0.8 + MODULE * j for j in range(-12, 12)]; piles = [s for s in piles if 1.0 < s < R.L - 1.0]; bouts = [0.0] + piles + [R.L]
    # --- rez-de-chaussée de pierre brune, grandes ouvertures à angles coupés
    B(0.0, R.L, 4.5, 5.55, 0.0, BRUNE); B(0.0, R.L, 5.55, 5.8, 0.12, BRUNE); B(0.0, R.L, 5.55, 5.55, 0.0, BRUNE, 0.12, 0.65, -1); B(0.0, R.L, 5.8, 5.8, 0.0, BRUNE, 0.12, 1.0, 1)
    for k, (a, b) in enumerate(zip(bouts, bouts[1:])):
        u, w = a + (0.95 if a else 0.3), b - (0.95 if b < R.L else 0.3)
        bas = 0.0 if a > s0 + 19 and b < R.L else 0.45; [B(x, y, 0.0, 0.45, 0.06, BRUNE_F) for x, y in (((a, u), (w, b)) if not bas else ((a, b),))]       # au-delà de la troisième travée, des portes : pas d'appui
        if w - u < 1.5: B(a, b, 0.45, 4.5, 0.0, BRUNE); continue
        B(a, u, 0.45, 4.5, 0.0, BRUNE); B(w, b, 0.45, 4.5, 0.0, BRUNE); d = 0.75
        for x, e in ((u, 1), (w, -1)): R.forme([(x, 4.5), (x + e * d, 4.5), (x, 4.5 - d)], 0.0, BRUNE); R.forme([(x, 4.5 - d), (x + e * d, 4.5), (x + e * (d + 0.3), 4.5), (x, 4.2 - d)], 0.05, BRUNE_F); R.joue(x, e, -0.35, 0.0, 0.45, 4.5 - d, BRUNE, 0.75)
        B(u, w, 4.5, 4.5, -0.35, BRUNE, 0.0, 0.5, -1); B(u, w, bas, bas, -0.35, BRUNE_F, 0.0, 1.0, 1) if bas else None; B(u, w, bas, 3.2, -0.35, GLACE); B(u, w, 3.2, 3.32, -0.28, HUISSERIE); B(u, w, 3.32, 4.5, -0.35, GLACE_H, k=0.85)
        n = max(2, round((w - u) / 1.15)); [B(max(u, x - 0.04), min(w, x + 0.04), bas, 4.5, -0.27, HUISSERIE) for x in (u + (w - u) * j / n for j in range(n + 1))]
        # --- quatre bandeaux de fenêtres, l'étage à balcon, un étage en retrait
        p, q = a + (PILE if a else 0.0), b - (PILE if b < R.L else 0.0)
        for j, z in enumerate(RANGS):
            _fenetres(R, p, q, z, z + 1.65, 0.0, k + j, joues=False); y = RANGS[j + 1] if j < 3 else 18.7; B(p, q, z + 1.65, y, 0.0, BLANCHE); B(p, q, z + 2.2, z + 2.26, 0.02, BLANCHE_F); B(p, q, z + 2.95 if j < 3 else 18.3, z + 3.01 if j < 3 else 18.36, 0.02, BLANCHE_F); B(p, q, z + 0.3, z + 0.35, 0.05, HUISSERIE)
        B(p, q, 5.8, RANGS[0], 0.0, BLANCHE); _fenetres(R, p + 0.55, q - 0.55, 19.35, 21.1, -0.35, k + 5); [B(x, y, 18.95, 22.5, -0.35, BLANCHE) for x, y in ((p, p + 0.55), (q - 0.55, q))]; B(p + 0.55, q - 0.55, 18.95, 19.35, -0.35, BLANCHE); B(p + 0.55, q - 0.55, 21.1, 22.5, -0.35, BLANCHE)
        B(p, q, 19.55, 19.61, 0.5, HUISSERIE); B(p, q, 19.25, 19.29, 0.5, HUISSERIE)
    F(0.0, R.L, 18.7, 18.95, 0.55, BLANCHE, 'bh', fond=-0.35)
    for s in piles: F(s - PILE, s + PILE, 5.8, 18.7, 0.2, BLANCHE, 'j', fond=-0.28); F(s - PILE + 0.1, s + PILE - 0.1, 18.95, 21.9, 0.12, BLANCHE, 'hj', fond=-0.35)
    F(0.0, R.L, 22.2, 22.5, -0.2, BLANCHE, 'bh', fond=-1.6)
    # --- les deux étages en retrait : le premier court partout, le second coiffe la proue et deux travées
    for z0, zf, z1, r, a, b in ((22.5, 22.75, 25.0, -1.6, 0.0, R.L), (25.0, 25.3, 27.6, -3.1, max(0.0, s0 - 25.0), s0 + 13.6)):
        c = [a] + [s for s in piles if a + 2 < s < b - 2] + [b]; B(a, b, z0, zf, r, BLANCHE); B(a, b, zf + 1.6, z1, r, BLANCHE); F(a, b, z1 - 0.25, z1, r + 0.15, BLANCHE, 'bhj', fond=r - 1.6)
        for k, (u, w) in enumerate(zip(c, c[1:])):
            m, l = (u + w) / 2, min(1.5, (w - u) / 2 - 0.4); [B(x, y, zf, zf + 1.6, r, BLANCHE) for x, y in ((u, m - l), (m + l, w))]; _fenetres(R, m - l, m + l, zf, zf + 1.6, r, k + 2, 0.2)
        [R.joue(s, v, r - 4.0, r, z0, z1, BLANCHE, 0.85) for s, v in ((a, -1), (b, 1))]


def _arrondir(P, i, j):
    """La proue du relevé (points i à j) : coins coupés une fois, la ligne suit la courbe à moins de 20 cm."""
    r = P[:i + 1]
    for k in range(i, j): (a, b), (c, d) = P[k], P[k + 1]; r += ([(a + (c - a) * 0.25, b + (d - b) * 0.25)] if k > i else []) + ([(a + (c - a) * 0.75, b + (d - b) * 0.75)] if k < j - 1 else [])
    return r + P[j:]


class Notables:
    """Les fronts des deux édifices, pris à `FA.rangee` : le ruban est dessiné quand son dernier front arrive."""
    COMMERCES = {'ita19-banque', 'ita22-banque', 'ita31-banque'}                                        # leurs portes sont dans le dessin de l'édifice
    LYONNAIS = (51.55, 307.03), (24.0, 316.46), (20.9, 316.2), (18.45, 314.08), (17.68, 308.05), (17.94, 250.93), (51.97, 242.06)
    BERLITZ = (51.64, 144.01), (27.34, 150.05), (23.1, 149.06), (20.95, 147.6), (19.29, 145.47), (18.62, 140.8), (19.15, 138.65), (20.32, 136.62), (51.98, 104.25)

    DOREE = (-31.44, 316.68), (-19.24, 320.9), (-17.91, 322.79), (-17.92, 340.6), (-51.79, 358.7)      # T1321 : rue Taitbout, pan coupé, boulevard, rue Laffitte

    def __init__(self, B):
        self.B = B; self.pris = {}; self.faits = False; self.murs = {(n, i): (a, b) for n, P in (('lyonnais', self.LYONNAIS), ('berlitz', self.BERLITZ), ('doree', self.DOREE)) for i, (a, b) in enumerate(zip(P, P[1:]))}

    def tri(self): return self.B.V.tri() + sum(m.tri() for m in (self.B.FA.soleil, self.B.FA.dos))

    def prendre(self, x0, y0, x1, y1):
        """Vrai si ce front est à l'un des deux édifices."""
        c = next((c for c, (a, b) in self.murs.items() if math.dist(a, (x0, y0)) < 0.5 and math.dist(b, (x1, y1)) < 0.5), None)
        if not c: return False
        self.pris[c] = (x0, y0), (x1, y1); FA = self.B.FA; FA.vides = [(u, v, 4.0, k) for u, v, k in FA.vitrines]; FA.mur_nu = lambda *a: None
        if len(self.pris) == len(self.murs) and not self.faits: self.faits = True; self.batir()
        return True

    def verifier(self):
        manque = sorted(set(self.murs) - set(self.pris))
        if manque: raise SystemExit('notables_capucines : fronts du relevé introuvables %s' % manque)

    def noyau(self, bat, q):
        """Hauteur du volume plein derrière un édifice, sous son couronnement (le relevé donne l'égout moyen de l'îlot, plus haut que les ailes du Crédit lyonnais et que la Maison dorée)."""
        c = bat.p.immeubles[q][0]; tient = lambda *P: all(any(math.dist(p, a) < 1.0 for p in c) for a in P)
        return 20.7 if tient(*self.LYONNAIS[4:6]) else MD.CORNICHE if tient(*self.DOREE[2:4]) else None

    def batir(self):
        for n in ('lyonnais', 'berlitz', 'doree'):
            m = [self.pris[c] for c in sorted(self.pris) if c[0] == n]; P = [m[0][0]] + [((a[1][0] + b[0][0]) / 2, (a[1][1] + b[0][1]) / 2) for a, b in zip(m, m[1:])] + [m[-1][1]]; t = self.tri()
            if n == 'lyonnais': lyonnais(Ruban(self.B.V, self.B.FA, P))
            elif n == 'doree': MD.maison_doree(Ruban(self.B.V, self.B.FA, P))
            else: Q = _arrondir(P, 1, 7); R = Ruban(self.B.V, self.B.FA, Q); berlitz(R, R.s[-2])
            print('notables_capucines : %s, %d triangles' % (n, self.tri() - t))
