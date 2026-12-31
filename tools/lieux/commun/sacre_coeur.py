"""La basilique du Sacré-Cœur, seule, avant la butte (`butte`, plus tard) : étape 1 de docs/details-sacre-coeur.md §10, silhouette, façade sud
et dôme, en couleurs de sommet (`vcFlat`) avec ombres portées cuites. Cotes : tools/lieux/butte/sacre-coeur-cotes.json (statut de chaque
cote dans le fichier ; « estime » = à relever). Deux versions : `fin` (près, 32 000 triangles au plus) et grossière (loin, 5 500 au plus).
Repère local : x vers l'est, y vers le nord, origine sur l'axe du grand dôme, z au-dessus du sol du porche (parvis à -3).
Contrôle hors du jeu : python3 -I tools/lieux/commun/sacre_coeur_controle.py"""
import json, math, os

from facades import RENVOI
from zones_outils import Ombres, ReliefRenvoi

COTES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'butte', 'sacre-coeur-cotes.json'), encoding='utf-8'))

# teintes (sRGB) : pierre poussée vers le blanc cassé (§9 : #cfc9b4 au soleil, l'œil la voit plus blanche) ; gris-brun sous les saillies
PIERRE, PALE, GRISE, COUPOLE = (216, 211, 194), (228, 224, 210), (158, 150, 136), (208, 206, 197)
VERRE, SOMBRE, PORTE = (26, 28, 32), (70, 66, 62), (48, 42, 36)
BRONZE, COULURE = (96, 132, 106), (138, 160, 138)
MARCHE = (176, 172, 164)

# repères de plan tirés des cotes (le reste est dit « estimé » là où il est posé)
POR, FH, CHR, TOU = COTES['porche'], COTES['facade_haute'], COTES['edicule_christ'], COTES['tourelles_facade']
CPL, GD = COTES['coupoles'], COTES['grand_dome']
Y_PORCHE, Y_PORTES, Y_FACADE = POR['face_sud_y'], POR['mur_des_portes_y'], FH['y']
X_PORCHE = POR['largeur_au_sol'] / 2
# estimés : demi-largeur des bras (pied du pignon, §4), dessus des terrasses (pied des beffrois), égout des bras, chevet
BRAS, TERRASSE, EGOUT, Z_CHEVET, Y_CHEVET = FH['pignon']['bas'][0], CPL['beffroi_octogonal']['h'][0], FH['pignon']['bas'][1], 14.0, 27.0
PENTE = (FH['pignon']['haut'][1] - FH['pignon']['bas'][1]) / (FH['pignon']['bas'][0] - FH['pignon']['haut'][0])
FAITE = EGOUT + PENTE * BRAS
# contreforts d'angle du porche (estimés) : de X_CONTRE à X_PORCHE, de Y_PORCHE - 0,4 à Y_CONTRE
X_CONTRE, Y_CONTRE = 8.3, -37.9


class Releve(ReliefRenvoi):
    """Relief qui retient une étiquette par triangle (`self.tag`) : les contrôles comptent baies, arcades, lobes et corbeaux sur la géométrie."""
    def __init__(self, O):
        super().__init__(O, (1, 1, 1), RENVOI, 0.4); self.tag, self.tags = '', []

    def plan(self, pts, c, vers=None, k=1.0):
        super().plan(pts, c, vers, k); self.tags += [self.tag] * (len(pts) - 2)


# ------------------------------------------------------------------ plan au sol
def simplifier(P, e):
    """Douglas-Peucker sur un contour fermé."""
    def dp(L):
        if len(L) < 3: return L
        a, b = L[0], L[-1]; l = math.dist(a, b) or 1e-9
        d = [abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l for p in L[1:-1]]; i = max(range(len(d)), key=d.__getitem__)
        return dp(L[:i + 2])[:-1] + dp(L[i + 1:]) if d[i] > e else [a, b]
    # le contour fermé coupé en deux au point le plus loin du premier : une corde de longueur nulle n'a pas de distance
    j = max(range(len(P)), key=lambda q: math.dist(P[0], P[q]))
    return dp(P[:j + 1])[:-1] + dp(P[j:] + [P[0]])[:-1]


def aire(P): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) / 2


def couper(P, y, s):
    """La part du contour où (y' - y) * s >= 0 (Sutherland-Hodgman ; le contour ne coupe la ligne qu'en deux points, vérifié au contrôle)."""
    r = []
    for a, b in zip(P, P[1:] + P[:1]):
        da, db = (a[1] - y) * s, (b[1] - y) * s
        if da >= 0: r.append(a)
        if da * db < 0: t = da / (da - db); r.append((a[0] + t * (b[0] - a[0]), y))
    return r


def oreilles(P):
    """Triangulation d'un polygone simple (oreilles), sens trigonométrique."""
    P = list(P) if aire(P) > 0 else P[::-1]; I = list(range(len(P))); T = []
    def dedans(p, a, b, c):
        s = lambda u, v, w: (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])
        return s(a, b, p) > 1e-9 and s(b, c, p) > 1e-9 and s(c, a, p) > 1e-9
    garde = 0
    while len(I) > 3 and garde < 10000:
        garde += 1; n = len(I)
        for j in range(n):
            ia, ib, ic = I[j - 1], I[j], I[(j + 1) % n]; a, b, c = P[ia], P[ib], P[ic]
            cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if cr < -1e-9: continue
            if cr <= 1e-9: I.pop(j); break
            if any(dedans(P[q], a, b, c) for q in I if q not in (ia, ib, ic)): continue
            T.append((a, b, c)); I.pop(j); break
        else: break
    if len(I) == 3: T.append(tuple(P[q] for q in I))
    return T


def bord(x, y, s):
    """Le contour officiel le plus au dehors sur la verticale x (côté s des y) ou l'horizontale y (côté s des x)."""
    P = COTES['contour_mur_exterieur']['points']; r = []
    for a, b in zip(P, P[1:] + P[:1]):
        if x is not None and (a[0] - x) * (b[0] - x) < 0: r.append(a[1] + (x - a[0]) / (b[0] - a[0]) * (b[1] - a[1]))
        if y is not None and (a[1] - y) * (b[1] - y) < 0: r.append(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]))
    return max(r) if s > 0 else min(r)


# ------------------------------------------------------------------ la basilique
class Basilique:
    def __init__(self, fin=True):
        self.fin = fin; self.O = Ombres(); self.occulteurs(); self.mailles = {}; self.Q = None

    def vers(self, nom):
        if nom not in self.mailles: self.mailles[nom] = Releve(self.O)
        self.Q = self.mailles[nom]; self.Q.tag = ''

    def occulteurs(self):
        """Ce qui porte ombre, en boîtes : corps, bras, porche, coupoles, dôme, campanile."""
        b = self.O.boite
        b(-25.0, -25.4, 25.0, Y_CHEVET, 0, TERRASSE); b(-24.0, Y_CHEVET, 24.0, 46.0, 0, Z_CHEVET)
        b(-BRAS, Y_FACADE, BRAS, 28.0, 0, FAITE - 2.5); b(-21.9, -BRAS, 21.9, BRAS, 0, FAITE - 2.5)
        b(-X_PORCHE, Y_PORCHE, X_PORCHE, Y_PORTES, 6.4, 10.9)
        for sx in (-1, 1):
            b(sx * X_CONTRE, Y_PORCHE - 0.4, sx * X_PORCHE, Y_CONTRE, 0, 11.7)
            for sy in (-1, 1): b(sx * 14.6 - 4.6, sy * 19.5 - 4.6, sx * 14.6 + 4.6, sy * 19.5 + 4.6, TERRASSE, 36.0)
        b(-10.0, -10.0, 10.0, 10.0, TERRASSE, 60.0); b(-7.5, 37.1, 6.9, 51.4, 0, 70.0)

    # --- primitives
    def rond(self, x, y, r0, r1, z0, z1, n, c, rot=0.0, k=1.0):
        """Tronc de cône à n pans plats, normales vers l'extérieur."""
        P = lambda r, i, z: (x + r * math.cos(rot + 2 * math.pi * i / n), y + r * math.sin(rot + 2 * math.pi * i / n), z)
        for i in range(n):
            am = rot + 2 * math.pi * (i + 0.5) / n; v = (math.cos(am), math.sin(am), (r0 - r1) / max(z1 - z0, 1e-6))
            if r1 > 1e-6 and r0 > 1e-6: self.Q.plan([P(r0, i, z0), P(r0, i + 1, z0), P(r1, i + 1, z1), P(r1, i, z1)], c, v, k)
            elif r0 > 1e-6: self.Q.plan([P(r0, i, z0), P(r0, i + 1, z0), (x, y, z1)], c, v, k)
            else: self.Q.plan([(x, y, z0), P(r1, i + 1, z1), P(r1, i, z1)], c, v, k)

    def disque(self, x, y, r, z, n, c, haut=True, rot=0.0):
        P = lambda i: (x + r * math.cos(rot + 2 * math.pi * i / n), y + r * math.sin(rot + 2 * math.pi * i / n), z)
        for i in range(1, n - 1): self.Q.plan([P(0), P(i), P(i + 1)], c, (0, 0, 1 if haut else -1))

    def profil(self, x, y, prof, n, c, rot=0.0):
        """Révolution d'un profil [(z, r)] ; fermé en pointe si le dernier rayon est nul."""
        for (z0, r0), (z1, r1) in zip(prof, prof[1:]): self.rond(x, y, r0, r1, z0, z1, n, c, rot)
        if prof[-1][1] > 1e-6: self.disque(x, y, prof[-1][1], prof[-1][0], n, c, True, rot)

    def boite(self, x0, y0, x1, y1, z0, z1, c, faces='hsnoe', k=1.0): self.Q.bloc(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1), z0, z1, c, faces, k)

    def P(self, o, t, n, u, z, d=0.0):
        """Point d'un plan de façade : origine o, tangente t, normale n (dehors), abscisse u, hauteur z, avancée d."""
        return (o[0] + t[0] * u + n[0] * d, o[1] + t[1] * u + n[1] * d, z)

    def quad(self, o, t, n, u0, z0, u1, z1, c, d=0.0, k=1.0):
        P = self.P; self.Q.plan([P(o, t, n, u0, z0, d), P(o, t, n, u1, z0, d), P(o, t, n, u1, z1, d), P(o, t, n, u0, z1, d)], c, (n[0], n[1], 0), k)

    def caisse(self, o, t, n, u0, z0, u1, z1, d0, d1, c, faces='fgdhb', k=1.0):
        """Boîte posée sur un plan de façade : de d0 à d1 en avant ; f face, g/d côtés, h dessus, b dessous."""
        P = self.P; Q = self.Q
        if 'f' in faces: self.quad(o, t, n, u0, z0, u1, z1, c, d1, k)
        if 'h' in faces: Q.plan([P(o, t, n, u0, z1, d0), P(o, t, n, u1, z1, d0), P(o, t, n, u1, z1, d1), P(o, t, n, u0, z1, d1)], c, (0, 0, 1), k)
        if 'b' in faces: Q.plan([P(o, t, n, u0, z0, d0), P(o, t, n, u1, z0, d0), P(o, t, n, u1, z0, d1), P(o, t, n, u0, z0, d1)], c, (0, 0, -1), k)
        for f, u, s in (('g', u0, -1), ('d', u1, 1)):
            if f in faces: Q.plan([P(o, t, n, u, z0, d0), P(o, t, n, u, z0, d1), P(o, t, n, u, z1, d1), P(o, t, n, u, z1, d0)], c, (t[0] * s, t[1] * s, 0), k)

    def percer(self, o, t, n, u0, u1, z0, z1, trous, c, prof=0.4, fond=VERRE, seg=6, etiquette=None):
        """Mur plan de u0 à u1 et de z0 à z1, percé de baies en plein cintre (uc, demi-largeur, bas, naissance) : tableaux, intrados
        et fond (verre sombre ; None = ouvert, on voit au travers). L'étiquette des fonds sert au comptage."""
        P = self.P; Q = self.Q; trous = sorted(trous); u = u0
        for uc, w, zb, zs in trous:
            if uc - w > u + 1e-6: self.quad(o, t, n, u, z0, uc - w, z1, c)
            if zb > z0 + 1e-6: self.quad(o, t, n, uc - w, z0, uc + w, zb, c)
            # écoinçon au-dessus du cintre : chaque pan d'arc relié au cadre (montant gauche, linteau, montant droit)
            A = [(uc - w * math.cos(math.pi * i / seg), zs + w * math.sin(math.pi * i / seg)) for i in range(seg + 1)]
            L = [(uc - w, zs), (uc - w, z1), (uc + w, z1), (uc + w, zs)]; lg = [math.dist(a, b) for a, b in zip(L, L[1:])]; tot = sum(lg)
            def cadre(f):
                d = f * tot
                for (a, b), l in zip(zip(L, L[1:]), lg):
                    if d <= l + 1e-9: g = d / l if l else 0; return (a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g)
                    d -= l
                return L[-1]
            B = [cadre(i / seg) for i in range(seg + 1)]
            for i in range(seg):
                pts = [P(o, t, n, *A[i]), P(o, t, n, *A[i + 1]), P(o, t, n, *B[i + 1]), P(o, t, n, *B[i])]
                if math.dist(A[i], B[i]) + math.dist(A[i + 1], B[i + 1]) > 1e-6: Q.plan(pts, c, (n[0], n[1], 0))
            # tableaux, appui, intrados
            for s in (-1, 1): Q.plan([P(o, t, n, uc + s * w, zb, 0), P(o, t, n, uc + s * w, zs, 0), P(o, t, n, uc + s * w, zs, -prof), P(o, t, n, uc + s * w, zb, -prof)], GRISE, (-t[0] * s, -t[1] * s, 0))
            if zb > z0 + 1e-6: Q.plan([P(o, t, n, uc - w, zb, 0), P(o, t, n, uc + w, zb, 0), P(o, t, n, uc + w, zb, -prof), P(o, t, n, uc - w, zb, -prof)], c, (0, 0, 1))
            for a, b in zip(A, A[1:]):
                m = ((a[0] + b[0]) / 2 - uc, (a[1] + b[1]) / 2 - zs); l = math.hypot(*m) or 1
                Q.plan([P(o, t, n, *a, 0), P(o, t, n, *b, 0), P(o, t, n, *b, -prof), P(o, t, n, *a, -prof)], GRISE, (-t[0] * m[0] / l, -t[1] * m[0] / l, -m[1] / l))
            if fond is not None:
                Q.tag = etiquette or ''; self.quad(o, t, n, uc - w, zb, uc + w, zs, fond, -prof)
                for a, b in zip(A, A[1:]): Q.plan([P(o, t, n, uc, zs, -prof), P(o, t, n, *a, -prof), P(o, t, n, *b, -prof)], fond, (n[0], n[1], 0))
                Q.tag = ''
            u = uc + w
        if u1 > u + 1e-6: self.quad(o, t, n, u, z0, u1, z1, c)

    def anneau_baies(self, x, y, apo, nb, z0, z1, trous, c, prof, etiquette, seg, rot=0.0):
        """Polygone de nb pans (apothème apo), chaque pan percé de `trous` (abscisses depuis le milieu du pan)."""
        cote = 2 * apo * math.tan(math.pi / nb)
        for i in range(nb):
            w = rot + 2 * math.pi * i / nb; m = (math.cos(w), math.sin(w)); t = (-m[1], m[0]); o = (x + apo * m[0], y + apo * m[1])
            self.percer(o, t, m, -cote / 2, cote / 2, z0, z1, trous, c, prof, VERRE, seg, etiquette)

    # --- les pièces
    def construire(self):
        self.vers('corps'); self.corps()
        self.vers('facade'); self.porche(); self.facade_haute(); self.tourelles()
        self.vers('coupoles'); [self.coupole(sx, sy) for sx in (-1, 1) for sy in (-1, 1)]
        self.vers('dome'); self.dome()
        self.vers('chevet'); self.chevet()
        self.vers('bronzes'); self.figures()
        return self

    def corps(self):
        """Le contour officiel extrudé (terrasse au pied des beffrois, chevet plus bas), bras à pignons, tours des transepts."""
        P = [tuple(p) for p in COTES['contour_mur_exterieur']['points']]; P = simplifier(P, 0.12 if self.fin else 0.4)
        # trois hauteurs : devant le mur haut, le contour officiel est le mur des portes (jusqu'au parapet du porche) ; puis la terrasse ; puis le chevet
        zp = POR['h']['dessus_parapet']; coupes = (Y_FACADE, Y_CHEVET)
        for part, h in ((couper(P, Y_FACADE, -1), zp), (couper(couper(P, Y_FACADE, 1), Y_CHEVET, -1), TERRASSE), (couper(P, Y_CHEVET, 1), Z_CHEVET)):
            if aire(part) < 0: part = part[::-1]
            for a, b in zip(part, part[1:] + part[:1]):
                if any(abs(a[1] - y) < 1e-6 and abs(b[1] - y) < 1e-6 for y in coupes): continue
                l = math.dist(a, b)
                if l < 1e-6: continue
                nx, ny = (b[1] - a[1]) / l, -(a[0] - b[0]) / l
                self.Q.plan([(*a, 0.0), (*b, 0.0), (*b, h), (*a, h)], PIERRE, (nx, ny, 0))
                if self.fin and h > 20 and l > 0.6: self.Q.plan([(*a, h - 0.9), (*b, h - 0.9), (b[0] + nx * 0.3, b[1] + ny * 0.3, h - 0.5), (a[0] + nx * 0.3, a[1] + ny * 0.3, h - 0.5)], GRISE, (nx, ny, -1))
            for a, b, c in oreilles(part): self.Q.plan([(*a, h), (*b, h), (*c, h)], PALE, (0, 0, 1))
        # ressaut au-dessus du mur des portes, de part et d'autre du mur haut
        xs = sorted(a[0] + (Y_FACADE - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) for a, b in zip(P, P[1:] + P[:1]) if (a[1] - Y_FACADE) * (b[1] - Y_FACADE) < 0)
        for x0, x1 in ((xs[0], -BRAS), (BRAS, xs[-1])): self.Q.plan([(x0, Y_FACADE, zp), (x1, Y_FACADE, zp), (x1, Y_FACADE, TERRASSE), (x0, Y_FACADE, TERRASSE)], PIERRE, (0, -1, 0))
        # ressaut entre les deux hauteurs, au-dessus du chevet
        self.Q.plan([(-24.0, Y_CHEVET, Z_CHEVET), (24.0, Y_CHEVET, Z_CHEVET), (24.0, Y_CHEVET, TERRASSE), (-24.0, Y_CHEVET, TERRASSE)], PIERRE, (0, 1, 0))
        # bras : murs hauts jusqu'à l'égout, toits de pierre à deux pans, pignons
        for (x0, y0, x1, y1), long in (((-BRAS, Y_FACADE, BRAS, 0.0), 'y'), ((-BRAS, 0.0, BRAS, Y_CHEVET + 1.0), 'y'), ((-21.9, -BRAS, 0.0, BRAS), 'x'), ((0.0, -BRAS, 21.9, BRAS), 'x')):
            self.boite(x0, y0, x1, y1, TERRASSE, EGOUT, PIERRE, 'oe' if long == 'y' else 'sn')
            if long == 'y':
                for s in (-1, 1): self.Q.plan([(s * BRAS, y0, EGOUT), (s * BRAS, y1, EGOUT), (0, y1, FAITE), (0, y0, FAITE)], PALE, (s, 0, 1))
                for yy, s in ((y1, 1),) if y1 > 1 else ():
                    self.Q.plan([(-BRAS, yy, TERRASSE), (BRAS, yy, TERRASSE), (BRAS, yy, EGOUT), (0, yy, FAITE), (-BRAS, yy, EGOUT)], PIERRE, (0, s, 0))
            else:
                for s in (-1, 1): self.Q.plan([(x0, s * BRAS, EGOUT), (x1, s * BRAS, EGOUT), (x1, 0, FAITE), (x0, 0, FAITE)], PALE, (0, s, 1))
                xx = x0 if x0 < -1 else x1; s = 1 if xx > 0 else -1
                self.Q.plan([(xx, -BRAS, TERRASSE), (xx, BRAS, TERRASSE), (xx, BRAS, EGOUT), (xx, 0, FAITE), (xx, -BRAS, EGOUT)], PIERRE, (s, 0, 0))
        # tours carrées au bout des transepts, terrasse crénelée (photo : x de 21,9 à 25,4, 24,7 m)
        tt = COTES['tours_transept']; zt = tt['h']
        for s in (-1, 1):
            a, b = sorted((s * tt['x'][0], s * 25.0))
            for y0, y1 in ((-BRAS, -BRAS + 3.4), (BRAS - 3.4, BRAS)):
                self.boite(a, y0, b, y1, TERRASSE, zt - 0.8, PIERRE, 'hsnoe'); self.boite(a - 0.2, y0 - 0.2, b + 0.2, y1 + 0.2, zt - 0.8, zt - 0.5, PALE, 'hsnoeb')
                if self.fin:
                    for i in range(3):
                        for (u0, v0, u1, v1) in ((a + i * 1.2, y0 - 0.2, a + i * 1.2 + 0.6, y0 + 0.2), (a + i * 1.2, y1 - 0.2, a + i * 1.2 + 0.6, y1 + 0.2)): self.boite(u0, v0, u1, v1, zt - 0.5, zt, PALE, 'hsnoe')
            # le pignon du bras entre les deux tours
            self.boite(a, -BRAS + 3.4, b, BRAS - 3.4, TERRASSE, EGOUT - 1.0, PIERRE, 'oe' if s < 0 else 'oe')

    def porche(self):
        """Trois arcades (clé à 8,03), une sur chaque côté, contreforts d'angle, 22 corbeaux, parapet ; portes de bronze au fond ; degrés."""
        h = POR['h']; zc, zk, zp = h['corbeaux'], h['cle_intrados'], h['dessus_parapet']; w = POR['ouverture'] / 2; S = (0, Y_PORCHE); t, n = (1, 0), (0, -1)
        seg = 8 if self.fin else 3; ep = 1.0
        self.percer(S, t, n, -X_CONTRE, X_CONTRE, 0, zc, [(x, w, 0.0, zk - w) for x in POR['axes_arcades_x']], PIERRE, ep, None, seg)
        # dos du mur de face (dedans), plafond, sol, mur des portes et ses trois portes
        Yi = Y_PORCHE + ep
        for a, b in ((-X_CONTRE, -5.15 - w), (-5.15 + w, -w), (w, 5.15 - w), (5.15 + w, X_CONTRE)): self.quad((0, Yi), t, (0, 1), a, 0, b, zk, SOMBRE)
        self.Q.plan([(-X_CONTRE, Yi, zk), (X_CONTRE, Yi, zk), (X_CONTRE, Y_PORTES, zk), (-X_CONTRE, Y_PORTES, zk)], SOMBRE, (0, 0, -1))
        self.Q.plan([(-X_CONTRE, Y_PORCHE, 0.01), (X_CONTRE, Y_PORCHE, 0.01), (X_CONTRE, Y_PORTES, 0.01), (-X_CONTRE, Y_PORTES, 0.01)], MARCHE, (0, 0, 1))
        self.quad((0, Y_PORTES), t, n, -X_CONTRE, 0, X_CONTRE, zk, SOMBRE)
        for x in POR['axes_arcades_x']: self.quad((0, Y_PORTES), t, n, x - 1.25, 0, x + 1.25, 5.2, PORTE, 0.03); self.quad((0, Y_PORTES), t, n, x - 1.25, 5.2, x + 1.25, 6.6, GRISE, 0.03)
        # côtés : une arcade de 2,9 m entre le contrefort et le mur de la façade
        ws = POR['arcade_laterale_ouverture'] / 2; yc = (Y_CONTRE + Y_PORTES) / 2
        for s in (-1, 1):
            o = (s * X_PORCHE, 0); ts = (0, -s); u = lambda y: -s * y
            a, b = sorted((u(Y_CONTRE), u(Y_PORTES)))
            self.percer(o, ts, (s, 0), a, b, 0, zc, [(u(yc), ws, 0.0, zk - 0.9 - ws)], PIERRE, ep, None, seg)
            self.Q.plan([(s * X_CONTRE, Y_CONTRE, 0), (s * X_CONTRE, Y_PORTES, 0), (s * X_CONTRE, Y_PORTES, zk), (s * X_CONTRE, Y_CONTRE, zk)], SOMBRE, (-s, 0, 0))
            self.Q.plan([(s * X_CONTRE, Y_CONTRE, zk), (s * X_PORCHE, Y_CONTRE, zk), (s * X_PORCHE, Y_PORTES, zk), (s * X_CONTRE, Y_PORTES, zk)], SOMBRE, (0, 0, -1))
            # contrefort d'angle : à fruit, larmier vers 9 m, socle du cavalier
            x0, x1 = sorted((s * X_CONTRE, s * (X_PORCHE + 0.2)))
            self.boite(x0, Y_PORCHE - 0.4, x1, Y_CONTRE, 0, 9.0, PIERRE, 'snoe'); self.boite(x0 - 0.15, Y_PORCHE - 0.6, x1 + 0.15, Y_CONTRE + 0.15, 9.0, 9.4, PALE, 'hsnoeb')
            self.boite(x0 + 0.15, Y_PORCHE - 0.3, x1 - 0.15, Y_CONTRE - 0.2, 9.4, h['dessus_socles_statues'], PIERRE, 'hsnoe')
            # coulures vertes sous le bronze (§8)
            for i, (dx, l) in enumerate(((0.45, 3.2), (0.9, 5.0), (1.35, 2.4), (1.6, 4.1))):
                if not self.fin and i % 2: continue
                xx = (x0 if s > 0 else x1) + s * dx; zz = h['dessus_socles_statues'] - 0.05
                self.Q.plan([(xx - 0.09, Y_PORCHE - 0.32, zz - l), (xx + 0.09, Y_PORCHE - 0.32, zz - l), (xx + 0.16, Y_PORCHE - 0.32, zz), (xx - 0.16, Y_PORCHE - 0.32, zz)], COULURE, (0, -1, 0))
        # corniche à corbeaux et parapet lisse
        nb = POR['corbeaux_face_sud']; pas = 2 * X_CONTRE / nb
        if self.fin:
            self.Q.tag = 'corbeau'
            for i in range(nb): u0 = -X_CONTRE + (i + 0.5) * pas; self.caisse(S, t, n, u0 - 0.14, zc - 0.42, u0 + 0.14, zc, 0, 0.32, GRISE, 'fgdb')
            self.Q.tag = ''
        self.caisse(S, t, n, -X_CONTRE, zc, X_CONTRE, zc + 0.3, 0, 0.4, PALE, 'fhb'); self.caisse(S, t, n, -X_CONTRE, zc + 0.3, X_CONTRE, zp, 0, 0.1, PIERRE, 'fh')
        self.Q.plan([(-X_CONTRE, Y_PORCHE, zp), (X_CONTRE, Y_PORCHE, zp), (X_CONTRE, Y_PORTES, zp), (-X_CONTRE, Y_PORTES, zp)], PALE, (0, 0, 1))
        for s in (-1, 1): self.Q.plan([(s * X_CONTRE, Y_CONTRE, zc), (s * X_PORCHE, Y_CONTRE, zc), (s * X_PORCHE, Y_PORTES, zc), (s * X_CONTRE, Y_PORTES, zc)], PALE, (0, 0, 1))
        for s in (-1, 1): self.Q.plan([(s * X_CONTRE, Y_PORCHE, zk), (s * X_CONTRE, Y_PORCHE, zp), (s * X_CONTRE, Y_CONTRE, zp), (s * X_CONTRE, Y_CONTRE, zk)], PIERRE, (-s, 0, 0))
        # degrés : du parvis (-3) au porche, deux volées et un palier (nombre de marches à relever)
        if True:
            marches = [(i, -3.0 + 0.3 * (i + 1)) for i in range(10)]
            for i, z in marches:
                y1 = Y_PORCHE - 0.4 * (9 - i) - (1.6 if i < 5 else 0.0); y0 = y1 - 0.4 if i not in (4,) else y1 - 2.0; l = 12.0
                self.Q.plan([(-l, y0, z), (l, y0, z), (l, y1, z), (-l, y1, z)], MARCHE, (0, 0, 1))
                self.Q.plan([(-l, y0, z - 0.3), (l, y0, z - 0.3), (l, y0, z), (-l, y0, z)], GRISE if self.fin else MARCHE, (0, -1, 0))

    def facade_haute(self):
        """Le mur haut en retrait : fenêtre centrale sous arche profonde, deux baies latérales à tympan sculpté, colonnes jumelées,
        corniche à corbeaux, pignon dont l'édicule du Christ perce la pointe."""
        o, t, n = (0, Y_FACADE), (1, 0), (0, -1); fc, bl = FH['fenetre_centrale'], FH['baies_laterales']; seg = 8 if self.fin else 3
        zf0, zf1 = fc['h']; wc = fc['demi_largeur']; wl = bl['fenetre_largeur'] / 2; zl0, zl1 = bl['fenetre_h']; zr0, zr1 = bl['relief_h']; rr = bl['relief_r']
        zh = POR['h']['dessus_parapet']; zco = FH['corniche_h']
        # le mur : de la terrasse du porche à la corniche, trois baies (le tympan rond des latérales est un second trou, plein de relief)
        trous = [(0.0, wc, zf0, zf1 - wc)] + [(s * bl['x'], wl, zl0, zl1 - wl) for s in (-1, 1)]
        self.percer(o, t, n, -BRAS, BRAS, zh, zco[0], trous, PIERRE, 0.9, VERRE, seg)
        # arche profonde de la fenêtre centrale, archivoltes des baies latérales, tympans ronds
        for uc, r, z in [(0.0, fc['archivolte_r'], zf1 - wc)] + [(s * bl['x'], bl['archivolte_r'], zr0 + rr) for s in (-1, 1)]:
            A = [(uc - r * math.cos(math.pi * i / seg), z + r * math.sin(math.pi * i / seg)) for i in range(seg + 1)]
            for a, b in zip(A, A[1:]):
                e = 0.28
                self.Q.plan([self.P(o, t, n, *a, 0.05), self.P(o, t, n, *b, 0.05), self.P(o, t, n, uc + (b[0] - uc) * (1 + e / r), z + (b[1] - z) * (1 + e / r), 0.05), self.P(o, t, n, uc + (a[0] - uc) * (1 + e / r), z + (a[1] - z) * (1 + e / r), 0.05)], PALE, (0, -1, 0))
            for s in (-1, 1): self.caisse(o, t, n, uc + s * r, z - 3.0 if r > 1.5 and uc == 0 else z - 1.0, uc + s * (r + 0.28), z, 0, 0.05, PALE, 'fgd')
        for s in (-1, 1):
            self.quad(o, t, n, s * bl['x'] - rr, zr0, s * bl['x'] + rr, zr0 + rr, GRISE, 0.02)
            T = [(s * bl['x'] - rr * math.cos(math.pi * i / seg), zr0 + rr + rr * math.sin(math.pi * i / seg)) for i in range(seg + 1)]
            for a, b in zip(T, T[1:]): self.Q.plan([self.P(o, t, n, s * bl['x'], zr0 + rr, 0.02), self.P(o, t, n, *a, 0.02), self.P(o, t, n, *b, 0.02)], GRISE, (0, -1, 0))
            # colonnes jumelées de part et d'autre de la fenêtre centrale
            cz = FH['colonnes_jumelees']['h']
            for du in (-0.3, 0.3):
                x = s * FH['colonnes_jumelees']['x'] + du
                if self.fin: self.rond(x, Y_FACADE - 0.35, 0.16, 0.16, cz[0], cz[1], 6, PALE); self.boite(x - 0.24, Y_FACADE - 0.6, x + 0.24, Y_FACADE, cz[1], cz[1] + 0.35, PALE, 'hsoeb')
                else: self.boite(x - 0.16, Y_FACADE - 0.5, x + 0.16, Y_FACADE, cz[0], cz[1], PALE, 'soe')
        # corniche et ses petits corbeaux serrés ; mur du pignon ; rampants ; édicule
        self.caisse(o, t, n, -BRAS - 0.3, zco[0], BRAS + 0.3, zco[1], 0, 0.45, PALE, 'fhbgd')
        if self.fin:
            for i in range(30):
                u = -BRAS + (i + 0.5) * 2 * BRAS / 30
                if abs(u) > 1.2: self.caisse(o, t, n, u - 0.09, zco[0] - 0.3, u + 0.09, zco[0], 0, 0.3, GRISE, 'fgdb')
        self.quad(o, t, n, -BRAS, zco[1], BRAS, EGOUT, PIERRE)
        g = FH['pignon']; xa, za = g['bas']; xb, zb = g['haut']
        for s in (-1, 1): self.Q.plan([self.P(o, t, n, s * xa, za), self.P(o, t, n, s * xb, za), self.P(o, t, n, s * xb, zb)], PIERRE, (0, -1, 0))
        self.quad(o, t, n, -xb, za, xb, CHR['h_base'], PIERRE)
        for s in (-1, 1):
            # rampant à corbeaux : une tablette en pente
            d = 0.5; p = [self.P(o, t, n, s * xa, za, 0), self.P(o, t, n, s * xb, zb, 0), self.P(o, t, n, s * xb, zb + 0.35, d), self.P(o, t, n, s * xa, za + 0.35, d)]
            self.Q.plan(p, PALE, (0, -0.6, 0.8))
            self.Q.plan([self.P(o, t, n, s * xa, za, 0), self.P(o, t, n, s * xb, zb, 0), self.P(o, t, n, s * xb, zb, d), self.P(o, t, n, s * xa, za, d)], GRISE, (0, -0.5, -0.85))
            # médaillon de chaque côté (relief à venir en atlas) : un disque gris
            if self.fin: self.disque_mur(o, t, n, s * 5.0, 25.4, 0.7, GRISE, 0.05, 8)
        self.edicule(o, t, n, seg)

    def disque_mur(self, o, t, n, u, z, r, c, d, k):
        for i in range(k):
            a, b = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k
            self.Q.plan([self.P(o, t, n, u, z, d), self.P(o, t, n, u + r * math.cos(a), z + r * math.sin(a), d), self.P(o, t, n, u + r * math.cos(b), z + r * math.sin(b), d)], c, (n[0], n[1], 0))

    def edicule(self, o, t, n, seg):
        """L'édicule du Christ : il monte de 24,4 à 33 m, bien au-dessus de la pointe du pignon (28,1) ; niche, colonnes jumelées, fronton bas."""
        w, z0, ze, zf, rn = CHR['demi_largeur'], CHR['h_base'], CHR['h_egout'], CHR['h_faite'], CHR['niche_r']; d0, d1 = -1.2, 0.9
        self.caisse(o, t, n, -w, z0, w, ze, d0, d1, PIERRE, 'gd')
        self.percer(self.P(o, t, n, 0, 0, d1)[:2], t, n, -w, w, z0, ze, [(0.0, rn, z0 + 0.1, CHR['statue_h'][1] + 0.4)], PIERRE, 0.7, SOMBRE, seg)
        # fronton bas à denticules, dessus
        self.caisse(o, t, n, -w - 0.15, ze - 0.25, w + 0.15, ze, d0, d1 + 0.15, PALE, 'fgdb')
        for s in (-1, 1):
            self.Q.plan([self.P(o, t, n, s * (w + 0.15), ze, d1 + 0.15), self.P(o, t, n, 0, zf, d1 + 0.15), self.P(o, t, n, 0, zf, d0), self.P(o, t, n, s * (w + 0.15), ze, d0)], PALE, (s * (zf - ze), 0, w))
        for s in (-1, 1): self.Q.plan([self.P(o, t, n, s * (w + 0.15), ze, d1 + 0.15), self.P(o, t, n, 0, ze, d1 + 0.15), self.P(o, t, n, 0, zf, d1 + 0.15)], PIERRE, (0, -1, 0))
        self.rond(0, Y_FACADE - d1 - 0.1, 0.12, 0.0, zf, zf + 0.6, 4, PALE)
        if self.fin:
            for s in (-1, 1):
                for du in (0.25, 0.65): self.rond(s * (w - du), Y_FACADE - d1 - 0.18, 0.13, 0.13, z0 + 0.2, ze - 0.3, 6, PALE)
        # la statue : silhouette simplifiée, bras ouverts (pas une copie de l'œuvre)
        zs0, zs1 = CHR['statue_h']; yy = Y_FACADE - d1 + 0.45
        self.rond(0, yy, 0.42, 0.3, zs0, zs1 - 1.1, 8 if self.fin else 4, PALE); self.rond(0, yy, 0.3, 0.2, zs1 - 1.1, zs1 - 0.45, 6 if self.fin else 4, PALE)
        self.rond(0, yy, 0.17, 0.15, zs1 - 0.45, zs1, 6 if self.fin else 4, PALE)
        for s in (-1, 1): self.boite(s * 0.25, yy - 0.12, s * 0.85, yy + 0.12, zs1 - 1.25, zs1 - 1.0, PALE, 'hsnoeb')

    def tourelles(self):
        """Deux octogones de 2,8 m aux angles du mur haut : bandeaux, calotte lisse, fleuron."""
        r = TOU['largeur'] / 2 / math.cos(math.pi / 8); z0 = POR['h']['dessus_parapet']; zc0, zc1 = TOU['calotte_h']; n = 8
        for s in (-1, 1):
            x, y = s * TOU['x'], Y_FACADE - 0.6
            self.rond(x, y, r, r, z0, zc0, n, PIERRE, math.pi / 8)
            for zb in TOU['bandeaux_h']: self.rond(x, y, r + 0.12, r + 0.12, zb - 0.22, zb, n, PALE, math.pi / 8); self.disque(x, y, r + 0.12, zb, n, PALE, True, math.pi / 8) if self.fin else None
            if self.fin:
                for k in range(n):
                    a = 2 * math.pi * (k + 0.5) / n
                    # fentes étroites sur les faces vers le sud et les côtés
                    m = (math.cos(a), math.sin(a)); o = (x + r * math.cos(math.pi / n) * m[0], y + r * math.cos(math.pi / n) * m[1])
                    if m[1] < 0.3: self.quad(o, (-m[1], m[0]), m, -0.09, 23.6, 0.09, 26.2, VERRE, 0.02)
            cal = [(zc0, r + 0.1)] + [(zc0 + (zc1 - zc0) * math.sin(math.pi / 2 * i / 4), (r + 0.1) * math.cos(math.pi / 2 * i / 4) + 0.12) for i in range(1, 5)]
            self.profil(x, y, cal, 8 if self.fin else 6, COUPOLE)
            self.rond(x, y, 0.25, 0.0, zc1, TOU['fleuron_h'], 4, PALE)

    def coupole(self, sx, sy):
        """Une coupole d'angle : bloc bas (le corps), rose à dix lobes et arc de décharge sur ses deux faces au dehors, beffroi octogonal à baies
        jumelles, corniche, coupole à gradins, lanternon et fleuron. Le nord est dit semblable au sud (à relever)."""
        x, y = sx * CPL['axes_x'], sy * CPL['axes_y_nord']; seg = 6 if self.fin else 2; bf = CPL['beffroi_octogonal']; z0, z1 = bf['h']
        apo, wb = 4.55, bf['baie_largeur'] / 2; zb0, zb1 = bf['baies_jumelees_h']
        if self.fin: self.anneau_baies(x, y, apo, 8, z0, z1, [(-0.7, wb, zb0, zb1 - wb), (0.7, wb, zb0, zb1 - wb)], PIERRE, 0.35, 'beffroi', seg)
        else: self.rond(x, y, apo / math.cos(math.pi / 8), apo / math.cos(math.pi / 8), z0, z1, 8, PIERRE, math.pi / 8)
        rc = apo / math.cos(math.pi / 8); zk0, zk1 = CPL['corniche_h']
        self.rond(x, y, rc, rc + 0.6, zk0, zk0 + 0.4, 8, GRISE, math.pi / 8); self.rond(x, y, rc + 0.6, rc + 0.6, zk0 + 0.4, zk1, 8, PALE, math.pi / 8)
        self.rond(x, y, rc + 0.6, CPL['profil_h_r'][0][1], zk1, zk1 + 0.01, 8, PALE, math.pi / 8)
        prof = [(zk1, CPL['profil_h_r'][0][1])] + [tuple(p) for p in CPL['profil_h_r']]
        n = 32 if self.fin else 12
        # gradins : chaque assise de la coupole fait une petite marche (§5) ; le lanternon est un noyau sombre et ses colonnettes
        zl0, zl1 = 40.17, 43.26
        bas = [(z, r) for z, r in prof if z <= zl0]; haut = [(z, r) for z, r in prof if z >= zl1]
        if self.fin:
            for (za, ra), (zb, rb) in zip(bas, bas[1:]): self.rond(x, y, ra, rb + 0.06, za, zb - 0.06, n, COUPOLE); self.rond(x, y, rb + 0.06, rb, zb - 0.06, zb, n, PALE)
            self.rond(x, y, 0.8, 0.8, zl0, zl1, 8, VERRE)
            for i in range(6): a = 2 * math.pi * i / 6; self.rond(x + 1.0 * math.cos(a), y + 1.0 * math.sin(a), 0.12, 0.12, zl0, zl1, 4, PALE)
        else:
            self.profil(x, y, bas, n, COUPOLE); self.rond(x, y, 0.95, 0.95, zl0, zl1, 6, GRISE)
        self.disque(x, y, bas[-1][1], zl0, n, COUPOLE)
        self.profil(x, y, haut, 12 if self.fin else 6, COUPOLE)
        self.rond(x, y, 0.06, 0.06, haut[-1][0], haut[-1][0] + 0.6, 4, PALE); self.boite(x - 0.3, y - 0.05, x + 0.3, y + 0.05, haut[-1][0] + 0.3, haut[-1][0] + 0.42, PALE)
        # rose à dix lobes et arc de décharge sur les deux faces du dehors (huit roses en tout)
        rose = CPL['rose']; zr, rl = rose['h_centre'], rose['rayon_lobes']; ad = CPL['arc_de_decharge']
        for o, t, nn in (((x, bord(x, None, sy)), (1, 0), (0, sy)), ((bord(None, y, sx), y), (0, 1), (sx, 0))):
            P = self.P; d = 0.06
            if self.fin:
                self.Q.tag = 'lobe'
                for i in range(rose['lobes']):
                    a = 2 * math.pi * i / rose['lobes']; cu, cz = rl * 0.68 * math.cos(a), zr + rl * 0.68 * math.sin(a)
                    self.disque_mur(o, t, nn, cu, cz, rl * 0.19, VERRE, d, 6)
                self.Q.tag = ''
                self.disque_mur(o, t, nn, 0, zr, rl * 0.3, SOMBRE, d, 6)
                R = [(rl * math.cos(2 * math.pi * i / 16), zr + rl * math.sin(2 * math.pi * i / 16)) for i in range(17)]
                for a, b in zip(R, R[1:]): self.Q.plan([P(o, t, nn, a[0], a[1], d), P(o, t, nn, b[0], b[1], d), P(o, t, nn, b[0] * 1.15, zr + (b[1] - zr) * 1.15, d), P(o, t, nn, a[0] * 1.15, zr + (a[1] - zr) * 1.15, d)], PALE, (nn[0], nn[1], 0))
            else: self.disque_mur(o, t, nn, 0, zr, rl, VERRE, d, 8)
            zs = ad['h_cle'] - ad['r']; A = [(-ad['r'] * math.cos(math.pi * i / 8), zs + ad['r'] * math.sin(math.pi * i / 8)) for i in range(9)]
            if self.fin:
                for a, b in zip(A, A[1:]): self.Q.plan([P(o, t, nn, a[0], a[1], d), P(o, t, nn, b[0], b[1], d), P(o, t, nn, b[0] * 1.1, zs + (b[1] - zs) * 1.1, d + 0.1), P(o, t, nn, a[0] * 1.1, zs + (a[1] - zs) * 1.1, d + 0.1)], PALE, (nn[0], nn[1], 0.2))
                # trois hautes fenêtres étroites du bloc bas, celle du milieu plus haute
                for u, zh in ((-1.4, 12.6), (0.0, 13.8), (1.4, 12.6)): self.quad(o, t, nn, u - 0.22, 6.0, u + 0.22, zh, VERRE, 0.03)
                # pignon en gradins au-dessus de l'arc
                for i, (l, z) in enumerate(((4.2, 21.3), (3.0, 22.0), (1.8, 22.7))): self.caisse(o, t, nn, -l, z - 0.7, l, z, 0, 0.35 - 0.08 * i, PIERRE, 'fhgd')

    def dome(self):
        """Grand dôme : socle, tambour à 20 baies et 40 colonnettes, corniche basse, galerie de 60 arcades, corniche haute, coupole ovoïde
        à 40 pans au profil relevé, lanternon, croix."""
        n = 40 if self.fin else 16; seg = 5 if self.fin else 1; rt = GD['tambour_r']; zcb0, zcb1 = GD['corniche_basse']['h']; rcb = GD['corniche_basse']['r']
        zsoc = 32.0
        self.rond(0, 0, 10.7, 10.7, TERRASSE, zsoc, n, PIERRE); self.rond(0, 0, 10.9, 10.9, zsoc - 0.5, zsoc, n, PALE); self.disque(0, 0, 10.9, zsoc, n, PALE) if not self.fin else None
        if self.fin: self.rond(0, 0, 10.9, rt / math.cos(math.pi / 20) + 0.01, zsoc, zsoc + 0.01, n, PALE)
        wb = GD['baie_largeur'] / 2; zk = GD['baie_h_cle']
        if self.fin:
            self.anneau_baies(0, 0, rt, GD['baies_tambour'], zsoc, zcb0, [(0.0, wb, zk - 5.2, zk - wb)], PIERRE, 0.45, 'baie', seg)
            for i in range(GD['baies_tambour']):
                w = 2 * math.pi * (i + 0.5) / GD['baies_tambour']
                for dw in (-0.035, 0.035): self.rond((rt + 0.25) * math.cos(w + dw), (rt + 0.25) * math.sin(w + dw), 0.15, 0.15, zsoc + 0.4, zcb0 - 0.3, 5, PALE)
        else:
            self.rond(0, 0, rt, rt, zsoc, zcb0, 20, PIERRE)
            self.Q.tag = 'baie'
            for i in range(GD['baies_tambour']):
                w = 2 * math.pi * i / GD['baies_tambour']; m = (math.cos(w), math.sin(w)); o = (rt * 1.004 * m[0], rt * 1.004 * m[1])
                self.quad(o, (-m[1], m[0]), m, -wb, zk - 5.2, wb, zk, VERRE)
            self.Q.tag = ''
        # corniche basse, la plus large, damier dessous (atlas, plus tard) ; bandeau ; galerie
        ra = rt / math.cos(math.pi / 20)
        self.rond(0, 0, ra, rcb, zcb0, zcb0 + 0.5, n, GRISE); self.rond(0, 0, rcb, rcb, zcb0 + 0.5, zcb1, n, PALE); self.rond(0, 0, rcb, 10.6, zcb1, zcb1 + 0.01, n, PALE)
        gl = GD['galerie']; zg0, zg1 = gl['h']; self.rond(0, 0, 10.6, 10.6, zcb1, zg0, n, PIERRE)
        wa, pas = gl['arcade_largeur'] / 2, gl['entraxe']
        if self.fin:
            self.rond(0, 0, 10.6, gl['r'] / math.cos(math.pi / 20), zg0, zg0 + 0.01, n, PALE)
            self.anneau_baies(0, 0, gl['r'], gl['groupes'], zg0, zg1, [(k * pas, wa, zg0 + 0.25, zg1 - 0.12 - wa) for k in (-1, 0, 1)], PIERRE, 0.3, 'arcade', 3)
            for i in range(gl['groupes']):
                w = 2 * math.pi * (i + 0.5) / gl['groupes']; m = (math.cos(w), math.sin(w)); self.caisse((gl['r'] * m[0], gl['r'] * m[1]), (-m[1], m[0]), m, -0.25, zg0, 0.25, zg1, 0, 0.22, PALE, 'fgd')
        else:
            self.rond(0, 0, gl['r'], gl['r'], zg0, zg1, 20, PIERRE)
            self.Q.tag = 'arcade'
            for i in range(gl['groupes']):
                w = 2 * math.pi * i / gl['groupes']; m = (math.cos(w), math.sin(w)); o = (gl['r'] * 1.004 * m[0], gl['r'] * 1.004 * m[1])
                for k in (-1, 0, 1): self.quad(o, (-m[1], m[0]), m, k * pas - wa, zg0 + 0.25, k * pas + wa, zg1 - 0.12, VERRE)
            self.Q.tag = ''
        zch, rch = GD['corniche_haute']['h'], GD['corniche_haute']['r']; prof = [tuple(p) for p in GD['profil_h_r']]
        ra = gl['r'] / math.cos(math.pi / 20) if self.fin else gl['r']
        self.rond(0, 0, ra, rch, zg1, zg1 + 0.5, n, GRISE); self.rond(0, 0, rch, rch, zg1 + 0.5, zch, n, PALE)
        self.rond(0, 0, rch, prof[0][1] + 0.2, zch, zch + 0.01, n, PALE); self.rond(0, 0, prof[0][1] + 0.2, prof[0][1] + 0.2, zch, prof[0][0] - 0.3, n, PIERRE)
        self.rond(0, 0, prof[0][1] + 0.2, prof[0][1], prof[0][0] - 0.3, prof[0][0], n, PALE)
        # la coupole : profil relevé jusqu'au pied du lanternon, assises en gradins fins
        zl0, zl1 = GD['lanternon']['colonnes_h']; cou = [(z, r) for z, r in prof if z <= zl0]; tete = [(z, r) for z, r in prof if z >= zl1]
        for (za, ra_), (zb, rb) in zip(cou, cou[1:]):
            if self.fin: self.rond(0, 0, ra_, rb + 0.05, za, zb - 0.07, n, COUPOLE); self.rond(0, 0, rb + 0.05, rb, zb - 0.07, zb, n, PALE)
            else: self.rond(0, 0, ra_, rb, za, zb, n, COUPOLE)
        zb, rb = cou[-1]; self.rond(0, 0, rb, 1.85, zb, zl0, 16 if self.fin else 8, PALE); self.disque(0, 0, 1.85, zl0, 16 if self.fin else 8, PALE)
        # lanternon : noyau sombre et douze colonnes engagées (« environ 12, à compter »)
        if self.fin:
            self.rond(0, 0, 1.3, 1.3, zl0, zl1, 12, VERRE)
            for i in range(12): a = 2 * math.pi * i / 12; self.rond(1.55 * math.cos(a), 1.55 * math.sin(a), 0.16, 0.16, zl0, zl1, 4, PALE)
        else: self.rond(0, 0, 1.6, 1.6, zl0, zl1, 8, GRISE)
        self.rond(0, 0, 1.85, tete[0][1], zl1, zl1 + 0.01, 16 if self.fin else 8, PALE)
        self.profil(0, 0, tete, 16 if self.fin else 8, COUPOLE)
        # croix de pierre aux bras trilobés (simplifiés)
        zc0, zc1 = GD['croix_h']; L = GD['croix_largeur'] / 2
        self.boite(-0.1, -0.1, 0.1, 0.1, zc0, zc1, PALE); self.boite(-L, -0.09, L, 0.09, zc1 - 0.95, zc1 - 0.72, PALE)
        if self.fin:
            for x, z in ((-L, zc1 - 0.835), (L, zc1 - 0.835), (0, zc1)): self.rond(x, 0, 0.16, 0.16, z - 0.12, z + 0.12, 6, PALE)

    def chevet(self):
        """Absidioles (centres officiels) à toit conique, abside du chœur, campanile (étages à l'estime : silhouette d'abord, §7)."""
        n = 12 if self.fin else 6
        for x, y, r in COTES['absidioles']['cercles_x_y_rayon'].values(): self.rond(x, y, r + 0.25, 0.0, Z_CHEVET, Z_CHEVET + 3.2, n, PALE)
        # abside du chœur : demi-cône au bout du bras nord
        k = 12 if self.fin else 6
        for i in range(k):
            a0, a1 = math.pi * i / k, math.pi * (i + 1) / k
            p = lambda a: (BRAS * math.cos(a), Y_CHEVET + 1.0 + BRAS * math.sin(a))
            self.Q.plan([(*p(a0), TERRASSE), (*p(a1), TERRASSE), (*p(a1), EGOUT), (*p(a0), EGOUT)], PIERRE, (math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 0))
            self.Q.plan([(*p(a0), EGOUT), (*p(a1), EGOUT), (0, Y_CHEVET + 1.0, FAITE)], PALE, (math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 1))
        # campanile : plan officiel (14,3 m), hauteurs publiées sans point zéro, étages estimés
        x0, x1 = COTES['campanile']['x']; y1 = COTES['campanile']['face_nord_y']; y0 = y1 - COTES['campanile']['cote']; xc, yc = (x0 + x1) / 2, (y0 + y1) / 2
        zt, zx = COTES['campanile']['h_total_parvis']['tour'] - 3.0, COTES['campanile']['h_total_parvis']['croix'] - 3.0
        self.boite(x0, y0, x1, y1, 0, 44.0, PIERRE, 'hsnoe'); self.boite(x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3, 43.4, 44.0, PALE, 'snoeb')
        c = COTES['campanile']['cote'] / 2 - 0.6
        if self.fin:
            for w in range(4):
                a = math.pi / 2 * w; m = (math.cos(a), math.sin(a)); t = (-m[1], m[0])
                self.percer((xc + c * m[0], yc + c * m[1]), t, m, -c, c, 44.0, 57.0, [(u, 1.0, 47.0, 54.0) for u in (-3.2, 0.0, 3.2)], PIERRE, 0.6, VERRE, 4, 'campanile')
        else: self.boite(xc - c, yc - c, xc + c, yc + c, 44.0, 57.0, PIERRE, 'snoe')
        self.boite(xc - c - 0.4, yc - c - 0.4, xc + c + 0.4, yc + c + 0.4, 57.0, 57.8, PALE, 'hsnoeb')
        self.rond(xc, yc, 5.6, 5.6, 57.8, 67.0, n * 2, PIERRE); self.rond(xc, yc, 5.6, 6.0, 67.0, 67.6, n * 2, PALE)
        self.profil(xc, yc, [(67.6, 5.4), (70.0, 4.9), (72.5, 3.9), (74.5, 2.5), (76.0, 1.4)], n * 2, COUPOLE)
        self.rond(xc, yc, 1.4, 1.4, 76.0, zt - 1.0, 8, VERRE if self.fin else GRISE); self.profil(xc, yc, [(zt - 1.0, 1.6), (zt, 0.9), (zt + 0.6, 0.2)], 8, COUPOLE)
        self.boite(xc - 0.12, yc - 0.12, xc + 0.12, yc + 0.12, zt + 0.5, zx, PALE); self.boite(xc - 1.1, yc - 0.1, xc + 1.1, yc + 0.1, zx - 2.6, zx - 2.25, PALE)

    def figures(self):
        """Bronzes verts : deux cavaliers sur les contreforts (silhouettes simplifiées et originales), saint Michel sur l'abside."""
        z0 = POR['h']['dessus_socles_statues']; H = COTES['statues_equestres']['hauteur_epee_comprise']
        for s in (-1, 1):
            x, y = s * COTES['statues_equestres']['x'], Y_PORCHE + 1.15
            self.boite(x - 0.45, y - 1.2, x + 0.45, y + 1.0, z0 + 1.1, z0 + 2.0, BRONZE)
            for dx in (-0.3, 0.3):
                for dy in (-0.95, 0.75): self.boite(x + dx - 0.1, y + dy - 0.1, x + dx + 0.1, y + dy + 0.1, z0, z0 + 1.15, BRONZE, 'snoe')
            self.Q.plan([(x - 0.3, y - 1.1, z0 + 1.9), (x + 0.3, y - 1.1, z0 + 1.9), (x + 0.22, y - 1.6, z0 + 2.9), (x - 0.22, y - 1.6, z0 + 2.9)], BRONZE, (0, -1, 0.4))
            self.boite(x - 0.2, y - 2.0, x + 0.2, y - 1.45, z0 + 2.45, z0 + 2.95, BRONZE)
            self.boite(x - 0.3, y - 0.3, x + 0.3, y + 0.2, z0 + 2.0, z0 + 3.2, BRONZE); self.boite(x - 0.14, y - 0.2, x + 0.14, y + 0.08, z0 + 3.2, z0 + 3.55, BRONZE)
            # épée : levée chez l'une, pointe en bas chez l'autre (§8)
            if s > 0: self.boite(x + 0.35, y - 0.12, x + 0.45, y - 0.02, z0 + 3.0, z0 + H, BRONZE, 'snoeh')
            else: self.boite(x - 0.45, y - 0.12, x - 0.35, y - 0.02, z0 + 2.2, z0 + 3.4, BRONZE, 'snoeb')
        # saint Michel au faîte de l'abside, ailes ouvertes
        y = Y_CHEVET + 1.0 + BRAS - 1.5; z = TERRASSE + (FAITE - TERRASSE) * 0.45
        self.rond(0, y, 0.35, 0.25, z, z + 2.0, 6, BRONZE); self.rond(0, y, 0.15, 0.14, z + 2.0, z + 2.35, 5, BRONZE)
        for s in (-1, 1): self.Q.plan([(s * 0.2, y + 0.1, z + 1.4), (s * 1.3, y + 0.25, z + 2.6), (s * 0.9, y + 0.2, z + 1.3)], BRONZE, (0, 1, 0))
        self.boite(-0.05, y - 0.05, 0.05, y + 0.05, z + 1.0, z + 3.3, BRONZE)


def construire(fin=True): return Basilique(fin).construire()
