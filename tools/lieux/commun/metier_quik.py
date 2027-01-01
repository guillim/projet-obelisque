"""T1391 (docs/lieux/devantures-hd.md, « Les chaînes de restauration rapide ») : la chaîne « Quik » (nom du jeu), ses réglages et ses pièces sur `chaine_rapide.py`.

La friterie : carrelage blanc, rouge franc, anthracite, un peu de noyer. Ni emblème, ni mascotte, ni slogan, ni nom de produit réel : des plats, en français.
Pas de cornet rouge à frites jaunes en grand (celui d'une autre enseigne) : les nôtres sont rayés, sur fond blanc ou rouge."""
import math, random

import numpy as np

import chaine_rapide as CH
import metier_rapide as RA
from etalages_pres import teinte
from metier_cafe import tube
from metier_rapide import _carreaux

ROUGE, BLANC, GRIS, NOYER = (192, 30, 34), (250, 246, 238), (62, 66, 72), (150, 98, 62)
OR, OR2 = (240, 190, 98), (222, 158, 70)
RAIES = 0.184                                                                      # un carreau du salon : deux lames de la base, pour que le mur s'allonge sans couture


# ---------------------------------------------------------------- les plats de la maison : (d, x, y, r)
def raye(d, x, y, r):
    """Le cornet de friterie : papier blanc à raies rouges, frites de toutes longueurs."""
    R = random.Random(9)
    for k in range(13): a = -0.6 + 0.1 * k; h = R.uniform(0.5, 1.0); t = R.uniform(-0.05, 0.05); d.polygon([(x + (a - 0.06) * r, y), (x + (a + 0.06) * r, y), (x + (a * 1.2 + t + 0.06) * r, y - h * r), (x + (a * 1.2 + t - 0.06) * r, y - h * r)], fill=OR if k % 2 else OR2)
    b = lambda u, v: (x + u * (0.72 - 0.4 * v) * r, y + (-0.2 + 1.1 * v) * r)
    for k in range(7): u, w = -1 + 2 * k / 7, -1 + 2 * (k + 1) / 7; d.polygon([b(u, 0), b(w, 0), b(w, 1), b(u, 1)], fill=BLANC if k % 2 else ROUGE)
def sauces(d, x, y, r):
    """Trois pots de sauce."""
    for q, v, c in ((-0.58, -0.1, (196, 44, 36)), (0.58, -0.1, (226, 168, 58)), (0.0, 0.3, (246, 236, 206))):
        X, Y = x + q * r, y + v * r; d.polygon([(X - 0.46 * r, Y - 0.05 * r), (X + 0.46 * r, Y - 0.05 * r), (X + 0.34 * r, Y + 0.5 * r), (X - 0.34 * r, Y + 0.5 * r)], fill=(228, 224, 216)); d.ellipse([X - 0.48 * r, Y - 0.24 * r, X + 0.48 * r, Y + 0.16 * r], fill=BLANC); d.ellipse([X - 0.38 * r, Y - 0.17 * r, X + 0.38 * r, Y + 0.1 * r], fill=c)
def gaufre(d, x, y, r):
    """Une gaufre, son sucre, son chocolat."""
    d.rounded_rectangle([x - 0.95 * r, y - 0.6 * r, x + 0.95 * r, y + 0.75 * r], radius=int(0.16 * r) + 1, fill=(214, 150, 78))
    for i in range(5):
        for j in range(3): X, Y = x + (-0.68 + 0.34 * i) * r, y + (-0.34 + 0.4 * j) * r; d.rectangle([X - 0.12 * r, Y - 0.13 * r, X + 0.12 * r, Y + 0.13 * r], fill=(92, 54, 36) if (i + 2 * j) % 4 else (246, 238, 224))
def saucisse(d, x, y, r):
    """La fricadelle dans sa barquette, sa sauce en zigzag."""
    d.polygon([(x - 1.05 * r, y + 0.12 * r), (x + 1.05 * r, y + 0.12 * r), (x + 0.82 * r, y + 0.75 * r), (x - 0.82 * r, y + 0.75 * r)], fill=BLANC)
    for v, c in ((-0.32, (150, 82, 44)), (0.02, (172, 98, 52))): d.rounded_rectangle([x - 0.98 * r, y + (v - 0.17) * r, x + 0.98 * r, y + (v + 0.2) * r], radius=int(0.18 * r) + 1, fill=c)
    d.line([(x + (-0.85 + 0.17 * k) * r, y + (-0.36 if k % 2 else -0.02) * r) for k in range(11)], fill=(244, 206, 112), width=max(2, int(0.09 * r)))


# ---------------------------------------------------------------- les deux pans peints du mur du fond
def friterie(p, a, l, R, t):
    """La cuisine : carrelage blanc, grande hotte anthracite, paniers à frites pendus à leur barre, étagère de barquettes et de gobelets."""
    H = p.H; _carreaux(p, a, a + l, 0, H, 0.2, 0.1, (240, 240, 236), R, (176, 178, 176)); z, X, Y = p._zone(a, a + l, 1.0, 2.0); p.c[z] *= (0.9 + 0.35 * np.exp(-((Y - 1.72) / 0.35) ** 2))[..., None]
    p.boite(a, a + l, 1.02, 1.1, 0.014, ROUGE); p.boite(a, a + l, 1.9, H, 0.16, GRIS); p.boite(a, a + l, 1.84, 1.9, 0.19, (206, 209, 211)); p.boite(a, a + l, 1.96, 1.985, 0.165, ROUGE)
    [p.boite(a + 0.12 + 0.69 * k, a + 0.56 + 0.69 * k, 1.842, 1.866, 0.2, (255, 240, 206), 1.8) for k in range(4)]
    p.boite(a + 0.05, a + l - 0.05, 1.69, 1.705, 0.05, (150, 154, 158)); x = a + 0.13
    while x < a + l - 0.2:                                                           # paniers et ustensiles, pas deux pareils de suite
        if R.random() < 0.58:
            w, h = R.uniform(0.15, 0.18), R.uniform(0.13, 0.16); p.boite(x + w / 2 - 0.012, x + w / 2 + 0.012, 1.55, 1.7, 0.05, GRIS); p.boite(x, x + w, 1.55 - h, 1.55, 0.06, (120, 125, 130))
            [p.boite(x + 0.014 + (w - 0.02) * i / 6, x + 0.03 + (w - 0.02) * i / 6, 1.56 - h, 1.535, 0.064, (212, 214, 214)) for i in range(6)]; x += w + R.uniform(0.05, 0.1)
        else:
            h = R.uniform(0.16, 0.24); p.boite(x, x + 0.016, 1.7 - h, 1.7, 0.05, (188, 192, 194)); R.random() < 0.5 and p.boite(x - 0.035, x + 0.05, 1.7 - h - 0.08, 1.7 - h, 0.055, (176, 181, 184)) or p.boule(x + 0.008, 1.68 - h, 0.045, 0.04, 0.05, (200, 204, 206)); x += R.uniform(0.11, 0.16)
    p.boite(a, a + l, 1.2, 1.225, 0.12, (206, 210, 212)); x = a + 0.05
    while x < a + l - 0.16:                                                          # l'étagère : barquettes et boîtes empilées, gobelets, bidons de sauce
        w, q = R.uniform(0.1, 0.15), R.random(); c = teinte(R, R.choice((ROUGE, BLANC, BLANC, (206, 166, 116), GRIS)), 0.05)
        if q < 0.6: n = R.choice((1, 2, 2, 3)); [p.boite(x + (o := R.uniform(-0.006, 0.006)), x + w + o, 1.225 + 0.056 * i, 1.276 + 0.056 * i, 0.1, c) for i in range(n)]
        else: p.tour(x + 0.04, 1.225, [(0, 0.03), (R.uniform(0.11, 0.18), 0.042)], 0.05, c); w = 0.08
        x += w + R.uniform(0.012, 0.05)


def cornet_mural(p, a, l, R, t):
    """Le salon : carrelage blanc jusqu'en haut, frise à damier, et au milieu un disque rouge où tient un grand cornet rayé, en aplats, un pot de sauce de chaque côté."""
    H = p.H; n = round(l / RAIES); w = l / n; p.boite(a, a + l, 0, H, 0.004, (178, 180, 178)); y, j = 0.0, 0
    while y < H - 0.01:
        c = teinte(R, (243, 243, 239), 0.03); d = w / 2 * (j % 2)
        for k in range(-1, n + 1): u, v = max(a, a + w * k + d + 0.004), min(a + l, a + w * (k + 1) + d - 0.004); v - u > 0.005 and p.boite(u, v, y + 0.004, min(H, y + 0.092 - 0.004), 0.012, c)
        y += 0.092; j += 1
    for j in range(2):
        for k in range(2 * n): p.boite(a + w / 2 * k, a + w / 2 * (k + 1), 1.196 + 0.092 * j, 1.288 + 0.092 * j, 0.016, ROUGE if (j + k) % 2 else GRIS if j else BLANC)
    p.boite(a, a + l, H - 0.16, H, 0.016, ROUGE); m, c, r = a + l / 2, 1.98, 0.56
    def forme(x0, x1, y0, y1, f, coul, e): z, X, Y = p._zone(x0, x1, y0, y1); p._poser(z, f(X, Y), np.full(X.shape, e), coul)
    forme(m - r, m + r, c - r, c + r, lambda X, Y: (X - m) ** 2 + (Y - c) ** 2 < r * r, ROUGE, 0.018)
    for k in range(11):                                                              # les frites, en éventail, deux rangs
        u = -0.235 + 0.047 * k; h = R.uniform(0.24, 0.43) * (1 - 0.35 * abs(k - 5) / 5); s = u * 0.35 + R.uniform(-0.03, 0.03)
        forme(m - 0.5, m + 0.5, c - 0.02, c + h, lambda X, Y: abs(X - m - u - s * (Y - c) / h) < 0.021, OR if k % 2 else OR2, 0.022 + 0.003 * (k % 2))
    for k in range(7):                                                               # le cornet rayé
        u, v = -1 + 2 * k / 7, -1 + 2 * (k + 1) / 7
        def q(X, Y): L_ = 0.27 - 0.15 * (c + 0.04 - Y) / 0.44; return (X - m >= u * L_) & (X - m < v * L_)
        forme(m - 0.3, m + 0.3, c - 0.4, c + 0.04, q, GRIS if k % 2 else BLANC, 0.03)
    for g, coul in ((-1, (196, 44, 36)), (1, (228, 172, 62))):                       # les pots de sauce
        x = m + g * 0.9; y = 1.62; forme(x - 0.2, x + 0.2, y, y + 0.24, lambda X, Y: abs(X - x) < 0.12 + 0.2 * (Y - y), GRIS, 0.02); forme(x - 0.2, x + 0.2, y + 0.16, y + 0.32, lambda X, Y: ((X - x) / 0.185) ** 2 + ((Y - y - 0.24) / 0.055) ** 2 < 1, BLANC, 0.022); forme(x - 0.2, x + 0.2, y + 0.16, y + 0.32, lambda X, Y: ((X - x) / 0.15) ** 2 + ((Y - y - 0.24) / 0.036) ** 2 < 1, coul, 0.024)
        for i in range(2): s = x - 0.05 + 0.08 * i; forme(s - 0.2, s + 0.2, y + 0.24, y + 0.6 - 0.08 * i, lambda X, Y: abs(X - s - g * -0.25 * (Y - y - 0.24)) < 0.024, OR if i else OR2, 0.026)


# ---------------------------------------------------------------- les pièces de la maison
def coque(m):
    """La chaise à coque moulée, d'une pièce, sur quatre pieds de noyer écartés. Le dossier est vers le fond."""
    def f(A):
        P = [(0.215, 0.425, 0.19), (0.185, 0.455, 0.205), (-0.1, 0.435, 0.215), (-0.17, 0.5, 0.215), (-0.215, 0.7, 0.2), (-0.245, 0.83, 0.155)]; C = ((-1, 0.035), (-0.55, 0.0), (0.55, 0.0), (1, 0.035)); G = []
        for i, (d, z, w) in enumerate(P):
            a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; n = np.array([b[1] - a[1], a[0] - b[0]]); n /= np.linalg.norm(n); G.append([(np.array([s * w, d + n[0] * e, z + n[1] * e]), np.array([0, *n])) for s, e in C])
        for i, (p, q) in enumerate(zip(G, G[1:])):                                  # le dessous de l'assise ne se voit jamais
            for (a, n0), (b, _), (c, n1), (d, _) in zip(p, p[1:], q[1:], q): n = n0 + n1; A.face([a, b, c, d], m, n); i == 1 or A.face([x - 0.012 * n / 2 for x in (b, a, d, c)], m, -n)
        for x in (-1, 1): [tube(A, [(0.1 * x, y, 0.435), (0.19 * x, v, 0)], 0.014, 'chene', 3) for y, v in ((0.11, 0.19), (-0.07, -0.2))]
    return f
def box(A):
    """Une place de banquette rouge à haut dossier : socle anthracite, assise épaisse, dossier à bourrelets debout, appui-tête blanc. Le dos contre le mur (à poser à 30 cm)."""
    w = CH.MODULE / 2; A.bloc(-w, w, -0.27, 0.2, 0, 0.3, 'c-noir', 'fgd'); A.moulure(-w, w, [(0.2, 0.3), (0.25, 0.32), (0.265, 0.4), (0.235, 0.455), (-0.1, 0.44)], 'skai')
    D = [(-0.1, 0.43), (-0.075, 0.52), (-0.115, 0.93)]; T = [(-0.115, 0.93), (-0.085, 0.95), (-0.095, 1.09), (-0.14, 1.13), (-0.27, 1.13)]; A.moulure(-w, w, D, 'skai'); A.moulure(-w, w, T, 'c-papier')
    for g in (-1, 1): A.face([(g * w, -0.27, 0.3), (g * w, 0.25, 0.32), (g * w, 0.235, 0.455), (g * w, -0.27, 0.44)], 'skai', (g, 0, 0)); A.face([(g * w, -0.27, 0.44), (g * w, -0.085, 0.44), (g * w, -0.115, 0.93), (g * w, -0.27, 0.93)], 'skai', (g, 0, 0)); A.face([(g * w, -0.27, 0.93), (g * w, -0.1, 0.93), (g * w, -0.1, 1.1), (g * w, -0.27, 1.13)], 'c-papier', (g, 0, 0))
def globe(A):
    """Le globe de verre opale, allumé, sous un col anthracite (à poser à z = 2,2)."""
    r = 0.125; A.tour(0, 0, r, [(r * math.sin(x), -r * math.cos(x)) for x in np.linspace(0, math.pi * 0.86, 6)], 'lumiere', 10, k=1.75)
    A.tour(0, 0, 2 * r - 0.022, [(0.056, 0), (0.008, 0.06)], 'c-noir', 6); A.tour(0, 0, 2 * r + 0.05, [(0.006, 0), (0.006, CH.HAUT - 2.2 - 2 * r - 0.05)], 'c-noir', 3)

def flacons(A):
    """Trois flacons de sauce souples dans leur panier de fil : rouge, crème, moutarde."""
    for x, y, m, h in ((-0.075, 0.006, 'c-rouge', 0.145), (0.0, -0.004, 'c-creme', 0.15), (0.075, 0.003, 'c-jaune', 0.143)): A.tour(x, y, 0.004, [(0.03, 0), (0.031, h * 0.8), (0.018, h)], m, 7); A.tour(x, y, h + 0.004, [(0.016, 0), (0.003, 0.06)], m, 5)
    A.bloc(-0.12, 0.12, -0.04, 0.04, 0, 0.004, 'c-noir', 'h'); [A.bloc(-0.12, 0.12, y - 0.003, y + 0.003, 0.05, 0.058, 'c-noir', 'fh') for y in (-0.04, 0.04)]; [A.bloc(x - 0.003, x + 0.003, -0.04, 0.04, 0.05, 0.058, 'c-noir', 'gdh') for x in (-0.12, 0.12)]

def pivot(A):
    """Le tabouret fixe : coussin rond rouge sur une colonne d'acier, large pied."""
    A.tour(0, 0, 0.66, [(0.145, 0), (0.168, 0.03), (0.155, 0.07), (0, 0.078)], 'c-rouge', 9); A.tour(0, 0, 0.02, [(0.026, 0), (0.026, 0.64)], 'inox', 5); A.tour(0, 0, 0, [(0.17, 0.0), (0.026, 0.03)], 'c-noir', 8)
def tablette(A):
    """La tablette de vitrine où l'on mange debout : plateau de noyer, deux pieds d'acier plats, leur semelle."""
    z = RA.BARRE; A.bloc(-0.7, 0.7, -0.16, 0.16, z - 0.045, z, 'chene', 'fagdh', 0.6)
    for x in (-0.5, 0.5): A.bloc(x - 0.03, x + 0.03, -0.025, 0.025, 0.012, z - 0.045, 'c-noir', 'fagd'); A.bloc(x - 0.04, x + 0.04, -0.15, 0.15, 0, 0.012, 'c-noir', 'fgdh')


P = CH.PLATS; VERRE = P['gobelet'](ROUGE)
REGLAGES = dict(
    nom='quik',
    matieres={'chene': (NOYER, 'bois', 0.16, 0.55, 0.0, 4), 'tuile': ((240, 240, 236), 'peint', 0.04, 0.22, 0.0, 6), 'carreau': ((206, 210, 214), 'pierre', 0.05, 0.4, 0.0, 7), 'skai': ((196, 30, 36), 'peint', 0.06, 0.4, 0.0, 8)},
    couleurs={'c-fond': ROUGE, 'c-accent': BLANC, 'c-rouge': (200, 36, 38), 'c-noir': (50, 53, 58), 'c-turquoise': (214, 226, 230)},
    cuisine=(friterie, {}), salon=(cornet_mural, {}),
    menus=[(GRIS, BLANC, 'BURGERS', [(P['burger'], 'CLASSIQUE'), (P['double'], 'DOUBLE'), (P['croustillants'], 'POULET')]),
           (ROUGE, BLANC, 'FRITERIE', [(raye, 'FRITES'), (saucisse, 'FRICADELLE'), (sauces, 'SAUCES')]),
           (NOYER, BLANC, 'DOUCEURS', [(gaufre, 'GAUFRE'), (P['glace'], 'GLACE'), (P['muffin'], 'MUFFIN')]),
           (GRIS, BLANC, 'BOISSONS', [(VERRE, 'COLA'), (P['gobelet']((222, 140, 50)), 'ORANGE'), (P['tasse'], 'CAFÉ')])],
    borne=(GRIS, (236, 184, 104), 'BONJOUR', [raye, P['burger'], sauces, P['double'], VERRE, gaufre, saucisse]),
    affiche=(BLANC, ROUGE, raye, 'FRITES'), panneaux=(GRIS, BLANC),
    bas='mural', comptoir='mural', paroi='mural', caisson='c-noir', bord=CH.LAME, chaises=('chaise-blanche', 'chaise-grise'), tabouret='tabouret-rouge', lampe='globe', tablette='flacons',
    couleurs_chaises={'chaise-blanche': 'c-papier', 'chaise-grise': 'c-gris'}, couleurs_tabourets={'tabouret-rouge': 'c-rouge'},
    pieces={'chaise-blanche': CH.face_a(coque('c-papier'), 180), 'chaise-grise': CH.face_a(coque('c-gris'), 180), 'banquette': box, 'globe': globe, 'flacons': flacons, 'tabouret-rouge': pivot, 'tablette': tablette})
CH.installer(globals(), REGLAGES)
