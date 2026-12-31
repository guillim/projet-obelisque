"""Atlas du palais côté cour Napoléon (T497, étape 2) : notre dessin d'après les photos (docs/details-louvre.md), aucun pixel de photo. Chaque morceau est un
champ de hauteur en mètres, éclairé d'en haut à gauche et noirci dans ses creux (`atlas_carree.Champ`, mêmes figures, guirlandes et rinceaux), parce que la
moitié des fronts n'a que la lumière du ciel. `PIECES` : largeur et hauteur vraies, pixels par mètre ; les travées gardent 5 m de large, `palais_louvre` les découpe."""
import math

import numpy as np
from PIL import Image

import atlas_carree as AC
from zones_outils import Toile, webp

L, H, SUR = 2048, 1280, AC.SUR
PIECES = dict(arc=(5, 7.6, 84), etage=(5, 12, 78), etage_pav=(5, 12, 74), etage_nu=(5, 12, 50), pavillon=(5, 7.6, 72), cote=(5, 7.6, 60), rez=(5, 7.6, 52), galerie=(5, 7.6, 34), haut=(5, 4.6, 74), lucarne=(5, 5, 72),
              fronton=(8.5, 3.4, 64), corniche=(5, 0.8, 84), socle=(5, 1.0, 80), nu=(5, 5, 48), colonne=(1.1, 6.2, 84), intrados=(1.0, 1.0, 96), cariatide=(1.5, 4.4, 84), ardoise=(5, 4, 34), plomb=(2.3, 2.4, 40), souche=(2.3, 3.8, 56),
              crete=(3, 1.2, 60), groupe=(3.0, 2.4, 76), verriere=(2, 2, 40), dehors=(5, 5, 34), sombre=(0.8, 1.0, 24))
PIERRE, CLAIR, OCRE = np.array([238, 223, 194.0]), np.array([250, 239, 215.0]), np.array([232, 206, 163.0])
VERRE, BOIS, ARDOISE, PLOMB = np.array([70, 74, 78.0]), np.array([186, 176, 156.0]), np.array([92, 96, 104.0]), np.array([138, 146, 152.0])
R_ARC, Z_ARC = 1.62, 4.2                                                     # arcade : demi-largeur, naissance


def ranger():
    """Étagères, à la plus grande échelle qui tient ; un morceau se loge aussi au-dessus d'un voisin plus bas que l'étagère."""
    for k in range(90):
        e = 1.25 * 0.985 ** k; T = {n: (round(l * p * e / 4) * 4, round(h * p * e / 4) * 4) for n, (l, h, p) in PIECES.items()}; trous, bas, Z = [], 0, {}
        for n in sorted(T, key=lambda n: (-T[n][1], -T[n][0])):
            l, h = T[n]; t = min((t for t in trous if t[2] >= l and t[3] >= h), key=lambda t: (t[3] - h, t[2] - l), default=None)
            if t is None:
                if bas + h > H: break
                t = [0, bas, L, h]; trous.append(t); bas += h
            trous.remove(t); x, y, w, q = t; Z[n] = (x, y, l, h); trous += [[x + l, y, w - l, q], [x, y + h, l, q - h]]
        if len(Z) == len(T): return Z, e
    raise SystemExit('atlas du Louvre : les morceaux ne tiennent pas')


ZONES, ECHELLE = ranger()
# B1056 : l'intérieur du passage de l'Horloge, cuit depuis `carree` (passage_horloge.py) dans les vides : aucun autre morceau ne bouge
CUIT = dict(passage=(1412, 956, 632, 216), voute=(1412, 1184, 632, 64), cour=(1464, 516, 296, 164), pave=(1464, 688, 16, 16)); ZONES.update(CUIT)


def uv(nom, a, b):
    x, y, l, h = ZONES[nom]; return (x + 1 + a * (l - 2)) / L, 1 - (y + h - 1 - b * (h - 2)) / H


class Champ(AC.Champ):
    def __init__(self, nom, graine, teinte=PIERRE):
        l, h, _ = PIECES[nom]; _, _, w, k = ZONES[nom]; self.nom = nom; self.l, self.h = w * SUR, k * SUR; self.r = np.random.RandomState(graine); self.mx, self.mz = self.l / l, self.h / h; self.L, self.HT = l, h
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l)); self.x, self.y = self.X / self.mx, self.Y / self.mz
        self.t = np.ones((self.h, self.l, 1)) * np.asarray(teinte, float); self.v = np.zeros((self.h, self.l), bool); self.q = np.ones((self.h, self.l))

    def mur(self, h=0.48, bloc=1.15, joint=1.3, blond=0.22):
        """Pierre de taille : quelques blocs plus blonds, comme sur les murs lavés de la cour."""
        self.assises(h, bloc, joint, 1.4, 0.035); g = np.random.RandomState(3).rand(64, 64); i, j = (self.x / bloc + 0.5 * ((self.y / h).astype(int) % 2)).astype(int) % 64, (self.y / h).astype(int) % 64
        k = np.clip(g[j, i] * 2 - 1.1, 0, 1)[..., None] * blond / 0.9; self.t = self.t * (1 - k) + OCRE * k * self.t.mean() / OCRE.mean()

    def tete(self, x, y, r, z=6):
        """Mascaron : visage, chevelure en mèches, barbe."""
        self.bosse(x, y + r * 0.35, r * 1.12, r * 1.0, z * 0.7); [self.cable([(x + s * r * 0.75, y + r * 0.7), (x + s * r * 1.15, y - r * 0.1), (x + s * r * 0.85, y - r * 1.0)], r * 0.28, z * 0.4) for s in (-1, 1)]; self.bosse(x, y, r * 0.72, r, z, z * 0.6)
        self.bosse(x, y - r * 0.05, r * 0.13, r * 0.3, z * 0.5, z * 1.5); [self.met(np.hypot((self.x - x - s * r * 0.3) / (r * 0.18), (self.y - y - r * 0.18) / (r * 0.11)) < 1, z * 0.7) for s in (-1, 1)]; self.met(np.hypot((self.x - x) / (r * 0.26), (self.y - y + r * 0.45) / (r * 0.07)) < 1, z * 0.8)

    def acanthe(self, x, y, r, a, z=4.0):
        """Palmette de feuilles autour de l'angle `a`."""
        for q in range(-2, 3): b = a + q * 0.42; k = r * (1 - 0.13 * abs(q)); self.boudin((x * self.mx, y * self.mz), ((x + k * math.cos(b)) * self.mx, (y + k * math.sin(b)) * self.mz), r * 0.10 * self.mz, r * 0.17 * self.mz, z - abs(q) * 0.6)

    def ecoincon(self, x, y, r, s):
        """Coin d'arcade : rosace, rinceau et palmes."""
        self.rinceau(x, y, r, s, 3.5, 1.4); self.acanthe(x + s * r * 0.9, y + r * 0.5, r * 0.9, math.pi / 2 - s * 0.5); self.acanthe(x - s * r * 0.5, y - r * 0.9, r * 0.9, -math.pi / 2 + s * 0.25)

    def consoles(self, m, w, y, h=0.6):
        for s in (-1, 1): x = m + s * w; self.pan(x - 0.12, y - h, x + 0.12, y, 5, CLAIR); self.bosse(x, y - 0.16, 0.12, 0.16, 8, 4); self.bosse(x, y - h + 0.08, 0.09, 0.1, 6, 4)

    def croisee(self, x0, y0, x1, y1, cols=2, rangs=4, m=None, clair=1.0):
        """Vitres au reflet inégal, plus clair vers le haut, dormant et petits-bois blonds, creux de 8 px."""
        q = (self.x > x0) & (self.x < x1) & (self.y > y0) & (self.y < y1) if m is None else m; l, h = (x1 - x0) / cols, (y1 - y0) / rangs; u, w = (self.x - x0) / l, (self.y - y0) / h; i, j = np.clip(u.astype(int), 0, 15), np.clip(w.astype(int), 0, 31)
        self.met(q, -7, VERRE); self.t[q] *= ((0.7 + 0.55 * self.r.rand(32, 16)[j, i]) * (0.8 + 0.5 * np.clip((self.y - y0) / (y1 - y0), 0, 1)) * clair)[q][:, None]; self.v |= q
        b = q & ((np.abs((u + 0.5) % 1 - 0.5) * l < 0.026) | (np.abs((w + 0.5) % 1 - 0.5) * h < 0.024) | (np.abs(self.x - (x0 + x1) / 2) < 0.055) | (self.x < x0 + 0.08) | (self.x > x1 - 0.08) | (self.y < y0 + 0.1)); self.met(b, -4, BOIS); self.v &= ~b

    def cintre(self, cx, w, y0, ys, cols, rangs):
        """Baie cintrée vitrée à éventail."""
        a = self.arche(cx, w, y0, ys); self.croisee(cx - w, y0, cx + w, ys, cols, rangs, a & (self.y < ys)); e = a & (self.y >= ys); r = self.dist(cx, ys); t = np.arctan2(self.y - ys, self.x - cx); self.met(e, -7, VERRE * 1.15); self.v |= e
        b = e & ((np.abs((t / math.pi * 6 + 0.5) % 1 - 0.5) * math.pi / 6 * r < 0.03) | (np.abs(r - w * 0.45) < 0.03) | (r > w - 0.09) | (self.y < ys + 0.09)); self.met(b, -4, BOIS); self.v &= ~b

    def fin(self, **k): return super().fin(**{'ao': (5, 12, 26), 'suie': 0.10, 'force': 1.35, **k})


def arc():
    """Arcade de la galerie : claveaux, clef à mascaron, écoinçons de feuillage, frise de rinceaux. Les colonnes cannelées sont en volume."""
    c = Champ('arc', 1); c.mur(0.46, 1.2, blond=0.12); r = c.dist(2.5, Z_ARC); a = np.arctan2(c.y - Z_ARC, c.x - 2.5); h = c.y >= Z_ARC; c.pan(0, 0, 5, 0.86, 5, PIERRE * 0.93); c.pan(0, 0.78, 5, 0.9, 8, CLAIR)
    for s in (-1, 1): c.ecoincon(2.5 + s * 1.98, 6.0, 0.42, s); c.rinceau(2.5 + s * 1.25, 6.46, 0.2, -s, 3)
    for ra, rb, z in ((R_ARC, 1.68, 9), (1.68, 1.98, 5), (1.98, 2.1, 9), (2.1, 2.16, 4)): c.met(h & (r >= ra) & (r < rb), z, CLAIR)
    c.met(h & (r > 1.68) & (r < 1.98) & (np.abs((a / math.pi * 15) % 1 - 0.5) > 0.485), 3.6)
    for k in range(1, 15): t = math.pi * (k + 0.0) / 15; c.bosse(2.5 + 1.83 * math.cos(t), Z_ARC + 1.83 * math.sin(t), 0.055, 0.055, 4, 5)
    c.met((np.abs(np.abs(c.x - 2.5) - 1.9) < 0.3) & (c.y > 3.86) & (c.y < 4.2), 6, CLAIR); c.met((np.abs(np.abs(c.x - 2.5) - 1.9) < 0.36) & (c.y > 4.08) & (c.y < 4.2), 11, CLAIR)
    # pilastre creusé de tables au piédroit
    for s in (-1, 1): c.cadre(2.5 + s * 1.9 - 0.12, 1.15, 2.5 + s * 1.9 + 0.12, 3.6, 0.05, 3); c.guirlande((2.5 + s * 1.9, 3.4), (2.5 + s * 1.9, 1.5), 0, 0.07, 2)
    c.met((np.abs(c.x - 2.5) < 0.3 + (c.y - 5.75) * 0.1) & (c.y > 5.7) & (c.y < 6.72), 9, CLAIR); c.tete(2.5, 6.2, 0.21, 7); c.acanthe(2.5, 5.95, 0.22, -math.pi / 2, 10)
    c.moulures(((6.72, 6.82, 8), (6.82, 6.92, 12))); c.t[(c.y > 6.92) & (c.y < 7.5)] *= 0.9
    for i in range(6): c.rinceau(0.42 + 0.83 * i, 7.2, 0.22, 1 if i % 2 else -1, 2.5)
    c.moulures(((7.5, 7.6, 9),)); c.met((np.abs(c.x - 2.5) < R_ARC) & (c.y < Z_ARC) | (r < R_ARC) & h, -12, PIERRE * 0.35); c.usure(0.08); c.coulures(6.7, 8, 0.12); c.t *= (0.8 + 0.2 * np.clip(c.y / 0.9, 0, 1))[..., None]; return c.fin()


def galerie():
    """Fond de la galerie : haute baie à petits carreaux, arc, voûte d'arêtes, tout à l'ombre chaude."""
    c = Champ('galerie', 2, PIERRE * 0.66); c.mur(0.5, 1.2); a = c.arche(2.5, 1.35, 0, 4.0); c.met(a, 4, PIERRE * 0.74); c.cintre(2.5, 1.12, 0.3, 4.0, 4, 6); c.t[c.v] *= 0.75; c.pan(0, 5.45, 5, 5.7, 8, PIERRE * 0.72); c.pan(0, 5.7, 5, 7.6, 0, PIERRE * 0.42); c.bosse(2.5, 6.5, 0.5, 0.5, 5)
    c.pan(0, 0, 0.3, 5.45, 5); c.pan(4.7, 0, 5, 5.45, 5); return c.fin()


def fenetre(c, m, w, y0, y1, fleche=0.0):
    """Chambranle à crossettes autour d'une croisée ; `fleche` : linteau en arc surbaissé."""
    c.pan(m - w - 0.3, y0, m + w + 0.3, y1 + 0.3, 4, CLAIR); c.cadre(m - w, y0, m + w, y1, 0.1, 8, CLAIR); c.cadre(m - w - 0.16, y0, m + w + 0.16, y1 + 0.16, 0.08, 7)


def etage(nom, g, riche):
    """Étage noble (croisée à fronton sur consoles, balustres à l'appui, guirlandes) et attique à baies surbaissées, frise sous la corniche."""
    c = Champ(nom, g); c.mur(0.5, 1.25, 1.1, 0.42); c.pan(0, 0, 5, 0.42, 5, PIERRE * 0.93); c.pan(0, 0.42, 5, 0.52, 8, CLAIR); m, w = 2.5, 0.78; fenetre(c, m, w, 1.5, 5.6)
    c.pan(m - 1.12, 0.52, m + 1.12, 1.36, -2, PIERRE * 0.6); [(c.bosse(m - 0.94 + 0.27 * k, 0.9, 0.085, 0.22, 7), c.pan(m - 0.98 + 0.27 * k, 0.55, m - 0.9 + 0.27 * k, 1.3, 2, CLAIR)) for k in range(8)]; c.pan(m - 1.2, 1.32, m + 1.2, 1.48, 11, CLAIR); [c.pan(m + s * 1.12 - 0.12, 0.5, m + s * 1.12 + 0.12, 1.4, 8, CLAIR) for s in (-1, 1)]
    c.croisee(m - w, 1.5, m + w, 5.6, 2, 5); c.pan(m - w, 4.05, m + w, 4.17, -2, BOIS)
    if riche:
        c.consoles(m, 1.16, 6.06, 0.75); [c.guirlande((m + s * 1.16, 5.3), (m + s * 1.18, 3.9), 0, 0.11, 4) for s in (-1, 1)]; c.pan(m - 0.95, 5.86, m + 0.95, 6.08, 7); c.guirlande((m - 0.8, 5.98), (m + 0.8, 5.98), 0.02, 0.07, 5)
        t = (c.y > 6.2) & (c.y < 6.92 - np.abs(c.x - m) * 0.533); c.met(t, 1, PIERRE * 0.84); c.tete(m, 6.42, 0.15, 6); [c.rinceau(m + s * 0.5, 6.34, 0.12, s, 3) for s in (-1, 1)]; c.met((c.y > 6.2) & (np.abs(c.y - 6.92 + np.abs(c.x - m) * 0.533) < 0.06), 13, CLAIR); c.pan(m - 1.35, 6.08, m + 1.35, 6.2, 13, CLAIR)
    else: c.pan(m - 1.2, 6.05, m + 1.2, 6.25, 10, CLAIR); c.consoles(m, 1.05, 6.05, 0.5)
    c.moulures(((7.1, 7.2, 5), (7.2, 7.34, 11), (7.34, 7.42, 6))); m, w = 2.5, 0.58; fenetre(c, m, w, 8.35, 10.15); c.croisee(m - w, 8.35, m + w, 10.15, 2, 3); c.pan(m - 0.95, 8.16, m + 0.95, 8.32, 10, CLAIR); [c.bosse(m + s * 0.8, 8.05, 0.09, 0.14, 7) for s in (-1, 1)]
    if riche: c.met((np.abs(c.x - m) < 0.16) & (c.y > 10.1) & (c.y < 10.62), 12, CLAIR); c.acanthe(m, 10.2, 0.3, math.pi / 2, 10)
    c.moulures(((10.68, 10.8, 6), (11.28, 12, 3))); c.t[(c.y > 10.8) & (c.y < 11.28)] *= 0.9
    for i in range(5): x = 0.5 + i; (c.guirlande((x - 0.38, 11.18), (x + 0.38, 11.18), 0.2, 0.09, 4), c.bosse(x + 0.5, 11.08, 0.1, 0.16, 7), c.bosse(x - 0.5, 11.08, 0.1, 0.16, 7)) if riche else c.bosse(x, 11.04, 0.12, 0.12, 5)
    c.usure(0.08); c.coulures(7.1, 10, 0.12); c.ombrer(12, 10.9, 0.34); return c.fin()


def etage_pav():
    """Grand étage d'un pavillon : baie cintrée entre deux Renommées, clef à cartouche, attique aux trophées."""
    c = Champ('etage_pav', 5); c.mur(0.5, 1.2); c.pan(0, 0, 5, 0.95, 4, PIERRE * 0.95); [(c.bosse(0.35 + 0.33 * k, 0.45, 0.1, 0.28, 8)) for k in range(14)]; c.pan(0, 0.88, 5, 1.08, 11, CLAIR); r = c.dist(2.5, 4.9); h = c.y >= 4.9; c.r = np.random.RandomState(21)
    for s in (-1, 1): c.gars(2.5 + s * 1.5, 5.55, 1.75, s, 'vole', 3); [c.cable([(2.5 + s * (1.55 + 0.1 * q), 6.3), (2.5 + s * (1.75 + 0.16 * q), 7.05 - 0.2 * q)], 0.09, 2) for q in range(4)]
    for ra, rb, z in ((1.32, 1.4, 11), (1.4, 1.62, 6), (1.62, 1.72, 11)): c.met(h & (r >= ra) & (r < rb), z, CLAIR); c.met(~h & (c.y > 1.08) & (np.abs(c.x - 2.5) >= ra) & (np.abs(c.x - 2.5) < rb), z - 1, CLAIR)
    c.cintre(2.5, 1.32, 1.15, 4.9, 4, 5); c.met((np.abs(c.x - 2.5) < 0.28) & (c.y > 6.1) & (c.y < 7.1), 10, CLAIR); c.bosse(2.5, 6.65, 0.3, 0.36, 8, 8); c.acanthe(2.5, 6.3, 0.3, -math.pi / 2, 10)
    c.moulures(((7.2, 7.32, 6), (7.32, 7.5, 13), (7.5, 7.62, 7))); m, w = 2.5, 0.75; fenetre(c, m, w, 8.5, 10.3); c.croisee(m - w, 8.5, m + w, 10.3, 2, 3); c.r = np.random.RandomState(8)
    for s in (-1, 1): c.gars(m + s * 1.65, 7.85, 2.6, -s, 'assise', 3); c.cable([(m + s * 1.25, 8.0), (m + s * 2.2, 10.3)], 0.05, 3)
    c.moulures(((10.68, 10.8, 6), (11.28, 12, 3))); [c.rinceau(0.42 + 0.83 * i, 11.04, 0.2, 1 if i % 2 else -1, 3) for i in range(6)]; c.usure(0.08); c.coulures(7.2, 10, 0.12); c.ombrer(12, 10.9, 0.32); return c.fin()


def pavillon():
    """Rez-de-chaussée d'un grand pavillon : porte cintrée à deux vantaux et imposte, écoinçons aux Génies."""
    c = Champ('pavillon', 6); c.mur(0.52, 1.2); c.pan(0, 0, 5, 1.0, 5, PIERRE * 0.93); c.pan(0, 0.9, 5, 1.05, 9, CLAIR); r = c.dist(2.5, 4.3); h = c.y >= 4.3; c.r = np.random.RandomState(31)
    for s in (-1, 1): c.gars(2.5 + s * 1.75, 5.35, 1.5, s, 'vole', 3, True)
    for ra, rb, z in ((1.5, 1.6, 11), (1.6, 1.84, 6), (1.84, 1.95, 11)): c.met(h & (r >= ra) & (r < rb), z, CLAIR); c.met(~h & (np.abs(c.x - 2.5) >= ra) & (np.abs(c.x - 2.5) < rb), z - 1, CLAIR)
    c.cintre(2.5, 1.5, 0.0, 4.3, 4, 5); c.pan(1.0, 0, 4.0, 1.3, -3, np.array([96, 74, 52.0])); c.v &= c.z < -5; c.pan(1.0, 3.25, 4.0, 3.5, 3, BOIS); c.met((np.abs(c.x - 2.5) < 0.3) & (c.y > 5.7) & (c.y < 6.75), 10, CLAIR); c.tete(2.5, 6.25, 0.24, 8)
    c.moulures(((6.75, 6.9, 10), (7.5, 7.6, 9))); [c.rinceau(0.42 + 0.83 * i, 7.2, 0.21, 1 if i % 2 else -1, 3) for i in range(6)]; c.usure(0.08); c.coulures(6.7, 8, 0.12); return c.fin()


def cote():
    """Travée étroite d'un pavillon : porte rectangulaire à corniche, œil-de-bœuf dans sa couronne, refends de part et d'autre."""
    c = Champ('cote', 7); c.assises(0.52, 1.6, 3.0, 4, 0.04); c.pan(1.0, 0, 4.0, 6.6, 2, PIERRE); c.pan(0, 0, 5, 0.8, 5, PIERRE * 0.92); c.pan(1.35, 0, 3.65, 3.05, 5, CLAIR); c.pan(1.65, 0, 3.35, 2.75, -9, np.array([84, 66, 48.0])); [c.cadre(1.8 + 0.8 * i, 0.3 + 1.2 * j, 2.4 + 0.8 * i, 1.2 + 1.2 * j, 0.05, -6) for i in (0, 1) for j in (0, 1)]; c.pan(1.2, 3.1, 3.8, 3.28, 12, CLAIR); c.consoles(2.5, 1.12, 3.1, 0.5)
    r = c.dist(2.5, 4.85); c.met(r < 1.05, 8, CLAIR); c.met(r < 0.92, 5); [c.bosse(2.5 + 0.98 * math.cos(k * 0.35), 4.85 + 0.98 * math.sin(k * 0.35), 0.13, 0.13, 6, 6) for k in range(18)]; c.met(r < 0.72, -10, VERRE * 0.8); c.v |= r < 0.72; b = (r < 0.72) & ((np.abs(c.x - 2.5) < 0.035) | (np.abs(c.y - 4.85) < 0.035) | (np.abs(r - 0.36) < 0.03)); c.met(b, -5, BOIS); c.v &= ~b
    [c.guirlande((2.5 + s * 1.1, 5.5), (2.5 + s * 1.15, 4.0), 0, 0.12, 4) for s in (-1, 1)]; c.moulures(((6.75, 6.9, 10), (7.5, 7.6, 9))); [c.rinceau(0.42 + 0.83 * i, 7.2, 0.21, 1 if i % 2 else -1, 3) for i in range(6)]; c.usure(0.08); return c.fin()


def rez():
    """Longues ailes de la place : refends et baie cintrée."""
    c = Champ('rez', 8); c.assises(0.56, 1.6, 3.0, 4, 0.04); c.pan(0, 0, 5, 0.85, 5, PIERRE * 0.92); r = c.dist(2.5, 4.1); h = c.y >= 4.1
    for ra, rb, z in ((1.25, 1.35, 9), (1.35, 1.6, 5)): c.met(h & (r >= ra) & (r < rb), z, CLAIR); c.met(~h & (c.y > 1.15) & (np.abs(c.x - 2.5) >= ra) & (np.abs(c.x - 2.5) < rb), z - 1, CLAIR)
    c.cintre(2.5, 1.25, 1.15, 4.1, 4, 4); c.pan(0.95, 0.95, 4.05, 1.15, 10, CLAIR); c.met((np.abs(c.x - 2.5) < 0.24) & (c.y > 5.25) & (c.y < 6.2), 10, CLAIR); c.bosse(2.5, 5.75, 0.17, 0.25, 7, 8); c.moulures(((6.7, 6.85, 9), (7.45, 7.6, 9))); c.usure(0.08); return c.fin()


def haut():
    """Dernier étage d'un pavillon : baie cintrée, archivolte, enfants au-dessus."""
    c = Champ('haut', 9); c.mur(0.46, 1.1); c.pan(0, 0, 5, 0.5, 5, CLAIR * 0.96); r = c.dist(2.5, 2.7); h = c.y >= 2.7
    for ra, rb, z in ((0.95, 1.03, 10), (1.03, 1.2, 6), (1.2, 1.28, 10)): c.met(h & (r >= ra) & (r < rb), z, CLAIR); c.met(~h & (c.y > 0.6) & (np.abs(c.x - 2.5) >= ra) & (np.abs(c.x - 2.5) < rb), z - 1, CLAIR)
    c.cintre(2.5, 0.95, 0.62, 2.7, 2, 3); c.met((np.abs(c.x - 2.5) < 0.17) & (c.y > 3.6) & (c.y < 4.05), 10, CLAIR); [c.guirlande((2.5 + s * 0.3, 3.95), (2.5 + s * 1.9, 3.95), 0.25, 0.12, 4) for s in (-1, 1)]; [c.guirlande((2.5 + s * 1.95, 3.8), (2.5 + s * 1.95, 0.8), 0, 0.17, 4) for s in (-1, 1)]; c.moulures(((4.1, 4.2, 6), (4.2, 4.6, 3))); c.usure(0.15); return c.fin()


def lucarne():
    """Grande lucarne de pierre d'un pavillon d'angle : baie cintrée entre deux figures, trophées."""
    c = Champ('lucarne', 10); c.mur(0.46, 1.1); r = c.dist(2.5, 2.9); h = c.y >= 2.9; c.r = np.random.RandomState(12)
    for s in (-1, 1): c.gars(2.5 + s * 1.85, 0.35, 3.3, -s, 'debout', 4); c.acanthe(2.5 + s * 1.7, 4.3, 0.6, math.pi / 2 - s * 0.5, 4)
    for ra, rb, z in ((1.03, 1.12, 11), (1.12, 1.28, 6), (1.28, 1.36, 11)): c.met(h & (r >= ra) & (r < rb), z, CLAIR); c.met(~h & (c.y > 0.6) & (np.abs(c.x - 2.5) >= ra) & (np.abs(c.x - 2.5) < rb), z - 1, CLAIR)
    c.cintre(2.5, 1.03, 0.7, 2.9, 2, 3); c.met((np.abs(c.x - 2.5) < 0.3) & (c.y > 3.9) & (c.y < 4.7), 9, CLAIR); c.tete(2.5, 4.35, 0.24, 8); c.moulures(((0, 0.35, 6), (4.75, 4.85, 7), (4.85, 5.0, 13))); c.usure(0.14); return c.fin()


def fronton():
    """Moitié gauche du grand fronton (l'autre en miroir) : figure trônant au milieu, Génies, figures couchées dans l'angle. x = 0 : le milieu."""
    c = Champ('fronton', 11, PIERRE * 0.84); pente = 3.4 / 8.5; c.r = np.random.RandomState(5); c.gars(0.15, 0.1, 3.1, 1, 'assise', 5); c.gars(1.5, 0.1, 2.45, -1, 'debout', 3); c.gars(2.35, 0.1, 2.2, 1, 'debout', 1); c.gars(3.3, 0.08, 1.95, -1, 'genoux', 3, True); c.gars(4.35, 0.08, 1.5, 1, 'assise', 2); c.gars(5.6, 0.06, 1.05, -1, 'couchee', 3, True); c.guirlande((6.5, 0.45), (7.8, 0.18), 0.03, 0.2, 3); [c.acanthe(3.9 + 0.9 * k, 0.15, 0.9 - 0.2 * k, math.pi / 2, 1) for k in range(4)]
    [c.cable([(0.9 + 0.2 * k, 1.7), (1.1 + 0.3 * k, 2.5 - 0.15 * k)], 0.12, 2) for k in range(3)]; c.t[c.z > 2] = CLAIR; c.met(np.abs(c.y - 3.4 + c.x * pente) < 0.1, 6, CLAIR); return c.fin(ao=(5, 12))


def corniche():
    c = Champ('corniche', 12); c.pan(0, 0, 5, 0.34, -6, PIERRE * 0.6); [(c.pan(0.05 + 0.5 * k, 0.04, 0.27 + 0.5 * k, 0.32, 7, CLAIR), c.bosse(0.41 + 0.5 * k, 0.17, 0.08, 0.08, 4)) for k in range(10)]; c.moulures(((0.34, 0.42, 4), (0.42, 0.6, 9), (0.6, 0.8, 13))); [c.bosse(0.25 + 0.5 * k, 0.7, 0.07, 0.07, 6, 13) for k in range(10)]; c.t[c.y > 0.42] = CLAIR; c.usure(0.14); return c.fin()


def socle():
    """Balustrade d'un mètre, dés sculptés tous les 5 m."""
    c = Champ('socle', 13); c.pan(0, 0.16, 5, 0.84, -9, PIERRE * 0.42)
    for k in range(17): x = 0.62 + 0.235 * k; (c.pan(x - 0.03, 0.16, x + 0.03, 0.84, 2, CLAIR), c.bosse(x, 0.38, 0.085, 0.16, 6), c.bosse(x, 0.74, 0.07, 0.06, 6)) if x < 4.45 else None
    c.pan(0, 0, 5, 0.16, 5, CLAIR); c.pan(0, 0.84, 5, 1.0, 9, CLAIR); [(c.pan(a, 0.1, a + 0.5, 0.9, 6, CLAIR), c.rinceau(a + 0.25, 0.5, 0.15, 1, 7)) for a in (0, 4.5)]; c.usure(0.12); return c.fin()


def nu(): c = Champ('nu', 14); c.mur(0.5, 1.25, 1.2, 0.3); c.usure(0.1); return c.fin()


def colonne():
    """Demi-tour d'une colonne : base, fût cannelé, chapiteau corinthien."""
    c = Champ('colonne', 15, CLAIR); u = np.abs((c.x / 1.1 * 9) % 1 - 0.5) * 2; m = (c.y > 0.4) & (c.y < 5.3); c.z = np.where(m, -8 * np.sqrt(np.clip(1 - (u / 0.8) ** 2, 0, 1)), 0); c.t[m & (u < 0.8)] *= 0.84; c.pan(0, 0, 1.1, 0.12, 8); c.pan(0, 0.12, 1.1, 0.24, 11); c.pan(0, 0.24, 1.1, 0.31, 3); c.pan(0, 0.31, 1.1, 0.42, 7); c.pan(0, 5.28, 1.1, 5.36, 9)
    c.t[c.y > 5.36] *= 0.72
    for y, n, h, d in ((5.36, 4, 0.36, 0.0), (5.56, 4, 0.36, 0.5)): [c.acanthe((i + 0.5 + d) * 1.1 / n, y, h, math.pi / 2, 9) for i in range(-1, n + 1)]
    [c.bosse(x, 5.98, 0.13, 0.1, 9, 6) for x in (0.05, 0.55, 1.05)]; c.pan(0, 6.06, 1.1, 6.2, 15, CLAIR); c.t *= (0.82 + 0.18 * np.sin(math.pi * np.clip(c.x / 1.1, 0, 1)))[..., None]; c.usure(0.12); return c.fin()


def intrados():
    """Caisson de l'arcade : rosace dans son cadre."""
    c = Champ('intrados', 16, PIERRE * 0.8); c.cadre(0.16, 0.16, 0.84, 0.84, 0.06, 5); c.pan(0, 0, 1, 0.08, 6); c.pan(0, 0.92, 1, 1, 6); c.met((np.abs(c.x - 0.5) < 0.32) & (np.abs(c.y - 0.5) < 0.32), -6); [c.bosse(0.5 + 0.17 * math.cos(k * 1.047), 0.5 + 0.17 * math.sin(k * 1.047), 0.1, 0.1, 7, -3) for k in range(6)]; c.bosse(0.5, 0.5, 0.09, 0.09, 9, 0); return c.fin()


def cariatide():
    """Figure drapée portant l'entablement, sur le demi-tour d'un pilier rond."""
    c = Champ('cariatide', 17, PIERRE * 0.72); c.r = np.random.RandomState(2); c.pan(0, 0, 1.5, 0.45, 6, CLAIR); c.gars(0.75, 0.45, 3.35, 1, 'debout', 4); c.t[c.z > 2] = CLAIR; c.pan(0.3, 3.85, 1.2, 4.05, 9, CLAIR); c.pan(0, 4.05, 1.5, 4.4, 13, CLAIR); return c.fin()


def souche():
    """Souche de cheminée sculptée : tables, têtes, couronnement."""
    c = Champ('souche', 18); c.mur(0.42, 1.0); c.pan(0, 0, 2.3, 0.3, 8, CLAIR); c.cadre(0.45, 0.6, 1.85, 2.3, 0.1, 8, CLAIR); c.r = np.random.RandomState(6); c.gars(1.15, 0.62, 1.6, 1, 'debout', 2, True); [c.guirlande((1.15 + s * 0.88, 2.5), (1.15 + s * 0.88, 0.5), 0, 0.13, 4) for s in (-1, 1)]; c.pan(0, 2.55, 2.3, 2.75, 11, CLAIR); [c.acanthe(0.3 + 0.42 * k, 2.8, 0.32, math.pi / 2, 5) for k in range(5)]; c.pan(0, 3.2, 2.3, 3.8, 12, CLAIR); c.pan(0, 3.5, 2.3, 3.6, 6); c.usure(0.25); return c.fin()


def ardoise():
    """Rangs d'ardoises décalés, chacune son ton ; un œil-de-bœuf de plomb n'est pas ici mais en volume."""
    c = Champ('ardoise', 19, ARDOISE); j = (c.y / 0.2).astype(int); u = c.x / 0.25 + 0.5 * (j % 2); i = u.astype(int); c.z = 5 * (1 - (c.y / 0.2) % 1); c.t = c.t * (0.8 + 0.4 * np.random.RandomState(9).rand(24, 24)[j % 24, i % 24])[..., None]; c.z[(u % 1) < 0.07] -= 3; c.t *= np.where(np.random.RandomState(4).rand(24, 24)[j % 24, i % 24] > 0.93, 1.25, 1.0)[..., None]; return c.fin(ao=(4,))


def plomb(): c = Champ('plomb', 20, PLOMB); [c.boudin((0.23 * k * c.mx, 0), (0.23 * k * c.mx, 2.4 * c.mz), 3, 3, 0) for k in range(11)]; c.pan(0, 2.1, 2.3, 2.4, 6, PLOMB * 1.12); return c.fin(ao=(4,))


def crete():
    """Crête du dôme : palmettes, volutes et écussons de plomb, sur fond sombre d'ardoise."""
    c = Champ('crete', 21, PLOMB * 0.5); c.moulures(((0, 0.16, 7), (0.16, 0.22, 3))); [(c.acanthe(0.5 + k, 0.25, 0.75, math.pi / 2, 7), c.rinceau(0.18 + k, 0.5, 0.17, 1, 6), c.rinceau(0.82 + k, 0.5, 0.17, -1, 6), c.bosse(0.5 + k, 0.5, 0.15, 0.2, 8, 7)) for k in range(3)]; c.t[c.z > 2] = PLOMB * 0.95; return c.fin()


def groupe():
    """Groupe sculpté des toits et des amortissements : deux figures assises adossées à un écu."""
    c = Champ('groupe', 22, PIERRE * 0.62); c.r = np.random.RandomState(14); [c.gars(1.5 + s * 0.85, 0.05, 1.9, -s, 'assise', 3) for s in (-1, 1)]; d = np.hypot((c.x - 1.5) / 0.42, (c.y - 1.1) / 0.6); c.met(d < 1.1, 9); c.met(d < 0.85, 5); c.acanthe(1.5, 1.6, 0.6, math.pi / 2, 7); c.t[c.z > 2] = CLAIR; return c.fin()


def verriere(): c = Champ('verriere', 23, np.array([112, 128, 142.0])); c.t *= (0.85 + 0.3 * np.random.RandomState(6).rand(8, 8)[(c.y / 0.5).astype(int) % 8, (c.x / 0.5).astype(int) % 8])[..., None]; c.v[:] = True; b = (np.abs((c.x / 0.5 + 0.5) % 1 - 0.5) * 0.5 < 0.03) | (np.abs((c.y / 1.0 + 0.5) % 1 - 0.5) < 0.03); c.met(b, 5, np.array([64, 70, 76.0])); c.v &= ~b; return c.fin()


def dehors():
    """Vu au bout d'un passage : ciel pâle, immeubles clairs, arbres, chaussée ensoleillée."""
    c = Champ('dehors', 24, np.array([188, 208, 230.0])); c.pan(0, 0, 5, 3.6, 0, np.array([208, 198, 176.0])); c.pan(0, 3.4, 5, 3.85, 0, np.array([116, 124, 138.0]))
    [c.pan(0.15 + 0.55 * i, 1.35 + 0.72 * j, 0.42 + 0.55 * i, 1.85 + 0.72 * j, -3, np.array([112, 114, 116.0])) for i in range(9) for j in range(3)]; c.pan(0, 0, 5, 0.75, 0, np.array([168, 162, 150.0])); r = np.random.RandomState(5)
    for _ in range(150): x, y, q = 5 * r.rand(), 0.95 + 0.9 * r.rand(), 0.09 + 0.08 * r.rand(); c.met(np.hypot(c.x - x, c.y - y) < q, 3 * r.rand(), np.array([(84, 104, 54), (104, 124, 68), (66, 84, 46)][r.randint(3)], float))
    return c.fin(ao=(4,))


def sombre(): c = Champ('sombre', 25, np.array([58, 53, 45.0])); return c.fin()


FAB = dict(arc=arc, galerie=galerie, etage=lambda: etage('etage', 3, True), etage_nu=lambda: etage('etage_nu', 4, False), etage_pav=etage_pav, pavillon=pavillon, cote=cote, rez=rez, haut=haut, lucarne=lucarne, fronton=fronton, corniche=corniche, socle=socle, nu=nu, colonne=colonne,
           intrados=intrados, cariatide=cariatide, souche=souche, ardoise=ardoise, plomb=plomb, crete=crete, groupe=groupe, verriere=verriere, dehors=dehors, sombre=sombre)
MATS = dict(ardoise=Toile.MAT, dehors=Toile.MAT, sombre=Toile.MAT, plomb=Toile.ZINC, crete=Toile.ZINC)


def peindre():
    """Image et masque (rugosité, métal), première ligne en haut."""
    a, m = np.full((H, L, 3), 128, np.uint8), np.zeros((H, L, 3), np.uint8); m[:] = Toile.PIERRE
    for n in FAB:
        (x, y, l, h) = ZONES[n]; im, v = FAB[n](); a[y:y + h, x:x + l] = np.asarray(im); f = v[..., None] / 255.0; m[y:y + h, x:x + l] = np.array(MATS.get(n, Toile.PIERRE)) * (1 - f) + np.array((0, 60, 105)) * f
    # le passage, sa voûte et la façade du fond, bords prolongés de 4 points dans le vide (niveaux réduits)
    import passage_horloge as PH
    for n, im in zip(CUIT, PH.cuire(*(CUIT[n][2:] for n in ('passage', 'voute', 'cour'))) + [np.full((16, 16, 3), PH.PAVE, np.uint8)]): x, y, l, h = CUIT[n]; a[y - 4:y + h + 4, x - 4:x + l + 4] = np.pad(im, ((4, 4), (4, 4), (0, 0)), 'edge')
    return a, m


def textures():
    a, m = peindre(); q = (768, 480); m = np.dstack([np.asarray(Image.fromarray(m).resize(q, Image.BOX)), np.full(q[::-1], 255, np.uint8)])
    return [dict(nom='palais', l=L, h=H, c=0, data=webp(np.ascontiguousarray(a[::-1]), 80), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='palais-m', l=q[0], h=q[1], c=4, data=np.ascontiguousarray(m[::-1]).tobytes(), plans=1, rep=0, aniso=1)]


if __name__ == '__main__':
    import sys
    Image.fromarray(peindre()[0]).save(sys.argv[1])
