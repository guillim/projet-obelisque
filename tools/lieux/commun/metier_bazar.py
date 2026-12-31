"""T1062 (docs/lieux/devantures-hd.md, « Le bazar et le tabac ») : le dedans des bazars à petits prix et des bureaux de tabac, sans marque ni prix.

Même contrat que `metier_agence.py`, outils de `commerce_pres.py`. Deux styles sortent du même atlas : 'bazar' (rayonnages blancs, un mur rangé par couleurs, seaux, balais,
ballons, bac de déballage) et 'tabac' (acajou, le mur de paquets neutres derrière le comptoir, jeux à gratter, briquets, presse, la carotte)."""
import math, random

import numpy as np

import commerce_pres as K
import metier_cafe as CA
from commerce_pres import balle, rangee, tourne_bloc, tuile, tube
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import deux, image

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'bazar', 9.0, 3.0, 2.95, 0.66, (1.03, 1.0, 0.95)         # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.05) for s in (1.1, 3.3, 5.6, 7.9)] + [(s, -1.7, 2.6, 1.0) for s in (1.5, 4.5, 7.5)] + [(s, -2.5, 2.6, 0.9) for s in (0.9, 3.2, 5.7, 8.1)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'bazar': dict(mur=(0.0, 4.9), ton='c-blanc', bas='c-gris', sol='lino', dalle=0.5, filet='c-gris', tour=True), 'tabac': dict(mur=(4.9, 8.28), ton='c-creme', bas='acajou', sol='carreau', dalle=0.25, filet='laiton')}
COMPTOIR, HAUTEUR = 1.04, HAUT - SOL                                                # dessus du comptoir, depuis le sol de la salle
C, FOND = SOL + COMPTOIR, -PROF + 0.03

MATIERES = {
    'lino': ((206, 204, 196), 'pierre', 0.07, 0.6, 0.0, 4), 'carreau': ((196, 178, 148), 'pierre', 0.1, 0.55, 0.0, 5), 'acajou': ((112, 48, 34), 'bois', 0.3, 0.5, 0.0, 6), 'laiton': ((200, 154, 84), 'brosse', 0.12, 0.5, 0.5, 10),
    'acier': ((190, 194, 198), 'brosse', 0.1, 0.5, 0.4, 3), 'osier': ((196, 150, 92), 'tresse', 0.22, 0.85, 0.0, 7), 'paille': ((214, 178, 104), 'bois', 0.4, 0.9, 0.0, 8), 'cabas': ((236, 236, 236), 'toile', 0.08, 0.8, 0.0, 9)}
COULEURS = {
    'lumiere': (255, 250, 240), 'c-blanc': (244, 244, 240), 'c-noir': (34, 35, 38), 'c-gris': (166, 170, 172), 'c-ardoise': (82, 88, 96), 'c-creme': (236, 224, 198), 'c-papier': (250, 248, 240), 'c-kraft': (196, 160, 114),
    'c-rouge': (208, 44, 40, 0.45), 'c-orange': (238, 122, 40, 0.45), 'c-jaune': (246, 200, 46, 0.45), 'c-anis': (166, 200, 62, 0.45), 'c-vert': (40, 146, 86, 0.45), 'c-turquoise': (38, 172, 176, 0.45), 'c-bleu': (36, 92, 180, 0.45), 'c-ciel': (124, 190, 226, 0.45),
    'c-violet': (126, 74, 156, 0.45), 'c-rose': (236, 112, 158, 0.45), 'c-pastel': (246, 196, 206, 0.5), 'c-brun': (96, 60, 40), 'c-tabac': (128, 92, 56), 'c-olive': (92, 90, 62), 'c-bordeaux': (110, 26, 34, 0.5), 'c-verre': (196, 222, 228, 0.4),
    'c-peluche': (188, 142, 96), 'c-peluche2': (222, 186, 146), 'c-cedre': (176, 112, 70), 'c-nuit': (30, 48, 84), 'c-menthe': (166, 222, 200, 0.45), 'c-ambre': (214, 138, 44, 0.4), 'c-froid': (226, 240, 250), 'c-carotte': (206, 34, 30, 0.4)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 704, 576),))
FAMILLES = (((208, 44, 40), (232, 90, 60), (236, 130, 110)), ((238, 122, 40), (246, 168, 60), (232, 98, 34)), ((246, 200, 46), (250, 224, 120), (238, 180, 30)), ((40, 146, 86), (166, 200, 62), (110, 180, 110)), ((36, 92, 180), (124, 190, 226), (38, 172, 176)), ((126, 74, 156), (236, 112, 158), (180, 130, 200)))


# ---------------------------------------------------------------- le mur du fond
def _casier(p, R, x0, x1, y, h, tons, k):
    """Une case du bazar : seaux emboîtés, boîtes à couvercle, flacons, bassines, papiers ; une seule famille de couleurs."""
    x = x0 + 0.02
    while x < x1 - 0.1:
        c = teinte(R, R.choice(tons), 0.08); g = (k + R.randrange(3)) % 5; clair = tuple(min(255, v * 0.5 + 128) for v in c)
        if g == 0: r = R.uniform(0.09, 0.12); n = R.randint(1, 3); [p.tour(x + r, y + 0.03 * i, [(0, r * 0.72), (h * 0.55, r * 0.96), (h * 0.56, r), (h * 0.62, r)], 0.03 - 0.002 * i, teinte(R, c, 0.05)) for i in range(n) if x + 2 * r < x1]; x += 2 * r + 0.02
        elif g == 1:
            l = min(R.uniform(0.22, 0.32), x1 - x - 0.01); z = y
            for _ in range(R.randint(2, 3)):
                q = R.uniform(0.09, 0.12)
                if z + q > y + h * 0.95: break
                e = teinte(R, R.choice(tons), 0.08); p.boite(x, x + l, z, z + q - 0.022, 0.08, e); p.boite(x - 0.004, x + l + 0.004, z + q - 0.022, z + q - 0.004, 0.092, clair); p.boite(x + l * 0.36, x + l * 0.64, z + 0.02, z + 0.05, 0.086, (244, 244, 238)); z += q
            x += l + 0.02
        elif g == 2:
            for _ in range(R.randint(3, 6)):
                r = R.uniform(0.028, 0.038)
                if x + 2 * r > x1: break
                q = h * R.uniform(0.62, 0.84); p.tour(x + r, y, [(0, r), (q * 0.66, r), (q * 0.8, r * 0.4), (q, r * 0.4)], 0.05, c); p.boite(x + r * 0.35, x + r * 1.65, y + q * 0.2, y + q * 0.48, 0.05 + r, clair); p.boite(x + r * 0.55, x + r * 1.45, y + q * 0.84, y + q, 0.09, (246, 246, 240)); x += 2 * r + 0.006
            x += 0.02
        elif g == 3: r = min(0.17, (x1 - x) / 2 - 0.01); [p.tour(x + r, y + 0.035 * i, [(0, r * 0.7), (0.09, r), (0.105, r)], 0.02, teinte(R, R.choice(tons), 0.08)) for i in range(R.randint(2, 4))]; x += 2 * r + 0.02
        else:
            n = R.randint(4, 7)
            for _ in range(n):
                l = R.uniform(0.02, 0.05)
                if x + l > x1: break
                p.boite(x, x + l - 0.003, y, y + h * R.uniform(0.55, 0.86), 0.06 + R.uniform(0, 0.02), teinte(R, R.choice(tons), 0.1)); x += l
            x += 0.02
def _paquets(p, R, x0, x1, y0, y1, pas, h):
    """Le mur de paquets : des casiers étroits de paquets neutres, tous du même brun-vert, avec leur image pâle et leur réglette de prix."""
    y = y0
    while y + h < y1 + 1e-6:
        p.boite(x0, x1, y, y + 0.022, 0.1, (232, 228, 214)); x = x0 + 0.01
        while x < x1 - pas:
            if R.random() < 0.94:
                c = teinte(R, (104, 98, 66), 0.13); q = h * R.uniform(0.7, 0.76); p.boite(x, x + pas - 0.012, y + 0.022, y + 0.022 + q, 0.06 + R.uniform(0, 0.012), c); p.boite(x + 0.004, x + pas - 0.016, y + 0.03 + q * 0.42, y + 0.02 + q, 0.075, teinte(R, R.choice(((206, 188, 164), (180, 160, 150), (196, 200, 196), (170, 130, 110))), 0.1)); p.boite(x + 0.012, x + pas - 0.024, y + 0.022 + q * 0.16, y + 0.022 + q * 0.26, 0.075, (222, 218, 200))
            p.boite(x + 0.01, x + pas * 0.6, y + 0.004, y + 0.018, 0.105, (250, 214, 90) if R.random() < 0.12 else (90, 92, 96)); x += pas
        y += h
def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (240, 240, 236)); R = random.Random(41); p.c *= (1 + 0.02 * bruit(p.h, p.w, (30, 44), 8))[..., None]
    # 1. le bazar : cinq travées blanches, une couleur par travée, bandeau de tête à la même couleur
    p.boite(0, 4.9, 0, 0.12, 0.05, (150, 154, 158)); n = 5; w = 4.9 / n; etages = (0.14, 0.62, 1.04, 1.44, 1.84)
    for k in range(n):
        x0, x1 = w * k + 0.025, w * (k + 1) - 0.025; tons = FAMILLES[(0, 2, 3, 4, 5)[k]]; p.boite(x0, x1, 0.12, 2.3, 0.0, (222, 224, 222))
        for i, y in enumerate(etages): h = (etages[i + 1] if i < 4 else 2.26) - y - 0.04; _casier(p, R, x0 + 0.02, x1 - 0.02, y, h, tons, i + 2 * k)
        for y in etages: p.boite(x0, x1, y - 0.035, y, 0.13, (246, 246, 242)); p.boite(x0, x1, y - 0.03, y - 0.006, 0.134, tons[0])
        p.boite(x0 - 0.025, x0, 0.1, 2.36, 0.14, (236, 236, 232)); p.boite(x1, x1 + 0.025, 0.1, 2.36, 0.14, (236, 236, 232)); p.boite(x0 - 0.02, x1 + 0.02, 2.32, 2.72, 0.16, tons[0]); p.boite(x0 - 0.02, x1 + 0.02, 2.32, 2.35, 0.17, (250, 250, 246))
        m = (x0 + x1) / 2; [p.boule(m + 0.2 * i, 2.53, 0.07, 0.07, 0.162, (252, 250, 244), p=0.05) for i in (-1, 0, 1)]
    # 2. le tabac : lambris d'acajou, trois travées de paquets, une armoire à cigares éclairée, une corniche de laiton
    a = 4.9; p.boite(a, MUR, 0, HAUTEUR, 0.0, (96, 40, 30)); p.boite(a, MUR, 0, 0.12, 0.05, (60, 26, 20))
    for x0, x1 in ((a + 0.06, a + 1.06), (a + 1.14, a + 2.14)):
        p.boite(x0, x1, 0.16, 0.86, 0.05, (124, 54, 38)); m = (x0 + x1) / 2; [(p.boite(u + 0.03, v - 0.03, 0.22, 0.8, 0.03, (106, 44, 32)), p.boite(u + 0.08, v - 0.08, 0.27, 0.75, 0.045, (124, 54, 38))) for u, v in ((x0, m), (m, x1))]; [p.boule(m + e, 0.55, 0.014, 0.014, 0.06, (220, 174, 100)) for e in (-0.05, 0.05)]
        p.boite(x0, x1, 0.94, 2.36, 0.0, (54, 30, 26)); _paquets(p, R, x0 + 0.02, x1 - 0.02, 0.96, 2.36, 0.064, 0.14); [p.boite(x, x + 0.03, 0.9, 2.4, 0.13, (140, 64, 44)) for x in (x0 - 0.02, m - 0.015, x1 - 0.01)]
    x0, x1 = a + 2.24, MUR - 0.08; p.boite(x0 - 0.03, x1 + 0.03, 0.14, 2.4, 0.06, (124, 54, 38)); p.boite(x0, x1, 0.86, 2.34, 0.0, (0, 0, 0)); z, X, Y = p._zone(x0 + 0.03, x1 - 0.03, 0.88, 2.32); p.e[z] = 0; p.c[z] = lin((206, 146, 86)); p.g[z] = 1.12
    for y in (0.9, 1.26, 1.62, 1.98):                                               # l'armoire à cigares : des boîtes de cèdre ouvertes, les cigares couchés
        p.boite(x0 + 0.02, x1 - 0.02, y - 0.025, y, 0.08, (160, 98, 58)); x = x0 + 0.06
        while x < x1 - 0.2:
            l = R.uniform(0.17, 0.24); p.boite(x, x + l, y, y + 0.1, 0.06, teinte(R, (190, 126, 76), 0.08)); p.boite(x, x + l, y + 0.1, y + 0.24, 0.03, teinte(R, (226, 190, 130), 0.06)); p.boite(x + 0.03, x + l - 0.03, y + 0.13, y + 0.21, 0.035, R.choice(((150, 40, 36), (40, 78, 60), (206, 160, 70)))); q = x + 0.012
            while q < x + l - 0.02: p.boite(q, q + 0.013, y + 0.085, y + 0.125, 0.07, teinte(R, (104, 66, 40), 0.12)); q += 0.016
            x += l + 0.03
    for x in (x0 - 0.02, (x0 + x1) / 2 - 0.012, x1 - 0.01): p.boite(x, x + 0.025, 0.86, 2.36, 0.1, (150, 70, 48))
    p.boite(x0, x1, 0.2, 0.78, 0.075, (108, 46, 34)); p.boite(a, MUR, 2.42, 2.52, 0.12, (140, 64, 44)); p.boite(a, MUR, 2.5, 2.52, 0.14, (220, 174, 100)); p.boite(a, MUR, 2.4, 2.412, 0.13, (255, 236, 190), 1.6)
    def lampe(X, Y): return np.where(X < a, 0.92 + 0.32 * np.exp(-((Y - 1.7) / 0.9) ** 2), 0.8 + 0.55 * np.exp(-((Y - 1.9) / 0.7) ** 2) * (0.85 + 0.15 * np.cos((X - 5.46) * 2 * math.pi / 1.08)))
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : aucune marque, aucun prix, aucun vrai jeu
def _une(titre, fond, encre, dessin):
    """La une d'un magazine inventé."""
    def f(d, w, h): d.rectangle([0, 0, w, h], fill=fond); dessin(d, w, h); mot(d, w / 2, h * 0.19, h * 0.105, titre, encre, 0.2, 0.16); [d.rectangle([w * 0.08, h * (0.8 + 0.07 * k), w * (0.62 - 0.14 * k), h * (0.83 + 0.07 * k)], fill=encre) for k in range(2)]
    return f
def _montagne(d, w, h): d.polygon([(0, h * 0.75), (w * 0.35, h * 0.32), (w * 0.6, h * 0.62), (w * 0.8, h * 0.44), (w, h * 0.7), (w, h), (0, h)], fill=(60, 96, 110)); d.polygon([(w * 0.35, h * 0.32), (w * 0.46, h * 0.46), (w * 0.35, h * 0.43), (w * 0.26, h * 0.46)], fill=(250, 250, 250))
def _plat(d, w, h): d.ellipse([w * 0.12, h * 0.3, w * 0.88, h * 0.78], fill=(250, 246, 236)); d.ellipse([w * 0.26, h * 0.39, w * 0.74, h * 0.69], fill=(214, 96, 44)); [d.ellipse([w * x, h * y, w * (x + 0.12), h * (y + 0.08)], fill=(70, 130, 60)) for x, y in ((0.36, 0.44), (0.52, 0.52), (0.4, 0.58))]
def _jardin(d, w, h): [d.ellipse([w * (x - 0.1), h * (y - 0.07), w * (x + 0.1), h * (y + 0.07)], fill=c) for x, y, c in ((0.24, 0.42, (236, 90, 110)), (0.6, 0.38, (250, 210, 80)), (0.42, 0.56, (250, 250, 246)), (0.78, 0.6, (236, 120, 60)), (0.2, 0.68, (170, 110, 200)))]
def _course(d, w, h): d.polygon([(w * 0.06, h * 0.64), (w * 0.2, h * 0.5), (w * 0.44, h * 0.42), (w * 0.72, h * 0.5), (w * 0.95, h * 0.56), (w * 0.95, h * 0.66)], fill=(200, 40, 36)); [d.ellipse([w * x, h * 0.58, w * (x + 0.18), h * 0.72], fill=(26, 26, 30)) for x in (0.14, 0.68)]
def _tickets(d, w, h):
    """Une planche de jeux à gratter : six dessins inventés, leurs cases argentées."""
    T = ((214, 40, 44), (40, 120, 190), (246, 196, 40), (60, 160, 90), (150, 70, 170), (240, 120, 40))
    for k, c in enumerate(T):
        x, y = w * (k % 3) / 3, h * (k // 3) / 2; a, b = w / 3, h / 2; d.rectangle([x + a * 0.05, y + b * 0.05, x + a * 0.95, y + b * 0.95], fill=c); d.rectangle([x + a * 0.14, y + b * 0.52, x + a * 0.86, y + b * 0.86], fill=(206, 208, 212)); [d.ellipse([x + a * (0.2 + 0.23 * i), y + b * 0.6, x + a * (0.36 + 0.23 * i), y + b * 0.78], fill=(168, 172, 178)) for i in range(3)]
        if k % 3 == 0: P = [(x + a * (0.5 + r * math.cos(t)), y + b * (0.29 + r * 0.8 * math.sin(t))) for i in range(10) for t, r in ((i * math.pi / 5 - math.pi / 2, 0.24 if i % 2 == 0 else 0.1),)]; d.polygon(P, fill=(255, 240, 170))
        elif k % 3 == 1: d.ellipse([x + a * 0.32, y + b * 0.1, x + a * 0.68, y + b * 0.46], fill=(255, 240, 170)); d.ellipse([x + a * 0.42, y + b * 0.18, x + a * 0.58, y + b * 0.38], fill=c)
        else: [d.ellipse([x + a * (0.5 + 0.15 * u - 0.12), y + b * (0.28 + 0.1 * v - 0.09), x + a * (0.5 + 0.15 * u + 0.12), y + b * (0.28 + 0.1 * v + 0.09)], fill=(250, 250, 240)) for u, v in ((-1, 0), (1, 0), (0, -1), (0, 1))]
def _tirage(d, w, h): d.rectangle([0, 0, w, h], fill=(24, 60, 130)); mot(d, w * 0.5, h * 0.42, h * 0.26, 'TIRAGE', (255, 255, 250), 0.18, 0.24); [(d.ellipse([w * (0.12 + 0.155 * k), h * 0.56, w * (0.12 + 0.155 * k) + h * 0.3, h * 0.86], fill=c)) for k, c in enumerate(((250, 206, 60), (240, 240, 240), (230, 70, 60), (250, 206, 60), (110, 200, 130)))]
def _tabac(d, w, h): d.rectangle([0, 0, w, h], fill=(204, 32, 28)); [mot(d, w / 2, h * (0.31 + 0.135 * k), h * 0.1, q, (255, 250, 240), 0.2) for k, q in enumerate('TABAC')]
def _malin(d, w, h): d.rectangle([0, 0, w, h], fill=(250, 208, 50)); mot(d, w / 2, h * 0.44, h * 0.24, 'PETITS', (30, 34, 40), 0.19, 0.24); mot(d, w / 2, h * 0.82, h * 0.24, 'PRIX', (208, 36, 34), 0.21, 0.26)
def _journal(d, w, h):
    d.rectangle([0, 0, w, h], fill=(240, 236, 224)); mot(d, w / 2, h * 0.17, h * 0.1, 'LE MATIN', (30, 30, 32), 0.18, 0.2); d.rectangle([w * 0.06, h * 0.22, w * 0.94, h * 0.235], fill=(40, 40, 42)); d.rectangle([w * 0.06, h * 0.27, w * 0.6, h * 0.56], fill=(120, 140, 150)); d.polygon([(w * 0.06, h * 0.56), (w * 0.3, h * 0.38), (w * 0.6, h * 0.56)], fill=(76, 90, 84))
    [d.rectangle([w * x, h * (y0 + 0.05 * k), w * (x + l), h * (y0 + 0.022 + 0.05 * k)], fill=(130, 128, 122)) for x, l, y0, n in ((0.66, 0.28, 0.28, 12), (0.06, 0.25, 0.62, 6), (0.35, 0.25, 0.62, 6)) for k in range(n)]
IMAGES = {'une-cimes': (44, 58, _une('CIMES', (150, 200, 226), (250, 250, 246), _montagne)), 'une-table': (44, 58, _une('SAVEUR', (232, 190, 90), (90, 30, 24), _plat)), 'une-jardin': (44, 58, _une('JARDIN', (96, 150, 90), (255, 250, 230), _jardin)), 'une-volant': (44, 58, _une('VOLANT', (236, 236, 232), (30, 34, 44), _course)),
          'journal': (58, 74, _journal), 'tickets': (90, 60, _tickets), 'tirage': (100, 42, _tirage), 'tabac': (36, 88, _tabac), 'malin': (90, 56, _malin)}
UNES = ('une-cimes', 'une-table', 'une-jardin', 'une-volant')


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(12)
    CA._colonnes(Q, 'lino', [z for k in range(8) for c in [teinte(R, (255, 255, 255) if k % 2 else (226, 228, 226), 0.02)] for z in ((64 * k, 64 * (k + 1), c), (64 * k, 64 * k + 1, (206, 206, 200)))])
    CA._colonnes(Q, 'carreau', [z for k in range(16) for z in ((32 * k, 32 * (k + 1), (255, 250, 240) if k % 2 else (166, 112, 84)), (32 * k, 32 * k + 1, (150, 130, 110)))])
    CA._colonnes(Q, 'cabas', [(a + 32 * k, b + 32 * k, c) for k in range(16) for a, b, c in ((0, 8, (206, 50, 48)), (8, 14, (250, 250, 246)), (14, 18, (40, 88, 170)), (18, 26, (250, 250, 246)), (26, 28, (206, 50, 48)), (28, 32, (250, 250, 246)))])
    _mur(Q); [Q.tuile(n, feuille(l, h, (240, 238, 230), f) * (1.5 if n in ('tirage', 'tabac') else 1.15), 0.5) for n, (l, h, f) in IMAGES.items()]


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def gondole(tons, genre, graine, tete):
    """Une gondole à deux faces, 1,1 m × 62 cm × 1,34 m : trois tablettes de chaque côté, joues blanches, un filet de couleur. Se tourne en travers pour faire une allée."""
    def f(A):
        R = random.Random(graine); w, p, h = 0.55, 0.31, 1.34; A.bloc(-w, w, -p, p, 0, 0.09, 'c-gris', 'fagd')
        for g in (-1, 1): x = g * w; A.bloc(*sorted((x, x - g * 0.025)), -0.05, 0.05, 0.12, h, 'c-blanc', 'fagdh')
        A.pan(-w, w, 0.12, h, 0.02, 'c-blanc', 0.8); A.pan(-w, w, 0.12, h, -0.02, 'c-blanc', 0.8, dos=True); A.plat(-w, w, -0.02, 0.02, h, 'c-blanc')
        for i, (z, e) in enumerate(((0.12, 0.31), (0.56, 0.29), (0.96, 0.26))):
            for g in (1, -1):
                A.plat(-w, w, *sorted((g * 0.02, g * e)), z + 0.004, 'c-blanc'); A.pan(-w, w, z - 0.03, z + 0.006, g * e, tete, dos=g < 0)
                if g < 0: A.pose, garde, a = A.pose, A.F, len(A.F)
                k = len(A.F); rangee(A, -w + 0.04, w - 0.04, e - 0.02, z + 0.004, 0.34, R, tons, genre, 0.15)
                if g < 0: _retourne(A, k)
    return f
def _retourne(A, k):
    """Les faces ajoutées depuis `k`, tournées d'un demi-tour autour de la pièce."""
    c = np.array(A.poses[A.pose][1:4])
    for i in range(k, len(A.F)): P, N, *r = A.F[i]; Q = P - c; Q[:, :2] *= -1; M = np.array(N); M[:, :2] *= -1; A.F[i] = (Q + c, M, *r)
def seaux(tons):
    """Quatre seaux emboîtés, chacun d'une couleur, l'anse du premier retombée."""
    def f(A):
        A.tour(0, 0, 0, [(0.105, 0), (0.147, 0.254), (0.157, 0.256), (0.157, 0.275)], tons[0], 12)
        for k, m in enumerate(tons[1:]): A.tour(0, 0, 0.275 + 0.052 * k, [(0.143, 0), (0.157, 0.032), (0.157, 0.052)], m, 12)
        z = 0.275 + 0.052 * (len(tons) - 1); A.tour(0, 0, z, [(0.157, 0), (0.11, -0.18), (0, -0.18)], tons[-1], 12); tube(A, [(0.157 * math.cos(t), 0.157 * math.sin(t), z - 0.015 - 0.09 * math.sin(t)) for t in (0.0, 0.5, 1.05, 1.57, 2.09, 2.64, 3.14)], 0.004, 'acier', 3)
    return f
def bassines(A):
    """Des bassines rondes empilées de guingois."""
    for k, (x, y, m) in enumerate(((0, 0, 'c-turquoise'), (0.01, 0.0, 'c-rose'), (-0.008, 0.01, 'c-jaune'), (0.012, -0.004, 'c-ciel'), (0, 0.006, 'c-anis'))): A.tour(x, y, 0.045 * k, [(0.17, 0), (0.23, 0.124), (0.245, 0.134)], m, 12)
    A.tour(0, 0.006, 0.18, [(0.24, 0.134), (0.165, 0.015), (0, 0.015)], 'c-anis', 12)
def balais(A):
    """Un fût de balais, de brosses et de têtes de loup, dressés, poils en l'air."""
    A.tour(0, 0, 0, [(0.19, 0), (0.2, 0.4), (0.21, 0.42), (0.19, 0.42), (0.18, 0.1), (0, 0.1)], 'c-ardoise', 14); R = random.Random(5)
    for k, (x, y, h, poil, manche) in enumerate(((-0.1, 0.05, 1.36, 'c-rouge', 'c-blanc'), (0.02, 0.1, 1.28, 'paille', 'c-kraft'), (0.12, 0.03, 1.4, 'c-turquoise', 'c-blanc'), (-0.06, -0.09, 1.44, 'c-anis', 'c-orange'), (0.08, -0.1, 1.33, 'paille', 'c-rouge'), (0.0, 0.0, 1.5, 'c-violet', 'c-blanc'))):
        b = (x * 0.9, y * 0.9, 0.105); t = (x * 1.9, y * 1.9, h); tube(A, [b, t], 0.011, manche, 5); a = R.uniform(-0.5, 0.5); c, q = math.cos(a), math.sin(a); M = lambda u, v, e: (t[0] + u * c - v * q, t[1] + u * q + v * c, h + e)
        if k == 5: balle(A, t[0], t[1], h - 0.02, 0.085, (poil, 'c-rose'), 8, 5); continue
        for (u0, v0), (u1, v1), n in (((-0.13, 0.022), (0.13, 0.022), (0, 1)), ((-0.13, -0.022), (0.13, -0.022), (0, -1)), ((-0.13, -0.022), (-0.13, 0.022), (-1, 0)), ((0.13, -0.022), (0.13, 0.022), (1, 0))):
            v = (n[0] * c - n[1] * q, n[0] * q + n[1] * c, 0.1); A.face([M(u0, v0, 0), M(u1, v1, 0), M(u1, v1, 0.035), M(u0, v0, 0.035)], manche, v); A.face([M(u0, v0, 0.035), M(u1, v1, 0.035), M(u1 * 1.12, v1 * 1.7, 0.14), M(u0 * 1.12, v0 * 1.7, 0.14)], poil, v)
        A.face([M(-0.146, 0.037, 0.14), M(0.146, 0.037, 0.14), M(0.146, -0.037, 0.14), M(-0.146, -0.037, 0.14)], poil, (0, 0, 1))
def ballons(A):
    """La cage à ballons : un haut panier de fil, des ballons rayés entassés, un qui dépasse."""
    K.anneaux(A, 0, 0, 0, 0.27, 1.02, 'c-blanc', (0.5, 1.0), 8, n=8); A.tour(0, 0, 0, [(0.27, 0), (0.27, 0.02), (0, 0.02)], 'c-blanc', 8)
    for k, (x, y, z, r, m) in enumerate(((-0.11, 0.08, 0.02, 0.13, ('c-rouge', 'c-blanc', 'c-bleu', 'c-blanc')), (0.12, 0.05, 0.02, 0.12, ('c-jaune', 'c-orange')), (0.05, 0.1, 0.26, 0.13, ('c-turquoise', 'c-blanc')), (-0.1, -0.02, 0.28, 0.13, ('c-rose', 'c-violet')), (0.12, -0.08, 0.3, 0.12, ('c-blanc', 'c-rouge')), (-0.03, 0.1, 0.5, 0.13, ('c-orange', 'c-blanc', 'c-orange', 'c-jaune')), (0.08, -0.08, 0.55, 0.13, ('c-bleu', 'c-ciel')), (0.0, 0.05, 0.75, 0.14, ('c-rouge', 'c-jaune', 'c-bleu', 'c-vert')), (-0.02, -0.12, 0.84, 0.12, ('c-rose', 'c-blanc')))): balle(A, x, y, z, r, m, 8, 4, 0.7 * k)
def bac(A):
    """Le bac de déballage : quatre pieds, une caisse jaune, un tas d'objets de toutes les couleurs, un écriteau PETITS PRIX."""
    w, p, z0, z1 = 0.46, 0.32, 0.46, 0.78; [A.bloc(x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0, z0, 'acier', 'fgda') for x in (-w + 0.03, w - 0.03) for y in (-p + 0.03, p - 0.03)]
    A.bloc(-w, w, -p, p, z0, z1, 'c-jaune', 'fgda', 0.6); A.plat(-w, w, -p, p, z0, 'c-jaune', False); A.plat(-w + 0.02, w - 0.02, -p + 0.02, p - 0.02, z1 - 0.1, 'c-ardoise'); [A.plat(*q, z1, 'c-jaune') for q in ((-w, w, p - 0.02, p), (-w, w, -p, -p + 0.02), (-w, -w + 0.02, -p + 0.02, p - 0.02), (w - 0.02, w, -p + 0.02, p - 0.02))]
    R = random.Random(19); T = ('c-rouge', 'c-bleu', 'c-anis', 'c-rose', 'c-orange', 'c-turquoise', 'c-violet', 'c-blanc', 'c-vert', 'c-pastel')
    for k in range(18):
        x, y = R.uniform(-w + 0.11, w - 0.11), R.uniform(-p + 0.1, p - 0.1); h = 0.1 * (1 - (x / w) ** 2) * (1 - (y / p) ** 2); m = T[k % 10]
        if k % 5 == 4: balle(A, x, y, z1 - 0.1 + h * 0.8, R.uniform(0.045, 0.06), (m, 'c-jaune'), 7, 4, k)
        elif k % 5 == 3: a = R.uniform(0, 3.1); q = R.uniform(0.07, 0.1); A.fuseau((x - q * math.cos(a), y - q * math.sin(a), z1 - 0.05 + h), (x + q * math.cos(a), y + q * math.sin(a), z1 - 0.03 + h), 0.03, m, 6, 3, 1, 0.05)
        else: tourne_bloc(A, x, y, z1 - 0.1, R.uniform(0.1, 0.17), R.uniform(0.07, 0.12), h + R.uniform(0.03, 0.09), R.uniform(0, 3.1), m, T[(k + 3) % 10], faces='fagdh')
    A.tour(0, -p + 0.02, z1 - 0.02, [(0.008, 0), (0.008, 0.42)], 'acier', 5); image(A, 'malin', 0.42, z1 + 0.38, z1 + 0.64, -p + 0.02, 0.01)
def parapluies(A):
    """Un porte-parapluies de fil : des parapluies roulés, poignée en crosse."""
    K.anneaux(A, 0, 0, 0, 0.14, 0.46, 'c-noir', (0.55, 1.0), 6, n=8); A.tour(0, 0, 0, [(0.15, 0), (0.15, 0.015), (0, 0.015)], 'c-noir', 10)
    for k, (x, y, m) in enumerate(((0.07, 0.05, 'c-rouge'), (-0.07, 0.06, 'c-jaune'), (0.0, -0.08, 'c-bleu'), (0.08, -0.05, 'c-violet'), (-0.08, -0.04, 'c-vert'), (0.0, 0.02, 'c-noir'))): u, v = x * 1.35, y * 1.35; A.fuseau((x * 0.6, y * 0.6, 0.016), (u, v, 0.66), 0.032, m, 6, 2, 1, 0.3); a = 1.1 * k; tube(A, [(u, v, 0.64), (u * 1.05, v * 1.05, 0.78), (u * 1.05 + 0.03 * math.cos(a), v * 1.05 + 0.03 * math.sin(a), 0.82), (u * 1.05 + 0.06 * math.cos(a), v * 1.05 + 0.06 * math.sin(a), 0.78)], 0.009, 'c-brun', 4)
def escabeau(A):
    """Un escabeau d'aluminium ouvert, trois marches ; il se voit de côté."""
    for g in (-1, 1): x = 0.2 * g; tube(A, [(x * 1.12, 0.3, 0), (x, 0.0, 0.98)], 0.014, 'acier', 4); tube(A, [(x * 1.1, -0.3, 0), (x, -0.03, 0.9)], 0.011, 'acier', 4); A.tour(x * 1.12, 0.3, 0, [(0.02, 0), (0.02, 0.04)], 'c-noir', 5)
    for z in (0.28, 0.55, 0.82): y = 0.3 * (1 - z / 0.98); A.bloc(-0.21, 0.21, y - 0.09, y + 0.03, z - 0.03, z, 'acier', 'fagdhb')
    A.bloc(-0.2, 0.2, -0.05, 0.01, 0.98, 1.0, 'c-orange', 'fagdhb')
def paniers(A):
    """Trois corbeilles d'osier et une à linge, l'une dans l'autre, un plaid roulé dedans."""
    A.tour(0, 0, 0, [(0.17, 0), (0.22, 0.4), (0.23, 0.42), (0.2, 0.42), (0.17, 0.2), (0, 0.2)], 'osier', 12, rangs=True); [A.fuseau((x, -0.12, 0.42 + e), (x + 0.02, 0.13, 0.46 + e), 0.065, m, 7, 4, 1, 0.05) for x, e, m in ((-0.08, 0, 'c-turquoise'), (0.06, 0.02, 'c-pastel'), (0.0, 0.1, 'c-jaune'))]; [tube(A, [(g * 0.21, -0.07, 0.39), (g * 0.25, -0.05, 0.46), (g * 0.25, 0.05, 0.46), (g * 0.21, 0.07, 0.39)], 0.012, 'osier', 4) for g in (-1, 1)]
def arrosoirs(A):
    """Trois arrosoirs de tôle peinte, deux posés, un devant."""
    for s, d, m, a, t in ((-0.17, -0.05, 'c-vert', 0.5, 1.0), (0.17, -0.05, 'c-jaune', 2.6, 1.0), (0.0, 0.13, 'c-rose', 0.2, 0.75)):
        c, q = math.cos(a), math.sin(a); M = lambda u, z: (s + u * c * t, d + u * q * t, z * t); A.tour(s, d, 0, [(0.1 * t, 0), (0.085 * t, 0.21 * t), (0.07 * t, 0.23 * t), (0.05 * t, 0.22 * t)], m, 10); tube(A, [M(0.09, 0.05), M(0.2, 0.17), M(0.26, 0.26)], 0.013 * t, m, 5); x, y, z = M(0.27, 0.275); A.tour(x, y, z - 0.012, [(0.014, 0), (0.036, 0.03), (0, 0.034)], m, 7); tube(A, [M(-0.09, 0.05), M(-0.17, 0.14), M(-0.13, 0.27), M(0.0, 0.32), M(0.05, 0.22)], 0.008 * t, m, 4)
def boites_rangement(A):
    """Une tour de boîtes à couvercle, de travers."""
    R = random.Random(8); z = 0
    for m, c, l in (('c-bleu', 'c-blanc', 0.44), ('c-anis', 'c-blanc', 0.42), ('c-rose', 'c-blanc', 0.4), ('c-orange', 'c-blanc', 0.32)): a = R.uniform(-0.1, 0.1); h = l * 0.48; tourne_bloc(A, 0, 0, z, l, l * 0.72, h - 0.025, a, m, faces='fagd', bandeau='c-papier'); tourne_bloc(A, 0, 0, z + h - 0.025, l + 0.03, l * 0.72 + 0.03, 0.025, a, c, faces='fagdh'); z += h
def flacons(A):
    """Des produits d'entretien, à poser sur une tablette ou une estrade."""
    for k, (x, y, m, b, r, h) in enumerate(((-0.17, -0.03, 'c-ciel', 'c-bleu', 0.04, 0.27), (-0.07, 0.0, 'c-anis', 'c-vert', 0.042, 0.25), (0.03, -0.04, 'c-rose', 'c-blanc', 0.038, 0.29), (0.13, 0.01, 'c-jaune', 'c-rouge', 0.044, 0.24), (-0.12, 0.09, 'c-orange', 'c-blanc', 0.035, 0.2), (0.06, 0.09, 'c-violet', 'c-blanc', 0.037, 0.22))): K.flacon(A, x, y, 0, r, h, m, b, 8); A.pan(x - r * 0.7, x + r * 0.7, h * 0.16, h * 0.46, y + r + 0.001, 'c-papier'); k % 2 == 0 and A.bloc(x - 0.012, x + 0.012, y - 0.02, y + 0.055, h * 0.97, h * 0.97 + 0.03, b, 'fgdhb')
def peluches(A):
    """Deux ours assis et un lapin, un camion de bois devant."""
    def bete(s, d, t, m, clair, lapin=False):
        balle(A, s, d, 0, 0.09 * t, m, 8, 5); balle(A, s, d + 0.015 * t, 0.15 * t, 0.075 * t, m, 8, 5); balle(A, s, d + 0.075 * t, 0.17 * t, 0.032 * t, clair, 6, 3); balle(A, s, d + 0.1 * t, 0.2 * t, 0.012 * t, 'c-noir', 5, 3)
        for g in (-1, 1): balle(A, s + g * 0.03 * t, d + 0.078 * t, 0.235 * t, 0.009 * t, 'c-noir', 4, 3); A.fuseau((s + g * 0.06 * t, d + 0.03 * t, 0.035 * t), (s + g * 0.1 * t, d + 0.15 * t, 0.035 * t), 0.036 * t, m, 6, 3, 1, 0.05); A.fuseau((s + g * 0.07 * t, d + 0.02 * t, 0.15 * t), (s + g * 0.12 * t, d + 0.08 * t, 0.08 * t), 0.027 * t, m, 5, 3, 1, 0.05); A.fuseau((s + g * 0.03 * t, d, 0.28 * t), (s + g * 0.045 * t, d, 0.42 * t), 0.02 * t, m, 5, 2, 1.4, 0.1) if lapin else balle(A, s + g * 0.055 * t, d + 0.01 * t, 0.265 * t, 0.027 * t, m, 6, 3)
    bete(-0.15, 0, 1.15, 'c-peluche', 'c-peluche2'); bete(0.15, 0.02, 0.95, 'c-pastel', 'c-blanc', True)
def camions(A):
    """Des jouets de bois : un camion à benne, un train de cubes, une toupie."""
    A.bloc(-0.16, 0.0, -0.05, 0.05, 0.04, 0.06, 'c-kraft', 'fagdh'); A.bloc(-0.16, -0.05, -0.05, 0.05, 0.065, 0.13, 'c-rouge', 'fagdh'); A.bloc(-0.04, 0.02, -0.05, 0.05, 0.04, 0.15, 'c-bleu', 'fagdh'); A.pan(-0.03, 0.01, 0.1, 0.135, 0.051, 'c-verre')
    for x in (-0.13, -0.03): [A.face([(x, y, 0.028)] + [(x + 0.028 * math.cos(t + e), y, 0.028 + 0.028 * math.sin(t + e)) for e in (0, math.pi / 4)], 'c-noir', (0, y, 0)) for y in (-0.052, 0.052) for t in (math.pi * k / 4 for k in range(8))]
    for k, m in enumerate(('c-jaune', 'c-vert', 'c-orange', 'c-violet')): tourne_bloc(A, 0.1 + 0.062 * (k % 3) + 0.03 * (k == 3) - 0.06 * (k == 3), 0.02, 0.055 if k == 3 else 0.0, 0.055, 0.055, 0.055, 0.2 * k, m, faces='fagdh')
    A.tour(0.03, 0.11, 0, [(0.004, 0), (0.045, 0.045), (0.02, 0.065), (0.006, 0.07), (0.006, 0.11), (0, 0.11)], 'c-turquoise', 9)
def moulins(A):
    """Un pot de moulins à vent."""
    A.tour(0, 0, 0, [(0.075, 0), (0.095, 0.2), (0.085, 0.2), (0.08, 0.15), (0, 0.15)], 'c-blanc', 10); R = random.Random(3); T = ('c-rouge', 'c-jaune', 'c-bleu', 'c-rose', 'c-vert', 'c-orange')
    for k in range(5):
        a = 1.26 * k + 0.4; r = R.uniform(0.09, 0.16); x, y, z = r * math.cos(a), r * math.sin(a) * 0.6, R.uniform(0.42, 0.68); tube(A, [(x * 0.3, y * 0.3, 0.152), (x, y, z)], 0.004, 'c-blanc', 3)
        for i in range(6): t = math.pi * i / 3 + k; e = t + 0.85; deux(A, [(x, y + 0.012, z), (x + 0.085 * math.cos(t), y + 0.012, z + 0.085 * math.sin(t)), (x + 0.075 * math.cos(e), y + 0.03, z + 0.075 * math.sin(e))], T[(k + i % 2 * 3) % 6], (0.2 * math.cos(t), 1, 0.2 * math.sin(t)))
def cabas(A):
    """Trois grands cabas tissés à rayures, pleins de papier, debout."""
    for s, d, t, a in ((-0.2, -0.04, 1.0, 0.1), (0.2, -0.05, 0.86, -0.2), (0.02, 0.17, 0.66, 0.15)):
        c, q = math.cos(a), math.sin(a); l, p, h = 0.36 * t, 0.17 * t, 0.36 * t; tourne_bloc(A, s, d, 0, l, p, h, a, 'cabas', 'c-pastel')
        for g in (-1, 1): y = g * p / 2; M = lambda u, z: (s + u * c - y * q, d + u * q + y * c, z); tube(A, [M(-l * 0.24, h * 0.96), M(-l * 0.18, h * 1.3), M(l * 0.18, h * 1.3), M(l * 0.24, h * 0.96)], 0.009 * t, 'c-rouge', 4)
def lampions(A):
    """Trois lampions de papier pendus au plafond (à poser à z = 2,05) : leurs fils finissent à 2,95 m."""
    for x, y, z, r, m in ((-0.3, 0.0, 0.3, 0.15, 'c-rose'), (0.02, 0.05, 0.08, 0.18, 'c-jaune'), (0.34, -0.03, 0.4, 0.13, 'c-turquoise')):
        A.tour(x, y, z, [(r * 0.35, 0), (r * 0.8, r * 0.28), (r, r * 0.9), (r * 0.8, r * 1.52), (r * 0.35, r * 1.8)], m, 10); A.tour(x, y, z + r * 1.8, [(0.003, 0), (0.003, HAUT - 2.05 - z - r * 1.8)], 'c-gris', 3)
def presse(A):
    """Le meuble à journaux : 90 cm × 1,5 m, trois étages de unes inclinées qui se recouvrent, les quotidiens en bas."""
    w = 0.45; [A.bloc(*sorted((g * w, g * (w - 0.022))), -0.2, 0.14, 0, 1.5, 'acajou', 'fgdah') for g in (-1, 1)]; A.pan(-w, w, 0, 1.5, -0.19, 'acajou', dos=True); A.pan(-w, w, 0.3, 1.5, -0.16, 'c-brun', 0.8); A.bloc(-w + 0.022, w - 0.022, -0.19, 0.14, 0, 0.3, 'acajou', 'fh'); R = random.Random(6)
    for k, x in enumerate((-0.215, 0.215)): [tourne_bloc(A, x + R.uniform(-0.006, 0.006), -0.02, 0.3 + 0.022 * i, 0.37, 0.27, 0.02, R.uniform(-0.03, 0.03), 'c-papier', faces='fgdh') for i in range(3 - k)]; z = 0.3 + 0.022 * (3 - k) + 0.001; A.face([(x - 0.18, 0.11, z), (x + 0.18, 0.11, z), (x + 0.18, -0.15, z), (x - 0.18, -0.15, z)], ('journal', (0, 0, 1, 1)), (0, 0, 1))
    for i, z in enumerate((0.55, 0.86, 1.17)):
        d = 0.1 - 0.05 * i; A.plat(-w + 0.022, w - 0.022, -0.16, d + 0.02, z, 'acajou'); A.pan(-w + 0.022, w - 0.022, z - 0.015, z + 0.045, d + 0.02, 'acajou')
        for k in range(4): x = -0.315 + 0.21 * k; e = 0.004 * k; tuile(A, UNES[(k + 2 * i + i // 2) % 4], x - 0.1, x + 0.1, z + 0.004, z + 0.265, d - 0.004 - e, penche=0.075); A.face([(x - 0.1, d - 0.079 - e, z + 0.265), (x + 0.1, d - 0.079 - e, z + 0.265), (x + 0.1, d - 0.1 - e, z + 0.262), (x - 0.1, d - 0.1 - e, z + 0.262)], 'c-papier', (0, 0, 1))
def grattage(A):
    """Le présentoir de jeux à gratter du comptoir : trois gradins de tickets, tourné vers le client."""
    w = 0.24; A.bloc(-w, w, -0.1, 0.1, 0, 0.02, 'c-ardoise', 'fgdha')
    for i in range(3): d, z = 0.09 - 0.055 * i, 0.02 + 0.105 * i; tuile(A, 'tickets', -w + 0.01, w - 0.01, z, z + 0.135, d, part=(0, 0.5 * (i % 2), 1, 0.5 + 0.5 * (i % 2)), penche=0.03)
    [A.face([(g * w, 0.1, 0.02), (g * w, -0.1, 0.02), (g * w, -0.08, 0.37), (g * w, -0.04, 0.37)], 'c-ardoise', (g, 0, 0)) for g in (-1, 1)]; A.pan(-w, w, 0.02, 0.37, -0.085, 'c-ardoise', dos=True); A.plat(-w, w, -0.08, -0.045, 0.37, 'c-ardoise')
def briquets(A):
    """Un tourniquet de briquets : quatre rangs de petites couleurs, un chapeau."""
    T = ('c-rouge', 'c-jaune', 'c-bleu', 'c-vert', 'c-orange', 'c-violet', 'c-rose', 'c-turquoise', 'c-blanc', 'c-noir'); A.tour(0, 0, 0, [(0.085, 0), (0.085, 0.015), (0.02, 0.025), (0.02, 0.4)], 'acier', 10)
    for i in range(4):
        z = 0.05 + 0.088 * i; A.tour(0, 0, z, [(0.0, 0), (0.092, 0), (0.092, 0.008), (0.02, 0.008)], 'c-blanc', 10)
        for k in range(9): t = 2 * math.pi * (k + 0.5 * (i % 2)) / 9; tourne_bloc(A, 0.076 * math.cos(t), 0.076 * math.sin(t), z + 0.008, 0.022, 0.012, 0.058, t - math.pi / 2, T[(k * 3 + i) % 10], 'acier', 'fgd')
    A.tour(0, 0, 0.4, [(0.06, 0), (0.06, 0.02), (0, 0.03)], 'c-carotte', 10)
def pipes(A):
    """Cinq pipes sur leur râtelier d'acajou, une blague de cuir."""
    A.bloc(-0.22, 0.22, -0.07, 0.07, 0, 0.02, 'acajou', 'fgdah'); A.bloc(-0.22, 0.22, -0.05, -0.035, 0.1, 0.12, 'acajou', 'fgdahb'); [A.bloc(x - 0.01, x + 0.01, -0.055, -0.03, 0.02, 0.12, 'acajou', 'fgd') for x in (-0.21, 0.21)]
    for k, m in enumerate(('c-brun', 'c-cedre', 'c-noir', 'c-tabac', 'c-bordeaux')): x = -0.16 + 0.08 * k; A.tour(x, 0.03, 0.02, [(0.012, 0), (0.021, 0.015), (0.022, 0.045), (0.016, 0.045), (0.012, 0.02)], m, 8); tube(A, [(x, 0.012, 0.032), (x, -0.02, 0.07), (x, -0.03, 0.13), (x, -0.022, 0.16)], 0.006, m if k % 2 else 'c-noir', 5)
def cigares(A):
    """Une cave à cigares ouverte : deux rangs couchés, bague de couleur, couvercle doublé."""
    l, p = 0.17, 0.11; A.bloc(-l, l, -p, p, 0, 0.075, 'acajou', 'fgda'); A.plat(-l, l, -p, p, 0.045, 'c-cedre'); [A.plat(*q, 0.075, 'acajou') for q in ((-l, l, p - 0.012, p), (-l, l, -p, -p + 0.012), (-l, -l + 0.012, -p, p), (l - 0.012, l, -p, p))]
    for k in range(10): x = -l + 0.028 + 0.0315 * k; A.fuseau((x, -p + 0.02, 0.056), (x, p - 0.02, 0.056), 0.0135, 'c-tabac' if k % 3 else 'c-brun', 5, 2, 1, 0.55); A.bloc(x - 0.0142, x + 0.0142, 0.03, 0.046, 0.056, 0.0708, 'c-carotte' if k % 2 else 'laiton', 'h')
    A.face([(-l, -p, 0.075), (l, -p, 0.075), (l, -p - 0.07, 0.27), (-l, -p - 0.07, 0.27)], 'c-cedre', (0, 1, 0.3)); A.face([(-l, -p - 0.014, 0.07), (l, -p - 0.014, 0.07), (l, -p - 0.084, 0.27), (-l, -p - 0.084, 0.27)], 'acajou', (0, -1, -0.3)); A.face([(-l, -p - 0.07, 0.27), (l, -p - 0.07, 0.27), (l, -p - 0.084, 0.27), (-l, -p - 0.084, 0.27)], 'acajou', (0, 0, 1)); A.face([(-0.08, -p - 0.024, 0.15), (0.08, -p - 0.024, 0.15), (0.08, -p - 0.049, 0.22), (-0.08, -p - 0.049, 0.22)], 'c-bordeaux', (0, 1, 0.3))
def confiseries(A):
    """Les confiseries du comptoir : un gradin de petites boîtes ouvertes et deux bocaux."""
    R = random.Random(9); T = ('c-rose', 'c-vert', 'c-jaune', 'c-bleu', 'c-rouge', 'c-menthe', 'c-orange', 'c-violet')
    for i in range(2):
        for k in range(4): tourne_bloc(A, -0.15 + 0.1 * k, 0.05 - 0.1 * i, 0.0, 0.092, 0.09, 0.045 + 0.055 * i, 0.0, T[(k + 5 * i) % 8], 'c-ardoise', 'fgdh'); [A.fuseau((-0.18 + 0.1 * k + 0.03 * j, 0.02 - 0.1 * i, 0.055 + 0.055 * i), (-0.18 + 0.1 * k + 0.03 * j, 0.08 - 0.1 * i, 0.055 + 0.055 * i), 0.013, T[(k + j + 3 * i + 1) % 8], 4, 1, 1, 0.8) for j in range(3)]
    for x, m in ((0.3, 'c-ambre'), (0.42, 'c-rose')): A.tour(x, -0.02, 0, [(0.05, 0), (0.055, 0.12), (0.04, 0.14)], m, 9); A.tour(x, -0.02, 0.14, [(0.048, 0), (0.048, 0.025), (0, 0.03)], 'c-carotte', 9)
def frigo(A):
    """L'armoire à boissons, 62 cm × 1,9 m : porte vitrée, lumière froide, quatre rangs de canettes et de bouteilles sans nom."""
    w, p, h = 0.31, 0.28, 1.9; A.bloc(-w, w, -p, p, 0, 0.2, 'c-noir', 'fgda'); [A.bloc(*sorted((g * w, g * (w - 0.03))), -p, p, 0.2, h - 0.24, 'c-noir', 'fgda') for g in (-1, 1)]; A.bloc(-w, w, -p, p, h - 0.24, h, 'c-carotte', 'fgdahb'); A.pan(-w, w, 0.2, h, -p, 'c-noir', dos=True); A.pan(-w + 0.03, w - 0.03, 0.2, h - 0.24, -p + 0.03, 'c-froid', k=1.25)
    A.pan(-0.2, 0.2, h - 0.15, h - 0.09, p + 0.002, 'c-papier', k=1.4); A.bloc(w - 0.055, w - 0.035, p, p + 0.03, 0.75, 1.15, 'acier', 'fgdhb'); R = random.Random(4); T = ('c-rouge', 'c-orange', 'c-bleu', 'c-vert', 'c-jaune', 'c-noir', 'c-ciel', 'c-violet')
    [A.joue(g * (w - 0.032), p - 0.02, p - 0.004, 0.2, h - 0.24, 'lumiere', -g, k=2.2) for g in (-1, 1)]
    for i, z in enumerate((0.24, 0.6, 0.94, 1.28)):
        A.plat(-w + 0.03, w - 0.03, -p + 0.03, p - 0.05, z, 'c-gris'); A.pan(-w + 0.03, w - 0.03, z - 0.02, z, p - 0.05, 'c-papier')
        for k in range(7):
            m = T[(k // 2 + 3 * i) % 8]; x = -0.234 + 0.078 * k; d = p - 0.1 - R.uniform(0, 0.03)
            if (i, k) in ((1, 5), (2, 1)): continue
            if i % 2: A.tour(x, d, z, [(0.033, 0), (0.033, 0.115), (0.027, 0.125)], m, 6, demi=True, k=None); A.plat(x - 0.025, x + 0.025, d - 0.02, d + 0.02, z + 0.123, 'acier')
            else: A.tour(x, d, z, [(0.031, 0), (0.031, 0.15), (0.013, 0.2), (0.013, 0.235)], m, 6, demi=True); A.tour(x, d, z + 0.225, [(0.016, 0), (0.016, 0.02), (0, 0.02)], 'c-papier', 4, demi=True)
def carotte(A):
    """L'enseigne rouge du buraliste, un losange allongé pendu au plafond, à lire de la rue (à poser à z = 1,85)."""
    h, w, e = 0.82, 0.17, 0.05; P = [(0, 0), (w, h * 0.24), (w, h * 0.76), (0, h), (-w, h * 0.76), (-w, h * 0.24)]
    for g in (1, -1): A.face([(g * x, g * e, z) for x, z in ((-w, h * 0.24), (w, h * 0.24), (w, h * 0.76), (-w, h * 0.76))], ('tabac', (0, 0.1, 1, 0.9)), (0, g, 0)); [A.face([(-w, g * e, a), (w, g * e, a), (0, g * e, b)], 'c-carotte', (0, g, 0), k=1.25) for a, b in ((h * 0.24, 0), (h * 0.76, h))]
    for (a, b), (c, d) in zip(P, P[1:] + P[:1]): A.face([(a, -e, b), (c, -e, d), (c, e, d), (a, e, b)], 'c-blanc', (d - b, 0, a - c))
    A.tour(0, 0, h, [(0.006, 0), (0.006, HAUT - 1.85 - h)], 'c-noir', 4)
def tirage(A):
    """Le caisson lumineux des jeux, pendu au plafond ou posé au mur (à poser à z = 2,2)."""
    A.bloc(-0.4, 0.4, -0.05, 0.05, 0, 0.32, 'c-ardoise', 'gdhb'); image(A, 'tirage', 0.8, 0, 0.32, 0, 0.05); [A.tour(x, 0, 0.32, [(0.005, 0), (0.005, HAUT - 2.2 - 0.32)], 'acier', 3) for x in (-0.3, 0.3)]
def mange_debout(A):
    """La table haute où l'on coche sa grille : plateau rond, feuillets, crayons, un gobelet."""
    A.tour(0, 0, 0, [(0.23, 0), (0.23, 0.015), (0.04, 0.03), (0.03, 0.05), (0.03, 1.02), (0.29, 1.03), (0.3, 1.045), (0.3, 1.06), (0, 1.06)], 'laiton', 14); A.tour(0, 0, 1.061, [(0.285, 0), (0, 0.001)], 'acajou', 14)
    for x, y, a, m in ((-0.09, 0.09, 0.3, 'c-papier'), (0.1, 0.02, -0.4, 'c-pastel'), (-0.03, -0.11, 1.1, 'c-papier')): c, q = math.cos(a), math.sin(a); A.face([(x + u * c - v * q, y + u * q + v * c, 1.065) for u, v in ((-0.055, 0.075), (0.055, 0.075), (0.055, -0.075), (-0.055, -0.075))], m, (0, 0, 1))
    A.tour(0.14, -0.13, 1.062, [(0.03, 0), (0.034, 0.09), (0.028, 0.08)], 'c-nuit', 8); [A.fuseau((0.14, -0.13, 1.08), (0.14 + x, -0.13 + y, 1.2), 0.005, m, 4, 2, 1, 0.8) for x, y, m in ((0.03, 0.01, 'c-jaune'), (-0.02, 0.02, 'c-rouge'), (0, -0.03, 'c-bleu'))]
def cube(mat, l, h, filet=None):
    """Un socle de vitrine, dessus à `h`."""
    def f(A): A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0, h, mat, 'fgdah', 0.6); filet and A.pan(-l / 2, l / 2, h - 0.03, h - 0.015, l / 2 + 0.002, filet)
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def reglette(A): A.bloc(-0.6, 0.6, -0.05, 0.05, 0.62, 0.68, 'c-blanc', 'fagdh'); A.moulure(-0.6, 0.6, [(0.03, 0.62), (0.02, 0.6), (-0.02, 0.6), (-0.03, 0.62)][::-1], 'c-blanc'); A.plat(-0.58, 0.58, -0.045, 0.045, 0.618, 'lumiere', False, k=2.6); [A.tour(x, 0, 0.68, [(0.004, 0), (0.004, HAUT - 2.15 - 0.68)], 'acier', 3) for x in (-0.45, 0.45)]
def opale(A): A.tour(0, 0, 0, [(0, 0), (0.07, 0.012), (0.125, 0.06), (0.14, 0.12), (0.12, 0.19), (0.06, 0.235)], 'lumiere', 12, k=2.1); A.tour(0, 0, 0.23, [(0.065, 0), (0.05, 0.05), (0.008, 0.06), (0.008, HAUT - 2.15 - 0.23)], 'laiton', 8)


PIECES = {
    'gondole-menage': gondole(('c-ciel', 'c-turquoise', 'c-vert', 'c-anis', 'c-jaune', 'c-blanc'), 'melange', 31, 'c-bleu'), 'gondole-jouets': gondole(('c-rouge', 'c-jaune', 'c-bleu', 'c-orange', 'c-vert', 'c-rose'), 'boites', 32, 'c-rouge'),
    'gondole-pastel': gondole(('c-pastel', 'c-menthe', 'c-ciel', 'c-creme', 'c-rose', 'c-kraft'), 'melange', 33, 'c-rose'),
    'seaux-vifs': seaux(('c-rouge', 'c-jaune', 'c-bleu', 'c-vert')), 'seaux-doux': seaux(('c-turquoise', 'c-blanc', 'c-rose')), 'bassines': bassines, 'balais': balais, 'ballons': ballons, 'bac-soldes': bac, 'parapluies': parapluies, 'escabeau': escabeau, 'paniers': paniers, 'arrosoirs': arrosoirs,
    'boites': boites_rangement, 'flacons': flacons, 'peluches': peluches, 'camions': camions, 'moulins': moulins, 'cabas': cabas, 'lampions': lampions,
    'presse': presse, 'grattage': grattage, 'briquets': briquets, 'pipes': pipes, 'cigares': cigares, 'confiseries': confiseries, 'frigo': frigo, 'carotte': carotte, 'tirage': tirage, 'mange-debout': mange_debout,
    'socle-acajou': cube('acajou', 0.42, 0.22, 'laiton'), 'socle-acajou-haut': cube('acajou', 0.36, 0.42, 'laiton'), 'cube-jaune': cube('c-jaune', 0.42, 0.24), 'cube-bleu': cube('c-bleu', 0.38, 0.4),
    'caisse': K.caisse('c-noir', 'c-ardoise'), 'reglette': reglette, 'opale': opale}


SIEGES = {}
MURALES = ()
# la boutique modèle, 9 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    ('gondole-menage', 0.75, -1.65, SOL, 90), ('gondole-jouets', 2.05, -1.65, SOL, 90), ('gondole-pastel', 3.3, -2.35, SOL), ('seaux-vifs', 0.45, -0.55, SOL), ('seaux-doux', 0.85, -0.5, SOL), ('bassines', 1.35, -0.5, SOL), ('balais', 2.85, -1.35, SOL), ('ballons', 3.3, -0.55, SOL), ('bac-soldes', 5.35, -0.6, SOL), ('parapluies', 8.7, -1.3, SOL),
    ('escabeau', 1.4, -2.55, SOL), ('paniers', 1.4, -1.1, SOL), ('arrosoirs', 1.95, -0.5, SOL), ('boites', 2.55, -0.6, SOL), ('flacons', 6.15, -0.4, SOL), ('peluches', 6.65, -0.45, SOL), ('camions', 7.15, -0.4, SOL), ('moulins', 7.5, -0.45, SOL), ('cabas', 8.1, -0.5, SOL), ('lampions', 2.05, -0.75, 2.05),
    ('presse', 8.35, -1.9, SOL, -90), ('caisse', 5.4, -2.25, C), ('grattage', 6.2, -2.15, C), ('briquets', 6.6, -2.13, C), ('pipes', 4.95, -2.2, C), ('cigares', 7.6, -2.2, C), ('confiseries', 6.9, -2.2, C), ('frigo', 4.25, -2.62, SOL), ('mange-debout', 7.45, -1.2, SOL),
    ('carotte', 6.9, -0.4, 1.85), ('tirage', 5.35, -0.35, 2.2), ('socle-acajou', 5.75, -1.45, SOL), ('socle-acajou-haut', 6.25, -1.45, SOL), ('cube-jaune', 4.3, -0.35, SOL), ('cube-bleu', 4.75, -1.45, SOL), ('reglette', 0.9, -1.6, 2.15), ('reglette', 3.4, -1.6, 2.15), ('opale', 5.5, -1.7, 2.15), ('opale', 7.4, -1.9, 2.15)]


# ---------------------------------------------------------------- l'adresse
def comptoir(A, a, b, style):
    """Le comptoir, à 2 m de la vitre : au tabac, des caissons d'acajou filetés de laiton sous un dessus clair ; au bazar, un caisson blanc et sa bande jaune, un tapis de caisse."""
    A.part = 'comptoir'; d, f, z = -2.0, -2.5, C; tabac = style == 'tabac'; m = 'acajou' if tabac else 'c-blanc'; A.pan(a, b, SOL, SOL + 0.08, d - 0.04, 'c-noir'); [A.joue(x, f, d, SOL, z - 0.04, m, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z - 0.04, f, m, 1.5, dos=True)
    if tabac:
        n = max(1, round((b - a) / 0.6)); w = (b - a) / n
        for k in range(n): x0, x1, y0, y1 = a + w * k, a + w * (k + 1), SOL + 0.08, z - 0.04; A.pan(x0, x1, y0, y1, d, m, 0.7); p, q, i, j, e = x0 + 0.07, x1 - 0.07, y0 + 0.09, y1 - 0.09, 0.014; [A.pan(*P, d + 0.004, 'laiton') for P in ((p, q, i, i + e), (p, q, j - e, j), (p, p + e, i + e, j - e), (q - e, q, i + e, j - e))]; A.pan(p + 0.04, q - 0.04, i + 0.04, j - 0.04, d + 0.003, 'c-bordeaux')
        tube(A, [(a + 0.05, d + 0.09, SOL + 0.2), (b - 0.05, d + 0.09, SOL + 0.2)], 0.018, 'laiton', 6); [A.bloc(x - 0.012, x + 0.012, d, d + 0.09, SOL + 0.19, SOL + 0.21, 'laiton', 'gdhb') for x in (a + 0.12, b - 0.12)]
        A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.06, z - 0.04, z, 'c-creme', 'fgdhab', 0.8); A.pan(a - 0.03, b + 0.03, z - 0.03, z - 0.012, d + 0.062, 'laiton')
    else:
        A.pan(a, b, SOL + 0.08, z - 0.34, d, m, 0.7); A.pan(a, b, z - 0.34, z - 0.12, d + 0.004, 'c-jaune', 0.7); A.pan(a, b, z - 0.12, z - 0.04, d, m, 0.7); n = max(2, round((b - a) / 0.3)); w = (b - a) / n
        for k in range(n): x = a + w * (k + 0.5); A.face([(x + 0.045 * math.cos(t), d + 0.007, z - 0.23 + 0.045 * math.sin(t)) for t in (0, 1.57, 3.14, 4.71)], 'c-rouge' if k % 2 else 'c-blanc', (0, 1, 0))
        A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.04, z - 0.04, z, 'c-gris', 'fgdhab', 0.8)
def salle(A, style='bazar', comptoirs=(), depart=0.0, ton=None, bas=None, prof=PROF, haut=HAUT, meubles=True):
    """La salle, dans l'un des deux `STYLES`. `comptoirs` [(s0, s1)] : façade à 2 m de la vitre, dessus à `COMPTOIR` ; `depart` (m) : où commence le mur peint, lu en aller et retour."""
    K.coque(A, __import__('sys').modules[__name__], STYLES[style], depart, ton, bas, prof, haut, lampes=(1.15, 0.16, 2.2) if style == 'bazar' else ())
    with A.dedans(): [comptoir(A, a, b, style) for a, b in comptoirs]
def poser(A, liste): K.poser(A, PIECES, liste)
SALLE = dict(style='tabac', comptoirs=((4.7, 7.9),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE); K.devanture_modele(A, L, 'acajou'); A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le bureau de tabac : le comptoir et son mur de paquets, la presse, la carotte
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='tabac', comptoirs=((0.5, 3.1),), depart=0.0), pieces=[
        ('caisse', 0.95, -2.25, C), ('grattage', 1.75, -2.15, C), ('briquets', 2.15, -2.13, C), ('confiseries', 2.5, -2.2, C), ('presse', 0.36, -1.25, SOL, 90), ('frigo', 4.3, -2.62, SOL), ('mange-debout', 1.6, -0.95, SOL), ('carotte', 2.75, -0.4, 1.85), ('tirage', 1.2, -0.3, 2.2), ('opale', 1.2, -1.75, 2.15), ('opale', 2.8, -1.75, 2.15), ('parapluies', 2.8, -0.55, SOL)]),
    # le bazar : trois gondoles en épi, seaux, ballons, balais, bac de déballage, lampions
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='bazar', comptoirs=((4.4, 6.1),), depart=0.3), lampes=[(s, -0.8, 2.6, 1.05) for s in (1.1, 3.2, 5.3, 7.4, 9.5)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 4.4, 7.2, 9.6)] + [(s, -2.5, 2.6, 0.9) for s in (0.9, 3.2, 5.4, 7.6, 9.8)], pieces=[
        ('gondole-menage', 1.0, -1.7, SOL, 90), ('gondole-jouets', 2.5, -1.7, SOL, 90), ('gondole-pastel', 8.1, -1.75, SOL, 90), ('escabeau', 9.6, -1.6, SOL, 35), ('caisse', 4.9, -2.25, C), ('ballons', 3.9, -0.6, SOL), ('bac-soldes', 7.1, -0.75, SOL), ('seaux-vifs', 0.5, -0.45, SOL), ('bassines', 1.55, -0.45, SOL), ('balais', 3.25, -0.5, SOL),
        ('boites', 8.3, -0.5, SOL), ('lampions', 8.2, -0.7, 2.05)]),
}
