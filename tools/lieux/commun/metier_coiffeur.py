"""T1062 (docs/lieux/devantures-hd.md, « Le coiffeur ») : le dedans des salons de coiffure et des barbiers, sans nom ni portrait.

Même contrat que `metier_boulangerie.py` : un atlas (matières, mur du fond, images), des pièces à taille réelle dans leur repère (`PIECES`), une salle dessinée à
l'adresse (`salle`), une boutique modèle où la lumière des pièces est cuite (`modele`). Deux styles sortent du même atlas : 'salon' (grès clair, carreaux
vert d'eau, chêne) et 'barbier' (damier, carreaux blancs biseautés, acajou, laiton). Un poste de coiffage (`poste`) se pose d'un bloc, le fauteuil devant sa glace."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import image
from metier_restaurant import tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'coiffeur', 9.6, 3.0, 2.95, 0.62, (1.05, 1.0, 0.92)          # la boutique modèle
LAMPES = [(s, -0.8, 2.6, 1.0) for s in (1.1, 3.4, 5.8, 8.4)] + [(s, -1.7, 2.6, 1.05) for s in (1.4, 3.8, 6.2, 8.2)] + [(s, -2.5, 2.6, 0.9) for s in (0.9, 3.2, 5.6, 8.6)]
MUR = 8.28                                                                          # largeur peinte du mur du fond (m)
# `mur` : le mur garni ; `calme` : les carreaux unis, derrière les glaces
STYLES = {'salon': dict(mur=(0.0, 3.1), calme=(3.1, 4.5), ton='c-craie', bas='c-sauge', sol='gres', bois='chene'), 'barbier': dict(mur=(4.5, 6.9), calme=(6.9, 8.28), ton='c-ivoire', bas='acajou', sol='damier', bois='acajou')}
TABLETTE, CAISSE, HAUTEUR = 0.78, 1.04, HAUT - SOL                                  # la tablette d'un poste, le dessus de l'accueil, depuis le sol de la salle
T, C = SOL + TABLETTE, SOL + CAISSE
FOND = -PROF + 0.02                                                                 # `d` d'une pièce de mur
CALE = 3 * random.Random(5).random()                                                # ce dont `devanture_pres.solide` décale la première matière du maillage : le damier s'y cale
DALLE = 48                                                                          # en texels : un carreau du damier (37,5 cm)

MATIERES = {
    'chene': ((212, 172, 122), 'bois', 0.18, 0.6, 0.0, 4), 'acajou': ((112, 54, 36), 'bois', 0.3, 0.5, 0.0, 5), 'gres': ((206, 200, 186), 'pierre', 0.1, 0.6, 0.0, 6), 'damier': ((226, 222, 210), 'pierre', 0.08, 0.5, 0.0, 7),
    'eponge': ((236, 230, 216), 'toile', 0.14, 0.95, 0.0, 8), 'cuir': ((120, 58, 38), 'croute', 0.12, 0.5, 0.0, 9), 'acier': ((190, 194, 198), 'brosse', 0.08, 0.5, 0.5, 3), 'laiton': ((204, 158, 88), 'brosse', 0.12, 0.5, 0.55, 10)}
COULEURS = {
    'lumiere': (255, 250, 240), 'c-noir': (34, 34, 38), 'c-blanc': (246, 245, 240), 'c-craie': (238, 232, 222), 'c-ivoire': (228, 216, 192), 'c-gris': (150, 154, 158), 'c-sauge': (126, 152, 138), 'c-eau': (172, 204, 192),
    'c-poudre': (222, 172, 158), 'c-corail': (214, 104, 82), 'c-miel': (230, 176, 84), 'c-bleu': (52, 92, 150), 'c-ambre': (170, 96, 36, 0.35), 'c-foret': (40, 74, 62), 'c-lotion': (92, 160, 196, 0.35), 'c-fumee': (92, 98, 108, 0.35),
    'c-chatain': (92, 54, 34), 'c-blond': (206, 158, 92), 'c-roux': (166, 78, 40), 'c-buste': (226, 208, 188), 'c-feuille': (72, 112, 64), 'c-feuille2': (118, 152, 88), 'c-terre': (190, 112, 78), 'c-vin': (70, 48, 34), 'c-chocolat': (84, 58, 42)}
ATLAS = dict(taille=(704, 576), y0=256, libres=((512, 256, 608, 576), (608, 256, 704, 576)))


# ---------------------------------------------------------------- le mur du fond
def _flacon(p, R, x, y, l, h, e, c, bouchon):
    """Un flacon peint : corps, épaule, étiquette claire, bouchon ou pompe."""
    g = R.random(); q = 0.78 if g < 0.7 else 0.62; p.boite(x, x + l, y, y + h * q, e, c); p.boite(x + l * 0.18, x + l * 0.82, y + h * q, y + h * (q + 0.05), e - 0.006, c); p.boite(x + l * 0.27, x + l * 0.73, y + h * (q + 0.05), y + h, e - 0.002, bouchon)
    if g > 0.7: p.boite(x + l * 0.2, x + l * 0.95, y + h * 0.95, y + h, e, bouchon)
    p.boite(x + l * 0.1, x + l * 0.9, y + h * q * 0.24, y + h * q * 0.7, e + 0.003, teinte(R, (240, 236, 222), 0.05)); p.boite(x + l * 0.25, x + l * 0.75, y + h * q * 0.5, y + h * q * 0.56, e + 0.004, teinte(R, c, 0.2))
def _gamme(p, R, x0, x1, y, h, tons, e=0.07):
    """Un rayon de produits : la même gamme par trois à cinq flacons, puis une autre ; des trous, des pots."""
    x = x0 + R.uniform(0.02, 0.05)
    while x < x1 - 0.07:
        c = R.choice(tons); l, q = R.uniform(0.045, 0.07), h * R.uniform(0.5, 0.84); b = R.choice(((40, 40, 44), (238, 236, 228), (200, 154, 88)))
        if R.random() < 0.2: [p.boite(x + 0.085 * i, x + 0.085 * i + 0.078, y, y + 0.045, e, c) or p.boite(x + 0.085 * i - 0.002, x + 0.085 * i + 0.08, y + 0.045, y + 0.065, e + 0.003, b) for i in range(2) if x + 0.085 * i + 0.08 < x1]; x += 0.19
        else:
            for _ in range(R.randint(3, 5)):
                if x + l < x1 - 0.01: _flacon(p, R, x, y, l, q * R.uniform(0.99, 1.01), e, teinte(R, c, 0.05), b)
                x += l + R.uniform(0.006, 0.016)
        x += R.uniform(0.02, 0.09)
def _serviettes(p, R, x0, x1, y, h, tons, r=0.045):
    """Des serviettes roulées, empilées en quinconce, vues par le bout."""
    for j in range(int(h / (r * 1.75))):
        x = x0 + r + (j % 2) * r
        while x < x1 - r * 0.8:
            c = teinte(R, tons[(j // 2) % len(tons)], 0.04); p.boule(x, y + r + j * r * 1.72, r * 0.98, r * 0.95, 0.03, c); [p.boule(x + 0.004, y + r + j * r * 1.72, r * k, r * k * 0.95, 0.045 + 0.02 * (1 - k), tuple(v * f for v in c)) for k, f in ((0.62, 0.72), (0.54, 1.0), (0.24, 0.66))]; x += r * 2.02
def _carreaux(p, R, x0, x1, y0, y1, l, h, c, joint, f=0.05, biseau=0.0, decale=False):
    p.boite(x0, x1, y0, y1, 0.0, joint); j = 0; y = y0
    while y < y1 - 1e-6:
        x = x0 - (l / 2 if decale and j % 2 else 0)
        while x < x1 - 1e-6:
            a, b = max(x0, x) + 0.004, min(x1, x + l) - 0.004; v = teinte(R, c, f)
            if b > a + 0.01: p.boite(a, b, y + 0.004, min(y1, y + h) - 0.004, 0.006, v); biseau and p.boite(a + biseau, b - biseau, y + biseau + 0.002, y + h - biseau, 0.012, v)
            x += l
        y += h; j += 1


def _mur(A):
    p = Peinture(MUR, HAUTEUR, (704, 256), (240, 234, 224)); R = random.Random(31); p.c *= (1 + 0.03 * bruit(p.h, p.w, (28, 40), 6))[..., None]
    # 1. le salon : une niche en arche garnie de flacons, le meuble à serviettes, la baie tirée d'un rideau
    p.boite(0, 4.5, 0, 0.1, 0.03, (196, 190, 176)); x0, x1 = 0.16, 1.36; m = (x0 + x1) / 2; r = (x1 - x0) / 2
    z, X, Y = p._zone(x0 - 0.06, x1 + 0.06, 0.62, 2.62); D = np.where(Y > 1.86, np.hypot(X - m, Y - 1.86), np.abs(X - m)); p._poser(z, (D < r + 0.05) & (Y > 0.64), np.full(X.shape, 0.09), (212, 172, 122)); q = (D < r) & (Y > 0.7); p.e[z] = np.where(q, 0.0, p.e[z]); p.c[z] = np.where(q[..., None], lin((222, 184, 168)) * (0.85 + 0.55 * np.exp(-((Y - 2.2) / 0.5) ** 2))[..., None], p.c[z])
    tons = ((166, 196, 184), (222, 164, 148), (240, 236, 226), (228, 180, 92), (92, 124, 110))
    for y, h, w in ((0.72, 0.36, 0.0), (1.12, 0.34, 0.0), (1.5, 0.34, 0.0), (1.88, 0.3, 0.02), (2.2, 0.22, 0.14)): (y > 0.8 and p.boite(x0 + w, x1 - w, y - 0.026, y, 0.085, (212, 172, 122))); _gamme(p, R, x0 + w + 0.02, x1 - w - 0.02, y, h, tons, 0.05)
    p.boite(1.52, 2.18, 0.1, 2.3, 0.1, (212, 172, 122)); [p.boite(1.555, 2.145, a, b, 0.0, (0, 0, 0)) for a, b in ((0.98, 1.38), (1.41, 1.81), (1.84, 2.26))]
    for a, b in ((0.98, 1.38), (1.41, 1.81), (1.84, 2.26)): z, X, Y = p._zone(1.555, 2.145, a, b); p.e[z] = 0; p.c[z] = lin((150, 116, 80))
    _serviettes(p, R, 1.56, 2.14, 0.98, 0.34, ((240, 236, 226), (240, 236, 226))); _serviettes(p, R, 1.56, 2.14, 1.41, 0.26, ((150, 178, 164), (226, 176, 162))); _serviettes(p, R, 1.56, 2.14, 1.84, 0.33, ((240, 236, 226), (206, 200, 186)))
    [p.boite(a, a + 0.285, b, b + 0.4, 0.115, (224, 186, 136)) for a in (1.55, 1.865) for b in (0.13, 0.55)]; [p.boule(a, b, 0.014, 0.014, 0.13, (60, 58, 56)) for a in (1.8, 1.9) for b in (0.33, 0.75)]
    p.boite(2.34, 2.98, 0.03, 2.28, 0.0, (0, 0, 0)); z, X, Y = p._zone(2.34, 2.98, 0.03, 2.28); p.e[z] = 0; u = np.abs(np.sin(X * 31 + 0.8 * np.sin(Y * 1.3))) ** 0.7; p.c[z] = lin((206, 150, 132)) * (0.42 + 0.66 * u * (0.8 + 0.25 * np.sin(X * 11)))[..., None]; p.boite(2.3, 3.02, 2.28, 2.34, 0.06, (212, 172, 122)); [p.boite(a, a + 0.05, 0.0, 2.3, 0.05, (212, 172, 122)) for a in (2.29, 2.98)]
    # derrière les glaces du salon : carreaux longs debout, vert d'eau, jusqu'à 2,2 m ; un filet de chêne
    _carreaux(p, R, 3.1, 4.5, 0.1, 2.2, 0.07, 0.21, (156, 190, 176), (214, 220, 210), 0.1); p.boite(3.1, 4.5, 2.2, 2.235, 0.04, (212, 172, 122))
    # 2. le barbier : le cabinet d'acajou, ses lotions sur des tablettes de verre, le bac à serviettes chaudes
    p.boite(4.5, 6.9, 0, 2.85, 0.01, (40, 74, 62)); p.boite(4.5, 6.9, 0, 0.14, 0.05, (78, 38, 26)); p.boite(4.5, 6.9, 0.14, 0.94, 0.03, (118, 58, 38)); p.boite(4.5, 6.9, 0.94, 1.0, 0.06, (140, 72, 48))
    for a in (4.56, 5.02, 5.96, 6.44): p.boite(a, a + 0.4, 0.22, 0.86, 0.045, (132, 66, 44)); p.boite(a + 0.03, a + 0.37, 0.25, 0.83, 0.02, (84, 40, 28)); p.boite(a + 0.06, a + 0.34, 0.28, 0.8, 0.042, (124, 62, 42))
    x0, x1 = 4.62, 5.86; p.boite(x0, x1, 1.0, 2.46, 0.1, (124, 60, 40)); p.boite(x0 - 0.05, x1 + 0.05, 2.46, 2.54, 0.15, (140, 72, 48)); p.boite(x0 + 0.05, x1 - 0.05, 1.05, 2.42, 0, (0, 0, 0)); z, X, Y = p._zone(x0 + 0.05, x1 - 0.05, 1.05, 2.42); p.e[z] = 0; p.c[z] = lin((206, 178, 130)) * (0.62 + 0.4 * np.exp(-((X - 5.24) / 0.4) ** 2))[..., None]
    tons = ((176, 96, 36), (70, 132, 170), (40, 82, 66), (226, 214, 186), (150, 44, 38))
    for y in (1.06, 1.4, 1.74, 2.08): p.boite(x0 + 0.05, x1 - 0.05, y - 0.014, y, 0.085, (190, 210, 206)); _gamme(p, R, x0 + 0.06, x1 - 0.06, y, 0.32, tons, 0.05)
    p.boite((x0 + x1) / 2 - 0.02, (x0 + x1) / 2 + 0.02, 1.0, 2.46, 0.12, (124, 60, 40))
    p.boite(6.02, 6.78, 1.18, 1.22, 0.12, (140, 72, 48)); _serviettes(p, R, 6.06, 6.74, 1.22, 0.24, ((240, 234, 218), (240, 234, 218), (150, 44, 38))); p.boite(6.02, 6.78, 1.66, 1.7, 0.12, (140, 72, 48)); [p.tour(6.12 + 0.135 * k, 1.7, [(0, 0.035), (0.06, 0.045), (0.11, 0.04), (0.13, 0.018), (0.2, 0.018), (0.22, 0.024)], 0.03, c) for k, c in enumerate(((236, 230, 214), (40, 82, 66), (176, 96, 36), (236, 230, 214), (70, 132, 170)))]
    p.boite(6.1, 6.7, 2.06, 2.44, 0.03, (190, 146, 80)); p.boite(6.125, 6.675, 2.085, 2.415, 0.012, (232, 222, 198)); d = [(6.28, 2.17), (6.52, 2.33)]; [p.boule(x, 2.17, 0.035, 0.035, 0.02, (60, 40, 32)) or p.boule(x, 2.17, 0.02, 0.02, 0.03, (232, 222, 198)) for x in (6.3, 6.5)]
    for g in (-1, 1): z, X, Y = p._zone(6.2, 6.6, 2.16, 2.4); t = (Y - 2.17) / 0.22; p._poser(z, (np.abs(X - (6.4 + g * (0.1 - 0.18 * t))) < 0.013 - 0.008 * t) & (t > 0.06), np.full(X.shape, 0.022), (60, 40, 32))      # une paire de ciseaux peinte
    # derrière les glaces du barbier : carreaux de métro biseautés, un rang vert, le haut vert sombre
    p.boite(6.9, 8.28, 2.06, 2.85, 0.01, (40, 74, 62)); p.boite(6.9, 8.28, 0, 0.14, 0.05, (78, 38, 26)); _carreaux(p, R, 6.9, 8.28, 0.14, 1.94, 0.23, 0.1125, (240, 238, 228), (190, 186, 174), 0.025, 0.012, True); _carreaux(p, R, 6.9, 8.28, 1.94, 2.06, 0.23, 0.12, (44, 92, 74), (190, 186, 174), 0.08, 0.012)
    def lampe(X, Y): return 0.78 + 0.46 * np.exp(-((Y - 1.8) / 0.85) ** 2) * (0.86 + 0.14 * np.cos((X - 0.76) * 2 * math.pi / 1.55)) + np.where(X > 4.5, 0.16, 0.0) + 0.2 * np.exp(-((X - 5.24) / 0.7) ** 2 - ((Y - 1.8) / 0.7) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images : la glace, la carte des soins, deux dessins, l'enseigne tournante, les étiquettes
def _glace(d, w, h):
    """Ce que renvoie une glace face à la rue : le plafond, la vitrine claire, la silhouette d'un fauteuil vide."""
    for k in range(40): t = k / 39; c = tuple(int(a + (b - a) * t) for a, b in zip((222, 228, 226), (140, 146, 146))); d.rectangle([0, h * k / 40, w, h * (k + 1) / 40 + 1], fill=c)
    d.polygon([(0, 0), (w, 0), (w * 0.86, h * 0.12), (w * 0.14, h * 0.12)], fill=(232, 230, 222)); d.rectangle([w * 0.4, h * 0.04, w * 0.6, h * 0.07], fill=(255, 252, 240)); d.rectangle([w * 0.14, h * 0.17, w * 0.86, h * 0.66], fill=(232, 238, 238)); d.rectangle([w * 0.14, h * 0.17, w * 0.86, h * 0.3], fill=(206, 222, 234))
    for x, l, y, c in ((0.16, 0.14, 0.26, (206, 200, 186)), (0.31, 0.2, 0.22, (222, 214, 198)), (0.55, 0.13, 0.27, (196, 192, 182)), (0.69, 0.17, 0.21, (214, 206, 190))): d.rectangle([w * x, h * y, w * (x + l), h * 0.62], fill=c); [d.rectangle([w * (x + l * a), h * (y + b), w * (x + l * (a + 0.2)), h * (y + b + 0.05)], fill=(150, 160, 170)) for a in (0.18, 0.6) for b in (0.05, 0.14, 0.23)]
    for x in (0.12, 0.48, 0.85): d.rectangle([w * x, h * 0.15, w * (x + 0.035), h * 0.68], fill=(112, 104, 96))
    d.rectangle([w * 0.12, h * 0.65, w * 0.88, h * 0.69], fill=(120, 110, 100)); d.polygon([(w * 0.14, h * 0.69), (w * 0.86, h * 0.69), (w, h), (0, h)], fill=(164, 158, 146))
    d.rounded_rectangle([w * 0.3, h * 0.6, w * 0.7, h * 0.9], radius=int(w * 0.09), fill=(70, 62, 60)); d.rounded_rectangle([w * 0.34, h * 0.63, w * 0.66, h * 0.86], radius=int(w * 0.07), fill=(92, 82, 78))
def _soins(d, w, h):
    d.rectangle([w * 0.05, h * 0.04, w * 0.95, h * 0.96], outline=(70, 96, 84), width=5); mot(d, w / 2, h * 0.2, h * 0.075, 'SOINS', (70, 96, 84), 0.17)
    for k, (a, b) in enumerate((('COUPE', '32'), ('BARBE', '18'), ('COULEUR', '45'), ('BROSSAGE', '26'), ('CHIGNON', '40'))): y = h * (0.36 + 0.125 * k); mot(d, w * 0.38, y, h * 0.045, a, (64, 60, 56), 0.16); mot(d, w * 0.84, y, h * 0.045, b, (190, 92, 72), 0.18); [d.ellipse([w * (0.63 + 0.03 * j), y - 5, w * (0.63 + 0.03 * j) + 4, y - 1], fill=(150, 146, 136)) for j in range(4)]
def _outils(d, w, h):
    """Un peigne et des ciseaux, à plat."""
    d.rectangle([0, 0, w, h], fill=(226, 176, 160)); d.ellipse([w * 0.1, h * 0.14, w * 0.9, h * 0.74], fill=(238, 208, 194)); n = (52, 50, 54); x0, x1, y0 = w * 0.2, w * 0.36, h * 0.12
    d.rounded_rectangle([x0, y0, x0 + w * 0.08, h * 0.88], radius=8, fill=n); [d.rectangle([x0 + w * 0.05, y0 + h * (0.02 + 0.021 * k), x1, y0 + h * (0.03 + 0.021 * k)], fill=n) for k in range(35)]
    m = (w * 0.66, h * 0.44); [d.polygon([(m[0] + g * w * 0.02, m[1] + h * 0.03), (m[0] - g * w * 0.03, m[1]), (m[0] - g * w * 0.1, h * 0.12)], fill=(120, 128, 132) if g > 0 else (150, 158, 160)) for g in (-1, 1)]
    for g in (-1, 1): d.line([(m[0], m[1]), (m[0] + g * w * 0.085, h * 0.62)], fill=n, width=int(w * 0.04)); d.ellipse([m[0] + g * w * 0.1 - w * 0.09, h * 0.6, m[0] + g * w * 0.1 + w * 0.09, h * 0.78], outline=n, width=int(w * 0.036))
    d.ellipse([m[0] - 7, m[1] - 7, m[0] + 7, m[1] + 7], fill=(214, 172, 96))
def _boucles(d, w, h):
    """Une chevelure en vagues, sans personne : des rubans qui ondulent."""
    d.rectangle([0, 0, w, h], fill=(236, 228, 212)); d.ellipse([w * 0.5, h * 0.08, w * 0.92, h * 0.4], fill=(230, 176, 92))
    for k, c in enumerate(((92, 54, 34), (122, 70, 40), (150, 88, 48), (108, 62, 38), (176, 108, 60), (134, 76, 44), (196, 134, 78), (150, 86, 48))):
        P = [(w * (0.02 + 0.085 * k + 0.09 * math.sin(3.2 * t + 0.5 * k) + 0.24 * t * t), h * (0.1 + 0.03 * k + t * (0.92 - 0.03 * k))) for t in (j / 24 for j in range(25))]; d.line(P, fill=c, width=int(w * 0.095), joint='curve'); d.line([(x - w * 0.02, y) for x, y in P], fill=tuple(min(255, v + 34) for v in c), width=int(w * 0.018), joint='curve')
def _spirale(d, w, h):
    d.rectangle([0, 0, w, h], fill=(246, 244, 238)); p = h / 2
    for k in range(-2, 5):
        for o, c in ((0.0, (190, 44, 42)), (0.5, (40, 72, 134))): y = p * (k + o); d.polygon([(0, y), (w, y - p), (w, y - p + p * 0.24), (0, y + p * 0.24)], fill=c)
def _etiquettes(d, w, h):
    """Quatre étiquettes de flacon, sans mot : un filet, une feuille, une goutte."""
    for k, (c, e) in enumerate((((242, 238, 226), (92, 124, 110)), ((248, 246, 240), (200, 98, 78)), ((236, 214, 170), (84, 56, 40)), ((214, 226, 220), (60, 84, 74)))):
        x, y = (k % 2) * w / 2, (k // 2) * h / 2; q = w / 2; d.rectangle([x, y, x + q, y + h / 2], fill=c); d.rectangle([x, y + h * 0.05, x + q, y + h * 0.075], fill=e); d.ellipse([x + q * 0.32, y + h * 0.13, x + q * 0.68, y + h * 0.27], fill=e); [d.rectangle([x + q * 0.2, y + h * (0.33 + 0.06 * j), x + q * 0.8, y + h * (0.35 + 0.06 * j)], fill=tuple(int((a + 3 * b) / 4) for a, b in zip(c, e))) for j in range(2)]
AFFICHES = {'soins': _soins, 'outils': _outils, 'boucles': _boucles}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; R = random.Random(4)
    CA._colonnes(Q, 'damier', [z for k in range(10) for c in [teinte(R, (255, 255, 255) if k % 2 else (46, 48, 52), 0.03)] for z in ((DALLE * k, DALLE * (k + 1), c), (DALLE * k, DALLE * k + 1, (120, 118, 112)))])
    CA._colonnes(Q, 'gres', [z for k in range(6) for c in [teinte(R, (250, 250, 250), 0.02)] for z in ((77 * k, 77 * (k + 1), c), (77 * k, 77 * k + 1, (186, 182, 170)))]); _mur(Q)
    Q.tuile('glace', feuille(94, 186, (200, 206, 206), _glace) * 1.2, 0.3)
    for n, f in AFFICHES.items(): Q.tuile(n, feuille(94, 124, (244, 240, 230), f) * 1.15, 0.7)
    Q.tuile('spirale', feuille(44, 62, (246, 244, 238), _spirale) * 1.5, 0.4); Q.tuile('etiquettes', feuille(46, 62, (246, 244, 238), _etiquettes) * 1.1, 0.6)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def _pave(A, x0, x1, y0, y1, z0, z1, m, r=0.03):
    """Un coussin : bords arrondis devant, derrière et dessus."""
    A.moulure(x0, x1, [(y1 - r, z0), (y1, z0 + r), (y1, z1 - r), (y1 - r, z1), (y0 + r, z1), (y0, z1 - r), (y0, z0)], m, fin=0.5)
    for x, g in ((x0, -1), (x1, 1)): A.face([(x, y1 - r, z0), (x, y1, z0 + r), (x, y1, z1 - r), (x, y1 - r, z1)], m, (g, 0, 0)); A.face([(x, y0, z0), (x, y1 - r, z0), (x, y1 - r, z1), (x, y0, z1 - r)], m, (g, 0, 0))
def coque(A, m, z0, z1, r=0.27, y=0.0, ouvre=1.35, n=6, ep=0.035, recul=0.07, dos=None, creux=0.05):
    """Un dossier enveloppant, ouvert vers la rue : de z0 à z1, plus haut au milieu ; son liseré, son dos `dos`."""
    K = [-ouvre + 2 * ouvre * k / n for k in range(n + 1)]; h = lambda t: 1 - creux * 4 * (abs(t) / ouvre) ** 3
    pt = lambda t, q, e=0.0: ((r + e) * math.sin(t), y - (r + e) * math.cos(t) * 0.92 - recul * q * max(0, math.cos(t)), z0 + (z1 - z0) * h(t) * q)
    for a, b in zip(K, K[1:]):
        c = (a + b) / 2; N = [(-math.sin(t), math.cos(t), 0.12) for t in (a, b, b, a)]; M = [(math.sin(t), -math.cos(t), 0.05) for t in (a, b, b, a)]
        for i, j in ((0, 0.5), (0.5, 1)): A.face([pt(a, i), pt(b, i), pt(b, j), pt(a, j)], m, (-math.sin(c), math.cos(c), 0.1), normales=N); A.face([pt(a, i, ep), pt(b, i, ep), pt(b, j, ep), pt(a, j, ep)], dos or m, (math.sin(c), -math.cos(c), 0), normales=M)
        A.face([pt(a, 1), pt(b, 1), pt(b, 1, ep), pt(a, 1, ep)], m, (0, 0, 1))
    for t, g in ((K[0], -1), (K[-1], 1)): A.face([pt(t, 0), pt(t, 1), pt(t, 1, ep), pt(t, 0, ep)], m, (0, 1, 0))
def fauteuil(m, dos=None, pied_='acier'):
    """Le fauteuil de coupe : socle rond, vérin, assise ronde, dossier enveloppant, repose-pieds. Le dossier est vers le fond."""
    def f(A):
        A.tour(0, 0, 0, [(0.29, 0), (0.285, 0.016), (0.05, 0.045), (0.045, 0.4)], pied_, 12); A.tour(0, 0.02, 0.39, [(0.2, 0), (0.266, 0.03), (0.25, 0.115), (0, 0.135)], m, 12)
        coque(A, m, 0.44, 0.93, 0.265, 0.0, 1.62, 7, 0.036, 0.09, dos, 0.09); [A.fuseau((g * 0.283, -0.05, 0.735), (g * 0.283, 0.24, 0.72), 0.03, 'c-noir', 5, 2, 0.6, 0.7) for g in (-1, 1)]; [tube(A, [(g * 0.283, 0.2, 0.7), (g * 0.27, 0.17, 0.46)], 0.011, pied_, 3) for g in (-1, 1)]
        tube(A, [(-0.16, 0.12, 0.38), (-0.16, 0.44, 0.13), (0.16, 0.44, 0.13), (0.16, 0.12, 0.38)], 0.013, pied_, 3); A.bloc(-0.16, 0.16, 0.37, 0.47, 0.115, 0.135, pied_, 'fgdhb'); tube(A, [(0.03, 0, 0.33), (0.27, -0.2, 0.37)], 0.009, pied_, 3)
    return f
def fauteuil_barbier(m, corps='c-blanc'):
    """Le gros fauteuil de barbier : fonte émaillée blanche, cuir capitonné, appuie-tête, grand repose-pieds de laiton. Le dossier est vers le fond."""
    def f(A):
        A.tour(0, 0, 0, [(0.31, 0.017), (0.27, 0.05), (0.1, 0.085), (0.085, 0.27), (0.15, 0.32)], corps, 12); A.tour(0, 0, 0, [(0.318, 0), (0.31, 0.017)], 'laiton', 12); A.bloc(-0.27, 0.27, -0.25, 0.23, 0.32, 0.41, corps, 'fgdab'); _pave(A, -0.25, 0.25, -0.24, 0.27, 0.41, 0.54, m, 0.035)
        # le dossier incliné, trois bourrelets
        q = [(-0.23, 0.54), (-0.275, 0.72), (-0.315, 0.89), (-0.35, 1.05)]
        for (y0, z0), (y1, z1) in zip(q, q[1:]): c = (y0 + y1) / 2 + 0.03, (z0 + z1) / 2 + 0.005; [A.face([(-0.235, *a), (0.235, *a), (0.235, *b), (-0.235, *b)], m, (0, 1, n)) for a, b, n in (((y0, z0), c, -0.35), (c, (y1, z1), 0.6))]
        A.face([(-0.25, q[0][0] - 0.07, 0.5), (0.25, q[0][0] - 0.07, 0.5), (0.25, q[-1][0] - 0.05, 1.05), (-0.25, q[-1][0] - 0.05, 1.05)], m, (0, -1, -0.2)); A.face([(-0.25, q[-1][0], 1.05), (0.25, q[-1][0], 1.05), (0.25, q[-1][0] - 0.05, 1.05), (-0.25, q[-1][0] - 0.05, 1.05)], m, (0, 0, 1))
        for g in (-1, 1): A.face([(g * 0.25, q[0][0], 0.5), (g * 0.25, q[-1][0], 1.05), (g * 0.25, q[-1][0] - 0.05, 1.05), (g * 0.25, q[0][0] - 0.07, 0.5)], corps, (g, 0, 0)); [A.pan(*sorted((g * 0.235, g * 0.25)), a, b, d + 0.004, corps) for a, b, d in ((0.54, 0.72, -0.24),)]
        [tube(A, [(g * 0.06, -0.37, 1.0), (g * 0.06, -0.385, 1.17)], 0.008, 'laiton', 4) for g in (-1, 1)]; A.fuseau((-0.14, -0.365, 1.19), (0.14, -0.365, 1.19), 0.055, m, 6, 2, 0.9, 0.8)
        for g in (-1, 1): A.bloc(*sorted((g * 0.265, g * 0.32)), -0.24, 0.24, 0.7, 0.735, corps, 'fgdab'); A.fuseau((g * 0.292, -0.24, 0.75), (g * 0.292, 0.25, 0.75), 0.036, m, 5, 1, 0.6, 0.9); A.face([(g * 0.292, -0.2, 0.36), (g * 0.292, 0.12, 0.36), (g * 0.292, 0.22, 0.7), (g * 0.292, -0.24, 0.7)], corps, (g, 0, 0)); A.face([(g * 0.27, -0.2, 0.36), (g * 0.27, 0.12, 0.36), (g * 0.27, 0.22, 0.7), (g * 0.27, -0.24, 0.7)], corps, (-g, 0, 0)); A.face([(g * 0.27, 0.12, 0.36), (g * 0.292, 0.12, 0.36), (g * 0.292, 0.22, 0.7), (g * 0.27, 0.22, 0.7)], corps, (0, 1, -0.2))
        for g in (-1, 1): tube(A, [(g * 0.17, 0.2, 0.36), (g * 0.17, 0.42, 0.2), (g * 0.17, 0.48, 0.15)], 0.015, 'laiton', 4)
        A.face([(-0.2, 0.4, 0.2), (0.2, 0.4, 0.2), (0.2, 0.54, 0.13), (-0.2, 0.54, 0.13)], 'laiton', (0, 0.45, 1)); A.face([(-0.2, 0.4, 0.185), (0.2, 0.4, 0.185), (0.2, 0.54, 0.115), (-0.2, 0.54, 0.115)], 'laiton', (0, -0.45, -1)); A.pan(-0.2, 0.2, 0.115, 0.13, 0.54, 'laiton')
    return f


def _glace_(A, w, z0, z1, d, m, arche=0.0):
    """Une glace et son cadre ; `arche` : la hauteur de son arrondi. Un halo de lumière sort de derrière."""
    n = 10; P = [(-w, z0), (w, z0)] + [(w * math.cos(math.pi * k / n), z1 - arche + arche * math.sin(math.pi * k / n)) for k in range(n + 1)] if arche else [(-w, z0), (w, z0), (w, z1), (-w, z1)]; m0 = (z0 + z1) / 2
    if not arche: A.pan(-w, w, z0, z1, d, ('glace', (0, 0, 1, 1)), k=1.25)
    else:
        A.pan(-w, w, z0, z1 - arche, d, ('glace', (0, 0, 1, (z1 - arche - z0) / (z1 - z0))), k=1.25); X = [w * math.cos(math.pi * k / n) for k in range(n + 1)]; H = [arche * math.sin(math.pi * k / n) for k in range(n + 1)]; b = z1 - arche
        for a, c, i, j in zip(X, X[1:], H, H[1:]): e = (max(i, j)) or 1e-3; A.face([(c, d, b), (a, d, b), (a, d, b + max(i, 1e-3)), (c, d, b + max(j, 1e-3))], ('glace', ((c + w) / (2 * w), (b - z0) / (z1 - z0), (a + w) / (2 * w), (b + e - z0) / (z1 - z0))), (0, 1, 0), k=1.25)
    e = 0.028
    for (x0, y0), (x1, y1) in zip(P, P[1:] + P[:1]):
        if abs(x0 - x1) + abs(y0 - y1) < 1e-6: continue
        o = lambda x, y: (x + math.copysign(e, x) * min(1, abs(x) / (w * 0.7)), y + e * (1 if y > m0 else -1) * (1 if not arche or y < m0 else (y - z1 + arche) / max(arche, 1e-6) if y > z1 - arche else 0)); a, b = o(x0, y0), o(x1, y1); v = ((x0 + x1) / 2, 0, (y0 + y1) / 2 - m0)
        if arche: v = (x0 + x1, 0, (y0 + y1) - 2 * (z1 - arche)) if (y0 + y1) / 2 > z1 - arche else v
        if abs(y0 - y1) < 1e-6: v = (0, 0, v[2])
        elif abs(x0 - x1) < 1e-6: v = (v[0], 0, 0)
        A.face([(x0, d + 0.012, y0), (x1, d + 0.012, y1), (b[0], d + 0.012, b[1]), (a[0], d + 0.012, a[1])], m, (0, 1, 0)); A.face([(a[0], d + 0.012, a[1]), (b[0], d + 0.012, b[1]), (b[0], d - 0.035, b[1]), (a[0], d - 0.035, a[1])], m, v)
def coiffeuse(A):
    """Le poste du salon, adossé : glace haute cerclée de laiton entre deux réglettes allumées, tablette de chêne épaisse, un tiroir."""
    _glace_(A, 0.36, 0.9, 2.12, 0.055, 'laiton'); [A.bloc(g * 0.455 - 0.018, g * 0.455 + 0.018, 0, 0.05, 1.02, 2.0, 'c-blanc', 'gdhb') or A.pan(g * 0.455 - 0.018, g * 0.455 + 0.018, 1.02, 2.0, 0.05, 'lumiere', k=2.5) for g in (-1, 1)]
    A.bloc(-0.56, 0.56, 0, 0.3, TABLETTE - 0.045, TABLETTE, 'chene', 'fgdhb', 0.6); A.bloc(-0.3, 0.3, 0, 0.27, TABLETTE - 0.17, TABLETTE - 0.045, 'chene', 'fgdb'); A.pan(-0.05, 0.05, TABLETTE - 0.115, TABLETTE - 0.1, 0.273, 'laiton')
def coiffeuse_arche(A):
    """Le poste du salon à glace en arche, cadre de chêne, applique au-dessus."""
    _glace_(A, 0.37, 0.92, 2.2, 0.055, 'chene', 0.37); A.bloc(-0.5, 0.5, 0, 0.29, TABLETTE - 0.05, TABLETTE, 'c-blanc', 'fgdhb', 0.6); [A.face([(g * 0.42, 0, TABLETTE - 0.05), (g * 0.42, 0.25, TABLETTE - 0.05), (g * 0.42, 0, TABLETTE - 0.27)], 'laiton', (s, 0, 0), u=[0, 0.25, 0.1]) for g in (-1, 1) for s in (-1, 1)]
    A.bloc(-0.035, 0.035, 0, 0.05, 2.28, 2.36, 'laiton', 'fgdhb'); tube(A, [(0, 0.04, 2.33), (0, 0.13, 2.36)], 0.008, 'laiton', 4); A.tour(0, 0.14, 2.31, [(0, 0), (0.06, 0.03), (0.075, 0.075), (0.055, 0.13), (0, 0.15)], 'lumiere', 9, k=2.1)
def coiffeuse_barbier(A):
    """Le poste du barbier : console d'acajou à deux portes, marbre, cuvette de faïence et son robinet, grande glace, deux appliques à globe."""
    A.bloc(-0.6, 0.6, 0, 0.36, 0.08, TABLETTE - 0.03, 'acajou', 'gd', 0.8); A.pan(-0.6, 0.6, 0, 0.08, 0.32, 'c-noir'); [E.panneau(A, a, a + 0.58, 0.09, TABLETTE - 0.04, 0.36, 'acajou', 0.014, 0.07) or A.fuseau((q, 0.375, 0.5), (q, 0.375, 0.6), 0.009, 'laiton', 4, 2, 1, 0.8) for a, q in ((-0.59, -0.06), (0.01, 0.06))]
    A.bloc(-0.63, 0.63, 0, 0.4, TABLETTE - 0.035, TABLETTE, 'c-blanc', 'fgdh', 0.6); A.pan(-0.63, 0.63, TABLETTE, TABLETTE + 0.09, 0.02, 'c-blanc'); A.tour(0, 0.21, TABLETTE - 0.005, [(0.17, 0), (0.185, 0.055), (0.17, 0.06), (0.14, 0.02), (0, 0.012)], 'c-blanc', 14); tube(A, [(0, 0.05, TABLETTE), (0, 0.05, TABLETTE + 0.17), (0, 0.1, TABLETTE + 0.2), (0, 0.15, TABLETTE + 0.16)], 0.011, 'laiton', 5)
    _glace_(A, 0.44, 1.02, 2.02, 0.05, 'acajou'); A.moulure(-0.5, 0.5, [(0.05, 2.05), (0.09, 2.08), (0.09, 2.11), (0, 2.11)], 'acajou')
    for g in (-1, 1): A.tour(g * 0.56, 0.02, 1.6, [(0.035, -0.035), (0.035, 0.035)], 'laiton', 8); tube(A, [(g * 0.56, 0.03, 1.6), (g * 0.56, 0.11, 1.62), (g * 0.56, 0.12, 1.66)], 0.008, 'laiton', 4); A.tour(g * 0.56, 0.12, 1.66, [(0.03, 0), (0.07, 0.045), (0.075, 0.085), (0.05, 0.135), (0, 0.15)], 'lumiere', 9, k=2.0)
def flacon(A, s, d, z, h, r, m, b='c-noir', et=None, pompe=False, n=8):
    """Un flacon tourné et son étiquette (0 à 3), vu de la rue."""
    q = 0.72 if pompe else 0.8; A.tour(s, d, z, [(r, 0), (r, h * q * 0.9), (r * 0.45, h * q)], m, n, None, True); A.tour(s, d, z + h * q, [(r * 0.42, 0), (r * 0.42, h * (0.95 - q)), (0, h * (0.96 - q))], b, 6, None, True)
    if pompe: A.bloc(s - 0.012, s + 0.012, d - 0.01, d + r * 1.2, z + h * 0.94, z + h, b, 'fgdh')
    if et is not None: x, y = (et % 2) / 2, 0.5 - (et // 2) / 2; l = r * 0.72; A.pan(s - l, s + l, z + h * 0.14, z + h * 0.54, d + r * 0.99, ('etiquettes', (x + 0.02, y + 0.02, x + 0.48, y + 0.48)))
def pot_(A, s, d, z, r, h, m, b): A.tour(s, d, z, [(r, 0), (r, h * 0.6)], m, 8, None, True); A.tour(s, d, z + h * 0.6, [(r * 1.05, 0), (r * 1.05, h * 0.4), (0, h * 0.42)], b, 8, None, True)
def seche(A, s, d, z, a, m):
    """Un sèche-cheveux couché, le bec vers `a`."""
    c, q = math.cos(a), math.sin(a); P = lambda x, y, h: (s + x * c - y * q, d + x * q + y * c, z + h); A.fuseau(P(-0.09, 0, 0.045), P(0.07, 0, 0.045), 0.046, m, 7, 2, 1, 0.75); A.fuseau(P(0.065, 0, 0.045), P(0.14, 0, 0.045), 0.027, 'c-noir', 5, 1, 1, 1.0); A.fuseau(P(-0.03, 0.02, 0.03), P(-0.045, 0.16, 0.02), 0.019, m, 4, 1, 0.8, 0.95)
def _brosse(A, p, q, m): p, q = np.array(p, float), np.array(q, float); c = p + (q - p) * 0.55; A.fuseau(p, c, 0.009, m, 3, 1, 1, 0.8); A.fuseau(c, q, 0.026, 'c-noir', 5, 2, 1, 0.8)
def outils(m, b, garni=0):
    """Le dessus d'un poste : sèche-cheveux, bocal bleu et ses peignes, brosses, un flacon ou deux."""
    def f(A):
        seche(A, 0.24 if garni else -0.22, 0.12, 0, -0.35 if garni else 0.4, m); x = -0.3 if garni else 0.32; A.tour(x, 0.11, 0, [(0.038, 0), (0.04, 0.13), (0.0, 0.14)], 'c-lotion', 10, None, True)
        [A.bloc(x + k - 0.011, x + k + 0.011, 0.105 + y, 0.111 + y, 0.09, h, c, 'fagdh') for k, y, h, c in ((-0.014, 0.0, 0.2, 'c-noir'), (0.012, 0.012, 0.18, 'c-ambre'))]; flacon(A, x + 0.12 * (1 if garni else -1), 0.115, 0, 0.18, 0.027, b, 'c-noir', garni * 2 + 1, True)
        A.tour(0.05 if garni else 0.1, 0.13, 0, [(0.035, 0), (0.042, 0.09), (0.0, 0.08)], 'c-poudre' if garni else 'c-craie', 8, None, True); x = 0.05 if garni else 0.1; _brosse(A, (x, 0.13, 0.03), (x - 0.03, 0.14, 0.25), 'chene'); _brosse(A, (x, 0.13, 0.03), (x + 0.045, 0.12, 0.23), 'c-corail')
    return f
def rasage(A):
    """Le dessus du barbier : blaireau sur son pied, bol à mousse, coupe-chou ouvert, deux lotions, serviettes roulées."""
    A.tour(-0.34, 0.12, 0, [(0.035, 0), (0.035, 0.008), (0.006, 0.014), (0.006, 0.14)], 'laiton', 8, None, True); A.tour(-0.34, 0.16, 0.035, [(0.012, 0), (0.024, 0.045), (0.011, 0.065)], 'c-ivoire', 8, None, True); A.tour(-0.34, 0.16, 0.1, [(0.013, 0), (0.017, 0.035), (0, 0.04)], 'c-noir', 8, None, True); tube(A, [(-0.34, 0.12, 0.135), (-0.34, 0.16, 0.135)], 0.005, 'laiton', 4)
    A.tour(-0.46, 0.13, 0, [(0.03, 0), (0.05, 0.03), (0.054, 0.05), (0, 0.04)], 'c-foret', 9); flacon(A, 0.3, 0.08, 0, 0.21, 0.032, 'c-ambre', 'laiton', 2); flacon(A, 0.38, 0.1, 0, 0.19, 0.03, 'c-lotion', 'c-noir', 0); flacon(A, 0.455, 0.075, 0, 0.17, 0.033, 'c-foret', 'laiton', 1)
    [A.fuseau((x, 0.22, z), (x + 0.0, 0.36, z), 0.036, 'eponge', 6, 1, 1, 0.95) for x, z in ((0.3, 0.036), (0.375, 0.036), (0.338, 0.098))]; A.face([(-0.3, 0.3, 0.006), (-0.17, 0.33, 0.006), (-0.17, 0.352, 0.006), (-0.3, 0.32, 0.006)], 'acier', (0, 0, 1)); A.fuseau((-0.3, 0.31, 0.01), (-0.42, 0.28, 0.01), 0.011, 'c-noir', 4, 1, 0.7, 0.8)


def bac(m, corps='c-blanc'):
    """Le bac à shampoing : cuvette de faïence échancrée sur sa colonne, au fond ; devant, le fauteuil bas et son repose-pieds. On s'y assoit dos au fond."""
    def f(A):
        A.moulure(-0.19, 0.19, [(-0.24, 0.0), (-0.24, 0.5), (-0.2, 0.72)], corps); [A.face([(g * 0.19, -0.24, 0), (g * 0.19, -0.24, 0.5), (g * 0.19, -0.5, 0.72), (g * 0.19, -0.5, 0)], corps, (g, 0, 0)) for g in (-1, 1)]; A.pan(-0.19, 0.19, 0, 0.72, -0.5, corps, dos=True)
        n = 14; pt = lambda t, r, h: (r * math.cos(t) * 1.0, -0.36 + r * math.sin(t) * 0.92, h - 0.055 * max(0, math.sin(t)) ** 3)      # le bord s'abaisse devant, pour la nuque
        for k in range(n):
            a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; q = (a + b) / 2; v = (math.cos(q), math.sin(q)); N = lambda g, h: [(g * math.cos(t), g * math.sin(t), h) for t in (a, b, b, a)]
            A.face([pt(a, 0.17, 0.68), pt(b, 0.17, 0.68), pt(b, 0.275, 0.93), pt(a, 0.275, 0.93)], corps, (*v, -0.4), normales=N(1, -0.4)); A.face([pt(a, 0.275, 0.93), pt(b, 0.275, 0.93), pt(b, 0.235, 0.935), pt(a, 0.235, 0.935)], corps, (0, 0, 1)); A.face([pt(a, 0.235, 0.935), pt(b, 0.235, 0.935), pt(b, 0.12, 0.8), pt(a, 0.12, 0.8)], 'c-gris' if k % 2 else 'c-gris', (-v[0], -v[1], 0.8), normales=N(-1, 0.8)); A.face([pt(a, 0.12, 0.8), pt(b, 0.12, 0.8), (0, -0.36, 0.785)], 'c-gris', (0, 0, 1))
        tube(A, [(0.1, -0.6, 0.86), (0.1, -0.6, 1.0), (0.06, -0.52, 1.03), (0.02, -0.46, 0.98)], 0.012, 'acier', 5); A.bloc(-0.2, 0.2, -0.64, -0.56, 0.0, 0.88, corps, 'fgdha'); A.fuseau((0, -0.09, 0.9), (0.001, -0.02, 0.86), 0.06, 'c-noir', 6, 2, 1.6, 0.8)
        # le fauteuil
        _pave(A, -0.27, 0.27, -0.04, 0.5, 0.3, 0.44, m, 0.04); A.face([(-0.25, 0.06, 0.44), (0.25, 0.06, 0.44), (0.25, -0.1, 0.84), (-0.25, -0.1, 0.84)], m, (0, 1, 0.4), 0.3); A.face([(-0.25, -0.02, 0.3), (0.25, -0.02, 0.3), (0.25, -0.17, 0.84), (-0.25, -0.17, 0.84)], m, (0, -1, -0.2)); A.face([(-0.25, -0.1, 0.84), (0.25, -0.1, 0.84), (0.25, -0.17, 0.84), (-0.25, -0.17, 0.84)], m, (0, 0, 1))
        for g in (-1, 1): A.face([(g * 0.25, 0.06, 0.44), (g * 0.25, -0.1, 0.84), (g * 0.25, -0.17, 0.84), (g * 0.25, -0.04, 0.44)], m, (g, 0, 0)); _pave(A, *sorted((g * 0.27, g * 0.345)), -0.06, 0.42, 0.18, 0.6, m, 0.03)
        A.bloc(-0.25, 0.25, 0.0, 0.4, 0.0, 0.3, 'c-noir', 'fgd'); A.face([(-0.2, 0.5, 0.36), (0.2, 0.5, 0.36), (0.2, 0.72, 0.22), (-0.2, 0.72, 0.22)], m, (0, 0.5, 1)); A.face([(-0.2, 0.5, 0.31), (0.2, 0.5, 0.31), (0.2, 0.72, 0.17), (-0.2, 0.72, 0.17)], 'c-noir', (0, -0.5, -1)); A.pan(-0.2, 0.2, 0.17, 0.22, 0.72, m); [A.face([(g * 0.2, 0.5, 0.31), (g * 0.2, 0.5, 0.36), (g * 0.2, 0.72, 0.22), (g * 0.2, 0.72, 0.17)], m, (g, 0, 0)) for g in (-1, 1)]
    return f
def casque(m):
    """Le séchoir à casque sur son pied à cinq roulettes ; la coupole s'ouvre vers le bas."""
    def f(A):
        for k in range(5): a = 2 * math.pi * k / 5 + 0.3; c, q = math.cos(a), math.sin(a); A.face([(-0.02 * q, 0.02 * c, 0.1), (0.02 * q, -0.02 * c, 0.1), (0.27 * c + 0.014 * q, 0.27 * q - 0.014 * c, 0.062), (0.27 * c - 0.014 * q, 0.27 * q + 0.014 * c, 0.062)], 'acier', (0, 0, 1)); A.tour(0.26 * c, 0.26 * q, 0, [(0.024, 0), (0.024, 0.055)], 'c-noir', 5)
        A.tour(0, 0, 0.06, [(0.03, 0), (0.02, 0.05), (0.018, 0.78), (0.012, 0.79), (0.012, 1.2)], 'acier', 6); tube(A, [(0, 0, 1.24), (0, 0.03, 1.34), (0, 0.12, 1.4)], 0.018, 'acier', 5)
        A.tour(0, 0.26, 1.12, [(0.185, 0), (0.205, 0.02), (0.205, 0.13), (0.165, 0.25), (0.08, 0.31), (0, 0.32)], m, 12); A.tour(0, 0.26, 1.12, [(0, 0.27), (0.185, 0.0)], 'c-gris', 12); A.tour(0, 0.26, 1.18, [(0.208, 0), (0.208, 0.025)], 'acier', 12); A.bloc(-0.07, 0.07, 0.03, 0.09, 1.28, 1.42, m, 'fgdha'); A.pan(-0.045, 0.045, 1.0, 1.1, 0.02, 'c-noir')
    return f
def chariot(A):
    """La desserte à roulettes : trois bacs, bigoudis de couleur, pinces, brosses, une serviette pliée."""
    R = random.Random(5); [tube(A, [(x, y, 0.05), (x, y, 0.86)], 0.009, 'acier', 3) for x in (-0.17, 0.17) for y in (-0.13, 0.13)]; [A.tour(x, y, 0, [(0.022, 0), (0.022, 0.05)], 'c-noir', 5) for x in (-0.17, 0.17) for y in (-0.13, 0.13)]
    for z in (0.2, 0.5, 0.78): A.bloc(-0.175, 0.175, -0.135, 0.135, z, z + 0.055, 'c-blanc', 'fagdb'); A.plat(-0.175, 0.175, -0.135, 0.135, z + 0.012, 'c-gris')
    for k in range(9): x, y = -0.13 + 0.05 * (k % 6), 0.09 - 0.07 * (k // 6) + R.uniform(-0.01, 0.01); A.tour(x, y, 0.792, [(0.02, 0), (0.02, 0.062), (0, 0.055)], ('c-poudre', 'c-miel', 'c-eau')[k // 3], 5)
    _brosse(A, (0.05, -0.02, 0.81), (0.12, -0.05, 0.98), 'chene'); _brosse(A, (0.1, -0.06, 0.81), (0.06, -0.09, 0.97), 'c-corail'); A.bloc(-0.13, 0.1, -0.1, 0.1, 0.512, 0.6, 'eponge', 'fgdha'); A.bloc(-0.12, 0.09, -0.09, 0.09, 0.6, 0.65, 'c-sauge', 'fgdh'); [A.fuseau((x, -0.1, 0.245), (x, 0.1, 0.245), 0.036, 'eponge', 5, 1, 1, 0.95) for x in (-0.12, -0.04, 0.04, 0.12)]
def tabouret(A):
    """Le tabouret à roulettes du coiffeur."""
    for k in range(5): a = 2 * math.pi * k / 5; c, q = math.cos(a), math.sin(a); A.face([(-0.018 * q, 0.018 * c, 0.1), (0.018 * q, -0.018 * c, 0.1), (0.21 * c + 0.012 * q, 0.21 * q - 0.012 * c, 0.06), (0.21 * c - 0.012 * q, 0.21 * q + 0.012 * c, 0.06)], 'acier', (0, 0, 1)); A.tour(0.2 * c, 0.2 * q, 0, [(0.022, 0), (0.022, 0.052)], 'c-noir', 5)
    A.tour(0, 0, 0.07, [(0.026, 0), (0.02, 0.4)], 'acier', 7); A.tour(0, 0, 0.47, [(0.15, 0), (0.175, 0.02), (0.175, 0.055), (0.15, 0.08), (0, 0.085)], 'c-noir', 12)


# ---------------------------------------------------------------- les têtes d'étude : une forme lisse, sans visage, et sa coiffure
def _tete(A, m='c-buste'):
    """Le pied, le cou et la tête, d'un seul tenant, sans aucun trait."""
    A.tour(0, 0, 0, [(0.1, 0), (0.1, 0.014), (0.055, 0.045), (0.046, 0.12)], m, 10); A.fuseau((0, 0.012, 0.09), (0, 0.004, 0.33), 0.083, m, 10, 4, 1.12, 0.55)
def tete_carre(A):
    """Un carré châtain à frange."""
    _tete(A); n = 12; o = 0.72; H = [(0.0, 0.36), (0.076, 0.342), (0.1, 0.285), (0.108, 0.22), (0.112, 0.14), (0.098, 0.125)]
    for k in range(n):
        a, b = (math.pi / 2 + o + (2 * math.pi - 2 * o) * (k + i) / n for i in (0, 1)); q = lambda t, r, h: (r * math.cos(t), r * math.sin(t) * 1.08, h)
        for (r0, h0), (r1, h1) in zip(H, H[1:]): P = [q(a, r1, h1), q(b, r1, h1), q(b, r0, h0), q(a, r0, h0)]; N = [(math.cos(t), math.sin(t), v) for t, v in ((a, 0.1), (b, 0.1), (b, 0.5), (a, 0.5))]; A.face(P[:3] if r0 == 0 else P, 'c-chatain', (math.cos((a + b) / 2), math.sin((a + b) / 2), 0.9 if h1 > 0.33 else 0.1), normales=N[:3] if r0 == 0 else N)
    for k in range(4):
        a, b = (math.pi / 2 - o - 0.1 + (2 * o + 0.2) * (k + i) / 4 for i in (0, 1)); q = lambda t, r, h: (r * math.cos(t), r * math.sin(t) * 1.08, h); A.face([q(a, 0.0, 0.36), q(a, 0.076, 0.342), q(b, 0.076, 0.342)], 'c-chatain', (0, 0.3, 1)); A.face([q(a, 0.076, 0.342), q(b, 0.076, 0.342), q(b, 0.108, 0.268), q(a, 0.108, 0.268)], 'c-chatain', (0, 1, 0.4)); A.face([q(a, 0.108, 0.268), q(b, 0.108, 0.268), q(b, 0.085, 0.262), q(a, 0.085, 0.262)], 'c-chatain', (0, 0, -1))
    for g in (-1, 1): t = math.pi / 2 - g * o; q = lambda r, h: (r * math.cos(t), r * math.sin(t) * 1.08, h); A.face([q(0.1, 0.27), q(0.112, 0.14), q(0.07, 0.13), q(0.07, 0.27)], 'c-chatain', (-g * 0.6, 1, 0)); A.face([q(0.108, 0.27), q(0.108, 0.22), q(0.112, 0.14)], 'c-chatain', (0, 1, 0))
def tete_boucles(A):
    """Une coupe toute en boucles rousses."""
    _tete(A); R = random.Random(8); n = 20      # les boucles tournent en spirale du sommet à la nuque ; de dos, rien n'est dessiné
    for k in range(n):
        h = 1 - 1.25 * (k + 0.5) / n; r = math.sqrt(max(0, 1 - h * h)); a = 2.4 * k; x, y = r * math.cos(a), r * math.sin(a)
        if h < 0.42 and y > 0.35: y = 0.3; x = math.copysign(0.98, x)
        e = R.uniform(0.036, 0.05); A.tour(0.086 * x, 0.09 * y - 0.01, 0.262 + 0.088 * h - e, [(0, 0), (e * 0.85, e * 0.45), (e * 0.95, e * 1.15), (0, e * 1.95)], 'c-roux' if k % 3 else 'c-chatain', 8, None, True)
    A.fuseau((0, -0.02, 0.2), (0, -0.02, 0.36), 0.1, 'c-roux', 8, 3, 1.0, 0.6)
def tete_chignon(A):
    """Un chignon blond haut, ceint d'un ruban."""
    _tete(A); A.fuseau((0, -0.026, 0.14), (0, 0.012, 0.36), 0.096, 'c-blond', 10, 4, 1.08, 0.62); A.tour(0, -0.03, 0.34, [(0.04, 0), (0.066, 0.02), (0.074, 0.05), (0.05, 0.088), (0, 0.1)], 'c-blond', 9); A.tour(0, -0.03, 0.334, [(0.05, 0), (0.05, 0.018)], 'c-corail', 10)
def capes(A):
    """Trois patères et leurs peignoirs de coupe, au mur."""
    A.bloc(-0.42, 0.42, 0, 0.022, 0.0, 0.09, 'chene', 'fgdhb')
    for x, m, l, w in ((-0.27, 'c-noir', 0.98, 0.1), (0.0, 'c-sauge', 0.86, 0.09), (0.27, 'c-noir', 1.02, 0.105)):
        tube(A, [(x, 0.02, 0.05), (x, 0.075, 0.045), (x, 0.08, 0.075)], 0.008, 'laiton', 4); K = [(-1.0, 0.02), (-0.55, 0.075), (-0.15, 0.045), (0.25, 0.09), (0.65, 0.05), (1.0, 0.02)]
        for (a, d0), (b, d1) in zip(K, K[1:]): A.face([(x + a * w * 0.25, 0.05 + d0 * 0.3, 0.045), (x + b * w * 0.25, 0.05 + d1 * 0.3, 0.045), (x + b * w, 0.02 + d1, -0.32), (x + a * w, 0.02 + d0, -0.32)], m, (d0 - d1, 0.15, 0.05)); A.face([(x + a * w, 0.02 + d0, -0.32), (x + b * w, 0.02 + d1, -0.32), (x + b * w * 1.12, 0.02 + d1, 0.045 - l), (x + a * w * 1.12, 0.02 + d0, 0.045 - l)], m, (d0 - d1, 0.15, 0))
def etagere(A):
    """Le présentoir de vitrine, 80 cm × 1,3 m : quatre tablettes de chêne entre deux montants noirs, la gamme par couleur, des pots, un vide."""
    R = random.Random(12); [tube(A, [(x, y, 0), (x, y, 1.3)], 0.011, 'c-noir', 3) for x in (-0.38, 0.38) for y in (-0.12, 0.12)]; [A.bloc(-0.4, 0.4, -0.14, 0.14, z - 0.025, z, 'chene', 'fgdhab', 0.6) for z in (0.16, 0.54, 0.92, 1.3)]
    for i, (z, l) in enumerate(((0.16, ((-0.3, 0.27, 0.04, 'c-sauge', 0, True), (-0.2, 0.27, 0.04, 'c-sauge', 0, True), (-0.1, 0.27, 0.04, 'c-sauge', 0, True), (0.08, 0.2, 0.045, 'c-craie', 1, False), (0.19, 0.2, 0.045, 'c-craie', 1, False))), (0.54, ((-0.31, 0.2, 0.032, 'c-poudre', 1, False), (-0.225, 0.2, 0.032, 'c-poudre', 1, False), (-0.14, 0.2, 0.032, 'c-poudre', 1, False), (0.2, 0.24, 0.034, 'c-ambre', 2, True), (0.29, 0.24, 0.034, 'c-ambre', 2, True))), (0.92, ((-0.05, 0.22, 0.036, 'c-foret', 0, True), (0.05, 0.22, 0.036, 'c-foret', 0, True), (0.15, 0.22, 0.036, 'c-foret', 0, True), (0.29, 0.16, 0.036, 'c-miel', 3, False))))):
        [flacon(A, x + R.uniform(-0.008, 0.008), 0.02 + R.uniform(-0.03, 0.03), z, h, r, m, ('c-noir', 'laiton', 'c-blanc')[i], e, q) for x, h, r, m, e, q in l]
    [pot_(A, x, y, z, 0.038, 0.06, m, b) for x, y, z, m, b in ((0.31, 0.03, 0.16, 'c-craie', 'c-corail'), (-0.0, 0.02, 0.54, 'c-blanc', 'c-poudre'), (0.08, 0.05, 0.54, 'c-blanc', 'c-poudre'), (-0.3, 0.03, 0.92, 'c-eau', 'laiton'), (-0.21, 0.0, 0.92, 'c-eau', 'laiton'))]
def gamme(m, b, et):
    """Six flacons sur un plateau, pour l'accueil ou un socle : trois hauts, deux moyens, un pot."""
    def f(A): A.tour(0, 0, 0, [(0.17, 0), (0.175, 0.012), (0, 0.013)], 'chene', 14); [flacon(A, x, y, 0.012, h, r, m, b, et, p) for x, y, h, r, p in ((-0.09, -0.06, 0.25, 0.036, True), (0.0, -0.08, 0.25, 0.036, True), (0.09, -0.05, 0.25, 0.036, True), (-0.05, 0.05, 0.17, 0.03, False), (0.035, 0.045, 0.17, 0.03, False))]; pot_(A, 0.11, 0.07, 0.012, 0.034, 0.055, 'c-blanc', b)
    return f
def socle(h, r=0.17):
    def f(A): A.tour(0, 0, 0, [(r, 0), (r, h - 0.012), (r - 0.012, h), (0, h)], 'c-craie', 18)
    return f
def enseigne(A):
    """L'enseigne tournante des barbiers, 95 cm, pendue ou posée : cylindre rayé bleu, blanc, rouge, éclairé, coupoles de laiton."""
    n, r = 12, 0.075; z0, z1 = 0.17, 0.75
    for k in range(n): a, b = (2 * math.pi * (k + i) / n for i in (0, 1)); A.face([(r * math.cos(a), r * math.sin(a), z0), (r * math.cos(b), r * math.sin(b), z0), (r * math.cos(b), r * math.sin(b), z1), (r * math.cos(a), r * math.sin(a), z1)], ('spirale', ((k % 12) / 12, 0, (k % 12 + 1) / 12, 1)), (math.cos((a + b) / 2), math.sin((a + b) / 2), 0), k=1.35)
    A.tour(0, 0, 0, [(0.0, 0), (0.05, 0.03), (0.06, 0.09), (0.095, 0.13), (0.095, 0.17), (0.075, 0.175)], 'laiton', 12); A.tour(0, 0, z1, [(0.075, 0), (0.095, 0.005), (0.095, 0.045), (0.06, 0.09), (0.05, 0.14), (0.018, 0.17), (0.02, 0.2), (0, 0.215)], 'laiton', 12)
def enseigne_pied(A): A.tour(0, 0, 0, [(0.17, 0), (0.17, 0.02), (0.05, 0.05), (0.03, 0.1), (0.026, 0.62), (0.05, 0.66)], 'laiton', 12); _haut(A, 0.62, enseigne)
def _haut(A, h, f):
    """La même forme, `h` plus haut."""
    i = len(A.F); f(A)
    for k in range(i, len(A.F)): q = A.F[k]; A.F[k] = (q[0] + np.array((0, 0, h)), *q[1:])
def caisse(A):
    """Le dessus de l'accueil : écran vu de dos, terminal, carnet de rendez-vous ouvert, sonnette."""
    A.bloc(-0.13, 0.13, -0.11, 0.05, 0, 0.012, 'c-noir', 'fgdh'); A.face([(-0.17, -0.02, 0.05), (0.17, -0.02, 0.05), (0.17, -0.08, 0.31), (-0.17, -0.08, 0.31)], 'c-blanc', (0, 1, 0.2)); A.face([(-0.17, -0.035, 0.05), (0.17, -0.035, 0.05), (0.17, -0.095, 0.31), (-0.17, -0.095, 0.31)], 'c-noir', (0, -1, -0.2)); A.face([(-0.17, -0.08, 0.31), (0.17, -0.08, 0.31), (0.17, -0.095, 0.31), (-0.17, -0.095, 0.31)], 'c-gris', (0, 0, 1)); [A.face([(g * 0.17, -0.02, 0.05), (g * 0.17, -0.08, 0.31), (g * 0.17, -0.095, 0.31), (g * 0.17, -0.035, 0.05)], 'c-gris', (g, 0, 0)) for g in (-1, 1)]; A.bloc(-0.03, 0.03, -0.07, -0.02, 0.012, 0.12, 'c-gris', 'fgd')
    A.face([(0.24, 0.13, 0.01), (0.37, 0.15, 0.014), (0.39, -0.03, 0.014), (0.26, -0.05, 0.01)], 'c-blanc', (0, 0, 1)); A.face([(0.37, 0.15, 0.014), (0.5, 0.17, 0.01), (0.52, -0.01, 0.01), (0.39, -0.03, 0.014)], 'c-craie', (0, 0, 1)); A.fuseau((0.42, 0.13, 0.022), (0.46, 0.0, 0.022), 0.005, 'c-corail', 4, 2, 1, 0.5); A.tour(-0.3, 0.06, 0, [(0.045, 0), (0.045, 0.012), (0.034, 0.02), (0.028, 0.042), (0, 0.052)], 'laiton', 10)
def banquette(A):
    """L'attente : une banquette basse de 1,2 m, coussin d'étoffe sur caisson de chêne. Le dossier est vers le fond."""
    A.bloc(-0.6, 0.6, -0.27, 0.22, 0.1, 0.3, 'chene', 'fgda', 0.7); A.bloc(-0.55, 0.55, -0.22, 0.17, 0, 0.1, 'c-noir', 'fgd'); [_pave(A, x + 0.005, x + 0.595, -0.27, 0.24, 0.3, 0.43, 'c-sauge', 0.035) for x in (-0.6, 0.0)]
    for x in (-0.6, 0.0): A.face([(x + 0.01, -0.13, 0.43), (x + 0.59, -0.13, 0.43), (x + 0.59, -0.2, 0.8), (x + 0.01, -0.2, 0.8)], 'c-sauge', (0, 1, 0.2)); A.face([(x + 0.01, -0.2, 0.8), (x + 0.59, -0.2, 0.8), (x + 0.59, -0.28, 0.8), (x + 0.01, -0.28, 0.8)], 'c-sauge', (0, 0, 1)); [A.face([(x + g, -0.13, 0.43), (x + g, -0.2, 0.8), (x + g, -0.28, 0.8), (x + g, -0.28, 0.43)], 'c-sauge', (v, 0, 0)) for g, v in ((0.01, -1), (0.59, 1))]
    A.pan(-0.59, 0.59, 0.43, 0.8, -0.28, 'c-sauge', dos=True); E.coussin(A, 0.36, -0.07, 0.43, 0.32, 'c-poudre', 0.12)
def revues(A):
    """Trois revues sans titre, en éventail."""
    for k, (a, m) in enumerate(((0.25, 'c-corail'), (-0.15, 'c-eau'), (0.06, 'c-miel'))): c, q = math.cos(a), math.sin(a); z = 0.006 * k; P = [(x * c - y * q, x * q + y * c) for x, y in ((-0.1, 0.14), (0.1, 0.14), (0.1, -0.14), (-0.1, -0.14))]; A.face([(*v, z + 0.006) for v in P], m, (0, 0, 1)); A.face([(*P[0], z), (*P[1], z), (*P[1], z + 0.006), (*P[0], z + 0.006)], 'c-blanc', (0, 1, 0))
def affiche_pied(nom):
    """Une affiche sur son chevalet de chêne, à lire de la rue."""
    def f(A):
        w, z0, z1 = 0.26, 0.46, 1.146; image(A, nom, 2 * w, z0, z1, 0.0, 0.012); [A.bloc(-w - 0.022, w + 0.022, -0.014, 0.016, z, z + 0.022, 'chene', 'fahb') for z in (z0 - 0.022, z1)]; [A.bloc(x, x + 0.022, -0.014, 0.016, z0, z1, 'chene', 'fagd') for x in (-w - 0.022, w)]
        for g in (-1, 1): tube(A, [(g * 0.2, 0.0, z0 - 0.01), (g * 0.24, 0.1, 0.0)], 0.013, 'chene', 4)
        tube(A, [(0, -0.01, z0 + 0.3), (0, -0.24, 0.0)], 0.013, 'chene', 4)
    return f
def cadre(nom, m):
    """La même au mur, plus petite."""
    def f(A): w, h = 0.24, 0.317; A.pan(-w, w, -h, h, 0.012, (nom, (0, 0, 1, 1))); [A.bloc(-w - 0.02, w + 0.02, 0, 0.022, z, z + 0.02, m, 'fhb') for z in (-h - 0.02, h)]; [A.bloc(x, x + 0.02, 0, 0.022, -h, h, m, 'fgd') for x in (-w - 0.02, w)]
    return f
# les lampes, posées à z = 2,15 : leur fil finit au plafond de 2,95
def _fil(A, x, z, m='c-noir'): A.tour(x, 0, z, [(0.003, 0), (0.003, HAUT - 2.15 - z)], m, 3)
def globe(A): A.tour(0, 0, 0, [(0, 0), (0.09, 0.03), (0.125, 0.1), (0.1, 0.19), (0.04, 0.23)], 'lumiere', 11, k=1.9); A.tour(0, 0, 0.225, [(0.045, 0), (0.045, 0.03), (0.01, 0.045)], 'laiton', 9); _fil(A, 0, 0.26)
def anneau_(A):
    """Un cercle de lumière de 70 cm, à plat, sous trois fils."""
    n = 18; r0, r1 = 0.33, 0.36; P = lambda k, r, z: (r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z)
    for k in range(n): a = 2 * math.pi * (k + 0.5) / n; v = (math.cos(a), math.sin(a), 0); A.face([P(k, r0, 0), P(k + 1, r0, 0), P(k + 1, r1, 0), P(k, r1, 0)], 'lumiere', (0, 0, -1), k=2.5); A.face([P(k, r1, 0), P(k + 1, r1, 0), P(k + 1, r1, 0.045), P(k, r1, 0.045)], 'laiton', v); A.face([P(k, r0, 0), P(k + 1, r0, 0), P(k + 1, r0, 0.045), P(k, r0, 0.045)], 'c-blanc', (-v[0], -v[1], 0), k=1.6)
    for k in (0, 7, 13): x, y, _ = P(k, 0.345, 0); tube(A, [(x, y, 0.045), (0, 0, 0.5)], 0.003, 'c-noir', 3)
    _fil(A, 0, 0.49)


PIECES = {
    'coiffeuse': coiffeuse, 'coiffeuse-arche': coiffeuse_arche, 'coiffeuse-barbier': coiffeuse_barbier, 'outils-1': outils('c-corail', 'c-sauge'), 'outils-2': outils('c-noir', 'c-poudre', 1), 'rasage': rasage,
    'fauteuil-noir': fauteuil('c-noir'), 'fauteuil-sauge': fauteuil('c-sauge', 'c-foret', 'laiton'), 'fauteuil-cognac': fauteuil('cuir'), 'fauteuil-barbier': fauteuil_barbier('cuir'), 'fauteuil-barbier-vert': fauteuil_barbier('c-foret'),
    'bac-noir': bac('c-noir'), 'bac-sauge': bac('c-sauge'), 'casque-blanc': casque('c-blanc'), 'casque-corail': casque('c-corail'), 'chariot': chariot, 'tabouret': tabouret, 'capes': capes,
    'tete-carre': tete_carre, 'tete-boucles': tete_boucles, 'tete-chignon': tete_chignon, 'etagere': etagere, 'gamme-sauge': gamme('c-sauge', 'c-noir', 0), 'gamme-poudre': gamme('c-poudre', 'laiton', 1), 'gamme-ambre': gamme('c-ambre', 'c-noir', 2), 'socle-haut': socle(0.95), 'socle-bas': socle(0.6, 0.2),
    'enseigne': enseigne, 'enseigne-pied': enseigne_pied, 'caisse': caisse, 'banquette': banquette, 'revues': revues, 'plante-haute': CA.plante_haute, 'globe': globe, 'anneau': anneau_,
    **{'pied-' + n: affiche_pied(n) for n in AFFICHES}, **{'cadre-' + n: cadre(n, 'acajou' if n == 'soins' else 'chene') for n in AFFICHES}}


def poste(s, glace='coiffeuse', siege='fauteuil-noir', dessus='outils-1', a=0.0, d=-1.72, fond=FOND):
    """Un poste de coiffage en poses de `poser`, contre le mur du fond : sa glace, son plateau, son fauteuil tourné vers elle ; `a` (degrés) : de combien il s'en détourne."""
    return [(glace, s, fond, SOL), (dessus, s, fond, T), (siege, s, d - 0.05, SOL, 180 + a)]


SIEGES = {**{n: (0, 1) for n in ('fauteuil-noir', 'fauteuil-sauge', 'fauteuil-cognac', 'fauteuil-barbier', 'fauteuil-barbier-vert', 'bac-noir', 'bac-sauge', 'banquette')}, 'tabouret': None}      # la sonde : de quel côté on s'y assoit, à 0°
MURALES = ('coiffeuse', 'coiffeuse-arche', 'coiffeuse-barbier', 'capes', *('cadre-' + n for n in AFFICHES))  # la sonde : le dos au mur
S1, S2 = SOL + 0.95, SOL + 0.6                                                      # le dessus des deux socles
# la boutique modèle, 9,6 m : toutes les pièces y sont, c'est là que leur lumière est cuite
MODELE = [
    *poste(1.0), *poste(2.4, 'coiffeuse-arche', 'fauteuil-sauge', 'outils-2', 14), *poste(7.05, 'coiffeuse-barbier', 'fauteuil-barbier', 'rasage', 40, -1.75), ('fauteuil-cognac', 3.62, -1.75, SOL, 160), ('fauteuil-barbier-vert', 8.75, -1.3, SOL, -20), ('capes', 3.62, FOND, 1.75),
    ('bac-noir', 0.75, -0.85, SOL, 90), ('bac-sauge', 5.85, -2.2, SOL), ('casque-blanc', 2.0, -0.85, SOL, 20), ('casque-corail', 4.6, -2.65, SOL), ('chariot', 3.05, -1.25, SOL, 15), ('tabouret', 1.72, -1.7, SOL), ('banquette', 8.75, -2.66, SOL), ('revues', 8.4, -2.6, SOL + 0.43),
    ('socle-haut', 2.7, -0.42, SOL), ('tete-carre', 2.7, -0.42, S1), ('socle-bas', 3.2, -0.45, SOL), ('tete-boucles', 3.2, -0.45, S2), ('socle-haut', 3.7, -0.4, SOL), ('tete-chignon', 3.7, -0.4, S1), ('etagere', 6.05, -0.4, SOL), ('caisse', 5.0, -1.62, C), ('gamme-sauge', 4.45, -1.62, C),
    ('socle-bas', 6.85, -0.5, SOL), ('gamme-poudre', 6.85, -0.5, S2), ('socle-bas', 7.35, -0.45, SOL), ('gamme-ambre', 7.35, -0.45, S2), ('socle-bas', 9.25, -0.45, SOL), ('enseigne', 9.25, -0.45, S2), ('enseigne-pied', 8.5, -0.36, SOL), ('plante-haute', 0.4, -2.55, SOL), ('globe', 1.7, -1.7, 2.15), ('globe', 7.05, -1.7, 2.15), ('anneau', 4.9, -1.5, 2.15),
    ('pied-soins', 0.45, -0.32, SOL, 8), ('pied-outils', 1.4, -0.32, SOL), ('pied-boucles', 7.95, -0.4, SOL, -8), ('cadre-soins', 5.25, FOND, 1.7), ('cadre-outils', 6.05, FOND, 1.8), ('cadre-boucles', 8.7, FOND, 1.75)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='salon', comptoirs=(), depart=0.0, calmes=(), ton=None, bas=None, spots=True, prof=PROF, haut=HAUT):
    """La salle à ses vraies cotes, dans l'un des deux `STYLES`. `comptoirs` [(s0, s1)] : l'accueil, face à la rue, façade à 1,4 m de la vitre, dessus à `CAISSE` ; `depart` (m) : où commence le mur peint,
    lu en aller et retour ; `calmes` [(s0, s1)] : là où le mur est de carreaux unis, derrière les glaces ; `ton`, `bas` : la couleur des murs de côté et de leur soubassement ; `spots` : les réglettes du plafond."""
    if any(p for p, _ in A.de): raise SystemExit('%s : la salle se dessine avant tout le reste du dedans (son damier se cale sur la première matière)' % A.cle)
    S = STYLES[style]; s0, s1 = 0.06, A.L - 0.06; ton, bas = ton or S['ton'], bas or S['bas']; dam = S['sol'] == 'damier'; y = (haut - SOL) / HAUTEUR
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    with A.dedans():
        e = DALLE / 128 if dam else 0.6
        for r in range(math.ceil((prof - 0.07) / e - 1e-6)):
            A.part = 'sol'; b = -0.07 - e * r; a = max(-prof, b - e); s, k = s0, 0
            while s < s1 - 1e-6: f = min(s1, s + (6 if dam else 4) * e); x = (1 + r % 2) * e - CALE if dam else (r % 2) * e / 2; A.face([(s, b, SOL), (f, b, SOL), (f, a, SOL), (s, a, SOL)], S['sol'], (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f; k += 1
            if not dam: A.plat(s0, s1, a, a + 0.008, SOL + 0.0008, 'c-ivoire')
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-blanc', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True); h = SOL + (1.0 if dam else 1.2)
        for x, g in ((s0, 1), (s1, -1)): A.joue(x, -prof, -0.07, h, haut, ton, g, 0.75); A.joue(x, -prof, -0.07, SOL, h, bas, g, 1.0); b = x + g * 0.022; A.face([(b, -prof, h - 0.04), (b, -0.07, h - 0.04), (b, -0.07, h), (b, -prof, h)], S['bois'], (g, 0, 0)); A.plat(min(x, b), max(x, b), -prof, -0.07, h, S['bois'])
        bords = sorted({s0, s1, *(min(s1, max(s0, v)) for c in calmes for v in c)})
        for a, b in zip(bords, bords[1:]):
            calme = any(p <= (a + b) / 2 <= q for p, q in calmes); m0, m1 = S['calme' if calme else 'mur']; w = m1 - m0; s = a
            while s < b - 1e-6: k, v = divmod((0 if calme else depart) + s - s0, w); k, v = (k + 1, 0.0) if w - v < 1e-6 else (k, v); q = min(w - v, b - s); i, j = (v, v + q) if k % 2 == 0 else (w - v, w - v - q); A.face([(s, -prof, SOL), (s + q, -prof, SOL), (s + q, -prof, haut), (s, -prof, haut)], ('fond', ((m0 + i) / MUR, 0, (m0 + j) / MUR, y)), (0, 1, 0)); s += q
        for v in bords[1:-1]: A.bloc(v - 0.02, v + 0.02, -prof, -prof + 0.03, SOL, haut, S['bois'], 'fgd')
        if spots:
            n = max(1, round((s1 - s0) / 1.6)); p = (s1 - s0) / n
            for k in range(n): x = s0 + p * (k + 0.5); [A.plat(x - 0.09, x + 0.09, d - 0.09, d + 0.09, haut - 0.01, 'lumiere', False, k=2.6) for d in (-0.6, -1.5, -2.4)]
        for a, b in comptoirs: comptoir(A, a, b, S)
def comptoir(A, a, b, S):
    """L'accueil : au salon, une façade cannelée de plâtre rose à bouts ronds ; au barbier, des caissons d'acajou et leur barre de laiton."""
    A.part = 'comptoir'; d, f, z = -1.4, -1.82, C
    if S['bois'] == 'chene':
        r = 0.2; n = max(3, round((b - a - 2 * r) / 0.09)); w = (b - a - 2 * r) / n; bout = [(math.pi - math.pi / 2 * k / 4) for k in range(5)]; P = [(a + r + r * math.cos(t), d - r + r * math.sin(t)) for t in bout] + [(a + r + w * k, d) for k in range(1, n + 1)] + [(b - r + r * math.cos(t), d - r + r * math.sin(t)) for t in (math.pi / 2 * (1 - k / 4) for k in range(1, 5))]; P = [(a, f)] + P + [(b, f)]
        for (x0, y0), (x1, y1) in zip(P, P[1:]):
            v = np.array((y0 - y1, x1 - x0)); v = v / np.linalg.norm(v); m = ((x0 + x1) / 2 + v[0] * 0.022, (y0 + y1) / 2 + v[1] * 0.022)
            if abs(x1 - x0) < 0.12 and y0 > f + 0.02: [A.face([(p[0], p[1], SOL + 0.07), (q[0], q[1], SOL + 0.07), (q[0], q[1], z - 0.05), (p[0], p[1], z - 0.05)], 'c-poudre', (v[0] + g * v[1] * 0.6, v[1] - g * v[0] * 0.6, 0), normales=[(v[0] + e * v[1], v[1] - e * v[0], 0) for e in ((g, 0, 0, g) if g < 0 else (0, g, g, 0))]) for p, q, g in (((x0, y0), m, -0.8), (m, (x1, y1), 0.8))]
            else: A.face([(x0, y0, SOL + 0.07), (x1, y1, SOL + 0.07), (x1, y1, z - 0.05), (x0, y0, z - 0.05)], 'c-poudre', (v[0], v[1], 0))
            A.face([(x0, y0, SOL), (x1, y1, SOL), (x1, y1, SOL + 0.07), (x0, y0, SOL + 0.07)], 'c-chocolat', (v[0], v[1], 0)); u = lambda x, y: (x + v[0] * 0.03, y + v[1] * 0.03)
            A.face([(*u(x0, y0), z - 0.05), (*u(x1, y1), z - 0.05), (*u(x1, y1), z), (*u(x0, y0), z)], 'chene', (v[0], v[1], 0))
        A.plat(a, b, f, d - r, z, 'chene'); A.plat(a + r, b - r, d - r, d + 0.03, z, 'chene'); [A.face([(x, d - r, z), (*P[i], z), (*P[i + 1], z)], 'chene', (0, 0, 1), u=[0, 0.1, 0.13]) for x, I in ((a + r, range(1, 5)), (b - r, range(len(P) - 6, len(P) - 2))) for i in I]; A.pan(a, b, SOL, z, f, 'c-poudre', 1.5, dos=True)
    else:
        A.pan(a, b, SOL, SOL + 0.1, d - 0.03, 'c-noir'); n = max(1, round((b - a) / 0.62)); w = (b - a) / n; [E.panneau(A, a + w * k, a + w * (k + 1), SOL + 0.1, z - 0.05, d, 'acajou', 0.018, 0.08) for k in range(n)]; [A.joue(x, f, d, SOL, z - 0.05, 'acajou', g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z - 0.05, f, 'acajou', 1.5, dos=True)
        A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.04, z - 0.05, z, 'c-blanc', 'fgdhab', 0.8); tube(A, [(a + 0.05, d + 0.06, SOL + 0.18), (b - 0.05, d + 0.06, SOL + 0.18)], 0.018, 'laiton', 6); [A.bloc(x - 0.012, x + 0.012, d, d + 0.06, SOL + 0.17, SOL + 0.19, 'laiton', 'gdhb') for x in (a + 0.12, b - 0.12)]
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(style='salon', comptoirs=((4.2, 5.4),), calmes=((0.3, 3.1), (6.4, 7.75)))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 4.0), (5.6, 9.4)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'acajou', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'acajou', 'fab')
        for a, b in ((0.0, 0.2), (4.0, 4.2), (5.4, 5.6), (9.4, 9.6)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'acajou', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'acajou', 'fbh')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le barbier : damier, acajou, deux gros fauteuils, l'enseigne tournante en vitrine
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='barbier', depart=0.0, calmes=((0.35, 3.1),)), pieces=[
        *poste(1.05, 'coiffeuse-barbier', 'fauteuil-barbier', 'rasage', 158, -1.7), *poste(2.4, 'coiffeuse-barbier', 'fauteuil-barbier', 'rasage', 16, -1.72), ('globe', 1.7, -1.5, 2.15), ('globe', 3.9, -1.6, 2.15), ('enseigne-pied', 0.5, -0.45, SOL), ('socle-bas', 2.75, -0.42, SOL), ('gamme-ambre', 2.75, -0.42, S2), ('tabouret', 1.72, -2.2, SOL), ('cadre-soins', 0.08, -1.2, 1.75, 90), ('cadre-outils', 4.72, -1.4, 1.75, -90)]),
    # le grand salon : trois postes, l'accueil, un bac, un casque et l'attente
    'large': dict(largeur=9.6, porte=(5.0, 6.2), salle=dict(style='salon', comptoirs=((6.35, 7.65),), depart=0.0, calmes=((0.55, 4.5),)), pieces=[
        *poste(1.2, 'coiffeuse-arche', 'fauteuil-sauge', 'outils-1', -10), *poste(2.55, 'coiffeuse-arche', 'fauteuil-sauge', 'outils-2', 24), *poste(3.9, 'coiffeuse-arche', 'fauteuil-sauge', 'outils-1', 0), ('bac-sauge', 8.85, -1.5, SOL, -90), 
        ('caisse', 7.13, -1.62, C), ('gamme-poudre', 6.55, -1.6, C), ('globe', 7.0, -1.6, 2.15), ('socle-haut', 0.85, -0.42, SOL), ('tete-carre', 0.85, -0.42, S1, 14), ('etagere', 3.9, -0.4, SOL, -6),
        ('socle-haut', 8.5, -0.42, SOL), ('tete-chignon', 8.5, -0.42, S1, -14)])}
