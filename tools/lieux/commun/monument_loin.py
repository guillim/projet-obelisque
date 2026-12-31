"""T826, `style.monuments_loin` : un monument du voisin, vu d'ici, tiré de ses propres maillages (même forme, même place, même taille) et versé dans les
volumes de la vue du voisin, sans appel de plus.

{ `nom` : le voisin ; `pre` : la vue (`loin-<enfant>`) ; `modeles` [[modèle, lot de copies]] ; `mailles` : maillages posés, lus dans la même boîte ;
`zone` [x0, y0, x1, y1] ; `yeux` [[x, y, cap]] ; `pixels` : ce qu'un triangle doit couvrir ; `plat` { maillage : couleur } pour ceux qui n'en portent pas }"""
import math

import numpy as np

import voisin as V
import vue_lointaine as VL
from zones_outils import Maille, lin


def _jeu(p): return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)


def poser(q, mailles):
    P = V.Paquet(q['nom']); N, C, T = [], [], []; x0, y0, x1, y1 = q['zone']
    lots = [(n, P.lire(*next(i for i in P.doc['inst'] if i['nom'] == lot)['poses'], '<f4', 0).reshape(-1, 5).astype(float)) for n, lot in q['modeles']] + [(n, [None]) for n in q['mailles']]
    for n, poses in lots:
        A, idx = P.maille(n); idx = idx.reshape(-1, 3)
        for pose in poses:
            p, w = A['position'].astype(float), A['normal'].astype(float)
            if pose is not None: a, z, b, rot, e = pose; c, s = math.cos(rot), math.sin(rot); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); p, w = p @ R * e + (a, z, b), w @ R
            t = _jeu(p)[idx]; m = t.mean(1); g = idx[(m[:, 0] > x0) & (m[:, 0] < x1) & (m[:, 1] > y0) & (m[:, 1] < y1)]
            T.append(p[g]); N.append(w[g]); C.append(np.tile(np.array(lin(q['plat'][n])), (len(g), 3, 1)) if n in q.get('plat', {}) else A['color'][:, :3][g])
    T, N, C = np.concatenate(T), np.concatenate(N), np.concatenate(C)
    vus = VL.vus(_jeu(T.reshape(-1, 3)).reshape(-1, 3, 3), [(*o, q['pixels']) for o in q['yeux']]) >= 1
    S, inv = np.unique(np.concatenate([T, N, C], 2)[vus].reshape(-1, 9).round(4), axis=0, return_inverse=True); m = Maille({'position': 3, 'normal': 3, 'color': 3})
    m.a = {k: S[:, i:i + 3].reshape(-1).tolist() for k, i in (('position', 0), ('normal', 3), ('color', 6))}; m.idx = [int(i) for i in inv.reshape(-1)]
    V.joindre(next(e for e in mailles if e['nom'] == q['pre'] + '-volumes')['m'], m, False); print('monument au loin, %s : %d triangles' % (q['nom'], m.tri()))
