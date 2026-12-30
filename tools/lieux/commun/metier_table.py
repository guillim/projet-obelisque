"""T1062 (docs/lieux/devantures-hd.md, « Les métiers du lot C ») : le dedans d'un magasin d'arts de la table, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Quatre murs dans le même atlas (`STYLES`) : `cuivre` (carreaux verts, batterie de cuisine pendue), `cristal` (laque nuit, verrerie éclairée), `faience` (panneaux pâles,
assiettes accrochées) et `lames` (noyer et barres de couteaux). Le cristal vient de `taille`, une matière à facettes claires et sombres : aucun verre transparent, donc aucun appel de plus."""
import math, random, sys

import numpy as np
from PIL import Image, ImageDraw

import etalages_pres as E
import metier_cafe as CA
import metier_hotel as HO
import salle_commune as SC
from devanture_pres import Atelier, Palette, Peinture, lin
from etalages_pres import SOL, teinte
from metier_bijoux import anneaux, poly, tube
from metier_hotel import mou

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'table', 5.0, 3.0, 2.95, 0.55, (1.06, 1.0, 0.91)
LAMPES = [(0.9 + 1.7 * k, -0.45, 2.6, 0.9) for k in range(int(L / 1.7))] + [(1.6 + 2.2 * k, -1.5, 2.5, 1.2) for k in range(int(L / 2.2))] + [(0.8 + 1.8 * k, -2.35, 2.7, 0.9) for k in range(int(L / 1.8))]
MUR, HAUTEUR, FOND = 8.28, HAUT - SOL, -PROF + 0.004
X0 = (0.0, 2.6, 4.5, 6.4, MUR)
COMPTOIR, ETAL, NAPPE, GRADIN = SOL + 0.96, SOL + 0.8, SOL + 0.752, SOL + 0.6                # les dessus où l'on pose
STYLES = {n: dict(sol=s, mur=(X0[i] + 0.02, X0[i + 1] - 0.02)) for i, (n, s) in enumerate((('cuivre', ('marbre', 'dalles', 0.4)), ('cristal', ('noyer', 'lames', 0.12)), ('faience', ('olivier', 'lames', 0.17)), ('lames', ('noyer', 'lames', 0.17))))}
STYLES['argent'] = dict(sol=STYLES['cristal']['sol'], mur=((X0[1] + X0[2]) / 2 + 0.02, X0[2] - 0.02))                    # la travée d'argent seule

MATIERES = {
    'olivier': ((190, 142, 88), 'bois', 0.26, 0.6, 0.0, 5), 'noyer': ((98, 62, 42), 'bois', 0.24, 0.55, 0.0, 4), 'cuivre': ((206, 118, 72), 'brosse', 0.07, 0.5, 0.45, 5), 'argent': ((206, 206, 202), 'brosse', 0.05, 0.5, 0.45, 5),
    'taille': ((214, 226, 230), 'peint', 0.02, 0.5, 0.3, 3), 'nappe': ((240, 234, 220), 'toile', 0.05, 0.95, 0.0, 8), 'laque': ((44, 74, 66), 'peint', 0.04, 0.7, 0.0, 6), 'marbre': ((214, 208, 196), 'pierre', 0.1, 0.75, 0.0, 6)}
COULEURS = {'lumiere': (255, 242, 216), 'c-noir': (34, 34, 36), 'c-blanc': (248, 246, 238), 'c-creme': (236, 222, 194), 'c-orange': (214, 92, 40), 'c-rouge': (164, 40, 38), 'c-bleu': (44, 84, 142), 'c-canard': (34, 104, 114), 'c-ciel': (168, 196, 208), 'c-olive': (120, 132, 74), 'c-jaune': (226, 176, 70), 'c-rose': (218, 160, 148), 'c-nuit': (30, 38, 62), 'c-or': (206, 164, 88, 0.5), 'c-acier': (186, 190, 194, 0.5), 'c-fonte': (56, 56, 60),
            'c-dedans': (232, 226, 210), 'c-corne': (92, 64, 44), 'c-bougie': (246, 236, 212), 'c-feuille': (78, 108, 62), 'c-citron': (238, 206, 84), 'c-tomate': (196, 52, 40), 'c-prune': (98, 44, 66), 'c-gris': (132, 132, 130), 'c-carton': (188, 154, 112), 'c-bordeaux': (96, 26, 36), 'c-velours': (38, 52, 92), 'c-terre': (176, 98, 66)}


# ---------------------------------------------------------------- les images
def assiette_image(k, n=64):
    """Le décor d'une assiette vue de face : 0 branches bleues, 1 filet or et rayons canard, 2 terre vernissée et citron, 3 fleur rouge."""
    m = n * 4; im = Image.new('RGB', (m, m), (250, 248, 240)); d = ImageDraw.Draw(im); c = m / 2; R = random.Random(k); rond = lambda r, f=None, o=None, w=1: d.ellipse([c - r * c, c - r * c, c + r * c, c + r * c], f, o, w)
    P = lambda r, a: (c + r * c * math.cos(a), c + r * c * math.sin(a))
    if k == 0:
        rond(0.97, None, (38, 76, 146), 10); rond(0.6, None, (38, 76, 146), 4)
        for i in range(14): a = 2 * math.pi * i / 14; d.line([P(0.66, a), P(0.9, a + 0.15)], (38, 76, 146), 5); [d.ellipse([x - 11, y - 11, x + 11, y + 11], (66, 110, 176)) for x, y in (P(0.78, a + 0.2),)]
        for a in (0.6, 2.2, 3.6, 5.1): d.line([P(0.05, a), P(0.46, a + 0.3)], (38, 76, 146), 6); [d.ellipse([P(q, a + 0.3)[0] - 14, P(q, a + 0.3)[1] - 9, P(q, a + 0.3)[0] + 14, P(q, a + 0.3)[1] + 9], (66, 110, 176)) for q in (0.24, 0.36, 0.48)]
    elif k == 1:
        rond(0.99, (28, 98, 108)); rond(0.66, (250, 248, 240)); [d.line([P(0.68, 2 * math.pi * i / 40), P(0.95, 2 * math.pi * i / 40)], (206, 164, 88), 4) for i in range(40)]; rond(0.97, None, (214, 172, 94), 9); rond(0.66, None, (214, 172, 94), 6); [d.polygon([P(0.3, 2 * math.pi * i / 8), P(0.1, 2 * math.pi * i / 8 + 0.4), P(0.1, 2 * math.pi * i / 8 - 0.4)], (214, 172, 94)) for i in range(8)]
    elif k == 2:
        rond(0.99, (214, 158, 62)); rond(0.95, None, (150, 84, 46), 12); rond(0.64, (240, 224, 188)); [d.ellipse([P(0.8, 2 * math.pi * i / 16)[0] - 12, P(0.8, 2 * math.pi * i / 16)[1] - 12, P(0.8, 2 * math.pi * i / 16)[0] + 12, P(0.8, 2 * math.pi * i / 16)[1] + 12], (96, 118, 66)) for i in range(16)]
        d.ellipse([c - 54, c - 34, c + 30, c + 40], (236, 196, 62)); d.ellipse([c + 4, c - 50, c + 62, c + 2], (246, 212, 92)); d.ellipse([c - 60, c - 56, c - 14, c - 30], (86, 118, 66))
    else:
        rond(0.97, None, (178, 50, 44), 14)
        for a in range(5): x, y = P(0.27, 2 * math.pi * a / 5); d.ellipse([x - 32, y - 32, x + 32, y + 32], (196, 62, 52))
        rond(0.13, (236, 186, 76)); [d.ellipse([P(0.76, 2 * math.pi * i / 10)[0] - 17, P(0.76, 2 * math.pi * i / 10)[1] - 11, P(0.76, 2 * math.pi * i / 10)[0] + 17, P(0.76, 2 * math.pi * i / 10)[1] + 11], (92, 126, 76) if i % 2 else (196, 62, 52)) for i in range(10)]
    return Atelier.image(im.resize((n, n), Image.LANCZOS)) * 1.12


def _assiette(p, x, y, r, k, e=0.03):
    """Une assiette peinte sur le mur, au décor `k`."""
    F = ((44, 84, 150), (30, 100, 110), (212, 156, 64), (184, 56, 48))[k]; p.boule(x, y, r, r, e, (250, 246, 236), 0, 0.12, 0.4); z, X, Y = p._zone(x - r, x + r, y - r, y + r); q = np.hypot(X - x, Y - y) / r; a = np.arctan2(Y - y, X - x)
    m = (q < 0.95) & (q > 0.68) & (np.cos(a * (9 + 2 * k)) > (-0.2 if k in (1, 2) else 0.2)) | (q < 0.93) & (q > 0.86) | (q < 0.34) & (np.cos(a * 5) > 0.1 - q); p.c[z][m] = lin(F)


def _argent(p, x0, x1, y, h, n, R):
    """Une tablette d'orfèvre sur velours bleu : timbales, plats debout, cafetières, chandeliers ou soupières d'argent, le reflet clair d'un côté et sombre de l'autre."""
    z, X, Y = p._zone(x0, x1, y, y + h); p.e[z] = 0.0; p.c[z] = lin((58, 74, 124)) * (0.6 + 0.9 * np.exp(-((Y - y - h * 0.4) / (h * 0.6)) ** 2))[..., None]; m = (6, 3, 4, 5, 3)[n]
    for k in range(m):
        x = x0 + (x1 - x0) * (k + 0.5) / m; c = tuple(q * R.uniform(0.97, 1.03) for q in (170, 174, 182)); vif, noir = (250, 250, 248), (112, 118, 128); t = lambda q, e=0.03: p.tour(x, y, q, e, c, 0.7); reflet = lambda a, b, q, l=0.007: (p.boite(x - q - l, x - q + l, y + a, y + b, 0.07, vif), p.boite(x + q, x + q + 1.6 * l, y + a, y + b, 0.07, noir))
        if n == 0: t([(0, 0.032), (0.012, 0.028), (0.02, 0.012), (0.04, 0.03), (0.13, 0.044)]); reflet(0.05, 0.12, 0.018)
        elif n == 1: r = (0.115, 0.14, 0.12)[k]; p.boule(x, y + r, r, r, 0.03, c, 0, 0.15, 0.6); p.boule(x, y + r, r * 0.8, r * 0.8, 0.04, noir, 0, 0.1, 0.9); p.boule(x + 0.004, y + r - 0.004, r * 0.74, r * 0.74, 0.045, (188, 192, 198), 0, 0.2, 0.8); p.boule(x - r * 0.25, y + r * 1.3, r * 0.3, r * 0.16, 0.06, vif, 0.6, 0.2)
        elif n == 2: t([(0, 0.045), (0.015, 0.035), (0.04, 0.06), (0.1, 0.066), (0.17, 0.04), (0.2, 0.034), (0.22, 0.038), (0.25, 0.014), (0.28, 0.012)]); reflet(0.04, 0.16, 0.026); p.boite(x + 0.06, x + 0.088, y + 0.15, y + 0.162, 0.04, (70, 44, 32)); p.boite(x + 0.078, x + 0.09, y + 0.07, y + 0.162, 0.04, (70, 44, 32)); p.boite(x - 0.092, x - 0.055, y + 0.14, y + 0.156, 0.035, c)
        elif n == 3: t([(0, 0.05), (0.015, 0.045), (0.03, 0.012), (0.09, 0.02), (0.1, 0.01), (0.17, 0.014), (0.18, 0.028), (0.2, 0.024)]); p.boite(x - 0.009, x + 0.009, y + 0.2, y + 0.33 - 0.03 * (k % 2), 0.03, (246, 238, 214)); p.boite(x - 0.006, x - 0.001, y + 0.04, y + 0.17, 0.05, vif)
        else: t([(0, 0.06), (0.02, 0.035), (0.04, 0.09), (0.1, 0.115), (0.115, 0.12), (0.12, 0.1), (0.17, 0.06), (0.19, 0.012), (0.215, 0.018)]); p.boite(x - 0.118, x + 0.118, y + 0.104, y + 0.112, 0.06, noir); reflet(0.05, 0.1, 0.05)
    p.boite(x0, x1, y - 0.03, y, 0.09, (206, 170, 102))
def _mur(A):
    """Quatre murs : `cuivre` 2,6 m, `cristal`, `faience` et `lames` 1,9 m chacun."""
    p = Peinture(MUR, HAUTEUR, (704, 256), (222, 214, 200)); R = random.Random(17); halos = []
    # 1. la cuisine : zelliges verts d'inégale teinte, une barre de casseroles de cuivre par taille, deux tablettes de cocottes
    a, b = X0[0], X0[1]; p.boite(a, b, 0, HAUTEUR, 0.0, (206, 200, 184))
    for i in range(20):
        for j in range(20): v = R.uniform(0.72, 1.22); p.boite(a + 0.13 * i + 0.004, a + 0.13 * (i + 1) - 0.004, 0.02 + 0.13 * j, 0.02 + 0.13 * (j + 1) - 0.007, 0.006, tuple(c * v for c in ((74, 122, 104), (88, 134, 112), (64, 110, 100))[(i * 3 + j * 7) % 3]))
    p.boite(a, b, 2.6, HAUTEUR, 0.03, (240, 232, 214)); p.boite(a, b, 2.18, 2.205, 0.07, (46, 42, 40))
    def casserole(x, y, r, c):
        p.boite(x - 0.012, x + 0.012, y - r, y + 0.02 + r * 0.4, 0.05, tuple(v * 0.75 for v in c)); p.boule(x, y - r * 1.75, r, r, 0.06, c, 0, 0.35, 0.8); p.boule(x, y - r * 1.75, r * 0.8, r * 0.8, 0.072, tuple(min(255, v * 1.12) for v in c), 0, 0.12, 0.6)
    x = 0.16
    for r in (0.15, 0.135, 0.12, 0.105, 0.095, 0.085): casserole(x + r, 2.12, r, teinte(R, (204, 112, 66), 0.05)); x += 2 * r + 0.045
    for x, r in ((1.72, 0.12), (2.02, 0.135), (2.36, 0.16)): casserole(x, 2.12, r, (62, 62, 66) if r != 0.135 else (182, 184, 186))
    def cocotte(x, y, r, c): p.boite(x - r, x + r, y, y + r * 0.95, 0.09, c, 0.75); p.boite(x - r * 1.18, x + r * 1.18, y + r * 0.66, y + r * 0.8, 0.095, c); p.boule(x, y + r * 0.97, r * 1.02, r * 0.3, 0.1, tuple(min(255, v * 1.1) for v in c), 0, 0.4); p.boule(x, y + r * 1.32, 0.02, 0.018, 0.11, (206, 164, 88), 0, 0.2)
    C = ((212, 88, 38), (44, 84, 142), (164, 40, 38), (34, 104, 114), (238, 226, 200), (120, 132, 74), (226, 176, 70), (56, 56, 60))
    for n, y in enumerate((1.18, 0.72)):
        p.boite(a, b, y - 0.035, y, 0.16, (176, 128, 78)); x = 0.18 + 0.05 * n
        for k in range(7 if n == 0 else 8):
            r = R.uniform(0.09, 0.145)
            if x + 2 * r > 2.52: break
            if (k + n) % 4 == 3: [p.boite(x + 0.02 + 0.01 * j, x + 2 * r - 0.02 - 0.01 * j, y + 0.05 * j, y + 0.05 * j + 0.044, 0.09, teinte(R, C[(k + j) % 8]), 0.5) for j in range(4)]
            else: cocotte(x + r * 1.1, y, r, teinte(R, C[(k * 3 + n * 2) % 8], 0.04))
            x += 2.3 * r + 0.06
    p.boite(a, b, 0, 0.66, 0.1, (236, 226, 206)); [p.boite(0.04 + 0.64 * k, 0.6 + 0.64 * k, 0.12, 0.62, 0.115, (226, 214, 192)) for k in range(4)]; [p.boule(0.32 + 0.64 * k, 0.5, 0.022, 0.022, 0.135, (150, 108, 60), 0, 0.2) for k in range(4)]; p.boite(a, b, 0, 0.09, 0.06, (60, 54, 48)); halos += [(0.8, 1.75, 0.5), (2.0, 1.75, 0.5)]
    # 2. le cristal et l'argent : deux travées de laque nuit ; à gauche verres à pied, carafes et vases éclairés par-derrière, à droite l'orfèvre (`argent` ne lit qu'elle)
    a, b = X0[1], X0[2]; p.boite(a, b, 0, HAUTEUR, 0.08, (28, 36, 60)); w = (b - a) / 2
    for i in range(2):
        x0, x1 = a + w * i + 0.07, a + w * (i + 1) - 0.07
        for n, (y, h) in enumerate(((0.78, 0.36), (1.18, 0.34), (1.56, 0.34), (1.94, 0.4), (2.38, 0.3))):
            if i: _argent(p, x0, x1, y, h, n, R); halos.append(((x0 + x1) / 2, y + 0.2, 0.3)); continue
            z, X, Y = p._zone(x0, x1, y, y + h); p.e[z] = 0.0; p.c[z] = lin((150, 172, 192)) * (0.75 + 1.1 * np.exp(-((Y - y) / (h * 0.55)) ** 2))[..., None]; genre = n; m = (7, 4, 8, 5, 6)[genre]
            for k in range(m):
                x = x0 + (x1 - x0) * (k + 0.5) / m; v = R.uniform(0.92, 1.06); c = tuple(q * v for q in ((250, 252, 252), (232, 244, 250), (250, 246, 236))[k % 3])
                if genre in (0, 2): p.tour(x, y, [(0, 0.033), (0.008, 0.03), (0.012, 0.005), (0.11, 0.005), (0.13, 0.03), (0.17, 0.042), (0.24, 0.034)][:7], 0.03, c, 0.6); p.boite(x - 0.03, x + 0.03, y + 0.165, y + 0.171, 0.06, (120, 150, 172)); genre == 2 and k % 2 and p.boite(x - 0.034, x + 0.034, y + 0.14, y + 0.165, 0.05, ((150, 40, 60), (40, 90, 140))[k % 4 // 2])
                elif genre == 1: p.tour(x, y, [(0, 0.07), (0.09, 0.085), (0.14, 0.06), (0.19, 0.024), (0.25, 0.03), (0.27, 0.012), (0.31, 0.022)], 0.03, c, 0.6); [p.boite(x - 0.06 + 0.03 * j, x - 0.052 + 0.03 * j, y + 0.02, y + 0.13, 0.06, (128, 156, 178)) for j in range(5)]
                elif genre == 3: p.tour(x, y, [(0, 0.05), (0.04, 0.055), (0.13, 0.05), (0.2, 0.075), (0.23, 0.08)], 0.03, c, 0.6); [p.boite(x - 0.045 + 0.022 * j, x - 0.038 + 0.022 * j, y + 0.01, y + 0.19, 0.06, (128, 156, 178)) for j in range(5)]
                else: p.tour(x, y, [(0, 0.036), (0.1, 0.044)], 0.03, c, 0.6); p.boite(x - 0.035, x + 0.035, y + 0.03, y + 0.036, 0.06, (128, 156, 178)); p.boite(x - 0.036, x + 0.036, y + 0.055, y + 0.061, 0.06, (128, 156, 178))
            p.boite(x0, x1, y - 0.03, y, 0.09, (206, 170, 102)); halos.append(((x0 + x1) / 2, y + 0.05, 0.25))
        for q in range(2): p.boite(x0 + (x1 - x0) * q / 2 + 0.01, x0 + (x1 - x0) * (q + 1) / 2 - 0.01, 0.14, 0.68, 0.1, (36, 46, 74)); p.boule(x0 + (x1 - x0) * (0.44 + 0.12 * q), 0.42, 0.012, 0.03, 0.12, (206, 170, 102), 0, 0.2)
    p.boite(a, b, 0, 0.1, 0.05, (18, 22, 36)); p.boite(a, b, 2.74, HAUTEUR, 0.12, (36, 46, 74))
    # 3. la faïence : panneaux bleu très pâle, assiettes accrochées en nuage, une crédence de piles et de soupières
    a, b = X0[2], X0[3]; p.boite(a, b, 0, HAUTEUR, 0.0, (178, 194, 196)); w = b - a; p.boite(a + 0.06, b - 0.06, 1.26, 2.72, 0.02, (232, 232, 224)); p.boite(a + 0.09, b - 0.09, 1.29, 2.69, 0.015, (188, 204, 206))
    for i, (x, y, r) in enumerate(((0.27, 2.48, 0.13), (0.62, 2.42, 0.17), (1.02, 2.5, 0.14), (1.37, 2.41, 0.16), (1.67, 2.52, 0.1), (0.24, 2.12, 0.15), (0.6, 2.02, 0.13), (0.94, 2.1, 0.19), (1.34, 2.04, 0.13), (1.65, 2.18, 0.15), (0.36, 1.77, 0.13), (0.7, 1.68, 0.15), (1.08, 1.72, 0.13), (1.42, 1.7, 0.16), (1.68, 1.86, 0.08), (0.2, 1.48, 0.1), (0.95, 1.43, 0.09), (1.68, 1.45, 0.1), (0.44, 1.45, 0.09))): _assiette(p, a + x, y, r, (i * 3 + i // 4) % 4)
    p.boite(a, b, 1.14, 1.2, 0.17, (190, 142, 88)); p.boite(a, b, 0.0, 1.14, 0.12, (228, 230, 224)); D = ((44, 84, 150), (30, 100, 110), (212, 156, 64), (184, 56, 48))
    for n, y in enumerate((0.16, 0.5, 0.82)):
        z = p._zone(a + 0.05, b - 0.05, y, y + (0.3, 0.28, 0.28)[n])[0]; p.e[z] = 0.0; p.c[z] = lin((126, 142, 146))
        for k in range(6):
            x = a + 0.2 + 0.3 * k; c = D[(k + n) % 4]
            if (k + n) % 3 == 1: p.tour(x, y, [(0, 0.05), (0.03, 0.09), (0.1, 0.12), (0.15, 0.11), (0.17, 0.12), (0.22, 0.05), (0.24, 0.018)], 0.06, (248, 244, 232), 0.5); p.boite(x - 0.11, x + 0.11, y + 0.13, y + 0.145, 0.09, c)
            else: [(p.boite(x - 0.115, x + 0.115, y + 0.024 * j, y + 0.024 * j + 0.014, 0.08, (250, 246, 236)), p.boite(x - 0.115, x + 0.115, y + 0.024 * j + 0.014, y + 0.024 * j + 0.018, 0.075, c)) for j in range(R.randint(5, 9))]
    p.boite(a, b, 0, 0.12, 0.13, (150, 166, 170)); halos.append((a + w / 2, 2.4, 0.4))
    # 4. les lames : panneaux de noyer, cinq barres aimantées de couteaux, tiroirs plats
    a, b = X0[3], X0[4]; p.boite(a, b, 0, HAUTEUR, 0.0, (92, 60, 42)); [p.boite(a + 0.235 * k, a + 0.235 * k + 0.229, 0, HAUTEUR, 0.006, tuple(v * R.uniform(0.86, 1.14) for v in (108, 72, 50))) for k in range(8)]
    M = ((60, 42, 32), (202, 172, 124), (34, 34, 36), (150, 96, 56), (216, 206, 184), (120, 38, 36))
    for n, y in enumerate((1.08, 1.5, 1.92, 2.34)):
        p.boite(a + 0.08, b - 0.08, y + 0.13, y + 0.165, 0.03, (30, 30, 32)); x = a + 0.15 + 0.03 * n; j = 0
        while x < b - 0.14:
            h = R.uniform(0.16, 0.24) if n != 1 else R.uniform(0.1, 0.15); w = R.uniform(0.022, 0.04) if n != 1 else 0.02; m = teinte(R, M[(j * 5 + n) % 6], 0.06); z, X, Y = p._zone(x - w / 2, x + w / 2, y + 0.12, y + 0.12 + h)
            if X is not None: q = (Y - y - 0.12) / h; ok = (X - x) < w * (0.5 - 1.0 * np.clip(q - 0.6, 0, 1) / 0.4); p.c[z] = np.where(ok[..., None], lin((208, 212, 216)) * np.where(X - x > 0, 1.15, 0.8)[..., None], p.c[z]); p.e[z] = np.where(ok, 0.045, p.e[z])
            p.boite(x - w * 0.42, x + w * 0.42, y, y + 0.115, 0.06, m, 0.6); [p.boule(x, y + q, 0.005, 0.005, 0.07, (214, 196, 150), 0, 0.1) for q in (0.03, 0.08)]; x += w + R.uniform(0.038, 0.055) + (0.03 if n == 1 else 0.012); j += 1
        halos.append((a + 0.95, y + 0.2, 0.5))
    p.boite(a, b, 0.9, 0.95, 0.14, (150, 104, 66)); [p.boite(a + 0.05 + 0.605 * k, a + 0.625 + 0.605 * k, 0.12 + 0.195 * n, 0.3 + 0.195 * n, 0.12, (124, 84, 56)) for k in range(3) for n in range(4)]; [p.boite(a + 0.29 + 0.605 * k, a + 0.385 + 0.605 * k, 0.2 + 0.195 * n, 0.215 + 0.195 * n, 0.14, (206, 170, 102)) for k in range(3) for n in range(4)]; p.boite(a, b, 0, 0.1, 0.05, (52, 34, 26)); p.boite(a, b, 2.7, HAUTEUR, 0.06, (124, 84, 56))
    def lampe(X, Y):
        v = 0.92 + 0.25 * np.exp(-((Y - 2.4) / 0.7) ** 2)
        for c, y, f in halos: v = v + f * 0.6 * np.exp(-((X - c) / 0.4) ** 2 - ((Y - y) / 0.4) ** 2)
        return v
    A.fond(p.finir(lampe) * np.array((1.04, 1.0, 0.92)))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 576, 512, 640)))
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A; R = random.Random(3)
    CA._colonnes(P, 'taille', [q for k in range(28) for x in (18 * k,) for q in ((x, x + 5, (250, 253, 255)), (x + 5, x + 8, (104, 132, 152)), (x + 8, x + 13, (190, 210, 220)), (x + 13, x + 15, (70, 92, 112)), (x + 15, x + 18, (232, 242, 246)))])
    for nom, C in (('argent', ((206, 206, 202), (250, 250, 246), (128, 130, 134), (226, 226, 222), (158, 160, 164))), ('cuivre', ((206, 118, 72), (246, 172, 120), (142, 70, 40), (222, 134, 84), (170, 90, 54)))): CA._colonnes(P, nom, [(x, x + w, C[i]) for k in range(9) for i, (x, w) in enumerate(((56 * k, 16), (56 * k + 16, 8), (56 * k + 24, 12), (56 * k + 36, 14), (56 * k + 50, 6)))])
    _mur(A); [A.tuile('assiette-%d' % k, assiette_image(k), 0.4) for k in range(4)]


# ---------------------------------------------------------------- les pièces : `s` à droite, `d` vers la rue, `z` depuis leur support
CERCLE = lambda r, n: [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def creux(A, s, d, z, r, h, mat, dedans, n=11, base=0.8, bord=0.0):
    """Un récipient ouvert : dehors, lèvre, dedans et fond."""
    A.tour(s, d, z, [(r * base, 0), (r, h * 0.35), (r + bord, h)], mat, n); A.tour(s, d, z, [(r + bord, h), (r - 0.008, h * 0.42), (0, 0.012)], dedans, n, k=0.85)
def pile(A, s, d, z, r, mats, e=0.02, n=9, haut=True):
    """Une pile d'assiettes : leurs ailes, et la dernière vue de dessus."""
    for i, m in enumerate(mats): A.tour(s + 0.003 * (-1) ** i, d, z + e * i, [(r * 0.84, 0), (r, e * 0.95)], m, n)
    if haut: A.tour(s, d, z + e * len(mats), [(r, -0.001), (r * 0.62, -0.012), (0, -0.012)], mats[-1], n)
def plate(A, s, d, z, r, mat='c-blanc', image=None, n=16):
    """Une assiette à plat, son aile relevée, son décor."""
    A.tour(s, d, z, [(r * 0.55, 0), (r, 0.02)], mat, n)
    if image is None: A.tour(s, d, z, [(r, 0.021), (r * 0.64, 0.009), (0, 0.008)], mat, n)
    else: P = CERCLE(r, n); poly(A, [(s + x, d + y, z + 0.021) for x, y in P], image, [(0.5 + 0.5 * x / r, 0.5 - 0.5 * y / r) for x, y in P], (0, 0, 1))
def plaque(A, s, d, z, r, image, a=0.24, n=14):
    """Une assiette debout, à peine renversée, son décor vers la rue ; `z` : son bas."""
    P = CERCLE(r, n); c, q = math.cos(a), math.sin(a); f = lambda x, y, e=0.0: (s + x, d - (y + r) * q + e * c, z + (y + r) * c + e * q); poly(A, [f(x, y, 0.014) for x, y in P], image, [(0.5 + 0.5 * x / r, 0.5 + 0.5 * y / r) for x, y in P], (0, c, q))
    for (x, y), (u, v) in zip(P, P[1:] + P[:1]): A.face([f(x, y, 0.014), f(u, v, 0.014), f(u * 0.7, v * 0.7, -0.008), f(x * 0.7, y * 0.7, -0.008)], 'c-blanc', (x / r, -0.3, y / r))
def chevalet(A, s, d, z, h=0.12): [tube(A, [(s + 0.05 * g, d + 0.045, z + 0.022), (s + 0.05 * g, d + 0.03, z + 0.006), (s + 0.04 * g, d - 0.09, z + 0.006), (s + 0.02 * g, d - 0.05, z + h)], 0.004, 'c-or', 3, dur=0.4) for g in (-1, 1)]
def cocotte(A, s, d, z, r, mat, h=None, n=13):
    """Une cocotte de fonte émaillée : ventre, collerette, couvercle bombé à bouton de laiton, deux oreilles."""
    h = h or r * 0.95; A.tour(s, d, z, [(r * 0.88, 0), (r * 0.99, h * 0.22), (r, h)], mat, n); A.tour(s, d, z + h, [(r * 1.04, 0), (r * 1.02, 0.014), (r * 0.72, r * 0.22), (0, r * 0.32)], mat, n); A.tour(s, d, z + h + r * 0.31, [(0.01, 0), (0.024, 0.014), (0, 0.028)], 'c-or', 7)
    for g in (-1, 1): tube(A, [(s + g * r * 0.97, d - 0.045, z + h * 0.8), (s + g * (r + 0.038), d, z + h * 0.83), (s + g * r * 0.97, d + 0.045, z + h * 0.8)], 0.01, mat, 4, dur=0.2)
def casserole(A, s, d, z, r, mat='cuivre', a=0.35, n=11):
    """Une casserole de cuivre, étamée dedans, sa queue de fonte."""
    creux(A, s, d, z, r, r * 1.05, mat, 'argent', n, 0.97); c, q = math.cos(a), math.sin(a); tube(A, [(s + c * r, d + q * r, z + r * 0.85), (s + c * (r * 2.1 + 0.05), d + q * (r * 2.1 + 0.05), z + r * 1.15)], 0.009, 'c-fonte', 4, dur=0.3)
def cocottes(A): cocotte(A, -0.02, 0, 0, 0.17, 'c-orange'); cocotte(A, -0.02, 0, 0.222, 0.135, 'c-canard'); cocotte(A, -0.01, 0.01, 0.398, 0.1, 'c-creme')
def cocotte_rouge(A): cocotte(A, -0.085, 0, 0, 0.13, 'c-rouge'); creux(A, 0.185, 0.05, 0, 0.075, 0.06, 'c-jaune', 'c-dedans', 12); creux(A, 0.185, 0.05, 0.03, 0.07, 0.06, 'c-olive', 'c-dedans', 12)
def batterie(A):
    """La batterie de cuivre par tailles, queues en éventail."""
    for x, y, r, a in ((-0.34, -0.03, 0.12, 0.9), (-0.08, 0.02, 0.1, 1.05), (0.13, 0.03, 0.083, 1.2), (0.31, 0.05, 0.068, 1.0)): casserole(A, x, y, 0, r, 'cuivre', a)
def suspendues(A):
    """Le râtelier de fer pendu au plafond et ses cuivres : ce qui dit le magasin de cuisine de loin (`z` : le râtelier, 1,95 m)."""
    tube(A, [(-0.62, -0.16, 0), (0.62, -0.16, 0), (0.62, 0.16, 0), (-0.62, 0.16, 0)], 0.012, 'c-noir', 4, ferme=True); [tube(A, [(x, 0, 0), (x, 0, 0.88)], 0.005, 'c-noir', 3) for x in (-0.6, 0.6)]; [tube(A, [(x, -0.16, 0), (x, 0.16, 0)], 0.008, 'c-noir', 3) for x in (-0.6, -0.2, 0.2, 0.6)]
    for x, y, r, m, t in ((-0.5, 0.16, 0.12, 'cuivre', 0.1), (-0.24, 0.16, 0.1, 'cuivre', -0.1), (0.0, 0.16, 0.115, 'c-fonte', 0.06), (0.25, 0.16, 0.09, 'cuivre', -0.05), (0.5, 0.16, 0.125, 'argent', 0.08), (-0.36, -0.16, 0.13, 'argent', 0.0), (0.1, -0.16, 0.12, 'cuivre', 0.05)):
        q = 0.11 + r * 0.9; tube(A, [(x, y, 0.0), (x + t * 0.3, y, -q)], 0.008, 'c-fonte', 3, dur=0.3); c = (x + t * 0.3 + t * r, y, -q - r); anneaux(A, (c[0], y - 0.03, c[2]), (0, 1, 0), [(r * 0.94, 0.0), (r, 0.055), (r * 0.88, 0.01), (0, 0.008)], m, 11, dur=0.4)
def piano(A):
    """Le piano de cuisson émaillé, 1 m : deux fours, boutons et barre de laiton, une cocotte au feu."""
    m = 'laque'; HO.pieds(A, (-0.45, 0.45), (-0.24, 0.24), 0.1, 'c-noir', 0.022); A.bloc(-0.5, 0.5, -0.29, 0.28, 0.1, 0.86, m, 'fagd', 1.0); A.bloc(-0.51, 0.51, -0.3, 0.3, 0.86, 0.9, 'argent', 'fagdhb'); A.pan(-0.5, 0.5, 0.9, 1.04, -0.29, 'argent'); d = 0.28
    for x, w in ((-0.24, 0.23), (0.24, 0.23)): A.bloc(x - w, x + w, d, d + 0.018, 0.2, 0.68, m, 'fagdh'); A.pan(x - w + 0.06, x + w - 0.06, 0.32, 0.58, d + 0.02, 'c-noir'); tube(A, [(x - w + 0.03, d + 0.05, 0.64), (x + w - 0.03, d + 0.05, 0.64)], 0.01, 'c-or', 5, dur=0.5)
    A.pan(-0.49, 0.49, 0.72, 0.84, d + 0.004, 'argent'); [anneaux(A, (-0.4 + 0.133 * i, d + 0.004, 0.78), (0, 1, 0), [(0.027, 0), (0.023, 0.03), (0, 0.032)], 'c-or', 6, dur=0.3) for i in range(7)]; tube(A, [(-0.46, d + 0.065, 0.87), (0.46, d + 0.065, 0.87)], 0.011, 'c-or', 5, dur=0.5); [tube(A, [(x, d, 0.87), (x, d + 0.065, 0.87)], 0.008, 'c-or', 4) for x in (-0.44, 0.44)]
    for x in (-0.25, 0.25): [A.bloc(x - 0.17, x + 0.17, y - 0.006, y + 0.006, 0.9, 0.922, 'c-noir', 'fagdh') for y in (-0.15, -0.02, 0.11)]; [A.bloc(x + q - 0.006, x + q + 0.006, -0.19, 0.17, 0.9, 0.921, 'c-noir', 'fagdh') for q in (-0.12, 0.12)]
    cocotte(A, -0.25, -0.03, 0.922, 0.14, 'c-orange'); casserole(A, 0.25, -0.03, 0.922, 0.105, 'cuivre', 0.7)
def robot(mat):
    """Un robot pâtissier : socle, colonne, tête arrondie, bol d'inox."""
    def f(A):
        mou(A, -0.1, 0.1, -0.17, 0.15, 0, 0.04, mat, 0.03); mou(A, -0.055, 0.055, -0.16, -0.06, 0.02, 0.26, mat, 0.03); mou(A, -0.062, 0.062, -0.17, 0.15, 0.235, 0.345, mat, 0.05, 0.045); creux(A, 0, 0.05, 0.045, 0.092, 0.13, 'argent', 'argent', 14, 0.55); A.tour(0, 0.05, 0.15, [(0.012, 0), (0.016, 0.09)], 'argent', 6); anneaux(A, (0, 0.146, 0.29), (0, 1, 0), [(0.03, 0), (0.026, 0.012), (0, 0.013)], 'argent', 10, dur=0.3); A.bloc(-0.064, 0.064, -0.12, 0.09, 0.285, 0.293, 'argent', 'gd')
    return f
def moulins(A):
    """Quatre moulins à poivre tournés, un mortier et son pilon."""
    for x, y, h, m in ((-0.23, 0, 0.32, 'noyer'), (-0.14, 0.05, 0.22, 'olivier'), (-0.06, -0.02, 0.4, 'c-rouge'), (0.03, 0.05, 0.18, 'c-noir')): A.tour(x, y, 0, [(0.031, 0), (0.031, h * 0.1), (0.018, h * 0.35), (0.028, h * 0.68), (0.012, h * 0.74), (0.026, h * 0.86), (0, h)], m, 7)
    creux(A, 0.175, 0.02, 0, 0.075, 0.085, 'marbre', 'marbre', 12, 0.75, 0.01); tube(A, [(0.165, 0.02, 0.03), (0.225, 0.0, 0.17)], 0.014, 'marbre', 6, dur=0.2)
def billot(A):
    """La planche debout, le billot, le bloc à couteaux, trois citrons."""
    P = [(-0.27, 0.0), (0.07, 0.0), (0.07, 0.4), (-0.06, 0.42), (-0.075, 0.52), (-0.125, 0.52), (-0.14, 0.42), (-0.27, 0.4)]; A.face([(x, -0.06 - z * 0.12, z) for x, z in P[:3] + P[-1:]], 'olivier', (0, 1, 0.12), u=[0.1, 0.1, 0.5, 0.5]); A.face([(x, -0.06 - z * 0.12, z) for x, z in (P[2], P[3], P[6], P[7])], 'olivier', (0, 1, 0.12)); A.face([(x, -0.06 - z * 0.12, z) for x, z in P[3:7]], 'olivier', (0, 1, 0.12)); A.joue(0.07, -0.11, -0.06, 0, 0.4, 'olivier', 1); A.joue(-0.27, -0.11, -0.06, 0, 0.4, 'olivier', -1)
    A.bloc(0.12, 0.26, -0.1, 0.06, 0, 0.2, 'noyer', 'fagdh'); [tube(A, [(0.145 + 0.045 * (i % 3), -0.07 + 0.07 * (i // 3), 0.2), (0.145 + 0.045 * (i % 3), -0.05 + 0.07 * (i // 3), 0.3 - 0.02 * (i % 2))], 0.011, ('c-noir', 'c-corne', 'c-noir')[i % 3], 4, dur=0.2) for i in range(6)]; [A.tour(x, y, 0, [(0.012, 0), (0.033, 0.022), (0, 0.062)], 'c-citron', 7) for x, y in ((-0.2, 0.08), (-0.12, 0.1), (-0.155, 0.04))]
def bols(A):
    """Trois piles de saladiers et de bols d'inégales couleurs."""
    for x, y, r, L_ in ((-0.22, 0, 0.13, ('c-ciel', 'c-creme', 'c-orange')), (0.06, 0.05, 0.09, ('c-olive', 'c-blanc', 'c-jaune', 'c-rose')), (0.24, -0.04, 0.075, ('c-canard', 'c-creme', 'c-rouge'))): [creux(A, x, y, 0.036 * i, r, r * 0.62, m, 'c-dedans', 12, 0.5, 0.012) if i == len(L_) - 1 else A.tour(x + 0.004 * (-1) ** i, y, 0.036 * i, [(r * 0.72, r * 0.1), (r + 0.012, r * 0.62)], m, 12) for i, m in enumerate(L_)]


def etal(A):
    """L'étal de bois à deux tablettes, 1,2 m, pour porter la marchandise ; dessus à 0,8 m."""
    A.bloc(-0.6, 0.6, -0.3, 0.3, 0.76, 0.8, 'olivier', 'fagdhb', 1.0); A.bloc(-0.56, 0.56, -0.27, 0.27, 0.24, 0.27, 'olivier', 'fagdh', 1.0); [A.bloc(x - 0.022, x + 0.022, y - 0.022, y + 0.022, 0, 0.76, 'laque', 'fagd') for x in (-0.56, 0.56) for y in (-0.26, 0.26)]
    cocotte(A, -0.3, 0, 0.27, 0.15, 'c-olive', n=10); pile(A, 0.08, 0.02, 0.27, 0.13, ('c-bleu', 'c-creme', 'c-terre'), 0.05); pile(A, 0.38, 0, 0.27, 0.12, ('c-blanc', 'c-ciel', 'c-blanc', 'c-ciel', 'c-blanc'))
def gradin(A):
    """Un gradin laqué à trois marches, 0,9 m : verres, tasses ou couverts s'y étagent (0,6, 0,4 et 0,2 m)."""
    for i, h in enumerate((0.6, 0.4, 0.2)): A.bloc(-0.45, 0.45, -0.27 + 0.18 * i, -0.09 + 0.18 * i, 0, h, 'laque', 'fgdh', 1.0); A.pan(-0.45, 0.45, h - 0.012, h, -0.088 + 0.18 * i, 'c-or')
def verre(A, s, d, z, h=0.2, r=0.04, vin=None, n=7):
    """Un verre à pied de cristal taillé."""
    A.tour(s, d, z, [(r * 0.9, 0), (0.006, 0.012), (0.005, h * 0.46)], 'taille', n); A.tour(s, d, z + h * 0.45, [(0.005, 0), (r, h * 0.24), (r * 0.86, h * 0.55)], 'taille', n); A.tour(s, d, z + h * (0.72 if vin else 0.62), [(r * 0.92, h * (0.03 if vin else 0.3)), (0, 0)], vin or 'c-ciel', n, k=0.9)
def verres(A):
    """Une rangée de verres à pied, trois tailles, et une carafe à bouchon."""
    for i, (x, h, r) in enumerate(((-0.36, 0.23, 0.046), (-0.26, 0.2, 0.04), (-0.175, 0.17, 0.034), (0.16, 0.17, 0.034), (0.245, 0.2, 0.04), (0.345, 0.23, 0.046))): verre(A, x, 0.02 * (-1) ** i, 0, h, r)
    A.tour(0, 0, 0, [(0.062, 0), (0.078, 0.03), (0.076, 0.12), (0.03, 0.185), (0.022, 0.235), (0.032, 0.25)], 'taille', 8); A.tour(0, 0, 0.25, [(0.012, 0), (0.03, 0.025), (0, 0.065)], 'taille', 7)
def gobelets(A):
    """Six gobelets taillés, teintés un sur deux, et un seau."""
    [A.tour(x, y, 0, [(0.032, 0), (0.038, 0.09), (0, 0.03)], m, 9) for x, y, m in ((-0.27, 0.05, 'taille'), (-0.18, 0.0, 'c-bleu'), (-0.09, 0.05, 'taille'), (0.0, 0.0, 'c-rouge'), (0.09, 0.05, 'taille'))]; creux(A, 0.225, -0.02, 0, 0.08, 0.16, 'taille', 'c-ciel', 14, 0.8)
def vase(A):
    """Le grand vase taillé et ses rameaux."""
    A.tour(0, 0, 0, [(0.075, 0), (0.08, 0.02), (0.055, 0.05), (0.09, 0.2), (0.12, 0.33)], 'taille', 14); A.tour(0, 0, 0.32, [(0.118, 0.008), (0, -0.05)], 'c-ciel', 14, k=0.7); R = random.Random(2)
    for i in range(6): a, e = 1.05 * i, R.uniform(0.12, 0.22); p = np.array((0, 0, 0.3)); q = p + (e * math.cos(a), e * math.sin(a), R.uniform(0.26, 0.42)); tube(A, [p, (p + q) / 2 + (0, 0, 0.04), q], 0.004, 'c-feuille', 3); A.tour(*q, [(0.0, -0.02), (0.036, 0.0), (0.034, 0.03), (0, 0.045)], 'c-blanc', 7)
def coupe(A): A.tour(0, 0, 0, [(0.09, 0), (0.03, 0.03), (0.03, 0.07), (0.1, 0.1), (0.17, 0.17)], 'taille', 14); A.tour(0, 0, 0.1, [(0.165, 0.068), (0.09, 0.012), (0, 0.01)], 'c-ciel', 14, k=0.8); [A.tour(0.07 * math.cos(1.6 * i), 0.07 * math.sin(1.6 * i), 0.12, [(0.01, 0), (0.036, 0.022), (0, 0.064)], ('c-rouge', 'c-prune')[i % 2], 7) for i in range(4)]
def lustre(A):
    """Le lustre de cristal, huit bougies allumées et ses pendeloques (`z` : son milieu, 2,2 m)."""
    A.tour(0, 0, -0.16, [(0, 0), (0.05, 0.05), (0.02, 0.1), (0.06, 0.17), (0.025, 0.26), (0.05, 0.34), (0.012, 0.42)], 'taille', 8); A.pan(-0.005, 0.005, 0.24, 0.74, 0, 'c-or')
    for i in range(8):
        a = math.pi * i / 4 + 0.2; c, q = math.cos(a), math.sin(a); f = lambda r, z: (r * c, r * q, z); tube(A, [f(0.03, 0.0), f(0.16, -0.08), f(0.29, 0.02)], 0.006, 'c-or', 3, dur=0.4); A.tour(*f(0.29, 0.02), [(0.036, 0.012), (0.013, 0.016), (0.012, 0.075)], 'c-bougie', 5); A.tour(*f(0.29, 0.095), [(0.0, 0), (0.013, 0.018), (0, 0.055)], 'lumiere', 5, k=2.6)
        for r, z, h in ((0.29, 0.012, 0.075),): x, y, _ = f(r, 0); A.tour(x, y, z - h, [(0, 0), (0.014, h * 0.35), (0, h)], 'taille', 3)
        b = a + math.pi / 4; P = [np.array(f(0.29, 0.03)) * (1 - t) + np.array((0.29 * math.cos(b), 0.29 * math.sin(b), 0.03)) * t - (0, 0, 0.07 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 4)]; [A.tour(*p, [(0, -0.01), (0.01, 0), (0, 0.01)], 'taille', 3) for p in P[1:-1]]
def mise(A):
    """La table dressée, 1,1 m, nappe à plis jusqu'à terre : quatre couverts, verres, chandelier, fleurs."""
    n = 22; H = 0.75; r = 0.55; z0 = 0.02; O = lambda i, k: ((r + (0.045 + 0.04 * (i % 2)) * k) * math.cos(2 * math.pi * i / n), (r + (0.045 + 0.04 * (i % 2)) * k) * math.sin(2 * math.pi * i / n)); N = lambda i: (math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n), 0.1)
    for i in range(n): [A.face([(*O(i, k0), z), (*O(i + 1, k0), z), (*O(i + 1, k1), w), (*O(i, k1), w)], 'nappe', np.add(N(i), N(i + 1)), normales=[N(i), N(i + 1), N(i + 1), N(i)]) for z, w, k0, k1 in ((H, H * 0.55, 0, 0.7), (H * 0.55, z0, 0.7, 1))]
    A.tour(0, 0, H, [(r, 0), (0, 0.001)], 'nappe', n)
    for i in range(4):
        a = math.pi / 2 * i + 0.4; c, q = math.cos(a), math.sin(a); f = lambda u, v: (u * c - v * q, u * q + v * c); A.tour(*f(0.37, 0), H, [(0.133, 0.014), (0.09, 0.019)], 'c-blanc', 11); plate(A, *f(0.37, 0), H + 0.018, 0.1, 'c-blanc', 'assiette-%d' % (i % 2), 11); verre(A, *f(0.2, 0.13), H + 0.001, 0.19, 0.037, ('c-bordeaux', None)[i % 2], 6)
        for v in (-0.165, 0.165, 0.185): P = [f(0.45, v), f(0.45, v + 0.012), f(0.29, v + 0.012), f(0.29, v)]; A.face([(*p, H + 0.006) for p in P], 'argent', (0, 0, 1))
    bougeoir(A, 0.0, 0.0, H, 0.24); [A.tour(0.09 * math.cos(2.1 * i), 0.09 * math.sin(2.1 * i), H, [(0.02, 0), (0.05, 0.03), (0.04, 0.06), (0, 0.07)], ('c-rose', 'c-blanc', 'c-feuille')[i], 7) for i in range(3)]
def bougeoir(A, s, d, z, h, mat='argent'): A.tour(s, d, z, [(0.055, 0), (0.05, 0.012), (0.014, 0.03), (0.02, h * 0.35), (0.009, h * 0.45), (0.012, h * 0.8), (0.024, h * 0.9), (0.022, h)], mat, 9); A.tour(s, d, z + h, [(0.011, -0.004), (0.01, 0.16), (0, 0.163)], 'c-bougie', 7); A.tour(s, d, z + h + 0.165, [(0, 0), (0.009, 0.014), (0, 0.045)], 'lumiere', 4, k=2.6)
def assiettes(k, r=0.15):
    """Une assiette décorée debout à son chevalet, sa pile d'assiettes plates à côté."""
    def f(A):
        plaque(A, -0.13, 0.0, 0.016, r, 'assiette-%d' % k); chevalet(A, -0.13, 0.0, 0); B = ('c-bleu', 'c-canard', 'c-jaune', 'c-rouge')[k]
        pile(A, 0.17, 0.02, 0, 0.128, ('c-blanc', B, 'c-blanc', B, 'c-blanc'), 0.019, 11, False)
        plate(A, 0.17, 0.02, 0.095, 0.125, 'c-blanc', 'assiette-%d' % k, 11)
    return f
def grande(A):
    """Trois grands plats debout, en écaille."""
    for x, r, k, d in ((-0.2, 0.19, 0, 0.0), (0.22, 0.17, 2, 0.02), (0.02, 0.13, 1, 0.12)): plaque(A, x, d, 0.016, r, 'assiette-%d' % k, 0.2, 18); chevalet(A, x, d, 0, 0.14)
def the(A):
    """Le service à thé : théière à col et à bec, sucrier, quatre tasses."""
    A.tour(-0.13, 0, 0, [(0.05, 0), (0.09, 0.05), (0.088, 0.1), (0.045, 0.14)], 'c-blanc', 11); A.tour(-0.13, 0, 0.14, [(0.05, 0), (0.035, 0.022), (0, 0.034)], 'c-bleu', 14); A.tour(-0.13, 0, 0.17, [(0.007, 0), (0.014, 0.01), (0, 0.022)], 'c-or', 7); A.tour(-0.13, 0, 0.07, [(0.0915, 0), (0.0915, 0.014)], 'c-bleu', 12); tube(A, [(-0.05, 0, 0.05), (0.0, 0, 0.085), (0.02, 0, 0.14)], 0.013, 'c-blanc', 6, dur=0.2); tube(A, [(-0.21, 0, 0.115), (-0.265, 0, 0.11), (-0.262, 0, 0.055), (-0.215, 0, 0.045)], 0.007, 'c-blanc', 5, dur=0.2)
    for i, (x, y) in enumerate(((0.08, 0.09), (0.22, 0.1), (0.1, -0.07), (0.225, -0.045))): plate(A, x, y, 0, 0.062, 'c-blanc', 'assiette-0', 9); creux(A, x, y, 0.014, 0.038, 0.05, 'c-blanc' if i % 2 else 'c-ciel', 'c-dedans', 8, 0.55); tube(A, [(x + 0.036, y, 0.05), (x + 0.058, y, 0.045), (x + 0.034, y, 0.03)], 0.004, 'c-blanc', 3)
def soupiere(A):
    """La soupière à couvercle, son plat, sa louche."""
    plate(A, 0, 0, 0, 0.172, 'c-blanc', 'assiette-3', 16); A.tour(0, 0, 0.018, [(0.07, 0), (0.06, 0.02), (0.135, 0.075), (0.145, 0.13)], 'c-blanc', 14); A.tour(0, 0, 0.12, [(0.147, 0), (0.15, 0.012)], 'c-rouge', 14); A.tour(0, 0, 0.148, [(0.15, 0), (0.11, 0.05), (0.03, 0.075)], 'c-blanc', 14); A.tour(0, 0, 0.22, [(0.012, 0), (0.028, 0.018), (0, 0.045)], 'c-rouge', 7); [tube(A, [(g * 0.14, -0.03, 0.12), (g * 0.185, 0, 0.13), (g * 0.14, 0.03, 0.12)], 0.009, 'c-rouge', 4, dur=0.2) for g in (-1, 1)]


def manche(A, c, a, l, mat, lame=0.8, ouvert=2.6, e=0.02, ep=0.008, n=6):
    """Un couteau pliant à plat : manche cambré, mitre de laiton, lame d'acier dépliée. `c` le pivot, `a` l'angle du manche dans le plan (s, z), vers la rue."""
    f = lambda u, v, a: (c[0] + u * math.cos(a) - v * math.sin(a), c[1], c[2] + u * math.sin(a) + v * math.cos(a)); T = [i / n for i in range(n + 1)]; b = lambda t: -0.16 * l * math.sin(math.pi * t) * 0.5; w = lambda t: e * (0.8 + 0.35 * t + 0.25 * math.sin(math.pi * t))
    P = lambda t, g, y: tuple(np.add(f(l * t, b(t) + g * w(t), a), (0, y, 0)))
    for t, q in zip(T, T[1:]): A.face([P(t, 1, ep), P(q, 1, ep), P(q, -1, ep), P(t, -1, ep)], mat, (0, 1, 0)); [A.face([P(t, g, ep), P(q, g, ep), P(q, g, -ep), P(t, g, -ep)], mat, (0, 0.2, g)) for g in (-1, 1)]
    A.face([P(1, 1, ep), P(1, -1, ep), P(1, -1, -ep), P(1, 1, -ep)], mat, (1, 0, 0)); A.face([P(0.0, 1.1, ep * 1.15), P(0.13, 1.1, ep * 1.15), P(0.13, -1.1, ep * 1.15), P(0, -1.1, ep * 1.15)], 'c-or', (0, 1, 0)); [A.face([P(t - 0.02, 0.3, ep * 1.1), P(t + 0.02, 0.3, ep * 1.1), P(t + 0.02, -0.3, ep * 1.1), P(t - 0.02, -0.3, ep * 1.1)], 'c-or', (0, 1, 0)) for t in ((0.4, 0.8) if n > 3 else ())]
    o = a + ouvert; m = l * lame; Q = lambda t, v, y=0.002: tuple(np.add(f(m * t, v * e, o), (0, y, 0))); haut = [(0, 0.8), (0.5, 0.85), (0.8, 0.5), (1, -0.15)]; bas = [(0, -0.75), (0.5, -0.8), (0.8, -0.65), (1, -0.15)]
    for i in range(3): A.face([Q(*haut[i]), Q(*haut[i + 1]), Q(*[(x, (y + z) / 2) for (x, y), (_, z) in zip(haut, bas)][i + 1]), Q(*[(x, (y + z) / 2) for (x, y), (_, z) in zip(haut, bas)][i])], 'argent', (0, 1, 0.4)); A.face([Q(*[(x, (y + z) / 2) for (x, y), (_, z) in zip(haut, bas)][i]), Q(*[(x, (y + z) / 2) for (x, y), (_, z) in zip(haut, bas)][i + 1]), Q(*bas[i + 1]), Q(*bas[i])], 'c-acier', (0, 1, -0.5), k=1.25)
MANCHES = ('noyer', 'c-corne', 'c-creme', 'olivier', 'c-rouge', 'c-noir')
def geant(A):
    """Le couteau géant, 1,35 m ouvert : l'enseigne du coutelier, tenu par deux brides de laiton sur sa planche vissée au mur (`z` : son bas)."""
    A.bloc(-0.72, 0.82, 0, 0.022, -0.07, 0.42, 'noyer', 'fgdhb'); A.pan(-0.685, 0.785, -0.035, 0.385, 0.024, 'c-creme')
    manche(A, (0.0, 0.047, 0.12), 0.1, 0.72, 'olivier', 0.92, 2.72, 0.07, 0.022); [A.bloc(x, x + 0.035, 0.022, d, z, w, 'c-or', 'fgdhb') for x, d, z, w in ((0.42, 0.079, 0.005, 0.2), (-0.34, 0.058, 0.15, 0.31))]
def eventail(A):
    """Sept couteaux pliants en éventail sur leur panneau de velours, debout."""
    A.bloc(-0.34, 0.34, -0.05, -0.005, 0, 0.46, 'noyer', 'agdh'); A.pan(-0.34, 0.34, 0, 0.46, -0.005, 'noyer'); A.pan(-0.315, 0.315, 0.025, 0.435, -0.003, 'c-velours'); A.bloc(-0.34, 0.34, -0.16, 0.06, 0, 0.016, 'noyer', 'fagdh')
    for i in range(7): a = math.radians(160 - 23.3 * i); manche(A, (0.12 * math.cos(a), 0.006, 0.12 + 0.12 * math.sin(a) + 0.03), a + 0.1, 0.115, MANCHES[i % 6], 0.86, 3.0, 0.0105, 0.005, 4)
def tableau(A):
    """Le grand cadre mural de couteaux pliants, rangés par trois colonnes, 0,9 × 1,1 m."""
    A.bloc(-0.45, 0.45, 0, 0.025, 0, 1.1, 'noyer', 'fagdhb'); A.pan(-0.42, 0.42, 0.03, 1.07, 0.027, 'c-velours')
    for i in range(8): y = 0.13 + 0.12 * i; [manche(A, (x + 0.01 * (-1) ** i, 0.035, y), 0.12 + 0.05 * (i % 3), 0.11 + 0.012 * (i % 2), MANCHES[(i * 2 + j) % 6], 0.85, 2.9, 0.013, 0.005, 3) for j, x in enumerate((-0.23, 0.2))]
def cuisine(A):
    """Le bloc de couteaux de cuisine : une barre aimantée debout, six lames du grand au petit."""
    A.bloc(-0.3, 0.3, -0.09, 0.05, 0, 0.03, 'noyer', 'fagdh'); A.bloc(-0.3, 0.3, -0.045, -0.01, 0.03, 0.3, 'olivier', 'fagdh')
    for i, (h, w) in enumerate(((0.24, 0.05), (0.22, 0.034), (0.2, 0.045), (0.19, 0.024), (0.16, 0.036), (0.12, 0.022))):
        x = -0.25 + 0.098 * i; m = MANCHES[(5, 0, 1, 5, 4, 3)[i]]; z = 0.2; A.bloc(x - 0.012, x + 0.012, 0.0, 0.017, z, z + 0.125, m, 'fagdh'); [A.tour(x, 0.017, z + q, [(0.003, -0.002), (0.0, 0.002)], 'c-or', 4) for q in (0.03, 0.09)]; b = max(0.035, z - h); g = x - 0.012
        A.face([(g, 0.004, z), (g + w * 0.45, 0.004, z), (g + w * 0.45, 0.004, b + 0.05), (g, 0.004, b)], 'argent', (0, 1, 0)); A.face([(g + w * 0.45, 0.004, z), (g + w, 0.003, z), (g + w, 0.003, b + 0.09), (g + w * 0.45, 0.004, b + 0.05)], 'c-acier', (0.3, 1, 0), k=1.25)
def menagere(A):
    """La ménagère ouverte : l'écrin de velours et ses couverts d'argent rangés."""
    A.bloc(-0.27, 0.27, -0.16, 0.16, 0, 0.06, 'noyer', 'fgd'); A.plat(-0.27, 0.27, -0.16, 0.16, 0.06, 'c-velours'); A.face([(-0.27, -0.16, 0.06), (0.27, -0.16, 0.06), (0.27, -0.24, 0.36), (-0.27, -0.24, 0.36)], 'c-velours', (0, 1, 0.3)); A.face([(-0.27, -0.175, 0.06), (0.27, -0.175, 0.06), (0.27, -0.255, 0.36), (-0.27, -0.255, 0.36)], 'noyer', (0, -1, -0.3)); A.face([(-0.27, -0.24, 0.36), (0.27, -0.24, 0.36), (0.27, -0.255, 0.36), (-0.27, -0.255, 0.36)], 'noyer', (0, 0, 1))
    for i in range(12): x = -0.24 + 0.0435 * i; A.face([(x - 0.004, 0.13, 0.066), (x + 0.004, 0.13, 0.066), (x + 0.003, -0.02, 0.068), (x - 0.003, -0.02, 0.068)], 'argent', (0, 0, 1)); (A.tour(x, -0.05, 0.062, [(0.016, 0), (0, 0.01)], 'argent', 7) if i % 3 == 0 else A.face([(x - 0.012, -0.02, 0.068), (x + 0.012, -0.02, 0.068), (x + (0.012 if i % 3 == 1 else 0.004), -0.13, 0.068), (x - 0.012, -0.13, 0.068)], 'argent', (0, 0, 1)))
    for i in range(7): x = -0.21 + 0.07 * i; f = lambda t, u: (x + u, -0.155 - 0.08 * t, 0.075 + 0.3 * t); A.face([f(0.08, -0.004), f(0.08, 0.004), f(0.6, 0.004), f(0.6, -0.004)], 'argent', (0, 1, 0.3)); A.face([f(0.6, -0.012), f(0.6, 0.012), f(0.9, 0.009), f(0.9, -0.009)], 'argent', (0, 1, 0.4))
def candelabre(A):
    """Le candélabre d'argent à cinq branches, bougies allumées, 0,55 m."""
    A.tour(0, 0, 0, [(0.09, 0), (0.085, 0.015), (0.025, 0.05), (0.034, 0.11), (0.013, 0.16), (0.017, 0.26), (0.028, 0.3), (0.012, 0.36)], 'argent', 8)
    for x, z in ((-0.2, 0.31), (-0.1, 0.36), (0, 0.38), (0.1, 0.36), (0.2, 0.31)):
        if x: tube(A, [(0, 0, 0.25), (x * 0.5, 0, 0.215), (x, 0, z)], 0.007, 'argent', 4, dur=0.5)
        A.tour(x, 0, z, [(0.012, -0.02), (0.03, 0), (0.014, 0.022)], 'argent', 7); A.tour(x, 0, z + 0.02, [(0.01, 0), (0.009, 0.15)], 'c-bougie', 6); A.tour(x, 0, z + 0.172, [(0, 0), (0.009, 0.014), (0, 0.045)], 'lumiere', 4, k=2.6)
def argenterie(A):
    """Le plateau d'argent : cafetière, sucrier, timbales, seau."""
    A.tour(0, 0, 0, [(0.24, 0), (0.27, 0.018)], 'argent', 16); A.tour(0, 0, 0, [(0.27, 0.019), (0.245, 0.008), (0, 0.008)], 'argent', 16, k=1.1); s = -0.09
    A.tour(s, -0.02, 0.008, [(0.04, 0), (0.075, 0.08), (0.07, 0.14), (0.035, 0.2), (0.04, 0.22), (0, 0.255)], 'argent', 10); A.tour(s, -0.02, 0.26, [(0.006, 0), (0.013, 0.012), (0, 0.026)], 'noyer', 6); tube(A, [(s + 0.06, -0.02, 0.09), (s + 0.12, -0.02, 0.14), (s + 0.135, -0.02, 0.2)], 0.01, 'argent', 5, dur=0.4); tube(A, [(s - 0.05, -0.02, 0.18), (s - 0.115, -0.02, 0.18), (s - 0.12, -0.02, 0.1), (s - 0.07, -0.02, 0.07)], 0.008, 'noyer', 5, dur=0.3)
    A.tour(0.12, 0.05, 0.008, [(0.03, 0), (0.05, 0.04), (0.045, 0.075), (0.02, 0.1), (0, 0.11)], 'argent', 9); [creux(A, x, y, 0.008, 0.03, 0.07, 'argent', 'c-or', 7, 0.8) for x, y in ((0.02, 0.15), (0.12, -0.11), (0.05, -0.17))]
def mur_argent(A):
    """Le mur de l'orfèvre, 1,3 × 1,2 m : trois grands plats d'argent sur velours, et la tablette où l'adresse pose chandeliers et service (`z` : le dessus de la tablette)."""
    A.bloc(-0.65, 0.65, 0, 0.025, -0.1, 1.1, 'noyer', 'fgdhb'); A.pan(-0.61, 0.61, -0.06, 1.06, 0.027, 'c-velours', 0.6); A.bloc(-0.65, 0.65, 0.027, 0.5, -0.035, 0, 'noyer', 'fgdhb')
    for x, r, z in ((-0.4, 0.17, 0.83), (0.0, 0.2, 0.78), (0.4, 0.17, 0.83)): anneaux(A, (x, 0.03, z), (0, 1, 0), [(r, 0.0), (r * 0.94, 0.022), (r * 0.66, 0.006), (0, 0.006)], 'argent', 12)
def nappee(A):
    """La console nappée, 1,1 × 0,5 m, linge à plis devant, dessus à 0,752 m."""
    # le dessus déborde les plis et retombe en arrondi par-devant eux : arrêté derrière, il laissait voir le vide entre deux plis, en tirets noirs
    a, b, c, e, h, z = 0.575, 0.597, 0.25, 0.274, 0.752, 0.728; A.plat(-a, a, -0.25, c, h, 'nappe'); A.face([(-b, e, z), (b, e, z), (a, c, h), (-a, c, h)], 'nappe', (0, 1, 1)); [A.face([(g * b, -0.25, z), (g * b, e, z), (g * a, c, h), (g * a, -0.25, h)], 'nappe', (g, 0, 1)) for g in (-1, 1)]
    SC.drape(A, -0.585, 0.585, 0.008, 0.735, 0.24, 'nappe', 9, 0.02); [SC.drape(_cote(A, g), -0.24, 0.255, 0.008, 0.735, 0.57, 'nappe', 4, 0.014) for g in (-1, 1)]
class _cote:
    """L'atelier vu de côté : ce qui est dessiné face à la rue se retrouve contre un bout (`g` = 1 à droite, -1 à gauche)."""
    def __init__(self, A, g): self.A, self.g = A, g; self.mat = A.mat
    def _p(self, p): return (self.g * p[1], -self.g * p[0], p[2])
    def face(self, P, mat, n, *a, normales=None, **k): self.A.face([self._p(p) for p in P], mat, self._p(n), *a, normales=None if normales is None else [self._p(q) for q in normales], **k)
def armoire(A):
    """La vitrine haute laquée, 0,95 × 2 m, fond clair : verres, piles et soupières d'inégale taille."""
    l, h = 0.47, 2.0; A.bloc(-l, l, -0.16, 0.16, 0, 0.5, 'laque', 'fagdh', 1.0); [A.pan(x - 0.2, x + 0.2, 0.08, 0.44, 0.164, 'laque', 0.4) for x in (-0.225, 0.225)]; [A.tour(x, 0.164, 0.26, [(0.01, 0), (0.012, 0.01), (0, 0.016)], 'c-or', 6) for x in (-0.05, 0.05)]
    [A.bloc(x - 0.02, x + 0.02, -0.16, 0.16, 0.5, h, 'laque', 'fgd') for x in (-l + 0.02, l - 0.02)]; A.bloc(-l - 0.02, l + 0.02, -0.16, 0.18, h, h + 0.06, 'laque', 'fgdhb'); A.pan(-l, l, 0.5, h, -0.13, 'c-dedans', k=1.35); R = random.Random(4)
    for n, z in enumerate((0.5, 0.88, 1.26, 1.62)):
        if n: A.bloc(-l + 0.04, l - 0.04, -0.13, 0.13, z - 0.018, z, 'laque', 'fhb'); A.pan(-l + 0.04, l - 0.04, z - 0.018, z, 0.132, 'c-or')
        for k in range(3):
            x = -0.27 + 0.27 * k + R.uniform(-0.015, 0.015)
            if (n + k) % 3 == 0: pile(A, x, 0, z, 0.09, [('c-blanc', ('c-bleu', 'c-jaune', 'c-canard')[(n + k) % 9 // 3])[q % 2] for q in range(3 + (n * k) % 4)], 0.018, 8)
            elif (n + k) % 3 == 1: verre(A, x - 0.045, 0.02, z, 0.2, 0.038, n=5); verre(A, x + 0.045, -0.02, z, 0.17, 0.034, n=5)
            else: A.tour(x, 0, z, [(0.045, 0), (0.085, 0.07), (0.03, 0.15), (0, 0.175)], ('c-blanc', 'c-ciel', 'c-creme')[n % 3], 9)
def caisse(A):
    """Sur le comptoir : l'écran de caisse de dos, une pile de boîtes cadeau, un rouleau de papier."""
    A.bloc(0.12, 0.42, -0.02, 0.0, 0.1, 0.32, 'c-noir', 'fagdhb'); A.bloc(0.25, 0.29, -0.05, -0.02, 0, 0.14, 'c-gris', 'fagd'); A.bloc(0.18, 0.36, -0.09, 0.05, 0, 0.012, 'c-noir', 'fgdh')
    for x0, x1, z0, z1, m in ((-0.36, -0.1, 0, 0.1, 'c-carton'), (-0.33, -0.13, 0.1, 0.18, 'c-creme'), (-0.3, -0.17, 0.18, 0.24, 'c-rouge')): A.bloc(x0, x1, -0.1, 0.1, z0, z1, m, 'fgdh'); c = (x0 + x1) / 2; A.pan(c - 0.012, c + 0.012, z0, z1, 0.102, 'c-or')
def spots(A):
    """Un rail et trois spots tournés vers la vitrine ; à poser au plafond."""
    A.bloc(-0.6, 0.6, -0.018, 0.018, -0.03, 0.005, 'c-noir', 'fagdb')
    for x in (-0.45, 0.0, 0.45): A.tour(x, 0, -0.08, [(0.012, 0), (0.012, 0.05)], 'c-noir', 4); anneaux(A, (x, -0.03, -0.09), (0, 0.8, -0.6), [(0.0, 0), (0.036, 0), (0.042, 0.11)], 'c-noir', 9, dur=0.2); anneaux(A, (x, 0.055, -0.154), (0, 0.8, -0.6), [(0.04, 0), (0, 0.002)], 'lumiere', 9, k=2.6, dur=0)


def sans_dos(f):
    """Sans les faces tournées droit vers le mur : personne ne les voit de la rue, la pièce y est posée sans tourner."""
    def g(A):
        i = len(A.F); f(A); dos = [k for k in range(i, len(A.F)) if (lambda P: np.cross(P[1] - P[0], P[2] - P[0]))(A.F[k][0])[1] / (np.linalg.norm(np.cross(A.F[k][0][1] - A.F[k][0][0], A.F[k][0][2] - A.F[k][0][0])) + 1e-12) < -0.97]
        for k in reversed(dos): A.compte[A.part] -= len(A.F[k][0]) - 2; del A.F[k], A.de[k]
    return g
PIECES = {
    'cocottes': cocottes, 'cocotte-rouge': cocotte_rouge, 'batterie': batterie, 'suspendues': suspendues, 'piano': piano, 'robot-rouge': robot('c-rouge'), 'moulins': moulins, 'billot': billot, 'bols': bols, 'etal': etal,
    'gradin': gradin, 'verres': verres, 'gobelets': gobelets, 'vase': vase, 'coupe': coupe, 'lustre': lustre, 'mise': mise, 'assiettes-bleu': assiettes(0), 'assiettes-or': assiettes(1), 'assiettes-citron': assiettes(2), 'grands-plats': grande, 'the': the, 'soupiere': soupiere,
    'geant': geant, 'eventail': eventail, 'tableau': tableau, 'lames': cuisine, 'menagere': menagere, 'candelabre': candelabre, 'argenterie': argenterie, 'mur-argent': mur_argent, 'nappee': nappee, 'armoire': armoire, 'caisse': caisse, 'spots': spots}
PIECES = {n: f if n.startswith('robot') else sans_dos(f) for n, f in PIECES.items()}
MURALES = ('geant', 'tableau', 'mur-argent')
SIEGES = {}
PENDUS = {'suspendues': 2.06, 'lustre': 2.2}                                         # la hauteur de ce qui pend au plafond
MODELE = [
    ('mur-argent', 0.77, FOND, 1.61), ('tableau', 1.92, FOND, 1.61), ('geant', 3.14, FOND, 2.29), ('mise', 0.75, -2.3, SOL), ('etal', 0.72, -1.3, SOL), ('piano', 0.63, -0.65, SOL), ('nappee', 1.77, -0.7, SOL), ('gradin', 1.82, -1.35, SOL),
    ('suspendues', 0.74, -2.25, 2.06), ('lustre', 0.43, -1.7, 2.2), ('batterie', 1.88, -2.8, SOL), ('armoire', 1.91, -1.85, SOL), ('argenterie', 2.59, -1.35, SOL), ('menagere', 1.69, -2.25, SOL), ('bols', 2.39, -2.35, SOL), ('grands-plats', 1.56, -0.3, SOL),
    ('vase', 2.59, -2.75, SOL), ('the', 2.69, -0.9, SOL), ('spots', 0.72, -2.9, 2.94), ('caisse', 2.38, -0.25, SOL), ('cocottes', 2.71, -1.95, SOL), ('eventail', 2.76, -0.5, SOL), ('assiettes-bleu', 3.05, -2.4, SOL), ('assiettes-or', 3.15, -0.3, SOL),
    ('assiettes-citron', 3.2, -2.85, SOL), ('cocotte-rouge', 3.18, -1.6, SOL), ('billot', 3.19, -1.3, SOL), ('soupiere', 3.16, -2.05, SOL), ('verres', 3.42, -1.05, SOL), ('gobelets', 3.33, -0.8, SOL), ('coupe', 3.59, -2.5, SOL), ('moulins', 3.43, -0.6, SOL),
    ('lames', 3.72, -2.2, SOL), ('candelabre', 3.65, -2, SOL), ('robot-rouge', 3.62, -1.7, SOL)]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='cuivre', comptoirs=(), depart=0.0, prof=PROF, haut=HAUT):
    """La pièce dans l'un des cinq `STYLES` ; `comptoirs` [(s0, s1)], dessus à `COMPTOIR`, la façade à 2 m de la vitre. Le mur peint en fait le tour, lu depuis `depart`."""
    with A.dedans():
        SC.coque(A, STYLES[style], MUR, depart, prof, haut); c = {'cuivre': ('laque', 'olivier', 'c-or', 'cadres'), 'cristal': ('c-nuit', 'marbre', 'c-or', 'cadres'), 'argent': ('c-nuit', 'marbre', 'c-or', 'cadres'), 'faience': ('c-ciel', 'olivier', 'c-blanc', 'cadres'), 'lames': ('noyer', 'marbre', 'c-or', 'lames')}[style]
        for a, b in comptoirs: SC.comptoir(A, a, b, COMPTOIR, *c)
def poser(A, liste): SC.poser(A, liste, PIECES)
SALLE = dict(style='cuivre')
def modele(): return SC.modele(sys.modules[__name__], 'noyer')


E_, N_ = ETAL, NAPPE
DEMOS = {
    'etroite': dict(largeur=4.6, porte=(3.4, 4.4), salle=dict(style='cristal'), pieces=[('mise', 1.1, -0.9, SOL), ('nappee', 2.6, -0.5, SOL), ('verres', 2.35, -0.5, N_), ('vase', 2.95, -0.5, N_), ('lustre', 1.6, -1.5, 2.2), ('armoire', 2.6, -2.8, SOL)]),
    'large': dict(largeur=10.6, porte=(4.7, 5.9), salle=dict(style='cuivre', comptoirs=((5.5, 7.0),)), pieces=[('etal', 1.0, -0.55, SOL), ('cocottes', 0.75, -0.55, E_), ('robot-rouge', 1.3, -0.5, E_), ('piano', 3.0, -0.6, SOL), ('suspendues', 1.9, -1.5, 2.06), ('caisse', 6.2, -2.2, COMPTOIR), ('etal', 7.2, -0.55, SOL), ('batterie', 7.2, -0.55, E_), ('billot', 9.2, -0.55, SOL)]),
}
