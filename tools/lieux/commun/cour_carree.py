"""Cour Carrée du Louvre (T498), constructeur `cour_carree` : quatre fronts, sol, fontaine, passages. Plan : les 691 points de l'intérieur du palais dans
OpenStreetMap (chaque pilastre y est), hauteurs mesurées sur photo de face à 32 pixels par mètre (docs/details-louvre-carree.md). Atlas : `atlas_carree.py`.

Tout se dessine dans le repère de la cour (`style.repere` : centre, 6,76°), chaque front dans le sien : `s` vers la droite quand on le regarde de la
cour, `p` vers la cour (0 : le mur des travées, à `MUR` m du centre), `z`. Trois lumières : `soleil`, `dos` (pas de soleil : ombre propre ou portée) et
`creux` (dessous, tableaux, renfoncements). Les ombres portées des corniches, colonnes et avant-corps sont découpées dans le mur au soleil par rectangles
(`Front.plan`) ; celles d'une aile sur l'autre, par le plan que balaie son faîte (`ombrer_plan`)."""
import json, math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import atlas_carree as A
import colonnade_palais
import raccord as RA
import sol_rue as SR
import vue_lointaine as VL
import voisin as VO
import zones_outils as ZO
from facades import RENVOI
from jardin import Bassins
from palais_louvre import DOME_HORLOGE, FAITE_HORLOGE
from repere import RepereLieu, Repere, oreilles
from sol_jardin import PAS_TEINTE, FeuilleJardin, sol_perce
from zones_outils import Maille, ReliefRenvoi, lin, trancher

MUR, AIRE = 61.35, 60.55
SEUIL, FOND, COLONNES, LAMPE = 0.4, -5.2, (-0.35, -1.5, -3.3, -4.45), -2.4                           # vestibule des pavillons : dedans de la façade, mur du fond, colonnes
SOCLE, NAIS, CHAP, E1, ET1, CHAP2, E2, ET2, CHAP3, E3, BAL = 1.8, 6.0, 8.1, 9.45, 10.75, 16.9, 18.4, 19.7, 24.75, 26.1, 27.5
# le long d'un front, depuis son milieu (le même des deux côtés) : axes des travées, des avant-corps, des pilastres entre travées
TRAVEES = [19.45, 24.25, 29.0, 41.15, 45.95, 50.75]
AVANT = [13.15, 35.05, 56.85]
PILASTRES = [21.85, 26.6, 43.55, 48.35]
PAV, PP = 9.75, 2.0                                                                  # pavillon : demi-largeur, avancée
PASSE, DEDANS = 2.3, 7.4                                                             # demi-largeur des passages, profondeur derrière le mur
PORTE_E = 5.46                                                                      # T823 : profondeur de la porte de `colonnade`, au-delà de laquelle voûte, sol et murs sont à elle
SEUIL_E = 0.1                                                                       # les dalles de la place sont surélevées d'autant : le bout du passage y monte, sans tranche claire au joint
GRIS, DORE, FER = (150, 146, 138), (196, 156, 76), (40, 42, 42)


class Lumieres:
    """Les trois mailles d'un front (ou d'un groupe), et l'écriture d'une face dans l'une d'elles."""
    def __init__(self): self.m = {k: Maille({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}) for k in A.COULEURS}

    def face(self, pts, n, uv, ou, lisse=None):
        if ou == 'jour': ou, lisse = '', [ZO.VERS_SOLEIL] * len(pts)                     # une vue peinte : toujours en plein jour
        m = self.m[ou]; k = m.n(); m.face(pts, n, uv=uv)
        for i, v in enumerate(lisse or ([n] * len(pts) if ou else [])):
            if ou: d = sum(a * b for a, b in zip(v, ZO.VERS_SOLEIL)); e = min(0.0, -0.02 - d); v = [a + e * b for a, b in zip(v, ZO.VERS_SOLEIL)]; q = math.sqrt(sum(a * a for a in v)) or 1.0; v = [a / q for a in v]
            m.a['normal'][(k + i) * 3:(k + i) * 3 + 3] = [v[0], v[2], -v[1]]


class Front:
    """Un front de la cour. `n` : sens vers la cour."""
    def __init__(self, nom, n):
        self.nom, self.nv, self.t, self.L = nom, n, (-n[1], n[0]), Lumieres()
        S = ZO.VERS_SOLEIL; self.S = (S[0] * self.t[0] + S[1] * self.t[1], S[0] * n[0] + S[1] * n[1], S[2]); self.clair = self.S[1] > 0.05; self.occ = []

    def monde(self, s, p, z): w = MUR - p; return (-self.nv[0] * w + self.t[0] * s, -self.nv[1] * w + self.t[1] * s, z)

    def vec(self, v): return (self.nv[0] * v[1] + self.t[0] * v[0], self.nv[1] * v[1] + self.t[1] * v[0], v[2])

    def occulte(self, s0, s1, z0, z1, p): self.occ.append((min(s0, s1), max(s0, s1), z0, z1, p))

    def ombre(self, s, p, z):
        """Vrai si un occulteur du front est entre le point et le soleil."""
        a, b, c = self.S
        for s0, s1, z0, z1, q in self.occ:
            lo, hi = 0.02, 40.0
            for o, d, u, v in ((s, a, s0, s1), (p, b, -1.0, q), (z, c, z0, z1)):
                if abs(d) < 1e-9: lo = lo if u < o < v else 1e9; continue
                t0, t1 = sorted(((u - o) / d, (v - o) / d)); lo, hi = max(lo, t0), min(hi, t1)
            if lo < hi: return True
        return False

    # ------------------------------------------------------------------ faces
    def brut(self, P, n, nom, ab, ou=None, lisse=None):
        """Face quelconque (s, p, z), normale (s, p, z), fractions `ab` du morceau `nom`. `ou` : lumière forcée."""
        # T823 : une fraction hors du morceau lit son voisin d'atlas, ou le noir (le coin noir au-dessus du passage de l'est) ; 4 % au plus, la marge peinte autour
        assert nom == 'jour' or all(-0.04 < v < 1.04 for q in ab for v in q), ('hors du morceau', nom, ab)
        if ou is None:
            nl = sum(a * b for a, b in zip(n, self.S)); c = [sum(q[i] for q in P) / len(P) + n[i] * 0.06 for i in range(3)]
            ou = '-creux' if n[2] < -0.5 else '-dos' if nl <= 0.03 or self.ombre(*c) else ''
        self.L.face([self.monde(*q) for q in P], self.vec(n), [A.uv(nom, *q) for q in ab], ou, lisse and [self.vec(v) for v in lisse])

    def plan(self, P, p, nom, cadre, ou=None):
        """Polygone convexe de face, au plan `p` : `P` [(s, z)] ; `cadre` (s0, z0, s1, z1) où le morceau s'étale. Au soleil, découpé par les ombres portées."""
        s0, z0, s1, z1 = cadre; f = lambda q: ((q[0] - s0) / (s1 - s0), (q[1] - z0) / (z1 - z0)); pose = lambda Q, o: self.brut([(s, p, z) for s, z in Q], (0, 1, 0), nom, [f(q) for q in Q], o)
        if ou is not None or not self.clair: pose(P, ou if ou is not None else '-dos'); return
        a0, a1, b0, b1 = min(q[0] for q in P), max(q[0] for q in P), min(q[1] for q in P), max(q[1] for q in P); ks, kz = -self.S[0] / self.S[1], -self.S[2] / self.S[1]; R = []
        for u0, u1, v0, v1, q in self.occ:
            d = q - p
            if d <= 0.04: continue
            r = (u0 + min(0, ks * d), u1 + max(0, ks * d), v0 + kz * d, v1)
            # ce que l'occulteur couvre lui-même n'est pas une ombre, mais ne se voit pas : on ne coupe pas pour lui
            if r[0] < a1 - 0.03 and r[1] > a0 + 0.03 and r[2] < b1 - 0.03 and r[3] > b0 + 0.03: R.append(r)
        net = lambda V, a, b: sorted({round(v, 3) for v in V if a + 0.03 < v < b - 0.03}); X, Z = net([v for r in R for v in r[:2]], a0, a1), net([v for r in R for v in r[2:]], b0, b1)
        dedans = lambda s, z: any(r[0] < s < r[1] and r[2] < z < r[3] for r in R)
        if len(P) == 4 and len({q[0] for q in P}) == 2 and len({q[1] for q in P}) == 2:
            X, Z = [a0] + X + [a1], [b0] + Z + [b1]; lignes = []
            for v0, v1 in zip(Z, Z[1:]):
                L = []
                for u0, u1 in zip(X, X[1:]):
                    o = dedans((u0 + u1) / 2, (v0 + v1) / 2)
                    if L and L[-1][2] == o: L[-1][1] = u1
                    else: L.append([u0, u1, o])
                if lignes and lignes[-1][2] == L: lignes[-1][1] = v1
                else: lignes.append([v0, v1, L])
            for v0, v1, L in lignes:
                for u0, u1, o in L: pose([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], '-dos' if o else '')
            return
        G = [P]
        for k, V in ((0, X), (1, Z)):
            for v in V: G = [h for g in G for h in fendre(g, k, v)]
        for g in G: c = (sum(q[0] for q in g) / len(g), sum(q[1] for q in g) / len(g)); pose(g, '-dos' if dedans(*c) else '')

    def rect(self, s0, s1, z0, z1, p, nom='pierre', cadre=None, ou=None):
        """Mur droit de face. Sans `cadre`, la pierre court en carreaux de 4 m (ou de la largeur du morceau) calés sur le front."""
        if s1 - s0 < 1e-4 or z1 - z0 < 1e-4: return
        if cadre: self.plan([(s0, z0), (s1, z0), (s1, z1), (s0, z1)], p, nom, cadre, ou); return
        l, h, _ = A.PIECES[nom]; h = z1 - z0 if nom != 'pierre' else h; i = math.floor(s0 / l + 1e-6)
        while i * l < s1 - 1e-4:
            j = 0
            while z0 + j * h < z1 - 1e-4: c = (i * l, z0 + j * h, i * l + l, z0 + j * h + h); self.plan([(max(s0, c[0]), c[1]), (min(s1, c[2]), c[1]), (min(s1, c[2]), min(z1, c[3])), (max(s0, c[0]), min(z1, c[3]))], p, nom, c, ou); j += 1
            i += 1

    def cote(self, s, p0, p1, z0, z1, d, nom='pierre', ou=None, ab=None):
        """Retour vertical en `s`, tourné vers `d` (±1), de la profondeur p0 à p1."""
        l, h, _ = A.PIECES[nom]; a = ab or (0, min(1, abs(p1 - p0) / l), 0, min(1, (z1 - z0) / h)); self.brut([(s, p0, z0), (s, p1, z0), (s, p1, z1), (s, p0, z1)], (d, 0, 0), nom, [(a[0], a[2]), (a[1], a[2]), (a[1], a[3]), (a[0], a[3])], ou)

    def dessus(self, s0, s1, p0, p1, z, nom='plinthe', bas=False, ou=None): self.brut([(s0, p0, z), (s1, p0, z), (s1, p1, z), (s0, p1, z)], (0, 0, -1 if bas else 1), nom, [(0, 0.3), (min(1, (s1 - s0) / 4), 0.3), (min(1, (s1 - s0) / 4), 0.5), (0, 0.5)], ou)

    def bloc(self, s0, s1, p0, p1, z0, z1, nom='pierre', faces='sgdhb', cadre=None):
        """Saillie droite : s face, g et d retours, h dessus, b dessous, r derrière (ce qui dépasse des toits se voit aussi de la cour Napoléon)."""
        if 's' in faces: self.rect(s0, s1, z0, z1, p1, nom, cadre or (s0, z0, s0 + max(s1 - s0, A.PIECES[nom][0] if nom == 'pierre' else s1 - s0), z0 + max(z1 - z0, 4 if nom == 'pierre' else 0)))
        if 'g' in faces: self.cote(s0, p0, p1, z0, z1, -1)
        if 'd' in faces: self.cote(s1, p0, p1, z0, z1, 1)
        if 'h' in faces: self.dessus(s0, s1, p0, p1, z1)
        if 'b' in faces: self.dessus(s0, s1, p0, p1, z0, bas=True)
        if 'r' in faces: self.brut([(s1, p0, z0), (s0, p0, z0), (s0, p0, z1), (s1, p0, z1)], (0, -1, 0), nom, [(0, 0), (1, 0), (1, 1), (0, 1)])

    def ronde(self, s, p, prof, n, nom, a=(0.0, math.pi), rep=1.0, v=(0.0, 1.0), aplati=1.0):
        """Fût ou chapiteau engagé, de révolution : `prof` [(rayon, z)], la part de tour `a` tournée vers la cour, normales lisses."""
        S = [0.0]; [S.append(S[-1] + math.dist(x, y)) for x, y in zip(prof, prof[1:])]
        for (r0, z0), (r1, z1), h0, h1 in zip(prof, prof[1:], S, S[1:]):
            inc = (r0 - r1) / math.hypot(r1 - r0, z1 - z0)
            for i in range(n):
                t0, t1 = (a[1] + (a[0] - a[1]) * k / n for k in (i, i + 1)); Q = lambda r, t, z: (s + r * math.cos(t), p + r * math.sin(t) * aplati, z); N = lambda t: (math.cos(t), math.sin(t), inc); m = (t0 + t1) / 2; u0, u1 = rep * i / n % 1.0, rep * i / n % 1.0 + rep / n; w = [v[0] + (v[1] - v[0]) * h / S[-1] for h in (h0, h1)]
                nm = N(m); nl = sum(x * y for x, y in zip(nm, self.S)); c = (s + (r0 + 0.1) * math.cos(m), p + (r0 + 0.1) * math.sin(m), (z0 + z1) / 2); ou = '-dos' if nl <= 0.05 or not self.clair or self.ombre(*c) else ''
                self.brut([Q(r0, t0, z0), Q(r0, t1, z0), Q(r1, t1, z1), Q(r1, t0, z1)], nm, nom, [(u0, w[0]), (u1, w[0]), (u1, w[1]), (u0, w[1])], ou, [N(t0), N(t1), N(t1), N(t0)])

    # ------------------------------------------------------------------ membres d'architecture
    def entablement(self, s0, s1, z0, z1, p, sail, nom, bouts='', dessous=True):
        """Architrave et frise au plan p, moulure en biais, corniche en saillie ; `bouts` : retours g et d."""
        h = z1 - z0; za, zb = z0 + 0.7 * h, z0 + 0.8 * h; l = A.PIECES[nom][0]; q = p + sail; n = max(1, round((s1 - s0) / l)); e = (s1 - s0) / n; g, d = ('g' in bouts) * sail, ('d' in bouts) * sail
        for i in range(n):
            a, b = s0 + e * i, s0 + e * i + e; c = (a, z0, b, z1); a2, b2 = a - g * (i == 0), b + d * (i == n - 1); self.rect(a, b, z0, za, p, nom, c)
            self.brut([(a, p, za), (b, p, za), (b2, q - 0.06, zb), (a2, q - 0.06, zb)], (0, 0.1, -1), nom, [(0, 0.7), (1, 0.7), (1, 0.8), (0, 0.8)], '-creux'); self.rect(a2, b2, zb, z1, q, nom, (a2, z0, b2, z1))
            self.dessus(a2, b2, p - 0.5, q, z1)
        if dessous: self.dessus(s0, s1, p - 0.35, p, z0, bas=True)
        for k, s, v in (('g', s0, -1), ('d', s1, 1)):
            if k in bouts: self.cote(s, p - 1.0 if p < 1.2 else 0.0, p, z0, za, v, nom, ab=(0, 0.2, 0, 0.7)); self.cote(s + v * sail, 0.0 if p < 1.2 else 0.6, q, zb, z1, v, nom, ab=(0, 0.2, 0.8, 1)); self.brut([(s, 0, za), (s, p, za), (s + v * sail, q, zb), (s + v * sail, 0, zb)], (v * 0.1, 0, -1), nom, [(0, 0.7), (0.3, 0.7), (0.3, 0.8), (0, 0.8)], '-creux')

    def pilastre(self, s, p, z0, z1, l=0.62, e=0.24, bas=0.32, haut=0.8, fin=True):
        """Pilastre plat : base, fût cannelé, chapiteau évasé."""
        q = p + e; h = l / 2
        if fin: self.bloc(s - h - 0.09, s + h + 0.09, p, q + 0.09, z0, z0 + bas, 'plinthe', 'sgdh', (s - h - 0.09, z0 - 1.2 * bas, s + h + 0.09, z0 + bas))
        a = z0 + (bas if fin else 0); self.bloc(s - h, s + h, p, q, a, z1 - haut, 'fut', 'sgd', (s - h, a, s + h + 0.0, z1 - haut)); self.chapiteau(s, p, q, h, z1 - haut, z1)

    def chapiteau(self, s, p, q, h, z0, z1):
        """Chapiteau carré : corps droit, tailloir qui déborde."""
        k = 0.17; self.brut([(s - h, q, z0), (s + h, q, z0), (s + h + k, q + k, z1), (s - h - k, q + k, z1)], (0, 1, -0.2), 'chap', [(0.1, 0), (0.9, 0), (1, 1), (0, 1)], None if self.clair and not self.ombre(s, q + 0.1, z0 + 0.1) else '-dos')
        for d in (-1, 1): self.brut([(s + d * h, p, z0), (s + d * h, q, z0), (s + d * (h + k), q + k, z1), (s + d * (h + k), p, z1)], (d, 0, -0.2), 'chap', [(0, 0), (0.45, 0), (0.45, 1), (0, 1)])

    def colonne(self, s, p, z0, z1, r=0.33, pres=True, bas=0.32, haut=0.8, tour=(0.0, math.pi)):
        """Demi-colonne corinthienne cannelée, engagée au plan `p`."""
        n = (6 if pres else 5) * (2 if tour[1] > 4 else 1); k = 2 if tour[1] > 4 else 1
        if pres: self.ronde(s, p, [(r + 0.13, z0), (r + 0.13, z0 + 0.12), (r + 0.02, z0 + bas)], n, 'plinthe', tour, 0.5, (0.5, 0.9))
        a = z0 + (bas if pres else 0); self.ronde(s, p, [(r, a), (r * 0.88, z1 - haut)], n, 'fut', tour, k); self.ronde(s, p, [(r * 0.9, z1 - haut), (r * 1.12, z1 - haut * 0.45), (r * 1.55, z1)], n if pres else 4 * k, 'chap', tour, k)

    def piedestal(self, s, p, z0, z1, l, e, nom='dé'):
        """Dé sous un pilastre ou une colonne, corniche comprise dans l'image, tablette en saillie."""
        self.bloc(s - l, s + l, p, p + e, z0, z1, nom, 'sgdh', (s - l, z0, s + l, z1))

    def arcade(self, s, r, z0, zs, a, b, z1, p, prof, nom, cadre, archi=True, bas=True):
        """Mur de a à b percé d'une baie cintrée (milieu s, rayon r, naissance zs) ; tableau et intrados sur `prof` m."""
        self.rect(a, s - r, z0, zs, p, nom, cadre); self.rect(s + r, b, z0, zs, p, nom, cadre); n = 8; P = [(s + r * math.cos(math.pi * k / n), zs + r * math.sin(math.pi * k / n)) for k in range(n + 1)]
        if nom == 'pierre': cadre = (cadre[0], zs, cadre[2], zs + cadre[3] - cadre[1])   # la pierre reprend à la naissance de l'arc : l'image n'a que 4 m
        self.plan([(s + r, zs), (b, zs), (b, z1), (P[2][0], z1), P[2], P[1]], p, nom, cadre); self.plan([(a, zs), (s - r, zs), P[-2], P[-3], (P[-3][0], z1), (a, z1)], p, nom, cadre)
        for k in range(2, n - 2): self.plan([P[k + 1], P[k], (P[k][0], z1), (P[k + 1][0], z1)], p, nom, cadre)
        for k in range(n):
            m = math.pi * (k + 0.5) / n; x = lambda w, i: (s + w * math.cos(math.pi * i / n), zs + w * math.sin(math.pi * i / n)); nn = (-math.cos(m), 0, -math.sin(m)); self.brut([(P[k][0], p, P[k][1]), (P[k + 1][0], p, P[k + 1][1]), (P[k + 1][0], p - prof, P[k + 1][1]), (P[k][0], p - prof, P[k][1])], nn, 'pierre', [(k / n, 0), ((k + 1) / n, 0), ((k + 1) / n, prof / 4), (k / n, prof / 4)], '-creux' if self.clair or m > 0.3 and m < 2.8 else '-dos')
            if archi: e = 0.34; w = r + e; self.brut([(*x(r, k)[:1], p + 0.07, x(r, k)[1]), (x(r, k + 1)[0], p + 0.07, x(r, k + 1)[1]), (x(w, k + 1)[0], p + 0.07, x(w, k + 1)[1]), (x(w, k)[0], p + 0.07, x(w, k)[1])], (0, 1, 0), 'archivolte', [(k / n, 0), ((k + 1) / n, 0), ((k + 1) / n, 1), (k / n, 1)], None if self.clair else '-dos')
        for d in (-1, 1): self.cote(s + d * r, p - prof, p, z0, zs, -d, 'pierre', None if self.clair and -d * self.S[0] > 0.05 else '-dos')
        if bas: self.dessus(s - r, s + r, p - prof, p, z0)

    def rond(self, s, r, z0, zs, z1, p, nom, cadre):
        """Le fond d'une baie cintrée (vitrage)."""
        n = 8; self.plan([(s - r, z0), (s + r, z0), (s + r, zs), (s - r, zs)], p, nom, cadre, '' if self.clair else '-dos'); P = [(s + r * math.cos(math.pi * k / n), zs + r * math.sin(math.pi * k / n)) for k in range(n + 1)]; self.plan(P, p, nom, cadre, '' if self.clair else '-dos')

    def baie(self, s, w, z0, z1, a, b, za, zb, p, prof, nom, verre, cadre=None, vitre=None):
        """Mur de a à b percé d'une croisée droite, son tableau et sa menuiserie en retrait."""
        c = cadre or (a, za, b, zb); [self.rect(*q, p, nom, c) for q in ((a, s - w, za, zb), (s + w, b, za, zb), (s - w, s + w, za, z0), (s - w, s + w, z1, zb))]
        for d in (-1, 1): self.cote(s + d * w, p - prof, p, z0, z1, -d, 'pierre', None if self.clair and -d * self.S[0] > 0.05 else '-dos')
        self.dessus(s - w, s + w, p - prof, p, z1, bas=True); self.dessus(s - w, s + w, p - prof, p, z0); self.plan([(s - w, z0), (s + w, z0), (s + w, z1), (s - w, z1)], p - prof, verre, vitre or (s - w, z0, s + w, z1), '' if self.clair else '-dos')

    def fronton(self, s, l, z, h, p, e, courbe=False):
        """Petit fronton de fenêtre en vrai volume : tympan sculpté, rampants épais, larmier."""
        n = 6 if courbe else 2; f = (lambda t: h * math.sin(math.acos(max(-1, min(1, 2 * t - 1)))) ** 0.8) if courbe else lambda t: h * (1 - abs(2 * t - 1)); P = [(s - l + 2 * l * k / n, z + 0.06 + f(k / n)) for k in range(n + 1)]; self.dessus(s - l, s + l, p, p + e, z, bas=True)
        self.plan([(s - l, z)] + [(s + l, z)] + P[::-1], p + e * 0.6, 'fronton-c' if courbe else 'fronton-t', (s - 1.7, z, s + 1.7, z + 1.0), None if self.clair else '-dos')
        for (a, za), (b, zb) in zip(P, P[1:]):
            d = math.hypot(b - a, zb - za); nz = (-(zb - za) / d, 0, (b - a) / d); self.brut([(a, p, za), (b, p, zb), (b, p + e, zb), (a, p + e, za)], nz, 'plinthe', [(0, 0.4), (d / 4, 0.4), (d / 4, 0.6), (0, 0.6)]); self.brut([(a, p + e, max(z, za - 0.13)), (b, p + e, max(z, zb - 0.13)), (b, p + e, zb), (a, p + e, za)], (0, 1, 0), 'plinthe', [(0, 0.9), (d / 4, 0.9), (d / 4, 1), (0, 1)], None if self.clair else '-dos')


def fendre(P, k, v):
    """Polygone convexe coupé par la droite où la coordonnée `k` vaut `v`."""
    A_, B = [], []
    for q, r in zip(P, P[1:] + P[:1]):
        (A_ if q[k] <= v else B).append(q)
        if (q[k] < v) != (r[k] < v) and abs(q[k] - r[k]) > 1e-9: t = (v - q[k]) / (r[k] - q[k]); m = tuple(a + (b - a) * t for a, b in zip(q, r)); A_.append(m); B.append(m)
    return [g for g in (A_, B) if len(g) > 2 and abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(g, g[1:] + g[:1]))) > 1e-4]


# ------------------------------------------------------------------------------------------------ les travées
VITRAUX, CROISEES, FIGURES = ('vitrail', 'vitrail3', 'vitrail2'), ('croisee', 'croisee2', 'croisee3'), ('oculus-b', 'oculus-a', 'oculus-c')       # stores par groupes, jamais deux travées de suite pareilles à l'étage


def travee(f, s, k, lescot):
    """Travée courante, 4,1 m entre pilastres (ils sont posés à part)."""
    a, b = s - 2.08, s + 2.08; f.rect(a - 0.32, b + 0.32, 0, SOCLE, 0.06, 'plinthe'); f.dessus(a - 0.32, b + 0.32, 0, 0.06, SOCLE)
    f.arcade(s, 1.45, SOCLE, NAIS, a - 0.32, b + 0.32, CHAP, 0, 0.75, 'pierre', (a - 0.32, SOCLE, b + 0.32, SOCLE + 4.2)); f.rond(s, 1.45, SOCLE, NAIS, CHAP, -0.75, VITRAUX[(len(f.nom) * 2 + (s > 0) + k // 3 * 2 + (k == 4)) % 3], (s - 1.45, SOCLE, s + 1.45, NAIS + 1.45))
    f.rect(a - 0.32, b + 0.32, E1, ET1, 0.04, 'plinthe'); f.baie(s, 0.9, ET1 + 0.06, ET1 + 4.4, a, b, ET1, CHAP2, 0, 0.42, 'baie2', CROISEES[(len(f.nom) + (s > 0) * 2 + k * k) % 3]); f.fronton(s, 1.62, ET1 + 4.95, 0.82, 0, 0.36, k % 2 == 1)
    for d in (-1, 1): f.rect(s + d * 2.24 - 0.16, s + d * 2.24 + 0.16, ET1, CHAP2, 0, 'pierre', (s + d * 2.24 - 0.16, ET1, s + d * 2.24 + 3.84, ET1 + 6.15))
    if lescot:
        z = E2 + 3.3; n = ('attique-a', 'attique-b')[k % 2]; f.baie(s, 0.72, E2 + 0.42, E2 + 2.6, a - 0.32, b + 0.32, E2, z, 0, 0.3, n, n, (a - 0.32, E2, b + 0.32, z), (a - 0.32, E2, b + 0.32, z)); return
    f.rect(a - 0.32, b + 0.32, E2, ET2, 0.04, 'plinthe'); f.baie(s, 0.9, ET2 + 0.05, ET2 + 3.6, a, b, ET2, CHAP3, 0, 0.38, 'baie3', CROISEES[(len(f.nom) + (s > 0) + k * k * 2 + 1) % 3]); f.fronton(s, 1.55, ET2 + 4.1, 0.62, 0, 0.3, True)
    for d in (-1, 1): f.rect(s + d * 2.24 - 0.16, s + d * 2.24 + 0.16, ET2, CHAP3, 0, 'pierre', (s + d * 2.24 - 0.16, ET2, s + d * 2.24 + 3.84, ET2 + 5))


def avant_corps(f, s, k, lescot, coin=0):
    """Avant-corps d'une travée : colonnes jumelées de part et d'autre d'une niche, porte et œil-de-bœuf au milieu. `coin` : côté pris dans l'angle de la cour."""
    p, C = 0.15, [c for c in (-3.68, -1.88, 1.88, 3.68) if c * coin < 3]; a, b = s - (4.15 if coin >= 0 else 4.4), s + (4.15 if coin <= 0 else 4.4)
    for z0, z1, nm in ((0, SOCLE, 'plinthe'), (E1, ET1, 'dé'), *(() if lescot else ((E2, ET2, 'dé'),))):
        for d in (-1, 1):                                                            # stylobate d'un seul tenant sous chaque couple
            u, v = sorted((s + d * 1.42, s + d * (4.15 if d * coin <= 0 else 4.4))); f.bloc(u, v, 0, p + 0.52, z0, z1, 'plinthe', 'sgdh', (u, z0, u + 4, z1))
            if z0: [f.piedestal(s + c, p + 0.52, z0, z1, 0.46, 0.09) for c in C if c * d > 0]
        if z0: f.rect(s - 1.42, s + 1.42, z0, z1, p, 'plinthe', (s - 2, z0, s + 2, z1))
    for d in (-1, 1): f.cote(s + d * 1.42, p - 0.45, p, 0, SOCLE, -d)
    # rez-de-chaussée : porte ; les figures de l'œil-de-bœuf sont dans l'image
    c, y = (s - 1.5, SOCLE, s + 1.5, 5.7), 5.7; f.rect(s - 1.5, s - 0.85, SOCLE, y, p, 'porte', c); f.rect(s + 0.85, s + 1.5, SOCLE, y, p, 'porte', c); f.rect(s - 0.85, s + 0.85, SOCLE + 2.5, y, p, 'porte', c); f.rect(s - 1.5, s + 1.5, y, CHAP, p, FIGURES[k if lescot or s < 0 else (k + 1) % 3], (s - 1.5, y, s + 1.5, CHAP))
    for d in (-1, 1): f.rect(*sorted((s + d * 0.85, s + d * 1.42)), 0, SOCLE, p, 'pierre', (s - 2, 0, s + 2, 4)); f.cote(s + d * 0.85, p - 0.45, p, 0, SOCLE + 2.5, -d, 'pierre', None if f.clair and -d * f.S[0] > 0.05 else '-dos')
    f.dessus(s - 0.85, s + 0.85, p - 0.45, p, SOCLE + 2.5, bas=True); f.plan([(s - 0.85, 0.3), (s + 0.85, 0.3), (s + 0.85, 4.3), (s - 0.85, 4.3)], p - 0.45, 'bois', (s - 0.85, 0.3, s + 0.85, 4.3), None if f.clair else '-dos'); f.bloc(s - 1.1, s + 1.1, p - 0.45, p + 0.62, 0, 0.16, 'plinthe', 'sgdh'); f.bloc(s - 1.0, s + 1.0, p - 0.45, p + 0.25, 0.16, 0.32, 'plinthe', 'sgdh'); f.fronton(s, 1.3, SOCLE + 2.9, 0.66, p, 0.4)
    f.baie(s, 0.9, ET1 + 0.06, ET1 + 4.4, s - 1.5, s + 1.5, ET1, CHAP2, p, 0.42, 'baiea2', ('croisee', 'croisee2')[k % 2], (s - 1.55, ET1, s + 1.55, CHAP2))
    for i, d in enumerate((-1, 1)):
        m = s + d * 2.78; u, v = m - 0.55, m + 0.55; cx = v if d > 0 else u; e = b if d > 0 else a
        for z0, z1, n, lo, hi in ((SOCLE, CHAP, ('niche-a', 'niche-b')[i], 0.9, 3.6), (ET1, CHAP2, ('niche-c', 'niche-d')[(i + k) % 2], 0.5, 3.1)): loge(f, m, z0, z1, n, lo, hi, p)
        for z0, z1 in ((SOCLE, CHAP), (ET1, CHAP2), *(() if lescot else ((ET2, CHAP3),))): f.rect(*sorted((cx, e)), z0, z1, p, 'pierre', (min(cx, e), z0, min(cx, e) + 4, z0 + 4 * (z1 - z0) / 4)); f.rect(*sorted((s + d * 1.5, s + d * 2.23)), z0, z1, p, 'pierre', (min(s + d * 1.5, s + d * 2.23), z0, min(s + d * 1.5, s + d * 2.23) + 4, z1))
    for c in C: f.colonne(s + c, p + 0.08, SOCLE, CHAP); f.colonne(s + c, p + 0.08, ET1, CHAP2, 0.31, False)
    bouts = ('g' if coin >= 0 else '') + ('d' if coin <= 0 else '')
    for d, k_ in ((-1, 'g'), (1, 'd')):
        if k_ in bouts: [f.cote(s + d * 4.15, 0, p, z0, z1, d) for z0, z1 in ((SOCLE, CHAP), (ET1, CHAP2))]
    f.entablement(a, b, CHAP, E1, p + 0.36, 0.42, 'ent1', bouts); f.entablement(a, b, CHAP2, E2, p + 0.34, 0.5, 'ent2', bouts); [f.rect(s - 0.85, s + 0.85, z, z + 0.72, q, 'marbre', (s - 0.85, z, s + 0.85, z + 0.72)) for z, q in ((CHAP + 0.14, p + 0.40), (CHAP2 + 0.18, p + 0.38))]
    if lescot:                                                                       # attique, grand fronton courbe
        z, c = E2 + 3.3, (s - 4.15, E2, s + 4.15, E2 + 3.3); f.baie(s, 0.79, E2 + 0.42, E2 + 2.6, a, b, E2, z, p + 0.3, 0.32, 'attique-c', 'attique-c', c, c); [f.cote(s + d * 4.15, 0, p + 0.3, E2, z, d) for d, k_ in ((-1, 'g'), (1, 'd')) if k_ in bouts]; arc_l(f, s, 4.35, z, 2.3, p + 0.3, 'fronton-l' if k == 1 else 'fronton-m'); return
    if k == 1:                                                                       # loge ouverte : colonnes dégagées devant un mur en retrait
        q = -0.95
        f.baie(s, 0.9, ET2 + 0.05, ET2 + 3.6, s - 1.55, s + 1.55, ET2, CHAP3, q, 0.3, 'baiea3', 'croisee2'); f.dessus(a, b, q, p + 0.5, ET2); f.dessus(a, b, q, p, CHAP3, bas=True)
        for d in (-1, 1): m = s + d * 2.78; loge(f, m, ET2, CHAP3, 'niche-e', 0.6, 2.7, q); f.rect(*sorted((s + d * 1.55, m - d * 0.55)), ET2, CHAP3, q, 'pierre', None); f.rect(*sorted((m + d * 0.55, s + d * 4.15)), ET2, CHAP3, q, 'pierre'); f.cote(s + d * 4.15, q, 0.0, ET2, CHAP3, -d, ou='-creux')
        for c in C: f.colonne(s + c, p + 0.12, ET2, CHAP3, 0.28, False, tour=(0.0, 2 * math.pi))
    else:
        f.baie(s, 0.9, ET2 + 0.05, ET2 + 3.6, s - 1.5, s + 1.5, ET2, CHAP3, p, 0.38, 'baiea3', 'croisee', (s - 1.55, ET2, s + 1.55, CHAP3))
        for d in (-1, 1): loge(f, s + d * 2.78, ET2, CHAP3, 'niche-e', 0.6, 2.7, p)
        for c in C: f.pilastre(s + c, p, ET2, CHAP3, 0.58, 0.26, fin=False)
    f.entablement(a, b, CHAP3, E3, p + 0.36, 0.55, 'ent3', bouts); balustrade(f, a, b, p + 0.3, bouts)


def loge(f, m, z0, z1, nom, lo, hi, p):
    """Niche : la travée étroite, sa figure en retrait de 25 cm dans une baie."""
    w = 0.36; c = (m - 0.55, z0, m + 0.55, z1); k = (z1 - z0) / A.PIECES[nom][1]; a, b = z0 + lo * k, z0 + hi * k; [f.rect(*q, p, nom, c) for q in ((m - 0.55, m - w, z0, z1), (m + w, m + 0.55, z0, z1), (m - w, m + w, z0, a), (m - w, m + w, b, z1))]
    e = 0.24; f.rect(m - w, m + w, a, b, p - e, nom, c); [f.cote(m + d * w, p - e, p, a, b, -d, 'pierre', '-creux' if -d * f.S[0] < 0.05 or not f.clair else None) for d in (-1, 1)]; f.dessus(m - w, m + w, p - e, p, b, bas=True)


def arc_l(f, s, l, z, h, p, nom='fronton-l', n=10, sail=0.45):
    """Fronton courbe de l'attique : segment de cercle sculpté, corniche épaisse tout autour, dos de plomb."""
    R = (l * l + h * h) / (2 * h); t = math.asin(l / R); P = [(s + R * math.sin(-t + 2 * t * k / n), z + h - R + R * math.cos(-t + 2 * t * k / n)) for k in range(n + 1)]; c = (s - 4.3, z, s + 4.3, z + 2.5); f.plan([(s - l, z), (s + l, z)] + P[::-1], p, nom, c, None if f.clair else '-dos')
    f.bloc(s - l - 0.2, s + l + 0.2, p - 0.4, p + sail, z - 0.32, z, 'plinthe', 'sgdhb', (s - l, z - 0.32, s - l + 8.6, z + 0.0))
    for (a, za), (b, zb) in zip(P, P[1:]):
        m = ((a + b) / 2 - s, (za + zb) / 2 - (z + h - R)); q = math.hypot(*m); nn = (m[0] / q, 0, m[1] / q); o = lambda x, y, e: (x + (x - s) / R * e, y + (y - z - h + R) / R * e); A0, B0, A1, B1 = o(a, za, 0), o(b, zb, 0), o(a, za, 0.38), o(b, zb, 0.38); d = math.dist(A0, B0)
        f.brut([(A0[0], p + sail, A0[1]), (B0[0], p + sail, B0[1]), (B1[0], p + sail, B1[1]), (A1[0], p + sail, A1[1])], (0, 1, 0), 'archivolte', [(0, 0), (d / 5, 0), (d / 5, 1), (0, 1)], None if f.clair else '-dos'); f.brut([(*A0[:1], p, A0[1]), (B0[0], p, B0[1]), (B0[0], p + sail, B0[1]), (A0[0], p + sail, A0[1])], tuple(-v for v in nn), 'plinthe', [(0, 0), (0.3, 0), (0.3, 0.2), (0, 0.2)], '-creux')
        f.brut([(A1[0], -1.6, A1[1]), (B1[0], -1.6, B1[1]), (B1[0], p + sail, B1[1]), (A1[0], p + sail, A1[1])], nn, 'plomb', [(0, 0), (1, 0), (1, 1), (0, 1)])


def balustrade(f, a, b, p, bouts=''):
    n = max(1, round((b - a) / 2.4)); e = (b - a) / n
    for i in range(n): f.rect(a + e * i, a + e * i + e, E3, BAL, p, 'balustre', (a + e * i, E3, a + e * i + e, BAL))
    f.dessus(a, b, p - 0.35, p, BAL); [f.cote(s, p - 1.0, p, E3, BAL, d, 'balustre', ab=(0, 0.4, 0, 1)) for k, s, d in (('g', a, -1), ('d', b, 1)) if k in bouts]


# ------------------------------------------------------------------------------------------------ les pavillons
def pavillon(f, lescot, plat):
    """Pavillon du milieu : trois baies entre colonnes jumelées ; `plat` : la baie du milieu sous linteau (est), sinon en arcade (OSM, photos)."""
    p, X = PP, [-9.3, -8.42, -3.72, -2.88, 2.88, 3.72, 8.42, 9.3]; g = PAV; H3 = E2 if lescot else CHAP3
    for d in (-1, 1):
        for x0, x1 in ((2.42, 4.2), (7.95, g)):                                      # stylobates du rez-de-chaussée, piédestaux d'étage
            u, v = sorted((d * x0, d * x1)); f.bloc(u, v, 0 if x0 > 5 else p - 0.9, p + 0.55, 0, SOCLE, 'plinthe', 'sgdh', (u, 0, u + 4, SOCLE))
            for z0, z1 in ((E1, ET1), *(() if lescot else ((E2, ET2),))): f.bloc(u, v, p, p + 0.55, z0, z1, 'dé', 'sgdh')
        f.cote(d * g, 0, p, 0, H3, d); u, v = sorted((d * 4.2, d * 7.95)); w = d * 6.07
        f.arcade(w, 1.55, 0, NAIS, u, v, CHAP, p, p - SEUIL, 'pierre', (u, 0, u + 8, 8), bas=False)        # baie latérale, ouverte sur le vestibule
        f.rect(u, v, E1, ET1, p, 'plinthe', (u, E1, u + 4, ET1)); f.baie(w, 0.9, ET1 + 0.06, ET1 + 4.4, u, v, ET1, CHAP2, p, 0.42, 'baiea2', 'croisee', (w - 1.875, ET1, w + 1.875, CHAP2)); u2, v2 = sorted((d * 2.4, d * 4.2)); u3, v3 = sorted((d * 7.95, d * g))
        for a, b in ((u2, v2), (u3, v3)):
            for z0, z1 in ((SOCLE, CHAP), (ET1, CHAP2), *(() if lescot else ((ET2, CHAP3),))): f.rect(a, b, z0, z1, p, 'pierre', (a, z0, a + 4, z0 + 4 * (z1 - z0) / 4.0))
        if not lescot: f.rect(u, v, E2, ET2, p, 'plinthe', (u, E2, u + 4, ET2)); f.baie(w, 0.9, ET2 + 0.05, ET2 + 3.6, u, v, ET2, CHAP3, p, 0.38, 'baiea3', 'croisee2', (w - 1.875, ET2, w + 1.875, CHAP3))
    for x in X:
        f.colonne(x, p + 0.1, SOCLE, CHAP, 0.35); f.colonne(x, p + 0.1, ET1, CHAP2, 0.32, False)
        if not lescot: f.colonne(x, p + 0.08, ET2, CHAP3, 0.3, False)
    r = PASSE
    if plat: f.dessus(-2.42, 2.42, SEUIL, p, CHAP, bas=True); [f.cote(d * 2.42, SEUIL, p, 0, CHAP, -d, ou='-creux') for d in (-1, 1)]
    else: f.arcade(0, r, 0, CHAP - r - 0.4, -2.42, 2.42, CHAP, p, p - SEUIL, 'pierre', (-4, 0, 4, 8), bas=False)
    f.entablement(-g, g, CHAP, E1, p + 0.42, 0.45, 'ent1', 'gd'); f.entablement(-g, g, CHAP2, E2, p + 0.4, 0.55, 'ent2', 'gd')
    c = (-1.65, E1 + 0.1, 1.65, 16.6); f.arcade(0, 1.5, E1, 14.95, -2.42, 2.42, CHAP2, p, 0.5, 'pierre', (-2.42, E1, 5.58, E1 + 8)); f.rond(0, 1.5, E1, 14.95, CHAP2, p - 0.5, 'cintree', c)
    if lescot: horloge(f, p); return
    f.arcade(0, 1.45, E2, 22.45, -2.42, 2.42, CHAP3, p, 0.5, 'pierre', (-2.42, E2, 5.58, E2 + 8)); f.rond(0, 1.45, E2, 22.45, CHAP3, p - 0.5, 'cintree', (-1.6, E2, 1.6, 24.0)); f.entablement(-g, g, CHAP3, E3, p + 0.38, 0.6, 'ent3', 'gd'); grand_fronton(f, g + 0.98, E3, 4.7, p + 0.38, 0.6, 'tympan', 7.0)


def grand_fronton(f, l, z, h, p, sail, nom, fond, k=0.45):
    """Fronton triangulaire : tympan sculpté, rampants en saillie, toit derrière."""
    m = l - sail; f.plan([(-m, z), (m, z), (0, z + h * m / l - 0.1)], p, nom, (-9.5 * m / 9.5, z, m, z + 4.3 * h / 4.7), None if f.clair else '-dos')
    for d in (-1, 1):
        q = math.hypot(l, h); n = (d * h / q, 0, l / q); P = lambda t: (d * l * (1 - t), z + h * t); N = 4
        for i in range(N): (a, za), (b, zb) = P(i / N), P((i + 1) / N); f.brut([(a, p + sail, za - k * 0.2), (b, p + sail, zb - k * 0.2), (b, p + sail, zb + k), (a, p + sail, za + k)], (0, 1, 0), 'ent3', [(0, 0.7), (0.6, 0.7), (0.6, 1), (0, 1)], None if f.clair else '-dos')
        f.brut([(d * l, p, z - k * 0.2), (0, p, z + h - k * 0.2), (0, p + sail, z + h - k * 0.2), (d * l, p + sail, z - k * 0.2)], tuple(-v for v in n), 'plinthe', [(0, 0.2), (1, 0.2), (1, 0.4), (0, 0.4)], '-creux'); f.brut([(d * l, -fond, z + k), (0, -fond, z + h + k), (0, p + sail, z + h + k), (d * l, p + sail, z + k)], n, 'plomb', [(0, 0), (1, 0), (1, 1), (0, 1)])


def horloge(f, p):
    """Au-dessus du deuxième entablement : attique à l'horloge, étage aux huit cariatides sous un triple fronton, dôme carré à terrasse, souches."""
    g, z1 = PAV, E2 + 3.3; q = p + 0.2; c = (-2.6, E2, 2.6, z1); f.rect(-2.6, 2.6, E2, z1, q, 'horloge', c)
    for d in (-1, 1): s = d * 6.17; a, b = sorted((d * 2.6, d * g)); f.baie(s, 0.72, E2 + 0.42, E2 + 2.6, a, b, E2, z1, q, 0.3, 'attique-a', 'attique-a', (s - 3.575, E2, s + 3.575, z1), (s - 2.4, E2, s + 2.4, z1)); f.cote(d * g, -1, q, E2, z1, d)
    f.bloc(-g - 0.35, g + 0.35, 0, q + 0.4, z1, z1 + 0.4, 'plinthe', 'sgdhb', (-g - 0.35, z1, g + 0.35, z1 + 0.4)); z2, z3 = z1 + 0.4, 24.4; r, G = q - 0.6, 9.3
    f.rect(-G, G, z2, z3, r + 0.55, 'plinthe'); f.dessus(-G, G, r - 0.5, r + 0.55, z3); zt = 29.7
    for i, x in enumerate((-5.1, 0, 5.1)):                                           # trois baies cintrées dans l'ombre des cariatides
        a, b = x - 2.55 - (i == 0) * 1.65, x + 2.55 + (i == 2) * 1.65; w = 1.02; f.arcade(x, w, z3, 27.7, a, b, zt, r - 0.35, 0.35, 'pierre', (a, z3, a + 7, z3 + 7), bas=False); f.rond(x, w, z3, 27.7, zt, r - 0.7, 'arcade-h', (x - 1.05, z3 - 0.1, x + 1.05, z3 + 4.5))
    for x in (-8.6, -7.45, -3.12, -1.98, 1.98, 3.12, 7.45, 8.6): cariatide(f, x, r + 0.05, z3, zt)
    f.occulte(-G - 0.6, G + 0.6, zt, 31, r + 1.1); f.entablement(-G, G, zt, 31.0, r + 0.42, 0.6, 'ent3', 'gd'); prof = 17.0
    for d in (-1, 1):
        for i in range(4): a, b = r + 0.42 - prof * (i + 1) / 4, r + 0.42 - prof * i / 4; f.cote(d * G, a, b, 21.5, 26.0, d, ab=(0, 1, 0, 1)); f.cote(d * G, a, b, 26.0, 29.7, d, ab=(0, 1, 0, 0.93)); f.cote(d * (G + 0.3), a, b, 29.7, 31.0, d, 'ent3', ab=(0, 0.9, 0, 1))
        f.dessus(*sorted((d * G, d * (G + 0.6))), r - prof, r + 0.4, 31.0); f.dessus(*sorted((d * G, d * (G + 0.3))), r - prof, r + 0.4, 29.7, bas=True)
    # frontons emboîtés : le grand triangle, le courbe, le petit triangle
    grand_fronton(f, G + 0.6, 31.0, 3.9, r + 0.42, 0.62, 'fronton-h', 3.0)
    for l, z, h, e in ((5.4, 31.05, 1.95, 0.32), (2.6, 31.05, 1.0, 0.5)):
        for d in (-1, 1): L = math.hypot(l, h); f.brut([(d * l, r + 0.42 + e, z), (0, r + 0.42 + e, z + h), (0, r + 0.42 + e, z + h + 0.26), (d * (l + 0.3), r + 0.42 + e, z)], (0, 1, 0), 'archivolte', [(0, 0), (1, 0), (1, 1), (0, 1)], None if f.clair else '-dos'); f.brut([(d * (l + 0.3), r + 0.42, z), (0, r + 0.42, z + h + 0.26), (0, r + 0.42 + e, z + h + 0.26), (d * (l + 0.3), r + 0.42 + e, z)], (d * h / L, 0, l / L), 'plomb', [(0, 0), (1, 0), (1, 1), (0, 1)])
    # dôme carré : quatre pans bombés jusqu'à la terrasse, arêtes de plomb, crête
    pc = r + 0.4 - prof / 2; hx, hp = G - 0.1, prof / 2 - 0.1; tx, tp = hx * DOME_HORLOGE[-1][1], hp * DOME_HORLOGE[-1][1]; Q = [(hx * k, hp * k, 31.0 + h) for h, k in DOME_HORLOGE]; zh = Q[-1][2]
    for (x0, y0, a), (x1, y1, b) in zip(Q, Q[1:]):
        t = math.hypot(b - a, x0 - x1); n0, nz = (b - a) / t, (x0 - x1) / t
        for d in (-1, 1): f.brut([(-x0, pc + d * y0, a), (x0, pc + d * y0, a), (x1, pc + d * y1, b), (-x1, pc + d * y1, b)], (0, d * n0, nz), 'ardoise', [(0, 0), (1, 0), (0.5 + x1 / x0 / 2, 0.6), (0.5 - x1 / x0 / 2, 0.6)]); f.brut([(d * x0, pc - y0, a), (d * x0, pc + y0, a), (d * x1, pc + y1, b), (d * x1, pc - y1, b)], (d * n0, 0, nz), 'ardoise', [(0, 0), (1, 0), (0.5 + y1 / y0 / 2, 0.6), (0.5 - y1 / y0 / 2, 0.6)])
        for d in (-1, 1): v = 0.32; f.brut([(d * (x0 - v), pc + y0 + 0.05, a), (d * (x0 + 0.05), pc + y0 + 0.05, a), (d * (x1 + 0.05), pc + y1 + 0.05, b), (d * (x1 - v), pc + y1 + 0.05, b)], (0, n0, nz), 'plomb', [(0, 0), (1, 0), (1, 1), (0, 1)])
    f.bloc(-tx - 0.35, tx + 0.35, pc - tp - 0.35, pc + tp + 0.35, zh - 0.1, zh + 0.45, 'plomb', 'sgdhbr')
    for s0, s1, p0, p1, h in FAITE_HORLOGE: f.bloc(s0 * tx, s1 * tx, pc + p0 * tp, pc + p1 * tp, zh + 0.45, zh + 0.45 + h, 'crete', 'sgdhr', (s0 * tx, zh + 0.45, s1 * tx, zh + 0.45 + h))
    for x in (-G + 0.5, G - 0.5): f.bloc(x - 0.8, x + 0.8, pc - 1.7, pc + 1.7, 30.0, 42.0, 'cheminee', 'sgdhr'); f.bloc(x - 0.95, x + 0.95, pc - 1.85, pc + 1.85, 41.0, 41.5, 'plinthe', 'sgdhbr')
    f.mat = (0.0, pc, zh + 0.45)


def cariatide(f, s, p, z0, z1):
    """Femme drapée portant un chapiteau : corps modelé par sections, plis et visage dans l'image."""
    h = z1 - z0; k = h / 5.3; f.bloc(s - 0.44, s + 0.44, p - 0.45, p + 0.42, z0, z0 + 0.3, 'plinthe', 'sgdh', (s - 0.44, z0 - 0.4, s + 0.44, z0 + 0.3)); a = z0 + 0.3
    P = [(0.36, 0), (0.33, 0.9), (0.35, 1.9), (0.37, 2.35), (0.27, 2.8), (0.37, 3.3), (0.36, 3.55), (0.13, 3.72), (0.15, 3.85), (0.2, 4.1), (0.12, 4.4)]
    f.ronde(s, p, [(r, a + z * k) for r, z in P], 7, 'drape', (-0.5, math.pi + 0.5), 1.0, aplati=0.86); f.ronde(s, p, [(0.24, a + 4.32 * k), (0.42, z1)], 6, 'chap', (-0.3, math.pi + 0.3))
    for d in (-1, 1): f.brut([(s + d * 0.30, p + 0.1, a + 3.5 * k), (s + d * 0.5, p + 0.12, a + 2.7 * k), (s + d * 0.36, p + 0.3, a + 2.55 * k), (s + d * 0.2, p + 0.32, a + 3.4 * k)], (d * 0.6, 0.8, 0), 'drape', [(0.3, 0.8), (0.3, 0.6), (0.5, 0.58), (0.5, 0.78)])


def comble(f):
    """Comble d'ardoise bombé de l'aile ouest, derrière son chéneau sculpté, crête de plomb au faîte."""
    z = E2 + 3.3
    for d in (-1, 1):
        for a, b in ((17.3, 30.9), (39.2, 52.7)): f.entablement(d * a if d > 0 else d * b, d * b if d > 0 else d * a, z - 0.3, z + 0.1, 0.04, 0.3, 'ent3', dessous=False); n = 6; l = (b - a) / n; [f.rect(*(u := sorted((d * (a + l * i), d * (a + l * i + l)))), z + 0.1, z + 1.0, 0.1, 'cheneau', (u[0], z + 0.1, u[1], z + 1.0)) for i in range(n)]
        P = [(-0.4, z), (-1.5, z + 2.7), (-3.3, z + 4.9), (-5.6, z + 6.2)]
        for (p0, z0), (p1, z1) in zip(P, P[1:]):
            t = math.hypot(z1 - z0, p0 - p1); nb = 11; L = [9.3 + (61.8 - 9.3) * i / nb for i in range(nb + 1)]
            for u, v in zip(L, L[1:]): f.brut([(d * u, p0, z0), (d * v, p0, z0), (d * v, p1, z1), (d * u, p1, z1)], (0, (z1 - z0) / t, (p0 - p1) / t), 'ardoise', [(0, 0), (1, 0), (1, t / 4), (0, t / 4)])
        f.brut([(d * 9.3, -5.6, z + 6.2), (d * 61.8, -5.6, z + 6.2), (d * 61.8, -9.5, z + 2.0), (d * 9.3, -9.5, z + 2.0)], (0, -0.73, 0.68), 'ardoise', [(0, 0), (1, 0), (1, 1), (0, 1)]); f.brut([(d * 9.3, -5.52, z + 6.1), (d * 61.8, -5.52, z + 6.1), (d * 61.8, -5.52, z + 6.75), (d * 9.3, -5.52, z + 6.75)], (0, -1, 0), 'plomb', [(0, 0), (1, 0), (1, 1), (0, 1)])      # le versant de la cour Napoléon
        for i in range(17): u = [9.3 + 3.09 * i, 9.3 + 3.09 * i + 3.09]; u = sorted(d * v for v in u); f.rect(*u, z + 6.1, z + 6.75, -5.5, 'crete', (u[0], z + 6.1, u[1], z + 6.9))
        for x in (31.5, 48.0): f.bloc(d * x - 0.9, d * x + 0.9, -6.6, -4.8, z + 4.5, z + 8.4, 'cheminee', 'sgdhr', (d * x - 0.9, z + 2.4, d * x + 0.9, z + 8.4))


def vestibule(f, G):
    """Derrière les trois baies : la nef du passage entre deux rangs de colonnes jumelées, deux bas-côtés à plafond de caissons, une grande porte au fond
    de chacun, lanterne pendue au milieu (photo du passage de l'ouest)."""
    r, zs, g, z1 = 2.42, 5.3, 7.9, 7.7; P = f.monde; X = 3.62
    for d in (-1, 1):
        R = lambda s: sorted((d * s[0], d * s[1])); l = (FOND - SEUIL) / -3; m = (X + g) / 2 * d
        for p in COLONNES: f.colonne(d * 3.02, p, 0.0, zs, 0.36, False, haut=0.6, tour=(0.0, 2 * math.pi)); f.bloc(*R((2.52, 3.52)), p - 0.5, p + 0.5, 0, 0.14, 'plinthe', 'sgd')
        for i in range(3):                                                           # architrave des colonnes, mur du dehors, caissons du plafond
            a, b = SEUIL - l * i, SEUIL - l * i - l; f.dessus(*R((r, X)), b, a, zs, 'ent1', bas=True); f.cote(d * X, b, a, zs, z1, d, 'ent1', '-creux', (0, 0.42, 0, 1)); f.cote(d * g, b, a, 0, 3.85, -d, 'pierre', '-dos' if i == 0 else '-creux', (0, 0.5, 0, 0.96)); f.cote(d * g, b, a, 3.85, z1, -d, 'pierre', '-creux', (0, 0.5, 0, 0.96))
            for u, v in ((X, (X + g) / 2), ((X + g) / 2, g)): s0, s1 = R((u, v)); f.brut([(s0, b, z1), (s1, b, z1), (s1, a, z1), (s0, a, z1)], (0, 0, -1), 'voute', [(0, 0), (1, 0), (1, 1), (0, 1)], '-creux')
        # fond : mur, porte à deux vantaux dans son chambranle
        s0, s1 = R((r, g)); f.rect(s0, s1, 0, 3.85, FOND, 'pierre', (s0, 0, s0 + 8, 4), '-creux'); f.rect(s0, s1, 3.85, z1, FOND, 'pierre', (s0, 3.85, s0 + 8, 7.85), '-creux'); f.plan([(m - 1.25, 0), (m + 1.25, 0), (m + 1.25, 4.8), (m - 1.25, 4.8)], FOND + 0.10, 'bois', (m - 1.25, 0, m + 1.25, 4.8), '-creux')
        for a, b, c, e in ((-1.6, -1.25, 0, 5.15), (1.25, 1.6, 0, 5.15), (-1.25, 1.25, 4.8, 5.15), (-1.85, 1.85, 5.15, 5.5)): f.bloc(m + a, m + b, FOND, FOND + (0.42 if c > 5 else 0.22), c, e, 'plinthe', 'sgdb', None)
        # le dedans du mur de façade, percé de la baie latérale
        w, q, n = d * 6.07, 1.55, 8; A_ = [(w + q * math.cos(math.pi * k / n), NAIS + q * math.sin(math.pi * k / n)) for k in range(n + 1)]
        def dos(Q): c = min(s for s, _ in Q); f.brut([(s, SEUIL, z) for s, z in Q], (0, -1, 0), 'pierre', [((s - s0) / 8, max(0.0, z % 3.9 / 4 if max(k for _, k in Q) - min(k for _, k in Q) < 3.9 else z / 8)) for s, z in Q], '-creux')
        for a, b in ((s0, w - q), (w + q, s1)): dos([(a, 0), (b, 0), (b, NAIS), (a, NAIS)]); dos([(a, NAIS), (b, NAIS), (b, z1), (a, z1)])
        for a, b in zip(A_, A_[1:]): dos([b, a, (a[0], z1), (b[0], z1)])
    # lanterne : tige, chapeau, six vitres dans leur monture, culot
    x, y, _ = P(0, (SEUIL + FOND) / 2, 0); lanterne(G, x, y, 5.15, 1.0); G.prisme(x, y, 0.02, 0.02, 6.0, 7.7, 4, FER)
    for d in (-1, 1): x, y, _ = P(d * 3.02, LAMPE, 0); G.prisme(x, y, 0.17, 0.12, 0, 0.75, 6, FER, True); G.prisme(x, y, 0.055, 0.045, 0.75, 2.75, 5, FER); G.prisme(x, y, 0.05, 0.10, 2.75, 2.87, 5, FER); lanterne(G, x, y, 3.2, 0.8)       # et ses réverbères entre les colonnes


def lanterne(G, x, y, z, k):
    """Lanterne à six pans (milieu en `z`, `k` : taille) : verre clair, monture sombre, chapeau à boule."""
    G.prisme(x, y, 0.20 * k, 0.29 * k, z - 0.42 * k, z + 0.30 * k, 6, (232, 220, 190)); G.prisme(x, y, 0.36 * k, 0.10 * k, z + 0.30 * k, z + 0.62 * k, 6, FER, True); G.prisme(x, y, 0.07 * k, 0.05 * k, z + 0.62 * k, z + 0.85 * k, 5, FER, True); G.prisme(x, y, 0.06 * k, 0.24 * k, z - 0.56 * k, z - 0.42 * k, 6, FER)
    for i in range(6):
        t = math.pi / 3 * i; c, s = math.cos(t), math.sin(t); u = 0.022 * k; Q = [(x + c * a - s * b, y + s * a + c * b, h) for a, b, h in ((0.215 * k, -u, z - 0.42 * k), (0.215 * k, u, z - 0.42 * k), (0.305 * k, u, z + 0.30 * k), (0.305 * k, -u, z + 0.30 * k))]; G.plan(Q, FER, (c, s, 0))


PYRAMIDE = ('louvre-eau', 'louvre-ossature', 'louvre-verre', 'louvre-chassis')
X_REPLI, D_DALLES = 1316.5, 2.55                      # la cour Napoléon fermée s'arrête là ; ouvert, son dallage s'avance dans le passage jusqu'à 2,55 m de la porte


def dalles_passage(m, cat):
    """Le dallage de `louvre` recouvre celui d'ici sur 6 m de passage : coupé à la porte (v4), le pavé sombre s'éclaircissait d'un coup à l'ouverture (B883, comme B909).
    À 2 cm du sol là où l'on marche (les pieds n'y entrent pas), remonté à sa hauteur sur les 50 cm d'avant la barrière."""
    P = VO.Paquet('louvre'); A, idx = P.maille('louvre-sol'); q = Maille({a: b.shape[1] for a, b in A.items()}); q.a = {a: b.reshape(-1).tolist() for a, b in A.items()}; q.idx = idx.tolist()
    c, s = cat['nx'], cat['ny']
    for e in trancher(trancher(q, 'x', X_REPLI)[1], 'x', X_REPLI + 0.5):
        p = np.array(e.a['position']).reshape(-1, 3); x, y = p[:, 0] - cat['x'], -p[:, 2] - cat['y']; e.a['position'] = np.stack([x * c + y * s, p[:, 1], x * s - y * c], 1).reshape(-1).tolist()      # repère de la porte
        for axe_, v, cote in (('x', D_DALLES, 0), ('z', -2.6, 1), ('z', 2.6, 0)): e = trancher(e, axe_, v)[cote]
        p = np.array(e.a['position']).reshape(-1, 3); x = cat['x'] + p[:, 0] * c + p[:, 2] * s; z = p[:, 1] + (0.02 - p[:, 1]) * np.clip((x - X_REPLI) / 0.5, 0, 1)
        e.a['position'] = np.stack([x, z, p[:, 2] * c - p[:, 0] * s - cat['y']], 1).reshape(-1).tolist(); VO.joindre(m, e)


def colonnade_au_loin(rl, mailles, textures, mats):
    """T823 : la porte de `colonnade` au bout du passage de l'est : sa barrière, et sa vue le temps qu'elle arrive (voûte, pont du fossé, église)."""
    e = VO.fiches.fiches()['colonnade']['catalogue']; x, y, nx, ny = (e[k] for k in ('x', 'y', 'nx', 'ny')); B = ReliefRenvoi(None, (1, 1, 1), RENVOI, 0.4); u, v = rl.lieu(x, y); RA.barriere(Repere(B, u + 0.6, v, -math.pi / 2), -2.2, 2.2, 0.0); rl.maille(B)
    mailles.append(dict(nom='porte-colonnade', mat='vcFlat', m=B, plans=1)); a = math.degrees(math.atan2(ny, nx)); P = lambda d, l: (x + nx * d - ny * l, y + ny * d + nx * l)
    vues = [(*P(d, l), a + s, 6) for d, l, s in ((-1.5, 0, 0), (-1.5, 1.3, 0), (-1.5, -1.3, 0), (-4, 0, 25), (-4, 0, -25), (-18, 0, 0), (-45, 6, -7), (-45, -6, 7), (-90, 0, 0))]
    VL.poser(mailles, textures, mats, 'colonnade', 'loin-colonnade', vues, murs=VL.porche(x, y, nx, ny, colonnade_palais.PASSE + 0.02, 7.02), sans=('colonnade-masses-fond', 'colonnade-grille', 'colonnade-peinture', 'colonnade-murs', 'colonnade-boutiques', 'du-voisin'), zone=(1464, -90, 1700, 190), sol=(1460, 1600), k=4, k_sol=6)


def passage(f, G, vue):
    """Passage voûté sous un pavillon : caissons, puis murs au-delà du vestibule, grille dorée fermée et la vue derrière. À l'ouest (vue None) il traverse tout ;
    à l'est (vue '', T823) il s'arrête à la porte de `colonnade`, sur l'arc plus étroit et plus bas de sa voûte."""
    vestibule(f, G); r, zs, fin = 2.42, 5.3, -DEDANS if vue else -20.6 if vue is None else -PORTE_E; p0 = SEUIL; n = max(3, round((p0 - fin) / 2.6)); L = [p0 + (FOND - p0) * i / 2 for i in range(3)]; L += [FOND + (fin - FOND) * i / (n - 2) for i in range(1, n - 1)]
    for i, (a, b) in enumerate(zip(L, L[1:])):
        for d in (-1, 1) if a <= FOND else ():
            f.cote(d * r, b, a, 0, 0.9, -d, 'plinthe', '-dos', (0, 0.6, 0.5, 1)); f.cote(d * r, b, a, 0.9, zs, -d, 'pierre', '-dos' if i < 2 else '-creux', (0, 0.65, 0, 1)); f.bloc(*sorted((d * r, d * (r - 0.13))), b - 0.0, b + 0.55, 0, zs, 'pierre', 'sgd') if vue is None and i % 2 else None
            f.cote(d * (r - 0.1), b, a, zs - 0.3, zs, -d, 'ent1', '-dos', (0, 0.5, 0.64, 1))
        for k in range(6):
            t0, t1 = math.pi * k / 6, math.pi * (k + 1) / 6; m = (t0 + t1) / 2; P = lambda t, p: (r * math.cos(t), p, zs + (CHAP - 0.35 - zs) * math.sin(t)); f.brut([P(t0, a), P(t1, a), P(t1, b), P(t0, b)], (-math.cos(m), 0, -math.sin(m)), 'voute', [(0, 0), (1, 0), (1, 1), (0, 1)], '-creux')
    V = [(r * math.cos(math.pi * k / 6), zs + (CHAP - 0.35 - zs) * math.sin(math.pi * k / 6)) for k in range(7)]
    for d in (-1, 1): f.rect(*sorted((d * r, d * 2.6)), 0, CHAP, p0, 'pierre', (-4, 0, 4, CHAP), '-dos')
    for a, b in zip(V, V[1:]): f.plan([b, a, (a[0], CHAP), (b[0], CHAP)], p0, 'pierre', (-2.6, CHAP - 4, 2.6, CHAP), '-dos')      # le mur d'où part la voûte ; cadre plus large qu'elle : à 4 m, le coin de droite lisait le noir voisin sur la feuille (T823)
    if vue == '':
        # l'ébrasement : du berceau d'ici à celui de la Colonnade, un seul plan de pierre, sans jour entre les deux
        k = colonnade_palais; J = [(k.PASSE * math.cos(math.pi * i / 10), k.NAIS + k.PASSE * math.sin(math.pi * i / 10)) for i in range(11)]
        for d in (-1, 1): f.rect(*sorted((d * k.PASSE, d * 2.6)), 0, k.NAIS, fin, 'pierre', (-4, 0, 4, 8), '-creux')
        f.rect(-2.6, -k.PASSE, k.NAIS, CHAP, fin, 'pierre', (-4, 0, 4, 8), '-creux'); f.rect(k.PASSE, 2.6, k.NAIS, CHAP, fin, 'pierre', (-4, 0, 4, 8), '-creux')
        for a, b in zip(J, J[1:]): f.plan([b, a, (a[0], CHAP), (b[0], CHAP)], fin, 'pierre', (-4, 0, 4, 8), '-creux')
        return
    if vue is None:
        # T505 : la caméra ouvre les murs du passage ; derrière eux, un mur de pierre qui ne s'ouvre jamais (`-fond`, matériau `plein`), 55 cm plus loin comme aux façades des rues, et des refends qui ferment le palais
        w, L = r + 0.55, [FOND + 0.02 + (fin - 2.9 - FOND) * i / 5 for i in range(6)]
        for d in (-1, 1):
            for a, b in zip(L, L[1:]):
                for z0, z1 in ((0, 4.0), (4.0, CHAP)): f.cote(d * w, b, a, z0, z1, -d, ou='-fond', ab=(0, 1, 0, (z1 - z0) / 4 if z0 == 0 else 1))
            for p in L[::2] + [fin + 4]:
                for n in (-1, 1): f.brut([(d * w, p, 0), (d * 7, p, 0), (d * 7, p, CHAP), (d * w, p, CHAP)], (0, n, 0), 'pierre', [(0, 0), (1, 0), (1, 1), (0, 1)], '-fond')
        # et le dos de la façade de la cour Napoléon autour de sa baie : vu du passage, le ciel passait par-dessus et à côté de l'arche
        ra, zi = 1.5, 4.3; V = [(ra * math.cos(math.pi * k / 8), zi + (5.6 - zi) * math.sin(math.pi * k / 8)) for k in range(9)]      # baie du rez-de-chaussée, `Palais.corps`
        for d in (-1, 1): f.rect(*sorted((d * ra, d * 2.6)), 0, CHAP, fin, 'pierre', (-4, 0, 4, CHAP), '-dos')
        for a, b in zip(V, V[1:]): f.plan([b, a, (a[0], CHAP), (b[0], CHAP)], fin, 'pierre', (-2, CHAP - 4, 2, CHAP), '-dos')
        return
    q = fin + 0.9; f.plan([(-5.5, -0.4), (5.5, -0.4), (5.5, 10.6), (-5.5, 10.6)], fin - 7.0, vue, (-5.5, -0.4, 5.5, 10.6), 'jour'); P = f.monde
    def barre(s0, s1, z0, z1, c): G.plan([P(s0, q, z0), P(s1, q, z0), P(s1, q, z1), P(s0, q, z1)], c, f.vec((0, 1, 0)))
    for z in (0.15, 1.5, 4.3): barre(-r, r, z, z + 0.09, FER)
    for k in range(23): x = -r + 2 * r * k / 22; barre(x - 0.018, x + 0.018, 0.1, 4.9, FER); barre(x - 0.03, x + 0.03, 4.9, 5.12, DORE)
    for x in (-1.6, -0.62, 0.62, 1.6):
        for z in (0.5, 1.9, 3.2): barre(x - 0.24, x + 0.24, z, z + 0.05, DORE); barre(x - 0.24, x + 0.24, z + 0.75, z + 0.8, DORE); G.plan([P(x + a, q + 0.03, z + 0.4 + b) for a, b in ((-0.22, 0), (0, -0.3), (0.22, 0), (0, 0.3))], DORE, f.vec((0, 1, 0)))
    barre(-0.05, 0.05, 0, 5.3, FER)


def front(nom, n, lescot, plat, G, vue):
    f = Front(nom, n); e1, e2, e3 = 0.3, 0.34, 0.4
    for d in (-1, 1):                                                                # occulteurs d'abord : ils découpent les murs
        for a, b in ((17.3, 30.9), (39.2, 52.7)): [f.occulte(d * a, d * b, z, z + 0.4, p) for z, p in ((8.98, 0.1 + e1 + 0.3), (17.95, 0.1 + e2 + 0.3), (25.7, 0.1 + e3 + 0.3)) if not (lescot and z > 20)]
        for s in PILASTRES + [17.0, 31.2, 39.0, 52.9]: [f.occulte(d * s - 0.31, d * s + 0.31, z0, z1, 0.3) for z0, z1 in ((SOCLE, CHAP), (ET1, CHAP2))]
        for s in AVANT:
            [f.occulte(d * s - 4.15 - e, d * s + 4.15 + e, z, z + 0.4, q) for z, q, e in ((8.98, 0.95, 0.4), (17.95, 1.0, 0.5), (25.7, 1.05, 0.5))]; [f.occulte(d * s + c - 0.3, d * s + c + 0.3, z0, z1, 0.55) for c in (-3.68, -1.88, 1.88, 3.68) for z0, z1 in ((SOCLE, CHAP), (ET1, CHAP2), (ET2, CHAP3))]; f.occulte(d * s - 4.15, d * s + 4.15, 0, 27.3, 0.15)
        for x in (2.88, 3.72, 8.42, 9.3): [f.occulte(d * x - 0.3, d * x + 0.3, z0, z1, PP + 0.42) for z0, z1 in ((SOCLE, CHAP), (ET1, CHAP2), (ET2, CHAP3))]
    f.occulte(-PAV, PAV, 0, 26, PP); [f.occulte(-PAV - 0.5, PAV + 0.5, z, z + 0.4, PP + 0.95) for z in (8.98, 17.95, 25.7)]
    for d in (-1, 1):
        for k, s in enumerate(TRAVEES): travee(f, d * s, k, lescot)
        for s in PILASTRES:
            f.bloc(d * s - 0.42, d * s + 0.42, 0.06, 0.34, 0, SOCLE, 'plinthe', 'sgdh', (d * s - 0.42, 0, d * s + 3.58, SOCLE)); f.pilastre(d * s, 0, SOCLE, CHAP); f.piedestal(d * s, 0.04, E1, ET1, 0.42, 0.28); f.pilastre(d * s, 0, ET1, CHAP2, 0.58, 0.22, bas=0.25)
            if not lescot: f.piedestal(d * s, 0.04, E2, ET2, 0.42, 0.24); f.pilastre(d * s, 0, ET2, CHAP3, 0.56, 0.2, fin=False)
        for a, b in ((17.3, 30.9), (39.2, 52.7)):
            u, v = sorted((d * a, d * b)); f.entablement(u, v, CHAP, E1, 0.26, 0.4, 'ent1'); f.entablement(u, v, CHAP2, E2, 0.24, 0.45, 'ent2')
            if not lescot: f.entablement(u, v, CHAP3, E3, 0.24, 0.5, 'ent3'); balustrade(f, u, v, 0.2)
        for k, s in enumerate(AVANT): avant_corps(f, d * s, k, lescot, d if k == 2 else 0)
    pavillon(f, lescot, plat); passage(f, G, vue)
    if lescot: comble(f)
    return f


def ombrer_plan(L, a, b):
    """Au soleil d'un front, ce que l'arête haute (a, b) d'une autre aile cache : les faces y passent dans l'ombre, coupées net au plan du soleil."""
    S = np.array(ZO.VERS_SOLEIL); u = np.array(b, float) - np.array(a, float); n = np.cross(u, S); n /= np.linalg.norm(n); n = -n if n[2] < 0 else n; m, d = L.m[''], L.m['-dos']; P = np.asarray(m.a['position'], float).reshape(-1, 3); P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); H = (P - np.array(a)) @ n
    att = {k: np.asarray(v, float).reshape(len(P), -1) for k, v in m.a.items()}; r = Maille(m.attrs, {}); vu = {}
    def met(c, V):
        k = c.n()
        for v in V:
            q = dict(v)
            if c is d: w = q['normal']; w = np.array([w[0], -w[2], w[1]]); e = min(0.0, -0.02 - w @ S); w = w + e * S; w /= np.linalg.norm(w) or 1; q['normal'] = [w[0], w[2], -w[1]]
            for t in c.a: c.a[t] += list(q[t])
        for i in range(1, len(V) - 1): c.idx += [k, k + i, k + i + 1]
    for t in range(0, len(m.idx), 3):
        T = m.idx[t:t + 3]; h = [H[j] for j in T]; V = [{k: a[j] for k, a in att.items()} for j in T]
        if min(h) >= -1e-4:
            for j in T:
                if j not in vu: vu[j] = r.n(); [r.a[k].extend(att[k][j]) for k in r.a]
                r.idx.append(vu[j])
            continue
        if max(h) <= 1e-4: met(d, V); continue
        bas, haut = [], []
        for i in range(3):
            j = (i + 1) % 3; (haut if h[i] >= 0 else bas).append(V[i])
            if (h[i] >= 0) != (h[j] >= 0): f = h[i] / (h[i] - h[j]); w = {k: V[i][k] + (V[j][k] - V[i][k]) * f for k in att}; haut.append(w); bas.append(w)
        met(r, haut); met(d, bas)
    r.fixes = m.fixes; L.m[''] = r


# ------------------------------------------------------------------------------------------------ sol
class FeuilleCour(FeuilleJardin):
    """Feuille tournée d'un quart : u le long de y, v le long de x, 0,8 fois l'échelle de la place (le shader en tire dalles et pavés : 1,28 m et 8 cm)."""
    def __init__(self, taille, fond):
        self.W, self.H = taille; self.LX, self.LY, self.X0, self.Y0 = 170.4, 275.2, -83.0, -72.0
        self.x = np.broadcast_to((self.X0 + (np.arange(self.H) + 0.5) / self.H * self.LY)[:, None], (self.H, self.W)).copy(); self.y = np.broadcast_to(self.Y0 + (np.arange(self.W) + 0.5) / self.W * self.LX, (self.H, self.W)).copy()
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond; self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 0] = 255; self.ombre = np.zeros((self.H, self.W))


FX, FY, FR, ML, MH = -0.2, -0.8, 8.5, 1.1, 0.4                                       # fontaine : centre, rayon de l'eau (la margelle au contour OpenStreetMap), largeur et hauteur de la margelle
OMBRE = 0.5                                                                          # part de soleil retirée au sol à l'ombre : les quatre fronts clairs l'éclairent (0,62 le rendait presque noir)
PAVE, DALLE = (170, 154, 124), (182, 172, 150)


def peindre(clarte, taille, bancs):
    Fe = FeuilleCour(taille, PAVE); x, y = Fe.x, Fe.y; r = np.random.RandomState(498); W, H = Fe.W, Fe.H; nap = lambda m, g: np.asarray(Image.fromarray((np.random.RandomState(g).rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float) / 255 - 0.5
    d = np.hypot(x - FX, y - FY); bras = (np.abs(y + 0.3) < 9.0) | (np.abs(x) < 9.0); tour = d < 15.5; rive = np.maximum(np.abs(x), np.abs(y)) > 58.2; dalle = bras | tour | rive
    Fe.rgb[dalle] = DALLE; Fe.masque[dalle] = (0, 0, 255, 255)
    # rive de chaque compartiment : un rang de pavés plus sombres, un caniveau clair le long du trottoir
    f = lambda m, s: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), float) / 255; b = f(dalle, 1.6); Fe.rgb[~dalle] *= (1 - 0.35 * np.clip(b * 2, 0, 1))[~dalle][:, None]; Fe.rgb[dalle] *= (1 - 0.10 * np.clip((1 - b) * 2, 0, 1))[dalle][:, None]
    m = np.maximum(np.abs(x), np.abs(y)); Fe.rgb *= (1 - 0.22 * np.exp(-((m - 57.4) / 0.35) ** 2))[..., None]
    pli = np.abs(np.abs(x) - np.abs(y)); Fe.rgb[~dalle] *= (1 - 0.10 * np.exp(-(pli / 0.4) ** 2))[~dalle][:, None]                                         # noues des compartiments, en diagonale
    # usure : la marche use les dalles au milieu des bras et autour du bassin ; suie au pied des murs ; auréoles d'eau
    use = np.exp(-((y + 0.3) / 3.2) ** 2) * (np.abs(x) < 60) + np.exp(-(x / 3.2) ** 2) * (np.abs(y) < 60) + 0.8 * np.exp(-((d - 12.3) / 1.8) ** 2); Fe.rgb *= (1 + 0.07 * np.clip(use, 0, 1) * dalle)[..., None]
    Fe.rgb *= (1 + 0.08 * nap(7.0, 1) + 0.07 * nap(2.2, 2) + 0.10 * nap(0.6, 3))[..., None] * (1 + (0.05 * nap(5.0, 4))[..., None] * np.array([1.0, 0.2, -1.2])); Fe.rgb *= (1 - 0.18 * np.clip((m - 59.2) / 1.4, 0, 1))[..., None]; Fe.rgb *= (1 - 0.16 * np.exp(-((d - 9.5) / 0.5) ** 2))[..., None]
    for _ in range(420): a, c, q = r.rand() * 118 - 59, r.rand() * 118 - 59, 0.12 + 0.3 * r.rand() ** 2; i0, j0 = int((a - Fe.X0) / Fe.LY * H), int((c - Fe.Y0) / Fe.LX * W); s = np.s_[max(0, i0 - 4):i0 + 5, max(0, j0 - 4):j0 + 5]; Fe.rgb[s] *= (1 - 0.18 * np.exp(-((x[s] - a) ** 2 + (y[s] - c) ** 2) / q ** 2))[..., None]
    dedans = np.maximum(np.abs(x), np.abs(y)) > 61; Fe.rgb[dedans] = np.array(DALLE) * 0.9; Fe.masque[dedans] = (0, 0, 255, 255); Fe.rgb *= clarte
    # ombres : ailes, pavillon de l'Horloge et son dôme, balayés le long du soleil
    k = 2; im = Image.new('L', (W * k, H * k), 0); dr = ImageDraw.Draw(im); S = (ZO.SH[0] * ZO.SH[2], ZO.SH[1] * ZO.SH[2]); px = lambda q: Fe.px(*q, k)
    def corps(P, h):
        B = [(a + S[0] * h, b + S[1] * h) for a, b in P]
        for g in [P, B] + [[P[i - 1], P[i], B[i], B[i - 1]] for i in range(len(P))]: dr.polygon([px(q) for q in g], fill=255)
    M = MUR
    corps([(-M - 14, -M - 14), (-M, -M - 14), (-M, M + 14), (-M - 14, M + 14)], 22.6); corps([(-M - 8, -M - 14), (-M - 5.6, -M - 14), (-M - 5.6, M + 14), (-M - 8, M + 14)], 28.4); corps([(-M - 14, -M - 14), (M + 14, -M - 14), (M + 14, -M), (-M - 14, -M)], BAL)
    corps([(-M - 16, -PAV), (-M + PP, -PAV), (-M + PP, PAV), (-M - 16, PAV)], 31.0); [corps([(-M - 7.4 - 8.4 * c, -9.2 * c), (-M - 7.4 + 8.4 * c, -9.2 * c), (-M - 7.4 + 8.4 * c, 9.2 * c), (-M - 7.4 - 8.4 * c, 9.2 * c)], h) for c, h in ((0.96, 33.5), (0.87, 36), (0.72, 38.5), (0.45, 41.8))]; corps([(-PAV, -M - 6), (PAV, -M - 6), (PAV, -M + PP), (-PAV, -M + PP)], 26.5); corps([(-1.5, -M - 6), (1.5, -M - 6), (1.5, -M + PP + 1), (-1.5, -M + PP + 1)], 30.5)
    [corps([(-M - 7, d * 8.2 - 0.8), (-M - 4, d * 8.2 - 0.8), (-M - 4, d * 8.2 + 0.8), (-M - 7, d * 8.2 + 0.8)], 39.6) for d in (-1, 1)]; im = im.filter(ImageFilter.GaussianBlur(1.2)); Fe.ombre = np.asarray(im.resize((W, H), Image.BOX), float) / 255 * OMBRE
    # demi-ombre au pied des murs (le ciel y est caché), passages noircis, margelle, bancs
    pied = np.clip((m - 57.5) / 3.6, 0, 1) ** 2; Fe.ombre = np.maximum(Fe.ombre, OMBRE * (np.maximum(np.abs(x), np.abs(y)) > 60.6)); Fe.rgb *= (1 - 0.3 * pied)[..., None]; Fe.rgb[dedans] *= 0.85
    j = Image.new('L', (W * 3, H * 3), 0); d3 = ImageDraw.Draw(j); c = [(FX + (FR + ML) * math.cos(t), FY + (FR + ML) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 48)]; d3.polygon([Fe.px(a + S[0] * 0.55, b + S[1] * 0.55, 3) for a, b in c], fill=170); d3.polygon([Fe.px(a, b, 3) for a, b in c], fill=170)
    for bx, by, vert in bancs: u, v = (0.36, 1.1) if vert else (1.1, 0.36); d3.polygon([Fe.px(a, b, 3) for a, b in ((bx - u, by - v), (bx + u + 0.5, by - v), (bx + u + 0.5, by + v + 0.2), (bx - u, by + v + 0.2))], fill=140)
    Fe.ombre = np.maximum(Fe.ombre, np.asarray(j.resize((W, H), Image.BOX), float) / 255); Fe.ombre = np.round(Fe.ombre * 24) / 24; loin = (np.abs(y) > 68) | (x > 76); Fe.rgb[loin] = 128; Fe.ombre[loin] = 0; return Fe


def margelle(EA, F, E):
    """Margelle ronde, basse et large, au dos bombé (photos du soir et 57780), et le plan d'eau."""
    P = [(ML + 0.08, 0.0), (ML + 0.04, MH * 0.62), (ML - 0.12, MH * 0.94), (ML * 0.45, MH), (0.05, MH * 0.90), (0.0, MH - 0.16)]; C = [(150, 136, 110), (196, 182, 152), (212, 198, 168), (204, 190, 160), (112, 106, 88)]; n = len(E)
    ann = [[(FX + (FR + e) * math.cos(2 * math.pi * i / n), FY + (FR + e) * math.sin(2 * math.pi * i / n), z) for i in range(n + 1)] for e, z in P]; zw = MH - 0.15; uv = lambda p: (p[0] / 9.7, p[1] / 9.7)
    for i in range(n):
        t = 2 * math.pi * (i + 0.5) / n; k = 1 + 0.05 * math.sin(i * 2.7)
        for (r0, z0), (r1, z1), a, b, c in zip(P, P[1:], ann, ann[1:], C): F.plan([a[i], a[i + 1], b[i + 1], b[i]], c, ((z1 - z0) * math.cos(t), (z1 - z0) * math.sin(t), max(0.0, r0 - r1)), k)
        EA.eau.face([(FX, FY, zw), (*E[i], zw), (*E[(i + 1) % n], zw)], (0, 0, 1), uv=[uv((FX, FY)), uv(E[i]), uv(E[(i + 1) % n])])


def gerbes(EA, F, zw):
    """Fontaine : vasque basse sur son pied, jet vertical fin et douze filets qui montent en gerbe et retombent dans l'eau (photos de jour et du soir). Chaque filet
    est deux rubans croisés du matériau des nappes : il se lit de partout sans remplir l'écran."""
    F.prisme(FX, FY, 0.42, 0.30, zw - 0.1, zw + 0.42, 8, (150, 138, 116)); F.prisme(FX, FY, 0.34, 1.05, zw + 0.42, zw + 0.70, 12, (164, 152, 128)); F.prisme(FX, FY, 1.05, 1.0, zw + 0.70, zw + 0.78, 12, (176, 164, 140), True); J = EA.jet
    def ruban(P, L, u, v0):
        k = J.n(); d = 0.0
        for i, p in enumerate(P):
            d += math.dist(p, P[i - 1]) if i else 0.0
            for s in (-1, 1): J.a['position'] += [p[0] + s * L[i][0], p[2] + s * L[i][2], -(p[1] + s * L[i][1])]; J.a['uv'] += [u + 0.05 * (s + 1) * 0.5, v0 + d / 2.6]
        for i in range(len(P) - 1): J.idx += [k + 2 * i, k + 2 * i + 1, k + 2 * i + 3, k + 2 * i, k + 2 * i + 3, k + 2 * i + 2]
    for i in range(12):
        a = 2 * math.pi * i / 12; c, s = math.cos(a), math.sin(a); r0, r1, h = 0.30, 2.75, 2.35; b = zw + 0.75; T = [k / 8 for k in range(9)]; f = lambda t: (r0 + (r1 - r0) * t, b + 4 * h * t * (1 - t) - (b - zw) * t); P = [(FX + c * f(t)[0], FY + s * f(t)[0], f(t)[1]) for t in T]
        for m in (0, 1): ruban(P, [(-s * w, c * w, 0.0) if m else (c * w * 0.6, s * w * 0.6, w * 0.8) for w in (0.022 + 0.060 * t for t in T)], 0.07 * i % 0.9, 0.13 * i)
    for q in range(3): t = math.pi * q / 3; ruban([(FX, FY, zw + 0.7 + 3.1 * k / 4) for k in range(5)], [(math.cos(t) * w, math.sin(t) * w, 0.0) for w in (0.05, 0.07, 0.10, 0.15, 0.05)], 0.2 * q, 0.0)
    n = 16; O = lambda r, z: [(FX + r * math.cos(2 * math.pi * k / n), FY + r * math.sin(2 * math.pi * k / n), z) for k in range(n + 1)]
    for r, e in ((2.75, 0.42), (0.55, 0.30)): ruban(O(r, zw + 0.02 if r > 1 else zw + 0.80), [(e * math.cos(2 * math.pi * k / n), e * math.sin(2 * math.pi * k / n), 0.0) for k in range(n + 1)], 0.3, 0.0)


# ------------------------------------------------------------------------------------------------ le lieu
def construire(nom, fiche):
    st = fiche['paquet']['style']; rl = RepereLieu(*st['repere']); F = ReliefRenvoi(None, (1, 1, 1), RENVOI, 0.4); F.rv = RENVOI; solides = []
    def solide(x, y, hw, hh, tag, z, ca=None, sa=None): s = {'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z}; solides.append({**s, 'ca': round(ca, 4), 'sa': round(sa, 4)} if ca is not None else s)
    fr = [front('ouest', (1, 0), True, False, F, None), front('est', (-1, 0), False, True, F, ''), front('nord', (0, -1), False, False, F, 'vue-n'), front('sud', (0, 1), False, False, F, 'vue-s')]
    ouest, sud, k = (-MUR - 5.6, 28.4), (-MUR, BAL), 90
    for f in fr[1:3]: ombrer_plan(f.L, (ouest[0], -k, ouest[1]), (ouest[0], k, ouest[1]))
    ombrer_plan(fr[1].L, (-k, sud[0], sud[1]), (k, sud[0], sud[1])); mailles, mats = [], A.mats()
    for f in fr:
        for q, m in f.L.m.items():
            if m.tri(): mailles.append(dict(nom='%s-%s%s' % (nom, f.nom, q or '-soleil'), mat='z-carree' + q, m=m))
    # drapeau, bancs de pierre du relevé, lanternes des passages
    s, p, z = fr[0].mat; x, y, _ = fr[0].monde(s, p, z); F.prisme(x, y, 0.07, 0.05, z, z + 7.0, 5, (190, 190, 186))
    for i, c in enumerate(((40, 60, 130), (232, 232, 228), (190, 44, 44))): [F.plan([(x + 0.1 + 0.85 * a, y + 0.16 * math.sin(a * 1.7), b) for a, b in ((i, z + 5.1), (i + 1, z + 5.0), (i + 1, z + 6.7), (i, z + 6.8))], c, (0, v, 0)) for v in (-1, 1)]
    bancs, mobilier = [], []
    for u, v in (rl.lieu(*q) for q in st['bancs']):
        vert = abs(u) > abs(v); w = min(56.6, max(abs(u), abs(v))); u, v = (math.copysign(w, u), v) if vert else (u, math.copysign(w, v)); h = math.atan2(0 if vert else -v, -u if vert else 0); bancs.append((u, v, vert)); R = Repere(F, u, v, h - math.pi / 2)
        R.bloc(-1.1, -0.36, 1.1, 0.36, 0.28, 0.46, (148, 140, 124), 'hsnoe'); [R.bloc(a - 0.24, -0.29, a + 0.24, 0.29, 0, 0.28, (122, 113, 96), 'snoe') for a in (-0.66, 0.66)]; solide(u, v, *((0.36, 1.1) if vert else (1.1, 0.36)), 'zone-banc', 0.46); mobilier.append(['banc-pierre', u, v, h])
    EA = Bassins(F, solide); E = [(FX + FR * math.cos(2 * math.pi * i / 40), FY + FR * math.sin(2 * math.pi * i / 40)) for i in range(40)]; margelle(EA, F, E); gerbes(EA, F, MH - 0.15)
    for a, b in ((0, 1), (math.sqrt(0.5), math.sqrt(0.5)), (1, 0), (math.sqrt(0.5), -math.sqrt(0.5))): solide(FX, FY, FR + ML, (FR + ML) * math.tan(math.pi / 8), 'zone-bassin', MH, *((b, a) if (a, b) != (0, 1) else ()))
    for a in range(4): t = math.pi / 8 + a * math.pi / 4; solide(FX, FY, FR + ML, (FR + ML) * math.tan(math.pi / 16), 'zone-bassin', MH, math.cos(t), math.sin(t))
    # T823 : `zone-pile` tient la caméra (camera-mur.ts) ; en `zone-pavillon` elle entrait entre les colonnes et le décor ouvert les coupait en biais à la profondeur du joueur
    for f in fr:
        def massif(d, a, b, q0, q1): x, y, _ = f.monde(d * (a + b) / 2, (q0 + q1) / 2, 0); hw, hh = (q1 - q0) / 2, (b - a) / 2; solide(x, y, *((hw, hh) if f.nv[0] else (hh, hw)), 'zone-pile', 26)
        for d in (-1, 1):                                                            # piles de la façade, colonnes, murs du vestibule (à l'ouest, jusqu'à la porte)
            for q in ((2.3, 4.52, SEUIL, PP + 0.6), (7.62, 9.85, SEUIL, PP + 0.6), (7.9, 9.85, FOND, SEUIL), (2.42, 9.85, {'ouest': -20.6, 'est': -PORTE_E}.get(f.nom, -DEDANS), FOND), *((2.62, 3.42, p - 0.4, p + 0.4) for p in COLONNES), (2.85, 3.19, LAMPE - 0.17, LAMPE + 0.17)): massif(d, *q)
    Fe = peindre(st.get('clarte', 1.15), st['sol'], bancs); sol = Maille({'position': 3, 'normal': 3, 'uv': 2}); a = MUR + 0.8; sol_perce(sol, Fe.uv, [-a, a], [(-a, a)], [E]); q = lambda x0, y0, x1, y1, z=0: sol.face([(x, y, z * (x == x1)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], (0, 0, 1), uv=[Fe.uv(x, y) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]); c, v = MUR - FOND, 7.95; h = a - 0.06; w = c - 0.06; q(-c, -v, -h, v); q(h, -v, c, v); q(-v, h, v, c); q(-v, -c, v, -h); q(-83, -2.6, -w, 2.6); q(w, -v, MUR + PORTE_E, v, SEUIL_E); q(-2.6, w, 2.6, a + 13); q(-2.6, -a - 13, 2.6, -w)      # 6 cm de recouvrement : bord à bord, le fond perçait en pointillé
    textures = A.textures() + cartes(Fe); mats += [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=st.get('sel', 1)), dict(nom='z-eau', base='eau-bassin', tex={}, coul=[round(v, 4) for v in lin((104, 116, 96))], opac=0.5)]
    cat = fiche['catalogue']; B = ReliefRenvoi(None, (1, 1, 1), RENVOI, 0.4); px, py = rl.lieu(cat['x'], cat['y']); RA.barriere(Repere(B, px - 3.45, py, -math.pi / 2), -2.3, 2.3, 0.0)
    mailles += [dict(nom=nom + '-sol', mat='z-sol', m=sol, ombre=1), dict(nom=nom + '-volumes', mat='vcFlat', m=F), dict(nom=nom + '-eau', mat='z-eau', m=EA.eau), dict(nom=nom + '-jet', mat='nappe-eau', m=EA.jet, ordre=1), dict(nom='porte', mat='vcFlat', m=B)]
    for e in mailles:
        rl.maille(e['m']) if 'normal' in e['m'].a else tourner(rl, e['m']); e['plans'] = 1; pas = {'position': 256, 'normal': 64, 'uv': 4096, 'color': 128}
        for k_, v in e['m'].a.items():
            if k_ in pas: e['m'].a[k_] = (np.round(np.asarray(v) * pas[k_]) / pas[k_]).tolist()
    # T499 : la cour Napoléon par le passage, le temps que `louvre` arrive (reprise au dernier lieu)
    a = math.degrees(math.atan2(cat['ny'], cat['nx'])); P = lambda d, l: (cat['x'] + cat['nx'] * d - cat['ny'] * l, cat['y'] + cat['ny'] * d + cat['nx'] * l)
    ecrans = VL.porche(cat['x'], cat['y'], cat['nx'], cat['ny'], 2.45, 5.6) + VL.porche(*P(-6, 0), cat['nx'], cat['ny'], 2.45, 5.6)
    vues = [(*P(d, l), 180 + a + s, 4) for d, l, s in ((3, 0, 0), (3, 1.3, 0), (3, -1.3, 0), (3, 0, 25), (3, 0, -25), (18, 0, 0), (50, 7, 8), (50, -7, -8), (110, 0, 0))]
    VL.poser(mailles, textures, mats, 'louvre', 'repli', vues, murs=ecrans, en='z-palais-dos', sans=('louvre-jets', 'louvre-horloge', 'louvre-haies', *PYRAMIDE), zone=(-20, -190, 1320, 190), sol=(979, X_REPLI), modeles=[('lampadaire-loin', 'i-lampadaire')], a_part=('z-palais', 'z-palais-ombre'), au_dela={'repli-volumes': 'vcFlat'})
    dalles_passage(next(m for m in mailles if m['nom'] == 'repli-sol')['m'], cat)
    # la pyramide d'un bloc (verre, châssis, charpente, bassins), à sa finesse : sans ses losanges, elle changeait de dessin à la bascule
    VL.poser(mailles, textures, mats, 'louvre', 'repli', vues, k=1, murs=ecrans, sans=('louvre-mur', 'louvre-pierre', 'louvre-horloge', 'louvre-jets', 'louvre-haies'), zone=(960, -160, 1311, 180), entiers=PYRAMIDE)
    VL.poser(mailles, textures, mats, 'louvre', 'repli', vues, k=1, murs=ecrans, sans=('louvre',), au_dela={'repli-ajoure': 'z-repli-ajoure', 'repli-arc-dos': 'z-repli-arc-dos'}, entiers=('repli-arc-dos',))      # les ailes et l'arc, au-delà de la pyramide
    colonnade_au_loin(rl, mailles, textures, mats)
    for b, w in zip(cat['aire'], aire()): assert max(abs(i - j) for i, j in zip(b, rl.boite(w))) < 0.02, ('aire de la fiche', rl.boite(w))
    tr = [[round(v, 2) for v in rl.jeu(*q)] for q in ((-AIRE, -AIRE), (AIRE, -AIRE), (AIRE, AIRE), (-AIRE, AIRE))]
    vie = {'gens': [], 'garees': [], 'mobilier': [[g, *(round(v, 2) for v in rl.jeu(x, y)), round(h + rl.a, 2)] for g, x, y, h in mobilier], 'pelouses': []}
    return {'aire': cat['aire'], 'solides': [rl.solide(s) for s in solides], 'trottoirs': [tr]}, vie, mailles, textures, mats, {'bancs': len(bancs), 'solides': len(solides)}, [VL.arbres_loin('louvre', 'repli-arbres', 'repli-arbres')]


# le passage de l'ouest a la largeur de l'arcade côté Napoléon (`louvre`) : une boîte plus large y laissait une marche où le joueur s'arrêtait (T499)
def aire(): return [(0, 0, AIRE, AIRE), (-(MUR + 20.4) + 14, 0, 14.0, 1.7), (MUR + 1.2, 0, 4.6, 2.1), (0, MUR + 1.2, 2.1, 4.6), (0, -MUR - 1.2, 2.1, 4.6)] + [(u * (MUR + 0.7), v * (MUR + 0.7), *((4.4, 7.4) if u else (7.4, 4.4))) for u, v in ((-1, 0), (1, 0), (0, 1), (0, -1))]


def cartes(Fe):
    plein, demi, m = Fe.plans(); W, H = Fe.W, Fe.H; return [dict(nom='sol', l=W, h=H, c=2, data=plein.tobytes(), plans=1, rep=1, aniso=8), dict(nom='sol-c', l=W // 2, h=H // 2, c=2, data=demi.tobytes(), plans=1, rep=1, aniso=4), dict(nom='sol-m', l=W // 2, h=H // 2, c=4, data=m.tobytes(), plans=1, rep=1, aniso=1)]


def tourner(rl, m): m.a['normal'] = [0.0] * len(m.a['position']); rl.maille(m); del m.a['normal']
