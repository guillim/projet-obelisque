"""Mobilier de rue (bibliothèque des lieux, T362) : sorti tel quel de la construction de la rue Royale. Chaque pièce dessine dans
`F` (relief coloré), pose son solide et, quand la vie de la zone la lit, sa ligne de mobilier : le dessin et le solide ne
peuvent pas se contredire."""
import math
from types import SimpleNamespace

import numpy as np

FONTE = (40, 46, 42)
VERT, VERT_C, BLANC_F = (40, 84, 66), (62, 112, 88), (226, 222, 210)
GRIS, NOIR = (120, 124, 126), (34, 34, 38)


LEGER = False                                                                     # T623, `style.leger` d'un lieu (brouillon.py) : candélabre à socle d'une pièce et fût à quatre pans


def poseur(solides):
    """`solide(x, y, demi_largeur, demi_hauteur, marque, sommet)` : la boîte pleine d'une pièce."""
    def solide(x, y, hw, hh, tag, z): solides.append({'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z})
    return solide


def rue(F, solide, mobilier):
    """Candélabre, borne, jardinière, corbeille, kiosque, colonne, banc, feu, potelet, cône."""
    def reverbere(x, y, le_long_de_y=True, jouable=True):
        """Candélabre de fonte à trois lanternes, 5,5 m : deux en console le long de la rue, une en tête."""
        if LEGER: F.prisme(x, y, 0.2, 0.1, 0, 1.1, 6, FONTE); F.prisme(x, y, 0.08, 0.055, 1.1, 4.7, 4, FONTE, rot=math.pi / 4)
        else: F.prisme(x, y, 0.22, 0.17, 0, 0.3, 8, FONTE); F.prisme(x, y, 0.14, 0.1, 0.3, 1.1, 8, FONTE); F.prisme(x, y, 0.08, 0.055, 1.1, 4.7, 6, FONTE)
        ax, ay = (0.0, 0.62) if le_long_de_y else (0.62, 0.0)
        F.bloc(x - ax - 0.03, y - ay - 0.03, x + ax + 0.03, y + ay + 0.03, 3.93, 4.01, FONTE, 'hbsnoe')
        for lx, ly, z in ((x - ax, y - ay, 4.01), (x + ax, y + ay, 4.01), (x, y, 4.7)):
            F.prisme(lx, ly, 0.12, 0.23, z, z + 0.5, 4, (236, 228, 200), rot=math.pi / 4); F.prisme(lx, ly, 0.28, 0.0, z + 0.5, z + 0.76, 4, FONTE, rot=math.pi / 4)
        if jouable: solide(x, y, 0.18, 0.18, 'zone-reverbere', 5.4); mobilier.append(['reverbere', round(x, 2), round(y, 2), 0])
    def mat(x, y, vers=1.0):
        """Mât moderne d'acier à huit pans, 7 m, tête plate à diodes tournée vers la chaussée (`vers` : signe en x)."""
        k = 1 if vers > 0 else -1
        F.prisme(x, y, 0.16, 0.12, 0, 0.5, 5, (96, 102, 106)); F.prisme(x, y, 0.1, 0.06, 0.5, 6.9, 5, (112, 118, 122))
        F.bloc(min(x, x + k * 0.75), y - 0.14, max(x, x + k * 0.75), y + 0.14, 6.88, 7.0, (84, 88, 92), 'hbsnoe')
        F.bloc(min(x + k * 0.35, x + k * 0.72), y - 0.1, max(x + k * 0.35, x + k * 0.72), y + 0.1, 6.85, 6.88, (236, 228, 204), 'b')
        solide(x, y, 0.16, 0.16, 'zone-reverbere', 7.0); mobilier.append(['reverbere', round(x, 2), round(y, 2), 0])
    def borne(x, y):
        """Borne basse de pierre grise coiffée d'une boule noire, au bord des trottoirs."""
        F.prisme(x, y, 0.2, 0.17, 0, 0.5, 6, (170, 166, 156)); F.prisme(x, y, 0.12, 0.05, 0.5, 0.68, 5, (40, 40, 44))
        solide(x, y, 0.2, 0.2, 'zone-borne', 0.6); mobilier.append(['borne', round(x, 2), round(y, 2), 0])
    def jardiniere(x, y):
        """Bac de pierre de 3 m planté d'une haie taillée : ceux qui ferment une rue aux voitures."""
        F.bloc(x - 0.45, y - 1.5, x + 0.45, y + 1.5, 0, 0.72, (186, 180, 168), 'hsnoe'); F.bloc(x - 0.33, y - 1.38, x + 0.33, y + 1.38, 0.72, 0.76, (74, 60, 46), 'h')
        F.bloc(x - 0.36, y - 1.41, x + 0.36, y + 1.41, 0.74, 1.45, (70, 104, 54), 'hsnoe')
        solide(x, y, 0.45, 1.5, 'zone-jardiniere', 1.5); mobilier.append(['jardiniere', round(x, 2), round(y, 2), 0])
    def corbeille(x, y):
        """Corbeille de ville : cercle et sac translucide sur un pied de fonte."""
        F.prisme(x, y, 0.2, 0.24, 0.2, 0.86, 7, (150, 176, 140)); F.prisme(x, y, 0.27, 0.27, 0.84, 0.92, 7, VERT, True); F.prisme(x + 0.26, y, 0.04, 0.04, 0, 1.05, 4, VERT)
        solide(x, y, 0.26, 0.26, 'zone-corbeille', 1.0); mobilier.append(['corbeille', round(x, 2), round(y, 2), 0])
    def kiosque(x, y):
        """Kiosque à journaux vert à huit pans : soubassement à panneaux, vitrines closes sans titre ni affiche, marquise à festons, dôme à côtes et épi."""
        q = math.pi / 8
        F.prisme(x, y, 1.45, 1.45, 0, 0.9, 8, VERT, rot=q); F.prisme(x, y, 1.36, 1.36, 0.9, 2.3, 8, (112, 122, 118), rot=q); F.prisme(x, y, 1.45, 1.45, 2.3, 2.55, 8, VERT_C, rot=q)
        for k in range(8):
            a = q + k * math.pi / 4; F.prisme(x + 1.42 * math.cos(a), y + 1.42 * math.sin(a), 0.09, 0.09, 0, 2.55, 4, VERT_C, rot=a); b = a + math.pi / 8
            cx, cy, tx, ty = x + 1.37 * math.cos(b), y + 1.37 * math.sin(b), -math.sin(b), math.cos(b)
            F.plan([(cx - tx * 0.36, cy - ty * 0.36, 0.2), (cx + tx * 0.36, cy + ty * 0.36, 0.2), (cx + tx * 0.36, cy + ty * 0.36, 0.75), (cx - tx * 0.36, cy - ty * 0.36, 0.75)], VERT_C, (math.cos(b), math.sin(b), 0))
        F.prisme(x, y, 1.95, 1.75, 2.5, 2.68, 8, VERT_C, rot=q); F.prisme(x, y, 1.75, 1.35, 2.68, 3.05, 8, (60, 92, 80), rot=q); F.prisme(x, y, 1.35, 0.5, 3.05, 3.5, 8, (70, 104, 90), rot=q); F.prisme(x, y, 0.5, 0.42, 3.5, 3.72, 8, VERT, rot=q); F.prisme(x, y, 0.42, 0.0, 3.72, 4.3, 8, VERT_C, rot=q)
        F.prisme(x, y, 1.95, 1.95, 2.3, 2.5, 8, VERT, rot=q)
        solide(x, y, 1.4, 1.4, 'zone-kiosque', 3.3); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def colonne(x, y):
        """Colonne d'affichage vert sombre, sans affiche lisible : fût, marquise, dôme."""
        F.prisme(x, y, 0.7, 0.7, 0, 0.35, 10, VERT); F.prisme(x, y, 0.62, 0.62, 0.35, 2.7, 10, (196, 188, 170)); F.prisme(x, y, 0.95, 0.8, 2.7, 2.9, 10, VERT)
        F.prisme(x, y, 0.72, 0.2, 2.9, 3.5, 10, (44, 70, 58)); F.prisme(x, y, 0.12, 0.0, 3.5, 3.9, 5, VERT)
        solide(x, y, 0.7, 0.7, 'zone-kiosque', 3.5); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def banc(x, y, lg, lattes=VERT_C, pied=BLANC_F):
        """Long banc double à lattes vert bouteille sur piètements de fonte blanche à volutes."""
        a, b = y - lg / 2, y + lg / 2
        for s_ in (-1, 1):
            for d in (0.14, 0.3, 0.46): F.bloc(*sorted((x + s_ * d, x + s_ * (d + 0.12)))[:1], a, max(x + s_ * d, x + s_ * (d + 0.12)), b, 0.42, 0.46, lattes, 'hsnoe')
            for z in (0.58, 0.76): F.bloc(min(x + s_ * 0.06, x + s_ * 0.09), a, max(x + s_ * 0.06, x + s_ * 0.09), b, z, z + 0.12, lattes, 'hsnoe')
        for yy in np.linspace(a + 0.15, b - 0.15, max(2, int(lg / 1.9))):
            yy = float(yy); F.bloc(x - 0.05, yy - 0.03, x + 0.05, yy + 0.03, 0, 0.98, pied, 'hsnoe'); F.prisme(x, yy, 0.08, 0.08, 0.98, 1.1, 5, pied, True)
            for s_ in (-1, 1): F.plan([(x, yy, 0.42), (x + s_ * 0.6, yy, 0.42), (x + s_ * 0.5, yy, 0.0), (x + s_ * 0.36, yy, 0.0), (x + s_ * 0.3, yy, 0.26)], pied, (0, -1, 0)); F.plan([(x, yy + 0.02, 0.42), (x + s_ * 0.6, yy + 0.02, 0.42), (x + s_ * 0.5, yy + 0.02, 0.0), (x + s_ * 0.36, yy + 0.02, 0.0), (x + s_ * 0.3, yy + 0.02, 0.26)], pied, (0, 1, 0))
        solide(x, y, 0.55, lg / 2, 'zone-banc', 0.9); mobilier.append(['banc', round(x, 2), round(y, 2), 0])
    def feu(x, y, sy):
        F.prisme(x, y, 0.09, 0.06, 0, 3.4, 6, (52, 54, 52)); F.bloc(x - 0.16, y - 0.13, x + 0.16, y + 0.13, 2.45, 3.4, (30, 32, 30), 'hbsnoe')
        yf = y + sy * 0.135
        for z, c in ((3.1, (96, 26, 22)), (2.82, (110, 84, 24)), (2.54, (70, 226, 128))): F.plan([(x - 0.09, yf, z - 0.09), (x + 0.09, yf, z - 0.09), (x + 0.09, yf, z + 0.09), (x - 0.09, yf, z + 0.09)], c, (0, sy, 0))
        solide(x, y, 0.1, 0.1, 'zone-feu', 3.4); mobilier.append(['feu', round(x, 2), round(y, 2), sy])
    def potelet(x, y):
        F.prisme(x, y, 0.065, 0.055, 0, 0.93, 4, (58, 44, 34)); F.prisme(x, y, 0.08, 0.0, 0.93, 1.06, 4, (58, 44, 34))
        solide(x, y, 0.07, 0.07, 'zone-potelet', 1.0); mobilier.append(['potelet', round(x, 2), round(y, 2), 0])
    def cone(x, y): F.prisme(x, y, 0.19, 0.06, 0, 0.74, 5, (232, 230, 222), True, rot=0.3)
    return SimpleNamespace(reverbere=reverbere, mat=mat, borne=borne, jardiniere=jardiniere, corbeille=corbeille, kiosque=kiosque, colonne=colonne, banc=banc, feu=feu, potelet=potelet, cone=cone)


def reverbere_loin(m):
    """T622 : le candélabre au-delà de 40 m, aux mêmes hauteurs : fût d'un jet à trois pans, traverse en deux faces, lanternes à trois pans (37 triangles au lieu de 92)."""
    m.prisme(0, 0, 0.15, 0.06, 0, 4.7, 3, FONTE); m.bloc(-0.03, -0.65, 0.03, 0.65, 3.93, 4.01, FONTE, 'oe')
    for ly, z in ((-0.62, 4.01), (0.62, 4.01), (0.0, 4.7)): m.prisme(0, ly, 0.13, 0.25, z, z + 0.5, 3, (236, 228, 200)); m.prisme(0, ly, 0.3, 0.0, z + 0.5, z + 0.76, 3, FONTE)


# T622, `style.mobilier_copies` du brouillon : (arguments de la pièce, modèles lointains, niveaux [[modèle, mètres], …, ['', portée]]) des pièces posées en copies
COPIES_RUE = {'reverbere': ((True, False), (reverbere_loin,), [['reverbere-loin', 40], ['', 220]]), 'potelet': ((), (), [['', 40]]), 'borne': ((), (), [['', 60]]), 'corbeille': ((), (), [['', 50]]), 'banc': ((3.6,), (), [['', 60]])}


def deux_roues(F):
    """Arceau à vélos (`en_y` : rangés le long de y). Leurs solides sont posés par groupe, chez l'appelant. Ni vélo ni scooter
    ici (T563) : ils se conduisent, le lieu n'en donne que la place (`vie.velos`, `vie.scooters`, `[x, y, cap]`, que le jeu pose et dessine)."""
    def repere(x, y, en_y): return (lambda u, v: (x + v, y + u)) if en_y else (lambda u, v: (x + u, y + v))
    def boite(T, u0, v0, u1, v1, z0, z1, c, faces='hsnoe'):
        (xa, ya), (xb, yb) = T(u0, v0), T(u1, v1); F.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, faces)
    def arceau(x, y, en_y):
        """Arceau à vélos : deux montants et une barre, 0,8 m."""
        T = repere(x, y, en_y)
        for u in (-0.35, 0.35): q = T(u, 0); F.prisme(q[0], q[1], 0.03, 0.03, 0, 0.8, 3, GRIS)
        boite(T, -0.38, -0.03, 0.38, 0.03, 0.78, 0.84, GRIS, 'hbsnoe')
    return SimpleNamespace(arceau=arceau)
