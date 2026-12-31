"""Le funiculaire de la butte (T1245), dessin générique : voie double en pente droite, deux gares de fer et de pierre, deux cabines à gradins. Ni marque, ni
copie des cabines réelles. Emprise d'OpenStreetMap et de l'IGN (docs/details-butte.md) ; hauteurs des gares et forme des cabines inventées.
Repère local : origine au bout bas de la voie, sur son axe, y vers le haut de la pente, z 0 = sol de la gare basse. Au lieu : `butte_plan.MONUMENTS`.
Deux lots : `funiculaire` (fixe) et `cabines` (deux copies, `butte-mobiles.ts` les croise sur l'horloge commune). Interface : `monument_cuit.py`."""
import math

from monument_cuit import FER, PIERRE, SOMBRE, VERRE, ZINC, Monument

# dénivelé : le seuil de la gare haute (0,75 m plus haut) tombe sur la rue du Cardinal-Dubois
LONGUEUR, DENIVELE = 108.4, 35.47
# plateforme : dessus au-dessus de la ligne des bouts, demi-largeur, muret ; axe des deux voies, demi-écart des rails
PONT, DEMI, MURET, VOIE, RAIL = 0.7, 5.2, 0.45, 3.0, 0.72
# halles des gares (longueur, demi-largeur, égout et faîte au-dessus de la plateforme), pavillons d'entrée (longueur)
HALLE, LARGE, EGOUT, FAITE, PAVILLON = 10.5, 6.2, 4.0, 5.3, 5.0
SAILLIE, SOUS = 0.08, -3.4
# cabine : demi-longueur, demi-largeur, trois gradins ; course de son milieu
CABINE, FLANC, GRADINS = 4.2, 1.2, 3
DEPART, ARRIVEE = 5.4, LONGUEUR - 5.4
BALLAST, BETON, TRAVERSE, ACIER, CREME, GRENAT = (132, 126, 118), (188, 180, 164), (92, 80, 70), (150, 152, 156), (232, 222, 196), (150, 62, 56)


class Funiculaire(Monument):
    MOBILES = {'cabines': 'glisse'}

    def __init__(self, O, x, y, rot=0.0, z=0.0, poser=None, denivele=DENIVELE):
        super().__init__(O, x, y, rot, z, poser); self.pente = denivele / LONGUEUR; self.haut = denivele
        self.places = {'cabines': [(-VOIE, DEPART, self.pont(DEPART)), (VOIE, ARRIVEE, self.pont(ARRIVEE))]}

    def pont(self, s): return PONT + self.pente * s

    def masses(self):
        R = lambda h, a, b: [(-h, a), (h, a), (h, b), (-h, b)]; r = [(R(LARGE, -PAVILLON, 0), SOUS, self.pont(0) + EGOUT + 0.3), (R(LARGE, 0, HALLE), SOUS, self.pont(HALLE) + EGOUT)]
        # la voie en tronçons : un seul solide serait haut de 35 m sur toute la longueur
        L = LONGUEUR; n = 12; p = (L - 2 * HALLE) / n; r += [(R(DEMI, HALLE + p * i, HALLE + p * (i + 1)), self.pont(HALLE + p * i) - PONT + SOUS, self.pont(HALLE + p * (i + 1)) + MURET) for i in range(n)]
        return r + [(R(LARGE, L - HALLE, L), self.pont(L - HALLE) - PONT + SOUS, self.pont(L) + EGOUT), (R(LARGE, L, L + PAVILLON), self.haut + SOUS, self.pont(L) + EGOUT + 0.9)]

    def biais(self, x, s0, s1, a, b, c, sens, d=0.0):
        """Bande verticale le long de la voie, de `a` à `b` au-dessus de la plateforme, tournée vers `sens` × x."""
        z = self.pont; self.Q.plan([(x, s0, z(s0) + a), (x, s1, z(s1) + a), (x, s1, z(s1) + b + d), (x, s0, z(s0) + b + d)], c, (sens, 0, 0))

    def dalle(self, x0, x1, s0, s1, h, c, dessous=False):
        """Bande qui suit la pente, `h` au-dessus de la plateforme."""
        z = lambda s: self.pont(s) + h; self.Q.plan([(x0, s0, z(s0)), (x1, s0, z(s0)), (x1, s1, z(s1)), (x0, s1, z(s1))], c, (0, 0, -1 if dessous else 1))

    def voie(self):
        L = LONGUEUR; B = [0, HALLE, *(HALLE + (L - 2 * HALLE) / 4 * i for i in (1, 2, 3)), L - HALLE, L]
        for i, (a, b) in enumerate(zip(B, B[1:])):
            self.dalle(-DEMI if 0 < i < 5 else -LARGE + 0.25, DEMI if 0 < i < 5 else LARGE - 0.25, a, b, 0, BALLAST)
            if not 0 < i < 5: continue
            for k in (-1, 1):
                self.biais(k * DEMI, a, b, SOUS - PONT, MURET, BETON, k); self.biais(k * (DEMI - 0.3), a, b, 0, MURET, BETON, -k); self.dalle(*sorted((k * DEMI, k * (DEMI - 0.3))), a, b, MURET, PIERRE)
        # escalier de service entre les voies, câbles et rails, traverses
        self.dalle(-0.55, 0.55, HALLE, L - HALLE, 0.05, BETON)
        for v in (-VOIE, VOIE):
            self.dalle(v - 0.09, v + 0.09, 1, L - 1, 0.09, SOMBRE)
            for r in (-RAIL, RAIL):
                self.dalle(v + r - 0.05, v + r + 0.05, 0.3, L - 0.3, 0.16, ACIER)
                for k in (-1, 1): self.biais(v + r + k * 0.05, 0.3, L - 0.3, 0, 0.16, SOMBRE, k)
            for i in range(28): s = 1.8 + i * (L - 3.6) / 27; self.dalle(v - 1.15, v + 1.15, s - 0.16, s + 0.16, 0.06, TRAVERSE)

    def gare(self, haute):
        """Pavillon d'entrée à trois portes vitrées, puis halle de fer dont le toit suit la voie ; `haute` : la même, tête en haut."""
        L = LONGUEUR; e = 0.25; bout, bouche, dehors = (L, L - HALLE, L + PAVILLON) if haute else (0.0, HALLE, -PAVILLON); w = 1 if haute else -1; s0, s1 = sorted((bout, bouche)); z = self.pont; sol = self.haut if haute else 0.0
        zt = z(bout) + EGOUT + (0.6 if haute else 0.0); x = LARGE - SAILLIE; Q = self.Q
        # pavillon : socle, façade percée de trois portes, retours, corniche, terrasse
        m = ((0, dehors - w * SAILLIE), (-w, 0), (0, w)); U = (-3.9, 0, 3.9); zi = sol + (0.75 if haute else 0.0)
        self.percer(m, -LARGE, LARGE, sol + SOUS, zt, [(u, 1.35, zi, zi + 2.05) for u in U], PIERRE, PIERRE, SAILLIE, VERRE, 6)
        for u in U:
            for q in (-0.45, 0.45): self.quad(m, u + q - 0.05, zi, u + q + 0.05, zi + 3.25, FER, 0.04 - SAILLIE)
            self.quad(m, u - 1.35, zi + 2.0, u + 1.35, zi + 2.14, FER, 0.06 - SAILLIE)
        for q in (-5.72, -1.95, 1.95, 5.72): self.caisse(m, q - 0.3, sol + SOUS, q + 0.3, zt, SAILLIE, PIERRE, 'fgd', 0.92)
        self.caisse(m, -LARGE, zt, LARGE, zt + 0.3, 0.28, FER, 'fgdhb'); lo, hi = sorted((bout, dehors - w * SAILLIE))
        # marquise au-dessus des portes
        self.caisse(m, -5.6, zi + 3.32, 5.6, zi + 3.46, 1.5, FER, 'fgdhb')
        for k in (-1, 1):
            self.Q.plan([(k * LARGE, lo, sol + SOUS), (k * LARGE, hi, sol + SOUS), (k * LARGE, hi, zt + 0.3), (k * LARGE, lo, zt + 0.3)], PIERRE, (k, 0, 0))
            c = (lo + hi) / 2; self.Q.plan([(k * (LARGE + 0.03), c + a, zi + b) for a, b in ((-1.2, 0.95), (1.2, 0.95), (1.2, 2.9), (-1.2, 2.9))], VERRE, (k, 0, 0))
            # halle : soubassement de pierre, pan de fer, trois verrières qui descendent avec la voie
            self.biais(k * LARGE, s0, s1, SOUS - PONT, 0.9, PIERRE, k); self.biais(k * LARGE, s0, s1, 0.9, EGOUT, FER, k); self.biais(k * (LARGE - e), s0, s1, 0, EGOUT, CREME, -k)
            for i in range(3): p = HALLE / 3; self.biais(k * (LARGE + 0.03), s0 + p * i + 0.3, s0 + p * (i + 1) - 0.3, 1.25, EGOUT - 0.4, VERRE, k)
            # versant (débord de 0,35 m), son dessous, et la tranche au-dessus de la bouche
            r = LARGE + 0.35; g = lambda s, u, h: (k * u, s, z(s) + h); ze = EGOUT - 0.35 * (FAITE - EGOUT) / LARGE; b1 = bouche - w * 0.6; lo2, hi2 = sorted((bout, b1))
            Q.plan([g(lo2, r, ze + 0.12), g(hi2, r, ze + 0.12), g(hi2, 0, FAITE + 0.12), g(lo2, 0, FAITE + 0.12)], ZINC, (0, 0, 1)); Q.plan([g(lo2, r, ze), g(hi2, r, ze), g(hi2, 0, FAITE), g(lo2, 0, FAITE)], (150, 146, 134), (0, 0, -1))
            Q.plan([g(lo2, r, ze), g(hi2, r, ze), g(hi2, r, ze + 0.12), g(lo2, r, ze + 0.12)], FER, (k, 0, 0))
            Q.plan([g(b1, r, ze), g(b1, 0, FAITE), g(b1, 0, FAITE + 0.12), g(b1, r, ze + 0.12)], FER, (0, -w, 0))
            # tranche des murs à la bouche
            Q.plan([g(bouche, LARGE - e, 0), g(bouche, LARGE, SOUS - PONT), g(bouche, LARGE, EGOUT), g(bouche, LARGE - e, EGOUT)], FER, (0, -w, 0))
            Q.plan([g(bouche, DEMI, SOUS - PONT), g(bouche, LARGE, SOUS - PONT), g(bouche, LARGE - e, 0), g(bouche, DEMI, 0)], PIERRE, (0, -w, 0))
            # rive du toit contre le pavillon
            Q.plan([g(bout, r, ze), g(bout, 0, ze), g(bout, 0, FAITE + 0.12), g(bout, r, ze + 0.12)], FER, (0, w, 0))
            # et ce que le pavillon dépasse du toit
            d = zt + 0.3 - z(bout); u = (FAITE + 0.12 - d) * LARGE / (FAITE - EGOUT); Q.plan([g(bout, u, d), g(bout, LARGE, d), g(bout, LARGE, FAITE + 0.12 - (FAITE - EGOUT))], PIERRE, (0, -w, 0))
        Q.plan([(-LARGE, lo, zt + 0.3), (LARGE, lo, zt + 0.3), (LARGE, hi, zt + 0.3), (-LARGE, hi, zt + 0.3)], ZINC, (0, 0, 1))
        # fond de la halle, avec sa porte
        i = bout - w * 0.04; h = z(bout) + FAITE - (FAITE - EGOUT) * (LARGE - e) / LARGE; Q.plan([(-LARGE + e, i, z(bout)), (LARGE - e, i, z(bout)), (LARGE - e, i, h), (0, i, z(bout) + FAITE), (-LARGE + e, i, h)], CREME, (0, -w, 0))
        for v in (-VOIE, VOIE): Q.plan([(v + a, bout - w * 0.08, z(bout) + b) for a, b in ((-1.0, 0.1), (1.0, 0.1), (1.0, 2.7), (-1.0, 2.7))], VERRE, (0, -w, 0))

    def cabine(self):
        """Trois gradins à plancher plat sur un châssis qui suit la pente : panneau bas grenat, vitrage continu, bandeau et toit clairs."""
        px, ps, pz = self.places['cabines'][0]; l = 2 * CABINE / GRADINS; h = 2.55; pas = self.pente * l; Q = self.Q; P = lambda x, s, z: (px + x, ps + s, pz + z); f = FLANC
        plan = lambda A, c, v: Q.plan([P(*a) for a in A], c, v); base = 0.42 + self.pente * l / 2
        for i in range(GRADINS):
            a, b = -CABINE + l * i, -CABINE + l * (i + 1); z0 = base + pas * (i - 1); zb, zv, zt = z0 + 0.95, z0 + 2.15, z0 + h
            for k in (-1, 1):
                for u, v, c in ((z0, zb, GRENAT), (zv, zt, CREME), (zb, zv, VERRE)): plan([(k * f, a, u), (k * f, b, u), (k * f, b, v), (k * f, a, v)], c, (k, 0, 0))
                # montants, filet clair
                for s, e in ((a, 0.12), ((a + b) / 2 - 0.05, 0.1), (b - 0.12, 0.12)): plan([(k * (f + 0.02), s, zb - 0.06), (k * (f + 0.02), s + e, zb - 0.06), (k * (f + 0.02), s + e, zv), (k * (f + 0.02), s, zv)], CREME, (k, 0, 0))
                plan([(k * (f + 0.02), a, zb - 0.16), (k * (f + 0.02), b, zb - 0.16), (k * (f + 0.02), b, zb - 0.06), (k * (f + 0.02), a, zb - 0.06)], CREME, (k, 0, 0))
                plan([(k * f, a, zt), (k * f, b, zt), (k * (f - 0.3), b, zt + 0.18), (k * (f - 0.3), a, zt + 0.18)], CREME, (k, 0, 1))
            plan([(-f + 0.3, a, zt + 0.18), (f - 0.3, a, zt + 0.18), (f - 0.3, b, zt + 0.18), (-f + 0.3, b, zt + 0.18)], ZINC, (0, 0, 1))
            bout = lambda s, w, z: plan([(-f, s, z), (f, s, z), (f, s, zt), (f - 0.3, s, zt + 0.18), (-f + 0.3, s, zt + 0.18), (-f, s, zt)], CREME, (0, w, 0))
            # faces des bouts : entières en bas et en haut du train, sinon la marche qui dépasse
            if i == 0:
                bout(a, -1, z0); plan([(-f, a - 0.02, z0), (f, a - 0.02, z0), (f, a - 0.02, zb), (-f, a - 0.02, zb)], GRENAT, (0, -1, 0))
            else: bout(a, -1, zt - pas)
            if i == GRADINS - 1:
                bout(b, 1, z0); plan([(-f, b + 0.02, z0), (f, b + 0.02, z0), (f, b + 0.02, zb), (-f, b + 0.02, zb)], GRENAT, (0, 1, 0))
            if i in (0, GRADINS - 1):
                s, w = (a - 0.04, -1) if i == 0 else (b + 0.04, 1)
                for q in (-1, 1): plan([(q * 0.06, s, zb + 0.08), (q * (f - 0.12), s, zb + 0.08), (q * (f - 0.12), s, zv), (q * 0.06, s, zv)], VERRE, (0, w, 0)); plan([(q * 0.72, s, z0 + 0.32), (q * 0.98, s, z0 + 0.32), (q * 0.98, s, z0 + 0.52), (q * 0.72, s, z0 + 0.52)], (250, 236, 196), (0, w, 0))
            plan([(-f, a, z0), (f, a, z0), (f, b, z0), (-f, b, z0)], SOMBRE, (0, 0, -1))
        # châssis : deux longerons en biais sous les gradins
        g = lambda s, d: self.pente * s + d; c = CABINE - 0.1
        for k in (-1, 1): plan([(k * 0.85, -c, g(-c, 0.17)), (k * 0.85, c, g(c, 0.17)), (k * 0.85, c, g(c, 0.95)), (k * 0.85, -c, g(-c, 0.95))], SOMBRE, (k, 0, 0))
        plan([(-0.85, -c, g(-c, 0.95)), (0.85, -c, g(-c, 0.95)), (0.85, c, g(c, 0.95)), (-0.85, c, g(c, 0.95))], SOMBRE, (0, 0, 1))
        for s, w in ((-c, -1), (c, 1)): plan([(-0.85, s, g(s, 0.17)), (0.85, s, g(s, 0.17)), (0.85, s, g(s, 0.95)), (-0.85, s, g(s, 0.95))], SOMBRE, (0, w, 0))

    def construire(self):
        self.lot('funiculaire'); self.voie(); self.gare(False); self.gare(True); self.lot('cabines'); self.cabine()
