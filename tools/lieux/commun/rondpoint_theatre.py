"""Le théâtre du Rond-Point (Davioud, 1860 : la rotonde de l'ancien Panorama) et la fontaine du Cirque (Hittorff, 1839), T625.
Volumes et hauteurs : les parties du relevé (`docs/details-rondpoint.md`). T701 : l'aile d'après une photo libre de son angle sud-ouest
(deux niveaux de fenêtres droites à encadrement blanc) ; baies cintrées de la rotonde et de l'entrée à l'estime, sans photo.
T630 : les murs ne sont plus des aplats ; ils lisent l'atlas des façades du lieu (pierre à joints, refends du soubassement,
corniche à modillons) sur les maillages des fronts : ni texture ni appel de dessin de plus."""
import math

import maisons as MA
import sculptures as SC
from zones_outils import VERS_SOLEIL

CREME, CLAIR, SOCLE, VITRE, BARRE = (232, 220, 178), (240, 232, 204), (176, 168, 146), (46, 56, 62), (228, 224, 212)
MOULURE = (238, 233, 218)                                                         # T701 : l'enduit blanc des encadrements
VERT, VERRIERE, ZINC, FONTE = (146, 190, 174), (92, 116, 128), (172, 178, 182), [0.05, 0.075, 0.062]
CENTRE, RAYON, PANS = (-779.3, -101.5), 20.3, 16                                # seize pans, une pile à chaque angle (relevé)
ONGLET = math.tan(math.pi / PANS)
V0, K_PIERRE, RANG = MA.Z_TON + 3 * MA.H_TON, 0.517, 1.8                         # la bande de pierre crème de l'atlas ; mètres d'atlas par mètre de mur (assises de 0,58 m) ; hauteur d'un rang
REFEND, CORNICHE = ((MA.Z_REFEND + 0.01, MA.Z_REFEND + 0.66), 0.7), ((23.05, 23.95), 1.8)      # bandes de l'atlas : ((bas, haut) en mètres d'atlas, échelle en long)


CADRE, EP = 0.22, 0.07                                                           # T701 : largeur et saillie d'un encadrement
NIVEAUX = ((1.15, 2.75), (4.0, 5.4))                                             # appui et linteau des deux niveaux de l'aile (photo : deux fenêtres de même largeur, l'une sur l'autre)


def rangs(z0, z1):
    """Rangs d'un mur sur la bande de pierre, à échelle constante : [(bas, haut, v du bas, v du haut)], v en mètres d'atlas."""
    n = max(1, math.ceil((z1 - z0) / RANG - 1e-6)); e = (z1 - z0) / n; return [(z0 + e * i, z0 + e * (i + 1), V0 + 0.01, V0 + 0.01 + e * K_PIERRE) for i in range(n)]


def sous_moulure(z0, z1):
    """Le rang du haut : il finit dans l'ombre peinte en haut de la bande, sous le bandeau ou la corniche."""
    k = min(K_PIERRE, 1.19 / (z1 - z0)); return (z0, z1, V0 + 1.2 - (z1 - z0) * k, V0 + 1.2)


class Mur:
    """Un pan droit de `a` à `b` : `q(s, d, z)` est le point à `s` m le long du pan, `d` m vers le dehors."""
    def __init__(self, T, a, b, dehors, FA):
        self.T, self.L = T, math.dist(a, b); ux, uy = (b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L; nx, ny = uy, -ux
        if nx * dehors[0] + ny * dehors[1] < 0: nx, ny = -nx, -ny
        self.n, self.u = (nx, ny, 0), (ux, uy, 0); self.q = lambda s, d, z: (a[0] + ux * s + nx * d, a[1] + uy * s + ny * d, z)
        self.A = FA.soleil if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.02 else FA.dos; self.u0 = (a[0] * 0.37 + a[1] * 0.61) % 6.0

    def lu(self, P, d=0.0, ku=1.0, de=None):
        """Une face lue dans l'atlas des façades : `P` [(s, z, v)], v en mètres d'atlas ; `de` (s0, s1) : l'étendue dont elle est un
        morceau (les morceaux d'une même baie se suivent dans l'atlas)."""
        s0, s1 = de or (min(p[0] for p in P), max(p[0] for p in P)); o = (self.u0 + s0 * ku) % (MA.AL - 0.2 - (s1 - s0) * ku) + 0.1
        self.A.face([self.q(s, d, z) for s, z, _ in P], self.n, uv=[((o + (s - s0) * ku) / MA.AL, v / MA.AH) for s, _, v in P])

    def pierre(self, s0, s1, za, zb, R, de=None):
        """Le mur à plat de s0 à s1, de za à zb, en pierre à joints : un quadrilatère par rang de `R` qu'il croise."""
        for ra, rb, va, vb in R:
            a, b = max(za, ra), min(zb, rb); f = lambda z: va + (vb - va) * (z - ra) / (rb - ra)
            if b - a > 0.01: self.lu([(s0, a, f(a)), (s1, a, f(a)), (s1, b, f(b)), (s0, b, f(b))], de=de)

    def pan(self, s0, s1, z0, z1, c, d=0.0, k=1.0):
        q = self.q; self.T.plan([q(s0, d, z0), q(s1, d, z0), q(s1, d, z1), q(s0, d, z1)], c, self.n, k)

    def saillie(self, s0, s1, z0, z1, d, c, k=1.0, joues=True, bande=None, plats=True):
        """Socle, bandeau, corniche ou pile en avant du mur : sa face, son dessus, son dessous et ses joues. `bande` : la face lit
        `REFEND` ou `CORNICHE` dans l'atlas, en autant de morceaux que sa longueur en demande. `plats` : son dessus et son dessous (inutiles sous une corniche)."""
        q, T = self.q, self.T
        if bande is None: self.pan(s0, s1, z0, z1, c, d, k)
        else:
            (va, vb), ku = bande; n = max(1, math.ceil((s1 - s0) * ku / 16.0))
            for i in range(n): a, b = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n; self.lu([(a, z0, va), (b, z0, va), (b, z1, vb), (a, z1, vb)], d, ku)
        if plats: T.plan([q(s0, 0, z1), q(s1, 0, z1), q(s1, d, z1), q(s0, d, z1)], c, (0, 0, 1), k)
        if plats and z0 > 0.05: T.plan([q(s0, 0, z0), q(s1, 0, z0), q(s1, d, z0), q(s0, d, z0)], c, (0, 0, -1), k * 0.85)
        for s, v in ((s0, -1), (s1, 1)) if joues else ():
            T.plan([q(s, 0, z0), q(s, d, z0), q(s, d, z1), q(s, 0, z1)], c, tuple(v * w for w in self.u), k)

    def perce(self, z0, z1, baies, c, prof=0.3, s0=0.0, s1=None):
        """Le mur de z0 à z1 percé de baies cintrées [(milieu, demi-largeur, appui, naissance)] : écoinçons, tableaux, voussure,
        vitrage en retrait de `prof`, un meneau et une traverse."""
        q, T, s = self.q, self.T, s0; zn = baies[0][3]; H = sous_moulure(zn, z1); R = rangs(z0, zn) + [H]; f = lambda z: H[2] + (H[3] - H[2]) * (z - zn) / (z1 - zn)
        for m, r, za, zn in sorted(baies):
            self.pierre(s, m - r, z0, z1, R); s = m + r
            if za > z0 + 0.02: self.pierre(m - r, m + r, z0, za, R)
            arc = [(m - r * math.cos(math.pi * j / 6), zn + r * math.sin(math.pi * j / 6)) for j in range(7)]
            self.archivolte(m, r, za, zn, arc)
            for (sa, ha), (sb, hb) in zip(arc, arc[1:]):
                self.lu([(sa, ha, f(ha)), (sb, hb, f(hb)), (sb, z1, f(z1)), (sa, z1, f(z1))], de=(m - r, m + r))
                T.plan([q(sa, EP, ha), q(sb, EP, hb), q(sb, -prof, hb), q(sa, -prof, ha)], c, (0, 0, -1), 0.8)
            for sg, v in ((m - r, 1), (m + r, -1)): T.plan([q(sg, EP, za), q(sg, -prof, za), q(sg, -prof, zn), q(sg, EP, zn)], c, tuple(v * w for w in self.u), 0.86)
            T.plan([q(m - r, 0, za), q(m + r, 0, za), q(m + r, -prof, za), q(m - r, -prof, za)], c, (0, 0, 1), 0.9)
            T.plan([q(m - r, -prof, za), q(m + r, -prof, za), *[q(a, -prof, h) for a, h in arc[::-1]]], VITRE, self.n)
            e, d = 0.06, -prof + 0.03
            T.plan([q(m - e, d, za), q(m + e, d, za), q(m + e, d, zn + r - 0.03), q(m - e, d, zn + r - 0.03)], BARRE, self.n)
            T.plan([q(m - r, d, zn - e), q(m + r, d, zn - e), q(m + r, d, zn + e), q(m - r, d, zn + e)], BARRE, self.n)
        self.pierre(s, self.L if s1 is None else s1, z0, z1, R)

    def archivolte(self, m, r, za, zn, arc):
        """T701 : l'encadrement d'une baie cintrée, `CADRE` de large et `EP` en avant du mur : jambages, archivolte, clef ; un appui sous une fenêtre."""
        q, T, R = self.q, self.T, r + CADRE; dehors = [(m - R, za)] + [(m - R * math.cos(math.pi * j / 6), zn + R * math.sin(math.pi * j / 6)) for j in range(7)] + [(m + R, za)]; dedans = [(m - r, za), *arc, (m + r, za)]
        for (a, b), (c, d) in zip(zip(dedans, dehors), zip(dedans[1:], dehors[1:])):
            T.plan([q(a[0], EP, a[1]), q(c[0], EP, c[1]), q(d[0], EP, d[1]), q(b[0], EP, b[1])], MOULURE, self.n)
            e, h = d[0] - b[0], d[1] - b[1]; T.plan([q(b[0], EP, b[1]), q(d[0], EP, d[1]), q(d[0], 0, d[1]), q(b[0], 0, b[1])], MOULURE, (-h * self.u[0], -h * self.u[1], e), 0.9)
        self.saillie(m - 0.13, m + 0.13, zn + r - 0.04, zn + R + 0.1, EP + 0.06, MOULURE, 1.04)
        if za > 1.0: self.saillie(m - R - 0.08, m + R + 0.08, za - 0.16, za, 0.16, MOULURE)

    def fenetres(self, z0, z1, S, r=0.56):
        """T701, d'après photo : un mur à deux niveaux de fenêtres droites aux milieux `S` (demi-largeur `r`), menuiserie blanche à petits bois ;
        encadrement blanc en saillie et appui, corniche sur deux consoles au rez-de-chaussée ; chaînes blanches aux bouts."""
        q, T, L, R, s = self.q, self.T, self.L, rangs(z0, z1 - 1.0) + [sous_moulure(z1 - 1.0, z1)], 0.0; E, D = r + CADRE, -0.22
        for m in sorted(S):
            self.pierre(s, m - r, z0, z1, R); s = m + r; bas = z0
            for za, zb in NIVEAUX:
                self.pierre(m - r, m + r, bas, za, R); bas = zb; P = lambda a, b, c, d, e, k=MOULURE: T.plan([q(a, e, c), q(b, e, c), q(b, e, d), q(a, e, d)], k, self.n)
                for sg, v in ((-1, 1), (1, -1)):
                    T.plan([q(m + sg * r, EP, za), q(m + sg * r, D, za), q(m + sg * r, D, zb), q(m + sg * r, EP, zb)], MOULURE, tuple(v * w for w in self.u), 0.82)
                    T.plan([q(m + sg * E, 0, za), q(m + sg * E, EP, za), q(m + sg * E, EP, zb + CADRE), q(m + sg * E, 0, zb + CADRE)], MOULURE, tuple(-v * w for w in self.u), 0.9); P(*sorted((m + sg * r, m + sg * E)), za, zb, EP)
                T.plan([q(m - r, EP, zb), q(m + r, EP, zb), q(m + r, D, zb), q(m - r, D, zb)], MOULURE, (0, 0, -1), 0.7); P(m - E, m + E, zb, zb + CADRE, EP)
                P(m - r, m + r, za, zb, D, VITRE); P(m - 0.05, m + 0.05, za, zb, D + 0.03, BARRE)
                for k in (1, 2): h = za + (zb - za) * k / 3; P(m - r, m + r, h - 0.03, h + 0.03, D + 0.03, BARRE)
                self.saillie(m - E - 0.06, m + E + 0.06, za - 0.16, za, 0.15, MOULURE)
            za, zb = NIVEAUX[0]; self.saillie(m - E - 0.16, m + E + 0.16, zb + CADRE + 0.14, zb + CADRE + 0.32, 0.26, MOULURE, 1.03)
            for sg in (-1, 1): self.saillie(m + sg * (E + 0.02) - 0.07, m + sg * (E + 0.02) + 0.07, zb - 0.12, zb + CADRE + 0.14, 0.16, MOULURE, 0.96, plats=False)
            self.pierre(m - r, m + r, bas, z1, R)
        self.pierre(s, L, z0, z1, R)
        for a, b in ((0.0, 0.62), (L - 0.62, L)): self.saillie(a, b, z0, z1, 0.06, MOULURE, plats=False)



def rotonde(T, FA):
    """Seize pans : socle, grande baie cintrée entre deux piles, bandeau, attique à table, corniche ; comble conique vert-de-gris
    à verrière annulaire, lanternon et flèche (parties du relevé : mur 10 m, comble 18, lanternon 20, flèche 26)."""
    cx, cy = CENTRE; P = lambda k, r=RAYON, z=None: (cx + r * math.cos(math.radians(11.25 + 22.5 * k)), cy + r * math.sin(math.radians(11.25 + 22.5 * k)), *(() if z is None else (z,)))
    for k in range(PANS):
        am = 22.5 * (k + 1); dehors = (math.cos(math.radians(am)), math.sin(math.radians(am))); M = Mur(T, P(k), P(k + 1), dehors, FA); L = M.L
        if abs(am % 360 - 180) > 50:                                               # ailleurs, l'aile de l'entrée cache le bas du mur
            M.saillie(-0.14 * ONGLET, L + 0.14 * ONGLET, 0, 0.9, 0.14, SOCLE, joues=False, bande=REFEND)
            M.perce(0.9, 6.3, [(L / 2, 1.4, 0.5 if am % 360 == 0 else 1.9, 4.2)], CREME, 0.35)
            for s0, s1 in ((-0.44 * ONGLET, 0.5), (L - 0.5, L + 0.44 * ONGLET)): M.saillie(s0, s1, 0, 6.3, 0.44, CREME, 1.05)
        for z0, z1, d, b in ((6.3, 6.7, 0.24, None), (9.4, 10.0, 0.55, CORNICHE)): M.saillie(-d * ONGLET, L + d * ONGLET, z0, z1, d, CLAIR, joues=False, bande=b)
        M.pierre(0, L, 6.7, 9.4, [sous_moulure(6.7, 9.4)])
        for (ra, za, rb, zb), c in zip(((RAYON + 0.6, 10.0, 11.0, 14.16), (11.0, 14.16, 8.0, 15.42), (8.0, 15.42, 1.9, 18.0)), (VERT, VERRIERE, VERT)):
            T.plan([P(k, ra, za), P(k + 1, ra, za), P(k + 1, rb, zb), P(k, rb, zb)], c, (*dehors, 1.6))
    T.prisme(cx, cy, 1.9, 1.9, 18.0, 19.4, 8, CLAIR); T.prisme(cx, cy, 2.25, 0.0, 19.4, 20.7, 8, VERT); T.prisme(cx, cy, 0.1, 0.06, 20.7, 26.0, 4, (70, 76, 74))


def portique(T, FA):
    """À l'est : quatre colonnes de 5 m sur deux marches, entablement et fronton (relevé : toit à deux pentes de 6,5 à 8 m)."""
    x0, x1, y0, y1 = -760.2, -754.1, -105.9, -96.8; ym = (y0 + y1) / 2
    T.bloc(x0, y0 - 0.35, x1 + 0.6, y1 + 0.35, 0, 0.25, SOCLE, 'hsne'); T.bloc(x0, y0, x1 + 0.25, y1, 0.25, 0.5, SOCLE, 'hsne')
    for y in (-105.4, -103.2, -100.3, -97.5):
        T.bloc(-755.05, y - 0.45, -754.15, y + 0.45, 0.5, 0.72, CLAIR, 'hsnoe'); T.prisme(-754.6, y, 0.36, 0.31, 0.72, 4.75, 8, CLAIR); T.bloc(-755.05, y - 0.45, -754.15, y + 0.45, 4.75, 5.0, CLAIR, 'hbsnoe')
    T.bloc(x0, y0, x1, y1, 5.0, 6.2, CREME, 'bsne'); T.bloc(x0, y0 - 0.25, x1 + 0.25, y1 + 0.25, 6.2, 6.5, CLAIR, 'bsne')
    T.plan([(x1, y0, 6.5), (x1, y1, 6.5), (x1, ym, 8.0)], CREME, (1, 0, 0))
    for y, n in ((y0 - 0.25, -1), (y1 + 0.25, 1)): T.plan([(x0, y, 6.5), (x1 + 0.25, y, 6.5), (x1 + 0.25, ym, 8.05), (x0, ym, 8.05)], ZINC, (0, n, 1.2))


def aile(T, FA):
    """À l'ouest, vers le Rond-Point : la barre de l'entrée (35 m, comble à deux pentes), son avant-corps à trois portes cintrées
    et le corps bas qui la relie à la rotonde (relevé : 6,5 m, faîtage 8)."""
    X0, X1, Y0, Y1, XL = -811.2, -801.0, -119.0, -83.7, -790.6; xm = (X0 + X1) / 2
    O = Mur(T, (X0, Y0), (X0, Y1), (-1, 0), FA); O.saillie(0, O.L, 0, 0.8, 0.12, SOCLE, bande=REFEND)
    O.fenetres(0.8, 6.0, [2.0, 5.2, 8.4, 11.6] + [O.L - s for s in (2.0, 5.2, 8.4, 11.6)])
    for a, b, n in (((X0, Y1), (X1, Y1), (0, 1)), ((X1, Y1 - 0.9), (XL, Y1 - 0.9), (0, 1)), ((X0, Y0), (X1, Y0), (0, -1)), ((X1, Y0 + 1.0), (XL, Y0 + 1.0), (0, -1))):
        M = Mur(T, a, b, n, FA); M.saillie(0, M.L, 0, 0.8, 0.12, SOCLE, bande=REFEND); M.fenetres(0.8, 6.0, [M.L / 2 + e for e in (-3.2, 0.0, 3.2)]); M.saillie(-0.3, M.L, 6.0, 6.5, 0.3, CLAIR, bande=CORNICHE)
    for y, n in ((Y1 - 0.9, 's'), (Y0 + 1.0, 'n')): T.bloc(X1, min(y, y + (0.9 if n == 's' else -1.0)), X1 + 0.01, max(y, y + (0.9 if n == 's' else -1.0)), 0, 6.5, CREME, 'e')
    O.saillie(-0.3, O.L + 0.3, 6.0, 6.5, 0.3, CLAIR, bande=CORNICHE)
    T.plan([(X1, Y0 + 1.0, 6.5), (XL, Y0 + 1.0, 6.5), (XL, Y1 - 0.9, 6.5), (X1, Y1 - 0.9, 6.5)], ZINC, (0, 0, 1))
    for x, n in ((X0 - 0.3, -1), (X1, 1)): T.plan([(x, Y0 - 0.3, 6.5), (x, Y1 + 0.3, 6.5), (xm, Y1 + 0.3, 8.0), (xm, Y0 - 0.3, 8.0)], ZINC, (n, 0, 1.2))
    for y, n in ((Y0, -1), (Y1, 1)): T.plan([(X0, y, 6.5), (X1, y, 6.5), (xm, y, 8.0)], CREME, (0, n, 0))
    # avant-corps de l'entrée : trois portes vitrées, comble à croupes
    A0, B0, B1 = -814.4, -105.1, -97.5; E = Mur(T, (A0, B0), (A0, B1), (-1, 0), FA); E.saillie(-0.2, E.L + 0.2, 0, 0.25, 0.5, SOCLE)
    E.perce(0.0, 6.0, [(s, 0.9, 0.25, 3.5) for s in (1.5, 3.8, 6.1)], CLAIR, 0.4); E.saillie(-0.3, E.L + 0.3, 6.0, 6.5, 0.3, CLAIR, bande=CORNICHE)
    for y, n in ((B0, 's'), (B1, 'n')): S = Mur(T, (A0, y), (X0, y), (0, -1 if n == 's' else 1), FA); S.pierre(0, S.L, 0, 6.0, rangs(0, 3.7) + [sous_moulure(3.7, 6.0)]); T.bloc(A0, y - (0.3 if n == 's' else 0), X0, y + (0.3 if n == 'n' else 0), 6.0, 6.5, CLAIR, 'b' + n)
    xa, f0, f1 = (A0 + X0) / 2, B0 + 1.6, B1 - 1.6
    T.plan([(A0 - 0.3, B0 - 0.3, 6.5), (A0 - 0.3, B1 + 0.3, 6.5), (xa, f1, 7.6), (xa, f0, 7.6)], ZINC, (-1, 0, 1.2)); T.plan([(X0, B0 - 0.3, 6.5), (X0, B1 + 0.3, 6.5), (xa, f1, 7.6), (xa, f0, 7.6)], ZINC, (1, 0, 1.2))
    for y, f, n in ((B0 - 0.3, f0, -1), (B1 + 0.3, f1, 1)): T.plan([(A0 - 0.3, y, 6.5), (X0, y, 6.5), (xa, f, 7.6)], ZINC, (0, n, 1.2))


def theatre(T, FA):
    rotonde(T, FA); portique(T, FA); aile(T, FA)


def nappe(jet, cx, cy, profil, n=10, u1=0.67, filets=None):
    """Une nappe d'eau de révolution sur le matériau des jets (ni normale ni couleur) : `profil` [(rayon, z)] du haut vers le bas.
    `filets` (nombre, largeur en radians) : au lieu d'une nappe fermée, autant de filets séparés, qui laissent voir ce qu'elle entoure."""
    z0 = profil[0][1]; S = [[(2 * math.pi * q / n, u1 * q / n) for q in range(n + 1)]]
    if filets: S = [[(2 * math.pi * (k + 0.5) / filets[0] + e * filets[1] / 2, u1 * (k + 0.5 + 0.12 * e) / filets[0]) for e in (-1, 1)] for k in range(filets[0])]
    for (ra, za), (rb, zb) in zip(profil, profil[1:]):
        for B in S:
            k = jet.n()
            for a, u in B:
                for r, z in ((ra, za), (rb, zb)): jet.a['position'] += [cx + r * math.cos(a), z, -(cy + r * math.sin(a))]; jet.a['uv'] += [u, (z0 - z) / 2.6]
            for q in range(len(B) - 1): jet.idx += [k + 2 * q, k + 2 * q + 2, k + 2 * q + 3, k + 2 * q, k + 2 * q + 3, k + 2 * q + 1]


def cirque(R, jet, cx, cy, zw):
    """La fontaine du Cirque, de fonte sombre : sur un pied à huit pans, quatre enfants (les saisons) adossés au fût portent une
    grande vasque d'où l'eau tombe en nappe ; au-dessus, une petite vasque et sa pomme de pin."""
    F = FONTE
    for r0, r1, z0, z1, n in ((1.1, 1.0, 0, 0.55, 8), (0.42, 0.34, 0.55, 2.0, 8), (0.4, 1.95, 2.0, 2.42, 12), (1.95, 1.95, 2.42, 2.54, 12), (0.22, 0.18, 2.54, 3.2, 8), (0.2, 0.85, 3.2, 3.45, 10), (0.16, 0.0, 3.5, 3.95, 6)): R.prisme(0, 0, r0, r1, z0, z1, n, F)
    for r, z, n in ((1.0, 0.55, 8), (1.95, 2.54, 12), (0.85, 3.45, 10)): R.plan([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)], F, (0, 0, 1))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2; SC.verser_dans(R, SC.debout(), 0.66 * math.cos(a), 0.66 * math.sin(a), 0.55, a, 0.66, tuple(F))
    # T630 : la nappe fermée de la grande vasque cachait les quatre enfants ; huit filets, entre eux et de part et d'autre
    nappe(jet, cx, cy, [(1.97, 2.5), (2.08, 1.6), (2.14, zw)], filets=(8, 0.13)); nappe(jet, cx, cy, [(0.87, 3.42), (0.98, 2.9), (1.02, 2.56)], 10, 0.4)
    nappe(jet, cx, cy, [(1.7, zw + 0.02), (2.7, zw + 0.02)], 12)


def jets(jet, cx, cy, zw, rayon, n=6, haut=1.7):
    """Couronne de petits jets droits autour du jet central d'un bassin : une colonne fine qui monte, une gerbe étroite qui retombe."""
    for k in range(n):
        a = 2 * math.pi * (k + 0.5) / n; x, y = cx + rayon * math.cos(a), cy + rayon * math.sin(a)
        nappe(jet, x, y, [(0.05, zw), (0.09, zw + haut)], 3, 0.23); nappe(jet, x, y, [(0.09, zw + haut), (0.46, zw)], 4, 0.4)      # T630 : 14 triangles au lieu de 28

