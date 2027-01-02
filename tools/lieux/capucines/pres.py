"""T1398 : les devantures en haute définition des boulevards des Capucines et des Italiens (docs/lieux/devantures-hd.md, « Une façade refaite par numéro »).
Mêmes cotes, teintes et dessins que `numeros/`, pour que l'échange à 12 m ne change ni contour ni couleur."""
import math

import numpy as np
from PIL import Image

import chaine_rapide as CR
import etalages_pres as E
import facade_main as FM
import metier_mcdonard as MD
from devanture_pres import Atelier
from devantures_outils import Panneau
from etalages_pres import SOL, feuille, mot
from numeros import italiens_034 as N34

PROF = MD.PROF                                                                      # la pièce derrière la glace


# ---------------------------------------------------------------- 34, boulevard des Italiens : McDonard's
LARGE_34 = 6.6
POTEAUX_34 = [LARGE_34 * f for f in (0.2, 0.44, 0.63, 0.82, 0.985)]                  # l'axe des montants noirs de la simple, qui font 10 cm
PORTE_34 = (POTEAUX_34[1] + 0.05, POTEAUX_34[2] - 0.05)
STORES_34 = [(0.08, 3.5, 1.35, 2.92, 0.17 * LARGE_34, 0.585 * LARGE_34), (0.08, 3.2, 1.185, 2.6, 0.6 * LARGE_34, LARGE_34 - 0.03)]      # (d0, z0, d1, z1, s0, s1) : deux pentes, celle de gauche plus haute


def tete_34():
    """La tête de la borne, le dessin de la simple en plus fin : le nom entier entre deux filets."""
    p = Panneau(0.95, 0.85, 150, N34.VERT); p.baton(0.05, 0.9, 0.25, 0.15, N34.NOM, N34.CREME, e=0.19, esp=0.26)
    for z in (0.14, 0.49): p.rect(0.07, z, 0.88, z + 0.025, N34.CREME)
    return p.fini()[0]
def nom_34(): p = Panneau(1.6, 0.2, 200, N34.BLANC); p.baton(0.1, 1.5, 0.038, 0.128, N34.NOM, N34.ROUGE, e=0.22, esp=0.22); return p.fini()[0]
def carte_34(d, l, h):
    """La carte affichée : où la simple pose cinq taches orange sur le noir, cinq plats, et leur nom à la place des traits blancs."""
    PLATS = {**CR.PLATS, 'gobelet': CR.gobelet(N34.ROUGE), 'cornet': CR.cornet(N34.ROUGE)}; q = lambda nom, x, z, r: PLATS[nom](d, l * x / 0.95, h * (1 - z / 1.2), l * r / 0.95)
    for x, z, r in ((0.38, 0.95, 0.3), (0.27, 0.56, 0.2), (0.68, 0.56, 0.22), (0.5, 0.2, 0.28)): d.ellipse([l * (x - r) / 0.95, h * (1 - (z - 0.28 * r) / 1.2), l * (x + r) / 0.95, h * (1 - (z - 0.92 * r) / 1.2)], fill=(44, 42, 38))      # l'ombre du plat sur le noir
    q('double', 0.38, 0.96, 0.21); q('gobelet', 0.79, 0.97, 0.15); q('croustillants', 0.27, 0.57, 0.16); q('cornet', 0.68, 0.56, 0.17); q('burger', 0.5, 0.215, 0.19)
    for x, z, t in ((0.38, 0.755, 'DOUBLE'), (0.79, 0.775, 'SODA'), (0.27, 0.4, 'CROUSTILLANTS'), (0.68, 0.385, 'FRITES'), (0.5, 0.03, 'LE BURGER')): mot(d, l * x / 0.95, h * (1 - z / 1.2), h * (0.03 if len(t) < 10 else 0.025), t, N34.BLANC, 0.17, 0.24)


def chassis_34(A, L, z0, z1, l=0.1):
    """Les glaces entre des montants posés où la simple a les siens (`L` : leurs bords gauches)."""
    b = 0.014; P = [(-0.07, 0), (0.06 - b, 0), (0.06, b), (0.06, l - b), (0.06 - b, l), (-0.07, l)]
    for a in L: A.moulure(SOL, z1, [(a + y, d) for d, y in P], 'noir', 'z')
    for a, c in zip(L, L[1:]):
        for z, h in ((z0, 0.06), (z1 - 0.06, 0.06)): A.moulure(a + l, c, [(-0.07, z), (0.045 - b, z), (0.045, z + b), (0.045, z + h - b), (0.045 - b, z + h), (-0.07, z + h)], 'noir')
        E.glace(A, a + l, c, z0 + 0.06, z1 - 0.06, 0.0, a / 5.6)


def borne_34(A):
    """La borne noire dressée devant la façade : son socle, son capot, et ses deux plaques tenues dans un cadre."""
    A.part = 'borne'; a, b, d, h = 0.05, 1.1, 0.2, 2.9
    A.bloc(a, b, -0.02, d, SOL - 0.02, h, 'noir', 'gd', 1.2); A.bloc(a - 0.012, b + 0.012, -0.02, d + 0.02, SOL - 0.02, 0.24, 'use', 'fgdh'); A.bloc(a - 0.012, b + 0.012, -0.02, d + 0.02, h - 0.02, h + 0.012, 'noir', 'fgdhb')
    for z0, z1 in ((0.24, 0.5), (1.8, 1.93), (2.88, h)): A.pan(a, b, z0, z1, d, 'noir')
    for nom, z0, z1 in (('carte', 0.55, 1.75), ('tete', 1.98, 2.83)):
        A.pan(a, b, z0 - 0.05, z0, d, 'noir'); A.pan(a, b, z1, z1 + 0.05, d, 'noir'); [A.pan(x, x + 0.05, z0, z1, d, 'noir') for x in (a, b - 0.05)]
        j = 0.013; FM.mot(A, nom, a + 0.05 - j, z0 - j, b - a - 0.1 + 2 * j, z1 - z0 + 2 * j, d + 0.004)      # un centimètre de fond de plus : prise à ras, la photo de loin lisait le cadre et perdait le vert
        e = 0.014; x0, x1, z0, z1 = a + 0.05 - j, b - 0.05 + j, z0 - j, z1 + j
        for s0, s1, y0, y1 in ((x0 - e, x1 + e, z1, z1 + e), (x0 - e, x1 + e, z0 - e, z0), (x0 - e, x0, z0, z1), (x1, x1 + e, z0, z1)): A.bloc(s0, s1, d, d + 0.018, y0, y1, 'alu', 'fgdhb')


def table_34(A, s, d):
    """Une table de la terrasse, où la simple a la sienne : elle se range avec le décor du lieu et cède avec lui ; les chaises restent."""
    A.part = 'terrasse'; A.tour(s, d, SOL, [(0.19, 0.0), (0.18, 0.018), (0.035, 0.045), (0.026, 0.09), (0.026, 0.57), (0.05, 0.6)], 'use', 12)
    A.tour(s, d, SOL, [(0.05, 0.6), (0.3, 0.63), (0.33, 0.638), (0.335, 0.65), (0.325, 0.66)], 'alu', 14); A.tour(s, d, SOL, [(0.325, 0.66), (0.0, 0.6601)], 'plateau', 14)
    A.voile([(s - 0.3, d - 0.3, SOL + 0.014), (s + 0.3, d - 0.3, SOL + 0.014), (s + 0.3, d + 0.3, SOL + 0.014), (s - 0.3, d + 0.3, SOL + 0.014)], 'rond')


def mcdonard34(a, b):
    """Le dehors suit `numeros/italiens_034.py`, cote pour cote ; le dedans est celui de la chaîne (T1390), rangé pour sa porte. Façade à l'ombre."""
    L = math.dist(a, b); R = MD.disposer(L, PORTE_34); C = N34; V, Z, H = 2.5, 0.42, 3.02
    A = Atelier('mcdonard34', a, b, {'noir': (C.NOIR, 'peint', 0.16, 0.42, 0.0, 0), 'use': ((34, 34, 33), 'peint', 0.35, 0.7, 0.0, 1), 'alu': ((132, 124, 112), 'brosse', 0.12, 0.45, 0.4, 3), 'plateau': ((150, 148, 144), 'pierre', 0.16, 0.6, 0.0, 4), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-sombre': C.SOMBRE, 'c-vert': (115, 141, 116), 'c-dessous': (62, 76, 61), 'c-barre': (150, 166, 146), 'c-fer': (34, 35, 34)}, R['lampes'], MD.AMBIANCE, MD.CHAUD, metier=MD.palette(), taille=(704, 320), y0=0, libres=((0, 192, 704, 320), (512, 0, 704, 192)))
    image = lambda p: A.image(Image.fromarray(np.asarray(p)[..., :3]))
    A.tuile('tete', image(tete_34())); A.tuile('carte', feuille(142, 180, C.NOIR, carte_34)); A.tuile('nom', image(nom_34()))
    # 'c-vert' : le vert de la simple, relevé d'un septième : droite et sous la pente, la retombée sortait plus sombre que la sienne (mesuré à 12,5 m)
    t = np.linspace(0, 1, 96)[:, None, None]; y, x = np.mgrid[0:96, 0:64]
    for nom, c in (('toile', C.VERT), ('toilec', C.VERTC)):                         # la toile passe au soleil et à la pluie : plus claire vers la barre, une couture au bord du lé
        v = np.array(c) * (0.93 + 0.12 * t); A.tuile(nom, E.lin(np.clip(v * (1 + 0.04 * ((x + y) % 2) - 0.12 * (x < 1) + 0.04 * np.random.default_rng(7).standard_normal((96, 64)))[..., None], 0, 255)))
    E.horaires(A); E.voiles(A, fenetre=(176, 172, 164)); FM.salle(A, MD, R); p0, p1 = PORTE_34; m = [x - 0.05 for x in POTEAUX_34]
    # --- la menuiserie noire : un pan plein derrière la borne, une glace, la porte double en métal, deux glaces
    A.part = 'menuiserie'; A.pan(0, m[0] + 0.01, SOL - 0.02, V, 0.03, 'noir', 1.0); A.joue(0, -0.06, 0.03, SOL - 0.02, H, 'noir', -1); A.joue(m[0], -0.3, 0.0, SOL, V, 'noir', 1)
    chassis_34(A, m[:2], Z, V); chassis_34(A, m[2:], Z, V)
    for x0, x1, n in ((m[0], m[1] + 0.1, 2), (m[2], L, 3)): E.soubassement(A, x0, x1, Z, 'noir', 0.065, n, use='use')
    A.bloc(m[4] + 0.1, L, -0.08, 0.03, Z, V, 'noir', 'fd'); A.joue(L, -0.08, 0.065, SOL - 0.02, Z, 'noir', 1)
    E.porte(A, p0, p1, V, 'alu', 'alu', d=0.02, imposte=2.24, vantaux=2)
    A.pan(p0, p1, SOL, 0.44, 0.0, 'noir')                                            # derrière le bas des vantaux : le sol clair de la salle y traçait un filet blanc
    A.pan(0, L, V, H, 0.03, 'c-sombre', 2.0); A.plat(0, L, -0.08, 0.03, V, 'noir', False, 2.0); A.plat(0, L, -0.08, 0.03, H, 'noir'); A.joue(L, -0.08, 0.03, V, H, 'noir', 1)
    # les deux bouts entrent dans la pierre (B1108) : à côté, le socle avance de 6 cm jusqu'à 0,50 m ; au-dessus du bandeau noir, derrière la pierre claire de la simple, qui reste
    A.bloc(0, 0.05, -0.06, 0.066, SOL - 0.02, 0.53, 'noir', 'fgh'); A.joue(L, -0.08, 0.066, Z, 0.53, 'noir', 1); [A.joue(x, -0.08, 0.006, H, 3.3, 'seuil', g) for x, g in ((0, -1), (L, 1))]
    [A.joue(x, -PROF, -0.06, SOL, H, 'c-sombre', g) for x, g in ((0, -1), (L, 1))]      # le dos des murs de la salle : par un jour de la vitrine voisine, de bout, on voyait les menus allumés
    # --- les deux stores, le nom sur la retombée de droite
    for (d0, z0, d1, z1, s0, s1), toile, bras in zip(STORES_34, ('toile', 'toilec'), ((1.5, 3.5), (4.35, 6.15))):
        FM.store(A, s0, s1, d0, z0, d1, z1, 0.38, 6, (toile,), 'c-vert', 'c-vert', 'c-dessous', 'c-barre', bras); A.bloc(s0, s1, -0.06, d0 + 0.03, z0 - 0.09, z0 + 0.03, 'c-fer', 'fgdhb')      # le caisson, contre la pierre : sans lui la toile y laissait un jour
    FM.mot(A, 'nom', 0.645 * L, 2.29, 1.6, 0.2, 1.214); borne_34(A); [table_34(A, s, 0.925) for s in (4.8, 6.0)]
    A.part = 'papiers'; E.pied(A, 0, L)
    return FM.a_lombre(A, STORES_34)


RECETTES = {'mcdonard34': (mcdonard34, MD.HAUT)}                                     # la recette et le plafond de sa pièce
