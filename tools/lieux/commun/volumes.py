"""Grands volumes d'un brouillon (T385) : un immeuble hors gabarit (grand magasin) extrudé de son emprise relevée, à gradins ou à comble
courbe, ses grandes baies en creux ; une passerelle ; une rue qui file au loin jusqu'à un pavillon à horloge. Volumes seulement : les
façades se dessinent plus tard. Ni nom ni enseigne. Champs : docs/lieux/fiche.md."""
import math

from repere import Repere, oreilles
from zones_tuileries_feuil import _simplifier

PIERRE, CLAIR, OMBRE, VITRE, METAL, MARBRE, FER = (206, 197, 178), (222, 214, 196), (158, 150, 134), (84, 88, 92), (118, 134, 146), (218, 215, 206), (46, 52, 60)
VERRE_CLAIR, ARDOISE = (104, 132, 136), (92, 98, 108)


def emprise(pts):
    """Enveloppe convexe des sommets, dans le sens direct, sans ses côtés de moins de 60 cm."""
    P = sorted(set(map(tuple, pts))); cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); r = []
    for L in (P, P[::-1]):
        h = []
        for q in L:
            while len(h) > 1 and cr(h[-2], h[-1], q) <= 0: h.pop()
            h.append(q)
        r += h[:-1]
    return contour(r)


def contour(c):
    """L'emprise telle quelle, sans ses détails de moins de 60 cm."""
    k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i])); return _simplifier(c[:k + 1], 0.6)[:-1] + _simplifier(c[k:] + c[:1], 0.6)[:-1]


def retrait(c, d):
    """Le contour reculé de `d` m (onglets)."""
    r = []
    for a, b, e in zip(c[-1:] + c[:-1], c, c[1:] + c[:1]):
        u, v = [((q[1] - p[1]) / math.dist(p, q), -(q[0] - p[0]) / math.dist(p, q)) for p, q in ((a, b), (b, e))]
        k = d / max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); r.append((b[0] - (u[0] + v[0]) * k, b[1] - (u[1] + v[1]) * k))
    return r


def _mur(F, a, b, z0, z1, c, baies=None):
    """Un mur, vu de dehors, avec ses rangs de baies (z0, z1) en creux : `baies` = dict(pas, larg, rangs, creux, c)."""
    L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); q = lambda s, d, z: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z)
    pan = lambda s0, s1, za, zb, d=0.0, k=c: F.plan([q(s0, d, za), q(s1, d, za), q(s1, d, zb), q(s0, d, zb)], k, (*n, 0))
    if not baies or L < baies['pas'] * 1.2: pan(0, L, z0, z1); return
    nb = int((L - 1.6) / baies['pas']); m = (L - nb * baies['pas']) / 2; e = baies['creux']; s = 0.0
    for i in range(nb):
        s0 = m + (i + 0.5) * baies['pas'] - baies['larg'] / 2; s1 = s0 + baies['larg']; pan(s, s0, z0, z1); s = s1; z = z0
        for za, zb in baies['rangs']:
            if za > z: pan(s0, s1, z, za)
            pan(s0, s1, za, zb, -e, baies['c']); z = zb
            for x, sg in ((s0, 1), (s1, -1)): F.plan([q(x, 0, za), q(x, -e, za), q(x, -e, zb), q(x, 0, zb)], c, (t[0] * sg, t[1] * sg, 0))
            F.plan([q(s0, 0, zb), q(s1, 0, zb), q(s1, -e, zb), q(s0, -e, zb)], c, (0, 0, -1))
            if za > 0.5: F.plan([q(s0, 0, za), q(s1, 0, za), q(s1, -e, za), q(s0, -e, za)], c, (0, 0, 1))
        if z < z1: pan(s0, s1, z, z1)
    pan(s, L, z0, z1)


def noyau(F, c, h, vu):
    """Le dedans d'un immeuble ordinaire, nu, 70 cm derrière ses murs."""
    c = retrait(contour(c), 0.7)
    for a, b in zip(c, c[1:] + c[:1]):
        L = math.dist(a, b)
        if L > 0.3 and any(vu(a[0] + (b[0] - a[0]) * t + (b[1] - a[1]) / L * 3, a[1] + (b[1] - a[1]) * t - (b[0] - a[0]) / L * 3) for t in (0.1, 0.5, 0.9)): _mur(F, a, b, 0, h, PIERRE)


def magasin(F, c, v, vu):
    """Volume `v` = {genre: 'coupoles', 'gradins' ou 'nu', haut} sur le contour `c`. `vu(x, y)` : ce point du sol se voit-il du lieu ? Rend les
    pieds de murs [(x0, y0, x1, y1, nx, ny)]."""
    H = v['haut']; pieds = []; n = lambda a, b: ((b[1] - a[1]) / math.dist(a, b), -(b[0] - a[0]) / math.dist(a, b))
    vues = [any(vu(a[0] + (b[0] - a[0]) * k + n(a, b)[0] * 2, a[1] + (b[1] - a[1]) * k + n(a, b)[1] * 2) for k in (0.1, 0.5, 0.9)) for a, b in zip(c, c[1:] + c[:1])]
    def corps(p, z0, z1, k, baies=None): [_mur(F, a, b, z0, z1, k, baies) for a, b, w in zip(p, p[1:] + p[:1], vues) if w]
    def pente(p, q, z0, z1, k):
        for a, b, e, f, w in zip(p, p[1:] + p[:1], q[1:] + q[:1], q, vues):
            if w: u = n(a, b); d = math.dist(a, f); F.plan([(*a, z0), (*b, z0), (*e, z1), (*f, z1)], k, (u[0] * (z1 - z0), u[1] * (z1 - z0), d))
    def bandeau(z, h, d, k):
        q = retrait(c, -d); corps(q, z, z + h, k); pente(q, c, z + h, z + h, k)
        for a, b, e, f, w in zip(q, q[1:] + q[:1], c[1:] + c[:1], c, vues):
            if w: F.plan([(*a, z), (*b, z), (*e, z), (*f, z)], k, (0, 0, -1))
    def dessus(p, z, k): [F.plan([(*p[i], z) for i in t], k, (0, 0, 1)) for t in oreilles(p)]
    if v['genre'] == 'nu':                                                         # un monument en retrait : pierre, un rang de hautes baies, corniche
        corps(c, 0, H, PIERRE, dict(pas=6.0, larg=2.4, rangs=[(1.5, 6.0), (8.5, H - 4.0)], creux=0.4, c=VITRE)); bandeau(H - 1.2, 1.2, 0.7, CLAIR)
    elif v['genre'] == 'coupoles':
        corps(c, 0, 5.2, OMBRE, dict(pas=5.4, larg=4.4, rangs=[(0.4, 4.3)], creux=0.35, c=VITRE)); bandeau(4.45, 0.3, 1.9, FER)
        corps(c, 5.2, H, PIERRE, dict(pas=5.4, larg=3.6, rangs=[(6.4, H - 6.4), (H - 4.8, H - 1.4)], creux=0.4, c=VITRE)); bandeau(H - 5.9, 0.5, 0.45, CLAIR); bandeau(H - 0.7, 0.7, 0.7, CLAIR)
        # comble courbe de métal, en trois pentes
        P = [(0.0, 0.0), (1.2, 3.0), (3.6, 5.0), (7.5, 6.0)]; p = [retrait(c, d) for d, _ in P]
        for i in range(3): pente(p[i], p[i + 1], H + P[i][1], H + P[i + 1][1], METAL)
        dessus(p[-1], H + 6.0, METAL)
    else:
        g = [(0.0, 0.0, 0.72), (2.6, 0.72, 0.86), (6.0, 0.86, 1.0)]                 # corps, puis deux gradins : retrait, de, à (part de la hauteur)
        corps(c, 0, 5.4, OMBRE, dict(pas=8.4, larg=7.0, rangs=[(0.4, 4.4)], creux=0.35, c=VITRE)); bandeau(4.5, 0.35, 1.6, FER)
        corps(c, 5.4, H * 0.72, MARBRE, dict(pas=8.4, larg=5.6, rangs=[(6.6, H * 0.72 - 4.2)], creux=0.5, c=VITRE))
        for (d0, _, z0), (d1, _, z1) in zip(g, g[1:]):
            p, q = retrait(c, d0), retrait(c, d1); pente(p, q, H * z0, H * z0, CLAIR); corps(q, H * z0, H * z1, MARBRE, dict(pas=4.2, larg=2.4, rangs=[(H * z0 + 1.0, H * z1 - 0.9)], creux=0.3, c=VITRE))
        dessus(retrait(c, 6.0), H, METAL)
    for a, b, w in zip(c, c[1:] + c[:1], vues):
        if w: pieds.append((*a, *b, *n(a, b)))
    return pieds


def passerelle(F, f, lieu):
    """Pont couvert de verre sombre entre deux immeubles, de `a` à `b` (points du jeu), du plancher `z0` au toit `z1`, large de `large`."""
    a, b = lieu(*f['a']), lieu(*f['b']); L = math.dist(a, b) / 2; w = f['large'] / 2; R = Repere(F, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.atan2(b[1] - a[1], b[0] - a[0])); n = f.get('niveaux', 1); h = (f['z1'] - f['z0']) / n
    R.bloc(-L, -w, L, w, f['z0'], f['z1'], VERRE_CLAIR, 'hbsn')
    for i in range(n + 1): z = f['z0'] + h * i - (0.5 if i == n else 0); R.bloc(-L, -w - 0.12, L, w + 0.12, z, z + 0.5, METAL, 'hbsn')
    nb = max(2, round(2 * L / 2.4))
    for i in range(nb + 1): x = -L + 2 * L * i / nb; R.bloc(x - 0.08, -w - 0.08, x + 0.08, w + 0.08, f['z0'], f['z1'], METAL, 'snoe')


def rue_loin(F, f, lieu):
    """Rue qui file hors du cadre : `murs` [[x0, y0, x1, y1, haut]] en points du jeu, la rue à leur droite ; `sol` : son axe [x0, y0, x1, y1,
    demi-largeur, demi-chaussée] ; `horloge` : [x, y, cap (degrés, vers où il regarde), largeur, corniche], le pavillon qui la ferme."""
    for x0, y0, x1, y1, h in f['murs']:
        a, b = lieu(x0, y0), lieu(x1, y1); L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); q = lambda s, d, z: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z)
        pan = lambda s0, s1, d, z0, z1, c: F.plan([q(s0, d, z0), q(s1, d, z0), q(s1, d, z1), q(s0, d, z1)], c, (*n, 0))
        pan(0, L, 0, 0, h, PIERRE); pan(0, L, 0.4, h - 0.6, h, CLAIR); F.plan([q(0, 0.4, h), q(L, 0.4, h), q(L, -2.4, h + 3.6), q(0, -2.4, h + 3.6)], ARDOISE, (n[0], n[1], 0.7))
        nb = max(1, round(L / 4.6)); et = max(2, int((h - 4.4) / 3.3)); pan(0, L, 0.06, 0.5, 3.4, VITRE)
        for i in range(nb):
            for k in range(et): s = (i + 0.5) * L / nb; pan(s - 0.65, s + 0.65, 0.06, 4.9 + k * 3.3, 7.1 + k * 3.3, VITRE)
        for s, sg in ((0, -1), (L, 1)): F.plan([q(s, 0, 0), q(s, -12, 0), q(s, -12, h), q(s, 0, h)], OMBRE, (t[0] * sg, t[1] * sg, 0))
    x0, y0, x1, y1, w, ch = f['sol']; a, b = lieu(x0, y0), lieu(x1, y1); L = math.dist(a, b); R = Repere(F, *a, math.atan2(b[1] - a[1], b[0] - a[0]))
    for d0, d1, z, c in ((-w, -ch, 0.1, (150, 146, 138)), (-ch, ch, 0.0, (92, 92, 94)), (ch, w, 0.1, (150, 146, 138))): R.plan([(0, d0, z), (L, d0, z), (L, d1, z), (0, d1, z)], c, (0, 0, 1))
    if 'horloge' in f: pavillon_horloge(F, f['horloge'], lieu)


def pavillon_horloge(F, h, lieu):
    """Pavillon classique au bout d'une rue : arcades en bas, deux rangs de fenêtres, comble brisé, fronton et cadran blanc."""
    x, y, cap, large, H = h; p, r = lieu(x, y), lieu(x + math.cos(math.radians(cap)), y + math.sin(math.radians(cap))); R = Repere(F, *p, math.atan2(r[1] - p[1], r[0] - p[0]) + math.pi / 2); w = large / 2
    # x le long de la façade, qui regarde vers -y
    pan = lambda a, b, d, z0, z1, c: R.plan([(a, -d, z0), (b, -d, z0), (b, -d, z1), (a, -d, z1)], c, (0, -1, 0))
    R.bloc(-w, 0, w, 14, 0, H, PIERRE, 'snoe')
    for z, e in ((6.6, 0.3), (H - 1.0, 0.7)): R.bloc(-w - 0.1, -e, w + 0.1, 0, z, z + (0.5 if z < 9 else 1.0), CLAIR, 'hbsoe')
    nb = max(3, round(large / 5.0))
    for i in range(nb):
        s = -w + (i + 0.5) * large / nb; pan(s - 1.3, s + 1.3, 0.06, 0.2, 4.0, VITRE); R.plan([(s + 1.3 * math.cos(k), -0.06, 4.0 + 1.3 * math.sin(k)) for k in (math.pi * j / 6 for j in range(7))], VITRE, (0, -1, 0))
        for z in (8.2, 14.0): pan(s - 0.95, s + 0.95, 0.06, z, z + 3.8, VITRE)
        if i: pan(s - large / nb / 2 - 0.4, s - large / nb / 2 + 0.4, 0.25, 7.1, H - 1.0, CLAIR)
    A, B = [(-w, 0), (w, 0), (w, 14), (-w, 14)], [(-w + 2.4, 2.4), (w - 2.4, 2.4), (w - 2.4, 11.6), (-w + 2.4, 11.6)]
    for i, m in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))): j = (i + 1) % 4; R.plan([(*A[i], H), (*A[j], H), (*B[j], H + 6.5), (*B[i], H + 6.5)], ARDOISE, (*m, 0.4))
    R.plan([(*q, H + 6.5) for q in B], ARDOISE, (0, 0, 1))
    # fronton du milieu et cadran
    R.bloc(-4.2, -0.5, 4.2, 3.0, H, H + 4.6, PIERRE, 'snoe'); R.plan([(-4.8, -0.6, H + 4.6), (4.8, -0.6, H + 4.6), (0, -0.6, H + 7.6)], CLAIR, (0, -1, 0))
    for sg in (-1, 1): R.plan([(sg * 4.8, -0.6, H + 4.6), (0, -0.6, H + 7.6), (0, 3.0, H + 7.6), (sg * 4.8, 3.0, H + 4.6)], ARDOISE, (sg * 0.55, 0, 1))
    for ray, d, c in ((1.85, 0.56, OMBRE), (1.6, 0.6, (240, 238, 230))): R.plan([(ray * math.cos(2 * math.pi * k / 20), -d, H + 2.4 + ray * math.sin(2 * math.pi * k / 20)) for k in range(20)], c, (0, -1, 0))
    for an, l, g in ((math.radians(62), 1.25, 0.07), (math.radians(150), 0.85, 0.1)):
        u, v = math.cos(an), math.sin(an); R.plan([(-v * g, -0.64, H + 2.4 + u * g), (u * l - v * g, -0.64, H + 2.4 + v * l + u * g), (u * l + v * g, -0.64, H + 2.4 + v * l - u * g), (v * g, -0.64, H + 2.4 - u * g)], (30, 32, 36), (0, -1, 0))
