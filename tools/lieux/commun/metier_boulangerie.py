"""T741 (docs/lieux/devantures-hd.md, « Intérieur partagé ») : le dedans des boulangeries, téléchargé une fois pour toutes les adresses.

Le paquet du métier porte un atlas (matières, mur du fond, ardoise) et des pièces en volume, chacune dans son repère : `PIECES`. Une adresse
dessine son dehors avec sa palette, puis la pièce à ses cotes (`salle`), puis pose les pièces de sa liste (`poser`). La lumière des pièces est
cuite ici, dans une boutique modèle à la devanture sans signe (`modele`) ; celle de la salle, sols, murs, comptoir et étals, à l'adresse."""
import math, random

import numpy as np

import etalages_pres as E
from devanture_pres import Atelier, Palette, Peinture
from etalages_pres import SOL, feuille, fond_etageres, mot, teinte

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'boulangerie', 8.4, 3.0, 2.95, 0.62, (1.14, 1.0, 0.8)      # la boutique modèle
LAMPES = [(s, -1.15, 2.35, 1.5) for s in (0.9, 2.3, 3.7, 5.1, 7.4)] + [(s, -2.2, 2.7, 1.3) for s in (1.5, 4.2, 6.9)] + [(s, -0.3, 2.5, 0.55) for s in (1.0, 2.8, 4.6, 7.5)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
ETAL, COMPTOIR = 0.42, 1.03                                                         # dessus de l'étal et du comptoir


# T749 : un intérieur à part les reprend dans son propre atlas (`{**MATIERES, …}`, `{**COULEURS, …}`, puis `peindre(A)`)
MATIERES = {
        'laiton': ((196, 150, 84), 'brosse', 0.12, 0.36, 0.65, 3), 'bois': ((150, 98, 56), 'bois', 0.28, 0.7, 0.0, 4), 'croute': ((206, 134, 66), 'croute', 0.3, 0.9, 0.0, 5), 'dore': ((218, 142, 62), 'croute', 0.24, 0.6, 0.0, 6),
        'osier': ((176, 126, 72), 'tresse', 0.34, 0.9, 0.0, 7), 'carreau': ((196, 184, 164), 'pierre', 0.1, 0.45, 0.0, 9), 'creme': ((226, 212, 186), 'peint', 0.05, 0.9, 0.0, 10)}
COULEURS = {'lumiere': (255, 250, 238), 'c-noir': (28, 26, 28), 'c-mie': (240, 196, 132), 'c-framboise': (196, 40, 62, 0.4), 'c-rose': (236, 158, 176), 'c-pistache': (164, 186, 112), 'c-cafe': (140, 92, 58), 'c-chocolat': (70, 40, 26), 'c-jaune': (238, 196, 92), 'c-ardoise': (44, 46, 48), 'c-farine': (240, 226, 200)}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, (704, 512), 256, ((512, 256, 704, 512),)); peindre(A); return A


def peindre(A):
    """Les deux images du métier, dans une palette ou un atelier."""
    # le mur du fond : pains debout, miches, ardoises
    p = Peinture(MUR, HAUT - SOL, (704, 256), (206, 190, 160)); R = random.Random(8)
    for x in np.arange(0, 8.3, 0.2):
        for y in np.arange(0.0, 2.9, 0.1): p.boite(x + 0.1 * (round(y * 10) % 2) + 0.004, x + 0.1 * (round(y * 10) % 2) + 0.196, y + 0.004, y + 0.096, 0.01, (222 + R.randint(-6, 6), 208 + R.randint(-6, 6), 178))
    def pains(x0, x1, y, h, i):
        x = x0 + 0.06
        while x < x1 - 0.1:
            if i == 0: p.boule(x + 0.13, y + 0.1, 0.13, 0.1, 0.0, teinte(R, (196, 128, 62))); [p.boule(x + 0.13 + q, y + 0.12, 0.012, 0.075, 0.1, (232, 200, 150), 0.3) for q in (-0.05, 0.0, 0.05)]; x += 0.275
            elif i == 1:
                a = R.uniform(-0.05, 0.05); p.boule(x + 0.04, y + h * 0.46, 0.036, h * R.uniform(0.44, 0.5), 0.02, teinte(R, (212, 144, 72)), a, 0.5); [p.boule(x + 0.04, y + h * q, 0.024, 0.016, 0.052, (238, 206, 150), 0.7) for q in (0.2, 0.4, 0.6, 0.8)]; x += 0.082
            else: p.boule(x + 0.15, y + 0.075, 0.15, 0.075, 0.0, teinte(R, (182, 116, 58))); p.boule(x + 0.15, y + 0.11, 0.1, 0.012, 0.09, (236, 214, 176)); x += 0.32
    for x0, x1 in ((0.12, 2.75), (4.35, 6.95)): fond_etageres(p, x0, x1, (1.0, 1.32, 2.02, 2.36), (146, 94, 52), pains, creux=(120, 82, 50))
    p.boite(2.95, 4.15, 1.2, 2.45, 0.05, (120, 78, 44)); p.boite(3.0, 4.1, 1.25, 2.4, 0.06, (40, 42, 44)); p.boite(7.15, 8.2, 1.1, 2.4, 0.05, (120, 78, 44)); p.boite(7.2, 8.15, 1.15, 2.35, 0.06, (40, 42, 44)); p.boite(0, 8.28, 0, 0.92, 0.12, (128, 82, 46))
    for k in range(17): p.boite(0.06 + k * 0.49, 0.5 + k * 0.49, 0.1, 0.84, 0.15, (150, 98, 56))
    v = p.finir(lambda X, Y: 0.85 + 0.75 * np.exp(-((Y - 2.0) / 0.75) ** 2) * (0.75 + 0.25 * np.cos((X - 1.45) * 2 * math.pi / 2.75))); A.fond(v * np.array(CHAUD))
    def ardoise(l, h, lignes):
        def f(d, w, q):
            mot(d, w / 2, q * 0.2, q * 0.11, lignes[0], (240, 214, 150), 0.13); d.line([(w * 0.2, q * 0.26), (w * 0.8, q * 0.26)], fill=(220, 200, 160), width=4)
            for i, t in enumerate(lignes[1:]): mot(d, w / 2, q * (0.4 + 0.135 * i), q * 0.07, t, (232, 230, 222), 0.12)
        return feuille(l, h, (40, 42, 45), f) * 1.5
    A.tuile('ardoise', ardoise(112, 128, ('PAINS', 'CAMPAGNE', 'SEIGLE', 'COMPLET', 'NOIX')), 0.95)


# ---------------------------------------------------------------- les pièces, dessinées autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
BOUTS = random.Random(3); BOUTS = [BOUTS.uniform(-0.05, 0.08) for _ in range(16)]


def baguettes(rang):
    def f(A):
        E.corbeille(A, 0, 0, 0, 0.2, 0.36)
        for k in range(8): t = 2 * math.pi * k / 8 + 0.3; q = 0.11 if k % 2 else 0.055; E.baguette(A, (q * math.cos(t), q * math.sin(t), 0.14), (1.9 * q * math.cos(t), 1.6 * q * math.sin(t), 0.7 + BOUTS[8 * rang + k]), 'dore' if k % 3 == 0 else 'croute', 0.036)
    return f
def miches(A):
    for z, d1, n, r in ((0.0, 0.28, 3, 0.125), (0.2, 0.0, 3, 0.12)):
        A.bloc(-0.41, 0.41, d1 - 0.28, d1, z, z + 0.05, 'bois', 'fgdh'); A.pan(-0.41, 0.41, 0.0, z, d1, 'bois') if z else 0
        for k in range(n): E.miche(A, -0.27 + 0.27 * k, d1 - 0.14, z + 0.05, r, 'croute' if (k + n) % 2 else 'dore')
def viennoiseries(A):
    for z, d1 in ((0.04, 0.32), (0.16, 0.0)):
        A.bloc(-0.74, 0.74, d1 - 0.3, d1, z, z + 0.02, 'bois', 'fgdh'); A.pan(-0.72, 0.72, 0.0, z, d1 - 0.02, 'bois')
        for k in range(7): (E.croissant(A, -0.62 + 0.205 * k, d1 - 0.17, z + 0.02, 0.085, 0.25 + 0.1 * (k % 3)) if z < 0.1 else A.fuseau((-0.7 + 0.18 * k, d1 - 0.1, z + 0.05), (-0.58 + 0.18 * k, d1 - 0.2, z + 0.05), 0.045, 'dore', 5, 3, 0.7, 0.7))
def gateaux(etages, mat='c-farine'):
    def f(A):
        A.tour(0, 0, 0, [(0.09, 0), (0.02, 0.03), (0.018, etages[-1][1] + 0.05), (0, etages[-1][1] + 0.08)], 'laiton', 8)
        for r, h, c, n in etages:
            A.tour(0, 0, h, [(r * 0.96, 0), (r, 0.012), (0, 0.014)], mat, 12)
            for k in range(n): t = 2 * math.pi * k / n + h * 3; A.tour((r - 0.045) * math.cos(t), (r - 0.045) * math.sin(t), h + 0.014, [(0.034, 0), (0.034, 0.03), (0, 0.042)], c[k % len(c)], 5)
    return f
def tarte(fruit):
    def f(A):
        A.tour(0, 0, 0, [(0.06, 0), (0.02, 0.05), (0.02, 0.12), (0.15, 0.14)], 'c-farine', 10); A.tour(0, 0, 0.14, [(0.13, 0), (0.145, 0.035), (0.135, 0.036), (0, 0.03)], 'dore', 12)
        for k in range(7): t = 2 * math.pi * k / 6; q = 0.085 if k < 6 else 0; A.tour(q * math.cos(t), q * math.sin(t), 0.165, [(0.03, 0), (0.026, 0.022), (0, 0.034)], fruit, 5)
    return f
def corbeille(r, h, z, croissants):
    def f(A): E.corbeille(A, 0, 0, 0, r, h, 'osier', 9); [E.croissant(A, x, y, z, 0.075, t) for x, y, t in croissants]
    return f
def caisse(A): A.bloc(-0.2, 0.2, -0.15, 0.15, 0, 0.27, 'c-ardoise', 'fgdh'); A.face([(-0.17, 0.16, 0.07), (0.17, 0.16, 0.07), (0.17, 0.08, 0.33), (-0.17, 0.08, 0.33)], 'c-farine', (0, 1, 0.3))


PIECES = {
    'suspension': lambda A: E.suspension(A, 0, 0, 0, HAUT - 2.2, 0.11, 'lumiere', 'laiton'),                     # le globe à z = 2,2 : son fil finit au plafond de 2,95
    'miche': lambda A: E.miche(A, 0, 0, 0, 0.14), 'caisse': caisse, 'corbeille-comptoir': corbeille(0.15, 0.13, 0.09, ((0.0, 0.0, 0.4),)),
    'baguettes-1': baguettes(0), 'baguettes-2': baguettes(1), 'gradin-miches': miches, 'gradin-viennoiseries': viennoiseries,
    'gateaux-1': gateaux(((0.22, 0.06, ('c-framboise', 'c-rose'), 10), (0.165, 0.24, ('c-pistache', 'c-jaune'), 8), (0.11, 0.4, ('c-cafe', 'c-rose'), 4))),
    'gateaux-2': gateaux(((0.22, 0.05, ('c-rose', 'c-farine'), 9), (0.17, 0.22, ('c-pistache', 'c-framboise'), 7), (0.12, 0.38, ('c-jaune', 'c-cafe'), 4))),
    'tarte-framboise': tarte('c-framboise'), 'tarte-citron': tarte('c-jaune'), 'tarte-chocolat': tarte('c-chocolat'),
    'corbeille-croissants': corbeille(0.13, 0.14, 0.11, ((-0.04, 0.02, 0.4), (0.05, -0.02, 1.9)))}
# la boutique modèle, 8,4 m : (pièce, s, d, z), et un angle en degrés s'il y a lieu ; toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    *[('miche', s, -1.85, COMPTOIR) for s in (1.6, 2.1, 2.6)], ('caisse', 3.75, -1.9, COMPTOIR), *[('corbeille-comptoir', s, -1.9, COMPTOIR) for s in (4.4, 4.75)],
    *[('suspension', s, -1.15, 2.2) for s in (0.9, 2.3, 3.7, 5.1, 7.4)],
    ('baguettes-1', 0.5, -0.42, ETAL), ('baguettes-2', 0.98, -0.5, ETAL), ('gradin-miches', 1.75, -0.42, ETAL), ('gateaux-1', 2.52, -0.42, ETAL), ('gradin-viennoiseries', 3.62, -0.45, ETAL),
    ('tarte-framboise', 4.55, -0.3, ETAL), ('tarte-citron', 4.9, -0.3, ETAL), ('tarte-chocolat', 5.24, -0.3, ETAL), ('gateaux-2', 7.58, -0.42, ETAL), *[('corbeille-croissants', s, -0.34, ETAL) for s in (7.14, 8.0)]]


# ---------------------------------------------------------------- l'adresse
def salle(A, etals, comptoir=None, ardoises=(), depart=0.0, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes : sol, murs, plafond, mur du fond, comptoir (s0, s1) et étals [(s0, s1)] au ras des glaces. Rien n'est étiré : le mur du
    fond est peint à l'échelle sur 8,28 m, lu depuis `depart` et coupé où la boutique finit, retourné au-delà. `ardoises` : [(s0, s1, z0, z1)], devant lui."""
    with A.dedans():
        E.piece(A, prof, haut, 'carreau', 'creme', 'creme', 2.62, 0, 0.42); s, fin = 0.06, A.L - 0.06; y = (haut - SOL) / (HAUT - SOL)
        if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
        while s < fin - 1e-6: k, v = divmod(depart + s - 0.06, MUR); k, v = (k + 1, 0.0) if MUR - v < 1e-9 else (k, v); l = min(MUR - v, fin - s); x0, x1 = v / MUR, (v + l) / MUR; A.face([(s, -prof, SOL), (s + l, -prof, SOL), (s + l, -prof, haut), (s, -prof, haut)], ('fond', (1 - x0, 0, 1 - x1, y) if k % 2 else (x0, 0, x1, y)), (0, 1, 0)); s += l
        for a, b, z0, z1 in ardoises: A.face([(a, -prof + 0.02, z0), (b, -prof + 0.02, z0), (b, -prof + 0.02, z1), (a, -prof + 0.02, z1)], ('ardoise', (0, 0, 1, 1)), (0, 1, 0))
        if comptoir: a, b = comptoir; n = max(1, round((b - a - 0.08) / 1.24)); w = (b - a - 0.08) / n; A.part = 'comptoir'; A.bloc(a, b, -2.25, -1.6, SOL, 0.98, 'bois', 'fgd', 0.7); [E.panneau(A, a + 0.05 + w * k, a + 0.05 + w * (k + 1) - 0.06, 0.24, 0.92, -1.585, 'bois', 0.02, 0.07) for k in range(n)]; A.bloc(a - 0.05, b + 0.05, -2.3, -1.55, 0.98, COMPTOIR, 'carreau', 'fgdh', 0.7)
        for a, b in etals: A.part = 'etal'; A.bloc(a, b, -0.95, -0.06, 0.36, ETAL, 'bois', 'ha', 0.7); A.pan(a, b, SOL, 0.4, -0.95, 'bois', dos=True)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(etals=((0.2, 5.44), (6.95, 8.2)), comptoir=(1.4, 5.2), ardoises=((3.08, 4.16, 1.36, 2.48), (7.26, 8.2, 1.27, 2.43)))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.45), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.49, 'bois', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'bois', 'fab')
        for a, b in ((0.0, 0.27), (2.79, 2.86), (5.38, 5.64), (6.76, 7.02), (8.13, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'bois', 'fagd')
        A.bloc(5.55, 6.85, -0.07, -0.02, SOL, 0.45, 'bois', 'fah'); A.bloc(5.55, 6.85, -0.08, -0.02, 2.16, 2.32, 'bois', 'fahb'); A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'bois', 'fbh')
        A.face([(0, 0.15, 3.31), (L, 0.15, 3.31), (L, 1.2, 3.19), (0, 1.2, 3.19)], 'bois', (0, 0, 1)); A.pan(0, L, 2.77, 3.19, 1.2, 'bois'); [A.face([(s, 0.15, 3.31), (s, 1.2, 3.19), (s, 1.2, 2.78), (s, 1.08, 2.8)], 'bois', (g, 0, 0)) for s, g in ((0, -1), (L, 1))]
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    'etroite': dict(largeur=4.5, porte=(3.2, 4.3), salle=dict(etals=((0.2, 3.0),), comptoir=(0.3, 2.7), ardoises=((1.0, 2.1, 1.36, 2.48),)), pieces=[
        *[('miche', s, -1.85, COMPTOIR) for s in (0.6, 1.05)], ('caisse', 2.2, -1.9, COMPTOIR), ('suspension', 0.9, -1.15, 2.2), ('suspension', 2.3, -1.15, 2.2),
        ('baguettes-1', 0.5, -0.45, ETAL), ('gradin-miches', 1.3, -0.42, ETAL), ('gateaux-1', 2.4, -0.42, ETAL), ('corbeille-croissants', 2.9, -0.32, ETAL)]),
    'large': dict(largeur=11.0, porte=(0.45, 1.75), salle=dict(etals=((1.95, 6.3), (6.55, 10.8)), comptoir=(5.6, 10.3), ardoises=((2.0, 3.1, 1.36, 2.48), (4.0, 5.1, 1.27, 2.43))),
        lampes=[*LAMPES, (9.3, -1.15, 2.35, 1.5), (10.2, -0.3, 2.5, 0.55), (9.6, -2.2, 2.7, 1.3)], pieces=[
        *[('miche', s, -1.85, COMPTOIR) for s in (6.0, 6.5, 7.0)], ('caisse', 8.2, -1.9, COMPTOIR), *[('corbeille-comptoir', s, -1.9, COMPTOIR) for s in (9.2, 9.7)],
        *[('suspension', s, -1.15, 2.2) for s in (1.1, 2.9, 4.7, 6.5, 8.3, 10.1)],
        ('gradin-viennoiseries', 2.8, -0.45, ETAL), ('tarte-citron', 3.9, -0.3, ETAL), ('tarte-framboise', 4.25, -0.3, ETAL), ('tarte-chocolat', 4.6, -0.3, ETAL), ('gateaux-2', 5.5, -0.42, ETAL),
        ('gradin-miches', 7.2, -0.42, ETAL), ('baguettes-1', 8.2, -0.42, ETAL), ('gateaux-1', 9.6, -0.42, ETAL), ('corbeille-croissants', 10.45, -0.34, ETAL)]),
}
