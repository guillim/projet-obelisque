"""La rive gauche vue des quais du Louvre (T503, étape 2) : palais de la Légion d'honneur, musée d'Orsay, Caisse des dépôts, quais Voltaire et Malaquais, Institut.
Emprises d'OpenStreetMap ; travées, hauteurs et toits d'après des photos libres (Panoramax, `docs/details-louvre-rues.md`), dessin à nous. Tout se voit à 150 m au
moins : façades d'atlas, saillies et toits en volume. Les images vont dans l'atlas du lieu et les murs dans ses maillages : aucun appel de plus."""
import math

import numpy as np

import atlas_rivoli as AR
import rue_arcades as RU
from atlas_rivoli import ARDOISE, CLAIR, PIERRE, VERRE, ZINC, Champ
from zones_outils import Toile

J = lambda X, Y: (-(Y + 172.0), X - 590.0)
BLOND, FER, BRONZE = np.array([233, 216, 184.0]), np.array([74, 84, 82.0]), (86, 112, 98)
# largeur et hauteur vraies, pixels par mètre
MORCEAUX = dict(r_orsay=(14.57, 23.0, 14), r_horloge=(20.0, 31.0, 14), r_hotel=(4.6, 25.0, 12), r_verriere=(6.0, 6.0, 9), r_cdc=(4.7, 19.0, 12), r_comble=(6.6, 4.6, 13), r_institut=(5.0, 17.0, 13), r_aile=(5.0, 13.0, 12),
                r_dome=(2.4, 12.0, 12), r_tambour=(3.6, 9.0, 13), r_legion=(4.8, 11.0, 13), r_tesse=(4.5, 19.4, 13), r_duban=(6.2, 17.0, 13), **{'r_quai%d' % k: (l, 23.2, 12) for k, l in ((1, 6.6), (2, 6.6), (3, 6.6), (4, 7.2), (5, 5.4), (6, 6.6))})


# ------------------------------------------------------------------ images
def orsay():
    """Une travée de la gare : porte vitrée sous la marquise, grande baie en plein cintre à éventail, claveaux, entablement, attique sculpté."""
    c = Champ('r_orsay', 401, BLOND); c.mur(0.62, 1.8, 1.4, 0.2); m = 7.285; c.pan(0, 0, 14.57, 1.0, 5, PIERRE * 0.86)
    q = np.abs(c.x - m) < 4.5; c.met(q & (c.y < 4.7), -9, np.array([58, 58, 54.0])); [c.pan(m - 4.4 + 1.1 * k - 0.07, 0.2, m - 4.4 + 1.1 * k + 0.07, 4.5, -5, FER) for k in range(9)]
    r = c.dist(m, 8.0); h = c.y >= 8.0; a = np.arctan2(c.y - 8.0, c.x - m); v = q & (c.y > 5.3) & (c.y < 8.0) | h & (r < 4.5); c.met(v, -9, np.array([104, 122, 118.0])); c.t[v] *= (0.72 + 0.5 * np.clip((c.y - 5.3) / 7.2, 0, 1))[v][:, None]; c.v |= v
    b = v & ((np.abs((c.x - m + 0.45) % 0.9 - 0.45) < 0.055) | (np.abs((c.y - 5.3) % 1.35) < 0.07) | (np.abs(r - 3.0) < 0.09) & h | (np.abs(np.abs(c.x - m) - 1.8) < 0.13) | (r > 4.32) & h); c.met(b, -5, np.array([150, 162, 152.0])); c.v &= ~b
    w = h & (r >= 4.5) & (r < 5.7); c.met(w, 9, CLAIR); c.met(w & (np.abs((a / math.pi * 23) % 1 - 0.5) > 0.42), 3, PIERRE * 0.68); [c.pan(m + s * 5.1 - 0.6, 5.3, m + s * 5.1 + 0.6, 8.0, 8, CLAIR) for s in (-1, 1)]; [c.pan(m + s * 5.1 - 0.62, y, m + s * 5.1 + 0.62, y + 0.12, 2, PIERRE * 0.68) for s in (-1, 1) for y in (6.1, 7.0)]
    c.pan(m - 0.65, 12.2, m + 0.65, 14.3, 13, CLAIR); c.tete(m, 13.2, 0.5, 10); [c.rinceau(m + s * 5.4, 13.0, 0.75, s, 6) for s in (-1, 1)]
    for x in (0.0, 14.57): c.pan(x - 1.0, 0, x + 1.0, 14.4, 7, CLAIR * 0.98); [c.pan(x - 1.0, y, x + 1.0, y + 0.13, 1, PIERRE * 0.68) for y in np.arange(1.2, 14, 0.95)]; c.pan(x - 1.35, 17.1, x + 1.35, 22.4, 10, CLAIR); c.tete(x, 20.6, 0.75, 12); c.acanthe(x - 0.6, 18.2, 1.1, 2.2, 8); c.acanthe(x + 0.6, 18.2, 1.1, 0.9, 8)
    c.moulures(((14.4, 14.8, 9), (14.8, 15.9, 4), (15.9, 16.3, 11), (16.3, 17.0, 18))); [c.pan(0.1 + 0.73 * k, 15.9, 0.45 + 0.73 * k, 16.3, 15, CLAIR) for k in range(20)]; [c.gars(m + s * 2.2, 17.2, 3.0, -s, 'couchee', 9) for s in (-1, 1)]; c.met(np.hypot((c.x - m) / 1.2, (c.y - 19.4) / 1.6) < 1, 10, CLAIR)
    [c.guirlande((m + s * 1.2, 20.3), (m + s * 5.6, 20.3), 0.5, 0.42, 7) for s in (-1, 1)]; c.moulures(((21.4, 21.8, 9), (21.8, 22.3, 15), (22.3, 23.0, 6))); c.usure(0.12); c.coulures(16.3, 16, 0.2); c.coulures(21.6, 12, 0.18); c.coulures(5.2, 8, 0.12); return c.fin()


def horloge():
    """Pavillon d'angle : soubassement à refends, haute porte, baie cintrée, corniche, et le grand arc de l'horloge ; aiguilles à dix heures dix."""
    c = Champ('r_horloge', 402, BLOND); c.mur(0.62, 1.8, 1.4, 0.2); m = 10.0; j = (c.y / 0.95) % 1 < 0.13; c.met(c.y < 15.4, 5, BLOND); c.met((c.y < 15.4) & j, -2, PIERRE * 0.66); c.pan(0, 0, 20, 1.2, 9, PIERRE * 0.86)
    q = (np.abs(c.x - m) < 1.9) & (c.y < 7.0); c.pan(m - 2.5, 0, m + 2.5, 7.8, 8, CLAIR); c.met(q, -9, np.array([96, 116, 104.0])); [c.pan(m - 1.9 + 0.76 * k - 0.05, 0, m - 1.9 + 0.76 * k + 0.05, 7, -5, np.array([150, 160, 146.0])) for k in range(6)]; [c.pan(m - 1.9, y, m + 1.9, y + 0.1, -5, np.array([150, 160, 146.0])) for y in (1.6, 3.4, 5.2)]
    c.pan(m - 3.0, 7.8, m + 3.0, 8.3, 14, CLAIR); r = c.dist(m, 11.4); h = c.y >= 11.4; v = (np.abs(c.x - m) < 1.7) & (c.y > 9.0) & ~h | h & (r < 1.7); c.met((np.abs(c.x - m) < 2.6) & (c.y > 8.3) & ~h | h & (r < 2.6), 8, CLAIR); c.met(v, -9, VERRE); c.v |= v; [c.pan(m + s * 0.6 - 0.05, 9, m + s * 0.6 + 0.05, 12.9, -4, np.array([176, 176, 164.0])) for s in (-1, 1)]
    for x in (0.9, 5.2, 14.8, 19.1): c.pan(x - 0.85, 0, x + 0.85, 15.4, 9, CLAIR); [c.pan(x - 0.85, y, x + 0.85, y + 0.13, 2, PIERRE * 0.66) for y in np.arange(1.9, 15, 0.95)]
    c.moulures(((15.4, 15.9, 9), (15.9, 16.6, 5), (16.6, 17.4, 17), (17.4, 18.3, 6))); [c.pan(0.2 + 0.8 * k, 16.2, 0.6 + 0.8 * k, 16.6, 14, CLAIR) for k in range(25)]
    r = c.dist(m, 23.0); a = np.arctan2(c.y - 23.0, c.x - m); c.met((r < 6.9) & (c.y > 18.3), 4, CLAIR * 0.98); c.met((r > 6.4) & (r < 7.9) & (c.y > 19.5), 11, CLAIR); c.met((r > 6.9) & (r < 7.2) & (c.y > 19.5), 4, PIERRE * 0.74)
    [c.acanthe(m + s * 5.9, 19.0, 1.4, math.pi / 2 + s * 0.4, 8) for s in (-1, 1)]; c.met((r < 5.2) & (r > 4.3), 13, CLAIR); c.met((r < 4.3), -3, np.array([214, 214, 200.0])); c.met((r < 4.3) & (r > 4.12), -4, np.array([60, 62, 60.0])); c.met(r < 2.7, -5, np.array([112, 128, 128.0])); c.met((r < 2.75) & (r > 2.55), -3, np.array([66, 70, 70.0])); c.met((r < 2.6) & (np.abs((a / math.pi * 6) % 1 - 0.5) > 0.44), -4, np.array([190, 192, 180.0]))
    c.met((r > 2.85) & (r < 4.0) & (np.abs((a / math.pi * 6 + 0.5) % 1 - 0.5) < 0.17), -2, np.array([40, 42, 44.0]))
    for t, l, e in ((math.radians(145), 2.5, 0.24), (math.radians(30), 3.6, 0.17)): u = (c.x - m) * math.cos(t) + (c.y - 23.0) * math.sin(t); w = -(c.x - m) * math.sin(t) + (c.y - 23.0) * math.cos(t); c.met((u > -0.6) & (u < l) & (np.abs(w) < e), 2, np.array([26, 28, 30.0]))
    c.usure(0.12); c.coulures(16.6, 18, 0.2); c.coulures(8.2, 6, 0.14); return c.fin()


def rangs(nom, g, teinte, w, bas, etages, cols, corniche, balcons=(), volets=None, arc=False, brique=None):
    """Façade de quai ordinaire : rez-de-chaussée, étages à croisées, corniche. `etages` : (bas, haut) des baies."""
    c = Champ(nom, g, teinte); c.mur(0.6, 1.5, 0.5, 0.12); r = c.r; p = w / cols
    if brique is not None: q = c.y > bas; c.met(q, 0, brique); [c.met(q & (np.abs(c.x - x) < 0.4 + 0.18 * ((c.y / 0.45).astype(int) % 2)), 4, CLAIR) for x in (0.0, w)]; [c.pan(0, y0 - 0.75, w, y0 - 0.45, 5, CLAIR) for y0, _ in etages]
    c.pan(0, bas - 0.35, w, bas, 11, CLAIR)
    for i in range(cols):
        m = p * (i + 0.5)
        if arc: q = c.dist(m, bas - 2.1); h = c.y >= bas - 2.1; b = (np.abs(c.x - m) < 1.0) & ~h | h & (q < 1.0); c.met((q < 1.4) & h, 7, CLAIR); c.met(b, -9, np.array([60, 62, 60.0])); c.v |= b
        else: t = (np.array([52, 70, 66.0]), np.array([96, 52, 44.0]), np.array([58, 62, 78.0]), np.array([110, 100, 82.0]))[r.randint(4)]; c.pan(m - p * 0.46, 0.0, m + p * 0.46, bas - 0.5, 4, t); q = (np.abs(c.x - m) < p * 0.4) & (c.y > 0.6) & (c.y < bas - 1.2); c.met(q, -8, np.array([50, 52, 52.0])); c.v |= q
        for y0, y1 in etages:
            c.cadre(m - 0.62, y0, m + 0.62, y1, 0.2, 6, CLAIR); c.croisee(m - 0.62, y0, m + 0.62, y1, 2, 3, clair=0.85)
            if volets is not None: [c.pan(m + s * 0.98 - 0.32, y0, m + s * 0.98 + 0.32, y1, 4, np.array(volets, float)) for s in (-1, 1)]
            if y0 not in balcons: c.pan(m - 0.7, y0, m + 0.7, y0 + 0.85, 3, FER * 0.7 + teinte * 0.3)
    for y in balcons: c.pan(0, y - 0.25, w, y, 13, CLAIR); q = (c.y > y) & (c.y < y + 0.95); c.met(q & ((c.x % 0.24) < 0.1), 9, FER * 0.7); c.pan(0, y + 0.9, w, y + 1.0, 10, FER * 0.7)
    c.moulures(((corniche - 0.8, corniche - 0.45, 8), (corniche - 0.45, corniche, 15))); c.usure(0.14); c.coulures(corniche - 0.8, 10, 0.16); return c.fin()


def tesse():
    """Hôtel de Tessé (quai Voltaire) : arcades à refends, ordre ionique sur deux étages, croisées à fronton, entablement et attique."""
    c = Champ('r_tesse', 415, BLOND * 1.02); c.mur(0.6, 1.5, 0.6, 0.12); m = 2.25; j = (c.y / 0.62) % 1 < 0.17; c.met((c.y < 5.0) & j, -3, PIERRE * 0.62); c.met(c.arche(m, 1.45, 0.0, 2.8), 5, CLAIR); a = c.arche(m, 1.12, 0.0, 2.8); c.met(a, -9, np.array([58, 62, 60.0])); c.v |= a; c.pan(0, 4.95, 4.5, 5.5, 13, CLAIR)
    for x in (0.0, 4.5): c.pan(x - 0.5, 5.5, x + 0.5, 14.2, 11, CLAIR); c.pan(x - 0.66, 13.5, x + 0.66, 14.2, 15, CLAIR); c.pan(x - 0.6, 5.5, x + 0.6, 6.1, 14, CLAIR)
    c.cadre(m - 0.7, 6.2, m + 0.7, 9.6, 0.24, 6, CLAIR); c.croisee(m - 0.7, 6.2, m + 0.7, 9.6, 2, 4); c.pan(m - 1.1, 9.85, m + 1.1, 10.2, 14, CLAIR); c.cadre(m - 0.66, 11.0, m + 0.66, 13.2, 0.2, 5, CLAIR); c.croisee(m - 0.66, 11.0, m + 0.66, 13.2, 2, 3)
    c.moulures(((14.2, 14.7, 8), (14.7, 15.2, 4), (15.2, 15.9, 18))); [c.pan(0.1 + 0.45 * k, 14.9, 0.34 + 0.45 * k, 15.2, 13, CLAIR) for k in range(10)]; c.cadre(m - 0.6, 16.5, m + 0.6, 18.2, 0.18, 5, CLAIR); c.croisee(m - 0.6, 16.5, m + 0.6, 18.2, 2, 2); c.moulures(((18.8, 19.4, 13),)); c.usure(0.12); c.coulures(15.2, 9, 0.18); return c.fin()


def duban():
    """Salle d'exposition des Beaux-Arts (quai Malaquais) : soubassement bas à petites baies, très grandes verrières cintrées entre des colonnes engagées, frise et corniche."""
    c = Champ('r_duban', 416, CLAIR * 0.98); c.mur(0.7, 1.7, 1.0, 0.16); m = 3.1; c.met((c.y < 5.6) & ((c.y / 0.7) % 1 < 0.16), -3, PIERRE * 0.62); c.cadre(m - 0.95, 1.2, m + 0.95, 4.0, 0.26, 7, CLAIR); c.croisee(m - 0.95, 1.2, m + 0.95, 4.0, 2, 3); c.pan(0, 5.4, 6.2, 6.0, 14, CLAIR)
    c.met(c.arche(m, 2.25, 6.6, 11.0), 8, CLAIR); a = c.arche(m, 1.8, 6.8, 11.0); c.met(a, -9, VERRE); c.t[a] *= (0.7 + 0.6 * np.clip((c.y - 6.8) / 6, 0, 1))[a][:, None]; c.v |= a; b = a & ((np.abs((c.x - m + 0.3) % 0.6 - 0.3) < 0.05) | (np.abs((c.y - 6.8) % 1.4) < 0.07) | (np.abs(np.abs(c.x - m) - 0.9) < 0.11) | (np.abs(c.y - 11.0) < 0.14)); c.met(b, -5, np.array([116, 128, 118.0])); c.v &= ~b; c.pan(m - 0.4, 12.6, m + 0.4, 13.7, 13, CLAIR); [c.met(c.dist(m + s * 2.35, 12.7) < 0.5, 7, np.array([150, 120, 92.0])) for s in (-1, 1)]
    for x in (0.0, 6.2): c.pan(x - 0.55, 6.0, x + 0.55, 13.6, 11, CLAIR); c.pan(x - 0.7, 12.9, x + 0.7, 13.6, 15, CLAIR)
    c.moulures(((13.7, 14.2, 8), (14.2, 15.0, 4), (15.0, 15.8, 17), (16.4, 17.0, 10))); [c.pan(0.15 + 0.52 * k, 14.3, 0.45 + 0.52 * k, 14.9, 9, PIERRE * 0.8) for k in range(12)]; c.usure(0.14); c.coulures(15.0, 9, 0.2); return c.fin()


def comble():
    """Bas de comble d'ardoise à deux lucarnes."""
    c = Champ('r_comble', 409, ARDOISE); j = (c.y / 0.3).astype(int); c.z = 4 * (1 - (c.y / 0.3) % 1); c.t = c.t * (0.86 + 0.24 * c.r.rand(32, 32)[j % 32, (c.x / 0.4).astype(int) % 32])[..., None]
    for m in (1.65, 4.95): c.pan(m - 0.85, 0.3, m + 0.85, 3.0, 11, CLAIR * 0.94); c.croisee(m - 0.52, 0.55, m + 0.52, 2.5, 2, 2); c.pan(m - 1.0, 3.0, m + 1.0, 3.3, 15, ZINC)
    c.pan(0, 4.35, 6.6, 4.6, 8, ZINC); return c.fin()


def verriere():
    """Grande nef : lames de verre entre des fermes de zinc."""
    c = Champ('r_verriere', 403, np.array([122, 136, 146.0])); c.t = c.t * (0.82 + 0.34 * c.r.rand(12, 12)[(c.y / 0.75).astype(int) % 12, (c.x / 0.75).astype(int) % 12])[..., None]; c.v[:] = True; b = ((c.x % 0.75) < 0.1) | ((c.y % 1.5) < 0.12); c.met(b, 5, ZINC * 0.86); c.v &= ~b; c.pan(0, 0, 0.35, 6, 10, ZINC); return c.fin()


def institut():
    """Pavillon de l'Institut : ordre colossal de pilastres corinthiens, baie cintrée, haute croisée, entablement, balustrade."""
    c = Champ('r_institut', 410, BLOND); c.mur(0.6, 1.5, 0.8, 0.16); m = 2.5; c.met(c.arche(m, 1.4, 0.6, 4.2), 5, CLAIR); a = c.arche(m, 1.05, 0.6, 4.2); c.met(a, -9, np.array([74, 74, 70.0])); c.v |= a; c.cadre(m - 0.9, 7.4, m + 0.9, 11.4, 0.26, 7, CLAIR); c.croisee(m - 0.9, 7.4, m + 0.9, 11.4, 2, 4); c.moulures(((6.0, 6.35, 5),))
    for x in (0.0, 5.0): c.pan(x - 0.6, 0, x + 0.6, 1.1, 12, CLAIR); c.pan(x - 0.5, 1.1, x + 0.5, 13.2, 10, CLAIR); [c.acanthe(x + 0.28 * k, 12.5, 0.75, math.pi / 2, 9) for k in (-1, 0, 1)]; c.pan(x - 0.62, 13.1, x + 0.62, 13.4, 14, CLAIR)
    c.moulures(((13.4, 13.9, 9), (13.9, 14.6, 5), (14.6, 15.3, 17), (15.3, 15.6, 7), (16.7, 17.0, 11))); [c.pan(0.14 + 0.42 * k, 15.6, 0.34 + 0.42 * k, 16.7, 8, CLAIR) for k in range(12)]; q = (c.y > 15.6) & (c.y < 16.7) & (((c.x - 0.14) % 0.42) > 0.2); c.met(q, -7, PIERRE * 0.45); c.usure(0.12); c.coulures(14.6, 10, 0.18); return c.fin()


def aile():
    """Aile en quart de rond : arcade au rez-de-chaussée, étage à croisées, balustrade."""
    c = Champ('r_aile', 411, BLOND); c.mur(0.6, 1.5, 0.8, 0.16); m = 2.5; c.met(c.arche(m, 1.35, 0.0, 3.0), 5, CLAIR); a = c.arche(m, 1.0, 0.0, 3.0); c.met(a, -9, np.array([80, 80, 74.0])); c.v |= a; c.cadre(m - 0.75, 6.0, m + 0.75, 9.0, 0.24, 7, CLAIR); c.croisee(m - 0.75, 6.0, m + 0.75, 9.0, 2, 3)
    [c.pan(x - 0.4, 5.2, x + 0.4, 10.0, 7, CLAIR) for x in (0.0, 5.0)]; c.moulures(((4.7, 5.2, 11), (10.0, 10.5, 8), (10.5, 11.1, 15), (12.6, 13.0, 10))); q = (c.y > 11.3) & (c.y < 12.6) & ((c.x % 0.42) > 0.2); c.met(q, -7, PIERRE * 0.5); c.usure(0.12); c.coulures(10.5, 8, 0.16); return c.fin()


def dome():
    """Un fuseau de la coupole : ardoise, côte de plomb dorée, petite lucarne."""
    c = Champ('r_dome', 412, ARDOISE * 0.95); j = (c.y / 0.3).astype(int); c.z = 4 * (1 - (c.y / 0.3) % 1); c.t = c.t * (0.86 + 0.24 * c.r.rand(48, 32)[j % 48, (c.x / 0.35).astype(int) % 32])[..., None]; [c.pan(x - 0.26, 0, x + 0.26, 12, 12, np.array([150, 138, 100.0])) for x in (0.0, 2.4)]
    q = np.hypot((c.x - 1.2) / 0.5, (c.y - 3.2) / 0.75) < 1; c.met(np.hypot((c.x - 1.2) / 0.75, (c.y - 3.2) / 1.05) < 1, 10, np.array([176, 160, 112.0])); c.met(q, -6, VERRE * 0.7); return c.fin()


def tambour():
    """Tambour : baie cintrée entre deux pilastres, corniche."""
    c = Champ('r_tambour', 413, BLOND); c.mur(0.6, 1.5, 0.6, 0.12); c.met(c.arche(1.8, 1.05, 1.6, 4.9), 6, CLAIR); a = c.arche(1.8, 0.75, 1.6, 4.9); c.met(a, -9, VERRE); c.v |= a; [c.pan(x - 0.42, 0.7, x + 0.42, 7.0, 10, CLAIR) for x in (0.0, 3.6)]; c.moulures(((0, 0.7, 9), (7.0, 7.4, 8), (7.4, 8.1, 16), (8.1, 9.0, 6))); c.usure(0.12); c.coulures(7.4, 8, 0.18); return c.fin()


def legion():
    """Palais de la Légion d'honneur : un seul étage, haute porte-fenêtre à fronton, médaillon rond au-dessus, entablement."""
    c = Champ('r_legion', 414, BLOND); c.mur(0.6, 1.5, 0.8, 0.14); m = 2.4; c.cadre(m - 0.8, 0.9, m + 0.8, 4.9, 0.24, 6, CLAIR); c.croisee(m - 0.8, 0.9, m + 0.8, 4.9, 2, 4); c.pan(m - 1.2, 5.15, m + 1.2, 5.5, 13, CLAIR); r = c.dist(m, 7.2); c.met(r < 0.95, 9, CLAIR); c.met(r < 0.66, -7, np.array([108, 100, 84.0])); c.tete(m, 7.2, 0.4, 6)
    c.moulures(((8.7, 9.1, 8), (9.1, 9.7, 4), (9.7, 10.3, 16), (10.3, 11.0, 7))); [c.pan(0.1 + 0.4 * k, 9.45, 0.3 + 0.4 * k, 9.7, 13, CLAIR) for k in range(12)]; c.usure(0.12); c.coulures(9.7, 8, 0.16); return c.fin()


# hauteurs des étages d'une maison : (bas, haut) des croisées ; l'image va jusqu'au septième niveau, chaque maison n'en montre que les siens (`immeubles`)
NIV = ((5.2, 7.9), (8.9, 11.4), (12.2, 14.4), (15.4, 17.3), (18.1, 19.9), (20.7, 22.3)); T3 = lambda *v: np.array(v, float)
maison = lambda k, g, teinte, w, cols, **o: {'r_quai%d' % k: lambda: rangs('r_quai%d' % k, g, T3(*teinte), w, 4.4, NIV, cols, 23.8, **o)}
AR.FAB.update(r_orsay=orsay, r_horloge=horloge, r_hotel=lambda: rangs('r_hotel', 404, BLOND, 4.6, 4.8, ((5.6, 8.4), (9.6, 12.4), (13.6, 16.2), (17.4, 19.6), (20.8, 22.6)), 2, 25.0, (9.6,), arc=True), r_verriere=verriere, r_comble=comble,
              r_cdc=lambda: rangs('r_cdc', 405, np.array([228, 214, 186.0]), 4.7, 5.2, ((6.2, 8.8), (10.0, 12.6), (13.8, 16.0)), 1, 18.4, (), arc=True), r_institut=institut, r_aile=aile, r_dome=dome, r_tambour=tambour, r_legion=legion, r_tesse=tesse, r_duban=duban,
              **maison(1, 406, (226, 206, 170), 6.6, 2, balcons=(5.2,)), **maison(2, 407, (240, 236, 224), 6.6, 3, volets=(222, 220, 210)), **maison(3, 408, (208, 184, 146), 6.6, 2, balcons=(5.2, 15.4)),
              **maison(4, 417, (220, 206, 178), 7.2, 2, brique=T3(168, 104, 78)), **maison(5, 418, (196, 192, 182), 5.4, 2, arc=True, balcons=(8.9,)), **maison(6, 419, (222, 186, 146), 6.6, 3, volets=(118, 134, 138)))
AR.MATS.update(r_comble=Toile.MAT, r_dome=Toile.MAT, r_verriere=Toile.ZINC)


# ------------------------------------------------------------------ volumes
pan = lambda *p: RU.Pan(*(J(*q) for q in p))                                 # de l'est vers l'ouest, le dehors au nord


def suite(P, F, case, z0, z1, w, d=0.0, s0=0.0, s1=None):
    s1 = F.L if s1 is None else s1; n = max(1, round((s1 - s0) / w)); l = (s1 - s0) / n; [P.pan(F, s0 + i * l, z0, s0 + (i + 1) * l, z1, d, case) for i in range(n)]; return n, l


def bandeau(P, F, s0, s1, z0, z1, d, d0=0.0):
    """Corniche en saillie : face, dessus, dessous, bouts."""
    P.pan(F, s0, z0, s1, z1, d, 'nu', (0, 0.2, 1, 0.3)); P.plat(F, s0, s1, d0, d, z1, 1); P.plat(F, s0, s1, d0, d, z0, -1, lum='ombre'); [P.flanc(F, s, d, d0, z0, z1, e, 'nu', (0, 0, 0.1, 0.1)) for s, e in ((s0, -1), (s1, 1))]


def toit(P, F, s0, s1, z, h, w=6.6, prof=12.0, bouts=True):
    """Comble brisé : bas raide à lucarnes, haut presque plat, pignons et souches aux bouts."""
    n = max(1, round((s1 - s0) / w)); l = (s1 - s0) / n; [P.pan(F, s0 + l * i, z, s0 + l * (i + 1), z + h, -0.5, 'r_comble', d1=-1.7) for i in range(n)]; P.pan(F, s0, z + h, s1, z + h + 1.3, -1.7, 'r_dome', (0.2, 0.6, 0.8, 0.9), d1=-prof / 2); P.plat(F, s0, s1, 0, -0.6, z, 1)
    if bouts:
        for s, e in ((s0, -1), (s1, 1)): P.flanc(F, s, 0, -prof, 0, z + h, e, 'nu', (0, 0, 1, 1)); P.bloc(F, min(s, s - 0.9 * e), max(s, s - 0.9 * e), -5.0, -2.2, z + h - 0.6, z + h + 2.5, 'nu', (0, 0, 0.4, 0.5), dos=True)


def orsay_volume(P, F, statue=None):
    """L'ancienne gare : hôtel à l'ouest, pavillons des deux horloges, sept baies de 14,6 m, marquises, attique et statues, longue nef de verre derrière."""
    f = pan((717, -343.5), (543, -343.5)); e0, e1, o0, o1 = 0.0, 20.0, 122.0, 142.0
    n, l = suite(P, f, 'r_orsay', 0, 23.0, 14.57, 0, e1, o0); bandeau(P, f, e1, o0, 16.3, 17.0, 1.1); bandeau(P, f, e1, o0, 21.8, 22.3, 0.8); P.plat(f, e1, o0, 0, -6, 23.0, 1); o = f.P
    for i in range(n):
        m = e1 + (i + 0.5) * l; F.plan([o(m - 5.4, 5.05, 0), o(m + 5.4, 5.05, 0), o(m + 5.4, 4.8, 4.2), o(m - 5.4, 4.8, 4.2)], (96, 106, 102), (0, 0, 1)); F.plan([o(m - 5.4, 4.45, 4.2), o(m + 5.4, 4.45, 4.2), o(m + 5.4, 4.8, 4.2), o(m - 5.4, 4.8, 4.2)], (70, 80, 78), f.v(0, 1)); F.plan([o(m - 5.4, 4.6, 0), o(m + 5.4, 4.6, 0), o(m + 5.4, 4.45, 4.2), o(m - 5.4, 4.45, 4.2)], (44, 48, 48), (0, 0, -1))
        if i: s = e1 + i * l; P.bloc(f, s - 1.3, s + 1.3, -0.6, 0.7, 17.0, 23.8, 'r_orsay', (0.0, 0.74, 0.09, 0.98))
    for i in (2, 3.5, 5):                                                    # les trois villes assises sur l'attique
        s = e1 + i * l; P.bloc(f, s - 2.2, s + 2.2, -1.6, 0.9, 23.0, 24.4, 'nu', (0, 0, 0.8, 0.3))
        if statue: statue(*o(s, 0, -0.3)[:2], 24.4)
    # nef : bas de zinc, deux pans de verre, faîtage
    for za, da, zb, db, case in ((23.0, -6.0, 25.0, -7.0, 'r_comble'), (25.0, -7.0, 30.5, -15.0, 'r_verriere'), (30.5, -15.0, 33.6, -30.0, 'r_verriere')): [P.pan(f, e1 - 6 + 6 * i, za, e1 + 6 * i, zb, da, case, (0, 0, 1, 0.06) if case == 'r_comble' else (0, 0, 1, 1), d1=db) for i in range(18)]
    P.pan(f, e1 - 6, 33.6, o1 - 18, 34.5, -30.0, 'nu', (0, 0, 1, 0.1))
    for a, b in ((e0, e1), (o0, o1)):
        D, m = 1.7, (a + b) / 2; V = lambda s, z: AR.uv('r_horloge', (s - a) / 20.0, z / 31.0); P.pan(f, a, 0, b, 19.6, D, 'r_horloge', (0, 0, 1, 19.6 / 31)); q = [(m - 7.9, 19.6), *[(m - 7.9 * math.cos(math.pi * i / 14), 23.0 + 7.9 * math.sin(math.pi * i / 14)) for i in range(15)], (m + 7.9, 19.6)]
        for (s, z), (u, w) in zip(q, q[1:]):
            P.face([o(m, 20.5, D), o(s, z, D), o(u, w, D)], f.v(0, 1), [V(m, 20.5), V(s, z), V(u, w)]); P.face([o(s, z, D), o(u, w, D), o(u, w, D - 3.0), o(s, z, D - 3.0)], f.v(z - w, 0, u - s + 1e-3), [AR.uv('nu', *v) for v in ((0, 0), (0.4, 0), (0.4, 0.6), (0, 0.6))])
        P.face([o(m, 20.5, D), o(m + 7.9, 19.6, D), o(m - 7.9, 19.6, D)], f.v(0, 1), [V(m, 20.5), V(m + 7.9, 19.6), V(m - 7.9, 19.6)]); bandeau(P, f, a - 0.4, b + 0.4, 16.6, 17.5, D + 1.0); P.plat(f, a, b, D, -16, 19.6, 1); [P.flanc(f, s, D, -16, 0, 23.0 if s in (e1, o0) else 19.6, k, 'nu', (0, 0, 1, 1)) for s, k in ((a, -1), (b, 1))]; [P.bloc(f, s - 1.1, s + 1.1, -0.8, D + 0.2, 19.6, 23.4, 'nu', (0, 0, 0.5, 0.8)) for s in (a + 1.1, b - 1.1)]
        # dôme d'ardoise à quatre pans raides, terrasson, lanterne et figure
        K = [(19.6, 0.0), (29.0, 1.2), (33.5, 4.0), (35.2, 6.6)]
        for (za, ra), (zb, rb) in zip(K, K[1:]):
            c = lambda r, z: [o(a + 0.8 + r, z, D - 3.0 - r), o(b - 0.8 - r, z, D - 3.0 - r), o(b - 0.8 - r, z, -17.3 + r), o(a + 0.8 + r, z, -17.3 + r)]; U, W = c(ra, za), c(rb, zb)
            for i, v in enumerate(((0, 1), (1, 0), (0, -1), (-1, 0))): P.face([U[i], U[(i + 1) % 4], W[(i + 1) % 4], W[i]], f.v(*v, 0.5), [AR.uv('r_dome', *t) for t in ((0.12, za / 60), (0.88, za / 60), (0.88, zb / 60), (0.12, zb / 60))])
        x, y = o(m, 0, -9.3)[:2]; F.prisme(x, y, 2.4, 1.6, 35.2, 37.0, 8, (112, 122, 122), True); F.prisme(x, y, 0.7, 0.5, 37.0, 40.6, 6, BRONZE, True)
    suite(P, f, 'r_hotel', 0, 25.0, 4.6, 0.4, o1); toit(P, f, o1, f.L, 25.0, 4.6, prof=30.0, bouts=False); g = pan((543, -343.1), (543, -376)); suite(P, g, 'r_hotel', 0, 25.0, 4.6); toit(P, g, 0, g.L, 25.0, 4.6, bouts=False); bandeau(P, f, o1, f.L + 0.4, 24.5, 25.1, 0.9)


COINS = (404, 834, 898, 905, 1146, 1156, 1313, 1319, 1373, 1512)                                       # bouts de maison sur une rue : ils ont leurs croisées, les autres pignons sont aveugles


def immeubles(P, B, graine):
    """Maisons d'un quai : (x est, x ouest, y est, y ouest, niveaux, image) ; l'image est coupée au toit, jamais étirée : un niveau de plus est une rangée de croisées de plus."""
    r = np.random.RandomState(graine)
    for a, b, ya, yb, et, k in B:
        f = pan((a, ya), (b, yb)); rue = [(s, e) for x, s, e in ((a, -0.25, -1), (b, f.L + 0.25, 1)) if x in COINS]
        if isinstance(k, str): h, w = {n: (q[1], q[0]) for n, q in MORCEAUX.items()}[k]; suite(P, f, k, 0, h, w); bandeau(P, f, 0, f.L, h - 0.5, h + 0.05, 0.6); toit(P, f, 0, f.L, h, 1.6 if k == 'r_duban' else 3.2, bouts=k != 'r_duban'); [P.flanc(f, x, -6.0 * i, -6.0 * (i + 1), 0, h, e, k, (0, 0, 1, 1)) for x, e in rue for i in (0, 1)]; continue
        haut = NIV[et - 2][1] + 0.95; h = haut * (0.95 + 0.1 * r.rand()); w = MORCEAUX['r_quai%d' % k][0]; n = max(1, round(f.L / w)); l = f.L / n; m = r.rand() > 0.5
        [P.pan(f, i * l, 0, (i + 1) * l, h, 0, 'r_quai%d' % k, (1 if m else 0, 0, 0 if m else 1, haut / 23.2)) for i in range(n)]; bandeau(P, f, 0, f.L, h - 0.35, h + 0.05, 0.5); toit(P, f, 0, f.L, h, 3.2 + 1.8 * r.rand()); [P.flanc(f, x, -6.0 * i, -6.0 * (i + 1), 0, h, e, 'r_quai%d' % k, (0, 0, 1, haut / 23.2)) for x, e in rue for i in (0, 1)]


def caisse(P):
    """Caisse des dépôts : longue façade d'arcades et de trois étages, avant-corps du milieu, retour sur la rue du Bac."""
    f = pan((818, -342.2), (717, -343.5)); suite(P, f, 'r_cdc', 0, 19.0, 4.7); bandeau(P, f, 0, f.L, 18.2, 18.8, 0.7); bandeau(P, f, 0, f.L, 4.9, 5.2, 0.3); toit(P, f, 0, f.L, 19.0, 3.8, bouts=False); g = pan((821, -376), (821, -345)); suite(P, g, 'r_cdc', 0, 19.0, 4.7); toit(P, g, 0, g.L, 19.0, 3.8, bouts=False); h = pan((821, -345), (818, -342.2)); P.pan(h, 0, 0, h.L, 19, 0, 'r_cdc')
    a, b = 36.0, 67.0; suite(P, f, 'r_cdc', 0, 19.0, 4.7, 1.1, a, b); [P.flanc(f, s, 1.1, 0, 0, 19.6, e, 'nu', (0, 0, 0.3, 1)) for s, e in ((a, -1), (b, 1))]; bandeau(P, f, a, b, 18.2, 19.0, 1.9); [P.bloc(f, s, s + 1.4, -4.5, -2.8, 21.6, 26.0, 'nu', (0, 0, 0.4, 0.8), dos=True) for s in (12, 34, 56, 80, 96)]


def legion_volume(P, F):
    """Palais de la Légion d'honneur : corps bas, rotonde à colonnes engagées sous une coupole de cuivre vert, statues au bord du toit, terrasse à balustres."""
    f = pan((492, -353.5), (432, -353.5)); suite(P, f, 'r_legion', 1.2, 12.2, 4.8); bandeau(P, f, 0, f.L, 11.0, 11.5, 0.6); [P.flanc(f, s, 0, -18, 0, 12.2, e, 'nu', (0, 0, 1, 1)) for s, e in ((0, -1), (f.L, 1))]; P.plat(f, 0, f.L, 0, -18, 12.2, 1); P.pan(f, 0, 12.2, f.L, 14.6, -6, 'r_dome', (0.3, 0.6, 0.7, 0.9), d1=-12)
    cx, cy = J(462.5, -354.0); R, n = 7.2, 14; p = lambda t, r, z: (cx - r * math.sin(t), cy - r * math.cos(t), z)
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n; m = (a + b) / 2; N = (-math.sin(m), -math.cos(m), 0); P.face([p(a, R, 1.2), p(b, R, 1.2), p(b, R, 12.2), p(a, R, 12.2)], N, [AR.uv('r_legion', *v) for v in (((i % 2) / 2, 0), ((i % 2 + 1) / 2, 0), ((i % 2 + 1) / 2, 1), ((i % 2) / 2, 1))])
        F.plan([p(a, R + 0.7, 11.0), p(b, R + 0.7, 11.0), p(b, R + 0.7, 11.6), p(a, R + 0.7, 11.6)], (214, 204, 180), N); F.plan([p(a, R + 0.7, 11.6), p(b, R + 0.7, 11.6), p(b, R - 1.4, 12.2), p(a, R - 1.4, 12.2)], (214, 204, 180), (0, 0, 1))
        if i % 2 == 0: F.prisme(*p(a + 0.1, R + 0.35, 0)[:2], 0.55, 0.48, 1.2, 11.0, 6, (222, 210, 184))
        if i % 4 == 1: F.prisme(*p(m, R - 0.2, 0)[:2], 0.5, 0.3, 12.2, 14.2, 5, (206, 196, 172), True)
    K = [(12.2, 6.6), (14.6, 6.1), (16.6, 4.9), (18.0, 3.0), (18.7, 0.4)]; [F.prisme(cx, cy, ra, rb, za, zb, 16, (112, 156, 134)) for (za, ra), (zb, rb) in zip(K, K[1:])]; F.prisme(cx, cy, 0.09, 0.05, 18.6, 25.0, 4, (190, 186, 176))
    w = pan((500, -341.5), (424, -341.5)); B = lambda s0, s1, z0, z1, d, c: F.plan([w.P(s0, z0, d), w.P(s1, z0, d), w.P(s1, z1, d), w.P(s0, z1, d)], c, w.v(0, 1)); [B(0, w.L, *v) for v in ((0, 1.2, 0, (204, 194, 170)), (1.2, 1.35, 0.1, (222, 212, 188)), (2.05, 2.25, 0.1, (222, 212, 188)))]; [B(s, s + 0.5, 1.35, 2.05, 0, (212, 202, 178)) for s in np.arange(0.5, w.L - 1, 1.1)]


def institut_volume(P, F):
    """L'Institut : pavillons carrés à grands combles, ailes en quart de rond, portique à colonnes et fronton, tambour et coupole à côtes dorées, lanternon."""
    def pavillon(L_, z=17.0):
        for f in RU.chaine([J(*q) for q in L_]): suite(P, f, 'r_institut', 0, z, 5.0); bandeau(P, f, -0.4, f.L + 0.4, 14.6, 15.3, 0.7); [P.pan(f, f.L * i / 3, z, f.L * (i + 1) / 3, z + 5.4, -0.6, 'r_comble', d1=-2.6) for i in range(3)]; P.pan(f, 1.5, z + 5.4, f.L - 1.5, z + 6.4, -2.6, 'nu', (0, 0, 1, 0.1), d1=-9)
        a, b = J(*L_[1]), J(*L_[2]); [F.prisme(a[0] + (b[0] - a[0]) * t + 0.7, a[1] + (b[1] - a[1]) * t, 0.55, 0.4, z, z + 1.9, 5, (216, 206, 182), True) for t in (0.04, 0.35, 0.65, 0.96)]
    pavillon([(1396.3, -301.0), (1394.0, -282.3), (1374.1, -284.5), (1376.6, -304.0)]); pavillon([(1506.0, -292.0), (1503.3, -268.8), (1483.2, -271.0), (1485.3, -287.2)])
    for L_ in ([(1433.5, -309.3), (1426.0, -310.6), (1419.2, -308.6), (1413.5, -305.0), (1409.7, -301.4), (1406.7, -296.9), (1396.0, -298.2)], [(1485.3, -287.2), (1474.5, -288.5), (1472.6, -293.7), (1468.8, -299.4), (1463.3, -304.2), (1456.5, -307.5)]):
        for f in RU.chaine([J(*q) for q in L_]): suite(P, f, 'r_aile', 0, 13.0, 5.0); bandeau(P, f, 0, f.L, 10.6, 11.1, 0.5); P.pan(f, 0, 12.0, f.L, 14.6, -2.5, 'r_dome', (0.2, 0.6, 0.8, 0.9), d1=-7)
    f = pan((1452.0, -302.6), (1434.4, -304.6)); L = f.L; P.pan(f, 0, 0, L, 15.0, 0, 'nu', (0, 0, 1, 1), 'ombre'); [P.colonne(f, s, 0.9, 0.78, 1.0, 12.6, 6, case='nu') for s in np.linspace(1.2, L - 1.2, 6)]; bandeau(P, f, -0.3, L + 0.3, 12.6, 15.0, 1.9); [P.flanc(f, s, 0, -8, 0, 15.0, e, 'nu', (0, 0, 0.8, 1)) for s, e in ((0, -1), (L, 1))]
    P.face([f.P(-0.3, 15.0, 1.9), f.P(L + 0.3, 15.0, 1.9), f.P(L / 2, 19.4, 1.9)], f.v(0, 1), [AR.uv('nu', *v) for v in ((0, 0), (1, 0), (0.5, 0.6))]); [P.face([f.P(s, 15.0, 2.3), f.P(L / 2, 19.7, 2.3), f.P(L / 2, 19.7, -6), f.P(s, 15.0, -6)], f.v(e, 0, 1.6), [AR.uv('r_dome', *v) for v in ((0.2, 0.6), (0.8, 0.6), (0.8, 0.9), (0.2, 0.9))]) for s, e in ((-0.3, -1), (L + 0.3, 1))]; P.pan(f, L / 2 - 0.9, 0.0, L / 2 + 0.9, 6.0, 0.05, 'sombre', (0, 0, 1, 1), 'ombre')
    cx, cy = J(1444.4, -315.3); n = 16; T = [2 * math.pi * i / n for i in range(n + 1)]; p = lambda t, r, z: (cx + r * math.cos(t), cy + r * math.sin(t), z)
    def anneau(ra, za, rb, zb, case, v0, v1):
        for a, b in zip(T, T[1:]): m = (a + b) / 2; P.face([p(a, ra, za), p(b, ra, za), p(b, rb, zb), p(a, rb, zb)], (math.cos(m), math.sin(m), (ra - rb) / max(0.01, zb - za)), [AR.uv(case, *v) for v in ((0, v0), (1, v0), (1, v1), (0, v1))])
    anneau(9.6, 13.0, 9.6, 16.0, 'nu', 0, 0.8); anneau(9.4, 16.0, 9.4, 25.0, 'r_tambour', 0, 1); anneau(10.0, 23.4, 10.0, 24.2, 'nu', 0, 0.2); anneau(10.0, 24.2, 9.2, 24.8, 'nu', 0, 0.2); D = [(25.0, 9.2), (28.0, 9.0), (31.0, 8.0), (33.6, 6.2), (35.6, 3.9), (36.6, 2.0)]
    for (za, ra), (zb, rb) in zip(D, D[1:]): anneau(ra, za, rb, zb, 'r_dome', (za - 25) / 11.7, (zb - 25) / 11.7)
    for ra, rb, za, zb, c in ((2.3, 2.3, 36.6, 37.3, (196, 182, 134)), (1.5, 1.4, 37.3, 40.6, (188, 180, 156)), (1.9, 1.7, 40.6, 41.1, (196, 182, 134)), (1.5, 0.3, 41.1, 43.4, (104, 112, 120)), (0.12, 0.08, 43.4, 46.0, (196, 170, 90))): F.prisme(cx, cy, ra, rb, za, zb, 8, c, True)


def ouest(P, F):
    """À l'ouest d'Orsay : hôtels du quai Anatole-France derrière leurs jardins, Légion d'honneur, mur du quai."""
    immeubles(P, [(280, 236, -389, -389, 4, 1), (302, 284, -384, -384, 6, 3), (321, 302, -384, -384, 5, 5), (343, 322, -349, -349, 6, 6), (364, 343, -349, -349, 7, 3), (386, 364, -348, -348, 6, 2), (404, 386, -348, -348, 5, 4)], 5); legion_volume(P, F); w = pan((321, -349), (240, -349)); F.plan([w.P(0, 0), w.P(w.L, 0), w.P(w.L, 2.4), w.P(0, 2.4)], (196, 186, 164), w.v(0, 1))


def est(P, F, statue=None):
    """D'Orsay à l'Institut."""
    orsay_volume(P, F, statue); caisse(P)
    immeubles(P, [(849, 834, -342, -342, 7, 3), (864, 849, -342, -342, 6, 2), (882, 864, -343, -343, 5, 6), (898, 882, -343, -343, 6, 5), (924, 905, -344, -344, 6, 1), (934, 924, -344, -344, 7, 2), (944, 934, -344, -344, 5, 4), (964, 944, -344, -344, 6, 3), (981, 964, -345, -345, 5, 5), (991, 981, -345, -345, 6, 6), (1000, 991, -345, -345, 5, 2), (1008, 1000, -346, -346, 5, 4), (1026, 1008, -346, -346, 6, 1), (1040, 1026, -346, -346, 4, 6), (1057, 1040, -347, -347, 6, 3), (1070, 1057, -347, -347, 5, 2), (1084, 1070, -347, -347, 7, 5), (1101, 1084, -348, -348, 6, 1), (1118, 1101, -347, -347, 5, 6), (1146, 1118, -347, -347, 5, 'r_tesse'),
                  (1169, 1156, -344, -344, 6, 4), (1183, 1169, -344, -344, 7, 3), (1191, 1183, -344, -344, 5, 2), (1240, 1191, -340, -343, 4, 1), (1292, 1240, -335, -340, 4, 'r_duban'), (1313, 1294, -331, -333, 5, 5), (1339, 1319, -324, -328, 5, 2), (1356, 1339, -322, -324, 5, 6), (1373, 1356, -315, -319, 6, 3), (1545, 1512, -291, -296, 4, 1), (1572, 1545, -288, -291, 5, 2), (1600, 1572, -284, -288, 5, 4)], 7)
    institut_volume(P, F)
