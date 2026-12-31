"""Objets de vitrine de la rue Royale et de la place de la Madeleine (T566) : porcelaine, cristal, argent, caviar, chocolat, voiture, sport.
Même toile et même découpe que `pieces_vitrine.py`, qu'ils complètent ; aucun produit copié, seulement le genre de chose qu'on y vend."""
import math

import pieces_vitrine as PV
from pieces_vitrine import BLANC, IVOIRE, LAITON, OR, Toile, bocaux, coffrets, flacons, macarons, maille, manteau, montres, bijoux, robe, socle, tailleur, velours, etagere
from silhouettes import courbe, teinte

ARGENT, GLACE = (206, 210, 214), (206, 226, 238)


def assiettes(b, s):
    """Trois assiettes debout à marli peint, tasse et théière : la table dressée d'un porcelainier."""
    t = Toile(1.3, 1.3); socle(t, 0.02, 1.28, 0.42, s)
    for x, z, r in ((0.27, 0.68, 0.25), (0.68, 0.84, 0.31), (1.06, 0.66, 0.22)): t.ell(x, z, r, r, IVOIRE); t.ell(x, z, r * 0.94, r * 0.94, b); t.ell(x, z, r * 0.74, r * 0.74, BLANC); t.ell(x, z, r * 0.3, r * 0.3, teinte(b, 1.3)); t.ell(x, z, r * 0.18, r * 0.18, BLANC)
    t.rect(0.44, 0.42, 0.5, 0.56, OR); t.poly(courbe([(0.2, 0.42), (0.16, 0.5), (0.24, 0.6), (0.36, 0.6), (0.44, 0.5), (0.4, 0.42)]), BLANC); t.rect(0.22, 0.57, 0.38, 0.6, b); t.ell(0.3, 0.63, 0.03, 0.03, OR); return t


def cristal(C):
    """Grands vases taillés sur tablette éclairée : facettes claires et arêtes sombres."""
    t = Toile(1.3, 1.45); t.rect(0.0, 0.0, 1.3, 0.4, (236, 234, 228)); t.rect(0.0, 0.36, 1.3, 0.42, (255, 252, 240))
    for (x, w, h), c in zip(((0.24, 0.2, 0.62), (0.66, 0.27, 0.98), (1.08, 0.19, 0.5)), C):
        P = [(x - w * 0.55, 0.42), (x - w * 0.8, 0.42 + h * 0.45), (x - w * 0.5, 0.42 + h * 0.8), (x - w * 0.9, 0.42 + h)]; t.poly(P + [(2 * x - a, z) for a, z in P[::-1]], c); n = 5
        for k in range(n): u = -0.7 + 1.4 * k / (n - 1); t.poly([(x + u * w * 0.7, 0.44), (x + u * w * 0.98, 0.42 + h * 0.45), (x + (u + 0.16) * w * 0.9, 0.42 + h * 0.45), (x + (u + 0.12) * w * 0.66, 0.44)], teinte(c, 1.32 if k % 2 else 0.72)); t.ligne([(x + u * w * 0.98, 0.42 + h * 0.45), (x + u * w * 0.62, 0.42 + h * 0.8), (x + u * w * 1.05, 0.41 + h)], teinte(c, 1.4 if k % 2 else 0.7), 0.018)
        t.ell(x, 0.42 + h, w * 0.88, 0.03, teinte(c, 1.25))
    return t


def argent():
    """Candélabre, théière et timbales sur un socle sombre."""
    t = Toile(1.3, 1.45); socle(t, 0.02, 1.28, 0.44, (96, 84, 76)); g = teinte(ARGENT, 0.7)
    t.poly([(0.22, 0.44), (0.5, 0.44), (0.39, 0.52), (0.38, 0.98), (0.34, 0.98), (0.33, 0.52)], ARGENT); [t.trait([(0.36, 0.86), (0.36 + s * 0.12, 0.8), (0.36 + s * 0.22, 0.98)], ARGENT, 0.035) for s in (-1, 1)]
    for x, z in ((0.14, 0.98), (0.36, 1.06), (0.58, 0.98)): t.rect(x - 0.045, z - 0.02, x + 0.045, z + 0.03, g); t.rect(x - 0.022, z + 0.03, x + 0.022, z + 0.26, (250, 246, 232)); t.ell(x, z + 0.3, 0.018, 0.035, (255, 214, 120))
    t.poly(courbe([(0.74, 0.44), (0.7, 0.62), (0.84, 0.78), (1.0, 0.78), (1.12, 0.62), (1.08, 0.44)]), ARGENT); t.trait([(1.1, 0.7), (1.26, 0.64), (1.1, 0.5)], g, 0.03); t.trait([(0.74, 0.56), (0.64, 0.62), (0.62, 0.76)], ARGENT, 0.045); t.ell(0.92, 0.83, 0.035, 0.035, g); t.rect(0.82, 0.5, 0.88, 0.74, (246, 248, 250), 0.03); return t


def medailles():
    t = Toile(1.0, 1.3); socle(t, 0.04, 0.96, 0.4, (56, 34, 36)); t.rect(0.08, 0.36, 0.92, 1.2, (88, 28, 38), 0.02)
    for k, c in enumerate(((190, 40, 46), (40, 70, 140), (46, 110, 76), (214, 170, 70), (120, 60, 120), (200, 90, 40))): x, z = 0.24 + 0.26 * (k % 3), 1.1 - 0.38 * (k // 3); t.rect(x - 0.035, z - 0.14, x + 0.035, z, c); t.ell(x, z - 0.2, 0.065, 0.065, OR); t.ell(x, z - 0.2, 0.036, 0.036, (244, 214, 130))
    return t


def voiture(c):
    """Berline électrique vue de face, sans calandre ni emblème."""
    t = Toile(2.1, 1.5); [t.rect(x, 0.02, x + 0.24, 0.5, (26, 26, 28), 0.05) for x in (0.12, 1.74)]
    t.poly(courbe([(0.08, 0.3), (0.06, 0.72), (0.2, 0.9), (0.42, 0.98), (1.68, 0.98), (1.9, 0.9), (2.04, 0.72), (2.02, 0.3)]), c); t.poly(courbe([(0.4, 0.94), (0.58, 1.38), (0.8, 1.47), (1.3, 1.47), (1.52, 1.38), (1.7, 0.94)]), teinte(c, 0.8)); t.poly(courbe([(0.47, 0.96), (0.63, 1.34), (0.82, 1.42), (1.28, 1.42), (1.47, 1.34), (1.63, 0.96)]), (44, 54, 64))
    t.poly([(0.66, 0.97), (0.8, 1.4), (0.98, 1.41), (0.86, 0.97)], (96, 112, 126)); t.rect(0.1, 0.2, 2.0, 0.34, (40, 40, 44), 0.05); t.rect(0.55, 0.36, 1.55, 0.44, teinte(c, 0.62), 0.03); [t.poly([(1.05 + s * 0.94, 0.72), (1.05 + s * 0.6, 0.67), (1.05 + s * 0.62, 0.74), (1.05 + s * 0.9, 0.83)], (250, 252, 255)) for s in (-1, 1)]
    t.ligne([(0.3, 0.88), (1.05, 0.91), (1.8, 0.88)], teinte(c, 1.18), 0.02); [t.ell(1.05 + s * 0.8, 1.02, 0.1, 0.06, teinte(c, 0.9)) for s in (-1, 1)]; return t


def velo(c):
    t = Toile(1.75, 1.15)
    for x in (0.36, 1.38): t.ell(x, 0.35, 0.345, 0.345, (30, 30, 32)); t.ell(x, 0.35, 0.29, 0.29, (212, 206, 192)); [t.ligne([(x - 0.28 * math.cos(a), 0.35 - 0.28 * math.sin(a)), (x + 0.28 * math.cos(a), 0.35 + 0.28 * math.sin(a))], (120, 120, 122), 0.012) for a in (0.2, 0.98, 1.77, 2.55)]
    for Q in ([(0.36, 0.35), (0.62, 0.84), (1.18, 0.86), (0.8, 0.33), (0.36, 0.35)], [(0.8, 0.33), (0.6, 0.96)], [(1.16, 0.98), (1.38, 0.35)]): t.ligne(Q, c, 0.055)
    t.rect(0.48, 0.95, 0.74, 1.01, (28, 28, 30), 0.02); t.trait([(1.16, 0.98), (1.3, 1.04), (1.36, 0.92)], (28, 28, 30), 0.04); t.ell(0.8, 0.33, 0.09, 0.09, (60, 60, 62)); return t


def ballons():
    t = Toile(1.1, 1.3); t.rect(0.0, 0.0, 1.1, 1.28, (92, 98, 108)); [t.rect(0.0, z - 0.05, 1.1, z, (150, 154, 160)) for z in (0.12, 0.72)]
    for x, z, r, c in ((0.24, 0.32, 0.2, (236, 130, 40)), (0.66, 0.3, 0.18, (244, 244, 240)), (0.94, 0.24, 0.12, (214, 230, 60)), (0.3, 0.9, 0.18, (40, 90, 200)), (0.72, 0.92, 0.2, (206, 44, 48))): t.ell(x, z, r, r, c); t.trait([(x - r * 0.9, z), (x, z + r * 0.35), (x + r * 0.9, z)], teinte(c, 0.6), 0.025); t.ligne([(x, z - r * 0.94), (x, z + r * 0.94)], teinte(c, 0.6), 0.02)
    return t


def caviar(c):
    """Pyramide de boîtes rondes et plates, une coupe ouverte sur glace."""
    t = Toile(1.2, 1.3); t.rect(0.0, 0.0, 1.2, 0.44, (54, 40, 34)); t.rect(0.0, 0.4, 1.2, 0.46, LAITON)
    for x, z in ((0.2, 0.46), (0.5, 0.46), (0.35, 0.6), (0.2, 0.74), (0.5, 0.74), (0.35, 0.88)): t.rect(x - 0.14, z, x + 0.14, z + 0.12, c, 0.02); t.rect(x - 0.14, z + 0.045, x + 0.14, z + 0.075, OR); t.ell(x, z + 0.125, 0.14, 0.022, teinte(c, 1.4))
    t.poly(courbe([(0.72, 0.72), (0.82, 0.5), (1.06, 0.5), (1.16, 0.72)]), GLACE); t.ell(0.94, 0.74, 0.21, 0.07, (240, 246, 250)); t.ell(0.94, 0.79, 0.13, 0.05, c); t.ell(0.94, 0.81, 0.11, 0.035, (24, 24, 28)); return t


def pots():
    """Pots de grès à bouchon et tirage à la pompe : le moutardier."""
    t = Toile(1.2, 1.35); t.rect(0.0, 0.0, 1.2, 0.46, (44, 40, 38)); t.rect(0.0, 0.42, 1.2, 0.48, OR)
    for k, (x, z, h) in enumerate(((0.16, 0.48, 0.28), (0.44, 0.48, 0.28), (0.72, 0.48, 0.28), (1.02, 0.48, 0.36), (0.3, 0.8, 0.26), (0.58, 0.8, 0.26))): w = 0.12; t.rect(x - w, z, x + w, z + h, (236, 226, 204), 0.04); t.rect(x - w, z + h * 0.24, x + w, z + h * 0.62, ((30, 30, 32), (206, 156, 40))[k % 2]); t.rect(x - w * 0.6, z + h, x + w * 0.6, z + h + 0.05, (160, 116, 70), 0.01)
    return t


def cacao():
    """Formes de chocolat : une vague de feuilles et des demi-sphères vernies vertes et ambrées."""
    t = Toile(1.3, 1.5); t.rect(0.0, 0.0, 1.3, 0.34, (34, 74, 68)); C = [(96, 54, 34), (74, 40, 26), (118, 70, 44)]
    for k in range(6): a = 0.4 + 0.42 * k; t.poly(courbe([(0.42, 0.34), (0.42 + 0.5 * math.cos(a), 0.6 + 0.5 * math.sin(a) * 0.8), (0.42 + 0.34 * math.cos(a + 0.5), 0.86 + 0.5 * abs(math.sin(a))), (0.44, 0.5)]), C[k % 3])
    for x, z, c in ((0.92, 0.42, (70, 140, 70)), (1.14, 0.42, (190, 110, 40)), (1.03, 0.58, (60, 120, 110)), (0.94, 0.72, (170, 84, 36)), (1.12, 0.72, (90, 150, 80))): t.ell(x, z, 0.1, 0.085, c); t.ell(x - 0.03, z + 0.03, 0.03, 0.022, teinte(c, 1.7))
    return t


def ecrans(C):
    t = Toile(1.4, 1.4); t.rect(0.02, 0.0, 1.38, 0.42, (226, 226, 224)); t.rect(0.6, 0.42, 0.8, 0.52, (60, 60, 64)); t.rect(0.1, 0.5, 1.3, 1.3, (24, 24, 26), 0.02); t.rect(0.14, 0.54, 1.26, 1.26, C[0]); t.poly([(0.14, 0.54), (1.26, 0.54), (1.26, 0.8), (0.9, 0.98), (0.56, 0.74), (0.14, 0.92)], C[1]); t.ell(0.98, 1.1, 0.08, 0.08, C[2]); return t


def atelier():
    """Échelle double, seau, plante et rouleaux : le bricolage."""
    t = Toile(1.4, 1.75); [t.ligne([(0.16 + 0.12 * s, 0.02), (0.34, 1.6)], (232, 168, 50) if s < 1 else (180, 130, 44), 0.05) for s in (0, 3)]; [t.ligne([(0.2 + 0.05 * k, 0.3 + 0.3 * k), (0.5 - 0.05 * k, 0.3 + 0.3 * k)], (246, 196, 90), 0.045) for k in range(4)]
    t.poly([(0.62, 0.0), (0.92, 0.0), (0.98, 0.38), (0.56, 0.38)], (60, 130, 72)); [t.trait([(0.77, 0.36), (0.77 + 0.16 * s, 0.7), (0.77 + 0.3 * s, 0.94 - 0.1 * abs(s))], (72, 136, 72) if s % 2 else (96, 160, 84), 0.085) for s in (-1, 0, 1)]; t.trait([(0.77, 0.4), (0.76, 0.8), (0.8, 1.14)], (84, 148, 78), 0.09)
    for k, c in enumerate(((206, 60, 50), (60, 110, 160), (240, 236, 226))): t.rect(1.04 + 0.11 * k, 0.02, 1.13 + 0.11 * k, 0.86 - 0.1 * k, c, 0.02)
    return t


def truffes():
    """Cloches de verre sur des truffes noires, bocaux d'huile."""
    t = Toile(1.25, 1.35); t.rect(0.0, 0.0, 1.25, 0.44, (62, 44, 34)); t.rect(0.0, 0.4, 1.25, 0.46, LAITON)
    for x in (0.26, 0.74): t.poly(courbe([(x - 0.2, 0.42), (x - 0.19, 0.86), (x, 1.0), (x + 0.19, 0.86), (x + 0.2, 0.42)]), (222, 226, 216)); t.ell(x, 1.02, 0.03, 0.03, LAITON); [t.ell(x + u, 0.56 + v, 0.075, 0.065, c) for u, v, c in ((-0.09, 0, (44, 34, 30)), (0.08, 0, (58, 46, 40)), (0, 0.1, (36, 28, 26)))]
    for x, c in ((1.02, (206, 170, 60)), (1.15, (150, 160, 70))): t.rect(x - 0.05, 0.42, x + 0.05, 0.8, c, 0.02); t.rect(x - 0.03, 0.8, x + 0.03, 0.9, (40, 36, 32))
    return t


def tablee(c):
    """Table nappée et lampe à abat-jour, au restaurant."""
    t = Toile(1.2, 1.5); t.poly([(0.08, 0.72), (1.12, 0.72), (1.18, 0.0), (0.02, 0.0)], (246, 240, 226)); [t.poly([(0.1 + 0.22 * k, 0.0), (0.18 + 0.22 * k, 0.0), (0.22 + 0.2 * k, 0.7)], (222, 212, 194)) for k in range(5)]; t.rect(0.06, 0.7, 1.14, 0.75, BLANC, 0.01)
    t.rect(0.57, 0.75, 0.62, 1.06, LAITON); t.poly([(0.36, 1.04), (0.84, 1.04), (0.72, 1.34), (0.48, 1.34)], c); t.rect(0.36, 1.02, 0.84, 1.07, teinte(c, 1.35)); [(t.poly([(x - 0.07, 1.04), (x + 0.07, 1.04), (x, 0.88)], (214, 226, 230)), t.rect(x - 0.012, 0.75, x + 0.012, 0.9, (214, 226, 230))) for x in (0.22, 0.98)]; return t


def f_1900(t):
    """Salle Belle Époque : miroirs dans des cadres en coup de fouet, banquette rouge, appliques à tulipes."""
    t.rect(0, 0, 3.5, 0.8, (120, 32, 34)); [t.rect(0.44 * k + 0.02, 0.1, 0.44 * k + 0.42, 0.74, (148, 42, 42), 0.05) for k in range(8)]
    for k in range(3): x = 0.1 + 1.16 * k; t.poly(courbe([(x, 0.86), (x + 0.02, 1.7), (x + 0.3, 2.1), (x + 0.68, 2.1), (x + 0.96, 1.7), (x + 0.98, 0.86)]), OR); t.poly(courbe([(x + 0.07, 0.92), (x + 0.09, 1.66), (x + 0.33, 2.02), (x + 0.65, 2.02), (x + 0.89, 1.66), (x + 0.91, 0.92)]), (206, 176, 128)); t.poly([(x + 0.2, 0.94), (x + 0.42, 0.94), (x + 0.74, 1.8), (x + 0.58, 1.94)], (232, 210, 164)); t.trait([(x + 0.12, 1.0), (x + 0.3, 1.4), (x + 0.14, 1.72), (x + 0.4, 1.98)], (150, 96, 44), 0.035)
    [(t.ell(x, 1.62, 0.09, 0.11, (255, 226, 170)), t.trait([(x, 1.5), (x + 0.05, 1.3), (x, 1.12)], LAITON, 0.03)) for x in (0.04, 1.17, 2.33, 3.46)]


def f_salon(t):
    """Salon de thé : lambris vert céladon à filets d'or, plafonnier et guéridon de gâteaux."""
    t.rect(0, 0, 3.5, 2.3, (186, 210, 190))
    for k in range(4): x = 0.06 + 0.87 * k; t.rect(x, 0.12, x + 0.78, 0.68, OR, 0.02); t.rect(x + 0.03, 0.15, x + 0.75, 0.65, (170, 200, 178)); t.rect(x, 0.8, x + 0.78, 2.12, OR, 0.03); t.rect(x + 0.035, 0.835, x + 0.745, 2.085, (204, 222, 204)); t.ell(x + 0.39, 1.62, 0.2, 0.27, (240, 226, 206)); t.ell(x + 0.39, 1.6, 0.13, 0.19, ((226, 160, 164), (150, 190, 200), (236, 200, 130), (196, 170, 210))[k])
    t.rect(0, 0.7, 3.5, 0.76, (250, 240, 214))


def f_passage(t):
    """Le bout d'une allée piétonne : deux rangs de maisons claires en fuite, devantures, bacs taillés, ciel."""
    t.rect(0, 0, 3.5, 2.3, (196, 214, 228)); t.poly([(0, 0), (3.5, 0), (2.05, 0.72), (1.45, 0.72)], (196, 188, 172))
    for s in (-1, 1):
        X = lambda u: 1.75 + s * u; t.poly([(X(1.75), 0), (X(0.3), 0.72), (X(0.3), 1.5), (X(1.75), 2.3)], (236, 226, 204) if s < 0 else (222, 208, 184))
        for k in range(4):
            a, b = 1.62 - 0.33 * k, 1.42 - 0.3 * k; h = lambda u, z: 0.5 * (1.75 - u) + z * (0.42 + 0.33 * (u / 1.75))
            for z in (1.25, 1.95): t.poly([(X(a), h(a, z)), (X(b), h(b, z)), (X(b), h(b, z + 0.42)), (X(a), h(a, z + 0.42))], (94, 104, 112))
            t.poly([(X(a), h(a, 0.05)), (X(b), h(b, 0.05)), (X(b), h(b, 0.95)), (X(a), h(a, 0.95))], ((40, 62, 56), (92, 40, 38), (44, 50, 74), (60, 52, 44))[k]); t.poly([(X(a - 0.03), h(a, 0.2)), (X(b + 0.03), h(b, 0.2)), (X(b + 0.03), h(b, 0.75)), (X(a - 0.03), h(a, 0.75))], (250, 220, 164)); t.ell(X(b - 0.08), h(b, 0.2), 0.05 + 0.02 * (3 - k), 0.09 + 0.025 * (3 - k), (58, 98, 52))
    t.rect(1.45, 0.72, 2.05, 1.62, (232, 222, 202)); [t.rect(1.52 + 0.17 * i, 0.98 + 0.22 * j, 1.61 + 0.17 * i, 1.12 + 0.22 * j, (110, 118, 126)) for i in range(3) for j in range(3)]


PV.PIECES.update({
    'assiettes1': lambda: assiettes((40, 70, 140), (226, 220, 208)), 'assiettes2': lambda: assiettes((176, 60, 54), (212, 202, 186)), 'cristal1': lambda: cristal([(196, 220, 232), (222, 236, 242), (150, 200, 214)]), 'cristal2': lambda: cristal([(176, 60, 70), (206, 226, 236), (60, 110, 160)]), 'cristal3': lambda: cristal([(226, 170, 80), (120, 180, 150), (214, 120, 140)]), 'argent': argent, 'medailles': medailles,
    'ecrins1': lambda: montres((18, 84, 60), [(60, 44, 34), (206, 176, 90), (24, 24, 26)]), 'ecrins2': lambda: montres((150, 118, 84), [(40, 40, 44), (120, 74, 44), (196, 200, 206)]), 'ecrins3': lambda: montres((206, 200, 188), [(40, 60, 110), (60, 44, 34), (150, 40, 44)]), 'parure1': lambda: bijoux((232, 226, 214), (44, 48, 74)), 'parure2': lambda: bijoux((70, 78, 106), (240, 234, 222)),
    'voiture': lambda: voiture((226, 230, 234)), 'velo': lambda: velo((214, 56, 44)), 'ballons': ballons, 'sport1': lambda: maille((40, 92, 214), (24, 28, 40), False), 'sport2': lambda: maille((236, 110, 40), (52, 56, 64), False), 'caviar1': lambda: caviar((38, 84, 160)), 'caviar2': lambda: caviar((28, 112, 112)), 'pots': pots, 'cacao': cacao, 'truffes': truffes,
    'ecrans1': lambda: ecrans([(80, 160, 226), (50, 120, 70), (255, 236, 150)]), 'ecrans2': lambda: ecrans([(236, 130, 70), (110, 40, 80), (255, 230, 180)]), 'atelier': atelier, 'tablee': lambda: tablee((226, 110, 92)), 'carafes': lambda: flacons([(190, 110, 40), (150, 74, 30), (214, 150, 60)], (70, 52, 42)), 'roses': lambda: coffrets([(238, 88, 150), (30, 28, 32), (244, 150, 186), (238, 88, 150), (30, 28, 32)], BLANC), 'macarons2': lambda: macarons([(172, 208, 176), (240, 176, 186), (246, 224, 160), (196, 150, 110)]),
    'tweed': lambda: tailleur((222, 214, 204), (30, 30, 32)), 'robe-gris': lambda: robe((206, 204, 206), (120, 118, 124), 0.36, 0.32), 'robe-nuit': lambda: robe((40, 46, 78), (206, 170, 90), 0.2, 0.3), 'cape': lambda: manteau((34, 78, 58), (150, 40, 44)), 'cape2': lambda: manteau((226, 224, 220), (90, 92, 100))})
uni = lambda c, s, f=None: (c, s, f or PV.panneaux(teinte(c, 0.96)))
PV.FONDS.update({'f-1900': ((104, 58, 34), (84, 40, 28), f_1900), 'f-salon': ((186, 210, 190), (206, 190, 160), f_salon), 'f-passage': ((196, 214, 228), (196, 188, 172), f_passage), 'f-vert': uni((26, 74, 54), (20, 50, 38), velours((30, 86, 62))), 'f-lames': uni((150, 108, 70), (110, 78, 52), velours((156, 112, 74))), 'f-rouge': uni((176, 40, 40), (120, 30, 32)), 'f-orange': uni((236, 116, 44), (190, 90, 40)), 'f-gris': uni((196, 196, 200), (170, 168, 168)),
                 'f-verre': ((226, 232, 236), (206, 210, 212), etagere('flacons', (244, 246, 246), [(206, 226, 236), (180, 210, 226), (236, 240, 244), (150, 196, 210)], 7)), 'f-faience': ((226, 214, 196), (190, 170, 146), etagere('boites', (206, 190, 166), [(244, 240, 232), (70, 100, 160), (214, 190, 120), (236, 232, 224)], 9)), 'f-noirrose': ((40, 32, 38), (30, 26, 30), etagere('boites', (34, 30, 34), [(238, 88, 150), (24, 22, 26), (244, 170, 200), (214, 180, 110)], 8))})
S = {'clair': ((206, 190, 164), (228, 220, 206)), 'sombre': ((70, 54, 44), (60, 46, 40)), 'vert': ((40, 60, 48), (30, 70, 52)), 'gris': ((176, 176, 176), (206, 206, 208))}
PV.METIERS.update({'porcelaine': (('f-faience',), *S['clair'], ('assiettes1', 'assiettes2')), 'cristal': (('f-verre',), *S['clair'], ('cristal1', 'cristal2', 'cristal3')), 'orfevre': (('f-lames',), *S['sombre'], ('argent',)), 'medailles': (('f-boites',), *S['sombre'], ('medailles',)), 'horlogerie': (('f-lames', 'f-noir', 'f-vert'), *S['sombre'], ('ecrins2', 'ecrins3', 'ecrins1')),
                   'joaillerie': (('f-sable', 'f-nuit'), *S['clair'], ('parure2', 'parure1')), 'couture': (('f-blanc', 'f-gris', 'f-vert'), *S['clair'], ('tweed', 'robe-nuit', 'cape', 'robe-gris', 'cape2')), 'restaurant': (('f-1900',), *S['sombre'], ('tablee',)), 'salonthe': (('f-salon',), (176, 150, 116), (178, 206, 186), ('macarons2', 'coffrets')), 'auto': (('f-gris',), *S['gris'], ('voiture',)),
                   'sport': (('f-gris',), *S['gris'], ('sport1', 'velo', 'sport2', 'ballons')), 'caviar': (('f-boites',), *S['sombre'], ('caviar1', 'caviar2')), 'moutarde': (('f-faience',), *S['sombre'], ('pots',)), 'sculpture': (('f-sable',), *S['clair'], ('cacao',)), 'televiseurs': (('f-gris',), *S['gris'], ('ecrans1', 'ecrans2')), 'bricolage': (('f-cuisine',), *S['clair'], ('atelier',)), 'truffe': (('f-boites',), *S['sombre'], ('truffes',)), 'cave': (('f-boites',), *S['sombre'], ('carafes',))})
