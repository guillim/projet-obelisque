"""« L'Arbre des voyelles », Giuseppe Penone, 1999 (T568) : grand chêne de bronze couché dans un bosquet du sud des Tuileries, racines en l'air.
ŒUVRE ENCORE PROTÉGÉE, représentée sur décision du propriétaire du projet (docs/lieux/tuileries.md, T568) : redessinée ici par tubes, d'après des
photos regardées et l'emprise d'OpenStreetMap, sans fichier de tiers ni moulage. Pour l'ôter du jeu : `ARBRE_VOYELLES = None` dans
`tools/map/zones_tuileries.py`, puis rebâtir ; une statue d'origine reprend sa place.

Points en mètres du plan de la place (x, y, hauteur). Le modèle est posé à `ECHELLE` et reste sous 2,9 m dans son repère : au-dessus de 3 m, le bois
de la place étire ses modèles vers la couronne des arbres (`boisSousImage`)."""
import math

import numpy as np

from zones_outils import VERS_SOLEIL as SOLEIL

CENTRE, ECHELLE, HAUT_MAX = (451.0, -94.5), 1.3, 2.9
DESSUS = 1.92                                                                 # dessus du tronc, à peu près de niveau : on s'y tient debout
BRUN, VERT_GRIS = (0.158, 0.139, 0.112), (0.112, 0.142, 0.115)                # bronze mat, presque noir à l'ombre ; coulures verdies
P0, P1 = (442.7, -93.6), (450.4, -94.2)                                       # pied et fourche du tronc
R0, R1 = 0.47, 0.36
_x0, _y0, _zc = 442.0, -93.55, 1.46                                           # cœur de la souche

# racines : rayon au départ et au bout, bout ('scie' : émoussé), puis points (x, y, hauteur) depuis le pied de la souche. Deux gros lobes en haut, d'où
# partent les cornes et la boucle ; de longues racines sur les côtés ; en bas, celles qui portent l'arbre
RACINES = [
    (0.36, 0.17, 0, ((0.12, 0.18, 1.7), (0.0, 0.45, 2.15), (-0.08, 0.62, 2.5))),                                                # lobe nord
    (0.17, 0.10, 1, ((-0.05, 0.5, 2.3), (-0.1, 0.42, 2.85), (0.02, 0.3, 3.2), (-0.02, 0.12, 3.6))),                             # corne
    (0.07, 0.05, 0, ((-0.08, 0.62, 2.5), (-0.2, 0.72, 2.95), (-0.24, 0.98, 3.16), (-0.18, 1.2, 2.95), (-0.1, 1.12, 2.6))),      # la boucle
    (0.17, 0.05, 0, ((0.0, 0.5, 2.3), (-0.06, 1.05, 2.42), (0.02, 1.42, 2.78), (0.0, 1.55, 3.12))),
    (0.11, 0.03, 0, ((-0.04, 1.0, 2.4), (-0.12, 1.5, 2.36), (0.05, 2.05, 2.6))),
    (0.16, 0.03, 0, ((0.1, 0.4, 1.85), (-0.12, 1.0, 1.98), (-0.02, 1.55, 1.86), (0.05, 2.12, 1.98))),
    (0.35, 0.16, 0, ((0.12, -0.2, 1.7), (0.0, -0.5, 2.2), (-0.08, -0.82, 2.55))),                                               # lobe sud
    (0.15, 0.09, 1, ((-0.05, -0.68, 2.4), (-0.2, -0.4, 2.72), (-0.16, -0.18, 3.08), (-0.05, -0.34, 3.64))),                     # corne recourbée
    (0.17, 0.05, 0, ((-0.05, -0.7, 2.45), (0.05, -1.05, 2.78), (0.0, -1.4, 2.95), (0.08, -1.72, 3.32))),
    (0.13, 0.03, 0, ((0.0, -0.7, 2.35), (-0.14, -1.2, 2.32), (0.0, -1.78, 2.68))),
    (0.15, 0.03, 0, ((0.12, -0.4, 1.8), (-0.14, -1.0, 1.98), (-0.06, -1.55, 2.02), (0.08, -2.15, 2.2))),
    (0.29, 0.07, 0, ((0.15, -0.3, 1.4), (-0.02, -0.85, 1.2), (-0.08, -1.45, 1.0), (0.0, -2.05, 0.72))),                         # grosse racine sud
    (0.11, 0.04, 0, ((-0.05, -1.05, 1.12), (-0.02, -1.4, 0.55), (0.1, -1.65, -0.06))),
    (0.27, 0.09, 1, ((0.15, 0.3, 1.4), (-0.06, 0.8, 1.18), (-0.1, 1.25, 1.02), (-0.05, 1.75, 0.9))),                            # grosse racine nord
    (0.16, 0.04, 0, ((0.05, 0.5, 1.2), (-0.1, 1.0, 0.72), (-0.04, 1.7, 0.2), (0.0, 1.95, -0.05))),
    (0.19, 0.045, 0, ((0.12, 0.28, 1.25), (-0.16, 0.66, 0.78), (-0.02, 0.74, 0.3), (-0.16, 0.92, -0.08))),
    (0.17, 0.05, 0, ((0.05, 0.05, 1.2), (-0.3, 0.2, 0.7), (-0.36, 0.06, 0.3), (-0.6, 0.1, -0.08))),
    (0.22, 0.05, 0, ((0.12, -0.18, 1.2), (-0.2, -0.3, 0.66), (-0.1, -0.5, -0.08))),
    (0.14, 0.035, 0, ((0.15, -0.35, 1.2), (-0.06, -0.72, 0.72), (0.08, -0.86, 0.35), (0.0, -1.2, -0.08))),
    (0.18, 0.04, 0, ((0.4, 0.28, 1.2), (0.72, 0.66, 0.78), (0.98, 0.8, 0.3), (1.3, 1.15, -0.06))),
    (0.21, 0.05, 0, ((0.4, -0.28, 1.2), (0.8, -0.62, 0.62), (1.3, -1.25, -0.06))),
    (0.17, 0.05, 1, ((-0.1, 0.12, 1.75), (-0.42, 0.2, 1.62), (-0.62, 0.1, 1.4))),
    (0.15, 0.03, 0, ((-0.05, -0.15, 1.75), (-0.4, -0.42, 1.95), (-0.6, -0.74, 2.3))),
]
# éperons : (racine, part du chemin, direction, longueur) ; trois côtés, une pointe
EPERONS = [(0, 0.95, (-0.6, 0.5, 0.7), 0.4), (1, 0.45, (-0.3, 0.9, 0.5), 0.32), (3, 0.6, (-0.3, 0.2, 1.0), 0.42), (3, 0.35, (0.2, 0.5, 0.9), 0.36), (5, 0.55, (-0.2, 0.3, -0.9), 0.4), (5, 0.75, (0.1, 0.5, 0.8), 0.3), (6, 0.9, (-0.8, 0.1, 0.6), 0.4),
           (8, 0.55, (0.1, -0.2, 1.0), 0.45), (8, 0.75, (-0.3, -0.9, -0.1), 0.34), (10, 0.6, (0.0, -0.4, -0.9), 0.4), (11, 0.5, (0.0, -0.6, 0.7), 0.42), (11, 0.72, (0.0, 0.1, -1.0), 0.6), (13, 0.55, (-0.2, 0.3, -1.0), 0.6), (14, 0.5, (-0.5, 0.4, 0.5), 0.3)]
# branches nues : la maîtresse et sa fourche, la grosse sciée qui remonte, le moignon, les coudées du sud, les fines dressées ; dernier champ :
# bout coupé net, plus clair
BRANCHES = [
    (0.345, 0.09, ((449.7, -94.15, 1.55), (452.6, -94.55, 1.5), (455.2, -94.75, 1.2), (457.8, -94.0, 0.95), (460.6, -93.75, 0.5), (463.8, -92.75, 0.02)), 7, 0),
    (0.13, 0.04, ((457.4, -94.1, 0.95), (459.6, -94.75, 0.92), (461.4, -94.7, 0.5), (463.1, -95.3, 0.0)), 4, 0),
    (0.23, 0.15, ((451.9, -94.3, 1.55), (453.7, -93.5, 1.8), (455.8, -93.0, 2.28), (457.6, -92.2, 2.42)), 6, 1),
    (0.20, 0.08, ((452.6, -94.7, 1.4), (453.5, -95.6, 1.32), (454.5, -96.05, 0.95), (456.4, -95.9, 0.72), (458.8, -96.9, 0.34), (461.0, -97.7, 0.02)), 5, 0),
    (0.09, 0.03, ((455.2, -96.0, 0.86), (457.0, -97.1, 0.8), (458.6, -98.3, 0.0)), 4, 0),
    (0.19, 0.07, ((449.6, -94.3, 1.45), (449.7, -95.3, 1.42), (450.6, -96.5, 0.95), (451.0, -97.6, 0.34), (450.3, -98.7, 0.02)), 5, 0),
    (0.08, 0.03, ((450.6, -96.4, 1.0), (451.6, -97.0, 0.72), (452.2, -98.0, 0.0)), 4, 0),
    (0.25, 0.22, ((452.0, -94.6, 1.5), (452.45, -95.0, 1.56), (452.8, -95.35, 1.6)), 7, 1),
    (0.10, 0.04, ((450.7, -94.1, 1.7), (450.95, -94.0, 2.4), (450.6, -93.9, 2.95), (450.7, -93.7, 3.45)), 4, 0),
    (0.06, 0.02, ((450.9, -94.0, 2.3), (451.5, -93.8, 2.65), (451.7, -93.7, 3.2)), 3, 0),
    (0.06, 0.02, ((455.6, -93.05, 2.2), (456.2, -93.6, 1.75), (456.3, -93.9, 1.15)), 3, 0),
]


def _unite(v): n = math.sqrt(sum(q * q for q in v)) or 1.0; return [q / n for q in v]


def _croix(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def _courbe(P, n):
    """`n` points le long de la courbe qui passe par `P` (Catmull-Rom)."""
    out = []
    for k in range(n):
        u = (len(P) - 1) * k / (n - 1); i = min(int(u), len(P) - 2); t = u - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        out.append([0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - 3 * c[q] + d[q] - a[q]) * t ** 3) for q in range(3)])
    return out


class Bronze:
    """Tubes à sommets partagés autour d'une courbe, repère transporté d'un anneau au suivant (aucune vrille) ; normales moyennées."""
    def __init__(self): self.P, self.C, self.T, self.alea = [], [], [], np.random.RandomState(1999)

    def tube(self, pts, rayons, cotes, bout='pointe', cannele=0.0, sombre=1.0):
        """`cannele` : une arête sur deux en creux et plus sombre (l'écorce, les racines tordues) ; `bout` : 'pointe', 'scie' (coupe claire), 'emousse' ou None."""
        base, U = len(self.P), None
        for i, (p, r) in enumerate(zip(pts, rayons)):
            t = _unite([pts[min(i + 1, len(pts) - 1)][q] - pts[max(i - 1, 0)][q] for q in range(3)])
            ref = U or ([0.0, 0.0, 1.0] if abs(t[2]) < 0.8 else [1.0, 0.0, 0.0]); k = sum(ref[q] * t[q] for q in range(3)); U = _unite([ref[q] - k * t[q] for q in range(3)]); V = _croix(t, U)
            for j in range(cotes):
                a = 2 * math.pi * j / cotes; creux = cannele * (j % 2) * (0.7 + 0.6 * self.alea.rand()); rr = r * (1 - 0.45 * creux) * (0.96 + 0.08 * self.alea.rand())
                self.P.append([p[q] + rr * (math.cos(a) * U[q] + math.sin(a) * V[q]) for q in range(3)]); self.C.append(sombre * (1.16 - 1.9 * creux) * (0.9 + 0.2 * self.alea.rand()))
        for i in range(len(pts) - 1):
            for j in range(cotes): a, b = base + i * cotes + j, base + i * cotes + (j + 1) % cotes; self.T += [(a, b, b + cotes), (a, b + cotes, a + cotes)]
        if not bout: return
        fin = base + (len(pts) - 1) * cotes
        if bout in ('scie', 'emousse'):                                                    # la coupe a ses sommets à elle : son bord reste net
            k = len(self.P); self.P += [list(q) for q in self.P[fin:fin + cotes]]; self.C += [1.75 if bout == 'scie' else 0.8] * cotes; self.T += [(k, k + j, k + j + 1) for j in range(1, cotes - 1)]
        else:
            p, q = pts[-1], pts[-2]; d = _unite([p[i] - q[i] for i in range(3)]); self.P.append([p[i] + d[i] * rayons[-1] * 1.1 for i in range(3)]); self.C.append(1.0); self.T += [(fin + j, fin + (j + 1) % cotes, len(self.P) - 1) for j in range(cotes)]

    def verser(self, m):
        """Dans le modèle `m`, repère du rendu ; verdi par coulures, plus sombre dessous."""
        N = np.zeros((len(self.P), 3)); P = np.array(self.P); T = np.array(self.T); g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        for k in range(3): np.add.at(N, T[:, k], g)
        k = m.n(); assert P[:, 2].max() / ECHELLE < HAUT_MAX
        for p, n, c in zip(self.P, N, self.C):
            n = _unite(n.tolist()); nuit = min(1.0, max(0.0, 0.55 - sum(n[q] * SOLEIL[q] for q in range(3)))); v = max(0.0, math.sin(p[0] * 2.1 + p[1] * 3.7) * math.sin(p[2] * 2.9 + p[0] * 0.8)) * 0.8; c *= (0.8 + 0.2 * n[2]) * (1 + 0.4 * nuit)
            n = _unite([n[0], n[1], n[2] - 0.75 * nuit])                          # à l'ombre, la lumière du sol plutôt que le bleu du ciel : le bronze virait au bleu marine
            m.a['position'] += [(p[0] - CENTRE[0]) / ECHELLE, p[2] / ECHELLE, -(p[1] - CENTRE[1]) / ECHELLE]; m.a['normal'] += [n[0], n[2], -n[1]]
            m.a['color'] += [(BRUN[q] * (1 - v) + VERT_GRIS[q] * v) * c for q in range(3)]
        m.idx += [k + int(i) for t in self.T for i in t]


def _axe(t): return (P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t, DESSUS - (R0 + (R1 - R0) * t))


def _dresser(m, tronc, anneaux, racine, sections):
    """Souche évasée et tronc d'un seul tenant, puis racines et branches. `sections(n points)` : anneaux d'un membre ; `racine` : côtés d'une racine."""
    b = Bronze(); X, Y = _x0, _y0; fin = racine > 3
    souche = [(X - 0.42, Y, _zc + 0.15, 0.2), (X - 0.2, Y, _zc + 0.12, 0.5), (X + 0.15, Y, _zc + 0.05, 0.66), (X + 0.5, Y, _zc, 0.56)]
    corps = [(*_axe(t), R0 + (R1 - R0) * t) for t in np.linspace(0.05, 1.0, anneaux)] + [(*_axe(1.08)[:2], 1.54, 0.2)]      # le bout du tronc rentre dans la maîtresse branche : aucune marche au raccord
    b.tube([q[:3] for q in souche + corps], [q[3] for q in souche + corps], tronc, bout=None, cannele=0.16)
    k = len(b.P); b.P.append([X - 0.5, Y, _zc + 0.16]); b.C.append(0.6); b.T += [(k, (j + 1) % tronc, j) for j in range(tronc)]
    for r0, r1, coupe, P in RACINES:
        n = sections(len(P)); Q = [[X + x, Y + y, z] for x, y, z in _courbe(P, n)]
        if fin:                                                               # noueuses : l'axe tremble un peu, sauf aux deux bouts
            for i in range(1, n - 1): Q[i] = [q + 0.3 * (r0 + r1) * (b.alea.rand() - 0.5) for q in Q[i]]
        b.tube(Q, [r0 + (r1 - r0) * t ** 0.62 for t in np.linspace(0, 1, n)], (racine if r0 > 0.19 else 4) if fin else racine, bout=('emousse' if coupe else 'pointe') if fin else None, cannele=0.14 if fin else 0.0, sombre=0.95 if fin else 0.84)
    if fin:
        for k, t, d, L in EPERONS:
            r0, r1, _, P = RACINES[k]; Q = _courbe(P, 21); p = Q[round(t * 20)]; d = _unite(d); r = 0.75 * (r0 + (r1 - r0) * t ** 0.62); p = [X + p[0], Y + p[1], p[2]]
            b.tube([p, [p[q] + d[q] * L * 0.6 for q in range(3)]], [r, r * 0.55], 3)
    for r0, r1, P, cotes, scie in BRANCHES:
        n = sections(len(P)); b.tube(_courbe(P, n), [r0 + (r1 - r0) * t ** 0.8 for t in np.linspace(0, 1, n)], cotes if fin else 3 + (r0 > 0.2), bout='scie' if scie else 'pointe' if fin else None, cannele=0.08 if fin else 0.0, sombre=0.93 if fin else 0.86)
    b.verser(m)


def pres(m): _dresser(m, 14, 7, 5, lambda n: n + 1)


def loin(m): _dresser(m, 6, 2, 3, lambda n: min(n, 4))


def solides():
    """Boîtes tournées (x, y, demi-long, demi-large, étiquette, hauteur, cos, sin). Le tronc se grimpe comme les blocs de pierre de la place
    (famille `bloc` de shared/escalade.ts, aucun code de plus) ; la souche et les branches arrêtent,
    sauf là où l'on passe dessous la tête haute (1,85 m)."""
    out = [(_x0 - 0.05, _y0, 0.58, 1.25, 'zone-bronze', 3.4, 1.0, 0.0), (_x0 - 0.08, _y0 + 1.5, 0.22, 0.4, 'zone-bronze', 1.0, 1.0, 0.0), (_x0 - 0.02, _y0 - 1.5, 0.22, 0.4, 'zone-bronze', 1.0, 1.0, 0.0)]
    a, c = (_x0 + 0.5, P0[1]), P1; L = math.dist(a, c); out.append(((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, L / 2, 0.42, 'bloc', DESSUS, (c[0] - a[0]) / L, (c[1] - a[1]) / L))
    for r0, r1, P, _, _ in BRANCHES[:7] + BRANCHES[-1:]:
        Q = _courbe(P, 2 * len(P) - 1)
        for i, (p, q) in enumerate(zip(Q, Q[1:])):
            L = math.dist(p[:2], q[:2]); r = r0 + (r1 - r0) * (i + 0.5) / (len(Q) - 1)
            if min(p[2], q[2]) - r < 1.85: out.append(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, L / 2 + 0.04, r + 0.03, 'zone-bronze', round(max(p[2], q[2]) + r, 2), (q[0] - p[0]) / L, (q[1] - p[1]) / L))
    return out


def ombres(SH):
    """Contours au sol (x, y) de l'ombre de chaque membre : le quadrilatère entre ses deux bouts poussés par le soleil `SH`."""
    dx, dy = SH[0] * SH[2], SH[1] * SH[2]; out = []; d = math.hypot(dx, dy); n = (-dy / d, dx / d)
    tronc = [(*_axe(t), R0 + (R1 - R0) * t) for t in (0.0, 0.5, 1.0)]; membres = [[(_x0 - 0.1, _y0, _zc, 0.75), tronc[0]], tronc]
    membres += [[(_x0 + x, _y0 + y, z, r0 + (r1 - r0) * i / (len(P) - 1)) for i, (x, y, z) in enumerate(P)] for r0, r1, _, P in RACINES] + [[(*p, r0 + (r1 - r0) * i / (len(P) - 1)) for i, p in enumerate(P)] for r0, r1, P, _, _ in BRANCHES]
    for M in membres:
        for a, b in zip(M, M[1:]):
            A, B = [(p[0] + dx * max(p[2], 0), p[1] + dy * max(p[2], 0)) for p in (a, b)]; L = math.dist(A, B) or 1.0; u = (-(B[1] - A[1]) / L, (B[0] - A[0]) / L)
            out.append([(A[0] + u[0] * a[3], A[1] + u[1] * a[3]), (B[0] + u[0] * b[3], B[1] + u[1] * b[3]), (B[0] - u[0] * b[3], B[1] - u[1] * b[3]), (A[0] - u[0] * a[3], A[1] - u[1] * a[3])])
    return out


def pieds():
    """Où une racine ou une branche touche l'herbe (x, y, rayon) : le noir du contact, sans quoi l'arbre flotte."""
    out = [(_x0 + P[-1][0], _y0 + P[-1][1], 0.2) for _, _, _, P in RACINES if P[-1][2] <= 0]
    for r0, r1, P, _, _ in BRANCHES:
        if P[-1][2] <= 0.05: (x0, y0, z0), (x1, y1, _) = P[-2:]; out += [(x1 + (x0 - x1) * t, y1 + (y0 - y1) * t, r1 + 0.07) for t in (0.0, 0.12, 0.24)]
    return out


def ecorce(cote=256):
    """Tuile d'écorce couchée, un canal, raccordée sur ses bords, 128 = neutre : le bois de la place lit la hauteur du modèle en ordonnée, donc ses sillons
    seraient en travers d'un tronc couché. Des crêtes longues entre des sillons qui ondulent et se referment, par paliers (le paquet se comprime mieux)."""
    r = np.random.RandomState(7); v, u = np.meshgrid(np.arange(cote) / cote, np.arange(cote) / cote, indexing='ij'); w = 2 * math.pi
    onde = 0.022 * np.sin(w * (2 * u + 0.1)) + 0.012 * np.sin(w * (5 * u + 3 * v)) + 0.007 * np.sin(w * (9 * u - 2 * v)); q = (v + onde) % 1.0; bord = np.cumsum(0.6 + 0.8 * r.rand(19)); bord = bord / bord[-1]; h = np.full_like(q, 0.62)
    for k, b in enumerate(bord):
        e = np.abs((q - b + 0.5) % 1.0 - 0.5); ouvert = 0.45 + 0.55 * np.sin(w * ((1 + k % 3) * u + r.rand())) ** 2; h -= 0.42 * ouvert * np.exp(-(e / (0.008 + 0.005 * r.rand())) ** 2)
    for k in range(60):                                                       # cassures courtes en travers des crêtes
        x, y, l = r.rand(3); e = np.abs((u - x + 0.35 * (v - y) + 0.5) % 1.0 - 0.5); f = np.abs((v - y + 0.5) % 1.0 - 0.5); h -= 0.25 * np.exp(-(e / 0.007) ** 2) * (f < 0.02 + 0.03 * l)
    h += 0.05 * np.sin(w * (7 * u + 11 * v)) * np.sin(w * (13 * v - 3 * u)); h += 128 / 255 - h.mean()
    return (np.clip(np.round(h * 255 / 10) * 10, 20, 235)).astype(np.uint8).tobytes()
