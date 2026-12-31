"""Le débouché du boulevard Malesherbes sur la place de la Madeleine et, au fond, l'église Saint-Augustin (T566, B856). Tracé du relevé OpenStreetMap :
le front sud part de (-71,5 ; 496,8) à 141°, celui du nord de (-79,7 ; 563) ; la vraie église est à 735 m dans cet axe, front tourné vers la place. On ne va
pas dans le boulevard : façades sans relief, sol relu sur la feuille de la rue, quelques houppiers. Passé 190 m, tout est tiré vers `OEIL` (`rapprocher`) :
même image, l'église au dixième près de sa vraie hauteur à l'écran, moins de brume. Cotes : docs/details-augustin.md."""
import math

from sculpture_simple import tour

OEIL, FRONT, DOME = (-65.0, 522.0, 2.4), (-629.0, 972.0), (-684.0, 1016.7)
DEPART, AXE, PROCHE, FIN, ECH = (-69.3, 497.2), (-0.7773, 0.6291), 190.0, 735.0, 0.42
COIN_S, COIN_N, ANGLE_N = (-64.8, 493.4), (-64.86, 562.92), (-79.7, 562.92)              # au nord, quelques centimètres hors du plan des pignons du front ouest
OUVERT = (COIN_S[1], 563.0)                                                               # le vide laissé dans le front ouest de la place
PIERRE, OMBRE, COUPOLE, LANTERNE, ARDOISE = (206, 197, 178), (120, 112, 100), (122, 134, 146), (150, 84, 62), (98, 106, 118)


def lieu(s, d):
    """Le point à `s` m le long du front sud et `d` m vers le nord."""
    return DEPART[0] + AXE[0] * s + AXE[1] * d, DEPART[1] + AXE[1] * s - AXE[0] * d


def rapprocher(x, y, z):
    """Passé `PROCHE`, un point glisse vers l'œil sur sa ligne de visée : une droite reste droite, l'image ne change pas, le bout de rue tient en 330 m."""
    s = (x - DEPART[0]) * AXE[0] + (y - DEPART[1]) * AXE[1]; k = 1 / (1 + max(0.0, s - PROCHE) / (FIN - PROCHE) * (1 / ECH - 1)); return tuple(o + (v - o) * k for o, v in zip(OEIL, (x, y, z)))


def tirer(mailles, avant):
    """Rapproche les sommets ajoutés à `mailles` depuis `avant` (leur nombre d'alors)."""
    for m, n in zip(mailles, avant):
        P = m.a['position']
        for i in range(n, m.n()): x, y, z = rapprocher(P[3 * i], -P[3 * i + 2], P[3 * i + 1]); P[3 * i:3 * i + 3] = [x, z, -y]


def fronts():
    """[(x0, y0, x1, y1, nx, ny, relief, graine)] : pans coupés et façades, de la place vers le fond ; le front nord se resserre à 36 m du sud."""
    def f(a, b, g, *q): l = math.dist(a, b); return (*a, *b, (b[1] - a[1]) / l * g, -(b[0] - a[0]) / l * g, *q)
    n = lieu(88.9, 46.5); return [f(COIN_S, DEPART, 1, 1, 11), f(DEPART, lieu(46, 0), 1, 1, 18), f(lieu(46, 0), lieu(PROCHE, 0), 1, 0, 13), f(lieu(PROCHE, 0), lieu(FIN, 0), 1, 0, 23), (*COIN_N, *ANGLE_N, 0.0, -1.0, 1, 12), f(ANGLE_N, n, -1, 1, 19), f(n, lieu(PROCHE, 36), -1, 0, 15), f(lieu(PROCHE, 36), lieu(FIN, 36), -1, 0, 25)]


def occulter(O, x0, y0, x1, y1, nx, ny, h, prof=12.0):
    """Un immeuble en biais, en colonnes de 4 m, pour les ombres portées."""
    n = max(1, round(math.dist((x0, y0), (x1, y1)) / 4))
    for k in range(n):
        for d in (2.2, 6.2, prof - 1.8): x, y = x0 + (x1 - x0) * (k + 0.5) / n - nx * d, y0 + (y1 - y0) * (k + 0.5) / n - ny * d; O.boite(x - 2, y - 2, x + 2, y + 2, 0, h)


def sol(poser):
    """Chaussée et trottoirs du boulevard, qui relisent la rue Royale au nord du carrefour : `poser(les quatre points, leurs (u, v))`."""
    S = (-12, 58, 120, PROCHE, 300, 480, 740)
    for d0, d1, e0, e1, u0, u1, z in ((0.0, 7.5, 0.0, 6.5, -20.9, -13.9, 0.12), (7.5, 34.0, 6.5, 29.5, -12.6, 13.6, 0.0), (34.0, 47.0, 29.5, 37.0, 14.9, 20.9, 0.12)):
        L = lambda s, a, b: a + (b - a) * min(1.0, max(0.0, (s - 58) / (PROCHE - 58)))
        for a, b in zip(S, S[1:]): poser([rapprocher(*lieu(s, d), z) for s, d in ((a, L(a, d0, e0)), (b, L(b, d0, e0)), (b, L(b, d1, e1)), (a, L(a, d1, e1)))], [(u0, 376.0), (u0, 438.0), (u1, 438.0), (u1, 376.0)])


def arbres():
    """Les platanes des deux rangs, à 16 m et plus de la place ; l'axe reste libre."""
    return [tuple(round(v, 2) for v in lieu(s, d)) for d, S in ((6.0, (34, 52, 74, 104)), (35.0, (30, 50, 76, 110))) for s in S]


def eglise(V):
    """Saint-Augustin au loin : front à trois arches et rose sous son grand arc, corps qui s'évase, quatre tourelles, coupole gris bleu et lanterne."""
    l = math.dist(FRONT, DOME); v = ((DOME[0] - FRONT[0]) / l, (DOME[1] - FRONT[1]) / l); u = (v[1], -v[0])
    P = lambda x, d, z: rapprocher(FRONT[0] + u[0] * x + v[0] * d, FRONT[1] + u[1] * x + v[1] * d, z); N = (-v[0], -v[1], 0)
    T = lambda x, d, prof, n: tour(V, FRONT[0] + u[0] * x + v[0] * d, FRONT[1] + u[1] * x + v[1] * d, prof, n, v, rapprocher)
    def face(Q, d, c, vers=N, f=1.0): V.plan([P(x, d, z) for x, z in Q], c, vers, f)
    def flanc(s, xa, da, xb, db, z0, z1, c): V.plan([P(s * xa, da, z0), P(s * xb, db, z0), P(s * xb, db, z1), P(s * xa, da, z1)], c, (u[0] * s, u[1] * s, 0))
    arc = lambda x, z, r, n=10, a=0.0, b=math.pi: [(x + r * math.cos(a + (b - a) * i / n), z + r * math.sin(a + (b - a) * i / n)) for i in range(n + 1)]
    face([(-10.9, 0), (10.9, 0), (10.9, 31.2), (-10.9, 31.2)], 0, PIERRE); face([(-9.2, 31.2), (9.2, 31.2), (9.2, 36), (0, 40.5), (-9.2, 36)], 0, PIERRE); face([(-11.6, 30.6), (11.6, 30.6), (11.6, 32.0), (-11.6, 32.0)], -0.8, (226, 218, 200))
    for s in (-1, 1): flanc(s, 10.9, 0, 10.9, 18, 0, 31.2, PIERRE); face([(s * 9.3, 0), (s * 11.2, 0), (s * 11.2, 34.5), (s * 9.3, 34.5)], -0.7, (222, 214, 196)); T(s * 10.2, 0.8, [(34.5, 1.5, (222, 214, 196)), (39.0, 0.0, PIERRE)], 4)
    face(arc(0, 23.6, 6.4, 12), -0.2, (176, 166, 148)); face(arc(0, 23.6, 4.2, 14, 0, 2 * math.pi)[:-1], -0.5, (72, 76, 88)); face(arc(0, 23.6, 1.5, 8, 0, 2 * math.pi)[:-1], -0.7, (196, 186, 166)); [face([(4.1 * math.cos(a) - 0.2 * math.sin(a), 23.6 + 4.1 * math.sin(a) + 0.2 * math.cos(a)), (0.2 * math.sin(a), 23.6 - 0.2 * math.cos(a)), (-0.2 * math.sin(a), 23.6 + 0.2 * math.cos(a)), (4.1 * math.cos(a) + 0.2 * math.sin(a), 23.6 + 4.1 * math.sin(a) - 0.2 * math.cos(a))], -0.6, (206, 197, 178)) for a in (math.pi * j / 4 for j in range(8))]
    for x in (-6.2, 0.0, 6.2): face([(x - 2.3, 0), (x + 2.3, 0)] + arc(x, 7.6, 2.3, 7), -0.3, (52, 48, 46))
    face([(-9.2, 12.5), (9.2, 12.5), (9.2, 15.9), (-9.2, 15.9)], -0.4, (164, 154, 136)); [face([(x - 0.45, 12.8), (x + 0.45, 12.8), (x + 0.35, 15.5), (x - 0.35, 15.5)], -0.7, (222, 214, 196)) for x in (-8.0 + 1.333 * j for j in range(13))]
    for s in (-1, 1): flanc(s, 9.2, 18, 16.0, 45, 0, 25, PIERRE); flanc(s, 16.0, 45, 16.0, 80, 0, 25, PIERRE); V.plan([P(s * 9.2, 18, 25), P(s * 16.0, 45, 25), P(s * 16.0, 80, 25), P(s * 7.2, 80, 30), P(s * 7.2, 18, 28)], ARDOISE, (-v[0], -v[1], 2)); flanc(s, 7.2, 1, 7.2, 58, 26, 34, PIERRE); V.plan([P(s * 7.7, 0.5, 34), P(s * 7.7, 58, 34), P(0, 58, 40), P(0, 0.5, 40)], ARDOISE, (u[0] * s, u[1] * s, 1.4))
    for s in (-1, 1):
        for d in (55.8, 84.1): T(s * 14.3, d, [(20, 4.3, PIERRE), (30, 4.3, PIERRE), (30, 4.7, PIERRE), (31.5, 4.7, PIERRE), (31.5, 3.1, OMBRE), (38, 3.1, PIERRE), (38, 3.5, COUPOLE), (41.5, 2.7, COUPOLE), (44, 1.0, COUPOLE), (47, 0.0, COUPOLE)], 8)
    T(0, 70, [(25, 15.6, PIERRE), (33, 15.6, PIERRE), (33, 16.2, (226, 218, 200)), (34.5, 16.2, (226, 218, 200)), (34.5, 14.4, OMBRE), (43, 14.4, PIERRE), (43, 15.4, (226, 218, 200)), (45, 15.4, COUPOLE), (51, 14.3, COUPOLE), (57, 11.9, COUPOLE), (63, 8.2, COUPOLE), (67.5, 4.6, COUPOLE), (70, 3.2, (226, 218, 200)), (71, 3.2, LANTERNE), (72, 2.6, LANTERNE), (78, 2.6, LANTERNE), (78.5, 3.0, LANTERNE), (80.5, 1.6, LANTERNE), (84, 0.0, LANTERNE)], 20)
    for i in range(16):                                                                    # baies du tambour et nervures de la coupole, du côté qu'on voit
        a = 2 * math.pi * i / 16; w = (math.cos(a) * u[0] + math.sin(a) * v[0], math.cos(a) * u[1] + math.sin(a) * v[1])
        if math.sin(a) > 0.35: continue
        q = lambda e, r, z: P(math.cos(a) * r - math.sin(a) * e, 70 + math.sin(a) * r + math.cos(a) * e, z); V.plan([q(-1.15, 14.9, 35.6), q(1.15, 14.9, 35.6), q(1.15, 14.9, 41.0), q(0, 14.9, 42.4), q(-1.15, 14.9, 41.0)], (74, 76, 84), (*w, 0)); R = ((45, 15.6), (51, 14.6), (57, 12.2), (63, 8.5), (67.5, 4.9))
        for (z0, r0), (z1, r1) in zip(R, R[1:]): b = math.pi / 16; f = lambda e, r, z: P(math.cos(a + b) * r - math.sin(a + b) * e, 70 + math.sin(a + b) * r + math.cos(a + b) * e, z); V.plan([f(-0.35, r0, z0), f(0.35, r0, z0), f(0.3, r1, z1), f(-0.3, r1, z1)], (156, 166, 176), (*w, 0.5))
