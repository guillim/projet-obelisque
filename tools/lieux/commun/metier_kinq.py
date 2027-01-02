"""T1392 (docs/lieux/devantures-hd.md, « Les chaînes de restauration rapide ») : la chaîne « Burger Kinq » (nom du jeu), ses réglages sur `chaine_rapide.py`.

Un grill à l'américaine : brique apparente, bois foncé, métal noir, cuir cognac, orange et crème. Ni emblème, ni couronne, ni mascotte, ni slogan, ni nom de
produit réel : des plats, en français. Jamais un nom pris entre deux pains (ce serait l'emblème de l'enseigne vue) : au mur, des flammes et deux ustensiles."""
import math, random

import numpy as np

import chaine_rapide as CH
from chaine_rapide import HAUT, LM, MUR, PAN
from devanture_pres import lin
from etalages_pres import SOL, teinte

P = CH.PLATS
NOIR, CREME, ORANGE, ROUILLE, BOIS = (40, 31, 27), (250, 234, 204), (232, 122, 36), (164, 62, 32), (112, 68, 42)
BRIQUE, RANG, BORD = PAN / 12, (HAUT - SOL) / 34, PAN / 6                             # 23 cm sur 8,4 cm, joints compris ; deux briques se répètent sur les murs longs
TONS = ((158, 76, 50), (172, 86, 56), (146, 68, 46), (184, 100, 66), (134, 62, 44), (164, 80, 56), (120, 62, 50), (178, 92, 58))
FEU = ((196, 62, 22), (236, 118, 28), (250, 178, 62), (255, 226, 150))                # une flamme, du bord au cœur


# ---------------------------------------------------------------- les deux pans peints du mur du fond
def briques(p, a, l, R, y0=0.0, y1=None):
    """Un mur de brique à joints croisés : chaque brique a sa teinte et son épaisseur, quelques-unes sont brûlées."""
    y1 = y1 or p.H; p.boite(a, a + l, y0, y1, 0.0, (150, 128, 108))
    for j in range(int(y0 / RANG), math.ceil(y1 / RANG - 1e-6)):
        d = 0.5 * (j % 2); deb = teinte(R, R.choice(TONS), 0.08)
        for k in range(round(l / BRIQUE) + (j % 2)):
            c = deb if j % 2 and k in (0, round(l / BRIQUE)) else teinte(R, R.choice(TONS), 0.08); x = a + (k - d) * BRIQUE                     # la brique coupée au bord retrouve sa moitié
            p.boite(max(a, x + 0.006), min(a + l, x + BRIQUE - 0.006), max(y0, j * RANG + 0.006), min(y1, (j + 1) * RANG - 0.006), R.uniform(0.008, 0.013), c)
def flamme(p, x, y, h, l, e, g=1.0, a=0.0, pas=0, pose=None):
    """Une flamme en quatre tons, la pointe penchée de `a`."""
    for k, c in enumerate(FEU[pas:]):
        f = 1 - 0.25 * k; z, X, Y = p._zone(x - l * 1.6, x + l * 1.6, y, y + h * f)
        if X is None: continue
        t = (Y - y) / (h * f); m = np.abs(X - x - a * t * t - 0.18 * l * np.sin(t * 5 + x * 9)) < l * f * np.sqrt(np.clip(t * 5, 0, 1)) * np.clip(1 - t, 0, 1) ** 0.75
        if pose: pose(z, m, c)
        else: p._poser(z, m, np.full(X.shape, e + 0.001 * k), c, g)
def grill(p, a, l, R, t):
    """La cuisine : brique, grand passe d'acier noir ; dedans, le grill allumé sous sa hotte à filet de cuivre, puis la rampe des commandes prêtes."""
    briques(p, a, l, R); x0, x1, y0, y1 = a + 0.2, a + l - 0.2, 1.08, 2.0; m = x0 + 1.34; z, X, Y = p._zone(x0, x1, y0, y1); p.e[z] = 0
    p.c[z] = lin((92, 74, 62)) * (0.75 + 0.9 * np.exp(-((X - x0 - 0.68) / 0.6) ** 2 - ((Y - 1.3) / 0.4) ** 2))[..., None] * np.array((1.12, 0.96, 0.8))
    for x in np.arange(x0 + 0.1, x1, 0.16): p.boite(x, x + 0.006, y0, y1, 0.001, (58, 48, 42))                                                # les tôles du fond
    # le grill : bâti noir, flammes, barreaux, steaks marqués
    p.boite(x0 + 0.05, m - 0.05, y0, 1.19, 0.05, (52, 48, 46)); [p.boule(x0 + 0.17 + 0.25 * k, 1.135, 0.02, 0.02, 0.055, (198, 196, 190)) for k in range(5)]
    for k in range(17): flamme(p, x0 + 0.11 + 0.07 * k, 1.18, R.uniform(0.15, 0.31), 0.05, 0.052 + 0.0004 * k, 1.75, R.uniform(-0.03, 0.03))
    p.boite(x0 + 0.05, m - 0.05, 1.295, 1.315, 0.07, (36, 32, 30))
    for k in range(5): x = x0 + 0.19 + 0.235 * k + R.uniform(-0.01, 0.01); p.boite(x - 0.085, x + 0.085, 1.315, 1.385, 0.075, teinte(R, (128, 70, 42), 0.1)); [p.boite(x + q - 0.006, x + q + 0.006, 1.315, 1.385, 0.078, (52, 28, 20)) for q in (-0.05, 0.0, 0.05)]
    z, X, Y = p._zone(x0, m, 1.66, y1); q = np.abs(X - (x0 + m) / 2); p._poser(z, q < 0.5 + 0.17 * (y1 - Y) / (y1 - 1.66), np.full(X.shape, 0.09), (64, 60, 58)); p.boite(x0 + 0.02, m - 0.02, 1.64, 1.685, 0.11, (206, 122, 66))
    # la rampe chaude, à droite : boîtes crème, orange et kraft
    for y, e in ((1.14, 0.06), (1.44, 0.05)):
        p.boite(m, x1, y - 0.02, y + 0.012, e + 0.05, (196, 192, 186)); x = m + 0.05
        while x < x1 - 0.16:
            w = R.uniform(0.11, 0.15); c = R.choice(((246, 232, 204), t['boite'], t['accent'], (206, 162, 112))); p.boite(x, x + w, y + 0.012, y + 0.075, e + 0.02, teinte(R, c, 0.05)); p.boite(x + 0.005, x + w - 0.005, y + 0.08, y + 0.118, e + 0.015, teinte(R, c, 0.05)); x += w + R.uniform(0.02, 0.07)
    [p.boite(m + 0.06 + 0.3 * k, m + 0.3 + 0.3 * k, 1.735, 1.755, 0.07, (255, 226, 170), 1.8) for k in range(3)]; p.boite(m, x1, 1.755, 1.8, 0.07, (60, 56, 54))
    [p.boite(x, x + 0.05, y0 - 0.03, y1 + 0.05, 0.06, NOIR) for x in (x0 - 0.05, m - 0.025, x1)]; p.boite(x0 - 0.05, x1 + 0.05, y1, y1 + 0.05, 0.065, NOIR); p.boite(x0 - 0.05, x1 + 0.05, y0 - 0.03, y0 + 0.01, 0.1, (176, 172, 166))
def foyer(p, a, l, R, t):
    """Le salon : lambris de bois foncé, puis la brique, où l'on a peint un foyer, des flammes sous une grille, une spatule et une fourchette croisées."""
    briques(p, a, l, R); n = 24; w = l / n
    for k in range(n): p.boite(a + w * k + 0.005, a + w * (k + 1) - 0.004, 0, 1.17, 0.03, teinte(R, BOIS, 0.1))
    p.boite(a, a + l, 1.17, 1.215, 0.05, tuple(v * 0.8 for v in BOIS)); m, c, r = a + l / 2, 2.03, 0.76; relief = p.c.sum(-1)
    def peint(z, q, c, f=0.9): v = np.clip(relief[z] / 0.33, 0.45, 1.25); p.c[z] = np.where(q[..., None], lin(c) * (1 - f + f * (0.72 + 0.28 * v))[..., None], p.c[z])      # de la peinture sur la brique : les joints restent
    z, X, Y = p._zone(m - 0.9, m + 0.9, 1.215, p.H); D = np.hypot(X - m, Y - c); peint(z, D < r, CREME); peint(z, D < r - 0.035, NOIR)
    dans = lambda z, q, k: peint(z, q & (np.hypot(p.X[z[1]][None] - m, p.Y[z[0]][:, None] - c) < r - 0.035), k)
    def barre(x0, y0, x1, y1, e0, e1, k):
        L = math.hypot(x1 - x0, y1 - y0); u, v = (x1 - x0) / L, (y1 - y0) / L; z, X, Y = p._zone(min(x0, x1) - e1, max(x0, x1) + e1, min(y0, y1) - e1, max(y0, y1) + e1); s = (X - x0) * u + (Y - y0) * v; dans(z, (s >= 0) & (s <= L) & (np.abs((Y - y0) * u - (X - x0) * v) < e0 + (e1 - e0) * s / L), k)
    for g in (-1, 1):                                                                 # les manches, croisés derrière le feu
        barre(m + 0.36 * g, 1.62, m - 0.29 * g, 2.4, 0.022, 0.022, CREME)
    barre(m - 0.245, 2.345, m - 0.4, 2.53, 0.062, 0.1, CREME); [barre(m - 0.345 + q * 0.85, 2.43 + q * 0.7, m - 0.37 + q * 0.85, 2.462 + q * 0.7, 0.008, 0.008, NOIR) for q in (-0.05, 0.0, 0.05)]
    barre(m + 0.235, 2.395, m + 0.345, 2.305, 0.016, 0.016, CREME); [barre(m + 0.29 + q * 0.77, 2.35 - q * 0.64, m + 0.43 + q * 0.77, 2.52 - q * 0.64, 0.014, 0.008, CREME) for q in (-0.07, 0.07)]
    for k, (x, h, b, q) in enumerate(((-0.56, 0.42, 0.11, 0.05), (0.57, 0.46, 0.11, -0.05), (-0.34, 0.62, 0.13, -0.06), (0.35, 0.58, 0.13, 0.03), (-0.13, 0.74, 0.14, 0.05), (0.13, 0.86, 0.15, -0.05))): flamme(p, m + x, 1.32, h, b, 0, a=q, pose=dans)
    for k in range(3): barre(m - 0.8, 1.5 - 0.075 * k, m + 0.8, 1.5 - 0.075 * k, 0.012, 0.012, NOIR)


# ---------------------------------------------------------------- la brique ailleurs : celle du salon peint, reprise par morceaux
def _morceaux(l):
    """Des bouts du bord du salon, à gauche puis à droite, à l'endroit puis en miroir : 1,84 m avant qu'un motif ne revienne."""
    suite = ((0.0, BORD), (PAN - BORD, PAN), (BORD, 0.0), (PAN, PAN - BORD)); k, x = 0, 0.0
    while x < l - 1e-3: u, v = suite[k % 4]; q = min(BORD, l - x); yield x, q, (PAN + u) / MUR, (PAN + u + (v - u) * q / BORD) / MUR; x += q; k += 1
def cotes(A, x, d0, d1, z0, z1, g):
    v0, v1 = ((z - SOL) / (HAUT - SOL) for z in (z0, z1))
    for s, q, u0, u1 in _morceaux(d1 - d0): A.face([(x, d0 + s, z0), (x, d0 + s + q, z0), (x, d0 + s + q, z1), (x, d0 + s, z1)], ('fond', (u0, v0, u1, v1)), (g, 0, 0))
def comptoir(A, a, b, z0, z1):
    """La façade du comptoir : la brique du bas de la cuisine, peinte entière et cachée derrière lui, entre des montants de métal noir."""
    v = 0.2 * RANG / (HAUT - SOL); h = (z1 - z0) / (HAUT - SOL); x = a
    while x < b - 1e-3: q = min(PAN, b - x); A.pan(x, x + q, z0, z1, CH.D1, ('fond', (0.0, v, q / MUR, v + h)), k=0.92); x += q
    n = max(1, round((b - a) / 1.3)); [A.pan(x - 0.022, x + 0.022, z0, z1, CH.D1 + 0.004, 'c-noir') for k in range(n + 1) for x in (a + 0.02 + (b - a - 0.04) * k / n,)]


# ---------------------------------------------------------------- ses pièces
def atelier(A):
    """La lampe d'atelier : un grand réflecteur de tôle noire, l'intérieur orange, une ampoule (à poser à z = 2,2)."""
    n = 11; A.tour(0, 0, 0, [(0.235, 0), (0.07, 0.16), (0.045, 0.26)], 'c-noir', n); A.tour(0, 0, 0, [(0.06, 0.13), (0.222, 0.006)], 'c-orange', n, k=1.5)
    A.tour(0, 0, -0.015, [(0, 0), (0.046, 0.03), (0.03, 0.12)], 'lumiere', 6, k=2.6); A.tour(0, 0, 0.26, [(0.005, 0), (0.005, HAUT - 2.2 - 0.265)], 'c-noir', 3)


def steak(d, x, y, r):
    """Un steak haché du grill, marqué, et sa flamme dessous."""
    for k in range(5): q = x + (-0.64 + 0.32 * k) * r; d.polygon([(q - 0.2 * r, y + 0.85 * r), (q + 0.2 * r, y + 0.85 * r), (q + 0.04 * r, y + (0.1 + 0.12 * (k % 2)) * r)], fill=ORANGE if k % 2 else (250, 186, 72))
    d.ellipse([x - 0.95 * r, y - 0.45 * r, x + 0.95 * r, y + 0.5 * r], fill=(84, 44, 28)); d.ellipse([x - 0.95 * r, y - 0.58 * r, x + 0.95 * r, y + 0.34 * r], fill=(140, 76, 44)); [d.line([(x + (q - 0.2) * r, y + 0.2 * r), (x + (q + 0.2) * r, y - 0.44 * r)], fill=(70, 36, 24), width=max(2, int(0.1 * r))) for q in (-0.5, -0.17, 0.17, 0.5)]
def oignons(d, x, y, r):
    """Des beignets d'oignon en pile."""
    for a, b in ((-0.48, 0.5), (0.48, 0.5), (0.0, 0.32), (-0.26, -0.02), (0.3, -0.06), (0.02, -0.4)):
        q = 0.44 * r; X, Y = x + a * r, y + b * r; d.ellipse([X - q, Y - q * 0.72, X + q, Y + q * 0.72], fill=(176, 104, 42)); d.ellipse([X - q * 0.94, Y - q * 0.72, X + q * 0.94, Y + q * 0.52], fill=(230, 164, 82)); d.ellipse([X - q * 0.42, Y - q * 0.36, X + q * 0.42, Y + q * 0.24], fill=(104, 58, 30))


REGLAGES = dict(
    nom='kinq',
    matieres={'chene': (BOIS, 'bois', 0.24, 0.55, 0.0, 4), 'lames': (BOIS, 'bois', 0.2, 0.6, 0.0, 5), 'carreau': ((150, 128, 110), 'pierre', 0.1, 0.5, 0.0, 7), 'skai': ((176, 92, 46), 'peint', 0.12, 0.45, 0.0, 8)},
    couleurs={'c-fond': (54, 42, 37), 'c-accent': (228, 116, 34), 'c-rouge': (158, 56, 32), 'c-turquoise': (250, 220, 170), 'c-marbre': (134, 84, 52, 0.5), 'c-plafond': (74, 62, 56)},
    cuisine=(grill, dict(boite=ROUILLE, accent=ORANGE)), salon=(foyer, {}),
    menus=[(NOIR, CREME, 'BURGERS', [(P['burger'], 'CLASSIQUE'), (P['double'], 'DOUBLE'), (P['croustillants'], 'POULET')]),
           (ORANGE, (44, 28, 20), 'MENU DU GRILL', [(steak, 'STEAK'), (P['cornet'](ROUILLE), 'FRITES'), (P['gobelet'](ROUILLE), 'BOISSON')]),
           (CREME, (92, 40, 24), 'À PARTAGER', [(oignons, 'OIGNONS'), (P['croustillants'], 'POULET'), (P['salade'], 'SALADE')]),
           (NOIR, CREME, 'DESSERTS', [(P['glace'], 'GLACE'), (P['muffin'], 'MUFFIN'), (P['tasse'], 'CAFÉ')])],
    borne=(ROUILLE, ORANGE, 'BONJOUR', [P['burger'], P['cornet'](ROUILLE), steak, P['gobelet'](ROUILLE), oignons, P['glace'], P['double']]),
    affiche=(CREME, ROUILLE, steak, 'AU GRILL'), panneaux=(NOIR, (250, 196, 112)),
    bas='lames', comptoir=comptoir, salle=dict(cotes=cotes, plafond='c-plafond', motif=BORD), chaises=('chaise-noire', 'chaise-orange'), tabouret='tabouret-cognac', lampe='atelier', pieces={'atelier': atelier},
    couleurs_chaises={'chaise-noire': 'c-noir', 'chaise-orange': 'c-accent'}, couleurs_tabourets={'tabouret-cognac': 'c-accent'})
CH.installer(globals(), REGLAGES)
