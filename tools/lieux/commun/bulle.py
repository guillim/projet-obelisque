"""Bulle de verre d'une bouche de métro et dallage de granit de son parvis (T581), dessin original d'après une photo du propriétaire : verre clair et
bas, plus long que large, sur deux familles d'arcs d'acier qui se croisent en biais ; dessous, une trémie ouverte dans le sol, un escalier entre
deux escaliers mécaniques. Aucun nom, aucun fichier de tiers. Repère d'une bulle : centre à l'origine, X le long du grand axe, l'escalier descend vers +Y.
Le verre, les arcs et le dallage sont sur `nappe-eau` (sans éclairage, à deux faces) et lisent l'image de vitrage.py ; le détail de près est une copie à portée."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from oeuvres import Metal
from repere import aire_s, net, oreilles
from zones_outils import SLAB_H, Maille, trancher

PORTEE, PIVOT = 34.0, -1.0
PAS, COURBE, LARGE = 1.95, 0.012, 0.036                                      # entre deux arcs, leur cintre en plan, demi-largeur d'un arc
FAMILLES = [(-0.5, -0.866), (-0.94, 0.342)]                                  # sens des arcs en plan : biais, jamais méridiens et parallèles
TX, T0, T1, FOND = 3.0, -4.4, 4.2, 4.9                                       # trémie : demi-largeur, haut et bas de l'escalier, profondeur
PENTE = FOND / (T1 - T0)
CARRE = (9.0, 4.5)                                                           # mètres couverts par la case du dallage
COURS = 28                                                                   # sens des rangs, degrés


class Bulle:
    def __init__(self, a, b, haut): self.a, self.b, self.haut = a, b, haut

    def z(self, x, y): q = math.hypot(x / self.a, y / self.b); return self.haut * max(0.0, 1 - q ** 2.2) ** (1 / 2.2)

    def nor(self, x, y):
        q = max(1e-6, math.hypot(x / self.a, y / self.b)); z = max(self.z(x, y), 0.02 * self.haut) / self.haut; k = q ** 0.2
        n = (k * x / self.a ** 2, k * y / self.b ** 2, z ** 1.2 / self.haut); l = math.sqrt(sum(v * v for v in n)); return tuple(v / l for v in n)

    def arcs(self, n=9):
        """Les arcs, [(x, y)] d'un bord à l'autre ; les points se serrent près du bord, où la bulle tombe droit."""
        r = []
        for d in FAMILLES:
            m = (-d[1], d[0]); k = 0
            for k in range(-8, 9):
                P = lambda s: (m[0] * (k * PAS + 0.4) + d[0] * s + m[0] * COURBE * s * s, m[1] * (k * PAS + 0.4) + d[1] * s + m[1] * COURBE * s * s)
                S = [s for s in np.linspace(-14, 14, 561) if math.hypot(P(s)[0] / self.a, P(s)[1] / self.b) < 1]
                if len(S) < 40: continue
                c, h = (S[0] + S[-1]) / 2, (S[-1] - S[0]) / 2; r.append([P(c + h * math.sin(math.pi * (i / n - 0.5))) for i in range(n + 1)])
        return r

    def cases(self, x, y):
        """Rang de la vitre (deux entiers) aux points donnés : la case de l'image a un ton par vitre."""
        r = []
        for d in FAMILLES: s = x * d[0] + y * d[1]; r.append(np.floor((-x * d[1] + y * d[0] - 0.4 - COURBE * s * s) / PAS))
        return r

    def bandes(self):
        """[(quatre points au dehors, tangente, normales aux deux bouts)] de chaque tronçon d'arc."""
        for A in self.arcs():
            Q = [(x, y, self.z(x, y)) for x, y in A]; N = [self.nor(x, y) for x, y in A]
            for p, q, n, m in zip(Q, Q[1:], N, N[1:]): yield p, q, n, m


def _travers(p, q, n):
    t = [q[i] - p[i] for i in range(3)]; c = (n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]); l = math.sqrt(sum(v * v for v in c)) or 1.0; return [v / l for v in c]


# ------------------------------------------------------------------- images (cases de vitrage.py)
def image_dome(B, l):
    """La bulle vue d'en haut, tout le verre dans un carré : ciel pâle reflété en haut, verre clair en bas ; un ton par vitre ; coin d'acier."""
    v, u = (np.mgrid[0:l, 0:l] + 0.5) / l * 2 - 1; x, y = u * B.a, v * B.b; q = np.hypot(u, v); i, j = B.cases(x, y); h = np.sin(i * 12.9898 + j * 78.233) * 43758.5453; h -= np.floor(h)
    haut = np.clip(1 - q ** 2.2, 0, 1) ** (1 / 2.2); nuage = 0.5 + 0.5 * np.sin(x * 0.55 + 1.7 * np.sin(y * 0.4)) * np.cos(y * 0.7 + 0.8 * np.sin(x * 0.33)); g = np.clip((haut - 0.42) / 0.55, 0, 1); g = g * g * (3 - 2 * g)
    eclat = np.exp(-(((x * 0.8 + y * 0.6 + 3.1 * h) % 3.3 - 1.2) / 0.34) ** 2); al = 74 + 106 * g * (0.7 + 0.4 * nuage) + (h - 0.5) * 60 * (0.6 + g) + 34 * eclat; t = 0.5 + 0.44 * g + (h - 0.5) * 0.12 + 0.2 * eclat * (1 - g)
    im = np.dstack([208 * t + 18 * g, 222 * t + 14 * g, 232 * t + 10 * g, al]).clip(0, 255).astype(np.uint8); im[:6, :6] = (30, 32, 35, 255); return Image.fromarray(im[::-1], 'RGBA')


def image_dalles(l, h):
    """Dalles de granit à poser sur le sol : rien que des noirs et des bruns transparents, qui prennent donc l'ombre et la lumière du sol. Rangs de
    largeurs inégales, joints décalés, quelques dalles rosées. Se répète en long ; le haut et le bas de la case sont des joints."""
    r = np.random.RandomState(581); S = 3; px = l * S / CARRE[0]; W, H = l * S, h * S; c = np.zeros((H, W, 4), np.float32); y = 0.0; rangs = [0.62, 0.8, 0.52, 0.7, 0.84, 0.48, 0.54]; joints = Image.new('L', (W, H), 0); dj = ImageDraw.Draw(joints)
    for e in rangs:
        L = r.uniform(0.62, 1.5, 9); L *= CARRE[0] / L.sum(); x = r.uniform(0, 1.0); a, b = round(y * px), round((y + e) * px); dj.line([(0, a), (W, a)], fill=255, width=4)
        for w in L:
            t = r.rand(); ton = (84, 58, 46, 46 + 26 * r.rand()) if t < 0.15 else (24, 27, 32, 34 + 34 * r.rand()) if t < 0.55 else (32, 31, 29, 10 + 24 * r.rand()); g = np.arange(round(x * px), round((x + w) * px)) % W; c[a:b, g] = ton; k = round(x * px) % W; dj.line([(k, a), (k, b)], fill=225, width=3); x += w
        y += e
    dj.line([(0, H - 1), (W, H - 1)], fill=255, width=5); dj.line([(0, 0), (W, 0)], fill=255, width=5); im = np.asarray(Image.fromarray(c.clip(0, 255).astype(np.uint8), 'RGBA').resize((l, h), Image.BOX), np.float32).copy()
    j = np.asarray(joints.filter(ImageFilter.GaussianBlur(0.8)).resize((l, h), Image.BOX), np.float32) / 255; grain = r.randn(h, l); usure = np.asarray(Image.fromarray((r.rand(h // 32, l // 32) * 255).astype(np.uint8)).resize((l, h), Image.BICUBIC), np.float32) / 255
    al = im[..., 3] + 19 * grain + 26 * (usure - 0.5); al = al.clip(0, 150); f = np.clip(j * 1.25, 0, 1); im[..., :3] = im[..., :3] * (1 - f[..., None]) + np.array([14, 13, 12]) * f[..., None]; im[..., 3] = al * (1 - f) + 170 * f
    return Image.fromarray(im.clip(0, 255).astype(np.uint8), 'RGBA')


# ------------------------------------------------------------------- toujours dessiné
def verre(B, R, case, tour=26):
    """Verre et arcs dans un maillage à part, dessiné après les autres vitres : le dedans du fond d'abord, le dehors de devant ensuite. `case(u, v)` : l'image du dôme."""
    m = Maille(dict(position=3, normal=3, uv=2)); Q = [1.0, 0.96, 0.8, 0.48, 0.0]; uv = lambda x, y: case(0.5 + x / B.a / 2 * 0.985, 0.5 + y / B.b / 2 * 0.985); mettre = lambda P: [(*R.p(p[0], p[1]), p[2] + SLAB_H) for p in P]
    V = lambda n: (*R.v(n[0], n[1]), n[2])
    for q, w in zip(Q, Q[1:]):
        for i in range(tour):
            c = [(k * B.a * math.cos(2 * math.pi * j / tour), k * B.b * math.sin(2 * math.pi * j / tour)) for k, j in ((q, i), (q, i + 1), (w, i + 1), (w, i))]; c = c if w else c[:3]; x, y = (sum(p[k] for p in c) / len(c) for k in (0, 1))
            m.face(mettre([(*p, B.z(*p)) for p in c]), V(B.nor(x, y)), uv=[uv(*p) for p in c])
    acier = [case(0.008, 0.008)] * 4
    for p, q, n, k in B.bandes():
        c, d = _travers(p, q, n), _travers(p, q, k); f = lambda o, n, c, s: [o[i] + n[i] * 0.02 + c[i] * s * LARGE for i in range(3)]; m.face(mettre([f(p, n, c, -1), f(p, n, c, 1), f(q, k, d, 1), f(q, k, d, -1)]), V(n), uv=acier)
    return m


def cercle(F, R, B, tour=26):
    """Le large cercle de métal clair, plat au sol, et la trémie sombre : c'est la pente que couvrent de près les marches."""
    e = lambda k, r: ((B.a + r) * math.cos(2 * math.pi * k / tour), (B.b + r) * math.sin(2 * math.pi * k / tour))
    metal, bande = [0.42, 0.39, 0.33], [0.06, 0.065, 0.07]                       # tons fixes : l'ombre cuite face par face découpait le cercle en morceaux
    for k in range(tour):
        a = 2 * math.pi * (k + 0.5) / tour; P = lambda r, z: [(*R.p(*e(k, r)), SLAB_H + z), (*R.p(*e(k + 1, r)), SLAB_H + z)]
        F.face(P(0.5, 0.02) + P(0.04, 0.06)[::-1], (0, 0, 1), color=[metal] * 4); F.face(P(0.04, 0.06) + P(-0.02, 0.26)[::-1], (*R.v(math.cos(a), math.sin(a)), 0), color=[bande] * 4)
    clair, noir = [0.10, 0.10, 0.10], [0.006, 0.006, 0.007]
    def pan(P, n): F.face([(*R.p(x, y), z + SLAB_H) for x, y, z in P], (*R.v(n[0], n[1]), n[2]), color=[[a + (b - a) * min(1.0, -z / 3.4) for a, b in zip(clair, noir)] for _, _, z in P])
    pan([(-TX, T0, 0), (TX, T0, 0), (TX, T1, -FOND), (-TX, T1, -FOND)], (0, 0.5, 1)); pan([(-TX, T1, 0), (TX, T1, 0), (TX, T1, -FOND), (-TX, T1, -FOND)], (0, -1, 0))
    for s in (-1, 1): pan([(s * TX, T0, 0), (s * TX, T1, 0), (s * TX, T1, -FOND)], (-s, 0, 0))


def percer(m, R):
    """Le sol (plan et dalles) sans le rectangle de la trémie. `R` n'est pas tourné : les coupes suivent les axes du lieu."""
    (x0, y0), (x1, y1) = R.p(-TX, T0), R.p(TX, T1); r, reste = Maille(m.attrs, m.fixes), Maille(m.attrs, m.fixes); p = np.array(m.a['position']).reshape(-1, 3)
    t = np.array(m.idx).reshape(-1, 3); X, Y = p[t][..., 0], -p[t][..., 2]; loin = (X.max(1) <= x0) | (X.min(1) >= x1) | (Y.max(1) <= y0) | (Y.min(1) >= y1)      # ne couper que les triangles qui touchent la trémie
    for q, garde in ((r, loin), (reste, ~loin)):
        s, k = np.unique(t[garde], return_inverse=True); q.idx = k.reshape(-1).tolist(); q.a = {n: np.array(m.a[n]).reshape(len(p), -1)[s].reshape(-1).tolist() for n in m.a}
    def verser(q): n = r.n(); r.idx += [i + n for i in q.idx]; [r.a[k].extend(v) for k, v in q.a.items()]
    for axe, v, dehors in (('x', x0, 0), ('x', x1, 1), ('y', y0, 0), ('y', y1, 1)): c = trancher(reste, axe, v); verser(c[dehors]); reste = c[1 - dehors]
    return r


def _demi(P, n, d):
    """Polygone coupé : la part où n·p >= d."""
    r = []
    for p, q in zip(P, P[1:] + P[:1]):
        a, b = n[0] * p[0] + n[1] * p[1] - d, n[0] * q[0] + n[1] * q[1] - d
        if a >= 0: r.append(p)
        if (a >= 0) != (b >= 0): t = a / (a - b); r.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return r


def dallage(contours, case):
    """Le dallage posé 1,2 cm au-dessus du sol, en bandes d'une case : tourné vers le bas, il est dessiné avant tout verre (nappe à deux faces)."""
    a = math.radians(COURS); u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); m = Maille(dict(position=3, normal=3, uv=2)); H = CARRE[1]
    for c in contours:
        w = [v[0] * x + v[1] * y for x, y in c]
        for k in range(math.floor(min(w) / H), math.floor(max(w) / H) + 1):
            P = net(_demi(_demi(c, v, k * H), (-v[0], -v[1]), -(k + 1) * H))
            for t in oreilles(P) if len(P) > 2 else []:
                if abs(aire_s([P[i] for i in t])) > 0.05: m.face([(*P[i], SLAB_H + 0.012) for i in t], (0, 0, -1), uv=[case((u[0] * P[i][0] + u[1] * P[i][1]) / CARRE[0] + (k * 0.37) % 1, (v[0] * P[i][0] + v[1] * P[i][1]) / H - k) for i in t])
    return m


# ------------------------------------------------------------------- de près seulement
def dedans(B):
    """Âme des arcs, marches, escaliers mécaniques, rampes d'acier à main courante noire."""
    m = Metal(); fer, inox, noir = (34, 36, 40), (182, 186, 190), (20, 20, 22); ombre = lambda c, z: tuple(v * max(0.16, min(1.0, 1 + z * 0.2)) for v in c)
    for p, q, n, k in B.bandes():
        if max(p[2], q[2]) > 0.62 * B.haut: continue                              # sur le dessus, on ne voit pas la tranche
        c = _travers(p, q, n); f = lambda o, n, e: [o[i] - n[i] * e for i in range(3)]; P = [f(p, n, 0), f(q, k, 0), f(q, k, 0.08), f(p, n, 0.08)]
        for s in (-1, 1): m.quad([[a[i] + s * 0.02 * c[i] for i in range(3)] for a in P], [[s * v for v in c]] * 4, fer, 0.35)
    for x0, x1, marche, nez, pas in ((-1.3, 1.3, (124, 126, 126), (214, 210, 196), 0.3), (-2.55, -1.65, (60, 62, 66), None, 0.44), (1.65, 2.55, (60, 62, 66), None, 0.44)):
        for k in range(round(5.4 / pas)):
            y = T0 + 0.1 + k * pas; z = -k * pas * PENTE; h = z - pas * PENTE; N = lambda n: [n] * 4
            m.quad([(x0, y, z), (x1, y, z), (x1, y + pas - 0.05, z), (x0, y + pas - 0.05, z)], N((0, 0, 1)), ombre(marche, z), 0.1)
            if nez: m.quad([(x0, y + pas - 0.05, z), (x1, y + pas - 0.05, z), (x1, y + pas, z), (x0, y + pas, z)], N((0, 0, 1)), ombre(nez, z), 0.2)
            m.quad([(x0, y + pas, z), (x1, y + pas, z), (x1, y + pas, h), (x0, y + pas, h)], N((0, 1, 0)), ombre([v * 0.55 for v in marche], z), 0.1)
    bas = lambda y: -max(0.0, y - T0) * PENTE; haut = [(-5.55, 0.12), (-5.72, 0.5), (-5.55, 0.88), (-5.2, 1.02), (T0, 1.02), (T1 - 0.1, 1.02 + bas(T1 - 0.1))]
    for x in (-2.68, -1.52, 1.52, 2.68):
        for (y, z), (w, h) in zip(haut, haut[1:]):
            y_, w_ = max(y, -5.5), max(w, -5.5); d = min(z, h, 0)
            for s in (-1, 1):
                X = x + s * 0.05; mi = lambda y, z: bas(y) + (z - bas(y)) * 0.42
                if w_ > y_: m.quad([(X, y_, bas(y_)), (X, w_, bas(w_)), (X, w_, mi(w, h)), (X, y_, mi(y, z))], [(s, 0, 0)] * 4, ombre(inox, d), 0.8); m.quad([(X, y_, mi(y, z)), (X, w_, mi(w, h)), (X, w, h), (X, y, z)], [(s, 0, 0)] * 4, ombre((96, 108, 114), d), 0.55)
                m.quad([(x + s * 0.07, y, z - 0.07), (x + s * 0.07, w, h - 0.07), (x + s * 0.07, w, h), (x + s * 0.07, y, z)], [(s, 0, 0)] * 4, noir, 0.1)
            t = (h - z, w - y); n = (0, -t[0], t[1]); m.quad([(x - 0.07, y, z), (x + 0.07, y, z), (x + 0.07, w, h), (x - 0.07, w, h)], [n] * 4, noir, 0.1)
    for y, x0, x1 in ((T1 + 0.12, -TX - 0.1, TX + 0.1),):                       # le garde-corps du bas de la trémie
        m.barre(x0, y - 0.035, x1, y + 0.035, 0.98, 1.05, noir, 0.1, 'hbs'); m.quad([(x0, y + 0.035, 0.98), (x1, y + 0.035, 0.98), (x1, y + 0.035, 1.05), (x0, y + 0.035, 1.05)], [(0, 1, 0)] * 4, noir, 0.1)
        for k in range(6): x = x0 + (x1 - x0) * k / 5; m.barre(x - 0.025, y - 0.025, x + 0.025, y + 0.025, 0, 0.98, inox, 0.85, 'soe'); m.quad([(x - 0.025, y + 0.025, 0), (x + 0.025, y + 0.025, 0), (x + 0.025, y + 0.025, 0.98), (x - 0.025, y + 0.025, 0.98)], [(0, 1, 0)] * 4, inox, 0.85)
    m.a['position'] = [v + (SLAB_H if i % 3 == 1 else 0) for i, v in enumerate(m.a['position'])]; return m.centrer(0.0, PIVOT)


def corbeille(n=9):
    """Corbeille de rue en fils d'acier, évasée, au cercle jaune, son sac clair dedans."""
    m = Metal(); P = lambda r, k, z: (r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z); fer, jaune, sac = (28, 30, 32), (232, 196, 28), (196, 204, 150)
    for k in range(n):
        N = [P(1, k, 0.0), P(1, k + 1, 0.0)]; f = lambda r0, r1, z0, z1, c, a: m.quad([P(r0, k, z0), P(r0, k + 1, z0), P(r1, k + 1, z1), P(r1, k, z1)], [N[0], N[1], N[1], N[0]], c, a)
        f(0.17, 0.24, 0.1, 0.86, sac, 0.0); f(0.31, 0.31, 0.86, 0.95, jaune, 0.1); f(0.16, 0.18, 0.0, 0.09, fer, 0.3); m.quad([P(0.31, k, 0.95), P(0.31, k + 1, 0.95), P(0.22, k + 1, 0.95), P(0.22, k, 0.95)], [(0, 0, 1)] * 4, jaune, 0.1); m.quad([P(0.22, k, 0.95), P(0.22, k + 1, 0.95), P(0.18, k + 1, 0.7), P(0.18, k, 0.7)], [(-a[0], -a[1], 0.3) for a in (N[0], N[1], N[1], N[0])], (60, 62, 50), 0.0)
        for (r0, z0), (r1, z1) in (((0.18, 0.09), (0.26, 0.5)), ((0.26, 0.5), (0.3, 0.86))): m.quad([P(r0, k - 0.13, z0), P(r0, k + 0.13, z0), P(r1, k + 0.09, z1), P(r1, k - 0.09, z1)], [N[0]] * 4, fer, 0.3)
        f(0.262, 0.266, 0.48, 0.51, fer, 0.3)
    return m


def solides(B, R, poser):
    """Vingt-quatre boîtes tournées le long du cercle, et quatre qui remplissent : on longe la courbe sans marche d'escalier."""
    n = 24; P = [(B.a * 1.01 * math.cos(2 * math.pi * k / n), B.b * 1.01 * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for p, q in zip(P, P[1:] + P[:1]): L = math.dist(p, q); c, s = (q[0] - p[0]) / L, (q[1] - p[1]) / L; poser(*R.p((p[0] + q[0]) / 2 - s * 0.6, (p[1] + q[1]) / 2 + c * 0.6), L / 2, 0.6, 'zone-pavillon', 2.2, *R.v(c, s))
    for t in (20, 40, 58, 74): poser(*R.p(0, 0), B.a * 0.93 * math.cos(math.radians(t)), B.b * 0.93 * math.sin(math.radians(t)), 'zone-pavillon', 2.2, *R.v(1, 0))
