"""T1062 (docs/lieux/devantures-hd.md, « La couture ») : le dedans d'une maison de couture, d'une boutique de mariage et d'un atelier de retouches, sans nom ni modèle de maison.

Même contrat que `metier_boulangerie.py`. À part de `metier_vetements.py` : on y vend des pièces uniques, montées sur des bustes de couturière (toile, pied de bois, ni tête ni bras), dans un salon ou un atelier, et non du prêt-à-porter sur portants.
Trois styles sortent du même atlas : 'maison' (boiseries gris perle, filets d'or), 'mariee' (blanc et voiles), 'atelier' (rouleaux de tissu, bobines, patrons)."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
from devanture_pres import Atelier, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, teinte
from metier_maroquinerie import coquille, decale
from metier_restaurant import tube
from metier_vetements import membre

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'couture', 9.6, 3.0, 2.95, 0.62, (1.05, 1.0, 0.92)      # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.0) for s in (1.1, 3.4, 5.8, 8.4)] + [(s, -1.7, 2.6, 1.05) for s in (1.4, 3.8, 6.2, 8.2)] + [(s, -2.5, 2.6, 0.9) for s in (0.9, 3.2, 5.6, 8.6)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
STYLES = {'maison': dict(mur=(0.0, 2.9), ton='c-perle', bas='c-perle', sol='chene', bois='or'), 'mariee': dict(mur=(2.9, 5.6), ton='c-nacre', bas='c-blanc', sol='moquette', bois='c-blanc'), 'atelier': dict(mur=(5.6, 8.28), ton='c-craie', bas='c-bleu-gris', sol='chene', bois='chene')}
CAISSE, HAUTEUR = 0.96, HAUT - SOL
C, FOND, TABLE = SOL + CAISSE, -PROF + 0.02, SOL + 0.88                             # le dessus du comptoir ; `d` d'une pièce de mur ; le dessus de la table de coupe

MATIERES = {
    'chene': ((186, 146, 104), 'bois', 0.18, 0.6, 0.0, 5), 'moquette': ((204, 188, 178), 'toile', 0.12, 0.95, 0.0, 4), 'marbre': ((228, 224, 216), 'pierre', 0.16, 0.4, 0.0, 6), 'lin': ((222, 206, 176), 'toile', 0.16, 0.9, 0.0, 9),
    'boucle': ((186, 178, 170), 'croute', 0.5, 0.95, 0.0, 8), 'velours': ((60, 74, 96), 'toile', 0.1, 0.85, 0.0, 7), 'dentelle': ((246, 242, 234), 'croute', 0.2, 0.8, 0.0, 11), 'or': ((206, 166, 98), 'brosse', 0.1, 0.35, 0.55, 3)}
COULEURS = {
    'lumiere': (255, 248, 234), 'c-noir': (32, 30, 34), 'c-blanc': (248, 246, 240), 'c-nacre': (238, 228, 220), 'c-perle': (212, 210, 206), 'c-craie': (238, 234, 224), 'c-bleu-gris': (110, 128, 142), 'c-ivoire': (240, 230, 210, 0.35),
    'c-emeraude': (22, 98, 74, 0.32), 'c-rubis': (150, 28, 44, 0.34), 'c-poudre': (228, 180, 176, 0.4), 'c-saphir': (36, 56, 120, 0.32), 'c-champagne': (222, 196, 154, 0.32), 'c-nuit': (30, 34, 52, 0.35), 'c-tulle': (250, 246, 242, 0.7), 'c-lilas': (176, 158, 196, 0.45),
    'c-ocre': (208, 150, 56, 0.6), 'c-corail': (226, 110, 88, 0.6), 'c-sauge': (142, 162, 134, 0.7), 'c-ciel': (150, 184, 208, 0.7), 'c-kraft': (200, 166, 120), 'c-papier': (246, 240, 224), 'c-crayon': (110, 100, 96), 'c-acier': (190, 194, 198, 0.3),
    'c-fonte': (38, 42, 44, 0.45), 'c-noyer': (104, 66, 44), 'c-ombre': (66, 58, 56), 'c-feuille': (92, 124, 84), 'c-pivoine': (238, 196, 200), 'c-jaune': (242, 208, 70), 'c-glace': (196, 208, 212, 0.15), 'c-epingle': (228, 60, 60)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 608, 576), (608, 256, 704, 576)))
SOIES = ((22, 98, 74), (150, 28, 44), (228, 180, 176), (36, 56, 120), (222, 196, 154), (176, 158, 196), (208, 150, 56), (226, 110, 88), (142, 162, 134), (150, 184, 208), (240, 230, 210), (44, 44, 56))


# ---------------------------------------------------------------- le mur du fond
def _robe(p, R, m, y0, y1, w, c, coupe=0):
    """Une robe peinte, vue de face sur son cintre : bustier, taille, jupe à godets ; `coupe` : 0 fourreau, 1 corolle, 2 tailleur. `w` : la plus grande largeur."""
    z, X, Y = p._zone(m - w / 2 - 0.02, m + w / 2 + 0.02, y0, y1 + 0.12)
    if X is None: return
    v = np.clip((y1 - Y) / (y1 - y0), 0, 1); T = ((0, 0.2, 0.3, 0.42, 0.7, 1), (0.5, 0.62, 0.44, 0.6, 0.72, 0.8)) if coupe == 0 else ((0, 0.18, 0.29, 0.42, 0.7, 1), (0.42, 0.5, 0.33, 0.66, 0.9, 1.0)) if coupe == 1 else ((0, 0.1, 0.32, 0.5, 0.52, 1), (0.6, 0.86, 0.66, 0.9, 0.7, 0.66))
    l = np.interp(v, *T) * w / 2; u = (X - m) / np.maximum(l, 1e-3); dans = (np.abs(u) < 1) & (Y < y1) & (Y > y0 + 0.02 * np.sin(u * 5 + m)); pl = np.sin(u * (9 if coupe == 1 else 6) + m * 7) * np.clip((v - 0.3) * 2, 0.1, 1)
    dec = (v < 0.09) & (np.abs(u) < 0.42 * (1 - v / 0.1)); p._poser(z, dans & ~dec, 0.08 + 0.045 * np.sqrt(np.clip(1 - u * u, 0, 1)) + 0.014 * pl, c); k = np.where(dans & ~dec, 1 + 0.2 * pl, 1.0); p.c[z] *= k[..., None]
    if coupe != 2: p._poser(z, dans & (np.abs(v - 0.3) < 0.012), np.full(X.shape, 0.14), tuple(q * 0.6 for q in c))
    else: p._poser(z, dans & (np.abs(u) < 0.03) & (v < 0.5), np.full(X.shape, 0.14), tuple(q * 0.5 for q in c)); [p.boule(m + 0.02, y1 - (y1 - y0) * a, 0.009, 0.009, 0.15, (214, 176, 104)) for a in (0.18, 0.27, 0.36)]
    p.boite(m - w * 0.2, m + w * 0.2, y1 + 0.005, y1 + 0.02, 0.07, (206, 166, 98)); p.boite(m - 0.004, m + 0.004, y1 + 0.02, y1 + 0.09, 0.07, (206, 166, 98))
def _panneau(p, x0, x1, y0, y1, or_=(206, 170, 108)):
    """Un cadre de boiserie : filet d'or, creux et baguette."""
    p.boite(x0, x1, y0, y1, 0.012, (222, 220, 214))
    for e, l, q, c in ((0.0, 0.03, 0.045, (226, 224, 220)), (0.03, 0.012, 0.05, or_)): [p.boite(*b, q, c) for b in ((x0 + e, x1 - e, y0 + e, y0 + e + l), (x0 + e, x1 - e, y1 - e - l, y1 - e), (x0 + e, x0 + e + l, y0 + e, y1 - e), (x1 - e - l, x1 - e, y0 + e, y1 - e))]
def _drape(p, x0, x1, y0, y1, c, e=0.1, n=9, serre=0.0):
    """Un rideau tombant à plis réguliers ; `serre` : tiré vers son bord gauche (>0) ou droit (<0) à mi-hauteur par une embrasse."""
    z, X, Y = p._zone(x0, x1, y0, y1)
    if X is None: return
    u = (X - x0) / (x1 - x0); t = np.exp(-((Y - y0 - (y1 - y0) * 0.38) / 0.34) ** 2) * abs(serre); w = 1 - t; v = u / w if serre >= 0 else (u - 1) / w + 1; ok = (v >= 0) & (v <= 1); f = np.sin(v * n * 2 * math.pi); p._poser(z, ok, e + 0.03 * f, c); p.c[z] *= np.where(ok, 1 + 0.16 * f, 1.0)[..., None]
def _rouleau(p, R, x0, x1, y, h, c):
    """Un rouleau de tissu couché sur son rayon : rond, le bout replié, une étiquette."""
    z, X, Y = p._zone(x0, x1, y, y + h); u = 2 * (Y - y) / h - 1; p._poser(z, np.ones(X.shape, bool), 0.09 + 0.06 * np.sqrt(np.clip(1 - u * u, 0, 1)), c); p.c[z] *= (0.62 + 0.45 * np.sqrt(np.clip(1 - (u - 0.25) ** 2, 0, 1)))[..., None]; a = x0 + (x1 - x0) * R.uniform(0.2, 0.7); p.boite(a, a + 0.045, y + h * 0.1, y + h * 0.55, 0.16, (246, 240, 224)); p.boite(a + 0.008, a + 0.037, y + h * 0.36, y + h * 0.4, 0.165, (110, 100, 96))


def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (212, 210, 206)); R = random.Random(23); p.c *= (1 + 0.025 * bruit(p.h, p.w, (24, 34), 5))[..., None]; or_ = (206, 166, 98)
    # 1. la maison : boiseries gris perle, l'alcôve aux rideaux de velours et sa robe, deux tringles dorées, chapeaux
    p.boite(0, 2.9, 0, 0.12, 0.05, (226, 224, 220)); p.boite(0, 2.9, 2.62, 2.7, 0.09, (232, 230, 226)); p.boite(0, 2.9, 2.6, 2.62, 0.1, or_)
    p.boite(0.98, 1.98, 0.12, 2.5, 0.0, (236, 214, 200)); z, X, Y = p._zone(0.98, 1.98, 0.12, 2.5); p.c[z] = lin((238, 218, 204)) * (0.7 + 0.62 * np.exp(-(((X - 1.48) / 0.4) ** 2 + ((Y - 1.7) / 0.9) ** 2)))[..., None]
    p.boite(1.2, 1.76, 0.12, 0.3, 0.07, (232, 228, 220)); p.boite(1.2, 1.76, 0.28, 0.3, 0.08, or_); _robe(p, R, 1.48, 0.32, 1.9, 0.6, (150, 28, 44), 1); _drape(p, 0.96, 1.3, 0.12, 2.5, (60, 74, 96), 0.13, 5, 0.5); _drape(p, 1.66, 2.0, 0.12, 2.5, (60, 74, 96), 0.13, 5, -0.5); p.boite(0.92, 2.04, 2.46, 2.52, 0.18, or_); [p.boite(x, x + 0.13, 1.0, 1.035, 0.19, or_) for x in (0.95, 1.88)]
    _panneau(p, 0.1, 0.86, 0.2, 0.72); _panneau(p, 2.1, 2.8, 0.2, 0.72); _panneau(p, 0.1, 0.86, 0.82, 2.5); _panneau(p, 2.1, 2.8, 0.82, 2.5)
    p.boite(0.18, 0.78, 2.14, 2.155, 0.09, or_); [_robe(p, R, x, y, 2.05, w, c, k) for x, y, w, c, k in ((0.31, 0.98, 0.26, (36, 56, 120), 0), (0.49, 1.24, 0.24, (240, 230, 210), 2), (0.67, 0.92, 0.26, (222, 196, 154), 0))]
    for y in (1.14, 1.62, 2.06): p.boite(2.18, 2.72, y - 0.018, y, 0.12, or_)
    for x, y, c, b in ((2.33, 2.06, (44, 44, 56), or_), (2.58, 2.06, (240, 230, 210), (36, 56, 120)), (2.45, 1.62, (150, 28, 44), (32, 30, 34))): p.boule(x, y + 0.03, 0.125, 0.026, 0.12, c); p.boule(x, y + 0.07, 0.068, 0.065, 0.13, c); p.boite(x - 0.066, x + 0.066, y + 0.036, y + 0.056, 0.2, b)
    for x, y, c in ((2.26, 1.14, (228, 180, 176)), (2.5, 1.14, (32, 30, 34))):      # escarpins de profil
        z, X, Y = p._zone(x, x + 0.18, y, y + 0.12); u, v = (X - x) / 0.18, (Y - y) / 0.11; p._poser(z, (v < 0.95 - 1.0 * u ** 0.7 + 0.12) & (v > 0.62 * np.clip(1 - u * 1.7, 0, 1)) | (np.abs(u - 0.06) < 0.035) & (v < 0.7), np.full(X.shape, 0.12), c)
    # 2. la mariée : robes blanches dans une alcôve rose, voiles en feston, l'arche et son miroir, bouquets, diadèmes
    p.boite(2.9, 5.6, 0, 2.85, 0.0, (238, 228, 220)); p.boite(2.9, 5.6, 0, 0.1, 0.05, (248, 246, 240)); p.boite(3.0, 4.42, 0.24, 2.3, 0.0, (222, 178, 170)); z, X, Y = p._zone(3.0, 4.42, 0.24, 2.3); p.c[z] = lin((226, 184, 176)) * (0.78 + 0.4 * np.exp(-((Y - 1.9) / 0.6) ** 2))[..., None]
    p.boite(3.04, 4.38, 2.09, 2.11, 0.08, or_)
    for k, (w, c, q) in enumerate(((0.42, (250, 246, 238), 1), (0.3, (240, 230, 212), 0), (0.46, (252, 250, 246), 1), (0.3, (244, 226, 220), 0), (0.4, (250, 244, 234), 1))): _robe(p, R, 3.2 + 0.255 * k, 0.3 + 0.05 * (k % 2), 2.0, w, c, q)
    for a, b in ((3.0, 3.71), (3.71, 4.42)):                                        # le voile en feston, trois plis
        z, X, Y = p._zone(a, b, 1.9, 2.42); u = (X - a) / (b - a); f = 2.38 - 0.24 * np.sin(math.pi * u) - 0.02; p._poser(z, (Y > f) & (Y < 2.4), 0.16 + 0.02 * np.sin((Y - f) * 70), (252, 250, 246)); p.c[z] *= np.where((Y > f) & (Y < 2.4), 0.94 + 0.1 * np.sin((Y - f) * 70), 1.0)[..., None]
    [p.boule(x, 2.4, 0.045, 0.035, 0.2, (252, 250, 246)) for x in (3.0, 3.71, 4.42)]
    z, X, Y = p._zone(4.5, 5.52, 0.1, 2.5); q = np.hypot((X - 4.84) / 0.3, np.maximum(Y - 1.85, 0) / 0.34); p._poser(z, (q < 1.09) & (Y > 0.2) & ~((q < 1) & (Y > 0.24)), np.full(X.shape, 0.06), or_); p._poser(z, (q < 1) & (Y > 0.24), np.full(X.shape, 0.03), (206, 214, 214)); p.c[z] *= np.where((q < 1) & (Y > 0.24), 0.85 + 0.3 * (np.sin((X + Y * 0.6) * 5) > 0.55), 1.0)[..., None]
    for k, y in enumerate((0.5, 0.95, 1.4, 1.85)):
        p.boite(5.18, 5.56, y - 0.025, y, 0.14, (248, 246, 240))
        if k in (0, 2): [p.boule(5.28 + 0.05 * a, y + 0.1 + 0.035 * b, 0.034, 0.034, 0.12 + 0.02 * ((a + b) % 2), ((248, 240, 232), (238, 196, 200), (250, 246, 238))[(a + b * 2) % 3]) for a in range(5) for b in range(3)]; p.boite(5.34, 5.4, y, y + 0.08, 0.1, (142, 162, 134))
        else: [p.boite(5.22 + 0.17 * a, 5.36 + 0.17 * a, y, y + 0.09 + 0.04 * a, 0.1, c) or p.boite(5.28 + 0.17 * a, 5.3 + 0.17 * a, y, y + 0.09 + 0.04 * a, 0.12, or_) for a, c in ((0, (244, 226, 220)), (1, (252, 250, 246)))]
    # 3. l'atelier : les tissus en rouleaux couchés, le mur des bobines, les patrons de carton à leur barre
    p.boite(5.6, 8.28, 0, 2.85, 0.0, (238, 234, 224)); p.boite(5.6, 8.28, 0, 0.1, 0.05, (186, 146, 104)); p.boite(5.64, 7.04, 0.1, 2.5, 0.0, (92, 74, 60))
    for i in range(6):
        y = 0.16 + 0.39 * i; p.boite(5.64, 7.04, y - 0.03, y, 0.19, (186, 146, 104))
        for j in range(2):
            x = 5.68 + 0.69 * j; k = R.choice((2, 3, 3)); h = 0.32 / k
            for n in range(k): _rouleau(p, R, x + R.uniform(0, 0.03), x + 0.62 - R.uniform(0, 0.05), y + n * h * 0.98, h, teinte(R, SOIES[(i * 5 + j * 7 + n * 3) % 12], 0.06))
    [p.boite(x, x + 0.04, 0.1, 2.52, 0.2, (186, 146, 104)) for x in (5.62, 6.32, 7.02)]; p.boite(5.62, 7.06, 2.5, 2.55, 0.2, (186, 146, 104))
    p.boite(7.16, 8.2, 1.5, 2.46, 0.03, (222, 200, 168))
    for j in range(6):                                                              # les bobines, rangées par teinte
        p.boite(7.18, 8.18, 1.53 + 0.15 * j, 1.54 + 0.15 * j, 0.1, (186, 146, 104))
        for k in range(12): c = teinte(R, SOIES[(j * 2 + k // 3) % 12], 0.12); x = 7.235 + 0.08 * k; p.boite(x - 0.026, x + 0.026, 1.54 + 0.15 * j, 1.55 + 0.15 * j, 0.09, (240, 230, 210)); p.boite(x - 0.026, x + 0.026, 1.635 + 0.15 * j, 1.645 + 0.15 * j, 0.09, (240, 230, 210)); p.tour(x, 1.55 + 0.15 * j, [(0, 0.022), (0.085, 0.022)], 0.05, c)
    p.boite(7.16, 8.2, 1.36, 1.38, 0.12, (190, 194, 198))
    for x, w, h, c in ((7.3, 0.2, 0.62, (200, 166, 120)), (7.56, 0.24, 0.8, (210, 178, 132)), (7.82, 0.2, 0.7, (196, 160, 112)), (8.05, 0.2, 0.56, (246, 240, 224))):      # les patrons pendus
        z, X, Y = p._zone(x - w / 2, x + w / 2, 1.3 - h, 1.32); u, v = 2 * (X - x) / w, (1.3 - Y) / h; q = np.interp(v, (0, 0.12, 0.34, 0.5, 1), (0.55, 0.95, 0.62, 0.72, 0.98)); d = (np.abs(u) < q) & ~((v < 0.1) & (np.abs(u) < 0.3 * (1 - v / 0.1))); p._poser(z, d, np.full(X.shape, 0.08), c); p._poser(z, (np.abs(u) < q * 0.86) & (np.abs(u) > q * 0.8) & (v > 0.14) & (v < 0.94) & (np.sin(v * 70) > 0), np.full(X.shape, 0.081), (110, 100, 96)); p.boule(x, 1.26, 0.012, 0.012, 0.09, (90, 70, 56)); p.boite(x - 0.003, x + 0.003, 1.27, 1.37, 0.1, (190, 194, 198))
    p.boite(7.16, 8.2, 0.1, 0.42, 0.1, (110, 128, 142)); [p.boite(7.18 + 0.255 * k, 7.415 + 0.255 * k, 0.13, 0.39, 0.12, (126, 144, 156)) or p.boite(7.27 + 0.255 * k, 7.33 + 0.255 * k, 0.28, 0.3, 0.15, or_) for k in range(4)]
    def lampe(X, Y): return 0.82 + 0.36 * np.exp(-((Y - 1.8) / 0.9) ** 2) * (0.86 + 0.14 * np.cos((X - 0.7) * 2 * math.pi / 1.4)) + np.where(X > 5.6, 0.04, 0.0)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : trois planches de croquis, sans figure humaine ; une glace
def _croquis(d, w, h, forme, teintes):
    """Une feuille de dessin : la robe seule au trait et au lavis, trois échantillons de tissu épinglés."""
    d.rectangle([0, 0, w, h], fill=(248, 243, 230)); t = (84, 76, 76); a, b = teintes[0], teintes[1]; X = lambda x: w * (0.42 + x); Y = lambda y: h * y
    if forme == 0: haut = [(-0.1, 0.12), (0.1, 0.12), (0.065, 0.34), (-0.065, 0.34)]; bas = [(-0.065, 0.34), (0.065, 0.34), (0.3, 0.8), (0.12, 0.84), (-0.06, 0.81), (-0.32, 0.85)]
    elif forme == 1: haut = [(-0.14, 0.12), (-0.05, 0.1), (0, 0.17), (0.05, 0.1), (0.14, 0.12), (0.2, 0.42), (0.13, 0.43), (0.1, 0.26), (0.12, 0.5), (-0.12, 0.5), (-0.1, 0.26), (-0.13, 0.43), (-0.2, 0.42)]; bas = [(-0.1, 0.5), (0.1, 0.5), (0.12, 0.8), (-0.12, 0.8)]
    else: haut = [(-0.07, 0.1), (0.07, 0.1), (0.2, 0.3), (0.3, 0.74), (0.05, 0.7), (-0.3, 0.76), (-0.2, 0.3)]; bas = [(-0.11, 0.715), (0.1, 0.715), (0.12, 0.88), (-0.12, 0.88)]
    for q, c in ((bas, b), (haut, a)): P = [(X(x), Y(y)) for x, y in q]; d.polygon(P, fill=c); d.line(P + P[:1], fill=t, width=max(2, int(w * 0.012)))
    for k in (-2, -1, 0, 1, 2): d.line([(X(0.022 * k), Y(0.36 if forme != 2 else 0.2)), (X((0.1, 0.045, 0.1)[forme] * k), Y(0.78 if forme != 2 else 0.68))], fill=t, width=max(1, int(w * 0.007)))
    for k, c in enumerate(teintes): y = h * (0.1 + 0.17 * k); d.polygon([(w * 0.76, y), (w * 0.93, y + h * 0.012), (w * 0.92, y + h * 0.125), (w * 0.75, y + h * 0.115)], fill=c); d.ellipse([w * 0.83, y + h * 0.005, w * 0.86, y + h * 0.028], fill=(206, 60, 60))
    [d.line([(w * 0.1, h * (0.92 + 0.028 * k)), (w * (0.5 - 0.14 * k), h * (0.92 + 0.028 * k))], fill=(170, 160, 152), width=max(1, int(w * 0.008))) for k in range(2)]
def _glace(d, w, h):
    for k in range(60): t = k / 59; d.rectangle([0, h * k / 60, w, h * (k + 1) / 60 + 1], fill=tuple(int(a + (b - a) * t) for a, b in zip((222, 230, 232), (176, 178, 176))))
    d.polygon([(w * 0.1, h), (w * 0.55, 0), (w * 0.8, 0), (w * 0.35, h)], fill=(232, 238, 240)); d.polygon([(w * 0.55, h), (w, h * 0.1), (w, h * 0.3), (w * 0.68, h)], fill=(214, 222, 224))
AFFICHES = {'bal': lambda d, w, h: _croquis(d, w, h, 0, ((150, 28, 44), (206, 70, 76), (228, 180, 176), (222, 196, 154))), 'veste': lambda d, w, h: _croquis(d, w, h, 1, ((36, 56, 120), (60, 80, 140), (150, 184, 208), (240, 230, 210))), 'cape': lambda d, w, h: _croquis(d, w, h, 2, ((22, 98, 74), (32, 40, 46), (142, 162, 134), (208, 150, 56)))}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(4)
    CA._colonnes(Q, 'chene', [z for k in range(7) for c in [teinte(R, (246, 240, 232), 0.07)] for z in ((72 * k, 72 * (k + 1), c), (72 * k, 72 * k + 2, (190, 164, 138)))]); _mur(Q)
    for n, f in AFFICHES.items(): Q.tuile(n, feuille(94, 124, (248, 243, 230), f) * 1.1, 0.7)
    Q.tuile('glace', feuille(94, 62, (210, 218, 220), _glace) * 1.1, 0.12)


# ---------------------------------------------------------------- le tombé d'une étoffe, le buste
def drape(A, S, m, n=16, plis=5, ouvre=0.35, creux=0.22, graine=1, k=None):
    """Une étoffe tendue sur des anneaux [(z, rx, ry, pli, cx, cy)], la face vers la rue ; `pli` : la profondeur des godets, `plis` leur nombre ; `ouvre` : ce qu'elle tourne derrière les flancs (rad). Les creux des plis sont plus sombres.
    `m` : une matière, ou une par rang."""
    R = random.Random(graine); f = [R.uniform(-0.5, 0.5) for _ in range(3)]; T = [-ouvre + (math.pi + 2 * ouvre) * i / n for i in range(n + 1)]; S = [(*s, 0, 0, 0)[:6] for s in S]; F = [math.cos(t * plis * 2 + f[0]) * (0.75 + 0.25 * math.cos(3 * t + f[1])) for t in T]
    def pt(i, s): z, rx, ry, p, cx, cy = s; q = 1 + p * F[i]; return np.array((cx + rx * q * math.cos(T[i]), cy + ry * q * math.sin(T[i]), z + p * 0.12 * rx * F[i]))
    P = [[pt(i, s) for i in range(n + 1)] for s in S]; m_ = len(S); N = []
    for j in range(m_):
        r = []
        for i in range(n + 1): v = np.cross(P[j][min(n, i + 1)] - P[j][max(0, i - 1)], P[min(m_ - 1, j + 1)][i] - P[max(0, j - 1)][i]); v = v / (np.linalg.norm(v) + 1e-9); o = (math.cos(T[i]), math.sin(T[i]), 0); r.append(v if v @ o > 0 else -v)
        N.append(r)
    for j in range(m_ - 1):
        c = m if isinstance(m, str) else m[j]; h = (S[j][3] + S[j + 1][3]) / 2; lar = max(s[1] for s in S)
        for i in range(n): q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; A.face([P[a][b] for a, b in q], c, np.mean([N[a][b] for a, b in q], 0), normales=[N[a][b] for a, b in q], k=(k or 1.0) * (1 + creux * min(1, h * 9) * (F[i] + F[i + 1]) / 2), u=[T[b] * lar for a, b in q] if A.mat[c][3] else None)
CORPS = [(1.44, 0.056, 0.05, 0, 0, -0.005), (1.415, 0.12, 0.066, 0, 0, -0.005), (1.375, 0.168, 0.086), (1.24, 0.17, 0.106), (1.07, 0.122, 0.092), (0.94, 0.158, 0.114), (0.84, 0.172, 0.12)]      # une taille de couturière : col, carrure, taille, hanche ; aucune anatomie
def pied(A, z=0.84, m='c-noyer'):
    """Le pied tourné d'un buste : colonne, boule, trois patins."""
    A.tour(0, 0, 0.07, [(0.03, 0), (0.016, 0.1), (0.016, z - 0.4), (0.03, z - 0.36), (0.018, z - 0.3), (0.018, z - 0.05)], m, 6); [A.fuseau((0, 0, 0.1), (0.2 * math.cos(a), 0.2 * math.sin(a), 0.012), 0.017, m, 4, 1, 1, 0.7) for a in (0.5, 2.6, 4.7)]
def buste(A, m='lin', bas=0.84, cap=True):
    """Le buste de toile sur son pied : col fermé d'un bouton de bois, deux coutures ; `bas` : là où un vêtement prend le relais."""
    pied(A); S = [s for s in CORPS if s[0] >= bas - 1e-6]; drape(A, S, m, 10, 0, 0.5, 0)
    if cap: A.tour(0, -0.005, 1.44, [(0.056, 0), (0.05, 0.014), (0.014, 0.022), (0.02, 0.05), (0, 0.062)], 'c-noyer', 8)
def _col(A, m='lin'): A.tour(0, -0.005, 1.44, [(0.056, 0), (0.05, 0.014), (0.014, 0.022), (0.02, 0.05), (0, 0.062)], 'c-noyer', 8); drape(A, [CORPS[0], CORPS[1], (1.375, 0.166, 0.084), (1.3, 0.164, 0.094)], m, 8, 0, 0.5, 0)
def poly(A, P, m, n, k=None, u=None):
    """Un contour convexe de plus de quatre points : `Atelier.face` ne prend que des triangles et des quadrilatères et perd le reste sans le dire."""
    for i in range(1, len(P) - 1, 2): I = [0, i, i + 1] + ([i + 2] if i + 2 < len(P) else []); A.face([P[j] for j in I], m, n, k=k, u=(u and [u[j] for j in I]) or ([0.0, 0.05, 0.05] if len(I) == 3 and A.mat[m][3] else None))
def _g(s, e=0.006): z, a, b, *r = s; return (z, a + e, b + e, *(r or (0,)))


# ---------------------------------------------------------------- les pièces uniques, sur leur buste
def robe_soir(A):
    """Le fourreau vert, bustier drapé, la traîne à gauche, une ceinture d'or."""
    pied(A, 0.4); _col(A); H = [(1.335, 0.172, 0.104, 0.0), _g((1.24, 0.17, 0.106)), (1.075, 0.127, 0.097, 0)]; drape(A, H, 'c-emeraude', 12, 7, 0.5, 0.2, 2); drape(A, [(1.085, 0.132, 0.102, 0), (1.05, 0.133, 0.103, 0)], 'or', 10, 0, 0.5, 0)
    drape(A, [(1.055, 0.128, 0.098, 0), (0.93, 0.172, 0.128, 0.0), (0.7, 0.182, 0.14, 0.03), (0.4, 0.19, 0.16, 0.08, -0.01), (0.14, 0.25, 0.22, 0.13, -0.04, 0.02), (0.015, 0.33, 0.27, 0.16, -0.08, 0.03)], 'c-emeraude', 18, 5, 0.35, 0.24, 3); A.fuseau((-0.12, 0.06, 1.07), (-0.16, 0.12, 0.72), 0.022, 'c-emeraude', 5, 2, 0.5, 0.5)
def robe_bal(m, jupe, ceint, graine=4):
    """La robe de bal : bustier en cœur, jupe corolle à deux volants."""
    def f(A):
        pied(A, 0.4); _col(A); drape(A, [(1.34, 0.17, 0.104, 0), _g((1.24, 0.17, 0.106)), (1.075, 0.126, 0.097, 0)], m, 12, 0, 0.5, 0); drape(A, [(1.09, 0.131, 0.102, 0), (1.045, 0.135, 0.105, 0)], ceint, 10, 0, 0.5, 0)
        drape(A, [(1.05, 0.128, 0.098, 0), (0.94, 0.235, 0.18, 0.04), (0.72, 0.36, 0.28, 0.07), (0.5, 0.43, 0.33, 0.09)], jupe, 20, 6, 0.3, 0.24, graine); drape(A, [(0.62, 0.38, 0.29, 0.07), (0.3, 0.46, 0.35, 0.1), (0.02, 0.5, 0.38, 0.12)], jupe, 20, 7, 0.3, 0.24, graine + 1, 0.93)
        [A.fuseau((0.03 * g, 0.108, 1.066), (0.085 * g, 0.112, 1.066 + 0.02 * g), 0.026, ceint, 5, 2, 0.5, 0.8) for g in (-1, 1)]
    return f
def tailleur(A):
    """Le tailleur de laine bouclée : veste cintrée bord noir, manches, basque, jupe droite, boutons d'or."""
    pied(A, 0.6); drape(A, [CORPS[0], CORPS[1], (1.36, 0.166, 0.084)], 'c-ivoire', 8, 0, 0.4, 0); A.tour(0, -0.005, 1.44, [(0.056, 0), (0.05, 0.014), (0.014, 0.022), (0.02, 0.05), (0, 0.062)], 'c-noyer', 8)
    drape(A, [(1.43, 0.09, 0.066, 0), _g(CORPS[2], 0.012), _g(CORPS[3], 0.014), (1.075, 0.136, 0.106, 0), (0.95, 0.188, 0.142, 0.01), (0.87, 0.212, 0.16, 0.02)], 'boucle', 12, 3, 0.5, 0.12); drape(A, [(0.9, 0.172, 0.126, 0), (0.7, 0.178, 0.132, 0), (0.45, 0.16, 0.124, 0)], 'boucle', 10, 0, 0.4, 0)
    drape(A, [(0.884, 0.211, 0.161, 0.02), (0.868, 0.214, 0.163, 0.02)], 'c-noir', 12, 3, 0.5, 0); drape(A, [(0.464, 0.163, 0.127, 0), (0.446, 0.163, 0.127, 0)], 'c-noir', 10, 0, 0.4, 0)
    for g in (-1, 1): membre(A, [(g * 0.165, -0.005, 1.38), (g * 0.215, -0.01, 1.24), (g * 0.245, 0.015, 1.06), (g * 0.235, 0.06, 0.92)], (0.05, 0.056, 0.05, 0.042), 'boucle', 6); membre(A, [(g * 0.237, 0.055, 0.935), (g * 0.234, 0.062, 0.915)], 0.046, 'c-noir', 6)
    A.face([(-0.045, 0.066, 1.41), (0.045, 0.066, 1.41), (0.006, 0.124, 1.2), (-0.006, 0.124, 1.2)], 'c-ivoire', (0, 1, 0.2))
    for a, b in (((0.05, 0.07, 1.42), (0.01, 0.13, 1.2)), ((-0.05, 0.07, 1.42), (-0.01, 0.13, 1.2)), ((0.006, 0.13, 1.2), (0.004, 0.125, 1.08)), ((0.004, 0.125, 1.08), (0.012, 0.166, 0.875))): A.fuseau(a, b, 0.008, 'c-noir', 4, 1, 1, 1.0)
    [A.fuseau((0.022, y, z), (0.022, y + 0.01, z), 0.011, 'or', 6, 1, 1, 0.9) for y, z in ((0.124, 1.15), (0.113, 1.06), (0.137, 0.97))]; [A.pan(g * 0.09 - 0.032, g * 0.09 + 0.032, 0.958, 0.974, 0.137, 'c-noir') for g in (-1, 1)]
def cape(A):
    """La grande cape rubis, col montant noué, sur une robe nuit."""
    pied(A, 0.4); A.tour(0, -0.005, 1.45, [(0.05, 0), (0.014, 0.012), (0.02, 0.04), (0, 0.052)], 'c-noyer', 8); drape(A, [(1.3, 0.12, 0.112, 0), (1.07, 0.11, 0.1, 0), (0.86, 0.14, 0.13, 0.02), (0.3, 0.17, 0.16, 0.05)], 'c-nuit', 8, 3, 0.0, 0.2)
    drape(A, [(1.5, 0.082, 0.076, 0), (1.44, 0.066, 0.062, 0), (1.4, 0.15, 0.1, 0)], 'c-rubis', 12, 0, 0.4, 0)
    for g in (-1, 1):                                                               # deux pans qui s'ouvrent sur la robe
        n = 9; a0, a1 = 1.36, -0.45; T = [a0 + (a1 - a0) * i / n for i in range(n + 1)]; K = [math.cos(i * 2.2 + (0.6 if g > 0 else 0)) for i in range(n + 1)]; S = [(1.4, 0.15, 0.1, 0, 0), (1.3, 0.205, 0.13, 0.01, 0), (1.0, 0.25, 0.185, 0.04, 0.05), (0.6, 0.31, 0.24, 0.07, 0.13), (0.2, 0.36, 0.29, 0.1, 0.2)]
        pt = lambda i, s: (g * s[1] * (1 + s[3] * K[i]) * math.cos(T[i] - s[4] * (1 - i / n)), s[2] * (1 + s[3] * K[i]) * math.sin(T[i] - s[4] * (1 - i / n)), s[0])
        for s, r in zip(S, S[1:]):
            for i in range(n): c = (T[i] + T[i + 1]) / 2; nr = lambda i_: (g * math.cos(T[i_]) + g * 0.3 * (K[min(n, i_ + 1)] - K[max(0, i_ - 1)]) * -math.sin(T[i_]), math.sin(T[i_]), 0.12); A.face([pt(i, s), pt(i + 1, s), pt(i + 1, r), pt(i, r)], 'c-rubis', (g * math.cos(c), math.sin(c), 0.1), normales=[nr(i), nr(i + 1), nr(i + 1), nr(i)], k=1 + 0.18 * (K[i] + K[i + 1]) / 2 * min(1, r[3] * 12))
        A.fuseau((0.01 * g, 0.075, 1.44), (0.05 * g, 0.1, 1.22), 0.016, 'c-nuit', 5, 1, 0.5, 0.6)
def toile(A):
    """La toile d'essai : le buste nu, un drapé blanc à demi épinglé, le mètre au cou, les épingles rouges."""
    buste(A, cap=True); drape(A, [(1.39, 0.12, 0.088, 0, 0.055), (1.24, 0.13, 0.112, 0.02, 0.052), (1.07, 0.1, 0.104, 0.02, 0.03), (0.9, 0.175, 0.14, 0.06, 0.02), (0.62, 0.23, 0.19, 0.12, 0.04), (0.42, 0.25, 0.2, 0.14, 0.06)], 'c-craie', 14, 4, 0.0, 0.22, 7)
    [tube(A, [(g * 0.05, 0.03, 1.43), (g * 0.09, 0.106, 1.3), (g * 0.085, 0.122, 1.12 - 0.07 * (g > 0)), (g * 0.095, 0.13, 1.0 - 0.1 * (g > 0))], 0.007, 'c-jaune', 3) for g in (-1, 1)]; [A.fuseau((x, y, z), (x + 0.004, y + 0.018, z + 0.006), 0.006, 'c-epingle', 4, 1, 1, 0.9) for x, y, z in ((-0.03, 0.115, 1.33), (-0.035, 0.12, 1.22), (-0.03, 0.112, 1.1), (0.11, 0.09, 1.3), (0.1, 0.12, 0.93))]
def robe_mariee(manches=False):
    """La robe de mariée : corsage de dentelle, jupe de satin ou de tulle, longue traîne ; `manches` : la version fourreau à manches longues."""
    def f(A):
        pied(A, 0.4)
        if manches:
            A.tour(0, -0.005, 1.45, [(0.05, 0), (0.014, 0.012), (0.02, 0.04), (0, 0.052)], 'c-noyer', 8); drape(A, [_g(s, 0.005) for s in CORPS[:4]] + [(1.07, 0.127, 0.097, 0), (0.94, 0.17, 0.126, 0)], 'dentelle', 12, 0, 0.5, 0); [membre(A, [(g * 0.16, -0.005, 1.385), (g * 0.205, -0.01, 1.22), (g * 0.22, 0.01, 1.05), (g * 0.21, 0.05, 0.9)], (0.04, 0.042, 0.036, 0.028), 'dentelle', 6) for g in (-1, 1)]
            drape(A, [(0.96, 0.172, 0.128, 0), (0.7, 0.185, 0.145, 0.03), (0.4, 0.22, 0.18, 0.08), (0.15, 0.32, 0.26, 0.12, 0.03, 0.02), (0.012, 0.44, 0.33, 0.15, 0.07, 0.03)], 'c-ivoire', 18, 5, 0.35, 0.16, 5)
        else:
            _col(A); drape(A, [(1.34, 0.172, 0.105, 0), _g((1.24, 0.17, 0.106)), (1.07, 0.126, 0.097, 0), (0.98, 0.165, 0.125, 0.02)], 'dentelle', 12, 0, 0.5, 0); [A.fuseau((g * 0.1, 0.075, 1.33), (g * 0.105, 0.03, 1.4), 0.014, 'dentelle', 4, 1, 0.6, 0.9) for g in (-1, 1)]
            drape(A, [(1.03, 0.15, 0.115, 0), (0.85, 0.26, 0.2, 0.05), (0.5, 0.38, 0.29, 0.09), (0.2, 0.47, 0.35, 0.11), (0.012, 0.52, 0.39, 0.13)], 'c-tulle', 22, 7, 0.3, 0.16, 6); drape(A, [(0.09, 0.505, 0.379, 0.121), (0.02, 0.526, 0.395, 0.13)], 'dentelle', 22, 7, 0.3, 0.16, 6)
        drape(A, [(1.08, 0.131, 0.101, 0), (1.05, 0.133, 0.103, 0)], 'c-champagne', 10, 0, 0.5, 0)
    return f
def voile(A):
    """Le voile sur sa forme de laiton, un diadème au sommet ; il tombe jusqu'au sol."""
    A.tour(0, 0, 0, [(0.15, 0), (0.15, 0.015), (0.012, 0.03), (0.012, 1.5)], 'or', 8); drape(A, [(1.62, 0.03, 0.03, 0), (1.58, 0.1, 0.09, 0.02), (1.45, 0.13, 0.12, 0.05), (1.1, 0.18, 0.15, 0.1), (0.6, 0.26, 0.2, 0.15), (0.06, 0.34, 0.26, 0.18)], 'c-tulle', 20, 6, 0.5, 0.18, 9); tube(A, [(0.115 * math.cos(math.pi * k / 8), 0.105 * math.sin(math.pi * k / 8), 1.555 + 0.03 * math.sin(math.pi * k / 8)) for k in range(9)], 0.007, 'or', 3); [A.fuseau((0.115 * math.cos(t), 0.108 * math.sin(t), 1.57), (0.12 * math.cos(t), 0.115 * math.sin(t), 1.57 + h), 0.011, 'c-champagne', 4, 2, 1, 0.3) for t, h in ((0.9, 0.045), (1.25, 0.06), (1.57, 0.08), (1.9, 0.06), (2.25, 0.045))]


# ---------------------------------------------------------------- le salon et l'atelier
def assise(A, z, a, b, h, m):
    """Une assise capitonnée : quatre flancs ronds et un dessus à peine bombé."""
    S = [(0.97, 0.0), (1.0, 0.35), (0.985, 0.75), (0.93, 1.0)]; q = lambda i, r, k: ((-1, 1, 1, -1)[i % 4] * (a - (1 - r) * b), (1, 1, -1, -1)[i % 4] * b * r, z + h * k); O = ((0, 1), (1, 0), (0, -1), (-1, 0))
    for (r0, k0), (r1, k1), e in zip(S, S[1:], (-0.2, 0.15, 0.9)):
        for i in range(4): A.face([q(i, r0, k0), q(i + 1, r0, k0), q(i + 1, r1, k1), q(i, r1, k1)], m, (*O[i], e))
    A.face([q(i, 0.93, 1.0) for i in range(4)], m, (0, 0, 1))
def chaise(A):
    """La chaise dorée des salons de couture : barreaux, assise de velours. Le dossier est vers le fond."""
    [tube(A, [(x, 0.18, 0), (x, 0.17, 0.44)], 0.012, 'or', 4) for x in (-0.18, 0.18)]; [tube(A, [(x, -0.2, 0), (x * 0.95, -0.18, 0.45), (x * 0.92, -0.23, 0.92)], 0.012, 'or', 4) for x in (-0.18, 0.18)]; A.bloc(-0.2, 0.2, -0.19, 0.2, 0.42, 0.445, 'or', 'fgd'); assise(A, 0.445, 0.19, 0.18, 0.05, 'velours')
    tube(A, [(-0.166, -0.23, 0.92), (0, -0.235, 0.945), (0.166, -0.23, 0.92)], 0.014, 'or', 4); tube(A, [(-0.168, -0.2, 0.62), (0.168, -0.2, 0.62)], 0.01, 'or', 3); [tube(A, [(x, -0.2, 0.62), (x, -0.232, 0.93)], 0.007, 'or', 3) for x in (-0.1, -0.034, 0.034, 0.1)]; [tube(A, [(x, -0.18, 0.2), (x, 0.17, 0.2)], 0.008, 'or', 3) for x in (-0.18, 0.18)]
def meridienne(A):
    """La méridienne de velours, un accoudoir en rouleau, pieds tournés, un coussin de soie."""
    [A.fuseau((x, y, 0), (x, y, 0.16), 0.02, 'or', 5, 2, 1, 0.8) for x in (-0.6, 0.6) for y in (-0.22, 0.24)]; A.bloc(-0.68, 0.68, -0.28, 0.28, 0.15, 0.24, 'velours', 'fgd'); assise(A, 0.222, 0.67, 0.285, 0.2, 'velours'); n = 7
    for a, b in zip(range(n), range(1, n + 1)):
        q = lambda k: (-0.61 - 0.13 * (k / n) ** 1.7, 0.2 + 0.5 * k / n); (x0, z0), (x1, z1) = q(a), q(b); A.face([(x0, -0.28, z0), (x0, 0.28, z0), (x1, 0.28, z1), (x1, -0.28, z1)], 'velours', (1, 0, 0.2)); A.face([(x0, 0.28, z0), (x0 - 0.06, 0.28, z0), (x1 - 0.06, 0.28, z1), (x1, 0.28, z1)], 'velours', (0, 1, 0)); A.face([(x0 - 0.06, -0.28, z0), (x0 - 0.06, 0.28, z0), (x1 - 0.06, 0.28, z1), (x1 - 0.06, -0.28, z1)], 'velours', (-1, 0, 0))
    A.fuseau((-0.765, -0.29, 0.7), (-0.765, 0.29, 0.7), 0.06, 'velours', 8, 2, 1, 0.95); E.coussin(A, 0.34, -0.1, 0.415, 0.34, 'c-champagne')
def podium(A):
    """L'estrade ronde d'essayage, deux marches de moquette, un filet d'or."""
    A.tour(0, 0, 0, [(0.62, 0), (0.62, 0.075), (0.61, 0.08), (0.5, 0.081), (0.5, 0.155), (0.49, 0.16), (0, 0.16)], 'moquette', 24); [A.tour(0, 0, z, [(r, 0), (r, 0.012)], 'or', 24, None, True) for r, z in ((0.623, 0.055), (0.503, 0.135))]
def paravent(m):
    """Le paravent d'essayage : trois feuilles de soie plissée dans un cadre doré, en zigzag."""
    def f(A):
        X = ((-0.72, -0.1), (-0.24, 0.1), (0.24, -0.1), (0.72, 0.1))
        for (a, b), (c, d) in zip(X, X[1:]):
            n = 6; v = np.array((c - a, d - b)); u = v / np.hypot(*v); o = np.array((-u[1], u[0])); o = o if o[1] > 0 else -o; q = lambda t, e, z: (a + v[0] * t + o[0] * e, b + v[1] * t + o[1] * e, z)
            for k in range(n): t0, t1 = k / n, (k + 1) / n; e0, e1 = (0.0, 0.012) if k % 2 else (0.012, 0.0); A.face([q(t0, e0, 0.12), q(t1, e1, 0.12), q(t1, e1, 1.62), q(t0, e0, 1.62)], m, (*(o + u * (0.35 if k % 2 == 0 else -0.35)), 0))
            for z0, z1 in ((0.08, 0.13), (1.6, 1.66)): A.face([q(0, 0.022, z0), q(1, 0.022, z0), q(1, 0.022, z1), q(0, 0.022, z1)], 'or', (*o, 0)); A.face([q(0, -0.02, z1), q(1, -0.02, z1), q(1, 0.022, z1), q(0, 0.022, z1)], 'or', (0, 0, 1))
            A.face([q(0, -0.012, 0.1), q(1, -0.012, 0.1), q(1, -0.012, 1.62), q(0, -0.012, 1.62)], m, (*(-o), 0), k=0.7)
        [tube(A, [(x, y, 0), (x, y, 1.7)], 0.016, 'or', 5) for x, y in X]
    return f
def miroir(A):
    """La glace à trois volets, 1,8 m, cadres dorés."""
    for x0, y0, x1, y1 in ((-0.78, 0.18, -0.34, -0.05), (-0.33, -0.05, 0.33, -0.05), (0.34, -0.05, 0.78, 0.18)):
        v = np.array((x1 - x0, y1 - y0)); o = np.array((-v[1], v[0])) / np.hypot(*v); q = lambda t, e, z: (x0 + v[0] * t + o[0] * e, y0 + v[1] * t + o[1] * e, z); w = 0.03 / np.hypot(*v); A.face([q(w, 0.0, 0.1), q(1 - w, 0.0, 0.1), q(1 - w, 0.0, 1.82), q(w, 0.0, 1.82)], ('glace', (0, 0, 1, 1)), (*o, 0)); A.face([q(0, -0.03, 0.06), q(1, -0.03, 0.06), q(1, -0.03, 1.86), q(0, -0.03, 1.86)], 'c-noyer', (*(-o), 0))
        for a, b, c, d in ((0, 1, 0.06, 0.1), (0, 1, 1.82, 1.86), (0, w, 0.1, 1.82), (1 - w, 1, 0.1, 1.82)): A.face([q(a, 0.014, c), q(b, 0.014, c), q(b, 0.014, d), q(a, 0.014, d)], 'or', (*o, 0))
        A.face([q(0, -0.03, 1.86), q(1, -0.03, 1.86), q(1, 0.014, 1.86), q(0, 0.014, 1.86)], 'or', (0, 0, 1)); [A.tour(x, y, 0, [(0.02, 0), (0.02, 0.06)], 'or', 5) for x, y in ((x0, y0), (x1, y1))]
def rouleau(A, x, d, z, l, r, m, fin=None):
    """Un rouleau de tissu couché le long de `s`, son tube de carton au bout."""
    A.fuseau((x - l / 2, d, z + r), (x + l / 2, d, z + r), r, m, 9, 1, 1, 0.98); [poly(A, [(x + g * l / 2, d + r * 0.98 * math.cos(t), z + r + r * 0.98 * math.sin(t)) for t in (2 * math.pi * k / 8 for k in range(8))], fin or m, (g, 0, 0), k=0.8) for g in (-1, 1)]
def rouleaux(A):
    """Le râtelier aux tissus, 1,1 m : sept rouleaux sur trois barres, un pan qui pend."""
    for x in (-0.55, 0.55): [tube(A, [(x, -0.18, 0), (x, 0.0, 1.35)], 0.018, 'chene', 4), tube(A, [(x, 0.24, 0), (x, 0.0, 1.35)], 0.018, 'chene', 4)]
    for z, l in ((0.18, (('c-saphir', -0.08, 0.07), ('c-ocre', 0.1, 0.075))), (0.55, (('c-poudre', -0.06, 0.068), ('c-emeraude', 0.09, 0.07))), (0.92, (('c-corail', 0.02, 0.075),))):
        A.bloc(-0.56, 0.56, -0.14, 0.16, z - 0.025, z, 'chene', 'fgdh'); [rouleau(A, 0.01 * k, d, z, 0.94 - 0.05 * k, r, m) for k, (m, d, r) in enumerate(l)]
    A.bloc(-0.56, 0.56, -0.02, 0.02, 1.33, 1.37, 'chene', 'fgdhb'); drape(A, [(1.375, 0.2, 0.024, 0, 0.18), (1.2, 0.2, 0.034, 0.03, 0.18), (0.8, 0.21, 0.06, 0.12, 0.18, 0.06), (0.62, 0.215, 0.07, 0.16, 0.18, 0.07)], 'c-lilas', 12, 5, 0.0, 0.2, 3)
def table_coupe(A):
    """La table de coupe, 1,5 m : la soie déroulée qui tombe devant, le patron de papier, ciseaux, craie, mètre."""
    w, h = 0.75, 0.88; A.bloc(-w, w, -0.36, 0.36, h - 0.05, h, 'chene', 'fgdhb', 0.6); [A.bloc(a, a + 0.06, b, b + 0.06, 0, h - 0.05, 'chene', 'fagd') for a in (-w + 0.04, w - 0.1) for b in (-0.32, 0.26)]; A.bloc(-w + 0.06, w - 0.06, -0.28, 0.28, 0.22, 0.245, 'chene', 'fgdh', 0.6); rouleau(A, -0.3, 0.05, 0.245, 0.5, 0.07, 'c-champagne'); rouleau(A, 0.3, 0.05, 0.245, 0.46, 0.065, 'c-rubis'); rouleau(A, 0.28, -0.12, 0.245, 0.5, 0.06, 'c-ciel')
    A.face([(-0.62, 0.362, h + 0.004), (0.12, 0.362, h + 0.004), (0.1, -0.3, h + 0.004), (-0.6, -0.3, h + 0.004)], 'c-saphir', (0, 0, 1)); n = 10
    for k in range(n): a, b = -0.62 + 0.074 * k, -0.62 + 0.074 * (k + 1); e = lambda x: 0.03 * math.sin(x * 26); g = lambda x: 0.4 - 0.05 * math.sin(x * 4); A.face([(a, 0.363, h + 0.004), (b, 0.363, h + 0.004), (b, 0.385 + e(b), g(b)), (a, 0.385 + e(a), g(a))], 'c-saphir', (0, 1, 0.1), normales=[(-0.78 * math.cos(x * 26) * t, 1, 0.1) for x, t in ((a, 0.2), (b, 0.2), (b, 1), (a, 1))])
    poly(A, [(-0.5, 0.2, h + 0.007), (-0.38, 0.3, h + 0.007), (-0.1, 0.26, h + 0.007), (-0.02, 0.05, h + 0.007), (-0.12, -0.2, h + 0.007), (-0.46, -0.18, h + 0.007)], 'c-papier', (0, 0, 1)); A.face([(-0.45, 0.16, h + 0.009), (-0.12, 0.2, h + 0.009), (-0.12, 0.206, h + 0.009), (-0.45, 0.166, h + 0.009)], 'c-crayon', (0, 0, 1))
    for g in (-1, 1): A.face([(0.3 - 0.008 * g, 0.12, h + 0.014), (0.3 + 0.008 * g, 0.11, h + 0.014), (0.3 + 0.03 * g, 0.28, h + 0.012)], 'c-acier', (0, 0, 1)); A.tour(0.3 - 0.026 * g, 0.07, h, [(0.026, 0), (0.026, 0.012), (0.014, 0.014)], 'c-noir', 8)
    A.tour(0.55, 0.16, h, [(0.032, 0), (0.032, 0.018), (0.01, 0.018)], 'c-jaune', 10); tube(A, [(0.55, 0.19, h + 0.006), (0.62, 0.24, h + 0.006), (0.7, 0.2, h + 0.006), (0.72, 0.1, h + 0.006)], 0.006, 'c-jaune', 3); [A.bloc(x, x + 0.045, y, y + 0.02, h, h + 0.012, m, 'fgdh') for x, y, m in ((0.42, 0.24, 'c-corail'), (0.48, 0.27, 'c-ciel'))]; A.fuseau((0.55, -0.16, h), (0.55, -0.16, h + 0.075), 0.05, 'c-rubis', 8, 3, 1, 0.5); [A.fuseau((0.55 + x, -0.16 + y, h + 0.06), (0.55 + x * 1.6, -0.16 + y * 1.6, h + 0.1), 0.004, m, 3, 1, 1, 1) for x, y, m in ((-0.02, 0.02, 'c-jaune'), (0.02, 0.025, 'c-blanc'), (0.0, 0.035, 'c-ciel'))]
def machine(A):
    """La machine à coudre sur sa table de fonte à pédale, volant, l'ouvrage en cours."""
    h = 0.76; A.bloc(-0.45, 0.45, -0.22, 0.22, h - 0.035, h, 'chene', 'fgdhb', 0.6)
    for x in (-0.34, 0.34): tube(A, [(x, -0.2, 0), (x, -0.12, 0.2), (x, -0.16, 0.5), (x, -0.18, h - 0.03)], 0.014, 'c-fonte', 4); tube(A, [(x, 0.2, 0), (x, 0.12, 0.2), (x, 0.16, 0.5), (x, 0.18, h - 0.03)], 0.014, 'c-fonte', 4); tube(A, [(x, -0.12, 0.2), (x, 0.12, 0.2)], 0.01, 'c-fonte', 3); tube(A, [(x, -0.15, 0.55), (x, 0.13, 0.22)], 0.009, 'c-fonte', 3)
    A.bloc(-0.34, 0.34, -0.012, 0.012, 0.3, 0.33, 'c-fonte', 'fgdh'); A.bloc(-0.16, 0.16, -0.08, 0.14, 0.09, 0.11, 'c-fonte', 'fgdh')
    A.bloc(-0.22, 0.2, -0.08, 0.08, h, h + 0.035, 'c-fonte', 'fgdh'); A.pan(-0.2, 0.18, h + 0.012, h + 0.018, 0.081, 'or'); A.bloc(0.11, 0.19, -0.045, 0.045, h + 0.035, h + 0.25, 'c-fonte', 'fgdh'); A.bloc(-0.2, 0.12, -0.036, 0.036, h + 0.2, h + 0.275, 'c-fonte', 'fgdhb'); A.bloc(-0.215, -0.15, -0.042, 0.042, h + 0.13, h + 0.28, 'c-fonte', 'fgdhb'); A.tour(-0.182, 0, h + 0.05, [(0.008, 0), (0.008, 0.09)], 'c-acier', 4); A.pan(-0.12, 0.09, h + 0.232, h + 0.24, 0.037, 'or')
    A.fuseau((0.19, 0, h + 0.2), (0.235, 0, h + 0.2), 0.07, 'c-acier', 10, 1, 1, 0.95); A.tour(0.05, 0, h + 0.275, [(0.022, 0), (0.022, 0.008), (0.016, 0.01), (0.016, 0.055), (0.022, 0.058), (0, 0.06)], 'c-corail', 7)
    A.face([(-0.4, 0.14, h + 0.003), (-0.12, 0.16, h + 0.04), (-0.12, -0.1, h + 0.04), (-0.38, -0.16, h + 0.003)], 'c-poudre', (0, 0, 1)); A.face([(-0.42, 0.225, h + 0.003), (-0.13, 0.225, h + 0.003), (-0.12, 0.16, h + 0.04), (-0.4, 0.14, h + 0.003)], 'c-poudre', (0, 0.4, 1)); A.face([(-0.42, 0.226, h + 0.003), (-0.13, 0.226, h + 0.003), (-0.16, 0.25, h - 0.24), (-0.44, 0.24, h - 0.18)], 'c-poudre', (0, 1, 0.1))
def bobines(A):
    """Le râtelier aux bobines, au mur : trente cônes de fil sur leurs chevilles."""
    R = random.Random(8); A.bloc(-0.45, 0.45, 0, 0.018, -0.34, 0.34, 'chene', 'fgdhb', 0.6); m = ('c-rubis', 'c-corail', 'c-ocre', 'c-jaune', 'c-sauge', 'c-emeraude', 'c-ciel', 'c-saphir', 'c-lilas', 'c-poudre', 'c-ivoire', 'c-noir')
    for j in range(4):
        z = -0.3 + 0.165 * j; A.bloc(-0.43, 0.43, 0.018, 0.075, z - 0.012, z, 'chene', 'fh')
        for k in range(8): x = -0.38 + 0.108 * k; A.tour(x, 0.045, z, [(0.034, 0), (0.028, 0.006), (0.016, 0.1), (0, 0.105)], m[(j * 3 + k + R.randrange(2)) % 12], 5, None, True)
def croquis(nom):
    """Une planche de croquis encadrée, pour un mur."""
    def f(A): w, h = 0.26, 0.343; A.pan(-w, w, -h, h, 0.012, (nom, (0, 0, 1, 1))); [A.bloc(-w - 0.018, w + 0.018, 0, 0.024, z, z + 0.018, 'or', 'fhb') for z in (-h - 0.018, h)]; [A.bloc(x, x + 0.018, 0, 0.024, -h, h, 'or', 'fgd') for x in (-w - 0.018, w)]
    return f
def chevalet(nom):
    """La même planche sur un chevalet de vitrine."""
    def f(A):
        q = lambda x, z, e=0.0: (x, 0.1 - 0.12 * z / 1.3 + e, z); [tube(A, [q(x, 0), q(x * 0.35, 1.36)], 0.013, 'chene', 4) for x in (-0.27, 0.27)]; tube(A, [(0, -0.28, 0), (0, -0.03, 1.3)], 0.012, 'chene', 4); A.bloc(-0.31, 0.31, 0.05, 0.095, 0.5, 0.525, 'chene', 'fgdhb'); A.face([q(-0.27, 0.53, 0.03), q(0.27, 0.53, 0.03), q(0.27, 1.24, 0.03), q(-0.27, 1.24, 0.03)], (nom, (0, 0, 1, 1)), (0, 1, 0.1)); A.face([q(-0.27, 0.53, 0.016), q(0.27, 0.53, 0.016), q(0.27, 1.24, 0.016), q(-0.27, 1.24, 0.016)], 'c-papier', (0, -1, 0)); A.face([q(-0.27, 1.24, 0.016), q(0.27, 1.24, 0.016), q(0.27, 1.24, 0.03), q(-0.27, 1.24, 0.03)], 'c-papier', (0, 0, 1))
    return f
def chapeau(m, ruban, r=0.17):
    """Un chapeau sur sa tige dorée, 30 cm."""
    def f(A): A.tour(0, 0, 0, [(0.075, 0), (0.075, 0.01), (0.008, 0.018), (0.008, 0.26)], 'or', 8); A.tour(0, 0, 0.23, [(0.078, -0.004), (r, 0.0), (r, 0.006), (0.084, 0.016), (0.078, 0.085), (0.062, 0.108), (0, 0.112)], m, 14, None); A.tour(0, 0, 0.246, [(0.0855, 0), (0.083, 0.024)], ruban, 14, None, True); A.fuseau((0.06, 0.06, 0.262), (0.1, 0.07, 0.31), 0.022, ruban, 5, 2, 0.5, 0.3)
    return f
def escarpins(m):
    """Une paire d'escarpins, en biais : semelle cambrée, talon fin, empeigne ouverte."""
    def f(A):
        for g, a in ((-1, -0.25), (1, 0.2)):
            c, s = math.cos(a), math.sin(a); q = lambda x, y, z: (g * 0.055 + x * c - y * s, x * s + y * c, z); P = [(-0.105, 0.02, 0.07, 0.045), (-0.07, 0.03, 0.068, 0.05), (0.0, 0.028, 0.035, 0.03), (0.05, 0.038, 0.008, 0.032), (0.09, 0.03, 0.004, 0.02), (0.118, 0.008, 0.004, 0.01)]      # (y, demi-largeur, semelle, hauteur)
            for k, ((y0, w0, z0, h0), (y1, w1, z1, h1)) in enumerate(zip(P, P[1:])):
                for t in (-1, 1): A.face([q(t * w0, y0, z0), q(t * w1, y1, z1), q(t * w1 * 0.75, y1, z1 + h1), q(t * w0 * 0.85, y0, z0 + h0)], m, (t * c, t * s, 0.3))
                if k > 2: A.face([q(-w0 * 0.75, y0, z0 + h0), q(w0 * 0.75, y0, z0 + h0), q(w1 * 0.75, y1, z1 + h1), q(-w1 * 0.75, y1, z1 + h1)], m, (0, 0.2, 1))
                else: A.face([q(-w0 * 0.9, y0, z0 + 0.006), q(w0 * 0.9, y0, z0 + 0.006), q(w1 * 0.9, y1, z1 + 0.006), q(-w1 * 0.9, y1, z1 + 0.006)], 'c-champagne', (0, 0, 1))
            A.face([q(-0.02, -0.105, 0.07), q(0.02, -0.105, 0.07), q(0.017, -0.106, 0.112), q(-0.017, -0.106, 0.112)], m, (s, -c, 0)); A.fuseau(q(0, -0.09, 0.07), q(0, -0.094, 0.0), 0.011, m, 4, 1, 1, 0.5)
    return f
def bouquet(A):
    """Le bouquet rond : pivoines pâles, feuillage, ruban ; dans un vase de verre dépoli."""
    A.tour(0, 0, 0, [(0.045, 0), (0.055, 0.02), (0.05, 0.12), (0.062, 0.17)], 'c-glace', 10); R = random.Random(3)
    for k in range(13): t = 2.4 * k; r = 0.028 * math.sqrt(k); x, y, z = r * math.cos(t), r * math.sin(t), 0.255 - 0.9 * r * r / 0.05 * 0.3; A.fuseau((x * 0.9, y * 0.9, z - 0.05), (x * 1.15, y * 1.15, z + 0.012), 0.034, ('c-tulle', 'c-pivoine', 'c-ivoire', 'c-pivoine')[k % 4], 5, 2, 1, 0.55)
    [A.face([(0.05 * math.cos(t), 0.05 * math.sin(t), 0.17), (0.13 * math.cos(t - 0.25), 0.13 * math.sin(t - 0.25), 0.19 + e), (0.155 * math.cos(t), 0.155 * math.sin(t), 0.16 + e), (0.13 * math.cos(t + 0.25), 0.13 * math.sin(t + 0.25), 0.18 + e)], 'c-feuille', (0.3 * math.cos(t), 0.3 * math.sin(t) + 0.3, 1)) for t, e in ((0.2, 0.02), (1.0, 0.0), (1.8, 0.03), (2.7, 0.01), (3.6, 0.02), (4.9, 0.0))]
def coupons(A):
    """Une pile de coupons pliés, de travers, un galon d'épingles dessus."""
    z = 0
    for k, (m, h) in enumerate((('c-emeraude', 0.045), ('c-poudre', 0.035), ('boucle', 0.05), ('c-ocre', 0.035), ('c-saphir', 0.04))): e = 0.012 * (k % 2) - 0.006 * (k % 3); A.bloc(-0.17 + e, 0.17 + e * 0.5, -0.12, 0.13 - e, z, z + h - 0.003, m, 'fgdh'); [A.pan(-0.168 + e, 0.168 + e * 0.5, z + h * a, z + h * a + 0.002, 0.131 - e, 'c-ombre') for a in (0.45,)]; z += h
def boites(A):
    """Trois boîtes de la maison, sans nom : nacre et ruban noué."""
    for x, y, l, h, z, m, r in ((-0.03, 0, 0.44, 0.12, 0, 'c-nacre', 'c-rubis'), (0.02, 0.01, 0.34, 0.1, 0.12, 'c-perle', 'c-noir'), (-0.01, 0.0, 0.22, 0.09, 0.22, 'c-nacre', 'c-rubis')): p = l * 0.36; A.bloc(x - l / 2, x + l / 2, y - p, y + p, z, z + h, m, 'fgdh'); A.bloc(x - l / 2 - 0.004, x + l / 2 + 0.004, y - p - 0.004, y + p + 0.004, z + h * 0.68, z + h, m, 'fgdh'); A.bloc(x - 0.012, x + 0.012, y - p - 0.005, y + p + 0.006, z, z + h + 0.002, r, 'fh')
    [A.fuseau((-0.01, 0, 0.318), (-0.01 + g * 0.06, 0.02, 0.335), 0.02, 'c-rubis', 5, 2, 0.5, 0.5) for g in (-1, 1)]
def housses(A):
    """Le portant doré : six pièces de la saison, chacune sa longueur, deux sous leur housse blanche."""
    for x in (-0.55, 0.55): tube(A, [(x, 0, 0.06), (x, 0, 1.62)], 0.014, 'or', 5); tube(A, [(x, -0.22, 0.03), (x, 0.22, 0.03)], 0.014, 'or', 4)
    tube(A, [(-0.55, 0, 1.62), (0.55, 0, 1.62)], 0.014, 'or', 5)
    for k, (m, w, b, l) in enumerate((('c-nuit', 0.15, 0.34, 0.45), ('c-tulle', 0.16, 0.2, 0.2), ('c-champagne', 0.14, 0.3, 0.3), ('c-rubis', 0.15, 0.36, 0.62), ('boucle', 0.16, 0.24, 0.8), ('c-tulle', 0.16, 0.2, 0.24), ('c-lilas', 0.14, 0.32, 0.36))):
        x = -0.44 + 0.145 * k; i = len(A.F); drape(A, [(1.53, 0.012, 0.03, 0), (1.49, 0.035, 0.15, 0), (1.3, 0.042, 0.17, 0.02), (1.1, 0.04, 0.15, 0.04), (l, 0.052, b * 0.62, 0.12)], m, 8, 4, 0.0, 0.2, k); tube(A, [(0, 0, 1.53), (0, 0, 1.6), (0, 0.02, 1.64)], 0.004, 'or', 3); decale(A, i, (x, 0, 0))
def caisse(A):
    """Le registre ouvert, la lampe de bureau, l'écran de caisse noir."""
    A.bloc(-0.3, -0.06, -0.08, 0.12, 0, 0.012, 'c-rubis', 'fgdh'); [A.face([(a, 0.11, 0.014), (b, 0.11, 0.014 + (0.012 if b == -0.18 else 0)), (b, -0.07, 0.014 + (0.012 if b == -0.18 else 0)), (a, -0.07, 0.014)], 'c-papier', (0, 0, 1)) for a, b in ((-0.29, -0.18), (-0.07, -0.18))]; A.tour(0.02, -0.04, 0, [(0.05, 0), (0.05, 0.012), (0.01, 0.02), (0.01, 0.24)], 'or', 8); A.tour(0.02, -0.04, 0.2, [(0.1, 0), (0.06, 0.12), (0, 0.122)], 'c-nacre', 12, k=1.5); A.tour(0.24, 0, 0, [(0.05, 0), (0.05, 0.01), (0.012, 0.015), (0.012, 0.1)], 'c-noir', 8); A.face([(0.13, 0.04, 0.08), (0.35, 0.04, 0.08), (0.35, -0.02, 0.25), (0.13, -0.02, 0.25)], 'c-noir', (0, 1, 0.3)); A.face([(0.13, 0.035, 0.08), (0.35, 0.035, 0.08), (0.35, -0.025, 0.25), (0.13, -0.025, 0.25)], 'c-noir', (0, -1, -0.3))
def socle(h, m='marbre', r=0.17):
    """La colonne cannelée d'exposition : base, fût, plateau."""
    def f(A): A.tour(0, 0, 0, [(r, 0), (r, 0.04), (r * 0.84, 0.055), (r * 0.8, h - 0.055), (r, h - 0.035), (r, h)], m, 14, None, True); A.tour(0, 0, h - 0.0005, [(r, 0), (0, 0.0)], m, 14); A.tour(0, 0, 0.042, [(r * 0.95, 0), (r * 0.95, 0.01)], 'or', 14, None, True)
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def lustre(A):
    """Le lustre : couronne d'or, huit bougies, une corbeille de pampilles."""
    A.tour(0, 0, 0.62, [(0.004, 0), (0.004, HAUT - 2.15 - 0.62)], 'or', 3); A.tour(0, 0, 0.3, [(0.02, 0), (0.04, 0.06), (0.016, 0.12), (0.03, 0.2), (0.008, 0.32)], 'or', 8); n = 8; r = 0.3
    for k in range(n):
        t = 2 * math.pi * (k + 0.5) / n; c, s = math.cos(t), math.sin(t); q = 2 * math.pi * (k + 1.5) / n; tube(A, [(0.02 * c, 0.02 * s, 0.34), (r * 0.6 * c, r * 0.6 * s, 0.24), (r * c, r * s, 0.32)], 0.007, 'or', 3); A.tour(r * c, r * s, 0.32, [(0.03, 0), (0.012, 0.012), (0.011, 0.08)], 'c-ivoire', 5); A.fuseau((r * c, r * s, 0.4), (r * c, r * s, 0.455), 0.013, 'lumiere', 5, 2, 1, 0.3)
        p = lambda a, r_, z: (r_ * math.cos(a), r_ * math.sin(a), z); A.face([p(t, 0.2, 0.26), p(q, 0.2, 0.26), p(q, 0.1, 0.1), p(t, 0.1, 0.1)], 'c-glace', (c, s, -0.4), k=1.4 if k % 2 else 1.1); A.face([p(t, 0.1, 0.1), p(q, 0.1, 0.1), (0, 0, 0.02)], 'c-glace', (c, s, -1), k=1.2)
def abat_jour(m):
    """Le grand abat-jour plissé."""
    def f(A):
        n = 20; [A.face([(r0 * math.cos(a), r0 * math.sin(a), 0.0), (r1 * math.cos(b), r1 * math.sin(b), 0.0), (r1 * 0.62 * math.cos(b), r1 * 0.62 * math.sin(b), 0.24), (r0 * 0.62 * math.cos(a), r0 * 0.62 * math.sin(a), 0.24)], m, (math.cos(a), math.sin(a), 0.3), k=1.35 if k % 2 else 1.1) for k in range(n) for a, b in ((2 * math.pi * k / n, 2 * math.pi * (k + 1) / n),) for r0, r1 in ((0.24, 0.225) if k % 2 else (0.225, 0.24),)]
        A.tour(0, 0, 0.02, [(0.2, 0), (0, 0.0)], 'lumiere', 12, k=1.7); A.tour(0, 0, 0.24, [(0.15, 0), (0.02, 0.02), (0.004, 0.05), (0.004, HAUT - 2.15 - 0.24)], 'or', 6)
    return f
def rampe(A):
    """La rampe d'atelier : une barre blanche et ses deux tubes, pendue par deux fils."""
    A.bloc(-0.55, 0.55, -0.06, 0.06, 0.05, 0.1, 'c-blanc', 'fagdh'); A.bloc(-0.52, 0.52, -0.04, 0.04, 0.03, 0.05, 'lumiere', 'fgdab'); [A.tour(x, 0, 0.1, [(0.003, 0), (0.003, HAUT - 2.25)], 'c-noir', 3) for x in (-0.45, 0.45)]


PIECES = {
    'robe-soir': robe_soir, 'robe-bal': robe_bal('c-saphir', 'c-saphir', 'or'), 'robe-poudre': robe_bal('c-poudre', 'c-poudre', 'c-rubis', 9), 'tailleur': tailleur, 'cape': cape, 'toile': toile, 'buste': buste, 'mariee-tulle': robe_mariee(), 'mariee-dentelle': robe_mariee(True), 'voile': voile,
    'chaise-doree': chaise, 'meridienne': meridienne, 'podium': podium, 'paravent-soie': paravent('c-champagne'), 'paravent-lilas': paravent('c-lilas'), 'miroir': miroir, 'rouleaux': rouleaux, 'table-coupe': table_coupe, 'machine': machine, 'bobines': bobines, 'housses': housses,
    **{'croquis-' + n: croquis(n) for n in AFFICHES}, **{'chevalet-' + n: chevalet(n) for n in AFFICHES}, 'chapeau-nuit': chapeau('c-nuit', 'or', 0.19), 'chapeau-rubis': chapeau('c-rubis', 'c-noir', 0.15), 'chapeau-ivoire': chapeau('c-ivoire', 'c-saphir', 0.2), 'escarpins-rubis': escarpins('c-rubis'), 'escarpins-ivoire': escarpins('c-ivoire'), 'bouquet': bouquet,
    'coupons': coupons, 'boites': boites, 'caisse': caisse, 'socle-haut': socle(0.92), 'socle-bas': socle(0.5, r=0.2), 'lustre': lustre, 'abat-jour': abat_jour('c-nacre'), 'rampe': rampe}
SIEGES = {'chaise-doree': (0, 1), 'meridienne': None}                                                   # la sonde : de quel côté on s'y assoit, à 0°
MURALES = ('bobines', *('croquis-' + n for n in AFFICHES))                          # la sonde : le dos au mur
S1, S2 = SOL + 0.932, SOL + 0.512                                                   # le dessus des colonnes, et le jeu qu'il faut
# la boutique modèle, 9,6 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [*((n, 0.62 + 1.14 * k, -0.62, SOL) for k, n in enumerate(('robe-soir', 'robe-bal', 'tailleur', 'robe-poudre', 'cape', 'mariee-tulle', 'mariee-dentelle', 'voile'))), ('toile', 0.5, -1.7, SOL), ('buste', 1.05, -1.75, SOL), ('table-coupe', 2.2, -1.75, SOL), ('machine', 3.6, -1.75, SOL), ('chaise-doree', 4.5, -1.7, SOL), ('meridienne', 5.7, -1.75, SOL), ('podium', 7.2, -1.75, SOL),
          ('socle-haut', 8.2, -1.6, SOL), ('chapeau-nuit', 8.2, -1.6, S1), ('socle-haut', 8.65, -1.6, SOL), ('chapeau-rubis', 8.65, -1.6, S1), ('socle-haut', 9.15, -1.6, SOL), ('chapeau-ivoire', 9.15, -1.6, S1), ('socle-bas', 8.4, -2.1, SOL), ('escarpins-rubis', 8.4, -2.1, S2), ('socle-bas', 8.9, -2.1, SOL), ('escarpins-ivoire', 8.9, -2.1, S2), ('coupons', 1.9, -1.88, TABLE + 0.013),
          ('paravent-soie', 0.95, -2.65, SOL), ('paravent-lilas', 2.5, -2.65, SOL), ('miroir', 4.1, -2.7, SOL), ('rouleaux', 5.55, -2.6, SOL), ('housses', 6.85, -2.6, SOL), ('chevalet-bal', 7.85, -2.6, SOL), ('chevalet-veste', 8.55, -2.65, SOL), ('chevalet-cape', 9.22, -2.65, SOL), ('bouquet', 7.2, -1.75, SOL + 0.172), ('boites', 9.3, -0.45, SOL), ('caisse', 9.12, -1.12, SOL),
          ('bobines', 5.4, FOND, 2.1), ('croquis-bal', 6.4, FOND, 2.3), ('croquis-veste', 7.1, FOND, 2.3), ('croquis-cape', 3.2, FOND, 2.4), ('lustre', 1.4, -1.3, 2.15), ('abat-jour', 4.4, -1.3, 2.15), ('rampe', 7.2, -1.3, 2.15)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='maison', comptoirs=(), depart=0.0, ton=None, bas=None, spots=True, prof=PROF, haut=HAUT):
    """La salle à ses vraies cotes, dans l'un des trois `STYLES`. `comptoirs` [(s0, s1)] : la caisse, face à la rue, façade à 1,55 m de la vitre, dessus à `CAISSE` ; `depart` (m) : où commence le mur peint, lu en aller et
    retour ; `ton`, `bas` : la couleur des murs de côté et de leur soubassement ; `spots` : les réglettes du plafond."""
    coquille(A, STYLES[style], MUR, HAUTEUR, depart, ton, bas, spots, prof, haut, plinthe=0.92 if style == 'atelier' else 0.12, pas=0.98 if style == 'mariee' else 0.78, joint='moquette' if style == 'mariee' else 'c-ombre')
    s0, s1 = 0.06, A.L - 0.06
    with A.dedans():
        A.part = 'piece'
        if style != 'atelier':                                                      # les boiseries des murs de côté : une corniche, deux cadres
            A.bloc(s0, s1, -prof, -prof + 0.05, haut - 0.09, haut, 'c-blanc', 'fb'); m = 'or' if style == 'maison' else 'c-blanc'
            for x, g in ((s0, 1), (s1, -1)):
                for d0, d1 in ((-2.75, -1.75), (-1.6, -0.5)):
                    for z0, z1 in ((SOL + 0.24, SOL + 0.78), (SOL + 0.9, SOL + 2.5)):
                        y = x + g * 0.014; [A.face([(y, a, c), (y, b, c), (y, b, e), (y, a, e)], m, (g, 0, 0)) for a, b, c, e in ((d0, d1, z0, z0 + 0.016), (d0, d1, z1 - 0.016, z1), (d0, d0 + 0.016, z0, z1), (d1 - 0.016, d1, z0, z1))]
        for a, b in comptoirs: comptoir(A, a, b, style)
def comptoir(A, a, b, style):
    """La caisse : un bureau de boiserie à filets d'or (maison, mariée), un établi à tiroirs de mercier (atelier)."""
    A.part = 'comptoir'; d, f, z = -1.55, -2.0, C; n = max(2, round((b - a) / 0.42)); w = (b - a) / n
    if style == 'atelier':
        A.bloc(a, b, f, d - 0.01, SOL + 0.06, z - 0.035, 'c-ombre', 'fgda', 1.0); A.pan(a + 0.03, b - 0.03, SOL, SOL + 0.06, d - 0.05, 'c-ombre'); A.bloc(a - 0.02, b + 0.02, f - 0.02, d + 0.02, z - 0.035, z, 'chene', 'fgdhab', 0.8); h = (z - 0.035 - SOL - 0.06) / 4
        for k in range(n):
            for j in range(4): A.pan(a + w * k + 0.01, a + w * (k + 1) - 0.01, SOL + 0.07 + h * j, SOL + 0.05 + h * (j + 1), d, 'chene' if (k + j) % 3 else 'c-bleu-gris'); A.bloc(a + w * (k + 0.5) - 0.03, a + w * (k + 0.5) + 0.03, d, d + 0.014, SOL + 0.055 + h * (j + 0.5), SOL + 0.07 + h * (j + 0.5), 'or', 'fhb')
    else:
        m = 'c-perle' if style == 'maison' else 'c-blanc'; A.bloc(a, b, f, d, SOL, z - 0.03, m, 'fgda', 0.9); A.bloc(a - 0.02, b + 0.02, f - 0.02, d + 0.02, z - 0.03, z, 'marbre', 'fgdhab', 0.8); A.bloc(a - 0.008, b + 0.008, f, d + 0.012, SOL, SOL + 0.08, m, 'fgdh')
        for k in range(n): x0, x1, z0, z1 = a + w * k + 0.05, a + w * (k + 1) - 0.05, SOL + 0.17, z - 0.12; [A.pan(p, q, r, s, d + 0.004, 'or') for p, q, r, s in ((x0, x1, z0, z0 + 0.012), (x0, x1, z1 - 0.012, z1), (x0, x0 + 0.012, z0, z1), (x1 - 0.012, x1, z0, z1))]
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(style='maison')


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 4.0), (5.6, 9.4)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'c-noyer', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'c-noyer', 'fab')
        for a, b in ((0.0, 0.2), (4.0, 4.2), (5.4, 5.6), (9.4, 9.6)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'c-noyer', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'c-noyer', 'fbh')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # la maison, porte à droite : deux pièces du soir, le chapeau sur sa colonne, la méridienne
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='maison', depart=0.4), pieces=[
        ('robe-soir', 0.75, -0.6, SOL, 10), ('socle-haut', 1.5, -0.45, SOL), ('chapeau-nuit', 1.5, -0.45, S1), ('tailleur', 2.5, -0.62, SOL, -10), ('meridienne', 1.5, -2.1, SOL), ('lustre', 1.9, -1.6, 2.15), ('croquis-bal', 0.08, -1.1, 1.85, 90)]),
    # l'atelier de retouches : toile, machine, table de coupe, râtelier
    'large': dict(largeur=9.6, porte=(5.0, 6.2), salle=dict(style='atelier', comptoirs=((6.6, 7.9),), depart=0.0), pieces=[
        ('toile', 0.75, -0.6, SOL, 12), ('machine', 1.95, -0.55, SOL), ('table-coupe', 2.6, -1.95, SOL), ('coupons', 2.85, -2.1, TABLE + 0.013), ('chevalet-veste', 3.25, -0.5, SOL, -8), ('robe-poudre', 4.3, -0.65, SOL), ('rouleaux', 4.25, -2.5, SOL), ('caisse', 7.2, -1.76, C + 0.012), ('buste', 7.0, -0.55, SOL, -10), ('housses', 8.6, -0.6, SOL), ('rampe', 2.6, -1.7, 2.15), ('rampe', 7.2, -1.7, 2.15), ('bobines', 9.52, -1.6, 1.85, -90)])}
