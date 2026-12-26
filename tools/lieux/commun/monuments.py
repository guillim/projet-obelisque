"""Les monuments de la place Saint-Augustin et du square (T456) : l'église, la chapelle et son enclos, sur `atlas_monuments.py`. Proportions relevées
sur photos et sur OpenStreetMap (docs/details-augustin.md). Tout se dessine dans un `Repere` : façade vers -y, son milieu à l'origine ; la lumière est
celle de l'église de la rue Royale (`Sculpte` : une maille au soleil, une à l'ombre)."""
import math

import atlas_monuments as AT
from zones_royale_eglise import Sculpte

CARRE = [(0, 0), (1, 0), (1, 1), (0, 1)]


class Taille(Sculpte):
    """Sculpte dans le repère `R` d'un monument (à poser avant de dessiner)."""
    uv, R = staticmethod(AT.uv), None

    def face(self, pts, n, nom, ab, lisse=None, ombre=None, marge=0.05):
        if n[2] < -0.3 and nom in ('voute', 'pierre'): nom = 'sous'
        R = self.R; v = lambda q: (*R.v(q[0], q[1]), q[2]); super().face([(*R.p(q[0], q[1]), q[2]) for q in pts], v(n), nom, ab, lisse and [v(q) for q in lisse], ombre, marge)

    def nappe(self, a, b, z0, z1, nom='pierre', pas=4.0, haut=None, ombre=None, e=0.0):
        """Mur droit de a vers b (la face à droite du parcours), avancé de `e`, carrelé au plus près de `pas` × `haut` mètres."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0], 0); nx, nz = max(1, round(L / pas)), max(1, round((z1 - z0) / (haut or pas)))
        for i in range(nx):
            for j in range(nz): u0, u1 = L * i / nx, L * (i + 1) / nx; P = [(a[0] + t[0] * u + n[0] * e, a[1] + t[1] * u + n[1] * e) for u in (u0, u1)]; self.mur(*P[0], *P[1], z0 + (z1 - z0) * j / nz, z0 + (z1 - z0) * (j + 1) / nz, n, nom, ombre=ombre)

    def bande(self, x0, y0, x1, y1, z0, z1, faces='hbsoe'):
        """Moulure ou petit bloc : la pierre y est prise à son échelle, pas écrasée."""
        k = min(1.0, (z1 - z0) / 4.0); l = lambda d: min(1.0, abs(d) / 4.0)
        for f, q, n, d in (('s', (x0, y0, x1, y0), (0, -1, 0), x1 - x0), ('n', (x1, y1, x0, y1), (0, 1, 0), x1 - x0), ('o', (x0, y1, x0, y0), (-1, 0, 0), y1 - y0), ('e', (x1, y0, x1, y1), (1, 0, 0), y1 - y0)):
            if f in faces: self.mur(*q, z0, z1, n, 'pierre', 0, l(d), 0.11, 0.11 + k * 0.88)
        for f, z, nz in (('h', z1, 1), ('b', z0, -1)):
            if f in faces: self.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, nz), 'pierre' if nz > 0 else 'voute', [(0, 0.11), (l(x1 - x0), 0.11), (l(x1 - x0), 0.11 + l(y1 - y0) * 0.88), (0, 0.11 + l(y1 - y0) * 0.88)])

    def coque(self, x, y, prof, n, nom, tours, arcs=None):
        """Surface de révolution à normales lisses : `prof` [(rayon, z)] de bas en haut, le morceau `nom` lu une fois sur toute la hauteur et `tours` fois autour."""
        S = [0.0]; [S.append(S[-1] + math.dist(p, q)) for p, q in zip(prof, prof[1:])]; N = []
        for i in range(len(prof)): (r0, z0), (r1, z1) = prof[max(0, i - 1)], prof[min(len(prof) - 1, i + 1)]; m = math.hypot(r1 - r0, z1 - z0); N.append(((z1 - z0) / m, (r0 - r1) / m))
        for k in range(len(prof) - 1):
            for i in range(n):
                t0, t1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; u0 = round(tours * i / n % 1.0, 6) % 1.0; u1 = u0 + tours / n; P = lambda t, j: (x + prof[j][0] * math.cos(t), y + prof[j][0] * math.sin(t), prof[j][1]); V = lambda t, j: (math.cos(t) * N[j][0], math.sin(t) * N[j][0], N[j][1])
                q, l, ab = [P(t0, k), P(t1, k), P(t1, k + 1), P(t0, k + 1)], [V(t0, k), V(t1, k), V(t1, k + 1), V(t0, k + 1)], [(u, S[j] / S[-1]) for u, j in ((u0, k), (u1, k), (u1, k + 1), (u0, k + 1))]
                if prof[k + 1][0] < 0.02: q, l, ab = q[:3], l[:3], ab[:3]
                m = V((t0 + t1) / 2, k); m2 = V((t0 + t1) / 2, k + 1); self.face(q, tuple((a + b) / 2 for a, b in zip(m, m2)), nom, ab, lisse=l, marge=0.5)

    def anneau(self, cx, cz, r0, y0, r1, y1, a0, a1, n, nom, rep, ombre=None):
        """Bande d'arc entre les rayons r0 (à y0) et r1 (à y1), de l'angle a0 à a1 : le morceau `nom` y est répété `rep` fois."""
        for k in range(n):
            t0, t1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n; u0 = round(rep * k / n % 1.0, 6) % 1.0; u1 = u0 + rep / n; P = lambda r, y, t: (cx + r * math.cos(t), y, cz + r * math.sin(t)); m = (t0 + t1) / 2
            d = math.hypot(r1 - r0, y1 - y0); c, s = (r1 - r0) / d, (y0 - y1) / d; self.face([P(r0, y0, t0), P(r0, y0, t1), P(r1, y1, t1), P(r1, y1, t0)], (-s * math.cos(m), -c, -s * math.sin(m)), nom, [(u0, 0), (u1, 0), (u1, 1), (u0, 1)], ombre=ombre)

    def intrados(self, cx, cz, r, y0, y1, n, nom='voute'):
        for k in range(n): t0, t1 = math.pi * k / n, math.pi * (k + 1) / n; m = (t0 + t1) / 2; self.face([(cx + r * math.cos(t0), y0, cz + r * math.sin(t0)), (cx + r * math.cos(t1), y0, cz + r * math.sin(t1)), (cx + r * math.cos(t1), y1, cz + r * math.sin(t1)), (cx + r * math.cos(t0), y1, cz + r * math.sin(t0))], (-math.cos(m), 0, -math.sin(m)), nom, [(k / n, 0), ((k + 1) / n, 0), ((k + 1) / n, 0.5), (k / n, 0.5)], ombre=True)

    def dessus_arc(self, cx, cz, r, y, haut, n, nom, uv):
        """Le mur au-dessus d'un arc, jusqu'à `haut(x)` ; `uv(x, z)` place le morceau."""
        for k in range(n): P = [(cx + r * math.cos(math.pi * j / n), cz + r * math.sin(math.pi * j / n)) for j in (k + 1, k)]; q = [P[0], P[1], (P[1][0], haut(P[1][0])), (P[0][0], haut(P[0][0]))]; self.face([(x, y, z) for x, z in q], (0, -1, 0), nom, [uv(x, z) for x, z in q])

    def rampant(self, x, z, xa, za, y, prof, h=1.0, nb=6, nom='corniche'):
        """Un côté de fronton, de l'égout (x, z) au faîte (xa, za) : corniche rampante de hauteur `h`, dessous, dessus."""
        s = 1 if x > xa else -1; d = math.hypot(x - xa, za - z); nz = (s * (za - z) / d, 0, abs(x - xa) / d); P = lambda t: (x + (xa - x) * t, z + (za - z) * t)
        for k in range(nb): (a, b), (c, e) = P(k / nb), P((k + 1) / nb); self.face([(a, y, b - h), (c, y, e - h), (c, y, e), (a, y, b)], (0, -1, 0), nom, CARRE)
        self.face([(x, y, z), (xa, y, za), (xa, y + prof, za), (x, y + prof, z)], nz, 'pierre', [(0, 0.1), (1, 0.1), (1, 0.4), (0, 0.4)]); self.face([(x, y, z - h), (xa, y, za - h), (xa, y + prof, za - h), (x, y + prof, z - h)], tuple(-q for q in nz), 'voute', CARRE)

    def croix(self, x, y, z, h, nom, g=0.09):
        """Croix pattée de face, épaisse de 2g."""
        for x0, x1, z0, z1 in ((-g, g, 0, h), (-h * 0.3, -g, h * 0.62, h * 0.62 + 2 * g), (g, h * 0.3, h * 0.62, h * 0.62 + 2 * g)):
            for f, q, n in (('s', (x0, -g, x1, -g), (0, -1, 0)), ('o', (x0, g, x0, -g), (-1, 0, 0)), ('e', (x1, -g, x1, g), (1, 0, 0))): self.mur(x + q[0], y + q[1], x + q[2], y + q[3], z + z0, z + z1, n, nom)


# ------------------------------------------------------------------------------------------------ l'église
def _front(T):
    """Façade : trois arches sur un porche, bêtes de pierre, frise des treize figures, niches, grand arc ébrasé et sa rose, fronton."""
    N = (0, -1, 0); P, X = 7.5, 10.6                                                 # demi-largeur de la travée centrale, du front
    for k in range(3): T.mur(-11.2, -1.5 + k * 0.4, 11.2, -1.5 + k * 0.4, k * 0.15, k * 0.15 + 0.15, N, 'marche', 0.08, 0.48, 0.05, 0.12); T.plat(-11.2, -1.5 + k * 0.4, 11.2, -1.1 + k * 0.4 if k < 2 else 0, k * 0.15 + 0.15, 'marche')
    for s in (-1, 1):
        x0, x1 = sorted((s * P, s * X)); m = s * 9.05; r = lambda a, b, z0, z1, y=0.0, **k: T.nappe((a, y), (b, y), z0, z1, **k)
        r(x0, x1, 0, 8.5, pas=3.1, haut=4.2); T.bande(x0 - 0.12, -0.14, x1 + 0.12, 0, 0, 1.3, 'hsoe'); T.bande(x0 + 0.35, -0.16, x1 - 0.35, 0, 1.3, 7.3, 'soe'); T.mur(x0 + 0.2, -0.22, x1 - 0.2, -0.22, 7.3, 8.2, N, 'chapiteau'); T.bande(x0, -0.42, x1, 0, 8.2, 8.5, 'hbsoe')
        for z, a in ((8.5, 0.0), (12.4, 0.5)):                                        # niches en creux
            r(x0, m - 0.75, z, z + 3.0, pas=9, haut=9); r(m + 0.75, x1, z, z + 3.0, pas=9, haut=9); T.mur(m - 0.75, 0.3, m + 0.75, 0.3, z, z + 3.0, N, 'niche', a if s < 0 else 0.5 - a, (a if s < 0 else 0.5 - a) + 0.5)
            T.plat(m - 0.75, 0, m + 0.75, 0.3, z + 3.0, 'voute', (0, 0, -1)); T.plat(m - 0.75, 0, m + 0.75, 0.3, z, 'marche')
            for x, n in ((m - 0.75, 1), (m + 0.75, -1)): T.mur(x, 0, x, 0.3, z, z + 3.0, (n, 0, 0), 'pierre', 0, 0.08, 0, 0.75)
        r(x0, x1, 11.5, 12.4, pas=9, haut=9); T.bande(m - 0.95, -0.28, m + 0.95, 0, 11.9, 12.4, 'hbsoe'); r(x0, x1, 15.4, 17.5, pas=9, haut=9); T.mur(x0 - 0.1, -0.12, x1 + 0.1, -0.12, 15.4, 16.7, N, 'corniche', ombre=True); T.bande(x0 - 0.45, -0.6, x1 + 0.45, 0, 16.7, 17.5, 'hbsoe')
        r(x0, x1, 17.5, 31.2, pas=3.1, haut=4.6); T.bande(x0 + 0.3, -0.16, x1 - 0.3, 0, 17.5, 27.6, 'soe'); T.mur(x0 + 0.15, -0.2, x1 - 0.15, -0.2, 27.6, 28.5, N, 'metope'); T.mur(x0 - 0.05, -0.14, x1 + 0.05, -0.14, 28.5, 29.9, N, 'corniche', ombre=True); T.bande(x0 - 0.5, -0.7, x1 + 0.7, 0, 29.9, 31.2, 'hbsoe')
        # retours : dedans jusqu'à la travée, dehors sur 8 m
        T.nappe((s * P, 0) if s < 0 else (s * P, 1.0), (s * P, 1.0) if s < 0 else (s * P, 0), 0, 17.5, pas=4); T.nappe((s * X, 8) if s < 0 else (s * X, 0), (s * X, 0) if s < 0 else (s * X, 8), 0, 31.2, pas=4.4, haut=5.2)
        a, b = ((s * X, 8), (s * X, 0)) if s < 0 else ((s * X, 0), (s * X, 8)); T.nappe(a, b, 29.6, 31.2, 'corniche', 2.7, 9, e=0.5); T.nappe(a, b, 16.4, 17.5, 'corniche', 2.7, 9, e=0.4)
        T.rampant(s * 11.5, 31.6, 0, 39.2, -0.55, 8.5, 1.15); T.bande(s * 10.2 - 0.5, -0.5, s * 10.2 + 0.5, 0.5, 31.0, 32.6, 'hsnoe'); T.coque(s * 10.2, 0, [(0.42, 32.6), (0.36, 33.6), (0.42, 34.3), (0.16, 34.6), (0.22, 34.9), (0.0, 35.2)], 6, 'pierre', 1)
    # porche : piliers et chapiteaux, arcs, fond noirci, portes et peintures
    U4 = lambda x0: (lambda x, z: ((x - x0) / 4, (z - 7.9) / 4)); arcs = ((-4.7, 1.5), (0.0, 2.0), (4.7, 1.5))
    for x, w in arcs: T.dessus_arc(x, 7.9, w, 1.0, lambda _: 10.0, 8, 'pierre', U4(x - 2)); T.anneau(x, 7.9, w, 0.86, w + 0.42, 0.86, 0, math.pi, 8, 'marche', 2, False); T.intrados(x, 7.9, w, 0.86, 2.0, 8)
    for a, b in ((-7.5, -6.2), (-3.2, -2.0), (2.0, 3.2), (6.2, 7.5)): T.bande(a, 1.0, b, 2.1, 0.45, 7.75, 'soe'); T.mur(a, 1.0, b, 1.0, 7.9, 10.0, N, 'pierre', 0, 0.3, 0, 0.5); T.bloc(a - 0.12, 0.84, b + 0.12, 2.1, 7.0, 7.75, 'soe', 'chapiteau'); T.bande(a - 0.2, 0.76, b + 0.2, 2.1, 7.75, 7.95, 'hbsoe'); T.bande(a - 0.08, 0.88, b + 0.08, 2.1, 0.45, 1.1, 'hsoe')
    for k in range(5): T.mur(-7.5 + 3 * k, 4.4, -4.5 + 3 * k, 4.4, 0.45, 10.0, N, 'voute')
    for s in (-1, 1): T.mur(s * 7.5, 2.0, s * 7.5, 4.4, 0.45, 10.0, (-s, 0, 0), 'voute')
    T.plat(-7.5, 0.0, 7.5, 4.4, 0.45, 'marche', ombre=True); T.plat(-7.5, 2.0, 7.5, 4.4, 10.0, 'voute', (0, 0, -1))
    for k, (x, l, h) in enumerate(((-4.7, 1.25, 5.0), (0, 1.55, 6.2), (4.7, 1.25, 5.0))): T.mur(x - l, 4.2, x + l, 4.2, 0.45, 0.45 + h, N, 'porte', ombre=True); T.mur(x - 1.5, 4.3, x + 1.5, 4.3, 0.75 + h, 3.55 + h, N, 'mosaique', k / 3, (k + 1) / 3, ombre=True)
    for k in range(6): T.mur(-P + 2.5 * k, 1.0, -P + 2.5 * k + 2.5, 1.0, 10.0, 12.2, N, 'treillis')
    for x in (-6.85, -2.6, 2.6, 6.85):
        C = [(-0.55, 0.98, 0.0), (-0.25, 0.5, 0.27), (0.25, 0.5, 0.73), (0.55, 0.98, 1.0)]
        for (a, ya, u), (b, yb, v) in zip(C, C[1:]): d = math.hypot(b - a, yb - ya); T.mur(x + a, ya, x + b, yb, 9.4, 11.75, ((yb - ya) / d, -(b - a) / d, 0), 'bete', u, v, ombre=True)
    T.bande(-P, 0.45, P, 1.0, 12.2, 12.5, 'hbs'); T.mur(-P, 0.95, P, 0.95, 12.5, 15.9, N, 'frise')
    for k in range(6): T.mur(-P + 2.5 * k, 0.8, -P + 2.5 * k + 2.5, 0.8, 15.7, 16.8, N, 'corniche')
    T.bande(-P, 0.1, P, 1.0, 16.8, 17.5, 'hbs')
    # grand arc : ébrasement sculpté, rose, écoinçons, fronton et sa rosace
    cz, r0, r1 = 23.6, 6.05, 7.5; T.anneau(0, cz, r0, 1.9, r1, 0.3, 0, math.pi, 20, 'archivolte', 5); T.plat(-r1, 0.0, r1, 1.9, 18.1, 'marche'); T.nappe((-r1, 0.0), (r1, 0.0), 17.5, 18.1, 'marche', 5)
    for s in (-1, 1):
        d = math.hypot(r1 - r0, 1.6)
        for k in range(2): za, zb = (18.1 + (cz - 18.1) * (k + q) / 2 for q in (0, 1)); T.face([(s * r0, 1.9, za), (s * r1, 0.3, za), (s * r1, 0.3, zb), (s * r0, 1.9, zb)], (-s * 1.6 / d, -(r1 - r0) / d, 0), 'archivolte', [(0, 0), (0, 1), (0.625, 1), (0.625, 0)])
        T.nappe(*(((s * P, 0), (s * P, 0.3)) if s < 0 else ((s * P, 0.3), (s * P, 0))), 17.5, 31.2, haut=5)
        A = [(0.0, 18.1), (r0, 18.1)] + [(r0 * math.cos(math.pi / 2 * k / 10), cz + r0 * math.sin(math.pi / 2 * k / 10)) for k in range(11)]
        for a, b in zip(A[1:], A[2:]): T.face([(0, 1.9, cz), (s * a[0], 1.9, a[1]), (s * b[0], 1.9, b[1])], N, 'tympan', [(0, 0.476), (a[0] / r0, (a[1] - 18.1) / 11.55), (b[0] / r0, (b[1] - 18.1) / 11.55)])
        T.face([(0, 1.9, cz), (0, 1.9, 18.1), (s * r0, 1.9, 18.1)], N, 'tympan', [(0, 0.476), (0, 0), (1, 0)])
    T.dessus_arc(0, cz, r1, 0.3, lambda _: 31.3, 12, 'pierre', lambda x, z: (abs(x) / 7.6, (z - 23.6) / 7.8))
    toit = lambda x: 38.3 - 0.662 * abs(x)
    for k in range(4): a, b = -10.6 + 5.3 * k, -5.3 + 5.3 * k; T.face([(a, 0.25, 31.2), (b, 0.25, 31.2), (b, 0.25, toit(b)), (a, 0.25, toit(a))], N, 'pierre', [(0, 0), (1, 0), (1, (toit(b) - 31.2) / 7.2), (0, (toit(a) - 31.2) / 7.2)])
    T.mur(-1.1, 0.2, 1.1, 0.2, 33.3, 35.5, N, 'quadrilobe')
    for s in (-1, 1): T.mur(s * 6.3 - 0.45, 0.2, s * 6.3 + 0.45, 0.2, 29.9, 30.8, N, 'quadrilobe')
    T.bande(-0.7, -0.6, 0.7, 0.5, 38.6, 40.4, 'hsoe'); T.croix(0, 0, 40.4, 2.6, 'pierre', 0.2)


def _flanc(T, a, b, nb):
    """Mur de nef de a vers b (25 m de haut) : soubassement à soupiraux, grandes baies, bandeau, baies hautes, corniche à modillons."""
    L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); q = lambda u: (a[0] + t[0] * u, a[1] + t[1] * u); p = L / nb
    T.nappe(a, b, 0, 3.5, 'soupirail', p, 9); T.nappe(a, b, 3.5, 25.0, 'pierre', p, 5.4); T.nappe(a, b, 23.6, 25.0, 'corniche', 2.6, 9, e=0.35); T.nappe(a, b, 13.0, 13.9, 'corniche', 2.6, 9, e=0.16)
    for k in range(nb): m = (k + 0.5) * p; T.nappe(q(m - 1.3), q(m + 1.3), 4.7, 11.9, 'baie', 9, 9, e=0.06); T.nappe(q(m - 1.1), q(m + 1.1), 15.2, 21.6, 'baie', 9, 9, e=0.06)


def _coupole(T, cy):
    """Tambour à seize baies, grande coupole à côtes de plomb, lanterne de fonte rouge, boule et croix dorées."""
    T.coque(0, cy, [(15.2, 25), (15.2, 32.6)], 16, 'pierre', 16); T.coque(0, cy, [(15.0, 32.6), (15.0, 45.1)], 16, 'tambour', 16); T.coque(0, cy, [(15.9, 42.5), (15.9, 43.6)], 16, 'corniche', 32); T.coque(0, cy, [(15.9, 43.6), (15.0, 44.4)], 16, 'pierre', 16)
    R = T.R
    from repere import Repere
    for k in range(16):                                                             # contreforts jumelés entre les baies, palmette au pied de chaque côte
        a = 2 * math.pi * k / 16; T.R = Repere(None, *R.p(15.0 * math.cos(a), cy + 15.0 * math.sin(a)), R.rot + a + math.pi / 2); T.bande(-0.75, -0.75, 0.75, 0.2, 33.4, 42.5, 'soe'); T.bande(-1.0, -1.15, 1.0, 0.2, 42.4, 43.7, 'hbsoe'); T.mur(-0.6, -0.35, 0.6, -0.35, 44.6, 46.3, (0, -1, 0), 'palmette')
    T.R = R; T.coque(0, cy, [(14.7 * math.cos(1.395 * k / 6) ** 0.95, 45.0 + 23.6 * math.sin(1.395 * k / 6)) for k in range(7)], 32, 'dome', 16)
    T.coque(0, cy, [(2.5, 68.0), (2.7, 68.6), (3.5, 69.5)], 12, 'lanterne', 5); T.coque(0, cy, [(3.55, 69.5), (3.55, 70.6)], 12, 'lanterne', 8); T.coque(0, cy, [(0.55, 69.6), (0.55, 74.8)], 5, 'rouge', 1)
    for k in range(8):                                                              # la cage : huit poteaux, puis la couronne d'arcs, ses clochetons, la flèche
        a = 2 * math.pi * (k + 0.5) / 8; T.coque(1.95 * math.cos(a), cy + 1.95 * math.sin(a), [(0.2, 69.6), (0.2, 74.6)], 3, 'rouge', 1); T.coque(2.1 * math.cos(a), cy + 2.1 * math.sin(a), [(0.24, 74.4), (0.0, 77.4)], 3, 'rouge', 1)
    T.coque(0, cy, [(2.25, 74.0), (2.25, 75.9), (1.6, 76.2), (1.45, 77.6), (0.75, 79.0), (0.3, 80.6)], 8, 'lanterne', 2); T.coque(0, cy, [(0.3, 80.5), (0.48, 80.95), (0.0, 81.4)], 6, 'or', 1); T.croix(0, cy, 81.3, 2.9, 'or', 0.13)


def _tourelle(T, x, y, bas):
    """Tourelle octogone : deux étages de baies étroites (`bas` ; ceux du chevet ne se voient de nulle part), étage des cloches en retrait, coupolette de plomb, épi."""
    o = lambda r: [(x + r * math.cos(math.pi * (k + 0.5) / 4), y + r * math.sin(math.pi * (k + 0.5) / 4)) for k in range(9)]
    A, B = o(4.45), o(3.55)
    for a, b in zip(A, A[1:]) if bas else (): T.nappe(a, b, 0, 4.0, 'soupirail', 9, 9); T.nappe(a, b, 4.0, 17.0, 'tour', 9, 13); T.nappe(a, b, 17.0, 30.0, 'tour', 9, 13); T.nappe(a, b, 29.2, 30.1, 'corniche', 9, 9, e=0.28)
    for a, b in zip(B, B[1:]): T.nappe(a, b, 30.0, 40.0, 'cloche', 9, 10); T.nappe(a, b, 38.2, 39.0, 'corniche', 9, 9, e=0.3)
    for a in A[:8] if bas else (): T.coque(x + (a[0] - x) * 0.93, y + (a[1] - y) * 0.93, [(0.42, 30.1), (0.0, 33.0)], 4, 'pierre', 1)
    T.coque(x, y, [(3.6 * math.cos(1.45 * k / 3), 40.0 + 4.6 * math.sin(1.45 * k / 3)) for k in range(4)], 8, 'plomb', 8); T.coque(x, y, [(0.45, 44.5), (0.24, 45.3), (0.42, 45.9), (0.05, 46.4), (0.0, 49.5)], 4, 'plomb', 1)


def eglise(T):
    _front(T)
    for s in (-1, 1):
        v = lambda *q: q if s > 0 else q[::-1]                                       # le flanc gauche se parcourt vers le front
        _flanc(T, *v((s * 9.3, 8.0), (s * 9.3, 17.8)), 2); _flanc(T, *v((s * 9.3, 17.8), (s * 16.1, 45.0)), 7); T.nappe(*v((s * 16.1, 45.0), (s * 16.1, 52.0)), 0, 25, pas=7, haut=6.2)
        for k in range(4): y0, y1 = 8 + 12.5 * k, 20.5 + 12.5 * k; T.mur(*(s * 7.2, y0, s * 7.2, y1) if s > 0 else (s * 7.2, y1, s * 7.2, y0), 26, 34, (s, 0, 0), 'pierre', 0, 1); T.face([(s * 7.7, y0, 33.9), (s * 7.7, y1, 33.9), (0, y1, 38.6), (0, y0, 38.6)], (s * 4.7, 0, 7.7), 'ardoise', CARRE)
        T.nappe(*v((s * 7.2, 8.0), (s * 7.2, 58.0)), 32.8, 34.0, 'corniche', 4.2, 9, e=0.3); T.nappe(*v((s * 7.2, 10.0), (s * 7.2, 50.0)), 27.5, 32.4, 'soupirail', 5.0, 9, e=0.05)
        for (xa, ya), (xb, yb) in (((9.7, 8.0), (9.7, 17.8)), ((9.7, 17.8), (16.5, 45.0)), ((16.5, 45.0), (16.5, 58.0))): T.face([(s * xa, ya, 24.9), (s * xb, yb, 24.9), (s * 7.2, yb, 24.9 + (xb - 7.2) * 0.32), (s * 7.2, ya, 24.9 + (xa - 7.2) * 0.32)], (s * 0.32, 0, 1), 'ardoise', CARRE)
        c = (s * 13.4, 70.0); T.coque(*c, [(6.75, 0), (6.75, 4.0)], 12, 'soupirail', 12); T.coque(*c, [(6.7, 4.0), (6.7, 15.0)], 12, 'pierre', 12); T.coque(*c, [(6.7, 15.0), (6.7, 28.4)], 12, 'tour', 12); T.coque(*c, [(7.1, 28.2), (7.1, 29.6)], 12, 'corniche', 24); T.coque(*c, [(7.0, 29.6), (3.2, 31.8)], 12, 'plomb', 6); T.coque(*c, [(3.0, 31.0), (3.0, 32.6), (2.0, 34.6), (0.0, 35.6)], 8, 'plomb', 4)
        for y in (55.8, 84.1): _tourelle(T, s * 14.3, y, y < 60)
    _coupole(T, 70.0)


# ------------------------------------------------------------------------------------------------ la chapelle et son enclos
A_, COUR, GAL0, PAS, NB = 17.4, 12.2, 6.5, 30.0 / 9, 9                                 # demi-largeur de l'enclos, de la cour ; galeries : départ, travée, nombre
PASSAGE = 1.25                                                                       # demi-largeur du passage ouvert sous le pavillon


def _fronton(T, m, z, h, y, prof, nom='couronne', nb=3, e=0.35):
    """Fronton de demi-largeur m : tympan sculpté, corniche et rampants saillants, toit de pierre."""
    T.face([(-m, y, z), (m, y, z), (0, y, z + h)], (0, -1, 0), nom, [(0, 0), (1, 0), (0.5, 1)]); T.bande(-m - e, y - e, m + e, y + prof, z - 0.35, z, 'hbsoe')
    for s in (-1, 1): T.rampant(s * (m + e), z + 0.1, 0, z + h + 0.35, y - e, prof + e, 0.34, 2, 'marche')


def _travee(T, x, y0, s, dehors):
    """Un pignon de galerie : l'arc de 2,3 m vraiment ouvert. `s` : le côté de l'enclos ; `dehors` : la face vers le square."""
    v = s if dehors else -s; toit = lambda u: 4.35 + 1.15 * (1 - abs(u - PAS / 2) / (PAS / 2)); P = lambda u, z: (x, y0 + u, z)
    def f(q): T.face([P(u, z) for u, z in q], (v, 0, 0), 'pignon', [(u / PAS, z / 5.7) for u, z in q])
    c, r, z0 = PAS / 2, 1.15, 2.55; f([(0, 0), (c - r, 0), (c - r, z0), (0, z0)]); f([(c + r, 0), (PAS, 0), (PAS, z0), (c + r, z0)]); f([(0, z0), (c - r, z0), (c - r, toit(c - r)), (0, toit(0))]); f([(c + r, z0), (PAS, z0), (PAS, toit(PAS)), (c + r, toit(c + r))])
    Q = [(c + r * math.cos(math.pi * k / 6), z0 + r * math.sin(math.pi * k / 6)) for k in range(7)]
    for a, b in zip(Q, Q[1:]): f([b, a, (a[0], toit(a[0])), (b[0], toit(b[0]))])
    # l'épaisseur de l'arc, et le dos de la pile, vus de l'autre côté de la galerie
    e = -v * 0.55; T.mur(x + e, y0 - (c - r), x + e, y0 + c - r, 0, 3.75, (-v, 0, 0), 'voute')
    for y, n in ((y0 + c - r, 1), (y0 + c + r, -1)): T.mur(x, y, x + e, y, 0, z0, (0, n, 0), 'voute', 0, 0.2)
    for a, b in zip(Q, Q[1:]) if not dehors else (): m = math.atan2((a[1] + b[1]) / 2 - z0, (a[0] + b[0]) / 2 - c); T.face([(x, y0 + a[0], a[1]), (x, y0 + b[0], b[1]), (x + e, y0 + b[0], b[1]), (x + e, y0 + a[0], a[1])], (0, -math.cos(m), -math.sin(m)), 'voute', [(0, 0), (0.3, 0), (0.3, 0.2), (0, 0.2)])


def _galerie(T, s):
    xi, xe = s * COUR, s * A_; x0, x1 = sorted((xi, xe))
    for k in range(NB):
        y0 = GAL0 + k * PAS; m = y0 + PAS / 2; _travee(T, xe, y0, s, True); _travee(T, xi, y0, s, False)
        for q in (-1, 1): T.face([(x0, m, 5.5), (x1, m, 5.5), (x1, m + q * PAS / 2, 4.35), (x0, m + q * PAS / 2, 4.35)], (0, q * 1.15, PAS / 2), 'marche', [(0, 1), (1, 1), (1, 0), (0, 0)])
        for x, v in ((xi, -s), (xe, s)):                                             # rouleau d'about : le sablier ailé dans son cylindre
            C = [(m + 0.42 * math.cos(math.pi * j / 4 - 0.4), 5.62 + 0.42 * math.sin(math.pi * j / 4 - 0.4)) for j in (-1, 0.5, 2, 3.5, 5)]; w = x + v * 0.06; T.face([(w, a, b) for a, b in C], (v, 0, 0), 'sablier', [(0.5 + (a - m) / 0.86, 0.5 + (b - 5.62) / 0.86) for a, b in C])
            for (a, b), (c, d) in zip(C, C[1:]): T.face([(w, a, b), (w, c, d), (w - v * 0.9, c, d), (w - v * 0.9, a, b)], (0, (a + c) / 2 - m, (b + d) / 2 - 5.62), 'marche', [(0, 0), (0.15, 0), (0.15, 0.3), (0, 0.3)])
        for z in (0.3, 1.45): T.mur(xe, m - s * 1.15, xe, m + s * 1.15, z, z + 0.07, (s, 0, 0), 'noir')      # grille des arcs, côté square
        for u in (-0.84, -0.28, 0.28, 0.84): T.mur(xe, m + u - s * 0.025, xe, m + u + s * 0.025, 0, 1.75, (s, 0, 0), 'noir')
        T.nappe(*(((xi, m + 1.2), (xi, m - 1.2)) if s > 0 else ((xi, m - 1.2), (xi, m + 1.2))), 0, 0.95, pas=9, haut=9, e=-0.3)      # appui, et sa stèle ronde
        T.nappe(*(((xi, m + 0.6), (xi, m - 0.6)) if s > 0 else ((xi, m - 0.6), (xi, m + 0.6))), 0.0, 1.55, 'stele', 9, 9, e=-0.12)
        T.face([(xi, m - 0.62, 0.16), (xi - s * 1.9, m - 0.62, 0.1), (xi - s * 1.9, m + 0.62, 0.1), (xi, m + 0.62, 0.16)], (0, 0, 1), 'marche', CARRE)     # dalle couchée
    T.plat(x0, GAL0, x1, GAL0 + PAS * NB, 3.76, 'voute', (0, 0, -1))
    for y, n in ((GAL0 + PAS * NB, 1),): T.mur(x0, y, x1, y, 0, 4.35, (0, n, 0), 'pierre')


def _pavillon(T):
    """Entrée : bloc à fronton et table gravée, passage ouvert aux vantaux de bronze rabattus, ailes voûtées de pierre."""
    N, p, hp = (0, -1, 0), PASSAGE, 4.5
    for y, d in ((-0.7, 1), (7.4, -1)):
        v = lambda a, b: ((a, y), (b, y)) if d > 0 else ((b, y), (a, y))
        T.nappe(*v(-4.6, -p), 0, hp, haut=9); T.nappe(*v(p, 4.6), 0, hp, haut=9); T.nappe(*v(-4.6, 4.6), hp, 8.6, pas=4.6, haut=4.1); T.nappe(*v(-3.6, 3.6), 6.2, 8.0, 'panneau', 9, 9, e=0.06); T.nappe(*v(-4.75, 4.75), 5.3, 5.6, 'marche', 5, 9, e=0.14)
        T.nappe(*v(-p - 0.35, p + 0.35), hp, hp + 0.45, 'marche', 9, 9, e=0.16); [T.nappe(*v(*sorted((q * p, q * (p + 0.32)))), 0, hp, 'pierre', 9, 9, e=0.08) for q in (-1, 1)]; [T.nappe(*v(*sorted((q * (p + 0.35), q * 4.75))), 0, 0.55, 'marche', 9, 9, e=0.12) for q in (-1, 1)]
    for s in (-1, 1): T.nappe(*(((s * 4.6, 7.4), (s * 4.6, -0.7)) if s < 0 else ((s * 4.6, -0.7), (s * 4.6, 7.4))), 0, 8.6, haut=4.3); T.mur(s * p, -0.7, s * p, 7.4, 0, hp, (-s, 0, 0), 'pierre', 0, 1, 0, 1, True); T.mur(s * (p - 0.08), -0.5, s * (p - 0.08), 0.7, 0, 4.4, (-s, 0, 0), 'bronze', 0, 0.5, ombre=True)
    T.plat(-p, -0.7, p, 7.4, hp, 'voute', (0, 0, -1)); _fronton(T, 4.6, 8.95, 2.0, -0.7, 8.4); T.face([(4.6, 7.4, 8.95), (-4.6, 7.4, 8.95), (0, 7.4, 10.95)], (0, 1, 0), 'couronne', [(0, 0), (1, 0), (0.5, 1)])
    for s in (-1, 1): T.face([(s * 4.95, 7.7, 8.7), (0, 7.7, 10.95), (0, 7.7, 11.3), (s * 4.95, 7.7, 9.05)], (0, 1, 0), 'marche', [(0, 0), (1, 0), (1, 0.2), (0, 0.2)])
    for s in (-1, 1): T.bande(s * 4.55 - 0.4, -1.0, s * 4.55 + 0.4, 0, 9.0, 9.85, 'hoe'); T.mur(s * 4.55 - 0.4, -1.0, s * 4.55 + 0.4, -1.0, 9.0, 9.85, N, 'palmette')
    for s in (-1, 1):                                                                # ailes : mur, puis berceau de pierre
        x0, x1 = sorted((s * 4.6, s * A_))
        for y, d in ((0.0, 1), (6.5, -1)): v = ((x0, y), (x1, y)) if d > 0 else ((x1, y), (x0, y)); T.nappe(*v, 0, 4.3); T.nappe(*v, 4.0, 4.4, 'marche', 6, 9, e=0.16); T.nappe(*v, 0, 0.5, 'marche', 6, 9, e=0.1)
        T.nappe(*(((s * A_, 6.5), (s * A_, 0)) if s < 0 else ((s * A_, 0), (s * A_, 6.5))), 0, 4.3); B = [(3.25 - 3.25 * math.cos(math.pi * k / 8), 4.3 + 2.5 * math.sin(math.pi * k / 8)) for k in range(9)]
        for (a, b), (c, d) in zip(B, B[1:]): T.face([(x0, a, b), (x1, a, b), (x1, c, d), (x0, c, d)], (0, (a + c) / 2 - 3.25, (b + d) / 2 - 3.6), 'marche', [(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
        T.face([(s * A_, a, b) for a, b in B], (s, 0, 0), 'pierre', [(a / 6.5, (b - 4.3) / 4) for a, b in B]); T.face([(s * (A_ + 0.05), 3.25 + 1.1 * math.cos(math.pi * k / 6), 4.6 + 1.1 * math.sin(math.pi * k / 6)) for k in range(7)], (s, 0, 0), 'noir', [(0.5, 0.5)] * 7)


def _chapelle(T):
    """Perron, portique dorique de quatre colonnes, corps carré, trois absides à demi-coupole de cuivre, coupole basse et sa couronne."""
    N, S = (0, -1, 0), 1.8
    for k in range(9): z = S * k / 9; y = 32.0 + 0.38 * k; T.mur(-4.4, y, 4.4, y, z, z + 0.2, N, 'marche', 0.08, 0.48, 0.05, 0.15, True); T.plat(-4.4, y, 4.4, y + 0.38 if k < 8 else 39.5, z + 0.2, 'marche')
    for s in (-1, 1): x0, x1 = sorted((s * 4.4, s * COUR)); m0, m1 = sorted((s * 4.4, s * 6.9)); T.bande(m0, 32.0, m1, 36.4, 0, S, 'hsoe'); T.nappe((x0, 36.4), (x1, 36.4), 0, S, pas=4, haut=9); T.plat(x0, 36.4, x1, 57, S, 'marche')
    for x in (-4.2, -1.45, 1.45, 4.2): T.coque(x, 36.3, [(0.62, S), (0.62, S + 0.22), (0.5, S + 0.34)], 8, 'pierre', 1); T.coque(x, 36.3, [(0.49, S + 0.34), (0.42, 7.5)], 10, 'fut', 1); T.coque(x, 36.3, [(0.43, 7.5), (0.62, 7.78)], 8, 'fut', 1); T.bande(x - 0.62, 35.68, x + 0.62, 36.92, 7.78, 8.02, 'bsnoe')
    T.nappe((-5.6, 39.5), (5.6, 39.5), S, 8.0, 'demi', 3.8, 9); T.mur(-1.15, 39.44, 1.15, 39.44, S, S + 4.3, N, 'noir', ombre=True); [T.bande(a, 39.3, b, 39.5, c, d, 'soeb') for a, b, c, d in ((-1.45, -1.12, S, 6.1), (1.12, 1.45, S, 6.1), (-1.7, 1.7, 6.1, 6.5))]
    T.plat(-5.0, 35.7, 5.0, 39.5, 8.02, 'voute', (0, 0, -1)); T.bande(-4.95, 35.75, 4.95, 45, 8.0, 8.4, 'bsoe')
    for a, b in (((-4.95, 35.72), (4.95, 35.72)), ((-4.95, 45), (-4.95, 35.72)), ((4.95, 35.72), (4.95, 45))): T.nappe(a, b, 8.4, 9.35, 'metope', 3.2, 9)
    R = T.R
    from repere import Repere
    T.R = Repere(None, *R.p(0, 36.1), R.rot); _fronton(T, 4.95, 9.7, 2.1, -0.38, 9.0, e=0.5); T.croix(0, -0.4, 12.0, 1.3, 'pierre', 0.13); T.R = R
    for s in (-1, 1): T.nappe(*(((s * 5.6, 45), (s * 5.6, 39.5)) if s < 0 else ((s * 5.6, 39.5), (s * 5.6, 45))), S, 9.35, haut=4)
    C = [(-6.4, 45.0), (6.4, 45.0), (6.4, 57.4), (-6.4, 57.4), (-6.4, 45.0)]
    for a, b in zip(C, C[1:]): T.nappe(a, b, S, 13.2, haut=3.8); T.nappe(a, b, 12.5, 13.3, 'marche', 4.4, 9, e=0.32); T.nappe(a, b, 13.3, 13.7, 'marche', 4.4, 9, e=0.1)
    T.plat(-6.72, 44.68, 6.72, 57.7, 12.5, 'voute', (0, 0, -1)); T.plat(-6.5, 44.9, 6.5, 57.5, 13.7, 'pierre')
    for x, y in ((-6.4, 51.2), (6.4, 51.2), (0, 57.4)):
        T.coque(x, y, [(4.6, S), (4.6, 7.9)], 16, 'pierre', 8); T.coque(x, y, [(4.66, 7.9), (4.66, 9.0)], 16, 'metope', 8); T.coque(x, y, [(4.66, 9.0), (5.1, 9.1), (5.0, 9.5)], 16, 'marche', 4); T.coque(x, y, [(4.9 * math.cos(1.5 * k / 3), 9.5 + 3.0 * math.sin(1.5 * k / 3)) for k in range(4)], 16, 'cuivre', 4)
    T.coque(0, 51.2, [(5.5 * math.cos(1.12 * k / 4), 13.4 + 3.6 * math.sin(1.12 * k / 4)) for k in range(5)], 20, 'cuivre', 5); T.coque(0, 51.2, [(2.4, 16.5), (2.6, 16.9), (2.6, 17.5), (0.0, 17.75)], 12, 'plomb', 6); T.coque(0, 51.2, [(0.0, 17.7), (0.32, 18.0), (0.0, 18.35)], 6, 'or', 1); T.coque(0, 51.2, [(0.05, 18.3), (0.02, 21.5)], 3, 'noir', 1)


def chapelle(T):
    _pavillon(T); [_galerie(T, s) for s in (-1, 1)]; _chapelle(T)
    for a, b in (((A_, 36.5), (A_, 57)), ((A_, 57), (-A_, 57)), ((-A_, 57), (-A_, 36.5))): T.nappe(a, b, 0, 2.6, haut=9); T.nappe(a, b, 2.4, 2.75, 'marche', 6, 9, e=0.12)


def socle(T, H):
    """Piédestal de la cavalière : plinthe, dé à table gravée, corniche ; les petits côtés sont coupés aux angles."""
    def corps(l, m, z0, z1, nom='pierre'):
        C = [(-l + 0.3, -m), (l - 0.3, -m), (l, -m + 0.3), (l, m - 0.3), (l - 0.3, m), (-l + 0.3, m), (-l, m - 0.3), (-l, -m + 0.3)]; C += C[:1]
        for a, b in zip(C, C[1:]): d = math.dist(a, b); T.mur(*a, *b, z0, z1, ((b[1] - a[1]) / d, -(b[0] - a[0]) / d, 0), nom, 0, min(1, d / 4), 0.11, 0.11 + min(0.88, (z1 - z0) / 4))
        return C
    for l, m, z0, z1 in ((1.95, 1.1, 0, 0.55), (1.86, 1.0, 0.55, 0.68), (1.68, 0.84, 0.68, H - 0.42), (1.78, 0.93, H - 0.42, H - 0.3), (1.92, 1.06, H - 0.3, H - 0.12), (1.8, 0.95, H - 0.12, H)): C = corps(l, m, z0, z1); [T.face([(*q, z) for q in C[:8]], (0, 0, n), 'marche', [(0.5 + q[0] / 4, 0.5 + q[1] / 4) for q in C[:8]]) for z, n in ((z1, 1), (z0, -1)) if n > 0 and l in (1.95, 1.86, 1.92, 1.8) or n < 0 and l in (1.78, 1.92)]
    for s in (-1, 1): T.mur(-1.2 * s * -1, s * 0.86, 1.2 * s * -1, s * 0.86, 1.0, H - 0.72, (0, s, 0), 'panneau', 0.15, 0.85)
