"""Relief peint des immeubles ordinaires (T451) : la façade est sculptée en hauteurs (mètres devant le nu du mur), éclairée une fois, d'en
haut à gauche, avec ses ombres portées et ses creux, puis collée dans l'atlas de `zones_royale_facades.py` à la place de l'ancien dessin :
mêmes rangées, mêmes trois immeubles (`A.DESSINS`), même mémoire. Vu dans des photos libres des rues Tronchet et du Havre (Wikimedia
Commons) : refends, balcons filants sur consoles, garde-corps à volutes, frontons, clefs, bandeaux, corniche à modillons, ciel dans les vitres."""
import math

import numpy as np
from PIL import Image, ImageDraw

import zones_royale_facades as A

SS = 2                                                                            # suréchantillonnage de l'atlas
PIERRE, VERRE, BOIS, PEINT, FER, GLACE = range(6)
MASQUE = [(0, 235, 0), (0, 26, 235), (0, 200, 0), (0, 150, 0), (0, 150, 0), (0, 45, 95)]        # rugosité et métal de chaque matière (`Toile`)
TONS = [(219, 206, 180), (226, 220, 206), (203, 190, 166)]                         # calcaire blond, façade ravalée, pierre plus grise
NOIR, BLANC = (30, 31, 35), (224, 221, 212)
LUM = (-0.46, 0.58, 0.67)                                                          # vers la lumière : de gauche, d'en haut, de face
# croisées de chaque dessin : demi-largeur, puis (bas, haut) des six étages au-dessus de leur plancher ; `maisons.py` y perce ses baies
FEN = [(0.62, ((0.5, 2.42), (0.1, 2.5), (0.36, 2.55), (0.42, 2.5), (0.1, 2.45), (0.5, 2.3))),
       (0.58, ((0.5, 2.45), (0.1, 2.55), (0.45, 2.55), (0.45, 2.5), (0.45, 2.5), (0.55, 2.35))),
       (0.84, ((0.42, 2.4), (0.1, 2.5), (0.36, 2.5), (0.4, 2.5), (0.1, 2.45), (0.5, 2.3)))]
BALCON = [(1, 4), (1,), (1, 4)]                                                   # étages à balcon filant de chaque dessin
Z_CORNICHE = 22.92                                                                # bande de corniche à modillons, 1,08 m, au-dessus des trois immeubles
SOCLE_V, BANDEAU_V, MONTANT = 0.42, 2.72, 0.24                                     # devanture : soubassement, bandeau, montants


def _moyenne(a, r):
    """Moyenne glissante des colonnes, sur 2r + 1 lignes, passée deux fois."""
    for _ in range(2): q = np.cumsum(np.pad(a, ((r + 1, r), (0, 0)), 'edge'), 0, dtype=np.float64); a = ((q[2 * r + 1:] - q[:-2 * r - 1]) / (2 * r + 1)).astype(np.float32)
    return a


class Modele:
    """Un cadre de l'atlas, de (x0, z0) à (x0 + l, z0 + h) mètres : hauteurs, teintes et matières au double de sa finesse."""
    def __init__(self, T, x0, z0, l, h, ton, graine=1):
        self.T, self.x0, self.z0, self.r = T, x0, z0, np.random.RandomState(graine)
        self.b = (T.X(x0), T.Z(z0 + h), T.X(x0 + l), T.Z(z0)); self.W, self.H = (self.b[2] - self.b[0]) * SS, (self.b[3] - self.b[1]) * SS
        self.px, self.l, self.h = self.H / h, l, h; self.kx = self.W / l
        self.z = np.zeros((self.H, self.W), np.float32); self.c = np.empty((self.H, self.W, 3), np.float32); self.c[:] = ton; self.m = np.zeros((self.H, self.W), np.uint8); self.o = np.ones((self.H, self.W), np.float32)
        self.X = ((np.arange(self.W) + 0.5) / self.kx).astype(np.float32); self.Z = (h - (np.arange(self.H) + 0.5) / self.px).astype(np.float32)

    def s(self, x0, z0, x1, z1): f = lambda v, n: min(n, max(0, int(round(v)))); return slice(f((self.h - z1) * self.px, self.H), f((self.h - z0) * self.px, self.H)), slice(f(x0 * self.kx, self.W), f(x1 * self.kx, self.W))

    def rect(self, x0, z0, x1, z1, h=None, c=None, m=None, ajout=0.0):
        s = self.s(x0, z0, x1, z1)
        if h is not None: self.z[s] = h
        self.z[s] += ajout
        if c is not None: self.c[s] = c
        if m is not None: self.m[s] = m

    def ombre(self, x0, z0, x1, z1, bas, haut):
        s = self.s(x0, z0, x1, z1); n = s[0].stop - s[0].start
        if n > 0: self.o[s] *= np.linspace(haut, bas, n, dtype=np.float32)[:, None]

    def assises(self, x0, z0, x1, z1, pas=0.36, bloc=(0.7, 1.15), creux=0.007, large=0.014, ecart=0.022):
        """Pierre de taille : assises en quinconce, joints fins, chaque bloc son ton."""
        z = z0; k = 0
        while z < z1 - 0.02:
            zb = min(z1, z + pas); x = x0 - bloc[1] * self.r.rand()
            while x < x1:
                l = bloc[0] + (bloc[1] - bloc[0]) * self.r.rand(); a, b = max(x0, x), min(x1, x + l); s = self.s(a, z, b, zb); self.c[s] *= 1 + ecart * self.r.randn(); x += l
                if a > x0: self.rect(a, z, a + large, zb, ajout=-creux)
            self.rect(x0, z, x1, z + large, ajout=-creux); z += pas; k += 1

    def refends(self, x0, z0, x1, z1, pas=0.42, creux=0.045, large=0.055, debout=0.0):
        """Lignes de refend, à fond plat et bords chanfreinés ; `debout` : joints montants en quinconce."""
        g = lambda d: np.clip((large / 2 + 0.018 - np.abs(d)) / 0.018, 0, 1) * creux
        s = self.s(x0, z0, x1, z1); Z = self.Z[s[0]] - z0; X = self.X[s[1]] - x0; q = np.mod(Z + pas / 2, pas) - pas / 2; t = np.repeat(g(q)[:, None], len(X), 1)
        if debout:
            rang = np.floor(Z / pas).astype(int); d = np.mod(X[None, :] + (rang[:, None] % 2) * debout / 2, debout); t = np.maximum(t, g(np.minimum(d, debout - d)))
        self.z[s] -= t

    def profil(self, x0, z0, x1, z1, P):
        """Moulure horizontale : `P` [(part de la hauteur, saillie)] de bas en haut."""
        s = self.s(x0, z0, x1, z1); t = (self.Z[s[0]] - z0) / (z1 - z0); self.z[s] = np.interp(t, *zip(*P))[:, None]; self.m[s] = PIERRE

    def cadre(self, x0, z0, x1, z1, lg, P, bas=False):
        """Chambranle mouluré autour de l'ouverture : `P` [(part de la largeur depuis la baie, saillie)]."""
        s = self.s(x0 - lg, z0 - (lg if bas else 0), x1 + lg, z1 + lg); X, Z = self.X[s[1]][None, :], self.Z[s[0]][:, None]
        d = np.maximum(np.maximum(x0 - X, X - x1), np.maximum(Z - z1, (z0 - Z) if bas else -9)); q = (d > 0) & (d <= lg); self.z[s] = np.where(q, np.interp(d / lg, *zip(*P)), self.z[s])

    def forme(self, pts, h, c=None, m=None, mode='max', bombe=0.0):
        """Polygone posé à la hauteur `h`, bombé vers son milieu de `bombe`."""
        im = Image.new('L', (self.W, self.H)); ImageDraw.Draw(im).polygon([(x * self.kx, (self.h - z) * self.px) for x, z in pts], fill=255); q = np.asarray(im) > 0
        t = h
        if bombe: X = [p[0] for p in pts]; a, b = min(X), max(X); t = h + bombe * np.sqrt(np.clip(1 - ((self.X - (a + b) / 2) / max(1e-3, (b - a) / 2)) ** 2, 0, 1))[None, :]
        self.z = np.where(q, np.maximum(self.z, t) if mode == 'max' else t, self.z).astype(np.float32)
        if c is not None: self.c[q] = c
        if m is not None: self.m[q] = m

    def bosse(self, x, z, rx, rz, h, base=0.0):
        s = self.s(x - rx, z - rz, x + rx, z + rz); d = ((self.X[s[1]][None, :] - x) / rx) ** 2 + ((self.Z[s[0]][:, None] - z) / rz) ** 2; self.z[s] = np.where(d < 1, np.maximum(self.z[s], base + h * np.sqrt(np.clip(1 - d, 0, 1))), self.z[s])

    # ------------------------------------------------------------ ornements
    def guirlande(self, x0, x1, z, fleche, base=0.03):
        n = max(5, int((x1 - x0) / 0.055))
        for k in range(n + 1): t = 2 * k / n - 1; self.bosse(x0 + (x1 - x0) * k / n, z - fleche * (1 - t * t), 0.05 + 0.035 * (1 - t * t), 0.055 + 0.03 * (1 - t * t), 0.05 + 0.02 * (k % 2), base)
        for x in (x0, x1): self.bosse(x, z + 0.02, 0.07, 0.07, 0.07, base); self.bosse(x, z - 0.14, 0.035, 0.13, 0.04, base)

    def cartouche(self, x, z, r=0.17, base=0.05):
        for a in range(8): t = a * math.pi / 4; self.bosse(x + math.cos(t) * r * 0.95, z + math.sin(t) * r * 0.95, r * 0.42, r * 0.42, 0.06, base)
        self.bosse(x, z, r * 0.75, r * 0.85, 0.1, base)
        for s in (-1, 1):
            for k in range(4): self.bosse(x + s * (r * 1.25 + k * 0.085), z - 0.03 + 0.05 * math.sin(k * 1.4), 0.07 - 0.009 * k, 0.05, 0.05, base)

    def console(self, x, z0, z1, l=0.17, av=0.2):
        """Console galbée vue de face : tête, creux, volute du bas et goutte."""
        h = z1 - z0; s = self.s(x - l / 2, z0, x + l / 2, z1); t = (self.Z[s[0]] - z0) / h; X = np.abs(self.X[s[1]] - x) / (l / 2)
        p = np.interp(t, (0, 0.12, 0.3, 0.55, 0.85, 1), (0.25, 0.5, 0.36, 0.55, 1, 1)) * av; self.z[s] = np.maximum(self.z[s], p[:, None] * (1 - 0.1 * (np.mod(X * 3, 1) < 0.3))[None, :])
        self.bosse(x, z0 + 0.06, l * 0.42, 0.07, 0.05, av * 0.3); self.rect(x - l / 2 - 0.02, z1 - 0.05, x + l / 2 + 0.02, z1, av * 1.08)

    def clef(self, x, z, h=0.36, l=0.2, av=0.14):
        self.forme([(x - l * 0.38, z - 0.03), (x + l * 0.38, z - 0.03), (x + l * 0.62, z + h), (x - l * 0.62, z + h)], av, bombe=0.03); self.bosse(x, z + h * 0.32, l * 0.4, h * 0.3, 0.07, av)

    def fronton(self, x, w, z, h, rond):
        """Corniche sur deux consoles, puis fronton triangulaire ou cintré à cartouche."""
        for s in (-1, 1): self.console(x + s * (w + 0.13), z - 0.42, z, 0.15, 0.17)
        self.profil(x - w - 0.3, z, x + w + 0.3, z + 0.13, [(0, 0.12), (0.35, 0.16), (0.4, 0.24), (1, 0.27)]); n = 14 if rond else 2; b = w + 0.32
        C = lambda k: (x - b + 2 * b * k / n, z + 0.13 + (h * math.sin(math.pi * k / n) ** 0.75 if rond else h * (1 - abs(2 * k / n - 1)))); P = [C(k) for k in range(n + 1)]
        self.forme(P, 0.25); self.forme([(x + (a - x) * 0.8, z + 0.13 + (c - z - 0.13) * 0.68) for a, c in P], 0.05, mode='pose'); self.cartouche(x, z + 0.13 + h * 0.34, min(0.12, h * 0.3), 0.05)

    def fer(self, x0, z0, x1, z1, module=0.42, k=4):
        """Garde-corps de fonte : lisses, barreaux, volutes adossées et rosaces."""
        W, H = int((x1 - x0) * self.kx * k / SS), int((z1 - z0) * self.px * k / SS); e = self.px * k / SS; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); n = max(1, int(round((x1 - x0) / module))); p = W / n; ep = int(0.021 * e)
        for a, b in ((0, 0.055), (0.13, 0.155), (z1 - z0 - 0.2, z1 - z0 - 0.175), (z1 - z0 - 0.045, z1 - z0)): d.rectangle((0, H - b * e, W, H - a * e), fill=255)
        h0, h1 = 0.155 * e, (z1 - z0 - 0.2) * e; hm = (h0 + h1) / 2; dh = h1 - h0
        for i in range(n):
            cx = (i + 0.5) * p; d.rectangle((i * p - ep * 0.6, 0, i * p + ep * 0.6, H), fill=255); r = min(p * 0.2, dh * 0.2)
            for s in (-1, 1):
                for v, a0 in ((1, 0), (-1, 0)):                                   # deux C adossés, en haut et en bas
                    yc = H - (hm + v * dh * 0.25); xc = cx + s * r * 1.02; d.arc((xc - r, yc - r, xc + r, yc + r), 0, 360, fill=255, width=ep); d.ellipse((xc - r * 0.36, yc - r * 0.36, xc + r * 0.36, yc + r * 0.36), fill=255)
                d.line((cx + s * p * 0.5, H - h0, cx + s * p * 0.12, H - hm), fill=255, width=ep); d.line((cx + s * p * 0.5, H - h1, cx + s * p * 0.12, H - hm), fill=255, width=ep)
            q = p * 0.1; d.ellipse((cx - q, H - hm - q, cx + q, H - hm + q), fill=255)
            for j in range(4): xj = (i + j / 4) * p; d.rectangle((xj, H - h0, xj + ep * 0.5, H - 0.05 * e), fill=255); d.rectangle((xj, 0, xj + ep * 0.5, H - h1), fill=255)
        s = self.s(x0, z0, x1, z1); a = np.asarray(im.resize((s[1].stop - s[1].start, s[0].stop - s[0].start), Image.BOX), np.float32)[..., None] / 255; q = np.clip(a * 1.6, 0, 1)
        dec = (int(0.05 * self.px), int(0.04 * self.kx)); so = np.roll(q[..., 0], dec, (0, 1)); self.o[s] *= 1 - 0.38 * so * (1 - q[..., 0])           # l'ombre du fer sur ce qui est derrière
        self.c[s] = self.c[s] * (1 - q) + np.array(NOIR, np.float32) * q; self.m[s] = np.where(q[..., 0] > 0.5, FER, self.m[s]); self.o[s] = np.where(q[..., 0] > 0.6, 1.0, self.o[s])

    def reflet(self, x0, z0, x1, z1, clair=(158, 140, 118), fonce=(50, 44, 38)):
        """Verre : l'immeuble d'en face et ses souches dans le bas, le ciel au-dessus de la ligne des toits."""
        s = self.s(x0, z0, x1, z1); X, Z = self.X[s[1]] - x0, (self.Z[s[0]] - z0) / (z1 - z0)
        if not len(X) or not len(Z): return
        g = self.r.rand(6); t = 0.5 + 0.2 * g[0] + 0.05 * np.sign(np.sin(X * 7 + g[1] * 6)) + 0.035 * np.sign(np.sin(X * 17 + g[2] * 6)) + 0.12 * (g[3] - 0.5) * X / max(0.1, x1 - x0)
        ciel = np.clip((Z[:, None] - t[None, :]) / 0.035, 0, 1); mur = 1 + 0.3 * (np.sin(X * 11 + g[4] * 6) > 0.35)[None, :] * (np.sin(Z * 26 + g[5] * 6) > 0.1)[:, None]; haut = 0.78 + 0.36 * Z[:, None]
        self.c[s] = (np.array(fonce)[None, None, :] * mur[..., None] * (1 - ciel[..., None]) + np.array(clair)[None, None, :] * (haut * ciel)[..., None]); self.m[s] = VERRE

    def croisee(self, x, w, z0, z1, creux=0.24, carreaux=3, bois=BLANC, rideau=True):
        """Fenêtre à la française au fond de son tableau : dormant, deux vantaux, petits bois, voilages, reflet."""
        self.rect(x - w, z0, x + w, z1, -creux, bois, BOIS); zi = z1 - 0.5 if z1 - z0 > 2.2 else None; e = 0.07
        for s in (-1, 1):
            a, b = (x - w + e, x - 0.045) if s < 0 else (x + 0.045, x + w - e)
            for za, zb, n in ((z0 + 0.3, (zi or z1) - 0.06, carreaux), *(((zi + 0.02, z1 - e, 1),) if zi else ())):
                self.rect(a, za, b, zb, -creux - 0.03); self.reflet(a, za, b, zb)
                if rideau and self.rid > 0.35:                                     # voilage tiré vers le bord, plus ou moins
                    q = self.rid * (b - a) * 0.75; u, v = (a, a + q) if s < 0 else (b - q, b); t = self.s(u, za, v, zb); pl = 0.88 + 0.12 * np.sin(self.X[t[1]] * 75)
                    self.c[t] = self.c[t] * 0.25 + 0.75 * np.array((176, 172, 162)) * pl[None, :, None]
                for j in range(1, n): zj = za + (zb - za) * j / n; self.rect(a, zj - 0.013, b, zj + 0.013, -creux, bois, BOIS)
        self.profil(x - w + 0.02, z0 + 0.02, x + w - 0.02, z0 + 0.28, [(0, -creux), (0.2, -creux), (0.25, -creux - 0.02), (0.75, -creux - 0.02), (0.8, -creux), (1, -creux)]); s = self.s(x - w + 0.02, z0 + 0.02, x + w - 0.02, z0 + 0.28); self.m[s] = BOIS

    def persiennes(self, x, w, z0, z1, l=0.52):
        for s in (-1, 1):
            a = x + s * (w + 0.05) - (l if s < 0 else 0); self.rect(a, z0, a + l, z1, 0.05, (203, 205, 200), BOIS); t = self.s(a + 0.05, z0 + 0.07, a + l - 0.05, z1 - 0.07); q = np.mod(self.Z[t[0]], 0.075) / 0.075
            self.z[t] = (0.015 + 0.035 * q)[:, None]; self.rect(a + 0.05, (z0 + z1) / 2 - 0.04, a + l - 0.05, (z0 + z1) / 2 + 0.04, 0.05)

    # ------------------------------------------------------------ éclairage
    def coller(self):
        """Éclaire les hauteurs et colle le cadre dans la toile, ramené à sa finesse."""
        z = self.z; gz, gx = np.gradient(z); gx = np.clip(gx * self.kx, -2.2, 2.2); gz = np.clip(-gz * self.px, -2.2, 2.2); lx, lz, ly = LUM
        n = (ly - gx * lx - gz * lz) / np.sqrt(1 + gx * gx + gz * gz) / ly; clair = np.clip(1 + (n - 1) * 0.62, 0.42, 1.34)
        om = np.zeros_like(z); pas = 1.6; d = math.hypot(lx, lz)                   # ombres portées : on remonte vers la lumière
        for k in range(1, 46):
            t = k * pas; i, j = int(round(t * lz / d)), int(round(-t * lx / d)); q = np.empty_like(z); q[i:, j:] = z[:z.shape[0] - i, :z.shape[1] - j]; q[:i] = -1; q[:, :j] = -1; om = np.maximum(om, np.clip((q - z - t / self.px * ly / d) / 0.018, 0, 1))
        flou = lambda r: _moyenne(_moyenne(z, r).T, r).T; creux = np.clip((flou(4) - z) * 3.2, 0, 0.36) + np.clip((flou(14) - z) * 1.9, 0, 0.34)
        k = clair * (1 - 0.5 * om) * (1 - creux) * self.o; a = np.clip(self.c * k[..., None], 0, 255).astype(np.uint8); T = self.T; w, h = self.b[2] - self.b[0], self.b[3] - self.b[1]
        T.img.paste(Image.fromarray(a).resize((w, h), Image.BOX), self.b[:2]); M = np.array(MASQUE, np.uint8)[self.m]; T.msk.paste(Image.fromarray(M[SS // 2::SS, SS // 2::SS][:h, :w].copy()), self.b[:2])


def immeuble(T, d):
    """Un des trois immeubles de la rangée 0 – 24 m."""
    x0, nb, bay = A.DESSINS[d]; ton = TONS[d]; M = Modele(T, x0, A.Z_NORD, nb * bay, 24.0, ton, 40 + d); L = nb * bay; r = M.r; w = FEN[d][0]
    M.assises(0, 0, L, 24, 0.34 if d != 1 else 0.44, creux=(0.007, 0.003, 0.01)[d], ecart=(0.022, 0.01, 0.03)[d])
    M.refends(0, 0.55, L, 3.55, 0.38, debout=0 if d else 0.9); M.profil(0, 0, L, 0.5, [(0, 0.05), (0.85, 0.05), (1, 0.0)]); M.c[M.s(0, 0, L, 0.5)] *= 0.86
    for b in range(nb):                                                          # rez-de-chaussée, pour les murs plats
        x = (b + 0.5) * bay
        if d == 0:
            C = [(x - 1.12, 0)] + [(x - 1.12 * math.cos(math.pi * k / 16), 2.35 + 1.12 * math.sin(math.pi * k / 16)) for k in range(17)] + [(x + 1.12, 0)]; G = [(x + (a - x) * 1.17, 2.35 + (z - 2.35) * 1.17 if z > 2.35 else z) for a, z in C]
            M.forme(G, 0.05); M.forme(C, -0.3, (40, 39, 40), PEINT, 'pose'); vitrine(M, x - 0.98, 0.45, x + 0.98, 2.3, b); M.rect(x - 1.1, 2.3, x + 1.1, 2.4, -0.2, (40, 39, 40), PEINT); M.clef(x, 3.42, 0.3, 0.26, 0.16)
        elif d == 1 and b: porte(M, x - 0.95, 0, 1.9, 3.3, 1)
        else: devanture(M, x - 1.4, 0, 2.8, 3.5, 3 * b + d)
    M.rect(0, 3.55, L, 4.3, 0.0); M.profil(0, 3.58, L, 3.68, [(0, 0.0), (0.4, 0.05), (1, 0.05)]); M.profil(0, 4.02, L, 4.34, [(0, 0.0), (0.2, 0.05), (0.45, 0.07), (0.5, 0.17), (0.85, 0.2), (1, 0.06)])
    for k in range(6):
        z = A.RDC + k * A.ETAGE; a, e = FEN[d][1][k]; filant = k in BALCON[d]
        if d != 1 and k in (0, 5) or d == 2 and k == 2:
            M.refends(0, z + 0.05, L, z + A.ETAGE - 0.4, 0.4 if k < 5 else 0.52, 0.04)
        for b in range(nb):
            x = (b + 0.5) * bay; za, zb = z + a, z + e; M.rid = r.rand(); ch = [(0, 0.03), (0.3, 0.035), (0.36, 0.065), (0.7, 0.07), (0.78, 0.09), (1, 0.08)]
            M.cadre(x - w, za, x + w, zb, 0.17 if d != 1 else 0.12, ch); M.croisee(x, w, za, zb, carreaux=3 if d != 2 else 2)
            if not filant: M.profil(x - w - 0.24, za - 0.17, x + w + 0.24, za, [(0, 0.05), (0.3, 0.09), (0.5, 0.17), (1, 0.18)])
            if d == 0:
                if k == 1: M.fronton(x, w, zb + 0.2, 0.3, b % 2 == 1)
                elif k == 2:
                    M.profil(x - w - 0.3, zb + 0.24, x + w + 0.3, zb + 0.4, [(0, 0.05), (0.3, 0.1), (0.4, 0.2), (1, 0.24)]); [M.console(x + s * (w + 0.12), zb - 0.12, zb + 0.24, 0.13, 0.14) for s in (-1, 1)]; M.clef(x, zb + 0.02, 0.22, 0.18, 0.1)
                else: M.clef(x, zb + 0.02, 0.24 if k else 0.3, 0.2, 0.1)
            elif d == 1:
                if k in (1, 2, 3, 4): M.persiennes(x, w, za, zb)
                if k == 1: M.profil(x - w - 0.22, zb + 0.2, x + w + 0.22, zb + 0.33, [(0, 0.05), (0.4, 0.1), (0.5, 0.17), (1, 0.2)])
            else:
                M.clef(x, zb + 0.02, 0.34, 0.26, 0.15)
                if k in (1, 3): M.guirlande(x - w + 0.05, x - 0.2, zb + 0.32, 0.1); M.guirlande(x + 0.2, x + w - 0.05, zb + 0.32, 0.1)
                if k == 1: M.profil(x - w - 0.26, zb + 0.4, x + w + 0.26, zb + 0.54, [(0, 0.05), (0.4, 0.1), (0.5, 0.19), (1, 0.22)])
            if not filant: M.fer(x - w + 0.0, za, x + w - 0.0, za + 0.86, 0.42)
            if d == 0 and k == 5 or d == 2 and k == 3:                              # tables renfoncées des trumeaux
                for u, v in ((x - bay / 2, x - w - 0.34), (x + w + 0.34, x + bay / 2)):
                    if v - u > 0.2: M.rect(u + 0.02, za + 0.2, v - 0.02, zb - 0.1, -0.03)
            if d == 0 and k == 1:
                for u in (x - bay / 2, x + bay / 2): M.cartouche(min(L - 0.06, max(0.06, u)), zb + 0.02, 0.12, 0.02); M.guirlande(max(0, u - 0.36), min(L, u + 0.36), zb - 0.16, 0.12, 0.0)
        # au plancher : bandeau, ou consoles et ombre du balcon filant (sa dalle et son garde-corps sont en vraie géométrie devant)
        dessus = k + 1 in BALCON[d]
        if k and d != 1 or k < 5 and d == 1:                                          # chaîne de refend au bout du dessin
            z1 = z + A.ETAGE - (0.3 if dessus else 0.13); n = int((z1 - z) / 0.36)
            for j in range(n):
                lg = 0.36 if j % 2 else 0.24
                for u, v in ((0, lg), (L - lg, L)): M.rect(u, z + 0.06 + j * 0.36, v, z + 0.06 + j * 0.36 + 0.31, 0.045 if d != 1 else 0.025)
        if dessus:
            for b in range(nb):
                for q in (-1, 1): M.console((b + 0.5) * bay + q * (w + 0.3), z + A.ETAGE - 0.62, z + A.ETAGE - 0.12, 0.17, 0.2)
            zt = z + A.ETAGE; M.profil(0, zt - 0.14, L, zt, [(0, 0.05), (0.3, 0.12), (1, 0.16)]); M.ombre(0, zt - 0.62, L, zt - 0.05, 0.7, 0.44); M.ombre(0, zt - 0.95, L, zt - 0.62, 1.0, 0.7)
        elif k < 5 and (d != 1 or k in (0, 4)):
            zt = z + A.ETAGE; M.profil(0, zt - 0.13, L, zt + 0.05, [(0, 0.02), (0.25, 0.05), (0.4, 0.11), (0.85, 0.13), (1, 0.03)])
        for _ in range(4 * nb):                                                     # coulures sous les appuis
            x = r.rand() * (L - 0.1); M.ombre(x, z + A.ETAGE - 0.3 - 1.3 * r.rand(), x + 0.03 + 0.09 * r.rand(), z + A.ETAGE - 0.12, 1.0, 0.86 + 0.1 * r.rand())
    # corniche : architrave, modillons, larmier
    z = Z_CORNICHE; M.c[M.s(0, z, L, 24)] = ton; M.rect(0, z, L, 24, 0.0, m=PIERRE); M.profil(0, z, L, z + 0.2, [(0, 0.0), (0.2, 0.04), (0.6, 0.05), (1, 0.08)]); n = int(round(L / 0.46)); M.profil(0, z + 0.62, L, z + 1.08, [(0, 0.2), (0.35, 0.22), (0.4, 0.3), (0.75, 0.34), (1, 0.4)])
    for i in range(n): x = (i + 0.5) * L / n; M.console(x, z + 0.26, z + 0.62, 0.17, 0.18)
    M.ombre(0, z, L, z + 0.6, 0.82, 0.55); M.ombre(0, 0, L, 1.1, 0.8, 1.0); M.coller()


BOIS_V = [(34, 36, 40), (30, 58, 50), (84, 30, 36), (30, 42, 72), (96, 70, 46), (208, 202, 188), (58, 62, 66), (40, 40, 42)]


def vitrine(M, x0, z0, x1, z1, k):
    """Une boutique derrière sa glace : fond tiède, tablettes ou mannequins, spots ; le ciel et la rue se reflètent dans le verre."""
    r = M.r; W, H = x1 - x0, z1 - z0; s = M.s(x0, z0, x1, z1); X, Z = (M.X[s[1]] - x0) / W, (M.Z[s[0]] - z0) / H; fond = np.array([(150, 122, 88), (126, 116, 104), (142, 108, 92), (112, 116, 112), (160, 138, 102)][k % 5])
    q = 0.42 + 0.5 * np.exp(-((Z - 0.72) / 0.36) ** 2)[:, None] * (0.75 + 0.25 * np.cos(X * 2 * math.pi * max(1, round(W / 0.8))))[None, :]; M.c[s] = fond[None, None, :] * q[..., None]; M.z[s] = -0.3; M.m[s] = GLACE
    f = lambda a, b, c, d, t: M.c.__setitem__(M.s(x0 + a, z0 + b, x0 + c, z0 + d), t)
    f(0, 0, W, 0.16, (84, 76, 66)); f(0, 0.16, W, 0.19, (150, 138, 118))
    if k % 3 == 0:                                                               # mannequins
        for j in range(max(1, int(W / 0.72))):
            x = 0.36 + j * 0.72 + 0.06 * r.randn(); c = np.array([(120, 56, 50), (204, 196, 180), (52, 60, 76), (66, 74, 64), (168, 144, 104)][r.randint(5)]); y = x0 + x
            for pts, t in (([(-0.1, 0.19), (0.1, 0.19), (0.13, 0.85), (-0.13, 0.85)], c * 0.62), ([(-0.15, 0.8), (0.15, 0.8), (0.11, 1.08), (0.21, 1.36), (-0.21, 1.36), (-0.11, 1.08)], c), ([(-0.045, 1.36), (0.045, 1.36), (0.075, 1.5), (0.05, 1.62), (-0.05, 1.62), (-0.075, 1.5)], np.array((206, 192, 172)))):
                if z0 + max(p[1] for p in pts) < z1: M.forme([(y + a, z0 + b) for a, b in pts], -0.3, t, mode='pose')
    else:                                                                        # tablettes garnies
        for zt in np.arange(0.5, H - 0.35, 0.46 if k % 3 == 1 else 0.62):
            f(0.08, zt - 0.03, W - 0.08, zt, (176, 160, 132)); x = 0.14
            while x < W - 0.3: l = 0.1 + 0.16 * r.rand(); f(x, zt, x + l, zt + 0.12 + 0.2 * r.rand(), np.array([(132, 82, 70), (206, 194, 168), (84, 96, 108), (106, 112, 88), (176, 148, 102), (62, 58, 58)][r.randint(6)]) * (0.75 + 0.3 * r.rand())); x += l + 0.05 + 0.1 * r.rand()
    for j in range(max(2, int(W / 0.5))): x = W * (j + 0.5) / max(2, int(W / 0.5)); f(x - 0.035, H - 0.1, x + 0.035, H - 0.05, (255, 246, 224))
    # reflet : le ciel au-dessus des toits d'en face, un pan clair en biais, des troncs sombres
    t = 0.66 + 0.05 * np.sign(np.sin(X * W * 3.1 + k)) + 0.03 * np.sign(np.sin(X * W * 9 + k)); ciel = np.clip((Z[:, None] - t[None, :]) / 0.05, 0, 1) * 0.42; biais = (np.mod(X[None, :] * W + Z[:, None] * H * 0.55 + 0.37 * k, 2.1) < 0.5) * 0.13; a = np.clip(ciel + biais, 0, 0.55)[..., None]
    M.c[s] = M.c[s] * (1 - a) + np.array((178, 188, 196)) * a; M.c[M.s(x0 + W * 0.3, z0, x0 + W * 0.3 + 0.1, z0 + H * 0.7)] *= 0.72


def devanture(M, x0, z0, l, h, k):
    """Devanture de bois peint : soubassement à tables, montants, bandeau sans enseigne, corniche ; mêmes proportions que `SOCLE_V`…"""
    c = np.array(BOIS_V[k % 6], np.float32); e = h / 3.4; mo, so, ba = MONTANT, SOCLE_V * e, BANDEAU_V * e; M.rect(x0, z0, x0 + l, z0 + h, 0.12, c, PEINT); M.rect(x0 + mo, z0 + so, x0 + l - mo, z0 + ba, -0.2)
    vitrine(M, x0 + mo, z0 + so, x0 + l - mo, z0 + ba, k); q = l - 2 * mo; n = 2 if q < 2.6 else 3
    for j in range(n + 1): x = x0 + mo + q * j / n; M.rect(max(x0 + mo, x - 0.03), z0 + so, min(x0 + l - mo, x + 0.03), z0 + ba, -0.12, c, PEINT)
    M.rect(x0 + mo, z0 + ba - 0.55, x0 + l - mo, z0 + ba - 0.5, -0.12, c, PEINT)
    for j in range(n): a = x0 + mo + q * j / n; M.cadre(a + 0.12, z0 + 0.12, a + q / n - 0.12, z0 + so - 0.1, 0.04, [(0, 0.09), (0.5, 0.15), (1, 0.12)], True); M.rect(a + 0.12, z0 + 0.12, a + q / n - 0.12, z0 + so - 0.1, 0.09)
    for a in (x0, x0 + l - mo): M.cadre(a + 0.07, z0 + 0.5, a + mo - 0.07, z0 + ba - 0.1, 0.03, [(0, 0.09), (0.5, 0.15), (1, 0.12)], True); M.rect(a + 0.07, z0 + 0.5, a + mo - 0.07, z0 + ba - 0.1, 0.09); M.console(a + mo / 2, z0 + ba + 0.02, z0 + h - 0.12, 0.17, 0.2)
    M.cadre(x0 + mo + 0.1, z0 + ba + 0.1, x0 + l - mo - 0.1, z0 + h - 0.22, 0.04, [(0, 0.1), (0.5, 0.16), (1, 0.12)], True); s = M.s(x0, z0 + h - 0.12, x0 + l, z0 + h); M.z[s] = np.interp(M.Z[s[0]], (z0 + h - 0.12, z0 + h - 0.06, z0 + h), (0.15, 0.3, 0.32))[:, None]


def porte(M, x0, z0, l, h, k):
    """Porte cochère : deux vantaux à tables moulurées, imposte de fer et de verre, heurtoirs."""
    c = np.array([(38, 60, 54), (92, 56, 40)][k % 2], np.float32); M.rect(x0, z0, x0 + l, z0 + h, -0.2, c, PEINT); zi = z0 + h * 0.76; m = x0 + l / 2
    M.rect(x0 + 0.1, zi + 0.12, x0 + l - 0.1, z0 + h - 0.08, -0.26, (70, 72, 74), VERRE); M.reflet(x0 + 0.1, zi + 0.12, x0 + l - 0.1, z0 + h - 0.08); M.fer(x0 + 0.1, zi + 0.12, x0 + l - 0.1, z0 + h - 0.08, 0.36)
    M.profil(x0, zi, x0 + l, zi + 0.12, [(0, -0.18), (0.4, -0.12), (1, -0.1)]); M.m[M.s(x0, zi, x0 + l, zi + 0.12)] = PEINT
    for s in (0, 1):
        a, b = (x0 + 0.14, m - 0.1) if not s else (m + 0.1, x0 + l - 0.14)
        for za, zb in ((0.12, 0.3), (0.38, 0.56), (0.62, 0.96)):
            u, v = z0 + (zi - z0) * za, z0 + (zi - z0) * zb; M.cadre(a, u, b, v, 0.05, [(0, -0.24), (0.5, -0.15), (1, -0.2)], True); M.rect(a + 0.05, u + 0.05, b - 0.05, v - 0.05, -0.17)
            if za > 0.6: M.cartouche((a + b) / 2, (u + v) / 2, min(0.13, (b - a) * 0.22), -0.17)
        M.bosse(b - 0.05 if not s else a + 0.05, z0 + (zi - z0) * 0.34, 0.045, 0.045, 0.05, -0.17); M.c[M.s((b - 0.09) if not s else (a + 0.01), z0 + (zi - z0) * 0.34 - 0.04, (b - 0.01) if not s else (a + 0.09), z0 + (zi - z0) * 0.34 + 0.04)] = (188, 158, 92)
    M.rect(m - 0.035, z0, m + 0.035, zi, -0.13)


def rangee_nord(T):
    """Remplace `zones_royale_facades.rangee_nord` : mêmes cadres, mêmes trois immeubles, sculptés."""
    for d in range(3): immeuble(T, d)


def pieces(T, L_CROISEE, Z_CROISEES, L_VITRINE, Z_VITRINE, Z_REFEND, H_REFEND):
    """Pièces de `maisons.py` : dix-sept croisées, sans puis avec garde-corps ; cinq devantures, un café, deux portes cochères ; assises à refends."""
    for i, z in enumerate(Z_CROISEES):
        M = Modele(T, 0, z, 17 * L_CROISEE, 2.0, BLANC, 60 + i); M.m[:] = BOIS; M.z[:] = -0.24
        for k in range(17): M.rid = M.r.rand(); x = (k + 0.5) * L_CROISEE; M.croisee(x, L_CROISEE / 2 - 0.01, 0, 2.0); M.ombre(k * L_CROISEE, 1.72, (k + 1) * L_CROISEE, 2.0, 1.0, 0.5); M.ombre(k * L_CROISEE, 0, k * L_CROISEE + 0.14, 1.72, 0.62, 0.62); [M.fer(k * L_CROISEE, 0, (k + 1) * L_CROISEE, 0.82, 0.45)] if i else None
        M.coller()
    M = Modele(T, 0, Z_VITRINE, 8 * L_VITRINE, 3.4, (60, 58, 56), 71)
    for k in range(8):
        if k < 6: devanture(M, k * L_VITRINE + 0.01, 0, L_VITRINE - 0.02, 3.4, k)
        else: porte(M, k * L_VITRINE + 0.01, 0, L_VITRINE - 0.02, 3.4, k)
    M.coller(); M = Modele(T, 0, Z_REFEND, A.AL, H_REFEND, TONS[0], 72); M.assises(0, 0, A.AL, H_REFEND, H_REFEND / 4, creux=0.002); M.refends(0, -H_REFEND / 8, A.AL, H_REFEND, H_REFEND / 4, debout=0.92); M.coller()


def garde_corps(T, z0):
    """Bande des balcons filants : la fonte devant le mur et les croisées des trois dessins, à leur place."""
    for d, (x0, nb, bay) in enumerate(A.DESSINS):
        M = Modele(T, x0, z0, nb * bay, 1.0, tuple(v * 0.7 for v in TONS[d]), 80 + d); w = FEN[d][0]
        for b in range(nb): x = (b + 0.5) * bay; M.rect(x - w - 0.14, 0, x + w + 0.14, 1, 0.03); M.rid = 0; M.croisee(x, w, 0, 1.0, 0.1, 2, rideau=False)
        M.ombre(0, 0, nb * bay, 0.35, 0.6, 1.0); M.z *= 0.4; M.fer(0, 0, nb * bay, 1.0, bay / 8); M.coller()


def ardoises(T, z0, h):
    """Brisis d'ardoise en rangs et, par travée, une lucarne de pierre à fronton cintré, à la place de `zones_royale_facades.bande_ardoise`."""
    M = Modele(T, 0, z0, A.AL, h, (88, 94, 104), 90); M.m[:] = PEINT; r = M.r; pas = 0.155; s = M.s(0, 0.12, A.AL, h - 0.2); q = np.mod(M.Z[s[0]] - 0.12, pas) / pas; M.z[s] = (0.03 * (1 - q))[:, None]
    for j in range(int((h - 0.32) / pas)):
        x = -0.2 * r.rand()
        while x < A.AL: l = 0.22; M.c[M.s(x, 0.12 + j * pas, x + l, 0.12 + (j + 1) * pas)] *= 1 + 0.09 * r.randn(); M.rect(x, 0.12 + j * pas, x + 0.012, 0.12 + (j + 1) * pas, ajout=-0.01); x += l
    for a, b in ((0, 0.12), (h - 0.2, h)): M.rect(0, a, A.AL, b, 0.06, (156, 162, 168), PEINT)
    for b in range(6):
        x = (b + 0.5) * A.TRAVEE; M.rect(x - 0.78, 0.14, x + 0.78, 2.2, 0.3, TONS[0], PIERRE); M.rid = r.rand(); M.croisee(x, 0.48, 0.3, 1.95, -0.08, 2); M.cadre(x - 0.48, 0.3, x + 0.48, 1.95, 0.13, [(0, 0.32), (0.4, 0.34), (1, 0.38)])
        M.profil(x - 0.95, 2.12, x + 0.95, 2.26, [(0, 0.34), (0.4, 0.4), (0.5, 0.5), (1, 0.52)]); C = [(x - 0.95 + 1.9 * k / 14, 2.24 + 0.55 * math.sin(math.pi * k / 14) ** 0.8) for k in range(15)]; M.forme(C, 0.5, TONS[0], PIERRE); M.forme([(x + (a - x) * 0.8, 2.26 + (c - 2.24) * 0.68) for a, c in C], 0.36, mode='pose'); M.cartouche(x, 2.42, 0.12, 0.36)
        for q in (-1, 1): M.console(x + q * 0.68, 0.3, 2.1, 0.15, 0.4); M.c[M.s(x + q * 0.68 - 0.09, 0.2, x + q * 0.68 + 0.09, 2.12)] = TONS[0]
    M.coller()
