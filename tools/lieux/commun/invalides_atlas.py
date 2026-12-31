"""Feuilles d'`invalides` (T787) : les menuiseries, vitraux et sculptures plates (`invalides`, 1024 × 1024, la moitié basse pour les notables de l'étape 3) et la pierre d'appareil des grands murs
(`assises`, répétée). Tout est dessiné ici, en mètres, par le champ de hauteurs de l'Opéra (`opera.Relief`) ; proportions à l'estime d'après les
photos de docs/details-invalides.md, aucune n'est copiée. `NOMS` donne la taille de chaque carreau, que les façades étirent sur leurs baies."""
import math

import numpy as np

from opera import SUR, Relief
from zones_outils import webp

W, H, COTE = 1024, 1024, 512
# nom : (x, y du haut, largeur, hauteur en texels, largeur, hauteur en mètres)
CARREAUX = {
    'croisee': (0, 0, 128, 256, 1.4, 2.8), 'croisee_b': (128, 0, 128, 256, 1.4, 2.8), 'porte': (256, 0, 128, 256, 1.6, 3.2), 'portail': (384, 0, 176, 256, 4.4, 6.4), 'grand': (560, 0, 144, 256, 2.5, 4.4),
    'eglise': (704, 0, 112, 256, 1.8, 4.1), 'haute': (816, 0, 104, 256, 2.0, 4.9), 'cadran': (920, 0, 104, 104, 1.3, 1.3), 'horloge': (920, 104, 104, 104, 1.6, 1.6), 'nu': (920, 208, 104, 48, 1.0, 0.46),
    'armure': (0, 256, 176, 232, 2.6, 3.43), 'cartouche': (176, 256, 192, 164, 2.8, 2.4), 'balustres': (176, 420, 192, 80, 2.3, 0.96), 'tympan': (368, 256, 416, 128, 13.0, 4.0), 'bas': (368, 384, 224, 112, 4.4, 2.2),
    'denticules': (592, 384, 256, 40, 4.0, 0.625), 'modillons': (592, 424, 256, 40, 4.0, 0.625), 'guirlande': (784, 256, 160, 100, 2.4, 1.5), 'oculus': (944, 256, 80, 80, 1.6, 1.6), 'attique': (944, 336, 80, 80, 1.2, 1.2),
    # étape 3, le Dôme : champ de plomb entre deux côtes, vitrail, porte dorée, trophée d'armes, caissons, armes du fronton, festons, frise dorique ; la cour : mur des galeries
    'coupole': (0, 512, 192, 512, 5.2, 15.4), 'vitrail': (192, 512, 144, 288, 3.2, 6.4), 'doree': (336, 512, 152, 272, 4.2, 7.6), 'trophee': (488, 512, 128, 272, 2.7, 6.0), 'galerie': (616, 512, 272, 272, 5.6, 5.6), 'caissons': (888, 512, 136, 136, 4.9, 2.45),
    'armes': (192, 800, 400, 104, 14.0, 3.4), 'feston': (616, 784, 272, 72, 4.4, 1.15), 'frise': (616, 856, 408, 68, 6.0, 1.0)}
PALE, PIERRE, SALE = (222, 212, 188), (208, 196, 170), (182, 169, 144)
DORE, PLOMB = (222, 172, 66), (86, 82, 76)
MENUISERIE, BOIS, SOMBRE, VERRE = (196, 190, 174), (72, 58, 46), (40, 36, 32), (40, 46, 52)


class Carreau(Relief):
    """Un carreau de cette feuille : mêmes outils, même lumière que ceux de l'Opéra."""
    def __init__(self, nom, fond=PALE):
        _, _, w, h, self.L, self.Z = CARREAUX[nom]; self.nom, self.z0, self.w, self.hh, self.lum = nom, 0.0, w * SUR, h * SUR, self.LUM; self.kx, self.kz = self.w / self.L, self.hh / self.Z
        self.h = np.zeros((self.hh, self.w)); self.c = np.ones((self.hh, self.w, 3)) * np.array(fond, float); self.m = np.zeros((self.hh, self.w)); self.r = np.random.RandomState(sum(map(ord, nom)))
        self.X = (np.arange(self.w) + 0.5) / self.kx; self.Y = self.Z - (np.arange(self.hh) + 0.5) / self.kz; self.X2, self.Y2 = np.meshgrid(self.X, self.Y)

    def verre(self, x0, z0, x1, z1, clair=0.0):
        """Une vitre : le ciel dans le haut de la fenêtre, le noir de la pièce en bas, et chaque carreau un peu à sa façon."""
        k = ((z0 + z1) / 2) / self.Z; q = 0.75 + 0.5 * self.r.rand(); c = [v * (0.7 + 0.5 * k) * q + s * (0.05 + 0.26 * k * k + clair) for v, s in zip(VERRE, (150, 164, 178))]; self.r_(x0, z0, x1, z1, -0.03, c, 1.0)

    def vantaux(self, x0, z0, x1, z1, cols, rangs, bois=MENUISERIE, montant=0.075, fer=0.028, clair=0.0):
        """Deux vantaux à petits bois : `cols` carreaux de large et `rangs` de haut dans chacun."""
        self.r_(x0, z0, x1, z1, 0.0, bois); m = (x0 + x1) / 2
        for a, b in ((x0 + montant, m - montant * 0.7), (m + montant * 0.7, x1 - montant)):
            l, h = (b - a) / cols, (z1 - z0 - 2 * montant) / rangs
            for i in range(cols):
                for j in range(rangs): self.verre(a + i * l + fer / 2, z0 + montant + j * h + fer / 2, a + (i + 1) * l - fer / 2, z0 + montant + (j + 1) * h - fer / 2, clair)
        self.r_(m - 0.018, z0, m + 0.018, z1, 0.03)

    def panneaux(self, x0, z0, x1, z1, rangs, e=0.05):
        """Menuiserie pleine à cadres."""
        for i in range(rangs):
            a, b = z0 + (z1 - z0) * i / rangs + e, z0 + (z1 - z0) * (i + 1) / rangs - e; self.r_(x0 + e, a, x1 - e, b, 0.035, plus=True); self.r_(x0 + 2 * e, a + e, x1 - 2 * e, b - e, -0.05, plus=True)

    def disque(self, x, z, r, h=None, c=None, m=None): self._pose(np.hypot(self.X2 - x, self.Y2 - z) < r, h, c, m, False)


def carreaux():
    r = []
    for nom, clair in (('croisee', 0.0), ('croisee_b', 0.05)):
        R = Carreau(nom, MENUISERIE); R.vantaux(0, 0, 1.4, 2.05, 2, 5, clair=clair); R.vantaux(0, 2.05, 1.4, 2.8, 2, 2, clair=clair); R.r_(0, 2.0, 1.4, 2.1, 0.05)
        if nom == 'croisee_b':                                                  # rideaux tirés aux deux tiers
            q = (R.m > 0.5) & (R.Y2 < 2.0) & (np.abs(R.X2 - 0.7) > 0.24); R.c[q] = R.c[q] * 0.35 + np.array([150, 146, 134]) * 0.55
        r.append(R)
    R = Carreau('attique', MENUISERIE); R.vantaux(0, 0, 1.2, 1.2, 2, 3); r.append(R)
    R = Carreau('haute', MENUISERIE); R.vantaux(0, 0, 2.0, 3.5, 3, 8); R.vantaux(0, 3.5, 2.0, 4.9, 3, 3); R.r_(0, 3.42, 2.0, 3.56, 0.06); r.append(R)
    R = Carreau('grand', BOIS); R.r_(0, 0, 2.5, 0.8, 0.0); [R.panneaux(a, 0.05, a + 1.2, 0.8, 1) for a in (0.03, 1.27)]; R.vantaux(0, 0.8, 2.5, 3.0, 3, 5, BOIS); R.vantaux(0, 3.0, 2.5, 4.4, 3, 3, BOIS); R.r_(0, 2.94, 2.5, 3.08, 0.07); r.append(R)
    R = Carreau('porte', BOIS); [R.panneaux(a, 0.05, a + 0.76, 2.45, 3) for a in (0.03, 0.81)]; R.vantaux(0, 2.5, 1.6, 3.2, 3, 2, BOIS); R.r_(0, 2.44, 1.6, 2.56, 0.06); R.r_(0.785, 0, 0.815, 2.45, 0.05); r.append(R)
    R = Carreau('portail', (78, 62, 48)); [R.panneaux(a, 0.1, a + 2.1, 4.3, 3, 0.09) for a in (0.08, 2.22)]; R.r_(2.17, 0, 2.23, 4.35, 0.08); R.filet(4.3, 0.3, 0.16); R.r_(0, 4.6, 4.4, 6.4, 0.0, (70, 56, 44))
    for i in range(9): w = math.pi * (i + 0.5) / 9; R.bosse(2.2 + 1.25 * math.cos(w), 4.62 + 1.05 * math.sin(w), 0.62, 0.1, 0.09, rot=w)
    R.bosse(2.2, 4.9, 0.42, 0.42, 0.16); [R.bosse(x, z, 0.16, 0.3, 0.1) for x in (1.13, 3.27) for z in (0.8, 2.2, 3.6)]; r.append(R)
    R = Carreau('bas', (92, 74, 56)); R.bosse(2.2, 0.85, 0.62, 0.8, 0.22); R.anneau(2.2, 0.85, 0.5, 0.62, 0.05)
    for s in (-1, 1): [R.bosse(2.2 + s * (0.75 + 0.3 * k), 0.95 - 0.16 * k, 0.12, 0.72 - 0.08 * k, 0.14, None, -s * (0.5 + 0.18 * k)) for k in range(4)]; R.bosse(2.2 + s * 1.2, 0.22, 0.75, 0.16, 0.12)
    R.filet(0, 0.12, 0.08); r.append(R)
    # vitraux clairs à losanges : plomb et armature de fer
    R = Carreau('eglise', (58, 58, 58)); q = np.zeros_like(R.h, bool); a, b = (R.X2 + 0.62 * R.Y2) % 0.2, (R.X2 - 0.62 * R.Y2) % 0.2; q = (a > 0.018) & (b > 0.018) & (R.X2 % 0.6 > 0.035) & (R.Y2 % 0.68 > 0.04)
    i, j = np.floor((R.X2 + 0.62 * R.Y2) / 0.2).astype(int), np.floor((R.X2 - 0.62 * R.Y2) / 0.2).astype(int); T = 0.8 + 0.4 * R.r.rand(64, 64); t = T[i % 64, j % 64]; k = (R.Y2 / R.Z)[..., None]; R.c[q] = (np.array([62, 70, 74]) * t[..., None] * (0.8 + 0.7 * k))[q]; R.m[q] = 1.0; r.append(R)
    R = Carreau('oculus', MENUISERIE); R.disque(0.8, 0.8, 0.76, -0.03, VERRE, 1.0); q = (R.m > 0.5); R.c[q] *= (0.8 + 0.5 * R.Y2[q] / 1.6)[:, None]
    for i in range(4): w = math.pi * i / 4; u = np.abs((R.X2 - 0.8) * math.sin(w) - (R.Y2 - 0.8) * math.cos(w)) < 0.022; R._pose(u, 0.0, MENUISERIE, 0.0, False)
    R._pose(np.abs(np.hypot(R.X2 - 0.8, R.Y2 - 0.8) - 0.34) < 0.025, 0.0, MENUISERIE, 0.0, False); r.append(R)
    # cadran solaire et horloge
    R = Carreau('cadran', PALE); R.r_(0.05, 0.05, 1.25, 1.25, 0.05); R.r_(0.13, 0.13, 1.17, 1.17, 0.02, (214, 206, 186))
    for i in range(13):
        w = math.pi * (1 + i / 12); u, v = math.cos(w), math.sin(w); q = (np.abs((R.X2 - 0.65) * v - (R.Y2 - 1.0) * u) < 0.008) & ((R.X2 - 0.65) * u + (R.Y2 - 1.0) * v > 0.12); R.c[q & (R.h < 0.04)] = (96, 84, 70)
    R.poly([(0.63, 1.0), (0.67, 1.0), (0.78, 0.5), (0.75, 0.5)], 0.06, SOMBRE); r.append(R)
    R = Carreau('horloge', PALE); R.anneau(0.8, 0.8, 0.66, 0.8, 0.09); R.disque(0.8, 0.8, 0.64, 0.02, (226, 220, 204))
    for i in range(12): w = math.pi * i / 6; R.poly([(0.8 + p * math.cos(w) - s * math.sin(w), 0.8 + p * math.sin(w) + s * math.cos(w)) for p, s in ((0.44, -0.025), (0.58, -0.025), (0.58, 0.025), (0.44, 0.025))], None, (54, 48, 44))
    for w, l, e in ((1.9, 0.34, 0.035), (0.55, 0.5, 0.025)): R.poly([(0.8 + p * math.cos(w) - s * math.sin(w), 0.8 + p * math.sin(w) + s * math.cos(w)) for p, s in ((-0.08, -e), (l, -e * 0.4), (l, e * 0.4), (-0.08, e))], 0.04, (40, 36, 34))
    r.append(R); r.append(Carreau('nu', PALE))
    # lucarne nord : une armure de pierre, l'œil ovale dans la cuirasse
    R = Carreau('armure', PALE); m = 1.3; R.r_(0.3, 0, 2.3, 0.36, 0.3); R.filet(0.3, 0.12, 0.12, 0.25, 2.35)
    for s in (-1, 1):
        for k in range(3): x = m + s * (0.62 + 0.24 * k); R.poly([(x - 0.05, 0.6), (x + 0.05, 0.6), (x + s * 0.3 + 0.07, 2.72 - 0.3 * k), (x + s * 0.3 - 0.07, 2.72 - 0.3 * k)], 0.06)
        [R.bosse(m + s * (0.16 + 0.27 * k), 0.68 - 0.04 * k, 0.2, 0.36, 0.42 - 0.06 * k, None, s * 0.12 * k) for k in range(3)]; R.bosse(m + s * 0.78, 1.98, 0.34, 0.36, 0.42); [R.bosse(m + s * 0.8, 1.98 - 0.12 * k, 0.36, 0.09, 0.09) for k in range(3)]; R.bosse(m + s * 0.92, 1.4, 0.21, 0.52, 0.34, None, s * 0.14); R.bosse(m + s * 0.72, 0.98, 0.32, 0.16, 0.38, None, -s * 0.5)
    R.bosse(m, 1.42, 0.7, 0.86, 0.62); R.bosse(m, 2.16, 0.36, 0.2, 0.52); R.bosse(m, 2.52, 0.33, 0.42, 0.66); [R.r_(m - 0.24, 2.46 + 0.1 * k, m + 0.24, 2.5 + 0.1 * k, -0.1, plus=True) for k in range(3)]; [R.bosse(m + 0.14 * (k - 2), 3.02 - 0.05 * abs(k - 2), 0.13, 0.36, 0.34, None, -0.25 * (k - 2)) for k in range(5)]
    d = np.hypot((R.X2 - m) / 0.33, (R.Y2 - 1.4) / 0.47); R._pose((d >= 1) & (d < 1.28), 0.09, None, None, True); R._pose(d < 1, 0.3, VERRE, 1.0, False); R._pose((d < 1) & ((np.abs(R.X2 - m) < 0.018) | (np.abs(R.Y2 - 1.4) < 0.018)), 0.33, MENUISERIE, 0.0, False); r.append(R)
    # lucarne de la cour : un cartouche ovale entre des drapeaux et des armes
    R = Carreau('cartouche', PALE); m = 1.4; R.r_(0.1, 0, 2.7, 0.24, 0.3); R.filet(0.2, 0.1, 0.1, 0.05, 2.75)
    for s in (-1, 1):
        for k in range(4): R.bosse(m + s * (0.66 + 0.17 * k), 1.12 - 0.14 * k, 0.13, 0.86 - 0.13 * k, 0.28 - 0.04 * k, None, -s * (0.3 + 0.2 * k))
        R.bosse(m + s * 0.72, 0.42, 0.46, 0.22, 0.34, None, s * 0.3); R.bosse(m + s * 1.12, 0.36, 0.22, 0.22, 0.3)
    R.bosse(m, 1.08, 0.72, 0.92, 0.4); R.bosse(m, 1.98, 0.3, 0.3, 0.5); [R.bosse(m + 0.13 * k, 2.2, 0.1, 0.18, 0.3, None, -0.4 * k) for k in (-1, 0, 1)]
    d = np.hypot((R.X2 - m) / 0.42, (R.Y2 - 1.05) / 0.56); R._pose((d >= 1) & (d < 1.26), 0.1, None, None, True); R._pose(d < 1, 0.14, VERRE, 1.0, False); R._pose((d < 1) & ((np.abs(R.X2 - m) < 0.02) | (np.abs((R.Y2 - 1.05) % 0.36 - 0.18) < 0.014)), 0.17, MENUISERIE, 0.0, False); r.append(R)
    R = Carreau('balustres', SOMBRE); R.h[:] = -0.3
    for i in range(8):
        x = (i + 0.5) * 2.3 / 8; e = np.interp(R.Y2, [0, 0.12, 0.16, 0.34, 0.6, 0.74, 0.8, 0.96], [0.1, 0.1, 0.055, 0.105, 0.05, 0.05, 0.09, 0.1]); u = (R.X2 - x) / e; q = np.abs(u) < 1; R._pose(q, 0.14 * np.sqrt(np.clip(1 - u * u, 0, 1)) - 0.06, PALE, None, False)
    r.append(R)
    # tympan de la cour : un oculus entre des trophées couchés (le triangle dessiné coupe les coins)
    R = Carreau('tympan', PIERRE); m = 6.5; R.pierres(0.5, 1.3, 0.03)
    for s in (-1, 1):
        for k in range(16): R.bosse(m + s * (1.55 + 0.27 * k + 0.08 * math.sin(k * 2.4)), 0.95 - 0.045 * k + 0.22 * math.sin(k * 1.9) * (1 - k / 18), 0.17 + 0.05 * (k % 3), max(0.16, 0.72 - 0.045 * k), 0.34, PALE, s * (-0.9 + 0.7 * math.sin(k * 1.3)))
        [R.bosse(m + s * (1.9 + 0.85 * k), 0.5, 0.36, 0.36, 0.4, PALE) for k in range(4)]; [R.bosse(m + s * (1.25 + 0.05 * k), 2.1 - 0.22 * k, 0.24, 0.2, 0.25, PALE) for k in range(6)]
    R.anneau(m, 1.55, 0.78, 1.0, 0.18, PALE); R.disque(m, 1.55, 0.78, -0.1, VERRE, 1.0); [R._pose((np.abs((R.X2 - m) * a + (R.Y2 - 1.55) * b) < 0.035) & (R.m > 0.5), -0.05, MENUISERIE, 0.0, False) for a, b in ((1, 0), (0, 1))]; R.bosse(m, 2.75, 0.4, 0.3, 0.3, PALE); r.append(R)
    for nom, n, e in (('denticules', 16, 0.09), ('modillons', 6, 0.2)):
        R = Carreau(nom, PALE); R.c *= 0.97; R.filet(0.0, 0.1, 0.05); R.r_(0, 0.5, 4.0, 0.625, e + 0.05); q = ((R.X2 / 4.0 * n) % 1.0 > (0.36 if n > 10 else 0.62)) & (R.Y2 > 0.2) & (R.Y2 < 0.5); R.h[q] = e; r.append(R)
    R = Carreau('guirlande', PALE); R.r_(0, 0, 2.4, 0.16, 0.12); R.r_(0, 1.32, 2.4, 1.5, 0.12); R.filet(0.16, 0.08, 0.06); R.filet(1.24, 0.08, 0.06)
    for k in range(13): x = 0.12 + 2.16 * k / 12; z = 0.98 - 0.52 * math.sin(math.pi * k / 12); [R.bosse(x + dx, z + dz, 0.13, 0.12, 0.16, None, 0.6 * k) for dx, dz in ((0, 0), (0.05, 0.1), (-0.05, -0.08))]
    R.bosse(0.06, 0.86, 0.12, 0.3, 0.16); R.bosse(2.34, 0.86, 0.12, 0.3, 0.16); r.append(R)
    return {q.nom: q.rendre() for q in r + notables()}


def _faisceau(R, x, z, k, c, r):
    """Des armes en gerbe : drapeaux, piques et palmes de part et d'autre d'un casque sur une cuirasse, un bouclier rond dessous."""
    for s in (-1, 1):
        for i in range(4): w = 0.35 + 0.34 * i + 0.08 * r.randn(); l = k * (0.98 - 0.12 * i); R.bosse(x + s * math.sin(w) * l * 0.62, z + 0.25 * k + math.cos(w) * l * 0.55, 0.13 * k, 0.5 * l, 0.12 * k, c, -s * w)
        R.bosse(x + s * 0.42 * k, z - 0.32 * k, 0.3 * k, 0.14 * k, 0.14 * k, c, s * 0.7); R.bosse(x + s * 0.3 * k, z + 0.22 * k, 0.15 * k, 0.17 * k, 0.16 * k, c)
    R.bosse(x, z, 0.32 * k, 0.4 * k, 0.24 * k, c); R.bosse(x, z + 0.55 * k, 0.2 * k, 0.24 * k, 0.3 * k, c); R.bosse(x, z + 0.8 * k, 0.24 * k, 0.1 * k, 0.24 * k, c); R.bosse(x, z - 0.62 * k, 0.26 * k, 0.26 * k, 0.2 * k, c); R.anneau(x, z - 0.62 * k, 0.17 * k, 0.21 * k, 0.05 * k)


def notables():
    """Les carreaux de l'étape 3."""
    r = []
    # un champ de la coupole : tables de plomb, chute de trophées dorés qui s'amincit vers le haut (le carreau suit le champ, pincé par la géométrie), deux lucarnes rondes cachées dans l'or
    R = Carreau('coupole', PLOMB); m = 2.6; g = np.random.RandomState(12); R.c *= (1 + 0.05 * g.randn(1, R.w // 24 + 1).repeat(24, 1)[:, :R.w])[..., None]
    for z in np.arange(1.1, 15.4, 1.1): R.filet(z, 0.06, 0.03)
    for x in (0.12, 5.08): R.r_(x - 0.12, 0, x + 0.12, 15.4, 0.1, DORE)
    for z in np.arange(0.3, 15.4, 0.55): [R.bosse(x, z, 0.1, 0.16, 0.1) for x in (0.12, 5.08)]
    _faisceau(R, m, 1.9, 1.75, DORE, g); _faisceau(R, m, 5.4, 1.9, DORE, g); _faisceau(R, m, 8.9, 1.75, DORE, g); _faisceau(R, m, 12.0, 1.4, DORE, g)
    for z in (3.6, 7.15, 10.45): R.bosse(m, z, 0.95, 0.24, 0.2, DORE); [R.bosse(m + s * 1.1, z - 0.2, 0.2, 0.42, 0.2, DORE, s * 0.4) for s in (-1, 1)]
    for z, k in ((4.55, 0.42), (11.0, 0.36)): R.anneau(m, z, k, k + 0.16, 0.14, DORE); R.disque(m, z, k, -0.1, (22, 22, 24))
    R.bosse(m, 14.2, 0.55, 0.7, 0.2, DORE); [R.bosse(m + s * 0.7, 13.9, 0.24, 0.5, 0.16, DORE, s * 0.7) for s in (-1, 1)]; r.append(R)
    # grande fenêtre du Dôme : verre verdâtre à petits plombs, barres de fer, bordure claire
    R = Carreau('vitrail', (92, 96, 90)); q = (R.X2 % 0.2 > 0.022) & (R.Y2 % 0.27 > 0.022); T = 0.72 + 0.56 * R.r.rand(64, 64); t = T[(R.X2 / 0.2).astype(int) % 64, (R.Y2 / 0.27).astype(int) % 64]; k = R.Y2 / R.Z
    R.c[q] = (np.array([116, 128, 120]) * (t * (0.78 + 0.6 * k))[..., None])[q]; R.m[q] = 0.7
    for x in (0.8, 1.6, 2.4): R.r_(x - 0.03, 0, x + 0.03, 6.4, 0.05, (44, 46, 46), 0.0)
    for z in np.arange(0.8, 6.4, 0.8): R.r_(0, z - 0.025, 3.2, z + 0.025, 0.05, (44, 46, 46), 0.0)
    R.r_(0, 0, 0.1, 6.4, 0.06, (92, 90, 80), 0.0); R.r_(3.1, 0, 3.2, 6.4, 0.06, (92, 90, 80), 0.0); r.append(R)
    # porte dorée : médaillon rond en haut de chaque vantail, petit panneau, grand ovale
    R = Carreau('doree', DORE); R.r_(0, 7.2, 4.2, 7.6, 0.12, DORE); R.r_(2.07, 0, 2.13, 7.2, -0.12, (60, 42, 22))
    for x in (1.06, 3.14):
        for z0, z1 in ((0.25, 3.5), (3.75, 4.95), (5.2, 6.95)): R.r_(x - 0.92, z0, x + 0.92, z1, 0.08, plus=True); R.r_(x - 0.8, z0 + 0.12, x + 0.8, z1 - 0.12, -0.12, (170, 126, 56), plus=True)
        R.anneau(x, 6.08, 0.56, 0.76, 0.16, DORE); R.disque(x, 6.08, 0.56, 0.0, (196, 148, 58)); R.bosse(x, 6.08, 0.32, 0.42, 0.18, DORE); R.bosse(x, 4.35, 0.6, 0.34, 0.16, DORE)
        d = np.hypot((R.X2 - x) / 0.58, (R.Y2 - 1.88) / 1.32); R._pose((d >= 0.86) & (d < 1.05), 0.14, DORE, None, False); R.bosse(x, 1.9, 0.34, 0.7, 0.18, DORE); [R.bosse(x + s * 0.2, 1.3, 0.1, 0.4, 0.1, DORE, s * 0.4) for s in (-1, 1)]
    r.append(R)
    # table à trophée d'armes suspendu
    R = Carreau('trophee', PIERRE); m = 1.35; R.r_(0.0, 0, 2.7, 6.0, 0.0); [R.r_(a, 0, b, 6.0, 0.1, PALE) for a, b in ((0, 0.14), (2.56, 2.7))]; [R.r_(0, a, 2.7, b, 0.1, PALE) for a, b in ((0, 0.14), (5.86, 6.0))]; g = np.random.RandomState(5)
    _faisceau(R, m, 3.5, 1.15, PALE, g); _faisceau(R, m, 1.75, 0.95, PALE, g); [R.bosse(m + s * 0.14 * k, 5.3 - 0.12 * k, 0.12, 0.2, 0.12, PALE, s * 0.6) for s in (-1, 1) for k in range(4)]; R.bosse(m, 0.62, 0.2, 0.4, 0.14, PALE); r.append(R)
    # le mur des galeries de la cour : soubassement, panneau encadré, plaque de marbre gravée (texte illisible)
    R = Carreau('galerie', (206, 186, 150)); R.r_(0, 0, 5.6, 0.95, 0.07, (196, 184, 158)); R.filet(0.9, 0.12, 0.07); R.filet(4.95, 0.14, 0.08); R.r_(0, 5.15, 5.6, 5.6, 0.03, (212, 200, 172)); g = R.r
    b = np.repeat(np.repeat(g.randn(18, 18), R.hh // 18 + 1, 0), R.w // 18 + 1, 1)[:R.hh, :R.w]; R.c *= (1 + 0.012 * b)[..., None]; R.c *= (0.9 + 0.1 * np.clip(R.Y2 / 1.6, 0, 1))[..., None]
    for x0, x1 in ((0.35, 5.25),):
        for e, h in ((0.0, 0.05), (0.09, -0.05)): R.r_(x0 + e, 1.25 + e, x1 - e, 4.7 - e, h, plus=True)
    R.r_(1.9, 2.1, 3.7, 3.6, 0.07, (226, 222, 212)); R.r_(1.98, 2.18, 3.62, 3.52, 0.06)
    for i in range(7): l = 0.62 if i == 0 else 0.7 * (0.7 + 0.3 * g.rand()); z = 3.36 - 0.17 * i; q = (np.abs(R.X2 - 2.8) < l) & (np.abs(R.Y2 - z) < 0.028) & (np.sin(R.X2 * 70 + i * 2) > -0.4); R.c[q] = (150, 128, 84)
    r.append(R)
    # demi-coupole à caissons au-dessus de la fenêtre du milieu
    R = Carreau('caissons', (196, 172, 118)); x, z = R.X2 - 2.45, R.Y2; d, w = np.hypot(x, z), np.arctan2(z, x); a = (w / math.pi * 9) % 1; e = (np.clip(d, 0.01, 2.45) / 2.45 * 4) % 1; q = (a > 0.16) & (a < 0.84) & (e > 0.18) & (e < 0.82) & (d > 0.6); R.h[q] = -0.12; R.c[q] = (168, 134, 74); R.bosse(2.45, 0.3, 0.42, 0.42, 0.2, DORE)
    for i in range(9):
        for j in (1, 2, 3): u, v = math.pi * (i + 0.5) / 9, 2.45 * (j + 0.5) / 4; R.bosse(2.45 + v * math.cos(u), v * math.sin(u), 0.1, 0.1, 0.1, DORE)
    r.append(R)
    # fronton sud : deux écus couronnés entre des palmes
    R = Carreau('armes', PIERRE); m = 7.0; R.pierres(0.6, 1.5, 0.03)
    for s in (-1, 1):
        for k in range(9): R.bosse(m + s * (1.5 + 0.36 * k), 0.95 - 0.07 * k + 0.1 * math.sin(3 * k), 0.17, 0.62 - 0.045 * k, 0.24, PALE, -s * (0.7 + 0.09 * k))
        R.bosse(m + s * 0.55, 1.25, 0.5, 0.66, 0.34, PALE, s * 0.12); R.anneau(m + s * 0.55, 1.25, 0.3, 0.36, 0.05); R.bosse(m + s * 1.35, 0.5, 0.5, 0.3, 0.3, PALE)
    R.bosse(m, 2.18, 0.5, 0.26, 0.36, PALE); [R.bosse(m + 0.2 * k, 2.45, 0.08, 0.2, 0.26, PALE) for k in (-2, -1, 0, 1, 2)]; r.append(R)
    # feston entre deux chapiteaux
    R = Carreau('feston', PIERRE); R.r_(0, 1.03, 4.4, 1.15, 0.08, PALE)
    for i in range(3):
        a = 0.2 + 1.35 * i
        for k in range(11): R.bosse(a + 1.3 * k / 10, 0.86 - 0.42 * math.sin(math.pi * k / 10), 0.12, 0.11, 0.16, PALE, 0.5 * k)
    for i in range(4): R.bosse(0.2 + 1.34 * i, 0.72, 0.1, 0.32, 0.16, PALE); R.bosse(0.2 + 1.34 * i, 0.96, 0.15, 0.1, 0.2, PALE)
    r.append(R)
    # frise dorique : triglyphes, et tour à tour un trophée, un écu fleuronné
    R = Carreau('frise', PIERRE); R.filet(0.0, 0.07, 0.06); R.filet(0.9, 0.09, 0.08)
    for i in range(4):
        x = 0.38 + 1.5 * i; R.r_(x - 0.34, 0.08, x + 0.34, 0.9, 0.13, PALE); [R.r_(x + v - 0.045, 0.1, x + v + 0.045, 0.8, -0.1, plus=True) for v in (-0.17, 0.0, 0.17)]; u = x + 0.75
        if i % 2: R.bosse(u, 0.5, 0.26, 0.3, 0.16, PALE); R.anneau(u, 0.5, 0.16, 0.2, 0.05)
        else: [R.bosse(u + s * 0.13, 0.48, 0.06, 0.36, 0.1, PALE, -s * 0.6) for s in (-1, 1)]; R.bosse(u, 0.42, 0.15, 0.18, 0.14, PALE); R.bosse(u, 0.68, 0.12, 0.12, 0.16, PALE)
    r.append(R)
    return r


def assises():
    """Pierre d'appareil de 5,12 × 4 m qui se répète : huit assises de 50 cm, blocs de longueurs inégales, joints fins, coulures et grain."""
    n = COTE; r = np.random.RandomState(787); y, x = np.mgrid[0:n, 0:n]; t = np.ones((n, n)); ch = np.zeros((n, n)); a = n // 8
    for i in range(8):
        coupes = [round((k + 0.5 * (i % 2) + r.uniform(-0.13, 0.13)) * n / 4) for k in range(4)]; bande = (y // a) == i
        for u, v in zip(coupes, coupes[1:] + [coupes[0] + n]):
            q = bande & ((((x - u) % n) < (v - u))); t[q] *= 1 + 0.025 * r.randn(); ch[q] += 0.007 * r.randn()
            j = bande & (((x - u) % n) < 1.5); t[j] *= 0.80
        t[(y % a == 0) & bande] *= 0.76; t[(y % a == 1) & bande] *= 0.9; t[(y % a == a - 1) & bande] *= 1.05
    def bruit(px, py):
        g = np.fft.rfft2(r.randn(n, n)); fy, fx = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]; b = np.fft.irfft2(g * np.exp(-2 * math.pi ** 2 * ((fx * px) ** 2 + (fy * py) ** 2)), (n, n)); return b / b.std()
    t *= 1 + 0.028 * bruit(0.7, 0.7) + 0.02 * bruit(14, 14) + 0.022 * bruit(4, 60) + 0.018 * bruit(60, 40); c = np.array(PIERRE, float) * t[..., None]; c[..., 0] *= 1 + ch; c[..., 2] *= 1 - ch
    return np.clip(c, 0, 255).astype(np.uint8)


_FEUILLES = []


def textures():
    if not _FEUILLES:
        a, m = np.zeros((H, W, 3)) + np.array(PIERRE, float), np.zeros((H, W, 1))
        for n, (c, v) in carreaux().items(): x, y, w, h = CARREAUX[n][:4]; a[y:y + h, x:x + w], m[y:y + h, x:x + w] = c, v
        q = m.reshape(H // 4, 4, W // 4, 4, 1).mean((1, 3)); M = np.zeros((H // 4, W // 4, 4)); M[..., 1] = 235 - 165 * q[..., 0]; M[..., 2] = 120 * q[..., 0]; M[..., 3] = 255
        _FEUILLES.extend((np.clip(a, 0, 255).astype(np.uint8)[::-1].copy(), M.astype(np.uint8)[::-1].copy(), assises()[::-1].copy()))
    a, m, p = _FEUILLES; lisse = np.tile(np.array([0, 235, 0, 255], np.uint8), 16)
    return [dict(nom='invalides', l=W, h=H, c=0, data=webp(a, 84), srgb=1, type='image/webp', rep=0, aniso=8), dict(nom='invalides-m', l=W // 4, h=H // 4, c=4, data=m.tobytes(), plans=1, rep=0, aniso=2),
            dict(nom='assises', l=COTE, h=COTE, c=0, data=webp(p, 82), srgb=1, type='image/webp', rep=1, aniso=8), dict(nom='assises-m', l=4, h=4, c=4, data=lisse.tobytes(), rep=1, aniso=1)]


def uv(nom, a, b):
    """Du carreau `nom`, (0, 0) en bas à gauche et (1, 1) en haut à droite, à la feuille (son pied est en haut, comme les autres feuilles)."""
    x, y, w, h = CARREAUX[nom][:4]; return (x + 0.6 + (w - 1.2) * a) / W, 1 - (y + h - 0.6 - (h - 1.2) * b) / H


# teintes par exposition, calées sur captures contre les murs lisses du même lieu : (assises, baies)
EXPOSITIONS = dict(soleil=([1.9, 1.9, 2.0], [1.7, 1.7, 1.7]), ombre=([1.8, 1.65, 1.36], [1.6, 1.5, 1.25]), ciel=([2.3, 1.56, 0.86], [1.9, 1.35, 0.85]))
# `z-monument` : ce que `caches.py` sait élaguer
MATS = [dict(nom='z-monument-%s-%s' % (mat, ou), base='t38-vitres', tex={'map': im, 'roughnessMap': im + '-m', 'metalnessMap': im + '-m'}, coul=c)
        for ou, teintes in EXPOSITIONS.items() for mat, im, c in zip(('assises', 'baies'), ('assises', 'invalides'), teintes)]
