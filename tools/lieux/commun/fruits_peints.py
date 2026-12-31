"""T843 (docs/lieux/devantures-hd.md, « L'épicerie ») : des fruits et des légumes peints en relief, et les mêmes en volume.

Chaque espèce est une petite image : ses fruits un par un, éclairés, sur le tas sombre qu'on devine entre eux. Le fruit posé en volume est un dôme de
14 triangles (ou un demi-fuseau) qui lit sa propre place dans l'image : le dessin fait la peau, le dôme fait la silhouette. Le fond d'un cageot est la
même image, à plat. Un `Rond` et un `Long` se décrivent une fois et servent aux deux."""
import math, random

import numpy as np

from devanture_pres import bruit, flou, lin

SUR = 5                                                                             # suréchantillonnage de la peinture
JOUR = np.array((-0.38, 0.52, 0.76)) / math.dist((0, 0, 0), (-0.38, 0.52, 0.76))      # la lampe, au-dessus et un peu à gauche


class Rond:
    """Un fruit rond au centre (x, y), de rayon `r`, tourné de `a` ; `etire` : sa longueur sur sa largeur ; `cotes` : (nombre, force) ; `queue` : où est son creux (parts de rayon)."""
    def __init__(self, x, y, r, a=0.0, etire=1.0, cotes=(0, 0.0), queue=None, z=0.0, plat=1.0): self.x, self.y, self.r, self.a, self.etire, self.cotes, self.queue, self.z, self.plat = x, y, r, a, etire, cotes, queue, z, plat
    def rayon(self, t): return self.r * (1 - self.cotes[1] * (0.5 - 0.5 * np.cos(self.cotes[0] * t)))
    def lire(self, X, Y):
        c, s = math.cos(self.a), math.sin(self.a); u, v = ((X - self.x) * c + (Y - self.y) * s) / self.etire, (Y - self.y) * c - (X - self.x) * s; t = np.arctan2(v, u); R = self.rayon(t); q = np.hypot(u, v) / R; h = np.sqrt(np.maximum(1 - q * q, 0)) * self.r
        if self.queue: g = np.hypot(u / self.r - self.queue[0], v / self.r - self.queue[1]); h = h - 0.34 * self.r * np.exp(-(g / 0.24) ** 2)
        return q < 1, h * self.plat, t, q, u / self.r, v / self.r
    def boite(self): m = self.r * max(1.0, self.etire); return self.x - m, self.x + m, self.y - m, self.y + m
    def contour(self, n): return [(self.x + self.rayon(t) * (self.etire * math.cos(t) * math.cos(self.a) - math.sin(t) * math.sin(self.a)), self.y + self.rayon(t) * (self.etire * math.cos(t) * math.sin(self.a) + math.sin(t) * math.cos(self.a))) for t in (2 * math.pi * (k + 0.5) / n for k in range(n))]


class Long:
    """Un fruit long : `fil` [(x, y)], `rayons` au même rang ; la banane se courbe, l'aubergine s'enfle."""
    def __init__(self, fil, rayons, z=0.0, plat=1.0):
        f, r = np.array(fil, float), np.array(rayons, float); k = np.linspace(0, len(f) - 1, 25); i = np.arange(len(f)); self.fil = np.stack([np.interp(k, i, f[:, 0]), np.interp(k, i, f[:, 1])], 1); self.rayons = np.interp(k, i, r); self.z, self.plat = z, plat
        for _ in range(8): self.fil[1:-1] = (self.fil[:-2] + 2 * self.fil[1:-1] + self.fil[2:]) / 4; self.rayons[1:-1] = (self.rayons[:-2] + 2 * self.rayons[1:-1] + self.rayons[2:]) / 4
    def lire(self, X, Y):
        F, R = self.fil, self.rayons; m, h, T, W = np.zeros(X.shape, bool), np.zeros(X.shape), np.zeros(X.shape), np.zeros(X.shape); n = len(F) - 1; mieux = np.full(X.shape, 1e9)
        for i in range(n):
            v = F[i + 1] - F[i]; l2 = v @ v or 1e-12; t = np.clip(((X - F[i][0]) * v[0] + (Y - F[i][1]) * v[1]) / l2, 0, 1); dx, dy = X - F[i][0] - t * v[0], Y - F[i][1] - t * v[1]; r = R[i] + t * (R[i + 1] - R[i]); q = np.hypot(dx, dy) / r; g = q < mieux
            mieux = np.where(g, q, mieux); h = np.where(g, r * np.sqrt(np.maximum(1 - q * q, 0)), h); T = np.where(g, (i + t) / n, T); W = np.where(g, q * np.sign(v[0] * dy - v[1] * dx), W)
        return mieux < 1, h * self.plat, T, np.abs(W), T, W
    def boite(self): m = self.rayons.max(); return self.fil[:, 0].min() - m, self.fil[:, 0].max() + m, self.fil[:, 1].min() - m, self.fil[:, 1].max() + m


def peindre(objets, l, h, texels, fond=(40, 34, 26), jour=1.3):
    """`objets` [(forme, couleur, brillant)] ; `couleur(t, q, u, v)` : t l'angle (ou la longueur), q la part de rayon. Rend l'image linéaire."""
    W, H = texels[0] * SUR, texels[1] * SUR; e = max(l / W, h / H); X, Y = np.meshgrid((np.arange(W) + 0.5) * l / W, h - (np.arange(H) + 0.5) * h / H); C = np.ones((H, W, 3)) * lin(fond); Z = np.full((H, W), -0.09); N = np.zeros((H, W, 3)); N[..., 2] = 1; B = np.zeros((H, W))
    for f, c, b in objets:
        x0, x1, y0, y1 = f.boite(); i0, i1, j0, j1 = max(0, int(x0 / l * W) - 2), min(W, int(x1 / l * W) + 3), max(0, int((h - y1) / h * H) - 2), min(H, int((h - y0) / h * H) + 3)
        if i1 - i0 < 3 or j1 - j0 < 3: continue
        s = (slice(j0, j1), slice(i0, i1)); m, z, t, q, u, v = f.lire(X[s], Y[s]); zz = z + f.z; g = m & (zz > Z[s]); gy, gx = np.gradient(z, h / H, l / W); lim = 2.6; n = np.stack([np.clip(-gx, -lim, lim), np.clip(gy, -lim, lim), np.ones(z.shape)], -1); n /= np.linalg.norm(n, axis=-1)[..., None]
        k = c(t, q, u, v); k = np.broadcast_to(lin(k) if isinstance(k, tuple) else k, (*z.shape, 3)); C[s] = np.where(g[..., None], k, C[s]); Z[s] = np.where(g, zz, Z[s]); N[s] = np.where(g[..., None], n, N[s]); B[s] = np.where(g, b, B[s])
    p = 1 / e; D = N @ JOUR; lum = 0.4 + 0.72 * np.maximum(D, 0) + 0.12 * np.maximum(N[..., 1], 0)
    for r, f in ((0.006, 26.0), (0.02, 9.0)): lum = lum * np.clip(1 - f * np.maximum(flou(Z, max(1, r * p)) - Z, 0), 0.3, 1)
    o = np.zeros((H, W))
    for k in range(1, 7): a = int(k * 0.004 * p); Q = np.roll(np.roll(Z, a, 0), a // 2, 1); o = np.maximum(o, np.clip((Q - Z - k * 0.005) * 160, 0, 1))
    lum = lum * (1 - 0.42 * flou(o, 0.0025 * p)); moitie = JOUR + (0, 0, 1); moitie /= np.linalg.norm(moitie); S = np.maximum(N @ moitie, 0); v = C * lum[..., None] + (B * (0.55 * S ** 70 + 0.10 * S ** 14) * (1 - 0.6 * o))[..., None]
    return v.reshape(texels[1], SUR, texels[0], SUR, 3).mean((1, 3)) * jour


# ---------------------------------------------------------------- les peaux
def entre(a, b, k): k = np.clip(k, 0, 1)[..., None]; return lin(a) * (1 - k) + lin(b) * k
def grain(graine, n=5):
    """Un bruit doux et sans raccord, à lire en (angle ou longueur, travers)."""
    R = np.random.default_rng(graine); P = [(R.integers(1, 9), R.uniform(0, 6.3), R.uniform(2, 9), R.uniform(0, 6.3), R.uniform(0.4, 1)) for _ in range(n)]; s = sum(p[4] for p in P); return lambda t, q: sum(w * np.sin(a * t + b) * np.cos(c * q + d) for a, b, c, d, w in P) / s
def pores(graine, u, v, taille=0.09, part=0.22):
    """Des points semés : vrai sur une petite tache au hasard de chaque carreau."""
    i, j = np.floor(u / taille).astype(int), np.floor(v / taille).astype(int); k = (i * 73856093 ^ j * 19349663 ^ graine * 83492791) & 0xffff; a, b = (k % 97) / 97 * 0.5 + 0.25, (k % 89) / 89 * 0.5 + 0.25; return np.hypot(u / taille - i - a, v / taille - j - b) < part
def pomme(R, rouge=True):
    n, g = grain(R.randrange(9999)), R.randrange(99); d = R.uniform(-0.15, 0.2); q0 = (R.uniform(-0.3, 0.3), R.uniform(0.0, 0.35))
    def f(t, q, u, v):
        a = np.arctan2(v - q0[1], u - q0[0]); r = np.hypot(u - q0[0], v - q0[1]); w = 0.5 * np.sin(23 * a + 2 * np.sin(5 * a)) * np.clip(r, 0, 1) + n(a, r)
        c = entre((222, 164, 62), (178, 20, 26), 0.72 + d + 0.5 * w - 0.9 * np.exp(-(r / 0.26) ** 2)) if rouge else entre((126, 172, 34), (184, 206, 84), 0.4 + d + 0.5 * n(a, r) + 0.5 * np.exp(-(r / 0.3) ** 2))
        return np.where(pores(g, u, v, 0.17, 0.13)[..., None], c * 1.3 + 0.05, c)
    return f, q0
def orange(R):
    n, g = grain(R.randrange(9999)), R.randrange(99); d = R.uniform(-0.2, 0.2); o = (R.uniform(-0.4, 0.4), R.uniform(-0.1, 0.45)); fleur = R.random() < 0.6
    def f(t, q, u, v):
        c = entre((240, 112, 10), (250, 150, 24), 0.4 + d + 0.6 * n(t, q)); c = np.where(pores(g, u, v, 0.11, 0.26)[..., None], c * 0.86, c); r = np.hypot(u - o[0], v - o[1]); return np.where((r < 0.09)[..., None], lin((112, 116, 40) if fleur else (190, 120, 40)), c) if fleur or True else c
    return f
def uni(R, a, b, f1=0.5):
    n = grain(R.randrange(9999)); d = R.uniform(-0.2, 0.2); return lambda t, q, u, v: entre(a, b, 0.5 + d + f1 * n(t * 3, q))
def feuille(R, a=(70, 118, 40), b=(124, 160, 66)): d = R.uniform(-0.3, 0.3); return lambda t, q, u, v: entre(a, b, 0.4 + d + 0.6 * (np.abs(v) < 0.14))


# ---------------------------------------------------------------- les espèces : (largeur, hauteur, texels, dessin(R) → (objets de dessous, fruits, objets de détail))
def _grille(nx, ny, l, h, r, R, j=0.05): return [((i + 0.5 + R.uniform(-j, j)) * l / nx, (k + 0.5 + R.uniform(-j, j)) * h / ny, r * R.uniform(0.93, 1.0)) for k in range(ny) for i in range(nx)]
def _dessous(R, l, h, r, c, n=26, b=0.2, etire=1.0): return [(Rond(R.uniform(0, l), R.uniform(0, h), r * 0.9, R.uniform(0, 3), etire, z=-1.15 * r), c(R), b) for _ in range(n)]


def _rond(l, nx, c, b, cotes=(0, 0), etire=1.0, extra=None):
    def f(R):
        r = l / nx / 2 * 0.98; F, D = [], []
        for x, y, q in _grille(nx, nx, l, l, r, R, 0.012):
            p = c(R); q0 = None
            if isinstance(p, tuple): p, q0 = p
            o = Rond(x, y, q, R.uniform(-0.5, 0.5), etire, (cotes[0], cotes[1] * R.uniform(0.6, 1.2)), q0); F.append((o, p, b)); D += extra(R, o) if extra else []
        return _dessous(R, l, l, r, (lambda R: c(R)[0]) if isinstance(c(R), tuple) else c, 30, b * 0.4), F, D
    return f
def _queue(R, o): x, y = (o.x + o.r * (o.queue[0] * math.cos(o.a) - o.queue[1] * math.sin(o.a)), o.y + o.r * (o.queue[0] * math.sin(o.a) + o.queue[1] * math.cos(o.a))); a = R.uniform(0.6, 2.5); return [(Long([(x, y), (x + 0.32 * o.r * math.cos(a), y + 0.32 * o.r * math.sin(a))], [0.0016, 0.0022], z=0.92 * o.r), lambda *q: (84, 58, 34), 0.0)]
def _calice(R, o):
    x, y, a0 = o.x + R.uniform(-0.25, 0.25) * o.r, o.y + R.uniform(0.05, 0.4) * o.r, R.uniform(0, 1.2); c = feuille(R, (54, 100, 30), (110, 146, 56)); r = 0.46 * o.r
    return [(Long([(x, y), (x + r * 0.55 * math.cos(a), y + r * 0.55 * math.sin(a)), (x + r * math.cos(a + 0.3), y + r * math.sin(a + 0.3))], [0.0036, 0.0036, 0.0008], z=0.93 * o.r), c, 0.1) for a in (a0 + 2 * math.pi * k / 5 for k in range(5))] + [(Rond(x, y, 0.004, z=1.02 * o.r), c, 0.0)]


def _citron(R):
    F = []
    for j in range(3):
        for i in range(2): x, y, a, l, r = 0.0525 + 0.105 * i, 0.034 + 0.066 * j, R.uniform(-0.18, 0.18), 0.046, R.uniform(0.027, 0.0295); c, s = math.cos(a), math.sin(a); F.append((Long([(x + k * l * c, y + k * l * s) for k in (-1, -0.84, -0.6, -0.2, 0.2, 0.6, 0.84, 1)], [r * k for k in (0.2, 0.3, 0.78, 1, 1, 0.78, 0.3, 0.2)]), _peau_citron(R), 0.35))
    return _dessous(R, 0.21, 0.2, 0.028, lambda R: uni(R, (226, 178, 20), (244, 208, 50)), 26), F, []
def _peau_citron(R):
    n, g, d = grain(R.randrange(9999)), R.randrange(99), R.uniform(-0.25, 0.25); return lambda t, q, u, v: np.where(pores(g, u * 9, v * 1.5, 0.2, 0.25)[..., None], 0.88, 1.0) * entre((236, 186, 12), (250, 216, 56), 0.5 + d + 0.6 * n(t * 6, q) - 0.9 * (np.abs(t - 0.5) > 0.44))
def _lon(n, l, pas, fil, rayons, c, b, bouts=None, dessous=(60, 60, 30)):
    def f(R):
        F, D = [], []; h = pas * n
        for i in range(n):
            y = pas * (i + 0.5); P = [(l * x + R.uniform(-0.002, 0.002), y + k * pas) for x, k in fil]; q = R.uniform(0.94, 1.02); o = Long(P, [r * q for r in rayons]); F.append((o, c(R), b)); D += bouts(R, o) if bouts else []
        return [(Long([(R.uniform(-0.2, 0.3) * l, y), (R.uniform(0.7, 1.2) * l, y + R.uniform(-0.01, 0.01))], [max(rayons) * 0.8] * 2, z=-1.3 * max(rayons)), c(R), b * 0.4) for y in np.arange(0, h + pas, pas * 0.6)], F, D
    return f
def _peau_banane(R):
    n, d = grain(R.randrange(9999)), R.uniform(-0.2, 0.2)
    def f(t, q, u, v): c = entre((236, 176, 22), (250, 214, 66), 0.55 + d + 0.35 * n(t * 6, q)) * (1 - 0.16 * ((v > 0.32) & (v < 0.42)) + 0.0 * v)[..., None] * (0.9 + 0.14 * (v > 0.36))[..., None]; c = np.where(((t > 0.955) | (t < 0.02))[..., None], lin((62, 46, 26)), c); c = np.where(((t < 0.13) & (t >= 0.02))[..., None], entre((168, 170, 50), (222, 190, 50), (t - 0.02) / 0.11), c); return np.where(((n(t * 31, v * 3) > 0.62) & (t > 0.2))[..., None], c * 0.62, c)
    return f
def _peau_carotte(R): n = grain(R.randrange(9999), 7); d = R.uniform(-0.2, 0.2); return lambda t, q, u, v: entre((214, 84, 10), (246, 130, 34), 0.55 + d + 0.3 * n(t * 9, q)) * (1 - 0.24 * (np.sin(t * 71 + 3 * np.sin(t * 17)) > 0.86) * (np.sin(v * 3 + t * 40) > -0.2))[..., None]
def _peau_courgette(R):
    n, g = grain(R.randrange(9999), 7), R.randrange(99)
    def f(t, q, u, v): c = entre((30, 68, 22), (66, 108, 38), 0.4 + 0.7 * n(t * 3, v * 3) + 0.25 * np.sin(v * 9)); c = np.where(pores(g, t * 16, v * 1.4, 0.2, 0.15)[..., None], lin((132, 162, 84)), c); return np.where((t < 0.06)[..., None], lin((150, 166, 92)), c)
    return f
def _peau_aubergine(R):
    n = grain(R.randrange(9999), 6); return lambda t, q, u, v: np.where((t < 0.05)[..., None], lin((104, 122, 52)), np.where((t < 0.17 + 0.05 * np.sin(v * 7))[..., None], entre((64, 88, 40), (110, 128, 62), 0.5 + 0.5 * n(t * 20, v)), entre((38, 14, 42), (74, 30, 72), 0.35 + 0.5 * n(t * 4, v) + 0.4 * (t > 0.85))))
def _fraise(R):
    F, D = [], []
    for j in range(3):
        for i in range(4):
            x, y, a, r = 0.017 + 0.034 * i, 0.019 + 0.037 * j, -1.57 + R.uniform(-0.5, 0.5), R.uniform(0.0148, 0.0162); c, s = math.cos(a), math.sin(a); g, n = R.randrange(99), grain(R.randrange(999))
            def peau(t, q, u, v, g=g, n=n): k = entre((160, 10, 14), (214, 34, 24), 0.55 + 0.4 * n(t * 5, q) + 0.5 * (t < 0.12)); return np.where(pores(g, t * 2.4, v * 1.0, 0.3, 0.13)[..., None], lin((240, 190, 90)), k)
            F.append((Long([(x - 0.008 * c, y - 0.008 * s), (x + 0.002 * c, y + 0.002 * s), (x + 0.015 * c, y + 0.015 * s)], [r * 0.86, r, r * 0.3]), peau, 0.75)); v = feuille(R, (58, 112, 34), (120, 164, 66)); q = (x - 0.013 * c, y - 0.013 * s)
            D += [(Long([q, (q[0] + 0.012 * math.cos(b), q[1] + 0.012 * math.sin(b))], [0.0034, 0.0008], z=0.0125), v, 0.1) for b in (a + k for k in (-1.9, -1.1, -0.35, 0.4, 1.15, 1.9))]
    return _dessous(R, 0.136, 0.111, 0.014, lambda R: uni(R, (160, 14, 16), (206, 34, 24)), 40), F, D
def _raisin(noir):
    def f(R):
        O, F = [], []
        for k in range(2):
            x0, y0 = 0.055 + 0.11 * k, 0.085; g = []
            for i in range(95):
                t = R.random() ** 0.8; w = 0.046 * (1 - 0.72 * t) * (1 if t > 0.12 else 0.8); x, y = x0 + R.uniform(-w, w), y0 + 0.066 - 0.14 * t; z = 0.034 * math.sqrt(max(0, 1 - ((x - x0) / (w + 0.012)) ** 2)) * (1 - 0.4 * t); g.append((Rond(x, y, R.uniform(0.0085, 0.0105), z=z, etire=1.08, a=R.uniform(0, 3)), _grain_raisin(R, noir), 0.5 if not noir else 0.38))
            O += g; O.append((Long([(x0, y0 + 0.06), (x0 + 0.012, y0 + 0.08)], [0.003, 0.0026], z=0.045), lambda *q: (112, 92, 46), 0.0)); F.append((Long([(x0, y0 + 0.07), (x0, y0 + 0.052), (x0, y0), (x0, y0 - 0.055), (x0, y0 - 0.078)], [0.018, 0.043, 0.041, 0.022, 0.008]), None, 0.0))
        return O + _dessous(R, 0.22, 0.17, 0.01, lambda R: _grain_raisin(R, noir), 200, 0.2), F, []
    return f
def _grain_raisin(R, noir): n, d = grain(R.randrange(9999)), R.uniform(-0.2, 0.2); return (lambda t, q, u, v: entre((44, 18, 52), (112, 78, 122), 0.25 + d + 0.55 * n(t, q))) if noir else (lambda t, q, u, v: entre((150, 162, 48), (212, 210, 110), 0.5 + d + 0.5 * n(t, q)))
def _salade(R):
    F, D = [], []; r = 0.105; x = y = r
    for k in range(64):                                                              # les feuilles, de l'extérieur au cœur : larges, frisées, plus claires au milieu
        q = 1 - k / 64; a = 2.4 * k + R.uniform(-0.2, 0.2); p = r * (0.12 + 0.62 * q ** 0.8); g, n = R.uniform(-0.12, 0.12), grain(R.randrange(999)); f = lambda t, w, u, v, q=q, g=g, n=n: entre(tuple(np.array((104, 146, 34)) * (0.55 + 0.45 * q) + np.array((196, 206, 110)) * 0.42 * (1 - q)), (196, 214, 104), 0.12 + g + 0.75 * w ** 3 + 0.2 * n(t, w) + 0.3 * (np.abs(v) < 0.07))
        D.append((Rond(x + p * math.cos(a), y + p * math.sin(a), r * (0.2 + 0.13 * q), a, 1.0, (R.randint(7, 11), 0.24), z=0.075 * (1 - q) ** 0.7 + 0.0004 * k, plat=0.5), f, 0.12))
    F.append((Rond(x, y, r * 0.98, cotes=(9, 0.06)), None, 0.0)); return D, F, []
def _avocat(R):
    F = []
    for j in range(3):
        for i in range(2): x, y, r = 0.0575 + 0.115 * i, 0.037 + 0.072 * j, R.uniform(0.031, 0.034); g = 1 if R.random() < 0.6 else -1; n, k = grain(R.randrange(9999), 7), R.randrange(99); F.append((Long([(x + g * a * 0.05, y + R.uniform(-0.002, 0.002)) for a in (-0.98, -0.6, -0.1, 0.35, 0.62)], [0.008, r * 0.62, r * 0.82, r, r * 0.72]), lambda t, q, u, v, n=n, k=k: np.where(pores(k, t * 3, v, 0.13, 0.3)[..., None], 1.5, 0.95) * entre((34, 46, 18), (72, 88, 34), 0.5 + 0.6 * n(t * 5, v)), 0.5))
    return _dessous(R, 0.23, 0.216, 0.03, lambda R: uni(R, (36, 48, 18), (66, 82, 32)), 26), F, []


ESPECES = {
    'pomme-rouge': (0.23, 0.23, (72, 72), _rond(0.23, 3, lambda R: pomme(R), 0.6, (5, 0.04), extra=_queue), (64, 46, 78)), 'pomme-verte': (0.23, 0.23, (72, 72), _rond(0.23, 3, lambda R: pomme(R, False), 0.55, (5, 0.04), extra=_queue), (64, 46, 78)),
    'orange': (0.24, 0.24, (72, 72), _rond(0.24, 3, orange, 0.35), (60, 36, 14)), 'tomate': (0.225, 0.225, (72, 72), _rond(0.225, 3, lambda R: uni(R, (186, 18, 12), (222, 48, 24), 0.4), 0.95, (6, 0.05), extra=_calice), (50, 24, 14)),
    'citron': (0.21, 0.2, (72, 68), _citron, (70, 56, 14)), 'champignon': (0.15, 0.15, (48, 48), _rond(0.15, 4, lambda R: uni(R, *(((176, 134, 92), (222, 186, 142)) if R.random() < 0.6 else ((214, 184, 146), (242, 224, 196))), 0.7), 0.2), (70, 52, 38)),
    'banane': (0.2, 0.172, (68, 56), _lon(4, 0.2, 0.043, ((0.07, 0.42), (0.16, 0.3), (0.34, -0.08), (0.55, -0.2), (0.76, -0.04), (0.9, 0.3), (0.95, 0.42)), (0.005, 0.0085, 0.0175, 0.019, 0.018, 0.012, 0.005), _peau_banane, 0.3), (74, 56, 16)),
    'carotte': (0.21, 0.165, (72, 56), _lon(5, 0.21, 0.033, ((0.07, 0), (0.12, 0.02), (0.45, 0.03), (0.75, -0.02), (0.96, 0.05)), (0.011, 0.0155, 0.014, 0.0095, 0.002), _peau_carotte, 0.22), (60, 40, 18)),
    'courgette': (0.24, 0.176, (76, 56), _lon(4, 0.24, 0.044, ((0.05, 0.1), (0.13, 0.02), (0.5, -0.03), (0.85, 0.02), (0.93, 0.02)), (0.011, 0.0165, 0.0195, 0.021, 0.013), _peau_courgette, 0.45), (22, 34, 16)),
    'aubergine': (0.25, 0.2, (72, 56), _lon(3, 0.25, 0.0667, ((0.05, 0.12), (0.14, 0.06), (0.4, 0), (0.7, -0.04), (0.88, 0)), (0.006, 0.02, 0.024, 0.0325, 0.021), _peau_aubergine, 1.0), (28, 16, 26)),
    'fraise': (0.136, 0.111, (64, 52), _fraise, (70, 10, 10)), 'raisin-noir': (0.22, 0.17, (72, 56), _raisin(True), (26, 16, 28)), 'raisin-blanc': (0.22, 0.17, (72, 56), _raisin(False), (70, 72, 28)), 'salade': (0.21, 0.21, (64, 64), _salade, (40, 64, 20)), 'avocat': (0.23, 0.216, (56, 52), _avocat, (22, 24, 12))}


def espece(nom):
    """(image, largeur, hauteur, [formes]) : l'image linéaire de l'espèce et les fruits qu'on peut y prendre."""
    l, h, tx, dessin, fond = ESPECES[nom]; D, F, E = dessin(random.Random(sum(map(ord, nom)))); return peindre([*D, *(f for f in F if f[1]), *E], l, h, tx, fond), l, h, [f[0] for f in F]


# ---------------------------------------------------------------- les mêmes, en volume
def tri(A, P, nom, C, n):
    """Un triangle peint par trois points de l'image `nom` (parts de 0 à 1, y vers le haut)."""
    P = [np.array(p, float) for p in P]
    if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), n) < 0: P, C = P[::-1], C[::-1]
    A.face(P, (nom, (0, 0, 1, 1), False, [(min(1, max(0, x)), min(1, max(0, y))) for x, y in C]), n)
def quad(A, P, nom, C, n): tri(A, P[:3], nom, C[:3], n); tri(A, [P[0], P[2], P[3]], nom, [C[0], C[2], C[3]], n)
def volume(A, nom, f, l, h, M, n=8, enfonce=0.32, dos=False, cran=5):
    """Le fruit `f` de l'image `nom` (l × h m) : `M(x, y, z)` place un point pris depuis le milieu du fruit, z vers le jour. `dos` : aussi l'autre côté."""
    zero = np.array(M(0, 0, 0)); nz = np.array(M(0, 0, 1)) - zero; nz /= np.linalg.norm(nz)
    for g in (1, -1) if dos else (1,):
        if isinstance(f, Rond):
            C = f.contour(n); m = n // 2; pt = lambda x, y, z: M(x - f.x, y - f.y, g * z); uv = lambda x, y: (x / l, y / h); e0 = -enfonce * f.r if not dos else 0.0
            bas = [((f.x + (x - f.x) * 0.97, f.y + (y - f.y) * 0.97), e0 + 0.2 * f.r * (not dos)) for x, y in C]; hau = [((f.x + (x - f.x) * 0.56, f.y + (y - f.y) * 0.56), e0 + 0.83 * f.r * f.plat) for x, y in (((C[2 * k][0] + C[2 * k + 1][0]) / 2 * 1.04 - 0.04 * f.x, (C[2 * k][1] + C[2 * k + 1][1]) / 2 * 1.04 - 0.04 * f.y) for k in range(m))]
            P = lambda q: (pt(*q[0], q[1]), uv(*q[0]))
            for T in [t for k in range(m) for a, b, c, d, e in [(bas[2 * k], bas[2 * k + 1], bas[(2 * k + 2) % n], hau[k], hau[(k + 1) % m])] for t in ((a, b, d), (b, c, e), (b, e, d))] + [(hau[0], hau[k], hau[k + 1]) for k in range(1, m - 1)]: p, c = zip(*(P(q) for q in T)); tri(A, p, nom, list(c), nz * g)
        else:
            K = np.linspace(0, len(f.fil) - 1, cran); m = f.fil.mean(0); S = []
            for i, k in enumerate(K):
                k = int(round(k)); t = f.fil[min(len(f.fil) - 1, k + 1)] - f.fil[max(0, k - 1)]; t /= np.linalg.norm(t); w = np.array((-t[1], t[0])); r = f.rayons[k]; b = f.fil[k] + t * (r * 0.8 if i == cran - 1 else -r * 0.8 if i == 0 else 0); q = r * (0.45 if i in (0, cran - 1) else 1.0)
                S.append([((b + w * q * v), g * q * (z - (0 if dos else enfonce))) for v, z in ((-0.97, 0.12 * (not dos)), (-0.52, 0.85), (0.52, 0.85), (0.97, 0.12 * (not dos)))])
            for a, b in zip(S, S[1:]):
                for j in range(3): F = (a[j], b[j], b[j + 1], a[j + 1]); quad(A, [M(*(p - m), z) for p, z in F], nom, [(p[0] / l, p[1] / h) for p, _ in F], nz * g)


if __name__ == '__main__':
    import sys
    from PIL import Image
    from devanture_pres import srgb
    I = [np.asarray(Image.fromarray((srgb(espece(n)[0]) * 255).astype(np.uint8)).resize((288, 288), Image.LANCZOS)) for n in ESPECES]; I += [np.zeros((288, 288, 3), np.uint8)] * (-len(I) % 5); Image.fromarray(np.concatenate([np.concatenate(I[k:k + 5], 1) for k in range(0, len(I), 5)])).save(sys.argv[1])
