"""Les grands magasins du boulevard Haussmann (T386) : `ancien` (tours rondes à dôme bleuté, travées de fer et de verre entre pilastres,
bandeau de mosaïque, comble courbe à côtes, marquise de verre) et `falaise` (marbre clair, travées vitrées en saillie, étages en retrait à
balustrades). Relief à couleurs de sommet, façades sur `atlas_magasins.py`. Le front du boulevard est `riche`, les rues de côté sont à plat.
Ni nom ni enseigne. Champs de la fiche : docs/lieux/fiche.md, « volumes »."""
import math

import atlas_magasins as AM
from facades import RENVOI
from repere import Repere, oreilles
from volumes import retrait
from zones_outils import VERS_SOLEIL, Maille, lin, ombre_mur

PIERRE, CLAIR, SOUBASSEMENT, GRANIT, MARBRE = (206, 196, 174), (226, 217, 197), (150, 141, 126), (62, 58, 56), (224, 220, 210)
FER, BRONZE, VERRE_MARQUISE, PLOMB, OR, TOITURE = (44, 50, 54), (92, 72, 46), (40, 56, 64), (112, 134, 150), (196, 156, 70), (112, 126, 136)
ROBES = [(168, 46, 44), (36, 52, 84), (46, 94, 82), (228, 216, 196), (206, 164, 82), (92, 56, 72)]
NOIR = (0.0, 0.0, 0.0, 0.0)
Z_VIT, H_VIT, FOND_VIT, Z_ETAGE = 0.45, 4.3, 1.3, 5.3                               # vitrines : du dessus du socle au linteau, profondeur ; premier étage


class Etal:
    """Où tout se verse : `V` relief (vcFlat), et trois maillages texturés selon la lumière (rasante, plein soleil, ombre portée)."""
    def __init__(self, V, O):
        att, fixe = {'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': NOIR}
        self.V, self.O = V, O; self.rasant, self.soleil, self.ombre = (Maille(att, fixe) for _ in range(3))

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

    def tex(self, P, vers, nom, u=(0, 1), v=(0, 1), lisse=None):
        """Quadrilatère bas gauche, bas droit, haut droit, haut gauche, vu de dehors, sur un carreau de l'atlas."""
        n = self._normale(P, vers); nl, om = self.eclat(n, [sum(p[i] for p in P) / len(P) for i in range(3)]); a, b, c, d = AM.uv(nom, *u, *v)
        self._verser(self.ombre if om else self.soleil if nl > 0.3 else self.rasant, P, n, lisse, uv=[(a, c), (b, c), (b, d), (a, d)])

    def rel(self, P, vers, c, k=1.0, lisse=None, lampe=False):
        """Face de relief. `lampe` : éclairée par ses propres lampes, la même au soleil et à l'ombre."""
        n = self._normale(P, vers); nl, om = self.eclat(n, [sum(p[i] for p in P) / len(P) for i in range(3)]); w = 0.0 if om else min(1.0, max(0.0, nl / 0.45)); o = ombre_mur(nl) if om else (1, 1, 1)
        r = [1.0 + (g - 1.0) * 0.35 for g in RENVOI] if n[2] < -0.5 and not lampe else RENVOI
        self._verser(self.V, P, n, lisse, color=[[x * k * q * g ** (1 - w) for x, q, g in zip(lin(c), o, r)]] * len(P))

    def tourne(self, T, prof, n, c, dehors=None, rx=1.0, ry=1.0):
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
                self.rel(P, (m[0], m[1], pente), ca[0] if ca else c, lisse=N)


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

    def repere(self, s, d, z=0.0, ech=1.0): o = self.q(s, d, z); return lambda x, y, h: (o[0] + (self.n[0] * x + self.t[0] * y) * ech, o[1] + (self.n[1] * x + self.t[1] * y) * ech, z + h * ech)


def mats():
    """Trois lumières du même matériau de mur vitré : soleil rasant (le front du boulevard, avec le renvoi de la rue), plein soleil, ombre portée."""
    t = {'map': 'magasins', 'roughnessMap': 'magasins-m', 'metalnessMap': 'magasins-m'}; o = [round(v * r, 4) for v, r in zip(ombre_mur(0.8), RENVOI)]
    return [dict(nom=n, base='t38-vitres', tex=t, coul=k) for n, k in (('z-magasin', [1.8, 1.62, 1.42]), ('z-magasin-soleil', [1, 1, 1]), ('z-magasin-ombre', o))]


def travees(L, pas, bord=0.6):
    """Travées égales sur L mètres, au pas le plus proche : [(s0, s1)]."""
    n = int((L - 2 * bord + pas * 0.35) / pas); p = (L - 2 * bord) / n if n else 0; return [(bord + i * p, bord + (i + 1) * p) for i in range(n)]


# ------------------------------------------------------------------ rez-de-chaussée

def mannequin(F, s, d, z, robe, i):
    """Mannequin de vitrine sans visage, vu de la rue seulement."""
    large = 0.3 if i % 2 else 0.19; peau = (214, 186, 160)
    F.E.tourne(F.repere(s, d, z), [(0.42, large, robe), (1.02, 0.13, robe), (1.32, 0.19, robe), (1.45, 0.17, peau), (1.5, 0.05, peau), (1.58, 0.06, peau), (1.7, 0.095, peau), (1.84, 0.0, peau)], 6, robe, F.n, 0.75, 1.0)
    F.pan(s - 0.02, s + 0.02, z, z + 0.45, d, BRONZE)


def vitrine(F, s0, s1, i, riche):
    """Vitrine profonde et garnie : fond éclairé, sol et plafond clairs, glace en trois à cadre de bronze, estrade, mannequin et paquets."""
    z0, z1, m = Z_VIT, H_VIT, (s0 + s1) / 2; a, b = 'vit%d' % (i * 2 % 4), 'vit%d' % ((i * 2 + 1 + i // 2 % 2 * 2) % 4)
    if not riche: F.mur(s0, m, z0, z1, -0.12, a); F.mur(m, s1, z0, z1, -0.12, b, (1, 0)); return
    p = -FOND_VIT; sol, mur, toit = [((206, 178, 142), (222, 196, 160)), ((176, 178, 170), (166, 190, 186)), ((196, 160, 140), (224, 188, 176))][i % 3] + ((255, 246, 224),)
    F.mur(s0, m, z0, z1, p, a); F.mur(m, s1, z0, z1, p, b, (1, 0) if i % 3 == 1 else (0, 1))
    F.plat(s0, s1, p, 0, z0, sol, k=1.0, lampe=True); F.plat(s0, s1, p, 0, z1, toit, False, 1.25, lampe=True); F.joue(s0, p, 0, z0, z1, mur, 1, 0.95, True); F.joue(s1, p, 0, z0, z1, mur, -1, 0.95, True)
    w = s1 - s0
    for k in (1, 2): F.bloc(s0 + w * k / 3 - 0.035, s0 + w * k / 3 + 0.035, -0.09, 0.02, z0, z1, BRONZE, 'fgd')
    F.bloc(s0, s1, -0.09, 0.03, z1 - 0.62, z1 - 0.55, BRONZE, 'fb'); F.pan(s0, s1, z0, z0 + 0.12, 0.02, BRONZE); F.pan(s0, s1, z1 - 0.1, z1, 0.02, BRONZE)
    for k, x in enumerate((0.17, 0.62) if i % 2 else (0.38, 0.83)):
        s = s0 + w * x; F.bloc(s - 0.5, s + 0.5, -1.0, -0.3, z0, z0 + 0.24 + 0.14 * k, (236, 226, 208), 'fgdh', lampe=True)
        if k == i % 2: mannequin(F, s, -0.62, z0 + 0.24 + 0.14 * k, ROBES[(i * 2 + k) % 6], i + k)
        else:
            for j, (e, l, h) in enumerate(((-0.3, 0.2, 0.36), (0.02, 0.15, 0.24), (0.28, 0.13, 0.5))): F.bloc(s + e - l, s + e + l, -0.8, -0.45, z0 + 0.24 + 0.14 * k, z0 + 0.24 + 0.14 * k + h, ROBES[(i + j * 2 + 1) % 6], 'fgdh', lampe=True)


def entree(F, s0, s1, riche):
    """Entrée : quatre vantaux de bronze et de glace au fond d'un porche."""
    p = -0.2 if riche else -0.12; w = (s1 - s0) / 4
    for k in range(4): F.mur(s0 + w * k, s0 + w * (k + 1), 0.1, H_VIT, p, 'porte', (0, 1) if k % 2 else (1, 0))
    if riche:
        F.plat(s0, s1, p, 0.2, 0.1, (172, 164, 150)); F.pan(s0, s1, 0, 0.1, 0.2, GRANIT); F.plat(s0, s1, p, 0, H_VIT, (255, 244, 216), False, 1.2, lampe=True)
        for s, g in ((s0, 1), (s1, -1)): F.joue(s, p, 0, 0, H_VIT, CLAIR, g)


def rez(F, T, genre, entrees):
    """Socle, piles, vitrines ou entrées de chaque travée ; `T` travées, `entrees` leurs rangs."""
    larg = 7.0 if T and T[0][1] - T[0][0] > 8 else (T[0][1] - T[0][0]) * 0.82 if T else 0; e = 0.0; tuile = 'pierre' if genre == 'ancien' else 'socle'
    for i, (s0, s1) in enumerate(T):
        m = (s0 + s1) / 2; a, b = m - larg / 2, m + larg / 2; porte = i in entrees
        F.mur(e, a, 0.4, Z_ETAGE, 0.0, tuile, (0, min(1.0, (a - e) / AM.CARREAUX[tuile][4]))); F.bloc(e, a, 0, 0.07, 0, 0.45, GRANIT, 'fh' if F.riche else 'f')
        F.pan(a, b, H_VIT, Z_ETAGE, 0.0, SOUBASSEMENT if genre == 'falaise' else PIERRE)
        if porte: entree(F, a, b, F.riche)
        else: F.bloc(a, b, 0, 0.07, 0, Z_VIT, GRANIT, 'fh' if F.riche else 'f'); vitrine(F, a, b, i, F.riche)
        e = b
    F.mur(e, F.L, 0.4, Z_ETAGE, 0.0, tuile, (0, min(1.0, (F.L - e) / AM.CARREAUX[tuile][4]))); F.pan(e, F.L, 0, 0.45, 0.07, GRANIT)


def marquise(F, T, genre):
    """Marquise continue sur le trottoir du boulevard : verre sombre en pente sur consoles de fer, ou dalle mince à dessous lumineux."""
    s0, s1 = T[0][0], T[-1][1]
    if genre == 'falaise': F.bloc(s0, s1, 0, 2.3, 4.72, 5.0, (196, 190, 178), 'fgdh'); F.plat(s0, s1, 0, 2.3, 4.72, (226, 216, 196), False, 1.1, lampe=True); F.pan(s0, s1, 4.8, 4.86, 2.32, BRONZE); return
    F.plat(s0, s1, 0.0, 2.3, 5.15, VERRE_MARQUISE, z1=4.75); F.plat(s0, s1, 0.0, 2.3, 5.1, (70, 92, 98), False, 1.0, z1=4.7, lampe=True); F.bloc(s0, s1, 2.22, 2.34, 4.55, 4.82, FER, 'fgdb'); F.pan(s0, s1, 4.6, 4.65, 2.35, OR)
    for a, b in T:
        for s in (a, (a + b) / 2):
            for g in (-1, 1): F.E.rel([F.q(s, 0.0, 4.6), F.q(s, 2.2, 4.68), F.q(s, 2.2, 4.76), F.q(s, 0.0, 5.12)], (F.t[0] * g, F.t[1] * g, 0), (78, 90, 92))


# ------------------------------------------------------------------ les deux magasins anciens

def statue(F, s, z, i):
    """Femme drapée debout sur sa console, un bras levé qui porte une corbeille ou une gerbe : figure originale."""
    c = (232, 224, 206); T = F.repere(s, 0.62, z, 1.35); F.bloc(s - 0.55, s + 0.55, 0.3, 1.1, z - 0.7, z, CLAIR, 'fgdb')
    F.E.tourne(T, [(0.0, 0.40), (0.18, 0.37), (0.8, 0.29), (1.12, 0.25), (1.32, 0.17), (1.52, 0.23), (1.68, 0.2), (1.74, 0.07), (1.8, 0.075), (1.9, 0.12), (2.02, 0.1), (2.08, 0.0)], 8, c, F.n, 0.8, 1.0)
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
        if e > 0 or a > 1.2:
            p = (max(0.0, (e + a) / 2 - 0.62), min(F.L, (e + a) / 2 + 0.62)) if e > 0 and s1 > s0 else (max(e, a - 1.0), a - 0.05) if s1 > s0 else (e + 0.05, min(F.L, e + 1.0))
            for k in range(n): F.mur(*p, Z_ETAGE + k * h, Z_ETAGE + (k + 1) * h, 0.32, 'pilastre')
            for s, g in ((p[0], -1), (p[1], 1)): F.joue(s, 0, 0.32, Z_ETAGE, zt, PIERRE, g)
            if F.riche: F.bloc(p[0] - 0.12, p[1] + 0.12, 0, 0.5, zt - 0.75, zt, CLAIR, 'fgdb')
        if s1 == s0: break
        for k in range(n): F.mur(a, b, Z_ETAGE + k * h, Z_ETAGE + (k + 1) * h, cr, 'travee')
        for s, g in ((a, 1), (b, -1)): F.joue(s, cr, 0, Z_ETAGE, zt, PIERRE, g)
        F.plat(a, b, cr, 0, zt, PIERRE, False)
        if F.riche:
            for k in (1, 2): F.bloc(a + larg * k / 3 - 0.09, a + larg * k / 3 + 0.09, cr, -0.18, Z_ETAGE, zt, FER, 'fgd')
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
                E.rel([P(a, r1, z), P(b, r1, z), P(b, r1, z + h), P(a, r1, z + h)], (*v, 0), c, lisse=N); E.rel([P(a, r0, z), P(b, r0, z), P(b, r1, z), P(a, r1, z)], (0, 0, -1), c); E.rel([P(a, r0, z + h), P(b, r0, z + h), P(b, r1, z + h), P(a, r1, z + h)], (0, 0, 1), c)
    zt = H - 6.6; n = max(2, round((zt - Z_ETAGE) / 4.0)); h = (zt - Z_ETAGE) / n; f = (haut - H) / 20.0
    for i in range(S):
        if not vu(i): continue
        u = (0, 0.5) if i % 2 == 0 else (0.5, 1); mur(i, S, 4.6, 4.6, 0.1, 4.5, 'porte' if i // 2 % 2 == porte else 'pierre', (0, 1) if i % 2 else (1, 0)) if i // 2 % 2 == porte else mur(i, S, 4.6, 4.6, 0, 4.5, 'vit%d' % (i // 2 % 4), u)
        a = cote(i) if i % 2 == 0 else cote(i + 1)
        for k in range(n): mur(i, S, R - 0.25, R - 0.25, Z_ETAGE + k * h, Z_ETAGE + (k + 1) * h, 'rotonde', u)
        mur(i, S, R - 0.1, R - 0.1, zt + 0.45, zt + 2.0, 'mosaique', (0.2 * (i % 4), 0.2 * (i % 4) + 0.2)); mur(i, S, R - 0.25, R - 0.25, zt + 2.2, H - 0.9, 'attique', (0.34, 0.66) if i % 2 else (0.02, 0.34)); mur(i, S, R + 0.15, R + 0.15, H - 0.9, H, 'corniche', (0, 0.3))
    for i in range(0, S, 2):                                                       # huit piles engagées, du trottoir à la corniche
        if vu(i) or vu(i - 1): [E.tourne(lambda p, q, z, a=cote(i): (x + math.cos(a) * d + p, y + math.sin(a) * d + q, z), K, 5, CLAIR, (math.cos(cote(i)), math.sin(cote(i)))) for d, K in ((4.3, [(0, 0.36), (0.9, 0.36), (1.0, 0.3), (4.5, 0.28)]), (R - 0.25, [(Z_ETAGE, 0.42), (Z_ETAGE + 0.1, 0.26), (zt - 0.6, 0.24), (zt, 0.42)]))]
    anneau(4.5, 0.8, 4.4, R + 0.35, CLAIR); anneau(zt, 0.45, R - 0.3, R + 0.5, CLAIR); anneau(zt + 2.0, 0.22, R - 0.3, R + 0.3, CLAIR); anneau(H - 0.05, 0.4, 3.6, R + 0.85, CLAIR, True)
    # terrasse, tambour à arcades, colonnes détachées
    z = H + 0.35; zd = z + 6.0 * f
    for i in range(S): mur(i, S, R + 0.4, R + 0.4, z, z + 1.05, 'balustre', (0, 0.46))
    for i in range(8): mur(i * 2, S, 3.75, 3.75, z, zd, 'arcade', (0, 0.5)); mur(i * 2 + 1, S, 3.75, 3.75, z, zd, 'arcade', (0.5, 1))
    for i in range(8): E.tourne(lambda p, q, k, a=cote(i * 2): (x + math.cos(a) * 3.95 + p, y + math.sin(a) * 3.95 + q, k), [(z, 0.36), (z + 0.5, 0.36), (z + 0.6, 0.23), (zd - 0.6, 0.2), (zd, 0.38)], 6, CLAIR, (math.cos(cote(i * 2)), math.sin(cote(i * 2))))
    anneau(zd, 0.5, 3.6, 4.75, CLAIR, True)
    D = [(zd + 0.5, 4.25), (zd + 1.3 * f + 0.5, 4.2), (zd + 2.9 * f + 0.5, 3.85), (zd + 4.4 * f + 0.5, 3.05), (zd + 5.6 * f + 0.5, 1.95), (zd + 6.2 * f + 0.5, 1.15)]; zs = [(d[0] - D[0][0]) / (D[-1][0] - D[0][0]) for d in D]
    for (za, ra), (zb, rb), va, vb in zip(D, D[1:], zs, zs[1:]):
        for i in range(S):
            a, b = cote(i), cote(i + 1); g = math.hypot(zb - za, ra - rb); c, s = (zb - za) / g, (ra - rb) / g; N = [(math.cos(k) * c, math.sin(k) * c, s) for k in (a, b, b, a)]
            E.tex([P(a, ra, za), P(b, ra, za), P(b, rb, zb), P(a, rb, zb)], (math.cos((a + b) / 2) * c, math.sin((a + b) / 2) * c, s), 'dome', (0, 1), (va, vb), N)
    for i in range(8):                                                             # œils-de-bœuf dorés au pied du dôme
        a = cote(i, 8); t = (-math.sin(a), math.cos(a)); zc = D[1][0] + 0.55
        for r, d, c in ((0.62, 4.36, OR), (0.42, 4.4, (46, 58, 68))): E.rel([(x + math.cos(a) * d + t[0] * r * math.cos(j * math.pi / 4), y + math.sin(a) * d + t[1] * r * math.cos(j * math.pi / 4), zc + r * math.sin(j * math.pi / 4)) for j in range(8)], (math.cos(a), math.sin(a), 0), c)
    z = D[-1][0]; E.tourne(T, [(z, 1.45, OR), (z + 0.35, 1.45, OR), (z + 0.36, 1.0, FER), (z + 2.2 * f, 1.0, FER), (z + 2.21 * f, 1.35, CLAIR), (z + 2.5 * f, 1.35, PLOMB), (z + 3.1 * f, 1.05, PLOMB), (z + 3.8 * f, 0.4, OR), (z + 4.1 * f, 0.34, OR), (z + 4.4 * f, 0.12, FER), (haut, 0.0, FER)], 8, PLOMB)
    for i in range(6): a = cote(i, 6); E.tourne(lambda p, q, k: (x + math.cos(a) * 1.16 + p, y + math.sin(a) * 1.16 + q, k), [(z + 0.35, 0.14), (z + 2.2 * f, 0.12)], 4, CLAIR, (math.cos(a), math.sin(a)))


# ------------------------------------------------------------------ les deux magasins plus récents

def marbre(F, s0, s1, z0, z1, d=0.0):
    """Dalles de marbre, au vrai pas des joints."""
    n = max(1, round((z1 - z0) / 4.2)); [F.mur(s0, s1, z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n, d, 'marbre', (0, min(1.0, (s1 - s0) / 8.4))) for k in range(n) if s1 - s0 > 0.02]


def corps_falaise(F, T, zc, double):
    """Falaise : travées vitrées en saillie à pans coupés, sur toute la hauteur, entre des trumeaux de marbre aveugles ; `double` : deux par travée."""
    z0, z1 = 6.4, zc - 2.6; n = max(2, round((z1 - z0) / 3.9)); h = (z1 - z0) / n; e = 0.0; B = []
    for a, b in T: m = (a + b) / 2; B += [(m - 3.35, m - 0.55, 0.5, 0.35), (m + 0.55, m + 3.35, 0.5, 0.35)] if double else [(m - 2.8, m + 2.8, 1.0, 1.15)]
    for a, b, d, c in B if F.riche else [(a + 1.4, b - 1.4, 0.0, 0.0) for a, b in T]:
        marbre(F, e, a, Z_ETAGE, zc); marbre(F, a, b, z1 + 0.35, zc); marbre(F, a, b, Z_ETAGE, z0 - 0.3); e = b
        if not d: [F.mur(a, b, z0 - 0.3 + k * (z1 - z0 + 0.65) / n, z0 - 0.3 + (k + 1) * (z1 - z0 + 0.65) / n, 0.0, 'nervure') for k in range(n)]; continue
        Q = [(a, 0.0), (a + c, d), (b - c, d), (b, 0.0)]; u = [0.0, c / (b - a), 1 - c / (b - a), 1.0]; P = lambda q, z, k=0.0: F.q(q[0] + (k if q[0] > (a + b) / 2 else -k), q[1] + (k if q[1] else 0), z)
        for (p, q), (ua, ub) in zip(zip(Q, Q[1:]), zip(u, u[1:])):
            v = (F.n[0] * (q[0] - p[0]) - F.t[0] * (q[1] - p[1]), F.n[1] * (q[0] - p[0]) - F.t[1] * (q[1] - p[1]))
            for k in range(n): F.E.tex([P(p, z0 + k * h), P(q, z0 + k * h), P(q, z0 + (k + 1) * h), P(p, z0 + (k + 1) * h)], (*v, 0), 'nervure', (ua, ub))
            for za, zb in ((z0 - 0.3, z0), (z1, z1 + 0.35)): F.E.rel([P(p, za, 0.14), P(q, za, 0.14), P(q, zb, 0.14), P(p, zb, 0.14)], (*v, 0), MARBRE)
        F.E.rel([P(q, z0 - 0.3, 0.14) for q in Q], (0, 0, -1), MARBRE); F.E.rel([P(q, z1 + 0.35, 0.14) for q in Q], (0, 0, 1), MARBRE)
    marbre(F, e, F.L, Z_ETAGE, zc); F.bandeau(0, F.L, zc - 0.7, 0.7, 0.45, MARBRE)


def grand_magasin(E, c, v, vu):
    """Volume `v` = {genre: 'ancien' ou 'falaise', haut, tours, entrees, double} sur le contour `c`. `vu(x, y)` : ce point du sol se voit-il du lieu ?
    Rend les pieds de murs [(x0, y0, x1, y1, nx, ny)]."""
    H, genre, pieds = v['haut'], v['genre'], []; cotes = list(zip(c, c[1:] + c[:1])); D = [0.0, 1.0, 3.4, 7.5] if genre == 'ancien' else [0.0, 2.6, 6.0]; R = [retrait(c, d) for d in D]
    pris = lambda q: any(math.dist(q, t[:2]) < 4.7 for t in v.get('tours', [])); murs = v['haut'] * 0.72
    for i, (a, b) in enumerate(cotes):
        F = Front(E, a, b); j = (i + 1) % len(c)
        if not any(vu(*F.q(F.L * k, 2.0, 0)[:2]) for k in (0.1, 0.5, 0.9)): continue
        pieds.append((*a, *b, *F.n)); p = lambda k, s: tuple(u + (w - u) * s for u, w in zip(R[k][i], R[k][j]))
        if pris(a) and pris(b): continue                                           # pan coupé caché par sa tour
        T = travees(F.L, 8.5, 4.0 if F.riche and genre == 'ancien' else 0.6); n = len(T); E_ = [n + k if k < 0 else k for k in v.get('entrees', [])] if F.riche else [n // 2] if n > 3 else []
        if not T:
            tuile = 'pierre' if genre == 'ancien' else 'marbre'; F.mur(0, F.L, 0, Z_ETAGE, 0, 'pierre' if genre == 'ancien' else 'socle', (0, min(1, F.L / 4.2)))
            for z, w in ((Z_ETAGE, H / 2), (H / 2, H if genre == 'ancien' else murs)): F.mur(0, F.L, z, w, 0, tuile, (0, min(1, F.L / 8.4)))
            if genre == 'ancien': F.bandeau(0, F.L, H - 0.2, 0.3, 0.95, CLAIR)
        else:
            rez(F, T, genre, E_); corps_ancien(F, T, H) if genre == 'ancien' else corps_falaise(F, T, murs, v.get('double'))
            if F.riche:
                marquise(F, T, genre)
                for k, r in enumerate(v.get('statues', [])): statue(F, T[r][0], 7.4, k)
        if genre == 'ancien': comble(F, p, H, F.riche and T); continue
        for k, (za, zb) in enumerate(((murs, H * 0.86), (H * 0.86, H))):           # deux étages en retrait, chacun derrière sa balustrade
            E.rel([(*p(k, 0), za), (*p(k, 1), za), (*p(k + 1, 1), za), (*p(k + 1, 0), za)], (0, 0, 1), CLAIR); m = max(1, round(F.L / 8.4))
            for s in range(m): E.tex([(*p(k + 1, s / m), za), (*p(k + 1, (s + 1) / m), za), (*p(k + 1, (s + 1) / m), zb), (*p(k + 1, s / m), zb)], (*F.n, 0), 'retrait'); E.tex([(*p(k, s / m), za), (*p(k, (s + 1) / m), za), (*p(k, (s + 1) / m), za + 1.1), (*p(k, s / m), za + 1.1)], (*F.n, 0), 'balustre')
    for t in oreilles(R[-1]): E.rel([(*R[-1][i], H + (6.4 if genre == 'ancien' else 0.0)) for i in t], (0, 0, 1), TOITURE)
    dans = lambda x, y: all((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > -0.2 for a, b in cotes)
    for k, (x, y, h) in enumerate(v.get('tours', [])): tour(E, x, y, H, h, dans, k % 2)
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
