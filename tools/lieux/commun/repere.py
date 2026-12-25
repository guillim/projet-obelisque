"""Petite géométrie du plan et repère local (T363) : ce que toutes les pièces de la bibliothèque partagent."""
import math

import numpy as np

from zones_outils import Relief


def net(pts):
    """Sommets sans doublon consécutif ni fermeture répétée."""
    r = []
    for p in pts:
        if not r or math.dist(p, r[-1]) > 0.05: r.append((float(p[0]), float(p[1])))
    if len(r) > 1 and math.dist(r[0], r[-1]) < 0.05: r.pop()
    return r


def aire_s(p): return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2


def dedans(p, x, y):
    r = False
    for i in range(len(p)):
        (xa, ya), (xb, yb) = p[i], p[(i + 1) % len(p)]
        if (ya > y) != (yb > y) and x < xa + (y - ya) * (xb - xa) / (yb - ya): r = not r
    return r


def oreilles(p):
    """Triangulation d'un polygone simple (indices), par oreilles."""
    idx = list(range(len(p)))
    if aire_s(p) < 0: idx.reverse()
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    tris, garde = [], 0
    while len(idx) > 3 and garde < 4000:
        garde += 1; fait = False
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]; A, B, C = p[a], p[b], p[c]
            if cr(A, B, C) <= 1e-9: continue
            if any(cr(A, B, p[q]) > -1e-9 and cr(B, C, p[q]) > -1e-9 and cr(C, A, p[q]) > -1e-9 for q in idx if q not in (a, b, c)): continue
            tris.append((a, b, c)); idx.pop(i); fait = True; break
        if not fait: idx.pop(0)
    if len(idx) == 3: tris.append(tuple(idx))
    return tris


def dist_seg(p, a, b):
    """Distance du point `p` au segment [a, b]."""
    L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2))
    return math.dist(p, (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))


def bandes(p, pas, x0, x1):
    """Le polygone en bandes [xm, ya, yb] de largeur `pas` (coupe au milieu de chaque bande)."""
    r = []
    for xm in np.arange(x0 + pas / 2, x1, pas):
        ys = sorted(ya + (xm - xa) * (yb - ya) / (xb - xa) for (xa, ya), (xb, yb) in zip(p, p[1:] + p[:1]) if (xa > xm) != (xb > xm))
        r += [(float(xm), a, b) for a, b in zip(ys[0::2], ys[1::2]) if b - a > 0.3]
    return r


class Repere(Relief):
    """Repère local posé en (x, y) et tourné de `rot` : on y dessine comme dans un `Relief` droit (plan, bloc, prisme), les faces vont
    dans `cible`, tournées ; ombre portée et renvoi y sont donc calculés à la vraie place. Sert à poser n'importe quelle pièce droite de
    la bibliothèque le long d'une rue en biais. `solide(...)` pose le solide tourné par `poser(x, y, hw, hh, tag, z, ca, sa)`."""
    def __init__(self, cible, x, y, rot, poser=None):
        self.cible, self.x, self.y, self.rot, self.c, self.s, self.poser = cible, x, y, rot, math.cos(rot), math.sin(rot), poser

    def p(self, x, y): return self.x + x * self.c - y * self.s, self.y + x * self.s + y * self.c

    def v(self, x, y): return x * self.c - y * self.s, x * self.s + y * self.c

    def n(self): return self.cible.n()

    @property
    def a(self): return self.cible.a

    def plan(self, pts, c, vers=None, k=1.0):
        self.cible.plan([(*self.p(q[0], q[1]), q[2]) for q in pts], c, None if vers is None else (*self.v(vers[0], vers[1]), vers[2]), k)

    def solide(self, x, y, hw, hh, tag, z):
        a, b = self.p(x, y)
        if abs(self.s) < 1e-3: self.poser(a, b, hw, hh, tag, z)
        elif abs(self.c) < 1e-3: self.poser(a, b, hh, hw, tag, z)
        else: self.poser(a, b, hw, hh, tag, z, self.c, self.s)
