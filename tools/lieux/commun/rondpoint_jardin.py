"""T630 : les jardins du Rond-Point. Plates-bandes de fleurs près des bassins (bordure de pierre, terre, coussin de feuillage,
fleurs en cartes découpées basses lues dans l'atlas des houppiers : ni appel de dessin ni texture de plus) et bordure nette au
bord des pelouses, que la texture du sol (un texel de 0,25 à 0,4 m) rendait floues. Tout est posé sur le sol des dalles (`SLAB_H`)."""
import math
import random

import zones_royale_platanes as PL
from jardin import TERRE
from repere import aire_s, oreilles
from zones_outils import VERS_SOLEIL, lin

BORDURE, COUSSIN, BLANC, ROUGE, ROSE = (196, 190, 176), (50, 78, 40), (240, 236, 226), (198, 36, 48), (228, 104, 138)
PROFIL = ((0.15, 0.10), (0.7, 0.42), (1.2, 0.56))                                 # le talus de fleurs : (retrait depuis la bordure, hauteur)
DEMI, CARTE = 1.3, 2.6                                                           # demi-largeur d'une plate-bande ; longueur d'une carte (les quatre gerbes de l'atlas)


def retrait(P, d):
    """Le polygone (sens direct) rentré de `d` m, sommet par sommet, l'onglet borné."""
    R = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; l1, l2 = math.dist(a, b), math.dist(b, c)
        n1, n2 = (-(b[1] - a[1]) / l1, (b[0] - a[0]) / l1), (-(c[1] - b[1]) / l2, (c[0] - b[0]) / l2); k = d / max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1])
        R.append((b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k))
    return R


def emprise(g):
    """La plate-bande dans un massif du relevé : son contour rentré jusqu'à `DEMI` m de demi-largeur (le reste est de la pelouse)."""
    P = g if aire_s(g) > 0 else g[::-1]; P = [p for i, p in enumerate(P) if math.dist(p, P[i - 1]) > 0.3]
    return retrait(P, max(0.25, 1.1 * abs(aire_s(P)) / sum(math.dist(a, b) for a, b in zip(P, P[1:] + P[:1])) - DEMI))


def carte(H, P, long, c, r):
    """Une carte de fleurs couchée sur le talus : sa longueur lit la colonne des quatre gerbes de l'atlas des houppiers, sa hauteur
    leur largeur (des têtes de 8 cm, groupées par touffes). Lumière cuite comme celle de `Houppiers.fleur`."""
    u0, u1 = (2 * PL.CASE_U + 2.5) / PL.L_AT, (PL.L_AT - 2.5) / PL.L_AT; l = min(1.0, long / CARTE) * (PL.H_AT - 5) / PL.H_AT
    v0 = 2.5 / PL.H_AT + r.random() * ((PL.H_AT - 5) / PL.H_AT - l); v1 = v0 + l
    if r.random() < 0.5: v0, v1 = v1, v0
    a, b, d = P[0], P[1], P[3]; u, v = [b[k] - a[k] for k in range(3)], [d[k] - a[k] for k in range(3)]
    n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); e = math.sqrt(sum(q * q for q in n)) * (1 if n[2] > 0 else -1); n = tuple(q / e for q in n)
    nl = max(0.0, sum(n[k] * VERS_SOLEIL[k] for k in range(3))); m = [sum(p[k] for p in P) / 4 for k in range(3)]
    t = (0.5, 0.54, 0.57) if bool(H.o.a_l_ombre(*m)) else (0.84 + 0.3 * nl, 0.84 + 0.3 * nl, 0.8 + 0.26 * nl)
    H.face(P, n, uv=[(u0, v0), (u0, v1), (u1, v1), (u1, v0)], color=[[q * w * (0.72 if k < 2 else 1.06) for q, w in zip(lin(c), t)] for k in range(4)])


def massif(F, H, P, z0, couleur, graine):
    """Une plate-bande de contour `P` (sens direct) : bordure de pierre en chanfrein de 12 cm, terre, coussin de feuillage et deux
    rangs de fleurs en talus, blanc au bord, `couleur` au faîte. Rend le nombre de cartes."""
    n = len(P); ext = retrait(P, -0.12); r = random.Random(graine); cartes = 0
    for i in range(n): j = (i + 1) % n; F.plan([(*ext[i], z0), (*ext[j], z0), (*P[j], z0 + 0.12), (*P[i], z0 + 0.12)], BORDURE, (0, 0, 1))
    for Q, z, c in ((P, 0.1, TERRE), (retrait(P, 0.45), 0.3, COUSSIN)):
        for t in oreilles(Q): F.plan([(*Q[k], z0 + z) for k in t], c, (0, 0, 1))
    R = [retrait(P, d) for d, _ in PROFIL]
    for k, c in ((0, BLANC), (1, couleur)):
        A, B, za, zb = R[k], R[k + 1], z0 + PROFIL[k][1], z0 + PROFIL[k + 1][1]
        for i in range(n):
            j = (i + 1) % n; L = math.dist(A[i], A[j]); m = max(1, math.ceil(L / (CARTE * (1.8 if k else 1.0))))      # le rang du faîte, plus loin de l'œil : une carte par côté
            if L < 0.25: continue
            pt = lambda Q, t, z: (Q[i][0] + (Q[j][0] - Q[i][0]) * t, Q[i][1] + (Q[j][1] - Q[i][1]) * t, z)
            for e in range(m): carte(H, [pt(A, e / m, za), pt(A, (e + 1) / m, za), pt(B, (e + 1) / m, zb), pt(B, e / m, zb)], L / m, c, r); cartes += 1
    return cartes


def bordures(sol, uv, contours, garder, z):
    """Bordure nette des pelouses : sur chaque côté du contour (pelouse à gauche), une bande du sol de 1 m vers le dehors, à `z`,
    qui lit la texture du sol de 1,15 à 2,05 m du bord, là où les dalles ne sont plus mêlées d'herbe. Rend leur nombre."""
    nb = 0
    for c in contours:
        c = [p for i, p in enumerate(c) if math.dist(p, c[i - 1]) > 0.3]; A, U, V = (retrait(c, -d) for d in (1.0, 1.15, 2.05))
        for i in range(len(c)):
            j = (i + 1) % len(c)
            if garder((c[i][0] + c[j][0]) / 2, (c[i][1] + c[j][1]) / 2): sol.face([(*c[i], z), (*c[j], z), (*A[j], z), (*A[i], z)], (0, 0, 1), uv=[uv(*U[i]), uv(*U[j]), uv(*V[j]), uv(*V[i])]); nb += 1
    return nb
