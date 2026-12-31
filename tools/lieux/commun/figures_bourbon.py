"""Les six statues du portique du palais Bourbon (T783) : Thémis et Athéna debout en haut des joues du perron, d'Aguesseau, Colbert, L'Hospital et
Sully assis sur les socles du quai (œuvres d'avant 1812, domaine public). Même fabrique que `figures.py` : corps MakeHuman (CC0) posé, étoffes en
pâte. Poses d'après les descriptions (docs/details-bourbon.md) ; les visages sont ceux du corps générique : des évocations, pas des copies.

    MPFB_DATA=<mpfb2>/src/mpfb/data python3 tools/lieux/commun/figures_bourbon.py [nom…] [--planche image.png]   # écrit figures/<nom>.json"""
import json, math, os

import numpy as np

import figures as FI
import scans
from figures import APPUI, ASSIS, PENDANTS, boule, drapee, homme, jambes_drapees, melange, pan, pate, plis, point
from figures_quais import c_, chapelet, taille


BOITES = []                                                                       # trône et tables de la figure en cours : des pavés, versés dans le fichier à part, sans rien coûter à la réduction


def themis():
    """La balance pend de la main gauche tendue ; la droite, basse, tient les tables de la loi."""
    M, O = drapee(dict(APPUI, **{**PENDANTS, 'bras_g': (0.45, 0.75, -0.25), 'avant_g': (0.75, 0.35, 0.55), 'doigts_g': 70, 'bras_d': (0.05, -0.4, -1), 'avant_d': (0.45, -0.2, -0.75), 'doigts_d': 50}), coiffe='tresses', graine=4)
    a = point(O, 'hand_l', 0.75); y, z = a[1], a[2] - 0.05; fil = lambda x, v, u, w, r=0.012: (x - r, v - r, x + r, v + r, u, w)
    B = [(a[0] - 0.014, y - 0.25, a[0] + 0.014, y + 0.25, z - 0.014, z + 0.014), fil(a[0], y, z - 0.05, z + 0.1)] + [q for s in (-1, 1) for q in (fil(a[0], y + 0.24 * s, z - 0.32, z, 0.008), (a[0] - 0.08, y + 0.24 * s - 0.08, a[0] + 0.08, y + 0.24 * s + 0.08, z - 0.35, z - 0.32))]
    d = point(O, 'hand_r', 0.6); BOITES[:] = [(d[0] - 0.05, d[1] - 0.2, d[0] + 0.03, d[1] + 0.1, d[2] - 0.42, d[2] + 0.02), (d[0] - 0.12, d[1] - 0.24, d[0] + 0.1, d[1] + 0.14, 0, d[2] - 0.42), *B]; return M


def athena():
    """Casquée, la lance dans la main droite levée, la gauche ramenée sur le manteau ; un serpent lové au pied."""
    M, O = drapee(dict(APPUI, **{**PENDANTS, 'bras_d': (0.15, -0.75, 0.05), 'avant_d': (0.3, -0.1, 0.95), 'doigts_d': 75, 'bras_g': (0.1, 0.3, -1), 'avant_g': (0.75, -0.55, 0.35), 'doigts_g': 35}), coiffe='casque', graine=8)
    a = point(O, 'hand_r', 0.7); q = point(O, 'foot_r'); r = 0.016; BOITES[:] = [(a[0] - r, a[1] - r, a[0] + r, a[1] + r, 0, 2.05), (a[0] - 0.035, a[1] - 0.012, a[0] + 0.035, a[1] + 0.012, 2.05, 2.2)]; s = [(q[0] + 0.05 + 0.13 * math.cos(t), q[1] - 0.24 + 0.13 * math.sin(t), 0.05 + 0.035 * t) for t in np.linspace(0, 9, 14)] + [(q[0] + 0.22, q[1] - 0.24, 0.52)]
    return melange(M, chapelet(s, [0.045] * 14 + [0.03], 0.02, 0.016))


def perruque(O, bas=-0.16):
    """Longue perruque à boucles, en deux masses sur les épaules."""
    p = lambda *d: point(O, 'head', 0, d); L = [(p(-0.02, 0.02, 0.14), p(-0.02, -0.02, 0.14), 0.092, 0.092)] + [(p(-0.035, s * 0.07, 0.1), p(0.02, s * 0.105, bas), 0.062, 0.055) for s in (-1, 1)] + [(p(-0.09, 0, 0.09), p(-0.12, 0, bas), 0.07, 0.07)]
    return pate(L, 0.03, 0.011, lambda X: 0.009 * np.sin(X[..., 2] * 120 + 9 * X[..., 1]))


def longue_barbe(O):
    p = lambda *d: point(O, 'head', 0, d); return pate([(p(0.085, 0.035, 0.03), p(0.085, -0.035, 0.03), 0.036, 0.036), (p(0.09, 0, 0.01), p(0.12, 0, -0.2), 0.058, 0.02)], 0.025, 0.01, lambda X: 0.006 * np.sin(X[..., 1] * 170 + 2 * np.sin(X[..., 2] * 50)))


def assis(tenue='robe', coiffe='boucles', tete=(0, 0, 0), attribut=None, barbu=False, **bras):
    """Homme de pierre assis de face, un pied avancé. `tenue` : `robe` de magistrat jusqu'aux pieds, ou `habit` court, culotte et cape."""
    B = dict(bras_g=(0.2, 0.42, -0.9), avant_g=(0.9, -0.15, -0.05), doigts_g=35, bras_d=(0.2, -0.42, -0.9), avant_d=(0.9, 0.1, 0.0), doigts_d=35)
    M, O = homme({**ASSIS, 'cuisse_g': (1, 0.24, 0.06), 'cuisse_d': (1, -0.2, -0.02), 'mollet_g': (0.16, 0.02, -1), 'mollet_d': (-0.12, -0.02, -1), 'tete': tete, 'dos': (0, -2, 0), **B, **bras}, coiffe, barbu)
    p = lambda b, d=(0, 0, 0), f=0.0: point(O, b, f, d); h = O['thigh_l'][1][2] - 0.1; large = 0.02 if tenue == 'robe' else 0.0; E = []
    E.append(pate([(p('pelvis') + [0.0, 0, 0.02], p('spine_03'), 0.165, 0.15), (p('spine_03') + [0, 0.05, 0.03], p('spine_03') + [0.0, 0.05, 0.14], 0.14, 0.11), (p('spine_03') + [0, -0.05, 0.03], p('spine_03') + [0.0, -0.05, 0.14], 0.14, 0.11)], 0.06, 0.014, plis(0.007, 80, (0.25, 1, 0.4))))
    for q in 'lr': E.append(pate([(p('upperarm_' + q), p('lowerarm_' + q), 0.085 + large, 0.07 + large * 1.5), (p('lowerarm_' + q), p('lowerarm_' + q, f=0.85), 0.066 + large * 1.5, 0.062 + large * 3)], 0.04, 0.014, plis(0.008, 75, (1, 0.3, 0.6))))
    if tenue == 'robe':
        E.append(pate(jambes_drapees(O, 0.1) + [(p('thigh_l', f=0.6), p('thigh_r', f=0.6), 0.07, 0.07), (p('calf_l', (-0.05, 0, -0.12)), p('calf_r', (-0.05, 0, -0.12)), 0.06, 0.06), (p('foot_l') + [-0.05, 0, 0.09], p('foot_r') + [-0.05, 0, 0.09], 0.07, 0.07)], 0.06, 0.014, plis(0.015, 55, (0.05, 1, 0.18))))
    else:
        for q in 'lr': E += [pate([(p('thigh_' + q), p('thigh_' + q, f=0.88), 0.115, 0.092)], 0.03, 0.014, plis(0.008, 70, (1, 0.2, 0.3))), pate([(p('calf_' + q, f=0.55), p('calf_' + q, f=0.9), 0.07, 0.062)], 0.02, 0.013)]
    for q, s in (('l', 1), ('r', -1)): e = p('upperarm_' + q); E.append(pan([e + [0.05, -0.03 * s, 0.07], e + [-0.13, 0.02 * s, -0.08], (e[0] - 0.18, e[1] + 0.1 * s, h + 0.05), (-0.28, e[1] + 0.12 * s, 0.12)], 0.26))
    BOITES[:] = [(-0.38, -0.4, 0.2, 0.4, 0.06, h - 0.02), (-0.44, -0.46, 0.36, 0.46, 0, 0.07), (-0.42, -0.4, -0.3, 0.4, 0.06, h + 0.46), (-0.44, -0.43, -0.28, 0.43, h + 0.46, h + 0.53)]
    return melange(M, *E, *(attribut(O, p, h) if attribut else []))


def aguesseau():
    """Robe de chancelier, longue perruque, un livre ouvert sur le genou."""
    def f(O, p, h): a = p('hand_l', f=0.5); return [perruque(O, -0.2), taille(a[0] - 0.12, a[1] - 0.18, a[0] + 0.14, a[1] + 0.12, a[2] - 0.09, a[2] - 0.03)]
    return assis('robe', 'boucles', (8, 2, 0), f, bras_d=(0.35, -0.45, -0.75), avant_d=(0.75, 0.25, 0.35))


def colbert():
    """Habit du XVIIe siècle, perruque, cape ; un rouleau de plans dans la main droite."""
    def f(O, p, h): a = p('hand_r', f=0.7); return [perruque(O), chapelet([a + [-0.2, 0.05, 0.02], a + [0.22, -0.04, 0.0]], (0.035, 0.035), 0.02, 0.013), pate([(p('spine_03') + [0.13, 0.05, 0.2], p('spine_03') + [0.15, 0.04, 0.06], 0.035, 0.045), (p('spine_03') + [0.13, -0.05, 0.2], p('spine_03') + [0.15, -0.04, 0.06], 0.035, 0.045)], 0.02, 0.013)]
    return assis('habit', 'boucles', (-10, 0, 0), f)


def lhospital():
    """Robe longue, bonnet, grande barbe ; une liasse sous la main."""
    def f(O, p, h): t = p('head', (0, 0, 0.17)); a = p('hand_r', f=0.5); return [longue_barbe(O), pate([(t + [0.02, 0, 0], t + [-0.05, 0, 0.02], 0.09, 0.095)], 0.02, 0.014), taille(a[0] - 0.14, a[1] - 0.1, a[0] + 0.12, a[1] + 0.1, a[2] - 0.12, a[2] - 0.03)]
    return assis('robe', 'boucles', (4, 6, 0), f, avant_g=(0.7, -0.45, 0.45))


def sully():
    """Pourpoint, fraise, barbe carrée, l'épée au côté gauche, la main droite sur la cuisse."""
    def f(O, p, h):
        c = p('neck_01') + [0.01, 0, 0.05]; n = 14; r = [(c + [0.115 * math.cos(t), 0.12 * math.sin(t), 0.0], c + [0.12 * math.cos(t), 0.125 * math.sin(t), 0.02], 0.034, 0.034) for t in np.linspace(0, 2 * math.pi, n + 1)[:-1]]
        e = c_(0.0, 0.42, h + 0.2); return [pate(r, 0.02, 0.014), chapelet([e, (-0.42, 0.52, 0.18)], (0.025, 0.02), 0.02, 0.013), chapelet([e + [0.03, -0.09, 0], e + [0.03, 0.09, 0]], (0.018, 0.018), 0.02, 0.012), boule(e + [0.12, -0.02, 0.05], 0.035)]
    return assis('habit', 'boucles', (12, 0, 0), f, barbu=True, bras_g=(0.1, 0.5, -0.8), avant_g=(0.75, 0.05, -0.25))


def fabriquer(nom):
    """Comme `figures.fabriquer`, moins ce que le trône cache ; ses pavés vont dans la clé `boites`, en mètres, au repère de la statue."""
    print(nom, flush=True); f, haut, niveaux = BOURBON[nom]; V, T = f(); V[:, 2] = np.maximum(V[:, 2], 0); V, T = scans.grille(*scans.nettoyer(V, T), 40000); C = V[T].mean(1); N = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    vu = scans.occlusion(C, N, scans.semer(V, T, 160000)[0]) > 0.012
    for x0, y0, x1, y1, z0, z1 in BOITES: vu &= ~np.all((C > [x0, y0, z0]) & (C < [x1, y1, z1]), axis=1)
    if nom.split('-')[1] not in ('themis', 'athena'): vu &= ~((C[:, 0] < -0.2) & (C[:, 2] < BOITES[2][5]) & (np.abs(C[:, 1]) < 0.4))
    V, T = scans.nettoyer(V, T[vu]); k = haut / np.ptp(V[:, 2]); o = np.array([0.0, 0.0, V[:, 2].min()]); scans.ranger(nom, (V - o) * k, T, dict(soin=(0.72, 4), niveaux=niveaux), scans.MODELEES)
    p = os.path.join(scans.MODELEES, nom + '.json'); d = json.load(open(p)); d['boites'] = [[round(float(q) * k, 3) for q in b] for b in BOITES]; json.dump(d, open(p, 'w'), separators=(',', ':'))


DEBOUT, ASSISE = (820, 170), (1100, 190)
BOURBON = {'bourbon-themis': (themis, 3.1, DEBOUT), 'bourbon-athena': (athena, 3.1, DEBOUT), 'bourbon-aguesseau': (aguesseau, 2.7, ASSISE), 'bourbon-colbert': (colbert, 2.7, ASSISE), 'bourbon-lhospital': (lhospital, 2.7, ASSISE), 'bourbon-sully': (sully, 2.7, ASSISE)}

if __name__ == '__main__':
    import sys
    from multiprocessing import Pool
    a = sys.argv[1:]; sortie = a[a.index('--planche') + 1] if '--planche' in a else None; noms = [n for n in a if n in BOURBON] or list(BOURBON)
    if '--voir' not in a:
        with Pool(3) as p: p.map(fabriquer, noms, 1)
    if sortie: FI.planche(noms, sortie, caps=(25,), haut=420)
