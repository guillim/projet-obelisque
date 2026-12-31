"""T742 : la devanture en haute définition du boulevard Malesherbes (docs/lieux/devantures-hd.md) : Paulo, au coin SO, 11 m.
Son dehors est celui de l'adresse (vues Panoramax d'avril 2025, regardées, jamais décalquées) aux cotes de `boutiques.py` ; son dedans vient du métier `boulangerie`, tel quel, garni autrement que rue du Havre."""
import math

import etalages_pres as E
import metier_boulangerie as BO
from devanture_pres import Atelier, bruit
from etalages_pres import SOL, feuille, mot

PROF, HAUT = 3.0, 2.95                                                              # la pièce derrière la glace : celle du métier
CHAUD = (1.14, 1.0, 0.8)
TOILE = (34, 32, 35)
SUSPENDUES = (0.95, 2.3, 3.65, 5.0, 8.3, 9.4)                                       # à gauche de chaque ardoise, assez loin pour ne pas cacher son titre depuis le trottoir
LAMPES = [(s, -1.15, 2.35, 1.5) for s in SUSPENDUES] + [(s, -2.2, 2.7, 1.3) for s in (1.5, 4.2, 6.9, 9.6)] + [(s, -0.3, 2.5, 0.55) for s in (1.0, 2.8, 4.6, 6.4, 9.9)]
T, C = BO.ETAL, BO.COMPTOIR
# la pâtisserie dans la grande vitrine, le pain dans celle du coin
GARNI = [
    *[('suspension', s, -1.15, 2.2) for s in SUSPENDUES],
    *[('miche', s, -1.85, C, a) for s, a in ((3.5, 0), (3.92, 40))], ('corbeille-comptoir', 4.9, -1.9, C), ('caisse', 6.4, -1.9, C),
    ('gradin-viennoiseries', 1.08, -0.45, T, 0), ('gateaux-1', 2.18, -0.44, T), ('corbeille-croissants', 2.66, -0.3, T, 30), ('gradin-miches', 3.42, -0.42, T), ('gateaux-2', 4.2, -0.46, T),
    ('tarte-framboise', 4.62, -0.26, T), ('gradin-viennoiseries', 5.72, -0.45, T, 0), ('tarte-citron', 6.72, -0.28, T), ('miche', 7.2, -0.3, T, 25),
    ('gradin-miches', 9.62, -0.42, T), ('baguettes-1', 10.4, -0.46, T)]


def paulino(a, b):
    """Menuiserie noire, deux stores noirs à lambrequin droit et leurs mots pâles, trois glaces, la porte à droite, une glace au coin."""
    A = Atelier('paulino', a, b, {'noir': ((33, 31, 33), 'peint', 0.2, 0.34, 0.0, 0), 'use': ((64, 59, 57), 'peint', 0.42, 0.7, 0.0, 1), 'toile': (TOILE, 'toile', 0.2, 0.95, 0.0, 2), 'laiton': ((196, 150, 84), 'brosse', 0.12, 0.36, 0.65, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-lettre': (244, 232, 204), 'c-cafe': (140, 92, 58)}, LAMPES, BO.AMBIANCE, CHAUD, metier=BO.palette(), taille=(592, 332), y0=0, libres=((512, 0, 592, 200), (0, 200, 592, 332)))
    E.horaires(A)
    def the(d, l, h):
        d.rectangle([l * 0.06, h * 0.045, l * 0.94, h * 0.955], outline=(120, 84, 52), width=3); mot(d, l / 2, h * 0.17, h * 0.085, 'SALON', (52, 40, 36), 0.17); mot(d, l / 2, h * 0.29, h * 0.085, 'DE THÉ', (52, 40, 36), 0.17)
        d.ellipse([l * 0.6, h * 0.5, l * 0.84, h * 0.64], outline=(150, 62, 52), width=7); d.pieslice([l * 0.2, h * 0.3, l * 0.72, h * 0.72], 0, 180, fill=(150, 62, 52)); d.ellipse([l * 0.2, h * 0.48, l * 0.72, h * 0.545], fill=(96, 58, 36), outline=(226, 206, 176), width=3); d.ellipse([l * 0.14, h * 0.71, l * 0.78, h * 0.755], fill=(196, 158, 112))
        mot(d, l / 2, h * 0.87, h * 0.05, 'TARTES MAISON', (120, 84, 52), 0.15)
    A.tuile('the', feuille(80, 112, (240, 230, 212), the))
    def mots(l, texte):                                                             # le mot sur sa toile : même teinte et même grain qu'elle, sans pièce rapportée visible
        v = feuille(l, 30, TOILE, lambda d, w, h: mot(d, w / 2, h * 0.76, h * 0.5, texte, (206, 194, 166), 0.15)); return v * (1 + 0.12 * bruit(30, l, (3, 9), 5))[..., None]
    def carte(d, l, h):                                                             # sur l'ardoise nue du mur peint, à droite : jamais deux fois « PAINS »
        mot(d, l / 2, h * 0.2, h * 0.1, 'THÉS', (240, 214, 150), 0.13); d.line([(l * 0.2, h * 0.26), (l * 0.8, h * 0.26)], fill=(220, 200, 160), width=4)
        for i, t in enumerate(('NOIR', 'VERT', 'MENTHE', 'JASMIN')): mot(d, l / 2, h * (0.4 + 0.135 * i), h * 0.07, t, (232, 230, 222), 0.12)
    A.tuile('carte', feuille(80, 128, (40, 42, 45), carte) * 1.5)
    A.tuile('viennoiserie', mots(250, 'VIENNOISERIE')); A.tuile('salon', mots(250, 'SALON DE THÉ')); E.voiles(A)
    BO.salle(A, etals=((0.2, 7.53), (9.05, 10.8)), comptoir=(3.1, 7.0), ardoises=((6.02, 7.1, 1.36, 2.48),), depart=BO.MUR + 5.33); BO.poser(A, GARNI)
    A.part = 'carte'; E.affiche(A, 'carte', 10.2, 1.3, 0.72, 1.15, -PROF + 0.02)
    # --- la menuiserie
    A.part = 'menuiserie'; Z, V = 0.42, 3.02                                        # la glace s'arrête au plafond de la pièce, une imposte pleine monte au bandeau
    for x0, x1, n in ((0.2, 7.54, 3), (9.04, 10.8, 1)): E.soubassement(A, x0, x1, Z, 'noir', 0.08, 2 * n, use='use'); E.cadre(A, x0, x1, Z, V, 'noir', n, filet='laiton')
    for x0, x1 in ((0.0, 0.2), (10.8, 11.0)):
        A.bloc(x0, x1, -0.03, 0.1, SOL, 3.1, 'noir', 'gd', 0.9); E.panneau(A, x0, x1, 0.62, 2.86, 0.1, 'noir', 0.015, 0.045); E.panneau(A, x0, x1, 0.24, 0.6, 0.1, 'noir', 0.015, 0.045); A.pan(x0, x1, 2.86, 3.1, 0.1, 'noir'); A.pan(x0, x1, 0.6, 0.62, 0.1, 'noir'); A.bloc(x0 - 0.01 * (x0 > 0), x1 + 0.01 * (x0 == 0), 0.1, 0.125, SOL - 0.02, 0.24, 'use', 'fgdh')
        A.pan(x0 + 0.06, x1 - 0.06, 2.78, 2.795, 0.088, 'laiton'); A.pan(x0 + 0.06, x1 - 0.06, 0.685, 0.7, 0.088, 'laiton')
    for x0, x1 in ((7.54, 7.64), (8.94, 9.04)): A.bloc(x0, x1, -0.06, 0.1, SOL, 3.1, 'noir', 'fgd', 0.9)
    E.porte(A, 7.64, 8.94, 2.95, 'noir', 'laiton', imposte=2.3)
    for x0, x1, z in ((0.2, 7.54, V), (7.64, 8.94, 2.95), (9.04, 10.8, V)): A.pan(x0, x1, z, 3.1, 0.05, 'noir', 1.4)
    A.pan(0.0, 11.0, 3.1, 3.78, 0.14, 'noir', 1.4); A.plat(0, 11.0, 0, 0.14, 3.1, 'noir', False, 1.4); [A.joue(x, -0.03, 0.14, 3.1, 3.87, 'noir', g) for x, g in ((0, -1), (11.0, 1))]
    A.moulure(0.0, 11.0, [(0.14, 3.74), (0.2, 3.77), (0.24, 3.79), (0.24, 3.85), (0.05, 3.87)], 'noir', fin=1.4)
    # --- les deux stores : pente raide, toile tendue entre les bras, lambrequin droit et ourlet
    A.part = 'banne'; d0, d1, z0, z1, h = 0.15, 1.2, 3.73, 3.29, 0.44
    for x0, x1, n in ((0.05, 6.84, 18), (6.96, 10.95, 10)):
        w = (x1 - x0) / n; onde = lambda i: 0.011 * math.sin(i * 2.4 + x0) + 0.007 * math.sin(i * 1.1); creux = lambda i: 0.018 + 0.012 * math.sin(i * 1.9 + x1)
        for i in range(n):
            a_, b_ = x0 + w * i, x0 + w * (i + 1); q, r = onde(i), onde(i + 1); u, v = creux(i) * (i > 0), creux(i + 1) * (i + 1 < n); m = (d0 + d1) / 2, (z0 + z1) / 2; tour = (-(r - q) / w * 6, 0, 0)
            A.face([(a_, d0, z0), (b_, d0, z0), (b_, m[0], m[1] - v), (a_, m[0], m[1] - u)], 'toile', (tour[0], 0.4, 1)); A.face([(a_, m[0], m[1] - u), (b_, m[0], m[1] - v), (b_, d1 + r, z1), (a_, d1 + q, z1)], 'toile', (tour[0], 0.4, 1))
            A.face([(a_, d1 + q * 1.6, z1 - h), (b_, d1 + r * 1.6, z1 - h), (b_, d1 + r, z1), (a_, d1 + q, z1)], 'toile', (tour[0], 1, 0)); A.face([(a_, d1 + q * 1.6 + 0.004, z1 - h), (b_, d1 + r * 1.6 + 0.004, z1 - h), (b_, d1 + r * 1.6 + 0.004, z1 - h + 0.022), (a_, d1 + q * 1.6 + 0.004, z1 - h + 0.022)], 'use', (0, 1, 0))
        A.plat(x0, x1, d0, d1 - 0.04, z1 - 0.05, 'toile', False, 1.4); [A.face([(s, d0, z0), (s, d1, z1), (s, d1, z1 - h), (s, d1 - 0.1, z1 - h + 0.03)], 'toile', (g, 0, 0)) for s, g in ((x0, -1), (x1, 1))]
    for s, d in ((0.1, 0.1), (2.66, 0.05), (5.08, 0.05), (7.59, 0.1), (8.99, 0.1), (10.9, 0.1)): A.face([(s - 0.015, d, 2.8), (s + 0.015, d, 2.8), (s + 0.015, 1.1, 3.2), (s - 0.015, 1.1, 3.2)], 'use', (0, 0, -1))      # les bras, chacun sur un montant
    A.part = 'nom'; A.lettres('Paulo', 5.5, z1 - h / 2 - 0.12, d1 + 0.024, 0.3, 'c-lettre', 'c-cafe', 0.17, 0.36, 'plume', 0.012)
    for nom, s in (('viennoiserie', 2.2), ('salon', 8.95)): E.affiche(A, nom, s - 0.82, z1 - h / 2 - 0.1, 1.64, 0.197, d1 + 0.022)
    A.part = 'papiers'; E.affiche(A, 'the', 8.33, 1.2, 0.42, 0.59, -0.035); E.pied(A, 0, 11.0)
    return A


RECETTES = {'paulino': (paulino, HAUT)}                                             # la recette et le plafond de sa pièce
