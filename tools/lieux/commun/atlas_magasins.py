"""Atlas des grands magasins (T386, T530), peint par le code : travées de fer et de verre, mosaïque, toits et arcades ; laque et granit des
rez-de-chaussée ; silhouettes et fonds des vitrines (`silhouettes.py`) ; enseignes inventées (`enseignes.py`). `CARREAUX` : place et taille de chaque carreau."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import enseignes as EN
import salete as SA
import silhouettes as SI
from zones_outils import webp

W, H, SUR = 1024, 912, 3
GAIN = 1.45                                                                      # T530 : les murs sont peints plus sombres et leur lumière montée d'autant, pour que les vitrines, peintes en plein, rayonnent
# nom : (largeur, hauteur en texels, largeur, hauteur en mètres)
MURS = {
    'porte': (128, 256, 1.75, 4.0), 'travee': (280, 160, 7.0, 4.0), 'rotonde': (156, 160, 3.9, 4.0), 'attique': (280, 160, 7.0, 4.0), 'pilastre': (60, 160, 1.5, 4.0), 'lucarne': (40, 160, 1.2, 4.0),
    'arcade': (72, 128, 3.1, 5.6), 'dome': (64, 128, 2.0, 6.0), 'toit': (160, 128, 8.5, 7.0), 'pierre': (88, 128, 2.9, 4.2), 'mosaique': (448, 96, 8.5, 1.8), 'corniche': (192, 96, 6.0, 1.5), 'balustre': (192, 96, 4.2, 1.2), 'pont': (192, 96, 6.0, 3.4),
    'laque': (88, 192, 1.8, 4.4), 'granit': (96, 144, 2.4, 4.4), 'flanc': (152, 176, 3.8, 4.4)}
ENS = {'ens-rouge': (448, 44, 9.0, 0.88), 'ens-or': (320, 40, 4.8, 0.6), 'ens-toile': (256, 32, 3.8, 0.475), 'ens-porte': (320, 40, 4.8, 0.6), 'ban-rouge': (64, 256, 1.1, 4.4), 'ban-verte': (64, 256, 1.1, 4.4)}


MARGE = {n: 4 for n in ('laque', 'granit', 'flanc', 'porte', *ENS)}                    # texels du bord recopiés autour d'un carreau sombre ou uni : de loin, ses voisins y déteignaient


def ranger(T, l, h):
    """Place des rectangles {nom: (l, h, …)} dans une feuille de l × h : le plus haut d'abord, au plus près du haut (rectangles libres maximaux)."""
    libres, r = [(0, 0, l, h)], {}
    for n in sorted(T, key=lambda n: (-T[n][1], -T[n][0], n)):
        g = MARGE.get(n, 0); a, b = T[n][0] + 2 * g, T[n][1] + 2 * g; x, y, *_ = min((q for q in libres if q[2] >= a and q[3] >= b), key=lambda q: (q[1], q[0])); r[n] = (x + g, y + g, *T[n]); L = []
        for u, v, w, k in libres:
            if x >= u + w or x + a <= u or y >= v + k or y + b <= v: L.append((u, v, w, k)); continue
            L += [q for q in ((u, v, x - u, k), (x + a, v, u + w - x - a, k), (u, v, w, y - v), (u, y + b, w, v + k - y - b)) if q[2] > 0 and q[3] > 0]
        libres = [q for i, q in enumerate(L) if not any(i != j and p[0] <= q[0] and p[1] <= q[1] and p[0] + p[2] >= q[0] + q[2] and p[1] + p[3] >= q[1] + q[3] and (p != q or j < i) for j, p in enumerate(L))]
    return r


CARREAUX = ranger({**MURS, **ENS, **{n: (q[0].shape[1], q[0].shape[0], q[1], q[2]) for n, q in SI.pieces().items()}}, W, H)
STONE, OR, VERT, BLEU = (214, 203, 181), (196, 152, 62), (44, 112, 104), (58, 104, 128)
MAT, VERRE, PEINT, METAL = (0, 235, 0), (0, 70, 140), (0, 170, 0), (0, 110, 60)
BRONZE, FER = (74, 60, 44), (52, 58, 60)


def uv(nom, a, b, c, d):
    """Rectangle d'un carreau : parts a..b en largeur, c..d en hauteur (0 = pied) ; un demi-texel de garde."""
    x, y, w, h, _, _ = CARREAUX[nom]; u = lambda k: (x + 0.75 + (w - 1.5) * k) / W; v = lambda k: 1 - (y + h - 0.75 - (h - 1.5) * k) / H
    return u(a), u(b), v(c), v(d)


class Carreau:
    def __init__(self, nom, fond, m=MAT):
        self.nom = nom; _, _, self.w, self.h, self.L, self.Z = CARREAUX[nom]; self.k = self.w * SUR / self.L, self.h * SUR / self.Z
        self.im, self.ms = Image.new('RGB', (self.w * SUR, self.h * SUR), fond), Image.new('RGB', (self.w * SUR, self.h * SUR), m); self.d, self.dm = ImageDraw.Draw(self.im), ImageDraw.Draw(self.ms)

    def p(self, x, z): return x * self.k[0], (self.Z - z) * self.k[1]

    def r(self, x0, z0, x1, z1, c, m=None):
        a, b = self.p(x0, z1), self.p(x1, z0); q = [*a, max(a[0], b[0] - 1), max(a[1], b[1] - 1)]; self.d.rectangle(q, fill=c); self.dm.rectangle(q, fill=m or MAT) if m else None

    def poly(self, P, c, m=None):
        q = [self.p(*v) for v in P]; self.d.polygon(q, fill=c); self.dm.polygon(q, fill=m) if m else None

    def rond(self, x, z, rx, rz, c, m=None):
        a, b = self.p(x - rx, z + rz), self.p(x + rx, z - rz); self.d.ellipse([*a, *b], fill=c); self.dm.ellipse([*a, *b], fill=m) if m else None

    def arc(self, x, z0, zs, ray, c, m=None):
        """Baie en plein cintre."""
        self.r(x - ray, z0, x + ray, zs, c, m); self.rond(x, zs, ray, ray, c, m)

    def degrade(self, x0, z0, x1, z1, bas, haut):
        """Lumière qui varie de `bas` (au pied) à `haut`."""
        a, b = self.p(x0, z1), self.p(x1, z0); q = tuple(int(round(v)) for v in (*a, *b)); t = np.asarray(self.im.crop(q), float); self.im.paste(Image.fromarray(np.clip(t * np.linspace(haut, bas, t.shape[0])[:, None, None], 0, 255).astype(np.uint8)), q[:2])

    def flou(self, r): self.im = self.im.filter(ImageFilter.GaussianBlur(r * SUR)); self.d = ImageDraw.Draw(self.im)

    def joints(self, dx, dz, c, ton=0.0, r=None, quinconce=True):
        n = 0; z = 0.0
        while z < self.Z - 0.01:
            x = -(dx / 2 if quinconce and n % 2 else 0.0)
            while x < self.L:
                if r is not None: k = 1 + ton * r.randn(); self.r(max(0, x), z, min(self.L, x + dx), z + dz, tuple(int(min(255, v * k)) for v in self.fond))
                x += dx
            z += dz; n += 1
        z, n = 0.0, 0
        while z < self.Z - 0.01:
            x = -(dx / 2 if quinconce and n % 2 else 0.0)
            while x < self.L: self.r(x, z, x + 0.03, z + dz, c); x += dx
            self.r(0, z, self.L, z + 0.035, c); z += dz; n += 1


def pierre(nom, fond, dx, dz, ton=0.03, joint=0.86, graine=1, m=MAT):
    c = Carreau(nom, fond, m); c.fond = fond; c.joints(dx, dz, tuple(int(v * joint) for v in fond), ton, np.random.RandomState(graine)); return c


def atlas(salete=False):
    """`salete` (T1270) : les carreaux de pierre, de fer et de toit salis (salete.py)."""
    L, r = [], np.random.RandomState(3)
    c = Carreau('porte', (228, 196, 140), VERRE)                                    # un vantail : hall éclairé derrière une glace et des fers dorés
    c.r(0, 0, 1.75, 4, (212, 176, 118), PEINT); c.r(0.1, 2.9, 1.65, 3.9, (236, 214, 164)); c.degrade(0, 0, 1.75, 2.9, 0.62, 1.1)
    for x, w, z in ((0.45, 0.3, 1.9), (1.2, 0.36, 2.2)): c.r(x, 0.1, x + w, z, (150, 112, 74)); c.r(x, 0.8, x + w, 0.9, (240, 214, 150))
    c.flou(1.2)
    for x0, x1, z0, z1 in ((0, 0.12, 0, 4), (1.63, 1.75, 0, 4), (0, 1.75, 0, 0.35), (0, 1.75, 2.75, 2.95), (0, 1.75, 3.85, 4), (0.84, 0.91, 0, 2.8)): c.r(x0, z0, x1, z1, BRONZE, METAL)
    for x in (0.72, 0.97): c.r(x, 0.95, x + 0.06, 1.75, (214, 176, 92), METAL)
    for k in range(5): c.d.arc([*c.p(0.12 + k * 0.32, 3.78), *c.p(0.36 + k * 0.32, 3.1)], 0, 360, fill=(170, 132, 64), width=SUR)
    L.append(c)

    def glace(c, x0, z0, x1, z1, s=0):
        """Grande vitre sombre : reflet du ciel en haut, plafonds éclairés et stores derrière."""
        rr = np.random.RandomState(int(x0 * 97 + z0 * 31 + s)); c.r(x0, z0, x1, z1, (50, 64, 74), VERRE); c.poly([(x0, z1), (x1, z1), (x1, z1 - (z1 - z0) * 0.35), (x0, z1 - (z1 - z0) * 0.6)], (92, 112, 124)); w = x1 - x0
        for k in range(3): x = x0 + w * (0.12 + 0.3 * k); c.r(x, z1 - 0.32, x + w * 0.18, z1 - 0.24, (238, 214, 160))
        for k in range(4): x = x0 + w * rr.rand() * 0.85; c.r(x, z0, x + 0.12 + 0.2 * rr.rand(), z0 + (z1 - z0) * (0.12 + 0.2 * rr.rand()), [(72, 74, 74), (64, 78, 86), (84, 78, 72)][k % 3])
    c = Carreau('travee', FER, METAL)                                              # trois baies de fer et de verre sur une allège ornée
    for k in range(3):
        x0 = 0.12 + k * 2.3; x1 = x0 + 2.16; glace(c, x0, 0.92, x1, 3.86, k); c.r(x0, 2.98, x1, 3.05, FER, METAL); c.r((x0 + x1) / 2 - 0.03, 0.92, (x0 + x1) / 2 + 0.03, 3.0, FER, METAL)
        c.r(x0, 0.14, x1, 0.8, (92, 104, 102), METAL); c.r(x0 + 0.08, 0.2, x1 - 0.08, 0.74, (66, 78, 78), METAL)
        for j in range(5): x = x0 + 0.28 + j * 0.4; c.rond(x, 0.47, 0.15, 0.2, OR); c.rond(x, 0.47, 0.08, 0.12, (66, 92, 92))
    c.r(0, 0, 7, 0.1, (150, 146, 132)); c.r(0, 0.82, 7, 0.92, (138, 140, 130)); c.r(0, 3.88, 7, 4, (40, 44, 46)); c.degrade(0, 3.5, 7, 4, 1.0, 0.72); L.append(c)
    c = pierre('rotonde', STONE, 1.0, 0.4, graine=4); c.arc(1.95, 0.9, 2.75, 0.98, (232, 222, 202)); c.arc(1.95, 0.9, 2.72, 0.8, (150, 140, 122))   # baie cintrée d'une tour, piédroits, garde-corps
    c.arc(1.95, 0.9, 2.7, 0.68, (56, 70, 80), VERRE); c.poly([(1.27, 2.0), (2.63, 2.6), (2.6, 2.95), (1.95, 3.38), (1.3, 2.95)], (100, 120, 130)); c.r(1.92, 0.9, 1.98, 3.3, FER); c.r(1.27, 2.62, 2.63, 2.7, FER); c.r(1.75, 3.45, 2.15, 3.85, (236, 226, 206))
    c.r(0.85, 0.72, 3.05, 0.9, (236, 226, 206))
    for k in range(11): c.r(1.02 + k * 0.18, 0.2, 1.1 + k * 0.18, 0.72, (236, 226, 206) if k % 2 else (150, 140, 122))
    for x in (0.18, 3.42): c.r(x, 0.25, x + 0.3, 3.6, (226, 216, 196)); c.r(x + 0.3, 0.25, x + 0.35, 3.6, (164, 154, 136)); c.r(x - 0.08, 3.6, x + 0.38, 3.8, (238, 228, 208))
    L.append(c)
    c = pierre('attique', STONE, 1.0, 0.4, graine=5)                               # étage d'attique : trois arcs jumelés, colonnettes
    for k in range(3):
        x = 1.25 + 2.25 * k; c.arc(x, 0.55, 2.55, 1.0, (232, 222, 202)); c.arc(x, 0.55, 2.52, 0.86, (140, 132, 116)); c.arc(x, 0.62, 2.48, 0.76, (52, 66, 76), VERRE); c.poly([(x - 0.76, 1.9), (x + 0.76, 2.4), (x + 0.7, 2.75), (x, 3.24), (x - 0.7, 2.75)], (98, 118, 128)); c.r(x - 0.03, 0.6, x + 0.03, 3.2, FER); c.r(x - 0.76, 2.4, x + 0.76, 2.47, FER)
        c.r(x - 0.16, 3.4, x + 0.16, 3.75, (238, 228, 208)); c.r(x - 1.0, 0.4, x + 1.0, 0.55, (238, 228, 208))
    for x in (0.0, 2.375, 4.625, 6.88): c.r(x - 0.09, 0.55, x + 0.09, 2.5, (236, 226, 206)); c.r(x + 0.09, 0.55, x + 0.14, 2.5, (150, 142, 124))
    c.degrade(0, 3.4, 7, 4, 1.0, 0.78); L.append(c)
    c = Carreau('pilastre', (222, 212, 190))
    for k in range(5): x = 0.22 + k * 0.22; c.r(x, 0, x + 0.11, 4, (190, 179, 156)); c.r(x, 0, x + 0.035, 4, (152, 142, 122))
    c.r(0, 0, 0.1, 4, (238, 229, 210)); c.r(1.4, 0, 1.5, 4, (168, 158, 138)); c.r(0, 0, 1.5, 0.3, (232, 223, 203)); c.r(0, 0.3, 1.5, 0.35, (160, 150, 130)); L.append(c)
    c = Carreau('lucarne', (120, 138, 150), METAL); c.arc(0.6, 0.3, 2.9, 0.5, (178, 186, 188)); c.arc(0.6, 0.4, 2.85, 0.38, (54, 66, 76), VERRE); c.r(0.57, 0.4, 0.63, 3.2, (170, 178, 180)); L.append(c)
    c = pierre('arcade', STONE, 0.8, 0.4, graine=9); c.arc(1.55, 0.9, 3.7, 1.12, (240, 231, 212)); c.arc(1.55, 0.9, 3.7, 0.95, (120, 112, 98)); c.arc(1.55, 0.9, 3.66, 0.84, (44, 52, 60), VERRE); c.arc(1.55, 0.9, 3.4, 0.5, (150, 118, 74), VERRE)   # tambour : grand arc ouvert, balustrade
    c.r(1.52, 0.9, 1.58, 4.5, FER); c.r(0.45, 0.95, 2.65, 1.05, (238, 228, 208)); [c.r(0.55 + k * 0.2, 0.3, 0.65 + k * 0.2, 0.95, (238, 228, 208) if k % 2 else (140, 130, 112)) for k in range(11)]; c.rond(1.55, 5.1, 0.24, 0.24, OR); c.rond(1.55, 5.1, 0.14, 0.14, (70, 96, 104)); L.append(c)
    c = Carreau('dome', (124, 148, 164), METAL)                                    # plomb bleuté : côtes et assises en écaille, bandeau doré au pied
    for j in range(16):
        for k in range(5): x = k * 0.5 - (0.25 if j % 2 else 0); f = 0.93 + 0.14 * r.rand(); z = 0.7 + j * 0.34; c.r(x, z, x + 0.5, z + 0.34, tuple(int(v * f) for v in (122, 146, 162))); c.r(x, z, x + 0.5, z + 0.05, (86, 106, 122)); c.r(x, z, x + 0.035, z + 0.34, (92, 112, 128))
    c.r(0, 0, 0.2, 6, (168, 188, 198)); c.r(0.2, 0, 0.27, 6, (76, 94, 110)); c.r(0, 0, 2, 0.6, (92, 118, 128)); [c.rond(0.25 + k * 0.5, 0.32, 0.17, 0.2, OR) for k in range(4)]; c.r(0, 0.58, 2, 0.7, (190, 160, 92)); L.append(c)
    c = Carreau('toit', (112, 126, 136), METAL)
    for k in range(17): x = k * 0.5; f = 0.95 + 0.1 * r.rand(); c.r(x, 0, x + 0.5, 7, tuple(int(v * f) for v in (112, 128, 140))); c.r(x, 0, x + 0.09, 7, (164, 178, 186)); c.r(x + 0.09, 0, x + 0.16, 7, (70, 82, 94))
    for z in (0, 2.3, 4.6): c.r(0, z, 8.5, z + 0.14, (150, 164, 172)); c.r(0, z - 0.06, 8.5, z, (78, 90, 100))
    L.append(c); L.append(pierre('pierre', STONE, 1.16, 0.42, 0.035, graine=10))
    c = Carreau('mosaique', (178, 138, 60), PEINT)                                 # rinceau d'or sur tesselles bleu-vert, ornement pur
    c.r(0, 0.16, 8.5, 1.64, VERT)
    for k in range(5):
        x = 0.85 + k * 1.7; c.rond(x, 0.9, 0.68, 0.62, OR); c.rond(x, 0.9, 0.56, 0.5, BLEU); c.rond(x, 0.9, 0.3, 0.27, (222, 186, 96)); c.rond(x, 0.9, 0.15, 0.14, (150, 60, 48))
        for a in range(8): t = a * math.pi / 4; c.rond(x + 0.42 * math.cos(t), 0.9 + 0.38 * math.sin(t), 0.09, 0.08, (226, 194, 112))
        X = x + 0.85; c.poly([(X, 1.5), (X + 0.15, 0.9), (X, 0.3), (X - 0.15, 0.9)], (222, 186, 96)); [c.rond(X, z, 0.1, 0.07, (176, 208, 190)) for z in (0.9,)]
    t = np.asarray(c.im, float); g = r.randn(*(v // 4 + 1 for v in t.shape[:2])); g = np.kron(g, np.ones((4, 4)))[:t.shape[0], :t.shape[1]]; c.im = Image.fromarray(np.clip(t * (1 + 0.1 * g[..., None]), 0, 255).astype(np.uint8)); c.d = ImageDraw.Draw(c.im)
    c.r(0, 0, 8.5, 0.12, (232, 222, 200)); c.r(0, 1.68, 8.5, 1.8, (232, 222, 200)); L.append(c)
    c = Carreau('corniche', (228, 218, 198)); c.r(0, 0, 6, 0.75, (176, 165, 144)); c.r(0, 0.72, 6, 0.8, (140, 130, 112)); c.r(0, 1.3, 6, 1.5, (240, 232, 214)); c.r(0, 1.24, 6, 1.3, (170, 160, 140))
    for k in range(10): x = 0.1 + k * 0.6; c.r(x, 0.22, x + 0.32, 0.72, (234, 224, 204)); c.r(x + 0.32, 0.22, x + 0.42, 0.72, (124, 115, 98)); c.r(x, 0.16, x + 0.32, 0.22, (130, 120, 102))
    L.append(c)
    c = Carreau('balustre', (226, 221, 209))
    for k in range(12): x = 0.35 * k; c.r(x + 0.04, 0.24, x + 0.31, 0.92, (112, 108, 98)); c.rond(x + 0.175, 0.42, 0.095, 0.2, (232, 227, 215)); c.r(x + 0.13, 0.24, x + 0.22, 0.92, (218, 212, 199))
    c.r(0, 0.92, 4.2, 0.98, (160, 154, 142)); c.r(0, 0, 4.2, 0.2, (206, 200, 187)); L.append(c)
    c = Carreau('pont', FER, METAL)                                                # passerelle : verre verdâtre, on devine le passage éclairé
    for k in range(5):
        x = 0.06 + k * 1.2; c.r(x, 0.3, x + 1.08, 3.1, (104, 140, 138), VERRE); c.poly([(x, 3.1), (x + 1.08, 3.1), (x + 1.08, 1.9), (x, 2.5)], (150, 180, 178)); c.r(x, 2.72, x + 1.08, 2.8, (240, 222, 176)); c.r(x, 0.3, x + 1.08, 0.62, (76, 98, 98)); c.r(x, 1.2, x + 1.08, 1.27, (70, 82, 84))
    c.r(0, 0, 6, 0.24, (120, 130, 134)); c.r(0, 3.18, 6, 3.4, (120, 130, 134)); L.append(c)
    c = Carreau('laque', (30, 26, 28), (0, 90, 0))                                 # panneau de laque noire à filets pâles (rez-de-chaussée des magasins anciens)
    for x0, z0, x1, z1 in ((0.14, 0.62, 1.66, 2.5), (0.14, 2.7, 1.66, 4.2)):
        for e, t in ((0.0, (164, 152, 130)), (0.03, (30, 26, 28)), (0.12, (100, 92, 80)), (0.14, (36, 32, 34))): c.r(x0 + e, z0 + e, x1 - e, z1 - e, t)
    c.r(0, 0, 1.8, 0.5, (52, 46, 46)); c.r(0, 0.5, 1.8, 0.55, (150, 138, 116)); c.poly([(0.3, 0.8), (0.75, 0.8), (1.5, 2.34), (1.2, 2.34)], (48, 44, 48)); c.r(0, 4.3, 1.8, 4.4, (120, 110, 94)); L.append(c)
    c = pierre('granit', (112, 84, 74), 1.2, 1.1, 0.07, 0.62, 12, (0, 70, 0)); t = np.asarray(c.im, float); g = np.kron(r.randn(t.shape[0] // 3 + 1, t.shape[1] // 3 + 1), np.ones((3, 3)))[:t.shape[0], :t.shape[1]]; c.im = Image.fromarray(np.clip(t * (1 + 0.13 * g[..., None]), 0, 255).astype(np.uint8)); L.append(c)
    c = Carreau('flanc', (30, 26, 28), (0, 90, 0)); c.r(0.2, 0.5, 3.6, 3.3, (150, 138, 116)); x, y = c.p(0.3, 3.2); w, h = c.p(3.5, 0.6); w, h = round(w - x), round(h - y); f = Image.fromarray(SI.pieces()['f-clair'][0]).resize((w, h), Image.LANCZOS)      # vitrine d'une rue de côté, vue de loin : le décor à plat
    for n, u, e in (('fleur2', 0.16, 0.8), ('robe1', 0.4, 1.12), ('robe2', 0.68, 1.12), ('flacons', 0.9, 0.9)):
        im, l, z, q = SI.pieces()[n]; e *= h / 2.35; p = Image.fromarray(im).resize((round(l * e), round(z * e)), Image.LANCZOS); m = Image.new('L', p.size); ImageDraw.Draw(m).polygon([(a * p.width, (1 - b) * p.height) for a, b in q], fill=255); f.paste(p, (round(u * w - p.width / 2), h - p.height), m)
    c.im.paste(f, (round(x), round(y))); c.dm.rectangle([x, y, x + w, y + h], fill=PEINT); c.r(0, 3.5, 3.8, 4.4, (38, 33, 35)); c.r(0, 3.5, 3.8, 3.56, (150, 138, 116)); L.append(c)
    if salete: SA.magasins(L)
    A, M = Image.new('RGB', (W, H), STONE), Image.new('RGB', (W, H), MAT)
    for c in L:
        x, y, w, h = CARREAUX[c.nom][:4]; im = c.im.resize((w, h), Image.LANCZOS); A.paste(im if c.nom in ('porte', 'flanc') else im.point([v * GAIN ** (-1 / 2.2) for v in range(256)] * 3), (x, y)); M.paste(c.ms.resize((w, h), Image.BOX), (x, y))
    for n in ENS: x, y, w, h = CARREAUX[n][:4]; A.paste(EN.peindre(n, w, h).point([v * GAIN ** (-1 / 2.2) for v in range(256)] * 3), (x, y))
    for n, q in SI.pieces().items(): A.paste(Image.fromarray(q[0]), CARREAUX[n][:2])
    for n, g in MARGE.items(): x, y, w, h = CARREAUX[n][:4]; [Q.paste(Image.fromarray(np.pad(np.asarray(Q.crop((x, y, x + w, y + h))), ((g, g), (g, g), (0, 0)), 'edge')), (x - g, y - g)) for Q in (A, M)]
    a = np.asarray(A, float); a = np.clip(a + r.randn(H, W, 1) * 1.8, 0, 255).astype(np.uint8); m = np.asarray(M.resize((W // 4, H // 4), Image.BOX)); m = np.dstack([m, np.full(m.shape[:2], 255, np.uint8)])
    return np.ascontiguousarray(a[::-1]), np.ascontiguousarray(m[::-1])


def textures(part=1, salete=False):
    """`part` 2 : l'atlas à la moitié de sa taille, pour un lieu qui ne voit ces façades que de loin (T389)."""
    a, m = atlas(salete); c = dict(rep=0, aniso=8)
    if part > 1: a, m = (np.asarray(v, float).reshape(v.shape[0] // part, part, v.shape[1] // part, part, -1).mean((1, 3)).round().astype(np.uint8) for v in (a, m))
    return [dict(nom='magasins', l=W // part, h=H // part, c=0, data=webp(a, 80), srgb=1, type='image/webp', **c), dict(nom='magasins-m', l=W // 4 // part, h=H // 4 // part, c=4, data=m.tobytes(), plans=1, rep=0, aniso=2)]
