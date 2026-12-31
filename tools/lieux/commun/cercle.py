"""Le Cercle national des armées (place Saint-Augustin, 1925-1927) et la caserne de la Pépinière qui le touche (T554), d'après photos et relevé
(docs/details-augustin.md, « Édifices notables »). Tout suit un `Chemin`, le pied des façades avec ses deux angles arrondis, la rue à droite du
parcours : bandes de façade, corniches, stores et combles s'y déroulent, `s` en mètres le long du mur. L'avant-corps, ses colonnes et son dôme sont
dessinés droits dans un `Repere`. Sculpture et baies : `atlas_cercle.py` ; `T` est le `Taille` des monuments du lieu (aucun appel de dessin en plus)."""
import math

from repere import Repere, dist_seg

SOL, BAS, NOBLE, HAUT2, PAIRE, CORN, ETAGE, RETRAIT, COMBLE, FAITE = 0.0, 3.6, 6.6, 11.8, 15.2, 17.4, 18.0, 21.0, 24.0, 26.7      # les niveaux, relevés sur photo (m)
A_, B_ = 4.7, 3.8                                                                         # largeur d'une travée à grande baie, d'une travée à œil rond
DEMI, AVANCE = 10.08, 1.84                                                                # l'avant-corps
PORTES, COLONNES, STATUES = (-4.87, 0.0, 4.87), (-8.75, -7.05, -2.43, 2.43, 7.05, 8.75), (-7.05, -2.43, 2.43, 7.05)


class Chemin:
    """Ligne brisée `pts` dont l'angle k est arrondi au rayon `rayons[k]` : `q(s)` rend le point et la normale du côté rue."""
    def __init__(self, pts, rayons, pas=1.4):
        self.S, self.P, self.N, self.rond, s = [], [], [], [], 0.0
        u = [((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)) for a, b in zip(pts, pts[1:])]; ici = pts[0]
        def mettre(p, n, rond): self.S.append(s); self.P.append(p); self.N.append(n); self.rond.append(rond)
        mettre(ici, (u[0][1], -u[0][0]), False); self.angles = []
        for k, r in enumerate(rayons):
            a, b, p = u[k], u[k + 1], pts[k + 1]; tour = math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); t = r * math.tan(abs(tour) / 2); q = (p[0] - a[0] * t, p[1] - a[1] * t); s += math.dist(ici, q)
            m = max(1, round(r * abs(tour) / pas)); g = 1 if tour > 0 else -1; c = (q[0] - a[1] * r * g, q[1] + a[0] * r * g); mettre(q, (a[1], -a[0]), True); d = s
            for j in range(1, m + 1): an = tour * j / m; co, si = math.cos(an), math.sin(an); v = (q[0] - c[0], q[1] - c[1]); n = (a[1], -a[0]); s = d + r * abs(tour) * j / m; mettre((c[0] + v[0] * co - v[1] * si, c[1] + v[0] * si + v[1] * co), (n[0] * co - n[1] * si, n[0] * si + n[1] * co), j < m)
            ici = self.P[-1]; self.angles.append((d, s))
        s += math.dist(ici, pts[-1]); mettre(pts[-1], (u[-1][1], -u[-1][0]), False); self.L = s

    def q(self, s, e=0.0):
        k = max(0, min(len(self.S) - 2, next((i - 1 for i, v in enumerate(self.S) if v > s + 1e-9), len(self.S) - 2))); f = (s - self.S[k]) / (self.S[k + 1] - self.S[k])
        a, b, m, n = self.P[k], self.P[k + 1], self.N[k], self.N[k + 1]; v = (m[0] + (n[0] - m[0]) * f, m[1] + (n[1] - m[1]) * f); h = math.hypot(*v); v = (v[0] / h, v[1] / h)
        return (a[0] + (b[0] - a[0]) * f + v[0] * e, a[1] + (b[1] - a[1]) * f + v[1] * e), v

    def coupes(self, s0, s1): return [s0] + [v for v in self.S if s0 + 0.05 < v < s1 - 0.05] + [s1]

    def tangente(self, s): n = self.q(s)[1]; return (-n[1], n[0])


class Ruban:
    """Façades déroulées le long d'un `Chemin`."""
    def __init__(self, T, C): self.T, self.C = T, C

    def bande(self, s0, s1, z0, z1, nom='pierre', e0=0.0, e1=None, a=(0.0, 1.0), b=(0.0, 1.0), ombre=None):
        """Bande verticale, ou inclinée (`e0` au pied, `e1` en haut : la saillie sur la rue)."""
        e1 = e0 if e1 is None else e1; S = self.C.coupes(s0, s1); d = math.hypot(z1 - z0, e0 - e1); c, k = (z1 - z0) / d, (e0 - e1) / d; f = lambda s: a[0] + (a[1] - a[0]) * (s - s0) / (s1 - s0)
        for u, v in zip(S, S[1:]):
            (p, m), (q, n) = self.C.q(u, e0), self.C.q(v, e0); (r, _), (t, _) = self.C.q(u, e1), self.C.q(v, e1); w = ((m[0] + n[0]) / 2, (m[1] + n[1]) / 2)
            self.T.face([(*p, z0), (*q, z0), (*t, z1), (*r, z1)], (w[0] * c, w[1] * c, k), nom, [(f(u), b[0]), (f(v), b[0]), (f(v), b[1]), (f(u), b[1])], [(m[0] * c, m[1] * c, k), (n[0] * c, n[1] * c, k), (n[0] * c, n[1] * c, k), (m[0] * c, m[1] * c, k)], ombre)

    def suite(self, s0, s1, z0, z1, nom, pas, e0=0.0, e1=None, ombre=None):
        """Le même morceau répété tous les `pas` mètres environ."""
        n = max(1, round((s1 - s0) / pas)); [self.bande(s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n, z0, z1, nom, e0, e1, ombre=ombre) for k in range(n)]

    def plat(self, s0, s1, e0, e1, z, haut=True, nom='marche'):
        S = self.C.coupes(s0, s1)
        for u, v in zip(S, S[1:]): self.T.face([(*self.C.q(u, e0)[0], z), (*self.C.q(v, e0)[0], z), (*self.C.q(v, e1)[0], z), (*self.C.q(u, e1)[0], z)], (0, 0, 1 if haut else -1), nom if haut else 'sous', [(0, 0), (1, 0), (1, 1), (0, 1)])

    def corniche(self, s0, s1, z0, z1, e, nom='corniche', pas=2.4, fond=0.0, bouts=True):
        """Saillie `e` devant le nu `fond` : dessous, face, dessus, et ses deux bouts."""
        self.plat(s0, s1, fond, e, z0, False); self.suite(s0, s1, z0, z1, nom, pas, e); self.plat(s0, s1, fond, e, z1)
        for s, g in ((s0, -1), (s1, 1)) if bouts else (): self.joue(s, g, z0, z1, fond, e)

    def joue(self, s, g, z0, z1, e0, e1, nom='pierre'):
        """Petit côté d'une saillie, tourné vers le début (-1) ou la fin (1) du parcours."""
        t = self.C.tangente(s); p, q = self.C.q(s, e0)[0], self.C.q(s, e1)[0]; self.T.face([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], (t[0] * g, t[1] * g, 0), nom, [(0, 0), (min(1, abs(e1 - e0) / 3), 0), (min(1, abs(e1 - e0) / 3), min(1, (z1 - z0) / 4)), (0, min(1, (z1 - z0) / 4))])

    def relief(self, s, l, z0, z1, e, nom, fond=0.0):
        """Panneau sculpté en saillie, ses côtés de pierre."""
        self.bande(s - l / 2, s + l / 2, z0, z1, nom, e); [self.joue(s + g * l / 2, g, z0, z1, fond, e) for g in (-1, 1)]

    def lucarne(self, s, nb, z, e, prof=1.7):
        """Lucarnes de zinc cintrées, une ou deux, sur le brisis : face découpée sur ses arcs, voûte derrière."""
        p, n = self.C.q(s, e); lucarne(self.T, p, self.C.tangente(s), n, nb, z, prof)


def lucarne(T, p, t, n, nb, z, prof):
    nom, large = (('c-lucarne', 3.5), ('c-simple', 1.7))[nb == 1]; r, seg = 0.84, 4; h = 2.0 if nb == 2 else 2.1; ys = h - 0.85; P = lambda x, y, v: (p[0] + t[0] * x + n[0] * y, p[1] + t[1] * x + n[1] * y, z + v)
    for k in range(nb):
        x0 = (k - (nb - 1) / 2) * 1.62; arc = [(x0 - r, 0.0)] + [(x0 - r * math.cos(math.pi * j / seg), ys + r * math.sin(math.pi * j / seg)) for j in range(seg + 1)] + [(x0 + r, 0.0)]; uv = lambda x, v: (0.5 + x / large, v / h)
        for (a, va), (b, vb) in zip(arc[1:-1], arc[2:-1]): T.face([P(a, 0, 0), P(b, 0, 0), P(b, 0, vb), P(a, 0, va)], (*n, 0), nom, [uv(a, 0), uv(b, 0), uv(b, vb), uv(a, va)])
        for (a, va), (b, vb) in zip(arc, arc[1:]):
            if nb == 2 and (a == b) and (a - x0) * x0 < 0: continue                      # la joue entre les deux arcs ne se voit pas
            d = math.hypot(b - a, vb - va); w = (-(vb - va) / d, (b - a) / d); T.face([P(a, 0, va), P(b, 0, vb), P(b, -prof, vb), P(a, -prof, va)], (t[0] * w[0], t[1] * w[0], w[1]), 'plomb', [(0.2, 0.1), (0.8, 0.1), (0.8, 0.3), (0.2, 0.3)])


def _aile(R, s0, travees, store):
    """Ailes et angles arrondis : `travees` 'A' (grande baie) ou 'B' (baie étroite, œil rond), de `s0` à la fin rendue ; `store` : rangs des travées sous la toile."""
    s = s0
    for i, (g, l) in enumerate(travees):
        a, b, m = s, s + l, s + l / 2; gd = g == 'A'; R.bande(a, b, SOL, BAS, 'c-cafe' if i in store else 'c-boutique'); R.bande(a, b, BAS, NOBLE, 'c-bas', a=(0, 1) if gd else (0.08, 0.92)); R.bande(a, b, NOBLE, HAUT2, 'c-noble-a' if gd else 'c-noble-b'); R.bande(a, b, HAUT2, PAIRE, 'c-arche' if gd else 'c-oculus'); R.bande(a, b, PAIRE, CORN, 'c-paire')
        R.bande(a, b, ETAGE, RETRAIT, 'c-etage', -0.3); R.bande(a, b, RETRAIT, COMBLE, 'c-etage', -1.5); R.lucarne(m, 2 if gd else 1, COMBLE + 0.15, -1.95)
        if not gd:                                                                       # le chapeau sur consoles de la baie étroite
            z = NOBLE + 4.2; R.plat(m - 1.3, m + 1.3, 0, 0.75, z, False); R.bande(m - 1.3, m + 1.3, z, z + 0.28, 'pierre', 0.75, b=(0.1, 0.17)); R.bande(m - 1.3, m + 1.3, z + 0.28, z + 0.62, 'plomb', 0.75, 0.0, a=(0.2, 0.8), b=(0.12, 0.3)); [R.joue(m + q * 1.3, q, z, z + 0.4, 0, 0.75) for q in (-1, 1)]
        if i: R.relief(a, 1.3, PAIRE - 0.1, CORN, 0.24, 'c-trophee')
        if i in store: R.suite(a, b, 2.75, 3.75, 'c-store', 2.4, 2.1, 0.05); R.suite(a, b, 2.35, 2.75, 'c-lambrequin', 1.6, 2.1)
        if i in store and gd: R.bande(m - 1.2, m + 1.2, 2.32, 2.78, 'c-enseigne', 2.14)
        s = b
    return s


def _travee_geante(R, s0, l):
    """Travée à deux colonnes engagées sous un petit fronton cintré : elle tient les bouts de la place et rythme la rue de la Pépinière."""
    a, b, m = s0, s0 + l, s0 + l / 2; R.bande(a, b, SOL, BAS, 'c-boutique'); R.bande(a, b, BAS, NOBLE, 'c-bas'); R.bande(a, b, NOBLE, HAUT2, 'c-noble-a'); R.bande(a, b, HAUT2, PAIRE, 'c-arche'); R.bande(a, b, PAIRE, CORN, 'c-paire'); R.bande(a, b, ETAGE, RETRAIT, 'c-etage', 0.35); R.bande(a, b, RETRAIT, COMBLE, 'c-etage', -0.4); [R.joue(s, g, ETAGE, COMBLE + 0.1, -1.6, 0.35) for s, g in ((a, -1), (b, 1))]
    for s in (a + 0.35, b - 0.35):
        p, n = R.C.q(s, 0.12); t = R.C.tangente(s); Q = [(-0.5, 0.0), (-0.32, 0.36), (0.0, 0.5), (0.32, 0.36), (0.5, 0.0)]
        for z0, z1, k, nom in ((NOBLE + 0.2, 16.1, 1.0, 'c-fut'), (16.1, CORN, 1.28, 'chapiteau')):
            for j, ((x0, y0), (x1, y1)) in enumerate(zip(Q, Q[1:])): d = math.hypot(x1 - x0, y1 - y0); w = ((y0 - y1) / d, (x1 - x0) / d); P = lambda x, y, z, k=1.0: (p[0] + (t[0] * x + n[0] * y) * k, p[1] + (t[1] * x + n[1] * y) * k, z); R.T.face([P(x0, y0, z0), P(x1, y1, z0), P(x1, y1, z1, k), P(x0, y0, z1, k)], (t[0] * w[0] + n[0] * w[1], t[1] * w[0] + n[1] * w[1], 0), nom, [(j / 4, 0), ((j + 1) / 4, 0), ((j + 1) / 4, 1), (j / 4, 1)])
        R.relief(s, 1.5, BAS + 0.6, NOBLE + 0.2, 0.62, 'c-armes'); R.plat(s - 0.75, s + 0.75, 0, 0.62, NOBLE + 0.2)
    p, n = R.C.q(m, -0.4); lucarne(R.T, p, R.C.tangente(m), n, 1, COMBLE - 0.4, 2.4)


def _rue(R, s0, s1):
    """Rue de la Pépinière : travées géantes et groupes de cinq baies, jusqu'au bout du bâtiment."""
    n = max(1, round((s1 - s0 - 5.0) / 19.0)); p = (s1 - s0 - 5.0) / n
    for k in range(n + 1):
        a = s0 + k * p; _travee_geante(R, a, 5.0)
        if k == n: break
        a += 5.0; l = (p - 5.0 - A_) / 2
        for g, x, w in (('c', a, l), ('A', a + l, A_), ('c', a + l + A_, l)):
            R.bande(x, x + w, SOL, BAS, 'c-cafe'); R.bande(x, x + w, BAS, NOBLE, 'c-bas'); R.bande(x, x + w, PAIRE, CORN, 'c-paire'); R.bande(x, x + w, ETAGE, RETRAIT, 'c-etage', -0.3); R.bande(x, x + w, RETRAIT, COMBLE, 'c-etage', -1.5)
            if g == 'A': R.bande(x, x + w, NOBLE, HAUT2, 'c-noble-a'); R.bande(x, x + w, HAUT2, PAIRE, 'c-arche')
            else: R.bande(x, x + w, NOBLE, PAIRE, 'c-cour')
            if k < 2: R.lucarne(x + w / 2, 2 if g == 'A' else 1, COMBLE + 0.15, -1.95); R.suite(x, x + w, 2.9, 3.7, 'c-store', 2.4, 1.3, 0.05); R.suite(x, x + w, 2.55, 2.9, 'c-lambrequin', 1.6, 1.3)
        for x in (a + l, a + l + A_): R.relief(x, 1.3, PAIRE - 0.1, CORN, 0.24, 'c-trophee')


def _horizontales(R, s0, s1, bouts=(True, True)):
    """Balcon, grande corniche et sa balustrade, second retrait, brisis d'ardoise : ils filent d'un bout à l'autre."""
    R.corniche(s0, s1, NOBLE - 0.1, NOBLE + 0.14, 0.4, 'marche', 3.0); R.corniche(s0, s1, CORN, ETAGE, 0.95, bouts=False); R.suite(s0, s1, ETAGE, ETAGE + 0.95, 'c-balustre', 2.2, 0.72)
    R.suite(s0, s1, RETRAIT - 0.02, RETRAIT + 0.95, 'c-balustre', 2.2, -0.1); R.plat(s0, s1, -0.3, -0.1, RETRAIT - 0.02, False); R.suite(s0, s1, COMBLE, FAITE, 'c-ardoise', 3.0, -1.75, -3.6)
    for s, g in ((s0, -1), (s1, 1)): R.joue(s, g, CORN, ETAGE + 0.95, -0.3, 0.95); R.joue(s, g, ETAGE, RETRAIT + 1.0, -1.5, -0.1); R.joue(s, g, RETRAIT, FAITE, -5.0, -1.5)


def _statue(T, x, y, z, k, h=3.7):
    """Figure debout, moulée en anneaux aplatis (tête, épaules, taille, manteau), sans le dos que rien ne montre : elle porte la figure sculptée de l'atlas."""
    nom, marin = (('c-marin', 1), ('c-soldat', 0))[k]; e = h / 4.0
    prof = [(0.44, 0.0), (0.42, 0.5), (0.42, 1.5), (0.5, 2.1), (0.62, 2.72), (0.5, 2.95), (0.16, 3.04), (0.22, 3.3), (0.24, 3.52), (0.1, 3.74)] if marin else [(0.72, 0.0), (0.66, 0.9), (0.56, 1.7), (0.6, 2.4), (0.63, 2.75), (0.48, 2.95), (0.16, 3.05), (0.24, 3.3), (0.27, 3.52), (0.08, 3.8)]
    ang = [math.radians(a) for a in (-205, -160, -115, -65, -20, 25)]; pt = lambda r, t, v: (x + r * e * math.cos(t), y + r * 0.72 * e * math.sin(t), z + v * e)
    for (r0, v0), (r1, v1) in zip(prof, prof[1:]):
        for t0, t1 in zip(ang, ang[1:]): N = lambda t: (0.8 * math.cos(t), math.sin(t), (r0 - r1) / (v1 - v0) * 0.5); U = lambda r, t, v: (0.5 + r * math.cos(t) / 1.7, v / 4.0); m = (t0 + t1) / 2; T.face([pt(r0, t0, v0), pt(r0, t1, v0), pt(r1, t1, v1), pt(r1, t0, v1)], N(m), nom, [U(r0, t0, v0), U(r0, t1, v0), U(r1, t1, v1), U(r1, t0, v1)], [N(t0), N(t1), N(t1), N(t0)], marge=0.6)


def _drapeau(T, x, y, z, l, h, cap, mat):
    """Drapeau en trois plis, vu des deux côtés, sur un mât de `mat` mètres."""
    T.tour(x, y, 0.07, 0.05, z - mat, z + 0.25, 5, 'plomb', b0=0.1, b1=0.3); c, s = math.cos(cap), math.sin(cap); n = 5; P = lambda k, v: (x + c * l * k / n - s * 0.16 * l * math.sin(k * 1.5), y + s * l * k / n + c * 0.16 * l * math.sin(k * 1.5), z - h + v - 0.09 * l * (k / n) ** 1.6)
    for k in range(n):
        for g in (-1, 1): T.face([P(k, 0), P(k + 1, 0), P(k + 1, h), P(k, h)], (-s * g, c * g, 0.05), 'c-drapeau', [(k / n, 0), ((k + 1) / n, 0), ((k + 1) / n, 1), (k / n, 1)], ombre=False)


def _dome(T):
    """Dôme carré d'ardoise à quatre faces bombées, arêtiers de zinc, lucarnes jumelles, terrasse à balustrade et drapeau."""
    x1, y0, y1, z0, z1 = 8.3, -0.75, 14.6, 25.35, 34.8; cy = (y0 + y1) / 2; b1 = (y1 - y0) / 2; a2, b2 = 3.7, 3.1; nb = 7; F = [math.radians(78) * k / nb for k in range(nb + 1)]; m = math.sin(F[-1]); C = [((1 - math.cos(t)) / (1 - math.cos(F[-1])), z0 + (z1 - z0) * math.sin(t) / m, t) for t in F]
    demi = lambda f: (x1 + (a2 - x1) * f, b1 + (b2 - b1) * f)
    for u, v, w in (((1, 0), (0, -1), 0), ((0, 1), (1, 0), 1), ((0, -1), (-1, 0), 1)):                       # la quatrième, sur la cour, ne se voit pas
        for (f0, za, t0), (f1, zb, t1) in zip(C, C[1:]):
            (p0, q0), (p1, q1) = demi(f0), demi(f1); (l0, d0), (l1, d1) = ((p0, q0), (p1, q1)) if not w else ((q0, p0), (q1, p1)); P = lambda k, l, d, z: (u[0] * l * k + v[0] * d, cy + u[1] * l * k + v[1] * d, z); n = lambda t: (v[0] * math.cos(t), v[1] * math.cos(t), math.sin(t)); cols = 3
            for j in range(cols): a, b = -1 + 2 * j / cols, -1 + 2 * (j + 1) / cols; T.face([P(a, l0, d0, za), P(b, l0, d0, za), P(b, l1, d1, zb), P(a, l1, d1, zb)], n((t0 + t1) / 2), 'c-ardoise', [(0, 0), (1, 0), (1, 1), (0, 1)], [n(t0), n(t0), n(t1), n(t1)])
            for k in (-1, 1): r = 0.42; e = 0.07; T.face([P(k, l0, d0 + e, za), P(k, l0 - r, d0 + e, za), P(k, l1 - r, d1 + e, zb), P(k, l1, d1 + e, zb)], n((t0 + t1) / 2), 'plomb', [(0.02, 0.3), (0.09, 0.3), (0.09, 0.6), (0.02, 0.6)])
    for x in PORTES: lucarne(T, (x * 0.98, y0 - 0.05), (1, 0), (0, -1), 2, z0 + 0.1, 2.2)
    for g in (-1, 1): [lucarne(T, (g * (x1 + 0.05), y), (0, g), (g, 0), 2, z0 + 0.1, 2.2) for y in (3.0, 10.6)]
    T.bande(-a2 - 0.25, cy - b2 - 0.25, a2 + 0.25, cy + b2 + 0.25, z1 - 0.15, z1 + 0.4, 'soeh'); a, b = a2 - 0.1, b2 - 0.1
    for p, q, n in (((-a, -b), (a, -b), (0, -1, 0)), ((a, -b), (a, b), (1, 0, 0)), ((-a, b), (-a, -b), (-1, 0, 0))): L = math.dist(p, q); k = round(L / 2.2); [T.mur(p[0] + (q[0] - p[0]) * i / k, cy + p[1] + (q[1] - p[1]) * i / k, p[0] + (q[0] - p[0]) * (i + 1) / k, cy + p[1] + (q[1] - p[1]) * (i + 1) / k, z1 + 0.4, z1 + 1.5, n, 'c-balustre') for i in range(k)]
    for s in (-1, 1): [T.coque(s * a, cy + t * b, [(0.42, z1 + 0.4), (0.4, z1 + 1.3), (0.5, z1 + 1.8), (0.3, z1 + 2.15), (0.3, z1 + 2.5), (0.0, z1 + 2.85)], 6, 'plomb', 1) for t in (-1, 1)]
    _drapeau(T, 0.0, cy, z1 + 8.6, 4.2, 2.7, 0.35, 8.4)


def _avant_corps(T):
    """Soubassement aux trois portes, ordre corinthien, attique aux quatre soldats, dôme. Repère : la place vers -y, l'origine au nu des ailes."""
    N = (0, -1, 0); y = -AVANCE; r, ys = 1.5, 4.35; S = 7.5; x0 = -DEMI
    for x in PORTES:
        T.nappe((x0, y), (x - r, y), 0, ys, pas=3.4, haut=4.4); x0 = x + r; T.dessus_arc(x, ys, r, y, lambda _: 6.05, 8, 'pierre', lambda u, z, x=x: ((u - x + 2) / 4, (z - ys) / 4 + 0.05)); T.intrados(x, ys, r, y, y + 0.42, 8, 'marche')
        for s in (-1, 1): T.mur(x + s * r, y, x + s * r, y + 0.42, 0, ys, (-s, 0, 0), 'pierre', 0, 0.2, 0, 1)
        T.mur(x - 1.55, y + 0.42, x + 1.55, y + 0.42, 0, 5.9, N, 'c-porte', ombre=True); T.plat(x - r, y, x + r, y + 0.42, 0.03, 'marche')
    T.nappe((x0, y), (DEMI, y), 0, ys, pas=3.4, haut=4.4); X = [-DEMI] + [x + s * r for x in PORTES for s in (-1, 1)] + [DEMI]
    for a, b in zip(X[::2], X[1::2]): T.nappe((a, y), (b, y), ys, 6.05, pas=4, haut=4)
    for a, b in ((-DEMI, -6.7), (6.7, DEMI)): T.nappe((a, y), (b, y), 6.05, S, pas=4, haut=4)
    T.mur(-6.7, y, 6.7, y, 6.05, S, N, 'c-nom'); [T.mur(x, y - 0.04, x + 3.0, y - 0.04, 6.86, S, N, 'c-balustre') for x in (-6.55, 3.55)]
    for s in (-1, 1): T.nappe(*(((s * DEMI, 0.6), (s * DEMI, y)) if s < 0 else ((s * DEMI, y), (s * DEMI, 0.6))), 0, S, pas=2.5, haut=3.8); T.mur(s * 8.35 - 1.6, y - 0.05, s * 8.35 + 1.6, y - 0.05, 3.3, 6.9, N, 'c-armes')
    T.plat(-DEMI, y, DEMI, 0.3, S, 'marche'); [T.bande(a - 0.06 * (a == -DEMI), y - 0.1, b + 0.06 * (b == DEMI), y, 0, 0.8, 'hsoe') for a, b in zip(X[::2], X[1::2])]
    for x in (-2.43, 2.43):                                                              # deux lanternes à cage entre les portes
        c = y - 0.45; T.tour(x, c, 0.17, 0.27, 3.95, 4.75, 6, 'c-fanal', tours=6.0); T.coque(x, c, [(0.3, 4.75), (0.08, 5.0), (0.0, 5.3)], 6, 'noir', 1); T.coque(x, c, [(0.02, 3.7), (0.17, 3.95)], 6, 'noir', 1); T.bande(x - 0.03, c, x + 0.03, y, 5.2, 5.28, 'hbsoe')
    # l'étage : trois travées entre les colonnes
    w = 0.25
    for x in PORTES: T.mur(x - 1.95, w, x + 1.95, w, S, 16.8, N, 'c-travee')
    for a, b in ((-DEMI, -6.82), (-2.92, -1.95), (1.95, 2.92), (6.82, DEMI)): T.nappe((a, w), (b, w), S, 16.8, pas=3.3, haut=4.4)
    T.nappe((-DEMI, w), (DEMI, w), 16.8, 17.95, pas=4, haut=9)
    for x in COLONNES:
        T.bande(x - 0.72, y + 0.1, x + 0.72, y + 1.54, S, S + 0.6, 'hsoe'); c = y + 0.82; T.tour(x, c, 0.64, 0.56, S + 0.6, S + 0.95, 8, 'marche', b1=0.2); T.tour(x, c, 0.5, 0.43, S + 0.95, 16.6, 10, 'c-fut', tours=2.0); T.tour(x, c, 0.44, 0.74, 16.6, 17.85, 8, 'chapiteau', tours=2.0, evase=-0.2); T.bande(x - 0.7, c - 0.7, x + 0.7, c + 0.7, 17.85, 17.98, 'soe')
    a, z0, z1 = 9.55, 17.95, 19.0; T.nappe((-a, y + 0.2), (a, y + 0.2), z0, z1, pas=4, haut=4)
    for s in (-1, 1): T.mur(s * a, y + 0.2 if s > 0 else 0.6, s * a, 0.6 if s > 0 else y + 0.2, z0, z1, (s, 0, 0), 'pierre', 0, 0.5, 0, 0.25)
    n = 10; [T.face([(-a + 2 * a * k / n, y + 0.2, z0), (-a + 2 * a * (k + 1) / n, y + 0.2, z0), (-a + 2 * a * (k + 1) / n, w, z0), (-a + 2 * a * k / n, w, z0)], (0, 0, -1), 'c-plafond', [(0, 0), (1, 0), (1, 1), (0, 1)], ombre=True) for k in range(n)]
    e = y - 0.25; b = a + 0.4; n = 9; [T.mur(-b + 2 * b * k / n, e, -b + 2 * b * (k + 1) / n, e, z1, 19.95, N, 'corniche') for k in range(n)]; T.plat(-b, e, b, y + 0.2, z1, 'sous', (0, 0, -1))
    for s in (-1, 1): T.mur(s * b, e if s > 0 else 0.6, s * b, 0.6 if s > 0 else e, z1, 19.95, (s, 0, 0), 'corniche')
    T.bande(-b - 0.75, e - 0.8, b + 0.75, 0.6, 19.95, 20.42, 'hbsoe')
    # l'attique, ses statues
    f = -0.95; d = 8.2; Z = 20.42
    for x in PORTES: T.mur(x - 2.35, f, x + 2.35, f, Z, 25.3, N, 'c-attique')
    for s in (-1, 1): q = sorted((s * 7.22, s * d)); T.nappe((q[0], f), (q[1], f), Z, 25.3, pas=4, haut=4.9); T.nappe(*(((s * d, 14.4), (s * d, f)) if s < 0 else ((s * d, f), (s * d, 14.4))), CORN, 25.3, pas=4, haut=4); [T.nappe(*(((s * d, v + 4.6), (s * d, v)) if s < 0 else ((s * d, v), (s * d, v + 4.6))), 21.9, 24.9, 'c-etage', 9, 9, e=0.03) for v in (-0.4, 4.4, 9.2)]
    T.bande(-d - 0.35, f - 0.35, d + 0.35, 14.7, 24.95, 25.4, 'hbsoe')
    for k, x in enumerate(STATUES): T.bande(x - 0.68, f - 1.0, x + 0.68, f, Z, 22.75, 'hsoe'); T.bande(x - 0.78, f - 1.1, x + 0.78, f, 22.6, 22.85, 'hbsoe'); _statue(T, x, f - 0.52, 22.85, k % 2)
    _dome(T); _drapeau(T, 0.0, y - 0.5, 10.1, 1.5, 1.0, -0.6, 2.4)


def _bouts(T, contour, pieds, h, marge=1.6):
    """Les murs que les façades ne tiennent pas (cours, mitoyens) : pierre nue jusqu'à `h`."""
    g = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(contour, contour[1:] + contour[:1])) > 0
    for a, b in zip(contour, contour[1:] + contour[:1]):
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if math.dist(a, b) > 1.0 and min(dist_seg(m, q[:2], q[2:]) for q in pieds) > marge: T.nappe(*((a, b) if g else (b, a)), 0, h, pas=9, haut=8)


def cercle(T, v, contour):
    """`v` : `pied` [bout rue de Laborde, angle, départ de l'avant-corps, sa fin, angle, bout rue de la Pépinière], `rayons` des deux angles. Rend les pieds de mur [x0, y0, x1, y1]."""
    p = [tuple(q) for q in v['pied']]; T.R = Repere(None, 0.0, 0.0, 0.0); NE, SO = Chemin(p[:3], v['rayons'][:1]), Chemin(p[3:], v['rayons'][1:])
    G, D = Ruban(T, NE), Ruban(T, SO)
    # aile nord-est : la travée géante de la rue de Laborde, puis B A B A B A B jusqu'à l'avant-corps
    bout = 4.6; reste = NE.L - bout; k = reste / (3 * A_ + 4 * B_); T_ = [(g, (A_ if g == 'A' else B_) * k) for g in 'BABABAB']; _travee_geante(G, 0.0, bout); _aile(G, bout, T_, range(0, 7)); _horizontales(G, 0.0, NE.L)
    d = SO.angles[0][1] + 1.2; k = d / (3 * A_ + 4 * B_); fin = _aile(D, 0.0, [(g, (A_ if g == 'A' else B_) * k) for g in 'BABABAB'], range(2, 7)); _rue(D, fin, SO.L); _horizontales(D, 0.0, SO.L)
    a, b = p[2], p[3]; T.R = Repere(None, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.atan2(b[1] - a[1], b[0] - a[0])); _avant_corps(T); pieds = [(*T.R.p(-DEMI, -AVANCE), *T.R.p(DEMI, -AVANCE))]; T.R = Repere(None, 0.0, 0.0, 0.0)
    pieds += [(*u, *w) for C in (NE, SO) for u, w in zip(C.P, C.P[1:])]; _bouts(T, contour, pieds, 23.5); return pieds


def caserne(T, v, contour):
    """La caserne de la Pépinière le long de la rue de Laborde : refends et arcs surbaissés, deux étages, corniche, une lucarne de pierre par
    travée ; `v.portes` : première travée du pavillon aux trois grandes portes."""
    T.R = Repere(None, 0.0, 0.0, 0.0); C = Chemin([tuple(q) for q in v['pied']], [0.5] * (len(v['pied']) - 2)); R = Ruban(T, C); n = round(C.L / 4.6); l = C.L / n; p = v['portes']
    for k in range(n):
        a, b = k * l, (k + 1) * l
        for z0, z1, nom in ((0, 5.2, 'c-cas-porte' if p <= k < p + 3 else 'c-cas-bas'), (5.2, 9.7, 'c-cas-noble'), (9.7, 13.5, 'c-cas-haut')): R.bande(a, b, z0, z1, nom)
        R.bande(a + 0.32 * l, b - 0.32 * l, 14.3, 16.3, 'c-simple', -0.25); R.bande(a + 0.28 * l, b - 0.28 * l, 16.3, 16.75, 'corniche', -0.15); R.plat(a + 0.28 * l, b - 0.28 * l, -1.5, -0.15, 16.75)
        for s, g in ((a + 0.32 * l, -1), (b - 0.32 * l, 1)): R.joue(s, g, 14.3, 16.4, -1.5, -0.25)
    R.corniche(0, C.L, 13.5, 14.1, 0.6, pas=3.5, bouts=False); R.suite(0, C.L, 14.1, 17.8, 'c-ardoise', 3.5, -0.3, -2.0); pieds = [(*a, *b) for a, b in zip(C.P, C.P[1:])]; _bouts(T, contour, pieds, 13.5); return pieds
