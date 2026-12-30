"""T825, `style.fleuve.cite` : les volumes de l'île de la Cité que `masses` ne sait pas dire (docs/lieux/fiche.md, « Fleuve ») : la Sainte-Chapelle, les piliers et le perron de la cour du Mai, Notre-Dame en silhouette. Tout va dans le relief du lieu (`vcFlat`), sauf la chapelle et les piliers : un appel, sur leur planche (`sainte_chapelle.py`). Clés, en mètres du jeu :

    chapelle {pose [x, y, cap]}                     milieu du nu ouest, cap de l'axe vers le chevet
    piliers [{centre, cote, haut}]                  piliers sculptés de la grille (même fichier)
    perrons [{haut [[x, y], [x, y]], bas [[x, y], [x, y]], z, n}]   volée qui monte du sol à `z`
    notredame {pose [x, y, cap]}                    même repère que `cathedrale.py` ; à voir de loin seulement"""
import math

import numpy as np

from repere import Repere
from sainte_chapelle import SOL, SainteChapelle
from zones_outils import SLAB_H

PIERRE, OMBRE, VITRAIL, PLOMB, FLECHE = (222, 211, 188), (196, 184, 160), (62, 70, 92), (142, 145, 146), (92, 92, 92)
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
        if 'notredame' in g: self.notredame(self.repere(g['notredame']['pose']))

    def tour(self, R, u, v, r0, r1, z0, z1, n, c): self.V.prisme(*R.p(u, v), r0, r1, z0, z1, n, c, False, R.rot + math.pi / n)

    @staticmethod
    def pan(R, a, b, d, z0, z1, c):
        """Mur de `a` à `b`, le dehors à droite, avancé de `d`."""
        l = math.dist(a, b); n = ((b[1] - a[1]) / l, (a[0] - b[0]) / l); R.plan([(a[0] + n[0] * d, a[1] + n[1] * d, z0), (b[0] + n[0] * d, b[1] + n[1] * d, z0), (b[0] + n[0] * d, b[1] + n[1] * d, z1), (a[0] + n[0] * d, a[1] + n[1] * d, z1)], c, (*n, 0))

    def lancette(self, R, a, b, large, z0, z1, d=0.08, c=VITRAIL):
        """Baie en arc brisé au milieu du mur [a, b]."""
        l = math.dist(a, b); t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); n = (t[1], -t[0]); m = ((a[0] + b[0]) / 2 + n[0] * d, (a[1] + b[1]) / 2 + n[1] * d); p = lambda s, z: (m[0] + t[0] * s, m[1] + t[1] * s, z); w = large / 2; h = min(large * 0.9, z1 - z0)
        R.plan([p(-w, z0), p(w, z0), p(w, z1 - h), p(-w, z1 - h)], c, (*n, 0)); R.plan([p(-w, z1 - h), p(w, z1 - h), p(w * 0.62, z1 - h * 0.42), p(0, z1), p(-w * 0.62, z1 - h * 0.42)], c, (*n, 0))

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

    # --------------------------------------------------------------- Notre-Dame au loin : face ouest 41 m, tours 69 m, faîte 45 m, flèche 96 m
    def notredame(self, R):
        # reliefs à moins de 0,5 m du mur : au-delà ils entrent dans l'aire de `notredame`, et `chez_voisin` les ôte
        noir, rose = (72, 68, 66), (66, 68, 78); R.bloc(0, -20.8, 13.6, 20.9, 0, 41.0, PIERRE, 'hosn'); f = lambda v0, v1, z0, z1, c, d=0.15: R.plan([(-d, v0, z0), (-d, v1, z0), (-d, v1, z1), (-d, v0, z1)], c, (-1, 0, 0))
        for v0, v1 in ((-20.8, -6.6), (5.7, 20.9)):
            R.bloc(0, v0, 13.6, v1, 41.0, 69.0, PIERRE, 'hosne'); f(v0 - 0.3, v1 + 0.3, 66.6, 68.0, ton(PIERRE, 1.05), 0.3); m = (v0 + v1) / 2
            for k in (-1, 1): self.lancette(R, (0, m + k * 2.7 + 1.5), (0, m + k * 2.7 - 1.5), 2.6, 46.0, 63.0, 0.15, noir)
        for v0, v1 in ((-20.8, -18.4), (-8.2, -5.8), (4.9, 7.3), (18.5, 20.9)): f(v0, v1, 0, 41.0, ton(PIERRE, 1.04), 0.42)
        for v, l, h in ((-13.4, 6.6, 11.0), (-0.4, 7.4, 12.6), (12.9, 6.6, 11.0)): self.lancette(R, (0, v + 5), (0, v - 5), l, 0.4, h, 0.2, noir)
        for z0, z1, c in ((15.4, 19.0, ton(OMBRE, 0.8)), (19.0, 19.8, ton(PIERRE, 1.05)), (35.0, 40.0, ton(OMBRE, 0.78)), (40.0, 41.2, ton(PIERRE, 1.05))): f(-20.8, 20.9, z0, z1, c, 0.25)
        R.plan([(-0.3, -0.4 + 4.8 * math.cos(math.pi * i / 6), 27.0 + 4.8 * math.sin(math.pi * i / 6)) for i in range(12)], rose, (-1, 0, 0))
        for v in (-13.4, 12.9): self.lancette(R, (0, v + 4), (0, v - 4), 5.6, 21.6, 30.0, 0.2, noir)
        for s in (-1, 1): R.plan([(13.6, s * 7, 33), (112, s * 7, 33), (112, 0, 45), (13.6, 0, 45)], PLOMB, (0, s, 0.6)); R.plan([(13.6, s * 7, 0), (112, s * 7, 0), (112, s * 7, 33), (13.6, s * 7, 33)], PIERRE, (0, s, 0)); R.plan([(13.6, s * 19, 0), (112, s * 19, 0), (112, s * 19, 21), (13.6, s * 19, 21)], ton(PIERRE, 0.96), (0, s, 0)); R.plan([(13.6, s * 19, 21), (112, s * 19, 21), (112, s * 7, 24), (13.6, s * 7, 24)], PLOMB, (0, s * 0.3, 1))
        self.tour(R, 66.0, 0, 3.0, 1.9, 43.0, 58.0, 8, FLECHE); self.tour(R, 66.0, 0, 1.9, 0.0, 58.0, 96.0, 8, FLECHE)
