"""Le palais Garnier (T620 volumes, T623 façades) aux cotes du relevé (emprise et `building:part` d'OpenStreetMap). Le front du sud a ses
vrais creux (perron, sept arcades, loggia à seize colonnes jumelées, attique) et les murs du tour leurs travées : un atlas en relief
`garnier` bâti avec les outils d'`opera.py`, une matière `z-mur-garnier`, aucun programme. Coupole, combles, Apollon et groupes dorés
restent en couleurs de sommet ; l'arrière (administration, cour, cage de scène) vient d'`opera.py`. Cotes et sources : docs/details-garnier.md."""
import math

import numpy as np

import fermetures as FR
import garnier_tour as GT
import opera as OP
import plan_lieu as PLN
from repere import Repere
from zones_outils import Maille, webp

PIERRE, ATTIQUE, CREUX, VERRE, CUIVRE, ZINC, DORE, BRONZE, GLOBE = (214, 203, 180), (205, 192, 166), (92, 84, 72), (58, 60, 64), (126, 160, 142), (132, 142, 138), (204, 166, 72), (52, 62, 54), (238, 232, 214)
H_BAS, H_CORPS = 26.0, 31.0                                                     # terrasses basses et corniche de l'attique (relevé)
FOND = 56.0                                                                     # au-delà (repère d'`opera.py`), les murs sont ceux-ci
Y_FRONT, Y_MILIEU, Y_AVANT = 136.0, 137.2, 138.9                                # le front du sud : arêtes du relevé au-delà, plan des cinq travées, plan des avant-corps
TRAVEE, AVANT, PERRON = 7.24, 10.4, 1.6                                         # cinq travées et deux avant-corps sur les 57 m du relevé ; le perron
ROTONDE = (42.4, 70.4, 8.5)                                                     # pavillons de l'Empereur (ouest, x > 0) et des abonnés : centre et rayon (relevé)
# l'atlas `garnier`, aux dimensions de celui d'`opera.py` : (x, y, l, h en texels, largeur, hauteur, pied en mètres)
CARREAUX = {'g-centre': (0, 0, 116, 496, TRAVEE, 31.0, 0), 'g-avant': (116, 0, 166, 496, AVANT, 31.0, 0), 'g-cote': (282, 0, 80, 416, 5.0, 26.0, 0), 'g-rot': (362, 0, 60, 464, 3.6, 29.0, 0),
            'g-nu': (422, 0, 32, 416, 2.0, 26.0, 0), 'g-col': (454, 0, 20, 150, 1.0, 9.4, 0), 'g-pierre': (284, 420, 76, 76, 4.0, 4.0, 0),
            'g-danse': (0, 496, 98, 144, 3.4, 5.0, 0), 'g-groupe': (98, 496, 98, 144, 3.4, 5.0, 0), 'g-statue': (196, 496, 44, 112, 1.4, 3.6, 0)}
OP.CARREAUX.update(CARREAUX)
CLAIR, BLANC, OMBRE, VERT, MARBRE, OR, PORTE, VERDI = OP.CLAIR, (216, 207, 188), (158, 146, 126), (104, 128, 112), (198, 150, 128), OP.OR, (58, 52, 44), (80, 100, 90)


def _aire(c): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1])) / 2


def _murs(V, c, z0, z1, coul, garde=lambda a, b: True):
    """Murs debout du contour `c`, vus de dehors ; rend les côtés dessinés."""
    sg = 1 if _aire(c) > 0 else -1; r = []
    for a, b in zip(c, c[1:] + c[:1]):
        L = math.dist(a, b)
        if L < 0.05 or not garde(a, b): continue
        n = (sg * (b[1] - a[1]) / L, -sg * (b[0] - a[0]) / L); V.plan([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], coul, (*n, 0)); r.append((a, b, n))
    return r


def _coiffe(V, c, z0, h, forme, coul):
    """Toit d'une partie : `dome` (quatre assises), `pyramidal`, sinon comble à quatre pentes tronqué ou terrasse."""
    m = (sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c)); A = lambda k, z: [(m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k, z) for p in c]
    N = [1.0, 0.0] if forme == 'pyramidal' else [math.cos(math.pi / 2 * i / 4) for i in range(5)] if forme == 'dome' else [1.0, 0.72] if h else [1.0]
    Z = [z0, z0 + h] if forme != 'dome' else [z0 + h * math.sin(math.pi / 2 * i / 4) for i in range(5)]
    for (k0, za), (k1, zb) in zip(zip(N, Z), zip(N[1:], Z[1:])):
        P, Q = A(k0, za), A(max(k1, 0.0), zb)
        for i in range(len(c)):
            j = (i + 1) % len(c); vers = (P[i][0] + P[j][0] - 2 * m[0], P[i][1] + P[j][1] - 2 * m[1], 1.0)
            V.plan([P[i], P[j], Q[j], Q[i]] if k1 > 0.02 else [P[i], P[j], (*m, zb)], coul, vers)
    if N[-1] > 0.02:
        P = A(N[-1], Z[-1])
        for i in range(len(c)): V.plan([P[i], P[(i + 1) % len(c)], (*m, Z[-1])], coul, (0, 0, 1))


# ------------------------------------------------------------------ carreaux de l'atlas

def _refends(R, z0, z1, pas=0.62):
    k = (R.Y2 - z0) / pas; q = (R.Y2 >= z0) & (R.Y2 < z1) & (k - np.floor(k) < 0.1); R.h[q] -= 0.06; R.c[q] *= 0.8


def _figure(R, x, z, t, lean=0.0, bras=(-2.6, 2.6), c=None):
    """Figure debout de taille `t`, pieds en (x, z), penchée de `lean` (rad, vers la droite) ; `bras` : angle de chaque bras depuis la verticale (0 : levé)."""
    s, k = math.sin(lean), math.cos(lean); B = lambda u, v, rx, rz, h, rot=0.0: R.bosse(x + v * t * s + u * t * k, z + v * t * k - u * t * s, rx * t, rz * t, h * t, c, rot - lean, False)
    for u in (-0.075, 0.075): B(u, 0.24, 0.058, 0.25, 0.1)
    B(0, 0.5, 0.1, 0.09, 0.12); B(0, 0.66, 0.085, 0.14, 0.12); B(0, 0.77, 0.14, 0.06, 0.12); B(0, 0.92, 0.062, 0.075, 0.13)
    for sg, a in zip((-1, 1), bras): B(sg * 0.14 + 0.17 * math.sin(a), 0.77 + 0.17 * math.cos(a), 0.036, 0.19, 0.08, -a)


def _arcade(R, m, r=2.0, zs=6.6):
    """Rez-de-chaussée d'une travée du front : refends, archivolte, clef, médaillons de bronze ; au fond de l'arcade, la porte et son imposte."""
    L = R.L; R.pierres(0.6, 1.25, 0.04, z1=9.6); R.r_(0, 0, L, PERRON, 0.12); _refends(R, PERRON, zs); d = np.hypot(R.X2 - m, R.Y2 - zs); q = (d >= r) & (d < r + 0.42) & (R.Y2 >= zs); R.h[q] += 0.14; R.c[q] = CLAIR
    R.bosse(m, zs + r + 0.15, 0.3, 0.42, 0.3, CLAIR)
    for s in (-1, 1): R.anneau(m + s * (r + 0.75), 8.5, 0.36, 0.52, 0.1, CLAIR); R.bosse(m + s * (r + 0.75), 8.5, 0.34, 0.34, 0.12, (84, 92, 78))
    q = (np.abs(R.X2 - m) < r) & (R.Y2 > PERRON) & ((R.Y2 < zs) | (d < r)); R.h[q] = 0; R.c[q] = PORTE
    for s in (-1, 1): R.r_(m + s * 0.92 - 0.8, 1.75, m + s * 0.92 + 0.8, 5.9, -0.08, (46, 44, 40), 0.0)
    for k in range(1, 4): R.r_(m - r + 0.1, 1.7 + 1.05 * k, m + r - 0.1, 1.79 + 1.05 * k, 0.05, (78, 68, 54), 0.0)
    R.r_(m - r, 5.95, m + r, 6.3, 0.12, (92, 80, 62), 0.0); q = (d < r - 0.2) & (R.Y2 > 6.4); R.c[q] = (40, 44, 48); R.m[q] = 0.3; a = np.arctan2(R.Y2 - 6.3, R.X2 - m); b = q & (np.abs(np.sin(a * 6)) < 0.16); R.c[b] = (92, 80, 62); R.m[b] = 0.0
    R.filet(9.15, 0.45, 0.3)


def _entablement(R, z=20.6):
    """Architrave, frise aux ornements dorés, corniche à modillons : 2,8 m."""
    L = R.L; R.r_(0, z, L, z + 0.75, 0.05, CLAIR); R.filet(z + 0.35, 0.1, 0.05); R.r_(0, z + 0.75, L, z + 1.7, 0.0, (190, 172, 142)); [R.bosse(x, z + 1.22, 0.3, 0.22, 0.08, OR) for x in np.arange(0.6, L, 1.2)]
    R.r_(0, z + 1.7, L, z + 2.0, 0.1, CLAIR); [R.r_(x, z + 2.0, x + 0.3, z + 2.35, 0.3, CLAIR) for x in np.arange(0.16, L - 0.3, 0.62)]; R.r_(0, z + 2.35, L, z + 2.8, 0.45, CLAIR)


def _attique(R, z=23.4):
    """Socle, corniche du haut et sa file de masques dorés."""
    L = R.L; R.r_(0, z, L, z + 0.7, 0.1, CLAIR); R.filet(z + 6.1, 0.5, 0.35); R.r_(0, z + 6.6, L, z + 7.6, 0.3, CLAIR)
    for x in np.arange(0.6, L, 1.2): R.bosse(x, z + 7.1, 0.3, 0.38, 0.25, OR); [R.bosse(x + s * 0.11, z + 7.2, 0.06, 0.07, -0.2, (96, 74, 40)) for s in (-1, 1)]


def _centre():
    """Une des cinq travées du milieu : arcade, balustres verts, baie de la loggia entre colonnettes de marbre, œil-de-bœuf au buste doré, attique à médaillon."""
    R = OP.Relief('g-centre'); L = R.L; m = L / 2; c = CLAIR; _arcade(R, m)
    R.r_(0, 9.6, L, 10.05, 0.1, c); R.r_(1.15, 10.05, L - 1.15, 11.0, -0.3, (74, 70, 62)); [R.bosse(x, 10.52, 0.1, 0.44, 0.32, VERT) for x in np.arange(1.4, L - 1.3, 0.34)]; R.r_(1.15, 11.0, L - 1.15, 11.2, 0.12, c)
    for x in (0.0, L - 1.15): R.r_(x, 10.05, x + 1.15, 11.2, 0.14, c)
    R.pierres(0.6, 1.25, 0.03, z0=11.2, z1=20.6); R.c[(R.Y2 >= 11.2) & (R.Y2 < 20.6)] *= 0.9
    for x in (0.0, L - 0.9): R.r_(x, 11.2, x + 0.9, 20.6, 0.15, c)
    R.r_(m - 2.2, 11.2, m + 2.2, 16.2, 0.1, c); R.fenetre(m - 1.25, 11.3, m + 1.25, 16.1, 0.4)
    for s in (-1, 1): x = m + s * 1.7; R.r_(x - 0.2, 11.3, x + 0.2, 15.6, 0.34, MARBRE); R.bosse(x, 15.85, 0.3, 0.3, 0.42, OR)
    R.r_(m - 2.2, 16.15, m + 2.2, 16.75, 0.36, c); R.filet(16.7, 0.25, 0.2, m - 2.3, m + 2.3)
    d = np.hypot(R.X2 - m, R.Y2 - 18.6); R.anneau(m, 18.6, 0.95, 1.25, 0.2, OR); q = d < 0.95; R.h[q] = -0.35; R.c[q] = (62, 56, 48); R.bosse(m, 18.25, 0.45, 0.5, 0.5, OR); R.bosse(m, 18.95, 0.27, 0.3, 0.45, OR)
    for s in (-1, 1): R.bosse(m + s * 1.95, 18.5, 0.55, 0.3, 0.16, c, s * 0.5); R.bosse(m + s * 2.3, 17.7, 0.2, 0.5, 0.12, c)
    _entablement(R); _attique(R); R.pierres(0.6, 1.25, 0.03, z0=24.1, z1=29.4)
    for x in (0.0, L - 0.7): R.r_(x, 24.1, x + 0.7, 29.5, 0.14, c)
    R.r_(0.95, 24.5, L - 0.95, 29.2, 0.05, c); R.anneau(m, 26.85, 1.0, 1.3, 0.18, c); R.bosse(m, 26.85, 0.95, 0.95, 0.12, (196, 170, 110)); [_figure(R, m + s * 2.05, 24.6, 2.6, -s * 0.22, (-2.2, 2.2), c) for s in (-1, 1)]
    return R


def _avant():
    """Un avant-corps : arcade entre les deux groupes, grande baie cintrée, fronton courbe à médaillon devant l'attique."""
    R = OP.Relief('g-avant'); L = R.L; m = L / 2; c = CLAIR; _arcade(R, m); R.r_(0, 9.6, L, 11.2, 0.1, c); R.filet(11.0, 0.2, 0.1); R.pierres(0.6, 1.25, 0.03, z0=11.2, z1=20.6)
    for s in (-1, 1): R.r_(m + s * 4.0 - 1.2, 11.2, m + s * 4.0 + 1.2, 20.6, 0.12, c)
    d = np.hypot(R.X2 - m, R.Y2 - 16.4); q = (d >= 1.55) & (d < 1.95) & (R.Y2 >= 16.4); R.h[q] += 0.16; R.c[q] = c; R.r_(m - 1.95, 11.5, m - 1.55, 16.4, 0.16, c); R.r_(m + 1.55, 11.5, m + 1.95, 16.4, 0.16, c)
    q = (np.abs(R.X2 - m) < 1.55) & (R.Y2 > 11.5) & ((R.Y2 < 16.4) | (d < 1.55)); R.h[q] = -0.5; R.c[q] = (50, 52, 56); R.m[q] = 0.6; b = q & ((np.abs(R.X2 - m) < 0.05) | (np.abs(R.Y2 - 14.0) < 0.05) | (np.abs(R.Y2 - 16.4) < 0.07)); R.c[b] = OP.BOIS; R.m[b] = 0.0
    R.r_(m - 1.7, 11.5, m + 1.7, 12.4, -0.1, OMBRE, 0.0); [R.bosse(x, 11.95, 0.1, 0.4, 0.26, VERT) for x in np.arange(m - 1.5, m + 1.55, 0.3)]; R.r_(m - 1.9, 12.4, m + 1.9, 12.6, 0.22, c); R.bosse(m, 18.4, 0.35, 0.5, 0.35, c)
    [R.bosse(m + s * 2.3, 19.0, 0.7, 0.35, 0.18, c, s * 0.4) for s in (-1, 1)]; _entablement(R); _attique(R); R.pierres(0.6, 1.25, 0.03, z0=24.1, z1=29.4)
    d = np.hypot(R.X2 - m, R.Y2 - 20.27); q = (d < 5.73) & (R.Y2 >= 23.4); R.h[q] = 0.12; R.c[q] = c; q = (d >= 5.2) & (d < 5.73) & (R.Y2 >= 23.4); R.h[q] = 0.5; R.r_(m - 4.8, 23.4, m + 4.8, 23.75, 0.5, c)
    R.anneau(m, 24.75, 0.62, 0.86, 0.3, c); R.bosse(m, 24.75, 0.6, 0.6, 0.2, (196, 170, 110)); [R.bosse(m + s * 2.3, 24.3, 1.25, 0.42, 0.34, c, s * 0.25) for s in (-1, 1)]; [R.bosse(m + s * 1.25, 24.75, 0.22, 0.24, 0.4, c) for s in (-1, 1)]
    for s in (-1, 1): R.r_(m + s * 4.6 - 0.6, 24.1, m + s * 4.6 + 0.6, 29.5, 0.12, c)
    return R


def _cote(nom, baie=True):
    """Travée d'un mur du tour (26 m, étirée pour la rotonde) : soubassement, baie cintrée à barreaux sous les refends, grande fenêtre à fronton entre
    pilastres, entablement à modillons, fenêtre d'attique. `baie` faux : le même mur sans percement, pour les pans courts."""
    R = OP.Relief(nom); L, k = R.L, R.Z / 26.0; m = L / 2; c = CLAIR; z = lambda v: v * k; a = min(1.0, L / 4.4)
    R.pierres(0.6, 1.25, 0.04); R.r_(0, 0, L, z(1.2), 0.14); _refends(R, z(1.2), z(8.3)); R.filet(z(8.35), 0.6, 0.3); R.filet(z(9.1), 0.2, 0.12)
    R.r_(0, z(20.2), L, z(20.9), 0.08, c); R.filet(z(20.55), 0.1, 0.05); [R.r_(x, z(21.7), x + 0.28, z(22.05), 0.3, c) for x in np.arange(0.17, L - 0.28, 0.62)]; R.r_(0, z(22.05), L, z(22.6), 0.45, c)
    R.r_(0, z(22.6), L, z(23.1), 0.1, c); R.filet(z(25.3), 0.3, 0.2); R.r_(0, z(25.55), L, z(26), 0.22, c)
    if not baie: return R
    for x in (0.0, L - 0.5): R.r_(x, z(9.3), x + 0.5, z(20.2), 0.16, c); R.r_(x, z(19.3), x + 0.5, z(20.2), 0.26, c); R.r_(x, z(9.3), x + 0.5, z(9.9), 0.24, c)
    r = 0.95 * a; d = np.hypot(R.X2 - m, R.Y2 - z(6.0)); q = (d >= r) & (d < r + 0.3) & (R.Y2 >= z(6.0)); R.h[q] += 0.1; R.c[q] = c
    q = (np.abs(R.X2 - m) < r) & (R.Y2 > z(2.4)) & ((R.Y2 < z(6.0)) | (d < r)); R.h[q] = -0.45; R.c[q] = (48, 50, 54); R.m[q] = 1.0; b = q & (((R.X2 - m + r) % 0.36 < 0.07) | (np.abs(R.Y2 - z(6.0)) < 0.05)); R.c[b] = (36, 38, 38); R.m[b] = 0.0
    R.r_(m - r - 0.2, z(2.1), m + r + 0.2, z(2.4), 0.2, c)
    R.r_(m - 1.3 * a, z(10.3), m + 1.3 * a, z(16.9), 0.12, c); R.fenetre(m - a, z(10.6), m + a, z(16.6), 0.45); R.r_(m - 1.4 * a, z(10.25), m + 1.4 * a, z(10.6), 0.24, c)
    R.r_(m - a, z(10.6), m + a, z(11.5), -0.2, OMBRE, 0.0); [R.bosse(x, z(11.05), 0.09, 0.4 * k, 0.24, c) for x in np.arange(m - a + 0.15, m + a, 0.3)]; R.r_(m - a, z(11.5), m + a, z(11.62), 0.1, c)
    R.r_(m - 1.5 * a, z(16.9), m + 1.5 * a, z(17.25), 0.26, c); R.poly([(m - 1.6 * a, z(17.25)), (m + 1.6 * a, z(17.25)), (m, z(18.4))], 0.3, c); R.poly([(m - 1.1 * a, z(17.4)), (m + 1.1 * a, z(17.4)), (m, z(18.1))], 0.14, c)
    R.anneau(m, z(19.3), 0.3, 0.45, 0.12, c); R.r_(m - 1.0 * a, z(23.25), m + 1.0 * a, z(25.2), 0.08, c); R.fenetre(m - 0.72 * a, z(23.45), m + 0.72 * a, z(25.0), 0.35)
    return R


def _groupe(nom):
    """Les groupes du perron, en haut-relief sur leur piédestal. « La Danse » d'après l'original de Carpeaux (1869, domaine public) : le génie
    au tambourin, bras levés, dans la ronde des bacchantes penchées vers le dehors, l'amour à ses pieds ; jamais d'après la copie de 1964."""
    R = OP.Relief(nom, (182, 170, 148)); L = R.L; m = L / 2; c = BLANC; R.r_(0, 0, L, 1.15, 0.5, CLAIR); R.filet(0.95, 0.2, 0.15); R.filet(0.05, 0.25, 0.12)
    if nom == 'g-statue': _figure(R, m, 0.95, 2.5, 0.0, (-2.7, 1.1), c); return R
    if nom == 'g-danse':
        for x, lean, t, b in ((0.62, -0.42, 2.5, (-1.9, 1.2)), (1.12, -0.2, 2.6, (-1.3, 1.6)), (2.28, 0.2, 2.6, (-1.6, 1.3)), (2.78, 0.42, 2.5, (-1.2, 1.9))): _figure(R, x, 1.15, t, lean, b, c)
        _figure(R, m, 1.55, 3.1, 0.0, (-0.35, 0.5), c); R.bosse(m + 0.42, 4.72, 0.3, 0.3, 0.3, c); R.bosse(m, 1.5, 0.3, 0.32, 0.34, c); return R
    for x, lean in ((0.75, 0.12), (2.65, -0.12)): _figure(R, x, 1.15, 2.3, lean, (-2.5, 2.5), c)
    _figure(R, m, 1.3, 3.0, 0.0, (-2.4, 0.4), c); return R


def carreaux():
    r = [_centre(), _avant(), _cote('g-cote'), _cote('g-rot'), _cote('g-nu', False)] + [_groupe(n) for n in ('g-danse', 'g-groupe', 'g-statue')]
    R = OP.Relief('g-col', (206, 188, 164)); R.r_(0, 0, 1, 0.35, 0.12, CLAIR); R.filet(0.35, 0.25, 0.1); R.filet(8.3, 0.15, 0.08); [R.bosse(0.125 + 0.25 * k, 8.75 + 0.2 * (k % 2), 0.14, 0.3, 0.18, CLAIR) for k in range(4)]; R.r_(0, 9.2, 1, 9.4, 0.2, CLAIR); r.append(R)
    R = OP.Relief('g-pierre'); R.pierres(0.5, 1.3, 0.05); r.append(R); return {q.nom: q.rendre() for q in r}


_ATLAS = []


def textures():
    # T729 : vitres à 0,71 de rugosité ; à 0,27, l'éclat du soleil (que `nor` laisse un peu aux murs à l'ombre) blanchissait une fenêtre entière
    W, H = OP.W, OP.H
    if not _ATLAS:
        a, m = np.zeros((H, W, 3)) + 120, np.zeros((H, W, 1))
        for n, (c, v) in carreaux().items(): x, y, w, h = CARREAUX[n][:4]; a[y:y + h, x:x + w], m[y:y + h, x:x + w] = c, v
        q = m.reshape(H // 4, 4, W // 4, 4, 1).mean((1, 3)); M = np.zeros((H // 4, W // 4, 4)); M[..., 1] = 235 - 55 * q[..., 0]; M[..., 2] = 120 * q[..., 0]; M[..., 3] = 255
        _ATLAS.append((np.clip(a, 0, 255).astype(np.uint8)[::-1].copy(), M.astype(np.uint8)[::-1].copy()))
    a, m = _ATLAS[0]
    return [dict(nom='garnier', l=W, h=H, c=0, data=webp(a, 84), srgb=1, type='image/webp', rep=0, aniso=8), dict(nom='garnier-m', l=W // 4, h=H // 4, c=4, data=m.tobytes(), plans=1, rep=0, aniso=2)]


MATS = [dict(nom='z-mur-garnier', base='t38-vitres', tex={'map': 'garnier', 'roughnessMap': 'garnier-m', 'metalnessMap': 'garnier-m'}, coul=[1.66, 1.54, 1.38])]


# ------------------------------------------------------------------ volumes

class Palais(OP.Opera):
    """Les faces de l'atlas `garnier`, dans le repère de l'Opéra (x vers l'ouest, y vers le sud, le front)."""

    def mur(self, a, b, n, z0, z1, nom, u=None, w=None, ombre=False):
        """Pan debout de `a` à `b`, tourné vers `n`."""
        if (b[1] - a[1]) * n[0] - (b[0] - a[0]) * n[1] < 0: a, b = b, a
        self.pan(a, b, z0, z1, nom, u, w, ombre=ombre)

    def sud(self, x0, x1, y, z0, z1, nom, u=None, w=None, ombre=False): self.pan((max(x0, x1), y), (min(x0, x1), y), z0, z1, nom, u, w, ombre=ombre)

    def dalle(self, x0, x1, y0, y1, z, sens=1, ombre=False): self.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 0), (4, 0), (4, min(4, y1 - y0)), (0, min(4, y1 - y0))], 'g-pierre', (0, 0, sens), ombre)

    def cote(self, a, b, n):
        """Un mur du tour : travées à fenêtres de 5 m environ, pan à refends sans percement sous 3,4 m."""
        L = math.dist(a, b); k = max(1, round(L / 5.0)) if L >= 3.4 else 0
        if not k: self.mur(a, b, n, 0, H_BAS, 'g-nu', (0, min(L, 2.0))); return
        for i in range(k): self.mur(*[(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in (i, i + 1)], n, 0, H_BAS, 'g-cote')

    def rotonde(self, sx):
        cx, cy, r = sx * ROTONDE[0], *ROTONDE[1:]; A = [math.radians(-72 + 24 * k) for k in range(7)]
        for u, w in zip(A, A[1:]): self.mur((cx + sx * r * math.cos(u), cy + r * math.sin(u)), (cx + sx * r * math.cos(w), cy + r * math.sin(w)), (sx * math.cos((u + w) / 2), math.sin((u + w) / 2)), 0, 29.0, 'g-rot')

    def rampe(self, aire, sx=1, h=3.4):
        """La double rampe en fer à cheval du pavillon de l'Empereur : deux montées courbes vers le palier, mur de soutènement et parapet. Son rayon
        s'arrête avant l'aire où l'on marche ; rend ce rayon (0 : pas la place)."""
        cx, cy = sx * ROTONDE[0], ROTONDE[1]; pt = lambda r, t: (cx + sx * r * math.cos(t), cy + r * math.sin(t))
        ro = next((r for r in np.arange(14.0, 10.9, -0.25) if not any(PLN.dans_boite(q, *self.R.p(*pt(r + 0.8, math.radians(t)))) for q in aire for t in range(-105, 106, 5))), 0.0)
        A = [math.radians(t) for t in (-105, -84, -62, -40, -18, 18, 40, 62, 84, 105)]; Z = [0.0, h / 4, h / 2, 3 * h / 4, h, h, 3 * h / 4, h / 2, h / 4, 0.0]
        for (u, za), (w, zb) in zip(zip(A, Z), zip(A[1:], Z[1:])) if ro else ():
            n = (sx * math.cos((u + w) / 2), math.sin((u + w) / 2), 0); a, b = pt(ro, u), pt(ro, w); l = math.dist(a, b)
            self.face([(*a, 0), (*b, 0), (*b, zb + 0.95), (*a, za + 0.95)], [(0, 0), (l, 0), (l, zb + 0.95), (0, za + 0.95)], 'g-pierre', n)
            self.face([(*a, za + 0.95), (*b, zb + 0.95), (*pt(ro - 0.4, w), zb + 0.95), (*pt(ro - 0.4, u), za + 0.95)], [(0, 0), (l, 0), (l, 0.4), (0, 0.4)], 'g-pierre', (0, 0, 1))
        return float(ro)

    def arcade(self, xl, y, nom, L, r=2.0, zs=6.6, zb=PERRON, zt=9.6, prof=1.1):
        """Le mur d'une travée, de `xl` (à gauche, vu du sud) sur `L` m, percé de son arcade : le fond recule de `prof`, tableaux et intrados à l'ombre."""
        m = L / 2; C = [(m - r * math.cos(math.pi * k / 8), zs + r * math.sin(math.pi * k / 8)) for k in range(9)]; F = lambda Q: self.face([(xl - s, y, z) for s, z in Q], Q, nom, (0, 1, 0))
        F([(0, zb), (m - r, zb), (m - r, zs), (0, zs)]); F([(m + r, zb), (L, zb), (L, zs), (m + r, zs)]); F([(0, zt), (0, zs), *C[:5], (m, zt)]); F([(L, zt), (m, zt), *C[4:], (L, zs)])
        Q = [(m - r, zb), (m + r, zb), (m + r, zs + r), (m - r, zs + r)]; self.face([(xl - s, y - prof, z) for s, z in Q], Q, nom, (0, 1, 0), True)
        for s, sg in ((m - r, -1), (m + r, 1)): self.face([(xl - s, y, zb), (xl - s, y - prof, zb), (xl - s, y - prof, zs), (xl - s, y, zs)], [(0, 0), (prof, 0), (prof, 4), (0, 4)], 'g-pierre', (sg, 0, 0), sg > 0)
        for a, b in zip(C, C[1:]): self.face([(xl - a[0], y, a[1]), (xl - b[0], y, b[1]), (xl - b[0], y - prof, b[1]), (xl - a[0], y - prof, a[1])], [(0, 0), (0.8, 0), (0.8, prof), (0, prof)], 'g-pierre', ((a[0] + b[0]) / 2 - m, 0, zs - (a[1] + b[1]) / 2), True)

    def colonne(self, x, y, z0=11.2, z1=20.6, r=0.48):
        """Fût à huit pans (les cinq qu'on voit du sud) et son chapiteau."""
        for k in range(8):
            u, w = math.pi * (k - 0.5) / 4, math.pi * (k + 0.5) / 4; n = (math.cos((u + w) / 2), math.sin((u + w) / 2))
            if n[1] > -0.3: self.mur((x + r * math.cos(u), y + r * math.sin(u)), (x + r * math.cos(w), y + r * math.sin(w)), n, z0, z1 - 0.85, 'g-col', (k / 8, (k + 1) / 8), (0, 8.5))
        e = r + 0.13; self.sud(x - e, x + e, y + e, z1 - 0.85, z1, 'g-col', None, (8.5, 9.4))
        for s in (-1, 1): self.mur((x + s * e, y - e), (x + s * e, y + e), (s, 0), z1 - 0.85, z1, 'g-col', None, (8.5, 9.4))

    def groupe(self, x, y, e, nom, z0=PERRON):
        """Un groupe sculpté : le haut-relief du carreau sur une dalle épaisse de `e`, découpée à la silhouette."""
        L, Z = CARREAUX[nom][4:6]; S = [(0, 0), (L, 0), (L, 0.6 * Z), (0.86 * L, 0.86 * Z), (0.64 * L, Z), (0.36 * L, Z), (0.14 * L, 0.86 * Z), (0, 0.6 * Z)]; self.face([(x + L / 2 - s, y + e, z0 + z) for s, z in S], S, nom, (0, 1, 0))
        for a, b in zip(S[1:], S[2:] + S[:1]): self.face([(x + L / 2 - a[0], y + e, z0 + a[1]), (x + L / 2 - b[0], y + e, z0 + b[1]), (x + L / 2 - b[0], y, z0 + b[1]), (x + L / 2 - a[0], y, z0 + a[1])], [(0, 0), (1, 0), (1, e), (0, e)], 'g-pierre', (-(b[1] - a[1]), 0, -(b[0] - a[0])))

    def perron(self, x0, x1, y0, n=8, g=0.55):
        """Le palier au niveau des arcades et ses marches vers la place, en quatre longueurs."""
        hm = PERRON / n; self.dalle(x0, x1, Y_FRONT, y0, PERRON); X = [x0 + (x1 - x0) * k / 4 for k in range(5)]
        for i in range(n):
            y, z = y0 + i * g, PERRON - i * hm
            for a, b in zip(X, X[1:]): self.sud(a, b, y, z - hm, z, 'g-pierre', (0, 4), (0.1, 0.1 + hm)); self.dalle(a, b, y, y + g, z - hm)
        # T729 : le flanc suit les marches, une joue par marche ; en un seul pan penché il se lisait comme une rampe nue
        J = [(Y_FRONT, y0, PERRON, 0, 4), *[(y0 + i * g, y0 + (i + 1) * g, PERRON - (i + 1) * hm, 4 * i / n, 4 * (i + 1) / n) for i in range(n - 1)]]
        for x, s in ((x0, -1), (x1, 1)):
            for ya, yb, z, u, w in J: self.face([(x, ya, 0), (x, yb, 0), (x, yb, z), (x, ya, z)], [(u, 0), (w, 0), (w, z), (u, z)], 'g-pierre', (s, 0, 0))

    def facade(self, xc):
        """Le front du sud autour de l'axe `xc` : cinq travées à loggia creuse, deux avant-corps, colonnes jumelées, groupes et statues, perron ; rend le pied des marches."""
        T, A, zt, Yc, Ya = TRAVEE, AVANT, 9.6, Y_MILIEU, Y_AVANT; Yl = Yc - 2.8; xa = 2.5 * T + A / 2
        for i in range(5):
            xl = xc + T * (2.5 - i); x0 = xl - T; self.arcade(xl, Yc, 'g-centre', T); self.sud(x0, xl, Yc, zt, 11.2, 'g-centre'); self.sud(x0, xl, Yl, 11.2, 20.6, 'g-centre', ombre=True)
            self.dalle(x0, xl, Yl, Yc + 0.2, 20.6, -1, True); self.sud(x0, xl, Yc + 0.2, 20.6, 23.4, 'g-centre'); self.sud(x0, xl, Yc - 0.3, 23.4, H_CORPS, 'g-centre')
        for k in (-1.5, -0.5, 0.5, 1.5):
            for d in (-0.62, 0.62): self.colonne(xc + T * k + d, Yc - 0.45)
            self.groupe(xc + T * k, Yc, 0.7, 'g-statue')
        for s in (-1, 1):
            x0, xl = xc + s * xa - A / 2, xc + s * xa + A / 2; xi, xe = xc + s * (xa - A / 2), xc + s * (xa + A / 2)
            self.arcade(xl, Ya, 'g-avant', A); self.sud(x0, xl, Ya, zt, 20.6, 'g-avant'); self.dalle(x0, xl, Ya, Ya + 1.25, 20.6, -1, True); self.sud(x0, xl, Ya + 1.25, 20.6, 23.4, 'g-avant'); self.sud(x0, xl, Ya - 0.2, 23.4, H_CORPS, 'g-avant')
            self.mur((xi, Yc - 0.3), (xi, Ya + 1.25), (-s, 0), PERRON, H_CORPS, 'g-nu', (0, 1.9), (PERRON, 26)); self.mur((xe, Y_FRONT), (xe, Ya), (s, 0), 0, H_BAS, 'g-nu'); self.mur((xe, 129.5), (xe, Ya), (s, 0), H_BAS, H_CORPS, 'g-nu', None, (22.6, 26))
            self.mur((xe, Ya), (xe, Ya + 1.25), (s, 0), 20.6, 23.4, 'g-nu', (0, 1.25), (20.2, 22.6))
            for k in (-1, 1):
                for d in (-0.62, 0.62): self.colonne(xc + s * xa + k * 4.0 + d, Ya + 0.62)
                x = xc + s * xa + k * 4.0; self.sud(x - 1.3, x + 1.3, Ya + 1.25, zt, 11.2, 'g-pierre', None, (0, 1.6)); self.dalle(x - 1.3, x + 1.3, Ya, Ya + 1.25, zt, -1, True)
                for q in (-1, 1): self.mur((x + q * 1.3, Ya), (x + q * 1.3, Ya + 1.25), (q, 0), zt, 11.2, 'g-pierre', (0, 1.25), (0, 1.6))
                self.groupe(xc + s * xa + k * 3.55, Ya, 1.3, 'g-danse' if (s, k) == (-1, 1) else 'g-groupe')
        self.perron(xc - xa - A / 2 - 0.8, xc + xa + A / 2 + 0.8, Ya + 1.6); return Ya + 1.6 + 8 * 0.55


def _dores(Rp, xc):
    """Couleurs de sommet : Apollon élevant sa lyre au faîte de la scène, entre deux figures assises (Millet) ; les deux groupes dorés des
    avant-corps (Gumery), une figure ailée entre deux autres."""
    y, z = 60.9, 57.9; Rp.bloc(-2.4, y - 0.8, 2.4, y + 0.8, z, z + 0.9, PIERRE, 'hsnoe'); B = (176, 150, 84)
    Rp.prisme(0, y, 0.45, 0.36, z + 0.9, z + 3.2, 6, B); Rp.prisme(0, y, 0.38, 0.52, z + 3.2, z + 4.6, 6, B); Rp.prisme(0, y, 0.27, 0.24, z + 4.7, z + 5.3, 6, B, True)
    for s in (-1, 1): Rp.prisme(s * 0.5, y, 0.13, 0.11, z + 4.4, z + 6.3, 4, B); Rp.prisme(s * 0.5, y, 0.1, 0.1, z + 6.3, z + 7.9, 4, DORE); Rp.prisme(s * 1.6, y, 0.6, 0.32, z + 0.9, z + 2.8, 6, B); Rp.prisme(s * 1.6, y, 0.24, 0.2, z + 2.85, z + 3.4, 6, B, True)
    Rp.bloc(-0.62, y - 0.1, 0.62, y + 0.1, z + 6.1, z + 6.35, DORE, 'hbsnoe'); Rp.bloc(-0.62, y - 0.1, 0.62, y + 0.1, z + 7.75, z + 7.95, DORE, 'hbsnoe')
    for s in (-1, 1):
        x, y, z = xc + s * (2.5 * TRAVEE + AVANT / 2), Y_AVANT - 1.2, H_CORPS; Rp.bloc(x - 1.9, y - 1.0, x + 1.9, y + 1.0, z, z + 1.3, PIERRE, 'hsnoe')
        Rp.prisme(x, y, 0.55, 0.38, z + 1.3, z + 4.3, 6, DORE); Rp.prisme(x, y, 0.28, 0.25, z + 4.4, z + 5.0, 6, DORE, True)
        for k in (-1, 1):
            Rp.prisme(x + k * 1.25, y, 0.5, 0.28, z + 1.3, z + 3.0, 6, DORE); Rp.prisme(x + k * 1.25, y, 0.22, 0.2, z + 3.05, z + 3.55, 5, DORE, True)
            for v in (1, -1): Rp.plan([(x + k * 0.35, y - 0.1, z + 3.4), (x + k * 2.4, y - 0.1, z + 6.3), (x + k * 0.7, y - 0.1, z + 4.9)], DORE, (0, v, 0))


def batir(B, v, c):
    """Le palais dans le brouillon `B`, à l'emprise `c` du relevé ; rend les pieds de murs [(x0, y0, x1, y1, nx, ny)]."""
    V = B.V; O = B.OP = OP.Opera(Maille(B.FA.soleil.attrs, B.FA.soleil.fixes), *v['axe']); R = O.R; P = B.GAR = Palais(Maille(B.FA.soleil.attrs, B.FA.soleil.fixes), *v['axe'])
    O.candelabre = lambda x, y: None                                             # ceux du boulevard : ici le relevé du lieu pose les siens, avec leur solide
    G = O.administration(); O.scene(); O.cour(); pieds = [(*R.p(*a), *R.p(*b)) for a, b in zip(G, G[1:])]
    pieds = [(*q, (q[3] - q[1]) / math.dist(q[:2], q[2:]), -(q[2] - q[0]) / math.dist(q[:2], q[2:])) for q in pieds]
    xo = lambda p: (p[0] - R.x) * R.c + (p[1] - R.y) * R.s; yo = lambda p: -(p[0] - R.x) * R.s + (p[1] - R.y) * R.c; devant = lambda a, b: (yo(a) + yo(b)) / 2 > FOND
    E = [(xo(p), yo(p)) for p in c]; sg = 1 if _aire(E) > 0 else -1; rx, ry, _ = ROTONDE
    for a, b in zip(E, E[1:] + E[:1]):                                           # les murs du tour, à l'emprise du relevé
        L = math.dist(a, b)
        if L < 0.05 or (a[1] + b[1]) / 2 <= FOND or min(a[1], b[1]) > Y_FRONT: continue
        n = (sg * (b[1] - a[1]) / L, -sg * (b[0] - a[0]) / L); pieds.append((*R.p(*a), *R.p(*b), *R.v(*n)))
        if not (max(abs(a[0]), abs(b[0])) > rx + 4.1 and all(abs(q[1] - ry) < 9.2 for q in (a, b))): P.cote(a, b, n)
    xc = (min(q[0] for q in E if q[1] > Y_FRONT) + max(q[0] for q in E if q[1] > Y_FRONT)) / 2; ye = P.facade(xc); [P.rotonde(s) for s in (-1, 1)]; B.solide(*R.p(xc, (Y_FRONT + ye) / 2), 2.5 * TRAVEE + AVANT + 0.8, (ye - Y_FRONT) / 2, 'zone-pavillon', PERRON, R.c, R.s); B.rampe_m = P.rampe(B.aire); B.emprise_g = list(c); GT.monument(B, R, ROTONDE, B.rampe_m)
    # la cage de scène côté salle : le pignon d'`opera.py`, en miroir, et son bandeau rampant
    ax, zc = 28.2, lambda x: 56.7 - 0.445 * x
    for s in (-1, 1):
        Q = [(0, 29.6), (ax, 29.6), (ax, 45.2), (24.6, zc(24.6) - 0.4), (0, zc(0) - 0.4)]; O.face([(s * x, 60.9, z) for x, z in Q], Q, 'pignon', (0, 1, 0)); O.pan(*sorted(((s * ax, 60.9), (0.0, 60.9)), reverse=True), H_BAS, 29.6, 'mur', (0, 4), (12, 17))
        O.face([(0, 60.9, zc(0) - 0.4), (s * 24.8, 60.9, zc(24.8) - 0.4), (s * 24.8, 60.9, zc(24.8) + 1.25), (0, 60.9, zc(0) + 1.25)], [(0, 0), (9, 0), (9, 1.4), (0, 1.4)], 'rampant', (0, 1, 0))
    Rp = Repere(V, R.x, R.y, R.rot); _dores(Rp, xc)
    corps = [R.p(*q) for q in ((xc - 28.5, 62.6), (xc + 28.5, 62.6), (xc + 28.5, Y_AVANT - 0.2), (xc - 28.5, Y_AVANT - 0.2))]      # foyer et salle : 31 m, comble de 4 m (relevé), sans le débord du perron
    _murs(V, corps, H_BAS, H_CORPS, ATTIQUE, lambda a, b: 63 < (yo(a) + yo(b)) / 2 < Y_FRONT); _coiffe(V, corps, H_CORPS, 4.0, '', ZINC)
    # T626 : les deux longs côtés de ce corps n'avaient de mur que de 26 à 31 m. Là où le tour est plus bas ou absent (cours de côté, épaule du
    # nord, de part et d'autre des rotondes), le ciel passait dessous : une barre claire en l'air. Le mur descend au sol, en travées comme le
    # tour, 15 cm en retrait (jamais dans le plan d'un mur du relevé), depuis le pignon de la scène.
    for s in (-1, 1): P.cote((xc + s * 28.35, 60.9), (xc + s * 28.35, Y_FRONT), (s, 0))
    for p in B.d.get('parties', []):
        s = [tuple(q) for q in p['s']]; s = s[:-1] if s[0] == s[-1] else s; h, z0, hr, forme = float(p['height']), float(p.get('min_height', 0)), float(p.get('roof:height', 0)), p.get('roof:shape', '')
        if not any(math.dist(q, c[0]) < 200 and yo(q) > 0 for q in s) or h <= H_BAS or forme == 'gabled' or z0 < 1: continue
        coul = DORE if z0 >= 50 else CUIVRE if forme == 'dome' else ZINC
        _murs(V, s, max(z0, H_BAS), h - hr, DORE if z0 >= 50 else PIERRE); _coiffe(V, s, h - hr, hr, forme, coul)
        if forme == '' and abs(h - 44) < 0.1: m = (sum(q[0] for q in s) / len(s), sum(q[1] for q in s) / len(s)); _murs(V, [(m[0] + (q[0] - m[0]) * 1.012, m[1] + (q[1] - m[1]) * 1.012) for q in s], h - 1.3, h, DORE)      # la frise dorée du tambour
    return pieds


def ceinture(B, u, w):
    """Le bord de l'aire, de `u` à `w`. Du côté du palais (`GT.cote`), sa balustrade de pierre à dés : un candélabre de
    fonte par dé, un dé sur huit porte une figure de bronze qui lève trois lanternes. Devant les immeubles (T622 : la balustrade y cachait les
    commerces), des bornes à lisse et les mêmes candélabres au sol, au même pas. Barrière de ville sur la chaussée ; devant la grille de la cour,
    des bornes à chaîne qui la laissent voir."""
    O = B.OP.R; cour = lambda p: abs((p[0] - O.x) * O.c + (p[1] - O.y) * O.s) < 14.0 and -(p[0] - O.x) * O.s + (p[1] - O.y) * O.c < -22.0
    L = math.dist(u, w); m = max(1, round(L / 0.5)); P = lambda s: (u[0] + (w[0] - u[0]) * s / L, u[1] + (w[1] - u[1]) * s / L); deb = 0
    r = [1 if B.p.lire(B.p.chaussee, *q) else 2 if cour(q) else GT.cote(B, u, w, q) for q in (P(L * (i + 0.5) / m) for i in range(m))]
    for i in range(1, m + 1):
        if i < m and r[i] == r[deb]: continue
        a, b = P(L * deb / m), P(L * i / m); l = math.dist(a, b); genre = r[deb]; deb = i
        B.ceint = getattr(B, 'ceint', {}); B.ceint[genre] = round(B.ceint.get(genre, 0.0) + l, 1)
        if genre == 4: continue
        if genre == 1: FR.fermer(B.F, B.solide, lambda x, y: True, a, b, lambda x, y: None, B.FERMETURE_LEGERE); continue
        R = Repere(B.V, *a, math.atan2(b[1] - a[1], b[0] - a[0]))
        if genre == 2:
            n = max(1, round(l / 2.2)); R.bloc(0, -0.02, l, 0.02, 0.6, 0.66, BRONZE, 'hsn')
            for k in range(n + 1): R.prisme(l * k / n, 0, 0.1, 0.075, 0.0, 0.86, 6, BRONZE); R.prisme(l * k / n, 0, 0.11, 0.0, 0.86, 1.0, 6, BRONZE)
            continue
        if genre == 0: R.bloc(0, -0.22, l, 0.22, 0.0, 0.24, PIERRE, 'hsnoe'); R.bloc(0, -0.14, l, 0.14, 0.24, 0.92, ATTIQUE, 'sn'); R.bloc(0, -0.24, l, 0.24, 0.92, 1.08, PIERRE, 'hbsnoe')
        lampes = []
        for k in range(max(1, round(l / 6.5))):
            s = l * (k + 0.5) / max(1, round(l / 6.5))
            if l < 1.2 or any(PLN.dans_boite(q, *R.p(s + i, j)) for q in B.aire for i in (-0.5, 0.5) for j in (-0.5, 0.5)): continue      # jamais un dé dans le passage
            lampes.append(s); B.des = getattr(B, 'des', 0) + 1
            if genre == 3: GT.candelabre(R, s, 0.0, 3.3, True); continue
            R.bloc(s - 0.42, -0.42, s + 0.42, 0.42, 0.0, 1.5, PIERRE, 'hsnoe'); B.des_palais = getattr(B, 'des_palais', 0) + 1
            (GT.candelabre if B.des_palais % GT.PORTEUSE else GT.porteuse)(R, s, 1.5)
        if genre == 3: GT.chaine(R, l, lampes); B.bornes = getattr(B, 'bornes', 0.0) + l
