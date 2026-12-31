"""T826, étape 2 : sculpture, remplages et verre de Notre-Dame, dans le repère (u, v, z) de `cathedrale.py`.

Deux maillages, un appel chacun : la sculpture, sur la planche de `cathedrale_atlas.py` et le matériau `ajoure` (sans lumière du jeu : soleil, ombre portée,
creux et renvoi sont cuits au sommet, d'après les occulteurs du lieu et l'ouverture des portails), et le verre, sur `t38-vitres`, qui reflète le ciel.
Statues et tympans sont de vrais reliefs : la saillie du champ de hauteur déplace une grille."""
import math

import numpy as np

import cathedrale_atlas as AT
from zones_outils import lin

# teinte du matériau sans lumière au soleil de face, calée à l'écran sur la pierre voisine (`bois-arbre`) ; part gardée à l'ombre
SOLEIL, CIEL = (1.19, 1.05, 0.94), (0.40, 0.40, 0.42)
teinte = lambda c: tuple(a / b for a, b in zip(lin(c), lin(AT.PIERRE)))
CUIVRE, PLOMB = teinte((112, 132, 120)), teinte((112, 116, 120))


def cintre(s, w, zs, za, n, h0=None):
    """Arc brisé de demi-largeur `w`, de la naissance gauche à la droite, n pas par côté ; il garde le galbe de l'arc `h0` (demi-largeur, flèche)."""
    r = za - zs if h0 is None else h0[1] * w / h0[0]; R = (w * w + r * r) / (2 * w); t = math.asin(min(1.0, r / R)) if R >= w else math.pi - math.asin(min(1.0, r / R))
    g = [(-w + R * (1 - math.cos(t * i / n)), zs + R * math.sin(t * i / n)) for i in range(n + 1)]; g[-1] = (0.0, zs + r); return np.array([(s + x, z) for x, z in g] + [(s - x, z) for x, z in g[-2::-1]])


class Sculpture:
    def __init__(self, soleil, ombre):
        """`soleil` : direction vers le soleil en (u, v, z) ; `ombre(P)` : 1 où un volume du lieu cache le soleil."""
        self.L, self.ombre = np.array(soleil), ombre; self.lots, self.verres, self.trous, self.n, self.nv = [], [], [], 0, 0

    # -------------------------------------------------------------- briques
    def nappe(self, F, S, D, Z, nom, A, B, ao=1.0, ton=(1, 1, 1), nor=None, vis=1.0):
        """Grille de sommets (s, d, z) du mur `F`, coordonnées (A, B) dans le morceau `nom` ; `nor` (s, d, z) : normale d'éclairage, sinon celle de la surface."""
        S, D, Z, A, B, ao, vis = np.broadcast_arrays(*(np.asarray(q, float) for q in (S, D, Z, A, B, ao, vis))); h, l = S.shape
        P = np.stack([F.o[0] + S * F.t[0] + D * F.n[0], F.o[1] + S * F.t[1] + D * F.n[1], Z], 2); a, b = P[0, -1] - P[0, 0] if h < 2 else P[h // 2, -1] - P[h // 2, 0], P[-1, l // 2] - P[0, l // 2]
        du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9); ext = np.array([F.n[0], F.n[1], 0.0])
        if nor is not None: v = np.array([nor[0] * F.t[0] + nor[1] * F.n[0], nor[0] * F.t[1] + nor[1] * F.n[1], nor[2]]); v = v / np.linalg.norm(v); sens = (N * v).sum() > 0; N = np.broadcast_to(v, P.shape)
        else: sens = (N @ ext).sum() > 0; N = N if sens else -N
        x, y, w, q = AT.ZONES[nom]; U = (x + 0.75 + A * (w - 1.5)) / AT.L; V = 1 - (y + q - 0.75 - B * (q - 1.5)) / AT.H
        i = np.arange((h - 1) * l).reshape(h - 1, l)[:, :-1].reshape(-1) + self.n; T = np.concatenate([np.stack([i, i + 1, i + l + 1], 1), np.stack([i, i + l + 1, i + l], 1)]); T = T if sens else T[:, ::-1]
        self.lots.append((P.reshape(-1, 3), N.reshape(-1, 3).copy(), np.stack([U, V], 2).reshape(-1, 2), ao.reshape(-1), vis.reshape(-1), np.tile(ton, (h * l, 1)), T)); self.n += h * l

    def droite(self, F): return 1 if F.t[0] * self.L[0] + F.t[1] * self.L[1] >= 0 else -1      # côté d'où vient le soleil : la droite des morceaux

    def quad(self, F, s0, s1, z0, z1, d, nom, d1=None, a=(0, 1), b=(0, 1), nx=1, nz=1, ao=(1, 1), brut=False, **k):
        """Panneau de (s0, d) à (s1, d1) ; `ao` (bas, haut) ; `brut` : `a` va de s0 à s1 sans suivre le soleil."""
        t, y = np.linspace(0, 1, nx + 1)[None], np.linspace(0, 1, nz + 1)[:, None]; ta = t if brut or self.droite(F) > 0 else 1 - t; d1 = d if d1 is None else d1; u = np.ones_like(t * y)
        self.nappe(F, s0 + (s1 - s0) * t * u, d + (d1 - d) * t * u, z0 + (z1 - z0) * y * u, nom, a[0] + (a[1] - a[0]) * ta, b[0] + (b[1] - b[0]) * y, ao[0] + (ao[1] - ao[0]) * y, **k)

    def suite(self, F, s0, s1, z0, z1, d, nom, pas, **k):
        n = max(1, round((s1 - s0) / pas)); [self.quad(F, s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n, z0, z1, d, nom, **k) for i in range(n)]

    def statue(self, F, s, d, z, h, nom, w=None, angle=0.0, nx=4, nz=7, relief=1.0, rond=0.0, **k):
        """Demi-ronde-bosse : la face et les flancs de la figure, tournée de `angle` vers les `s` croissants ; `rond` (T993) : corps bombé de cette part de la largeur, éclairé selon sa propre surface."""
        w = w or h * 0.3125; g = self.droite(F); e = AT.saillie(nom, nx, nz) * w * relief; e[:, 0] = e[:, -1] = 0; e = e + rond * w * np.sqrt(np.maximum(0, 1 - np.linspace(-1, 1, nx + 1) ** 2))[None]; x = (np.arange(nx + 1) / nx - 0.5)[None] * w * np.ones((nz + 1, 1)); a = np.arange(nx + 1)[None] / nx; e = e if g > 0 else e[:, ::-1]; c, q = math.cos(angle), math.sin(angle)
        self.nappe(F, s + x * c + e * q, d - x * q + e * c, z + h * (np.arange(nz + 1) / nz)[:, None] * np.ones_like(x), nom, a if g > 0 else 1 - a, (np.arange(nz + 1) / nz)[:, None], nor=None if rond else (q, c, 0.12), **k)

    def ruban(self, F, p, q, dp, dq, nom, rep, long='b', profil=((0, 0), (1, 0)), ao=1.0, **k):
        """Bande entre deux contours de même compte, `rep` fois le morceau sur chaque moitié, symétrique à la clef ; `long` : axe du morceau couché sur l'arc ; `profil` : (part, saillie) en travers."""
        p, q = np.asarray(p, float), np.asarray(q, float); n = len(p) // 2; m = max(1, n // rep); x = np.array([t for t, _ in profil])[None]; e = np.array([v for _, v in profil])[None]
        larg = np.hypot(np.linalg.norm(q - p, axis=1), dq - dp)[:, None]; dedans = (q - p) / np.maximum(np.linalg.norm(q - p, axis=1), 1e-6)[:, None]; pente = np.array([abs(dq - dp), np.linalg.norm(q[0] - p[0])]) / larg[0, 0]
        for i in range(0, 2 * n, m):
            j = np.arange(i, min(i + m, 2 * n) + 1); y = (j - i) / m; y = (y if i < n else 1 - y)[:, None]; bas = p[j, None] + (q - p)[j, None] * x[..., None] + dedans[j, None] * (e * pente[0])[..., None]; D = dp + (dq - dp) * x + e * pente[1]
            u = np.ones((len(j), 1)); xa = x * u if self.droite(F) * (1 if i < n else -1) > 0 else 1 - x * u; A, B = (xa, y * np.ones_like(x)) if long == 'b' else (y * np.ones_like(x), x * u)
            self.nappe(F, bas[..., 0], D * u, bas[..., 1], nom, A, B, ao, **k)

    def arete(self, F, s0, d0, s1, d1, z0, z1, n, vers, l=0.3, ton=(1, 1, 1)):
        """Double file de crochets le long d'une arête, de (s0, d0, z0) à (s1, d1, z1) ; `vers` : le côté où pointent les feuilles, dans le plan (s, d)."""
        for i in range(n):
            t = np.array([[i / n] * 2, [(i + 1) / n] * 2]); x = np.array([[0, l]]); self.nappe(F, s0 + (s1 - s0) * t + vers[0] * x, d0 + (d1 - d0) * t + vers[1] * x, z0 + (z1 - z0) * t, 'crochets', np.array([[0], [1]]), np.array([[0.35, 1]]), nor=(0, 1, 0), ton=ton)

    def pignon(self, F, s, w, z0, z1, d, ton=(1, 1, 1)):
        """Rampants d'un gâble : deux bandes à crochets, un fleuron à la pointe."""
        L = math.hypot(w, z1 - z0); e = (0.5 * (z1 - z0) / L, 0.5 * w / L)
        for g in (-1, 1):
            n = max(1, round(L / 2.6))
            for i in range(n):
                t = np.array([[i / n, (i + 1) / n]]); y = np.array([[0], [1]]); self.nappe(F, s + g * (w * (1 - t) + e[0] * y), np.full((2, 2), d), z0 + (z1 - z0) * t + e[1] * y, 'crochets', t * n - i, y, nor=(0, 1, 0), ton=ton)
        self.quad(F, s - 0.35, s + 0.35, z1 + 0.1, z1 + 1.0, d, 'crochets', a=(0, 0.17), b=(0.3, 1), ton=ton)

    def bete(self, F, s, d, z, l=1.7, h=0.36, haut=0.25, **k):
        """Gargouille : corps couché qui s'amincit, encolure relevée, tête et oreilles."""
        C = [(0, 0, h * 0.62, h * 0.5), (l * 0.55, haut * 0.2, h * 0.5, h * 0.42), (l * 0.8, haut, h * 0.36, h * 0.34), (l * 0.84, haut + h * 0.1, h * 0.52, h * 0.46), (l, haut * 0.9, h * 0.26, h * 0.22)]; X = np.array([[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]], float)
        S = np.array([[s + x * w for x, _ in X] for _, _, w, _ in C]); D = np.array([[d + a] * 5 for a, *_ in C]); Z = np.array([[z + y + q * t for _, q in X] for _, y, _, t in C]); n = np.array([[0, 0.25, 1]]); j = np.arange(5)[None] / 4
        for f, m in (((0, 1), (0, 0.4, 1)), ((1, 2), (-1, 0.3, 0)), ((2, 3), (0, 0.3, -1)), ((3, 4), (1, 0.3, 0))): f = list(f); self.nappe(F, S[:, f], D[:, f], Z[:, f], 'nu', np.array([[0.1, 0.9]]), np.linspace(0.05, 0.95, 5)[:, None], nor=m, **k)
        self.quad(F, s - h * 0.26, s + h * 0.26, z + haut * 0.9 - h * 0.22, z + haut * 0.9 + h * 0.22, d + l, 'nu', **k)

    def chimere(self, F, s, d, z, h=1.5, **k):
        """Bête accroupie à l'angle d'une balustrade : dos rond, tête penchée, ailes repliées."""
        for e, a, b, y0, y1, m in ((0.0, 0.30, 0.42, 0, 0.62, 0.35), (0.10, 0.20, 0.24, 0.58, 1.0, 0.5)):
            q = [(-a, -b), (a, -b), (a, b), (-a, b)]; r = [(-a * 0.7, -b * m), (a * 0.7, -b * m), (a * 0.7, b), (-a * 0.7, b)]
            for i in range(4):
                p = [q[i], q[(i + 1) % 4], r[(i + 1) % 4], r[i]]; n = ((0, -1, 0.3), (1, 0, 0.2), (0, 1, 0.1), (-1, 0, 0.2))[i]
                self.nappe(F, np.array([[p[0][0], p[1][0]], [p[3][0], p[2][0]]]) * h * 0.8 + s, np.array([[p[0][1], p[1][1]], [p[3][1], p[2][1]]]) * h * 0.8 + d + e * h, np.array([[y0, y0], [y1, y1]]) * h + z, 'nu', np.array([[0, 1]]), np.array([[0], [1]]), nor=n, **k)
        for g in (-1, 1): self.nappe(F, s + g * h * np.array([[0.24, 0.30], [0.30, 0.42]]), d - h * np.array([[0.1, 0.7], [0.1, 0.65]]), z + h * np.array([[0.2, 0.35], [0.62, 1.12]]), 'nu', np.array([[0, 1]]), np.array([[0], [1]]), nor=(g, 0, 0.1), **k)

    # -------------------------------------------------------------- verre et remplages
    def vitre(self, P, uv, n, T):
        self.verres.append((np.asarray(P, float), np.tile(n, (len(P), 1)), np.asarray(uv, float), np.asarray(T) + self.nv)); self.nv += len(P)

    def _uv(self, a, b): x, y, w, q = AT.ZONES['vitrail']; return (x + 1 + a * (w - 2)) / AT.L, 1 - (y + q - 1 - b * (q - 2)) / AT.H

    def verre(self, F, s0, s1, z0, z1, d, pas=3.4):
        """Nappe de vitrail, un morceau par panneau de `pas` de haut au plus."""
        n = max(1, round((z1 - z0) / pas)); m = max(1, round((s1 - s0) / (pas * 0.8)))
        for j in range(n):
            for i in range(m):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; P = [F.P(s0 + (s1 - s0) * a / m, d, z0 + (z1 - z0) * b / n) for a, b in q]; self.vitre(P, [self._uv(a - i, b - j) for a, b in q], (F.n[0], F.n[1], 0), self._tour(F, [[0, 1, 2], [0, 2, 3]]))

    def _tour(self, F, T): return T if F.t[0] * -F.n[1] + F.t[1] * F.n[0] > 0 else [t[::-1] for t in T]

    def baie(self, F, s, w, z0, zs, za, d, dv, plat=False, ao=1.0):
        """Baie en arc brisé : remplage découpé au plan `d`, verre au plan `dv` ; `plat` : le verre épouse l'arc, sans creux dans le mur."""
        self.quad(F, s - w / 2, s + w / 2, z0, za, d, 'lancette', ao=(ao, ao))
        if not plat: self.verre(F, s - w / 2 - 0.05, s + w / 2 + 0.05, z0, za, dv); return
        c = [(-w * 0.47, z0), *cintre(0, w * 0.47, zs, za - 0.1, 2), (w * 0.47, z0)][::-1]; P = [F.P(s + x, dv, z) for x, z in c]; uv = [self._uv(0.5 + x / w, (z - z0) / (za - z0)) for x, z in c]
        self.vitre(P, uv, (F.n[0], F.n[1], 0), self._tour(F, [[0, i, i + 1] for i in range(1, len(c) - 1)]))

    def baie_vide(self, F, s, w, z0, z1, d, ton): self.quad(F, s - w / 2, s + w / 2, z0, z1, d, 'lancette', ton=ton)      # remplage seul : la flèche est à jour

    def rose(self, F, s, z, r, d, dv, nom='rose', n=24, verre=True, **k):
        """Remplage en quatre quarts au plan `d` ; verre rayonnant au plan `dv`."""
        R = r / 0.985
        for g in (-1, 1):
            for h in (-1, 1): self.nappe(F, np.array([[0, g * R]] * 2) + s, np.full((2, 2), d), np.array([[0, 0], [h * R, h * R]]) + z, nom, np.array([[0, 1]]), np.array([[0], [1]]), nor=(0, 1, 0), **k)
        if not verre: return
        for r0, r1, m in ((0.0, 0.17, n // 2), (0.17, 0.56, n // 2), (0.56, 1.0, n)):
            for i in range(m):
                t = [2 * math.pi * (i + j) / m for j in (0, 1)]; q = [(r0, t[0]), (r1, t[0]), (r1, t[1]), (r0, t[1])]; P = [F.P(s + r * a * math.cos(b), dv, z + r * a * math.sin(b)) for a, b in q]
                f, g = i % 3 / 3, (i % 2) * 0.5; self.vitre(P, [self._uv(f + a / 3, g + b) for a, b in ((0, 0), (0, 0.5), (1, 0.5), (1, 0))], (F.n[0], F.n[1], 0), self._tour(F, [[0, 1, 2], [0, 2, 3]]))

    # -------------------------------------------------------------- portails
    def portail(self, F, s, w, zs, za, nu, tympan, trumeau, statues, ordres=4, dep=0.72, dans=2.85, zl=5.6, z1=2.3, vantail=3, segs=8):
        """Portail en ébrasement : soubassement à médaillons, statues sous dais devant leurs colonnettes, voussures à anges, tympan sculpté, vantaux à pentures ; `statues` : (gauche, droite) en `s` croissants."""
        H, r = (w / 2, za - zs), (w / 2 - dans) / ordres; h = [w / 2 - r * i for i in range(ordres + 1)]; e = [nu - dep * i for i in range(ordres + 1)]; d4 = e[-1]; fond = d4 - 0.45; self.trous.append((F, s, w / 2, zs, za, nu))
        zf = zs - (0.65 if zs < 7.2 else 0.95) * (zl / 5.6); zd = zf - 1.15 * zl / 5.6; L = math.hypot(h[0] - dans, nu - d4); nn = ((nu - d4) / L, (h[0] - dans) / L)
        for g, noms in ((-1, statues[0]), (1, statues[1])):
            # plan de l'ébrasement, du dehors (t = 0) au dedans (1), avancé de `o` ; toujours rangé par `s` croissant
            def pan(z0, z2, o, nom, rep, a=(0, 1), b=(0, 1), ao=(1, 1), nz=1, o1=None):
                for i in range(rep):
                    t = [i / rep, (i + 1) / rep]; q = [(s + g * (h[0] + (dans - h[0]) * x) - g * nn[0] * o, nu + (d4 - nu) * x + nn[1] * o) for x in t]; q = q if g < 0 else q[::-1]; self.quad(F, q[0][0], q[1][0], z0, z2, q[0][1], nom, d1=q[1][1], a=a, b=b, ao=ao, nz=nz)
            def dessus(z, o0, o1, nz, ao):
                q = [(s + g * (h[0] + (dans - h[0]) * x) - g * nn[0] * o, nu + (d4 - nu) * x + nn[1] * o) for o in (o0, o1) for x in (0, 1)]; self.nappe(F, np.array([[q[0][0], q[1][0]], [q[2][0], q[3][0]]]), np.array([[q[0][1], q[1][1]], [q[2][1], q[3][1]]]), np.full((2, 2), z), 'nu', np.array([[0, 1]]), np.array([[0], [1]]), ao=np.array([[ao], [1.0]]), nor=(0, 0.2, nz))
            n = max(1, len(noms)); pan(0, z1, 0.10, 'soubassement', max(1, round(L / 2.1)), ao=(0.74, 1.0)); dessus(z1, -0.45, 0.10, 1, 0.5); pan(z1, zd + 0.25, -0.45, 'colonnes', max(1, round(L / 1.6)), ao=(0.62, 0.42), nz=2)
            pan(zd, zf, 0.10, 'dais', max(1, round(n / 3)), a=(0, 1) if n != 4 else (0, 1)); dessus(zd, -0.45, 0.10, -1, 0.35); pan(zf, zs, 0.06, 'frise', max(1, round(L / 3.4)), ao=(0.85, 1)); dessus(zs, -0.1, 0.06, 1, 1)
            for i, nom in enumerate(noms):
                t = (i + 0.5) / n; t = t if g < 0 else 1 - t; hs = (zd - z1) * (1.03 if i % 2 else 1.0); an = -g * math.atan2(nn[0], nn[1]) * 0.55; self.statue(F, s + g * (h[0] + (dans - h[0]) * t) + g * nn[0] * 0.28, nu + (d4 - nu) * t - nn[1] * 0.28, z1 - 0.02, hs, nom, w=min(L / n * 0.96, hs * 0.31), angle=an, nx=6, nz=12, rond=0.3, ao=(0.78 + 0.22 * np.linspace(0, 1, 13)[:, None]) * (1 - 0.18 * np.linspace(0, 1, 13)[:, None] ** 4) * (0.62 + 0.38 * np.sqrt(1 - np.linspace(-1, 1, 7) ** 2))[None], ton=((1, 1, 1), (0.95, 0.95, 0.96), (1.04, 1.03, 1.0))[i % 3])
            # retour du mur derrière les statues : sans lui le ciel passe entre le nu et l'ébrasement
            self.nappe(F, np.full((2, 2), s + g * h[0]), np.array([[nu - 0.5 / nn[1], nu]] * 2), np.array([[0, 0], [zs, zs]]), 'pierre', np.array([[0, 1]]), np.array([[0], [1]]), ao=np.array([[0.5, 0.85]]), nor=(-g, 0, 0))
            a, b = sorted((s + g * dans, s + g * (dans + 0.5))); self.quad(F, a, b, 0, zs, d4 + 0.02, 'pierre', b=(0, 1), ao=(0.75, 0.9), nz=2)
            for z0, z2 in ((0, zl / 2), (zl / 2, zl)): self.nappe(F, np.full((2, 2), s + g * dans), np.array([[fond, d4]] * 2), np.array([[z0] * 2, [z2] * 2]), 'arcature', np.array([[0, 1]]), np.array([[0], [1]]), ao=np.array([[0.5, 0.85]]), nor=(-g, 0, 0))
            a, b = sorted((s + g * dans, s + g * 0.28)); [self.quad(F, a, b, zl * i / vantail, zl * (i + 1) / vantail, fond, 'porte', a=(1, 0) if g > 0 else (0, 1), brut=True, b=(0.015, 0.985), ao=(0.72 - 0.08 * i, 0.64 - 0.08 * i)) for i in range(vantail)]
        # voussures : tore, gorge, tore ; plus sombres vers le fond, à la clef moins de soleil
        C = [cintre(s, x, zs, za, segs, H) for x in h]
        for i in range(ordres): rep = max(2, min(segs, round(1.25 * (za - zs) * h[i] / h[0] / (1.45 * (math.hypot(r, dep)))))); rep = min((q for q in (1, 2, 4, 8) if segs % q == 0), key=lambda q: abs(q - rep)); self.ruban(F, C[i], C[i + 1], e[i], e[i + 1], 'voussure', rep, profil=((0, 0.02), (0.13, 0.13), (0.5, -0.04), (0.87, 0.13), (1, 0.02)), ao=np.array([[1.0, 1.0, 0.86, 0.95, 0.8]]) * (1 - 0.07 * i))
        self.ruban(F, C[0], cintre(s, h[0] + 0.62, zs, za + 0.62 * H[1] / H[0], segs, H), nu + 0.16, nu + 0.16, 'crochets', max(1, segs // 2), long='a', nor=(0, 1, 0)); self.ruban(F, C[0], C[0], nu, nu + 0.16, 'nu', 1, nor=(0, 0, -1), ao=0.7)
        # tympan : grille coupée par l'arc (12 cm de plus, cachés par la voussure), saillie du champ
        zb = zl + 0.12; zt = zs + H[1] * dans / H[0]; n, m = 14, 14; Z = zb + (zt - zb) * (1 - (1 - np.linspace(0, 1, m + 1)) ** 1.15); c = C[-1][:segs + 1]; W = np.where(Z <= zs, dans, np.interp(Z, c[:, 1], s - c[:, 0])); W[-1] = 0.03; W = W + 0.12; Z[-1] += 0.12; x = np.linspace(-1, 1, n + 1)[None] * W[:, None]
        G = AT.saillie(tympan, 72, 72); g = self.droite(F); A = np.clip(0.5 + g * x / (2 * dans), 0, 1); B = np.minimum((Z - zb) / (zt - zb), 1)[:, None] * np.ones_like(x); rel = G[np.clip((B * 72).round().astype(int), 0, 72), np.clip((A * 72).round().astype(int), 0, 72)] * 2 * dans * 1.25; rel[:, [0, -1]] = 0
        self.nappe(F, s + x, d4 - 0.06 + rel, Z[:, None] * np.ones_like(x), tympan, A, B, ao=0.92 - 0.25 * B ** 3, nor=(0, 1, 0)); self.quad(F, s - dans, s + dans, zl - 0.02, zb, d4, 'frise', b=(0.8, 1)); self.nappe(F, np.array([[s - dans, s + dans]] * 2), np.array([[fond] * 2, [d4] * 2]), np.full((2, 2), zl - 0.02), 'nu', np.array([[0, 1]]), np.array([[0], [1]]), ao=0.45, nor=(0, 0, -1))
        # trumeau : socle à médaillons, statue, dais devant le linteau
        t = 0.42 if dans > 2.4 else 0.3; q = d4 + 0.12; self.quad(F, s - t, s + t, 0, z1, q + 0.3, 'soubassement', a=(0.02, 0.48), ao=(0.74, 1)); self.quad(F, s - t, s + t, z1, zl, q - 0.1, 'colonnes', ao=(0.7, 0.5))
        for g in (-1, 1): [self.nappe(F, np.full((2, 2), s + g * t), np.array([[fond, y]] * 2), np.array([[z0] * 2, [z2] * 2]), 'pierre', np.array([[0, 1]]), np.array([[0], [1]]), ao=np.array([[0.45, 0.9]]), nor=(g, 0, 0)) for y, z0, z2 in ((q + 0.3, 0, z1), (q - 0.1, z1, zl))]
        hs = (zl - z1) * 0.99; self.nappe(F, np.array([[s - t, s + t]] * 2), np.array([[q - 0.1] * 2, [q + 0.3] * 2]), np.full((2, 2), z1), 'nu', np.array([[0, 1]]), np.array([[0], [1]]), nor=(0, 0, 1)); self.statue(F, s, q - 0.02, z1, hs, trumeau, w=hs * 0.30, nz=14, nx=8, rond=0.25); self.quad(F, s - t * 1.25, s + t * 1.25, zl - 0.05, zl + 0.75, q + 0.35, 'dais', a=(0, 0.667))

    # -------------------------------------------------------------- éclairage et sortie
    def eclairer(self, P, N, ao, vis, ton):
        """Soleil direct, coupé par les volumes du lieu et par l'arc de chaque portail, plus le ciel et le renvoi, dans les creux."""
        nl = np.clip(N @ self.L, 0, None) / math.hypot(self.L[0], 0.0); vu = vis * (1 - self.ombre(P + N * 0.12).astype(float))
        for F, s, h, zs, za, nu in self.trous:
            Q = P[:, :2] - np.array(F.o); S, D = Q @ np.array(F.t), Q @ np.array(F.n); m = (D < nu - 0.02) & (D > nu - 6) & (np.abs(S - s) < h + 0.6) & (P[:, 2] < za + 0.3); ld = self.L[0] * F.n[0] + self.L[1] * F.n[1]
            if ld <= 0: vu[m] = 0; continue
            t = (nu - D) / ld; x = np.abs(S + t * (self.L[0] * F.t[0] + self.L[1] * F.t[1]) - s); z = P[:, 2] + t * self.L[2]; c = cintre(0, h, zs, za, 12)[:13]; lim = np.where(z < zs, h, np.interp(z, c[:, 1], -c[:, 0], right=-1.0)); vu[m] *= np.clip(0.5 + (lim - x)[m] / 0.5, 0, 1)
        c = (np.array(CIEL) * (ao * (0.86 + 0.14 * N[:, 2]))[:, None] + (1 - np.array(CIEL)) * (vu * nl * (0.4 + 0.6 * ao))[:, None]) * np.array(SOLEIL) * ton; return c

    def mailles(self, Maille, R, z0, ech):
        """Sculpture dans le repère de son modèle, arrondie pour le poids (1 cm, un quart de texel) ; verre dans celui du lieu (`R`), son matériau n'existe pas en copies."""
        P, N, U, ao, vis, ton = (np.concatenate([q[i] for q in self.lots]) for i in range(6)); T = np.concatenate([q[6] for q in self.lots]); ro = lambda v, k: (np.round(np.asarray(v, float) * k) / k).reshape(-1).tolist(); rep = lambda P: np.stack([P[:, 0], P[:, 2] - z0, -P[:, 1]], 1) / ech
        s = Maille({'position': 3, 'normal': 3, 'uv': 2, 'color': 3}); s.a.update(position=ro(rep(P), 512), normal=[0.0, 1.0, 0.0] * len(P), uv=ro(U, 4096), color=ro(np.clip(self.eclairer(P, N, ao, vis, ton), 0, 2), 64)); s.idx = T.reshape(-1).tolist()
        P, N, U, T = (np.concatenate([q[i] for q in self.verres]) for i in range(4)); v = Maille({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}); (x, y), (a, b) = R.p(P[:, 0], P[:, 1]), R.v(N[:, 0], N[:, 1]); v.a.update(position=ro(np.stack([x, P[:, 2], -y], 1), 512), normal=ro(np.stack([a, N[:, 2], -b], 1), 128), uv=ro(U, 4096), aFen=[0.0] * (4 * len(P))); v.idx = T.reshape(-1).tolist(); return s, v


def textures():
    import io
    b = io.BytesIO(); im = AT.planche(); im.transpose(1).save(b, 'WEBP', quality=80, method=6, alpha_quality=70)      # 1 : retournée, le bas de la planche d'abord
    return [dict(nom='sculpture-nd', l=AT.L, h=AT.H, c=0, data=b.getvalue(), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='verre-nd', l=2, h=2, c=4, data=bytes((0, 140, 90, 255)) * 4, rep=1, aniso=1)]


MATS = [dict(nom='z-nd-sculpture', base='ajoure', tex={'map': 'sculpture-nd'}), dict(nom='z-nd-verre', base='t38-vitres', tex={'map': 'sculpture-nd', 'roughnessMap': 'verre-nd', 'metalnessMap': 'verre-nd'}, coul=[1.0, 1.0, 1.0])]
