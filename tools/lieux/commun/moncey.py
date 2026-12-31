"""Monument au maréchal Moncey, au centre de la place de Clichy (T617, T619) : piédestal de pierre et groupe de bronze (A. Doublemard,
1870, domaine public). Cotes relevées sur la vue Panoramax a637d124 (docs/details-clichy.md) : 14 m, dont 7,6 m de piédestal.
x devant (le maréchal fait face à l'avenue de Clichy), y à gauche, z en haut."""
import math

import oeuvres as OE
import zones_tuileries_statues as ST

PIERRE, CLAIR, SOMBRE, CREUX = (190, 180, 160), (204, 196, 178), (158, 149, 132), (170, 160, 142)
BRONZE = (0.13, 0.17, 0.13)
HAUT = 7.6                                        # dessus du piédestal ; le groupe monte 6,4 m plus haut
GROUPE = 6.4
PORTEE, PIVOT = 200.0, 9.5


def _figure(L, x, y, z, h, large=1.0, robe=False):
    """Figure debout de hauteur `h`, les pieds en (x, y, z) : jambes ou robe, buste, cou, tête. Rend le repère de ses membres."""
    k = h / 1.8; P = lambda u, v, w, a, b: (x + u * k, y + v * k, z + w * k, a * k * large, b * k * large)
    if robe: L.tuyau([P(0, 0, -0.12, 0.3, 0.33), P(0, 0, 0.5, 0.25, 0.28), P(0.0, 0, 0.98, 0.17, 0.21)], 10, 1)
    else:
        for s in (-1, 1): L.tuyau([P(0.06, s * 0.13, -0.05, 0.11, 0.09), P(0.02, s * 0.12, 0.45, 0.085, 0.085), P(0.0, s * 0.1, 0.92, 0.11, 0.11)], 7, 1)
        L.tuyau([P(-0.04, 0, 0.5, 0.2, 0.25), P(-0.02, 0, 0.75, 0.17, 0.22), P(0.0, 0, 0.98, 0.15, 0.2)], 9, 1)
    L.tuyau([P(0.0, 0, 0.95, 0.15, 0.2), P(0.0, 0, 1.12, 0.13, 0.17), P(0.02, 0, 1.4, 0.16, 0.24), P(0.01, 0, 1.5, 0.07, 0.09)], 10, 1)
    L.tuyau([P(0.01, 0, 1.48, 0.055, 0.055), P(0.03, 0, 1.6, 0.1, 0.09), P(0.03, 0, 1.72, 0.09, 0.085), P(0.02, 0, 1.8, 0.02, 0.02)], 8, 1)
    return P


def _groupe():
    L = ST.Lisse()
    # la base de bronze en calotte, où se tient le maréchal, et le rocher qui porte la Ville de Paris derrière lui
    L.tuyau([(0.0, 0.0, -0.05, 1.95, 1.95), (0.0, 0.0, 0.25, 1.9, 1.9), (0.0, 0.0, 0.6, 1.55, 1.55), (-0.05, 0.0, 0.95, 1.1, 1.15), (-0.05, 0.0, 1.02, 0.05, 0.05)], 14, 1)
    L.tuyau([(-0.55, 0.0, 0.6, 0.85, 0.9), (-0.62, 0.05, 1.5, 0.6, 0.72), (-0.6, 0.0, 2.28, 0.44, 0.5), (-0.6, 0.0, 2.4, 0.05, 0.05)], 9, 1)
    # la Ville de Paris, haute et drapée, couronnée de tours, l'enseigne à l'aigle levée à bout de bras, le drapeau roulé sur la hampe
    Q = _figure(L, -0.6, 0.0, 2.3, 3.4, 1.05, True)
    L.tuyau([Q(0.02, 0, 1.76, 0.1, 0.1), Q(0.02, 0, 1.9, 0.1, 0.1), Q(0.02, 0, 1.91, 0.01, 0.01)], 8, 1)
    L.tuyau([Q(0.0, -0.24, 1.4, 0.065, 0.065), Q(0.05, -0.32, 1.68, 0.05, 0.05), Q(0.1, -0.3, 1.98, 0.04, 0.04)], 7, 1)
    L.tuyau([Q(0.1, -0.31, 0.75, 0.024, 0.024), Q(0.1, -0.3, 2.06, 0.024, 0.024)], 5, 1)
    L.tuyau([Q(0.1, -0.3, 2.04, 0.02, 0.02), Q(0.1, -0.3, 2.1, 0.07, 0.21), Q(0.1, -0.3, 2.17, 0.045, 0.09), Q(0.1, -0.3, 2.19, 0.01, 0.01)], 8, 1)
    L.tuyau([Q(0.1, -0.3, 2.03, 0.03, 0.03), Q(0.09, -0.3, 1.92, 0.1, 0.09), Q(0.06, -0.31, 1.62, 0.13, 0.11), Q(0.02, -0.33, 1.3, 0.1, 0.085), Q(0.0, -0.34, 1.08, 0.02, 0.02)], 8, 1)
    L.tuyau([Q(0.0, 0.24, 1.4, 0.065, 0.065), Q(0.16, 0.34, 1.2, 0.05, 0.05), Q(0.36, 0.3, 1.1, 0.04, 0.04)], 7, 1)
    L.tuyau([Q(-0.1, 0.0, 1.45, 0.07, 0.2), Q(-0.24, 0.0, 0.95, 0.09, 0.27), Q(-0.3, 0.0, 0.2, 0.07, 0.31), Q(-0.3, 0.0, -0.1, 0.01, 0.04)], 8, 1)
    # le maréchal devant elle, bicorne en bataille, le sabre tiré vers le sol, le bras gauche ramené devant la Ville
    P = _figure(L, 0.8, -0.3, 0.95, 3.0, 1.1)
    L.tuyau([P(0.02, 0, 1.68, 0.1, 0.3), P(0.02, 0, 1.78, 0.07, 0.25), P(0.02, 0, 1.9, 0.015, 0.12)], 8, 1)
    L.tuyau([P(-0.03, 0, 1.42, 0.17, 0.26), P(-0.1, 0, 0.95, 0.2, 0.27), P(-0.16, 0, 0.42, 0.14, 0.3), P(-0.17, 0, 0.36, 0.01, 0.03)], 8, 1)
    L.tuyau([P(0.0, -0.26, 1.4, 0.07, 0.07), P(0.12, -0.36, 1.12, 0.055, 0.055), P(0.3, -0.36, 0.92, 0.045, 0.045)], 7, 1)
    L.tuyau([P(0.3, -0.36, 0.93, 0.03, 0.02), P(0.52, -0.42, 0.52, 0.022, 0.014), P(0.66, -0.46, 0.16, 0.012, 0.008)], 5, 1)
    L.tuyau([P(0.0, 0.26, 1.4, 0.07, 0.07), P(-0.06, 0.38, 1.12, 0.055, 0.055), P(-0.26, 0.34, 1.16, 0.045, 0.045)], 7, 1)
    # le défenseur blessé, à gauche et en arrière, à demi couché, le buste relevé sur un bras
    L.tuyau([(-0.2, 1.3, 0.75, 0.13, 0.13), (-0.55, 1.2, 0.95, 0.2, 0.2), (-1.0, 0.95, 1.2, 0.27, 0.27)], 8, 1)
    L.tuyau([(-1.0, 0.95, 1.15, 0.27, 0.3), (-1.15, 0.8, 1.75, 0.27, 0.32), (-1.2, 0.72, 2.15, 0.11, 0.13)], 9, 1)
    L.tuyau([(-1.2, 0.72, 2.15, 0.09, 0.09), (-1.24, 0.68, 2.36, 0.16, 0.15), (-1.27, 0.66, 2.56, 0.03, 0.03)], 8, 1)
    L.tuyau([(-1.2, 1.0, 1.95, 0.09, 0.09), (-1.45, 1.25, 1.5, 0.07, 0.07), (-1.5, 1.3, 1.0, 0.06, 0.06)], 7, 1)
    L.tuyau([(-1.1, 0.5, 1.95, 0.09, 0.09), (-0.8, 0.4, 2.3, 0.07, 0.07), (-0.62, 0.3, 2.7, 0.05, 0.05)], 7, 1)
    L.tuyau([(-0.25, 0.95, 0.9, 0.13, 0.13), (0.25, 1.15, 1.0, 0.11, 0.11), (0.6, 1.25, 0.55, 0.08, 0.08)], 7, 1)
    # le canon démonté, en arrière à droite : le tube pointé vers le ciel, une roue debout
    L.tuyau([(-0.75, -0.7, 1.15, 0.2, 0.2), (-1.3, -1.0, 1.65, 0.15, 0.15), (-1.6, -1.16, 1.93, 0.12, 0.12), (-1.63, -1.18, 1.96, 0.02, 0.02)], 9, 1)
    L.tuyau([(-1.02, -0.3, 1.35, 0.03, 0.03), (-1.05, -0.3, 1.35, 0.66, 0.66), (-1.19, -0.3, 1.35, 0.66, 0.66), (-1.22, -0.3, 1.35, 0.03, 0.03)], 14, 1)
    L.tuyau([(-0.92, -0.3, 1.35, 0.02, 0.02), (-0.96, -0.3, 1.35, 0.15, 0.15), (-1.3, -0.3, 1.35, 0.15, 0.15), (-1.34, -0.3, 1.35, 0.02, 0.02)], 8, 1)
    pos, nor, col, idx = L.rendre(BRONZE, 1.0)
    m = OE.Metal(); m.a['position'] = [v for v in pos]; m.a['normal'] = list(nor); m.idx = list(idx); m.a['color'] = c = []
    for i in range(0, len(col), 3):                                               # patine : vert-de-gris clair sur ce qui regarde le ciel, bronze noir dessous
        k = max(0.0, nor[i + 1]); c += [col[i] * (0.8 + 0.5 * k) + 0.035 * k, col[i + 1] * (0.8 + 0.65 * k) + 0.075 * k, col[i + 2] * (0.8 + 0.6 * k) + 0.06 * k, 0.1]
    p = m.a['position']
    for i in range(0, len(p), 3): p[i + 1] += HAUT - PIVOT
    return m


def monument(E, q):
    x, y, cap = q['x'], q['y'], q['cap']; F = E._place(q)
    # emmarchement et socle à huit pans, puis le fût rond : tore, tambour nu, bas-relief, frise à médaillons, corniche
    for n, r0, r1, z0, z1, c in ((8, 4.1, 4.1, 0.0, 0.2, SOMBRE), (8, 3.7, 3.7, 0.2, 0.42, SOMBRE), (8, 3.2, 3.2, 0.42, 0.62, PIERRE), (8, 3.0, 3.0, 0.62, 1.4, PIERRE), (8, 3.1, 3.1, 1.4, 1.62, CLAIR),
                                (16, 2.75, 2.55, 1.62, 1.95, CLAIR), (16, 2.4, 2.1, 1.95, 2.3, PIERRE), (16, 1.95, 1.95, 2.3, 4.0, PIERRE), (16, 2.03, 2.03, 4.0, 4.1, CLAIR), (16, 1.97, 1.97, 4.1, 5.85, CREUX),
                                (16, 2.06, 2.06, 5.85, 6.0, CLAIR), (16, 1.93, 1.93, 6.0, 6.8, PIERRE), (16, 2.0, 2.2, 6.8, 7.0, CLAIR), (16, 2.25, 2.45, 7.0, 7.3, CLAIR), (16, 2.45, 2.45, 7.3, 7.42, PIERRE), (16, 2.2, 2.2, 7.42, HAUT, PIERRE)):
        F.prisme(0.0, 0.0, r0, r1, z0, z1, n, c, True, math.pi / 8 if n == 8 else 0.0)
    # le bas-relief de pierre : des silhouettes en saillie, de tailles mêlées
    for k in range(30):
        a = k * math.tau / 30; h = 0.95 + 0.6 * ((k * 7) % 5) / 4
        F.prisme(1.97 * math.cos(a), 1.97 * math.sin(a), 0.15, 0.1, 4.12, 4.12 + h, 5, CLAIR, True)
        F.prisme(1.99 * math.cos(a + 0.04), 1.99 * math.sin(a + 0.04), 0.1, 0.08, 4.12 + h, 4.36 + h, 5, PIERRE, True)
    # les médaillons de la frise haute
    for k in range(10):
        a = k * math.tau / 10
        F.prisme(1.92 * math.cos(a), 1.92 * math.sin(a), 0.22, 0.22, 6.15, 6.65, 6, CLAIR, True)
    F.solide(0.0, 0.0, 3.1, 3.1, 'zone-pavillon', HAUT + GROUPE)
    E.modeles.append(('moncey', _groupe(), [x, PIVOT, -y, math.radians(cap), 1.0], PORTEE))
    E.prendre(x, y, 4.8); E.ombre(x, y, 2.6, 2.6, 11.0, 0.7)
