"""Le quadrige de l'arc du Carrousel (T505), modelé d'après photos comme `figures.py` : quatre chevaux au pas relevé, tournés vers le Louvre, la Paix debout sur
son char, sceptre haut, et les deux Victoires dorées qui mènent l'attelage aux bouts. Le scan, pris du sol, n'avait ni dos ni dessus : des coques ouvertes, vides du
côté du jardin. Repère : x vers le Louvre, y à gauche, pieds à 0, en mètres ; le socle a 7 m en travers.

    MPFB_DATA=<mpfb2>/src/mpfb/data python3 tools/lieux/commun/quadrige.py [--planche image.png]      # écrit figures/quadrige.json"""
import math
import sys

import numpy as np

import figures as FI
from figures import APPUI, PENDANTS, drapee, melange, pate, point, tourner
from figures_quais import chapelet, taille

CHEVAUX, VICTOIRES = (-1.95, -0.8, 0.8, 1.95), 2.95                                    # travers de chaque cheval, des Victoires
c_ = lambda *q: np.array(q, float)


def cheval(s, leve):
    """Cheval de 2,5 m au front, encolure dressée et ramenée, un antérieur levé (`leve` : le côté), tête un peu tournée vers `s`."""
    L = [(c_(-0.62, 0, 1.36), c_(-0.1, 0, 1.30), 0.30, 0.27), (c_(-0.1, 0, 1.30), c_(0.52, 0, 1.40), 0.27, 0.29), (c_(0.5, 0, 1.38), c_(0.66, 0, 1.56), 0.27, 0.23),      # croupe, ventre, poitrail
         (c_(0.62, 0, 1.55), c_(0.86, 0.02 * s, 2.0), 0.235, 0.17), (c_(0.86, 0.02 * s, 2.0), c_(0.96, 0.05 * s, 2.34), 0.17, 0.125),                                       # encolure
         (c_(0.96, 0.05 * s, 2.36), c_(1.16, 0.09 * s, 2.24), 0.125, 0.115), (c_(1.16, 0.09 * s, 2.24), c_(1.34, 0.13 * s, 1.92), 0.10, 0.062)]                              # tête ramenée
    for q in (-1, 1):
        L.append((c_(0.95, 0.05 * s + 0.07 * q, 2.44), c_(0.98, 0.05 * s + 0.08 * q, 2.58), 0.035, 0.012))                                                                # oreille
        dx = 0.10 * q; L += [(c_(-0.66, 0.16 * q, 1.34), c_(-0.58 + dx, 0.18 * q, 0.92), 0.24, 0.125), (c_(-0.58 + dx, 0.18 * q, 0.92), c_(-0.86 + dx, 0.18 * q, 0.64), 0.105, 0.075), (c_(-0.86 + dx, 0.18 * q, 0.64), c_(-0.80 + dx, 0.18 * q, 0.16), 0.062, 0.05), (c_(-0.80 + dx, 0.18 * q, 0.15), c_(-0.72 + dx, 0.18 * q, 0.05), 0.055, 0.075)]
        if q == leve: L += [(c_(0.5, 0.15 * q, 1.34), c_(0.86, 0.17 * q, 1.10), 0.16, 0.10), (c_(0.86, 0.17 * q, 1.10), c_(0.92, 0.17 * q, 0.70), 0.075, 0.05), (c_(0.92, 0.17 * q, 0.70), c_(0.80, 0.17 * q, 0.58), 0.055, 0.07)]
        else: L += [(c_(0.5, 0.15 * q, 1.34), c_(0.54, 0.17 * q, 0.80), 0.16, 0.085), (c_(0.54, 0.17 * q, 0.80), c_(0.52, 0.17 * q, 0.16), 0.065, 0.05), (c_(0.52, 0.17 * q, 0.15), c_(0.60, 0.17 * q, 0.05), 0.055, 0.075)]
    crin = [(c_(1.0 - 0.36 * k / 7, 0.05 * s * (1 - k / 7), 2.50 - 0.82 * k / 7), c_(0.82 - 0.32 * k / 7, 0.05 * s, 2.44 - 0.82 * k / 7), 0.05, 0.035) for k in range(8)]      # crinière en brosse
    queue = [(c_(-0.88, 0, 1.50), c_(-1.06, 0, 1.42), 0.07, 0.10), (c_(-1.06, 0, 1.42), c_(-1.14, 0.03 * s, 0.95), 0.10, 0.09), (c_(-1.14, 0.03 * s, 0.95), c_(-1.10, 0.05 * s, 0.62), 0.09, 0.03)]
    t = np.linspace(0, 2 * math.pi, 13); u, w = c_(0.66, 0, -0.75), c_(0, 1, 0); o = c_(0.63, 0, 1.66); u /= np.linalg.norm(u)
    collier = chapelet([o + u * 0.295 * math.cos(a) + w * 0.262 * math.sin(a) for a in t], [0.045] * 13, 0.02, 0.022)
    return melange(pate(L, 0.07, 0.024), pate(crin, 0.03, 0.022), pate(queue, 0.05, 0.022), collier)


def roue(y, r=0.56):
    t = np.linspace(0, 2 * math.pi, 17); o = c_(-1.75, y, r); return melange(chapelet([o + c_(r * 0.92 * math.cos(a), 0, r * 0.92 * math.sin(a)) for a in t], [0.055] * 17, 0.02, 0.022), *[chapelet([o - d, o + d], (0.035, 0.035), 0.02, 0.018) for a in np.arange(4) * math.pi / 4 for d in (c_(0.5 * math.cos(a), 0, 0.5 * math.sin(a)),)], pate([(o - c_(0, 0.09, 0), o + c_(0, 0.09, 0), 0.1, 0.1)], 0.02, 0.02))


def char():
    """Caisse ronde ouverte vers le jardin, à rebord, timon et deux roues."""
    a = np.linspace(-1.9, 1.9, 13); C = [c_(-1.72 + 0.62 * math.cos(q), 0.66 * math.sin(q), 0) for q in a]; M = [taille(-2.35, -0.62, -1.2, 0.62, 0.52, 0.66)]
    M.append(pate([(p + c_(0, 0, z), q + c_(0, 0, z), 0.06, 0.06) for p, q in zip(C, C[1:]) for z in np.arange(0.66, 1.45, 0.085)], 0.05, 0.03)); M.append(chapelet([p + c_(0, 0, 1.5 + 0.12 * abs(math.sin(q * 0.8)) * (abs(q) > 1.2)) for p, q in zip(C, a)], [0.075] * 13, 0.03, 0.022))
    return melange(*M, chapelet([(-1.1, 0, 0.6), (-0.2, 0, 0.75), (0.75, 0, 1.15)], (0.06, 0.05, 0.045)), roue(-0.82), roue(0.82))


def paix():
    """La Paix : drapée, couronnée, le bras droit levé sur son long sceptre, l'autre sur les rênes."""
    M, O = drapee(dict(APPUI, tete=(0, 2, 0), bras_d=(0.10, -0.62, 0.78), avant_d=(0.10, -0.12, 1), doigts_d=70, bras_g=(0.3, 0.3, -0.85), avant_g=(0.95, 0.0, 0.2), doigts_g=60), 'female', 'chignon', 1.32, True, 5); h = point(O, 'hand_r', 0.8); t = point(O, 'head', 1.0)
    sceptre = melange(chapelet([h - c_(0.02, 0, 0.5), h + c_(0.02, 0, 0.26)], (0.045, 0.04), 0.02, 0.018), pate([(point(O, 'upperarm_r'), point(O, 'lowerarm_r'), 0.075, 0.062), (point(O, 'lowerarm_r'), h, 0.062, 0.05)], 0.03, 0.02), pate([(h + c_(0.02, 0, 0.26), h + c_(0.02, 0, 0.40), 0.08, 0.04)], 0.02, 0.016))
    g = point(O, 'hand_l', 0.8); R = [chapelet([g, (1.05, 0.35 * k, g[2] + 0.02)], (0.014, 0.012), 0.02, 0.014) for k in (-1, 1)]; return melange(M, sceptre, couronne(t), *R)


def couronne(t): a = np.linspace(0, 2 * math.pi, 11); return chapelet([t + c_(-0.03 + 0.10 * math.cos(q), 0.085 * math.sin(q), -0.055) for q in a], [0.024] * 11, 0.015, 0.012)


def victoire(s):
    """Victoire ailée, à gauche (`s` = 1) ou à droite de l'attelage : la main du dedans à la bride, une palme dans l'autre."""
    d, e = ('r', 'l') if s > 0 else ('l', 'r'); q = lambda v: (v[0], v[1] * s, v[2]); n = {'r': 'd', 'l': 'g'}
    M, O = drapee({**APPUI, 'tete': (-10 * s, 0, 0), 'bras_' + n[d]: q((0.45, -0.55, 0.12)), 'avant_' + n[d]: q((0.55, -0.45, 0.55)), 'bras_' + n[e]: q((0.12, 0.3, -0.92)), 'avant_' + n[e]: q((0.7, 0.15, 0.35)), 'doigts_g': 60, 'doigts_d': 60}, 'female', 'chignon', 1.32, False, 9 + s, evase=0.12)
    o = point(O, 'spine_03'); h = point(O, 'hand_' + e, 0.8); palme = pate([(h - c_(0, 0, 0.25), h + c_(-0.02, 0, 0.4), 0.02, 0.03)] + [(h + c_(-0.02, 0, 0.1 + 0.1 * k), h + c_(-0.02 + u * 0.13, 0.03 * u, 0.24 + 0.115 * k), 0.028, 0.014) for k in range(6) for u in (-1, 1)], 0.03, 0.015)
    return melange(M, couronne(point(O, 'head', 1.0)), palme, *[ailes(c_(o[0] - 0.12, o[1] + 0.05 * k, o[2] + 0.05), k) for k in (-1, 1)])


def ailes(o, s):
    """Aile repliée dans le dos : le fouet monte derrière l'épaule, les rémiges tombent jusqu'à la hanche."""
    P = [o, o + c_(-0.14, 0.16 * s, 0.20), o + c_(-0.22, 0.27 * s, 0.30)]; L = [(P[0], P[1], 0.06, 0.07), (P[1], P[2], 0.07, 0.05)]
    for i in range(6): u = i / 5; a = P[1] + (P[2] - P[1]) * u - c_(0, 0, 0.02); L.append((a, a + c_(-0.10, (0.02 + 0.05 * u) * s, -0.42 - 0.30 * u), 0.055, 0.03))
    return pate(L, 0.03, 0.02)


def quadrige():
    M = [tourner(cheval(1 if y > 0 else -1, 1 if y > 0 else -1), 0, (0.62, y, 0), 1.1) for y in CHEVAUX] + [tourner(char(), 0, (-0.15, 0, 0))]
    M += [tourner(paix(), 0, (-1.72, 0, 0.72), 1.45)] + [tourner(victoire(s), 0, (0.6, s * VICTOIRES, 0), 1.5) for s in (-1, 1)]; return melange(*M)


FI.STATUES['quadrige'] = (quadrige, 4.25, (4400, 1240))

if __name__ == '__main__':
    a = sys.argv[1:]
    if '--voir' not in a: FI.fabriquer('quadrige')
    if '--planche' in a: FI.planche(['quadrige'], a[a.index('--planche') + 1], (0, 180, 35, 215, 90), 420); FI.planche(['quadrige'], a[a.index('--planche') + 1].replace('.png', '-loin.png'), (0, 180, 35, 215, 90), 420, 1)
