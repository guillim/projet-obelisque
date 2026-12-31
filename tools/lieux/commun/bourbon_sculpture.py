"""La feuille sculptée du portique du palais Bourbon (T783) : notre dessin, aucun pixel de photo. Même procédé que l'église de la Madeleine
(`zones_royale_sculpture.Champ`) : chaque morceau est un champ de hauteur éclairé d'en haut à gauche et noirci dans ses creux, parce que cette
façade tourne le dos au soleil et ne reçoit aucune ombre franche. 512 × 512. Les deux moitiés du fronton sont deux triangles emboîtés, la droite
la tête en bas. Figures génériques : la composition est évoquée (docs/details-bourbon.md), aucune n'est copiée."""
import math, os, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map'))
import zones_royale_sculpture as ZR
from bourbon_atlas import PALAIS
from devanture_pres import webp

T = 512
PIECES = {'fronton-g': (0, 0, 512, 168), 'fronton-d': (0, 0, 512, 168), 'table': (0, 170, 512, 44), 'promethee': (0, 216, 240, 94), 'instruction': (242, 216, 240, 94), 'porte': (0, 312, 104, 200), 'fut': (106, 312, 104, 160),
          'meandre': (106, 474, 104, 38), 'chapiteau': (212, 312, 144, 118), 'frise': (212, 432, 144, 80), 'travee': (358, 312, 66, 200), 'caisson': (426, 312, 86, 86), 'modillon': (426, 400, 86, 44)}
CLAIR, FOND, CREUX = np.array(PALAIS, float) * 1.12, np.array(PALAIS, float) * 0.66, np.array([84, 76, 64.0])
PORTE, OR = (52, 70, 72), (214, 166, 60)
TONS = {'propre': tuple(min(255, v * 1.12) for v in PALAIS), 'pierre': PALAIS, 'sale': tuple(v * 0.84 for v in PALAIS), 'ombre': tuple(v * 0.5 for v in PALAIS)}
FACES, NX, NY, CX, CY = ('dessus', 'face', 'clair', 'sombre', 'dessous'), 484, 216, 5.6, 18


def uv(nom, a, b):
    """Une fraction de la largeur et de la hauteur d'un morceau (b = 0 au pied), un demi-texel en retrait."""
    x, y, l, h = PIECES[nom]; b = 1 - b if nom == 'fronton-d' else b; return ((x + 0.75 + a * (l - 1.5)) / T, 1 - (y + h - 0.75 - b * (h - 1.5)) / T)


def case(mat, face): return ((NX + (FACES.index(face) + 0.5) * CX) / T, 1 - (NY + (list(TONS).index(mat) + 0.5) * CY) / T)


class Champ(ZR.Champ):
    def __init__(self, l, h, graine):
        self.l, self.h, self.r = l * ZR.SUR, h * ZR.SUR, np.random.RandomState(graine); self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l))


def fronton(l=1024, h=162):
    """La France debout devant son trône, la Force et la Justice assises à ses côtés, les groupes drapés qui décroissent, un fleuve couché à chaque angle."""
    c = Champ(l, h, 21); W, H = c.l, c.h; m = W / 2; haut = lambda d: H * (1 - abs(d)); e = H / 10
    for k in range(4): c.bloc(m - (1.9 - 0.25 * k) * e * 1.25, 0, m + (1.9 - 0.25 * k) * e * 1.25, (k + 1) * 0.26 * e, 10 + 5 * k)
    c.bloc(m - 1.35 * e, e, m - 1.05 * e, 5.4 * e, 9); c.bloc(m + 1.05 * e, e, m + 1.35 * e, 5.4 * e, 9)
    for k in range(13): a = math.pi * k / 12; c.boule(m + 1.2 * e * math.cos(a), 5.4 * e + 1.2 * e * math.sin(a), 0.2 * e, 7)
    c.figure(m, 1.04 * e, 7.5 * e, 1, 'debout', 26); c.bloc(m + 0.95 * e, 1.04 * e, m + 1.75 * e, 4.0 * e, 24); c.boudin((m + 0.8 * e, 5.6 * e), (m + 1.3 * e, 4.1 * e), 0.3 * e, 0.2 * e, 34); c.boudin((m - 0.7 * e, 5.9 * e), (m - 1.75 * e, 5.3 * e), 0.3 * e, 0.2 * e, 30)
    #  (distance au centre, genre, part de la hauteur libre, sens, plan)
    G = [(0.115, 'assise', 0.98, 1, 16), (0.19, 'debout', 0.86, 1, 0), (0.235, 'debout', 0.93, 1, 13), (0.3, 'debout', 0.85, -1, 2), (0.345, 'debout', 0.94, 1, 14), (0.41, 'debout', 0.9, 1, 1), (0.455, 'assise', 1.12, 1, 13), (0.525, 'debout', 0.94, 1, 5), (0.585, 'genoux', 1.22, 1, 13), (0.645, 'assise', 1.12, -1, 6),
         (0.7, 'genoux', 1.2, 1, 9), (0.775, 'couchee', 1.95, 1, 9), (0.875, 'couchee', 1.9, -1, 7)]
    for s in (-1, 1):
        for d, genre, part, sens, plan in G:
            x = m + s * d * m * (1 + 0.012 * s); c.figure(x, 2, haut(d) * part, -s * sens, genre, plan)
            if genre == 'debout' and plan > 12: c.boudin((x + s * 0.09 * H, 2), (x + s * 0.1 * H, haut(d) * 0.8), 3, 3, 16)                      # hampe, sceptre
        x = m + s * 0.115 * m; c.boudin((x - s * 0.9 * e, 5.2 * e), (x - s * 0.95 * e, 1.0 * e), 4, 5, 24); c.boudin((m + s * 0.93 * m, 7), (m + s * 0.965 * m, 4), 7, 3, 4)       # urne de l'angle
    im = np.asarray(c.rendre(clair=CLAIR, creux=CREUX, fond=FOND, suie=0.2, ao=(8, 24))); a = np.empty((168, 512, 3), np.uint8); a[:] = np.array(FOND, np.uint8)
    g, d = np.zeros((168, 512, 3), np.uint8), np.zeros((168, 512, 3), np.uint8); g[6:], d[6:] = im[:, :512], im[:, 512:]; g[:6], d[:6] = g[6], d[6]; d = d[::-1]
    y, x = np.mgrid[0:168, 0:512]; return Image.fromarray(np.where(((167 - y) / 168 < (x + 0.5) / 512)[..., None], g, d))


def table():
    """La table de la frise : « ASSEMBLÉE NATIONALE » en lettres dorées, un ourlet d'ombre dessous."""
    c = Champ(512, 44, 22); c.bloc(0, 0, c.l, c.h, 7); c.poser(8, 8, c.l - 8, c.h - 8, 2); im = c.rendre(clair=CLAIR, creux=CREUX, suie=0.25, ao=(4,)).resize((1536, 132), Image.BICUBIC); d = ImageDraw.Draw(im)
    f = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf', 104); mot, ecart = 'ASSEMBLÉE NATIONALE', 12; l = sum(d.textlength(q, f) + ecart for q in mot) - ecart; k = min(1.0, 1440 / l)
    for dx, dy, ton in ((5, 6, (84, 72, 52)), (0, 0, OR), (-1, -2, (244, 206, 112)), (1, 1, OR)):
        x = (1536 - l * k) / 2 + dx
        for q in mot: d.text((x, 101 + dy), q, ton, f, anchor='ls'); x += (d.textlength(q, f) + ecart) * k
    return im.resize((512, 44), Image.LANCZOS)


def relief(sujet, graine):
    """Un grand bas-relief encadré. `promethee` : un homme debout lève une flamme parmi les arts assis et étendus ; `instruction` : une femme casquée assise, des enfants, des muses debout."""
    c = Champ(240, 94, graine); W, H = c.l, c.h; e = H / 10; p = 0.8 * e; m = W / 2
    c.bloc(0, 0, W, 0.62 * e, 26); c.bloc(0, H - 0.62 * e, W, H, 26); c.bloc(0, 0, 0.62 * e, H, 26); c.bloc(W - 0.62 * e, 0, W, H, 26); F = lambda x, t, s, g, b: c.figure(m + x * m, p, t * e, s, g, b)
    if sujet == 'promethee':
        F(0, 7.4, 1, 'debout', 13); c.boudin((m + 0.7 * e, 6.6 * e), (m + 1.9 * e, 8.4 * e), 0.3 * e, 0.2 * e, 24); [c.boule(m + 1.95 * e + dx, 8.7 * e + dy, 0.24 * e, 22) for dx, dy in ((0, 0), (0.1 * e, 0.25 * e), (-0.15 * e, 0.1 * e))]
        for x, t, s, g, b in ((-0.2, 7.6, 1, 'assise', 8), (0.2, 7.4, -1, 'assise', 9), (-0.4, 7.0, 1, 'debout', 5), (0.38, 6.7, -1, 'debout', 3), (-0.56, 7.4, 1, 'genoux', 9), (0.56, 7.8, -1, 'assise', 9), (-0.76, 8.8, 1, 'couchee', 9), (0.78, 8.4, -1, 'couchee', 8), (-0.66, 6.6, 1, 'debout', 0)): F(x, t, s, g, b)
        c.bloc(m + 0.66 * m, p, m + 0.72 * m, 7.2 * e, 3); c.bloc(m + 0.64 * m, 7.0 * e, m + 0.74 * m, 7.5 * e, 6); c.boule(m - 0.87 * m, 4.6 * e, 0.6 * e, 4)
    else:
        F(0, 9.2, 1, 'assise', 12); c.boudin((m - 0.1 * e, 8.7 * e), (m + 0.7 * e, 8.9 * e), 0.36 * e, 0.24 * e, 24); c.boudin((m - 1.6 * e, p), (m - 1.7 * e, 8.6 * e), 0.13 * e, 0.1 * e, 18)
        for x, t, s, g, b in ((-0.17, 4.2, 1, 'debout', 14), (0.2, 4.4, -1, 'debout', 15), (0.29, 3.7, -1, 'debout', 11), (-0.27, 3.6, 1, 'genoux', 12), (-0.4, 7.4, 1, 'debout', 6), (0.43, 7.5, -1, 'debout', 7), (-0.55, 7.1, 1, 'debout', 2), (0.57, 7.0, 1, 'debout', 2), (-0.72, 7.9, 1, 'assise', 8), (0.73, 8.0, -1, 'assise', 8), (0.86, 6.7, -1, 'debout', 1), (-0.86, 6.8, 1, 'debout', 1)): F(x, t, s, g, b)
    return c.rendre(clair=CLAIR, creux=CREUX, fond=FOND * 1.12, suie=0.22, ao=(6, 18))


def _tache(im, k): return Image.fromarray(np.clip(np.asarray(im, float) * k, 0, 255).astype(np.uint8))


def porte():
    """Grande porte à deux vantaux (2,9 × 6,6 m avec son chambranle), corniche sur consoles."""
    c = Champ(104, 200, 25); W, H = c.l, c.h; x, u = W / 2, W / 2.9; v = H / 6.6; j = 0.98 * u; hp = 5.5 * v; c.bloc(0, 0, W, H, 4); c.bloc(x - j - 0.3 * u, 0, x + j + 0.3 * u, hp + 0.3 * v, 12); c.bloc(x - j - 0.12 * u, 0, x + j + 0.12 * u, hp + 0.12 * v, 8)
    c.bloc(0, 6.2 * v, W, H, 26); c.bloc(0.06 * u, 6.0 * v, W - 0.06 * u, 6.2 * v, 16); [c.bloc(x + s * (j + 0.16 * u) - 0.13 * u, 5.5 * v, x + s * (j + 0.16 * u) + 0.13 * u, 6.0 * v, 22) for s in (-1, 1)]; c.poser(x - j, 0, x + j, hp, -14)
    for s in (-1, 1):
        for a, b in ((0.25, 0.95), (1.1, 2.7), (2.85, 4.1), (4.25, 5.3)): xa, xb = sorted((x + s * 0.12 * u, x + s * 0.86 * u)); c.poser(xa, a * v, xb, b * v, -9); c.poser(xa + 5, a * v + 5, xb - 5, b * v - 5, -13)
    c.poser(x - 2, 0, x + 2, hp, -20); b = (np.abs(c.X - x) < j) & (c.Y < hp); return c.rendre(teinte=np.where(b[..., None], np.array(PORTE, float), CLAIR * 0.82), creux=np.array([20, 20, 18.0]), suie=0.15, ao=(5, 14))


def fut():
    """Un demi-tour du fût, de face (u = 0) à derrière (u = 1) : douze cannelures, la lumière qui tourne, les joints de tambour."""
    c = Champ(104, 160, 26); u = (c.X / c.l * 12) % 1; d = np.abs(u - 0.5); f = c.Y / c.h; w = c.X / c.l; trou = d < 0.38
    g = np.where(trou, 0.6 + 0.3 * np.clip((u - 0.12) / 0.7, 0, 1), 1.0); g = np.where((f < 0.02) | (f > 0.985), 0.95, g); t = 1.12 - 0.86 * np.clip(w * 1.15, 0, 1) ** 1.35
    for z in np.linspace(0, 1, 8)[1:-1]: g[np.abs(f - z) < 0.0025] *= 0.84
    g = g * t * (1 - 0.3 * np.clip((f - 0.86) / 0.14, 0, 1)) * (1 - 0.1 * np.clip((0.1 - f) / 0.1, 0, 1)); im = np.array(PALAIS, float) * 1.14 * g[..., None]
    return Image.fromarray(np.clip(im + c.r.randn(c.h, c.l, 1) * 2, 0, 255).astype(np.uint8)).resize((c.l // 2, c.h // 2), Image.LANCZOS)


def chapiteau():
    """Un demi-tour de corbeille corinthienne, d'un angle à l'angle opposé : deux rangs d'acanthes, tigettes, volutes aux angles, fleuron au milieu de chaque face."""
    c = Champ(144, 118, 27); W, H = c.l, c.h; c.z[:] = 2; n = 4; p = W / n
    def feuille(x, z0, z1, w, base):
        h = z1 - z0
        for k in range(-3, 4):
            for j in range(5): f = j / 5; q = w * (0.5 - 0.17 * f) * k / 3; c.boudin((x + q * 0.55, z0 + h * f * 0.8), (x + q * 1.12, z0 + h * (f * 0.8 + 0.2)), w * 0.1, w * 0.055, base + (3 - abs(k)) * 2)
        c.boudin((x, z0), (x, z1 - h * 0.12), w * 0.09, w * 0.07, base + 8); c.boudin((x - w * 0.24, z1 - h * 0.12), (x + w * 0.24, z1 - h * 0.12), w * 0.085, w * 0.085, base + 12); c.boule(x, z1 - h * 0.14, w * 0.12, base + 13, w * 0.15)
    for i in range(n + 1): feuille(i * p, 0, H * 0.62, p * 0.95, 4)
    for i in range(n): feuille((i + 0.5) * p, 0, H * 0.37, p * 0.98, 14)
    for i in range(3):
        for s in (-1, 1):
            x0 = i * W / 2 + s * p * 0.3; [c.boule(x0 - s * math.cos(k * 0.42) * p * 0.3 * (1 - k / 30), H * 0.8 + math.sin(k * 0.42) * p * 0.3 * (1 - k / 30), p * 0.06, 18) for k in range(26)]; c.boudin((x0 + s * p * 0.2, H * 0.72), (x0 + s * p * 0.62, H * 0.44), p * 0.07, p * 0.05, 9)
    for i in range(2): [c.boule((i + 0.5) * W / 2 + math.cos(k * 1.257) * p * 0.13, H * 0.88 + math.sin(k * 1.257) * p * 0.13, p * 0.11, 14) for k in range(5)]
    return c.rendre(clair=CLAIR * 0.95, creux=np.array([50, 44, 36.0]), suie=0.3, ao=(6, 18))


def frise():
    """Un module d'entablement, architrave à trois fasces puis rinceaux autour d'un médaillon à écailles."""
    c = Champ(144, 80, 28); W, H = c.l, c.h
    for a, b, e in ((0, 0.13, 2), (0.13, 0.27, 5), (0.27, 0.43, 8), (0.43, 0.5, 16), (0.5, 0.95, 2), (0.95, 1, 12)): c.bloc(0, a * H, W, b * H, e)
    y, r = 0.73 * H, 0.2 * H; [c.boule(W / 2 + dx * r, y + dy * r, r * 0.36, 7) for dx in (-0.6, 0, 0.6) for dy in (-0.5, 0, 0.5)]; [c.boule(W / 2 + r * math.cos(k * 0.45), y + r * math.sin(k * 0.45), r * 0.17, 8) for k in range(14)]
    for s in (-1, 1):
        for i, x in enumerate((0.24, 0.41)):
            q = 1 if i else -1
            for k in range(30): a = k * 0.36; rr = r * 0.95 * (1 - k / 34); c.boule(W / 2 + s * (x * W + rr * math.cos(a + i)), y + q * rr * math.sin(a + i), r * 0.17, 6)
            c.boudin((W / 2 + s * (x - 0.1) * W, y - q * r * 0.8), (W / 2 + s * x * W, y + q * r * 0.9), r * 0.14, r * 0.24, 5)
    return c.rendre(clair=CLAIR * 0.94, creux=CREUX, suie=0.4, ao=(4, 12))


def travee():
    """Une travée du mur du fond (3,45 × 13,5 m) : soubassement à panneaux, assises, de plus en plus sombre vers le plafond."""
    c = Champ(66, 200, 29); W, H = c.l, c.h; m = H / 13.5; ZR._appareil(c, 0.62 * m, 1.5 * m, 1.0, 1.1); c.bloc(0, 0, W, 1.7 * m, 6); c.bloc(0, 0, W, 0.35 * m, 11); c.bloc(0, 1.55 * m, W, 1.78 * m, 13); c.poser(0.12 * W, 0.55 * m, 0.88 * W, 1.35 * m, 2); f = c.Y / H
    return c.rendre(teinte=CLAIR * (0.86 - 0.34 * f ** 1.3)[..., None], creux=(CREUX + CLAIR) / 2, suie=0.3, ao=(5,))


def meandre():
    """La grecque du mur du fond, à hauteur des chapiteaux."""
    c = Champ(104, 38, 30); W, H = c.l, c.h; p = W / 3; e = p / 9; c.bloc(0, 0, W, 0.1 * H, 9); c.bloc(0, 0.9 * H, W, H, 9); Y = lambda k: H * (0.17 + 0.66 * k / 5)
    for i in range(3):
        q = lambda a, b, u, v: c.bloc(i * p + a * e, Y(u), i * p + b * e, Y(v), 8); q(0, 1, 0, 5); q(0, 7, 4, 5); q(6, 7, 1, 5); q(3, 7, 1, 2); q(3, 4, 1, 3.2); q(7, 9, 0, 1); q(8, 9, 0, 1)
    return c.rendre(clair=CLAIR * 0.72, creux=CREUX, fond=FOND * 0.72, suie=0.25, ao=(4,))


def caisson():
    c = Champ(86, 86, 31); W = c.l; c.bloc(0, 0, W, W, 26)
    for k, z in ((0.1, 19), (0.16, 13), (0.23, 5)): c.poser(k * W, k * W, (1 - k) * W, (1 - k) * W, z)
    for k in range(8): a = k * math.pi / 4; c.boudin((W / 2, W / 2), (W / 2 + 0.17 * W * math.cos(a), W / 2 + 0.17 * W * math.sin(a)), 7, 11, 8)
    c.boule(W / 2, W / 2, 10, 18); return c.rendre(clair=CLAIR * 0.62, creux=CREUX * 0.7, suie=0.2, ao=(6, 14))


def modillon():
    """Deux modillons et leurs caissons sous le larmier, denticules dessous."""
    c = Champ(86, 44, 32); W, H = c.l, c.h; c.bloc(0, 0, W, 0.12 * H, 8); c.bloc(0, 0.86 * H, W, H, 24)
    for k in range(12): c.bloc((k + 0.18) * W / 12, 0.14 * H, (k + 0.78) * W / 12, 0.34 * H, 12)
    for k in range(2): x = (k + 0.5) * W / 2; c.bloc(x - 0.09 * W, 0.44 * H, x + 0.09 * W, 0.86 * H, 20); c.boule(x, 0.5 * H, 0.08 * W, 14); c.boule(k * W / 2, 0.64 * H, 0.05 * W, 0); c.boule((k + 1) * W / 2, 0.64 * H, 0.05 * W, 0)
    return c.rendre(clair=CLAIR * 0.9, creux=CREUX * 0.7, fond=FOND * 0.75, suie=0.3, ao=(5, 12))


def feuille():
    im = Image.new('RGB', (T, T), PALAIS)
    for nom, f in (('fronton-g', fronton), ('table', table), ('promethee', lambda: relief('promethee', 23)), ('instruction', lambda: relief('instruction', 24)), ('porte', porte), ('fut', fut), ('meandre', meandre), ('chapiteau', chapiteau), ('frise', frise), ('travee', travee), ('caisson', caisson), ('modillon', modillon)):
        x, y, l, h = PIECES[nom]; q = f(); im.paste(q.resize((l + 2, h + 2)), (x - 1, y - 1)); im.paste(q, (x, y))                          # un texel de marge : la réduction ne boit pas le voisin
    d = ImageDraw.Draw(im)
    for j, c in enumerate(TONS.values()): [d.rectangle([NX + i * CX, NY + j * CY, NX + (i + 1) * CX - 1, NY + (j + 1) * CY - 1], fill=tuple(int(min(255, v * k)) for v in c)) for i, k in enumerate((1.08, 0.98, 0.9, 0.68, 0.42))]
    return np.asarray(im)


def textures(q=80): return [dict(nom='bourbon-portique', l=T, h=T, c=0, data=webp(np.ascontiguousarray(feuille()[::-1]), q), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='bourbon-portique-m', l=4, h=4, c=4, data=bytes((0, 235, 0, 255)) * 16, rep=0, aniso=1)]


def mats(renvoi): return [dict(nom='z-monument-portique', base='t38-vitres', tex={'map': 'bourbon-portique', 'roughnessMap': 'bourbon-portique-m', 'metalnessMap': 'bourbon-portique-m'}, coul=list(renvoi))]


if __name__ == '__main__': Image.fromarray(feuille()).resize((1536, 1536), Image.LANCZOS).save(sys.argv[1])
