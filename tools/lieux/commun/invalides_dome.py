"""Le Dôme d'`invalides` (T787, étape 3) : bloc carré, façade sud à deux ordres, tambour, coupole de plomb à trophées dorés, lanterne et flèche.
Cotes du relevé et de la photo, détails à l'estime : docs/details-invalides.md."""
import math

import numpy as np

import invalides_atlas as AT
import zones_outils as ZO
from invalides_facades import OCRE, OR, PALE, PIERRE, PLOMB, SALE

# centre du Dôme sur l'axe du lieu, et une travée de son tambour
DOME, TRAVEE = 382.0, math.pi / 6


class Dome:
    def dome(self):
        """Le Dôme : bloc carré de 28 m à deux ordres superposés, portique sud en trois plans, tambour de douze travées et huit contreforts à colonnes
        jumelées, attique, coupole de plomb à douze côtes dorées, lanterne et flèche à 101 m."""
        Q = self.Q; cy = DOME; X, NU, CENTRE = 27.4, 407.6, 410.2; T, N = (-1, 0), (0, 1)
        self.O.boite(-X + 0.3, 345.7, X - 0.3, NU - 0.3, 0, 28.0); self.O.boite(-13.2, NU - 1, 13.2, CENTRE - 1.8, 0, 31.0); self.O.boite(-11, cy - 11, 11, cy + 11, 28, 57); self.O.boite(-7, cy - 7, 7, cy + 7, 57, 70)
        self.murs_dessines += [(-X, 345.4, X, NU + 0.4), (-21.6, NU, 21.6, 410.4)]; self.ombres_poly.append(([(-X, 345.4), (X, 345.4), (X, NU), (-X, NU)], 29.5))
        R = 14.0; self.ombres_poly.append(([(R * math.cos(math.pi * i / 6), cy + R * math.sin(math.pi * i / 6)) for i in range(12)], 62.0))
        bande = lambda o, t, n, a, b, m=0.0, bouts='gd': (self.entablement(o, t, n, a, b, 13.1, 15.4, 0.0, 0.95, bouts, m), self.entablement(o, t, n, a, b, 26.2, 28.4, 0.0, 0.95, bouts, m))
        self.flancs(X, NU, bande); self.facade_sud(X, NU, CENTRE); self.tambour(X, NU); self.coupole(); self.lanterne()

    def flancs(self, X, NU, bande):
        """Les longs côtés du bloc carré."""
        # flancs est et ouest : cinq travées par étage, avant-corps à fronton
        for s in (-1, 1):
            o, t, n = (s * X, 345.4), (0, 1), (s, 0); L = NU - 345.4; bas = [(u, 1.5, 4.2, 9.4, 0.9) for u in (7.5, 19.0, 54.0)]; haut = [(u, 1.5, 17.6, 22.6, 0.9) for u in (7.5, 19.0, 54.0)]
            self.panneau(o, t, n, 0, 28.6, 0, 13.1, bas[:2]); self.panneau(o, t, n, 45.1, L, 0, 13.1, bas[2:]); self.panneau(o, t, n, 0, 28.6, 15.4, 26.2, haut[:2]); self.panneau(o, t, n, 45.1, L, 15.4, 26.2, haut[2:])
            o2 = (s * (X + 0.9), 345.4); self.panneau(o2, t, n, 28.6, 45.1, 0, 13.1, [(36.85, 1.8, 2.3, 9.0, 1.8)]); self.panneau(o2, t, n, 28.6, 45.1, 15.4, 26.2, [(36.85, 1.8, 17.6, 22.2, 1.8)])
            for u, l, zb, zn, fl in bas + haut: self.cadre(o, t, n, u, l, zb, zn, fl, 0.0, 4, 0.34, 0.16, True)
            for zb, zn in ((2.3, 9.0), (17.6, 22.2)): self.cadre(o2, t, n, 36.85, 1.8, zb, zn, 1.8, 0.0, 4, 0.4, 0.18, True)
            for u in (7.5, 19.0, 54.0): self.rect('feston', o, t, n, u - 2.2, 24.55, u + 2.2, 25.7, 0.05)
            self.frise('frise', o, t, n, 0, 28.6, 13.84, 14.66, 0.03, 6.0); self.frise('frise', o, t, n, 45.1, L, 13.84, 14.66, 0.03, 6.0); self.frise('frise', o2, t, n, 28.6, 45.1, 13.84, 14.66, 0.03, 6.0)
            for u, e in ((28.6, 'g'), (45.1, 'd')): self.boite_mur(o, t, n, u, 0, u, 28.0, 0, 0.9, PIERRE, e)
            bande(o, t, n, 0, 28.6, 0, 'g'); bande(o, t, n, 45.1, L, 0, 'd'); bande(o2, t, n, 28.6, 45.1); self.fronton(o2, t, n, 28.6, 45.1, 28.4, 32.6)
            for u in (1.0, 13.2, 25.0, 48.0, 60.6): self.pilastre(o, t, n, u, 0.75, 1.4, 13.1); self.pilastre(o, t, n, u, 0.65, 16.6, 26.2)
            for u in (30.2, 43.5): self.pilastre(o2, t, n, u, 0.75, 1.4, 13.1); self.pilastre(o2, t, n, u, 0.65, 16.6, 26.2)
            self.boite_mur(o, t, n, 0, 0, L, 1.4, 0, 0.35, PIERRE, 'fh'); self.boite_mur(o2, t, n, 28.6, 0, 45.1, 1.4, 0, 0.35, PIERRE, 'fhgd')
            for a, b in ((0.8, 27.0), (46.5, L - 0.8)): self.balustrade(o, t, n, a, b, 28.4, 1.4, -0.1, 1.1)
            self.solide(s * (X + 0.65), 345.4 + 36.85, 0.65, 8.5, 'zone-pavillon', 8.0)
        self.pan((-X, 345.4), (1, 0), (0, -1), 0, 0, 2 * X, 28.4, PIERRE)

    def facade_sud(self, X, NU, CENTRE):
        """La façade sur l'avenue : deux ailes, puis deux plans de colonnes devant une niche."""
        Q = self.Q; T, N = (-1, 0), (0, 1)
        # façade sud, ailes : une fenêtre par étage, colonnes au rez-de-chaussée, pilastres au-dessus, balustrade
        for s in (-1, 1):
            o, t = (0, NU), (s, 0); f = [(17.4, 1.65, 4.0, 10.2, 0.7)]; g = [(17.4, 1.65, 17.8, 23.6, 0.7)]
            self.panneau(o, t, N, 13.4, X, 0, 13.1, f, prof=0.8, seg=6); self.panneau(o, t, N, 13.4, X, 15.4, 26.2, g, prof=0.8, seg=6)
            self.entablement(o, t, N, 13.4, 21.6, 13.1, 15.4, 1.9, 0.95, 'd', 2.0); self.entablement(o, t, N, 21.6, X, 13.1, 15.4, 0, 0.95, 'd', 2.0); self.entablement(o, t, N, 13.4, X, 26.2, 28.4, 0, 0.95, 'd', 2.0)
            for z, m in ((13.1, -1), (15.4, 1)): Q.plan([(s * 13.4, NU, z), (s * 21.6, NU, z), (s * 21.6, NU + 1.4, z), (s * 13.4, NU + 1.4, z)], SALE, (0, 0, m), 0.65 if m < 0 else 1.0)
            self.boite_mur(o, t, N, 13.4, 0, 21.6, 2.3, 0, 2.3, PIERRE, 'fdh'); self.boite_mur(o, t, N, 21.6, 0, X, 1.4, 0, 0.35, PIERRE, 'fdh')
            for u in (14.6, 20.2): self.colonne(s * u, 408.7, 2.3, 13.1, 0.72); self.pilastre(o, t, N, u, 0.68, 2.3, 13.1, 0, 0.2); self.pilastre(o, t, N, u, 0.6, 16.4, 26.2); self.boite_mur(o, t, N, u - 0.85, 15.4, u + 0.85, 16.4, 0, 0.5, PALE, 'fgdh')
            self.boite_mur(o, t, N, 26.0, 0, X, 13.1, 0, 0.12, PALE, 'fg'); self.balustrade(o, t, N, 14.2, X - 0.5, 28.4, 1.4, -0.1, 1.1)
            for u in (14.6, 20.2): self.statue('pomone-drapee', s * u, 408.9, 15.45, math.pi / 2 + (s if u < 17 else -s) * 0.25, niveau=1, ech=1.45)
            for _, l, zb, zn, fl in f + g: self.cadre(o, t, N, 17.4, l, zb, zn, fl, 0.0, 6, 0.38, 0.16, True)
            self.rect('feston', o, t, N, 15.3, 24.75, 19.5, 25.9, 0.05); self.frise('frise', o, t, N, 13.4, 21.6, 13.84, 14.66, 1.93, 6.0); self.frise('frise', o, t, N, 21.6, X, 13.84, 14.66, 0.03, 6.0)
            self.solide(s * 17.5, 408.9, 4.1, 1.5, 'zone-portique', 8.0)
        # façade sud, milieu : deux plans de colonnes, niche profonde, porte dorée et grand arc
        o, t = (0, CENTRE), (1, 0)
        for z0, z1, zb, zn in ((0.0, 13.1, 4.2, 8.2), (15.4, 28.4, 18.0, 24.0)):
            for s in (-1, 1):
                u = (s, 0); self.panneau(o, u, N, 7.0, 13.4, z0, z1, [(10.05, 1.0, zb, zn, 1.0)] if z0 == 0 else [(10.05, 1.35, zb, zn, 0)], prof=0.9 if z0 == 0 else 0.25, fond=SALE if z0 == 0 else 'trophee', seg=6); self.cadre(o, u, N, 10.05, 1.0 if z0 == 0 else 1.35, zb, zn, 1.0 if z0 == 0 else 0, 0.0, 6, 0.24, 0.12)
                self.boite_mur((0, NU), u, N, 13.4, z0, 13.4, z1, 0, CENTRE - NU, PIERRE, 'd'); self.pan((0, 408.6), u, N, 2.9, z0, 7.0, z1, PIERRE, bas=0.6, haut=0.7)
                Q.plan([(s * 7.0, 408.6, z0), (s * 7.0, CENTRE, z0), (s * 7.0, CENTRE, z1), (s * 7.0, 408.6, z1)], SALE, (-s, 0, 0), 0.7)
                if z0 == 0: self.statue('invalides-roi', s * 10.05, CENTRE - 0.35, 4.25, math.pi / 2 + s * 0.2, miroir=s > 0)
        q = (0, 408.6); self.panneau(q, t, N, -2.9, 2.9, 0, 13.1, [(0, 2.1, 2.3, 9.9, 0)], PALE, 0.7, 'doree', 4, bas=0.7); self.cadre(q, t, N, 0, 2.1, 2.3, 9.9, 0, 0.0, 1, 0.4, 0.16); self.panneau(q, t, N, -2.9, 2.9, 15.4, 28.4, [(0, 2.45, 17.2, 22.9, 2.45)], PALE, 1.4, OCRE, 8)
        self.rect('vitrail', q, t, N, -2.2, 17.2, 2.2, 22.6, -1.32, 0.95); self.boite_mur(q, t, N, -2.45, 22.6, 2.45, 23.0, -1.4, -1.1, PALE, 'fb'); self.carreau('caissons', q, t, N, self.arc(0, 2.4, 23.0, 2.35, 8), (-2.45, 22.95, 2.45, 25.4), -1.3, 0.95)
        for z0, z1, m in ((13.1, 15.4, 1.8), (28.0, 31.0, 1.8)):
            for s in (-1, 1): self.entablement(o, (s, 0), N, 7.35, 13.5, z0, z1, 2.1, 0.95, 'd', m)
            zf, zg = z0 + 0.32 * (z1 - z0) + 0.02, z0 + 0.68 * (z1 - z0)
            self.frise('frise', o, t, N, -7.25, 7.25, zf, zg, 4.13, 6.0); [self.frise('frise', o, (s, 0), N, 7.35, 13.5, zf, zg, 2.13, 6.0) for s in (-1, 1)]
            self.entablement(o, t, N, -7.25, 7.25, z0, z1, 4.1, 0.95, 'gd', m); Q.plan([(-7.25, 408.6, z0), (7.25, 408.6, z0), (7.25, 414.3, z0), (-7.25, 414.3, z0)], SALE, (0, 0, -1), 0.6)
            for s in (-1, 1): a, b = sorted((s * 7.25, s * 13.5)); Q.plan([(a, CENTRE, z0), (b, CENTRE, z0), (b, 412.3, z0), (a, 412.3, z0)], SALE, (0, 0, -1), 0.65)
        for s in (-1, 1):
            for x, y in ((3.6, 413.5), (6.3, 413.5), (7.9, 411.6), (12.3, 411.6)): self.colonne(s * x, y, 2.3, 13.1, 0.74, 8); self.colonne(s * x, y, 17.0, 28.0, 0.66, 7, base=False, haute=True)
            u = (s, 0); self.boite_mur(o, u, N, 2.7, 0, 7.2, 2.3, 0, 4.4, PALE, 'fgdh'); self.boite_mur(o, u, N, 7.2, 0, 13.4, 2.3, 0, 2.4, PALE, 'fdh')
            self.boite_mur(o, u, N, 2.7, 15.4, 7.2, 17.0, 0, 4.2, PALE, 'fgdh'); self.boite_mur(o, u, N, 7.2, 15.4, 13.2, 17.0, 0, 2.2, PALE, 'fdh')
            self.boite_mur((s * 13.5, 402.0), (0, 1), (s, 0), 0, 28.0, 10.0, 31.0, 0, 0, PIERRE, 'f'); self.pan((s * 7.25, CENTRE), (0, 1), (s, 0), 0, 28.0, 4.0, 31.0, PIERRE)
        Q.bloc(-13.5, 402.0, 13.5, 412.3, 31.0, 31.0, PLOMB, 'h'); self.fronton(o, t, N, -7.0, 7.0, 31.0, 34.4, 4.1, 0.85, carreau='armes')
        # degrés en demi-hexagone (plan ancien), portique et degrés fermés au joueur
        for i, (l, y1) in enumerate(((9.6, 419.4), (8.3, 418.4), (7.0, 417.4), (5.7, 416.4), (4.4, 415.4))):
            z0, z1 = i * 0.46, (i + 1) * 0.46; P = [(-l - 2.2, 414.0), (-l, y1), (l, y1), (l + 2.2, 414.0)]
            for a, b in zip(P, P[1:]): Q.plan([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], PALE, ((a[0] + b[0]) / 2, 4.0, 0), 0.88)
            Q.plan([(x, y, z1) for x, y in P], PALE, (0, 0, 1))
        Q.bloc(-2.7, CENTRE - 1.8, 2.7, 414.2, 2.28, 2.28, PALE, 'h')
        self.solide(0, 410.3, 13.5, 2.4, 'zone-portique', 8.0); self.solide(0, 413.6, 7.3, 1.2, 'zone-portique', 8.0); self.solide(0, 414.9, 11.6, 0.9, 'zone-portique', 1.4); self.solide(0, 416.4, 10.5, 0.7, 'zone-portique', 1.4); self.solide(0, 418.1, 9.9, 1.1, 'zone-portique', 1.4)

    def tambour(self, X, NU):
        """Terrasse de plomb, tambour de douze baies, contreforts, attique et ses pots à feu."""
        Q = self.Q; cy = DOME
        # terrasse de plomb, six petites coupoles, stylobate
        Q.bloc(-X, 345.4, X, NU, 28.4, 28.4, PLOMB, 'h')
        for x, y in ((-22.2, 372.8), (22.7, 391), (-9.3, 405.0), (22.7, 372.6), (9.9, 405.0), (-22.3, 391.2)): self.rond(x, y, 2.2, 1.9, 28.4, 30.0, 8, PLOMB); self.rond(x, y, 1.9, 0.1, 30.0, 31.6, 8, PLOMB)
        A = lambda r, w: (r * math.cos(w), cy + r * math.sin(w))
        self.rond(0, cy, 16.6, 16.6, 28.4, 33.6, 24, PIERRE); self.rond(0, cy, 17.1, 17.1, 33.6, 34.2, 24, PALE); Q.prisme(0, cy, 17.1, 17.1, 34.2, 34.2, 20, PALE, True)
        # tambour et attique : douze baies cintrées, une paire de colonnes entre deux
        def anneau(r, z0, z1, l, zb, zn, prof, seg):
            c = 2 * r * math.tan(TRAVEE / 2)
            for i in range(12):
                w = TRAVEE * (i + 0.5); m = (math.cos(w), math.sin(w)); t = (-m[1], m[0]); p = (r * m[0] - t[0] * c / 2, cy + r * m[1] - t[1] * c / 2)
                self.panneau(p, t, m, 0, c, z0, z1, [(c / 2, l, zb, zn, l)], PIERRE, prof, 'vitrail', seg); self.cadre(p, t, m, c / 2, l, zb, zn, l, 0.0, seg, 0.24 * l, 0.14, True); yield p, t, m, c
        def couronne(r0, z0, z1, c=PALE, r1=None, n=20): self.rond(0, cy, r0, r1 or r0, z0, z1, n, c)
        for p, t, m, c in anneau(13.7, 34.2, 45.6, 1.35, 36.2, 42.4, 0.7, 5): self.boite_mur(p, t, m, c / 2 - 1.7, 35.5, c / 2 + 1.7, 36.2, 0, 0.25, PALE, 'fhgd'); self.rect('feston', p, t, m, c / 2 - 2.05, 44.35, c / 2 + 2.05, 45.45, 0.05)
        for i in range(12):
            w = TRAVEE * i; m = (math.cos(w), math.sin(w)); t = (-m[1], m[0]); fort = i % 3 != 0; rc = 15.9 if fort else 14.9; p = (0.0, cy)
            if fort: self.boite_mur(p, t, m, -1.9, 34.2, 1.9, 45.6, 13.5, 15.0, PIERRE, 'fgd')
            for s in (-0.95, 0.95): self.colonne(m[0] * rc + t[0] * s, cy + m[1] * rc + t[1] * s, 34.2, 45.6, 0.62, 6, base=False, haute=True)
            if fort: self.boite_mur(p, t, m, -2.0, 45.6, 2.0, 47.0, 13.5, 16.7, PALE, 'fgdb'); self.boite_mur(p, t, m, -2.4, 47.0, 2.4, 47.8, 13.5, 17.3, PALE, 'fgdbh')
            # contrefort en volute de l'attique et son pot à feu
            V = [(12.9, 48.0), (16.0, 48.0), (15.6, 49.4), (14.1, 50.6), (13.6, 53.6), (12.9, 54.4)]
            for s in (-0.5, 0.5): Q.plan([(m[0] * r + t[0] * s, cy + m[1] * r + t[1] * s, z) for r, z in V], PIERRE, (t[0] * s, t[1] * s, 0))
            for (r0, z0), (r1, z1) in zip(V[1:], V[2:]): Q.plan([(m[0] * r + t[0] * s, cy + m[1] * r + t[1] * s, z) for r, z, s in ((r0, z0, -0.5), (r0, z0, 0.5), (r1, z1, 0.5), (r1, z1, -0.5))], PALE, (*m, 0.5))
            x, y = A(13.7, w); self.rond(x, y, 0.5, 0.3, 56.0, 57.0, 5, PLOMB); self.rond(x, y, 0.55, 0.08, 57.0, 58.6, 5, PLOMB)
        # les dessous des corniches : d'en bas, sans eux, on voyait le ciel au travers du tambour
        for a, b, z in ((16.3, 17.1, 33.6), (13.5, 15.2, 45.6), (14.7, 15.3, 47.0), (12.8, 13.4, 55.0)): self.rond(0, cy, a, b, z - 0.12, z, 20, PALE, 0.8)
        couronne(15.2, 45.6, 46.4); couronne(14.95, 46.4, 47.0, PIERRE); couronne(15.3, 47.0, 47.4, PALE, 16.1); couronne(16.1, 47.4, 47.8); Q.prisme(0, cy, 16.1, 16.1, 47.8, 47.8, 20, PALE, True)
        # une balustrade de contrefort à contrefort, sur la corniche
        for i in range(12):
            w = TRAVEE * (i + 0.5); m = (math.cos(w), math.sin(w)); t = (-m[1], m[0]); self.rect('balustres', (0.0, cy), t, m, -2.5, 47.8, 0, 48.95, 15.55); self.rect('balustres', (0.0, cy), t, m, 0, 47.8, 2.5, 48.95, 15.55); self.boite_mur((0.0, cy), t, m, -2.6, 48.95, 2.6, 49.15, 15.2, 15.65, PALE, 'fh')
        couronne(15.0, 47.8, 49.0); Q.prisme(0, cy, 15.15, 15.15, 49.0, 49.2, 20, PALE, True)
        for _ in anneau(13.0, 48.0, 55.0, 0.95, 50.0, 52.6, 0.5, 4): pass
        couronne(13.4, 55.0, 55.4, PALE, 14.2); couronne(14.2, 55.4, 56.0); Q.prisme(0, cy, 14.2, 14.2, 56.0, 56.0, 20, PALE, True)

    def coupole(self):
        """Plomb, bague d'or, douze côtes dorées à âme de plomb ; un champ de trophées dorés (carreau) entre deux côtes, pincé vers la lanterne."""
        Q = self.Q; cy = DOME; prof = [(13.1, 56.0), (13.0, 58.6), (12.4, 61.6), (11.1, 64.8), (9.0, 67.8), (6.6, 70.0), (4.6, 71.2)]; S = ZO.VERS_SOLEIL
        pente = [math.atan2(b[0] - a[0], b[1] - a[1]) for a, b in zip(prof, prof[1:])]; bord = [pente[0], *[(a + b) / 2 for a, b in zip(pente, pente[1:])], pente[-1]]; H = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(prof, prof[1:])])]); H /= H[-1]
        self.rond(0, cy, 13.45, 13.35, 56.0, 57.0, 24, OR); part = lambda r: 0.35 + 0.65 * r / 13.1
        for i in range(12):
            w = TRAVEE * i; m = (math.cos(w), math.sin(w))
            for ((r0, z0), (r1, z1)), e in zip(zip(prof, prof[1:]), pente):
                for l0, l1, d, c in ((-1.15, -0.4, 0.14, OR), (-0.4, 0.4, 0.34, PLOMB), (0.4, 1.15, 0.14, OR)):
                    f0, f1 = part(r0), part(r1); K = lambda r, l, z: (m[0] * (r + d) - m[1] * l, cy + m[1] * (r + d) + m[0] * l, z)
                    Q.plan([K(r0, l0 * f0, z0), K(r0, l1 * f0, z0), K(r1, l1 * f1, z1), K(r1, l0 * f1, z1)], c, (m[0], m[1], -math.sin(e)), 1.35 if c is PLOMB else 1.0)
            # le champ : une seule normale en largeur, une clarté continue en hauteur, donc ni facette ni marche
            u = w + TRAVEE / 2; m = (math.cos(u), math.sin(u)); n = lambda e: (m[0] * math.cos(e), m[1] * math.cos(e), -math.sin(e)); clair = lambda e: min(max(sum(p * q for p, q in zip(n(e), S)), 0.12), 0.46)
            for j, e in enumerate(pente):
                (r0, z0), (r1, z1) = prof[j:j + 2]; b0, b1 = [TRAVEE / 2 - 1.0 * part(r) / r for r in (r0, r1)]; k0, k1 = [1 + (clair(bord[q]) - clair(e)) / 0.45 for q in (j, j + 1)]; P = lambda r, a, z: (r * math.cos(u + a), cy + r * math.sin(u + a), z)
                for g, d in ((0, 1), (1, 2)):
                    a0, a1, c0, c1 = b0 * (g - 1), b0 * (d - 1), b1 * (g - 1), b1 * (d - 1)
                    Q.poser('baies', [P(r0, a0, z0), P(r0, a1, z0), P(r1, c1, z1), P(r1, c0, z1)], [AT.uv('coupole', g / 2, H[j]), AT.uv('coupole', d / 2, H[j]), AT.uv('coupole', d / 2, H[j + 1]), AT.uv('coupole', g / 2, H[j + 1])], n(e), [k0, k0, k1, k1])

    def lanterne(self):
        """Pied à consoles, huit colonnes et leurs arcs ajourés, quatre figures aux angles, couronne de volutes, flèche et croix."""
        Q = self.Q; cy = DOME; A = lambda r, w: (r * math.cos(w), cy + r * math.sin(w))
        for a, b, c in (((4.0, 71.2), (4.9, 72.4), OR), ((4.45, 72.4), (4.45, 73.9), PLOMB), ((4.4, 73.9), (5.1, 74.1), OR), ((5.1, 74.1), (5.1, 74.6), OR), ((5.1, 74.6), (3.9, 74.7), OR), ((3.9, 74.7), (3.9, 75.2), OR)): self.rond(0, cy, a[0], b[0], a[1], b[1], 16, c)
        for i in range(16): w = math.pi * (i + 0.5) / 8; m = (math.cos(w), math.sin(w)); self.boite_mur((0.0, cy), (-m[1], m[0]), m, -0.24, 72.4, 0.24, 73.95, 4.4, 4.85, OR, 'fgd')
        Q.prisme(0, cy, 3.9, 3.9, 75.2, 75.2, 16, OR, True); pas = math.pi / 4
        for i in range(8):
            w = pas * (i + 0.5); x, y = A(3.2, w); self.rond(x, y, 0.42, 0.36, 75.2, 81.4, 5, OR)
            # l'arc entre deux colonnes, une face dehors et sa pareille dedans, vue au travers
            a, b = A(3.1, w), A(3.1, w + pas); c = math.dist(a, b); t = ((b[0] - a[0]) / c, (b[1] - a[1]) / c); n = (t[1], -t[0]); L = self.arc(c / 2, c / 2 - 0.3, 79.3, 0.9, 4)
            for v in (0.0, -0.3):
                for (p, zp), (q, zq) in zip(L, L[1:]): Q.plan([(a[0] + t[0] * s + n[0] * v, a[1] + t[1] * s + n[1] * v, z) for s, z in ((p, zp), (q, zq), (q, 81.4), (p, 81.4))], OR, (*(n if v == 0 else (-n[0], -n[1])), 0), 1.0 if v == 0 else 0.6)
        for a, b in zip([(3.0, 80.9), (3.8, 81.4), (3.8, 82.0), (2.9, 82.3), (2.5, 83.4), (1.5, 84.6), (1.45, 86.2), (0.95, 87.2), (0.95, 88.0)], [(3.8, 81.4), (3.8, 82.0), (2.9, 82.3), (2.5, 83.4), (1.5, 84.6), (1.45, 86.2), (0.95, 87.2), (0.95, 88.0), (0.12, 98.4)]): self.rond(0, cy, a[0], b[0], a[1], b[1], 12, OR)
        for i in range(4): x, y = A(3.35, math.pi / 2 * i + math.pi / 4); self.rond(x, y, 0.42, 0.3, 82.0, 83.7, 6, OR); self.rond(x, y, 0.36, 0.12, 83.7, 84.3, 6, OR); self.rond(x, y, 0.2, 0.12, 84.3, 84.8, 5, OR)
        self.rond(0, cy, 0.34, 0.34, 98.0, 98.6, 6, OR); Q.bloc(-0.12, cy - 0.12, 0.12, cy + 0.12, 98.0, 101.0, OR, 'hsnoe'); Q.bloc(-0.8, cy - 0.1, 0.8, cy + 0.1, 99.6, 99.9, OR, 'hsnoe')
