"""Grands volumes d'un brouillon (T385) : emprise du relevé, noyau d'un immeuble. Les grands magasins : `grand_magasin.py` (T386) ; l'Opéra : `facade_gare.py` (T442). Ni nom ni enseigne. Champs : docs/lieux/fiche.md."""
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


def noyau(F, c, h, vu, couvert=lambda x, y, nx, ny: False):
    """Le dedans d'un immeuble ordinaire, nu, 70 cm derrière ses murs, là où aucune façade ne le cache (`couvert`)."""
    c = retrait(contour(c), 0.7)
    for a, b in zip(c, c[1:] + c[:1]):
        L = math.dist(a, b)
        if L < 0.3: continue
        n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (0.1, 0.5, 0.9)]
        if any(vu(x + n[0] * 3, y + n[1] * 3) for x, y in q) and not all(couvert(x, y, *n) for x, y in (a, *q, b)): F.plan([(*a, 0), (*b, 0), (*b, h), (*a, h)], PIERRE, (*n, 0))
