"""Atlas de la cour Carrée (T498) : notre dessin d'après les photos (docs/details-louvre-carree.md), aucun pixel de photo. Chaque morceau est un champ
de hauteur en mètres, éclairé d'en haut à gauche et noirci dans ses creux (`atlas_monuments.Champ`) : les fronts de l'ouest et du sud n'ont que la
lumière du ciel, leur relief doit donc être dans l'image. `PIECES` : largeur et hauteur vraies, pixels par mètre ; `ranger` les pose dans 2048 × 1280."""
import math

import numpy as np
from PIL import Image, ImageDraw

import atlas_monuments as AM
import figures_carree as FI

L, H, SUR = 2048, 1280, AM.SUR
PIECES = {
    'pierre': (4, 4, 62), 'plinthe': (4, 1.8, 62), 'ent1': (4.8, 1.35, 84), 'ent2': (4.8, 1.5, 84), 'ent3': (4.8, 1.35, 64), 'chap': (1.2, 0.9, 128), 'fut': (1, 1.6, 100), 'dé': (1.2, 1.3, 84),
    'archivolte': (5, 0.34, 72), 'vitrail': (2.4, 5.7, 78), 'vitrail2': (2.4, 5.7, 78), 'baie2': (4.1, 6.15, 66), 'baiea2': (3.1, 6.15, 64), 'baie3': (4.1, 5.0, 54), 'baiea3': (3.1, 5.0, 54),
    'croisee': (1.8, 4.35, 72), 'croisee2': (1.8, 4.35, 72), 'croisee3': (1.8, 4.35, 72), 'vitrail3': (2.4, 5.7, 78), 'cintree': (3.3, 7.0, 56), 'fronton-t': (3.4, 1.0, 72), 'fronton-c': (3.4, 1.0, 72),
    'niche-a': (1.1, 6.3, 88), 'niche-b': (1.1, 6.3, 88), 'niche-c': (1.1, 6.15, 76), 'niche-d': (1.1, 6.15, 76), 'niche-e': (1.1, 5.0, 60), 'porte': (3.0, 3.9, 80), 'oculus-a': (3.0, 2.4, 100), 'oculus-b': (3.0, 2.4, 100), 'oculus-c': (3.0, 2.4, 100), 'marbre': (1.7, 0.75, 60),
    'attique-a': (4.8, 3.3, 76), 'attique-b': (4.8, 3.3, 76), 'attique-c': (7.6, 3.3, 72), 'fronton-l': (8.6, 2.5, 64), 'fronton-m': (8.6, 2.5, 64), 'cheneau': (2.4, 0.95, 72), 'tympan': (19, 4.3, 36), 'horloge': (5.2, 3.3, 78),
    'fronton-h': (15, 3.5, 40), 'arcade-h': (2.1, 4.6, 58), 'drape': (1.4, 4.6, 66), 'ardoise': (4, 4, 30), 'plomb': (1, 1, 48), 'crete': (3, 1.1, 56), 'balustre': (2.4, 1.4, 70), 'cheminee': (2.2, 6, 24),
    'voute': (2.4, 2.4, 80), 'bois': (1.7, 4.3, 60), 'sombre': (1, 1, 16), 'vue-n': (8, 8, 24), 'vue-s': (8, 8, 24)}
REFLET = 90                                                                          # métal du masque au reflet le plus fort d'un carreau (75 partout : des vitres bleues)
PIERRE, CREUX = np.array([234, 212, 172.0]), np.array([92, 74, 54.0])
VERRE, STORE, BOISERIE, MARBRE, ARDOISE, PLOMB, FER = np.array([58, 50, 38.0]), np.array([168, 172, 152.0]), np.array([206, 192, 160.0]), np.array([128, 84, 74.0]), np.array([98, 104, 114.0]), np.array([150, 154, 156.0]), np.array([52, 50, 48.0])


def ranger():
    """Rangement par étagères, à la plus grande échelle qui tient."""
    for k in range(60):
        e = 1.12 * 0.985 ** k; T = {n: (max(16, round(l * p * e / 8) * 8), max(16, round(h * p * e / 8) * 8)) for n, (l, h, p) in PIECES.items()}; E, bas, Z = [], 0, {}
        for n in sorted(T, key=lambda n: (-T[n][1], -T[n][0])):
            l, h = T[n]; s = min((s for s in E if s[2] >= h and s[1] + l <= L), key=lambda s: s[2] - h, default=None)
            # une colonne libre sous un morceau plus bas que son étagère est reprise
            if s is None or s[2] > 1.6 * h:
                t = next((s for s in E for q in s[3] if q[1] - q[0] >= l and s[0] + s[2] - q[2] >= h), None)
                if t:
                    q = next(q for q in t[3] if q[1] - q[0] >= l and t[0] + t[2] - q[2] >= h); Z[n] = (q[0], q[2], l, h); q[0] += l; continue
            if s is None:
                if bas + h > H: break
                s = [bas, 0, h, []]; E.append(s); bas += h
            Z[n] = (s[1], s[0], l, h); s[3].append([s[1], s[1] + l, s[0] + h]); s[1] += l
        if len(Z) == len(T): return Z, e
    raise SystemExit('atlas de la cour Carrée : les morceaux ne tiennent pas')


ZONES, ECHELLE = ranger()


def uv(nom, a, b):
    x, y, l, h = ZONES[nom]; return (x + 0.75 + a * (l - 1.5)) / L, 1 - (y + h - 0.75 - b * (h - 1.5)) / H


class Champ(AM.Champ):
    def __init__(self, nom, graine, teinte=PIERRE):
        l, h, _ = PIECES[nom]; _, _, w, k = ZONES[nom]; self.l, self.h = w * SUR, k * SUR; self.r = np.random.RandomState(graine); self.mx, self.mz = self.l / l, self.h / h; self.L, self.HT = l, h
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l)); self.x, self.y = self.X / self.mx, self.Y / self.mz
        self.t = np.ones((self.h, self.l, 1)) * np.asarray(teinte, float); self.v = np.zeros((self.h, self.l), bool); self.q = np.ones((self.h, self.l))

    def bosse(self, x, y, rx, ry, z, base=0.0):
        """Demi-ellipsoïde posé (mètres ; `z` en pixels)."""
        d = 1 - ((self.x - x) / rx) ** 2 - ((self.y - y) / ry) ** 2; m = d > 0; self.z[m] = np.maximum(self.z[m], base + z * np.sqrt(d[m]))

    def cable(self, P, r, z=4.0, plis=0.0):
        """Guirlande ou rinceau : boudins de point en point (mètres)."""
        for (x0, y0), (x1, y1) in zip(P, P[1:]): self.boudin((x0 * self.mx, y0 * self.mz), (x1 * self.mx, y1 * self.mz), r * self.mz, r * self.mz, z, plis)

    def cadre(self, x0, y0, x1, y1, e, z, c=None):
        for q in ((x0 - e, y0, x0, y1 + e), (x1, y0, x1 + e, y1 + e), (x0, y1, x1, y1 + e)): self.pan(*q, z, c)

    def verre(self, m, px, py, bord, couleur=VERRE, bois=BOISERIE):
        """Carreaux dans le masque `m` : chacun sa clarté et sa part de reflet (un verre soufflé n'est jamais dans le plan de son voisin), montants clairs en avant."""
        i, j = (self.x / px).astype(int) % 64, (self.y / py).astype(int) % 64; self.met(m, -4, couleur); a = self.r.rand(64, 64)[j, i]; self.t[m] *= (0.66 + 0.75 * a)[m][:, None]; self.q[m] = (0.12 + 0.88 * self.r.rand(64, 64)[j, i] ** 2.2)[m]; self.v |= m
        b = m & ((np.abs((self.x / px + 0.5) % 1 - 0.5) * px < bord) | (np.abs((self.y / py + 0.5) % 1 - 0.5) * py < bord)); self.met(b, -1.5, bois); self.v &= ~b

    def guirlande(self, a, b, fleche, r, z=3.0):
        """Feston de fruits et de feuilles pendu de a à b : des grains tirés au sort, plus gros au milieu, un ruban noué aux bouts."""
        n = max(6, int(math.dist(a, b) / r * 2.2)); k = min(self.mx, self.mz)
        for i in range(n * 3):
            u = self.r.rand(); g = r * (0.55 + 0.6 * math.sin(math.pi * u)); x = a[0] + (b[0] - a[0]) * u + (self.r.rand() - 0.5) * g; y = a[1] + (b[1] - a[1]) * u - fleche * math.sin(math.pi * u) + (self.r.rand() - 0.5) * 1.7 * g; q = g * (0.34 + 0.3 * self.r.rand()); self.boule(x * self.mx, y * self.mz, max(1.2, q * k), z + self.r.rand() * 2)
        for x, y in (a, b): self.cable([(x, y + r * 0.6), (x + r * 0.5, y - r * 1.2), (x + r * 0.2, y - r * 2.6)], r * 0.2, z)

    def rinceau(self, x, y, r, sens, z=2.5, tours=1.6):
        """Volute d'acanthe : une spirale fine, feuilles au dehors, rosace au cœur."""
        P = []
        for i in range(15): a = sens * 2 * math.pi * tours * i / 14; q = r * (1 - 0.8 * i / 14); P.append((x + q * math.cos(a), y + q * math.sin(a)))
        self.cable(P, r * 0.10, z)
        for i in range(0, 11, 2): a = sens * 2 * math.pi * tours * i / 14; q = r * (1 - 0.8 * i / 14); self.cable([(x + q * math.cos(a), y + q * math.sin(a)), (x + (q + r * 0.2) * math.cos(a + 0.35 * sens), y + (q + r * 0.2) * math.sin(a + 0.35 * sens))], r * 0.15, z - 0.6)
        self.bosse(x, y, r * 0.24, r * 0.24, 3.5, z)

    def gars(self, x, y, t, sens=1, genre='assise', base=1.0, nu=False):
        """Figure drapée à l'antique, de face, `t` m de haut : hanche marquée, plis en éventail, manteau en écharpe, visage et chevelure. Genres : debout, assise,
        genoux, couchee, vole. `sens` : le côté où elle se tourne ; `nu` : torse nu (génies, captifs)."""
        e = t * self.mz / (7.4 if genre == 'debout' else 5.7 if genre == 'assise' else 5.2 if genre == 'genoux' else 3.9); X, Y, s, R = x * self.mx, y * self.mz, sens, self.r; b = base
        def B(p, q, ra, rb, z=0.0, plis=0.0, f=14, a=0.62): self.boudin((X + s * p[0] * e, Y + p[1] * e), (X + s * q[0] * e, Y + q[1] * e), ra * e, rb * e, b + z * e, plis, f / e, a)
        def O(px, py, rx, ry, z=0.0, a=0.6):
            d = 1 - ((self.X - X - s * px * e) / (rx * e)) ** 2 - ((self.Y - Y - py * e) / (ry * e)) ** 2; m = d > 0; self.z[m] = np.maximum(self.z[m], b + z * e + a * min(rx, ry) * e * np.sqrt(d[m]))
        if genre == 'debout': bas, ax, ay, ex = 3.85, 0.0, 0.0, 0.16
        elif genre == 'assise': bas, ax, ay, ex = 2.0, 0.0, 0.0, 0.12
        elif genre == 'genoux': bas, ax, ay, ex = 1.55, 0.0, 0.0, 0.25
        else: bas, ax, ay, ex = 0.75, 1.0, 0.35, 1.35
        hx, hy = ax, ay + bas; kx, ky = hx + ex, hy + (1.95 if genre not in ('couchee', 'vole') else 1.65)                # hanches, épaules
        if genre == 'debout':
            for i in range(9): u = i / 8 - 0.5; B((u * 0.95, 3.8), (u * 1.75 + 0.05 * math.sin(i * 2.1), 0.05 + 0.1 * (i % 3)), 0.17, 0.2 + 0.05 * (i % 2), 0.12 * (1 - 4 * u * u), 0.25)
            B((0.32, 3.7), (0.48, 1.9), 0.42, 0.33, 0.22, 0.12); B((0.48, 1.9), (0.4, 0.3), 0.3, 0.2, 0.2, 0.2); [O(q, 0.05, 0.2, 0.1, 0.1) for q in (-0.45, 0.45)]
        elif genre == 'assise':
            self.pan((X - 0.95 * e) / self.mx, Y / self.mz, (X + 0.75 * e) / self.mx, (Y + 1.55 * e) / self.mz, b + 1); B((-0.1, 1.9), (0.95, 2.05), 0.5, 0.42, 0.35, 0.2); B((0.2, 1.75), (1.15, 1.5), 0.45, 0.38, 0.3, 0.2); B((0.95, 2.0), (0.8, 0.25), 0.36, 0.3, 0.42, 0.4, 16); B((1.15, 1.5), (1.35, 0.1), 0.3, 0.26, 0.35, 0.4, 16)
            for i in range(5): B((-0.3 + 0.3 * i, 1.6), (-0.1 + 0.32 * i, 0.1 + 0.12 * (i % 2)), 0.16, 0.22, 0.2, 0.2)
            [O(q, 0.08, 0.26, 0.12, 0.35) for q in (0.95, 1.5)]
        elif genre == 'genoux': B((0, 1.5), (0.95, 1.55), 0.46, 0.4, 0.3, 0.2); B((0.95, 1.5), (0.9, 0.15), 0.32, 0.26, 0.35, 0.35); B((-0.05, 1.4), (-0.75, 0.35), 0.46, 0.34, 0.15, 0.3); B((-0.7, 0.3), (-1.5, 0.22), 0.28, 0.18, 0.1, 0.3); [B((-0.3 + 0.25 * i, 1.3), (-0.5 + 0.36 * i, 0.1), 0.14, 0.2, 0.12, 0.2) for i in range(4)]
        else:
            B((1.0, 1.05), (-0.6, 1.15), 0.5, 0.38, 0.25, 0.3); B((-0.6, 1.2), (-1.9, 0.45), 0.34, 0.22, 0.2, 0.3); B((0.9, 0.8), (-0.9, 0.55), 0.46, 0.34, 0.15, 0.3); B((-0.9, 0.55), (-2.5, 0.3), 0.3, 0.16, 0.12, 0.3); O(-2.6, 0.32, 0.26, 0.13, 0.1)
            for i in range(4): B((0.9 - 0.7 * i, 0.9 - 0.12 * i), (0.5 - 0.85 * i, 0.12), 0.15, 0.2, 0.1, 0.2)
        # torse : bassin, taille, poitrine, épaules ; plis du corsage ou muscles
        O(hx, hy + 0.1, 0.72, 0.55, 0.15); B((hx, hy + 0.2), (kx, ky - 0.75), 0.56, 0.62, 0.2, 0.0 if nu else 0.22, 13); O(kx, ky - 0.55, 0.78, 0.62, 0.22); B((kx - 0.72, ky - 0.18), (kx + 0.72, ky - 0.18), 0.3, 0.3, 0.2); [O(kx + q, ky - 0.7, 0.36, 0.34, 0.5, 0.3 if not nu else 0.16) for q in (-0.32, 0.32)]
        if nu: B((kx, ky - 0.95), (hx, hy + 0.35), 0.16, 0.12, 0.4)
        else: B((hx - 0.55, hy + 0.55), (hx + 0.55, hy + 0.55), 0.10, 0.10, 0.5)
        for q in range(4): B((kx - 0.72 + 0.16 * q, ky - 0.05 - 0.12 * q), (hx + 0.62, hy + 0.35 - 0.24 * q), 0.10, 0.15, 0.5 if not nu else 0.32, 0.15)      # manteau en écharpe
        B((hx + 0.62, hy + 0.3), (hx + 0.85, max(0.2, hy - 1.5)), 0.24, 0.3, 0.3, 0.5, 18)
        h = R.rand(); lev = genre == 'vole' or h > 0.66; c1 = (kx + 1.05, ky + (0.35 if lev else -1.0)); m1 = (c1[0] + (0.35 if lev else 0.15 - 0.7 * h), c1[1] + (0.95 if lev else -0.25)); B((kx + 0.78, ky - 0.2), c1, 0.27, 0.22, 0.3, 0.0 if nu else 0.2); B(c1, m1, 0.21, 0.13, 0.5); O(*m1, 0.17, 0.19, 0.5)
        c2 = (kx - 1.0, ky - 1.05); m2 = (kx - 0.25, ky - 1.25 + 0.4 * h) if genre != 'couchee' else (kx + 0.1, 0.15); B((kx - 0.78, ky - 0.2), c2, 0.27, 0.22, 0.28, 0.0 if nu else 0.2); B(c2, m2, 0.21, 0.13, 0.55); O(*m2, 0.17, 0.17, 0.6)
        if h < 0.33: B((m1[0], m1[1] + 0.9), (m1[0] + 0.05, max(0.1, m1[1] - 2.6)), 0.07, 0.07, 0.72)                                                      # sceptre ou torche
        # cou, tête, cheveux, visage
        tx, ty = kx + 0.08, ky + 0.82; B((kx, ky), (tx, ty - 0.2), 0.24, 0.22, 0.25); O(tx - 0.07, ty + 0.12, 0.47, 0.55, 0.1); O(tx + 0.07, ty, 0.35, 0.47, 0.42, 0.75); [B((tx - 0.05, ty + 0.5), (tx - 0.05 + 0.47 * math.cos(a), ty + 0.1 + 0.42 * math.sin(a)), 0.11, 0.10, 0.34) for a in np.linspace(-0.75, 3.9, 9)]
        if e > 9:
            B((tx + 0.1, ty + 0.08), (tx + 0.12, ty - 0.1), 0.05, 0.08, 0.72); O(tx + 0.1, ty - 0.24, 0.12, 0.045, 0.66)
            for q in (-0.05, 0.25): m = ((self.X - X - s * (tx + q) * e) / (0.09 * e)) ** 2 + ((self.Y - Y - (ty + 0.07) * e) / (0.05 * e)) ** 2 < 1; self.z[m] -= 0.05 * e
        # la pierre est usée : les membres se fondent les uns dans les autres
        w = 4.6 * e; i0, i1, j0, j1 = max(0, int(self.h - Y - t * self.mz * 1.1)), int(self.h - Y), max(0, int(X - w)), int(X + w); q = self.z[i0:i1, j0:j1]
        for _ in range(max(1, round(e / 9))): q[1:-1, 1:-1] = (4 * q[1:-1, 1:-1] + 2 * (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) + q[:-2, :-2] + q[2:, 2:] + q[:-2, 2:] + q[2:, :-2]) / 16

    def ombrer(self, haut, bas, force): self.t *= (1 - force * np.clip((self.y - bas) / (haut - bas), 0, 1) ** 1.5)[..., None]

    def usure(self, f=0.10):
        """Taches de suie et de pluie, larges et étirées vers le bas."""
        g = lambda a, b, k: np.asarray(Image.fromarray((np.random.RandomState(k).rand(max(2, int(self.HT / b)) + 1, max(2, int(self.L / a)) + 1) * 255).astype(np.uint8)).resize((self.l, self.h), Image.BICUBIC), float) / 255 - 0.5
        self.t *= (1 + f * (g(0.5, 1.6, 5) + g(1.8, 2.2, 6)))[..., None] * (1 + f * 0.5 * g(1.2, 1.2, 7)[..., None] * np.array([0.5, 1.0, 1.8]))

    def fin(self, **k):
        k = {'suie': 0.12, 'ao': (5, 14), 'grain': 1.6, **k}; im = self.rendre(teinte=self.t, creux=CREUX, **k)
        return im, np.asarray(Image.fromarray((self.v * self.q * 255).astype(np.uint8)).resize(im.size, Image.BOX))


# ------------------------------------------------------------------------------------------------ pierre et ordres
def pierre(): c = Champ('pierre', 1); c.assises(0.5, 1.25, 1.2, 1.4, 0.035); c.usure(0.16); return c.fin()


def plinthe():
    c = Champ('plinthe', 2); c.assises(0.44, 1.5, 1.2, 1.6, 0.04); c.moulures(((1.62, 1.8, 6), (1.54, 1.62, 3))); c.usure(0.2); c.t *= (0.74 + 0.26 * np.clip(c.y / 0.9, 0, 1))[..., None]; return c.fin()


def entablement(nom, k):
    c = Champ(nom, 10 + k); h = c.HT; f0, f1 = h * 0.34, h * 0.64; c.moulures(((0, f0 * 0.4, 0), (f0 * 0.4, f0 * 0.8, 1.6), (f0 * 0.8, f0, 5), (f1, h * 0.7, 5), (h * 0.7, h * 0.8, 1), (h * 0.8, h * 0.93, 8), (h * 0.93, h, 11))); c.t[(c.y > f0) & (c.y < f1)] *= 0.93
    m = (f0 + f1) / 2; r = (f1 - f0) / 2
    if k == 1:                                                                       # rinceaux légers et rosaces
        [c.rinceau(0.24 + 0.48 * i, m, r * 0.82, 1 if i % 2 else -1) for i in range(10)]
    elif k == 2:                                                                     # enfants portant une guirlande de fruits
        for i in range(4):
            x = 0.6 + 1.2 * i; c.gars(x, f0 + 0.02, r * 1.95, 1 if i % 2 else -1, 'debout', 2, True); c.guirlande((x + 0.14, m + r * 0.6), (x + 1.06, m + r * 0.6), r * 0.95, 0.1); c.bosse(x + 0.6, m + r * 0.55, 0.13, 0.1, 5, 1); [c.cable([(x + 0.6 + q * 0.12, m + r * 0.5), (x + 0.6 + q * 0.3, m + r * 0.85)], 0.03, 2) for q in (-1, 1)]
    else:
        [(c.bosse(0.3 + 0.6 * i, m, 0.12, r * 0.8, 6), c.guirlande((0.42 + 0.6 * i, m + r * 0.5), (0.78 + 0.6 * i, m + r * 0.5), r * 0.7, 0.07)) for i in range(8)]
    for i in range(int(c.L / 0.3)): c.pan(0.3 * i + 0.07, h * 0.7, 0.3 * i + 0.23, h * 0.8, 8)                                   # denticules, modillons
    c.t[(c.y > h * 0.7) & (c.y < h * 0.8) & (c.z < 4)] *= 0.5; c.usure(0.16); c.coulures(h, 14, 0.25); return c.fin(ao=(4, 10))


def chap():
    """Chapiteau corinthien : deux rangs d'acanthes, volutes, tailloir creusé."""
    c = Champ('chap', 20); c.t *= 0.96; c.pan(0, 0, 2, 0.07, 8)
    for y, n, h, d in ((0.05, 4, 0.36, 0.0), (0.26, 5, 0.34, 0.5)):
        for i in range(-1, n + 1):
            x = (i + 0.5 + d) * 1.2 / n
            for q in range(5): a = (q - 2) * 0.34; c.boudin((x * c.mx, y * c.mz), ((x + 0.13 * math.sin(a)) * c.mx, (y + h * math.cos(a * 0.8)) * c.mz), 4.5, 3, 5 + 2 * (2 - abs(q - 2)), 0.3)
            c.bosse(x, y + h, 0.085, 0.05, 9, 8)
    for x in (0.12, 1.08, 0.6): c.bosse(x, 0.72, 0.12, 0.10, 10, 6); c.met(np.hypot(c.x - x, c.y - 0.72) < 0.035, 4)
    c.pan(0, 0.8, 2, 0.9, 17); return c.fin(ao=(4, 9))


def fut():
    """Sept cannelures sur un mètre de tour visible, joints de tambour."""
    c = Champ('fut', 21); u = np.abs((c.x * 7) % 1 - 0.5) * 2; c.z = -9 * np.sqrt(np.clip(1 - (u / 0.78) ** 2, 0, 1)); c.t *= (1 - 0.16 * (u < 0.78))[..., None]; c.pan(0, 0.02, 1, 0.045, -4); c.usure(0.12); return c.fin(ao=(4,))


def de(): c = Champ('dé', 22); c.moulures(((0, 0.2, 7), (0.2, 0.28, 3), (1.08, 1.16, 3), (1.16, 1.3, 9))); c.cadre(0.2, 0.42, 1.0, 0.95, 0.05, 3); c.pan(0.15, 0.37, 1.05, 0.42, 3); c.usure(0.16); return c.fin()


def archivolte(): c = Champ('archivolte', 23); c.moulures(((0, 0.05, 5), (0.05, 0.15, 2), (0.15, 0.25, 4), (0.25, 0.34, 8))); [c.pan(0.42 * k, 0, 0.42 * k + 0.012, 0.34, -1) for k in range(13)]; return c.fin(ao=(4,))


# ------------------------------------------------------------------------------------------------ fenêtres, portes, niches
def vitrail(nom='vitrail', g=30, store=0.0):
    """Grande vitre d'arcade du rez-de-chaussée : châssis sombre et fin, quatre carreaux de large, imposte ; `store` : hauteur du bas couvert d'un store clair."""
    c = Champ(nom, g); c.verre(c.x > -1, 0.6, 0.76, 0.02, VERRE, BOISERIE * 0.92); c.cadre(0.05, 0, 2.35, 5.66, 0.1, 2, BOISERIE); c.pan(1.165, 0, 1.235, 5.7, 1.5, BOISERIE); c.pan(0, 4.16, 2.4, 4.27, 2, BOISERIE); c.pan(0, 0, 2.4, 0.22, 1, BOISERIE * 0.8); c.v &= c.z < 0
    if store: m = c.v & (c.y > 4.2 - store) & (c.y < 4.2); c.t[m] = c.t[m] * 0.25 + STORE * 0.75; c.q[m] *= 0.4
    m = c.v; c.t[m] *= (0.8 + 0.45 * np.clip(c.y / 5.7, 0, 1))[m][:, None]; return c.fin(ao=(4,))


def croisee(nom='croisee', g=33, store=0.0, ton=1.0):
    """Croisée d'étage : deux vantaux d'un carreau de large sous une traverse (photos), store pâle plus ou moins baissé derrière les vitres."""
    c = Champ(nom, g); c.verre(c.x > -1, 0.9, 1.02, 0.024, VERRE)
    if store: m = c.v & (c.y > 4.3 - store); c.t[m] = c.t[m] * 0.22 + STORE * ton * 0.78; c.q[m] *= 0.45
    c.cadre(0.08, 0, 1.72, 4.27, 0.1, 2, BOISERIE); c.pan(0.845, 0, 0.955, 4.35, 3, BOISERIE); c.pan(0, 3.02, 1.8, 3.14, 3, BOISERIE); c.pan(0, 0, 1.8, 0.14, 2, BOISERIE); c.v &= c.z < 0; return c.fin(ao=(4,))


def cintree():
    """Grande baie du pavillon : allège de bois, porte-fenêtre, éventail."""
    c = Champ('cintree', 35); c.verre(c.y < 5.35, 0.55, 0.82, 0.026); m = c.v & (c.y > 3.2); c.t[m] = c.t[m] * 0.25 + STORE * 0.75; c.q[m] *= 0.4; a = np.arctan2(c.y - 5.35, c.x - 1.65); r = np.hypot(c.x - 1.65, c.y - 5.35); e = c.y >= 5.35; c.met(e, -4, VERRE); c.v |= e; c.q[e] = (0.2 + 0.6 * (np.sin(np.floor(a / math.pi * 6) * 7.3) * 0.5 + 0.5))[e]
    b = e & ((np.abs((a / math.pi * 6 + 0.5) % 1 - 0.5) * math.pi / 6 * r < 0.035) | (np.abs(r - 0.6) < 0.04) | (np.abs(r - 1.55) < 0.12)); c.met(b, 0, BOISERIE); c.v &= ~b; c.pan(0, 5.25, 3.3, 5.42, 3, BOISERIE); c.pan(0, 0, 3.3, 1.25, 2, BOISERIE * 0.9); c.pan(0.2, 0.2, 3.1, 1.05, 0, BOISERIE * 0.8)
    for x in (1.1, 2.2): c.pan(x - 0.05, 0, x + 0.05, 5.3, 2, BOISERIE)
    c.v &= c.z < 0; return c.fin(ao=(4,))


def baie(nom, g, w, riche):
    """Mur d'une travée d'étage : chambranle mouluré, consoles, appui ; `riche` : guirlande et tête au linteau (avant-corps)."""
    c = Champ(nom, g); m, h, t = c.L / 2, c.HT, 4.4 if c.HT > 5.5 else 3.6; c.assises(0.52, 1.1, 1.2, 1.5, 0.03); c.pan(m - w - 0.34, 0, m + w + 0.34, t + 0.34, 3); c.cadre(m - w, 0, m + w, t, 0.12, 6); c.cadre(m - w - 0.12, 0, m + w + 0.12, t + 0.12, 0.12, 9)
    for s in (-1, 1):
        x = m + s * (w + 0.52); c.pan(x - 0.13, t - 0.75, x + 0.13, t + 0.42, 4); c.bosse(x, t + 0.25, 0.13, 0.2, 9, 3); c.guirlande((x - 0.02, t - 0.1), (x + 0.02, t - 1.5), 0, 0.075, 2)
    c.pan(m - w - 0.62, t + 0.42, m + w + 0.62, t + 0.56, 11); c.pan(m - w + 0.1, t + 0.14, m + w - 0.1, t + 0.4, 6)
    if riche:
        y = t + 0.95; c.bosse(m, y, 0.19, 0.26, 8, 3); c.bosse(m, y + 0.1, 0.27, 0.27, 6); [c.met(np.hypot((c.x - m - s * 0.07) / 0.035, (c.y - y - 0.04) / 0.025) < 1, 7) for s in (-1, 1)]; [c.guirlande((m + s * 0.24, y + 0.16), (m + s * 1.22, y + 0.16), 0.3, 0.13) for s in (-1, 1)]
    c.usure(0.16); c.coulures(t + 0.4, 10, 0.25); c.ombrer(h, h - 1.3, 0.38); return c.fin()


def fronton(nom, g):
    c = Champ(nom, g); c.t *= 0.9; c.bosse(1.7, 0.4, 0.17, 0.24, 9, 3); c.bosse(1.7, 0.5, 0.25, 0.25, 6); [c.guirlande((1.7 + s * 0.24, 0.42), (1.7 + s * 1.15, 0.2), 0.1, 0.12) for s in (-1, 1)]
    c.moulures(((0, 0.07, 12),)); return c.fin(ao=(4, 10))


def niche(nom, g, bas, haut, plein=True, medaillon=False):
    """Travée étroite entre deux colonnes : niche cintrée à conque, sa statue sur un dé ; au-dessus, table de marbre et chiffre couronné, ou médaillon (photo 35293742255)."""
    c = Champ(nom, g); c.assises(0.52, 1.2, 1.2, 1.4, 0.03); m = c.L / 2; w = 0.36; c.pan(m - 0.5, bas - 0.22, m + 0.5, bas, 9); a = c.arche(m, w + 0.09, bas, haut - w); c.met(a, 4); a = c.arche(m, w, bas, haut - w); prof = np.sqrt(np.clip(1 - ((c.x - m) / w) ** 2, 0, 1)); t = c.t.copy(); z = c.z.copy()
    if plein:
        c.z[:] = 0; h = haut - bas - 0.80; c.pan(m - 0.25, bas, m + 0.25, bas + 0.30, 8); c.pan(m - 0.28, bas + 0.26, m + 0.28, bas + 0.32, 10); y = bas + 0.32; s = 1 if g % 2 else -1; q = g % 4
        if q == 0: FI.figure(c, m, y, h, FI.DEBOUT, s, 6, robe=FI.JUPE, voiles=[(((0.75, 5.1), (1.15, 3.2), (0.95, 1.0)), (0.18, 0.28, 0.34), 4)])
        elif q == 3: FI.figure(c, m, y, h, FI.CROISE, s, 6, nu=True, homme=True, voiles=[(((-0.6, 6.1), (-1.15, 3.6), (-0.85, 0.5)), (0.16, 0.30, 0.38), 4)])
        elif q == 2: FI.figure(c, m, y, h, FI.CROISE, s, 6, robe=FI.JUPE, voiles=[(((0.6, 6.0), (0.2, 4.4), (-0.75, 2.6)), (0.22, 0.30, 0.22), 4)])
        else: FI.figure(c, m, y, h, FI.LEVE, s, 6, nu=True, homme=True, voiles=[(((-0.75, 4.2), (-1.0, 2.4), (-0.75, 0.3)), (0.18, 0.30, 0.36), 4)])
        s = a & (c.z > 1); c.z = np.where(s, c.z, z); c.t = np.where(s[..., None], PIERRE * 1.08, t); a &= ~s
    c.z[a] = -14 * prof[a]; c.t[a] *= (0.60 - 0.20 * np.clip((c.y - haut + 0.9) / 0.9, 0, 1))[a][:, None]
    k = a & (c.y > haut - w); r = np.arctan2(c.y - haut + w, c.x - m); c.z[k] += 2.2 * np.cos(r * 14)[k]                       # conque
    if medaillon:
        y = haut + 0.95; d = np.hypot((c.x - m) / 0.30, (c.y - y) / 0.42); c.met(d < 1.3, 5); c.met(d < 1.0, 1, np.array([238, 232, 220.0])); c.bosse(m, y - 0.02, 0.15, 0.25, 6, 1); c.bosse(m + 0.04, y + 0.12, 0.10, 0.12, 5, 5); [c.guirlande((m + s * 0.05, y + 0.62), (m + s * 0.44, y - 0.40), -0.10 * 0, 0.085) for s in (-1, 1)]; c.cable([(m - 0.16, y + 0.66), (m, y + 0.58), (m + 0.16, y + 0.66)], 0.06, 5)
    else:
        y = haut + 0.30; c.pan(m - 0.5, y, m + 0.5, y + 0.10, 8)
        if c.HT > 5.5:
            c.pan(m - 0.36, y + 0.26, m + 0.36, y + 0.70, 5); m_ = (np.abs(c.x - m) < 0.30) & (c.y > y + 0.32) & (c.y < y + 0.64); c.met(m_, 3, MARBRE); c.pan(m - 0.46, y + 0.70, m + 0.46, y + 0.80, 9); FI.chiffre(c, m, y + 0.98, 0.62, 5); [c.cable([(m + s * 0.10, y + 0.88), (m + s * 0.36, y + 0.96), (m + s * 0.42, y + 1.20)], 0.055, 3, 0.4) for s in (-1, 1)]
        else: c.guirlande((m - 0.40, y + 0.75), (m + 0.40, y + 0.75), 0.25, 0.11)
    c.usure(0.14); c.ombrer(c.HT, c.HT - 1.2, 0.35); return c.fin()


def porte():
    """Travée de porte de l'avant-corps, au-dessus du soubassement (z 1,8 à 5,7) : chambranle, bandeau de marbre rouge, fronton, assise lisse sous l'œil-de-bœuf."""
    c = Champ('porte', 50); c.assises(0.52, 1.2, 1.2, 1.4, 0.03); m = 1.5; c.pan(m - 1.12, 0, m + 1.12, 2.92, 4); c.cadre(m - 0.85, 0, m + 0.85, 2.5, 0.10, 6); c.cadre(m - 0.95, 0, m + 0.95, 2.6, 0.08, 9); k = (np.abs(c.x - m) < 1.0) & (c.y > 2.72) & (c.y < 2.88); c.met(k, 5, MARBRE); c.pan(m - 1.35, 3.62, m + 1.35, 3.76, 7); c.usure(0.15); c.coulures(2.8, 8, 0.25); return c.fin()


def oculus(nom, g):
    """Œil-de-bœuf entre deux figures de l'atelier de Jean Goujon, bas-relief très plat, étoffes emportées : la Renommée et la Gloire (a), la Guerre et la Paix
    (b), l'Histoire et la Victoire (c)."""
    c = Champ(nom, g); m, y = 1.5, 1.18; c.t *= 0.97; c.pan(0, 2.30, 3, 2.4, 5); t = 2.32
    A, B = {'a': ((FI.NYMPHE, FI.trompette, 125), (FI.NYMPHE, FI.couronne, 118)), 'b': ((FI.NYMPHE_B, FI.torche, None), (FI.NYMPHE_B, FI.rameau, None)), 'c': ((FI.NYMPHE_B, FI.tablette, 120), (FI.NYMPHE, FI.rameau, 125))}[nom[-1]]
    for s, (J, o, w) in ((1, A), (-1, B)): FI.figure(c, m - s * 1.10, 0.02, t, J, s, 2, robe=FI.JUPE_VENT, voiles=[FI.VOILE_DOS, (((0.2, 4.2), (1.6, 2.2), (2.35, 0.55)), (0.2, 0.42, 0.5), 5)], aile=w, objet=o)
    r = c.dist(m, y); c.met(r < 0.80, 9, PIERRE); c.met(r < 0.72, 6); c.met(r < 0.60, 10); c.met(r < 0.52, -16, VERRE * 0.8); c.v |= r < 0.52; c.q[r < 0.52] = 0.5; b = (r < 0.52) & ((np.abs(c.x - m) < 0.025) | (np.abs(c.y - y) < 0.025)); c.met(b, -9, BOISERIE); c.v &= ~b
    c.usure(0.12); c.ombrer(2.4, 1.7, 0.22); return c.fin()


def marbre():
    """Table de marbre noir dans l'entablement des avant-corps."""
    c = Champ('marbre', 51); c.cadre(0.10, 0.09, 1.60, 0.66, 0.07, 6); k = (c.x > 0.10) & (c.x < 1.60) & (c.y > 0.09) & (c.y < 0.66); c.met(k, 2, np.array([74, 72, 70.0])); return c.fin(ao=(4,))


# ------------------------------------------------------------------------------------------------ attique de Lescot et frontons
def attique(nom, g, w=0.72):
    """Travée d'attique : petite croisée à chambranle, trophées d'armes pendus de part et d'autre ; aux avant-corps, captifs agenouillés et guerriers debout (Mars et Bellone)."""
    c = Champ(nom, g); m = c.L / 2; c.t *= 0.97; c.moulures(((3.0, 3.12, 6), (3.12, 3.3, 11), (0, 0.22, 7), (0.22, 0.3, 3))); c.r = np.random.RandomState(g)
    for s in (-1, 1):
        if c.L < 6: FI.trophee(c, m + s * 1.62, 0.36, 2.92, g + s, 1.12); c.cadre(m + s * 1.62 - 0.5, 0.38, m + s * 1.62 + 0.5, 2.86, 0.03, 2)
        else: FI.figure(c, m + s * 1.72, 0.30, 3.35, FI.GENOUX, -s, 3, nu=True, homme=True, voiles=[(((-0.1, 2.2), (-0.9, 1.4), (-0.9, 0.2)), (0.3, 0.45, 0.5), 4)]); FI.figure(c, m + s * 3.0, 0.30, 2.62, FI.LEVE if s > 0 else FI.DEBOUT, -s, 3, nu=s > 0, homme=s > 0, robe=None if s > 0 else FI.JUPE, voiles=[FI.VOILE_DOS], objet=FI.lance); c.pan(m + s * 2.32 - 0.07, 0.3, m + s * 2.32 + 0.07, 3.0, 5)
    c.pan(m - w - 0.3, 0.3, m + w + 0.3, 2.85, 3); c.cadre(m - w, 0.42, m + w, 2.6, 0.14, 9); c.pan(m - w - 0.2, 0.3, m + w + 0.2, 0.42, 11); h = (np.abs(c.x - m) < w) & (c.y > 0.42) & (c.y < 2.6); c.verre(h, 0.72, 0.73, 0.022); k = h & (c.y > 1.75) & (g % 3 == 1) & c.v; c.t[k] = STORE * 0.8; c.pan(m - 0.05, 0.42, m + 0.05, 2.6, 0, BOISERIE); c.cadre(m - w + 0.06, 0.42, m + w - 0.06, 2.54, 0.06, 0, BOISERIE); c.v &= c.z < 0; c.t[h] *= 0.85
    c.usure(0.16); c.ombrer(3.3, 2.5, 0.25); return c.fin()


def fronton_l(nom='fronton-l'):
    """Frontons courbes de Lescot : l'écu au H couronné entre deux génies ailés ; l'autre, une figure assise entre deux compagnes (photo 231)."""
    c = Champ(nom, 60); c.t *= 0.96; c.r = np.random.RandomState(8); m = 4.3
    if nom == 'fronton-l':
        [FI.figure(c, m + s * 1.55, 0.06, 3.3, FI.VOLE, -s, 3, robe=(((-1.2, 1.75), (-3.0, 1.3), (-4.8, 0.45)), (0.4, 0.62, 0.7), 5), voiles=[(((-0.8, 2.4), (-2.4, 3.1), (-3.8, 2.5)), (0.2, 0.35, 0.3), 4)], aile=115) for s in (-1, 1)]; [c.guirlande((m + s * 0.6, 0.35), (m + s * 1.7, 0.10), 0.1, 0.12) for s in (-1, 1)]
        d = np.hypot((c.x - m) / 0.62, (c.y - 0.95) / 0.78); c.met(d < 1.2, 8); c.met(d < 1.0, 12); c.met(d < 0.84, 7); FI.chiffre(c, m, 0.55, 0.92, 9); [c.bosse(m + 0.2 * k, 1.93 + 0.06 * (2 - abs(k)), 0.09, 0.2, 8, 5) for k in range(-2, 3)]
    else:
        FI.figure(c, m, 0.10, 3.05, FI.ASSISE, 1, 6, robe=(((0.0, 2.9), (0.2, 1.8), (0.25, 0.05)), (0.5, 1.15, 1.25), 7), voiles=[(((-0.9, 4.6), (-2.1, 3.0), (-1.7, 0.4)), (0.2, 0.5, 0.6), 5)]); FI.figure(c, m - 1.42, 0.05, 2.05, FI.LEVE, 1, 4, robe=FI.JUPE, voiles=[FI.VOILE_DOS]); FI.figure(c, m + 1.42, 0.05, 2.05, FI.DEBOUT, -1, 4, nu=True, homme=True, voiles=[FI.VOILE_DOS]); [FI.figure(c, m + s * 2.65, 0.05, 2.0, FI.COUCHE, -s, 4, nu=s > 0, homme=s > 0, robe=None if s > 0 else (((-0.8, 1.2), (-2.4, 1.3), (-4.2, 0.2)), (0.35, 0.6, 0.55), 5)) for s in (-1, 1)]
    [c.rinceau(m + s * 3.45, 0.30, 0.26, s) for s in (-1, 1)]; return c.fin()


def cheneau():
    """Chéneau sculpté au pied du comble : grands masques ronds dans leur cuir, palmettes, volutes (photo 231)."""
    c = Champ('cheneau', 61); c.moulures(((0, 0.12, 6), (0.70, 0.78, 6)))
    for k in range(2): x = 0.6 + 1.2 * k; r = np.hypot(c.x - x, c.y - 0.44); c.met(r < 0.32, 6); c.met(r < 0.26, 3); c.bosse(x, 0.44, 0.17, 0.20, 9, 3); c.bosse(x, 0.40, 0.06, 0.09, 8, 9); [c.met(np.hypot((c.x - x - s * 0.07) / 0.035, (c.y - 0.49) / 0.022) < 1, 4) for s in (-1, 1)]; [c.rinceau(x + s * 0.44, 0.40, 0.17, s) for s in (-1, 1)]; [c.boudin((x * c.mx, 0.72 * c.mz), ((x + 0.17 * math.sin(a)) * c.mx, (0.72 + 0.21 * math.cos(a)) * c.mz), 4, 3, 4) for a in (-1.2, -0.6, 0, 0.6, 1.2)]
    m = (c.y > 0.78) & (c.z < 2); c.t[m] = ARDOISE * 0.8; return c.fin(ao=(4, 9))


def tympan():
    """Grand fronton triangulaire : écu rayonnant au milieu, génies ailés qui le portent, figures assises et couchées, trophées aux angles."""
    c = Champ('tympan', 62); m = 9.5; c.r = np.random.RandomState(11); r = c.dist(m, 2.05); a = np.arctan2(c.y - 2.05, c.x - m); e = (r > 0.9) & (r < 2.2) & (np.abs((a / math.pi * 14) % 1 - 0.5) < 0.22); c.met(e, 2.5); V = [FI.VOILE_DOS]
    for s in (-1, 1): FI.figure(c, m + s * 2.15, 0.12, 3.05, FI.LEVE, -s, 3, robe=FI.JUPE, voiles=V, aile=115); FI.figure(c, m + s * 4.05, 0.05, 3.0, FI.ASSISE, -s, 3, nu=s > 0, homme=s > 0, robe=None if s > 0 else (((0.0, 2.9), (0.2, 1.8), (0.25, 0.05)), (0.5, 1.1, 1.2), 7)); FI.figure(c, m + s * 6.2, 0.05, 2.7, FI.COUCHE, -s, 3, nu=s < 0, homme=s < 0, robe=None if s < 0 else (((-0.8, 1.2), (-2.4, 1.3), (-4.2, 0.2)), (0.35, 0.6, 0.55), 5)); [c.bosse(m + s * x, 0.3, 0.28, 0.28, 6) for x in (3.1, 5.2, 8.0)]
    c.met(r < 1.02, 9); c.met(r < 0.86, 4); FI.chiffre(c, m, 1.62, 0.95, 7); return c.fin(ao=(4, 10))


def horloge():
    """Milieu de l'attique du pavillon : le cadran entre deux figures assises, volutes et guirlandes. Heure fixe, aucun chiffre lisible."""
    c = Champ('horloge', 63); m, y = 2.6, 1.72; c.t *= 0.96; c.moulures(((3.0, 3.12, 6), (3.12, 3.3, 11), (0, 0.22, 7))); c.r = np.random.RandomState(4)
    for s in (-1, 1): FI.figure(c, m + s * 1.80, 0.26, 3.35, FI.ASSISE, -s, 3, robe=(((0.0, 2.9), (0.2, 1.8), (0.25, 0.05)), (0.5, 1.1, 1.2), 7), voiles=[(((-0.9, 4.6), (-1.7, 3.0), (-1.3, 0.4)), (0.2, 0.4, 0.5), 5)]); c.rinceau(m + s * 1.05, 0.50, 0.24, s); c.guirlande((m + s * 0.4, 2.92), (m + s * 1.5, 2.86), 0.12, 0.10)
    r = c.dist(m, y); a = np.arctan2(c.y - y, c.x - m); c.met(r < 1.12, 7, PIERRE); c.met(r < 1.0, 12); c.met(r < 0.86, 8, np.array([240, 236, 222.0])); c.met((r > 0.6) & (r < 0.8) & (np.abs((a / math.pi * 6 + 0.5) % 1 - 0.5) < 0.13), 8, FER); c.met(np.abs(r - 0.84) < 0.02, 8, FER)
    for t, l, e in ((1.0, 0.46, 0.035), (2.75, 0.7, 0.025)): u = (c.x - m) * math.cos(t) + (c.y - y) * math.sin(t); v = np.abs((c.y - y) * math.cos(t) - (c.x - m) * math.sin(t)); c.met((u > -0.12) & (u < l) & (v < e), 9, FER)
    c.usure(0.1); c.ombrer(3.3, 2.7, 0.2); return c.fin()


def fronton_h():
    """Triple fronton de l'Horloge : deux Renommées couchées dans le plus grand, tête et guirlande au milieu."""
    c = Champ('fronton-h', 64); m = 7.5; c.r = np.random.RandomState(5); [FI.figure(c, m + s * 2.3, 0.10, 3.7, FI.VOLE, -s, 3, robe=(((-1.2, 1.75), (-3.0, 1.3), (-4.8, 0.45)), (0.4, 0.62, 0.7), 5), aile=110) for s in (-1, 1)]; c.bosse(m, 1.5, 0.4, 0.55, 12, 2); c.bosse(m, 1.7, 0.6, 0.6, 7); [c.guirlande((m + s * 0.6, 1.8), (m + s * 1.9, 1.7), 0.35, 0.22) for s in (-1, 1)]; return c.fin()


def arcade_h():
    c = Champ('arcade-h', 65); m = 1.05; a = c.arche(m, 0.92, 0.1, 3.5); c.met(~a, 6); c.verre(a, 0.46, 0.5, 0.03); c.pan(m - 0.05, 0, m + 0.05, 4.4, 0, BOISERIE); c.met(a & (np.abs(c.y - 3.45) < 0.06), 0, BOISERIE); c.v &= c.z < 0; return c.fin(ao=(4,))


def drape():
    """Le tour d'une cariatide, le devant au milieu : la figure drapée (bras croisés sous la poitrine), les plis de la robe et du manteau sur les côtés."""
    c = Champ('drape', 66); c.z = 5 * np.abs(np.sin(c.x * 22 + 0.8 * np.sin(c.y * 1.6))) * np.clip((3.9 - c.y) / 0.5, 0, 1); FI.figure(c, 0.70, 0.02, 4.55, {**FI.CROISE, 'ma': ((-0.45, 5.05), (0.55, 4.85))}, 1, 5, robe=FI.JUPE, voiles=[(((-0.75, 6.2), (-1.0, 4.0), (-0.6, 1.4)), (0.18, 0.32, 0.42), 4)])
    k = 0.66 + 0.40 * np.cos((c.x - 0.7) / 0.7 * 2.0); c.t *= np.clip(k, 0.5, 1.06)[..., None] * 1.12; return c.fin()


# ------------------------------------------------------------------------------------------------ combles, passages, lointains
def ardoise(): c = Champ('ardoise', 70, ARDOISE); j = (c.y / 0.2).astype(int); i = ((c.x + 0.1 * (j % 2)) / 0.2).astype(int); c.t *= (0.84 + 0.3 * c.r.rand(64, 64)[j % 64, i % 64])[..., None]; c.z = -((c.y / 0.2) % 1) * 1.5; return c.fin(ao=(4,))


def plomb(): return Champ('plomb', 71, PLOMB).fin(suie=0.2)


def crete():
    c = Champ('crete', 72, PLOMB * 0.72); c.pan(0, 0, 3, 0.2, 5); c.pan(0, 0.85, 3, 0.95, 5)
    for k in range(6): x = 0.25 + 0.5 * k; c.bosse(x, 0.52, 0.17, 0.3, 8); c.cable([(x + 0.2, 0.3), (x + 0.25, 0.6), (x + 0.3, 0.3)], 0.04, 3); c.bosse(x, 1.0, 0.07, 0.1, 6)
    c.t[(c.z < 1.5)] *= 0.45; return c.fin(ao=(4,))


def balustre():
    """Balustrade pleine page : socle, douze balustres sur le ciel gris du fond, tablette."""
    c = Champ('balustre', 73); c.moulures(((0, 0.3, 6), (1.12, 1.4, 9))); g = (c.y >= 0.3) & (c.y < 1.12); c.met(g, -8, PIERRE * 0.42); u = np.abs((c.x / 0.2) % 1 - 0.5) * 0.2; r = 0.035 + 0.045 * np.exp(-((c.y - 0.52) / 0.16) ** 2) + 0.02 * (np.abs(c.y - 0.95) < 0.04); m = g & (u < r); c.met(m, 0, PIERRE); c.z[m] += 60 * np.sqrt(np.clip(r * r - u * u, 0, 1))[m]; return c.fin(ao=(4,))


def cheminee(): c = Champ('cheminee', 74); c.assises(0.4, 0.9); c.moulures(((5.6, 6, 8), (4.9, 5.1, 6), (0, 0.4, 5))); c.cadre(0.5, 1.2, 1.7, 4.2, 0.2, 5); c.usure(0.25); return c.fin()


def voute():
    """Caisson de la voûte des passages, à rosace."""
    c = Champ('voute', 75); c.t *= 0.86
    for e, z in ((1.05, -3), (0.9, -6), (0.72, -10)): c.met((np.abs(c.x - 1.2) < e) & (np.abs(c.y - 1.2) < e), z)
    a = np.arctan2(c.y - 1.2, c.x - 1.2); r = c.dist(1.2, 1.2); m = r < 0.5 * (0.78 + 0.22 * np.cos(8 * a)); c.met(m, -4); c.bosse(1.2, 1.2, 0.16, 0.16, 8, -3); c.usure(0.2); return c.fin()


def bois():
    """Porte d'avant-corps (photo 35293742255) : deux vantaux couleur de pierre brune, treillis de losanges devant la vitre, panneaux à pointe de diamant en bas."""
    c = Champ('bois', 76, np.array([168, 146, 122.0])); c.pan(0.825, 0, 0.875, 4.3, -4)
    for s in (0, 0.85):
        for a, b in ((2.02, 3.55), (3.72, 4.08)):
            k = (c.x > 0.15 + s) & (c.x < 0.71 + s) & (c.y > a) & (c.y < b); c.cadre(0.15 + s, a, 0.71 + s, b, 0.05, 3); u, v = (c.x - s) / 0.14, c.y / 0.24; g = (np.abs((u + v) % 1 - 0.5) < 0.09) | (np.abs((u - v) % 1 - 0.5) < 0.09); c.met(k, -4, VERRE); c.v |= k & ~g; c.met(k & g, -1, np.array([150, 128, 106.0]))
        c.cadre(0.15 + s, 1.55, 0.71 + s, 1.82, 0.04, 3); c.cadre(0.15 + s, 0.28, 0.71 + s, 1.38, 0.05, 3); c.z += np.where((c.x > 0.15 + s) & (c.x < 0.71 + s) & (c.y > 0.28) & (c.y < 1.38), 10 * np.clip(np.minimum(np.minimum(c.x - 0.15 - s, 0.71 + s - c.x) / 0.28, np.minimum(c.y - 0.28, 1.38 - c.y) / 0.55), 0, 1), 0)
    c.q[:] = 0.35; return c.fin()


def sombre(): return Champ('sombre', 77, np.array([44, 38, 32.0])).fin()


def _vue(nom, dessin):
    """Ce qu'on voit derrière une grille : une petite peinture, ciel compris."""
    _, _, w, h = ZONES[nom]; im = Image.new('RGB', (w * 4, h * 4)); d = ImageDraw.Draw(im); k = w * 4 / 8.0; Y = lambda y: h * 4 - y * k
    for j in range(h * 4): t = j / (h * 4); d.line([(0, j), (w * 4, j)], fill=(int(150 + 60 * t), int(178 + 40 * t), int(206 + 20 * t)))
    R = lambda x0, y0, x1, y1, c: d.rectangle([x0 * k, Y(y1), x1 * k, Y(y0)], fill=c); dessin(R, lambda P, c: d.polygon([(x * k, Y(y)) for x, y in P], fill=c)); return im.resize((w, h), Image.LANCZOS), np.zeros((h, w), np.uint8)


def vue_s():
    """Sud : la passerelle des Arts vers la coupole de l'Institut."""
    def f(R, P):
        S, O, A = (222, 206, 174), (150, 134, 112), (92, 100, 112); R(0, 0, 8, 1.55, (168, 150, 124)); R(0, 1.5, 8, 2.9, S); R(0, 2.9, 8, 3.2, A)
        for k in range(20): R(0.15 + 0.4 * k, 1.75, 0.3 + 0.4 * k, 2.15, O); R(0.15 + 0.4 * k, 2.35, 0.3 + 0.4 * k, 2.7, O)
        R(3.0, 1.5, 5.0, 3.5, (232, 216, 184)); P([(2.9, 3.5), (5.1, 3.5), (4, 4.05)], (214, 198, 166)); [R(3.15 + 0.42 * k, 1.6, 3.27 + 0.42 * k, 3.4, (246, 232, 204)) for k in range(5)]; R(3.75, 1.5, 4.25, 2.6, (84, 72, 60)); R(3.35, 3.9, 4.65, 4.7, S); [R(3.48 + 0.3 * k, 4.0, 3.6 + 0.3 * k, 4.55, O) for k in range(4)]
        P([(3.3, 4.7), (3.36, 5.2), (3.6, 5.65), (4, 5.85), (4.4, 5.65), (4.64, 5.2), (4.7, 4.7)], A); [P([(4 + a, 4.7), (4 + a * 0.4, 5.75), (4 + a * 0.4 + 0.03, 5.75), (4 + a + 0.05, 4.7)], (206, 172, 92)) for a in (-0.45, -0.2, 0.15, 0.4)]; R(3.86, 5.8, 4.14, 6.25, S); P([(3.84, 6.25), (4.16, 6.25), (4, 6.7)], A); P([(2.6, 0), (5.4, 0), (4.5, 1.5), (3.5, 1.5)], (150, 128, 100)); [P([(4 + s * 1.5, 0), (4 + s * 1.56, 0), (4 + s * 0.52, 1.75), (4 + s * 0.5, 1.75)], (60, 66, 64)) for s in (-1, 1)]
    return _vue('vue-s', f)


def vue_n():
    """Nord : la rue de Marengo entre ses immeubles de pierre."""
    def f(R, P):
        S, O, A = (222, 206, 174), (136, 122, 104), (104, 112, 124); R(0, 0, 8, 1.55, (128, 124, 118)); fuite = 1.6
        for s in (-1, 1):
            X = lambda t: 4 + s * 3.6 * (1 - t) ** 1.3 + s * 0.55; Z = lambda y, t: fuite + (y - fuite) * (1 - t) ** 1.3 + 0.0
            P([(4 + s * 4.2, 0.4), (4 + s * 4.2, 7.2), (X(0.95), 3.0), (X(0.95), 1.5)], S if s < 0 else (188, 172, 146)); P([(4 + s * 4.2, 7.2), (4 + s * 4.2, 8), (X(0.95), 3.2), (X(0.95), 3.0)], A)
            for i in range(9):
                t0, t1 = i / 10, i / 10 + 0.045
                for y in (2.2, 3.3, 4.4, 5.5): x0, x1 = X(t0), X(t1); f0, f1 = (1 - t0) ** 1.3 * 0.9 + 0.1, (1 - t1) ** 1.3 * 0.9 + 0.1; P([(x0, fuite + (y - fuite) * f0), (x0, fuite + (y + 0.7 - fuite) * f0), (x1, fuite + (y + 0.7 - fuite) * f1), (x1, fuite + (y - fuite) * f1)], O)
        R(3.45, 1.5, 4.55, 2.7, (212, 198, 168)); P([(2.6, 0), (5.4, 0), (4.4, 1.55), (3.6, 1.55)], (146, 142, 136))
    return _vue('vue-n', f)


def atlas():
    """(image, masque rugosité / métal au quart), ligne 0 en bas."""
    F = {'ent1': lambda: entablement('ent1', 1), 'ent2': lambda: entablement('ent2', 2), 'ent3': lambda: entablement('ent3', 3), 'dé': de, 'vitrail2': lambda: vitrail('vitrail2', 31, 4.2), 'vitrail3': lambda: vitrail('vitrail3', 32, 1.7), 'croisee2': lambda: croisee('croisee2', 34, 2.2), 'croisee3': lambda: croisee('croisee3', 38, 4.3, 0.9), **{n: (lambda n=n, g=g: oculus(n, g)) for g, n in enumerate(('oculus-a', 'oculus-b', 'oculus-c'))},
         'baie2': lambda: baie('baie2', 40, 0.9, False), 'baiea2': lambda: baie('baiea2', 41, 0.9, True), 'baie3': lambda: baie('baie3', 42, 0.9, False), 'baiea3': lambda: baie('baiea3', 43, 0.9, True), 'fronton-t': lambda: fronton('fronton-t', 36), 'fronton-c': lambda: fronton('fronton-c', 37),
         'niche-a': lambda: niche('niche-a', 44, 0.9, 3.6), 'niche-b': lambda: niche('niche-b', 47, 0.9, 3.6), 'niche-c': lambda: niche('niche-c', 46, 0.5, 3.1, medaillon=True), 'niche-d': lambda: niche('niche-d', 49, 0.5, 3.1, medaillon=True), 'niche-e': lambda: niche('niche-e', 48, 0.6, 2.7, False),
         'attique-a': lambda: attique('attique-a', 55), 'attique-b': lambda: attique('attique-b', 58), 'attique-c': lambda: attique('attique-c', 57), 'fronton-l': fronton_l, 'fronton-m': lambda: fronton_l('fronton-m'), 'fronton-h': fronton_h, 'arcade-h': arcade_h, 'vue-n': vue_n, 'vue-s': vue_s}
    im, ms = Image.new('RGB', (L, H)), Image.new('L', (L, H))
    for n, (x, y, l, h) in ZONES.items(): a, b = (F.get(n) or globals()[n])(); assert a.size == (l, h), n; im.paste(a, (x, y)); ms.paste(Image.fromarray(b), (x, y))
    v = np.asarray(ms.resize((L // 4, H // 4), Image.BOX), float)[::-1] / 255; m = np.zeros((H // 4, L // 4, 4), np.uint8); m[..., 1] = np.round(235 - 200 * np.minimum(1, v * 3)); m[..., 2] = np.round(REFLET * v); m[..., 3] = 255
    return np.ascontiguousarray(np.asarray(im)[::-1]), m


def textures():
    from zones_outils import webp
    a, m = atlas(); return [dict(nom='carree', l=L, h=H, c=0, data=webp(a, 90), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='carree-m', l=L // 4, h=H // 4, c=4, data=m.tobytes(), plans=1, rep=0, aniso=2)]


# la pierre au soleil, celle qui n'a que le ciel et le renvoi chaud de la cour, et ses dessous et creux
COULEURS = {'': [1.16, 1.1, 1.02], '-dos': [2.9, 2.28, 1.62], '-creux': [2.0, 1.5, 1.0], '-fond': [2.0, 1.5, 1.0]}


def mats():
    t = {'map': 'carree', 'roughnessMap': 'carree-m', 'metalnessMap': 'carree-m'}
    return [dict(nom='z-carree' + k, base='t38-vitres', tex=t, coul=c, **({'plein': 1} if k == '-fond' else {})) for k, c in COULEURS.items()]


if __name__ == '__main__':
    import sys
    a, m = atlas(); Image.fromarray(a[::-1]).save(sys.argv[1]); print('échelle %.2f' % ECHELLE, 'plein à %.0f %%' % (100 * sum(l * h for _, _, l, h in ZONES.values()) / L / H))
