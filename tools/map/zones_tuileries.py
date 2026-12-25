"""Jardin des Tuileries (T192, docs/domaines/zones.md) : deuxième zone du jeu, à pied, de la grille de la place au bout
des bosquets (x = 590). Première version : le plan réel (relevé OpenStreetMap de tools/map/releves.py, lu dans
tools/map/data/tuileries.json, jamais versionné), des volumes simples, une feuille de sol, des copies instanciées.

Ce que ce module rend à zones.py : aire de jeu, solides, maillages cuits, modèles d'instances, textures, matériaux.
Les terrasses ne se parcourent pas (la simulation est plate) : leur emprise, fers à cheval compris, est un solide, et
leurs murs sont dessinés avec leur parapet. Les arbres sont ceux de la place (`arbre`, `arbre-loin` : le moteur de zone
les dessine), tout le reste est dans le paquet. Aucune statue n'est copiée d'une œuvre : trois figures d'origine.
"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
from zones_outils import Ombres, Maille, Relief, Feuille, SH, VERS_SOLEIL, lin

HERE = os.path.dirname(os.path.abspath(__file__))
X_PLACE = 106.5                      # WORLD.halfW : le sol de la place s'arrête là
X_FIN, X_JEU = 600.0, 590.0          # fin de ce que le paquet dessine (le lointain de la place reprend), fin de l'aire de jeu
H_TER, H_PAR = 3.4, 0.9              # dessus des terrasses, parapet (4,3 m : le haut du mur de la place, `MUR_TUILERIES`)
Y_SUD, Y_NORD = -130.0, 157.5        # pied du mur de la terrasse du Bord de l'Eau, muret des Feuillants
ARBRE, ARBRE_LOIN, EAU = 'arbre', 'arbre-loin', 'eau-bassin'      # modèles et matériau de la place (client/src/zones/)
# aire de jeu : boîtes [x0, y0, x1, y1] ; une boîte étroite avance de 3 m dans sa voisine plus large
AIRE = [(X_PLACE - 3.2, -2.9, 110.0, 2.9), (108.2, -14.5, 140.0, 14.5), (137.0, -90.6, 260.0, 90.6),
        (257.0, Y_SUD, X_JEU, 113.0), (257.0, 110.0, X_JEU, 137.5), (271.0, 134.5, X_JEU, Y_NORD)]

PIERRE, PIERRE_B, SOCLE, BALUSTRE = (200, 197, 186), (210, 207, 197), (180, 177, 166), (170, 166, 154)
MARBRE, GRAVIER, TERRE, HERBE = (214, 208, 196), (218, 203, 174), (226, 198, 152), (122, 164, 78)
PAVE, FONTE, VERT, VERT_B = (176, 177, 174), (59, 74, 71), (84, 128, 64), (70, 100, 62)
HAIE, ZINC, VITRE, BOIS, KIOSQUE = (72, 94, 46), (128, 140, 150), (44, 52, 58), (104, 90, 72), (66, 98, 78)


def geo(e): return e.get('s') or e.get('l') or [e['p']]


def centre(e):
    g = geo(e); return (sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g))


def net(pts):
    """Sommets sans doublon consécutif ni fermeture répétée."""
    r = []
    for p in pts:
        if not r or math.dist(p, r[-1]) > 0.05: r.append((float(p[0]), float(p[1])))
    if len(r) > 1 and math.dist(r[0], r[-1]) < 0.05: r.pop()
    return r


def aire_s(p): return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2


def dedans(p, x, y):
    r = False
    for i in range(len(p)):
        (xa, ya), (xb, yb) = p[i], p[(i + 1) % len(p)]
        if (ya > y) != (yb > y) and x < xa + (y - ya) * (xb - xa) / (yb - ya): r = not r
    return r


def oreilles(p):
    """Triangulation d'un polygone simple (indices), par oreilles."""
    idx = list(range(len(p)))
    if aire_s(p) < 0: idx.reverse()
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    tris, garde = [], 0
    while len(idx) > 3 and garde < 4000:
        garde += 1; fait = False
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]; A, B, C = p[a], p[b], p[c]
            if cr(A, B, C) <= 1e-9: continue
            if any(cr(A, B, p[q]) > -1e-9 and cr(B, C, p[q]) > -1e-9 and cr(C, A, p[q]) > -1e-9 for q in idx if q not in (a, b, c)): continue
            tris.append((a, b, c)); idx.pop(i); fait = True; break
        if not fait: idx.pop(0)
    if len(idx) == 3: tris.append(tuple(idx))
    return tris


def bandes(p, pas, x0, x1):
    """Le polygone en bandes [xm, ya, yb] de largeur `pas` (coupe au milieu de chaque bande)."""
    r = []
    for xm in np.arange(x0 + pas / 2, x1, pas):
        ys = sorted(ya + (xm - xa) * (yb - ya) / (xb - xa) for (xa, ya), (xb, yb) in zip(p, p[1:] + p[:1]) if (xa > xm) != (xb > xm))
        r += [(float(xm), a, b) for a, b in zip(ys[0::2], ys[1::2]) if b - a > 0.3]
    return r


class Volumes(Relief):
    """Volumes du jardin : pas d'ombre portée cuite sur eux (leurs occulteurs en bandes les ombreraient eux-mêmes). Une face
    verticale qui tourne le dos au soleil est réchauffée et éclaircie : le gravier clair lui renvoie sa lumière, et sans cela
    la pierre à l'ombre tirait sur l'ardoise."""
    def __init__(self): super().__init__(None)

    def plan(self, pts, c, vers=None, k=1.0):
        a, b, d = pts[0], pts[1], pts[2]
        u = [b[i] - a[i] for i in range(3)]; v = [d[i] - a[i] for i in range(3)]
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); m = math.sqrt(sum(q * q for q in n)) or 1.0
        if vers is not None and sum(n[i] * vers[i] for i in range(3)) < 0: m = -m
        nl = sum(n[i] / m * VERS_SOLEIL[i] for i in range(3))
        if nl < 0.05 and abs(n[2] / m) < 0.5:
            c = [x * f * k for x, f in zip(lin(c) if not isinstance(c, list) else c, (1.5, 1.38, 1.18))]; k = 1.0
        super().plan(pts, c, vers, k)


class FeuilleJardin(Feuille):
    """Feuille de sol du jardin : même format que celle de la place (zones_outils.Feuille), posée autrement. Le jardin
    (533 × 330 m) a les proportions de la feuille tournée d'un quart de tour : u court le long de y, v le long de x, à
    1,55 fois l'échelle de la place (0,33 m par texel ; le grain du shader, lu dans les UV, grossit d'autant)."""
    X0, X1, Y0, Y1 = 100.0, 633.0, -165.0, 165.0

    def __init__(self, fond):
        self.LX, self.LY = self.Y1 - self.Y0, self.X1 - self.X0          # étendues le long de W et de H (pour `bruit`)
        self.x = np.broadcast_to((self.X0 + (np.arange(self.H) + 0.5) / self.H * self.LY)[:, None], (self.H, self.W)).copy()
        self.y = np.broadcast_to(self.Y0 + (np.arange(self.W) + 0.5) / self.W * self.LX, (self.H, self.W)).copy()
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond
        self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 2] = 255
        self.ombre = np.zeros((self.H, self.W))

    def uv(self, x, y): return ((y - self.Y0) / self.LX, (x - self.X0) / self.LY)

    def px(self, x, y, k=1): return ((y - self.Y0) / self.LX * self.W * k, (x - self.X0) / self.LY * self.H * k)

    def part(self, polys, k=3):
        """Part de chaque texel couverte par les polygones (0 à 1), tracée `k` fois plus fin puis moyennée."""
        im = Image.new('L', (self.W * k, self.H * k), 0); d = ImageDraw.Draw(im)
        for p in polys:
            if len(p) >= 3: d.polygon([self.px(x, y, k) for x, y in p], fill=255)
        return np.asarray(im.resize((self.W, self.H), Image.BOX), float) / 255

    def peindre(self, part, c, force=1.0):
        self.rgb += (np.asarray(c, float) - self.rgb) * (part * force)[..., None]


def construire(d):
    """`d` : le relevé (releves.py). Rend (sim, vie, mailles, textures, matériaux, instances, comptes)."""
    r = np.random.RandomState(192)
    P_ter = [net(a['s']) for a in d['aires'] if a.get('name') in ('Terrasse du Jeu de Paume', "Terrasse de l'Orangerie")]
    assert len(P_ter) == 2
    en_zone = lambda p, m=0.0: X_PLACE - 3 < p[0] < X_FIN + m and -170 < p[1] < 172
    sur_ter = lambda x, y: any(dedans(p, x, y) for p in P_ter) or y < Y_SUD - 0.6
    en_jeu = lambda x, y, m=0.0: any(a + m <= x <= c - m and b + m <= y <= e - m for a, b, c, e in AIRE) and not sur_ter(x, y)

    # hauteur du dessus d'une terrasse : les fers à cheval descendent de la terrasse (x = 148) au jardin (x = 198)
    def haut(x, y): return H_TER * min(1.0, max(0.0, (198.0 - x) / 50.0)) if x > 143 and abs(y) < 49.5 else H_TER

    # ------------------------------------------------------------------ occulteurs : terrasses, pavillons, mur du sud
    O = Ombres(); solides = []
    def solide(x, y, hw, hh, tag, z, ca=None, sa=None):
        s = {'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z}
        if ca is not None: s['ca'], s['sa'] = round(ca, 4), round(sa, 4)
        solides.append(s)
    for p in P_ter:
        for xm, a, b in bandes(p, 4.0, 104.0, 272.0): O.boite(xm - 2, a, xm + 2, b, 0, (haut(xm, (a + b) / 2) + H_PAR) if haut(xm, (a + b) / 2) > 0.5 else 0.3)
        for xm, a, b in bandes(p, 2.0, 108.0, 272.0):                           # emprise pleine, en retrait des murs tournés qui la bordent
            a, b = max(a, Y_SUD - 1), min(b, Y_NORD + 1)
            if b - a > 1.6: solide(xm, (a + b) / 2, 1.0, (b - a) / 2 - 0.7, 'zone-terrasse', 4.3)
    BAT = {'jeu': (137.0, 120.5, 220.0, 135.0), 'orangerie': (132.5, -130.6, 236.0, -115.0)}
    for x0, y0, x1, y1 in BAT.values(): O.boite(x0, y0, x1, y1, H_TER, H_TER + 8.0); O.boite(x0 + 3, y0 + 3, x1 - 3, y1 - 3, H_TER + 8, H_TER + 10)
    O.boite(257.0, Y_SUD - 26, X_FIN + 40, Y_SUD - 0.6, 0, H_TER + H_PAR)

    T = Volumes()                           # pierre : terrasses, murs, bassins, pavillons
    F = Volumes()                           # bois, fonte, haies, clôtures
    # ------------------------------------------------------------------ terrasses : murs, parapets, dessus
    def mur(a, b, n, za, zb, parapet=True):
        """Mur de a à b (normale n vers le jardin), haut de za en a et zb en b ; socle, corps, parapet à panneaux."""
        L = math.dist(a, b)
        if L < 0.05: return
        Pt = lambda s, z, dn=0.0: (a[0] + (b[0] - a[0]) * s / L + n[0] * dn, a[1] + (b[1] - a[1]) * s / L + n[1] * dn, z)
        Z = lambda s: za + (zb - za) * s / L
        if max(za, zb) > 0.05:
            k = min(0.7, za, zb) if min(za, zb) > 0.05 else 0.0
            if k > 0: T.plan([Pt(0, 0, 0.06), Pt(L, 0, 0.06), Pt(L, k, 0.06), Pt(0, k, 0.06)], SOCLE, n)
            T.plan([Pt(0, k), Pt(L, k), Pt(L, zb), Pt(0, za)], PIERRE, n)
        if not parapet: return
        T.plan([Pt(0, za, 0.05), Pt(L, zb, 0.05), Pt(L, zb + 0.16, 0.05), Pt(0, za + 0.16, 0.05)], PIERRE_B, n)
        T.plan([Pt(0, za + H_PAR - 0.16, 0.08), Pt(L, zb + H_PAR - 0.16, 0.08), Pt(L, zb + H_PAR, 0.08), Pt(0, za + H_PAR, 0.08)], PIERRE_B, n)
        T.plan([Pt(0, za + H_PAR, 0.08), Pt(L, zb + H_PAR, 0.08), Pt(L, zb + H_PAR, -0.3), Pt(0, za + H_PAR, -0.3)], PIERRE_B, (0, 0, 1))
        nb = max(1, round(L / 3.2)); pas = L / nb; pil = min(0.45, pas * 0.3)
        for i in range(nb):
            s0, s1, s2 = i * pas, i * pas + pil, (i + 1) * pas
            T.plan([Pt(s0, Z(s0) + 0.16, 0.05), Pt(s1, Z(s1) + 0.16, 0.05), Pt(s1, Z(s1) + H_PAR - 0.16, 0.05), Pt(s0, Z(s0) + H_PAR - 0.16, 0.05)], PIERRE_B, n)
            T.plan([Pt(s1, Z(s1) + 0.16, -0.06), Pt(s2, Z(s2) + 0.16, -0.06), Pt(s2, Z(s2) + H_PAR - 0.16, -0.06), Pt(s1, Z(s1) + H_PAR - 0.16, -0.06)], BALUSTRE, n)
    for p in P_ter:
        sens = 1 if aire_s(p) > 0 else -1
        for a, b in zip(p, p[1:] + p[:1]):
            L = math.dist(a, b)
            if L < 0.05: continue
            n = (sens * (b[1] - a[1]) / L, -sens * (b[0] - a[0]) / L, 0)
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if (m[0] < 120 and n[0] < -0.5) or abs(m[1]) > 148 or not (104 < m[0] < 275): continue      # faces vers la place ou hors du jardin
            mur(a, b, n, haut(*a), haut(*b))
            if L > 1.2 and Y_SUD - 2 < m[1] < Y_NORD + 2:                           # mur tourné, 0,5 m d'épaisseur, en dedans de la terrasse
                solide(m[0] - n[0] * 0.25, m[1] - n[1] * 0.25, L / 2 + 0.1, 0.25, 'zone-terrasse', max(haut(*a), haut(*b)) + H_PAR, (b[0] - a[0]) / L, (b[1] - a[1]) / L)
        for i, j, k in oreilles(p):
            T.plan([(p[q][0], p[q][1], haut(*p[q])) for q in (i, j, k)], GRAVIER, (0, 0, 1))
        # escalier du jardin à la terrasse, dans son renfoncement (x 236–254) : sept marches, fermé par une lisse
        s = 1 if p[0][1] > 0 else -1
        for i in range(7):
            ya, yb = s * (92.0 + i), s * (99.5); z = (i + 1) * H_TER / 7
            T.bloc(241.2, min(ya, yb), 248.0, max(ya, yb), z - H_TER / 7, z, PIERRE_B, 'hs' if s > 0 else 'hn')
        F.bloc(236.3, s * 91.2 - 0.04, 253.4, s * 91.2 + 0.04, 0.95, 1.05, FONTE, 'hsn')
        for x in (236.3, 241.0, 248.2, 253.4): F.prisme(x, s * 91.2, 0.05, 0.05, 0, 1.05, 4, FONTE)
    # mur de la terrasse du Bord de l'Eau, tout droit le long de l'aire ; muret et haie des Feuillants ; clôture de l'est
    mur((257.0, Y_SUD - 0.6), (X_FIN, Y_SUD - 0.6), (0, 1, 0), H_TER, H_TER)
    T.bloc(271.0, Y_NORD + 0.3, X_FIN, Y_NORD + 0.75, 0, 0.9, PIERRE, 'hs'); F.bloc(271.0, Y_NORD + 0.9, X_FIN, Y_NORD + 2.1, 0, 2.3, HAIE, 'hs')
    for y0, y1 in ((Y_SUD, -13.5), (13.5, Y_NORD)):                               # treillage vert à deux lisses, poteaux tous les 3 m
        for z in (0.55, 1.05): F.bloc(X_JEU + 0.55, y0, X_JEU + 0.63, y1, z - 0.05, z + 0.05, VERT_B, 'hoe')
        for y in np.arange(y0, y1 + 0.1, 3.0): F.prisme(X_JEU + 0.59, float(y), 0.05, 0.05, 0, 1.15, 4, VERT_B)
    # dos des deux piles de la grille (le mur de la place n'a pas de face vers le jardin depuis T256)
    for cx, cy in ((108.3, -15.6), (109.1, 16.3)):
        T.bloc(cx - 1.3, cy - 1.3, cx + 1.3, cy + 1.3, 0, 4.1, PIERRE_B, 'sne'); T.bloc(cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5, 4.1, 4.4, PIERRE_B, 'hbsne')
        solide(cx, cy, 1.3, 1.3, 'zone-pile', 4.4)

    # ------------------------------------------------------------------ pavillons jumeaux sur les terrasses (Jeu de Paume, Orangerie)
    for nom, (x0, y0, x1, y1) in BAT.items():
        z0, z1 = H_TER, H_TER + 8.0
        T.bloc(x0, y0, x1, y1, z0, z1, PIERRE_B, 'snoe'); T.bloc(x0 - 0.4, y0 - 0.4, x1 + 0.4, y1 + 0.4, z1, z1 + 0.6, PIERRE_B, 'bsnoe')
        ym, c = (y0 + y1) / 2, 4.5                                                # toit à quatre pans, faîte à 3 m
        T.plan([(x0 - 0.4, y0 - 0.4, z1 + 0.6), (x1 + 0.4, y0 - 0.4, z1 + 0.6), (x1 - c, ym, z1 + 3.2), (x0 + c, ym, z1 + 3.2)], ZINC, (0, -1, 1))
        T.plan([(x0 - 0.4, y1 + 0.4, z1 + 0.6), (x1 + 0.4, y1 + 0.4, z1 + 0.6), (x1 - c, ym, z1 + 3.2), (x0 + c, ym, z1 + 3.2)], ZINC, (0, 1, 1))
        for x, cx in ((x0 - 0.4, x0 + c), (x1 + 0.4, x1 - c)): T.plan([(x, y0 - 0.4, z1 + 0.6), (x, y1 + 0.4, z1 + 0.6), (cx, ym, z1 + 3.2)], ZINC, (x - cx, 0, 1))
        nb = round((x1 - x0 - 8) / 4.6); pas = (x1 - x0 - 8) / nb
        for i in range(nb):                                                       # hautes baies en plein cintre, sur les deux longs côtés
            xa = x0 + 4 + i * pas + (pas - 2.3) / 2; xb = xa + 2.3
            for y, sy in ((y0 - 0.05, -1), (y1 + 0.05, 1)):
                T.plan([(xa, y, z0 + 1.0), (xb, y, z0 + 1.0), (xb, y, z0 + 5.6), (xa, y, z0 + 5.6)], VITRE, (0, sy, 0))
                T.plan([(xa, y, z0 + 5.6), (xb, y, z0 + 5.6), (xb - 0.5, y, z0 + 6.6), (xa + 0.5, y, z0 + 6.6)], VITRE, (0, sy, 0))
        for x, sx in ((x0 - 0.05, -1), (x1 + 0.05, 1)):                           # petits côtés : grande arcade, fronton
            T.plan([(x, ym - 2.4, z0 + 0.4), (x, ym + 2.4, z0 + 0.4), (x, ym + 2.4, z0 + 5.4), (x, ym - 2.4, z0 + 5.4)], VITRE, (sx, 0, 0))
            T.plan([(x, ym - 2.4, z0 + 5.4), (x, ym + 2.4, z0 + 5.4), (x, ym + 1.0, z0 + 6.8), (x, ym - 1.0, z0 + 6.8)], VITRE, (sx, 0, 0))
            T.plan([(x - sx * 0.3, y0 - 0.4, z1 + 0.6), (x - sx * 0.3, y1 + 0.4, z1 + 0.6), (x - sx * 0.3, ym, z1 + 2.6)], PIERRE_B, (sx, 0, 0))

    # ------------------------------------------------------------------ bassins : margelle de pierre, eau, solides
    eau = Maille({'position': 3, 'normal': 3, 'uv': 2})
    def bassin(poly, h, large):
        poly = net(poly); cx, cy = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        ext = [(cx + (x - cx) * (1 + large / math.dist((x, y), (cx, cy))), cy + (y - cy) * (1 + large / math.dist((x, y), (cx, cy)))) for x, y in poly]
        for i in range(len(poly)):
            j = (i + 1) % len(poly); a, b, A, B = poly[i], poly[j], ext[i], ext[j]
            T.plan([(a[0], a[1], h), (b[0], b[1], h), (B[0], B[1], h), (A[0], A[1], h)], PIERRE_B, (0, 0, 1))
            T.plan([(A[0], A[1], 0), (B[0], B[1], 0), (B[0], B[1], h), (A[0], A[1], h)], PIERRE, ((A[0] + B[0]) / 2 - cx, (A[1] + B[1]) / 2 - cy, 0))
            eau.face([(cx, cy, h - 0.07), (a[0], a[1], h - 0.07), (b[0], b[1], h - 0.07)], (0, 0, 1), uv=[(cx / 9, cy / 9), (a[0] / 9, a[1] / 9), (b[0] / 9, b[1] / 9)])
        return ext
    octo = next(net(b['s']) for b in d['bassins'] if 'Octogonal' in b.get('name', ''))
    octo_ext = bassin(octo, 0.16, 0.85)
    xs, ys = [p[0] for p in octo_ext], [p[1] for p in octo_ext]; ocx, ocy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    hx, hy = (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2; pan = min(abs(p[1]) for p in octo_ext)
    for kx, ky in ((1.0, pan / hy), (pan / hx + (1 - pan / hx) * 0.5, pan / hy + (1 - pan / hy) * 0.5), (1 - (1 - pan / hx) * 1.0 if False else (hx - (hy - pan)) / hx, 1.0)):
        solide(ocx, ocy, hx * kx, hy * ky, 'zone-bassin', 0.2)
    for b in d['bassins']:
        if 'Exèdre' in b.get('name', ''):
            e = bassin(b['s'], 0.12, 0.45); xs, ys = [p[0] for p in e], [p[1] for p in e]
            solide((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (max(xs) - min(xs)) / 2 - 1.5, (max(ys) - min(ys)) / 2 - 0.8, 'zone-bassin', 0.2)
    for m in d['murs']:                                                          # bancs de pierre courbes des exèdres
        g = net(geo(m))
        if all(505 < p[0] < 525 and 28 < abs(p[1]) < 48 for p in g):
            for a, b in zip(g, g[1:]):
                L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L)
                for sg in (1, -1):
                    T.plan([(a[0] + n[0] * 0.25 * sg, a[1] + n[1] * 0.25 * sg, 0), (b[0] + n[0] * 0.25 * sg, b[1] + n[1] * 0.25 * sg, 0), (b[0] + n[0] * 0.25 * sg, b[1] + n[1] * 0.25 * sg, 1.1), (a[0] + n[0] * 0.25 * sg, a[1] + n[1] * 0.25 * sg, 1.1)], PIERRE_B, (n[0] * sg, n[1] * sg, 0))
                T.plan([(a[0] + n[0] * 0.25, a[1] + n[1] * 0.25, 1.1), (b[0] + n[0] * 0.25, b[1] + n[1] * 0.25, 1.1), (b[0] - n[0] * 0.25, b[1] - n[1] * 0.25, 1.1), (a[0] - n[0] * 0.25, a[1] - n[1] * 0.25, 1.1)], PIERRE_B, (0, 0, 1))
                if L > 0.8: solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2 + 0.1, 0.3, 'zone-muret', 1.1, (b[0] - a[0]) / L, (b[1] - a[1]) / L)

    # ------------------------------------------------------------------ kiosques : buvettes des bosquets, deux échoppes à l'entrée
    def kiosque(x0, y0, x1, y1, vers, raye=False):
        F.bloc(x0, y0, x1, y1, 0, 2.7, KIOSQUE, 'snoe'); F.bloc(x0 - 0.7, y0 - 0.7, x1 + 0.7, y1 + 0.7, 2.7, 2.85, ZINC, 'hbsnoe')
        F.prisme((x0 + x1) / 2, (y0 + y1) / 2, min(x1 - x0, y1 - y0) * 0.55, 0.0, 2.85, 3.7, 4, ZINC, rot=math.pi / 4)
        ya = y1 if vers > 0 else y0
        F.plan([(x0 + 0.5, ya + vers * 0.02, 1.0), (x1 - 0.5, ya + vers * 0.02, 1.0), (x1 - 0.5, ya + vers * 0.02, 2.2), (x0 + 0.5, ya + vers * 0.02, 2.2)], (30, 36, 34), (0, vers, 0))
        nb = 6 if raye else 1
        for i in range(nb):                                                       # auvent, rayé gris et blanc à l'entrée
            xa, xb = x0 + (x1 - x0) * i / nb, x0 + (x1 - x0) * (i + 1) / nb
            F.plan([(xa, ya, 2.6), (xb, ya, 2.6), (xb, ya + vers * 1.1, 2.2), (xa, ya + vers * 1.1, 2.2)], ((226, 224, 216) if i % 2 else (150, 152, 150)) if raye else (168, 52, 44), (0, vers, 1))
        solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-kiosque', 3.0)
    for b in d['batiments']:
        g = net(b['s']); xs, ys = [p[0] for p in g], [p[1] for p in g]
        if len(g) == 4 and 300 < min(xs) and max(xs) < X_JEU and max(xs) - min(xs) < 12 and en_jeu(sum(xs) / 4, sum(ys) / 4):
            kiosque(min(xs), min(ys), max(xs), max(ys), -1 if sum(ys) > 0 else 1)
    for s in (-1, 1): kiosque(123.0, s * 13.3 - 0.9, 125.8, s * 13.3 + 0.9, -s, True)

    # ------------------------------------------------------------------ haies basses : contours des roseraies et des carrés
    n_haies = 0
    for hz in d['haies']:
        g = net(geo(hz)); xs, ys = [p[0] for p in g], [p[1] for p in g]
        if not (len(g) >= 2 and all(en_zone(p) for p in g) and max(xs) < X_JEU and en_jeu(sum(xs) / len(g), sum(ys) / len(g))): continue
        ferme = 's' in hz; segs = list(zip(g, g[1:] + (g[:1] if ferme else [])))
        if sum(math.dist(a, b) for a, b in segs) < 12: continue
        n_haies += 1
        for a, b in segs:
            L = math.dist(a, b)
            if L < 0.6: continue
            n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); e = 0.45
            q = lambda p, sg, z: (p[0] + n[0] * e * sg, p[1] + n[1] * e * sg, z)
            for sg in (1, -1): F.plan([q(a, sg, 0), q(b, sg, 0), q(b, sg, 0.8), q(a, sg, 0.8)], HAIE, (n[0] * sg, n[1] * sg, 0))
            F.plan([q(a, 1, 0.8), q(b, 1, 0.8), q(b, -1, 0.8), q(a, -1, 0.8)], HAIE, (0, 0, 1), 1.12)
            if L > 1.5: solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.45, 'zone-haie', 0.8, (b[0] - a[0]) / L, (b[1] - a[1]) / L)

    # ------------------------------------------------------------------ modèles d'instances (repère local, tournés vers +x)
    def modele(nom, mat, fab):
        m = Volumes(); fab(m); return dict(nom=nom, mat=mat, m=m, modele=True)
    def fig_debout(m):
        m.bloc(-0.55, -0.55, 0.55, 0.55, 0, 0.25, PIERRE, 'hsnoe'); m.bloc(-0.42, -0.42, 0.42, 0.42, 0.25, 1.35, PIERRE_B, 'snoe'); m.bloc(-0.5, -0.5, 0.5, 0.5, 1.35, 1.5, PIERRE_B, 'hbsnoe')
        m.prisme(0, 0, 0.3, 0.2, 1.5, 2.55, 6, MARBRE); m.prisme(0.02, 0, 0.2, 0.3, 2.55, 3.15, 6, MARBRE); m.prisme(0.02, 0, 0.3, 0.1, 3.15, 3.3, 6, MARBRE)
        m.prisme(0.05, 0, 0.12, 0.13, 3.3, 3.5, 5, MARBRE); m.prisme(0.05, 0, 0.13, 0.0, 3.5, 3.62, 5, MARBRE)
        m.bloc(0.05, 0.28, 0.2, 0.42, 2.3, 3.1, MARBRE, 'hbsnoe'); m.bloc(-0.1, -0.44, 0.35, -0.3, 2.75, 2.9, MARBRE, 'hbsnoe')
    def fig_couchee(m):
        m.bloc(-1.5, -0.7, 1.5, 0.7, 0, 1.0, PIERRE_B, 'snoe'); m.bloc(-1.6, -0.8, 1.6, 0.8, 1.0, 1.15, PIERRE_B, 'hbsnoe')
        m.bloc(-1.2, -0.32, 0.2, 0.32, 1.15, 1.6, MARBRE, 'hsnoe'); m.prisme(0.55, 0, 0.36, 0.28, 1.15, 2.05, 6, MARBRE); m.prisme(0.62, 0, 0.3, 0.1, 2.05, 2.2, 6, MARBRE)
        m.prisme(0.66, 0, 0.13, 0.13, 2.2, 2.42, 5, MARBRE); m.prisme(0.66, 0, 0.13, 0.0, 2.42, 2.55, 5, MARBRE); m.bloc(-0.5, -0.36, -0.1, 0.36, 1.6, 1.85, MARBRE, 'hsnoe')
    def vase(m):
        m.bloc(-0.45, -0.45, 0.45, 0.45, 0, 1.2, PIERRE_B, 'snoe'); m.bloc(-0.52, -0.52, 0.52, 0.52, 1.2, 1.32, PIERRE_B, 'hbsnoe')
        m.prisme(0, 0, 0.16, 0.12, 1.32, 1.55, 6, MARBRE); m.prisme(0, 0, 0.12, 0.36, 1.55, 2.0, 8, MARBRE); m.prisme(0, 0, 0.36, 0.3, 2.0, 2.3, 8, MARBRE); m.prisme(0, 0, 0.3, 0.36, 2.3, 2.38, 8, MARBRE, True)
    def lampe(m):
        m.prisme(0, 0, 0.2, 0.15, 0, 0.3, 6, FONTE); m.prisme(0, 0, 0.11, 0.08, 0.3, 1.0, 6, FONTE); m.prisme(0, 0, 0.065, 0.05, 1.0, 3.55, 5, FONTE)
        m.prisme(0, 0, 0.12, 0.12, 3.55, 3.64, 5, FONTE); m.prisme(0, 0, 0.14, 0.25, 3.64, 4.12, 4, (236, 228, 200), rot=math.pi / 4)
        m.prisme(0, 0, 0.31, 0.0, 4.12, 4.42, 4, FONTE, rot=math.pi / 4)
    def banc(m):
        m.bloc(-0.25, -0.9, 0.2, 0.9, 0.4, 0.46, VERT_B, 'hbsnoe'); m.bloc(-0.3, -0.9, -0.24, 0.9, 0.5, 0.92, VERT_B, 'hsnoe')
        for y in (-0.8, 0.8): m.bloc(-0.28, y - 0.04, 0.18, y + 0.04, 0, 0.4, FONTE, 'snoe')
    def banc_pierre(m): m.bloc(-0.25, -0.9, 0.25, 0.9, 0, 0.45, PIERRE_B, 'hsnoe')
    def chaise(m):
        m.bloc(-0.21, -0.22, 0.21, 0.22, 0.4, 0.44, VERT, 'hbsnoe'); m.bloc(-0.25, -0.22, -0.21, 0.22, 0.44, 0.86, VERT, 'hsnoe')
        for x, y in ((-0.19, -0.2), (-0.19, 0.2), (0.19, -0.2), (0.19, 0.2)): m.prisme(x, y, 0.022, 0.022, 0, 0.4, 3, VERT)
    def caisse(m):
        m.bloc(-0.55, -0.55, 0.55, 0.55, 0, 1.0, (90, 124, 85), 'hsnoe')
        for x, y in ((-0.55, -0.55), (-0.55, 0.55), (0.55, -0.55), (0.55, 0.55)): m.prisme(x, y, 0.07, 0.07, 0, 1.18, 4, (70, 100, 68), True)
        m.prisme(0, 0, 0.06, 0.05, 1.0, 1.75, 4, (96, 84, 68)); m.prisme(0, 0, 0.32, 0.8, 1.7, 2.4, 6, (79, 89, 57)); m.prisme(0, 0, 0.8, 0.28, 2.4, 3.2, 6, (92, 104, 64), True)
    def tronc(m): m.prisme(0, 0, 0.42, 0.26, 0, 0.6, 6, BOIS); m.prisme(0, 0, 0.26, 0.2, 0.6, 5.2, 6, BOIS)
    modeles = [modele('tronc', 'vcFlat', tronc), modele('fig-debout', 'vcFlatP', fig_debout), modele('fig-couchee', 'vcFlatP', fig_couchee), modele('vase', 'vcFlatP', vase), modele('banc-pierre', 'vcFlatP', banc_pierre),
               modele('lampe', 'vcFlat', lampe), modele('banc', 'vcFlat', banc), modele('chaise', 'vcFlat', chaise), modele('caisse', 'vcFlat', caisse)]
    poses = {m['nom']: [] for m in modeles}; mobilier = []; pris = []
    def libre(x, y, ray): return all((x - a) ** 2 + (y - b) ** 2 > (ray + c) ** 2 for a, b, c in pris)
    def poser(nom, x, y, rot, ray, z, tag, ech=1.0, z0=0.0, genre=None, boite=None):
        poses[nom] += [x, z0, -y, rot, ech]; pris.append((x, y, ray))
        hw, hh = boite or (ray, ray); solide(x, y, hw, hh, tag, z)
        if genre: mobilier.append([genre, round(x, 2), round(y, 2), round(rot, 2)])

    # statues et vases : chaque œuvre du relevé dans l'aire ; les groupes couchés au pied des fers à cheval
    n_fig = 0
    for x, y in sorted(centre(o) for o in d['oeuvres']):
        if not en_jeu(x, y, 0.8) or not libre(x, y, 0.8): continue
        vers = math.atan2(-y, 245.0 - x) if x < 300 else (math.pi / 2 if y < 0 else -math.pi / 2)   # tournée vers le bassin, puis vers l'allée
        if x < 210 and abs(y) < 40: poser('fig-couchee', x, y, vers + math.pi / 2, 0.9, 2.5, 'zone-statue', boite=(1.1, 1.1))
        elif n_fig % 5 == 4: poser('vase', x, y, 0.0, 0.55, 2.4, 'zone-statue')
        else: poser('fig-debout', x, y, vers, 0.6, 3.6, 'zone-statue')
        n_fig += 1
    for x, y in sorted(centre(l) for l in d['lampes']):
        if en_jeu(x, y, 0.4) and libre(x, y, 0.3): poser('lampe', x, y, 0.0, 0.16, 4.4, 'zone-reverbere', genre='reverbere')
    for b in d['bancs']:
        x, y = centre(b)
        if not en_jeu(x, y, 0.9) or not libre(x, y, 0.9): continue
        long_x = abs(y) > 100 or abs(y) < 22                                      # le long des allées est–ouest, sinon nord–sud
        rot = (math.pi / 2 if y < 0 else -math.pi / 2) if long_x else (0.0 if x < 430 else math.pi)
        poser('banc-pierre' if b.get('material') == 'stone' or b.get('backrest') == 'no' else 'banc', x, y, rot, 0.5, 0.9, 'zone-banc', genre='banc', boite=(0.9, 0.3) if long_x else (0.3, 0.9))
    # chaises vertes : un rang tourné vers l'eau autour de l'octogone, par petits groupes ; quelques-unes aux exèdres
    oc = net(octo); ctr = (sum(p[0] for p in oc) / len(oc), sum(p[1] for p in oc) / len(oc))
    for a, b in zip(oc, oc[1:] + oc[:1]):
        L = math.dist(a, b); n = ((a[0] + b[0]) / 2 - ctr[0], (a[1] + b[1]) / 2 - ctr[1]); nn = math.hypot(*n); n = (n[0] / nn, n[1] / nn)
        s = 1.2
        while s < L - 1.0:
            if r.rand() < 0.2: s += 2.5 + r.rand() * 2; continue
            dn = 3.0 + r.rand() * 0.5; x, y = a[0] + (b[0] - a[0]) * s / L + n[0] * dn, a[1] + (b[1] - a[1]) * s / L + n[1] * dn
            if libre(x, y, 0.4): poser('chaise', x, y, math.atan2(-n[1], -n[0]) + (r.rand() - 0.5) * 0.5, 0.27, 0.86, 'zone-chaise')
            s += 0.75 + r.rand() * 0.5
    for sy in (-1, 1):
        for k in range(9):
            x, y = 560.0 + r.rand() * 2.0, sy * (31.5 + k * 1.5 + r.rand() * 0.3)
            if libre(x, y, 0.4): poser('chaise', x, y, math.pi + (r.rand() - 0.5) * 0.6, 0.27, 0.86, 'zone-chaise')
    # arbres : ceux du relevé, puis les alignements sans arbre isolé (un tous les 5,7 m)
    arbres = [centre(a) for a in d['arbres'] if en_zone(centre(a))]
    grille = {}
    def proche(x, y, dmin):
        return any((x - a) ** 2 + (y - b) ** 2 < dmin * dmin for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in grille.get((int(x // 4) + i, int(y // 4) + j), ()))
    for x, y in arbres: grille.setdefault((int(x // 4), int(y // 4)), []).append((x, y))
    for al in d['alignements']:
        g = net(geo(al))
        for a, b in zip(g, g[1:]):
            L = math.dist(a, b); nb = max(1, round(L / 5.7))
            for i in range(nb + 1):
                x, y = a[0] + (b[0] - a[0]) * i / nb, a[1] + (b[1] - a[1]) * i / nb
                if en_zone((x, y)) and not proche(x, y, 3.2): arbres.append((x, y)); grille.setdefault((int(x // 4), int(y // 4)), []).append((x, y))
    # caisses d'orangers : deux lignes après la grille, deux blocs entre l'octogone et les bosquets (hors relevé : placées d'après les photos)
    for s in (-1, 1):
        for x in (114.0, 119.0, 129.5, 134.5): poser('caisse', x, s * 10.6, 0.0, 0.6, 1.2, 'zone-caisse') if libre(x, s * 10.6, 0.6) else None
        for x in (286.0, 292.5):
            for y in np.arange(42.0, 86.0, 6.5):
                if en_jeu(x, s * float(y), 1) and libre(x, s * float(y), 0.9) and not proche(x, s * float(y), 2.4): poser('caisse', x, s * float(y), 0.0, 0.6, 1.2, 'zone-caisse')
    for y in np.arange(-10.5, 11.0, 3.5): poser('caisse', X_JEU - 0.9, float(y), 0.0, 0.6, 1.2, 'zone-caisse')     # ferment l'allée au bout de l'aire
    inst, groupes, n_arbres = [], {}, [0, 0, 0]
    for x, y in arbres:
        jeune = abs(y) < 11.5 and x > 295                                         # Grande Allée, replantée
        if en_jeu(x, y) and x < X_JEU - 1:
            if not libre(x, y, 0.5): continue
            h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100
            ech = (0.46 + 0.08 * h) if jeune else (0.62 + 0.08 * h) if y > 113 else (0.92 + 0.16 * h)
            # au cœur d'un bosquet (sept voisins à moins de 8,5 m) : l'image seule et un tronc du paquet ; l'arbre entier de la place le long des allées
            coeur = not jeune and sum(1 for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2) for a, b in grille.get((int(x // 4) + i, int(y // 4) + j), ()) if (x - a) ** 2 + (y - b) ** 2 < 72.25) >= 7
            if coeur: groupes.setdefault((ARBRE_LOIN, 10 + int(x // 170), y > 0), []).extend([x, 0.0, -y, 0.0, ech]); poses['tronc'] += [x, 0.0, -y, h * 6.283, ech]; n_arbres[2] += 1
            else: groupes.setdefault((ARBRE, int(x // 170), y > 0), []).extend([x, 0.0, -y, h * 6.283, ech])
            solide(x, y, 0.16 if jeune else 0.3, 0.16 if jeune else 0.3, 'zone-arbre', 3.0); pris.append((x, y, 0.3)); n_arbres[0] += 1
        elif X_PLACE + 4 < x:
            z = H_TER if sur_ter(x, y) else 0.0
            if z and any(a - 1 < x < c + 1 and b - 1 < y < e + 1 for a, b, c, e in BAT.values()): continue
            groupes.setdefault((ARBRE_LOIN, int(x // 300), y > 0), []).extend([x, z, -y, 0.0, 0.5 if y < Y_SUD else 0.66]); n_arbres[1] += 1
    for (mod, kx, ky), v in sorted(groupes.items()): inst.append(dict(nom='arbres-%s-%d%s' % ('pres' if mod == ARBRE else 'loin', kx, 'n' if ky else 's'), modele=mod, poses=v))
    for m in modeles:
        if poses[m['nom']]: inst.append(dict(nom='i-' + m['nom'], modele=m['nom'], mat=m['mat'], poses=poses[m['nom']]))

    # ------------------------------------------------------------------ feuille de sol : gravier clair, pelouses, massifs, ombres cuites
    Fe = FeuilleJardin(GRAVIER)
    dans_zone = lambda e: all(X_PLACE - 6 < p[0] < Fe.X1 + 30 and Fe.Y0 - 20 < p[1] < Fe.Y1 + 20 for p in geo(e))
    seuil = Fe.rect(X_PLACE - 1, -16.5, 121.0, 16.5)
    Fe.rgb[seuil] = PAVE; Fe.masque[seuil] = (0, 255, 0, 0)                      # seuil de pavés de granit
    # sol nu sous les bosquets : chaque arbre adulte de l'aire teinte la terre autour de lui
    im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im)
    for x, y in arbres:
        if en_jeu(x, y) and not (abs(y) < 11.5 and x > 295): u, v = Fe.px(x, y); dr.ellipse([u - 13, v - 13, u + 13, v + 13], fill=255)
    Fe.peindre(np.asarray(im.filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(5)), float) / 255, TERRE, 0.8)
    pel = Fe.part([net(e['s']) for e in d['pelouses'] if dans_zone(e)])
    raies = 1 + 0.05 * np.sign(np.sin(Fe.y * math.pi / 1.6))                      # tonte en bandes
    Fe.rgb += (np.asarray(HERBE, float)[None, None, :] * raies[..., None] - Fe.rgb) * pel[..., None]
    fl = Fe.part([net(e['s']) for e in d['fleurs'] if dans_zone(e)])
    Fe.peindre(fl, (88, 112, 62))
    semis = r.rand(Fe.H, Fe.W); teintes = np.array([(214, 120, 150), (232, 226, 214), (150, 110, 180), (226, 196, 80)], float)
    for i in range(4):
        m = (fl > 0.6) & (semis > 0.62 + 0.095 * i) & (semis <= 0.62 + 0.095 * (i + 1)); Fe.rgb[m] = teintes[i]
    Fe.bruit(14.0, 0.035, 21)
    # ombres portées : volumes (rayon vers le soleil), puis couronnes des arbres (traînée de chaque couronne, trouée de soleil)
    util = Fe.x < X_FIN + 30
    Fe.ombre[util] = O.a_l_ombre(Fe.x[util], Fe.y[util], 0.0)
    im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im); kx, ky = Fe.W / Fe.LX, Fe.H / Fe.LY
    for x, y in arbres:
        if not en_zone((x, y), 25): continue
        jeune = abs(y) < 11.5 and x > 295; z = H_TER if sur_ter(x, y) else 0.0
        ech = 0.5 if jeune or y < Y_SUD else 0.66 if (z or y > 113) else 1.0
        za, zb, ray = z + 4.5 * ech, z + 8.5 * ech, 3.1 * ech
        a = Fe.px(x + SH[0] * SH[2] * za, y + SH[1] * SH[2] * za); b = Fe.px(x + SH[0] * SH[2] * zb, y + SH[1] * SH[2] * zb)
        dr.line([a, b], fill=255, width=max(2, round(2 * ray * (kx + ky) / 2)))
        for u, v in (a, b): dr.ellipse([u - ray * kx, v - ray * ky, u + ray * kx, v + ray * ky], fill=255)
    troue = np.asarray(Image.fromarray((r.rand(Fe.H // 3, Fe.W // 3) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
    couv = np.asarray(im, float) / 255 * (0.5 + 0.3 * troue)
    Fe.ombre = np.maximum(Fe.ombre, Fe.flou(couv))
    Fe.ombre = np.round(Fe.ombre * 24) / 24                                      # paliers : le paquet se comprime mieux, l'œil n'y voit rien
    plein, demi, masq = Fe.plans()
    if os.environ.get('APERCU'):                                                 # plan vu de dessus, pour relire le relevé (jamais versionné)
        vue = np.clip(Fe.rgb, 0, 255) * (1 - 0.62 * Fe.ombre[..., None]); im = Image.fromarray(vue.astype(np.uint8)); dr = ImageDraw.Draw(im)
        for q in solides:
            u, v = Fe.px(q['x'], q['y']); k = Fe.W / Fe.LX; dr.rectangle([u - q['hh'] * k, v - q['hw'] * k, u + q['hh'] * k, v + q['hw'] * k] if 'ca' not in q else [u - 1, v - 1, u + 1, v + 1], outline=(200, 40, 40) if q['tag'] != 'zone-arbre' else (40, 90, 30))
        for a, b, c, e in AIRE: dr.rectangle([Fe.px(a, b), Fe.px(c, e)], outline=(40, 60, 220))
        im.transpose(Image.ROTATE_90).save(os.environ['APERCU'])
        import zlib
        print('octets compressés : sol %d, sol-c %d, sol-m %d' % tuple(len(zlib.compress(t.tobytes(), 9)) for t in (plein, demi, masq)))
    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})
    xs = [X_PLACE] + [float(x) for x in np.arange(160.0, X_FIN, 55.0)] + [X_FIN]
    for xa, xb in zip(xs, xs[1:]):
        for ya, yb in ((-160.0, -55.0), (-55.0, 55.0), (55.0, 163.0)):
            sol.face([(xa, ya, 0), (xb, ya, 0), (xb, yb, 0), (xa, yb, 0)], (0, 0, 1), uv=[Fe.uv(xa, ya), Fe.uv(xb, ya), Fe.uv(xb, yb), Fe.uv(xa, yb)])

    mailles = [dict(nom='tuileries-sol', mat='z-sol', m=sol, ombre=1), dict(nom='tuileries-pierre', mat='vcFlatP', m=T),
               dict(nom='tuileries-mobilier', mat='vcFlat', m=F), dict(nom='tuileries-eau', mat=EAU, m=eau)] + modeles
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), rep=1, aniso=4),
                dict(nom='sol-m', l=Fe.W // 2, h=Fe.H // 2, c=4, data=masq.tobytes(), rep=1, aniso=1)]
    mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'})]
    boites = [[round((a + c) / 2, 2), round((b + e) / 2, 2), round((c - a) / 2, 2), round((e - b) / 2, 2)] for a, b, c, e in AIRE]
    sim = {'aire': boites, 'solides': solides, 'trottoirs': []}
    vie = {'gens': [], 'garees': [], 'mobilier': mobilier}
    comptes = {'arbres': n_arbres, 'statues': n_fig, 'haies': n_haies, 'solides': len(solides), 'instances': {i['nom']: len(i['poses']) // 5 for i in inst}}
    return sim, vie, mailles, textures, mats, inst, comptes


def charger():
    src = os.path.join(HERE, 'data', 'tuileries.json')
    if not os.path.exists(src): raise SystemExit('relevé absent : python3 tools/map/releves.py tuileries --dossier tools/map/data --fetch')
    return json.load(open(src, encoding='utf-8'))
