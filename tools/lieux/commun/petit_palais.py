"""Petit Palais, côté avenue, d'après photos : grand arc à trois ressauts sur sa grille dorée, perron en éventail, colonnades à pots à feu, pavillons à comble
bombé, dôme et lanterne. Repère de façade de `palais.py`. Cotes mesurées : docs/details-champs.md. `R.fin`, s'il existe, reçoit les détails qu'on ne lit que de près."""
import math

import palais as PA

PIERRE, CLAIRE, SOCLE, OMBRE = (208, 201, 184), (224, 218, 202), (190, 183, 166), (166, 157, 138)            # pierre un peu grise
VITRE, ARDOISE, OR, FONTE = (50, 58, 64), (98, 104, 112), (206, 162, 66), (44, 46, 44)
GRIS = (PIERRE, CLAIRE, SOCLE, OMBRE)


def mur(R, x0, x1, z0, z1, y=0.0, baies=(), prof=0.6, c=PIERRE, nb=8, croisee=True): PA.mur(R, x0, x1, z0, z1, y, baies, prof, c, VITRE, croisee, nb, FONTE, 1.5)


def cotes(R, x0, x1, y0, y1, z0, z1, c=PIERRE): PA.cotes(R, x0, x1, y0, y1, z0, z1, c)


def dome(R, x, y, r, z0, h, c, n, m, cotes_, cran): PA.dome(R, x, y, r, z0, h, c, n, m, cotes_, cran)


def fin(R):
    """Où vont les détails qu'on ne voit pas de loin (chapiteaux, joints, denticules) : `R.fin`, un second relief à portée, s'il y en a un."""
    return getattr(R, 'fin', None) or R


def refends(R, x0, x1, y, z0, z1, c=SOCLE, pas=1.1):
    """Mur à refends : un nu, et le joint creux de chaque assise."""
    n = max(1, round((z1 - z0) / pas)); h = (z1 - z0) / n; R.plan([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], c, (0, 1, 0)); F = fin(R)
    for i in range(1, n): z = z0 + i * h; F.plan([(x0, y + 0.03, z - 0.05), (x1, y + 0.03, z - 0.05), (x1, y + 0.03, z + 0.05), (x0, y + 0.03, z + 0.05)], c, (0, 1, 0), 0.6)


def colonne(R, x, y, z0, z1, r=0.5, n=8, c=CLAIRE, de=0.0):
    """Dé (haut de `de`), base, fût un peu galbé, chapiteau ionique (volutes, tailloir)."""
    F = fin(R); q = [2 * math.pi * (i + 0.5) / n for i in range(-1, n)]
    for a, b in zip(q, q[1:]):                                                   # le dos, contre le mur, n'est pas dessiné
        if math.sin((a + b) / 2) > -0.5: R.plan([(x + r * math.cos(a), y + r * math.sin(a), z0), (x + r * math.cos(b), y + r * math.sin(b), z0), (x + r * 0.84 * math.cos(b), y + r * 0.84 * math.sin(b), z1), (x + r * 0.84 * math.cos(a), y + r * 0.84 * math.sin(a), z1)], c, (math.cos((a + b) / 2), math.sin((a + b) / 2), 0))
    if de: F.bloc(x - r * 1.5, y - r * 1.5, x + r * 1.5, y + r * 1.5, z0, z0 + de, c, 'noe'); z0 += de
    F.bloc(x - r * 1.22, y - r * 1.22, x + r * 1.22, y + r * 1.22, z0, z0 + r * 0.5, c, 'n', 0.94); F.bloc(x - r * 1.45, y - r * 0.9, x + r * 1.45, y + r * 1.05, z1 - r * 1.5, z1 - r * 0.45, c, 'n', 0.86); F.bloc(x - r * 1.3, y - r * 1.2, x + r * 1.3, y + r * 1.3, z1 - r * 0.45, z1, c, 'bn')


def entablement(R, x0, x1, y0, y1, z, h=2.2, saillie=0.7, c=PIERRE, clair=CLAIRE, ombre=OMBRE, dents=0.0, f='noe'):
    """Architrave, frise et corniche débordante sur ses denticules, jusqu'à z + h."""
    R.bloc(x0, y0, x1, y1, z, z + h * 0.62, c, 'b' + f); R.bloc(x0 - 0.12, y0, x1 + 0.12, y1 + 0.12, z + h * 0.28, z + h * 0.34, clair, 'n')
    R.bloc(x0 - saillie * 0.4, y0, x1 + saillie * 0.4, y1 + saillie * 0.4, z + h * 0.62, z + h * 0.8, ombre, f)
    if dents:
        n = int((x1 - x0) / dents)
        for i in range(n): u = x0 + (i + 0.5) * (x1 - x0) / n; fin(R).bloc(u - dents * 0.24, y1, u + dents * 0.24, y1 + saillie * 0.8, z + h * 0.64, z + h * 0.8, clair, 'n')
    R.bloc(x0 - saillie, y0, x1 + saillie, y1 + saillie, z + h * 0.8, z + h, clair, 'hb' + f)


def balustrade(R, x0, x1, y, z, h=1.5, n=1, c=CLAIRE, vides=5):
    """Balustrade de couronnement : lisses, balustres sur un fond d'ombre, dés à intervalles."""
    R.bloc(x0, y - 0.3, x1, y, z, z + h * 0.2, c, 'hn'); R.bloc(x0, y - 0.35, x1, y + 0.06, z + h * 0.8, z + h, c, 'hbn'); R.plan([(x0, y - 0.32, z), (x1, y - 0.32, z), (x1, y - 0.32, z + h * 0.8), (x0, y - 0.32, z + h * 0.8)], c, (0, 1, 0), 0.42); l = (x1 - x0) / n
    for i in range(n + 1): u = x0 + i * l; R.bloc(u - 0.45, y - 0.45, u + 0.45, y + 0.12, z, z + h + 0.1, c, 'noe')
    for i in range(n):
        for k in range(vides): u = x0 + i * l + 0.45 + (k + 0.5) * (l - 0.9) / vides; fin(R).bloc(u - 0.13, y - 0.2, u + 0.13, y - 0.1, z + h * 0.2, z + h * 0.8, c, 'n', 0.92)


def pot(R, x, y, z, k=1.0, c=PIERRE):
    """Pot à feu de couronnement : pied évasé, panse, flamme."""
    for r0, r1, a, b in ((0.22, 0.6, 0, 1.0), (0.6, 0.0, 1.0, 2.1)): R.prisme(x, y, r0 * k, r1 * k, z + a * k, z + b * k, 4, c, rot=0.3)


def os(R, a, b, ra, rb, c, n=4, k=1.0, bout=False):
    """Fuseau à `n` pans du point `a` au point `b` : la brique de toutes les figures."""
    d = [q - p for p, q in zip(a, b)]; L = math.sqrt(sum(v * v for v in d)) or 1; d = [v / L for v in d]; h = (0, 0, 1) if abs(d[2]) < 0.8 else (0, 1, 0)
    u = (d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]); l = math.sqrt(sum(v * v for v in u)); u = [v / l for v in u]; w = (d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0])
    P = lambda o, r, i: tuple(o[j] + r * (math.cos(2 * math.pi * (i + 0.5) / n) * u[j] + math.sin(2 * math.pi * (i + 0.5) / n) * w[j]) for j in range(3))
    for i in range(n):
        q = [P(a, ra, i), P(a, ra, i + 1), P(b, rb, i + 1), P(b, rb, i)] if rb > 1e-3 else [P(a, ra, i), P(a, ra, i + 1), b]; m = [sum(p[j] for p in q) / len(q) - (a[j] + b[j]) / 2 for j in range(3)]; R.plan(q, c, tuple(m), k)
    if bout: R.plan([P(b, rb, i) for i in range(n)], c, tuple(d), k)


def figure(R, x, y, z, h, c, pose='debout', s=1, bras=True):
    """Figure drapée de `h` m, sans visage : robe évasée, buste, tête, un bras levé ; `assise` ou `ailee` au besoin. `s` : côté du geste."""
    b = 0.34 if pose == 'assise' else 0.56; T = lambda u, v, w: (x + s * u * h, y + v * h, z + w * h); H = b + 0.3
    if pose == 'assise': os(R, T(0, -0.05, 0), T(0, -0.02, 0.34), 0.24 * h, 0.2 * h, c, 4); os(R, T(0, 0, 0.3), T(0.06, 0.24, 0.27), 0.15 * h, 0.1 * h, c, 4); os(R, T(0.06, 0.24, 0.3), T(0.07, 0.27, 0.0), 0.1 * h, 0.13 * h, c, 4, 0.94)
    else: os(R, T(0, 0, 0), T(0.03, 0, b), 0.24 * h, 0.12 * h, c, 4); os(R, T(-0.09, 0.05, 0), T(-0.02, 0.04, b * 0.9), 0.1 * h, 0.05 * h, c, 4, 0.9)
    os(R, T(0.03, 0, b - 0.02), T(0, 0, H), 0.12 * h, 0.145 * h, c, 4); os(R, T(0, 0.01, H + 0.03), T(0.01, 0.02, H + 0.15), 0.072 * h, 0.066 * h, c, 5, 1.04, True)
    if bras: os(R, T(0.11, 0, H - 0.02), T(0.24, 0.05, H + 0.12), 0.045 * h, 0.035 * h, c, 3); os(R, T(0.24, 0.05, H + 0.12), T(0.2, 0.06, H + 0.3), 0.035 * h, 0.025 * h, c, 3)
    os(R, T(-0.11, 0, H - 0.02), T(-0.2, 0.08, b), 0.05 * h, 0.035 * h, c, 3)
    if pose == 'ailee':
        for q in (-1, 1): R.plan([T(0.05 * q, -0.06, H - 0.12), T(0.2 * q, -0.12, H - 0.18), T(0.42 * q, -0.2, H + 0.18), T(0.3 * q, -0.16, H + 0.3), T(0.08 * q, -0.08, H + 0.02)], c, (0, 1, 0), 0.95); R.plan([T(0.05 * q, -0.07, H - 0.12), T(0.2 * q, -0.13, H - 0.18), T(0.42 * q, -0.21, H + 0.18), T(0.3 * q, -0.17, H + 0.3), T(0.08 * q, -0.09, H + 0.02)], c, (0, -1, 0), 0.8)


def groupe(R, x, y, z, h, c, s=1, tete='debout'):
    """Groupe sculpté : rocher, une grande figure, deux assises à ses pieds. `h` : hauteur totale."""
    R.prisme(x, y, h * 0.36, h * 0.24, z, z + h * 0.2, 7, c, True, 0.3); figure(R, x + s * 0.02 * h, y - 0.05 * h, z + h * 0.17, h * 0.72, c, tete, s)
    figure(R, x - s * 0.21 * h, y + 0.13 * h, z + h * 0.1, h * 0.62, c, 'assise', -s, False); figure(R, x + s * 0.22 * h, y + 0.1 * h, z + h * 0.06, h * 0.55, c, 'assise', s, False)


def anneau(R, m, y, z, r0, r1, c, n=14, fond=None, b0=None, b1=None):
    """Demi-anneau vertical au nu `y` (rayons `r0` < `r1`, ou ellipse par `b0`, `b1`), avec son intrados jusqu'à `fond`."""
    b0, b1 = b0 or r0, b1 or r1; P = lambda r, b, i, v: (m - r * math.cos(math.pi * i / n), v, z + b * math.sin(math.pi * i / n))
    for i in range(n):
        R.plan([P(r0, b0, i, y), P(r0, b0, i + 1, y), P(r1, b1, i + 1, y), P(r1, b1, i, y)], c, (0, 1, 0)); t = math.pi * (i + 0.5) / n
        if fond is not None: R.plan([P(r0, b0, i, y), P(r0, b0, i + 1, y), P(r0, b0, i + 1, fond), P(r0, b0, i, fond)], c, (math.cos(t), 0, -math.sin(t)), 0.86)


def voute(R, m, z, r, b, y0, y1, c, n=14, k=1.0):
    """Extrados : le dessus d'une voûte de `y0` à `y1`."""
    P = lambda i, v: (m - r * math.cos(math.pi * i / n), v, z + b * math.sin(math.pi * i / n))
    for i in range(n): t = math.pi * (i + 0.5) / n; R.plan([P(i, y0), P(i + 1, y0), P(i + 1, y1), P(i, y1)], c, (-math.cos(t), 0, math.sin(t)), k)


def comble(R, x0, x1, y0, y1, z, h, c, retrait, m=4):
    """Comble bombé à quatre pans, coupé d'une terrasse étroite : rendu par `m` rangs."""
    def rang(j): t = math.pi / 2 * j / m; e = retrait * (1 - math.cos(t)); return x0 + e, x1 - e, y0 + e * 1.35, y1 - e * 1.35, z + h * math.sin(t)
    for j in range(m):
        a, b = rang(j), rang(j + 1); k = 0.92 + 0.05 * j
        R.plan([(a[0], a[3], a[4]), (a[1], a[3], a[4]), (b[1], b[3], b[4]), (b[0], b[3], b[4])], c, (0, 1, 0.3), k); R.plan([(a[0], a[2], a[4]), (a[1], a[2], a[4]), (b[1], b[2], b[4]), (b[0], b[2], b[4])], c, (0, -1, 0.3), k)
        for i, s in ((0, -1), (1, 1)): R.plan([(a[i], a[2], a[4]), (a[i], a[3], a[4]), (b[i], b[3], b[4]), (b[i], b[2], b[4])], c, (s, 0, 0.3), k)
    a = rang(m); R.bloc(a[0] - 0.2, a[2] - 0.2, a[1] + 0.2, a[3] + 0.2, a[4] - 0.1, a[4] + 0.45, FONTE, 'hsnoe', 1.5); return a


def epi(R, x, y, z, h, c=FONTE):
    """Épi de faîtage."""
    R.prisme(x, y, 0.5, 0.16, z, z + h * 0.3, 4, c); R.prisme(x, y, 0.42, 0.42, z + h * 0.32, z + h * 0.42, 4, c); R.prisme(x, y, 0.14, 0.0, z + h * 0.42, z + h, 4, c)


def perron_rond(R, m, y0, y1, l0, l1, h, nb=10, n=4):
    """Perron en éventail : marches bombées de plus en plus larges, du palier (z = h, y0) au sol (y1)."""
    def bord(i):
        t = i / nb; l = l0 + (l1 - l0) * t; y = y0 + (y1 - y0) * t; f = 0.16 * l * (0.35 + 0.65 * t); return [(m - l + 2 * l * k / n, y - f * (2 * k / n - 1) ** 2 * 1.6) for k in range(n + 1)]
    for i in range(nb):
        a, b, z = bord(i), bord(i + 1), h * (nb - i) / nb; zb = h * (nb - i - 1) / nb; c = CLAIRE if i % 2 else PIERRE
        for k in range(n): R.plan([(*a[k], z), (*a[k + 1], z), (*b[k + 1], z), (*b[k], z)], c, (0, 0, 1)); R.plan([(*b[k], zb), (*b[k + 1], zb), (*b[k + 1], z), (*b[k], z)], c, (0, 1, 0), 0.82)
        for q, s in ((0, -1), (n, 1)): R.plan([(*a[q], 0), (*b[q], 0), (*b[q], z), (*a[q], z)], c, (s, 0, 0), 0.9)


def aile(R, X, x0, x1, y, zs, zc, zt, h, solide, C, r=0.5, retrait=2.3, pots=(), k=0.62, dents=0.0, bannieres=()):
    """Aile à colonnade, colonnes aux abscisses `X` au nu `y` : soubassement à refends percé de jours carrés, hautes baies au fond de la galerie,
    entablement jusqu'à `zt`, balustrade de `h`."""
    F = fin(R); c, clair, pied, ombre = C; y1 = y + 0.9; f = y - retrait; T = [(a + b) / 2 for a, b in zip(X, X[1:])]; l = X[1] - X[0]
    refends(R, x0, x1, y1, 0, zs - 0.5, pied); R.bloc(x0, f, x1, y1 + 0.18, zs - 0.5, zs, clair, 'hbn')
    for u in T: R.plan([(u - 0.6, y1 + 0.06, zs * 0.3), (u + 0.6, y1 + 0.06, zs * 0.3), (u + 0.6, y1 + 0.06, zs * 0.3 + 1.2), (u - 0.6, y1 + 0.06, zs * 0.3 + 1.2)], VITRE, (0, 1, 0)); F.bloc(u - 0.32, y1, u + 0.32, y1 + 0.16, zs * 0.3 + 1.2, zs * 0.3 + 1.75, clair, 'nb')
    H = zc - zs; mur(R, x0, x1, zs, zc, f, [(u, l * k, zs + 0.25, zs + H * 0.76, False) for u in T], 0.35, c, nb=4, croisee=True)
    for i, u in enumerate(T):
        F.bloc(u - l / 2 + 0.2, f, u + l / 2 - 0.2, f + 0.16, zs + H * 0.8, zs + H * 0.83, clair, 'bn'); F.plan([(u - 0.9, f + 0.05, zs + H * 0.86), (u + 0.9, f + 0.05, zs + H * 0.86), (u + 0.5, f + 0.05, zs + H * 0.96), (u - 0.5, f + 0.05, zs + H * 0.96)], ombre, (0, 1, 0))
        R.bloc(u - l / 2 + r * 1.5, y1 - 0.2, u + l / 2 - r * 1.5, y1 - 0.12, zs + 0.05, zs + 0.85, FONTE, 'n')
        if i in bannieres: R.plan([(u - l * 0.32, y - 0.1, zs + 0.9), (u + l * 0.32, y - 0.1, zs + 0.9), (u + l * 0.32, y - 0.1, zc - 0.7), (u - l * 0.32, y - 0.1, zc - 0.7)], bannieres[i], (0, 1, 0))
    for u in X: colonne(R, u, y, zs, zc, r, 7, clair, 0.8)
    entablement(R, x0, x1, f, y + 0.55, zc, zt - zc, 0.6, c, clair, ombre, dents, 'n'); balustrade(R, x0, x1, y + 0.7, zt, h, len(X) + 1, clair, 3)
    for u in pots: pot(R, X[u], y + 0.5, zt + h + 0.1, 1.15, c)
    solide((x0 + x1) / 2, (y1 + f) / 2, (x1 - x0) / 2, (y1 - f) / 2, 'zone-pavillon', zt)


def petit(R, solide, L=120.6):
    """Petit Palais : grande arche ronde entre deux massifs à colonnes, porte dorée en haut d'un perron en éventail, dôme d'ardoise à lanterne
    derrière elle ; deux ailes de dix colonnes ; deux pavillons à fronton sous un comble bombé."""
    m, zs, zc, zt = L / 2, 4.4, 13.5, 15.8
    for s in (-1, 1):
        U = lambda u: m + s * (u - m); X = sorted(U(14.6 + 3.52 * i) for i in range(10)); aile(R, X, min(U(12.7), U(48.6)), max(U(12.7), U(48.6)), -3.5, zs, zc, zt, 1.5, solide, GRIS, 0.5, 1.9, pots=range(10), k=0.6, bannieres={(8 if s < 0 else 0): (46, 96, 104), (7 if s < 0 else 1): (150, 148, 142)})
        # pavillon : soubassement, baie cintrée entre deux paires de colonnes, fronton, comble
        a, b = min(U(0), U(11)), max(U(0), U(11)); c = (a + b) / 2; refends(R, a, b, 0.0, 0, zs - 0.4); R.bloc(a - 0.15, -1, b + 0.15, 0.25, zs - 0.4, zs, CLAIRE, 'hbnoe'); cotes(R, a, b, -6, 0, 0, zt)
        mur(R, a, b, zs, zc, -0.9, [(c, 3.1, zs + 0.6, 10.9, True)], 0.5, nb=8); anneau(R, c, -0.75, 10.9, 1.55, 2.0, CLAIRE, 8); R.bloc(c - 0.35, -0.9, c + 0.35, -0.3, 12.3, 13.5, CLAIRE, 'nboe')
        for q in (-4.4, -2.75, 2.75, 4.4): colonne(R, c + q, -0.45, zs, zc, 0.44, 8, CLAIRE, 0.7)
        entablement(R, a, b, -6, 0.0, zc, zt - zc, 0.7, dents=1.7); e = 0.65
        for q in (-1, 1): R.plan([(c + q * 6.1, e, zt), (c, e, 18.5), (c, e, 17.9), (c + q * 4.4, e, zt)], CLAIRE, (0, 1, 0)); R.plan([(c + q * 6.1, e, zt), (c, e, 18.5), (c, -2.4, 18.5), (c + q * 6.1, -2.4, zt)], CLAIRE, (q * 0.4, 0, 1)); R.plan([(c + q * 4.4, e, zt), (c, e, 17.9), (c, 0.0, 17.9), (c + q * 4.4, 0.0, zt)], OMBRE, (0, 0, -1))
        R.plan([(c - 4.4, 0.05, zt), (c + 4.4, 0.05, zt), (c, 0.05, 17.9)], PIERRE, (0, 1, 0), 0.9); R.prisme(c, 0.1, 0.75, 0.75, zt - 1.3, zt - 0.1, 6, CLAIRE)
        r0, r1 = min(U(11), U(12.7)), max(U(11), U(12.7)); refends(R, r0, r1, -0.9, 0, zc, PIERRE); cotes(R, r0, r1, -6, -0.9, 0, zt); entablement(R, r0, r1, -6, -0.9, zc, zt - zc, 0.6); balustrade(R, r0, r1, -0.9, zt, 1.5, 1, vides=2)
        for u in (0.7, 10.6, 12.4): pot(R, U(u), -1.4, zt + (1.6 if u > 1 else 0.4), 1.15)
        f = comble(R, min(U(0.7), U(12.3)), max(U(0.7), U(12.3)), -21.0, -2.2, zt + 0.2, 11.2, ARDOISE, 4.0); R.bloc(a, -21, b, -2.2, zt - 1.6, zt + 0.25, PIERRE, 'hsoe')
        epi(R, (f[0] + f[1]) / 2, -6.6, f[4] + 0.4, 3.0)
        R.prisme(c, -3.2, 0.95, 0.95, zt + 3.2, zt + 5.0, 8, FONTE, True); solide(c, -2.6, 5.5, 2.6, 'zone-pavillon', zt); solide((r0 + r1) / 2, -2.9, 0.85, 2.0, 'zone-pavillon', zt)
    # porche : deux massifs, l'arche à trois ressauts, le tympan sculpté, la porte dorée
    Z, zi = 16.4, 13.2
    for s in (-1, 1):
        X = lambda u, v: (min(m + s * u, m + s * v), max(m + s * u, m + s * v)); a, b = X(7.1, 11.1); refends(R, a, b, 3.6, 0, zs, SOCLE); cotes(R, a, b, -4, 3.6, 0, zs, SOCLE); q0, q1 = X(11.1, 11.8); refends(R, q0, q1, -0.9, 0, Z, PIERRE); cotes(R, q0, q1, -6, -0.9, 0, Z); solide((q0 + q1) / 2, -2.7, 0.45, 1.8, 'zone-pavillon', Z); R.bloc(a - 0.1, 1, b + 0.1, 3.75, zs - 0.35, zs, CLAIRE, 'hbnoe')
        mur(R, a, b, zs, Z, 2.0); cotes(R, a, b, -5, 2.0, zs, Z)
        for u in (10.2, 7.95): colonne(R, m + s * u, 2.9, zs, zi + 0.8, 0.56, 10, CLAIRE, 0.7)
        R.plan([(m + s * 9.08 - 0.3, 2.06, zs + 1), (m + s * 9.08 + 0.3, 2.06, zs + 1), (m + s * 9.08 + 0.3, 2.06, zi), (m + s * 9.08 - 0.3, 2.06, zi)], OMBRE, (0, 1, 0)); entablement(R, a, b, 1.0, 3.6, zi + 0.8, Z - zi - 0.8, 0.55, dents=1.2)
        a, b = X(5.5, 7.1); R.bloc(a, -0.5, b, 1.6, 0, zs, SOCLE, 'hnoe'); mur(R, a, b, zs, Z, 0.6); cotes(R, a, b, -0.6, 0.6, zs, Z); colonne(R, m + s * 6.3, 1.1, zs, zi + 0.8, 0.5, 8, CLAIRE, 0.7); entablement(R, a, b, 0.2, 1.7, zi + 0.8, Z - zi - 0.8, 0.3)
        groupe(R, m + s * 9.9, 2.0, Z, 6.4, CLAIRE, s, 'ailee'); q = m + s * 9.7; R.bloc(q - 1.5, 5.2, q + 1.5, 8.4, 0, 0.9, SOCLE, 'hsnoe'); R.bloc(q - 1.2, 5.5, q + 1.2, 8.1, 0.9, 2.2, CLAIRE, 'hsnoe'); groupe(fin(R), q, 6.8, 2.2, 3.6, CLAIRE, -s, 'assise'); solide(q, 6.8, 1.5, 1.6, 'zone-pavillon', 2.2)
        solide(m + s * 9.1, -0.4, 2.0, 4.1, 'zone-pavillon', Z)
    anneau(R, m, 3.0, Z, 8.5, 9.2, CLAIRE, 12, 2.4); anneau(R, m, 2.4, Z, 7.1, 8.5, PIERRE, 13, 0.8); anneau(R, m, 0.8, Z, 5.5, 7.1, CLAIRE, 13, -0.6); voute(R, m, Z, 9.2, 9.2, 3.0, -9.0, ARDOISE, 13, 1.15); anneau(R, m, 3.12, Z, 8.85, 9.35, OMBRE, 13)
    # mur du fond et son tympan
    y, n, r = -0.6, 10, 2.95; P = lambda a, b, i, v=y: (m - a * math.cos(math.pi * i / n), v, b + a * math.sin(math.pi * i / n))
    for s in (-1, 1): R.plan([(m + s * r, y, zs), (m + s * 5.5, y, zs), (m + s * 5.5, y, Z), (m + s * r, y, Z)], PIERRE, (0, 1, 0), 0.97)
    for i in range(n): R.plan([P(r, zi, i), P(r, zi, i + 1), P(5.5, Z, i + 1), P(5.5, Z, i)], PIERRE, (0, 1, 0), 0.93)
    anneau(R, m, y + 0.2, zi, r, 3.5, CLAIRE, n, y - 1.2)
    for s in (-1, 1): R.bloc(m + s * 3.22 - 0.28, y, m + s * 3.22 + 0.28, y + 0.2, zs, zi, CLAIRE, 'noe'); R.plan([(m + s * r, y, zs), (m + s * r, y - 1.2, zs), (m + s * r, y - 1.2, zi), (m + s * r, y, zi)], OMBRE, (-s, 0, 0))
    figure(fin(R), m, y + 0.45, 16.6, 4.2, CLAIRE, 'assise', 1); figure(fin(R), m - 2.0, y + 0.4, 16.2, 3.4, CLAIRE, 'assise', -1, False); figure(fin(R), m + 2.0, y + 0.4, 16.2, 3.4, CLAIRE, 'assise', 1, False)
    g = y - 1.2; R.plan([(m - r, g, zs), (m + r, g, zs), *[P(r, zi, i, g) for i in range(n, -1, -1)]][:4], VITRE, (0, 1, 0)); R.plan([(m - r, g, zs), (m + r, g, zs), (m + r, g, zi), (m - r, g, zi)], VITRE, (0, 1, 0))
    for i in range(n): R.plan([(m, g, zi), P(r, zi, i, g), P(r, zi, i + 1, g)], VITRE, (0, 1, 0), 1.5)
    porte_doree(R, m, g + 0.12, zs - 0.6, r)
    for s in (-1, 1): R.bloc(*sorted((m + s * (r - 0.02), m + s * 5.6))[:1], g, max(m + s * (r - 0.02), m + s * 5.6), y + 0.04, zs - 0.62, zs + 0.02, CLAIRE, 'hnoe')
    R.plan([(m - r, g, zs - 0.6), (m + r, g, zs - 0.6), (m + r, g, zs), (m - r, g, zs)], VITRE, (0, 1, 0))
    R.bloc(m - 5.6, -2.4, m + 5.6, 1.6, 0, zs - 0.6, SOCLE, 'hn'); perron_rond(R, m, 1.6, 9.9, 5.4, 8.0, zs - 0.6); solide(m, -1.6, 7.1, 2.8, 'zone-pavillon', Z); solide(m, 4.4, 7.4, 3.4, 'zone-pavillon', 1.0); solide(m, 8.5, 4.6, 0.8, 'zone-pavillon', 0.8)
    # dôme : tambour de pierre, ardoise à côtes et lucarnes rondes, lanterne ajourée
    v = -12.5; R.prisme(m, v, 10.6, 10.6, 13.0, 20.6, 20, PIERRE); R.prisme(m, v, 11.0, 11.0, 20.0, 20.8, 20, CLAIRE, True); dome(R, m, v, 10.3, 20.8, 14.4, ARDOISE, 16, 4, FONTE, 0.08)
    for i in range(5): t = 2 * math.pi * (i + 0.5) / 10; q = (m + 9.3 * math.cos(t), v + 9.3 * math.sin(t), 27.8); os(R, q, (q[0] + 0.9 * math.cos(t), q[1] + 0.9 * math.sin(t), 28.0), 0.75, 0.65, ARDOISE, 6, 1.35, True)
    R.prisme(m, v, 3.0, 2.8, 34.7, 35.5, 10, FONTE, True); R.prisme(m, v, 1.1, 1.1, 35.5, 38.6, 6, VITRE)
    for i in range(6): t = 2 * math.pi * i / 6; q = (m + 2.0 * math.cos(t), v + 2.0 * math.sin(t)); os(R, (*q, 35.5), (*q, 38.6), 0.26, 0.22, FONTE, 3, 1.6)
    R.prisme(m, v, 2.7, 2.5, 38.5, 39.0, 10, FONTE, True); R.prisme(m, v, 2.0, 0.7, 39.0, 40.6, 8, ARDOISE); epi(R, m, v, 40.6, 3.4); return 9.9


def porte_doree(R, m, y, z, r, k=1.18):
    """Grille dorée : deux vantaux à barreaux et rinceaux, montants, couronnement cintré, tiges qui montent dans l'arc."""
    n = (0, 1, 0); B = lambda a, b, u, v, t=1.0, e=0.0: R.plan([(m + a, y + e, u), (m + b, y + e, u), (m + b, y + e, v), (m + a, y + e, v)], OR, n, t)
    for s in (-1, 1):
        q = lambda a, b: sorted((s * a, s * b)); B(*q(2.45, 2.75), z, z + k * 7.2); B(*q(1.75, 2.0), z, z + k * 6.4, 1.1, 0.05); B(*q(0.0, 0.13), z, z + k * 6.2, 1.15, 0.05); B(*q(2.0, 2.45), z, z + k * 1.4, 0.7); B(*q(0.13, 1.75), z, z + k * 1.3, 0.75); B(*q(1.95, 2.05), z + k * 7.0, z + 11.6, 0.9)
        for u in (0.5, 0.9, 1.3): B(*q(u, u + 0.09), z + k * 1.3, z + k * 6.3 - u * 0.6, 0.95)
        for i in range(3): h = z + k * (2.0 + 1.6 * i); p = m + s * 0.92; R.plan([(p - 0.62, y + 0.03, h), (p, y + 0.03, h - 0.3), (p + 0.62, y + 0.03, h), (p, y + 0.03, h + 0.3)], OR, n, 0.85); p = m + s * 2.22; R.plan([(p - 0.22, y + 0.03, h), (p, y + 0.03, h - 0.6), (p + 0.22, y + 0.03, h), (p, y + 0.03, h + 0.6)], OR, n, 0.9)
        R.plan([(m + s * 2.75, y, z + k * 7.2), (m + s * 1.9, y, z + k * 7.6), (m + s * 0.8, y, z + k * 8.3), (m, y, z + k * 8.5), (m, y, z + k * 7.2)], OR, n, 0.92); R.prisme(m + s * 2.6, y + 0.1, 0.2, 0.0, z + k * 7.2, z + k * 8.6, 4, OR)
    anneau(R, m, y + 0.08, z + k * 6.1, 1.6, 2.0, OR, 8); R.prisme(m, y + 0.1, 0.55, 0.3, z + k * 8.4, z + k * 9.3, 6, OR)
