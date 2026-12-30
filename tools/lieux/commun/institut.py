"""T822, `style.institut` : le palais de l'Institut (ancien collège des Quatre-Nations) qui ferme la vue du pont des Arts (docs/details-arts.md, docs/lieux/fiche.md).
Plan d'OpenStreetMap, symétrique autour de l'axe du pont ; hauteurs lues sur les photos (supposées à un mètre près). Repère de l'édifice : s vers l'est, t vers le
pont, l'origine au centre de la coupole. Pavillons à ordre colossal, ailes courbes, portique à colonnes et fronton, tambour, coupole à côtes et lanterne sont en
volume ; les baies et la sculpture sont dans une feuille à lui, aucun pixel de photo. Deux appels, le soleil et le dos ; vases et souches vont dans `vcFlat`."""
import math

import numpy as np

import atlas_rivoli as AR
import palais_louvre as PA
import rivoli as RI
import rue_arcades as RU
from atlas_rivoli import CLAIR, PIERRE, Champ
from repere import Repere
from zones_outils import SLAB_H, Toile

HAUTEUR = 832                                                                 # de la feuille : 1024 x 832 et ses mips, 4,3 Mio
PLOMB, DORE, BOIS = np.array([176, 178, 176.0]), np.array([198, 158, 70.0]), np.array([38, 50, 52.0])
BLEU, BLANC = np.array([70, 78, 92.0]), np.array([222, 220, 209.0])           # ardoise de la coupole, menuiseries
VASE, BRIQUE, METAL, OR, MARCHE = (222, 211, 188), (128, 108, 98), (92, 96, 98), (206, 164, 74), (206, 197, 176)
ZP, ZA, ZB, ZF, ZT = 14.6, 11.4, 12.7, 10.4, 13.0                             # corniches du pavillon et de l'aile, sa balustrade ; bas et haut de l'entablement du portique
ATTIQUE, TAMBOUR, COUPOLE, LANTERNE = 15.6, 16.4, 26.4, 33.8
R_T, R_C = 8.35, 9.2                                                          # rayons du tambour et de sa corniche (l'emprise relevée est celle de la corniche)
F_AILE, F_PAV = (1.75, 3.65, 7.2, 10.1), (2.05, 3.95, 7.1, 11.2)              # croisées en vrai tableau : x0, x1, bas, haut
PIECES = dict(aile=(5.4, ZB, 36), pav=(6.0, ZP, 34), corps=(17.5, ZT, 24), cote=(5.1, ATTIQUE, 28), tympan=(17.5, 3.5, 30), tambour=(6.6, 10.0, 32), coupole=(6.6, 9.6, 28), lanterne=(2.4, 5.0, 30), colonne=(1.9, 10.4, 26),
              ardoise=(5, 4, 26), nu=(3.6, 3.6, 24), lucarne=(1.7, 2.3, 40), lames=(2.64, 2.8, 112))
# le contour, moitié est (s, t) ; l'ouest est son miroir
PAVILLON = ((65.1, -9.0), (65.1, 39.0), (44.95, 39.0), (44.95, 22.7))
COURBE = ((34.1, 22.8), (32.75, 19.8), (30.05, 15.9), (27.05, 12.7), (23.15, 9.8), (18.65, 7.6), (13.85, 6.2))
CARRE = ((0, 0), (1, 0), (1, 0.14), (0, 0.14))


# ------------------------------------------------------------------------------------------------ la feuille
def entablement(c, L, z0, z1, pas=0.42):
    """Architrave, frise, rang de modillons sur fond d'ombre, larmier."""
    h = z1 - z0; c.moulures(((z0, z0 + 0.12 * h, 4), (z0 + 0.12 * h, z0 + 0.28 * h, 7))); c.pan(0, z0 + 0.62 * h, L, z0 + 0.78 * h, -4, PIERRE * 0.5)
    for k in range(int(L / pas) + 1): c.pan(pas * k + 0.06, z0 + 0.62 * h, pas * k + 0.24, z0 + 0.78 * h, 8, CLAIR)
    c.moulures(((z0 + 0.78 * h, z0 + 0.88 * h, 10), (z0 + 0.88 * h, z1, 15)))


def chapiteau(c, x0, x1, z, h=1.0):
    """Chapiteau corinthien d'un pilastre : deux rangs de feuilles, abaque."""
    c.pan(x0, z - h, x1, z, 4, PIERRE * 0.8); n = max(2, round((x1 - x0) / 0.3)); l = (x1 - x0) / n
    for y, d in ((z - h, 0.5), (z - 0.62 * h, 0.0)): [c.acanthe(x0 + (i + d) * l, y, 0.4 * h, math.pi / 2, 8) for i in range(n + 1)]
    c.pan(x0 - 0.07, z - 0.14 * h, x1 + 0.07, z, 12, CLAIR)


def plein_cintre(c, m, ys): return np.where(c.y < ys, np.abs(c.x - m), c.dist(m, ys))


def aile():
    """Travée des ailes : arcade aveugle à œil-de-bœuf et porte peinte, bandeau, croisée blanche à petits bois, corniche, balustrade."""
    c = Champ('aile', 921, PIERRE * 0.97); L, m = 5.4, 2.7; c.mur(0.46, 1.2, 1.2, 0.3); c.pan(0, 0, L, 0.8, 8, PIERRE * 0.8)
    q = plein_cintre(c, m, 3.75); c.met((q < 1.75) & (c.y > 0.8), 7, CLAIR); c.met((q < 1.42) & (c.y > 0.1), -6, PIERRE * 0.78); c.met(np.abs(q - 1.62) < 0.03, 3, PIERRE * 0.6)
    c.pan(m - 1.42, 3.2, m + 1.42, 3.42, 2, CLAIR * 0.92); c.pan(m - 0.9, 0.1, m + 0.9, 3.2, -3, CLAIR * 0.86); c.pan(m - 0.72, 0.1, m + 0.72, 3.0, -8, BOIS * 1.15)
    for s in (-1, 1):
        for y0, y1 in ((0.3, 1.1), (1.3, 2.7)): c.cadre(m + s * 0.36 - 0.24, y0, m + s * 0.36 + 0.24, y1, 0.04, -5, BOIS * 1.7)
    o = c.dist(m, 4.2); c.met(o < 0.62, 2, CLAIR); c.met(o < 0.44, -8, np.array([58, 64, 70.0])); c.pan(m - 0.16, 5.12, m + 0.16, 5.62, 11, CLAIR); c.moulures(((5.75, 5.9, 6), (5.9, 6.25, 12)))
    x0, x1, y0, y1 = F_AILE; c.cadre(x0, y0, x1, y1, 0.22, 7, CLAIR); c.pan(x0 - 0.3, y0 - 0.22, x1 + 0.3, y0, 10, CLAIR); c.croisee(x0, y0, x1, y1, 4, 6, clair=0.9); c.pan(m - 0.045, y0, m + 0.045, y1, 0, BLANC); c.pan(x0, y0 + 1.75, x1, y0 + 1.87, 0, BLANC)
    for a, b in ((0.0, 0.42), (L - 0.42, L)): c.pan(a, 0.8, b, 5.75, 6, CLAIR * 0.97); c.pan(a, 6.25, b, 10.3, 6, CLAIR * 0.97); c.pan(a, 5.3, b, 5.75, 10, CLAIR); chapiteau(c, a, b, 10.45, 0.6)
    entablement(c, L, 10.45, ZA); c.pan(0, ZA, L, ZA + 0.25, 6, CLAIR); c.pan(0, ZA + 0.25, L, ZB - 0.2, -7, PIERRE * 0.4); [c.pan(0.62 + 0.245 * k, ZA + 0.25, 0.76 + 0.245 * k, ZB - 0.2, 5, CLAIR) for k in range(17)]
    for a, b in ((0.0, 0.5), (L - 0.5, L)): c.pan(a, ZA + 0.2, b, ZB - 0.2, 8, CLAIR)
    c.pan(0, ZB - 0.2, L, ZB, 12, CLAIR); c.usure(0.14); c.coulures(10.45, 7, 0.16); c.coulures(5.75, 7, 0.14); return c.fin()


def pav():
    """Travée des pavillons : arcade vitrée, haute croisée, ordre colossal d'un demi-pilastre à chaque bord, jours carrés dans la frise."""
    c = Champ('pav', 922, PIERRE); L, m = 6.0, 3.0; c.mur(0.48, 1.25, 1.2, 0.3); c.pan(0, 0, L, 1.1, 9, PIERRE * 0.84); c.met((plein_cintre(c, m, 3.9) < 1.62) & (c.y > 0.3), 7, CLAIR)
    c.cintre(m, 1.28, 0.3, 3.9, 4, 5); c.pan(m - 0.18, 5.1, m + 0.18, 5.75, 12, CLAIR); c.moulures(((5.85, 6.05, 6), (6.05, 6.3, 11)))
    x0, x1, y0, y1 = F_PAV; c.pan(x0 - 0.4, 6.3, x1 + 0.4, y0 - 0.15, 4, CLAIR * 0.96); c.cadre(x0, y0, x1, y1, 0.26, 8, CLAIR); c.pan(x0 - 0.36, y0 - 0.2, x1 + 0.36, y0, 11, CLAIR); c.croisee(x0, y0, x1, y1, 4, 7, clair=0.85)
    c.pan(x0 - 0.4, y1 + 0.26, x1 + 0.4, y1 + 0.46, 12, CLAIR); c.pan(m - 0.045, y0, m + 0.045, y1, 0, BLANC * 0.97); c.guirlande((x0 + 0.1, 12.1), (x1 - 0.1, 12.1), 0.12, 0.13, 6)
    for a, b in ((0.0, 0.62), (L - 0.62, L)): c.pan(a, 1.1, b, 12.4, 8, CLAIR); c.pan(a, 1.1, b, 1.7, 13, CLAIR); [c.pan(a + 0.12 + 0.19 * k, 2.2, a + 0.18 + 0.19 * k, 11.0, 4, PIERRE * 0.74) for k in range(3)]; chapiteau(c, a, b, 12.4, 1.15)
    entablement(c, L, 12.4, ZP, 0.5); c.pan(m - 0.5, 13.0, m + 0.5, 13.65, -8, np.array([52, 56, 60.0])); c.cadre(m - 0.5, 13.0, m + 0.5, 13.65, 0.09, 8, CLAIR); c.usure(0.12); c.coulures(12.4, 8, 0.14); c.coulures(5.85, 7, 0.1); return c.fin()


def corps():
    """Fond du portique et entablement : porte, demi-lune, armes tenues par des palmes, pilastres derrière les colonnes, frise gravée."""
    c = Champ('corps', 923, PIERRE * 0.93); L, m = 17.5, 8.75; c.mur(0.5, 1.3, 1.1, 0.3); c.pan(0, 0, L, 1.0, 8, PIERRE * 0.8); x = np.abs(c.x - m)
    c.met((x < 1.95) & (c.y < 6.15), 5, CLAIR); c.met((x < 1.45) & (c.y < 5.6), -8, BOIS); c.pan(m - 2.2, 6.0, m + 2.2, 6.3, 12, CLAIR)
    for s in (-1, 1):
        for a, b in ((0.4, 1.5), (1.8, 3.6), (3.9, 5.3)): c.cadre(m + s * 0.72 - 0.5, a, m + s * 0.72 + 0.5, b, 0.05, -6, BOIS * 1.6)
    r = c.dist(m, 6.4); h = c.y > 6.4; c.met(h & (r < 1.75), 8, CLAIR); c.met(h & (r < 1.3), -5, PIERRE * 0.62); c.bosse(m, 7.0, 0.32, 0.45, 9, 3); c.bosse(m, 6.6, 0.6, 0.3, 7, 2); c.bosse(m, 9.05, 0.75, 0.85, 9, 4)
    for s in (-1, 1):
        c.acanthe(m + s * 0.9, 8.5, 1.2, math.pi / 2 - s * 0.7, 7); c.guirlande((m + s * 0.8, 9.7), (m + s * 2.0, 9.2), 0.35, 0.2, 5)
        for q in (2.75, 5.5): c.pan(m + s * q - 0.5, 1.0, m + s * q + 0.5, ZF, 5, CLAIR * 0.95); chapiteau(c, m + s * q - 0.5, m + s * q + 0.5, ZF, 1.1)
        a, b = sorted((m + s * 7.3, m + s * 8.75)); c.pan(a, 1.0, b, ZF, 9, CLAIR); chapiteau(c, a, b, ZF, 1.15); c.pan(m + s * 4.12 - 0.42, 2.4, m + s * 4.12 + 0.42, 5.4, -4, PIERRE * 0.7); c.pan(m + s * 4.12 - 0.42, 6.6, m + s * 4.12 + 0.42, 8.4, 5, CLAIR)
    # le fond est à l'ombre du portique : plus sombre que les colonnes, qui s'en détachent
    c.t[(x < 7.28) & (c.y < ZF)] *= 0.7; entablement(c, L, ZF, ZT, 0.55); g = np.random.RandomState(3)
    for k in range(52): u = 2.2 + 0.252 * k; c.pan(u, 11.32, u + 0.05 + 0.1 * g.rand(), 11.72, -3, PIERRE * 0.55) if k % 7 else None
    c.usure(0.12); c.coulures(ZF, 9, 0.12); return c.fin()


def cote():
    """Arrière-corps entre le portique et l'aile : deux pilastres colossaux, fenêtre basse, jour cintré, attique nu."""
    c = Champ('cote', 924, PIERRE * 0.96); L, m = 5.1, 2.55; c.mur(0.48, 1.25, 1.1, 0.3); c.pan(0, 0, L, 1.0, 8, PIERRE * 0.82); c.cadre(m - 0.65, 2.0, m + 0.65, 4.4, 0.2, 7, CLAIR); c.croisee(m - 0.65, 2.0, m + 0.65, 4.4, 2, 4); c.moulures(((5.85, 6.2, 8),))
    c.met((plein_cintre(c, m, 8.6) < 0.95) & (c.y > 7.1), 7, CLAIR); c.cintre(m, 0.7, 7.2, 8.6, 2, 3)
    for a, b in ((0.0, 0.95), (L - 0.95, L)): c.pan(a, 1.0, b, ZF, 8, CLAIR); chapiteau(c, a, b, ZF, 1.1)
    entablement(c, L, ZF, ZT, 0.5); c.pan(0.5, 13.5, L - 0.5, 15.0, 4, PIERRE * 1.02); c.moulures(((15.15, 15.3, 5), (15.3, ATTIQUE, 10))); c.usure(0.14); c.coulures(15.1, 8, 0.16); c.coulures(ZF, 8, 0.12); return c.fin()


def tympan():
    """Fronton : figures couchées et rinceaux de part et d'autre de l'horloge dorée."""
    c = Champ('tympan', 925, PIERRE * 0.8); m, y = 8.75, 1.45
    for s in (-1, 1): c.gars(m + s * 1.9, 0.1, 1.8, -s, 'assise', 5); c.gars(m + s * 3.7, 0.08, 1.2, -s, 'couchee', 4); [c.rinceau(m + s * (5.2 + 0.85 * k), 0.42, 0.34 - 0.07 * k, s, 5) for k in range(3)]
    c.t[c.z > 2] = CLAIR; r = c.dist(m, y); a = np.arctan2(c.y - y, c.x - m); c.met(r < 1.08, 7, CLAIR); c.met(r < 0.92, 5, np.array([44, 46, 54.0])); c.met((r < 0.92) & (r > 0.8), 9, DORE * 1.2); c.met((r > 0.52) & (r < 0.76) & (np.abs((a / math.pi * 6) % 1 - 0.5) > 0.36), 7, DORE * 1.25)
    c.met((r < 0.62) & ((np.abs(c.x - m) < 0.045) & (c.y > y) | (np.abs(c.y - y + (c.x - m) * 0.4) < 0.05) & (c.x > m)), 8, DORE * 1.3); return c.fin(ao=(5, 12))


def tambour():
    """Un huitième du tambour : baie cintrée, pilastres jumelés, frise, corniche."""
    c = Champ('tambour', 926, PIERRE); L, m = 6.6, 3.3; c.mur(0.48, 1.2, 1.0, 0.25); c.pan(0, 0, L, 0.7, 8, CLAIR * 0.95); c.met((plein_cintre(c, m, 5.1) < 1.8) & (c.y > 0.7), 7, CLAIR); c.cintre(m, 1.4, 0.9, 5.1, 5, 6); c.pan(m - 0.2, 6.4, m + 0.2, 7.05, 12, CLAIR)
    for a, b in ((0.08, 0.78), (L - 0.78, L - 0.08)): c.pan(a, 0.7, b, 7.5, 9, CLAIR); chapiteau(c, a, b, 7.5, 0.85)
    c.moulures(((7.5, 7.65, 5), (7.65, 7.9, 8))); [c.rinceau(1.5 + 0.9 * k, 8.3, 0.24, 1 if k % 2 else -1, 4) for k in range(5)]; c.pan(0, 8.75, L, 9.0, -4, PIERRE * 0.5); [c.pan(0.05 + 0.41 * k, 8.76, 0.23 + 0.41 * k, 9.0, 8, CLAIR) for k in range(16)]
    c.moulures(((9.0, 9.3, 10), (9.3, 10.0, 14))); c.usure(0.1); c.coulures(7.5, 7, 0.1); return c.fin()


def coupole():
    """Un huitième de la coupole : ardoise fine, deux côtes de plomb clair au droit des pilastres, chéneau au bas, lucarne dorée."""
    c = Champ('coupole', 927, BLEU); j = (c.y / 0.22).astype(int); i = (c.x / 0.26 + 0.5 * (j % 2)).astype(int); c.z = 3 * (1 - (c.y / 0.22) % 1); c.t = c.t * (0.82 + 0.36 * np.random.RandomState(4).rand(64, 64)[j % 64, i % 64])[..., None]; L, m = 6.6, 3.3
    for x in (0.62, L - 0.62): c.pan(x - 0.36, 0, x + 0.36, 9.6, 9, PLOMB); c.pan(x - 0.05, 0, x + 0.05, 9.6, 12, PLOMB * 1.08)
    c.pan(0, 0, L, 0.42, 10, PLOMB * 0.98); c.pan(0, 9.1, L, 9.6, 10, PLOMB); c.pan(m - 0.62, 4.3, m + 0.62, 5.7, 9, DORE); r = c.dist(m, 5.7); c.met((r < 0.62) & (c.y > 5.7), 9, DORE * 1.1); c.pan(m - 0.3, 4.55, m + 0.3, 5.6, -6, np.array([40, 44, 50.0])); return c.fin(ao=(4, 10))


def lanterne():
    """Un pan de la lanterne : baie cintrée entre deux montants de plomb rehaussés d'or."""
    c = Champ('lanterne', 928, PLOMB * 0.72); m = 1.2; c.cintre(m, 0.55, 0.9, 2.9, 2, 4); r = c.dist(m, 2.9); c.met((c.y > 2.9) & (r > 0.6) & (r < 0.74), 7, DORE)
    for x in (0.3, 2.1): c.pan(x - 0.16, 0.4, x + 0.16, 3.7, 8, PLOMB); c.pan(x - 0.2, 3.5, x + 0.2, 3.8, 10, DORE)
    c.pan(0, 0, 2.4, 0.4, 9, PLOMB); c.pan(0, 3.9, 2.4, 4.2, 6, DORE * 0.9); c.pan(0, 4.2, 2.4, 5.0, 12, PLOMB); return c.fin(ao=(4,))


def colonne():
    """Demi-tour d'une colonne lisse à base et chapiteau corinthien."""
    c = Champ('colonne', 929, CLAIR); L = 1.9; c.mur(1.1, 6.0, 0.8, 0.3); c.pan(0, 0, L, 0.35, 8, CLAIR); c.pan(0, 0.35, L, 0.65, 11, CLAIR); c.pan(0, 9.2, L, 9.32, 9, CLAIR); c.t[c.y > 9.32] *= 0.74
    for y, d in ((9.32, 0.0), (9.68, 0.5)): [c.acanthe((i + 0.5 + d) * L / 5, y, 0.55, math.pi / 2, 9) for i in range(-1, 6)]
    c.pan(0, 10.2, L, 10.4, 14, CLAIR); c.usure(0.12); return c.fin()


def lames():
    """Quatorze lames de bois du tablier, x en travers du pont : les sept premières grisées par le temps, les autres plus fraîches ; joints ouverts, vis aux bouts."""
    c = Champ('lames', 930, np.array([186, 156, 120.0])); g = np.random.RandomState(12); p = 0.2; j = np.clip((c.y / p).astype(int), 0, 13); v = (c.y / p) % 1; h, l = c.y.shape
    fil = sum(a * np.repeat(np.array([np.interp(np.arange(l), np.linspace(0, l, k), w) for w in g.randn(h // e + 1, k)]), e, 0)[:h] for a, k, e in ((0.02, 7, 4), (0.014, 16, 3), (0.018, 5, 9)))
    gris, frais = np.array([204, 188, 164.0]), np.array([216, 176, 134.0]); m = np.clip((np.arange(14) - 4.5) / 4 + g.uniform(-0.45, 0.45, 14), 0, 1); T = np.array([(gris * (1 - k) + frais * k) * q for k, q in zip(m, g.uniform(0.93, 1.07, 14))]); c.t = T[j] * (1 + fil)[..., None]; c.z = 8 * fil
    c.met((v < 0.045) | (v > 0.955), -4, np.array([58, 48, 40.0]))
    for k in range(14): [c.met(c.dist(x, p * (k + y)) < 0.009, -2, np.array([88, 80, 72.0])) for x in (0.1, 1.32, 2.54) for y in (0.28, 0.72)]
    c.met(c.x > 2.64 - 0.014, -4, np.array([58, 48, 40.0])); return c.fin(ao=(3,), suie=0.0, force=0.5)


FAB = dict(lames=lames, aile=aile, pav=pav, corps=corps, cote=cote, tympan=tympan, tambour=tambour, coupole=coupole, lanterne=lanterne, colonne=colonne)


# ------------------------------------------------------------------------------------------------ les volumes
class Palais(RU.Rue):
    COUPES = 0

    def travee(self, F, s, w, case, baie=None, pilastres=0.0, haut=None, creux=0.32):
        """Une travée : mur, croisée en vrai tableau, demi-pilastre en saillie à chaque bord sous `haut`. (a, za, b, zb) : rectangle de l'image, en mètres."""
        L, H = PIECES[case][:2]; k = w / L; p = pilastres; h = haut or H; Q = lambda a, za, b, zb, d=0.0: self.lame(F, s + a * k, s + b * k, za, d, zb, d, case, (a / L, za / H, b / L, zb / H))
        if baie:
            x0, x1, y0, y1 = baie; Q(p, 0, x0, h); Q(x1, 0, L - p, h); Q(x0, 0, x1, y0); Q(x0, y1, x1, h); Q(x0, y0, x1, y1, -creux)
            for v, q in ((x0, 1), (x1, -1)): self.flanc(F, s + v * k, 0, -creux, y0, y1, q, 'nu', (0, 0, 0.09, 0.8))
            for z, q in ((y0, 1), (y1, -1)): self.plat(F, s + x0 * k, s + x1 * k, -creux, 0, z, q, 'nu', (0, 0, 0.5, 0.09))
        else: Q(p, 0, L - p, h)
        if p:
            for a, b, v, q in ((0, p, p, 1), (L - p, L, L - p, -1)): Q(a, 0, b, h, 0.24); self.flanc(F, s + v * k, 0.24, 0, 0, h, q, 'nu', (0, 0, 0.07, 1))

    def corniche(self, F, za, zb, d, case, s0=0.0, s1=None, base=0.0):
        """Entablement de `case` peint de za à zb : architrave au nu, larmier en saillie, dessus."""
        s1 = F.L if s1 is None else s1; H = PIECES[case][1]; m, n = za + 0.6 * (zb - za), za + 0.78 * (zb - za)
        for z0, d0, z1, d1 in ((za, 0.02, m, 0.02), (m, 0.02, n, d), (n, d, zb, d)): self.lame(F, s0, s1, z0, base + d0, z1, base + d1, case, (0, z0 / H, 1, z1 / H))
        self.lame(F, s0, s1, zb, base + d, zb + 0.02, base - 0.3, 'nu', (0, 0, 1, 0.2), None, (0, 0, 1))

    def tour(self, C, r0, z0, r1, z1, n, case, v0, v1, pans=1, dec=0.0, seuil=0.22):
        """Anneau de n pans autour de C, normales lissées ; `pans` pans par image de `case`. Le côté que le soleil n'effleure qu'à peine est rangé avec le dos :
        il y reçoit le renvoi, sinon une bande noire séparait les deux lumières."""
        S = PA.VERS_SOLEIL; e = z1 - z0; g = r0 - r1; m = 1 / math.hypot(e, g); N = lambda a: (math.cos(a) * e * m, math.sin(a) * e * m, g * m)
        for i in range(n):
            a, b = dec + 2 * math.pi * i / n, dec + 2 * math.pi * (i + 1) / n; k = N((a + b) / 2); q = i % pans; P = lambda t, r, z: (C[0] + r * math.cos(t), C[1] + r * math.sin(t), z); lum = 'dos' if sum(x * y for x, y in zip(k, S)) <= seuil else 'soleil'
            M = getattr(self, lum); o = M.n(); M.face([P(a, r0, z0), P(b, r0, z0), P(b, r1, z1), P(a, r1, z1)], k, uv=[AR.uv(case, t / pans, v) for t, v in ((q, v0), (q + 1, v0), (q + 1, v1), (q, v1))])
            for j, t in enumerate((a, b, b, a)):
                w = N(t); l = sum(x * y for x, y in zip(w, S))
                if lum == 'dos' and l > -0.02: w = [x - (l + 0.02) * y for x, y in zip(w, S)]; f = math.sqrt(sum(x * x for x in w)); w = [x / f for x in w]
                M.a['normal'][(o + j) * 3:(o + j) * 3 + 3] = [w[0], w[2], -w[1]]


class Institut:
    def __init__(self, B, c):
        """`centre` de la coupole, `axe` : direction de l'est de l'édifice (mètres du jeu). L'ombre au sol tout de suite, les volumes à l'écriture."""
        self.B = B; l = B.FL.l; self.C = x, y = l(c['centre']); a = l((c['centre'][0] + c['axe'][0], c['centre'][1] + c['axe'][1])); self.R = Repere(B.V, x, y, math.atan2(a[1] - y, a[0] - x), B.solide)
        for q, h in (([(-65.1, -9), (-44.95, -9), (-44.95, 39), (-65.1, 39)], 19), ([(44.95, -9), (65.1, -9), (65.1, 39), (44.95, 39)], 19), ([(-9, -9), (9, -9), (9, 14.3), (-9, 14.3)], 24),
                     ([(-45, -4), (45, -4), (45, 22.7), (34.1, 22.7), (23.15, 9.8), (13.85, 6.2), (-13.85, 6.2), (-23.15, 9.8), (-34.1, 22.7), (-45, 22.7)], 12)): B.ombre_poly([self.R.p(*p) for p in q], h)

    def chaine(self, pts, sens):
        """Fronts de point en point, le dehors vers le pont ; `sens` -1 : la moitié ouest, en miroir."""
        return RU.chaine([self.R.p(s * sens, t) for s, t in pts][::sens])

    def vase(self, s, t, z):
        x, y = self.R.p(s, t)
        for r0, r1, a, b in ((0.42, 0.42, 0, 0.5), (0.2, 0.52, 0.5, 1.25), (0.52, 0.16, 1.25, 1.75), (0.24, 0.0, 1.75, 2.3)): self.B.V.prisme(x, y, r0, r1, z + a, z + b, 6, VASE)

    def souche(self, s, t, l, z0, z1):
        self.R.bloc(s - l / 2, t - 0.4, s + l / 2, t + 0.4, z0, z1, BRIQUE, 'snoe'); self.R.bloc(s - l / 2 - 0.1, t - 0.5, s + l / 2 + 0.1, t + 0.5, z1, z1 + 0.25, VASE, 'hbsnoe')

    def pavillon(self, P, sens):
        """Pavillon carré : trois travées sur le quai et sur la place, le long flanc au dehors, comble brisé d'ardoise, lucarnes, vases et souches."""
        L = self.chaine(PAVILLON, sens); X = [38.5, 64.6, -9.0]
        for F in L:
            n = 3 if F.L < 30 else 8; w = F.L / n
            for i in range(n): P.travee(F, w * i, w, 'pav', F_PAV if n == 3 else None, 0.62, 12.4)
            for i in range(n): P.corniche(F, 12.4, ZP, 0.75, 'pav', w * i, w * (i + 1), base=0.22)
        d, b, c = X; a = 45.4; K = ((0.0, ZP), (2.9, 20.2), (4.4, 21.2)); R = self.R; coins = lambda e: [(a + e, c + e), (b - e, c + e), (b - e, d - e), (a + e, d - e)]
        for (e, z0), (f, z1) in zip(K, K[1:]):
            q, r = coins(e), coins(f)
            for i, (x, y) in ((1, (1, 0)), (2, (0, 1)), (3, (-1, 0))):
                j = (i + 1) % 4; m = max(1, round(math.dist(q[i], q[j]) / 6)); M = lambda A, E, t, z: (*R.p((A[0] + (E[0] - A[0]) * t) * sens, A[1] + (E[1] - A[1]) * t), z)
                for g in range(m): P.face([M(q[i], q[j], g / m, z0), M(q[i], q[j], (g + 1) / m, z0), M(r[i], r[j], (g + 1) / m, z1), M(r[i], r[j], g / m, z1)], (*R.v(x * sens, y), (f - e) / (z1 - z0)), [AR.uv('ardoise', *h) for h in ((0, 0), (1, 0), (1, 0.95), (0, 0.95))])
        R.plan([(s * sens, t, 21.2) for s, t in coins(4.4)], METAL, (0, 0, 1))
        for F in L:
            n = 3 if F.L < 30 else 6; w = F.L / n
            for g in range(n):
                s = w * (g + 0.5)
                # la travée du fond bute dans le comble de l'aile : pas de lucarne
                if F.L < 17 and g == (n - 1 if sens > 0 else 0): continue
                P.pan(F, s - 0.75, 16.2, s + 0.75, 18.3, -1.05, 'lucarne'); [P.flanc(F, s + 0.75 * e, -1.05, -2.3, 16.2, 18.1, e, 'ardoise', (0, 0, 0.2, 0.5)) for e in (-1, 1)]; P.plat(F, s - 0.8, s + 0.8, -2.4, -1.0, 18.25, 1, 'ardoise', (0, 0, 0.3, 0.3))
        for s in (45.4, 51.7, 58.4, 64.6): self.vase(s * sens, 38.7, ZP)
        for t in (33.4, 28.2, 23.4): self.vase(45.3 * sens, t, ZP); self.vase(64.8 * sens, t, ZP)
        self.souche(50.2 * sens, 12, 1.8, 18, 24.0); self.souche(60 * sens, 27, 1.8, 18, 23.6)

    def aile(self, P, sens):
        """Aile courbe et sa partie droite : une travée par front, corniche, balustrade, comble bas à lucarnes, souches."""
        H = PIECES['aile'][1]; nu = (0, 0, 1, 0.1); haut = (0, 0, 1)
        for F in self.chaine((PAVILLON[-1], (39.5, 22.75), *COURBE), sens):
            P.travee(F, 0, F.L, 'aile', F_AILE, 0.42, 10.45); P.corniche(F, 10.45, ZA, 0.5, 'aile', base=0.18); P.lame(F, 0, F.L, ZA, 0.2, ZB, 0.2, 'aile', (0, ZA / H, 1, 1)); P.lame(F, 0, F.L, ZB, 0.26, ZB + 0.02, -0.35, 'nu', nu, None, haut)
            P.lame(F, 0, F.L, 5.72, 0.04, 6.25, 0.3, 'aile', (0, 5.72 / H, 1, 6.25 / H)); P.lame(F, 0, F.L, 6.25, 0.3, 6.27, 0, 'nu', nu, None, haut); P.lame(F, 0, F.L, 11.7, -1.6, 14.6, -4.6, 'ardoise', (0, 0, 1, 0.9))
            c = F.L / 2; P.pan(F, c - 0.6, 12.4, c + 0.6, 14.0, -1.9, 'lucarne'); P.plat(F, c - 0.7, c + 0.7, -3.8, -1.8, 14.0, 1, 'ardoise', (0, 0, 0.3, 0.3))
        for s, t in ((40.5, 18.6), (31.5, 11.5), (21.5, 4.2)): self.souche(s * sens, t, 1.5, 13.0, 16.6)

    def corps(self, P):
        """Corps central : portique à quatre colonnes entre deux massifs, fronton à l'horloge, arrière-corps, attique, perron."""
        F = self.chaine(((8.75, 12.4), (-8.75, 12.4)), 1)[0]; L = F.L; m = L / 2; H = PIECES['corps'][1]; W = PIECES['cote'][0]; av = 1.75; P.lame(F, 0, L, 0, 0, ZF, 0, 'corps', (0, 0, 1, ZF / H))
        for s in (0.72, L - 0.72): a, b = s - 0.72, s + 0.72; P.lame(F, a, b, 0, 0.9, ZF, 0.9, 'corps', (a / L, 0, b / L, ZF / H)); [P.flanc(F, v, 0.9, 0, 0, ZF, e, 'cote', (0, 0, 0.18, ZF / ATTIQUE)) for v, e in ((a, -1), (b, 1))]
        for q in (-5.5, -2.75, 2.75, 5.5): s = m + q; P.colonne(F, s, 1.1, 0.58, 0.9, ZF, 9, fin=0.9); P.bloc(F, s - 0.72, s + 0.72, 0.35, 1.85, 0.0, 0.9, 'nu', (0, 0, 0.4, 0.25))
        P.plat(F, 0, L, 0, av, ZF, -1, 'nu', (0, 0, 1, 0.3), 'ombre'); P.corniche(F, ZF, ZT, 0.6, 'corps', base=av)
        for v, e in ((0, -1), (L, 1)): P.flanc(F, v, av, -6, ZF, ZT, e, 'nu', (0, 0, 1, 0.7)); P.flanc(F, v + 0.55 * e, av + 0.55, -5, ZT - 0.5, ZT, e, 'nu', (0, 0, 1, 0.12))
        # fronton : tympan en creux, corniches rampantes en saillie, toit derrière
        z = 3.1; f = z / (m + 0.5); A = lambda s, d, h: F.P(s, ZT + z - abs(s - m) * f + h, d); P.face([F.P(0, ZT, av + 0.05), F.P(L, ZT, av + 0.05), F.P(m, ZT + z, av + 0.05)], F.v(0, 1), [AR.uv('tympan', 0.02, 0), AR.uv('tympan', 0.98, 0), AR.uv('tympan', 0.5, 0.96)]); N = [AR.uv('nu', *w) for w in CARRE]
        for s, e in ((-0.55, -1), (L + 0.55, 1)):
            for i in range(4):
                a, b = s + (m - s) * i / 4, s + (m - s) * (i + 1) / 4; bande = lambda d0, h0, d1, h1, v, lum=None: P.face([A(a, d0, h0), A(b, d0, h0), A(b, d1, h1), A(a, d1, h1)], v, N, lum)
                bande(av + 0.62, 0.05, av + 0.62, 0.55, F.v(0, 1)); bande(av, 0.0, av + 0.62, 0.05, F.v(-e * f, 0, -1), 'ombre'); bande(av + 0.3, -0.2, av + 0.3, 0.02, F.v(0, 1))
            P.face([A(s, av + 0.62, 0.55), A(m, av + 0.62, 0.55), A(m, -5, 0.55), A(s, -5, 0.55)], F.v(e * f, 0, 1), [AR.uv('ardoise', *w) for w in ((0, 0), (1, 0), (1, 0.9), (0, 0.9))])
        for sens in (1, -1):
            for g in self.chaine(((13.85, 6.2), (13.85, 7.3), (8.75, 7.3), (8.75, 12.4)), sens):
                if g.L < 2: P.lame(g, 0, g.L, 0, 0, ATTIQUE, 0, 'cote', (0, 0, g.L / W, 1)); continue
                P.travee(g, 0, g.L, 'cote', None, 0.95, ZF); P.corniche(g, ZF, ZT, 0.6, 'cote', base=0.22); P.lame(g, 0, g.L, ZT, 0, ATTIQUE, 0, 'cote', (0, ZT / ATTIQUE, 1, 1)); P.lame(g, 0, g.L, 15.2, 0.3, ATTIQUE, 0.3, 'cote', (0, 15.2 / ATTIQUE, 1, 1))
        P.lame(F, 0, L, ZT, -2.2, ATTIQUE, -2.2, 'cote', (0.2, ZT / ATTIQUE, 0.8, 1)); P.plat(F, -5.1, L + 5.1, -14, -2.2, ATTIQUE, 1, 'nu', (0, 0, 1, 1))
        for i in range(3): e = 0.38 * (2 - i); self.R.bloc(-7.2 - e, 12.4, 7.2 + e, 14.6 + e, 0.14 * i, 0.14 * (i + 1), MARCHE, 'hnoe')

    def dome(self, P):
        """Tambour de vingt-quatre pans, coupole galbée à seize côtes, lanterne, boule et girouette ; le drapeau à la baie du milieu."""
        C, d, R, V = self.C, self.R.rot + math.pi / 8, self.R, self.B.V; T = lambda *a, **k: P.tour(C, *a, dec=d, **k); z = TAMBOUR
        T(9.3, ATTIQUE - 0.4, 9.3, z, 24, 'nu', 0.1, 0.4, pans=3); T(9.3, z, R_T, z + 0.02, 24, 'nu', 0, 0.2, pans=3); T(R_T, z, R_T, z + 9.0, 24, 'tambour', 0, 0.9, pans=3); T(R_T, z + 8.7, R_C, z + 9.2, 24, 'tambour', 0.87, 0.92, pans=3); T(R_C, z + 9.2, R_C, z + 9.7, 24, 'tambour', 0.92, 0.99, pans=3); T(R_C, z + 9.7, 8.6, COUPOLE, 24, 'nu', 0, 0.2, pans=3)
        # galbe relevé sur la photo de face : presque droit au départ, terrasse de la lanterne à un quart du rayon
        G = [(8.6, COUPOLE), (8.45, 27.9), (7.95, 29.4), (7.05, 30.9), (5.75, 32.2), (4.1, 33.2), (2.2, LANTERNE)]; l = [0.0]
        for a, b in zip(G, G[1:]): l.append(l[-1] + math.dist(a, b))
        for i, (a, b) in enumerate(zip(G, G[1:])): T(*a, *b, 24, 'coupole', l[i] / l[-1], l[i + 1] / l[-1], pans=3, seuil=0.3)
        for a, b, v in (((2.25, 33.7), (2.25, 34.5), (0.84, 1)), ((2.25, 34.5), (1.4, 34.55), (0.9, 1)), ((1.4, 34.2), (1.4, 38.4), (0, 0.84)), ((1.4, 38.2), (1.85, 38.5), (0.78, 0.84)), ((1.85, 38.5), (1.85, 38.8), (0.84, 0.95))): T(*a, *b, 8, 'lanterne', *v)
        for a, b in (((1.75, 38.8), (1.45, 39.8)), ((1.45, 39.8), (0.7, 40.5)), ((0.7, 40.5), (0.25, 40.9))): T(*a, *b, 8, 'coupole', 0.5, 0.8)
        for r0, r1, a, b in ((0.3, 0.36, 40.9, 41.3), (0.36, 0.05, 41.3, 41.8)): V.prisme(*C, r0, r1, a, b, 6, OR)
        V.prisme(*C, 0.05, 0.03, 41.8, 45.2, 4, METAL); [R.bloc(-0.7, -0.03, 0.7, 0.03, h, h + 0.07, METAL, 'hbsn') for h in (43.0, 44.2)]
        for i, c in enumerate(((52, 74, 140), (236, 234, 228), (196, 52, 56))): a, b = 0.75 - 0.5 * i, 0.25 - 0.5 * i; R.plan([(a, R_T + 0.35, 20.2), (b, R_T + 0.35, 20.2), (b, R_T + 0.35, 22.4), (a, R_T + 0.35, 22.4)], c, (0, 1, 0))

    def tablier(self, P, g):
        """Platelage de la passerelle `g` (`style.fleuve.ponts`, clé `feuille`) : panneaux de huit lames en travers, deux files de chaque côté du joint d'axe,
        chacun lu à une autre hauteur de l'image et retourné au hasard."""
        l = self.B.FL.l; A, E = l(g['axe'][0]), l(g['axe'][1]); L = math.dist(A, E); R = Repere(self.B.V, *A, math.atan2(E[1] - A[1], E[0] - A[0])); W = (g['large'] / 2 - 0.22) / 2; n = round(L / 1.6); p = L / n; r = np.random.RandomState(8)
        for i in range(n):
            k = r.randint(0, 7)
            for j in range(-2, 2):
                q = (k + r.randint(-1, 2)) % 7; v = [q / 14, (q + 8) / 14][::r.choice((-1, 1))]; h = [0.004, 0.996][::1 if j in (-2, 1) else -1]
                P.face([(*R.p(p * a, W * b), SLAB_H) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))], (0, 0, 1), [AR.uv('lames', h[b], v[a]) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], 'soleil')

    def rendre(self, nom):
        """(mailles, textures, matières). La feuille du lieu est déjà peinte : celle-ci prend sa place dans `atlas_rivoli`, puis la lui rend."""
        avant = AR.H, AR.FAB, AR.MATS; AR.H = HAUTEUR; AR.FAB = {**AR.FAB, **FAB}; AR.MATS = {**AR.MATS, 'coupole': Toile.MAT, 'lames': Toile.MAT, 'lanterne': Toile.MAT}; AR.preparer(nom, PIECES); P = Palais(self.B.O)
        for sens in (1, -1): self.pavillon(P, sens); self.aile(P, sens)
        self.corps(P); self.dome(P); [self.tablier(P, g) for g in self.B.FL.c.get('ponts', []) if 'feuille' in g]; T = AR.textures(); AR.H, AR.FAB, AR.MATS = avant
        # comble de la bibliothèque, derrière l'aile est
        self.R.plan([(21, 5, 13.5), (47, 9, 13.5), (47, 3, 18.6), (23, -1, 18.6)], (92, 98, 108), (0, 1, 0.8))
        for t in T: t['nom'] = t['nom'].replace('rue', 'institut')
        X = {'map': 'institut', 'roughnessMap': 'institut-m', 'metalnessMap': 'institut-m'}; m = [dict(nom='z-institut', base='t38-vitres', tex=X, coul=[1, 1, 1], plein=1), dict(nom='z-institut-dos', base='t38-vitres', tex=X, coul=list(PA.RENVOI), plein=1)]
        return [dict(nom=nom + '-institut', mat='z-institut', m=P.soleil), dict(nom=nom + '-institut-dos', mat='z-institut-dos', m=RI.souder(P.dos, P.ombre))], T, m
