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
from PIL import Image, ImageDraw, ImageFilter
from zones_outils import Ombres, Maille, Relief, Feuille, SH, VERS_SOLEIL, lin
from zones_tuileries_feuil import Feuillage, atlas, couper

HERE = os.path.dirname(os.path.abspath(__file__))
X_PLACE = 106.5                      # WORLD.halfW : le sol de la place s'arrête là
X_COUPE = 308.0                      # le jardin est dessiné en deux moitiés de part et d'autre
X_FIN, X_JEU = 600.0, 590.0          # fin de ce que le paquet dessine (le lointain de la place reprend), fin de l'aire de jeu
H_TER, H_PAR = 3.4, 0.9              # dessus des terrasses, parapet (4,3 m : le haut du mur de la place, `MUR_TUILERIES`)
Y_SUD, Y_NORD = -130.0, 157.5        # pied du mur de la terrasse du Bord de l'Eau, muret des Feuillants
ARBRE, EAU, BOIS_PLACE, AJOURE = 'arbre', 'eau-bassin', 'bois-arbre', 'ajoure'      # modèles et matériaux de la place (client/src/zones/)
# grain de sel : un champ que la page ne lit pas. Le texte en base64 d'un paquet peut contenir par hasard, entre deux « + » ou « / »,
# un nom que docs.mjs interdit dans le dépôt (vu en T261) : changer ce nombre change tous les octets sans rien changer à l'image.
SEL = 1
NAPPE, FONTE_EFFACEE = 'nappe-eau', 'vcFlat-efface'                  # nappes des fontaines (texture qui défile), mobilier qui s'efface devant la caméra (T251)
# aire de jeu : boîtes [x0, y0, x1, y1] ; une boîte étroite avance de 3 m dans sa voisine plus large
AIRE = [(X_PLACE - 3.2, -2.9, 110.0, 2.9), (108.2, -14.5, 140.0, 14.5), (137.0, -90.6, 260.0, 90.6),
        (257.0, Y_SUD, X_JEU, 113.0), (257.0, 110.0, X_JEU, 137.5), (271.0, 134.5, X_JEU, Y_NORD)]

PIERRE, PIERRE_B, SOCLE, BALUSTRE = (200, 197, 186), (210, 207, 197), (180, 177, 166), (170, 166, 154)
MARBRE, GRAVIER, TERRE, HERBE = (214, 208, 196), (231, 221, 200), (226, 198, 152), (122, 164, 78)
PAVE, FONTE, VERT, VERT_B = (176, 177, 174), (59, 74, 71), (98, 142, 70), (70, 100, 62)
HAIE, ZINC, VITRE, BOIS, KIOSQUE = (72, 94, 46), (150, 148, 142), (44, 52, 58), (104, 90, 72), (66, 98, 78)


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

    def plans(self):
        """Luminance par paliers de 3 sur 255 : le semis du gravier (pas, feuilles, plages) pesait 0,9 Mo de plus dans le paquet, et
        le grain du shader couvre un palier de 1,2 %. Couverture d'ombre par paliers de 10 sur 255 (le flou de `plans` défaisait ceux de la cuisson)."""
        plein, demi, masque = super().plans(); plein[..., 0] = np.minimum(255, plein[..., 0] // 3 * 3 + 1)
        plein[..., 1] = np.minimum(255, (plein[..., 1].astype(int) + 5) // 10 * 10)
        return plein, demi, masque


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
    F = Volumes()                           # bois, fonte, clôtures
    G = Feuillage()                         # atlas ajouré : bosquets taillés, haies, bordures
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
            if min(za, zb) > 1.5:                                                 # assises : cinq bandes de pierre de teintes voisines, un pilastre plat tous les 9 m
                for i, e in enumerate((1.0, 0.95, 1.025, 0.96, 1.0)):
                    T.plan([Pt(0, k + (za - k) * i / 5), Pt(L, k + (zb - k) * i / 5), Pt(L, k + (zb - k) * (i + 1) / 5), Pt(0, k + (za - k) * (i + 1) / 5)], PIERRE, n, e)
                for i in range(1, int(L / 9.0) + 1 if L > 12 else 0):
                    s0 = L * i / (int(L / 9.0) + 1)
                    T.plan([Pt(s0 - 0.32, k, 0.07), Pt(s0 + 0.32, k, 0.07), Pt(s0 + 0.32, Z(s0), 0.07), Pt(s0 - 0.32, Z(s0), 0.07)], PIERRE_B, n, 0.97)
            else: T.plan([Pt(0, k), Pt(L, k), Pt(L, zb), Pt(0, za)], PIERRE, n)
            if min(za, zb) > 0.6:                                                 # cordon sous le parapet
                T.plan([Pt(0, za - 0.2), Pt(L, zb - 0.2), Pt(L, zb - 0.05, 0.11), Pt(0, za - 0.05, 0.11)], PIERRE_B, (n[0], n[1], -1), 0.86)
                T.plan([Pt(0, za - 0.05, 0.11), Pt(L, zb - 0.05, 0.11), Pt(L, zb + 0.03, 0.11), Pt(0, za + 0.03, 0.11)], PIERRE_B, n, 1.03)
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
    # mur de la terrasse du Bord de l'Eau, tout droit le long de l'aire ; muret et haie des Feuillants ; clôture de l'est. La haie est un
    # bord de carte (T256) : plus haute que la caméra (3,4 m contre 2,9) et dessinée de sa seule face vers le jardin, elle ne cache
    # pas un joueur qui lui tourne le dos (à 2,3 m avec un dessus, elle lui coupait les jambes : revue de T192) ; le muret, à 0,5 m,
    # reste sous la ligne de la caméra à ses pieds (0,9 m les couvrait de 0,4 m quand il est au bord de l'aire)
    mur((257.0, Y_SUD - 0.6), (X_FIN, Y_SUD - 0.6), (0, 1, 0), H_TER, H_TER)
    for x in np.arange(262.0, X_FIN - 2, 6.0):                                    # ses jours ronds sous le cordon (photos)
        T.plan([(float(x) + 0.3 * math.cos(q * math.pi / 3), Y_SUD - 0.585, 2.72 + 0.3 * math.sin(q * math.pi / 3)) for q in range(6)], (52, 50, 46), (0, 1, 0))
    T.bloc(271.0, Y_NORD + 0.3, X_FIN, Y_NORD + 0.75, 0, 0.5, PIERRE, 'hs')
    G.haie_haute((271.0, Y_NORD + 0.9), (X_FIN, Y_NORD + 0.9), 3.4)
    # bordure basse verte d'un mur à l'autre, une lisse et des piquets tous les 3 m : à 0,32 m, elle ne couvre que les semelles d'un
    # joueur qui lui tourne le dos (un treillage à deux lisses de 1,15 m lui barrait les jambes, une caisse le cachait : revue de T192)
    for y0, y1 in ((Y_SUD, Y_NORD),):
        F.bloc(X_JEU - 0.64, y0, X_JEU - 0.56, y1, 0.18, 0.26, VERT_B, 'hoe')
        for y in np.arange(y0, y1 + 0.1, 3.0): F.prisme(X_JEU - 0.6, float(y), 0.05, 0.05, 0, 0.32, 4, VERT_B)
        solide(X_JEU - 0.6, (y0 + y1) / 2, 0.05, (y1 - y0) / 2, 'zone-cloture', 0.32)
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
        for i in range(nb + 1):                                                   # pilastres plats entre les baies
            xp = x0 + 4 + i * pas
            for y, sy in ((y0 - 0.09, -1), (y1 + 0.09, 1)): T.plan([(xp - 0.3, y, z0), (xp + 0.3, y, z0), (xp + 0.3, y, z1), (xp - 0.3, y, z1)], PIERRE_B, (0, sy, 0), 1.05)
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
    bords_eau = []; jet = Maille({'position': 3, 'uv': 2})
    def bassin(poly, h, large, creux):
        """Margelle moulurée (socle, bandeau, dessus, nez, paroi mouillée) et plan d'eau à `creux` m sous le dessus. Rend le contour
        extérieur et le niveau de l'eau. Une bande plus sombre le long du bord (le reflet des arbres), essayée en dents puis en ligne
        ondulée sur un second matériau, se lisait comme une marche : le matériau de l'eau n'a pas de couleur par sommet pour un dégradé."""
        poly = net(poly); cx, cy = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        dec = lambda e: [(cx + (x - cx) * (1 + e / math.dist((x, y), (cx, cy))), cy + (y - cy) * (1 + e / math.dist((x, y), (cx, cy)))) for x, y in poly]
        # profil du dehors vers l'eau : (retrait, hauteur), puis par face (teinte, éclat, sens radial de la normale, part verticale)
        prof = [(large + 0.07, 0.0), (large + 0.07, h * 0.4), (large, h * 0.48), (large, h - 0.035), (large - 0.05, h), (0.1, h), (0.0, h - 0.05), (0.0, h - creux)]
        faces = [(SOCLE, 1.0, 1, 0), (PIERRE, 1.0, 1, 1), (PIERRE_B, 0.96, 1, 0), (PIERRE_B, 1.04, 1, 1), (PIERRE_B, 1.0, 0, 1), (PIERRE_B, 0.92, -1, 1), ((104, 104, 90), 1.0, -1, 0)]
        ann = [dec(e) for e, _ in prof]; ext = ann[0]; zw = h - creux + 0.01; uv = lambda p: (p[0] / 6, p[1] / 6)
        for i in range(len(poly)):
            j = (i + 1) % len(poly); nx, ny = (ext[i][0] + ext[j][0]) / 2 - cx, (ext[i][1] + ext[j][1]) / 2 - cy
            for k, (c, e, sr, sz) in enumerate(faces):
                z0, z1 = prof[k][1], prof[k + 1][1]
                T.plan([(*ann[k][i], z0), (*ann[k][j], z0), (*ann[k + 1][j], z1), (*ann[k + 1][i], z1)], c, (nx * sr, ny * sr, sz * math.hypot(nx, ny)), e)
        for a, b in zip(poly, poly[1:] + poly[:1]): eau.face([(cx, cy, zw), (*a, zw), (*b, zw)], (0, 0, 1), uv=[uv((cx, cy)), uv(a), uv(b)])
        bords_eau.append(ext)
        return ext, (cx, cy, zw)
    def jet_eau(cx, cy, zw, haut):
        """Jet du grand bassin, sur le matériau des nappes des fontaines (texture de filets qui défile) : colonne qui monte, gerbe
        qui retombe en cloche, couronne d'écume au pied. Sommets à la main : ce matériau n'a ni normale ni couleur."""
        def anneau(rayon, z, n): return [(cx + rayon * math.cos(2 * math.pi * q / n), cy + rayon * math.sin(2 * math.pi * q / n), z) for q in range(n + 1)]
        def ruban(A, B, va, vb, u1):
            n = len(A) - 1; k = jet.n()
            for q in range(n + 1):
                for p, v in ((A[q], va), (B[q], vb)): jet.a['position'] += [p[0], p[2], -p[1]]; jet.a['uv'] += [u1 * q / n, v]
            for q in range(n): jet.idx += [k + 2 * q, k + 2 * q + 2, k + 2 * q + 3, k + 2 * q, k + 2 * q + 3, k + 2 * q + 1]
        # la colonne monte (v croît vers le haut), la cloche retombe (v croît vers le bas : le sens des nappes des fontaines)
        ruban(anneau(0.11, zw, 6), anneau(0.2, haut * 0.82, 6), zw / 2.6, haut * 0.82 / 2.6, 0.23); ruban(anneau(0.2, haut * 0.82, 6), anneau(0.55, haut, 6), haut * 0.82 / 2.6, haut / 2.6, 0.23)
        prof = [(0.55, haut), (1.0, haut * 0.9), (1.4, haut * 0.62), (1.7, haut * 0.3), (1.9, zw)]
        for (ra, za), (rb, zb) in zip(prof, prof[1:]): ruban(anneau(ra, za, 8), anneau(rb, zb, 8), (haut - za) / 2.6, (haut - zb) / 2.6, 0.67)
        ruban(anneau(1.3, zw + 0.02, 8), anneau(3.0, zw + 0.02, 8), 0.0, 0.6, 0.67)
    octo = next(net(b['s']) for b in d['bassins'] if 'Octogonal' in b.get('name', ''))
    # trois tirages, ceux de la bande d'eau retirée : la suite (chaises, feuilles, traces) reste celle de l'étape 2, déjà relue
    r.rand(3)
    octo_ext, centre_octo = bassin(octo, 0.38, 0.85, 0.2); jet_eau(*centre_octo, 7.5)
    xs, ys = [p[0] for p in octo_ext], [p[1] for p in octo_ext]; ocx, ocy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    hx, hy = (max(xs) - min(xs)) / 2, (max(ys) - min(ys)) / 2; pan = min(abs(p[1]) for p in octo_ext)
    for kx, ky in ((1.0, pan / hy), (pan / hx + (1 - pan / hx) * 0.5, pan / hy + (1 - pan / hy) * 0.5), (1 - (1 - pan / hx) * 1.0 if False else (hx - (hy - pan)) / hx, 1.0)):
        solide(ocx, ocy, hx * kx, hy * ky, 'zone-bassin', 0.4)
    for b in d['bassins']:
        if 'Exèdre' in b.get('name', ''):
            e, _ = bassin(b['s'], 0.24, 0.45, 0.13); xs, ys = [p[0] for p in e], [p[1] for p in e]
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
    reserve = []; ombres_kiosques = []                                            # tables des buvettes : places prises avant le mobilier
    def kiosque(x0, y0, x1, y1, vers, raye=False):
        """Pavillon de bois vert : soubassement, poteaux d'angle, couvre-joints, corniche, toit de zinc débordant à lanterneau,
        comptoir sous son auvent ; devant les buvettes des bosquets, trois parasols et leurs tables."""
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2; clair, fonce = (92, 128, 102), (48, 74, 60)
        F.bloc(x0 - 0.06, y0 - 0.06, x1 + 0.06, y1 + 0.06, 0, 0.35, fonce, 'hsnoe'); F.bloc(x0, y0, x1, y1, 0.35, 2.55, KIOSQUE, 'snoe')
        F.bloc(x0 - 0.12, y0 - 0.12, x1 + 0.12, y1 + 0.12, 2.55, 2.8, clair, 'bsnoe')
        for x, y in ((x0, y0), (x0, y1), (x1, y0), (x1, y1)): F.bloc(x - 0.1, y - 0.1, x + 0.1, y + 0.1, 0.35, 2.55, clair, 'snoe')
        nx, ny = max(1, round((x1 - x0) / 1.25)), max(1, round((y1 - y0) / 1.25))
        for i in range(1, nx):                                                    # couvre-joints verticaux sur les quatre faces
            x = x0 + (x1 - x0) * i / nx
            F.bloc(x - 0.04, y0 - 0.035, x + 0.04, y0, 0.35, 2.55, clair, 's'); F.bloc(x - 0.04, y1, x + 0.04, y1 + 0.035, 0.35, 2.55, clair, 'n')
        for i in range(1, ny):
            y = y0 + (y1 - y0) * i / ny
            F.bloc(x0 - 0.035, y - 0.04, x0, y + 0.04, 0.35, 2.55, clair, 'o'); F.bloc(x1, y - 0.04, x1 + 0.035, y + 0.04, 0.35, 2.55, clair, 'e')
        # toit : dalle débordante, quatre pans, lanterneau
        d0, zt = 0.75, 2.8; e = min(x1 - x0, y1 - y0) / 2 + d0 - 0.35
        F.bloc(x0 - d0, y0 - d0, x1 + d0, y1 + d0, zt, zt + 0.09, ZINC, 'bsnoe', 0.92)
        A = [(x0 - d0, y0 - d0), (x1 + d0, y0 - d0), (x1 + d0, y1 + d0), (x0 - d0, y1 + d0)]; B = [(x0 - d0 + e, y0 - d0 + e), (x1 + d0 - e, y0 - d0 + e), (x1 + d0 - e, y1 + d0 - e), (x0 - d0 + e, y1 + d0 - e)]
        hz = min(1.3, e * 0.55)
        for i, n in enumerate(((0, -1, 1.2), (1, 0, 1.2), (0, 1, 1.2), (-1, 0, 1.2))):
            j = (i + 1) % 4; F.plan([(*A[i], zt + 0.09), (*A[j], zt + 0.09), (*B[j], zt + 0.09 + hz), (*B[i], zt + 0.09 + hz)], ZINC, n, 1.0 + 0.05 * (i % 2))
        F.bloc(B[0][0] - 0.02, B[0][1] - 0.02, B[2][0] + 0.02, B[2][1] + 0.02, zt + 0.09 + hz, zt + 0.3 + hz, fonce, 'snoe'); F.bloc(B[0][0] - 0.12, B[0][1] - 0.12, B[2][0] + 0.12, B[2][1] + 0.12, zt + 0.3 + hz, zt + 0.36 + hz, ZINC, 'hbsnoe')
        # comptoir : ouverture sombre, tablette, auvent rayé (dessus et dessous) et son lambrequin
        ya = y1 if vers > 0 else y0; xa, xb = x0 + 0.45, x1 - 0.45
        F.plan([(xa, ya + vers * 0.02, 1.08), (xb, ya + vers * 0.02, 1.08), (xb, ya + vers * 0.02, 2.25), (xa, ya + vers * 0.02, 2.25)], (26, 30, 30), (0, vers, 0))
        F.bloc(xa - 0.1, min(ya, ya + vers * 0.34), xb + 0.1, max(ya, ya + vers * 0.34), 1.0, 1.07, clair, 'hbsnoe')
        nb = max(4, round((x1 - x0) / 0.55)); toiles = ((226, 222, 208), (74, 112, 86)) if raye else ((150, 46, 40), (168, 56, 46))
        for i in range(nb):
            ua, ub = x0 + (x1 - x0) * i / nb, x0 + (x1 - x0) * (i + 1) / nb; c = toiles[i % 2]; yb = ya + vers * 1.15
            F.plan([(ua, ya, 2.62), (ub, ya, 2.62), (ub, yb, 2.2), (ua, yb, 2.2)], c, (0, vers, 2))
            F.plan([(ua, ya, 2.6), (ub, ya, 2.6), (ub, yb, 2.18), (ua, yb, 2.18)], c, (0, -vers, -2), 0.6)
            F.plan([(ua, yb, 2.2), (ub, yb, 2.2), (ub, yb, 2.03), (ua, yb, 2.03)], c, (0, vers, 0), 0.9)
        solide(xm, ym, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-kiosque', 3.0); ombres_kiosques.append(('b', xm, ym, (x1 - x0) / 2 + 0.7, (y1 - y0) / 2 + 0.7, 2.9, 0.88))
        if raye: return
        for k, dx in enumerate((-2.5, 0.0, 2.5)):
            x, y = xm + dx, ya + vers * 3.0
            if any(math.dist(centre(a), (x, y)) < 1.9 for a in d['arbres']): continue
            c = ((176, 50, 44), (232, 226, 212))[k % 2]
            F.prisme(x, y, 0.03, 0.03, 0, 2.5, 3, FONTE); F.prisme(x, y, 1.35, 0.0, 2.12, 2.55, 8, c, rot=0.39); F.prisme(x, y, 0.0, 1.35, 2.11, 2.12, 8, c)
            F.prisme(x, y, 0.42, 0.42, 0.71, 0.74, 6, (72, 104, 82), True); F.prisme(x, y, 0.2, 0.03, 0, 0.71, 3, FONTE)
            solide(x, y, 0.42, 0.42, 'zone-table', 0.75); reserve.append((x, y, 0.5)); ombres_kiosques.append(('d', x + SH[0] * SH[2] * 2.2, y + SH[1] * SH[2] * 2.2, 1.3, 0.75))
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
            G.haie(a, b, e, 0.8)
            if L > 1.5: solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.45, 'zone-haie', 0.8, (b[0] - a[0]) / L, (b[1] - a[1]) / L)

    # ------------------------------------------------------------------ modèles d'instances (repère local, tournés vers +x)
    def modele(nom, mat, fab):
        m = Volumes(); fab(m); return dict(nom=nom, mat=mat, m=m, modele=True)
    def socle(m, l, h, c=PIERRE_B):
        """Piédestal mouluré : base débordante, dé, corniche (demi-côté l, hauteur h)."""
        m.bloc(-l - 0.13, -l - 0.13, l + 0.13, l + 0.13, 0, 0.2, PIERRE, 'hsnoe'); m.bloc(-l, -l, l, l, 0.2, h - 0.16, c, 'snoe')
        m.bloc(-l - 0.1, -l - 0.1, l + 0.1, l + 0.1, h - 0.16, h, c, 'hbsnoe', 1.04)
    def barre(m, a, b, r0, r1, n, c, k=1.0):
        """Membre à facettes de a à b (bras des statues, pieds des chaises)."""
        ax = [b[i] - a[i] for i in range(3)]; L = math.sqrt(sum(q * q for q in ax)); ax = [q / L for q in ax]; h = math.hypot(ax[0], ax[1])
        u = (ax[1] / h, -ax[0] / h, 0.0) if h > 1e-6 else (1.0, 0.0, 0.0); v = (ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0])
        P = lambda c0, rr, i: tuple(c0[q] + rr * (math.cos(2 * math.pi * i / n) * u[q] + math.sin(2 * math.pi * i / n) * v[q]) for q in range(3))
        for i in range(n):
            t = 2 * math.pi * (i + 0.5) / n
            m.plan([P(a, r0, i), P(a, r0, i + 1), P(b, r1, i + 1), P(b, r1, i)], c, tuple(math.cos(t) * u[q] + math.sin(t) * v[q] for q in range(3)), k)
    def fig_debout(m):
        """Figure drapée debout, d'origine (aucune œuvre copiée) : appui sur une jambe, un bras replié vers l'épaule, l'autre le long
        du drapé qui tombe derrière la jambe d'appui."""
        socle(m, 0.42, 1.5); m.bloc(-0.3, -0.3, 0.3, 0.3, 1.5, 1.57, MARBRE, 'hsnoe'); z = 1.57
        m.prisme(-0.02, 0.1, 0.1, 0.085, z, z + 0.92, 5, MARBRE); m.prisme(0.07, -0.09, 0.095, 0.08, z, z + 0.9, 5, MARBRE)
        m.prisme(0.0, 0.02, 0.2, 0.165, z + 0.86, z + 1.14, 6, MARBRE); m.prisme(0.0, 0.03, 0.165, 0.21, z + 1.14, z + 1.52, 6, MARBRE)
        m.prisme(0.0, 0.03, 0.21, 0.075, z + 1.52, z + 1.62, 6, MARBRE); m.prisme(0.02, 0.02, 0.06, 0.1, z + 1.62, z + 1.76, 5, MARBRE); m.prisme(0.02, 0.02, 0.1, 0.045, z + 1.76, z + 1.93, 5, MARBRE, True)
        barre(m, (0.0, 0.24, z + 1.5), (0.03, 0.31, z + 1.14), 0.06, 0.05, 4, MARBRE); barre(m, (0.03, 0.31, z + 1.14), (0.14, 0.24, z + 0.84), 0.05, 0.04, 4, MARBRE)
        barre(m, (0.0, -0.19, z + 1.5), (0.1, -0.3, z + 1.2), 0.06, 0.05, 4, MARBRE); barre(m, (0.1, -0.3, z + 1.2), (0.16, -0.12, z + 1.46), 0.05, 0.04, 4, MARBRE)
        m.bloc(-0.2, 0.12, -0.1, 0.3, z, z + 1.0, MARBRE, 'snoe', 0.94)
    def fig_couchee(m):
        m.bloc(-1.62, -0.82, 1.62, 0.82, 0, 0.2, PIERRE, 'hsnoe'); m.bloc(-1.5, -0.7, 1.5, 0.7, 0.2, 1.0, PIERRE_B, 'snoe'); m.bloc(-1.62, -0.82, 1.62, 0.82, 1.0, 1.15, PIERRE_B, 'hbsnoe', 1.04)
        m.bloc(-1.2, -0.32, 0.2, 0.32, 1.15, 1.45, MARBRE, 'hsnoe'); m.prisme(0.55, 0, 0.36, 0.28, 1.15, 2.05, 6, MARBRE); m.prisme(0.62, 0, 0.3, 0.1, 2.05, 2.2, 6, MARBRE)
        m.prisme(0.66, 0, 0.13, 0.13, 2.2, 2.42, 5, MARBRE); m.prisme(0.66, 0, 0.13, 0.0, 2.42, 2.55, 5, MARBRE)
        barre(m, (0.4, 0.12, 1.55), (-0.45, 0.16, 1.82), 0.15, 0.11, 5, MARBRE); barre(m, (-0.45, 0.16, 1.82), (-1.15, 0.1, 1.5), 0.11, 0.08, 5, MARBRE)
        barre(m, (0.4, -0.14, 1.5), (-0.9, -0.14, 1.52), 0.14, 0.09, 5, MARBRE); barre(m, (0.7, -0.3, 1.95), (0.25, -0.42, 1.5), 0.07, 0.06, 4, MARBRE)
    def vase(m):
        socle(m, 0.42, 1.32)
        m.prisme(0, 0, 0.16, 0.12, 1.32, 1.55, 6, MARBRE); m.prisme(0, 0, 0.12, 0.36, 1.55, 2.0, 8, MARBRE); m.prisme(0, 0, 0.36, 0.3, 2.0, 2.3, 8, MARBRE); m.prisme(0, 0, 0.3, 0.36, 2.3, 2.38, 8, MARBRE, True)
    def lampe(m):
        m.prisme(0, 0, 0.2, 0.15, 0, 0.3, 6, FONTE); m.prisme(0, 0, 0.11, 0.075, 0.3, 1.0, 5, FONTE); m.prisme(0, 0, 0.06, 0.045, 1.0, 3.6, 4, FONTE)
        m.prisme(0, 0, 0.13, 0.25, 3.6, 4.1, 4, (236, 228, 200), rot=math.pi / 4); m.prisme(0, 0, 0.31, 0.0, 4.1, 4.42, 4, FONTE, rot=math.pi / 4)
    def banc(m):
        m.bloc(-0.25, -0.9, 0.2, 0.9, 0.4, 0.46, VERT_B, 'hbsnoe'); m.bloc(-0.3, -0.9, -0.24, 0.9, 0.5, 0.92, VERT_B, 'hsnoe')
        for y in (-0.8, 0.8): m.bloc(-0.28, y - 0.04, 0.18, y + 0.04, 0, 0.4, FONTE, 'snoe')
    def banc_pierre(m): m.bloc(-0.25, -0.9, 0.25, 0.9, 0, 0.45, PIERRE_B, 'hsnoe')
    def chaise(m):
        """Chaise droite à accoudoirs : assise, dossier ajouré un peu renversé, quatre pieds de tube évasés."""
        m.bloc(-0.2, -0.21, 0.2, 0.21, 0.41, 0.44, VERT, 'hsnoe')
        for sg in (1, -1): m.plan([(-0.21, -0.2, 0.56), (-0.21, 0.2, 0.56), (-0.27, 0.2, 0.87), (-0.27, -0.2, 0.87)], VERT, (sg, 0, 0.2 * sg), 1.0 if sg > 0 else 0.8)
        for y in (-0.2, 0.2):
            barre(m, (0.21, y * 1.08, 0), (0.18, y, 0.63), 0.016, 0.016, 3, VERT); barre(m, (-0.25, y * 1.08, 0), (-0.22, y, 0.6), 0.016, 0.016, 3, VERT)
            m.bloc(-0.24, y - 0.02, 0.2, y + 0.02, 0.61, 0.635, VERT, 'hb', 0.95)
    def chaise_basse(m):
        """Fauteuil bas, renversé, à accoudoirs de bois."""
        for sg in (1, -1):
            m.plan([(0.27, -0.24, 0.37), (0.27, 0.24, 0.37), (-0.2, 0.24, 0.27), (-0.2, -0.24, 0.27)], VERT, (0, 0, sg), 1.0 if sg > 0 else 0.7)
            m.plan([(-0.2, -0.24, 0.27), (-0.2, 0.24, 0.27), (-0.56, 0.24, 0.8), (-0.56, -0.24, 0.8)], VERT, (sg, 0, 0.6 * sg), 1.0 if sg > 0 else 0.75)
        for y in (-0.25, 0.25):
            barre(m, (0.3, y, 0), (0.24, y, 0.52), 0.016, 0.016, 3, VERT); barre(m, (-0.5, y, 0), (-0.3, y, 0.5), 0.016, 0.016, 3, VERT)
            m.bloc(-0.36, y - 0.03, 0.27, y + 0.03, 0.5, 0.53, (124, 88, 58), 'hb')
    def corbeille(m):
        """Corbeille de jardin : cerceau sur un piquet, sac clair."""
        m.prisme(0.24, 0, 0.022, 0.022, 0, 1.05, 3, FONTE); m.prisme(0, 0, 0.2, 0.2, 0.93, 0.98, 6, FONTE); m.prisme(0, 0, 0.13, 0.19, 0.3, 0.93, 6, (158, 176, 150))
    def caisse(m):
        """Caisse de Versailles (panneaux verts, montants à pointe) et le tronc de son oranger ; la tête est le modèle `oranger`."""
        vert, mont, ferr = (86, 124, 84), (58, 92, 62), (40, 52, 46)
        m.bloc(-0.52, -0.52, 0.52, 0.52, 0.08, 1.0, vert, 'snoe'); m.bloc(-0.5, -0.5, 0.5, 0.5, 0.9, 0.94, (74, 60, 46), 'h')
        for z0, z1 in ((0.08, 0.2), (0.88, 1.0)): m.bloc(-0.545, -0.545, 0.545, 0.545, z0, z1, mont, 'snoe')
        for x, y in ((-0.52, -0.52), (-0.52, 0.52), (0.52, -0.52), (0.52, 0.52)):
            m.bloc(x - 0.07, y - 0.07, x + 0.07, y + 0.07, 0, 1.12, mont, 'snoe'); m.prisme(x, y, 0.1, 0.0, 1.12, 1.3, 4, ferr, rot=math.pi / 4)
        m.prisme(0, 0, 0.055, 0.045, 0.94, 1.8, 5, (92, 78, 62))
    def ecorce(p):
        """Couleur d'écorce des arbres de la place (`treeWood`, saison.ts) : pied sombre et verdi, brun-gris inégal, plus sombre en haut."""
        u = abs(math.sin(p[0] * 91.7 + p[2] * 37.3 - p[1] * 53.1) * 4375.85) % 1
        h = 0.62 + 0.38 * p[2] / 1.2 if p[2] < 1.2 else max(0.5, 1 - (p[2] - 1.2) * 0.085); c = h * (0.84 + 0.32 * u)
        return [0.2 * c, 0.158 * c * (1.1 if p[2] < 0.8 else 1.0), 0.112 * c]
    def tube(m, a, b, r0, r1, n, plat=False):
        """Membre à normales lisses de a à b (repère de la simulation) ; `plat` : anneaux horizontaux, qui se raccordent d'un tronçon à l'autre."""
        ax = [b[i] - a[i] for i in range(3)]; L = math.sqrt(sum(q * q for q in ax)); ax = [q / L for q in ax]
        if plat or math.hypot(ax[0], ax[1]) < 1e-6: u, v = (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)
        else:
            k = math.hypot(ax[0], ax[1]); u = (ax[1] / k, -ax[0] / k, 0.0); v = (ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0])
        k = m.n()
        for c, r in ((a, r0), (b, r1)):
            for i in range(n):
                t = 2 * math.pi * i / n; e = [math.cos(t) * u[q] + math.sin(t) * v[q] for q in range(3)]; p = [c[q] + r * e[q] for q in range(3)]
                m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += [e[0], e[2], -e[1]]; m.a['color'] += ecorce(p)
        for i in range(n):
            j = (i + 1) % n; m.idx += [k + i, k + j, k + n + j, k + i, k + n + j, k + n + i]
    F3 = (0.1, 0.03, 3.0)                                                         # fourche des troncs, la même aux trois niveaux
    CHARP = [((0.95, 0.3, 5.7), 0.16), ((-0.55, 0.75, 5.8), 0.14), ((-0.35, -0.85, 5.6), 0.15)]
    def tronc(m):
        """Tronc d'un marronnier de bosquet, sur le matériau du bois de la place (écorce, effacement devant la caméra de T256, vent,
        nuit) : pied qui s'évase en contreforts inégaux, fût à dix pans sillonné (un pan sur deux plus sombre et rentré), un peu
        penché jusqu'à la fourche (3 m), trois charpentières qui entrent dans le plafond de feuilles. Niveau proche."""
        n, rr = 10, np.random.RandomState(4); k0 = m.n(); creux = [1.0 if i % 2 else 0.86 for i in range(n)]
        for z, ray, ev in ((0.0, 0.37, 0.3), (0.16, 0.315, 0.16), (0.55, 0.27, 0.05), (1.5, 0.25, 0.0), (2.3, 0.235, 0.0), (3.1, 0.24, 0.0)):
            cx, cy = F3[0] * z / 3 + 0.03 * math.sin(z * 2.1), F3[1] * z / 3 + 0.03 * math.cos(z * 1.7)
            for i in range(n):
                t = 2 * math.pi * i / n; e = ray * (creux[i] + ev * math.sin(i * 2.4 + 1) * (i % 2)); p = (cx + e * math.cos(t), cy + e * math.sin(t), z)
                c = [q * (1.32 if i % 2 else 0.6) * (0.85 + 0.3 * rr.rand()) for q in ecorce(p)]
                m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += [math.cos(t), 0.0, -math.sin(t)]; m.a['color'] += c
        for q in range(5):
            for i in range(n):
                j = (i + 1) % n; a, b = k0 + q * n, k0 + (q + 1) * n; m.idx += [a + i, a + j, b + j, a + i, b + j, b + i]
        for b, e in CHARP:
            g = tuple((F3[q] + b[q]) / 2 + (0.12 if q == 2 else 0.0) for q in range(3)); tube(m, (F3[0], F3[1], 2.75), g, e, e * 0.72, 5); tube(m, g, b, e * 0.72, 0.05, 5)
    def tronc_moyen(m):
        tube(m, (0, 0, 0), (0.02, 0.01, 0.5), 0.36, 0.26, 6, True); tube(m, (0.02, 0.01, 0.5), F3, 0.26, 0.23, 6, True)
        for b, e in CHARP[:2]: tube(m, (F3[0], F3[1], 2.8), b, e, 0.06, 3)
    def tronc_loin(m):
        """Au-delà de 60 m : un fût à trois pans qui va jusqu'au feuillage."""
        tube(m, (0, 0, 0), (0.1, 0.03, 4.6), 0.31, 0.2, 3, True)
    def fig_loin(m):
        m.bloc(-0.5, -0.5, 0.5, 0.5, 0, 1.5, PIERRE_B, 'snoeh'); m.prisme(0, 0, 0.22, 0.2, 1.5, 3.05, 4, MARBRE); m.prisme(0.02, 0.02, 0.1, 0.06, 3.05, 3.5, 3, MARBRE)
    def chaise_loin(m):
        m.plan([(-0.21, -0.21, 0.43), (0.2, -0.21, 0.43), (0.2, 0.21, 0.43), (-0.21, 0.21, 0.43)], VERT, (0, 0, 1))
        for sg in (1, -1): m.plan([(-0.21, -0.2, 0.5), (-0.21, 0.2, 0.5), (-0.27, 0.2, 0.87), (-0.27, -0.2, 0.87)], VERT, (sg, 0, 0), 1.0 if sg > 0 else 0.8)
        for y in (-0.2, 0.2):
            for sg in (1, -1): m.plan([(-0.24, y, 0), (-0.2, y, 0), (0.2, y, 0.62), (0.16, y, 0.62)], VERT, (0, sg, 0), 0.8)
    def lampe_loin(m):
        m.prisme(0, 0, 0.12, 0.05, 0, 3.6, 3, FONTE); m.prisme(0, 0, 0.13, 0.25, 3.6, 4.1, 3, (236, 228, 200)); m.prisme(0, 0, 0.31, 0.0, 4.1, 4.42, 3, FONTE)
    def oranger(m, loin=False):
        """Tête d'un oranger en caisse, sur le matériau du bois de la place (éclairage lisse, grain, effacement devant la caméra) :
        six touffes qui se recouvrent, vertes par sommet (dessous sombre, dessus au soleil), cinq oranges."""
        rr = np.random.RandomState(11); t = (1 + math.sqrt(5)) / 2; cz = 2.45
        V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
        V = [tuple(q / math.sqrt(1 + t * t) for q in v) for v in V]
        Fa = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
        def feuille(p):
            h = min(1.0, max(0.0, (p[2] - 1.8) / 1.4)); u = abs(math.sin(p[0] * 71.3 + p[1] * 43.7 + p[2] * 57.9) * 4375.85) % 1
            return [q * (0.8 + 0.4 * u) for q in lin(tuple(round(a + (b - a) * h) for a, b in zip((36, 52, 24), (108, 134, 62))))]
        def boule(c, ray, coul, faces, sommets, bosse):
            k = m.n()
            for v in sommets:
                e = ray * (1 - bosse / 2 + bosse * rr.rand()); p = [c[q] + v[q] * e for q in range(3)]; g = [p[0], p[1], p[2] - cz]; gl = math.sqrt(sum(q * q for q in g)) or 1.0
                nn = [0.5 * v[q] + 0.5 * g[q] / gl for q in range(3)]; nl = math.sqrt(sum(q * q for q in nn)) or 1.0
                m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += [nn[0] / nl, nn[2] / nl, -nn[1] / nl]; m.a['color'] += coul(p)
            for a, b, c2 in faces: m.idx += [k + a, k + b, k + c2]
        if loin: boule((0.0, 0.0, cz + 0.06), 0.86, feuille, Fa, V, 0.2); return
        for q, dz in enumerate((-0.22, 0.12, 0.3, -0.1, 0.22)):
            a = 0.35 + q * 2 * math.pi / 5; boule((0.42 * math.cos(a), 0.42 * math.sin(a), cz + dz), 0.47, feuille, Fa, V, 0.28)
        boule((0.04, 0.0, cz + 0.5), 0.42, feuille, Fa, V, 0.28)
        O = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]; Fo = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
        orange = lin((238, 136, 24))
        for a, dz, e in ((0.3, 0.1, 0.86), (1.7, -0.2, 0.8), (2.9, 0.35, 0.8), (4.1, -0.05, 0.86), (5.3, 0.3, 0.78)):
            boule((e * math.cos(a), e * math.sin(a), cz + dz), 0.065, lambda p: list(orange), Fo, O, 0.0)
    modeles = [modele('tronc', BOIS_PLACE, tronc), modele('tronc-moyen', BOIS_PLACE, tronc_moyen), modele('tronc-loin', BOIS_PLACE, tronc_loin), modele('fig-debout', 'vcFlatP', fig_debout), modele('lampe', FONTE_EFFACEE, lampe), modele('banc', 'vcFlat', banc), modele('chaise', 'vcFlat', chaise),
               modele('oranger', BOIS_PLACE, oranger), modele('fig-loin', 'vcFlatP', fig_loin), modele('chaise-loin', 'vcFlat', chaise_loin), modele('lampe-loin', FONTE_EFFACEE, lampe_loin), modele('oranger-loin', BOIS_PLACE, lambda m: oranger(m, True))]
    # ce qui a peu de copies ou ne gagne rien à être instancié est cuit dans la pierre ou le mobilier : un appel de dessin de moins par genre
    NIVEAUX = {'tronc': [['tronc-moyen', 18], ['tronc-loin', 45]], 'fig-debout': [['fig-loin', 45]], 'chaise': [['chaise-loin', 28]], 'lampe': [['lampe-loin', 45]], 'oranger': [['oranger-loin', 35]]}                # modèle pris à partir de telle distance (m) du joueur (zones/inst.ts)
    CUITS = {'fig-couchee': (T, fig_couchee), 'vase': (T, vase), 'banc-pierre': (T, banc_pierre), 'caisse': (F, caisse), 'chaise-basse': (F, chaise_basse), 'corbeille': (F, corbeille)}
    moules = {}; ombres_obj = []
    def cuire(dst, fab, x, y, rot, ech=1.0):
        """Copie le modèle `fab` dans le maillage `dst`, tourné de `rot` et posé en (x, y) : la pose d'une instance, cuite."""
        if fab not in moules: moules[fab] = Volumes(); fab(moules[fab])
        m = moules[fab]; k = dst.n(); c, sn = math.cos(rot), math.sin(rot); P, N = m.a['position'], m.a['normal']
        for i in range(0, len(P), 3):
            dst.a['position'] += [x + (P[i] * c + P[i + 2] * sn) * ech, P[i + 1] * ech, -y + (-P[i] * sn + P[i + 2] * c) * ech]
            dst.a['normal'] += [N[i] * c + N[i + 2] * sn, N[i + 1], -N[i] * sn + N[i + 2] * c]
        dst.a['color'] += m.a['color']; dst.idx += [k + q for q in m.idx]
    poses = {m['nom']: [] for m in modeles}; mobilier = []; pris = list(reserve)
    def libre(x, y, ray): return all((x - a) ** 2 + (y - b) ** 2 > (ray + c) ** 2 for a, b, c in pris)
    def poser(nom, x, y, rot, ray, z, tag, ech=1.0, z0=0.0, genre=None, boite=None, ombre=None):
        """`ombre` : (demi-largeur, demi-profondeur, hauteur, couverture) de l'ombre cuite au sol."""
        if nom in CUITS: cuire(*CUITS[nom], x, y, rot, ech)
        else: poses[nom] += [x, z0, -y, rot, ech]
        if nom == 'caisse':
            poses['oranger'] += [x, 0.0, -y, r.rand() * 6.283, 0.94 + 0.12 * r.rand()]
            ombres_obj.append(('d', x + SH[0] * SH[2] * 2.45, y + SH[1] * SH[2] * 2.45, 0.85, 0.8)); ombre = (0.55, 0.55, 1.0, 0.85)
        pris.append((x, y, ray)); hw, hh = boite or (ray, ray); solide(x, y, hw, hh, tag, z)
        if ombre: ombres_obj.append(('b', x, y) + tuple(ombre))
        if genre: mobilier.append([genre, round(x, 2), round(y, 2), round(rot, 2)])

    # statues et vases : chaque œuvre du relevé dans l'aire ; les groupes couchés au pied des fers à cheval
    n_fig = 0
    for x, y in sorted(centre(o) for o in d['oeuvres']):
        if not en_jeu(x, y, 0.8) or not libre(x, y, 0.8): continue
        vers = math.atan2(-y, 245.0 - x) if x < 300 else (math.pi / 2 if y < 0 else -math.pi / 2)   # tournée vers le bassin, puis vers l'allée
        if x < 210 and abs(y) < 40: poser('fig-couchee', x, y, vers + math.pi / 2, 0.9, 2.5, 'zone-statue', boite=(1.1, 1.1), ombre=(1.0, 1.0, 1.9, 0.85))
        elif n_fig % 5 == 4: poser('vase', x, y, 0.0, 0.55, 2.4, 'zone-statue', ombre=(0.45, 0.45, 2.3, 0.85))
        else: poser('fig-debout', x, y, vers, 0.6, 3.6, 'zone-statue', ombre=(0.4, 0.4, 3.3, 0.85))
        n_fig += 1
    for x, y in sorted(centre(l) for l in d['lampes']):
        if en_jeu(x, y, 0.4) and libre(x, y, 0.3): poser('lampe', x, y, 0.0, 0.16, 4.4, 'zone-reverbere', genre='reverbere', ombre=(0.07, 0.07, 4.3, 0.75))
    for b in d['bancs']:
        x, y = centre(b)
        if not en_jeu(x, y, 0.9) or not libre(x, y, 0.9): continue
        long_x = abs(y) > 100 or abs(y) < 22                                      # le long des allées est–ouest, sinon nord–sud
        rot = (math.pi / 2 if y < 0 else -math.pi / 2) if long_x else (0.0 if x < 430 else math.pi)
        poser('banc-pierre' if b.get('material') == 'stone' or b.get('backrest') == 'no' else 'banc', x, y, rot, 0.5, 0.9, 'zone-banc', genre='banc', boite=(0.9, 0.3) if long_x else (0.3, 0.9), ombre=((0.9, 0.25) if long_x else (0.25, 0.9)) + (0.8, 0.7))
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
    # chaises vertes (hors relevé, d'après les photos) : autour de l'octogone, tournées vers l'eau, par grappes inégales et à des
    # distances inégales du bord ; l'une ou l'autre de travers ; trois sur dix sont des fauteuils bas
    def chaise_ici(x, y, rot, basse):
        if en_jeu(x, y, 0.6) and libre(x, y, 0.42) and not proche(x, y, 1.0): poser('chaise-basse' if basse else 'chaise', x, y, rot, 0.3, 0.86, 'zone-chaise', ombre=(0.24, 0.24, 0.8, 0.5))
    oc = net(octo); ctr = (sum(p[0] for p in oc) / len(oc), sum(p[1] for p in oc) / len(oc))
    for a, b in zip(oc, oc[1:] + oc[:1]):
        L = math.dist(a, b); n = ((a[0] + b[0]) / 2 - ctr[0], (a[1] + b[1]) / 2 - ctr[1]); nn = math.hypot(*n); n = (n[0] / nn, n[1] / nn)
        s = 1.0 + r.rand() * 3
        while s < L - 1.0:
            if r.rand() < 0.4: s += 2.0 + r.rand() * 5; continue
            for _ in range(1 + int(r.rand() * 3.2)):
                dn = 2.5 + r.rand() * 1.9; x, y = a[0] + (b[0] - a[0]) * s / L + n[0] * dn, a[1] + (b[1] - a[1]) * s / L + n[1] * dn
                travers = math.pi * (0.5 + r.rand()) if r.rand() < 0.12 else 0.0
                chaise_ici(x, y, math.atan2(-n[1], -n[0]) + (r.rand() - 0.5) * 1.1 + travers, r.rand() < 0.3); s += 0.65 + r.rand() * 0.7
    for sy in (-1, 1):
        for k in range(9):
            if r.rand() > 0.25: chaise_ici(558.5 + r.rand() * 4.0, sy * (31.0 + k * 1.7 + r.rand() * 0.9), math.pi + (r.rand() - 0.5) * 1.6, r.rand() < 0.45)
    for c in d['corbeilles']:
        x, y = centre(c)
        if en_jeu(x, y, 0.5) and libre(x, y, 0.3) and not proche(x, y, 0.9): poser('corbeille', x, y, r.rand() * 6.283, 0.22, 1.0, 'zone-corbeille', ombre=(0.18, 0.18, 0.95, 0.6))
    # sièges tirés en rond par ceux qui s'y sont assis : autour du grand bassin, au bord de la Grande Allée, dans les clairières
    def cercle(cx, cy, nb):
        if proche(cx, cy, 2.2) or not en_jeu(cx, cy, 2.0): return
        a0 = r.rand() * 6.283
        for q in range(nb):
            a = a0 + q * 6.283 / nb + (r.rand() - 0.5) * 0.7; e = 0.85 + r.rand() * 0.6
            chaise_ici(cx + e * math.cos(a), cy + e * math.sin(a), a + math.pi + (r.rand() - 0.5) * 0.9, r.rand() < 0.45)
    for q in range(14):
        a = 6.283 * (q + r.rand() * 0.6) / 14; e = 41 + 8 * r.rand(); cercle(centre_octo[0] + e * math.cos(a), centre_octo[1] + e * math.sin(a), 3 + int(r.rand() * 3))
    for q, x in enumerate(np.arange(318.0, 575.0, 37.0)): cercle(float(x) + r.rand() * 8, (11.5 + r.rand() * 1.2) * (1 if q % 2 else -1), 2 + int(r.rand() * 3))
    for x, y in ((322, 37), (322, -40), (386, 37), (386, -40), (455, 38), (455, -40)): cercle(x + r.rand() * 6, y + r.rand() * 6, 3 + int(r.rand() * 2))
    # caisses d'orangers : deux lignes après la grille, deux blocs entre l'octogone et les bosquets (hors relevé : placées d'après les photos)
    for s in (-1, 1):
        for x in (114.0, 119.0, 129.5, 134.5): poser('caisse', x, s * 10.6, 0.0, 0.6, 1.2, 'zone-caisse') if libre(x, s * 10.6, 0.6) else None
        for x in (286.0, 292.5):
            for y in np.arange(42.0, 86.0, 6.5):
                if en_jeu(x, s * float(y), 1) and libre(x, s * float(y), 0.9) and not proche(x, s * float(y), 2.4): poser('caisse', x, s * float(y), 0.0, 0.6, 1.2, 'zone-caisse')
    # au bout de l'allée, une rangée de caisses 7,5 m après la fin de l'aire : la caméra, 6 m derrière un joueur qui tourne le dos
    # à la clôture, reste devant elles (à 0,9 m en deçà, celle du milieu le cachait : revue de T192)
    for y in np.arange(-10.5, 11.0, 3.5): poser('caisse', X_JEU + 7.5, float(y), 0.0, 0.6, 1.2, 'zone-caisse')
    # bosquets et rangs taillés (T271) : un tronc du paquet par arbre, une masse de feuilles par groupe ; l'arbre entier de la place ne
    # reste que pour les jeunes de la Grande Allée et les isolés
    inst, groupes, n_arbres = [], {}, [0, 0, 0]
    FAMILLES = {'bosquet': (3.7, 10.6, 0.0, 3.6), 'feuillants': (2.9, 7.4, 0.0, 3.0), 'terrasse': (2.5, 6.4, H_TER, 3.0), 'quai': (2.3, 5.6, H_TER, 3.0)}      # dessous, dessus, sol, demi-largeur
    masses = {k: [] for k in FAMILLES}
    for x, y in arbres:
        jeune = abs(y) < 11.5 and x > 295                                         # Grande Allée, replantée
        h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100
        voisins = sum(1 for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2) for a, b in grille.get((int(x // 4) + i, int(y // 4) + j), ()) if (x - a) ** 2 + (y - b) ** 2 < 72.25) - 1
        if en_jeu(x, y) and x < X_JEU - 1:
            if not libre(x, y, 0.5): continue
            fam = 'feuillants' if y > 113 else 'bosquet'
            if jeune or voisins < 2: groupes.setdefault((int(x // 170), y > 0), []).extend([x, 0.0, -y, h * 6.283, (0.46 + 0.08 * h) if jeune else 0.62 + 0.08 * h if y > 113 else 0.92 + 0.16 * h])
            else: masses[fam].append((x, y)); poses['tronc'] += [x, 0.0, -y, h * 6.283, (0.72 if fam == 'feuillants' else 0.94) + 0.12 * h]; n_arbres[2] += 1
            solide(x, y, 0.16 if jeune else 0.3, 0.16 if jeune else 0.3, 'zone-arbre', 3.0); pris.append((x, y, 0.3)); n_arbres[0] += 1
        elif X_PLACE + 4 < x:
            z = H_TER if sur_ter(x, y) else 0.0
            if z and any(a - 1 < x < c + 1 and b - 1 < y < e + 1 for a, b, c, e in BAT.values()): continue
            fam = 'quai' if y < Y_SUD else 'terrasse' if z else 'feuillants' if y > 113 else 'bosquet'
            masses[fam].append((x, y)); poses['tronc'] += [x, z, -y, h * 6.283, 0.62 if z else 0.76 if fam == 'feuillants' else 1.0]; n_arbres[1] += 1
    for fam, (bas, haut, z, demi) in FAMILLES.items(): G.bosquet(masses[fam], bas, haut, z, demi, plafond=fam != 'quai')
    for (kx, ky), v in sorted(groupes.items()): inst.append(dict(nom='arbres-pres-%d%s' % (kx, 'n' if ky else 's'), modele=ARBRE, poses=v))
    for m in modeles:
        v = poses[m['nom']]; lots = [('', [v[i:i + 5] for i in range(0, len(v), 5)])]
        if m['nom'] == 'tronc': lots = [('', [p for p in lots[0][1] if p[0] < X_COUPE]), ('-est', [p for p in lots[0][1] if p[0] >= X_COUPE])]
        for c, l in lots:
            if l: inst.append(dict(nom='i-' + m['nom'] + c, modele=m['nom'], mat=m['mat'], poses=[q for p in l for q in p], niveaux=NIVEAUX.get(m['nom'])))

    # ------------------------------------------------------------------ feuille de sol : gravier clair, pelouses, massifs, ombres cuites
    Fe = FeuilleJardin(GRAVIER); Fe.masque[:] = (0, 0, 128, 0)                   # grain du shader : gravier (le reste du masque) adouci par moitié du grain fin de l'enrobé (un stabilisé, pas des galets)
    dans_zone = lambda e: all(X_PLACE - 6 < p[0] < Fe.X1 + 30 and Fe.Y0 - 20 < p[1] < Fe.Y1 + 20 for p in geo(e))
    flou = lambda a, ray: np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(ray)), float) / 255
    def nappe(pas, graine):
        """Bruit doux de 0 à 1, tiré tous les `pas` m."""
        q = np.random.RandomState(graine); w, h = max(2, int(Fe.LX / pas)), max(2, int(Fe.LY / pas))
        return np.asarray(Image.fromarray((q.rand(h, w) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
    pel = Fe.part([net(e['s']) for e in d['pelouses'] if dans_zone(e)]); fl = Fe.part([net(e['s']) for e in d['fleurs'] if dans_zone(e)])
    # sol nu sous les bosquets : chaque arbre adulte de l'aire teinte la terre autour de lui
    im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im)
    for x, y in arbres:
        if en_jeu(x, y) and not (abs(y) < 11.5 and x > 295): u, v = Fe.px(x, y); dr.ellipse([u - 13, v - 13, u + 13, v + 13], fill=255)
    sous = np.asarray(im.filter(ImageFilter.GaussianBlur(5)), float) / 255
    Fe.peindre(sous, TERRE, 0.8)
    # le gravier vit : plages plus humides, milieu des allées tassé et clair, traces de roues, pas, pied des murs et des bordures sali
    gr = (1 - np.clip(pel + fl, 0, 1))
    Fe.rgb *= (1 + (nappe(3.0, 5) - 0.5) * 0.06 * gr)[..., None]
    hum = np.clip((nappe(9.0, 6) - 0.6) * 4, 0, 1) * gr
    Fe.rgb *= (1 - 0.07 * hum)[..., None] * np.array([1.0, 0.985, 0.95])
    Fe.rgb *= (1 + 0.04 * np.clip(1 - np.abs(Fe.y) / 9.5, 0, 1) * (Fe.x > 296) * gr)[..., None]
    k = 3; im = Image.new('L', (Fe.W * k, Fe.H * k), 0); dr = ImageDraw.Draw(im)
    for y0, xa, xb, ph in ((-4.3, 112, 596, 0.0), (3.7, 112, 596, 2.1), (-7.4, 300, 596, 4.0), (62.5, 262, 596, 1.0), (-61.5, 262, 596, 3.0), (102.5, 262, 596, 5.0), (-100.5, 262, 596, 0.5), (146.0, 275, 596, 2.6)):
        for e in (-0.75, 0.75):
            dr.line([Fe.px(x, y0 + e + 0.9 * math.sin(x / 37.0 + ph) + 0.3 * math.sin(x / 9.0 + ph * 3), k) for x in np.arange(xa, xb, 1.5)], fill=255, width=2)
    for xc, ya, yb in ((360.0, -120, 150), (408.0, -120, 150), (498.0, -120, 150), (580.0, -125, 152), (266.0, -85, 85)):
        for e in (-0.75, 0.75): dr.line([Fe.px(xc + e + 0.7 * math.sin(y / 23.0 + xc), y, k) for y in np.arange(ya, yb, 1.5)], fill=255, width=2)
    roues = np.asarray(im.resize((Fe.W, Fe.H), Image.BOX), float) / 255
    Fe.rgb *= (1 - 0.085 * roues * gr)[..., None]
    pas_ = r.rand(Fe.H, Fe.W)
    Fe.rgb *= (1 - 0.07 * (pas_ > 0.988) * gr + 0.05 * (pas_ < 0.01) * gr)[..., None]
    # bords : au pied des terrasses, des margelles, des pelouses et des massifs le gravier est plus sombre et plus terreux
    plein_ = Fe.part(P_ter + bords_eau, 1) + pel + fl + (Fe.y < Y_SUD - 0.3) + (Fe.y > Y_NORD)
    plein_ = np.clip(plein_, 0, 1); bord = np.clip(flou(plein_, 2.2) * 2.4, 0, 1) * (1 - plein_)
    Fe.peindre(bord, (158, 146, 120), 0.5)
    for sy in (-13.6, 13.6):                                                      # fil d'eau le long de la Grande Allée
        Fe.rgb[Fe.rect(300.0, sy - 0.17, X_FIN, sy + 0.17)] *= 0.9
    # feuilles mortes sous les bosquets : semis ocre, plus serré au pied des arbres
    Fe.peindre(np.clip((nappe(2.6, 33) - 0.5) * 3.5, 0, 1) * np.clip(sous * 1.3, 0, 1), (150, 120, 76), 0.4)       # amas de feuilles, par plages
    semis = r.rand(Fe.H, Fe.W)
    for seuil_, c, force in ((0.94, (170, 140, 92), 0.3), (0.975, (140, 112, 70), 0.45), (0.993, (112, 90, 58), 0.5)):
        Fe.peindre((semis > seuil_) * np.clip(sous * 1.3, 0, 1), c, force)
    # fosses des jeunes arbres de la Grande Allée : carré de terre de 2 m
    for x, y in arbres:
        if abs(y) < 11.5 and x > 295 and en_jeu(x, y): Fe.rgb[Fe.rect(x - 1.0, y - 1.0, x + 1.0, y + 1.0)] = (156, 132, 100)
    # seuil : pavés de granit coupés de trois bandes de dalles
    seuil = Fe.rect(X_PLACE - 1, -16.5, 121.0, 16.5)
    Fe.rgb[seuil] = PAVE; Fe.masque[seuil] = (255, 0, 0, 0)
    for xa in (109.4, 114.4, 119.4):
        b = Fe.rect(xa, -16.5, xa + 1.4, 16.5); Fe.rgb[b] = (196, 195, 188); Fe.masque[b] = (0, 255, 0, 0)
    raies = 1 + 0.05 * np.sign(np.sin(Fe.y * math.pi / 1.6))                      # tonte en bandes
    Fe.rgb += (np.asarray(HERBE, float)[None, None, :] * raies[..., None] - Fe.rgb) * pel[..., None]
    Fe.peindre(fl, (88, 112, 62))
    Fe.masque[(pel + fl) > 0.5] = (0, 0, 255, 0)                                 # herbe et massifs : le grain fin de l'enrobé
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
    # sous les arbres : ombre franche percée de taches de soleil de 0,6 à 2 m, serrées par plages (photos), lisière adoucie
    trous = np.clip((0.62 * nappe(1.5, 32) + 0.38 * nappe(5.0, 31) - 0.53) * 8, 0, 1)
    taches = 0.86 - 0.66 * trous
    Fe.ombre = np.maximum(Fe.ombre, flou(np.asarray(im, float) / 255, 1.6) * taches)
    # ombres du mobilier (chaises, bancs, statues, caisses et leurs têtes, lampes, kiosques, parasols) : l'emprise et sa traînée
    k = 3; im = Image.new('L', (Fe.W * k, Fe.H * k), 0); dr = ImageDraw.Draw(im)
    for o in ombres_kiosques + ombres_obj:
        if o[0] == 'd': u, v = Fe.px(o[1], o[2], k); dr.ellipse([u - o[3] * kx * k, v - o[3] * ky * k, u + o[3] * kx * k, v + o[3] * ky * k], fill=round(o[4] * 255)); continue
        _, x, y, hw, hh, h, cv = o; dx, dy = SH[0] * SH[2] * h, SH[1] * SH[2] * h
        base = [(x - hw, y - hh), (x + hw, y - hh), (x + hw, y + hh), (x - hw, y + hh)]; bout = [(a + dx, b + dy) for a, b in base]
        for quad in [base, bout] + [[base[i], base[(i + 1) % 4], bout[(i + 1) % 4], bout[i]] for i in range(4)]: dr.polygon([Fe.px(a, b, k) for a, b in quad], fill=round(cv * 255))
    Fe.ombre = np.maximum(Fe.ombre, np.asarray(im.resize((Fe.W, Fe.H), Image.BOX), float) / 255)
    Fe.ombre = np.round(Fe.ombre * 24) / 24                                      # paliers : le paquet se comprime mieux, l'œil n'y voit rien
    plein, demi, masq = Fe.plans()
    if os.environ.get('APERCU'):                                                 # plan vu de dessus, pour relire le relevé (jamais versionné)
        vue = np.clip(Fe.rgb, 0, 255) * (1 - 0.62 * Fe.ombre[..., None]); im = Image.fromarray(vue.astype(np.uint8)); dr = ImageDraw.Draw(im)
        for q in solides:
            u, v = Fe.px(q['x'], q['y']); k = Fe.W / Fe.LX; dr.rectangle([u - q['hh'] * k, v - q['hw'] * k, u + q['hh'] * k, v + q['hw'] * k] if 'ca' not in q else [u - 1, v - 1, u + 1, v + 1], outline=(200, 40, 40) if q['tag'] != 'zone-arbre' else (40, 90, 30))
        for a, b, c, e in AIRE: dr.rectangle([Fe.px(a, b), Fe.px(c, e)], outline=(40, 60, 220))
        im.transpose(Image.ROTATE_90).save(os.environ['APERCU'])
        import zlib
        print('octets compressés : sol %d (luminance seule %d, ombre seule %d), sol-c %d, sol-m %d' % tuple(len(zlib.compress(t.tobytes(), 9)) for t in (plein, plein[..., 0], plein[..., 1], demi, masq)))
    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})
    xs = [X_PLACE] + [float(x) for x in np.arange(160.0, X_FIN, 55.0)] + [X_FIN]
    for xa, xb in zip(xs, xs[1:]):
        for ya, yb in ((-160.0, -55.0), (-55.0, 55.0), (55.0, 163.0)):
            sol.face([(xa, ya, 0), (xb, ya, 0), (xb, yb, 0), (xa, yb, 0)], (0, 0, 1), uv=[Fe.uv(xa, ya), Fe.uv(xb, ya), Fe.uv(xb, yb), Fe.uv(xa, yb)])

    # deux moitiés, coupées à l'est du bassin : en regardant la place depuis le bassin, tout l'est du jardin sort du champ (B571)
    deux = lambda nom, mat, m: [dict(nom=nom + c, mat=mat, m=k) for c, k in zip(('', '-est'), couper(m, X_COUPE))]
    mailles = [dict(nom='tuileries-sol', mat='z-sol', m=sol, ombre=1), *deux('tuileries-pierre', 'vcFlatP', T), *deux('tuileries-mobilier', 'vcFlat', F), dict(nom='tuileries-eau', mat='z-eau', m=eau), *deux('tuileries-feuillage', 'z-ajoure', G),
               dict(nom='tuileries-jet', mat=NAPPE, m=jet, ordre=1)] + modeles
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), plans=1, rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), plans=1, rep=1, aniso=4),
                dict(nom='sol-m', l=Fe.W // 2, h=Fe.H // 2, c=4, data=masq.tobytes(), plans=1, rep=1, aniso=1),
                dict(nom='atlas', l=1024, h=1024, c=0, data=atlas()[0], rep=1, aniso=4, srgb=1, type='image/webp')]
    # l'eau des bassins de la place, plus pâle : un grand miroir calme sous le ciel (photos), pas le vert sombre d'une vasque
    mats = [dict(nom='z-ajoure', base=AJOURE, tex={'map': 'atlas'}), dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=SEL), dict(nom='z-eau', base=EAU, tex={}, coul=[round(v, 4) for v in lin((112, 140, 130))])]
    # nombres ronds en binaire (2 mm pour une position) : les octets faibles des flottants sont nuls et le paquet se comprime bien mieux
    PAS = {'position': 512, 'normal': 128, 'uv': 8192, 'color': 256}
    for e in mailles:
        for n_, v in e['m'].a.items(): e['m'].a[n_] = (np.round(np.asarray(v) * PAS[n_]) / PAS[n_]).tolist()
    for i in inst: i['poses'] = (np.round(np.asarray(i['poses']) * 256) / 256).tolist()
    boites = [[round((a + c) / 2, 2), round((b + e) / 2, 2), round((c - a) / 2, 2), round((e - b) / 2, 2)] for a, b, c, e in AIRE]
    sim = {'aire': boites, 'solides': solides, 'trottoirs': []}
    vertes = [net(e['s']) for e in d['pelouses'] + d['fleurs'] if dans_zone(e)]
    vie = {'gens': [], 'garees': [], 'mobilier': mobilier, 'pelouses': [[[round(x, 1), round(y, 1)] for x, y in p] for p in vertes if en_jeu(sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))]}
    comptes = {'arbres': n_arbres, 'statues': n_fig, 'haies': n_haies, 'solides': len(solides), 'instances': {i['nom']: len(i['poses']) // 5 for i in inst}}
    return sim, vie, mailles, textures, mats, inst, comptes


def charger():
    src = os.path.join(HERE, 'data', 'tuileries.json')
    if not os.path.exists(src): raise SystemExit('relevé absent : python3 tools/map/releves.py tuileries --dossier tools/map/data --fetch')
    return json.load(open(src, encoding='utf-8'))
