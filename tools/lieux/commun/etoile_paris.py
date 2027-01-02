"""T1283 : Paris vu du haut de l'Arc de triomphe. Le lieu était dessiné pour le piéton : des façades sans derrière, puis le vide à 240 ou 360 m.
De là-haut : les toits des immeubles du bord de la place, des rangs d'immeubles tournés vers l'Arc entre les avenues (deux modèles de près, un au loin,
en copies), les avenues prolongées avec leurs arbres jusqu'à 640 m, où l'anneau peint de la page prend le relais, puis les repères à leur vraie
place, rapetissés vers l'œil (`haut.suit`). Rien n'est dessiné tant que la caméra est basse : champ `haut` de chaque pièce, lu par
client/src/zones/hauteur.ts. Directions et tailles : coordonnées publiques des monuments ; aucune image, aucun relevé 3D.
Repère : e le long des Champs-Élysées, n vers le nord, depuis le centre de l'Arc ; e = r cos a, n = r sin a."""
import math

import numpy as np
from PIL import Image, ImageDraw

import etoile_sommet as SO
import hittorff as HI
from copies import modele
from jardin import Volumes

ARC = (-2124.7, -3.5)
SEUIL, LEVE, FINES, SOMMET = 12.0, (16.0, 28.0), 42.0, 38.0              # dessiné au-dessus de cette hauteur de caméra ; se lève entre ces deux-là ; petites pièces ôtées au-dessus ; l'intérieur de la terrasse, caché par sa crête, ôté au-dessous
REPLATS = 5.5                                              # le dessus des saillies de l'Arc : le plus bas, un piédestal, est à 5,9 m
VOUTE = (299.0, 868.0)                                     # la voûte du ciel suit la caméra avec du retard (`decalageCiel`) : son centre, vu de l'Arc, et ce qu'elle laisse voir
ANNEAU = (106.5, 640.0)                                    # l'anneau de toits peints de la page suit la caméra : son centre est à tant de mètres à l'est d'elle, son rayon (`lointain.ts`, `PLACE`)
DEMI = 1.05                                                # demi-ouverture (rad), de part et d'autre de l'ouest, de ce qui se dessine devant cet anneau
FIN, PRES = 660.0, 285.0                                   # bord du tissu bâti ; en deçà, les modèles de près
GRILLE = 720                                               # demi-côté (m) de la carte d'occupation, une case par mètre
OEIL = 51.0                                                # hauteur de l'œil pour laquelle les repères du lointain sont posés
PIERRES = ((220, 211, 190), (229, 220, 202), (211, 203, 184))
ARDOISE, ARDOISE_B, ZINC, ZINC_B, ZINC_C = (98, 106, 118), (108, 114, 124), (164, 172, 181), (180, 185, 190), (150, 159, 170)
SOUCHE, POTS, VITRE, LUCARNE = (196, 180, 156), (186, 112, 74), (66, 74, 86), (214, 206, 190)
RUES, PAVE, TROTTOIR, PELOUSE = (104, 106, 92), (151, 146, 139), (166, 160, 148), (92, 108, 66)
VERTS = ((98, 122, 22), (124, 148, 34), (72, 92, 16))      # le flanc, le dessus et le pied d'un houppier : le vert jaune des platanes de la place, vu dans la même lumière


def devant_anneau(a, recul=0.0):
    """Distance de l'Arc, à `a` rad de l'ouest, où un décor reste devant l'anneau peint d'où que l'on regarde sur la terrasse et en tombant (T1294 :
    posés derrière lui, les rideaux laissaient ses immeubles pâles flotter devant le Bois)."""
    return 0.996 * (math.sqrt(ANNEAU[1] ** 2 - (ANNEAU[0] * math.sin(a)) ** 2) - ANNEAU[0] * math.cos(a)) - 16 - 20 * abs(math.sin(a)) - recul


VILLE = 22.0                                               # la ville s'arrête tant de mètres avant la limite de `devant_anneau`, les rideaux de l'ouest tiennent entre les deux


# ------------------------------------------------------------------ modèles : la façade regarde vers -y, hauteur 0 à l'égout du toit
def _maison(m, x0, x1, dz, pierre, ardoise, zinc, fen, souches, bas=-18.0):
    """Une maison d'un modèle de près : façade, dernier étage de fenêtres, brisis d'ardoise à lucarnes, terrasson de zinc, souches de cheminée."""
    q = lambda pts, c, v, k=1.0: m.plan([(x, y, z + dz) for x, y, z in pts], c, v, k); w = x1 - x0
    m.plan([(x0, 0, bas), (x1, 0, bas), (x1, 0, dz), (x0, 0, dz)], pierre, (0, -1, 0))
    for k in range(fen):
        x = x0 + w * (k + 0.5) / fen; q([(x - 0.6, -0.05, -2.9), (x + 0.6, -0.05, -2.9), (x + 0.6, -0.05, -0.8), (x - 0.6, -0.05, -0.8)], VITRE, (0, -1, 0))
    q([(x0, 0, 0), (x1, 0, 0), (x1, 1.4, 2.9), (x0, 1.4, 2.9)], ardoise, (0, -1, 0.5)); q([(x0, 1.4, 2.9), (x1, 1.4, 2.9), (x1, 12.6, 4.2), (x0, 12.6, 4.2)], zinc, (0, 0, 1))
    for k in range(fen // 2 + 1):
        x = x0 + w * (k + 0.5) / (fen // 2 + 1); q([(x - 0.75, 0.25, 0.5), (x + 0.75, 0.25, 0.5), (x + 0.75, 0.25, 2.5), (x - 0.75, 0.25, 2.5)], LUCARNE, (0, -1, 0))
    for x, y0, y1, h in souches:
        q([(x, y0, 3.0), (x + 0.6, y0, 3.0), (x + 0.6, y0, h), (x, y0, h)], SOUCHE, (0, -1, 0), 0.9); q([(x + 0.05, y0, h), (x + 0.55, y0, h), (x + 0.55, y0, h + 0.7), (x + 0.05, y0, h + 0.7)], POTS, (0, -1, 0))
        for a, s in ((x, -1), (x + 0.6, 1)): q([(a, y0, 3.0), (a, y1, 3.0), (a, y1, h), (a, y0, h)], SOUCHE, (s, 0, 0))


def _pignons(m, x0, x1, dz0, dz1, c, fond=12.6, bas=-7.0):
    for x, s, dz in ((x0, -1, dz0), (x1, 1, dz1)): m.plan([(x, 0, bas), (x, fond, bas), (x, fond, dz + 4.2), (x, 1.4, dz + 2.9), (x, 0, dz)], c, (s, 0, 0))


def immeuble_a(m): _maison(m, -9, 1.5, 0.0, PIERRES[0], ARDOISE, ZINC, 4, ((0.7, 2.5, 8.5, 5.7),)); _maison(m, 1.5, 9, -1.4, PIERRES[1], ARDOISE_B, ZINC_B, 3, ((8.3, 3.5, 9.5, 5.9),)); _pignons(m, -9, 9, 0.0, -1.4, PIERRES[2])
def immeuble_b(m): _maison(m, -9, -2.5, 0.8, PIERRES[1], ARDOISE_B, ZINC_C, 2, ((-3.2, 2.0, 7.0, 6.0),)); _maison(m, -2.5, 9, -0.4, PIERRES[2], ARDOISE, ZINC, 4, ((4.2, 4.0, 10.0, 5.6),)); _pignons(m, -9, 9, 0.8, -0.4, PIERRES[0])


def ilot(m):
    """Un bout d'îlot, au loin : trois toits de tons et de hauteurs différents, leurs souches, une façade."""
    for x0, x1, dz, z, a in ((-21, -6, 0.0, ZINC_B, ARDOISE), (-6, 9, 1.8, ZINC, ARDOISE_B), (9, 21, -1.2, ZINC_C, ARDOISE)):
        m.plan([(x0, 0, -13), (x1, 0, -13), (x1, 0, dz), (x0, 0, dz)], PIERRES[int(x0) % 3], (0, -1, 0)); m.plan([(x0, 0, dz), (x1, 0, dz), (x1, 1.6, dz + 2.8), (x0, 1.6, dz + 2.8)], a, (0, -1, 0.5))
        if x0 != 9: m.plan([(x0 + 1, -0.06, dz - 3.0), (x1 - 1, -0.06, dz - 3.0), (x1 - 1, -0.06, dz - 1.4), (x0 + 1, -0.06, dz - 1.4)], VITRE, (0, -1, 0), 1.5)
        m.plan([(x0, 1.6, dz + 2.8), (x1, 1.6, dz + 2.8), (x1, 26, dz + 5.0), (x0, 26, dz + 5.0)], z, (0, 0, 1))
        x, y, l, h = (x0 + 2.5, 10, 3.6, 6.5) if x0 == -6 else (x1 - 3.2, 6, 3.2, 6.3); m.plan([(x, y, dz + 3), (x + l, y, dz + 3), (x + l, y, dz + h), (x, y, dz + h)], PIERRES[(int(x0) + y) % 3], (0, -1, 0), 0.96)      # son mur de cheminées, clair sur le zinc


def front(m):
    """Trente-six mètres d'une façade d'avenue vue en enfilade : deux maisons, leurs toits, leurs pignons."""
    for x0, x1, dz, p, z in ((-18, -1, 0.0, PIERRES[1], ZINC), (-1, 18, -1.6, PIERRES[0], ZINC_B)):
        m.plan([(x0, 0, -21), (x1, 0, -21), (x1, 0, dz), (x0, 0, dz)], p, (0, -1, 0)); m.plan([(x0, 0, dz), (x1, 0, dz), (x1, 1.4, dz + 2.9), (x0, 1.4, dz + 2.9)], ARDOISE, (0, -1, 0.5)); m.plan([(x0, 1.4, dz + 2.9), (x1, 1.4, dz + 2.9), (x1, 13, dz + 4.2), (x0, 13, dz + 4.2)], z, (0, 0, 1))
    m.plan([(-18, -0.05, -3.1), (18, -0.05, -3.1), (18, -0.05, -2.3), (-18, -0.05, -2.3)], VITRE, (0, -1, 0), 1.4)
    for x, s in ((-18, -1), (18, 1)): m.plan([(x, 0, -21), (x, 13, -21), (x, 13, 3.5), (x, 1.4, 2.4), (x, 0, 0)], PIERRES[2], (s, 0, 0))


RANG = 30.0                                                 # longueur d'un rang d'arbres
def rang(m):
    """Trente mètres d'un rang d'arbres d'avenue : trois houppiers séparés, chacun de taille, de hauteur et de ton différents, en facettes claires au sommet et
    sombres au pied comme les platanes proches. x le long de l'avenue."""
    for i, (x, r, h, n0, ton) in enumerate(((-10.2, 5.7, 11.4, 0.5, 1.0), (0.2, 5.1, 12.9, 1.2, 0.86), (10.0, 6.0, 10.6, 0.1, 1.12))):
        P = [[(x + r * k * (1 + 0.16 * math.sin(i * 2.1 + q * 2.4 + e)) * math.cos(t), r * k * (1 + 0.16 * math.sin(i * 1.7 + q * 3.1 + e)) * math.sin(t), z + 0.9 * math.sin(i + q * 2.7 + e)) for q in range(4) for t in (n0 + e * 0.7 + q * math.pi / 2,)]
             for e, (k, z) in enumerate(((1.0, 3.9), (0.72, h - 2.1)))]; c = (x + 0.5 * math.sin(i * 3.0), 0.4, h)
        for q in range(4):
            b = (q + 1) % 4; g = ton * (1 + 0.07 * ((q * 3 + i) % 4 - 1.5)); v = (math.cos(n0 + (q + 0.7) * math.pi / 2), math.sin(n0 + (q + 0.7) * math.pi / 2), 0.4)
            m.plan((P[0][q], P[0][b], P[1][q]), VERTS[2], v, g); m.plan((P[0][b], P[1][b], P[1][q]), VERTS[0], v, g); m.plan((P[1][q], P[1][b], c), VERTS[1], (v[0] * 0.3, v[1] * 0.3, 1), g)


# ------------------------------------------------------------------ carte d'occupation
def _releve(e, mailles):
    """La hauteur bâtie autour de l'Arc, une case par mètre, lue dans les façades et volumes du lieu tel qu'il sera dessiné."""
    H = np.full((2 * GRILLE, 2 * GRILLE), -1.0, np.float32)
    for m in mailles:
        if not any(m['nom'].startswith(p) for p in (e.nom + '-murs', e.nom + '-volumes', 'repli-mur', 'repli-volumes')): continue
        P = np.array(m['m'].a['position'], np.float32).reshape(-1, 3); T = P[np.array(m['m'].idx).reshape(-1, 3)]; T = T[T[:, :, 1].max(1) > 3]
        for t in T:
            k = min(300, int(max(np.abs(t[1] - t[0]).max(), np.abs(t[2] - t[0]).max(), np.abs(t[2] - t[1]).max()) * 1.5) + 2); u = np.linspace(0, 1, k); U, V = np.meshgrid(u, u); o = U + V <= 1.0001
            q = t[0] + U[o][:, None] * (t[1] - t[0]) + V[o][:, None] * (t[2] - t[0]); x = np.floor(q[:, 0] - ARC[0] + GRILLE).astype(int); y = np.floor(-q[:, 2] - ARC[1] + GRILLE).astype(int); o = (x >= 0) & (x < 2 * GRILLE) & (y >= 0) & (y < 2 * GRILLE)
            np.maximum.at(H, (y[o], x[o]), q[o, 1])
    return H


def _plein(polys):
    im = Image.new('L', (2 * GRILLE, 2 * GRILLE)); d = ImageDraw.Draw(im)
    for p in polys: d.polygon([(a + GRILLE, b + GRILLE) for a, b in p], fill=1)
    return np.array(im) > 0


def _aire(P): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) / 2


def _alleger(P, tol):
    """Ôte les sommets qui s'écartent de moins de `tol` mètres de la ligne de leurs voisins."""
    P = list(P)
    while len(P) > 4:
        D = []
        for i, p in enumerate(P):
            a, b = P[i - 1], P[(i + 1) % len(P)]; l = math.dist(a, b) or 1e-6; D.append(abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l)
        k = min(range(len(P)), key=D.__getitem__)
        if D[k] > tol: break
        P.pop(k)
    return P


def _rentrer(P, d):
    """Le contour direct reculé de `d` mètres ; un angle aigu est émoussé."""
    r = []
    for a, p, b in zip(P[-1:] + P[:-1], P, P[1:] + P[:1]):
        u, v = (p[0] - a[0], p[1] - a[1]), (b[0] - p[0], b[1] - p[1]); lu, lv = math.hypot(*u) or 1e-6, math.hypot(*v) or 1e-6; n, q = (-u[1] / lu, u[0] / lu), (-v[1] / lv, v[0] / lv); k = max(0.45, 1 + n[0] * q[0] + n[1] * q[1]); r.append((p[0] + (n[0] + q[0]) * d / k, p[1] + (n[1] + q[1]) * d / k))
    return r


def _oreilles(P):
    """Triangles d'un contour direct (découpe par oreilles)."""
    P, T = list(P), []; cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(P) > 3:
        for i in range(len(P)):
            a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]
            if cr(a, b, c) > 1e-9 and not any(cr(a, b, q) > 0 and cr(b, c, q) > 0 and cr(c, a, q) > 0 for q in P if q not in (a, b, c)): T.append((a, b, c)); P.pop(i); break
        else: return T
    return T + [tuple(P)]


def toits(e, A, H):
    """Le dessus des immeubles du bord de la place : un zinc au ras de leur comble, avec ses souches en rangs."""
    n0 = A.V.tri()
    for contour, _ in e.p.immeubles:
        P = [(234.7 - y, x + 0.5) for x, y in contour]; P = P if _aire(P) > 0 else P[::-1]; o = _plein([P]) & (H > 6)
        if _aire(P) < 120 or o.sum() < 20: continue
        z = round(float(np.percentile(H[o], 88)) - 0.12, 2); P = _alleger(P, 1.6); R = _rentrer(P, 1.9); R = R if 0.4 * _aire(P) < _aire(R) < _aire(P) and len(_oreilles(R)) == len(R) - 2 else None
        if not R: continue
        g = int(abs(P[0][0] * 3 + P[0][1])); c = (ZINC, ZINC_B, ZINC_C)[g % 3]
        for t in _oreilles(R): A.plan([(*p, z) for p in t], c, (0, 0, 1))
        dedans = _plein([_rentrer(P, 3.5)]); L = max(zip(P, P[1:] + P[:1]), key=lambda q: math.dist(*q)); l = math.dist(*L); u = ((L[1][0] - L[0][0]) / l, (L[1][1] - L[0][1]) / l); v = (-u[1], u[0])
        for i in range(1, int(l / 11) + 1):
            for j in (5.0, 17.0):                          # une souche : un mur mince d'un bord à l'autre du toit, ses pots de terre cuite dessus
                Q = lambda s, d: (L[0][0] + u[0] * (i * 11 - 3 + s) + v[0] * (j + d), L[0][1] + u[1] * (i * 11 - 3 + s) + v[1] * (j + d))
                if not all(0 <= int(q[0]) + GRILLE < 2 * GRILLE and dedans[int(q[1]) + GRILLE, int(q[0]) + GRILLE] for q in (Q(0, 0), Q(0, 5))): continue
                for (a, b), w in (((Q(0, 0), Q(0, 5)), (-u[0], -u[1], 0)), ((Q(0.6, 0), Q(0.6, 5)), (u[0], u[1], 0)), ((Q(0, 0), Q(0.6, 0)), (-v[0], -v[1], 0)), ((Q(0, 5), Q(0.6, 5)), (v[0], v[1], 0))): A.plan([(*a, z), (*b, z), (*b, z + 1.9), (*a, z + 1.9)], SOUCHE, w)
                A.plan([(*Q(0, 0), z + 1.9), (*Q(0.6, 0), z + 1.9), (*Q(0.6, 5), z + 1.9), (*Q(0, 5), z + 1.9)], POTS, (0, 0, 1))
    for K in e.combles:                                    # le terrasson des hôtels, dont le zinc de l'atlas est cuit pour l'œil du piéton
        K = [(234.7 - y, x + 0.5) for x, y in K]; K = K if _aire(K) > 0 else K[::-1]; a, b = _rentrer(K, HI.PIED + HI.RECUL), _rentrer(K, 5.5)
        for i in range(len(K)): j = (i + 1) % len(K); A.plan([(*a[i], HI.BRISIS + 0.06), (*a[j], HI.BRISIS + 0.06), (*b[j], HI.FAITE + 0.06), (*b[i], HI.FAITE + 0.06)], (ZINC, ZINC_C)[i % 2], (0, 0, 1))
        for t in _oreilles(b): A.plan([(*p, HI.FAITE + 0.06) for p in t], ZINC_B, (0, 0, 1))
    print('  toits du bord de la place : %d triangles' % (A.V.tri() - n0))


# ------------------------------------------------------------------ tissu et avenues
def secteur(a): return int((math.degrees(a) % 360) // 30)


def tissu(e, H, lots):
    """Les rangs d'immeubles entre deux avenues, face à l'Arc, hors de tout ce qui existe : rues et cours sont le vide laissé entre eux."""
    ax = np.arange(-GRILLE, GRILLE) + 0.5; X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y); pris = (H > 3) | (np.hypot(X - VOUTE[0], Y) > VOUTE[1]) | _plein([[(234.7 - y, x + 0.5) for x, y in c] for c, _ in e.p.immeubles]) | (R < 150)
    for q in e.avenues:
        t = math.radians(q['cap']); c, s = math.cos(t), math.sin(t); l, d = X * c + Y * s, np.abs(Y * c - X * s); pris |= (l > 0) & (d < q['large'] / 2 + 13.0)
    pris |= (X < 0) & (np.abs(np.arctan2(Y, -X)) < DEMI) & (R > np.vectorize(devant_anneau)(np.arctan2(Y, -X), VILLE))
    pris |= (X > 100) & (np.abs(Y) < 52)                                            # les Champs-Élysées : leurs façades sont celles du lieu voisin
    from PIL import ImageFilter
    pris = np.array(Image.fromarray((pris * 255).astype('u1')).filter(ImageFilter.MaxFilter(3))) > 0; C = sorted([q['cap'] for q in e.avenues] + [0]); nb = [0, 0, 0]
    for a0, a1 in zip(C, C[1:] + [360]):
        bis, ouvre = math.radians((a0 + a1) / 2), math.radians(a1 - a0) / 2; b = (math.cos(bis), math.sin(bis)); g = (-b[1], b[0]); r, k = 152.0, 0
        while r < FIN:
            pres = r < PRES; w, p = (18.0, 12.6) if pres else (42.0, 26.0); demi = math.tan(ouvre) * (r + p) + w; n = int(demi / w) + 1
            for j in range(-n, n + 1):
                h = (int(j * 53 + k * 97 + a0 * 7) * 2654435761 >> 7) % 1000 / 1000; t = (j + (0.5 if k % 2 else 0.0)) * w; rr = r + (h - 0.5) * (2.0 if pres else 5.0); o = (b[0] * rr + g[0] * t, b[1] * rr + g[1] * t); d = math.hypot(*o)
                if not 150 < d < FIN: continue
                S = [(o[0] + b[0] * y + g[0] * x, o[1] + b[1] * y + g[1] * x) for x in np.linspace(-w / 2, w / 2, 5) for y in np.linspace(0, p, 4)]
                if any(abs(x) >= GRILLE - 1 or abs(y) >= GRILLE - 1 or pris[int(math.floor(y)) + GRILLE, int(math.floor(x)) + GRILLE] for x, y in S): continue
                z = (17.6, 19.4, 20.6, 21.4)[int(h * 4)] + (4.5 if h > 0.96 else 0.0); m = 2 if not pres else int(h * 7) % 2; nb[m] += 1
                nom = ('i-toits-a', 'i-toits-b', 'i-ilots')[m]; lots.setdefault((nom, secteur(math.atan2(o[1], o[0])) if pres else secteur(math.atan2(o[1], o[0]))), []).extend(pose(o, z, math.atan2(-b[0], b[1]) + (h - 0.5) * 0.09, 1.0))
            r += 24.0 if pres else 38.0; k += 1
    print('  tissu bâti vu du haut : %d + %d immeubles, %d îlots' % tuple(nb))


def pose(o, z, rot, ech): return [round(ARC[0] + o[0], 2), round(z, 2), round(-(ARC[1] + o[1]), 2), round(rot, 3), round(ech, 3)]


def avenues(e, A, lots):
    """Chaque avenue au-delà de son bout dessiné : façades, sol, et ses rangs d'arbres joints de houppier à houppier, du début de l'avenue au bord du tissu."""
    na = nf = 0
    for q in e.avenues:
        t = math.radians(q['cap']); u, g = (math.cos(t), math.sin(t)), (-math.sin(t), math.cos(t)); s = secteur(t + 0.02); P = []
        for (x, y), _ in q['bords']: o = (234.7 - y, x + 0.5); P.append((o[0] * u[0] + o[1] * u[1], o[0] * g[0] + o[1] * g[1]))      # (le long, en travers) des deux bouts de front
        d0, d1 = max(p[1] for p in P), min(p[1] for p in P); fin = q['fin']; bout = min(FIN, VOUTE[0] * u[0] + math.sqrt(VOUTE[1] ** 2 - (VOUTE[0] * u[1]) ** 2) - 12, *([devant_anneau(math.atan2(u[1], -u[0]), VILLE)] if u[0] < -math.cos(DEMI) else [])); W = lambda l, d, z=0.0: (u[0] * l + g[0] * d, u[1] * l + g[1] * d, z); wt = max(4.0, q['large'] * 0.17); f = [d1, d1 + wt, d0 - wt, d0]
        bandes = [(d1, d1 + 10, TROTTOIR), (d1 + 10, d1 + 40, PELOUSE), (d1 + 40, d0 - 40, PAVE), (d0 - 40, d0 - 10, PELOUSE), (d0 - 10, d0, TROTTOIR)] if q['jardins'] else [(f[0], f[1], TROTTOIR), (f[1], f[2], PAVE), (f[2], f[3], TROTTOIR)]
        l0 = min(fin + 20, 395.0) if u[0] < -0.3 else fin + 20
        z0, z1 = ((-0.07 + 0.39 * max(0.0, (l - 300.0) / 400.0) if u[0] < -0.3 else -0.07) for l in (l0, FIN + 30))      # à l'ouest, 7 cm au-dessus de la nappe, qui monte elle-même par-dessus le raccord peint de l'horizon (-5 cm dès 465 m) : l'un puis l'autre barraient l'avenue d'un trait pâle
        for a, b, c in bandes: A.plan([W(l0, a, z0), W(l0, b, z0), W(FIN + 30, b, z1), W(FIN + 30, a, z1)], c, (0, 0, 1))
        if not q['jardins'] and abs(q['cap']) < 175:      # l'avenue tourne : deux façades en travers ferment la perspective
            for d in (-18.2, 18.2): lots.setdefault(('i-fronts', s), []).extend(pose(W(bout + 6, (d0 + d1) / 2 + d)[:2], 20.0, math.atan2(u[0], -u[1]), 1.0))
        for d, sg in ((d0, 1), (d1, -1)):
            n = max(1, round((bout - fin) / 36.5))
            for k in range(n): l = fin + 18.2 + 36.5 * k; nf += 1; lots.setdefault(('i-fronts', s), []).extend(pose(W(l, d)[:2], (21.0, 19.6, 22.0)[(k + int(q['cap'])) % 3], math.atan2(g[0] * sg, -g[1] * sg), 1.0))
            for ec in ((18.0, 27.0, 36.0) if q['jardins'] else (min(7.0, q['large'] * 0.14),)):
                l = min(p[0] for p in P) + 42 + (5 if sg > 0 else 0) + RANG / 2 + ec % 7
                while l < bout + 8: h = (int(l * 7.3) * 31 + int(d * 5.1) * 17 + int(ec)) % 100 / 100; lots.setdefault(('i-cimes', s), []).extend(pose(W(l, d - sg * ec)[:2], 0.0, t + (math.pi if h > 0.5 else 0.0), 0.94 + 0.16 * h)); l += RANG * (0.94 + 0.16 * h); na += 1
    print('  avenues prolongées : %d fronts, %d rangs d\'arbres' % (nf, na))


def nappe(A):
    """Le sol de la ville sous le tissu (rues et cours), puis, au-delà, une nappe de toits que le voile efface."""
    for r0, r1, z, c in ((148.0, 300.0, -0.14, RUES), (300.0, 700.0, -0.14, RUES)):
        for k in range(24):
            t0, t1 = 2 * math.pi * k / 24, 2 * math.pi * (k + 1) / 24; A.plan([(r * math.cos(t), r * math.sin(t), 0.25 if r == 700.0 and math.cos((t0 + t1) / 2) < -0.3 else z) for r, t in ((r0, t0), (r1, t0), (r1, t1), (r0, t1))], c, (0, 0, 1))


# ------------------------------------------------------------------ repères du lointain
class Loin:
    """Dessine un repère à ses vraies cotes ; chaque point est rapproché de l'œil dans le rapport `k`, si bien que direction et taille vues restent vraies."""
    def __init__(self, A, dist, vu): self.A, self.k = A, vu / dist

    def plan(self, pts, c, vers=(0, 0, 1), f=1.0): self.A.plan([(e * self.k, n * self.k, OEIL + (z - OEIL) * self.k) for e, n, z in pts], c, vers, f)

    def bloc(self, e, n, w, p, z0, z1, c, haut=True):
        """Boîte de largeur `w` (vue de l'Arc, en travers du regard) et de profondeur `p` : la face tournée vers l'Arc et les deux côtés."""
        a = math.atan2(n, e); u, g = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); Q = lambda d, l: (e + u[0] * l + g[0] * d, n + u[1] * l + g[1] * d)
        for (p0, p1), v, f in ((((-w / 2, 0), (w / 2, 0)), (-u[0], -u[1], 0), 1.0), (((-w / 2, 0), (-w / 2, p)), (-g[0], -g[1], 0), 0.85), (((w / 2, 0), (w / 2, p)), (g[0], g[1], 0), 0.85)):
            self.plan([(*Q(*p0), z0), (*Q(*p1), z0), (*Q(*p1), z1), (*Q(*p0), z1)], c, v, f)

    def tour(self, e, n, profil, c, pans=6):
        """Un corps rond, `profil` : (rayon, hauteur) de bas en haut ; seule sa moitié tournée vers l'Arc."""
        a = math.atan2(-n, -e)
        for (r0, z0), (r1, z1) in zip(profil, profil[1:]):
            for k in range(pans):
                t0, t1 = a - math.pi / 2 + math.pi * k / pans, a - math.pi / 2 + math.pi * (k + 1) / pans; self.plan([(e + r * math.cos(t), n + r * math.sin(t), z) for r, t, z in ((r0, t0, z0), (r0, t1, z0), (r1, t1, z1), (r1, t0, z1))], c, (math.cos(t0), math.sin(t0), 0.2))


def bouchon(L, d, demi, z0, vert, route):
    """Au bout d'une avenue que rien ne ferme : le rideau d'arbres de la suite, et sa chaussée qui file en pointe vers l'horizon. Cotes à la distance `d`."""
    s = 1 if d > 0 else -1; q = lambda *p: [(d - s * e, n, OEIL + (z - OEIL)) for e, n, z in p]
    for a, b in ((-1, -0.42), (0.42, 1), (-0.42, 0.42)):    # deux masses d'arbres, et entre elles, plus bas, ce qui ferme la chaussée
        z = OEIL - (26 if a == -0.42 else 17); L.plan(q((0, a * demi, z0), (0, b * demi, z0), (0, b * demi, z), (0, (a + b) / 2 * demi, z + 4), (0, a * demi, z)), vert, (-s, 0, 0), 1.0 if a == -0.42 else 0.9)
    L.plan(q((2, -demi * 0.42, z0), (2, demi * 0.42, z0), (2, demi * 0.12, OEIL - 27), (2, -demi * 0.12, OEIL - 27)), route, (-s, 0, 0))


BRUME = (170, 199, 236)                                    # ce que l'air fait des lointains, en couleur de sommet : la part croît avec la distance, chaque plan plus bleu et plus clair que celui de devant
def brume(c, part): return tuple(round(v + (b - v) * part) for v, b in zip(c, BRUME))


def ouest(A):
    """La Défense, à 4 km dans l'axe de la Grande Armée : des prismes nus, sans dessin d'aucun architecte, et la grande arche, un cadre blanc.
    Devant l'anneau peint de la page, des rideaux, du plus proche au plus loin : Bois de Boulogne au sud, toits de Neuilly au nord, faubourgs, collines bleutées. Chacun
    commence au ras du précédent : deux surfaces ne se recouvrent nulle part (T1294 : empilés jusqu'à 400 m sous terre, ils coûtaient 10 % de l'image)."""
    T = ((92, 104, 122), (76, 88, 108), (108, 118, 134), (62, 74, 96)); D = devant_anneau(0.0, 6.0)
    def bloc(e, n, w, p, z0, z1, c): Loin(A, math.hypot(e, n), D).bloc(e, n, w, p, z0, z1, brume(c, 0.86))
    for i, (n, e, w, p, h) in enumerate(((-610, 4350, 46, 40, 118), (-520, 4100, 40, 40, 165), (-430, 4500, 60, 36, 142), (-335, 4000, 44, 44, 187), (-250, 4400, 62, 40, 156), (-165, 4200, 38, 38, 128), (165, 4150, 48, 36, 178), (240, 4450, 44, 44, 231),
                                          (320, 4050, 66, 34, 151), (405, 4350, 42, 42, 194), (490, 4150, 56, 40, 136), (590, 4500, 46, 46, 168), (690, 4200, 60, 36, 104), (-700, 4550, 54, 40, 96))): bloc(-e, n, w, p, -20, h, T[i % 4])
    c = (232, 232, 228)
    for n in (-45.5, 45.5): bloc(-4710, n, 19, 40, -10, 112, c)
    bloc(-4708, 0, 112, 40, 92, 112, c)
    N = 36; da = 2 * DEMI / N; bas = [-(OEIL + 1.5) / devant_anneau(-DEMI + da * k, 14.0) for k in range(N + 1)]      # `bas` : pente (hauteur sur distance) où commence le rideau suivant ; le premier, 1,5 m sous le sol
    def rideau(recul, lo, haut, ton, bosse=0.0):
        """Un rideau vu à sa vraie hauteur pour la distance `lo` ; ses deux bouts plongent, et l'anneau reprend."""
        pt = lambda a, t: (-devant_anneau(a, recul) * math.cos(a), -devant_anneau(a, recul) * math.sin(a), OEIL + t * devant_anneau(a, recul)); A_ = [-DEMI + da * k for k in range(N + 1)]
        H = [b + max(0.0, (haut(a) - OEIL) / lo - b) * min(1.0, (DEMI - abs(a)) / 0.3) for a, b in zip(A_, bas)]
        for k in range(N):
            a, b = A_[k], A_[k + 1]; j = 0.35 + 0.3 * (k * 7 % 5) / 4; A.plan([pt(a, bas[k]), pt(b, bas[k + 1]), pt(b, H[k + 1]), *([pt(a + da * j, H[k] + (H[k + 1] - H[k]) * j + bosse * (0.6 + 0.4 * (k * 11 % 7) / 6) / lo)] if bosse else []), pt(a, H[k])], ton(a, k), (1, 0, 0))
        bas[:] = [h - 0.0005 for h in H]
    sud = lambda a, r=0: a > (-0.1, -0.24, -0.38)[r] and not (a < 0.1 and int(a * 90) % 4 == 0)      # a : vers le sud ; plus loin le Bois passe derrière Neuilly, leur limite est mêlée
    for r, (recul, lo, z, part) in enumerate(((14.0, 2000.0, -18.0, 0.12), (11.0, 2900.0, -14.0, 0.3), (8.5, 3900.0, -9.0, 0.46))):
        rideau(recul, lo, lambda a: z if sud(a, r) else z + 5 * math.sin(a * 71 + r) + 4 * math.sin(a * 163), lambda a, k: brume(tuple(v * (0.94 + 0.04 * (k * 5 % 4)) for v in (74, 100, 50)) if sud(a + da / 2, r) else ((150, 152, 156), (140, 146, 154), (146, 150, 158), (154, 155, 157))[(k * 5 + r) % 4], part), 7.0)
    rideau(3.0, 4700.0, lambda a: -2 + 9 * math.sin(a * 90) * math.sin(a * 37), lambda a, k: brume(((170, 168, 160), (150, 156, 160), (178, 172, 162), (136, 150, 142))[k * 7 % 4], 0.7))
    rideau(0.0, 6500.0, lambda a: 20 + 16 * math.sin(a * 21) + 11 * math.sin(a * 47 + 1) + 82 * math.exp(-((a - 0.23) / 0.07) ** 2), lambda a, k: brume((112, 134, 130), 0.88))
    bouchon(Loin(A, 1.0, 1.0), -devant_anneau(0.0, 17.0), 52.0, -0.05, brume((90, 112, 66), 0.15), (158, 154, 144))


def est(A):
    """Le Sacré-Cœur sur sa butte (3,8 km), et dans l'axe des Champs-Élysées l'obélisque de la Concorde (2,1 km) devant le Louvre (3,3 km)."""
    d = 3802.0; a = math.radians(48.0); L = Loin(A, d, 700.0); u, g = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); O = lambda s, l=0.0: (u[0] * (d + l) + g[0] * s, u[1] * (d + l) + g[1] * s); BL, BO = (250, 248, 240), (222, 220, 212)
    H = [(-1000, -20), (-820, 4), (-640, 20), (-470, 38), (-320, 52), (-200, 63), (-100, 70), (0, 72), (100, 72), (210, 68), (340, 58), (480, 42), (660, 24), (840, 6), (1040, -20)]
    for k, ((s0, h0), (s1, h1)) in enumerate(zip(H, H[1:])):      # la butte : ses rangs de maisons en gradins, des arbres sous la basilique
        L.plan([(*O(s0, 30), -70), (*O(s1, 30), -70), (*O(s1, 30), h1), (*O(s0, 30), h0)], ((150, 152, 144), (155, 156, 147))[k % 2], (-u[0], -u[1], 0))
    for r in range(4):
        for k in range(26):
            s0 = -880 + 68 * k + 17 * (r % 2); s1 = s0 + 68; t = (k * 37 + r * 53) % 7; h = np.interp((s0 + s1) / 2, [q[0] for q in H], [q[1] for q in H]); z = -62 + (h + 62) * (0.86 - 0.2 * r) - 3 * (t % 3)
            L.plan([(*O(s0, 20 - 5 * r), -70), (*O(s1, 20 - 5 * r), -70), (*O(s1, 20 - 5 * r), z), (*O(s0, 20 - 5 * r), z)], ((176, 172, 160), (164, 162, 154), (140, 148, 130), (170, 164, 150), (152, 154, 152), (182, 178, 166), (144, 150, 138))[t], (-u[0], -u[1], 0))
    for s, h0, h1, w in ((0, 66, 104, 62), (0, 104, 112, 36)): L.bloc(*O(s, -20), w, 30, h0, h1, BL)
    L.tour(*O(0, -4), [(10.5, 110), (10.5, 126), (10.0, 134), (7.2, 145), (3.2, 151), (1.9, 152), (1.7, 158), (0.1, 161)], BL)
    for s in (-22, 22): L.tour(*O(s, -14), [(6.0, 104), (6.0, 114), (5.0, 122), (1.8, 129), (0.1, 132)], BL, 4)
    L.bloc(*O(34, 40), 13, 11, 70, 142, BO); L.tour(*O(34, 34), [(6.5, 142), (5.0, 150), (0.1, 156)], BO, 4)
    M = Loin(A, 3300.0, 712.0); T = (186, 180, 164); D = (104, 114, 130)      # le palais ferme la perspective, sous l'horizon ; devant lui, les masses des jardins
    M.bloc(3300, 0, 330, 40, 0, 20, T)
    for n, w, h in ((0, 40, 36), (-150, 46, 34), (150, 46, 34)): M.bloc(3290, n, w, 40, 0, h - 12, T); M.plan([(3289, n - w / 2, h - 12), (3289, n + w / 2, h - 12), (3289, n + w * 0.3, h), (3289, n - w * 0.3, h)], D, (-1, 0, 0))
    M.plan([(3279, -55, -200), (3279, 55, -200), (3279, 5, -12), (3279, -5, -12)], (150, 152, 144), (-1, 0, 0))      # la suite de l'avenue en perspective : chaussée, arbres, façades. T1389 : `plan` coupe en éventail, donc des contours convexes seulement ; en creux, les façades recouvraient les arbres dans leur plan, et le bord clignotait
    for s in (-1, 1):
        for P, c in ((((55, -200), (180, -200), (180, -152), (14, -1), (5, -12)), (112, 128, 98)), (((180, -200), (340, -200), (340, -72), (180, -152)), (190, 182, 162)), (((180, -152), (340, -72), (16, 6), (14, -1)), (190, 182, 162))): M.plan([(3280, s * n, z) for n, z in P], c, (-1, 0, 0))
    B = Loin(A, 2124.0, 698.0); B.plan([(2124, -1.5, 4), (2124, 1.5, 4), (2124, 1.0, 24.5), (2124, -1.0, 24.5)], (214, 172, 128), (-1, 0, 0)); B.plan([(2124, -1.0, 24.5), (2124, 1.0, 24.5), (2124, 0, 27.5)], (246, 206, 116), (-1, 0, 0))


# ------------------------------------------------------------------ pose
def _ranger(m, dst):
    """Ce qui est petit et loin de l'Arc passe à la fin des indices, pièce entière par pièce entière : la caméra haute s'arrête avant (`haut.fin`).
    Petit : moins de 1,30 m dans toutes les directions à plus de 70 m, moins de 3 m au-delà de 130 m."""
    P = np.array(m.a['position']).reshape(-1, 3); I = np.array(m.idx).reshape(-1, 3); K = np.round(P * 100).astype(int); _, inv = np.unique(K, axis=0, return_inverse=True); inv = inv.reshape(-1); pere = list(range(inv.max() + 1))
    def rac(i):
        while pere[i] != i: pere[i] = pere[pere[i]]; i = pere[i]
        return i
    for t in inv[I]: a, b, c = map(rac, t); pere[b] = a; pere[rac(c)] = rac(a)
    R = np.array([rac(i) for i in inv[I[:, 0]]]); lo, hi = {}, {}
    for r, t in zip(R, I): q = P[t]; lo[r] = np.minimum(lo.get(r, q.min(0)), q.min(0)); hi[r] = np.maximum(hi.get(r, q.max(0)), q.max(0))
    loin = lambda r: math.hypot((lo[r][0] + hi[r][0]) / 2 - ARC[0], -(lo[r][2] + hi[r][2]) / 2 - ARC[1]); petit = {r for r in lo if (hi[r] - lo[r]).max() < (3.0 if loin(r) > 130 else 1.3 if loin(r) > 70 else 0)}; o = np.array([r in petit for r in R])
    if not o.any(): return
    m.idx = I[~o].reshape(-1).tolist() + I[o].reshape(-1).tolist(); dst['haut'] = dict(dst.get('haut', {}), fin=[int((~o).sum()) * 3, FINES]); print('  %s : %d triangles de petites pièces ôtés de haut' % (dst['nom'], int(o.sum())))


def _arrondir(m):
    for k, n in (('position', 512), ('normal', 128), ('color', 256)): m.a[k] = [round(v * n) / n for v in m.a[k]]


def poser(e, r):
    """Ajoute les pièces du haut à ce que `Etoile.rendre` a rendu : elles ne doivent rien à son élagage, fait pour l'œil du piéton."""
    mailles, copies = r[2], r[6]; H = _releve(e, mailles); lots, neuves = {}, []
    def piece(nom, fab, **haut): V = Volumes(); fab(SO.Atelier(V)); neuves.append(dict(nom=nom, m=V, haut=haut))
    S, bas = SO.construire(); neuves.append(dict(nom='sommet', m=S, ordre=-1, haut=dict(dessus=SEUIL, suite=[bas, SOMMET])))
    piece('toits', lambda A: (nappe(A), toits(e, A, H), avenues(e, A, lots)), dessus=SEUIL); tissu(e, H, lots)
    neuves.append(dict(nom='fonds', m=e.fonds, haut=dict(leve=LEVE[::-1])))
    for nom, fab, k in (('horizon-ouest', ouest, 552 / 4600), ('horizon-est', est, 700 / 3802)): piece(nom, fab, leve=LEVE, suit=[round(k, 4), ARC[0], ARC[1], OEIL]); neuves[-1]['ordre'] = 1
    for q in neuves: e.rl.maille(q['m']); _arrondir(q['m']); mailles.append(dict(nom=e.nom + '-' + q['nom'], mat='vcFlat', m=q['m'], plans=1, haut=q['haut'], **({'ordre': q['ordre']} if 'ordre' in q else {})))      # T1294 : la terrasse d'abord, l'horizon en dernier : ce qu'ils cachent, ou ce qui les cache, n'est peint qu'une fois
    for m in mailles:
        if m['nom'] in (e.nom + '-arc', e.nom + '-arc-dos'): m['haut'] = dict(hors=[ARC[0] - 9.9, ARC[1] - 21.2, ARC[0] + 9.9, ARC[1] + 21.2, SO.Z + 0.3, SO.Z + 4.0], suite=[e.arc.tete[id(m['m'])], REPLATS])
        elif '-mobilier' in m['nom'] or m['nom'].endswith(('-pierre', '-murs', '-murs-dos')): _ranger(m['m'], m)
    for nom, fab in (('toits-a', immeuble_a), ('toits-b', immeuble_b), ('ilots', ilot), ('fronts', front), ('cimes', rang), ('pointes', SO.pointe)): mailles.append(modele(nom, 'vcFlat', fab))
    lots['i-pointes', 0] = [v for a, b, z, t in SO.crete() for v in pose((a, b), z, t, 1.0)]
    for (nom, s), P in sorted(lots.items()): copies.append(dict(nom='%s-%02d' % (nom, s), modele=nom[2:], mat='vcFlat', poses=P, haut=dict(leve=LEVE) if nom in ('i-fronts', 'i-cimes', 'i-ilots') else dict(dessus=20.0 if nom == 'i-pointes' else SEUIL)))
    print('  vu du haut : ' + ', '.join('%s %d' % (q['nom'], q['m'].tri()) for q in neuves) + ' ; copies : ' + ', '.join('%s %d × %d' % (n, sum(len(P) // 5 for (k, _), P in lots.items() if k == 'i-' + n), m['m'].tri()) for m in mailles if m.get('modele') for n in [m['nom']] if any(k == 'i-' + n for k, _ in lots)))
    return r
