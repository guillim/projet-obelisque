"""T842 (docs/lieux/devantures-hd.md, « Les halls d'hôtel ») : le dedans des hôtels, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Ce n'est pas un étalage mais un salon vu à travers la vitre. Deux genres dans le même atlas (`STYLES`) : `palace` (dallage
en damier, boiseries crème à filets dorés, colonnes, lustre, velours rouge) et `charme` (parquet, papier peint bleu-vert, chêne, canapé moutarde, casier à clés).
L'enfilade du palace est une image en perspective, à poser dans l'axe d'une porte : le hall paraît deux fois plus profond qu'il n'est."""
import math, random

import numpy as np
from PIL import Image, ImageDraw

import etalages_pres as E
import metier_bijoux as BI
import metier_cafe as CA
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, lin
from etalages_pres import SOL, teinte
from metier_bijoux import anneaux, cercle, poly, repere, retourne, tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'hotel', 8.4, 3.0, 2.95, 0.55, (1.12, 1.0, 0.84)          # la boutique modèle
LAMPES = [(s, -0.45, 2.6, 0.9) for s in (0.9, 2.5, 4.1, 5.7, 7.4)] + [(s, -1.5, 2.5, 1.2) for s in (1.6, 4.2, 6.8)] + [(s, -2.35, 2.7, 0.9) for s in (0.8, 2.6, 4.4, 6.2, 7.8)]
MUR, HAUTEUR, FOND = 8.28, HAUT - SOL, -PROF + 0.004                               # largeur peinte du mur du fond (m) ; `d` de ce qui s'y accroche
TABLE, BASSE, COMPTOIR = SOL + 0.76, SOL + 0.42, SOL + 1.08                         # dessus du guéridon, de la table basse et du comptoir, en `z` de la façade
DALLE, CALE = 51, random.Random(5).uniform(0, 3)                                   # carreau du dallage en texels (40 cm) ; le décalage que `Atelier.solide` donne à la première matière, retiré : les carreaux tombent juste
STYLES = {'palace': dict(sol='damier', bar='acajou', filet='dorure', mur=(0.0, 4.14)), 'charme': dict(sol='chene', bar='chene', filet='c-noir', mur=(4.14, 8.28))}

MATIERES = {
    'dorure': ((206, 158, 82), 'brosse', 0.1, 0.32, 0.65, 3), 'acajou': ((104, 56, 34), 'bois', 0.28, 0.5, 0.0, 4), 'chene': ((178, 130, 84), 'bois', 0.2, 0.6, 0.0, 5), 'velours': ((150, 28, 40), 'toile', 0.09, 0.95, 0.0, 6),
    'lin': ((206, 146, 44), 'toile', 0.07, 0.95, 0.0, 7), 'marbre': ((224, 212, 194), 'pierre', 0.11, 0.45, 0.0, 9), 'damier': ((236, 226, 208), 'pierre', 0.09, 0.45, 0.0, 10), 'tapis': ((228, 214, 190), 'toile', 0.1, 0.95, 0.0, 8)}
COULEURS = {'lumiere': (255, 240, 212), 'c-noir': (34, 32, 34), 'c-blanc': (244, 240, 230), 'c-diamant': (240, 242, 248, 0.45), 'c-feuille': (62, 100, 54), 'c-feuille2': (104, 142, 70), 'c-terre': (176, 92, 62), 'c-chocolat': (84, 56, 38),
            'c-vin': (52, 36, 28), 'c-velours': (172, 84, 58), 'c-petale': (244, 200, 200), 'c-rubis': (198, 30, 50), 'c-abat': (250, 226, 184), 'c-nuit': (44, 72, 88), 'c-cuir': (164, 98, 52, 0.5), 'c-rose': (232, 130, 142)}


# ---------------------------------------------------------------- les images
def enfilade():
    """Le grand escalier vu par une baie : une pièce de 5,5 m de fond tracée en vraie perspective, dallage, appliques, tapis rouge sur les marches, palier éclairé."""
    l, h, w, t, S = 1.35, 2.25, 120, 200, 3; X, Y = np.meshgrid((np.arange(w * S) + 0.5) / (w * S) * l - l / 2, h - (np.arange(t * S) + 0.5) / (t * S) * h)
    oeil = np.array((0.0, 1.5, -4.6)); D = np.stack([X, Y - oeil[1], np.full_like(X, -oeil[2])], -1); D /= np.linalg.norm(D, axis=-1)[..., None]; loin = np.full(X.shape, 1e9); C = np.zeros((*X.shape, 3)); G = np.array([lin((255, 226, 176))])
    def plan(axe, v, peinture, borne=None):
        with np.errstate(divide='ignore', invalid='ignore'): q = (v - oeil[axe]) / D[..., axe]
        P = oeil + D * np.where(np.isfinite(q), q, 0)[..., None]; m = np.isfinite(q) & (q > 0) & (q < loin) & (P[..., 2] > -1e-3)
        if borne: m &= borne(P)
        C[m] = peinture(P[m]); loin[m] = q[m]
    def lampes(P): return 0.62 + sum(f / (0.35 + ((P - np.array(c)) ** 2).sum(-1)) for f, *c in ((0.3, -1.6, 1.8, 1.3), (0.3, 1.6, 1.8, 1.3), (0.3, -1.6, 1.8, 3.1), (0.3, 1.6, 1.8, 3.1), (0.9, 0, 2.3, 2.3), (1.0, 0, 3.0, 5.6)))
    def ton(c, P, g=1.0): return np.asarray(c) * (lampes(P) * g)[..., None]
    def sol(P): k = (np.floor(P[..., 0] / 0.4 + 0.5) + np.floor(P[..., 2] / 0.4)) % 2; return ton(np.where(k[..., None] > 0, lin((232, 220, 200)), lin((56, 46, 42))), P, 0.95 + 0.5 * np.exp(-(P[..., 0] / 0.35) ** 2))
    def cote(P):
        z = P[..., 2] % 1.8; y = P[..., 1]; c = np.where((((z > 0.25) & (z < 1.55) & (((y > 1.05) & (y < 2.45)) | ((y > 0.25) & (y < 0.85)))))[..., None], lin((206, 184, 148)), lin((232, 216, 188))); f = ((abs(z - 0.3) < 0.03) | (abs(z - 1.5) < 0.03)) & (y > 1.05) & (y < 2.45) | (abs(y - 0.95) < 0.03)
        return ton(np.where(f[..., None], lin((206, 156, 78)), c), P, np.where(y < 0.14, 0.4, 0.9))
    def fond(P):
        x, y = P[..., 0], P[..., 1] - 1.7; b = (abs(x) < 0.62) & (y < 1.5); c = np.where(b[..., None], lin((206, 226, 240)) * 1.7, lin((222, 204, 172))); c = np.where((b & ((abs(x) % 0.31 < 0.02) | (y % 0.5 < 0.03)))[..., None], lin((150, 120, 84)), c)
        return np.where(((abs(x) > 0.6) & (abs(x) < 0.95))[..., None], lin((150, 26, 38)) * (0.9 + 0.35 * np.sin(x * 60))[..., None], c) * 1.1
    plan(1, 0.0, sol); plan(1, 4.2, lambda P: ton(lin((244, 238, 226)), P, 1.1)); plan(0, -1.9, cote); plan(0, 1.9, cote); plan(2, 6.0, fond)
    for i in range(10):                                                            # les marches : contremarche à l'ombre, giron en lumière, tapis rouge au milieu
        z, a, b = 3.0 + 0.28 * i, 0.17 * i, 0.17 * (i + 1); peint = lambda g: lambda P: ton(np.where((abs(P[..., 0]) < 0.72)[..., None], lin((176, 28, 40)), lin((236, 226, 208))), P, g)
        plan(2, z, peint(0.72), lambda P: (abs(P[..., 0]) < 1.05) & (P[..., 1] >= a) & (P[..., 1] < b)); plan(1, b, peint(1.25), lambda P: (abs(P[..., 0]) < 1.05) & (P[..., 2] >= z) & (P[..., 2] < z + 0.28 + 3 * (i == 9)))
        for g in (-1, 1): plan(0, 1.05 * g, lambda P: ton(lin((206, 190, 164)), P, 0.7), lambda P: (P[..., 1] >= 0) & (P[..., 1] < b) & (P[..., 2] >= z) & (P[..., 2] < z + 0.28))
    def lueur(p, r, f):
        q = (0 - oeil[2]) / (p[2] - oeil[2]); x, y = p[0] * q, oeil[1] + (p[1] - oeil[1]) * q; e = ((X - x) ** 2 + (Y - y) ** 2) / (r * q) ** 2; return (f * np.exp(-e) + 0.3 * f * np.exp(-e / 7))[..., None] * G
    for g in (-1, 1):                                                              # les rampes dorées, l'une à gauche, l'autre à droite
        for i in range(10):
            q = 4.6 / (3.0 + 0.28 * i + 4.6); x = 1.0 * g * q; b = lambda y: oeil[1] + (y - oeil[1]) * q; m = (abs(X - x) < 0.012 * q * 1.6) & (Y > b(0.17 * i)) & (Y < b(0.17 * i + 0.95)); C[m] = lin((190, 140, 66)); q2 = 4.6 / (3.28 + 0.28 * i + 4.6); x0, x1 = sorted((x, 1.0 * g * q2)); r = np.clip((X - x) / (1.0 * g * q2 - x), 0, 1); y0 = b(0.17 * i + 0.95); y1 = oeil[1] + (0.17 * i + 1.12 - oeil[1]) * q2; m = (X >= x0) & (X <= x1) & (abs(Y - y0 - (y1 - y0) * r) < 0.022); C[m] = lin((222, 172, 90)) * 1.2
    for p in ((-1.75, 1.8, 1.3), (1.75, 1.8, 1.3), (-1.75, 1.8, 3.1), (1.75, 1.8, 3.1)): C += lueur(p, 0.09, 2.2)
    for k in range(9): a = 2 * math.pi * k / 9; C += lueur((0.3 * math.cos(a), 2.42 + 0.1 * (k % 2), 1.6 + 0.3 * math.sin(a)), 0.05, 1.5)
    return np.minimum(C, 2.5).reshape(t, S, w, S, 3).mean((1, 3))


CLES = ((0, 1, 1, 0, 1, 1, 0), (1, 0, 1, 1, 1, 0, 1), (1, 1, 0, 1, 0, 1, 1), (0, 1, 1, 1, 1, 0, 1))      # où la clé est rendue
def casier():
    """Le casier à clés, 1,26 × 0,86 m, 28 cases : clés de laiton à gland de couleur, plis glissés dans les cases ; aucun numéro lisible."""
    l, h = 1.26, 0.86; p = Peinture(l, h, (180, 124), (120, 78, 46), 4); R = random.Random(7); pas, y_ = l / 7, h / 4
    for j in range(4):
        for i in range(7):
            x0, x1, y0, y1 = pas * i + 0.012, pas * (i + 1) - 0.012, y_ * j + 0.014, y_ * (j + 1) - 0.026; z = p._zone(x0, x1, y0, y1)[0]; p.c[z] = lin((58, 36, 24)); p.e[z] = 0.0; p.boite(x0 - 0.012, x1 + 0.012, y1, y1 + 0.026, 0.07, (186, 130, 80)); p.boule((x0 + x1) / 2, y1 + 0.013, 0.014, 0.01, 0.075, (236, 190, 100), 0, 0.3)
            for x in (x0 - 0.012, x1): p.boite(x, x + 0.012, y0 - 0.014, y1, 0.06, (164, 110, 66))
            if R.random() < 0.42: a = R.uniform(0, 0.03); b = x0 + 0.02 + a; c = R.choice(((240, 234, 218), (222, 206, 176), (206, 220, 226))); p.boite(b, b + 0.09, y0, y0 + R.uniform(0.07, 0.11), 0.02, c, 1.25)
            if CLES[j][i]:
                x = (x0 + x1) / 2 + R.uniform(-0.02, 0.02); c = ((196, 40, 46), (36, 96, 104), (222, 160, 50))[(i + 2 * j) % 3]; p.boule(x, y1 - 0.025, 0.017, 0.017, 0.05, (250, 206, 112), 0, 0.3, 1.7); p.boite(x - 0.004, x + 0.004, y1 - 0.075, y1 - 0.035, 0.05, (250, 206, 112), 1.7); p.boule(x, y1 - 0.082, 0.014, 0.014, 0.055, c, 0, 0.4, 1.3); p.tour(x, y1 - 0.135, [(0, 0.021), (0.045, 0.01)], 0.05, c, 1.15)
    p.boite(0, l, 0, 0.014, 0.08, (186, 130, 80)); return p.finir() * np.array((1.55, 1.45, 1.28))


def toile(d, l, h, genre, R):
    """Un tableau sans auteur : 0 un jardin à la fontaine, 1 des formes découpées, 2 un bord de mer au soir."""
    if genre == 0:
        for y in range(h): d.line([(0, y), (l, y)], fill=tuple(int(a + (b - a) * min(1, y / (h * 0.5))) for a, b in zip((126, 164, 186), (244, 214, 160))))
        d.rectangle([0, h * 0.6, l, h], fill=(120, 134, 70)); d.polygon([(l * 0.38, h), (l * 0.62, h), (l * 0.52, h * 0.6), (l * 0.48, h * 0.6)], fill=(216, 194, 146))
        for x, r in ((0.08, 0.2), (0.26, 0.13), (0.76, 0.13), (0.94, 0.21)):
            d.rectangle([l * x - l * 0.012, h * 0.5, l * x + l * 0.012, h * 0.66], fill=(74, 50, 34)); [d.ellipse([l * (x + a) - l * q, h * (0.46 - r * 0.3 + b) - l * q, l * (x + a) + l * q, h * (0.46 - r * 0.3 + b) + l * q], fill=c) for a, b, q, c in [(R.uniform(-r, r) * 0.5, R.uniform(-r, r) * 0.6, r * R.uniform(0.25, 0.5), R.choice(((56, 84, 48), (84, 112, 56), (128, 142, 66)))) for _ in range(26)]]
        d.ellipse([l * 0.43, h * 0.58, l * 0.57, h * 0.62], fill=(214, 218, 214)); d.line([(l * 0.5, h * 0.6), (l * 0.5, h * 0.48)], fill=(240, 246, 248), width=max(2, l // 60)); [d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=R.choice(((210, 70, 70), (236, 190, 90), (240, 226, 220)))) for x, y in [(R.uniform(0, l), R.uniform(h * 0.72, h)) for _ in range(90)] if abs(x / l - 0.5) > 0.12]
    elif genre == 1:
        d.rectangle([0, 0, l, h], fill=(238, 226, 204)); d.ellipse([l * 0.42, h * 0.12, l * 0.86, h * 0.44], fill=(222, 128, 62)); d.pieslice([l * 0.06, h * 0.3, l * 0.7, h * 0.98], 90, 270, fill=(40, 78, 92)); d.pieslice([l * 0.3, h * 0.46, l * 0.98, h * 1.0], 180, 360, fill=(206, 164, 72)); d.rectangle([l * 0.3, h * 0.73, l * 0.98, h * 0.79], fill=(166, 60, 48)); d.line([(l * 0.2, h * 0.14), (l * 0.2, h * 0.86)], fill=(44, 40, 40), width=max(2, l // 50))
    else:
        for y in range(h): t = y / h; a, b, q = ((92, 104, 150), (242, 170, 120), t / 0.55) if t < 0.55 else ((214, 142, 110), (40, 74, 104), (t - 0.55) / 0.45); d.line([(0, y), (l, y)], fill=tuple(int(u + (v - u) * q) for u, v in zip(a, b)))
        d.ellipse([l * 0.6, h * 0.4, l * 0.72, h * 0.54], fill=(255, 236, 190)); d.polygon([(0, h * 0.55), (0, h * 0.34), (l * 0.14, h * 0.36), (l * 0.3, h * 0.5), (l * 0.36, h * 0.55)], fill=(66, 60, 88)); [d.line([(l * 0.66 - w, h * y), (l * 0.66 + w, h * y)], fill=(255, 222, 168), width=max(1, h // 60)) for y, w in ((0.6, 14), (0.66, 24), (0.73, 16), (0.82, 34), (0.9, 20))]; d.polygon([(l * 0.3, h * 0.7), (l * 0.42, h * 0.7), (l * 0.36, h * 0.44)], fill=(250, 240, 224)); d.polygon([(l * 0.28, h * 0.71), (l * 0.45, h * 0.71), (l * 0.42, h * 0.75), (l * 0.31, h * 0.75)], fill=(70, 40, 36))
def tableau(genre, l, h): im = Image.new('RGB', (l * 4, h * 4)); toile(ImageDraw.Draw(im), l * 4, h * 4, genre, random.Random(genre + 3)); return Atelier.image(im.resize((l, h), Image.LANCZOS)) * 1.35


def _filet(p, x0, x1, y0, y1, c, w=0.018, e=0.05):
    for q in ((x0, x1, y0, y0 + w), (x0, x1, y1 - w, y1), (x0, x0 + w, y0, y1), (x1 - w, x1, y0, y1)): p.boite(*q, e, c)
def _mur(A):
    """Deux murs bout à bout : 0 à 4,14 m, boiseries crème et or, grand miroir et appliques ; 4,14 à 8,28 m, soubassement de chêne, papier peint bleu-vert, bibliothèque."""
    p = Peinture(MUR, HAUTEUR, (704, 256), (214, 192, 154)); R = random.Random(42); M = MUR / 2; OR = (214, 160, 78); halos = []
    # 1. le palace
    p.boite(0, M, 0, 0.16, 0.06, (92, 62, 52)); p.boite(0, M, 0.86, 0.94, 0.07, (228, 208, 172)); p.boite(0, M, 0.9, 0.915, 0.085, OR); p.boite(0, M, 2.5, HAUTEUR, 0.05, (226, 206, 170)); p.boite(0, M, 2.48, 2.52, 0.09, OR)
    for k in range(int(M / 0.11)): p.boule(0.055 + 0.1105 * k, 2.6, 0.03, 0.036, 0.055, (240, 222, 188), 0, 0.5)
    for x0, x1 in ((0.08, 0.86), (1.0, 1.2), (2.94, 3.14), (3.28, 4.06)):
        large = x1 - x0 > 0.5
        for y0, y1 in ((0.24, 0.8), (1.02, 2.4)):
            p.boite(x0, x1, y0, y1, 0.035, (226, 206, 170)); z = p._zone(x0 + 0.05, x1 - 0.05, y0 + 0.05, y1 - 0.05)[0]; p.e[z] = 0.012; p.c[z] = lin((196, 170, 128) if large else (206, 182, 142)); _filet(p, x0 + 0.04, x1 - 0.04, y0 + 0.04, y1 - 0.04, OR, 0.014, 0.045)
        c = (x0 + x1) / 2
        if large:                                                                  # un trophée de feuillage au milieu du panneau, l'applique devant
            _filet(p, x0 + 0.13, x1 - 0.13, 1.16, 2.26, OR, 0.01, 0.03); [p.boule(c + g * (0.05 + 0.03 * t), 2.02 + 0.035 * t, 0.032, 0.012, 0.03, OR, g * (0.9 - 0.2 * t), 0.4) for g in (-1, 1) for t in range(4)]; p.boule(c, 1.98, 0.03, 0.03, 0.03, OR)
            p.tour(c, 1.36, [(0, 0.006), (0.06, 0.03), (0.12, 0.012), (0.2, 0.01)], 0.05, OR); halos.append((c, 1.68))
            for g in (-1, 1): p.boule(c + g * 0.07, 1.5, 0.075, 0.012, 0.05, OR, 0, 0.3); p.boite(c + g * 0.13 - 0.013, c + g * 0.13 + 0.013, 1.5, 1.6, 0.07, (250, 240, 216), 1.9); p.tour(c + g * 0.13, 1.6, [(0, 0.055), (0.1, 0.035)], 0.08, (255, 232, 186), 2.45)
    # le grand miroir cintré : le salon d'en face y tremble, lampes et fenêtres
    c, w = M / 2, 0.74; p.boite(c - w - 0.07, c + w + 0.07, 0.98, 2.1, 0.08, OR); p.boule(c, 2.1, w + 0.07, 0.36, 0.08, OR, 0, 0.02); z, X, Y = p._zone(c - w, c + w, 1.05, 2.4); m = (Y < 2.1) | (((X - c) / w) ** 2 + ((Y - 2.1) / 0.29) ** 2 < 1); t = np.clip((Y - 1.05) / 1.35, 0, 1)[..., None]
    v = lin((96, 72, 58)) * (1 - t) + lin((176, 150, 116)) * t
    for x, l_ in ((-0.44, 0.13), (0.1, 0.15), (0.56, 0.1)): u = np.exp(-((X - c - x) / l_) ** 6 - ((Y - 1.72) / 0.42) ** 6)[..., None]; v = v * (1 - u) + lin((214, 226, 232)) * u * 1.15
    for k in range(26): x, y, r = R.uniform(-0.6, 0.6), 2.02 + R.uniform(-0.14, 0.16), R.uniform(0.008, 0.02); v = v + (1.6 * np.exp(-((X - c - x) ** 2 + (Y - y) ** 2) / r ** 2))[..., None] * lin((255, 224, 170))
    p.e[z] = np.where(m, 0.02, p.e[z]); p.c[z] = np.where(m[..., None], v, p.c[z]); p.g[z] = np.where(m, 1.0, p.g[z]); [p.boule(c + 0.06 * k, 2.47 - 0.012 * k * k, 0.045, 0.02, 0.1, OR, -0.35 * k, 0.4) for k in (-3, -2, -1, 0, 1, 2, 3)]
    p.boite(c - w - 0.04, c + w + 0.04, 0.2, 0.84, 0.035, (226, 206, 170)); _filet(p, c - w, c + w, 0.25, 0.79, OR, 0.014, 0.045); [p.boule(c + g * 0.09 * k, 0.52, 0.05, 0.018, 0.04, OR, 0.5 * g, 0.4) for g in (-1, 1) for k in (1, 2, 3)]
    # 2. l'hôtel de charme : papier peint de feuillage, ton sur ton
    p.boite(M, MUR, 0, HAUTEUR, 0.0, (44, 84, 90))
    for i in range(24):
        for j in range(8):
            x, y = M + 0.09 + 0.175 * i, 1.02 + 0.24 * j + 0.12 * (i % 2); c = R.choice(((74, 122, 118), (90, 136, 122), (62, 108, 112)))
            for k in range(5): p.boule(x + 0.032 * (1 if k % 2 else -1), y + 0.036 * k, 0.034, 0.011, 0.001, c, (0.7 if k % 2 else -0.7), 0.05)
            if (i + 2 * j) % 5 == 0: p.boule(x, y + 0.19, 0.021, 0.021, 0.002, (214, 150, 74), 0, 0.05)
    p.boite(M, MUR, 0, 0.92, 0.03, (168, 118, 74)); [p.boite(M + 0.06 * k + 0.05, M + 0.06 * k + 0.062, 0.1, 0.88, 0.0305, (92, 58, 36)) for k in range(69)]; p.boite(M, MUR, 0, 0.1, 0.05, (120, 80, 50)); p.boite(M, MUR, 0.9, 0.95, 0.07, (196, 144, 94)); p.boite(M, MUR, 2.66, HAUTEUR, 0.05, (232, 222, 202))
    x0, x1 = M + 0.14, M + 1.5; p.boite(x0 - 0.05, x1 + 0.05, 0.1, 2.5, 0.09, (176, 124, 78)); z = p._zone(x0, x1, 0.75, 2.44)[0]; p.e[z] = 0.0; p.c[z] = lin((98, 66, 44)); [p.boite(x0 + 0.02 + 0.68 * k, x0 + 0.66 + 0.68 * k, 0.16, 0.68, 0.1, (188, 136, 88)) for k in (0, 1)]; [p.boule(x0 + 0.68 + g * 0.06, 0.48, 0.014, 0.014, 0.11, OR) for g in (-1, 1)]
    DOS = ((150, 46, 40), (38, 82, 92), (224, 204, 166), (206, 146, 54), (70, 92, 62), (238, 230, 214), (100, 62, 44), (52, 54, 76), (214, 122, 82))
    for j, y in enumerate((0.75, 1.17, 1.59, 2.01)):                                  # quatre rayons de livres, un pot ou une boîte lumineuse entre deux séries
        p.boite(x0, x1, y - 0.025, y, 0.08, (188, 136, 88)); x = x0 + 0.03; creux = x0 + (0.72, 0.16, 0.86, 0.3)[j]
        while x < x1 - 0.05:
            if creux < x < creux + 0.3:
                if j % 2: p.tour(x + 0.13, y, [(0, 0.05), (0.08, 0.085), (0.17, 0.05), (0.2, 0.03), (0.23, 0.04)], 0.03, (236, 222, 196) if j == 1 else (196, 100, 66))
                else: p.boule(x + 0.12, y + 0.1, 0.075, 0.1, 0.03, (255, 226, 170), 0, 0.4, 2.2); halos.append((x + 0.12, y + 0.12))
                x = creux + 0.31; continue
            w = R.uniform(0.022, 0.05); h = R.uniform(0.2, 0.33); c = teinte(R, R.choice(DOS), 0.08); p.boite(x, x + w, y, y + h, 0.05 + R.uniform(0, 0.015), c); R.random() < 0.6 and p.boite(x, x + w, y + h * 0.72, y + h * 0.78, 0.07, tuple(min(255, v * 1.5 + 20) for v in c)); x += w + (0.012 if R.random() < 0.15 else 0.003)
    def lampe(X, Y):
        v = np.where(X < M, 0.86 + 0.22 * np.exp(-((Y - 2.5) / 0.6) ** 2), 0.95 + 0.3 * np.exp(-((Y - 2.3) / 0.7) ** 2))
        for c, y in halos: v = v + 0.95 * np.exp(-((X - c) / 0.34) ** 2 - ((Y - y) / 0.42) ** 2)
        return v
    A.fond(p.finir(lampe) * np.array((1.08, 1.0, 0.88)))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 544, 512, 640)))
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images du métier, dans une palette ou dans l'atelier d'un intérieur à part."""
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A; R = random.Random(12)
    CA._colonnes(P, 'damier', [z for k in range(10) for g in [R.uniform(0.93, 1.02)] for z in ((DALLE * k, min(504, DALLE * (k + 1)), [255 * g] * 3 if k % 2 else [78 * g, 58 * g, 50 * g]), (DALLE * k, DALLE * k + 1, (128, 112, 96)))])
    CA._colonnes(P, 'tapis', [z for k in range(16) for z in ((32 * k, 32 * k + 9, (44, 74, 84)), (32 * k + 9, 32 * k + 13, (240, 200, 120)), (32 * k + 13, 32 * k + 20, (196, 92, 60)), (32 * k + 20, 32 * k + 23, (240, 200, 120)))])
    _mur(A); A.tuile('enfilade', enfilade(), 0.7); A.tuile('jardin', tableau(0, 70, 92), 0.7); A.tuile('casier', casier(), 0.7); A.tuile('formes', tableau(1, 70, 92), 0.8); A.tuile('mer', tableau(2, 124, 92), 0.7); [A.tuile('cadran-%d' % k, BI.cadran(k, 56), 0.55) for k in (0, 1, 7)]


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
def mou(A, s0, s1, d0, d1, z0, z1, mat, r=0.05, bas=0.012):
    """Un coussin d'assise : plan à coins coupés, dessus bombé en deux temps, normales lissées. Fermé partout sauf dessous."""
    def anneau(e, z):
        a, b, c, d, q = s0 + e, s1 - e, d0 + e, d1 - e, r * 1.1; return [(a + q, c, z), (b - q, c, z), (b, c + q, z), (b, d - q, z), (b - q, d, z), (a + q, d, z), (a, d - q, z), (a, c + q, z)]
    B = [anneau(bas, z0), anneau(0, (z0 + z1) / 2), anneau(r * 0.25, z1 - r * 0.45), anneau(r, z1)]; H = (-0.15, 0.15, 0.6, 1.2); c = np.array(((s0 + s1) / 2, (d0 + d1) / 2, 0)); O = [((-0.4, -1), (0.4, -1), (1, -0.4), (1, 0.4), (0.4, 1), (-0.4, 1), (-1, 0.4), (-1, -0.4))[i] for i in range(8)]
    for j in range(3):
        for i in range(8): k = (i + 1) % 8; N = [(*O[i], H[j]), (*O[k], H[j]), (*O[k], H[j + 1]), (*O[i], H[j + 1])]; A.face([B[j][i], B[j][k], B[j + 1][k], B[j + 1][i]], mat, np.mean(N, 0), normales=N)
    T = B[3]; N = (0, 0, 1); A.face([T[0], T[1], T[4], T[5]], mat, N); A.face([T[1], T[2], T[3], T[4]], mat, N); A.face([T[0], T[5], T[6], T[7]], mat, N)
def pieds(A, X, Y, h, mat, r=0.018): [A.tour(x, y, 0, [(r * 0.6, 0), (r, h)], mat, 5) for x in X for y in Y]


def lustre(A):
    """Le lustre de cristal du palace, 0,95 m : corbeille de pampilles, couronne dorée à dix bougies, tige et cache au plafond ; posé à z = 2,2 (SOL compris)."""
    D, n = 'dorure', 10; K = (2.3, 0.8, 1.6, 0.6, 2.0, 1.1, 1.8, 0.7); A.tour(0, 0, 0.0, [(0.012, 0.3), (0.045, 0.36), (0.014, 0.45), (0.05, 0.58), (0.012, 0.66), (0.01, HAUT - 2.2 - 0.05), (0.07, HAUT - 2.2)], D, 6)
    C = lambda r, z, o=0.0: [(r * math.cos(2 * math.pi * (i + o) / n), r * math.sin(2 * math.pi * (i + o) / n), z) for i in range(n)]
    haut, ceint, bas, fond = C(0.12, 0.6), C(0.4, 0.2), C(0.27, 0.05), C(0.1, -0.05, 0.5); A.tour(0, 0, 0.59, [(0.11, 0), (0.135, 0.02), (0.1, 0.04)], D, n); A.tour(0, 0, 0.175, [(0.4, 0), (0.425, 0.022), (0.4, 0.044)], D, n * 2); A.tour(0, 0, 0.175, [(0.39, 0.044), (0.39, 0)], D, n)
    for i in range(n):
        j = (i + 1) % n; m = lambda P, Q, t: tuple(a + (b - a) * t for a, b in zip(P, Q))
        for q, (P, Q) in enumerate(((haut, ceint), (ceint, bas), (bas, fond))):         # chaque rang de cristaux : deux pans à l'éclat différent, un jour entre deux
            for t0, t1, k in ((0.04, 0.46, K[(3 * i + q) % 8]), (0.54, 0.96, K[(5 * i + 2 * q + 3) % 8])): a, b, c, d = m(P[i], P[j], t0), m(P[i], P[j], t1), m(Q[i], Q[j], t1), m(Q[i], Q[j], t0); N = np.mean([a, b, c, d], 0) * (1, 1, 0) + (0, 0, -0.1 * q); A.face([a, b, c, d], 'c-diamant', N, k=k)
        x, y, _ = m(ceint[i], ceint[j], 0.5); x, y = x * 1.12, y * 1.12; A.tour(x, y, 0.2, [(0.012, 0), (0.034, 0.028)], D, 4); A.tour(x, y, 0.228, [(0.011, 0), (0.011, 0.075)], 'c-blanc', 3, k=1.9); A.tour(x, y, 0.303, [(0.016, 0), (0, 0.062)], 'lumiere', 4, k=2.6)
        x, y = x * 0.98, y * 0.98; [A.face([(x + e * 0.014, y - e * 0.0, 0.135), (x, y, 0.17), (x, y, 0.085)], 'c-diamant', (x, y, 0), k=K[(i + (e > 0) * 3) % 8] * 1.1) for e in (-1, 1)]
    A.tour(0, 0, -0.12, [(0, 0), (0.03, 0.03), (0.012, 0.07)], 'c-diamant', 6, k=1.7)
def disque(A, r, z, mat, n=20):
    """Un plateau rond de `n` côtés en lames parallèles : le fil du bois ou la veine du marbre le traverse, au lieu de rayonner."""
    m = n // 2; T = [math.pi * (k / m - 0.5) for k in range(m + 1)]
    for a, b in zip(T, T[1:]):
        x0, y0, x1, y1 = r * math.cos(a), r * math.sin(a), r * math.cos(b), r * math.sin(b); P = [(-x0, y0, z), (x0, y0, z), (x1, y1, z), (-x1, y1, z)]; P = P[1:] if x0 < 1e-6 else P[:3] if x1 < 1e-6 else P
        A.face(P, mat, (0, 0, 1), u=[2 * y0 + q[0] for q in P])
def gueridon(A):
    """La table ronde du hall, 1 m : marbre cerclé d'or, fût tourné sur trois consoles d'acajou."""
    h = 0.76; A.tour(0, 0, h - 0.045, [(0.5, 0), (0.5, 0.034), (0.485, 0.045)], 'dorure', 20); disque(A, 0.487, h, 'marbre'); A.tour(0, 0, h - 0.13, [(0.4, 0), (0.42, 0.085)], 'acajou', 14)
    A.tour(0, 0, 0.1, [(0.2, 0), (0.09, 0.07), (0.13, 0.2), (0.06, 0.34), (0.1, 0.53)], 'acajou', 10); A.tour(0, 0, 0.29, [(0.137, 0), (0.135, 0.024)], 'dorure', 10)
    for k in range(3): a = 2 * math.pi * k / 3 + math.pi / 2; c, q = math.cos(a), math.sin(a); tube(A, [(0.12 * c, 0.12 * q, 0.16), (0.27 * c, 0.27 * q, 0.13), (0.36 * c, 0.36 * q, 0.035)], 0.034, 'acajou', 4, dur=0.2); A.tour(0.37 * c, 0.37 * q, 0, [(0.042, 0), (0, 0.06)], 'dorure', 5)
def fleur(A, o, n, r, c, coeur, R):
    """Une grosse fleur ouverte : cinq pétales larges, trois au cœur, chacun son inclinaison."""
    o, n = np.array(o, float), np.array(n, float); n /= np.linalg.norm(n); a = np.cross(n, (0.3, 1, 0.1)); a /= np.linalg.norm(a); b = np.cross(n, a); v = lambda t, g: (a * math.cos(t) + b * math.sin(t)) * g
    for e, (k, q, h, m) in enumerate(((5, r, 0.3, c), (3, r * 0.6, 0.75, coeur))):
        for j in range(k): u = 2 * math.pi * (j + 0.4 * e) / k + R.uniform(-0.2, 0.2); w = (6.6 if e == 0 else 5.4) / k; g = R.uniform(0.88, 1.12); A.face([o - n * 0.01, o + v(u - w * 0.5, q * g) + n * q * h * 0.7, o + v(u, q * g * 1.12) + n * q * h, o + v(u + w * 0.5, q * g) + n * q * h * 0.7], m, n + v(u, 0.6))
def grand_bouquet(A):
    """Le bouquet du hall, 1,05 m : vase Médicis blanc et or, pivoines rouges, roses et blanches en dôme, rameaux fleuris qui s'échappent, feuillage."""
    R = random.Random(31); A.tour(0, 0, 0, [(0.085, 0), (0.085, 0.025), (0.036, 0.06), (0.1, 0.13), (0.14, 0.31)], 'c-blanc', 11); A.tour(0, 0, 0.3, [(0.14, 0), (0.15, 0.016)], 'dorure', 11); A.tour(0, 0, 0.13, [(0.106, 0), (0.107, 0.02)], 'dorure', 11)
    for i in range(17):
        t = 2.4 * i; q = 0.052 * math.sqrt(i); x, y = q * math.cos(t) * 1.12, q * math.sin(t); z = 0.62 - 3.6 * q * q + R.uniform(-0.03, 0.03); fleur(A, (x, y, z), (x * 4, y * 4 + 0.15, 0.7 - 1.6 * q), R.uniform(0.07, 0.095), *((('c-rubis', 'c-rubis'), ('c-petale', 'c-rose'), ('c-blanc', 'c-petale'), ('c-rose', 'c-rubis'), ('c-rubis', 'c-rose'))[i % 5]), R)
    for i in range(12): t = 2.4 * i + 0.7; c, q = math.cos(t), math.sin(t); r, z = R.uniform(0.24, 0.33), R.uniform(0.3, 0.52); CA.feuille_(A, (0.09 * c, 0.09 * q, 0.34), (r * c, r * q, z), R.uniform(0.2, 0.27), 0.085, 'c-feuille2' if i % 3 == 0 else 'c-feuille')
    for i in range(6):                                                             # les rameaux : une tige arquée, des fleurs blanches en deux facettes
        t = 1.05 * i + 0.3; c, q = math.cos(t), math.sin(t); r, z = R.uniform(0.2, 0.34), R.uniform(0.86, 1.05); P = [np.array((0.05 * c, 0.05 * q, 0.5)), np.array((r * 0.5 * c, r * 0.5 * q, z * 0.82)), np.array((r * c, r * q, z))]; tube(A, P, 0.006, 'c-chocolat', 3, dur=0)
        for k in range(5): u = 0.38 + 0.15 * k; o = (P[0] * (1 - u) ** 2 + 2 * u * (1 - u) * P[1] + P[2] * u * u); b = 2.4 * k; o = o + (0.026 * math.cos(b), 0.026 * math.sin(b), 0.01); w = R.uniform(0.024, 0.036); f = lambda q, e: o + (w * e * math.cos(b + q), 0.012 * (e < 1), w * e * math.sin(b + q)); A.face([f(0, 1), f(1.3, 0.75), f(2.9, 1.1), f(4.6, 0.8)], 'c-petale' if k % 3 else 'c-blanc', (0.3 * math.cos(b), 1, 0.5))
def bergere(A):
    """Le fauteuil du palace : velours rouge, haut dossier arrondi à cadre doré, accotoirs garnis, pieds galbés. L'ouverture est vers la rue."""
    mou(A, -0.27, 0.27, -0.24, 0.27, 0.33, 0.47, 'velours', 0.05); A.bloc(-0.28, 0.28, -0.26, 0.27, 0.27, 0.335, 'dorure', 'fgdb'); pieds(A, (-0.24, 0.24), (-0.22, 0.23), 0.28, 'dorure', 0.026)
    N = 8; T = [math.pi * i / N for i in range(N + 1)]; O = lambda t, e, y: (0.27 * math.cos(t) * (1 - e / 0.27), y - 0.1 * max(0, math.sin(t)), 0.76 + (0.3 - e) * math.sin(t))      # l'ovale du dossier, au-dessus de deux montants
    A.face([(-0.27, -0.24, 0.42), (0.27, -0.24, 0.42), O(0, 0, -0.24), O(math.pi, 0, -0.24)], 'velours', (0, 1, 0.1)); A.face([(-0.27, -0.3, 0.3), (0.27, -0.3, 0.3), O(0, 0, -0.3), O(math.pi, 0, -0.3)], 'velours', (0, -1, 0))
    for a, b in zip(T, T[1:]):
        for y, g in ((-0.225, 1), (-0.3, -1)): A.face([O(a, 0.03, y), O(b, 0.03, y), (0, y - 0.03 * (g < 0), 0.76)], 'velours', (0, g, 0), u=[0.1 * a, 0.1 * b, 0.2])
        n = (math.cos((a + b) / 2), 0, math.sin((a + b) / 2)); A.face([O(a, 0, -0.215), O(b, 0, -0.215), O(b, 0.034, -0.21), O(a, 0.034, -0.21)], 'dorure', (n[0] * 0.5, 1, n[2] * 0.5)); A.face([O(a, 0, -0.215), O(b, 0, -0.215), O(b, 0, -0.3), O(a, 0, -0.3)], 'dorure', n)
    for g in (-1, 1):
        A.bloc(*sorted((0.265 * g, 0.3 * g)), -0.3, -0.21, 0.3, 0.77, 'dorure', 'fagd'); mou(A, *sorted((0.255 * g, 0.325 * g)), -0.22, 0.17, 0.6, 0.66, 'velours', 0.022, 0.0); tube(A, [(0.29 * g, 0.13, 0.6), (0.29 * g, 0.17, 0.48), (0.28 * g, 0.2, 0.33)], 0.018, 'dorure', 5)
def canape(mat, l, pied, coussins, places=3):
    """Un canapé profond : caisse, assises et dossiers en coussins séparés, accotoirs ronds, pieds fuselés, deux coussins jetés. Il regarde la rue."""
    def f(A):
        a, w = 0.15, (l - 0.3) / places; pieds(A, (-l / 2 + 0.09, l / 2 - 0.09), (-0.33, 0.34), 0.13, pied, 0.024); A.bloc(-l / 2 + 0.03, l / 2 - 0.03, -0.38, 0.38, 0.12, 0.26, mat, 'fagd', 0.7)
        for g in (-1, 1): mou(A, *sorted((g * l / 2, g * (l / 2 - a))), -0.42, 0.42, 0.13, 0.62, mat, 0.055)
        for k in range(places): x = -l / 2 + a + w * k; mou(A, x + 0.005, x + w - 0.005, -0.2, 0.42, 0.25, 0.45, mat, 0.045); mou(A, x + 0.004, x + w - 0.004, -0.38, -0.17, 0.4, 0.83 + 0.008 * (k % 2), mat, 0.055)
        A.bloc(-l / 2 + 0.05, l / 2 - 0.05, -0.43, -0.36, 0.13, 0.76, mat, 'agdh', 0.8); [E.coussin(A, x, 0.02, 0.44, 0.36 - 0.03 * i, m, 0.15) for i, (x, m) in enumerate(coussins)]
    return f
def table_basse(A):
    """La table basse ronde : plateau de chêne à bord épais, trois pieds, deux livres, un petit bouquet et deux tasses."""
    h = 0.42; A.tour(0, 0, h - 0.035, [(0.36, 0), (0.39, 0.012), (0.385, 0.035)], 'chene', 20); disque(A, 0.386, h, 'chene')
    for k in range(3): a = 2.094 * k + 0.5; c, q = math.cos(a), math.sin(a); tube(A, [(0.22 * c, 0.22 * q, h - 0.03), (0.31 * c, 0.31 * q, 0.0)], 0.018, 'chene', 5, dur=0.1)
    for i, (x, y, l, p, e, c) in enumerate(((-0.13, 0.08, 0.24, 0.17, 0.03, 'c-nuit'), (-0.12, 0.09, 0.2, 0.15, 0.024, 'c-velours'))): z = h + 0.032 * i; A.bloc(x - l / 2, x + l / 2, y - p / 2, y + p / 2, z, z + e, c, 'gah'); A.pan(x - l / 2, x + l / 2, z + 0.004, z + e - 0.004, y + p / 2 - 0.004, 'c-blanc'); A.joue(x + l / 2, y - p / 2, y + p / 2, z, z + e, 'c-blanc', 1); [A.pan(x - l / 2, x + l / 2, z + q, z + q + 0.004, y + p / 2, c) for q in (0, e - 0.004)]
    [(CA.soucoupe(A, x, y, h + 0.001, 0.07, 'c-blanc'), A.tour(x, y, h + 0.006, [(0.024, 0), (0.038, 0.05)], 'c-blanc', 8), A.tour(x, y, h + 0.044, [(0.036, 0), (0, 0.001)], 'c-chocolat', 8)) for x, y in ((0.14, 0.2), (0.24, -0.06))]
    R = random.Random(9); A.tour(0.04, -0.14, h, [(0.035, 0), (0.055, 0.05), (0.03, 0.11), (0.036, 0.13)], 'c-terre', 9)
    for i in range(7): t = 2.4 * i; q = 0.02 * math.sqrt(i); fleur(A, (0.04 + q * math.cos(t) * 1.3, -0.14 + q * math.sin(t) * 1.2, h + 0.2 - 2 * q * q + R.uniform(-0.01, 0.01)), (math.cos(t) * q * 14, math.sin(t) * q * 14 + 0.2, 0.7), 0.04, 'c-blanc' if i % 3 else 'c-petale', 'c-abat', R)
def lampadaire(A):
    """Le lampadaire du salon, 1,62 m : trépied de chêne, abat-jour de lin allumé."""
    z = 1.3; [tube(A, [(0.03 * math.cos(a), 0.03 * math.sin(a), z), (0.23 * math.cos(a), 0.23 * math.sin(a), 0.0)], 0.014, 'chene', 5, dur=0.1) for a in (0.4, 2.5, 4.6)]; A.tour(0, 0, z - 0.03, [(0.045, 0), (0.05, 0.03), (0.02, 0.05), (0.012, 0.1)], 'dorure', 9); abat(A, 0, 0, z + 0.04, 0.23, 0.17, 0.29, 16)
def abat(A, s, d, z, r0, r1, h, n):
    """Un abat-jour allumé : plus clair au milieu, l'ampoule vue par-dessous, deux liserés."""
    A.tour(s, d, z, [(r0, 0), (r0 - (r0 - r1) * 0.45, h * 0.45)], 'c-abat', n, k=2.35); A.tour(s, d, z + h * 0.45, [(r0 - (r0 - r1) * 0.45, 0), (r1, h * 0.55)], 'c-abat', n, k=1.95); A.tour(s, d, z + 0.004, [(0, h * 0.1), (r0 * 0.98, 0)], 'lumiere', n, k=2.6); A.tour(s, d, z + h * 0.96, [(r1, 0), (0, 0.004)], 'lumiere', n, k=2.3)
def lampe(corps, r=0.075):
    """La lampe à poser, 0,56 m : pied tourné, abat-jour allumé."""
    def f(A): A.tour(0, 0, 0, [(0.08, 0), (0.08, 0.018), (0.03, 0.035), (r, 0.11), (r * 0.9, 0.18), (0.018, 0.28)], corps, 10); A.tour(0, 0, 0.28, [(0.012, 0), (0.012, 0.06)], 'dorure', 4); A.tour(0, 0, 0, [(0.084, 0), (0.084, 0.016)], 'dorure', 10); abat(A, 0, 0, 0.32, 0.17, 0.11, 0.22, 14)
    return f
def colonne(A):
    """Une colonne de marbre, du sol au plafond (2,85 m) : socle carré, tore, fût galbé, chapiteau à feuilles dorées, tailloir."""
    H = HAUT - SOL; A.bloc(-0.19, 0.19, -0.19, 0.19, 0, 0.14, 'marbre', 'fgdh'); A.tour(0, 0, 0.14, [(0.19, 0), (0.165, 0.06)], 'dorure', 14); A.tour(0, 0, 0.2, [(0.15, 0), (0.152, 0.8), (0.128, H - 0.52)], 'marbre', 14, rangs=True); A.tour(0, 0, H - 0.33, [(0.142, 0), (0.14, 0.04)], 'dorure', 12)
    A.tour(0, 0, H - 0.29, [(0.125, 0), (0.135, 0.1), (0.19, 0.19)], 'marbre', 12); A.bloc(-0.2, 0.2, -0.2, 0.2, H - 0.1, H, 'marbre', 'fgdb')
    for i in range(10): a = 2 * math.pi * i / 10; c, q = math.cos(a), math.sin(a); f = lambda r, z, w: (r * c - w * q, r * q + w * c, z); A.face([f(0.132, H - 0.29, -0.036), f(0.132, H - 0.29, 0.036), f(0.155, H - 0.17, 0.03), f(0.155, H - 0.17, -0.03)], 'dorure', (c, q, 0.1)); A.face([f(0.155, H - 0.17, -0.03), f(0.155, H - 0.17, 0.03), f(0.2, H - 0.13, 0.0)], 'dorure', (c, q, 0.6), u=[0, 0.06, 0.03])
def baie(A):
    """La baie ouverte sur le grand escalier, 1,75 × 2,5 m, contre le mur du fond : pilastres de marbre, corniche, filets dorés, deux pans de velours retenus."""
    l, h = 0.675, 2.25; A.face([(-l, 0.004, 0), (l, 0.004, 0), (l, 0.004, h), (-l, 0.004, h)], ('enfilade', (0, 0, 1, 1)), (0, 1, 0))
    for g in (-1, 1): a, b = sorted((g * l, g * (l + 0.2))); A.bloc(a, b, 0, 0.09, 0, h, 'marbre', 'fgd', 1.2); A.bloc(a - 0.015, b + 0.015, 0, 0.11, 0, 0.16, 'marbre', 'fgdh'); A.bloc(a - 0.015, b + 0.015, 0, 0.11, h - 0.09, h, 'dorure', 'fgdb'); A.pan(a + 0.045, b - 0.045, 0.24, h - 0.16, 0.092, 'dorure'); A.pan(a + 0.056, b - 0.056, 0.251, h - 0.171, 0.094, 'marbre')
    A.bloc(-l - 0.22, l + 0.22, 0, 0.11, h, h + 0.15, 'marbre', 'fgdb'); A.moulure(-l - 0.25, l + 0.25, [(0.11, h + 0.13), (0.17, h + 0.18), (0.17, h + 0.21), (0.0, h + 0.22)], 'dorure'); A.bloc(-0.1, 0.1, 0.11, 0.14, h - 0.03, h + 0.16, 'dorure', 'fgdb')
    for g in (-1, 1):                                                              # le velours : quatre plis, serré à mi-hauteur
        Z, W, n = (0.0, 0.95, 1.1, h), (0.2, 0.12, 0.12, 0.34), 6
        for j in range(3):
            for i in range(n): x = lambda i, j: g * (l - 0.005 - W[j] * i / n); y = lambda i: 0.085 if i % 2 else 0.035; A.face([(x(i, j), y(i), Z[j]), (x(i + 1, j), y(i + 1), Z[j]), (x(i + 1, j + 1), y(i + 1), Z[j + 1]), (x(i, j + 1), y(i), Z[j + 1])], 'velours', (0.6 * (1 if i % 2 else -1) * -g, 1, 0), u=[Z[j], Z[j], Z[j + 1], Z[j + 1]])
        a, b = sorted((g * (l + 0.005), g * (l - 0.13))); A.pan(a, b, 0.99, 1.06, 0.092, 'dorure')
def ascenseur(cadre_, porte_):
    """La porte d'ascenseur, 1,3 × 2,4 m, contre le mur : chambranle, deux vantaux de laiton à rayons incrustés, cadran d'étages à aiguille, bouton allumé."""
    def f(A):
        l, h = 0.46, 2.06
        for g in (-1, 1): a, b = sorted((g * l, g * (l + 0.15))); A.bloc(a, b, 0, 0.09, 0, h + 0.16, cadre_, 'fgd', 1.2)
        A.bloc(-l, l, 0, 0.09, h, h + 0.16, cadre_, 'fb'); A.moulure(-l - 0.17, l + 0.17, [(0.09, h + 0.16), (0.12, h + 0.18), (0.12, h + 0.2), (0.0, h + 0.205)], cadre_); A.pan(-0.008, 0.008, 0, h, 0.012, 'c-noir')
        for g in (-1, 1):
            a, b = sorted((g * 0.007, g * l)); A.pan(a, b, 0, h, 0.02, porte_, 0.7); A.joue(g * 0.007, 0.0, 0.02, 0, h, porte_, -g)
            for t in (0.12, 0.45, 0.8, 1.13): c, q = math.cos(t), math.sin(t); r = min(0.42 / max(c, 1e-6), 1.02 / max(q, 1e-6)); P = lambda r, w: (g * (0.02 + r * c - w * q), 0.024, 1.0 + r * q + w * c); [A.face([(x, y, 1.0 + (z - 1.0) * e) for x, y, z in (P(0.1, -0.006), P(r, -0.012), P(r, 0.012), P(0.1, 0.006))], 'c-noir', (0, 1, 0)) for e in (1, -0.86)]
            A.pan(*sorted((g * 0.02, g * 0.44)), 0.985, 1.015, 0.025, 'c-noir')
        A.bloc(l + 0.045, l + 0.105, 0.09, 0.098, 0.98, 1.16, porte_, 'fgdhb'); [A.pan(l + 0.062, l + 0.088, z, z + 0.03, 0.1, 'lumiere', k=k) for z, k in ((1.09, 2.6), (1.02, 1.1))]
        C = (0, 0.1, h + 0.035); n = 10; R = lambda t, r, y=0.0: (C[0] + r * math.cos(t), C[1] + y, C[2] + r * math.sin(t))
        for i in range(n): a, b = math.pi * i / n, math.pi * (i + 1) / n; A.face([R(a, 0.15), R(b, 0.15), C], 'c-abat', (0, 1, 0), k=1.9); A.face([R(a, 0.15, 0.012), R(b, 0.15, 0.012), R(b, 0.172, 0.012), R(a, 0.172, 0.012)], porte_, (0, 1, 0.2)); A.face([R(a, 0.172, 0.012), R(b, 0.172, 0.012), R(b, 0.172, -0.1), R(a, 0.172, -0.1)], porte_, (math.cos(a), 0, math.sin(a)))
        [A.face([R(a - 0.03, 0.115, 0.002), R(a + 0.03, 0.115, 0.002), R(a + 0.03, 0.142, 0.002), R(a - 0.03, 0.142, 0.002)], 'c-noir', (0, 1, 0)) for a in np.linspace(0.3, math.pi - 0.3, 6)]; A.face([R(0.95 + 1.57, 0.01, 0.004), R(0.95, 0.12, 0.004), R(0.95 - 1.57, 0.01, 0.004)], 'c-rubis', (0, 1, 0)); A.pan(-0.175, 0.175, h + 0.02, h + 0.036, 0.114, porte_)
    return f
def casier_(A):
    """Le casier à clés, contre le mur : caisse de bois de 12 cm, cases et clés peintes, corniche ; quatre glands dépassent pour de bon."""
    l, h, e = 0.63, 0.86, 0.13; A.face([(-l, 0.03, 0), (l, 0.03, 0), (l, 0.03, h), (-l, 0.03, h)], ('casier', (0, 0, 1, 1)), (0, 1, 0)); [A.bloc(*sorted((g * l, g * (l + 0.03))), 0, e, -0.03, h + 0.03, 'acajou', 'fgd') for g in (-1, 1)]
    A.bloc(-l, l, 0, e, h, h + 0.03, 'acajou', 'fb'); A.moulure(-l - 0.05, l + 0.05, [(e, h + 0.03), (e + 0.03, h + 0.05), (e + 0.03, h + 0.07), (0, h + 0.075)], 'acajou'); A.bloc(-l, l, 0, e, -0.03, 0, 'acajou', 'fh'); [A.plat(-l, l, 0.03, 0.055, h * j / 4 - 0.004, 'acajou') for j in (1, 2, 3)]
    for i, j, c in ((1, 3, 'c-rubis'), (4, 1, 'c-nuit'), (5, 2, 'c-rubis'), (2, 1, 'lin')): x, z = -l + 0.18 * (i + 0.5), h * (j + 1) / 4 - 0.045; anneaux(A, (x, 0.05, z), (0, 1, 0), [(0.018, 0), (0.018, 0.006), (0.009, 0.006)], 'dorure', 6); A.tour(x, 0.056, z - 0.1, [(0.022, 0), (0.012, 0.055), (0.004, 0.09)], c, 5)
def cadre(nom, l, h, mat):
    """Un tableau à son cadre mouluré, contre le mur."""
    def f(A):
        e = 0.05; A.face([(-l / 2, 0.012, 0), (l / 2, 0.012, 0), (l / 2, 0.012, h), (-l / 2, 0.012, h)], (nom, (0, 0, 1, 1)), (0, 1, 0)); a, b = l / 2, h
        for P, Q, n in (((-a, 0), (a, 0), (0, -1)), ((a, 0), (a, b), (1, 0)), ((a, b), (-a, b), (0, 1)), ((-a, b), (-a, 0), (-1, 0))):
            o = lambda p, r, y: (p[0] + math.copysign(r, p[0]), y, p[1] + (r if p[1] > 0 else -r)); A.face([o(P, 0, 0.014), o(Q, 0, 0.014), o(Q, e * 0.5, 0.04), o(P, e * 0.5, 0.04)], mat, (-n[0], 1, -n[1])); A.face([o(P, e * 0.5, 0.04), o(Q, e * 0.5, 0.04), o(Q, e, 0.0), o(P, e, 0.0)], mat, (n[0], 0.8, n[1]))
    return f
def pendules(A):
    """Les trois pendules des fuseaux, au mur de la réception : trois heures différentes, aucune ville écrite."""
    for i, k in enumerate((0, 1, 7)):
        x = -0.4 + 0.4 * i; anneaux(A, (x, 0, 0), (0, 1, 0), [(0.145, 0), (0.15, 0.035), (0.128, 0.042)], 'dorure', 16, 1.0, 0.3); D = cercle((x, 0, 0), (0, 1, 0), 0.132, 16, 0.04); u = repere((0, 1, 0))[0][0]; poly(A, D, 'cadran-%d' % k, [(0.5 + (0.49 if u > 0 else -0.49) * math.cos(2 * math.pi * j / 16), 0.5 + 0.49 * math.sin(2 * math.pi * j / 16)) for j in range(16)], (0, 1, 0))
def valise(A, s, d, z, l, h, e, mat, coins='c-chocolat'):
    """Une valise de cuir debout : arrondie, deux sangles, poignée, coins."""
    A.bloc(s - l / 2, s + l / 2, d - e / 2, d + e / 2, z + 0.03, z + h - 0.03, mat, 'fagd'); a, b = s - l / 2, s + l / 2
    for g, y in ((1, d + e / 2), (-1, d - e / 2)): [A.face([(a, y, p), (b, y, p), (b - 0.03, y - g * 0.03, q), (a + 0.03, y - g * 0.03, q)], mat, (0, g, r)) for p, q, r in ((z + h - 0.03, z + h, 1), (z + 0.03, z, -1))]
    A.plat(a + 0.03, b - 0.03, d - e / 2 + 0.03, d + e / 2 - 0.03, z + h, mat); [A.face([(x, d - e / 2, z + h - 0.03), (x, d + e / 2, z + h - 0.03), (x + q, d + e / 2 - 0.03, z + h), (x + q, d - e / 2 + 0.03, z + h)], mat, (g, 0, 1)) for x, q, g in ((a, 0.03, -1), (b, -0.03, 1))]
    for x in (s - l * 0.28, s + l * 0.28): A.pan(x - 0.016, x + 0.016, z + 0.02, z + h - 0.02, d + e / 2 + 0.004, coins); A.pan(x - 0.013, x + 0.013, z + h * 0.62, z + h * 0.62 + 0.03, d + e / 2 + 0.008, 'dorure'); A.plat(x - 0.016, x + 0.016, d - e / 2 + 0.02, d + e / 2 - 0.02, z + h + 0.003, coins)
    tube(A, [(s - 0.06, d, z + h), (s - 0.045, d, z + h + 0.035), (s + 0.045, d, z + h + 0.035), (s + 0.06, d, z + h)], 0.009, coins, 4, dur=0.1)
def bagages(A):
    """Trois bagages posés ensemble, 0,8 m : une grande valise debout, une autre couchée, un carton à chapeau dessus."""
    valise(A, -0.2, -0.06, 0, 0.44, 0.56, 0.18, 'c-cuir'); valise(A, 0.17, 0.07, 0, 0.4, 0.3, 0.2, 'c-nuit', 'c-cuir'); A.tour(0.17, 0.06, 0.345, [(0.14, 0), (0.14, 0.13)], 'c-petale', 14); A.tour(0.17, 0.06, 0.45, [(0.148, 0), (0.148, 0.045), (0, 0.05)], 'c-rubis', 14)
def chariot(A):
    """Le chariot du bagagiste, 1,05 × 0,55 m, 1,72 m de haut : cage de laiton cintrée, plateau de velours, quatre roues ; les bagages se posent à z + 0,2."""
    a, b, z = 0.5, 0.25, 0.2; A.bloc(-a - 0.02, a + 0.02, -b - 0.02, b + 0.02, z - 0.05, z - 0.004, 'dorure', 'fagdb'); A.plat(-a - 0.02, a + 0.02, -b - 0.02, b + 0.02, z, 'velours', True)
    for y in (-b, b): tube(A, [(-a, y, z - 0.02), *[(-a * math.cos(t), y * math.cos(t), 1.2 + 0.52 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 6)], *[(a * math.sin(t), y * math.sin(t), 1.2 + 0.52 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 6)[1:]], (a, y, z - 0.02)], 0.017, 'dorure', 5, dur=0.6)
    for x in (-a, a): tube(A, [(x, -b, 0.98), (x, b, 0.98)], 0.012, 'dorure', 4, dur=0.6)
    A.tour(0, 0, 1.71, [(0.02, 0), (0.035, 0.025), (0, 0.06)], 'dorure', 8)
    for x in (-a + 0.06, a - 0.06):
        for y in (-b + 0.04, b - 0.04): anneaux(A, (x, y - 0.014, 0.065), (0, 1, 0), [(0.065, 0.0), (0.065, 0.028), (0, 0.03)], 'c-noir', 8, dur=0); A.bloc(x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0.1, z - 0.05, 'dorure', 'fg')
def reception(A):
    """Ce qui vit sur le comptoir : la sonnette de laiton, le registre ouvert et sa plume, deux clés à gland rendues."""
    A.tour(-0.26, 0.1, 0, [(0.05, 0), (0.046, 0.012)], 'c-noir', 10); A.tour(-0.26, 0.1, 0.055, [(0.008, 0), (0.01, 0.008), (0, 0.014)], 'dorure', 5); A.tour(-0.26, 0.1, 0.012, [(0.045, 0), (0.041, 0.02), (0.026, 0.038), (0, 0.046)], 'dorure', 10)
    for g in (-1, 1): A.face([(0.02, 0.12, 0.02), (0.02 + 0.17 * g, 0.12, 0.012), (0.02 + 0.17 * g, -0.12, 0.03), (0.02, -0.12, 0.038)], 'c-blanc', (0, 0.1, 1)); A.pan(*sorted((0.02, 0.02 + 0.175 * g)), 0, 0.014, 0.121, 'c-rubis'); [A.face([(0.02 + g * 0.03, y, 0.0225 + (0.12 - y) * 0.075 - 0.001), (0.02 + g * w, y, 0.0225 + (0.12 - y) * 0.075 - 0.0035), (0.02 + g * w, y - 0.006, 0.0232 + (0.12 - y) * 0.075 - 0.0035), (0.02 + g * 0.03, y - 0.006, 0.0232 + (0.12 - y) * 0.075 - 0.001)], 'c-nuit', (0, 0.1, 1)) for y, w in ((0.08, 0.14), (0.045, 0.11), (0.01, 0.15), (-0.025, 0.09))]
    tube(A, [(0.16, 0.1, 0.035), (0.24, 0.02, 0.05)], 0.005, 'dorure', 4); [(anneaux(A, (x, y, 0.008), (0, 0.2, 1), [(0.018, 0), (0.018, 0.005), (0.009, 0.005)], 'dorure', 7), tube(A, [(x, y - 0.015, 0.008), (x - 0.02, y - 0.06, 0.008)], 0.004, 'dorure', 3), A.fuseau((x + 0.012, y + 0.012, 0.014), (x + 0.07, y + 0.035, 0.014), 0.014, c, 4, 2)) for x, y, c in ((0.32, 0.06, 'c-rubis'), (0.41, 0.0, 'c-nuit'))]
def palmier(A):
    """Le palmier du palace dans son cache-pot blanc et or, 1,9 m : neuf palmes arquées, folioles de part et d'autre."""
    R = random.Random(5); CA.pot(A, 0, 0, 0, 0.2, 0.36, 'c-blanc'); A.tour(0, 0, 0.33, [(0.196, 0), (0.212, 0.015), (0.2, 0.035)], 'dorure', 12); [tube(A, [(0.03 * math.cos(a), 0.03 * math.sin(a), 0.3), (0.05 * math.cos(a), 0.05 * math.sin(a), h)], 0.02, 'c-chocolat', 4, dur=0) for a, h in ((0.5, 0.95), (3.0, 0.7))]
    for i in range(9):
        t = 2.4 * i; c, q = math.cos(t), math.sin(t); h, r = (R.uniform(1.6, 1.85), R.uniform(0.3, 0.42)) if i < 5 else (R.uniform(1.15, 1.4), R.uniform(0.42, 0.52)); P0, P1, P2 = np.array((0.05 * c, 0.05 * q, 0.9 if i % 2 else 0.68)), np.array((0.18 * c, 0.18 * q, h + 0.12)), np.array((r * c, r * q, h - 0.25)); f = lambda u: P0 * (1 - u) ** 2 + 2 * u * (1 - u) * P1 + P2 * u * u
        for k in range(6):
            u = 0.3 + 0.115 * k; o, v = f(u), f(u + 0.1) - f(u); v /= np.linalg.norm(v); w = 0.2 * math.sin(math.pi * (0.25 + 0.68 * k / 5)); s = np.cross(v, (0, 0, 1)); s /= np.linalg.norm(s) + 1e-9
            for g in (-1, 1): e = o + s * g * w + v * 0.1 - np.array((0, 0, 0.07)); CA.deux(A, [o - v * 0.022, o + v * 0.03, e], 'c-feuille2' if (k + i) % 4 == 0 else 'c-feuille', (s * g * 0.2 + (0, 0.5, 1)))
def suspension(A):
    """La suspension du petit salon : un tambour de lin allumé, liseré de laiton ; posée à z = 2,1, son fil finit au plafond."""
    abat(A, 0, 0, 0, 0.21, 0.19, 0.2, 16); A.tour(0, 0, -0.002, [(0.211, 0), (0.213, 0.014)], 'dorure', 16); tube(A, [(0, 0, 0.2), (0, 0, HAUT - 2.1)], 0.005, 'c-noir', 3, dur=0); A.tour(0, 0, HAUT - 2.13, [(0.045, 0), (0.05, 0.03)], 'dorure', 8)


PIECES = {
    'lustre': lustre, 'gueridon': gueridon, 'grand-bouquet': grand_bouquet, 'bergere': bergere, 'canape-rouge': canape('velours', 1.6, 'dorure', ((-0.45, 'c-abat'), (0.42, 'c-rose')), 2), 'colonne': colonne, 'baie': baie, 'palmier': palmier, 'chariot': chariot, 'bagages': bagages, 'lampe-or': lampe('dorure', 0.06), 'pendules': pendules,
    'canape': canape('lin', 1.9, 'chene', ((-0.62, 'c-nuit'), (-0.3, 'c-abat'), (0.6, 'c-velours'))), 'club': CA.fauteuil, 'table-basse': table_basse, 'lampadaire': lampadaire, 'lampe-terre': lampe('c-terre', 0.09), 'plante': CA.plante_haute, 'casier': casier_, 'ascenseur': ascenseur('acajou', 'dorure'),
    'reception': reception, 'tableau-jardin': cadre('jardin', 0.62, 0.82, 'dorure'), 'tableau-formes': cadre('formes', 0.56, 0.74, 'chene'), 'tableau-mer': cadre('mer', 1.0, 0.74, 'acajou'), 'suspension': suspension}
MURALES = ('baie', 'ascenseur', 'casier', 'pendules', 'tableau-jardin', 'tableau-formes', 'tableau-mer')
PIECES.update({n + '-soleil': retourne(PIECES[n]) for n in MURALES})


TAPIS = SOL + 0.011      # ce qui est posé sur un tapis
# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'bergere': (0, 1), 'canape-rouge': (0, 1), 'canape': (0, 1), 'club': (0, 1)}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
MODELE = [
    ('lustre', 2.1, -1.3, 2.2), ('gueridon', 2.1, -1.3, TAPIS), ('grand-bouquet', 2.1, -1.3, TABLE + 0.011), ('bergere', 0.75, -0.95, SOL, 40), ('bergere', 3.3, -0.9, TAPIS, -30), ('canape-rouge', 0.95, -1.9, SOL, 0), ('colonne', 0.35, -2.6, SOL), ('colonne', 4.1, -0.5, SOL), ('baie', 2.1, FOND, SOL), ('palmier', 3.55, -2.4, SOL), ('chariot', 5.2, -0.6, SOL), ('bagages', 5.2, -0.6, SOL + 0.2),
    ('canape', 6.4, -1.42, SOL), ('club', 7.9, -0.75, SOL, -60), ('table-basse', 6.4, -0.5, SOL), ('lampadaire', 7.95, -1.6, SOL), ('plante', 4.75, -1.4, SOL), ('suspension', 6.4, -0.9, 2.1), ('lampe-or', 4.5, -2.2, COMPTOIR), ('lampe-terre', 6.3, -2.2, COMPTOIR), ('reception', 5.5, -2.15, COMPTOIR),
    ('casier', 5.0, FOND, 1.45), ('pendules', 3.7, FOND, 2.12), ('ascenseur', 7.6, FOND, SOL), ('tableau-jardin', 6.1, FOND, 1.4), ('tableau-formes', 0.75, FOND, 1.4), ('tableau-mer', 3.6, FOND, 1.1)]
MODELE += [(n + '-soleil', s, d, z, 180) for n, s, d, z, *_ in MODELE if n in MURALES]


# ---------------------------------------------------------------- l'adresse
def salle(A, style='palace', comptoirs=(), tapis=(), depart=0.0, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes, dans l'un des deux `STYLES`. `comptoirs` [(s0, s1)] : la réception, face à la rue, dessus à `COMPTOIR`, sa façade à 2 m de la vitre ;
    `tapis` [(s0, s1, d0, d1)]. Le mur peint fait le tour de la pièce, à l'échelle, lu depuis `depart` dans la part du style, en aller et retour."""
    S = STYLES[style]; s0, s1 = 0.06, A.L - 0.06; m0, m1 = S['mur']; y = (haut - SOL) / HAUTEUR; bois = S['sol'] == 'chene'
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    if any(p for p, _ in A.de): raise SystemExit('%s : la salle se dessine avant tout le reste du dedans (son dallage se cale sur la première matière)' % A.cle)
    with A.dedans():
        e = 0.18 if bois else DALLE / 128; R = random.Random(17)
        for r in range(math.ceil((prof - 0.07) / e)):
            A.part = 'sol%d' % (r % 5) if bois else 'sol'; y1 = -0.07 - e * r; y0 = max(-prof, y1 - e); s, k, o = s0, 0, R.uniform(0.4, 2.0)
            while s < s1 - 1e-6: f = min(s1, s + (6 * e if not bois else o if k == 0 else 1.9)); x = 0.83 * k + 0.37 * r if bois else (r % 2) * e - CALE; A.face([(s, y1, SOL), (f, y1, SOL), (f, y0, SOL), (s, y0, SOL)], S['sol'], (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f; k += 1
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-blanc', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True)
        for h, d, e in ((haut - 0.1, 0.05, 0.05), (haut - 0.05, 0.12, 0.05)): A.moulure(s0, s1, [(-prof + d - 0.05, h), (-prof + d, h + e)], 'c-blanc' if bois else 'marbre', fin=2.0)
        def pose(run, l, place, n):
            """Le mur peint sur `l` m, à partir du point `run` du tour de la pièce."""
            x, w = 0.0, m1 - m0
            while x < l - 1e-6:
                k, v = divmod(run + x, w); k, v = (k + 1, 0.0) if w - v < 1e-6 else (k, v); q = min(w - v, l - x); a, b = (v, v + q) if k % 2 == 0 else (w - v, w - v - q); P, Q = place(x), place(x + q); A.face([(*P, SOL), (*Q, SOL), (*Q, haut), (*P, haut)], ('fond', ((m0 + a) / MUR, 0, (m0 + b) / MUR, y)), n); x += q
        r = depart + 4 * (m1 - m0); c = prof - 0.07; pose(r, s1 - s0, lambda x: (s0 + x, -prof), (0, 1, 0)); pose(r - c, c, lambda x: (s0, -0.07 - x), (1, 0, 0)); pose(r + s1 - s0, c, lambda x: (s1, -prof + x), (-1, 0, 0))
        for t in tapis: tapis_(A, *t, bois)
        for a, b in comptoirs: comptoir(A, a, b, S, bois)
def tapis_(A, a, b, d0, d1, kilim):
    """Le tapis, à 8 mm du sol : au palace, velours rouge bordé d'un galon d'or et d'une bande crème ; au salon de charme, un kilim à rangs décalés, franges aux deux bouts."""
    A.part = 'tapis'; z = SOL + 0.008; A.pan(a, b, SOL, z, d1, 'c-vin' if kilim else 'velours')
    if kilim:
        n = max(4, round((d1 - d0) / 0.12)); e = (d1 - d0) / n
        for k in range(n): x = (0.0, 0.0625, 0.125, 0.0625)[k % 4]; m = 'lin' if k in (1, n - 2) else 'tapis'; A.face([(a, d0 + e * k, z), (b, d0 + e * k, z), (b, d0 + e * (k + 1), z), (a, d0 + e * (k + 1), z)], m, (0, 0, 1), 0.7, u=[x, x + b - a, x + b - a, x])
        for g, x in ((-1, a), (1, b)): [A.plat(*sorted((x, x + 0.07 * g)), d0 + e * (k + 0.2), d0 + e * (k + 0.75), z - 0.003, 'c-abat') for k in range(n)]
    else:
        A.plat(a, b, d0, d1, z, 'velours', True, 0.6)
        for i, (q, w, m) in enumerate(((0.07, 0.1, 'c-abat'), (0.2, 0.025, 'lin'))): z_ = z + 0.002; [A.plat(*P, z_, m, True, 0.8) for P in ((a + q, b - q, d0 + q, d0 + q + w), (a + q, b - q, d1 - q - w, d1 - q), (a + q, a + q + w, d0 + q + w, d1 - q - w), (b - q - w, b - q, d0 + q + w, d1 - q - w))]
def comptoir(A, a, b, S, bois):
    """La réception : au palace, caissons d'acajou filetés d'or sous un marbre ; au charme, tasseaux de chêne, plinthe noire, un filet de lumière sous le dessus."""
    A.part = 'comptoir'; d, f, z = -2.0, -2.45, COMPTOIR; m = S['bar']; A.pan(a, b, SOL, SOL + 0.1, d - 0.03, 'c-noir'); [A.joue(x, f, d, SOL, z, m, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z, f, m, 1.5, dos=True)
    if bois:
        n = round((b - a) / 0.1); w = (b - a) / n; A.pan(a, b, SOL + 0.1, z - 0.06, d - 0.02, 'c-chocolat', 0.8)
        for k in range(n): x = a + w * k; A.pan(x + 0.014, x + w - 0.014, SOL + 0.1, z - 0.09, d, m); A.joue(x + 0.014, d - 0.02, d, SOL + 0.1, z - 0.09, m, -1)
        A.pan(a, b, z - 0.075, z - 0.05, d - 0.015, 'lumiere', k=2.3)
    else:
        n = max(1, round((b - a) / 0.75)); w = (b - a) / n; A.pan(a, b, z - 0.12, z - 0.04, d, m, 1.0); A.pan(a, b, z - 0.09, z - 0.075, d + 0.003, 'dorure')
        for k in range(n):
            x0, x1, y0, y1 = a + w * k, a + w * (k + 1), SOL + 0.1, z - 0.12; E.panneau(A, x0, x1, y0, y1, d, m, 0.018, 0.075); p, q, i, j, e = x0 + 0.135, x1 - 0.135, y0 + 0.135, y1 - 0.135, 0.012; [A.pan(*P, d - 0.015, 'dorure') for P in ((p, q, i, i + e), (p, q, j - e, j), (p, p + e, i + e, j - e), (q - e, q, i + e, j - e))]
    A.bloc(a - 0.04, b + 0.04, f - 0.02, d + 0.05, z - 0.045, z, 'marbre', 'fgdhab', 1.0)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(style='palace', comptoirs=((4.4, 6.6),), tapis=((0.9, 3.4, -2.2, -0.4),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 3.5), (4.9, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'acajou', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'acajou', 'fab')
        for a, b in ((0.0, 0.2), (3.5, 3.7), (4.7, 4.9), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'acajou', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'acajou', 'fbh')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le petit hôtel de charme : le comptoir de chêne et son casier à clés, un canapé moutarde sur un kilim, la porte de l'ascenseur dans l'axe de l'entrée
    'etroite': dict(largeur=4.8, porte=(3.4, 4.6), salle=dict(style='charme', comptoirs=((2.15, 3.3),), tapis=((0.1, 2.05, -2.2, -0.35),), depart=0.0), pieces=[
        ('canape', 1.1, -1.75, TAPIS), ('table-basse', 1.15, -0.85, TAPIS, 10), ('club', 2.2, -0.85, TAPIS, -75), ('lampadaire', 0.4, -2.55, SOL), ('plante', 0.42, -0.6, TAPIS), ('suspension', 1.15, -0.85, 2.1),
        ('casier', 2.7, FOND, 1.5), ('lampe-terre', 2.36, -2.25, COMPTOIR), ('reception', 2.85, -2.15, COMPTOIR), ('ascenseur', 4.0, FOND, SOL), ('tableau-jardin', 0.062, -1.1, 1.35, 90), ('tableau-mer', 4.738, -1.75, 1.3, -90)]),
    # le palace : le bouquet sous le lustre dans l'axe de la porte, le grand escalier derrière lui, la réception d'un côté, les salons de l'autre
    'large': dict(largeur=10.8, porte=(4.6, 6.2), salle=dict(style='palace', comptoirs=((7.5, 9.9),), tapis=((3.9, 6.9, -2.3, -0.35),), depart=2.9),
        lampes=[(s, -0.45, 2.6, 0.9) for s in (0.9, 2.6, 4.3, 6.4, 8.1, 9.8)] + [(s, -1.5, 2.5, 1.2) for s in (1.6, 5.4, 8.6)] + [(s, -2.35, 2.7, 0.9) for s in (0.8, 2.6, 4.4, 6.4, 8.2, 9.9)], pieces=[
        ('lustre', 5.4, -1.3, 2.2), ('baie', 5.4, FOND, SOL), ('gueridon', 5.4, -1.3, TAPIS), ('grand-bouquet', 5.4, -1.3, TABLE + 0.011), ('colonne', 3.95, -2.55, SOL), ('colonne', 6.85, -2.55, SOL), ('canape-rouge', 1.6, -1.9, SOL), ('bergere', 3.0, -1.0, SOL, -50),
        ('reception', 8.6, -2.15, COMPTOIR), ('lampe-or', 7.95, -2.2, COMPTOIR), ('casier', 9.05, FOND, 1.45), ('chariot', 9.5, -0.85, SOL, 12), ('bagages', 9.5, -0.85, SOL + 0.2, 12)]),
}
