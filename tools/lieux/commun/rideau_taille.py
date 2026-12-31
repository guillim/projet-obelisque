"""Arbres d'alignement taillés en rideau (T682, `style.arbres_tailles` d'une fiche ; sans l'option, rien ne change).

Sur une avenue plantée de deux rangs par trottoir, les houppiers sont taillés droit : un bloc continu de feuilles d'un arbre au suivant,
des troncs nus dessous. Les arbres du relevé sont rangés d'eux-mêmes (axe principal de leurs voisins, quel que soit le cap de l'avenue) ;
entre deux arbres d'un même rang le bloc est d'un seul tenant, il s'arrête où le rang s'arrête (bouche d'une rue). Un arbre sans voisin
à 25 m garde le houppier ordinaire (`Houppiers.arbre`). Par arbre, 12 triangles pour un pas de 8 m (18 au-delà de 10,5 m) au lieu de 30 :
- deux faces par côté, décalées en profondeur l'une de l'autre et inclinées (pas un plan lisse), qui lisent une touffe de la feuille des
  platanes sur toute sa hauteur : bord déchiqueté en haut et en bas, trous de ciel ; la face à l'ombre est sombre ;
- un dessous sombre et plein ; une carte en travers à chaque fin de rang. Pas d'âme dans l'axe du rang : essayée, elle ajoutait la moitié
  de feuillage à remplir à l'écran (1,13 écran dans l'axe au lieu de 0,73 avec les boules) pour boucher des trous de ciel qu'on ne remarque pas.
Pas de dessus : la caméra du jeu ne monte pas à la cime. Même matière (`z-feuilles`), même feuille, même maillage : aucun appel de plus.
"""
import math

import numpy as np

import zones_royale_platanes as PL
from zones_outils import VERS_SOLEIL

# bas, haut : le bloc (m) ; demi : sa demi-largeur ; pas_max : au-delà, deux arbres ne sont plus du même rang ; bout : débord en fin de rang
DEFAUT = {'bas': 5.0, 'haut': 14.6, 'demi': 2.9, 'pas_max': 14.0, 'bout': 3.2}
TEXELS_M = 23.0                                                                   # texels de la feuille par mètre de rideau
CHARPENTE = 12.3                                                                  # cime du bois du modèle (`PL.CHARP`), à l'échelle 1


def rangs(pts, pas_max, voisinage=25.0, travers=2.5):
    """Pour chaque arbre, son précédent et son suivant dans le rang (-1 au bout), et le sens du rang là où il est (nul sans voisins). Le sens du rang est l'axe principal des arbres à moins de
    `voisinage` ; deux arbres se suivent s'ils se désignent l'un l'autre, à moins de `pas_max` et de `travers` de l'axe."""
    P = np.asarray(pts, float).reshape(-1, 2); n = len(P); D = np.zeros((n, 2))
    for i in range(n):
        q = P[np.hypot(*(P - P[i]).T) < voisinage]
        if len(q) < 3: continue
        D[i] = np.linalg.eigh(np.cov((q - q.mean(0)).T))[1][:, 1]
    def voisin(i, sens):
        v = P - P[i]; a = (v @ D[i]) * sens; t = np.abs(v[:, 0] * D[i][1] - v[:, 1] * D[i][0]); a[(a < 0.5) | (a > pas_max) | (t > travers)] = np.inf
        return int(a.argmin()) if np.isfinite(a.min()) else -1
    av = [voisin(i, 1) if D[i].any() else -1 for i in range(n)]; ar = [voisin(i, -1) if D[i].any() else -1 for i in range(n)]
    # le signe de l'axe est quelconque d'un arbre à l'autre : le lien vaut dès que chacun est l'avant ou l'arrière de l'autre
    lie = lambda i, j: j if j >= 0 and i in (av[j], ar[j]) else -1
    return [lie(i, j) for i, j in enumerate(ar)], [lie(i, j) for i, j in enumerate(av)], D


def _ton(H, c, n, k):
    """La lumière cuite d'une carte de feuilles (`Houppiers.carte`) de normale `n` centrée en `c` ; la face à contre-jour d'un bloc épais reste sombre."""
    nl = sum(n[i] * VERS_SOLEIL[i] for i in range(3))
    if H.o.a_l_ombre(*c): return [0.46 * k, 0.52 * k, 0.5 * k]
    t = (0.88 + 0.24 * nl, 0.9 + 0.22 * nl, 0.8 + 0.2 * nl) if nl > 0 else (0.58 - 0.1 * nl, 0.66 - 0.1 * nl, 0.45 - 0.03 * nl)
    return [q * k for q in t]


def _quad(H, r, pts, n, ton, bas, haut, plein=False):
    """Quadrilatère [bas gauche, bas droit, haut droit, haut gauche] lu dans une touffe : sur toute sa hauteur (bords déchiquetés en haut
    et en bas), ou dans son coeur plein et sombre (`plein`). Jamais les bords latéraux de la touffe : deux faces voisines se recouvrent."""
    l, h = math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2]); case = int(r.rand() * 2); uc = (case + 0.5) * PL.CASE_U + (r.rand() - 0.5) * 24
    du = min(64.0, l * TEXELS_M / 2); dv = min(0.3, h * TEXELS_M / 2 / PL.H_AT) if plein else 0.5 - 1.5 / PL.H_AT
    u0, u1, v0, v1 = (uc - du) / PL.L_AT, (uc + du) / PL.L_AT, 0.5 + dv, 0.5 - dv
    if r.rand() < 0.5: u0, u1 = u1, u0
    if r.rand() < 0.5: v0, v1 = v1, v0
    H.face(pts, n, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)], color=[[q * bas for q in ton]] * 2 + [[q * haut for q in ton]] * 2)


def tailler(H, arbres, opt, poses, voisins=()):
    """`arbres` : [(x, y, rang de l'échelle dans `poses`)], dans l'ordre du relevé ; `H` : les houppiers du lieu (`PL.Houppiers`).
    `voisins` (T686) : [(x, y)], les arbres taillés du lieu d'à côté : ils comptent dans les rangs et ne sont pas dessinés ici.
    Rend les emprises au sol des blocs [(quatre coins, bas, haut)] pour l'ombre peinte, et les arbres taillés [(x, y)]."""
    o = {**DEFAUT, **(opt if isinstance(opt, dict) else {})}; r = np.random.RandomState(682); P = [(a[0], a[1]) for a in arbres] + [(float(v[0]), float(v[1])) for v in voisins]
    prec, suiv, sens = rangs(P, o['pas_max']); w, zb = o['demi'], o['bas']; emprises, pris = [], []
    for i, (x, y, k) in enumerate(arbres):
        if prec[i] < 0 and suiv[i] < 0 and not sens[i].any(): H.arbre(x, y, poses[k - 1], poses[k]); continue   # ni rang ni voisin : houppier ordinaire
        poses[k] = round(min(poses[k], (o['haut'] - 0.9) / CHARPENTE), 3)        # le bois ne dépasse pas du bloc
        q0, q1 = (P[prec[i]] if prec[i] >= 0 else None), (P[suiv[i]] if suiv[i] >= 0 else None); g, f = q0 or (x, y), q1 or (x, y)
        L = math.dist(g, f); d = ((f[0] - g[0]) / L, (f[1] - g[1]) / L) if L > 0 else (float(sens[i][0]), float(sens[i][1]))   # seul dans son rang : un bloc court, dans le sens des voisins
        a = ((x + q0[0]) / 2, (y + q0[1]) / 2) if q0 else (x - d[0] * o['bout'], y - d[1] * o['bout'])
        b = ((x + q1[0]) / 2, (y + q1[1]) / 2) if q1 else (x + d[0] * o['bout'], y + d[1] * o['bout'])
        L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); nr = (-d[1], d[0]); zt = o['haut'] * (0.97 + 0.05 * r.rand()); alea = 0.9 + 0.2 * r.rand()
        pt = lambda t, e, z: (a[0] + d[0] * t + nr[0] * e, a[1] + d[1] * t + nr[1] * e, z)
        m = max(1, round(L / 4.2))
        for s in (1, -1):                                                         # les deux côtés : deux faces décalées, inclinées, qui se recouvrent
            N = (s * nr[0], s * nr[1], 0.0)
            for j in range(m):
                t0, t1 = L * j / m - 0.35, L * (j + 1) / m + 0.35; e0 = s * (w + r.uniform(-0.3, 0.2)); e1 = e0 + s * r.uniform(-0.3, 0.1); z0, z1 = zb - 0.3 - 0.3 * r.rand(), zt + 0.3 + 0.6 * r.rand()
                Q = [pt(t0, e0, z0), pt(t1, e0, z0), pt(t1, e1, z1), pt(t0, e1, z1)]; _quad(H, r, Q if s > 0 else [Q[1], Q[0], Q[3], Q[2]], N, _ton(H, pt((t0 + t1) / 2, e0 + s * 0.4, (z0 + z1) / 2), N, alea), 0.6, 1.08)
        e, zd = w - 0.2, zb + 0.35
        for j in range(m):                                                        # le dessous, sombre et plein, à la même finesse que les faces
            t0, t1 = L * j / m - 0.3 * (j == 0), L * (j + 1) / m + 0.3 * (j == m - 1)
            _quad(H, r, [pt(t0, -e, zd), pt(t1, -e, zd), pt(t1, e, zd), pt(t0, e, zd)], (0, 0, -1), [0.36 * alea, 0.43 * alea, 0.3 * alea], 1.0, 1.0, True)
        for bout, t in ((prec[i] < 0, 0.0), (suiv[i] < 0, L)):                    # fin de rang : une carte en travers, touffe entière (bord rond), ses deux faces
            if not bout: continue
            H.carte(pt(t, 0, (zb + zt) / 2), nr + (0.0,), (0.0, 0.0, 1.0), 2 * w + 0.6, zt - zb + 1.4, deux=True)
        emprises.append(([pt(0, -w, 0)[:2], pt(L, -w, 0)[:2], pt(L, w, 0)[:2], pt(0, w, 0)[:2]], zb, zt)); pris.append((x, y))
    return emprises, pris
