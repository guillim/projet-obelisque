"""T825, étape 3 : la Sainte-Chapelle en relief peint, et les piliers sculptés de la grille de la cour du Mai (docs/lieux/fiche.md, « Fleuve »).

    cite.chapelle {pose}           au-dessus de `SOL` ; le bas nu et l'ombre sont dans `palais_cite.py`
    cite.piliers [{centre, cote, haut}]   pilier sculpté : table, chapiteau, corniche, urne fleurie ; le solide reste celui de `masses`

Un seul maillage, un seul appel de plus, sur la planche de `sainte_chapelle_atlas.py` et le matériau `ajoure` (sans lumière du jeu : ciel, soleil, creux sont dans
la couleur des sommets). Du sol on ne voit que le chevet et le flanc nord, au-dessus de 18 m environ (calcul depuis les 11 888 poses du lieu) : le bas, le porche et la
rose de l'ouest restent des murs nus. (u, v) : u vers le chevet, v vers le nord."""
import math

import sainte_chapelle_atlas as SA
from repere import Repere
from zones_outils import Maille

# teinte du matériau sans lumière, calée à l'écran sur la pierre voisine du Palais ; part du ciel gardée à l'ombre
SOLEIL, CIEL = (1.19, 1.08, 1.00), (0.69, 0.73, 0.79)
EGOUT, FAITE, NU, SAILLIE, PAS, ABSIDE, SOL = 30.0, 42.5, 5.8, 2.7, 27.0 / 4, 27.0, 10.6
FLECHE = 21.3
PLOMB, STATUE = (0.40, 0.45, 0.54), (1.3, 1.3, 1.3)      # teintes de la flèche : `nu` et `pinacle` sont peints en pierre
unit = lambda x, y, z=0.0: tuple(q / (math.sqrt(x * x + y * y + z * z) or 1.0) for q in (x, y, z))


class SainteChapelle:
    def __init__(self, FL):
        import zones_outils as ZO
        self.FL, self.s = FL, ZO.VERS_SOLEIL; self.M = Maille({'position': 3, 'normal': 3, 'uv': 2, 'color': 3})

    # --------------------------------------------------------------- briques
    def jour(self, n, ao, ton):
        """Ciel et soleil sur une face de normale `n` (repère du lieu) ; à l'ombre, le côté qui regarde le boulevard clair reçoit un peu plus que l'autre."""
        h = math.hypot(self.s[0], self.s[1]); nl = max(0.0, sum(a * b for a, b in zip(n, self.s))) / h; cote = 0.90 + 0.14 * n[2] + 0.13 * (n[0] * 0.75 - n[1] * 0.66)
        return [min(2.0, (c * ao * cote + (1 - c) * nl * (0.4 + 0.6 * ao)) * s * t) for c, s, t in zip(CIEL, SOLEIL, ton)]

    def face(self, P, nom, n, ab=((0, 0), (1, 0), (1, 1), (0, 1)), ao=(1, 1, 1, 1), ton=(1, 1, 1), double=False):
        """Triangle ou quadrilatère (u, v, z) du repère courant ; `n` : son dehors ; `ab` : place dans le morceau ; `double` : l'envers aussi, plus sombre."""
        R = self.R; Q = [(*R.p(p[0], p[1]), p[2]) for p in P]; m = (*R.v(n[0], n[1]), n[2]); m = unit(*m)
        for s, k in ((1, 1.0), (-1, 0.72))[:2 if double else 1]: N = tuple(s * q for q in m); self.M.face(Q, N, uv=[SA.uv(nom, *q) for q in ab], color=[self.jour(N, a * k, ton) for a in ao])

    def mur(self, a, b, z0, z1, nom, d=0.0, d1=None, st=(0, 1), bt=(0, 1), ao=(1, 1), ton=(1, 1, 1), double=False):
        """Panneau de `a` à `b`, dehors à droite, avancé de `d` (de `d1` en haut) ; `ao` : pied, tête."""
        l = math.dist(a, b); n = ((b[1] - a[1]) / l, (a[0] - b[0]) / l); d1 = d if d1 is None else d1; p = lambda q, e, z: (q[0] + n[0] * e, q[1] + n[1] * e, z)
        self.face([p(a, d, z0), p(b, d, z0), p(b, d1, z1), p(a, d1, z1)], nom, (n[0], n[1], (d - d1) / (z1 - z0)), ((st[0], bt[0]), (st[1], bt[0]), (st[1], bt[1]), (st[0], bt[1])), (ao[0], ao[0], ao[1], ao[1]), ton, double)

    def prisme(self, u, v, r0, r1, z0, z1, n, nom, tour=0.0, ao=(1, 1), ton=(1, 1, 1), double=False, st=(0, 1), bt=(0, 1)):
        P = [(math.cos(tour + 2 * math.pi * i / n), math.sin(tour + 2 * math.pi * i / n)) for i in range(n + 1)]
        for p, q in zip(P, P[1:]):
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (r0 - r1) / (z1 - z0)); H = [(u + q[0] * r1, v + q[1] * r1, z1), (u + p[0] * r1, v + p[1] * r1, z1)] if r1 > 1e-3 else [(u, v, z1)]
            A = [(st[1], bt[1]), (st[0], bt[1])] if r1 > 1e-3 else [(0.5, bt[1])]; self.face([(u + p[0] * r0, v + p[1] * r0, z0), (u + q[0] * r0, v + q[1] * r0, z0), *H], nom, m, [(st[0], bt[0]), (st[1], bt[0]), *A], (ao[0], ao[0], *[ao[1]] * len(H)), ton, double)

    def ecran(self, u, v, a, w, z0, z1, nom, ton=(1, 1, 1), st=(0, 1), bt=(0, 1), ao=(1, 1)):
        """Découpe dressée au point (u, v), large de `w` dans la direction `a`, vue des deux côtés."""
        c, s = math.cos(a) * w / 2, math.sin(a) * w / 2; self.face([(u - c, v - s, z0), (u + c, v + s, z0), (u + c, v + s, z1), (u - c, v - s, z1)], nom, (s, -c, 0), ((st[0], bt[0]), (st[1], bt[0]), (st[1], bt[1]), (st[0], bt[1])), (ao[0], ao[0], ao[1], ao[1]), ton, True)

    def pinacle(self, u, v, a, z, k=1.0, ton=(1, 1, 1)):
        """Fût à quatre gâblets, flèche à crochets : deux découpes en croix lui donnent son profil de partout."""
        r = 0.60 * k * math.sqrt(2); self.prisme(u, v, r, r, z, z + 3.0 * k, 4, 'pinacle', a + math.pi / 4, (0.85, 1), ton, bt=(0, 1)); y = z + 1.95 * k; self.prisme(u, v, 0.50 * k, 0.05, y, y + 4.0 * k, 4, 'pointe', a + math.pi / 4, (0.7, 1.05), ton, st=(0.36, 0.64), bt=(0.02, 0.8))
        for i in (0, 1): self.ecran(u, v, a + math.pi / 4 + i * math.pi / 2, 1.9 * k, y, y + 4.7 * k, 'pointe', ton)

    # --------------------------------------------------------------- la chapelle
    def chapelle(self, R):
        self.R = R; C = [(0, -NU), *[(PAS * i, -NU) for i in range(1, 5)], (31.3, -4.5), (33.8, -1.7), (33.8, 1.7), (31.3, 4.5), *[(PAS * i, NU) for i in range(4, 0, -1)], (0, NU)]; self.C = C
        for a, b in zip(C, C[1:]): self.travee(a, b)
        for i, (u, v) in enumerate(C[1:-1]): self.contrefort(u, v)
        self.comble(); self.ouest(); self.fleche(); self.archange(ABSIDE - 0.2, FAITE + 0.2)

    def dehors(self, u, v):
        if u <= ABSIDE: return (0.0, -1.0 if v < 0 else 1.0)
        l = math.hypot(u - ABSIDE, v); return ((u - ABSIDE) / l, v / l)

    def travee(self, a, b):
        """Une travée : la baie au fond, le gâble à jour 80 cm devant, l'intrados de l'archivolte entre les deux, corniche à crochets et balustrade."""
        l = math.dist(a, b); g = 'gable4' if l > 5 else 'gable2'; t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); e = 0.62 if l > 5 else 0.42; p = lambda q, s: (q[0] + t[0] * s, q[1] + t[1] * s); a, b = p(a, e), p(b, -e); w = l - 2 * e
        self.mur(a, b, SOL, SOL + 18.0, 'baie4' if l > 5 else 'baie2', ton=(1.12, 1.12, 1.12)); self.mur(a, b, 22.4, 33.0, g, 0.8, ton=(1.03, 1.03, 1.03))
        n = (t[1], -t[0]); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); r = w / 2 * (0.94 if l > 5 else 0.88); zs = 22.4 if l > 5 else 24.5; k = 1.42 if l > 5 else 1.7; A = self.arc(r, zs, k, 5)
        if l <= 5: A = [(-r, 22.4), *A, (r, 22.4)]
        for (s0, z0), (s1, z1) in zip(A, A[1:]): q = lambda s, d, z: (m[0] + t[0] * s + n[0] * d, m[1] + t[1] * s + n[1] * d, z); dz, ds = z1 - z0, s1 - s0; self.face([q(s0, 0, z0), q(s0, 0.8, z0), q(s1, 0.8, z1), q(s1, 0, z1)], 'nu', (t[0] * dz, t[1] * dz, -ds), ((0, 0), (1, 0), (1, 1), (0, 1)), (0.5, 0.92, 0.92, 0.5))
        c, d = p(a, -e), p(b, e); k = l / 5.4; self.mur(c, d, 28.6, EGOUT, 'mur', 0.0, st=(0, k), ao=(0.55, 0.6)); self.mur(c, d, EGOUT - 1.0, EGOUT, 'corniche', 0.35, 0.62, st=(0, min(1, k)), ao=(0.85, 1))
        self.mur(c, d, EGOUT, EGOUT + 1.25, 'balustrade', 0.55, st=(0, min(1, k)), double=True); N = (n[0] * 0.62, n[1] * 0.62); self.face([(*c, EGOUT), (*d, EGOUT), (d[0] + N[0], d[1] + N[1], EGOUT), (c[0] + N[0], c[1] + N[1], EGOUT)], 'nu', (0, 0, 1), ao=(0.7,) * 4)

    @staticmethod
    def arc(w, zs, k, n):
        R = k * w; t = math.acos((R - w) / R); g = [(-w + R * (1 - math.cos(t * i / n)), zs + R * math.sin(t * i / n)) for i in range(n + 1)]; return g + [(-s, z) for s, z in g[-2::-1]]

    def contrefort(self, u, v):
        """Un contrefort : trois retraits à glacis, larmiers, gargouille, puis son pinacle."""
        n = self.dehors(u, v); t = (-n[1], n[0]); s = SAILLIE if u <= ABSIDE else 2.2; w = 0.62; q = lambda d, e, z: (u + n[0] * d + t[0] * e, v + n[1] * d + t[1] * e, z); f = lambda z: (z - SOL) / 20.0
        for z0, z1, d, d1 in ((SOL, 25.0, s, s - 0.35), (25.6, EGOUT + 0.4, s - 0.35, None)):
            self.face([q(d, -w, z0), q(d, w, z0), q(d, w, z1), q(d, -w, z1)], 'contrefort', (*n, 0), ((0, f(z0)), (1, f(z0)), (1, f(z1)), (0, f(z1))))
            for e in (-1, 1): self.face([q(0, e * w, z0), q(d, e * w, z0), q(d, e * w, z1), q(0, e * w, z1)], 'mur', (t[0] * e, t[1] * e, 0), ((0.3, 0), (0.98, 0), (0.98, 1), (0.3, 1)), (0.62, 0.98, 0.98, 0.62))
            if d1: self.face([q(d + 0.12, -w - 0.08, z1), q(d + 0.12, w + 0.08, z1), q(d1, w, z1 + 0.6), q(d1, -w, z1 + 0.6)], 'nu', (n[0], n[1], 0.8)); self.face([q(d, -w, z1 - 0.18), q(d, w, z1 - 0.18), q(d + 0.12, w + 0.08, z1), q(d + 0.12, -w - 0.08, z1)], 'nu', (n[0], n[1], -0.8), ao=(0.55,) * 4)
            for e in (-1, 1) if d1 else (): self.face([q(0, e * w, z1), q(d, e * w, z1), q(d1, e * w, z1 + 0.6), q(0, e * w, z1 + 0.6)], 'mur', (t[0] * e, t[1] * e, 0), ((0.3, 0), (0.98, 0), (0.9, 0.1), (0.3, 0.1)), (0.62, 0.98, 0.98, 0.62))
        d = s - 0.35; z = EGOUT + 0.4; self.face([q(d + 0.1, -w - 0.1, z), q(d + 0.1, w + 0.1, z), q(0, w + 0.1, z), q(0, -w - 0.1, z)], 'nu', (0, 0, 1)); a = math.atan2(n[1], n[0]); self.pinacle(*q(d - 0.62, 0, 0)[:2], a, z)
        # gargouille : un corps qui s'amincit et relève la tête
        T = [(d - 0.2, 0.24, EGOUT - 0.75, 0.50), (d + 0.85, 0.15, EGOUT - 0.55, 0.32), (d + 1.35, 0.13, EGOUT - 0.42, 0.34), (d + 1.55, 0.05, EGOUT - 0.5, 0.14)]
        for (x, r, y, h), (x1, r1, y1, h1) in zip(T, T[1:]):
            for e in (-1, 1): self.face([q(x, e * r, y), q(x1, e * r1, y1), q(x1, e * r1, y1 + h1), q(x, e * r, y + h)], 'nu', (t[0] * e, t[1] * e, 0), ao=(0.6, 0.6, 1, 1))
            self.face([q(x, -r, y), q(x, r, y), q(x1, r1, y1), q(x1, -r1, y1)], 'nu', (0, 0, -1), ao=(0.5,) * 4)

    def comble(self):
        """Comble de plomb à deux pans et croupe à pans, sa crête à jour."""
        for s in (-1, 1):
            for i in range(4): k = 1.9; a, b = PAS * i, PAS * (i + 1); m = lambda z: NU * (FAITE - z) / (FAITE - EGOUT); self.pans(a, b, s, k, m)
        A = [c for c in self.C if c[0] > 26.9]
        for a, b in zip(A, A[1:]):
            z = 36.5; f = (FAITE - z) / (FAITE - EGOUT); p, q = [(ABSIDE + (c[0] - ABSIDE) * f, c[1] * f, z) for c in (a, b)]; n = ((a[0] + b[0]) / 2 - ABSIDE, (a[1] + b[1]) / 2, 2.6); l = math.dist(a, b) / 5.4
            self.face([(*a, EGOUT), (*b, EGOUT), q, p], 'toit', n, ((0, 0), (l, 0), (l * (1 + f) / 2, 0.95), (l * (1 - f) / 2, 0.95)), (0.72, 0.72, 1, 1)); self.face([p, q, (ABSIDE, 0, FAITE)], 'toit', n, ((0.1, 0), (0.1 + l * f, 0), (0.1 + l * f / 2, 0.95)), (1, 1, 1.05))
        for i in range(5): self.ecran(5.4 * i + 2.7, 0, 0, 5.4, FAITE - 0.12, FAITE + 0.85, 'crete')

    def pans(self, a, b, s, k, m):
        for z0, z1 in ((EGOUT, 36.5), (36.5, FAITE)): self.face([(a, s * m(z0), z0), (b, s * m(z0), z0), (b, s * m(z1), z1), (a, s * m(z1), z1)], 'toit', (0, s, NU / (FAITE - EGOUT)), ((0, 0), (1, 0), (1, 0.98), (0, 0.98)), (0.72, 0.72, 1, 1) if z0 < 31 else (1, 1, 1.05, 1.05))

    def ouest(self):
        """Pignon et deux tourelles de l'ouest : leur haut dépasse seul du comble."""
        self.face([(0, -NU, SOL), (0, NU, SOL), (0, NU, EGOUT), (0, 0, FAITE + 0.8), (0, -NU, EGOUT)], 'nu', (-1, 0, 0), ((0, 0), (1, 0), (1, 0.5), (0.5, 1), (0, 0.5)), (1,) * 5)
        self.face([(0.3, NU, EGOUT), (0.3, -NU, EGOUT), (0.3, 0, FAITE + 0.8)], 'nu', (1, 0, 0), ((0, 0), (1, 0), (0.5, 1)), (0.7, 0.7, 1))
        for s in (-1, 1):
            x, y, o = 0.6, s * 6.4, math.pi / 8; self.prisme(x, y, 1.75, 1.7, SOL, 33.0, 8, 'contrefort', o, bt=(0.32, 1)); self.prisme(x, y, 1.62, 1.6, 33.0, 38.6, 8, 'pinacle', o, (0.8, 1), bt=(0, 0.56)); self.prisme(x, y, 1.85, 1.85, 38.4, 39.2, 8, 'corniche', o, st=(0, 0.25)); self.prisme(x, y, 1.62, 0.05, 39.2, 45.4, 8, 'mur', o, (0.85, 1.05), st=(0.2, 0.5))
            for i in range(4): self.aretes(x, y, 1.62, 0.05, 39.2, 45.4, o + i * math.pi / 4, 1, (1.55, 1.62, 1.6))
            self.ecran(x, y, 0.0, 0.7, 45.2, 46.0, 'pointe', bt=(0.78, 1), st=(0.3, 0.7)); self.ecran(x, y, math.pi / 2, 0.7, 45.2, 46.0, 'pointe', bt=(0.78, 1), st=(0.3, 0.7))

    def aretes(self, u, v, r0, r1, z0, z1, a, n, ton=(1, 1, 1), l=0.34):
        """Deux files de crochets opposées sur les arêtes d'une pyramide, vues des deux côtés."""
        for s in (-1, 1):
            c, q = s * math.cos(a), s * math.sin(a)
            for i in range(n):
                e, f = i / n, (i + 1) / n; R = lambda t: r0 + (r1 - r0) * t; Z = lambda t: z0 + (z1 - z0) * t; self.face([(u + c * R(e), v + q * R(e), Z(e)), (u + c * (R(e) + l), v + q * (R(e) + l), Z(e)), (u + c * (R(f) + l * 0.7), v + q * (R(f) + l * 0.7), Z(f)), (u + c * R(f), v + q * R(f), Z(f))], 'crochets', (q, -c, 0), ((0.03, 0), (1, 0), (1, 1), (0.03, 1)), ton=ton, double=True)

    def fleche(self):
        """Souche ceinte d'apôtres, deux étages à jour, clochetons reliés par de petits arcs, anges, aiguille à crochets : 42,5 à 75,75 m."""
        u, o = FLECHE, math.pi / 8; k = 2 * math.sin(o); K = [o + i * math.pi / 4 for i in range(8)]
        self.prisme(u, 0, 1.9 / k, 1.9 / k, 36.9, 40.0, 8, 'nu', o, (0.7, 0.9), PLOMB); self.prisme(u, 0, 1.9 / k, 1.9 / k, 40.0, 45.0, 8, 'souche', o, (0.8, 1), (1.15, 1.15, 1.15)); self.prisme(u, 0, 1.9 / k + 0.25, 1.55 / k, 45.0, 45.6, 8, 'nu', o, ton=PLOMB); self.prisme(u, 0, 0.42, 0.42, 45, 57, 4, 'nu', ao=(0.7, 0.7), ton=(0.30, 0.31, 0.33))
        self.prisme(u, 0, 1.55 / k, 1.55 / k, 45.5, 51.9, 8, 'etage1', o, ton=(1.2, 1.2, 1.2), double=True); self.prisme(u, 0, 1.55 / k, 1.2 / k, 50.0, 50.9, 8, 'nu', o, ton=PLOMB); self.prisme(u, 0, 1.2 / k, 1.2 / k, 50.8, 56.4, 8, 'etage2', o, ton=(1.2, 1.2, 1.2), double=True)
        self.prisme(u, 0, 1.0 / k, 0.05, 54.6, 74.2, 8, 'aiguille', o, (1.0, 1.25)); self.ecran(u, 0, math.pi / 2, 1.2, 74.0, 75.75, 'croix'); self.ecran(u, 0, 0, 1.2, 74.0, 75.75, 'croix'); [self.aretes(u, 0, 1.0 / k, 0.05, 54.6, 74.2, a, 4, l=0.40) for a in K[:4]]
        for i, a in enumerate(K):
            c, s = math.cos(a), math.sin(a); x, y = u + 2.95 * c, 2.95 * s; self.pinacle(x, y, a, 44.4, 0.62, (0.50, 0.56, 0.66)); self.prisme(x, y, 0.30, 0.52, FAITE - abs(y) * (FAITE - EGOUT) / NU - 0.5, 44.4, 4, 'nu', a + math.pi / 4, (0.7, 1), PLOMB)
            self.face([(u + 2.6 * c, 2.6 * s, 46.0), (u + 2.6 * c, 2.6 * s, 46.5), (u + 2.0 * c, 2.0 * s, 48.3), (u + 2.0 * c, 2.0 * s, 47.6)], 'nu', (-s, c, 0), ton=PLOMB, double=True)
            self.ecran(u + 1.62 * c, 1.62 * s, a + math.pi / 2, 0.62, 56.0, 57.9, f'apotre{(i + 1) % 4}', STATUE)
            m = a + o
            for j in (-0.55, 0.55) if i % 2 else (0,): x, y = u + 2.55 * math.cos(m) - j * math.sin(m), 2.55 * math.sin(m) + j * math.cos(m); self.ecran(x, y, m + math.pi / 2, 0.8, 42.6, 45.0, f'apotre{(i + (j > 0)) % 4}', STATUE)

    def archange(self, u, z):
        """La statue du chevet, tournée vers le levant ; une seconde découpe, de profil, lui donne du corps."""
        self.prisme(u, 0, 0.5, 0.42, z - 0.9, z, 8, 'nu', ton=PLOMB); n, h = 6, 4.2
        for i in range(n):
            a, b = i / n, (i + 1) / n; f = lambda t: 0.42 * math.exp(-((t - 0.5) / 0.16) ** 2) - 0.25 * abs(t - 0.5)
            for s in (1, -1): self.face([(u + s * f(a), (a - 0.5) * 3.4, z), (u + s * f(b), (b - 0.5) * 3.4, z), (u + s * f(b), (b - 0.5) * 3.4, z + h), (u + s * f(a), (a - 0.5) * 3.4, z + h)], 'ange', (s, -s * (f(b) - f(a)) * 6, 0), ((a, 0), (b, 0), (b, 1), (a, 1)), ton=STATUE)

    # --------------------------------------------------------------- grille de la cour du Mai
    def pilier(self, g):
        """Pilier sculpté autour du poteau nu de `masses` : socle, fût à tables, chapiteau de feuilles, entablement, urne fleurie."""
        x, y = self.FL.l(g['centre']); a, b = self.FL.l((0, 0)), self.FL.l((1, 0)); self.R = Repere(None, x, y, math.atan2(b[1] - a[1], b[0] - a[0]) + math.radians(g.get('cap', 0))); r2 = math.sqrt(2); e, h = g['cote'] / 2, g['haut']; o = math.pi / 4
        # un seul profil continu, du sol au dé de l'urne : (débord, z, ombre), et la matière du tronçon qui y monte
        z = h - 1.0; T = [(0.17, 0, 0.62, ''), (0.17, 0.78, 0.95, 'nu'), (0.07, 0.86, 1.05, 'nu'), (0.02, 0.98, 0.9, 'nu'), (0.02, z, 1.0, 'pilier'), (0.10, z + 0.36, 1.0, 'feuilles'), (0.14, z + 0.38, 0.6, 'nu'), (0.14, z + 0.60, 0.85, 'nu'), (0.34, z + 0.78, 0.7, 'nu'), (0.38, z + 0.82, 1.02, 'nu'), (0.38, h, 1.05, 'nu'), (0.34 - e, h + 0.16, 1.05, 'nu')]
        for (r0, z0, a0, _), (r1, z1, a1, nom) in zip(T, T[1:]): self.prisme(0, 0, (e + r0) * r2, (e + r1) * r2, z0, z1, 4, nom, o, (a0, a1), bt=(0, 1) if nom != 'nu' else (0, max(0.05, min(1, (z1 - z0) / 1.4))))
        # denticules
        for k in range(4):
            c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
            for i in range(7): t = (i - 3) * 0.19; d = e + 0.26; q = lambda p, z_: (c * d - s * p, s * d + c * p, z_); self.face([q(t - 0.055, z + 0.60), q(t + 0.055, z + 0.60), q(t + 0.055, z + 0.73), q(t - 0.055, z + 0.73)], 'nu', (c, s, 0), ((0, 0), (0.1, 0), (0.1, 0.1), (0, 0.1)), (1.05,) * 4)
        # urne : profil tourné, puis fleurs et flamme dorée
        P = [(0.30, 0.10), (0.30, 0.22), (0.14, 0.30), (0.12, 0.42), (0.36, 0.66), (0.44, 0.92), (0.42, 1.06), (0.30, 1.16), (0.36, 1.24), (0.20, 1.34), (0.10, 1.50), (0.16, 1.62), (0.02, 1.86)]; O = [0.95, 1.05, 0.7, 0.62, 0.8, 1.02, 1.0, 0.7, 1.05, 1.0, 0.75, 1.0, 1.1]
        for i, ((r0, z0), (r1, z1)) in enumerate(zip(P, P[1:])): self.prisme(0, 0, r0, r1, h + z0, h + z1, 10, 'croix' if i > 8 else 'nu', 0, (O[i], O[i + 1]), st=(0.46, 0.54) if i > 8 else (0, 0.3), bt=(0.06, 0.18) if i > 8 else (0, 0.2))
        for k in range(4): a = o + k * math.pi / 2; self.ecran(0.40 * math.cos(a), 0.40 * math.sin(a), a + math.pi / 2, 0.7, h + 0.62, h + 1.0, 'feuilles', st=(0.1, 0.6))

    # --------------------------------------------------------------- sorties
    def mailles(self, nom): return [dict(nom=nom + '-chapelle', mat='z-chapelle', m=self.M)] if self.M.tri() else []

    def mats(self): return [dict(nom='z-chapelle', base='ajoure', tex={'map': 'sainte-chapelle'})] if self.M.tri() else []

    def textures(self): return SA.textures() if self.M.tri() else []
