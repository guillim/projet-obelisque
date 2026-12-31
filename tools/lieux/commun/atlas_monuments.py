"""Atlas des monuments du lieu `augustin` (T470) : notre dessin, aux proportions relevées sur photos (docs/details-augustin.md), aucun pixel de
photo. Même procédé que l'église de la rue Royale (`zones_royale_sculpture.Champ`) : chaque morceau est un champ de hauteur éclairé d'en haut
à gauche et noirci dans ses creux, parce que les fronts de l'église et de la chapelle tournent le dos au soleil. 1024 × 896, morceaux du Cercle compris (`atlas_cercle.py`) ; `ZONES` : cadre de
chaque morceau (x, y du haut, l, h), `uv(nom, a, b)` une fraction de sa largeur et de sa hauteur (b = 0 au pied). Aucune inscription lisible."""
import math

import numpy as np
from PIL import Image

import atlas_cercle as CE
import zones_royale_sculpture as U
from zones_outils import bande

L, HM, SUR = 1024, 512, U.SUR
H = HM + CE.HAUT                                                                       # T554 : les morceaux du Cercle sous ceux des monuments, un seul appel de dessin
ZONES = {'tympan': (0, 0, 168, 320), 'frise': (168, 0, 512, 116), 'niche': (680, 0, 128, 128), 'pierre': (808, 0, 128, 128), 'treillis': (936, 0, 88, 88), 'corniche': (936, 88, 88, 40),
         'dome': (168, 116, 96, 268), 'baie': (264, 116, 80, 204), 'pignon': (400, 128, 112, 192), 'porte': (512, 128, 88, 192), 'bronze': (600, 128, 80, 192),
         'couronne': (680, 128, 256, 88), 'panneau': (680, 216, 256, 64), 'archivolte': (680, 280, 256, 56), 'lanterne': (936, 128, 88, 88), 'sablier': (936, 216, 88, 88), 'stele': (936, 304, 88, 96),
         'plomb': (0, 320, 96, 96), 'cuivre': (0, 416, 96, 96), 'ardoise': (96, 384, 96, 64), 'marche': (96, 448, 96, 64), 'mosaique': (192, 384, 192, 64), 'chapiteau': (192, 448, 96, 64),
         'bete': (384, 320, 56, 104), 'soupirail': (440, 320, 88, 80), 'tambour': (528, 320, 104, 192), 'tour': (632, 336, 104, 176), 'cloche': (736, 336, 88, 176), 'metope': (824, 336, 112, 40),
         'quadrilobe': (824, 376, 56, 56), 'or': (880, 376, 24, 24), 'rouge': (904, 376, 32, 56), 'noir': (880, 400, 24, 32), 'palmette': (824, 432, 64, 80), 'voute': (888, 432, 64, 80), 'fut': (96, 320, 72, 64), 'demi': (952, 400, 72, 112), 'sous': (440, 400, 64, 64)}
BLOND, CREUX = np.array([236, 223, 197.0]), np.array([110, 98, 82.0])
VERRE, ARDOISE, PLOMB, CUIVRE = np.array([52, 58, 64.0]), np.array([112, 111, 108.0]), np.array([168, 173, 176.0]), np.array([128, 168, 146.0])
ROUGE, OR, BRONZE = np.array([136, 52, 42.0]), np.array([206, 164, 84.0]), np.array([34, 38, 36.0])

ZONES.update({n: (x, y + HM, w, h) for n, (x, y, w, h) in CE.ranger().items()})


def uv(nom, a, b):
    x, y, l, h = ZONES[nom]; return (x + 0.75 + a * (l - 1.5)) / L, 1 - (y + h - 0.75 - b * (h - 1.5)) / H


class Champ(U.Champ):
    """Champ d'un morceau de cet atlas, compté en mètres : `l` × `h` ; `t` sa teinte, `z` sa hauteur."""
    def __init__(self, nom, l, h, graine, teinte=BLOND):
        _, _, w, k = ZONES[nom]; self.l, self.h = w * SUR, k * SUR; self.r = np.random.RandomState(graine); self.mx, self.mz = self.l / l, self.h / h
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l))
        self.x, self.y = self.X / self.mx, self.Y / self.mz; self.t = np.ones((self.h, self.l, 1)) * np.asarray(teinte, float)

    def pan(self, x0, y0, x1, y1, z=None, c=None, ou=None):
        """Rectangle en mètres : hauteur `z`, teinte `c`, borné au masque `ou`."""
        m = (self.x >= x0) & (self.x < x1) & (self.y >= y0) & (self.y < y1)
        if ou is not None: m &= ou
        if z is not None: self.z[m] = z
        if c is not None: self.t[m] = c

    def met(self, m, z=None, c=None):
        if z is not None: self.z[m] = z
        if c is not None: self.t[m] = c

    def fenetre(self, x0, y0, x1, y1):
        """T720 : la tranche de l'image qui contient ce rectangle (mètres), pour ne pas calculer un petit motif sur le morceau entier."""
        return np.s_[bande(self.y[:, 0], y0, y1), bande(self.x[0], x0, x1)]

    def arche(self, x, w, y0, ys):
        """Masque d'une baie cintrée : milieu, demi-largeur, seuil, naissance de l'arc (mètres)."""
        return (np.abs(self.x - x) < w) & (self.y >= y0) & (self.y < ys) | ((self.x - x) ** 2 + (self.y - ys) ** 2 < w * w) & (self.y >= ys)

    def dist(self, x, y): return np.hypot(self.x - x, self.y - y)

    def assises(self, h, bloc, joint=1.0, relief=1.0, ton=0.03, ou=None):
        """Pierre de taille : joints creux, blocs chacun son ton."""
        z0, y, k = self.z.copy(), 0.0, 0; F = np.ones((self.h, self.l))
        while y < self.y.max():
            x = -bloc * (0.5 if k % 2 else 0.05)
            while x < self.x.max(): w = bloc * (0.85 + 0.3 * self.r.rand()); o = self.fenetre(x, y, x + w, y + h); X, Y = self.x[o], self.y[o]; m = (X >= x) & (X < x + w) & (Y >= y) & (Y < y + h); F[o][m] = 1 + ton * self.r.randn(); b = m & ((self.X[o] - x * self.mx < joint) | (self.Y[o] - y * self.mz < joint)); self.z[o][b] -= relief; F[o][b] *= 0.92; x += w
            y += h; k += 1
        if ou is not None: self.z = np.where(ou, self.z, z0); F = np.where(ou, F, 1.0)
        self.t *= F[..., None]

    def coulures(self, haut, n=16, force=0.3):
        """Traînées de suie sous une saillie à `haut` mètres."""
        for _ in range(n):
            x, w, ln = self.r.rand() * self.l, 2 + 8 * self.r.rand(), (0.3 + 0.7 * self.r.rand()) * haut * 0.5; e = np.clip((self.y - haut + ln) / ln, 0, 1) * (self.y < haut) * np.exp(-((self.X - x) / w) ** 2); self.t *= (1 - force * e)[..., None]

    def fin(self, suie=0.25, ao=(5, 16), force=1.0, grain=2.0): return self.rendre(teinte=self.t, creux=CREUX, suie=suie, ao=ao, force=force, grain=grain)

    def moulures(self, L): [self.pan(-1, a, 1e3, b, z) for a, b, z in L]


def saint(c, x, pied, h, k, base=6.0):
    """Personnage en longue robe, de face, `h` pixels de haut : manteau drapé, bras repliés sur un livre, un bâton ou la poitrine selon `k`."""
    e = h / 7.4; s = 1 if k % 2 else -1; B = c.boudin; ep = pied + 6.0 * e
    B((x - 0.2 * e, pied), (x - 0.15 * e, pied + 3.6 * e), 0.86 * e, 0.8 * e, base, 0.6, (10 + k % 4) / e); B((x + 0.42 * e, pied), (x + 0.2 * e, pied + 3.6 * e), 0.66 * e, 0.7 * e, base + 0.12 * e, 0.6, 12 / e)
    B((x, pied + 3.3 * e), (x, ep - 0.45 * e), 0.86 * e, 0.92 * e, base + 0.1 * e, 0.34, 8 / e); B((x - 0.62 * e, ep - 0.42 * e), (x + 0.62 * e, ep - 0.42 * e), 0.46 * e, 0.46 * e, base + 0.2 * e)
    for q in range(3): B((x - s * (0.95 - 0.1 * q) * e, ep - (0.5 + 0.35 * q) * e), (x + s * (0.75 - 0.1 * q) * e, pied + (2.7 - 0.55 * q) * e), 0.2 * e, 0.26 * e, base + 0.55 * e)      # plis du manteau en écharpe
    B((x + s * 0.8 * e, pied + 3.0 * e), (x + s * 0.86 * e, pied + (0.7 + 0.25 * (k % 3)) * e), 0.36 * e, 0.42 * e, base + 0.4 * e, 0.5, 14 / e)
    for t in (-1, 1):
        cx, cy = x + t * 1.02 * e, ep - (1.75 + 0.15 * ((k + t) % 3)) * e; mx, my = (x + t * 0.12 * e, ep - (1.35 + 0.3 * (k % 2)) * e) if (k + t) % 3 else (x + t * 0.8 * e, ep - 0.55 * e)
        B((x + t * 0.92 * e, ep - 0.5 * e), (cx, cy), 0.36 * e, 0.36 * e, base + 0.25 * e, 0.3, 9 / e); B((cx, cy), (mx, my), 0.33 * e, 0.2 * e, base + 0.7 * e, 0.25, 9 / e)
    if k % 3 == 0: c.pan((x - 0.05 * e) / c.mx, (ep - 1.75 * e) / c.mz, (x + 0.62 * e) / c.mx, (ep - 0.95 * e) / c.mz, base + 1.35 * e)
    elif k % 3 == 1: B((x + s * 0.98 * e, pied), (x + s * 0.92 * e, pied + 7.0 * e), 0.09 * e, 0.09 * e, base + 1.1 * e)
    B((x, ep - 0.1 * e), (x, ep + 0.4 * e), 0.26 * e, 0.26 * e, base + 0.2 * e); c.boule(x + 0.04 * s * e, ep + 0.86 * e, 0.42 * e, base + 0.3 * e, 0.56 * e); B((x, ep + 0.72 * e), (x, ep + (0.05 if k % 4 else 0.4) * e), 0.32 * e, 0.16 * e, base + 0.45 * e, 0.3, 14 / e)      # tête, barbe


def vitrail(c, m, pas=0.34, bord=0.09, z=-9, couleur=VERRE):
    """Vitrage à plombs dans le masque `m` : fond creux, montants et barres de fer, reflets de ciel par carreau."""
    c.met(m, z, couleur); gx, gy = (c.x / pas) % 1, (c.y / (pas * 1.35)) % 1; i, j = (c.x / pas).astype(int), (c.y / (pas * 1.35)).astype(int)
    c.t[m] *= (0.8 + 0.55 * c.r.rand(64, 64)[j % 64, i % 64])[m][:, None]; b = m & ((gx < bord) | (gy < bord)); c.met(b, z + 2.5, np.array([96, 92, 80.0]))


def tympan():
    """Moitié droite du fond du grand arc (6,05 × 11,55 m) : rose à 24 rayons sur verre sombre, dorée ; anneau mouluré ; ange et rinceaux dessous."""
    c = Champ('tympan', 6.05, 11.55, 1); y0 = 5.5; c.assises(0.62, 1.4, ton=0.03); r = c.dist(0, y0); a = np.arctan2(c.y - y0, c.x)
    for k in range(34):                                                          # rinceaux : volutes et feuilles entre la rose et l'arc
        t = k / 33; x, y = 1.0 + 4.6 * t, 0.75 + 0.35 * math.sin(k * 0.9) + 2.4 * t ** 2.4
        for q in range(9): an = q * 0.75 + k; rr = 0.42 * (1 - q / 10); c.boule((x + rr * math.cos(an)) * c.mx, (y + rr * math.sin(an)) * c.mz, 2.6 + (q % 3), 5)
    saint(c, 5.0 * c.mx, 0.3 * c.mz, 3.5 * c.mz, 3)
    for s, k in ((1, 1.0), (-1, 0.75)):                                          # ailes de l'ange
        for q in range(5): c.boudin(((5.0 + s * 0.3) * c.mx, (2.7 - 0.1 * q) * c.mz), ((5.0 + s * (0.95 - 0.1 * q) * k) * c.mx, (4.0 - 0.62 * q) * c.mz), 5, 2.5, 3)
    for ra, rb, z in ((4.2, 4.42, 16), (4.42, 4.6, 9), (4.6, 4.85, 13)): c.met((r >= ra) & (r < rb), z, BLOND * (0.98 if z > 12 else 0.86))
    g = r < 4.2; c.met(g, -8, VERRE * np.array([0.9, 1.0, 1.12])); c.t[g] *= (0.85 + 0.4 * c.r.rand(24, 6)[((a / (2 * math.pi) * 24) % 24).astype(int), np.clip(r, 0, 5).astype(int)])[g][:, None]
    n = 24; e = np.abs(((a / (2 * math.pi) * n + 0.5) % 1) - 0.5) * 2 * math.pi / n * r; fil = lambda m, z=4: c.met(g & m, z, OR)
    fil((e < 0.06) & (r > 1.6)); fil((np.abs(((a / (2 * math.pi) * 12 + 0.5) % 1) - 0.5) * 2 * math.pi / 12 * r < 0.055) & (r < 1.6))
    for q, w in ((0.42, 0.09), (0.95, 0.07), (1.6, 0.1), (1.95, 0.05), (3.25, 0.08), (4.1, 0.12)): fil(np.abs(r - q) < w)
    for q, nb, rr in ((3.68, 24, 0.37), (1.27, 12, 0.24)):                        # roses à lobes de la couronne
        for k in range(nb): an = (k + 0.5) * 2 * math.pi / nb; d = c.dist(q * math.cos(an), y0 + q * math.sin(an)); lobe = rr * (1 + 0.16 * np.cos(6 * np.arctan2(c.y - y0 - q * math.sin(an), c.x - q * math.cos(an)))); fil((np.abs(d - lobe) < 0.045) | (g & (np.abs(r - q) < rr) & (d > lobe + 0.05) & (np.abs(a - (an + math.pi) % (2 * math.pi) + math.pi) < math.pi / nb) & (r > 3)))
    c.t *= (1 - 0.35 * np.clip((np.hypot(c.x, np.maximum(0, c.y - y0)) - 4.9) / 1.15, 0, 1) * (c.y > y0 - 2))[..., None]    # ombre du grand arc
    return c.fin(ao=(5, 14), suie=0.15)


def frise():
    """13 figures debout sous un rang de dais, entre deux pilastres d'air ; rosettes et listel au-dessus (15 × 3,4 m)."""
    c = Champ('frise', 15.0, 3.4, 2); c.t *= 0.8; c.moulures(((3.24, 3.4, 12), (2.62, 2.7, 9), (0, 0.1, 12))); p = 15.0 / 13
    for k in range(13):
        x = (k + 0.5) * p; c.pan(x - p / 2 - 0.05, 0.1, x - p / 2 + 0.05, 2.35, 7, BLOND * 0.95); c.pan(x - p * 0.46, 2.3, x + p * 0.46, 2.42, 11, BLOND)
        for s in (-1, 1): c.boudin(((x + s * p * 0.44) * c.mx, 2.42 * c.mz), (x * c.mx, 2.62 * c.mz), 3.2, 3.2, 8)
        c.boule(x * c.mx, 2.95 * c.mz, 0.15 * c.mz, 7); c.met((c.dist(x, 2.95) < 0.09), 2); c.met((c.dist(x, 2.95) < 0.05), 12)
    t0 = c.t.copy(); fond = c.z.copy()
    for k in range(13):
        x = (k + 0.5) * p; h = 2.12 if k == 6 else 1.92; c.met((c.dist(x, 0.12 + h * 0.93) < 0.24) & (c.z < 8), 5, BLOND)
        saint(c, x * c.mx, 0.1 * c.mz, h * c.mz, (k * 5 + k // 4) % 12, 8)
    c.t = np.where((c.z > fond + 3)[..., None], BLOND * 1.05, t0); return c.fin(ao=(5, 14), suie=0.2)


def niche():
    """Deux niches à colonnettes (1,5 × 3 m chacune), un saint dans chacune."""
    c = Champ('niche', 3.0, 3.0, 3)
    for k in (0, 1):
        x = 0.75 + 1.5 * k; c.pan(x - 0.75, 0, x + 0.75, 3, 2); m = (np.abs(c.x - x) < 0.52) & (c.y > 0.2) & (c.y < 2.62); c.met(m, -8, BLOND * 0.5); c.pan(x - 0.72, 0, x + 0.72, 0.2, 10); c.pan(x - 0.74, 2.62, x + 0.74, 2.8, 10); c.pan(x - 0.7, 2.8, x + 0.7, 2.9, 5)
        for s in (-1, 1): c.boudin(((x + s * 0.58) * c.mx, 0.34 * c.mz), ((x + s * 0.58) * c.mx, 2.4 * c.mz), 4, 3.5, 6); [c.pan(x + s * 0.58 - 0.1, a, x + s * 0.58 + 0.1, b, 11) for a, b in ((0.2, 0.34), (2.42, 2.62))]
        z = c.z.copy(); c.z[m] = 0; saint(c, x * c.mx, 0.34 * c.mz, 2.14 * c.mz, 4 + 5 * k, 4); f = m & (c.z > 0.5); c.met(m & ~f, -8); c.t[f] = BLOND * 1.05; c.pan(x - 0.3, 0.2, x + 0.3, 0.36, 7, BLOND, m)
        c.z = np.where(m, c.z, z)
    return c.fin(ao=(5, 14))


def pierre():
    c = Champ('pierre', 4, 4, 4); c.assises(0.4, 1.05, 1.0, 0.9, 0.022); c.coulures(4.0, 14, 0.06); return c.fin(ao=(6,), suie=0.14)


def treillis():
    """Le mur losangé au-dessus des arches (2,4 × 2,4 m), et une rosace."""
    c = Champ('treillis', 2.4, 2.4, 5); c.t *= 0.84; u, v = (c.x + c.y) / 0.3 % 1, (c.x - c.y) / 0.3 % 1; c.met((u < 0.3) | (v < 0.3), 4, BLOND * 0.94); c.met((np.abs(u - 0.65) < 0.12) & (np.abs(v - 0.65) < 0.12), 3); return c.fin(ao=(4,), suie=0.2)


def corniche():
    """Corniche à modillons (2,2 × 1 m) : listel, larmier, ombre, modillons, oves."""
    c = Champ('corniche', 2.2, 1.0, 6); c.moulures(((0.86, 1, 12), (0.68, 0.86, 9), (0.3, 0.68, -6), (0.2, 0.3, 5), (0.0, 0.2, 1))); c.t[(c.y > 0.3) & (c.y < 0.68)] *= 0.42
    for k in range(4): x = (k + 0.5) * 0.55; c.pan(x - 0.13, 0.34, x + 0.13, 0.68, 7, BLOND * 0.92)
    for k in range(11): c.boule((k + 0.5) * 0.2 * c.mx, 0.12 * c.mz, 4.5, 2)
    return c.fin(ao=(4, 10))


def dome():
    """Un des seize fuseaux de la grande coupole (5,6 × 24 m) : ardoise, côtes et cinq ceintures de plomb festonnées, grande lucarne, œil-de-bœuf."""
    c = Champ('dome', 5.6, 24, 7, ARDOISE); g = c.r.rand(120, 40); j = (c.y / 0.22).astype(int) % 120; i = ((c.x + 0.14 * (j % 2)) / 0.28).astype(int) % 40; c.t *= (0.86 + 0.26 * g[j, i])[..., None]; c.z = -((c.y / 0.22) % 1) * 1.2
    c.t *= (1.0 + 0.4 * np.clip((3.0 - c.y) / 3.0, 0, 1))[..., None]; P = PLOMB * 1.05
    for y in (0.0, 3.1, 7.4, 11.6, 15.6, 19.6, 23.4): c.pan(0, y, 6, y + 0.36, 5, P); c.met((c.y > y - 0.2) & (c.y <= y) & (((c.x / 0.35) % 1 - 0.5) ** 2 < 0.13), 3, P * 0.92)
    larg = 0.44 * (1.0 + 0.55 * (c.y / 24) ** 1.5); d = np.minimum(c.x, 5.6 - c.x); c.met(d < larg, 9, P * 1.06); c.met((d > larg * 0.62) & (d < larg), 6, P * 0.86)
    x = 2.8; m = c.arche(x, 0.95, 4.0, 5.75); c.met(m, 10, P * 1.04); c.pan(x - 1.15, 3.75, x + 1.15, 4.05, 12, P); c.met(c.arche(x, 0.55, 4.25, 5.6), -9, np.array([34, 37, 41.0]))
    for k in range(5): c.pan(x - 0.5, 4.4 + k * 0.34, x + 0.5, 4.52 + k * 0.34, 1, P * 0.62)
    r = c.dist(x, 17.4) / np.where(True, 1.0, 1); c.met(np.hypot(c.x - x, (c.y - 17.4) * 0.8) < 0.8, 10, P * 1.05); c.met(np.hypot(c.x - x, (c.y - 17.4) * 0.8) < 0.45, -8, np.array([36, 39, 43.0])); return c.fin(ao=(4, 12), suie=0.3)


def baie(nom='baie', w=2.6, h=6.6, graine=8):
    """Fenêtre haute cintrée dans son chambranle à clé, appui saillant."""
    c = Champ(nom, w, h, graine); m = w / 2; ys = h - 0.55 - w * 0.36; c.assises(0.4, 0.9, ton=0.03); a = c.arche(m, w * 0.46, 0.3, ys); c.met(a, 7, BLOND * 1.02); c.met(c.arche(m, w * 0.4, 0.3, ys), 3, BLOND * 0.9); c.met(c.arche(m, w * 0.36, 0.3, ys), 6)
    vitrail(c, c.arche(m, w * 0.31, 0.42, ys)); e = c.y > ys; c.t[e & (c.dist(m, ys) > w * 0.2) & (c.z < 0)] *= 0.7; c.pan(0.03, 0.12, w - 0.03, 0.34, 12); c.pan(m - 0.16, ys + w * 0.3, m + 0.16, h - 0.1, 12); return c


def abat(c, m, pas=0.42):
    c.met(m, -8, np.array([40, 38, 35.0])); f = (c.y / pas) % 1; b = m & (f < 0.5); c.met(b, 0, BLOND * 0.72); c.z[b] += (4 * (0.5 - f))[b]; c.t[b] *= (0.75 + 0.6 * f)[b][:, None]


def pignon():
    """Travée de la galerie (3,33 × 5,7 m), l'arc ouvert de 2,3 m laissé noir : claveaux rayonnants à joints creux, piles, rampants à listel."""
    c = Champ('pignon', 3.33, 5.7, 10); c.assises(0.52, 1.4, 1.2, 1.6, 0.03); a = np.arctan2(c.y - 2.55, c.x - 1.665); r = c.dist(1.665, 2.55); v = (r < 1.75) & (c.y > 2.55); c.met(v, 7, BLOND * 1.02)
    k = a / (math.pi / 11); c.t[v] *= (0.9 + 0.2 * c.r.rand(12)[np.clip(k.astype(int), 0, 11)])[v][:, None]; c.met(v & (np.abs(k - np.round(k)) * r * math.pi / 11 < 0.02), 3, BLOND * 0.74); c.pan(0, 2.42, 3.33, 2.58, 9)
    t = c.y - (4.35 + 1.15 * (1 - np.abs(c.x - 1.665) / 1.665)); c.met(t > -0.22, 13, BLOND * 1.04); c.met((t > -0.34) & (t <= -0.22), 3, BLOND * 0.7); c.pan(0, 0, 3.33, 0.35, 9); c.pan(0, 0, 0.06, 4.2, 0, BLOND * 0.66); c.met(c.arche(1.665, 1.15, 0, 2.55), 0, BLOND * 0.3); c.coulures(4.0, 14, 0.2); return c.fin(ao=(6, 14), suie=0.28)


def porte():
    """Portail au fond du porche (3 × 6,5 m) : chambranle, deux vantaux sombres à caissons cloutés."""
    c = Champ('porte', 3.0, 6.5, 11); c.pan(0, 0, 3, 6.5, 6, BLOND * 0.62); c.pan(0, 6.1, 3, 6.5, 14, BLOND * 0.8); c.pan(0.18, 0, 2.82, 5.9, 10, BLOND * 0.72); c.pan(0.36, 0, 2.64, 5.7, 0, np.array([44, 42, 38.0]))
    for s in (0, 1):
        for k in range(4): x0, y0 = 0.44 + 1.1 * s, 0.25 + 1.36 * k; c.pan(x0, y0, x0 + 1.02, y0 + 1.22, 5); c.pan(x0 + 0.12, y0 + 0.12, x0 + 0.9, y0 + 1.1, 1); c.boule((x0 + 0.51) * c.mx, (y0 + 0.61) * c.mz, 8, 1)
    c.pan(1.48, 0, 1.52, 5.7, -5); return c.fin(ao=(4, 10), suie=0.15)


def bronze():
    """Porte de l'enclos (2,2 × 4,6 m) : deux vantaux de bronze presque noir, imposte à jours, une couronne par vantail."""
    c = Champ('bronze', 2.2, 4.6, 12, BRONZE)
    for s in (0, 1):
        x0 = 0.08 + 1.06 * s; c.pan(x0, 0.05, x0 + 0.98, 4.55, 5); c.pan(x0 + 0.1, 1.5, x0 + 0.88, 4.4, 1); c.pan(x0 + 0.1, 0.2, x0 + 0.88, 1.3, 1)
        for k in range(8): c.pan(x0 + 0.1, 1.75 + 0.36 * k, x0 + 0.88, 1.8 + 0.36 * k, 5, BRONZE * 1.4)
        for k in range(3): c.pan(x0 + 0.27 + 0.2 * k, 1.5, x0 + 0.31 + 0.2 * k, 4.4, 5, BRONZE * 1.4)
        c.met(np.abs(c.dist(x0 + 0.49, 0.75) - 0.27) < 0.08, 8, BRONZE * 1.7)
    return c.fin(ao=(4, 9), suie=0.1)


def guirlande(c, x, y, r, n=22, g=3.4):
    for k in range(n):
        a = 2 * math.pi * k / n
        for q in range(3): c.boule((x + r * math.cos(a)) * c.mx + 3 * math.cos(q * 2.1 + k), (y + r * math.sin(a)) * c.mz + 3 * math.sin(q * 2.1 + k), g, 7)


def couronne():
    """Tympan d'un fronton (10 × 2,2 m) : couronne de feuillage aux rubans, palmes couchées."""
    c = Champ('couronne', 10, 2.2, 13); c.t *= 0.88; guirlande(c, 5, 0.95, 0.62, 26, 4)
    for q in range(3): c.met(np.abs(c.dist(5, 0.95) - 0.12 - 0.1 * q) < 0.03, 5)
    for s in (-1, 1):
        for k in range(30): t = k / 29; x, y = 5 + s * (0.7 + 2.6 * t), 0.75 - 0.4 * t + 0.16 * math.sin(6 * t); c.boudin((x * c.mx, y * c.mz), ((x + s * 0.12) * c.mx, (y + (0.3 if k % 2 else -0.24) * (1 - 0.6 * t)) * c.mz), 3, 1.5, 4)
    return c.fin(ao=(4, 10))


def panneau():
    """Table à queues-d'aronde (7 × 1,75 m) aux lignes neutres, ni lettres ni mots, rosaces aux bouts."""
    c = Champ('panneau', 7, 1.75, 14); m = (c.x > 0.15) & (c.x < 6.85) & (c.y > 0.12) & (c.y < 1.63); c.met(m, 8); c.met((c.x > 0.25) & (c.x < 6.75) & (c.y > 0.22) & (c.y < 1.53), 1); c.pan(0.95, 0.22, 6.05, 1.53, 4)
    for k in range(4):
        x, y = 1.2, 1.28 - 0.29 * k
        while x < 5.7: w = 0.05 + 0.05 * c.r.rand(); c.pan(x, y, x + w, y + 0.11, 2.5, BLOND * 0.84); x += w + (0.16 if c.r.rand() < 0.2 else 0.045)
    for x in (0.6, 6.4): guirlande(c, x, 0.87, 0.2, 10, 3); c.boule(x * c.mx, 0.87 * c.mz, 5, 6)
    return c.fin(ao=(4, 10))


def archivolte():
    """Le grand arc déroulé (4,4 m de long, 1,65 m de large, l'intérieur en bas) : caissons à rosettes, torsade, palmettes en éventail."""
    c = Champ('archivolte', 4.4, 1.65, 15); c.moulures(((0, 0.08, 8), (0.08, 0.6, -2), (0.6, 0.68, 6), (0.68, 0.92, 1), (0.92, 1.0, 6), (1.0, 1.5, 0), (1.5, 1.65, 10))); c.t[c.y < 0.6] *= 0.6; c.t[(c.y >= 0.6) & (c.y < 1.0)] *= 0.85
    for k in range(8): x = (k + 0.5) * 0.55; c.pan(x - 0.27, 0.08, x - 0.21, 0.6, 7, BLOND * 0.8); [c.boule((x + 0.1 * math.cos(q * 1.26)) * c.mx, (0.34 + 0.1 * math.sin(q * 1.26)) * c.mz, 3.6, 2) for q in range(5)]
    for k in range(20): x = k * 0.22; c.boudin((x * c.mx, 0.7 * c.mz), ((x + 0.2) * c.mx, 0.9 * c.mz), 4.5, 4.5, 3)
    for k in range(8):
        x = (k + 0.5) * 0.55; c.met(np.abs(c.dist(x, 1.02) - 0.26) < 0.025, 7)
        for q in range(7): an = math.pi * (q + 0.5) / 7; c.boudin((x * c.mx, 1.04 * c.mz), ((x + 0.22 * math.cos(an)) * c.mx, (1.04 + 0.38 * math.sin(an)) * c.mz), 1.5, 3.2, 3)
    return c.fin(ao=(4, 10))


def lanterne():
    """Fonte rouge de la lanterne (2,4 × 2,4 m) : arcs tréflés à jour, galerie, garde-corps."""
    c = Champ('lanterne', 2.4, 2.4, 16, ROUGE); trou = np.array([40, 22, 22.0])
    for k in range(4): x = (k + 0.5) * 0.6; c.met(c.arche(x, 0.2, 0.05, 0.5), -8, trou); c.met(c.arche(x, 0.22, 1.0, 1.9), -8, trou); c.boudin(((x - 0.3) * c.mx, 0), ((x - 0.3) * c.mx, 2.4 * c.mz), 3.5, 3.5, 5); c.met(np.abs(c.dist(x, 2.02) - 0.13) < 0.04, 8)
    for y in (0.0, 0.78, 0.95, 2.28): c.pan(0, y, 2.4, y + 0.1, 11)
    return c.fin(ao=(4, 10), suie=0.15)


def sablier():
    """Cylindre d'about des galeries (1,2 m) : sablier entre deux ailes, dans une bordure ronde."""
    c = Champ('sablier', 1.2, 1.2, 17); r = c.dist(0.6, 0.6); c.met(r < 0.6, 10); c.met(r < 0.49, 0, BLOND * 0.8); [c.boudin((0.6 * c.mx, (0.6 + s * 0.3) * c.mz), (0.6 * c.mx, 0.6 * c.mz), 14, 4, 6) for s in (-1, 1)]
    for s in (-1, 1):
        for q in range(5): c.boudin(((0.6 + s * 0.16) * c.mx, 0.72 * c.mz), ((0.6 + s * (0.4 - 0.03 * q)) * c.mx, (0.86 - 0.13 * q) * c.mz), 6, 4, 4)
    for y in (0.27, 0.93): c.pan(0.42, y - 0.03, 0.78, y + 0.03, 14)
    return c.fin(ao=(5, 12))


def stele():
    """Stèle ronde (1,3 × 1,42 m) : couronne à rubans, face nue."""
    c = Champ('stele', 1.3, 1.42, 18); c.t *= 0.6; c.met(c.arche(0.65, 0.62, 0, 0.78), 9, BLOND); c.met(c.arche(0.65, 0.5, 0.1, 0.78), 4, BLOND * 0.96); guirlande(c, 0.65, 0.86, 0.24, 16, 4)
    for s in (-1, 1): [c.boudin(((0.65 + s * (0.1 + 0.09 * k)) * c.mx, 0.56 * c.mz), ((0.65 + s * (0.17 + 0.09 * k)) * c.mx, (0.5 - 0.05 * (k % 2)) * c.mz), 4, 3, 4) for k in range(4)]
    return c.fin(ao=(5, 12), suie=0.35)


def plomb():
    """Fuseau d'une petite coupole de plomb et d'ardoise : côtes aux bords, œil-de-bœuf."""
    c = Champ('plomb', 2.7, 5, 19, ARDOISE); d = np.minimum(c.x, 2.7 - c.x); c.t *= (0.88 + 0.24 * c.r.rand(24, 1)[(c.y / 0.22).astype(int) % 24, 0])[..., None]; c.met(d < 0.26, 8, PLOMB); c.pan(0, 0, 2.7, 0.3, 7, PLOMB); c.met(c.dist(1.35, 2.0) < 0.5, 9, PLOMB); c.met(c.dist(1.35, 2.0) < 0.27, -6, np.array([36, 39, 43.0])); return c.fin(ao=(4, 10), suie=0.3)


def cuivre():
    """Cuivre verdi à joints debout, coulures plus claires."""
    c = Champ('cuivre', 3, 3, 20, CUIVRE); f = (c.x / 0.75) % 1; c.met((f < 0.07) | (f > 0.95), 5); c.coulures(3.0, 20, -0.14); c.coulures(3.0, 14, 0.18); return c.fin(ao=(4,), suie=0.2)


def ardoise():
    c = Champ('ardoise', 3, 2, 21, ARDOISE * 1.05); j = (c.y / 0.2).astype(int); i = ((c.x + 0.12 * (j % 2)) / 0.25).astype(int); c.t *= (0.86 + 0.28 * c.r.rand(16, 20)[j % 16, i % 20])[..., None]; c.z = -((c.y / 0.2) % 1) * 2; return c.fin(ao=(3,), suie=0.2)


def marche():
    c = Champ('marche', 3, 2, 22); c.assises(0.66, 1.5, 1.0, 1.0, 0.03); return c.fin(ao=(4,), suie=0.25)


def mosaique():
    """Les trois peintures du porche : deux ronds et une lunette, figures neutres sur fond d'or, dans la pierre sombre."""
    c = Champ('mosaique', 9, 3, 23, BLOND * 0.5)
    for x, m in ((1.5, c.dist(1.5, 1.4) < 0.95), (4.5, (c.dist(4.5, 0.55) < 1.45) & (c.y > 0.55)), (7.5, c.dist(7.5, 1.4) < 0.95)):
        c.met(m, 0, np.array([118, 94, 58.0]))
        for q, (dx, h, k) in enumerate(((0, 1.35, (98, 58, 50)), (-0.55, 1.0, (66, 74, 90)), (0.55, 1.0, (80, 86, 66)))): f = m & (np.abs(c.x - x - dx) < 0.24 * (1 - 0.3 * (c.y - 0.5) / h)) & (c.y < 0.55 + h * 0.8); c.met(f, 0, np.array(k, float)); c.met(m & (c.dist(x + dx, 0.55 + h * 0.86) < 0.13), 0, np.array([150, 122, 98.0]))
    c.t *= (0.9 + 0.2 * c.r.rand(c.h // 3 + 1, c.l // 3 + 1)[(c.Y // 3).astype(int), (c.X // 3).astype(int)])[..., None]; return c.fin(ao=(5,), force=0.3, suie=0.2)


def chapiteau():
    im = U.chapiteau(); return im.crop((0, 0, im.width // 2, im.height)).resize(ZONES['chapiteau'][2:], Image.LANCZOS)


def bete():
    """Une bête ailée assise sur sa console, de face, devant le mur losangé (1 × 2,2 m)."""
    c = Champ('bete', 1.1, 2.2, 24); X, Y = c.mx, c.mz; c.t *= 0.55; c.pan(0.2, 0.42, 0.9, 0.58, 12, BLOND); c.pan(0.26, 0.0, 0.84, 0.42, 9, BLOND * 0.9); z0 = c.z.copy()
    c.boudin((0.55 * X, 0.72 * Y), (0.55 * X, 1.4 * Y), 0.2 * X, 0.17 * X, 8, 0.2, 0.5)
    for q in range(9): a = q * 0.7 - 0.9; c.boudin((0.55 * X, 1.66 * Y), ((0.55 + 0.19 * math.cos(a)) * X, (1.66 + 0.19 * math.sin(a)) * Y), 7, 5, 14)      # crinière
    c.boule(0.55 * X, 1.68 * Y, 0.12 * X, 20, 0.14 * X); c.boule(0.55 * X, 1.61 * Y, 0.06 * X, 30)
    for s in (-1, 1):
        c.boudin(((0.55 + s * 0.1) * X, 0.62 * Y), ((0.55 + s * 0.11) * X, 1.25 * Y), 0.055 * X, 0.075 * X, 20); c.boule((0.55 + s * 0.12) * X, 0.63 * Y, 0.075 * X, 22); c.boule((0.55 + s * 0.24) * X, 0.75 * Y, 0.12 * X, 6, 0.17 * X)
        for q in range(6): c.boudin(((0.55 + s * 0.17) * X, (1.4 - 0.05 * q) * Y), ((0.55 + s * (0.44 - 0.035 * q)) * X, (2.0 - 0.2 * q) * Y), 0.05 * X, 0.03 * X, 9 - q)
    c.met(c.z > z0 + 2, None, BLOND); return c.fin(ao=(5, 14))


def soupirail():
    """Soubassement (3,9 × 3,5 m) : baie cintrée basse à barreaux, plinthe et bandeau."""
    c = Champ('soupirail', 3.9, 3.5, 25); c.assises(0.5, 1.2, ton=0.04); c.met(c.arche(1.95, 1.2, 0.9, 1.75), 5); vitrail(c, c.arche(1.95, 0.95, 1.0, 1.75), 0.24, 0.2); c.moulures(((0, 0.6, 7), (3.25, 3.5, 10), (3.1, 3.25, 5))); c.coulures(3.1, 12, 0.35); return c.fin(ao=(5, 14), suie=0.35)


def tambour():
    """Un des seize pans du tambour (6,05 × 12,5 m) : grande baie cintrée vitrée entre deux pilastres jumelés, entablement ressauté, attique."""
    c = Champ('tambour', 6.05, 12.5, 26); c.assises(0.5, 1.2, ton=0.035); m = 3.02; c.met(c.arche(m, 1.75, 1.0, 6.4), 6, BLOND * 1.03); c.met(c.arche(m, 1.5, 1.0, 6.4), 2, BLOND * 0.85); vitrail(c, c.arche(m, 1.3, 1.2, 6.4), 0.42)
    for x in (0.42, 5.63): c.pan(x - 0.4, 0.9, x + 0.4, 9.2, 9, BLOND * 1.03); c.pan(x - 0.26, 1.5, x + 0.26, 8.0, 6); c.pan(x - 0.46, 8.4, x + 0.46, 9.2, 13); c.pan(x - 0.42, 0.9, x + 0.42, 1.4, 12)
    c.moulures(((0, 0.7, 8), (0.7, 0.9, 12), (9.2, 9.6, 4), (9.6, 10.0, 8), (10.0, 10.35, 15), (10.35, 11.9, 3), (11.9, 12.5, 11))); c.t[(c.y > 9.2) & (c.y < 10.0)] *= 0.78; [c.pan(k * 0.5 + 0.14, 9.62, k * 0.5 + 0.38, 10.0, 11, BLOND) for k in range(12)]; c.pan(1.3, 10.65, 4.75, 11.65, 0, BLOND * 0.85); return c.fin(ao=(5, 16), suie=0.28)


def tour():
    """Étage bas d'une tourelle (3,4 × 13 m) : baie étroite, chaînes d'angle, corniche."""
    c = Champ('tour', 3.4, 13, 27); c.assises(0.5, 1.1, ton=0.035); d = np.minimum(c.x, 3.4 - c.x); c.met(d < 0.42, 6, BLOND * 1.03); c.met(c.arche(1.7, 0.95, 2.2, 8.2), 6); vitrail(c, c.arche(1.7, 0.66, 2.4, 8.2), 0.33); c.moulures(((0, 0.5, 9), (0.5, 0.8, 5), (10.9, 11.3, 5), (11.3, 11.9, 2), (11.9, 12.3, 8), (12.3, 13, 13))); [c.pan(k * 0.42 + 0.1, 11.4, k * 0.42 + 0.3, 11.95, 9, BLOND) for k in range(8)]; c.t[(c.y > 11.3) & (c.y < 11.9)] *= 0.72; c.coulures(10.9, 12, 0.25); return c.fin(ao=(5, 15), suie=0.28)


def cloche():
    """Étage des cloches (2,7 × 10 m) : abat-son hauts entre colonnes d'angle, corniche, attique."""
    c = Champ('cloche', 2.7, 10, 28); c.assises(0.5, 1.1, ton=0.03); c.met(c.arche(1.35, 0.92, 1.1, 6.3), 5); abat(c, c.arche(1.35, 0.66, 1.2, 6.3), 0.5)
    for x in (0.2, 2.5): c.boudin((x * c.mx, 1.2 * c.mz), (x * c.mx, 7.2 * c.mz), 8, 7, 6); c.pan(x - 0.3, 7.2, x + 0.3, 7.8, 13); c.pan(x - 0.3, 0.8, x + 0.3, 1.2, 12)
    c.moulures(((0, 0.5, 11), (0.5, 0.8, 6), (7.8, 8.2, 6), (8.2, 8.6, 14), (8.6, 9.6, 3), (9.6, 10, 12))); return c.fin(ao=(5, 15), suie=0.25)


def metope():
    """Frise de la chapelle (3 × 1,05 m) : couronnes entre des filets, corniche."""
    c = Champ('metope', 3, 1.05, 29); c.t *= 0.88; c.moulures(((0, 0.12, 6), (0.82, 0.92, 7), (0.92, 1.05, 13)))
    for k in range(4): x = (k + 0.5) * 0.75; guirlande(c, x, 0.47, 0.18, 10, 2.6); [c.pan(x - 0.375 + 0.05 * q, 0.12, x - 0.355 + 0.05 * q, 0.82, 4) for q in range(-1, 3)]
    return c.fin(ao=(4, 9))


def quadrilobe():
    c = Champ('quadrilobe', 2, 2, 30); c.assises(0.5, 1.2); d = np.minimum.reduce([c.dist(1 + 0.42 * a, 1 + 0.42 * b) - 0.38 for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))] + [np.maximum(np.abs(c.x - 1), np.abs(c.y - 1)) - 0.42]); c.met(np.abs(d) < 0.06, 8); c.met(d < -0.06, 1, BLOND * 0.86); [c.boule((1 + 0.2 * math.cos(q)) * c.mx, (1 + 0.2 * math.sin(q)) * c.mz, 4, 3) for q in np.arange(0, 6.2, 0.78)]; return c.fin(ao=(4, 10))


def palmette():
    """Acrotère : palmette sur sa volute, sur fond de pierre."""
    c = Champ('palmette', 1.2, 1.5, 31); c.t *= 0.8; [c.boudin((0.6 * c.mx, 0.25 * c.mz), ((0.6 + 0.5 * math.cos(a)) * c.mx, (0.35 + 1.0 * math.sin(a)) * c.mz), 4, 8, 4) for a in np.linspace(0.25, math.pi - 0.25, 9)]; c.pan(0, 0, 1.2, 0.2, 10); return c.fin(ao=(5, 12))


def voute():
    """Pierre à l'ombre d'une galerie ou d'un porche : presque noire vers le haut."""
    c = Champ('voute', 3, 4, 32); c.assises(0.5, 1.2); c.t *= (0.42 - 0.05 * c.y)[..., None] * np.array([0.94, 0.97, 1.0]); return c.fin(ao=(6,))


def sous():
    """Sous-face d'une corniche, d'une voûte : bleutée ici, le renvoi chaud du matériau et le reflet du sol la doreraient."""
    c = Champ('sous', 3, 3, 36); c.assises(0.75, 1.5); c.t *= 0.42 * np.array([0.72, 0.87, 1.08]); return c.fin(ao=(6,))


def demi():
    """Mur au fond d'un portique : la même pierre dans l'ombre, plus noire en haut."""
    c = Champ('demi', 4, 6.2, 34); c.assises(0.5, 1.2); c.t *= (0.66 - 0.05 * c.y)[..., None] * np.array([0.92, 0.97, 1.04]); return c.fin(ao=(6,))


def fut():
    """Le tour d'une colonne lisse : la face claire à u = 0,75 (devant), les flancs et le dos noircis ; joints de tambour."""
    c = Champ('fut', 1, 5.7, 35); k = 0.72 + 0.34 * np.cos((c.x - 0.72) * 2 * math.pi); c.t *= np.clip(k, 0.5, 1.05)[..., None]
    for y in (1.0, 2.1, 3.3, 4.4): c.pan(0, y, 1, y + 0.05, -1)
    return c.fin(ao=(5,), suie=0.2)


def uni(nom, c, grain=0.1):
    q = Champ(nom, 1, 1, 33, c); return q.fin(suie=grain, force=0.2, ao=(4,))


def atlas():
    im = Image.new('RGB', (L, H)); fab = {n: globals()[n] for n in ZONES if n in globals() and callable(globals()[n])}
    fab.update(baie=lambda: baie().fin(ao=(5, 15), suie=0.25), rouge=lambda: uni('rouge', ROUGE), noir=lambda: uni('noir', np.array([26, 25, 24.0])))
    fab['or'] = lambda: uni('or', OR)
    CE.coller(im, HM)
    for n, z in ZONES.items():
        if n in CE.TAILLES: continue
        i = fab[n](); assert i.size == z[2:], n; im.paste(i, z[:2])
    return np.ascontiguousarray(np.asarray(im)[::-1])


def textures():
    from zones_outils import webp
    return [dict(nom='monuments', l=L, h=H, c=0, data=webp(atlas(), 82), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='monuments-m', l=2, h=2, c=4, data=bytes((0, 235, 0, 255)) * 4, rep=1, aniso=1)]


def mats():
    """Deux lumières du mur vitré de la place, comme l'église de la rue Royale : au soleil, et dos au soleil avec le renvoi chaud."""
    from facades import RENVOI
    t = {'map': 'monuments', 'roughnessMap': 'monuments-m', 'metalnessMap': 'monuments-m'}
    return [dict(nom='z-monument', base='t38-vitres', tex=t, coul=[1.16, 1.14, 1.1]), dict(nom='z-monument-dos', base='t38-vitres', tex=t, coul=list(RENVOI))]
