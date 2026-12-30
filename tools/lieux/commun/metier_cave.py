"""T1062 (docs/lieux/devantures-hd.md, « Les métiers du lot C ») : le dedans d'un caviste, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Trois murs dans le même atlas (`STYLES`) : `casiers` (chêne, bouteilles couchées en losanges et caisses), `ambre` (noyer, eaux-de-vie éclairées par-derrière) et
`craie` (pierre blanche, niches voûtées, bouteilles sur pupitre). Une bouteille debout : la moitié vue de la rue, son étiquette et sa capsule, environ 40 triangles. Aucun nom de vin : les étiquettes n'ont que des filets."""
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

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'cave', 4.0, 3.0, 2.95, 0.52, (1.08, 1.0, 0.88)
LAMPES = [(0.9 + 1.7 * k, -0.45, 2.6, 0.9) for k in range(int(L / 1.7))] + [(1.6 + 2.2 * k, -1.5, 2.5, 1.2) for k in range(int(L / 2.2))] + [(0.8 + 1.8 * k, -2.35, 2.7, 0.9) for k in range(int(L / 1.8))]
PART = 2.76; MUR, HAUTEUR, FOND = 3 * PART, HAUT - SOL, -PROF + 0.004
COMPTOIR, TONNEAU, GONDOLE = SOL + 1.0, SOL + 0.92, SOL + 0.76                          # les dessus où l'on pose
STYLES = {n: dict(sol=s, mur=(PART * i + 0.02, PART * (i + 1) - 0.02)) for i, (n, s) in enumerate((('casiers', ('pierre', 'dalles', 0.5)), ('ambre', ('noyer', 'lames', 0.15)), ('craie', ('pierre', 'dalles', 0.4))))}

MATIERES = {
    'chene': ((176, 126, 78), 'bois', 0.26, 0.6, 0.0, 4), 'noyer': ((92, 56, 38), 'bois', 0.24, 0.5, 0.0, 4), 'pin': ((216, 180, 126), 'bois', 0.22, 0.8, 0.0, 6), 'osier': ((184, 138, 84), 'toile', 0.3, 0.9, 0.0, 22),
    'verre': ((38, 58, 40), 'peint', 0.02, 0.35, 0.25, 3), 'cuivre': ((206, 118, 72), 'brosse', 0.07, 0.5, 0.45, 5), 'argent': ((206, 206, 202), 'brosse', 0.05, 0.5, 0.45, 5), 'pierre': ((200, 188, 164), 'pierre', 0.14, 0.9, 0.0, 6)}
COULEURS = {'lumiere': (255, 240, 212), 'c-noir': (32, 30, 32), 'c-blanc': (244, 238, 224), 'c-creme': (236, 222, 190), 'c-bordeaux': (104, 24, 38), 'c-rouge': (164, 40, 38), 'c-or': (206, 164, 88, 0.5), 'c-ambre': (190, 106, 34), 'c-miel': (222, 156, 62), 'c-paille': (218, 206, 128), 'c-rose': (228, 150, 132), 'c-nuit': (30, 38, 60), 'c-sapin': (32, 66, 52), 'c-verre2': (74, 92, 44), 'c-cire': (128, 30, 34), 'c-gris': (128, 126, 122),
            'c-fer': (62, 58, 56), 'c-papier': (222, 206, 172), 'c-terre': (168, 96, 62), 'c-feuille': (84, 112, 62), 'c-feuille2': (122, 146, 82), 'c-chocolat': (64, 42, 32), 'c-raisin': (74, 38, 70), 'c-liege': (196, 152, 104), 'c-bleu': (52, 84, 128)}
VERRES, PAPIERS, CIRES = ((38, 58, 40), (60, 76, 38), (32, 40, 34), (104, 74, 34)), ((240, 228, 198), (214, 190, 142), (248, 244, 234), (120, 30, 38), (34, 44, 66)), ((112, 26, 38), (206, 164, 88), (30, 30, 32), (32, 66, 52), (176, 60, 40))


# ---------------------------------------------------------------- les images
def ardoise(l=96, h=140):
    """L'ardoise du caviste : trois mots à la craie, une grappe, des filets."""
    m = 4; im = Image.new('RGB', (l * m, h * m), (38, 42, 42)); d = ImageDraw.Draw(im); R = random.Random(2); C = (238, 234, 220)
    for _ in range(26): x, y = R.random() * l * m, R.random() * h * m; d.line([(x, y), (x + R.uniform(-60, 60), y + 9)], (46, 50, 50), 10)
    c = l * m / 2; mots = ((104, 'ROUGE', (214, 96, 84)), (82, 'BLANC', (238, 226, 160)), (60, 'ROSE', (236, 168, 150)), (38, 'BULLES', C)); [E.mot(d, c, (h - y) * m, 13 * m, t, k, 0.16) for y, t, k in mots]
    for i, (x, y) in enumerate(((0, 0), (1, 0), (2, 0), (0.5, 0.85), (1.5, 0.85), (1, 1.7))): X, Y = c - 26 + 26 * x, 26 + 26 * y; d.ellipse([X - 13, Y - 13, X + 13, Y + 13], (150, 90, 150), C, 3)
    d.line([(c - 20 * m, (h - 28) * m), (c + 20 * m, (h - 28) * m)], C, 5); [d.line([(c - 26 * m, (h - y) * m), (c + (10 + 5 * (y % 3)) * m, (h - y) * m)], (170, 168, 158), 5) for y in (20, 12)]; return Atelier.image(im.resize((l, h), Image.LANCZOS))
def pochoir(k, l=96, h=64):
    """Le flanc d'une caisse de bois marqué au fer : un cadre, une grappe ou un château ou une gerbe, jamais un nom."""
    m = 4; im = Image.new('RGB', (l * m, h * m), (214, 178, 124)); d = ImageDraw.Draw(im); R = random.Random(k); [d.line([(0, y), (l * m, y + R.uniform(-8, 8))], tuple(int(v * R.uniform(0.86, 1.06)) for v in (214, 178, 124)), 7) for y in range(0, h * m, 9)]
    [d.line([(0, q * h * m / 3), (l * m, q * h * m / 3)], (120, 88, 54), 6) for q in (1, 2)]; C = ((74, 34, 34), (52, 44, 40), (96, 50, 30))[k]; c = l * m / 2; d.rectangle([24, 22, l * m - 24, h * m - 22], None, C, 7)
    if k == 0:
        for i, n in enumerate((4, 3, 2, 1)): [d.ellipse([c - n * 13 + 26 * j, 74 + 24 * i, c - n * 13 + 26 * j + 24, 98 + 24 * i], C) for j in range(n)]
        d.line([(c, 74), (c + 10, 44)], C, 8); d.polygon([(c + 8, 62), (c + 60, 40), (c + 44, 74)], C)
    elif k == 1: d.rectangle([c - 56, 110, c + 56, 180], C); [d.rectangle([x - 18, 82, x + 18, 180], C) for x in (c - 60, c + 60)]; [d.polygon([(x - 24, 84), (x, 46), (x + 24, 84)], C) for x in (c - 60, c + 60)]; d.polygon([(c - 40, 112), (c, 74), (c + 40, 112)], C); d.rectangle([c - 12, 142, c + 12, 180], (214, 178, 124))
    else: [d.line([(c, 186), (c + x, 66)], C, 7) for x in (-56, -28, 0, 28, 56)]; [d.ellipse([c + x * t - 9, 186 - 120 * t - 14, c + x * t + 9, 186 - 120 * t + 14], C) for x in (-56, -28, 0, 28, 56) for t in (0.78, 0.9, 1.0)]; d.rectangle([c - 26, 142, c + 26, 156], C)
    return Atelier.image(im.resize((l, h), Image.LANCZOS))
def casier(l=112, h=112):
    """Un casier plein : dix-huit culs et cols de bouteilles couchées, chacun dans l'ombre de sa case."""
    p = Peinture(0.75, 0.75, (l, h), (34, 22, 18)); R = random.Random(8)
    for i in range(6):
        for j in range(6): _cul(p, R, 0.0625 + 0.125 * i, 0.06 + 0.125 * j, 0.052)
    return p.finir()


def _cul(p, R, x, y, r):
    """Une bouteille couchée vue du col ou du cul."""
    v = teinte(R, VERRES[R.randrange(4)], 0.15)
    if R.random() < 0.55: c = CIRES[R.randrange(5)]; p.boule(x, y, r, r, 0.03, v, 0, 0.1, 0.7); p.boule(x, y, r * 0.46, r * 0.46, 0.055, c, 0, 0.2, 0.9); p.boule(x - r * 0.12, y + r * 0.14, r * 0.14, r * 0.14, 0.06, tuple(min(255, q * 1.8 + 30) for q in c), 0, 0.1)
    else: p.boule(x, y, r, r, 0.045, v, 0, 0.12, 0.7); p.boule(x, y, r * 0.55, r * 0.55, 0.03, tuple(q * 0.5 for q in v), 0, 0.02); p.boule(x - r * 0.4, y + r * 0.42, r * 0.17, r * 0.14, 0.055, (170, 190, 150), 0, 0.05)
def _debout(p, R, x, y, h, v, e=0.04, papier=None, cire=None):
    """Une bouteille debout, son étiquette et sa capsule."""
    r = h * R.uniform(0.118, 0.14); p.tour(x, y, [(0, r), (h * 0.56, r), (h * 0.72, r * 0.4), (h * 0.98, r * 0.36), (h, r * 0.42)], e, v, 0.75); q = papier or PAPIERS[R.randrange(5)]; b = R.uniform(0.12, 0.2)
    p.boite(x - r * 0.86, x + r * 0.86, y + h * b, y + h * (b + 0.26), e + r * 0.9, q); p.boite(x - r * 0.6, x + r * 0.6, y + h * (b + 0.15), y + h * (b + 0.175), e + r * 0.92, (90, 60, 46) if sum(q) > 400 else (214, 180, 110)); p.boite(x - r * 0.4, x + r * 0.4, y + h * 0.78, y + h, e + r * 0.5, cire or CIRES[R.randrange(5)])
def _mur(A):
    """Trois murs de 2,76 m."""
    p = Peinture(MUR, HAUTEUR, (704, 256), (190, 176, 150)); R = random.Random(23); halos = []
    # 1. les casiers : deux travées de losanges, une d'étagères, un rang de caisses au sol
    p.boite(0, PART, 0, HAUTEUR, 0.0, (52, 34, 24)); w = PART / 3
    for t in range(3):
        x0, x1 = w * t + 0.045, w * (t + 1) - 0.045
        if t != 1:
            for j in range(12):
                for i in range(7):
                    x, y = x0 + 0.06 + (x1 - x0 - 0.12) * i / 6, 0.73 + 0.128 * j
                    if y < 2.2: _cul(p, R, x, y, 0.054)
            z, X, Y = p._zone(x0, x1, 0.66, 2.24); q = (x1 - x0) / 2
            m = (np.abs(((X - x0) + (Y - 0.66)) % q - 0) < 0.022) | (np.abs(((X - x0) - (Y - 0.66)) % q) < 0.022); p.e[z] = np.where(m, 0.09, p.e[z]); p.c[z][m] = lin((170, 120, 74))
        else:
            for n in range(4):
                y = 0.68 + 0.4 * n; x = x0 + 0.06
                while x < x1 - 0.04: _debout(p, R, x, y, R.uniform(0.29, 0.32), teinte(R, VERRES[(n + int(x * 9)) % 4], 0.12)); x += R.uniform(0.088, 0.1)
                p.boite(x0, x1, y - 0.03, y, 0.1, (176, 126, 78)); halos.append(((x0 + x1) / 2, y + 0.3, 0.3))
        for k in range(2): X0, X1 = x0 + (x1 - x0) * k / 2 + 0.012, x0 + (x1 - x0) * (k + 1) / 2 - 0.012; c = teinte(R, (206, 168, 114), 0.07); p.boite(X0, X1, 0.1, 0.56, 0.12, c); [p.boite(X0, X1, y, y + 0.008, 0.112, (110, 80, 48)) for y in (0.25, 0.41)]; p.boite(X0 + 0.07, X1 - 0.07, 0.19, 0.2, 0.121, (90, 44, 36)); p.boite(X0 + 0.07, X1 - 0.07, 0.46, 0.47, 0.121, (90, 44, 36)); [p.boule((X0 + X1) / 2 + a * 0.045, 0.37 - 0.04 * b, 0.022, 0.022, 0.125, (90, 44, 36), 0, 0.05) for b, l in enumerate(((-1, 0, 1), (-0.5, 0.5), (0,))) for a in l]
    [p.boite(max(0, w * t - 0.045), min(PART, w * t + 0.045), 0, HAUTEUR, 0.13, (170, 120, 74)) for t in range(4)]; p.boite(0, PART, 0.58, 0.655, 0.14, (186, 134, 84)); p.boite(0, PART, 2.26, 2.36, 0.14, (186, 134, 84)); p.boite(0, PART, 2.36, HAUTEUR, 0.05, (196, 180, 150)); p.boite(0, PART, 0, 0.1, 0.08, (60, 40, 30))
    # 2. l'ambre : noyer et tablettes de verre éclairées, chaque flacon de sa forme
    a = PART; p.boite(a, a + PART, 0, HAUTEUR, 0.12, (70, 42, 30)); w = PART / 3; F = ((196, 104, 26), (226, 156, 54), (150, 66, 20), (214, 128, 40), (236, 190, 96), (92, 34, 20), (222, 226, 214))
    for t in range(3):
        x0, x1 = a + w * t + 0.06, a + w * (t + 1) - 0.06
        for n, (y, h) in enumerate(((0.78, 0.38), (1.2, 0.36), (1.6, 0.36), (2.0, 0.36), (2.4, 0.28))):
            z, X, Y = p._zone(x0, x1, y, y + h); p.e[z] = 0.0; p.c[z] = lin((226, 156, 74)) * (0.4 + 1.5 * np.exp(-((Y - y) / (h * 0.5)) ** 2))[..., None]; x = x0 + 0.065; k = 0
            while x < x1 - 0.05:
                H = min(h - 0.05, R.uniform(0.24, 0.31)); r = R.uniform(0.036, 0.05); c = teinte(R, F[(k + 2 * n + 3 * t) % 7], 0.12); f = (k // 2 + n + t) % 3
                if f == 0: p.tour(x, y, [(0, r), (H * 0.6, r), (H * 0.7, r * 0.45), (H * 0.86, r * 0.4)], 0.04, c, 0.85)
                elif f == 1: p.boite(x - r, x + r, y, y + H * 0.62, 0.05, c, 0.8); p.boite(x - r * 0.35, x + r * 0.35, y + H * 0.62, y + H * 0.84, 0.05, c)
                else: p.tour(x, y, [(0, r * 0.7), (H * 0.3, r * 1.15), (H * 0.5, r), (H * 0.65, r * 0.4), (H * 0.86, r * 0.36)], 0.04, c, 0.85)
                p.boite(x - r * 0.42, x + r * 0.42, y + H * 0.84, y + H, 0.07, CIRES[(k * 2 + n) % 5] if k % 3 else (120, 76, 44)); q = PAPIERS[(k * 3 + n) % 5]; p.boite(x - r * 0.75, x + r * 0.75, y + H * 0.16, y + H * 0.42, 0.095, q); p.boite(x - r * 0.45, x + r * 0.45, y + H * 0.3, y + H * 0.325, 0.097, (100, 66, 44)); x += 2 * r + R.uniform(0.012, 0.024); k += 1
            p.boite(x0, x1, y - 0.028, y, 0.1, (196, 150, 84)); halos.append(((x0 + x1) / 2, y + 0.06, 0.28))
        for q in range(2): X0 = x0 + (x1 - x0) * q / 2 + 0.012; X1 = X0 + (x1 - x0) / 2 - 0.024; p.boite(X0, X1, 0.14, 0.68, 0.14, (90, 56, 38)); p.boite(X0 + 0.05, X1 - 0.05, 0.19, 0.63, 0.125, (74, 45, 31)); p.boule(X1 - 0.03 if q == 0 else X0 + 0.03, 0.42, 0.013, 0.013, 0.16, (206, 164, 88), 0, 0.2)
    p.boite(a, a + PART, 0, 0.1, 0.06, (44, 28, 20)); p.boite(a, a + PART, 2.72, HAUTEUR, 0.15, (90, 56, 38)); [p.boite(max(a, a + w * t - 0.014), min(a + PART, a + w * t + 0.014), 0.1, 2.72, 0.15, (112, 70, 46)) for t in range(4)]
    # 3. la craie : blocs de pierre blanche, trois niches en plein cintre, la première à pupitre de bouteilles inclinées
    a = 2 * PART; p.boite(a, a + PART, 0, HAUTEUR, 0.0, (150, 138, 116))
    for j in range(8):
        x = a - 0.35 * (j % 2)
        while x < a + PART: l = 0.7; p.boite(max(a, x + 0.005), min(a + PART, x + l - 0.005), 0.36 * j, 0.36 * j + 0.352, 0.012 + R.uniform(0, 0.012), teinte(R, (216, 206, 182), 0.05)); x += l
    for t, (x, l) in enumerate(((0.48, 0.74), (1.38, 0.74), (2.28, 0.74))):
        x += a; r = l / 2; z, X, Y = p._zone(x - r - 0.09, x + r + 0.09, 0.62, 2.1 + r + 0.09); D = np.where(Y < 2.1, np.abs(X - x), np.hypot(X - x, Y - 2.1)); m = (D < r + 0.09) & (D >= r); p.e[z] = np.where(m, 0.06, p.e[z]); p.c[z][m] = lin((236, 226, 202)); m = (D < r) & (Y > 0.68); p.e[z] = np.where(m, -0.16, p.e[z]); p.c[z] = np.where(m[..., None], lin((214, 178, 118)) * (0.8 + 0.7 * np.exp(-((Y - 2.2) / 0.5) ** 2))[..., None], p.c[z])
        for n, y in enumerate((0.72, 1.14, 1.56, 1.98)):
            m = 5 if n < 3 else 3
            for k in range(m):
                X_ = x + (k - (m - 1) / 2) * 0.138; v = ((44, 62, 40), (28, 38, 32), (196, 176, 96), (222, 146, 126))[(n + t + (k == 2)) % 4]; H = 0.33; c = ((206, 164, 88), (30, 38, 60), (128, 30, 34))[(t + n) % 3]
                p.tour(X_, y, [(0, 0.05), (0.15, 0.05), (0.23, 0.024), (0.31, 0.02), (H, 0.024)], -0.1, v, 0.8); p.boite(X_ - 0.026, X_ + 0.026, y + 0.2, y + H, -0.075, c); p.boite(X_ - 0.04, X_ + 0.04, y + 0.045, y + 0.125, -0.05, (246, 240, 224)); p.boite(X_ - 0.026, X_ + 0.026, y + 0.08, y + 0.088, -0.049, (180, 140, 70))
            p.boite(x - r, x + r, y - 0.03, y, -0.03, (176, 126, 78))
        halos.append((x, 2.0, 0.6))
    p.boite(a, a + PART, 0, 0.14, 0.05, (176, 164, 140)); p.boite(a, a + PART, 0.6, 0.66, 0.07, (236, 226, 202))
    def lampe(X, Y):
        v = 0.88 + 0.28 * np.exp(-((Y - 2.4) / 0.7) ** 2)
        for c, y, f in halos: v = v + f * 0.6 * np.exp(-((X - c) / 0.4) ** 2 - ((Y - y) / 0.35) ** 2)
        return v
    A.fond(p.finir(lampe) * np.array((1.05, 1.0, 0.9)))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 576, 512, 640)))
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A
    CA._colonnes(P, 'verre', [q for k in range(9) for x in (56 * k,) for q in ((x, x + 20, (34, 52, 36)), (x + 20, x + 25, (150, 176, 130)), (x + 25, x + 40, (44, 66, 42)), (x + 40, x + 56, (22, 34, 26)))])
    for nom, C in (('argent', ((206, 206, 202), (250, 250, 246), (128, 130, 134), (226, 226, 222), (158, 160, 164))), ('cuivre', ((172, 124, 94), (214, 176, 146), (122, 82, 60), (188, 140, 108), (146, 100, 74)))): CA._colonnes(P, nom, [(x, x + w, C[i]) for k in range(9) for i, (x, w) in enumerate(((56 * k, 16), (56 * k + 16, 8), (56 * k + 24, 12), (56 * k + 36, 14), (56 * k + 50, 6)))])
    _mur(A); A.tuile('ardoise', ardoise(), 0.9); [A.tuile('caisse-%d' % k, pochoir(k), 0.85) for k in range(3)]; A.tuile('casier', casier(), 0.4)


# ---------------------------------------------------------------- les pièces : `s` à droite, `d` vers la rue, `z` depuis leur support
PAP, CIR = ('c-creme', 'c-papier', 'c-blanc', 'c-bordeaux', 'c-nuit'), ('c-bordeaux', 'c-or', 'c-noir', 'c-sapin', 'c-cire')
def bouteille(A, s, d, z, k=0, h=0.31, r=0.038, verre='verre', papier=None, cire=None, n=10, genre='vin'):
    """Une bouteille debout, vue de la rue. `genre` : `vin` (épaule droite), `bulles` (épaule coulée, coiffe haute), `carree` (flacon d'eau-de-vie)."""
    papier, cire = papier or PAP[k % 5], cire or CIR[(k * 2 + 1) % 5]
    if genre == 'carree':
        A.bloc(s - r, s + r, d - r * 0.7, d + r * 0.7, z, z + h * 0.6, verre, 'fagd'); A.pan(s - r * 0.8, s + r * 0.8, z + h * 0.12, z + h * 0.44, d + r * 0.7 + 0.001, papier); A.face([(s - r, d + r * 0.7, z + h * 0.6), (s + r, d + r * 0.7, z + h * 0.6), (s + 0.013, d + 0.012, z + h * 0.7), (s - 0.013, d + 0.012, z + h * 0.7)], verre, (0, 0.6, 0.8)); A.tour(s, d, z + h * 0.68, [(0.014, 0), (0.014, h * 0.12)], verre, 6, demi=True); A.tour(s, d, z + h * 0.8, [(0.018, 0), (0.018, h * 0.18), (0, h * 0.185)], cire, 6); return
    e = (0.62, 0.79) if genre == 'vin' else (0.46, 0.76); A.tour(s, d, z, [(r, 0), (r, h * e[0]), (r * 0.4, h * e[1])], verre, n, demi=True); A.tour(s, d, z + h * 0.16, [(r + 0.001, 0), (r + 0.001, h * 0.28)], papier, n, demi=True); a = h * (e[1] - 0.01 if genre == 'vin' else 0.66); A.tour(s, d, z + a, [(r * 0.42 if genre == 'vin' else r * 0.68, 0), (r * 0.4, h * 0.13), (r * 0.42, h - a), (0, h - a + 0.002)], cire, 6)
def couchee(A, s, d, z, k=0, h=0.3, r=0.037, verre='verre', a=0.0):
    """Une bouteille couchée, le col vers la rue."""
    c, q = math.cos(a), math.sin(a); w = (q, c, 0); P = lambda t: (s + q * t, d + c * t, z + r); anneaux(A, P(-h / 2), w, [(r, 0), (r, h * 0.6), (r * 0.4, h * 0.77)], verre, 8, dur=0.1); anneaux(A, P(h * 0.26), w, [(r * 0.42, 0), (r * 0.42, h * 0.23), (0, h * 0.235)], CIR[k % 5], 6, dur=0.3); anneaux(A, P(-h * 0.3), w, [(r + 0.001, 0), (r + 0.001, h * 0.28)], PAP[k % 5], 8, dur=0.1)
def tonneau(A, s, d, z, r=0.3, h=0.92, n=16):
    """Un fût debout : douelles, cinq cercles de fer, fond de bois."""
    A.tour(s, d, z, [(r * 0.84, 0), (r * 0.97, h * 0.25), (r, h * 0.5), (r * 0.97, h * 0.75), (r * 0.84, h)], 'chene', n); A.tour(s, d, z, [(r * 0.84, h), (r * 0.79, h - 0.004), (0, h - 0.003)], 'chene', n)
    for y, q in ((0.05, 0.875), (0.2, 0.95), (0.74, 0.973), (0.9, 0.9)): A.tour(s, d, z + h * y, [(r * q + 0.004, 0), (r * (q + (0.02 if y < 0.5 else -0.02)) + 0.004, h * 0.045)], 'c-fer', n)
def fut(A): tonneau(A, 0, 0, 0)
def degustation(A):
    """Le fût de dégustation : trois bouteilles, quatre verres, un tire-bouchon."""
    tonneau(A, 0, 0, 0); H = 0.918; bouteille(A, -0.1, -0.05, H, 0); bouteille(A, 0.02, -0.1, H, 2, verre='c-paille', cire='c-or'); [verre(A, x, y, H, v) for x, y, v in ((0.13, -0.02, 'c-bordeaux'), (0.06, 0.1, 'c-bordeaux'), (-0.06, 0.13, 'c-paille'), (-0.17, 0.08, 'c-rose'))]
def verre(A, s, d, z, vin, h=0.19): A.tour(s, d, z, [(0.032, 0), (0.004, 0.008), (0.004, h * 0.45)], 'argent', 6); A.tour(s, d, z + h * 0.45, [(0.004, 0), (0.034, h * 0.2)], vin, 7); A.tour(s, d, z + h * 0.65, [(0.034, 0), (0.0, 0.001)], vin, 7, k=1.1); A.tour(s, d, z + h * 0.65, [(0.034, 0), (0.028, h * 0.35)], 'argent', 7)
def caisse_(A, s, d, z, l, p, h, k, pleine=0, couche=False):
    """Une caisse de bois marquée ; `pleine` : tant de bouteilles debout qui en dépassent, `couche` : couchées dessus."""
    image = ('caisse-%d' % k, (0.02, 0, 0.98, 1)); A.face([(s - l / 2, d + p / 2, z), (s + l / 2, d + p / 2, z), (s + l / 2, d + p / 2, z + h), (s - l / 2, d + p / 2, z + h)], image, (0, 1, 0)); A.bloc(s - l / 2, s + l / 2, d - p / 2, d + p / 2, z, z + h, 'pin', 'agd', 0.8); fond = z + (h - 0.05 if pleine else h); A.plat(s - l / 2, s + l / 2, d - p / 2, d + p / 2, fond, 'osier' if pleine else 'pin')
    if pleine:
        [A.pan(s - l / 2, s + l / 2, fond, z + h, d - p / 2 + 0.012, 'pin', 0.8), A.joue(s - l / 2 + 0.012, d - p / 2, d + p / 2, fond, z + h, 'pin', 1), A.joue(s + l / 2 - 0.012, d - p / 2, d + p / 2, fond, z + h, 'pin', -1)]; n = (pleine + 1) // 2
        for i in range(pleine): bouteille(A, s - l / 2 + l * (i % n + 0.5) / n, d + (0.05 if i >= n else -0.06) * (p / 0.24), fond - 0.11, i + k, 0.31, 0.036, n=8)
def caisses(A): caisse_(A, -0.02, 0, 0, 0.54, 0.34, 0.2, 0); caisse_(A, 0.02, 0.0, 0.2, 0.5, 0.33, 0.19, 1); caisse_(A, -0.03, 0.01, 0.39, 0.5, 0.32, 0.2, 2, 6)
def caisse_ouverte(A): caisse_(A, 0, 0, 0, 0.52, 0.32, 0.22, 1, 6)
def coffret(A):
    """La caisse couchée ouverte sur sa paille, trois bouteilles à l'abri."""
    A.bloc(-0.22, 0.22, -0.17, 0.17, 0, 0.04, 'pin', 'fagdh', 0.8); A.plat(-0.2, 0.2, -0.155, 0.155, 0.041, 'osier'); [A.bloc(x0, x1, y0, y1, 0.04, 0.09, 'pin', 'fagdh', 0.8) for x0, x1, y0, y1 in ((-0.22, -0.2, -0.17, 0.17), (0.2, 0.22, -0.17, 0.17), (-0.2, 0.2, 0.155, 0.17), (-0.2, 0.2, -0.17, -0.155))]; [couchee(A, -0.13 + 0.13 * i, 0, 0.045, i * 2, 0.29, 0.037) for i in range(3)]
    A.face([(-0.22, -0.175, 0.05), (0.22, -0.175, 0.05), (0.22, -0.24, 0.4), (-0.22, -0.24, 0.4)], ('caisse-0', (0.02, 0, 0.98, 1)), (0, 1, 0.2)); A.face([(-0.22, -0.19, 0.05), (0.22, -0.19, 0.05), (0.22, -0.255, 0.4), (-0.22, -0.255, 0.4)], 'pin', (0, -1, -0.2)); A.face([(-0.22, -0.24, 0.4), (0.22, -0.24, 0.4), (0.22, -0.255, 0.4), (-0.22, -0.255, 0.4)], 'pin', (0, 0, 1))
def gondole(A):
    """Le meuble bas à deux rayons, 1,2 m ; dessus à 0,76 m."""
    A.bloc(-0.6, 0.6, -0.2, 0.2, 0.72, 0.76, 'noyer', 'fagdhb'); [A.bloc(x0, x1, -0.19, 0.19, 0, 0.72, 'noyer', 'fagd') for x0, x1 in ((-0.6, -0.565), (0.565, 0.6))]; A.pan(-0.565, 0.565, 0, 0.72, -0.17, 'noyer', 0.8); [A.bloc(-0.565, 0.565, -0.17, 0.17, z - 0.02, z, 'noyer', 'fh') for z in (0.08, 0.4)]; A.pan(-0.565, 0.565, 0, 0.06, 0.15, 'c-noir'); A.pan(-0.6, 0.6, 0, 0.72, -0.19, 'noyer', dos=True)
    for n, z in enumerate((0.08, 0.4)): [bouteille(A, -0.5 + 0.111 * i, 0.08 - 0.04 * (i % 2), z, i * 3 + n, 0.29, 0.037, ('verre', 'c-verre2', 'verre', 'c-paille')[(i + n) // 3 % 4], n=6) for i in range(10)]
def rangee(verres, papiers, cires, genre='vin', h=0.31, m=6):
    """Une rangée de bouteilles sur leur socle : six flacons, un plus grand au milieu."""
    def f(A):
        A.bloc(-0.4, 0.4, -0.09, 0.09, 0, 0.03, 'noyer', 'fagdh')
        for i in range(m): x = -0.33 + 0.66 * i / (m - 1); g = 1.0 + 0.1 * ((i * 5) % 3 == 1); bouteille(A, x, 0.02 - 0.03 * (i % 2), 0.03, i, h * g, (0.038 if genre == 'vin' else 0.044) * g, verres[i % len(verres)], papiers[i % len(papiers)], cires[i % len(cires)], 10, genre if genre != 'mixte' else ('carree', 'vin')[i % 2])
    return f
def magnum(A):
    """Trois formats du même vin : bouteille, magnum, jéroboam."""
    for x, h, k in ((-0.25, 0.33, 0), (-0.08, 0.44, 0), (0.17, 0.62, 0)): bouteille(A, x, 0, 0, k, h, h * 0.13, 'verre', 'c-creme', 'c-bordeaux', 14)
def seau(A):
    """Le seau d'argent, sa glace, deux bouteilles penchées, deux flûtes."""
    A.tour(-0.08, 0, 0, [(0.085, 0), (0.1, 0.02), (0.12, 0.2), (0.128, 0.215)], 'argent', 14); A.tour(-0.08, 0, 0.19, [(0.118, 0), (0, 0.012)], 'c-blanc', 14); [tube(A, [(-0.08 + g * 0.118, 0.02, 0.17), (-0.08 + g * 0.155, 0.0, 0.16), (-0.08 + g * 0.112, -0.02, 0.12)], 0.008, 'argent', 4) for g in (-1, 1)]
    for x, y, u, k in ((-0.12, 0.0, -0.35, 'c-or'), (-0.03, -0.03, 0.3, 'c-nuit')): w = (u, 0.0, 1.0); anneaux(A, (x, y, 0.13), w, [(0.044, 0), (0.044, 0.08), (0.024, 0.18)], 'verre', 10, dur=0.1); anneaux(A, (x + u * 0.13, y, 0.13 + 0.13), w, [(0.04, 0), (0.027, 0.045), (0.023, 0.12), (0, 0.125)], k, 8, dur=0.2)
    [flute(A, x, y, 0) for x, y in ((0.1, 0.07), (0.155, -0.02))]
def flute(A, s, d, z): A.tour(s, d, z, [(0.03, 0), (0.004, 0.008), (0.004, 0.08)], 'argent', 6); A.tour(s, d, z + 0.08, [(0.004, 0), (0.022, 0.04), (0.023, 0.09)], 'c-miel', 7); A.tour(s, d, z + 0.17, [(0.023, 0), (0.019, 0.035)], 'argent', 7)
def pyramide(A):
    """La pyramide de coupes : six, trois, une, dorées de vin mousseux."""
    def coupe(x, y, z): A.tour(x, y, z, [(0.03, 0), (0.005, 0.01), (0.005, 0.07), (0.05, 0.1), (0.052, 0.115)], 'argent', 8); A.tour(x, y, z, [(0.05, 0.108), (0, 0.107)], 'c-miel', 8)
    [coupe(-0.104 + 0.104 * i + 0.052 * j, 0.07 - 0.09 * j, 0) for j in range(3) for i in range(3 - j)]; [coupe(-0.052 + 0.104 * i + 0.052 * j, 0.035 - 0.09 * j, 0.115) for j in range(2) for i in range(2 - j)]; coupe(0, 0.01, 0.23)
def panier(A):
    """Le panier d'osier garni : trois bouteilles dans la paille, un nœud."""
    A.tour(0, 0, 0, [(0.12, 0), (0.17, 0.14), (0.178, 0.15)], 'osier', 14); A.tour(0, 0, 0.12, [(0.165, 0.0), (0, 0.03)], 'c-paille', 14); tube(A, [(-0.165, 0, 0.14), (-0.13, 0, 0.36), (0, 0, 0.44), (0.13, 0, 0.36), (0.165, 0, 0.14)], 0.01, 'osier', 5, dur=0.3); [bouteille(A, x, y, 0.09, k, 0.3, 0.037, v) for x, y, k, v in ((-0.08, 0.0, 1, 'verre'), (0.005, 0.03, 2, 'c-paille'), (0.085, 0.0, 3, 'c-verre2'))]; [A.face([(0, 0.176, 0.11), (g * 0.08, 0.17, 0.15), (g * 0.08, 0.17, 0.07)], 'c-rouge', (0, 1, 0)) for g in (-1, 1)]
def casier_(A):
    """Le casier de bois, 0,9 × 1,5 m : croisillons et bouteilles couchées, trois à demi sorties."""
    l, h = 0.45, 1.5; [A.bloc(x0, x1, -0.16, 0.16, 0, h, 'chene', 'fagd') for x0, x1 in ((-l, -l + 0.035), (l - 0.035, l))]; [A.bloc(-l + 0.035, l - 0.035, -0.16, 0.16, z0, z1, 'chene', 'fhb') for z0, z1 in ((0.0, 0.06), (0.75, 0.785), (h - 0.035, h))]; A.pan(-l, l, 0, h, -0.158, 'chene', dos=True)
    for z0, z1, q in ((0.06, 0.75, 0), (0.785, h - 0.035, 1)):
        a, b = -l + 0.035, l - 0.035; A.face([(a, 0.04, z0), (b, 0.04, z0), (b, 0.04, z1), (a, 0.04, z1)], ('casier', (0.0, 0, 1, 0.84) if q else (1, 0, 0, 0.84)), (0, 1, 0)); c = ((a + b) / 2, (z0 + z1) / 2)
        for (x, z), (u, w) in (((a, z0), (b, z1)), ((a, z1), (b, z0))): t = 0.022; A.face([(x, 0.15, z - t if z == z1 else z), (x, 0.15, z + t if z == z0 else z), (u, 0.15, w if w == z1 else w + t), (u, 0.15, w - t if w == z1 else w)] if z == z0 else [(x, 0.15, z - t), (u, 0.15, w), (u, 0.15, w + t), (x, 0.15, z)], 'chene', (0, 1, 0)); n = (-(w - z), 0, u - x); [A.face([(x, 0.04, z), (u, 0.04, w), (u, 0.15, w), (x, 0.15, z)], 'chene', tuple(g * v for v in n)) for g in (1, -1)]
    [couchee(A, x, 0.1, z, k) for x, z, k in ((-0.02, 0.063, 0), (0.06, 0.063, 1), (0.02, 0.788, 3), (-0.06, 0.788, 2))]
def pupitre(A):
    """Le pupitre du champenois : deux planches percées en chevalet, douze bouteilles la tête en bas."""
    for g in (1, -1): A.face([(-0.42, 0.3 * g, 0.004), (0.42, 0.3 * g, 0.004), (0.42, 0.02 * g, 1.2), (-0.42, 0.02 * g, 1.2)], 'chene', (0, g, 0.25)); A.face([(-0.42, 0.27 * g, 0.004), (0.42, 0.27 * g, 0.004), (0.42, 0.0, 1.17), (-0.42, 0.0, 1.17)], 'chene', (0, -g, -0.25), k=0.6); [A.face([(x, 0.3 * g, 0.004), (x, 0.27 * g, 0.004), (x, 0.0, 1.17), (x, 0.02 * g, 1.2)], 'chene', (q, 0, 0)) for x, q in ((-0.42, -1), (0.42, 1))]
    A.plat(-0.42, 0.42, -0.02, 0.02, 1.2, 'chene'); w = np.array((0.0, 0.9, 0.42)); w /= np.linalg.norm(w)
    for j in range(3):
        for i in range(4): z = 0.3 + 0.3 * j; x = -0.31 + 0.205 * i; y = 0.3 - 0.28 * z / 1.2; p = np.array((x, y, z)); anneaux(A, tuple(p - w * 0.01), tuple(w), [(0.022, 0), (0.042, 0.09), (0.044, 0.2), (0.03, 0.205), (0, 0.19)], ('verre', 'verre', 'c-verre2', 'verre')[(i + j) % 4], 9, dur=0.2); anneaux(A, tuple(p + w * 0.11), tuple(w), [(0.0452, 0), (0.0452, 0.06)], ('c-blanc', 'c-creme')[(i * j) % 2], 9, dur=0.1)
def alambic(A):
    """L'alambic de cuivre : cucurbite, chapiteau en col de cygne, serpentin dans son seau."""
    A.tour(-0.28, 0, 0, [(0.27, 0), (0.27, 0.2)], 'pierre', 14); A.tour(-0.28, 0, 0.2, [(0.24, 0), (0.27, 0.12), (0.26, 0.32), (0.12, 0.44)], 'cuivre', 18); A.tour(-0.28, 0, 0.64, [(0.11, 0), (0.12, 0.03), (0.17, 0.12), (0.12, 0.23), (0.05, 0.28)], 'cuivre', 16); [A.tour(-0.28, 0, z, [(r, 0), (r, 0.02)], 'c-or', 16) for z, r in ((0.5, 0.262), (0.63, 0.13))]
    tube(A, [(-0.28, 0, 0.9), (-0.26, 0, 1.06), (-0.12, 0, 1.12), (0.12, 0, 1.0), (0.3, 0, 0.78), (0.34, 0, 0.66)], 0.034, 'cuivre', 8, dur=0.2); A.tour(0.34, 0, 0, [(0.17, 0), (0.2, 0.68)], 'cuivre', 16); A.tour(0.34, 0, 0.66, [(0.198, 0.02), (0, 0.0)], 'c-bleu', 16, k=0.7); A.tour(0.34, 0, 0.3, [(0.189, 0), (0.189, 0.03)], 'c-or', 16); [A.tour(-0.28 + x, 0.262, z, [(0.0, -0.012), (0.012, 0), (0, 0.012)], 'c-or', 5) for x, z in ((-0.05, 0.4), (0.05, 0.4))]; tube(A, [(0.34, 0.17, 0.12), (0.34, 0.25, 0.1)], 0.014, 'c-or', 6)
def tonnelet(A):
    """Le petit fût couché sur son berceau, son robinet, un verre dessous."""
    [A.bloc(x - 0.02, x + 0.02, -0.12, 0.12, 0, 0.06, 'noyer', 'fagdh') for x in (-0.11, 0.11)]; anneaux(A, (0, -0.19, 0.18), (0, 1, 0), [(0.11, 0), (0.135, 0.1), (0.14, 0.19), (0.135, 0.28), (0.11, 0.38), (0.1, 0.375), (0, 0.375)], 'chene', 14, dur=0.4); [anneaux(A, (0, y, 0.18), (0, 1, 0), [(r, 0), (r, 0.02)], 'c-fer', 14, dur=0.2) for y, r in ((-0.15, 0.127), (-0.05, 0.143), (0.04, 0.143), (0.13, 0.127))]
    tube(A, [(0, 0.185, 0.11), (0, 0.24, 0.11), (0, 0.245, 0.085)], 0.009, 'c-or', 5); A.bloc(-0.018, 0.018, 0.215, 0.225, 0.12, 0.15, 'c-or', 'fagdh')
def dames(A):
    """Trois dames-jeannes dans leur osier."""
    for x, y, r, v in ((-0.2, -0.02, 0.2, 'c-verre2'), (0.18, 0.0, 0.16, 'verre'), (0.02, 0.17, 0.11, 'c-verre2')): A.tour(x, y, 0, [(r * 0.8, 0), (r, r * 0.6), (r * 0.94, r * 1.15)], 'osier', 13); A.tour(x, y, r * 1.15, [(r * 0.93, 0), (r * 0.6, r * 0.55), (r * 0.2, r * 0.8), (r * 0.17, r * 1.3), (r * 0.22, r * 1.35)], v, 12); A.tour(x, y, r * 2.48, [(r * 0.16, 0), (r * 0.18, r * 0.2), (0, r * 0.21)], 'c-liege', 7)
def ardoise_(A):
    """L'ardoise sur son chevalet, 0,5 × 1,1 m."""
    [tube(A, [(0.27 * g, 0.16, 0.007), (0.2 * g, -0.02, 1.2)], 0.014, 'chene', 4, dur=0.4) for g in (-1, 1)]; tube(A, [(0, -0.3, 0.01), (0, -0.03, 1.1)], 0.012, 'chene', 4, dur=0.4); f = lambda x, z: (x, 0.15 - 0.15 * z, z); A.face([f(-0.25, 0.32), f(0.25, 0.32), f(0.25, 1.05), f(-0.25, 1.05)], ('ardoise', (0, 0, 1, 1)), (0, 1, 0.15)); A.bloc(-0.29, 0.29, 0.09, 0.14, 0.27, 0.3, 'chene', 'fagdhb'); f2 = lambda x, z: (x, 0.135 - 0.15 * z, z); A.face([f2(-0.25, 0.32), f2(0.25, 0.32), f2(0.25, 1.05), f2(-0.25, 1.05)], 'c-noir', (0, -1, -0.15))
def echelle(A):
    """L'échelle de bibliothèque, à appuyer contre les casiers : pied à 0,45 m, tête au mur (2,2 m)."""
    [A.face([(x + e, 0.45, 0.004), (x + w + e, 0.45, 0.004), (x + w + e, 0.0, 2.2), (x + e, 0.0, 2.2)], 'chene', (0, 1, 0.2)) for x, e in ((-0.22, 0), (0.18, 0)) for w in (0.04,)]; [A.face([(x, 0.45, 0.004), (x, 0.39, 0.004), (x, -0.05, 2.2), (x, 0.0, 2.2)], 'chene', (g, 0, 0)) for x, g in ((-0.22, -1), (-0.18, 1), (0.18, -1), (0.22, 1))]; [A.bloc(-0.18, 0.18, 0.45 * (1 - z / 2.2) - 0.055, 0.45 * (1 - z / 2.2), z, z + 0.022, 'chene', 'fhb') for z in (0.28, 0.56, 0.84, 1.12, 1.4, 1.68, 1.96)]
def lustre(A):
    """La suspension de bouteilles : une planche de chêne pendue, cinq culs-de-bouteille allumés (`z` : la planche, 2,2 m)."""
    A.bloc(-0.55, 0.55, -0.07, 0.07, 0, 0.05, 'chene', 'fagdhb'); [tube(A, [(x, 0, 0.05), (x, 0, 0.75)], 0.005, 'c-noir', 3) for x in (-0.45, 0.45)]
    for i, x in enumerate((-0.44, -0.22, 0.0, 0.22, 0.44)): q = (0.06, 0.13, 0.03, 0.1, 0.07)[i]; tube(A, [(x, 0, 0.0), (x, 0, -q)], 0.004, 'c-noir', 3); A.tour(x, 0, -q - 0.24, [(0.04, 0), (0.04, 0.13), (0.016, 0.19), (0.016, 0.24)], ('verre', 'c-verre2', 'c-ambre')[i % 3], 9); A.tour(x, 0, -q - 0.245, [(0.0, 0), (0.037, 0.004)], 'lumiere', 9, k=2.6)
def caisse(A):
    """Sur le comptoir : l'écran de caisse de dos, une boîte de bouteille, des bouchons dans un bocal."""
    A.bloc(0.12, 0.42, -0.02, 0.0, 0.1, 0.32, 'c-noir', 'fagdhb'); A.bloc(0.25, 0.29, -0.05, -0.02, 0, 0.14, 'c-gris', 'fagd'); A.bloc(0.18, 0.36, -0.09, 0.05, 0, 0.012, 'c-noir', 'fgdh'); A.bloc(-0.36, -0.26, -0.05, 0.05, 0, 0.34, 'c-sapin', 'fgdh'); A.pan(-0.34, -0.28, 0.1, 0.22, 0.052, 'c-or'); A.tour(-0.13, 0, 0, [(0.07, 0), (0.075, 0.13), (0.05, 0.16)], 'c-liege', 12); A.tour(-0.13, 0, 0.16, [(0.052, 0), (0.052, 0.02), (0, 0.022)], 'c-fer', 10)
def spots(A):
    """Un rail et trois spots tournés vers la vitrine ; à poser au plafond."""
    A.bloc(-0.6, 0.6, -0.018, 0.018, -0.03, 0.005, 'c-noir', 'fagdb')
    for x in (-0.45, 0.0, 0.45): A.tour(x, 0, -0.08, [(0.012, 0), (0.012, 0.05)], 'c-noir', 4); anneaux(A, (x, -0.03, -0.09), (0, 0.8, -0.6), [(0.0, 0), (0.036, 0), (0.042, 0.11)], 'c-noir', 9, dur=0.2); anneaux(A, (x, 0.055, -0.154), (0, 0.8, -0.6), [(0.04, 0), (0, 0.002)], 'lumiere', 9, k=2.6, dur=0)


PIECES = {
    'fut': fut, 'degustation': degustation, 'caisses': caisses, 'caisse-ouverte': caisse_ouverte, 'coffret': coffret, 'gondole': gondole, 'rouges': rangee(('verre',), ('c-creme', 'c-blanc', 'c-papier'), ('c-bordeaux', 'c-noir', 'c-cire')), 'blancs': rangee(('c-paille', 'c-verre2'), ('c-blanc', 'c-creme'), ('c-or', 'c-sapin', 'c-blanc')),
    'roses': rangee(('c-rose',), ('c-blanc', 'c-papier'), ('c-blanc', 'c-or')), 'bulles': rangee(('verre', 'verre', 'c-verre2'), ('c-blanc', 'c-nuit', 'c-creme'), ('c-or', 'c-nuit', 'c-or', 'c-cire'), 'bulles', 0.33, 5), 'ambres': rangee(('c-ambre', 'c-miel', 'c-terre', 'c-ambre'), ('c-creme', 'c-nuit', 'c-papier', 'c-blanc', 'c-bordeaux'), ('c-liege', 'c-noir', 'c-or'), 'mixte', 0.31, 6),
    'magnum': magnum, 'seau': seau, 'pyramide': pyramide, 'panier': panier, 'casier': casier_, 'pupitre': pupitre, 'alambic': alambic, 'tonnelet': tonnelet, 'dames-jeannes': dames, 'ardoise': ardoise_, 'echelle': echelle, 'lustre': lustre, 'caisse': caisse, 'spots': spots}
MURALES = ()
SIEGES = {}
PENDUS = {'lustre': 2.2}                                                               # la hauteur de ce qui pend au plafond
MODELE = [
    ('pupitre', 0.54, -2.65, SOL), ('alambic', 0.67, -1.9, SOL), ('gondole', 0.72, -1.35, SOL), ('casier', 0.57, -0.95, SOL), ('dames-jeannes', 0.51, -0.45, SOL), ('fut', 1.32, -2.65, SOL), ('degustation', 1.37, -0.8, SOL), ('ardoise', 1.56, -2, SOL),
    ('echelle', 1.59, -1.75, SOL), ('caisses', 1.21, -0.3, SOL), ('coffret', 1.89, -2.7, SOL), ('caisse-ouverte', 1.78, -0.3, SOL), ('spots', 0.72, -2.9, 2.94), ('lustre', 0.67, -2.7, 2.2), ('rouges', 2.12, -1.15, SOL), ('blancs', 2.12, -0.9, SOL),
    ('roses', 2.12, -0.65, SOL), ('bulles', 2.27, -1.7, SOL), ('ambres', 2.27, -1.45, SOL), ('caisse', 2.28, -2.4, SOL), ('tonnelet', 2.06, -2.1, SOL), ('panier', 2.25, -0.35, SOL), ('seau', 2.41, -2.8, SOL), ('pyramide', 2.43, -2.1, SOL),
    ('magnum', 2.46, -2.6, SOL)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='casiers', comptoirs=(), depart=0.0, prof=PROF, haut=HAUT):
    """La pièce dans l'un des trois `STYLES` ; `comptoirs` [(s0, s1)], dessus à `COMPTOIR`, la façade à 2 m de la vitre. Le mur peint en fait le tour, lu depuis `depart`."""
    with A.dedans():
        SC.coque(A, STYLES[style], MUR, depart, prof, haut); c = {'casiers': ('pin', 'noyer', 'c-chocolat', 'lames'), 'ambre': ('c-sapin', 'cuivre', 'c-or', 'cadres'), 'craie': ('c-nuit', 'pierre', 'c-or', 'cadres')}[style]
        for a, b in comptoirs: SC.comptoir(A, a, b, COMPTOIR, *c)
def poser(A, liste): SC.poser(A, liste, PIECES)
SALLE = dict(style='casiers')
def modele(): return SC.modele(sys.modules[__name__], 'noyer')


G_, T_ = GONDOLE, TONNEAU
DEMOS = {
    'etroite': dict(largeur=4.6, porte=(3.4, 4.4), salle=dict(style='craie'), pieces=[('pupitre', 0.8, -0.6, SOL), ('gondole', 2.3, -0.45, SOL), ('bulles', 2.1, -0.45, G_), ('seau', 2.72, -0.42, G_), ('lustre', 1.6, -1.5, 2.2), ('fut', 1.5, -2.4, SOL)]),
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='casiers', comptoirs=((5.5, 7.0),)), pieces=[('caisses', 0.8, -0.5, SOL), ('degustation', 2.0, -0.6, SOL), ('gondole', 3.5, -0.5, SOL), ('rouges', 3.5, -0.5, G_), ('caisse', 6.2, -2.2, COMPTOIR), ('panier', 7.0, -0.5, SOL), ('ardoise', 8.0, -0.5, SOL), ('dames-jeannes', 9.4, -0.55, SOL), ('casier', 9.2, -2.8, SOL)]),
}
