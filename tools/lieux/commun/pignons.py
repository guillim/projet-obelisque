"""T571 : un pignon de pierre nu ne recouvre jamais une façade, ni du même lieu ni d'un voisin qu'on voit en même temps.
Deux rangées qui se touchent à angle droit ont chacune un pignon dans le plan de la façade de l'autre : de grands aplats beiges cachaient les
étages. `degager`, appelé à l'écriture de tout paquet, taille ces pignons autour de la façade ; ce qui dépasse au-dessus d'elle reste.
T960 : la vue lointaine d'une rue voisine a ses façades cuites dans le plan exact des vraies, qui la remplacent : prises pour des pignons, elles étaient
taillées et la rue fermée était trouée. `"entiere": 1` dans l'entrée `voisin` de la fiche la met à l'abri des façades de ce voisin-là (de lui seul).
Règle tenue par `client/test/t571-pignons.test.mjs` sur toutes les paires de lieux voisins."""
import json, math, os
import numpy as np
import fiches
from voisin import Paquet

PRES, AIRE, BAS = 1.0, 6.0, 8.0                                                   # écart maximal du pignon à la façade ; plus petit triangle nu pris pour un pignon, et sa hauteur


def _debout(p, idx):
    """(triangles [n, 3, 3] dans le repère du jeu, normales [n, 2], aires, debout ?)"""
    T = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)[np.asarray(idx).reshape(-1, 3)]; N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); L = np.maximum(np.linalg.norm(N, axis=1), 1e-9); return T, N[:, :2] / L[:, None], L / 2, np.abs(N[:, 2]) < 0.02 * L


def _facades(mailles, mats):
    """Triangles qui portent une façade peinte : [(triangles, normales)] ; `mailles` : [(nom, matériau, positions, indices)]."""
    tex = {m['nom']: (m.get('tex') or {}).get('map') or '' for m in mats}; r = []
    for _, mat, p, idx in mailles:
        if tex.get(mat, '').startswith('facade') and len(idx): T, n, a, d = _debout(p, idx); r.append((T[d & (a > 0.05)], n[d & (a > 0.05)]))
    return r


def voisins(nom):
    """Les lieux dessinés en même temps que `nom` : son parent, ses enfants, ceux d'un `liens`."""
    F = fiches.fiches(); c = F[nom]['catalogue']; r = {c.get('parent'), *(q['avec'] for q in c.get('liens') or [])}
    r |= {k for k, f in F.items() if f['catalogue'].get('parent') == nom or any(q['avec'] == nom for q in f['catalogue'].get('liens') or [])}
    return sorted(k for k in r if k and os.path.exists(os.path.join(fiches.SORTIE, fiches.nom_paquet(k, F[k]))))


def _rectangles(T, n, g):
    """Les façades dans le plan du pignon `g` (normale, distance) : [(u0, u1, z0, z1)], bord à bord, par colonnes d'un demi-mètre."""
    (nx, ny), d = g; m = n @ (nx, ny) > 0.9975; T = T[m]; e = d - T[:, 0, :2] @ (nx, ny); T = T[(e > -0.05) & (e < PRES + 0.05)]
    if not len(T): return []
    U = T[:, :, 1] * nx - T[:, :, 0] * ny; Z = T[:, :, 2]; a, b = U.min(1), U.max(1); bords = np.unique(np.round(np.concatenate([a, b]), 2)); r = []
    for u0, u1 in zip(bords, bords[1:]):
        k = (a < u1 - 0.005) & (b > u0 + 0.005)
        if not k.any(): continue
        z0, z1 = float(Z[k].min()), float(Z[k].max())
        if r and u0 - r[-1][1] < 0.011 and abs(r[-1][2] - z0) < 0.3 and abs(r[-1][3] - z1) < 0.05: r[-1][1] = u1
        else: r.append([u0, u1, z0, z1])
    return [q for q in r if q[1] - q[0] > 0.02]


def _couper(poly, k, v, garder):
    """Polygone convexe (points [u, z, *attributs]) gardé du côté `garder` (±1) de la droite « coordonnée k = v »."""
    r = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        x, y = (a[k] - v) * garder, (b[k] - v) * garder
        if x >= 0: r.append(a)
        if x * y < 0: r.append(a + (b - a) * (x / (x - y)))
    return r


def _oter(poly, R):
    """Le polygone privé des rectangles `R`, en morceaux convexes."""
    L = [poly]
    for u0, u1, z0, z1 in R:
        S = []
        for p in L:
            for k, v, g in ((0, u0, -1), (0, u1, 1), (1, z0, -1), (1, z1, 1)):
                q = _couper(p, k, v, g)
                if len(q) > 2: S.append(q)
                p = _couper(p, k, v, -g)
                if len(p) < 3: break
        L = S
    return [p for p in L if abs(sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(p, p[1:] + p[:1]))) > 0.04]


def degager(nom, mailles, mats):
    """Taille sur place les pignons nus de `mailles` (celles du paquet `nom`) ; rend les mètres carrés ôtés."""
    ici = [(e['nom'], e['mat'], np.array(e['m'].a['position'], float).reshape(-1, 3), e['m'].idx) for e in mailles if not e.get('modele')]; F = [(None, *q) for q in _facades(ici, mats)]
    r = fiches.fiches()[nom]['paquet'].get('style', {}).get('voisin') or []; entieres = {'loin-' + q['nom'] for q in ([r] if isinstance(r, dict) else r) if q.get('entiere')}
    for v in voisins(nom):
        P = Paquet(v); L = []
        for m in P.doc['mailles']:
            if not m.get('modele') and not m['nom'].startswith(('loin-', 'repli-')): A, i = P.maille(m['nom']); L.append((m['nom'], m['mat'], A['position'].astype(float), i))
        F += [('loin-' + v, *q) for q in _facades(L, P.doc['mats'])]
    if not F: return 0.0
    ote = 0.0
    for e in mailles:
        m = e['m']; f = [q for q in F if not (q[0] in entieres and e['nom'].startswith(q[0] + '-'))]
        if not f: continue
        if e.get('modele') or 'color' not in m.a or 'uv' in m.a or not m.idx: continue
        T, n = (np.concatenate([q[i] for q in f]) for i in (1, 2))
        G, N, aire, debout = _debout(np.array(m.a['position'], float).reshape(-1, 3), m.idx); garde = []; fin = (e.get('haut') or {}).get('fin'); tete = fin[0] // 3 if fin else -1      # T1283 : un mur taillé change le nombre d'indices gardés de haut
        for i, t in enumerate(np.array(m.idx).reshape(-1, 3)):
            if i == tete: fin[0] = len(garde)
            R = _rectangles(T, n, (N[i], float(G[i, 0, :2] @ N[i]))) if debout[i] and aire[i] > AIRE and G[i, :, 2].max() > BAS else []
            if not R: garde += t.tolist(); continue
            nx, ny = N[i]; P = [np.array([G[i, j, 1] * nx - G[i, j, 0] * ny, G[i, j, 2], *(x for k, w in m.attrs.items() for x in m.a[k][t[j] * w:t[j] * w + w])]) for j in range(3)]; S = _oter(P, R)
            reste = sum(abs(sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(p, p[1:] + p[:1]))) / 2 for p in S)
            if aire[i] - reste < 0.5: garde += t.tolist(); continue
            ote += aire[i] - reste
            for p in S:
                b = m.n()
                for q in p:
                    o = 2
                    for k, w in m.attrs.items(): m.a[k] += [float(x) for x in q[o:o + w]]; o += w
                garde += [x for j in range(1, len(p) - 1) for x in (b, b + j, b + j + 1)]
        m.idx = garde
        # les sommets qui ne servent plus partent
        s, inv = np.unique(np.array(garde, int), return_inverse=True)
        if len(s) < m.n(): m.a = {k: np.asarray(m.a[k], float).reshape(-1, w)[s].reshape(-1).tolist() for k, w in m.attrs.items()}; m.idx = [int(v) for v in inv.reshape(-1)]
    return ote
