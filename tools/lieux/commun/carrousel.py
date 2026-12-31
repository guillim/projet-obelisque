"""Jardin des Tuileries de x = 590 à l'arc, puis jardin du Carrousel (T496, docs/lieux/louvre.md, docs/details-louvre-ouest.md) : la suite du lieu `tuileries`,
avec les mêmes pièces (sol, haies, buis, chaises, bassins). Grand bassin rond, parterres, emmarchement de la terrasse, haies d'ifs en éventail, arc
(`arc_carrousel.py`), pavillons et ailes (`ailes_carrousel.py`).

Le monde est plat : la terrasse, 1,9 m plus haut en vrai, est au niveau du jardin. Son emmarchement est bâti de part et d'autre de l'axe (douze marches, un palier,
un glacis de gravier vers l'arc) et une rampe pavée de 6 m, au sol, le traverse : on passe sans monter. Ailleurs un mur de haie cache la terrasse, comme en vrai."""
import base64, json, math, os, struct, zlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import ailes_carrousel as AI
import arc_carrousel as ARC
import evocations as EVO
import statues_carrousel as STA
import voisin as VOI
import vue_lointaine as VL
import zones_tuileries_feuil as FE
import zones_tuileries_statues as ST
from zones_tuileries_feuil import uv
from copies import Moules, chaise_loin, modele
from jardin import FONTE, GRAVIER, HERBE, PIERRE, PIERRE_B, VERT_B, Bassins, Volumes, arceaux, haie_basse, mur_balustre
from mobilier_jardin import banc, chaise, chaise_basse, corbeille, urne, vase
from repere import aire_s, bandes, dedans, net
from sol_jardin import GRAIN_SABLE, FeuilleJardin, sol_perce
from troncs import tronc, tronc_loin, tronc_moyen
from zones_outils import SH, VERS_SOLEIL, Maille, Ombres, lin, trancher

CARTE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map')
X_DEB, X_FIN = 590.0, 1004.0                         # début du dessin (la porte ; le sol 3 m plus tôt), fin
Y_SUD, Y_NORD = -130.0, 157.5                        # comme le jardin
MUR_X = 786.4                                        # mur de haie de la terrasse
PERRON = (787.0, 792.4, 795.4, 803.0)                # pied, haut des marches, fin du palier, pied du glacis
H_PERRON, Y_RAMPE, Y_PERRON = 1.32, 3.0, 13.6
GRILLE_X = 777.9
AIRE = [(587.0, -13.5, 596.0, 13.5), (593.0, Y_SUD, 785.4, Y_NORD), (782.0, -14.1, 791.0, 14.1), (787.6, -112.0, 936.0, 130.2), (933.0, -98.0, 1000.0, 130.2)]
FOSSES = [(803.4, 84.4, 816.6, 164.0), (804.6, -180.0, 817.6, -80.6)]          # avenue en tranchée, sous la terrasse
P_ARC = 62.0
GORGE, X_LOUVRE, Y_LOUVRE = 13.5, 1000.0, 3.0          # demi-largeur des portes ; milieu de celle de `louvre`
BANDES = {'lisiere': (0, 352, 20.0), 'plafond': (352, 192, 21.0), 'mur': (544, 256, 12.0), 'haie': (800, 64, 12.0), 'fleurs': (864, 64, 9.0), 'arceaux': (928, 32, 10.0), 'ailes': (960, 256, 1024.0)}
H_AT = 1216
SEL = 1
X_LOUVRE_SOL = 979.06                                 # le dallage de `louvre` s'avance jusque-là par-dessus le sol d'ici
MARCHE, ECHIFFRE = (222, 212, 188), (198, 188, 164)


def _dalles_louvre(d):
    """Le dallage de `louvre` s'avance de 24 m sur l'aire d'ici, 10 cm plus haut : coupé à la porte (v4), il prenait la place du sable en s'ouvrant. Là où on
    marche il est à 2 cm du sable (les pieds n'y entrent pas), puis il monte à sa hauteur avant la fin du sol d'ici."""
    a, b = trancher(d['m'], 'x', X_LOUVRE); b, c = trancher(b, 'x', X_FIN); d['m'] = Maille(a.attrs, a.fixes); [VOI.joindre(d['m'], q) for q in (a, b, c)]; p = d['m'].a['position']
    for i in range(0, len(p), 3): t = min(1.0, max(0.0, (p[i] - X_LOUVRE) / (X_FIN - X_LOUVRE))); p[i + 1] = 0.02 + (p[i + 1] - 0.02) * t


def geo(e): return e.get('s') or e.get('l') or [e['p']]


def centre(e): g = geo(e); return sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)


def _grille(l, h):
    """Grille à barreaux ronds et pointes dorées, deux lisses ; 4 m par tour, 2,4 m de haut."""
    K = 4; im = Image.new('RGBA', (l * K, h * K), (34, 44, 40, 0)); d = ImageDraw.Draw(im); c = (40, 52, 47, 255); o = (196, 156, 72, 255); n = 32
    for i in range(n):
        x = (i + 0.5) * l * K / n; e = 2.6 * K if i % 16 == 0 else 1.7 * K; y = (4 if i % 16 == 0 else 9) * K; d.rectangle([x - e, y, x + e, h * K], fill=c); d.polygon([(x - 2.2 * e, y + 5 * K), (x, y - 4 * K), (x + 2.2 * e, y + 5 * K)], fill=o)
    for y in (17, 57): d.rectangle([0, y * K, l * K, (y + 3) * K], fill=c)
    return np.asarray(im.resize((l, h), Image.BOX), float)


def atlas(qualite=52):
    a = np.zeros((H_AT, 1024, 4)); f = dict(lisiere=FE._lisiere, plafond=FE._plafond, mur=FE._mur, haie=FE._haie, fleurs=FE._fleurs, arceaux=FE._arceaux, ailes=AI.peindre)
    for n, (y0, h, _) in BANDES.items():
        b = np.array(f[n](1024, h)); vide = b[..., 3] < 8
        if vide.any(): b[vide, :3] = b[~vide][:, :3].mean(0)
        a[y0:y0 + h] = b
    import io
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'); s = io.BytesIO(); im.save(s, 'WEBP', quality=qualite, alpha_quality=60, method=6, exact=True); return s.getvalue()


# ------------------------------------------------------------------ modèles
NOIR, VERRE = (44, 54, 50), (226, 220, 196)


def candelabre(m):
    """Grand candélabre du Louvre (photos) : socle à pans, fût cannelé à bagues, lanterne à cage et couronne, 7 m."""
    p = lambda r0, r1, z0, z1, n=6, c=NOIR, **k: m.prisme(0, 0, r0, r1, z0, z1, n, c, **k)
    p(0.32, 0.26, 0, 0.3); p(0.24, 0.2, 0.3, 0.9, 5); p(0.2, 0.09, 0.9, 1.15, 5); p(0.085, 0.055, 1.15, 5.1, 4); p(0.06, 0.2, 5.1, 5.45, 5)
    p(0.19, 0.34, 5.45, 6.3, 6, VERRE); p(0.42, 0.36, 6.3, 6.4, 6); p(0.36, 0.13, 6.4, 6.7, 6); p(0.2, 0.0, 6.7, 7.0, 4)


def _muret(T, solide, segs, h, e=0.24):
    """Murets-bancs de pierre du tour du grand bassin."""
    for a, b in segs:
        L = math.dist(a, b)
        if L < 0.3: continue
        u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (u[1], -u[0]); P = lambda p, s, z: (p[0] + n[0] * e * s, p[1] + n[1] * e * s, z)
        for s in (1, -1): T.plan([P(a, s, 0), P(b, s, 0), P(b, s, h), P(a, s, h)], PIERRE, (n[0] * s, n[1] * s, 0))
        T.plan([P(a, 1, h), P(b, 1, h), P(b, -1, h), P(a, -1, h)], PIERRE_B, (0, 0, 1)); solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2 + 0.05, e, 'zone-muret', h, *u)


def _feuille_jardin(nom):
    """Texture `nom` du paquet `tuileries` livré, (hauteur, largeur, plans) : la fin de sa feuille de sol, que celle-ci continue."""
    v = json.load(open(os.path.join(CARTE, '..', 'lieux', 'tuileries', 'fiche.json'), encoding='utf-8'))['paquet']['version']
    b = zlib.decompress(base64.b64decode(open(os.path.join(CARTE, '..', '..', 'client', 'public', 'zones', 'tuileries-v%s.txt' % v), 'rb').read())[4:]); n = struct.unpack('<I', b[4:8])[0]; t = next(t for t in json.loads(b[8:8 + n])['tex'] if t['nom'] == nom); o = 8 + n + t['o'][0]
    return np.frombuffer(b[o:o + t['o'][1]], np.uint8).reshape(t['c'], t['h'], t['l']).transpose(1, 2, 0).astype(float)


def _raccorder(feuille, nom, x0):
    """Reprend le sol du jardin jusqu'à x = 591, fondu dans celui-ci à x = 600 : ni teinte ni ombre d'arbre coupée à la porte."""
    g = _feuille_jardin(nom); h = len(feuille); pas = FeuilleJardin.X1 - FeuilleJardin.X0; x = x0 + (np.arange(h) + 0.5) / h * pas; k = x < 600; l = (x[k] - FeuilleJardin.X0) / pas * h - 0.5; i = np.floor(l).astype(int); f = (l - i)[:, None, None]; p = np.clip((600 - x[k]) / 9, 0, 1)[:, None, None]
    feuille[k] = np.clip(np.round((g[i] * (1 - f) + g[i + 1] * f) * p + feuille[k] * (1 - p)), 0, 255).astype(np.uint8)


def _tenir(a, marge):
    """Clarté allégée : une valeur est tenue le long de sa ligne tant que la vraie n'en est pas à plus de `marge` sur 255 ; ni palier ni bande régulière à l'œil, un tiers d'octets en moins."""
    r = a.astype(int); t = r[:, 0].copy()
    for i in range(r.shape[1]): t = np.where(np.abs(r[:, i] - t) > marge, r[:, i], t); r[:, i] = t
    return r.astype(np.uint8)


def _massif(solide, g):
    """Solide d'un massif : ses bandes d'un mètre, celles de mêmes bornes réunies ; en travers s'il est plus haut que large."""
    droit = np.ptp([p[0] for p in g]) >= np.ptp([p[1] for p in g]); q = g if droit else [(y, x) for x, y in g]; x0, x1 = min(p[0] for p in q), max(p[0] for p in q); n = max(1, round(x1 - x0)); pas = (x1 - x0) / n; r = []
    for xm, a, b in bandes(q, pas, x0, x1 - 1e-6):
        if r and abs(r[-1][1] + pas / 2 - xm) < 0.01 and abs(r[-1][2] - a) < 0.25 and abs(r[-1][3] - b) < 0.25: r[-1][1] = xm + pas / 2
        else: r.append([xm - pas / 2, xm + pas / 2, a, b])
    for u0, u1, a, b in r: v = ((u0 + u1) / 2, (a + b) / 2, (u1 - u0) / 2, (b - a) / 2); solide(*(v if droit else (v[1], v[0], v[3], v[2])), 'zone-massif', 0.6)


class Ifs:
    """Haies d'ifs taillées net, pour `haie_basse` : flancs et dessus pleins sans frange, bouts fermés aux passages (`bouts`)."""
    def __init__(self, G, bouts): self.G, self.bouts = G, bouts

    def haie(self, a, b, e, h):
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); q = math.hypot(*VERS_SOLEIL[:2]); P = lambda p, s: (p[0] + n[0] * e * s, p[1] + n[1] * e * s)
        for p, r_, m in ((P(a, 1), P(b, 1), n), (P(b, -1), P(a, -1), (-n[0], -n[1])), *(((P(b, 1), P(b, -1), t), (P(a, -1), P(a, 1), (-t[0], -t[1]))) if self.bouts else ())):
            k = 0.46 + 0.66 * max(0.0, (m[0] * VERS_SOLEIL[0] + m[1] * VERS_SOLEIL[1]) / q); self.G.bande(p, r_, 0, h, 'haie', [k * 0.94, k, k * 0.86], (*m, 0), u0=a[0] + a[1], t1=0.82)
        self.G.face([(*P(a, 1), h), (*P(b, 1), h), (*P(b, -1), h), (*P(a, -1), h)], (0, 0, 1), color=[[1.12, 1.2, 0.9]] * 4, uv=[uv('haie', 0, 0.08), uv('haie', L, 0.08), uv('haie', L, 0.5), uv('haie', 0, 0.5)])


def _coeur(G, g):
    """Cœur d'un grand massif : des rangs de fleurs en travers, tous les 1,6 m, en dents de scie pour qu'aucune vue ne file entre eux."""
    droit = np.ptp([p[0] for p in g]) >= np.ptp([p[1] for p in g]); q = g if droit else [(y, x) for x, y in g]; x0, x1 = min(p[0] for p in q) + 1.4, max(p[0] for p in q) - 1.2
    for i, (xm, a, b) in enumerate(bandes(q, 1.6, x0, x1) if x1 > x0 else ()):
        if b - a < 2.2: continue
        P = [(xm + 0.75 * (-1) ** i, a), (xm - 0.75 * (-1) ** i, b)]
        for j, v in ((0, 0.15), (1, -0.15)):                                              # chaque bout rentre jusqu'à 0,8 m du bord, quel que soit le biais du massif
            while a < P[j][1] + v < b and not all(dedans(q, P[j][0] + e, P[j][1] + f) for e, f in ((0, 0), (0.8, 0), (-0.8, 0), (0, 0.8), (0, -0.8))): P[j] = (P[j][0], P[j][1] + v)
        if P[1][1] - P[0][1] < 0.8: continue
        P = P if droit else [(y, x) for x, y in P]; k = 0.94 + 0.08 * (i % 3); G.bande(*P, 0, 1.02 + 0.12 * (i % 2), 'fleurs', [1.12 * k, 1.08 * k, 0.98 * k], u0=i * 3.7 + a, dos=[1.0 * k, 0.95 * k, 0.86 * k])


def _perron(T, sol, uv, solide, s):
    """Un côté de l'emmarchement (`s` : 1 nord, -1 sud) : douze marches, palier, échiffres, glacis vers l'arc."""
    x0, x1, x2, x3 = PERRON; ya, yb = sorted((s * (Y_RAMPE + 0.4), s * Y_PERRON)); n = 12; g = (x1 - x0) / n; h = H_PERRON / n
    for i in range(n): T.bloc(x0 + i * g, ya, x0 + (i + 1) * g + 0.03, yb, i * h, (i + 1) * h, MARCHE, 'ho', 1.0 + 0.03 * (i % 2))
    T.plan([(x1, ya, H_PERRON), (x2, ya, H_PERRON), (x2, yb, H_PERRON), (x1, yb, H_PERRON)], MARCHE, (0, 0, 1), 0.98)
    v = [(x2, ya, H_PERRON), (x2, yb, H_PERRON), (x3, yb, 0.32), (x3, ya, 0.32)]; sol.face(v, (0.13, 0, 0.99), uv=[uv(x, y) for x, y, _ in v])
    for y, e in ((s * (Y_RAMPE + 0.2), 0.2), (s * (Y_PERRON + 0.3), 0.3)):                 # échiffres : un muret qui suit la pente, plus haut de 40 cm que les marches
        for xa, xb, za, zb in ((x0 - 0.5, x0, 0.55, 0.55), (x0, x1, 0.55, H_PERRON + 0.28), (x1, x2, H_PERRON + 0.28, H_PERRON + 0.28), (x2, x3, H_PERRON + 0.28, 0.4)):
            for q in (-1, 1): T.plan([(xa, y + q * e, 0), (xb, y + q * e, 0), (xb, y + q * e, zb), (xa, y + q * e, za)], ECHIFFRE, (0, q, 0), 0.97)
            T.plan([(xa, y - e, za), (xb, y - e, zb), (xb, y + e, zb), (xa, y + e, za)], ECHIFFRE, (za - zb, 0, xb - xa), 1.04)
        T.bloc(x0 - 0.5, y - e, x0, y + e, 0, 0.55, ECHIFFRE, 'o'); T.bloc(x3 - 0.02, y - e, x3, y + e, 0, 0.4, ECHIFFRE, 'e')
    T.bloc(x3 - 0.3, ya, x3 + 0.02, yb, 0, 0.33, ECHIFFRE, 'he')
    ym = s * (Y_RAMPE + Y_PERRON + 0.6) / 2; solide((x0 - 0.5 + x3) / 2, ym, (x3 - x0 + 0.5) / 2, (Y_PERRON + 0.6 - Y_RAMPE) / 2, 'zone-terrasse', 1.8)


def construire(nom, fiche):
    d = json.load(open(os.path.join(CARTE, 'data', nom + '.json'), encoding='utf-8')); FE.BANDES, FE.H_AT = BANDES, H_AT
    r = np.random.RandomState(496); O = Ombres(); solides = []
    def solide(x, y, hw, hh, tag, z, ca=None, sa=None):
        s = {'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z}
        if ca is not None: s['ca'], s['sa'] = round(ca, 4), round(sa, 4)
        solides.append(s)
    en_jeu = lambda x, y, m=0.0: any(a + m <= x <= c - m and b + m <= y <= e - m for a, b, c, e in AIRE)
    en_zone = lambda x, y: X_DEB < x < X_FIN and -166 < y < 170
    from rivoli import H_FER, Fer, feuille_fer                                                 # ici : `rivoli` lit `_grille` dans ce module
    T, F, G, fer = Volumes(), Volumes(rv=(1.75, 1.6, 1.35)), FE.Feuillage(), Fer()
    AI.occulteurs(O); ARC.occulteurs(O); O.boite(X_DEB, Y_SUD - 26, 797, Y_SUD - 0.6, 0, 4.3)
    AI.construire(T, G); arc_s, arc_o = ARC.construire(O); ARC.solides(solide); sol = Maille({'position': 3, 'normal': 3, 'uv': 2})

    # sol : la feuille du jardin, même échelle (le grain du shader en dépend), posée plus à l'est
    class Fe_(FeuilleJardin): X0, X1 = 586.0, 1119.0
    Fe = Fe_(GRAVIER); Fe.masque[:] = (0, 0, GRAIN_SABLE, 0)

    # ------------------------------------------------------------------ bords : suite des murs et haies du jardin
    mur_balustre(T, G, (X_DEB, Y_SUD - 0.6), (797.0, Y_SUD - 0.6), (0, 1, 0), 3.4, 3.4)
    T.bloc(X_DEB, Y_NORD + 0.3, 787.0, Y_NORD + 0.75, 0, 0.5, PIERRE, 'hs'); G.haie_haute((X_DEB, Y_NORD + 0.9), (787.0, Y_NORD + 0.9), 3.4)
    for y0, y1 in ((-130.0, -Y_PERRON - 0.6), (Y_PERRON + 0.6, Y_NORD)):               # mur de haie de la terrasse
        G.haie((MUR_X, y0), (MUR_X, y1), 0.55, 1.9); solide(MUR_X, (y0 + y1) / 2, 0.55, (y1 - y0) / 2, 'zone-haie', 1.9)
    # B1039 : le fer sur `grille-fer` (mélangée), la feuille de la rue de Rivoli ; coupé à mi-opacité, un barreau de 2 cm se cassait en tirets dès 6 m
    def rail(a, b, z0, z1): L = math.dist(a, b); fer.cloture(a, b, z0, z1, ((b[1] - a[1]) / L, (a[0] - b[0]) / L), dos=True)
    def grille(a, b, h, z=0.0, porte=None):
        L = math.dist(a, b); rail(a, b, z, z + h); solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.06, 'zone-grille', h, (b[0] - a[0]) / L, (b[1] - a[1]) / L)
    for s in (-1, 1):                                                                    # grille du bout du jardin, son portail ouvert sur l'axe
        grille((GRILLE_X, s * 4.2), (GRILLE_X, s * 23.4), 2.4); grille((GRILLE_X, s * 23.4), (MUR_X - 0.5, s * 23.4), 2.4); grille((GRILLE_X, s * 4.2), (GRILLE_X + 3.6, s * 4.5), 2.4)
        for y in (4.2, 23.4): T.bloc(GRILLE_X - 0.35, s * y - 0.35, GRILLE_X + 0.35, s * y + 0.35, 0, 2.7, PIERRE_B, 'snoe'); T.bloc(GRILLE_X - 0.45, s * y - 0.45, GRILLE_X + 0.45, s * y + 0.45, 2.7, 2.95, PIERRE_B, 'hbsnoe', 1.04); solide(GRILLE_X, s * y, 0.35, 0.35, 'zone-pile', 2.9)
        _perron(T, sol, Fe.uv, solide, s)
    # avenue en tranchée : murs, chaussée au fond, garde-corps
    for x0, y0, x1, y1 in FOSSES:
        for a, b, n in (((x0, y0), (x0, y1), (1, 0, 0)), ((x1, y0), (x1, y1), (-1, 0, 0)), ((x0, y0), (x1, y0), (0, 1, 0)), ((x0, y1), (x1, y1), (0, -1, 0))): T.plan([(*a, -5.2), (*b, -5.2), (*b, 0), (*a, 0)], (150, 144, 130), n, 0.9)
        T.plan([(x0, y0, -5.2), (x1, y0, -5.2), (x1, y1, -5.2), (x0, y1, -5.2)], (86, 86, 88), (0, 0, 1), 0.7)
        y0, y1 = max(y0, -112.6), min(y1, 131.0); q = [(x0 - 0.25, y0), (x1 + 0.25, y0), (x1 + 0.25, y1), (x0 - 0.25, y1)]
        for a, b in zip(q, q[1:] + q[:1]):
            if abs(a[1]) > 111 and abs(b[1]) > 111: continue
            rail(a, b, 0.25, 1.35); T.bloc(min(a[0], b[0]) - 0.15, min(a[1], b[1]) - 0.15, max(a[0], b[0]) + 0.15, max(a[1], b[1]) + 0.15, 0, 0.25, PIERRE_B, 'hsnoe')
        solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + 0.4, (y1 - y0) / 2 + 0.15, 'zone-fosse', 1.35)
    # garde-corps au pied des façades : le bord de l'aire
    def garde(a, b): T.bloc(min(a[0], b[0]), a[1] - 0.12, max(a[0], b[0]), a[1] + 0.12, 0, 0.3, PIERRE_B, 'hsn'); rail(a, b, 0.3, 1.3)
    garde((817, 130.7), (1000, 130.7)); garde((787, 130.7), (803, 130.7)); garde((787, -112.5), (804, -112.5)); garde((818, -112.5), (872, -112.5)); garde((872, -112.5), (936.5, -112.5)); garde((936.5, -98.5), (1000.4, -98.5))
    T.bloc(936.4, -112.6, 936.65, -98.4, 0, 0.3, PIERRE_B, 'hoe'); rail((936.5, -112.5), (936.5, -98.5), 0.3, 1.3)

    # bout du lieu : la lisse basse verte du bout du jardin, ouverte devant la place du Carrousel (T499) ; la porte y a sa barrière
    def lisse(m, x, y0, y1):
        m.bloc(x - 0.04, y0, x + 0.04, y1, 0.18, 0.26, VERT_B, 'hoe')
        for y in np.arange(y0, y1 + 0.1, 3.0): m.prisme(x, float(y), 0.05, 0.05, 0, 0.32, 4, VERT_B)
    for y0, y1 in ((-98.5, Y_LOUVRE - GORGE), (Y_LOUVRE + GORGE, 130.7)): lisse(F, X_LOUVRE + 0.4, y0, y1); solide(X_LOUVRE + 0.4, (y0 + y1) / 2, 0.05, (y1 - y0) / 2, 'zone-cloture', 0.32)

    # ------------------------------------------------------------------ bassins
    EA = Bassins(T, solide)
    for b in d['bassins']:
        p = net(b['s']); c = centre(b)
        if not X_DEB < c[0] < X_FIN: continue
        n = 32 if len(p) and max(math.dist(q, c) for q in p) > 15 else 20; cx, cy = (min(q[0] for q in p) + max(q[0] for q in p)) / 2, (min(q[1] for q in p) + max(q[1] for q in p)) / 2; ray = (max(q[0] for q in p) - min(q[0] for q in p)) / 2
        cercle = [(cx + ray * math.cos(2 * math.pi * k / n), cy + ray * math.sin(2 * math.pi * k / n)) for k in range(n)]; ext, (x, y, zw) = EA.bassin(cercle, 0.4 if n == 32 else 0.3, 0.7, 0.2); EA.clore(ext, 0.4, 1.6)
        if n == 32: T.prisme(x, y, 0.35, 0.28, zw - 0.1, 1.3, 8, PIERRE); T.prisme(x, y, 0.4, 1.5, 1.3, 1.75, 12, PIERRE_B); T.prisme(x, y, 1.5, 1.35, 1.75, 1.85, 12, PIERRE_B, True); EA.jet_eau(x, y, zw, 6.6)
        else: EA.jet_eau(x, y, zw, 4.0)
    basins = [c for _, c, _ in EA.plans]; rond = basins[max(range(len(basins)), key=lambda i: math.dist(EA.plans[i][0][0], EA.plans[i][1][:2]))]

    # ------------------------------------------------------------------ pelouses, massifs, haies
    ouest = [net(e['s']) for e in d['pelouses'] if 's' in e and centre(e)[0] < 787 and max(p[0] for p in e['s']) > X_DEB and abs(centre(e)[1]) < 130]; est = [net(e['s']) for e in d['pelouses'] if 's' in e and 800 < centre(e)[0] < X_FIN and abs(centre(e)[1]) < 122]
    ouest = [p for p in ouest if aire_s(p) and abs(aire_s(p)) > 60]; fleurs = [net(e['s']) for e in d['fleurs'] if 's' in e and X_DEB < centre(e)[0] < 800 and abs(centre(e)[1]) < 130]
    for g in ouest: arceaux(G, solide, [(max(p[0], X_DEB + 0.4), p[1]) for p in g])
    for g in fleurs:
        if len(g) < 3 or abs(aire_s(g)) < 5: continue
        G.bordure(g, 'fleurs', 0.6 if abs(aire_s(g)) > 40 else 0.44, 0.1, [1.05, 1.05, 0.95]); cx, cy = sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)
        if abs(aire_s(g)) > 40:                                                           # second rang, plus haut, à 1,3 m du bord
            for a, b in zip(g, g[1:] + g[:1]):
                L = math.dist(a, b)
                if L < 6: continue
                s = 1 if aire_s(g) > 0 else -1; n = (-(b[1] - a[1]) / L * s * 1.3, (b[0] - a[0]) / L * s * 1.3); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); p, q = (a[0] + n[0] + u[0] * 1.2, a[1] + n[1] + u[1] * 1.2), (b[0] + n[0] - u[0] * 1.2, b[1] + n[1] - u[1] * 1.2)
                if dedans(g, *p) and dedans(g, *q): G.bande(p, q, 0, 1.0, 'fleurs', [1.16, 1.1, 1.0], u0=a[0] * 1.7 + a[1], dos=[0.95, 0.9, 0.82])
        if abs(aire_s(g)) > 12: _coeur(G, g)
        if min(g, key=lambda p: -p[0])[0] > X_DEB: _massif(solide, g)
    _muret(T, solide, [(a, b) for e in d['murs'] if 660 < centre(e)[0] < 720 and abs(centre(e)[1]) < 118 for g in [net(geo(e))] for a, b in zip(g, g[1:])], 0.5)
    n_haies = 0
    for e in d['haies']:
        g = net(geo(e))
        if not (800 < centre(e)[0] < 1003 and max(abs(p[1]) for p in g) < 112 and max(p[0] for p in g) < 1003): continue
        eventail = centre(e)[0] < 925 and abs(centre(e)[1]) < 101 and len(g) == 2; segs = list(zip(g, g[1:] + (g[:1] if 's' in e else []))); haie_basse(Ifs(G, 's' not in e), solide, segs, 's' in e, 0.42 if eventail else 0.36, 1.25 if eventail else 1.0); n_haies += 1
        for p in g if 's' in e else g[1:-1]: solide(*p, 0.4, 0.4, 'zone-haie', 1.0)
    ifs = []
    for y in (-6.3, 7.3):                                                                # ifs taillés de l'axe : la suite de ceux du bout du jardin (x 598,5 à 614,5)
        for x in (598.5, 606.5, 614.5, 716.0, 724.0, 732.0, 745.0, 753.0): G.if_taille(x, y, 2.5, 1.0); solide(x, y, 0.62, 0.62, 'zone-if', 2.4); ifs.append((x, y))

    # ------------------------------------------------------------------ mobilier
    modeles = [modele('tronc', 'bois-arbre', tronc), modele('tronc-moyen', 'bois-arbre', tronc_moyen), modele('tronc-loin', 'bois-arbre', tronc_loin), modele('chaise', 'vcFlat', chaise), modele('chaise-loin', 'vcFlat', chaise_loin),
               modele('candelabre', 'vcFlat-efface', candelabre)]
    NIVEAUX = {'tronc': [['tronc-moyen', 14], ['tronc-loin', 32], ['', 130]], 'chaise': [['chaise-loin', 20], ['', 80]]}
    cuire, ombres_obj, mobilier = Moules().cuire, [], []; poses = {m['nom']: [] for m in modeles}; pris = [(x, y, 0.7) for x, y in ifs]
    CUITS = {'banc': (F, banc), 'vase': (T, vase), 'urne': (T, urne), 'chaise-basse': (F, chaise_basse), 'corbeille': (F, corbeille)}
    libre = lambda x, y, ray: all((x - a) ** 2 + (y - b) ** 2 > (ray + c) ** 2 for a, b, c in pris) and not any(math.hypot(*(np.abs([x - s['x'], y - s['y']]) - [s['hw'], s['hh']]).clip(0)) < ray for s in solides if 'ca' not in s)
    def poser(nom, x, y, rot, ray, z, tag, boite=None, ombre=None, genre=None, note=None):
        if nom in CUITS: cuire(*CUITS[nom], x, y, rot)
        else: poses[nom] += [x, 0.0, -y, rot, 1.0]
        pris.append((x, y, ray)); solide(x, y, *(boite or (ray, ray)), tag, z)
        if ombre: ombres_obj.append(('b', x, y) + tuple(ombre))
        if genre: mobilier.append([genre, round(x, 2), round(y, 2), round(rot, 2)] + ([note] if note else []))
    statues = STA.cuire(T, F) + EVO.cuire(T)                                              # vraies œuvres et figures modelées, sur leurs socles ; les deux évocations (B876)
    for n_, x, y, a, z0, hl, ht, haut in statues:
        pris.append((x, y, max(hl, ht))); solide(x, y, hl, ht, 'zone-statue', round(haut, 1), math.cos(a), math.sin(a)); mobilier.append(['statue', round(x, 2), round(y, 2), round(a, 2), n_])
        ca, sa = abs(math.cos(a)), abs(math.sin(a)); w = (hl * ca + ht * sa, hl * sa + ht * ca); ombres_obj += [('b', x, y, w[0], w[1], z0, 0.85), ('b', x, y, w[0] * 0.6, w[1] * 0.6, haut, 0.8)]
    k = 0
    for o in d['oeuvres']:                                                                # les vases sans nom
        x, y = centre(o)
        if o.get('name') or not (610 < x < 720 and abs(y) < 120) or any(math.dist((x, y), q[:2]) < 1.5 for q in STA.OEUVRES.values()): continue
        k += 1; poser('urne' if k % 2 else 'vase', x, y, 0.0, 0.55, 2.4, 'zone-statue', ombre=(0.45, 0.45, 2.3, 0.85), genre='statue', note='urne' if k % 2 else 'vase')
    for e in d['lampes']:
        x, y = centre(e)
        if en_jeu(x, y, 0.4) and libre(x, y, 0.3): poser('candelabre', x, y, 0.0, 0.3, 6.9, 'zone-reverbere', ombre=(0.09, 0.09, 6.6, 0.75), genre='reverbere')
    for e in d['bancs']:
        x, y = centre(e)
        if not en_jeu(x, y, 0.9) or not libre(x, y, 0.8): continue
        long_x = x < 780 or min(abs(abs(y) - v) for v in (52, 82)) < min(abs(x - v) for v in (942.5, 976)); rot = ((-math.pi / 2 if y > 116 else math.pi / 2) if x < 780 else (math.pi / 2 if abs(y) < 66 else -math.pi / 2) * (1 if y > 0 else -1)) if long_x else (0.0 if x < 960 else math.pi)
        poser('banc', x, y, rot, 0.5, 0.9, 'zone-banc', boite=(0.9, 0.3) if long_x else (0.3, 0.9), ombre=((0.9, 0.25) if long_x else (0.25, 0.9)) + (0.8, 0.7), genre='banc')
    def chaise_ici(x, y, rot, basse=False):
        if en_jeu(x, y, 0.6) and libre(x, y, 0.42) and not any(dedans(g, x, y) for g in ouest): poser('chaise-basse' if basse else 'chaise', x, y, rot, 0.3, 0.86, 'zone-chaise', ombre=(0.24, 0.24, 0.8, 0.5), genre='fauteuil' if basse else None)
    for (cx, cy), ray in ((rond, 20.4), *((c, 12.4) for c in basins if c is not rond)):       # chaises vertes : grappes inégales, tournées vers l'eau, trois sur dix basses
        a = r.rand()
        while a < 6.283:
            if abs(math.sin(a)) < 0.14 and ray > 15 or r.rand() < 0.36: a += (1.6 + r.rand() * 4) / ray; continue
            for _ in range(1 + int(r.rand() * 3.4)):
                e = ray + 2.3 + r.rand() * 1.9; chaise_ici(cx + e * math.cos(a), cy + e * math.sin(a), a + math.pi + (r.rand() - 0.5) * 1.1 + (2.4 if r.rand() < 0.1 else 0), r.rand() < 0.3); a += (0.7 + r.rand() * 0.7) / ray
    for x in np.arange(598.0, 772.0, 13.0):                                                # le long de l'axe et de l'allée de traverse, au bord des pelouses
        for s in (-1, 1):
            if r.rand() < 0.3 or 636 < x < 696: continue
            for q in range(2 + int(r.rand() * 2)): chaise_ici(x + r.rand() * 5 + q * 0.95, s * (10.0 + r.rand() * 0.8), -s * math.pi / 2 + (r.rand() - 0.5) * 1.2, r.rand() < 0.3)
    for e in d['corbeilles']:
        x, y = centre(e)
        if en_jeu(x, y, 0.5) and libre(x, y, 0.3): poser('corbeille', x, y, r.rand() * 6.283, 0.22, 1.0, 'zone-corbeille', ombre=(0.18, 0.18, 0.95, 0.6))

    # ------------------------------------------------------------------ arbres
    pts = [centre(a) for a in d['arbres']]; proche = lambda x, y, m: any(abs(x - a) < m and abs(y - b) < m for a, b in pts)
    for al in d['alignements']:
        g = net(geo(al))
        for a, b in zip(g, g[1:]):
            nb = max(1, round(math.dist(a, b) / 5.7))
            for i in range(nb + 1):
                x, y = a[0] + (b[0] - a[0]) * i / nb, a[1] + (b[1] - a[1]) * i / nb
                if not proche(x, y, 3.0): pts.append((x, y))
    masse, seuls, arbres = [], [], []                                                     # rangs taillés des Feuillants ; arbres de la place ; (x, y, taille) pour les ombres
    for x, y in pts:
        if not en_zone(x, y) or not (-129 < y < 166): continue
        h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100
        if y > 113 and x < 786: masse.append((x, y)); poses['tronc'] += [x, 0.0, -y, h * 6.283, 0.7 + 0.2 * h * h]; e, t = 0.66, 'f'
        else:
            e = 0.40 + 0.06 * h if x > 935 and 44 < abs(y) < 86 else 0.60 + 0.08 * h if 786 < x < 800 else 1.0 + 0.16 * h if x > 900 else 0.74 + 0.34 * h; seuls += [x, 0.0, -y, h * 6.283, e]; t = 's'
        arbres.append((x, y, e, t))
        if en_jeu(x, y): solide(x, y, 0.3 if e > 0.5 else 0.16, 0.3 if e > 0.5 else 0.16, 'zone-arbre', 3.0)
    G.bosquet(masse, 2.9, 7.4, 0.0, 3.0, plafond=True, relief=0.0)
    inst = [dict(nom='arbres-pres', modele='arbre', poses=seuls)]

    # ------------------------------------------------------------------ peinture du sol (mêmes gestes que `zones_tuileries.py`)
    flou = lambda a, ray: np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(ray)), float) / 255
    def nappe(pas, graine): q = np.random.RandomState(graine); return np.asarray(Image.fromarray((q.rand(max(2, int(Fe.LY / pas)), max(2, int(Fe.LX / pas))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
    pel = Fe.part([p for p in ouest + est if len(p) > 2]); fl = Fe.part([p for p in fleurs if len(p) > 2]); gr = 1 - np.clip(pel + fl, 0, 1)
    # le jardin du Carrousel : allées percées à travers les pelouses, sable au pied des haies de l'éventail
    im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im)
    for e in d['haies']:
        g = net(geo(e))
        if 800 < centre(e)[0] < 1003 and len(g) > 1: dr.line([Fe.px(*p) for p in g], fill=255, width=4)
    pied = flou(np.asarray(im, float) / 255, 0.8); Fe.peindre(pied * gr, (150, 138, 104), 0.5)
    Fe.rgb *= (1 + (nappe(3.0, 5) - 0.5) * 0.06 * gr)[..., None]; hum = np.clip((nappe(9.0, 6) - 0.6) * 4, 0, 1) * gr; Fe.rgb *= (1 - 0.07 * hum)[..., None] * np.array([1.0, 0.985, 0.95])
    Fe.rgb *= (1 + 0.04 * np.clip(1 - np.abs(Fe.y) / 9.5, 0, 1) * gr)[..., None]
    k = 3; im = Image.new('L', (Fe.W * k, Fe.H * k), 0); dr = ImageDraw.Draw(im)
    for y0, xa, xb, ph in ((-4.3, 586, 640, 0.0), (3.7, 586, 640, 2.1), (-3.6, 692, 1004, 1.0), (4.4, 692, 1004, 2.0), (62.5, 586, 720, 1.0), (-68.5, 586, 720, 3.0), (146.0, 586, 785, 2.6), (122.0, 590, 780, 1.4), (-124.0, 590, 780, 0.5), (126.0, 820, 1000, 0.3)):
        for e in (-0.75, 0.75): dr.line([Fe.px(x, y0 + e + 0.9 * math.sin(x / 37.0 + ph) + 0.3 * math.sin(x / 9.0 + ph * 3), k) for x in np.arange(xa, xb, 1.5)], fill=255, width=2)
    for xc, ya, yb in ((665.0, 32, 150), (665.0, -125, -32), (822.0, -78, 126), (930.0, -108, 126)):
        for e in (-0.75, 0.75): dr.line([Fe.px(xc + e + 0.7 * math.sin(y / 23.0 + xc), y, k) for y in np.arange(ya, yb, 1.5)], fill=255, width=2)
    Fe.rgb *= (1 - 0.085 * np.asarray(im.resize((Fe.W, Fe.H), Image.BOX), float) / 255 * gr)[..., None]
    q5 = np.random.RandomState(2850); tr = np.asarray(Image.fromarray((q5.rand(int(Fe.LY / 24), int(Fe.LX / 1.1)) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255; axe = np.clip((13.4 - np.abs(Fe.y)) / 2.0, 0, 1) * gr
    Fe.rgb *= (1 + (tr - 0.5) * 0.085 * axe)[..., None]; Fe.rgb *= 1 + ((nappe(16.0, 51) - 0.5) * gr)[..., None] * np.array([0.10, 0.13, 0.24])
    pas_ = r.rand(Fe.H, Fe.W); Fe.rgb *= (1 - 0.07 * (pas_ > 0.994) * gr + 0.05 * (pas_ < 0.005) * gr)[..., None]
    plein = np.clip(Fe.part(EA.bords, 1) + pel + fl + (Fe.y < Y_SUD - 0.3) + (Fe.y > Y_NORD) * (Fe.x < 787), 0, 1); Fe.peindre(np.clip(flou(plein, 2.2) * 2.4, 0, 1) * (1 - plein), (158, 146, 120), 0.5)
    raies = 1 + np.where(Fe.x < 800, 0.05, 0.012) * np.sign(np.sin(Fe.y * math.pi / 1.6)); Fe.rgb += (np.asarray(HERBE, float)[None, None, :] * raies[..., None] * (1 + 0.10 * (nappe(6.0, 77) - 0.5))[..., None] - Fe.rgb) * pel[..., None]; Fe.peindre(fl, (88, 112, 62))
    Fe.peindre(pied * pel, (96, 104, 58), 0.7); Fe.masque[(pel + fl) > 0.5] = (0, 0, 255, 0)
    semis = r.rand(Fe.H, Fe.W); teintes = np.array([(128, 92, 84), (138, 142, 104), (104, 96, 98), (142, 136, 66)], float)
    for i in range(4): m = (fl > 0.6) & (semis > 0.62 + 0.095 * i) & (semis <= 0.62 + 0.095 * (i + 1)); Fe.rgb[m] = teintes[i]
    # rampe : dalles pâles, un filet d'ombre par marche des deux côtés ; bande de granit devant ; dallage de l'arc
    def dalles(x0, y0, x1, y1, c, pas=None):
        m = Fe.rect(x0, y0, x1, y1); Fe.rgb[m] = c; Fe.masque[m] = (0, 255, 0, 0)
        if pas:
            for x in np.arange(x0, x1, pas): Fe.rgb[Fe.rect(x, y0, x + 0.35, y1)] *= 0.8
    dalles(784.0, -14.5, 787.4, 14.5, (206, 200, 186)); dalles(787.0, -3.2, 803.0, 3.2, (222, 214, 196), 1.05); cx, cy = ARC.CENTRE; dalles(cx - 6.4, cy - 10.6, cx + 6.4, cy + 10.6, (226, 208, 168))
    m = Fe.rect(817.0, 131.0, 1010.0, 145.0) | Fe.rect(818.0, -135.0, 1010.0, -112.6) ; Fe.rgb[m] = (196, 188, 168)
    Fe.bruit(14.0, 0.025, 21)
    # ombres : volumes, couronnes, mobilier
    util = Fe.x < X_FIN + 30; Fe.ombre[util] = O.a_l_ombre(Fe.x[util], Fe.y[util], 0.0); net_ = Fe.ombre.copy(); pres_arc = Fe.rect(cx - 14, cy - 16, cx + 44, cy + 30); Fe.ombre = np.where(pres_arc, flou(net_, 0.8), flou(net_, 2.4)) * 0.84
    im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im)
    for x, y, e, t in arbres:
        za, zb, ray = 4.5 * e, 8.5 * e, 3.1 * e; Fe.trainee(dr, Fe.px(x + SH[0] * SH[2] * za, y + SH[1] * SH[2] * za), Fe.px(x + SH[0] * SH[2] * zb, y + SH[1] * SH[2] * zb), ray)
    trous = np.clip((0.62 * nappe(1.5, 32) + 0.38 * nappe(5.0, 31) - 0.53) * 8, 0, 1); Fe.ombre = np.maximum(Fe.ombre, flou(np.asarray(im, float) / 255, 1.6) * (0.86 - 0.66 * trous))
    haies_o = []
    for q in solides:                                                                     # haies : leur ombre, par morceaux de 1,5 m
        if q['tag'] in ('zone-haie', 'zone-if') and q['z'] > 0.5:
            ca, sa = q.get('ca', 1.0), q.get('sa', 0.0); l, tv = (q['hw'], (ca, sa)) if q['hw'] >= q['hh'] else (q['hh'], (-sa, ca)); n = max(1, round(l * 2 / 1.5)); e = min(q['hw'], q['hh'])
            for i in range(n): u = -l + (i + 0.5) * 2 * l / n; haies_o.append(('b', q['x'] + tv[0] * u, q['y'] + tv[1] * u, e + abs(tv[0]) * 0.35, e + abs(tv[1]) * 0.35, q['z'], 0.8))
    Fe.ombres_mobilier(ombres_obj + haies_o); Fe.rgb *= 1 + flou(Fe.ombre, 7)[..., None] * np.array([0.09, 0.02, -0.12]); Fe.ombre = np.round(Fe.ombre * 24) / 24
    hors = (Fe.x > X_FIN + 6); Fe.rgb[hors] = GRAVIER; Fe.ombre[hors] = 0
    plein, demi, masq = Fe.plans(); _raccorder(plein, 'sol', Fe.X0); _raccorder(demi, 'sol-c', Fe.X0); demi = _tenir(demi, 3); plein[..., 0] = _tenir(plein[..., 0], 6); plein[..., 1] = np.minimum(255, (_tenir(plein[..., 1], 9).astype(int) + 8) // 16 * 16); masq = np.asarray(Image.fromarray(masq, 'RGBA').resize((Fe.W // 4, Fe.H // 4), Image.NEAREST))
    if os.environ.get('APERCU'):
        vue = np.clip(Fe.rgb, 0, 255) * (1 - 0.62 * Fe.ombre[..., None]); im = Image.fromarray(vue.astype(np.uint8)); dr = ImageDraw.Draw(im)
        for a, b, c, e in AIRE: dr.rectangle([Fe.px(a, b), Fe.px(c, e)], outline=(40, 60, 220))
        im.transpose(Image.ROTATE_90).save(os.environ['APERCU'])
    rect = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    sol_perce(sol, Fe.uv, [X_DEB - 0.06, 640.0, 700.0, 760.0, 830.0, 900.0, 950.0, X_FIN], ((-160.0, -55.0), (-55.0, -26.0), (-26.0, 26.0), (26.0, 55.0), (55.0, 166.0)), [p for p, _, _ in EA.plans] + [rect(*f) for f in FOSSES])
    n0 = 0
    for p, c, zw in EA.plans: G.reflet(c, zw, 40.0, n0)

    # les barrières des deux portes, contre l'aire d'ici : la même lisse, qui s'enfonce quand le voisin est prêt
    porte, porte_l = Volumes(rv=F.rv), Volumes(rv=F.rv); lisse(porte, 586.54, -GORGE, GORGE); lisse(porte_l, X_LOUVRE + 0.4, Y_LOUVRE - GORGE, Y_LOUVRE + GORGE)

    # ------------------------------------------------------------------ rangement (feuillages en un appel : l'appel gagné va au fer, le lieu est aux 40)
    mailles = [dict(nom='carrousel-sol', mat='z-sol', m=sol, ombre=1), dict(nom='carrousel-pierre', mat='vcFlatP', m=T), dict(nom='carrousel-mobilier', mat='vcFlat', m=F), dict(nom='porte', mat='vcFlat', m=porte), dict(nom='porte-louvre', mat='vcFlat', m=porte_l), dict(nom='carrousel-eau', mat='z-eau', m=EA.eau), dict(nom='carrousel-feuillage', mat='z-ajoure', m=G), dict(nom='carrousel-grille', mat='z-fer', m=fer),
               dict(nom='carrousel-jet', mat='nappe-eau', m=EA.jet, ordre=1), dict(nom='carrousel-arc', mat='z-arc', m=arc_s), dict(nom='carrousel-arc-dos', mat='z-arc-dos', m=arc_o)] + modeles
    for i, n in enumerate(('oeuvres-arc', 'oeuvres-arc-loin')): mailles.append(dict(nom=n, mat='z-statue', m=ARC.oeuvres(i), modele=True))
    inst.append(dict(nom='i-oeuvres-arc', modele='oeuvres-arc', mat='z-statue', poses=[ARC.CENTRE[0], ARC.Z_BAS, -ARC.CENTRE[1], 0.0, ARC.ECH], niveaux=[['oeuvres-arc-loin', P_ARC]]))
    for n_, (x, y, cap, _, _, z0) in STA.OEUVRES.items():
        mailles.append(dict(nom='fig-' + n_, mat='z-statue', m=STA.modele_fin(n_), modele=True)); inst.append(dict(nom='i-fig-' + n_, modele='fig-' + n_, mat='z-statue', poses=[x, z0, -y, math.radians(cap), STA.echelle(n_)], niveaux=[['', STA.PORTEE]]))
    M_, i_ = EVO.foule(); mailles += M_; inst.append(i_)
    for n in ('tronc', 'chaise', 'candelabre'):
        if poses[n]: inst.append(dict(nom='i-' + n, modele=n, mat=next(m['mat'] for m in modeles if m['nom'] == n), poses=poses[n], niveaux=NIVEAUX.get(n), tons=[0.85, 1.6] if n == 'tronc' else None))
    PAS, FIN = {'position': 512, 'normal': 128, 'uv': 8192, 'color': 256, 'aFen': 1}, {'position': 64, 'normal': 128, 'uv': 2048, 'color': 64}; FIG = {'position': 128, 'normal': 32, 'color': 64}
    for e in mailles:
        e['plans'] = 1; pf = FIN if e['mat'] == 'z-ajoure' else FIG if e['mat'] == 'z-statue' else PAS
        for n_, v in e['m'].a.items(): e['m'].a[n_] = (np.round(np.asarray(v) * pf[n_]) / pf[n_]).tolist()
    # B838 : le fondu devant la caméra garde ce qui est à moins de 8 mm du sol (`DEVANT.ras`) ; le pied d'un mur effacé y laissait un pointillé clair d'un pixel
    for m in (arc_s, arc_o): m.a['position'][1::3] = [max(v, STA.PIED) for v in m.a['position'][1::3]]
    for i in inst: i['poses'] = (np.round(np.asarray(i['poses']) * 256) / 256).tolist()
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), plans=1, rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), plans=1, rep=1, aniso=4), dict(nom='sol-m', l=Fe.W // 4, h=Fe.H // 4, c=4, data=masq.tobytes(), plans=1, rep=1, aniso=1),
                dict(nom='atlas', l=1024, h=H_AT, c=0, data=atlas(), rep=1, aniso=4, srgb=1, type='image/webp'), dict(nom='fer', l=1024, h=H_FER, c=4, data=feuille_fer(), rep=1, aniso=4, srgb=1), dict(nom='grain', l=256, h=256, c=1, data=ST.grain(), rep=1, aniso=2)] + ARC.textures()
    mats = [dict(nom='z-statue', base='bois-arbre', tex={'uEcorce': 'grain'}), dict(nom='z-ajoure', base='ajoure', tex={'map': 'atlas'}), dict(nom='z-fer', base='grille-fer', tex={'map': 'fer'}), dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=SEL), dict(nom='z-eau', base='eau-bassin', tex={}, coul=[round(v, 4) for v in lin((70, 92, 78))], opac=0.38)] + ARC.mats()
    # l'axe vers la place : la ville et le jardin de loin sont ceux de la place (`horizon` de la fiche) ; ici l'obélisque, trop lourd là-bas, et ce qui faisait un saut
    # quand le vrai jardin part, à 180 m de sa porte (T505) : ses bosquets taillés, ses arbres de l'est, la grande roue et le grand huit
    R = VL.foire(VL.obelisque()); B = VL.jardin([(x, y, 180 + c, 14) for x in (768, 800, 880) for y in (-60, 0, 60) for c in (-25, 0, 25)], BANDES, H_AT, R)
    mailles += [dict(nom='repli-obelisque', mat='vcFlat', m=R, plans=1), dict(nom='repli-feuillage', mat='z-ajoure', m=B, plans=1)]; inst.append(VL.arbres_loin('tuileries', 'arbres-pres', 'repli-arbres'))
    # la place du Carrousel, la cour et la pyramide, tant que `louvre` n'est pas ouvert (il l'est à 140 m de la porte) : les triangles d'au moins dix pixels (huit avant B876)
    VL.poser(mailles, textures, mats, 'louvre', 'loin-louvre', [(x, y, c, 10) for x, Y, C in ((600, (0,), (0,)), (700, (-70, 0, 90), (0,)), (800, (-90, 5, 110), (-25, 0, 25)), (870, (-90, 3, 110), (-35, 0, 35)), (930, (-80, 3, 110), (-50, 0, 50))) for y in Y for c in C] + [(990, y, c, 28) for y in (-60, 3, 90) for c in (-50, 0, 50)], sans=('louvre-ossature', 'louvre-jets'), sol=(X_LOUVRE_SOL, 1400), entiers=('louvre-verre', 'louvre-chassis'))
    _dalles_louvre(next(m for m in mailles if m['nom'] == 'loin-louvre-sol'))
    boites = [[round((a + c) / 2, 2), round((b + e) / 2, 2), round((c - a) / 2, 2), round((e - b) / 2, 2)] for a, b, c, e in AIRE]
    gens = []                                                                             # des visiteurs devant les œuvres du jardin du Carrousel et de l'arc, le regard dessus
    for i, (n_, x, y, a, _, hl, ht, _) in enumerate(q for q in statues if q[1] > 800):
        for j in range(1 + i % 3): b = a + (j - 0.6) * 0.55 + 0.2 * (i % 2); e = max(hl, ht) + 1.5 + 0.5 * ((i + j) % 3); gens.append([round(x + e * math.cos(b), 2), round(y + e * math.sin(b), 2), round((b + math.pi) % (2 * math.pi), 2)])
    vie = {'gens': gens, 'garees': [], 'mobilier': mobilier, 'pelouses': [[[round(x, 1), round(y, 1)] for x, y in p] for p in ouest + est + fleurs if len(p) > 2]}
    return {'aire': boites, 'solides': solides, 'trottoirs': []}, vie, mailles, textures, mats, {'arbres': len(arbres), 'haies': n_haies, 'solides': len(solides)}, inst
