"""T737 : les trois devantures en haute définition de la rue du Havre (docs/lieux/devantures-hd.md) : Théma, Edenne, Paulo.
Mêmes cotes que `boutiques.py` (partage des glaces, bandeau, banne), pour que l'échange à 12 m ne change ni contour ni teinte."""
import math, random

import numpy as np
from PIL import Image

import etalages_pres as E
import facade_main as FM
import metier_boulangerie as BO
import metier_mcdonard as MD
from devanture_pres import Atelier, Peinture
from devantures_outils import Panneau
from numeros import saint_lazare_119 as N119
from etalages_pres import SOL, feuille, fond_etageres, mot, teinte

PROF, HAUT = 3.0, 2.95                                                              # la pièce derrière la glace
CHAUD = (1.14, 1.0, 0.8)
CLAIR = {'lumiere': (255, 250, 238), 'c-blanc': (238, 236, 230), 'c-noir': (28, 26, 28)}


# ---------------------------------------------------------------- Paulo, boulangerie
def paulino(a, b):
    """T741 : ici son dehors, avec son atlas ; son dedans est celui des boulangeries, à ses cotes et garni comme la boutique modèle, qui a les siennes."""
    A = Atelier('paulino', a, b, {'noir': ((33, 31, 33), 'peint', 0.2, 0.34, 0.0, 0), 'use': ((64, 59, 57), 'peint', 0.42, 0.7, 0.0, 1), 'toile': ((34, 32, 35), 'toile', 0.2, 0.95, 0.0, 2), 'laiton': ((196, 150, 84), 'brosse', 0.12, 0.36, 0.65, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-lettre': (244, 232, 204), 'c-cafe': (140, 92, 58)}, BO.LAMPES, BO.AMBIANCE, CHAUD, metier=BO.palette(), taille=(592, 200), y0=0, libres=((512, 0, 592, 200),))
    E.horaires(A)
    def fete(d, l, h):
        d.rectangle([0, 0, l, h * 0.7], fill=(226, 170, 74)); mot(d, l / 2, h * 0.17, h * 0.1, 'FÊTE', (120, 32, 28), 0.2); mot(d, l / 2, h * 0.31, h * 0.1, 'DU PAIN', (120, 32, 28), 0.2)
        for i in range(5): d.ellipse([l * (0.12 + 0.13 * i), h * (0.44 - 0.02 * (i % 2)), l * (0.36 + 0.13 * i), h * 0.64], fill=(176 - 12 * (i % 2), 104, 46), outline=(120, 66, 30), width=3)
        mot(d, l / 2, h * 0.84, h * 0.07, 'SAMEDI', (120, 32, 28), 0.17); mot(d, l / 2, h * 0.94, h * 0.045, '9H.13H', (90, 60, 40), 0.15)
    A.tuile('fete', feuille(80, 112, (246, 238, 220), fete)); E.voiles(A); BO.salle(A, **BO.SALLE); BO.poser(A, BO.MODELE)
    # --- la menuiserie
    A.part = 'menuiserie'; E.soubassement(A, 0.2, 5.45, 0.42, 'noir', 0.08, 4, use='use'); E.soubassement(A, 6.95, 8.2, 0.42, 'noir', 0.08, 1, use='use')
    E.cadre(A, 0.2, 5.45, 0.42, 2.66, 'noir', 2, filet='laiton'); E.cadre(A, 6.95, 8.2, 0.42, 2.66, 'noir', 1, filet='laiton')
    for x0, x1 in ((0.0, 0.2), (8.2, 8.4)):
        A.bloc(x0, x1, -0.03, 0.1, SOL, 2.66, 'noir', 'gd', 0.9); E.panneau(A, x0, x1, 0.62, 2.5, 0.1, 'noir', 0.015, 0.045); E.panneau(A, x0, x1, 0.24, 0.6, 0.1, 'noir', 0.015, 0.045); A.pan(x0, x1, 2.5, 2.66, 0.1, 'noir'); A.pan(x0, x1, 0.6, 0.62, 0.1, 'noir'); A.bloc(x0 - 0.01, x1 + 0.01, 0.1, 0.125, SOL - 0.02, 0.24, 'use', 'fgdh')
        A.pan(x0 + 0.06, x1 - 0.06, 2.42, 2.435, 0.088, 'laiton'); A.pan(x0 + 0.06, x1 - 0.06, 0.685, 0.7, 0.088, 'laiton')
    A.bloc(5.45, 5.55, -0.06, 0.1, SOL, 2.66, 'noir', 'fgd', 0.9); A.bloc(6.85, 6.95, -0.06, 0.1, SOL, 2.66, 'noir', 'fgd', 0.9); E.porte(A, 5.55, 6.85, 2.66, 'noir', 'laiton')
    A.pan(0.0, 8.4, 2.66, 3.34, 0.14, 'noir', 1.4); A.plat(0, 8.4, 0, 0.14, 2.66, 'noir', False, 1.4); [A.joue(x, -0.03, 0.14, 2.66, 3.46, 'noir', g) for x, g in ((0, -1), (8.4, 1))]
    A.moulure(0.0, 8.4, [(0.14, 3.3), (0.2, 3.35), (0.24, 3.38), (0.24, 3.43), (0.05, 3.45)], 'noir', fin=1.4); A.pan(0.0, 8.4, 3.43, 3.5, 0.05, 'noir', 1.4)
    # --- la banne : plis, armature, lambrequin festonné et le nom
    A.part = 'banne'; x0, x1, d0, d1, z0, z1, h = 0.05, 8.35, 0.15, 1.2, 3.31, 3.19, 0.44; n = 28; w = (x1 - x0) / n
    creux = lambda s, t: 0.02 * math.sin(math.pi * t) * (1 - math.cos(2 * math.pi * (s - x0) / w / 2)) / 2
    for i in range(n):
        a_, b_ = x0 + w * i, x0 + w * (i + 1); pli = 0.034 * (1 if i % 2 else -1)
        for t0, t1 in ((0, 0.5), (0.5, 1)):
            pt = lambda s, t: (s, d0 + (d1 - d0) * t, z0 + (z1 - z0) * t - creux(s, t) - 0.012 * math.sin(math.pi * t)); A.face([pt(a_, t0), pt(b_, t0), pt(b_, t1), pt(a_, t1)], 'toile', (0, 0, 1))
        da, db = d1 + pli * 0.5, d1 - pli * 0.5; m = (a_ + b_) / 2; bas = z1 - h
        A.face([(a_, da, bas + 0.03), (b_, db, bas + 0.03), (b_, db, z1), (a_, da, z1)], 'toile', (-pli * 1.6, 1, 0)); A.face([(a_, da, bas + 0.03), (b_, db, bas + 0.03), (m + w * 0.25, d1, bas), (m - w * 0.25, d1, bas)], 'toile', (-pli * 1.6, 1, 0))
        A.face([(a_, da + 0.003, bas + 0.05), (b_, db + 0.003, bas + 0.05), (b_, db + 0.003, bas + 0.06), (a_, da + 0.003, bas + 0.06)], 'laiton', (0, 1, 0))
    A.plat(x0, x1, d0, d1, z1 - 0.06, 'toile', False, 1.4); [A.face([(s, d0, z0), (s, d1, z1), (s, d1, z1 - h + 0.03), (s, d1 - 0.12, z1 - h + 0.05)], 'toile', (g, 0, 0)) for s, g in ((x0, -1), (x1, 1))]
    for s in (0.35, 4.2, 8.05): A.face([(s - 0.015, 0.14, 2.75), (s + 0.015, 0.14, 2.75), (s + 0.015, 1.1, 3.1), (s - 0.015, 1.1, 3.1)], 'use', (0, 0, -1)); A.joue(s - 0.015, 0.14, 0.16, 2.7, 2.8, 'use', -1)
    A.part = 'nom'; A.lettres('Paulo', 4.2, z1 - h / 2 - 0.12, d1 + 0.014, 0.3, 'c-lettre', 'c-cafe', 0.17, 0.36, 'plume', 0.012)
    A.part = 'papiers'; E.affiche(A, 'fete', 6.3, 1.2, 0.42, 0.59, -0.035); E.pied(A, 0, 8.4)
    return A


# ---------------------------------------------------------------- Edenne, chaussures
def marceau(a, b):
    lampes = [(s, -0.55, 2.55, 1.35) for s in (0.7, 1.9, 3.1, 4.3, 5.5, 6.7)] + [(s, -2.2, 2.8, 1.1) for s in (1.2, 3.2, 5.2, 7.6)]
    A = Atelier('marceau', a, b, {
        'gris': ((116, 110, 102), 'peint', 0.08, 0.6, 0.0), 'use': ((104, 98, 91), 'peint', 0.3, 0.8, 0.0), 'ecru': ((214, 214, 208), 'peint', 0.035, 0.7, 0.0), 'cadre': ((208, 200, 184), 'brosse', 0.05, 0.5, 0.0), 'acier': ((176, 172, 166), 'brosse', 0.1, 0.32, 0.6),
        'aubergine': ((58, 50, 66), 'toile', 0.1, 0.95, 0.0), 'moquette': ((98, 88, 92), 'toile', 0.22, 0.98, 0.0), 'chene': ((176, 138, 98), 'bois', 0.2, 0.7, 0.0), 'cuir': ((150, 92, 56), 'peint', 0.14, 0.4, 0.0), 'daim': ((186, 158, 128), 'toile', 0.12, 0.95, 0.0), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0)},
        {**CLAIR, 'c-cuir': (138, 82, 48, 0.45), 'c-vernis': (22, 20, 24, 0.2), 'c-rouge': (158, 34, 40, 0.35), 'c-nude': (222, 178, 152, 0.4), 'c-marine': (40, 52, 88, 0.6), 'c-semelle': (60, 46, 38), 'c-gomme': (232, 226, 214), 'c-peau': (190, 156, 122), 'c-rose': (232, 172, 164), 'c-lettre': (64, 58, 53), 'c-ombre': (166, 158, 142), 'c-vert': (88, 104, 78), 'c-moutarde': (204, 156, 62)}, lampes, 0.42, (1.12, 1.0, 0.84))
    # --- le fond : panneaux aubergine et niches éclairées, une paire par case
    p = Peinture(8.68, HAUT - SOL, (704, 256), (58, 50, 66)); R = random.Random(4); T = ((30, 28, 32), (140, 82, 48), (160, 36, 42), (220, 178, 152), (44, 54, 90), (232, 228, 218), (90, 104, 80), (204, 156, 62)); niches = ((0.35, 2.55), (3.1, 5.3), (5.85, 6.95))
    def paires(x0, x1, y, h, i):
        n = round((x1 - x0) / 0.36)
        for k in range(n):
            x, c = x0 + (x1 - x0) * (k + 0.5) / n, teinte(R, T[(k * 3 + i * 5 + R.randint(0, 1)) % 8], 0.12); talon = (k + i) % 3 == 0
            for q in (-0.072, 0.072): p.boule(x + q, y + 0.095, 0.062, 0.075, 0.0, c); p.boule(x + q, y + 0.04, 0.058, 0.045, 0.05, c); p.boite(x + q - 0.056, x + q + 0.056, y, y + 0.018, 0.1, (60, 46, 38) if not talon else c); p.boule(x + q, y + 0.13, 0.038, 0.026, 0.066, (196, 164, 132))
    for x0, x1 in niches: p.boite(x0 - 0.07, x1 + 0.07, 0.3, 2.5, 0.0, (176, 138, 98)); fond_etageres(p, x0, x1, (0.42, 0.78, 1.14, 1.5, 1.86, 2.4), (206, 178, 140), paires, 0.03, (150, 118, 92))
    p.boite(7.3, 8.5, 0.3, 2.45, 0.05, (176, 138, 98)); p.boite(7.36, 8.44, 0.36, 2.39, 0.06, (150, 160, 170), 0.95)
    A.fond(p.finir(lambda X, Y: 0.5 + 1.15 * sum(((X > a_) & (X < b_)) * 1.0 for a_, b_ in niches) * (0.75 + 0.35 * np.cos(2 * math.pi * (Y - 0.74) / 0.36)) * (Y > 0.4) * (Y < 2.42)) * np.array((1.1, 1.0, 0.86))); E.horaires(A)
    def collection(d, l, h):
        d.rectangle([0, 0, l, h], fill=(206, 104, 84)); d.ellipse([l * 0.12, h * 0.3, l * 0.88, h * 0.68], fill=(238, 200, 168)); d.polygon([(l * x, h * y) for x, y in ((0.2, 0.43), (0.32, 0.4), (0.5, 0.53), (0.78, 0.57), (0.82, 0.61), (0.56, 0.62), (0.4, 0.57), (0.28, 0.53), (0.27, 0.62), (0.23, 0.62))], fill=(58, 30, 40))
        mot(d, l / 2, h * 0.17, h * 0.075, 'NOUVELLE', (250, 240, 226), 0.15); mot(d, l / 2, h * 0.27, h * 0.055, 'COLLECTION', (250, 240, 226), 0.14); mot(d, l / 2, h * 0.84, h * 0.085, 'ÉTÉ', (250, 240, 226), 0.17)
    A.tuile('collection', feuille(128, 192, (206, 104, 84), collection) * 1.15); E.voiles(A)
    boite = lambda c, e: feuille(48, 24, c, lambda d, l, h: (d.rectangle([0, h * 0.24, l, h * 0.29], fill=tuple(int(x * 0.62) for x in c)), d.rectangle([l * 0.3, h * 0.42, l * 0.7, h * 0.82], fill=e), mot(d, l / 2, h * 0.7, h * 0.13, 'EDENNE', (64, 58, 53), 0.16)))
    for nom, c in (('b-blanc', (240, 236, 228)), ('b-rose', (232, 172, 164)), ('b-taupe', (150, 128, 116))): A.tuile(nom, boite(c, (250, 246, 238)) * 1.12)
    # --- la pièce
    E.piece(A, PROF, HAUT, 'moquette', 'aubergine', 'ecru', 2.62); A.part = 'fond'
    for s in (0.7, 1.9, 3.1, 4.3, 5.5, 6.7, 7.95): A.tour(s, -0.55, 2.68, [(0.045, 0), (0.05, 0.1), (0, 0.1)], 'acier', 8); A.tour(s, -0.55, 2.682, [(0, 0), (0.04, 0.0)], 'lumiere', 8, k=2.6); A.pan(s - 0.008, s + 0.008, 2.78, HAUT, -0.55, 'acier')
    A.bloc(2.1, 4.5, -2.15, -1.6, 0.2, 0.52, 'cuir', 'fgdh', 0.8); [A.bloc(s, s + 0.05, -1.7, -1.64, SOL, 0.2, 'acier', 'fgd') for s in (2.2, 4.35)]; [A.pan(s - 0.004, s + 0.004, 0.22, 0.5, -1.597, 'c-semelle') for s in (2.7, 3.3, 3.9)]
    A.bloc(5.3, 6.6, -2.2, -1.65, SOL, 0.95, 'chene', 'fgd', 0.7); A.bloc(5.25, 6.65, -2.25, -1.6, 0.95, 0.99, 'ecru', 'fgdh', 0.7)
    # --- l'étal : gradins, chaussures par paires, boîtes, sacs
    A.part = 'etal'; g0, g1 = 0.19, 7.19; A.plat(g0, g1, -0.95, -0.05, 0.35, 'ecru', True, 0.8); A.pan(g0, g1, SOL, 0.35, -0.95, 'gris', dos=True)
    socles = ((0.42, 1.25, -0.42, 0.24), (0.42, 1.25, -0.74, 0.5), (1.45, 1.95, -0.6, 0.72), (2.66, 3.5, -0.42, 0.24), (2.66, 3.5, -0.74, 0.5), (3.7, 4.2, -0.6, 0.72), (4.98, 5.85, -0.42, 0.24), (4.98, 5.85, -0.74, 0.5), (6.05, 6.55, -0.6, 0.72))
    for x0, x1, d, h in socles: A.bloc(x0, x1, d - 0.28, d, 0.35, 0.35 + h, 'chene' if h > 0.7 else 'ecru', 'fgdh', 0.5)
    A.part = 'chaussures'; X = [('escarpin', 'c-rouge'), ('mocassin', 'cuir'), ('escarpin', 'c-vernis'), ('basket', 'c-blanc'), ('bottine', 'c-cuir'), ('escarpin', 'c-nude'), ('mocassin', 'c-marine'), ('basket', 'c-rose'), ('bottine', 'c-vernis'), ('mocassin', 'c-moutarde'), ('escarpin', 'c-marine'), ('basket', 'c-vert')]; k = 0
    def poser(s, d, z, a=-0.55):
        nonlocal k
        g, m = X[k % 12]; k += 1; E.paire(A, s, d, z, a, genre=g, mat=m, semelle='c-gomme' if g == 'basket' else 'c-semelle', t=1.12)
    for x0, x1, d, h in socles:
        if h < 0.7: [poser(x0 + (x1 - x0) * q - 0.12, d - 0.13, 0.35 + h, -0.55 if j == 0 else -2.4) for j, q in enumerate((0.24, 0.8))]
    [poser(s, -0.24, 0.35, -0.6 - 0.25 * (i % 3)) for i, s in enumerate((1.02, 1.72, 2.92, 3.3, 5.2, 5.62, 6.42))]
    A.part = 'sacs'
    for (s, m), an in zip(((1.7, 'cuir'), (3.95, 'c-rouge'), (6.3, 'c-moutarde')), ('c-semelle', 'c-vernis', 'c-semelle')): E.sac(A, s, -0.74, 1.07, 0.36, 0.26, m, an, 0.13); A.pan(s - 0.03, s + 0.03, 1.2, 1.24, -0.69, 'acier')
    A.part = 'boites'; R = random.Random(9)
    for s, n in ((0.78, 0), (2.16, 4), (4.52, 5), (6.83, 4)):
        for i in range(n): q = R.uniform(-0.02, 0.02); z = 0.35 + 0.125 * i; m = ('c-blanc', 'c-rose', 'c-cuir')[(i + n) % 3]; nom = ('b-blanc', 'b-rose', 'b-taupe')[(i + n) % 3]; A.bloc(s - 0.17 + q, s + 0.17 + q, -0.5, -0.28, z, z + 0.122, m, 'gdh'); A.face([(s - 0.17 + q, -0.28, z), (s + 0.17 + q, -0.28, z), (s + 0.17 + q, -0.28, z + 0.122), (s - 0.17 + q, -0.28, z + 0.122)], (nom, (0, 0, 1, 1)), (0, 1, 0))
        if n: poser(s - 0.12, -0.39, 0.35 + 0.125 * n)
    for s, c in ((1.4, 'c-rose'), (3.62, 'c-blanc'), (4.86, 'c-rose'), (6.0, 'c-blanc')): E.sac(A, s, -0.22, 0.35, 0.2, 0.26, c, 'c-lettre', 0.1)
    # --- la menuiserie
    A.part = 'menuiserie'; E.soubassement(A, 0.19, 7.19, 0.35, 'gris', 0.08, 0, use='use'); E.cadre(A, 0.19, 7.19, 0.35, 2.66, 'cadre', 3, 0.06)
    for x0, x1 in ((0.0, 0.19), (8.6, 8.8)): A.bloc(x0, x1, -0.03, 0.1, SOL, 2.66, 'gris', 'gd', 0.9); E.panneau(A, x0, x1, 0.32, 2.6, 0.1, 'gris', 0.014, 0.04); A.pan(x0, x1, 2.6, 2.66, 0.1, 'gris'); A.bloc(x0 - 0.01, x1 + 0.01, 0.1, 0.125, SOL - 0.02, 0.32, 'use', 'fgdh')
    A.bloc(7.19, 7.29, -0.06, 0.1, SOL, 2.66, 'gris', 'fgd', 0.9); A.bloc(8.59, 8.6, -0.06, 0.1, SOL, 2.66, 'gris', 'f'); E.porte(A, 7.29, 8.59, 2.66, 'gris', 'acier', soub=0.24)
    A.part = 'bandeau'; A.pan(0, 8.8, 2.7, 3.3, 0.14, 'ecru', 1.1, 1.32); A.plat(0, 8.8, 0, 0.14, 2.66, 'gris', False, 1.4); A.moulure(0, 8.8, [(0.14, 2.66), (0.165, 2.665), (0.165, 2.69), (0.14, 2.7)], 'ecru', fin=1.4); [A.joue(x, -0.03, 0.14, 2.66, 3.44, 'ecru', g) for x, g in ((0, -1), (8.8, 1))]
    A.moulure(0, 8.8, [(0.14, 3.3), (0.17, 3.31), (0.2, 3.34), (0.24, 3.35), (0.24, 3.42), (0.0, 3.45)], 'gris', fin=1.4)
    for s in (1.4, 3.4, 5.4, 7.4): A.bloc(s - 0.012, s + 0.012, 0.2, 0.52, 3.43, 3.455, 'acier', 'gdhbf'); A.face([(s - 0.1, 0.5, 3.4), (s + 0.1, 0.5, 3.4), (s + 0.1, 0.56, 3.46), (s - 0.1, 0.56, 3.46)], 'acier', (0, 1, 0.6)); A.face([(s - 0.09, 0.47, 3.39), (s + 0.09, 0.47, 3.39), (s + 0.09, 0.55, 3.42), (s - 0.09, 0.55, 3.42)], 'lumiere', (0, -0.2, -1), k=2.4)
    A.part = 'nom'; A.lettres('EDENNE', 4.4, 2.8, 0.14, 0.4, 'c-lettre', 'c-lettre', 0.18, 0.32, 'baton', 0.045, 'c-ombre')
    A.part = 'papiers'; E.affiche(A, 'collection', 8.0, 1.25, 0.4, 0.6, -0.035); E.pied(A, 0, 8.8)
    return A


# ---------------------------------------------------------------- Théma, bazar de la maison
def helmia(a, b):
    lampes = [(s, -0.6, 3.0, 1.5) for s in (0.9, 2.4, 3.9, 6.6, 8.2, 9.8, 11.4)] + [(s, -2.0, 3.1, 1.5) for s in (1.5, 3.8, 6.2, 8.5, 10.8)]; haut = 3.3
    A = Atelier('helmia', a, b, {
        'noir': ((32, 29, 30), 'peint', 0.14, 0.4, 0.0), 'use': ((58, 53, 53), 'peint', 0.36, 0.8, 0.0), 'cadre': ((52, 48, 50), 'brosse', 0.1, 0.36, 0.5), 'acier': ((150, 146, 142), 'brosse', 0.1, 0.32, 0.6), 'seuil': ((196, 184, 166), 'pierre', 0.13, 0.95, 0.0), 'chene': ((186, 146, 100), 'bois', 0.22, 0.7, 0.0),
        'osier': ((190, 142, 86), 'tresse', 0.34, 0.9, 0.0), 'lin': ((214, 200, 178), 'toile', 0.14, 0.95, 0.0), 'moutarde': ((214, 158, 48), 'toile', 0.14, 0.95, 0.0), 'canard': ((34, 112, 122), 'toile', 0.14, 0.95, 0.0), 'corail': ((222, 92, 78), 'toile', 0.14, 0.95, 0.0)},
        {**CLAIR, 'c-rouge': (206, 38, 38, 0.6), 'c-nom': (255, 64, 56, 0.4), 'c-tranche': (120, 24, 22, 0.5), 'c-magenta': (206, 44, 112), 'c-turquoise': (46, 164, 168, 0.4), 'c-jaune': (246, 200, 62), 'c-vert': (108, 164, 88, 0.4), 'c-lilas': (176, 134, 200), 'c-orange': (236, 130, 50, 0.4), 'c-bleu': (44, 84, 150, 0.4), 'c-creme': (238, 224, 198, 0.4), 'c-rose': (240, 168, 178)}, lampes, 0.6, (1.06, 1.0, 0.9))
    # --- le mur du fond : des casiers de vaisselle, de vases et de boîtes, rangés par couleur
    p = Peinture(12.58, haut - SOL, (704, 256), (206, 202, 196)); R = random.Random(12); T = ((206, 60, 52), (236, 140, 56), (246, 204, 76), (122, 176, 100), (50, 160, 166), (56, 96, 160), (170, 128, 196), (232, 150, 170), (240, 234, 222))
    def objets(j):
        def f(x0, x1, y, h, i):
            x = x0 + 0.08
            while x < x1 - 0.16:
                c = teinte(R, T[(j * 2 + i + R.randint(0, 1)) % 9], 0.1); g = (i + j) % 5
                if g == 0: p.tour(x + 0.09, y, [(0, 0.06), (h * 0.3, 0.09), (h * 0.55, 0.075), (h * 0.72, 0.03), (h * 0.8, 0.045)], 0.02, c); x += 0.215
                elif g == 1: [p.tour(x + 0.1, y + 0.045 * k, [(0, 0.05), (0.06, 0.1)], 0.02 + 0.002 * k, teinte(R, c, 0.14)) for k in range(4)]; x += 0.235
                elif g == 2: e = R.uniform(0.6, 0.85) * h; p.boite(x, x + 0.2, y, y + e, 0.1, c); p.boite(x, x + 0.2, y + e - 0.07, y + e, 0.115, teinte(R, c, 0.2)); p.boite(x + 0.07, x + 0.13, y + e * 0.3, y + e * 0.52, 0.112, (244, 238, 226)); x += 0.23
                elif g == 3: [p.tour(x + 0.05, y + 0.1 * k, [(0, 0.04), (0.09, 0.046)], 0.02, teinte(R, T[(j + k + i) % 9], 0.1)) for k in range(2)]; x += 0.115
                else: p.tour(x + 0.1, y, [(0, 0.05), (0.02, 0.05), (0.03, 0.012), (h * 0.4, 0.012)], 0.02, (176, 138, 98)); p.tour(x + 0.1, y + h * 0.38, [(0, 0.1), (h * 0.42, 0.06)], 0.02, c, 1.9); x += 0.26
        return f
    for j, x0 in enumerate((0.15, 2.2, 4.25, 6.3, 8.35, 10.4)): fond_etageres(p, x0, x0 + 1.95, (0.3, 0.76, 1.2, 1.62, 2.04, 2.46), (196, 156, 108), objets(j), 0.03, (168, 140, 110)); p.boite(x0 + 0.1, x0 + 1.85, 2.62, 2.96, 0.03, teinte(R, T[(j * 2) % 9], 0.05)); p.boite(x0 + 0.35, x0 + 1.6, 2.76, 2.82, 0.035, (250, 246, 238))
    A.fond(p.finir(lambda X, Y: 0.95 + 0.6 * np.exp(-((Y - 2.0) / 0.9) ** 2)) * np.array((1.06, 1.0, 0.9))); E.horaires(A); E.voiles(A)
    def maison(d, l, h):
        d.rectangle([0, 0, l, h], fill=(238, 190, 60)); mot(d, l / 2, h * 0.17, h * 0.085, 'LA MAISON', (58, 34, 40), 0.17); mot(d, l / 2, h * 0.28, h * 0.06, 'EN COULEURS', (58, 34, 40), 0.15)
        d.polygon([(l * 0.2, h * 0.56), (l * 0.5, h * 0.36), (l * 0.8, h * 0.56)], fill=(206, 60, 52)); d.rectangle([l * 0.27, h * 0.56, l * 0.73, h * 0.84], fill=(250, 240, 220)); d.rectangle([l * 0.43, h * 0.66, l * 0.57, h * 0.84], fill=(50, 150, 156)); [d.rectangle([l * x, h * 0.62, l * (x + 0.08), h * 0.7], fill=(56, 96, 160)) for x in (0.31, 0.61)]
        mot(d, l / 2, h * 0.94, h * 0.05, 'DÈS 2 EUROS', (58, 34, 40), 0.16)
    A.tuile('maison', feuille(112, 160, (238, 190, 60), maison) * 1.15)
    def panier(d, l, h):
        d.rectangle([0, 0, l, h], fill=(206, 34, 34)); d.arc([l * 0.28, h * 0.2, l * 0.72, h * 0.8], 180, 360, fill=(250, 244, 236), width=int(l * 0.05)); d.polygon([(l * 0.2, h * 0.5), (l * 0.8, h * 0.5), (l * 0.7, h * 0.82), (l * 0.3, h * 0.82)], fill=(250, 244, 236)); [d.line([(l * x, h * 0.55), (l * (0.5 + (x - 0.5) * 0.8), h * 0.78)], fill=(206, 34, 34), width=int(l * 0.025)) for x in (0.35, 0.5, 0.65)]
    A.tuile('panier', feuille(72, 72, (206, 34, 34), panier) * 1.1)
    # --- la pièce
    E.piece(A, PROF, haut, 'seuil', 'lin', 'c-creme', 3.05, dalles=[(s, d, 1.2, 0.3) for s in (1.5, 3.8, 6.2, 8.5, 10.8) for d in (-1.5, -2.5)]); A.part = 'tables'
    for s0, s1, h in ((1.0, 2.6, 0.85), (3.0, 4.2, 0.6), (6.6, 8.2, 0.85), (9.2, 10.9, 0.7)): A.bloc(s0, s1, -2.1, -1.5, h - 0.04, h, 'chene', 'fgdh', 0.8); [A.bloc(x, x + 0.05, -1.56, -1.51, SOL, h - 0.04, 'acier', 'fgd') for x in (s0 + 0.03, s1 - 0.08)]; A.bloc(s0 + 0.1, s1 - 0.1, -2.0, -1.55, 0.25, 0.28, 'chene', 'fh')
    C = ('c-turquoise', 'c-orange', 'c-rouge', 'c-jaune', 'c-bleu', 'c-vert', 'c-magenta', 'c-creme')
    for k, (s, z) in enumerate(((1.2, 0.85), (1.6, 0.85), (2.05, 0.85), (2.4, 0.85), (3.3, 0.6), (3.9, 0.6), (6.9, 0.85), (7.4, 0.85), (7.9, 0.85), (9.5, 0.7), (10.1, 0.7), (10.6, 0.7))): E.vase(A, s, -1.75, z, 0.34 + 0.05 * (k % 3), C[k % 8], 0.34, 7)
    # --- l'étal : gradins de chêne, vaisselle, lampes, coussins, paniers
    for s0, s1 in ((0.31, 4.52), (6.01, 12.34)): A.part = 'etal'; A.bloc(s0, s1, -1.0, -0.05, 0.2, 0.28, 'lin', 'ha', 0.8); A.pan(s0, s1, SOL, 0.28, -1.0, 'lin', dos=True)
    for s0, s1, h in ((0.45, 1.65, 0.36), (3.1, 4.4, 0.42), (6.15, 7.3, 0.42), (8.45, 9.75, 0.36), (11.0, 12.2, 0.42)): A.bloc(s0, s1, -0.92, -0.55, 0.28, 0.28 + h, 'chene', 'fgdh', 0.6)
    A.part = 'vaisselle'
    def pile(s, d, z, n, c, r=0.105):
        for k in range(n): A.tour(s, d, z + 0.045 * k, ([(r * 0.5, 0)] if k == 0 else []) + [(r * 0.86, 0.03), (r, 0.075)], C[(c + k) % 8], 9)
        A.tour(s, d, z + 0.045 * (n - 1), [(r, 0.075), (r * 0.6, 0.03), (0, 0.02)], C[(c + n - 1) % 8], 9)
    for k, (s, d, z) in enumerate(((0.62, -0.3, 0.28), (0.92, -0.26, 0.28), (3.3, -0.3, 0.28), (3.62, -0.26, 0.28), (6.3, -0.3, 0.28), (6.62, -0.26, 0.28), (8.62, -0.3, 0.28), (11.15, -0.3, 0.28), (11.47, -0.26, 0.28))): pile(s, d, z, 2 + (k + 1) % 3, k * 2)
    for k, (s, d, z) in enumerate(((1.24, -0.2, 0.28), (1.4, -0.3, 0.28), (1.56, -0.2, 0.28), (3.95, -0.2, 0.28), (4.12, -0.3, 0.28), (4.29, -0.2, 0.28), (6.94, -0.2, 0.28), (7.1, -0.3, 0.28), (8.95, -0.2, 0.28), (9.12, -0.3, 0.28), (9.29, -0.2, 0.28), (11.8, -0.2, 0.28), (11.97, -0.3, 0.28))): E.tasse(A, s, d, z, 0.052, 0.1, C[(k * 3 + 1) % 8], 'c-blanc', 1 if k % 2 else -1)
    A.part = 'vases'
    for k, (s, z, h) in enumerate(((0.62, 0.64, 0.34), (0.95, 0.64, 0.26), (3.28, 0.7, 0.3), (3.6, 0.7, 0.38), (6.34, 0.7, 0.36), (6.68, 0.7, 0.24), (8.65, 0.64, 0.3), (9.02, 0.64, 0.4), (11.2, 0.7, 0.28), (11.55, 0.7, 0.38))): E.vase(A, s, -0.74, z, h, C[(k * 3) % 8], 0.38 if k % 2 else 0.3)
    A.part = 'lampes'
    for s, z, h, m, q in ((1.35, 0.64, 0.6, 'c-turquoise', 'c-creme'), (4.1, 0.7, 0.56, 'c-orange', 'c-jaune'), (7.03, 0.7, 0.56, 'c-bleu', 'c-creme'), (9.45, 0.64, 0.6, 'c-rouge', 'c-jaune'), (11.93, 0.7, 0.56, 'c-vert', 'c-creme')): E.lampe(A, s, -0.74, z, h, m, q, 9)
    A.part = 'coussins'
    for s, d, z, l, m in ((1.95, -0.72, 0.28, 0.5, 'canard'), (2.4, -0.62, 0.28, 0.48, 'moutarde'), (2.82, -0.74, 0.28, 0.46, 'corail'), (2.15, -0.3, 0.28, 0.4, 'corail'), (7.62, -0.72, 0.28, 0.5, 'moutarde'), (8.1, -0.62, 0.28, 0.48, 'corail'), (7.82, -0.3, 0.28, 0.4, 'canard'), (10.05, -0.72, 0.28, 0.5, 'corail'), (10.55, -0.62, 0.28, 0.5, 'canard')): E.coussin(A, s, d, z, l, m)
    A.part = 'paniers'
    for s, d, r_, h, m in ((2.68, -0.28, 0.17, 0.26, 'moutarde'), (8.24, -0.27, 0.15, 0.24, 'canard'), (10.0, -0.26, 0.17, 0.26, 'moutarde'), (10.52, -0.24, 0.15, 0.2, 'corail')): E.corbeille(A, s, d, 0.28, r_, h, 'osier', 9); A.tour(s, d, 0.28 + h * 0.75, [(r_ * 0.86, 0), (r_ * 0.5, r_ * 0.55), (0, r_ * 0.7)], m, 8)
    A.part = 'suspendus'
    for k, (s, z, q) in enumerate(((0.95, 2.45, 0.2), (1.75, 2.15, 0.26), (3.75, 2.4, 0.22), (6.6, 2.4, 0.2), (8.35, 2.2, 0.26), (10.45, 2.45, 0.22), (11.75, 2.2, 0.2))): c = ('c-magenta', 'c-turquoise', 'c-rouge', 'c-orange', 'c-magenta', 'c-turquoise', 'c-rouge')[k]; E.moulin(A, s, -0.5, z, q, c, 'c-jaune', 7); A.pan(s - 0.004, s + 0.004, z, haut, -0.52, 'c-blanc')
    for s, z, r_, m in ((2.7, 2.35, 0.2, 'c-jaune'), (7.45, 2.45, 0.18, 'c-rose'), (9.45, 2.4, 0.2, 'c-jaune'), (11.05, 2.55, 0.17, 'c-lilas')): A.pan(s - 0.004, s + 0.004, z, haut, -0.9, 'c-noir'); A.tour(s, -0.9, z, [(r_ * math.sin(x), -r_ * math.cos(x)) for x in np.linspace(0.25, math.pi - 0.25, 6)], m, 9, k=1.7)
    # --- piles de pierre, menuiserie, porte
    A.part = 'pierre'
    for x0, x1 in ((0.0, 0.31), (12.34, 12.7)):
        A.bloc(x0, x1, -0.1, 0.1, SOL, 0.46, 'seuil', 'fgdh', 0.9); n = 7; e = (3.05 - 0.46) / n; [(A.bloc(x0 + 0.01, x1 - 0.01, -0.1, 0.075, 0.46 + e * k, 0.46 + e * (k + 1) - 0.022, 'seuil', 'fgdhb', 0.9), A.pan(x0 + 0.01, x1 - 0.01, 0.46 + e * (k + 1) - 0.022, 0.46 + e * (k + 1), 0.045, 'seuil')) for k in range(n)]
    A.part = 'menuiserie'; E.soubassement(A, 0.31, 4.52, 0.2, 'noir', 0.07, 0, use='use'); E.soubassement(A, 6.01, 12.34, 0.2, 'noir', 0.07, 0, use='use'); E.cadre(A, 0.31, 4.52, 0.2, 3.05, 'cadre', 1, 0.07); E.cadre(A, 6.01, 12.34, 0.2, 3.05, 'cadre', 2, 0.07)
    A.bloc(4.52, 4.61, -0.06, 0.08, SOL, 3.05, 'noir', 'fgd', 0.9); A.bloc(5.91, 6.01, -0.06, 0.08, SOL, 3.05, 'noir', 'fgd', 0.9); E.porte(A, 4.61, 5.91, 3.05, 'noir', 'acier', soub=0.2, vantaux=2)
    A.part = 'bandeau'; A.pan(0, 12.7, 3.09, 3.7, 0.14, 'c-noir', 1.2, 0.45); A.plat(0, 12.7, 0, 0.14, 3.05, 'noir', False, 1.4); A.moulure(0, 12.7, [(0.14, 3.05), (0.165, 3.055), (0.165, 3.08), (0.14, 3.09)], 'acier', fin=2.0); [A.joue(x, -0.03, 0.14, 3.05, 3.82, 'noir', g) for x, g in ((0, -1), (12.7, 1))]
    A.moulure(0, 12.7, [(0.14, 3.68), (0.18, 3.7), (0.24, 3.74), (0.24, 3.81), (0.0, 3.84)], 'seuil', fin=1.2)
    A.part = 'nom'; A.lettres('THÉMA', 6.35, 3.16, 0.15, 0.44, 'c-nom', 'c-tranche', 0.24, 0.2, 'baton', 0.05, k=1.3)
    A.part = 'enseigne'; A.bloc(0.115, 0.145, 0.24, 0.84, 3.07, 3.67, 'c-rouge', 'fhb'); A.bloc(0.12, 0.14, 0.1, 0.24, 3.2, 3.22, 'acier', 'gdhb'); A.bloc(0.12, 0.14, 0.1, 0.24, 3.52, 3.54, 'acier', 'gdhb')
    for x, g in ((0.115, -1), (0.145, 1)): A.face([(x, 0.24, 3.07), (x, 0.84, 3.07), (x, 0.84, 3.67), (x, 0.24, 3.67)], ('panier', (0, 0, 1, 1)), (g, 0, 0))
    A.part = 'papiers'; E.affiche(A, 'maison', 5.36, 1.15, 0.42, 0.6, -0.035); E.pied(A, 0, 12.7)
    return A


# ---------------------------------------------------------------- McDonard's, restauration rapide (119, rue Saint-Lazare)
PORTE_119 = (4.32, 6.6)
POTEAUX_119 = [(9.0 - 0.2) * k / 3 for k in range(4)]                               # les bords gauches des poteaux de la balustrade
def balustrade(A, z0, z1, h, d=0.14):
    """La balustrade de bois de la maison, au-dessus du bandeau : huit balustres tournés par travée devant le noir, quatre poteaux, une main courante moulurée qui avance de 30 cm, fermée aux deux bouts."""
    A.part = 'balustrade'; L = A.L; H = z1 - z0; A.pan(0, L, z0, z1, 0.03, 'c-vide', 3.0); A.moulure(0, L, [(0.1, z0 - 0.045), (0.2, z0 - 0.03), (0.22, z0 - 0.015), (0.22, z0 + 0.02), (0.03, z0 + 0.02)], 'balustre')
    R = [(0.033, 0.02), (0.06, 0.17), (0.052, 0.235), (0.027, 0.31), (0.034, H - 0.07)]
    for a, b in zip(POTEAUX_119, POTEAUX_119[1:]):
        a += 0.2; w = (b - a) / 8; [A.tour(a + w * (i + 0.5), d, z0, R, 'balustre', 6, demi=True) for i in range(8)]
    for x in POTEAUX_119: A.bloc(x, x + 0.2, 0.03, 0.215, z0 + 0.02, z1 - 0.05, 'balustre', 'fgd'); E.panneau(A, x + 0.02, x + 0.18, z0 + 0.06, z1 - 0.08, 0.218, 'balustre', 0.012, 0.03)
    P = [(0.03, z1 - 0.07), (0.19, z1 - 0.07), (0.2, z1 - 0.02), (0.27, z1), (0.3, z1 + 0.02), (0.3, z1 + h - 0.025), (0.28, z1 + h), (-0.03, z1 + h + 0.012)]; A.moulure(0, L, P, 'balustre', fin=3.0)
    for x, g in ((0, -1), (L, 1)):
        A.joue(x, -0.03, 0.03, z0 - 0.045, z1 + h + 0.012, 'balustre', g); A.face([(x, 0.03, z0 - 0.045), (x, 0.1, z0 - 0.045), (x, 0.22, z0 - 0.015), (x, 0.22, z0 + 0.02)], 'balustre', (g, 0, 0), u=[0, 0.07, 0.2, 0.2]); A.face([(x, 0.03, z0 - 0.045), (x, 0.22, z0 + 0.02), (x, 0.03, z0 + 0.02)], 'balustre', (g, 0, 0), u=[0, 0.2, 0])
        A.face([(x, 0.03, z1 - 0.07), (x, 0.19, z1 - 0.07), (x, 0.2, z1 - 0.02), (x, 0.03, z1 + h + 0.01)], 'balustre', (g, 0, 0), u=[0, 0.16, 0.17, 0]); A.face([(x, 0.2, z1 - 0.02), (x, 0.3, z1 + 0.02), (x, 0.3, z1 + h - 0.025), (x, 0.03, z1 + h + 0.01)], 'balustre', (g, 0, 0), u=[0.17, 0.27, 0.27, 0])
def mcdonard(a, b):
    """T1397 : le dehors suit `numeros/saint_lazare_119.py`, cote pour cote, dans ses teintes et avec ses dessins ; le dedans est celui de la chaîne (T1390), rangé pour sa porte. Façade à l'ombre."""
    L = math.dist(a, b); R = MD.disposer(L, PORTE_119); C = N119
    A = Atelier('mcdonard', a, b, {'bois': (C.CADRE, 'peint', 0.16, 0.42, 0.0, 0), 'use': ((34, 36, 35), 'peint', 0.35, 0.7, 0.0, 1), 'balustre': (C.BOIS, 'bois', 0.3, 0.7, 0.0, 2), 'metal': ((206, 206, 200), 'brosse', 0.1, 0.4, 0.5, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-bandeau': C.FOND, 'c-lambrequin': C.LAMBREQUIN, 'c-joue': C.OLIVE_JOUE, 'c-dessous': (30, 36, 24), 'c-barre': (112, 122, 88), 'c-vide': C.VIDE, 'c-creme': C.CREME, 'c-tranche': (150, 138, 104), 'c-fer': (30, 31, 31)}, R['lampes'], MD.AMBIANCE, MD.CHAUD, metier=MD.palette(), taille=(704, 304), y0=0, libres=((0, 192, 704, 304), (512, 0, 704, 192)))
    image = lambda p: A.image(Image.fromarray(np.asarray(p[0])[..., :3])); pas = 146; M_ = Panneau(C.C_M, C.C_M, 128, C.FOND); C.lettre_m(M_)
    A.tuile('mot', image(C.mot(C.LN, 0.4, pas, C.FOND, 0.3, 0.17, C.BLANC))); A.tuile('store-mot', image(C.mot(C.LV, C.HV, pas, C.LAMBREQUIN, 0.23, 0.17, C.CREME, 0.18))); A.tuile('m', image(M_.fini()))
    t = np.linspace(0, 1, 96)[:, None, None]; y, x = np.mgrid[0:96, 0:64]; v = np.array(C.OLIVE_HAUT) * (1 - t) + np.array(C.OLIVE_BAS) * t; A.tuile('toile', E.lin(np.clip(v * (1 + 0.05 * ((x + y) % 2) - 0.12 * (x < 1) + 0.05 * np.random.default_rng(7).standard_normal((96, 64)))[..., None], 0, 255)))
    E.horaires(A); E.voiles(A, fenetre=(176, 172, 164)); FM.salle(A, MD, R); z0, z1, V, Z = 2.78, 3.54, 2.36, 0.42; p0, p1 = PORTE_119
    # --- la menuiserie vert-noir, aux montants de la simple
    A.part = 'menuiserie'
    for a_, b_, n, c in ((0.28, 4.2, 2, 4), (6.72, 8.72, 1, 2)): E.soubassement(A, a_, b_, Z, 'bois', 0.06, c, use='use'); E.cadre(A, a_, b_, Z, V, 'bois', n, 0.08)
    for x0, x1 in ((0.0, 0.28), (L - 0.28, L)): A.bloc(x0, x1, -0.03, 0.1, SOL, V + 0.01, 'bois', 'gd', 0.9); E.panneau(A, x0, x1, 0.26, V + 0.01, 0.1, 'bois', 0.015, 0.05); A.bloc(x0, x1, 0.1, 0.12, SOL - 0.02, 0.26, 'use', 'fgdh')
    for x0, x1 in ((4.19, p0), (p1, 6.73)): A.bloc(x0, x1, -0.07, 0.07, SOL - 0.02, V + 0.01, 'bois', 'fgd', 0.9)
    E.porte(A, p0, p1, V, 'bois', 'metal', d=0.02, imposte=1.92, vantaux=2, prises=(4.76, 6.14))
    A.pan(p0, p1, SOL, 0.44, 0.0, 'bois')      # derrière le bas des vantaux : le sol clair de la salle y traçait un filet blanc
    A.pan(-0.1, 0.0, V, 3.56, 0.05, 'c-bandeau')      # le jour entre ce bandeau et le caisson du 117 : on y voyait le ciel
    A.pan(0, L, V, z0 + 0.01, 0.075, 'bois', 3.0); A.plat(0, L, -0.08, 0.075, V, 'bois', False, 3.0); [A.joue(x, -0.03, 0.1, V + 0.01, z1 - 0.045, 'bois', g) for x, g in ((0, -1), (L, 1))]
    # --- le bandeau, son M et son nom, la balustrade, le store, la potence
    A.part = 'bandeau'; [A.pan(0, L, p, q, 0.1, 'c-bandeau', 1.5) for p, q in ((z0, 3.3), (3.3, z1 - 0.04))]; A.plat(0, L, 0.07, 0.1, z0, 'c-bandeau', False, 3.0); FM.mot(A, 'mot', 4.7, z0 + 0.19, C.LN, 0.4, 0.108)
    FM.trait(A, N119.LETTRE_M, 1.0, z0 + 0.03, 0.1, 0.072, 'c-creme', 'c-tranche', 0.025); balustrade(A, z1, 4.04, 0.09)
    FM.store(A, 0.0, L, 0.105, z0, 1.5, 2.3, 0.36, 18, ('toile',), 'c-lambrequin', 'c-joue', 'c-dessous', 'c-barre', (0.5, 3.2, 5.9, 8.5)); FM.mot(A, 'store-mot', 0.45, 1.94, C.LV, C.HV - 0.006, 1.524)
    A.part = 'potence'; s, e, q0, q1, y0, y1 = L - 0.14, 0.05, 0.31, 0.97, 3.6, 4.26
    for g in (-1, 1): A.face([(s + g * e, q0, y0), (s + g * e, q1, y0), (s + g * e, q1, y1), (s + g * e, q0, y1)], ('m', (0, 0, 1, 1)), (g, 0, 0))
    A.bloc(s - e, s + e, q0, q1, y0, y1, 'c-bandeau', 'fahb'); [A.bloc(s - 0.02, s + 0.02, 0.2, q0, y, y + 0.04, 'c-fer', 'gdhb') for y in (3.68, 3.94)]
    A.part = 'papiers'; E.pied(A, 0, L)
    return FM.a_lombre(A, (0.105, z0, 1.5, 2.3))


RECETTES = {'helmia': (helmia, 3.3), 'marceau': (marceau, HAUT), 'paulino': (paulino, HAUT), 'mcdonard': (mcdonard, MD.HAUT)}                    # la recette et le plafond de sa pièce
