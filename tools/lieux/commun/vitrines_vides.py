"""T571 : les vitrines des commerces fermés, en travaux ou à louer, et les fonds qui séparent des voisins du même métier. Jusque-là, des baies
blanches sans rien et partout les deux mêmes affiches rouge et bleue. Chacune a maintenant sa vitrophanie : toits de Paris la nuit, papier
kraft scotché, rideau roulant peint, feuillage. S'ajoute aux tables de `pieces_vitrine.py` ; aucun programme, aucun maillage de plus."""
import math, random

import pieces_vitrine as PV
from silhouettes import courbe, teinte


def f_toits(t):
    """Toits de Paris la nuit, cheminées, fenêtres allumées, lune et ballon ; les deux bords se raccordent."""
    [t.ell(0.2 + 0.31 * k, 1.5 + 0.62 * ((k * 7) % 5) / 5, 0.016, 0.016, (238, 226, 180)) for k in range(11)]; t.ell(2.9, 1.86, 0.2, 0.2, (248, 232, 178)); t.ell(2.99, 1.92, 0.17, 0.17, (38, 58, 92))
    t.ell(0.92, 1.76, 0.27, 0.3, (222, 108, 76)); t.ell(0.92, 1.76, 0.12, 0.3, (246, 222, 170)); t.poly([(0.74, 1.54), (1.1, 1.54), (0.98, 1.38), (0.86, 1.38)], (190, 84, 62)); t.rect(0.86, 1.26, 0.98, 1.34, (150, 104, 66))
    for c, L in (((62, 88, 124), ((0.0, 0.7, 1.06), (0.7, 1.7, 1.24), (1.7, 2.5, 1.0), (2.5, 3.5, 1.3))), ((226, 214, 186), ((-0.3, 0.45, 0.62), (0.45, 1.25, 0.84), (1.25, 2.15, 0.66), (2.15, 2.9, 0.9), (2.9, 3.8, 0.62)))):
        for i, (a, b, z) in enumerate(L):
            t.poly([(a, 0), (a, z), (a + 0.1, z + 0.2), (b - 0.1, z + 0.2), (b, z), (b, 0)], teinte(c, 1.0 - 0.08 * (i % 2))); t.rect(a + 0.16, z + 0.18, a + 0.3, z + 0.4, (178, 92, 66)); [t.rect(a + 0.17 + 0.05 * k, z + 0.4, a + 0.2 + 0.05 * k, z + 0.47, (206, 120, 84)) for k in range(2)]
            [t.rect(x, z - 0.32 - 0.36 * j, x + 0.12, z - 0.1 - 0.36 * j, (250, 206, 104) if (i + j + k) % 3 else (54, 74, 104)) for j in range(3) for k in range(4) for x in (a + 0.1 + 0.19 * k,) if x + 0.14 < b and z - 0.32 - 0.36 * j > 0]


def f_kraft(t):
    """Vitrine close de papier kraft : lés froissés qui se chevauchent, ruban de masquage, un carton blanc."""
    r = random.Random(4)
    for k in range(4):
        a = 0.875 * k; t.rect(a, 0, a + 0.875, 2.3, teinte((186, 146, 98), (1.0, 0.92, 1.06, 0.96)[k])); t.rect(a, 0, a + 0.035, 2.3, (142, 106, 68))
        for _ in range(5): x, z = a + 0.1 + 0.6 * r.random(), 0.2 + 1.9 * r.random(); t.ligne([(x, z), (x + 0.24 * r.random(), z + 0.2 * r.random() - 0.1)], (160, 122, 80), 0.02)
        [t.poly([(a - 0.1, z), (a + 0.12, z + 0.05), (a + 0.11, z + 0.12), (a - 0.11, z + 0.07)], (240, 226, 178)) for z in (0.5, 1.2, 1.9)]
    t.rect(1.22, 1.02, 2.3, 1.74, (246, 242, 230), 0.02); t.rect(1.32, 1.46, 2.2, 1.6, (52, 64, 72)); [t.rect(1.32, z, 1.32 + w, z + 0.05, (150, 146, 138)) for z, w in ((1.32, 0.8), (1.2, 0.62))]


def f_rideau(t):
    """Rideau roulant baissé, une fresque de grands arcs peinte d'un bord à l'autre."""
    for x, z, k in ((0.85, 0.1, 1.5), (2.7, 0.1, 1.24)):
        for i, c in enumerate(((226, 104, 72), (244, 190, 92), (242, 230, 206), (74, 140, 138), (40, 66, 92))): t.ell(x, z, k * (1 - 0.19 * i), k * (1 - 0.19 * i), c)
    t.ell(1.86, 1.86, 0.22, 0.22, (244, 190, 92))
    for j in range(23): t.rect(0, 0.1 * j, 3.5, 0.1 * j + 0.018, (58, 66, 74)); t.rect(0, 0.1 * j + 0.075, 3.5, 0.1 * j + 0.085, (214, 218, 216))
    t.rect(0, 0, 3.5, 0.07, (74, 82, 88)); t.rect(1.6, 0.03, 1.9, 0.12, (196, 168, 96))


def f_feuilles(t):
    """Grandes feuilles et fleurs de pavot sur vert sombre."""
    r = random.Random(9)
    for k in range(26):
        x, z, l, a = 3.5 * ((k * 0.7549) % 1), 2.3 * ((k * 0.5698) % 1), 0.55 + 0.35 * r.random(), 2 * math.pi * r.random(); u, v = (math.cos(a) * l, math.sin(a) * l); c = ((62, 122, 86), (108, 156, 92), (40, 96, 76), (160, 184, 110))[k % 4]
        t.poly(courbe([(x, z), (x + u * 0.5 - v * 0.24, z + v * 0.5 + u * 0.24), (x + u, z + v)]) + courbe([(x + u, z + v), (x + u * 0.5 + v * 0.24, z + v * 0.5 - u * 0.24), (x, z)]), c); t.ligne([(x, z), (x + u * 0.92, z + v * 0.92)], teinte(c, 0.7), 0.02)
    for x, z, k in ((0.5, 1.5, 1.0), (1.5, 0.7, 0.8), (2.4, 1.7, 1.1), (3.0, 0.6, 0.9)):
        [t.ell(x + 0.13 * k * math.cos(q), z + 0.13 * k * math.sin(q), 0.13 * k, 0.13 * k, (238, 126, 96) if j % 2 else (246, 160, 120)) for j, q in enumerate((0.3, 1.55, 2.8, 4.1, 5.3))]; t.ell(x, z, 0.07 * k, 0.07 * k, (250, 220, 130))


def f_casier(t):
    """Casiers à vin en croisillons, culs de bouteilles et capsules."""
    for i in range(12):
        for j in range(8): x, z = 0.15 + 0.3 * i, 0.15 + 0.29 * j; t.ell(x, z, 0.1, 0.1, ((36, 60, 44), (60, 26, 34), (30, 44, 40), (92, 74, 40))[(i * 5 + j * 3) % 4]); t.ell(x - 0.02, z + 0.02, 0.045, 0.045, ((176, 40, 52), (214, 176, 90), (90, 130, 96))[(i + 2 * j) % 3])
    [t.rect(0.3 * i - 0.012, 0, 0.3 * i + 0.012, 2.3, (166, 118, 72)) for i in range(13)]; [t.rect(0, 0.29 * j - 0.012, 3.5, 0.29 * j + 0.012, (190, 140, 90)) for j in range(9)]


PV.FONDS.update({'f-toits': ((38, 58, 92), (28, 42, 70), f_toits), 'f-kraft': ((186, 146, 98), (170, 130, 86), f_kraft), 'f-rideau': ((132, 146, 152), (96, 108, 116), f_rideau), 'f-feuilles': ((26, 62, 52), (20, 48, 42), f_feuilles),
                 'f-casier': ((74, 48, 34), (56, 36, 28), f_casier), 'f-bocaux': ((84, 58, 42), (62, 42, 32), PV.etagere('flacons', (120, 82, 54), [(214, 160, 70), (52, 38, 30), (232, 216, 178), (150, 92, 40), (96, 112, 62)], 12)), 'f-paon': ((44, 104, 108), (30, 76, 82), PV.velours((52, 118, 120)))})
PV.METIERS['vide'] = (('f-toits', 'f-kraft', 'f-rideau', 'f-feuilles'), (150, 138, 118), (176, 164, 142), ())
