"""L'arc de triomphe du Carrousel (T496) : volumes aux cotes du vrai scan (19,5 × 9,7 m avec ses colonnes, attique à 14,4 m, socle du quadrige à 15,7 m), atlas
dont le relief vient de ce scan (`arc_relief.py`) et les teintes de photos. Repère local : x vers le Louvre, y vers le nord, sol à 0 ; `CENTRE` le pose.
On passe dessous : les trois arches et la transversale sont ouvertes. Deux lumières, comme les monuments d'`augustin` (`Sculpte`) ; les façades au soleil portent
leurs ombres dans l'atlas. `solides` : piles et piédestaux ; `oeuvres` : le quadrige et les huit soldats du scan, un seul modèle à deux niveaux."""
import math

import numpy as np
from PIL import Image

import arc_relief as R
import scans
from repere import oreilles
from zones_outils import Maille, webp
from zones_royale_eglise import Sculpte

CENTRE = (959.85, 0.85)
DX, DY = R.DX, 9.05
RL, RC, ZL, ZC = 1.43, 2.40, 3.80, 6.43                     # rayons et naissances : petites arches et transversale, grande arche
YL = 5.61                                                   # milieu des petites arches
COL_X, COL_Y = 4.35, (-7.95, -3.3, 3.3, 7.95)               # colonnes
PILES = [(-DY, -YL - RL), (-YL + RL, -RC), (RC, YL - RL), (YL + RL, DY)]
Z_ARCHI, Z_CORN, Z_TER, Z_ATT, Z_ATT1, Z_SOCLE = 9.58, 10.72, 11.34, 14.1, 14.4, 15.7
AX, AY = 3.05, 8.78                                         # attique
# les soldats : (nom, face, y) ; la façade du Louvre puis celle du jardin, de gauche à droite pour qui la regarde
SOLDATS = [('cuirassier', 1, -7.95), ('dragon', 1, -3.3), ('chasseur', 1, 3.3), ('carabinier', 1, 7.95), ('grenadier', -1, 7.95), ('carabinier-ligne', -1, 3.3), ('canonnier', -1, -3.3), ('sapeur', -1, -7.95)]
Z_SOLDAT = 12.12
# le modèle des œuvres est posé à Z_BAS et réduit : le bois des arbres, qui le porte, étire tout ce qui dépasse 3 m
Z_BAS, ECH = 12.0, 2.95


def uv(nom, a, b):
    x, y, l, h = R.ZONES[nom]; return (x + 0.75 + a * (l - 1.5)) / R.L, 1 - (y + h - 0.75 - b * (h - 1.5)) / R.H


# ------------------------------------------------------------------ atlas
def _bruit(r, h, l, pas):
    q = r.rand(max(2, h // pas + 2), max(2, l // pas + 2)); return np.asarray(Image.fromarray((q * 255).astype(np.uint8)).resize((l, h), Image.BICUBIC), float) / 255 - 0.5


def atlas():
    g = np.asarray(Image.open(R.FICHIER).convert('L'), float) / R.NEUTRE; r = np.random.RandomState(1806); T = np.empty((R.H, R.L, 3)); T[:] = (214, 200, 171)
    grand, moyen, fin = _bruit(r, R.H, R.L, 60), _bruit(r, R.H, R.L, 14), _bruit(r, R.H, R.L, 4)
    def cadre(nom): x, y, l, h = R.ZONES[nom]; return slice(y, y + h), slice(x, x + l)
    marbre = lambda s, a, b, k=1.0: np.asarray(a, float) + (np.asarray(b, float) - a) * np.clip(0.5 + 1.5 * k * (moyen[s] + 0.7 * fin[s] + 0.5 * grand[s]), 0, 1)[..., None]
    ROUGE = ((134, 58, 44), (168, 92, 74))
    for nom, demi in (('o', R.DY), ('e', R.DY), ('s', R.DX), ('n', R.DX)):
        s = cadre(nom); h, l = g[s].shape; z = (R.Z1 - (np.arange(h) + 0.5) / R.K)[:, None] * np.ones((1, l)); a = np.abs((np.arange(l) + 0.5) / R.K - demi)[None, :] * np.ones((h, 1)); t = T[s]
        t *= (1 - 0.16 * np.clip((z - 11.4) / 0.6, 0, 1))[..., None] * np.array([1.0, 1.0, 1.03]); gr = grand[s] + moyen[s]                         # l'attique, plus gris, lavé par la pluie
        # reliefs et victoires : un marbre plus clair que le mur
        baie = np.abs(a - (YL if demi > 5 else 0)) < 1.95; m = baie & (((z > 6.8) & (z < 8.72)) | ((z > 12.15) & (z < 13.95) & (demi > 5))); t[m] = t[m] * 0.55 + np.array([216, 208, 194]) * 0.45; g[s][m] = np.clip(0.94 + (g[s][m] - 0.94) * 1.4, 0.3, 1.5)   # leurs creux, renforcés pour se lire à 15 m
        # assises : les murs nus gardent des joints fins et des pierres de tons voisins
        rang = np.floor(z / 0.46); bloc = np.floor(a / 0.92 + 0.5 * (rang % 2)); q = np.sin(rang * 12.99 + bloc * 78.23 + demi) * 43758.5; q = q - np.floor(q); t *= (0.965 + 0.07 * q)[..., None]
        joint = (np.abs(z / 0.46 - np.round(z / 0.46)) < 0.03) & (z < 9.5) & ~baie; t[joint] *= 0.9
        rouge = (z > 10.12) & (z < 10.7); t[rouge] = marbre(s, *ROUGE)[rouge]
        # coulures sombres sous l'attique et sous la corniche, par traînées verticales
        v = np.asarray(Image.fromarray((r.rand(1, l // 5 + 2) * 255).astype(np.uint8)).resize((l, 1), Image.BICUBIC), float)[0] / 255; coul = np.clip(1.5 * v - 0.55, 0, 1)[None, :] * (np.clip((z - 12.6) / 1.4, 0, 1) + np.clip((z - 9.0) / 1.0, 0, 1) * (z < 10.1))
        t *= 1 - 0.38 * np.clip(coul, 0, 1)[..., None] * np.array([0.9, 0.95, 1.0])
    s = cadre('frise'); T[s] = marbre(s, *ROUGE); s = cadre('fut'); T[s] = marbre(s, (188, 144, 133), (226, 203, 191), 1.2); f = np.abs(np.sin(grand[s] * 26 + moyen[s] * 9)); T[s] = np.where((f < 0.13)[..., None], T[s] * 0.6 + np.array([150, 84, 78]) * 0.4, T[s])
    T[cadre('chapiteau')] = (104, 108, 94); T[cadre('base')] = (120, 118, 104); T[cadre('piedestal')] *= np.array([0.98, 0.98, 0.97]); T[cadre('zinc')] = (150, 150, 146); T[cadre('noir')] = (92, 84, 72); T[cadre('bronze')] = (70, 104, 92)
    # pierre de 3 m, dalles du sol, caissons (deux par deux : cadre mouluré, fond en creux, rosace)
    for nom, pas, lg in (('pierre', 21, 42), ('dalle', 34, 34)):
        s = cadre(nom); h, l = g[s].shape; Y, X = np.mgrid[0:h, 0:l]; k = Y // pas; b = (X + (k % 2) * lg // 2) // lg; q = np.sin(k * 12.9 + b * 78.2) * 43758.5; T[s] *= (0.94 + 0.1 * (q - np.floor(q)))[..., None]; j = (Y % pas == 0) | ((X + (k % 2) * lg // 2) % lg == 0); T[s][j] *= 0.86
    s = cadre('plinthe'); T[s][:6] *= 1.06; T[s][6:9] *= 0.72
    s = cadre('caisson'); n = 68; Y, X = np.mgrid[0:136, 0:136]; u, v = (X % n - 33.5) / 34, (Y % n - 33.5) / 34; c = np.maximum(np.abs(u), np.abs(v)); d = np.hypot(u, v); an = np.arctan2(v, u)
    e = np.where(c > 0.82, 1.08, np.where(c > 0.74, 0.55, np.where(c > 0.64, 0.95, 0.62))) * np.where((c <= 0.64) & (d < 0.42 + 0.08 * np.cos(an * 6)), 1.45 - 0.5 * d, 1.0); e *= np.where((c <= 0.82) & (v < -0.5), 0.8, 1.0); T[s] *= e[..., None]
    x, y, l, h = R.ZONES['fut']; g[y:y + h, x:x + l] = 1.0
    a = T * np.clip(g, 0.05, 1.6)[..., None] ** 0.62; creux = np.clip(1 - g, 0, 1)[..., None]; a = a * (1 - creux * np.array([0.0, 0.05, 0.13])) * (1 + 0.10 * grand + 0.09 * moyen + 0.05 * fin)[..., None]
    return np.ascontiguousarray(np.clip(a + r.randn(R.H, R.L, 1) * 2.0, 0, 255).astype(np.uint8)[::-1])


def textures(): return [dict(nom='arc', l=R.L, h=R.H, c=0, data=webp(atlas(), 84), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='arc-m', l=2, h=2, c=4, data=bytes((0, 235, 0, 255)) * 4, rep=1, aniso=1)]


def mats():
    t = {'map': 'arc', 'roughnessMap': 'arc-m', 'metalnessMap': 'arc-m'}
    return [dict(nom='z-arc', base='t38-vitres', tex=t, coul=[1.12, 1.09, 1.04]), dict(nom='z-arc-dos', base='t38-vitres', tex=t, coul=[2.2, 1.86, 1.48])]


# ------------------------------------------------------------------ volumes
class Arc(Sculpte):
    uv = staticmethod(uv)

    def face(self, pts, n, nom, ab, lisse=None, ombre=None, marge=0.05):
        super().face([(q[0] + CENTRE[0], q[1] + CENTRE[1], q[2]) for q in pts], n, nom, ab, lisse, ombre, marge)

    def pan(self, a, b, z0, z1, nom, mu=3.0, mv=3.0, ombre=None, v=None):
        """Mur droit de a vers b (la face à droite du parcours), le morceau `nom` y vaut `mu` × `mv` mètres et se répète ; `v` : bornes de hauteur imposées."""
        d = math.dist(a, b); t = ((b[0] - a[0]) / d, (b[1] - a[1]) / d); nu = max(1, math.ceil(d / mu - 0.02)); nv = 1 if v else max(1, math.ceil((z1 - z0) / mv - 0.02))
        for i in range(nu):
            for j in range(nv):
                u0, u1 = i * mu, min(d, (i + 1) * mu); w0, w1 = (z0, z1) if v else (z0 + j * mv, min(z1, z0 + (j + 1) * mv)); b0, b1 = v or (0, (w1 - w0) / mv)
                self.mur(a[0] + t[0] * u0, a[1] + t[1] * u0, a[0] + t[0] * u1, a[1] + t[1] * u1, w0, w1, (t[1], -t[0], 0), nom, 0, (u1 - u0) / mu, b0, b1, ombre)

    def ceinture(self, P, prof, nom, mu, ferme=True, cotes=None):
        """Moulure le long du contour droit P (sens direct) : `prof` [(avancée, z, part de hauteur du morceau)] ; `cotes` : seulement ces côtés, arrêtés au nu des façades."""
        n = len(P)
        for i in range(n if ferme else n - 1):
            if cotes is not None and i not in cotes: continue
            A = [decale(P, e) for e, _, _ in prof]
            if cotes is not None: A = [[(max(-DX, min(DX, x)), max(-DY, min(DY, y))) for x, y in c] for c in A]
            a, b = P[i], P[(i + 1) % n]; d = math.dist(a, b)
            if d < 1e-6: continue
            N = ((b[1] - a[1]) / d, -(b[0] - a[0]) / d); k = max(1, math.ceil(d / mu - 0.02))
            for q in range(k):
                f0, f1 = q / k, (q + 1) / k; L = lambda c, f: tuple(c[i][j] + (c[(i + 1) % n][j] - c[i][j]) * f for j in (0, 1))
                for (c0, (e0, z0, v0)), (c1, (e1, z1, v1)) in zip(zip(A, prof), zip(A[1:], prof[1:])):
                    m = math.hypot(z1 - z0, e1 - e0); nn = (N[0] * (z1 - z0) / m, N[1] * (z1 - z0) / m, -(e1 - e0) / m); self.face([(*L(c0, f0), z0), (*L(c0, f1), z0), (*L(c1, f1), z1), (*L(c1, f0), z1)], nn, nom, [(0, v0), (d / k / mu, v0), (d / k / mu, v1), (0, v1)])


def decale(P, e):
    """Contour à angles droits, avancé de `e` vers le dehors (sens direct)."""
    r = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; n1, n2 = [((q[1] - p[1]) / math.dist(p, q), -(q[0] - p[0]) / math.dist(p, q)) for p, q in ((a, b), (b, c))]
        r.append((b[0] + e * (n1[0] + n2[0]), b[1] + e * (n1[1] + n2[1])) if abs(n1[0] * n2[0] + n1[1] * n2[1]) < 0.5 else (b[0] + e * n1[0], b[1] + e * n1[1]))
    return r


def _facade(S, nom, fixe, sens, demi, baies):
    """Façade percée d'arches : `fixe` son plan, `sens` sa normale, `baies` [(milieu, rayon, naissance)] le long de l'autre axe, de gauche à droite."""
    long_y = nom in 'oe'; N = (sens, 0, 0) if long_y else (0, sens, 0); s = 1 if nom in ('e', 's') else -1; dem = R.DY if long_y else R.DX
    P = lambda a, z: (fixe, s * a, z) if long_y else (s * a, fixe, z)
    U = lambda a, z: ((a + dem) / (2 * dem), (z - R.Z0) / (R.Z1 - R.Z0)); ombre = False if nom in 'os' else None
    def quad(a0, z0, a1, z1):
        q = [(a0, z0), (a1, z0), (a1, z1), (a0, z1)]; S.face([P(*p) for p in q], N, nom, [U(*p) for p in q], ombre=ombre)
    bords = [-demi]; [bords.extend((m - r, m + r)) for m, r, _ in baies]; bords.append(demi)
    for a0, a1 in zip(bords[0::2], bords[1::2]):
        S.face([P(a0, 0), P(a1, 0), P(a1, R.Z0), P(a0, R.Z0)], N, 'pierre', [(0, 0), ((a1 - a0) / 3, 0), ((a1 - a0) / 3, 1), (0, 1)], ombre=ombre); quad(a0, R.Z0, a1, Z_CORN)
    for m, r, zn in baies:
        n = 14 if r > 2 else 10
        for k in range(n):
            t0, t1 = math.pi * (1 - k / n), math.pi * (1 - (k + 1) / n); b0, b1 = m + r * math.cos(t0), m + r * math.cos(t1); q = [(b0, zn + r * math.sin(t0)), (b1, zn + r * math.sin(t1)), (b1, Z_CORN), (b0, Z_CORN)]; S.face([P(*p) for p in q], N, nom, [U(*p) for p in q], ombre=ombre)


def _voute(S, axe, m, r, zn, a0, a1, n, pas=2.0):
    """Berceau à caissons le long de `axe`, de a0 à a1, milieu `m`."""
    k_ = max(1, round((a1 - a0) / pas))
    for q in range(k_):
        u0, u1 = a0 + (a1 - a0) * q / k_, a0 + (a1 - a0) * (q + 1) / k_
        for k in range(n):
            t0, t1 = math.pi * k / n, math.pi * (k + 1) / n; tm = (t0 + t1) / 2; P = lambda t, u: (u, m + r * math.cos(t), zn + r * math.sin(t)) if axe == 'x' else (m + r * math.cos(t), u, zn + r * math.sin(t))
            N = lambda t: (0, -math.cos(t), -math.sin(t)) if axe == 'x' else (-math.cos(t), 0, -math.sin(t)); v = (k % 4) / 4 if r > 2 else (k % 5) / 5; dv = 1 / 4 if r > 2 else 1 / 5
            S.face([P(t0, u0), P(t0, u1), P(t1, u1), P(t1, u0)], N(tm), 'caisson', [(0, v), (min(1, (u1 - u0) / 2.0), v), (min(1, (u1 - u0) / 2.0), v + dv), (0, v + dv)], lisse=[N(t0), N(t0), N(t1), N(t1)], ombre=True)


def _croisee(S, cy, n=8):
    """Croisée d'arêtes de la transversale et d'une petite arche : quatre voûtains."""
    for ax in 'xy':
        for sg in (-1, 1):
            for k in range(n):
                t0, t1 = math.pi * k / n, math.pi * (k + 1) / n; v0, v1 = RL * math.cos(t0), RL * math.cos(t1); z0, z1 = ZL + RL * math.sin(t0), ZL + RL * math.sin(t1); q = [(sg * abs(v0), v0, z0), (sg * RL, v0, z0), (sg * RL, v1, z1), (sg * abs(v1), v1, z1)]
                tm = (t0 + t1) / 2; N = (0, -math.cos(tm), -math.sin(tm)); q = [p for i, p in enumerate(q) if i == 0 or math.dist(p, q[i - 1]) > 1e-6]
                if len(q) < 3: continue
                if ax == 'y': q = [(p[1], p[0], p[2]) for p in q]; N = (N[1], 0, N[2])
                S.face([(p[0], p[1] + cy, p[2]) for p in q], N, 'pierre', [(0.5 + p[0] / 3, 0.5 + p[1] / 3) for p in q], ombre=True)


def construire(O):
    """Rend (maille au soleil, maille à l'ombre). `O` reçoit les volumes qui portent ombre (`occulteurs`)."""
    S = Arc(O, {'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)})
    trois = [(-YL, RL, ZL), (0, RC, ZC), (YL, RL, ZL)]; une = [(0, RL, ZL)]
    _facade(S, 'o', -DX, -1, DY, trois); _facade(S, 'e', DX, 1, DY, trois); _facade(S, 's', -DY, -1, DX, une); _facade(S, 'n', DY, 1, DX, une)
    # dedans : piles (leurs faces de passage), grande arche percée par la transversale, voûtes
    for y0, y1 in PILES:
        for x0, x1 in ((-DX, -RL), (RL, DX)):
            for a, b, ok in (((x0, y0), (x1, y0), y0 > -DY), ((x1, y1), (x0, y1), y1 < DY)):
                if ok and abs(a[1]) > RC + 0.1: S.pan(a, b, 0, ZL, 'pierre')
            S.pan(*(((RL, y1), (RL, y0)) if x0 > 0 else ((-RL, y0), (-RL, y1))), 0, ZL, 'pierre')
            S.ceinture([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], [(0.0, ZL - 0.26, 0.2), (0.09, ZL - 0.18, 0.5), (0.09, ZL, 0.9)], 'architrave', 5.0, cotes=[q for q, ok in ((0, y0 > -DY and abs(y0) > RC + 0.1), (2, y1 < DY and abs(y1) > RC + 0.1), (3 if x0 > 0 else 1, True)) if ok])
    for s in (-1, 1):
        y = s * RC; N = (0, -s, 0)
        for x0, x1 in ((-DX, -RL), (RL, DX)): S.pan((x0, y) if s > 0 else (x1, y), (x1, y) if s > 0 else (x0, y), 0, ZC, 'pierre')
        for k in range(10):
            t0, t1 = math.pi * k / 10, math.pi * (k + 1) / 10; q = [(RL * math.cos(t0), ZL + RL * math.sin(t0)), (RL * math.cos(t1), ZL + RL * math.sin(t1)), (RL * math.cos(t1), ZC), (RL * math.cos(t0), ZC)]; S.face([(x, y, z) for x, z in q], N, 'pierre', [(0.5 + x / 3, (z - ZL) / 3) for x, z in q])
        S.ceinture([(DX, y - s * 0.0), (-DX, y)] if s < 0 else [(-DX, y), (DX, y)], [(0.0, ZC - 0.28, 0.2), (0.1, ZC - 0.2, 0.5), (0.1, ZC, 0.9)], 'architrave', 5.0, False)
        for a, b in ((-DX, -RL), (RL, DX)): _voute(S, 'x', s * YL, RL, ZL, a, b, 10)
        _croisee(S, s * YL)
        for a, b in (sorted((s * RC, s * (YL - RL))), sorted((s * (YL + RL), s * DY))): _voute(S, 'y', 0, RL, ZL, a, b, 10)
    _voute(S, 'x', 0, RC, ZC, -DX, DX, 16, 2.24)
    # entablement : ressauts au-dessus des colonnes, corniche tout autour, terrasse
    P = [(-DX, -DY), (DX, -DY)]; b = 0.6; xr = COL_X + 0.5
    for y in COL_Y: P += [(DX, y - b), (xr, y - b), (xr, y + b), (DX, y + b)]
    P += [(DX, DY), (-DX, DY)]
    for y in COL_Y[::-1]: P += [(-DX, y + b), (-xr, y + b), (-xr, y - b), (-DX, y - b)]
    for sx in (-1, 1):
        for y in COL_Y:
            q = [(DX, y - b), (xr, y - b), (xr, y + b), (DX, y + b)] if sx > 0 else [(-DX, y + b), (-xr, y + b), (-xr, y - b), (-DX, y - b)]
            for c, d in zip(q, q[1:]): S.pan(c, d, Z_ARCHI, 10.12, 'architrave', 5.0, v=(0, 1)); S.pan(c, d, 10.12, Z_CORN, 'frise', 5.0, v=(0, 1))
            S.plat(min(sx * DX, sx * xr), y - b, max(sx * DX, sx * xr), y + b, Z_ARCHI, 'pierre', (0, 0, -1))
    S.ceinture(P, [(0.0, Z_CORN, 0.0), (0.3, 10.98, 0.45), (0.62, 11.08, 0.68), (0.72, Z_TER, 1.0)], 'corniche', 5.0)
    B = decale(P, 0.72)
    for i, j, k in oreilles(B): S.face([(*B[q], Z_TER) for q in (i, j, k)], (0, 0, 1), 'zinc', [(0.1, 0.1), (0.9, 0.1), (0.5, 0.9)])
    # attique : quatre faces du scan, corniche, terrasse, socle du quadrige ; dés des soldats
    dem = {'o': R.DY, 'e': R.DY, 's': R.DX, 'n': R.DX}
    for nom, f, N, h in (('o', lambda a: (-AX, -a), (-1, 0, 0), AY), ('e', lambda a: (AX, a), (1, 0, 0), AY), ('s', lambda a: (a, -AY), (0, -1, 0), AX), ('n', lambda a: (-a, AY), (0, 1, 0), AX)):
        U = lambda a, z: ((a * (dem[nom] - 0.1) / h + dem[nom]) / (2 * dem[nom]), (z - R.Z0) / (R.Z1 - R.Z0)); S.face([(*f(-h), Z_TER), (*f(h), Z_TER), (*f(h), Z_ATT), (*f(-h), Z_ATT)], N, nom, [U(-h, 11.45), U(h, 11.45), U(h, Z_ATT), U(-h, Z_ATT)], ombre=False if nom in 'os' else None)
    A = [(-AX, -AY), (AX, -AY), (AX, AY), (-AX, AY)]; S.ceinture(A, [(0.0, Z_ATT, 0.5), (0.3, 14.24, 0.72), (0.34, Z_ATT1, 1.0)], 'corniche', 5.0); S.plat(-AX - 0.34, -AY - 0.34, AX + 0.34, AY + 0.34, Z_ATT1, 'zinc')
    A = [(-2.85, -3.45), (2.85, -3.45), (2.85, 3.45), (-2.85, 3.45)]; S.ceinture(A, [(0.0, Z_ATT1, 0.0), (0.0, 15.45, 0.8), (0.16, 15.55, 0.88), (0.16, Z_SOCLE, 1.0)], 'plinthe', 7.0); S.plat(-3.01, -3.61, 3.01, 3.61, Z_SOCLE, 'zinc')
    for _, sx, y in SOLDATS:
        x0, x1 = sorted((sx * AX, sx * 4.72)); S.plat(x0, y - 0.56, x1, y + 0.56, Z_SOLDAT, 'zinc')
        q = [(x0, y - 0.56), (x1, y - 0.56), (x1, y + 0.56), (x0, y + 0.56)]
        for c, d in zip(q, q[1:] + q[:1]):
            if not (c[0] == d[0] and abs(c[0] - sx * AX) < 1e-6): S.pan(c, d, Z_TER, Z_SOLDAT, 'plinthe', 7.0, v=(0, 1))
    # colonnes : piédestal du scan, base, fût de marbre rose, chapiteau de bronze sombre
    for sx in (-1, 1):
        for y in COL_Y:
            x = sx * COL_X; x0, x1 = sorted((sx * DX, sx * (COL_X + 0.66))); q = [(x0, y - 0.68), (x1, y - 0.68), (x1, y + 0.68), (x0, y + 0.68)]
            for c, d in zip(q, q[1:] + q[:1]):
                if not (c[0] == d[0] and abs(c[0] - sx * DX) < 1e-6): S.pan(c, d, 0, 2.5, 'piedestal', 1.37, v=(0, 1))
            S.plat(x0, y - 0.68, x1, y + 0.68, 2.5, 'zinc'); S.bloc(x - 0.5, y - 0.5, x + 0.5, y + 0.5, 2.5, 2.64, 'snoe', 'base')
            for r0, r1, z0, z1, v0, v1 in ((0.5, 0.5, 2.64, 2.8, 0.3, 0.6), (0.5, 0.4, 2.8, 2.98, 0.6, 1.0)): S.tour(x, y, r0, r1, z0, z1, 12, 'base', b0=v0, b1=v1)
            S.tour(x, y, 0.385, 0.34, 2.98, 8.64, 12, 'fut'); S.tour(x, y, 0.34, 0.36, 8.64, 8.95, 12, 'chapiteau', tours=3.0, b0=0.02, b1=0.32, evase=-0.1); S.tour(x, y, 0.36, 0.56, 8.95, 9.44, 12, 'chapiteau', tours=3.0, b0=0.32, b1=0.88, evase=-0.4)
            S.bloc(x - 0.5, y - 0.5, x + 0.5, y + 0.5, 9.44, Z_ARCHI, 'bsnoe', 'noir')
    return S.soleil, S.dos


def occulteurs(O):
    cx, cy = CENTRE; b = lambda x0, y0, x1, y1, z0, z1: O.boite(cx + x0, cy + y0, cx + x1, cy + y1, z0, z1)
    for y0, y1 in PILES:
        for x0, x1 in ((-DX, -RL), (RL, DX)): b(x0, y0, x1, y1, 0, 5.2)
    b(-DX, -DY, DX, -RC, 5.15, Z_CORN); b(-DX, RC, DX, DY, 5.15, Z_CORN); b(-DX, -RC, DX, RC, 8.6, Z_CORN)
    for s in (-1, 1): b(-DX, s * 1.75, DX, s * RC, 7.9, 8.7)
    b(-DX - 0.7, -DY - 0.7, DX + 0.7, DY + 0.7, 10.9, Z_TER); b(-AX, -AY, AX, AY, Z_TER, Z_ATT1); b(-2.9, -3.5, 2.9, 3.5, Z_ATT1, Z_SOCLE); b(-1.6, -2.6, 2.2, 2.6, Z_SOCLE, 17.8)
    for sx in (-1, 1):
        for y in COL_Y: b(*sorted_x(sx * DX, sx * 5.0, y, 0.68), 0, 2.5); b(sx * COL_X - 0.36, y - 0.36, sx * COL_X + 0.36, y + 0.36, 2.5, Z_ARCHI); b(*sorted_x(sx * DX, sx * 4.85, y, 0.6), Z_ARCHI, Z_TER)


def sorted_x(a, c, y, e): return min(a, c), y - e, max(a, c), y + e


def solides(solide):
    cx, cy = CENTRE
    for y0, y1 in PILES:
        for x0, x1 in ((-DX, -RL), (RL, DX)): solide(cx + (x0 + x1) / 2, cy + (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-arc', 11.0)
    for sx in (-1, 1):
        for y in COL_Y: solide(cx + sx * (DX + 5.01) / 2, cy + y, (5.01 - DX) / 2, 0.68, 'zone-arc', 11.0)


# ------------------------------------------------------------------ œuvres du scan
COLLIER = (1.65, 2.04)                                                       # milieu du collier d'un cheval (x, z), `quadrige.py`
VERT, OR, MARBRE = np.array([0.15, 0.31, 0.29]), np.array([1.0, 0.63, 0.14]), (0.60, 0.56, 0.48)


def _bronze(V, collier=True):
    """Quadrige : chevaux, char et Paix de bronze verdi, pâli où il regarde le ciel ; dorés, les deux Victoires des bouts et le collier des chevaux."""
    x, y, z = V.T; d = np.clip((np.abs(y) - 2.54) / 0.06, 0, 1); k = (np.abs(y) < 2.56) & (np.abs(y) > 0.3) & (np.abs((x - COLLIER[0]) * 0.75 + (z - COLLIER[1]) * 0.66) < 0.085)
    d = (np.maximum(d, k) if collier else d)[:, None]                         # au loin, trop peu de sommets : l'or coulait sur les poitrails
    return VERT * (0.8 + 0.5 * np.clip(z[:, None] / 3.9, 0, 1)) * (1 - d) + OR * d


def oeuvres(niveau):
    """Quadrige et soldats en un modèle : pose unique (CENTRE, hauteur Z_BAS, échelle ECH)."""
    m = Maille({'position': 3, 'normal': 3, 'color': 3})
    def poser(nom, teinte, x, y, z, cap):
        q = Maille({'position': 3, 'normal': 3, 'color': 3}); scans.verser(nom, q, niveau, teinte); e = scans.echelle(nom); c, s = math.cos(cap), math.sin(cap); k = m.n()
        for n, f in (('position', e / ECH), ('normal', 1.0)):
            v = np.array(q.a[n]).reshape(-1, 3); w = np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1) * f
            if n == 'position': w += np.array([x, z - Z_BAS, -y]) / ECH
            m.a[n] += w.reshape(-1).tolist()
        m.a['color'] += q.a['color']; m.idx += [k + i for i in q.idx]
    poser('quadrige', lambda V: _bronze(V, not niveau), 0.0, 0.0, Z_SOCLE, 0.0)
    for nom, sx, y in SOLDATS: poser('soldat-' + nom, MARBRE, sx * 4.05, y, Z_SOLDAT, 0.0 if sx > 0 else math.pi)
    return m
