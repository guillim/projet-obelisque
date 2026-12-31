"""T780 (docs/lieux/devantures-hd.md, « Les bijoux et les montres ») : le dedans des bijouteries, joailleries et horlogeries, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Deux genres dans le même atlas (`STYLES`) : `feutre`, le joaillier (boiseries vertes, velours nuit, niches
éclairées), et `clair`, la boutique de montres (murs pâles, rayons de montres, marbre) ; `salle(A, style=…)` choisit sol, murs, étals et comptoirs.
Un bijou est plus petit que la maille de la lumière cuite (4,5 cm) : ses facettes portent un éclat imposé (`luit`), c'est lui qui dit l'or et la pierre."""
import math, random

import numpy as np
from PIL import Image, ImageDraw

import etalages_pres as E
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, lin
from etalages_pres import SOL, teinte

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'bijoux', 8.4, 3.0, 2.95, 0.5, (1.1, 1.0, 0.86)          # la boutique modèle
LAMPES = [(s, -0.3, 2.55, 0.9) for s in (0.7, 1.7, 2.7, 3.7, 4.7, 7.6)] + [(s, -1.5, 2.5, 0.9) for s in (1.3, 3.4, 5.5, 7.4)] + [(s, -2.4, 2.75, 0.8) for s in (0.9, 2.9, 4.9, 6.9)]
MUR, HAUTEUR = 8.28, HAUT - SOL                                                    # largeur peinte du mur du fond (m)
ETAL, COMPTOIR = 0.86, 1.06                                                        # dessus de l'étal de vitrine et du comptoir
STYLES = {                                                                         # sol, étal, son tapis, comptoir, part du mur peint
    'feutre': dict(sol='suede', etal='acajou', tapis='velours', ecran='suede', bar='acajou', mur=(0.0, 4.14), joue='acajou'),
    'clair': dict(sol='marbre', etal='laque', tapis='suede', ecran='velours', bar='laque', mur=(4.14, 8.28), joue='laque')}

MATIERES = {
    'dorure': ((206, 158, 82), 'brosse', 0.1, 0.32, 0.65, 3), 'acajou': ((84, 42, 28), 'bois', 0.28, 0.5, 0.0, 4), 'laque': ((232, 226, 214), 'peint', 0.03, 0.6, 0.0, 5), 'velours': ((26, 44, 66), 'toile', 0.1, 0.95, 0.0, 6),
    'suede': ((176, 162, 142), 'toile', 0.05, 0.95, 0.0, 7), 'marbre': ((206, 198, 186), 'pierre', 0.09, 0.45, 0.0, 9), 'cuir': ((116, 66, 38), 'peint', 0.12, 0.6, 0.0, 10)}
COULEURS = {'lumiere': (255, 246, 226), 'c-noir': (28, 27, 30), 'c-blanc': (244, 241, 234, 0.6), 'c-ivoire': (222, 210, 188), 'c-or': (240, 184, 88, 0.3), 'c-argent': (206, 210, 216, 0.28), 'c-rosat': (232, 162, 128, 0.3), 'c-diamant': (232, 242, 255, 0.45),
            'c-rubis': (196, 18, 44, 0.45), 'c-saphir': (28, 62, 190, 0.45), 'c-emeraude': (10, 134, 84, 0.45), 'c-perle': (246, 232, 216, 0.45), 'c-marine': (34, 48, 82), 'c-petale': (240, 206, 214), 'c-feuille': (62, 96, 54), 'c-glace': (178, 194, 200, 0.45)}
METAL = {'c-or': 0.35, 'c-argent': 0.35, 'c-rosat': 0.35}                          # ceux-là renvoient la rue : chacun ses normales


# ---------------------------------------------------------------- les images
CADRANS = (((244, 241, 232), (34, 32, 34), (176, 40, 38), 10, 9), ((24, 34, 66), (236, 236, 240), (236, 190, 90), 1, 50), ((26, 26, 28), (240, 236, 224), (214, 96, 40), 4, 37), ((222, 186, 122), (62, 40, 24), (62, 40, 24), 7, 21),
           ((20, 74, 62), (240, 226, 190), (240, 226, 190), 2, 32), ((242, 218, 210), (120, 66, 50), (120, 66, 50), 11, 5), ((206, 212, 218), (30, 44, 88), (30, 44, 88), 8, 44), ((248, 248, 246), (20, 40, 60), (30, 110, 160), 5, 14))


def cadran(k, n):
    """Un cadran lisible, sans nom ni chiffre : fond en soleil, index, aiguilles à une heure à lui. Aucun ne suit un modèle connu."""
    fond, encre, vive, h, m = CADRANS[k]; q = n * 8; im = Image.new('RGB', (q, q), fond); d = ImageDraw.Draw(im); c = q / 2
    def trait(a, r0, r1, w, col): x, y = math.sin(a), -math.cos(a); d.line([(c + x * r0 * c, c + y * r0 * c), (c + x * r1 * c, c + y * r1 * c)], fill=col, width=max(2, int(w * c)))
    d.ellipse([c * 0.06, c * 0.06, c * 1.94, c * 1.94], outline=encre, width=max(2, int(0.025 * c)))
    for i in range(12):
        gros = i % 3 == 0; t = i * math.pi / 6
        if k in (2, 7): r = 0.085 if gros else 0.055; x, y = c + math.sin(t) * 0.76 * c, c - math.cos(t) * 0.76 * c; d.ellipse([x - r * c, y - r * c, x + r * c, y + r * c], fill=encre)
        else: trait(t, 0.62 if gros else 0.72, 0.86, 0.1 if gros else 0.06, encre)
    if k in (1, 6): [d.ellipse([c + (x - 0.2) * c, c + (y - 0.2) * c, c + (x + 0.2) * c, c + (y + 0.2) * c], outline=encre, width=max(2, int(0.035 * c))) for x, y in (((-0.33, 0.12), (0.33, 0.12)) if k == 1 else ((0.0, 0.38),))]
    trait((h % 12 + m / 60) * math.pi / 6, -0.12, 0.5, 0.13, encre); trait(m * math.pi / 30, -0.14, 0.78, 0.085, encre); trait((17 * k + 8) % 60 * math.pi / 30, -0.2, 0.8, 0.03, vive); d.ellipse([c * 0.91, c * 0.91, c * 1.09, c * 1.09], fill=vive)
    v = Atelier.image(im.resize((n, n), Image.LANCZOS)); y, x = np.mgrid[0:n, 0:n] / (n - 1) - 0.5; return v * (1.25 + 0.4 * np.cos(2 * np.arctan2(y, x) - 1.2) ** 3)[..., None]


def anneau(p, x, y, r, ep, e, c, a0=0.0, a1=2 * math.pi, g=1.0, plat=1.0):
    """Un anneau couché ou debout dans un tableau peint, en arc de `a0` à `a1`, bombé."""
    z, X, Y = p._zone(x - r - ep, x + r + ep, y - r - ep, y + r + ep)
    if X is None: return
    u, v = X - x, (Y - y) / plat; q = np.hypot(u, v); t = np.arctan2(v, u) % (2 * math.pi); m = (abs(q - r) < ep) & (((t - a0) % (2 * math.pi)) <= a1 - a0); p._poser(z, m, e + np.sqrt(np.maximum(ep * ep - (q - r) ** 2, 0)), c, g)
def gemme(p, x, y, r, e, c):
    """Une pierre taillée peinte : la table, une facette sombre, l'éclat."""
    p.boule(x, y, r, r, e, c, 0, 0.25); p.boule(x + r * 0.25, y - r * 0.3, r * 0.5, r * 0.4, e + r, tuple(v * 0.45 for v in c), 0, 0.3); p.boule(x - r * 0.3, y + r * 0.35, r * 0.34, r * 0.28, e + 1.3 * r, (255, 255, 255), 0, 0.3, 2.3)
OR, ARGENT, ROSAT = (242, 184, 84), (214, 218, 224), (236, 164, 130)
GEMMES = ((232, 242, 255), (206, 20, 48), (34, 72, 204), (232, 242, 255), (12, 146, 92), (232, 242, 255), (240, 176, 60))


def plateau(k):
    """Un plateau de velours vu de face, à 550 texels par mètre : 0 bagues sur leurs boudins, 1 montres sur coussins, 2 chaînes et pendentifs, 3 joncs et boucles d'oreilles."""
    l, h = 0.28, 0.18; R = random.Random(40 + k); fond = ((34, 52, 76), (206, 196, 178), (232, 224, 208), (40, 34, 40))[k]; p = Peinture(l, h, (152, 96), fond, 4)
    if k == 0:
        for j in range(4):
            y = 0.012 + 0.041 * j; p.boite(0, l, y, y + 0.033, 0.0, fond); [p.boule(0.14, y + o, 0.2, 0.012, 0.003, tuple(v * 1.15 for v in fond), 0, 0.5) for o in (0.006, 0.03)]
            for i in range(8):
                if (i, j) in ((5, 1), (2, 3)): continue                               # deux places vides : un plateau dont on s'est servi
                x = 0.022 + 0.034 * i + R.uniform(-0.002, 0.002); m = R.choice((OR, OR, ARGENT, ROSAT)); anneau(p, x, y + 0.012, 0.0095, 0.0017, 0.012, m, 0.0, math.pi, plat=1.15); R.random() < 0.85 and gemme(p, x, y + 0.0255, R.uniform(0.0036, 0.0058), 0.016, R.choice(GEMMES))
    elif k == 1:
        for i in range(5):
            x = 0.03 + 0.055 * i; c = ((92, 50, 30), (196, 200, 206), (30, 34, 40), (214, 168, 96), (40, 58, 100))[i]; f, e, v, h_, m_ = CADRANS[(i * 3 + 1) % 8]; r = R.uniform(0.0165, 0.019); q = R.uniform(-0.03, 0.03)
            p.boite(x - 0.023, x + 0.023, 0.012, 0.168, 0.004, tuple(v_ * 0.92 for v_ in fond)); p.boule(x, 0.09, 0.0105, 0.092, 0.008, c, q, 0.22)
            for t in range(9): p.boite(x - 0.0105, x + 0.0105, 0.017 + 0.0165 * t, 0.0185 + 0.0165 * t, 0.0165, tuple(v_ * 0.6 for v_ in c)) if i in (1, 3) else None
            p.boule(x, 0.09, r, r, 0.018, OR if i in (0, 3) else ARGENT, 0, 0.3); p.boule(x, 0.09, r * 0.8, r * 0.8, 0.026, f, 0, 0.05)
            for a, w in ((h_ + m_ / 60) * math.pi / 6, 0.45), (m_ * math.pi / 30, 0.7): [p.boule(x + math.sin(a) * r * w * s, 0.09 + math.cos(a) * r * w * s, 0.0013, 0.0013, 0.06, e) for s in np.linspace(0, 1, 9)]
            for t in range(4): p.boule(x + math.sin(t * math.pi / 2) * r * 0.66, 0.09 + math.cos(t * math.pi / 2) * r * 0.66, 0.0014, 0.0014, 0.06, e)
    elif k == 2:
        for i in range(5):
            x = 0.032 + 0.054 * i; m = (OR, ARGENT, ROSAT, OR, ARGENT)[i]; w, y0 = R.uniform(0.015, 0.02), R.uniform(0.045, 0.075)
            for t in np.linspace(0, 1, 34): [p.boule(x + g * w * (1 - t ** 1.7), 0.168 - (0.168 - y0) * t, 0.0013, 0.0013, 0.004, m) for g in (-1, 1)]
            gemme(p, x, y0 - 0.006, R.uniform(0.0055, 0.0085), 0.006, GEMMES[(2 * i + 1) % 7]); anneau(p, x, y0 - 0.006, 0.0088, 0.0012, 0.005, m)
    else:
        for i in range(3): x = 0.05 + 0.082 * i; m = (OR, ROSAT, ARGENT)[i]; anneau(p, x, 0.058, 0.031, 0.0036, 0.004, m, plat=0.8); [gemme(p, x + 0.031 * math.cos(t), 0.058 + 0.025 * math.sin(t), 0.0037, 0.009, GEMMES[(i * 2) % 7]) for t in np.linspace(0.5, 2.6, 7 if i != 1 else 1)]
        for i in range(6):
            x = 0.03 + 0.044 * i; m = (OR, ARGENT, OR, ROSAT, ARGENT, OR)[i]; p.boite(x - 0.017, x + 0.017, 0.112, 0.17, 0.004, (228, 218, 200)); [(p.boule(x + g * 0.008, 0.158, 0.002, 0.002, 0.008, m), p.boule(x + g * 0.008, 0.146, 0.0011, 0.01, 0.008, m), gemme(p, x + g * 0.008, 0.133, 0.0042, 0.009, GEMMES[(i + 2) % 7])) for g in (-1, 1)]
    for a, b, c, d in ((0, l, 0, 0.005), (0, l, h - 0.005, h), (0, 0.005, 0, h), (l - 0.005, l, 0, h)): p.boite(a, b, c, d, 0.014, OR)
    return p.finir() * 1.5


def _mur(A):
    """Deux murs bout à bout : 0 à 4,14 m, boiseries vertes à filets dorés et niches éclairées ; 4,14 à 8,28 m, mur pâle et rayons de montres."""
    p = Peinture(MUR, HAUTEUR, (704, 256), (36, 62, 60)); R = random.Random(33); VERT, FILET, M = (36, 62, 60), (206, 160, 88), MUR / 2; niches = []
    def filet(x0, x1, y0, y1, e=0.016, c=FILET):
        for q in ((x0, x1, y0, y0 + e), (x0, x1, y1 - e, y1), (x0, x0 + e, y0, y1), (x1 - e, x1, y0, y1)): p.boite(*q, 0.05, c)
    p.boite(0, M, 0, 0.14, 0.05, (22, 38, 38)); p.boite(0, M, 0.84, 0.9, 0.06, (52, 84, 80)); p.boite(0, M, 0.875, 0.89, 0.075, FILET); p.boite(0, M, 2.6, HAUTEUR, 0.06, (46, 76, 72)); p.boite(0, M, 2.58, 2.61, 0.09, FILET)
    for x0, x1 in ((0.06, 0.5), (1.5, 2.1), (3.1, 3.54), (3.62, 4.08)): p.boite(x0, x1, 1.0, 2.48, 0.03, (42, 70, 67)); filet(x0 + 0.05, x1 - 0.05, 1.06, 2.42)
    for k in range(5): p.boite(0.06 + 0.82 * k, 0.8 + 0.82 * k, 0.2, 0.78, 0.03, (42, 70, 67)); filet(0.12 + 0.82 * k, 0.74 + 0.82 * k, 0.26, 0.72, 0.012)
    for n, (x0, x1) in enumerate(((0.58, 1.42), (2.18, 3.02))):
        c, w = (x0 + x1) / 2, (x1 - x0) / 2; niches.append((c, 1.7)); p.boite(x0 - 0.05, x1 + 0.05, 1.0, 2.05, 0.07, FILET); p.boule(c, 2.05, w + 0.05, 0.4, 0.07, FILET, 0, 0.02)
        z, X, Y = p._zone(x0, x1, 1.05, 2.42); m = (Y < 2.05) | (((X - c) / w) ** 2 + ((Y - 2.05) / 0.35) ** 2 < 1); p.e[z] = np.where(m, 0.0, p.e[z]); p.c[z] = np.where(m[..., None], lin((222, 204, 172)), p.c[z])
        for y in (1.05, 1.62): p.boite(x0, x1, y, y + 0.025, 0.05, (236, 220, 190))
        for i in range(3):                                                         # en bas trois bustes, en haut un buste et des écrins : jamais la même niche
            x = x0 + 0.15 + 0.27 * i; q = R.uniform(0.9, 1.08); bas = 1.075; v = ((26, 40, 62), (60, 26, 34), (30, 30, 34))[(i + n) % 3]
            p.tour(x, bas, [(0, 0.085 * q), (0.06, 0.1 * q), (0.17 * q, 0.095 * q), (0.23 * q, 0.035), (0.33 * q, 0.032)], 0.02, v); [p.boule(x + 0.062 * math.sin(t), bas + 0.2 * q - 0.09 * math.cos(t / 1.35), 0.009, 0.009, 0.13, (OR, ARGENT, OR)[i], 0, 0.5, 1.9) for t in np.linspace(-1.6, 1.6, 13)]; gemme(p, x, bas + 0.2 * q - 0.115, 0.017, 0.13, GEMMES[(2 * i + n * 3 + 1) % 7])
        x = c + (0.2 if n else -0.2); p.tour(x, 1.645, [(0, 0.09), (0.16, 0.1), (0.22, 0.035), (0.31, 0.03)], 0.02, (238, 232, 220)); [p.boule(x + 0.06 * math.sin(t), 1.835 - 0.08 * math.cos(t / 1.35), 0.01, 0.01, 0.13, (196, 150, 70)) for t in np.linspace(-1.6, 1.6, 12)]; gemme(p, x, 1.735, 0.018, 0.13, GEMMES[2 + 2 * n])
        for i in range(2): x = c + (-0.1 - 0.17 * i if n else 0.1 + 0.17 * i); p.boite(x - 0.06, x + 0.06, 1.645, 1.7, 0.08, (24, 40, 62)); p.boite(x - 0.06, x + 0.06, 1.705, 1.79, 0.03, (32, 52, 78)); p.boite(x - 0.045, x + 0.045, 1.71, 1.78, 0.035, (240, 236, 226)); anneau(p, x, 1.725, 0.018, 0.005, 0.09, OR, 0, math.pi, 1.8); gemme(p, x, 1.748, 0.012, 0.1, GEMMES[(i + n) % 7])
    # le mur clair : deux grands rayonnages éclairés, l'un de montres, l'autre d'écrins et de montres, un pan nu où accrocher les pendules
    p.boite(M, MUR, 0, HAUTEUR, 0.0, (222, 214, 200)); p.boite(M, MUR, 0, 0.12, 0.04, (150, 122, 92)); p.boite(M, MUR, 2.62, HAUTEUR, 0.05, (236, 230, 218)); rayons = []
    for n, (x0, x1) in enumerate(((M + 0.12, M + 1.56), (M + 2.58, M + 4.02))):
        rayons.append((x0 + x1) / 2); p.boite(x0 - 0.05, x1 + 0.05, 0.12, 2.5, 0.09, (176, 134, 92)); z = p._zone(x0, x1, 0.95, 2.44)[0]; p.e[z] = 0.0; p.c[z] = lin((238, 230, 214))
        for i in range(4): a = x0 + 0.02 + (x1 - x0 - 0.02) / 4 * i; p.boite(a, a + (x1 - x0) / 4 - 0.03, 0.18, 0.88, 0.105, teinte(R, (188, 146, 102), 0.05)); p.boule(a + (0.28 if i % 2 == 0 else 0.05), 0.78, 0.014, 0.014, 0.11, (226, 190, 120))
        for i, y in enumerate((0.95, 1.33, 1.71, 2.09)):
            p.boite(x0, x1, y - 0.025, y, 0.08, (190, 148, 104)); x = x0 + 0.09 + 0.03 * i
            while x < x1 - 0.06:
                t = R.random()
                if t < 0.12 + 0.18 * n: c = teinte(R, R.choice(((120, 34, 40), (30, 48, 78), (60, 44, 34), (226, 218, 204))), 0.08); w = R.uniform(0.07, 0.1); h = R.uniform(0.07, 0.11); [p.boite(x - w, x + w, y + h * q, y + h * (q + 0.95), 0.07 - 0.01 * q, c) for q in range(R.randint(1, 2))]; p.boite(x - 0.006, x + 0.006, y, y + h * 0.95, 0.075, FILET); x += 2 * w + 0.03
                elif t < 0.2: p.tour(x, y, [(0, 0.05), (0.03, 0.045), (0.05, 0.02), (0.2, 0.05), (0.24, 0.02)], 0.03, R.choice(((220, 176, 96), (200, 204, 210)))); x += 0.14
                else:                                                              # une montre debout sur son coussin
                    c, b, f = R.choice(((94, 52, 32), (190, 194, 200), (32, 34, 40), (212, 168, 98), (40, 58, 98))), R.uniform(0.05, 0.08), CADRANS[R.randrange(8)]; p.boite(x - 0.048, x + 0.048, y, y + b, 0.05, teinte(R, (206, 196, 178), 0.06)); p.boule(x, y + b + 0.085, 0.021, 0.1, 0.05, c, 0, 0.3)
                    p.boule(x, y + b + 0.09, 0.036, 0.036, 0.062, OR if c[0] > 200 or c[0] == 94 else ARGENT, 0, 0.3); p.boule(x, y + b + 0.09, 0.027, 0.027, 0.075, f[0], 0, 0.1, 1.5); [p.boule(x + 0.016 * math.sin(q) * v, y + b + 0.09 + 0.018 * math.cos(q) * v, 0.0055, 0.0055, 0.09, f[1]) for q in (f[3] * math.pi / 6, f[4] * math.pi / 30) for v in (0.3, 0.9)]; x += R.uniform(0.115, 0.15)
    def lampe(X, Y):
        v = np.where(X < M, 0.62 + 0.3 * np.exp(-((Y - 2.5) / 0.5) ** 2), 0.95 + 0.2 * np.exp(-((Y - 2.4) / 0.6) ** 2))
        for c, y in niches: v = v + 1.15 * np.exp(-(((X - c) / 0.44) ** 4) - ((Y - y) / 0.72) ** 4)
        for c in rayons: v = v + 0.5 * np.exp(-(((X - c) / 0.72) ** 6)) * (Y > 0.92) * (Y < 2.46) * (0.75 + 0.5 * (((Y - 0.95) / 0.38) % 1))
        return v
    A.fond(p.finir(lampe) * np.array((1.06, 1.0, 0.9)))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 512, 512, 640)))
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images du métier et ses petits métaux, dans une palette ou dans l'atelier d'un intérieur à part."""
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A
    for n, m in METAL.items(): x, l, y, long, _ = P.mat[n]; P.mat[n] = (x, l, y, long, True); P.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)
    _mur(A); [A.tuile('plateau-%d' % k, plateau(k), 0.6) for k in range(4)]; [A.tuile('cadran-%d' % k, cadran(k, 72 if k in PENDULES else 40), 0.55) for k in range(8)]
PENDULES = (0, 2, 7)                                                               # les cadrans que portent aussi les pendules murales, plus fins


# ---------------------------------------------------------------- l'éclat : la lumière des spots, en facettes
def luit(n, k=1.0, dur=1.0):
    """La lumière imposée à une facette tournée vers `n` : sombre de côté, un éclat franc vers les spots ; `dur` : 1 un métal, 0 un tissu."""
    n = np.asarray(n, float); n = n / (np.linalg.norm(n) + 1e-9); a, b = max(0.0, float(n @ (-0.33, 0.55, 0.77))), max(0.0, float(n @ (0.68, 0.7, 0.2))); return min(2.55, k * ((0.75 - 0.4 * dur) + (0.75 - 0.2 * dur) * a + dur * (1.7 * a ** 6 + 1.1 * b ** 10)))
def pan3(A, P, mat, n, k=1.0, dur=1.0): A.face(P, mat, n, k=luit(n, k, dur), u=[0, 0.01, 0.02] if len(P) == 3 and A.mat[mat][3] else None)
def poly(A, P, nom, UV, n):
    """Un polygone convexe pris dans une image de l'atlas, `UV` en parts (y vers le haut)."""
    P = [np.array(p, float) for p in P]
    if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), n) < 0: P, UV = P[::-1], UV[::-1]
    for i in range(1, len(P) - 1): A.face([P[0], P[i], P[i + 1]], (nom, (0, 0, 1, 1), False, [UV[0], UV[i], UV[i + 1]]), n)
def repere(axe, haut=(0, 0, 1)): w = np.array(axe, float); w /= np.linalg.norm(w); u = np.cross(w, haut); u /= np.linalg.norm(u); return u, np.cross(u, w), w      # (vers la droite de qui regarde l'axe de face, à un signe près ; vers le haut ; l'axe)
def cercle(C, axe, r, n, h=0.0, a0=0.0): u, v, w = repere(axe); return [np.array(C, float) + w * h + (u * math.cos(t) + v * math.sin(t)) * r for t in (a0 + 2 * math.pi * k / n for k in range(n))]
def anneaux(A, C, axe, profil, mat, n=12, k=1.0, dur=1.0):
    """Une forme tournée autour d'un axe quelconque : `profil` [(rayon, avancée)], du fond vers l'œil, facettes éclairées une à une."""
    w = np.array(axe, float) / np.linalg.norm(axe); C = np.array(C, float)
    for (r0, h0), (r1, h1) in zip(profil, profil[1:]):
        a, b = cercle(C, axe, r0, n, h0), cercle(C, axe, r1, n, h1)
        for i in range(n):
            j = (i + 1) % n; q = (a[i] + a[j]) / 2 - C - w * h0; e = q / (np.linalg.norm(q) + 1e-9) if r0 > 1e-5 else (b[i] + b[j]) / 2 - C - w * h1; e = e / (np.linalg.norm(e) + 1e-9); m = e * (h1 - h0) + w * (r0 - r1)
            P = [a[i], b[i], b[j]] if r0 < 1e-5 else [a[i], a[j], b[i]] if r1 < 1e-5 else [a[i], a[j], b[j], b[i]]; pan3(A, P, mat, m, k, dur)
def tube(A, pts, r, mat, n=4, ferme=False, k=1.0, dur=1.0, bouts=False):
    P = [np.array(p, float) for p in pts]; m = len(P); S = []; a = None
    for i in range(m):
        v = P[(i + 1) % m if ferme else min(m - 1, i + 1)] - P[(i - 1) % m if ferme else max(0, i - 1)]; v /= np.linalg.norm(v); a = np.cross(v, (0, 1, 0) if abs(v[1]) < 0.8 else (1, 0, 0)) if a is None else a - v * (a @ v); a = a / np.linalg.norm(a); b = np.cross(v, a); S.append([(P[i] + (a * math.cos(x) + b * math.sin(x)) * r, a * math.cos(x) + b * math.sin(x)) for x in (2 * math.pi * (j + 0.5) / n for j in range(n))])
    for i in range(m if ferme else m - 1):
        for j in range(n): F = [S[i][j], S[(i + 1) % m][j], S[(i + 1) % m][(j + 1) % n], S[i][(j + 1) % n]]; pan3(A, [f[0] for f in F], mat, np.mean([f[1] for f in F], 0), k, dur)
def pierre(A, C, r, mat, axe=(0, 1, 0.35), n=5, serti='c-or', k=1.0):
    """Une pierre taillée : la couronne en facettes inégalement éclairées, la table claire, un chaton."""
    C = np.array(C, float); w = np.array(axe, float) / np.linalg.norm(axe); a, b = cercle(C, axe, r, n, 0.0, 0.3), cercle(C, axe, r * 0.5, n, r * 0.45, 0.3 + math.pi / n); R = (2.4, 0.55, 1.5, 0.8, 2.0, 0.45, 1.2)
    if serti: c = cercle(C, axe, r * 1.16, n, -r * 0.3, 0.3); [pan3(A, [c[i], c[(i + 1) % n], a[(i + 1) % n], a[i]], serti, (c[i] + c[(i + 1) % n]) / 2 - C) for i in range(n)]
    for i in range(n): j = (i + 1) % n; A.face([a[i], a[j], b[i]], mat, w + (a[i] - C) / r, k=k * R[i % 7]); A.face([a[j], b[j], b[i]], mat, w + (a[j] - C) / r, k=k * R[(i + 3) % 7])
    for i in range(1, n - 1): A.face([b[0], b[i], b[i + 1]], mat, w, k=k * 1.9)
def perle(A, C, r, mat='c-perle', k=1.0):
    """Un grain rond de la taille d'un pixel ou deux : quatre facettes vers l'œil, l'éclat en haut à gauche."""
    x, y, z = C; o = (x, y + r * 0.9, z + r * 0.15); q = [(x - r, y, z), (x, y, z + r), (x + r, y, z), (x, y, z - r)]
    for i, v in enumerate((2.2, 1.5, 0.75, 0.95)): A.face([q[i], q[(i + 1) % 4], o], mat, (0, 1, 0), k=k * v)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
CORPS = ((0.0, 0.088, 0.055, 0.0), (0.05, 0.1, 0.062, 0.004), (0.115, 0.112, 0.06, 0.004), (0.155, 0.098, 0.05, 0.0), (0.182, 0.05, 0.04, -0.006), (0.215, 0.036, 0.034, -0.008), (0.3, 0.033, 0.031, -0.004))      # hauteur, demi-largeur, demi-profondeur, avancée
def peau(z, t, plus=0.0): H, W, D, Y = np.array(CORPS).T; w, d, y = (np.interp(z, H, q) for q in (W, D, Y)); return np.array((math.sin(t) * (w + plus), y + math.cos(t) * (d + plus), z))
def buste(mat, parure, t=1.0):
    """Un buste de présentation habillé, fermé tout autour, sur une galette dorée ; `parure(A)` le pare."""
    def f(A):
        T = [-1.75 + 0.5 * j for j in range(8)] + [2.7, 3.6]; n = len(T); T += [T[0] + 2 * math.pi]
        for i in range(len(CORPS) - 1):
            z0, z1 = CORPS[i][0], CORPS[i + 1][0]
            for j in range(n): a, b = T[j], T[j + 1]; P = [peau(z0, a), peau(z0, b), peau(z1, b), peau(z1, a)]; N = lambda x: (math.sin(x), math.cos(x), 0.9 if 2 <= i <= 3 else 0.1); A.face([p + (0, 0, 0.012) for p in P], mat, N((a + b) / 2), k=None, normales=[N(a), N(b), N(b), N(a)], u=[a * 0.1, b * 0.1, b * 0.1, a * 0.1] if A.mat[mat][3] else None)
        C = [peau(0.3, 2 * math.pi * j / 6) + (0, 0, 0.012) for j in range(6)]; A.face(C[:4], mat, (0, 0, 1)); A.face([C[3], C[4], C[5], C[0]], mat, (0, 0, 1)); A.tour(0, 0, 0, [(0.1, 0), (0.1, 0.012), (0.06, 0.012)], 'dorure', 10); parure(A)
    return f
def tour_de_cou(z0, chute, n, large=1.5, p=1.0): return [peau(z0 - chute * max(0, math.cos(t * math.pi / 2 / large)) ** p, t, 0.004) + (0, 0, 0.012) for t in np.linspace(-large, large, n)]
def riviere(A):
    """Un collier de diamants qui grossissent vers le milieu, un pendant d'émeraude."""
    P = tour_de_cou(0.205, 0.105, 19); [pierre(A, p, 0.0052 + 0.0034 * (1 - abs(i - 9) / 9), 'c-diamant', (p[0] * 5, 1, 0.3), 4, None, 1.1) if abs(i - 9) < 5 else perle(A, p, 0.0058, 'c-diamant', 0.9 + 0.25 * (i % 2)) for i, p in enumerate(P)]; pierre(A, P[9] + (0, 0.006, -0.026), 0.0165, 'c-emeraude', (0, 1, 0.2), 6, 'c-diamant')
def sautoir(A):
    """Une longue chaîne d'or et son médaillon, un rang court au-dessus."""
    for P, r in ((tour_de_cou(0.212, 0.15, 15, 1.45, 1.4), 0.004), (tour_de_cou(0.21, 0.075, 11, 1.5), 0.003)): tube(A, P, r, 'c-or', 3, k=1.25)
    C = peau(0.062, 0.0, 0.007); anneaux(A, C + (0, 0, -0.012), (0, 1, 0.1), [(0.02, 0), (0.021, 0.004), (0.016, 0.006), (0.0, 0.0045)], 'c-or', 10, 1.2); pierre(A, C + (0, 0.006, -0.012), 0.007, 'c-rubis', (0, 1, 0.1), 5, None)
def perles(A):
    """Deux rangs de perles, un fermoir de saphir."""
    for z, c, n, r in ((0.212, 0.062, 19, 0.0058), (0.208, 0.108, 23, 0.0066)): [perle(A, p, r * (0.8 + 0.3 * math.cos((i / (n - 1) - 0.5) * 3)), k=1.0 + 0.1 * (i % 3)) for i, p in enumerate(tour_de_cou(z, c, n))]
    pierre(A, peau(0.146, 0.0, 0.01) + (0, 0, 0.012), 0.011, 'c-saphir', (0, 1, 0.5), 6, 'c-diamant')
def plastron(A):
    """Un collier large en or, pampilles de rubis et de diamants."""
    P = tour_de_cou(0.206, 0.085, 13); tube(A, P, 0.0055, 'c-or', 4, k=1.2)
    for i in range(1, 12): c = 1 - abs(i - 6) / 7; r = 0.0055 + 0.004 * c; q = P[i] + (P[i][0] * 0.04, 0.004, -0.0035 - r); pierre(A, q, r, 'c-rubis' if i % 2 == 0 else 'c-diamant', (P[i][0] * 4, 1, 0.1), 5 if 3 < i < 9 else 4, 'c-or' if i % 2 == 0 else None)


def bague(A, C, r, metal, gem, a=0.0, taille=0.0062, haut=0.0):
    """Une bague passée autour d'un cône : l'anneau couché, à peine relevé devant, la pierre vers l'œil."""
    P = [np.array(C) + (r * math.cos(t), r * math.sin(t), haut * math.sin(t)) for t in np.linspace(-0.25, math.pi + 0.25, 7)]; tube(A, P, 0.0022, metal, 3, False, 1.25); pierre(A, np.array(C) + (r * math.sin(a), r * math.cos(a) + 0.003, haut + 0.002), taille, gem, (math.sin(a), 1, 0.35), 6, metal)
def cones(mat, jeu):
    """Trois ou quatre cônes à bagues, de tailles différentes, un peu en désordre."""
    def f(A):
        for x, y, h, metal, gem, a, t in jeu: A.tour(x, y, 0, [(0.019, 0), (0.0165, h * 0.4), (0.006, h * 0.94), (0, h)], mat, 9); z = h * 0.56; bague(A, (x, y, z), 0.0135, metal, gem, a, t, 0.003)
    return f
def montre(k, bracelet, boite, chaine=False, socle='c-ivoire', r=0.0225):
    """Une montre bouclée sur un C : le bracelet en boucle, la boîte, la lunette, la couronne, le cadran peint à son heure, tournée vers l'œil d'un passant."""
    def f(A):
        A.bloc(-0.026, 0.026, -0.035, 0.03, 0, 0.012, socle, 'fgdh'); ax = np.array((0, math.cos(0.42), math.sin(0.42))); u, up, w = repere(ax); C = np.array((0, 0.0, 0.066)); T = [math.radians(q) for q in (38, 68, 100, 135, 180, 225, 260, 292, 322)]
        Q = [C + up * 0.041 * math.sin(t) + w * 0.029 * math.cos(t) for t in T]; l = [0.0115 - 0.003 * abs(math.sin(t / 2)) ** 3 for t in T]; x = np.array((1.0, 0, 0))
        for i in range(len(T) - 1):
            m = (Q[i] + Q[i + 1]) / 2 - C; pan3(A, [Q[i] - x * l[i], Q[i] + x * l[i], Q[i + 1] + x * l[i + 1], Q[i + 1] - x * l[i + 1]], bracelet, m, 1.15 if chaine else 1.0, 0.9 if chaine else 0.25)
            if chaine and i in (0, 1, 6, 7): v = Q[i] * 0.5 + Q[i + 1] * 0.5 + m * 0.03; e = (Q[i + 1] - Q[i]) * 0.42; pan3(A, [v - e - x * l[i] * 0.42, v - e + x * l[i] * 0.42, v + e + x * l[i] * 0.42, v + e - x * l[i] * 0.42], bracelet, m, 1.5, 1.0)
        for g in (-1, 1): F = [q + x * g * 0.0085 for q in Q]; [A.face(F_, socle, (g, 0.1, 0), k=0.8) for F_ in ([F[0], F[2], F[4], F[6]], [F[0], F[6], F[8]])]
        O = C + w * 0.0235; anneaux(A, O, ax, [(r * 0.98, 0), (r * 1.05, 0.0065), (r * 0.84, 0.0105)], boite, 10, 1.2); D = cercle(O, ax, r * 0.88, 10, 0.0098); ca = [(0.5 + s * 0.485 * math.cos(2 * math.pi * i / 10), 0.5 + 0.485 * math.sin(2 * math.pi * i / 10)) for i in range(10) for s in (1 if u[0] > 0 else -1,)]; poly(A, D, 'cadran-%d' % k, ca, ax)
        c = O + x * r * 1.05 + w * 0.005; tube(A, [c, c + x * 0.004], 0.003, boite, 3, k=1.3)
    return f


def socle(l, p, h, mat, chant='dorure'):
    """Un cube de présentation : deux arêtes de laiton, fermé derrière."""
    def f(A): A.bloc(-l / 2, l / 2, -p / 2, p / 2, 0, h - 0.008, mat, 'fgda'); A.bloc(-l / 2 - 0.002, l / 2 + 0.002, -p / 2 - 0.002, p / 2 + 0.002, h - 0.008, h, chant, 'fgda'); A.plat(-l / 2 - 0.002, l / 2 + 0.002, -p / 2 - 0.002, p / 2 + 0.002, h, mat)
    return f
def gradin(mat):
    """Trois marches gainées pour ranger les montres, 0,84 m : 8, 16 et 24 cm."""
    def f(A):
        for i in range(3): d = 0.18 - 0.125 * i; z = 0.08 * (i + 1); A.pan(-0.42, 0.42, z - 0.08, z, d, mat, 0.45); A.plat(-0.42, 0.42, d - 0.125, d, z, mat, True, 0.45); [A.joue(g * 0.42, d - 0.125, d, 0, z, mat, g) for g in (-1, 1)]; A.pan(-0.42, 0.42, z - 0.006, z, d + 0.0015, 'dorure')
        A.pan(-0.42, 0.42, 0, 0.24, -0.195, mat, dos=True)
    return f
def presentoir(k, gemmes=()):
    """Un plateau penché vers la rue, garni : l'image donne le détail, quelques pierres en relief y accrochent l'œil en passant."""
    def f(A):
        a = 0.62; c, q = math.cos(a), math.sin(a); l, h = 0.28, 0.18; P = lambda x, y, e=0.0: (x - l / 2, 0.08 - y * c + e * q, 0.022 + y * q + e * c); n = (0, q, c)
        A.face([P(0, 0), P(l, 0), P(l, h), P(0, h)], ('plateau-%d' % k, (0, 0, 1, 1)), n); A.face([P(-0.004, -0.004, -0.018), P(l + 0.004, -0.004, -0.018), P(l + 0.004, -0.004, 0.004), P(-0.004, -0.004, 0.004)], 'dorure', (0, c, -q))
        for x, g in ((-0.004, -1), (l + 0.004, 1)): A.face([P(x, -0.004, -0.018), P(x, h + 0.004, -0.018), P(x, h + 0.004, 0.004), P(x, -0.004, 0.004)], 'dorure', (g, 0, 0)); A.face([P(x, 0, -0.018), (P(x, h, -0.018)[0], P(x, h, -0.018)[1], 0.0), P(x, h, -0.018)], 'velours', (g, 0, 0), u=[0, 0.1, 0.1])
        A.face([P(0, h + 0.004, 0.004), P(l, h + 0.004, 0.004), (l / 2, P(0, h)[1] - 0.004, 0), (-l / 2, P(0, h)[1] - 0.004, 0)], 'velours', (0, -1, 0)); [pierre(A, P(x, y, 0.004), r, m, (0, 1, 0.8), 5, None) for x, y, r, m in gemmes]
    return f
def potence(mat, tours):
    """Un boudin sur pied et ses bracelets : joncs lisses, tennis de pierres, gourmettes."""
    def f(A):
        A.tour(0, 0, 0, [(0.05, 0), (0.05, 0.01), (0.008, 0.016), (0.008, 0.1)], 'dorure', 10); r = 0.027; n = 10
        for i in range(n - 3): a, b = 2 * math.pi * (i - 3) / n, 2 * math.pi * (i - 2) / n; N = lambda x: (0, math.cos(x), math.sin(x)); P = lambda x, s: (s, r * math.cos(x), 0.125 + r * math.sin(x)); A.face([P(a, -0.13), P(a, 0.13), P(b, 0.13), P(b, -0.13)], mat, N((a + b) / 2), normales=[N(a), N(a), N(b), N(b)])
        for g in (-1, 1): anneaux(A, (0.13 * g, 0, 0.125), (g, 0, 0), [(r, 0), (r * 0.9, 0.006), (0, 0.007)], 'c-or', 10)
        for s, metal, genre, e in tours:
            c = np.array((s, 0, 0.125 - 0.004)); R_ = r + 0.006; T = [c + (0.004 * math.sin(3 * s + t), R_ * math.cos(t), R_ * 1.12 * math.sin(t) - 0.003) for t in np.linspace(-1.5, 2.2, 7)]
            if genre == 'jonc': tube(A, T, e, metal, 3, False, 1.2)
            else: tube(A, T, 0.002, metal, 3, False, 1.2); [pierre(A, T[i], e, genre, (0, *(T[i] - c)[1:]), 4, None, 1.1) for i in range(1, 6)]
    return f
def ecrin(mat, gem, metal='c-or'):
    """Un écrin ouvert, le couvercle doublé de satin, une bague debout dans sa fente."""
    def f(A):
        A.bloc(-0.034, 0.034, -0.03, 0.03, 0, 0.026, mat, 'fgda'); A.plat(-0.034, 0.034, -0.03, 0.03, 0.026, 'c-blanc'); A.bloc(-0.0345, 0.0345, -0.03, 0.0308, 0.022, 0.0255, 'c-or', 'fgd', k=1.4)
        A.face([(-0.034, -0.03, 0.027), (0.034, -0.03, 0.027), (0.034, -0.046, 0.082), (-0.034, -0.046, 0.082)], 'c-blanc', (0, 1, 0.3)); A.face([(-0.036, -0.045, 0.026), (0.036, -0.045, 0.026), (0.036, -0.062, 0.084), (-0.036, -0.062, 0.084)], mat, (0, -1, -0.3)); A.face([(-0.036, -0.046, 0.084), (0.036, -0.046, 0.084), (0.036, -0.062, 0.084), (-0.036, -0.062, 0.084)], mat, (0, 0, 1)); [A.face([(g * 0.036, -0.03, 0.026), (g * 0.036, -0.046, 0.084), (g * 0.036, -0.062, 0.084), (g * 0.036, -0.046, 0.026)], mat, (g, 0, 0)) for g in (-1, 1)]
        tube(A, [(0.0115 * math.cos(t), 0.002, 0.03 + 0.0125 * math.sin(t)) for t in np.linspace(-0.2, math.pi + 0.2, 8)], 0.002, metal, 4, k=1.3); pierre(A, (0, 0.004, 0.046), 0.0075, gem, (0, 1, 0.6), 6, metal)
    return f
def boucles(A):
    """Une paire de pendants d'oreilles sur une petite plaque de velours debout."""
    A.bloc(-0.045, 0.045, -0.02, 0.008, 0, 0.012, 'dorure', 'fgdh'); A.face([(-0.04, 0.0, 0.012), (0.04, 0.0, 0.012), (0.034, -0.012, 0.125), (-0.034, -0.012, 0.125)], 'velours', (0, 1, 0.1)); A.face([(-0.04, -0.004, 0.012), (0.04, -0.004, 0.012), (0.034, -0.016, 0.125), (-0.034, -0.016, 0.125)], 'velours', (0, -1, 0)); A.face([(-0.034, -0.012, 0.125), (0.034, -0.012, 0.125), (0.034, -0.016, 0.125), (-0.034, -0.016, 0.125)], 'velours', (0, 0, 1))
    for g in (-1, 1): x = 0.018 * g; pierre(A, (x, -0.004, 0.102), 0.0055, 'c-diamant', n=5); tube(A, [(x, -0.002, 0.096), (x, 0.002, 0.063)], 0.0014, 'c-or', 3, k=1.4); pierre(A, (x, 0.003, 0.056), 0.0092, 'c-saphir', n=6, serti='c-diamant')


def lustre(A):
    """Un lustre de laiton à six bras, abat-jour clairs, pampilles taillées ; posé à z = 2,0, sa tige finit au plafond de 2,95."""
    A.tour(0, 0, 0.0, [(0, 0.0), (0.035, 0.03), (0.012, 0.09), (0.045, 0.16), (0.012, 0.25), (0.01, HAUT - 2.0 - 0.04), (0.06, HAUT - 2.0)], 'dorure', 8); R = random.Random(6)
    for i in range(6):
        a = 2 * math.pi * (i + 0.5) / 6; c, q = math.cos(a), math.sin(a); tube(A, [(r * c, r * q, z) for r, z in ((0.03, 0.12), (0.13, 0.04), (0.23, 0.06), (0.26, 0.13))], 0.0065, 'dorure', 3); x, y = 0.26 * c, 0.26 * q
        A.tour(x, y, 0.13, [(0.028, 0), (0.008, 0.012), (0.008, 0.045)], 'dorure', 5); A.tour(x, y, 0.17, [(0.055, 0), (0.034, 0.08)], 'lumiere', 8, k=2.5); A.tour(x, y, 0.172, [(0, 0.0), (0.054, 0)], 'lumiere', 8, k=2.6)
        for t, z in ((1.0, 0.115), (0.52, 0.045)): h = R.uniform(0.045, 0.06); X, Y = x * t, y * t; K = [2.4, 0.7, 1.7, 0.9]; F = [(X + 0.011 * math.cos(b), Y + 0.011 * math.sin(b), z - h * 0.6) for b in (0.4, 1.97, 3.54, 5.11)]; [(A.face([F[j], F[(j + 1) % 4], (X, Y, z)], 'c-diamant', (F[j][0] + F[(j + 1) % 4][0] - 2 * X, F[j][1] + F[(j + 1) % 4][1] - 2 * Y, 0.1), k=K[(i + j) % 4]), A.face([F[j], F[(j + 1) % 4], (X, Y, z - h)], 'c-diamant', (F[j][0] + F[(j + 1) % 4][0] - 2 * X, F[j][1] + F[(j + 1) % 4][1] - 2 * Y, -0.1), k=K[(i + j + 2) % 4])) for j in range(4)]
def rampe(A):
    """Le rail de spots au-dessus de la vitrine, 0,9 m ; posé à z = 2,5."""
    A.bloc(-0.45, 0.45, -0.012, 0.012, 0.1, 0.12, 'c-noir', 'fgdab')
    for i in range(3): x = -0.32 + 0.32 * i; ax = (0.12 * (i - 1), 0.25, -1); C = np.array((x, 0, 0.06)); tube(A, [(x, 0, 0.1), (x, 0, 0.06)], 0.005, 'c-noir', 3); anneaux(A, C, ax, [(0.0, -0.03), (0.026, -0.022), (0.028, 0.055)], 'c-argent', 7, 0.8); anneaux(A, C, ax, [(0.028, 0.055), (0, 0.045)], 'lumiere', 7, 2.6, 0)
def suspension(A):
    """Une cloche de laiton claire en dessous : la boutique simple ; posée à z = 2,1, son fil finit au plafond de 2,95."""
    tube(A, [(0, 0, 0.17), (0, 0, HAUT - 2.1)], 0.004, 'c-noir', 3); A.tour(0, 0, 0, [(0.12, 0), (0.11, 0.05), (0.05, 0.13), (0.014, 0.17)], 'dorure', 11); A.tour(0, 0, 0.004, [(0, 0.02), (0.117, 0)], 'lumiere', 11, k=2.6)
def fauteuil(A):
    """Le fauteuil cabriolet du client : assise bombée, dossier en gondole, pieds de bois ; le dossier est vers la rue (`d` > 0)."""
    z = 0.44; n = 9
    for x, y in ((-0.2, 0.18), (0.2, 0.18), (-0.21, -0.2), (0.21, -0.2)): A.tour(x, y, 0, [(0.012, 0), (0.021, 0.33)], 'acajou', 5)
    A.bloc(-0.25, 0.25, -0.24, 0.22, 0.32, 0.36, 'acajou', 'fgda'); A.tour(0, -0.01, 0.35, [(0.275, 0), (0.285, 0.05), (0.24, 0.1), (0, 0.115)], 'velours', 14)
    for i in range(n):
        a, b = (-0.35 + (math.pi + 0.7) * q / n for q in (i, i + 1)); H = lambda t: z + 0.14 + 0.28 * max(0, math.sin(t)) ** 0.8; P = lambda t, r, h: (r * math.cos(t), r * math.sin(t) - 0.02, h); N = lambda t, g: (g * math.cos(t), g * math.sin(t), 0.1)
        for r, g in ((0.3, 1), (0.25, -1)): A.face([P(a, r, 0.38), P(b, r, 0.38), P(b, r + 0.012 * g, H(b)), P(a, r + 0.012 * g, H(a))], 'velours', N((a + b) / 2, g), normales=[N(a, g), N(b, g), N(b, g), N(a, g)])
        A.face([P(a, 0.312, H(a)), P(b, 0.312, H(b)), P(b, 0.238, H(b)), P(a, 0.238, H(a))], 'acajou', (0, 0, 1))
def bureau(A):
    """La table de vente, 1,15 m : plateau de cuir vert cerclé de laiton, tiroirs, pieds fuselés, un plateau de velours et une loupe."""
    h = 0.76; A.bloc(-0.57, 0.57, -0.3, 0.3, h - 0.03, h, 'acajou', 'fgdah', 0.5); A.plat(-0.5, 0.5, -0.24, 0.24, h + 0.002, 'velours'); A.bloc(-0.53, 0.53, -0.27, 0.27, h - 0.14, h - 0.03, 'acajou', 'fgda')
    for x in (-0.35, 0.0, 0.35): E.panneau(A, x - 0.165, x + 0.165, h - 0.13, h - 0.04, 0.281, 'acajou', 0.008, 0.012); A.bloc(x - 0.03, x + 0.03, 0.281, 0.294, h - 0.09, h - 0.08, 'dorure', 'fgdhb')
    for x in (-0.49, 0.49):
        for y in (-0.23, 0.23): A.tour(x, y, 0, [(0.014, 0), (0.016, 0.05), (0.03, h - 0.14)], 'acajou', 5); A.tour(x, y, 0, [(0.018, 0), (0.018, 0.045)], 'dorure', 5)
    A.moulure(-0.572, 0.572, [(0.3, h - 0.02), (0.306, h - 0.015), (0.306, h - 0.006), (0.3, h - 0.002)], 'dorure'); A.face([(-0.14, 0.1, h + 0.012), (0.14, 0.1, h + 0.012), (0.14, -0.08, h + 0.012), (-0.14, -0.08, h + 0.012)], ('plateau-3', (0, 0, 1, 1)), (0, 0, 1)); A.bloc(-0.145, 0.145, -0.085, 0.105, h, h + 0.011, 'dorure', 'fgda')
def miroir(A):
    """Le miroir ovale du comptoir, sur pied : glace grise et son reflet en biais, cerclage doré, tourné vers la rue."""
    A.tour(0, 0, 0, [(0.075, 0), (0.07, 0.012), (0.012, 0.025), (0.009, 0.1)], 'dorure', 10); N = 12; O = lambda t, r, y: (0.1 * r * math.cos(t), y - 0.03 * math.sin(t), 0.24 + 0.14 * r * math.sin(t)); T = [2 * math.pi * i / N for i in range(N)]
    for i in range(N): a, b = T[i], T[(i + 1) % N]; m = (a + b) / 2; pan3(A, [O(a, 1, 0.01), O(b, 1, 0.01), O(b, 0.9, 0.016), O(a, 0.9, 0.016)], 'c-or', (math.cos(m) * 0.6, 1, math.sin(m) * 0.6), 1.1); pan3(A, [O(a, 1, 0.01), O(b, 1, 0.01), O(b, 1, -0.01), O(a, 1, -0.01)], 'c-or', (math.cos(m), 0, math.sin(m))); A.face([O(a, 1, -0.01), O(b, 1, -0.01), (0, -0.01, 0.24)], 'c-noir', (0, -1, 0)); A.face([O(a, 0.9, 0.013), O(b, 0.9, 0.013), (0, 0.013, 0.24)], 'c-glace', (0, 1, 0), k=(0.55, 0.75, 1.5, 1.9, 1.2, 0.8, 0.6)[i % 7])
def pendule(k, cercle_, r):
    """Une pendule ronde au mur (`d` = 0 : le mur), son cadran à 30 cm et son heure à elle."""
    def f(A):
        anneaux(A, (0, 0, 0), (0, 1, 0), [(r, 0), (r * 1.03, 0.04), (r * 0.88, 0.048)], cercle_, 18, 1.0, 0.8 if cercle_[0] == 'c' else 0.3); D = cercle((0, 0, 0), (0, 1, 0), r * 0.91, 18, 0.0465); u = repere((0, 1, 0))[0][0]; poly(A, D, 'cadran-%d' % k, [(0.5 + (0.49 if u > 0 else -0.49) * math.cos(2 * math.pi * i / 18), 0.5 + 0.49 * math.sin(2 * math.pi * i / 18)) for i in range(18)], (0, 1, 0))
    return f
def applique(A):
    """Une applique de laiton, abat-jour clair, le dos au mur (`d` = 0 : le mur)."""
    A.bloc(-0.03, 0.03, 0, 0.012, -0.11, 0.07, 'dorure', 'fgdhb'); tube(A, [(0, 0.01, -0.06), (0, 0.07, -0.08), (0, 0.095, -0.03), (0, 0.095, 0.03)], 0.007, 'dorure', 4); A.tour(0, 0.095, 0.02, [(0.075, 0), (0.05, 0.13)], 'lumiere', 10, k=2.3); A.tour(0, 0.095, 0.022, [(0, 0), (0.073, 0)], 'lumiere', 10, k=2.6); A.tour(0, 0.095, 0.148, [(0.05, 0), (0, 0)], 'lumiere', 10, k=2.6)
def rideau(A):
    """Un pan de rideau de velours, 0,46 m, de la tringle au sol, retenu à mi-hauteur par une embrasse ; fermé derrière."""
    n = 14; R = random.Random(2); J = [R.uniform(-0.006, 0.006) for _ in range(n + 1)]; Z = (0.0, 0.5, 1.12, 1.3, 1.9, 2.5); W = (0.36, 0.33, 0.2, 0.24, 0.4, 0.46)
    def pt(i, j): f = i / n; w = W[j]; return (-0.23 + w * f + J[i] * (j > 0), (0.034 if i % 2 else -0.028) * (0.55 if j in (2, 3) else 1.0) + J[i], Z[j])
    for j in range(5):
        for i in range(n): A.face([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], 'velours', (0.75 if i % 2 else -0.75, 1, 0), k=None, u=[Z[j], Z[j], Z[j + 1], Z[j + 1]])
        A.face([(-0.23, -0.04, Z[j]), (-0.23 + W[j], -0.04, Z[j]), (-0.23 + W[j + 1], -0.04, Z[j + 1]), (-0.23, -0.04, Z[j + 1])], 'velours', (0, -1, 0))
    A.moulure(-0.235, -0.02, [(0.034, 1.14), (0.052, 1.17), (0.052, 1.2), (0.034, 1.23)], 'dorure'); tube(A, [(-0.27, 0, 2.52), (0.27, 0, 2.52)], 0.014, 'dorure', 6)
def orchidee(A):
    """Une orchidée blanche en pot : deux hampes arquées, des fleurs à cinq pétales, trois feuilles."""
    A.tour(0, 0, 0, [(0.045, 0), (0.06, 0.09), (0.052, 0.09), (0, 0.082)], 'c-blanc', 10); R = random.Random(8)
    for a, l in ((0.5, 0.13), (2.4, 0.15), (4.1, 0.12)): c, q = math.cos(a), math.sin(a); A.face([(0, 0, 0.085), (l * 0.6 * c - 0.02 * q, l * 0.6 * q + 0.02 * c, 0.125), (l * c, l * q, 0.1), (l * 0.6 * c + 0.02 * q, l * 0.6 * q - 0.02 * c, 0.125)], 'c-feuille', (0, 0.3, 1))
    for g, h in ((-1, 0.4), (1, 0.33)):
        P = [(g * 0.09 * t ** 2 * 1.6, 0.02 * t, 0.085 + h * math.sin(1.75 * t) / math.sin(1.57)) for t in np.linspace(0, 1, 6)]; tube(A, P, 0.0025, 'c-feuille', 3, k=0.9, dur=0.2)
        for i, t in enumerate((0.55, 0.72, 0.88, 1.0)):
            x, y, z = (g * 0.144 * t ** 2 + R.uniform(-0.01, 0.01), 0.035 + R.uniform(0, 0.02), 0.085 + h * math.sin(1.75 * t) - 0.012); b = R.uniform(0, 1); r = R.uniform(0.026, 0.034); o = (x, y - 0.006, z)
            for j in range(5): a0 = b + 2 * math.pi * j / 5; e = lambda q, s: (x + s * r * math.cos(q), y + 0.004 * s, z + s * r * math.sin(q)); A.face([o, e(a0 - 0.5, 0.75), e(a0, 1.0), e(a0 + 0.5, 0.75)], 'c-blanc' if g < 0 else 'c-petale', (0.4 * math.cos(a0), 1, 0.4 * math.sin(a0) + 0.2), k=1.2 + 0.35 * math.sin(a0)); 
            A.face([(x - 0.006, y + 0.006, z), (x + 0.006, y + 0.006, z), (x, y + 0.008, z - 0.012)], 'c-rubis', (0, 1, 0), k=1.6)
def colonne(A, bois='acajou'):
    """Une vitrine haute sur pied, 0,5 × 0,4 × 1,9 m : socle, montants de laiton, tablettes de verre éclairées, bijoux et montres dessus ; se voit de tous les côtés."""
    A.bloc(-0.25, 0.25, -0.2, 0.2, 0, 0.72, bois, 'fgda'); E.panneau(A, -0.22, 0.22, 0.08, 0.68, 0.212, bois, 0.01, 0.03); A.plat(-0.25, 0.25, -0.2, 0.2, 0.72, 'suede', k=2.0); A.bloc(-0.26, 0.26, -0.21, 0.21, 1.84, 1.92, bois, 'fgdah'); A.plat(-0.24, 0.24, -0.19, 0.19, 1.838, 'lumiere', False, k=2.6)
    for x in (-0.243, 0.243):
        for y in (-0.193, 0.193): A.bloc(x - 0.007, x + 0.007, y - 0.007, y + 0.007, 0.72, 1.84, 'dorure', 'fgda')
    for z in (1.1, 1.46): A.plat(-0.236, 0.236, -0.186, 0.186, z, 'c-glace', k=1.25); A.pan(-0.236, 0.236, z - 0.008, z, 0.186, 'c-glace', k=2.0); [A.joue(g * 0.236, -0.186, 0.186, z - 0.008, z, 'c-glace', g, k=1.7) for g in (-1, 1)]; A.plat(-0.236, 0.236, -0.186, 0.186, z - 0.008, 'c-glace', False, k=0.8)
    for x, y, z, h, k in ((-0.12, 0.02, 0.72, 0.07, 0), (0.11, -0.03, 0.72, 0.12, 2), (0.0, 0.0, 1.1, 0.05, 3)):
        l = 0.095; A.bloc(x - l, x + l, y - 0.06, y + 0.06, z, z + h, 'velours', 'gda', k=0.9); A.face([(x - l, y + 0.09, z), (x + l, y + 0.09, z), (x + l, y - 0.05, z + h + 0.07), (x - l, y - 0.05, z + h + 0.07)], ('plateau-%d' % k, (0.04, 0.04, 0.72, 0.96)), (0, 1, 0.8)); A.face([(x - l, y - 0.06, z), (x + l, y - 0.06, z), (x + l, y - 0.05, z + h + 0.07), (x - l, y - 0.05, z + h + 0.07)], 'velours', (0, -1, 0), k=0.8)
    for x, g in ((-0.13, 'c-saphir'), (0.0, 'c-diamant'), (0.13, 'c-rubis')): A.tour(x, 0, 1.46, [(0.034, 0), (0.026, 0.09), (0, 0.13)], 'c-ivoire', 7, k=1.5); bague(A, (x, 0, 1.53), 0.031, 'c-or', g, 0.0, 0.013)


def retourne(f):
    """La même pièce murale, dessinée face au mur : posée à 180° elle montre sa face à la rue avec la normale vers le fond, ce que demande une façade au soleil (B1087)."""
    def g(A):
        n = len(A.F); f(A); o = np.array(A.poses[A.pose][1:4], float) if A.pose is not None else np.zeros(3)
        for i in range(n, len(A.F)): P, N, *r = A.F[i]; P, N = np.array(P, float), np.array(N, float); P[:, :2] = 2 * o[:2] - P[:, :2]; N[:, :2] *= -1; A.F[i] = (P, N, *r)
    return g
PIECES = {
    'buste-emeraude': buste('velours', riviere), 'buste-or': buste('c-marine', sautoir), 'buste-perles': buste('c-ivoire', perles), 'buste-rubis': buste('suede', plastron),
    'cones-1': cones('c-ivoire', ((-0.05, 0.0, 0.075, 'c-or', 'c-diamant', 0.2, 0.0072), (0.005, 0.025, 0.056, 'c-argent', 'c-saphir', -0.3, 0.0062), (0.052, -0.01, 0.088, 'c-rosat', 'c-rubis', 0.0, 0.0066))),
    'cones-2': cones('velours', ((-0.042, 0.015, 0.06, 'c-argent', 'c-diamant', 0.3, 0.008), (0.012, -0.012, 0.092, 'c-or', 'c-emeraude', -0.1, 0.0074), (0.056, 0.02, 0.066, 'c-or', 'c-perle', 0.2, 0.007))),
    'plateau-bagues': presentoir(0, tuple((x, y, 0.0052, m) for (x, y), m in zip(((0.022, 0.0375), (0.09, 0.0785), (0.193, 0.0375), (0.158, 0.1195), (0.26, 0.1605), (0.056, 0.1605)), ('c-diamant', 'c-rubis', 'c-saphir', 'c-diamant', 'c-emeraude', 'c-diamant')))),
    'plateau-montres': presentoir(1), 'plateau-pendentifs': presentoir(2), 'plateau-joncs': presentoir(3),
    'montre-cuir': montre(0, 'c-noir', 'c-or'), 'montre-acier': montre(1, 'c-argent', 'c-argent', True, 'c-noir', 0.0238), 'montre-sport': montre(2, 'c-marine', 'c-argent', False, 'c-ivoire', 0.0245), 'montre-doree': montre(3, 'c-or', 'c-or', True, 'c-blanc', 0.0205),
    'montre-verte': montre(4, 'cuir', 'c-or', False, 'c-ivoire', 0.0225), 'montre-rose': montre(5, 'c-petale', 'c-rosat', False, 'c-blanc', 0.019), 'montre-sobre': montre(6, 'cuir', 'c-argent', False, 'c-noir', 0.0215), 'montre-claire': montre(7, 'c-blanc', 'c-argent', True, 'c-ivoire', 0.0225),
    'socle-1': socle(0.24, 0.2, 0.1, 'velours'), 'socle-2': socle(0.22, 0.2, 0.2, 'velours'), 'socle-3': socle(0.2, 0.18, 0.32, 'velours'), 'socle-clair-1': socle(0.3, 0.2, 0.09, 'c-blanc'), 'socle-clair-2': socle(0.24, 0.2, 0.19, 'c-blanc'), 'socle-clair-3': socle(0.2, 0.18, 0.3, 'c-blanc'),
    'gradin-velours': gradin('velours'), 'gradin-suede': gradin('suede'), 'potence-1': potence('c-ivoire', ((-0.095, 'c-or', 'jonc', 0.0042), (-0.05, 'c-argent', 'c-diamant', 0.0062), (0.0, 'c-rosat', 'jonc', 0.0034), (0.048, 'c-or', 'c-emeraude', 0.0062), (0.098, 'c-or', 'jonc', 0.0055))),
    'potence-2': potence('velours', ((-0.09, 'c-argent', 'jonc', 0.005), (-0.03, 'c-or', 'c-rubis', 0.006), (0.03, 'c-or', 'jonc', 0.0036), (0.09, 'c-argent', 'c-saphir', 0.0064))),
    'ecrin-bleu': ecrin('c-marine', 'c-diamant', 'c-argent'), 'ecrin-rouge': ecrin('c-rubis', 'c-saphir'), 'boucles': boucles,
    'lustre': lustre, 'rampe': rampe, 'suspension': suspension, 'fauteuil': fauteuil, 'bureau': bureau, 'miroir': miroir, 'rideau': rideau, 'orchidee': orchidee, 'colonne': colonne, 'colonne-claire': lambda A: colonne(A, 'laque'),
    'pendule-1': pendule(0, 'acajou', 0.17), 'pendule-2': pendule(2, 'c-argent', 0.13), 'pendule-3': pendule(7, 'c-or', 0.21), 'applique': applique}
MURALES = ('pendule-1', 'pendule-2', 'pendule-3', 'applique')
PIECES.update({n + '-soleil': retourne(PIECES[n]) for n in MURALES})


# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'fauteuil': (0, -1)}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
EN_LAIR = ('rampe',)  # la sonde : le rail tient au linteau
MODELE = [
    ('socle-3', 0.5, -0.5, ETAL), ('buste-emeraude', 0.5, -0.5, ETAL + 0.32), ('socle-2', 0.9, -0.42, ETAL), ('buste-perles', 0.9, -0.42, ETAL + 0.2), ('socle-1', 1.3, -0.4, ETAL), ('buste-or', 1.3, -0.4, ETAL + 0.1), ('cones-1', 0.7, -0.2, ETAL), ('cones-2', 1.12, -0.2, ETAL), ('potence-1', 1.7, -0.32, ETAL), ('plateau-bagues', 2.08, -0.28, ETAL), ('buste-rubis', 2.4, -0.48, ETAL),
    ('gradin-velours', 3.0, -0.42, ETAL), ('gradin-suede', 4.0, -0.42, ETAL), *[(n, 2.72 + 0.18 * i, -0.3, ETAL + 0.08) for i, n in enumerate(('montre-cuir', 'montre-acier', 'montre-sport', 'montre-doree'))], *[(n, 3.72 + 0.18 * i, -0.42, ETAL + 0.16) for i, n in enumerate(('montre-verte', 'montre-rose', 'montre-sobre', 'montre-claire'))],
    ('potence-2', 4.72, -0.32, ETAL), ('plateau-montres', 5.1, -0.28, ETAL), ('socle-clair-3', 7.2, -0.5, ETAL), ('socle-clair-2', 7.5, -0.42, ETAL), ('socle-clair-1', 7.9, -0.42, ETAL), ('plateau-pendentifs', 7.9, -0.42, ETAL + 0.09), ('plateau-joncs', 7.5, -0.42, ETAL + 0.19), ('ecrin-bleu', 7.2, -0.5, ETAL + 0.3), ('ecrin-rouge', 2.3, -0.2, ETAL), ('boucles', 7.25, -0.2, ETAL),
    ('lustre', 1.6, -1.6, 2.0), ('rampe', 1.5, -0.3, 2.5), ('rampe', 4.0, -0.3, 2.5), ('suspension', 4.4, -1.5, 2.1), ('suspension', 6.0, -1.5, 2.1), ('bureau', 1.6, -1.75, SOL), ('fauteuil', 1.3, -1.2, SOL), ('miroir', 4.0, -1.95, COMPTOIR), ('orchidee', 5.4, -1.95, COMPTOIR), ('rideau', 0.4, -2.85, SOL), ('colonne', 6.6, -1.5, SOL), ('colonne-claire', 7.5, -1.5, SOL),
    ('pendule-1', 7.0, -PROF + 0.004, 1.9), ('pendule-2', 7.45, -PROF + 0.004, 2.1), ('pendule-3', 7.9, -PROF + 0.004, 1.85), ('applique', 6.6, -PROF + 0.004, 1.9), *[(n + '-soleil', s, -PROF + 0.004, z, 180) for n, s, z in (('pendule-1', 7.0, 1.9), ('pendule-2', 7.45, 2.1), ('pendule-3', 7.9, 1.85), ('applique', 6.6, 1.9))]]


# ---------------------------------------------------------------- l'adresse
def salle(A, etals=(), comptoirs=(), dossiers=(), style='feutre', depart=0.0, cotes=True, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes, dans l'un des deux `STYLES`. `etals` [(s0, s1)] : les tables de vitrine, au ras des glaces, dessus à `ETAL` ; `dossiers`
    [(s0, s1, z)] : un écran tendu derrière un étal, jusqu'à la hauteur `z` ; `comptoirs` [(s0, s1)] : vitrines-comptoirs éclairées, dessus à `COMPTOIR`.
    Le mur peint fait le tour (murs de côté compris, sauf `cotes=False` : murs unis, à garnir de pendules), à l'échelle, lu depuis `depart` dans la part du style, en aller et retour."""
    S = STYLES[style]; s0, s1 = 0.06, A.L - 0.06; m0, m1 = S['mur']; y = (haut - SOL) / HAUTEUR
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    with A.dedans():
        A.part = 'sol'; A.plat(s0, s1, -prof, -0.07, SOL, S['sol'], True, 0.75); A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-blanc', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True)
        for h, d, e in ((haut - 0.09, 0.05, 0.05), (haut - 0.05, 0.1, 0.05)): A.moulure(s0, s1, [(-prof + d - 0.05, h), (-prof + d, h + e)], 'laque', fin=2.0)
        def pose(run, l, place, n):
            """Le mur peint sur `l` m, à partir du point `run` du tour de la pièce."""
            x, w = 0.0, m1 - m0
            while x < l - 1e-6:
                k, v = divmod(run + x, w); k, v = (k + 1, 0.0) if w - v < 1e-9 else (k, v); q = min(w - v, l - x); a, b = (v, v + q) if k % 2 == 0 else (w - v, w - v - q); P, Q = place(x), place(x + q); A.face([(*P, SOL), (*Q, SOL), (*Q, haut), (*P, haut)], ('fond', ((m0 + a) / MUR, 0, (m0 + b) / MUR, y)), n); x += q
        r = depart + 4 * (m1 - m0); c = prof - 0.07; pose(r, s1 - s0, lambda x: (s0 + x, -prof), (0, 1, 0))
        if cotes: pose(r - c, c, lambda x: (s0, -0.07 - x), (1, 0, 0)); pose(r + s1 - s0, c, lambda x: (s1, -prof + x), (-1, 0, 0))
        else:
            for x, g in ((s0, 1), (s1, -1)): A.joue(x, -prof, -0.07, SOL, haut, 'laque', g, 0.75); A.bloc(*sorted((x, x + 0.015 * g)), -prof, -0.07, SOL, SOL + 0.12, S['joue'], 'dh' if g > 0 else 'gh', 1.5); A.bloc(*sorted((x, x + 0.02 * g)), -prof, -0.07, 0.96, 1.0, 'laque', 'dh' if g > 0 else 'gh', 1.5)
        for a, b in etals: etal(A, a, b, S)
        for a, b, z in dossiers: dossier(A, a, b, z, S)
        for i, (a, b) in enumerate(comptoirs): comptoir(A, a, b, S, i)
def etal(A, a, b, S):
    """La table de vitrine : caissons vers la rue, tapis de velours ou de daim, chant de laiton."""
    A.part = 'etal'; z = ETAL; m = S['etal']; n = max(1, round((b - a) / 0.75)); w = (b - a) / n; [E.panneau(A, a + w * k, a + w * (k + 1), SOL, z - 0.03, -0.1, m, 0.014, 0.05) for k in range(n)]; A.moulure(a, b, [(-0.1, z - 0.03), (-0.088, z - 0.026), (-0.088, z - 0.004), (-0.1, z)], 'dorure', fin=1.2)
    A.plat(a, b, -0.76, -0.1, z, S['tapis'], True, 0.55); A.pan(a, b, SOL, z, -0.76, m, 1.5, dos=True); [A.joue(x, -0.76, -0.1, SOL, z, m, g) for x, g in ((a, -1), (b, 1))]
def dossier(A, a, b, z, S):
    """L'écran derrière l'étal : tissu tendu en côtes verticales, cadre de bois, filet doré en haut."""
    A.part = 'dossier'; d = -0.77; n = max(2, round((b - a) / 0.3)); w = (b - a) / n; t = S['ecran']
    for k in range(n):
        x, m, y = a + w * k, a + w * (k + 0.5), a + w * (k + 1)
        for p, q, d0, d1, g in ((x, m, d, d + 0.022, -1), (m, y, d + 0.022, d, 1)): A.face([(p, d0, ETAL), (q, d1, ETAL), (q, d1, z), (p, d0, z)], t, (0.25 * g, 1, 0), 0.4)
    A.bloc(a - 0.02, b + 0.02, d - 0.03, d + 0.03, z, z + 0.035, S['etal'], 'fgdha', 1.2); A.pan(a - 0.02, b + 0.02, z + 0.012, z + 0.022, d + 0.032, 'dorure', 1.2); A.pan(a, b, ETAL, z, d - 0.028, S['etal'], 1.5, dos=True); [A.bloc(x - 0.02, x + 0.02, d - 0.03, d + 0.035, ETAL, z, S['etal'], 'fgd') for x in (a, b)]
def comptoir(A, a, b, S, i=0):
    """Une vitrine-comptoir : soubassement à caissons, cage de laiton éclairée du dedans, plateaux garnis sur leur velours, dessus de verre, reflet sur la glace."""
    A.part = 'comptoir'; m = S['bar']; d, f, z0, z1 = -1.6, -2.1, 0.66, COMPTOIR; n = max(1, round((b - a) / 0.8)); w = (b - a) / n
    [E.panneau(A, a + w * k, a + w * (k + 1), SOL + 0.08, z0 - 0.03, d, m, 0.016, 0.05) for k in range(n)]; A.pan(a, b, SOL, SOL + 0.08, d - 0.02, m); A.moulure(a, b, [(d, z0 - 0.03), (d + 0.012, z0 - 0.025), (d + 0.012, z0), (d - 0.01, z0)], 'dorure', fin=1.5)
    [A.joue(x, f, d, SOL, z0, m, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, z0, z1 - 0.03, f + 0.02, S['tapis'], k=1.5); A.plat(a, b, f, d - 0.01, z0, S['tapis'], k=1.7); A.pan(a, b, SOL, z1, f, m, 1.5, dos=True)
    [A.joue(x, f, d, z0, z1 - 0.03, 'c-glace', g, k=0.8) for x, g in ((a, -1), (b, 1))]
    for k in range(n): x = a + w * (k + 0.5); A.pan(x - w * 0.42, x + w * 0.42, z1 - 0.05, z1 - 0.032, d - 0.03, 'lumiere', k=2.6)       # la réglette sous le dessus
    for x in [a + w * k for k in range(n + 1)]: x = min(b - 0.016, max(a, x - 0.008)); A.bloc(x, x + 0.016, d - 0.016, d, z0, z1 - 0.03, 'dorure', 'fgd')
    A.bloc(a - 0.012, b + 0.012, f, d + 0.012, z1 - 0.03, z1, 'dorure', 'fgd', 1.5); A.plat(a - 0.012, b + 0.012, f, d + 0.012, z1, 'c-glace', True, 0.8)
    N = max(1, int((b - a - 0.06) / 0.4)); v = (b - a - 0.06) / N
    for k in range(N):                                                             # les plateaux, jamais deux pareils côte à côte, l'un un peu plus haut que l'autre
        x = a + 0.03 + v * (k + 0.5); j = (k * 3 + i + (0 if S['tapis'] == 'velours' else 1)) % 4; e = 0.02 * (k % 2); A.face([(x - 0.165, d - 0.09, z0 + 0.02 + e), (x + 0.165, d - 0.09, z0 + 0.02 + e), (x + 0.165, d - 0.26, z0 + 0.185 + e), (x - 0.165, d - 0.26, z0 + 0.185 + e)], ('plateau-%d' % j, (0, 0, 1, 1)), (0, 1, 1)); A.pan(x - 0.165, x + 0.165, z0, z0 + 0.02 + e, d - 0.09, 'dorure')
    if 'glace' in A.cadres: A.voile([(a, d, z0), (b, d, z0), (b, d, z1 - 0.03), (a, d, z1 - 0.03)], 'glace', (0.02, 0.35, 0.5, 0.5))
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(etals=((0.2, 5.44), (6.95, 8.2)), comptoirs=((3.0, 5.8),), dossiers=((0.2, 1.6, 1.62),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.45), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.6, 'acajou', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'acajou', 'fab')
        for a, b in ((0.0, 0.2), (2.79, 2.86), (5.44, 5.64), (6.76, 6.95), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'acajou', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'acajou', 'fbh')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
def rangee(noms, s, pas, d, z, jeu=5): return [(n, s + pas * i, d, z, jeu * ((3 * i) % 5 - 2)) for i, n in enumerate(noms)]
DEMOS = {
    # le joaillier feutré : bustes devant un écran de velours, table de vente et fauteuil sous un lustre
    'etroite': dict(largeur=4.6, porte=(3.3, 4.4), salle=dict(style='feutre', etals=((0.2, 3.12),), dossiers=((0.24, 1.3, 1.62),), depart=0.0), pieces=[
        ('socle-3', 0.42, -0.5, ETAL), ('buste-emeraude', 0.42, -0.5, ETAL + 0.32), ('socle-1', 0.76, -0.42, ETAL), ('buste-or', 0.76, -0.42, ETAL + 0.1), ('socle-2', 1.1, -0.5, ETAL), ('buste-perles', 1.1, -0.5, ETAL + 0.2),
        ('cones-1', 0.45, -0.22, ETAL), ('ecrin-bleu', 1.02, -0.2, ETAL, -12), ('plateau-bagues', 1.5, -0.3, ETAL), ('socle-1', 1.9, -0.5, ETAL), ('potence-1', 1.9, -0.5, ETAL + 0.1), ('plateau-joncs', 1.92, -0.24, ETAL, 4),
        ('socle-2', 2.32, -0.5, ETAL), ('plateau-pendentifs', 2.32, -0.5, ETAL + 0.2), ('ecrin-rouge', 2.4, -0.2, ETAL, 10), ('plateau-bagues', 2.72, -0.3, ETAL, -6), ('montre-doree', 2.98, -0.4, ETAL, -10),
        ('rampe', 1.0, -0.28, 2.5), ('rampe', 2.3, -0.28, 2.5), ('lustre', 2.0, -1.7, 2.0), ('bureau', 2.0, -2.1, SOL), ('fauteuil', 2.2, -1.5, SOL, -18), ('miroir', 2.4, -2.15, SOL + 0.76), ('orchidee', 1.62, -2.2, SOL + 0.76), ('rideau', 4.28, -2.8, SOL)]),
    # la boutique de montres : lumière franche, gradins, longs comptoirs vitrés, pendules au mur
    'large': dict(largeur=10.6, porte=(4.6, 5.9), salle=dict(style='clair', etals=((0.2, 4.45), (6.05, 10.4)), comptoirs=((0.9, 3.7), (6.4, 9.8)), depart=0.6, cotes=False),
        lampes=[(s, -0.3, 2.55, 1.0) for s in (0.7, 1.7, 2.7, 3.7, 6.6, 7.7, 8.8, 9.9)] + [(s, -1.5, 2.5, 1.0) for s in (1.4, 3.3, 5.3, 7.2, 9.2)] + [(s, -2.4, 2.75, 0.8) for s in (0.9, 2.9, 4.9, 6.9, 8.9)], pieces=[
        ('gradin-velours', 0.85, -0.42, ETAL), *rangee(('montre-sport', 'montre-cuir', 'montre-claire'), 0.6, 0.24, -0.3, ETAL + 0.08), *rangee(('montre-acier', 'montre-verte'), 0.72, 0.25, -0.55, ETAL + 0.24),
        ('socle-1', 1.65, -0.45, ETAL), ('montre-doree', 1.6, -0.42, ETAL + 0.1, 10), ('montre-rose', 1.71, -0.42, ETAL + 0.1, -8), ('plateau-montres', 2.1, -0.3, ETAL), ('socle-3', 2.55, -0.5, ETAL), ('montre-acier', 2.55, -0.48, ETAL + 0.32), ('plateau-bagues', 2.95, -0.3, ETAL, 5), ('plateau-pendentifs', 3.4, -0.3, ETAL), ('socle-clair-1', 3.95, -0.45, ETAL), ('buste-or', 3.95, -0.45, ETAL + 0.09),
        ('socle-clair-1', 6.45, -0.42, ETAL), ('plateau-joncs', 6.45, -0.42, ETAL + 0.09), ('socle-2', 6.85, -0.5, ETAL), ('montre-verte', 6.85, -0.48, ETAL + 0.2), ('plateau-montres', 7.2, -0.3, ETAL, -5), ('gradin-velours', 8.05, -0.42, ETAL), *rangee(('montre-cuir', 'montre-acier', 'montre-rose'), 7.78, 0.26, -0.3, ETAL + 0.08, 4), *rangee(('montre-claire', 'montre-sobre'), 7.88, 0.28, -0.55, ETAL + 0.24, 6),
        ('plateau-pendentifs', 8.8, -0.3, ETAL, 4), ('socle-clair-2', 9.3, -0.45, ETAL), ('plateau-bagues', 9.3, -0.45, ETAL + 0.19), ('plateau-montres', 9.72, -0.32, ETAL, -4), ('ecrin-bleu', 10.02, -0.24, ETAL, -8), ('montre-doree', 10.2, -0.42, ETAL, -10),
        *[('rampe', s, -0.28, 2.5) for s in (1.2, 3.2, 7.2, 9.2)], *[('suspension', s, -1.75, 2.1) for s in (1.5, 3.1, 8.1)], ('orchidee', 9.3, -1.85, COMPTOIR),
        ('pendule-3', 5.35, -PROF + 0.004, 2.0), ('pendule-1', 0.065, -1.75, 1.9, 90), ('pendule-2', 10.535, -1.5, 1.85, -90)]),
}
