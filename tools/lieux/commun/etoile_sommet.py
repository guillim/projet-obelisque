"""T1283, T1294 : le haut de l'Arc de triomphe, tel qu'on le trouve en se hissant sur le toit (50 m) : un grand bloc de pierre portant une coupole
très basse, en anneaux, le chemin de ronde ocre autour, un parapet bas hérissé de pointes fines, l'édicule de l'escalier, le présentoir du parachute. Tout est dans un maillage que le moteur ne dessine que la caméra haute
(`haut.dessus`, client/src/zones/hauteur.ts) ; seule la manche à air se voit d'en bas. Repère : e le long des Champs-Élysées, n vers le nord, depuis
le centre de l'Arc. Les cotes que la règle connaît (`TERRASSE`, `SAC`, `ESCALIER`, `BLOC`, shared/arc.ts) sont comparées par client/test/t1283-sommet.test.ts."""
import math

import arc_etoile as AE
from jardin import Volumes
from zones_outils import VERS_SOLEIL

CX, CY = -0.5, 234.7                                       # le centre de l'Arc dans le repère du lieu (x vers le nord, y vers l'ouest)
E, N, Z = AE.P2, AE.L2, 49.54                              # demi-côtés du monument le long de e et de n, hauteur où l'on marche
SAC, ESCALIER, BLOC = (4.0, 12.5, 0.6, 0.4, 1.5), (-5.0, -12.6, 1.5, 2.0, 2.4), (0.0, 0.0, 5.9, 8.5, 1.95)      # centre, demi-côtés, hauteur : ceux de la règle
CRETE = 0.45                                               # retrait des palmettes et du couronnement
PASSE = 2.25                                               # demi-largeur du passage laissé dans la crête au milieu de chaque côté, d'où l'on saute
PIERRE, CLAIRE, JOINT, USEE = AE.PIERRE, (200, 196, 179), (112, 107, 99), (196, 190, 178)
OCRES, TERNE = ((200, 180, 146), (203, 184, 150), (197, 177, 142), (202, 182, 147)), (178, 159, 127)      # le sol du chemin de ronde, son joint
GRIS, GRIS_B, CREUX = (226, 228, 230), (214, 217, 221), (132, 135, 142)      # la coupole : le dessus des anneaux, deux tons, et l'ombre de leurs ressauts
POINTE, PAS = (236, 231, 218), 0.24                         # les pointes de la crête : leur métal, leur écart
CANIVEAU, ZINC, BOIS, METAL = (128, 123, 115), (150, 158, 166), (44, 62, 52), (52, 55, 60)
ORANGE, VIF, SANGLE, BLANC = (255, 92, 14), (255, 140, 30), (34, 36, 44), (240, 238, 230)
EMAIL, TRAIT = (206, 220, 226), (58, 84, 110)
MAT = (-5.0, -12.9, 51.95, 59.0)                            # mât de la manche à air, sur l'édicule : e, n, pied, tête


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


class Decale(Atelier):
    """Le même atelier, glissé de `e` mètres vers l'est."""
    def __init__(self, A, e): self.V, self.e = A.V, e

    def plan(self, pts, c, vers, k=1.0): super().plan([(a + self.e, b, z) for a, b, z in pts], c, vers, k)


def sol(A):
    """Le chemin de ronde : un sol ocre en petites dalles dont le joint se devine, un caniveau au pied du parapet, une ligne sombre au pied du bloc."""
    a, b = E - CRETE, N - CRETE; z = Z + 0.024
    for sg in (-1, 1):
        A.bloc(sg * a, -b, sg * (a - 0.42), b, z, z, CANIVEAU, 'h'); A.bloc(-a + 0.42, sg * b, a - 0.42, sg * (b - 0.42), z, z, CANIVEAU, 'h')
    a, b = a - 0.42, b - 0.42; _, _, w, h, _ = BLOC; X = [-a + k * (a - w) / 3 for k in range(3)] + [-w + k * w / 3 for k in range(6)] + [w + k * (a - w) / 3 for k in range(4)]; nb = (b - h) / 6; Y = [-b + k * nb for k in range(6)] + [-h + k * h / 6 for k in range(12)] + [h + k * nb for k in range(7)]; j = 0.011
    A.dalle(-a, -b, a, b, Z + 0.012, TERNE)
    for i, (x0, x1) in enumerate(zip(X, X[1:])):
        for q, (y0, y1) in enumerate(zip(Y, Y[1:])):
            if x0 > -w - 0.01 and x1 < w + 0.01 and y0 > -h - 0.01 and y1 < h + 0.01: continue
            s = (i * 5 + q * 3 + (i * q) % 7) % 11; A.dalle(x0 + j, y0 + j, x1 - j, y1 - j, z, OCRES[s % 4], 0.985 + 0.003 * s)
    for d, k in ((0.34, 0.86), (0.13, 0.68)):              # le pied du bloc : l'ombre que rien ne calcule à cette hauteur
        for sg in (-1, 1): A.bloc(sg * w, -h - d, sg * (w + d), h + d, z + 0.012 - d / 50, z + 0.012 - d / 50, OCRES[0], 'h', k); A.bloc(-w, sg * h, w, sg * (h + d), z + 0.012 - d / 50, z + 0.012 - d / 50, OCRES[0], 'h', k)


def bloc_central(A):
    """Le massif qui couvre la grande salle : un socle sous sa tablette, un second rang en retrait, et la coupole, très basse et très large, en
    trois anneaux concentriques. Il reste sous l'œil du jeu (2,3 m au-dessus des pieds) : on voit toujours Paris par-dessus."""
    _, _, w, h, z = BLOC; A.bloc(-w + 0.1, -h + 0.1, w - 0.1, h - 0.1, Z, Z + 0.56, PIERRE, 'eons'); A.bloc(-w, -h, w, h, Z + 0.56, Z + 0.7, CLAIRE, 'eonshb')
    for sg in (-1, 1):                                     # les joints du socle, tous les 2,2 m, et les deux tables d'orientation, sans un mot d'écrit
        for k in range(-4, 5): A.plan([(sg * (w - 0.095), k * 2.2 - 0.014, Z + 0.02), (sg * (w - 0.095), k * 2.2 + 0.014, Z + 0.02), (sg * (w - 0.095), k * 2.2 + 0.014, Z + 0.56), (sg * (w - 0.095), k * 2.2 - 0.014, Z + 0.56)], JOINT, (sg, 0, 0))
        for k in range(-2, 3): A.plan([(k * 2.2 - 0.014, sg * (h - 0.095), Z + 0.02), (k * 2.2 + 0.014, sg * (h - 0.095), Z + 0.02), (k * 2.2 + 0.014, sg * (h - 0.095), Z + 0.56), (k * 2.2 - 0.014, sg * (h - 0.095), Z + 0.56)], JOINT, (0, sg, 0))
        T = lambda u, d, k=0.0: (sg * (w - 0.06 - 0.5 * d), u, Z + 0.78 + 0.26 * d + k); A.plan([T(-1.5, 0), T(1.5, 0), T(1.5, 1), T(-1.5, 1)], EMAIL, (sg * 0.4, 0, 1)); A.plan([(sg * (w - 0.06), -1.5, Z + 0.7), (sg * (w - 0.06), 1.5, Z + 0.7), T(1.5, 0), T(-1.5, 0)], METAL, (sg, 0, 0))
        for y in (-1.5, 1.5): A.plan([(sg * (w - 0.06), y, Z + 0.7), (sg * (w - 0.56), y, Z + 0.7), T(y, 1), T(y, 0)], METAL, (0, y, 0))
        A.plan([T(-1.4, 0.78, 0.006), T(1.4, 0.78, 0.006), T(1.4, 0.83, 0.006), T(-1.4, 0.83, 0.006)], TRAIT, (0, 0, 1))
        for q in range(-4, 5): A.plan([T(q * 0.05 - 0.014, 0.1, 0.006), T(q * 0.05 + 0.014, 0.1, 0.006), T(q * 0.3, 0.76, 0.006)], TRAIT, (0, 0, 1))
    a, b = w - 0.75, h - 0.75; A.bloc(-a, -b, a, b, Z + 0.7, Z + 1.15, PIERRE, 'eons', 0.97); A.dalle(-a, -b, a, b, Z + 1.15, CLAIRE, 0.97)
    R = ((5.08, 1.15, GRIS), (5.08, 1.34, CREUX), (4.4, 1.48, GRIS_B), (3.45, 1.58, GRIS), (3.45, 1.64, CREUX), (1.75, 1.79, GRIS), (1.75, 1.84, CREUX), (0.0, z, GRIS)); m = 28      # le profil, de dehors en dedans ; un ressaut garde son rayon
    C = lambda r, k, z: (r * math.cos(2 * math.pi * k / m), r * math.sin(2 * math.pi * k / m), Z + z)
    for (r0, z0, _), (r1, z1, c) in zip(R, R[1:]):
        for k in range(m):
            t = 2 * math.pi * (k + 0.5) / m; v = (z1 - z0, 0.0) if r0 == r1 else (z1 - z0, r0 - r1); A.plan([C(r0, k, z0), C(r0, k + 1, z0), C(r1, k + 1, z1), C(r1, k, z1)][:4 if r1 else 3], c, (math.cos(t) * v[0], math.sin(t) * v[0], v[1]), 1.0 - 0.015 * (k % 2))


def pointe(m):
    """Un mètre de crête : quatre pointes de métal et leur lisse, dans l'axe du parapet ; x le long du bord."""
    for k in range(4):
        x = (k - 1.5) * PAS; B = [(x + 0.024 * math.cos(a), 0.024 * math.sin(a), 0.26) for a in (-math.pi / 2, math.pi / 6, math.pi * 5 / 6)]
        for a, b in ((0, 1), (1, 2), (2, 0)): m.plan([B[a], B[b], (x, 0, 0.62)], POINTE, (B[a][0] + B[b][0] - 2 * x, B[a][1] + B[b][1], 0.1))
    for s in (-1, 1): m.plan([(-2 * PAS, 0.01 * s, 0.37), (2 * PAS, 0.01 * s, 0.37), (2 * PAS, 0.01 * s, 0.4), (-2 * PAS, 0.01 * s, 0.4)], POINTE, (0, s, 0), 0.9)


def crete():
    """Où vont ces mètres de pointes : (e, n, z, rotation), sur le parapet des quatre côtés. Elles ne montent qu'au genou (62 cm), que la course
    enjambe avec le parapet, et s'arrêtent de part et d'autre du passage du milieu, large de 4,5 m, où il n'y a rien à franchir."""
    P = []
    for demi, large, rot in ((E, N, math.pi / 2), (N, E, 0.0)):
        d, u0, u1 = demi - CRETE + 0.11, PASSE + 0.45, large - CRETE; n = int((u1 - u0) / (4 * PAS)); j = (u1 - u0) / n
        for sg in (-1, 1):
            for s in (-1, 1):
                for k in range(n): u = s * (u0 + (k + 0.5) * j); P.append((sg * d, u, Z, rot) if rot else (u, sg * d, Z, rot))
    return P


def zinc(A):
    """Les deux rebords de zinc, feuilles et tasseaux réguliers : sous la crête, un tasseau tous les 1,2 m ; sur la grande corniche, 8 m plus bas,
    tous les 2 m. Vus en se penchant au bord, et en sautant."""
    for z, r0, r1, chute, pas, h in ((49.02, -0.44, 0.27, 0.0, 1.2, 0.07), (AE.Z_CORNICHE + 0.02, -0.3, 1.2, 0.24, 2.0, 0.09)):
        zi = lambda d: z - chute * (d - r0) / (r1 - r0)
        for ax, demi, large in (('e', E, N), ('n', N, E)):
            for sg in (-1, 1):
                Q = lambda d, u, k=0.0: (sg * (demi + d), u, zi(d) + k) if ax == 'e' else (u, sg * (demi + d), zi(d) + k); t = (0, 1) if ax == 'e' else (1, 0)
                A.plan([Q(r0, -large - r0), Q(r0, large + r0), Q(r1, large + r1), Q(r1, -large - r1)], ZINC, (0, 0, 1)); n = round(2 * large / pas)
                for k in range(n + 1):
                    u = -large + 2 * large * k / n
                    for s, g in ((-1, 0.72), (1, 1.1)): A.plan([Q(r0, u + s * 0.06), Q(r1, u + s * 0.06), Q(r1, u, h), Q(r0, u, h)], ZINC, (s * t[0], s * t[1], 0.8), g)


def bord(A):
    """Le parapet, dehors du rectangle où l'on marche : 28 cm, sous les 30 cm que la règle accorde à ce qu'on enjambe en courant ; au milieu de
    chaque côté, un seuil de 10 cm entre deux dés, marqué d'une bande vive, d'où l'on saute."""
    for ax in 'en':
        demi, large = ((E, N) if ax == 'e' else (N, E)); d0, d1 = demi - CRETE + 0.01, demi - CRETE + 0.21
        for sg in (-1, 1):
            f0 = {('e', 1): 'eob', ('e', -1): 'oeb', ('n', 1): 'nsb', ('n', -1): 'snb'}[ax, sg]; bouts = 'ns' if ax == 'e' else 'eo'
            B = lambda t0, t1, z1, c, f, k=1.0: A.bloc(*((sg * d0, t0, sg * d1, t1) if ax == 'e' else (t0, sg * d0, t1, sg * d1)), Z, z1, c, f, k)
            for s in (-1, 1): B(s * (PASSE + 0.4), s * (large - CRETE), Z + 0.28, PIERRE, f0 + 'h'); B(s * PASSE, s * (PASSE + 0.4), Z + 0.3, CLAIRE, f0 + 'h' + bouts)
            B(-PASSE, PASSE, Z + 0.1, USEE, f0 + 'h'); B(-1.1, 1.1, Z + 0.106, VIF, 'h', 0.6)


def edicule(A):
    """La sortie de l'escalier : un petit pavillon de pierre au toit de zinc, sa porte au sud, vers le bord ; un banc contre chaque long mur. Le tout
    tient dans l'emprise que la règle connaît."""
    _, n, w, h, z = ESCALIER; A = Decale(A, ESCALIER[0]); n0, n1 = n - h + 0.12, n + h - 0.6; m = w - 0.42; t = Z + z - 0.16; c = (0.0, (n0 + n1) / 2, Z + z + 0.18)
    A.bloc(-m, n0, m, n1, Z, t, CLAIRE, 'eosn'); A.bloc(-m - 0.1, n0 - 0.1, m + 0.1, n1 + 0.1, t, t + 0.12, ZINC, 'eonsb')
    K = [(sx * (m + 0.1), y, t + 0.12) for sx, y in ((-1, n0 - 0.1), (1, n0 - 0.1), (1, n1 + 0.1), (-1, n1 + 0.1))]
    for a, b, v in zip(K, K[1:] + K[:1], ((0, -1, 2), (1, 0, 2), (0, 1, 2), (-1, 0, 2))): A.plan([a, b, c], ZINC, v)
    P = lambda a, b, z0, z1, k, d=0.0, g=1.0: A.plan([(a, n0 - d, Z + z0), (b, n0 - d, Z + z0), (b, n0 - d, Z + z1), (a, n0 - d, Z + z1)], k, (0, -1, 0), g)
    P(-0.62, 0.62, 0.0, 2.14, PIERRE, 0.012, 0.8); P(-0.48, 0.48, 0.02, 2.02, BOIS, 0.02)
    for a, b in ((-0.4, -0.05), (0.05, 0.4)):
        for z0, z1 in ((0.14, 0.92), (1.04, 1.9)): P(a, b, z0, z1, BOIS, 0.03, 1.45)
    P(0.3, 0.36, 0.96, 1.08, (196, 168, 96), 0.05)
    for s in (-1, 1):
        a, b = s * (m + 0.04), s * w; A.bloc(a, n - 1.6, b, n + 1.2, Z + 0.38, Z + 0.46, BOIS, 'eonsh', 1.5)
        for q in (-1.35, -0.2, 0.95): A.bloc(a, n + q - 0.09, b - s * 0.05, n + q + 0.09, Z, Z + 0.38, PIERRE, 'eons', 0.85)


def presentoir(A):
    """Le parachute : un portant de métal, le sac orange qui y pend, deux faces vives, un fanion, et au sol un anneau peint qui le montre de loin et d'en haut."""
    _, n, w, h, z = SAC; e = 0.0; A = Decale(A, SAC[0]); z0 = Z + 0.034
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
    """L'ombre posée au sol par le bloc, l'édicule et le portant (rien n'en projette à cette hauteur) : à l'opposé du soleil."""
    S = (-VERS_SOLEIL[1], VERS_SOLEIL[0], VERS_SOLEIL[2]); z = Z + 0.04; (x, n), (y, s) = ESCALIER[:2], SAC[:2]; _, _, w, h, _ = BLOC
    for e0, n0, e1, n1, h, c in ((-w, -h, w, h, 0.7, 0.62), (-w + 0.75, -h + 0.75, w - 0.75, h - 0.75, 1.15, 0.62), (x - 1.2, n - 1.9, x + 1.2, n + 1.4, 2.3, 0.62), (y - 0.6, s - 0.07, y + 0.6, s + 0.07, 1.45, 0.62), (y - 0.34, s - 0.2, y + 0.34, s + 0.2, 1.3, 0.62)):
        d = (-S[0] / S[2] * h, -S[1] / S[2] * h); P = [(a + f * d[0], b + f * d[1]) for f in (0, 1) for a, b in ((e0, n0), (e1, n0), (e1, n1), (e0, n1))]
        A.plan([(max(-E + 0.9, min(E - 0.9, p[0])), p[1], z) for p in enveloppe(P)], OCRES[0], (0, 0, 1), c); z += 0.001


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
    """Le maillage du haut, et le nombre d'indices de ce qui se voit d'au-dessous de la crête : le reste ne se dessine que la caméra montée (`haut.suite`)."""
    V = Volumes(); A = Atelier(V); bord(A); n = V.tri() * 3
    for f in (sol, ombres, bloc_central, edicule, presentoir, zinc): f(A)
    return V, n
