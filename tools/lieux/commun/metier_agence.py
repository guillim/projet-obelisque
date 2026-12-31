"""T1051 (docs/lieux/devantures-hd.md, « L'agence ») : le dedans des banques, assurances, agences d'intérim et bureaux de poste, sans nom ni logo.

Même contrat que `metier_boulangerie.py` : un atlas (matières, mur du fond, images), des pièces à taille réelle dans leur repère (`PIECES`), une salle
dessinée à l'adresse (`salle`), une boutique modèle où la lumière des pièces est cuite (`modele`). Deux styles sortent du même atlas : 'clair' (chêne
blond, dalles de moquette, bureau vitré au fond) et 'boise' (noyer, parquet, bibliothèque). Un poste de conseil (`poste`) tourne d'un bloc."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import deux, feuille_, image, pot
from metier_restaurant import tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'agence', 8.4, 3.0, 2.95, 0.6, (1.06, 1.0, 0.9)          # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.0) for s in (1.1, 3.1, 5.1, 7.2)] + [(s, -1.7, 2.6, 1.0) for s in (1.4, 4.2, 7.0)] + [(s, -2.5, 2.6, 0.85) for s in (0.9, 3.2, 5.4, 7.6)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'clair': dict(mur=(0.0, 4.9), ton='c-ivoire', bas='c-canard', sol='moquette', bois='chene'), 'boise': dict(mur=(4.9, 8.28), ton='c-sable', bas='noyer', sol='chene', bois='noyer')}
TABLE, COMPTOIR, BASSE, HAUTEUR = 0.74, 1.08, 0.4, HAUT - SOL                       # dessus d'un bureau, de l'accueil, d'une table basse, depuis le sol de la salle
T, C, B = SOL + TABLE, SOL + COMPTOIR, SOL + BASSE
FOND = -PROF + 0.03                                                                 # `d` d'une pièce de mur
DALLE = 64                                                                          # en texels : une dalle de moquette (50 cm)

MATIERES = {
    'chene': ((206, 164, 112), 'bois', 0.2, 0.6, 0.0, 4), 'noyer': ((104, 66, 42), 'bois', 0.3, 0.5, 0.0, 5), 'moquette': ((148, 156, 160), 'toile', 0.13, 0.95, 0.0, 6), 'tissu': ((50, 106, 110), 'toile', 0.1, 0.95, 0.0, 7),
    'laine': ((214, 152, 60), 'toile', 0.1, 0.95, 0.0, 8), 'cuir': ((126, 74, 44), 'croute', 0.12, 0.45, 0.0, 9), 'acier': ((186, 190, 194), 'brosse', 0.1, 0.5, 0.5, 3), 'laiton': ((200, 154, 84), 'brosse', 0.12, 0.5, 0.55, 10)}
COULEURS = {
    'lumiere': (255, 250, 238), 'c-noir': (36, 37, 40), 'c-blanc': (244, 243, 238), 'c-ivoire': (232, 228, 216), 'c-gris': (150, 156, 160), 'c-ardoise': (78, 86, 94), 'c-canard': (44, 104, 108), 'c-sable': (214, 198, 172),
    'c-corail': (212, 104, 78), 'c-miel': (226, 172, 76), 'c-ciel': (150, 188, 204), 'c-vert': (30, 104, 72, 0.25), 'c-feuille': (66, 108, 58), 'c-feuille2': (112, 148, 80), 'c-terre': (190, 112, 78), 'c-vin': (70, 48, 34),
    'c-chocolat': (86, 60, 42), 'c-papier': (250, 248, 240), 'c-encre': (52, 66, 92), 'c-mousse': (120, 142, 112), 'c-eau': (170, 206, 222, 0.42), 'c-prune': (112, 72, 92)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 704, 576),))


# ---------------------------------------------------------------- le mur du fond
def _classeurs(p, R, x0, x1, y, h, tons, livres=False):
    """Un rayon de classeurs (ou de livres reliés), par paquets, avec des vides, un pot, une boîte."""
    x = x0 + 0.03
    while x < x1 - 0.09:
        g = R.random()
        if g < 0.74:
            c = R.choice(tons)
            for _ in range(R.randint(3, 7)):
                l = R.uniform(0.022, 0.04) if livres else R.uniform(0.055, 0.068); q = h * (R.uniform(0.62, 0.86) if livres else R.uniform(0.76, 0.8))
                if x + l > x1 - 0.03: break
                v = teinte(R, c, 0.12); p.boite(x, x + l - 0.004, y, y + q, 0.05 + R.uniform(0, 0.012), v)
                if livres: [p.boite(x + 0.002, x + l - 0.006, y + q * k, y + q * k + 0.012, 0.066, (206, 164, 96)) for k in (0.2, 0.74)]
                else: p.boite(x + 0.012, x + l - 0.016, y + q * 0.52, y + q * 0.84, 0.066, (240, 238, 230)); p.boule(x + l / 2 - 0.002, y + q * 0.2, 0.012, 0.012, 0.06, (60, 62, 66))
                x += l
        elif g < 0.88: l = R.uniform(0.16, 0.24); x + l < x1 - 0.03 and (p.boite(x, x + l, y, y + h * 0.5, 0.06, teinte(R, (196, 170, 132), 0.08)), p.boite(x + l * 0.35, x + l * 0.65, y + h * 0.2, y + h * 0.32, 0.066, (240, 236, 224))); x += l
        else:
            if x + 0.16 < x1: p.tour(x + 0.08, y, [(0, 0.04), (0.09, 0.055)], 0.03, (236, 232, 222)); [p.boule(x + 0.08 + R.gauss(0, 0.045), y + 0.15 + R.gauss(0, 0.03), 0.03, 0.013, 0.09, teinte(R, (92, 132, 74), 0.2), R.uniform(-1.4, 1.4)) for _ in range(16)]
            x += 0.18
        x += R.uniform(0.015, 0.09)


def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (236, 232, 220)); R = random.Random(8); p.c *= (1 + 0.03 * bruit(p.h, p.w, (30, 44), 8))[..., None]
    # 1. le clair : rayonnage de classeurs, bureau vitré éclairé, tasseaux de chêne autour d'un panneau de couleur
    p.boite(0, 4.9, 0, 0.1, 0.03, (150, 152, 150)); p.boite(0.08, 1.52, 0.1, 2.3, 0.02, (120, 90, 60))
    for i, y in enumerate((0.72, 1.12, 1.5, 1.88)): p.boite(0.08, 1.52, y - 0.03, y, 0.12, (212, 172, 120)); _classeurs(p, R, 0.11, 1.49, y, 0.37, ((44, 104, 108), (226, 224, 216), (212, 104, 78), (86, 96, 108), (222, 170, 80)))
    for x in (0.08, 0.79, 1.49): p.boite(x, x + 0.03, 0.1, 2.3, 0.13, (212, 172, 120))
    p.boite(0.08, 1.52, 2.27, 2.31, 0.14, (212, 172, 120)); [p.boite(a, a + 0.68, 0.12, 0.67, 0.11, (224, 220, 208)) for a in (0.11, 0.81)]; [p.boite(a, a + 0.02, 0.36, 0.48, 0.13, (90, 92, 96)) for a in (0.74, 0.84)]
    a, b = 1.72, 3.34; z, X, Y = p._zone(a, b, 0.05, 2.45); p.e[z] = 0; m = Y > 0.62; g = np.where(m[..., None], lin((226, 220, 204)), lin((126, 134, 140))) * (0.72 + 0.5 * np.exp(-((X - 2.7) / 0.7) ** 2 - ((Y - 1.7) / 0.8) ** 2))[..., None]; p.c[z] = g
    p.boite(1.8, 2.42, 1.12, 2.12, 0.004, (250, 250, 244), 1.35); [p.boite(1.8, 2.42, 1.14 + 0.055 * k, 1.158 + 0.055 * k, 0.006, (196, 204, 206)) for k in range(18)]      # la fenêtre du bureau et son store
    p.boite(2.64, 3.12, 1.4, 1.43, 0.03, (206, 162, 108)); p.boite(2.64, 3.12, 1.8, 1.83, 0.03, (206, 162, 108)); _classeurs(p, R, 2.62, 3.12, 1.43, 0.3, ((160, 178, 180), (222, 218, 206), (150, 166, 170))); p.boite(2.7, 2.94, 1.83, 1.95, 0.03, (214, 196, 160))                    # deux étagères pâles : rien qu'on reconnaisse quand le mur se répète
    p.boite(1.95, 3.02, 0.76, 0.81, 0.03, (206, 162, 108)); [p.boite(x, x + 0.04, 0.3, 0.76, 0.02, (222, 222, 216)) for x in (2.0, 2.93)]; p.boite(2.2, 2.62, 0.9, 1.15, 0.03, (46, 48, 54)); p.boite(2.38, 2.44, 0.81, 0.9, 0.025, (60, 62, 66)); p.boite(2.74, 2.9, 0.81, 0.85, 0.034, (212, 104, 78)); p.boite(2.76, 2.92, 0.85, 0.875, 0.034, (240, 238, 230)); p.boite(2.24, 2.58, 0.42, 0.7, 0.012, (44, 100, 104))
    p.boite(a, b, 1.0, 1.16, 0.036, (216, 226, 226)); [p.boite(a + 0.03 + 0.1 * k, a + 0.075 + 0.1 * k, 1.05, 1.11, 0.038, (190, 208, 210)) for k in range(16)]          # la bande dépolie
    for x in (a - 0.03, 2.5, b - 0.02): p.boite(x, x + 0.05, 0.02, 2.5, 0.04, (70, 75, 80))
    for y in (0.02, 2.45): p.boite(a - 0.03, b + 0.03, y, y + 0.05, 0.04, (70, 75, 80))
    p.boite(2.6, 2.63, 0.95, 1.35, 0.12, (196, 200, 204))
    p.boite(3.52, 4.9, 0.1, 2.85, 0.01, (118, 84, 54)); [p.boite(3.53 + 0.0525 * k, 3.564 + 0.0525 * k, 0.1, 2.85, 0.05, teinte(R, (212, 168, 114), 0.06)) for k in range(26)]
    p.boite(3.78, 4.64, 1.18, 2.24, 0.07, (44, 104, 108)); p.boite(3.78, 4.64, 1.18, 1.52, 0.074, (34, 84, 90)); p.boule(4.38, 1.94, 0.13, 0.13, 0.072, (236, 186, 96), p=0.05); [p.boule(x, 1.5, r, h, 0.074 + e, c, p=0.06) for x, r, h, e, c in ((4.0, 0.2, 0.26, 0.002, (96, 150, 142)), (4.4, 0.22, 0.16, 0.004, (150, 186, 168)))]; p.boite(3.78, 4.64, 1.18, 1.46, 0.1, (28, 74, 80))
    # 2. le boisé : panneaux de noyer, bibliothèque dans une niche éclairée, porte à verre dépoli et ses laitons
    p.boite(4.9, 8.28, 0, 2.85, 0.01, (112, 72, 46)); p.boite(4.9, 8.28, 0, 0.14, 0.05, (74, 46, 30)); p.boite(4.9, 8.28, 0.86, 0.92, 0.05, (134, 88, 56)); p.boite(4.9, 8.28, 2.56, 2.64, 0.07, (134, 88, 56))
    for x0, x1 in ((4.98, 5.58), (7.62, 8.2)):
        for y0, y1 in ((0.22, 0.78), (1.0, 2.48)): p.boite(x0, x1, y0, y1, 0.035, (140, 92, 58)); p.boite(x0 + 0.03, x1 - 0.03, y0 + 0.03, y1 - 0.03, 0.012, (92, 58, 38)); p.boite(x0 + 0.07, x1 - 0.07, y0 + 0.07, y1 - 0.07, 0.03, (124, 80, 50))
    p.boite(5.66, 7.0, 0.22, 0.78, 0.035, (140, 92, 58)); [p.boite(x, x + 0.42, 0.27, 0.73, 0.04, (120, 78, 50)) for x in (5.7, 6.13, 6.55)]; [p.boule(x, 0.5, 0.014, 0.014, 0.05, (216, 172, 100)) for x in (6.08, 6.17, 6.59)]
    p.boite(5.66, 7.0, 0.94, 2.5, 0.0, (0, 0, 0)); z, X, Y = p._zone(5.7, 6.96, 0.96, 2.46); p.e[z] = 0; p.c[z] = lin((96, 64, 42))
    for y in (0.96, 1.34, 1.72, 2.1): p.boite(5.7, 6.96, y - 0.028, y, 0.12, (150, 100, 64)); _classeurs(p, R, 5.72, 6.94, y, 0.35, ((122, 44, 40), (46, 74, 62), (52, 66, 96), (176, 136, 84), (84, 56, 42)), True)
    for x in (5.66, 6.96): p.boite(x, x + 0.045, 0.94, 2.5, 0.13, (150, 100, 64))
    p.boite(5.66, 7.0, 2.46, 2.5, 0.13, (150, 100, 64)); p.boite(7.08, 7.54, 0.05, 2.36, 0.05, (140, 92, 58)); p.boite(7.12, 7.5, 0.05, 2.32, 0.03, (112, 72, 46)); p.boite(7.18, 7.44, 1.0, 2.24, 0.0, (0, 0, 0)); z, X, Y = p._zone(7.18, 7.44, 1.0, 2.24); p.e[z] = 0; p.c[z] = lin((226, 214, 184)) * (0.8 + 0.5 * (Y[..., None] - 1.0) / 1.24); p.boite(7.18, 7.44, 0.2, 0.86, 0.045, (128, 84, 52)); p.boite(7.45, 7.49, 0.96, 1.12, 0.07, (216, 172, 100))
    def lampe(X, Y): return 0.72 + 0.5 * np.exp(-((Y - 1.8) / 0.8) ** 2) * (0.85 + 0.15 * np.cos((X - 0.8) * 2 * math.pi / 1.65)) + 0.28 * np.exp(-((X - 6.33) / 0.75) ** 2 - ((Y - 1.7) / 0.8) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : quatre affiches sans marque, l'écran, le cadran
def _pousse(d, w, h):
    d.rectangle([0, 0, w, h], fill=(238, 230, 206)); d.ellipse([w * 0.2, h * 0.1, w * 0.86, h * 0.57], fill=(240, 188, 92)); d.pieslice([-w * 0.2, h * 0.6, w * 1.2, h * 1.2], 180, 360, fill=(122, 82, 56)); d.rectangle([0, h * 0.83, w, h], fill=(44, 104, 108))
    d.line([(w * 0.5, h * 0.66), (w * 0.49, h * 0.5), (w * 0.53, h * 0.3)], fill=(64, 108, 58), width=int(w * 0.035))
    for x, y, g, r in ((0.5, 0.52, -1, 0.3), (0.51, 0.42, 1, 0.32), (0.53, 0.32, -1, 0.22), (0.53, 0.3, 1, 0.17)): P = [(w * (x + g * r * t), h * (y - r * 0.42 * t - 0.09 * r / 0.3 * math.sin(math.pi * t) * s)) for s, T_ in ((1, range(11)), (-0.55, range(10, -1, -1))) for t in (k / 10 for k in T_)]; d.polygon(P, fill=(84, 138, 70) if g > 0 else (112, 160, 84))
    mot(d, w / 2, h * 0.945, h * 0.066, 'PROJETS', (246, 242, 230), 0.16)
def _equipe(d, w, h):
    d.rectangle([0, 0, w, h], fill=(150, 192, 200)); d.ellipse([w * 0.06, h * 0.06, w * 0.94, h * 0.7], fill=(222, 234, 230))
    for x, y, r, peau, cheveux, haut in ((0.27, 0.36, 0.13, (150, 98, 70), (40, 32, 30), (222, 168, 78)), (0.75, 0.35, 0.13, (232, 190, 160), (150, 84, 46), (64, 84, 118)), (0.5, 0.43, 0.15, (214, 162, 128), (66, 44, 34), (208, 98, 74))):
        q = w / h; d.pieslice([w * (x - r * 2), h * (y + r * q * 1.0), w * (x + r * 2), h * (y + r * q * 6.5)], 180, 360, fill=haut); d.rectangle([w * (x - r * 0.35), h * (y + r * q * 0.6), w * (x + r * 0.35), h * (y + r * q * 1.5)], fill=tuple(int(v * 0.88) for v in peau)); d.ellipse([w * (x - r * 1.06), h * (y - r * q * 1.22), w * (x + r * 1.06), h * (y + r * q * 0.75)], fill=cheveux); d.ellipse([w * (x - r * 0.82), h * (y - r * q * 0.8), w * (x + r * 0.82), h * (y + r * q * 1.02)], fill=peau)
        d.arc([w * (x - r * 0.4), h * (y + r * q * 0.05), w * (x + r * 0.4), h * (y + r * q * 0.62)], 20, 160, fill=(250, 244, 236), width=max(3, int(w * 0.016)))
    d.rectangle([0, h * 0.83, w, h], fill=(52, 66, 92)); mot(d, w / 2, h * 0.945, h * 0.06, 'ENSEMBLE', (246, 242, 230), 0.16)
def _horizon(d, w, h):
    [d.rectangle([0, h * 0.045 * k, w, h * 0.045 * (k + 1)], fill=(246 - 2 * k, 206 + 2 * k, 150 + 6 * k)) for k in range(12)]; d.ellipse([w * 0.5, h * 0.17, w * 0.8, h * 0.39], fill=(255, 246, 214))
    for y, a, f, c in ((0.42, 0.07, 5, (150, 170, 176)), (0.5, 0.05, 7, (104, 144, 140)), (0.58, 0.045, 4, (70, 122, 104))): d.polygon([(0, h)] + [(w * k / 20, h * (y - a * math.sin(f * k / 20 + y * 20))) for k in range(21)] + [(w, h)], fill=c)
    d.polygon([(w * 0.2, h * 0.83), (w * 0.62, h * 0.83), (w * 0.44, h * 0.73), (w * 0.62, h * 0.65), (w * 0.57, h * 0.6), (w * 0.53, h * 0.6), (w * 0.5, h * 0.65), (w * 0.24, h * 0.73)], fill=(244, 226, 186)); d.rectangle([0, h * 0.83, w, h], fill=(200, 92, 68)); mot(d, w / 2, h * 0.945, h * 0.066, 'DEMAIN', (250, 244, 232), 0.16)
def _ville(d, w, h):
    d.rectangle([0, 0, w, h], fill=(64, 92, 122)); d.ellipse([w * 0.66, h * 0.08, w * 0.86, h * 0.225], fill=(250, 238, 206))
    for x, y, l, c in ((0.02, 0.4, 0.22, (104, 132, 156)), (0.72, 0.34, 0.26, (92, 118, 144)), (0.2, 0.28, 0.2, (126, 152, 170))): d.rectangle([w * x, h * y, w * (x + l), h * 0.84], fill=c); [d.rectangle([w * (x + l * (0.2 + 0.4 * i)), h * (y + 0.04 + 0.075 * j), w * (x + l * (0.4 + 0.4 * i)), h * (y + 0.075 + 0.075 * j)], fill=(250, 214, 130) if (i + j) % 3 else (70, 92, 116)) for i in range(2) for j in range(5)]
    d.rectangle([w * 0.36, h * 0.52, w * 0.8, h * 0.84], fill=(242, 230, 206)); d.polygon([(w * 0.3, h * 0.53), (w * 0.58, h * 0.36), (w * 0.86, h * 0.53)], fill=(200, 92, 68)); d.rectangle([w * 0.44, h * 0.6, w * 0.55, h * 0.69], fill=(250, 206, 110)); d.rectangle([w * 0.62, h * 0.62, w * 0.72, h * 0.84], fill=(44, 104, 108)); d.rectangle([0, h * 0.83, w, h], fill=(222, 166, 76)); mot(d, w / 2, h * 0.945, h * 0.066, 'LOGEMENT', (60, 48, 40), 0.16)
def _ecran(d, w, h):
    d.rectangle([0, 0, w, h * 0.13], fill=(44, 104, 108)); d.rectangle([w * 0.04, h * 0.2, w * 0.3, h * 0.92], fill=(208, 220, 226)); [d.rectangle([w * 0.07, h * (0.27 + 0.13 * k), w * (0.25 - 0.03 * (k % 2)), h * (0.31 + 0.13 * k)], fill=(120, 144, 160)) for k in range(5)]
    [d.rectangle([w * (0.38 + 0.1 * k), h * (0.6 - v), w * (0.445 + 0.1 * k), h * 0.62], fill=c) for k, (v, c) in enumerate(((0.12, (110, 160, 170)), (0.2, (110, 160, 170)), (0.16, (110, 160, 170)), (0.28, (222, 150, 70)), (0.33, (222, 150, 70))))]; [d.line([(w * 0.38, h * y), (w * x, h * y)], fill=(150, 164, 174), width=5) for y, x in ((0.72, 0.92), (0.8, 0.86), (0.88, 0.7))]
AFFICHES = {'pousse': _pousse, 'equipe': _equipe, 'horizon': _horizon, 'ville': _ville}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A
    for n, m in (('c-eau', 0.25), ('c-vert', 0.12)): x, l, y, long, _ = Q.mat[n]; Q.mat[n] = (x, l, y, long, True); Q.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)
    R = random.Random(12); CA._colonnes(Q, 'moquette', [z for k in range(8) for c in [teinte(R, (255, 255, 255) if k % 2 else (222, 228, 232), 0.03)] for z in ((DALLE * k, DALLE * (k + 1), c), (DALLE * k, DALLE * k + 1, (206, 210, 214)))]); _mur(Q)
    for n, f in AFFICHES.items(): Q.tuile(n, feuille(94, 126, (238, 230, 206), f) * 1.15, 0.7)
    Q.tuile('ecran', feuille(94, 58, (238, 242, 244), _ecran) * 1.75, 0.35); Q.tuile('cadran', feuille(58, 58, (240, 240, 236), CA._cadran) * 1.15, 0.5)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def bureau(m, pied_):
    """Le bureau d'un conseiller, 1,5 m × 72 cm : lui vers le fond, ses visiteurs vers la rue. Plateau épais, voile de fond, un caisson, deux joues."""
    def f(A):
        z, l, p = TABLE, 0.75, 0.36; A.bloc(-l, l, -p, p, z - 0.035, z, m, 'fgdhab', 0.6); A.pan(-l + 0.05, l - 0.05, 0.27, z - 0.035, 0.12, pied_, 0.8); A.pan(-l + 0.05, l - 0.05, 0.27, z - 0.035, 0.1, pied_, 0.8, dos=True)
        for g in (-1, 1): A.bloc(*sorted((g * (l - 0.05), g * (l - 0.015))), -p + 0.04, p - 0.04, 0, z - 0.035, pied_, 'fgda')
        A.bloc(0.28, l - 0.05, -p + 0.05, 0.09, 0.06, z - 0.05, pied_, 'ga'); [A.pan(0.3, l - 0.07, a, b, -p + 0.045, m, dos=True) for a, b in ((0.08, 0.36), (0.38, 0.52), (0.54, 0.67))]
    return f
def ordinateur(A):
    """L'écran du conseiller (il le regarde depuis le fond), son clavier, sa souris, son téléphone."""
    c, q = math.cos(0.42), math.sin(0.42); M = lambda x, y, z: (-0.3 + x * c - y * q, 0.02 + x * q + y * c, z); w, z0, z1 = 0.275, 0.13, 0.46
    A.tour(-0.3, 0.05, 0, [(0.105, 0), (0.105, 0.008), (0, 0.014)], 'c-ardoise', 12); A.face([M(-0.03, 0.045, 0.01), M(0.03, 0.045, 0.01), M(0.03, 0.03, 0.3), M(-0.03, 0.03, 0.3)], 'c-ardoise', (-q, c, 0))
    A.face([M(w, -0.012, z0), M(-w, -0.012, z0), M(-w, -0.012, z1), M(w, -0.012, z1)], 'c-noir', (q, -c, 0)); A.face([M(w - 0.012, -0.0135, z0 + 0.02), M(-w + 0.012, -0.0135, z0 + 0.02), M(-w + 0.012, -0.0135, z1 - 0.012), M(w - 0.012, -0.0135, z1 - 0.012)], ('ecran', (0, 0, 1, 1)), (q, -c, 0), k=1.6)
    A.face([M(-w, 0.012, z0), M(w, 0.012, z0), M(w, 0.012, z1), M(-w, 0.012, z1)], 'c-gris', (-q, c, 0)); A.face([M(-0.1, 0.03, 0.2), M(0.1, 0.03, 0.2), M(0.1, 0.03, 0.38), M(-0.1, 0.03, 0.38)], 'c-ardoise', (-q, c, 0))
    for a, b, n in (((-w, z1), (w, z1), (0, 0, 1)), ((w, z0), (w, z1), (c, q, 0)), ((-w, z0), (-w, z1), (-c, -q, 0))): A.face([M(a[0], -0.012, a[1]), M(b[0], -0.012, b[1]), M(b[0], 0.012, b[1]), M(a[0], 0.012, a[1])], 'c-gris', n)
    A.face([(-0.28, -0.3, 0.012), (0.1, -0.22, 0.012), (0.075, -0.1, 0.02), (-0.305, -0.18, 0.02)], 'c-ardoise', (0, 0, 1)); A.bloc(0.17, 0.23, -0.24, -0.14, 0, 0.026, 'c-noir', 'fgdh')
    A.bloc(0.49, 0.65, -0.31, -0.13, 0, 0.035, 'c-noir', 'fgdha'); A.fuseau((0.52, -0.31, 0.055), (0.52, -0.13, 0.055), 0.024, 'c-ardoise', 5, 3, 0.8, 0.9)
def _papier(A, s, d, z, l, p, a, m='c-papier'): c, q = math.cos(a), math.sin(a); A.face([(s + x * c - y * q, d + x * q + y * c, z) for x, y in ((-l / 2, p / 2), (l / 2, p / 2), (l / 2, -p / 2), (-l / 2, -p / 2))], m, (0, 0, 1))
def _chemise(A, s, d, z, a, m, e=0.014):
    """Une chemise de carton et ses feuilles."""
    c, q = math.cos(a), math.sin(a); P = [(s + x * c - y * q, d + x * q + y * c) for x, y in ((-0.155, 0.115), (0.155, 0.115), (0.155, -0.115), (-0.155, -0.115))]
    for i, j in ((0, 1), (1, 2), (2, 3), (3, 0)): A.face([(*P[i], z), (*P[j], z), (*P[j], z + e), (*P[i], z + e)], 'c-papier' if i % 2 else m, (P[i][0] + P[j][0] - 2 * s, P[i][1] + P[j][1] - 2 * d, 0))
    A.face([(*x, z + e) for x in P], m, (0, 0, 1))
def dossiers(A):
    """Une pile de chemises, un contrat ouvert et son stylo, un pot à crayons."""
    R = random.Random(3); z = 0.0
    for m in ('c-corail', 'c-canard', 'c-miel', 'c-ciel'): e = R.uniform(0.01, 0.02); _chemise(A, 0.0 + R.uniform(-0.012, 0.012), -0.05 + R.uniform(-0.01, 0.01), z, R.uniform(-0.16, 0.16), m, e); z += e
    _papier(A, -0.19, 0.12, 0.003, 0.21, 0.29, 0.12); _papier(A, -0.21, 0.11, 0.002, 0.21, 0.29, -0.1); A.fuseau((-0.13, 0.05, 0.009), (-0.19, 0.17, 0.009), 0.006, 'c-encre', 4, 2, 1, 0.5)
    A.tour(-0.27, -0.14, 0, [(0.036, 0), (0.038, 0.1), (0.03, 0.09)], 'c-ardoise', 9); [A.fuseau((-0.27, -0.14, 0.05), (-0.27 + x, -0.14 + y, 0.17), 0.005, m, 4, 2, 1, 0.8) for x, y, m in ((0.03, 0.01, 'c-corail'), (-0.02, 0.02, 'c-miel'), (0.0, -0.03, 'c-encre'))]
def lampe_banquier(A):
    """La lampe à verre vert des bureaux de notaire, sur son pied de laiton."""
    A.tour(0, 0, 0, [(0.09, 0), (0.09, 0.012), (0.03, 0.03), (0.011, 0.05), (0.011, 0.31)], 'laiton', 12); n = 7; r = 0.075
    for g in (1, -1): tube(A, [(0, 0, 0.3), (g * 0.05, 0, 0.335), (g * 0.1, 0.0, 0.335)], 0.007, 'laiton', 4)
    pt = lambda k: (r * 1.15 * math.cos(math.pi * k / n) + 0.02, 0.3 + r * math.sin(math.pi * k / n))
    for k in range(n):
        (y0, z0), (y1, z1) = pt(k), pt(k + 1); m = math.pi * (k + 0.5) / n; v = (0, math.cos(m), math.sin(m)); N = [(0, math.cos(math.pi * q / n), math.sin(math.pi * q / n)) for q in (k, k, k + 1, k + 1)]
        A.face([(-0.14, y0, z0), (0.14, y0, z0), (0.14, y1, z1), (-0.14, y1, z1)], 'c-vert', v, k=1.7, normales=N); [A.face([(g * 0.14, 0.02, 0.3), (g * 0.14, y0, z0), (g * 0.14, y1, z1)], 'c-vert', (g, 0, 0), k=1.4) for g in (-1, 1)]
    A.plat(-0.13, 0.13, -0.05, 0.09, 0.302, 'lumiere', False, k=2.4)
def fleurs(A):
    """Un petit pot blanc et sa touffe, pour l'accueil ou une table basse."""
    R = random.Random(6); pot(A, 0, 0, 0, 0.06, 0.1, 'c-blanc'); [feuille_(A, (0, 0, 0.08), (math.cos(1.1 * k), math.sin(1.1 * k), 0.08 + R.uniform(0.7, 2.4)), R.uniform(0.13, 0.2), 0.05, 'c-feuille2' if k % 3 == 0 else 'c-feuille') for k in range(11)]


def chaise_visiteur(m, pied_):
    """La chaise des visiteurs : une coque d'étoffe galbée sur quatre pieds fins. Le dossier est vers le fond."""
    def f(A):
        z = 0.44; w = 0.225; A.moulure(-w, w, [(0.2, z - 0.05), (0.232, z - 0.02), (0.215, z + 0.012), (0.12, z + 0.02), (-0.16, z)], m, fin=0.5); A.plat(-w, w, -0.17, 0.2, z - 0.05, 'c-ardoise', False); [A.face([(g * w, 0.2, z - 0.05), (g * w, 0.232, z - 0.02), (g * w, 0.215, z + 0.012), (g * w, -0.17, z), (g * w, -0.17, z - 0.05)][:4], m, (g, 0, 0)) for g in (-1, 1)]
        K = [-1.15, -0.7, -0.24, 0.24, 0.7, 1.15]; pt = lambda t, h, e=0.0: ((0.235 + e) * math.sin(t) / math.sin(1.15), -0.13 - (0.09 + e) * math.cos(t) - 0.07 * h, z - 0.03 + (0.41 - 0.05 * abs(t) ** 3) * h)
        for a, b in zip(K, K[1:]):
            q = (a + b) / 2
            for h0, h1 in ((0, 0.5), (0.5, 1)): N = [(-math.sin(t) * 0.7, math.cos(t), 0.15) for t in (a, b, b, a)]; A.face([pt(a, h0), pt(b, h0), pt(b, h1), pt(a, h1)], m, (-math.sin(q) * 0.7, math.cos(q), 0.15), normales=N); A.face([pt(a, h0, 0.03), pt(b, h0, 0.03), pt(b, h1, 0.03), pt(a, h1, 0.03)], m, (math.sin(q) * 0.7, -math.cos(q), 0), normales=[(-x, -y, 0) for x, y, _ in N])
            A.face([pt(a, 1), pt(b, 1), pt(b, 1, 0.03), pt(a, 1, 0.03)], m, (0, 0, 1))
        [A.face([pt(t, 0), pt(t, 1), pt(t, 1, 0.03), pt(t, 0, 0.03)], m, (g, 0.4, 0)) for t, g in ((-1.15, -1), (1.15, 1))]; [tube(A, [(0.17 * x, y, z - 0.04), (0.215 * x, y * 1.3 - 0.01, 0.0)], 0.012, pied_, 4) for x in (-1, 1) for y in (-0.17, 0.16)]
    return f
def fauteuil_bureau(m):
    """Le siège du conseiller : dossier haut, accoudoirs, colonne, étoile à cinq branches. Le dossier est vers le fond."""
    def f(A):
        z = 0.47; A.bloc(-0.24, 0.24, -0.22, 0.24, z - 0.07, z, m, 'fgdh', 0.5); A.plat(-0.2, 0.2, -0.2, 0.2, z - 0.07, 'c-noir', False); A.tour(0, 0, 0.07, [(0.032, 0), (0.026, 0.33)], 'acier', 7)
        for k in range(5): a = 2 * math.pi * k / 5 + 0.3; c, q = math.cos(a), math.sin(a); A.face([(-0.03 * q, 0.03 * c, 0.12), (0.03 * q, -0.03 * c, 0.12), (0.3 * c + 0.018 * q, 0.3 * q - 0.018 * c, 0.065), (0.3 * c - 0.018 * q, 0.3 * q + 0.018 * c, 0.065)], 'acier', (0, 0, 1)); A.tour(0.29 * c, 0.29 * q, 0, [(0.028, 0), (0.028, 0.055), (0, 0.06)], 'c-noir', 5)
        H = [(0.21, -0.2, 0.04), (0.235, -0.25, 0.26), (0.225, -0.27, 0.46), (0.17, -0.3, 0.62)]
        for (w0, y0, h0), (w1, y1, h1) in zip(H, H[1:]):
            for g in (-1, 1): A.face([(0, y0 - 0.02, z + h0), (g * w0, y0 + 0.03, z + h0), (g * w1, y1 + 0.03, z + h1), (0, y1 - 0.02, z + h1)], m, (-0.25 * g, 1, 0.12)); A.face([(0, y0 - 0.075, z + h0), (g * w0, y0 - 0.02, z + h0), (g * w1, y1 - 0.02, z + h1), (0, y1 - 0.075, z + h1)], 'c-ardoise', (0.25 * g, -1, 0)); A.face([(g * w0, y0 + 0.03, z + h0), (g * w1, y1 + 0.03, z + h1), (g * w1, y1 - 0.02, z + h1), (g * w0, y0 - 0.02, z + h0)], m, (g, 0, 0))
        [A.face([(0, -0.32, z + 0.62), (g * 0.17, -0.27, z + 0.62), (g * 0.17, -0.32, z + 0.62), (0, -0.375, z + 0.62)], m, (0, 0, 1)) for g in (-1, 1)]; A.bloc(-0.04, 0.04, -0.27, -0.2, z - 0.06, z + 0.12, 'c-noir', 'fagd')
        for g in (-1, 1): tube(A, [(g * 0.23, 0.02, z - 0.05), (g * 0.285, 0.02, z + 0.02), (g * 0.285, 0.0, z + 0.2)], 0.013, 'acier', 4); A.bloc(*sorted((g * 0.255, g * 0.315)), -0.13, 0.14, z + 0.2, z + 0.225, 'c-noir', 'fgdha')
    return f
def fauteuil_rond(m):
    """Le petit fauteuil d'attente : un tonneau d'étoffe ouvert vers la rue, son coussin, des pieds courts."""
    def f(A):
        z, n = 0.42, 9; K = [-2.35 + 4.7 * k / n for k in range(n + 1)]; pt = lambda t, r: (r * math.sin(t), -r * math.cos(t)); haut_ = lambda t: 0.77 - 0.22 * (abs(t) / 2.35) ** 2
        A.tour(0, 0.02, 0.17, [(0.29, 0), (0.3, 0.17), (0.285, 0.235), (0.24, 0.25), (0, 0.255)], m, 14)
        for a, b in zip(K, K[1:]):
            q = (a + b) / 2; P = lambda t, r, h: (*pt(t, r), h); N = [(*pt(t, 1), 0) for t in (a, b, b, a)]; M_ = [(-x, -y, 0.1) for x, y, _ in N]
            A.face([P(a, 0.35, 0.13), P(b, 0.35, 0.13), P(b, 0.375, haut_(b)), P(a, 0.375, haut_(a))], m, (*pt(q, 1), 0), normales=N); A.face([P(a, 0.29, z - 0.05), P(b, 0.29, z - 0.05), P(b, 0.31, haut_(b)), P(a, 0.31, haut_(a))], m, (*pt(q, -1), 0.1), normales=M_); A.face([P(a, 0.31, haut_(a)), P(b, 0.31, haut_(b)), P(b, 0.375, haut_(b)), P(a, 0.375, haut_(a))], m, (0, 0, 1))
        for t, g in ((K[0], -1), (K[-1], 1)): A.face([(*pt(t, 0.29), 0.14), (*pt(t, 0.35), 0.13), (*pt(t, 0.375), haut_(t)), (*pt(t, 0.31), haut_(t))], m, (0, 1, 0))
        [A.tour(x, y, 0, [(0.014, 0), (0.022, 0.15)], 'noyer', 5) for x in (-0.2, 0.2) for y in (-0.19, 0.21)]
    return f
def banc_attente(A):
    """Trois places sur une poutre d'acier : assises et dossiers de chêne cintré, une tablette. Dos au mur."""
    A.bloc(-0.86, 0.86, -0.03, 0.03, 0.34, 0.4, 'acier', 'fah'); [(A.bloc(x - 0.025, x + 0.025, -0.02, 0.02, 0.02, 0.36, 'acier', 'fgd'), A.bloc(x - 0.03, x + 0.03, -0.24, 0.24, 0, 0.025, 'acier', 'fgdh')) for x in (-0.6, 0.6)]
    for x, m in ((-0.6, 'tissu'), (0.0, 'tissu'), (0.6, 'laine')): A.moulure(x - 0.255, x + 0.255, [(0.22, 0.4), (0.245, 0.425), (0.22, 0.45), (-0.16, 0.425), (-0.2, 0.45), (-0.245, 0.62), (-0.27, 0.86)], m, fin=0.8); A.pan(x - 0.255, x + 0.255, 0.42, 0.86, -0.275, 'chene', dos=True); [A.face([(x + g * 0.255, 0.22, 0.4), (x + g * 0.255, 0.22, 0.45), (x + g * 0.255, -0.18, 0.43), (x + g * 0.255, -0.18, 0.4)], 'chene', (g, 0, 0)) for g in (-1, 1)]; [A.face([(x + g * 0.255, -0.2, 0.42), (x + g * 0.255, -0.27, 0.86), (x + g * 0.255, -0.285, 0.86), (x + g * 0.255, -0.25, 0.42)], 'chene', (g, 0, 0)) for g in (-1, 1)]
def table_basse(A):
    """Une table basse ronde, plateau de chêne, trois pieds."""
    A.tour(0, 0, BASSE - 0.03, [(0.3, 0), (0.31, 0.012), (0.3, 0.03), (0, 0.03)], 'chene', 18); [tube(A, [(0.16 * math.cos(t), 0.16 * math.sin(t), BASSE - 0.02), (0.27 * math.cos(t), 0.27 * math.sin(t), 0)], 0.014, 'c-noir', 4) for t in (0.5, 2.6, 4.7)]
def revues(A): [_papier(A, x, y, z, 0.2, 0.27, a, m) for x, y, z, a, m in ((-0.09, 0.02, 0.004, 0.25, 'c-canard'), (-0.09, 0.02, 0.009, 0.4, 'c-corail'), (0.11, -0.03, 0.005, -0.3, 'c-papier'))]; _papier(A, -0.085, 0.0, 0.0105, 0.12, 0.07, 0.4, 'c-papier'); _papier(A, 0.12, -0.05, 0.0065, 0.14, 0.12, -0.3, 'c-ciel')


def _liasse(A, s, d, z, m, l=0.095, h=0.2, pli=0.0, texte=True):
    """Une liasse de dépliants dans sa case, le haut penché en arrière."""
    A.face([(s - l / 2, d, z), (s + l / 2, d, z), (s + l / 2 + pli, d - 0.045, z + h), (s - l / 2 + pli, d - 0.045, z + h)], m, (0, 1, 0.22)); A.face([(s - l / 2 + pli, d - 0.045, z + h), (s + l / 2 + pli, d - 0.045, z + h), (s + l / 2 + pli, d - 0.065, z + h - 0.004), (s - l / 2 + pli, d - 0.065, z + h - 0.004)], 'c-papier', (0, 0, 1)); q = lambda t: (d - 0.045 * t + 0.002, z + h * t)
    if texte: (y0, z0), (y1, z1) = q(0.68), q(0.86); A.face([(s - l * 0.36, y0, z0), (s + l * 0.36, y0, z0), (s + l * 0.36, y1, z1), (s - l * 0.36, y1, z1)], 'c-papier', (0, 1, 0.22))
TONS = ('c-canard', 'c-miel', 'c-ciel', 'c-corail', 'c-mousse', 'c-encre', 'c-papier', 'c-prune')
def presentoir(A):
    """Le présentoir à dépliants : 62 cm × 1,55 m, quatre étages de cases inclinées, deux ou trois vides."""
    R = random.Random(21); w = 0.31; [A.bloc(*sorted((g * w, g * (w - 0.022))), -0.16, 0.12, 0, 1.55, 'chene', 'fgdah') for g in (-1, 1)]; A.pan(-w, w, 0.06, 1.55, -0.14, 'c-blanc', 0.8); A.pan(-w, w, 0.0, 1.55, -0.16, 'chene', dos=True); A.bloc(-w, w, -0.16, 0.12, 0, 0.1, 'chene', 'fh')
    for i, z in enumerate((0.2, 0.54, 0.88, 1.2)):
        d = 0.07 - 0.025 * i; A.plat(-w + 0.022, w - 0.022, -0.14, d + 0.02, z, 'chene'); A.pan(-w + 0.022, w - 0.022, z - 0.02, z + 0.055, d + 0.02, 'chene')
        for k in range(5): x = -0.228 + 0.114 * k; (i, k) not in ((1, 3), (3, 0)) and _liasse(A, x + R.uniform(-0.005, 0.005), d - R.uniform(0, 0.02), z + 0.003, TONS[(k + 3 * i + (k == 4)) % 8], pli=R.uniform(-0.006, 0.006))
def depliants(A): A.bloc(-0.17, 0.17, -0.06, 0.05, 0, 0.045, 'chene', 'fgdh'); [_liasse(A, x, 0.02, 0.046, m, pli=p) for x, m, p in ((-0.112, 'c-corail', 0.004), (0.0, 'c-ciel', -0.003), (0.112, 'c-miel', 0.0))]


def affiche_pied(nom):
    """Une grande affiche sur son pied, à lire de la rue : 60 × 80 cm dans un cadre fin, socle lesté."""
    def f(A): w, z0, z1 = 0.3, 0.52, 1.32; image(A, nom, 2 * w, z0, z1, 0.0, 0.012); _cadre(A, w, z0, z1, 'acier', 0.016); A.bloc(-0.016, 0.016, -0.012, 0.012, 0.02, z0, 'acier', 'fagd'); A.bloc(-0.2, 0.2, -0.13, 0.13, 0, 0.022, 'c-ardoise', 'fagdh')
    return f
def _cadre(A, w, z0, z1, m, e): [A.bloc(-w - 0.02, w + 0.02, -e, e, z, z + 0.02, m, 'fahb') for z in (z0 - 0.02, z1)]; [A.bloc(x, x + 0.02, -e, e, z0, z1, m, 'fagd') for x in (-w - 0.02, w)]
def affiche_pendue(nom):
    """La même, plus petite, pendue au plafond par deux câbles (à poser à z = 1,35)."""
    def f(A): w, h = 0.25, 0.67; image(A, nom, 2 * w, 0, h, 0.0, 0.01); _cadre(A, w, 0, h, 'c-blanc', 0.012); [A.tour(x, 0, h, [(0.0025, 0), (0.0025, HAUT - 1.35 - h)], 'acier', 3) for x in (-0.2, 0.2)]
    return f
def cadre(nom, m):
    """L'affiche au mur."""
    def f(A): w, h = 0.27, 0.36; A.pan(-w, w, -h, h, 0.012, (nom, (0, 0, 1, 1))); _cadre(A, w, -h, h, m, 0.018)
    return f
def horloge(A):
    """Une horloge ronde de 34 cm, sans marque."""
    n = 16; P = [(0.17 * math.sin(2 * math.pi * k / n), 0.17 * math.cos(2 * math.pi * k / n)) for k in range(n)]
    for (a, b), (c, e) in zip(P, P[1:] + P[:1]): A.face([(a, -0.02, b), (c, -0.02, e), (c, 0.02, e), (a, 0.02, b)], 'c-ardoise', (a + c, 0, b + e)); A.face([(0, 0.021, 0), (a, 0.021, b), (c, 0.021, e)], 'c-papier', (0, 1, 0))
    A.pan(-0.118, 0.118, -0.118, 0.118, 0.0225, ('cadran', (0.153, 0.153, 0.847, 0.847)))
def borne(A):
    """La borne d'accueil : un pied fuselé, un grand écran incliné allumé, une fente à tickets. Rien d'écrit."""
    A.bloc(-0.24, 0.24, -0.16, 0.16, 0, 0.025, 'c-ardoise', 'fagdh'); z0, z1 = 0.92, 1.4; y0, y1 = 0.12, -0.08; w = 0.21
    A.moulure(-0.15, 0.15, [(0.1, 0.025), (0.07, 0.5), (0.08, 0.9)], 'c-blanc'); [A.face([(g * 0.15, 0.1, 0.025), (g * 0.15, 0.08, 0.9), (g * 0.15, -0.06, 0.9), (g * 0.15, -0.09, 0.025)], 'c-blanc', (g, 0, 0)) for g in (-1, 1)]; A.pan(-0.15, 0.15, 0.025, 0.9, -0.09, 'c-blanc', dos=True); A.pan(-0.07, 0.07, 0.7, 0.72, 0.078, 'c-noir'); A.face([(-0.05, 0.078, 0.7), (0.05, 0.078, 0.7), (0.05, 0.12, 0.66), (-0.05, 0.12, 0.66)], 'c-papier', (0, 0.7, 0.7))
    A.face([(-w, y0, z0), (w, y0, z0), (w, y1, z1), (-w, y1, z1)], 'c-ardoise', (0, 1, 0.42)); A.face([(-w + 0.02, y0 - 0.004, z0 + 0.025), (w - 0.02, y0 - 0.004, z0 + 0.025), (w - 0.02, y1 + 0.013, z1 - 0.02), (-w + 0.02, y1 + 0.013, z1 - 0.02)], ('ecran', (0.32, 0, 0.97, 1)), (0, 1, 0.42), k=1.7); A.face([(-w, y0, z0), (w, y0, z0), (w, y1 - 0.06, z0), (-w, y1 - 0.06, z0)], 'c-blanc', (0, 0, -1)); [A.face([(g * w, y0, z0), (g * w, y1, z1), (g * w, y1 - 0.05, z1), (g * w, y1 - 0.06, z0)], 'c-blanc', (g, 0, 0)) for g in (-1, 1)]; A.face([(-w, y1, z1), (w, y1, z1), (w, y1 - 0.05, z1), (-w, y1 - 0.05, z1)], 'c-blanc', (0, 0, 1)); A.face([(-w, y1 - 0.06, z0), (w, y1 - 0.06, z0), (w, y1 - 0.05, z1), (-w, y1 - 0.05, z1)], 'c-blanc', (0, -1, 0))
def fontaine(A):
    """La fontaine à eau : caisson blanc, bonbonne bleutée, deux robinets, sa pile de gobelets."""
    A.bloc(-0.15, 0.15, -0.16, 0.15, 0, 0.95, 'c-blanc', 'fagdh', 1.0); A.pan(-0.115, 0.115, 0.6, 0.86, 0.153, 'c-ardoise'); [(A.bloc(x - 0.016, x + 0.016, 0.153, 0.2, 0.77, 0.8, m, 'fgdhb')) for x, m in ((-0.05, 'c-corail'), (0.05, 'c-encre'))]; A.bloc(-0.1, 0.1, 0.153, 0.21, 0.6, 0.615, 'c-gris', 'fgdh')
    A.tour(0, 0, 0.95, [(0.06, 0), (0.13, 0.06), (0.135, 0.15), (0.128, 0.17), (0.135, 0.19), (0.135, 0.33), (0.1, 0.37), (0, 0.375)], 'c-eau', 14); A.tour(0.19, 0.06, 0.62, [(0.03, 0), (0.036, 0.26)], 'c-papier', 8)
def claustra(A):
    """Un écran de tasseaux entre deux postes, 1,1 m × 1,85 m, posé en travers (à tourner de 90°) ou de face."""
    A.bloc(-0.56, 0.56, -0.06, 0.06, 0, 0.05, 'chene', 'fagdh'); A.bloc(-0.56, 0.56, -0.03, 0.03, 1.8, 1.85, 'chene', 'fagdhb'); n = 11
    for k in range(n): x = -0.545 + 1.09 * k / (n - 1); A.bloc(x - 0.018, x + 0.018, -0.028, 0.028, 0.05, 1.8, 'chene', 'fagd')
def sansevieria(A):
    """Des lames dressées dans un bac blanc : 1,1 m."""
    R = random.Random(9); A.bloc(-0.17, 0.17, -0.17, 0.17, 0, 0.4, 'c-blanc', 'fagd'); A.plat(-0.17, 0.17, -0.17, 0.17, 0.375, 'c-vin'); [A.bloc(*q, 0.375, 0.4, 'c-blanc', 'h') for q in ((-0.17, 0.17, 0.15, 0.17), (-0.17, 0.17, -0.17, -0.15), (-0.17, -0.15, -0.15, 0.15), (0.15, 0.17, -0.15, 0.15))]
    for k in range(15):
        a = 2.4 * k; r = 0.035 * math.sqrt(k); x, y = r * math.cos(a), r * math.sin(a); h = R.uniform(0.42, 0.72) * (1.05 - 0.02 * k); u = (x * 1.6 + R.uniform(-0.04, 0.04), y * 1.6 + R.uniform(-0.04, 0.04)); t = a + 1.57 + R.uniform(-0.5, 0.5); c, q = math.cos(t) * 0.032, math.sin(t) * 0.032; m = 'c-feuille2' if k % 4 == 1 else 'c-feuille'; b, w, e = (x, y, 0.375), (x + (u[0] - x) * 0.55, y + (u[1] - y) * 0.55, 0.375 + h * 0.6), (u[0], u[1], 0.375 + h); deux(A, [(b[0] - c * 0.7, b[1] - q * 0.7, b[2]), (b[0] + c * 0.7, b[1] + q * 0.7, b[2]), (w[0] + c, w[1] + q, w[2]), (w[0] - c, w[1] - q, w[2])], m, (-q, c, 0.004)); deux(A, [(w[0] - c, w[1] - q, w[2]), (w[0] + c, w[1] + q, w[2]), e], m, (-q, c, 0.004))
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def _fil(A, x, z, m='c-noir'): A.tour(x, 0, z, [(0.003, 0), (0.003, HAUT - 2.15 - z)], m, 3)
def barre(A): A.bloc(-0.6, 0.6, -0.025, 0.025, 0.02, 0.09, 'c-noir', 'fagdh'); A.plat(-0.6, 0.6, -0.025, 0.025, 0.02, 'lumiere', False, k=2.6); A.pan(-0.59, 0.59, 0.02, 0.032, 0.026, 'lumiere', k=2.6); [_fil(A, x, 0.09) for x in (-0.45, 0.45)]
def dome(A): A.tour(0, 0, 0, [(0.21, 0), (0.2, 0.06), (0.14, 0.13), (0.05, 0.17), (0.02, 0.2)], 'laiton', 14); A.tour(0, 0, 0, [(0, 0.08), (0.2, 0.002)], 'c-blanc', 14, k=1.9); A.tour(0, 0, 0.0, [(0, 0), (0.05, 0.03), (0, 0.09)], 'lumiere', 8, k=2.6); _fil(A, 0, 0.19)


PIECES = {
    'table-chene': bureau('chene', 'c-blanc'), 'table-noyer': bureau('noyer', 'noyer'), 'ordinateur': ordinateur, 'dossiers': dossiers, 'banquier': lampe_banquier, 'fleurs': fleurs, 'depliants': depliants,
    'chaise-tissu': chaise_visiteur('tissu', 'c-noir'), 'chaise-laine': chaise_visiteur('laine', 'c-noir'), 'chaise-cuir': chaise_visiteur('cuir', 'laiton'), 'siege-gris': fauteuil_bureau('moquette'), 'siege-cuir': fauteuil_bureau('cuir'),
    'fauteuil-tissu': fauteuil_rond('tissu'), 'fauteuil-cuir': fauteuil_rond('cuir'), 'banc-attente': banc_attente, 'table-basse': table_basse, 'revues': revues,
    'presentoir': presentoir, 'borne': borne, 'fontaine': fontaine, 'claustra': claustra, 'plante-haute': CA.plante_haute, 'plante-lames': sansevieria, 'barre': barre, 'dome': dome, 'horloge': horloge,
    **{'pied-' + n: affiche_pied(n) for n in AFFICHES}, **{'pendue-' + n: affiche_pendue(n) for n in AFFICHES}, **{'cadre-' + n: cadre(n, 'noyer' if k % 2 else 'c-blanc') for k, n in enumerate(AFFICHES)}}


def poste(s, d, table='table-chene', siege='siege-gris', chaises=('chaise-tissu', 'chaise-tissu'), dessus=('dossiers',), a=0.0, visiteurs=0.74):
    """Un poste de conseil en poses de `poser` : le conseiller dos au fond, ses visiteurs dos à la rue ; `a` (degrés) tourne le tout d'un bloc."""
    c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); P = lambda x, y: (s + x * c + y * q, d + y * c - x * q); G = [(table, s, d, SOL, a), ('ordinateur', *P(0.02, -0.02), T, a), (siege, *P(-0.12, -0.66), SOL, a + 7)]
    for n, x in zip(chaises, (-0.36, 0.36) if len(chaises) > 1 else (-0.05,)): G.append((n, *P(x, visiteurs), SOL, a + 180 + (9 if x < 0 else -12)))
    return G + [(n, *P(x, y), T, a) for n, (x, y) in zip(dessus, ((0.36, 0.08), (0.64, 0.18)))]


SIEGES = {**{n: (0, 1) for n in ('chaise-tissu', 'chaise-laine', 'chaise-cuir', 'siege-gris', 'siege-cuir', 'fauteuil-tissu', 'fauteuil-cuir', 'banc-attente')}}  # la sonde : de quel côté on s'y assoit, à 0°
MURALES = ('horloge', *('cadre-' + n for n in AFFICHES))  # la sonde : le dos au mur
# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    *poste(1.35, -1.6), *poste(6.9, -1.6, 'table-noyer', 'siege-cuir', ('chaise-cuir', 'chaise-laine'), ('dossiers', 'banquier')), ('fleurs', 3.4, -2.2, C), ('depliants', 3.8, -2.15, C),
    ('fauteuil-tissu', 3.1, -1.1, SOL, 25), ('fauteuil-cuir', 4.6, -1.1, SOL, -25), ('table-basse', 3.85, -0.9, SOL), ('revues', 3.85, -0.9, B), ('banc-attente', 5.03, -2.6, SOL), ('presentoir', 2.42, -2.7, SOL), ('borne', 5.5, -1.0, SOL), ('fontaine', 0.35, -2.7, SOL), ('claustra', 5.85, -1.75, SOL, 90),
    ('plante-haute', 0.4, -0.7, SOL), ('plante-lames', 8.05, -0.6, SOL), *[('pied-' + n, s, -0.42, SOL) for n, s in zip(AFFICHES, (1.3, 2.35, 5.0, 7.1))], *[('pendue-' + n, s, -0.2, 1.35) for n, s in zip(AFFICHES, (0.7, 3.2, 4.2, 6.2))],
    ('barre', 1.35, -1.6, 2.15), ('dome', 6.9, -1.6, 2.15), ('horloge', 3.75, FOND, 2.3), *[('cadre-' + n, s, FOND, 1.75) for n, s in zip(AFFICHES, (1.2, 3.0, 4.5, 6.5))]]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='clair', comptoirs=(), depart=0.0, ton=None, bas=None, dalles=True, prof=PROF, haut=HAUT):
    """La salle à ses vraies cotes, dans l'un des deux `STYLES`. `comptoirs` [(s0, s1)] : l'accueil, face à la rue, façade à 2 m de la vitre, dessus à `COMPTOIR` ; `depart` (m) : où commence
    le mur peint, lu en aller et retour ; `ton`, `bas` : la couleur des murs de côté et de leur soubassement ; `dalles` : les pavés lumineux du plafond."""
    S = STYLES[style]; s0, s1 = 0.06, A.L - 0.06; m0, m1 = S['mur']; ton, bas = ton or S['ton'], bas or S['bas']; bois = S['sol'] == 'chene'; y = (haut - SOL) / HAUTEUR
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    with A.dedans():
        e = 0.18 if bois else DALLE / 128; R = random.Random(17)
        for r in range(math.ceil((prof - 0.07) / e)):
            A.part = 'sol%d' % (r % 5) if bois else 'sol'; b = -0.07 - e * r; a = max(-prof, b - e); s, k, o = s0, 0, R.uniform(0.4, 2.0)
            while s < s1 - 1e-6: f = min(s1, s + (4 * e if not bois else o if k == 0 else 1.9)); x = 0.83 * k + 0.37 * r if bois else (r % 2) * e; A.face([(s, b, SOL), (f, b, SOL), (f, a, SOL), (s, a, SOL)], S['sol'], (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f; k += 1
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-blanc', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True); h = SOL + 0.98
        for x, g in ((s0, 1), (s1, -1)): A.joue(x, -prof, -0.07, h, haut, ton, g, 0.75); A.joue(x, -prof, -0.07, SOL, h, bas, g, 1.0); a, b = x, x + g * 0.025; A.face([(b, -prof, h - 0.045), (b, -0.07, h - 0.045), (b, -0.07, h), (b, -prof, h)], S['bois'], (g, 0, 0)); A.plat(min(a, b), max(a, b), -prof, -0.07, h, S['bois'])
        s, w = s0, m1 - m0
        while s < s1 - 1e-6: k, v = divmod(depart + s - s0, w); k, v = (k + 1, 0.0) if w - v < 1e-6 else (k, v); q = min(w - v, s1 - s); i, j = (v, v + q) if k % 2 == 0 else (w - v, w - v - q); A.face([(s, -prof, SOL), (s + q, -prof, SOL), (s + q, -prof, haut), (s, -prof, haut)], ('fond', ((m0 + i) / MUR, 0, (m0 + j) / MUR, y)), (0, 1, 0)); s += q
        if dalles:
            n = max(1, round((s1 - s0) / 2.2)); p = (s1 - s0) / n
            for k in range(n): x = s0 + p * (k + 0.5); [A.plat(x - 0.55, x + 0.55, d - 0.14, d + 0.14, haut - 0.012, 'lumiere', False, k=2.6) for d in (-0.95, -2.1)]
        for a, b in comptoirs: comptoir(A, a, b, S)
def comptoir(A, a, b, S):
    """L'accueil : au clair, un bloc blanc et son pan de tasseaux de chêne ; au boisé, des caissons de noyer filetés de laiton. Un filet de lumière sous le dessus."""
    A.part = 'comptoir'; d, f, z = -2.0, -2.5, C; bois = S['bois']; clair = bois == 'chene'; m = 'c-blanc' if clair else 'noyer'
    A.pan(a, b, SOL, SOL + 0.08, d - 0.04, 'c-noir'); [A.joue(x, f, d, SOL, z - 0.04, m, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z - 0.04, f, m, 1.5, dos=True)
    if clair:
        c = a + (b - a) * 0.42; A.pan(a, c, SOL + 0.08, z - 0.08, d, m, 0.6); n = max(3, round((b - c) / 0.075)); w = (b - c) / n; A.pan(c, b, SOL + 0.08, z - 0.08, d - 0.025, 'c-chocolat', 0.6)
        for k in range(n): x = c + w * k; A.pan(x + 0.01, x + w - 0.012, SOL + 0.08, z - 0.08, d, bois); A.joue(x + 0.01, d - 0.025, d, SOL + 0.08, z - 0.08, bois, -1)
    else:
        n = max(1, round((b - a) / 0.7)); w = (b - a) / n
        for k in range(n): x0, x1, y0, y1 = a + w * k, a + w * (k + 1), SOL + 0.08, z - 0.08; E.panneau(A, x0, x1, y0, y1, d, m, 0.018, 0.07); p, q, i, j, e = x0 + 0.12, x1 - 0.12, y0 + 0.12, y1 - 0.12, 0.012; [A.pan(*P, d - 0.015, 'laiton') for P in ((p, q, i, i + e), (p, q, j - e, j), (p, p + e, i + e, j - e), (q - e, q, i + e, j - e))]
    A.pan(a, b, z - 0.08, z - 0.04, d - 0.012, 'lumiere', k=2.2); A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.06, z - 0.04, z, bois if clair else 'c-ivoire', 'fgdhab', 0.8)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(style='clair', comptoirs=((2.9, 4.1),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 3.5), (4.9, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'noyer', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'noyer', 'fab')
        for a, b in ((0.0, 0.2), (3.5, 3.7), (4.7, 4.9), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'noyer', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'noyer', 'fbh')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le cabinet : noyer, bibliothèque, un seul poste, lampe à verre vert, un fauteuil de cuir
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='boise', depart=0.72, dalles=False), pieces=[
        *poste(1.5, -1.62, 'table-noyer', 'siege-cuir', ('chaise-cuir', 'chaise-cuir'), ('dossiers', 'banquier'), 10, 0.72), ('dome', 1.5, -1.5, 2.15), ('dome', 3.4, -1.7, 2.15), ('fauteuil-cuir', 3.15, -2.35, SOL, -18), ('plante-haute', 4.35, -2.55, SOL), ('pied-ville', 0.55, -0.4, SOL, -8), ('pied-horizon', 2.75, -0.45, SOL, 8),
        ('cadre-equipe', 0.09, -1.3, 1.75, 90), ('horloge', 4.71, -1.6, 2.1, -90)]),
    # la grande agence : chêne clair, dalles de moquette, accueil, deux postes, coin d'attente, dépliants
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='clair', comptoirs=((4.75, 6.5),), depart=0.3), lampes=[(s, -0.8, 2.6, 1.0) for s in (1.1, 3.2, 5.3, 7.4, 9.5)] + [(s, -1.7, 2.6, 1.0) for s in (1.6, 4.4, 7.2, 9.6)] + [(s, -2.5, 2.6, 0.85) for s in (0.9, 3.2, 5.4, 7.6, 9.8)], pieces=[
        *poste(1.55, -1.62, a=-8), ('claustra', 3.05, -1.75, SOL, 90), ('presentoir', 3.65, -2.72, SOL), ('fleurs', 5.0, -2.25, C), ('depliants', 6.1, -2.2, C), ('barre', 1.55, -1.55, 2.15), ('barre', 5.6, -2.1, 2.15), *poste(8.9, -1.7, chaises=('chaise-laine', 'chaise-laine'), a=14), ('barre', 8.9, -1.6, 2.15), ('borne', 4.15, -1.25, SOL, 18),
        ('fauteuil-tissu', 7.1, -1.6, SOL, 25), ('table-basse', 6.75, -0.85, SOL), ('fleurs', 6.8, -0.9, B), ('plante-lames', 10.2, -0.55, SOL), ('plante-haute', 0.42, -0.62, SOL), ('pied-equipe', 3.75, -0.42, SOL, 6), ('pendue-pousse', 1.55, -0.22, 1.35), ('pendue-horizon', 2.3, -0.22, 1.35), ('pendue-ville', 8.5, -0.22, 1.35), ('cadre-pousse', 0.09, -1.5, 1.75, 90), ('cadre-equipe', 10.51, -1.5, 1.75, -90)]),
}
