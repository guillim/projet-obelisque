"""T825, `style.fleuve.cite` : les volumes de l'île de la Cité que `masses` ne sait pas dire (docs/lieux/fiche.md, « Fleuve ») : la Sainte-Chapelle, les piliers et le perron de la cour du Mai. Tout va dans le relief du lieu (`vcFlat`), sauf la chapelle et les piliers : un appel, sur leur planche (`sainte_chapelle.py`). Clés, en mètres du jeu :

    chapelle {pose [x, y, cap]}                     milieu du nu ouest, cap de l'axe vers le chevet
    piliers [{centre, cote, haut}]                  piliers sculptés de la grille (même fichier)
    perrons [{haut [[x, y], [x, y]], bas [[x, y], [x, y]], z, n}]   volée qui monte du sol à `z`"""
import math

import numpy as np

from repere import Repere
from sainte_chapelle import SOL, SainteChapelle
from zones_outils import SLAB_H

PIERRE, OMBRE = (222, 211, 188), (196, 184, 160)
ton = lambda c, k: tuple(min(255.0, v * k) for v in c)


class Pose(Repere):
    """Un repère qui tourne chaque face vers son dehors : le moteur ne dessine que l'endroit."""
    def plan(self, pts, c, vers=None, k=1.0):
        if vers is not None and np.cross(np.subtract(pts[1], pts[0]), np.subtract(pts[2], pts[0])) @ np.array(vers, float) < 0: pts = pts[::-1]
        super().plan(pts, c, vers, k)


class Cite:
    def __init__(self, FL):
        self.FL, self.V, self.SC = FL, FL.B.V, SainteChapelle(FL); a, b = FL.l((0, 0)), FL.l((1, 0)); self.a = math.atan2(b[1] - a[1], b[0] - a[0])

    def repere(self, pose): return Pose(self.V, *self.FL.l(pose[:2]), self.a + math.radians(pose[2]))

    def dessiner(self, g):
        if 'chapelle' in g: self.chapelle(self.repere(g['chapelle']['pose']))
        for p in g.get('piliers', []): self.SC.pilier(p)
        for p in g.get('perrons', []): self.perron(p)

    @staticmethod
    def pan(R, a, b, d, z0, z1, c):
        """Mur de `a` à `b`, le dehors à droite, avancé de `d`."""
        l = math.dist(a, b); n = ((b[1] - a[1]) / l, (a[0] - b[0]) / l); R.plan([(a[0] + n[0] * d, a[1] + n[1] * d, z0), (b[0] + n[0] * d, b[1] + n[1] * d, z0), (b[0] + n[0] * d, b[1] + n[1] * d, z1), (a[0] + n[0] * d, a[1] + n[1] * d, z1)], c, (*n, 0))

    # --------------------------------------------------------------- Sainte-Chapelle : 36 m sur 17 avec ses contreforts, faîte 42,5, flèche 75,75
    def chapelle(self, R):
        """Le bas, que rien ne laisse voir, en murs nus ; au-dessus, le relief peint de `sainte_chapelle.py`."""
        self.SC.chapelle(R); C = self.SC.C
        for a, b in zip(C, C[1:] + C[:1]): self.pan(R, a, b, 0, 0, SOL, PIERRE)
        self.FL.B.ombre_poly([R.p(*q) for q in ((-5, -8), (30, -8), (35, 0), (30, 8), (-5, 8))], 36.0)

    def perron(self, g):
        l, M = self.FL.l, Pose(self.V, 0.0, 0.0, 0.0); (a, b), (c, d) = [[l(p) for p in g[k]] for k in ('haut', 'bas')]; n, z = g['n'], g['z']; f = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t); w = (c[0] - a[0], c[1] - a[1], 0)
        for i in range(n):
            h, g_ = SLAB_H + (z - SLAB_H) * (i + 1) / n, (z - SLAB_H) / n; p, q, r, s = f(c, a, i / n), f(d, b, i / n), f(d, b, (i + 1) / n), f(c, a, (i + 1) / n)
            M.plan([(*p, h), (*q, h), (*r, h), (*s, h)], ton(PIERRE, 0.98), (0, 0, 1)); M.plan([(*p, h - g_), (*q, h - g_), (*q, h), (*p, h)], ton(OMBRE, 0.92), w)
        for p, q, s in ((a, c, 1), (b, d, -1)): M.plan([(*q, 0), (*p, 0), (*p, z)], OMBRE, ((c[0] - d[0]) * s, (c[1] - d[1]) * s, 0))
