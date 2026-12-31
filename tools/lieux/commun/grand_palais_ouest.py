"""Côté ouest du Grand Palais (T703), d'après photos : l'angle nord-ouest que l'on longe des jardins du Rond-Point (deux étages de baies entre des pilastres
ioniques, pilier au cartouche sous son bloc d'attique, creux à niche), puis, à plat, ce que les immeubles de fond du Rond-Point cachent : le bout de la nef, la
cour et le Palais d'Antin. Posé en relief sur le mur nu de T687 (`champs_bords.pan_nu`), qui reste seul au-delà de `PORTEE`. Raisons : docs/lieux/champs.md.
Repère de chaque pan : x le long du mur, y vers le dehors, z la hauteur ; toutes les faces prennent la normale du mur (`champs_bords.saillie`)."""
import math

from champs_bords import MENEAU, VITRAGE, saillie
from palais import CLAIRE, OMBRE, PIERRE, SOCLE
from zones_outils import VERS_SOLEIL, lin

PORTEE, PAS = 130, {'position': 64, 'normal': 32, 'color': 32}
PORTE, LISTEL = (92, 98, 92), 0.05
# milieu de chaque pan relevé, ce qu'on y dessine, nombre de travées
PANS = [((-636.1, -94.0), 'retour', 0), ((-638.3, -93.9), 'jumele', 0), ((-639.7, -96.1), 'retour', 0),
        ((-641.5, -98.5), 'porche', 0), ((-644.5, -98.0), 'retour', 0), ((-647.1, -97.4), 'jumele', 0), ((-648.6, -98.9), 'retour', 0),
        ((-657.9, -107.1), 'ordre', 4), ((-668.3, -113.7), 'retour', 0), ((-672.1, -114.1), 'pilier', 0), ((-675.0, -117.8), 'creux', 0), ((-676.7, -122.8), 'niche', 0),
        ((-676.7, -130.6), 'plat', 2), ((-664.7, -155.2), 'plat', 6), ((-669.5, -180.2), 'plat', 5), ((-686.0, -187.6), 'plat', 1), ((-702.5, -193.2), 'plat', 5), ((-691.6, -244.8), 'plat', 15)]


class Pan:
    """Un pan de mur de `L` m : `e0` et `e1`, tangentes des demi-angles à ses deux bouts, coupent d'onglet ce qui en fait tout le tour."""

    def __init__(self, R, L, h, e0, e1):
        self.R, self.L, self.h, self.e = R, L, h, (e0, e1)
        nl = sum(a * b for a, b in zip(R.v(0, 1), VERS_SOLEIL)); t = (0.45 - nl) / 0.4 if 0.05 <= nl < 0.45 else 0.0
        # la part de renvoi que `pan_nu` donne au mur rasé par le soleil : le relief garde le ton de son mur
        self.ton = (1 + 0.58 * t, 1 + 0.11 * t, 1 - 0.62 * t)

    # la pierre claire en prend un peu moins (elle virait au doré), le verre, le fer et le bois aucune (les vitres viraient au vert)
    def c(self, q): k = 0.0 if q in (VITRAGE, MENEAU, PORTE) else 0.75 if q == CLAIRE else 1.0; return [x * (1 + (f - 1) * k) for x, f in zip(lin(q), self.ton)]

    def poly(self, pts, y, q, k=1.0): self.R.plan([(x, y, z) for x, z in pts], self.c(q), (0, 1, 0), k)

    def f(self, x0, x1, z0, z1, y, q, k=1.0): self.poly([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y, q, k)

    def s(self, x0, x1, y, z0, z1, q, faces='bnoe'): saillie(self.R, x0, x1, y, z0, z1, self.c(q), faces)

    def tour(self, y, z0, z1, q, faces='hbn', k=1.0):
        """Moulure d'un bout à l'autre du pan, à l'onglet de ses voisins."""
        a, b = -self.e[0] * y, self.L + self.e[1] * y; N = self.R.a['normal']; v = self.R.v(0, 1); n = len(N); c = self.c(q)
        if 'n' in faces: self.R.plan([(a, y, z0), (b, y, z0), (b, y, z1), (a, y, z1)], c, (0, 1, 0), k)
        if 'h' in faces: self.R.plan([(a, y, z1), (b, y, z1), (self.L, 0, z1), (0, 0, z1)], c, (0, 0, 1), 1.08 * k)
        if 'b' in faces: self.R.plan([(0, 0, z0), (self.L, 0, z0), (b, y, z0), (a, y, z0)], c, (0, 0, -1), 0.5 * k)
        N[n:] = [v[0], 0.0, -v[1]] * ((len(N) - n) // 3)

    def couronne(self, dies, pas=1.1):
        """Du haut des pilastres au ciel : architrave, frise à l'ombre de la corniche, modillons, corniche, balustrade entre ses dés."""
        h, L = self.h, self.L; self.tour(0.42, h - 2.5, h - 2.1, CLAIRE, 'bn'); self.f(0, L, h - 1.4, h - 0.75, 0.52, OMBRE, 0.8)
        n = max(1, round((L - 0.4) / pas))
        for i in range(n): x = 0.2 + (i + 0.5) * (L - 0.4) / n; self.s(x - 0.2, x + 0.2, 0.92, h - 0.95, h - 0.55, CLAIRE, 'bn')
        self.tour(1.12, h - 0.55, h, CLAIRE); self.tour(0.2, h, h + 0.3, CLAIRE, 'n'); self.tour(0.1, h + 0.3, h + 1.0, OMBRE, 'n', 0.62); self.tour(0.3, h + 1.0, h + 1.25, CLAIRE, 'hbn')
        for x in dies: self.s(x - 0.6, x + 0.6, 0.38, h, h + 1.4, PIERRE, 'hnoe')
        X = sorted(dies)
        for a, b in zip([-0.6, *X], [*X, L + 0.6]):
            k = int((b - a - 1.2) / 0.62)
            for i in range(k): x = a + 0.6 + (i + 0.5) * (b - a - 1.2) / k; self.f(x - 0.13, x + 0.13, h + 0.3, h + 1.0, 0.16, CLAIRE)

    def base(self):
        """Soubassement d'assises, tore et plinthe. Sous la tête, 16 cm au plus : on peut s'y adosser, le solide est au nu du mur."""
        self.tour(0.16, 0, 0.7, SOCLE, 'hn'); self.tour(0.1, 0.7, 2.2, SOCLE, 'n')
        for z in (1.2, 1.7): self.f(0, self.L, z - 0.03, z + 0.03, 0.12, SOCLE, 0.55)
        self.tour(0.12, 2.0, 2.2, SOCLE, 'n', 0.6); self.tour(0.5, 2.2, 2.62, CLAIRE)

    def pilastre(self, x, b=0.55):
        """Pilastre cannelé à chapiteau ionique."""
        h = self.h; self.s(x - b - 0.16, x + b + 0.16, 0.5, 2.62, 3.05, CLAIRE, 'hnoe'); self.s(x - b, x + b, 0.36, 3.05, h - 2.9, CLAIRE, 'noe')
        for u in (-0.5, 0.0, 0.5): self.f(x + u * b - 0.06, x + u * b + 0.06, 3.4, h - 3.7, 0.38, CLAIRE, 0.66)
        self.s(x - b - 0.2, x + b + 0.2, 0.6, h - 2.8, h - 2.5, CLAIRE); self.f(x - b, x + b, h - 3.1, h - 2.8, 0.38, OMBRE, 0.7)
        for u in (-1, 1): self.s(x + u * b - 0.24, x + u * b + 0.24, 0.56, h - 3.3, h - 2.8, CLAIRE)

    def cadre(self, x0, x1, z0, z1, e, y, q=CLAIRE):
        """Encadrement en relief d'un panneau ou d'une baie."""
        self.s(x0 - e, x0, y, z0, z1, q, 'noe'); self.s(x1, x1 + e, y, z0, z1, q, 'noe'); self.s(x0 - e, x1 + e, y, z1, z1 + e, q, 'hbn'); self.s(x0 - e, x1 + e, y, z0 - e, z0, q, 'hbn')

    def arc(self, m, r, z, e, y, nb=6):
        """Bandeau d'un plein cintre, et la liste de ses points au rayon `r`."""
        A = [(math.cos(math.pi * k / nb), math.sin(math.pi * k / nb)) for k in range(nb + 1)]; P = lambda c, q: (m - q * c[0], z + q * c[1])
        for a, b in zip(A, A[1:]): self.poly([P(a, r), P(b, r), P(b, r + e), P(a, r + e)], y, CLAIRE)
        return [P(a, r) for a in A], A, P

    def grande_baie(self, m, w, zb=3.6, zs=7.4):
        """Baie cintrée du premier étage : jambages, archivolte, clé, appui, et le haut du vitrage à l'ombre de son embrasure."""
        r = w / 2; pts, A, P = self.arc(m, r, zs, 0.42, 0.28); self.poly([(m - r, zb), (m + r, zb), *reversed(pts)], LISTEL, VITRAGE)
        for a, b in zip(A, A[1:]): self.poly([P(a, r - 0.4), P(b, r - 0.4), P(b, r), P(a, r)], 0.09, VITRAGE, 0.45)
        for s in (-1, 1): x = m + s * (r + 0.21); self.s(x - 0.21, x + 0.21, 0.28, zb, zs, CLAIRE, 'noe'); self.f(m + s * r / 3 - 0.05, m + s * r / 3 + 0.05, zb, zs + 0.8 * r, 0.12, MENEAU)
        for z in (5.4, zs): self.f(m - r, m + r, z - 0.07, z + 0.07, 0.13, MENEAU)
        self.s(m - 0.3, m + 0.3, 0.46, zs + r - 0.1, zs + r + 1.0, CLAIRE); self.s(m - r - 0.6, m + r + 0.6, 0.52, zb - 0.35, zb, CLAIRE, 'hbn'); self.f(m - r - 0.6, m + r + 0.6, zb - 0.7, zb - 0.35, 0.03, PIERRE, 0.6)

    def petite_baie(self, m, w=1.8, zb=11.2, zh=13.7):
        """Fenêtre droite de l'étage haut, sous sa corniche, sur un appui à consoles."""
        self.f(m - w / 2, m + w / 2, zb, zh, LISTEL, VITRAGE); self.f(m - w / 2, m + w / 2, zh - 0.35, zh, 0.07, VITRAGE, 0.45); self.f(m - 0.05, m + 0.05, zb, zh, 0.09, MENEAU); self.f(m - w / 2, m + w / 2, 12.5, 12.62, 0.09, MENEAU)
        for s in (-1, 1): x = m + s * (w / 2 + 0.17); self.s(x - 0.17, x + 0.17, 0.24, zb, zh, CLAIRE, 'noe'); self.s(x - 0.15, x + 0.15, 0.36, zb - 0.9, zb - 0.3, CLAIRE)
        self.s(m - w / 2 - 0.34, m + w / 2 + 0.34, 0.24, zh, zh + 0.35, CLAIRE, 'n'); self.s(m - w / 2 - 0.55, m + w / 2 + 0.55, 0.5, zh + 0.35, zh + 0.65, CLAIRE, 'hbn')
        self.s(m - w / 2 - 0.5, m + w / 2 + 0.5, 0.42, zb - 0.3, zb, CLAIRE, 'hbn')

    def ordre(self, n):
        """Le pan long : deux étages de baies entre des pilastres."""
        l = self.L / n; X = [min(max(i * l, 0.8), self.L - 0.8) for i in range(n + 1)]; self.base(); self.couronne(X)
        for x in X: self.pilastre(x)
        for i in range(n): m = (X[i] + X[i + 1]) / 2; self.grande_baie(m, 2.8); self.petite_baie(m); self.f(m - 0.7, m + 0.7, 0.95, 1.85, 0.13, VITRAGE, 0.8)

    def jumele(self, n):
        """Un des deux avant-corps du porche nord : pilastres jumelés sous un dé."""
        m = self.L / 2; self.base(); self.couronne([m]); self.pilastre(m - 1.0, 0.5); self.pilastre(m + 1.0, 0.5)

    def porche(self, n):
        """Entre les deux : la grande baie, un cartouche au-dessus."""
        m = self.L / 2; self.base(); self.couronne([]); self.grande_baie(m, 2.8); self.cartouche(m, self.h - 5.6)

    def retour(self, n): self.base(); self.couronne([])

    def pilier(self, n):
        """Le pilier d'angle : porte de service, haute table au cartouche, bloc d'attique."""
        h, L, m = self.h, self.L, self.L / 2; self.base(); self.couronne([]); self.f(m - 0.95, m + 0.95, 0, 2.2, 0.18, PORTE); self.f(m - 0.04, m + 0.04, 0, 2.2, 0.2, PORTE, 0.5)
        for s in (-1, 1): self.s(m + s * 1.1 - 0.15, m + s * 1.1 + 0.15, 0.22, 0, 2.2, CLAIRE, 'noe')
        self.cadre(m - 1.7, m + 1.7, 3.7, h - 3.4, 0.22, 0.2); self.f(m - 1.7, m + 1.7, h - 3.85, h - 3.4, 0.03, PIERRE, 0.68)
        self.cartouche(m, h - 5.6)
        for s in (-1, 1):
            for i in range(5): x = m + s * 1.3; self.s(x - 0.24 + 0.03 * i, x + 0.24 - 0.03 * i, 0.3 - 0.04 * (i % 2), h - 8.55 - 0.72 * i, h - 7.9 - 0.72 * i, CLAIRE, 'bn')
        R = self.R; R.bloc(m - 2.5, -2.2, m + 2.5, 0.34, h + 0.02, h + 2.5, self.c(PIERRE), 'snoe'); R.bloc(m - 2.7, -2.4, m + 2.7, 0.54, h + 2.5, h + 2.9, self.c(CLAIRE), 'hbsnoe')
        self.f(m - 1.9, m + 1.9, h + 0.6, h + 2.0, 0.38, OMBRE, 0.85); self.f(m - 1.8, m + 1.8, h + 0.6, h + 1.9, 0.4, PIERRE, 0.94)

    def cartouche(self, m, z):
        """Son ombre, son cuir en deux ressauts, la tête qui le tient, sa tablette."""
        O = lambda a, b, z: [(m + a * math.cos(math.pi * k / 6), z + b * math.sin(math.pi * k / 6)) for k in range(12)]
        for a, b, y, q, k in ((1.42, 1.72, 0.05, PIERRE, 0.62), (1.28, 1.6, 0.22, CLAIRE, 1.0), (0.92, 1.22, 0.26, PIERRE, 0.7), (0.8, 1.1, 0.34, CLAIRE, 1.0)): self.poly(O(a, b, z - (0.12 if k == 0.62 else 0.0)), y, q, k)
        self.s(m - 0.42, m + 0.42, 0.6, z + 1.35, z + 2.05, CLAIRE); self.s(m - 1.5, m + 1.5, 0.3, z - 2.15, z - 1.85, CLAIRE)

    def creux(self, n):
        """La courbe rentrante entre les deux piliers : une table nue."""
        h, m = self.h, self.L / 2; self.base(); self.couronne([]); self.cadre(m - 1.1, m + 1.1, h - 8.6, h - 3.9, 0.2, 0.18); self.cadre(m - 1.1, m + 1.1, 3.9, h - 9.6, 0.2, 0.18)

    def niche(self, n):
        """Le fond du creux : niche à coquille sous une table moulurée."""
        h, m = self.h, self.L / 2; self.base(); self.couronne([]); self.cadre(m - 1.35, m + 1.35, h - 8.6, h - 3.9, 0.24, 0.22); self.f(m - 1.0, m + 1.0, h - 8.2, h - 4.3, 0.06, PIERRE, 0.9)
        r, zb, zs = 0.8, 4.2, 7.8; pts, A, P = self.arc(m, r, zs, 0.26, 0.2); self.poly([(m - r, zb), (m + r, zb), (m + r, zs), (m - r, zs)], LISTEL, PIERRE, 0.5); self.f(m - 0.1, m + r, zb, zs, 0.07, PIERRE, 0.72)
        for i, (a, b) in enumerate(zip(pts, pts[1:])): self.poly([(m, zs), b, a], LISTEL, PIERRE, 0.42 if i % 2 else 0.62)
        for s in (-1, 1): x = m + s * (r + 0.13); self.s(x - 0.13, x + 0.13, 0.2, zb, zs, CLAIRE, 'noe')
        self.s(m - 0.25, m + 0.25, 0.42, zs + r, zs + r + 0.9, CLAIRE); self.s(m - 1.2, m + 1.2, 0.36, zb - 0.3, zb, CLAIRE, 'hbn')

    def plat(self, n):
        """Où personne ne va : la même ordonnance, à plat, une dizaine de triangles par travée."""
        h, l = self.h, self.L / n; self.f(0, self.L, 2.2, 2.6, 0.04, CLAIRE); self.f(0, self.L, h - 2.5, h - 2.1, 0.06, CLAIRE); self.tour(0.1, h, h + 1.25, PIERRE, 'n', 0.8)
        for i in range(n):
            m, w = (i + 0.5) * l, min(1.5, 0.24 * l); self.f(i * l - 0.5 if i else 0, i * l + 0.5, 2.6, h - 2.5, LISTEL, CLAIRE)
            self.poly([(m - w, 3.6), (m + w, 3.6), (m + w, 7.4), (m + 0.6 * w, 7.4 + 0.8 * w), (m, 7.4 + w), (m - 0.6 * w, 7.4 + 0.8 * w), (m - w, 7.4)], LISTEL, VITRAGE); self.f(m - 0.9, m + 0.9, 11.2, 13.7, LISTEL, VITRAGE)


def habiller(R, p, q, L, h, coin):
    """Le relief du pan [p, q], s'il est de ceux du côté ouest ; `coin(v)` : tangente du demi-angle au sommet `v` du tour, positive en saillie."""
    m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
    for c, quoi, n in PANS:
        if math.dist(c, m) < 1.0: getattr(Pan(R, L, h, coin(q), coin(p)), quoi)(n)
