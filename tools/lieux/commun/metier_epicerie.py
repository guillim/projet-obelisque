"""T843 (docs/lieux/devantures-hd.md, « L'épicerie ») : le dedans des primeurs, des magasins bio, des épiceries fines et des supérettes.

Même contrat que `metier_cafe.py` : un atlas, des pièces à taille réelle (`PIECES`), une salle dessinée à l'adresse (`salle`), une boutique modèle où
la lumière est cuite (`modele`). Les fruits et les légumes viennent de `fruits_peints.py` : un cageot, c'est un tas peint bombé et une dizaine de
fruits en volume dessus. Un cageot se pose sur l'étal en gradins que la salle dessine (`etals`), par `ranger`, qui connaît sa pente."""
import math, random

import numpy as np

import etalages_pres as E
import fruits_peints as F
import metier_cafe as CA
import metier_restaurant as RE
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_cafe import deux, image
from metier_restaurant import tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'epicerie', 10.8, 3.0, 2.95, 0.56, (1.08, 1.0, 0.88)      # la boutique modèle
LAMPES = [(s, -0.75, 1.9, 0.9) for s in (1.0, 2.8, 4.6, 6.4, 8.2, 9.9)] + [(s, -1.4, 2.3, 0.85) for s in (0.9, 2.7, 4.5, 6.3, 8.1, 9.9)] + [(s, -2.45, 2.6, 0.75) for s in (1.4, 4.0, 6.8, 9.4)]
MUR = 6.4                                                                            # largeur peinte du mur du fond (m)
MURS = {'primeur': (0.0, 2.4), 'fine': (2.4, 4.7), 'frais': (4.7, 6.4)}              # ce qui y est peint ; un pan plus long repart en sens inverse
COMPTOIR = CA.COMPTOIR
C, FOND, PLAT = CA.C, -PROF + 0.13, -PROF + 0.05                                                         # dessus du comptoir ; `d` du milieu de `carte` : PLAT, au ras du mur (FOND ne sert plus qu'à `MODELE` : l'y changer changerait le paquet)
CAGEOT = (0.40, 0.31, 0.105)                                                         # largeur, profondeur, hauteur d'un cageot
VOULUS = (('cageot-', 'etal', 0.015),)                                               # la sonde : un cageot penché repose sur sa tablette penchée, qui monte derrière lui ; à 1,5 cm près (il est à 7 mm)
PENTE, PAS, MARCHE = math.radians(21), 0.345, 0.225                                  # l'étal : sa pente, d'un gradin au suivant vers le fond et vers le haut
DALLE = CA.DALLE

MATIERES = {
    'laiton': ((200, 150, 78), 'brosse', 0.12, 0.34, 0.65, 3), 'chene': ((206, 162, 112), 'bois', 0.26, 0.62, 0.0, 4), 'noyer': ((112, 72, 46), 'bois', 0.26, 0.55, 0.0, 1), 'osier': ((186, 132, 76), 'tresse', 0.34, 0.8, 0.0, 7),
    'jute': ((196, 164, 116), 'toile', 0.24, 0.9, 0.0, 2), 'croute': ((198, 148, 84), 'croute', 0.24, 0.75, 0.0, 5), 'carreau': ((236, 228, 212), 'pierre', 0.09, 0.42, 0.0, 9)}
COULEURS = {
    'lumiere': (255, 246, 228), 'c-noir': (34, 32, 32), 'c-blanc': (240, 236, 226), 'c-creme': (228, 216, 192), 'c-porcelaine': (246, 243, 236, 0.3), 'c-verre': (204, 216, 214, 0.12), 'c-vert': (40, 72, 46, 0.18), 'c-ambre': (156, 86, 30, 0.18),
    'c-inox': (188, 190, 192, 0.26), 'c-huile': (196, 164, 40, 0.15), 'c-vin': (74, 32, 34), 'c-canne': (190, 128, 66), 'c-mie': (236, 198, 138), 'c-chocolat': (74, 46, 32), 'c-rouge': (184, 40, 40, 0.4), 'c-caisse': (60, 112, 70),
    'c-pate': (240, 210, 130), 'c-etiquette': (238, 228, 200), 'c-feuille': (60, 104, 48), 'c-feuille2': (112, 150, 70), 'c-terre': (188, 104, 70), 'c-sauge': (150, 172, 152, 0.4), 'c-bleu': (62, 100, 132, 0.4), 'c-comte': (168, 112, 58),
    'c-kraft': (188, 150, 104), 'c-marbre': (232, 230, 226, 0.3), 'c-jambon': (168, 88, 62), 'c-gras': (236, 214, 184), 'c-cendre': (122, 120, 116), 'c-confiture': (150, 30, 38, 0.2), 'c-orange': (226, 130, 40, 0.4), 'c-ivoire': (248, 240, 218)}
ATLAS = dict(taille=(704, 672), y0=256, libres=((512, 256, 704, 672), (0, 544, 512, 672)))

# ce qu'on lit sur les ardoises : (nom de l'espèce, mot, prix)
PRIX = (('pomme-rouge', 'POMMES', '2,90'), ('pomme-verte', 'GRANNY', '2,60'), ('orange', 'ORANGES', '2,40'), ('tomate', 'TOMATES', '3,80'), ('citron', 'CITRONS', '3,20'), ('champignon', 'PARIS', '6,50'), ('banane', 'BANANES', '1,95'), ('carotte', 'CAROTTES', '1,60'),
        ('courgette', 'COURGETTES', '2,70'), ('aubergine', 'AUBERGINES', '3,40'), ('fraise', 'FRAISES', '4,50'), ('raisin-noir', 'MUSCAT', '5,20'), ('raisin-blanc', 'RAISIN', '4,90'), ('salade', 'LAITUE', '1,20'), ('avocat', 'AVOCATS', '1,50'))
GRAINES = ('lentille', 'riz', 'haricot', 'amande', 'muesli', 'pois', 'cafe', 'pates')
ETIQUETTES = ('TOMATES', 'OLIVES', 'THON', 'POIS', 'MIEL', 'HUILE', 'CORNICHONS', 'FIGUES', 'RIZ', 'BISCUITS', 'SARDINES', 'CACAO')


# ---------------------------------------------------------------- le mur du fond
def _panier(p, R, x, y, l, c, r):
    """Une corbeille pleine, vue de face."""
    for j in range(3):
        for k in range(int(l / (1.75 * r)) - j): p.boule(x + r + 1.75 * r * k + 0.9 * r * j + R.uniform(-0.2, 0.2) * r, y + 0.1 + 0.9 * r + 0.95 * r * j, r, r * R.uniform(0.9, 1.0), 0.17 - 0.02 * j, teinte(R, c, 0.14))
    p.boite(x, x + l, y, y + 0.11, 0.24, (170, 120, 70)); p.boite(x - 0.008, x + l + 0.008, y + 0.095, y + 0.12, 0.255, (196, 144, 88)); [p.boite(x + l * k / 9, x + l * k / 9 + 0.006, y, y + 0.095, 0.247, (138, 92, 50)) for k in range(1, 9)]
def _bocal(p, R, x, y, r, h, c, papier=(238, 228, 200)):
    p.tour(x, y, [(0, r), (h * 0.72, r), (h * 0.82, r * 0.8), (h * 0.84, r * 0.8)], 0.1, teinte(R, c, 0.12)); p.tour(x, y, [(h * 0.84, r * 0.9), (h, r * 0.9)], 0.1, R.choice(((196, 156, 84), (230, 226, 214), (164, 44, 40)))); p.boite(x - r * 0.72, x + r * 0.72, y + h * 0.2, y + h * 0.56, 0.1 + r + 0.004, papier); p.boite(x - r * 0.45, x + r * 0.45, y + h * 0.36, y + h * 0.42, 0.104 + r + 0.002, tuple(v * 0.45 for v in papier))
def _flacon(p, R, x, y, r, h, c, papier=(238, 228, 200), col=(60, 30, 30)):
    p.tour(x, y, [(0, r), (h * 0.6, r), (h * 0.76, r * 0.36), (h * 0.9, r * 0.34)], 0.1, teinte(R, c, 0.1)); p.tour(x, y, [(h * 0.86, r * 0.42), (h, r * 0.42)], 0.1, col); p.boite(x - r * 0.86, x + r * 0.86, y + h * 0.16, y + h * 0.42, 0.1 + r, papier); p.boite(x - r * 0.5, x + r * 0.5, y + h * 0.28, y + h * 0.32, 0.103 + r, tuple(v * 0.5 for v in papier))
def _boite(p, R, x, y, r, h, c, clair=(240, 230, 204)):
    p.tour(x, y, [(0, r), (h, r)], 0.1, teinte(R, c, 0.08)); p.tour(x, y, [(h * 0.93, r * 1.04), (h, r * 1.04)], 0.1, (190, 188, 182)); p.boule(x, y + h * 0.52, r * 0.62, h * 0.24, 0.1 + r * 0.9, clair); p.boule(x, y + h * 0.5, r * 0.3, h * 0.12, 0.1 + r * 1.3, tuple(v * 0.6 for v in c))
def _paquet(p, R, x, y, l, h, c): p.boite(x, x + l, y, y + h, 0.14, teinte(R, c, 0.06)); p.boite(x, x + l, y + h * 0.9, y + h, 0.145, tuple(v * 0.72 for v in c)); p.boite(x + l * 0.14, x + l * 0.86, y + h * 0.5, y + h * 0.78, 0.15, (240, 232, 210)); p.boite(x + l * 0.24, x + l * 0.76, y + h * 0.61, y + h * 0.66, 0.152, tuple(v * 0.5 for v in c)); p.boule(x + l * 0.5, y + h * 0.26, l * 0.26, h * 0.13, 0.142, R.choice(((236, 190, 96), (214, 92, 54), (244, 236, 214), (128, 160, 72))))


def _mur(A):
    p = Peinture(MUR, HAUT - SOL, (704, 256), (232, 222, 200)); R = random.Random(43)
    # 1. le primeur : un rayonnage de bois clair, des corbeilles pleines, des bocaux, des jus, de l'ail en tresse
    x0, x1 = MURS['primeur']; bois = (206, 164, 114)
    p.boite(x0, x1, 0, HAUT, 0.0, (186, 144, 98)); [p.boite(x0 + 0.12 * k + 0.004, x0 + 0.12 * k + 0.116, 0, HAUT, 0.012, teinte(R, (196, 154, 106), 0.05)) for k in range(20)]
    FR = [((206, 40, 32), 0.036), ((244, 138, 26), 0.036), ((244, 206, 50), 0.032), ((132, 172, 50), 0.036), ((214, 178, 120), 0.034), ((96, 44, 92), 0.03), ((178, 116, 66), 0.03), ((226, 90, 40), 0.034)]; R.shuffle(FR)
    for i, y in enumerate((0.12, 0.62, 1.1, 1.52, 1.92, 2.3)):
        p.boite(x0, x1, y - 0.03, y, 0.27, bois); x = x0 + 0.08; j = 0
        while x < x1 - 0.12 and y < 2.2:
            if abs(x + 0.1 - (x0 + x1) / 2) < 0.12: x = (x0 + x1) / 2 + 0.05
            if i < 3: l = min(R.uniform(0.44, 0.5), (x1 - 0.06 if x > (x0 + x1) / 2 else (x0 + x1) / 2 - 0.04) - x); l > 0.2 and _panier(p, R, x, y, l, *FR[(3 * i + j) % 8]); x += l + R.uniform(0.04, 0.07)
            elif i == 3: r = R.uniform(0.036, 0.042); _flacon(p, R, x + r, y, r, 0.27, ((236, 144, 36), (196, 52, 40), (224, 196, 70), (120, 40, 66), (150, 172, 70))[(j // 3) % 5], (246, 240, 222), (240, 236, 224)); x += 2 * r + (0.012 if j % 3 < 2 else 0.05)
            else: r = R.uniform(0.042, 0.052); _bocal(p, R, x + r, y, r, R.uniform(0.17, 0.22), ((222, 156, 50), (168, 34, 40), (190, 110, 44), (110, 130, 56), (232, 190, 110))[(j // 2) % 5]); x += 2 * r + (0.012 if j % 2 == 0 else 0.045)
            j += 1
    [p.boite(x, x + 0.04, 0, 2.33, 0.275, bois) for x in (x0, (x0 + x1) / 2 - 0.02, x1 - 0.04)]
    for k in range(4): x = x0 + 0.35 + 0.57 * k; [p.boule(x + (0.03 if j % 2 else -0.03), 2.72 - 0.038 * j, 0.03, 0.027, 0.06, teinte(R, (240, 230, 214), 0.05)) for j in range(9)]; p.boite(x - 0.006, x + 0.006, 2.72, 2.85, 0.05, (196, 164, 108))
    # 2. l'épicerie fine : du noyer, des filets de laiton, conserves, bocaux, vins couchés dans le bas
    x0, x1 = MURS['fine']; noyer, creux = (138, 92, 60), (112, 78, 54); p.boite(x0, x1, 0, HAUT, 0.0, creux); p.boite(x0, x1, 2.52, HAUT, 0.26, noyer); p.boite(x0, x1, 2.5, 2.54, 0.31, (150, 102, 66)); p.boite(x0, x1, 0, 0.1, 0.26, (70, 46, 32))
    for k in range(4): a = x0 + 0.04 + 0.565 * k; p.boite(a, a + 0.525, 2.6, 2.8, 0.27, (124, 80, 52)); p.boite(a + 0.03, a + 0.495, 2.63, 2.77, 0.262, (104, 66, 43))
    for j in range(4):                                                              # le casier : des culs de bouteille
        for k in range(23): x, y = x0 + 0.08 + 0.095 * k + 0.045 * (j % 2), 0.16 + 0.095 * j; x < x1 - 0.06 and (p.boule(x, y, 0.043, 0.043, 0.13, R.choice(((46, 72, 48), (54, 44, 32), (40, 60, 44), (112, 72, 34))), 0, 0.3), p.boule(x, y, 0.022, 0.022, 0.165, R.choice(((150, 36, 44), (196, 156, 84), (50, 60, 58))), 0, 0.3))
    TONS = ((190, 52, 42), (54, 92, 120), (222, 172, 66), (92, 128, 74), (226, 214, 186), (206, 108, 50), (70, 60, 84))
    for i, y in enumerate((0.62, 1.0, 1.38, 1.76, 2.14)):
        p.boite(x0, x1, y - 0.028, y, 0.27, noyer); p.boite(x0, x1, y - 0.02, y - 0.012, 0.275, (200, 154, 86)); x = x0 + 0.07; j = 0
        while x < x1 - 0.1:
            n = R.randint(3, 5); c = TONS[(2 * i + 3 * j) % 7]
            for k in range(n):
                if x > x1 - 0.1: break
                if (i + j) % 3 == 0: r = R.uniform(0.038, 0.042); _flacon(p, R, x + r, y, r, 0.315, ((44, 70, 46), (120, 70, 28), (178, 150, 44))[(i + j) // 3 % 3], (240, 230, 204), R.choice(((150, 36, 44), (40, 38, 38)))); x += 2 * r + 0.008
                elif (i + j) % 3 == 1:
                    r = 0.045; [_boite(p, R, x + r, y + 0.115 * q, r, 0.112, c) for q in range(2 if k % 4 else R.choice((1, 2)))]; x += 2 * r + 0.006
                else: r = R.uniform(0.042, 0.05); _bocal(p, R, x + r, y, r, R.uniform(0.18, 0.21), ((168, 34, 40), (110, 130, 56), (222, 156, 50), (226, 200, 150))[(j + i) % 4]); x += 2 * r + 0.008
            x += R.uniform(0.02, 0.05); j += 1
    [p.boite(x, x + 0.045, 0, 2.52, 0.29, noyer) for x in (x0, (x0 + x1) / 2 - 0.022, x1 - 0.045)]
    # 3. le frais : une armoire froide éclairée, trois portes, jus, laits et yaourts ; des paquets au-dessus
    x0, x1 = MURS['frais']; p.boite(x0, x1, 0, HAUT, 0.0, (222, 212, 190)); p.boite(x0 + 0.02, x1 - 0.02, 0, 2.2, 0.1, (52, 56, 58)); w = (x1 - x0 - 0.1) / 3
    for a in range(3):
        u, v = x0 + 0.05 + w * a + 0.03, x0 + 0.05 + w * (a + 1) - 0.03; z, X, Y = p._zone(u, v, 0.28, 2.08); p.c[z] = lin((214, 224, 226)); p.e[z] = 0.0; p.g[z] = 1.12
        for i, y in enumerate((0.3, 0.68, 1.03, 1.38, 1.73)):
            p.boite(u, v, y - 0.018, y, 0.09, (236, 240, 240), 1.35); x = u + 0.012; j = 0; q = (i + 2 * a) % 5; c = (((240, 150, 40), (232, 200, 74), (196, 60, 50)), ((244, 242, 232), (120, 164, 198), (244, 242, 232)), ((232, 226, 214), (214, 120, 130), (150, 176, 96)), ((122, 156, 60), (166, 40, 54), (238, 178, 60)), ((250, 246, 234), (236, 208, 120), (214, 84, 60)))[q]
            while x < v - 0.06:
                k = c[(j // 3) % 3]; g = 1.3
                if q in (0, 3): r = 0.034; p.tour(x + r, y, [(0, r), (0.17, r), (0.22, r * 0.45), (0.25, r * 0.45)], 0.03, teinte(R, k, 0.05), g); p.tour(x + r, y, [(0.225, r * 0.55), (0.255, r * 0.55)], 0.032, (240, 238, 230), g); p.boite(x + 0.008, x + 2 * r - 0.008, y + 0.05, y + 0.11, 0.07, (246, 242, 228), g); x += 2 * r + 0.006
                elif q == 1: p.boite(x, x + 0.07, y, y + 0.2, 0.06, teinte(R, k, 0.03), g); p.boite(x + 0.01, x + 0.06, y + 0.2, y + 0.225, 0.06, teinte(R, (226, 226, 218), 0.03), g); p.boite(x, x + 0.07, y + 0.07, y + 0.13, 0.065, (70, 116, 160) if j % 6 < 3 else (110, 150, 80), g); x += 0.076
                else: [(p.boite(x, x + 0.075, y + 0.075 * s, y + 0.066 + 0.075 * s, 0.06, teinte(R, k, 0.04), g), p.boite(x + 0.012, x + 0.063, y + 0.018 + 0.075 * s, y + 0.045 + 0.075 * s, 0.064, tuple(255 - 0.6 * (255 - t) for t in k), g * 1.05)) for s in range(3)]; x += 0.082
                j += 1
        p.boite(v - 0.035, v - 0.02, 0.9, 1.5, 0.13, (200, 200, 198))
    p.boite(x0, x1, 2.2, 2.235, 0.27, bois); x = x0 + 0.06; j = 0
    while x < x1 - 0.2: l, h = R.uniform(0.13, 0.2), R.uniform(0.22, 0.34); _paquet(p, R, x, 2.235, l, h, ((198, 156, 100), (96, 132, 82), (206, 112, 56), (232, 222, 196), (74, 104, 126))[j % 5]); x += l + R.uniform(0.01, 0.05); j += 1
    def lampe(X, Y): return 0.78 + 0.35 * ((X > MURS['fine'][0]) & (X < MURS['fine'][1])) + 0.6 * np.exp(-((Y - 1.95) / 0.75) ** 2) * (0.85 + 0.15 * np.cos((X - 0.6) * 2 * math.pi / 1.2)) + 0.18 * np.exp(-((Y - 0.4) / 0.45) ** 2)
    A.fond(p.finir(lampe) * np.array(CHAUD))


# ---------------------------------------------------------------- les images
def _prix(i):
    mots, prix = PRIX[i][1:]
    def f(d, w, h): d.rectangle([w * 0.02, h * 0.03, w * 0.98, h * 0.97], outline=(214, 184, 134), width=5); mot(d, w * 0.5, h * 0.36, h * min(0.2, 1.22 / len(mots)), mots, (238, 236, 226), 0.16); mot(d, w * 0.5, h * 0.86, h * 0.36, prix, (250, 212, 92), 0.17)
    return f
def _graine(nom):
    """Un bac de vrac vu à travers sa vitre : des milliers de grains, chacun sa teinte."""
    l, r, e, c, f = {'lentille': (0.11, 0.0042, 1.0, (92, 104, 52), (40, 42, 22)), 'riz': (0.11, 0.0026, 2.6, (238, 228, 200), (170, 150, 112)), 'haricot': (0.13, 0.0055, 1.7, (146, 44, 38), (52, 18, 16)), 'amande': (0.16, 0.0072, 1.7, (176, 104, 54), (74, 40, 20)),
                     'muesli': (0.15, 0.0058, 1.4, (208, 160, 94), (104, 72, 38)), 'pois': (0.13, 0.0058, 1.0, (224, 178, 92), (120, 84, 36)), 'cafe': (0.13, 0.0056, 1.45, (84, 48, 28), (26, 14, 8)), 'pates': (0.17, 0.0058, 3.2, (236, 194, 98), (140, 98, 36))}[nom]
    R = random.Random(len(nom) * 7); h = l * 1.5; n = int(2.4 * l * h / (math.pi * r * r * e)); D = []
    for _ in range(n): k = teinte(R, c if nom != 'muesli' or R.random() < 0.8 else R.choice(((96, 50, 34), (240, 224, 186), (150, 40, 40))), 0.2); D.append((F.Rond(R.uniform(0, l), R.uniform(0, h), r * R.uniform(0.85, 1.1), R.uniform(0, 3.14), e, z=R.uniform(-r, r)), lambda *q, k=k: tuple(k), 0.25))
    return F.peindre(D, l, h, (32, 48), f, 1.25)
FRUITS = {'TOMATES': ((206, 44, 34), (226, 60, 40)), 'OLIVES': ((92, 116, 50), (150, 166, 80)), 'THON': ((44, 88, 126), (196, 214, 222)), 'POIS': ((70, 124, 62), (150, 190, 80)), 'MIEL': ((226, 160, 40), (250, 206, 100)), 'HUILE': ((116, 122, 48), (206, 184, 70)), 'CORNICHONS': ((58, 98, 56), (120, 150, 66)), 'FIGUES': ((104, 58, 96), (150, 96, 130)), 'RIZ': ((198, 92, 54), (246, 240, 224)), 'BISCUITS': ((206, 150, 86), (236, 196, 130)), 'SARDINES': ((206, 176, 74), (150, 170, 182)), 'CACAO': ((92, 54, 40), (150, 92, 60))}
def _etiquette(nom):
    c, k = FRUITS[nom]
    def f(d, w, h):
        d.rectangle([0, h * 0.06, w, h * 0.94], fill=(240, 230, 204)); d.rectangle([0, h * 0.62, w, h * 0.94], fill=c); d.rectangle([0, h * 0.1, w, h * 0.14], fill=c)
        if nom in ('THON', 'SARDINES'): [(d.ellipse([w * (0.2 + 0.04 * i), h * (0.2 + 0.13 * i), w * (0.68 + 0.04 * i), h * (0.32 + 0.13 * i)], fill=c if nom == 'THON' else (110, 134, 150)), d.polygon([(w * (0.66 + 0.04 * i), h * (0.26 + 0.13 * i)), (w * (0.8 + 0.04 * i), h * (0.19 + 0.13 * i)), (w * (0.8 + 0.04 * i), h * (0.33 + 0.13 * i))], fill=c if nom == 'THON' else (110, 134, 150))) for i in range(3)]
        else: [(d.ellipse([w * x - 0.11 * w, h * y - 0.11 * h, w * x + 0.11 * w, h * y + 0.11 * h], fill=tuple(int(v * 0.8) for v in k)), d.ellipse([w * x - 0.1 * w, h * y - 0.105 * h, w * x + 0.07 * w, h * y + 0.06 * h], fill=k)) for x, y in ((0.36, 0.4), (0.64, 0.4), (0.5, 0.3), (0.5, 0.48))]
        mot(d, w / 2, h * 0.84, min(h * 0.16, w * 0.88 / len(nom)), nom, (246, 238, 214), 0.18)
    return f
def _rayon(A):
    """Une tablette d'épicerie de tous les jours : trois rangs de paquets et de boîtes."""
    p = Peinture(1.2, 0.84, (128, 72), (120, 96, 70)); R = random.Random(9); T = ((206, 112, 56), (96, 132, 82), (232, 204, 120), (62, 100, 132), (184, 52, 44), (226, 214, 186), (150, 96, 60), (128, 88, 120)); j = 0
    for i, y in enumerate((0.0, 0.29, 0.57)):
        x = 0.01
        while x < 1.13:
            c = T[(j * 3 + i) % 8]; n = R.randint(2, 3)
            for _ in range(n):
                if x > 1.12: break
                if (i + j) % 3 == 0: _boite(p, R, x + 0.041, y, 0.04, 0.115, c); _boite(p, R, x + 0.041, y + 0.118, 0.04, 0.115, c); x += 0.084
                elif (i + j) % 3 == 1: _paquet(p, R, x, y, 0.1, 0.225, c); x += 0.104
                else: _bocal(p, R, x + 0.04, y, 0.039, 0.18, ((168, 34, 40), (110, 130, 56), (222, 156, 50))[j % 3]); x += 0.082
            j += 1
        p.boite(0, 1.2, y + 0.25, y + 0.285, 0.2, (206, 164, 114)); [p.boite(0.05 + 0.16 * k, 0.12 + 0.16 * k, y + 0.255, y + 0.28, 0.205, (246, 240, 220)) for k in range(8)]
    return p.finir(lambda X, Y: 1.0 + 0.35 * Y)
def _ardoise(d, w, h):
    mot(d, w / 2, h * 0.16, h * 0.066, 'DE SAISON', (246, 206, 140), 0.15); d.line([(w * 0.14, h * 0.21), (w * 0.86, h * 0.21)], fill=(214, 196, 158), width=5)
    for i, t in enumerate(('MUSCAT', 'POIRES', 'NOIX')): mot(d, w / 2, h * (0.34 + 0.12 * i), h * 0.066, t, (234, 232, 224), 0.15)
    for j in range(4):
        for k in range(4 - j): x, y = w * (0.5 + 0.11 * (k - (3 - j) / 2)), h * (0.75 + 0.052 * j); d.ellipse([x - w * 0.055, y - w * 0.055, x + w * 0.055, y + w * 0.055], fill=(142, 92, 156), outline=(222, 200, 226), width=4)
    d.line([(w * 0.5, h * 0.72), (w * 0.53, h * 0.67)], fill=(150, 176, 96), width=9); d.ellipse([w * 0.54, h * 0.665, w * 0.74, h * 0.72], fill=(120, 156, 78))
def _carte(d, w, h):
    d.rectangle([w * 0.03, h * 0.04, w * 0.97, h * 0.96], outline=(206, 180, 130), width=5); mot(d, w * 0.5, h * 0.27, h * 0.14, 'À LA COUPE', (246, 218, 152), 0.14)
    for i, t in enumerate(('COMTÉ', 'TOMME', 'JAMBON SEC')): mot(d, w * 0.5, h * (0.48 + 0.19 * i), h * 0.105, t, (238, 236, 228), 0.15)
def _cadran(d, w, h):
    d.ellipse([w * 0.02, h * 0.02, w * 0.98, h * 0.98], fill=(248, 244, 232)); c = (40, 36, 34)
    for k in range(20): t = 2 * math.pi * k / 20; d.line([(w * (0.5 + q * math.sin(t)), h * (0.5 - q * math.cos(t))) for q in (0.36 if k % 5 else 0.3, 0.44)], fill=c, width=5 if k % 5 else 9)
    d.line([(w * 0.42, h * 0.6), (w * 0.72, h * 0.24)], fill=(190, 40, 36), width=9); d.ellipse([w * 0.45, h * 0.45, w * 0.55, h * 0.55], fill=c)


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A


def peindre(A):
    """Les images et les motifs du métier, dans une palette ou un atelier."""
    Q = A.palettes[A.pal] if isinstance(A, Atelier) else A; [Q.mat.setdefault(a, Q.mat[b]) for a, b in (('hetre', 'chene'), ('bois', 'chene'), ('vert', 'noyer'))]      # les noms qu'emploient les pièces d'ailleurs
    for n, m in (('c-verre', 0.35), ('c-vert', 0.1), ('c-ambre', 0.1), ('c-huile', 0.1), ('c-inox', 0.75)): x, l, y, long, _ = Q.mat[n]; Q.mat[n] = (x, l, y, long, True); Q.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)       # ceux-là renvoient la rue
    R = random.Random(4); CA._colonnes(Q, 'carreau', [z for k in range(19) for c in [teinte(R, (176, 108, 80) if k % 2 else (240, 226, 202), 0.08)] for z in ((DALLE * k, DALLE * (k + 1), c), (DALLE * k, DALLE * k + 1, (150, 134, 116)))])
    _mur(Q); T = {n: (F.espece(n)[0], 0.55) for n in F.ESPECES}; ex = lambda n, v, r: T.__setitem__(n, (v, r))
    b = [feuille(36, 24, (38, 41, 42), _prix(i)) * 1.5 for i in range(len(PRIX))]; ex('prix', np.concatenate([np.concatenate(b[k:k + 5], 1) for k in (0, 5, 10)]), 0.95)
    b = [_graine(n) for n in GRAINES]; ex('graines', np.concatenate([np.concatenate(b[:4], 1), np.concatenate(b[4:], 1)]), 0.6)
    b = [feuille(32, 32, (240, 230, 204), _etiquette(n)) * 1.05 for n in ETIQUETTES]; ex('etiquettes', np.concatenate([np.concatenate(b[k:k + 4], 1) for k in (0, 4, 8)]), 0.6)
    ex('rayon', _rayon(Q), 0.7); ex('ardoise', feuille(64, 104, (38, 41, 42), _ardoise) * 1.35, 0.95); ex('carte', feuille(88, 56, (36, 40, 40), _carte) * 1.4, 0.95); ex('cadran', feuille(44, 44, (188, 190, 192), _cadran) * 1.15, 0.4)
    for n in ORDRE: Q.tuile(n, *T.pop(n))
    if T: raise SystemExit('images sans place dans ORDRE : ' + ', '.join(T))
ORDRE = ('ardoise', 'graines', 'etiquettes', 'salade', 'prix', 'pomme-rouge', 'pomme-verte', 'champignon', 'citron', 'raisin-noir', 'cadran', 'rayon', 'orange', 'tomate', 'raisin-blanc', 'avocat', 'fraise', 'carotte', 'courgette', 'aubergine', 'banane', 'carte')      # par étagères : l'ordre fait tenir l'atlas


# ---------------------------------------------------------------- les fruits et les légumes, en tas
_LU = {}
def lu(nom):
    if nom not in _LU: _LU[nom] = F.espece(nom)[1:]
    return _LU[nom]
def incline(t, o=(0, 0, 0)):
    """Le repère d'un plan penché vers la rue de `t` : x à droite, y vers le haut du plan, z au-dessus."""
    c, s = math.cos(t), math.sin(t); return lambda x, y, z: (o[0] + x, o[1] - y * c + z * s, o[2] + y * s + z * c)
def tourne(M, x0, y0, z0, a, e=1.0): c, s = math.cos(a), math.sin(a); return lambda x, y, z: M(x0 + (x * c - y * s) * e, y0 + (x * s + y * c) * e, z0 + z * e)
def nappe(A, nom, M, w, p, haut, R):
    """Le dessus du tas : l'image de l'espèce, à plat sur une bosse ; elle repart en miroir, sans raccord."""
    l, h, _ = lu(nom); X, Y = [[a] + [v for v in np.arange(o, b, m) if a + 0.02 < v < b - 0.02] + [b] for a, b, m, o in ((-w, w, l, -w + R.uniform(0.3, 0.7) * l), (0, p, h, R.uniform(0.3, 0.7) * h))]
    def bouts(V): return [(a + (b - a) * k / n, a + (b - a) * (k + 1) / n) for a, b in zip(V, V[1:]) for n in [max(1, round((b - a) / 0.15))] for k in range(n)]
    ox, oy = X[1] if len(X) > 2 else X[0], Y[1] if len(Y) > 2 else Y[0]
    def uv(v, m, o, c): k = math.floor((c - o) / m); f = (v - o) / m - k; return 1 - f if k % 2 else f
    n = np.array(M(0, 0, 1)) - M(0, 0, 0)
    for x0, x1 in bouts(X):
        for y0, y1 in bouts(Y): cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; F.quad(A, [M(x, y, haut(x, y)) for x, y in q], nom, [(uv(x, l, ox, cx), uv(y, h, oy, cy)) for x, y in q], n)
def tas(A, nom, M, w, p, haut, R, n, long=0.13, cran=4, m=8, taille=(0.93, 1.05), biais=0.12):
    """`n` fruits en volume sur la bosse, serrés comme on les range : d'abord ceux du bord, qui font la silhouette."""
    l, h, S = lu(nom); f = S[0]; rond = isinstance(f, F.Rond); r = f.r if rond else float(np.max(f.rayons)); lx = 2 * r * f.etire if rond else float(np.ptp(f.fil[:, 0])) + r * 0.6; ly = 2 * r if rond else 2 * r * 0.98; P = []
    if rond: bx, by = lx / 2 + 0.004, r * 0.8
    else: t = np.gradient(f.fil, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; ray = np.asarray(f.rayons); bx, by = [float(np.max(np.abs(f.fil[:, i] - f.fil[:, i].mean()) + ray * np.abs(t[:, 1 - i]))) for i in (0, 1)]; bx += biais * by      # ce qu'il tient de place, tourné : rien ne passe à travers le bois
    ny = max(1, int((2 * 0 + p + 0.35 * r) / (ly * (0.87 if rond else 0.95))))
    for j in range(ny):
        y = p * (j + 0.5) / ny; dec = lx / 2 if j % 2 else 0; k = max(1, int((2 * w + 0.25 * r) / lx)); k -= 1 if j % 2 and k > 2 else 0
        for i in range(k): x = (i - (k - 1) / 2) * (min(2 * w / k, lx * 1.08)); P.append((x + R.uniform(-0.1, 0.1) * r + (0 if rond or k > 1 else R.uniform(-1, 1) * max(0, w - lx / 2)), y + R.uniform(-0.12, 0.12) * r, j))
    P.sort(key=lambda q: (q[2] > 0, abs(q[2] - (ny - 1) * 0.7) + R.uniform(0, 1.6) - 0.7 * (abs(q[0]) > w * 0.6)))
    for x, y, j in P[:n]:
        f = S[R.randrange(len(S))]; e = R.uniform(*taille); a = R.uniform(-0.55, 0.55) if rond else R.uniform(-biais, biais); q, v = max(0.0, w - bx * e), min(p / 2, by * e); x, y = min(q, max(-q, x)), min(p - v, max(v, y)); dx, dy = [(haut(x + u, y + v) - haut(x - u, y - v)) / 0.04 for u, v in ((0.02, 0), (0, 0.02))]
        B = tourne(M, x, y, haut(x, y) + (0.22 if rond else 0.42) * r + R.uniform(0, 0.2) * r, a, e); F.volume(A, nom, f, l, h, lambda u, v, z, B=B, dx=dx, dy=dy, a=a: B(u, v, z + 0.8 * (u * (dx * math.cos(a) + dy * math.sin(a)) + v * (dy * math.cos(a) - dx * math.sin(a)))), m, 0.32, cran=cran)


def etiquette_prix(A, nom, M, x, y, z, l=0.13):
    """La petite ardoise de l'espèce, accrochée au bord avant de son cageot (`z`), droite et un peu penchée en arrière : un tiers dépasse."""
    i = [q[0] for q in PRIX].index(nom); c, r = i % 5, 2 - i // 5; h = l * 0.68; o = np.array(M(x, y, z)); g = lambda u, v, e=0.0: (o[0] + u, o[1] + 0.22 * (0.66 * h - v) - e, o[2] + v - 0.66 * h); A.face([g(-l / 2, 0), g(l / 2, 0), g(l / 2, h), g(-l / 2, h)], ('prix', (c / 5, r / 3, (c + 1) / 5, (r + 1) / 3)), (0, 1, 0.2)); A.face([g(-l / 2, h), g(l / 2, h), g(l / 2, h, 0.006), g(-l / 2, h, 0.006)], 'chene', (0, 0, 1))
GARNI = {'pomme-rouge': 12, 'pomme-verte': 12, 'orange': 10, 'tomate': 12, 'citron': 10, 'champignon': 20, 'banane': 8, 'carotte': 12, 'courgette': 9, 'aubergine': 8, 'raisin-noir': 6, 'raisin-blanc': 6, 'salade': 6, 'avocat': 10}
BOIS = {'orange': 'c-caisse', 'courgette': 'c-caisse', 'banane': 'c-bleu', 'raisin-blanc': 'c-bleu', 'aubergine': 'c-caisse', 'fraise': 'c-ivoire'}      # les cageots de couleur ; les autres sont en bois
def caisse(A, M, W, D, H, m, lattes=True):
    """Le cageot ouvert : deux lattes devant avec leur jour, les côtés, les tasseaux d'angle, l'épaisseur du bord."""
    w, e = W / 2, 0.009; f = lambda P, mat, n, k=None: A.face([M(*q) for q in P], mat, np.array(M(*n)) - M(0, 0, 0), k=k); a, b = H * 0.46, H * 0.54
    f([(-w, 0, 0), (w, 0, 0), (w, 0, a), (-w, 0, a)], m, (0, -1, 0)); f([(-w, 0, b), (w, 0, b), (w, 0, H), (-w, 0, H)], m, (0, -1, 0)); f([(-w, 0.004, a), (w, 0.004, a), (w, 0.004, b), (-w, 0.004, b)], 'c-chocolat', (0, -1, 0))
    f([(-w, 0, H), (w, 0, H), (w, e, H), (-w, e, H)], m, (0, 0, 1)); f([(-w, D - e, H), (w, D - e, H), (w, D, H), (-w, D, H)], m, (0, 0, 1)); f([(-w, D - e, H * 0.4), (w, D - e, H * 0.4), (w, D - e, H), (-w, D - e, H)], m, (0, -1, 0))
    for g in (-1, 1): f([(g * w, 0, 0), (g * w, D, 0), (g * w, D, H), (g * w, 0, H)], m, (g, 0, 0)); f([(g * w, 0, H), (g * w, D, H), (g * (w - e), D, H), (g * (w - e), 0, H)], m, (0, 0, 1)); f([(g * (w - e), e, H * 0.4), (g * (w - e), D, H * 0.4), (g * (w - e), D, H), (g * (w - e), e, H)], m, (-g, 0, 0)); f([(g * w, -0.004, 0), (g * (w - 0.026), -0.004, 0), (g * (w - 0.026), -0.004, H + 0.012), (g * w, -0.004, H + 0.012)], 'chene', (0, -1, 0))
def cageot(nom):
    """Un cageot de 40 × 31 cm posé sur l'étal, plein de `nom`, et son ardoise. Le milieu de son bord avant est en (0, 0, 0)."""
    def f(A):
        R = random.Random(sum(map(ord, nom))); W, D, H = CAGEOT; M = incline(PENTE); w, e = W / 2 - 0.009, 0.009; caisse(A, M, W, D, H, BOIS.get(nom, 'chene')); b = 0.05 if nom not in ('salade', 'fraise') else 0.03
        haut = lambda x, y: H * 0.72 + b * (1 - min(1, abs(x) / w) ** 2.4) * (0.35 + 0.65 * math.sin(math.pi * min(1, max(0, y / D)) ** 0.9)) + 0.02 * y / D; G = lambda x, y, z: M(x, y + e, z)
        if nom == 'fraise': barquettes(A, G, w, D - 2 * e, H, R)
        else: nappe(A, nom, G, w, D - 2 * e, haut, R); tas(A, nom, G, w - 0.004, D - 2 * e, haut, R, GARNI[nom], cran=5 if nom in ('banane', 'aubergine') else 4, m={'champignon': 6, 'salade': 12}.get(nom, 8), taille=(0.8, 0.96) if nom == 'salade' else (0.86, 1.16) if nom == 'champignon' else (0.93, 1.05))
        etiquette_prix(A, nom, M, R.uniform(-0.06, 0.06), -0.008, H)
    return f
def barquettes(A, M, w, p, H, R):
    """Six barquettes de fraises : la petite boîte claire, le dôme peint, quelques fraises qui dépassent."""
    l, h, S = lu('fraise'); n = np.array(M(0, 0, 1)) - M(0, 0, 0); lx, ly = 2 * w / 3, p / 2
    for i in range(3):
        for j in range(2):
            x, y, z = -w + lx * (i + 0.5), ly * (j + 0.5), H * 0.95; a, b = lx / 2 - 0.004, ly / 2 - 0.004; c = [(x - a, y - b), (x + a, y - b), (x + a, y + b), (x - a, y + b)]; g = R.random() < 0.5; t = [(0, 0), (1, 0), (1, 1), (0, 1)]; t = t if g else [(1 - u, v) for u, v in t]; m = (x, y, z + 0.032)
            for k in range(4): q = (k + 1) % 4; F.tri(A, [M(*c[k], z), M(*c[q], z), M(*m)], 'fraise', [t[k], t[q], (0.5, 0.5)], n); A.face([M(*c[k], H * 0.4), M(*c[q], H * 0.4), M(*c[q], z + 0.004), M(*c[k], z + 0.004)], 'c-porcelaine', np.array(M(((0, 1, 0, -1)[k]), (-1, 0, 1, 0)[k], 0)) - M(0, 0, 0))
            for _ in range(3): f = S[R.randrange(len(S))]; F.volume(A, 'fraise', f, l, h, tourne(M, x + R.uniform(-0.6, 0.6) * a, y + R.uniform(-0.55, 0.5) * b, z + 0.026, R.uniform(-0.8, 0.8), 1.12), cran=3)


def corbeille(nom, n, r=0.2, h=0.14):
    """Une corbeille d'osier ronde, à poser sur une table ou un comptoir."""
    def f(A):
        R = random.Random(n); E.corbeille(A, 0, 0, 0, r, h, 'osier', 14); M = incline(0.16, (0, 0.0, 0)); l, hh, S = lu(nom); q = r * 0.86; haut = lambda x, y: h * 0.78 + 0.055 * (1 - min(1, math.hypot(x, y) / q) ** 2); t = [2 * math.pi * k / 10 for k in range(10)]
        for a, b in zip(t, t[1:] + t[:1]): F.tri(A, [(0, 0, h * 0.78 + 0.055), *[(q * math.cos(x), q * math.sin(x), h * 0.8) for x in (a, b)]], nom, [(0.5, 0.5), *[(0.5 + 0.49 * math.cos(x), 0.5 - 0.49 * math.sin(x)) for x in (a, b)]], (0, 0, 1))
        K = [(0, 0)] + [(q * 0.62 * math.cos(x + 0.3), q * 0.62 * math.sin(x + 0.3)) for x in t[::2]] + [(q * 0.72 * math.cos(x), q * 0.72 * math.sin(x)) for x in (3.6, 4.2, 4.8, 5.4)]
        for x, y in K[:n]: g = S[R.randrange(len(S))]; F.volume(A, nom, g, l, hh, tourne(M, x, y, haut(x, y) + 0.012, R.uniform(-0.5, 0.5)), 8, cran=5)
    return f
def sac(graine, mat='jute'):
    """Un sac de jute au bord roulé, plein de grains, sa main de bois plantée dedans."""
    def f(A):
        i = GRAINES.index(graine); c, r = i % 4, 1 - i // 4; R = random.Random(i); n = 14; prof = [(0.17, 0), (0.2, 0.06), (0.205, 0.26), (0.185, 0.38), (0.2, 0.405), (0.215, 0.39), (0.21, 0.35)]; A.tour(0, 0, 0, prof[:5], mat, n, rangs=True); A.tour(0, 0, 0, [(0.212, 0.35), (0.218, 0.385), (0.2, 0.41), (0.178, 0.385)], mat, n, rangs=True)
        t = [2 * math.pi * k / n for k in range(n)]; uv = lambda u, v: ((c + 0.5 + 0.46 * u) / 4, (r + 0.5 + 0.46 * v) / 2); H = [(0.18, 0.375), (0.1, 0.415), (0, 0.43)]
        for a, b in zip(t, t[1:] + t[:1]):
            for (r0, h0), (r1, h1) in zip(H, H[1:]): P = [(q * math.cos(x), q * math.sin(x), z) for q, z, x in ((r0, h0, a), (r0, h0, b), (r1, h1, b), (r1, h1, a))]; C_ = [uv(p[0] / 0.18, -p[1] / 0.18) for p in P]; F.tri(A, P[:3], 'graines', C_[:3], (0, 0, 1)); r1 and F.tri(A, [P[0], P[2], P[3]], 'graines', [C_[0], C_[2], C_[3]], (0, 0, 1))
        tube(A, [(0.07, 0.02, 0.43), (0.15, 0.05, 0.53)], 0.011, 'c-canne', 5); A.fuseau((-0.01, -0.012, 0.415), (0.075, 0.022, 0.437), 0.034, 'c-canne', 6, 3, 0.7, 0.6)
    return f
def vrac(A):
    """Le meuble à vrac, 0,98 m : deux rangs de quatre silos vitrés dans un châssis de bois, leur bec, leur poignée ; à poser sur un socle ou un comptoir."""
    w, p, l = 0.49, 0.14, 0.225; A.bloc(-w, w, -p, p, 0, 0.04, 'chene', 'fgdh'); A.bloc(-w, w, -p, p, 0.86, 0.9, 'chene', 'fgdh'); [A.bloc(x - 0.018, x + 0.018, -p, p, 0.04, 0.86, 'chene', 'fgd') for x in (-w + 0.018, 0, w - 0.018)]; A.pan(-w, w, 0.04, 0.86, -p + 0.01, 'c-chocolat'); A.bloc(-w, w, -p, p - 0.02, 0.44, 0.465, 'chene', 'fh')
    for k in range(8):
        i, j = k % 4, k // 4; x = -w + 0.036 + (l + 0.005) * i + (0.008 if i > 1 else 0) + l / 2 - 0.002; z = 0.465 if j else 0.04; c, r = k % 4, 1 - k // 4; a = l / 2 - 0.006; y = p - 0.03; h = 0.375; q = 0.62 + 0.09 * ((k * 3) % 4)                # `q` : jusqu'où le silo est plein
        A.pan(x - a, x + a, z + 0.13, z + h, y - 0.012, 'c-creme', k=0.9); A.face([(x - a, y, z + 0.13), (x + a, y, z + 0.13), (x + a, y, z + 0.13 + (h - 0.13) * q), (x - a, y, z + 0.13 + (h - 0.13) * q)], ('graines', (c / 4 + 0.008, r / 2 + 0.01, (c + 1) / 4 - 0.008, (r + 1) / 2 - 0.01)), (0, 1, 0))
        [A.pan(x + g * a - 0.004, x + g * a + 0.004, z + 0.02, z + h, y + 0.003, 'c-verre') for g in (-1, 1)]; A.pan(x - a, x + a, z + h - 0.012, z + h, y + 0.003, 'c-verre')
        A.face([(x - a, y, z + 0.13), (x + a, y, z + 0.13), (x + 0.045, y + 0.035, z + 0.05), (x - 0.045, y + 0.035, z + 0.05)], ('graines', (c / 4 + 0.03, r / 2 + 0.05, (c + 1) / 4 - 0.03, r / 2 + 0.2)), (0, 1, -0.3)); A.bloc(x - 0.047, x + 0.047, y - 0.02, y + 0.04, z + 0.022, z + 0.05, 'c-inox', 'fgdh'); A.bloc(x - 0.03, x + 0.03, y + 0.04, y + 0.058, z + 0.03, z + 0.042, 'c-noir', 'fgdh')
        A.pan(x - 0.05, x + 0.05, z + 0.3, z + 0.345, y + 0.005, ('c-ivoire', 'c-etiquette')[k % 2]); A.pan(x - 0.036, x + 0.036, z + 0.316, z + 0.326, y + 0.0065, 'c-chocolat')
def balance_pendue(A):
    """La balance à cadran et son plateau, pendue au plafond, à poser à z = 1,95."""
    CA.fil(A, 0.12, 'c-noir', 0.006); r, n = 0.13, 14; A.part = 'cadran'; t = [2 * math.pi * k / n for k in range(n)]
    for g in (1, -1): [F.tri(A, [(0, 0.032 * g, 0), *[(r * math.cos(x) * g, 0.032 * g, r * math.sin(x)) for x in (a, b)]], 'cadran', [(0.5, 0.5), *[(0.5 + 0.49 * math.cos(x), 0.5 + 0.49 * math.sin(x)) for x in (a, b)]], (0, g, 0)) for a, b in zip(t, t[1:] + t[:1])]
    [A.face([(q * math.cos(x), y, q * math.sin(x)) for q, y, x in ((r, -0.032, a), (r + 0.01, 0.036, a), (r + 0.01, 0.036, b), (r, -0.032, b))], 'c-rouge', (math.cos(a) + math.cos(b), 0, math.sin(a) + math.sin(b))) for a, b in zip(t, t[1:] + t[:1])]
    A.tour(0, 0, -0.17, [(0.006, 0), (0.006, 0.05)], 'c-inox', 4); [tube(A, [(0, 0, -0.16), (0.16 * math.cos(x), 0.16 * math.sin(x), -0.45)], 0.0035, 'c-inox', 3) for x in (0.5, 2.6, 4.7)]; A.tour(0, 0, -0.5, [(0.03, 0), (0.14, 0.025), (0.17, 0.055), (0.163, 0.055), (0.13, 0.03), (0, 0.012)], 'c-inox', 14)
def balance(A):
    """La balance du comptoir : plateau d'inox, écran sur son mât, tourné vers le client."""
    A.bloc(-0.16, 0.16, -0.14, 0.14, 0.0, 0.1, 'c-ivoire', 'fgdah'); A.bloc(-0.13, 0.13, 0.14, 0.145, 0.035, 0.075, 'c-noir', 'f'); A.bloc(-0.18, 0.18, -0.15, 0.15, 0.1, 0.115, 'c-inox', 'fgdah'); A.bloc(-0.015, 0.015, -0.17, -0.14, 0.0, 0.42, 'c-cendre', 'fgd')
    A.bloc(-0.13, 0.13, -0.18, -0.13, 0.36, 0.5, 'c-ivoire', 'fgdah'); A.pan(-0.115, 0.115, 0.385, 0.485, -0.128, 'c-noir'); [A.pan(-0.09 + 0.05 * k, -0.06 + 0.05 * k, 0.42, 0.455, -0.1265, 'c-feuille2', k=1.8) for k in range(4) if k != 1]
    nom = 'tomate'; l, h, S = lu(nom); [F.volume(A, nom, S[k], l, h, tourne(incline(0.25), x, y, 0.135, 0.3 * k)) for k, (x, y) in enumerate(((-0.06, 0.02), (0.02, -0.03), (0.075, 0.035)))]


# ---------------------------------------------------------------- l'épicerie fine
def papier(A, s, d, z, r, h0, h1, nom, n=10, tour=2 * math.pi, a0=-math.pi / 2):
    """L'étiquette imprimée autour d'une boîte ou d'un bocal, son image vers la rue (et, faite deux fois, vers la salle)."""
    i = ETIQUETTES.index(nom); c, q = i % 4, 2 - i // 4
    for k in range(n): a, b = [math.pi - tour * (k + e) / n for e in (0, 1)]; f = 2 * k / n; f -= int(f + 1e-9); u0, u1 = f, f + 2 / n; A.face([(s + r * math.cos(x), d + r * math.sin(x), z + y) for x, y in ((a, h0), (b, h0), (b, h1), (a, h1))], ('etiquettes', ((c + 0.02 + 0.96 * u0) / 4, (q + 0.02) / 3, (c + 0.02 + 0.96 * u1) / 4, (q + 0.98) / 3)), (math.cos((a + b) / 2), math.sin((a + b) / 2), 0))
def boite(A, s, d, z, r, h, nom, n=10): papier(A, s, d, z, r, 0, h * 0.95, nom, n); A.tour(s, d, z + h * 0.94, [(r * 1.03, 0), (r * 1.03, h * 0.06), (0, h * 0.045)], 'c-inox', n)
def conserves(nom, autre):
    """Une pyramide de six boîtes, chacune un peu tournée, à poser sur une table."""
    def f(A):
        R = random.Random(len(nom)); r, h = 0.05, 0.115
        for j, k in ((0, 3), (1, 2), (2, 1)):
            for i in range(k): boite(A, (i - (k - 1) / 2) * 0.108 + R.uniform(-0.003, 0.003), R.uniform(-0.006, 0.006), j * h, r, h, autre if j == 2 else nom)
    return f
def bocal(A, s, d, z, r, h, c, nom=None, chapeau='laiton', n=8):
    A.tour(s, d, z, [(r, 0), (r, h * 0.7), (r * 0.82, h * 0.82)], c, n); nom and papier(A, s, d, z, r * 1.012, h * 0.16, h * 0.62, nom, n); A.tour(s, d, z + h * 0.82, [(r * 0.88, 0), (r * 0.88, h * 0.17), (0, h * 0.18)], chapeau, n)
def confitures(A):
    """Sept bocaux sur deux rangs : confitures, miel, cornichons."""
    for x, y, r, h, c, n, t in ((-0.24, -0.05, 0.05, 0.19, 'c-feuille2', 'CORNICHONS', 'c-caisse'), (-0.12, -0.05, 0.05, 0.19, 'c-feuille2', 'CORNICHONS', 'c-caisse'), (0.01, -0.05, 0.048, 0.165, 'c-huile', 'MIEL', 'laiton'), (0.13, -0.055, 0.048, 0.165, 'c-huile', 'MIEL', 'laiton'), (-0.17, 0.065, 0.044, 0.115, 'c-confiture', 'FIGUES', 'c-ivoire'), (-0.06, 0.07, 0.044, 0.115, 'c-confiture', 'FIGUES', 'c-ivoire'), (0.08, 0.06, 0.044, 0.115, 'c-orange', None, 'c-rouge')): bocal(A, x, y, 0, r, h, c, n, t)
def huiles(A):
    """Des huiles d'olive : deux bidons et trois bouteilles."""
    for x, y, m in ((-0.2, -0.02, 'c-caisse'), (-0.07, 0.01, 'c-feuille2')):
        A.bloc(x - 0.055, x + 0.055, y - 0.035, y + 0.035, 0, 0.21, m, 'fgdah'); [A.face([(x - g * 0.05, y + g * 0.0365, 0.03), (x + g * 0.05, y + g * 0.0365, 0.03), (x + g * 0.05, y + g * 0.0365, 0.17), (x - g * 0.05, y + g * 0.0365, 0.17)], ('etiquettes', (0.255, 0.34, 0.495, 0.66)), (0, g, 0)) for g in (1, -1)]; A.tour(x + 0.025, y, 0.21, [(0.013, 0), (0.013, 0.02), (0, 0.021)], 'c-inox', 7)
    for x, y, r, h, c in ((0.05, 0.0, 0.034, 0.29, 'c-huile'), (0.135, -0.03, 0.036, 0.31, 'c-vert'), (0.215, 0.01, 0.033, 0.27, 'c-huile')): RE.bouteille(A, x, y, 0, r, h, c, ('c-ivoire', 'c-etiquette', 'c-porcelaine')[int(x * 10) % 3], 'c-noir', 12, True)
def caisse_vin(A):
    """Une caisse de bois et ses six bouteilles debout."""
    W, D, H = 0.33, 0.24, 0.17; caisse(A, lambda x, y, z: (x, D / 2 - y, z), W, D, H, 'chene'); [RE.bouteille(A, -0.1 + 0.1 * i, 0.052 - 0.104 * j, 0.012, 0.039, R_, ('c-vert', 'c-vin', 'c-vert', 'c-ambre', 'c-vert', 'c-vin')[i + 3 * j], ('c-etiquette', 'c-ivoire')[(i + j) % 2], ('c-confiture', 'laiton', 'c-noir')[(i + j) % 3], 9, True) for i in range(3) for j in range(2) for R_ in [0.315 + 0.012 * ((i * 2 + j) % 3)]]
def meule(A, s, d, z, r, h, croute, pate, coupe=None, n=14, bombe=0.12):
    """Un fromage rond ; `coupe` (début, angle en degrés) : la part qui manque laisse voir la pâte."""
    a0 = math.radians(sum(coupe)) if coupe else 0.0; a1 = a0 + 2 * math.pi - (math.radians(coupe[1]) if coupe else 0); m = max(4, round(n * (a1 - a0) / (2 * math.pi))); T_ = [a0 + (a1 - a0) * k / m for k in range(m + 1)]; b = bombe * h; q = lambda t, x, y: (s + x * math.cos(t), d + x * math.sin(t), z + y); u = [(t - a0) * r for t in T_]
    for i in range(m):
        t, v = T_[i], T_[i + 1]; c = (t + v) / 2; N_ = (math.cos(c), math.sin(c), 0); U = [u[i], u[i + 1], u[i + 1], u[i]] if A.mat[croute][3] else None
        A.face([q(t, r, 0), q(v, r, 0), q(v, r, h - b), q(t, r, h - b)], croute, N_, normales=[(math.cos(x), math.sin(x), 0) for x in (t, v, v, t)], u=U); A.face([q(t, r, h - b), q(v, r, h - b), q(v, r - b, h), q(t, r - b, h)], croute, (N_[0], N_[1], 1), u=U); A.face([q(t, r - b, h), q(v, r - b, h), (s, d, z + h)], croute, (0, 0, 1), u=[u[i], u[i + 1], (u[i] + u[i + 1]) / 2] if U else None)
    if coupe:
        for t, g in ((a0, -1), (a1, 1)): n_ = (-g * math.sin(t), g * math.cos(t), 0); A.face([q(t, 0, 0.004), q(t, r - b * 0.7, 0.004), q(t, r - b * 0.7, h - b * 0.7), q(t, 0, h - b * 0.4)], pate, n_); A.face([q(t, r - b * 0.7, 0), q(t, r, 0), q(t, r, h - b), q(t, r - b * 0.7, h - b * 0.7)], croute, n_)
def part(A, s, d, z, r, h, a, o, croute, pate):
    """Une pointe de fromage, la pâte vers la rue."""
    m = 3; T_ = [a + o * (k / m - 0.5) for k in range(m + 1)]; q = lambda t, x, y: (s + x * math.cos(t), d + x * math.sin(t), z + y); A.face([q(T_[0], 0, 0), q(T_[0], r, 0), q(T_[0], r, h), q(T_[0], 0, h)], pate, (math.sin(T_[0]), -math.cos(T_[0]), 0)); A.face([q(T_[-1], 0, 0), q(T_[-1], r, 0), q(T_[-1], r, h), q(T_[-1], 0, h)], pate, (-math.sin(T_[-1]), math.cos(T_[-1]), 0))
    for t, v in zip(T_, T_[1:]): c = (t + v) / 2; A.face([q(t, r, 0), q(v, r, 0), q(v, r, h), q(t, r, h)], croute, (math.cos(c), math.sin(c), 0)); A.face([q(t, 0, h), q(t, r, h), q(v, r, h)], croute, (0, 0, 1), u=[0, r, r] if A.mat[croute][3] else None)
def fanion(A, s, d, z, l=0.06): A.face([(s - l / 2, d, z), (s + l / 2, d, z), (s + l / 2, d - 0.012, z + 0.042), (s - l / 2, d - 0.012, z + 0.042)], 'c-ivoire', (0, 1, 0.3)); [A.face([(s - l * a, d + 0.001 - 0.012 * (h + 0.0) / 0.042, z + h), (s + l * b, d + 0.001 - 0.012 * h / 0.042, z + h), (s + l * b, d + 0.001 - 0.012 * (h + 0.007) / 0.042, z + h + 0.007), (s - l * a, d + 0.001 - 0.012 * (h + 0.007) / 0.042, z + h + 0.007)], 'c-chocolat', (0, 1, 0.3)) for a, b, h in ((0.36, 0.3, 0.024), (0.3, 0.05, 0.01))]
def vitrine(A):
    """La vitrine à la coupe, 1,7 m, à poser au sol : fromages et charcuterie sur le marbre, un second rang sur une tablette de verre."""
    w, p, z0 = 0.85, 0.34, 0.78; R = random.Random(8); A.bloc(-w, w, -p, p, 0.08, z0 - 0.04, 'noyer', 'gda'); A.pan(-w, w, 0.0, 0.08, p - 0.03, 'c-noir'); n = 3; e = 2 * w / n; [E.panneau(A, -w + e * k, -w + e * (k + 1), 0.08, z0 - 0.04, p, 'noyer', 0.016, 0.055) for k in range(n)]; A.bloc(-w - 0.015, w + 0.015, -p, p + 0.02, z0 - 0.04, z0, 'c-marbre', 'fgdah', 0.5)
    for x in (-w + 0.01, w - 0.01): tube(A, [(x, p - 0.01, z0), (x, p - 0.03, z0 + 0.32), (x, p - 0.13, z0 + 0.46), (x, -p + 0.01, z0 + 0.46), (x, -p + 0.01, z0)], 0.009, 'laiton', 4)
    for y, z in ((p - 0.13, z0 + 0.46), (-p + 0.01, z0 + 0.46), (p - 0.01, z0 + 0.012)): tube(A, [(-w, y, z), (w, y, z)], 0.009, 'laiton', 4)
    A.bloc(-w + 0.02, w - 0.02, -p + 0.02, -0.04, z0 + 0.235, z0 + 0.245, 'c-verre', 'fh'); b, h = z0 + 0.002, z0 + 0.247; y = 0.12
    meule(A, -0.62, y - 0.02, b, 0.165, 0.1, 'c-comte', 'c-pate', (40, 85)); fanion(A, -0.62, 0.3, b); meule(A, -0.27, y + 0.02, b, 0.12, 0.055, 'c-ivoire', 'c-pate', (55, 50), 14, 0.2); meule(A, -0.02, y, b, 0.085, 0.075, 'c-cendre', 'c-ivoire', (50, 70), 12); fanion(A, -0.26, 0.31, b); fanion(A, 0.0, 0.31, b)
    for k in range(4): x = 0.17 + 0.075 * (k % 2) + 0.01 * (k // 2); A.tour(x, y + 0.1 - 0.09 * (k // 2), b, [(0.032, 0), (0.032, 0.036), (0.026, 0.046), (0, 0.047)], ('c-ivoire', 'c-gras', 'c-cendre', 'c-ivoire')[k], 8, demi=True)
    part(A, 0.4, 0.02, b, 0.2, 0.09, 0.95, 0.5, 'c-comte', 'c-pate'); part(A, 0.58, 0.0, b, 0.2, 0.07, 1.25, 0.45, 'croute', 'c-gras'); fanion(A, 0.47, 0.31, b)
    A.bloc(0.66, 0.82, -0.08, 0.26, b, b + 0.012, 'chene', 'fgdh')
    for k in range(9): A.face([(0.675 + 0.0 * k, 0.25 - 0.034 * k, b + 0.014), (0.805, 0.25 - 0.034 * k + R.uniform(-0.01, 0.01), b + 0.014), (0.795, 0.2 - 0.034 * k, b + 0.036), (0.685, 0.2 - 0.034 * k, b + 0.036)], ('c-jambon', 'c-confiture', 'c-jambon')[k % 3], (0, 0.5, 1)); A.face([(0.675, 0.253 - 0.034 * k, b + 0.0142), (0.805, 0.253 - 0.034 * k, b + 0.0142), (0.805, 0.24 - 0.034 * k, b + 0.021), (0.675, 0.24 - 0.034 * k, b + 0.021)], 'c-gras', (0, 0.5, 1))
    for x, r, hh, c, q in ((-0.66, 0.12, 0.09, 'croute', None), (-0.38, 0.115, 0.07, 'c-comte', (60, 60)), (-0.1, 0.105, 0.085, 'c-orange', (70, 45)), (0.16, 0.1, 0.05, 'c-ivoire', None)): meule(A, x, -0.18, h, r, hh, c, 'c-pate', q, 10)
    for k in range(4): A.fuseau((0.36 + 0.11 * k, -0.26, h + 0.026), (0.38 + 0.11 * k + R.uniform(-0.01, 0.01), -0.07, h + 0.026), 0.027, ('c-jambon', 'c-gras')[k % 2], 6, 3, 1.0, 0.45)
def jambons(A):
    """Une barre de laiton pendue au plafond, 1,3 m : trois jambons secs, cinq saucissons. À poser à z = 1,95."""
    y = 0.42; tube(A, [(-0.65, 0, y), (0.65, 0, y)], 0.012, 'laiton', 6); [A.tour(x, 0, y, [(0.007, 0), (0.007, HAUT - 1.95 - y)], 'laiton', 5) for x in (-0.55, 0.55)]
    for x, k, a in ((-0.48, 1.0, 0.2), (-0.02, 0.94, -0.3), (0.42, 1.04, 0.5)):
        S = [(0.0, 0.0, 0.0, 0.0), (0.03, 0.055, 0.045, 0.0), (0.1, 0.1, 0.07, 0.008), (0.2, 0.108, 0.075, 0.012), (0.3, 0.078, 0.058, 0.0), (0.38, 0.043, 0.036, -0.012), (0.47, 0.024, 0.024, -0.02), (0.52, 0.03, 0.026, -0.022)]; n = 10; z = y - 0.6; c, s = math.cos(a), math.sin(a); f = lambda i, t: (x + (S[i][3] + S[i][1] * math.cos(t)) * k * c - S[i][2] * math.sin(t) * k * s, (S[i][3] + S[i][1] * math.cos(t)) * k * s + S[i][2] * math.sin(t) * k * c, z + S[i][0] * k)
        for i in range(len(S) - 1):
            for j in range(n):
                t, v = 2 * math.pi * j / n, 2 * math.pi * (j + 1) / n; m = (t + v) / 2; P = [f(i, t), f(i, v), f(i + 1, v), f(i + 1, t)]; N_ = lambda t: (math.cos(t + a), math.sin(t + a), (-0.9, -0.4, 0, 0.2, 0.3, 0.2, 0)[i]); P = P[1:] if i == 0 else P; NN = [N_(t), N_(v), N_(v), N_(t)]; A.face(P, 'c-gras' if i in (1, 2) and 2 <= j <= 6 else 'c-jambon', N_(m), normales=NN[1:] if i == 0 else NN)
        tube(A, [f(6, 0), (x, 0, y)], 0.004, 'c-ivoire', 3)
    for i, x in enumerate((-0.28, -0.21, 0.17, 0.235, 0.61)): h = 0.27 + 0.03 * (i % 3); z = y - 0.09 - h; A.tour(x, 0.0, z, [(0.004, 0), (0.027, 0.025), (0.028, h - 0.05), (0.005, h)], ('c-gras', 'c-jambon', 'c-gras', 'c-cendre', 'c-jambon')[i], 7); tube(A, [(x, 0, z + h - 0.005), (x, 0, y)], 0.003, 'c-ivoire', 3)
def trancheuse(A):
    """La trancheuse rouge, son disque et son chariot, à poser sur le comptoir."""
    A.bloc(-0.24, 0.24, -0.15, 0.15, 0.025, 0.075, 'c-rouge', 'fgdah'); A.moulure(-0.24, 0.24, [(0.15, 0.075), (0.13, 0.1), (-0.13, 0.1)], 'c-rouge'); [A.tour(x, y, 0, [(0.02, 0), (0.016, 0.025)], 'c-noir', 6) for x in (-0.2, 0.2) for y in (-0.11, 0.11)]
    n, r, x0, z = 16, 0.135, 0.05, 0.245; q = lambda R_, t, y: (x0 + R_ * math.cos(t), y, z + R_ * math.sin(t)); T_ = [2 * math.pi * k / n for k in range(n + 1)]
    for a, b in zip(T_, T_[1:]):
        for g, y in ((1, 0.012), (-1, -0.012)): A.face([q(r, a, 0), q(r, b, 0), q(0.09, b, y), q(0.09, a, y)], 'c-inox', (0, g, 0)); A.face([q(0.09, a, y), q(0.09, b, y), q(0, a, y * 1.7)], 'c-rouge' if g > 0 else 'c-inox', (0, g, 0))
    [A.face([q(0.137, a, -0.045), q(0.137, b, -0.045), q(0.152, b, -0.012), q(0.152, a, -0.012)], 'c-rouge', (math.cos(a), 0, math.sin(a))) for a, b in zip(T_[2:9], T_[3:10])]
    A.bloc(0.02, 0.08, -0.09, -0.035, 0.1, 0.27, 'c-rouge', 'fgdh'); A.bloc(-0.22, -0.02, 0.04, 0.13, 0.13, 0.142, 'c-inox', 'fgdah'); A.bloc(-0.19, -0.17, 0.05, 0.12, 0.1, 0.13, 'c-inox', 'fgd'); A.fuseau((-0.2, 0.085, 0.19), (0.0, 0.085, 0.19), 0.047, 'c-jambon', 9, 4, 1.0, 0.7); tube(A, [(0.24, 0.0, 0.08), (0.29, 0.0, 0.08)], 0.01, 'c-inox', 5); [tube(A, [(0.29, 0, 0.08), (0.29 + 0.0, 0.07 * math.cos(t), 0.08 + 0.07 * math.sin(t))], 0.006, 'c-inox', 3) for t in (0.5, 2.6, 4.7)]
def gondole(A):
    """Une gondole de 1,24 m, 1,12 m de haut : trois rangs de paquets, d'autres debout dessus. À poser au sol, face à la rue."""
    w, p = 0.62, 0.2; R = random.Random(6); [A.bloc(x - 0.012, x + 0.012, -p, p, 0, 1.06, 'chene', 'fgda') for x in (-w, w)]; A.bloc(-w, w, -p, p, 1.04, 1.075, 'chene', 'fah'); A.pan(-w, w, 0, 0.1, p - 0.03, 'c-noir'); A.bloc(-w, w, -p, p, 0.1, 0.135, 'chene', 'f')
    for g in (1, -1): A.face([(-g * w, g * (p - 0.045), 0.135), (g * w, g * (p - 0.045), 0.135), (g * w, g * (p - 0.045), 1.04), (-g * w, g * (p - 0.045), 1.04)], ('rayon', (0, 0, 1, 1)), (0, g, 0))
    for z in (0.402, 0.71): A.bloc(-w, w, p - 0.05, p, z, z + 0.036, 'chene', 'fhb'); [A.pan(-0.52 + 0.2 * k + R.uniform(-0.02, 0.02), -0.44 + 0.2 * k, z + 0.006, z + 0.03, p + 0.002, ('c-ivoire', 'c-ivoire', 'c-orange')[(k + int(z * 10)) % 3]) for k in range(6)]
    for k, (x, m) in enumerate(((-0.5, 'c-kraft'), (-0.36, 'c-kraft'), (-0.22, 'c-sauge'))): l, h = 0.058, 0.2 + 0.012 * k; y = 0.03 * (-1) ** k; A.bloc(x - l, x + l, y - 0.04, y + 0.04, 1.075, 1.075 + h * 0.86, m, 'fagd'); [A.face([(x - l, y + g * 0.04, 1.075 + h * 0.86), (x + l, y + g * 0.04, 1.075 + h * 0.86), (x + l, y, 1.075 + h), (x - l, y, 1.075 + h)], m, (0, g, 0.4)) for g in (1, -1)]; i = (8, 9, 11)[k]; A.face([(x - 0.04, y + 0.0415, 1.105), (x + 0.04, y + 0.0415, 1.105), (x + 0.04, y + 0.0415, 1.2), (x - 0.04, y + 0.0415, 1.2)], ('etiquettes', ((i % 4 + 0.02) / 4, 0.007, (i % 4 + 0.98) / 4, 0.326)), (0, 1, 0))
    [boite(A, x, y, 1.075 + z, 0.043, 0.11, n) for x, y, z, n in ((0.02, 0.0, 0, 'THON'), (0.12, 0.02, 0, 'THON'), (0.07, 0.01, 0.11, 'THON'), (0.29, 0.0, 0, 'POIS'), (0.39, -0.02, 0, 'POIS'), (0.5, 0.01, 0, 'TOMATES'))]
def herbes(A):
    """Trois pots d'herbes : basilic, persil, menthe."""
    R = random.Random(5)
    for i, x in enumerate((-0.15, 0.0, 0.15)):
        CA.pot(A, x, 0, 0, 0.058, 0.1, 'c-terre'); n = (11, 12, 11)[i]
        for k in range(n): a = 2.4 * k; q = (k + 0.5) / n; r = 0.05 * math.sqrt(q); z = 0.1 + 0.11 * (1 - q) + R.uniform(0, 0.025); b = (x + r * math.cos(a), r * math.sin(a), z); CA.feuille_(A, b, (b[0] + math.cos(a), b[1] + math.sin(a), z + R.uniform(0.1, 0.9)), R.uniform(0.062, 0.085), (0.052, 0.036, 0.044)[i], ('c-feuille2', 'c-feuille', 'c-feuille2')[(i + k) % 3])


# `chevalet`, `carte`, `cone` et `abat-jour` sont ceux du café : l'atlas d'ici leur donne d'autres mots et d'autres couleurs
PIECES = {**{'cageot-' + n: cageot(n) for n in F.ESPECES}, 'corbeille-pommes': corbeille('pomme-verte', 9), 'corbeille-citrons': corbeille('citron', 8), 'sac-lentilles': sac('lentille'), 'sac-haricots': sac('haricot'), 'sac-riz': sac('riz'), 'vrac': vrac, 'balance-pendue': balance_pendue, 'balance': balance, 'herbes': herbes,
          'conserves-tomates': conserves('TOMATES', 'TOMATES'), 'conserves-sardines': conserves('SARDINES', 'OLIVES'), 'confitures': confitures, 'huiles': huiles, 'caisse-vin': caisse_vin, 'vitrine-coupe': vitrine, 'jambons': jambons, 'trancheuse': trancheuse, 'gondole': gondole,
          'chevalet': CA.chevalet, 'carte': CA.carte, 'cone': CA.cone, 'abat-jour': CA.paille}


# ---------------------------------------------------------------- l'adresse
def ranger(a, d, z, *rangs, pas=0.412):
    """Des cageots sur un étal qui commence à `a` : un rang d'espèces par gradin, le plus près de la rue d'abord ; None laisse la place."""
    q = lambda j: (d - PAS * j - 0.012 * math.sin(PENTE), z + MARCHE * j + 0.012); return [('cageot-' + n, a + pas * (i + 0.5), *q(j)) for j, r in enumerate(rangs) for i, n in enumerate(r) if n]
def etal(A, a, b, d, z, rangs=2, m='chene'):
    """L'étal en gradins, de `a` à `b` : tablettes penchées à rebord, jupe de lames, joues ; `d`, `z` : le pied du premier cageot."""
    c, s = math.cos(PENTE), math.sin(PENTE); l = PAS / c; A.part = 'etal'; f = d + 0.03; A.bloc(a, b, d - PAS * rangs, f, SOL, z - 0.055, m, 'gd'); n = max(2, round((b - a) / 0.24)); w = (b - a) / n; R = random.Random(int(a * 10)); fin = d - PAS * rangs
    for k in range(n): A.part = 'etal%d' % (k % 5); u = R.uniform(0, 3); A.face([(a + w * k + 0.004, f, SOL + 0.05), (a + w * (k + 1) - 0.004, f, SOL + 0.05), (a + w * (k + 1) - 0.004, f, z - 0.055), (a + w * k + 0.004, f, z - 0.055)], m, (0, 1, 0), u=[u, u, u + 0.4, u + 0.4])
    A.pan(a, b, SOL, z - 0.055, f - 0.01, 'c-chocolat'); A.part = 'etal'
    for j in range(rangs):
        y, h = d - PAS * j, z + MARCHE * j; t = h + PAS * math.tan(PENTE); A.face([(a, y + 0.01, h), (b, y + 0.01, h), (b, y - PAS, t), (a, y - PAS, t)], m, (0, s, c), 1.2); A.bloc(a, b, y + 0.008, y + 0.03, h - 0.055, h + 0.015, m, 'fagdh', 1.2)
        for x, g in ((a, -1), (b, 1)): A.face([(x, y + 0.01, h - 0.055), (x, y - PAS, h - 0.055), (x, y - PAS, t), (x, y + 0.01, h)], m, (g, 0, 0)); j and A.pan(a, b, t - MARCHE - 0.02, h - 0.05, y + 0.006, m) if g > 0 else None
    A.pan(a, b, SOL, t, fin, m, dos=True)
def table(A, a, b, d0, d1, h, m='noyer'):
    """Une table d'épicier : plateau épais, tablier, quatre pieds, une tablette basse."""
    A.part = 'table'; z = SOL + h; A.bloc(a, b, d0, d1, z - 0.035, z, m, 'fagdh', 0.8); A.bloc(a + 0.05, b - 0.05, d0 + 0.05, d1 - 0.05, z - 0.13, z - 0.035, m, 'fgda'); [A.bloc(x, x + 0.06, y, y + 0.06, SOL, z - 0.13, m, 'fgda') for x in (a + 0.05, b - 0.11) for y in (d0 + 0.05, d1 - 0.11)]; A.bloc(a + 0.05, b - 0.05, d0 + 0.05, d1 - 0.05, SOL + 0.14, SOL + 0.165, m, 'fhgd', 0.8)
def salle(A, comptoir=None, facade='chene', dessus='c-marbre', murs=(), ton='c-creme', lambris=('chene', 0.95), sol='carreau', etals=(), tables=(), cotes=(), prof=PROF, haut=HAUT):
    """La salle à ses vraies cotes, au choix de l'adresse :
    `comptoir` (s0, s1), sa `facade` ('chene' : tasseaux clairs ; 'zinc' : panneaux de noyer à filet de laiton) et son `dessus` ('c-marbre', 'chene' ou 'noyer') ;
    `murs` : ce qui est peint au fond, [(s0, s1, 'primeur' | 'fine' | 'frais', départ en m)], le reste est nu, de la couleur `ton`, à garnir ; `lambris` (matière, hauteur) ou None ;
    `sol` : 'carreau' (damier de terre cuite), 'chene' ou 'noyer' (lames) ; `etals` [(s0, s1, d, z, gradins)] : ce que `ranger` garnit ; `tables` [(s0, s1, d0, d1, hauteur, matière)] ;
    `cotes` [('g' | 'd', d0, d1, morceau, départ en m)] : des rayonnages peints sur un mur de côté, qui sinon reste nu."""
    CA.salle(A, comptoir, facade, dessus, murs, ton, lambris, sol, prof=prof, haut=haut, peints=(MUR, MURS, {'primeur': 'chene', 'fine': 'noyer', 'frais': 'chene'}))      # le sol, les murs et le comptoir du café, avec les peintures d'ici
    with A.dedans():
        [etal(A, *e) for e in etals]; [table(A, *t) for t in tables]; A.part = 'cote'
        for c, d0, d1, nom, dep in cotes:
            g = 1 if c == 'g' else -1; x = 0.06 if g > 0 else A.L - 0.06; y = x + g * 0.036; m0 = MURS[nom][0] + dep; m = {'primeur': 'chene', 'fine': 'noyer', 'frais': 'chene'}[nom]
            A.face([(y, d0, SOL), (y, d1, SOL), (y, d1, haut), (y, d0, haut)], ('fond', (m0 / MUR, 0, (m0 + d1 - d0) / MUR, (haut - SOL) / (HAUT - SOL))), (g, 0, 0)); A.bloc(min(x, x + g * 0.06), max(x, x + g * 0.06), d1, d1 + 0.05, SOL, haut, m, 'f' + ('d' if g > 0 else 'g'), 1.2)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)


# la boutique modèle, 10,8 m : toutes les pièces y sont, c'est là que leur lumière est cuite
ETAL = (0.3, 4.05, -0.22, 0.5, 2)
TABLE = 0.62                                                                         # la table d'épicier près de la glace
T = SOL + TABLE
SALLE = dict(comptoir=(4.4, 10.4), murs=((0.06, 2.46, 'primeur'),), etals=(ETAL,), tables=((4.4, 6.4, -1.0, -0.3, TABLE), (8.45, 10.2, -1.0, -0.3, TABLE)))
MURALES = ('carte',)  # la sonde : le dos au mur
MODELE = [
    *ranger(0.33, -0.22, 0.5, ('orange', 'salade', 'pomme-rouge', 'citron', 'fraise', 'tomate', 'aubergine', 'champignon', 'raisin-noir'), ('banane', 'pomme-verte', 'carotte', 'avocat', 'raisin-blanc', 'courgette')),
    ('conserves-tomates', 4.65, -0.6, T), ('huiles', 5.15, -0.55, T), ('confitures', 5.75, -0.6, T), ('conserves-sardines', 6.2, -0.6, T), ('vitrine-coupe', 7.4, -0.75, SOL), ('jambons', 7.4, -0.8, 1.95), ('caisse-vin', 8.75, -0.6, T), ('corbeille-pommes', 9.2, -0.6, T), ('corbeille-citrons', 9.65, -0.6, T), ('herbes', 10.0, -0.8, T),
    ('vrac', 5.0, -1.85, C), ('balance', 5.9, -1.85, C), ('trancheuse', 6.8, -1.9, C), ('balance-pendue', 4.2, -1.1, 1.95), ('gondole', 1.0, -1.7, SOL), ('sac-lentilles', 2.1, -1.35, SOL), ('sac-haricots', 2.65, -1.4, SOL), ('sac-riz', 3.2, -1.35, SOL), ('chevalet', 3.8, -1.45, SOL),
    ('cone', 1.2, -0.8, 1.95), ('abat-jour', 3.0, -0.8, 1.95), ('cone', 5.3, -0.8, 1.95), ('cone', 9.4, -0.8, 1.95), ('carte', 5.6, FOND, 2.0)]


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, [*LAMPES, (7.4, -0.5, 1.2, 0.3)], AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.55), (6.95, L - 0.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'chene', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.62, 2.69, 'chene', 'fab')
        for a, b in ((0.0, 0.2), (2.05, 2.12), (3.85, 3.92), (5.5, 5.64), (6.86, 7.0), (8.8, 8.87), (L - 0.2, L)): A.bloc(a, b, -0.07, 0.1, SOL, 2.69, 'chene', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh'); A.face([(0, 0.15, 3.4), (L, 0.15, 3.4), (L, 1.2, 3.18), (0, 1.2, 3.18)], 'chene', (0, 0, 1)); A.pan(0, L, 2.76, 3.18, 1.2, 'chene')
    A.cuire(PROF, HAUT); return A


# les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le primeur bio : bois clair, terre cuite, un étal de quatorze cageots, le vrac et la balance au fond
    'etroite': dict(largeur=4.7, porte=(3.45, 4.5), salle=dict(comptoir=(0.5, 3.0), murs=((0.06, 2.46, 'primeur'), (2.46, 4.16, 'frais')), etals=((0.24, 3.16, -0.2, 0.5, 2),), cotes=(('g', -PROF, -1.15, 'fine', 0.0), ('d', -PROF, -1.15, 'primeur', 0.0))), pieces=[
        *ranger(0.26, -0.2, 0.5, ('orange', 'salade', 'pomme-rouge', 'citron', 'fraise', 'aubergine', 'tomate'), ('banane', 'pomme-verte', 'carotte', 'avocat', 'raisin-blanc', 'courgette', 'raisin-noir')),
        ('vrac', 1.1, -1.85, C), ('balance', 2.2, -1.8, C), ('balance-pendue', 2.45, -0.95, 1.95), ('sac-lentilles', 4.3, -1.75, SOL), ('cone', 0.9, -0.75, 1.95)]),
    # l'épicerie fine : noyer et laiton, vitrine à la coupe, jambons, pyramides de conserves, huiles et vins
    'large': dict(largeur=10.6, porte=(0.45, 1.6), salle=dict(comptoir=(6.3, 9.6), facade='zinc', sol='noyer', lambris=('noyer', 0.95), murs=((0.06, 2.36, 'fine'), (2.36, 4.06, 'frais'), (5.6, 7.9, 'fine', 1.15), (7.9, 10.3, 'primeur')), tables=((2.0, 3.9, -0.95, -0.28, TABLE), (6.9, 8.5, -0.95, -0.28, TABLE)), cotes=(('g', -PROF, -1.15, 'fine', 0.0), ('d', -PROF, -0.95, 'primeur', 0.0))), pieces=[
        ('huiles', 2.35, -0.55, T), ('conserves-tomates', 2.9, -0.6, T, 5), ('caisse-vin', 3.5, -0.6, T, 6), ('vitrine-coupe', 5.2, -0.75, SOL), ('jambons', 6.7, -0.9, 1.95), ('corbeille-citrons', 7.3, -0.6, T), ('conserves-sardines', 8.0, -0.6, T, -5),
        ('balance', 8.4, -1.85, C), ('chevalet', 9.5, -0.6, SOL, 10), ('cone', 7.6, -0.75, 1.95), ('carte', 4.85, PLAT, 1.55)]),
}
