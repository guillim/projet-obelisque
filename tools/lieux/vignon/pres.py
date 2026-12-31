"""T750 : la devanture en haute définition de la rue Vignon (docs/lieux/devantures-hd.md) : Le Roi du Pot-au-Feu, côté est, 6 m.
Son dehors est la façade simple refaite au propre, aux cotes de `boutiques_vignon.py` : menuiserie brun sombre, store rouge, lettres blanches (docs/details-vignon.md) ; son dedans vient du métier `restaurant`, tel quel."""
import math

import enseignes_rue as ER
import etalages_pres as E
import metier_restaurant as RE
from devanture_pres import Atelier, bruit
from etalages_pres import SOL, feuille, mot

PROF, HAUT = 3.0, 2.95                                                              # la salle derrière la glace : celle du métier
DEPART = 1.7                                                                        # le mur peint : deux miroirs à gauche, les bouteilles à droite
TOILE, IVOIRE = (84, 11, 23), (212, 208, 220)
LAMPES = [(s, -0.75, 2.0, 0.85) for s in (1.12, 2.92)] + [(s, -2.75, 1.95, 0.5) for s in (0.3, 1.88, 3.24)] + [(s, -1.95, 2.3, 0.75) for s in (3.9, 5.2)] + [(s, -1.7, 2.85, 0.55) for s in (1.2, 3.2, 5.0)]
GARNI = [
    *RE.dresser(1.12, -0.6, 'table-vichy', 'couvert-1', 'couvert-2', (('carafe', 0.02, -0.13), ('pain', -0.01, 0.18))),
    *RE.dresser(2.92, -0.64, 'table-vichy', 'couvert-2', 'couvert-1', (('bouteille', -0.01, -0.17), ('epices', 0.03, 0.15)), chaises=(1.4, 1)),
    *RE.dresser(0.85, -2.02, 'table-nappe', 'couvert-4', chaises=(0, 0)), *RE.dresser(2.3, -2.02, 'table-nappe', 'couvert-3', chaises=(0, 0)),
    ('suspension', 1.12, -0.72, 1.95), ('suspension', 2.92, -0.76, 1.95), *RE.appliques(DEPART, 6.0), ('cadre-1', 0.065, -1.15, 1.78, 90), ('cadre-2', 0.065, -1.8, 1.74, 90),
    ('marmite', 3.85, -1.85, RE.C), ('bouteilles-2', 4.42, -1.98, RE.C), ('machine-cafe', 5.15, -1.9, RE.C), ('chevalet', 4.02, -0.34, SOL, 0)]


def marmite(a, b):
    """Menuiserie brun sombre, deux glaces à gauche, la porte à droite, un store rouge à lambrequin droit et le nom blanc."""
    A = Atelier('marmite', a, b, {'brun': ((29, 18, 16), 'bois', 0.22, 0.36, 0.0, 0), 'use': ((58, 40, 33), 'peint', 0.4, 0.7, 0.0, 1), 'toile': (TOILE, 'toile', 0.16, 0.95, 0.0, 2), 'laiton': ((196, 150, 84), 'brosse', 0.12, 0.36, 0.65, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-ourlet': (60, 7, 14)}, LAMPES, RE.AMBIANCE, RE.CHAUD, metier=RE.palette(), taille=(768, 288), y0=0, libres=((0, 192, 768, 288), (512, 0, 768, 192)))
    def nom(d, l, h):
        m, t = l / 4.9, 'Le Roi du Pot-au-Feu'; k = 0.299 * m; ER.ecrire(d, l / 2 - (ER.large(t, 0.14, 0.17) + 0.1) * k / 2, h - 0.0455 * m, k, t, IVOIRE, 0.17, 0.14, 'main', 0.2)      # B1108 : tracé, hauteur et place de l'enseigne simple
    v = feuille(768, 64, TOILE, nom); A.tuile('nom', v * (1 + 0.1 * bruit(64, 768, (3, 9), 5))[..., None]); A.tuile('horaires', feuille(64, 88, (246, 243, 234), lambda d, l, h: (d.rectangle([l * 0.05, h * 0.03, l * 0.95, h * 0.97], outline=(120, 30, 30), width=4), [mot(d, l / 2, h * y, h * q, t, (60, 44, 40), 0.16) for t, y, q in (('OUVERT', 0.32, 0.095), ('MIDI', 0.54, 0.09), ('ET SOIR', 0.72, 0.09))])))
    def carte(d, l, h):
        d.rectangle([l * 0.05, h * 0.035, l * 0.95, h * 0.965], outline=(150, 40, 36), width=4); mot(d, l / 2, h * 0.16, h * 0.08, 'CARTE', (120, 30, 30), 0.16)
        for i, t in enumerate(('POT-AU-FEU', 'OS À MOELLE', 'POIREAUX', 'BOUILLON', 'FROMAGE', 'TARTE')): mot(d, l / 2, h * (0.3 + 0.115 * i), h * 0.048, t, (60, 46, 40), 0.14)
    A.tuile('carte', feuille(80, 112, (242, 234, 214), carte)); E.voiles(A)
    RE.salle(A, banquettes=((0.12, 3.3),), comptoir=(3.55, 5.9), depart=DEPART); RE.poser(A, GARNI)
    # --- la menuiserie
    A.part = 'menuiserie'; Z, V, H = 0.5, 2.78, 2.78; E.soubassement(A, 0.2, 4.4, Z, 'brun', 0.08, 4, use='use'); E.cadre(A, 0.2, 4.4, Z, V, 'brun', 2, filet='laiton')
    for x0, x1 in ((0.0, 0.2), (5.8, 6.0)):
        A.bloc(x0, x1, -0.03, 0.1, SOL, H, 'brun', 'gd', 0.9); E.panneau(A, x0, x1, 0.62, 2.6, 0.1, 'brun', 0.015, 0.045); E.panneau(A, x0, x1, 0.24, 0.6, 0.1, 'brun', 0.015, 0.045); A.pan(x0, x1, 2.6, H, 0.1, 'brun'); A.pan(x0, x1, 0.6, 0.62, 0.1, 'brun'); A.bloc(x0 - 0.01 * (x0 > 0), x1 + 0.01 * (x0 == 0), 0.1, 0.125, SOL - 0.02, 0.24, 'use', 'fgdh')
    A.bloc(4.4, 4.5, -0.06, 0.1, SOL, H, 'brun', 'fgd', 0.9); E.porte(A, 4.5, 5.8, H, 'brun', 'laiton', imposte=2.25)
    A.pan(0.0, 6.0, H, 3.44, 0.14, 'brun', 1.4); A.plat(0, 6.0, 0, 0.14, H, 'brun', False, 1.4); [A.joue(x, -0.03, 0.14, H, 3.58, 'brun', g) for x, g in ((0, -1), (6.0, 1))]
    A.moulure(0.0, 6.0, [(0.14, 3.42), (0.19, 3.45), (0.24, 3.48), (0.24, 3.55), (0.05, 3.58)], 'brun', fin=1.4); [A.face([(x, d, z) for d, z in ((0.14, 3.42), (0.24, 3.48), (0.24, 3.55), (0.14, 3.566))], 'brun', (g, 0, 0)) for x, g in ((0, -1), (6.0, 1))]
    # --- le store : toile tendue entre les bras, lambrequin droit et ourlet
    A.part = 'store'; d0, d1, z0, z1, h, x0, x1, n = 0.15, 1.2, 3.42, 3.19, 0.44, 0.05, 5.95, 15; w = (x1 - x0) / n
    onde = lambda i: 0.011 * math.sin(i * 2.4) + 0.007 * math.sin(i * 1.1); creux = lambda i: 0.016 + 0.01 * math.sin(i * 1.9)
    for i in range(n):
        a_, b_ = x0 + w * i, x0 + w * (i + 1); q, r = onde(i), onde(i + 1); u, v = creux(i) * (i > 0), creux(i + 1) * (i + 1 < n); m = (d0 + d1) / 2, (z0 + z1) / 2; g = -(r - q) / w * 6
        A.face([(a_, d0, z0), (b_, d0, z0), (b_, m[0], m[1] - v), (a_, m[0], m[1] - u)], 'toile', (g, 1, 0.4)); A.face([(a_, m[0], m[1] - u), (b_, m[0], m[1] - v), (b_, d1 + r, z1), (a_, d1 + q, z1)], 'toile', (g, 1, 0.4))
        A.face([(a_, d1 + q * 1.6, z1 - h), (b_, d1 + r * 1.6, z1 - h), (b_, d1 + r, z1), (a_, d1 + q, z1)], 'toile', (g, 1, 0)); A.face([(a_, d1 + q * 1.6 + 0.004, z1 - h), (b_, d1 + r * 1.6 + 0.004, z1 - h), (b_, d1 + r * 1.6 + 0.004, z1 - h + 0.022), (a_, d1 + q * 1.6 + 0.004, z1 - h + 0.022)], 'c-ourlet', (0, 1, 0))
    # B1108 : le dessous suit la pente et le dos du lambrequin est fermé ; à plat, il dépassait sous la joue et y ouvrait un cran, vu de côté
    A.face([(x0, d0, z0 - 0.03), (x1, d0, z0 - 0.03), (x1, d1 - 0.02, z1 - 0.03), (x0, d1 - 0.02, z1 - 0.03)], 'toile', (0, -0.2, -1), 2.0); A.face([(x0, d1 - 0.02, z1 - h), (x1, d1 - 0.02, z1 - h), (x1, d1 - 0.02, z1 - 0.03), (x0, d1 - 0.02, z1 - 0.03)], 'toile', (0, -1, 0))
    [A.face([(s, d0, z0), (s, d1, z1), (s, d1, z1 - h)], 'toile', (g, 0, 0), u=[0, d1 - d0, d1 - d0]) for s, g in ((x0, -1), (x1, 1))]
    for s in (0.1, 2.3, 4.45, 5.9): A.face([(s - 0.015, 0.1, 2.72), (s + 0.015, 0.1, 2.72), (s + 0.015, 1.16, 3.14), (s - 0.015, 1.16, 3.14)], 'use', (0, 0, -1))
    A.part = 'nom'; E.affiche(A, 'nom', 0.55, z1 - h + 0.025, 4.9, 4.9 * 64 / 768, d1 + 0.024)
    A.part = 'papiers'; E.affiche(A, 'carte', 5.27, 1.22, 0.34, 0.476, -0.035); E.pied(A, 0, 6.0)
    return A


RECETTES = {'marmite': (marmite, HAUT)}                                             # la recette et le plafond de sa pièce
