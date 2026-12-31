"""T1283 : le haut de l'Arc de triomphe, tel qu'on le trouve en se hissant sur le toit (50 m) : terrasse de dalles, parapet bas derrière la crête,
édicule de l'escalier, table d'orientation, présentoir du parachute. Tout est dans un maillage que le moteur ne dessine que la caméra haute
(`haut.dessus`, client/src/zones/hauteur.ts) ; seule la manche à air se voit d'en bas. Repère : e le long des Champs-Élysées, n vers le nord, depuis
le centre de l'Arc. Les cotes que la règle connaît (`TERRASSE`, `SAC`, `ESCALIER`, shared/arc.ts) sont comparées par client/test/t1283-sommet.test.ts."""
import math

import arc_etoile as AE
from jardin import Volumes
from zones_outils import VERS_SOLEIL

CX, CY = -0.5, 234.7                                       # le centre de l'Arc dans le repère du lieu (x vers le nord, y vers l'ouest)
E, N, Z = AE.P2, AE.L2, 49.54                              # demi-côtés du monument le long de e et de n, hauteur où l'on marche
SAC, ESCALIER = (0.0, 6.0, 0.6, 0.4, 1.5), (0.0, -12.0, 1.5, 2.0, 2.4)      # centre, demi-côtés, hauteur : ceux de la règle
CRETE = 0.45                                               # retrait des palmettes et du couronnement
PASSE = 2.25                                               # demi-largeur du passage laissé dans la crête au milieu de chaque côté, d'où l'on saute
PIERRE, CLAIRE, JOINT, USEE = AE.PIERRE, (200, 196, 179), (112, 107, 99), (196, 190, 178)
DALLES = ((190, 187, 166), (195, 192, 171), (186, 183, 163), (193, 189, 167))
CANIVEAU, ZINC, BOIS, METAL = (128, 123, 115), (150, 158, 166), (44, 62, 52), (52, 55, 60)
ORANGE, VIF, SANGLE, BLANC = (255, 92, 14), (255, 140, 30), (34, 36, 44), (240, 238, 230)
EMAIL, TRAIT = (206, 220, 226), (58, 84, 110)
MAT = (0.0, -12.9, 51.95, 59.0)                            # mât de la manche à air, sur l'édicule : e, n, pied, tête


class Atelier:
    """Dessine en (e, n, z) dans un `Volumes` du lieu, que `etoile_paris.poser` remet dans le jeu."""
    def __init__(self, V): self.V = V

    def plan(self, pts, c, vers, k=1.0): self.V.plan([(CX + n, CY - e, z) for e, n, z in pts], c, (vers[1], -vers[0], vers[2]), k)

    def dalle(self, e0, n0, e1, n1, z, c, k=1.0): self.plan([(e0, n0, z), (e1, n0, z), (e1, n1, z), (e0, n1, z)], c, (0, 0, 1), k)

    def bloc(self, e0, n0, e1, n1, z0, z1, c, faces='eonsh', k=1.0):
        """Faces voulues : est, ouest, nord, sud, haut, bas."""
        e0, e1, n0, n1 = min(e0, e1), max(e0, e1), min(n0, n1), max(n0, n1)
        P = {'e': ([(e1, n0), (e1, n1)], (1, 0, 0)), 'o': ([(e0, n0), (e0, n1)], (-1, 0, 0)), 'n': ([(e0, n1), (e1, n1)], (0, 1, 0)), 's': ([(e0, n0), (e1, n0)], (0, -1, 0))}
        for f in faces:
            if f in 'hb': z = z1 if f == 'h' else z0; self.plan([(e0, n0, z), (e1, n0, z), (e1, n1, z), (e0, n1, z)], c, (0, 0, 1 if f == 'h' else -1), k); continue
            (a, b), v = P[f]; self.plan([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], c, v, k)


def palmettes():
    """Les palmettes de la crête, une tous les 1,5 m : (côté 'e' ou 'n', signe, abscisse le long du côté). Le passage du milieu n'en a pas."""
    return [(ax, sg, (k - (m - 1) / 2) * 1.5) for ax, m in (('e', 29), ('n', 14)) for sg in (-1, 1) for k in range(m) if abs(k - (m - 1) / 2) * 1.5 > PASSE + 0.1]


def dent(u): return [(u - 0.3, 0.0), (u + 0.3, 0.0), (u + 0.4, 0.24), (u, 0.5), (u - 0.4, 0.24)]


def sol(A):
    """Dalles posées sur leur joint sombre, un caniveau au pied du parapet, et le relèvement du milieu dit par un cadre de pierre claire : sans marche,
    la règle marche à plat."""
    a, b = E - CRETE, N - CRETE; A.dalle(-a, -b, a, b, Z + 0.012, JOINT); z = Z + 0.024
    for sg in (-1, 1):
        A.bloc(sg * (a - 0.08), -b + 0.08, sg * (a - 0.42), b - 0.08, z, z, CANIVEAU, 'h'); A.bloc(-a + 0.42, sg * (b - 0.08), a - 0.42, sg * (b - 0.42), z, z, CANIVEAU, 'h')
    a, b, j = a - 0.45, b - 0.45, 0.022; me, mn = 8, 17; de, dn = 2 * a / me, 2 * b / mn; ce, cn = 2, 3      # le cadre clair : à deux rangs de dalles du bord en e, trois en n
    for i in range(me):
        for q in range(mn):
            cadre = ce <= i < me - ce and cn <= q < mn - cn and (i in (ce, me - ce - 1) or q in (cn, mn - cn - 1)); s = (i * 5 + q * 3 + (i * q) % 7) % 11
            A.dalle(-a + de * i + j, -b + dn * q + j, -a + de * (i + 1) - j, -b + dn * (q + 1) - j, z, CLAIRE if cadre else DALLES[s % 4], 0.98 + 0.004 * s)


def bord(A):
    """Le parapet, dehors du rectangle où l'on marche : 28 cm, sous les 30 cm que la règle accorde à ce qu'on enjambe en courant ; au milieu de
    chaque côté, un seuil de 10 cm entre deux dés, marqué d'une bande vive, d'où l'on saute. Puis le dos des palmettes, qui n'avaient qu'une face."""
    for ax in 'en':
        demi, large = ((E, N) if ax == 'e' else (N, E)); d0, d1 = demi - CRETE + 0.01, demi - CRETE + 0.21
        for sg in (-1, 1):
            f0 = {('e', 1): 'eob', ('e', -1): 'oeb', ('n', 1): 'nsb', ('n', -1): 'snb'}[ax, sg]; bouts = 'ns' if ax == 'e' else 'eo'
            B = lambda t0, t1, z1, c, f, k=1.0: A.bloc(*((sg * d0, t0, sg * d1, t1) if ax == 'e' else (t0, sg * d0, t1, sg * d1)), Z, z1, c, f, k)
            for s in (-1, 1): B(s * (PASSE + 0.4), s * (large - CRETE), Z + 0.28, PIERRE, f0 + 'h'); B(s * PASSE, s * (PASSE + 0.4), Z + 0.3, CLAIRE, f0 + 'h' + bouts)
            B(-PASSE, PASSE, Z + 0.1, USEE, f0 + 'h'); B(-1.1, 1.1, Z + 0.106, VIF, 'h', 0.6)
    for ax, sg, u in palmettes():
        d = CRETE + 0.02; A.plan([(sg * (E - d), a, Z + b) if ax == 'e' else (a, sg * (N - d), Z + b) for a, b in dent(u)], PIERRE, (-sg, 0, 0) if ax == 'e' else (0, -sg, 0), 0.92)


def edicule(A):
    """La sortie de l'escalier : un petit pavillon de pierre au toit de zinc, sa porte au nord ; un banc contre chaque long mur et une table
    d'orientation au sud, sans un mot d'écrit. Le tout tient dans l'emprise que la règle connaît."""
    e, n, w, h, z = ESCALIER; n0, n1 = n - h + 0.6, n + h - 0.12; m = w - 0.42; t = Z + z - 0.16; c = (0.0, (n0 + n1) / 2, Z + z + 0.18)
    A.bloc(-m, n0, m, n1, Z, t, CLAIRE, 'eosn'); A.bloc(-m - 0.1, n0 - 0.1, m + 0.1, n1 + 0.1, t, t + 0.12, ZINC, 'eonsb')
    K = [(sx * (m + 0.1), y, t + 0.12) for sx, y in ((-1, n0 - 0.1), (1, n0 - 0.1), (1, n1 + 0.1), (-1, n1 + 0.1))]
    for a, b, v in zip(K, K[1:] + K[:1], ((0, -1, 2), (1, 0, 2), (0, 1, 2), (-1, 0, 2))): A.plan([a, b, c], ZINC, v)
    P = lambda a, b, z0, z1, k, d=0.0, g=1.0: A.plan([(a, n1 + d, Z + z0), (b, n1 + d, Z + z0), (b, n1 + d, Z + z1), (a, n1 + d, Z + z1)], k, (0, 1, 0), g)
    P(-0.62, 0.62, 0.0, 2.14, PIERRE, 0.012, 0.8); P(-0.48, 0.48, 0.02, 2.02, BOIS, 0.02)
    for a, b in ((-0.4, -0.05), (0.05, 0.4)):
        for z0, z1 in ((0.14, 0.92), (1.04, 1.9)): P(a, b, z0, z1, BOIS, 0.03, 1.45)
    P(0.3, 0.36, 0.96, 1.08, (196, 168, 96), 0.05)
    for s in (-1, 1):
        a, b = s * (m + 0.04), s * w; A.bloc(a, n - 1.2, b, n + 1.6, Z + 0.38, Z + 0.46, BOIS, 'eonsh', 1.5)
        for q in (-0.95, 0.2, 1.35): A.bloc(a, n + q - 0.09, b - s * 0.05, n + q + 0.09, Z, Z + 0.38, PIERRE, 'eons', 0.85)
    s0, s1 = n - h, n0 - 0.02; T = lambda u, d, k=0.0: (u, s0 + (s1 - s0) * d, Z + 0.86 + 0.26 * d + k)
    for q in (-0.75, 0.75): A.bloc(q - 0.09, s0 + 0.14, q + 0.09, s1, Z, Z + 0.9, PIERRE, 'eos', 0.85)
    A.plan([T(-1.3, 0), T(1.3, 0), T(1.3, 1), T(-1.3, 1)], EMAIL, (0, -0.4, 1)); A.bloc(-1.3, s0, 1.3, s0 + 0.02, Z + 0.8, Z + 0.86, METAL, 's')
    A.plan([T(-1.2, 0.74, 0.006), T(1.2, 0.74, 0.006), T(1.2, 0.79, 0.006), T(-1.2, 0.79, 0.006)], TRAIT, (0, 0, 1))
    for q in range(-4, 5): A.plan([T(q * 0.05 - 0.014, 0.1, 0.006), T(q * 0.05 + 0.014, 0.1, 0.006), T(q * 0.27, 0.72, 0.006)], TRAIT, (0, 0, 1))


def presentoir(A):
    """Le parachute : un portant de métal, le sac orange qui y pend, deux faces vives, un fanion, et au sol un anneau peint qui le montre de loin et d'en haut."""
    e, n, w, h, z = SAC; z0 = Z + 0.034
    for k in range(20):
        t0, t1 = 2 * math.pi * k / 20, 2 * math.pi * (k + 1) / 20
        A.plan([(e + r * math.cos(t), n + r * math.sin(t), z0) for r, t in ((1.25, t0), (1.25, t1), (1.6, t1), (1.6, t0))], ORANGE if k % 2 else BLANC, (0, 0, 1), 0.92)
    A.bloc(-w, n - h, w, n + h, Z, Z + 0.09, METAL); A.bloc(-w, n - 0.05, w, n + 0.05, Z + z - 0.08, Z + z, METAL)
    for s in (-1, 1): A.bloc(s * w, n - 0.04, s * (w - 0.07), n + 0.04, Z + 0.09, Z + z, METAL, 'eons')
    a, b, zb, zh, p = 0.34, 0.2, Z + 0.42, Z + 1.3, 0.07                       # le sac : un ventre, une poche, des sangles, une bande claire
    for s in (-1, 1):
        y = lambda d: n + s * d; f = lambda q, c, k=1.0: A.plan(q, c, (0, s, 0.05), k)
        f([(-a, y(b), zb + p), (a, y(b), zb + p), (a, y(b), zh - 0.16), (-a, y(b), zh - 0.16)], ORANGE); f([(-a, y(b), zh - 0.16), (a, y(b), zh - 0.16), (a - 0.08, y(b - 0.12), zh), (-a + 0.08, y(b - 0.12), zh)], VIF)
        f([(-a, y(b), zb + p), (a, y(b), zb + p), (a - 0.05, y(b - 0.08), zb), (-a + 0.05, y(b - 0.08), zb)], ORANGE, 0.75)
        A.bloc(-0.24, y(b), 0.24, y(b + 0.07), zb + 0.14, zb + 0.48, VIF, 'eoh' + ('n' if s > 0 else 's'))
        for g in (-0.21, 0.21): f([(g - 0.035, y(b + 0.076), zb + p), (g + 0.035, y(b + 0.076), zb + p), (g + 0.035, y(b + 0.012), zh - 0.1), (g - 0.035, y(b + 0.012), zh - 0.1)], SANGLE)
        f([(-0.24, y(b + 0.08), zb + 0.3), (0.24, y(b + 0.08), zb + 0.3), (0.24, y(b + 0.08), zb + 0.36), (-0.24, y(b + 0.08), zb + 0.36)], BLANC)
        A.plan([(s * a, n - b, zb + p), (s * a, n + b, zb + p), (s * a, n + b, zh - 0.16), (s * a, n - b, zh - 0.16)], ORANGE, (s, 0, 0)); A.plan([(s * a, n - b, zh - 0.16), (s * a, n + b, zh - 0.16), (s * (a - 0.08), n + b - 0.12, zh), (s * (a - 0.08), n - b + 0.12, zh)], VIF, (s, 0, 0.4))
        A.bloc(s * 0.13, n - 0.02, s * 0.17, n + 0.02, zh - 0.02, Z + z - 0.08, SANGLE, 'eons')
    A.dalle(-a + 0.08, n - 0.08, a - 0.08, n + 0.08, zh, VIF)
    m = w - 0.035; A.bloc(m - 0.02, n - 0.02, m + 0.02, n + 0.02, Z + z, Z + 2.7, METAL, 'eons')
    for s in (-1, 1): A.plan([(m, n, Z + 2.68), (m, n, Z + 2.2), (m + 0.75, n, Z + 2.4)], ORANGE, (0, s, 0))


def ombres(A):
    """L'ombre posée au sol par l'édicule et le portant (rien n'en projette à cette hauteur) : à l'opposé du soleil."""
    S = (-VERS_SOLEIL[1], VERS_SOLEIL[0], VERS_SOLEIL[2]); z = Z + 0.029
    for e0, n0, e1, n1, h, c in ((-1.2, -13.4, 1.2, -10.1, 2.3, 0.56), (-0.6, 5.93, 0.6, 6.07, 1.45, 0.62), (-0.34, 5.8, 0.34, 6.2, 1.3, 0.62)):
        d = (-S[0] / S[2] * h, -S[1] / S[2] * h); P = [(a + f * d[0], b + f * d[1]) for f in (0, 1) for a, b in ((e0, n0), (e1, n0), (e1, n1), (e0, n1))]
        A.plan([(max(-E + 0.9, min(E - 0.9, p[0])), p[1], z) for p in enveloppe(P)], DALLES[0], (0, 0, 1), c); z += 0.001


def enveloppe(P):
    """Enveloppe convexe, dans le sens direct."""
    P = sorted(set(P)); r = []
    for L in (P, P[::-1]):
        m = []
        for p in L:
            while len(m) > 1 and (m[-1][0] - m[-2][0]) * (p[1] - m[-2][1]) - (m[-1][1] - m[-2][1]) * (p[0] - m[-2][0]) <= 0: m.pop()
            m.append(p)
        r += m[:-1]
    return r


def manche(plan):
    """La manche à air, au bout de son mât : le seul signe du saut visible d'en bas, donc dans un maillage du sol (`p_arc`). `plan` reçoit des (e, n, z)."""
    e, n, z0, z1 = MAT; r = 0.07                                                       # en aiguille : trois triangles, dessinés aussi du sol
    for a, b in ((0, 1), (1, 2), (2, 0)):
        A, B = [(e + r * math.cos(2.1 * q), n + r * math.sin(2.1 * q)) for q in (a, b)]; plan([(*A, z0), (*B, z0), (e, n, z1 + 0.5)], BLANC, (A[0] + B[0] - 2 * e, A[1] + B[1] - 2 * n, 0))
    # gonflée par un vent d'ouest, elle retombe un peu : trois bandes, trois pans
    X = [(0.03 + 0.83 * k, z1 - 0.42 - 0.09 * k * k, 0.36 - 0.06 * k) for k in range(4)]; C = [(0, 1), (-1, -0.7), (1, -0.7)]
    for k, ((x0, h0, r0), (x1, h1, r1)) in enumerate(zip(X, X[1:])):
        for (a, b), (c, d) in zip(C, C[1:] + C[:1]): plan([(e + x0, n + a * r0, h0 + b * r0), (e + x0, n + c * r0, h0 + d * r0), (e + x1, n + c * r1, h1 + d * r1), (e + x1, n + a * r1, h1 + b * r1)], BLANC if k % 2 else ORANGE, (0, a + c, b + d))


def construire():
    V = Volumes(); A = Atelier(V)
    for f in (sol, ombres, bord, edicule, presentoir): f(A)
    return V
