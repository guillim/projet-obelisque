"""Pierre sculptée de la Colonnade du Louvre (T823, étape 2) : les morceaux d'ordre, de baie et de relief que `atlas_colonnade.py` range dans la feuille du lieu.
Champs de hauteur éclairés d'en haut à gauche (`atlas_carree.Champ`), notre dessin aux proportions relevées sur photo (docs/details-colonnade.md), aucun pixel de
photo. Chaque baie est peinte pleine, son verre compris : percée ou plate, elle se lit."""
import math

import numpy as np

import atlas_carree as AC
import figures_carree as FI
from atlas_monuments import SUR

# largeur et hauteur vraies (m), pixels par mètre
PIECES = {'soub': (6.8, 8.4, 28), 'socle': (10.2, 8.4, 20), 'fond': (6.8, 13.45, 27), 'centre': (7.8, 13.45, 30), 'pave': (5.5, 13.45, 25), 'vit-s': (2.0, 5.5, 26), 'vit-h': (2.1, 5.1, 26), 'vit-g': (4.1, 10.1, 22), 'fut': (2.4, 10.55, 34),
          'pil': (1.1, 12.3, 30), 'chap': (2.4, 1.25, 62), 'ent': (6.8, 4.3, 35), 'balcon': (3.6, 1.1, 34), 'bal': (4.6, 1.1, 38), 'tympan': (21.8, 4.1, 37), 'lunette': (6.0, 3.0, 24), 'porte': (3.0, 5.2, 20)}
# bandes de `ent`, de bas en haut, dépliées : architrave, frise, oves et denticules, dessous à modillons, larmier, doucine, frise à la grecque du bandeau
BANDES = {'archi': (0, 1.05), 'frise': (1.05, 2.0), 'ove': (2.0, 2.35), 'modi': (2.35, 3.15), 'larmier': (3.15, 3.65), 'doucine': (3.65, 3.9), 'grecque': (3.9, 4.3)}
TOUR = math.radians(240)                                                             # part du fût peinte et bâtie : le dos ne se voit jamais
NOIR, BOIS, FER, CIEL = np.array([50, 48, 45.0]), np.array([122, 112, 94.0]), np.array([40, 40, 40.0]), np.array([126, 158, 206.0])


class Champ(AC.Champ):
    def __init__(self, nom, graine, teinte=AC.PIERRE, taille=None):
        l, h, k = taille or PIECES[nom]; self.l, self.h = round(l * k) * SUR, round(h * k) * SUR; self.r = np.random.RandomState(graine); self.mx, self.mz = self.l / l, self.h / h; self.L, self.HT = l, h
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l)); self.x, self.y = self.X / self.mx, self.Y / self.mz
        self.t = np.ones((self.h, self.l, 1)) * np.asarray(teinte, float); self.v = np.zeros((self.h, self.l), bool); self.q = np.ones((self.h, self.l))

    def voile(self, m, k, flou=0.0): self.t *= np.where(m, k, 1.0)[..., None]

    def ombre(self, x0, y0, x1, y1, k, bord=0.25):
        """Ombre de contact aux bords fondus (mètres)."""
        f = np.clip((self.x - x0) / bord + 0.5, 0, 1) * np.clip((x1 - self.x) / bord + 0.5, 0, 1) * np.clip((self.y - y0) / bord + 0.5, 0, 1) * np.clip((y1 - self.y) / bord + 0.5, 0, 1); self.t *= (1 - k * f)[..., None]

    def fronton(self, x, y, l, h, z=9):
        """Corniche et petit fronton triangulaire au-dessus d'une baie, leurs consoles."""
        self.pan(x - l / 2, y, x + l / 2, y + 0.22, z); d = np.abs(self.x - x) / (l / 2); t = y + 0.22 + h * (1 - d); m = (self.y >= y + 0.22) & (self.y < t) & (d < 1); self.met(m, 3); self.met(m & (self.y > t - 0.2), z)
        for s in (-1, 1): self.pan(x + s * (l / 2 - 0.35) - 0.13, y - 0.75, x + s * (l / 2 - 0.35) + 0.13, y, 6)

    def ovale(self, x, y, rx, ry):
        """Médaillon : cadre ovale, chiffre couronné, chute de feuilles de chaque côté."""
        r = np.hypot((self.x - x) / rx, (self.y - y) / ry); self.met((r < 1.18) & (r > 0.98), 7); self.met(r < 0.98, 2); self.met((r < 0.86) & (r > 0.8), 4)
        for a in np.linspace(math.radians(-50), math.radians(230), 23): self.bosse(x + rx * 1.42 * math.cos(a), y + ry * 1.32 * math.sin(a), 0.15, 0.15, 7)
        k = ry * 0.8; self.cable([(x - 0.28 * k, y + 0.45 * k), (x - 0.1 * k, y + 0.45 * k), (x - 0.1 * k, y - 0.45 * k), (x + 0.3 * k, y - 0.45 * k)], 0.05, 4); self.cable([(x + 0.28 * k, y + 0.45 * k), (x + 0.1 * k, y + 0.45 * k), (x + 0.1 * k, y - 0.45 * k), (x - 0.3 * k, y - 0.45 * k)], 0.05, 5)
        [self.bosse(x + 0.13 * i, y + 0.72 * k, 0.07, 0.12, 5, 2) for i in (-2, -1, 0, 1, 2)]; self.guirlande((x - 0.5, y + ry * 1.3), (x + 0.5, y + ry * 1.3), -0.15, 0.13)

    def rendu(self, **k):
        """Image à la clarté du mur nu (un champ plat sort à 0,92) et masque (rien, rugosité, métal), la rangée du bas en premier comme la feuille ; le verre d'une baie à l'ombre renvoie peu."""
        a, v = self.fin(**{'suie': 0.10, 'grain': 1.4, **k}); a = np.clip(np.asarray(a, float) / 0.92, 0, 255).astype(np.uint8); v = v[..., None] / 255.0; m = np.array([0, 235, 0, 255]) * (1 - v) + np.array([0, 70, 110, 255]) * v
        return a[::-1], m.astype(np.uint8)[::-1]


def vitre(c, x0, y0, x1, y1, px, py, arc=False, bois=BOIS, bord=0.05):
    """Verre sombre et ses petits bois ; l'épaisseur du mur assombrit le haut et la gauche."""
    x, r = (x0 + x1) / 2, (x1 - x0) / 2; m = c.arche(x, r, y0, y1 - r) if arc else (c.x >= x0) & (c.x < x1) & (c.y >= y0) & (c.y < y1); c.verre(m, px, py, bord, NOIR, bois); f = np.clip((y1 - c.y) / 1.4, 0.0, 1.0) * np.clip((c.x - x0) / 0.35, 0.0, 1.0); c.t[m] *= (0.42 + 0.58 * f)[m][:, None]; return m


# ------------------------------------------------------------------------------------------------ l'ordre
def rond(c, lueur=0.26):
    """Modelé du demi-tour : la face vers la place est claire, les côtés se noient ; un peu plus de ciel au sud."""
    a = (c.x / c.L - 0.5) * TOUR; c.t *= (0.78 + 0.46 * np.clip(np.cos(a + lueur), 0, 1) ** 0.85)[..., None]


def fut():
    """Fût cannelé, seize cannelures sur le tour peint, rudentées au tiers bas ; base attique au pied."""
    c = Champ('fut', 401); n = 16; u = np.abs((c.x / c.L * n) % 1 - 0.5) * 2; g = np.sqrt(np.clip(1 - (u / 0.8) ** 2, 0, 1)); bas = c.y < 3.7; haut = (c.y > 0.75) & (c.y < 10.3)
    c.z = np.where(haut, np.where(bas, -1.2, -2.2) * g, 0.0); c.t *= np.where(haut, 1 - np.where(bas, 0.05, 0.13) * (u < 0.8), 1.0)[..., None]
    c.moulures(((0, 0.2, 7), (0.2, 0.33, 1), (0.33, 0.48, 6), (0.48, 0.58, 2), (10.3, 10.42, 5))); c.t *= (1 - 0.35 * np.clip((c.y - 9.6) / 0.95, 0, 1))[..., None]; [c.voile(np.abs(c.y - y) < 0.015, 0.72) for y in (2.4, 4.6, 6.7, 8.8)]; c.usure(0.10); rond(c); return c.rendu(ao=(4,))


def feuilles(c, x0, l, y0, h, n):
    """Corbeille corinthienne dans l × h : deux rangs d'acanthes, volutes, rosace, tailloir."""
    c.pan(x0, y0, x0 + l, y0 + h, 0); c.ombre(x0, y0, x0 + l, y0 + h, 0.32, 0.02)
    for b, m, k, d in ((0.02, n, 0.42, 0.0), (0.24, n, 0.42, 0.5)):
        for i in range(-1, m + 1):
            x = x0 + (i + 0.5 + d) * l / m; w = l / m
            for q in range(5):
                a = (q - 2) * 0.36; p = (x + w * 0.46 * math.sin(a), y0 + h * (b + k * math.cos(a * 0.8)))
                if x0 - 0.02 < p[0] < x0 + l + 0.02: c.boudin((x * c.mx, (y0 + h * b) * c.mz), (p[0] * c.mx, p[1] * c.mz), 0.045 * c.mz, 0.03 * c.mz, 5 + 2 * (2 - abs(q - 2)), 0.3)
            if x0 < x < x0 + l: c.bosse(x, y0 + h * (b + k), w * 0.3, h * 0.05, 9, 8)
    for i in range(n + 1): x = x0 + i * l / n; c.bosse(x, y0 + h * 0.78, l / n * 0.33, h * 0.11, 10, 6); c.met(np.hypot(c.x - x, c.y - y0 - h * 0.78) < h * 0.035, 3)
    c.pan(x0, y0 + h * 0.9, x0 + l, y0 + h, 15)


def chap(): c = Champ('chap', 402); feuilles(c, 0, c.L, 0, c.HT, 6); c.usure(0.12); rond(c); return c.rendu(ao=(4, 9))


def pilastre(c, x0, l, y0, h, z=5):
    """Pilastre cannelé et ses base et chapiteau, dans un mur ou seul."""
    c.pan(x0, y0, x0 + l, y0 + h, z); m = (c.x > x0) & (c.x < x0 + l) & (c.y > y0 + 0.65) & (c.y < y0 + h - 1.5); u = np.abs(((c.x - x0) / l * 7) % 1 - 0.5) * 2; g = m & (u < 0.62); c.z[g] -= 2.5; c.t[g] *= 0.86
    c.pan(x0 - 0.08, y0, x0 + l + 0.08, y0 + 0.35, z + 5); c.pan(x0 - 0.04, y0 + 0.42, x0 + l + 0.04, y0 + 0.55, z + 4); feuilles(c, x0, l, y0 + h - 1.3, 1.3, 3)


def pil(): c = Champ('pil', 403); pilastre(c, 0, 1.1, 0, 12.3); c.usure(0.15); return c.rendu(ao=(4, 9))


def ent():
    c = Champ('ent', 404); B = BANDES; c.moulures(((0, 0.27, 0), (0.27, 0.58, 2), (0.58, 0.9, 4), (0.9, 1.05, 8), (1.05, 2.0, 0), (2.0, 2.1, 3))); c.t[(c.y > 0.9) & (c.y < 1.05)] *= 1.05; c.voile((c.y > 1.05) & (c.y < 1.12), 0.7); c.voile(((c.y > 0.24) & (c.y < 0.27)) | ((c.y > 0.55) & (c.y < 0.58)), 0.72)
    for i in range(34): c.pan(0.2 * i + 0.03, 2.1, 0.2 * i + 0.16, 2.35, 5)
    c.voile((c.y > 2.1) & (c.y < 2.35) & (c.z < 3), 0.55); a, b = B['modi']; c.pan(-1, a, 99, b, 0); c.voile((c.y >= a) & (c.y < b), 0.44)
    for i in range(10): x = 0.34 + 0.68 * i; o = (np.abs(c.x - x) < 0.17) & (c.y >= a) & (c.y < b - 0.1); c.met(o, 5, AC.PIERRE * 0.86)
    c.moulures(((3.15, 3.55, 0), (3.55, 3.65, 3), (3.65, 3.72, 2), (3.72, 3.9, 6))); c.t[(c.y >= 3.15) & (c.y < 3.9)] = AC.PIERRE * 1.07; c.voile((c.y > 3.55) & (c.y < 3.58), 0.7); a, b = B['grecque']; c.pan(-1, a, 99, b, 1); c.voile(c.y > a, 0.82)
    for i in range(17):
        x = 0.2 + 0.4 * i
        if i % 2: r = c.dist(x, (a + b) / 2); c.met((r < 0.14) & (r > 0.06), 5); c.met(r < 0.04, 5)
        else: c.cadre(x - 0.1, a + 0.1, x + 0.1, b - 0.13, 0.04, 5)
    c.usure(0.14); return c.rendu(ao=(4, 8))


def bal(nom='bal', vide=CIEL):
    """Balustres en poire ; entre eux, le ciel : on ne les voit jamais que d'en bas ; au balcon, l'ombre de la baie."""
    c = Champ(nom, 405); n = round(c.L / 0.256); p = c.L / n; u = np.abs((c.x / p) % 1 - 0.5) * p; y = c.y / c.HT; w = np.interp(y, (0, 0.1, 0.11, 0.18, 0.34, 0.6, 0.76, 0.84, 0.85, 0.9, 0.91, 1), (0.095, 0.095, 0.05, 0.075, 0.10, 0.055, 0.04, 0.045, 0.075, 0.075, 0.095, 0.095)); m = u < w
    c.met(~m, -6, vide); c.z[m] = (9 * np.sqrt(np.clip(1 - (u / w) ** 2, 0, 1)))[m]; return c.rendu(ao=(4,))


# ------------------------------------------------------------------------------------------------ les travées
def soub():
    """Soubassement lisse : fenêtre cintrée à chambranle, larmier courbe sur consoles, appui saillant."""
    c = Champ('soub', 410, AC.PIERRE * 0.97); x = 3.4; c.assises(0.56, 1.5, 0.6, 0.6, 0.03); c.pan(0, 0, 9, 0.95, 2); c.t[c.y < 0.95] *= 0.93; ys, r = 5.45, 0.95
    e = c.arche(x, r + 0.34, 1.1, ys); c.met(e, 5, AC.PIERRE * 1.03); c.met(c.arche(x, r + 0.1, 1.1, ys), 3); q = np.hypot((c.x - x) / 1.62, (c.y - ys + 0.1) / 1.62); m = (q > 0.90) & (q < 1.0) & (c.y > ys + 0.45); c.met(m, 11, AC.PIERRE * 1.06)
    [(c.pan(x + s * 1.38 - 0.24, ys + 0.4, x + s * 1.38 + 0.24, ys + 0.56, 11), c.pan(x + s * 1.38 - 0.1, ys - 0.15, x + s * 1.38 + 0.1, ys + 0.4, 6)) for s in (-1, 1)]; c.pan(x - 0.17, ys + 0.86, x + 0.17, ys + 1.42, 12); c.ombre(x - 1.5, ys + 0.2, x + 1.5, ys + 0.5, 0.0)
    c.pan(x - 1.5, 0.88, x + 1.5, 1.1, 9); [c.pan(x + s * 1.15 - 0.13, 0.5, x + s * 1.15 + 0.13, 0.88, 6) for s in (-1, 1)]; c.ombre(x - 1.45, 0.45, x + 1.45, 0.86, 0.25)
    vitre(c, x - r, 1.1, x + r, ys + r, 0.38, 0.52, True); c.ombre(-1, 7.7, 9, 9, 0.3, 0.9); c.usure(0.10); c.coulures(8.3, 14, 0.07); return c.rendu(ao=(5, 14))


def socle():
    """Bas de l'avant-corps : porte latérale sous son chambranle, table nue au-dessus."""
    c = Champ('socle', 411, AC.PIERRE * 0.97); x = 5.1; c.assises(0.56, 1.6, 0.6, 0.6, 0.03); c.pan(0, 0, 19, 0.7, 5); c.pan(0, 0.7, 19, 0.85, 2); c.t[c.y < 0.7] *= 0.94; c.pan(x - 1.95, 0, x + 1.95, 5.6, 4); c.pan(x - 1.75, 0, x + 1.75, 5.42, 6); c.pan(x - 1.6, 0, x + 1.6, 5.28, 3)
    c.pan(x - 1.5, 0, x + 1.5, 5.15, -9, NOIR); c.pan(x - 1.95, 6.05, x + 1.95, 7.75, 5); c.pan(x - 1.8, 6.2, x + 1.8, 7.6, 0); c.ombre(-1, 7.75, 19, 9, 0.28, 0.7); c.usure(0.10); c.coulures(8.3, 16, 0.07); return c.rendu(ao=(5, 14))


def baie(c, x):
    """Fenêtre d'étage à fronton, bandeau et médaillon : le motif des galeries, de l'avant-corps et des pavillons."""
    c.pan(x - 1.5, 0, x + 1.5, 5.55, 4, AC.PIERRE * 1.03); c.pan(x - 1.22, 0, x + 1.22, 5.3, 6); c.pan(x - 1.1, 0, x + 1.1, 5.2, 3); vitre(c, x - 1.0, 0.1, x + 1.0, 5.1, 0.5, 0.62); c.ombre(x - 1.6, 5.2, x + 1.6, 5.75, 0.3); c.fronton(x, 5.75, 3.4, 0.75)
    c.pan(x - 9, 7.75, x + 9, 7.95, 4); c.pan(x - 9, 7.95, x + 9, 8.12, 8); c.ombre(x - 9, 7.5, x + 9, 7.78, 0.3); c.ovale(x, 10.35, 0.95, 1.35)


def fond():
    c = Champ('fond', 412); c.assises(0.56, 1.4, 0.6, 0.5, 0.025); baie(c, 3.4)
    for a in (0.3, 5.4): pilastre(c, a, 1.1, 1.15, 12.3, 6); c.pan(a - 0.2, 0, a + 1.3, 1.15, 8)
    [c.ombre(a, 0, a + 0.5, 14, 0.25, 0.3) for a in (1.35, 4.95)]; c.ombre(-1, 11.9, 9, 15, 0.42, 2.6); c.usure(0.08); return c.rendu(ao=(5, 14))


def cheval(c, x, y, t, s, z=3):
    """Cheval cabré vers `s`, `t` m du sabot au garrot."""
    P = lambda p: ((x + s * p[0] * t), (y + p[1] * t)); B = lambda a, b, ra, rb, h, pl=0.0: c.boudin((P(a)[0] * c.mx, P(a)[1] * c.mz), (P(b)[0] * c.mx, P(b)[1] * c.mz), ra * t * c.mz, rb * t * c.mz, h, pl, 0.4)
    B((-0.42, 0.62), (0.16, 0.88), 0.21, 0.20, z); B((-0.42, 0.62), (-0.36, 0.30), 0.17, 0.08, z + 1); B((-0.36, 0.30), (-0.62, 0.06), 0.07, 0.045, z + 1); B((-0.30, 0.60), (-0.10, 0.28), 0.14, 0.07, z + 3); B((-0.10, 0.28), (-0.30, 0.02), 0.06, 0.045, z + 3)
    B((0.18, 0.92), (0.36, 1.28), 0.17, 0.10, z + 2); B((0.36, 1.30), (0.58, 1.14), 0.09, 0.05, z + 3); B((0.10, 1.05), (0.28, 1.38), 0.08, 0.06, z + 5, 0.6); B((0.22, 0.80), (0.52, 0.92), 0.08, 0.05, z + 3); B((0.52, 0.92), (0.56, 0.68), 0.045, 0.035, z + 3)
    B((0.18, 0.72), (0.44, 0.66), 0.08, 0.05, z + 5); B((0.44, 0.66), (0.40, 0.42), 0.045, 0.035, z + 5); B((-0.60, 0.70), (-0.86, 0.46), 0.05, 0.09, z, 0.6); B((-0.86, 0.46), (-0.90, 0.20), 0.09, 0.04, z, 0.6)


def centre():
    """Travée du milieu : arc et ses Renommées, char de la Victoire, table nue, grande guirlande entre deux mufles."""
    c = Champ('centre', 413); x = 3.9; c.assises(0.56, 1.5, 0.6, 0.5, 0.025); r = c.dist(x, 0)
    for s in (-1, 1): FI.figure(c, x + s * 3.0, 1.75, 2.0, FI.VOLE, -s, 2, robe=(((-1.2, 1.75), (-3.0, 1.3), (-4.8, 0.45)), (0.4, 0.62, 0.7), 5), aile=115)
    c.met((r < 3.62) & (r > 3.0), 7, AC.PIERRE * 1.03); c.met((r < 3.5) & (r > 3.36), 4); c.met((r < 3.18) & (r > 3.06), 4); c.met(r < 3.0, -9, NOIR)
    for i in range(5): c.guirlande((0.25 + i * 1.46, 4.0), (1.71 + i * 1.46, 4.0), 0.22, 0.17, 3)
    c.pan(x - 0.95, 4.15, x + 0.95, 4.35, 7); c.bosse(x, 4.95, 0.75, 0.75, 10, 3); c.pan(x - 0.62, 4.35, x + 0.62, 4.9, 9)
    for s in (-1, 1): cheval(c, x + s * 1.75, 4.2, 1.75, s, 2); cheval(c, x + s * 2.45, 4.15, 1.95, s, 6)
    for s in (-1, 1): [c.boudin(((x + s * 0.2) * c.mx, (6.35 + 0.05 * q) * c.mz), ((x + s * (2.35 - 0.24 * q)) * c.mx, (7.0 - 0.17 * q) * c.mz), 0.10 * c.mz, 0.07 * c.mz, 4 + 0.6 * q, 0.4) for q in range(7)]
    FI.figure(c, x, 4.85, 2.35, FI.DEBOUT, 1, 9, robe=FI.JUPE, voiles=[FI.VOILE_DOS]); c.pan(-1, 7.75, 9, 7.95, 4); c.pan(-1, 7.95, 9, 8.12, 8); c.ombre(-1, 7.5, 9, 7.78, 0.3); [c.pan(0.2 * i + 0.04, 7.78, 0.2 * i + 0.15, 7.93, 7) for i in range(40)]
    c.pan(x - 3.2, 9.1, x + 3.2, 11.15, 6); c.pan(x - 3.05, 9.25, x + 3.05, 11.0, 1); c.guirlande((x - 1.95, 12.45), (x + 1.95, 12.45), 0.85, 0.34, 4); [(c.bosse(x + s * 1.95, 12.5, 0.34, 0.4, 11, 4), c.guirlande((x + s * 2.2, 12.5), (x + s * 3.0, 12.7), 0.25, 0.15)) for s in (-1, 1)]; c.bosse(x, 12.5, 0.4, 0.3, 8, 3)
    c.ombre(-1, 12.6, 9, 15, 0.4, 1.4); c.usure(0.08); return c.rendu(ao=(5, 14))


def pave():
    """Milieu d'un pavillon : très haute baie cintrée, mascaron de clef et trophée de feuillages au-dessus."""
    c = Champ('pave', 414); x = 2.75; c.assises(0.56, 1.4, 0.6, 0.5, 0.025); ys = 8.1; c.met(c.arche(x, 2.5, 0, ys), 6, AC.PIERRE * 1.03); c.met(c.arche(x, 2.32, 0, ys), 3); c.met(c.arche(x, 2.18, 0, ys), 7); [c.pan(x + s * 2.35 - 0.24, 7.9, x + s * 2.35 + 0.24, 8.2, 11) for s in (-1, 1)]
    vitre(c, x - 2.0, 0.1, x + 2.0, ys + 2.0, 0.5, 0.62, True); c.bosse(x, 10.35, 0.32, 0.45, 12, 5); c.guirlande((x - 2.2, 11.9), (x - 0.3, 11.5), 0.55, 0.24, 4); c.guirlande((x + 0.3, 11.5), (x + 2.2, 11.9), 0.55, 0.24, 4); FI.figure(c, x, 10.9, 1.9, FI.ASSISE, 1, 5, robe=FI.JUPE, voiles=[FI.VOILE_DOS])
    [c.guirlande((x + s * 2.35, 12.3), (x + s * 2.3, 11.0), 0.0, 0.17, 4) for s in (-1, 1)]; c.ombre(-1, 12.5, 9, 15, 0.4, 1.6); c.usure(0.08); return c.rendu(ao=(5, 14))


def vit(nom, px, py, arc, bois=BOIS):
    l, h, _ = PIECES[nom]; c = Champ(nom, 420 + len(nom) + ord(nom[-1])); c.pan(-1, -1, 99, 99, 0, NOIR * 0.6); vitre(c, 0.04, 0.04, l - 0.04, h - 0.04, px, py, arc, bois, 0.055)
    if nom == 'vit-g':
        r = l / 2; ys = h - r; m = (c.y > ys) & (c.dist(r, ys) < r); c.met(m, -4, NOIR); a = np.arctan2(c.y - ys, c.x - r); q = c.dist(r, ys); b = m & ((np.abs((a / math.pi * 7) % 1 - 0.5) > 0.46) | (np.abs(q - 0.9) < 0.05)); c.met(b, -1.5, bois); c.v &= ~b
    [c.pan(x - 0.05, 0, x + 0.05, h - (l / 2 if arc else 0), 1, bois) for x in ((0.05, l / 2, l - 0.05) if nom != 'vit-g' else (0.05, l * 0.3, l * 0.7, l - 0.05))]; c.pan(0, h * 0.62 if nom != 'vit-g' else h - l / 2 - 0.08, l, (h * 0.62 if nom != 'vit-g' else h - l / 2) + 0.08, 1, bois)
    c.t *= np.clip(0.4 + (h - c.y) / 1.6, 0.4, 1)[..., None]; c.v &= c.y < h - 0.5; return c.rendu(ao=(4,))


def tympan():
    """Fronton de l'avant-corps : le buste du roi sur son piédestal, Minerve et la Muse de l'histoire à ses côtés, la Victoire assise au pied, puis les figures
    debout, assises et couchées qui descendent vers les angles ; guirlandes dans les pointes."""
    c = Champ('tympan', 430); m = 10.9; c.r = np.random.RandomState(12); F = FI.figure; V, A = [FI.VOILE_DOS], (((0.0, 2.9), (0.2, 1.8), (0.25, 0.05)), (0.5, 1.1, 1.2), 7); K = (((-0.8, 1.2), (-2.4, 1.3), (-4.2, 0.2)), (0.35, 0.6, 0.55), 5)
    c.t[:] = AC.PIERRE * 0.86; c.pan(m - 0.62, 0, m + 0.62, 2.55, 5); c.pan(m - 0.75, 2.42, m + 0.75, 2.62, 9); c.bosse(m, 2.85, 0.52, 0.34, 12, 5); c.bosse(m, 3.32, 0.27, 0.36, 15, 6); [c.bosse(m + s * 0.24, 3.18, 0.16, 0.4, 9, 5) for s in (-1, 1)]
    F(c, m, 0.05, 2.45, FI.ASSISE, 1, 9, robe=A, voiles=V); F(c, m - 1.75, 0.3, 2.75, FI.LEVE, 1, 4, nu=True, voiles=[(((-0.2, 3.9), (-0.5, 2.2), (-0.4, 0.2)), (0.6, 0.8, 0.8), 6)]); F(c, m + 1.75, 0.3, 2.85, FI.LEVE, -1, 4, robe=FI.JUPE, voiles=V)
    for x, y, t, J, s, k in ((-2.75, 0.05, 2.5, FI.GENOUX, 1, 1), (2.7, 0.05, 2.5, FI.GENOUX, -1, 0), (-3.55, 0.1, 2.7, FI.DEBOUT, 1, 0), (3.5, 0.1, 2.7, FI.CROISE, -1, 0), (4.5, 0.1, 2.4, FI.LEVE, -1, 1), (-4.45, 0.1, 2.35, FI.CROISE, 1, 1)): F(c, m + x, y, t, J, s, 4, nu=bool(k), homme=bool(k), robe=None if k or J is FI.GENOUX else FI.JUPE, voiles=V, aile=115 if x == -3.55 else None)
    for x, t, s, k in ((-5.45, 2.65, 1, 0), (5.55, 2.6, -1, 0), (6.5, 2.15, -1, 1), (-6.5, 2.15, 1, 1)): F(c, m + x, 0.05, t, FI.ASSISE, s, 4, nu=bool(k), homme=bool(k), robe=None if k else A, voiles=V)
    for s in (-1, 1): F(c, m + s * 7.9, 0.05, 2.35, FI.COUCHE, -s, 4, nu=s < 0, homme=s < 0, robe=None if s < 0 else K); c.guirlande((m + s * 8.9, 0.42), (m + s * 10.3, 0.12), 0.05, 0.17, 3); [c.bosse(m + s * q, 0.25, 0.3, 0.28, 6) for q in (2.2, 5.0, 7.2)]
    c.usure(0.12); return c.rendu(ao=(4, 10))


def lunette():
    """Fond du grand arc : médaillon rond dans une couronne, deux génies, sous l'ombre de la voûte."""
    c = Champ('lunette', 431, AC.PIERRE * 0.72); r = c.dist(3.0, 1.35); c.met((r < 1.15) & (r > 0.9), 8); c.met((r < 0.9), 2); [c.bosse(3.0 + 1.35 * math.cos(a), 1.35 + 1.35 * math.sin(a), 0.14, 0.14, 7) for a in np.linspace(-0.4, 3.54, 18)]; c.bosse(3.0, 1.35, 0.4, 0.55, 8, 2)
    for s in (-1, 1): FI.figure(c, 3.0 + s * 2.0, 0.05, 1.7, FI.ASSISE, -s, 3, robe=FI.JUPE, voiles=[FI.VOILE_DOS])
    c.t *= (1 - 0.35 * np.clip(c.y / 3, 0, 1))[..., None]; return c.rendu(ao=(4, 10))


def porte():
    """Grille de fer d'une porte latérale, pointes dorées, le noir du passage derrière."""
    c = Champ('porte', 432, NOIR * 1.7); c.t *= (0.6 + 0.7 * np.clip(1 - c.y / 5, 0, 1))[..., None]; m = (c.y < 2.75) & (np.abs((c.x / 0.16) % 1 - 0.5) < 0.17); c.met(m, 3, FER * 2.6); [c.pan(0, y, 3, y + 0.07, 4, FER * 2.0) for y in (0.1, 1.2, 2.55)]; c.met((c.y > 2.75) & (c.y < 2.95) & (np.abs((c.x / 0.16) % 1 - 0.5) < 0.2), 4, np.array([170, 136, 66.0])); return c.rendu(ao=(4,))


PEINTRES = {'fut': fut, 'chap': chap, 'pil': pil, 'ent': ent, 'bal': bal, 'balcon': lambda: bal('balcon', NOIR * 1.6), 'soub': soub, 'socle': socle, 'fond': fond, 'centre': centre, 'pave': pave, 'tympan': tympan, 'lunette': lunette, 'porte': porte,
            'vit-s': lambda: vit('vit-s', 0.34, 0.46, True), 'vit-h': lambda: vit('vit-h', 0.52, 0.64, False), 'vit-g': lambda: vit('vit-g', 0.41, 0.62, True)}
