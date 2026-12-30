"""`invalides` (T786, T787) : l'Hôtel des Invalides, de la grille du fossé au pied du Dôme. Le brouillon commun donne les arbres et la ville
autour ; le fossé, la façade nord, la cour d'honneur, l'église des Soldats et le Dôme sont dessinés ici, à la place des emprises d'OpenStreetMap (le
contour de l'hôtel n'a pas de trous : ses cours seraient pleines). Pierre claire dans la pierre des quais (`t111-quai` : joints, grain), le reste
en couleurs lisses (`vcFlatP`), une maille par tiers du parcours. Cotes et sources : docs/details-invalides.md.
Repère de la fiche : y vers le Dôme (x = 0 sur l'axe), x vers l'ouest."""
import json, math, os

import numpy as np

import brouillon as B
import facades as FC
import gare as GA
import esplanade_decor as DE
import invalides_abords as AB
import invalides_atlas as AT
import invalides_decor as DI
import zones_outils as ZO
from invalides_dome import Dome
from invalides_facades import ARDOISE, COUR, FOND, HAUT, NORD, OR, PALE, PIERRE, PLOMB, QUAI, SALE, SUD, Facades, Feuille
from invalides_notables import Notables
from repere import Repere, oreilles
from zones_outils import ReliefRenvoi, lin

# axe du lieu en mètres du jeu : origine et direction (vers le Dôme)
O, D = (-200.0, -965.0), (0.36488, -0.93106)
BRIQUE, HERBE_FOSSE = (150, 96, 76), (112, 134, 66)
# les murs du fossé et les parapets prennent les joints et le grain des quais ; aux façades les mêmes joints, plus gros que nature, faisaient de la brique
PIERRES = {QUAI}
# le fossé à l'est de l'axe (l'autre est son miroir) : contrescarpe relevée, escarpe redressée le long de l'aire ; fond à l'estime
FOSSE = [(6.6, 15.5), (50.0, 15.5), (50.0, 23.4), (109.0, 33.0), (109.0, 150.0), (102.0, 150.0), (102.0, 40.0), (41.0, 40.0), (41.0, 26.0), (11.8, 26.0), (11.8, 25.0), (6.6, 25.0)]
FOND_FOSSE = -4.0
# les pelouses de l'avant-cour et du parterre sud (relevé), à l'est de l'axe
PELOUSES = [
    [(52.9, 138.6), (52.2, 139.9), (24.0, 140.0), (23.2, 137.4), (20.1, 131.3), (15.9, 126.4), (11.5, 123.5), (7.6, 121.8), (7.6, 59.2), (8.0, 59.2)],
    [(88.9, 119.1), (87.7, 120.2), (23.8, 50.3), (27.0, 46.6), (29.5, 42.8), (89.1, 52.3)],
    [(88.7, 130.9), (88.6, 140.3), (65.1, 140.5), (17.2, 55.4), (19.0, 54.3)],
    [(16.0, 431.0), (32.8, 431.0), (35.5, 434.0), (35.5, 474.0), (13.0, 474.0), (13.0, 434.0)]]
DIAGONALE = [(6.0, 52.0), (57.0, 141.0), (60.0, 151.0), (68.0, 151.0), (64.0, 141.0), (11.0, 47.0)]
# échelle du tambour : douze travées ; les huit paires de colonnes hors des axes portent sur un contrefort


def miroir(P): return [(-x, y) for x, y in P]


def dans(P, x, y):
    """Le point est-il dans le polygone (tableaux admis) ?"""
    r = np.zeros(np.broadcast(x, y).shape, bool)
    for (a, b), (c, e) in zip(P, P[1:] + P[:1]):
        if b != e: r ^= ((b > y) != (e > y)) & (x < (c - a) * (y - b) / (e - b) + a)
    return r


def au_fosse(x, y): return dans(FOSSE, np.abs(x), y)


def couper_y(P, y, s):
    """La part du polygone au-dessus (`s` = 1) ou au-dessous (-1) de `y` ; ici chaque polygone n'est coupé qu'en un morceau."""
    r = []
    for a, b in zip(P, P[1:] + P[:1]):
        if (a[1] - y) * s >= 0: r.append(a)
        if (a[1] - y) * (b[1] - y) < 0: r.append((a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y))
    return r


def hors_hotel(b):
    """Une emprise du relevé qui n'est pas redessinée ici."""
    for x, y in b['s']:
        u = (x - O[0]) * D[0] + (y - O[1]) * D[1]; v = -(x - O[0]) * D[1] + (y - O[1]) * D[0]
        # rien au nord de la porte non plus : le parent (`esplanade`) le dessine et on y marche (test t715-murs)
        if u < 40 or (u < 500 and abs(v) < 145): return False
    return True


class Lit(ReliefRenvoi):
    """Relief dont les faces que le soleil rase reçoivent aussi la lumière renvoyée. La façade sud du Dôme est à 1,4 degré du soleil : juste au-dessus
    du seuil `DOS`, elle n'avait ni soleil ni renvoi et sortait en ardoise. `normales` : une par sommet, pour ce qui est rond ; `ks` : une clarté
    par sommet (ombre de contact, crasse), sans triangle de plus."""
    RASE = 0.30

    def plan(self, pts, c, vers=None, k=1.0, normales=None, ks=None):
        n0 = self.n(); ZO.Relief.plan(self, pts, c, vers, k); a = self.a; i = n0 * 3
        nx, nz, my = a['normal'][i:i + 3]; plein = [v * k for v in lin(c)]; col = a['color'][i:i + 3]
        portee = any(abs(v - p) > 1e-9 for v, p in zip(col, plein))
        for j in range(len(pts)):
            n = normales[j] if normales else (nx, -my, nz); nl = sum(p * q for p, q in zip(n, ZO.VERS_SOLEIL))
            if nz > 0.75: f = [v + (p - v) * self.sol for v, p in zip(col, plein)] if portee else plein
            else:
                m = (1.0 if nz > -0.5 else 0.6) * (1.0 if portee else min(1.0, max(0.0, 1 - nl / self.RASE))); f = [v * (1 + (r - 1) * m) for v, r in zip(col, self.renvoi)]
            q = ks[j] if ks else 1.0; o = i + j * 3; a['color'][o:o + 3] = [v * q for v in f]
            if normales: a['normal'][o:o + 3] = [n[0], n[2], -n[1]]


class Aiguille(Lit):
    """Envoie chaque face vers la maille de sa matière et de son tiers du parcours (`suivre`) : joints des quais, assises pour les murs droits de `PIERRE`, couleurs lisses pour le reste."""
    def __init__(self, ombres):
        super().__init__(ombres, (1, 1, 1), FC.RENVOI, 0.4); self.parts, self.ici = {}, None

    def suivre(self, nom): self.ici = nom

    def poser(self, mat, pts, uvs, n, ks):
        """Une face texturée, dans la feuille de son exposition : une teinte par exposition (`AT.EXPOSITIONS`), sans quoi le ciel bleuit la pierre à l'ombre."""
        q = n[0] / math.sqrt(sum(v * v for v in n)); cle = ('soleil' if q > 0.3 else 'ciel' if q < -0.3 else 'ombre', mat)
        if cle not in self.parts: self.parts[cle] = Feuille(self.o)
        self.parts[cle].poser(pts, uvs, n, ks)

    def plan(self, pts, c, vers=None, k=1.0, normales=None, ks=None):
        if c != PIERRE or normales or not self.assises(pts, vers, k, ks): self.maille('t111-quai' if c in PIERRES else 'vcFlatP').plan(pts, c, vers, k, normales, ks)

    def maille(self, mat):
        if (self.ici, mat) not in self.parts: self.parts[self.ici, mat] = Lit(self.o, self.gain, self.renvoi, self.sol)
        return self.parts[self.ici, mat]

    def assises(self, pts, vers, k, ks):
        """Une face droite de pierre nue : ses assises continuent d'une face à l'autre, elles viennent de la place du point (5,12 × 4 m)."""
        a, b, d = pts[:3]; u, v = [[q[i] - a[i] for i in range(3)] for q in (b, d)]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; l = math.sqrt(sum(q * q for q in n))
        if l < 1e-6 or abs(n[2]) > 0.1 * l: return False
        s = -1 / l if vers and sum(p * q for p, q in zip(n, vers)) < 0 else 1 / l; n = [q * s for q in n]; U = [(p[1] * n[0] - p[0] * n[1]) / 5.12 for p in pts]; m = math.floor(min(U)); self.poser('assises', pts, [(q - m, p[2] / 4.0) for q, p in zip(U, pts)], n, [k * q for q in ks or [1.0] * len(pts)]); return True


class Invalides(Dome, Notables, Facades, B.Brouillon):
    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, d); self.Q = Aiguille(self.O); self.murs_dessines = []; self.ebauche = False

    def fermer_rue(self, u, w):
        """Une barrière sur les seules parts du bord de l'aire qui ne touchent aucun mur dessiné ici."""
        L = math.dist(u, w); n = max(1, round(L)); pt = lambda i: (u[0] + (w[0] - u[0]) * i / n, u[1] + (w[1] - u[1]) * i / n); debut = None
        def mur(i):
            x, y = pt(i + 0.5)
            return any(a - 1.1 <= x <= c + 1.1 and b - 1.1 <= y <= e + 1.1 for a, b, c, e in self.murs_dessines)
        for i in range(n + 1):
            if i < n and not mur(i): debut = i if debut is None else debut
            elif debut is not None:
                a, b = pt(debut), pt(i); debut = None
                GA.barriere(Repere(self.F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide), math.dist(a, b), pas=4.0)

    # --------------------------------------------------------------- briques
    def masse(self, x0, y0, x1, y1, z, hr=0.0, c=PIERRE, z0=0.0, mur=True, faces='snoe', corniche=0.35):
        """Un corps de bâtiment : murs (assombris au pied), corniche et comble d'ardoise à quatre pans le long de son grand côté."""
        Q = self.Q
        for f, a, b, n in (('s', (x0, y0), (x1, y0), (0, -1)), ('n', (x1, y1), (x0, y1), (0, 1)), ('o', (x0, y1), (x0, y0), (-1, 0)), ('e', (x1, y0), (x1, y1), (1, 0))):
            if f in faces: self.pan(a, ((b[0] - a[0]) / (math.dist(a, b) or 1), (b[1] - a[1]) / (math.dist(a, b) or 1)), n, 0, z0, math.dist(a, b), z - 0.5, c, pas=11.0 if mur else 30.0)
        if corniche: Q.bloc(x0 - corniche, y0 - corniche, x1 + corniche, y1 + corniche, z - 0.5, z, PALE, 'b' + 'h' * (not hr) + faces)
        if hr: self.comble(x0 - corniche, y0 - corniche, x1 + corniche, y1 + corniche, z, hr)
        else: Q.bloc(x0, y0, x1, y1, z, z, PLOMB, 'h')
        if mur: self.murs_dessines.append((x0, y0, x1, y1))
        if z0 == 0.0:
            self.O.boite(x0 + 0.3, y0 + 0.3, x1 - 0.3, y1 - 0.3, 0, z - 0.5); self.ombres_poly.append(([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z))

    def comble(self, x0, y0, x1, y1, z, hr, faite=0.0):
        """Quatre pans d'ardoise et leur faîtage de plomb ; `faite` : longueur gardée au faîte d'un pavillon carré."""
        Q = self.Q; e = (min(x1 - x0, y1 - y0) - faite) / 2; h = z + hr
        a, b, c, d = (x0 + e, y0 + e, h), (x1 - e, y0 + e, h), (x1 - e, y1 - e, h), (x0 + e, y1 - e, h)
        p = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        for q, n in (([p[0], p[1], b, a], (0, -1, 1)), ([p[1], p[2], c, b], (1, 0, 1)), ([p[2], p[3], d, c], (0, 1, 1)), ([p[3], p[0], a, d], (-1, 0, 1))):
            u = [v for i, v in enumerate(q) if math.dist(v, q[i - 1]) > 1e-6]; Q.plan(u, ARDOISE, n, ks=[0.86, 0.86] + [1.1] * (len(u) - 2))
        g = 0.22
        if x1 - x0 >= y1 - y0: Q.bloc(a[0], a[1] - g, b[0], c[1] + g, h - 0.1, h + 0.25, PLOMB, 'hsn')
        else: Q.bloc(a[0] - g, a[1], b[0] + g, c[1], h - 0.1, h + 0.25, PLOMB, 'hoe')

    def pan(self, o, t, n, a, z0, b, z1, c, d=0.0, bas=0.8, haut=0.88, pas=11.0):
        """Un mur coupé tous les `pas` mètres (l'ombre portée est cuite au centre de chaque face), plus sombre au pied et sous la corniche."""
        k = max(1, round((b - a) / pas)); zs = [z0, 5.5, z1] if z0 < 0.5 and z1 > 14 and pas < 20 else [z0, z1]
        P = lambda s, z: (o[0] + t[0] * s + n[0] * d, o[1] + t[1] * s + n[1] * d, z)
        for i in range(k):
            u, v = a + (b - a) * i / k, a + (b - a) * (i + 1) / k
            for j, (za, zb) in enumerate(zip(zs, zs[1:])):
                ka, kb = (bas if j == 0 else 1.0), (haut if zb == z1 else 1.0); use = 0.97 + 0.03 * math.sin(7.1 * i + 3.3 * z0 + a)
                self.Q.plan([P(u, za), P(v, za), P(v, zb), P(u, zb)], c, (*n, 0), use, ks=[ka, ka, kb, kb])

    def face(self, o, t, n, a, z0, b, z1, c, d=0.04, k=1.0, ks=None):
        """Un rectangle posé sur un mur : origine `o`, direction `t`, normale `n`, de `a` à `b` le long du mur, `d` en avant."""
        P = lambda s, z: (o[0] + t[0] * s + n[0] * d, o[1] + t[1] * s + n[1] * d, z)
        self.Q.plan([P(a, z0), P(b, z0), P(b, z1), P(a, z1)], c, (*n, 0), k, ks=ks)

    def boite_mur(self, o, t, n, a, z0, b, z1, d0, d1, c, faces='fgdhb', k=1.0):
        """Une boîte accrochée à un mur, de `d0` à `d1` en avant : f face, g et d joues, h dessus, b dessous."""
        P = lambda s, d, z: (o[0] + t[0] * s + n[0] * d, o[1] + t[1] * s + n[1] * d, z); Q = self.Q
        if z1 > HAUT: faces = faces.replace('h', '')
        if 'f' in faces: Q.plan([P(a, d1, z0), P(b, d1, z0), P(b, d1, z1), P(a, d1, z1)], c, (*n, 0), k)
        if 'g' in faces: Q.plan([P(a, d0, z0), P(a, d1, z0), P(a, d1, z1), P(a, d0, z1)], c, (-t[0], -t[1], 0), k)
        if 'd' in faces: Q.plan([P(b, d0, z0), P(b, d1, z0), P(b, d1, z1), P(b, d0, z1)], c, (t[0], t[1], 0), k)
        if 'h' in faces: Q.plan([P(a, d0, z1), P(b, d0, z1), P(b, d1, z1), P(a, d1, z1)], c, (0, 0, 1), k)
        if 'b' in faces: Q.plan([P(a, d0, z0), P(b, d0, z0), P(b, d1, z0), P(a, d1, z0)], c, (0, 0, -1), 0.6 * k)

    def panneau(self, o, t, n, a, b, z0, z1, baies, c=PIERRE, prof=0.5, fond='eglise', seg=4, d=0.0, arc=PALE, bas=0.85):
        """Un mur percé pour de vrai, de `a` à `b` : `baies` = [(centre, demi-largeur, bas, naissance, flèche)], tableaux et cintres rentrés de
        `prof`, au fond un plan `fond`, couleur ou nom de carreau (rien si None)."""
        Q = self.Q; P = lambda s, z, e=0.0: (o[0] + t[0] * s + n[0] * (d - e), o[1] + t[1] * s + n[1] * (d - e), z); N = (*n, 0); s0 = a
        for m, l, zb, zn, fl in sorted(baies):
            if m - l > s0 + 1e-6: self.pan(o, t, n, s0, z0, m - l, z1, c, d, bas)
            s0 = m + l
            if zb > z0 + 1e-6:
                self.face(o, t, n, m - l, z0, m + l, zb, c, d); Q.plan([P(m - l, zb), P(m + l, zb), P(m + l, zb, prof), P(m - l, zb, prof)], PALE, (0, 0, 1))
            A = [(m - l * math.cos(math.pi * j / seg), zn + fl * math.sin(math.pi * j / seg)) for j in range(seg + 1)] if fl else [(m - l, zn), (m + l, zn)]
            for (u, zu), (v, zv) in zip(A, A[1:]):
                Q.plan([P(u, zu), P(v, zv), P(v, z1), P(u, z1)], arc, N)
                Q.plan([P(u, zu), P(v, zv), P(v, zv, prof), P(u, zu, prof)], SALE, (t[0] * (m - (u + v) / 2), t[1] * (m - (u + v) / 2), -l), 0.62)
            for s, e in ((m - l, 1), (m + l, -1)): Q.plan([P(s, zb), P(s, zb, prof), P(s, zn, prof), P(s, zn)], SALE, (t[0] * e, t[1] * e, 0), ks=[0.8, 0.62, 0.62, 0.8])
            V = [(m - l, zb), (m + l, zb), *reversed(A)]
            if isinstance(fond, str): self.carreau(fond, o, t, n, V, (m - l, zb, m + l, max(z for _, z in A)), d - prof, ks=[0.95] * 2 + [0.75] * len(A))
            elif fond: Q.plan([P(m - l, zb, prof), P(m + l, zb, prof)] + [P(u, z, prof) for u, z in reversed(A)], fond, N, ks=[1.15, 1.15] + [0.75] * len(A))
        if b > s0 + 1e-6: self.pan(o, t, n, s0, z0, b, z1, c, d, bas)

    def rond(self, x, y, r0, r1, z0, z1, n, c, k=1.0, ks=None):
        """Un tronc de cône lissé (normales du cercle) : fûts, tambour, plomb du Dôme."""
        s = (r0 - r1) / (z1 - z0); q = math.hypot(1, s); W = [2 * math.pi * i / n for i in range(n + 1)]
        N = [(math.cos(w) / q, math.sin(w) / q, s / q) for w in W]
        for i in range(n):
            (a, b), (e, f) = (N[i][0] * q, N[i][1] * q), (N[i + 1][0] * q, N[i + 1][1] * q); m = (W[i] + W[i + 1]) / 2
            pts = [(x + r0 * a, y + r0 * b, z0), (x + r0 * e, y + r0 * f, z0), (x + r1 * e, y + r1 * f, z1), (x + r1 * a, y + r1 * b, z1)]
            self.Q.plan(pts, c, (math.cos(m), math.sin(m), s), k, [N[i], N[i + 1], N[i + 1], N[i]], ks)

    def colonne(self, x, y, z0, z1, r, n=9, c=PALE, base=True, haute=False):
        """Une colonne : plinthe, fût galbé, chapiteau évasé et son tailloir (`haute` : vue de loin, un seul dé pour les deux)."""
        Q = self.Q; h = r * 1.9
        if base: Q.bloc(x - 1.35 * r, y - 1.35 * r, x + 1.35 * r, y + 1.35 * r, z0, z0 + 0.6 * r, c, 'hsnoe'); self.rond(x, y, 1.2 * r, r, z0 + 0.6 * r, z0 + 1.1 * r, n, c)
        self.rond(x, y, r, 0.86 * r, z0 + (1.1 * r if base else 0), z1 - h, n, c, ks=[0.92, 0.92, 1.0, 1.0]); _ = haute or self.rond(x, y, 0.88 * r, 1.3 * r, z1 - h, z1 - 0.3 * r, 6, c, 0.94)
        q = 1.2 if haute else 1.35; Q.bloc(x - q * r, y - q * r, x + q * r, y + q * r, z1 - (h if haute else 0.3 * r), z1, c, 'snoe')

    def pilastre(self, o, t, n, s, l, z0, z1, d=0.0, e=0.3):
        self.boite_mur(o, t, n, s - l, z0, s + l, z1 - 1.0, d, d + e, PALE, 'fgd'); self.boite_mur(o, t, n, s - l * 1.2, z1 - 1.0, s + l * 1.2, z1, d, d + e * 1.6, PALE, 'fgdb')

    def entablement(self, o, t, n, a, b, z0, z1, d=0.0, saillie=0.9, bouts='gd', modillons=0.0):
        """Architrave, frise en retrait, corniche en saillie sur ses modillons (tous les `modillons` m, 0 : aucun)."""
        h = z1 - z0; zf, zc = z0 + 0.32 * h, z0 + 0.68 * h
        self.boite_mur(o, t, n, a, z0, b, zf, d - 0.6, d + 0.12, PALE, 'fb' + bouts); self.boite_mur(o, t, n, a, zf, b, zc, d - 0.6, d, PIERRE, 'f' + bouts)
        self.boite_mur(o, t, n, a - 0.2, zc, b + 0.2, z1 - 0.13 * h, d - 0.6, d + 0.55 * saillie, PALE, 'fb' + bouts, 0.93)
        self.boite_mur(o, t, n, a - 0.4, z1 - 0.13 * h, b + 0.4, z1, d - 1.2, d + saillie, PALE, 'fbh' + bouts)
        if modillons:
            for i in range(round((b - a) / modillons)): s = a + (i + 0.5) * (b - a) / round((b - a) / modillons); self.boite_mur(o, t, n, s - 0.27, zc - 0.02 * h, s + 0.27, z1 - 0.13 * h, d, d + 0.88 * saillie, PALE, 'fgd')

    def balustrade(self, o, t, n, a, b, z, h=1.1, d=0.0, pas=0.55, e=0.3):
        """Socle, balustres plats et main courante."""
        k = max(1, round((b - a) / pas)); w = (b - a) / k
        self.boite_mur(o, t, n, a, z, b, z + 0.2 * h, d - e, d, PALE, 'fh'); self.boite_mur(o, t, n, a, z + 0.82 * h, b, z + h, d - e, d + 0.05, PALE, 'fhb')
        for i in range(k): self.face(o, t, n, a + (i + 0.24) * w, z + 0.2 * h, a + (i + 0.76) * w, z + 0.82 * h, PALE, d - e / 2)

    def fronton(self, o, t, n, a, b, z0, z1, d=0.0, saillie=0.6, tympan=PIERRE, carreau=None):
        """Tympan en retrait, deux rampants en saillie et leur dessus de plomb jusqu'au mur."""
        P = lambda s, z, e: (o[0] + t[0] * s + n[0] * e, o[1] + t[1] * s + n[1] * e, z); m = (a + b) / 2; Q = self.Q; h = 0.5
        if carreau: self.carreau(carreau, o, t, n, [(a, z0), (b, z0), (m, z1)], (a, z0, b, z1), d, 0.95)
        else: Q.plan([P(a, z0, d), P(b, z0, d), P(m, z1, d)], tympan, (*n, 0), 0.92)
        for u in (a - 0.5, b + 0.5):
            Q.plan([P(u, z0, d + saillie), P(m, z1, d + saillie), P(m, z1 + h, d + saillie), P(u, z0 + h, d + saillie)], PALE, (*n, 0))
            Q.plan([P(u, z0, d), P(m, z1, d), P(m, z1, d + saillie), P(u, z0, d + saillie)], SALE, (0, 0, -1), 0.7)
            Q.plan([P(u, z0 + h, d + saillie), P(m, z1 + h, d + saillie), P(m, z1 + h, d - 2.5), P(u, z0 + h, d - 2.5)], PLOMB, (0, 0, 1))

    def souche(self, x, y, z, lx=1.6, ly=0.8, h=3.0):
        self.Q.bloc(x - lx / 2, y - ly / 2, x + lx / 2, y + ly / 2, z, z + h, BRIQUE, 'snoe'); self.Q.bloc(x - lx / 2 - 0.15, y - ly / 2 - 0.15, x + lx / 2 + 0.15, y + ly / 2 + 0.15, z + h, z + h + 0.35, PALE, 'snoe')

    def bordurer(self, P, l=0.32, h=0.1):
        """La bordure de pierre d'une pelouse : elle cache le bord flou de la feuille de sol."""
        n = len(P); aire = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])); s = 1 if aire > 0 else -1; coins = []
        for i in range(n):
            a, b, c = P[i - 1], P[i], P[(i + 1) % n]; u = [(b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)]; v = [(c[0] - b[0]) / math.dist(b, c), (c[1] - b[1]) / math.dist(b, c)]
            nx, ny = -(u[1] + v[1]) * s, (u[0] + v[0]) * s; q = max(0.35, (nx * nx + ny * ny) / 2); coins.append((b[0] + nx * l / q, b[1] + ny * l / q))
        for i in range(n):
            a, b, c, e = P[i - 1], P[i], coins[i], coins[i - 1]; w = ((b[1] - a[1]) * s, -(b[0] - a[0]) * s, 0)
            self.Q.plan([(*a, h), (*b, h), (*c, h), (*e, h)], PALE, (0, 0, 1), 0.92); self.Q.plan([(*a, 0), (*b, 0), (*b, h), (*a, h)], PALE, w, 0.8)
            self.Q.plan([(*e, 0), (*c, 0), (*c, h), (*e, h)], SALE, (-w[0], -w[1], 0), 0.7)

    # --------------------------------------------------------------- les édifices
    def fosse(self):
        """Le fossé creusé (escarpe, contrescarpe, fond d'herbe), son parapet, ses canons, la grille et les deux pavillons d'entrée."""
        Q = self.Q
        for P in (FOSSE, miroir(FOSSE)):
            s = 1 if P is FOSSE else -1
            for a, b in zip(P, P[1:] + P[:1]):
                if a[1] == b[1] == 150.0: continue
                L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); self.pan(a, t, (-t[1] * s, t[0] * s), 0, FOND_FOSSE, L, 0.0, QUAI, bas=0.55, haut=0.95, pas=12)
            for t in oreilles(P): Q.plan([(*P[i], FOND_FOSSE) for i in t], HERBE_FOSSE, (0, 0, 1), 0.8)
            for a, b in zip(P[:4], P[1:5]):
                L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); self.boite_mur(a, t, (t[1] * s, -t[0] * s), 0, 0, L, 0.5, 0, 0.5, PALE, 'fh'); self.face(a, t, (-t[1] * s, t[0] * s), 0, 0, L, 0.5, PALE, 0.0)
        for x0, y0, x1, y1 in ((-41, 26, -11.8, 27), (11.8, 26, 41, 27), (-102, 40, -41, 41), (41, 40, 102, 41), (-102, 41, -101, 150), (101, 41, 102, 150), (-41, 27, -39.6, 41), (39.6, 27, 41, 41)):
            Q.bloc(x0, y0, x1, y1, 0, 0.95, QUAI, 'snoe', 0.95); Q.bloc(x0 - 0.12, y0 - 0.12, x1 + 0.12, y1 + 0.12, 0.95, 1.2, PALE, 'hsnoe'); self.murs_dessines.append((x0, y0, x1, y1))
        # les parapets du pont sur le fossé, de la porte aux pavillons
        for x0, x1 in ((-6.6, -6.0), (6.0, 6.6)): Q.bloc(x0, 11.6, x1, 25.0, 0, 1.2, QUAI, 'hsnoe'); self.murs_dessines.append((x0, 11.6, x1, 25.0))
        for x, y in [(s * x, 29.1) for s in (-1, 1) for x in range(16, 40, 6)] + [(s * x, 43.1) for s in (-1, 1) for x in range(46, 100, 18)]:
            self.canon(x, y, 0, -1); self.solide(x, y - 0.1, 0.5, 1.9, 'zone-canon', 1.1)
        for x in (-9.0, 9.0):
            self.masse(x - 2.8, 25.0, x + 2.8, 29.5, 5.2, 2.6)
            self.solide(x, 27.25, 2.8, 2.25, 'zone-pavillon', 5.0)
            for a in (-2.35, 2.35): self.boite_mur((x, 25.0), (1, 0), (0, -1), a - 0.35, 0, a + 0.35, 4.7, 0, 0.12, PALE, 'fgd')
            m = (x - 2.8, 25.0), (1, 0), (0, -1); self.carreau('croisee', *m, [(2.05, 1.2), (3.55, 1.2)] + self.arc(2.8, 0.75, 3.3, 0.75, 6)[::-1], (2.05, 1.2, 3.55, 4.05), 0.02, 0.9); self.cadre(*m, 2.8, 0.75, 1.2, 3.3, 0.75, 0.0, 6, 0.24, 0.12, True)
            s = 1 if x > 0 else -1; m = (x - s * 2.8, 27.25), (0, -s), (-s, 0); self.rect('porte', *m, -0.7, 0.05, 0.7, 2.75, 0.02, 0.85); self.cadre(*m, 0, 0.7, 0, 2.75, 0, 0.0, 1, 0.22, 0.12)
        # grille : deux vantaux ouverts contre les côtés du passage
        for x in (-5.9, 5.9):
            self.solide(x, 29.35, 0.12, 2.35, 'zone-grille', 4.2)
            for i in range(22): y = 27.1 + i * 0.215; Q.bloc(x - 0.025, y - 0.025, x + 0.025, y + 0.025, 0.12, 3.9 + 0.25 * math.sin(math.pi * i / 21), ARDOISE, 'oe', 0.6); Q.prisme(x, y, 0.06, 0.0, 3.86 + 0.25 * math.sin(math.pi * i / 21), 4.2 + 0.25 * math.sin(math.pi * i / 21), 3, OR)
            for z in (0.12, 1.2, 3.55): Q.bloc(x - 0.05, 27.0, x + 0.05, 31.7, z, z + 0.09, ARDOISE, 'hsnoe', 0.6)
            for y in (27.0, 31.65): Q.bloc(x - 0.07, y - 0.07, x + 0.07, y + 0.07, 0, 4.0, ARDOISE, 'hsnoe', 0.6); self.rond(x, y, 0.13, 0.05, 4.0, 4.3, 6, OR)
        for P in PELOUSES[:3]: self.bordurer(P); self.bordurer(miroir(P))

    def eglise_soldats(self):
        """La nef de l'église des Soldats et ses bas-côtés, les corridors de Metz et de Nîmes et les ailes basses autour d'eux."""
        self.masse(-7.5, SUD + 8, 7.5, 345.0, 25.8, 9.5, faces='oe'); self.masse(-14.0, SUD + 6, 14.0, 342.0, 15.0, 0, faces='oe')
        # la croupe de la nef descend jusqu'au comble de l'aile sud : depuis la cour, on ne voit que de l'ardoise sous la coupole
        self.Q.plan([(-11.5, SUD + 3.6, 14.5), (11.5, SUD + 3.6, 14.5), (8.0, SUD + 7.9, 25.8), (-8.0, SUD + 7.9, 25.8)], ARDOISE, (0, -1, 0.4), ks=[1.05, 1.05, 1.2, 1.2])
        for s in (-1, 1): self.Q.plan([(s * 11.5, SUD + 3.6, 14.5), (s * 7.5, SUD + 10.0, 14.5), (s * 8.0, SUD + 7.9, 25.8)], ARDOISE, (s, 0.6, 0.3))
        for s in (-1, 1):
            Q = self.Q; Q.plan([(s * 14, SUD + 6, 15.0), (s * 14, 342, 15.0), (s * 7.5, 342, 18.6), (s * 7.5, SUD + 6, 18.6)], ARDOISE, (s, 0, 1))
            self.travees((s * 14.0, SUD + 8), (0, 1), (s, 0), 62.0, [(8.0, 12.0, 1.2, 1.2, 'eglise')], 7.0, seg=5); self.travees((s * 7.5, SUD + 8), (0, 1), (s, 0), 62.0, [(19.4, 22.8, 1.1, 1.1, 'eglise')], 7.0, seg=4)
            self.rond(s * 12.1, 345.0, 4.7, 4.7, 0, 15.0, 12, PIERRE); self.rond(s * 12.1, 345.0, 5.0, 3.6, 15.0, 17.6, 12, PLOMB); self.rond(s * 12.1, 345.0, 3.6, 0.2, 17.6, 19.0, 12, PLOMB)
            # murs du corridor : 32,3 et 37,7 m de l'axe
            for a, b, y0 in ((31.0, 32.4, SUD), (37.6, 39.0, SUD - 9)):
                x0, x1 = sorted((s * a, s * b)); f = 'e' if (s > 0) == (a < 34) else 'o'; self.masse(x0, y0, x1, 338.4, 7.0, 0, PIERRE, faces=('oe'.replace(f, '') if a < 34 else '') + 'sn')
                o, n = (s * (32.4 if a < 34 else 37.6), y0), (s if a < 34 else -s, 0); L = 338.4 - y0; k = round(L / 5.7); self.percer(o, (0, 1), n, 0, L, 0, 7.0, [(L * (i + 0.5) / k, 0.95, 1.2, 4.3, 0, 'croisee_b' if i % 3 == 1 else 'croisee') for i in range(k)], prof=0.3, bas=0.78, cle=a > 34); self.boite_mur(o, (0, 1), n, 0, 5.3, 338.4 - y0, 5.6, 0, 0.12, PALE, 'fhb')
            for x0, y0, x1, y1 in ((39.0, 278.0, 134.0, 292.0), (39.0, 390.0, 134.0, 404.0), (52.0, 292.0, 66.0, 390.0), (50.0, 262.0, 99.0, 278.0), (85.0, FOND, 99.0, 262.0)):
                a, b = sorted((s * x0, s * x1)); self.masse(a, y0, b, y1, 15.0, 5.0, mur=False)
            # les fenêtres des ailes basses qui regardent le Dôme (encadrements : étape 2)
            for o, n, L in (((s * 52.0, 292.0), (-s, 0), 98.0), ((s * 39.0, 404.0), (0, 1), 50.0), ((s * 39.0, 390.0), (-s, 0), 14.0)): self.travees(o, (0, 1) if n[0] else (s, 0), n, L, [(1.4, 4.4, 0.4, 0.85, 'croisee'), (7.4, 10.2, 0, 0.8, 'croisee_b')], 4.9)
            # le revers de l'aile sud de la cour ; il passe au-dessus du corridor, avec son dessous : sans lui on voyait le ciel au travers
            a, b = sorted((s * 8.0, s * 31.0)); self.pan((b, 276.0), (-1, 0), (0, 1), 0, 0, 23.0, 7.0, PIERRE, pas=30.0); self.O.boite(a + 0.3, SUD + 5.3, b - 0.3, 275.7, 0, 13.7)
            a, b = sorted((s * 8.0, s * 39.4)); self.masse(a, SUD + 5, b, 276.0, 14.2, 4.0, z0=7.0, mur=False, faces='n')
            a, b = sorted((s * 31.0, s * 39.0)); Q.plan([(a, SUD - 0.9, 6.95), (b, SUD - 0.9, 6.95), (b, 276.0, 6.95), (a, 276.0, 6.95)], PIERRE, (0, 0, -1), 0.7)

    def dresser(self):
        for nom, faire in (('nord', (self.fosse, self.facade_nord)), ('cour', (self.cour_honneur,)), ('dome', (self.eglise_soldats, self.dome, self.fond_sud))):
            self.Q.suivre(nom)
            for f in faire: f()

    def immeubles_pierre(self):
        """Deux passes : la première ne garde que les volumes qui font de l'ombre, la seconde dessine avec tous les autres déjà là."""
        garde = self.ombres_poly, self.murs_dessines; self.ombres_poly, self.murs_dessines, self.solide = [], [], lambda *a, **k: None
        self.ebauche = True; self.dresser(); self.ebauche = False; del self.solide; self.ombres_poly, self.murs_dessines = garde
        self.Q = Aiguille(self.O); self.O.boite = lambda *a, **k: None; self.dresser(); del self.O.boite
        super().immeubles_pierre()

    # --------------------------------------------------------------- sol
    def hors_chaussee(self):
        """Rien au-dessus du fossé ; une fente de 25 cm, hors d'atteinte, le relie au bord du cadre : une dalle sans trou n'a pas de pont à croiser."""
        x, y = np.abs(self.p.X[None, :]), self.p.Y[:, None]; return ~self.p.chaussee & ~au_fosse(x, y) & ~((x > 108.5) & (np.abs(y - 100.125) < 0.2))

    def nappe(self, sol, xs, rangs, eaux):
        """Le sol à plat, ouvert au-dessus du fossé ; coupé par rang (la feuille est repliée)."""
        x0, x1, y0, y1 = self.p.cadre; r = lambda a, b, c, d: [(a, b), (c, b), (c, d), (a, d)]
        coin = [(50.0, 15.5), (x1, 15.5), (x1, 150.0), (109.0, 150.0), (109.0, 33.0), (50.0, 23.4)]
        for P in (r(x0, y0, x1, 15.5), coin, miroir(coin), r(-6.6, 15.5, 6.6, 25.0), r(-11.8, 25.0, 11.8, 26.0), r(-41, 26, 41, 40), r(-102, 40, 102, 150), r(x0, 150.0, x1, y1)):
            for a, b in rangs:
                C = couper_y(couper_y(P, a, 1), b, -1)
                for t in oreilles(C) if len(C) > 2 else []: sol.face([(*C[i], 0) for i in t], (0, 0, 1), uv=[self.Fe.uv(*C[i]) for i in t])

    def peindre_sol(self):
        """Par-dessus le sol commun : gravier de l'avant-cour et du parterre sud, pavés de l'axe, des diagonales et de la cour, dalles au pied des
        façades, pelouses du relevé, usure (surfaces d'OpenStreetMap : sett, compacted, concrete:plates, pebblestone)."""
        super().peindre_sol(); Fe = self.Fe; x, y, ax = Fe.x, Fe.y, np.abs(Fe.x); r = np.random.RandomState(87)
        def poser(m, c, masque): Fe.rgb[m] = c; Fe.masque[m] = masque
        avant = (y > 26) & (y < NORD); sud = (y > 405) | ((ax > 27) & (y > 338)); cour = (ax < COUR + 4.2) & (y > FOND - 0.5) & (y < SUD + 4)
        gravier = (avant | sud); poser(gravier, B.GRAVIER, (0, 0, B.GRAIN_SABLE, 0))
        poser(avant & (y > 144.2), B.SR.DALLE, (0, 0, 0, 0))
        pave = ((ax < 5.6) & (y > 6) & (y < 170)) | (dans(DIAGONALE, ax, y) & (y < 144.2)) | cour | ((ax > 31) & (ax < 39) & (y > 258) & (y < 340)); poser(pave, B.SR.PAVE, (255, 0, 0, 0))
        # dans la cour : un trottoir de dalles le long des arcades, un caniveau à son bord
        poser(cour & ((ax > COUR - 2.4) | (y < FOND + 2.4) | (y > SUD - 2.4)), B.SR.DALLE, (0, 0, 0, 0))
        bord = np.minimum(np.minimum(COUR - 2.4 - ax, y - FOND - 2.4), SUD - 2.4 - y); Fe.rgb[cour & (np.abs(bord - 0.3) < 0.45)] *= 0.8
        herbe = np.zeros(x.shape, bool)
        for P in PELOUSES: herbe |= dans(P, ax, y)
        raies = 1 + 0.05 * np.sign(np.sin(y * math.pi / 1.6)); v = np.asarray(self.st.get('herbe', B.HERBE), float); Fe.rgb[herbe] = (v * raies[..., None])[herbe]; Fe.masque[herbe] = (0, 0, 255, 0)
        # usure : passage clair au milieu des allées, taches larges, pied des murs
        w = np.exp(-(x / 2.2) ** 2) * ((y > 6) & (y < SUD)); Fe.rgb *= 1 + 0.07 * w[..., None]
        t = B.Image.fromarray((r.rand(max(2, int(Fe.LY / 7)), max(2, int(Fe.LX / 7))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), B.Image.BICUBIC); Fe.rgb *= 1 + ((np.asarray(t, float) / 255 - 0.5) * 0.14 * ~herbe)[..., None] * np.array([1.0, 1.05, 1.2])
        p = lambda *a: B.SR.pied(Fe, *a)
        for s in (-1, 1):
            p(s * 10.3, NORD, s * 98, NORD, 0, -1, 1.6, 0.45); p(s * COUR, FOND, s * COUR, SUD, -s, 0, 1.4, 0.5); p(s * 5, SUD, s * COUR, SUD, 0, -1, 1.4, 0.5); p(s * 5, FOND, s * COUR, FOND, 0, 1, 1.4, 0.5); p(s * 27.4, 345, s * 27.4, 407, s, 0, 1.6, 0.5)
        p(-27, 409, 27, 409, 0, 1, 2.0, 0.5)

    def arbres_releve(self, x0, x1, y0, y1):
        """Les ifs taillés du relevé d'OpenStreetMap ; de la Ville, les tilleuls en mail et le reste espacé ; rien dans le fossé ni dans les cours fermées."""
        haut = lambda x, y: y < 14 or (abs(x) < 101 and 24 < y < 400) or bool(au_fosse(np.array(x), y)); gardes, tous = [], [a for a in self.d['ville']['arbres'] if not haut(*a['p'])]; mail = [a for a in tous if a.get('genre') == 'Tilia' and abs(a['p'][0]) < 50 and a['p'][1] > 410]
        for a in sorted((a for a in tous if a not in mail), key=lambda a: (round(a['p'][1]), a['p'][0])):
            if all(math.dist(a['p'], b['p']) >= 6.0 for b in gardes): gardes.append(a)
        self.d = {**self.d, 'ville': {**self.d['ville'], 'arbres': gardes}}
        super().arbres_releve(x0, x1, y0, y1); DE.mails(self, sorted(mail, key=lambda a: (a['p'][1], a['p'][0])))
        P = PELOUSES + [miroir(P) for P in PELOUSES]; self.vertes = P; DI.meubler(self, P, DI.planter_ifs(self, P)); AB.dresser(self)

    def fond_sud(self):
        """Le parterre sud et, derrière lui, les immeubles de l'avenue de Tourville : un seul front du relevé, hauteur commune, fenêtres posées (il portait à lui seul la feuille de façades)."""
        self.bordurer(PELOUSES[3]); self.bordurer(miroir(PELOUSES[3]))
        o, t, n = (112.5, 469.7), (-1, 0), (0, -1); self.masse(-112.5, 469.7, 112.5, 482.0, 19.9, 4.5, faces='s')
        for i in range(45):
            s = 5.0 * (i + 0.5); self.rect('grand', o, t, n, s - 1.2, 0.1, s + 1.2, 3.9, 0.03, 0.85)
            for z in (5.2, 9.0, 12.8, 16.3): self.rect('croisee_b' if (i * 5 + int(z)) % 4 == 1 else 'croisee', o, t, n, s - 0.65, z, s + 0.65, z + 2.4, 0.03, 0.95)
        for z in (4.4, 8.3, 15.6): self.boite_mur(o, t, n, 0, z, 225.0, z + 0.3, 0, 0.35, PALE, 'fhb')

    def _matieres(self, mailles, textures, mats, copies):
        super()._matieres(mailles, textures, mats, copies)
        # l'atlas des façades communes (11 Mio) ne servait qu'au front du fond, redessiné ici
        mailles[:] = [e for e in mailles if not e['mat'].startswith('z-mur')]; mats[:] = [e for e in mats if not e['nom'].startswith('z-mur')]; pris = {v for e in mats for v in e['tex'].values()}; textures[:] = [e for e in textures if e['nom'] in pris or not e['nom'].startswith('facade')]
        for (ou, mat), m in self.Q.parts.items():
            if ou in AT.EXPOSITIONS: mailles.append(dict(nom='%s-%s-%s' % (self.nom, mat, ou), mat='z-monument-%s-%s' % (mat, ou), m=m))
            else: mailles.append(dict(nom='%s-%s-%s' % (self.nom, ou, {'t111-quai': 'pierre', 'vcFlatP': 'lisse'}[mat]), mat=mat, m=m))
        textures += AT.textures(); mats += AT.MATS; DI.rendre(self, mailles, textures, mats, copies)


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    d = json.load(open(f, encoding='utf-8'))
    d = {**d, 'batiments': [b for b in d['batiments'] if hors_hotel(b)], 'parties': [], 'murs': [], 'grilles': [], 'portails': []}
    E = Invalides(nom, fiche, d); sim, vie, mailles, *reste = E.rendre(); vie['gens'] = [[*(round(v, 2) for v in E.rl.jeu(x, y)), round(h + E.rl.a, 3)] for x, y, h in DI.visiteurs()]
    return (sim, vie, B.CA.retirer(nom, mailles), *reste)
