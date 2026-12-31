"""Sculptures des quais du Louvre (T503), œuvres du XIXe siècle (domaine public) : les quatre figures assises de Petitot au pont du Carrousel, la Flore, la France
et ses deux hommes couchés de Carpeaux au pavillon de Flore, le génie à cheval de Mercié sur les guichets, un lion de Barye à la porte des Lions. Même fabrique que
`figures.py` (corps MakeHuman CC0 posé, draperies en pâte), poses de mémoire et d'après deux vues du quai : des figures d'origine, pas des copies.

    MPFB_DATA=<mpfb2>/src/mpfb/data python3 tools/lieux/commun/figures_quais.py [nom…] [--planche image.png]   # écrit figures/<nom>.json"""
import math

import numpy as np

import figures as FI
import scans
from figures import APPUI, ASSIS, COUCHEE, bloc, boule, cheveux, femme, homme, jambes_drapees, melange, pan, pate, plis, point, poser, roche, tertre, tourner

c_ = lambda *q: np.array(q, float)


def chapelet(P, r, fondu=0.05, pas=0.018, ride=None):
    """Boudin de point en point [(x, y, z)], aux rayons `r`."""
    P = [np.asarray(p, float) for p in P]; return pate([(a, b, ra, rb) for a, b, ra, rb in zip(P, P[1:], r, r[1:])], fondu, pas, ride)


def taille(x0, y0, x1, y1, z0, z1):
    """Bloc de pierre à arêtes vives (trônes, enclume)."""
    V = np.array([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], float); T = [(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7)] + [t for i in range(4) for j in [(i + 1) % 4] for t in ((i, j, j + 4), (i, j + 4, i + 4))]
    for _ in range(3): M = [V[a] + V[b] for t in T for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))]; n = len(V); V = np.concatenate([V, np.array(M) / 2]); T = [q for i, (a, b, c) in enumerate(T) for u, v, w in [(n + 3 * i, n + 3 * i + 1, n + 3 * i + 2)] for q in ((a, u, w), (u, b, v), (w, v, c), (u, v, w))]
    return V, np.array(T)


def aile(o, s, k=1.0):
    """Aile ouverte vers `s` (1 à gauche, -1 à droite), rémiges en éventail."""
    L = [(o, o + c_(-0.18, 0.28 * s, 0.3) * k, 0.05 * k, 0.06 * k)]
    for i in range(9): u = i / 8; a = o + c_(-0.18, 0.28 * s, 0.3) * k * (0.25 + 0.75 * u); L.append((a, a + c_(-0.32 - 0.1 * u, (0.18 + 0.5 * u) * s, -0.38 + 0.85 * u) * k * (0.7 + 0.5 * u), 0.045 * k, 0.028 * k))
    return pate(L, 0.03, 0.02)


def assise(coiffe='tresses', attribut=None, tete=(0, 0, 0), **bras):
    """Grande femme drapée sur un siège, de face, un genou plus haut, manteau sur les jambes et une épaule."""
    B = dict(bras_g=(0.25, 0.42, -0.9), avant_g=(0.9, -0.1, -0.12), doigts_g=30, bras_d=(0.3, -0.34, -0.9), avant_d=(0.85, 0.2, -0.05), doigts_d=30)
    M, O = femme({**ASSIS, 'cuisse_g': (1, 0.2, 0.1), 'mollet_g': (0.02, 0.0, -1), 'tete': tete, 'dos': (0, -3, 0), **B, **bras}, coiffe); p = lambda b, d=(0, 0, 0), f=0.0: point(O, b, f, d); h = O['thigh_l'][1][2] - 0.1
    torse = pate([(p('pelvis') + [0.0, 0, 0.04], p('spine_03'), 0.15, 0.118), (p('spine_03'), p('spine_03') + [0.02, 0, 0.15], 0.122, 0.10)], 0.06, 0.013, plis(0.008, 90, (0.25, 1, 0.5)))
    # jupe : deux jambes sous l'étoffe, un pli creux entre elles, l'ourlet au-dessus des pieds
    jupe = pate(jambes_drapees(O, 0.088) + [(p('thigh_l', f=0.6), p('thigh_r', f=0.6), 0.055, 0.055), (p('calf_l', (-0.05, 0, -0.12)), p('calf_r', (-0.05, 0, -0.12)), 0.045, 0.045), (p('foot_l') + [-0.05, 0, 0.1], p('foot_r') + [-0.05, 0, 0.1], 0.06, 0.06)], 0.055, 0.013, plis(0.013, 62, (0.05, 1, 0.18)))
    e = p('upperarm_l'); manteau = pan([e + [0.06, 0.0, 0.05], e + [-0.13, 0.03, -0.08], (e[0] - 0.2, e[1] + 0.1, h + 0.05), (-0.3, e[1] + 0.12, 0.1)], 0.3)
    echarpe = pate([(e + [0.07, -0.05, 0.02], p('pelvis') + [0.17, -0.12, 0.14], 0.045, 0.06), (p('pelvis') + [0.17, -0.12, 0.14], p('pelvis') + [0.02, -0.24, 0.04], 0.06, 0.05)], 0.05, 0.016, plis(0.007, 120, (0.6, 1, 0.3)))
    trone = [taille(-0.36, -0.36, 0.2, 0.36, 0.05, h - 0.02), taille(-0.4, -0.4, 0.26, 0.4, 0, 0.06), taille(-0.4, -0.36, -0.29, 0.36, 0.05, h + 0.42), taille(-0.42, -0.39, -0.27, 0.39, h + 0.42, h + 0.49)]
    return melange(M, torse, jupe, manteau, echarpe, *trone, *(attribut(O, p, h) if attribut else []))


def abondance():
    def corne(O, p, h):
        a = p('hand_l', f=0.6); P = [a + [0.16, -0.05, -0.06], a + [0.06, 0.02, -0.02], a + [-0.08, 0.1, 0.12], a + [-0.1, 0.14, 0.36], a + [-0.02, 0.16, 0.56]]; q = P[-1]; r = np.random.RandomState(3)
        return [chapelet(P, (0.02, 0.045, 0.075, 0.11, 0.15), ride=lambda X: 0.006 * np.sin(X[..., 2] * 70)), *[boule(q + [(r.rand() - 0.5) * 0.24, (r.rand() - 0.5) * 0.24, 0.05 + 0.12 * r.rand()], 0.05 + 0.02 * r.rand()) for _ in range(12)]]
    return assise('tresses', corne, (12, 0, 0), avant_g=(0.8, 0.1, 0.35))


def industrie():
    def outils(O, p, h):
        a = p('hand_r', f=0.7); return [chapelet([a + [0, 0, -0.72], a + [0, 0, 0.24]], (0.022, 0.022)), pate([(a + [-0.13, 0, 0.27], a + [0.13, 0, 0.27], 0.06, 0.06)], 0.02, 0.014), taille(0.08, -0.54, 0.4, -0.34, 0.0, 0.3), taille(0.0, -0.56, 0.48, -0.32, 0.3, 0.42),
                                       chapelet([(0.02, 0.5, 0.0), (0.02, 0.5, 0.2), (0.02, 0.5, 0.36), (0.02, 0.5, 0.5)], (0.17, 0.18, 0.14, 0.05), ride=lambda X: 0.012 * np.sin(X[..., 2] * 90))]
    return assise('casque', outils, (-14, 2, 0), bras_d=(0.3, -0.5, -0.75), avant_d=(0.8, -0.1, 0.3), doigts_d=70)


def seine():
    def rame(O, p, h):
        a = p('hand_l', f=0.7); u = c_(-0.28, 0.1, 1) / 1.05; return [chapelet([a - u * 1.0, a + u * 0.8], (0.022, 0.024)), pate([(a + u * (0.8 + 0.09 * i) + c_(0, -0.05, 0), a + u * (0.8 + 0.09 * i) + c_(0, 0.05, 0), 0.03, 0.03) for i in range(6)], 0.05, 0.016),
                                      chapelet([(0.02, -0.52, 0.12), (0.2, -0.52, 0.16), (0.32, -0.52, 0.17), (0.36, -0.52, 0.17)], (0.13, 0.17, 0.08, 0.11)), chapelet([(0.4, -0.52, 0.15), (0.52, -0.5, 0.05), (0.62, -0.46, 0.02)], (0.07, 0.09, 0.08), ride=plis(0.014, 90))]
    return assise('tresses', rame, (16, 4, 0), bras_g=(0.3, 0.55, -0.6), avant_g=(0.6, 0.1, 0.65), doigts_g=70, avant_d=(0.55, -0.6, -0.35))


def ville_de_paris():
    def armes(O, p, h):
        t = p('head', (0, 0, 0.2)); a = p('hand_r', f=0.7); r = [(t + [0.095 * math.cos(q), 0.085 * math.sin(q), 0], t + [0.1 * math.cos(q), 0.09 * math.sin(q), 0.085], 0.026, 0.026) for q in np.linspace(0, 2 * math.pi, 9)[:-1]]
        return [pate(r + [(t + [0.05, 0, 0], t - [0.05, 0, 0], 0.075, 0.075)], 0.012, 0.012), chapelet([a + [0.02, 0, 0.1], a + [0.02, 0, -0.75]], (0.02, 0.028)), pate([(a + [0.02, -0.09, -0.02], a + [0.02, 0.09, -0.02], 0.02, 0.02)], 0.02, 0.012),
                chapelet([(-0.1, 0.55, 0.1), (0.25, 0.55, 0.12), (0.5, 0.55, 0.24), (0.56, 0.55, 0.42)], (0.12, 0.15, 0.1, 0.05), ride=plis(0.01, 60, (0.2, 0.1, 1)))]
    return assise('chignon', armes, (0, -2, 0), bras_d=(0.35, -0.42, -0.8), avant_d=(0.85, 0.0, 0.1), doigts_d=75)


def flore():
    """Flore accroupie qui rit au milieu d'une ronde d'enfants nus et de fleurs ; aplatie en haut-relief par `ecraser`."""
    M, O = femme(dict(bassin=(0, 8, 0), dos=(0, 20, 10), tete=(-10, 14, 16), cuisse_g=(0.75, 0.5, 0.25), mollet_g=(-0.3, 0.05, -1), pied_g=(1, 0.2, -0.4), cuisse_d=(0.5, -0.45, -0.75), mollet_d=(-0.85, -0.25, -0.3), pied_d=(-0.3, 0, -1), bras_g=(0.3, 0.9, 0.35), avant_g=(0.2, 0.1, 1), doigts_g=25, bras_d=(0.3, -0.8, 0.1), avant_d=(0.4, -0.35, 0.75), doigts_d=25), 'boucles')
    r = np.random.RandomState(5); E = []
    for i, a in enumerate(np.linspace(-0.35, math.pi + 0.35, 6)):
        s = 1 if math.cos(a) > 0 else -1; V, T, Q = poser('female', dict(dos=(0, -8, 14 * s), tete=(20 * s, -6, 0), cuisse_g=(0.35, 0.25, -1), mollet_g=(-0.3, 0, -1), cuisse_d=(-0.1, -0.35, -1), mollet_d=(-0.55, 0, -0.8), bras_g=(0.1, 0.9, 0.25 + 0.4 * math.sin(a)), avant_g=(0.2, 0.7, 0.4), bras_d=(0.1, -0.9, 0.25 + 0.4 * math.sin(a)), avant_d=(0.2, -0.7, 0.4)))
        E.append(tourner(melange((V * [1.45, 1.35, 0.92], T), cheveux(Q, 'boucles', 1.25)), 30 * -s, (-0.12 + 0.05 * (i % 2), 0.98 * math.cos(a), 0.32 + 0.68 * math.sin(a)), 0.5))
    fleurs = [boule((0.1 * r.rand() - 0.1, (r.rand() - 0.5) * 2.2, 0.04 + 0.14 * r.rand()), 0.05 + 0.04 * r.rand()) for _ in range(34)]
    V, T = melange(M, *E, *fleurs, pate([((-0.12, -1.0, 0.05), (-0.12, 1.0, 0.05), 0.12, 0.12)], 0.05, 0.03, roche(0.03))); return V * [0.62, 1, 1], T


def france():
    """La France impériale, assise au faîte, le flambeau levé, un aigle éployé derrière elle."""
    def flambeau(O, p, h):
        a = p('hand_r', f=0.7); return [chapelet([a - [0, 0, 0.3], a + [0, 0, 0.18]], (0.02, 0.04)), chapelet([a + [0, 0, 0.2], a + [0.03, 0, 0.34], a + [-0.02, 0, 0.5]], (0.07, 0.075, 0.015), ride=roche(0.012, 40)), aile(c_(-0.3, 0.1, h + 0.25), 1, 1.15), aile(c_(-0.3, -0.1, h + 0.25), -1, 1.15)]
    return assise('casque', flambeau, (0, -4, 0), bras_d=(0.15, -0.5, 0.85), avant_d=(0.1, -0.1, 1), doigts_d=70)


def _couche(barbu):
    P = {**COUCHEE, 'bassin': (0, -44, 0), 'cuisse_g': (0.8, 0.1, 0.6), 'mollet_g': (0.55, -0.1, -0.85), 'bras_g': (0.45, 0.35, 0.35), 'avant_g': (0.5, -0.3, 0.6)}
    M, O = homme(P, 'boucles', barbu); return melange(M, pate(jambes_drapees(O, 0.1), 0.1, 0.02, plis(0.013, 52, (0.1, 1, 0.5))), bloc(-0.75, -0.24, -0.3, 0.24, 0.34, 0.03)), O


def science(): M, O = _couche(True); return melange(M, *[boule(point(O, 'hand_l', 1.0) + [0.05, 0, 0.08], 0.13)])


def agriculture(): M, O = _couche(False); h = point(O, 'hand_l', 0.9); return melange(M, *[chapelet([h + [0, 0, -0.1], h + [0.05 * k, 0.03 * k, 0.35], h + [0.11 * k, 0.05 * k, 0.5]], (0.014, 0.02, 0.035)) for k in (-1, -0.3, 0.4, 1)])


def genie():
    """Le génie des Arts : jeune homme ailé, la torche levée, sur un cheval qui s'enlève (haut-relief de bronze)."""
    H = FI.pate(FI.cheval_corps(1.0) + [(c_(0.32, 0, 1.18), c_(0.72, 0.02, 1.62), 0.19, 0.11), (c_(0.72, 0.02, 1.62), c_(0.84, 0.03, 1.66), 0.11, 0.1), (c_(0.84, 0.03, 1.66), c_(1.08, 0.05, 1.42), 0.095, 0.055), (c_(0.4, 0, 1.44), c_(0.6, 0, 1.68), 0.07, 0.05), (c_(0.74, 0.07, 1.74), c_(0.72, 0.08, 1.84), 0.03, 0.012), (c_(0.74, -0.04, 1.74), c_(0.72, -0.05, 1.84), 0.03, 0.012)], 0.06, 0.02)
    C = (H[0] - c_(-0.75, 0, 0.6)) @ FI.tours(0, -24, 0).T + c_(-0.75, 0, 0.6); C[:, 2] -= C[:, 2].min() - 0.12; dos = C[(C[:, 0] > -0.45) & (C[:, 0] < -0.05) & (np.abs(C[:, 1]) < 0.08)][:, 2].max()
    (V, T), O = homme(dict(bassin=(0, 0, 0), dos=(0, -8, 0), tete=(0, -6, 0), cuisse_g=(0.6, 0.75, -0.45), mollet_g=(-0.35, 0.1, -1), cuisse_d=(0.6, -0.75, -0.45), mollet_d=(-0.35, -0.1, -1), pied_g=(0.8, 0.1, -0.6), pied_d=(0.8, -0.1, -0.6), bras_d=(0.3, -0.45, 0.85), avant_d=(0.3, 0.0, 1), doigts_d=75, bras_g=(0.55, 0.4, -0.5), avant_g=(0.95, -0.15, 0.1), doigts_g=70), 'boucles')
    a = point(O, 'hand_r', 0.7); G = melange((V, T), chapelet([a - [0, 0, 0.22], a + [0, 0, 0.16]], (0.02, 0.04)), chapelet([a + [0, 0, 0.18], a + [0.03, 0, 0.3], a + [-0.03, 0, 0.44]], (0.06, 0.065, 0.012)), aile(point(O, 'spine_03') + [-0.1, 0.05, 0.08], 1, 1.1), aile(point(O, 'spine_03') + [-0.1, -0.05, 0.08], -1, 1.1), pan([point(O, 'spine_03') + [-0.12, 0, 0.1], point(O, 'spine_01') + [-0.45, 0, 0.1], point(O, 'spine_01') + [-0.85, 0, 0.0]], 0.3))
    h = O['pelvis'][1][2]; return melange((C, H[1]), (G[0] + [-0.24, 0, dos + 0.04 - h], G[1]), chapelet([(-0.9, 0, 0.0), (-0.5, 0, 0.12), (0.2, 0, 0.06), (0.8, 0, 0.0)], (0.12, 0.2, 0.18, 0.1), ride=roche(0.03)))


def lion():
    """Lion assis, la crinière en mèches, la tête un peu tournée."""
    L = [(c_(-0.38, 0, 0.26), c_(0.12, 0, 0.66), 0.24, 0.23), (c_(0.12, 0, 0.66), c_(0.22, 0, 0.92), 0.25, 0.23), (c_(0.24, 0.02, 1.0), c_(0.44, 0.09, 1.03), 0.18, 0.13), (c_(0.5, 0.11, 1.0), c_(0.6, 0.15, 0.95), 0.1, 0.075)]
    for s in (-1, 1): L += [(c_(0.22, 0.13 * s, 0.7), c_(0.3, 0.15 * s, 0.36), 0.12, 0.075), (c_(0.3, 0.15 * s, 0.36), c_(0.3, 0.15 * s, 0.06), 0.07, 0.06), (c_(0.3, 0.15 * s, 0.05), c_(0.44, 0.16 * s, 0.045), 0.065, 0.055), (c_(-0.36, 0.17 * s, 0.26), c_(0.0, 0.25 * s, 0.28), 0.18, 0.12), (c_(0.0, 0.25 * s, 0.24), c_(-0.1, 0.26 * s, 0.06), 0.09, 0.06), (c_(-0.1, 0.26 * s, 0.05), c_(0.12, 0.27 * s, 0.045), 0.065, 0.055), (c_(0.3, 0.06 + 0.12 * s, 1.17), c_(0.28, 0.06 + 0.13 * s, 1.22), 0.04, 0.025)]
    r = np.random.RandomState(8); M = []
    for i in range(44): a, b = 2 * math.pi * r.rand(), r.rand(); o = c_(0.24 - 0.12 * b, 0.02 + 0.19 * math.cos(a), 0.98 + 0.2 * math.sin(a) - 0.12 * b); M.append((o, o + c_(-0.06, 0.08 * math.cos(a), -0.16 - 0.1 * r.rand() + 0.05 * math.sin(a)), 0.055, 0.02))
    return melange(pate(L, 0.05, 0.02), pate(M, 0.02, 0.018), chapelet([(-0.55, 0, 0.12), (-0.66, 0.2, 0.05), (-0.42, 0.42, 0.045), (-0.1, 0.44, 0.045), (0.0, 0.43, 0.05)], (0.06, 0.05, 0.04, 0.045, 0.07)), bloc(-0.72, -0.36, 0.58, 0.5, 0.05, 0.004))


def _nemes():
    """Némès de la sphinge, en nappe réglée : des anneaux de la tempe à l'autre par la nuque, un cran tous les 5 cm (réduits d'un bloc, ses plis fondaient)."""
    H = (0.64, 0.72, 0.80, 0.90, 1.0, 1.12, 1.215, 1.27, 1.32, 1.35, 1.362); lit = lambda z, *q: float(np.interp(z, H, q))
    def anneau(z, e):
        """Demi-anneau : bord rentré, bord, devant du pan, côté, nuque."""
        P = [(lit(z, .56, .53, .48, .45, .45, .48, .50, .47, .42, .38, .34), lit(z, .075, .075, .09, .12, .14, .15, .150, .13, .09, .05, .01)), (lit(z, .645, .61, .57, .53, .515, .525, .535, .50, .44, .39, .345), lit(z, .07, .07, .085, .125, .15, .158, .158, .135, .095, .055, .012)),
             (lit(z, .645, .625, .60, .56, .52, .50, .505, .47, .42, .375, .34), lit(z, .13, .14, .155, .185, .205, .185, .172, .15, .11, .065, .016)), (lit(z, .60, .59, .57, .52, .47, .45, .455, .43, .39, .36, .335), lit(z, .19, .205, .225, .25, .25, .215, .19, .165, .125, .072, .018)),
             (lit(z, .50, .49, .46, .41, .38, .37, .37, .36, .35, .345, .33), lit(z, .20, .215, .245, .275, .272, .235, .20, .172, .13, .075, .02)), (lit(z, .40, .36, .30, .27, .27, .26, .26, .27, .29, .31, .325), lit(z, .15, .15, .20, .24, .235, .205, .175, .15, .11, .062, .014)), (lit(z, .36, .24, .17, .16, .18, .19, .19, .21, .25, .29, .32), 0.0)]
        c = np.array([(.36, 0.0)]); P = np.array(P); d = P - c; d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]; P[1:] += d[1:] * e; f = [(P[i] + P[i + 1]) / 2 + d[i] * 0.012 for i in range(1, 6)]; L = [P[0], P[1]] + [q for i in range(5) for q in (f[i], P[i + 2])]
        return [(x, y, z) for x, y in L] + [(x, -y, z) for x, y in L[-2::-1]]
    cran = np.arange(0.64, 1.17, 0.05); Z = [(z + d, e, o) for z in cran for d, e, o in ((0.0, 0.0, 0.3), (0.008, 0.011, 0.9), (0.042, 0.009, 1.0))] + [(z, 0.0, 1.0) for z in (1.215, 1.27, 1.32, 1.35, 1.362)]
    A = [anneau(z, e) for z, e, _ in Z]; m = len(A[0]); V = np.array(A, float).reshape(-1, 3); O = np.repeat([o for _, _, o in Z], m); T = []
    for i in range(len(Z) - 1):
        for j in range(m - 1):
            if Z[i][0] < 0.735 and 7 < j < m - 9: continue                    # plus bas que l'épaule, seuls les deux pans
            a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j; T += [(a, b, c), (a, c, d)]
    # calotte au-dessus du bandeau, fermée par devant
    haut = [i for i, z in enumerate(Z) if z[0] >= 1.215]; av = [.60, .575, .50, .42, .345]; k = len(V); V = np.concatenate([V] + [np.array([(V[i * m][0] * (1 - w) + x * w, y * V[i * m][1], Z[i][0]) for y, w in ((0.55, 0.75), (0.0, 1.0), (-0.55, 0.75))]) for i, x in zip(haut, av)]); O = np.r_[O, np.ones(3 * len(haut))]
    L = [[i * m, k + 3 * n, k + 3 * n + 1, k + 3 * n + 2, i * m + m - 1] for n, i in enumerate(haut)]
    for a, b in zip(L, L[1:]):
        for j in range(4): T += [(a[j], b[j + 1], a[j + 1]), (a[j], b[j], b[j + 1])]
    return V, np.array(T), O


def _sphinge():
    """Les morceaux de la sphinge : tête (deux fois la nature, corps MakeHuman), némès, corps en pâte ; de Carrare, 1845, d'après cinq vues de la rue."""
    V, T, O = FI.poser('female', dict(APPUI, tete=(0, 4, 0))); o = O['head'][1]; k = 2.05; g = V[T].mean(1)[:, 2] > o[2] - 0.07; tete = lambda x, y, z: c_(0.42 + x * k, y * k, 0.93 + z * k); Q = (V - o) * k + c_(0.42, 0, 0.93)
    face = Q[T[g]]; m = face.mean(1); face = T[g][(m[:, 0] > 0.40) & (m[:, 2] < 1.27) & (np.abs(m[:, 1]) < 0.18)]; yeux = melange(*[boule(tete(0.083, 0.031 * s, 0.047), 0.026) for s in (-1, 1)])
    B = [tete(0.088 * math.cos(a) - 0.002, 0.081 * math.sin(a), 0.128 - 0.016 * (1 - math.cos(a))) for a in np.linspace(-1.7, 1.7, 15)]; bandeau = pate([(a + [0, 0, d], b + [0, 0, d], 0.015, 0.015) for a, b in zip(B, B[1:]) for d in (0, 0.03)], 0.012, 0.01)
    # cou, poitrine de femme, épaules qui descendent en pattes de lionne, corps couché, croupe et cuisses
    L = [((0.40, 0, 0.98), (0.40, 0, 0.72), 0.12, 0.14), ((0.40, 0.08, 0.62), (0.40, -0.08, 0.62), 0.165, 0.165), ((0.38, 0, 0.5), (0.36, 0, 0.3), 0.23, 0.24), ((0.3, 0, 0.36), (-0.2, 0, 0.27), 0.23, 0.215), ((-0.2, 0, 0.27), (-0.62, 0, 0.29), 0.215, 0.215)]
    for s in (-1, 1): L += [((0.40, 0.185 * s, 0.63), (0.37, 0.225 * s, 0.42), 0.105, 0.12), ((0.37, 0.225 * s, 0.42), (0.34, 0.245 * s, 0.2), 0.12, 0.105), ((0.30, 0.27 * s, 0.14), (0.74, 0.22 * s, 0.13), 0.095, 0.08), ((-0.62, 0.15 * s, 0.27), (-0.42, 0.22 * s, 0.24), 0.175, 0.165), ((-0.36, 0.26 * s, 0.17), (-0.24, 0.29 * s, 0.14), 0.12, 0.09)]
    M = [pate(L, 0.075, 0.018), chapelet([(-0.84, 0.05, 0.22), (-0.82, -0.2, 0.1), (-0.6, -0.36, 0.09), (-0.44, -0.4, 0.16), (-0.42, -0.37, 0.27)], (0.05, 0.042, 0.036, 0.036, 0.045), 0.03, 0.013)]
    for s in (-1, 1):
        M.append(pate([((0.48, 0.115 * s, 0.60), (0.575, 0.122 * s, 0.568), 0.115, 0.103), ((0.685, 0.13 * s, 0.566), (0.69, 0.13 * s, 0.566), 0.013, 0.013)], 0.03, 0.013))
        M.append(pate([((0.72, 0.22 * s, 0.12), (0.79, 0.22 * s, 0.105), 0.075, 0.07)] + [((0.77, (0.22 + 0.043 * i) * s, 0.115), (0.862, (0.22 + 0.046 * i) * s, 0.092), 0.036, 0.034) for i in (-1.5, -0.5, 0.5, 1.5)], 0.016, 0.011))
        M.append(pate([((-0.5, 0.33 * s, 0.1), (-0.14, 0.335 * s, 0.095), 0.055, 0.052)] + [((-0.13, (0.335 + 0.034 * i) * s, 0.1), (-0.06, (0.335 + 0.036 * i) * s, 0.082), 0.03, 0.028) for i in (-1, 0, 1)], 0.02, 0.011))
    f = lambda a, r, z: c_(0.41 + 0.17 * r * math.cos(a), 0.19 * r * math.sin(a), z - 0.08 * math.cos(a)); K = np.linspace(-1.1, 1.1, 13); collier = pate([(f(a, 1.0, 0.81), f(b, 1.0, 0.81), 0.024, 0.024) for a, b in zip(K, K[1:])] + [(f(a, 1.08, 0.77),) * 2 + (0.024, 0.024) for a in np.linspace(-0.9, 0.9, 7)], 0.012, 0.01)
    return dict(face=(Q, face), yeux=yeux, bandeau=bandeau, collier=collier, corps=melange(*M)), _nemes()


# triangles gardés de près, morceau par morceau : le visage d'abord
SPHINGE = dict(face=950, yeux=32, bandeau=90, collier=130, corps=900)


def fabriquer_sphinge():
    """Écrit figures/sphinge.json : de près, les morceaux réduits à part et le némès réglé ; de loin, l'ensemble réduit d'un coup."""
    P, (nv, nt, no) = _sphinge(); brut = melange(*P.values(), (nv, nt)); S, NS = scans.semer(*brut, 200000, scans.normales(*brut)); NS /= np.maximum(np.linalg.norm(NS, axis=1), 1e-9)[:, None]; N1 = []
    for n, (V, T) in P.items():
        V, T = scans.nettoyer(V, T); C = V[T].mean(1); N = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
        V, T = scans.nettoyer(V, T[scans.occlusion(C + N * 0.004, N, S) > 0.012])
        V, T = scans.reduire(V, T, SPHINGE[n], (0.0, 1.0)); a, o = scans.habiller(V, T, S, NS); N1.append((V, a, np.clip(o * 1.15, 0, 1), T))
    N1.append((nv, scans.normales(nv, nt), no * (0.55 + 0.45 * scans.occlusion(nv, scans.normales(nv, nt), S)), nt)); j, k = [[], [], [], []], 0
    for V, a, o, T in N1: [l.append(x) for l, x in zip(j, (V, a, o, T + k))]; k += len(V)
    pres = [np.concatenate(x) for x in j]; V, T = scans.reduire(*scans.grille(*scans.nettoyer(*brut), 14000), 700, (0.5, 4)); loin = (V, *scans.habiller(V, T, S, NS), T); scans.ecrire('sphinge', [pres, loin], len(brut[1])); print('sphinge', [len(x[3]) for x in N1], len(T))


UN = (2700, 260)
QUAIS = {'abondance': (abondance, 3.3, UN), 'industrie': (industrie, 3.3, UN), 'seine': (seine, 3.6, (900, 210)), 'ville-de-paris': (ville_de_paris, 3.4, (900, 210)), 'flore': (flore, 3.3, (2600, 420)), 'france': (france, 4.2, (1200, 260)), 'science': (science, 2.4, (900, 180)),
         'agriculture': (agriculture, 2.6, (900, 180)), 'genie': (genie, 5.4, (1800, 340)), 'lion': (lion, 1.75, (1100, 220))}

if __name__ == '__main__':
    import sys
    from multiprocessing import Pool
    FI.STATUES.update(QUAIS); a = sys.argv[1:]; sortie = a[a.index('--planche') + 1] if '--planche' in a else None; noms = [n for n in a if n in QUAIS] or ([] if 'sphinge' in a else list(QUAIS))
    if '--voir' not in a:
        if 'sphinge' in a or not a: fabriquer_sphinge()
        with Pool(3) as p: p.map(FI.fabriquer, noms, 1)
    if sortie: FI.planche(noms, sortie)
