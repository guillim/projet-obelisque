"""Atlas des quais du Louvre (T503) : notre dessin d'après les photos (docs/lieux/louvre.md), aucun pixel de photo. Les morceaux passent par `atlas_rivoli`
(champ de hauteur en mètres, éclairé d'en haut à gauche) ; ceux de l'ordre colossal, des ardoises et des pierres nues sont les siens. Les baies peintes ici tombent
sur les vrais tableaux de `facade_quais` (`BAS`, `HAUT`)."""
import math

import numpy as np

import atlas_rivoli as AR
import rive_gauche as RG
from atlas_rivoli import CLAIR, OCRE, PIERRE, Champ
from zones_outils import Toile

U = 9.6                                                                      # travée double de la Grande Galerie : une croisée, une niche
Z_NOBLE, Z_CORNICHE = 9.2, 17.2                                              # plancher de l'étage noble, dessus de l'entablement
# baies : x0, x1, bas, haut (le bas compté du pied du morceau)
BAS = ((1.72, 3.08, 2.9, 4.55), (6.52, 7.88, 2.9, 4.55))
HAUT = ((1.5, 3.3, 0.75, 5.2), (6.35, 8.05, 0.75, 4.35))
MOUSSE = np.array([118, 122, 92.0])
VERS = {'nu': (3.6, 3.6, 40), 'sombre': (0.8, 1.0, 20)}
MORCEAUX = {'quai': dict(VERS, parapet=(6.0, 1.0, 84), mur=(8.0, 4.4, 92), mur2=(8.0, 4.4, 92), porte_mur=(8.0, 4.4, 60), orangerie=(6.0, 9.0, 40)),
            'galerie': dict(VERS, parapet=(6.0, 1.0, 84), mur=(8.0, 4.4, 56), gbas=(U, Z_NOBLE, 60), ghaut=(U, Z_CORNICHE - Z_NOBLE, 64), tympan=(4.8, 2.0, 62), tympan2=(4.8, 2.0, 62), louvre=(6.0, 17.2, 50), louvre2=(6.0, 2.0, 50), ardoise=(5, 4, 30), porte=(4.0, 6.0, 24),
                            lucarne=(1.7, 2.3, 50), flore=(5.5, 23.8, 40), flore_angle=(1.9, 23.8, 40), lions=(6.4, 9.2, 56), ventaux=(4.2, 6.4, 50), genie=(9.0, 5.0, 40), arche=(4.0, 1.0, 40), dehors=(6, 6, 20), b_devant=(2.0, 0.46, 74), b_couvercle=(2.0, 0.95, 60), **{'b_%s%d' % (n, k): (2.0, h, p) for n, h, p in (('livres', 0.7, 96), ('estampes', 0.95, 86)) for k in (1, 2, 3)})}


def vermicule(c, m, g):
    """Bossages vermiculés : des sillons courts et sinueux, le motif des guichets et du soubassement."""
    r = np.random.RandomState(g); f = np.zeros_like(c.x)
    for k in range(3): a = r.rand() * 6; f += np.sin(c.x * (23 + 7 * k) * math.cos(a) + c.y * (23 + 7 * k) * math.sin(a) + 2.2 * np.sin(c.x * 9 + k) + 2.2 * np.sin(c.y * 11 - k))
    q = m & (np.abs(f) < 0.55); c.z[q] -= 4; c.t[q] *= 0.8


def mur(nom, g, lierre):
    """Mur de la terrasse du Bord de l'Eau : grandes assises inégales, socle taillé, coulures et mousse au pied, une bande de lierre."""
    c = Champ(nom, g, PIERRE * 0.9); c.assises(0.44, 1.35, 1.6, 2.2, 0.05); r = c.r; k = r.rand(64, 64)[(c.y / 0.44).astype(int) % 64, (c.x / 1.35 + 0.5 * ((c.y / 0.44).astype(int) % 2)).astype(int) % 64]; c.t *= (0.86 + 0.26 * k)[..., None]
    c.pan(0, 0, 8, 0.62, 7, PIERRE * 0.82); c.pan(0, 0.62, 8, 0.72, 10, CLAIR * 0.92); c.pan(0, 3.98, 8, 4.12, 6, CLAIR); c.pan(0, 4.12, 8, 4.4, 11, CLAIR); c.usure(0.2); c.coulures(4.0, 26, 0.2); c.coulures(0.7, 12, 0.18)
    for x, w, h in lierre:
        for _ in range(int(900 * w * h)): u = r.rand() ** 1.5; X, Y = x + (r.rand() + r.rand() - 1) * w * (0.35 + 0.9 * u) + 0.25 * math.sin(u * 9 + x), 4.4 - u * h * (0.75 + 0.25 * math.sin(7 * x + 11 * r.rand())); e = 0.022 + 0.034 * r.rand(); o = c.fenetre(X - e, Y - e * 1.1, X + e, Y + e * 1.1); m = ((c.x[o] - X) / e) ** 2 + ((c.y[o] - Y) / (e * 1.1)) ** 2 < 1; c.z[o][m] = 3 + 3 * r.rand(); c.t[o][m] = np.array([74, 86, 50.0]) * (0.62 + 0.6 * r.rand())
    q = np.clip(1 - c.y / 1.1, 0, 1)[..., None] * (0.35 + 0.35 * np.sin(c.x * 2.3 + 1.5 * np.sin(c.x * 5.1)))[..., None].clip(0, 1); c.t = c.t * (1 - q * 0.6) + MOUSSE * q * 0.6 * c.t.mean() / 170; c.t *= (0.84 + 0.16 * np.clip(c.y / 0.5, 0, 1))[..., None]; return c.fin()


def porte_mur():
    """Débouché du jardin sur le quai, sous la terrasse : grand linteau, grille close, le passage sombre et le jour au fond."""
    c = Champ('porte_mur', 71, PIERRE * 0.92); c.assises(0.44, 1.3, 1.5, 2, 0.05); m = 4.0; c.pan(m - 2.7, 0, m + 2.7, 3.55, 7, CLAIR); q = (np.abs(c.x - m) < 2.2) & (c.y < 3.1); c.met(q, -9, np.array([58, 56, 50.0])); c.met(q & (np.abs(c.x - m) < 1.0) & (c.y < 2.3) & (c.y > 0.5), -9, np.array([150, 160, 132.0]))
    [c.pan(m - 2.2 + 0.147 * k - 0.018, 0.05, m - 2.2 + 0.147 * k + 0.018, 3.0, -2, np.array([36, 44, 40.0])) for k in range(31)]; [c.pan(m - 2.2, y, m + 2.2, y + 0.05, -1, np.array([36, 44, 40.0])) for y in (0.2, 1.2, 2.8)]; c.pan(m - 2.95, 3.55, m + 2.95, 3.8, 12, CLAIR); c.pan(0, 4.12, 8, 4.4, 11, CLAIR); c.usure(0.15); c.coulures(4.0, 12, 0.14); return c.fin()


def orangerie():
    """Mur de l'Orangerie sur la terrasse : grandes arcades aveugles, colonnes engagées, corniche."""
    c = Champ('orangerie', 72); c.mur(0.46, 1.2, 1.0, 0.3); m = 3.0; r = c.dist(m, 5.1); h = c.y >= 5.1; c.met((np.abs(c.x - m) < 1.5) & (c.y > 0.9) & (c.y < 5.1) | h & (r < 1.5), -8, PIERRE * 0.62); c.met(h & (r >= 1.5) & (r < 1.85), 6, CLAIR)
    [c.boudin((x * c.mx, 0.8 * c.mz), (x * c.mx, 7.1 * c.mz), 0.24 * c.mx, 0.2 * c.mx, 6, 0) for x in (0.45, 5.55)]; c.moulures(((7.2, 7.4, 8), (7.4, 8.0, 4), (8.0, 8.3, 11), (8.3, 8.55, 15))); c.pan(0, 8.55, 6, 9.0, 4, CLAIR); c.usure(0.12); c.coulures(7.2, 8, 0.12); return c.fin()


def gbas():
    """Soubassement de la Grande Galerie : refends, une assise sur deux vermiculée, petites baies grillées ; frise d'enfants et de rinceaux, entresol."""
    c = Champ('gbas', 73); r = c.r; e = 0.51; j = (c.y / e).astype(int); bas = c.y < 6.05; c.mur(0.46, 1.2, 1.0, 0.3); c.met(bas, 5, PIERRE); c.met(bas & ((c.y / e) % 1 < 0.11), -2, PIERRE * 0.66); u = c.x / 1.2 + 0.5 * (j % 2); c.met(bas & (np.abs((u % 1) - 0.5) > 0.475) & (j % 2 == 1), 1, PIERRE * 0.8)
    vermicule(c, bas & (j % 2 == 0) & (c.y > 1.0) & ((c.y / e) % 1 > 0.2), 5); c.pan(0, 0, U, 0.95, 8, PIERRE * 0.88)
    for x0, x1, y0, y1 in BAS:
        m = (x0 + x1) / 2; c.cadre(x0, y0, x1, y1, 0.26, 9, CLAIR); c.pan(x0 - 0.35, y0 - 0.24, x1 + 0.35, y0, 11, CLAIR); c.pan(m - 0.17, y1, m + 0.17, y1 + 0.52, 13, CLAIR); q = (c.x > x0) & (c.x < x1) & (c.y > y0) & (c.y < y1); c.met(q, -8, np.array([46, 48, 50.0])); c.v |= q
        [c.pan(x0 + 0.05 + 0.195 * k, y0, x0 + 0.085 + 0.195 * k, y1, -2, np.array([40, 42, 42.0])) for k in range(7)]; [c.pan(x0, y, x1, y + 0.04, -1, np.array([40, 42, 42.0])) for y in (y0 + 0.45, y0 + 1.05)]
    c.moulures(((6.05, 6.2, 7), (6.2, 6.42, 12), (6.42, 6.5, 6)))
    for k in range(4):                                                        # entresol : croisée basse, rinceaux, dés des pilastres
        m = 1.2 + 2.4 * k
        if k % 2: [c.rinceau(m + 0.5 * s, 7.75, 0.42, s, 4) for s in (-1, 1)]; c.gars(m, 7.0, 1.5, 1 if k == 1 else -1, 'assise', 3)
        else: c.cadre(m - 0.55, 7.0, m + 0.55, 8.45, 0.16, 7, CLAIR); c.croisee(m - 0.55, 7.0, m + 0.55, 8.45, 2, 2)
    for x in (0.0, 2.4, 4.8, 7.2, 9.6): c.pan(x - 0.42, 6.5, x + 0.42, 8.75, 8, CLAIR); c.pan(x - 0.27, 6.75, x + 0.27, 8.5, 5, PIERRE * 0.9)
    c.moulures(((8.75, 8.9, 8), (8.9, 9.2, 13))); c.usure(0.13); c.coulures(6.05, 14, 0.16); c.coulures(8.75, 14, 0.12); c.t *= (0.78 + 0.22 * np.clip(c.y / 1.1, 0, 1))[..., None]; return c.fin()


def ghaut():
    """Étage noble : pilastres jumeaux à chapiteaux, une haute croisée, une niche à statue, entablement sculpté."""
    c = Champ('ghaut', 74); c.mur(0.46, 1.2, 1.0, 0.35); x0, x1, y0, y1 = HAUT[0]; m = (x0 + x1) / 2; c.cadre(x0, y0, x1, y1, 0.24, 7, CLAIR); c.croisee(x0, y0, x1, y1, 2, 5, clair=1.05); c.pan(x0 - 0.45, y0 - 0.2, x1 + 0.45, y0, 11, CLAIR); c.pan(x0 - 0.4, y1 + 0.42, x1 + 0.4, y1 + 0.6, 12, CLAIR); c.guirlande((x0 - 0.1, y1 + 0.38), (x1 + 0.1, y1 + 0.38), 0.05, 0.1, 5)
    x0, x1, y0, y1 = HAUT[1]; m = (x0 + x1) / 2; w = (x1 - x0) / 2 - 0.12; r = c.dist(m, y1 - w); h = c.y >= y1 - w; n = (np.abs(c.x - m) < w) & (c.y > y0 + 0.4) & ~h | h & (r < w); d = np.sqrt(np.clip(1 - ((c.x - m) / w) ** 2, 0, 1)); c.met(n, -3, PIERRE); c.z[n] -= 9 * d[n]; c.t[n] *= (0.86 - 0.34 * d)[n][:, None]
    c.met(h & (r >= w) & (r < w + 0.22), 7, CLAIR); c.pan(x0 - 0.3, y0, x1 + 0.3, y0 + 0.4, 9, CLAIR); c.gars(m, y0 + 0.42, 2.55, 1, 'debout', 4); c.pan(x0 - 0.35, 4.6, x1 + 0.35, 5.7, 5, CLAIR); c.rinceau(m - 0.45, 5.14, 0.3, 1, 7); c.rinceau(m + 0.45, 5.14, 0.3, -1, 7); c.tete(m, 5.15, 0.2, 9)
    for x in (0.38, 4.42, 5.18, 9.22):
        c.pan(x - 0.29, 0.0, x + 0.29, 6.35, 7, CLAIR); [c.pan(x - 0.2 + 0.1 * k - 0.025, 0.7, x - 0.2 + 0.1 * k + 0.025, 5.4, 3) for k in range(5)]; c.pan(x - 0.35, 0, x + 0.35, 0.42, 11, CLAIR); [c.acanthe(x + 0.14 * k, 5.6, 0.4, math.pi / 2, 9) for k in (-1, 0, 1)]; c.pan(x - 0.36, 6.12, x + 0.36, 6.35, 12, CLAIR)
    c.moulures(((6.35, 6.5, 8), (6.5, 6.72, 6), (6.72, 6.82, 10))); [c.rinceau(0.4 + 0.8 * i, 7.08, 0.2, 1 if i % 2 else -1, 4) for i in range(12)]; c.pan(0, 7.34, U, 7.56, -3, PIERRE * 0.66); [c.pan(0.06 + 0.4 * k, 7.36, 0.26 + 0.4 * k, 7.56, 8, CLAIR) for k in range(24)]; c.moulures(((7.56, 7.72, 10), (7.72, 8.0, 15)))
    c.usure(0.1); c.coulures(6.35, 14, 0.13); c.coulures(0.7, 8, 0.08); return c.fin()


def tympan(nom, g, courbe):
    """Fronton de la galerie : trophée ou couple de figures autour d'un cartouche ; la découpe est dans le volume."""
    c = Champ(nom, g, PIERRE * 0.86); m = 2.4
    if courbe: [c.gars(m + s * 0.95, 0.12, 0.92, -s, 'couchee', 3) for s in (-1, 1)]; c.met(np.hypot((c.x - m) / 0.36, (c.y - 0.72) / 0.5) < 1, 8, CLAIR); c.tete(m, 0.76, 0.24, 9)
    else: [c.rinceau(m + s * 0.95, 0.48, 0.34, s, 6) for s in (-1, 1)]; c.met(np.hypot((c.x - m) / 0.4, (c.y - 0.7) / 0.52) < 1, 8, CLAIR); [c.acanthe(m + s * 0.55, 0.3, 0.5, math.pi / 2 - s * 0.7, 7) for s in (-1, 1)]; c.guirlande((m - 1.9, 0.3), (m - 1.2, 0.35), 0.03, 0.1, 3); c.guirlande((m + 1.2, 0.35), (m + 1.9, 0.3), 0.03, 0.1, 3)
    c.pan(0, 0, 4.8, 0.12, 9, CLAIR); c.t[c.z > 2] = CLAIR; return c.fin()


FL = ((1.8, 3.7, 1.5, 5.6), (1.75, 3.75, 8.3, 12.5), (1.8, 3.7, 16.2, 20.1))      # baies d'une travée de Flore : x0, x1, bas, haut


def flore():
    """Travée du pavillon de Flore (photo) : rez-de-chaussée à refends et baie cintrée, deux étages d'ordres superposés à pilastres jumelés, frises, corniche à consoles."""
    c = Champ('flore', 86, PIERRE * 0.97); c.mur(0.46, 1.2, 1.0, 0.3); m = 2.75; j = (c.y / 0.55).astype(int); b = c.y < 6.5; c.met(b, 6, PIERRE * 0.96); c.met(b & ((c.y / 0.55) % 1 < 0.13), -2, PIERRE * 0.62); c.pan(0, 0, 5.5, 1.0, 10, PIERRE * 0.84)
    x0, x1, y0, y1 = FL[0]; w = (x1 - x0) / 2; r = c.dist(m, y1 - w); h = c.y >= y1 - w; c.met((np.abs(c.x - m) < w + 0.42) & (c.y > y0 - 0.1) & ~h | h & (r < w + 0.42), 9, CLAIR); c.met((np.abs(c.x - m) < w) & (c.y > y0) & (c.y < y1), 2, CLAIR * 0.92); q = (np.abs(c.x - m) < w) & (c.y > y0) & ~h | h & (r < w); c.croisee(x0, y0, x1, y1, 2, 4, q); c.pan(m - 0.24, y1 - 0.15, m + 0.24, y1 + 0.75, 14, CLAIR); c.tete(m, y1 + 0.35, 0.2, 9); c.pan(x0 - 0.6, y0 - 0.3, x1 + 0.6, y0, 13, CLAIR)
    c.moulures(((6.5, 6.7, 8), (6.7, 7.2, 4), (7.2, 7.6, 14)))
    for k, (x0, x1, y0, y1) in enumerate(FL[1:]):
        c.cadre(x0, y0, x1, y1, 0.24, 8, CLAIR); c.croisee(x0, y0, x1, y1, 2, 4 - k); c.pan(x0 - 0.45, y0 - 0.26, x1 + 0.45, y0, 12, CLAIR); c.pan(x0 - 0.45, y1 + 0.34, x1 + 0.45, y1 + 0.52, 14, CLAIR); z0, z1 = ((7.7, 13.9), (15.5, 21.0))[k]
        if k: c.guirlande((x0 - 0.1, y1 + 0.3), (x1 + 0.1, y1 + 0.3), 0.05, 0.12, 6)
        else: [c.gars(m + s * 0.62, y1 + 0.54, 0.62, -s, 'couchee', 9) for s in (-1, 1)]; c.tete(m, y1 + 0.86, 0.2, 10)
        for x in (0.32, 1.02, 4.48, 5.18): c.pan(x - 0.25, z0, x + 0.25, z1, 9, CLAIR); [c.pan(x - 0.17 + 0.085 * i - 0.018, z0 + 0.7, x - 0.17 + 0.085 * i + 0.018, z1 - 0.8, 4, PIERRE * 0.86) for i in range(5)]; c.pan(x - 0.31, z0, x + 0.31, z0 + 0.45, 13, CLAIR); [c.acanthe(x + 0.12 * i, z1 - 0.62, 0.42, math.pi / 2, 9) for i in (-1, 0, 1)]; c.pan(x - 0.32, z1 - 0.18, x + 0.32, z1, 14, CLAIR); c.pan(x - 0.25, z0 + (z1 - z0) * 0.36, x + 0.25, z0 + (z1 - z0) * 0.36 + 0.3, 13, CLAIR)
    c.moulures(((13.9, 14.2, 8), (14.2, 14.8, 5), (14.8, 15.4, 15), (21.0, 21.3, 8), (21.3, 22.1, 4), (22.9, 23.8, 18))); [c.rinceau(0.34 + 0.69 * i, 14.5, 0.22, 1 if i % 2 else -1, 5) for i in range(8)]; [c.rinceau(0.34 + 0.69 * i, 21.7, 0.28, 1 if i % 2 else -1, 6) for i in range(8)]; c.pan(0, 22.1, 5.5, 22.9, -3, PIERRE * 0.6); [c.pan(0.1 + 0.55 * k, 22.15, 0.36 + 0.55 * k, 22.9, 12, CLAIR) for k in range(10)]
    c.usure(0.16); c.coulures(6.5, 14, 0.18); c.coulures(14.8, 14, 0.16); c.coulures(22.1, 16, 0.18); c.t *= (0.8 + 0.2 * np.clip(c.y / 1.1, 0, 1))[..., None]; return c.fin()


def flore_angle():
    """Chaîne d'angle du pavillon : tambours à bossages, un sur deux vermiculé, aux mêmes cordons que les travées."""
    c = Champ('flore_angle', 87, CLAIR * 0.98); j = (c.y / 0.62).astype(int); c.met(j % 2 == 0, 9, CLAIR); vermicule(c, (j % 2 == 0) & ((c.y / 0.62) % 1 > 0.2) & (c.y > 1.0), 11); c.met((c.y / 0.62) % 1 < 0.12, -3, PIERRE * 0.58); c.moulures(((0, 1.0, 11), (6.5, 6.7, 8), (6.7, 7.2, 4), (7.2, 7.6, 14), (13.9, 14.2, 8), (14.2, 14.8, 5), (14.8, 15.4, 15), (21.0, 21.3, 8), (21.3, 22.9, 5), (22.9, 23.8, 18))); c.usure(0.18); c.coulures(6.5, 6, 0.18); c.coulures(14.8, 6, 0.16); c.coulures(22.1, 8, 0.2); return c.fin()


def lions():
    """Porte des Lions : bas de l'avant-corps, grande arche à bossages vermiculés entre deux tables, entresol au-dessus."""
    c = Champ('lions', 77); e = 0.51; j = (c.y / e).astype(int); bas = c.y < 6.05; m = 3.2; c.mur(0.46, 1.2, 1.0, 0.3); c.met(bas, 5, PIERRE); c.met(bas & ((c.y / e) % 1 < 0.11), -2, PIERRE * 0.66); vermicule(c, bas & (j % 2 == 0) & (c.y > 0.6) & ((c.y / e) % 1 > 0.2), 9)
    r = c.dist(m, 3.4); h = c.y >= 3.4; a = np.arctan2(c.y - 3.4, c.x - m); q = h & (r >= 1.9) & (r < 2.5); c.met(q, 9, CLAIR); c.met(q & (np.abs((a / math.pi * 11) % 1 - 0.5) > 0.44), 2, PIERRE * 0.7); c.met((np.abs(c.x - m) < 1.9) & (c.y < 3.4) | h & (r < 1.9), -8, PIERRE * 0.4); c.tete(m, 5.55, 0.36, 12)
    c.moulures(((6.05, 6.2, 7), (6.2, 6.42, 12))); c.cadre(m - 0.9, 6.9, m + 0.9, 8.5, 0.2, 7, CLAIR); c.croisee(m - 0.9, 6.9, m + 0.9, 8.5, 3, 2); [c.gars(m + s * 2.1, 6.55, 2.0, -s, 'debout', 4) for s in (-1, 1)]; c.moulures(((8.75, 8.9, 8), (8.9, 9.2, 13))); c.usure(0.12); c.coulures(6.05, 10, 0.15); return c.fin()


def ventaux():
    """Grands vantaux de bronze sombre à caissons, imposte à grille."""
    n = np.array([62, 70, 60.0]); c = Champ('ventaux', 78, n); [c.pan(x, 0, x + 0.12, 6.4, 5, n * 1.15) for x in (0.0, 1.98, 2.1, 4.08)]
    for x in (0.18, 2.28):
        for y, k in ((0.25, 1.0), (1.4, 1.7), (3.25, 0.9)): c.pan(x, y, x + 1.74, y + k, -4, n * 0.8); c.cadre(x + 0.12, y + 0.12, x + 1.62, y + k - 0.12, 0.06, 4, n * 1.3); c.bosse(x + 0.87, y + k / 2, 0.3, min(0.3, k * 0.3), 9)
    c.pan(0, 4.25, 4.2, 4.42, 7, n * 1.25); [c.boudin((2.1 * c.mx, 4.4 * c.mz), ((2.1 + 2.1 * math.cos(a)) * c.mx, (4.4 + 2.0 * math.sin(a)) * c.mz), 3, 3, 6) for a in np.linspace(0, math.pi, 13)]; return c.fin(ao=(4,))


def genie():
    """Fond du haut-relief des guichets : une grande table de pierre entre deux trophées marins, rayons derrière le génie."""
    c = Champ('genie', 79); c.mur(0.46, 1.2, 1.0, 0.3); m = 4.5; a = np.arctan2(c.y - 1.6, c.x - m); r = np.hypot(c.x - m, c.y - 1.6); q = (np.abs(c.x - m) < 2.9) & (c.y > 0.2); c.met(q, -5, PIERRE * 0.78); c.met(q & (np.abs((a * 7 / math.pi) % 1 - 0.5) < 0.18) & (r > 1.0), -2, PIERRE * 0.95); c.cadre(m - 2.9, 0.2, m + 2.9, 4.7, 0.16, 9, CLAIR)
    [c.gars(m + s * 3.7, 0.25, 2.5, -s, 'assise', 4) for s in (-1, 1)]; [c.acanthe(m + s * 3.7, 3.3, 0.9, math.pi / 2, 8) for s in (-1, 1)]; c.usure(0.1); return c.fin()


def arche():
    """Archivolte des grands guichets : claveaux vermiculés, un sur deux en saillie."""
    c = Champ('arche', 80, CLAIR); k = (c.x / 0.5).astype(int) % 2 == 0; c.met(k, 9, CLAIR); vermicule(c, k & (c.y > 0.12) & (c.y < 0.88), 3); c.met((c.x / 0.5) % 1 < 0.08, -2, PIERRE * 0.6); return c.fin()


def parapet():
    """Bahut du quai, côté rue : deux assises de grands blocs inégaux, joints creux, pierre grise de pluie et de fumée, mousse au pied."""
    c = Champ('parapet', 89, PIERRE * 0.86); r = c.r; e = 0.52; j = (c.y / e).astype(int); B = [np.cumsum(np.r_[0, 0.9 + 0.8 * r.rand(6)]) for _ in (0, 1)]; B = [b[:-1] * 6 / b[-2] if b[-2] else b for b in B]; k = np.where(j == 0, np.searchsorted(B[0], c.x), np.searchsorted(B[1], c.x)); c.t = c.t * (0.94 + 0.1 * r.rand(2, 16))[np.clip(j, 0, 1), k % 16][..., None]
    for i in (0, 1): [c.met((j == i) & (np.abs(c.x - x) < 0.009), -2, PIERRE * 0.66) for x in B[i]]
    c.met(np.abs(c.y - e) < 0.009, -2, PIERRE * 0.66); g = np.array([122, 118, 106.0]); t = np.zeros_like(c.x)
    for _ in range(34): x, y, w = 6 * r.rand(), r.rand(), 0.15 + 0.5 * r.rand(); t = np.maximum(t, np.exp(-(((c.x - x) / w) ** 2 + ((c.y - y) / (w * 0.5)) ** 2)) * (0.25 + 0.5 * r.rand()))
    c.t = c.t * (1 - t[..., None] * 0.6) + g * t[..., None] * 0.6; m = np.clip(1 - c.y / 0.3, 0, 1)[..., None] * (0.35 + 0.3 * np.sin(c.x * 2.1 + 2 * np.sin(c.x * 1.05)))[..., None].clip(0, 1); c.t = c.t * (1 - m * 0.7) + MOUSSE * m * 0.7; c.usure(0.3); c.coulures(1.0, 20, 0.3); return c.fin()


BOITE = np.array([44, 74, 58.0])


def boite(nom, g, h, lames):
    """Bois des boîtes de bouquiniste : vert bouteille passé, planches, ferrures, coins usés, coulures."""
    c = Champ(nom, g, BOITE); r = c.r; k = (c.y / lames).astype(int); c.t = c.t * (0.86 + 0.26 * r.rand(16))[k % 16][..., None]; c.met((c.y / lames) % 1 < 0.07, -2, BOITE * 0.55); c.t = c.t * (0.93 + 0.14 * np.sin(c.x * 41 + 5 * np.sin(c.y * 7 + k)))[..., None] ** 0.5
    [c.pan(x - 0.025, 0, x + 0.025, h, 3, BOITE * 0.7) for x in (0.32, 1.0, 1.68)]; [c.pan(x, 0, x + 0.05, h, 3, BOITE * 0.78) for x in (0, 1.95)]; c.pan(0.94, h * 0.55, 1.06, h * 0.78, 6, np.array([122, 112, 92.0]))
    for _ in range(26): x, y = r.rand() * 2, r.rand() * h; c.met(((c.x - x) / (0.02 + 0.07 * r.rand())) ** 2 + ((c.y - y) / 0.012) ** 2 < 1, 0, np.array([112, 128, 104.0]) * (0.8 + 0.4 * r.rand()))
    c.usure(0.25); c.coulures(h, 14, 0.25); return c.fin(ao=(3,))


REL = [np.array(v, float) for v in ((150, 44, 36), (38, 62, 104), (214, 198, 158), (96, 70, 48), (228, 220, 200), (58, 92, 70), (186, 140, 58), (70, 66, 74), (176, 92, 60), (240, 236, 224), (120, 138, 152))]


def livres(nom, g):
    """Trois rangs de livres d'occasion serrés, dos et tranches de hauteurs inégales, quelques revues à plat."""
    c = Champ(nom, g, BOITE * 0.35); r = c.r
    for j in range(3):
        y0 = 0.02 + 0.23 * j; x = 0.03
        while x < 1.95:
            e = 0.018 + 0.034 * r.rand(); h = 0.15 + 0.07 * r.rand(); t = REL[r.randint(len(REL))] * (0.75 + 0.35 * r.rand())
            if r.rand() < 0.09: e = 0.16 + 0.08 * r.rand(); c.pan(x, y0, x + e, y0 + 0.21, 6, t); c.pan(x + 0.02, y0 + 0.12, x + e - 0.02, y0 + 0.18, 7, t * 0.5 + 118)
            else: c.pan(x, y0, x + e, y0 + h, 4 + 3 * r.rand(), t); c.pan(x + 0.004, y0 + h * 0.62, x + e - 0.004, y0 + h * 0.74, 5, t * 0.45 + 120)
            x += e + 0.003
    return c.fin(ao=(3,))


def estampes(nom, g):
    """Dedans du couvercle relevé : estampes, cartes et affiches épinglées, dessinées ici (vues, plantes, silhouettes, aplats), sans aucun texte."""
    c = Champ(nom, g, BOITE * 0.62); r = c.r; x = 0.05
    while x < 1.86:
        w = 0.2 + 0.14 * r.rand()
        for y0, y1 in (((0.08, 0.86),) if r.rand() < 0.4 else ((0.07, 0.42), (0.5, 0.88))):
            p = np.array([232, 222, 196.0]) * (0.86 + 0.14 * r.rand()); c.pan(x, y0, x + w, y1, 4, p); q = (c.x > x + 0.02) & (c.x < x + w - 0.02) & (c.y > y0 + 0.03) & (c.y < y1 - 0.02); u, v = (c.x - x) / w, (c.y - y0) / (y1 - y0); a, b = REL[r.randint(len(REL))], REL[r.randint(len(REL))]; k = r.randint(4)
            if k == 0: c.met(q, 4, a * 0.4 + 140); c.met(q & (v < 0.42 + 0.12 * np.sin(u * 9 + x * 7)), 4, b * 0.7); c.met(q & (np.abs(u - 0.55) < 0.05) & (v < 0.75), 4, p * 0.3)
            elif k == 1: c.met(q & (np.abs(u - 0.5 - 0.06 * np.sin(v * 8)) < 0.025), 4, REL[5]); c.met(q & (np.hypot((u - 0.5) * 1.1, v - 0.72) < 0.2), 4, a); [c.met(q & (np.hypot((u - 0.5 - s * 0.16) * 1.2, (v - 0.35 - 0.05 * s) * 2.4) < 0.15), 4, REL[5]) for s in (-1, 1)]
            elif k == 2: c.met(q, 4, a * 0.8); c.met(q & (np.hypot(u - 0.5, (v - 0.7) * 1.2) < 0.13), 4, p); c.met(q & (np.abs(u - 0.5) < 0.12 + 0.3 * (0.6 - v)) & (v < 0.58), 4, b * 0.6)
            else: c.met(q & ((c.y % 0.05) < 0.012 + 0.012 * np.sin(u * 14 + x)), 4, p * 0.4); c.met(q & (v > 0.4) & (np.abs(u - 0.5) < 0.3) & (v < 0.8 - 0.5 * np.abs(u - 0.5)), 4, p * 0.55)
        x += w + 0.025
    return c.fin(ao=(3,))


AR.FAB.update(parapet=parapet, b_devant=lambda: boite('b_devant', 90, 0.46, 0.23), b_couvercle=lambda: boite('b_couvercle', 91, 0.95, 0.19), **{'b_livres%d' % k: lambda k=k: livres('b_livres%d' % k, 91 + k) for k in (1, 2, 3)}, **{'b_estampes%d' % k: lambda k=k: estampes('b_estampes%d' % k, 95 + k) for k in (1, 2, 3)})
AR.FAB.update(mur=lambda: mur('mur', 61, ()), mur2=lambda: mur('mur2', 62, ((2.2, 1.5, 2.3), (5.9, 2.2, 1.5))), porte_mur=porte_mur, orangerie=orangerie, gbas=gbas, ghaut=ghaut, tympan=lambda: tympan('tympan', 75, False), tympan2=lambda: tympan('tympan2', 76, True), flore=flore, flore_angle=flore_angle, lions=lions, ventaux=ventaux, genie=genie, arche=arche)
AR.MATS.update(ventaux=Toile.MAT, **{n: Toile.MAT for n in MORCEAUX['galerie'] if n.startswith('b_')})


def preparer(lieu):
    import berge_gauche as BG                                                    # ses volumes importent ce fichier
    return AR.preparer(lieu, {**MORCEAUX[lieu], **RG.MORCEAUX, **BG.MORCEAUX})


if __name__ == '__main__':
    import sys
    from PIL import Image
    print(preparer(sys.argv[1])); Image.fromarray(AR.peindre()[0]).save(sys.argv[2])
