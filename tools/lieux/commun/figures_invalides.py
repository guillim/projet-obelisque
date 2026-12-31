"""Statues de l'hôtel des Invalides (T787, étape 3), œuvres du XVIIe siècle et de 1833 (domaine public) : les deux figures assises du grand portail,
le cavalier de l'arc, l'homme au bicorne de la cour, le roi des niches du Dôme. Même fabrique que `figures.py` : corps MakeHuman (CC0)
posé, étoffes en pâte ; poses lues sur les photos de docs/details-invalides.md, visages du corps générique : des évocations, pas des copies.

    MPFB_DATA=<mpfb2>/src/mpfb/data python3 tools/lieux/commun/figures_invalides.py [nom…] [--planche image.png]   # écrit figures/<nom>.json"""
import math

import numpy as np

import figures as FI
from figures import APPUI, ASSIS, PENDANTS, boule, drapee, ecu, homme, jambes_drapees, melange, pan, pate, plis, point, poser, robe, roche
from figures_bourbon import perruque
from figures_quais import c_, chapelet


def _casque(O):
    """Casque à cimier, un peu fort : c'est lui qui se lit de loin."""
    p = lambda x, y, z: point(O, 'head', 0, (x, y, z)); return pate([(p(0.0, 0, 0.125), p(-0.02, 0, 0.12), 0.122, 0.122), (p(0.1, 0.05, 0.12), p(0.1, -0.05, 0.12), 0.04, 0.04), (p(-0.07, 0.03, 0.04), p(-0.07, -0.03, 0.04), 0.075, 0.075), (p(0.1, 0, 0.27), p(-0.08, 0, 0.3), 0.035, 0.045), (p(-0.08, 0, 0.3), p(-0.2, 0, 0.16), 0.045, 0.04), (p(-0.2, 0, 0.16), p(-0.22, 0, -0.02), 0.04, 0.025), (p(0.0, 0, 0.24), p(-0.1, 0, 0.22), 0.04, 0.04)], 0.015, 0.012)


def _guerrier(tenue, tete, **bras):
    """Figure casquée assise sur un rocher, une jambe avancée : cuirasse et jupe courte, ou robe longue."""
    B = dict(bras_g=(0.15, 0.55, -0.8), avant_g=(0.7, 0.25, -0.35), doigts_g=40, bras_d=(0.1, -0.75, 0.1), avant_d=(0.35, -0.1, 0.95), doigts_d=75)
    P = {**ASSIS, 'cuisse_g': (1, 0.3, 0.1), 'mollet_g': (0.25, 0.05, -1), 'cuisse_d': (0.95, -0.3, -0.12), 'mollet_d': (-0.25, -0.05, -1), 'dos': (0, -4, 0), 'tete': tete, **B, **bras}
    M, O = homme(P, 'casque'); p = lambda b, d=(0, 0, 0), f=0.0: point(O, b, f, d); h = O['thigh_l'][1][2] - 0.1
    E = [_casque(O), pate([(p('pelvis') + [0, 0, 0.04], p('spine_03'), 0.155, 0.15), (p('spine_03') + [0.02, 0.055, 0.02], p('spine_03') + [0.02, 0.055, 0.12], 0.135, 0.11), (p('spine_03') + [0.02, -0.055, 0.02], p('spine_03') + [0.02, -0.055, 0.12], 0.135, 0.11)], 0.05, 0.015)]
    E += [boule(p('upperarm_' + q) + [0, 0, 0.02], 0.105) for q in 'lr']
    if tenue == 'robe': E.append(pate(jambes_drapees(O, 0.1) + [(p('thigh_l', f=0.6), p('thigh_r', f=0.6), 0.07, 0.07), (p('calf_l', (-0.05, 0, -0.12)), p('calf_r', (-0.05, 0, -0.12)), 0.06, 0.06)], 0.06, 0.015, plis(0.015, 55, (0.05, 1, 0.18))))
    else: E += [pate([(p('thigh_' + q), p('thigh_' + q, f=0.62), 0.135, 0.125)], 0.03, 0.015, plis(0.014, 70, (0.2, 1, 0.3))) for q in 'lr'] + [pate([(p('calf_' + q, f=0.1), p('calf_' + q, f=0.9), 0.078, 0.06)], 0.02, 0.014) for q in 'lr']
    e = p('upperarm_l'); E.append(pan([e + [0.1, -0.1, 0.08], e + [-0.13, 0.02, 0.04], (e[0] - 0.22, e[1] + 0.06, h + 0.1), (-0.32, e[1] + 0.1, 0.1)], 0.34))
    # le rocher, et sa plinthe
    E.append(pate([((-0.12, -0.18, 0.12), (-0.12, 0.18, 0.12), 0.27, 0.27), ((-0.14, -0.16, h - 0.2), (-0.14, 0.16, h - 0.2), 0.2, 0.2), ((-0.2, 0, 0.0), (0.42, 0, 0.0), 0.12, 0.1), ((0.0, -0.3, 0.0), (0.42, -0.25, 0.0), 0.09, 0.09), ((0.0, 0.3, 0.0), (0.45, 0.28, 0.0), 0.09, 0.09)], 0.07, 0.03, roche(0.02)))
    return melange(M, *E), O


def mars():
    """À gauche de la porte : la main droite sur le glaive, le bouclier dressé contre le genou gauche."""
    M, O = _guerrier('cuirasse', (24, 0, 0), bras_d=(0.35, -0.5, -0.75), avant_d=(0.85, 0.1, -0.2)); a = point(O, 'hand_r', 0.8)
    return melange(M, ecu(point(O, 'hand_l', 0.6) + [0.06, 0.1, -0.16], (0.75, 0.75, 0.15), 0.36), chapelet([a + [0, 0, 0.16], a + [0.1, 0.03, -0.62]], (0.028, 0.03), 0.02, 0.014), chapelet([a + [0, -0.11, 0.05], a + [0, 0.11, 0.05]], (0.024, 0.024), 0.02, 0.014))


def minerve():
    """À droite : robe longue, la lance dans la main levée, l'écu ovale au côté."""
    M, O = _guerrier('robe', (-22, 0, 0), bras_d=(0.2, -0.7, 0.25), avant_d=(0.4, -0.1, 0.9)); a = point(O, 'hand_r', 0.7)
    return melange(M, ecu(point(O, 'hand_l', 0.6) + [0.02, 0.12, -0.14], (0.55, 0.9, 0.1), 0.38), chapelet([(a[0] + 0.05, a[1], 0.05), a, (a[0] - 0.05, a[1], a[2] + 0.55)], (0.03, 0.03, 0.028), 0.01, 0.014), chapelet([(a[0] - 0.05, a[1], a[2] + 0.5), (a[0] - 0.065, a[1], a[2] + 0.7)], (0.05, 0.016), 0.01, 0.014))


def cavalier():
    """Le relief de l'arc : un cavalier à la romaine, au pas, le bras droit tendu ; le cheval lève l'antérieur droit. Aplati à 55 cm d'épaisseur."""
    c = c_; z = 1.18
    L = [(c(-0.62, 0, z), c(0.0, 0, z - 0.02), 0.27, 0.255), (c(0, 0, z - 0.02), c(0.45, 0, z + 0.08), 0.255, 0.25), (c(0.5, 0, z + 0.16), c(0.82, 0, z + 0.62), 0.215, 0.135), (c(0.82, 0, z + 0.62), c(0.9, 0, z + 0.74), 0.13, 0.115), (c(0.88, 0, z + 0.74), c(1.2, 0, z + 0.44), 0.115, 0.066), (c(0.84, 0.05, z + 0.82), c(0.83, 0.06, z + 0.95), 0.04, 0.012), (c(0.84, -0.05, z + 0.82), c(0.83, -0.06, z + 0.95), 0.04, 0.012)]
    L += [(c(0.5, 0.12, z), c(0.56, 0.13, z - 0.55), 0.13, 0.065), (c(0.56, 0.13, z - 0.55), c(0.52, 0.13, 0.1), 0.055, 0.045), (c(0.52, 0.13, 0.08), c(0.58, 0.13, 0.03), 0.06, 0.07)]
    L += [(c(0.52, -0.12, z), c(0.86, -0.13, z - 0.3), 0.13, 0.072), (c(0.86, -0.13, z - 0.3), c(0.78, -0.13, z - 0.7), 0.06, 0.045), (c(0.78, -0.13, z - 0.7), c(0.72, -0.13, z - 0.78), 0.055, 0.06)]
    for s, d in ((-1, 0.12), (1, -0.2)): L += [(c(-0.66, s * 0.12, z - 0.05), c(-0.62 + d, s * 0.14, z - 0.46), 0.2, 0.1), (c(-0.62 + d, s * 0.14, z - 0.46), c(-0.84 + d, s * 0.14, z - 0.7), 0.085, 0.055), (c(-0.84 + d, s * 0.14, z - 0.7), c(-0.8 + d, s * 0.14, 0.1), 0.05, 0.045), (c(-0.8 + d, s * 0.14, 0.08), c(-0.74 + d, s * 0.14, 0.03), 0.06, 0.07)]
    C = pate(L, 0.06, 0.022); q = pate([(c(-0.86, 0, z + 0.12), c(-1.06, 0, z - 0.02), 0.07, 0.1), (c(-1.06, 0, z - 0.02), c(-1.1, 0, z - 0.7), 0.1, 0.05)], 0.05, 0.02, plis(0.012, 60, (1, 0.6, 0.1))); cr = pate([(c(0.42, 0, z + 0.36), c(0.72, 0, z + 0.78), 0.09, 0.07)], 0.04, 0.02, plis(0.014, 60, (1, 0.2, 0.6)))
    M, O = homme(dict(dos=(0, -2, 0), tete=(-26, 0, 0), cuisse_g=(0.75, 0.5, -0.75), mollet_g=(-0.2, 0.0, -1), pied_g=(1, 0.15, -0.35), cuisse_d=(0.75, -0.5, -0.75), mollet_d=(-0.2, 0.0, -1), pied_d=(1, -0.15, -0.35), bras_d=(0.75, -0.45, 0.1), avant_d=(0.9, -0.15, 0.25), doigts_d=20, bras_g=(0.3, 0.3, -0.9), avant_g=(0.9, -0.15, 0.05), doigts_g=60), 'boucles'); p = lambda b, f=0.0, d=(0, 0, 0): point(O, b, f, d)
    H = [M, perruque(O), pate([(p('pelvis'), p('spine_03'), 0.15, 0.155), (p('spine_03'), p('spine_03') + [0, 0, 0.12], 0.16, 0.14)], 0.05, 0.016), *[pate([(p('thigh_' + s), p('thigh_' + s, 0.65), 0.13, 0.12)], 0.03, 0.016, plis(0.014, 70, (1, 0.2, 0.3))) for s in 'lr'], pan([p('upperarm_r') + [0.02, 0.05, 0.08], p('spine_03') + [-0.2, 0, 0.02], p('spine_01') + [-0.42, 0, 0], p('pelvis') + [-0.8, 0, -0.12]], 0.44)]
    V, T = melange(*H); V = V * 1.06; V[:, [0, 2]] += [-0.16, z + 0.2 - 1.06 * O['pelvis'][1][2] + 0.1]; V, T = melange(C, q, cr, (V, T)); V[:, 1] *= 0.62; return V, T


def capitaine():
    """L'homme au bicorne et à la redingote ouverte, la main gauche dans le gilet, la lunette dans la droite, des boulets aux pieds."""
    V, T, O = poser('male', dict(APPUI, tete=(0, 4, 0), bras_d=(-0.05, -0.32, -1), avant_d=(0.2, -0.12, -1), doigts_d=60, bras_g=(0.1, 0.4, -0.9), avant_g=(0.62, -0.75, 0.22), doigts_g=30)); p = lambda b, f=0.0, d=(0, 0, 0): point(O, b, f, d); L = [(p('upperarm_l'), p('upperarm_r'), 0.09, 0.09)]
    for s in 'lr': L += [(p('upperarm_' + s), p('lowerarm_' + s), 0.088, 0.072), (p('lowerarm_' + s), p('hand_' + s), 0.072, 0.058)]
    B = [pate([(p('calf_' + s, 0.05), p('calf_' + s, 0.95), 0.075, 0.062)], 0.02, 0.014) for s in 'lr']; t = p('head', 0, (0.0, 0, 0.15)); a = p('hand_r', 0.7)
    # le bicorne : porté en bataille, l'aile haute de face
    bi = pate([(t + [0.0, 0.0, 0.03], t + [0, 0, 0.09], 0.105, 0.07), (t + [0.01, 0.17, 0.0], t + [0.0, 0.0, 0.09], 0.028, 0.06), (t + [0.01, -0.17, 0.0], t + [0.0, 0.0, 0.09], 0.028, 0.06), (t + [-0.02, 0.1, 0.05], t + [-0.02, -0.1, 0.05], 0.06, 0.06)], 0.03, 0.013)
    d = p('spine_03'); revers = [pate([(d + [0.13, s * 0.075, 0.13], (0.16, s * 0.12, 0.72), 0.035, 0.05)], 0.02, 0.014) for s in (-1, 1)]
    return melange((V, T), pate(L, 0.04, 0.016, plis(0.004, 60, (0.2, 0.3, 1))), robe(V[O['tronc']], 1.44, 0.42, 0, 0, 0.012, 0.13, 9, 0.035, 12), *revers, *B, bi, pate([(p('neck_01'), p('neck_01', 0.3), 0.075, 0.075)], 0.02, 0.014), chapelet([a + [-0.02, 0, 0.1], a + [0.1, -0.02, -0.18]], (0.028, 0.036), 0.02, 0.012), boule(c_(-0.2, 0.3, 0.09), 0.09), boule(c_(-0.24, 0.12, 0.09), 0.09), boule(c_(-0.22, 0.21, 0.24), 0.09), pate([(c_(-0.3, 0, -0.02), c_(0.25, 0, -0.02), 0.06, 0.06)], 0.02, 0.02))


def roi():
    """Roi des niches du Dôme : longue robe, manteau, couronne, le sceptre dans la main droite."""
    M, O = drapee(dict(APPUI, **{**PENDANTS, 'tete': (12, 2, 0), 'bras_d': (0.3, -0.45, -0.7), 'avant_d': (0.65, -0.2, 0.6), 'doigts_d': 75, 'bras_g': (0.1, 0.35, -1), 'avant_g': (0.75, -0.5, 0.1), 'doigts_g': 40}), 'male', 'boucles', 1.42, True, 11, True)
    t = point(O, 'head', 0, (-0.01, 0, 0.17)); h = point(O, 'hand_r', 0.7); W = np.arange(8) * math.pi / 4; q = [t + [0.105 * math.cos(w), 0.09 * math.sin(w), 0] for w in W]
    return melange(M, pate([(a, b, 0.024, 0.024) for a, b in zip(q, q[1:] + q[:1])] + [(a, a + [0, 0, 0.075], 0.022, 0.014) for a in q], 0.012, 0.012), chapelet([h + [0.02, 0, -0.35], h, h + [-0.02, 0, 0.42]], (0.02, 0.022, 0.03), 0.01, 0.012))


# nom : (fabrique, hauteur en mètres, comptes de triangles des deux niveaux)
STATUES = {'invalides-mars': (mars, 3.0, (1900, 300)), 'invalides-minerve': (minerve, 3.9, (1900, 300)), 'invalides-cavalier': (cavalier, 5.4, (1150, 420)), 'invalides-capitaine': (capitaine, 3.7, (850, 460)), 'invalides-roi': (roi, 3.0, (700, 300))}

if __name__ == '__main__':
    import sys
    from multiprocessing import Pool
    a = sys.argv[1:]; sortie = a[a.index('--planche') + 1] if '--planche' in a else None; noms = [n for n in a if n in STATUES] or list(STATUES); FI.STATUES = STATUES
    if '--voir' not in a:
        with Pool(3) as p: p.map(FI.fabriquer, noms, 1)
    if sortie: FI.planche(noms, sortie, caps=(20, 90), haut=330, niveau=1 if '--loin' in a else 0)
