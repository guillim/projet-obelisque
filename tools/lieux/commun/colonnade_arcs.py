"""T823, étape 6 : le corps de Saint-Germain-l'Auxerrois derrière sa façade, ses arcs-boutants à deux volées, et les barrières des pelouses.
Le corps est tourné de 6,5° par rapport à la façade (plan du relevé) : il se dessine dans son repère, `s` vers le chevet, `t` vers le nord, axe de la nef à t = 0.
Plan [M], hauteurs lues sur photo à un ou deux mètres près [P], flanc nord et chevet supposés pareils [S] : docs/details-colonnade.md, « Étape 6 »."""
import copy, math

from colonnade_eglise import CORNICHE, EG, LARMIER, Pan, brise
from repere import Repere

A = math.radians(6.5); CA, SA, U0 = math.cos(A), math.sin(A), 47.0
NEF, PILE, CULEE, MUR = 6.0, 10.4, 17.5, 17.6                                      # à partir de l'axe : mur de la nef, pile, culée, mur des chapelles (m)
TRAVEES = [3.6 + 6.25 * i for i in range(4)]                                       # les quatre arcs de la nef, lus sur le plan et l'orthophoto
CHOEUR = [46.0, 51.0, 56.0]
BRAS = (27.8, 36.6)                                                                # le transept
VERT, KERB = (26, 52, 44), (196, 186, 164)
MEMORIAL = [(23.0, -36.4), (20.2, -36.4), (20.3, -32.8), (17.8, -32.7), (17.6, -18.2), (19.8, -18.3), (19.8, -4.7), (17.5, -4.7), (17.4, 2.7), (27.1, 2.6), (27.0, -8.9), (22.8, -8.9)]
CALDAGUES = [(26.9, 15.9), (17.4, 16.0), (17.3, 22.8), (19.7, 22.8), (19.6, 36.5), (17.4, 36.6), (15.4, 42.6), (10.6, 46.8), (10.5, 54.0), (22.5, 54.1), (22.7, 27.1), (26.9, 27.1)]


def monde(s, t): return (U0 + s * CA - t * SA, EG + s * SA + t * CA)


def corps_de(M):
    """Les masses de la place, vues du repère tourné de l'église. Ce qui regarde le chevet ne se voit jamais de la place."""
    C = copy.copy(M); C.fond = -1e9; C.vers = lambda p: (*monde(p[0], p[1]), p[2]), lambda n: (n[0] * CA - n[1] * SA, n[0] * SA + n[1] * CA, n[2]); return C


class Arcs:
    def ombres_corps(self):
        """Volumes d'ombre par tranches droites, un peu en retrait du corps tourné ; l'ombre au sol suit le vrai contour."""
        for s0, s1, a, b, h in ((2.4, 74.0, -MUR, -6.2, 9.7), (0.6, 74.0, 6.2, 19.3, 11.7), (1.5, 63.0, -5.9, 5.9, 19.8), (1.5, 60.0, -3.0, 3.0, 23.0), (BRAS[0], BRAS[1], -17.3, 19.2, 19.8)):
            k = max(1, round((s1 - s0) / 9))
            for i in range(k):
                c, d = s0 + (s1 - s0) * i / k, s0 + (s1 - s0) * (i + 1) / k; q = [monde(x, t) for x in (c, d) for t in (a, b)]
                x0, x1, y0, y1 = max(q[0][0], q[1][0]), min(q[2][0], q[3][0]) + (0.0 if i == k - 1 else 0.6), max(q[0][1], q[2][1]) + 0.05, min(q[1][1], q[3][1]) - 0.05
                if x1 > x0 and y1 > y0: self.O.boite(x0, y0, x1, y1, 0, h)
            self.ombre_poly([monde(s0, a), monde(s1, a), monde(s1, b), monde(s0, b)], h)

    def corps(self, M):
        e, C = 'mur-e', corps_de(M)
        def pente(Q, n, piece='toit'): q = math.sqrt(sum(a * a for a in n)); C.face(Q, tuple(a / q for a in n), piece, [(0, 0), (1, 0), (1, 1), (0, 1)][:len(Q)])
        # la nef et son comble, du pignon à l'abside à cinq pans
        fin, H = 58.3, 20.0
        for s0, s1, k in ((0.8, BRAS[0], 4), (BRAS[1], fin, 4)): C.mur((s0, -NEF), (s1, -NEF), 9.8, H, 'ogive', nb=k); C.mur((s1, NEF), (s0, NEF), 11.0, H, 'ogive', nb=k)
        r = 6.45; bout = [(fin + (r * math.sin(a) if i not in (0, 5) else 0), -r * math.cos(a)) for i, a in enumerate(math.pi * i / 5 for i in range(6))]
        for y in (-1, 1):
            G = (47.5 - U0 + y * r * SA) / CA, y * r, 19.9
            for a, b in (((G, (0.52, 0.0, 26.3)), ((BRAS[0], y * r, 19.9), (BRAS[0], 0.0, 26.3))), (((BRAS[0], y * r, 19.9), (BRAS[0], 0.0, 26.3)), ((fin, y * r, 19.9), (fin, 0.0, 26.3)))): pente([a[0], b[0], b[1], a[1]], (0, y, 1))
            self.suivre(C, [(0.8, -r + 0.4), (BRAS[0], -r + 0.4)] if y < 0 else [(BRAS[0], r - 0.4), (0.8, r - 0.4)], 19.5, LARMIER, e)
        for a, b in zip(bout, bout[1:]): n = (b[1] - a[1], a[0] - b[0]); C.mur(a, b, 9.8, H, 'ogive', nb=1); pente([(*a, 19.9), (*b, 19.9), (fin, 0.0, 26.3)], (*n, math.hypot(*n)))
        # les bras du transept : pignon percé, comble à la hauteur de celui de la nef
        a, b = BRAS; m = (a + b) / 2; T = 18.4
        for y in (-1, 1):
            C.mur(*(((a, -NEF), (a, -T)) if y < 0 else ((a, T), (a, NEF))), 9.8, H, e); p = Pan(C, *(((a, -T), (b, -T)) if y < 0 else ((b, T), (a, T))), e); g = [(0.0, H), (p.L / 2, 26.4), (p.L, H)]; p.rect(0, p.L, 0, H); p.poly(g); p.rampants(g); p.image(1.9, 6.9, 8.2, 17.2, 'ogive', 0.06)
            for q in (a, b): pente([(q, y * T, 19.9), (q, 0.0, 19.9), (m, 0.0, 26.35), (m, y * T, 26.35)], (1 if q == b else -1, 0, 0.7))
            for q in (a + 0.5, b - 0.5): self.aiguille(C, q, y * (T - 0.1), 1.0, 19.6, 21.6, 24.6)
        # bas-côtés et chapelles : au sud 9,8 m, au nord les 12 m déjà dessinés
        for y, z in ((-1, 9.8), (1, 11.9)):
            d = z - 9.8; s0 = 2.3 if y < 0 else 0.9
            for i, s in enumerate(TRAVEES):
                f = TRAVEES[i + 1] if i < 3 else BRAS[0]; q = ((s + 0.6, y * MUR), (f - (0.6 if i < 3 else 0), y * MUR)); C.mur(*(q if y < 0 else q[::-1]), 0, z, 'ogive', nb=1); self.arc(C, s, y, d)
            pente([(s0, y * PILE, z + 0.9), (BRAS[0], y * PILE, z + 0.9), (BRAS[0], y * NEF, z + 2.6), (s0, y * NEF, z + 2.6)], (0, y * 0.4, 1))
            for t0, t1 in ((PILE + 0.8, 13.6), (16.2, 13.6)): pente([(s0 + 0.5, y * t0, z), (BRAS[0], y * t0, z), (BRAS[0], y * t1, z + 4.2), (s0 + 0.5, y * t1, z + 4.2)], (0, y * (t0 - t1), 1.6))
            C.plat(s0, *sorted((y * 16.2, y * MUR))[:1], BRAS[0], sorted((y * 16.2, y * MUR))[1], z, e, pas=16.0)
        # le mur du couchant des chapelles du sud, sa grande baie, sa balustrade et son pignon
        W = Pan(C, (2.3, -9.0), (2.3, -MUR), e); t = brise(4.5, 1.75, 2.9, 5.4, 2.7); W.mur(0, 9.8, [t]); W.creux(t, 0.5, 0.2, 'verr'); W.archivolte(t, 0.34, 0.18, pied=0.4); self.suivre(C, [(2.3, -9.0), (2.3, -MUR), (BRAS[0], -MUR)], 9.45, CORNICHE, e); self.suivre(C, [(2.3, -9.0), (2.3, -MUR)], 2.3, LARMIER, e)
        self.garde(C, (2.1, -9.0), (2.1, -MUR - 0.2), 9.9, 1.0, 'bal-g', e); self.garde(C, (2.3, -MUR - 0.2), (BRAS[0], -MUR - 0.2), 9.9, 1.0, 'bal-g', e)
        for x, y, z in ((2.7, -1, 9.8), (1.3, 1, 11.9)):
            p = Pan(C, (x, y * 13.6 + 2.9), (x, y * 13.6 - 2.9), e); g = [(0.0, z), (0.0, z + 0.7), (2.9, z + 4.9), (5.8, z + 0.7), (5.8, z)]; p.poly(g); p.rampants(g[1:4], 0.35, 0.2); self.fleuron(C, x, y * 13.6, z + 4.8, 1.3)
        M.mur((47.0, -31.5), (50.9, -31.1), 0, 9.9, e)
        # le chœur : des volées d'un seul jet, puis les chapelles basses du chevet
        tour = [(BRAS[1], -T), (66.5, -T), (74.4, -13.6), (75.0, 6.6), (73.5, 14.6), (66.5, 19.2), (BRAS[1], 19.2)]
        for a, b in zip(tour, tour[1:]): C.mur(a, b, 0, 9.8, 'ogive', nb=max(1, round(math.dist(a, b) / 6)))
        for i in range(1, 6): C.face([(*tour[0], 9.8), (*tour[i], 9.8), (*tour[i + 1], 9.8)], (0, 0, 1), 'toit', [(0, 0), (1, 0), (1, 1)])
        for s in [41.0, *CHOEUR]:
            for y in (-1, 1) if s > 45 else (1,): self.volee(C, (s, y * NEF), (s, y * 15.6), 16.8, 12.6, 9.8); self.pointe(C, s, y * 16.2, 1.1, 9.8, 13.0, 15.8)
        for i in range(1, 5): a = math.pi * i / 5; d = (math.sin(a), -math.cos(a)); g, h = [(fin + q * d[0], q * d[1]) for q in (6.3, 13.4)]; self.volee(C, g, h, 16.8, 12.2, 9.8); self.pointe(C, *h, 1.0, 9.8, 12.6, 15.2)

    @staticmethod
    def aiguille(C, s, t, w, z0, z1, zp, e='mur-e'):
        """Pinacle à crochets : fût à arcature, gâble évasé, flèche mince dont trois rangs de crochets dentellent le profil, fleuron."""
        a = math.pi / 4; r = w / 2 / math.cos(a); h = zp - z1; C.prisme(s, t, r, r, z0, z1, 4, 'pina', a); C.prisme(s, t, r * 1.18, r * 0.72, z1, z1 + 0.16 * h, 4, e, a)
        for i, (za, zb) in enumerate(((0.1, 0.42), (0.38, 0.66), (0.62, 0.9))): C.prisme(s, t, r * (0.86 - 0.2 * i), r * (0.42 - 0.13 * i), z1 + za * h, z1 + zb * h, 4, e, a)
        C.prisme(s, t, r * 0.34, 0.02, z1 + 0.88 * h, zp, 4, e)

    @staticmethod
    def pointe(C, s, t, w, z0, z1, zp): r = w * 0.7; C.prisme(s, t, r, r, z0, z1, 4, 'pina', math.pi / 4); C.prisme(s, t, r, 0.03, z1, zp, 4, 'mur-e', math.pi / 4)

    @staticmethod
    def volee(C, a, b, za, zb, z0, e=0.3):
        """Mur rampant plein, sa couverture en dos d'âne coupé."""
        for p, q, s in ((a, b, 1), (b, a, -1)):
            P = Pan(C, p, q, 'mur-e'); z = (za, zb) if s > 0 else (zb, za)
            if P.n[0] * CA - P.n[1] * SA < 0.6: P.poly([(0, z0), (P.L, z0), (P.L, z[1]), (0, z[0])], e)
        l = math.dist(a, b); n = (-(b[1] - a[1]) / l * (e + 0.06), (b[0] - a[0]) / l * (e + 0.06)); k = (za - zb) / l; q = math.hypot(1, k); C.face([(a[0] - n[0], a[1] - n[1], za), (b[0] - n[0], b[1] - n[1], zb), (b[0] + n[0], b[1] + n[1], zb), (a[0] + n[0], a[1] + n[1], za)], ((b[0] - a[0]) / l * k / q, (b[1] - a[1]) / l * k / q, 1 / q), 'mur-e', [(0, 0), (l / 8, 0), (l / 8, 0.1), (0, 0.1)])

    def arc(self, C, s, y, d):
        """Une travée : l'arc évidé de la nef à la pile, la volée basse et son jour, la culée, ses pinacles et sa gargouille. `d` : le nord est plus haut."""
        e, w = 'mur-e', 0.3; n = 6; X0, X1, z0, z1 = NEF, 9.9, 11.7 + d, 16.6 + d; k = (17.7 - 15.6) / (X1 - X0); haut = lambda t: 17.7 + d * 0.6 - k * (t - X0)
        P = [(X0 + (X1 - X0) * math.cos(math.pi / 2 * i / n), z0 + (z1 - z0 - 0.4 * d) * math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]
        for (a, za), (b, zb) in zip(P, P[1:]):
            C.face([(s - w, y * a, za), (s - w, y * b, zb), (s - w, y * b, haut(b)), (s - w, y * a, haut(a))], (-1, 0, 0), e, [(q / 8, (z - 9.6) / 12.8) for q, z in ((a, za), (b, zb), (b, haut(b)), (a, haut(a)))])
            l = math.hypot(b - a, zb - za); C.face([(s - w, y * a, za), (s + w, y * a, za), (s + w, y * b, zb), (s - w, y * b, zb)], (0, -y * (zb - za) / l, -(a - b) / l), e, [(0, 0), (0.08, 0), (0.08, 0.1), (0, 0.1)], '-dos')
        q = math.hypot(1, k); C.face([(s - w - 0.08, y * X0, haut(X0)), (s + w, y * X0, haut(X0)), (s + w, y * X1, haut(X1)), (s - w - 0.08, y * X1, haut(X1))], (0, y * k / q, 1 / q), e, [(0, 0), (0, 0.1), (0.5, 0.1), (0.5, 0)])
        # la pile et son pinacle
        t0, t1 = sorted((y * X1, y * 11.1)); zp = 15.6 + d; C.bloc(s - 0.5, t0, s + 0.5, t1, 9.8 + d, zp, e, 'snoh'); self.aiguille(C, s, y * 10.5, 0.8, zp, zp + 1.4, zp + 4.2)
        # la volée basse : un mur rampant percé d'un jour
        g = lambda t: 14.3 + d - 0.33 * (t - 11.1); b0, b1 = 11.3 + d, 12.6 + d; bas = 9.8 + d
        for Q in ([(11.1, bas), (11.8, bas), (11.8, g(11.8)), (11.1, g(11.1))], [(11.8, bas), (12.5, bas), (12.5, b0), (11.8, b0)], [(11.8, b1), (12.5, b1), (12.5, g(12.5)), (11.8, g(11.8))], [(12.5, bas), (16.2, bas), (16.2, g(16.2)), (12.5, g(12.5))]):
            C.face([(s - w, y * t, z) for t, z in Q], (-1, 0, 0), e, [(t / 8 - 1.3, (z - 9.6) / 12.8) for t, z in Q])
        q = math.hypot(1, 0.33); C.face([(s - w - 0.08, y * 11.1, g(11.1)), (s + w, y * 11.1, g(11.1)), (s + w, y * 16.2, g(16.2)), (s - w - 0.08, y * 16.2, g(16.2))], (0, y * 0.33 / q, 1 / q), e, [(0, 0), (0, 0.1), (0.5, 0.1), (0.5, 0)])
        # la culée : deux ressauts, un larmier, le pinacle en retrait, la gargouille au-dessus de la rue
        o = y * 18.9; t0, t1 = sorted((y * 16.2, o)); zc = 12.2 + d; C.bloc(s - 0.62, t0, s + 0.62, t1, 0, zc, e, 'sno' if y < 0 else 'no'); C.plat(s - 0.7, t0 - 0.08, s + 0.7, t1 + 0.08, zc + 0.12, e); C.mur(*(((s - 0.7, t0 - 0.08), (s + 0.7, t0 - 0.08)) if y < 0 else ((s + 0.7, t1 + 0.08), (s - 0.7, t1 + 0.08))), zc - 0.16, zc + 0.12, e); C.mur((s - 0.7, t1 + 0.08), (s - 0.7, t0 - 0.08), zc - 0.16, zc + 0.12, e)
        self.aiguille(C, s, y * CULEE, 1.05, zc + 0.12, zc + 1.7, zc + 4.7); self.gargouille(C, s, o, 9.9 + d, 0, y, 1.5)

    def arret_corps(self):
        """Le corps arrête le marcheur et la caméra au nu dessiné."""
        self.arret(monde(38.2, -18.9), monde(38.2, 19.2), 72.0, 20.0); self.arret((47.0, -28.6), (51.0, -28.6), 5.8, 9.9)

    # ------------------------------------------------------------ les barrières des pelouses
    def pelouses(self):
        """Bordure de pierre de 28 cm et barrière verte à arceaux : 85 cm sur la place, 50 cm du côté de l'esplanade (photos)."""
        for L in (MEMORIAL, CALDAGUES):
            for a, b in zip(L, L[1:] + L[:1]):
                l = math.dist(a, b); bas = max(a[0], b[0]) < 20.5 and l > 3; self.barriere(a, b, 0.5 if bas else 0.85)

    def barriere(self, a, b, h):
        l = math.dist(a, b); t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); R = Repere(self.F, *a, math.atan2(t[1], t[0])); z = 0.28; R.bloc(-0.16, -0.16, l + 0.16, 0.16, 0, z, KERB, 'hsn'); R.bloc(-0.025, -0.025, 0.025, 0.025, z, z + h - 0.1, VERT, 'snoeh')
        u = l / 0.56; c = z + h; V = lambda r: r / 128
        for z0, z1, r0, r1 in ((c - 0.24, c, 123.5, 106.0), (z + 0.12, c - 0.24, 126.5, 124.0), (z + 0.03, z + 0.12, 119.5, 116.0)):
            for s in (1, -1): self.fer.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], (-t[1] * s, t[0] * s, 0), uv=[(0, V(r0)), (u, V(r0)), (u, V(r1)), (0, V(r1))])
        self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2, 0.16, 'zone-borne', 1.0, *t)
