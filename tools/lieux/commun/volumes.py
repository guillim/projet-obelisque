"""Grands volumes d'un brouillon (T385) : emprise du relevé, noyau d'un immeuble et monument nu en retrait. Les grands magasins : `grand_magasin.py` (T386). Ni nom ni enseigne. Champs : docs/lieux/fiche.md."""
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


def _mur(F, a, b, z0, z1, c, baies=None):
    """Un mur, vu de dehors, avec ses rangs de baies (z0, z1) en creux : `baies` = dict(pas, larg, rangs, creux, c)."""
    L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); q = lambda s, d, z: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z)
    pan = lambda s0, s1, za, zb, d=0.0, k=c: F.plan([q(s0, d, za), q(s1, d, za), q(s1, d, zb), q(s0, d, zb)], k, (*n, 0))
    if not baies or L < baies['pas'] * 1.2: pan(0, L, z0, z1); return
    nb = int((L - 1.6) / baies['pas']); m = (L - nb * baies['pas']) / 2; e = baies['creux']; s = 0.0
    for i in range(nb):
        s0 = m + (i + 0.5) * baies['pas'] - baies['larg'] / 2; s1 = s0 + baies['larg']; pan(s, s0, z0, z1); s = s1; z = z0
        for za, zb in baies['rangs']:
            if za > z: pan(s0, s1, z, za)
            pan(s0, s1, za, zb, -e, baies['c']); z = zb
            for x, sg in ((s0, 1), (s1, -1)): F.plan([q(x, 0, za), q(x, -e, za), q(x, -e, zb), q(x, 0, zb)], c, (t[0] * sg, t[1] * sg, 0))
            F.plan([q(s0, 0, zb), q(s1, 0, zb), q(s1, -e, zb), q(s0, -e, zb)], c, (0, 0, -1))
            if za > 0.5: F.plan([q(s0, 0, za), q(s1, 0, za), q(s1, -e, za), q(s0, -e, za)], c, (0, 0, 1))
        if z < z1: pan(s0, s1, z, z1)
    pan(s, L, z0, z1)


def noyau(F, c, h, vu):
    """Le dedans d'un immeuble ordinaire, nu, 70 cm derrière ses murs."""
    c = retrait(contour(c), 0.7)
    for a, b in zip(c, c[1:] + c[:1]):
        L = math.dist(a, b)
        if L > 0.3 and any(vu(a[0] + (b[0] - a[0]) * t + (b[1] - a[1]) / L * 3, a[1] + (b[1] - a[1]) * t - (b[0] - a[0]) / L * 3) for t in (0.1, 0.5, 0.9)): _mur(F, a, b, 0, h, PIERRE)


def monument(F, c, H, vu):
    """Monument en retrait sur le contour `c`, haut de `H` : pierre, un rang de hautes baies, corniche. `vu(x, y)` : ce point du sol se voit-il du
    lieu ? Rend les pieds de murs [(x0, y0, x1, y1, nx, ny)]."""
    pieds = []; q = retrait(c, -0.7)
    for a, b, e, f in zip(c, c[1:] + c[:1], q, q[1:] + q[:1]):
        L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L)
        if not any(vu(a[0] + (b[0] - a[0]) * k + n[0] * 2, a[1] + (b[1] - a[1]) * k + n[1] * 2) for k in (0.1, 0.5, 0.9)): continue
        _mur(F, a, b, 0, H, PIERRE, dict(pas=6.0, larg=2.4, rangs=[(1.5, 6.0), (8.5, H - 4.0)], creux=0.4, c=VITRE)); _mur(F, e, f, H - 1.2, H, CLAIR); pieds.append((*a, *b, *n))
        for z, s in ((H - 1.2, -1), (H, 1)): F.plan([(*e, z), (*f, z), (*b, z), (*a, z)], CLAIR, (0, 0, s))
    return pieds
