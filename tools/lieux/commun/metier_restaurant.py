"""T750 (docs/lieux/devantures-hd.md, « Le restaurant ») : le dedans des restaurants français, bistrots et brasseries, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py` : un atlas (matières, mur du fond, images), des pièces à taille réelle dans leur repère (`PIECES`), une salle
dessinée à l'adresse (`salle`), une boutique modèle où la lumière des pièces est cuite (`modele`). Une table réunit le plateau (`table-…`), deux
couverts, ce qu'il y a au milieu et les chaises ; deux adresses n'ont donc jamais la même. Pièces neutres et typées : tableau de la fiche."""
import math, random

import numpy as np
from PIL import Image, ImageDraw

import etalages_pres as E
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, flou, lin
from etalages_pres import SOL, feuille, mot, teinte

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'restaurant', 8.4, 3.0, 2.95, 0.46, (1.1, 1.0, 0.86)     # la boutique modèle
LAMPES = [(s, -0.75, 2.0, 0.85) for s in (1.15, 3.0, 4.85, 7.4)] + [(s, -2.75, 1.95, 0.5) for s in (0.7, 2.3, 3.9)] + [(s, -1.95, 2.3, 0.75) for s in (5.4, 7.0)] + [(s, -1.7, 2.85, 0.55) for s in (1.4, 4.2, 7.0)]
MUR, BAR = 8.28, (5.0, 8.28)                                                        # largeur peinte du mur du fond (m) ; où il porte les rayons de bouteilles
APPLIQUES = (0.32, 1.92, 3.52, 4.88)                                                # où le mur peint est éclairé : une applique devant chacune (`appliques`)
TABLE, COMPTOIR, ASSISE = 0.74, 1.12, 0.47                                          # dessus d'une table, du comptoir et de la banquette, depuis le sol de la salle
T, C = SOL + TABLE, SOL + COMPTOIR                                                  # les mêmes en `z` de la façade
CARREAU, VICHY = 38, 6                                                              # côté d'un carreau de sol et d'un carreau de nappe, en texels (30 cm et 4,7 cm)
CALE = random.Random(5).uniform(0, 3)                                               # le décalage que `Atelier.solide` donne à la première matière d'un maillage : retiré ici, les carreaux tombent juste
ROUGE = (176, 34, 36)


def _colonnes(A, nom, couleurs):
    """Peint une bande de matière colonne par colonne (texel du trait, couleur) : la hauteur reste la lumière, le motif court en longueur."""
    y = int(A.mat[nom][2]); c = np.ones((512, 3))
    for x0, x1, v in couleurs: c[4 + x0:4 + x1] = lin(v) / lin((255, 255, 255))
    A.atlas[y:y + RANG, :512] *= c


def _mur(A):
    """Lambris, miroirs dorés entre les appliques, puis les rayons du bar : 8,28 m sans répétition."""
    p = Peinture(MUR, HAUT - SOL, (704, 256), (212, 188, 144)); R = random.Random(21)
    p.c *= (1 + 0.13 * bruit(p.h, p.w, (30, 44), 31) + 0.05 * bruit(p.h, p.w, (5, 9), 32))[..., None]      # la patine
    p.boite(0, MUR, 0, 1.12, 0.03, (92, 50, 32)); p.boite(0, MUR, 1.08, 1.15, 0.07, (120, 68, 42)); p.boite(0, MUR, 0, 0.12, 0.06, (64, 34, 24))
    for k in range(18): p.boite(0.05 + 0.46 * k, 0.43 + 0.46 * k, 0.2, 1.0, 0.045, teinte(R, (108, 60, 38), 0.06)); p.boite(0.1 + 0.46 * k, 0.38 + 0.46 * k, 0.26, 0.94, 0.035, teinte(R, (96, 52, 33), 0.06))
    p.boite(0, MUR, 2.66, 2.85, 0.04, (196, 158, 100)); p.boite(0, MUR, 2.62, 2.67, 0.08, (222, 190, 132))
    def miroir(x0, x1, y0, y1, n):
        """La salle et la rue renvoyées : le jour de la vitrine et ses montants, les globes, un coin de banquette, deux éclats en biais."""
        for e, c in ((0.0, (150, 104, 48)), (0.018, (214, 164, 84)), (0.04, (128, 86, 40))): p.boite(x0 + e, x1 - e, y0 + e, y1 - e, 0.05 + e, c)
        a, b, c, d = x0 + 0.06, x1 - 0.06, y0 + 0.06, y1 - 0.06; z, X, Y = p._zone(a, b, c, d); u, v = (X - a) / (b - a), (Y - c) / (d - c); g = lin((132, 126, 112)) * (0.75 + 0.5 * v[..., None])
        a0, a1 = 0.16 + 0.1 * n, 0.74 + 0.08 * n; m = (u > a0) & (u < a1) & (v > 0.2) & (v < 0.84); g[m] = lin((206, 214, 216)) * (0.5 + 0.45 * v[m][:, None]); g[m & (v < 0.46)] *= 0.62                      # la vitrine, le jour de la rue et la façade d'en face
        for q in (a0, a0 + (a1 - a0) * 0.52, a1): g[(abs(u - q) < 0.016) & (v > 0.2) & (v < 0.84)] = lin((58, 42, 34))
        g[m & (abs(v - 0.7) < 0.012)] = lin((58, 42, 34)); g[v < 0.2] = lin((82, 52, 38)); g[(v < 0.13) & (u > 0.3)] = lin((120, 34, 32)); g = np.stack([flou(g[..., k], 2) for k in range(3)], -1)
        for q, w in ((0.27 + 0.05 * n, 0.8), (0.8 - 0.06 * n, 0.87), (0.55, 0.92)): g += np.exp(-(((u - q) * (b - a)) ** 2 + ((v - w) * (d - c)) ** 2) / 0.0016)[..., None] * lin((255, 232, 180)) * 1.8
        g *= (1 + 0.55 * np.clip(1 - abs(u - 0.25 - 0.35 * v) / 0.09, 0, 1) ** 0.6 + 0.35 * np.clip(1 - abs(u - 0.5 - 0.35 * v) / 0.04, 0, 1))[..., None]; p.boite(a, b, c, d, 0.1, (0, 0, 0)); p._poser(z, (X >= a) & (X <= b) & (Y >= c) & (Y <= d), np.full(X.shape, 0.1001), g)
    miroir(0.6, 1.64, 1.3, 2.46, 0); miroir(2.2, 3.24, 1.3, 2.46, 1); miroir(3.8, 4.6, 1.3, 2.46, 2)
    # le bar : un fond de glace assombri, trois rayons de bouteilles et de verres, jamais deux fois la même rangée
    x0, x1 = BAR; p.boite(x0 + 0.1, x1, 1.1, 2.58, 0.03, (96, 54, 34)); p.boite(x0 + 0.16, x1, 1.16, 2.5, 0.0, (86, 74, 60)); z = p._zone(x0 + 0.16, x1, 1.16, 2.5)[0]; p.e[z] = 0; p.c[z] = lin((96, 84, 68))
    VERRES = ((34, 62, 40), (52, 74, 34), (96, 46, 22), (28, 34, 32), (150, 92, 34), (178, 190, 186), (112, 24, 30), (196, 150, 70)); PAPIERS = ((236, 226, 200), (222, 204, 160), (196, 62, 48), (240, 238, 230), (64, 82, 74), (214, 170, 74))
    for i, (y, y1) in enumerate(((1.16, 1.58), (1.62, 2.04), (2.08, 2.48))):
        p.boite(x0 + 0.13, x1, y - 0.04, y, 0.12, (150, 92, 54)); x = x0 + 0.2 + 0.03 * i
        while x < x1 - 0.12:
            if R.random() < (0.42 if i == 0 else 0.13):
                for _ in range(R.randint(3, 5)): p.tour(x, y, [(0, 0.03), (0.008, 0.028), (0.012, 0.006), (0.07, 0.006), (0.1, 0.036), (0.155, 0.03)], 0.03, teinte(R, (206, 216, 214), 0.05), R.choice((1.0, 1.25))) if x < x1 - 0.06 else 0; x += 0.085
            else:
                for _ in range(R.randint(4, 8)):
                    if x > x1 - 0.08: break
                    r, h, c = R.uniform(0.031, 0.043), R.uniform(0.27, 0.355), teinte(R, R.choice(VERRES), 0.12); k = R.uniform(0.55, 0.7) * h; p.tour(x, y, [(0, r), (k, r), (k + 0.05, 0.014), (h, 0.013)], 0.04, c); p.tour(x, y, [(h - 0.035, 0.016), (h + 0.004, 0.016)], 0.045, teinte(R, R.choice(((150, 30, 30), (196, 150, 60), (40, 38, 40), (206, 200, 190))), 0.1))
                    e = R.uniform(0.05, 0.09); p.tour(x, y, [(0.035, r * 1.03), (0.035 + e, r * 1.03)], 0.042, teinte(R, R.choice(PAPIERS), 0.07)); R.random() < 0.6 and p.boite(x - r * 0.6, x + r * 0.6, y + 0.035 + e * 0.4, y + 0.045 + e * 0.4, 0.09, (80, 50, 40)); x += 2 * r + R.uniform(0.004, 0.02)
            x += R.uniform(0.01, 0.06)
    for x in (x0 + 0.1, x0 + 1.72): p.boite(x, x + 0.06, 1.1, 2.58, 0.13, (120, 70, 42))
    def lampe(X, Y): return 0.5 + sum(1.15 * np.exp(-((X - a) / 0.42) ** 2 - ((Y - 1.92) / 0.5) ** 2) for a in APPLIQUES) + (X > BAR[0] + 0.1) * (0.6 + 0.2 * np.cos((X - 5.9) * 2.2)) * np.exp(-((Y - 1.95) / 0.7) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


def _image(l, h, k):
    """Trois petites natures mortes pour les cadres : une table et sa bouteille, des poires, une colline."""
    def f(d, w, q):
        R = random.Random(60 + k); tache = lambda n, c, b: [d.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=tuple(int(v) for v in teinte(R, c, 0.1))) for x, y, r in ((R.uniform(b[0], b[2]) * w, R.uniform(b[1], b[3]) * q, R.uniform(0.05, 0.13) * w) for _ in range(n))]
        if k == 2:
            tache(60, (206, 196, 160), (0, 0, 1, 0.5)); d.polygon([(0, q * 0.55), (w * 0.4, q * 0.36), (w, q * 0.52), (w, q), (0, q)], fill=(96, 112, 66)); tache(50, (150, 140, 70), (0, 0.62, 1, 1)); tache(14, (52, 72, 44), (0.1, 0.5, 0.9, 0.62)); d.rectangle([w * 0.56, q * 0.44, w * 0.72, q * 0.54], fill=(222, 206, 176)); d.polygon([(w * 0.53, q * 0.45), (w * 0.64, q * 0.37), (w * 0.75, q * 0.45)], fill=(166, 74, 48))
        else:
            tache(60, ((122, 84, 60), (92, 100, 84))[k], (0, 0, 1, 0.65)); tache(50, ((206, 190, 160), (150, 92, 56))[k], (0, 0.72, 1, 1))
            if k == 0: d.rectangle([w * 0.2, q * 0.34, w * 0.38, q * 0.8], fill=(38, 58, 40)); d.rectangle([w * 0.255, q * 0.17, w * 0.325, q * 0.36], fill=(38, 58, 40)); d.rectangle([w * 0.2, q * 0.5, w * 0.38, q * 0.66], fill=(222, 206, 170)); d.ellipse([w * 0.46, q * 0.58, w * 0.72, q * 0.8], fill=(178, 60, 40)); d.ellipse([w * 0.66, q * 0.64, w * 0.88, q * 0.82], fill=(204, 142, 56))
            else: [(d.ellipse([x * w - 0.13 * w, q * 0.56, x * w + 0.13 * w, q * 0.82], fill=c), d.ellipse([x * w - 0.075 * w, q * 0.4, x * w + 0.075 * w, q * 0.64], fill=c), d.line([(x * w, q * 0.41), (x * w + 0.03 * w, q * 0.33)], fill=(60, 40, 26), width=4)) for x, c in ((0.26, (196, 172, 70)), (0.53, (170, 160, 62)), (0.77, (204, 140, 62)))]
    return feuille(l, h, (150, 130, 100), f) * 1.25


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, {
        'laiton': ((200, 150, 78), 'brosse', 0.12, 0.34, 0.65, 3), 'bois': ((92, 52, 34), 'bois', 0.3, 0.55, 0.0, 4), 'hetre': ((146, 78, 40), 'bois', 0.24, 0.45, 0.0, 5), 'moleskine': ((146, 30, 34), 'peint', 0.12, 0.42, 0.0, 6),
        'nappe': ((222, 219, 210), 'toile', 0.05, 0.95, 0.0, 7), 'vichy': ((250, 246, 238), 'toile', 0.07, 0.95, 0.0, 8), 'carreau': ((232, 222, 202), 'pierre', 0.1, 0.42, 0.0, 9)},
        {'lumiere': (255, 246, 226), 'c-noir': (30, 27, 27), 'c-creme': (214, 192, 150), 'c-verre': (204, 216, 216, 0.12), 'c-vin': (104, 16, 30, 0.15), 'c-vert': (34, 58, 38, 0.18), 'c-ambre': (150, 82, 28, 0.18), 'c-porcelaine': (246, 243, 236, 0.3), 'c-inox': (186, 188, 190, 0.26), 'c-zinc': (158, 162, 164, 0.32), 'c-rouge': (*ROUGE, 0.8), 'c-pain': (206, 138, 70), 'c-mie': (232, 194, 134), 'c-etiquette': (236, 224, 192), 'c-cuivre': (206, 112, 66, 0.25), 'c-herbe': (74, 104, 48)},
        CHAUD, (704, 512), 256, ((512, 256, 704, 512),))
    for n, m in (('c-verre', 0.35), ('c-vin', 0.1), ('c-vert', 0.1), ('c-ambre', 0.1), ('c-inox', 0.75), ('c-zinc', 0.6), ('c-cuivre', 0.7)):       # ceux-là renvoient la rue : chacun ses normales
        x, l, y, long, _ = A.mat[n]; A.mat[n] = (x, l, y, long, True); A.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)
    R = random.Random(4); blanc, rose, rouge = (255, 255, 255), (222, 120, 116), (190, 30, 34)                 # la nappe à carreaux : un rang clair (blanc, rose), un rang foncé (rose, rouge), 40 paires de chaque côté de 252
    _colonnes(A, 'vichy', [(b + 2 * VICHY * k + VICHY * j, b + 2 * VICHY * k + VICHY * (j + 1), c) for b, P in ((0, (blanc, rose)), (252, (rose, rouge))) for k in range(21) for j, c in enumerate(P)])
    _colonnes(A, 'carreau', [z for k in range(13) for g in [R.uniform(0.9, 1.0)] for z in ((CARREAU * k, CARREAU * (k + 1), [255 * g] * 3 if k % 2 else [92 * g, 50 * g, 44 * g]), (CARREAU * k, CARREAU * k + 1, (120, 104, 90)))])
    _mur(A)
    A.tuile('ardoise', feuille(112, 128, (38, 41, 42), lambda d, w, h: (mot(d, w / 2, h * 0.2, h * 0.095, 'LE MIDI', (244, 214, 146), 0.14), d.line([(w * 0.22, h * 0.26), (w * 0.78, h * 0.26)], fill=(214, 196, 158), width=4), *[mot(d, w / 2, h * (0.4 + 0.125 * i), h * 0.066, t, (232, 230, 222), 0.13) for i, t in enumerate(('POIREAUX', 'BLANQUETTE', 'RÔTI', 'FLAN', 'CAFÉ'))])) * 1.4, 0.95)
    [A.tuile('image-%d' % k, _image(64, 80, k), 0.6) for k in range(3)]; return A


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def tube(A, pts, r, mat, n=3, ferme=False):
    """Un bois courbé, un tuyau : la section suit le tracé."""
    P = [np.array(p, float) for p in pts]; m = len(P); D = [P[(i + 1) % m if ferme else min(m - 1, i + 1)] - P[(i - 1) % m if ferme else max(0, i - 1)] for i in range(m)]; D = [v / np.linalg.norm(v) for v in D]; S = []; a = None; u = 0.0; U = [0.0]
    for i, v in enumerate(D):
        a = np.cross(v, (0, 1, 0) if abs(v[1]) < 0.8 else (1, 0, 0)) if a is None else a - v * (a @ v); a = a / np.linalg.norm(a); b = np.cross(v, a); S.append([(P[i] + (a * math.cos(x) + b * math.sin(x)) * r, a * math.cos(x) + b * math.sin(x)) for x in (2 * math.pi * (j + 0.5) / n for j in range(n))])
    for i in range(m if ferme else m - 1):
        q = (i + 1) % m; w = u + float(np.linalg.norm(P[q] - P[i]))
        for j in range(n): F = [S[i][j], S[q][j], S[q][(j + 1) % n], S[i][(j + 1) % n]]; A.face([f[0] for f in F], mat, np.mean([f[1] for f in F], 0), normales=[f[1] for f in F], u=[u, w, w, u] if A.mat[mat][3] else None)
        u = w


def chaise(A):
    """La chaise de bistrot en hêtre courbé : assise ronde cannée, pieds évasés et leur cerceau, deux arceaux au dossier. Le dossier est vers le fond."""
    z = 0.46; A.tour(0, 0, z - 0.03, [(0.185, 0), (0.205, 0.014), (0.196, 0.034), (0.16, 0.03)], 'hetre', 10); A.tour(0, 0, z, [(0.161, 0.0), (0, -0.004)], 'c-mie', 10)
    for x, y in ((-1, 1), (1, 1)): tube(A, [(0.14 * x, 0.12 * y, z - 0.02), (0.165 * x, 0.15 * y, 0.22), (0.19 * x, 0.18 * y, 0.0)], 0.014, 'hetre')
    tube(A, [(0.155 * math.cos(t), 0.155 * math.sin(t), 0.27) for t in (2 * math.pi * k / 7 for k in range(7))], 0.009, 'hetre', 3, True)
    arc = lambda w, h, b, n: [(w * math.cos(t) * (1 + 0.12 * math.sin(t)), -0.165 - 0.075 * math.sin(t) ** 0.8 - b, z + h * math.sin(t) ** 0.62) for t in (math.pi * k / n for k in range(n + 1))]
    tube(A, [(-0.2, -0.235, 0.0), (-0.185, -0.185, 0.24), *arc(0.178, 0.43, 0, 9), (0.185, -0.185, 0.24), (0.2, -0.235, 0.0)], 0.0145, 'hetre'); tube(A, arc(0.1, 0.33, 0, 7), 0.0105, 'hetre')


def pied(A, h=TABLE):
    """La fonte noire sous une table : une colonne, quatre patins."""
    A.tour(0, 0, 0, [(0.05, 0.04), (0.026, 0.12), (0.022, h - 0.12), (0.05, h - 0.03)], 'c-noir', 6)
    for x, y in ((1, 1), (1, -1), (-1, 1), (-1, -1)): A.face([(0.02 * x, -0.02 * y, 0.075), (0.02 * -x, 0.02 * y, 0.075), (0.2 * x - 0.02 * x, 0.2 * y + 0.02 * y, 0.012), (0.2 * x + 0.02 * x, 0.2 * y - 0.02 * y, 0.012)], 'c-noir', (0, 0, 1))


def bord(l, chute, n, graine, creux=0.016):
    """Le bas d'une nappe carrée de côté `l` : (haut, bas) par point du tour, en partant du fond à gauche ; les plis s'ouvrent, les coins tombent plus bas."""
    R = random.Random(graine); C_ = [(-1, -1), (-1, 1), (1, 1), (1, -1)]; S = []
    for k in range(3):
        (x0, y0), (x1, y1) = C_[k], C_[k + 1]
        for i in range(n + (k == 2)):
            t = i / n; x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; coin = i % n == 0; f = 0.05 if coin else 0.018 + creux * (1 if i % 2 else -0.6) + R.uniform(-0.006, 0.006); nx, ny = (x, y) if coin else ((-1, 0), (0, 1), (1, 0))[k]
            S.append(((x * l / 2, y * l / 2), (x * l / 2 + nx * f, y * l / 2 + ny * f), chute + (0.045 if coin else R.uniform(-0.008, 0.008))))
    return S


def table_nappe(A):
    """Un carré de 72 cm sous une nappe blanche qui tombe de 27 cm, plis marqués, ourlet."""
    l = 0.72; pied(A); A.plat(-l / 2, l / 2, -l / 2, l / 2, TABLE, 'nappe', True, 0.25); S = bord(l, 0.27, 6, 3)
    for (h0, b0, c0), (h1, b1, c1) in zip(S, S[1:]):
        m = (np.array(b0) + b1) / 2 - (np.array(h0) + h1) / 2; t = np.array(b1) - b0; n = (-t[1], t[0], 0.12); n = n if n[0] * m[0] + n[1] * m[1] > 0 else (t[1], -t[0], 0.12)
        A.face([(*h0, TABLE), (*h1, TABLE), (*b1, TABLE - c1), (*b0, TABLE - c0)], 'nappe', n)
def table_vichy(A):
    """La nappe à carreaux rouges : un seul motif de colonnes, un rang clair et un rang foncé en alternance ; dessinée la première, ses carreaux tombent juste."""
    e = VICHY / 128; N = 15; l = N * e; u0 = 2 * e
    def u(x, r): return (x + u0) + (252 / 128 if r % 2 else 0.0) - CALE + (l / 2)                                # `x` : de -l/2 à l/2, sur un nombre entier de carreaux
    for r in range(N): y = l / 2 - e * r; A.face([(-l / 2, y, TABLE), (l / 2, y, TABLE), (l / 2, y - e, TABLE), (-l / 2, y - e, TABLE)], 'vichy', (0, 0, 1), u=[u(-l / 2, r), u(l / 2, r), u(l / 2, r), u(-l / 2, r)])
    n, chute = 3, 5
    for (nx, ny) in ((0, 1), (-1, 0), (1, 0)):
        def pt(i, r):
            x = -l / 2 + l * i / n; f = r / chute; o = f * (0.05 if i in (0, n) else (0.012, 0.034)[i % 2]); g = f * 0.05 * (-1 if i == 0 else 1 if i == n else 0); z = TABLE - e * r * (1.02 if i not in (0, n) else 1.12); return (x + g, l / 2 + o, z) if ny else (nx * (l / 2 + o), (x + g) * -nx, z)
        for r in range(chute):
            for i in range(n): X = [-l / 2 + l * i / n, -l / 2 + l * (i + 1) / n]; q = r + 1; A.face([pt(i, r), pt(i + 1, r), pt(i + 1, r + 1), pt(i, r + 1)], 'vichy', (nx + (0.25 if i % 2 else -0.25) * ny, ny + (0.25 if i % 2 else -0.25) * nx, 0.15), u=[u(X[0], q), u(X[1], q), u(X[1], q), u(X[0], q)])
    pied(A)
def table_ronde(A):
    """Le guéridon de marbre clair cerclé de laiton : café, comptoir, table d'une personne."""
    A.tour(0, 0, TABLE - 0.03, [(0.29, 0), (0.305, 0.004), (0.305, 0.028)], 'laiton', 16); A.tour(0, 0, TABLE, [(0.305, -0.002), (0, 0)], 'c-porcelaine', 16); pied(A)
def table_bois(A):
    """La table de bois nu : plateau épais, dessous-de-plat de papier kraft à chaque place."""
    A.bloc(-0.36, 0.36, -0.36, 0.36, TABLE - 0.035, TABLE, 'bois', 'fgdh', 0.4); [A.plat(x - 0.14, x + 0.14, -0.2, 0.2, TABLE + 0.002, 'c-etiquette') for x in (-0.2, 0.2)]; pied(A)


def verre(A, s, d, z, h=0.165, vin=0.0, n=6):
    A.tour(s, d, z, [(0.031, 0.001), (0.004, 0.008), (0.004, h * 0.45)], 'c-verre', n); A.tour(s, d, z, [(0.004, h * 0.45), (0.034, h * 0.68)], 'c-vin' if vin else 'c-verre', n); A.tour(s, d, z, [(0.034, h * 0.68), (0.028, h)], 'c-verre', n)
    A.tour(s, d, z, [(0.028, h), (0.03, h * 0.72), (0, h * 0.7)][1:], 'c-vin' if vin else 'c-verre', n)
def gobelet(A, s, d, z, h=0.09): A.tour(s, d, z, [(0.026, 0), (0.034, h)], 'c-verre', 8); A.tour(s, d, z, [(0.031, h * 0.72), (0, h * 0.7)], 'c-verre', 8)
def assiette(A, s, d, z, r=0.128): A.tour(s, d, z, [(r, 0.018), (r * 0.93, 0.0155)], 'c-rouge', 14); A.tour(s, d, z, [(r * 0.93, 0.0155), (r * 0.7, 0.008), (0, 0.007)], 'c-porcelaine', 14)
def lame(A, s, d, z, l, a, dents=False):
    """Un couvert à plat, incliné de `a` : manche étroit, bout large."""
    c, q = math.cos(a), math.sin(a); f = lambda x, y: (s + x * c - y * q, d + x * q + y * c, z + 0.004); w = 0.011 if dents else 0.009
    A.face([f(-0.004, 0), f(0.004, 0), f(0.005, -l * 0.62), f(-0.005, -l * 0.62)], 'c-inox', (0, 0.3, 1)); A.face([f(-0.005, -l * 0.6), f(0.005, -l * 0.6), f(w, -l), f(-w if dents else 0, -l)], 'c-inox', (0, 0.3, 1))
def couvert(serviette, vin, eau, g):
    """Une place mise : le mangeur est à gauche (`s` négatif) et regarde à droite ; assiette, couteau, fourchette, serviette, verres. `g` décale le tout d'un rien."""
    def f(A):
        R = random.Random(g); r = lambda e: R.uniform(-e, e); x, y = r(0.012), r(0.012); assiette(A, x, y, 0.0)
        for o, dents in ((0.165, True), (-0.165, False)):                               # la fourchette à gauche du mangeur, donc vers le fond de la rue
            a = r(0.1); c, q = math.cos(a), math.sin(a); l = 0.2; p = lambda u, v: (x + u * c - v * q, y + o + u * q + v * c, 0.004)
            A.face([p(-0.1, -0.004), p(-0.1, 0.004), p(0.03, 0.005), p(0.03, -0.005)], 'c-inox', (0, 0.2, 1)); A.face([p(0.02, -0.005), p(0.02, 0.005), p(0.1, 0.012 if dents else 0.009), p(0.1, -0.012 if dents else 0.0)], 'c-inox', (0, 0.2, 1))
        m = 'c-rouge' if serviette == 'rouge' else 'nappe'; k = R.uniform(0.09, 0.12)
        if g % 2: B = [(x - 0.05, y - 0.055), (x + 0.05, y - 0.045), (x + 0.055, y + 0.05), (x - 0.045, y + 0.055)]; [A.face([(*B[i], 0.01), (*B[(i + 1) % 4], 0.01), (x + 0.01, y, 0.01 + k)], m, ((B[i][0] + B[(i + 1) % 4][0]) / 2 - x, (B[i][1] + B[(i + 1) % 4][1]) / 2 - y, 0.05), u=[0, 0.1, 0.05]) for i in range(4)]
        else: a = r(0.3); c, q = math.cos(a), math.sin(a); P = lambda u, v, h: (x + u * c - v * q, y + u * q + v * c, h); A.face([P(-0.08, -0.045, 0.026), P(0.08, -0.045, 0.026), P(0.08, 0.045, 0.026), P(-0.08, 0.045, 0.026)], m, (0, 0, 1)); A.face([P(-0.08, 0.045, 0.012), P(0.08, 0.045, 0.012), P(0.08, 0.045, 0.026), P(-0.08, 0.045, 0.026)], m, (0, 1, 0)); A.face([P(-0.08, -0.045, 0.027), P(0.02, -0.045, 0.029), P(-0.05, 0.045, 0.034), P(-0.08, 0.045, 0.034)], m, (0, 0.1, 1))
        verre(A, x + 0.15, y - 0.1 + r(0.015), 0, 0.17 + r(0.006), vin); eau and gobelet(A, x + 0.17, y + 0.005 + r(0.015), 0)
    return f


def bouteille(A, s, d, z, r, h, c, etiquette='c-etiquette', col='c-vin', n=9, demi=False):
    k = 0.62 * h; o = dict(n=n, demi=demi); A.tour(s, d, z, [(r, 0), (r, h * 0.14)], c, **o); A.tour(s, d, z, [(r * 1.02, h * 0.14), (r * 1.02, h * 0.42)], etiquette, **o); A.tour(s, d, z, [(r, h * 0.42), (r, k), (0.014, k + h * 0.15), (0.0135, h * 0.88)], c, **o); A.tour(s, d, z, [(0.0165, h * 0.85), (0.0155, h), (0, h * 1.003)], col, **o)
def bouteilles(graine, n):
    """Des bouteilles sur deux rangs serrés, chacune son verre, sa taille et son étiquette : aucune marque, un papier clair."""
    def f(A):
        R = random.Random(graine); x = 0.0; P = []
        for i in range(n): r = R.uniform(0.034, 0.043); x += r; P.append((x, 0.05 - 0.1 * (i % 2) + R.uniform(-0.012, 0.012), r, R.uniform(0.27, 0.34))); x += r * (0.55 if i % 2 == 0 else 0.95) + 0.004
        for i, (a, d, r, h) in enumerate(P): bouteille(A, a - x / 2, d, 0, r, h, ('c-vert', 'c-ambre', 'c-vert', 'c-verre', 'c-vin')[(i + graine) % 5], ('c-etiquette', 'c-porcelaine', 'c-mie', 'c-etiquette', 'c-rouge')[(2 * i + graine) % 5], ('c-vin', 'laiton', 'c-noir')[(i + graine) % 3], 8, True)
    return f
def verres(A):
    """Des ballons retournés au bord du comptoir, un peu de travers, sur un torchon."""
    R = random.Random(9); A.plat(-0.24, 0.24, -0.1, 0.12, 0.004, 'nappe');
    for i in range(6): x, y, h = -0.18 + 0.075 * i + R.uniform(-0.008, 0.008), 0.045 - 0.09 * (i % 2) + R.uniform(-0.008, 0.008), R.uniform(0.135, 0.15); A.tour(x, y, 0.004, [(0.029, 0), (0.034, h * 0.36), (0.004, h * 0.6), (0.004, h * 0.96)], 'c-verre', 6); A.tour(x, y, 0.004, [(0.004, h * 0.96), (0.031, h * 0.985), (0, h)], 'c-verre', 6)
def carafe(A): A.tour(0, 0, 0, [(0.045, 0), (0.05, 0.05), (0.036, 0.12)], 'c-vin', 9); A.tour(0, 0, 0, [(0.036, 0.12), (0.017, 0.17), (0.019, 0.21), (0.028, 0.235)], 'c-verre', 9)
def bouteille_table(A): bouteille(A, 0, 0, 0, 0.038, 0.31, 'c-vert')
def pain(A):
    """La corbeille et ses tranches de baguette, chacune sa taille et son sens."""
    R = random.Random(12); E.corbeille(A, 0, 0, 0, 0.09, 0.055, 'hetre', 9); A.tour(0, 0, 0.034, [(0.084, 0), (0, 0.002)], 'nappe', 9)
    for k in range(6):
        t, q = 2.4 * k, 0.045 if k else 0.0; x, y, a, r = q * math.cos(t), q * math.sin(t), R.uniform(0, 3.1), R.uniform(0.028, 0.035); c, s_ = math.cos(a), math.sin(a); e = R.uniform(0.25, 0.8); P = [(x + r * math.cos(u) * c * 1.35 - r * math.sin(u) * s_ * 0.6, y + r * math.cos(u) * s_ * 1.35 + r * math.sin(u) * c * 0.6, 0.06 + 0.012 * (k % 3) + r * e * math.sin(u)) for u in (2 * math.pi * j / 6 for j in range(6))]
        A.face([P[0], P[1], P[2], P[3]], 'c-mie', (0, 0.4, 1)); A.face([P[3], P[4], P[5], P[0]], 'c-mie', (0, 0.4, 1))
        for i in range(6): u, v = P[i], P[(i + 1) % 6]; A.face([u, v, (v[0], v[1], v[2] - 0.022), (u[0], u[1], u[2] - 0.022)], 'c-pain', ((u[0] + v[0]) / 2 - x, (u[1] + v[1]) / 2 - y, 0.1))
def bougie(A): A.tour(0, 0, 0, [(0.032, 0), (0.036, 0.07)], 'c-ambre', 8, k=1.5); A.tour(0, 0, 0, [(0.036, 0.07), (0, 0.062)], 'lumiere', 8, k=2.4)
def epices(A): [(A.tour(x, y, 0, [(0.016, 0), (0.018, 0.03), (0.014, 0.055)], c, 6), A.tour(x, y, 0, [(0.016, 0.055), (0.014, 0.07), (0, 0.075)], 'c-inox', 6)) for x, y, c in ((-0.022, 0, 'c-porcelaine'), (0.022, 0.008, 'c-noir'))]
def machine(A):
    """La machine à café du comptoir : caisson d'acier, bandeau de cuivre, deux groupes et leurs porte-filtres, grille, tasses qui chauffent dessus. Aucune marque."""
    A.bloc(-0.36, 0.36, -0.24, 0.12, 0.3, 0.47, 'c-inox', 'fgdh'); A.bloc(-0.34, 0.34, -0.24, -0.06, 0.05, 0.3, 'c-noir', 'f'); A.bloc(-0.36, 0.36, -0.24, 0.2, 0.0, 0.055, 'c-inox', 'fgdh'); [A.bloc(x, x + 0.03, -0.24, 0.02, 0.05, 0.3, 'c-inox', 'fgd') for x in (-0.36, 0.33)]
    A.moulure(-0.365, 0.365, [(0.12, 0.33), (0.135, 0.34), (0.135, 0.4), (0.12, 0.41)], 'c-cuivre')
    for x in (-0.17, 0.15): A.tour(x, 0.06, 0.22, [(0.034, 0.02), (0.042, 0.03), (0.042, 0.085)], 'c-inox', 8); A.fuseau((x, 0.09, 0.235), (x + 0.02, 0.24, 0.215), 0.014, 'c-noir', 5, 2, 1.0, 0.7); E.tasse(A, x, 0.08, 0.057, 0.03, 0.05, 'c-porcelaine', 'c-vin')
    tube(A, [(0.29, 0.13, 0.33), (0.3, 0.17, 0.26), (0.285, 0.18, 0.12)], 0.006, 'c-inox', 4); A.tour(-0.02, 0.0, 0.47, [(0.03, 0), (0.03, 0.001)], 'c-noir', 6)
    R = random.Random(5); [A.tour(-0.29 + 0.083 * i, -0.05 + 0.07 * (i % 2) + R.uniform(-0.01, 0.01), 0.47, [(0.022, 0), (0.033, 0.045 + R.uniform(0, 0.012)), (0.0, 0.02)], 'c-porcelaine', 7) for i in range(8)]
def tireuse(A):
    """La colonne à bière de laiton et ses deux becs, sans médaillon écrit."""
    A.tour(0, 0, 0, [(0.075, 0), (0.07, 0.02), (0.035, 0.04), (0.032, 0.26), (0.05, 0.3)], 'laiton', 10); tube(A, [(-0.2, 0, 0.31), (0.2, 0, 0.31)], 0.036, 'laiton', 8)
    for x in (-0.13, 0.13): tube(A, [(x, 0.03, 0.31), (x, 0.09, 0.305), (x, 0.1, 0.24)], 0.011, 'c-inox', 5); A.tour(x, 0.05, 0.335, [(0.01, 0), (0.02, 0.06), (0.014, 0.13), (0, 0.138)], 'c-noir', 6)
def applique(A):
    """Une applique de laiton à deux tulipes opalines, le dos au mur (`d` = 0 : le mur)."""
    A.tour(0, 0.012, -0.09, [(0.0, 0), (0.035, 0.03), (0.035, 0.13), (0.0, 0.17)], 'laiton', 6)
    for x in (-1, 1): tube(A, [(0.01 * x, 0.03, -0.02), (0.07 * x, 0.1, -0.07), (0.13 * x, 0.12, -0.03), (0.13 * x, 0.12, 0.02)], 0.007, 'laiton'); A.tour(0.13 * x, 0.12, 0.02, [(0.022, 0), (0.05, 0.03), (0.07, 0.11)], 'lumiere', 7, k=2.5); A.tour(0.13 * x, 0.12, 0.02, [(0.07, 0.11), (0, 0.06)], 'lumiere', 7, k=2.7)
def suspension(A):
    """Une cloche d'opaline au bout d'une tige de laiton ; posée à z = 1,95, la tige finit au plafond de 2,95."""
    A.tour(0, 0, 0.17, [(0.008, 0), (0.008, HAUT - 1.95 - 0.17)], 'laiton', 4); A.tour(0, 0, 0, [(0.03, 0.12), (0.03, 0.16), (0.008, 0.185)], 'laiton', 8); A.tour(0, 0, 0, [(0.165, 0), (0.17, 0.012), (0.14, 0.065), (0.07, 0.105), (0.03, 0.125)], 'lumiere', 12, k=2.15); A.tour(0, 0, 0.006, [(0, 0.02), (0.16, 0)], 'lumiere', 12, k=2.6)
def cadre(k):
    """Un petit tableau, le dos au mur : cadre de bois et de laiton, une nature morte peinte."""
    def f(A):
        w, h = 0.2, 0.25; A.moulure(-w, w, [(0, -h), (0.03, -h), (0.03, -h + 0.035), (0.012, -h + 0.045)], 'laiton'); A.moulure(-w, w, [(0.012, h - 0.045), (0.03, h - 0.035), (0.03, h), (0, h)], 'laiton')
        for g in (-1, 1): A.face([(g * w, 0.03, -h), (g * w, 0.03, h), (g * (w - 0.035), 0.03, h), (g * (w - 0.035), 0.03, -h)], 'laiton', (0, 1, 0)); A.face([(g * w, 0, -h), (g * w, 0, h), (g * w, 0.03, h), (g * w, 0.03, -h)], 'laiton', (g, 0, 0))
        A.face([(-w + 0.03, 0.012, -h + 0.04), (w - 0.03, 0.012, -h + 0.04), (w - 0.03, 0.012, h - 0.04), (-w + 0.03, 0.012, h - 0.04)], ('image-%d' % k, (0, 0, 1, 1)), (0, 1, 0))
    return f
def marmite(A):
    """Le pot-au-feu : un faitout de cuivre à deux anses, le bouillon, l'os, les carottes, le poireau et les navets qui dépassent. Pièce typée."""
    A.tour(0, 0, 0, [(0.15, 0), (0.165, 0.015), (0.165, 0.19), (0.172, 0.2), (0.155, 0.2)], 'c-cuivre', 14); A.tour(0, 0, 0.165, [(0.156, 0), (0, 0.004)], 'c-ambre', 12)
    for x in (-1, 1): tube(A, [(0.16 * x, 0.045, 0.14), (0.215 * x, 0.035, 0.155), (0.215 * x, -0.035, 0.155), (0.16 * x, -0.045, 0.14)], 0.009, 'laiton', 5)
    for p, q, r, m in (((-0.1, 0.03, 0.16), (0.0, 0.09, 0.225), 0.024, 'c-cuivre'), ((-0.02, -0.02, 0.165), (0.11, 0.03, 0.22), 0.022, 'c-cuivre'), ((0.02, 0.08, 0.17), (0.12, -0.05, 0.235), 0.016, 'c-herbe'), ((-0.12, -0.05, 0.17), (-0.02, -0.1, 0.24), 0.02, 'c-herbe'), ((-0.06, -0.02, 0.18), (0.02, -0.03, 0.215), 0.045, 'c-pain')): A.fuseau(p, q, r, m, 6, 3, 0.9, 0.5)
    for x, y in ((0.07, 0.085), (-0.085, 0.075)): A.tour(x, y, 0.155, [(0.03, 0), (0.036, 0.025), (0.018, 0.052), (0, 0.056)], 'c-porcelaine', 7)
def chevalet(A):
    """L'ardoise du midi sur son chevalet, à poser au sol ; une adresse peut coller sa propre feuille devant (`E.affiche`)."""
    for x in (-0.27, 0.27): A.bloc(x - 0.018, x + 0.018, -0.02, 0.012, 0.0, 1.16, 'bois', 'fgdh')
    A.face([(-0.29, 0.02, 0.36), (0.29, 0.02, 0.36), (0.29, 0.02, 1.06), (-0.29, 0.02, 1.06)], 'bois', (0, 1, 0)); A.face([(-0.26, 0.024, 0.39), (0.26, 0.024, 0.39), (0.26, 0.024, 1.03), (-0.26, 0.024, 1.03)], ('ardoise', (0, 0, 1, 1)), (0, 1, 0)); A.bloc(-0.3, 0.3, 0.0, 0.06, 0.33, 0.36, 'bois', 'fgdh')


PIECES = {
    'chaise': chaise, 'table-nappe': table_nappe, 'table-vichy': table_vichy, 'table-ronde': table_ronde, 'table-bois': table_bois,
    'couvert-1': couvert('rouge', 1.0, True, 1), 'couvert-2': couvert('rouge', 0.0, False, 2), 'couvert-3': couvert('blanc', 0.0, True, 3), 'couvert-4': couvert('blanc', 1.0, False, 4),
    'bouteille': bouteille_table, 'carafe': carafe, 'pain': pain, 'bougie': bougie, 'epices': epices,
    'bouteilles-1': bouteilles(1, 7), 'bouteilles-2': bouteilles(2, 5), 'verres': verres, 'machine-cafe': machine, 'tireuse': tireuse, 'marmite': marmite,
    'applique': applique, 'suspension': suspension, 'cadre-1': cadre(0), 'cadre-2': cadre(1), 'cadre-3': cadre(2), 'chevalet': chevalet}


def dresser(s, d, table, gauche=None, droite=None, milieu=(), chaises=(1, 1), jeu=0.0):
    """Une table et ce qui va avec, en poses de `poser` : les deux mangeurs se font face le long de la vitrine ; `milieu` : [(pièce, ds, dd)] ; `jeu` : de quoi la mettre un peu de travers (degrés)."""
    r = 0.19; G = [(table, s, d, SOL, 0)]; c, q = math.cos(math.radians(jeu)), math.sin(math.radians(jeu))
    if gauche: G.append((gauche, s - r * c, d + r * q, T, jeu))
    if droite: G.append((droite, s + r * c, d - r * q, T, 180 + jeu))
    G += [(p, s + a, d + b, T, 0) for p, a, b in milieu]
    for g, on in zip((-1, 1), chaises): on and G.append(('chaise', s + g * (0.52 + 0.05 * on), d + 0.02 * g, SOL, (90 if g < 0 else -90) + 14 * (on - 1) + jeu * 2))
    return G
def appliques(depart, l, sauf=()):
    """Une applique devant chaque halo du mur peint que la salle montre, `depart` comme dans `salle`."""
    lieux = [((k + 1) * MUR - a if k % 2 else k * MUR + a) - depart + 0.06 for k in range(4) for a in APPLIQUES]      # un rang sur deux du mur est peint en miroir
    return [('applique', s, -PROF + 0.005, SOL + 1.86) for s in lieux if 0.2 < s < l - 0.2 and not any(x0 < s < x1 for x0, x1 in sauf)]


# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'chaise': (0, 1)}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
MURALES = ('applique', 'cadre-1', 'cadre-2', 'cadre-3')  # la sonde : le dos au mur
MODELE = [
    *dresser(1.15, -0.6, 'table-vichy', 'couvert-1', 'couvert-2', (('carafe', 0.0, -0.12), ('pain', 0.0, 0.17))), *dresser(3.0, -0.6, 'table-nappe', 'couvert-3', 'couvert-4', (('bouteille', 0.0, -0.13), ('epices', 0.02, 0.06), ('bougie', -0.02, 0.2))),
    *dresser(4.85, -0.6, 'table-bois', 'couvert-2', 'couvert-3', (('bougie', 0.0, 0.05),)), ('table-ronde', 7.4, -0.6, SOL), ('epices', 7.4, -0.6, T), *dresser(1.5, -2.05, 'table-nappe', 'couvert-4', 'couvert-1', chaises=(0, 0)), *dresser(3.3, -2.05, 'table-vichy', chaises=(0, 0)),
    *[('suspension', s, -0.75, 1.95) for s in (1.15, 3.0, 4.85, 7.4)], *appliques(0.0, 5.0), ('cadre-1', 0.07, -1.2, 1.75, 90), ('cadre-2', 0.07, -2.0, 1.7, 90), ('cadre-3', L - 0.07, -1.0, 1.75, -90), ('chevalet', 6.35, -1.35, SOL),
    ('machine-cafe', 7.65, -1.95, C), ('bouteilles-1', 5.55, -1.95, C), ('bouteilles-2', 7.05, -2.0, C), ('verres', 6.05, -1.82, C), ('tireuse', 6.55, -1.9, C), ('marmite', 5.02, -1.92, C)]


# ---------------------------------------------------------------- l'adresse
def salle(A, banquettes=(), comptoir=None, ardoises=(), depart=0.0, prof=PROF, haut=HAUT, boiserie='bois', assise='moleskine'):
    """La salle à ses vraies cotes : carrelage à damier, lambris, plafond et corniche, mur du fond peint à l'échelle (8,28 m, lu depuis `depart`), banquettes
    [(s0, s1)] adossées au fond et comptoir (s0, s1) ; `boiserie` et `assise` changent la teinte des bois et de la banquette (T1048). À appeler avant toute autre pièce : son sol doit être la première matière du maillage."""
    if any(p for p, _ in A.de): raise SystemExit('%s : la salle se dessine avant tout le reste du dedans (son damier se cale sur la première matière)' % A.cle)
    s0, s1 = 0.06, A.L - 0.06; e = CARREAU / 128; bas = SOL + 1.12
    with A.dedans():
        A.part = 'sol'; n = math.ceil((prof - 0.07) / e); pas = 5 * e
        for r in range(n):
            y1 = -0.07 - e * r; y0 = max(-prof, y1 - e); s, k = s0, 0
            while s < s1 - 1e-6: f = min(s1, s + pas); x = (k * 5 + r) % 2 * e + e; A.face([(s, y1, SOL), (f, y1, SOL), (f, y0, SOL), (s, y0, SOL)], 'carreau', (0, 0, 1), u=[x - CALE, x + f - s - CALE, x + f - s - CALE, x - CALE]); s = f; k += 1
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-creme', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-creme', 1.5, dos=True); y = (haut - SOL) / (HAUT - SOL)
        if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
        for x, g in ((s0, 1), (s1, -1)):
            A.joue(x, -prof, -0.07, bas, haut, 'c-creme', g, 0.75); A.joue(x, -prof, -0.07, SOL, bas, boiserie, g, 1.0); a, b = x, x + g * 0.035
            A.face([(b, -prof, bas - 0.05), (b, -0.07, bas - 0.05), (b, -0.07, bas + 0.01), (b, -prof, bas + 0.01)], boiserie, (g, 0, 0)); A.plat(min(a, b), max(a, b), -prof, -0.07, bas + 0.01, boiserie)
        s = s0
        while s < s1 - 1e-6: k, v = divmod(depart + s - 0.06, MUR); k, v = (k + 1, 0.0) if MUR - v < 1e-9 else (k, v); l = min(MUR - v, s1 - s); x0, x1 = v / MUR, (v + l) / MUR; A.face([(s, -prof, SOL), (s + l, -prof, SOL), (s + l, -prof, haut), (s, -prof, haut)], ('fond', (1 - x0, 0, 1 - x1, y) if k % 2 else (x0, 0, x1, y)), (0, 1, 0)); s += l
        if boiserie != 'bois': A.bloc(s0, s1, -prof, -prof + 0.02, SOL, bas + 0.03, boiserie, 'fh', 1.0)      # devant le lambris peint du fond
        for a, b, z0, z1 in ardoises: A.bloc(a - 0.04, b + 0.04, -prof, -prof + 0.03, z0 - 0.04, z1 + 0.04, 'bois', 'fgdh'); A.face([(a, -prof + 0.034, z0), (b, -prof + 0.034, z0), (b, -prof + 0.034, z1), (a, -prof + 0.034, z1)], ('ardoise', (0, 0, 1, 1)), (0, 1, 0))
        for a, b in banquettes: banquette(A, a, b, prof, boiserie, assise)
        if comptoir: bar(A, *comptoir, boiserie)
def banquette(A, a, b, prof=PROF, bois='bois', assise='moleskine'):
    """La banquette de moleskine : dossier capitonné en côtes bombées, assise ronde, joues de bois et barre de laiton."""
    d, z = -prof, SOL + ASSISE; A.part = 'banquette'; n = max(1, round((b - a - 0.08) / 0.3)); w = (b - a - 0.08) / n; h = SOL + 0.98
    A.moulure(a, b, [(d + 0.5, SOL), (d + 0.5, z - 0.13)], bois, fin=1.2); A.moulure(a, b, [(d + 0.5, z - 0.13), (d + 0.56, z - 0.1), (d + 0.56, z - 0.03), (d + 0.52, z), (d + 0.12, z - 0.012)], assise, fin=0.9)
    for k in range(n):
        x, m, y = a + 0.04 + w * k, a + 0.04 + w * (k + 0.5), a + 0.04 + w * (k + 1)
        for p, q, g in ((x, m, -1), (m, y, 1)): r, t = (d + 0.09, d + 0.15) if g < 0 else (d + 0.15, d + 0.09); A.face([(p, r + 0.03, z - 0.012), (q, t + 0.03, z - 0.012), (q, t, h), (p, r, h)], assise, (0.45 * g, 1, 0.08), normales=[(0.8 * g * (r < t if g < 0 else 0), 1, 0.1), (0.8 * g * (g > 0), 1, 0.1), (0.8 * g * (g > 0), 1, 0.1), (0.8 * g * (g < 0), 1, 0.1)])
    A.bloc(a, b, d, d + 0.15, h, h + 0.035, bois, 'fh', 1.2); [A.bloc(x, x + 0.04, d, d + 0.55, SOL, z + 0.2, bois, 'fgdh') for x in (a, b - 0.04)]
    tube(A, [(a + 0.03, d + 0.1, h + 0.13), (b - 0.03, d + 0.1, h + 0.13)], 0.011, 'laiton', 5); [A.tour(a + 0.06 + (b - a - 0.12) * k / 2, d + 0.1, h + 0.03, [(0.018, 0), (0.008, 0.02), (0.008, 0.1)], 'laiton', 5) for k in range(3)]
def bar(A, a, b, bois='bois'):
    """Le comptoir : panneaux de bois, dessus de zinc à boudin, barre de laiton au pied."""
    n = max(1, round((b - a - 0.08) / 0.62)); w = (b - a - 0.08) / n; A.part = 'comptoir'; A.bloc(a, b, -2.2, -1.6, SOL, C - 0.05, bois, 'fgd', 0.7)
    for k in range(n): E.panneau(A, a + 0.05 + w * k, a + 0.05 + w * (k + 1) - 0.03, 0.3, C - 0.13, -1.58, bois, 0.022, 0.06)
    A.moulure(a - 0.04, b + 0.04, [(-1.6, C - 0.075), (-1.55, C - 0.07), (-1.53, C - 0.05), (-1.53, C - 0.018), (-1.55, C)], 'c-zinc', fin=0.7); A.plat(a - 0.04, b + 0.04, -2.2, -1.55, C, 'c-zinc', True, 0.6); [A.joue(x, -2.2, -1.53, C - 0.07, C, 'c-zinc', g) for x, g in ((a - 0.04, -1), (b + 0.04, 1))]
    tube(A, [(a + 0.02, -1.46, 0.27), (b - 0.02, -1.46, 0.27)], 0.017, 'laiton', 5)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(banquettes=((0.15, 4.75),), comptoir=(5.0, 8.25))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.55), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.55, 'bois', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.62, 2.69, 'bois', 'fab')
        for a, b in ((0.0, 0.2), (2.05, 2.12), (3.85, 3.92), (5.5, 5.64), (6.86, 7.0), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.69, 'bois', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'bois', 'fbh'); A.face([(0, 0.15, 3.4), (L, 0.15, 3.4), (L, 1.2, 3.18), (0, 1.2, 3.18)], 'bois', (0, 0, 1)); A.pan(0, L, 2.76, 3.18, 1.2, 'bois')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    'etroite': dict(largeur=4.5, porte=(3.2, 4.3), salle=dict(banquettes=((0.15, 2.9),)), pieces=[
        *dresser(0.92, -0.6, 'table-vichy', 'couvert-1', 'couvert-2', (('carafe', 0.0, -0.2),)), *dresser(2.4, -0.6, 'table-bois', None, 'couvert-3', (('bougie', -0.09, 0.05),), chaises=(0, 1)),
        *dresser(1.6, -1.98, 'table-nappe', 'couvert-4', 'couvert-1', chaises=(0, 0)), ('suspension', 0.92, -0.75, 1.95), ('suspension', 2.4, -0.75, 1.95),
        *appliques(0.0, 3.0), ('cadre-1', 0.07, -1.2, 1.75, 90), ('cadre-3', 4.43, -1.0, 1.75, -90)]),
    'large': dict(largeur=11.0, porte=(0.45, 1.75), salle=dict(banquettes=((2.0, 5.2),), comptoir=(6.8, 10.6)),
        lampes=[*LAMPES, (9.3, -0.75, 2.0, 0.85), (10.2, -1.95, 2.3, 0.75), (9.6, -2.75, 1.95, 0.5)], pieces=[
        *dresser(3.0, -0.6, 'table-nappe', 'couvert-1', None, (('bouteille', 0.08, -0.17),), chaises=(1, 0)), ('table-ronde', 5.9, -0.6, SOL), ('epices', 5.9, -0.6, T),
        *[('suspension', s, -0.75, 1.95) for s in (3.0, 5.9, 9.4)], *appliques(0.0, 4.0), ('cadre-1', 10.93, -1.0, 1.75, -90), ('chevalet', 8.3, -1.35, SOL),
        ('machine-cafe', 9.9, -1.95, C), ('bouteilles-1', 7.4, -1.95, C), ('verres', 8.0, -1.82, C), ('tireuse', 8.7, -1.9, C)]),
}
