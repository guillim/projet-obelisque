"""Palais du Louvre côté cour Napoléon et place du Carrousel (T497, docs/details-louvre.md) : travées en vrais volumes, images dans `atlas_louvre.py`.
Une façade est un `Front` (s le long, z la hauteur, d vers le dehors) ; `Palais` y pose des travées de `w` m et range chaque face, coupée au bord des
ombres, dans l'une de trois lumières du même matériau de mur vitré de la place : plein soleil, dos au soleil, ombre portée. Hauteurs lues sur les photos."""
import math

import numpy as np

import atlas_louvre as AT
from zones_outils import PIERRE_SOLEIL, VERS_SOLEIL, Maille, ombre_mur

SOL_ARC, TERRASSE, CORNICHE = 7.6, 8.2, 20.2                                 # haut des arcades, terrasse des statues, dessus de la corniche
GALERIE = 5.0                                                                # profondeur de la galerie, donc retrait des étages
SOLEIL = (0.86, 0.83, 0.77)                                                  # la pierre claire de l'atlas brûlait en plein soleil
RENVOI = (3.2, 3.0, 2.65)
ARC = dict(r=AT.R_ARC, zi=AT.Z_ARC)                                          # arcade d'une travée de 5 m
FENETRE = (1.72, 3.28, 1.5, 5.6)                                             # baie de l'étage noble : x0, x1, z0, z1 dans la case ; celles de l'attique sont peintes
# pavillon de l'Horloge, commun à `cour_carree.py` : dôme carré [(hauteur au-dessus de 31 m, part de la demi-largeur)] relevé sur la photo de face (presque droit
# jusqu'aux deux tiers, terrasse large de 58 %) ; faîtage de plomb [(s0, s1, d0, d1 en parts de la terrasse, hauteur)] : garde-corps, angles et milieux plus hauts
DOME_HORLOGE = [(0.0, 1.0), (3.0, 0.985), (5.0, 0.955), (6.6, 0.90), (7.9, 0.82), (8.9, 0.72), (9.6, 0.58)]
FAITE_HORLOGE = [(-1, 1, 0.9, 1.0, 1.3), (-1, 1, -1.0, -0.9, 1.3), (-1, -0.92, -0.9, 0.9, 1.3), (0.92, 1, -0.9, 0.9, 1.3)] + [(a - 0.13, a + 0.13, b - 0.14, b + 0.14, 2.5) for a in (-0.94, 0.94) for b in (-0.93, 0.93)] + [(-0.22, 0.22, b - 0.08, b + 0.08, 2.1) for b in (-0.97, 0.97)]
PC_CARREE = -6.5                                                             # le milieu du dôme dans la profondeur des fronts de la cour Carrée
_uv, textures = AT.uv, AT.textures


def mats():
    """Trois lumières du mur vitré de la place (aucun programme) : le dos au soleil reçoit le renvoi de la cour, l'ombre portée le ciel et un peu de lui."""
    o = [round(0.85 * v * r * s, 4) for v, r, s in zip(ombre_mur(0.75, PIERRE_SOLEIL), RENVOI, SOLEIL)]; t = {'map': 'palais', 'roughnessMap': 'palais-m', 'metalnessMap': 'palais-m'}
    return [dict(nom='z-palais', base='t38-vitres', tex=t, coul=list(SOLEIL)), dict(nom='z-palais-dos', base='t38-vitres', tex=t, coul=[round(s * r, 4) for s, r in zip(SOLEIL, RENVOI)]), dict(nom='z-palais-ombre', base='t38-vitres', tex=t, coul=o)]


# ------------------------------------------------------------------ volumes

class Front:
    """Le nu d'une façade de `a` à `b`, normale vers `vers` (un point du dehors)."""
    def __init__(self, a, b, vers):
        self.a, self.L = a, math.dist(a, b); self.t = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L); n = (self.t[1], -self.t[0])
        self.n = n if (vers[0] - a[0]) * n[0] + (vers[1] - a[1]) * n[1] > 0 else (-n[0], -n[1])

    def P(self, s, z, d=0.0): return self.a[0] + self.t[0] * s + self.n[0] * d, self.a[1] + self.t[1] * s + self.n[1] * d, z

    def v(self, s, d, z=0.0): return self.t[0] * s + self.n[0] * d, self.t[1] * s + self.n[1] * d, z


class Palais:
    COUPES = 1                                                               # une face à cheval sur le bord d'une ombre est coupée en quatre

    def __init__(self, ombres):
        noir = {'aFen': (0.0,) * 4}; f = lambda: Maille({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, noir)
        self.o, self.soleil, self.dos, self.ombre, self.masses, self.des, self.coupes = ombres, f(), f(), f(), [], [], self.COUPES

    def masse(self, x0, y0, x1, y1, h, z0=0.0, sol=True):
        """Un volume qui porte ombre ; `sol` : sur le sol aussi."""
        x0, x1, y0, y1 = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1); self.o.boite(x0, y0, x1, y1, z0, h)
        if sol: self.masses.append(([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], h))

    def face(self, pts, n, uv, lum=None, k=None):
        """Quadrilatère ou triangle, rangé selon sa lumière. `k` : coupes au bord d'une ombre (`self.coupes` par défaut)."""
        k = self.coupes if k is None else k
        m = math.sqrt(sum(v * v for v in n)); n = [v / m for v in n]; nl = sum(p * q for p, q in zip(n, VERS_SOLEIL))
        if lum is None and nl <= 0.06: lum = 'dos'
        if lum is None:
            c = [sum(p[i] for p in pts) / len(pts) for i in range(3)]; q = np.array([[c[i] + (p[i] - c[i]) * 0.9 + n[i] * 0.08 for i in range(3)] for p in pts + [c]]); s = self.o.a_l_ombre(q[:, 0], q[:, 1], q[:, 2])
            if k and len(pts) == 4 and s.any() and not s.all() and max(math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2])) > 1.2:
                M = lambda L, i, j: tuple((a + b) / 2 for a, b in zip(L[i], L[j])); C = lambda L: tuple(sum(v) / 4 for v in zip(*L))
                for i in range(4): self.face([pts[i], M(pts, i, (i + 1) % 4), C(pts), M(pts, i - 1, i)], n, [uv[i], M(uv, i, (i + 1) % 4), C(uv), M(uv, i - 1, i)], None, k - 1)
                return
            lum = 'ombre' if s[-1] else 'soleil'
        m = getattr(self, lum); i = m.n(); m.face(pts, n, uv=uv)
        # T505 : un mur mis d'office à l'ombre (voûte d'un guichet, fond d'une galerie) mais tourné vers le soleil le recevait en plein, en plus du renvoi de la cour : sa normale en est détournée
        if lum == 'dos' and nl > -0.02:
            n = [a - (nl + 0.02) * b for a, b in zip(n, VERS_SOLEIL)]; k = math.sqrt(sum(a * a for a in n)) or 1.0; m.a['normal'][i * 3:] = [n[0] / k, n[2] / k, -n[1] / k] * (m.n() - i)

    def pan(self, F, s0, z0, s1, z1, d, case, q=(0, 0, 1, 1), lum=None, d1=None):
        """Rectangle de face (`d1` : saillie du haut, pour un pan incliné) ; `q` : part de la case."""
        e = d if d1 is None else d1; n = F.v(0, z1 - z0, d - e)
        self.face([F.P(s0, z0, d), F.P(s1, z0, d), F.P(s1, z1, e), F.P(s0, z1, e)], n, [_uv(case, q[0], q[1]), _uv(case, q[2], q[1]), _uv(case, q[2], q[3]), _uv(case, q[0], q[3])], lum)

    def flanc(self, F, s, d0, d1, z0, z1, sens, case='nu', q=(0, 0, 0.3, 1), lum=None, s1=None):
        """Mur de côté ; `s1` : sa place au bout, pour un mur de biais."""
        e = s if s1 is None else s1; self.face([F.P(s, z0, d0), F.P(e, z0, d1), F.P(e, z1, d1), F.P(s, z1, d0)], F.v(sens * abs(d1 - d0), sens * (e - s) * (1 if d1 < d0 else -1)) if e != s else F.v(sens, 0), [_uv(case, q[0], q[1]), _uv(case, q[2], q[1]), _uv(case, q[2], q[3]), _uv(case, q[0], q[3])], lum)

    def plat(self, F, s0, s1, d0, d1, z, sens=1, case='nu', q=(0, 0, 1, 0.2), lum=None):
        self.face([F.P(s0, z, d0), F.P(s1, z, d0), F.P(s1, z, d1), F.P(s0, z, d1)], (0, 0, sens), [_uv(case, q[0], q[1]), _uv(case, q[2], q[1]), _uv(case, q[2], q[3]), _uv(case, q[0], q[3])], lum)

    def bloc(self, F, s0, s1, d0, d1, z0, z1, case='nu', q=(0, 0, 1, 1), dessus=True, dessous=False, lum=None, dos=False):
        self.pan(F, s0, z0, s1, z1, d1, case, q, lum); w = (q[0], q[1], q[0] + (q[2] - q[0]) * min(1, (d1 - d0) / max(0.1, s1 - s0)), q[3])
        self.flanc(F, s0, d1, d0, z0, z1, -1, case, w, lum); self.flanc(F, s1, d1, d0, z0, z1, 1, case, w, lum)
        if dos: self.face([F.P(s0, z0, d0), F.P(s1, z0, d0), F.P(s1, z1, d0), F.P(s0, z1, d0)], F.v(0, -1), [_uv(case, q[0], q[1]), _uv(case, q[2], q[1]), _uv(case, q[2], q[3]), _uv(case, q[0], q[3])], lum)
        if dessus: self.plat(F, s0, s1, d0, d1, z1)
        if dessous: self.plat(F, s0, s1, d0, d1, z0, -1, 'nu', (0, 0, 1, 0.1), lum)

    def corniche(self, F, s0, s1, z0, z1, d=0.4, base=0.0):
        """Bandeau à modillons, par morceaux de 5 m ; dessus et dessous."""
        n = max(1, round((s1 - s0) / 5)); p = (s1 - s0) / n
        for i in range(n): self.pan(F, s0 + i * p, z0, s0 + (i + 1) * p, z1, base + d, 'corniche')
        self.plat(F, s0, s1, base, base + d, z0, -1, 'corniche', (0, 0, 1, 0.2)); self.plat(F, s0, s1, base, base + d, z1)
        for s, k in ((s0, -1), (s1, 1)): self.flanc(F, s, base + d, base, z0, z1, k, 'corniche', (0, 0, 0.1, 1))

    def baie(self, F, s0, w, case, zb, zh, x0, x1, z0, zi, arc, prof, zc=(0.0, 1.0), fond=None, n=8, dfond=None):
        """Mur d'une travée de `w` m, de zb à zh, percé d'une baie (x0 à x1 dans la case de 5 m, z0 à zi au-dessus de zb, cintrée si `arc`) aux vrais
        tableaux de `prof` m ; `zc` : part de la case qu'occupe le mur ; au fond, la même image, donc ses vitres peintes."""
        k, H = w / 5.0, zh - zb; S = lambda x: s0 + x * k; V = lambda z: zc[0] + (zc[1] - zc[0]) * (z - zb) / H; r = (x1 - x0) / 2; cx = (x0 + x1) / 2; z0, zi = zb + z0, zb + zi
        Q = lambda a, za, b, zz: self.pan(F, S(a), za, S(b), zz, 0.0, case, (a / 5, V(za), b / 5, V(zz))) if b - a > 1e-3 and zz - za > 1e-3 else None
        Q(0, zb, x0, zh); Q(x1, zb, 5, zh); Q(x0, zb, x1, z0); self.flanc(F, S(x0), 0, -prof, z0, zi, 1); self.flanc(F, S(x1), 0, -prof, z0, zi, -1)
        if zb < 5 and z0 - zb > 0.05: self.plat(F, S(x0), S(x1), -prof, 0, z0)
        if arc:
            A = [(cx - r * math.cos(math.pi * i / n), zi + r * k * math.sin(math.pi * i / n)) for i in range(n + 1)]
            for (a, za), (b, zz) in zip(A, A[1:]):
                self.face([F.P(S(a), za), F.P(S(b), zz), F.P(S(b), zh), F.P(S(a), zh)], F.v(0, 1), [_uv(case, a / 5, V(za)), _uv(case, b / 5, V(zz)), _uv(case, b / 5, V(zh)), _uv(case, a / 5, V(zh))])
                self.face([F.P(S(a), za), F.P(S(b), zz), F.P(S(b), zz, -prof), F.P(S(a), za, -prof)], F.v(S(cx) - S((a + b) / 2), 0, zi - (za + zz) / 2 - 1e-3), [_uv('intrados', 0, 0), _uv('intrados', 1, 0), _uv('intrados', 1, 1), _uv('intrados', 0, 1)])
            haut = zi + r * k
        else: Q(x0, zi, x1, zh); self.plat(F, S(x0), S(x1), -prof, 0, zi, -1); haut = zi
        if fond is None: self.pan(F, S(x0), z0, S(x1), haut, -prof, case, (x0 / 5, V(z0), x1 / 5, V(haut)))
        elif fond: self.pan(F, S(0), zb, S(5), zh, -(dfond or prof), fond, lum='ombre' if sum(p * q for p, q in zip(F.v(0, 1), VERS_SOLEIL)) > 0.06 else 'dos')

    def colonne(self, F, s, d, r, z0, z1, n=6, dos=False, case='colonne', fin=0.88):
        """Fût à pans, sans la face contre le mur ; `case` : l'image couvre un demi-tour."""
        A = [math.pi * (i / (n - 1) if not dos else 2 * i / n) for i in range(n if not dos else n + 1)]
        for i, (a, b) in enumerate(zip(A, A[1:])):
            m = (a + b) / 2; u, v = (a / math.pi) % 1, (a / math.pi) % 1 + (b - a) / math.pi; P = lambda a, z, k=1.0: F.P(s - r * k * math.cos(a), z, d + r * k * math.sin(a)); self.face([P(a, z0), P(b, z0), P(b, z1, fin), P(a, z1, fin)], F.v(-math.cos(m), math.sin(m)), [_uv(case, u, 0), _uv(case, v, 0), _uv(case, v, 1), _uv(case, u, 1)], k=0)

    # --------------------------------------------------------------- travées courantes
    def aile(self, F, s0, s1, pas=4.9, debut=True, fin=True):
        """Aile de la cour : galerie d'arcades, terrasse aux socles des hommes illustres, deux étages en retrait, comble. Rend les abscisses des piliers."""
        n = max(1, round((s1 - s0) / pas)); w = (s1 - s0) / n; piles = [s0 + i * w for i in range(n + 1)]; g = GALERIE
        for i in range(n):
            s = piles[i]; self.baie(F, s, w, 'arc', 0.0, SOL_ARC, 2.5 - ARC['r'], 2.5 + ARC['r'], 0.0, ARC['zi'], True, 0.95, fond='galerie', dfond=g - 0.4); a = w * (0.5 - ARC['r'] / 5); self.bloc(F, s + a, s + w - a, -0.6, -0.08, 0, 0.5, 'socle', (0, 0, 0.7, 1))      # banc de pierre d'un pilier à l'autre
            self.etages(F, s, w, -g, 'etage', True)
        self.plat(F, s0, s1, 1 - g, -0.9, 6.9, -1, 'sombre', lum='dos'); self.plat(F, s0, s1, -g, 0.3, TERRASSE, 1, 'nu', (0, 0, 1, 0.3)); self.corniche(F, s0, s1, SOL_ARC, TERRASSE, 0.3)
        for i, s in enumerate(piles):
            if (i == 0 and not debut) or (i == n and not fin): continue
            self.bloc(F, s - 0.5, s + 0.5, 0, 0.5, 0, 0.86, dessous=False); self.colonne(F, s, 0.08, 0.34, 0.86, 6.95, 5); self.bloc(F, s - 0.46, s + 0.46, 0, 0.5, 6.95, TERRASSE, 'corniche', (0, 0, 0.2, 1)); self.bloc(F, s - 0.42, s + 0.42, -0.42, 0.36, TERRASSE, 9.05); self.des.append((*F.P(s, 9.05, -0.03), math.degrees(math.atan2(F.n[1], F.n[0]))))
        for s, k in ((s0, 1), (s1, -1)): self.flanc(F, s, -0.95, 0.4 - g, 0, 6.9, k, 'galerie', (0, 0, 0.6, 0.9), 'dos')
        self.dessus(F, s0, s1, -g); return piles

    def etages(self, F, s, w, d, case, fronton=False, zb=TERRASSE):
        """L'étage noble et l'attique d'une travée, au retrait `d` ; la grande baie est vraie, le fronton aussi."""
        G = Front(F.P(0, 0, d)[:2], F.P(F.L, 0, d)[:2], F.P(0, 0, d + 5)[:2]); k = w / 5; H = CORNICHE - 0.0 - zb; e = H / 12.0; m = zb + 7.3 * e; x0, x1, z0, z1 = FENETRE
        self.baie(G, s, w, case, zb, m, x0, x1, z0 * e, z1 * e, False, 0.32, (0, 7.3 / 12)); self.pan(G, s, m, s + w, CORNICHE, 0, case, (0, 7.3 / 12, 1, 1))
        if fronton:
            a, b, c, z = s + 1.15 * k, s + 3.85 * k, s + 2.5 * k, zb + 6.2 * e; P = G.P; D = 0.34; T = [_uv('etage', x / 5, y / 12) for x, y in ((1.15, 6.2), (3.85, 6.2), (2.5, 6.92))]
            self.face([P(a, z, D), P(b, z, D), P(c, z + 0.74, D)], G.v(0, 1), T); self.plat(G, a, b, 0, D, z, -1)
            for u, v, q in ((a, c, -1), (b, c, 1)): self.face([P(u, z, 0), P(u, z, D), P(v, z + 0.74, D), P(v, z + 0.74, 0)], G.v(q * 0.74, 0, abs(c - a)), [_uv('nu', 0, 0), _uv('nu', 0.1, 0), _uv('nu', 0.1, 0.3), _uv('nu', 0, 0.3)])

    def dessus(self, F, s0, s1, d, souches=True, prof=9.0):
        """Corniche, balustrade, comble bas d'ardoise et souches de cheminée d'une aile."""
        G = Front(F.P(0, 0, d)[:2], F.P(F.L, 0, d)[:2], F.P(0, 0, d + 5)[:2]); z = CORNICHE; self.corniche(G, s0, s1, z - 0.7, z, 0.5); n = max(1, round((s1 - s0) / 5)); p = (s1 - s0) / n
        for i in range(n):
            a, b = s0 + i * p, s0 + (i + 1) * p; self.pan(G, a, z, b, z + 0.95, 0.1, 'socle'); self.plat(G, a, b, -0.3, 0.1, z + 0.95); self.pan(G, a, z, b, z + 3.6, -0.9, 'ardoise', (0, 0, 1, 1), d1=-4.6)
            if souches: self.bloc(G, a - 0.42, a + 0.42, -0.35, 0.15, z + 0.95, z + 1.85, 'groupe', (0.3, 0, 0.7, 1), dessus=False)
            if souches and i % 3 == 1: self.bloc(G, a - 1.05, a + 1.05, -3.7, -2.5, z + 1.2, z + 5.3, 'souche', dos=True)
        self.plat(G, s0, s1, -prof, -4.6, z + 3.6, 1, 'plomb')

    def coin(self, F, s, G, g=GALERIE):
        """T593 : angle rentrant de deux ailes à galerie. Leurs arcades se touchent au nu des fronts, mais leurs étages, reculés de `g`, s'arrêtaient chacun au bout de
        son aile : un carré de `g` de côté restait ouvert sur le ciel, de la terrasse au comble. Prolonge les étages de `F` depuis l'abscisse `s` (le bout de l'aile)
        jusqu'au nu reculé de `G` : une travée, puis corniche, socle et ardoise coupés d'onglet (la noue). Rend l'abscisse de l'angle ; à appeler pour chaque aile.
        Faces entières, sans coupe au bord des ombres : le lieu est à 172 triangles de son plafond, et les coupes en prenaient 66 pour ces quatre travées."""
        self.coupes = 0
        def croise(d):
            # abscisse sur F où son nu reculé de g - d rencontre celui de G reculé d'autant
            (ax, ay, _), (bx, by, _) = F.P(0, 0, d - g), G.P(0, 0, d - g); k = F.t[0] * G.t[1] - F.t[1] * G.t[0]; return ((bx - ax) * G.t[1] - (by - ay) * G.t[0]) / k
        W = Front(F.P(0, 0, -g)[:2], F.P(F.L, 0, -g)[:2], F.P(0, 0, 5 - g)[:2]); x = croise(0.0); a, b = min(s, x), max(s, x); z = CORNICHE; self.etages(F, a, b - a, -g, 'etage', True)
        def bande(case, za, da, zb, db, n, v=(0.0, 1.0)):
            # du bout de l'aile à l'onglet : le bord du bas s'arrête où sa saillie croise celle de l'autre aile, celui du haut de même
            P = [W.P(s, za, da), W.P(croise(da), za, da), W.P(croise(db), zb, db), W.P(s, zb, db)]; U = [abs(q - s) / 5 for q in (s, croise(da), croise(db), s)]
            if x < s: P, U = [P[1], P[0], P[3], P[2]], [U[1], U[0], U[3], U[2]]
            self.face(P, n, [_uv(case, U[0], v[0]), _uv(case, U[1], v[0]), _uv(case, U[2], v[1]), _uv(case, U[3], v[1])])
        bande('corniche', z - 0.7, 0.5, z, 0.5, W.v(0, 1)); bande('corniche', z - 0.7, 0.0, z - 0.7, 0.5, (0, 0, -1), (0.0, 0.2)); bande('socle', z, 0.1, z + 0.95, 0.1, W.v(0, 1))
        bande('ardoise', z, -0.9, z + 3.6, -4.6, W.v(0, 3.6, 3.7)); x0 = croise(g)
        # au sol, le pilier d'angle : une aile qui commence un peu après le nu de l'autre laissait une fente de cette largeur, du pavé à la terrasse
        if abs(x0 - s) > 0.05: self.pan(F, min(s, x0), 0, max(s, x0), TERRASSE, 0, 'nu', (0, 0, min(1, abs(x0 - s) / 5), 1))
        self.coupes = self.COUPES; return x

    def aile_nue(self, F, s0, s1, pas=5.0, souches=True, sans=()):
        """Longue aile de la place du Carrousel : tout au même nu, baies cintrées au rez-de-chaussée ; `sans` : tronçons (s0, s1) dont le bas est un porche."""
        n = max(1, round((s1 - s0) / pas)); w = (s1 - s0) / n
        for i in range(n):
            s = s0 + i * w
            if not any(a - 0.1 < s + w / 2 < b + 0.1 for a, b in sans): self.baie(F, s, w, 'rez', 0.0, SOL_ARC, 1.25, 3.75, 1.15, 4.1, True, 0.4, n=6); self.etages(F, s, w, 0.0, 'etage_nu')
        self.corniche(F, s0, s1, SOL_ARC, TERRASSE, 0.25); self.dessus(F, s0, s1, 0.0, souches)

    # --------------------------------------------------------------- pavillons
    def paire(self, F, s, d, z0, z1, r=0.42, socle=0.9, tete=1.35):
        """Deux colonnes jumelles détachées du mur, leur piédestal et leur morceau d'entablement."""
        self.bloc(F, s - 1.12, s + 1.12, 0, d + 0.62, z0, z0 + socle); [self.colonne(F, s + e, d, r, z0 + socle, z1 - tete, 6) for e in (-0.56, 0.56)]; self.bloc(F, s - 1.15, s + 1.15, 0, d + 0.6, z1 - tete, z1, 'corniche', (0, 0, 0.45, 1), dessous=True)

    def corps(self, F, s0, s1, baies=3, colonnes=True, w=5.0, perce=None):
        """Façade d'un pavillon du sol à la corniche : `baies` grandes travées au milieu entre des paires de colonnes, une travée ordinaire de chaque côté ; `perce` : rang de
        la travée dont le rez-de-chaussée est un vrai passage."""
        e = ((s1 - s0) - baies * w) / 2
        for i in range(baies):
            s = s0 + e + i * w; self.baie(F, s, w, 'pavillon', 0.0, SOL_ARC, 1.0, 4.0, 0.0, 4.3, True, 0.7, n=8, fond=False if i == perce else None); m = TERRASSE + 7.4
            if i != perce: self.bloc(F, s + 1.0, s + w - 1.0, 0, 0.75, 0, 0.36)                     # perron
            self.baie(F, s, w, 'etage_pav', TERRASSE, m, 1.18, 3.82, 1.15, 4.9, True, 0.55, (0, 7.4 / 12), n=8); self.baie(F, s, w, 'etage_pav', m, CORNICHE, 1.75, 3.25, 1.1, 2.9, False, 0.3, (7.4 / 12, 1))
        if e > 1.2:
            for s in (s0, s1 - e): self.baie(F, s, e, 'cote', 0.0, SOL_ARC, 1.65, 3.35, 0.0, 2.75, False, 0.18); self.etages(F, s, e, 0.0, 'etage', True)
        if colonnes:
            for i in range(baies + 1): s = s0 + e + i * w; self.paire(F, s, 0.62, 0.0, TERRASSE); self.paire(F, s, 0.5, TERRASSE, 17.3, 0.38, 1.0); self.bloc(F, s - 0.8, s + 0.8, 0.1, 0.95, 17.3, 18.5, 'souche', dessus=True)
        self.corniche(F, s0, s1, SOL_ARC, TERRASSE, 0.35); self.corniche(F, s0, s1, CORNICHE - 0.7, CORNICHE, 0.55)

    def flancs(self, F, s0, s1, d0, d1, z0=0.0, z1=CORNICHE):
        """Les deux côtés nus d'un pavillon qui avance de d1 sur ce qui l'entoure (d0)."""
        for s, k in ((s0, -1), (s1, 1)):
            for a, b in ((z0, 5.0), (5.0, 10.0), (10.0, 15.0), (15.0, z1)):
                if b > a: self.flanc(F, s, d1, d0, a, b, k, 'nu', (0, 0, min(1, abs(d1 - d0) / 5), 1))

    def flancs_ornes(self, F, s0, s1, d0, zb=TERRASSE):
        """T505 : les deux retours d'un pavillon au-dessus de la terrasse des ailes : une travée à fenêtres entre deux chaînes d'angle en relief, et les deux corniches qui tournent ;
        au rez-de-chaussée, caché par les arcades sauf le premier mètre, le mur nu."""
        for s, k in ((s0, -1), (s1, 1)):
            a, b = F.P(s, 0, d0)[:2], F.P(s, 0, 0)[:2]; o = F.P(s + k * 5, 0, d0)[:2]; G = Front(a, b, (o[0], o[1])); L = G.L; w = min(L - 1.6, 5.4); e = (L - w) / 2; self.pan(G, 0, 0, L, SOL_ARC, 0, 'nu', (0, 0, min(1, L / 5), 1))
            for u in (0, L - e): self.pan(G, u, zb, u + e, CORNICHE, 0, 'nu', (0, 0, min(1, e / 5), 1))
            self.etages(G, e, w, 0.0, 'etage', True, zb)
            for u in (0.0, L - 0.85): [self.bloc(G, u, u + 0.85, 0, 0.16, za + 0.03, za + 1.17, 'nu', (0, 0, 0.17, 0.23), dessous=True) for za in np.arange(zb, CORNICHE - 1.9, 2.4)]
            self.corniche(G, 0, L, SOL_ARC, TERRASSE, 0.35); self.corniche(G, 0, L, CORNICHE - 0.7, CORNICHE, 0.55); self.corniche(G, 0, L, zb + 7.0, zb + 7.4, 0.2)

    def boite(self, F, s0, s1, d0, d1, z0, z1, case, w=5.0, faces='adg', q=(0, 0, 1, 1)):
        """Quatre murs peints d'une même travée répétée : a devant, d droite, g gauche, r derrière."""
        def rang(P, v, L):
            n = max(1, round(L / w))
            for i in range(n): self.face([P(L * i / n, z0), P(L * (i + 1) / n, z0), P(L * (i + 1) / n, z1), P(L * i / n, z1)], v, [_uv(case, q[0], q[1]), _uv(case, q[2], q[1]), _uv(case, q[2], q[3]), _uv(case, q[0], q[3])])
        if 'a' in faces: rang(lambda s, z: F.P(s0 + s, z, d1), F.v(0, 1), s1 - s0)
        if 'r' in faces: rang(lambda s, z: F.P(s0 + s, z, d0), F.v(0, -1), s1 - s0)
        if 'g' in faces: rang(lambda s, z: F.P(s0, z, d0 + s), F.v(-1, 0), d1 - d0)
        if 'd' in faces: rang(lambda s, z: F.P(s1, z, d0 + s), F.v(1, 0), d1 - d0)

    def toit(self, F, cs, cd, hs, hd, z, profil, case='ardoise', faces='adrg'):
        """Comble de plan carré : `profil` [(hauteur, part de la demi-largeur)], arêtiers et bandeau de plomb."""
        for (za, ka), (zb, kb) in zip(profil, profil[1:]):
            for f, (us, ud) in dict(a=(0, 1), r=(0, -1), d=(1, 0), g=(-1, 0)).items():
                if f not in faces: continue
                n = 2
                def P(t, h, k): return F.P(cs + (us * hs + (t if ud else 0) * hs) * k, z + h, cd + (ud * hd + (t if us else 0) * hd) * k)
                for i in range(n):
                    a, b = -1 + 2 * i / n, -1 + 2 * (i + 1) / n; v0 = (za * 0.31) % 1; v1 = min(1.0, v0 + (zb - za) * 0.25); self.face([P(a, za, ka), P(b, za, ka), P(b, zb, kb), P(a, zb, kb)], F.v(us * (zb - za), ud * (zb - za), (ka - kb) * (hs if us else hd) + 1e-6), [_uv(case, 0, v0), _uv(case, 1, v0), _uv(case, 1, v1), _uv(case, 0, v1)])

    DOME = [(0.0, 1.0), (1.6, 0.995), (3.2, 0.96), (4.6, 0.9), (5.8, 0.81), (6.8, 0.7), (7.6, 0.56), (8.1, 0.42)]

    def pavillon_dome(self, F, s0, s1, avance, prof, haut=0.0, baies=3, perce=None, attique=0.0):
        """Grand pavillon (Richelieu, Denon, Horloge) : façade à deux ordres, dernier étage à trois baies, fronton sculpté, dôme carré bombé, crête, souches.
        `attique` : étage bas de toute la largeur sous le dernier ; le dôme est alors à part (`dome_horloge`)."""
        self.corps(F, s0, s1, baies, perce=perce); self.flancs_ornes(F, s0, s1, -avance); c, w = (s0 + s1) / 2, 9.3 if attique else baies * 5.0 / 2 + 1.2; z, h = CORNICHE + attique, 5.0 + haut; b = z + h
        self.plat(F, s0, s1, -prof, 0, z); e = w - baies * 2.5
        if attique: self.attique(F, s0, s1, CORNICHE, z, prof)
        for i in range(baies): self.baie(F, c - baies * 2.5 + 5 * i, 5.0, 'haut', z, b, 1.55, 3.45, 0.62 * h / 4.6, 2.7 * h / 4.6, True, 0.45, n=6)
        for s in (c - w, c + w - e): self.pan(F, s, z, s + e, b, 0, 'nu', (0, 0, 0.24, 1))
        for i in range(baies + 1):                                               # cariatides : par paires à l'Horloge, une par trumeau ailleurs
            s = c - baies * 2.5 + 5 * i + (0.45 if i == 0 else -0.45 if i == baies else 0); self.bloc(F, s - 1.1, s + 1.1, 0, 0.75, z, z + 0.62, 'corniche', (0, 0, 0.4, 1)); [self.colonne(F, s + q, 0.18, 0.46 if attique else 0.55, z + 0.62, b - 0.6, 6, case='cariatide', fin=1.0) for q in ((-0.55, 0.55) if attique else (0,))]
        for s, k in ((s0 + 0.5, 1), (s1 - 3.9, 1)): self.bloc(F, s, s + 3.4, -1.3, -0.15, z, z + 2.7, 'groupe')
        self.boite(F, c - w, c + w, -prof + 1, 0, z, b, 'haut', faces='dg'); self.corniche(F, c - w, c + w, b - 0.6, b, 0.45)
        # fronton : deux moitiés de tympan en miroir, corniches rampantes
        l, t = w + 0.3, 3.4
        for k in (-1, 1): self.face([F.P(c, b, 0.05), F.P(c + k * l, b, 0.05), F.P(c, b + t, 0.05)], F.v(0, 1), [_uv('fronton', 0, 0), _uv('fronton', 1, 0), _uv('fronton', 0, 1)])
        for k in (-1, 1):
            A, B, E = (c + k * (l + 0.45), b), (c, b + t + 0.15), 0.6; D = [(A, 0.0), (B, 0.0), (B, E), (A, E)]; self.face([F.P(q[0], q[1] + 0.5, d) for q, d in ((A, 0.55), (B, 0.55), (B, -2.5), (A, -2.5))], F.v(k * t, 0, l), [_uv('plomb', x, y) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))])
            self.face([F.P(A[0], A[1], 0.55), F.P(B[0], B[1], 0.55), F.P(B[0], B[1] + 0.5, 0.55), F.P(A[0], A[1] + 0.5, 0.55)], F.v(0, 1), [_uv('corniche', x, y) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))]); self.face([F.P(A[0], A[1], 0.55), F.P(B[0], B[1], 0.55), F.P(B[0], B[1], 0.05), F.P(A[0], A[1], 0.05)], F.v(-k * t, 0, -l), [_uv('corniche', x, y) for x, y in ((0, 0), (1, 0), (1, 0.2), (0, 0.2))])
        if attique: return b
        cd, hd = -prof / 2 - 0.4, prof / 2 - 0.9; self.toit(F, c, cd, w - 0.3, hd, b, self.DOME); self.garnir(F, c, cd, w - 0.3, hd, b, self.DOME, 2.4); k = self.DOME[-1][1]; zt = b + self.DOME[-1][0]
        self.boite(F, c - (w - 0.3) * k, c + (w - 0.3) * k, cd - hd * k, cd + hd * k, zt, zt + 1.6, 'crete', 3.0, 'adgr'); self.plat(F, c - (w - 0.3) * k, c + (w - 0.3) * k, cd - hd * k, cd + hd * k, zt + 1.1, 1, 'plomb')
        for s in (c - w + 0.4, c + w - 2.6): self.bloc(F, s, s + 2.2, cd - 0.9, cd + 0.9, b, b + 10.4, 'souche', dos=True); self.bloc(F, s - 0.25, s + 2.45, cd - 1.15, cd + 1.15, b + 9.6, b + 10.2, 'corniche', (0, 0, 0.5, 1), dos=True)
        return b

    def garnir(self, F, cs, cd, hs, hd, z, profil, ho, faces='adg', oeils=(-0.42, 0.42)):
        """Côtes de plomb aux quatre arêtes d'un comble, œils-de-bœuf sur ses faces à `ho` m du pied."""
        for (za, ka), (zb, kb) in zip(profil, profil[1:]):
            for us in (-1, 1):
                for ud in (-1, 1):
                    P = lambda h, k, a, b: F.P(cs + us * (hs * k + 0.12 - a), z + h + 0.06, cd + ud * (hd * k + 0.12 - b)); N = lambda u, d: F.v(u * (zb - za), d * (zb - za), (ka - kb) * hs + 0.2)
                    self.face([P(za, ka, 0, 0), P(zb, kb, 0, 0), P(zb, kb, 0.55, 0), P(za, ka, 0.55, 0)], N(0, ud), [_uv('plomb', x, y) for x, y in ((0, 0), (0, 1), (0.25, 1), (0.25, 0))], k=0); self.face([P(za, ka, 0, 0), P(zb, kb, 0, 0), P(zb, kb, 0, 0.55), P(za, ka, 0, 0.55)], N(us, 0), [_uv('plomb', x, y) for x, y in ((0, 0), (0, 1), (0.25, 1), (0.25, 0))], k=0)
        i = next(i for i in range(len(profil) - 1) if profil[i + 1][0] >= ho); (za, ka), (zb, kb) = profil[i], profil[i + 1]; k = ka + (kb - ka) * (ho - za) / (zb - za)
        for f, us, ud in (('a', 0, 1), ('d', 1, 0), ('g', -1, 0)):
            if f not in faces: continue
            for q in oeils:
                n = 8; P = lambda r, a, d: F.P(cs + (us * (hs * k + d) if us else q * hs + r * math.cos(a)), z + ho + r * math.sin(a), cd + (ud * (hd * k + d) if ud else q * hd + r * math.cos(a)))
                A = [math.pi / 8 + 2 * math.pi * j / n for j in range(n + 1)]
                for a, b in zip(A, A[1:]):
                    m = (a + b) / 2; self.face([P(0.85, a, 0.3), P(0.85, b, 0.3), P(0.5, b, 0.3), P(0.5, a, 0.3)], F.v(us, ud), [_uv('plomb', x, y) for x, y in ((0, 0.88), (0.3, 0.88), (0.3, 1), (0, 1))], k=0); self.face([P(0.85, a, 0.3), P(0.85, b, 0.3), P(0.85, b, -0.7), P(0.85, a, -0.7)], F.v(0 if us else math.cos(m), 0 if ud else math.cos(m), math.sin(m)), [_uv('plomb', x, y) for x, y in ((0, 0), (0.3, 0), (0.3, 0.5), (0, 0.5))], k=0) if math.sin(m) > -0.5 else None
                self.face([P(0.5, a, 0.2) for a in A[:4]], F.v(us, ud), [_uv('sombre', 0.5, 0.5)] * 4, k=0); self.face([P(0.5, a, 0.2) for a in A[4:8]], F.v(us, ud), [_uv('sombre', 0.5, 0.5)] * 4, k=0); self.face([P(0.5, a, 0.2) for a in (A[3], A[4], A[7], A[0])], F.v(us, ud), [_uv('sombre', 0.5, 0.5)] * 4, k=0)

    def attique(self, F, s0, s1, za, zb, prof):
        """Étage bas du pavillon de l'Horloge : petites fenêtres de part et d'autre du cadran (posé par le lieu), corniche."""
        n = round((s1 - s0) / 5); w = (s1 - s0) / n; m = (zb - za) / 4.6
        for i in range(n):
            if i == n // 2: self.pan(F, s0 + i * w, za, s0 + (i + 1) * w, zb, 0, 'nu', (0, 0, 1, m))
            else: self.baie(F, s0 + i * w, w, 'haut', za, zb, 1.55, 3.45, 0.62 * m, 2.7 * m, True, 0.45, n=4)
        self.flancs(F, s0, s1, -prof, 0, za, zb); self.corniche(F, s0, s1, zb - 0.5, zb, 0.35)

    def dome_horloge(self, F, c, cd):
        """Souche, dôme carré (31 à 40,6 m), terrasse à crête et cheminées du pavillon de l'Horloge, aux cotes de `cour_carree.py` : la même
        silhouette, tant que le paquet `carree` n'est pas dessiné. `cd` : profondeur du milieu du dôme derrière le front."""
        hs, hd = 9.2, 8.4; N = 6; self.boite(F, c - 9.3, c + 9.3, cd - hd, cd + hd + 0.3, CORNICHE, 31.0, 'nu', faces='dgr'); self.corniche(F, c - 9.3, c + 9.3, 30.4, 31.0, 0.45)
        D = DOME_HORLOGE; k, z = D[-1][1], 31.0 + D[-1][0]; self.toit(F, c, cd, hs, hd, 31.0, D); self.garnir(F, c, cd, hs, hd, 31.0, D, 2.6); a, b = hs * k, hd * k
        self.bloc(F, c - a - 0.35, c + a + 0.35, cd - b - 0.35, cd + b + 0.35, z - 0.1, z + 0.45, 'plomb', dos=True, dessous=True)
        for s0, s1, p0, p1, h in FAITE_HORLOGE: self.bloc(F, c + s0 * a, c + s1 * a, cd + p0 * b, cd + p1 * b, z + 0.45, z + 0.45 + h, 'crete', dos=True)
        for s in (c - 8.8, c + 8.8): self.bloc(F, s - 0.8, s + 0.8, cd - 1.7, cd + 1.7, 30.0, 42.0, 'souche', dos=True); self.bloc(F, s - 0.95, s + 0.95, cd - 1.85, cd + 1.85, 41.0, 41.5, 'corniche', (0, 0, 0.3, 1), dos=True, dessous=True)
        # le comble de l'aile de la cour Carrée, qui dépasse d'un mètre celui d'ici (`comble`, `cour_carree.py`) : à l'ouverture de cette cour rien ne pousse
        d0 = cd + PC_CARREE + 5.6
        for q in (-1, 1):
            for i in range(3): s0, s1 = sorted(c + q * (9.3 + 17.5 * j) for j in (i, i + 1)); self.pan(F, s0, 23.7, s1, 27.9, d0 + 3.9, 'ardoise', d1=d0); self.pan(F, s0, 27.8, s1, 28.45, d0 - 0.08, 'plomb')
            for x in (31.5, 48.0): self.bloc(F, c + q * x - 0.9, c + q * x + 0.9, d0 - 0.8, d0 + 1.0, 26.2, 30.1, 'souche', dos=True)

    def pavillon_angle(self, x0, y0, x1, y1, faces, haut=11.5, colonnes=True, lucarnes=True):
        """Pavillon carré à comble tronqué (Turgot, Mollien, Colbert, Daru). `faces` : 's', 'n', 'o', 'e' visibles, celles à façade ordonnée en majuscule."""
        bords = dict(s=((x0, y0), (x1, y0), (0, -1)), n=((x0, y1), (x1, y1), (0, 1)), o=((x0, y0), (x0, y1), (-1, 0)), e=((x1, y0), (x1, y1), (1, 0))); z = CORNICHE
        for f in faces:
            a, b, v = bords[f.lower()]; F = Front(a, b, (a[0] + v[0], a[1] + v[1])); n = 1 if F.L < 24 else 3
            if f.isupper():
                self.corps(F, 0, F.L, n, colonnes, 6.0 if n == 1 else 5.0)
                if lucarnes:
                    c = F.L / 2; self.pan(F, c - 3, z, c + 3, z + 6.2, -0.2, 'lucarne'); [self.flanc(F, c + 3 * k, -0.2, -4.5, z, z + 6.2, k, 'nu') for k in (-1, 1)]; self.plat(F, c - 3, c + 3, -4.5, -0.2, z + 6.2, 1, 'plomb')
                    self.face([F.P(c - 3.3, z + 6.2, 0.1), F.P(c + 3.3, z + 6.2, 0.1), F.P(c, z + 8.0, 0.1)], F.v(0, 1), [_uv('fronton', 1, 0), _uv('fronton', 0, 0), _uv('fronton', 0.1, 1)]); [self.face([F.P(c + 3.3 * k, z + 6.2, 0.1), F.P(c, z + 8.0, 0.1), F.P(c, z + 8.0, -3), F.P(c + 3.3 * k, z + 6.2, -3)], F.v(1.8 * k, 0, 3.3), [_uv('plomb', 0, 0), _uv('plomb', 1, 0), _uv('plomb', 1, 1), _uv('plomb', 0, 1)]) for k in (-1, 1)]
            else: self.boite(F, 0, F.L, -1, 0, 0, SOL_ARC, 'rez', faces='a'); self.boite(F, 0, F.L, -1, 0, SOL_ARC, CORNICHE, 'etage_nu', faces='a')
        F = Front((x0, y0), (x1, y0), (x0, y0 - 1)); hs, hd = (x1 - x0) / 2, (y1 - y0) / 2; P = [(0, 0.97), (haut * 0.35, 0.88), (haut * 0.7, 0.78), (haut, 0.7)]; self.plat(F, 0, 2 * hs, -2 * hd, 0, z); self.toit(F, hs, -hd, hs, hd, z, P); self.garnir(F, hs, -hd, hs, hd, z, P, haut * 0.55, ''); [self.bloc(F, a, a + 2.6, b, b + 1.6, z, z + 2.5, 'groupe', dos=True) for a in (0.3, 2 * hs - 2.9) for b in (-1.8, -2 * hd + 0.2)]
        self.boite(F, hs * 0.3, hs * 1.7, -hd * 1.7, -hd * 0.3, z + haut, z + haut + 1.3, 'crete', 3.0, 'adgr'); self.plat(F, hs * 0.3, hs * 1.7, -hd * 1.7, -hd * 0.3, z + haut + 0.8, 1, 'plomb')

    # --------------------------------------------------------------- guichets
    def porche(self, F, s0, s1, arches, prof, zi, zh, bout=None, serre=None):
        """Bas d'un corps de passage : mur percé d'arches (centre, demi-largeur, ouverte), leurs voûtes sur `prof` m, et au bout, `bout` m plus loin, le dehors.
        T580 : `serre` { centre : demi-largeur au bout } : le passage se resserre jusqu'à l'arche du lieu voisin ; plus large qu'elle, il laissait voir le ciel autour de son bandeau."""
        A = sorted(arches); bords = [s0] + [v for c, r, _ in A for v in (c - r, c + r)] + [s1]
        def mur(a, b, za, zb):
            n = max(1, round((b - a) / 5))
            for i in range(n): self.pan(F, a + (b - a) * i / n, za, a + (b - a) * (i + 1) / n, zb, 0, 'nu', (0, 0, min(1, (b - a) / n / 5), min(1, (zb - za) / 5)))
        for a, b in zip(bords[::2], bords[1::2]):
            if b - a > 0.05: mur(a, b, 0, zh * 0.5); mur(a, b, zh * 0.5, zh)
        for c, r, ouvert in A:
            n = 12 if r > 3 else 8; q = min(r, zh - zi - 0.6) / r; C = [(c - r * math.cos(math.pi * i / n), zi + r * q * math.sin(math.pi * i / n)) for i in range(n + 1)]; p = prof if ouvert else 0.3
            for (a, za), (b, zb) in zip(C, C[1:]):
                self.face([F.P(a, za), F.P(b, zb), F.P(b, zh), F.P(a, zh)], F.v(0, 1), [_uv('nu', (x - c + r) / (2 * r), y / zh) for x, y in ((a, za), (b, zb), (b, zh), (a, zh))])
                self.face([F.P(a, za, 0.12), F.P(b, zb, 0.12), F.P(c + (b - c) * 1.1, zi + (zb - zi) * 1.1, 0.12), F.P(c + (a - c) * 1.1, zi + (za - zi) * 1.1, 0.12)], F.v(0, 1), [_uv('corniche', x, y) for x, y in ((0, 0.42), (0.1, 0.42), (0.1, 1), (0, 1))])
                for d0, d1, lum in ((0.12, -1.5, None), (-1.5, -p, 'dos')):
                    k = (serre or {}).get(c, r) / r if lum else 1.0; h = k / q if k < 1 else 1.0; v = lambda u, z: (c + (u - c) * k, zi + (z - zi) * h)
                    if d1 < d0 and p > -d0: self.face([F.P(a, za, d0), F.P(b, zb, d0), F.P(*v(b, zb), max(d1, -p)), F.P(*v(a, za), max(d1, -p))], F.v(c - (a + b) / 2, 0, zi - (za + zb) / 2 - 1e-3), [_uv('nu', x, y) for x, y in ((0, 0), (0.15, 0), (0.15, 1), (0, 1))], lum)
            for s, k in ((c - r, 1), (c + r, -1)): self.flanc(F, s, 0, -1.5 if p > 1.5 else -p, 0, zi, k, 'nu', (0, 0, 0.3, 1)); e = r - (serre or {}).get(c, r); [self.flanc(F, s + k * e * i / 3, -1.5 - (p - 1.5) * i / 3, -1.5 - (p - 1.5) * (i + 1) / 3, 0, zi, k, 'nu', (0, 0, 1, 1), 'dos', s + k * e * (i + 1) / 3) for i in range(3 if p > 1.5 else 0)]
            if ouvert and bout is not None: self.face([F.P(c - 14, 0, -prof - bout), F.P(c + 14, 0, -prof - bout), F.P(c + 14, 18, -prof - bout), F.P(c - 14, 18, -prof - bout)], F.v(0, 1), [_uv('dehors', x, y) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))], 'dos')
            elif not ouvert: self.pan(F, c - r, 0, c + r, zi + r * q, -p, 'galerie', (0.2, 0, 0.8, 0.8), 'dos')

    def lanterne(self, F, s, d, z, h=11.0):
        """Toit carré et lanternon des pavillons des guichets."""
        self.toit(F, s, d, 4.6, 4.6, z, [(0, 1.0), (h * 0.2, 0.75), (h * 0.5, 0.52)]); t = z + h * 0.5; self.plat(F, s - 2.4, s + 2.4, d - 2.4, d + 2.4, t, 1, 'plomb')
        self.boite(F, s - 1.5, s + 1.5, d - 1.5, d + 1.5, t, t + 1.0, 'plomb', 2.3, 'adgr'); [self.bloc(F, s + a - 0.16, s + a + 0.16, d + b - 0.16, d + b + 0.16, t + 1, t + 3.2, 'plomb', (0, 0, 0.2, 1), dos=True, dessus=False) for a in (-0.9, 0.9) for b in (-0.9, 0.9)]
        self.toit(F, s, d, 1.35, 1.35, t + 3.2, [(0, 1.0), (0.5, 0.95), (1.1, 0.7), (1.5, 0.35), (h * 0.22 + 1.2, 0.05)], 'plomb')
