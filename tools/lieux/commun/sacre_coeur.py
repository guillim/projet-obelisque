"""La basilique du Sacré-Cœur, monument prêt à poser dans un lieu (`butte`, plus tard ; T1242) : étape 1 de docs/details-sacre-coeur.md §10,
silhouette, corps, façade sud et dôme, en couleurs de sommet (`vcFlat`). Cotes : tools/lieux/butte/sacre-coeur-cotes.json (statut de chaque cote
dans le fichier ; « estime » = à relever). Deux niveaux : `fin` (près, 16 000 triangles au plus) et grossier (loin, 4 617 au plus).
Repère local : x vers l'est, y vers le nord, origine sur l'axe du grand dôme, z au-dessus du sol du porche (parvis à -3).

    B = SC.Basilique(self.O, *self.rl.lieu(x, y), math.radians(rot) - self.rl.a, poser=self.solide); B.batir()
    B.mailles, B.emprises(), B.exclusion(), B.dans(), B.solides(), B.poses(), B.loin()

Lumière cuite, au soleil du lieu (`zones_outils.VERS_SOLEIL`, tourné ou non) : l'ombre portée se lit sur la géométrie elle-même (carte
d'ombre, `voir.py`), jamais sur les boîtes données au lieu ; puis la part de ciel vue de chaque sommet noircit creux et dessous de corniche.
Contrôle hors du jeu : python3 -I tools/lieux/commun/sacre_coeur_controle.py"""
import json, math, os

import numpy as np

import voir
import zones_outils as ZO
from repere import Repere, bandes
from zones_outils import Maille, Ombres, Relief, lin

COTES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'butte', 'sacre-coeur-cotes.json'), encoding='utf-8'))

# pose dans le jeu [x, y, degrés de l'est vers le nord du jeu], recalculée au contrôle depuis `origine_lambert93`
POSE = (419.7, 2821.4, 30.1)
# ce que reçoit une face, comme le matériau du jeu (soleil.ts, plein jour) : soleil × nl, et ciel ou sol selon la pente
SOLEIL, CIEL, SOL = np.array(lin((255, 220, 162))) * 3.5, np.array(lin((176, 200, 252))) * 0.5, np.array(lin((220, 192, 144))) * 0.5
# T1246 : la carte d'environnement éclaire aussi `vcFlat` (Three.js l'ajoute à tout matériau Lambert), sur un mur plus fort que le ciel et le sol
# réunis : mesuré en jeu sur un carré blanc (éclairement, intensité 0,6 comprise), face en haut, mur (moyenne de six azimuts), face en bas
ENV_HAUT, ENV_MUR, ENV_BAS = np.array((0.228, 0.463, 1.121)), np.array((0.374, 0.442, 0.648)), np.array((0.271, 0.228, 0.161))
# renvoi des murs : un peu plus fort que dans une rue (`facades.RENVOI`), le parvis clair et le ciel entier sont devant (réglé en jeu)
RENVOI_BUTTE = np.array((4.0, 3.6, 2.95))
# part de l'ambiance gardée au fond d'un creux : c'est elle qui dessine moulures et arcs sur la façade sud, sans soleil
CREUX = 0.25
# pied des murs : sous le sol le plus bas du tour (parvis à -3), rien ne flotte où que le lieu pose son sol
SOUS = -4.0

# teintes (sRGB) : pierre poussée vers le blanc (§9 : #cfc9b4 en photo au soleil ; ici le soleil du jeu apporte déjà le doré) ; gris-brun sous les saillies
PIERRE, PALE, GRISE, COUPOLE = (220, 217, 206), (232, 230, 221), (160, 154, 143), (213, 212, 206)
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
# écart toléré au contour officiel dans les murs dessinés, de loin et de près
FINESSE = (0.75, 0.16)
# pied des degrés (estimé : deux volées de cinq marches et un palier)
Y_DEGRES = Y_PORCHE - 7.7


def ambiance(nz):
    """Ce que reçoit une face hors du soleil direct, dans le jeu : ciel et sol de l'hémisphère, et carte d'environnement. `nz` : normale vers le haut."""
    return SOL + (CIEL - SOL) * (nz * 0.5 + 0.5) + ENV_MUR + (ENV_HAUT - ENV_MUR) * np.clip(nz, 0, 1) + (ENV_BAS - ENV_MUR) * np.clip(-nz, 0, 1)


class Releve(Relief):
    """Relief qui retient, par face, sa teinte nue (`nues`), son nombre de sommets (`coins`) et si elle voit le soleil (`eclairees`) ; `patiner` en tire la
    lumière cuite. Une étiquette par triangle (`self.tag`) : les contrôles comptent baies, arcades, lobes et corbeaux sur la géométrie."""
    def __init__(self, O):
        super().__init__(None); self.soleil = O; self.tag, self.tags, self.nues, self.coins, self.eclairees = '', [], [], [], []

    def plan(self, pts, c, vers=None, k=1.0):
        pts = [p for i, p in enumerate(pts) if math.dist(p, pts[i - 1]) > 1e-4]
        if len(pts) < 3: return
        i = self.n() * 3; super().plan(pts, c, vers, k); nx, nz, my = self.a['normal'][i:i + 3]; n = (nx, -my, nz)
        self.tags += [self.tag] * (len(pts) - 2); self.coins.append(len(pts)); self.nues.append([x * k for x in lin(c)])
        m = [sum(p[j] for p in pts) / len(pts) + n[j] * 0.04 for j in range(3)]; self.eclairees.append(sum(a * b for a, b in zip(n, ZO.VERS_SOLEIL)) > 0 and not self.soleil.a_l_ombre(*m))


class Trace(Repere):
    """Le repère local de la basilique dans celui du lieu, à la hauteur `z` ; l'étiquette passe au relief."""
    def __init__(self, cible, x, y, rot, z): super().__init__(cible, x, y, rot); self.z = z

    tag = property(lambda self: self.cible.tag, lambda self, v: setattr(self.cible, 'tag', v))

    def plan(self, pts, c, vers=None, k=1.0): super().plan([(p[0], p[1], p[2] + self.z) for p in pts], c, vers, k)


# ------------------------------------------------------------------ lumière cuite sur la géométrie elle-même
class Demandes:
    """Premier dessin : retient les points dont on voudra savoir s'ils voient le soleil."""
    def __init__(self): self.p = []

    def a_l_ombre(self, x, y, z): self.p.append((x, y, z)); return False


class Reponses:
    """Second dessin : les mêmes points dans le même ordre."""
    def __init__(self, r): self.r = iter(r)

    def a_l_ombre(self, *_): return next(self.r)


class Regard:
    """Les triangles `T` [n, 3, 3] vus de très loin depuis la direction `D`, un pixel tous les `pas` mètres : `cache(Q)` dit quels points sont derrière."""
    def __init__(self, T, D, pas):
        D = np.asarray(D, float) / np.linalg.norm(D); U = np.cross(D, (0.0, 0.0, 1.0) if abs(D[2]) < 0.99 else (1.0, 0.0, 0.0)); U /= np.linalg.norm(U)
        self.B = np.stack([U, np.cross(U, D), D]); t = T @ self.B.T; self.bas = t.reshape(-1, 3).min(0) - (2 * pas, 2 * pas, 1.0); t = t - self.bas; self.pas = pas
        X, Y, W = t[..., 0] / pas, t[..., 1] / pas, t[..., 2]; self.L, self.H = int(X.max()) + 3, int(Y.max()) + 3
        q = (X[:, 1] - X[:, 0]) * (Y[:, 2] - Y[:, 0]) - (X[:, 2] - X[:, 0]) * (Y[:, 1] - Y[:, 0]); ok = np.abs(q) > 1e-6; q = np.where(ok, q, 1.0)
        a = ((W[:, 1] - W[:, 0]) * (Y[:, 2] - Y[:, 0]) - (W[:, 2] - W[:, 0]) * (Y[:, 1] - Y[:, 0])) / q; b = ((X[:, 1] - X[:, 0]) * (W[:, 2] - W[:, 0]) - (X[:, 2] - X[:, 0]) * (W[:, 1] - W[:, 0])) / q
        self.plan = a, b, W[:, 0] - a * X[:, 0] - b * Y[:, 0]; self.haut, self.fond = W.max(1), W.min(1); self.qui = voir.trace(X, Y, W, ok, self.L, self.H)

    def cache(self, Q, marge):
        q = np.asarray(Q, float) @ self.B.T - self.bas; x, y, w = q[:, 0] / self.pas, q[:, 1] / self.pas, q[:, 2]; i, j = x.astype(int), y.astype(int)
        ici = (i >= 0) & (j >= 0) & (i < self.L) & (j < self.H); t = np.where(ici, self.qui[np.clip(j, 0, self.H - 1), np.clip(i, 0, self.L - 1)], -1)
        a, b, c = self.plan; return (t >= 0) & (np.clip(a[t] * x + b[t] * y + c[t], self.fond[t], self.haut[t]) > w + marge)


def directions(n):
    """`n` directions réparties sur la sphère (spirale)."""
    i = np.arange(n) + 0.5; z = 1 - 2 * i / n; a = i * math.pi * (3 - math.sqrt(5)); r = np.sqrt(1 - z * z); return np.stack([r * np.cos(a), r * np.sin(a), z], 1)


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


def coupe(P, y):
    """Abscisses extrêmes du contour `P` sur l'horizontale y."""
    r = [a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) for a, b in zip(P, P[1:] + P[:1]) if (a[1] - y) * (b[1] - y) < 0]; return min(r), max(r)


def dehors(P, d):
    """Le contour fermé `P` (sens trigonométrique) poussé de `d` vers l'extérieur, coins à onglet bornés."""
    r = []
    for a, b, c in zip(P[-1:] + P[:-1], P, P[1:] + P[:1]):
        n = [((q[1] - p[1]) / math.dist(p, q), (p[0] - q[0]) / math.dist(p, q)) for p, q in ((a, b), (b, c))]; m = (n[0][0] + n[1][0], n[0][1] + n[1][1]); l = m[0] * n[0][0] + m[1] * n[0][1]
        k = d / max(l, 0.5); r.append((b[0] + m[0] * k, b[1] + m[1] * k))
    return r


def mur_de_rose(sx, sy, n, e=FINESSE[1]):
    """Milieu du mur qui porte la rose du volume d'angle (sx, sy) vers le dehors `n` : le plus long pan droit du contour officiel de ce côté,
    au plus près de l'axe de la coupole sans que l'arc de décharge en déborde. Au nord, le contour passe au bas du chevet : c'est le mur haut."""
    x, y = sx * CPL['axes_x'], sy * CPL['axes_y_nord']; r = CPL['arc_de_decharge']['r'] * 1.1 + 0.05; P = COTES['contour_mur_exterieur']['points']
    if n[1] > 0: return (x, Y_CHEVET)
    k = 1 if n[0] else 0; E = [(a, b) for a, b in zip(P, P[1:] + P[:1]) if abs(a[1 - k] - b[1 - k]) < 0.15 and (a[1 - k] + b[1 - k]) * n[1 - k] > 0 and (a[k] + b[k]) * (y if k else x) > 0]
    a, b = max(E, key=lambda e: abs(e[0][k] - e[1][k])); u0, u1 = sorted((a[k], b[k])); u = min(max(y if k else x, u0 + r), u1 - r)
    # le contour dessiné est simplifié et penche de quelques centimètres : on prend le point le plus en avant sous l'arc
    D = simplifier(P, e); v = max(((p[1 - k] + (q[1 - k] - p[1 - k]) * f) * n[1 - k] for p, q in zip(D, D[1:] + D[:1]) if (p[1 - k] + q[1 - k]) * n[1 - k] > 0 and abs(p[k] - q[k]) > 1.0
        for w in (u - r + 0.3, u, u + r - 0.3) for f in [(w - p[k]) / (q[k] - p[k])] if 0 <= f <= 1)) * n[1 - k]
    return (v, u) if k else (u, v)


# ------------------------------------------------------------------ la basilique
class Basilique:
    """`x`, `y`, `rot` (radians) : l'axe du dôme et le tour de la basilique dans le repère du lieu, `POSE` du jeu par défaut ; `z` : hauteur du sol du
    porche ; `O` : les occulteurs du lieu, qui reçoivent les siens ; `poser` : le solide du lieu (`brouillon.solide`)."""
    def __init__(self, O=None, x=None, y=None, rot=None, fin=True, z=0.0, poser=None):
        self.O = Ombres() if O is None else O; self.voisins = Ombres(); self.voisins.b = list(self.O.b)
        self.pose = tuple(d if v is None else v for v, d in zip((x, y, rot), (POSE[0], POSE[1], math.radians(POSE[2])))); self.fin, self.z = fin, z
        self.R = Repere(None, *self.pose, poser); self.mailles = {}; self.Q = None; self.occulteurs()

    def loin(self):
        """Le niveau lointain, au même endroit ; il ne redonne pas d'occulteurs au lieu."""
        O = Ombres(); O.b = list(self.voisins.b); return Basilique(O, *self.pose, False, self.z).batir()

    def vers(self, nom):
        if nom not in self.mailles: self.mailles[nom] = Releve(self.lumiere)
        self.Q = Trace(self.mailles[nom], *self.pose, self.z); self.Q.tag = ''

    # --- ce que le lieu lui demande
    def masses(self):
        """[(contour local, bas, haut)] : la basilique en masses pleines, pour les ombres qu'elle porte sur le lieu et pour ses emprises."""
        P = [tuple(p) for p in COTES['contour_mur_exterieur']['points']]; P = simplifier(P, 0.6); K = COTES['campanile']; e = GD['profil_h_r']
        R = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; C = lambda x, y, r, n=12: [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        x0, x1 = K['x']; y1 = K['face_nord_y']; xc, yc = (x0 + x1) / 2, y1 - K['cote'] / 2; zt = K['h_total_parvis']['tour'] - 3.0
        r = [(couper(P, Y_CHEVET, -1), SOUS, TERRASSE), (couper(P, Y_CHEVET, 1), SOUS, Z_CHEVET), (R(-X_PORCHE, Y_PORCHE, X_PORCHE, Y_PORTES), POR['h']['cle_intrados'], POR['h']['dessus_parapet'])]
        r += [(R(min(s * X_CONTRE, s * X_PORCHE), Y_PORCHE - 0.4, max(s * X_CONTRE, s * X_PORCHE), Y_PORTES), SOUS, POR['h']['dessus_parapet']) for s in (-1, 1)]
        for f, z in ((1.0, EGOUT), (0.62, EGOUT + 0.38 * (FAITE - EGOUT)), (0.25, FAITE - 0.25 * (FAITE - EGOUT))): b = BRAS * f; r += [(R(-b, Y_FACADE, b, Y_CHEVET + 1.0 + b), TERRASSE - 0.5, z), (R(-21.9, -b, 21.9, b), TERRASSE - 0.5, z)]
        for sx in (-1, 1):
            for sy in (-1, 1): r += [(C(sx * CPL['axes_x'], sy * CPL['axes_y_nord'], q, 8), a, b) for q, a, b in ((4.8, TERRASSE - 0.5, 32.9), (4.3, 32.4, 35.0), (2.9, 34.5, 38.0), (1.1, 37.5, 45.4))]
        r += [(C(0, 0, q), a, b) for q, a, b in ((10.4, TERRASSE - 0.5, e[1][0]), (9.1, 51.0, 54.6), (7.7, 54.1, 58.7), (5.6, 58.2, 61.8), (3.0, 61.3, 64.6), (1.7, 64.1, 76.0))]
        r += [(R(x0, y1 - K['cote'], x1, y1), SOUS, 44.0), (R(xc - 6.5, yc - 6.5, xc + 6.5, yc + 6.5), 43.5, 57.8), (C(xc, yc, 5.6), 57.3, 69.0), (C(xc, yc, 3.6), 68.5, 73.5), (C(xc, yc, 1.4), 73.0, zt)]
        return r

    def occulteurs(self, pas=2.0, dedans=0.25):
        """Donne au lieu ce qui porte ombre, en bandes droites du repère du lieu, un peu en dedans des murs. La basilique n'y lit jamais sa propre ombre."""
        for c, a, b in self.masses():
            c = [self.R.p(*p) for p in dehors(c if aire(c) > 0 else c[::-1], -dedans)]; xs = [p[0] for p in c]; n = max(1, round((max(xs) - min(xs)) / pas)); l = (max(xs) - min(xs)) / n
            for xm, y0, y1 in bandes(c, l, min(xs), max(xs)): self.O.boite(xm - l / 2, y0, xm + l / 2, y1, a + self.z, b + self.z)

    def emprises(self, sol=-3.0):
        """[(contour dans le repère du lieu, hauteur au-dessus du sol `sol`)] : l'ombre au sol (`ombre_poly`)."""
        return [([self.R.p(*p) for p in c], h - sol) for c, _, h in self.masses()]

    def exclusion(self, marge=0.5):
        """Le contour au sol, porche et degrés compris, poussé de `marge` : aucun volume OpenCities ne doit y rester."""
        P = [tuple(p) for p in COTES['contour_mur_exterieur']['points']]; P = simplifier(P if aire(P) > 0 else P[::-1], 0.6); i = min(range(len(P)), key=lambda q: math.dist(P[q], (-10.4, -25.5))); P = P[i:] + P[:i]
        j = min(range(len(P)), key=lambda q: math.dist(P[q], (10.4, -25.4))); c = [P[0], (-X_PORCHE - 0.2, Y_PORTES), (-12.8, Y_PORTES), (-12.8, Y_DEGRES), (12.8, Y_DEGRES), (12.8, Y_PORTES), (X_PORCHE + 0.2, Y_PORTES), *P[j:]]
        return [self.R.p(*p) for p in dehors(c, marge)]

    def dans(self):
        """Points à l'intérieur, pour `style.volumes[].dans` : le corps, le chœur, le campanile, les quatre volumes d'angle, le porche."""
        x, y = CPL['axes_x'], CPL['axes_y_nord']; return [self.R.p(*p) for p in ((0, 0), (0, 32), (-0.3, 44.3), (x, y), (-x, y), (x, -y), (-x, -y), (0, -28), (0, -36.4))]

    def solides(self, tag='zone-facade'):
        """Ce qui arrête : murs droits en boîtes, chevet et angles rentrants le long du contour, piles et contreforts du porche. L'intérieur du porche reste ouvert,
        ses portes sont fermées ; degrés et échiffres sont du relief (`sim.relief`)."""
        S = lambda x0, y0, x1, y1, h: self.R.solide((x0 + x1) / 2, (y0 + y1) / 2, abs(x1 - x0) / 2, abs(y1 - y0) / 2, tag, h); r = POR['ouverture'] / 2; zp = POR['h']['dessus_parapet']
        S(-24.9, -20.4, 24.9, 20.5, TERRASSE); S(-19.9, -25.5, 19.9, -20.4, TERRASSE); S(-10.4, Y_PORTES, 10.4, -25.5, TERRASSE); S(-21.7, 20.5, 21.7, 28.5, TERRASSE); S(-17.5, 28.5, 17.5, 42.0, Z_CHEVET); S(-11.0, 42.0, 11.0, 49.5, Z_CHEVET)
        P = [tuple(p) for p in COTES['contour_mur_exterieur']['points']]; P = simplifier(P if aire(P) > 0 else P[::-1], 0.25)
        for a, b in zip(P, P[1:] + P[:1]):
            l = math.dist(a, b); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); n = ((b[1] - a[1]) / max(l, 1e-6), (a[0] - b[0]) / max(l, 1e-6))
            if m[1] > Y_PORTES - 0.1 and l > (0.35 if m[1] > 28.0 else 0.6): Repere(None, *self.R.p(m[0] - n[0] * 0.6, m[1] - n[1] * 0.6), self.R.rot + math.atan2(b[1] - a[1], b[0] - a[0]), self.R.poser).solide(0, 0, l / 2, 0.6, tag, TERRASSE if m[1] < 28.0 else Z_CHEVET)
        for x in (-1, 1):
            S(x * (5.15 - r), Y_PORCHE, x * r, Y_PORCHE + 1.0, zp); S(x * (5.15 + r), Y_PORCHE, x * X_CONTRE, Y_PORCHE + 1.0, zp); S(x * X_CONTRE, Y_PORCHE - 0.4, x * (X_PORCHE + 0.2), Y_CONTRE, zp)
            q = POR['arcade_laterale_ouverture'] / 2; yc = (Y_CONTRE + Y_PORTES) / 2; S(x * (X_PORCHE - 1.0), Y_CONTRE, x * X_PORCHE, yc - q, zp); S(x * (X_PORCHE - 1.0), yc + q, x * X_PORCHE, Y_PORTES, zp)

    def poses(self): return [self.pose[0], self.z, -self.pose[1], self.pose[2], 1.0]

    def modele(self):
        """Tout en un seul maillage, dans le repère du modèle posé par `poses()` : un appel, et `niveaux` [[modèle lointain, distance]] s'y applique."""
        m = Maille({'position': 3, 'normal': 3, 'color': 3}); c, s = math.cos(self.pose[2]), math.sin(self.pose[2])
        for q in self.mailles.values():
            k = m.n(); m.idx += [k + i for i in q.idx]; m.a['color'] += q.a['color']
            for nom, d in (('position', (self.pose[0], self.z, -self.pose[1])), ('normal', (0.0, 0.0, 0.0))): v = np.asarray(q.a[nom], float).reshape(-1, 3) - d; m.a[nom] += np.stack([v[:, 0] * c - v[:, 2] * s, v[:, 1], v[:, 0] * s + v[:, 2] * c], 1).reshape(-1).tolist()
        return m

    # --- lumière
    def triangles(self):
        """[n, 3, 3] : les triangles dans le repère du lieu (x, y, hauteur)."""
        r = [np.asarray(m.a['position'], float).reshape(-1, 3)[np.asarray(m.idx)].reshape(-1, 3, 3) for m in self.mailles.values()]; T = np.concatenate(r); return np.stack([T[..., 0], -T[..., 2], T[..., 1]], -1)

    def batir(self):
        """Dessine deux fois : la première pour connaître la géométrie, la seconde avec les ombres qu'elle se porte, au soleil du lieu."""
        self.lumiere = Demandes(); self.construire(); Q = np.array(self.lumiere.p, float); T = self.triangles()
        self.lumiere = Reponses(Regard(T, ZO.VERS_SOLEIL, 0.05 if self.fin else 0.1).cache(Q, 0.12) | self.voisins.a_l_ombre(*Q.T)); self.construire(); self.patiner(T); self.alleger(); return self

    def alleger(self):
        """Attributs arrondis (1 mm, 1/256 pour les normales, 1/512 pour les couleurs) : le même dessin, 40 % de moins dans le paquet."""
        for m in self.mailles.values():
            for k, g in (('position', 1024), ('normal', 256), ('color', 512)): m.a[k] = (np.round(np.asarray(m.a[k]) * g) / g).tolist()

    def patiner(self, T, rayons=48):
        """La lumière cuite : l'ombre portée ôte le soleil, la part de ciel et de sol clair que voit chaque sommet règle le renvoi (creux, dessous de corniches, porche)."""
        V = [Regard(T, d, 0.15) for d in directions(rayons)]; D = directions(rayons)
        for m in self.mailles.values():
            p, n = (np.asarray(m.a[k], float).reshape(-1, 3)[:, [0, 2, 1]] * (1, -1, 1) for k in ('position', 'normal')); c = np.asarray(m.a['color']).reshape(-1, 3); f = np.repeat(np.arange(len(m.coins)), m.coins); nue = np.asarray(m.nues)[f]
            g = np.stack([np.bincount(f, p[:, i]) for i in range(3)], 1)[f] / np.asarray(m.coins)[f][:, None]; e = g - p; l = np.linalg.norm(e, axis=1, keepdims=True); q = p + e * np.minimum(0.35, 0.2 / np.maximum(l, 1e-6)) + n * 0.12
            w = np.clip(n @ D.T, 0, None); vu = np.stack([(~v.cache(q, 0.1)) for v in V], 1); a = (w * vu).sum(1) / w.sum(1)
            nl = np.clip(n @ np.array(ZO.VERS_SOLEIL), 0, None)[:, None]; H = ambiance(n[:, 2:3]); dessus = np.clip(n[:, 2:3], 0, 1)
            # le renvoi vient d'en bas et d'en face : entier sur un mur, moitié sur un dessus ; un dessus à l'ombre garde 0,4 de soleil, comme le sol des lieux
            R = 1 + (RENVOI_BUTTE - 1) * (1 - 0.5 * dessus); lit = np.where(np.asarray(m.eclairees)[f][:, None], 1.0, 0.4 * dessus * dessus)
            # teinte telle que le matériau du jeu rende : soleil vu + ambiance × renvoi × part de ciel
            m.a['color'] = (nue * (SOLEIL * nl * lit + H * R * (CREUX + (1 - CREUX) * a)[:, None] ** (0.9, 1.0, 1.12)) / (SOLEIL * nl + H)).reshape(-1).tolist()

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

    def percer(self, o, t, n, u0, u1, z0, z1, trous, c, prof=0.4, fond=VERRE, seg=6, etiquette=None, dos=None):
        """Mur plan de u0 à u1 et de z0 à z1, percé de baies en plein cintre (uc, demi-largeur, bas, naissance) : tableaux, intrados
        et fond (verre sombre ; None = ouvert, on voit au travers). L'étiquette des fonds sert au comptage. `dos` : teinte de la face
        arrière du mur, quand on la voit au travers."""
        P = self.P; Q = self.Q; trous = sorted(trous); u = u0
        def face(A):
            Q.plan([P(o, t, n, *a) for a in A], c, (n[0], n[1], 0))
            if dos: Q.plan([P(o, t, n, *a, -prof) for a in A], dos, (-n[0], -n[1], 0))
        for uc, w, zb, zs in trous:
            if uc - w > u + 1e-6: face([(u, z0), (uc - w, z0), (uc - w, z1), (u, z1)])
            if zb > z0 + 1e-6: face([(uc - w, z0), (uc + w, z0), (uc + w, zb), (uc - w, zb)])
            # écoinçon au-dessus du cintre : chaque pan d'arc relié au cadre, dont les deux coins sont des sommets (trois pans au moins)
            A = [(uc - w * math.cos(math.pi * i / seg), zs + w * math.sin(math.pi * i / seg)) for i in range(seg + 1)]
            B = [(uc - w, zs), *((uc - w + 2 * w * i / (seg - 2), z1) for i in range(seg - 1)), (uc + w, zs)]
            for i in range(seg):
                if math.dist(A[i], B[i]) + math.dist(A[i + 1], B[i + 1]) > 1e-6: face([A[i], A[i + 1], B[i + 1], B[i]])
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
        if u1 > u + 1e-6: face([(u, z0), (u1, z0), (u1, z1), (u, z1)])

    def anneau_baies(self, x, y, apo, nb, z0, z1, trous, c, prof, etiquette, seg, rot=0.0):
        """Polygone de nb pans (apothème apo), chaque pan percé de `trous` (abscisses depuis le milieu du pan)."""
        cote = 2 * apo * math.tan(math.pi / nb)
        for i in range(nb):
            w = rot + 2 * math.pi * i / nb; m = (math.cos(w), math.sin(w)); t = (-m[1], m[0]); o = (x + apo * m[0], y + apo * m[1])
            self.percer(o, t, m, -cote / 2, cote / 2, z0, z1, trous, c, prof, VERRE, seg, etiquette)

    # --- les pièces
    def construire(self):
        self.mailles = {}; self.vers('corps'); self.corps()
        self.vers('facade'); self.porche(); self.facade_haute(); self.tourelles()
        self.vers('coupoles'); [self.coupole(sx, sy) for sx in (-1, 1) for sy in (-1, 1)]
        self.vers('dome'); self.dome()
        self.vers('chevet'); self.chevet()
        self.vers('bronzes'); self.figures()
        return self

    def baie_plate(self, o, t, n, u, w, zb, zc, c=VERRE, d=0.03, seg=4, cadre=0.0, etiquette=''):
        """Baie en plein cintre à fleur de mur, de `zb` à la clé `zc`, noire du dehors (§9) ; `cadre` : largeur de son archivolte claire, en saillie."""
        zs = zc - w; A = [(u - w * math.cos(math.pi * i / seg), zs + w * math.sin(math.pi * i / seg)) for i in range(seg + 1)]; P = self.P; self.Q.tag = etiquette
        self.Q.plan([P(o, t, n, u - w, zb, d), P(o, t, n, u + w, zb, d), *(P(o, t, n, *a, d) for a in A[::-1])], c, (n[0], n[1], 0)); self.Q.tag = ''
        if not cadre: return
        f = 1 + cadre / w; e = d + 0.12
        for a, b in zip(A, A[1:]): self.Q.plan([P(o, t, n, *a, d), P(o, t, n, *b, d), P(o, t, n, u + (b[0] - u) * f, zs + (b[1] - zs) * f, e), P(o, t, n, u + (a[0] - u) * f, zs + (a[1] - zs) * f, e)], PALE, (n[0], n[1], 0.1))
        for s in (-1, 1): self.Q.plan([P(o, t, n, u + s * w, zb, d), P(o, t, n, u + s * w, zs, d), P(o, t, n, u + s * w * f, zs, e), P(o, t, n, u + s * w * f, zb, e)], PALE, (n[0] - s * t[0] * 0.1, n[1] - s * t[1] * 0.1, 0))

    def ceinture(self, P, z0, z1, d, coupes=(), glacis=0.0):
        """Corniche de pierre autour du contour fermé `P` : sous-face sombre en biseau, face claire, dessus (penché de `glacis`, qui le ramène au mur ou à la terrasse) ; rien sur les lignes `coupes`."""
        E = dehors(P, d); I = dehors(P, -0.3); zm = z0 + (z1 - z0) * 0.4
        for i in range(len(P)):
            j = (i + 1) % len(P); a, b, ea, eb, ia, ib = P[i], P[j], E[i], E[j], I[i], I[j]
            if any(abs(a[1] - y) < 1e-6 and abs(b[1] - y) < 1e-6 for y in coupes): continue
            n = (b[1] - a[1], a[0] - b[0]); self.Q.plan([(*a, z0), (*b, z0), (*eb, zm), (*ea, zm)], GRISE, (*n, -1)); self.Q.plan([(*ea, zm), (*eb, zm), (*eb, z1), (*ea, z1)], PALE, (*n, 0))
            self.Q.plan([(*ea, z1), (*eb, z1), (*ib, z1 + glacis), (*ia, z1 + glacis)], PALE, (0, 0, 1))

    def corps(self):
        """Le contour officiel extrudé : contreforts plats du relevé, corniche à 15 m et corniche de terrasse, chevet plus bas ; bras à pignons et à égout
        saillant, baies étroites des flancs, tours des transepts, clochetons d'angle. Les murs descendent sous le sol le plus bas du tour."""
        P = [tuple(p) for p in COTES['contour_mur_exterieur']['points']]; P = P if aire(P) > 0 else P[::-1]; G = simplifier(P, FINESSE[0]); P = simplifier(P, FINESSE[self.fin])
        # trois hauteurs : devant le mur haut, le contour officiel est le mur des portes (jusqu'au parapet du porche) ; puis la terrasse ; puis le chevet
        zp = POR['h']['dessus_parapet']; zk = POR['h']['cle_intrados']; coupes = (Y_FACADE, Y_CHEVET); trois = lambda C: (couper(C, Y_FACADE, -1), couper(couper(C, Y_FACADE, 1), Y_CHEVET, -1), couper(C, Y_CHEVET, 1))
        for part, h in zip(trois(P), (zp, TERRASSE, Z_CHEVET)):
            for a, b in zip(part, part[1:] + part[:1]):
                if any(abs(a[1] - y) < 1e-6 and abs(b[1] - y) < 1e-6 for y in coupes): continue
                # sous le porche : le même mur, à l'ombre, arrêté au plafond ; il n'est pas doublé
                dessous = h == zp and max(a[1], b[1]) < Y_PORTES + 0.01 and max(abs(a[0]), abs(b[0])) < X_CONTRE + 0.1
                self.Q.plan([(*a, 0.0 if dessous else SOUS), (*b, 0.0 if dessous else SOUS), (*b, zk if dessous else h), (*a, zk if dessous else h)], SOMBRE if dessous else PIERRE, (b[1] - a[1], a[0] - b[0], 0))
            for t in oreilles(couper(part, Y_PORTES, 1) if h == zp else part): self.Q.plan([(*q, h) for q in t], PALE, (0, 0, 1))
        _, haut, bas = trois(G); self.ceinture(haut, TERRASSE - 0.75, TERRASSE + 0.25, 0.4, coupes, -0.25)
        if self.fin: self.ceinture(haut, 14.5, 15.1, 0.3, coupes, 0.2); self.ceinture(bas, Z_CHEVET - 0.6, Z_CHEVET + 0.15, 0.3, coupes, -0.15)
        # ressaut au-dessus du mur des portes, de part et d'autre du mur haut ; ressaut entre les deux hauteurs, au-dessus du chevet
        xs = coupe(P, Y_FACADE); xn = coupe(P, Y_CHEVET)
        for x0, x1 in ((xs[0], -BRAS), (BRAS, xs[1])): self.Q.plan([(x0, Y_FACADE, zp), (x1, Y_FACADE, zp), (x1, Y_FACADE, TERRASSE), (x0, Y_FACADE, TERRASSE)], PIERRE, (0, -1, 0))
        for x0, x1 in ((xn[0], -BRAS), (BRAS, xn[1])): self.Q.plan([(x0, Y_CHEVET, Z_CHEVET), (x1, Y_CHEVET, Z_CHEVET), (x1, Y_CHEVET, TERRASSE), (x0, Y_CHEVET, TERRASSE)], PIERRE, (0, 1, 0))
        # la nef est en trois travées : une face trop longue ne peut pas être moitié au soleil, moitié à l'ombre du dôme
        # bras : murs hauts jusqu'à l'égout, toits de pierre à deux pans, corniche d'égout, pignons
        for x0, y0, x1, y1, t, n, u0, u1, pignon in (*((-BRAS, a, BRAS, b, 0, 1, a, b, None) for a, b in ((Y_FACADE, -22.0), (-22.0, -11.0), (-11.0, 0.0))), (-BRAS, 0.0, BRAS, Y_CHEVET + 1.0, 0, 1, 0.0, Y_CHEVET + 1.0, None), (-21.9, -BRAS, 0.0, BRAS, 1, 0, -21.9, 0.0, -21.9), (0.0, -BRAS, 21.9, BRAS, 1, 0, 0.0, 21.9, 21.9)):
            p = (lambda u, v, z: (u, v, z)) if t else (lambda u, v, z: (v, u, z)); vers = (lambda v, z: (0, v, z)) if t else (lambda v, z: (v, 0, z))
            for s in (-1, 1):
                self.Q.plan([p(u0, s * BRAS, TERRASSE), p(u1, s * BRAS, TERRASSE), p(u1, s * BRAS, EGOUT), p(u0, s * BRAS, EGOUT)], PIERRE, vers(s, 0))
                e = 0.35; ze = EGOUT - PENTE * e; self.Q.plan([p(u0, s * (BRAS + e), ze), p(u1, s * (BRAS + e), ze), p(u1, 0, FAITE), p(u0, 0, FAITE)], PALE, vers(s, 1))
                if self.fin: self.Q.plan([p(u0, s * BRAS, ze - 0.45), p(u1, s * BRAS, ze - 0.45), p(u1, s * (BRAS + e), ze), p(u0, s * (BRAS + e), ze)], GRISE, vers(s, -1))
            if pignon: self.Q.plan([(pignon, -BRAS, TERRASSE), (pignon, BRAS, TERRASSE), (pignon, BRAS, EGOUT), (pignon, 0, FAITE), (pignon, -BRAS, EGOUT)], PIERRE, (pignon, 0, 0))
        # le dernier mètre du bras nord, entre le mur haut et l'abside
        for s in (-1, 1): self.Q.plan([(s * BRAS, Y_CHEVET, Z_CHEVET), (s * BRAS, Y_CHEVET + 1.0, Z_CHEVET), (s * BRAS, Y_CHEVET + 1.0, TERRASSE), (s * BRAS, Y_CHEVET, TERRASSE)], PIERRE, (s, 0, 0))
        # tours carrées au bout des transepts, terrasse crénelée (photo : x de 21,9 à 25,4, 24,7 m)
        tt = COTES['tours_transept']; zt = tt['h']; hb = CPL['rose']
        for s in (-1, 1):
            a, b = sorted((s * tt['x'][0], s * 25.0))
            for y0, y1 in ((-BRAS, -BRAS + 3.4), (BRAS - 3.4, BRAS)):
                self.boite(a, y0, b, y1, TERRASSE, zt - 0.8, PIERRE, 'snoe'); self.boite(a - 0.2, y0 - 0.2, b + 0.2, y1 + 0.2, zt - 0.8, zt - 0.5, PALE, 'hsnoeb')
                if self.fin:
                    for i in range(2):
                        for v0 in (y0 - 0.2, y1 - 0.2): self.boite(a + 0.3 + i * 1.6, v0, a + 0.3 + i * 1.6 + 0.9, v0 + 0.4, zt - 0.5, zt, PALE, 'hsnoe')
            # le mur du bras entre les deux tours, son dessus, et ses baies (estimées : le type et les cotes des baies relevées au sud)
            self.boite(a, -BRAS + 3.4, b, BRAS - 3.4, TERRASSE, EGOUT - 1.0, PIERRE, 'hoe')
            o, t, n = (s * 24.8, 0.0), (0, 1), (s, 0); fc = FH['fenetre_centrale']; k = {} if self.fin else {'seg': 2}
            self.baie_plate(o, t, n, 0.0, 1.0, fc['h'][0] + 0.6, fc['h'][1], cadre=0.45 if self.fin else 0.0, **k)
            for u, zc in ((-1.4, 12.6), (0.0, 13.8), (1.4, 12.6)): self.baie_plate(o, t, n, u, 0.3, 5.0, zc, seg=2)
            if self.fin:
                for u in (-6.1, 6.1): self.baie_plate(o, t, n, u, 0.35, 6.0, 12.6, seg=2); self.baie_plate(o, t, n, u, 0.35, 16.0, 20.2, seg=2)
        # clochetons des angles du dehors (§5, vus, non mesurés) : base carrée, fût rond, calotte, fleuron
        for sx in (-1, 1):
            for sy in (-1, 1):
                x, y, m = sx * 23.4, sy * 19.0, 8 if self.fin else 5; self.boite(x - 1.25, y - 1.25, x + 1.25, y + 1.25, TERRASSE, 24.6, PIERRE, 'hsnoe'); self.rond(x, y, 1.0, 1.0, 24.6, 27.0, m, PIERRE)
                if self.fin: self.rond(x, y, 1.0, 1.2, 27.0, 27.2, m, GRISE); self.rond(x, y, 1.2, 1.2, 27.2, 27.4, m, PALE)
                self.profil(x, y, [(27.4 if self.fin else 27.0, 1.2), (28.3, 0.95), (29.0, 0.3), (30.0, 0.0)], m, COUPOLE)

    def porche(self):
        """Trois arcades (clé à 8,03), une sur chaque côté, contreforts d'angle, 22 corbeaux, parapet ; portes de bronze au fond ; degrés."""
        h = POR['h']; zc, zk, zp = h['corbeaux'], h['cle_intrados'], h['dessus_parapet']; w = POR['ouverture'] / 2; S = (0, Y_PORCHE); t, n = (1, 0), (0, -1)
        seg = 8 if self.fin else 3; ep = 1.0
        self.percer(S, t, n, -X_CONTRE, X_CONTRE, 0, zc, [(x, w, 0.0, zk - w) for x in POR['axes_arcades_x']], PIERRE, ep, None, seg, dos=SOMBRE)
        # plafond, sol, mur des portes et ses trois portes
        Yi = Y_PORCHE + ep
        self.Q.plan([(-X_CONTRE, Yi, zk), (X_CONTRE, Yi, zk), (X_CONTRE, Y_PORTES, zk), (-X_CONTRE, Y_PORTES, zk)], SOMBRE, (0, 0, -1))
        self.Q.plan([(-12.0, Y_PORCHE, 0.0), (12.0, Y_PORCHE, 0.0), (12.0, Y_PORTES, 0.0), (-12.0, Y_PORTES, 0.0)], MARCHE, (0, 0, 1))
        # le mur des portes est celui du contour officiel (`corps`) : un second ici serait dans le même plan
        for x in POR['axes_arcades_x']: self.quad((0, Y_PORTES), t, n, x - 1.25, 0, x + 1.25, 5.2, PORTE, 0.03); self.baie_plate((0, Y_PORTES), t, n, x, 1.25, 5.2, 6.6, c=GRISE)
        # côtés : une arcade de 2,9 m entre le contrefort et le mur de la façade
        ws = POR['arcade_laterale_ouverture'] / 2; yc = (Y_CONTRE + Y_PORTES) / 2
        for s in (-1, 1):
            o = (s * X_PORCHE, 0); ts = (0, -s); u = lambda y: -s * y
            a, b = sorted((u(Y_CONTRE), u(Y_PORTES)))
            self.percer(o, ts, (s, 0), a, b, 0, zc, [(u(yc), ws, 0.0, zk - 0.9 - ws)], PIERRE, ep, None, seg, dos=SOMBRE)
            self.Q.plan([(s * X_CONTRE, Y_PORCHE, zc), (s * X_CONTRE, Y_PORTES, zc), (s * X_CONTRE, Y_PORTES, zp), (s * X_CONTRE, Y_PORCHE, zp)], PIERRE, (s, 0, 0))
            self.Q.plan([(s * X_CONTRE, Y_CONTRE, zk), (s * X_PORCHE, Y_CONTRE, zk), (s * X_PORCHE, Y_PORTES, zk), (s * X_CONTRE, Y_PORTES, zk)], SOMBRE, (0, 0, -1))
            # contrefort d'angle : à fruit, larmier vers 9 m, socle du cavalier
            x0, x1 = sorted((s * X_CONTRE, s * (X_PORCHE + 0.2)))
            self.quad(o, ts, (s, 0), a, SOUS, b, 0, PIERRE)
            self.boite(x0, Y_PORCHE - 0.4, x1, Y_CONTRE, SOUS, 9.0, PIERRE, 'snoe'); self.boite(x0 - 0.15, Y_PORCHE - 0.6, x1 + 0.15, Y_CONTRE + 0.15, 9.0, 9.4, PALE, 'hsnoeb')
            self.boite(x0 + 0.15, Y_PORCHE - 0.3, x1 - 0.15, Y_CONTRE - 0.2, 9.4, h['dessus_socles_statues'], PIERRE, 'hsnoe')
            # coulures vertes sous le bronze (§8)
            for i, (dx, l) in enumerate(((0.45, 3.2), (0.9, 5.0), (1.35, 2.4), (1.6, 4.1))):
                if not self.fin and i % 2: continue
                xx = (x0 if s > 0 else x1) + s * dx; zz = h['dessus_socles_statues'] - 0.05
                self.Q.plan([(xx - 0.09, Y_PORCHE - 0.32, zz - l), (xx + 0.09, Y_PORCHE - 0.32, zz - l), (xx + 0.12, Y_PORCHE - 0.32, zz), (xx - 0.12, Y_PORCHE - 0.32, zz)], COULURE, (0, -1, 0))
        # corniche à corbeaux et parapet lisse
        nb = POR['corbeaux_face_sud']; pas = 2 * X_CONTRE / nb
        if self.fin:
            self.Q.tag = 'corbeau'
            for i in range(nb): u0 = -X_CONTRE + (i + 0.5) * pas; self.caisse(S, t, n, u0 - 0.14, zc - 0.42, u0 + 0.14, zc, 0, 0.32, GRISE, 'fgdb')
            self.Q.tag = ''
        self.caisse(S, t, n, -X_CONTRE, zc, X_CONTRE, zc + 0.3, 0, 0.4, PALE, 'fhb'); self.caisse(S, t, n, -X_CONTRE, zc + 0.3, X_CONTRE, zp, 0, 0.1, PIERRE, 'fh')
        self.Q.plan([(-X_CONTRE, Y_PORCHE, zp), (X_CONTRE, Y_PORCHE, zp), (X_CONTRE, Y_PORTES, zp), (-X_CONTRE, Y_PORTES, zp)], PALE, (0, 0, 1))
        for s in (-1, 1): self.Q.plan([(s * X_CONTRE, Y_CONTRE, zc), (s * X_PORCHE, Y_CONTRE, zc), (s * X_PORCHE, Y_PORTES, zc), (s * X_CONTRE, Y_PORTES, zc)], PALE, (0, 0, 1))
        # degrés : du parvis (-3) au porche, deux volées et un palier (nombre de marches à relever), entre deux échiffres
        l = 12.0; y1 = Y_PORCHE
        for i in range(9, -1, -1):
            z, y0 = 0.3 * (i - 9), y1 - (2.0 if i == 4 else 0.5 if i == 9 else 0.4)
            self.Q.plan([(-l, y0, z), (l, y0, z), (l, y1, z), (-l, y1, z)], MARCHE, (0, 0, 1)); self.Q.plan([(-l, y0, z - 0.3), (l, y0, z - 0.3), (l, y0, z), (-l, y0, z)], GRISE, (0, -1, 0)); y1 = y0
        for s in (-1, 1):
            for x, v in ((s * l, -s), (s * (l + 0.8), s)): self.Q.plan([(x, Y_DEGRES, SOUS), (x, Y_PORTES, SOUS), (x, Y_PORTES, 0.5), (x, Y_PORCHE - 0.4, 0.5), (x, Y_DEGRES, -2.4)], PIERRE, (v, 0, 0))
            a, b = s * l, s * (l + 0.8); self.Q.plan([(a, Y_DEGRES, SOUS), (b, Y_DEGRES, SOUS), (b, Y_DEGRES, -2.4), (a, Y_DEGRES, -2.4)], PIERRE, (0, -1, 0)); [self.Q.plan([(u, Y_PORTES, SOUS), (v, Y_PORTES, SOUS), (v, Y_PORTES, h1), (u, Y_PORTES, h1)], PIERRE, (0, 1, 0)) for u, v, h1 in ((s * X_PORCHE, a, 0.0), (a, b, 0.5))]
            self.Q.plan([(a, Y_DEGRES, -2.4), (b, Y_DEGRES, -2.4), (b, Y_PORCHE - 0.4, 0.5), (a, Y_PORCHE - 0.4, 0.5)], PALE, (0, 0, 1)); self.Q.plan([(a, Y_PORCHE - 0.4, 0.5), (b, Y_PORCHE - 0.4, 0.5), (b, Y_PORTES, 0.5), (a, Y_PORTES, 0.5)], PALE, (0, 0, 1))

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
                if self.fin: self.rond(x, Y_FACADE - 0.35, 0.16, 0.16, cz[0], cz[1], 6, PALE); self.boite(x - 0.24, Y_FACADE - 0.6, x + 0.24, Y_FACADE, cz[1], cz[1] + 0.35, PALE, 'hsoeb'); self.boite(x - 0.2, Y_FACADE - 0.55, x + 0.2, Y_FACADE, cz[0] - 0.2, cz[0], PALE, 'hsoeb')
                else: self.boite(x - 0.16, Y_FACADE - 0.5, x + 0.16, Y_FACADE, cz[0], cz[1], PALE, 'soeb')
        # corniche et ses petits corbeaux serrés ; mur du pignon ; rampants ; édicule
        self.caisse(o, t, n, -BRAS - 0.3, zco[0], BRAS + 0.3, zco[1], 0, 0.45, PALE, 'fhbgd')
        if self.fin:
            for i in range(28):
                u = -BRAS + (i + 0.5) * 2 * BRAS / 28
                if abs(u) > 1.2: self.caisse(o, t, n, u - 0.09, zco[0] - 0.3, u + 0.09, zco[0], 0, 0.3, GRISE, 'fgdb')
        self.quad(o, t, n, -BRAS, zco[1], BRAS, EGOUT, PIERRE)
        g = FH['pignon']; xa, za = g['bas']; xb, zb = g['haut']
        for s in (-1, 1): self.Q.plan([self.P(o, t, n, s * xa, za), self.P(o, t, n, s * xb, za), self.P(o, t, n, s * xb, zb)], PIERRE, (0, -1, 0))
        for s in (-1, 1):
            # rampant à corbeaux : une tablette en pente
            d = 0.5; p = [self.P(o, t, n, s * xa, za, 0), self.P(o, t, n, s * xb, zb, 0), self.P(o, t, n, s * xb, zb + 0.35, d), self.P(o, t, n, s * xa, za + 0.35, d)]
            self.Q.plan(p, PALE, (0, -0.6, 0.8))
            self.Q.plan([self.P(o, t, n, s * xa, za, 0), self.P(o, t, n, s * xb, zb, 0), self.P(o, t, n, s * xb, zb, d), self.P(o, t, n, s * xa, za, d)], GRISE, (0, -0.5, -0.85))
            self.Q.plan([p[3], p[2], self.P(o, t, n, s * xb, zb, d), self.P(o, t, n, s * xa, za, d)], PALE, (0, -1, 0))
            # médaillon de chaque côté (relief à venir en atlas) : un disque gris
            if self.fin: self.disque_mur(o, t, n, s * 5.0, 25.4, 0.7, GRISE, 0.05, 8)
        self.edicule(o, t, n, seg)

    def disque_mur(self, o, t, n, u, z, r, c, d, k):
        self.Q.plan([self.P(o, t, n, u + r * math.cos(2 * math.pi * i / k), z + r * math.sin(2 * math.pi * i / k), d) for i in range(k)], c, (n[0], n[1], 0))

    def edicule(self, o, t, n, seg):
        """L'édicule du Christ : il monte de 24,4 à 33 m, bien au-dessus de la pointe du pignon (28,1) ; niche, colonnes jumelées, fronton bas."""
        w, z0, ze, zf, rn = CHR['demi_largeur'], CHR['h_base'], CHR['h_egout'], CHR['h_faite'], CHR['niche_r']; d0, d1 = -1.2, 0.9
        self.caisse(o, t, n, -w, z0, w, ze, d0, d1, PIERRE, 'gdb')
        # le dos, au-dessus du toit de la nef
        self.Q.plan([self.P(o, t, n, *a, d0) for a in ((-w, z0), (w, z0), (w, ze), (0, zf), (-w, ze))], PIERRE, (0, 1, 0))
        self.percer(self.P(o, t, n, 0, 0, d1)[:2], t, n, -w, w, z0, ze, [(0.0, rn, z0 + 0.1, CHR['statue_h'][1] + 0.4)], PIERRE, 0.7, SOMBRE, seg)
        # fronton bas à denticules, dessus
        self.caisse(o, t, n, -w - 0.15, ze - 0.25, w + 0.15, ze, d0, d1 + 0.15, PALE, 'fgdb')
        for s in (-1, 1):
            self.Q.plan([self.P(o, t, n, s * (w + 0.15), ze, d1 + 0.15), self.P(o, t, n, 0, zf, d1 + 0.15), self.P(o, t, n, 0, zf, d0), self.P(o, t, n, s * (w + 0.15), ze, d0)], PALE, (s * (zf - ze), 0, w))
        for s in (-1, 1): self.Q.plan([self.P(o, t, n, s * (w + 0.15), ze, d1 + 0.15), self.P(o, t, n, 0, ze, d1 + 0.15), self.P(o, t, n, 0, zf, d1 + 0.15)], PIERRE, (0, -1, 0))
        self.rond(0, Y_FACADE - d1 - 0.1, 0.12, 0.0, zf, zf + 0.6, 4, PALE)
        if self.fin:
            for s in (-1, 1):
                for du in (0.25, 0.65): self.rond(s * (w - du), Y_FACADE - d1 - 0.18, 0.13, 0.13, z0 + 0.2, ze - 0.3, 6, PALE); self.disque(s * (w - du), Y_FACADE - d1 - 0.18, 0.13, z0 + 0.2, 6, GRISE, False)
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
            for zb in TOU['bandeaux_h']: self.rond(x, y, r - 0.02, r + 0.12, zb - 0.3, zb, n, PALE, math.pi / 8); self.disque(x, y, r + 0.12, zb, n, PALE, True, math.pi / 8) if self.fin else None
            if self.fin:
                for k in range(n):
                    a = 2 * math.pi * (k + 0.5) / n
                    # fentes étroites sur les faces vers le sud et les côtés
                    m = (math.cos(a), math.sin(a)); o = (x + r * math.cos(math.pi / n) * m[0], y + r * math.cos(math.pi / n) * m[1])
                    if m[1] < 0.3: self.quad(o, (-m[1], m[0]), m, -0.09, 23.6, 0.09, 26.2, VERRE, 0.02)
            cal = [(zc0 - 0.12, r - 0.02), (zc0, r + 0.1)] + [(zc0 + (zc1 - zc0) * math.sin(math.pi / 2 * i / 3), (r + 0.1) * math.cos(math.pi / 2 * i / 3) + 0.12) for i in range(1, 4)]
            self.profil(x, y, cal if self.fin else cal[:3] + cal[-1:], 8, COUPOLE, math.pi / 8)
            self.rond(x, y, 0.25, 0.0, zc1, TOU['fleuron_h'], 4, PALE)

    def coupole(self, sx, sy):
        """Une coupole d'angle : bloc bas (le corps), rose à dix lobes et arc de décharge sur ses deux faces au dehors, beffroi octogonal à baies
        jumelles, corniche, coupole à gradins, lanternon et fleuron. Le nord est dit semblable au sud (à relever)."""
        x, y = sx * CPL['axes_x'], sy * CPL['axes_y_nord']; seg = (4 if sy < 0 else 3) if self.fin else 2; bf = CPL['beffroi_octogonal']; z0, z1 = bf['h']
        apo, wb = 4.55, bf['baie_largeur'] / 2; zb0, zb1 = bf['baies_jumelees_h']
        if self.fin: self.anneau_baies(x, y, apo, 8, z0, z1, [(-0.7, wb, zb0, zb1 - wb), (0.7, wb, zb0, zb1 - wb)], PIERRE, 0.35, 'beffroi', seg)
        else:
            self.rond(x, y, apo / math.cos(math.pi / 8), apo / math.cos(math.pi / 8), z0, z1, 8, PIERRE, math.pi / 8)
            for i in range(8): m = (math.cos(math.pi * i / 4), math.sin(math.pi * i / 4)); [self.quad((x + apo * m[0], y + apo * m[1]), (-m[1], m[0]), m, u - wb, zb0, u + wb, zb1 - 0.2, VERRE, 0.05) for u in (-0.7, 0.7)]
        rc = apo / math.cos(math.pi / 8); zk0, zk1 = CPL['corniche_h']
        self.rond(x, y, rc - 0.05, rc + 0.6, zk0, zk0 + 0.4, 8, GRISE, math.pi / 8); self.rond(x, y, rc + 0.6, rc + 0.6, zk0 + 0.4, zk1, 8, PALE, math.pi / 8)
        self.rond(x, y, rc + 0.6, CPL['profil_h_r'][0][1], zk1, zk1 + 0.01, 8, PALE, math.pi / 8)
        prof = [(zk1, CPL['profil_h_r'][0][1])] + [tuple(p) for p in CPL['profil_h_r']]
        n = 24 if self.fin else 12
        # gradins : chaque assise de la coupole fait une petite marche (§5) ; le lanternon est un noyau sombre et ses colonnettes
        zl0, zl1 = 40.17, 43.26
        bas = [(z, r) for z, r in prof if z <= zl0]; haut = [(z, r) for z, r in prof if z >= zl1]
        if self.fin:
            for i, ((za, ra), (zb, rb)) in enumerate(zip(bas, bas[1:])):
                g = 0.09 if i % 2 else 0.0; self.rond(x, y, ra, rb + g, za, zb - g, n, COUPOLE)
                if g: self.rond(x, y, rb + g, rb, zb - g, zb, n, PALE)
            self.disque(x, y, bas[-1][1], zl0, n, COUPOLE); self.rond(x, y, 0.8, 0.8, zl0, zl1, 8, VERRE)
            for i in range(6): a = 2 * math.pi * i / 6; self.rond(x + 1.0 * math.cos(a), y + 1.0 * math.sin(a), 0.12, 0.12, zl0, zl1, 4, PALE)
        else:
            bas = bas[:3] + bas[3:-1:2] + bas[-1:]; haut = haut[:2] + haut[3::2]; self.profil(x, y, bas, n, COUPOLE); self.rond(x, y, 0.95, 0.95, zl0, zl1, 6, GRISE)
        self.rond(x, y, 0.7, haut[0][1], zl1, zl1 + 0.01, 12 if self.fin else 6, GRISE); self.profil(x, y, haut, 12 if self.fin else 6, COUPOLE)
        self.rond(x, y, 0.06, 0.06, haut[-1][0], haut[-1][0] + 0.6, 4, PALE); self.boite(x - 0.3, y - 0.05, x + 0.3, y + 0.05, haut[-1][0] + 0.3, haut[-1][0] + 0.42, PALE, 'hsnoeb')
        # rose à dix lobes et arc de décharge sur les deux faces du dehors (huit roses en tout)
        rose = CPL['rose']; zr, rl = rose['h_centre'], rose['rayon_lobes']; ad = CPL['arc_de_decharge']
        for t, nn in (((1, 0), (0, sy)), ((0, 1), (sx, 0))):
            o = mur_de_rose(sx, sy, nn, FINESSE[self.fin])
            P = self.P; d = 0.06; self.Q.tag = 'rose'; bas_vu = nn[1] <= 0
            if self.fin:
                self.Q.tag = 'lobe'
                for i in range(rose['lobes']):
                    a = 2 * math.pi * i / rose['lobes']; cu, cz = rl * 0.68 * math.cos(a), zr + rl * 0.68 * math.sin(a)
                    self.disque_mur(o, t, nn, cu, cz, rl * 0.19, VERRE, d, 6)
                self.Q.tag = 'rose'
                self.disque_mur(o, t, nn, 0, zr, rl * 0.3, SOMBRE, d, 6)
                R = [(rl * math.cos(2 * math.pi * i / 16), zr + rl * math.sin(2 * math.pi * i / 16)) for i in range(17)]
                for a, b in zip(R, R[1:]): self.Q.plan([P(o, t, nn, a[0], a[1], d), P(o, t, nn, b[0], b[1], d), P(o, t, nn, b[0] * 1.15, zr + (b[1] - zr) * 1.15, d), P(o, t, nn, a[0] * 1.15, zr + (a[1] - zr) * 1.15, d)], PALE, (nn[0], nn[1], 0))
            else:
                self.disque_mur(o, t, nn, 0, zr, rl, VERRE, d, 8)
                if bas_vu: self.quad(o, t, nn, -0.35, 6.0, 0.35, 13.4, VERRE, d)
            zs = ad['h_cle'] - ad['r']; A = [(-ad['r'] * math.cos(math.pi * i / 8), zs + ad['r'] * math.sin(math.pi * i / 8)) for i in range(9)]
            if self.fin:
                for a, b in zip(A, A[1:]): self.Q.plan([P(o, t, nn, a[0], a[1], d), P(o, t, nn, b[0], b[1], d), P(o, t, nn, b[0] * 1.1, zs + (b[1] - zs) * 1.1, d + 0.1), P(o, t, nn, a[0] * 1.1, zs + (a[1] - zs) * 1.1, d + 0.1)], PALE, (nn[0], nn[1], 0.2))
                # trois hautes fenêtres étroites du bloc bas, celle du milieu plus haute
                for u, zh in ((-1.4, 12.6), (0.0, 13.8), (1.4, 12.6)): 
                    if bas_vu: self.baie_plate(o, t, nn, u, 0.22, 6.0, zh, seg=2, etiquette='rose')
                # pignon en gradins au-dessus de l'arc
                self.Q.tag = ''
                for i, (l, z) in enumerate(((4.0, 21.75), (3.0, 22.3), (1.8, 22.85))): self.caisse(o, t, nn, -l, z - 0.55, l, z, 0, 0.55 - 0.03 * i, PIERRE, 'fhgdb' if i == 0 else 'fhgd')
            self.Q.tag = ''

    def dome(self):
        """Grand dôme : socle, tambour à 20 baies et 40 colonnettes, corniche basse, galerie de 60 arcades, corniche haute, coupole ovoïde
        à 40 pans au profil relevé, lanternon, croix."""
        n = 40 if self.fin else 16; seg = 4 if self.fin else 1; rt = GD['tambour_r']; zcb0, zcb1 = GD['corniche_basse']['h']; rcb = GD['corniche_basse']['r']
        zsoc = 32.0
        self.rond(0, 0, 10.7, 10.7, TERRASSE, zsoc, n, PIERRE); self.rond(0, 0, 10.9, 10.9, zsoc - 0.5, zsoc, n, PALE); self.disque(0, 0, 10.9, zsoc, n, PALE) if not self.fin else None
        if self.fin: self.rond(0, 0, 10.9, rt - 0.05, zsoc, zsoc + 0.01, n, PALE)
        wb = GD['baie_largeur'] / 2; zk = GD['baie_h_cle']
        if self.fin:
            self.anneau_baies(0, 0, rt, GD['baies_tambour'], zsoc, zcb0 + 0.07, [(0.0, wb, zk - 5.2, zk - wb)], PIERRE, 0.45, 'baie', seg)
            for i in range(GD['baies_tambour']):
                w = 2 * math.pi * (i + 0.5) / GD['baies_tambour']
                for dw in (-0.035, 0.035): self.rond((rt + 0.25) * math.cos(w + dw), (rt + 0.25) * math.sin(w + dw), 0.15, 0.15, zsoc + 0.4, zcb0 - 0.3, 4, PALE)
        else:
            self.rond(0, 0, rt, rt, zsoc, zcb0, 20, PIERRE)
            self.Q.tag = 'baie'
            for i in range(GD['baies_tambour']):
                w = 2 * math.pi * i / GD['baies_tambour']; m = (math.cos(w), math.sin(w)); o = (rt * 1.004 * m[0], rt * 1.004 * m[1])
                self.quad(o, (-m[1], m[0]), m, -wb, zk - 5.2, wb, zk, VERRE)
            self.Q.tag = ''
        # corniche basse, la plus large, damier dessous (atlas, plus tard) ; bandeau ; galerie
        self.rond(0, 0, rt - 0.12, rcb, zcb0, zcb0 + 0.5, n, GRISE); self.rond(0, 0, rcb, rcb, zcb0 + 0.5, zcb1, n, PALE); self.rond(0, 0, rcb, 10.6, zcb1, zcb1 + 0.01, n, PALE)
        gl = GD['galerie']; zg0, zg1 = gl['h']; self.rond(0, 0, 10.6, 10.6, zcb1, zg0, n, PIERRE)
        wa, pas = gl['arcade_largeur'] / 2, gl['entraxe']
        if self.fin:
            self.rond(0, 0, 10.6, gl['r'] - 0.05, zg0, zg0 + 0.01, n, PALE)
            # arcades de 42 cm à 47 m de haut : à fleur, leur creux ne se verrait pas (1 200 triangles de moins)
            # le mur monte dans la corniche : ses 20 pans sont en retrait de l'anneau à 40 pans, le jour se voyait d'en haut
            self.rond(0, 0, gl['r'] / math.cos(math.pi / 20), gl['r'] / math.cos(math.pi / 20), zg0, zg1 + 0.3, gl['groupes'], PIERRE, math.pi / 20)
            for i in range(gl['groupes']):
                w = 2 * math.pi * i / gl['groupes']; m = (math.cos(w), math.sin(w))
                for k in (-1, 0, 1): self.baie_plate((gl['r'] * m[0], gl['r'] * m[1]), (-m[1], m[0]), m, k * pas, wa, zg0 + 0.25, zg1 - 0.12, d=0.02, seg=3, etiquette='arcade')
            for i in range(gl['groupes']):
                w = 2 * math.pi * (i + 0.5) / gl['groupes']; m = (math.cos(w), math.sin(w)); self.caisse((gl['r'] * m[0], gl['r'] * m[1]), (-m[1], m[0]), m, -0.25, zg0, 0.25, zg1, 0, 0.22, PALE, 'fgd')
        else:
            self.rond(0, 0, 10.6, gl['r'] - 0.3, zg0, zg0 + 0.01, n, PALE); self.rond(0, 0, gl['r'], gl['r'], zg0, zg1, 20, PIERRE)
            self.Q.tag = 'arcade'
            for i in range(gl['groupes']):
                w = 2 * math.pi * i / gl['groupes']; m = (math.cos(w), math.sin(w)); o = (gl['r'] * 1.004 * m[0], gl['r'] * 1.004 * m[1])
                for k in (-1, 0, 1): self.quad(o, (-m[1], m[0]), m, k * pas - wa, zg0 + 0.25, k * pas + wa, zg1 - 0.12, VERRE)
            self.Q.tag = ''
        zch, rch = GD['corniche_haute']['h'], GD['corniche_haute']['r']; prof = [tuple(p) for p in GD['profil_h_r']]
        self.rond(0, 0, gl['r'] - 0.12, rch, zg1, zg1 + 0.5, n, GRISE); self.rond(0, 0, rch, rch, zg1 + 0.5, zch, n, PALE)
        self.rond(0, 0, rch, prof[0][1] + 0.2, zch, zch + 0.01, n, PALE); self.rond(0, 0, prof[0][1] + 0.2, prof[0][1] + 0.2, zch, prof[0][0] - 0.3, n, PIERRE)
        self.rond(0, 0, prof[0][1] + 0.2, prof[0][1], prof[0][0] - 0.3, prof[0][0], n, PALE)
        # la coupole : profil relevé jusqu'au pied du lanternon, assises en gradins fins
        zl0, zl1 = GD['lanternon']['colonnes_h']; cou = [(z, r) for z, r in prof if z <= zl0]; cou = cou if self.fin else cou[:-1:2] + cou[-1:]; tete = [(z, r) for z, r in prof if z >= zl1]; tete = [(zl1, tete[0][1]), *tete]
        for i, ((za, ra_), (zb, rb)) in enumerate(zip(cou, cou[1:])):
            g = 0.08 if self.fin and i % 3 == 1 else 0.0; self.rond(0, 0, ra_, rb + g, za, zb - g, n, COUPOLE)
            if g: self.rond(0, 0, rb + g, rb, zb - g, zb, n, PALE)
        zb, rb = cou[-1]; self.rond(0, 0, rb, 1.85, zb, zl0, 16 if self.fin else 8, PALE); self.disque(0, 0, 1.85, zl0, 16 if self.fin else 8, PALE)
        # lanternon : noyau sombre et douze colonnes engagées (« environ 12, à compter »)
        if self.fin:
            self.rond(0, 0, 1.3, 1.3, zl0, zl1, 12, VERRE)
            for i in range(12): a = 2 * math.pi * i / 12; self.rond(1.55 * math.cos(a), 1.55 * math.sin(a), 0.16, 0.16, zl0, zl1, 4, PALE)
        else: self.rond(0, 0, 1.6, 1.6, zl0, zl1, 8, GRISE)
        self.rond(0, 0, 1.2, tete[0][1], zl1, zl1 + 0.01, 16 if self.fin else 8, GRISE)
        self.profil(0, 0, tete, 16 if self.fin else 8, COUPOLE)
        # croix de pierre aux bras trilobés (simplifiés)
        zc0, zc1 = GD['croix_h']; L = GD['croix_largeur'] / 2
        self.boite(-0.1, -0.1, 0.1, 0.1, zc0, zc1, PALE); self.boite(-L, -0.09, L, 0.09, zc1 - 0.95, zc1 - 0.72, PALE, 'hsnoeb')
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
            m = (math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2)); self.Q.plan([(*p(a0), Z_CHEVET), (*p(a1), Z_CHEVET), (*p(a1), EGOUT), (*p(a0), EGOUT)], PIERRE, (*m, 0))
            # toit en appentis du déambulatoire, au-dessus des chapelles ; baies hautes du chœur (estimés)
            q = lambda a, f, z: (f * BRAS * math.cos(a), Y_CHEVET + 1.0 + f * BRAS * math.sin(a), z); self.Q.plan([q(a0, 1.65, Z_CHEVET), q(a1, 1.65, Z_CHEVET), q(a1, 1.0, Z_CHEVET + 2.2), q(a0, 1.0, Z_CHEVET + 2.2)], PALE, (*m, 1))
            if self.fin and i % 2 == 0 or not self.fin and i in (0, 5): b = BRAS * math.cos(math.pi / k / 2); self.baie_plate((b * m[0], Y_CHEVET + 1.0 + b * m[1]), (-m[1], m[0]), m, 0.0, 0.5, 17.4, 22.0, seg=3 if self.fin else 2, cadre=0.25 if self.fin else 0.0)
            if self.fin: b = 1.04; self.Q.plan([q(a0, 1.0, EGOUT - 0.6), q(a1, 1.0, EGOUT - 0.6), q(a1, b, EGOUT - 0.1), q(a0, b, EGOUT - 0.1)], GRISE, (*m, -1)); self.Q.plan([q(a0, b, EGOUT - 0.1), q(a1, b, EGOUT - 0.1), q(a1, 1.0, EGOUT + 0.1), q(a0, 1.0, EGOUT + 0.1)], PALE, (*m, 1))
            self.Q.plan([(*p(a0), EGOUT), (*p(a1), EGOUT), (0, Y_CHEVET + 1.0, FAITE)], PALE, (math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2), 1))
        # campanile : plan officiel (14,3 m), hauteurs publiées sans point zéro, étages estimés
        x0, x1 = COTES['campanile']['x']; y1 = COTES['campanile']['face_nord_y']; y0 = y1 - COTES['campanile']['cote']; xc, yc = (x0 + x1) / 2, (y0 + y1) / 2
        zt, zx = COTES['campanile']['h_total_parvis']['tour'] - 3.0, COTES['campanile']['h_total_parvis']['croix'] - 3.0
        [self.boite(x0, y0, x1, y1, a, b, PIERRE, 'snoe') for a, b in ((Z_CHEVET, 29.0), (29.0, 43.4))]; self.boite(x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3, 43.4, 44.0, PALE, 'hsnoeb')
        c = COTES['campanile']['cote'] / 2 - 0.6
        if self.fin:
            for w in range(4):
                a = math.pi / 2 * w; m = (math.cos(a), math.sin(a)); t = (-m[1], m[0])
                self.percer((xc + c * m[0], yc + c * m[1]), t, m, -c, c, 44.0, 57.0, [(u, 1.0, 47.0, 54.0) for u in (-3.2, 0.0, 3.2)], PIERRE, 0.6, VERRE, 4, 'campanile')
        else:
            self.boite(xc - c, yc - c, xc + c, yc + c, 44.0, 57.0, PIERRE, 'snoe')
            for m in ((1, 0), (0, 1), (-1, 0), (0, -1)): [self.quad((xc + c * m[0], yc + c * m[1]), (-m[1], m[0]), m, u - 0.95, 47.0, u + 0.95, 54.8, VERRE, 0.05) for u in (-3.2, 0.0, 3.2)]
        self.boite(xc - c - 0.4, yc - c - 0.4, xc + c + 0.4, yc + c + 0.4, 57.0, 57.8, PALE, 'hsnoeb')
        self.rond(xc, yc, 5.6, 5.6, 57.8, 67.0, n * 2, PIERRE); self.rond(xc, yc, 5.6, 6.0, 67.0, 67.6, n * 2, PALE); self.rond(xc, yc, 6.0, 5.4, 67.6, 67.61, n * 2, PALE)
        self.profil(xc, yc, [(67.6, 5.4), (70.0, 4.9), (72.5, 3.9), (74.5, 2.5), (76.0, 1.4)], n * 2, COUPOLE)
        self.rond(xc, yc, 1.3, 1.6, zt - 1.01, zt - 1.0, 8, GRISE); self.rond(xc, yc, 1.4, 1.4, 76.0, zt - 1.0, 8, VERRE if self.fin else GRISE); self.profil(xc, yc, [(zt - 1.0, 1.6), (zt, 0.9), (zt + 0.6, 0.2)], 8, COUPOLE)
        self.boite(xc - 0.12, yc - 0.12, xc + 0.12, yc + 0.12, zt + 0.5, zx, PALE); self.boite(xc - 1.1, yc - 0.1, xc + 1.1, yc + 0.1, zx - 2.6, zx - 2.25, PALE, 'hsnoeb')

    def figures(self):
        """Bronzes verts : deux cavaliers sur les contreforts (silhouettes simplifiées et originales), saint Michel sur l'abside."""
        z0 = POR['h']['dessus_socles_statues']; H = COTES['statues_equestres']['hauteur_epee_comprise']
        for s in (-1, 1):
            x, y = s * COTES['statues_equestres']['x'], Y_PORCHE + 1.15
            self.boite(x - 0.45, y - 1.2, x + 0.45, y + 1.0, z0 + 1.1, z0 + 2.0, BRONZE, 'hsnoeb')
            for dx in (-0.3, 0.3):
                for dy in (-0.95, 0.75):
                    if self.fin or dx < 0: self.boite(x + dx - 0.1, y + dy - 0.1, x + (dx if self.fin else 0.3) + 0.1, y + dy + 0.1, z0, z0 + 1.15, BRONZE, 'snoe')
            for q in (-1, 1): self.Q.plan([(x - 0.3, y - 1.1 + 0.1 * q, z0 + 1.9), (x + 0.3, y - 1.1 + 0.1 * q, z0 + 1.9), (x + 0.22, y - 1.6 + 0.1 * q, z0 + 2.9), (x - 0.22, y - 1.6 + 0.1 * q, z0 + 2.9)], BRONZE, (0, q, -0.4 * q))
            for q in (-1, 1): self.Q.plan([(x + 0.3 * q, y - 1.2, z0 + 1.9), (x + 0.3 * q, y - 1.0, z0 + 1.9), (x + 0.22 * q, y - 1.5, z0 + 2.9), (x + 0.22 * q, y - 1.7, z0 + 2.9)], BRONZE, (q, 0, 0.08))
            self.boite(x - 0.2, y - 2.0, x + 0.2, y - 1.45, z0 + 2.45, z0 + 2.95, BRONZE, 'hsnoeb')
            self.boite(x - 0.3, y - 0.3, x + 0.3, y + 0.2, z0 + 2.0, z0 + 3.2, BRONZE); self.boite(x - 0.14, y - 0.2, x + 0.14, y + 0.08, z0 + 3.2, z0 + 3.55, BRONZE)
            # épée : levée chez l'une, pointe en bas chez l'autre (§8)
            if s > 0: self.boite(x + 0.35, y - 0.12, x + 0.45, y - 0.02, z0 + 3.0, z0 + H, BRONZE, 'snoeh')
            else: self.boite(x - 0.45, y - 0.12, x - 0.35, y - 0.02, z0 + 2.2, z0 + 3.4, BRONZE, 'snoeb')
        # saint Michel au faîte de l'abside, ailes ouvertes
        y = Y_CHEVET + 1.0 + BRAS - 1.5; z = TERRASSE + (FAITE - TERRASSE) * 0.45
        self.rond(0, y, 0.35, 0.25, z, z + 2.0, 6, BRONZE); self.rond(0, y, 0.15, 0.14, z + 2.0, z + 2.35, 5, BRONZE)
        for s, q in ((-1, 1), (-1, -1), (1, 1), (1, -1)): self.Q.plan([(s * 0.2, y + 0.1 + 0.05 * q, z + 1.4), (s * 1.3, y + 0.25 + 0.05 * q, z + 2.6), (s * 0.9, y + 0.2 + 0.05 * q, z + 1.3)], BRONZE, (0, q, 0))
        self.boite(-0.05, y - 0.05, 0.05, y + 0.05, z + 1.0, z + 3.3, BRONZE)


def construire(fin=True, **k): return Basilique(fin=fin, **k).batir()
