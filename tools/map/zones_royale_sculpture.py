"""Atlas sculpté de l'église de la Madeleine (T271) : notre dessin, d'après les proportions vues sur photos (aucun pixel de photo).
Chaque morceau est un champ de hauteur (ellipsoïdes et boudins en union, plis, feuilles, joints) éclairé d'en haut à gauche comme
la façade l'après-midi, noirci dans ses creux. 1024 × 512 : `ZONES` donne le cadre de chaque morceau (x, y du haut, l, h) ;
`uv(nom, a, b)` y place une fraction de sa largeur et de sa hauteur (b = 0 au pied).
Figures, guirlandes et porte sont des formes neutres de notre invention, sans inscription lisible.
"""
import math
import numpy as np
from PIL import Image

L, H, SUR = 1024, 512, 2                                 # taille et suréchantillonnage du dessin
ZONES = {'fronton': (0, 0, 1024, 192), 'frise': (0, 192, 1024, 64), 'guirlande': (0, 256, 512, 44), 'fut': (0, 300, 200, 212), 'chapiteau': (200, 300, 312, 112),
         'socle': (200, 412, 312, 100), 'niche': (512, 256, 128, 256), 'porte': (640, 256, 128, 256), 'mur': (768, 256, 64, 256), 'porche': (832, 256, 64, 256), 'caisson': (896, 256, 128, 64),
         'pierre': (896, 320, 128, 96), 'marche': (896, 416, 128, 96)}
PALE, CREUX, FOND = np.array([222, 210, 188.0]), np.array([92, 82, 70.0]), np.array([150, 138, 120.0])


def uv(nom, a, b):
    x, y, l, h = ZONES[nom]                              # un demi-texel de retrait : rien du morceau voisin
    return ((x + 0.75 + a * (l - 1.5)) / L, 1 - (y + h - 0.75 - b * (h - 1.5)) / H)


class Champ:
    """Champ de hauteur d'un morceau, en pixels suréchantillonnés ; y vers le haut depuis le pied."""
    def __init__(self, nom, graine):
        _, _, l, h = ZONES[nom]; self.l, self.h = l * SUR, h * SUR; self.r = np.random.RandomState(graine)
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l))

    def boudin(self, a, b, ra, rb, base=0.0, plis=0.0, freq=0.9, aplati=1.0):
        """Boudin de a à b, rayons ra et rb ; `plis` : creux de drapé le long de sa longueur."""
        dx, dy = b[0] - a[0], b[1] - a[1]; q = dx * dx + dy * dy + 1e-6; m = max(ra, rb) + 2
        i0, i1 = max(0, int(self.h - max(a[1], b[1]) - m)), min(self.h, int(self.h - min(a[1], b[1]) + m)); j0, j1 = max(0, int(min(a[0], b[0]) - m)), min(self.l, int(max(a[0], b[0]) + m))
        if i0 >= i1 or j0 >= j1: return
        X, Y = self.X[i0:i1, j0:j1] - a[0], self.Y[i0:i1, j0:j1] - a[1]; t = np.clip((X * dx + Y * dy) / q, 0, 1); r = ra + (rb - ra) * t
        ex, ey = X - t * dx, Y - t * dy; d2 = ex * ex + ey * ey; z = np.sqrt(np.maximum(0, r * r - d2)) * aplati
        if plis:
            u = (ex * -dy + ey * dx) / math.sqrt(q); z = z * (1 - plis * (0.5 + 0.32 * np.sin(u * freq + 2.2 * np.sin(t * 3.0 + a[0]) + 0.5 * a[1]) + 0.18 * np.sin(u * freq * 1.7 + 5 * t + a[0]))) 
        z = np.where(d2 < r * r, z + base, 0); s = self.z[i0:i1, j0:j1]; np.maximum(s, z, out=s)

    def boule(self, x, y, r, base=0.0, ry=None):
        self.boudin((x, y - (ry or r) + r), (x, y + (ry or r) - r), r, r, base) if ry and ry > r else self.boudin((x, y), (x + 0.01, y), r, r, base)

    def bloc(self, x0, y0, x1, y1, z): m = (self.X >= x0) & (self.X < x1) & (self.Y >= y0) & (self.Y < y1); self.z[m] = np.maximum(self.z[m], z)

    def poser(self, x0, y0, x1, y1, z): self.z[(self.X >= x0) & (self.X < x1) & (self.Y >= y0) & (self.Y < y1)] = z

    def figure(self, x, pied, t, sens=1, genre='debout', base=0.0):
        """Figure drapée de `t` pixels de haut, tournée vers `sens`. Genres : debout, assise, genoux, couchée."""
        r = self.r; e = t / 7.2                                               # hauteur de tête
        if genre == 'couchee':
            self.boudin((x - sens * 2.6 * e, pied + 0.7 * e), (x + sens * 1.2 * e, pied + 0.8 * e), 0.55 * e, 0.8 * e, base, 0.5, 11 / e); self.boudin((x + sens * 1.2 * e, pied + 0.8 * e), (x + sens * 2.0 * e, pied + 2.3 * e), 0.8 * e, 0.62 * e, base, 0.2)
            self.boule(x + sens * 2.3 * e, pied + 3.3 * e, 0.44 * e, base + 0.3 * e, 0.54 * e); self.boudin((x + sens * 1.9 * e, pied + 2.4 * e), (x + sens * 0.6 * e, pied + 1.6 * e), 0.26 * e, 0.2 * e, base + 0.5 * e); return
        bas = {'debout': 3.9, 'assise': 2.3, 'genoux': 1.9}[genre] * e; ep = pied + bas + 2.1 * e; inc = sens * 0.25 * e
        if genre == 'debout':
            self.boudin((x - 0.35 * e, pied), (x - 0.1 * e, pied + bas), 0.8 * e, 0.72 * e, base, 0.62, 13 / e); self.boudin((x + 0.45 * e, pied), (x + 0.15 * e, pied + bas), 0.62 * e, 0.66 * e, base + 0.1 * e, 0.62, 11 / e)
        elif genre == 'assise':
            self.boudin((x + sens * 1.2 * e, pied), (x + sens * 1.15 * e, pied + 1.9 * e), 0.62 * e, 0.6 * e, base + 0.35 * e, 0.6, 12 / e); self.boudin((x, pied + 1.7 * e), (x + sens * 1.2 * e, pied + 1.9 * e), 0.8 * e, 0.6 * e, base + 0.3 * e, 0.4, 8 / e); self.bloc(x - 0.9 * e, pied, x + 0.9 * e, pied + 1.6 * e, base + 0.35 * e)
        else:
            self.boudin((x - sens * 1.3 * e, pied + 0.4 * e), (x + sens * 0.5 * e, pied + 0.6 * e), 0.5 * e, 0.65 * e, base, 0.45, 10 / e); self.boudin((x + sens * 0.4 * e, pied + 0.4 * e), (x, pied + bas), 0.7 * e, 0.74 * e, base, 0.6, 12 / e); inc = sens * 0.6 * e
        self.boudin((x, pied + bas), (x + inc, ep - 0.3 * e), 0.74 * e, 0.8 * e, base + 0.12 * e, 0.36, 9 / e); self.boudin((x + inc - 0.75 * e, ep - 0.25 * e), (x + inc + 0.75 * e, ep - 0.25 * e), 0.42 * e, 0.42 * e, base + 0.2 * e)
        self.boudin((x + inc, ep), (x + inc * 1.2, ep + 0.5 * e), 0.24 * e, 0.24 * e, base + 0.3 * e); self.boule(x + inc * 1.4, ep + 0.92 * e, 0.36 * e, base + 0.4 * e, 0.5 * e)
        # manteau jeté en travers, de l'épaule à la hanche ; chevelure
        if genre != 'genoux': self.boudin((x + inc - sens * 0.7 * e, ep - 0.3 * e), (x + sens * 0.8 * e, pied + bas * 0.75), 0.34 * e, 0.5 * e, base + 0.42 * e, 0.5, 12 / e)
        self.boudin((x + inc * 1.4 - sens * 0.2 * e, ep + 1.05 * e), (x + inc * 1.2 - sens * 0.42 * e, ep + 0.45 * e), 0.36 * e, 0.24 * e, base + 0.25 * e)
        for s in (-1, 1):                                                     # bras : l'un plié sur la poitrine, l'autre tendu ou levé
            sx = x + inc + s * 0.85 * e; h = r.rand()
            cx, cy = sx + s * (0.35 + 0.5 * h) * e, ep - (1.0 + 0.4 * r.rand()) * e; mx, my = (cx + s * 0.8 * e, cy + (1.0 * h - 0.2) * e) if s == sens else (cx - s * 1.0 * e, cy - 0.2 * e)
            self.boudin((sx, ep - 0.3 * e), (cx, cy), 0.31 * e, 0.25 * e, base + 0.3 * e, 0.3, 9 / e); self.boudin((cx, cy), (mx, my), 0.24 * e, 0.17 * e, base + 0.5 * e)

    def rendre(self, clair=PALE, creux=CREUX, fond=None, force=1.0, suie=0.35, ao=(6, 20), grain=2.2, teinte=None):
        """Éclaire le champ : normale, soleil en haut à gauche, creux noircis par la hauteur du voisinage."""
        z = self.z; gy, gx = np.gradient(z); n = np.sqrt(1 + gx * gx + gy * gy); lum = (gx * 0.55 + gy * 0.6 + 0.78) / n
        fl = lambda a, k: np.asarray(Image.fromarray(a.astype(np.float32)).resize((max(1, self.l // k), max(1, self.h // k)), Image.BOX).resize((self.l, self.h), Image.BICUBIC), float)
        occ = sum(np.clip((fl(z, k) - z) / (k * 0.55), 0, 1) for k in ao) / len(ao)
        t = np.clip(0.36 + 0.72 * lum * force + (1 - force) * 0.5, 0.12, 1.12) * (1 - 0.72 * occ)
        c = clair * np.ones((self.h, self.l, 1)) if teinte is None else teinte
        if fond is not None: c = np.where((z > 0.5)[..., None], c, fond)
        a = c * t[..., None]; a = a + (creux * 0.5 - a) * (occ * 0.45)[..., None]
        bruit = fl(self.r.rand(self.h, self.l), 24) - 0.5; fin = fl(self.r.rand(self.h, self.l), 5) - 0.5
        a *= (1 + suie * bruit * 2.2 + 0.12 * fin)[..., None]
        a = np.clip(a + self.r.randn(self.h, self.l, 1) * grain, 0, 255).astype(np.uint8)
        return Image.fromarray(a).resize((self.l // SUR, self.h // SUR), Image.LANCZOS)


def fronton():
    c = Champ('fronton', 5); W, HT = c.l, c.h; mx = W / 2
    haut = lambda x: (HT - 20) * (1 - abs(x - mx) / (mx * 1.0)) - 6              # place sous les rampants
    c.figure(mx, 4, haut(mx) * 0.94, 1, 'debout', 6)
    c.boudin((mx - 34, haut(mx) * 0.62), (mx - 62, haut(mx) * 0.8), 8, 6, 14); c.boudin((mx + 34, haut(mx) * 0.62), (mx + 62, haut(mx) * 0.52), 8, 6, 14)
    r = c.r
    for s in (-1, 1):
        x, k = mx + s * 92, 0
        while True:
            place = haut(x)
            if place < 26: break
            g = 'debout' if place > 170 and k % 3 != 1 else 'assise' if place > 118 else 'genoux' if place > 72 else 'couchee'
            t = place * {'debout': 0.93, 'assise': 1.12, 'genoux': 1.2, 'couchee': 1.55}[g] * (0.92 + 0.08 * r.rand()); 
            c.figure(x, 3 + 4 * r.rand(), t, -s if r.rand() < 0.75 else s, g, 5 * r.rand())
            if place > 90 and k % 2: c.figure(x + s * t * 0.16, 14, min(place * 0.86, t * 0.92), s, 'debout', 0)      # second plan
            x += s * t * {'debout': 0.36, 'assise': 0.44, 'genoux': 0.5, 'couchee': 0.85}[g]; k += 1
    return c.rendre(fond=np.array([128, 117, 102.0]), suie=0.3, ao=(8, 26))


def frise():
    """Entablement de face : trois fasces, talon, frise au bandeau gravé de traits neutres (ni lettres ni mots), listel."""
    c = Champ('frise', 6); h = c.h / 2.65; Z = lambda m: m * h                    # 2,65 m : architrave et frise
    for z0, z1, e in ((0, 0.36, 2), (0.36, 0.76, 4), (0.76, 1.16, 6), (1.16, 1.32, 11), (1.32, 2.5, 3), (2.5, 2.65, 9)): c.bloc(0, Z(z0), c.l, Z(z1), e)
    a, b = c.l * 0.28, c.l * 0.72; c.poser(a - 10, Z(1.5), b + 10, Z(2.36), 5.5); c.poser(a, Z(1.58), b, Z(2.28), 3.5); x = a + 14
    while x < b - 16:                                                            # signes neutres : hampes et barres sans lecture possible
        w = 5 + 8 * c.r.rand(); c.poser(x, Z(1.7), x + 3, Z(2.16), 7)
        if c.r.rand() < 0.7: c.poser(x + w, Z(1.7), x + w + 3, Z(2.16), 7)
        zz = Z([1.7, 1.9, 2.08][c.r.randint(3)]); c.poser(x, zz, x + w, zz + 3, 7); x += w + 9 + (14 if c.r.rand() < 0.18 else 0)
    for x0, x1 in ((0, a - 14), (b + 14, c.l)): _guirlandes(c, x0, x1, Z(1.38), Z(2.46), 6)
    return c.rendre(suie=0.5, ao=(4, 12))


def _guirlandes(c, x0, x1, z0, z1, n):
    p = (x1 - x0) / n; h = z1 - z0
    for i in range(n):
        xa, xb = x0 + i * p, x0 + (i + 1) * p
        for k in range(15):
            t = k / 14; x = xa + (xb - xa) * t; y = z1 - h * (0.18 + 0.58 * math.sin(math.pi * t)); r = h * (0.08 + 0.1 * math.sin(math.pi * t))
            for q in range(3): c.boule(x + r * 0.7 * math.cos(q * 2.1 + k), y + r * 0.7 * math.sin(q * 2.1 + k), r * 0.75, 4)
        c.boule((xa + xb) / 2, z1 - h * 0.28, h * 0.14, 4)
        c.boule(xa + 0.5, z1 - h * 0.2, h * 0.17, 5); c.boule(xb - 0.5, z1 - h * 0.2, h * 0.17, 5); c.boudin((xa + 1, z1 - h * 0.3), (xa + 1, z0 + h * 0.2), h * 0.06, h * 0.1, 3)


def guirlande():
    c = Champ('guirlande', 7); h = c.h / 2.65; Z = lambda m: m * h
    for z0, z1, e in ((0, 0.36, 2), (0.36, 0.76, 4), (0.76, 1.16, 6), (1.16, 1.32, 11), (1.32, 2.5, 3), (2.5, 2.65, 9)): c.bloc(0, Z(z0), c.l, Z(z1), e)
    _guirlandes(c, 0, c.l, Z(1.36), Z(2.48), 8); return c.rendre(suie=0.5, ao=(4, 12))


def fut():
    """Vingt cannelures sur le tour ; joints de tambour, coulures et suie sous le chapiteau, pied usé."""
    c = Champ('fut', 8); p = c.l / 20; u = (c.X / p) % 1; d = np.abs(u - 0.5)
    c.z = np.where(d < 0.4, -9 * np.sqrt(np.maximum(0, 1 - (d / 0.4) ** 2)), 0.0); f = c.Y / c.h; c.z *= np.clip((f - 0.008) / 0.01, 0, 1) * np.clip((0.992 - f) / 0.01, 0, 1)
    n = np.floor(c.X / p).astype(int); g = np.where(d < 0.4, 0.5 + 0.38 * np.clip((u - 0.25) / 0.5, 0, 1), 1.0)     # creux de la cannelure : piédroit de gauche à l'ombre
    t = PALE * g[..., None]
    for k, z in enumerate(np.linspace(0, 1, 9)[1:-1]): t[np.abs(f - z) < 0.0022] *= 0.74
    tamb = 1 + 0.05 * c.r.randn(9); t = t * tamb[np.clip((f * 8).astype(int), 0, 8)][..., None]
    coul = 1 - 0.34 * np.clip(c.r.rand(20)[np.clip(n, 0, 19)] * 1.5 - 0.3, 0, 1) * np.clip((f - 0.45) / 0.55, 0, 1) ** 1.3 - 0.1 * np.clip((0.1 - f) / 0.1, 0, 1)
    im = (t * coul[..., None]); im *= (1 + (np.asarray(Image.fromarray(c.r.rand(14, 10).astype(np.float32)).resize((c.l, c.h), Image.BICUBIC), float) - 0.5) * 0.16)[..., None]
    return Image.fromarray(np.clip(im + c.r.randn(c.h, c.l, 1) * 2, 0, 255).astype(np.uint8)).resize((c.l // SUR, c.h // SUR), Image.LANCZOS)


def chapiteau():
    """Moitié du tour d'une corbeille corinthienne : deux rangs de feuilles retombantes, tigettes, volutes, rosace, tailloir."""
    c = Champ('chapiteau', 9); W, HT = c.l, c.h; c.z[:] = 2
    def feuille(x, z0, z1, w, base):
        h = z1 - z0
        for k in range(-3, 4):                                                   # lobes : digitations de part et d'autre de la côte
            for j in range(5):
                f = j / 5; e = w * (0.5 - 0.17 * f) * k / 3; c.boudin((x + e * 0.55, z0 + h * f * 0.8), (x + e * 1.12, z0 + h * (f * 0.8 + 0.2)), w * 0.1, w * 0.055, base + (3 - abs(k)) * 2)
        c.boudin((x, z0), (x, z1 - h * 0.12), w * 0.09, w * 0.07, base + 8); c.boudin((x - w * 0.24, z1 - h * 0.12), (x + w * 0.24, z1 - h * 0.12), w * 0.085, w * 0.085, base + 12); c.boule(x, z1 - h * 0.14, w * 0.12, base + 13, w * 0.15)
    n = 4; p = W / n
    for i in range(n + 1): feuille(i * p, 0, HT * 0.6, p * 0.95, 4)
    for i in range(n): feuille((i + 0.5) * p, 0, HT * 0.36, p * 0.98, 14)
    for i in range(3):                                                           # deux faces : volutes aux angles (0, 1/2, 1), rosace au milieu
        for s in (-1, 1):
            x0 = i * W / 2 + s * p * 0.3
            for k in range(26):
                a = k * 0.42; rr = p * 0.27 * (1 - k / 30); c.boule(x0 + math.cos(a) * rr * -s, HT * 0.76 + math.sin(a) * rr, p * 0.055, 16)
            c.boudin((x0 + s * p * 0.2, HT * 0.7), (x0 + s * p * 0.62, HT * 0.42), p * 0.07, p * 0.05, 9)
    for i in range(2):
        for k in range(5): c.boule((i + 0.5) * W / 2 + math.cos(k * 1.257) * p * 0.12, HT * 0.9 + math.sin(k * 1.257) * p * 0.12, p * 0.1, 14)
    c.bloc(0, HT * 0.94, W, HT, 12)
    return c.rendre(clair=PALE * 0.98, creux=np.array([60, 52, 44.0]), suie=0.35, ao=(6, 18))


def _appareil(c, assise, bloc, joint=3.0, relief=6):
    y = 0
    while y < c.h:
        x = -c.r.rand() * bloc
        while x < c.l:
            w = bloc * (0.75 + 0.5 * c.r.rand()); c.poser(x + joint, y + joint, x + w, y + assise, relief + 0.8 * c.r.rand()); x += w
        y += assise


def socle():
    """13,7 × 4,4 m du podium : grands blocs, plinthe et cimaise moulurées, suie et coulures sous la cimaise."""
    c = Champ('socle', 10); m = c.h / 4.4; _appareil(c, 0.62 * m, 1.7 * m, 1.2, 3); c.bloc(0, 0, c.l, 0.55 * m, 9); c.bloc(0, 0.55 * m, c.l, 0.75 * m, 7); c.bloc(0, 3.95 * m, c.l, 4.4 * m, 12); c.bloc(0, 3.8 * m, c.l, 3.95 * m, 8)
    f = c.Y / c.h; t = PALE * (1 - 0.22 * np.clip((0.22 - f) / 0.22, 0, 1))[..., None]
    for _ in range(26):                                   # T282 : coulures larges et légères (étroites et fortes, elles bavaient de près)
        x, w, ln = c.r.rand() * c.l, 8 + 22 * c.r.rand(), 0.3 + 0.6 * c.r.rand(); b = (np.abs(c.X - x) < w) & (f < 0.86) & (f > 0.86 - ln)
        t[b] *= (1 - 0.14 * np.clip((f[b] - 0.86 + ln) / ln, 0, 1))[..., None]
    return c.rendre(teinte=t, suie=0.35, ao=(6, 14))


def niche():
    """Travée de flanc de la cella (5,72 × 19,8 m) : appareil, niche en cul-de-four et sa statue drapée sur un socle, haut du mur noirci."""
    c = Champ('niche', 11); mx, mz = c.l / 5.72, c.h / 19.8; _appareil(c, 0.9 * mz, 1.6 * mx, 1.0, 2); x = c.l / 2
    c.poser(x - 1.55 * mx, 4.0 * mz, x + 1.55 * mx, 11.2 * mz, 9); c.poser(x - 1.15 * mx, 4.4 * mz, x + 1.15 * mx, 9.6 * mz, 0.0)
    a = ((c.X - x) / (1.15 * mx)) ** 2 + ((c.Y - 9.6 * mz) / (1.15 * mz)) ** 2 < 1; c.z[a & (c.Y >= 9.6 * mz)] = 0
    trou = c.z < 0.5; c.bloc(x - 1.75 * mx, 11.2 * mz, x + 1.75 * mx, 11.7 * mz, 14); c.bloc(x - 0.6 * mx, 4.4 * mz, x + 0.6 * mx, 5.5 * mz, 7)
    e = Champ('niche', 12); e.figure(x, 5.5 * mz, 4.3 * mz, 1, 'debout', 6); c.z = np.maximum(c.z, e.z)
    t = PALE * 0.86 * np.ones((c.h, c.l, 1)); t = np.where((trou & (e.z < 0.5))[..., None], np.array([74, 66, 56.0]), t); f = c.Y / c.h; t = t * (1 - 0.5 * np.clip((f - 0.62) / 0.38, 0, 1))[..., None]
    return c.rendre(teinte=t, suie=0.3, ao=(6, 16))


def mur():
    """Fond du porche : appareil au jour rare, de plus en plus noir vers le plafond."""
    c = Champ('mur', 13); mx, mz = c.l / 5.27, c.h / 19.8; _appareil(c, 0.9 * mz, 1.6 * mx, 1.0, 2); f = c.Y / c.h
    return c.rendre(teinte=PALE * (0.46 - 0.26 * f)[..., None], suie=0.3, ao=(6,))


def porche():
    """Fond du porche (T282) : presque noir derrière les colonnes claires. Les faces à l'ombre sont multipliées par le renvoi chaud du
    matériau (2,3 ; 1,95 ; 1,6) : la teinte le compense, sinon ce fond sortait gris moyen et roux."""
    c = Champ('porche', 13); mx, mz = c.l / 5.27, c.h / 19.8; _appareil(c, 0.9 * mz, 1.6 * mx, 1.0, 2); f = c.Y / c.h
    return c.rendre(teinte=PALE * np.array([0.7, 0.82, 1.0]) * (0.17 - 0.1 * f)[..., None], suie=0.3, ao=(6,))


def porte():
    """Porte de bronze (6,6 × 12 m avec son chambranle) : deux vantaux de quatre caissons à petites scènes neutres, clous, imposte."""
    c = Champ('porte', 14); mx, mz = c.l / 6.6, c.h / 12.0; x = c.l / 2; c.bloc(0, 0, c.l, c.h, 12); c.bloc(0, 11.3 * mz, c.l, c.h, 18); c.poser(0.8 * mx, 0, c.l - 0.8 * mx, 10.5 * mz, 2)
    b = (c.X > 0.8 * mx) & (c.X < c.l - 0.8 * mx) & (c.Y < 10.5 * mz)
    for s in (-1, 1):
        for k in range(4):
            xa, xb = sorted((x + s * 0.18 * mx, x + s * 2.35 * mx)); za, zb = (0.35 + k * 2.5) * mz, (2.6 + k * 2.5) * mz
            c.poser(xa, za, xb, zb, 7); c.poser(xa + 6, za + 6, xb - 6, zb - 6, 3)
            for q in range(3): c.figure(xa + (xb - xa) * (0.25 + 0.25 * q), za + 8, (zb - za) * (0.6 + 0.12 * c.r.rand()), 1 if q else -1, 'debout', 3)
    c.poser(x - 2, 0, x + 2, 10.5 * mz, -3); t = np.where(b[..., None], np.array([74, 84, 70.0]), PALE * 0.62)
    return c.rendre(teinte=t, creux=np.array([16, 18, 16.0]), suie=0.2, ao=(5, 14))


def caisson():
    c = Champ('caisson', 15); c.bloc(0, 0, c.l, c.h, 10)
    for i in range(2):
        a = i * c.l / 2; c.poser(a + 14, 14, a + c.l / 2 - 14, c.h - 14, 5); c.poser(a + 26, 26, a + c.l / 2 - 26, c.h - 26, 0); c.boule(a + c.l / 4, c.h / 2, 16, 0)
    return c.rendre(clair=PALE * 0.6, suie=0.2)


def pierre():
    c = Champ('pierre', 16); return c.rendre(clair=PALE, suie=0.28, force=0.2)


def marche():
    """Dalles et contremarches usées : joints tous les mètres, bord clair, taches de pluie."""
    c = Champ('marche', 17); _appareil(c, c.h, c.l / 4, 1.0, 2); return c.rendre(clair=PALE * np.array([1.0, 0.985, 0.96]), suie=0.5, ao=(4,))


def atlas_eglise():
    im = Image.new('RGB', (L, H))
    for n, f in (('fronton', fronton), ('frise', frise), ('guirlande', guirlande), ('fut', fut), ('chapiteau', chapiteau), ('socle', socle), ('niche', niche), ('porte', porte), ('mur', mur), ('porche', porche), ('caisson', caisson), ('pierre', pierre), ('marche', marche)):
        im.paste(f(), ZONES[n][:2])
    return np.ascontiguousarray(np.asarray(im)[::-1])
