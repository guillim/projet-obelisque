"""Ancienne gare des Invalides (T785, étape 2) : la longue orangerie de pierre de 1900, sur le relief à couleurs de sommet (`facade_trame.Front` :
ni texture, ni matière, ni appel de plus). Onze arcades entre deux portails coiffés d'un grand cintre, une baie aux bouts, l'horloge au milieu
de la balustrade. Ses deux voisins, à l'estime : le pavillon bas du quai et le ministère. Proportions lues sur trois photos (docs/details-esplanade.md) ; cotes en hauteur recalées sur le garde-corps à 10,8 m."""
import math

import facade_trame as FT

PIERRE, PALE, JOINT, CREUX, FRISE = (206, 198, 178), (222, 214, 196), (158, 148, 126), (182, 172, 150), (198, 189, 168)
BOIS, VERRE, REFLET, ZINC, NUIT = (236, 234, 224), (58, 68, 78), (104, 124, 142), (112, 120, 128), (120, 112, 96)
# hauteurs : allège des arcades, leur naissance, corniche, balustrade
SOCLE, ALLEGE, NAISSANCE, ARCHITRAVE, CORNICHE, PIED, LISSE, HAUT = 0.55, 0.35, 4.0, 6.95, 8.15, 8.9, 10.52, 10.8
RAYON, PROF = 1.72, 0.42
# un portail : centre du grand cintre, rayon hors tout, nu de l'archivolte
CINTRE, GRAND, DEDANS, AVANT = 8.2, 4.0, 3.2, 0.95


class Mur(FT.Front):
    """`Front` dont les cintres peuvent s'aplatir (`plat` : flèche sur rayon)."""
    plat = 1.0

    def __init__(self, F, a, b, fin=None): super().__init__(F, a, b); self.fin = F if fin is None else fin      # le détail, qu'un maillage à courte portée peut prendre

    def detail(self, trace, *a, **k):
        """`trace` (une méthode du mur) écrit dans le maillage de détail."""
        F, self.F = self.F, self.fin; trace(*a, **k); self.F = F

    def arc(self, sm, zt, r, av, n=8): return [self.p(sm + r * math.cos(math.pi * i / n), av, zt + self.plat * r * math.sin(math.pi * i / n)) for i in range(n + 1)]

    def refends(self, baies, s0, s1, z0, z1, pas):
        """Les joints creux des assises, coupés par les baies [(centre, demi-largeur, naissance)]."""
        n = round((z1 - z0) / pas)
        for i in range(1, n):
            z = z0 + (z1 - z0) * i / n; s = s0
            for c, r, zt in baies:
                d = r if z <= zt else math.sqrt(max(0.0, r * r - ((z - zt) / self.plat) ** 2))
                if c - d > s + 0.05: self.rect(s, c - d, z - 0.025, z + 0.025, 0.012, JOINT)
                s = max(s, c + d)
            if s1 > s + 0.05: self.rect(s, s1, z - 0.025, z + 0.025, 0.012, JOINT)

    def croisee(self, sm, r, zb, zt, av, leger=False):
        """La menuiserie blanche d'une baie cintrée : porte à trois vantaux sous une imposte en éventail."""
        self.F.plan(self.arc(sm, zt, r, av), REFLET if leger else BOIS, self.N); self.rect(sm - r, sm + r, zb, zt, av, VERRE); f = av + 0.05
        self.rect(sm - r, sm + r, zt - 0.12, zt + 0.12, f + 0.03, BOIS)
        for s in (-0.36, 0.36): self.detail(self.rect, sm + s * r - 0.06, sm + s * r + 0.06, zb, zt, f, BOIS)
        if leger: return
        self.F.plan(self.arc(sm, zt, r - 0.14, av + 0.02), REFLET, self.N); self.anneau(sm, zt, r * 0.42, r * 0.42 + 0.06, f, BOIS, 4)
        for s in (-1, 1): self.detail(self.rect, sm + s * (r - 0.06) - 0.06, sm + s * (r - 0.06) + 0.06, zb, zt, f, BOIS)
        for z in (zb + 0.06, zb + (zt - zb) * 0.36, zb + (zt - zb) * 0.68): self.detail(self.rect, sm - r, sm + r, z - 0.04, z + 0.04, f - 0.01, BOIS)
        for a in (0.25, 0.5, 0.75):
            c, s = math.cos(math.pi * a), self.plat * math.sin(math.pi * a); e = 0.03; q = lambda k, d: self.p(sm + k * r * c - d * s, f, zt + k * r * s + d * c)
            self.F.plan([q(0.42, -e), q(0.95, -e), q(0.95, e), q(0.42, e)], BOIS, self.N)

    def console(self, s, z0, z1, l, av):
        """La clef sculptée d'une arcade : une console galbée, plus large et plus avancée en tête."""
        P, F = self.p, self.F; a, b, m = l * 0.36, l * 0.5, (z0 + z1) / 2
        for za, zb, la, lb, da, db, c in ((z0, m, a, b, av * 0.45, av, CREUX), (m, z1, b, b * 1.15, av, av * 0.9, PALE)):
            F.plan([P(s - la, da, za), P(s + la, da, za), P(s + lb, db, zb), P(s - lb, db, zb)], c, self.N)
            for q in (-1, 1): F.plan([P(s + q * la, 0, za), P(s + q * la, da, za), P(s + q * lb, db, zb), P(s + q * lb, 0, zb)], CREUX, tuple(q * v for v in self.G))

    def corniche(self, s0, s1, leger=False):
        """Architrave, frise, denticules et larmier de `ARCHITRAVE` au pied de la balustrade."""
        self.saillie(s0, s1, ARCHITRAVE, ARCHITRAVE + 0.24, 0.1, PALE); self.rect(s0, s1, ARCHITRAVE + 0.24, CORNICHE, 0.0, FRISE)
        self.saillie(s0, s1, CORNICHE, CORNICHE + 0.22, 0.14, NUIT); n = max(1, round((s1 - s0) / 0.72)); w = (s1 - s0) / n
        for i in range(0 if leger else n): self.detail(self.rect, s0 + (i + 0.22) * w, s0 + (i + 0.78) * w, CORNICHE + 0.02, CORNICHE + 0.22, 0.3, PALE)
        self.saillie(s0, s1, CORNICHE + 0.22, CORNICHE + 0.48, 0.62, PALE); self.saillie(s0, s1, CORNICHE + 0.48, PIED, 0.78, PALE)

    def balustrade(self, s0, s1, leger=False, pas=2.49):
        """Dés et groupes de cinq balustres ; ce qu'on voit au travers est le ciel. `leger` : un garde-corps plein, sur la rue où l'on n'entre pas."""
        if leger: self.rect(s0, s1, PIED, HAUT, 0.12, PIERRE); self.cotes(s0, s1, PIED, HAUT, -0.12, 0.12, PALE, 'h'); return
        n = max(1, round((s1 - s0) / pas)); w = (s1 - s0) / n; P = self.p
        self.rect(s0, s1, PIED, PIED + 0.42, 0.12, PIERRE); self.saillie(s0, s1, LISSE, HAUT, 0.2, PALE, 'b'); self.cotes(s0, s1, LISSE, HAUT, -0.2, 0.2, PALE, 'h')
        for i in range(n + 1):
            s = s0 + i * w; self.rect(max(s0, s - 0.3), min(s1, s + 0.3), PIED + 0.42, LISSE, 0.15, PIERRE)
            for j in range(5) if i < n else ():
                b = s + 0.3 + (w - 0.6) * (j + 0.5) / 5; z0, z2 = PIED + 0.42, LISSE
                self.F.plan([P(b - 0.12, 0, z0), P(b + 0.12, 0, z0), P(b + 0.06, 0, z2), P(b - 0.06, 0, z2)], PALE, self.N)

    def arcade(self, sm, leger=False):
        self.creux(sm - RAYON, sm + RAYON, ALLEGE, NAISSANCE, PROF, PIERRE, cintre=True); self.croisee(sm, RAYON, ALLEGE, NAISSANCE, -PROF, leger)
        self.detail(self.anneau, sm, NAISSANCE, RAYON, RAYON + 0.36, 0.05, PALE)
        for s in (-1, 1): self.detail(self.rect, sm + s * (RAYON + 0.18) - 0.18, sm + s * (RAYON + 0.18) + 0.18, SOCLE, NAISSANCE, 0.05, PALE)
        if not leger: self.detail(self.console, sm, NAISSANCE + RAYON - 0.12, ARCHITRAVE, 0.72, 0.34)

    def aveugle(self, sm):
        """Une arcade de l'arrière, peinte sur le mur : on ne la voit que de biais, de loin."""
        self.rect(sm - RAYON, sm + RAYON, ALLEGE, NAISSANCE, 0.02, VERRE); self.F.plan(self.arc(sm, NAISSANCE, RAYON, 0.02), REFLET, self.N)

    def portail(self, sm):
        """Deux paires de pilastres à chapiteau portent l'entablement ; au-dessus, le grand cintre en avant du mur et son cartouche."""
        r, zt = 1.62, 5.05; self.plat = 0.42; P, F = self.p, self.F
        self.creux(sm - r, sm + r, 0.12, zt, PROF, PIERRE, cintre=True); self.croisee(sm, r, 0.12, zt, -PROF); self.detail(self.anneau, sm, zt, r, r + 0.26, 0.06, PALE); self.plat = 1.0
        self.detail(self.console, sm, zt + 0.62, 6.5, 0.8, 0.3)
        for k in (-3.55, -2.5, 2.5, 3.55):
            s = sm + k; self.saillie(s - 0.4, s + 0.4, 0, 0.95, 0.42, CREUX, 'hgd'); self.saillie(s - 0.29, s + 0.29, 0.95, 5.85, 0.32, PALE, 'gd')
            self.detail(self.rect, s - 0.13, s + 0.13, 1.3, 5.5, 0.33, CREUX); self.detail(self.saillie, s - 0.34, s + 0.34, 5.85, 6.3, 0.4, CREUX, 'gdb'); self.saillie(s - 0.44, s + 0.44, 6.3, 6.6, 0.48, PALE, 'gdb')
        for a, b in ((-GRAND, -2.05), (2.05, GRAND)): self.saillie(sm + a, sm + b, 6.6, 7.35, 0.42, PIERRE, 'gdb'); self.saillie(sm + a, sm + b, 7.35, CINTRE, AVANT - 0.2, PALE, 'gdb')
        # le grand cintre : tranche, sous-face, tympan, puis le berceau de zinc qui file vers l'arrière
        n = 14; A = [[self.p(sm + q * math.cos(math.pi * i / n), av, CINTRE + q * math.sin(math.pi * i / n)) for i in range(n + 1)] for q, av in ((DEDANS, 0.0), (DEDANS, AVANT), (3.55, AVANT), (3.62, AVANT + 0.12), (GRAND, AVANT + 0.12), (GRAND, -3.4))]
        F.plan(A[0], FRISE, self.N)
        for i in range(n):
            t = math.pi * (i + 0.5) / n; v = (self.G[0] * math.cos(t), self.G[1] * math.cos(t), math.sin(t)); dedans = tuple(-q for q in v)
            F.plan([A[0][i], A[1][i], A[1][i + 1], A[0][i + 1]], CREUX, dedans); F.plan([A[1][i], A[2][i], A[2][i + 1], A[1][i + 1]], PIERRE, self.N)
            F.plan([A[3][i], A[4][i], A[4][i + 1], A[3][i + 1]], PALE, self.N); F.plan([A[4][i], A[5][i], A[5][i + 1], A[4][i + 1]], ZINC, v)
        # cartouche : un écu ovale entre deux palmes, sans armes
        self.anneau(sm, CINTRE, 2.45, 2.7, 0.12, PALE); q = lambda k, z, av: P(sm + k, av, z)
        F.plan([q(0.95 * math.cos(math.pi * i / 5), 9.05 + 1.15 * math.sin(math.pi * i / 5), 0.3) for i in range(10)], PALE, self.N)
        F.plan([q(0.62 * math.cos(math.pi * i / 5), 9.05 + 0.8 * math.sin(math.pi * i / 5), 0.36) for i in range(10)], CREUX, self.N)
        for s in (-1, 1): F.plan([q(s * 0.8, 8.25, 0.2), q(s * 2.1, 8.4, 0.2), q(s * 1.9, 9.1, 0.2), q(s * 0.9, 9.0, 0.2)], PALE, self.N); F.plan([q(s * 0.9, 9.2, 0.18), q(s * 1.75, 9.3, 0.18), q(s * 1.1, 10.1, 0.18)], CREUX, self.N)
        self.rect(sm - 2.05, sm + 2.05, ARCHITRAVE - 0.1, CINTRE, 0.0, FRISE); self.saillie(sm - DEDANS, sm + DEDANS, CINTRE - 0.22, CINTRE, 0.16, PALE)

    def horloge(self, sm):
        """L'édicule de l'horloge, à cheval sur la balustrade ; ses volutes restent sous la lisse."""
        l, av = 1.1, 0.42; z = 12.0; P, F = self.p, self.F
        self.rect(sm - l, sm + l, PIED, z, av, PIERRE); self.cotes(sm - l, sm + l, PIED, z, -0.4, av, PIERRE, 'gd'); self.saillie(sm - 1.35, sm + 1.35, PIED, PIED + 0.42, av + 0.12, PALE, 'hgd')
        self.F.plan(self.arc(sm, z, l, av), PIERRE, self.N); self.anneau(sm, z, 0.92, l, av + 0.12, PALE)
        A, B = self.arc(sm, z, l, av + 0.12), self.arc(sm, z, l, -0.4)
        for i in range(8): t = math.pi * (i + 0.5) / 8; F.plan([A[i], A[i + 1], B[i + 1], B[i]], PALE, (self.G[0] * math.cos(t), self.G[1] * math.cos(t), math.sin(t)))
        for s in (-1, 1): F.plan([P(sm + s * l, av * 0.8, PIED + 0.42), P(sm + s * 1.95, av * 0.8, PIED + 0.42), P(sm + s * 1.8, av * 0.8, PIED + 0.95), P(sm + s * 1.35, av * 0.8, PIED + 1.2), P(sm + s * l, av * 0.8, HAUT - 0.05)], PALE, self.N)
        self.console(sm, z + 0.95, z + 1.55, 0.7, av + 0.2); self.console(sm, PIED + 0.5, z - 1.0, 0.9, av + 0.18)
        c = z - 0.05; disque = lambda r, d, t, n=16: F.plan([P(sm + r * math.cos(2 * math.pi * i / n), d, c + r * math.sin(2 * math.pi * i / n)) for i in range(n)], t, self.N)
        disque(0.92, av + 0.14, ZINC); disque(0.82, av + 0.16, (244, 242, 232))
        for i in range(12): t = math.pi * i / 6; u, w = math.cos(t), math.sin(t); q = lambda r, e: P(sm + r * u - e * w, av + 0.18, c + r * w + e * u); F.plan([q(0.6, -0.035), q(0.76, -0.035), q(0.76, 0.035), q(0.6, 0.035)], (40, 42, 46), self.N)
        # dix heures dix
        for t, r, e in ((math.radians(145), 0.42, 0.045), (math.radians(30), 0.62, 0.03)): u, w = math.cos(t), math.sin(t); q = lambda k, d: P(sm + k * u - d * w, av + 0.2, c + k * w + d * u); F.plan([q(-0.1, -e), q(r, -e), q(r, e), q(-0.1, e)], (30, 32, 36), self.N)

    def pan(self, baies, portails=(), leger=0):
        """Un côté entier : arcades aux abscisses `baies`, portails en avant, soubassement, refends, corniche et balustrade."""
        B = sorted([(s, RAYON, ALLEGE, NAISSANCE) for s in baies] + [(s, 1.62, 0.12, 5.05) for s in portails]); bornes = [0.0] + [(a[0] + b[0]) / 2 for a, b in zip(B, B[1:])] + [self.L]
        for (s, r, zb, zt), u, v in zip(B, bornes, bornes[1:]):
            self.plat = 0.42 if s in portails else 1.0; self.mur(0, ARCHITRAVE, [], PIERRE, s0=u, s1=v) if leger > 1 else self.mur(0, ARCHITRAVE, [(s - r, s + r, zb, zt, True)], PIERRE, s0=u, s1=v); ecart = 4.0 if s in portails else r + 0.36
            if leger < 2: self.detail(self.refends, [(s, ecart, 99.0 if s in portails else zt)], u, v, SOCLE, ARCHITRAVE, 1.4 if leger else 0.91)
            self.plat = 1.0
            for a, b in ((u, s - ecart), (s + ecart, v)): self.saillie(a, b, 0, SOCLE, 0.1, CREUX, 'h')
        for s in baies: self.arcade(s, leger) if leger < 2 else self.aveugle(s)
        for s in portails: self.portail(s)
        L = [0.0] + [q for s in portails for q in (s - GRAND, s + GRAND)] + [self.L]
        for a, b in zip(L[::2], L[1::2]): self.corniche(a, b, leger); self.balustrade(a, b, leger > 1)


def pavillon(F, a, b, h, fin=None):
    """T785 : un côté du pavillon bas du quai : soubassement, hautes croisées encadrées entre des pilastres, corniche, garde-corps à dés. Aucune photo : à l'estime."""
    M = Mur(F, a, b, fin); n = max(1, round(M.L / 3.8)); w = M.L / n; r, zb, zt, tete = 0.74, 0.85, 3.55, h - 0.75
    for i in range(n):
        s = (i + 0.5) * w; u, v = s - r, s + r; bas = 0.0 if i == n // 2 else zb; M.mur(0, tete, [(u, v, bas, zt, False)], PIERRE, s0=i * w, s1=(i + 1) * w); M.creux(u, v, bas, zt, 0.36, PIERRE, VERRE, appui=False)
        for sa, sb, za, zc in ((s - 0.05, s + 0.05, bas, zt), (u, v, 2.62, 2.74)): M.detail(M.rect, sa, sb, za, zc, -0.32, BOIS)
        for sa, sb in ((u - 0.17, u), (v, v + 0.17)): M.detail(M.rect, sa, sb, bas, zt, 0.06, PALE)
        M.detail(M.saillie, u - 0.28, v + 0.28, zt, zt + 0.26, 0.14, PALE)
        for sa, sb in ((i * w, u - 0.17), (v + 0.17, (i + 1) * w)): M.detail(M.saillie, sa, sb, 0, 0.6, 0.1, CREUX, 'h')
    for i in range(n + 1): s = min(M.L - 0.26, max(0.26, i * w)); M.saillie(s - 0.26, s + 0.26, 0.6, tete, 0.11, PALE, 'gd'); M.rect(s - 0.3, s + 0.3, h, h + 0.85, 0.24, PALE)
    M.saillie(0, M.L, tete, h - 0.3, 0.14, FRISE, 'b'); M.saillie(0, M.L, h - 0.3, h, 0.42, PALE); M.rect(0, M.L, h, h + 0.8, 0.2, PIERRE); M.saillie(0, M.L, h + 0.72, h + 0.85, 0.28, PALE, 'b'); return True


def ministere(F, a, b, h, loin, fin=None):
    """T785 : un côté du ministère : rez-de-chaussée à refends, bandeau, étage à croisées. Au-delà de l'abscisse `loin`, le long du trottoir où l'on
    marche, le rez-de-chaussée est percé ; avant, tout est à plat. Aucune photo : à l'estime."""
    M = Mur(F, a, b, fin); n = max(1, round(M.L / 4.1)); w = M.L / n; R = M.rect; D = lambda *q: M.detail(R, *q); k = next((i for i in range(n) if i * w >= loin), n)
    R(0, M.L, 5.2, h - 0.5, 0, PIERRE); R(0, k * w, 0, 5.2, 0, PIERRE)
    for i in range(n):
        s = (i + 0.5) * w; u, v = s - 0.72, s + 0.72; zb, zt = 1.15, 3.95
        if i < k:
            R(u - 0.18, v + 0.18, zb - 0.12, zt + 0.25, 0.03, PALE); R(u, v, zb, zt, 0.05, VERRE)
            if k < n: D(s - 0.05, s + 0.05, zb, zt, 0.07, BOIS)
        else:
            M.mur(0, 5.2, [(u, v, zb, zt, False)], PIERRE, s0=i * w, s1=(i + 1) * w); M.creux(u, v, zb, zt, 0.36, PIERRE, VERRE, appui=False); D(s - 0.05, s + 0.05, zb, zt, -0.32, BOIS); D(u, v, 3.1, 3.2, -0.32, BOIS)
            D(u - 0.18, u, zb, zt, 0.06, PALE); D(v, v + 0.18, zb, zt, 0.06, PALE); M.detail(M.saillie, u - 0.3, v + 0.3, zt, zt + 0.28, 0.16, PALE, 'b'); D(u - 0.24, v + 0.24, zb - 0.16, zb, 0.12, PALE); M.detail(M.refends, [(s, 0.92, 9.0)], i * w, (i + 1) * w, 0.9, 5.2, 1.08)
        u, v = s - 0.64, s + 0.64; R(u - 0.18, v + 0.18, 6.1, 9.2, 0.04, PALE); R(u, v, 6.25, 8.95, 0.06, VERRE)
        if k < n: D(s - 0.05, s + 0.05, 6.25, 8.95, 0.08, BOIS)
        if i >= k: D(u, v, 8.15, 8.25, 0.08, BOIS)
    M.saillie(0, M.L, 0, 0.9, 0.1, CREUX, 'h'); M.saillie(0, M.L, 5.2, 5.5, 0.14, PALE); M.saillie(0, M.L, h - 0.5, h, 0.4, PALE)


def aerogare(F, x0, x1, y0, y1, fin=None):
    """Les quatre côtés ; l'ouest (x1) regarde l'esplanade. L'est, sur une rue où l'on n'entre pas, n'a que le dessin de ses arcades ; le bout nord, vu de loin, une menuiserie simple."""
    O = Mur(F, (x1, y0), (x1, y1), fin); m = O.L / 2; O.pan([4.35, *[m + 4.97 * k for k in range(-5, 6)], O.L - 4.35], (12.9, 12.9 + 69.9)); O.horloge(m - 0.2)
    for a, b, l in (((x0, y0), (x1, y0), 1), ((x1, y1), (x0, y1), 0)): M = Mur(F, a, b, fin); w = M.L / 5; M.pan([w * (k + 0.5) for k in range(5)], leger=l)
    E = Mur(F, (x0, y1), (x0, y0)); w = E.L / 17; E.pan([w * (k + 0.5) for k in range(17)], leger=2)
    F.plan([(x0, y0, PIED), (x1, y0, PIED), (x1, y1, PIED), (x0, y1, PIED)], ZINC, (0, 0, 1))
