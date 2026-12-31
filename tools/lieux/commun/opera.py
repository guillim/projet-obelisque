"""Arrière de l'Opéra (T452) : le pavillon de l'administration autour de sa cour, le portail, la cage de scène et son pignon. Cotes prises sur
l'élévation gravée de Garnier (1880, domaine public), contrôlées sur des photos libres : docs/details-haussmann.md, « Opera, rear ».
On ne s'en approche pas à moins de 30 m : la silhouette est en volumes, le reste est sculpté dans un atlas (`Relief` : un champ de hauteurs
en mètres, éclairé une fois). Repère : x vers la droite de qui regarde la façade, y vers le dedans, l'origine au milieu du fond de la cour."""
import math

import numpy as np
from PIL import Image, ImageDraw

from repere import Repere
from zones_outils import VERS_SOLEIL, bande, webp

W, H, SUR = 512, 640, 3
ZC, ZT = 24.7, 25.6                                                             # corniche et chéneau de l'administration
# nom : (x, y du haut, largeur, hauteur en texels, largeur, hauteur en mètres, pied en mètres)
CARREAUX = {
    'pignon': (0, 0, 320, 304, 28.8, 28.4, 29.6), 'lyre': (272, 0, 48, 98, 3.6, 7.2, 0), 'obelisque': (232, 0, 38, 78, 2.6, 6.4, 0),
    'baie0': (0, 304, 50, 336, 3.7, 24.0, 0), 'baie1': (50, 304, 50, 336, 3.7, 24.0, 0), 'baie2': (100, 304, 50, 336, 3.7, 24.0, 0), 'chaine': (150, 304, 24, 336, 1.7, 24.0, 0),
    'ordre0': (174, 304, 46, 336, 3.4, 24.0, 0), 'ordre1': (220, 304, 46, 336, 3.4, 24.0, 0), 'mur': (266, 304, 54, 336, 4.0, 24.0, 0),
    'portail': (320, 0, 192, 232, 10.2, 12.4, 0), 'corniche': (320, 232, 192, 42, 8.0, 1.75, 0), 'cheneau': (320, 274, 192, 24, 8.0, 0.95, 0), 'rampant': (320, 298, 192, 30, 9.0, 1.4, 0),
    'souche': (320, 328, 96, 48, 4.2, 2.2, 0), 'zinc': (416, 328, 96, 48, 6.0, 3.0, 0), 'trophee': (320, 376, 64, 112, 3.6, 6.4, 0), 'pilier': (384, 376, 40, 144, 1.3, 4.7, 0), 'fer': (424, 376, 24, 24, 1, 1, 0),
    'muret': (320, 520, 192, 60, 11.0, 3.4, 0), 'dome': (448, 376, 64, 144, 6.0, 12.0, 0)}
PIERRE, CLAIR, GRIS = (200, 187, 160), (203, 191, 166), (146, 136, 119)          # sept. et mars, photos au soleil et par temps gris : beige doré, portail patiné
VERRE, BOIS, SPANDREL, ZINC, VERDI, OR = (44, 47, 50), (82, 56, 42), (40, 42, 44), (122, 132, 140), (62, 80, 78), (196, 152, 70)


class Relief:
    """Un carreau : hauteurs `h` (m, positif en avant), couleur `c`, part de verre `m`. Tout se dessine en mètres."""
    LUM = (0.42, 0.68, 0.60)                                                    # vers la lumière : de la droite et d'en haut, comme le soleil du jeu rase ce mur

    def __init__(self, nom, fond=PIERRE, lum=None):
        x, y, w, h, self.L, self.Z, self.z0 = CARREAUX[nom]; self.nom, self.w, self.hh = nom, w * SUR, h * SUR; self.kx, self.kz = self.w / self.L, self.hh / self.Z; self.lum = lum or self.LUM
        self.h = np.zeros((self.hh, self.w)); self.c = np.ones((self.hh, self.w, 3)) * np.array(fond, float); self.m = np.zeros((self.hh, self.w)); self.r = np.random.RandomState(sum(map(ord, nom)))
        self.X = (np.arange(self.w) + 0.5) / self.kx; self.Y = self.z0 + self.Z - (np.arange(self.hh) + 0.5) / self.kz; self.X2, self.Y2 = np.meshgrid(self.X, self.Y)

    def _pose(self, q, h, c, m, plus):
        if plus: self.h[q] += h[q] if isinstance(h, np.ndarray) else h
        elif h is not None: self.h[q] = h[q] if isinstance(h, np.ndarray) else h
        if c is not None: self.c[q] = c
        if m is not None: self.m[q] = m

    def r_(self, x0, z0, x1, z1, h=None, c=None, m=None, plus=False):
        self._pose((self.X2 >= x0) & (self.X2 < x1) & (self.Y2 >= z0) & (self.Y2 < z1), h, c, m, plus)

    def poly(self, P, h=None, c=None, m=None, plus=False):
        im = Image.new('1', (self.w, self.hh)); ImageDraw.Draw(im).polygon([(x * self.kx, (self.z0 + self.Z - z) * self.kz) for x, z in P], fill=1); self._pose(np.asarray(im), h, c, m, plus)

    def bosse(self, x, z, rx, rz, h, c=None, rot=0.0, plus=True):
        """Demi-ellipsoïde de saillie `h`."""
        k = max(abs(rx), abs(rz)); o = np.s_[bande(self.Y, z - k, z + k), bande(self.X, x - k, x + k)]; H = self.h[o]      # T720 : la fenêtre qui contient l'ellipse, tournée ou non
        a, b = self.X2[o] - x, self.Y2[o] - z; u, v = (a * math.cos(rot) + b * math.sin(rot)) / rx, (b * math.cos(rot) - a * math.sin(rot)) / rz; d = 1 - u * u - v * v; q = d > 0; f = h * np.sqrt(np.clip(d, 0, 1))
        if plus: H[q] += f[q]
        else: H[q] = np.maximum(H[q], f[q])
        if c is not None: self.c[o][q] = c

    def anneau(self, x, z, r0, r1, h, c=None):
        d = np.hypot(self.X2 - x, self.Y2 - z); self._pose((d >= r0) & (d < r1), h, c, None, True)

    def filet(self, z, h, e, x0=0.0, x1=None):
        """Moulure horizontale : `h` haut, `e` de saillie, arrondie."""
        x1 = self.L if x1 is None else x1; q = (self.X2 >= x0) & (self.X2 < x1) & (self.Y2 >= z) & (self.Y2 < z + h); self.h[q] += (e * np.sqrt(np.clip(1 - ((self.Y2 - z - h * 0.6) / (h * 0.75)) ** 2, 0, 1)))[q]

    def pierres(self, assise=0.55, long=1.3, ton=0.05, x0=0.0, x1=None, z0=-1.0, z1=99.0, creux=0.008):
        """Assises : ton et joint propres à chaque bloc."""
        x1 = self.L if x1 is None else x1; k = np.floor((self.Y2 - self.z0) / assise).astype(int); u = self.X2 / long + (k % 2) * 0.5; j = np.floor(u).astype(int); T = 1 + ton * self.r.randn(400, 400).clip(-2, 2); q = (self.X2 >= x0) & (self.X2 < x1) & (self.Y2 >= z0) & (self.Y2 < z1)
        self.c[q] *= T[k % 400, j % 400][q][:, None]; joint = (((self.Y2 - self.z0) % assise < 0.035) | ((u - j) * long < 0.03)) & q; self.h[joint] -= creux; self.c[joint] *= 0.9

    def refends(self, x0, x1, z0, z1, pas=0.62, e=0.07):
        """Chaîne à bossages alternés, joints creux."""
        k = np.floor((self.Y2 - z0) / pas).astype(int); f = (self.Y2 - z0) / pas - k; q = (self.X2 >= x0) & (self.X2 < x1) & (self.Y2 >= z0) & (self.Y2 < z1); court = (k % 2 == 1) & ((self.X2 < x0 + 0.14) | (self.X2 > x1 - 0.14))
        self.h[q & (f > 0.2) & ~court] += e

    def fenetre(self, x0, z0, x1, z1, creux=0.45, volet=False, ton=0):
        """Baie rectangulaire : tableau creux, menuiserie brun rouge, vitres sombres au reflet de ciel."""
        self.r_(x0, z0, x1, z1, -creux, BOIS); m = (x0 + x1) / 2; n = max(1, round((z1 - z0) / 1.5))
        for a, b in ((x0 + 0.09, m - 0.05), (m + 0.05, x1 - 0.09)):
            for i in range(n):
                u, v = z0 + 0.1 + (z1 - z0 - 0.12) * i / n, z0 + 0.02 + (z1 - z0 - 0.12) * (i + 1) / n; k = (i + 0.5) / n; c = [v_ * (0.75 + 0.75 * k) + (120, 126, 130)[j] * 0.42 * k * k * (1 + 0.4 * ton) for j, v_ in enumerate(VERRE)]
                self.r_(a, u, b, v, -creux - 0.04, c, 1.0)
        if volet: self.r_(x0 + 0.09, z0 + 0.1, x1 - 0.09, z0 + (z1 - z0) * 0.42, None, (150, 146, 134))

    def rendre(self):
        """Lumière rasante, ombre portée du relief sur lui-même, creux assombris ; rendu relatif au mur plat, que le jeu éclaire."""
        pas = self.L / self.w; h = self.h; lx, lz, ln = self.lum; gz, gx = np.gradient(h, pas); N = np.stack([-gx, gz, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); d = np.clip(N @ np.array([lx, lz, ln]), 0, 1.0) / ln
        vis = np.ones_like(h); P = np.pad(h, 90, mode='edge')
        for s in range(1, 60, 2):
            dx, dz = int(round(s * lx)), int(round(s * lz)); Q = P[90 - dz:90 - dz + self.hh, 90 + dx:90 + dx + self.w]; vis = np.minimum(vis, np.clip(1 - (Q - h - s * pas * ln) / (0.02 + 0.035 * s * pas), 0, 1))
        def flou(a, n):
            for ax in (0, 1): b = np.pad(a, [(n, n) if i == ax else (0, 0) for i in (0, 1)], mode='edge'); s = np.cumsum(b, ax); s = np.concatenate([np.zeros_like(np.take(s, [0], ax)), s], ax); L = a.shape[ax]; a = (np.take(s, range(2 * n + 1, 2 * n + 1 + L), ax) - np.take(s, range(L), ax)) / (2 * n + 1)
            return a
        ao = np.ones_like(h)
        for n in (4, 12, 30): ao *= np.clip(1 - 1.0 * (flou(flou(h, n), n) - h) / (2.2 * n * pas), 0.45, 1.02)
        lum = (0.58 + 0.42 * d * vis) * ao ** 0.75; c = self.c * np.clip(lum, 0.12, 1.3)[..., None]; t = flou(flou(self.r.randn(*h.shape), 14), 14); b = flou(flou(self.r.randn(1, self.w) * np.ones_like(h), 2), 2); c *= (1 + 0.018 * self.r.randn(*h.shape) + 0.045 * t / (t.std() + 1e-9) + 0.03 * (b - b.mean()) / (b.std() + 1e-9))[..., None]      # patine en nappes et coulures
        v = self.m > 0.5; c[v] = (self.c * (0.55 + 0.45 * ao * (0.4 + 0.6 * vis))[..., None])[v]                                 # le verre ne prend que l'ombre du tableau
        g = lambda a: a.reshape(self.hh // SUR, SUR, self.w // SUR, SUR, -1).mean((1, 3)); return np.sqrt(g(np.clip(c, 0, 255) ** 2)), g(self.m[..., None])


# ------------------------------------------------------------------ carreaux

def _murs(R, basse=True):
    """Ce que toutes les travées partagent : soubassement, bandeaux, grecque, assises."""
    R.pierres(0.6, 1.25, 0.045); R.c *= (1 - 0.10 * np.clip((R.Y2 - 21.5) / 3, 0, 1) - 0.12 * np.clip((1.4 - R.Y2) / 1.4, 0, 1))[..., None]
    if basse:
        R.r_(0, 0, R.L, 2.8, 0.16); [R.r_(0, z, R.L, z + 0.07, 0.06) for z in (0.7, 1.4, 2.1)]; R.filet(2.75, 0.34, 0.2)
    R.filet(10.5, 0.75, 0.28); R.filet(11.35, 0.25, 0.12); R.filet(17.75, 0.18, 0.1); R.filet(19.0, 0.2, 0.12); R.filet(22.2, 0.16, 0.08)


def _grecque(R, x0, x1):
    for k in range(int((x1 - x0) / 0.62)): x = x0 + 0.05 + k * 0.62; [R.r_(x + a, 18.05 + b, x + c, 18.05 + d, 0.07) for a, b, c, d in ((0, 0, 0.1, 0.8), (0, 0.7, 0.45, 0.8), (0.36, 0.25, 0.45, 0.8), (0.18, 0.25, 0.45, 0.35), (0, 0, 0.62, 0.1))]


def _baie(nom, g):
    """Travée courante : porte ou soupirail, fenêtre à crossettes, mezzanine, grande baie à allège de fonte et balustres, carrée, jour de frise."""
    R = Relief(nom); _murs(R); m = R.L / 2; c = CLAIR; _grecque(R, 0.1, R.L - 0.1)
    R.fenetre(m - 0.55, 1.0, m + 0.55, 2.15, 0.4)
    for l, a, b, e, v in ((0.74, 3.75, 7.35, 0.13, g == 1), (0.7, 8.15, 9.95, 0.1, False), (0.68, 19.6, 21.5, 0.1, g == 2)):
        R.r_(m - l - 0.26, a - 0.1, m + l + 0.26, b + 0.28, e, c); R.r_(m - l - 0.4, b, m + l + 0.4, b + 0.28, e, c); R.fenetre(m - l, a, m + l, b, 0.45, v, g)
        R.r_(m - l - 0.5, a - 0.32, m + l + 0.5, a - 0.06, 0.26, c); [R.bosse(m + s * (l + 0.3), a - 0.45, 0.16, 0.24, 0.25, c) for s in (-1, 1)]
    R.r_(m - 1.45, 7.75, m + 1.45, 7.95, 0.3, c); R.r_(m - 1.4, 10.05, m + 1.4, 10.4, 0.24, c)
    R.r_(m - 1.02, 11.7, m + 1.02, 17.75, 0.12, c); R.r_(m - 1.25, 17.45, m + 1.25, 17.78, 0.34, c); [R.bosse(m + s * 1.08, 17.1, 0.15, 0.36, 0.3, c) for s in (-1, 1)]; R.fenetre(m - 0.74, 12.55, m + 0.74, 17.35, 0.5, g == 2, g)
    R.r_(m - 0.74, 15.0, m + 0.74, 15.75, -0.36, SPANDREL, 0.0); [R.bosse(m - 0.56 + k * 0.28, 15.38, 0.1, 0.22, 0.06, (72, 72, 70)) for k in range(5)]
    R.r_(m - 0.9, 11.65, m + 0.9, 12.6, -0.1, OMBRE_B); [R.bosse(m - 0.75 + k * 0.25, 12.05, 0.1, 0.42, 0.24, c) for k in range(7)]; R.r_(m - 1.1, 12.5, m + 1.1, 12.68, 0.26, c); R.r_(m - 1.1, 11.6, m + 1.1, 11.74, 0.22, c)
    R.r_(m - 0.85, 22.55, m + 0.85, 23.25, -0.4, (34, 32, 30)); R.r_(m - 0.95, 23.25, m + 0.95, 23.4, 0.1); R.r_(m - 0.95, 22.4, m + 0.95, 22.54, 0.14, c); [R.bosse(m + s * 1.3, 22.9, 0.17, 0.34, 0.2, c) for s in (-1, 1)]
    return R


OMBRE_B = (120, 110, 92)


def _ordre(nom, g):
    """Travée des pans coupés : la baie plus serrée entre deux pilastres engagés à chapiteau, à chaque étage."""
    R = Relief(nom); _murs(R); m = R.L / 2; c = CLAIR; _grecque(R, 0.2, R.L - 0.2)
    for l, a, b in ((0.62, 3.75, 7.35), (0.58, 8.15, 9.95), (0.62, 12.4, 17.2), (0.58, 19.6, 21.5)): R.r_(m - l - 0.24, a - 0.1, m + l + 0.24, b + 0.24, 0.12, c); R.fenetre(m - l, a, m + l, b, 0.5, g and a in (3.75, 19.6), g); R.r_(m - l - 0.35, a - 0.28, m + l + 0.35, a - 0.04, 0.24, c)
    R.r_(m - 0.62, 14.85, m + 0.62, 15.55, -0.4, SPANDREL, 0.0); R.fenetre(m - 0.45, 0.9, m + 0.45, 2.1, 0.4)
    R.poly([(m - 1.05, 17.5), (m + 1.05, 17.5), (m, 18.1)], 0.34, c)
    for x in (0.28, R.L - 0.28):
        for a, b, e in ((3.1, 7.6, 0.3), (8.0, 10.4, 0.22), (11.7, 17.6, 0.36), (19.3, 22.1, 0.22)):
            d = np.clip(1 - ((R.X2 - x) / 0.3) ** 2, 0, 1); q = (d > 0) & (R.Y2 >= a) & (R.Y2 < b); R.h[q] = (e * (0.35 + 0.65 * np.sqrt(d)))[q]; R.c[q] = c
            R.r_(x - 0.42, a, x + 0.42, a + 0.24, e + 0.06, c); R.r_(x - 0.42, b - 0.2, x + 0.42, b, e + 0.1, c); [R.bosse(x + s * 0.2, b - 0.42, 0.17, 0.26, 0.14, c) for s in (-1, 1)]
    R.r_(m - 0.7, 22.55, m + 0.7, 23.2, -0.4, (34, 32, 30)); return R


def _simple(nom):
    R = Relief(nom); _murs(R)
    if nom == 'chaine': R.refends(0.12, R.L - 0.12, 2.9, 10.4); R.refends(0.12, R.L - 0.12, 11.7, 22.2)
    else: _grecque(R, 0.1, 3.9)
    return R


def _pignon():
    """Demi-pignon nord, de l'axe (x 0) à l'angle : attique à jours, frise de médaillons à lyre, baie en arc et son archivolte, masques,
    tête casquée entre deux palmes, guirlandes à boucliers sous la corniche rampante."""
    R = Relief('pignon', (184, 172, 148), (0.0, 0.80, 0.60)); c = (190, 179, 156); R.pierres(0.62, 1.5, 0.075); rampe = lambda x, z: z - 0.445 * x; n_ = 0.445
    X, Y = R.X2, R.Y2; t = Y + n_ * X                                             # hauteur ramenée à l'axe, le long du rampant
    R.c *= (1 - 0.10 * np.exp(-((t - 51.5) / 1.6) ** 2))[..., None]
    q = (t > 52.0) & (t < 55.5); R.h[q] += 0.35                                                                           # la frise du rampant
    for z, e, l in ((51.8, 0.32, 0.35), (55.2, 0.5, 0.35)): f = np.clip(1 - ((t - z - l / 2) / (l * 0.6)) ** 2, 0, 1); R.h += (e * np.sqrt(f)) * (X < 25.4)
    co = math.cos(math.atan(n_)); s = 1.55
    while s < 25:                                                                                                          # une guirlande entre deux boucliers
        z = 53.7 - n_ * s; R.bosse(s, z, 0.72, 0.95, 0.55, c, -0.42); R.anneau(s, z, 0.62, 0.8, 0.12)
        for k in range(9): u = (k - 4) / 4.6; a = s + 1.62 + u * 1.15; b = 53.95 - n_ * a - 0.75 * (1 - u * u); R.bosse(a, b, 0.33, 0.34, 0.42 * (1.1 - abs(u) * 0.35), c); R.bosse(a + 0.12 * (-1) ** k, b + 0.27, 0.16, 0.16, 0.42, c)
        R.bosse(s + 1.62, 54.45 - n_ * (s + 1.62), 0.42, 0.34, 0.3, c); s += 3.24
    # le cavet derrière les guirlandes, plus sombre
    q = (t > 52.2) & (t < 55.1) & (R.h < 0.5); R.c[q] *= 0.8
    R.r_(0, 40.95, 28.8, 41.5, 0.28); R.filet(41.4, 0.3, 0.42, 7.9); R.filet(40.8, 0.22, 0.3, 7.9); R.r_(0, 36.0, 26.0, 36.3, 0.2); R.filet(35.9, 0.4, 0.28, 0, 25.6)
    P = [8.05, 11.35, 14.6, 17.85, 21.1, 24.35]
    for x in P: R.r_(x - 0.42, 29.6, x + 0.42, 40.0, 0.3, c); R.r_(x - 0.55, 39.4, x + 0.55, 40.8, 0.42, c); R.bosse(x, 40.1, 0.4, 0.55, 0.45, c); R.r_(x - 0.52, 35.6, x + 0.52, 36.0, 0.4, c); R.bosse(x, 38.9, 0.3, 0.4, 0.2, c)
    for i, x in enumerate((a + b) / 2 for a, b in zip(P, P[1:])):
        R.anneau(x, 38.35, 0, 1.36, 0.14, c); R.anneau(x, 38.35, 1.02, 1.36, 0.16, c); d = np.hypot(X - x, Y - 38.35) < 1.0; plein = i % 2 == 1; R.h[d] = 0.0 if plein else -0.35; R.c[d] = (176, 160, 128) if plein else (40, 36, 32)
        for s in (-1, 1):                                                                                                # la lyre, dorée
            for k in range(7): a = math.pi * (0.15 + 0.75 * k / 6); R.bosse(x + s * 0.46 * math.sin(a), 38.35 - 0.48 * math.cos(a) * 1.05, 0.12, 0.16, 0.16, OR)
            R.r_(x + s * 0.13 - 0.03, 37.95, x + s * 0.13 + 0.03, 38.8, 0.06, OR)
        R.r_(x - 0.42, 38.72, x + 0.42, 38.82, 0.12, OR); R.bosse(x, 37.8, 0.24, 0.16, 0.2, OR); R.r_(x - 0.33, 32.1, x + 0.33, 35.2, -0.7, (30, 30, 32), 0.0)
    for x in (0.0, 3.3): R.r_(x - 0.33, 32.1, x + 0.33, 35.2, -0.7, (30, 30, 32))
    for x in (1.65, 4.95): R.r_(x - 0.42, 29.6, x + 0.42, 36.0, 0.26, c); R.r_(x - 0.45, 36.6, x + 0.45, 41.0, 0.34, c); R.bosse(x, 40.5, 0.36, 0.5, 0.35, c); R.r_(x - 0.52, 36.4, x + 0.52, 36.8, 0.42, c)
    for a, b in ((0.0, 1.18), (2.12, 4.45)): R.r_(a, 37.1, b, 39.9, -0.55, BOIS); n = 1 if a == 0 else 2; l = (b - a) / n; [R.r_(a + i * l + (0.08 if a or i else 0.0), 37.2 + j * 1.35, a + (i + 1) * l - 0.08, 38.45 + j * 1.35, -0.62, [v * (0.9 + 0.3 * j) for v in VERRE], 1.0) for i in range(n) for j in (0, 1)]
    R.r_(5.75, 29.6, 7.6, 44.2, 0.55, c); R.pierres(0.62, 0.95, 0.05, 5.75, 7.6, 29.6, 43.4); R.r_(5.55, 43.4, 7.9, 44.4, 0.9, c); R.filet(43.35, 0.3, 0.2, 5.5, 7.95)
    # l'archivolte : deux arcs concentriques, retombant sur les piliers
    zc, r1, r0 = 41.8, 8.35, 5.75; d = np.hypot(X, (Y - zc) * 1.13); haut = Y > 44.3
    q = (d < r1) & (d > r0 + 1.1) & haut; R.h[q] = 0.95; R.c[q] = c; q = (d <= r0 + 1.1) & (d > r0 - 0.35) & haut; R.h[q] = 0.5; q = (d < r1) & (d > r1 - 0.45) & haut; R.h[q] = 1.2; q = (d <= r0 + 1.1) & (d > r0 + 0.75) & haut; R.h[q] = 0.75
    q = (d <= r0 - 0.35) & (Y > 41.7); R.h[q] = -0.1; q = (np.hypot(X, (Y - zc) * 1.13) < 5.0) & (Y > 41.75) & (X < 4.6); R.h[q] = -0.6; R.c[q] = BOIS; v = q & (X > 0) & ((X < 1.1) | ((X > 2.0) & (X < 4.5))) & ~((Y > 43.6) & (Y < 43.75)) & (np.abs(X - 3.2) > 0.05) & (np.abs(X - 0.55) > 0.045); R.c[v] = np.array(VERRE) * 1.15; R.m[v] = 1.0; R.h[v] = -0.68
    R.r_(1.15, 41.75, 1.95, 46.7, 0.1, c)
    # le masque du pilier : draperie, chevelure, visage, bouche ouverte
    R.bosse(6.68, 41.1, 0.95, 1.75, 0.75, c); [R.bosse(6.68 + s * 0.72, 40.9 + k * 0.62, 0.3, 0.42, 0.55, c) for s in (-1, 1) for k in range(4)]; R.bosse(6.68, 41.3, 0.55, 0.85, 0.5, c); [R.bosse(6.68 + s * 0.24, 41.55, 0.15, 0.1, -0.34) for s in (-1, 1)]; R.bosse(6.68, 40.8, 0.2, 0.17, -0.45); R.bosse(6.68, 41.2, 0.1, 0.28, 0.2); R.bosse(6.68, 39.1, 0.42, 0.65, 0.5, c); R.bosse(6.68, 42.8, 0.5, 0.35, 0.5, c)
    # la tête casquée, ses deux palmes
    for k in range(9): a = 0.12 + k * 0.17; R.bosse(0.5 + 1.25 * math.cos(a) * (0.75 + 0.1 * k), 47.4 + 2.2 * math.sin(a) + 0.12 * k, 1.25, 0.2, 0.5, c, a)
    R.bosse(0, 48.1, 1.0, 1.5, 0.9, c); R.bosse(0, 50.6, 0.95, 1.25, 1.2, c); R.bosse(0, 50.35, 0.55, 0.8, 0.35, c); R.bosse(0.22, 50.5, 0.13, 0.09, -0.3); R.bosse(0, 49.95, 0.18, 0.08, -0.25); R.bosse(0, 51.7, 0.8, 0.5, 0.45, c); R.bosse(0, 52.6, 0.4, 0.8, 0.8, c); R.bosse(0.75, 49.6, 0.3, 0.9, 0.5, c)
    R.r_(25.5, 29.6, 28.8, 47, 0.45, c); R.pierres(0.62, 1.2, 0.05, 25.5, 28.8, 29.6, 40.6)
    b = np.clip((t - 55.4) / 0.4, 0, 1); R.c *= (1 - 0.35 * b)[..., None]                                                 # sous la vraie corniche rampante
    return R


def _portail():
    """Portail de la cour : arche à bossages vermiculés entre deux corps, entablement, attique à cartouche, fronton courbe, deux obélisques."""
    R = Relief('portail', GRIS); m = R.L / 2; c = (156, 144, 123); X, Y = R.X2, R.Y2; R.pierres(0.6, 1.2, 0.07)
    for s in (-1, 1):
        a, b = sorted((m + s * 2.75, m + s * 4.6)); R.r_(a, 0, b, 6.5, 0.35); k = np.floor(Y / 0.72); f = Y / 0.72 - k; q = (X >= a) & (X < b) & (Y > 0.8) & (Y < 5.7) & (f > 0.22) & (k % 2 == 0); R.h[q] += 0.22 + 0.07 * R.r.rand(*R.h.shape)[q]
        R.r_(a - 0.1, 0, b + 0.1, 0.8, 0.5); R.r_(a - 0.1, 5.7, b + 0.1, 6.2, 0.5, c); [R.bosse(a + 0.3 + i * 0.42, 5.95, 0.12, 0.16, 0.12, c) for i in range(4)]
        x = m + s * 3.7; R.r_(x - 0.75, 7.2, x + 0.75, 9.1, 0.3, c); R.bosse(x, 8.2, 0.55, 0.78, 0.5, c); R.anneau(x, 8.2, 0.5, 0.72, 0.15); [R.bosse(x + q * 0.62, 7.9, 0.2, 0.6, 0.4, c) for q in (-1, 1)]
        R.r_(x - 0.7, 9.1, x + 0.7, 9.5, 0.45, c); R.poly([(x - 0.52, 9.5), (x + 0.52, 9.5), (x + 0.3, 12.2), (x - 0.3, 12.2)], 0.3, c); R.bosse(x, 10.4, 0.22, 0.5, 0.2, c)
    d = np.hypot(X - m, Y - 3.75); q = (d < 2.95) & (d > 2.05) & (Y > 3.75); R.h[q] = 0.45; R.c[q] = c; q = (np.abs(X - m) < 2.75) & (np.abs(X - m) > 2.05) & (Y <= 3.75); R.h[q] = 0.3; q = (d < 2.95) & (d > 2.7) & (Y > 3.75); R.h[q] = 0.6
    for k in range(1, 12): a = math.pi * k / 12; R.poly([(m + r * math.cos(a + e), 3.75 + r * math.sin(a + e)) for r, e in ((2.05, -0.02), (2.7, -0.015), (2.7, 0.015), (2.05, 0.02))], 0.3)
    [R.bosse(m + (k - 3) * 0.42, 6.5 - abs(k - 3) * 0.14, 0.24, 0.2, 0.3, c) for k in range(7)]; [R.bosse(m + s * 2.3, 5.75, 0.6, 0.3, 0.3, c, -s * 0.7) for s in (-1, 1)]
    R.r_(0.3, 6.75, R.L - 0.3, 7.2, 0.75, c); R.filet(7.0, 0.25, 0.3, 0.2, R.L - 0.2); [R.r_(0.5 + k * 0.42, 6.55, 0.72 + k * 0.42, 6.78, 0.5) for k in range(22)]
    R.r_(m - 2.6, 7.3, m + 2.6, 9.3, 0.25, c); R.r_(m - 1.9, 7.6, m + 1.9, 9.0, 0.05, (132, 138, 134)); R.r_(m - 1.75, 7.72, m + 1.75, 8.88, 0.14, (142, 146, 140)); d = np.hypot((X - m) / 2.9, (Y - 9.4) / 1.95); q = (d < 1) & (Y > 9.4); R.h[q] = 0.2; q = q & (d > 0.84); R.h[q] = 0.6; R.r_(m - 2.9, 9.25, m + 2.9, 9.55, 0.6, c)
    [R.bosse(m + s * (0.75 + 0.5 * k), 10.0 - 0.12 * k, 0.34, 0.2, 0.25, c, -s * 0.5) for s in (-1, 1) for k in range(3)]; R.bosse(m, 10.3, 0.5, 0.65, 0.6, c); R.bosse(m, 11.4, 0.45, 0.5, 0.4, c)
    R.c *= (0.86 + 0.14 * np.clip((Y - 0.5) / 4, 0, 1))[..., None]; return R


def carreaux():
    """Tous les carreaux, dessinés : {nom: (rgb, verre)}."""
    r = [_baie('baie%d' % k, k) for k in range(3)] + [_ordre('ordre%d' % k, k) for k in (0, 1)] + [_simple('chaine'), _simple('mur'), _pignon(), _portail()]
    R = Relief('corniche'); R.h += np.where(R.Y2 > 0.95, 0.5, 0.0); R.filet(1.35, 0.4, 0.25); R.filet(0.95, 0.18, 0.12); R.c[R.Y2 < 0.95] *= 0.86                            # modillons, vus d'en bas
    for k in range(16): x = 0.25 + k * 0.5; R.r_(x - 0.13, 0.25, x + 0.13, 0.95, 0.4, CLAIR); R.bosse(x, 0.35, 0.12, 0.18, 0.12)
    R.r_(0, 0, 8, 0.1, 0.12); r.append(R)
    R = Relief('cheneau', VERDI); R.h += np.where((R.Y2 > 0.12) & (R.Y2 < 0.75), 0.05, 0.1); [R.bosse((k + 0.5) * 0.4, 0.42, 0.13, 0.2, 0.12, (84, 104, 100)) for k in range(20)]; R.filet(0.7, 0.2, 0.1); r.append(R)
    R = Relief('rampant', CLAIR); R.h += np.where(R.Y2 > 0.7, 0.5, 0.0); R.filet(1.05, 0.3, 0.25); R.c[R.Y2 < 0.7] *= 0.7; [R.r_(0.05 + k * 0.6, 0.12, 0.38 + k * 0.6, 0.72, 0.42, CLAIR) for k in range(15)]; r.append(R)
    R = Relief('souche', CLAIR); R.r_(0, 0, 4.2, 0.35, 0.2); R.filet(1.75, 0.4, 0.3)
    for k in range(4): x = 0.6 + k * 1.0; R.bosse(x, 1.05, 0.3, 0.42, 0.4); R.bosse(x, 0.85, 0.1, 0.09, -0.25); [R.bosse(x + s * 0.12, 1.15, 0.07, 0.05, -0.2) for s in (-1, 1)]; R.r_(x + 0.45, 0.4, x + 0.58, 1.7, 0.2)
    r.append(R)
    R = Relief('zinc', ZINC); [R.r_(k * 0.6, 0, k * 0.6 + 0.09, 3, 0.09) for k in range(10)]; r.append(R)
    R = Relief('dome', (104, 120, 122)); [R.bosse(0.5 + k, 6, 0.16, 8, 0.25) for k in range(6)]; R.filet(0, 0.7, 0.3); [R.bosse(1 + 2 * k, 2.6, 0.62, 0.85, 0.35, CLAIR) for k in range(3)]; [R.bosse(1 + 2 * k, 2.6, 0.4, 0.6, -0.7, (50, 54, 60)) for k in range(3)]; r.append(R)
    R = Relief('trophee', CLAIR); m = 1.8                                                                                  # l'aigle aux ailes ouvertes sur son bouclier
    for s in (-1, 1):
        for k in range(7): R.bosse(m + s * (0.55 + 0.17 * k), 4.9 - 0.12 * k, 0.24, 1.35 - 0.1 * k, 0.45 - 0.03 * k, None, s * 0.16 * k)
        R.bosse(m + s * 1.0, 1.7, 0.42, 1.1, 0.35, None, s * 0.3)
    R.bosse(m, 4.4, 0.55, 1.4, 0.8); R.bosse(m, 5.75, 0.3, 0.4, 0.75); R.bosse(m, 1.75, 0.82, 1.15, 0.75); R.anneau(m, 1.75, 0.72, 0.95, 0.12); R.bosse(m, 3.0, 1.1, 0.3, 0.4); r.append(R)
    R = Relief('lyre', CLAIR); m = 1.8; R.r_(0, 0, 3.6, 2.0, 0.1); R.filet(1.6, 0.45, 0.35); [R.bosse(m + s * (0.72 + 0.28 * math.sin(k * 0.55)), 2.6 + k * 0.5, 0.3, 0.42, 0.55) for s in (-1, 1) for k in range(8)]; [R.r_(m - 0.36 + k * 0.24, 3.0, m - 0.26 + k * 0.24, 6.0, 0.2) for k in range(4)]; R.r_(m - 0.95, 5.9, m + 0.95, 6.2, 0.4); R.bosse(m, 6.6, 0.5, 0.5, 0.5); [R.bosse(m + s * 1.3, 3.2 + 0.7 * k, 0.32, 0.5, 0.4) for s in (-1, 1) for k in range(3)]
    q = (np.abs(R.X2 - m) < 0.42) & (R.Y2 > 2.7) & (R.Y2 < 5.9) & (R.h < 0.1); R.c[q] = (96, 90, 78); r.append(R)
    R = Relief('obelisque', CLAIR); R.r_(0, 0, 2.6, 0.9, 0.2); R.filet(0.8, 0.3, 0.3); R.r_(0.3, 1.3, 2.3, 1.7, 0.25); R.r_(0.85, 2.3, 1.75, 5.0, -0.14); R.bosse(1.3, 3.6, 0.2, 1.1, 0.12); R.c *= 0.95; r.append(R)
    R = Relief('pilier', GRIS); R.pierres(0.6, 1.3, 0.05); R.r_(0, 0, 1.3, 0.7, 0.12); R.filet(3.1, 0.4, 0.2); R.bosse(0.65, 4.0, 0.42, 0.5, 0.5, None); r.append(R)
    R = Relief('muret', (186, 172, 144)); R.pierres(0.55, 1.2, 0.05); R.r_(0, 0, 11, 0.6, 0.1); R.filet(2.95, 0.42, 0.3); r.append(R)
    r.append(Relief('fer', (34, 38, 38))); return {q.nom: q.rendre() for q in r}


_ATLAS = []


def textures():
    if not _ATLAS:
        a, m = np.zeros((H, W, 3)) + 120, np.zeros((H, W, 1))
        for n, (c, v) in carreaux().items():
            x, y, w, h = CARREAUX[n][:4]
            if n == 'pignon': a[y:y + h, x:x + w], m[y:y + h, x:x + w] = c, v
        for n, (c, v) in carreaux().items():                                    # la lyre et l'obélisque logent au-dessus du rampant, hors du triangle dessiné
            x, y, w, h = CARREAUX[n][:4]
            if n != 'pignon': a[y:y + h, x:x + w], m[y:y + h, x:x + w] = c, v
        q = m.reshape(H // 4, 4, W // 4, 4, 1).mean((1, 3)); M = np.zeros((H // 4, W // 4, 4)); M[..., 1] = 235 - 165 * q[..., 0]; M[..., 2] = 120 * q[..., 0]; M[..., 3] = 255
        _ATLAS.append((np.clip(a, 0, 255).astype(np.uint8)[::-1].copy(), M.astype(np.uint8)[::-1].copy()))      # le pied en haut, comme l'atlas des magasins
    a, m = _ATLAS[0]
    return [dict(nom='opera', l=W, h=H, c=0, data=webp(a, 84), srgb=1, type='image/webp', rep=0, aniso=8), dict(nom='opera-m', l=W // 4, h=H // 4, c=4, data=m.tobytes(), plans=1, rep=0, aniso=2)]


MATS = [dict(nom='z-mur-opera', base='t38-vitres', tex={'map': 'opera', 'roughnessMap': 'opera-m', 'metalnessMap': 'opera-m'}, coul=[1.66, 1.54, 1.38])]


# ------------------------------------------------------------------ volumes

class Opera:
    """`maille` vide, aux attributs des murs de l'atlas ; (x, y, cap) : l'origine et l'axe x dans le repère du lieu."""
    CLARTE = (0.12, 0.46)                                                       # part directe du soleil, de l'ombre au plein : un seul matériau pour toutes les faces

    def __init__(self, maille, x, y, cap): self.M, self.R = maille, Repere(maille, x, y, math.radians(cap)); a = self.R; self.S = np.array([VERS_SOLEIL[0] * a.c + VERS_SOLEIL[1] * a.s, VERS_SOLEIL[1] * a.c - VERS_SOLEIL[0] * a.s, VERS_SOLEIL[2]])

    def nor(self, n, ombre=False):
        """La normale vraie, penchée vers le soleil ou à l'opposé jusqu'à ce que sa part directe tienne dans `CLARTE`."""
        n = np.array(n, float); n /= np.linalg.norm(n); S = self.S; k = float(n @ S); v = self.CLARTE[0] if ombre else min(max(k, self.CLARTE[0]), self.CLARTE[1])
        if abs(v - k) < 1e-6: return (*self.R.v(n[0], n[1]), n[2])
        p = n - k * S; p = p / (np.linalg.norm(p) or 1.0); n = p * math.sqrt(1 - v * v) + S * v; return (*self.R.v(n[0], n[1]), n[2])

    def face(self, pts, q, nom, n, ombre=False):
        """Points (x, y, z) du repère, leur place (u, w) en mètres dans le carreau, la normale vers dehors."""
        x, y, w, h, L, Z, z0 = CARREAUX[nom]; uv = [((x + 0.6 + (w - 1.2) * min(max(u / L, 0), 1)) / W, 1 - (y + h - 0.6 - (h - 1.2) * min(max((v - z0) / Z, 0), 1)) / H) for u, v in q]
        N = self.nor(n, ombre); P = [(*self.R.p(a, b), c) for a, b, c in pts]; vrai = (*self.R.v(n[0], n[1]), n[2]); k = len(self.M.a['normal']); self.M.face(P, vrai, uv=uv)
        self.M.a['normal'][k:] = [N[0], N[2], -N[1]] * len(P)

    def pan(self, a, b, z0, z1, nom, u=None, w=None, d=0.0, ombre=False, coupe=None):
        """Quadrilatère debout de `a` à `b` (vu de dehors, de gauche à droite), avancé de `d` ; `coupe` (s0, z0, pente) : le dessous de cette ligne est à l'ombre."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0], 0); c = CARREAUX[nom]; u = u or (0, c[4]); w = w or (z0, z1)
        P = lambda s, z: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z); U = lambda s, z: (u[0] + (u[1] - u[0]) * s / L, w[0] + (w[1] - w[0]) * (z - z0) / (z1 - z0)); Q = [(0, z0), (L, z0), (L, z1), (0, z1)]
        def cote(sg):
            r = []; f = lambda q: sg * (q[1] - coupe[1] - coupe[2] * (q[0] - coupe[0]))
            for p, q in zip(Q, Q[1:] + Q[:1]):
                if f(p) >= 0: r.append(p)
                if f(p) * f(q) < 0: k = f(p) / (f(p) - f(q)); r.append((p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k))
            return r
        for G, o in ((Q, ombre),) if coupe is None else ((cote(1), False), (cote(-1), True)):
            if len(G) > 2: self.face([P(*q) for q in G], [U(*q) for q in G], nom, n, o)

    def mur(self, a, b, motif, **k):
        """Suite de carreaux [(nom, largeur)] étirée de `a` à `b`, sur les 24 m des travées."""
        s = 0.0; T = sum(l for _, l in motif); L = math.dist(a, b); c = k.pop('coupe', None)
        for nom, l in motif:
            q = [(a[0] + (b[0] - a[0]) * v / T, a[1] + (b[1] - a[1]) * v / T) for v in (s, s + l)]; self.pan(*q, 0, 24.0, nom, coupe=c and (c[0] - s * L / T, c[1], c[2]), **k); s += l

    def bandeau(self, P, z, profil, tours=8.0):
        """Le long de la ligne `P` : [(carreau, avancée bas, haut bas, avancée haut, haut haut, w bas, w haut)], coupes d'onglet aux angles."""
        n = [((q[1] - p[1]) / math.dist(p, q), -(q[0] - p[0]) / math.dist(p, q)) for p, q in zip(P, P[1:])]
        def ecart(i, d):
            u, v = n[max(i - 1, 0)], n[min(i, len(n) - 1)]; k = d / max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return P[i][0] + (u[0] + v[0]) * k, P[i][1] + (u[1] + v[1]) * k
        for i in range(len(n)):
            for nom, d0, z0, d1, z1, w0, w1 in profil:
                L = math.dist(P[i], P[i + 1]); c = CARREAUX[nom][4]; k = max(1, round(L / tours)) if L > tours * 1.4 else 1; a0, b0, a1, b1 = ecart(i, d0), ecart(i + 1, d0), ecart(i, d1), ecart(i + 1, d1); m = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
                for j in range(k): t, s = j / k, (j + 1) / k; g = min(1.0, L / k / c); self.face([(*m(a0, b0, t), z + z0), (*m(a0, b0, s), z + z0), (*m(a1, b1, s), z + z1), (*m(a1, b1, t), z + z1)], [(0, w0), (c * g, w0), (c * g, w1), (0, w1)], nom, (*n[i], (z1 - z0) and (d0 - d1) / (z1 - z0)))

    def boite(self, x0, y0, x1, y1, z0, z1, nom, w=None, dessus=None, faces='sog'):
        for f, a, b in (('s', (x0, y0), (x1, y0)), ('g', (x0, y1), (x0, y0)), ('o', (x1, y0), (x1, y1))):
            if f in faces: k = min(1.0, math.dist(a, b) / CARREAUX[nom][4]); self.pan(a, b, z0, z1, nom, (0, CARREAUX[nom][4] * k), w)

    def toit(self, pts, n, nom='zinc'): self.face(pts, [(0, 0), (6, 0), (6, 3), (0, 3)][:len(pts)], nom, n)

    def administration(self):
        """La cour en U, deux ailes à pans coupés, puis le corps plus large, où passe la rue de chaque côté. Rend les pieds de murs."""
        B = lambda k: 'baie%d' % (k % 3); G = [(-33.6, 56.2), (-33.8, 9.6), (-27.8, 9.6), (-27.6, 1.3), (-20.5, -9.6), (-9.3, -9.6), (-9.5, 0.0), (9.5, 0.0), (9.3, -9.6), (20.5, -9.6), (27.6, 1.3), (27.8, 9.6), (33.8, 9.6), (33.6, 56.2)]
        S = self.S; pente = S[2] / S[0]                                          # l'ombre de l'aile au soleil sur le fond de la cour
        aile = [('chaine', 1.6), (B(0), 4.0), (B(1), 4.0), ('chaine', 1.6)]; pan = [('chaine', 1.7), ('ordre0', 3.3), ('ordre1', 3.3), ('ordre0', 3.3), ('chaine', 1.7)]; flanc = [('mur', 2)] + [(q, l) for k in range(6) for q, l in ((B(k), 3.7), ('ordre%d' % (k % 2), 3.4))] + [('mur', 2)]
        M = [flanc, [('chaine', 1.3), (B(1), 3.4), ('chaine', 1.3)], [('mur', 0.8), (B(2), 3.3), (B(0), 3.3), ('mur', 0.8)], pan, aile, [('chaine', 1.5), (B(2), 3.3), (B(0), 3.3), ('mur', 1.5)],
             [(B(1), 3.35), ('chaine', 0.95), (B(0), 3.45), (B(2), 3.45), (B(1), 3.45), ('chaine', 0.95), (B(0), 3.35)], [('mur', 1.5), (B(1), 3.3), (B(2), 3.3), ('chaine', 1.5)], aile, pan, [('mur', 0.8), (B(0), 3.3), (B(1), 3.3), ('mur', 0.8)], [('chaine', 1.3), (B(2), 3.4), ('chaine', 1.3)], flanc]
        for i, (a, b) in enumerate(zip(G, G[1:])): self.mur(a, b, M[i], **({'coupe': (19.0, ZC, pente)} if i == 6 else {}))
        self.bandeau(G, 0, [('corniche', 0.05, 23.35, 1.0, 24.0, 0.05, 0.95), ('corniche', 1.0, 24.0, 1.12, ZC, 0.95, 1.7), ('cheneau', 0.8, ZC, 0.8, ZT, 0, 0.95)]); self.bandeau(G[2:-2], 0, [('corniche', 0.42, 10.75, 0.42, 11.15, 1.3, 1.7)])
        for i in range(2, 12):                                                   # fleurons de fonte aux angles du chéneau
            x, y = G[i][0] * 1.03, G[i][1] - 0.9; self.face([(x + 0.5 * a, y, ZT + 0.2 + 0.45 * b) for a, b in ((-0.8, -0.8), (0.8, -0.8), (1, 0.1), (0, 1), (-1, 0.1))], [(0.4 + 0.3 * a, 0.45 + 0.3 * b) for a, b in ((-0.8, -0.8), (0.8, -0.8), (1, 0.1), (0, 1), (-1, 0.1))], 'cheneau', (0, -1, 0))
        for s in (-1, 1):                                                        # croupes de zinc, souches sculptées
            x = lambda v: s * v; c = [(x(9.5), -9.0), (x(20.2), -9.0), (x(27), 1.5), (x(27), 9.6), (x(9.5), 9.6)]; f = (x(17.5), 2.5, 28.2)
            for p, q in zip(c, c[1:] + c[:1]): e = ((p[0] + q[0]) / 2 - f[0], (p[1] + q[1]) / 2 - f[1]); self.toit([(*p, ZT - 0.5), (*q, ZT - 0.5), f], (e[0], e[1], 6))
            self.boite(min(x(4.0), x(7.6)), 1.6, max(x(4.0), x(7.6)), 3.0, 25.0, 27.4, 'souche', (0, 2.2)); self.boite(min(x(20.5), x(24.4)), 2.5, max(x(20.5), x(24.4)), 4.0, 25.6, 29.0, 'souche', (0, 2.2))
            a, b = sorted((x(11.5), x(28.3))); self.pan((a, 12.0), (b, 12.0), 24, 30.4, 'mur', (0, 4), (11.7, 17.7)); [self.pan(*q, 24, 30.4, 'mur', (0, 4), (11.7, 17.7)) for q in (((a, 21), (a, 12.0)), ((b, 12.0), (b, 21)))]
            self.bandeau([(a, 21), (a, 12), (b, 12), (b, 30)], 0, [('corniche', 0.0, 29.0, 0.9, 30.4, 0.05, 1.7), ('cheneau', 0.7, 30.4, 0.7, 31.0, 0, 0.95)]); m = (a + b) / 2
            for p, q, e in (((a, 12), (b, 12), (0, -1)), ((b, 12), (b, 21), (1, 0)), ((a, 21), (a, 12), (-1, 0))): self.toit([(*p, 30.8), (*q, 30.8), (m, 18.0, 33.8)], (*e, 1.6))
            self.boite(m - 1.9, 14.5, m + 1.9, 15.6, 31.5, 34.6, 'souche', (0, 2.2)); self.toit([(x(9.4), 0.4, ZT - 0.4), (0, 0.4, ZT - 0.4), (0, 9, 28), (x(9.4), 9, 28)], (0, -1, 2.5)); self.toit([(x(33.4), 10, ZT - 0.4), (x(33.4), 56, ZT - 0.4), (x(28), 56, 28), (x(28), 10, 28)], (s, 0, 2.5))
        return G

    def scene(self, y=21.4, prof=39.5):
        """La cage de scène : le pignon en deux moitiés miroir, sa corniche rampante, les trophées d'angle, obélisques et lyre du faîte."""
        ax, bas = 28.2, 29.6; zc = lambda x: 56.7 - 0.445 * x
        for s in (-1, 1):
            Q = [(0, bas), (ax, bas), (ax, 45.2), (24.6, zc(24.6) - 0.4), (0, zc(0) - 0.4)]; self.face([(s * x, y, z) for x, z in Q], Q, 'pignon', (0, -1, 0)); self.pan(*sorted(((s * ax, y), (s * 9, y))), 24.0, bas, 'mur', (0, 4), (12, 17))
            a, b = ((s * ax, y), (s * ax, y + prof)) if s > 0 else ((s * ax, y + prof), (s * ax, y)); self.pan(a, b, 24.0, 44.5, 'mur', (0, 4), (3.0, 17.6)); self.bandeau([a, b], 0, [('rampant', 0.0, 44.2, 1.0, 45.7, 0.0, 1.4)], 9.0)
            # corniche rampante : le dessous à modillons, le bandeau, le socle plein au-dessus
            n = 3; X = [0.0, 8.2, 16.4, 24.8]; d = 1.15
            for a, b in zip(X, X[1:]):
                k = lambda x, e: (s * x, y - (d if e else 0.0)); U = [(0, 0.0), (9, 0.0), (9, 0.72), (0, 0.72)]; self.face([(*k(a, 0), zc(a) - 1.35), (*k(b, 0), zc(b) - 1.35), (*k(b, 1), zc(b) - 0.75), (*k(a, 1), zc(a) - 0.75)], U, 'rampant', (0, -1, -0.5))
                self.face([(*k(a, 1), zc(a) - 0.75), (*k(b, 1), zc(b) - 0.75), (*k(b, 1), zc(b)), (*k(a, 1), zc(a))], [(0, 0.72), (9, 0.72), (9, 1.4), (0, 1.4)], 'rampant', (0, -1, 0))
            self.face([(0, y - 0.5, zc(0) - 0.1), (s * 24.8, y - 0.5, zc(24.8) - 0.1), (s * 24.8, y - 0.5, zc(24.8) + 1.15), (0, y - 0.5, zc(0) + 1.25)], [(0, 5.3), (4, 5.3), (4, 6.6), (0, 6.6)], 'mur', (0, -1, 0))
            self.toit([(0, y - 0.5, zc(0) + 1.25), (s * 28.6, y - 0.5, zc(28.6) + 1.25), (s * 28.6, y + prof, zc(28.6) + 1.25), (0, y + prof, zc(0) + 1.25)], (s * 0.44, 0, 1))
            a, b = sorted((s * 25.1, s * 28.9)); self.boite(a, y - 0.8, b, y + 3.0, 38.6, 45.0, 'trophee', (0, 6.4)); self.boite(a - 0.45, y - 1.3, b + 0.45, y + 3.4, 44.6, 46.0, 'rampant', (0, 1.4)); self.boite(a, y - 0.8, b, y + 3.0, 46.0, 47.4, 'mur', (4.8, 6.4))
            self.obelisque(s * 27.0, y + 1.0)
        # l'archivolte et la tête casquée, vraiment en avant
        A = [(8.35 * math.sin(t), 41.8 + 8.35 / 1.13 * math.cos(t)) for t in np.linspace(-1.22, 1.22, 9)]; B = [(6.95 * math.sin(t), 41.8 + 6.95 / 1.13 * math.cos(t)) for t in np.linspace(-1.22, 1.22, 9)]; U = lambda p: (abs(p[0]), p[1]); P = lambda p, e=1.0: (p[0], y - e, p[1])
        for a, b, c, d in zip(A, A[1:], B, B[1:]):
            self.face([P(c), P(d), P(b), P(a)], [U(c), U(d), U(b), U(a)], 'pignon', (0, -1, 0)); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 41.8); self.face([P(a), P(b), P(b, 0), P(a, 0)], [(1, 7.0), (2, 7.0), (2, 7.4), (1, 7.4)], 'mur', (m[0], 0, m[1])); self.face([P(c), P(d), P(d, 0), P(c, 0)], [(1, 4.0), (2, 4.0), (2, 4.2), (1, 4.2)], 'mur', (-m[0], 0, -m[1]), True)
        T = [(-1.0, 46.7), (1.0, 46.7), (2.6, 48.2), (2.7, 49.6), (1.1, 49.4), (1.05, 51.4), (0.0, 53.2), (-1.05, 51.4), (-1.1, 49.4), (-2.7, 49.6), (-2.6, 48.2)]; self.face([P(p, 1.7) for p in T], [U(p) for p in T], 'pignon', (0, -1, 0))
        for a, b in zip(T, T[1:] + T[:1]): self.face([P(a, 1.7), P(b, 1.7), P(b, 0.9), P(a, 0.9)], [(1, 7.0), (2, 7.0), (2, 7.4), (1, 7.4)], 'mur', (b[1] - a[1], 0, a[0] - b[0]))
        # la lyre du faîte sur son dé
        self.boite(-1.9, y - 0.7, 1.9, y + 1.6, 55.6, 58.6, 'lyre', (0, 1.9)); T = [(-1.35, 1.9), (1.35, 1.9), (1.75, 3.6), (1.3, 4.6), (1.5, 5.6), (0.95, 6.3), (0.4, 7.1), (-0.4, 7.1), (-0.95, 6.3), (-1.5, 5.6), (-1.3, 4.6), (-1.75, 3.6)]
        self.face([(p[0], y - 0.3, 56.7 + p[1]) for p in T], [(p[0] + 1.8, p[1]) for p in T], 'lyre', (0, -1, 0)); [self.face([(a[0], y - 0.3, 56.7 + a[1]), (b[0], y - 0.3, 56.7 + b[1]), (b[0], y + 0.8, 56.7 + b[1]), (a[0], y + 0.8, 56.7 + a[1])], [(0.1, 0.2), (1, 0.2), (1, 0.9), (0.1, 0.9)], 'lyre', (b[1] - a[1], 0, a[0] - b[0])) for a, b in zip(T, T[1:] + T[:1])]

    def obelisque(self, x, y, z=47.4, k=1.0):
        """Dé, fût en pointe, aiguille ; trois faces visibles."""
        for (a, b, u, w) in ((1.3, 1.3, 0.0, 1.1), (0.95, 0.5, 1.1, 5.4), (0.5, 0.0, 5.4, 6.4)):
            for n in ((0, -1), (1, 0), (-1, 0)):
                t = (-n[1], n[0]); q = [(x + (n[0] + t[0] * s) * r * k, y + (n[1] + t[1] * s) * r * k, z + h * k) for s, r, h in ((-1, a, u), (1, a, u), (1, b, w), (-1, b, w))][:3 if b == 0 else 4]; self.face(q, [(1.3 - a, u), (1.3 + a, u), (1.3 + b, w), (1.3 - b, w)][:len(q)], 'obelisque', (*n, 0.1))
        self.face([(x - 0.07 * k, y, z + 6.2 * k), (x + 0.07 * k, y, z + 6.2 * k), (x, y, z + 9.6 * k)], [(0, 0), (1, 0), (1, 1)], 'fer', (0, -1, 0))

    def cour(self, y=-24.5):
        """Le portail, percé ; piliers à vase, grilles de fer, murs courbes jusqu'aux ailes. Rend les pieds [(x0, y0, x1, y1)]."""
        m, r, zs, e = 5.1, 2.05, 3.75, 2.2; F = lambda P: self.face([(p[0] - m, y, p[1]) for p in P], P, 'portail', (0, -1, 0)); C = [(m - r * math.cos(math.pi * k / 8), zs + r * math.sin(math.pi * k / 8)) for k in range(9)]
        F([(0.3, 0), (m - r, 0), (m - r, zs), (0.3, zs)]); F([(m + r, 0), (9.9, 0), (9.9, zs), (m + r, zs)]); F([(0.3, zs), *C[:5], (m, 7.2), (0.3, 7.2)]); F([(m, 7.2), *C[4:], (9.9, zs), (9.9, 7.2)])
        T = [(0.5, 7.2), (9.7, 7.2), (9.7, 9.3), (9.35, 9.5), (9.05, 12.1), (8.55, 12.1), (8.25, 9.5), (7.9, 9.5), (7.2, 10.75), (6.2, 11.3), (4.0, 11.3), (3.0, 10.75), (2.3, 9.5), (1.95, 9.5), (1.65, 12.1), (1.15, 12.1), (0.85, 9.5), (0.5, 9.3)]
        for P in (T[:3] + T[3:4] + T[6:7] + [(7.9, 9.5), (2.3, 9.5)] + T[16:], T[3:7], T[7:13], T[13:17]): F(P)
        for a, b in zip(C, C[1:]): self.face([(a[0] - m, y, a[1]), (b[0] - m, y, b[1]), (b[0] - m, y + e, b[1]), (a[0] - m, y + e, a[1])], [(0, 1), (0.8, 1), (0.8, 2), (0, 2)], 'pilier', (m - (a[0] + b[0]) / 2, 0, 3.5 - (a[1] + b[1]) / 2), True)
        for x, sg in ((-4.8, -1), (4.8, 1), (-r, 1), (r, -1)): z = 7.2 if abs(x) > 3 else zs; self.face([(x, y, 0), (x, y + e, 0), (x, y + e, z), (x, y, z)], [(0, 0.8), (1.2, 0.8), (1.2, 3), (0, 3)], 'pilier', (sg, 0, 0), abs(x) < 3)
        self.bandeau([(-4.8, y + e), (-4.8, y), (4.8, y), (4.8, y + e)], 0, [('corniche', 0.05, 6.6, 0.55, 6.9, 0.6, 0.95), ('corniche', 0.55, 6.9, 0.6, 7.25, 0.95, 1.7)])
        for s in (-1, 1):
            for x in (5.6, 10.6): self.boite(s * x - 0.6, -22.4, s * x + 0.6, -21.2, 0, 4.7, 'pilier')
            for k in range(13): x = s * (6.4 + 3.6 * k / 12); self.barreau(x, -21.8, 0.1, 3.9, 0.035)
            for z in (0.5, 1.5, 3.3): self.face([(s * 6.2, -21.8, z), (s * 10.0, -21.8, z), (s * 10.0, -21.8, z + 0.09), (s * 6.2, -21.8, z + 0.09)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'fer', (0, -1, 0))
            P = [(s * 11.2, -20.8), (s * 13.2, -18.3), (s * 14.8, -15.0), (s * 15.5, -12.4), (s * 15.6, -9.6)]; P = P if s > 0 else P[::-1]
            for i, (a, b) in enumerate(zip(P, P[1:])): self.pan(a, b, 0, 3.4, 'muret', (2.75 * i, 2.75 * i + 2.75))
        for k in range(9): self.barreau(-1.9 + 3.8 * k / 8, y + 1.2, 0, 3.2)
        for x, z in ((-11.0, -23.2), (11.3, -23.2), (32.2, -26.0), (-27.5, -24.0)): self.candelabre(x, z)

    def barreau(self, x, y, z0, z1, l=0.03): self.face([(x - l, y, z0), (x + l, y, z0), (x + l, y, z1), (x - l, y, z1)], [(0, 0), (1, 0), (1, 1), (0, 1)], 'fer', (0, -1, 0))

    def candelabre(self, x, y):
        """Fût de fonte à socle et lanterne, comme ceux qui bordent l'édifice (places du relevé, dessin simplifié)."""
        self.boite(x - 0.28, y - 0.28, x + 0.28, y + 0.28, 0, 1.0, 'fer'); self.barreau(x, y, 1.0, 4.4, 0.09); self.barreau(x, y, 5.15, 5.5, 0.12)
        self.face([(x - 0.16, y, 4.4), (x + 0.16, y, 4.4), (x + 0.3, y, 5.15), (x - 0.3, y, 5.15)], [(1.5, 0.5), (1.9, 0.5), (1.9, 0.8), (1.5, 0.8)], 'souche', (0, -1, 0))

    def pavillons(self):
        """Les deux rotondes de côté, loin derrière : fût, corniche, dôme de zinc à œils-de-bœuf."""
        for s in (-1, 1):
            x, y, r = s * 40.0, 70.0, 7.6; A = [math.pi * 2 * k / 12 for k in range(13)]
            for a, b in zip(A, A[1:]):
                p, q = (x + r * math.cos(a), y + r * math.sin(a)), (x + r * math.cos(b), y + r * math.sin(b)); n = (math.cos((a + b) / 2), math.sin((a + b) / 2))
                if n[1] > 0.3: continue
                self.pan(p, q, 0, 24.0, 'ordre0'); self.face([(*p, 24), (*q, 24), (*q, 25.6), (*p, 25.6)], [(0, 0), (4, 0), (4, 1.7), (0, 1.7)], 'corniche', (*n, 0))
                for (r0, z0), (r1, z1), w0, w1 in (((r, 25.6), (6.9, 31.0), 0, 5.5), ((6.9, 31.0), (4.3, 35.2), 5.5, 9.5), ((4.3, 35.2), (0.9, 37.2), 9.5, 12)): self.face([(x + r0 * math.cos(a), y + r0 * math.sin(a), z0), (x + r0 * math.cos(b), y + r0 * math.sin(b), z0), (x + r1 * math.cos(b), y + r1 * math.sin(b), z1), (x + r1 * math.cos(a), y + r1 * math.sin(a), z1)], [(0, w0), (4, w0), (4, w1), (0, w1)], 'dome', (*n, 0.5 if z0 < 30 else 1.2))

    def batir(self):
        """Tout ; rend les pieds de murs [(x0, y0, x1, y1, nx, ny)] dans le repère du lieu."""
        G = self.administration(); self.scene(); self.cour(); self.pavillons(); pieds = [(*a, *b) for a, b in zip(G, G[1:])] + [(-4.8, -24.5, -2.05, -24.5), (2.05, -24.5, 4.8, -24.5)]; r = []
        for x0, y0, x1, y1 in pieds: a, b = self.R.p(x0, y0), self.R.p(x1, y1); L = math.dist(a, b); r.append((*a, *b, (b[1] - a[1]) / L, -(b[0] - a[0]) / L))
        return r


if __name__ == '__main__':
    import io, sys
    Image.open(io.BytesIO(textures()[0]['data'])).save(sys.argv[1])
