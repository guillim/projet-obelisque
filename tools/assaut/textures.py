"""Décor de l'Assaut (T1433) : les dix couches de matière (512 × 512), tout est calculé ici. Sortie : une image grise de hauteurs et une de clartés
par couche, dans le dossier donné. La hauteur vaut 0 dans les joints et 1 au sommet ; le relief en est tiré au chargement du jeu.

    python3 tools/assaut/textures.py <dossier>"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

N = 512
rng = np.random.default_rng(1433)
Y, X = np.mgrid[0:N, 0:N].astype(np.float64)


def bruit(pente=1.6, bas=1.0, haut=200.0, ax=1.0, ay=1.0):
    """Bruit raccordable, filtré en fréquence ; `ax`, `ay` étirent le grain. Moyenne 0, écart-type 1."""
    f = np.fft.fft2(rng.standard_normal((N, N))); k = np.fft.fftfreq(N) * N; kx, ky = np.meshgrid(k, k); r = np.hypot(kx * ax, ky * ay); r[0, 0] = 1
    g = np.where((r >= bas) & (r <= haut), r ** -pente, 0); g[0, 0] = 0; b = np.real(np.fft.ifft2(f * g)); return (b - b.mean()) / b.std()


def flou(a, s):
    k = np.fft.fftfreq(N); g = np.exp(-2 * (math.pi * s) ** 2 * (k[:, None] ** 2 + k[None, :] ** 2)); return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


lisse = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
borne = lambda a: np.clip(a, 0, 1)


def appareil(rangs, joint, rond, irreg=0.0, force=None):
    """Appareil raccordable : `rangs` = [(hauteur en px, [largeurs], décalage)…]. Rend la distance au joint (px) et un numéro de pierre."""
    d = np.zeros((N, N)); num = np.zeros((N, N), int); y = 0; q = 0
    ondx, ondy = bruit(2.2, 2, 40) * irreg, bruit(2.2, 2, 40) * irreg; XX, YY = (X + ondx) % N, (Y + ondy) % N
    for h, larg, dec in rangs:
        dy = np.minimum(YY - y, y + h - YY); ici = (YY >= y) & (YY < y + h); x = dec
        for l in larg:
            r = (XX - x) % N; dans = ici & (r < l); dx = np.minimum(r, l - r)
            m = np.minimum(dx, dy); coin = np.hypot(np.maximum(rond - dx, 0), np.maximum(rond - dy, 0)); m = np.minimum(m, rond - coin + 0.0 * m) if rond else m
            d[dans] = m[dans]; num[dans] = q; q += 1; x += l
        y += h
    return d - joint / 2, num, q


def bordure(d, usure, k=1.0):
    """Arête mangée : la distance au joint, rognée par plaques et par éclats."""
    return d - k * (2.2 * lisse(0.2, 1.8, bruit(1.5, 5, 60)) + 1.1 * np.maximum(bruit(0.9, 20, 160), 0)) * usure


def fissures(seuil, n=3):
    f = np.full((N, N), 9.0)
    for _ in range(n): f = np.minimum(f, np.abs(bruit(2.3, 2, 90)))
    return lisse(seuil, 0.0, f)


def taille():
    """Pierre de taille vieillie : joint creux de mortier sableux (plus clair que l'ombre, mangé par endroits), arêtes ébréchées, patine pierre à pierre."""
    larg = lambda *l: [N * v / sum(l) for v in l]
    h = N / 5; r = [(h, larg(1.1, 0.9), 0), (h, larg(1, 1.05), N * 0.27), (h, larg(0.8, 1.2), N * 0.06), (h, larg(1.1, 1), N * 0.31), (h, larg(0.95, 1.05), N * 0.52)]
    d, num, q = appareil(r, 4.0, 6, 1.1); t = rng.uniform(-1, 1, q)[num]; u = rng.uniform(-1, 1, q)[num]; d = bordure(d, 0.6 + 0.5 * u)
    grain, gros, moyen = bruit(0.8, 24, 250), bruit(2.0, 2, 30), bruit(1.3, 8, 70); trous = lisse(2.1, 2.9, bruit(0.7, 20, 90)); coquille = lisse(1.5, 2.6, bruit(1.6, 5, 40))
    stries = np.sin((X + Y * (0.7 + 0.25 * np.sign(u))) * 0.9 + gros) * lisse(-0.5, 1.2, moyen)
    eclat = lisse(0.9, 2.0, bruit(1.4, 8, 60)) * lisse(16, 3, d); mortier = lisse(2.5, -1.0, d); vide = mortier * lisse(0.3, 1.2, bruit(1.7, 3, 40))
    H = 0.33 + 0.36 * lisse(-1.0, 6.0, d) + 0.04 * t + 0.016 * grain + 0.05 * gros + 0.02 * moyen + 0.012 * stries - 0.1 * trous * (d > 3) - 0.09 * coquille - 0.16 * flou(eclat, 1.2) + 0.05 * mortier * bruit(0.4, 40, 220) - 0.12 * vide
    L = 0.6 + 0.085 * t + 0.035 * grain + 0.05 * gros + 0.035 * moyen - 0.16 * trous - 0.07 * coquille + 0.03 * mortier * bruit(0.4, 40, 220) - 0.05 * mortier - 0.14 * vide + 0.05 * lisse(3, 6, d) * lisse(11, 6, d) - 0.05 * eclat - 0.1 * lisse(0.6, 2.2, bruit(1.8, 2, 40, 3.0, 0.6))
    return H, L


def brute():
    grain, gros, strate, moyen = bruit(0.8, 24, 250), bruit(2.0, 1, 24), bruit(1.6, 2, 60, 0.35, 2.2), bruit(1.4, 8, 70); trous = lisse(1.9, 2.8, bruit(0.7, 14, 80)); fin = lisse(2.1, 2.6, bruit(0.3, 60, 200)); coquille = lisse(1.2, 2.4, bruit(1.6, 5, 44)); fente = fissures(0.022, 1) * lisse(0.2, 1.0, bruit(2.0, 2, 12))
    H = 0.64 + 0.06 * gros + 0.018 * grain + 0.03 * strate + 0.022 * moyen - 0.16 * trous - 0.08 * fin - 0.1 * coquille - 0.3 * fente; L = 0.6 + 0.05 * gros + 0.035 * grain + 0.03 * strate + 0.035 * moyen - 0.14 * trous - 0.06 * fin - 0.07 * coquille - 0.2 * fente
    return H, L


def pave():
    """Pavés usés : chacun bombé et penché à sa façon (le soleil rasant les détache), joints de sable et de terre, un peu de gravillon dedans."""
    hs = np.array([1.05, 0.9, 1.15, 0.95, 1.0, 0.9, 1.1]); hs = hs / hs.sum() * N; r = []
    for i, h in enumerate(hs):
        l = rng.uniform(0.75, 1.3, [6, 7, 6, 7, 6, 7, 6][i]); r.append((h, list(l / l.sum() * N), rng.uniform(0, N)))
    d, num, q = appareil(r, 5.0, 12, 2.2); t = rng.uniform(-1, 1, q)[num]; u = rng.uniform(-1, 1, (4, q)); d = bordure(d, 0.9, 1.1)
    grain, gros, moyen = bruit(0.9, 18, 250), bruit(2.0, 2, 30), bruit(1.4, 8, 70); eclat = lisse(0.9, 2.0, bruit(1.4, 8, 60)) * lisse(20, 4, d); trous = lisse(1.7, 2.6, bruit(0.8, 16, 90))
    fente = fissures(0.03, 1) * (u[0][num] > 0.5) * (d > 1); bombe = lisse(-2, 24, d); cx, cy = np.zeros(q), np.zeros(q)
    for k in range(q):
        m = num == k; a = X[m] * 2 * math.pi / N; cx[k] = (math.atan2(np.sin(a).mean(), np.cos(a).mean()) * N / 2 / math.pi) % N; cy[k] = Y[m].mean()
    dx = (X - cx[num] + N / 2) % N - N / 2; penche = (dx * u[1][num] + (Y - cy[num]) * u[2][num]) / 70; joint = lisse(3.0, -1.5, d); sable = bruit(0.3, 50, 250); gravillon = lisse(1.2, 2.0, bruit(0.9, 30, 110))
    H = 0.27 + 0.33 * lisse(-1.5, 7, d) - 0.13 * flou(eclat, 1.5) + 0.17 * bombe + 0.07 * t + 0.13 * penche * lisse(0, 6, d) + 0.014 * grain + 0.04 * gros + 0.025 * moyen - 0.06 * trous - 0.28 * fente + joint * (0.03 * sable + 0.16 * gravillon)
    L = 0.57 + 0.1 * t + 0.04 * grain + 0.05 * gros + 0.035 * moyen + 0.05 * bombe - 0.06 * joint + joint * (0.04 * sable + 0.12 * gravillon) - 0.1 * trous - 0.2 * fente - 0.04 * eclat - 0.08 * lisse(0.8, 2.0, bruit(1.6, 3, 50))
    return H, L


def grain():
    """Second grain, vu à moins de trois mètres : piqûres, grumeaux, micro-fissures. Moyenne 0,5 : il ne change pas la teinte de loin."""
    a, b, c = bruit(0.5, 20, 256), bruit(1.2, 6, 120), bruit(1.9, 2, 20); trous = lisse(1.8, 2.7, bruit(0.8, 12, 70)); gros = lisse(1.9, 2.4, bruit(1.1, 8, 40)); bosse = lisse(1.2, 2.4, bruit(1.0, 20, 90)); f = fissures(0.02, 1)
    H = 0.5 + 0.025 * a + 0.07 * b + 0.06 * c - 0.2 * trous - 0.24 * gros + 0.1 * bosse - 0.22 * f; L = 0.5 + 0.022 * a + 0.05 * b + 0.045 * c - 0.17 * trous - 0.14 * gros + 0.07 * bosse - 0.14 * f
    return H - H.mean() + 0.5, L - L.mean() + 0.5


def gravier():
    M = np.zeros((N, N)); teinte = np.zeros((N, N))
    for n, rmin, rmax in ((9000, 1.8, 4.0), (900, 3.6, 6.5)):
        for x, y, r, a, e, c in zip(rng.uniform(0, N, n), rng.uniform(0, N, n), rng.uniform(rmin, rmax, n), rng.uniform(0, math.pi, n), rng.uniform(0.6, 1, n), rng.uniform(-1, 1, n)):
            R = int(r) + 2; iy, ix = np.mgrid[int(y) - R:int(y) + R + 1, int(x) - R:int(x) + R + 1]; dx, dy = ix - x, iy - y; u = (dx * math.cos(a) + dy * math.sin(a)) / r; v = (-dx * math.sin(a) + dy * math.cos(a)) / (r * e)
            h = np.sqrt(np.maximum(1 - u * u - v * v, 0)) * r / 7.5; jx, jy = ix % N, iy % N; k = h > M[jy, jx]; M[jy, jx] = np.where(k, h, M[jy, jx]); teinte[jy, jx] = np.where(k, c, teinte[jy, jx])
    sable, gros = bruit(0.5, 30, 250), bruit(2.0, 2, 24); S = 0.14 + 0.05 * gros; nu = M < S
    H = np.maximum(M, S) * 0.95 + 0.03 * sable; L = np.where(nu, 0.56 + 0.05 * sable, 0.55 + 0.16 * teinte + 0.25 * M) + 0.05 * gros
    return 0.1 + H * 0.85, flou(L, 0.5)


def bois():
    n = 8; h = N / n; k = (Y // h).astype(int) % n; f = Y % h; t = rng.uniform(-1, 1, n)[k]; dec = rng.integers(0, N, n)
    d = np.minimum(f, h - f); veine = bruit(1.3, 4, 240, 7.0, 1.0); large = bruit(1.8, 2, 60, 5.0, 1.0); H, L = np.zeros((N, N)), np.zeros((N, N))
    ve, la = np.zeros((N, N)), np.zeros((N, N)); noeud = np.zeros((N, N)); bout = np.full((N, N), 99.0)
    for i in range(n):
        m = k == i; ve[m] = np.roll(veine, dec[i], 1)[m]; la[m] = np.roll(large, dec[i], 1)[m]
        for _ in range(2):
            cx, cy = rng.uniform(0, N), i * h + rng.uniform(0.25, 0.75) * h; dx = np.minimum(np.abs(X - cx), N - np.abs(X - cx)); r = np.hypot(dx / 2.1, Y - cy); noeud = np.maximum(noeud, m * np.exp(-(r / 4.5) ** 2)); ve += m * np.sin(r * 1.1) * np.exp(-(r / 17) ** 2) * 1.2
        bx = rng.uniform(0, N); dx = np.minimum(np.abs(X - bx), N - np.abs(X - bx)); bout[m] = np.minimum(bout, dx)[m]
        for cx in (bx - 9, bx + 9):
            for cy in (0.25, 0.75): r = np.hypot(np.minimum(np.abs(X - cx % N), N - np.abs(X - cx % N)), Y - (i + cy) * h); noeud = np.maximum(noeud, 1.3 * (r < 2.1))
    j = lisse(0.4, 3.0, np.minimum(d, bout)); H = j * 0.75 + 0.075 * ve + 0.05 * la + 0.06 * t - 0.12 * noeud; L = 0.57 + 0.13 * t + 0.08 * ve + 0.06 * la - 0.3 * (1 - j) - 0.2 * noeud
    # fentes de séchage dans le fil, et la pluie qui grise par plaques
    fente = lisse(1.75, 2.5, bruit(1.0, 6, 200, 14.0, 1.0)); H = H - 0.3 * fente; L = L - 0.24 * fente + 0.07 * lisse(-0.4, 1.5, bruit(1.8, 2, 30, 2.5, 1.0))
    return H, L


def ardoise():
    n, c = 10, 8; h = N / n; w = N / c; k = (Y // h).astype(int) % n; f = 1 - (Y % h) / h; XX = (X + (k % 2) * w / 2 + bruit(2.0, 4, 40) * 0.6) % N; i = (XX // w).astype(int) % c; g = XX % w
    t = rng.uniform(-1, 1, (n, c))[k, i]; u = rng.uniform(-1, 1, (n, c))[k, i]; d = np.minimum(g, w - g); grain = bruit(1.1, 8, 220, 1.6, 0.7)
    # la rangée du dessus recouvre celle du dessous : le bas de chaque ardoise est le plus haut
    H = (0.35 + 0.5 * (1 - f)) * lisse(0, 2.2, d) * lisse(0, 0.05, f) + 0.03 * grain + 0.05 * u * (g / w - 0.5) + 0.04 * t; L = 0.56 + 0.13 * t + 0.045 * grain - 0.2 * lisse(0.86, 1.0, f) - 0.14 * lisse(2.2, 0, d)
    return H, L


def toile():
    plis = bruit(2.3, 1.5, 30, 1.0, 0.55); arete = 1 - np.abs(bruit(2.2, 2, 34, 0.6, 1.5)) ; fin = bruit(1.6, 8, 90); trame = 0.5 + 0.25 * np.sin(X * 2 * math.pi * 128 / N) + 0.25 * np.sin(Y * 2 * math.pi * 128 / N)
    H = 0.5 + 0.13 * plis + 0.16 * arete + 0.03 * fin + 0.035 * trame; L = 0.56 + 0.045 * plis + 0.07 * arete + 0.03 * fin + 0.06 * (trame - 0.5) - 0.1 * lisse(1.6, 2.4, bruit(1.2, 3, 50))
    return H, L


# ——— Ornements : dessinés en grand puis adoucis ; chaque forme ajoute son épaisseur. ———
E = 4


class Feuille:
    """Case dessinée en coordonnées 0..l × 0..h (pixels de la feuille finale, y vers le haut)."""
    def __init__(self, l, h): self.l, self.h = l, h; self.H = np.zeros((h * E, l * E)); self.L = np.full((h * E, l * E), 0.6)
    def masque(self, dessin):
        im = Image.new('L', (self.l * E, self.h * E), 0); d = ImageDraw.Draw(im); dessin(d); return np.asarray(im).astype(float) / 255
    def _p(self, pts): return [(x * E, (self.h - y) * E) for x, y in pts]
    def ajoute(self, m, ep, rond=1.5, clair=0.0):
        """Ajoute le masque `m`, d'épaisseur `ep`, aux bords arrondis sur `rond` px."""
        f = lambda s: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s * E))).astype(float) / 255
        r = np.clip((f(rond) - 0.5) * 2, 0, 1) * 0.6 + np.clip((f(rond * 0.35) - 0.25) * 1.4, 0, 1) * 0.4; self.H += ep * r; self.L += clair * m; return self
    def poly(self, pts, ep, rond=1.5, clair=0.0): return self.ajoute(self.masque(lambda d: d.polygon(self._p(pts), fill=255)), ep, rond, clair)
    def rect(self, x0, y0, x1, y1, ep, rond=1.2, clair=0.0): return self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], ep, rond, clair)
    def ell(self, x, y, a, b, ep, rond=2.0, clair=0.0): return self.poly([(x + a * math.cos(t), y + b * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 48)], ep, rond, clair)
    def anneau(self, x, y, a, b, e, ep, rond=1.5): 
        return self.ajoute(self.masque(lambda d: (d.ellipse([(x - a) * E, (self.h - y - b) * E, (x + a) * E, (self.h - y + b) * E], fill=255), d.ellipse([(x - a + e) * E, (self.h - y - b + e) * E, (x + a - e) * E, (self.h - y + b - e) * E], fill=0))), ep, rond)
    def trait(self, pts, l, ep, rond=1.2): 
        def f(d):
            q = self._p(pts); d.line(q, fill=255, width=max(1, int(l * E)), joint='curve')
            for x, y in q: d.ellipse([x - l * E / 2, y - l * E / 2, x + l * E / 2, y + l * E / 2], fill=255)
        return self.ajoute(self.masque(f), ep, rond)
    def volute(self, x, y, r, s, ep, l=4, tours=1.6, a0=0.0): return self.trait([(x + s * r * (1 - t / (tours * 1.15)) * math.cos(a0 + 2 * math.pi * t), y + r * (1 - t / (tours * 1.15)) * math.sin(a0 + 2 * math.pi * t)) for t in np.linspace(0, tours, 40)], l, ep)
    def feuille(self, x, y, a, r, l, ep): return self.poly([(x + math.cos(a) * r * t - math.sin(a) * l * s * math.sin(math.pi * t) ** 0.8, y + math.sin(a) * r * t + math.cos(a) * l * s * math.sin(math.pi * t) ** 0.8) for s, ts in ((1, np.linspace(0, 1, 9)), (-1, np.linspace(1, 0, 9))) for t in ts], ep, 1.4)
    def rendre(self):
        r = lambda a, lo, hi: np.asarray(Image.fromarray(((a - lo) / (hi - lo) * 65535).clip(0, 65535).astype(np.uint16).astype(np.int32), 'I').convert('F').resize((self.l, self.h), Image.LANCZOS)) / 65535
        H, L = r(self.H, -0.2, 1.3), r(self.L, 0, 1.2); return H * 1.5 - 0.2, L * 1.2


def ornement():
    F = np.full((N, N), 0.3); C = np.full((N, N), 0.6)
    def pose(f, x, y, creux=0.16):
        H, L = f.rendre(); h, l = H.shape; fond = np.asarray(Image.fromarray((np.clip(H, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(float) / 255
        L = L + 0.55 * np.clip(H - fond, -0.5, 0.35); yy = N - y - h; F[yy:yy + h, x:x + l] = H; C[yy:yy + h, x:x + l] = L
    w = Feuille(128, 256); w.L[:] = 0.42; w.rect(0, 0, 128, 256, 0.15); w.rect(2, 2, 126, 9, 0.35, 1, 0.45); w.rect(2, 247, 126, 254, 0.35, 1, 0.45); w.rect(2, 2, 9, 254, 0.35, 1, 0.45); w.rect(119, 2, 126, 254, 0.35, 1, 0.45); w.rect(60, 2, 68, 254, 0.4, 1, 0.45)
    for i in range(1, 6): w.rect(4, 256 * i / 6 - 2.5, 124, 256 * i / 6 + 2.5, 0.3, 1, 0.45)
    for a in (34, 94): w.rect(a - 1.5, 4, a + 1.5, 252, 0.26, 0.8, 0.4)
    pose(w, 0, 0)
    # trophée d'armes : cuirasse, casque, faisceaux, guirlande
    t = Feuille(128, 256); t.rect(0, 0, 128, 256, 0.12); t.rect(5, 5, 123, 251, 0.08)
    for a in (-0.5, -0.25, 0.25, 0.5): x = 64 + math.sin(a) * 105; t.trait([(64 - math.sin(a) * 95, 132 - math.cos(a) * 95), (x, 132 + math.cos(a) * 92)], 5, 0.16); t.feuille(x - 3 * math.sin(a), 132 + math.cos(a) * 84, math.pi / 2 - a, 30, 7, 0.2)
    t.poly([(36, 168), (30, 128), (44, 82), (84, 82), (98, 128), (92, 168), (76, 176), (64, 164), (52, 176)], 0.34, 7); t.ell(64, 108, 13, 15, 0.1, 4); t.ell(50, 142, 12, 12, 0.1, 5); t.ell(78, 142, 12, 12, 0.1, 5)
    for x in range(40, 92, 9): t.rect(x, 62, x + 6, 84, 0.24, 1.5)
    t.ell(64, 196, 17, 20, 0.36, 6); t.trait([(44, 200), (52, 222), (68, 230), (88, 218), (92, 198)], 9, 0.26, 3); t.ell(24, 108, 15, 24, 0.26, 4); t.ell(104, 108, 15, 24, 0.26, 4); t.ell(24, 108, 5, 8, 0.12, 2); t.ell(104, 108, 5, 8, 0.12, 2)
    t.trait([(14, 232), (34, 214), (64, 207), (94, 214), (114, 232)], 8, 0.16, 3)
    for x in np.linspace(18, 110, 9): t.ell(x, 30 - 14 * math.sin(math.pi * (x - 18) / 92), 8, 8, 0.24, 3)
    pose(t, 128, 0)
    # lucarne : ovale vitré dans un cartouche à volutes
    c = Feuille(256, 256); c.rect(0, 0, 256, 256, 0.14); c.ell(128, 134, 104, 116, 0.16, 6); c.ell(128, 130, 78, 90, 0.2, 5); c.anneau(128, 130, 66, 76, 11, 0.22, 2); m = c.masque(lambda d: d.ellipse([(128 - 54) * E, (126 - 64) * E, (128 + 54) * E, (126 + 64) * E], fill=255)); c.H = c.H * (1 - m) + 0.06 * m; c.L = c.L * (1 - m) + 0.2 * m
    c.rect(125, 66, 131, 194, 0.26, 1, 0.3); c.rect(74, 127, 182, 133, 0.26, 1, 0.3)
    for s in (-1, 1):
        q = lambda x: 128 + s * x; c.volute(q(92), 42, 26, s, 0.3, 9, 1.5, math.pi / 2); c.volute(q(84), 214, 22, s, 0.3, 8, 1.5, -math.pi / 2); c.trait([(q(104), 62), (q(112), 110), (q(104), 160), (q(94), 196)], 9, 0.2, 2)
        for i in range(5): c.feuille(q(96), 84 + i * 24, math.pi / 2 - s * 0.9, 26, 7, 0.16)
        c.feuille(q(10), 222, math.pi / 2 - s * 1.0, 52, 10, 0.24); c.feuille(q(6), 224, math.pi / 2 - s * 0.45, 32, 9, 0.24)
    c.ell(128, 226, 18, 20, 0.34, 6); c.ell(121, 230, 3, 3, -0.2, 1); c.ell(135, 230, 3, 3, -0.2, 1); c.trait([(60, 20), (96, 12), (128, 9), (160, 12), (196, 20)], 10, 0.22, 3); pose(c, 256, 0)
    # balustres (8 par case, raccordables)
    b = Feuille(256, 96); b.L[:] = 0.16; b.rect(0, 0, 256, 11, 0.7, 2, 0.46); b.rect(0, 82, 256, 96, 0.75, 2, 0.46)
    for i in range(8):
        x = 16 + 32 * i; P = [(4.5, 11), (9, 11), (9, 15), (5, 18), (6, 24), (10.5, 33), (11, 41), (7, 52), (4.5, 62), (4.5, 68), (8, 71), (8, 74), (5, 76), (9, 79), (9, 83)]; b.poly([(x + r, z) for r, z in P] + [(x - r, z) for r, z in reversed(P)], 0.62, 6, 0.46)
    pose(b, 0, 256)
    # denticules et oves
    e = Feuille(256, 64); e.rect(0, 0, 256, 64, 0.2); e.rect(0, 52, 256, 64, 0.5, 2); e.rect(0, 0, 256, 8, 0.2, 2)
    for i in range(16): e.rect(16 * i + 2.5, 12, 16 * i + 12.5, 31, 0.36, 1)
    for i in range(12): x = 256 / 12 * (i + 0.5); e.ell(x, 42, 6.5, 8, 0.3, 3); e.rect(x + 9.8, 35, x + 11.4, 49, 0.25, 0.6)
    pose(e, 0, 352)
    # rinceaux : tige ondulée, feuilles et rosaces (période 128)
    r = Feuille(256, 96); r.rect(0, 0, 256, 96, 0.16); r.rect(0, 0, 256, 7, 0.3, 1.5); r.rect(0, 89, 256, 96, 0.3, 1.5)
    f = lambda x: 48 + 20 * math.sin(2 * math.pi * x / 128)
    r.trait([(x, f(x)) for x in range(-8, 266, 4)], 5, 0.26, 1.6)
    for i in range(-1, 5):
        for s, o in ((1, 32), (-1, 96)):
            x = i * 128 + o - 64; r.volute(x, 48 - s * 6, 19, s, 0.24, 4.5, 1.3, s * math.pi / 2); r.ell(x, 48 - s * 6, 6, 6, 0.3, 2)
            for a in (-0.7, 0.0, 0.7): r.feuille(x + 20, f(x + 20), s * 1.2 + a, 24, 5, 0.18)
    pose(r, 0, 416)
    # porte à panneaux cloutés
    p = Feuille(128, 256); p.rect(0, 0, 128, 256, 0.34); p.rect(62, 0, 66, 256, -0.26, 0.6, -0.25)
    for x0 in (8, 72):
        for z0, z1 in ((10, 74), (84, 160), (170, 246)): p.rect(x0, z0, x0 + 48, z1, -0.18, 1.2, -0.06); p.rect(x0 + 7, z0 + 7, x0 + 41, z1 - 7, 0.2, 4, 0.04); p.ell(x0 + 24, (z0 + z1) / 2, 7, 7, 0.14, 2)
        for z in (5, 79, 165, 251):
            for x in range(x0 - 2, x0 + 54, 9): p.ell(x, z, 2, 2, 0.3, 0.8, 0.12)
    p.L += np.asarray(Image.fromarray((bois()[1][:256, :128] * 255).clip(0, 255).astype(np.uint8)).resize((128 * E, 256 * E))).astype(float) / 255 * 0.3 - 0.17; pose(p, 256, 256)
    h = Feuille(128, 128); h.rect(0, 0, 128, 128, 0.14); h.ell(64, 64, 60, 60, 0.24, 3); h.ell(64, 64, 49, 49, -0.1, 1, 0.16); h.anneau(64, 64, 50, 50, 3, 0.1, 1)
    for i in range(12): a = math.pi * i / 6; h.trait([(64 + 36 * math.sin(a), 64 + 36 * math.cos(a)), (64 + 44 * math.sin(a), 64 + 44 * math.cos(a))], 3.4, 0.12, 0.6); 
    m = h.masque(lambda d: [d.line([((64 + 35 * math.sin(a)) * E, (64 - 35 * math.cos(a)) * E), ((64 + 44 * math.sin(a)) * E, (64 - 44 * math.cos(a)) * E)], fill=255, width=4 * E) for a in np.arange(12) * math.pi / 6] + [d.line([(64 * E, 64 * E), (x * E, y * E)], fill=255, width=4 * E) for x, y in ((86, 78), (52, 30))]); h.L -= 0.6 * m; pose(h, 384, 256)
    # armes : écu couronné entre deux palmes
    a = Feuille(128, 128); a.rect(0, 0, 128, 128, 0.14); a.ell(64, 58, 25, 32, 0.34, 5); a.ell(64, 58, 19, 26, -0.08, 2)
    for x, y in ((56, 66), (72, 66), (64, 46)): a.feuille(x, y - 7, math.pi / 2, 15, 3.5, 0.18); a.feuille(x, y - 3, math.pi * 0.85, 8, 2.5, 0.14); a.feuille(x, y - 3, math.pi * 0.15, 8, 2.5, 0.14)
    a.poly([(42, 92), (40, 112), (52, 103), (64, 117), (76, 103), (88, 112), (86, 92)], 0.3, 2.5)
    for s in (-1, 1):
        for i in range(7): t_ = i / 6; a.feuille(64 + s * (14 + 30 * math.sin(t_ * 1.9 + 0.2)), 18 + 74 * t_, math.pi / 2 - s * (0.9 - 1.1 * t_), 22, 5, 0.2)
    pose(a, 384, 384); return F, np.clip(C + 0.02 * bruit(1, 20, 200), 0, 1)


def decalque():
    """Pochoirs et salissures : la clarté est l'opacité. Mots de chantier génériques, aucune marque."""
    im = Image.new('L', (N, N), 0); d = ImageDraw.Draw(im); P = lambda x, y, l, h: (x, N - y - h, x + l, N - y)
    def texte(mot, x, y, l, h, gras=9):
        F = ImageFont.load_default(200); b = F.getbbox(mot); t = Image.new('L', (b[2] - b[0] + 8, b[3] - b[1] + 8), 0); td = ImageDraw.Draw(t); td.text((4 - b[0], 4 - b[1]), mot, 255, font=F, stroke_width=gras, stroke_fill=255); t = t.resize((l - 6, h - 8), Image.LANCZOS); im.paste(t, (x + 3, N - y - h + 4))
    def pont(x, y, h, e=4): d.rectangle(P(x, y, e, h), fill=0)
    for c, x in (('A', 2), ('B', 130)): texte(c, x + 8, 262, 108, 116)
    pont(62, 258, 46, 5); pont(184, 258, 124, 5)
    x, y = 258, 322; d.polygon([(x + 4, N - y - 21), (x + 74, N - y - 21), (x + 74, N - y - 4), (x + 120, N - y - 30), (x + 74, N - y - 56), (x + 74, N - y - 39), (x + 4, N - y - 39)], fill=255)
    texte('FRAGILE', 2, 194, 188, 60); texte('LOT 07', 258, 258, 124, 60); texte('ATELIER', 258, 194, 188, 60); texte('PIERRES DE TAILLE', 2, 130, 252, 60); texte('DEPOT', 258, 130, 124, 60); texte('CHANTIER INTERDIT', 2, 66, 252, 60); texte('1687  N° 12  400 KG', 2, 2, 252, 60)
    for a in (194, 226): d.polygon([(a + 2, N - 222), (a + 12, N - 250), (a + 22, N - 222)], fill=255); d.rectangle([a + 8, N - 222, a + 16, N - 200], fill=255)
    # verre à pied
    d.polygon([(456, N - 250), (504, N - 250), (494, N - 226), (484, N - 220), (484, N - 204), (496, N - 198), (464, N - 198), (476, N - 204), (476, N - 220), (466, N - 226)], fill=255)
    for px, py, s in ((466, 268, 1), (488, 322, -1)): d.ellipse([px - 7, N - py - 36, px + 11, N - py - 10], fill=255); d.ellipse([px - 5, N - py - 8, px + 8, N - py + 4], fill=255)
    a = np.asarray(im).astype(float) / 255; use = np.clip(0.92 - 0.55 * lisse(0.5, 1.7, bruit(1.2, 6, 120)) - 0.25 * lisse(0.8, 1.6, bruit(0.5, 40, 200)), 0, 1); a *= use
    yy = N - 1 - Y
    def case(x, y, l, h, f): m = (X >= x) & (X < x + l) & (yy >= y) & (yy < y + h); u, v = (X - x) / l, (yy - y) / h; a[m] = np.clip(f(u, v), 0, 1)[m] * (lisse(0, 0.06, u) * lisse(1, 0.94, u))[m]
    n1, n2, n3 = bruit(1.5, 3, 120, 6, 1), bruit(1.5, 3, 120, 1, 6), bruit(1.9, 2, 60)
    case(386, 258, 60, 124, lambda u, v: lisse(0, 1, v) * lisse(0.0, 0.75, 1 - np.abs(u - 0.5) * 2) * np.clip(0.55 + 0.35 * bruit(1.2, 3, 200, 1, 9), 0, 1) * 0.8)
    case(258, 2, 124, 124, lambda u, v: lisse(1.0, 0.35, np.hypot(u - 0.5, v - 0.5) * 2 + 0.16 * n3) * 0.85)
    fs = np.abs(bruit(2.3, 2, 60)); case(386, 2, 124, 124, lambda u, v: lisse(0.05, 0.0, fs) * lisse(1, 0.5, np.hypot(u - 0.5, v - 0.5) * 2))
    case(2, 386, 508, 20, lambda u, v: lisse(0, 0.2, v) * lisse(1, 0.8, v) * np.clip(0.75 + 0.3 * n3, 0, 1)); case(2, 420, 252, 60, lambda u, v: lisse(0.8, 1.8, bruit(1.0, 3, 200, 12, 1)) * lisse(0, 0.3, v) * lisse(1, 0.7, v))
    # impacts de balles : cratères creusés (hauteur) à éclat pâle et bord sale ; brûlure en étoile
    R = np.full((N, N), 0.5); g = np.random.default_rng(1461); m0 = (X >= 258) & (X < 382) & (yy >= 410) & (yy < 510); a[m0] = 0
    for _ in range(16):
        x, y, r = 320 + g.normal(0, 25), 460 + g.normal(0, 19), 2.2 + 4.6 * g.random() ** 2
        if not (270 < x < 370 and 422 < y < 498): continue
        w = np.arctan2(yy - y, X - x); e = np.hypot(X - x, yy - y) / (r * (1 + 0.1 * np.sin(w * 3 + x) + 0.09 * np.sin(w * 7 + y))); R = np.where(e < 1.25, 0.5 - 0.5 * lisse(1.25, 0.2, e) + 0.1 * np.exp(-((e - 1.3) / 0.25) ** 2), R); a = np.maximum(a, np.where(e < 2.6, 0.9 * lisse(1.2, 0.8, e) + 0.3 * lisse(2.6, 1.0, e), 0))
    w = lambda u, v: np.arctan2(v - 0.5, u - 0.5)
    case(386, 410, 124, 100, lambda u, v: 0.9 * lisse(0.95, 0.0, np.hypot(u - 0.5, v - 0.5) * 2 * (1 + 0.05 * np.sin(w(u, v) * 7 + 2 * n3)) + 0.17 * n3 + 0.05 * bruit(1.2, 10, 90)))
    return R, a


def nuages():
    """Ciel : 2048 × 768, bouclé en largeur. Moitié haute : densité (bas du ciel en bas) ; moitié basse : clarté, tirée de l'épaisseur traversée vers le soleil."""
    L, H = 2048, 384; g = np.random.default_rng(1466); SU, SV = 0.404, 0.5
    def fumee(p, ex, ey, lo, hi):
        fx, fy = np.fft.fftfreq(L) * L, np.fft.fftfreq(2 * H) * 2 * H; r = np.hypot(fx[None] * ex, fy[:, None] * ey); a = np.where((r >= lo) & (r <= hi), np.maximum(r, 1e-3) ** -p, 0)
        n = np.fft.ifft2(np.fft.fft2(g.standard_normal((2 * H, L))) * a).real[:H]; return n / n.std()
    v = np.linspace(1, 0, H)[:, None] * np.ones((1, L)); u = np.linspace(0, 1, L, endpoint=False)[None] * np.ones((H, 1))
    # volutes : la crête d'un bruit, tordue par un autre ; grands bancs bas étirés par la perspective
    masse = fumee(2.1, 2.2, 1, 7, 90); bosses = 1 - np.abs(fumee(1.75, 1.6, 1, 16, 900)) * 0.9; fin = fumee(1.5, 1.3, 1, 40, 1000); voile = fumee(1.8, 5, 1, 8, 700); plume = fumee(1.6, 7, 1, 30, 900)
    k = masse + 0.55 * bosses + 0.16 * fin - 1.1 * np.abs(v - 0.3) + 0.05
    d = lisse(0.25, 1.25, k) * lisse(0.0, 0.06, v); cirrus = 0.55 * lisse(0.1, 2.0, voile + 0.35 * plume) * lisse(0.2, 0.55, v)
    # lumière : on remonte vers le soleil dans l'image en comptant l'épaisseur
    du = (SU - u + 0.5) % 1 - 0.5; dv = SV - v; n = np.hypot(du * 4, dv) + 1e-3; px, py = du * 4 / n, dv / n; o = np.zeros((H, L)); jj, ii = np.mgrid[0:H, 0:L]
    for s_ in range(1, 15): e = s_ * 2.6; o += d[np.clip(jj - py * e, 0, H - 1).astype(int), (ii + px * e).astype(int) % L] * math.exp(-s_ / 9)
    c = np.exp(-o * 0.34) * (0.72 + 0.28 * lisse(0.05, 0.6, d)) + 0.1 * (bosses - bosses.mean()) * d
    c = np.where(d > 0.02, c, 0.9); return np.concatenate([np.clip(np.maximum(d, cirrus), 0, 1), np.clip(c, 0, 1)])


if __name__ == '__main__':
    d = sys.argv[1]; os.makedirs(d, exist_ok=True)
    for i, f in enumerate((taille, brute, pave, gravier, bois, ardoise, toile, ornement, decalque, grain)):
        H, L = f()
        for n, a in (('h', H), ('l', L)): Image.fromarray((borne(a) * 255 + 0.5).astype(np.uint8)).save(os.path.join(d, f'{i}-{f.__name__}-{n}.png'))
        print(f.__name__, 'hauteur', round(float(H.min()), 2), round(float(H.max()), 2), 'clarté', round(float(L.mean()), 3))
    Image.fromarray((nuages() * 255 + 0.5).astype(np.uint8)).save(os.path.join(d, 'nuages.png'))
