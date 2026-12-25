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
from zones_tuileries_feuil import Feuillage, atlas, couper, uv, H_AT, PAV, PAV_H, PAV_L, PAV_LA, PAV_FOND, PAV_FOND_A

HERE = os.path.dirname(os.path.abspath(__file__))
X_PLACE = 106.5                      # WORLD.halfW : le sol de la place s'arrête là
X_COUPE = 322.0                      # le jardin est dessiné en deux moitiés de part et d'autre
X_FIN, X_JEU = 600.0, 590.0          # fin de ce que le paquet dessine (le lointain de la place reprend), fin de l'aire de jeu
H_TER, H_PAR = 3.4, 0.9              # dessus des terrasses, parapet (4,3 m : le haut du mur de la place, `MUR_TUILERIES`)
Y_SUD, Y_NORD = -130.0, 157.5        # pied du mur de la terrasse du Bord de l'Eau, muret des Feuillants
ARBRE, EAU, BOIS_PLACE, AJOURE = 'arbre', 'eau-bassin', 'bois-arbre', 'ajoure'      # modèles et matériaux de la place (client/src/zones/)
# grain de sel : un champ que la page ne lit pas. Le texte en base64 d'un paquet peut contenir par hasard, entre deux « + » ou « / »,
# un nom que docs.mjs interdit dans le dépôt (vu en T261) : changer ce nombre change tous les octets sans rien changer à l'image.
SEL = 5
NAPPE, FONTE_EFFACEE = 'nappe-eau', 'vcFlat-efface'                  # nappes des fontaines (texture qui défile), mobilier qui s'efface devant la caméra (T251)
# aire de jeu : boîtes [x0, y0, x1, y1] ; une boîte étroite avance de 3 m dans sa voisine plus large
# T283 : où le lointain de la place garde ses images d'arbres quand le jardin ouvre (`MASSIFS_TERRASSES`, client/src/lointain.ts) :
# rangs le long de la place et terrasses de l'ouest [x0, |y|0, x1, |y|1] ; terrasse du Bord de l'Eau (x au moins, y au plus)
GARDE_PLACE, GARDE_QUAI = [(112.0, 18.0, 135.0, 140.0), (166.0, 137.0, 264.0, 156.0)], (261.0, -134.0)
PAS_TEINTE = 3                       # T285 : palier de la teinte du sol (sur 255, autour de 128)
P_TRONC, P_MOBILIER = 130, 200       # portées (m) : troncs des bosquets ; mobilier cuit d'une moitié du jardin (zones/inst.ts, zones/zones.ts)
AIRE = [(X_PLACE - 3.2, -2.9, 110.0, 2.9), (108.2, -14.5, 140.0, 14.5), (137.0, -90.6, 260.0, 90.6),
        (257.0, Y_SUD, X_JEU, 113.0), (257.0, 110.0, X_JEU, 137.5), (271.0, 134.5, X_JEU, Y_NORD)]

GRAIN_SABLE = 176
# T287 : plates-bandes de buis au pied des murs (a, b, demi-épaisseur, hauteur, bouts fermés) : recoins nord et sud derrière les piles
# de la grille, pieds des deux murs du couloir, retour du mur sud à l'entrée du fer à cheval, pied est, retour et flanc de la terrasse
# du Jeu de Paume. `client/test/t287.test.mjs` fait le tour de l'aire et échoue si un marcheur bute à plus de 1,2 m de tout dessin.
BUIS = [((110.7, 16.15), (116.6, 16.15), 1.45, 1.1, ''), ((109.9, -15.95), (115.75, -15.95), 1.2, 1.1, ''),
        ((116.8, 15.0), (136.7, 14.9), 0.32, 0.7, 'b'), ((116.0, -14.8), (135.9, -14.8), 0.2, 0.7, 'b'), ((136.55, -23.0), (136.55, -15.1), 0.42, 0.7, 'a'),
        ((256.42, 91.0), (256.42, 138.0), 0.55, 0.7, ''), ((256.9, 138.0), (271.04, 137.95), 0.4, 0.7, ''), ((270.68, 138.4), (270.68, 157.4), 0.36, 0.7, '')]

PIERRE, PIERRE_B, SOCLE, BALUSTRE = (200, 197, 186), (210, 207, 197), (180, 177, 166), (170, 166, 154)
MARBRE, GRAVIER, TERRE, HERBE = (214, 208, 196), (240, 226, 184), (224, 198, 150), (172, 190, 98)
PLOMB, BRONZE = (150, 156, 162), (92, 118, 100)                                        # T320 : statues de plomb et de bronze
PAVE, FONTE, VERT, VERT_B = (176, 177, 174), (59, 74, 71), (124, 172, 62), (70, 100, 62)
HAIE, ZINC, VITRE, BOIS, KIOSQUE = (72, 94, 46), (150, 148, 142), (44, 52, 58), (104, 90, 72), (66, 98, 78)


# gain d'une face verticale à l'ombre (T271) : le gravier clair lui renvoie une lumière chaude ; `RENVOI_TOURNE` : le même, modéré, pour
# un modèle d'instances, dont chaque copie est tournée autrement et dont on ne sait donc pas quelle face est à l'ombre
RENVOI, RENVOI_TOURNE = (2.35, 1.72, 0.95), (1.3, 1.1, 0.85)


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


def dist_seg(p, a, b):
    """Distance du point `p` au segment [a, b]."""
    L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2))
    return math.dist(p, (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))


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
    def __init__(self, local=False, rv=RENVOI): super().__init__(None); self.local, self.rv = local, rv         # local : couleurs brutes, le renvoi est posé par `cuire` une fois la pose connue

    def plan(self, pts, c, vers=None, k=1.0):
        a, b, d = pts[0], pts[1], pts[2]
        u = [b[i] - a[i] for i in range(3)]; v = [d[i] - a[i] for i in range(3)]
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); m = math.sqrt(sum(q * q for q in n)) or 1.0
        if vers is not None and sum(n[i] * vers[i] for i in range(3)) < 0: m = -m
        nl = sum(n[i] / m * VERS_SOLEIL[i] for i in range(3))
        if not self.local and nl < 0.05 and abs(n[2] / m) < 0.5:
            c = [x * f * k for x, f in zip(lin(c) if not isinstance(c, list) else c, self.rv)]; k = 1.0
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
        le grain du shader couvre un palier de 1,2 %. Couverture d'ombre par paliers de 10 sur 255 (le flou de `plans` défaisait ceux de la cuisson).
        T285 : teinte (demi-résolution) par paliers de `PAS_TEINTE` autour du neutre, 122 Ko de moins dans le paquet et rien de vu au sol."""
        plein, demi, masque = super().plans(); plein[..., 0] = np.minimum(255, plein[..., 0] // 3 * 3 + 1)
        plein[..., 1] = np.minimum(255, (plein[..., 1].astype(int) + 5) // 10 * 10)
        demi[:] = np.clip((demi.astype(int) - 128 + PAS_TEINTE // 2) // PAS_TEINTE * PAS_TEINTE + 128, 0, 255)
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
    F = Volumes(rv=(1.75, 1.6, 1.35))                           # bois, fonte, clôtures
    G = Feuillage()                         # atlas ajouré : bosquets taillés, haies, bordures
    # ------------------------------------------------------------------ terrasses : murs, parapets, dessus
    dessus_ter = []                         # triangles des dessus, posés sur la feuille de sol
    def mur(a, b, n, za, zb, parapet=True):
        """Mur de a à b (normale n vers le jardin), haut de za en a et zb en b ; socle, corps, parapet à panneaux."""
        L = math.dist(a, b)
        if L < 0.05: return
        Pt = lambda s, z, dn=0.0: (a[0] + (b[0] - a[0]) * s / L + n[0] * dn, a[1] + (b[1] - a[1]) * s / L + n[1] * dn, z)
        Z = lambda s: za + (zb - za) * s / L
        G.mur(a, b, n, za, zb)
        if min(za, zb) > 1.5:                                                     # pilastres plats tous les 9 m, en relief
            t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            for i in range(1, int(L / 9.0) + 1 if L > 12 else 0):
                s0 = L * i / (int(L / 9.0) + 1); h = Z(s0) - 0.06
                T.plan([Pt(s0 - 0.32, 0, 0.09), Pt(s0 + 0.32, 0, 0.09), Pt(s0 + 0.32, h, 0.09), Pt(s0 - 0.32, h, 0.09)], PIERRE_B, n, 0.97)
                for e in (-1, 1): T.plan([Pt(s0 + 0.32 * e, 0, 0), Pt(s0 + 0.32 * e, 0, 0.09), Pt(s0 + 0.32 * e, h, 0.09), Pt(s0 + 0.32 * e, h, 0)], PIERRE_B, (t[0] * e, t[1] * e, 0), 0.9)
        if min(za, zb) > 0.6:                                                     # cordon sous la balustrade
            T.plan([Pt(0, za - 0.16), Pt(L, zb - 0.16), Pt(L, zb - 0.04, 0.11), Pt(0, za - 0.04, 0.11)], PIERRE_B, (n[0], n[1], -1), 0.8)
            T.plan([Pt(0, za - 0.04, 0.11), Pt(L, zb - 0.04, 0.11), Pt(L, zb + 0.05, 0.11), Pt(0, za + 0.05, 0.11)], PIERRE_B, n, 1.03)
            T.plan([Pt(0, za + 0.05, 0.11), Pt(L, zb + 0.05, 0.11), Pt(L, zb + 0.05, 0), Pt(0, za + 0.05, 0)], PIERRE_B, (0, 0, 1))
        if not parapet: return
        T.plan([Pt(0, za + H_PAR - 0.16, 0.08), Pt(L, zb + H_PAR - 0.16, 0.08), Pt(L, zb + H_PAR, 0.08), Pt(0, za + H_PAR, 0.08)], PIERRE_B, n)
        T.plan([Pt(0, za + H_PAR, 0.08), Pt(L, zb + H_PAR, 0.08), Pt(L, zb + H_PAR, -0.3), Pt(0, za + H_PAR, -0.3)], PIERRE_B, (0, 0, 1))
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
            dessus_ter.append([(p[q][0], p[q][1], haut(*p[q])) for q in (i, j, k)])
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

    # T287 : buis au pied des murs. L'aire de jeu est faite de boîtes droites : par endroits elle s'arrête 1,1 à 3,3 m avant le mur
    # dessiné (les deux recoins derrière les piles de la grille, le pied est et le retour de la terrasse du Jeu de Paume, le couloir),
    # et le marcheur butait là sur rien. Une plate-bande de buis taillé remplit chaque marge : il bute sur elle. Pas de solide : c'est
    # le bord de l'aire qui arrête, et le catalogue (`aire`, shared/zones.ts, que le serveur lit aussi) ne bouge pas.
    def buis(a, b, e, h, bouts=''):
        G.haie(a, b, e, h); L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (u[1], -u[0])
        for p, sg, c in ((a, -1, 'a'), (b, 1, 'b')):
            if c in bouts: G.bande((p[0] + n[0] * e, p[1] + n[1] * e), (p[0] - n[0] * e, p[1] - n[1] * e), 0, h, 'haie', [0.8, 0.8, 0.7], (u[0] * sg, u[1] * sg, 0))
    for a, b, e, h, bouts in BUIS: buis(a, b, e, h, bouts)

    # ------------------------------------------------------------------ pavillons jumeaux sur les terrasses (Jeu de Paume, Orangerie)
    # T287 : plus deux boîtes crème à baies noires. Les murs sont des pans de l'atlas découpé (bande `pavillon`, zones_tuileries_feuil.py) :
    # chaque baie est un trou dans le pan de façade, et son vitrage un second pan 45 cm derrière, si bien que l'embrasure a une vraie
    # profondeur quand on se déplace. En volumes : corniche débordante et son dessous, portiques des petits côtés (poutre, deux paires de
    # colonnes sur leurs dés), frontons à rampants, toit de zinc à deux pans et sa verrière. Posés sur le dessus de la terrasse (H_TER).
    # Le long côté de l'Orangerie tourné vers le jardin est une arcade aveugle (de mémoire du bâtiment : aucune photo du dossier ne le montre).
    def pan(a, b, za, zb, tuile, t0, t1, n, g):
        nl = max(0.0, n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1]); p0, p1 = PAV[tuile]
        c = [g * (0.74 + 0.3 * nl)] * 3 if tuile in ('vitre', 'verriere') else [g * v for v in (0.5 + 0.62 * nl, 0.485 + 0.6 * nl, 0.45 + 0.55 * nl)]
        U = [uv('pavillon', p0 + 1.5, t0), uv('pavillon', p1 - 1.5, t0), uv('pavillon', p1 - 1.5, t1), uv('pavillon', p0 + 1.5, t1)]
        G.face([(*a, za), (*b, za), (*b, zb), (*a, zb)], (*n, 0), uv=U, color=[c] * 4)
    for nom, (x0, y0, x1, y1) in BAT.items():
        z0, ym, av = H_TER, (y0 + y1) / 2, 1.25; rb = np.random.RandomState(round(x0)); zm = z0 + PAV_H
        nb = round((x1 - x0 - 1.2) / PAV_L); pas = (x1 - x0 - 1.2) / nb
        for y, sy in ((y0, -1), (y1, 1)):                                         # longs côtés : une travée par baie, pierre nue aux angles
            n = (0, sy); aveugle = nom == 'orangerie' and sy > 0; yf = y - sy * 0.45
            for xa, xb in ((x0, x0 + 0.6), (x1 - 0.6, x1)): pan((xa, y), (xb, y), z0, zm, 'pierre', 0, 1, n, 1.0)
            for i in range(nb):
                xa = x0 + 0.6 + i * pas; xb = xa + pas; g = 0.96 + 0.08 * rb.rand()
                pan((xa, y), (xb, y), z0, zm, 'travee', 0, 1, n, g)
                if aveugle: pan((xa, yf), (xb, yf), z0 + PAV_FOND[0], z0 + PAV_FOND[1], 'pierre', PAV_FOND[0] / PAV_H, PAV_FOND[1] / PAV_H, n, 0.7)
                else: pan((xa, yf), (xb, yf), z0 + PAV_FOND[0], z0 + PAV_FOND[1], 'vitre', 0, 1, n, g)
        for x, sx in ((x0, -1), (x1, 1)):                                         # petits côtés : grande arcade vitrée sous un portique
            n = (sx, 0); xf, xe, cote = x - sx * 0.55, x + sx * av, 'o' if sx < 0 else 'e'; ya, yb = ym - PAV_LA / 2, ym + PAV_LA / 2
            pan((x, y0), (x, ya), z0, zm, 'pierre', 0, 1, n, 0.86); pan((x, yb), (x, y1), z0, zm, 'pierre', 0, 1, n, 0.86); pan((x, ya), (x, yb), z0, zm, 'arche', 0, 1, n, 0.86)
            pan((xf, ya), (xf, yb), z0 + PAV_FOND_A[0], z0 + PAV_FOND_A[1], 'verriere', 0, 1, n, 0.95)
            T.bloc(min(x, xe), y0, max(x, xe), y1, z0 + 6.2, zm, PIERRE_B, 'bsn' + cote)
            for s in (-1, 1):
                yc = ym + s * 3.4; xp = sorted((x + sx * 0.3, xe)); T.bloc(xp[0], yc - 1.1, xp[1], yc + 1.1, z0, z0 + 1.2, PIERRE, 'hsn' + cote)
                for dy in (-0.65, 0.65):
                    T.prisme(x + sx * 0.78, yc + dy, 0.37, 0.31, z0 + 1.2, z0 + 5.9, 6, PIERRE_B); T.prisme(x + sx * 0.78, yc + dy, 0.31, 0.46, z0 + 5.9, z0 + 6.2, 4, PIERRE_B, rot=math.pi / 4)
            # fronton : tympan, rampants (dessus, face, dessous)
            zb, zh, xr = z0 + 7.35, z0 + 10.75, xe + sx * 0.4; k = (zh - zb) / (ym - y0 + 0.4)
            T.plan([(xe, y0 - 0.4, zb), (xe, y1 + 0.4, zb), (xe, ym, zh)], PIERRE, (sx, 0, 0), 0.96)
            T.plan([(xe + sx * 0.03, y0 + 1.6, zb + 0.32), (xe + sx * 0.03, y1 - 1.6, zb + 0.32), (xe + sx * 0.03, ym, zh - 0.75)], PIERRE, (sx, 0, 0), 0.84)   # creux du tympan
            for s in (-1, 1):
                yr = y0 - 0.4 if s < 0 else y1 + 0.4; yi = yr - s * 0.35 / k
                T.plan([(xe, yr, zb), (xr, yr, zb), (xr, ym, zh), (xe, ym, zh)], PIERRE_B, (0, s, 2.2))
                T.plan([(xr, yr, zb), (xr, ym, zh), (xr, ym, zh - 0.35), (xr, yi, zb)], PIERRE_B, (sx, 0, 0), 1.04)
                T.plan([(xr, yi, zb), (xr, ym, zh - 0.35), (xe, ym, zh - 0.35), (xe, yi, zb)], PIERRE_B, (0, -s, -2.2), 0.8)
        # corniche et son dessous, toit de zinc à deux pans juste sous la ligne des frontons, plat du faîte, verrière
        T.bloc(x0 - av - 0.4, y0 - 0.4, x1 + av + 0.4, y1 + 0.4, zm, z0 + 7.35, PIERRE_B, 'hbsnoe')
        k = 3.4 / (ym - y0 + 0.4); zf = z0 + 10.63 - 1.2 * k
        for s in (-1, 1):
            yr = y0 - 0.4 if s < 0 else y1 + 0.4
            T.plan([(x0 - av, yr, z0 + 7.23), (x1 + av, yr, z0 + 7.23), (x1 + av, ym + s * 1.2, zf), (x0 - av, ym + s * 1.2, zf)], ZINC, (0, s, 2.2), 1.0 if s < 0 else 0.94)
        T.plan([(x0 - av, ym - 1.2, zf), (x1 + av, ym - 1.2, zf), (x1 + av, ym + 1.2, zf), (x0 - av, ym + 1.2, zf)], ZINC, (0, 0, 1), 1.05)
        T.bloc(x0 + 4, ym - 0.95, x1 - 4, ym + 0.95, zf, zf + 0.4, (150, 170, 182), 'hsnoe')

    # ------------------------------------------------------------------ bassins : margelle de pierre, eau, solides
    eau = Maille({'position': 3, 'normal': 3, 'uv': 2})
    bords_eau = []; plans_eau = []; jet = Maille({'position': 3, 'uv': 2})
    def bassin(poly, h, large, creux):
        """Margelle moulurée (socle, bandeau, dessus, nez, paroi mouillée) et plan d'eau à `creux` m sous le dessus. Rend le contour
        extérieur et le niveau de l'eau. Une bande plus sombre le long du bord (le reflet des arbres), essayée en dents puis en ligne
        ondulée sur un second matériau, se lisait comme une marche : le matériau de l'eau n'a pas de couleur par sommet pour un dégradé."""
        poly = net(poly); cx, cy = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        dec = lambda e: [(cx + (x - cx) * (1 + e / math.dist((x, y), (cx, cy))), cy + (y - cy) * (1 + e / math.dist((x, y), (cx, cy)))) for x, y in poly]
        # profil du dehors vers l'eau : (retrait, hauteur), puis par face (teinte, éclat, sens radial de la normale, part verticale)
        prof = [(large + 0.07, 0.0), (large + 0.07, h * 0.4), (large, h * 0.48), (large, h - 0.035), (large - 0.05, h), (0.1, h), (0.0, h - 0.05), (0.0, h - creux)]
        faces = [(SOCLE, 1.0, 1, 0), (PIERRE, 1.0, 1, 1), (PIERRE_B, 0.96, 1, 0), (PIERRE_B, 1.04, 1, 1), (PIERRE_B, 1.0, 0, 1), (PIERRE_B, 0.92, -1, 1), ((104, 104, 90), 1.0, -1, 0)]
        ann = [dec(e) for e, _ in prof]; ext = ann[0]; zw = h - creux + 0.01; uv = lambda p: (p[0] / 9.7, p[1] / 9.7)
        for i in range(len(poly)):
            j = (i + 1) % len(poly); nx, ny = (ext[i][0] + ext[j][0]) / 2 - cx, (ext[i][1] + ext[j][1]) / 2 - cy
            for k, (c, e, sr, sz) in enumerate(faces):
                z0, z1 = prof[k][1], prof[k + 1][1]
                T.plan([(*ann[k][i], z0), (*ann[k][j], z0), (*ann[k + 1][j], z1), (*ann[k + 1][i], z1)], c, (nx * sr, ny * sr, sz * math.hypot(nx, ny)), e)
        for a, b in zip(poly, poly[1:] + poly[:1]): eau.face([(cx, cy, zw), (*a, zw), (*b, zw)], (0, 0, 1), uv=[uv((cx, cy)), uv(a), uv(b)])
        bords_eau.append(ext); plans_eau.append((poly, (cx, cy), zw))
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
    def clore(ext, z, prof):
        """Solides d'un bassin, au contour extérieur de sa margelle (T283) : une boîte tournée par pan, posée contre lui vers le dedans,
        et des bandes droites pour le cœur. Trois boîtes droites laissaient 252 m² d'eau de l'octogone à portée de pied."""
        s = 1 if aire_s(ext) > 0 else -1
        for a, b in zip(ext, ext[1:] + ext[:1]):
            L = math.dist(a, b)
            if L < 0.05: continue
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, ny = -uy * s, ux * s
            solide((a[0] + b[0]) / 2 + nx * prof / 2, (a[1] + b[1]) / 2 + ny * prof / 2, L / 2, prof / 2, 'zone-bassin', z, ux, uy)
        for xm, u, v in bandes(ext, 2.0, min(p[0] for p in ext) + prof - 0.2, max(p[0] for p in ext) - prof + 0.2):
            if v - u > 2 * prof: solide(xm, (u + v) / 2, 1.0, (v - u) / 2 - prof + 0.2, 'zone-bassin', z)
    clore(octo_ext, 0.4, 1.6)
    for b in d['bassins']:
        if 'Exèdre' in b.get('name', ''): clore(bassin(b['s'], 0.24, 0.45, 0.13)[0], 0.2, 1.6)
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
        rk = np.random.RandomState(round(x0 * 10))                                # un tirage à part : le semis des chaises ne dépend pas des volets
        # entre les couvre-joints : panneau plein en bas, volet à lames ou vitre en haut, chacun avec l'ombre de son cadre
        for (ax, ay), (bx, by), nb_, (n0_, n1_) in (((x0, y0), (x1, y0), nx, (0, -1)), ((x1, y0), (x1, y1), ny, (1, 0)), ((x1, y1), (x0, y1), nx, (0, 1)), ((x0, y1), (x0, y0), ny, (-1, 0))):
            pt = lambda t, z: (ax + (bx - ax) * t + n0_ * 0.012, ay + (by - ay) * t + n1_ * 0.012, z); m_ = 0.13 / nb_
            rect = lambda ta, tb, za, zb, c, k=1.0: F.plan([tuple(v + (0.01 * w if zb - za < 0.1 else 0) for v, w in zip(pt(t, z), (n0_, n1_, 0))) for t, z in ((ta, za), (tb, za), (tb, zb), (ta, zb))], c, (n0_, n1_, 0), k)
            for i in range(nb_):
                ta, tb = i / nb_ + m_, (i + 1) / nb_ - m_; rect(ta, tb, 0.5, 1.14, (80, 114, 90), 0.94 + 0.12 * rk.rand())
                if i % 3 == 1: rect(ta, tb, 1.3, 2.4, (70, 84, 92), 0.9 + 0.3 * rk.rand()); rect(ta, tb, 1.84, 1.88, clair)
                else:
                    rect(ta, tb, 1.3, 2.4, (84, 120, 96), 0.94 + 0.12 * rk.rand())
                    for q in range(3): rect(ta, tb, 1.52 + q * 0.29, 1.61 + q * 0.29, (40, 60, 48))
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
        # T287 : le solide prend la tablette du comptoir (34 cm à 1 m du sol : un marcheur appuyé au kiosque l'avait dans le ventre)
        solide(xm, ym + vers * 0.17, (x1 - x0) / 2, (y1 - y0) / 2 + 0.17, 'zone-kiosque', 3.0); ombres_kiosques.append(('b', xm, ym, (x1 - x0) / 2 + 0.7, (y1 - y0) / 2 + 0.7, 2.9, 0.88))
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
    n_haies = 0; parterres = []; segs_haies = []
    for hz in d['haies']:
        g = net(geo(hz)); xs, ys = [p[0] for p in g], [p[1] for p in g]
        if not (len(g) >= 2 and all(en_zone(p) for p in g) and max(xs) < X_JEU and en_jeu(sum(xs) / len(g), sum(ys) / len(g))): continue
        ferme = 's' in hz; segs = list(zip(g, g[1:] + (g[:1] if ferme else [])))
        if sum(math.dist(a, b) for a, b in segs) < 12: continue
        n_haies += 1; segs_haies += segs
        # T283 : un solide par segment, les courts compris et un peu allongés (les contours courbes du parterre nord, en segments
        # de moins de 1,5 m, n'en avaient pas : on entrait dans le massif). Chaque flanc est prolongé jusqu'à l'onglet avec son voisin :
        # coupés d'équerre, deux segments qui tournent laissaient voir le gravier par une fente claire du côté extérieur.
        segs = [q for q in segs if math.dist(*q) > 0.05]; dirs = [((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)) for a, b in segs]
        def onglet(i, j):
            if not (ferme or (0 <= i and j < len(segs))): return 0.0
            u, v = dirs[i % len(segs)], dirs[j % len(segs)]; t = math.acos(max(-1.0, min(1.0, u[0] * v[0] + u[1] * v[1])))
            return min(0.45, 0.45 * math.tan(t / 2))
        for i, (a, b) in enumerate(segs):
            L = math.dist(a, b); u = dirs[i]; ea, eb = onglet(i - 1, i), onglet(i, i + 1)
            solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2 + (0.3 if L <= 1.5 else 0.0), 0.45, 'zone-haie', 0.8, u[0], u[1])
            G.haie((a[0] - u[0] * ea, a[1] - u[1] * ea), (b[0] + u[0] * eb, b[1] + u[1] * eb), 0.45, 0.8)

    # parterres du fer à cheval (photos) : rangs de lavande et rosiers en bordure, derrière leur haie
    est_parterre = lambda e: len(geo(e)) > 5 and abs(aire_s(net(geo(e)))) > 600 and 150 < centre(e)[0] < 262 and abs(centre(e)[1]) < 90 and 's' in e
    ronds = [(*centre(e), 4.2) for e in d['haies'] if 's' in e and abs(aire_s(net(e['s']))) < 30]
    for e in d['haies'] + d['pelouses']:
        if not est_parterre(e): continue
        g = net(e['s']); G.bordure(g, 'fleurs', 0.85, 1.6, [0.95, 0.95, 0.85])
        # T283 : le parterre nord est relevé avec une haie en bande qui s'ouvre au sud-est (8,8 m sans haie) : on y entrait. Tout côté
        # du massif sans haie à moins de 1 m reçoit la même haie basse et son solide, comme au sud où le relevé la donne fermée.
        for a, b in zip(g, g[1:] + g[:1]):
            L = math.dist(a, b); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if L > 1.0 and min(dist_seg(m, u, v) for u, v in segs_haies) > 1.0:
                G.haie(a, b, 0.45, 0.8); solide(*m, L / 2 + 0.3, 0.45, 'zone-haie', 0.8, (b[0] - a[0]) / L, (b[1] - a[1]) / L)
        for xm, a, b in bandes(g, 1.7, min(p[0] for p in g) + 3.0, max(p[0] for p in g) - 3.0):
            bouts = [(a + 3.2, b - 3.2)]
            for x, y, ray in ronds:
                c = math.sqrt(max(0.0, ray * ray - (xm - x) ** 2))
                if c: bouts = [q for u, v in bouts for q in ((u, min(v, y - c)), (max(u, y + c), v))]
            for u, v in bouts:
                if v - u > 1.5: G.rang((xm, u), (xm, v), 0.5, [1.9, 1.65, 3.4]); parterres.append((xm, u, v))
    # pelouses : arceaux de fonte verte, ouverts au milieu des grands côtés ; massifs : fleurs sur le pourtour
    for e in d['pelouses']:
        g = net(e['s'])
        if len(g) < 3 or not en_jeu(*centre(e)) or max(p[0] for p in g) > X_JEU or (abs(centre(e)[1]) < 90 and 190 < centre(e)[0] < 262): continue      # les parterres du fer à cheval ont leur haie
        for a, b in G.bordure(g, 'arceaux', 0.32, 0.05, [1.1, 1.15, 1.0], porte=3.0):
            L = math.dist(a, b)
            if L > 0.8: solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.04, 'zone-arceaux', 0.32, (b[0] - a[0]) / L, (b[1] - a[1]) / L)
    for e in d['fleurs']:
        g = net(e['s'])
        if len(g) >= 3 and X_PLACE < centre(e)[0] < X_FIN and abs(centre(e)[1]) < 140: G.bordure(g, 'fleurs', 0.6, 0.1, [1.05, 1.05, 0.95])
        # T287 : un massif posé sur l'allée, hors de toute pelouse à arceaux (un seul au relevé, au pied est de la terrasse du Jeu de
        # Paume), se traversait : son emprise est un solide, par bandes d'un mètre au plus
        if len(g) >= 3 and en_jeu(*centre(e)) and not any(dedans(net(q['s']), *centre(e)) for q in d['pelouses'] if len(q.get('s', ())) >= 3):
            xa, xb = min(p[0] for p in g), max(p[0] for p in g); pas = (xb - xa) / math.ceil(xb - xa)
            for xm, u, v in bandes(g, pas, xa, xb - 1e-6): solide(xm, (u + v) / 2, pas / 2, (v - u) / 2, 'zone-massif', 0.6)
        # T285 : au bout est, les massifs du sud ont leur centre au-delà de la fin du paquet et n'étaient pas dessinés (le nord fleuri,
        # le sud nu) : leurs côtés à moins de 12 m de la fin le sont ; et tout massif du bout a un second rang plus haut en retrait
        # (plantation d'été de 0,6 à 1,2 m sur les photos, pas un liseré)
        if len(g) >= 3 and min(p[0] for p in g) > X_JEU and abs(centre(e)[1]) < 140:
            pres = [p for p in g if p[0] < X_FIN + 12]
            if centre(e)[0] >= X_FIN and len(pres) >= 2:
                for a, b in zip(g, g[1:] + g[:1]):
                    if a[0] < X_FIN + 12 and b[0] < X_FIN + 12 and math.dist(a, b) > 0.3: G.bande(a, b, 0, 0.6, 'fleurs', [1.05, 1.05, 0.95], u0=a[0] + a[1], dos=[0.84, 0.84, 0.76])
            cx, cy = (sum(p[0] for p in pres) / len(pres), sum(p[1] for p in pres) / len(pres)) if pres else (0, 0)
            for a, b in zip(g, g[1:] + g[:1]):
                if not (a[0] < X_FIN + 12 and b[0] < X_FIN + 12) or math.dist(a, b) < 1.5: continue
                ra, rb = [(p[0] + (cx - p[0]) * 0.3, p[1] + (cy - p[1]) * 0.3) for p in (a, b)]
                if math.dist(ra, rb) > 1.0: G.bande(ra, rb, 0, 1.05, 'fleurs', [1.16, 1.1, 1.0], u0=a[0] * 1.7 + a[1], dos=[0.9, 0.86, 0.8])

    # ------------------------------------------------------------------ modèles d'instances (repère local, tournés vers +x)
    def modele(nom, mat, fab):
        m = Volumes(local=True); fab(m); C, N = m.a['color'], m.a['normal']
        if mat == 'vcFlatP':
            for i in range(0, len(N), 3):
                if abs(N[i + 1]) < 0.5: C[i:i + 3] = [v * f for v, f in zip(C[i:i + 3], RENVOI_TOURNE)]
        return dict(nom=nom, mat=mat, m=m, modele=True)
    def socle(m, l, h, c=PIERRE_B):
        """Piédestal mouluré : base débordante, dé, corniche (demi-côté l, hauteur h)."""
        m.bloc(-l - 0.13, -l - 0.13, l + 0.13, l + 0.13, 0, 0.2, PIERRE, 'hsnoe'); m.bloc(-l, -l, l, l, 0.2, h - 0.16, c, 'snoe')
        m.bloc(-l - 0.1, -l - 0.1, l + 0.1, l + 0.1, h - 0.16, h, c, 'hsnoe', 1.04)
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
    # T320 (B638) : les 41 piédestaux portaient trois figures. Sept silhouettes d'origine de plus (aucune œuvre copiée), drapées, de
    # marbre, de plomb ou de bronze, toutes cuites dans la pierre : plus de lot d'instances pour les statues.
    def buste(m, c, x, y, z, k=1.0):
        """Hanches, torse, épaules, cou et tête depuis la taille z ; rend la hauteur des épaules."""
        m.prisme(x, y, 0.2 * k, 0.165 * k, z, z + 0.28 * k, 5, c); m.prisme(x, y, 0.165 * k, 0.21 * k, z + 0.28 * k, z + 0.66 * k, 5, c)
        m.prisme(x, y, 0.21 * k, 0.075 * k, z + 0.66 * k, z + 0.76 * k, 5, c); m.prisme(x + 0.02, y, 0.06 * k, 0.1 * k, z + 0.76 * k, z + 0.9 * k, 5, c)
        m.prisme(x + 0.02, y, 0.1 * k, 0.045 * k, z + 0.9 * k, z + 1.07 * k, 5, c, True); return z + 0.62 * k
    def membre(m, c, pts, r=0.055, n=3):
        """Bras, jambe ou queue : des barres bout à bout, qui s'affinent."""
        for i in range(len(pts) - 1): barre(m, pts[i], pts[i + 1], r * (1 - 0.18 * i), r * (1 - 0.18 * (i + 1)), n, c)
    def fig_flambeau(m, c=MARBRE):
        """Figure en robe longue, un bras levé qui tient une coupe : la silhouette la plus haute."""
        socle(m, 0.42, 1.5); m.bloc(-0.3, -0.3, 0.3, 0.3, 1.5, 1.57, c, 'hsnoe'); z = 1.57
        m.prisme(0, 0, 0.27, 0.19, z, z + 0.9, 6, c); e = buste(m, c, 0, 0, z + 0.86)
        membre(m, c, [(0, -0.2, e), (0.12, -0.3, e + 0.38), (0.2, -0.27, e + 0.78)]); m.prisme(0.2, -0.27, 0.03, 0.11, e + 0.78, e + 0.95, 4, c, True)
        membre(m, c, [(0, 0.2, e), (0.04, 0.3, e - 0.36), (0.16, 0.26, e - 0.6)]); m.bloc(-0.28, -0.2, -0.17, 0.24, z + 0.1, e + 0.05, c, 'snoe', 0.94)
    def fig_assise(m, c=MARBRE):
        """Figure assise sur un rocher, une main au menton : silhouette ramassée."""
        socle(m, 0.5, 1.3); z = 1.3; m.bloc(-0.42, -0.36, 0.12, 0.36, z, z + 0.52, c, 'hsnoe', 0.92)
        for y in (-0.14, 0.14): membre(m, c, [(-0.1, y, z + 0.62), (0.36, y * 1.1, z + 0.6), (0.42, y * 1.2, z + 0.06)], 0.095, 4)
        e = buste(m, c, -0.14, 0, z + 0.52)
        membre(m, c, [(-0.14, -0.2, e), (0.14, -0.2, e - 0.3), (0.0, -0.08, e + 0.14)]); membre(m, c, [(-0.14, 0.2, e), (-0.3, 0.32, e - 0.34), (-0.26, 0.3, e - 0.6)])
    def fig_course(m, c=MARBRE):
        """Figure qui court : corps jeté en avant, une jambe en arrière, bras en balancier, écharpe au vent."""
        socle(m, 0.42, 1.5); m.bloc(-0.3, -0.3, 0.3, 0.3, 1.5, 1.57, c, 'hsnoe'); z = 1.57
        membre(m, c, [(0.02, 0.08, z + 0.95), (0.22, 0.09, z + 0.5), (0.12, 0.08, z)], 0.1, 4); membre(m, c, [(-0.02, -0.08, z + 0.95), (-0.3, -0.09, z + 0.62), (-0.62, -0.08, z + 0.5)], 0.1, 4)
        barre(m, (0.0, 0, z + 0.88), (0.3, 0, z + 1.52), 0.2, 0.19, 6, c); m.prisme(0.31, 0, 0.19, 0.07, z + 1.5, z + 1.58, 5, c)
        m.prisme(0.37, 0, 0.07, 0.1, z + 1.56, z + 1.7, 5, c); m.prisme(0.37, 0, 0.1, 0.045, z + 1.7, z + 1.86, 5, c, True)
        membre(m, c, [(0.28, -0.2, z + 1.46), (0.52, -0.24, z + 1.3), (0.7, -0.2, z + 1.55)]); membre(m, c, [(0.28, 0.2, z + 1.46), (0.02, 0.26, z + 1.3), (-0.2, 0.24, z + 1.42)])
        m.bloc(-0.12, 0.06, 0.02, 0.2, z, z + 0.7, c, 'snoe', 0.94)
        for sg in (1, -1): m.plan([(0.1, 0.0, z + 1.5), (-0.5, 0.1, z + 1.64), (-0.58, -0.05, z + 1.3), (-0.02, -0.04, z + 1.22)], c, (0, sg, 0.2 * sg), 1.0 if sg > 0 else 0.85)
    def terme(m, c=MARBRE):
        """Terme : un buste sur une gaine qui s'évase vers le haut, sans piédestal."""
        m.bloc(-0.34, -0.34, 0.34, 0.34, 0, 0.22, PIERRE, 'hsnoe'); m.prisme(0, 0, 0.26, 0.38, 0.22, 1.95, 4, c, rot=math.pi / 4)
        m.bloc(-0.31, -0.31, 0.31, 0.31, 1.95, 2.05, c, 'hbsnoe', 1.04); m.prisme(0, 0, 0.3, 0.26, 2.05, 2.35, 5, c); m.prisme(0, 0, 0.26, 0.08, 2.35, 2.47, 5, c)
        m.prisme(0.02, 0, 0.065, 0.11, 2.47, 2.62, 5, c); m.prisme(0.02, 0, 0.11, 0.05, 2.62, 2.82, 5, c, True)
    def fig_groupe(m, c=PLOMB):
        """Groupe : une grande figure drapée, une main sur l'épaule d'une plus petite qui lève le bras."""
        socle(m, 0.55, 1.4); z = 1.4
        m.prisme(-0.05, 0.16, 0.27, 0.19, z, z + 0.9, 6, c); e = buste(m, c, -0.05, 0.16, z + 0.86)
        m.prisme(0.1, -0.24, 0.2, 0.14, z, z + 0.62, 5, c); f = buste(m, c, 0.1, -0.24, z + 0.58, 0.7)
        membre(m, c, [(-0.05, -0.04, e), (0.06, -0.2, e - 0.3), (0.1, -0.34, f + 0.02)]); membre(m, c, [(-0.05, 0.36, e), (0.1, 0.44, e - 0.3), (0.3, 0.36, e - 0.2)])
        membre(m, c, [(0.1, -0.38, f), (0.26, -0.42, f + 0.2), (0.3, -0.36, f + 0.5)], 0.04)
    def fauve(m, c=BRONZE):
        """Fauve assis, de bronze : croupe au sol, antérieurs droits, tête haute, queue ramenée."""
        socle(m, 0.5, 1.2); m.bloc(-0.44, -0.3, 0.44, 0.3, 1.2, 1.28, c, 'hsnoe'); z = 1.28
        m.prisme(-0.2, 0, 0.3, 0.2, z, z + 0.42, 6, c); barre(m, (-0.2, 0, z + 0.3), (0.16, 0, z + 0.95), 0.24, 0.2, 6, c)
        for y in (-0.13, 0.13): membre(m, c, [(0.2, y, z + 0.8), (0.3, y, z + 0.06)], 0.075, 4); m.bloc(0.24, y - 0.07, 0.42, y + 0.07, z, z + 0.08, c, 'hsne')
        m.prisme(0.18, 0, 0.23, 0.2, z + 0.88, z + 1.12, 6, c); m.prisme(0.2, 0, 0.2, 0.09, z + 1.12, z + 1.3, 6, c, True); m.bloc(0.3, -0.08, 0.46, 0.08, z + 0.95, z + 1.1, c, 'hbsne')
        membre(m, c, [(-0.4, 0.05, z + 0.1), (-0.2, 0.34, z + 0.06), (0.1, 0.36, z + 0.05)], 0.035)
    def urne(m, c=PLOMB):
        """Urne de plomb à couvercle et à anses, sur le piédestal des vases."""
        socle(m, 0.42, 1.32)
        m.prisme(0, 0, 0.2, 0.1, 1.32, 1.5, 6, c); m.prisme(0, 0, 0.1, 0.34, 1.5, 1.78, 8, c); m.prisme(0, 0, 0.34, 0.3, 1.78, 2.2, 8, c); m.prisme(0, 0, 0.3, 0.14, 2.2, 2.34, 8, c)
        m.prisme(0, 0, 0.2, 0.05, 2.34, 2.5, 6, c); m.prisme(0, 0, 0.05, 0.08, 2.5, 2.6, 4, c, True)
        for sg in (-1, 1): membre(m, c, [(0, sg * 0.3, 2.18), (0, sg * 0.47, 2.06), (0, sg * 0.36, 1.8)], 0.03)
    def flambeau_plomb(m): fig_flambeau(m, PLOMB)
    def assise_plomb(m): fig_assise(m, PLOMB)
    # figure, hauteur du solide, ombre cuite (demi-largeur, demi-profondeur, hauteur) ; dans cet ordre le long des allées
    FIGURES = [('debout', fig_debout, 3.6, (0.4, 0.4, 3.3)), ('flambeau', fig_flambeau, 4.0, (0.4, 0.4, 3.8)), ('fauve', fauve, 2.6, (0.45, 0.4, 2.5)), ('assise', fig_assise, 2.9, (0.45, 0.45, 2.8)),
               ('terme', terme, 2.8, (0.3, 0.3, 2.7)), ('groupe', fig_groupe, 3.4, (0.55, 0.5, 3.3)), ('course', fig_course, 3.5, (0.5, 0.4, 3.3)), ('flambeau-plomb', flambeau_plomb, 4.0, (0.4, 0.4, 3.8)),
               ('assise-plomb', assise_plomb, 2.9, (0.45, 0.45, 2.8))]
    def lampe(m):
        m.prisme(0, 0, 0.2, 0.15, 0, 0.3, 6, FONTE); m.prisme(0, 0, 0.11, 0.075, 0.3, 1.0, 5, FONTE); m.prisme(0, 0, 0.06, 0.045, 1.0, 3.6, 4, FONTE)
        m.prisme(0, 0, 0.13, 0.25, 3.6, 4.1, 4, (236, 228, 200), rot=math.pi / 4); m.prisme(0, 0, 0.31, 0.0, 4.1, 4.42, 4, FONTE, rot=math.pi / 4)
    def banc(m):
        m.bloc(-0.25, -0.9, 0.2, 0.9, 0.4, 0.46, VERT_B, 'hsnoe'); m.bloc(-0.3, -0.9, -0.24, 0.9, 0.5, 0.92, VERT_B, 'hoe')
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
            if sg > 0: m.plan([(0.27, -0.24, 0.37), (0.27, 0.24, 0.37), (-0.2, 0.24, 0.27), (-0.2, -0.24, 0.27)], VERT, (0, 0, 1))
            m.plan([(-0.2, -0.24, 0.27), (-0.2, 0.24, 0.27), (-0.56, 0.24, 0.8), (-0.56, -0.24, 0.8)], VERT, (sg, 0, 0.6 * sg), 1.0 if sg > 0 else 0.75)
        for y in (-0.25, 0.25):
            barre(m, (0.3, y, 0), (0.24, y, 0.52), 0.016, 0.016, 3, VERT); barre(m, (-0.5, y, 0), (-0.3, y, 0.5), 0.016, 0.016, 3, VERT)
            m.bloc(-0.36, y - 0.03, 0.27, y + 0.03, 0.5, 0.53, (124, 88, 58), 'h')
    def corbeille(m):
        """Corbeille de jardin : cerceau sur un piquet, sac clair."""
        m.prisme(0.24, 0, 0.022, 0.022, 0, 1.05, 3, FONTE); m.prisme(0, 0, 0.2, 0.2, 0.93, 0.98, 5, FONTE); m.prisme(0, 0, 0.13, 0.19, 0.3, 0.93, 5, (158, 176, 150))
    def garde_arbre(m):
        """T285 : cadre bas de planches autour de la fosse d'un jeune arbre de la Grande Allée (2 m de côté, 0,45 m ; photos). Posé au sol,
        sans piquets : 24 triangles, et le budget de triangles du jardin est plein."""
        bois = (126, 128, 104)
        for sg in (-1, 1):
            m.bloc(-1.02, sg * 0.99 - 0.03, 1.02, sg * 0.99 + 0.03, 0, 0.45, bois, 'hsn'); m.bloc(sg * 0.99 - 0.03, -0.96, sg * 0.99 + 0.03, 0.96, 0, 0.45, bois, 'hoe')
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
        # T285 : brun-gris plutôt que brun-rouge (photos : des fûts presque noirs, gris du côté éclairé) ; le sable clair les réchauffe déjà
        return [0.178 * c, 0.156 * c * (1.1 if p[2] < 0.8 else 1.0), 0.124 * c]
    def relever(x, y, z):
        """T283 : normale penchée vers le sol (repère du rendu). Sous le plafond de feuilles un tronc reçoit peu de soleil et beaucoup du
        sable clair : la lumière d'ambiance de la place lui donne alors sa teinte de sol, chaude, au lieu d'une face au soleil et d'une
        silhouette noire à contre-jour. (Penchée vers le ciel, essayé : le bleu du ciel en faisait des troncs bleu marine.)"""
        x, y, z = x * 0.87, y * 0.87 - 0.5, z * 0.87; n = math.sqrt(x * x + y * y + z * z); return [x / n, y / n, z / n]
    def tube(m, a, b, r0, r1, n, plat=False, alt=None):
        """Membre à normales lisses de a à b (repère de la simulation) ; `plat` : anneaux horizontaux, qui se raccordent d'un tronçon à l'autre."""
        ax = [b[i] - a[i] for i in range(3)]; L = math.sqrt(sum(q * q for q in ax)); ax = [q / L for q in ax]
        if plat or math.hypot(ax[0], ax[1]) < 1e-6: u, v = (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)
        else:
            k = math.hypot(ax[0], ax[1]); u = (ax[1] / k, -ax[0] / k, 0.0); v = (ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0])
        k = m.n()
        for c, r in ((a, r0), (b, r1)):
            for i in range(n):
                t = 2 * math.pi * i / n; e = [math.cos(t) * u[q] + math.sin(t) * v[q] for q in range(3)]; p = [c[q] + r * e[q] for q in range(3)]
                m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += relever(e[0], e[2], -e[1]); m.a['color'] += [q * alt[i % 2] for q in ecorce(p)] if alt else ecorce(p)
        for i in range(n):
            j = (i + 1) % n; m.idx += [k + i, k + j, k + n + j, k + i, k + n + j, k + n + i]
    # T283 : fût penché et charpente dissymétrique (une maîtresse branche qui prolonge le fût, une seconde opposée, une basse qui part
    # à 2,2 m) : tourné et grandi autrement à chaque copie, le même modèle ne se lit plus comme le même Y répété
    ECORCE_TONS = (0.78, 1.26)                                                   # T285 : niveau moyen, un pan sur deux plus sombre : la clarté moyenne et le contraste adouci du tronc proche
    F3 = (0.24, 0.07, 3.0)                                                        # fourche des troncs, la même aux trois niveaux
    CHARP = [((0.8, 0.28, 5.9), 0.17, 2.75), ((-0.95, 0.5, 5.6), 0.12, 2.9), ((0.05, -1.15, 5.3), 0.1, 2.2)]   # bout, rayon, départ sur le fût
    sur_fut = lambda z: (F3[0] * z / 3, F3[1] * z / 3, z)
    def tronc(m):
        """Tronc d'un marronnier de bosquet, sur le matériau du bois de la place (écorce, effacement devant la caméra de T256, vent,
        nuit) : pied qui s'évase en contreforts inégaux, fût à sept plaques d'écorce entre des fissures plus sombres, un peu
        penché jusqu'à la fourche (3 m), trois charpentières qui entrent dans le plafond de feuilles. Niveau proche."""
        rr = np.random.RandomState(4)
        # T283, étape 3 : le fût ne s'arrête plus en col droit sous la fourche : au-dessus de 2,75 m il suit l'axe de la maîtresse
        # branche en s'amincissant jusqu'à elle (3,8 m), et les deux autres sortent de son flanc
        m0, g0 = sur_fut(CHARP[0][2]), tuple((sur_fut(CHARP[0][2])[q] + CHARP[0][0][q]) / 2 + (0.12 if q == 2 else 0.0) for q in range(3))
        def axe(z):
            if z <= m0[2]: return F3[0] * z / 3, F3[1] * z / 3
            t = (z - m0[2]) / (g0[2] - m0[2]); return m0[0] + (g0[0] - m0[0]) * t, m0[1] + (g0[1] - m0[1]) * t
        ZF = 3.8
        # T285 : l'écorce se lisait comme de la terre lisse (dix pans, un ton par sommet : la couleur fondue d'un sommet à l'autre ne donne
        # que des dégradés, et le shader du bois n'ajoute ses taches par pixel qu'à moins de 3 à 9 cm par pixel, plus près que la caméra
        # du jeu). Des plaques d'écorce entre des fissures plus sombres, dont le bord est net : plaque et fissure ne partagent aucun sommet.
        # Sept fissures, chacune d'un seul tenant du pied à la fourche : ses sommets sont partagés d'un anneau au suivant (aucun décrochement
        # horizontal : des plaques courtes décalées, essayées au paquet v13, se lisaient comme des écailles empilées, et un anneau à la
        # même hauteur sur chaque tronc est ce que l'œil attrape). Elles ondulent, vrillent un peu, sont inégalement espacées et de largeurs
        # inégales autour du fût, et leur ton se referme par endroits ; contraste adouci (la fissure avait 0,48 de la clarté de la plaque aux paquets v12 et v13 ; bornes du test : 0,55 à 0,8).
        NP = 7; RANGS = ((0.0, 0.4, 0.24), (0.16, 0.33, 0.15), (0.5, 0.282, 0.05), (1.0, 0.258, 0.0), (1.6, 0.246, 0.0), (2.3, 0.238, 0.0), (3.2, 0.2, 0.0), (ZF, 0.15, 0.0))
        NR = len(RANGS); a0 = [2 * math.pi * (k + 0.55 * (rr.rand() - 0.5)) / NP for k in range(NP)]; larg = [0.05 + 0.1 * rr.rand() for k in range(NP)]
        onde = [[0.0] * NP for q in range(NR)]
        for q in range(1, NR):
            for k in range(NP): onde[q][k] = max(-0.2, min(0.2, onde[q - 1][k] + 0.17 * (rr.rand() - 0.5)))
        ang = lambda q, k: a0[k] + 0.06 * q + onde[q][k]                                   # axe de la fissure k à l'anneau q
        demi = [[larg[k] * (0.75 + 0.5 * rr.rand()) * (1.25 if q < 2 else 1.0) for k in range(NP)] for q in range(NR)]
        t_pl = [1.02 + 0.26 * rr.rand() for k in range(NP)]; t_fi = [[(0.92 if rr.rand() < 0.22 else 0.6 + 0.16 * rr.rand()) for k in range(NP)] for q in range(NR)]
        def sommet(q, t, k, c):
            z, ray, ev = RANGS[q]; cx, cy = axe(z)[0] + 0.03 * math.sin(z * 2.1), axe(z)[1] + 0.03 * math.cos(z * 1.7); e = ray * (1 + ev * math.sin(k * 2.4 + 1)); p = (cx + e * math.cos(t), cy + e * math.sin(t), z)
            m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += relever(math.cos(t), 0.0, -math.sin(t)); m.a['color'] += [v * c for v in ecorce(p)]; return m.n() - 1
        # par anneau et par k : les deux bords de la plaque k (de la fissure k à la fissure k + 1), puis les deux bords de la fissure k + 1
        S = []
        for q in range(NR):
            S.append([])
            for k in range(NP):
                k2 = (k + 1) % NP; tour = 2 * math.pi if k2 == 0 else 0.0; g, d_ = ang(q, k) + demi[q][k], ang(q, k2) + tour - demi[q][k2]; tp = t_pl[k] * (0.94 + 0.12 * rr.rand()); tf = t_pl[k] * t_fi[q][k2]
                S[q].append((sommet(q, g, k, tp), sommet(q, d_, k, tp), sommet(q, d_, k, tf), sommet(q, ang(q, k2) + tour + demi[q][k2], k2, tf)))
        for q in range(NR - 1):
            for k in range(NP):
                A, B = S[q][k], S[q + 1][k]; m.idx += [A[0], A[1], B[1], A[0], B[1], B[0], A[2], A[3], B[3], A[2], B[3], B[2]]      # plaque, puis fissure
        for k, (b, e, z0) in enumerate(CHARP):
            o = sur_fut(z0); g = tuple((o[q] + b[q]) / 2 + (0.12 if q == 2 else 0.0) for q in range(3))
            if k == 0: o = (*axe(ZF - 0.3), ZF - 0.3); e = 0.14
            tube(m, o, g, e, e * 0.72, 5); tube(m, g, b, e * 0.72, 0.05, 5)
    def tronc_moyen(m):
        tube(m, (0, 0, 0), (0.02, 0.01, 0.5), 0.36, 0.26, 6, True, ECORCE_TONS); tube(m, (0.02, 0.01, 0.5), F3, 0.26, 0.23, 6, True, ECORCE_TONS)
        for b, e, z0 in CHARP: tube(m, sur_fut(z0), b, e, 0.06, 3)
    def tronc_loin(m):
        """Au-delà de 60 m : un fût à trois pans qui va jusqu'au feuillage."""
        tube(m, (0, 0, 0), (F3[0] * 1.5, F3[1] * 1.5, 4.6), 0.31, 0.2, 3, True)
    def chaise_loin(m):
        m.plan([(-0.21, -0.21, 0.43), (0.2, -0.21, 0.43), (0.2, 0.21, 0.43), (-0.21, 0.21, 0.43)], VERT, (0, 0, 1))
        for sg in (1, -1): m.plan([(-0.21, -0.2, 0.5), (-0.21, 0.2, 0.5), (-0.27, 0.2, 0.87), (-0.27, -0.2, 0.87)], VERT, (sg, 0, 0), 1.0 if sg > 0 else 0.8)
        for y in (-0.2, 0.2):
            for sg in (1, -1): m.plan([(-0.24, y, 0), (-0.2, y, 0), (0.2, y, 0.62), (0.16, y, 0.62)], VERT, (0, sg, 0), 0.8)
    modeles = [modele('tronc', BOIS_PLACE, tronc), modele('tronc-moyen', BOIS_PLACE, tronc_moyen), modele('tronc-loin', BOIS_PLACE, tronc_loin), modele('lampe', FONTE_EFFACEE, lampe), modele('chaise', 'vcFlat', chaise),
               modele('chaise-loin', 'vcFlat', chaise_loin)]
    # ce qui a peu de copies ou ne gagne rien à être instancié est cuit dans la pierre ou le mobilier : un appel de dessin de moins par genre
    # T283 : un dernier niveau sans modèle (« '' ») est la portée de la copie : elle rétrécit sur le dernier cinquième, puis n'est plus dessinée
    NIVEAUX = {'tronc': [['tronc-moyen', 14], ['tronc-loin', 32], ['', P_TRONC]], 'chaise': [['chaise-loin', 20], ['', 80]]}                # modèle pris à partir de telle distance (m) du joueur (zones/inst.ts)
    CUITS = {'fig-couchee': (T, fig_couchee), 'banc': (F, banc), 'vase': (T, vase), 'banc-pierre': (T, banc_pierre), 'caisse': (F, caisse), 'chaise-basse': (F, chaise_basse), 'corbeille': (F, corbeille), 'urne': (T, urne), **{'fig-' + f[0]: (T, f[1]) for f in FIGURES}}
    moules = {}; ombres_obj = []
    def cuire(dst, fab, x, y, rot, ech=1.0):
        """Copie le modèle `fab` dans le maillage `dst`, tourné de `rot` et posé en (x, y) : la pose d'une instance, cuite."""
        if fab not in moules: moules[fab] = Volumes(local=True); fab(moules[fab])
        m = moules[fab]; k = dst.n(); c, sn = math.cos(rot), math.sin(rot); P, N = m.a['position'], m.a['normal']
        for i in range(0, len(P), 3):
            dst.a['position'] += [x + (P[i] * c + P[i + 2] * sn) * ech, P[i + 1] * ech, -y + (-P[i] * sn + P[i + 2] * c) * ech]
            nr = [N[i] * c + N[i + 2] * sn, N[i + 1], -N[i] * sn + N[i + 2] * c]; dst.a['normal'] += nr
            ombre_ = nr[0] * VERS_SOLEIL[0] - nr[2] * VERS_SOLEIL[1] + nr[1] * VERS_SOLEIL[2] < 0.05 and abs(nr[1]) < 0.5
            dst.a['color'] += [v * f for v, f in zip(m.a['color'][i:i + 3], dst.rv)] if ombre_ else m.a['color'][i:i + 3]
        dst.idx += [k + q for q in m.idx]
    poses = {m['nom']: [] for m in modeles}; mobilier = []; pris = list(reserve)
    def libre(x, y, ray): return all((x - a) ** 2 + (y - b) ** 2 > (ray + c) ** 2 for a, b, c in pris)
    def poser(nom, x, y, rot, ray, z, tag, ech=1.0, z0=0.0, genre=None, boite=None, ombre=None, note=None):
        """`ombre` : (demi-largeur, demi-profondeur, hauteur, couverture) de l'ombre cuite au sol."""
        if nom in CUITS: cuire(*CUITS[nom], x, y, rot, ech)
        else: poses[nom] += [x, z0, -y, rot, ech]
        if nom == 'caisse':
            G.oranger(x, y, r.rand() * 6.283, 0.94 + 0.12 * r.rand())
            ombres_obj.append(('d', x + SH[0] * SH[2] * 2.45, y + SH[1] * SH[2] * 2.45, 0.85, 0.8)); ombre = (0.55, 0.55, 1.0, 0.85)
        pris.append((x, y, ray)); hw, hh = boite or (ray, ray); solide(x, y, hw, hh, tag, z)
        if ombre: ombres_obj.append(('b', x, y) + tuple(ombre))
        if genre: mobilier.append([genre, round(x, 2), round(y, 2), round(rot, 2)] + ([note] if note else []))

    # statues et vases : chaque œuvre du relevé dans l'aire ; les groupes couchés au pied des fers à cheval
    n_fig = n_deb = n_vase = 0
    for x, y in sorted(centre(o) for o in d['oeuvres']):
        if not en_jeu(x, y, 0.8) or not libre(x, y, 0.8): continue
        vers = math.atan2(-y, 245.0 - x) if x < 300 else (math.pi / 2 if y < 0 else -math.pi / 2)   # tournée vers le bassin, puis vers l'allée
        if x < 210 and abs(y) < 40:
            # T287 : le solide est le socle (3,24 × 1,64 m), tourné comme lui ; un carré droit de 2,2 m laissait ses bouts se traverser
            poser('fig-couchee', x, y, vers + math.pi / 2, 0.9, 2.5, 'zone-statue', boite=(1.62, 0.82), ombre=(1.0, 1.0, 1.9, 0.85), genre='statue', note='couchee')
            solides[-1]['ca'], solides[-1]['sa'] = round(math.cos(vers + math.pi / 2), 4), round(math.sin(vers + math.pi / 2), 4)
        elif n_fig % 5 == 4: n_vase += 1; poser('urne' if n_vase % 2 else 'vase', x, y, 0.0, 0.55, 2.4, 'zone-statue', ombre=(0.45, 0.45, 2.3, 0.85), genre='statue', note='urne' if n_vase % 2 else 'vase')
        else: f = FIGURES[n_deb % len(FIGURES)]; n_deb += 1; poser('fig-' + f[0], x, y, vers, 0.6, f[2], 'zone-statue', ombre=f[3] + (0.85,), genre='statue', note=f[0])
        n_fig += 1
    for x, y in sorted(centre(l) for l in d['lampes']):
        if en_jeu(x, y, 0.4) and libre(x, y, 0.3): poser('lampe', x, y, 0.0, 0.16, 4.4, 'zone-reverbere', genre='reverbere', ombre=(0.07, 0.07, 4.3, 0.75))
    for b in d['bancs']:
        x, y = centre(b)
        if not en_jeu(x, y, 0.9) or not libre(x, y, 0.9): continue
        long_x = abs(y) > 100 or abs(y) < 22                                      # le long des allées est–ouest, sinon nord–sud
        rot = (math.pi / 2 if y < 0 else -math.pi / 2) if long_x else (0.0 if x < 430 else math.pi)
        poser('banc-pierre' if b.get('material') == 'stone' or b.get('backrest') == 'no' else 'banc', x, y, rot, 0.5, 0.9, 'zone-banc', genre='banc', boite=(0.9, 0.3) if long_x else (0.3, 0.9), ombre=((0.9, 0.25) if long_x else (0.25, 0.9)) + (0.8, 0.7), note='pierre' if b.get('material') == 'stone' or b.get('backrest') == 'no' else None)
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
        if en_jeu(x, y, 0.6) and libre(x, y, 0.42) and not proche(x, y, 1.0): poser('chaise-basse' if basse else 'chaise', x, y, rot, 0.3, 0.86, 'zone-chaise', ombre=(0.24, 0.24, 0.8, 0.5), genre='fauteuil' if basse else None)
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
    for q, x in enumerate(np.arange(312.0, 575.0, 29.0)): cercle(float(x) + r.rand() * 8, (11.5 + r.rand() * 1.2) * (1 if q % 2 else -1), 2 + int(r.rand() * 3))
    for x, y in ((322, 37), (322, -40), (386, 37), (386, -40), (455, 38), (455, -40)): cercle(x + r.rand() * 6, y + r.rand() * 6, 3 + int(r.rand() * 2))
    # caisses d'orangers : deux lignes après la grille, deux blocs entre l'octogone et les bosquets (hors relevé : placées d'après les photos)
    for s in (-1, 1):
        for x in (114.0, 119.0, 129.5, 134.5): poser('caisse', x, s * 10.6, 0.0, 0.6, 1.2, 'zone-caisse') if libre(x, s * 10.6, 0.6) else None
        for x in (286.0, 292.5):
            for y in np.arange(42.0, 86.0, 6.5):
                if en_jeu(x, s * float(y), 1) and libre(x, s * float(y), 0.9) and not proche(x, s * float(y), 2.4): poser('caisse', x, s * float(y), 0.0, 0.6, 1.2, 'zone-caisse')
    # au bout de l'allée, une rangée de caisses 7,5 m après la fin de l'aire : la caméra, 6 m derrière un joueur qui tourne le dos
    # à la clôture, reste devant elles (à 0,9 m en deçà, celle du milieu le cachait : revue de T192)
    # T285 : cette rangée de sept caisses barrait l'axe, que le relevé laisse ouvert jusqu'au bassin rond entre deux lignes d'ifs taillés
    # (y = -6,3 et 7,3, tous les 8 m). Trois ifs de chaque côté, le premier à 8,5 m de l'aire : au-delà de la caméra, comme les caisses, et hors d'atteinte (pas de solide).
    r.rand(14)                                                                    # les tirages des sept caisses retirées : la suite ne bouge pas
    for y in (-6.3, 7.3):
        for x in (X_JEU + 8.5, X_JEU + 16.5, X_JEU + 24.5):
            G.if_taille(x, y, 2.5, 1.0); ombres_obj.append(('d', x + SH[0] * SH[2] * 1.0, y + SH[1] * SH[2] * 1.0, 1.1, 0.8))
    # T285 : le creux du fer à cheval et la Grande Allée étaient un champ de sable nu. Les photos y montrent des sièges laissés par deux,
    # trois ou quatre, côte à côte et tournés du même côté (le soleil, le bassin, l'allée), et des orangers en caisse en ligne sur le
    # sable. Tirage à part (`r5`), et celui de la suite est remis où il en était : rien de ce qui précède ni de ce qui suit ne bouge.
    etat_r = r.get_state(); r5 = np.random.RandomState(285)
    jeunes = [(x, y) for x, y in arbres if abs(y) < 11.5 and x > 295]
    def degage(x, y, m):
        """À `m` m au moins d'un mur de terrasse, du bord de l'aire et de la lisse d'un jeune arbre."""
        return all(en_jeu(x + a, y + b) for a in (-m, m) for b in (-m, m)) and not any(abs(x - a) < 1.5 + m and abs(y - b) < 1.5 + m for a, b in jeunes)
    def grappe(cx, cy, nb, vers):
        if proche(cx, cy, 1.6) or not degage(cx, cy, 1.2) or not libre(cx, cy, 1.0): return False
        a0 = vers + (r5.rand() - 0.5) * 0.9; t = a0 + math.pi / 2
        for q in range(nb):
            e = (q - (nb - 1) / 2) * (0.72 + 0.2 * r5.rand()); x, y = cx + e * math.cos(t) + (r5.rand() - 0.5) * 0.45, cy + e * math.sin(t) + (r5.rand() - 0.5) * 0.45
            if degage(x, y, 0.3): chaise_ici(x, y, a0 + (r5.rand() - 0.5) * 0.7, r5.rand() < 0.2)
        return True
    au_soleil = math.atan2(VERS_SOLEIL[1], VERS_SOLEIL[0])
    for cx, cy in ((151, 16), (157, -20), (164, 7), (169, -9), (175, 15), (181, -6), (188, 6), (192, -22), (199, 14), (203, -8), (205, 25), (207, -28)):
        x, y = cx + r5.rand() * 3 - 1.5, cy + r5.rand() * 3 - 1.5
        grappe(x, y, 2 + int(r5.rand() * 2.6), au_soleil if r5.rand() < 0.4 else math.atan2(centre_octo[1] - y, centre_octo[0] - x))
    for s in (-1, 1):
        for x in np.arange(306.0, 560.0, 10.5):                                    # pas à moins de 20 m du bout est : le retour vers la place y est au plafond des appels
            if r5.rand() < 0.22: continue
            for _ in range(4):                                                    # une place prise (banc, lampe, arbre) : on pose la grappe un peu plus loin
                sous_rang = r5.rand() < 0.3                                       # devant le rang des jeunes arbres, au soleil ; sinon dans la bande qui longe le bosquet
                y = s * ((5.6 + r5.rand() * 1.0) if sous_rang else (10.4 + r5.rand() * 2.6))
                if grappe(float(x) + r5.rand() * 7, y, 2 + int(r5.rand() * 2.4), au_soleil if r5.rand() < 0.35 else -s * math.pi / 2): break
    for s in (-1, 1):                                                              # orangers : une ligne de chaque côté de l'axe, de la grille au bassin
        for x in np.arange(148.0, 206.0, 9.5):
            if libre(float(x), s * 11.5, 0.9): poser('caisse', float(x), s * 11.5, 0.0, 0.6, 1.2, 'zone-caisse')
    r.set_state(etat_r)
    # bosquets et rangs taillés (T271) : un tronc du paquet par arbre, une masse de feuilles par groupe ; l'arbre entier de la place ne
    # reste que pour les jeunes de la Grande Allée et les isolés
    inst, groupes, n_arbres = [], {}, [0, 0, 0]
    FAMILLES = {'bosquet': (3.7, 10.6, 0.0, 3.6), 'feuillants': (2.9, 7.4, 0.0, 3.0)}      # dessous, dessus, sol, demi-largeur
    # T283 : sur les terrasses, plus de bloc taillé. Vus de la place, les rangs au-dessus du mur étaient les houppiers ronds du lointain
    # tant que le jardin était fermé, puis un bloc plat, plus haut et plus sombre, à l'ouverture. Les images de la place restent à leur
    # place (`MASSIFS_TERRASSES`, lointain.ts : le paquet n'y met rien) ; ailleurs sur les terrasses, la même image, arbre par arbre.
    terrasses = []
    masses = {k: [] for k in FAMILLES}
    for x, y in arbres:
        jeune = abs(y) < 11.5 and x > 295                                         # Grande Allée, replantée
        h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; h2 = (int(x * 3.7) * 13 + int(y * 9.1) * 29) % 100 / 100      # h2 (T283) : taille
        voisins = sum(1 for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2) for a, b in grille.get((int(x // 4) + i, int(y // 4) + j), ()) if (x - a) ** 2 + (y - b) ** 2 < 72.25) - 1
        if en_jeu(x, y) and x < X_JEU - 1:
            if not libre(x, y, 0.5): continue
            fam = 'feuillants' if y > 113 else 'bosquet'
            if jeune or voisins < 2: groupes.setdefault(x >= X_COUPE, []).extend([x, 0.0, -y, h * 6.283, (0.46 + 0.08 * h) if jeune else 0.62 + 0.08 * h if y > 113 else 0.92 + 0.16 * h])
            else: masses[fam].append((x, y)); poses['tronc'] += [x, 0.0, -y, h * 6.283, (0.7 + 0.2 * h2 * h2) if fam == 'feuillants' else 0.9 + 0.5 * h2 * h2]; n_arbres[2] += 1
            solide(x, y, 0.16 if jeune else 0.3, 0.16 if jeune else 0.3, 'zone-arbre', 3.0); pris.append((x, y, 0.3)); n_arbres[0] += 1
            if jeune: cuire(F, garde_arbre, x, y, 0.0); solide(x, y, 1.02, 1.02, 'zone-arceaux', 0.45)      # T285 : on ne traverse pas le cadre
        elif X_PLACE + 4 < x:
            z = H_TER if sur_ter(x, y) else 0.0
            if z and any(a - 1 < x < c + 1 and b - 1 < y < e + 1 for a, b, c, e in BAT.values()): continue
            if z:
                if not any(a <= x <= c and b <= abs(y) <= e for a, b, c, e in GARDE_PLACE) and not (x >= GARDE_QUAI[0] and y <= GARDE_QUAI[1]): terrasses += [x, haut(x, y), -y, h * 6.283, 0.62 + 0.14 * h]
                continue
            fam = 'feuillants' if y > 113 else 'bosquet'
            masses[fam].append((x, y)); poses['tronc'] += [x, z, -y, h * 6.283, 0.76 if fam == 'feuillants' else 1.0]; n_arbres[1] += 1
    for fam, (bas, haut, z, demi) in FAMILLES.items(): G.bosquet(masses[fam], bas, haut, z, demi, plafond=fam != 'quai', relief=1.0 if fam == 'bosquet' else 0.0)
    inst.append(dict(nom='arbres-pres', modele=ARBRE, poses=[q for _, v in sorted(groupes.items()) for q in v]))     # T283 : un lot, un appel de moins
    if terrasses: inst.append(dict(nom='arbres-terrasses', modele='arbre-loin', poses=terrasses))
    for m in modeles:
        v = poses[m['nom']]; lots = [('', [v[i:i + 5] for i in range(0, len(v), 5)])]
        # T283 : un seul lot de troncs (deux moitiés avant : jusqu'à six appels). Leur portée ne laisse dessiner que ceux d'alentour.
        for c, l in lots:
            if l: inst.append(dict(nom='i-' + m['nom'] + c, modele=m['nom'], mat=m['mat'], poses=[q for p in l for q in p], niveaux=NIVEAUX.get(m['nom']), tons=[0.85, 1.6] if m['nom'] == 'tronc' else None))

    # ------------------------------------------------------------------ feuille de sol : gravier clair, pelouses, massifs, ombres cuites
    # grain du shader. Le masque pèse quatre grains de la place (pavés, dalles, grain fin de l'enrobé en B, gravier pour le reste), et
    # le shader élève les poids au cube. T261 mettait B = 128 : moitié gravier, moitié grain fin, deux grains sans rapport dont la moyenne
    # donnait des galets mous de 10 à 15 cm, flous près de la caméra (revue 4). T287 : B = `GRAIN_SABLE`, 92 % de grain fin et 8 % de
    # gravier : un stabilisé au grain net et serré, sans galets
    Fe = FeuilleJardin(GRAVIER); Fe.masque[:] = (0, 0, GRAIN_SABLE, 0)
    dans_zone = lambda e: all(X_PLACE - 6 < p[0] < Fe.X1 + 30 and Fe.Y0 - 20 < p[1] < Fe.Y1 + 20 for p in geo(e))
    flou = lambda a, ray: np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(ray)), float) / 255
    def nappe(pas, graine):
        """Bruit doux de 0 à 1, tiré tous les `pas` m."""
        q = np.random.RandomState(graine); w, h = max(2, int(Fe.LX / pas)), max(2, int(Fe.LY / pas))
        return np.asarray(Image.fromarray((q.rand(h, w) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
    kx_ = Fe.W / Fe.LX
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
    # T285 : le sable de l'axe est marché dans le sens de l'allée : longues traînées de 1 m de large, plus claires ou plus sombres ; dans
    # le creux du fer à cheval, les passages tassés vers les deux côtés du bassin et les roues des voiturettes qui le contournent
    q5 = np.random.RandomState(2850); tr = np.asarray(Image.fromarray((q5.rand(int(Fe.LY / 24), int(Fe.LX / 1.1)) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
    axe = np.clip((13.4 - np.abs(Fe.y)) / 2.0, 0, 1) * gr
    Fe.rgb *= (1 + (tr - 0.5) * 0.085 * axe)[..., None]
    k = 2; im = Image.new('L', (Fe.W * k, Fe.H * k), 0); dr = ImageDraw.Draw(im); im2 = Image.new('L', (Fe.W * k, Fe.H * k), 0); dr2 = ImageDraw.Draw(im2)
    for sg in (-1, 1):
        ch = [(112, 0), (150, sg * 2), (188, sg * 9), (207, sg * 26), (224, sg * 39), (246, sg * 41), (268, sg * 37), (285, sg * 19), (300, sg * 4)]
        dr.line([Fe.px(x, y, k) for x, y in ch], fill=255, width=round(4.5 * kx_ * k))
        for e in (-0.75, 0.75): dr2.line([Fe.px(x + (e if i > 2 else 0), y + sg * 5 + (e if i <= 2 else 0), k) for i, (x, y) in enumerate(ch[1:-1])], fill=255, width=2)
    Fe.rgb *= (1 + 0.05 * flou(np.asarray(im.resize((Fe.W, Fe.H), Image.BOX), float) / 255, 4.0) * gr)[..., None]
    Fe.rgb *= (1 - 0.075 * np.asarray(im2.resize((Fe.W, Fe.H), Image.BOX), float) / 255 * gr)[..., None]
    # allées : bandes plus blondes là où le stabilisé est rechargé, plus grises là où il est usé (photos), par grandes plages
    p2 = (nappe(16.0, 51) - 0.5) * gr; Fe.rgb *= 1 + p2[..., None] * np.array([0.10, 0.13, 0.24])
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
    for xm, a, b in parterres: Fe.rgb[Fe.rect(xm - 0.55, a, xm + 0.75, b)] = (128, 124, 116)     # terre et lavande des rangs
    Fe.masque[(pel + fl) > 0.5] = (0, 0, 255, 0)                                 # herbe et massifs : le grain fin de l'enrobé
    semis = r.rand(Fe.H, Fe.W); teintes = np.array([(214, 120, 150), (232, 226, 214), (150, 110, 180), (226, 196, 80)], float)
    for i in range(4):
        m = (fl > 0.6) & (semis > 0.62 + 0.095 * i) & (semis <= 0.62 + 0.095 * (i + 1)); Fe.rgb[m] = teintes[i]
    Fe.bruit(14.0, 0.035, 21)
    # ombres portées : volumes (rayon vers le soleil), puis couronnes des arbres (traînée de chaque couronne, trouée de soleil)
    util = Fe.x < X_FIN + 30
    Fe.ombre[util] = O.a_l_ombre(Fe.x[util], Fe.y[util], 0.0)
    Fe.ombre *= 1 - (Fe.part(P_ter, 1) > 0.5)                                    # leur dessus est au soleil (les couronnes y sont ajoutées ensuite)
    # T283 : l'ombre des murs était une bande grise au bord tiré au cordeau. Pénombre de 1,5 m, et l'ombre elle-même respire (0,74 à
    # 0,9 : le ciel et le sable clair la rouvrent par plages)
    Fe.ombre = flou(Fe.ombre, 2.4) * 0.84
    im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im); kx, ky = Fe.W / Fe.LX, Fe.H / Fe.LY
    for x, y in arbres:
        if not en_zone((x, y), 25): continue
        jeune = abs(y) < 11.5 and x > 295; z = H_TER if sur_ter(x, y) else 0.0
        ech = 0.5 if jeune else 0.66 if y > 113 else 1.0
        za, zb, ray = z + 4.5 * ech, z + 8.5 * ech, 3.1 * ech
        if z: za, zb, ray = 4.6, 10.2, 3.0                                        # T283 : les images de la place, 10 à 13 m depuis le sol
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
    # T283 : ombre chaude. Le shader de la place assombrit le sol vers un gris bleuté ; sur le sable blond les photos montrent une ombre
    # ocre. La teinte du sol est réchauffée à proportion de l'ombre qui le couvre (rouge tenu, bleu retiré).
    Fe.rgb *= 1 + flou(Fe.ombre, 7)[..., None] * np.array([0.09, 0.02, -0.12])      # étalée sur 2 m : tache par tache, elle pesait 200 Ko de plus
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
    pose = lambda q: sol.face([(x, y, 0) for x, y in q], (0, 0, 1), uv=[Fe.uv(x, y) for x, y in q])
    def bords(p, x):
        y_ = [a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(p, p[1:] + p[:1]) if abs(a[0] - b[0]) > 1e-3 and min(a[0], b[0]) - 1e-3 <= x <= max(a[0], b[0]) + 1e-3]
        return min(y_), max(y_)
    for ya, yb in ((-160.0, -55.0), (-55.0, 0.0), (0.0, 55.0), (55.0, 163.0)):
        # percé sous chaque plan d'eau (son reflet est dessous) : des tranches en x, coupées aux sommets du bassin
        perce = [p for p, _, _ in plans_eau if min(q[1] for q in p) < yb and max(q[1] for q in p) > ya]; xp = sorted(set(xs + [round(q[0], 4) for p in perce for q in p])); c = lambda v: min(yb, max(ya, v))
        for xa, xb in zip(xp, xp[1:]):
            if xb - xa < 1e-3: continue
            p = next((p for p in perce if min(q[0] for q in p) - 1e-3 <= xa and xb <= max(q[0] for q in p) + 1e-3), None)
            if p is None: pose([(xa, ya), (xb, ya), (xb, yb), (xa, yb)]); continue
            e = (xb - xa) * 1e-3; A, B = bords(p, xa + e), bords(p, xb - e)
            if c(A[0]) > ya or c(B[0]) > ya: pose([(xa, ya), (xb, ya), (xb, c(B[0])), (xa, c(A[0]))])
            if c(A[1]) < yb or c(B[1]) < yb: pose([(xa, c(A[1])), (xb, c(B[1])), (xb, yb), (xa, yb)])
    for t in dessus_ter: sol.face(t, (0, 0, 1), uv=[Fe.uv(x, y) for x, y, _ in t])
    n0 = len(G.idx)
    for k, (p, c, zw) in enumerate(plans_eau): G.reflet(c, zw, 105.0 if k == 0 else 40.0, n0)

    # deux moitiés, coupées à l'est du bassin : en regardant la place depuis le bassin, tout l'est du jardin sort du champ (B571)
    deux = lambda nom, mat, m: [dict(nom=nom + c, mat=mat, m=k) for c, k in zip(('', '-est'), couper(m, X_COUPE))]
    mailles = [dict(nom='tuileries-sol', mat='z-sol', m=sol, ombre=1), *deux('tuileries-pierre', 'vcFlatP', T), *[dict(e, portee=P_MOBILIER) for e in deux('tuileries-mobilier', 'vcFlat', F)], dict(nom='tuileries-eau', mat='z-eau', m=eau), *deux('tuileries-feuillage', 'z-ajoure', G),
               dict(nom='tuileries-jet', mat=NAPPE, m=jet, ordre=1)] + modeles
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), plans=1, rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), plans=1, rep=1, aniso=4),
                dict(nom='sol-m', l=Fe.W // 2, h=Fe.H // 2, c=4, data=masq.tobytes(), plans=1, rep=1, aniso=1),
                dict(nom='atlas', l=1024, h=H_AT, c=0, data=atlas()[0], rep=1, aniso=4, srgb=1, type='image/webp')]
    # l'eau des bassins de la place, plus pâle : un grand miroir calme sous le ciel (photos), pas le vert sombre d'une vasque
    mats = [dict(nom='z-ajoure', base=AJOURE, tex={'map': 'atlas'}), dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=SEL), dict(nom='z-eau', base=EAU, tex={}, coul=[round(v, 4) for v in lin((70, 92, 78))], opac=0.38)]
    # nombres ronds en binaire (2 mm pour une position) : les octets faibles des flottants sont nuls et le paquet se comprime bien mieux
    # T285 : le feuillage (18 000 triangles de rideaux, de plafonds et de haies) à 1,6 cm près, ses tons à 1/64 : 78 Ko de moins
    PAS = {'position': 512, 'normal': 128, 'uv': 8192, 'color': 256}; PAS_FEUILLES = {'position': 64, 'normal': 128, 'uv': 2048, 'color': 64}
    for e in mailles:
        e['plans'] = 1
        pf = PAS_FEUILLES if e['mat'] == 'z-ajoure' else PAS
        for n_, v in e['m'].a.items(): e['m'].a[n_] = (np.round(np.asarray(v) * pf[n_]) / pf[n_]).tolist()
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
