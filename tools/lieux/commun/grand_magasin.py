"""Les grands magasins du boulevard Haussmann (T386, T530) : `ancien` (tours rondes à dôme bleuté, travées de fer et de verre entre pilastres,
bandeau de mosaïque, comble courbe à côtes, marquise de verre et store de toile) et `recent` (façades de pierre ordinaires de `maisons.py` au-dessus
d'un auvent continu à lambrequin rouge). Relief à couleurs de sommet, façades sur `atlas_magasins.py`, rez-de-chaussée dans `devantures.py`.
Le front du boulevard est `riche`, les rues de côté sont à plat. Champs de la fiche : docs/lieux/fiche.md, « volumes »."""
import math

import atlas_magasins as AM
import devantures as DV
import silhouettes as SI
from facades import RENVOI
from repere import oreilles
from volumes import retrait
from zones_outils import VERS_SOLEIL, Maille, lin, ombre_mur

PIERRE, CLAIR = (206, 196, 174), (226, 217, 197)
FER, VERRE_MARQUISE, PLOMB, OR, TOITURE = (44, 50, 54), (40, 56, 64), (112, 134, 150), (196, 156, 70), (112, 126, 136)
NOIR = (0.0, 0.0, 0.0, 0.0)
Z_ETAGE, FOND_VIT = 5.3, DV.FOND                                                    # premier étage d'un magasin ancien ; profondeur des vitrines
COINS = {n: (oreilles(q[3]), q[3], q[1], q[2]) for n, q in SI.pieces().items() if q[3]}  # triangles, contour, taille de chaque silhouette


class Etal:
    """Où tout se verse : `V` relief (vcFlat), `verre` les glaces, `couverts` ce qui abrite le trottoir (son ombre y est peinte), et trois maillages texturés selon la lumière (rasante, plein soleil, ombre portée)."""
    def __init__(self, V, O):
        att, fixe = {'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': NOIR}
        self.V, self.O = V, O; self.rasant, self.soleil, self.ombre = (Maille(att, fixe) for _ in range(3)); self.verre = Maille({'position': 3, 'normal': 3, 'uv': 2}); self.couverts = []

    def eclat(self, n, m):
        """(part de soleil direct, à l'ombre portée ?) d'une face de normale n, au point m."""
        nl = sum(a * b for a, b in zip(n, VERS_SOLEIL)); return nl, nl > 0.3 and bool(self.O.a_l_ombre(*(m[i] + n[i] * 1.6 for i in range(3))))

    @staticmethod
    def _normale(P, vers):
        a, b, c = P[0], P[1], P[2]; u, v = [b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)]
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); l = math.hypot(*n) or 1.0; s = 1 if sum(a * b for a, b in zip(n, vers)) >= 0 else -1
        return tuple(s * k / l for k in n)

    def _verser(self, M, P, n, lisse, **k):
        n0 = M.n(); M.face(P, n, **k)
        if lisse: M.a['normal'][n0 * 3:] = [v for q in lisse for v in (q[0], q[2], -q[1])]

    def tex(self, P, vers, nom, u=(0, 1), v=(0, 1), lisse=None, rasant=False):
        """Quadrilatère bas gauche, bas droit, haut droit, haut gauche, vu de dehors, sur un carreau de l'atlas."""
        n = self._normale(P, vers); nl, om = self.eclat(n, [sum(p[i] for p in P) / len(P) for i in range(3)]); a, b, c, d = AM.uv(nom, *u, *v)
        self._verser(self.rasant if rasant else self.ombre if om else self.soleil if nl > 0.3 else self.rasant, P, n, lisse, uv=[(a, c), (b, c), (b, d), (a, d)])

    def rel(self, P, vers, c, k=1.0, lisse=None, lampe=False):
        """Face de relief. `lampe` : éclairée par ses propres lampes, la même au soleil et à l'ombre ; `k` : force, une seule ou une par sommet."""
        n = self._normale(P, vers); nl, om = self.eclat(n, [sum(p[i] for p in P) / len(P) for i in range(3)]); w = 0.0 if om else min(1.0, max(0.0, nl / 0.45)); o = ombre_mur(nl) if om else (1, 1, 1)
        r = [1.0 + (g - 1.0) * 0.35 for g in RENVOI] if n[2] < -0.5 and not lampe else RENVOI
        self._verser(self.V, P, n, lisse, color=[[x * e * q * g ** (1 - w) for x, q, g in zip(lin(c), o, r)] for e in (k if isinstance(k, tuple) else [k] * len(P))])

    def tourne(self, T, prof, n, c, dehors=None, rx=1.0, ry=1.0, k=1.0, lampe=False, rayures=None):
        """Solide de révolution (ou à section ovale) à normales lisses : `prof` = [(z, rayon)] ou [(z, rayon, couleur)], `T(x, y, z)` son repère ; `dehors` : la seule
        direction d'où il se voit, l'autre moitié n'est pas dessinée."""
        dirn = lambda x, y: tuple(a - b for a, b in zip(T(x, y, 0), T(0, 0, 0)))
        for (za, ra, *ca), (zb, rb, *_) in zip(prof, prof[1:]):
            pente = (ra - rb) / max(1e-3, math.hypot(zb - za, ra - rb)); h = math.sqrt(max(0.0, 1 - pente * pente))
            for i in range(n):
                a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; m = dirn(math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2))
                if dehors and m[0] * dehors[0] + m[1] * dehors[1] < -0.3: continue
                q = lambda a, r, z: T(math.cos(a) * r * rx, math.sin(a) * r * ry, z); no = lambda a: (*[v * h for v in dirn(math.cos(a), math.sin(a))[:2]], pente)
                P, N = [q(a0, ra, za), q(a1, ra, za), q(a1, rb, zb), q(a0, rb, zb)], [no(a0), no(a1), no(a1), no(a0)]
                if rb < 1e-3: P, N = P[:3], N[:3]
                if ra < 1e-3: P, N = [P[0], P[2], P[3]], [N[0], N[2], N[3]]
                self.rel(P, (m[0], m[1], pente), rayures if rayures and i % 2 else ca[0] if ca else c, k, N, lampe)


class Front:
    """Un côté du contour, vu de dehors : `s` le long, `d` vers la rue, `z`."""
    def __init__(self, E, a, b):
        self.E, self.a = E, a; self.L = math.dist(a, b); self.t = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L); self.n = (self.t[1], -self.t[0]); self.riche = self.n[0] > 0.95

    def q(self, s, d, z): return (self.a[0] + self.t[0] * s + self.n[0] * d, self.a[1] + self.t[1] * s + self.n[1] * d, z)

    def mur(self, s0, s1, z0, z1, d, nom, u=(0, 1), v=(0, 1)): self.E.tex([self.q(s0, d, z0), self.q(s1, d, z0), self.q(s1, d, z1), self.q(s0, d, z1)], (*self.n, 0), nom, u, v)

    def pan(self, s0, s1, z0, z1, d, c, k=1.0, lampe=False): self.E.rel([self.q(s0, d, z0), self.q(s1, d, z0), self.q(s1, d, z1), self.q(s0, d, z1)], (*self.n, 0), c, k, lampe=lampe)

    def plat(self, s0, s1, d0, d1, z, c, haut=True, k=1.0, z1=None, lampe=False): self.E.rel([self.q(s0, d0, z), self.q(s1, d0, z), self.q(s1, d1, z if z1 is None else z1), self.q(s0, d1, z if z1 is None else z1)], (0, 0, 1 if haut else -1), c, k, lampe=lampe)

    def joue(self, s, d0, d1, z0, z1, c, sens, k=1.0, lampe=False): self.E.rel([self.q(s, d0, z0), self.q(s, d1, z0), self.q(s, d1, z1), self.q(s, d0, z1)], (self.t[0] * sens, self.t[1] * sens, 0), c, k, lampe=lampe)

    def bloc(self, s0, s1, d0, d1, z0, z1, c, faces='fgdhb', k=1.0, lampe=False):
        """f devant, g et d les côtés, h dessus, b dessous."""
        if 'f' in faces: self.pan(s0, s1, z0, z1, d1, c, k, lampe)
        if 'g' in faces: self.joue(s0, d0, d1, z0, z1, c, -1, k, lampe)
        if 'd' in faces: self.joue(s1, d0, d1, z0, z1, c, 1, k, lampe)
        if 'h' in faces: self.plat(s0, s1, d0, d1, z1, c, True, k, lampe=lampe)
        if 'b' in faces: self.plat(s0, s1, d0, d1, z0, c, False, k, lampe=lampe)

    def bandeau(self, s0, s1, z, h, d, c): self.bloc(s0, s1, 0, d, z, z + h, c, 'fhb')

    def carte(self, nom, s, d, z, ech=1.0, sens=1):
        """Une silhouette de papier face à la rue : son pied au milieu en (s, d, z), `sens` -1 retournée. Elle garde la lumière des vitrines partout."""
        T, C, l, h = COINS[nom]; M = self.E.rasant; n0 = M.n(); u0, u1, v0, v1 = AM.uv(nom, 0, 1, 0, 1)
        for a, b in C: x, y, w = self.q(s + (a - 0.5) * l * ech * sens, d, z + b * h * ech); M.a['position'] += [x, w, -y]; M.a['normal'] += [self.n[0], 0.0, -self.n[1]]; M.a['uv'] += [u0 + (u1 - u0) * a, v0 + (v1 - v0) * b]; M.a['aFen'] += NOIR
        for t in T: M.idx += [n0 + i for i in (t if sens > 0 else t[::-1])]

    def repere(self, s, d, z=0.0, ech=1.0): o = self.q(s, d, z); return lambda x, y, h: (o[0] + (self.n[0] * x + self.t[0] * y) * ech, o[1] + (self.n[1] * x + self.t[1] * y) * ech, z + h * ech)


def mats():
    """Trois lumières du même matériau de mur vitré : soleil rasant (le front du boulevard, avec le renvoi de la rue), plein soleil, ombre portée."""
    t = {'map': 'magasins', 'roughnessMap': 'magasins-m', 'metalnessMap': 'magasins-m'}; o = [v * r for v, r in zip(ombre_mur(0.8), RENVOI)]
    return [dict(nom=n, base='t38-vitres', tex=t, coul=[round(v * AM.GAIN, 4) for v in k]) for n, k in (('z-magasin', [1.8, 1.62, 1.42]), ('z-magasin-soleil', [1, 1, 1]), ('z-magasin-ombre', o))]


def travees(L, pas, bord=0.6):
    """Travées égales sur L mètres, au pas le plus proche : [(s0, s1)]."""
    n = int((L - 2 * bord + pas * 0.35) / pas); p = (L - 2 * bord) / n if n else 0; return [(bord + i * p, bord + (i + 1) * p) for i in range(n)]


def marquise(F, T):
    """Marquise continue sur le trottoir du boulevard : verre sombre en pente sur consoles de fer."""
    s0, s1 = T[0][0], T[-1][1]
    F.plat(s0, s1, 0.0, 2.3, 5.15, VERRE_MARQUISE, z1=4.75); F.plat(s0, s1, 0.0, 2.3, 5.1, (70, 92, 98), False, 1.0, z1=4.7, lampe=True); F.bloc(s0, s1, 2.22, 2.34, 4.55, 4.82, FER, 'fgdb'); F.pan(s0, s1, 4.6, 4.65, 2.35, OR)
    for a, b in T:
        for s in (a, (a + b) / 2):
            for g in (-1, 1): F.E.rel([F.q(s, 0.0, 4.6), F.q(s, 2.2, 4.68), F.q(s, 2.2, 4.76), F.q(s, 0.0, 5.12)], (F.t[0] * g, F.t[1] * g, 0), (78, 90, 92))


# ------------------------------------------------------------------ les deux magasins anciens

def statue(F, s, z, i):
    """Femme drapée debout sur sa console, un bras levé qui porte une corbeille ou une gerbe : figure originale."""
    c = (232, 224, 206); T = F.repere(s, 0.62, z, 1.35); F.bloc(s - 0.55, s + 0.55, 0.3, 1.1, z - 0.7, z, CLAIR, 'fgdb')
    F.E.tourne(T, [(0.0, 0.40), (0.8, 0.29), (1.32, 0.17), (1.52, 0.23), (1.68, 0.2), (1.76, 0.07), (1.92, 0.12), (2.08, 0.0)], 7, c, F.n, 0.8, 1.0)
    g = 1 if i % 2 else -1; P = lambda x, y, h: T(x, y * g, h)
    for a, b, r in (((0.0, 0.2, 1.6), (0.06, 0.42, 1.92), 0.07), ((0.06, 0.42, 1.92), (0.05, 0.22, 2.3), 0.055), ((0.05, -0.2, 1.6), (0.18, -0.34, 1.2), 0.07), ((0.18, -0.34, 1.2), (0.3, -0.06, 1.14), 0.055)):
        F.E.rel([P(a[0] + r, a[1] - r, a[2]), P(b[0] + r, b[1] - r, b[2]), P(b[0] + r, b[1] + r, b[2]), P(a[0] + r, a[1] + r, a[2])], (*F.n, 0.2), c)
    F.E.tourne(lambda x, y, h: P(x, y + 0.12, h), [(2.2, 0.12), (2.34, 0.24), (2.42, 0.18), (2.5, 0.0)], 6, OR if i % 2 else c, F.n)


def corps_ancien(F, T, H):
    """Étages d'une rue d'un magasin ancien : travées en creux de trois baies, colonnettes de fer, pilastres cannelés, mosaïque, attique."""
    zt = H - 6.6; n = max(2, round((zt - Z_ETAGE) / 4.0)); h = (zt - Z_ETAGE) / n; e = 0.0; cr = -0.5 if F.riche else -0.25
    for s0, s1 in [*T, (F.L, F.L)]:
        m = (s0 + s1) / 2; larg = min(7.0, (s1 - s0) * 0.82); a, b = (m - larg / 2, m + larg / 2) if s1 > s0 else (F.L, F.L)
        F.mur(e, a, Z_ETAGE, zt, 0.0, 'pierre', (0, min(1.0, (a - e) / 2.9)), (0, 1))
        av = 0.32 if F.riche else 0.03
        if e > 0 or a > 1.2:
            p = (max(0.0, (e + a) / 2 - 0.62), min(F.L, (e + a) / 2 + 0.62)) if e > 0 and s1 > s0 else (max(e, a - 1.0), a - 0.05) if s1 > s0 else (e + 0.05, min(F.L, e + 1.0))
            for k in range(n): F.mur(*p, Z_ETAGE + k * h, Z_ETAGE + (k + 1) * h, av, 'pilastre')
            if F.riche: [F.joue(s, 0, av, Z_ETAGE, zt, PIERRE, g) for s, g in ((p[0], -1), (p[1], 1))]; F.bloc(p[0] - 0.12, p[1] + 0.12, 0, 0.5, zt - 0.75, zt, CLAIR, 'fgdb')
        if s1 == s0: break
        for k in range(n): F.mur(a, b, Z_ETAGE + k * h, Z_ETAGE + (k + 1) * h, cr, 'travee')
        for s, g in ((a, 1), (b, -1)): F.joue(s, cr, 0, Z_ETAGE, zt, PIERRE, g)
        F.plat(a, b, cr, 0, zt, PIERRE, False)
        if F.riche:
            for k in (1, 2): F.pan(a + larg * k / 3 - 0.1, a + larg * k / 3 + 0.1, Z_ETAGE, zt, -0.18, FER)
        F.mur(s0, s1, zt + 0.45, zt + 2.0, 0.12, 'mosaique'); F.mur(s0, s1, zt + 2.2, H - 0.9, 0.0, 'attique'); F.mur(s0, s1, H - 0.9, H, 0.35, 'corniche'); e = b
    F.mur(0, T[0][0], zt, H, 0.0, 'pierre', (0, 0.2)); F.mur(T[-1][1], F.L, zt, H, 0.0, 'pierre', (0, 0.2))
    F.bandeau(0, F.L, zt, 0.45, 0.6, CLAIR); F.bandeau(0, F.L, zt + 2.0, 0.22, 0.4, CLAIR); F.bandeau(0, F.L, H - 0.2, 0.3, 0.95, CLAIR)


def comble(F, p, H, riche):
    """Comble courbe de métal à côtes, en trois pentes, ses lucarnes sur le boulevard. `p(k, s)` : point du contour reculé de la pente k."""
    Z = (0.1, 3.0, 5.2, 6.4); n = max(1, round(F.L / 8.5))
    for k in range(3):
        for i in range(n): a, b = i / n, (i + 1) / n; F.E.tex([(*p(k, a), H + Z[k]), (*p(k, b), H + Z[k]), (*p(k + 1, b), H + Z[k + 1]), (*p(k + 1, a), H + Z[k + 1])], (*F.n, 0.5), 'toit', (0, 1), (k / 3, (k + 1) / 3))
    for i in range(n if riche else 0):
        for x in (0.27, 0.73):
            s = (i + x) * F.L / n; F.mur(s - 0.75, s + 0.75, H + 0.3, H + 3.1, -0.15, 'lucarne', (0, 1), (0, 0.88)); F.bloc(s - 0.95, s + 0.95, -2.8, 0.05, H + 3.0, H + 3.25, PLOMB, 'fh')
            for g, y in ((-1, s - 0.75), (1, s + 0.75)): F.joue(y, -1.9, -0.15, H + 0.4, H + 3.0, TOITURE, g)


def tour(E, x, y, H, haut, dedans, porte):
    """Tour ronde d'angle : porche, étages à baies cintrées, mosaïque, terrasse, tambour à huit arcades, dôme bleuté à côtes, lanternon,
    flèche. `H` corniche du magasin, `haut` pointe, `dedans(x, y)` : ce côté est dans l'immeuble."""
    R, S = 5.0, 16; T = lambda a, b, z: (x + a, y + b, z); P = lambda a, r, z: (x + r * math.cos(a), y + r * math.sin(a), z)
    cote = lambda i, n=S: 2 * math.pi * i / n; vu = lambda i, n=S: not dedans(x + (R + 0.6) * math.cos(cote(i + 0.5, n)), y + (R + 0.6) * math.sin(cote(i + 0.5, n)))
    def mur(i, n, r0, r1, z0, z1, nom, u=(0, 1), v=(0, 1)): a, b = cote(i, n), cote(i + 1, n); N = [(math.cos(c), math.sin(c), 0) for c in (a, b, b, a)]; E.tex([P(a, r0, z0), P(b, r0, z0), P(b, r1, z1), P(a, r1, z1)], (math.cos((a + b) / 2), math.sin((a + b) / 2), 0.2), nom, u, v, N)
    def anneau(z, h, r0, r1, c, tout=False):
        for i in range(S):
            if tout or vu(i):
                a, b = cote(i), cote(i + 1); v = (math.cos((a + b) / 2), math.sin((a + b) / 2)); N = [(math.cos(k), math.sin(k), 0) for k in (a, b, b, a)]
                E.rel([P(a, r1, z), P(b, r1, z), P(b, r1, z + h), P(a, r1, z + h)], (*v, 0), c, lisse=N); E.rel([P(a, r0, z), P(b, r0, z), P(b, r1, z), P(a, r1, z)], (0, 0, -1), c)
    zt = H - 6.6; n = max(2, round((zt - Z_ETAGE) / 4.0)); h = (zt - Z_ETAGE) / n; f = (haut - H) / 20.0
    for i in range(S):
        if not vu(i): continue
        u = (0, 0.5) if i % 2 == 0 else (0.5, 1); mur(i, S, 4.6, 4.6, 0.1, 4.5, 'porte' if i // 2 % 2 == porte else 'pierre', (0, 1) if i % 2 else (1, 0)) if i // 2 % 2 == porte else mur(i, S, 4.6, 4.6, 0, 4.5, 'pierre', u)
        a = cote(i) if i % 2 == 0 else cote(i + 1)
        for k in range(n): mur(i, S, R - 0.25, R - 0.25, Z_ETAGE + k * h, Z_ETAGE + (k + 1) * h, 'rotonde', u)
        mur(i, S, R - 0.1, R - 0.1, zt + 0.45, zt + 2.0, 'mosaique', (0.2 * (i % 4), 0.2 * (i % 4) + 0.2)); mur(i, S, R - 0.25, R - 0.25, zt + 2.2, H - 0.9, 'attique', (0.34, 0.66) if i % 2 else (0.02, 0.34)); mur(i, S, R + 0.15, R + 0.15, H - 0.9, H, 'corniche', (0, 0.3))
    for i in range(0, S, 2):                                                       # huit piles engagées, du trottoir à la corniche
        if vu(i) or vu(i - 1): [E.tourne(lambda p, q, z, a=cote(i): (x + math.cos(a) * d + p, y + math.sin(a) * d + q, z), K, 5, CLAIR, (math.cos(cote(i)), math.sin(cote(i)))) for d, K in ((4.3, [(0, 0.38), (0.9, 0.33), (4.5, 0.29)]), (R - 0.25, [(Z_ETAGE, 0.27), (zt - 0.6, 0.24), (zt, 0.42)]))]
    anneau(4.5, 0.8, 4.4, R + 0.35, CLAIR); anneau(zt, 0.45, R - 0.3, R + 0.5, CLAIR); anneau(zt + 2.0, 0.22, R - 0.3, R + 0.3, CLAIR); anneau(H - 0.05, 0.4, 3.6, R + 0.85, CLAIR, True)
    # terrasse, tambour à arcades, colonnes détachées
    z = H + 0.35; zd = z + 6.0 * f
    for i in range(S): mur(i, S, R + 0.4, R + 0.4, z, z + 1.05, 'balustre', (0, 0.46))
    for i in range(8): mur(i * 2, S, 3.75, 3.75, z, zd, 'arcade', (0, 0.5)); mur(i * 2 + 1, S, 3.75, 3.75, z, zd, 'arcade', (0.5, 1))
    for i in range(8): E.tourne(lambda p, q, k, a=cote(i * 2): (x + math.cos(a) * 3.95 + p, y + math.sin(a) * 3.95 + q, k), [(z, 0.27), (zd - 0.5, 0.2), (zd, 0.38)], 5, CLAIR, (math.cos(cote(i * 2)), math.sin(cote(i * 2))))
    anneau(zd, 0.5, 3.6, 4.75, CLAIR, True)
    D = [(zd + 0.5, 4.25), (zd + 1.3 * f + 0.5, 4.2), (zd + 2.9 * f + 0.5, 3.85), (zd + 4.4 * f + 0.5, 3.05), (zd + 5.6 * f + 0.5, 1.95), (zd + 6.2 * f + 0.5, 1.15)]; zs = [(d[0] - D[0][0]) / (D[-1][0] - D[0][0]) for d in D]
    for (za, ra), (zb, rb), va, vb in zip(D, D[1:], zs, zs[1:]):
        for i in range(S):
            a, b = cote(i), cote(i + 1); g = math.hypot(zb - za, ra - rb); c, s = (zb - za) / g, (ra - rb) / g; N = [(math.cos(k) * c, math.sin(k) * c, s) for k in (a, b, b, a)]
            E.tex([P(a, ra, za), P(b, ra, za), P(b, rb, zb), P(a, rb, zb)], (math.cos((a + b) / 2) * c, math.sin((a + b) / 2) * c, s), 'dome', (0, 1), (va, vb), N)
    for i in range(8):                                                             # œils-de-bœuf dorés au pied du dôme
        a = cote(i, 8); t = (-math.sin(a), math.cos(a)); zc = D[1][0] + 0.55
        for r, d, c in ((0.62, 4.36, OR), (0.42, 4.4, (46, 58, 68))): E.rel([(x + math.cos(a) * d + t[0] * r * math.cos(j * math.pi / 3), y + math.sin(a) * d + t[1] * r * math.cos(j * math.pi / 3), zc + r * math.sin(j * math.pi / 3)) for j in range(6)], (math.cos(a), math.sin(a), 0), c)
    z = D[-1][0]; E.tourne(T, [(z, 1.45, OR), (z + 0.35, 1.45, OR), (z + 0.36, 1.0, FER), (z + 2.2 * f, 1.0, FER), (z + 2.21 * f, 1.35, CLAIR), (z + 2.5 * f, 1.35, PLOMB), (z + 3.1 * f, 1.05, PLOMB), (z + 3.8 * f, 0.4, OR), (z + 4.1 * f, 0.34, OR), (z + 4.4 * f, 0.12, FER), (haut, 0.0, FER)], 6, PLOMB)


# ------------------------------------------------------------------ les deux magasins plus récents

def recent(E, FA, c, v, vu):
    """Magasin récent (T530, d'après photos) : au-dessus de l'auvent, des façades de pierre à fenêtres régulières et balcons (`maisons.py`, genre 'm') ;
    en bas, granit ou laque, vitrines et portes. `maisons` : le front du boulevard [[s0, s1, corniche, étages, genre, ton]] ; `auvent` : [s0, avancée, avancée des pans d'angle]."""
    f, pieds, L = v['front'], [], []; h, ne, ton = f['corniche'], f['etages'], f['ton']; angle = lambda F, G: min(1.0, math.tan(max(0.0, math.atan2(F.t[0] * G.t[1] - F.t[1] * G.t[0], F.t[0] * G.t[0] + F.t[1] * G.t[1])) / 2)); N = [Front(E, a, b) for a, b in zip(c, c[1:] + c[:1])]
    for i, F in enumerate(N):
        if not any(vu(*F.q(F.L * k, 2.0, 0)[:2]) for k in (0.1, 0.5, 0.9)): continue
        b = F.q(F.L, 0, 0); pieds.append((*F.a, *b[:2], *F.n)); K = (angle(N[i - 1], F), angle(F, N[(i + 1) % len(N)])); devant = F.n[0] > 0.45 and F.L > 6; x = (*F.a, *b[:2], *F.n)
        if not devant: FA.plate(*x, h, ton, 40 + i, K); continue
        m = [(a, min(e, F.L), *q) for a, e, *q in f['maisons']] if F.riche else [(0.0, F.L, h, ne, 'm', ton)]; FA.perces = 1; FA.vitrines = FA.BO.sur(*x) if FA.BO and F.riche else []; FA.front(*x, m, 12.0, 40 + i, K, True); FA.perces = 2
        if FA.vitrines: FA.BO.poser(x, FA.vides, FA.mur_nu)      # T570 : deux enseignes de mode au pied des maisons d'avant l'auvent
        s0 = f['auvent'][0] if F.riche else 0.0; L.append((F, s0, F.L, f['auvent'][1 if F.riche else 2])); DV.rez(F, s0, F.L, [(s - F.a[1], l, g) for s, l, g in f['baies'] if F.riche] or [(F.L / 2, 3.2, 'porte')], f['pied'], 'ens-or', 4.35, i)
        for s in f.get('bannieres', []) if F.riche else []: DV.banniere(F, s - F.a[1], 7.6, 'ban-rouge')
    DV.auvent(E, L, f['rouge']); R = retrait(c, 2.0)
    for t in oreilles(R): E.rel([(*R[i], h + 3.2) for i in t], (0, 0, 1), TOITURE)
    return pieds


def grand_magasin(E, FA, c, v, vu):
    """Volume `v` = {genre: 'ancien' ou 'recent', haut, tours, statues, front} sur le contour `c`. `vu(x, y)` : ce point du sol se voit-il du lieu ?
    Rend les pieds de murs [(x0, y0, x1, y1, nx, ny)]."""
    if v['genre'] == 'recent': return recent(E, FA, c, v, vu)
    H, pieds, f = v['haut'], [], v['front']; cotes = list(zip(c, c[1:] + c[:1])); R = [retrait(c, d) for d in (0.0, 1.0, 3.4, 7.5)]; pris = lambda q: any(math.dist(q, t[:2]) < 4.7 for t in v['tours'])
    for i, (a, b) in enumerate(cotes):
        F = Front(E, a, b); j = (i + 1) % len(c)
        if not any(vu(*F.q(F.L * k, 2.0, 0)[:2]) for k in (0.1, 0.5, 0.9)): continue
        pieds.append((*a, *b, *F.n)); p = lambda k, s: tuple(u + (w - u) * s for u, w in zip(R[k][i], R[k][j]))
        if pris(a) and pris(b): continue                                           # pan coupé caché par sa tour
        T = travees(F.L, 8.5, 4.0 if F.riche else 0.6)
        if not T:
            for z0, z1 in ((0, Z_ETAGE), (Z_ETAGE, H / 2), (H / 2, H)): F.mur(0, F.L, z0, z1, 0, 'pierre', (0, min(1, F.L / 8.4)))
            F.bandeau(0, F.L, H - 0.2, 0.3, 0.95, CLAIR)
        else:
            corps_ancien(F, T, H)
            if F.riche:
                B = [(s - a[1], l, g) for s, l, g in f['baies']]; s0, s1 = min(T[0][0], B[0][0] - B[0][1] / 2 - 0.2), max(T[-1][1], B[-1][0] + B[-1][1] / 2 + 0.2); DV.rez(F, 0, F.L, B, 'laque', 'ens-porte', i0=2 * i); F.pan(0, F.L, DV.Z_LAQUE, Z_ETAGE, 0.0, PIERRE); marquise(F, T); DV.store(F, s0, s1)
                for k, r in enumerate(v['statues']): statue(F, T[r][0], 7.4, k)
                for r in f['fleurs']: DV.bouquet(F, sum(T[r]) / 2, 10.6, r)
                for r in f['bannieres']: DV.banniere(F, T[r][0], 7.4, 'ban-verte')
            else: n = max(1, round(F.L / 3.8)); [F.mur(F.L * k / n, F.L * (k + 1) / n, 0, DV.Z_LAQUE, 0.0, 'laque' if k % 3 == 2 else 'flanc', (0, 1) if k % 3 else (1, 0)) for k in range(n)]; F.pan(0, F.L, DV.Z_LAQUE, Z_ETAGE, 0.0, PIERRE)
        comble(F, p, H, F.riche and T)
    for t in oreilles(R[-1]): E.rel([(*R[-1][i], H + 6.4) for i in t], (0, 0, 1), TOITURE)
    dans = lambda x, y: all((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > -0.2 for a, b in cotes)
    for k, (x, y, h) in enumerate(v['tours']): tour(E, x, y, H, h, dans, k % 2)
    return pieds


def passerelle(E, f, lieu):
    """Pont couvert de verre entre deux immeubles, de `a` à `b` (points du jeu), du plancher `z0` au toit `z1`, large de `large`, à `niveaux` étages."""
    a, b = lieu(*f['a']), lieu(*f['b']); w = f['large'] / 2; n = f.get('niveaux', 1); h = (f['z1'] - f['z0']) / n
    for p, q in ((a, b), (b, a)):
        F = Front(E, p, q); m = max(1, round(F.L / 6.0)); F.a = F.q(0, w, 0)[:2]
        for k in range(n):
            for i in range(m): F.mur(F.L * i / m, F.L * (i + 1) / m, f['z0'] + k * h, f['z0'] + (k + 1) * h, 0, 'pont')
        for k in range(n + 1): z = f['z0'] + k * h; F.bloc(0, F.L, 0, 0.22, z - 0.2, z + 0.25, FER, 'fhb')
        for i in range(m + 1): F.bloc(F.L * i / m - 0.1, F.L * i / m + 0.1, 0, 0.16, f['z0'], f['z1'], FER, 'fgd')
        F.plat(0, F.L, -w, 0, f['z0'] - 0.2, (120, 130, 134), False); F.plat(0, F.L, 0.2, -w, f['z1'] + 0.25, PLOMB, z1=f['z1'] + 1.1)
