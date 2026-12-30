"""Grands volumes d'un brouillon (T385) : emprise du relevé, noyau d'un immeuble. Les grands magasins : `grand_magasin.py` (T386) ; l'Opéra : `opera.py` (T452). Ni nom ni enseigne. Champs : docs/lieux/fiche.md."""
import math

from zones_tuileries_feuil import _simplifier

PIERRE, CLAIR, OMBRE, VITRE = (206, 197, 178), (222, 214, 196), (158, 150, 134), (84, 88, 92)
ARDOISE = (92, 98, 108)


def emprise(pts):
    """Enveloppe convexe des sommets, dans le sens direct, sans ses côtés de moins de 60 cm."""
    P = sorted(set(map(tuple, pts))); cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); r = []
    for L in (P, P[::-1]):
        h = []
        for q in L:
            while len(h) > 1 and cr(h[-2], h[-1], q) <= 0: h.pop()
            h.append(q)
        r += h[:-1]
    return contour(r)


def contour(c):
    """L'emprise telle quelle, sans ses détails de moins de 60 cm."""
    k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i])); return _simplifier(c[:k + 1], 0.6)[:-1] + _simplifier(c[k:] + c[:1], 0.6)[:-1]


def retrait(c, d):
    """Le contour reculé de `d` m (onglets)."""
    r = []
    for a, b, e in zip(c[-1:] + c[:-1], c, c[1:] + c[:1]):
        u, v = [((q[1] - p[1]) / math.dist(p, q), -(q[0] - p[0]) / math.dist(p, q)) for p, q in ((a, b), (b, e))]
        k = d / max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); r.append((b[0] - (u[0] + v[0]) * k, b[1] - (u[1] + v[1]) * k))
    return r


def _coupes(a, b, h, bas):
    """T682 : le pan a → b d'un noyau, abaissé le long des fronts qui n'ont qu'un corps bas sur l'alignement (`bas` : [(début, fin, hauteur)]
    en plan, à moins de 1,5 m du pan). Sans eux : le pan entier, à sa hauteur."""
    L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); S = []; pt = lambda t: (a[0] + u[0] * t, a[1] + u[1] * t)
    for p0, p1, hb in bas:
        if not all(abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]) < 1.5 for q in (p0, p1)): continue
        s0, s1 = sorted((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1] for q in (p0, p1)); s0, s1 = max(0.0, s0), min(L, s1)
        if s1 - s0 > 0.5: S.append((s0, s1, min(h, hb)))
    if not S: return [(a, b, h)]
    R = []; s = 0.0
    for s0, s1, hb in sorted(S): R += [(s, s0, h), (s0, s1, hb)]; s = s1
    return [(pt(s0), pt(s1), k) for s0, s1, k in R + [(s, L, h)] if s1 - s0 > 0.01]


def rogner(c, x, y, ux, uy):
    """T789 : le contour `c` sans ce qui dépasse la droite passant par (x, y), côté (ux, uy) : un immeuble dont le rang s'arrête avant le bout du relevé."""
    g = lambda q: (q[0] - x) * ux + (q[1] - y) * uy; s = []
    for a, b in zip(c, c[1:] + c[:1]):
        if g(a) <= 0: s.append(a)
        if g(a) * g(b) < 0: t = g(a) / (g(a) - g(b)); s.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return s
def noyau(F, c, h, vu, couvert=lambda x, y, nx, ny: False, bas=(), mitoyen=None, pan=None):
    """Le dedans d'un immeuble ordinaire, nu, 70 cm derrière ses murs, là où aucune façade ne le cache (`couvert`).
    `mitoyen(x, y)` (T711) : la hauteur de l'immeuble qui touche ce point ; un mur mitoyen ne se voit qu'au-dessus de lui.
    `pan(a, b, z, h, n)` (T702) : le lieu dessine ce mur lui-même s'il rend vrai."""
    c = retrait(contour(c), 0.7)
    for a, b in zip(c, c[1:] + c[:1]):
        L = math.dist(a, b)
        if L < 0.3: continue
        n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (0.1, 0.5, 0.9)]
        if any(vu(x + n[0] * 3, y + n[1] * 3) for x, y in q) and not all(couvert(x, y, *n) for x, y in (a, *q, b)):
            z = min(mitoyen(x + n[0] * 1.8, y + n[1] * 1.8) for x, y in q) if mitoyen else 0.0; z = z - 1.0 if z > 1 else 0.0
            for a2, b2, k in _coupes(a, b, h, bas):
                if k > z + 1.2 and not (pan and pan(a2, b2, z, k, n)): F.plan([(*a2, z), (*b2, z), (*b2, k), (*a2, k)], PIERRE, (*n, 0))
