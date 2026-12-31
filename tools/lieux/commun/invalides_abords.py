"""Au-delà des murs de `invalides` (T789) : hors d'atteinte, vu par-dessus les murets du jardin nord. À l'ouest le square et le boulevard de La
Tour-Maubourg, à l'est les pelouses, le boulevard des Invalides et le mur du jardin de Rodin. Sans eux, un sol blanc-bleu et la dalle de
l'esplanade coupée net. Sol lisse par bandes, les arbres d'`ARBRES` : un tronc à trois pans, `CARTES` touffes de la feuille
du lieu. Un appel de plus (`abords-lisse`), pas de texture. Tons à l'estime. Repère du lieu : x vers l'ouest, y vers le Dôme."""
import math

import numpy as np

import esplanade_decor as DE

PELOUSE, TERRE, TROTTOIR, ENROBE, VILLE, MUR, TRONC = (122, 138, 74), (150, 140, 112), (150, 146, 138), (92, 92, 94), (134, 130, 120), (176, 164, 138), (112, 100, 84)
# le bord du cadre du lieu, celui du sol de l'esplanade, sa fin vers le sud, l'horizon
BORD, DALLE, FIN, LOIN = 112.0, 170.0, 51.1, 700.0
# |x| où commence chaque bande, et son ton
OUEST = ((BORD, PELOUSE), (150.0, TERRE), (158.0, PELOUSE), (197.0, TROTTOIR), (207.0, ENROBE), (221.0, TROTTOIR), (226.0, VILLE), (LOIN, None))
EST = ((BORD, PELOUSE), (153.0, TROTTOIR), (164.5, ENROBE), (178.0, TROTTOIR), (186.0, PELOUSE), (LOIN, None))
RODIN, HAUT_MUR = 186.0, 3.6
# (x, y, hauteur) des arbres de la Ville (jeu `les-arbres`, ODbL) de 5 m et plus, espacés d'au moins 12 m
ARBRES = (
    (117, 128, 8), (118, 67, 15), (120, 91, 25), (-121, 135, 6), (-122, 66, 25), (-122, 89, 22), (-123, 101, 31), (124, 57, 6), (125, 138, 9), (128, 80, 24), (132, 66, 10), (-132, 146, 7),
    (133, 126, 35), (-135, 85, 18), (-139, 136, 21), (-139, 105, 12), (-139, 63, 7), (142, 89, 12), (144, 112, 12), (146, 150, 8), (-148, 117, 5), (-149, 77, 6), (149, 123, 5), (150, 66, 10),
    (150, 98, 10), (153, 137, 27), (154, 288, 18), (154, 377, 20), (154, 306, 19), (157, 76, 8), (158, 107, 12), (-161, 60, 18), (161, 153, 15), (161, 57, 6), (-162, 263, 8), (-162, 315, 12),
    (-162, 169, 18), (-162, 292, 14), (-162, 141, 20), (-162, 194, 20), (-162, 222, 22), (-162, 356, 5), (162, 121, 7), (-162, 118, 20), (-162, 241, 18), (-162, 100, 20), (-162, 76, 20), (-162, 333, 16),
    (-162, 398, 15), (-162, 381, 15), (165, 85, 11), (170, 132, 12), (171, 384, 20), (172, 114, 10), (173, 65, 11), (173, 95, 8), (180, 287, 6), (-181, 339, 18), (-181, 380, 17), (-181, 356, 15),
    (-181, 398, 17), (-181, 321, 18), (-181, 298, 15), (-181, 181, 18), (-181, 158, 10), (-181, 275, 15), (-181, 141, 5), (-181, 199, 15), (-181, 217, 7), (-181, 258, 15), (181, 136, 10), (-181, 129, 17),
    (-181, 229, 10), (-181, 112, 17), (-181, 95, 16), (-182, 76, 11), (-182, 60, 10), (184, 150, 8), (184, 108, 10), (185, 67, 12), (192, 118, 10), (193, 139, 10), (198, 95, 8), (198, 82, 14),
    (198, 69, 14), (202, 294, 10), (202, 339, 5), (202, 361, 10), (202, 186, 15), (202, 274, 12), (202, 161, 6), (202, 228, 6), (202, 207, 15), (203, 246, 15), (203, 316, 5), (203, 108, 5),
)
CARTES = ((0.0, 0.0), (0.75, 0.6), (-0.75, 0.6))


def sols(B):
    for s, bandes in ((1, OUEST), (-1, EST)):
        for (a, ton), (b, _) in zip(bandes, bandes[1:]):
            # la dalle de l'esplanade couvre déjà jusqu'à DALLE, au nord de FIN
            for u, v, y in ((a, min(b, DALLE), FIN), (max(a, DALLE), b, -40.0)):
                if v > u: B.Q.plan([(s * u, y, -0.02), (s * v, y, -0.02), (s * v, LOIN, -0.02), (s * u, LOIN, -0.02)], ton, (0, 0, 1))
    B.Q.plan([(-RODIN, FIN, 0), (-RODIN, 480.0, 0), (-RODIN, 480.0, HAUT_MUR), (-RODIN, FIN, HAUT_MUR)], MUR, (1, 0, 0), 0.8)


def arbre(B, x, y, haut):
    """Trois cartes tournées vers le jardin, la première au coeur ; le tronc montre deux pans."""
    r = np.random.RandomState(int(abs(x) * 10) * 7919 + int(abs(y) * 10)); s = -1 if x > 0 else 1; haut = min(17.0, max(9.0, haut)); bas = 2.6 + 0.8 * r.rand(); h = haut - bas; l = min(9.5, h * 1.05); d = 0.2 + haut / 90
    for t in (-d, d): B.Q.plan([(x, y + t, 0), (x + s * d, y, 0), (x + s * d, y, bas + 1.6), (x, y + t, bas + 1.6)], TRONC, (s, math.copysign(1, t), 0), 0.8)
    for i, (a, e) in enumerate(CARTES):
        n = (s * math.cos(a), math.sin(a), 0.0); nl = max(0.0, sum(p * q for p, q in zip(n, DE.VERS_SOLEIL))); k = (0.92 + 0.16 * r.rand()) * (1.0 if i else 0.85)
        DE.carte(B.H, r, (x + n[0] * e * l * 0.4, y + n[1] * e * l * 0.4, bas + h * (0.5 if i else 0.56)), n, (0.0, 0.0, 1.0), l * (0.8 if i else 1.0), h * (0.86 if i else 0.92), [q * k for q in (0.56 + 0.3 * nl, 0.6 + 0.3 * nl, 0.5 + 0.2 * nl)])


def planter(B):
    for a in ARBRES: arbre(B, *a)


def dresser(B):
    B.Q.suivre('abords'); sols(B); planter(B)
