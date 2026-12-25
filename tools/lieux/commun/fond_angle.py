"""Fond de rue (T382) : une tour d'angle ronde en pierre à dôme et un bout de façade de grand magasin, en silhouette. Ni nom ni
enseigne. Fiche : `style.fond` = { x, y (axe de la tour), cap (degrés, sens de la façade qui file vers l'est), ailes: [[longueur est,
longueur ouest]], haut (pointe) }."""
import math

PIERRE, CLAIR, OMBRE = (206, 197, 178), (222, 214, 196), (158, 150, 134)
VITRE, AUVENT, METAL, TOIT = (92, 98, 102), (52, 58, 68), (112, 132, 148), (100, 112, 126)


def tour(F, x, y, haut):
    """Fût à deux rangs de baies, tambour à arcades, dôme, lanterne et flèche : `haut` à la pointe."""
    k = haut / 45.0; n, r = 16, 4.7
    F.prisme(x, y, r + 0.2, r + 0.2, 0, 5.2 * k, n, OMBRE)
    F.prisme(x, y, r, r, 5.2 * k, 27 * k, n, PIERRE)
    for z, d in ((5.2, 0.55), (14.0, 0.25), (26.4, 0.8), (32.6, 0.7)):
        F.prisme(x, y, r + d, r + d, z * k, (z + 0.6) * k, n, CLAIR, True)
    F.prisme(x, y, r - 0.3, r - 0.3, 27 * k, 33 * k, n, PIERRE)
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n; t = (-math.sin(a), math.cos(a))
        for z0, z1, w, rr in ((1.0, 4.4, 0.6, r + 0.22), (7.0, 12.6, 0.45, r), (16.0, 24.6, 0.45, r), (27.6, 31.0, 0.66, r - 0.3)):
            d = rr * math.cos(math.pi / n) + 0.04; cx, cy = x + d * math.cos(a), y + d * math.sin(a)
            p = lambda s, z: (cx + t[0] * s, cy + t[1] * s, z * k)
            F.plan([p(-w, z0), p(w, z0), p(w, z1), p(-w, z1)], VITRE, (math.cos(a), math.sin(a), 0))
            F.plan([p(-w, z1), p(w, z1), p(0, z1 + w)], VITRE, (math.cos(a), math.sin(a), 0))
    rayons = [(33.2, r + 0.1), (34.8, r + 0.35), (36.6, r + 0.1), (38.2, r - 0.8), (39.5, r - 2.1), (40.3, 1.3)]    # T384 : dôme plein, un peu renflé
    for (za, ra), (zb, rb) in zip(rayons, rayons[1:]):
        F.prisme(x, y, ra, rb, za * k, zb * k, n, METAL)
    F.prisme(x, y, 1.25, 1.25, 40.3 * k, 42.3 * k, 8, CLAIR, True)
    F.prisme(x, y, 1.5, 0.0, 42.3 * k, 43.7 * k, 8, METAL)
    F.prisme(x, y, 0.12, 0.0, 43.7 * k, haut, 4, TOIT)


def aile(F, x, y, cap, longueur, sens):
    """Façade qui part de la tour (`sens` 1 : vers l'est, -1 : vers l'ouest), vue du sud : socle, auvent, travées, corniches, toit."""
    a = math.radians(cap); t = (math.cos(a) * sens, math.sin(a) * sens); nor = (math.sin(a), -math.cos(a), 0)
    p = lambda s, d, z: (x + t[0] * s + nor[0] * d, y + t[1] * s + nor[1] * d, z)
    q = lambda s0, s1, d, z0, z1, c: F.plan([p(s0, d, z0), p(s1, d, z0), p(s1, d, z1), p(s0, d, z1)], c, nor)
    dessus = lambda d0, d1, z0, z1, c: F.plan([p(3, d0, z0), p(longueur, d0, z0), p(longueur, d1, z1), p(3, d1, z1)], c, (nor[0], nor[1], 3))
    q(3, longueur, 0, 0, 25.2, PIERRE)
    for z0, z1, d, c in ((5.0, 5.6, 0.4, CLAIR), (19.4, 19.9, 0.5, CLAIR), (24.6, 25.6, 0.7, CLAIR)):
        q(3, longueur, d, z0, z1, c); dessus(d, 0, z1, z1, CLAIR)
    dessus(1.8, 0.0, 4.5, 4.9, AUVENT); q(3, longueur, 1.8, 4.2, 4.5, AUVENT)
    nb = max(1, int((longueur - 3) / 5.2)); pas = (longueur - 3) / nb
    for i in range(nb):
        s = 3 + i * pas
        q(s + 0.55, s + pas - 0.55, 0.05, 0.4, 4.2, VITRE)
        for z0, z1 in ((6.2, 9.8), (10.6, 14.2), (15.0, 18.6), (20.4, 23.8)):
            q(s + 1.45, s + pas - 1.45, 0.05, z0, z1, VITRE)
        q(s - 0.35, s + 0.35, 0.3, 5.6, 19.4, CLAIR)
    dessus(0.0, -2.0, 25.6, 29.2, TOIT); dessus(-2.0, -6.0, 29.2, 31.0, TOIT)
    F.plan([p(longueur, 0, 0), p(longueur, -12, 0), p(longueur, -12, 25.2), p(longueur, 0, 25.2)], OMBRE, (t[0], t[1], 0))


def fond(F, f):
    x, y, cap = f['x'], f['y'], f['cap']
    tour(F, x, y, f.get('haut', 45.0))
    est, ouest = f.get('ailes', (60.0, 18.0))
    aile(F, x, y, cap, est, 1); aile(F, x, y, cap, ouest, -1)
