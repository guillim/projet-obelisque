"""T824, `style.facade_dauphine.fronts` : les grands voisins d'une tête de pont, vus de la rue et jamais longés. Un volume de `fleuve.masses` porte le mur
(`cotes` : le nom d'un morceau peint ici, une travée par quadrilatère) et le comble (`mansarde` : un morceau d'ardoise) ; ce module peint les morceaux et
pose ce qu'une image plate ne rend pas de biais : pilastres, marquise, porche, contreforts, lettres du toit. `colonnade` sert aussi au paquet voisin
(`fleuve.colonnades`, en couleurs de sommet). Hauteurs lues sur des photos libres, à un mètre près ; emprises d'OpenStreetMap."""
import math

import numpy as np

import atlas_rivoli as AR
import rue_arcades as RU
from atlas_rivoli import CLAIR, VERRE, Champ

teinte = lambda c, k: tuple(min(255.0, v * k) for v in c)

HAUTEUR = 1536                                                                  # de la feuille, au lieu de 1024 : ces morceaux-ci en plus, les autres gardent leur finesse
K = lambda *v: np.array(v, float)
BLONDE, BRONZE, FER, ZINC, EMAIL, GOTH = K(236, 222, 194), K(128, 118, 94), K(136, 152, 160), K(126, 138, 150), K(222, 160, 62), K(206, 192, 164)
PIECES = {'gm_quai': (5.6, 27.0, 23), 'gm_haut': (5.6, 3.0, 23), 'gm_fer': (5.4, 20.5, 23), 'gm_zinc': (5.4, 7.2, 23), 'gm_nom': (20.0, 3.4, 17), 'g_ordre': (6.0, 18.5, 23), 'g_mans': (6.0, 8.0, 23),
          'e_porche': (22.0, 10.0, 15), 'e_pignon': (14.0, 18.0, 15), 'e_bas': (6.5, 10.6, 15), 'e_nef': (6.5, 9.4, 15), 'e_tour': (8.0, 38.0, 14), 'e_mairie': (24.0, 15.0, 13)}


# ------------------------------------------------------------------ images
def metal(c, x0, x1, y0, y1, montants, traverse, fer, clair=1.0):
    """Une grande baie à ossature : glaces au reflet inégal, montants, une traverse basse par étage."""
    c.verre((c.x > x0) & (c.x < x1) & (c.y > y0) & (c.y < y1), (x1 - x0) / montants, traverse, 0.05, VERRE * clair * K(300, 318, 340), fer); g = (c.x > x0) & (c.x < x1) & (c.y > y0) & (c.y < y1); c.t[g] *= (0.75 + 0.6 * (c.y[g, None] - y0) / (y1 - y0)); c.v &= c.z < 0


def boutiques(c, y1, mur, fer):
    """Le rez-de-chaussée : piles, glaces éclairées du dedans, imposte sombre sous la marquise."""
    l = c.L; c.pan(0, 0, l, y1, 0, mur * 0.9); q = (c.x > 0.75) & (c.x < l - 0.75) & (c.y > 0.45) & (c.y < y1 - 1.3); c.met(q, -6, K(176, 156, 124)); y = np.clip(c.y / 3.4, 0, 1); c.t[q] *= (0.55 + 0.75 * y)[q][:, None]
    for i in range(7): x = 0.95 + 0.55 * i; h = 0.5 + 0.9 * c.r.rand(); c.met(q & (np.abs(c.x - x) < 0.13) & (c.y > 0.5) & (c.y < 0.5 + h), -5, K(96, 86, 78) + 0.35 * c.r.rand())
    c.v |= q; c.q[q] = 0.5; c.pan(0.7, y1 - 1.3, l - 0.7, y1 - 0.15, -4, fer * 0.75); [c.pan(x - 0.05, 0.4, x + 0.05, y1, -1, fer) for x in np.linspace(0.75, l - 0.75, 4)]; c.pan(0, 0, l, 0.4, 3, mur * 0.7)


def gm_quai():
    """Le quai : pierre blonde, pilastres d'une seule venue, trois glaces par étage entre des allèges de bronze ; rien d'autre."""
    c = Champ('gm_quai', 1201, BLONDE); c.mur(0.9, 1.4, 0.8, 0.06); boutiques(c, 5.2, BLONDE, BRONZE); e = 3.62
    for k in range(6):
        y = 5.4 + e * k; metal(c, 0.95, 4.65, y + 0.95, y + e, 3, 2.2, BRONZE, 1.25); c.pan(0.95, y, 4.65, y + 0.95, -3, BRONZE * 1.15); c.pan(1.1, y + 0.18, 4.5, y + 0.78, -2, BRONZE * 1.5); [c.pan(x - 0.09, y, x + 0.09, y + e, 0, BRONZE * 1.35) for x in (0.95, 2.18, 3.42, 4.65)]
    c.pan(0, 26.2, 5.6, 27.0, 6, CLAIR); c.t[(c.y > 25.6) & (c.y < 26.2)] *= 0.72; [c.pan(x, 5.2, x + 0.06, 26, -1, BLONDE * 0.72) for x in (0.42, 5.12)]; c.usure(0.08); c.coulures(26, 6, 0.1); return c.fin()


def gm_haut():
    """Un gradin du haut : baies basses, bandeau de pierre."""
    c = Champ('gm_haut', 1202, BLONDE); metal(c, 0.7, 4.9, 0.5, 2.3, 4, 1.8, BRONZE, 1.2); c.pan(0, 2.45, 5.6, 3.0, 6, CLAIR); c.t[(c.y > 2.3) & (c.y < 2.45)] *= 0.7; c.usure(0.08); return c.fin()


def fleurs(c, m):
    """Lave émaillée : rinceaux jaunes et blancs sur fond orangé."""
    c.met(m, 1, EMAIL); r = np.sin(c.x * 9 + 2.2 * np.sin(c.y * 5)) + np.sin(c.y * 11 + 1.7 * np.sin(c.x * 6)); c.t[m & (r > 0.85)] = K(238, 206, 112); c.t[m & (r < -1.1)] = K(226, 214, 180); c.t[m & (np.abs(r) < 0.12)] = K(170, 104, 48)


def gm_fer():
    """La rue : ossature de fer gris-bleu, poteaux rivetés, allèges et panneaux d'émail jaune, glaces d'un poteau à l'autre."""
    c = Champ('gm_fer', 1203, FER); boutiques(c, 4.6, FER * 0.75, FER * 0.8); e = 3.95
    for k in range(4):
        y = 4.7 + e * k; metal(c, 0.55, 4.85, y + 0.85, y + e - 0.12, 4, 2.0, FER, 1.35); fleurs(c, (c.x > 0.55) & (c.x < 4.85) & (c.y > y + 0.1) & (c.y < y + 0.75)); [c.pan(0.4, q, 5.0, q + 0.1, 4, FER * 1.15) for q in (y, y + 0.75)]
    fleurs(c, ((c.x < 0.3) | (c.x > 5.1)) & (c.y > 5.2) & (c.y < 19.6)); [c.pan(x, 4.6, x + 0.14, 20.5, 6, FER * 1.2) for x in (0.3, 4.96)]; q = ((np.abs(c.x - 0.37) < 0.03) | (np.abs(c.x - 5.03) < 0.03)) & ((c.y / 0.3) % 1 < 0.3); c.met(q, 8, FER * 0.8)
    c.pan(0, 19.7, 5.4, 20.5, 8, FER * 1.1); c.t[(c.y > 19.4) & (c.y < 19.7)] *= 0.6; c.usure(0.06); return c.fin()


def ecailles(c, t):
    j = (c.y / 0.2).astype(int); i = (c.x / 0.3 + 0.5 * (j % 2)).astype(int); c.met(c.y > -1, 0, t); c.t *= (0.88 + 0.2 * np.random.RandomState(5).rand(64, 64)[j % 64, i % 64])[..., None]; c.t[(c.y / 0.2) % 1 < 0.14] *= 0.82


def gm_zinc():
    """Le haut comble : une grande lucarne cintrée par travée, un rang de petites au-dessus, la crête de fer."""
    c = Champ('gm_zinc', 1204, ZINC); ecailles(c, ZINC); r = np.hypot(c.x - 2.7, c.y - 2.6); c.met((np.abs(c.x - 2.7) < 1.35) & (c.y < 2.6) | (r < 1.35) & (c.y >= 2.6), 7, FER * 1.35); metal(c, 1.65, 3.75, 0.3, 2.6, 3, 1.1, FER * 1.2, 1.3); q = (r < 1.05) & (c.y >= 2.6); c.met(q, -5, VERRE * 1.6); c.pan(2.65, 0.3, 2.75, 3.6, 2, FER * 1.2)
    for x in (0.9, 2.7, 4.5): c.pan(x - 0.5, 4.75, x + 0.5, 6.0, 6, FER * 1.25); c.pan(x - 0.36, 4.88, x + 0.36, 5.85, -5, VERRE * 1.3)
    c.pan(0, 6.7, 5.4, 7.2, 7, FER * 0.9); c.usure(0.08); return c.fin()


# lettres dessinées ici, sur une grille de 4 x 6 : traits [x0, y0, x1, y1]
TRAITS = dict(S=((4, 6, 0, 6), (0, 6, 0, 3), (0, 3, 4, 3), (4, 3, 4, 0), (4, 0, 0, 0)), A=((0, 0, 1.7, 6), (2.3, 6, 4, 0), (0.7, 2, 3.3, 2)), M=((0, 0, 0, 6), (0, 6, 2, 2.4), (2, 2.4, 4, 6), (4, 6, 4, 0)), R=((0, 0, 0, 6), (0, 6, 4, 6), (4, 6, 4, 3), (4, 3, 0, 3), (1.6, 3, 4, 0)),
              I=((2, 0, 2, 6),), T=((0, 6, 4, 6), (2, 0, 2, 6)), U=((0, 6, 0, 0), (0, 0, 4, 0), (4, 0, 4, 6)), N=((0, 0, 0, 6), (0, 6, 4, 0), (4, 0, 4, 6)), E=((0, 0, 0, 6), (0, 6, 4, 6), (0, 3, 3, 3), (0, 0, 4, 0)))
NOM = 'SAMARITUNE'                                                              # docs/lieux/commerces.md, table des marques


def traits(nom, x0, l, y0, h):
    """Les traits du nom, dans une bande de longueur `l` et de hauteur `h`."""
    p = l / (len(nom) * 5.4 - 1.4)
    return [(x0 + p * (5.4 * i + a), y0 + b * h / 6, x0 + p * (5.4 * i + c), y0 + d * h / 6) for i, q in enumerate(nom) for a, b, c, d in TRAITS[q]]


def gm_nom():
    """Le panneau de l'avant-corps : lettres claires cernées de brun sur mosaïque gris-vert, cadre de fer."""
    c = Champ('gm_nom', 1205, FER); q = (c.x > 0.4) & (c.x < 19.6) & (c.y > 0.35) & (c.y < 3.05); c.met(q, 1, K(150, 152, 130)); r = np.sin(c.x * 7 + 2 * np.sin(c.y * 6)) * np.sin(c.y * 8); c.t[q & (r > 0.4)] = K(196, 164, 92); c.t[q & (r < -0.5)] = K(112, 134, 132)
    for large, t in ((0.3, K(78, 62, 46)), (0.19, K(244, 236, 214))):
        for x0, y0, x1, y1 in traits(NOM, 1.4, 17.2, 0.8, 1.8):
            l = math.hypot(x1 - x0, y1 - y0); u = np.clip(((c.x - x0) * (x1 - x0) + (c.y - y0) * (y1 - y0)) / l ** 2, 0, 1); c.met(np.hypot(c.x - x0 - u * (x1 - x0), c.y - y0 - u * (y1 - y0)) < large, 4, t)
    return c.fin()


def g_ordre():
    """L'ancien magasin du quai : pilastres ioniques sur deux étages, grande baie cintrée, deux étages à balcon."""
    c = Champ('g_ordre', 1206, BLONDE); c.mur(0.5, 1.3, 0.9, 0.12); boutiques(c, 4.4, BLONDE, K(60, 64, 66)); c.pan(0, 4.4, 6, 4.9, 7, CLAIR); f = K(64, 68, 72); r = np.hypot(c.x - 3, c.y - 9.0); metal(c, 1.35, 4.65, 5.0, 9.0, 3, 1.4, f, 1.1); q = (r < 1.65) & (c.y >= 9.0); c.met(q, -6, VERRE * 1.1); c.met(q & (np.abs(c.x - 3) < 0.05), -3, f); c.met((r > 1.65) & (r < 1.95) & (c.y >= 9), 6, CLAIR); c.pan(1.35, 7.0, 4.65, 7.5, 0, f)
    for x in (0.0, 6.0): c.pan(x - 0.6, 4.9, x + 0.6, 10.9, 9, CLAIR); [c.pan(x + d - 0.04, 5.3, x + d + 0.04, 10.3, 6, BLONDE * 0.78) for d in (-0.4, -0.2, 0, 0.2, 0.4)]; c.pan(x - 0.75, 10.4, x + 0.75, 10.9, 13, CLAIR)
    c.pan(0, 10.9, 6, 11.9, 9, CLAIR); c.pan(0, 11.6, 6, 11.9, 14, CLAIR * 1.02)
    for y, h in ((12.0, 2.5), (15.3, 2.2)): [(c.cadre(x - 0.65, y, x + 0.65, y + h, 0.14, 5, CLAIR), c.croisee(x - 0.65, y, x + 0.65, y + h, 2, 3)) for x in (1.6, 4.4)]; g = (c.y > y) & (c.y < y + 0.95) & (((c.x % 0.2) < 0.05) | (c.y > y + 0.86)); c.met(g, 6, K(40, 42, 46)); c.v &= ~g
    c.pan(0, 17.9, 6, 18.5, 10, CLAIR); c.t[(c.y > 17.6) & (c.y < 17.9)] *= 0.7; c.usure(0.1); c.coulures(10, 5, 0.1); return c.fin()


def g_mans():
    """Le comble à deux rangs de lucarnes à fronton, balcon filant au pied."""
    c = Champ('g_mans', 1207, K(104, 108, 116)); ecailles(c, K(104, 108, 116))
    for y in (0.5, 4.6):
        for x in (1.5, 4.5): c.pan(x - 0.85, y, x + 0.85, y + 2.3, 6, K(196, 198, 196)); c.pan(x - 0.95, y + 2.3, x + 0.95, y + 2.65, 9, K(206, 208, 204)); c.croisee(x - 0.55, y, x + 0.55, y + 2.0, 2, 3)
    g = (c.y < 0.95) & (((c.x % 0.2) < 0.05) | (c.y > 0.86)); c.met(g, 8, K(38, 40, 44)); c.v &= ~g; c.pan(0, 3.75, 6, 4.05, 6, K(150, 154, 156)); c.pan(0, 7.6, 6, 8, 5, K(130, 134, 140)); return c.fin()


def ogive(c, m, w, y0, ys, z, t, pointe=1.35):
    """Baie en arc brisé de demi-largeur `w`, naissance à `ys` : son masque, peint."""
    R = w * pointe; d = R - w; q = (np.abs(c.x - m) < w) & (c.y > y0) & (c.y < ys) | (c.y >= ys) & (np.hypot(c.x - m + d, c.y - ys) < R) & (np.hypot(c.x - m - d, c.y - ys) < R); c.met(q, z, t); return q


def verriere(c, m, w, y0, ys, ordres=2):
    """Verrière : voussures en retrait, verre sombre, réseau de pierre."""
    for k in range(ordres): ogive(c, m, w + 0.22 * (ordres - k), y0 - 0.1, ys, 4 - 3 * k, GOTH * (1.06 - 0.16 * k))
    q = ogive(c, m, w, y0, ys, -7, K(58, 62, 70)); c.v |= q; n = max(2, round(w * 2 / 0.75)); l = 2 * w / n; b = q & ((np.abs(((c.x - m + w) / l + 0.5) % 1 - 0.5) * l < 0.07) & (c.y < ys) | (np.abs(np.hypot(c.x - m, c.y - ys - w * 0.45) - w * 0.42) < 0.08)); c.met(b, -3, GOTH * 0.92); c.v &= ~b


def rose(c, x, y, r):
    d, a = np.hypot(c.x - x, c.y - y), np.arctan2(c.y - y, c.x - x); c.met(d < r + 0.6, 5, GOTH * 1.05); c.met(d < r + 0.25, 1, GOTH * 0.8); q = d < r; c.met(q, -7, K(54, 58, 68)); c.v |= q
    b = q & ((np.abs((a / math.pi * 8) % 1 - 0.5) * r * 0.4 > r * 0.4 * 0.44) | (np.abs(d - r * 0.62) < 0.09) | (d < r * 0.2)); c.met(b, -3, GOTH * 0.95); c.v &= ~b


def balustre(c, y0, y1):
    """Garde-corps gothique : trèfles ajourés, deux lisses."""
    c.pan(0, y0, c.L, y1, 6, GOTH * 1.04); q = (c.y > y0 + 0.18) & (c.y < y1 - 0.18) & (np.hypot((c.x % 0.8) - 0.4, (c.y - (y0 + y1) / 2) * 0.9) < 0.27); c.met(q, -2, GOTH * 0.5)


def pierre_e(nom, g):
    c = Champ(nom, g, GOTH); c.mur(0.42, 0.95, 1.0, 0.16); return c


def e_porche():
    """Le porche : cinq arches brisées, les trois du milieu plus hautes et noires d'ombre, pinacles, balustrade."""
    c = pierre_e('e_porche', 1210)
    for x, w, ys in ((2.0, 1.25, 4.2), (6.4, 1.65, 5.0), (11.0, 2.1, 5.2), (15.6, 1.65, 5.0), (20.0, 1.25, 4.2)):
        ogive(c, x, w + 0.55, 0, ys, 6, GOTH * 1.08); ogive(c, x, w + 0.28, 0, ys, 2, GOTH * 0.86); q = ogive(c, x, w, 0, ys, -9, K(70, 62, 52)); c.t[q] *= (0.6 + 0.5 * np.clip(1 - c.y / 7, 0, 1))[q][:, None]; c.met(q & (np.abs(c.x - x) < w * 0.45) & (c.y < 3.0), -8, K(84, 52, 38)); c.met(q & (np.abs(c.x - x) < 0.05) & (c.y < 3), -7, K(50, 34, 28))
    for x in (0.25, 4.1, 8.7, 13.3, 17.9, 21.75): c.pan(x - 0.3, 0, x + 0.3, 8.8, 9, GOTH * 1.1); c.pan(x - 0.2, 3.0, x + 0.2, 5.0, 3, GOTH * 0.7); c.pan(x - 0.12, 3.1, x + 0.12, 4.7, 10, GOTH * 1.15)
    c.moulures(((8.1, 8.5, 10),)); balustre(c, 8.6, 10.0); c.usure(0.16); c.coulures(8.1, 8, 0.16); return c.fin()


def e_pignon():
    """Le mur du fond et son pignon à grande rose : le haut du morceau est taillé en triangle par la géométrie."""
    c = pierre_e('e_pignon', 1211); ogive(c, 7.0, 5.0, 0, 6.2, 5, GOTH * 1.08, 1.1); ogive(c, 7.0, 4.6, 0, 6.2, 1, GOTH * 0.84, 1.1); rose(c, 7.0, 6.0, 3.5); balustre(c, 10.6, 11.7); c.cadre(6.2, 13.0, 7.8, 14.6, 0.2, 5, GOTH * 1.1); rose(c, 7.0, 13.8, 0.7); c.usure(0.16); c.coulures(10.6, 6, 0.16); return c.fin()


def e_bas():
    """Une travée du bas-côté : verrière entre deux contreforts, balustrade."""
    c = pierre_e('e_bas', 1212); verriere(c, 3.25, 1.7, 2.2, 5.6); c.pan(0, 0, 6.5, 1.5, 4, GOTH * 0.86); [c.pan(x - 0.55, 0, x + 0.55, 9.4, 8, GOTH * 1.08) for x in (0, 6.5)]; balustre(c, 9.4, 10.6); c.usure(0.16); c.coulures(9.4, 6, 0.18); return c.fin()


def e_nef():
    """Une travée de la nef, au-dessus des bas-côtés."""
    c = pierre_e('e_nef', 1215); verriere(c, 3.25, 1.6, 1.0, 4.4); balustre(c, 8.1, 9.4); c.usure(0.16); c.coulures(8.1, 5, 0.18); return c.fin()


def e_tour():
    """Une face du beffroi : portail bas, deux rangs de longues baies, cadran, balustrade ajourée."""
    c = pierre_e('e_tour', 1213); [c.pan(x - 0.6, 0, x + 0.6, 36, 8, GOTH * 1.08) for x in (0.2, 7.8)]; verriere(c, 4, 1.6, 0.4, 3.6); c.moulures(((8.0, 8.5, 9), (19.2, 19.9, 11), (29.4, 29.9, 8))); [verriere(c, x, 0.8, 10.4, 16.2, 1) for x in (2.6, 5.4)]; [verriere(c, x, 0.75, 21.5, 26.8, 1) for x in (2.6, 5.4)]
    d = np.hypot(c.x - 4, c.y - 9.6 - 22); c.met(d < 1.35, 8, GOTH * 1.12); c.met(d < 1.1, 6, K(236, 230, 214)); c.met((d < 0.95) & (np.abs(c.x - 4) < 0.07) & (c.y > 31.6) | (d < 0.7) & (np.abs(c.y - 31.6) < 0.08) & (c.x > 4), 7, K(40, 40, 44)); balustre(c, 36.2, 38.0); c.usure(0.14); c.coulures(29, 6, 0.16); return c.fin()


def e_mairie():
    """L'ancienne mairie : porche à trois arches rondes entre deux ailes à fenêtres hautes, parapet."""
    t = K(226, 208, 170); c = Champ('e_mairie', 1214, t); c.mur(0.45, 1.1, 0.9, 0.14)
    for x in (8.2, 12.0, 15.8): ogive(c, x, 1.75, 0, 5.2, 5, t * 1.06, 1.0); q = ogive(c, x, 1.4, 0, 5.2, -9, K(64, 58, 50)); c.met(q & (np.abs(c.x - x) < 0.8) & (c.y < 3.2), -8, K(82, 54, 40))
    for x in (2.0, 4.6, 19.4, 22.0): [(c.cadre(x - 0.6, y, x + 0.6, y + h, 0.16, 5, t * 1.06), c.croisee(x - 0.6, y, x + 0.6, y + h, 2, 4)) for y, h in ((1.4, 3.6), (8.4, 3.6))]
    [c.pan(x - 0.25, 0, x + 0.25, 12.6, 8, t * 1.08) for x in (0.25, 6.2, 10.1, 13.9, 17.8, 23.75)]; [(c.cadre(x - 0.7, 8.4, x + 0.7, 12.0, 0.16, 5, t * 1.06), c.croisee(x - 0.7, 8.4, x + 0.7, 12.0, 2, 4)) for x in (8.2, 12, 15.8)]; c.moulures(((7.2, 7.8, 9), (12.6, 13.3, 11))); c.pan(0, 13.3, 24, 15, 5, t * 1.02); c.usure(0.12); c.coulures(12.6, 8, 0.14); return c.fin()


AR.FAB.update(gm_quai=gm_quai, gm_haut=gm_haut, gm_fer=gm_fer, gm_zinc=gm_zinc, gm_nom=gm_nom, g_ordre=g_ordre, g_mans=g_mans, e_porche=e_porche, e_pignon=e_pignon, e_bas=e_bas, e_nef=e_nef, e_tour=e_tour, e_mairie=e_mairie)


# ------------------------------------------------------------------ volumes
PIED = 0.016


def travees(P, F, q, case, z0=None, z1=None):
    """La case répétée, une travée par quadrilatère, à sa largeur vraie près."""
    n = max(1, round(F.L / PIECES[case][0])); w = F.L / n; [P.pan(F, w * j, q['pied'] or PIED if z0 is None else z0, w * (j + 1), (q['som'] - (0 if q['pied'] else 0.55)) if z1 is None else z1, 0.0, case, (0, 0, 1, 1) if j % 2 else (1, 0, 0, 1)) for j in range(n)]; return n, w


def pile(P, F, m, w, d, z0, z1, case, q):
    """Pilastre : sa face et ses deux joues."""
    P.pan(F, m - w / 2, z0, m + w / 2, z1, d, case, q); [P.flanc(F, m + k * w / 2, d, 0, z0, z1, k, case, q) for k in (-1, 1)]


def marquise(P, F, z, d, case, q):
    """Auvent filant : son chant, son dessus et son dessous noir."""
    P.lame(F, 0, F.L, z, d, z + 0.45, d, case, q); P.lame(F, 0, F.L, z, 0, z, d, 'nu', (0, 0, 0.1, 0.02), 'dos', (0, 0, -1)); P.lame(F, 0, F.L, z + 0.45, d, z + 0.45, 0, case, q, None, (0, 0, 1))


def lettres(P, F, z, h, d, l):
    """Le nom debout sur le toit, en traits de pierre claire, assez grands pour se lire du pont."""
    for x0, y0, x1, y1 in traits(NOM, (F.L - l) / 2, l, z, h):
        m = math.hypot(x1 - x0, y1 - y0); a, b = -(y1 - y0) / m * 0.36, (x1 - x0) / m * 0.36; C = ((x0 - a, y0 - b), (x1 - a, y1 - b), (x1 + a, y1 + b), (x0 + a, y0 + b)); C = C if (x1 - x0) * b - (y1 - y0) * a > 0 else C[::-1]
        P.face([F.P(x, y, d) for x, y in C], F.v(0, 1), [AR.uv('gm_quai', 0.035, 0.5)] * 4)


def quai(P, F, q):
    n, w = travees(P, F, q, 'gm_quai'); marquise(P, F, 4.7, 1.7, 'gm_quai', (0.2, 0.22, 0.8, 0.23))
    for j in range(n + 1): pile(P, F, min(F.L - 0.42, max(0.42, w * j)), 0.84, 0.5, 5.2, q['som'] - 0.9, 'gm_quai', (0.0, 0.2, 0.07, 0.95))


def nom_toit(P, F, q): travees(P, F, q, 'gm_haut'); lettres(P, F, q['som'] + 0.3, 3.8, -0.4, min(F.L - 1, 33.0))


def fer(P, F, q):
    travees(P, F, q, 'gm_fer'); marquise(P, F, 4.2, 1.5, 'gm_fer', (0.2, 0.95, 0.8, 0.97))


def fer_nom(P, F, q):
    """Le long front de la rue : son avant-corps plus haut porte le nom."""
    fer(P, F, q); m = F.L * 0.42; z = q['som'] - 0.6; P.pan(F, m - 10, z, m + 10, z + 3.4, 0.7, 'gm_nom'); [P.flanc(F, m + k * 10, 0.7, -2.5, z, z + 5.4, k, 'gm_fer', (0, 0.3, 0.3, 0.6)) for k in (-1, 1)]
    P.pan(F, m - 10, z + 3.4, m + 10, z + 5.4, 0.7, 'gm_fer', (0, 0.55, 1, 0.68)); P.plat(F, m - 10, m + 10, 0.7, -2.5, z + 5.4, 1, 'gm_zinc', (0, 0.6, 1, 0.65)); [pile(P, F, m + x, 0.7, 0.75, 4.7, z, 'gm_fer', (0.0, 0.3, 0.06, 0.9)) for x in (-9.6, -3.2, 3.2, 9.6)]


def pignon(P, F, m, l, z0, z1, h, d=0.0):
    """Mur droit de z0 à z1, puis triangle de hauteur `h`, dans l'image du pignon à rose."""
    l0, t = l / 2, 18.0; P.pan(F, m - l0, z0, m + l0, z1, d, 'e_pignon', (0, 0, 1, (z1 - z0) / t)); v = (z1 - z0) / t
    P.face([F.P(m - l0, z1, d), F.P(m + l0, z1, d), F.P(m, z1 + h, d)], F.v(0, 1), [AR.uv('e_pignon', 0, v), AR.uv('e_pignon', 1, v), AR.uv('e_pignon', 0.5, min(1, v + h / t))])


def aiguille(P, F, s, d, r, z0, z1):
    """Pinacle : quatre triangles."""
    C = [F.P(s + a * r, z0, d + b * r) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; o = F.P(s, z1, d)
    for i, (a, b) in enumerate(((0, 1), (1, 0), (0, -1), (-1, 0))): P.face([C[i], C[(i + 1) % 4], o], F.v(a, b, 0.2), [AR.uv('e_tour', 0, 0.4), AR.uv('e_tour', 0.12, 0.4), AR.uv('e_tour', 0.06, 0.75)])


def porche(P, F, q): P.pan(F, 0, PIED, F.L, q['som'], 0.0, 'e_porche'); [aiguille(P, F, F.L * k, -0.6, 0.55, q['som'] - 0.2, q['som'] + 3.4) for k in (0.02, 0.4, 0.6, 0.98)]


def nef(P, F, q):
    """Le mur de l'ouest : grande rose, pignon aigu, deux clochetons."""
    pignon(P, F, F.L / 2, F.L, q['pied'], q['som'], 7.6, 0.02); [aiguille(P, F, k, -0.5, 0.9, q['som'] - 0.5, q['som'] + 5.5) for k in (0.3, F.L - 0.3)]


def tour(P, F, q): P.pan(F, 0, PIED, F.L, q['som'], 0.0, 'e_tour'); aiguille(P, F, 0.6, -0.6, 0.6, q['som'] - 0.1, q['som'] + 3.6)


def mairie(P, F, q):
    """L'ancienne mairie : porche et pignon à rose au milieu, une aile de fenêtres hautes de chaque côté."""
    m, z = F.L / 2, q['som']; P.pan(F, m - 12, PIED, m + 12, z, 0.6, 'e_mairie'); [P.flanc(F, m + k * 12, 0.6, 0, 0, z, k, 'e_mairie', (0, 0, 0.02, 1)) for k in (-1, 1)]; pignon(P, F, m, 15.0, z - 0.4, z + 4.6, 8.4, -0.6); w = (m - 12) / 2
    for s in (0, w, m + 12, m + 12 + w): P.pan(F, s, PIED, s + w, z, 0.0, 'e_mairie', (0.0, 0, 0.268, 1))


FRONTS = {'gm_quai': quai, 'gm_toit': nom_toit, 'gm_fer': fer, 'gm_nom': fer_nom, 'e_porche': porche, 'e_pignon': nef, 'e_tour': tour, 'e_mairie': mairie}


def poser(P, F, q):
    """Un côté dont le nom est un front d'ici, ou une simple case ; puis son comble d'ardoise peinte."""
    (FRONTS.get(q['de']) or (lambda P, F, q: travees(P, F, q, q['de'])))(P, F, q)


def mansarde(P, F, q):
    n = max(1, round(F.L / PIECES[q['mans']][0])); L = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); z, h = q['som'], q['h']
    for j in range(n): u, v = j / n, (j + 1) / n; P.face([(*L(q['a'], q['b'], u), z), (*L(q['a'], q['b'], v), z), (*L(q['ta'], q['tb'], v), z + h), (*L(q['ta'], q['tb'], u), z + h)], F.v(0, h, q['ret']), [AR.uv(q['mans'], *c) for c in ((0, 0), (1, 0), (1, 1), (0, 1))])


# ------------------------------------------------------------------ la colonnade, en couleurs de sommet
def colonnade(M, a, b):
    """Façade à colonnes jumelées de `a` à `b`, le dehors à droite : soubassement percé, guichet ouvert de part en part (les aires de `colonnade` et `carree` y passent, `t715-murs` ; d'ici on n'en voit jamais le bout), galerie d'ombre, 38 colonnes à trois pans, entablement, balustrade, fronton. Cotes : docs/details-colonnade.md."""
    L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); W, O, B = (222, 211, 186), (112, 102, 86), (58, 58, 58); P = lambda s, d, z: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z); N = (*n, 0)
    f = lambda s0, s1, d, z0, z1, c, w=N: M.plan([P(s0, d, z0), P(s1, d, z0), P(s1, d, z1), P(s0, d, z1)], c, w); h = lambda s0, s1, d0, d1, z, c, k=1: M.plan([P(s0, d0, z), P(s1, d0, z), P(s1, d1, z), P(s0, d1, z)], c, (0, 0, k)); m, E, C, G = L / 2, 13.5, 14.0, 3.9
    corps = ((0, E, 0.9), (E, m - C, 0.0), (m - C, m + C, 1.6), (m + C, L - E, 0.0), (L - E, L, 0.9))
    for i, (s0, s1, d) in enumerate(corps):
        [f(u, v, d, z, 8.4, teinte(W, 0.93)) for u, v, z in (((s0, m - G, 0), (m - G, m + G, 6.6), (m + G, s1, 0)) if i == 2 else ((s0, s1, 0),))]; f(s0, s1, d + 0.3, 8.4, 9.1, teinte(W, 1.05)); h(s0, s1, d - 3.6 if i % 2 else d, d + 0.3, 9.1, teinte(W, 0.9)); k = max(1, round((s1 - s0) / 6.8)) if i % 4 else 1; w = (s1 - s0) / k
        for j in range(k): c = s0 + w * (j + 0.5); f(c - 1.0, c + 1.0, d + 0.05, 1.1, 6.4, B) if i != 2 or abs(c - m) > 3.5 else None; (f(c - 2.2, c + 2.2, d + 0.04, 9.8, 18.4, teinte(W, 1.08)), f(c - 1.7, c + 1.7, d + 0.06, 18.9, 21.4, teinte(W, 0.82))) if not i % 4 else None; f(c - 1.1, c + 1.1, (d - 3.5) if i % 2 else d + 0.05, 10.4, 16.6, B if i % 2 else teinte(B, 1.1)) if i != 2 else None
        if i % 2: f(s0, s1, -3.6, 9.1, 22.5, O); h(s0, s1, -3.6, 0.76, 22.5, teinte(O, 0.75), -1)
        else: f(s0, s1, d, 9.1, 22.5, teinte(W, 0.97) if i != 2 else teinte(O, 1.25))
        for z0, z1, e, c in ((22.5, 24.4, 0.75, W), (24.4, 24.9, 0.75, teinte(W, 0.72)), (24.9, 25.7, 1.25, teinte(W, 1.06)), (25.7, 27.5, 0.5, teinte(W, 0.9)), (27.2, 27.5, 0.6, teinte(W, 1.06))): f(s0, s1, d + e, z0, z1, c)
        for s, k in ((s0, -1), (s1, 1)) if not i % 2 else (): M.plan([P(s, 0, 0), P(s, d + 0.5, 0), P(s, d + 0.5, 27.5), P(s, 0, 27.5)], teinte(W, 0.8), (t[0] * k, t[1] * k, 0))
    h(m - G, m + G, -14.5, 1.6, 6.6, teinte(O, 0.7), -1); [M.plan([P(m + k * G, -14.5, 0), P(m + k * G, 1.6, 0), P(m + k * G, 1.6, 6.6), P(m + k * G, -14.5, 6.6)], teinte(O, 1.2), (-t[0] * k, -t[1] * k, 0)) for k in (-1, 1)]; p = [P(m - C, 2.6, 25.8), P(m + C, 2.6, 25.8), P(m, 2.6, 31.4)]; M.plan(p, teinte(W, 1.0), N); M.plan([P(m - C + 3.4, 2.65, 26.4), P(m + C - 3.4, 2.65, 26.4), P(m, 2.65, 30.4)], teinte(W, 0.8), N)
    g = (m - C - E) / 7.0; S = [(E + 1.1, 0.75), (m - C - 1.1, 0.75)] + [(E + g * j + e, 0.75) for j in range(1, 7) for e in (-0.875, 0.875)]; S += [(L - s, d) for s, d in S] + [(m + k * v, 2.35) for k in (-1, 1) for v in (4.4, 6.1, 10.6, 12.3)] + [(s, 1.65) for s in (1.0, 2.8, E - 2.8, E - 1.0, L - 1.0, L - 2.8, L - E + 2.8, L - E + 1.0)]
    for s, d in S:
        q = [(-0.58, 0.0), (-0.3, 0.5), (0.3, 0.5), (0.58, 0.0)]
        for (x0, y0), (x1, y1), c in zip(q, q[1:], (1.12, 1.08, 0.86)): l = math.hypot(x1 - x0, y1 - y0); u, v = (y0 - y1) / l, (x1 - x0) / l; M.plan([P(s + x0, d - 0.4 + y0, 9.1), P(s + x1, d - 0.4 + y1, 9.1), P(s + x1 * 0.94, d - 0.4 + y1 * 0.94, 22.5), P(s + x0 * 0.94, d - 0.4 + y0 * 0.94, 22.5)], teinte(W, c), (t[0] * u + n[0] * v, t[1] * u + n[1] * v, 0))
