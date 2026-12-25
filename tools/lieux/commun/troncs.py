"""Marronniers taillés d'un bosquet (sortis des Tuileries en T363) : tronc à trois niveaux de détail, sur le bois de la place (`bois-arbre`).
Les masses de feuilles sont dans `zones_tuileries_feuil.Feuillage.bosquet`, les solides chez l'appelant."""
import math

import numpy as np


def ecorce(p):
    """Couleur d'écorce des arbres de la place (`treeWood`, saison.ts) : pied sombre et verdi, brun-gris inégal, plus sombre en haut."""
    u = abs(math.sin(p[0] * 91.7 + p[2] * 37.3 - p[1] * 53.1) * 4375.85) % 1
    h = 0.62 + 0.38 * p[2] / 1.2 if p[2] < 1.2 else max(0.5, 1 - (p[2] - 1.2) * 0.085); c = h * (0.84 + 0.32 * u)
    # T285 : brun-gris plutôt que brun-rouge (photos : des fûts presque noirs, gris du côté éclairé) ; le sable clair les réchauffe déjà
    return [0.178 * c, 0.156 * c * (1.1 if p[2] < 0.8 else 1.0), 0.124 * c]


def relever(x, y, z):
    """T283 : normale penchée vers le sol (repère du rendu). Sous le plafond de feuilles un tronc reçoit peu de soleil et beaucoup du
    sable clair : la lumière d'ambiance de la place lui donne alors sa teinte de sol, chaude, au lieu d'une face au soleil et d'une
    silhouette noire à contre-jour. (Penchée vers le ciel, essayé : le bleu du ciel en faisait des troncs bleu marine.)"""
    x, y, z = x * 0.87, y * 0.87 - 0.5, z * 0.87; n = math.sqrt(x * x + y * y + z * z); return [x / n, y / n, z / n]


def tube(m, a, b, r0, r1, n, plat=False, alt=None):
    """Membre à normales lisses de a à b (repère de la simulation) ; `plat` : anneaux horizontaux, qui se raccordent d'un tronçon à l'autre."""
    ax = [b[i] - a[i] for i in range(3)]; L = math.sqrt(sum(q * q for q in ax)); ax = [q / L for q in ax]
    if plat or math.hypot(ax[0], ax[1]) < 1e-6: u, v = (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)
    else:
        k = math.hypot(ax[0], ax[1]); u = (ax[1] / k, -ax[0] / k, 0.0); v = (ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0])
    k = m.n()
    for c, r in ((a, r0), (b, r1)):
        for i in range(n):
            t = 2 * math.pi * i / n; e = [math.cos(t) * u[q] + math.sin(t) * v[q] for q in range(3)]; p = [c[q] + r * e[q] for q in range(3)]
            m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += relever(e[0], e[2], -e[1]); m.a['color'] += [q * alt[i % 2] for q in ecorce(p)] if alt else ecorce(p)
    for i in range(n):
        j = (i + 1) % n; m.idx += [k + i, k + j, k + n + j, k + i, k + n + j, k + n + i]


# T283 : fût penché et charpente dissymétrique (une maîtresse branche qui prolonge le fût, une seconde opposée, une basse qui part
# à 2,2 m) : tourné et grandi autrement à chaque copie, le même modèle ne se lit plus comme le même Y répété


ECORCE_TONS = (0.78, 1.26)                                                   # T285 : niveau moyen, un pan sur deux plus sombre : la clarté moyenne et le contraste adouci du tronc proche
F3 = (0.24, 0.07, 3.0)                                                        # fourche des troncs, la même aux trois niveaux
CHARP = [((0.8, 0.28, 5.9), 0.17, 2.75), ((-0.95, 0.5, 5.6), 0.12, 2.9), ((0.05, -1.15, 5.3), 0.1, 2.2)]   # bout, rayon, départ sur le fût


sur_fut = lambda z: (F3[0] * z / 3, F3[1] * z / 3, z)


def tronc(m):
    """Tronc d'un marronnier de bosquet, sur le matériau du bois de la place (écorce, effacement devant la caméra de T256, vent,
    nuit) : pied qui s'évase en contreforts inégaux, fût à sept plaques d'écorce entre des fissures plus sombres, un peu
    penché jusqu'à la fourche (3 m), trois charpentières qui entrent dans le plafond de feuilles. Niveau proche."""
    rr = np.random.RandomState(4)
    # T283, étape 3 : le fût ne s'arrête plus en col droit sous la fourche : au-dessus de 2,75 m il suit l'axe de la maîtresse
    # branche en s'amincissant jusqu'à elle (3,8 m), et les deux autres sortent de son flanc
    m0, g0 = sur_fut(CHARP[0][2]), tuple((sur_fut(CHARP[0][2])[q] + CHARP[0][0][q]) / 2 + (0.12 if q == 2 else 0.0) for q in range(3))
    def axe(z):
        if z <= m0[2]: return F3[0] * z / 3, F3[1] * z / 3
        t = (z - m0[2]) / (g0[2] - m0[2]); return m0[0] + (g0[0] - m0[0]) * t, m0[1] + (g0[1] - m0[1]) * t
    ZF = 3.8
    # T285 : l'écorce se lisait comme de la terre lisse (dix pans, un ton par sommet : la couleur fondue d'un sommet à l'autre ne donne
    # que des dégradés, et le shader du bois n'ajoute ses taches par pixel qu'à moins de 3 à 9 cm par pixel, plus près que la caméra
    # du jeu). Des plaques d'écorce entre des fissures plus sombres, dont le bord est net : plaque et fissure ne partagent aucun sommet.
    # Sept fissures, chacune d'un seul tenant du pied à la fourche : ses sommets sont partagés d'un anneau au suivant (aucun décrochement
    # horizontal : des plaques courtes décalées, essayées au paquet v13, se lisaient comme des écailles empilées, et un anneau à la
    # même hauteur sur chaque tronc est ce que l'œil attrape). Elles ondulent, vrillent un peu, sont inégalement espacées et de largeurs
    # inégales autour du fût, et leur ton se referme par endroits ; contraste adouci (la fissure avait 0,48 de la clarté de la plaque aux paquets v12 et v13 ; bornes du test : 0,55 à 0,8).
    NP = 7; RANGS = ((0.0, 0.4, 0.24), (0.16, 0.33, 0.15), (0.5, 0.282, 0.05), (1.0, 0.258, 0.0), (1.6, 0.246, 0.0), (2.3, 0.238, 0.0), (3.2, 0.2, 0.0), (ZF, 0.15, 0.0))
    NR = len(RANGS); a0 = [2 * math.pi * (k + 0.55 * (rr.rand() - 0.5)) / NP for k in range(NP)]; larg = [0.05 + 0.1 * rr.rand() for k in range(NP)]
    onde = [[0.0] * NP for q in range(NR)]
    for q in range(1, NR):
        for k in range(NP): onde[q][k] = max(-0.2, min(0.2, onde[q - 1][k] + 0.17 * (rr.rand() - 0.5)))
    ang = lambda q, k: a0[k] + 0.06 * q + onde[q][k]                                   # axe de la fissure k à l'anneau q
    demi = [[larg[k] * (0.75 + 0.5 * rr.rand()) * (1.25 if q < 2 else 1.0) for k in range(NP)] for q in range(NR)]
    t_pl = [1.02 + 0.26 * rr.rand() for k in range(NP)]; t_fi = [[(0.92 if rr.rand() < 0.22 else 0.6 + 0.16 * rr.rand()) for k in range(NP)] for q in range(NR)]
    def sommet(q, t, k, c):
        z, ray, ev = RANGS[q]; cx, cy = axe(z)[0] + 0.03 * math.sin(z * 2.1), axe(z)[1] + 0.03 * math.cos(z * 1.7); e = ray * (1 + ev * math.sin(k * 2.4 + 1)); p = (cx + e * math.cos(t), cy + e * math.sin(t), z)
        m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += relever(math.cos(t), 0.0, -math.sin(t)); m.a['color'] += [v * c for v in ecorce(p)]; return m.n() - 1
    # par anneau et par k : les deux bords de la plaque k (de la fissure k à la fissure k + 1), puis les deux bords de la fissure k + 1
    S = []
    for q in range(NR):
        S.append([])
        for k in range(NP):
            k2 = (k + 1) % NP; tour = 2 * math.pi if k2 == 0 else 0.0; g, d_ = ang(q, k) + demi[q][k], ang(q, k2) + tour - demi[q][k2]; tp = t_pl[k] * (0.94 + 0.12 * rr.rand()); tf = t_pl[k] * t_fi[q][k2]
            S[q].append((sommet(q, g, k, tp), sommet(q, d_, k, tp), sommet(q, d_, k, tf), sommet(q, ang(q, k2) + tour + demi[q][k2], k2, tf)))
    for q in range(NR - 1):
        for k in range(NP):
            A, B = S[q][k], S[q + 1][k]; m.idx += [A[0], A[1], B[1], A[0], B[1], B[0], A[2], A[3], B[3], A[2], B[3], B[2]]      # plaque, puis fissure
    for k, (b, e, z0) in enumerate(CHARP):
        o = sur_fut(z0); g = tuple((o[q] + b[q]) / 2 + (0.12 if q == 2 else 0.0) for q in range(3))
        if k == 0: o = (*axe(ZF - 0.3), ZF - 0.3); e = 0.14
        tube(m, o, g, e, e * 0.72, 5); tube(m, g, b, e * 0.72, 0.05, 5)


def tronc_moyen(m):
    tube(m, (0, 0, 0), (0.02, 0.01, 0.5), 0.36, 0.26, 6, True, ECORCE_TONS); tube(m, (0.02, 0.01, 0.5), F3, 0.26, 0.23, 6, True, ECORCE_TONS)
    for b, e, z0 in CHARP: tube(m, sur_fut(z0), b, e, 0.06, 3)


def tronc_loin(m):
    """Au-delà de 60 m : un fût à trois pans qui va jusqu'au feuillage."""
    tube(m, (0, 0, 0), (F3[0] * 1.5, F3[1] * 1.5, 4.6), 0.31, 0.2, 3, True)
