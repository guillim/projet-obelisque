"""T1062 (docs/lieux/devantures-hd.md, « Les métiers du lot C ») : le dedans d'un magasin de meubles, de literie, de rideaux et de tapis, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Trois murs dans le même atlas (`STYLES`) : `salon` (enduit chaud, niches et objets), `nuit` (lambris bleu, linge plié) et `etoffes`
(casiers de rouleaux jusqu'au plafond). La lumière et l'encombrement disent lequel : canapé et chaises, lit et matelas en coupe, tentures et rouleaux."""
import math, random, sys

import numpy as np
from PIL import Image, ImageDraw

import etalages_pres as E
import metier_cafe as CA
import metier_hotel as HO
import salle_commune as SC
from devanture_pres import Atelier, Palette, Peinture, lin
from etalages_pres import SOL, teinte
from metier_bijoux import anneaux, tube
from metier_hotel import mou
from salle_commune import drape, rouleau

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'maison', 11.0, 3.0, 2.95, 0.56, (1.08, 1.0, 0.89)
LAMPES = [(0.9 + 1.7 * k, -0.45, 2.6, 0.9) for k in range(int(L / 1.7))] + [(1.6 + 2.2 * k, -1.5, 2.5, 1.2) for k in range(int(L / 2.2))] + [(0.8 + 1.8 * k, -2.35, 2.7, 0.9) for k in range(int(L / 1.8))]
MUR, HAUTEUR, FOND, PART = 8.28, HAUT - SOL, -PROF + 0.004, 2.76
TABLE, BUFFET, CHEVET, COMPTOIR = SOL + 0.74, SOL + 0.78, SOL + 0.46, SOL + 0.96        # les dessus où l'on pose
STYLES = {'salon': dict(sol=('chene', 'lames', 0.17), mur=(0.02, PART - 0.02)), 'nuit': dict(sol=('pin', 'lames', 0.22), mur=(PART + 0.02, 2 * PART - 0.02)), 'etoffes': dict(sol=('noyer', 'lames', 0.12), mur=(2 * PART + 0.02, MUR - 0.02))}

MATIERES = {
    'chene': ((196, 152, 102), 'bois', 0.2, 0.6, 0.0, 5), 'noyer': ((112, 70, 44), 'bois', 0.26, 0.55, 0.0, 4), 'pin': ((214, 190, 156), 'bois', 0.12, 0.7, 0.0, 6), 'bouclette': ((226, 214, 192), 'croute', 0.09, 0.97, 0.0, 7),
    'sapin': ((46, 88, 76), 'toile', 0.1, 0.95, 0.0, 6), 'terre': ((190, 92, 58), 'toile', 0.09, 0.95, 0.0, 8), 'raye': ((236, 226, 206), 'toile', 0.05, 0.95, 0.0, 9), 'berbere': ((236, 226, 206), 'tresse', 0.05, 0.97, 0.0, 10)}
COULEURS = {'lumiere': (255, 242, 216), 'c-noir': (36, 34, 36), 'c-blanc': (246, 243, 235), 'c-lin': (222, 206, 178), 'c-bleu': (88, 118, 142), 'c-nuit': (40, 54, 78), 'c-ciel': (178, 200, 212), 'c-rose': (218, 158, 144), 'c-ocre': (214, 160, 76), 'c-sauge': (142, 160, 128), 'c-prune': (106, 52, 72), 'c-carton': (188, 154, 112), 'c-laiton': (196, 152, 84, 0.55),
            'c-terre': (182, 98, 66), 'c-feuille': (74, 108, 62), 'c-feuille2': (112, 146, 78), 'c-chocolat': (86, 58, 40), 'c-vin': (52, 36, 28), 'c-mousse': (240, 218, 130), 'c-latex': (236, 236, 226), 'c-ressort': (150, 156, 164, 0.5), 'c-gris': (128, 128, 126), 'c-ivoire': (238, 228, 206), 'c-verre': (196, 214, 212, 0.45)}
ETOFFES = ((186, 62, 52), (214, 116, 62), (226, 176, 84), (236, 222, 190), (150, 168, 122), (56, 104, 88), (92, 138, 156), (44, 66, 104), (120, 66, 92), (206, 148, 142), (104, 74, 56), (232, 232, 226))


# ---------------------------------------------------------------- les images
def tapis(l=112, h=160, bleu=False):
    """Un tapis noué à la main, vu de face : médaillons losangés, bordure à dents, teintes qui varient d'une nouée à l'autre."""
    Y, X = np.mgrid[0:h, 0:l]; u, v = abs(X - l / 2 + 0.5) / (l / 2), (Y + 0.5) / h; R = np.random.default_rng(4); C = np.zeros((h, l, 3)); C[:] = lin((150, 44, 40)); dans = lambda m, c: C.__setitem__(m, lin(c))
    for k in range(3):
        q = u * 0.62 * l + abs(v - (0.24 + 0.26 * k)) * h * 0.62
        for r, c in ((21, (232, 206, 160)), (18, (34, 54, 86)), (12, (214, 140, 66)), (8, (232, 206, 160)), (4, (150, 44, 40))): dans(q < r, c)
    b = np.minimum(np.minimum(X, l - 1 - X), np.minimum(Y, h - 1 - Y)); dans(b < 15, (232, 206, 160)); dans(b < 14, (34, 54, 86)); dans((b >= 4) & (b < 12) & (((X // 4 + Y // 4) % 3) == 0), (214, 140, 66)); dans(b < 3, (150, 44, 40)); dans((Y < 3) | (Y >= h - 3), (236, 226, 204))
    if bleu:                                                                       # le second : champ écru à losanges en quinconce, bordure sable
        C[:] = lin((228, 214, 188)); q = abs((X / 24 + 0.5) % 1 - 0.5) + abs((Y / 34) % 1 - 0.5); dans(q < 0.42, (52, 92, 104)); dans(q < 0.3, (228, 214, 188)); dans(q < 0.2, (196, 110, 78)); dans(q < 0.09, (52, 92, 104)); dans(b < 12, (52, 92, 104)); dans(b < 10, (222, 196, 150)); dans((b >= 3) & (b < 8) & ((X + Y) % 9 < 4), (150, 74, 56)); dans(b < 2, (52, 92, 104))
    return C * (1 + 0.12 * R.standard_normal((h, l, 1)) * 0.6 + 0.08 * np.sin(Y / 2.3)[..., None]) * 1.2
def fleurs(n=72):
    """Un imprimé : branches et fleurs sur fond écru, raccordé."""
    im = Image.new('RGB', (n * 4,) * 2, (240, 230, 208)); d = ImageDraw.Draw(im); R = random.Random(8)
    for _ in range(13):
        x, y, r, a = R.uniform(0, n * 4), R.uniform(0, n * 4), R.uniform(15, 25), R.uniform(0, 6)
        for ox in (-n * 4, 0, n * 4):
            for oy in (-n * 4, 0, n * 4):
                X, Y = x + ox, y + oy; d.line([(X, Y), (X + 50 * math.cos(a), Y + 50 * math.sin(a))], (92, 122, 84), 5); [d.ellipse([X + 34 * math.cos(a + g) - 9, Y + 34 * math.sin(a + g) - 6, X + 34 * math.cos(a + g) + 9, Y + 34 * math.sin(a + g) + 6], (112, 146, 100)) for g in (-0.5, 0.5)]
                [d.ellipse([X + r * 0.6 * math.cos(q) - r * 0.45, Y + r * 0.6 * math.sin(q) - r * 0.45, X + r * 0.6 * math.cos(q) + r * 0.45, Y + r * 0.6 * math.sin(q) + r * 0.45], (206, 92, 76) if r > 20 else (78, 106, 142)) for q in (0, 1.26, 2.51, 3.77, 5.03)]; d.ellipse([X - 5, Y - 5, X + 5, Y + 5], (240, 200, 110))
    return Atelier.image(im.resize((n, n), Image.LANCZOS)) * 1.15
def reflet(n=72):
    """Ce que montre le miroir rond : la salle claire, une fenêtre, un trait de lumière."""
    Y, X = np.mgrid[0:n, 0:n] / n; C = np.ones((n, n, 3)) * lin((176, 174, 164)); C *= (0.55 + 0.7 * (1 - Y))[..., None]; m = (abs(X - 0.63) < 0.15) & (Y > 0.18) & (Y < 0.72) & (abs(X - 0.63) > 0.012) & (abs(Y - 0.42) > 0.012); C[m] = lin((236, 242, 246)) * 1.5; C[(X + 0.6 * Y > 0.52) & (X + 0.6 * Y < 0.6)] *= 1.35; C[Y > 0.82] = lin((150, 116, 80)); return C
def cannage(n=48):
    im = Image.new('RGB', (n * 4,) * 2, (112, 74, 44)); d = ImageDraw.Draw(im); q = n * 4 // 6
    for k in range(-1, 8): [d.line(P, (228, 194, 138), 7) for P in (((q * k, 0), (q * k, n * 4)), ((0, q * k), (n * 4, q * k)))]; d.line([(q * k - n * 4, 0), (q * k, n * 4)], (212, 174, 118), 6); d.line([(q * k + q, 0), (q * k + q - n * 4, n * 4)], (212, 174, 118), 6)
    return Atelier.image(im.resize((n, n), Image.LANCZOS)) * 1.1


def _mur(A):
    """Trois murs de 2,76 m bout à bout : `salon`, `nuit`, `etoffes`."""
    p = Peinture(MUR, HAUTEUR, (704, 256), (222, 206, 182)); R = random.Random(31); halos = []; W = PART
    # 1. le salon : enduit à la chaux, soubassement terre cuite, une niche cintrée éclairée, deux cadres, une longue tablette de céramiques
    z, X, Y = p._zone(0, W, 0, HAUTEUR); p.c[z] *= (1 + 0.05 * np.sin(X * 5.1 + 2 * np.sin(Y * 3)) * np.sin(Y * 4.3 + X))[..., None]; p.boite(0, W, 0, 0.78, 0.012, (186, 112, 84)); p.boite(0, W, 0, 0.11, 0.03, (236, 228, 212)); p.boite(0, W, 0.78, 0.81, 0.03, (236, 228, 212))
    for x0, x1 in ((0.22, 0.92),):
        c, r = (x0 + x1) / 2, (x1 - x0) / 2; z, X, Y = p._zone(x0 - 0.06, x1 + 0.06, 0.98, 2.5); q = (abs(X - c) < r) & (Y > 1.02) & ((Y < 2.05) | ((X - c) ** 2 + (Y - 2.05) ** 2 < r * r)); b = (abs(X - c) < r + 0.05) & (Y > 0.99) & ((Y < 2.05) | ((X - c) ** 2 + (Y - 2.05) ** 2 < (r + 0.05) ** 2)); p.c[z] = np.where(b[..., None], lin((240, 232, 216)), p.c[z]); p.e[z] = np.where(b, 0.05, p.e[z]); p.c[z] = np.where(q[..., None], lin((196, 164, 128)), p.c[z]); p.e[z] = np.where(q, 0.0, p.e[z]); halos.append((c, 2.1, 0.8))
        for y in (1.02, 1.42, 1.82): p.boite(x0, x1, y, y + 0.03, 0.06, (178, 130, 82))
    def objet(x, y, k):
        c = R.choice(((236, 228, 212), (60, 92, 84), (190, 98, 64), (46, 48, 56), (214, 166, 92), (150, 168, 150)))
        if k == 0: p.tour(x, y, [(0, 0.04), (0.07, 0.085), (0.15, 0.06), (0.2, 0.025), (0.24, 0.038)], 0.02, c)
        elif k == 1: p.tour(x, y, [(0, 0.05), (0.05, 0.11), (0.1, 0.125)], 0.02, c)
        elif k == 2: [p.boite(x - 0.1, x + 0.1 - 0.02 * j, y + 0.034 * j, y + 0.034 * j + 0.03, 0.06, teinte(R, R.choice(ETOFFES))) for j in range(4)]
        elif k == 3: p.tour(x, y, [(0, 0.03), (0.02, 0.055), (0.03, 0.012), (0.17, 0.012), (0.18, 0.02)], 0.02, (196, 152, 84)); p.boite(x - 0.013, x + 0.013, y + 0.18, y + 0.28, 0.04, (246, 240, 224))
        else: p.boule(x, y + 0.09, 0.08, 0.09, 0.02, c, 0, 0.5)
    for i, x0 in enumerate((0.22,)): [objet(x0 + 0.19 + 0.33 * j, y + 0.03, (i + 2 * j + n) % 5) for n, y in enumerate((1.02, 1.42, 1.82)) for j in range(2)]
    p.boite(1.24, 2.44, 1.86, 1.9, 0.12, (178, 130, 82)); [objet(1.38 + 0.23 * j, 1.9, k) for j, k in enumerate((0, 2, 4, 1, 3))]
    for x, y, l, h, c in ((1.3, 1.12, 0.36, 0.5, (206, 112, 74)), (1.78, 1.28, 0.27, 0.34, (66, 104, 100))): p.boite(x, x + l, y, y + h, 0.03, (120, 82, 52)); p.boite(x + 0.02, x + l - 0.02, y + 0.02, y + h - 0.02, 0.031, (244, 238, 224)); p.boule(x + l / 2, y + h * 0.42, l * 0.27, h * 0.24, 0.0315, c, 0.4, 0.05); p.boule(x + l * 0.6, y + h * 0.68, l * 0.14, l * 0.14, 0.032, (224, 176, 92), 0, 0.05)
    # 2. la nuit : lambris bleu grisé, casiers de linge plié, une tête de lit capitonnée peinte entre deux
    p.boite(W, 2 * W, 0, HAUTEUR, 0.0, (126, 148, 164)); [p.boite(W + 0.138 * k, W + 0.138 * k + 0.009, 0.12, HAUTEUR, -0.004 + 0.005, (84, 104, 122)) for k in range(20)]; p.boite(W, 2 * W, 0, 0.12, 0.03, (232, 234, 232)); p.boite(W, 2 * W, 2.62, HAUTEUR, 0.03, (232, 234, 232))
    LINGE = ((246, 244, 238), (226, 214, 196), (176, 198, 212), (218, 176, 166), (164, 178, 156), (92, 112, 142), (232, 206, 150), (250, 250, 248))
    for x0, x1 in ((W + 0.1, W + 1.2), (W + 1.56, W + 2.66)):
        p.boite(x0 - 0.04, x1 + 0.04, 0.12, 2.54, 0.08, (238, 234, 224)); etages = (0.2, 0.62, 1.02, 1.42, 1.82, 2.2)
        for n, y in enumerate(etages):
            z = p._zone(x0, x1, y, y + (0.36 if n < 5 else 0.3))[0]; p.e[z] = 0.0; p.c[z] = lin((156, 146, 134)); m = 3
            for j in range(m):
                a = x0 + (x1 - x0) * j / m + 0.012; b = x0 + (x1 - x0) * (j + 1) / m - 0.012; c = R.choice(LINGE)
                if (n + j) % 4 == 3: [p.boule((a + b) / 2 + R.uniform(-0.01, 0.01), y + 0.055 + 0.1 * t, (b - a) * 0.47, 0.056, 0.05, teinte(R, (248, 246, 240), 0.02), 0, 0.35) for t in range(2 + (n + j) % 2)]
                else:
                    h = y
                    for t in range(R.randint(4, 6)): e = R.uniform(0.035, 0.058); v = teinte(R, c if t % 3 else R.choice(LINGE), 0.05); q = R.uniform(-0.006, 0.006); p.boite(a + 0.01 + q, b - 0.01 + q, h, h + e - 0.005, 0.055 + R.uniform(0, 0.01), v); p.boite(a + 0.01 + q, b - 0.01 + q, h + e * 0.42, h + e * 0.5, 0.0665, tuple(x * 0.78 for x in v)); h += e
        halos.append(((x0 + x1) / 2, 2.3, 0.7))
    # 3. les étoffes : casiers de noyer, rouleaux vus par le bout et pièces debout, rangés par couleur
    p.boite(2 * W, MUR, 0, HAUTEUR, 0.0, (60, 42, 32)); lo = 2 * W + 0.03
    for i in range(3):                                                             # debout au milieu, en travées
        a, b = lo + 0.905 * i, lo + 0.905 * i + 0.875
        for n, y in enumerate((0.14, 0.44, 0.74)):                                 # les bouts des rouleaux couchés
            for j in range(6):
                c = teinte(R, ETOFFES[(2 * i + n + j // 2) % 12]); x = a + 0.075 + 0.145 * j; r = R.uniform(0.06, 0.071); p.boule(x, y + 0.075, r, r, 0.03, c, 0, 0.25); p.boule(x, y + 0.075, r * 0.62, r * 0.62, 0.05, tuple(v * 0.72 for v in c), 0, 0.1); p.boule(x, y + 0.075, r * 0.5, r * 0.5, 0.055, c, 0, 0.1); p.boule(x, y + 0.075, r * 0.24, r * 0.24, 0.065, (70, 50, 36), 0, 0.05)
                if j < 5: c = teinte(R, ETOFFES[(2 * i + n + j // 2 + 1) % 12]); r = 0.058; p.boule(x + 0.073, y + 0.185, r, r, 0.025, c, 0, 0.25); p.boule(x + 0.073, y + 0.185, r * 0.5, r * 0.5, 0.05, tuple(v * 0.7 for v in c), 0, 0.1); p.boule(x + 0.073, y + 0.185, r * 0.24, r * 0.24, 0.06, (70, 50, 36), 0, 0.05)
        for n, (y, h) in enumerate(((1.06, 0.6), (1.76, 0.56), (2.4, 0.34))):
            x = a + 0.012; j = R.randint(0, 11)
            while x < b - 0.05:
                w = R.uniform(0.055, 0.095); c = teinte(R, ETOFFES[(j // 2 + 4 * i + 3 * n) % 12], 0.1); q = h * R.uniform(0.86, 0.97); z, X, Y = p._zone(x, min(b, x + w), y, y + q)
                if X is not None:
                    v = np.clip((X - x) / w, 0, 1); p.e[z] = 0.03 + 0.03 * np.sin(math.pi * v); m = 1 + (0.22 * np.sign(np.sin(X * 380)) if j % 5 == 1 else 0.2 * ((np.sin(X * 210) * np.sin(Y * 150)) > 0.35) if j % 5 == 3 else 0) + 0.04 * np.sin(Y * 60 + j); p.c[z] = lin(c) * (m[..., None] if isinstance(m, np.ndarray) else m)
                x += w + 0.004; j += 1
        for y in (0.1, 0.4, 0.7, 1.02, 1.72, 2.36): p.boite(a - 0.03, b + 0.03, y, y + 0.035, 0.09, (150, 98, 62))
        p.boite(a - 0.03, a, 0, 2.78, 0.09, (150, 98, 62)); halos.append(((a + b) / 2, 2.5, 0.6))
    p.boite(2 * W, MUR, 2.76, HAUTEUR, 0.1, (170, 116, 74)); p.boite(2 * W, MUR, 0, 0.1, 0.08, (104, 66, 44))
    def lampe(X, Y):
        v = 0.92 + 0.25 * np.exp(-((Y - 2.4) / 0.7) ** 2)
        for c, y, f in halos: v = v + f * 0.6 * np.exp(-((X - c) / 0.36) ** 2 - ((Y - y) / 0.45) ** 2)
        return v
    A.fond(p.finir(lampe) * np.array((1.05, 1.0, 0.91)))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 576, 512, 640)))
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A
    CA._colonnes(P, 'raye', [z for k in range(12) for z in ((42 * k + 6, 42 * k + 18, (72, 104, 134)), (42 * k + 24, 42 * k + 27, (206, 120, 84)))])
    CA._colonnes(P, 'berbere', [z for k in range(9) for z in ((56 * k, 56 * k + 5, (62, 52, 48)), (56 * k + 9, 56 * k + 12, (62, 52, 48)), (56 * k + 22, 56 * k + 34, (190, 104, 72)), (56 * k + 38, 56 * k + 40, (62, 52, 48)))])
    _mur(A); A.tuile('tapis', tapis(), 0.97); A.tuile('tapis-2', tapis(96, 140, True), 0.97); A.tuile('fleurs', fleurs(), 0.95); A.tuile('reflet', reflet(), 0.3); A.tuile('cannage', cannage(), 0.7)


# ---------------------------------------------------------------- les pièces : `s` à droite, `d` vers la rue, `z` depuis leur support
def patte(A, x, y, z, X, Y, r, mat): tube(A, [(x, y, z), (X, Y, 0.006)], r, mat, 4, dur=0.1)
def table_z(A, s, d, z, r, mat, n=18, h=0.03): A.tour(s, d, z - h, [(r * 0.94, 0), (r, h * 0.45), (r * 0.985, h)], mat, n); HO.disque(A, r * 0.986, z, mat, n) if s == d == 0 else A.tour(s, d, z, [(r * 0.986, 0), (0, 0.0005)], mat, n)
def canape_angle(A):
    """Le grand canapé en bouclette écrue à méridienne : assises profondes, dossiers bas, coussins jetés, un plaid. 2,3 × 1,45 m, le dos au fond."""
    m = 'bouclette'; HO.pieds(A, (-1.05, 1.05), (-0.36,), 0.1, 'noyer', 0.022); HO.pieds(A, (0.42, 1.05), (0.9,), 0.1, 'noyer', 0.022); HO.pieds(A, (-1.05,), (0.36,), 0.1, 'noyer', 0.022)
    A.bloc(-1.13, 0.38, -0.42, 0.42, 0.1, 0.22, m, 'fg', 0.7); A.bloc(0.38, 1.13, -0.42, 0.98, 0.1, 0.22, m, 'fgd', 0.7); A.pan(-1.13, 1.13, 0.1, 0.62, -0.45, m, 0.8, dos=True)
    mou(A, -0.95, -0.29, -0.2, 0.44, 0.215, 0.42, m, 0.06); mou(A, -0.28, 0.375, -0.2, 0.44, 0.215, 0.425, m, 0.06); mou(A, 0.385, 1.14, -0.2, 1.0, 0.215, 0.42, m, 0.06); mou(A, -1.16, -0.955, -0.45, 0.45, 0.11, 0.6, m, 0.07)
    for x0, x1, h in ((-0.95, -0.28, 0.74), (-0.27, 0.41, 0.75), (0.42, 1.14, 0.735)): mou(A, x0, x1, -0.45, -0.19, 0.3, h, m, 0.075)
    for x, l, c in ((-0.72, 0.42, 'terre'), (-0.42, 0.34, 'c-ocre'), (0.86, 0.44, 'sapin')): E.coussin(A, x, 0.02, 0.42, l, c, 0.16)
    A.face([(0.5, 0.45, 0.428), (1.05, 0.52, 0.43), (1.02, 0.92, 0.43), (0.53, 0.86, 0.428)], 'raye', (0, 0, 1)); A.face([(0.53, 0.86, 0.428), (1.02, 0.92, 0.43), (1.03, 1.012, 0.34), (0.54, 1.012, 0.34)], 'raye', (0, 0.6, 0.8)); A.face([(0.54, 1.012, 0.34), (1.03, 1.012, 0.34), (1.05, 1.02, 0.16), (0.55, 1.02, 0.14)], 'raye', (0, 1, 0))
def coque(A):
    """Le fauteuil à coque : dossier enveloppant de velours sapin, assise ronde, quatre pieds de noyer."""
    m = 'sapin'; N = 9; T = [math.radians(200 - 220 * i / N) for i in range(N + 1)]; O = lambda t, z, r: (r * math.cos(t), -0.02 + -r * 0.95 * math.sin(t), z)
    [patte(A, 0.18 * a, 0.18 * b, 0.3, 0.27 * a, 0.27 * b, 0.017, 'noyer') for a in (-1, 1) for b in (-1, 1)]; A.tour(0, 0.0, 0.26, [(0.0, 0.0), (0.24, 0.0), (0.33, 0.06)], m, 14); A.tour(0, 0.03, 0.3, [(0.31, 0), (0.325, 0.08), (0.29, 0.13), (0.16, 0.155), (0, 0.16)], m, 14)
    for i, (a, b) in enumerate(zip(T, T[1:])):
        h = lambda t: 0.6 + 0.24 * max(0, math.sin(t)) ** 0.7; n = lambda t, g: (g * -math.cos(t), g * math.sin(t), 0.15)
        for z0, z1, r0, r1, g in ((0.3, None, 0.315, 0.36, 1), (0.3, None, 0.35, 0.41, -1)): A.face([O(a, z0, r0), O(b, z0, r0), O(b, h(b), r1), O(a, h(a), r1)], m, np.add(n(a, g), n(b, g)), normales=[n(a, g), n(b, g), n(b, g), n(a, g)])
        A.face([O(a, h(a), 0.36), O(b, h(b), 0.36), O(b, h(b) + 0.012, 0.385), O(a, h(a) + 0.012, 0.385)], m, (0, 0.1, 1)); A.face([O(a, h(a), 0.41), O(b, h(b), 0.41), O(b, h(b) + 0.012, 0.385), O(a, h(a) + 0.012, 0.385)], m, (0, -0.3, 1))
    E.coussin(A, 0.02, -0.12, 0.44, 0.3, 'c-lin', 0.13)
def chaise(bois, assise='cannage'):
    """Une chaise de salle à manger : pieds fuselés, dossier cintré, assise cannée. On s'y assoit face à la rue."""
    def f(A):
        z = 0.45; [patte(A, 0.17 * a, 0.17, z, 0.205 * a, 0.21, 0.015, bois) for a in (-1, 1)]; [tube(A, [(0.215 * a, -0.25, 0.0), (0.18 * a, -0.18, z), (0.185 * a, -0.24, 0.8)], 0.015, bois, 4, dur=0.1) for a in (-1, 1)]
        A.bloc(-0.21, 0.21, -0.21, 0.2, z - 0.045, z, bois, 'fgda'); A.plat(-0.21, 0.21, -0.21, 0.2, z, bois); A.face([(-0.165, 0.155, z + 0.002), (0.165, 0.155, z + 0.002), (0.165, -0.165, z + 0.002), (-0.165, -0.165, z + 0.002)], (assise, (0, 0, 1, 1)), (0, 0, 1), k=None) if assise == 'cannage' else mou(A, -0.2, 0.2, -0.17, 0.19, z, z + 0.05, assise, 0.03)
        X = np.linspace(-0.2, 0.2, 6); y = lambda x: -0.255 + 0.9 * x * x
        for a, b in zip(X, X[1:]): [A.face([(a, y(a) + e, 0.63), (b, y(b) + e, 0.63), (b, y(b) + e - 0.012, 0.81), (a, y(a) + e - 0.012, 0.81)], bois, (0, g, 0.05), u=[a + 0.3, b + 0.3, b + 0.3, a + 0.3]) for e, g in ((0.011, 1), (-0.011, -1))]; A.face([(a, y(a) - 0.001, 0.81), (b, y(b) - 0.001, 0.81), (b, y(b) - 0.023, 0.81), (a, y(a) - 0.023, 0.81)], bois, (0, 0, 1))
    return f
def table_ronde(A):
    """La table ronde, 1,1 m : plateau de chêne épais, pied tulipe à cannelures."""
    z = 0.74; table_z(A, 0, 0, z, 0.55, 'chene', 24, 0.035); A.tour(0, 0, 0, [(0.27, 0), (0.27, 0.025), (0.2, 0.05), (0.13, 0.12), (0.115, 0.42), (0.16, 0.66), (0.24, 0.708)], 'chene', 14, rangs=True)
def table_longue(A):
    """La table de repas, 1,8 × 0,8 m, noyer, pieds en X."""
    z = 0.74; A.bloc(-0.9, 0.9, -0.4, 0.4, z - 0.04, z, 'noyer', 'fagdhb', 1.0)
    for x in (-0.62, 0.62): [tube(A, [(x, 0.33 * g, z - 0.04), (x + 0.02 * g, -0.33 * g, 0.012)], 0.024, 'c-noir', 4, dur=0.1) for g in (-1, 1)]
    tube(A, [(-0.62, 0, 0.36), (0.62, 0, 0.36)], 0.018, 'c-noir', 4, dur=0.1)
def couvert(A):
    """Ce qui se pose sur une table : vase de rameaux, compotier et ses fruits, deux livres."""
    R = random.Random(6); A.tour(-0.12, -0.05, 0, [(0.045, 0), (0.09, 0.07), (0.07, 0.17), (0.028, 0.23), (0.04, 0.25)], 'c-terre', 11)
    for i in range(6): a, e = 1.05 * i, R.uniform(0.1, 0.24); p = np.array((-0.12, -0.05, 0.24)); q = p + (e * math.cos(a), e * math.sin(a), R.uniform(0.3, 0.48)); tube(A, [p, (p + q) / 2 + (0, 0, 0.05), q], 0.0035, 'c-chocolat', 3); [CA.feuille_(A, p + (q - p) * t + (0, 0, 0.04), q + (R.uniform(-0.12, 0.12), R.uniform(-0.12, 0.12), 0.02), 0.085, 0.045, 'c-feuille2' if j % 2 else 'c-feuille') for j, t in enumerate((0.55, 0.8, 0.95))]
    E.bol(A, 0.2, 0.06, 0, 0.13, 'c-ivoire', 'c-lin', 14); [A.tour(0.2 + 0.055 * math.cos(2.1 * i), 0.06 + 0.055 * math.sin(2.1 * i), 0.05, [(0.012, 0), (0.038, 0.022), (0.036, 0.05), (0, 0.07)], c, 7) for i, c in enumerate(('c-ocre', 'terre', 'c-ocre'))]
def gigogne(A):
    """Deux tables basses rondes emboîtées, chêne et noyer, un livre et une bougie."""
    for x, y, r, z, m in ((-0.12, 0.0, 0.34, 0.4, 'chene'), (0.27, 0.12, 0.25, 0.32, 'noyer')): table_z(A, x, y, z, r, m, 18); [patte(A, x + r * 0.7 * math.cos(a), y + r * 0.7 * math.sin(a), z - 0.03, x + r * 0.92 * math.cos(a), y + r * 0.92 * math.sin(a), 0.014, m) for a in (0.6, 2.7, 4.8)]
    A.bloc(-0.27, -0.03, -0.08, 0.09, 0.401, 0.425, 'c-prune', 'fgdh'); A.bloc(-0.25, -0.05, -0.07, 0.08, 0.425, 0.445, 'c-ivoire', 'fgdh'); A.tour(0.29, 0.13, 0.32, [(0.04, 0), (0.042, 0.075), (0.036, 0.075), (0, 0.06)], 'c-sauge', 9)
def buffet(A):
    """Le buffet bas, 1,5 m : caisse de noyer, trois portes cannées à boutons de laiton, pieds fins."""
    HO.pieds(A, (-0.68, 0.68), (-0.16, 0.17), 0.16, 'noyer', 0.018); A.bloc(-0.75, 0.75, -0.21, 0.2, 0.16, 0.78, 'noyer', 'gdhb', 1.0); A.pan(-0.75, 0.75, 0.16, 0.78, -0.21, 'noyer', 1.0, dos=True); d = 0.2; A.pan(-0.75, 0.75, 0.16, 0.19, d, 'noyer'); A.pan(-0.75, 0.75, 0.75, 0.78, d, 'noyer'); [A.pan(x - 0.015, x + 0.015, 0.19, 0.75, d, 'noyer') for x in (-0.735, -0.245, 0.245, 0.735)]
    for x in (-0.49, 0.0, 0.49): A.pan(x - 0.23, x + 0.23, 0.19, 0.75, d - 0.012, 'noyer'); [A.face([(x - 0.18, d - 0.01, 0.24 + z), (x + 0.18, d - 0.01, 0.24 + z), (x + 0.18, d - 0.01, 0.47 + z), (x - 0.18, d - 0.01, 0.47 + z)], ('cannage', (0, 0, 1, 0.65)), (0, 1, 0)) for z in (0, 0.23)]; A.tour(x + 0.2, d - 0.005, 0.46, [(0.012, 0), (0.014, 0.012), (0, 0.02)], 'c-laiton', 6)
def bibliotheque(A):
    """L'étagère ouverte à cadre noir, 0,9 × 1,95 m : livres, paniers, vases, une plante qui retombe."""
    R = random.Random(3); l, h, p = 0.45, 1.95, 0.16; [A.bloc(x - 0.012, x + 0.012, y - 0.012, y + 0.012, 0, h, 'c-noir', 'fagdh') for x in (-l, l) for y in (-p, p)]; Z = (0.12, 0.55, 0.98, 1.41, 1.84)
    for i, z in enumerate(Z): A.bloc(-l + 0.012, l - 0.012, -p, p, z - 0.025, z, 'chene', 'fahb', 1.0)
    def livres(x, z, n):
        for k in range(n): w, t = R.uniform(0.022, 0.042), R.uniform(0.19, 0.28); A.bloc(x, x + w, -0.1, 0.08 + R.uniform(-0.01, 0.02), z, z + t, R.choice(('terre', 'c-nuit', 'c-ocre', 'c-ivoire', 'sapin', 'c-prune', 'c-bleu')), 'fgdh'); x += w + 0.002
    livres(-0.4, 0.55, 9); livres(0.06, 0.98, 10); livres(-0.38, 1.41, 6)
    for x in (-0.21, 0.21): A.bloc(x - 0.19, x + 0.19, -0.13, 0.13, 0.12, 0.36, 'berbere', 'fgd'); A.plat(x - 0.19, x + 0.19, -0.13, 0.13, 0.32, 'c-lin')
    E.vase(A, 0.24, 0, 0.55, 0.3, 'c-sauge', 0.38, 10); E.bol(A, -0.2, 0, 0.98, 0.13, 'c-terre', 'c-chocolat', 11); E.vase(A, 0.12, 0, 1.41, 0.24, 'c-noir', 0.42, 9); E.vase(A, 0.31, 0.02, 1.41, 0.17, 'c-ivoire', 0.5, 9); CA.pot(A, -0.22, 0, 1.84, 0.075, 0.12, 'c-ivoire')
    for k in range(13): a = 2.4 * k; q = 0.12 + 0.02 * (k % 4); b = np.array((-0.22 + 0.05 * math.cos(a), 0.05 * math.sin(a), 1.95)); CA.feuille_(A, b, b + (q * math.cos(a), q * math.sin(a) + 0.03, 0.1 - 0.02 * k), 0.13, 0.06, 'c-feuille2' if k % 3 else 'c-feuille')
def arc(A):
    """Le lampadaire en arc : socle de pierre, tige de laiton, grand dôme noir allumé."""
    A.tour(0.5, -0.1, 0, [(0.17, 0), (0.17, 0.06), (0, 0.065)], 'c-ivoire', 16); P = [(0.5 - 1.05 * (1 - math.cos(t)) * 0.62, -0.1 + 0.14 * math.sin(t / 2), 0.06 + 1.9 * math.sin(t) ** 0.8) for t in np.linspace(0.02, 1.95, 11)]; tube(A, P, 0.011, 'c-laiton', 5, dur=0.6); x, y, z = P[-1]
    A.tour(x, y, z - 0.24, [(0.2, 0), (0.19, 0.08), (0.13, 0.16), (0.04, 0.2), (0.018, 0.25)], 'c-noir', 16); A.tour(x, y, z - 0.238, [(0, 0.13), (0.19, 0.0)], 'lumiere', 16, k=2.45)
def papier(A):
    """La grande boule de papier plissé, allumée, pendue au plafond (`z` : le milieu de la boule ; à poser à 2,15 m)."""
    n = 9; [A.tour(0, 0, 0, [(0.27 * math.sin(a) + 0.002, -0.24 * math.cos(a)), (0.27 * math.sin(b) + 0.002, -0.24 * math.cos(b))], 'c-blanc', 16, k=2.4 - 0.5 * abs(math.cos((a + b) / 2)) - 0.22 * (i % 2)) for i, (a, b) in enumerate(zip(np.linspace(0, math.pi, n), np.linspace(0, math.pi, n)[1:]))]; A.pan(-0.004, 0.004, 0.24, 0.79, 0, 'c-noir')
def osier(A):
    """Une cloche d'osier tressé, à poser à 2,1 m."""
    A.tour(0, 0, 0, [(0.25, 0), (0.235, 0.1), (0.17, 0.2), (0.07, 0.26), (0.03, 0.29)], 'pin', 16, rangs=True); A.tour(0, 0, 0.004, [(0, 0.17), (0.244, 0)], 'c-lin', 16, k=1.6); A.tour(0, 0, 0.02, [(0, 0), (0.045, 0.04), (0.04, 0.08), (0, 0.11)], 'lumiere', 8, k=2.6); A.pan(-0.004, 0.004, 0.29, 0.84, 0, 'c-noir')
def miroir(A):
    """Le miroir rond cerclé de laiton, 0,8 m, contre le mur (`z` : son bas)."""
    r = 0.38; P = [(r * math.sin(t), r * math.cos(t)) for t in (2 * math.pi * i / 20 for i in range(20))]; n = (0, 1, 0); uv = lambda p: (0.5 + p[0] / 2 / r, 0.5 + p[1] / 2 / r)
    from metier_bijoux import poly
    poly(A, [(x, 0.012, 0.4 + z) for x, z in P], 'reflet', [uv(p) for p in P], n); anneaux(A, (0, 0.0, 0.4), n, [(0.4, 0.0), (0.4, 0.028), (0.376, 0.028), (0.376, 0.012)], 'c-laiton', 20, dur=0.6)
def chaises_mur(A):
    """Deux chaises pendues au mur, comme chez les marchands de meubles : leur pan de mur uni, qui cache l'étagère et les cadres peints, et leurs patères (`z` : le bas des pieds)."""
    A.bloc(-0.72, 0.72, 0, 0.018, -0.1, 1.1, 'chene', 'fgdhb'); A.pan(-0.69, 0.69, -0.07, 1.07, 0.02, 'c-ivoire', 0.4)
    for x, m, s, z in ((-0.36, 'terre', 'chene', 0.0), (0.36, 'c-sauge', 'noyer', 0.07)):
        A.bloc(x - 0.27, x + 0.27, 0.018, 0.032, z + 0.535, z + 0.6, 'chene', 'fgdhb'); [A.bloc(x + q - 0.012, x + q + 0.012, 0.03, 0.085, z + 0.592, z + 0.62, 'c-laiton', 'fgdhb') for q in (-0.09, 0.09)]; [tube(A, [(x + 0.19 * a, 0.05, z), (x + 0.17 * a, 0.12, z + 0.44)], 0.014, s, 4, dur=0.1) for a in (-1, 1)]; [tube(A, [(x + 0.2 * a, 0.44, z + 0.02), (x + 0.17 * a, 0.36, z + 0.44)], 0.014, s, 4, dur=0.1) for a in (-1, 1)]
        mou(A, x - 0.2, x + 0.2, 0.05, 0.42, z + 0.43, z + 0.49, m, 0.03); [tube(A, [(x + 0.17 * a, 0.06, z + 0.46), (x + 0.18 * a, 0.03, z + 0.86)], 0.013, s, 4, dur=0.1) for a in (-1, 1)]; mou(A, x - 0.2, x + 0.2, 0.02, 0.06, z + 0.62, z + 0.87, m, 0.02)
def lampe(A, s=0.0, z=0.0):
    """La lampe à poser : pied de grès, abat-jour allumé, 0,5 m."""
    A.tour(s, 0, z, [(0.055, 0), (0.08, 0.06), (0.074, 0.15), (0.02, 0.23), (0.012, 0.3)], 'c-sauge', 11); SC.abat(A, s, 0, z + 0.27, 0.15, 0.1, 0.21, 14)


def lit(A):
    """Le lit fait, 1,4 m : tête capitonnée au mur, matelas, couette rabattue sur son drap, quatre oreillers, un jeté au pied. Le pied vers la rue ; 2 m de long."""
    HO.pieds(A, (-0.62, 0.62), (0.84, -0.8), 0.14, 'noyer', 0.026); A.bloc(-0.71, 0.71, -0.96, 0.92, 0.13, 0.28, 'bouclette', 'fgd', 0.8); mou(A, -0.7, 0.7, -0.93, 0.92, 0.28, 0.5, 'c-blanc', 0.05)
    for i in range(4): x = -0.74 + 0.37 * i; mou(A, x + 0.003, x + 0.367, -1.02, -0.93, 0.2, 1.12, 'terre', 0.045)
    # la couette : un volume gonflé dont le bord tombe en ondulant
    R = random.Random(2); N = 9; X = np.linspace(-0.6, 0.6, N); D = (-0.3, 0.05, 0.42, 0.78, 0.94); H = lambda i, j: 0.575 + 0.018 * math.sin(2.1 * i + 1.7 * j) + 0.014 * math.cos(3.3 * i - 1.1 * j) - (0.03 if j in (0, 4) else 0); G = [[(x, d, H(i, j)) for i, x in enumerate(X)] for j, d in enumerate(D)]
    nor = lambda i, j: (-0.35 * math.cos(2.1 * i + 1.7 * j), -0.3 * math.cos(2.1 * i + 1.7 * j) + (0.5 if j == 4 else 0), 1)
    for j in range(4):
        for i in range(N - 1): A.face([G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]], 'c-ciel', (0, 0, 1), normales=[nor(i, j), nor(i + 1, j), nor(i + 1, j + 1), nor(i, j + 1)])
    for g, k in ((-1, 0), (1, N - 1)):
        for j in range(4): a, b = G[j][k], G[j + 1][k]; q = lambda p, j: (0.76 * g + 0.012 * g * (-1) ** j, p[1], 0.24 + 0.02 * (j % 2)); m = lambda p: (0.735 * g, p[1], p[2] - 0.05); A.face([a, b, m(b), m(a)], 'c-ciel', (g, 0, 1.2)); A.face([m(a), m(b), q(b, j + 1), q(a, j)], 'c-ciel', (g, 0, 0.1), normales=[(g, 0.35 * (-1) ** j, 0.1), (g, -0.35 * (-1) ** j, 0.1), (g, -0.35 * (-1) ** j, 0.1), (g, 0.35 * (-1) ** j, 0.1)])
    for i in range(N - 1): a, b = G[4][i], G[4][i + 1]; m = lambda p: (p[0] * 1.06, 0.972, p[2] - 0.06); q = lambda p, i: (p[0] * 1.08, 0.978 + 0.014 * (-1) ** i, 0.24); A.face([a, b, m(b), m(a)], 'c-ciel', (0, 1, 1)); A.face([m(a), m(b), q(b, i + 1), q(a, i)], 'c-ciel', (0, 1, 0), normales=[(0.35 * (-1) ** i, 1, 0.1), (-0.35 * (-1) ** i, 1, 0.1), (-0.35 * (-1) ** i, 1, 0.1), (0.35 * (-1) ** i, 1, 0.1)])
    mou(A, -0.74, 0.74, -0.52, -0.26, 0.5, 0.605, 'c-blanc', 0.03)                 # le rabat du drap
    for x, y, m, l in ((-0.36, -0.8, 'c-blanc', 0.6), (0.36, -0.8, 'c-blanc', 0.6), (-0.3, -0.64, 'c-ciel', 0.52), (0.33, -0.65, 'c-ciel', 0.54)): E.coussin(A, x, y, 0.5, l * 0.86, m, 0.2)
    E.coussin(A, 0.02, -0.5, 0.58, 0.36, 'terre', 0.15); A.bloc(-0.775, 0.775, 0.5, 0.86, 0.33, 0.612, 'raye', 'fagdh', 0.35)
def matelas_coupe(A):
    """La pile de matelas ouverte en coin : ressorts ensachés, mousse, latex, coutil rayé. Ce qui dit la literie de loin."""
    def m(z, l, p, e, couches, housse):
        """Un matelas dont le quart avant droit montre ses couches en marches."""
        A.bloc(-l, l * 0.3, -p, p, z, z + e, housse, 'fgah', 0.8); A.bloc(l * 0.3, l, -p, -p * 0.1, z, z + e, housse, 'adh', 0.8); [A.pan(-l, l * 0.3, z + q, z + q + 0.014, p + 0.004, 'c-gris') for q in (0.0, e - 0.014)]
        h = z; n = len(couches)
        for i, (c, t) in enumerate(couches):
            x1, y1 = l - 0.075 * i, p - 0.075 * i
            if c == 'ressorts':
                A.pan(l * 0.3, x1, h, h + t, y1 - 0.03, 'c-gris', k=0.5); A.joue(x1 - 0.03, -p * 0.1, y1, h, h + t, 'c-gris', 1, k=0.5)
                for a, b, q in [(l * 0.3 + 0.04 + 0.075 * j, y1 - 0.034, 0) for j in range(int((x1 - l * 0.3) / 0.075))] + [(x1 - 0.034, y1 - 0.11 - 0.075 * j, 1) for j in range(int((y1 + p * 0.1 - 0.08) / 0.075))]: A.tour(a, b, h, [(0.026, 0), (0.034, t * 0.25), (0.034, t * 0.75), (0.026, t)], 'c-blanc', 8)
            else: A.pan(l * 0.3, x1, h, h + t, y1, c); A.joue(x1, -p * 0.1, y1, h, h + t, c, 1)
            A.plat(l * 0.3, x1, -p * 0.1, y1, h + t, c if c != 'ressorts' else 'c-latex'); h += t
    A.bloc(-0.6, 0.6, -0.36, 0.36, 0.0, 0.16, 'chene', 'fgdah'); m(0.16, 0.6, 0.36, 0.22, (('c-gris', 0.03), ('ressorts', 0.11), ('c-mousse', 0.045), ('c-latex', 0.03)), 'raye'); m(0.38, 0.56, 0.34, 0.18, (('c-latex', 0.05), ('c-mousse', 0.06), ('c-rose', 0.04), ('c-blanc', 0.025)), 'c-ivoire'); E.coussin(A, -0.28, -0.06, 0.56, 0.4, 'c-blanc', 0.16); E.coussin(A, -0.1, 0.02, 0.56, 0.3, 'sapin', 0.12)
def matelas_debout(A):
    """Trois matelas debout appuyés au mur, coutils différents, bords piqués."""
    for i, (x, h, m) in enumerate(((-0.28, 1.86, 'raye'), (0.02, 1.8, 'c-ivoire'), (0.3, 1.9, 'c-ciel'))):
        d = 0.02 + 0.2 * i; w = 0.42; e = 0.17; P = lambda a, y, z: (x + a * w, d + 0.03 + y + 0.05 * (1 - z / h), z)
        A.face([P(-1, e, 0), P(1, e, 0), P(1, e, h), P(-1, e, h)], m, (0, 1, 0.05), 0.5); A.face([P(-1, 0, h), P(1, 0, h), P(1, e, h), P(-1, e, h)], m, (0, 0, 1)); [A.face([P(g, 0, 0), P(g, e, 0), P(g, e, h), P(g, 0, h)], m, (g, 0, 0), 0.8) for g in (-1, 1)]
        for z in (0.0, h - 0.02): A.face([P(-1.005, e + 0.006, z), P(1.005, e + 0.006, z), P(1.005, e + 0.006, z + 0.02), P(-1.005, e + 0.006, z + 0.02)], 'c-nuit', (0, 1, 0))
        [A.face([P(a - 0.02, e + 0.004, z - 0.008), P(a + 0.02, e + 0.004, z - 0.008), P(a + 0.02, e + 0.004, z + 0.008), P(a - 0.02, e + 0.004, z + 0.008)], 'c-nuit', (0, 1, 0)) for a in (-0.5, 0.5) for z in (h * 0.3, h * 0.7)] if i == 2 else None
def linge(A):
    """Une pile de linge de lit plié : draps, housses, un ruban."""
    R = random.Random(5); z = 0.0
    for i, m in enumerate(('c-nuit', 'c-ciel', 'c-blanc', 'raye', 'c-rose', 'c-blanc')): e = (0.055, 0.045, 0.05, 0.06, 0.045, 0.04)[i]; q = R.uniform(-0.012, 0.012); mou(A, -0.21 + q, 0.21 + q, -0.15, 0.15 + q, z, z + e, m, 0.012, 0.004) if i in (0, 3, 5) else A.bloc(-0.205 + q, 0.205 + q, -0.145, 0.15, z, z + e - 0.003, m, 'fgdh'); z += e
def oreillers(A):
    """Une pile d'oreillers gonflés, le dernier de travers."""
    for i, m in enumerate(('c-blanc', 'c-ivoire', 'c-blanc', 'c-ciel')): mou(A, -0.3 + 0.012 * (-1) ** i, 0.3 + 0.01 * i, -0.2, 0.2 + 0.008 * i, 0.125 * i, 0.125 * i + 0.135, m, 0.055, 0.05)
def chevet(A):
    """La table de nuit : un tiroir, un pied de lampe et un livre posés."""
    HO.pieds(A, (-0.18, 0.18), (-0.14, 0.15), 0.2, 'chene', 0.016); A.bloc(-0.22, 0.22, -0.18, 0.18, 0.2, 0.46, 'chene', 'fagdhb'); A.pan(-0.19, 0.19, 0.24, 0.42, 0.183, 'chene'); A.tour(0, 0.183, 0.325, [(0.011, 0), (0.013, 0.012), (0, 0.02)], 'c-laiton', 6)
    lampe(A, -0.05, 0.46); A.bloc(0.06, 0.19, 0.0, 0.15, 0.461, 0.485, 'terre', 'fgdh')

def tenture(mat, plis=7, double=None):
    """Une paire de grands rideaux à leur tringle de bois, retenus par des embrasses : 1,5 m de large, 2,45 m de haut."""
    def f(A):
        z = 2.42; tube(A, [(-0.82, 0, z), (0.82, 0, z)], 0.016, 'noyer', 6, dur=0.2); [A.tour(x, 0, z - 0.035, [(0.0, 0), (0.034, 0.02), (0.034, 0.05), (0, 0.07)], 'noyer', 8) for x in (-0.84, 0.84)]
        if double: drape(A, -0.72, 0.72, 0.03, z - 0.03, -0.06, double, 8, 0.02)
        for g in (-1, 1): drape(A, -0.78 * g, -0.03 * g, 0.02, z - 0.02, 0.0, mat, plis, 0.034, 0.95, 0.36); x = -0.78 * g; tube(A, [(x, 0.03, 1.02), (x + 0.12 * g, 0.07, 0.94), (x + 0.27 * g, 0.05, 0.98)], 0.014, 'c-ocre', 4, dur=0.1); [A.tour(x + (0.06 + 0.15 * i) * g, 0.0, z - 0.028, [(0.024, 0), (0.024, 0.012)], 'c-laiton', 5) for i in range(5)]
    return f
def pan_etoffe(mat, l=0.62, nom=None):
    """Une étoffe pendue droit à sa barre, à plis souples, pour montrer le motif ; 2,2 m."""
    def f(A):
        z = 2.3; tube(A, [(-l / 2 - 0.05, 0, z), (l / 2 + 0.05, 0, z)], 0.011, 'c-laiton', 5, dur=0.6)
        if nom is None: drape(A, -l / 2, l / 2, 0.12, z - 0.004, 0.0, mat, 4, 0.018); return
        n = 9; X = [-l / 2 + l * i / n for i in range(n + 1)]; w = lambda i: 0.02 * math.sin(1.9 * i)
        for i in range(n):
            for k in range(4): z0 = 0.12 + (z - 0.124) * k / 4; z1 = 0.12 + (z - 0.124) * (k + 1) / 4; A.face([(X[i], w(i), z0), (X[i + 1], w(i + 1), z0), (X[i + 1], w(i + 1), z1), (X[i], w(i), z1)], (nom, (i / n, k / 4, (i + 1) / n, (k + 1) / 4)), (0, 1, 0), k=0.95 + 0.28 * math.sin(1.9 * i + 2.3))
    return f
TEINTES = ('terre', 'raye', 'sapin', 'c-ocre', 'c-bleu', 'c-lin', 'c-prune', 'berbere', 'c-sauge', 'c-rose', 'c-nuit', 'bouclette')
def rouleaux(A):
    """Un bac de rouleaux d'étoffe debout, inégaux, penchés les uns sur les autres."""
    R = random.Random(9); A.bloc(-0.42, 0.42, -0.2, 0.2, 0.0, 0.34, 'chene', 'fagd', 0.8); A.bloc(-0.4, 0.4, -0.18, 0.18, 0.0, 0.1, 'noyer', 'h')
    for i in range(12): x, y = -0.34 + 0.136 * (i % 6) + 0.03 * (i // 6), 0.09 - 0.17 * (i // 6); h = R.uniform(0.86, 1.3) + 0.16 * (i // 6); rouleau(A, (x, y, 0.08), (x + R.uniform(-0.05, 0.05), y + R.uniform(-0.05, 0.03), h), R.uniform(0.045, 0.06), TEINTES[i], n=7)
def table_coupe(A):
    """La table de coupe : plateau de chêne sur tréteaux, trois rouleaux ouverts, une étoffe qui tombe, les grands ciseaux et le mètre."""
    z = 0.86; A.bloc(-0.8, 0.8, -0.36, 0.36, z - 0.04, z, 'chene', 'fagdhb', 1.0); [tube(A, [(x + 0.02, 0.0, z - 0.04), (x, g * 0.3, 0.0)], 0.022, 'noyer', 4, dur=0.1) for x in (-0.6, 0.6) for g in (-1, 1)]; tube(A, [(-0.6, 0, 0.42), (0.6, 0, 0.42)], 0.018, 'noyer', 4, dur=0.1)
    for y, r, m, x0, x1 in ((-0.24, 0.062, 'terre', -0.6, 0.4), (-0.1, 0.055, 'raye', -0.68, 0.36), (-0.17, 0.05, 'c-bleu', -0.55, 0.45)): rouleau(A, (x0, y, z + r + (0.1 if m == 'c-bleu' else 0)), (x1, y, z + r + (0.1 if m == 'c-bleu' else 0)), r, m, n=9)
    A.plat(-0.6, 0.28, -0.1, 0.36, z + 0.004, 'raye', True, 0.4); drape(A, -0.6, 0.28, 0.3, z + 0.004, 0.375, 'raye', 4, 0.014); A.face([(0.36, 0.3, z + 0.003), (0.72, 0.3, z + 0.003), (0.72, 0.27, z + 0.003), (0.36, 0.27, z + 0.003)], 'c-ocre', (0, 0, 1))
    for g in (-1, 1): A.face([(0.5, 0.12, z + 0.012), (0.515, 0.12 + 0.01 * g, z + 0.012), (0.72, 0.12 + 0.05 * g, z + 0.006)], 'c-ressort', (0, 0, 1), u=[0, 0, 0]); tube(A, [(0.44 + 0.035 * math.cos(t), 0.12 - 0.035 * g + 0.028 * math.sin(t), z + 0.012) for t in np.linspace(0, 5.3, 6)], 0.006, 'c-noir', 3)
def liasses(A):
    """Les liasses d'échantillons : trois éventails de carrés d'étoffe à leur poignée."""
    for i, x in enumerate((-0.26, 0.0, 0.26)):
        for k in range(7): a = 0.32 - 0.1 * k + 0.05 * i; c, q = math.cos(a), math.sin(a); f = lambda u, v: (x + u * c - v * q, 0.02 * i + u * q + v * c, 0.004 + 0.007 * k); A.face([f(-0.08, -0.12), f(0.08, -0.12), f(0.08, 0.12), f(-0.08, 0.12)], TEINTES[(k * 5 + 4 * i) % 12], (0, 0, 1)); A.face([f(-0.08, 0.12), f(0.08, 0.12), (*f(0.08, 0.12)[:2], 0.001 + 0.007 * k), (*f(-0.08, 0.12)[:2], 0.001 + 0.007 * k)], TEINTES[(k * 5 + 4 * i) % 12], (0, 1, 0))
def tapis_roules(A):
    """Une pyramide de tapis roulés, leurs spirales vers la rue, franges aux bords."""
    for x, z, r, m in ((-0.27, 0.13, 0.13, 'berbere'), (0.0, 0.14, 0.14, 'terre'), (0.28, 0.13, 0.13, 'bouclette'), (-0.13, 0.36, 0.125, 'c-nuit'), (0.145, 0.365, 0.13, 'berbere'), (0.0, 0.585, 0.12, 'sapin')):
        rouleau(A, (x, -0.62, z), (x + 0.01, 0.5 + 0.1 * (x > 0), z), r, m, 'c-vin', 12); y = 0.503 + 0.1 * (x > 0); n = 20; S = [(x + 0.01 + (r * (0.94 - 0.66 * t / n)) * math.cos(0.9 * t), y + 0.002, z + (r * (0.94 - 0.66 * t / n)) * math.sin(0.9 * t)) for t in range(n + 1)]
        for a, b in zip(S, S[1:]): v = np.array(b) - a; w = np.array((v[2], 0, -v[0])) / np.hypot(v[0], v[2]) * 0.006; A.face([a - w, b - w, b + w, a + w], 'c-lin', (0, 1, 0))
def tapis_mur(A, nom='tapis'):
    """Le grand tapis noué pendu au mur, 1,25 × 1,8 m, franges en bas (`z` : le bas)."""
    tube(A, [(-0.68, 0.03, 1.84), (0.68, 0.03, 1.84)], 0.014, 'noyer', 5, dur=0.1); n = 4
    for i in range(n): a, b = -0.62 + 1.24 * i / n, -0.62 + 1.24 * (i + 1) / n; y = lambda i: 0.02 + 0.008 * (i % 2); A.face([(a, y(i), 0.04), (b, y(i + 1), 0.04), (b, y(i + 1), 1.83), (a, y(i), 1.83)], (nom, (i / n, 0, (i + 1) / n, 1)), (0, 1, 0))
def tapis_sol(A):
    """Le même tapis à plat, 1,3 × 1,9 m, en long dans la rue : un centimètre d'épaisseur."""
    A.face([(-0.95, 0.65, 0.012), (0.95, 0.65, 0.012), (0.95, -0.65, 0.012), (-0.95, -0.65, 0.012)], ('tapis', (0, 0, 1, 1), False, [(0, 0), (0, 1), (1, 1), (1, 0)]), (0, 0, 1)); A.pan(-0.95, 0.95, 0.0, 0.012, 0.65, 'c-lin')
def pile_tapis(A):
    """Une haute pile de tapis à plat, un coin replié."""
    R = random.Random(12); z = 0
    for i, m in enumerate(('berbere', 'c-nuit', 'terre', 'bouclette', 'sapin', 'berbere', 'c-prune', 'c-lin', 'terre')): e, q = R.uniform(0.028, 0.045), R.uniform(-0.03, 0.03); A.bloc(-0.6 + q, 0.6 + q, -0.4, 0.4 + q, z, z + e - 0.006, m, 'fgdh', 0.8); z += e
    A.face([(-0.6, 0.4, z - 0.004), (0.6, 0.4, z - 0.004), (0.6, -0.4, z - 0.004), (-0.6, -0.4, z - 0.004)], ('tapis', (0, 0, 1, 1), False, [(0, 0), (0, 1), (1, 1), (1, 0)]), (0, 0, 1)); A.face([(0.6, 0.4, z + 0.03), (0.22, 0.4, z + 0.002), (0.6, 0.1, z + 0.002)], 'c-lin', (0, 0, 1))
def galons(A):
    """Des bobines de galon et deux glands de passementerie sur leur petit portant."""
    A.bloc(-0.3, 0.3, -0.1, 0.1, 0, 0.02, 'noyer', 'fgdh'); [A.bloc(x - 0.01, x + 0.01, -0.012, 0.012, 0.02, 0.5, 'noyer', 'fagdh') for x in (-0.28, 0.28)]
    for j, z in enumerate((0.16, 0.36)):
        tube(A, [(-0.28, 0, z), (0.28, 0, z)], 0.007, 'c-laiton', 4, dur=0.5)
        for i in range(5): x = -0.21 + 0.105 * i; r = 0.055 + 0.012 * ((i + j) % 3); rouleau(A, (x - 0.032, 0, z), (x + 0.032, 0, z), r, TEINTES[(3 * i + 5 * j) % 12], n=9)
def caisse(A):
    """Sur le comptoir : l'écran de caisse de dos, un nuancier, une lampe."""
    A.bloc(0.1, 0.4, -0.02, 0.0, 0.1, 0.32, 'c-noir', 'fagdhb'); A.bloc(0.23, 0.27, -0.05, -0.02, 0, 0.14, 'c-gris', 'fagd'); A.bloc(0.16, 0.34, -0.09, 0.05, 0, 0.012, 'c-noir', 'fgdh'); [A.bloc(-0.36 + 0.055 * i, -0.31 + 0.055 * i, -0.1, 0.1, 0.0, 0.17 + 0.012 * (i % 3), TEINTES[(5 * i + 1) % 12], 'fgdh') for i in range(6)]
def spots(A):
    """Un rail et trois spots tournés vers la vitrine ; à poser au plafond."""
    A.bloc(-0.6, 0.6, -0.018, 0.018, -0.03, 0.005, 'c-blanc', 'fagdb')
    for x in (-0.45, 0.0, 0.45): A.tour(x, 0, -0.08, [(0.012, 0), (0.012, 0.05)], 'c-blanc', 4); anneaux(A, (x, -0.03, -0.09), (0, 0.8, -0.6), [(0.0, 0), (0.036, 0), (0.042, 0.11)], 'c-blanc', 9, dur=0.2); anneaux(A, (x, 0.055, -0.154), (0, 0.8, -0.6), [(0.04, 0), (0, 0.002)], 'lumiere', 9, k=2.6, dur=0)


PIECES = {
    'canape-angle': canape_angle, 'fauteuil-coque': coque, 'chaise-canne': chaise('chene'), 'chaise-noyer': chaise('noyer', 'terre'), 'table-ronde': table_ronde, 'table-longue': table_longue, 'couvert': couvert, 'gigogne': gigogne, 'buffet': buffet, 'bibliotheque': bibliotheque, 'arc': arc, 'papier': papier, 'osier': osier,
    'miroir': miroir, 'chaises-mur': chaises_mur, 'lampe-sauge': lampe, 'plante': CA.plante_haute,
    'lit': lit, 'matelas-coupe': matelas_coupe, 'matelas-debout': matelas_debout, 'linge': linge, 'oreillers': oreillers, 'chevet': chevet,
    'rideau-terre': tenture('terre', 5, 'c-blanc'), 'rideau-raye': tenture('raye', 5), 'rideau-sapin': tenture('sapin', 5), 'etoffe-fleurs': pan_etoffe(None, 0.7, 'fleurs'), 'etoffe-raye': pan_etoffe('raye'), 'etoffe-ocre': pan_etoffe('c-ocre', 0.5), 'rouleaux': rouleaux, 'table-coupe': table_coupe, 'liasses': liasses, 'galons': galons,
    'tapis-roules': tapis_roules, 'tapis-mur': tapis_mur, 'tapis-bleu': lambda A: tapis_mur(A, 'tapis-2'), 'tapis-sol': tapis_sol, 'pile-tapis': pile_tapis, 'caisse': caisse, 'spots': spots}
MURALES = ('miroir', 'chaises-mur', 'tapis-mur', 'tapis-bleu')
EN_LAIR = ('rideau-', 'etoffe-')
SIEGES = {'canape-angle': (0, 1), 'fauteuil-coque': (0, 1), 'chaise-canne': (0, 1), 'chaise-noyer': (0, 1), 'chaises-mur': None}
PENDUS = {'papier': 2.15, 'osier': 2.1}                                             # la hauteur de ce qui pend au plafond
MODELE = [
    ('tapis-mur', 0.8, FOND, 0.16), ('tapis-bleu', 2.2, FOND, 0.16), ('chaises-mur', 3.64, FOND, 1.61), ('miroir', 4.82, FOND, 1.91), ('canape-angle', 1.28, -2.45, SOL), ('lit', 3.24, -1.85, SOL), ('tapis-sol', 5.02, -2.3, SOL), ('table-longue', 1.02, -1, SOL),
    ('table-ronde', 4.62, -1.05, SOL), ('table-coupe', 6.02, -1.25, SOL), ('pile-tapis', 6.64, -2.55, SOL), ('tapis-roules', 7.27, -1.45, SOL), ('matelas-debout', 2.67, -0.85, SOL), ('matelas-coupe', 7.92, -2.6, SOL), ('gigogne', 8.18, -1.85, SOL), ('buffet', 0.87, -0.35, SOL),
    ('arc', 5.81, -0.55, SOL), ('fauteuil-coque', 8.13, -1.05, SOL), ('rouleaux', 6.94, -0.6, SOL), ('bibliotheque', 7.88, -0.45, SOL), ('papier', 0.39, -2.65, 2.15), ('rideau-terre', 9.29, -0.55, SOL), ('couvert', 8.85, -2.65, SOL), ('oreillers', 8.88, -1.25, SOL),
    ('plante', 6.32, -1.85, SOL), ('osier', 0.37, -2.05, 2.1), ('liasses', 8.94, -0.85, SOL), ('chaise-canne', 9, -2.15, SOL), ('chaise-noyer', 9.5, -2.65, SOL), ('rideau-raye', 4.34, -0.25, SOL), ('rideau-sapin', 6.14, -0.25, SOL), ('chevet', 2.19, -1.2, SOL),
    ('spots', 0.72, -1.7, 2.94), ('caisse', 8.78, -0.3, SOL), ('linge', 3.68, -0.65, SOL), ('galons', 9.07, -1.75, SOL), ('lampe-sauge', 9.42, -2.25, SOL), ('etoffe-raye', 3.83, -0.4, SOL), ('etoffe-fleurs', 4.47, -2.45, SOL), ('etoffe-ocre', 4.37, -2.35, SOL)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='salon', comptoirs=(), depart=0.0, prof=PROF, haut=HAUT):
    """La pièce dans l'un des trois `STYLES` ; `comptoirs` [(s0, s1)], dessus à `COMPTOIR`, la façade à 2 m de la vitre. Le mur peint en fait le tour, lu depuis `depart`."""
    with A.dedans():
        SC.coque(A, STYLES[style], MUR, depart, prof, haut)
        for a, b in comptoirs: SC.comptoir(A, a, b, COMPTOIR, {'salon': 'chene', 'nuit': 'pin', 'etoffes': 'noyer'}[style], {'salon': 'c-ivoire', 'nuit': 'chene', 'etoffes': 'chene'}[style], 'c-chocolat', {'salon': 'lames', 'nuit': 'cadres', 'etoffes': 'cadres'}[style])
def poser(A, liste): SC.poser(A, liste, PIECES)
SALLE = dict(style='salon')
def modele(): return SC.modele(sys.modules[__name__], 'noyer')


DEMOS = {
    'etroite': dict(largeur=4.6, porte=(3.4, 4.4), salle=dict(style='etoffes'), pieces=[('rideau-terre', 1.05, -0.4, SOL), ('etoffe-fleurs', 2.6, -0.4, SOL), ('table-coupe', 1.5, -1.6, SOL), ('rouleaux', 3.2, -2.7, SOL), ('osier', 1.5, -1.5, 2.1)]),
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='salon', comptoirs=((5.5, 7.0),)), pieces=[
        ('canape-angle', 1.4, -1.95, SOL), ('gigogne', 0.8, -0.65, SOL), ('fauteuil-coque', 3.4, -0.8, SOL, -40), ('arc', 3.3, -2.4, SOL), ('chaises-mur', 4.2, FOND, 1.45), ('caisse', 6.2, -2.2, COMPTOIR), ('bibliotheque', 7.7, -2.75, SOL), ('table-ronde', 7.9, -0.95, SOL), ('couvert', 7.9, -0.95, TABLE), ('chaise-canne', 7.05, -0.9, SOL, 90), ('chaise-noyer', 8.7, -0.95, SOL, -90),
        ('buffet', 9.35, -2.72, SOL), ('lampe-sauge', 9.85, -2.72, BUFFET), ('miroir', 9.2, FOND, 1.35)]),
}
