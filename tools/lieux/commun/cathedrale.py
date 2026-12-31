"""T826, étape 1 : Notre-Dame en volumes. Plans et hauteurs de masse : parties de bâtiment du relevé (OpenStreetMap) ; niveaux de la face
ouest : mesurés sur une photo libre du parvis (4 avril 2025), calée sur 69 m et 41 m (docs/details-notredame.md). La sculpture, les remplages
et le verre (`S`, étape 2) sont dans cathedrale_sculpture.py ; ici, les murs, leurs creux et ce qu'on pose dessus.

Repère du dessin (u, v, z) : u le long de l'axe vers le chevet, 0 au nu des contreforts de l'ouest ; v vers le nord, 0 sur l'axe.
Tout va dans un seul maillage à couleurs de sommet (`M`), copié une fois sur le bois de la place (`bois-arbre`) : ce matériau lit une tuile
grise à la position du modèle, donc l'appareil de pierre sans coordonnées de texture, un seul appel, et l'ombre cuite au sommet."""
import math

import numpy as np
from PIL import Image

from cathedrale_sculpture import CUIVRE, PLOMB as TON_PLOMB, Sculpture, cintre
from repere import Repere
import zones_outils as ZO
from zones_outils import Maille

PIERRE, PLOMB, FLECHE = (211, 203, 186), (142, 145, 146), (96, 99, 101)
NOIR, VERRE = (34, 31, 30), (58, 59, 62)
# le bois de la place étire ce qui passe 3 unités de modèle : le haut de la flèche est posé dessous (`Z0`) ; `ECH` : côté de la tuile, en mètres
ECH, Z0, COTE = 5.0, 84.0, 512


def tuile(graine=826):
    """Appareil de Notre-Dame, 5 m de côté : assises de 33 à 48 cm, pierres de 0,5 à 1,3 m, joints fins, grain ; gris moyen 128 (neutre du matériau)."""
    r = np.random.RandomState(graine); n = COTE; g = np.zeros((n, n))
    H = r.uniform(0.33, 0.48, 12); L = np.round(np.cumsum(H) / H.sum() * n).astype(int); a = 0; joint = np.zeros((n, n))
    for b in L:
        W = r.uniform(0.5, 1.3, 6); X = (np.round(np.cumsum(W) / W.sum() * n).astype(int) + r.randint(n)) % n; X.sort()
        for i in range(len(X)):
            x0, x1 = X[i], X[(i + 1) % len(X)] + (n if i == len(X) - 1 else 0); c = np.arange(x0, x1) % n
            g[a:b, c] = r.normal(0, 12.0); joint[a:b, x0 % n] = 1; joint[a + 1:b, (x0 + 1) % n] = -0.5
        joint[a] = 1; joint[(a + 1) % n] = np.minimum(joint[(a + 1) % n], 0) - 0.4; a = b
    def nappe(m, f):
        q = Image.fromarray((r.rand(m, m) * 255).astype(np.uint8)); t = Image.new('L', (3 * m, 3 * m)); [t.paste(q, (i * m, j * m)) for i in range(3) for j in range(3)]
        return (np.asarray(t.resize((3 * n, 3 * n), Image.BICUBIC), float)[n:2 * n, n:2 * n] / 255 - 0.5) * f
    g += nappe(9, 14) + nappe(40, 16) + nappe(150, 20) - 58 * np.clip(joint, 0, 1) + 10 * np.clip(-joint, 0, 1)
    g += 128 - g.mean(); return (np.clip(g, 0, 255) // 6 * 6 + 2).astype(np.uint8).tobytes()


def ogive(w, z0, zs, za, n=4):
    """Contour ouvert (s, z) d'une baie en arc brisé, du pied gauche au pied droit ; naissance `zs`, pointe `za`."""
    h, r = w / 2, za - zs; R = (h * h + r * r) / (2 * h); t = math.asin(min(1.0, r / R)) if R >= h else math.pi - math.asin(min(1.0, r / R))
    g = [(-h + R * (1 - math.cos(t * i / n)), zs + R * math.sin(t * i / n)) for i in range(n + 1)]; g[-1] = (0.0, za)
    return [(-h, z0)] + g + [(-s, z) for s, z in g[-2::-1]] + [(h, z0)]


class Taille(Repere):
    """Repère de la cathédrale : les murs droits face à l'ouest ou au sud y sont coupés le long des ombres portées des saillies (`porter`), chaque morceau
    prend son plein soleil ou son ombre. Sans cela une grande face n'a qu'un ton, et le contrefort posé dessus paraît plat."""
    TOUJOURS = type('Ombre', (), {'a_l_ombre': staticmethod(lambda *_: True)})()

    def __init__(self, cible, x, y, rot, soleil): super().__init__(cible, x, y, rot); self.L, self.portees = soleil, []

    def porter(self, axe, plan, s0, s1, z0, z1, avant):
        """Ombre, sur le plan `axe` = `plan` (0 : u, 1 : v), de la boîte (s0..s1, z0..z1) qui en sort jusqu'à `avant`."""
        t = (avant - plan) / self.L[axe]; ds, dz = -t * self.L[1 - axe], -t * self.L[2]
        if t > 0: self.portees.append((axe, plan, enveloppe([(s + a, z + b) for s in (s0, s1) for z in (z0, z1) for a, b in ((0, 0), (ds, dz))])))

    def plan(self, pts, c, vers=None, k=1.0, i=0):
        for j in range(i, len(self.portees)):
            axe, p, Q = self.portees[j]
            if any(abs(q[axe] - p) > 0.02 for q in pts): continue
            dehors, reste = [], [(q[1 - axe], q[2]) for q in pts]; P = lambda f: [(p, s, z) if axe == 0 else (s, p, z) for s, z in f]
            for a, b in zip(Q, Q[1:] + Q[:1]):
                f, reste = couper(reste, a, b)
                if len(f) > 2: dehors.append(f)
                if len(reste) < 3: break
            if len(reste) < 3: continue
            for f in dehors: self.plan(P(f), c, vers, k, j + 1)
            o, self.cible.o = self.cible.o, self.TOUJOURS; super().plan(P(reste), c, vers, k); self.cible.o = o; return
        super().plan(pts, c, vers, k)


def enveloppe(P):
    """Enveloppe convexe, dans le sens direct."""
    P = sorted(set(P)); cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    def demi(P):
        r = []
        for p in P:
            while len(r) > 1 and cr(r[-2], r[-1], p) <= 1e-9: r.pop()
            r.append(p)
        return r[:-1]
    return demi(P) + demi(P[::-1])


def couper(P, a, b):
    """(à droite, à gauche) de la droite a → b, pour un polygone convexe ; les éclats de moins de 2 cm² tombent."""
    h = [(b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (s - a[0]) for s, z in P]; D, G = [], []
    for i, p in enumerate(P):
        j = (i + 1) % len(P); (G if h[i] >= 0 else D).append(p)
        if (h[i] >= 0) != (h[j] >= 0): t = h[i] / (h[i] - h[j]); q = (p[0] + (P[j][0] - p[0]) * t, p[1] + (P[j][1] - p[1]) * t); D.append(q); G.append(q)
    aire = lambda Q: abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(Q, Q[1:] + Q[:1]))) / 2; return [Q if len(Q) > 2 and aire(Q) > 2e-4 else [] for Q in (D, G)]


class Face:
    """Un mur droit : `s` le long du mur, `d` vers le dehors, `z` la hauteur."""
    def __init__(self, R, u, v, du, dv, nu, nv): self.R, self.o, self.t, self.n = R, (u, v), (du, dv), (nu, nv)

    def P(self, s, d, z): return self.o[0] + s * self.t[0] + d * self.n[0], self.o[1] + s * self.t[1] + d * self.n[1], z

    def _v(self, a, b, c=0.0): return a * self.t[0] + b * self.n[0], a * self.t[1] + b * self.n[1], c

    def quad(self, s0, s1, z0, z1, d, c=PIERRE, k=1.0, ps=99.0, pz=7.0):
        a, b = max(1, math.ceil((s1 - s0) / ps - 1e-6)), max(1, math.ceil((z1 - z0) / pz - 1e-6)); S = np.linspace(s0, s1, a + 1); Z = np.linspace(z0, z1, b + 1)
        for x0, x1 in zip(S, S[1:]):
            for y0, y1 in zip(Z, Z[1:]): self.R.plan([self.P(x0, d, y0), self.P(x1, d, y0), self.P(x1, d, y1), self.P(x0, d, y1)], c, self._v(0, 1), k)

    def cote(self, s, d0, d1, z0, z1, sens, c=PIERRE, k=0.92, pz=9.0):
        """Tranche du mur en `s`, tournée vers `sens`."""
        b = max(1, math.ceil((z1 - z0) / pz)); Z = np.linspace(z0, z1, b + 1)
        for y0, y1 in zip(Z, Z[1:]): self.R.plan([self.P(s, d0, y0), self.P(s, d1, y0), self.P(s, d1, y1), self.P(s, d0, y1)], c, self._v(sens, 0), k)

    def plat(self, s0, s1, d0, d1, z, sens=1, c=PIERRE, k=1.0, z1=None):
        """Dessus (`sens` 1) ou dessous d'une saillie ; `z1` : hauteur au bord `d1`, pour un glacis."""
        z1 = z if z1 is None else z1; self.R.plan([self.P(s0, d0, z), self.P(s1, d0, z), self.P(s1, d1, z1), self.P(s0, d1, z1)], c, (0, 0, sens), k)

    def bloc(self, s0, s1, d0, d1, z0, z1, f='agdhb', c=PIERRE, k=1.0, pz=7.0):
        """Saillie : a avant, g et d ses côtés, h dessus, b dessous."""
        if 'a' in f: self.quad(s0, s1, z0, z1, d1, c, k, pz=pz)
        if 'g' in f: self.cote(s0, d0, d1, z0, z1, -1, c, k * 0.96)
        if 'd' in f: self.cote(s1, d0, d1, z0, z1, 1, c, k * 0.96)
        if 'h' in f: self.plat(s0, s1, d0, d1, z1, 1, c, k)
        if 'b' in f: self.plat(s0, s1, d0, d1, z0, -1, c, k * 0.7)

    def contrefort(self, s, w, d0, etages, c=PIERRE, f='agd'):
        """Contrefort à retraites : `etages` [(d avant, z haut)] du bas vers le haut, un glacis à chaque retraite."""
        z = 0.0
        for i, (d, h) in enumerate(etages):
            self.bloc(s - w / 2, s + w / 2, d0, d, z, h, f, c, 1.0 if i else 0.97)
            d2 = etages[i + 1][0] if i + 1 < len(etages) else d0; self.plat(s - w / 2, s + w / 2, d2, d, h + (d - d2) * 0.9, 1, c, 1.0, h)
            if d - d2 > 0.25:
                for x, q in ((s - w / 2, -1), (s + w / 2, 1)): self.R.plan([self.P(x, d2, h), self.P(x, d, h), self.P(x, d2, h + (d - d2) * 0.9)], c, self._v(q, 0), 0.95)
            z = h

    def bande(self, pts, qts, dp, dq, c, vers, k):
        """Ruban entre deux contours de même nombre de points, aux profondeurs `dp` et `dq`."""
        for a, b, e, f in zip(pts, pts[1:], qts[1:], qts): self.R.plan([self.P(a[0], dp, a[1]), self.P(b[0], dp, b[1]), self.P(e[0], dq, e[1]), self.P(f[0], dq, f[1])], c, vers((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - a[0], b[1] - a[1]), k)

    def baie(self, s, w, z0, zs, za, d, ordres, fond=VERRE, c=PIERRE, n=4, k=1.0, kf=1.0):
        """Baie en arc brisé creusée dans le mur `d` : `ordres` [(rétrécissement, profondeur)] ; rend son contour extérieur, à donner à `perce`."""
        C = lambda w: [(s + x, z) for x, z in ogive(w, z0, zs, zs + (za - zs) * w / w0, n)]; w0 = w; q = exter = C(w); e = d
        for i, (r, p) in enumerate(ordres):
            self.bande(q, q, e, e - p, c, lambda x, z, ds, dz: self._v(dz, 0, -ds), k * (0.9 - 0.07 * i)); e -= p
            if r: w -= 2 * r; q2 = C(w); self.bande(q, q2, e, e, c, lambda *_: self._v(0, 1), k * (0.97 - 0.05 * i)); q = q2
        if fond is not None:
            m = (s, z0 + 0.6 * (zs - z0))
            for a, b in zip(q, q[1:] + q[:1]): self.R.plan([self.P(m[0], e, m[1]), self.P(a[0], e, a[1]), self.P(b[0], e, b[1])], fond, self._v(0, 1), kf)
        self.fond = e; return exter

    def perce(self, s0, s1, z0, z1, d, baies, c=PIERRE, k=1.0, pz=8.0):
        """Mur plein de `s0` à `s1`, ouvert aux contours `baies` (rangés de gauche à droite)."""
        x = s0
        for q in baies:
            if q[0][0] - x > 0.02: self.quad(x, q[0][0], z0, z1, d, c, k, pz=pz)
            if q[0][1] - z0 > 0.02: self.quad(q[0][0], q[-1][0], z0, q[0][1], d, c, k, pz=pz)
            for a, b in zip(q, q[1:]):
                if b[0] - a[0] > 1e-4: self.R.plan([self.P(a[0], d, a[1]), self.P(b[0], d, b[1]), self.P(b[0], d, z1), self.P(a[0], d, z1)], c, self._v(0, 1), k)
            x = q[-1][0]
        if s1 - x > 0.02: self.quad(x, s1, z0, z1, d, c, k, pz=pz)

    def fenetre(self, s, w, z0, zs, za, d, c=VERRE, k=1.0, n=3):
        """Baie plate, 6 cm devant le mur : pour ce qu'on ne voit que de loin."""
        q = [(s + x, z) for x, z in ogive(w, z0, zs, za, n)]; m = (s, z0)
        for a, b in zip(q[:-1], q[1:]):
            if a[0] != b[0] or a[0] != s: self.R.plan([self.P(m[0], d + 0.06, m[1]), self.P(a[0], d + 0.06, a[1]), self.P(b[0], d + 0.06, b[1])], c, self._v(0, 1), k)

    def disque(self, s, z, r, d, c, n=16, k=1.0):
        q = [(s + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        for i in range(1, n - 1): self.R.plan([self.P(p[0], d, p[1]) for p in (q[0], q[i], q[i + 1])], c, self._v(0, 1), k)

    def anneau(self, s, z, r0, r1, d0, d1, c, n=16, k=1.0):
        """Couronne de `r0` (au plan `d0`) à `r1` (au plan `d1`) : plate, ou en creux quand r0 = r1."""
        P = lambda r, i: (s + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n))
        for i in range(n):
            a, b, e, f = P(r0, i), P(r0, i + 1), P(r1, i + 1), P(r1, i); t = 2 * math.pi * (i + 0.5) / n
            v = self._v(0, 1) if abs(r0 - r1) > 1e-3 else self._v(-math.cos(t), 0, -math.sin(t))
            self.R.plan([self.P(a[0], d0, a[1]), self.P(b[0], d0, b[1]), self.P(e[0], d1, e[1]), self.P(f[0], d1, f[1])], c, v, k)

    def rose(self, s, z, r, d, prof, bord=0.55, n=24):
        """Ébrasement d'une rose ; rend les deux moitiés de son cercle, à donner à `mur_rose`."""
        self.anneau(s, z, r + bord, r + bord, d, d - prof * 0.4, PIERRE, n, 0.88); self.anneau(s, z, r + bord, r, d - prof * 0.4, d - prof * 0.4, PIERRE, n, 0.95); self.anneau(s, z, r, r, d - prof * 0.4, d - prof, PIERRE, n, 0.8)
        return [[(s + (r + bord) * math.cos(math.pi * (1 - g * 2 * i / n)), z + (r + bord) * math.sin(math.pi * (1 - g * 2 * i / n))) for i in range(n // 2 + 1)] for g in (1, -1)]

    def mur_rose(self, s0, s1, z0, z1, d, q, c=PIERRE, k=1.0):
        """Mur autour du cercle rendu par `rose`."""
        h, b = q; self.quad(s0, h[0][0], z0, z1, d, c, k); self.quad(h[-1][0], s1, z0, z1, d, c, k)
        for t, z in ((h, z1), (b, z0)):
            for a, e in zip(t, t[1:]): self.R.plan([self.P(a[0], d, a[1]), self.P(e[0], d, e[1]), self.P(e[0], d, z), self.P(a[0], d, z)], c, self._v(0, 1), k)

    def arcade(self, s0, s1, z0, z1, d, n, r=0.15):
        """Haute galerie : ses colonnettes ; les arcs sont de `S`."""
        p = (s1 - s0) / n; zc = z1 - 2.6
        for i in range(n + 1):
            x = s0 + p * i; e = r * (1.5 if i % 2 == 0 else 1.0); self.quad(x - e, x + e, z0, zc, d + e, PIERRE, 1.0, pz=9); self.cote(x - e, d - e, d + e, z0, zc, -1, k=0.9, pz=9); self.cote(x + e, d - e, d + e, z0, zc, 1, k=0.9, pz=9)
            self.quad(x - e * 1.5, x + e * 1.5, zc - 0.35, zc, d + e * 1.6)


class Cathedrale:
    """`M` reçoit la pierre, `V` le plomb (couleurs de sommet du lieu), `O` les occulteurs, (x, y, rot) la pose de (u, v) = (0, 0)."""
    # travées : contreforts de la nef et du chœur, au sud puis au nord (relevé)
    NEF = ([22.0, 28.0, 34.1, 39.7, 45.3, 50.8, 56.5], [22.0, 28.0, 34.0, 39.7, 45.2, 50.8, 56.5]); CHOEUR = ([86.6, 92.2, 97.8, 103.3, 108.4], [85.4, 90.6, 96.0, 101.0, 106.4])
    HAUT = 45.0; EGOUT = 33.0

    def __init__(self, M, V, O, x, y, rot):
        c, s = math.cos(rot), math.sin(rot); X, Y, Z = ZO.VERS_SOLEIL; soleil = (X * c + Y * s, Y * c - X * s, Z)
        self.M, self.V, self.O, self.pose = M, V, O, (x, y, rot); self.R, self.L = Taille(M, x, y, rot, soleil), Repere(V, x, y, rot); self.occulteurs(); self.portees(); self.S = Sculpture(soleil, lambda P: O.a_l_ombre(*self.R.p(P[:, 0], P[:, 1]), P[:, 2]))

    def batir(self): self.ouest(); [self.tour(*b) for b in ((-20.8, -6.6, -1), (5.7, 20.9, 1))]; self.flancs_ouest(); self.vaisseau(); self.transept(); self.chevet(); self.toits(); self.fleche(); self.annexes()

    def ombre(self, u0, v0, u1, v1, z0, z1, e=0.12):
        q = [self.R.p(*p) for p in ((u0 + e, v0 + e), (u1 - e, v0 + e), (u1 - e, v1 - e), (u0 + e, v1 - e))]; xs, ys = zip(*q)
        dx, dy = (max(xs) - min(xs) - (v1 - v0 - 2 * e)) / 2, (max(ys) - min(ys) - (u1 - u0 - 2 * e)) / 2; self.O.boite(min(xs) + dx, min(ys) + dy, max(xs) - dx, max(ys) - dy, z0, z1)

    def occulteurs(self):
        """Ce qui porte ombre, un peu en dedans des murs ; la face ouest s'arrête derrière ses creux : le soleil d'ouest y entre."""
        B = self.ombre; B(4.6, -20.6, 17, 20.8, 0, 35.6); B(1.2, -20.4, 4.8, 20.6, 15.8, 16.4); B(4.0, -20.6, 17, -6.8, 35, 45.4); B(4.0, 5.9, 17, 20.7, 35, 45.4)
        for a, b in ((-20.6, -6.8), (5.9, 20.7)): B(5.6, a + 0.6, 15.6, b - 0.6, 45, 67.5); B(3.9, a, 17.1, b, 64.5, 68)
        for s in (-19.8, -7.5, 6.7, 19.9): B(0, s - 1, 3.8, s + 1, 0, 16.4); B(1.1, s - 1, 3.8, s + 1, 21.2, 35)
        for g in (-1, 1):
            for u in (4.7, 15.8): a, b = sorted((g * 20.8, g * 24.4)); B(u - 1.1, a, u + 1.1, b, 0, 34)
        B(17, -24.2, 112, 23.8, 0, 10.5); B(17, -14, 111, 13.9, 10, 19.5); B(17, -8.5, 111.5, 7.7, 18, 34); B(17, -5, 109, 4.5, 34, 38.5); B(62.3, -26, 80.2, 25.5, 0, 33); B(66, -24.5, 75.5, 24.5, 33, 38.5)
        for z, r in ((10.5, 16.5), (19.5, 9.9), (34, 5.9)): B(111, -r, 111 + r, r, 0, z)
        B(111, -10, 133, 10, 0, 10.5); B(68.8, -2, 72.8, 1.4, 38, 58); B(96, -52.6, 106.4, -37, 0, 18); B(90, -45.3, 111.3, -34.3, 0, 12); B(21.5, -46.8, 41.5, -33.4, 0, 12.5)
        for s, (N, C) in ((-1, (self.NEF[0], self.CHOEUR[0])), (1, (self.NEF[1], self.CHOEUR[1]))):
            for us, h in ((N, 25), (C, 29)):
                for u in us: a, b = sorted((s * 21.0, s * 24.4)); B(u - 0.8, a, u + 0.8, b, 10, h, 0.05)

    def portees(self):
        """Ombres portées des contreforts et des corniches sur les murs plats de l'ouest et du sud (soleil d'été, 23° au sud de la face, 30,5° de haut)."""
        W, S = (lambda *a: self.R.porter(0, *a)), (lambda *a: self.R.porter(1, *a)); TE = (-19.8, -7.5, 6.7, 19.9)
        W(0.75, -20.9, 21.0, 15.95, 16.55, -0.45); W(3.6, -20.9, 21.0, 35.3, 36.1, 0.75)
        for s in TE:
            W(0.75, s - 1.05, s + 1.05, 0, 6.4, -0.32); W(0.75, s - 1.05, s + 1.05, 6.4, 16.0, -0.22)
            for d, z0, z1 in ((0.55, 21.15, 26.0), (1.05, 26.0, 31.5), (1.45, 31.5, 35.3)): W(3.6, s - 1.05, s + 1.05, z0, z1, d)
        for a, b in ((-20.8, -6.6), (5.7, 20.9)):
            W(3.7, a, b, 66.2, 66.9, 2.85)
            for s in (a + 1.05, b - 1.05): W(3.7, s - 1.0, s + 1.0, 45, 53.5, 1.5); W(3.7, s - 1.0, s + 1.0, 53.5, 61.0, 1.95)
            S(a, 3.7, 17.0, 66.2, 66.9, a - 0.85); [S(a, u - 1.0, u + 1.0, z0, z1, a - d) for u in (4.75, 15.95) for d, z0, z1 in ((2.2, 45, 53.5), (1.75, 53.5, 61.0))]
        for u in (4.7, 15.8):
            for d, z0, z1 in ((3.9, 0, 16.0), (3.3, 16.0, 27.0), (2.4, 27.0, 36.0), (1.6, 36.0, 44.0)): S(-20.7, u - 1.15, u + 1.15, z0, z1, -20.7 - d)
        for z, d in ((15.95, 0.4), (20.6, 0.4), (35.3, 0.45), (44.6, 0.7)): S(-20.7, 0.8, 21.2, z, z + 0.6, -20.7 - d)
        for v, us in ((-24.35, self.NEF[0]), (-24.6, self.CHOEUR[0])): [S(v, u - 0.75, u + 0.75, 0, 15, v - 0.65) for u in us]; S(v, us[0], us[-1], 10.1, 10.6, v - 0.3)
        for u in (63.3, 78.7): S(-26.1, u - 1.1, u + 1.1, 0, 14, -26.8); S(-26.1, u - 1.1, u + 1.1, 14, 33.5, -26.5)
        S(-26.1, 62.2, 80.0, 32.6, 33.3, -26.55); S(-26.1, 64.4, 77.6, 13.1, 13.6, -26.45)

    def emprises(self):
        """Contours et hauteurs pour l'ombre au sol."""
        B = [(0, -24.6, 21, 24.6, 34), (0, -20.7, 21, 20.9, 45), (3.7, -20.7, 17, -6.7, 69), (3.7, 5.8, 17, 20.8, 69), (17, -24.4, 112, 24, 10.5), (17, -14, 111, 14, 20), (17, -8.4, 112, 7.7, 34), (17, -4, 110, 3.4, 40), (62.3, -26, 80, 25.6, 33), (66, -25, 76, 24.6, 39), (68, -3, 74, 2.6, 58), (70, -1.4, 72, 0.6, 80), (96, -52.6, 106.4, -37, 18), (90, -45.3, 111.2, -34.2, 12.5), (81.4, -45.2, 87, -26, 7)]
        r = [([self.R.p(*p) for p in ((a, b), (c, b), (c, d), (a, d))], h) for a, b, c, d, h in B]
        for R, h in ((24, 10.5), (14, 20), (8, 34)): r.append(([self.R.p(111 + R * math.sin(math.pi * i / 10), -0.4 - R * math.cos(math.pi * i / 10)) for i in range(11)], h))
        for g, us in ((-1, self.NEF[0]), (1, self.NEF[1]), (-1, self.CHOEUR[0]), (1, self.CHOEUR[1])): r += [([self.R.p(u + a, g * b) for a, b in ((-0.8, 21), (0.8, 21), (0.8, 24.5), (-0.8, 24.5))], 26 if u < 60 else 32) for u in us]
        return r

    # ------------------------------------------------------------------ face ouest
    def ouest(self):
        F, S = Face(self.R, 0, 0, 0, 1, -1, 0), self.S; TE = (-19.8, -7.5, 6.7, 19.9); BA = ((-13.6, 9.6, 7.4, 14.2), (-0.4, 12.0, 7.0, 15.6), (13.3, 9.4, 7.4, 13.6)); NU = -0.75
        # portails : Sainte-Anne au sud (saint Marcel au trumeau), Jugement dernier au centre (douze apôtres), Vierge au nord
        T = (('majeste', 'clef', (('livre', 'roi-a', 'vierge', 'clef'), ('epee', 'roi-b', 'vierge', 'roi-c'))), ('jugement', 'livre', (('rouleau', 'livre', 'clef', 'rouleau', 'livre', 'epee'), ('clef', 'livre', 'rouleau', 'epee', 'livre', 'rouleau'))), ('couronnement', 'vierge', (('roi-c', 'livre', 'epee', 'rouleau'), ('livre', 'rouleau', 'vierge', 'roi-a'))))
        for i, ((s, w, zs, za), (tympan, trumeau, rangs)) in enumerate(zip(BA, T)):
            S.portail(F, s, w, zs, za, NU, tympan, trumeau, rangs, dans=2.85 if w > 11 else 2.65); F.perce(TE[i] + 1.05, TE[i + 1] - 1.05, 0, 16.0, NU, [[(s + x, z) for x, z in ogive(w, 0, zs, za, 8)]], pz=99)
        S.pignon(F, 13.3, 5.0, 11.9, 15.9, NU + 0.2)      # gâble du portail de la Vierge
        for s, k in zip(TE, ('epee', 'vierge', 'roi-c', 'clef')):
            F.contrefort(s, 2.1, NU, [(0.32, 6.4), (0.22, 16.0)]); [S.quad(F, s - 0.98, s + 0.98, a, b, d, 'arcature') for a, b, d in ((2.3, 6.1, 0.38), (12.0, 15.8, 0.28))]
            F.bloc(s - 0.75, s + 0.75, 0.22, 0.85, 6.55, 6.85, 'agdhb'); S.statue(F, s, 0.3, 6.85, 3.3, k, nz=8); S.quad(F, s - 0.8, s + 0.8, 10.25, 11.75, 0.8, 'dais', a=(0, 0.667)); [S.nappe(F, np.full((2, 2), s + g * 0.8), np.array([[0.22, 0.8]] * 2), np.array([[10.25] * 2, [11.75] * 2]), 'dais', np.array([[0, 0.3]]), np.array([[0], [1]]), nor=(g, 0, 0)) for g in (-1, 1)]; F.plat(s - 0.8, s + 0.8, 0.22, 0.8, 11.7, 1)
        # galerie des rois : vingt-huit statues derrière leurs arcs tréflés ; le plafond et l'arc leur portent ombre par le haut
        A, Z = -20.9, 21.0; p = (Z - A - 0.6) / 28; F.bloc(A, Z, NU, 0.45, 15.95, 16.55, 'gdb'); S.suite(F, A, Z, 15.95, 16.55, 0.45, 'frise', 3.6); F.quad(A, Z, 16.55, 20.6, -1.35, PIERRE, 0.42, ps=7); F.plat(A, Z, -1.35, 0.25, 20.6, -1, k=0.6); F.plat(A, Z, -1.35, 0.4, 16.55, 1)
        for i in range(29): x = A + 0.3 + p * i; F.bloc(x - 0.12, x + 0.12, -0.2, 0.12, 16.55, 19.7, 'agd'); F.quad(x - 0.24, x + 0.24, 19.35, 19.7, 0.17)
        for i in range(28):
            x = A + 0.3 + p * (i + 0.5); h = (3.5, 3.6, 3.42)[i % 3]; z = np.linspace(0, 1, 7)[:, None]; S.statue(F, x, -0.95, 16.5, h, ('roi-a', 'roi-b', 'roi-c', 'roi-b', 'roi-a')[i * 3 % 5], w=1.12, nz=6, relief=1.3, angle=(0.16, -0.12, 0, 0.1, -0.18)[i % 5], ao=0.95 - 0.3 * z ** 3, vis=np.clip((19.95 - 16.5 - h * z) / 0.4, 0, 1), ton=((1, 1, 1), (0.94, 0.94, 0.95), (1.05, 1.04, 1.02))[i * 7 % 3])
            S.quad(F, x - p / 2, x + p / 2, 19.5, 20.62, 0.2, 'arc-roi')
        F.bloc(A, Z, -1.35, 0.45, 20.6, 21.15, 'agdbh'); S.suite(F, A, Z, 21.15, 22.7, 0.25, 'claire-voie', 2.6)
        # galerie de la Vierge : elle entre deux anges devant la rose, Adam et Ève devant les baies
        for s, z, h, k in ((-0.4, 21.6, 3.9, 'vierge'), (-2.2, 21.4, 3.1, 'livre'), (1.4, 21.4, 3.1, 'rouleau'), (-13.6, 21.4, 3.3, 'rouleau'), (13.3, 21.4, 3.3, 'livre')): S.statue(F, s, -0.5, z, h, k, nz=8); F.bloc(s - 0.45, s + 0.45, -1.1, -0.1, 21.15, z + 0.05, 'agdh')
        # étage de la rose, haute galerie : le mur est 3 m en arrière
        NR = -3.6; q = F.rose(-0.4, 27.7, 4.75, NR, 1.1); F.mur_rose(TE[1] + 1.05, TE[2] - 1.05, 21.15, 35.3, NR, q); S.rose(F, -0.4, 27.7, 4.85, NR - 0.75, NR - 1.05)
        q = [(-0.4 + x, z) for x, z in ogive(12.0, 21.2, 28.0, 34.6, 6)]; p = [(-0.4 + x, z) for x, z in ogive(11.0, 21.2, 28.0, 34.0, 6)]; F.bande(q, p, NR + 0.28, NR + 0.28, PIERRE, lambda *_: F._v(0, 1), 1.03); F.bande(q, q, NR, NR + 0.28, PIERRE, lambda x, z, ds, dz: F._v(-dz, 0, ds), 0.95)
        for s in (-13.6, 13.3):
            t = [F.baie(s + e, 3.5, 21.3, 26.2, 29.0, NR, [(0.32, 0.35), (0.32, 0.35), (0, 0.5)], None, n=3) for e in (-2.15, 2.15)]; a, b = (TE[0], TE[1]) if s < 0 else (TE[2], TE[3]); F.perce(a + 1.05, b - 1.05, 21.15, 35.3, NR, t); [S.baie(F, s + e, 2.24, 21.3, 26.2, 28.0, NR - 0.88, NR - 1.15) for e in (-2.15, 2.15)]
            for e in (-2.15, 2.15): S.ruban(F, cintre(s + e, 1.75, 26.2, 29.0, 4), cintre(s + e, 2.1, 26.2, 29.0 + 0.56, 4), NR + 0.12, NR + 0.12, 'crochets', 4, long='a', nor=(0, 1, 0))
            F.disque(s, 30.95, 1.45, NR + 0.05, NOIR, 12); S.rose(F, s, 30.95, 1.6, NR + 0.14, NR + 0.08, n=12); q = [(s + x, z) for x, z in ogive(9.3, 24.5, 26.6, 33.4, 5)]; p = [(s + x, z) for x, z in ogive(8.6, 24.5, 26.6, 33.0, 5)]; F.bande(q, p, NR + 0.22, NR + 0.22, PIERRE, lambda *_: F._v(0, 1), 1.03); F.bande(q, q, NR, NR + 0.22, PIERRE, lambda x, z, ds, dz: F._v(-dz, 0, ds), 0.95)
        for s in TE:
            for d0, z0, z1 in ((-0.55, 21.15, 26.0), (-1.05, 26.0, 31.5), (-1.45, 31.5, 35.3)): F.bloc(s - 1.05, s + 1.05, NR, d0, z0, z1, 'agd')
            for d, z0, z1 in ((-0.55, 22.4, 25.8), (-1.05, 28.0, 31.3), (-1.45, 32.0, 35.1)): S.quad(F, s - 0.95, s + 0.95, z0, z1, d + 0.06, 'arcature')
            F.R.plan([F.P(s - 1.05, -0.55, 26.0), F.P(s + 1.05, -0.55, 26.0), F.P(s, -1.05, 28.1)], PIERRE, F._v(0, 1, 0.4)); F.plat(s - 1.05, s + 1.05, -1.45, -1.05, 31.9, 1, z1=31.5)
        F.bloc(A, Z, NR, -0.75, 35.3, 36.1, 'gdb'); S.suite(F, A, Z, 35.3, 36.1, -0.75, 'frise', 4.6)
        for s in TE: F.bloc(s - 1.0, s + 1.0, NR, -1.15, 36.1, 44.6, 'agd', k=0.98, pz=9); [S.quad(F, s - 0.92, s + 0.92, a, b, -1.08, 'arcature') for a, b in ((36.4, 40.4), (40.5, 44.5))]
        for i, n in enumerate((8, 10, 8)):
            a, b = TE[i] + 1.0, TE[i + 1] - 1.0; F.arcade(a, b, 36.1, 44.6, -1.6, n); S.suite(F, a, b, 41.3, 44.62, -1.42, 'claire-voie', 2 * (b - a) / n, a=(0, 0.5))
            if i != 1: F.quad(a, b, 36.1, 44.6, NR - 0.2, PIERRE, 0.62); m = (a + b) / 2; [S.baie(F, m + e, 1.5, 37.0, 41.0, 42.6, NR + 0.1, NR, plat=True) for e in (-2.4, 2.4)]
        F.bloc(A, Z, -3.0, -0.55, 44.6, 45.2, 'gdb'); S.suite(F, A, Z, 44.6, 45.2, -0.55, 'frise', 3.6); S.suite(F, A, Z, 45.2, 46.6, -0.65, 'claire-voie', 2.4)
        for s in TE: S.bete(F, s, -0.6, 44.75, 1.9); [S.chimere(F, s + e, -0.85, 46.55, 1.5) for e in (-0.7, 0.7)]

    # ------------------------------------------------------------------ tours
    def tour(self, v0, v1, g):
        """Beffroi : deux hautes baies jumelles par face, abat-son, archivoltes à crochets, contreforts d'angle, corniche et parapet à pans."""
        S = self.S; u0, u1 = 3.7, 17.0; L = (Face(self.R, u0, 0, 0, 1, -1, 0), v0, v1), (Face(self.R, u1, 0, 0, 1, 1, 0), v0, v1), (Face(self.R, 0, v0, 1, 0, 0, -1), u0, u1), (Face(self.R, 0, v1, 1, 0, 0, 1), u0, u1)
        for i, (F, a, b) in enumerate(L):
            m = (a + b) / 2; z0 = (45.2, 33.5, 45.0 if g < 0 else 36.1, 45.0 if g > 0 else 36.1)[i]; t = []
            for e in (-2.3, 2.3):
                t.append(F.baie(m + e, 4.15, 46.4, 57.8, 63.6, 0, [(0.5, 0.6), (0, 1.1)], NOIR, n=4)); f = F.fond; [S.quad(F, m + e - 1.6, m + e + 1.6, z, z + 2.65, f + 0.06, 'abat-son', ao=(0.62, 0.55), vis=0.35) for z in (46.5, 49.15, 51.8, 54.45, 57.1)]
                S.ruban(F, cintre(m + e, 2.075, 57.8, 63.6, 4), cintre(m + e, 2.5, 57.8, 63.6 + 1.1, 4), 0.12, 0.12, 'crochets', 2, long='a', nor=(0, 1, 0))
                for q in (-1, 1): S.quad(F, *sorted((m + e + q * 2.075, m + e + q * 1.575)), 46.4, 57.9, -0.5, 'colonnes', a=(0, 0.5), nz=2)
            F.perce(a, b, z0, 65.4, 0, t, pz=10)
            S.suite(F, a + 2.1, b - 2.1, 65.2, 66.2, 0.3, 'frise', 4.4); S.suite(F, a + 1.65, b - 1.65, 66.9, 69.1, 0.75, 'claire-voie', 3.2)
            for s in (a + 1.05, b - 1.05):
                F.bloc(s - 1.0, s + 1.0, 0, 2.2, 45, 53.5, 'agd'); F.bloc(s - 1.0, s + 1.0, 0, 1.75, 53.5, 61.0, 'agd'); F.plat(s - 1.0, s + 1.0, 1.75, 2.2, 54.0, 1, z1=53.5)
                for x, q in ((s - 1.0, -1), (s + 1.0, 1)):
                    F.R.plan([F.P(x, 0, 61.0), F.P(x, 1.75, 61.0), F.P(s, 0.5, 64.2), F.P(s, 0, 64.2)], PIERRE, F._v(q, 0, 0.6), 0.97)
                    for d, y0, y1 in ((2.2, 46.7, 53.3), (1.75, 54.2, 61.0)): S.arete(F, x, d, x, d, y0, y1, 2, (q, 0))
                F.R.plan([F.P(s - 1.0, 1.75, 61.0), F.P(s + 1.0, 1.75, 61.0), F.P(s, 0.5, 64.2)], PIERRE, F._v(0, 1, 0.3)); [S.quad(F, s - 0.92, s + 0.92, y, y + 3.6, d, 'arcature') for y, d in ((46.0, 2.26), (49.7, 2.26), (57.2, 1.81))]
        for e, z0, z1 in ((0.25, 65.2, 66.2), (0.85, 66.2, 66.9), (0.3, 66.9, 69.0)): self.pans(u0 - e, v0 - e, u1 + e, v1 + e, 2.3, z0, z1, e > 0.8, k=1.0 if z0 < 66.9 else 0.5)
        x, y = 14.6, (v0 + 2.0 if g < 0 else v1 - 2.0); self.R.prisme(x, y, 1.15, 1.1, 68.5, 71.2, 8, PIERRE); self.R.prisme(x, y, 1.35, 0.0, 71.2, 74.4, 8, PIERRE)

    def pans(self, u0, v0, u1, v1, ch, z0, z1, dessous=False, c=PIERRE, k=1.0):
        """Anneau à angles coupés de `ch` mètres."""
        q = [(u0 + ch, v0), (u1 - ch, v0), (u1, v0 + ch), (u1, v1 - ch), (u1 - ch, v1), (u0 + ch, v1), (u0, v1 - ch), (u0, v0 + ch)]; m = ((u0 + u1) / 2, (v0 + v1) / 2)
        for a, b in zip(q, q[1:] + q[:1]):
            n = (b[1] - a[1], a[0] - b[0]); self.R.plan([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], c, (*n, 0), k)
            if dessous: l = math.hypot(*n); i = [(p[0] - n[0] / l * 0.7, p[1] - n[1] / l * 0.7) for p in (a, b)]; self.R.plan([(*a, z0), (*b, z0), (*i[1], z0), (*i[0], z0)], c, (0, 0, -1), k * 0.7)

    def flancs_ouest(self):
        """Côtés sud et nord du massif des tours : contreforts, tourelle d'escalier à pans, une baie, les cordons de la façade."""
        for g, v in ((-1, -20.7), (1, 20.9)):
            F, S = Face(self.R, 0, v, 1, 0, 0, g), self.S; t = F.baie(7.0, 2.6, 23.5, 30.0, 32.6, 0, [(0.3, 0.4), (0, 0.6)], None, n=3); S.baie(F, 7.0, 2.02, 23.5, 30.0, 32.02, -0.62, -0.95); F.perce(0.8, 21.2, 0, 45, 0, [t], k=0.98)
            for u in (4.7, 15.8): F.contrefort(u, 2.3, 0, [(3.9, 16.0), (3.3, 27.0), (2.4, 36.0), (1.6, 44.0)]); [S.quad(F, u - 1.05, u + 1.05, a, b, d + 0.06, 'arcature') for a, b, d in ((8.0, 12.0, 3.9), (12.0, 16.0, 3.9), (22.6, 26.8, 3.3), (31.8, 35.8, 2.4))]; S.bete(F, u, 1.5, 44.6, 1.9)
            q = [(8.0, 0), (8.0, 1.6), (9.5, 3.0), (11.7, 3.0), (13.3, 1.6), (13.3, 0)]
            for a, b in zip(q, q[1:]):
                n = (-(b[1] - a[1]), b[0] - a[0]); [F.R.plan([F.P(*a, z0), F.P(*b, z0), F.P(*b, z1), F.P(*a, z1)], PIERRE, F._v(*n), 0.97) for z0, z1 in ((0, 11), (11, 22), (22, 33))]; F.R.plan([F.P(*a, 33), F.P(*b, 33), F.P(10.6, 0.8, 39)], PIERRE, F._v(*n, 0.4))
            for z0, z1, d in ((15.95, 16.55, 0.4), (20.6, 21.15, 0.4), (35.3, 36.1, 0.45), (44.6, 45.2, 0.7)): F.bloc(0.8, 21.2, 0, d, z0, z1, 'ab')
            S.suite(F, 0.8, 21.2, 45.2, 46.6, 0.5, 'claire-voie', 2.4); [S.chimere(F, u, 0.35, 46.55, 1.5) for u in (4.7, 15.8)]
        F = Face(self.R, 21.2, 0, 0, 1, 1, 0)
        for a, b in ((-20.7, -8.6), (7.7, 20.9)): F.quad(a, b, 10.5, 45, 0, k=0.95); self.S.suite(F, a, b, 45.2, 46.6, 0.1, 'claire-voie', 2.4)

    # ------------------------------------------------------------------ nef, chœur
    def arc(self, u, v0, v1, z0, z1, ep=0.6, dv=None):
        """Arc-boutant : du mur du haut vaisseau (`v0`, dessus à `z0`) à sa culée (`v1`, `z1`), l'intrados en quart de cercle. `dv` : direction (chevet)."""
        n = 4; t = [i / n for i in range(n + 1)]; H = [z0 + (z1 - z0) * q for q in t]; B = [z0 - 1.5 + (z1 - 3.6 - (z0 - 1.5)) * (1 - math.sqrt(max(0.0, 1 - q * q))) for q in t]
        a, b = dv or (0.0, 1.0); P = lambda q, e, z: (u + a * (v0 + (v1 - v0) * q) - b * e if dv else u + e, (b * (v0 + (v1 - v0) * q) + a * e + (-0.3 if dv else 0)) if dv else v0 + (v1 - v0) * q, z)
        for i in range(n):
            for e in (-1, 1):
                w = P(0, e, 0); o = P(0, 0, 0); self.R.plan([P(t[i], e * ep / 2, B[i]), P(t[i + 1], e * ep / 2, B[i + 1]), P(t[i + 1], e * ep / 2, H[i + 1]), P(t[i], e * ep / 2, H[i])], PIERRE, (w[0] - o[0], w[1] - o[1], 0), 0.98)
            self.R.plan([P(t[i], -ep / 2, B[i]), P(t[i], ep / 2, B[i]), P(t[i + 1], ep / 2, B[i + 1]), P(t[i + 1], -ep / 2, B[i + 1])], PIERRE, (0, 0, -1), 0.8)
        self.R.plan([P(0, -ep / 2, z0), P(0, ep / 2, z0), P(1, ep / 2, z1), P(1, -ep / 2, z1)], PIERRE, (0, 0, 1))

    def culee(self, F, s, w, d0, d1, z1, fleche):
        """Culée : pile large, retraite aux deux tiers, pinacle."""
        zm = z1 * 0.62; F.bloc(s - w / 2, s + w / 2, d0, d1, 0, zm, 'agd', pz=11); F.bloc(s - w / 2, s + w / 2, d0, d1 - 0.8, zm, z1, 'agd', pz=11); F.plat(s - w / 2, s + w / 2, d1 - 0.8, d1, zm + 0.8, 1, z1=zm)
        m = (d0 + d1 - 0.8) / 2; h = (d1 - 0.8 - d0) / 2; e = [(s - w / 2, d0), (s + w / 2, d0), (s + w / 2, d1 - 0.8), (s - w / 2, d1 - 0.8)]
        for a, b in zip(e, e[1:] + e[:1]): F.R.plan([F.P(*a, z1), F.P(*b, z1), F.P(s, m + h * 0.3, z1 + fleche)], PIERRE, F._v((a[0] + b[0]) / 2 - s, (a[1] + b[1]) / 2 - m, 0.5))
        F.bloc(s - w / 2 - 0.12, s + w / 2 + 0.12, d0, d1 - 0.65, z1 - 0.35, z1, 'agd'); S = self.S; [S.quad(F, s - w / 2 + 0.05, s + w / 2 - 0.05, a, b, d1 - 0.74, 'arcature') for a, b in ((zm + 1.4, zm + 4.4), (z1 - 3.5, z1 - 0.45))]
        for g in (-1, 1): S.arete(F, s + g * w / 2, d1 - 0.8, s, m + h * 0.3, z1, z1 + fleche, 2, (g, 0))

    def vaisseau(self):
        """Nef et chœur : chapelles (10,5 m), tribunes (19,5 m), haut vaisseau (33 m), et leurs arcs-boutants."""
        for g, cote in ((-1, 0), (1, 1)):
            for us, u0, u1, v1, zc, zp in ((self.NEF[cote], 21.2, 62.3, (24.35, 24.1)[cote], 25.0, 4.0), (self.CHOEUR[cote], 79.7, 111.0, (24.6, 23.6)[cote], 29.0, 5.5)):
                F, S = Face(self.R, 0, 0, 1, 0, 0, g), self.S; T = [u0, *us, u1]; vt, vh = (14.1, 13.9)[cote], (8.55, 7.65)[cote]; trous = []
                for a, b in zip(T, T[1:]):
                    if b - a < 3.0: continue
                    m = (a + b) / 2; w = min(3.4, b - a - 1.9)
                    trous.append(F.baie(m, w, 2.6, 6.6, 9.4, v1, [(0, 0.7)], None, n=3)); S.baie(F, m, w + 0.04, 2.6, 6.6, 9.45, v1 - 0.32, v1 - 0.66); S.baie(F, m, w * 0.66, 13.2, 16.0, 17.9, vt + 0.16, vt + 0.07, plat=True); S.baie(F, m, w * 1.05, 23.0, 28.6, 31.8, vh + 0.2, vh + 0.07, plat=True); S.pignon(F, m, w * 0.62, 7.6, 12.6, v1 + 0.34)
                F.perce(u0, u1, 0, 10.5, v1, trous, pz=11); F.bloc(u0, u1, v1, v1 + 0.3, 10.1, 10.6, 'ab'); S.suite(F, u0, u1, 10.6, 11.8, v1 + 0.1, 'claire-voie', 2.4)
                F.quad(u0, u1, 11.5, 19.5, vt, ps=12, k=0.97); F.bloc(u0, u1, vt, vt + 0.35, 19.1, 19.7, 'ab'); F.quad(u0, u1, 21.8, 33.0, vh, ps=12); F.bloc(u0, u1, vh, vh + 0.45, 32.5, 33.2, 'ab'); S.suite(F, u0, u1, 33.2, 34.4, vh + 0.3, 'claire-voie', 2.4)
                for a, b, za, zb in ((v1, vt, 10.7, 12.4), (vt, vh, 19.6, 22.6)): self.L.plan([(u0, g * a, za), (u1, g * a, za), (u1, g * b, zb), (u0, g * b, zb)], PLOMB, (0, 0, 1))
                for u in us: self.culee(F, u, 1.5, 21.1, v1 + 0.65, zc, zp); S.bete(F, u, v1 + 0.5, zc * 0.62 - 0.6, 2.0); self.arc(u, g * vh, g * 21.4, 31.0, 20.5 if zc < 28 else 22.5)

    # ------------------------------------------------------------------ transept
    def transept(self):
        for g, v in ((-1, -26.1), (1, 25.7)):
            F, S = Face(self.R, 0, v, 1, 0, 0, g), self.S; m = 71.0; rangs = (('clef', 'livre', 'epee'), ('rouleau', 'livre', 'clef')) if g < 0 else ((), ())      # le portail nord n'a gardé que la Vierge du trumeau
            S.portail(F, m, 6.4, 6.2, 10.6, 0, 'majeste' if g < 0 else 'couronnement', 'livre' if g < 0 else 'vierge', rangs, ordres=3, dep=0.42, dans=2.0, zl=4.6, z1=1.8, vantail=2); F.perce(64.4, 77.6, 0, 13.6, 0, [[(m + x, z) for x, z in ogive(6.4, 0, 6.2, 10.6, 8)]])
            # grande verrière de 19 m : la claire-voie sous la rose de 13,10 m, large comme le mur entre les contreforts
            F.bloc(64.4, 77.6, 0, 0.35, 13.1, 13.6, 'ab'); F.plat(64.4, 77.6, -0.55, 0, 19.3, -1); [F.cote(64.4 if q > 0 else 77.6, -0.55, 0, 13.6, 19.3, q) for q in (-1, 1)]; S.verre(F, 64.4, 77.6, 13.6, 19.3, -0.5); [S.quad(F, 64.4 + 1.65 * i, 66.05 + 1.65 * i, 13.6, 19.3, -0.2, 'lancette') for i in range(8)]
            c = F.rose(m, 25.88, 6.13, 0, 0.9, 0.42, 32); F.mur_rose(64.4, 77.6, 19.3, 33.0, 0, c); S.rose(F, m, 25.88, 6.2, -0.5, -0.85, 'rose-t', 32); F.bloc(62.2, 80.0, 0, 0.45, 32.6, 33.3, 'ab'); S.suite(F, 64.4, 77.6, 33.3, 34.5, 0.3, 'claire-voie', 2.4)
            S.pignon(F, m, 4.2, 9.6, 14.6, 0.4); F.R.plan([F.P(63.4, -1.4, 33), F.P(78.7, -1.4, 33), F.P(m, -1.4, 45.6)], PIERRE, F._v(0, 1)); S.pignon(F, m, 7.7, 33.0, 45.6, -1.3); F.disque(m, 38.2, 1.9, -1.35, NOIR, 12); S.rose(F, m, 38.2, 2.1, -1.2, -1.3, n=12)
            for s in (63.3, 78.7): F.contrefort(s, 2.2, -2.2, [(0.7, 14.0), (0.45, 24.0), (0.2, 33.5)]); u, w = s, v - g * 0.6; self.R.prisme(u, w, 1.5, 1.3, 33.3, 36.6, 8, PIERRE); self.R.prisme(u, w, 1.6, 0.0, 36.6, 42.5, 8, PIERRE)
            for u, n in ((62.2, -1), (80.0, 1)):                                   # côtés du bras, au-dessus des chapelles
                E = Face(self.R, u, 0, 0, 1, n, 0); a, b = sorted((g * 8.0, g * 25.6)); E.quad(a, b, 11, 33, 0, k=0.96, ps=9); S.suite(E, a, b, 33.2, 34.4, 0.2, 'claire-voie', 2.4); [S.baie(E, g * q, 2.8, 23.0, 28.6, 31.6, 0.2, 0.07, plat=True) for q in (11.4, 16.8)]; S.baie(E, g * 18.5, 2.1, 13.2, 16.0, 17.9, 0.16, 0.07, plat=True)

    # ------------------------------------------------------------------ chevet
    def chevet(self):
        """Demi-rond : chapelles, tribunes, haut vaisseau, quatre grands arcs rayonnants (relevé)."""
        cu, cv, S = 111.0, -0.4, self.S
        for r, n, z0, z1, baie, rb, zb in ((24.0, 11, 0, 10.5, (3.2, 2.6, 6.6, 9.4), 14.0, 12.4), (14.0, 9, 11.5, 19.5, (1.9, 13.4, 16.2, 17.9), 8.1, 22.6), (8.1, 7, 21.8, 33.0, (2.3, 23.4, 29.0, 31.7), 0, 0)):
            p = [(cu + r * math.sin(math.pi * i / n), cv - r * math.cos(math.pi * i / n)) for i in range(n + 1)]
            for i, (a, b) in enumerate(zip(p, p[1:])):
                l = math.dist(a, b); t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); F = Face(self.R, *a, *t, t[1], -t[0]); w, *z = baie
                if r > 20: F.perce(0, l, z0, z1, 0, [F.baie(l / 2, w, *z, 0, [(0, 0.7)], None, n=3)]); S.baie(F, l / 2, w + 0.04, z[0], z[1], z[2] + 0.05, -0.32, -0.66); F.bloc(-0.55, 0.55, 0, 0.75, 0, 11.6, 'agdh') if i else None; F.R.plan([F.P(l / 2 - 2.4, 0.08, 9.3), F.P(l / 2 + 2.4, 0.08, 9.3), F.P(l / 2, 0.08, 13.0)], PIERRE, F._v(0, 1)); S.pignon(F, l / 2, 2.4, 9.3, 13.0, 0.12)
                else: F.quad(0, l, z0, z1, 0); S.baie(F, l / 2, w * 1.08, *z, 0.2, 0.07, plat=True)
                F.bloc(0, l, 0, 0.35, z1 - 0.4, z1 + 0.15, 'ab'); S.suite(F, 0, l, z1 + 0.15, z1 + 1.3, 0.15, 'claire-voie', 2.4) if r != 14.0 else None
                if rb: q = [(cu + rb * math.sin(math.pi * k / n), cv - rb * math.cos(math.pi * k / n)) for k in (i, i + 1)]; self.L.plan([(*a, z1 + 0.2), (*b, z1 + 0.2), (*q[1], zb), (*q[0], zb)], PLOMB, (0, 0, 1))
        for ang in (-62, -19.4, 26, 66):
            t = math.radians(ang); d = (math.cos(t), math.sin(t)); F = Face(self.R, cu, cv, -d[1], d[0], *d); self.culee(F, 0, 1.6, 20.4, 24.9, 29.0, 5.5); S.bete(F, 0, 24.75, 17.4, 2.0); self.arc(cu, 7.8, 20.8, 31.0, 22.5, dv=d)

    # ------------------------------------------------------------------ plomb
    def toits(self):
        """Grand comble de plomb, faîte à 45 m (relevé) : longs pans coupés par travée pour l'ombre, joints debout en léger relief de ton."""
        L, za, zb = self.L, 33.4, self.HAUT
        def pan(a, b, c, d, n, vers):
            for i in range(n): m = lambda p, q, t: tuple(p[j] + (q[j] - p[j]) * t for j in range(3)); L.plan([m(a, b, i / n), m(a, b, (i + 1) / n), m(d, c, (i + 1) / n), m(d, c, i / n)], PLOMB, vers, (1.0, 0.94, 1.04, 0.97)[i % 4])
        for g, v in ((-1, -8.2), (1, 7.4)):
            pan((17.6, v, za), (110.5, v, za), (110.5, -0.4, zb), (17.6, -0.4, zb), 23, (0, g, 0.6)); w = (-25.0, 24.6)[g > 0]
            for n, u in ((-1, 63.0), (1, 79.2)): pan((u, g * 6, za), (u, w, za), (71.0, w, zb), (71.0, g * 6, zb), 5, (n, 0, 0.6))
        n = 7; p = [(110.5 + 8.2 * math.sin(math.pi * i / n), -0.4 - 7.8 * math.cos(math.pi * i / n), za) for i in range(n + 1)]
        for a, b in zip(p, p[1:]): L.plan([a, b, (110.5, -0.4, zb)], PLOMB, (b[1] - a[1], a[0] - b[0], 5))
        F = Face(self.R, 17.6, 0, 0, 1, -1, 0); F.R.plan([F.P(-8.2, 0, 33), F.P(7.4, 0, 33), F.P(-0.4, 0, 45.8)], PIERRE, F._v(0, 1)); F.quad(-8.2, 7.4, 20, 33, 0)

    def fleche(self):
        """La flèche refaite : deux étages ajourés à huit pans, gâbles et pinacles, puis l'aiguille ; 96 m avec le coq (relevé)."""
        L, x, y, r8 = self.L, 71.0, -0.4, math.pi / 8; P = lambda r, z0, z1, r1=None, c=FLECHE, n=8: L.prisme(x, y, r, r if r1 is None else r1, z0, z1, n, c, False, r8)
        P(4.0, 40.0, 46.2, 3.2); P(3.3, 46.2, 46.8); P(2.55, 46.8, 58.6)
        for z0, z1, r, w in ((47.4, 52.2, 2.62, 1.25), (53.6, 58.0, 2.62, 1.2)):      # vides sombres des deux étages
            for i in range(8): t = math.pi / 4 * i; F = Face(L, x, y, -math.sin(t), math.cos(t), math.cos(t), math.sin(t)); F.fenetre(0, w, z0, z1 - 1.3, z1, r * math.cos(r8) - 0.02, (30, 31, 33), n=2); self.S.baie_vide(F, 0, w * 1.12, z0 - 0.1, z1 + 0.12, r * math.cos(r8) + 0.12, TON_PLOMB)
        P(2.95, 52.5, 53.3); P(2.9, 58.6, 59.3)
        for i in range(8):
            t = math.pi / 4 * i; F = Face(L, x, y, -math.sin(t), math.cos(t), math.cos(t), math.sin(t)); L.plan([F.P(-1.05, 2.6, 59.3), F.P(1.05, 2.6, 59.3), F.P(0, 1.9, 62.8)], FLECHE, F._v(0, 1, 0.2)); self.S.pignon(F, 0, 1.05, 59.3, 62.6, 2.62, TON_PLOMB); self.S.quad(F, -1.1, 1.1, 46.5, 47.5, 3.05, 'claire-voie', a=(0, 0.5), ton=TON_PLOMB); q = t + r8; a, b = x + 2.85 * math.cos(q), y + 2.85 * math.sin(q); L.prisme(a, b, 0.34, 0.0, 58.6, 65.0, 4, FLECHE); L.prisme(a, b, 0.3, 0.3, 46.8, 58.6, 4, FLECHE)
        P(2.15, 59.3, 90.5, 0.16)
        for i in range(8): t = math.pi / 4 * i + r8; c, s = math.cos(t), math.sin(t); [self.S.arete(Face(L, x, y, c, s, -s * g, c * g), 2.1, 0, 0.16, 0, 59.6, 90.0, 5, (1, 0), 0.42, TON_PLOMB) for g in (-1, 1)]
        # les seize statues de cuivre, sur les quatre noues : trois apôtres et le symbole d'un évangéliste (article cité dans docs/details-notredame.md)
        for i in range(4):
            t = math.pi / 4 + math.pi / 2 * i; F = Face(L, x, y, -math.sin(t), math.cos(t), math.cos(t), math.sin(t))
            for k, nom in zip((3.3, 4.6, 5.9, 7.2), ('livre', 'clef', 'epee', 'rouleau')): self.S.statue(F, 0, k * 1.414 - 0.1, 45.0 - 1.47 * k - 0.35, 3.4, nom, nx=2, nz=4, ton=CUIVRE); L.bloc(x + k * math.cos(t) * 1.414 - 0.5, y + k * math.sin(t) * 1.414 - 0.5, x + k * math.cos(t) * 1.414 + 0.5, y + k * math.sin(t) * 1.414 + 0.5, 45.0 - 1.47 * k - 1.2, 45.0 - 1.47 * k - 0.1, PLOMB)
        L.prisme(x, y, 0.16, 0.05, 90.5, 95.0, 4, FLECHE); L.bloc(x - 0.07, y - 0.75, x + 0.07, y + 0.75, 93.2, 93.4, FLECHE); L.prisme(x, y, 0.28, 0.0, 95.0, 96.0, 4, (176, 142, 62))

    # ------------------------------------------------------------------ sacristie, presbytère
    def annexes(self):
        """Sacristie au sud du chœur : volumes simples du relevé, percés plats ; hauteurs du relevé."""
        def corps(u0, v0, u1, v1, h, toit, pas, baie, c=PIERRE, couv=PLOMB):
            for F, a, b in ((Face(self.R, 0, v0, 1, 0, 0, -1), u0, u1), (Face(self.R, 0, v1, 1, 0, 0, 1), u0, u1), (Face(self.R, u0, 0, 0, 1, -1, 0), v0, v1), (Face(self.R, u1, 0, 0, 1, 1, 0), v0, v1)):
                F.quad(a, b, 0, h, 0, c, ps=8); F.bloc(a, b, 0, 0.3, h - 0.4, h, 'ab', c); n = max(1, round((b - a) / pas))
                for i in range(n):
                    for w, *z in baie: self.S.baie(F, a + (b - a) * (i + 0.5) / n, w, *z, 0.14, 0.07, plat=True)
            e = min(u1 - u0, v1 - v0) / 2; q = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]; A, B = ((u0 + e, (v0 + v1) / 2), (u1 - e, (v0 + v1) / 2)) if u1 - u0 > v1 - v0 else (((u0 + u1) / 2, v0 + e), ((u0 + u1) / 2, v1 - e)); H = (A, A, B, B) if u1 - u0 <= v1 - v0 else (A, B, B, A)
            for i in range(4): a, b, m, k = q[i], q[(i + 1) % 4], H[(i + 1) % 4], H[i]; self.L.plan([(*a, h), (*b, h), (*m, h + toit)] + ([(*k, h + toit)] if m != k else []), couv, (b[1] - a[1], a[0] - b[0], 0.7 * math.dist(a, b)))
        S = (2.2, 5.0, 9.0, 11.4); corps(96.0, -52.6, 106.4, -37.0, 18.0, 8.0, 5.2, [S, (1.6, 13.0, 15.0, 16.4)]); corps(90.0, -45.3, 111.2, -34.2, 12.0, 2.0, 5.3, [(1.8, 3.0, 7.0, 9.0)]); corps(81.4, -45.2, 87.0, -26.0, 6.5, 1.5, 5.0, [(1.8, 1.6, 3.6, 5.0)]); corps(105.4, -34.3, 110.6, -24.8, 6.5, 1.5, 5.0, [(1.8, 1.6, 3.6, 5.0)])

    def poses(self): x, y, a = self.pose; return [x, Z0, -y, a, ECH]


def modele(M, x, y, a):
    """Le maillage du jeu dans le repère du modèle posé en (x, y, a) : rendu = pose × ECH × modèle."""
    m = Maille(M.attrs, M.fixes); m.idx = list(M.idx); c, s = math.cos(a), math.sin(a)
    P = np.asarray(M.a['position'], float).reshape(-1, 3); X, Y = P[:, 0] - x, -P[:, 2] - y; m.a['position'] = (np.round(np.stack([X * c + Y * s, P[:, 1] - Z0, X * s - Y * c], 1) / ECH * 2048) / 2048).reshape(-1).tolist()
    N = np.asarray(M.a['normal'], float).reshape(-1, 3); m.a['normal'] = (np.round(np.stack([N[:, 0] * c - N[:, 2] * s, N[:, 1], N[:, 0] * s + N[:, 2] * c], 1) * 128) / 128).reshape(-1).tolist(); m.a['color'] = list(M.a['color']); return m
