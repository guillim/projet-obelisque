"""Bords du lieu `champs` (T572) : le parvis du Grand Palais jusqu'au pied de toutes ses marches, la limite basse qui laisse voir le pont doré, les houppiers
ronds des bosquets vus de la place, les baies encadrées. Cotes et raisons : docs/lieux/champs.md. `L` : le constructeur `Champs`."""
import math

import raccord as RA
import zones_tuileries_feuil as FE
from jardin import buis
from palais import CLAIRE, OMBRE, PIERRE, SOCLE
from repere import Repere, oreilles
from zones_outils import VERS_SOLEIL, lin

# parvis, dans le repère de la façade (s le long du mur depuis les Champs-Élysées, d vers l'avenue) : de l'angle nord du porche au bout du massif sud, du
# mur à la culée du pont, qui commence à 13 m
FACADE, PARVIS, BERGE = ((-591.1, -92.7), (-516.8, -282.7)), (86.0, 139.4, 0.0, 12.6), -182.0
# bosquets : le bloc de feuilles reste bas, les houppiers ronds en sortent ; tons rapprochés de ceux des arbres du lointain
BOSQUET, TON, TON_PLATANE = (3.7, 7.0, 0.0, 2.6, True, 10.0), (0.72, 0.78, 0.8), (0.72, 0.78, 0.85)
RECUL = 7.5
BAS, VITRAGE, MENEAU, FOND = 0.85, (52, 62, 72), (196, 190, 174), (202, 191, 168)


def repere(cible, poser=None): (ax, ay), (bx, by) = FACADE; return Repere(cible, ax, ay, math.atan2(by - ay, bx - ax), poser)


def boite():
    # au sud, l'aire passe le muret de `RECUL` m, pleins (`parapet`) : la caméra, qui recule au-delà, reste dedans, et l'aile ne s'efface pas à côté du joueur
    """Le parvis en boîte de l'aire : [x0, y0, x1, y1, angle en degrés], tournée autour de son centre."""
    s0, s1, d0, d1 = PARVIS; s1 += RECUL; R = repere(None); x, y = R.p((s0 + s1) / 2, (d0 + d1) / 2); hw, hh = (s1 - s0) / 2, (d1 - d0) / 2
    return [round(x - hw, 2), round(y - hh, 2), round(x + hw, 2), round(y + hh, 2), round(math.degrees(R.rot), 3)]


def sol(L, M):
    """Le sol du parvis au sud de la berge du jeu : la feuille s'arrête là, on y relit en miroir celui qui la précède (pas de couture)."""
    # plus large que le parvis : dos au mur ou au muret, la caméra en sort et voit le sol autour (T423) ; le reste est sous le palais et sous la culée
    R = repere(None); s1, d0, d1 = PARVIS[1] + RECUL + 7.0, -7.0, PARVIS[3] + 7.0; bord = lambda d: (R.y + d * R.c - BERGE) / -R.s
    P = [R.p(s, d) for s, d in ((bord(d0), d0), (s1, d0), (s1, d1), (bord(d1), d1))]
    M.face([(x, y, 0.0) for x, y in P], (0, 0, 1), uv=[L.Fe.uv(x, 2 * BERGE - y) for x, y in P])


def parapet(L):
    """Muret de pierre à dés qui ferme le parvis, côté culée et au bout du massif sud. Il ne dépasse pas la taille."""
    s1, d = PARVIS[1], PARVIS[3] + 0.18; R = repere(L.T, L.solide)
    R.solide(s1 + RECUL / 2, (1.0 + d) / 2, RECUL / 2, (d - 1.0) / 2, 'zone-borne', BAS)
    def mur(R, a, b, faces):
        R.bloc(a, -0.12, b, 0.12, 0, BAS - 0.14, PIERRE, faces); R.bloc(a, -0.19, b, 0.19, BAS - 0.14, BAS, CLAIRE, 'h' + faces)
        n = max(1, round((b - a) / 6.5))
        for i in range(n + 1): x = a + (b - a) * i / n; R.bloc(x - 0.28, -0.26, x + 0.28, 0.26, 0, BAS + 0.1, CLAIRE, 'hsnoe')
    x, y = R.p(0, d); mur(Repere(L.T, x, y, R.rot), 95.0, s1 + 0.18, 'sn')
    x, y = R.p(s1 + 0.18, 0); mur(Repere(L.T, x, y, R.rot + math.pi / 2), 1.1, d - 0.3, 'sn')


def limite_sud(L, a, b, n):
    """Entre les deux palais, la limite de l'aire reste sous la taille : haie de 85 cm ; ouverte devant le parvis."""
    x0, x1 = max(min(a[0], b[0]), -544.6), max(a[0], b[0])
    if x1 - x0 > 0.6: buis(L.G, (x0, a[1]), (x1, a[1]), 0.42, BAS, 'ab')


def barrieres(L, a, b):
    """Les barrières rouges et blanches des portes, en travers de l'avenue."""
    RA.barriere(L.F, min(a[0], b[0]) - 0.3, max(a[0], b[0]) + 0.3, a[1])


def teinter(M, n, t):
    """Feuillage écrit depuis le sommet `n`, au ton des arbres de la place."""
    C = M.a['color']; C[3 * n:] = [v * t[k % 3] for k, v in enumerate(C[3 * n:])]


def houppiers(L, pts, demi=3.6):
    """Têtes rondes au-dessus des bosquets : les images d'arbres entiers de la place (`arbre-loin`), celles que le lointain montre avant l'ouverture,
    sur un tronc au plus tous les 7,7 m, au bord des masses seulement (le dedans est caché)."""
    m, x0, y0 = FE.masse(pts, demi); H, W = m.shape; pris = []
    dans = lambda x, y: 0 <= int(y - y0) < H and 0 <= int(x - x0) < W and m[int(y - y0), int(x - x0)]
    for x, y in sorted(pts):
        if all(dans(x + 13 * math.cos(k * math.pi / 4), y + 13 * math.sin(k * math.pi / 4)) for k in range(8)) or any((x - a) ** 2 + (y - b) ** 2 < 60 for a, b in pris): continue
        pris.append((x, y)); h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; L.poses.setdefault('houppier', []).extend([round(x, 2), 0.0, round(-y, 2), 0.0, round(1.0 + 0.3 * h, 3)])


def baie(R, x, l, b, h):
    """Baie à plat sur un mur nu : chambranle clair, vitrage sombre, deux meneaux, appui."""
    n = (0, 1, 0); P = lambda a, c, u, v, y, t: R.plan([(a, y, u), (c, y, u), (c, y, v), (a, y, v)], t, n)
    P(x - l / 2 - 0.22, x + l / 2 + 0.22, b - 0.2, h + 0.3, 0.03, CLAIRE); P(x - l / 2, x + l / 2, b, h, 0.05, VITRAGE)
    P(x - 0.06, x + 0.06, b, h, 0.07, MENEAU); P(x - l / 2, x + l / 2, h - (h - b) * 0.3 - 0.06, h - (h - b) * 0.3 + 0.06, 0.07, MENEAU)


def saillie(R, x0, x1, y, z0, z1, c, faces):
    """Relief d'un mur à l'ombre : toutes ses faces prennent la normale du mur (un retour tourné vers le soleil brillait d'un trait blanc), en tons du plus clair,
    le dessus, au plus sombre, le dessous. `faces` : parmi n (devant), o et e (retours), h, b."""
    F = {'n': ([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], 1.0), 'o': ([(x0, 0, z0), (x0, y, z0), (x0, y, z1), (x0, 0, z1)], 0.72), 'e': ([(x1, y, z0), (x1, 0, z0), (x1, 0, z1), (x1, y, z1)], 0.72),
         'h': ([(x0, y, z1), (x1, y, z1), (x1, 0, z1), (x0, 0, z1)], 1.08), 'b': ([(x0, 0, z0), (x1, 0, z0), (x1, y, z0), (x0, y, z0)], 0.5)}
    D = {'n': (0, 1, 0), 'o': (-1, 0, 0), 'e': (1, 0, 0), 'h': (0, 0, 1), 'b': (0, 0, -1)}
    v = R.v(0, 1); N = R.a['normal']
    for f in faces: k = len(N); R.plan(F[f][0], c, D[f], F[f][1]); N[k:] = [v[0], 0.0, -v[1]] * ((len(N) - k) // 3)


def travees(R, L, n, h):
    """Le relief d'un flanc de palais devant lequel on passe : soubassement à soupiraux et son bandeau, pilastres à chapiteau, chambranle et appui de chaque baie."""
    l = L / n; z1 = h - 1.4; P = lambda a, c, u, v, y, t, k=1.0: R.plan([(a, y, u), (c, y, u), (c, y, v), (a, y, v)], t, (0, 1, 0), k); S = lambda *a: saillie(R, *a)
    S(0, L, 0.18, 0, 2.3, SOCLE, 'n'); S(0, L, 0.32, 2.3, 2.62, CLAIRE, 'hbn'); P(0, L, 1.95, 2.3, 0.19, SOCLE, 0.72); S(0, L, 0.14, z1 - 1.1, z1 - 0.8, CLAIRE, 'bn'); P(0, L, z1 - 0.5, z1, 0.02, PIERRE, 0.62)
    for i in range(n + 1):
        x = min(max(i * l, 0.5), L - 0.5); S(x - 0.45, x + 0.45, 0.24, 2.62, z1 - 1.1, CLAIRE, 'noe'); S(x - 0.6, x + 0.6, 0.36, z1 - 1.7, z1 - 1.1, CLAIRE, 'bnoe')
    for i in range(n):
        m = (i + 0.5) * l; P(m - 0.85, m + 0.85, 0.75, 1.75, 0.2, CLAIRE); P(m - 0.65, m + 0.65, 0.9, 1.6, 0.22, VITRAGE); S(m - 1.6, m + 1.6, 0.34, 3.1, 3.4, CLAIRE, 'hn'); P(m - 1.6, m + 1.6, 2.8, 3.1, 0.02, PIERRE, 0.62)
        for s in (-1, 1): S(m + s * 1.3 - 0.2, m + s * 1.3 + 0.2, 0.14, 3.4, h - 5.0, CLAIRE, 'no' if s < 0 else 'ne')
        z = h - 5.0; A = [(math.cos(math.pi * k / 4), math.sin(math.pi * k / 4)) for k in range(5)]; q = lambda c, r: (m - r * c[0], 0.14, z + r * c[1])
        for a, b in zip(A, A[1:]): R.plan([q(a, 1.1), q(b, 1.1), q(b, 1.5), q(a, 1.5)], CLAIRE, (0, 1, 0))
        S(m - 0.28, m + 0.28, 0.26, z + 1.0, z + 1.9, CLAIRE, 'nb')


def cache(p, q, n, h):
    """Un pan de palais que l'on ne voit d'aucun endroit où l'on va : le dos et le sud du Grand Palais, la cour du Petit derrière son aile."""
    x, y = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2; return n[1] < 0.5 and (x < -660 or y < -200 or x < -515) if h > 16 else n[0] < -0.9


def pan_nu(R, L, h, c):
    """T687 : un pan de palais dont on n'a pas la façade, fermé dans sa pierre et sans décor : soubassement, mur nu, corniche du tour. Rasé par le soleil (le
    pan nord-ouest), il sortait gris entre ses voisins à l'ombre, que le renvoi réchauffe : il en prend une part, à l'estime sur une capture."""
    nl = sum(a * b for a, b in zip(R.v(0, 1), VERS_SOLEIL)); t = (0.45 - nl) / 0.4 if 0.05 <= nl < 0.45 else 0.0
    T = lambda q: [x * f for x, f in zip(lin(q), (1 + 0.58 * t, 1 + 0.11 * t, 1 - 0.62 * t))]; z = h - 1.4
    for a, y, u, v, q in ((0.0, 0.0, 0.0, 2.3, SOCLE), (0.0, 0.0, 2.3, z, c), (0.3, 0.5, z, h, CLAIRE)): R.plan([(-a, y, u), (L + a, y, u), (L + a, y, v), (-a, y, v)], T(q), (0, 1, 0))
    R.bloc(-0.3, -0.5, L + 0.3, 0.5, z, h, CLAIRE, 'boe')


def volume(L, c, h):
    """Emprise du relevé en pierre, comme `Brouillon.volume`, ses baies encadrées et à meneaux (elles étaient des rectangles noirs)."""
    for a, b in zip(c, c[1:] + c[:1]):
        l = math.dist(a, b)
        if l < 0.3: continue
        n = ((b[1] - a[1]) / l, -(b[0] - a[0]) / l); R = Repere(L.T, *b, math.atan2(a[1] - b[1], a[0] - b[0])); P = lambda u, v, y, t: R.plan([(0, y, u), (l, y, u), (l, y, v), (0, y, v)], t, (0, 1, 0))
        P(0, h - 0.5, 0.0, (210, 207, 197)); P(0, 0.8, 0.1, (188, 184, 172)); P(h - 0.5, h, 0.35, (218, 214, 202)); R.plan([(0, 0.35, h - 0.5), (l, 0.35, h - 0.5), (l, 0, h - 0.5), (0, 0, h - 0.5)], (170, 166, 154), (0, 0, -1))
        nb = int(l / 4.2); bas, haut = (1.0, h - 1.1) if h < 6 else (0.95, h - 2.3)
        for i in range(nb): baie(R, (i + 0.5) * l / nb, 1.7, bas, haut)
        L.solide((a[0] + b[0]) / 2 - n[0] * 0.4, (a[1] + b[1]) / 2 - n[1] * 0.4, l / 2, 0.45, 'zone-pavillon', round(h, 1), (b[0] - a[0]) / l, (b[1] - a[1]) / l)
    for t in oreilles(c): L.T.plan([(*c[i], h) for i in t], (150, 148, 142), (0, 0, 1))
    L.remplir(c, h); L.ombre_poly(c, h)


def bouts_de_haie(L, e=0.45, h=0.8):
    """Les haies basses ouvertes étaient creuses à leurs bouts : on voyait dedans."""
    N = {}
    for a, b in L.haies:
        for p, q in ((a, b), (b, a)): N.setdefault((round(p[0], 1), round(p[1], 1)), []).append((p, q))
    for v in N.values():
        if len(v) > 1: continue
        p, q = v[0]; l = math.dist(p, q); u = ((p[0] - q[0]) / l, (p[1] - q[1]) / l)
        L.G.bande((p[0] - u[1] * e, p[1] + u[0] * e), (p[0] + u[1] * e, p[1] - u[0] * e), 0, h - 0.05, 'haie', [0.62, 0.62, 0.52], (*u, 0))
