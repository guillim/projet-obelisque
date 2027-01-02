"""T1393 (docs/lieux/devantures-hd.md, « Les chaînes de restauration rapide ») : la chaîne « KFD » (nom du jeu), ses réglages et ses pièces sur `chaine_rapide.py`.

La ferme : clins de bois crème, planches bleu canard, jaune moutarde, tôle ondulée, osier, et du poulet doré partout. Ni emblème, ni portrait, ni mascotte, ni slogan,
ni nom de produit réel : des plats, en français. Jamais de raies rouges et blanches, de seau ni de coq (ce serait l'enseigne vue) : les nôtres sont en panier."""
import math, random

import numpy as np

import chaine_rapide as CH
import metier_rapide as RA
from chaine_rapide import HAUT, LAME, MUR, PAN
from devanture_pres import lin
from etalages_pres import SOL, teinte
from metier_cafe import TABLE, pied
from metier_rapide import _carreaux, oeuf

P = CH.PLATS
CANARD, NUIT, MOUTARDE, CREME, MIEL = (30, 92, 106), (20, 58, 70), (222, 164, 44), (246, 234, 206), (208, 156, 94)
DORE = ((206, 124, 46), (222, 146, 60), (188, 102, 36), (232, 164, 78), (198, 112, 42))      # la panure, d'un morceau à l'autre
OSIER, OSIER2, OS = (200, 150, 90), (160, 110, 60), (250, 240, 218)
PLANCHE, BORD, CLIN = 2 * LAME, 4 * LAME, 0.138                                    # une planche bleue ; la bande du salon qui se répète, de la 2e à la 3e planche, loin de l'ombre de la cuisine ; un clin du mur


# ---------------------------------------------------------------- les deux pans peints du mur du fond
def morceau(p, x, y, r, e, R, a=0.0, os=True, g=1.0):
    """Un morceau pané, `r` : sa demi-longueur ; sa croûte a des bosses ; `os` : un pilon, l'os vers le haut quand `a` vaut 0 ; `g` : la lampe chaude au-dessus."""
    c, s = math.cos(a), math.sin(a); pt = lambda u, v: (x + u * r * c - v * r * s, y + u * r * s + v * r * c); t = R.choice(DORE)
    if os:
        for k in range(5): p.boule(*pt(0, 0.6 + 0.16 * k), 0.13 * r, 0.14 * r, e - 0.004, OS, g=g)
        for v in (-1, 1): p.boule(*pt(0.13 * v, 1.34), 0.17 * r, 0.15 * r, e, OS, g=g)
    p.boule(*pt(0, -0.2), 0.6 * r, 0.66 * r, e, t, a=a, g=g); p.boule(*pt(0, 0.3), 0.36 * r, 0.56 * r, e, t, a=a, g=g)
    for _ in range(11): q, f = R.uniform(0, 6.3), R.uniform(0.1, 0.46); p.boule(*pt(f * math.cos(q), -0.15 + f * 1.15 * math.sin(q)), R.uniform(0.09, 0.17) * r, R.uniform(0.07, 0.13) * r, e + 0.35 * r, teinte(R, R.choice(DORE), 0.1), a=q, g=g)
def tole(p, a, l, y1):
    """De la tôle ondulée galvanisée : une onde tous les 9 cm, des vis."""
    z, X, Y = p._zone(a, a + l, 0, y1); o = np.cos((X - a) / LAME * 2 * math.pi); p.e[z] = 0.0
    p.c[z] = lin((176, 186, 190)) * (0.72 + 0.34 * o + 0.1 * np.clip(o, 0, 1) ** 6)[..., None] * (1 - 0.06 * (np.sin(X * 3.1) * np.sin(Y * 7.3)))[..., None]
def cuisine(p, a, l, R, t):
    """La cuisine : petits carreaux bleu canard, grand passe d'acier ; les paniers de friture relevés à gauche, à droite le chauffe-plats et ses étages de poulet."""
    H = p.H; _carreaux(p, a, a + l, 0, H, 0.115, 0.115, (34, 104, 118), R, (150, 178, 178), decale=0.0); tole(p, a, l, 0.92)
    x0, x1, y0, y1 = a + 0.13, a + l - 0.13, 1.08, 2.02; m = x0 + 1.18; z, X, Y = p._zone(x0, x1, y0, y1); p.e[z] = 0.0
    p.c[z] = lin((214, 214, 204)) * (0.62 + 0.6 * np.exp(-((Y - 1.95) / 0.45) ** 2))[..., None]; z, X, Y = p._zone(m, x1, y0, y1); p.c[z] = lin((255, 214, 140)) * (0.95 + 0.5 * np.exp(-((Y % 0.3 - 0.27) / 0.12) ** 2))[..., None]
    # les friteuses : la cuve, trois paniers relevés pleins de morceaux dorés, la hotte
    p.boite(x0, m, y0, 1.33, 0.06, (196, 202, 204)); p.boite(x0, m, 1.33, 1.36, 0.1, (226, 230, 231)); p.boite(x0, m, 1.9, y1, 0.14, (186, 193, 196)); p.boite(x0, m, 1.87, 1.9, 0.17, (230, 234, 235))
    for k in range(3):
        x = x0 + 0.05 + 0.375 * k; d = (0.0, 0.05, 0.02)[k]; p.boite(x + 0.15, x + 0.17, 1.62 + d, 1.84, 0.05, (70, 74, 76)); p.boite(x, x + 0.32, 1.43 + d, 1.64 + d, 0.04, (96, 84, 70))
        for i in range(7): morceau(p, x + 0.05 + 0.073 * (i % 4) + 0.03 * (i // 4), 1.5 + d + 0.12 * (i // 4) + R.uniform(-0.01, 0.01), R.uniform(0.066, 0.08), 0.05, R, R.uniform(-1.2, 1.2), i % 3 == 0, 1.2)
        for i in range(9): p.boite(x + 0.04 * i - 0.002, x + 0.04 * i + 0.005, 1.43 + d, 1.64 + d, 0.11, (222, 226, 226))
        for y in (1.43, 1.535, 1.64): p.boite(x, x + 0.325, y + d - 0.005, y + d + 0.005, 0.112, (226, 230, 230))
    [p.boite(x0 + 0.1 + 0.37 * k, x0 + 0.34 + 0.37 * k, 1.872, 1.888, 0.18, (255, 236, 196), 1.8) for k in range(3)]
    # le chauffe-plats allumé : trois étages de poulet en vrac
    for y in (y0 + 0.02, 1.38, 1.68):
        p.boite(m, x1, y - 0.02, y + 0.012, 0.12, (206, 210, 210)); x = m + 0.07
        while x < x1 - 0.05: r = R.uniform(0.072, 0.094); morceau(p, x, y + 0.07, r, 0.05, R, R.uniform(-1.5, 1.5), R.random() < 0.5, 1.45); R.random() < 0.6 and morceau(p, x + 0.05, y + 0.155, r * 0.92, 0.07, R, R.uniform(-1.4, 1.4), R.random() < 0.5, 1.45); x += r * 1.3
    [p.boite(m + 0.05, x1 - 0.05, y, y + 0.014, 0.09, (255, 226, 160), 1.9) for y in (1.345, 1.645, 1.965)]
    [p.boite(x, x + 0.045, y0 - 0.03, y1 + 0.045, 0.13, MOUTARDE) for x in (x0 - 0.045, m - 0.022, x1)]; p.boite(x0 - 0.045, x1 + 0.045, y1, y1 + 0.05, 0.135, MOUTARDE); p.boite(x0 - 0.045, x1 + 0.045, y0 - 0.03, y0 + 0.01, 0.15, (212, 216, 218))
def ferme(p, a, l, R, t):
    """Le salon : planches bleu canard jusqu'aux dossiers, clins de bois crème au-dessus ; un soleil moutarde y est peint, et devant lui un grand panier de poulet sur sa nappe."""
    H = p.H; n = round(l / PLANCHE); z, X, Y = p._zone(a, a + l, 1.17, H); g = ((Y - 1.215) % CLIN) / CLIN; rang = ((Y - 1.215) // CLIN).astype(int)
    f = np.array([R.uniform(0.95, 1.03) for _ in range(40)])[rang % 40] * np.where(g < 0.1, 0.5, np.where(g > 0.93, 1.06, 0.9 + 0.1 * g)); p.e[z] = 0.0; p.c[z] = lin((246, 222, 166)) * f[..., None]
    veine = np.sin(Y * 210 + 1.6 * np.sin((X - a) / PLANCHE * 2 * math.pi) + rang * 2.1); p.c[z] *= (1 + 0.016 * veine)[..., None]                                          # les veines se referment à chaque planche
    for k in range(n): p.boite(a + PLANCHE * k + 0.006, a + PLANCHE * (k + 1) - 0.005, 0, 1.17, 0.02, teinte(R, CANARD, 0.07) if 3 <= k < n - 3 else tuple(v * (1, 0.93)[k % 2] for v in CANARD))
    p.boite(a, a + l, 1.17, 1.215, 0.05, MOUTARDE); m, c = a + l / 2, 1.86
    def peint(x0, x1, y0, y1, q, coul): z_, X, Y = p._zone(x0, x1, y0, y1); k = q(X, Y); g = ((Y - 1.215) % CLIN) / CLIN; p.c[z_] = np.where(k[..., None], lin(coul) * np.where(g < 0.1, 0.62, 0.96)[..., None], p.c[z_])
    ang = lambda X, Y: np.arctan2(Y - c, X - m); ray = lambda X, Y: np.hypot(X - m, Y - c)
    peint(m - 0.82, m + 0.82, 1.215, H - 0.06, lambda X, Y: (ray(X, Y) < 0.74 + 0.08 * (np.round(ang(X, Y) / (math.pi / 15)) % 2 == 0)) & (ray(X, Y) > 0.61) & (np.abs((ang(X, Y) / (math.pi / 15) + 0.5) % 1 - 0.5) < 0.27), MOUTARDE)
    peint(m - 0.6, m + 0.6, 1.215, H, lambda X, Y: ray(X, Y) < 0.56, MOUTARDE)
    # la nappe à carreaux bleus, le panier d'osier, le poulet
    for j in range(2):
        for k in range(22): p.boite(m - 0.8 + 0.0727 * k, m - 0.8 + 0.0727 * (k + 1), 1.215 + 0.062 * j, 1.277 + 0.062 * j, 0.03, CANARD if (j + k) % 2 else CREME)
    S = random.Random(5); pile = [(x, y, a_) for y, q, v in ((1.66, 7, 0.96), (1.8, 6, 0.78), (1.93, 4, 0.5), (2.04, 2, 0.2)) for i in range(q) for x in [m + v * (i / (q - 1) - 0.5) + S.uniform(-0.02, 0.02)] for a_ in [-(x - m) * 1.7 + S.uniform(-0.45, 0.45)]]
    for k, (x, y, a_) in enumerate(pile[::-1]): morceau(p, x, y, S.uniform(0.115, 0.14), 0.02 + 0.003 * k, S, a_, k % 5 != 3)
    for j in range(6):                                                               # l'osier tressé, évasé, un brin sur deux devant
        y = 1.335 + 0.055 * j; w = 0.43 + 0.022 * j; q = 20
        for k in range(q): p.boite(m - w + 2 * w * k / q + 0.002, m - w + 2 * w * (k + 1) / q - 0.002, y + 0.003, y + 0.052, 0.17 + 0.008 * ((j + k) % 2), teinte(S, OSIER if (j + k) % 2 else OSIER2, 0.06))
    for k in range(26): x = m - 0.58 + 1.16 * k / 25; p.boule(x, 1.675, 0.034, 0.026, 0.19, teinte(S, OSIER, 0.08), a=0.6)


# ---------------------------------------------------------------- le mur ailleurs : des bouts du bord du salon ; la tôle du comptoir
def cotes(A, x, d0, d1, z0, z1, g):
    v0, v1 = ((z - SOL) / (HAUT - SOL) for z in (z0, z1)); s = 0.0
    while s < d1 - d0 - 1e-3: q = min(BORD, d1 - d0 - s); A.face([(x, d0 + s, z0), (x, d0 + s + q, z0), (x, d0 + s + q, z1), (x, d0 + s, z1)], ('fond', ((PAN + PLANCHE) / MUR, v0, (PAN + PLANCHE + q) / MUR, v1)), (g, 0, 0)); s += q
def comptoir(A, a, b, z0, z1):
    """La façade du comptoir : la tôle ondulée, peinte sous la cuisine et cachée derrière lui, entre deux montants moutarde."""
    v, h, x = 0.04 / (HAUT - SOL), (z1 - z0) / (HAUT - SOL), a
    while x < b - 1e-3: q = min(PAN, b - x); A.pan(x, x + q, z0, z1, CH.D1, ('fond', (0.0, v, q / MUR, v + h)), k=0.95); x += q
    n = max(1, round((b - a) / 1.6)); [A.pan(x - 0.03, x + 0.03, z0, z1, CH.D1 + 0.005, 'c-accent') for k in range(n + 1) for x in (a + 0.03 + (b - a - 0.06) * k / n,)]


# ---------------------------------------------------------------- ses pièces
def _osier(A, n, profil, k=None, dedans=None):
    """Un objet d'osier : `profil` [(rayon, hauteur)], les brins clairs et sombres en damier."""
    T = [2 * math.pi * i / n for i in range(n + 1)]
    for j, ((r0, h0), (r1, h1)) in enumerate(zip(profil, profil[1:])):
        for i, (t, u) in enumerate(zip(T, T[1:])):
            q = [(r0 * math.cos(t), r0 * math.sin(t), h0), (r0 * math.cos(u), r0 * math.sin(u), h0), (r1 * math.cos(u), r1 * math.sin(u), h1), (r1 * math.cos(t), r1 * math.sin(t), h1)]; v = (math.cos((t + u) / 2) * (h1 - h0), math.sin((t + u) / 2) * (h1 - h0), r0 - r1)
            A.face(q, ('c-kraft', 'c-osier')[(i + j) % 2], v, k=k); dedans and A.face(q[::-1], dedans[0], tuple(-c for c in v), k=dedans[1])
def suspension(A):
    """La lampe : une nasse d'osier tressé, l'ampoule dedans (à poser à z = 2,2)."""
    _osier(A, 12, [(0.25, 0), (0.235, 0.085), (0.18, 0.17), (0.07, 0.235)], 0.95); A.tour(0, 0, 0, [(0.07, 0.2), (0.24, 0.004)], 'c-jaune', 12, k=1.5)
    A.tour(0, 0, 0.0, [(0, 0), (0.05, 0.035), (0.03, 0.12)], 'lumiere', 7, k=2.6); A.tour(0, 0, 0.235, [(0.07, 0), (0.005, 0.02), (0.005, HAUT - 2.2 - 0.235)], 'c-noir', 4)
def table(A):
    """La table de ferme : un plateau de planches au miel, sur le pied noir de la base."""
    l, b = 0.34, 0.05; Q = [(l, -l + b), (l, l - b), (l - b, l), (-l + b, l), (-l, l - b), (-l, -l + b), (-l + b, -l), (l - b, -l)]; u = lambda x, y: 0.5 + x
    for y0, y1, a, c in ((-l, -l + b, l - b, l), (-l + b, l - b, l, l), (l - b, l, l, l - b)): A.face([(-a, y0, TABLE), (a, y0, TABLE), (c, y1, TABLE), (-c, y1, TABLE)], 'lames', (0, 0, 1), u=[0.5 - a, 0.5 + a, 0.5 + c, 0.5 - c])
    for p, q in zip(Q, Q[1:] + Q[:1]): A.face([(*p, TABLE - 0.04), (*q, TABLE - 0.04), (*q, TABLE), (*p, TABLE)], 'c-miel', (p[0] + q[0], p[1] + q[1], 0))
    pied(A)
def bidon(A):
    """Le tabouret : un bidon à lait de tôle, coussin moutarde."""
    A.tour(0, 0, 0, [(0.15, 0), (0.155, 0.4), (0.1, 0.5), (0.1, 0.6), (0.125, 0.63)], 'c-gris', 10); A.tour(0, 0, 0.63, [(0.15, 0), (0.17, 0.03), (0.155, 0.075), (0, 0.085)], 'c-accent', 10)
    for g in (-1, 1): A.bloc(g * 0.15 - 0.012, g * 0.15 + 0.012, -0.05, 0.05, 0.47, 0.5, 'c-noir', 'fgdh')
def tablette(A):
    """La tablette de vitrine où l'on mange debout : une grosse planche au miel sur deux pieds de fer plat."""
    z = RA.BARRE; A.plat(-0.7, 0.7, -0.16, 0.16, z, 'lames'); A.bloc(-0.7, 0.7, -0.16, 0.16, z - 0.05, z, 'c-miel', 'fagd', 0.6)
    for x in (-0.5, 0.5): A.bloc(x - 0.03, x + 0.03, -0.025, 0.025, 0.012, z - 0.05, 'c-noir', 'fagd'); A.bloc(x - 0.04, x + 0.04, -0.15, 0.15, 0, 0.012, 'c-noir', 'fgdh')
def pilon(A, x, y, z, r, a, h, R, n=7):
    """Un pilon posé : la chair panée, l'os clair qui dépasse vers `a`, relevé de `h`."""
    oeuf(A, (x, y, z), (r * 1.15, r * 0.86, r * 0.8), 'pain', n, 3, R, a, True); c, s = math.cos(a), math.sin(a); q = (x + c * r * 2.05, y + s * r * 2.05, z + h)
    A.fuseau((x + c * r * 0.7, y + s * r * 0.7, z + 0.1 * r), q, r * 0.27, 'c-papier', 4, 2, 1, 1.15)
def panier(A):
    """Le panier de la maison : osier, papier crème qui dépasse, des pilons et des filets dorés, un pot de sauce."""
    R = random.Random(12); _osier(A, 14, [(0.105, 0), (0.135, 0.035), (0.15, 0.07)]); n = 14; A.tour(0, 0, 0.045, [(0.14, 0.0), (0, 0.012)], 'c-papier', 10)
    for k in range(n): t, u = (2 * math.pi * (k + q) / n for q in (0, 1)); r, s = (0.168 + 0.012 * ((k + q) % 3) for q in (0, 1)); A.face([(0.143 * math.cos(t), 0.143 * math.sin(t), 0.06), (0.143 * math.cos(u), 0.143 * math.sin(u), 0.06), (s * math.cos(u), s * math.sin(u), 0.088), (r * math.cos(t), r * math.sin(t), 0.084)], 'c-papier' if k % 2 else 'c-fond', (math.cos((t + u) / 2), math.sin((t + u) / 2), 0.9))
    for x, y, z, a, h in ((-0.07, 0.05, 0.085, 2.5, 0.035), (0.0, 0.075, 0.085, 1.3, 0.03), (0.075, 0.04, 0.088, 0.5, 0.035), (-0.03, -0.02, 0.118, 2.1, 0.06), (0.04, -0.01, 0.12, 0.9, 0.065), (0.0, -0.07, 0.1, -1.4, 0.05)): pilon(A, x, y, z, R.uniform(0.038, 0.045), a, h, R)
    A.tour(0.2, 0.06, 0, [(0.022, 0), (0.033, 0.035)], 'c-papier', 8); A.tour(0.2, 0.06, 0.03, [(0.031, 0), (0, 0.002)], 'c-jaune', 8)
def vitrine(A):
    """La vitrine chaude du comptoir, 80 cm : deux étages de poulet doré en vrac sous la lampe, derrière des montants d'acier."""
    R = random.Random(21); w, p = 0.4, 0.17; A.bloc(-w, w, -p, p, 0, 0.05, 'c-fond', 'fagdh'); A.bloc(-w + 0.01, w - 0.01, -p + 0.01, p - 0.03, 0.21, 0.222, 'inox', 'fhb'); A.bloc(-w, w, -p, p, 0.41, 0.45, 'c-accent', 'fagdhb'); A.pan(-w + 0.01, w - 0.01, 0.392, 0.408, p - 0.03, 'lumiere', k=2.4)
    [A.bloc(x, x + 0.012, y, y + 0.012, 0.05, 0.41, 'inox', 'fgd') for x in (-w, w - 0.012) for y in (-p, p - 0.012)]; A.pan(-w + 0.012, w - 0.012, 0.2, 0.226, p - 0.028, 'c-accent')
    for k in range(7): pilon(A, -0.33 + 0.11 * k + R.uniform(-0.012, 0.012), 0.05 + R.uniform(-0.02, 0.03), 0.255, R.uniform(0.04, 0.05), R.uniform(0.3, 2.8), R.uniform(0.0, 0.03), R)
    for k in range(6): oeuf(A, (-0.32 + 0.128 * k + R.uniform(-0.01, 0.01), 0.07 + R.uniform(-0.02, 0.02), 0.085), (R.uniform(0.058, 0.07), 0.05, R.uniform(0.034, 0.044)), 'pain', 8, 3, R, R.uniform(-0.5, 0.5), True)
    for k in range(4): oeuf(A, (-0.24 + 0.16 * k, 0.03, 0.14), (0.055, 0.045, 0.036), 'pain', 7, 3, R, R.uniform(-0.6, 0.6), True)


# ---------------------------------------------------------------- les plats dessinés de la maison : (d, x, y, r)
def _ton(R, c, f): return tuple(int(min(255, v)) for v in teinte(R, c, f))
def _pane(d, x, y, a, b, R, t=None):
    """Une forme panée : ombre, chair, bosses plus claires."""
    c = t or R.choice(DORE); d.ellipse([x - a, y - b * 0.9, x + a, y + b * 1.1], fill=(150, 78, 28)); d.ellipse([x - a, y - b, x + a, y + b * 0.92], fill=c)
    for _ in range(9): q, f = R.uniform(0, 6.3), R.uniform(0.1, 0.72); X, Y, s = x + a * f * math.cos(q), y + b * f * math.sin(q), R.uniform(0.12, 0.2) * a; d.ellipse([X - s, Y - s * 0.7, X + s, Y + s * 0.7], fill=_ton(R, (238, 176, 88) if Y < y else (196, 112, 42), 0.06))
def _pilon(d, x, y, r, g, R):
    """Un pilon, l'os en haut, penché du côté `g`."""
    d.line([(x, y), (x + 0.55 * g * r, y - 0.95 * r)], fill=OS, width=max(2, int(0.2 * r))); [d.ellipse([x + 0.55 * g * r + q * r - 0.15 * r, y - 1.08 * r, x + 0.55 * g * r + q * r + 0.15 * r, y - 0.78 * r], fill=OS) for q in (-0.1, 0.1)]
    _pane(d, x + 0.16 * g * r, y - 0.3 * r, 0.27 * r, 0.34 * r, R, DORE[1]); _pane(d, x, y + 0.16 * r, 0.46 * r, 0.5 * r, R, DORE[1])
def pilons(d, x, y, r): R = random.Random(3); _pilon(d, x - 0.5 * r, y + 0.3 * r, r, -0.5, R); _pilon(d, x + 0.5 * r, y + 0.3 * r, r, 0.5, R)
def ailes(d, x, y, r):
    R = random.Random(8)
    for u, v, g in ((-0.45, -0.3, 1), (0.5, -0.22, -1), (0.0, 0.42, 1)): X, Y = x + u * r, y + v * r; _pane(d, X - 0.26 * g * r, Y + 0.1 * r, 0.34 * r, 0.24 * r, R, DORE[0]); _pane(d, X + 0.2 * g * r, Y - 0.06 * r, 0.3 * r, 0.2 * r, R, DORE[3])
def filets(d, x, y, r):
    R = random.Random(5)
    for k, v in enumerate((-0.48, 0.0, 0.48)): _pane(d, x + (-0.06, 0.08, -0.03)[k] * r, y + v * r, 0.88 * r, 0.25 * r, R, DORE[(1, 3, 0)[k]])
def corbeille(n):
    """Le panier d'osier, `n` pilons dedans."""
    def f(d, x, y, r):
        R = random.Random(n); [_pilon(d, x + (0 if n == 1 else -0.56 + 1.12 * k / (n - 1)) * r, y - (0.06 + 0.14 * (k % 2)) * r, 0.8 * r, (0.3 if n == 1 else -0.6 + 1.2 * k / (n - 1)), R) for k in range(n)]
        for j in range(3):
            for k in range(8): w = (1.0 - 0.1 * j) * r; d.rectangle([x - w + 2 * w * k / 8, y + (0.14 + 0.24 * j) * r, x - w + 2 * w * (k + 1) / 8, y + (0.38 + 0.24 * j) * r], fill=OSIER if (j + k) % 2 else OSIER2)
    return f
def mais(d, x, y, r):
    """L'épi de maïs grillé."""
    d.ellipse([x - r, y - 0.42 * r, x + r, y + 0.5 * r], fill=(206, 146, 32)); R = random.Random(2)
    for i in range(11):
        for j in range(4):
            u, v = -0.85 + 0.17 * i, -0.28 + 0.2 * j
            if u * u + (v / 0.46) ** 2 < 1.02: d.ellipse([x + (u - 0.085) * r, y + (v - 0.1) * r, x + (u + 0.085) * r, y + (v + 0.1) * r], fill=_ton(R, (250, 206, 72) if (i * 3 + j) % 7 else (196, 128, 44), 0.05))
    d.polygon([(x - 1.1 * r, y - 0.1 * r), (x - 0.35 * r, y + 0.5 * r), (x - 0.95 * r, y + 0.42 * r)], fill=(112, 158, 66))
def roule(d, x, y, r):
    """Le roulé au poulet, coupé, dans son papier."""
    d.polygon([(x - 0.42 * r, y + 0.05 * r), (x + 0.42 * r, y + 0.05 * r), (x + 0.3 * r, y + 0.95 * r), (x - 0.3 * r, y + 0.95 * r)], fill=CANARD); d.rounded_rectangle([x - 0.42 * r, y - 0.55 * r, x + 0.42 * r, y + 0.3 * r], radius=int(0.1 * r) + 1, fill=(240, 214, 160))
    d.ellipse([x - 0.44 * r, y - 0.85 * r, x + 0.44 * r, y - 0.3 * r], fill=(226, 192, 130)); [d.ellipse([x + (u - s) * r, y + (v - s * 0.7) * r, x + (u + s) * r, y + (v + s * 0.7) * r], fill=c) for u, v, s, c in ((-0.14, -0.6, 0.18, (122, 172, 66)), (0.16, -0.54, 0.17, DORE[1]), (-0.05, -0.46, 0.12, (214, 66, 44)), (0.12, -0.7, 0.1, (156, 196, 88)))]
def chou(d, x, y, r):
    """Le pot de chou râpé."""
    R = random.Random(7); [d.line([(x + u * r, y + v * r), (x + (u + R.uniform(-0.3, 0.3)) * r, y + (v - R.uniform(0.1, 0.3)) * r)], fill=c, width=max(1, int(0.08 * r))) for k in range(34) for u, v, c in [(R.uniform(-0.6, 0.6), R.uniform(-0.3, 0.1), ((236, 240, 204), (190, 214, 130), (236, 138, 52), (250, 248, 228))[k % 4])]]
    d.polygon([(x - 0.72 * r, y), (x + 0.72 * r, y), (x + 0.52 * r, y + 0.85 * r), (x - 0.52 * r, y + 0.85 * r)], fill=MOUTARDE); d.ellipse([x - 0.74 * r, y - 0.06 * r, x + 0.74 * r, y + 0.1 * r], fill=(250, 238, 206))


REGLAGES = dict(
    nom='kfd',
    matieres={'chene': (CANARD, 'bois', 0.14, 0.55, 0.0, 4), 'lames': (MIEL, 'bois', 0.2, 0.55, 0.0, 5), 'tuile': ((34, 104, 118), 'peint', 0.06, 0.45, 0.0, 6), 'carreau': ((176, 172, 162), 'pierre', 0.1, 0.55, 0.0, 7), 'skai': ((214, 152, 36), 'peint', 0.1, 0.5, 0.0, 8),
              'pain': ((250, 172, 82), 'croute', 0.3, 0.6, 0.0, 10)},
    couleurs={'c-fond': CANARD, 'c-accent': (222, 160, 40), 'c-rouge': (34, 102, 118), 'c-noir': (38, 44, 48), 'c-turquoise': (250, 226, 170), 'c-marbre': (222, 178, 116, 0.5), 'c-kraft': (206, 158, 98), 'c-osier': (184, 136, 80), 'c-miel': (192, 138, 80), 'c-jaune': (246, 204, 96)},
    cuisine=(cuisine, {}), salon=(ferme, {}),
    menus=[(NUIT, CREME, 'POULET FRIT', [(pilons, 'PILONS'), (ailes, 'AILES'), (filets, 'FILETS')]),
           ((206, 176, 120), NUIT, 'LES PANIERS', [(corbeille(1), 'SOLO'), (corbeille(2), 'DUO'), (corbeille(4), 'FAMILLE')]),
           (MOUTARDE, (24, 48, 56), 'SANDWICHS', [(P['burger'], 'POULET'), (roule, 'ROULÉ'), (P['salade'], 'SALADE')]),
           (NUIT, CREME, 'À CÔTÉ', [(mais, 'MAÏS'), (P['cornet'](CANARD, MOUTARDE), 'FRITES'), (chou, 'CHOU')])],
    borne=(CANARD, MOUTARDE, 'BONJOUR', [pilons, mais, corbeille(4), P['burger'], ailes, P['gobelet'](CANARD), filets]),
    affiche=(CANARD, NUIT, corbeille(4), 'AU PANIER'), panneaux=(MOUTARDE, (24, 48, 56)),
    bas='mural', comptoir=comptoir, paroi='mural', salle=dict(cotes=cotes, motif=BORD), bord=PLANCHE, chaises=('chaise-moutarde', 'chaise-canard'), tabouret='bidon', lampe='suspension',
    couleurs_chaises={'chaise-moutarde': 'c-accent', 'chaise-canard': 'c-fond'}, couleurs_tabourets={'bidon': 'inox'},
    pieces={'suspension': suspension, 'table-chene': table, 'bidon': bidon, 'tablette': tablette, 'plateau-burger': panier, 'desserts': vitrine})
CH.installer(globals(), REGLAGES)
