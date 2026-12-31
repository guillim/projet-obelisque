"""T825, `style.facade_cite` : les façades de l'île de la Cité, posées sur les côtés de volumes que `fleuve.masses` et `fleuve.rangees` laissent nus (`cotes`,
docs/lieux/fiche.md). Trois sortes de côtés : un palais (`rangs` de travées dessinées entières, dont les baies sont percées en vrai retrait), une maison
(`facade_dauphine`, avec ses rez-de-chaussée prêts à recevoir `numeros/`), un immeuble lointain (`loin`, peint, combles à lucarnes). Aucune photo : les
dessins suivent des photos libres (Panoramax, automne 2024 et 2025), hauteurs d'étage supposées. Le dehors d'un front est à droite."""
import math

import numpy as np

import atlas_rivoli as AR
import boutiques_dauphine as BD
import facade_dauphine as FD
import numeros
import rive_gauche as RG
import rivoli as RI
import rue_arcades as RU
from atlas_rivoli import CLAIR, PIERRE, VERRE, Champ
from facade_dauphine import CREUX, PIED, SAILLIE, K

HAUTEUR = 1280                                                                  # de la feuille : 1024 x 1280 et ses mips
BLOND, GRIS, OR, FER, NOIR = K(236, 222, 194), K(206, 197, 178), K(214, 172, 78), K(52, 54, 56), K(44, 45, 48)
# travées : largeur et hauteur de la case, et la baie percée : ('r', x0, x1, bas, haut) ou ('a', milieu, demi-largeur, bas, naissance de l'arc)
BAIES = dict(q_rez=('r', 1.6, 3.0, 1.35, 3.95), q_porte=('r', 1.5, 3.1, 0.0, 3.3), q_noble=('r', 1.5, 3.1, 1.35, 5.0), q_niche=None, q_arc=('a', 2.3, 1.1, 1.1, 4.6), q_att=('r', 1.65, 2.95, 0.85, 2.05),
             b_rez=('a', 2.5, 1.2, 0.0, 3.0), b_haut=('a', 2.5, 1.35, 1.25, 6.3), b_col=('r', 1.75, 3.25, 1.2, 4.9), c_rez=('a', 2.3, 1.25, 0.95, 3.1), c_et=('r', 1.6, 3.0, 0.95, 4.0))
TRAVEES = dict(q_rez=(4.6, 5.4, 40), q_porte=(4.6, 5.4, 38), q_noble=(4.6, 7.2, 40), q_niche=(4.6, 7.2, 40), q_arc=(4.6, 7.2, 38), q_att=(4.6, 3.2, 38), b_rez=(5.0, 6.0, 38), b_haut=(5.0, 11.2, 33), b_col=(5.0, 11.2, 33), c_rez=(4.6, 6.0, 38), c_et=(4.6, 5.6, 38))
MAISONS = ('crep', 'gris', 'pier', 'ocre')
LOIN = ('r_quai1', 'r_quai4', 'r_quai2', 'r_quai5')
GARDES = ('b_petits', 'b_grands', 'b_gris', 'b_store', 'garde', 'z_refend', 'z_enduit', 'h_bois', 'h_baie', 'h_nuit', 'garage', *('v_' + k for k in FD.VITRINES), 'corniche', 'l_pierre', 'tableau', 'persienne', 'toile_vin', 'toile_blanche', 'lucarne', 'souche', 'ardoise', 'nu', 'porte')
PIECES = {**TRAVEES, **{n: (*FD.PIECES[n][:2], round(FD.PIECES[n][2] * 0.86)) for n in (*(p + f for f in MAISONS for p in ('t_', 'a_')), *GARDES)}, **{n: RG.MORCEAUX[n] for n in LOIN}, 'r_comble': (6.6, 4.6, 14),
          'colonne': (1.6, 9.0, 30), 'balustre': (4.0, 1.0, 36), 'horloge': (5.0, 3.0, 34)}


# ------------------------------------------------------------------ images
def bossage(c, y0, y1, h, bloc=1.4, joint=0.62, prof=5):
    """Bossages continus : rangs de `h` m, refend creusé sombre, joints montants décalés à peine visibles."""
    q = (c.y >= y0) & (c.y < y1); v = ((c.y - y0) / h) % 1; j = ((c.y - y0) / h).astype(int); r = q & (v < 0.085); c.z[q] += prof * np.sin(np.pi * np.clip(v, 0, 1))[q] ** 0.35; c.t[r] *= joint
    m = q & (((c.x / bloc + 0.5 * (j % 2)) % 1) < 0.018); c.t[m] *= 0.82; g = np.random.RandomState(5).rand(64, 64)[j % 64, (c.x / bloc + 0.5 * (j % 2)).astype(int) % 64]; c.t[q] *= (0.95 + 0.09 * g)[q][:, None]


def claveaux(c, cx, w, y0, ys, e, n, z=6, t=CLAIR):
    """Arc à claveaux rayonnants et ses piédroits, autour d'une baie cintrée."""
    r = c.dist(cx, ys); a = np.arctan2(c.y - ys, c.x - cx) / math.pi; q = (c.y >= ys) & (r > w) & (r < w + e); c.met(q, z, t); c.met(q & (np.abs((a * n + 0.5) % 1 - 0.5) < 0.05), z - 5, t * 0.62); c.met((c.y >= y0) & (c.y < ys) & (np.abs(c.x - cx) > w) & (np.abs(c.x - cx) < w + e), z, t)


def barreaux(c, x0, y0, x1, y1, pas=0.17):
    q = (c.x > x0) & (c.x < x1) & (c.y > y0) & (c.y < y1); c.met(q & ((((c.x - x0) / pas) % 1) < 0.2), 0, FER * 0.8); [c.met(q & (np.abs(c.y - y) < 0.03), 1, FER * 0.8) for y in (y0 + 0.5, y1 - 0.45)]; c.v &= ~(q & ((((c.x - x0) / pas) % 1) < 0.2))


def pied(c, h=0.95, k=0.8): c.pan(0, 0, c.L, h, 9, CLAIR * k); c.pan(0, h, c.L, h + 0.1, 11, CLAIR * (k + 0.1))


def bandeau(c, y0, y1, z=10): c.pan(0, y0, c.L, y1, z, CLAIR); c.pan(0, y0 - 0.12, c.L, y0, -1, c.t[0, 0] * 0.6); c.pan(0, y1 - 0.09, c.L, y1, z + 5, CLAIR * 1.03)


def finir(c, u=0.12, suie=0.12): c.usure(u); c.t *= (0.86 + 0.14 * np.clip(c.y / 1.6, 0, 1))[..., None]; c.coulures(c.HT - 0.3, 9, suie); return c.fin()


def q_rez(porte=False):
    """Rez-de-chaussée du quai : bossages continus, soubassement, croisée à barreaux ; `porte` : porte à deux vantaux sous une trophée dorée."""
    c = Champ('q_porte' if porte else 'q_rez', 700 + porte, BLOND); bossage(c, 0, 5.0, 0.5); pied(c, 0.95, 0.84); _, x0, x1, y0, y1 = BAIES[c.nom]
    if porte:
        c.cadre(x0, 0, x1, y1, 0.28, 8, CLAIR); b = K(64, 52, 46); c.pan(x0, 0, x1, y1, -8, b); [c.cadre(x0 + 0.12 + 0.76 * k, y + 0.12, x0 + 0.66 + 0.76 * k, y + h, 0.05, -5, b * 1.45) for k in (0, 1) for y, h in ((0.1, 0.85), (1.15, 1.9))]; c.pan(2.28, 0, 2.32, y1, -9, b * 0.4); c.pan(x0 - 0.45, y1 + 0.3, x1 + 0.45, y1 + 0.55, 12, CLAIR)
        c.bosse(2.3, 4.35, 0.42, 0.6, 9, 4); [c.acanthe(2.3 + s * 0.35, 4.0, 0.6, math.pi / 2 - s * 0.9, 9) for s in (-1, 1)]; c.t[(c.z > 6) & (c.y > y1 + 0.6) & (np.abs(c.x - 2.3) < 1.0)] = OR
    else:
        for k in range(7): a = (k - 3) * 0.23; q = (c.y > y1) & (c.y < y1 + 0.62) & (np.abs(c.x - 2.3 - a * (1.0 + (c.y - y1) * 0.55)) < 0.105); c.met(q, 7, CLAIR)
        c.croisee(x0, y0, x1, y1, 2, 4); barreaux(c, x0, y0, x1, y1); c.pan(x0 - 0.2, y0 - 0.2, x1 + 0.2, y0, 10, CLAIR)
    bandeau(c, 5.02, 5.4); return finir(c, 0.15)


def cadre_noble(c, x0, y0, x1, y1):
    """Croisée noble : chambranle, crossettes, frise, corniche sur consoles, appui à feston."""
    c.cadre(x0, y0, x1, y1, 0.24, 8, CLAIR); c.cadre(x0, y0, x1, y1, 0.08, 11, CLAIR * 0.94); c.pan(x0 - 0.34, y1 - 0.15, x1 + 0.34, y1 + 0.24, 7, CLAIR); c.croisee(x0, y0, x1, y1, 2, 4); c.pan(x0 - 0.1, y1 + 0.24, x1 + 0.1, y1 + 0.52, 3, CLAIR * 0.92)
    c.rinceau(2.3 - 0.35, y1 + 0.38, 0.13, -1, 4); c.rinceau(2.3 + 0.35, y1 + 0.38, 0.13, 1, 4); c.pan(x0 - 0.45, y1 + 0.52, x1 + 0.45, y1 + 0.66, 11, CLAIR); c.pan(x0 - 0.52, y1 + 0.66, x1 + 0.52, y1 + 0.76, 15, CLAIR); c.pan(x0 - 0.42, y1 + 0.42, x1 + 0.42, y1 + 0.52, -1, PIERRE * 0.55)
    c.pan(x0 - 0.36, y0 - 0.18, x1 + 0.36, y0, 12, CLAIR); [c.pan(x - 0.09, y0 - 0.45, x + 0.09, y0 - 0.18, 9, CLAIR) for x in (x0 - 0.18, x1 + 0.18)]; c.guirlande((x0 + 0.05, y0 - 0.28), (x1 - 0.05, y0 - 0.28), 0.34, 0.07, 5)


def q_noble():
    c = Champ('q_noble', 703, BLOND); c.mur(0.5, 1.5, 0.7, 0.16); cadre_noble(c, *[BAIES['q_noble'][k] for k in (1, 3, 2, 4)]); bandeau(c, 6.85, 7.2, 7); return finir(c)


def q_niche():
    """Trumeau large à niche : figure drapée sur une console, sous un petit fronton."""
    c = Champ('q_niche', 704, BLOND); c.mur(0.5, 1.5, 0.7, 0.16); m = 2.3; c.cadre(1.45, 1.4, 3.15, 5.0, 0.2, 8, CLAIR); q = c.arche(m, 0.72, 1.6, 4.0); c.met(q, -6, PIERRE * 0.62); c.t[q] *= (0.75 + 0.35 * np.clip((c.x - 1.6) / 1.4, 0, 1))[q][:, None]
    s = c.z.copy(); c.gars(m, 1.75, 2.75, 1, 'debout', 2); c.t[(c.z > s + 0.5) & (c.y > 1.7)] = CLAIR; c.pan(1.6, 1.4, 3.0, 1.72, 11, CLAIR); c.pan(1.25, 5.2, 3.35, 5.36, 13, CLAIR); q = (c.y > 5.36) & (c.y < 5.36 + 0.62 * (1 - np.abs(c.x - m) / 1.1)); c.met(q, 8, CLAIR * 0.95)
    c.pan(1.75, 1.0, 2.85, 1.4, 7, CLAIR); c.pan(1.95, 0.65, 2.65, 1.0, 5, CLAIR); bandeau(c, 6.85, 7.2, 7); return finir(c)


def q_arc():
    """Grande baie en plein cintre entre deux pilastres, mascaron à la clé."""
    c = Champ('q_arc', 705, BLOND); c.mur(0.5, 1.5, 0.7, 0.14); _, m, w, y0, ys = BAIES['q_arc']; claveaux(c, m, w, y0, ys, 0.3, 13, 8); c.cintre(m, w, y0, ys, 4, 5); c.pan(m - w - 0.3, ys - 0.12, m - w, ys + 0.1, 11, CLAIR); c.pan(m + w, ys - 0.12, m + w + 0.3, ys + 0.1, 11, CLAIR); c.tete(m, ys + w + 0.2, 0.26, 6)
    for x in (0.0, 4.6): c.pan(x - 0.42, 0.3, x + 0.42, 6.5, 8, CLAIR); c.pan(x - 0.5, 0, x + 0.5, 0.5, 11, CLAIR); c.pan(x - 0.52, 6.15, x + 0.52, 6.5, 12, CLAIR); c.pan(x - 0.24, 0.8, x + 0.24, 5.8, 6, CLAIR * 0.95)
    c.pan(m - w - 0.2, y0 - 0.2, m + w + 0.2, y0, 11, CLAIR); [c.pan(m - w + 0.12 + 0.27 * k, 0.22, m - w + 0.26 + 0.27 * k, y0 - 0.2, 7, CLAIR) for k in range(8)]; bandeau(c, 6.7, 7.2, 9); return finir(c)


def q_att():
    """Attique : frise de rinceaux, petite croisée carrée."""
    c = Champ('q_att', 706, BLOND); c.mur(0.5, 1.5, 0.6, 0.14); _, x0, x1, y0, y1 = BAIES['q_att']; c.cadre(0.35, 0.55, 4.25, 2.35, 0.06, 4, CLAIR); [c.rinceau(2.3 + s * 1.35, 1.35, 0.4, s, 5, 1.8) for s in (-1, 1)]; [c.acanthe(2.3 + s * 1.8, 0.9, 0.5, math.pi / 2, 5) for s in (-1, 1)]
    c.cadre(x0, y0, x1, y1, 0.15, 8, CLAIR); c.pan(x0 - 0.2, y0 - 0.14, x1 + 0.2, y0, 9, CLAIR); c.croisee(x0, y0, x1, y1, 2, 2); c.pan(0, 2.7, 4.6, 2.86, 7, CLAIR); c.pan(0, 2.86, 4.6, 3.2, -1, BLOND * 0.7); return finir(c, 0.1, 0.08)


def b_rez():
    """Rez-de-chaussée du boulevard : arcade dans un mur de bossages carrés, grille à mi-hauteur, bandeau fort."""
    c = Champ('b_rez', 707, GRIS); bossage(c, 0, 5.5, 0.55, 1.1, 0.5, 8); m = 2.5; _, m, w, y0, ys = BAIES['b_rez']; claveaux(c, m, w, y0, ys, 0.55, 11, 10, GRIS * 1.04); c.cintre(m, w, 0.0, ys, 4, 5); q = c.arche(m, w, 0, ys) & (c.y < 1.1); c.met(q, -5, GRIS * 0.62); c.v &= ~q
    c.pan(m - 0.2, ys + w - 0.05, m + 0.2, ys + w + 0.75, 14, CLAIR * 0.94); pied(c, 0.7, 0.66); q = c.arche(m, w, 0, ys) & (c.y < 0.8); c.met(q, -5, GRIS * 0.55); c.pan(0, 5.5, 5, 5.72, 9, GRIS * 1.05); c.pan(0, 5.72, 5, 6.0, 14, GRIS * 1.08); c.pan(0, 5.38, 5, 5.5, -1, GRIS * 0.5); return finir(c, 0.2, 0.2)


def b_haut():
    """Grande baie en plein cintre du boulevard, sur deux étages, table sculptée au-dessus."""
    c = Champ('b_haut', 708, GRIS); c.mur(0.55, 1.5, 1.0, 0.1); _, m, w, y0, ys = BAIES['b_haut']; claveaux(c, m, w, y0, ys, 0.42, 15, 7, GRIS * 1.05); c.cintre(m, w, y0, ys, 4, 7); c.pan(m - w, 4.0, m + w, 4.25, -3, K(128, 124, 112)); c.v &= c.z < -3.5
    for x in (0.0, 5.0): c.pan(x - 0.5, 0, x + 0.5, 0.7, 11, GRIS * 1.05); c.pan(x - 0.4, 0.7, x + 0.4, 9.9, 8, GRIS * 1.03); c.pan(x - 0.52, 9.5, x + 0.52, 9.95, 12, GRIS * 1.07)
    c.pan(m - w - 0.42, ys - 0.12, m - w, ys + 0.14, 11, GRIS * 1.08); c.pan(m + w, ys - 0.12, m + w + 0.42, ys + 0.14, 11, GRIS * 1.08); c.tete(m, ys + w + 0.25, 0.28, 6); c.pan(m - 1.6, y0 - 0.25, m + 1.6, y0, 11, GRIS * 1.06); [c.pan(m - 1.42 + 0.31 * k, 0.2, m - 1.24 + 0.31 * k, y0 - 0.25, 7, GRIS) for k in range(10)]
    c.cadre(m - 1.3, 8.7, m + 1.3, 9.6, 0.08, 5, GRIS * 1.05); c.guirlande((m - 1.1, 9.4), (m + 1.1, 9.4), 0.4, 0.09, 5); c.pan(0, 10.1, 5, 10.4, 7, GRIS * 1.05); c.pan(0, 10.4, 5, 11.2, 2, GRIS * 0.93); [c.bosse(0.5 + k, 10.8, 0.2, 0.2, 5, 2) for k in range(5)]; return finir(c, 0.2, 0.22)


def b_col():
    """Entrecolonnement du boulevard : deux croisées l'une sur l'autre, balustrade, le mur sombre dans l'ombre de l'ordre."""
    c = Champ('b_col', 709, GRIS * 0.93); c.mur(0.55, 1.5, 1.0, 0.1); _, x0, x1, y0, y1 = BAIES['b_col']
    for a, b, r in ((y0, y1, 4), (6.3, 9.0, 3)): c.cadre(x0, a, x1, b, 0.24, 8, GRIS * 1.05); c.croisee(x0, a, x1, b, 2, r); c.pan(x0 - 0.35, a - 0.2, x1 + 0.35, a, 11, GRIS * 1.08)
    c.pan(x0 - 0.5, y1 + 0.3, x1 + 0.5, y1 + 0.5, 13, GRIS * 1.08); q = (c.y > y1 + 0.5) & (c.y < y1 + 0.5 + 0.5 * (1 - np.abs(c.x - 2.5) / 1.25)); c.met(q, 9, GRIS * 1.03); c.pan(0.6, 0, 4.4, 0.14, 9, GRIS); c.pan(0.6, 0.85, 4.4, 1.0, 12, GRIS * 1.08); [c.pan(0.75 + 0.3 * k, 0.14, 0.92 + 0.3 * k, 0.85, 9, GRIS * 1.04) for k in range(13)]
    c.pan(0, 10.1, 5, 10.4, 7, GRIS * 1.05); c.pan(0, 10.4, 5, 11.2, 2, GRIS * 0.93); [c.pan(0.25 + k * 0.5, 10.5, 0.5 + k * 0.5, 11.1, 5, GRIS * 1.02) for k in range(10)]; return finir(c, 0.2, 0.22)


def c_rez():
    """Rez-de-chaussée de caserne : grandes arcades vitrées dans des bossages, clé saillante."""
    c = Champ('c_rez', 710, CLAIR * 0.97); bossage(c, 0, 5.5, 0.46, 1.3, 0.66); _, m, w, y0, ys = BAIES['c_rez']; claveaux(c, m, w, y0, ys, 0.44, 9, 8); c.cintre(m, w, y0, ys, 4, 3); c.pan(m - 0.19, ys + w - 0.08, m + 0.19, ys + w + 0.7, 14, CLAIR); pied(c, 0.75, 0.82); c.pan(m - w - 0.15, y0 - 0.2, m + w + 0.15, y0, 11, CLAIR); c.pan(0, 5.4, 4.6, 5.62, 8, CLAIR); c.pan(0, 5.62, 4.6, 6, 13, CLAIR); c.pan(0, 5.28, 4.6, 5.4, -1, PIERRE * 0.6); return finir(c, 0.14)


def c_et():
    """Étage à pilastres : croisée à fronton, table sous l'appui."""
    c = Champ('c_et', 711, BLOND * 1.01); c.mur(0.46, 1.4, 0.7, 0.18); _, x0, x1, y0, y1 = BAIES['c_et']; c.cadre(x0, y0, x1, y1, 0.22, 8, CLAIR); c.croisee(x0, y0, x1, y1, 2, 4); c.pan(x0 - 0.4, y1 + 0.32, x1 + 0.4, y1 + 0.48, 13, CLAIR); q = (c.y > y1 + 0.48) & (c.y < y1 + 0.48 + 0.55 * (1 - np.abs(c.x - 2.3) / 1.15)); c.met(q, 8, CLAIR * 0.95); c.pan(x0 - 0.3, y0 - 0.16, x1 + 0.3, y0, 11, CLAIR); c.cadre(x0, 0.2, x1, 0.62, 0.05, 4, CLAIR)
    for x in (0.0, 4.6): c.pan(x - 0.36, 0, x + 0.36, 5.0, 8, CLAIR); c.pan(x - 0.46, 4.62, x + 0.46, 5.0, 12, CLAIR); c.pan(x - 0.44, 0, x + 0.44, 0.4, 11, CLAIR)
    c.pan(0, 5.05, 4.6, 5.25, 7, CLAIR); c.pan(0, 5.25, 4.6, 5.6, 12, CLAIR); return finir(c)


def colonne():
    """Demi-tour d'une colonne annelée : base, tambours alternés, chapiteau dorique."""
    c = Champ('colonne', 712, GRIS * 1.08); j = (c.y / 0.62).astype(int); c.met((j % 2 == 1) & (c.y > 0.6) & (c.y < 8.3), 7, GRIS * 0.98); c.t[(c.y / 0.62) % 1 < 0.08] *= 0.6; c.pan(0, 0, 1.6, 0.3, 9, CLAIR * 0.92); c.pan(0, 0.3, 1.6, 0.56, 12, CLAIR * 0.95); c.pan(0, 8.3, 1.6, 8.4, 9, CLAIR * 0.92); c.pan(0, 8.65, 1.6, 9.0, 13, CLAIR * 0.95); c.usure(0.18); return c.fin()


def balustre():
    c = Champ('balustre', 713, GRIS * 0.4); [(c.pan(0.55 + 0.27 * k, 0.16, 0.68 + 0.27 * k, 0.82, 4, CLAIR * 0.95), c.bosse(0.615 + 0.27 * k, 0.4, 0.105, 0.2, 5, 3)) for k in range(12)]; c.t[c.z > 3.2] = CLAIR * 0.95; c.pan(0, 0, 0.45, 1, 8, CLAIR * 0.98); c.pan(3.75, 0, 4, 1, 8, CLAIR * 0.98); c.pan(0, 0, 4, 0.16, 8, CLAIR * 0.92); c.pan(0, 0.82, 4, 1, 11, CLAIR); return c.fin()


def horloge():
    """Table de l'horloge au milieu de la cour : cadran doré entre deux figures assises, fronton cintré."""
    c = Champ('horloge', 714, BLOND * 0.98); m, y = 2.5, 1.2; s = c.z.copy(); [c.gars(m + e * 1.35, 0.15, 1.6, -e, 'assise', 3) for e in (-1, 1)]; [c.rinceau(m + e * 0.55, 2.35, 0.24, e, 5) for e in (-1, 1)]; c.t[c.z > s + 0.5] = CLAIR; r = c.dist(m, y); a = np.arctan2(c.y - y, c.x - m)
    c.met(r < 0.74, 8, CLAIR); c.met(r < 0.62, 5, K(40, 44, 58)); c.met((r < 0.6) & (r > 0.4) & (np.abs((a / math.pi * 6) % 1 - 0.5) > 0.34), 7, OR); c.met((r < 0.62) & (r > 0.56), 8, OR); c.met((np.abs(c.x - m) < 0.035) & (c.y > y) & (r < 0.42) | (np.abs(c.y - y + (c.x - m) * 0.5) < 0.04) & (c.x > m) & (r < 0.36), 8, OR * 1.1); return finir(c)


AR.FAB.update(q_rez=q_rez, q_porte=lambda: q_rez(True), q_noble=q_noble, q_niche=q_niche, q_arc=q_arc, q_att=q_att, b_rez=b_rez, b_haut=b_haut, b_col=b_col, c_rez=c_rez, c_et=c_et, colonne=colonne, balustre=balustre, horloge=horloge)


# ------------------------------------------------------------------ volumes
class Palais(FD.Palais):
    def travee(self, F, s0, s1, z0, z1, nom, relief, n=5):
        """Une travée peinte de z0 à z1. `relief` : 0 plate, 1 la baie en retrait de `CREUX`, 2 aussi son encadrement en saillie. Au fond, la même image : ses vitres."""
        if nom[0] == '-':                                                       # mur plein : le bord de la travée, en miroir
            W, H, _ = TRAVEES[nom[1:]]; m, u = (s0 + s1) / 2, min(0.29, (s1 - s0) / 2 / W); self.pan(F, s0, z0, m, z1, 0.0, nom[1:], (0, 0, u, 1)); return self.pan(F, m, z0, s1, z1, 0.0, nom[1:], (u, 0, 0, 1))
        W, H, _ = TRAVEES[nom]; k, v = (s1 - s0) / W, (z1 - z0) / H; S, Z = lambda x: s0 + x * k, lambda y: z0 + y * v; b = BAIES[nom]
        Q = lambda x0, y0, x1, y1, d=0.0: self.pan(F, S(x0), Z(y0), S(x1), Z(y1), d, nom, (x0 / W, y0 / H, x1 / W, y1 / H)) if x1 - x0 > 1e-3 and y1 - y0 > 1e-3 else None
        if not relief or b is None: return Q(0, 0, W, H)
        e = SAILLIE if relief > 1 else 0.0; T = lambda s, q, y0, y1: self.flanc(F, S(s), e, -CREUX, Z(y0), Z(y1), q, 'tableau', (0, 0, 1, 1)); appui = lambda x0, x1, y: self.plat(F, S(x0), S(x1), 0.14 if relief > 1 else 0.0, -CREUX, Z(y), 1, 'nu', (0, 0, 0.4, 0.1)) if y > 0.3 else None
        if b[0] == 'r':
            _, x0, x1, y0, y1 = b; Q(0, 0, x0, H); Q(x1, 0, W, H); Q(x0, 0, x1, y0); Q(x0, y1, x1, H); Q(x0, y0, x1, y1, -CREUX); T(x0, 1, y0, y1); T(x1, -1, y0, y1); self.plat(F, S(x0), S(x1), e, -CREUX, Z(y1), -1, 'tableau', (0.7, 0, 1, 1)); appui(x0, x1, y0)
            if relief > 1: f = 0.24; Q(x0 - f, y0, x0, y1 + f, e); Q(x1, y0, x1 + f, y1 + f, e); Q(x0, y1, x1, y1 + f, e)
            return
        _, m, w, y0, ys = b; Q(0, 0, m - w, H); Q(m + w, 0, W, H); Q(m - w, 0, m + w, y0); Q(m - w, y0, m + w, ys + w, -CREUX); T(m - w, 1, y0, ys); T(m + w, -1, y0, ys); appui(m - w, m + w, y0); C = lambda r: [(m - r * math.cos(math.pi * i / n), ys + r * math.sin(math.pi * i / n)) for i in range(n + 1)]; A, R = C(w), C(w + 0.3); uv = lambda x, y: AR.uv(nom, x / W, y / H); f = F.v(0, 1)
        for i, ((a, ya), (c, yc)) in enumerate(zip(A, A[1:])):
            t = math.pi * (i + 0.5) / n; self.face([F.P(S(a), Z(ya)), F.P(S(c), Z(yc)), F.P(S(c), z1), F.P(S(a), z1)], f, [uv(a, ya), uv(c, yc), uv(c, H), uv(a, H)]); self.face([F.P(S(a), Z(ya), e), F.P(S(c), Z(yc), e), F.P(S(c), Z(yc), -CREUX), F.P(S(a), Z(ya), -CREUX)], F.v(math.cos(t), 0, -math.sin(t)), [AR.uv('tableau', *q) for q in ((0, 0.1), (0, 0.3), (1, 0.3), (1, 0.1))])
            if relief > 1: (p, yp), (q, yq) = R[i], R[i + 1]; self.face([F.P(S(p), Z(yp), e), F.P(S(a), Z(ya), e), F.P(S(c), Z(yc), e), F.P(S(q), Z(yq), e)], f, [uv(p, yp), uv(a, ya), uv(c, yc), uv(q, yq)])
        if relief > 1: Q(m - w - 0.3, y0, m - w, ys, e); Q(m + w, y0, m + w + 0.3, ys, e)

    def moulure(self, F, s0, s1, z, h, d, case='nu', q=(0, 0.4, 1, 0.48), pas=6.0, d0=0.0):
        """Bandeau en vraie saillie : face, dessus et dessous."""
        n = max(1, round((s1 - s0) / pas)); w = (s1 - s0) / n; g = lambda s: F.s(s, d) if s < 1e-3 or s > F.L - 1e-3 else s
        for i in range(n): a, b = s0 + w * i, s0 + w * (i + 1); b = s1 if i == n - 1 else b; self.lame(F, a, b, z, d, z + h, d, case, q); self.lame(F, a, b, z + h, d, z + h + 0.03, d0, 'nu', (0, 0, 1, 0.08), vers=(0, 0, 1)); self.lame(F, a, b, z, d0, z + 0.001, d, 'tableau', (0.6, 0, 1, 0.5), vers=(0, 0, -1))
        for s, e in ((s0, -1), (s1, 1)): self.flanc(F, g(s), d, d0, z, z + h, e, case, (0, q[1], 0.06, q[3])) if s0 > 1e-3 and e < 0 or s1 < F.L - 1e-3 and e > 0 or (F.avant if e < 0 else F.apres) is None else None

    def ordre(self, F, bords, z0, z1, r, d, som):
        """Colonnes engagées aux abscisses `bords`, sur leurs dés, et l'entablement qu'elles portent en avant du mur, jusqu'à `som`."""
        for s in bords: self.bloc(F, s - r - 0.14, s + r + 0.14, 0, d + r + 0.14, z0, z0 + 0.5, 'nu', (0.1, 0.1, 0.4, 0.2)); self.colonne(F, s, d, r, z0 + 0.5, z1 - 0.3, 5); self.bloc(F, s - r - 0.1, s + r + 0.1, 0, d + r + 0.1, z1 - 0.3, z1, 'nu', (0.1, 0.5, 0.4, 0.56), dessus=False)
        a, b = bords[0] - r - 0.1, bords[-1] + r + 0.1; self.moulure(F, a, b, z1, som - z1, d + r + 0.1, 'corniche', (0, 0, 1, 1), 4.2)

    def dome(self, F, q, n=5):
        """Comble en dôme carré : le pan de ce côté, bombé, jusqu'à la terrasse que `Fleuve.masse` a posée."""
        h = q['h']; g = lambda p: ((p[0] - F.a[0]) * F.t[0] + (p[1] - F.a[1]) * F.t[1], (p[0] - F.a[0]) * F.n[0] + (p[1] - F.a[1]) * F.n[1]); (a0, d0), (a1, d1) = g(q['ta']), g(q['tb']); L = [(1 - math.cos(math.pi / 2 * i / n), math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]
        X = lambda f, u, y: F.P(a0 * u + (F.L + (a1 - F.L) * u - a0 * u) * f, q['som'] + h * y, d0 * u); m = max(1, round(F.L / 5))
        for (u, y), (v, z) in zip(L, L[1:]):
            for i in range(m): f, g_ = i / m, (i + 1) / m; self.face([X(f, u, y), X(g_, u, y), X(g_, v, z), X(f, v, z)], F.v(0, h * (z - y), -d0 * (v - u)), [AR.uv('ardoise', *k) for k in ((0, y), (1, y), (1, z), (0, z))])

    def tourelle(self, F, s, r, Z, som, cases, n=8):
        """Tourelle engagée : cul-de-lampe, un étage de pierre par rang (la travée peinte en fait le tour), corniche, poivrière d'ardoise. Trois quarts de tour : le reste est dans le mur."""
        A = [math.radians(-45 + 270 * i / n) for i in range(n + 1)]; C = lambda a, q, z: F.P(s - q * math.cos(a), z, q * math.sin(a))
        def tour(r0, r1, z0, z1, case, q, pente=0.0):
            for i in range(n): a, b = A[i], A[i + 1]; m = (a + b) / 2; x, y = q[0] + (q[2] - q[0]) * i / n, q[0] + (q[2] - q[0]) * (i + 1) / n; self.face([C(a, r0, z0), C(b, r0, z0), C(b, r1, z1), C(a, r1, z1)][:4 if r1 else 3], F.v(-math.cos(m), pente, math.sin(m)), [AR.uv(case, *k) for k in ((x, q[1]), (y, q[1]), (y, q[3]), (x, q[3]))][:4 if r1 else 3])
        tour(0.25, r, Z[1] - 2.0, Z[1], 'nu', (0, 0, 1, 0.5), -0.6); [tour(r, r, a, b, c, (0, 0, 1, 1)) for a, b, c in zip(Z[1:], Z[2:], cases)]; tour(r + 0.22, r + 0.3, som - 0.1, som + 0.35, 'nu', (0, 0.4, 1, 0.5)); tour(r + 0.3, 0.0, som + 0.35, som + 0.35 + r * 3.4, 'ardoise', (0, 0, 1, 1), 0.4)

    def palais(self, F, q, m):
        """Un front de palais. `rangs` : [hauteur, relief, travées, saillie du bandeau posé dessus] ; une liste plus courte que `n` se répète ;
        une travée `null` n'est pas dessinée (mur caché) ;
        `parts` : largeurs relatives des travées ; `colonnes` : [première travée, nombre, rayon], au deuxième rang."""
        n = m['n']; W = m.get('parts', [1] * n); X = [F.L * sum(W[:i]) / sum(W) for i in range(n + 1)]; som = q['som']; tot = sum(r[0] for r in m['rangs']); k = (som - 0.7 - PIED) / tot; z, Z = PIED, [PIED]
        for h, relief, T, *s in m['rangs']:
            y = z + h * k; [self.travee(F, X[i], X[i + 1], z, y, T[i % len(T)], relief) for i in range(n) if T[i % len(T)]]
            if s and s[0]: self.moulure(F, 0.0, F.L, y - 0.3, 0.3, s[0])
            z = y; Z.append(z)
        for de, a, r in m.get('colonnes', []): self.ordre(F, [min(F.L - r - 0.1, max(r + 0.1, X[de + i])) for i in range(a + 1)], Z[1], Z[2] - 1.0, r, r * 0.55, Z[2] if len(Z) > 3 else som)
        for f, r in m.get('tourelles', []): self.tourelle(F, F.L * f, r, Z, som, m['tour'])
        t = m.get('toit', ['lucarne', 0])
        if 'horloge' in m: s, w, h = F.L * m['horloge'], 5.0, 3.0; self.bloc(F, s - w / 2, s + w / 2, -0.6, 0.5, som, som + h, 'horloge'); self.moulure(F, s - w / 2 - 0.2, s + w / 2 + 0.2, som + h, 0.35, 0.75, d0=-0.6)
        if t[0] == 'dome': self.dome(F, q); self.moulure(F, 0.0, F.L, som - 0.72, 0.72, 0.45, 'corniche', (0, 0, 1, 1), 4.2)
        else: self.comble(F, q, [*t[:2], *(s for s in t[2:] if s[0] < F.L - 1)])      # au-delà du bout du côté, une souche flotterait
        if m.get('balustre'):
            for a, b in m['balustre'] if isinstance(m['balustre'], list) else [[0, n]]: self.moulure(F, X[a], X[b], som, 1.0, 0.32, 'balustre', (0, 0, 1, 1), 4.0, 0.1)

    def loin(self, F, q, i):
        """Un immeuble de l'autre rive : une travée peinte répétée, corniche, comble à deux lucarnes par pan, une souche."""
        case = LOIN[(i * 7 + i // 3) % len(LOIN)]; W = PIECES[case][0]; n = max(1, round(F.L / W)); w, som, h = F.L / n, q['som'], q['h']; [self.pan(F, w * j, PIED, w * (j + 1), som - 0.45, 0.0, case, (0, 0, 1, 1) if (i + j) % 2 else (1, 0, 0, 1)) for j in range(n)]; self.lame(F, 0.0, F.L, som - 0.45, 0.35, som, 0.45, 'nu', (0, 0.4, 1, 0.5)); self.lame(F, 0.0, F.L, som - 0.45, 0, som - 0.449, 0.35, 'tableau', (0.6, 0, 1, 0.5), vers=(0, 0, -1))
        g = lambda p: ((p[0] - F.a[0]) * F.t[0] + (p[1] - F.a[1]) * F.t[1], (p[0] - F.a[0]) * F.n[0] + (p[1] - F.a[1]) * F.n[1]); (a0, d0), (a1, d1) = g(q['ta']), g(q['tb']); m = max(1, round(F.L / 6.6)); P = lambda u: (F.P(F.L * u, som, 0.45), F.P(a0 + (a1 - a0) * u, som + h, d0 + (d1 - d0) * u))
        for j in range(m): (A, D), (B, C) = P(j / m), P((j + 1) / m); self.face([A, B, C, D], F.v(0, h, 0.45 - d0), [AR.uv('r_comble', *k) for k in ((0, 0), (1, 0), (1, 1), (0, 1))])
        s = F.L * (0.12 if i % 2 else 0.86); self.bloc(F, s - 0.9, s + 0.9, -4.6, -3.2, som + h * 0.4, som + h + 0.9 + (i % 3) * 0.5, 'souche', (0, 0, 1, 1), dos=True)


class Facades(FD.Maisons):
    """`style.facade_cite` : `palais` et `maisons`, les modèles ; les côtés viennent de `cotes`, dans l'ordre où les volumes sont bâtis."""
    def __init__(self, B, cfg):
        M = [{**g, 'cotes': {k: c for k, c in g.get('cotes', {}).items() if isinstance(c, dict) and 'rez' in c}} for g in B.st['fleuve']['masses']]; self.B, self.c = B, cfg; self.NU = BD.Numeros(B, M, numeros.charger(B.nom))

    def rendre(self, nom):
        """(mailles, textures, matières) : le mur au soleil et le mur à l'ombre, en deux paquets de part et d'autre de `coupe` (abscisse du jeu)."""
        AR.H = HAUTEUR; AR.preparer(nom, PIECES); L = [Palais(self.B.O), Palais(self.B.O)]; coupe = self.c['coupe']; Q = [q for q in self.B.FL.fronts if isinstance(q['de'], dict)]; self.raccorder(Q)
        for i, q in enumerate(Q):
            F, de = q['F'], q['de']; P = L[int(self.B.rl.jeu((q['a'][0] + q['b'][0]) / 2, (q['a'][1] + q['b'][1]) / 2)[0] > coupe)]
            if 'loin' in de: P.loin(F, q, i)
            elif 'p' in de: P.palais(F, q, {**self.c['palais'][de['p']], **de})
            else: m = {**self.c['maisons'][de['m']], **de}; m['g'] = i + 3; m.setdefault('larg', [m.get('baie', 1.25)] * m.get('n', 3)); P.maison(F, q, m, self.NU.vides)
        S = lambda k, P: [dict(nom=nom + '-maisons%d' % k, mat='z-rue', m=P.soleil), dict(nom=nom + '-maisons%d-dos' % k, mat='z-rue-dos', m=RI.souder(P.dos, P.ombre))]
        M, T, m = self.NU.rendre(nom); return S(1, L[0]) + S(2, L[1]) + M, AR.textures() + T, RU.mats()[:2] + m
