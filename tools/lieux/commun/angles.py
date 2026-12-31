"""Angles arrondis du relevé (T651, B1010). Un angle d'îlot arrondi est une suite de petits murs (moins de 2,2 m chacun) : `Plan.rangees`
n'en fait aucun front, et l'on voyait le noyau nu de l'immeuble sur toute sa hauteur, entre deux rangées. `pans_arrondis` rend à chaque
suite ses pans de façade : la suite est redressée (au plus `tol` m d'écart au contour), ses bouts sont cousus aux rangées voisines, et
chaque pan devient un front de son immeuble, comme ceux de `style.pans` écrits à la main. Clef de la fiche : `style.angles_arrondis`."""
import math

from repere import aire_s, dist_seg


def _redresser(V, tol):
    if len(V) < 3: return list(V)
    d = [dist_seg(v, V[0], V[-1]) for v in V[1:-1]]; k = max(range(len(d)), key=d.__getitem__)
    return [V[0], V[-1]] if d[k] <= tol else _redresser(V[:k + 2], tol)[:-1] + _redresser(V[k + 1:], tol)


def pans_arrondis(G, immeubles, exclus=(), voir=lambda r: True, tol=0.5, mini=1.6, maxi=9.0):
    """Ajoute à `G` ([x0, y0, x1, y1, nx, ny, genre, relief, maisons], la rue à droite) les pans des angles arrondis de chaque immeuble
    (`immeubles` : [(contour, …)]) ; un pan dans le plan d'un front court de son immeuble le prolonge. Rend ce qu'il a fait : [(rang, neuf ?)]."""
    faits = []
    for k, (c, *_) in enumerate(immeubles):
        c = [tuple(v) for i, v in enumerate(c) if math.dist(v, c[i - 1]) > 1e-6]; n = len(c)
        if k in exclus or n < 4: continue
        sg = 1.0 if aire_s(c) > 0 else -1.0
        def nu(i):
            a, b = c[i], c[(i + 1) % n]; L = math.dist(a, b)
            if L >= 2.2: return False
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); e = (sg * (b[1] - a[1]) / L, -sg * (b[0] - a[0]) / L)
            return not any(g[4] * e[0] + g[5] * e[1] > 0.85 and dist_seg(m, g[:2], g[2:4]) < 0.5 for g in G)
        N = [nu(i) for i in range(n)]
        if all(N) or not any(N): continue
        d = next(i for i in range(n) if N[i] and not N[i - 1]); j = 0
        while j < n:
            if not N[(d + j) % n]: j += 1; continue
            V = [c[(d + j) % n]]
            while j < n and N[(d + j) % n]: j += 1; V.append(c[(d + j) % n])
            bouts = [tuple(g[q:q + 2]) for g in G if g[8] for q in (0, 2)]
            for q in (0, -1):
                b = min(bouts, key=lambda b: math.dist(b, V[q]), default=None)
                if b and math.dist(b, V[q]) < 1.2: V[q] = b
            S = _redresser(V, tol)
            for u, w in zip(S, S[1:]):
                if sg < 0: u, w = w, u
                l = math.dist(u, w)
                if not mini <= l <= maxi: continue
                e = ((w[1] - u[1]) / l, (u[0] - w[0]) / l)
                if not voir((*u, *w, *e)): continue
                for i, g in enumerate(G):                                          # dans le plan d'un front court du même immeuble : il s'allonge
                    if not g[8] or any(m[2] != k for m in g[8]) or math.dist(g[:2], g[2:4]) >= 7 or g[4] * e[0] + g[5] * e[1] < 0.95: continue
                    a, b = (g[:2], w) if math.dist(g[2:4], u) < 0.3 else (u, g[2:4]) if math.dist(g[:2], w) < 0.3 else (None, None)
                    if a is None: continue
                    L = math.dist(a, b); g[:6] = [*a, *b, (b[1] - a[1]) / L, (a[0] - b[0]) / L]; g[8] = [(0.0, L, k)]; faits.append((i, False)); break
                else: G.append([*u, *w, *e, 'N', 2, [(0.0, l, k)]]); faits.append((len(G) - 1, True))
    return faits
