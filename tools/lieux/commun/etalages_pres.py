"""T737 : ce que les devantures en haute définition ont en commun, et les marchandises en volume du premier rang (`devanture_pres.py`).
Repère de la façade : `s` vers la droite, `d` vers la rue, `z` vers le haut, en mètres. Chaque fonction pose ses faces dans l'atelier `A`."""
import math

from PIL import Image, ImageDraw
import numpy as np

import enseignes_rue as ER
from devanture_pres import Atelier, Peinture, lin

SOL = 0.1                                                                           # le trottoir du quartier est à 10 cm


# ---------------------------------------------------------------- papiers et peintures
def feuille(l, h, fond, traits, sur=4):
    """Un papier imprimé (affiche, horaires, étiquette) : `traits(d, l, h)` dessine en unités de 0 à l, 0 à h."""
    im = Image.new('RGB', (l * sur, h * sur), fond); d = ImageDraw.Draw(im); traits(d, l * sur, h * sur); return Atelier.image(im.resize((l, h), Image.LANCZOS))
def mot(d, x, y, h, texte, c, e=0.14, esp=0.26, genre='baton'):
    """`texte` centré en `x`, pied en `y`."""
    P = [(m, ER.large(m, esp, e) * h) for m in texte.split()]; b = 0.45 * h + esp * h; x -= (sum(l for _, l in P) + b * (len(P) - 1)) / 2
    for m, l in P: ER.ecrire(d, x, y, h, m, c, e, esp, genre); x += l + b
def teinte(R, c, f=0.09): q = 1 + R.uniform(-f, f); return tuple(min(255, x * q) for x in c)
def fond_etageres(p, x0, x1, etages, c, poser, ep=0.035, creux=(70, 58, 48)):
    """Des étagères peintes : `poser(x0, x1, y, h, i)` garnit chaque rayon."""
    p.boite(x0, x1, etages[0] - 0.05, etages[-1], 0.0, creux, 0.8)
    for i, (y, y1) in enumerate(zip(etages, etages[1:])): p.boite(x0, x1, y - ep, y, 0.3, c); poser(x0, x1, y, y1 - y - ep, i)
    for x in (x0, x1 - ep): p.boite(x, x + ep, etages[0] - 0.05, etages[-1], 0.3, c)


def horaires(A, fond=(246, 243, 234), encre=(52, 46, 44)):
    def f(d, l, h):
        d.rectangle([l * 0.05, h * 0.03, l * 0.95, h * 0.97], outline=encre, width=max(2, l // 60)); mot(d, l / 2, h * 0.19, h * 0.085, 'HORAIRES', encre, 0.17)
        for i, (j, o) in enumerate((('LUN', '10-19'), ('MAR', '10-19'), ('MER', '10-19'), ('JEU', '10-20'), ('VEN', '10-19'), ('SAM', '10-19'))): y = h * (0.33 + 0.105 * i); mot(d, l * 0.27, y, h * 0.052, j, encre, 0.16); mot(d, l * 0.68, y, h * 0.052, o.replace('-', '.'), encre, 0.16)
    A.tuile('horaires', feuille(64, 88, fond, f))
def voiles(A, ciel=(196, 214, 236), mur=(222, 208, 186), fenetre=(92, 104, 120)):
    """Ce que la glace renvoie de la rue (ciel, façade d'en face avec ses fenêtres, voitures), et les ombres posées. `fenetre` : sur un mur clair, une fenêtre sombre se lit comme une tache carrée (B1323)."""
    h, l = 160, 256; Y, X = np.mgrid[0:h, 0:l].astype(float); Y = 1 - Y / h; X = X / l; v = np.zeros((h, l, 4)); toit = 0.78 + 0.03 * np.sin(X * 9) + 0.05 * (X > 0.62)
    fen = ((X * 7 % 1) > 0.3) & ((X * 7 % 1) < 0.68) & ((Y * 5.2 % 1) > 0.25) & ((Y * 5.2 % 1) < 0.8); c = np.where((Y > toit)[..., None], lin(ciel) * 1.5, np.where(fen[..., None], lin(fenetre), lin(mur)))
    a = np.where(Y > toit, 0.42, np.where(fen, 0.135, 0.155)); a = np.where(Y < 0.26, 0.05 + 0.03 * np.sin(X * 23), a)
    for x0, w, f in ((0.1, 0.055, 0.2), (0.2, 0.02, 0.16), (0.66, 0.08, 0.16)): a = a + f * np.clip(1 - np.abs(X - x0 - 0.34 * Y) / w, 0, 1) ** 0.5
    from devanture_pres import flou
    v[..., :3] = c; v[..., 3] = a; v = np.stack([flou(v[..., k], 1.6) for k in range(4)], -1); A.voile_peint('glace', 0, 0, np.clip(v, 0, 1))
    y, x = np.mgrid[0:64, 0:64].astype(float); o = np.zeros((64, 64, 4)); o[..., 3] = 0.85 * (1 - y / 63) ** 2.2; A.voile_peint('ombre', 0, 164, o)
    r = np.zeros((64, 64, 4)); r[..., 3] = 0.7 * np.clip(1 - np.hypot((x - 31.5) / 31, (y - 31.5) / 31), 0, 1) ** 1.3; A.voile_peint('rond', 68, 164, r)


# ---------------------------------------------------------------- la devanture
def cadre(A, s0, s1, z0, z1, mat, n=1, l=0.07, d0=-0.07, d1=0.05, filet=None, traverse=None):
    """Un châssis mouluré autour d'une glace posée à d = 0 : montants, traverses, `n - 1` meneaux ; `filet` : une baguette d'une autre matière."""
    b = 0.014
    def montant(a): A.moulure(z0, z1, [(a, d0), (a, d1 - b), (a + b, d1), (a + l - b, d1), (a + l, d1 - b), (a + l, d0)], mat, 'z')
    def lisse(z, h): A.moulure(s0, s1, [(d0, z), (d1 - b, z), (d1, z + b), (d1, z + h - b), (d1 - b, z + h), (d0, z + h)], mat)
    L = [s0 + (s1 - s0 - l) * k / n for k in range(n + 1)]; [montant(a) for a in L]; lisse(z0, l); lisse(z1 - l, l)
    if traverse: lisse(traverse, l * 0.7)
    if filet:
        for a, c in zip(L, L[1:]):
            x0, x1, y0, y1 = a + l, c, z0 + l, z1 - l; e = 0.018
            for P in ((x0, x1, y0, y0 + e), (x0, x1, y1 - e, y1), (x0, x0 + e, y0, y1), (x1 - e, x1, y0, y1)): A.pan(*P, d1 - 0.012, filet)
    for a, c in zip(L, L[1:]): glace(A, a + l, c, z0 + l, z1 - l, 0.0, (a - s0) / 5.6)
def glace(A, s0, s1, z0, z1, d, u=0.0):
    x0 = u % 0.45; A.voile([(s0, d, z0), (s1, d, z0), (s1, d, z1), (s0, d, z1)], 'glace', (x0, max(0.0, (z0 - 0.1) / 3.1), min(1.0, x0 + (s1 - s0) / 5.6), min(1.0, z1 / 3.1)))
def panneau(A, s0, s1, z0, z1, d, mat, creux=0.02, b=0.05):
    """Un caisson de menuiserie : plate-bande en creux derrière un cadre."""
    x0, x1, y0, y1 = s0 + b, s1 - b, z0 + b, z1 - b
    for P in ((s0, s1, z0, y0), (s0, s1, y1, z1), (s0, x0, y0, y1), (x1, s1, y0, y1)): A.pan(*P, d, mat)
    A.pan(x0, x1, y0, y1, d - creux, mat); q = creux
    A.face([(x0, d, y0), (x1, d, y0), (x1 - q, d - q, y0 + q), (x0 + q, d - q, y0 + q)], mat, (0, 0.7, 1)); A.face([(x0, d, y1), (x1, d, y1), (x1 - q, d - q, y1 - q), (x0 + q, d - q, y1 - q)], mat, (0, 0.7, -1))
    A.face([(x0, d, y0), (x0, d, y1), (x0 + q, d - q, y1 - q), (x0 + q, d - q, y0 + q)], mat, (1, 0.7, 0)); A.face([(x1, d, y0), (x1, d, y1), (x1 - q, d - q, y1 - q), (x1 - q, d - q, y0 + q)], mat, (-1, 0.7, 0))
def soubassement(A, s0, s1, z1, mat, d=0.08, caissons=0, appui=None, use=None):
    """Le bas d'une glace : panneaux, plinthe usée, appui en saillie."""
    p = 0.09; A.moulure(s0, s1, [(d, SOL - 0.02), (d + 0.025, SOL - 0.02), (d + 0.025, SOL + p), (d, SOL + p + 0.02)], use or mat, fin=1.2)
    if caissons:
        w = (s1 - s0) / caissons; [panneau(A, s0 + w * k + 0.03, s0 + w * (k + 1) - 0.03, SOL + p + 0.03, z1 - 0.05, d, mat, b=0.035) for k in range(caissons)]; [A.pan(max(s0, s0 + w * k - 0.03), min(s1, s0 + w * k + 0.03), SOL + p, z1 - 0.03, d, mat) for k in range(caissons + 1)]; A.pan(s0, s1, SOL + p, SOL + p + 0.03, d, mat); A.pan(s0, s1, z1 - 0.05, z1 - 0.03, d, mat)
    else: A.pan(s0, s1, SOL + p, z1 - 0.03, d, mat, 1.2)
    A.moulure(s0 - 0.01, s1 + 0.01, [(d, z1 - 0.045), (d + 0.045, z1 - 0.035), (d + 0.05, z1 - 0.01), (d + 0.03, z1), (-0.05, z1)], appui or mat)
def pied(A, s0, s1, d=0.1, large=0.42):
    """L'ombre de contact au pied du mur, sur le trottoir."""
    A.voile([(s0, d, SOL + 0.012), (s1, d, SOL + 0.012), (s1, d + large, SOL + 0.012), (s0, d + large, SOL + 0.012)], 'ombre', (0.1, 1.0, 0.9, 0.0))
def porte(A, s0, s1, z1, mat, metal, d=-0.05, soub=0.32, poignee='barre', tapis=None, vantaux=1, horaires=True, imposte=2.25, prises=None):
    """Une porte vitrée dans son embrasure : dormant, imposte, vantaux à montants moulurés, poignée, seuil de pierre, papillon d'horaires. `prises` (T1397) : où est la barre de chaque vantail, prise sur sa glace."""
    e = 0.09; A.bloc(s0, s1, -0.14, 0.1, SOL - 0.02, SOL + 0.022, 'seuil', 'fh'); z0 = SOL + 0.03
    for a, g in ((s0, 1), (s1, -1)): A.joue(a, d - 0.09, 0.05, z0, z1, mat, g)
    A.plat(s0, s1, d - 0.09, 0.05, z1, mat, False); A.moulure(s0, s1, [(d - 0.03, imposte), (d + 0.035, imposte), (d + 0.045, imposte + 0.03), (d + 0.035, imposte + 0.07), (d - 0.03, imposte + 0.07)], mat)
    glace(A, s0, s1, imposte + 0.07, z1, d, 0.1); w = (s1 - s0) / vantaux; b = 0.012
    for k in range(vantaux):
        a, c = s0 + w * k, s0 + w * (k + 1)
        for x in (a, c - e): A.moulure(z0, imposte, [(x, d - 0.02), (x, d + 0.03 - b), (x + b, d + 0.03), (x + e - b, d + 0.03), (x + e, d + 0.03 - b), (x + e, d - 0.02)], mat, 'z')
        A.pan(a + e, c - e, imposte - e, imposte, d + 0.03, mat); A.plat(a + e, c - e, d - 0.02, d + 0.03, imposte - e, mat, False); panneau(A, a + e, c - e, z0, z0 + soub, d + 0.03, mat, 0.016, 0.05); A.plat(a + e, c - e, d - 0.02, d + 0.03, z0 + soub, mat); glace(A, a + e, c - e, z0 + soub, imposte - e, d, 0.2 * k)
        x = c - e / 2 if k == 0 and vantaux == 1 or k == 0 else a + e / 2
        if prises: x = prises[k]
        if poignee == 'barre':
            A.tour(x, d + 0.085, 0.85, [(0.016, 0), (0.016, 0.75)], metal, 6)
            for z in (0.92, 1.5): A.bloc(x - 0.012, x + 0.012, d + 0.03 * (not prises), d + 0.085, z, z + 0.024, metal, 'gdhb')
        else: A.bloc(x - 0.025, x + 0.025, d + 0.03, d + 0.038, 0.98, 1.22, metal, 'fgdh'); A.bloc(x - 0.07, x + 0.014, d + 0.07, d + 0.09, 1.12, 1.142, metal, 'fghbd'); A.bloc(x - 0.008, x + 0.012, d + 0.03, d + 0.08, 1.122, 1.14, metal, 'gdhb')
    if horaires: A.face([(s0 + e + 0.05, d + 0.008, 1.38), (s0 + e + 0.27, d + 0.008, 1.38), (s0 + e + 0.27, d + 0.008, 1.68), (s0 + e + 0.05, d + 0.008, 1.68)], ('horaires', (0, 0, 1, 1)), (0, 1, 0))
def affiche(A, nom, s0, z0, l, h, d=0.008): A.face([(s0, d, z0), (s0 + l, d, z0), (s0 + l, d, z0 + h), (s0, d, z0 + h)], (nom, (0, 0, 1, 1)), (0, 1, 0))
def piece(A, prof, haut, sol, mur, plafond, linteau, tuiles=1, lattes=0.0, dalles=(), bas=0.0):
    """La boutique derrière la glace : sol, murs de côté, plafond et ses dalles de lumière, mur du fond peint (`fond`, répété `tuiles` fois)."""
    L = A.L; s0, s1 = 0.06, L - 0.06; n = max(1, round((prof - 0.06) / lattes)) if lattes else 1
    for k in range(n): a, b = -prof + (prof - 0.06) * k / n, -prof + (prof - 0.06) * (k + 1) / n; A.part = 'sol%d' % k; A.plat(s0, s1, a, b, SOL, sol, True, 1.3)
    A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, plafond, False, 1.1); [A.joue(x, -prof, -0.07, SOL, haut, mur, g, 1.0) for x, g in ((s0, 1), (s1, -1))]; A.pan(s0, s1, linteau, haut, -0.08, plafond, 1.5, dos=True)
    w = (s1 - s0) / max(1, tuiles)
    for k in range(tuiles): A.face([(s0 + w * k, -prof, SOL), (s0 + w * (k + 1), -prof, SOL), (s0 + w * (k + 1), -prof, haut), (s0 + w * k, -prof, haut)], ('fond', (0, 0, 1, 1) if k % 2 == 0 else (1, 0, 0, 1)), (0, 1, 0))
    for s, d, l, p in dalles: A.plat(s - l / 2, s + l / 2, d - p / 2, d + p / 2, haut - 0.012, 'lumiere', False, k=2.6)


# ---------------------------------------------------------------- marchandises
def baguette(A, p, q, mat='croute', r=0.034):
    """Une baguette de `p` (cachée au fond du panier) à `q`, trois coups de lame clairs vers la rue."""
    A.fuseau(p, q, r, mat, 5, 4, 0.9, 0.34); p, q = np.array(p, float), np.array(q, float); w = q - p; l = np.linalg.norm(w); w /= l; c = np.cross(w, (0, 1, 0)); c /= np.linalg.norm(c); f = np.cross(c, w); f *= 1 if f[1] > 0 else -1
    for t in (0.48, 0.65, 0.81): o = p + w * l * t + f * r * (1.04 if t < 0.8 else 0.96); A.face([o - c * r * 0.42 - w * 0.03, o - c * r * 0.18 - w * 0.034, o + c * r * 0.42 + w * 0.03, o + c * r * 0.18 + w * 0.034], 'c-mie', f)
def miche(A, s, d, z, r, mat='croute', k=0.62):
    """Une miche ronde, trois coups de lame farinés sur la face vue de la rue."""
    A.tour(s, d, z, [(r * 0.82, 0), (r, r * 0.24), (r * 0.8, r * k * 0.8), (0, r * k * 1.05)], mat, 9); w = 0.07 * r
    for x in (-0.36, 0.0, 0.36): x *= r; h = lambda q: z + r * k * (1.12 - 0.62 * q); A.face([(s + x - 0.13 * r - w, d + 0.76 * r, h(0.76)), (s + x - 0.13 * r + w, d + 0.76 * r, h(0.76)), (s + x + 0.13 * r + w, d + 0.12 * r, h(0.34)), (s + x + 0.13 * r - w, d + 0.12 * r, h(0.34))], 'c-farine', (0, 0.55, 0.83))
def croissant(A, s, d, z, r=0.07, a=0.0, mat='dore'):
    """Cinq tronçons en arc qui se recouvrent comme la pâte roulée, renflés au milieu, les bouts en pointe."""
    T = [-0.35, 0.45, 1.2, 1.94, 2.69, 3.49]; R = np.array([0.1, 0.38, 0.56, 0.56, 0.38, 0.1]) * r; P = [np.array((s + r * math.cos(a + x), d + r * 0.8 * math.sin(a + x), z + 0.004)) for x in T]; up = np.array((0, 0, 1.0))
    def pt(i, x, g): w = P[min(5, i + 1)] - P[max(0, i - 1)]; b = np.cross(w / np.linalg.norm(w), up); n = b * math.cos(x) + up * math.sin(x); return P[i] + n * R[i] * g, n
    for i in range(5):
        g0, g1 = (0.86, 1.16) if i < 2 else (1.16, 1.16) if i == 2 else (1.16, 0.86)
        for j in range(3): C = [pt(i, math.pi * j / 3, g0), pt(i + 1, math.pi * j / 3, g1), pt(i + 1, math.pi * (j + 1) / 3, g1), pt(i, math.pi * (j + 1) / 3, g0)]; A.face([c[0] for c in C], mat, np.mean([c[1] for c in C], 0), normales=[c[1] for c in C], u=[0.0, 0.05, 0.05, 0.0])
def corbeille(A, s, d, z, r, h, mat='osier', n=10): A.tour(s, d, z, [(r * 0.78, 0), (r * 0.95, h * 0.9), (r * 1.06, h * 0.92), (r * 1.06, h), (r * 0.92, h), (r * 0.84, h * 0.6)], mat, n, rangs=True)
def chaussure(A, s, d, z, a=0.0, genre='mocassin', mat='c-noir', semelle='c-semelle', dedans='c-peau', t=1.0):
    """Une chaussure de 27 cm, la pointe vers `a` (0 : vers la droite) : sections successives du talon à la pointe."""
    H = {'mocassin': (0.075, 0.08, 0.075, 0.06, 0.045, 0.02), 'basket': (0.1, 0.105, 0.1, 0.08, 0.055, 0.03), 'escarpin': (0.062, 0.05, 0.034, 0.03, 0.036, 0.016), 'bottine': (0.15, 0.155, 0.12, 0.08, 0.055, 0.03)}[genre]; T = (0.0, 0.05, 0.11, 0.165, 0.225, 0.272); W = (0.03, 0.036, 0.034, 0.041, 0.042, 0.018) if genre != 'escarpin' else (0.024, 0.029, 0.025, 0.036, 0.036, 0.008)
    haut = [0.072, 0.066, 0.034, 0.005, 0.0, 0.006] if genre == 'escarpin' else [0.0] * 6; ep = 0.026 if genre == 'basket' else 0.012; c, q = math.cos(a), math.sin(a); P = lambda x, y, h: (s + (x * c - y * q) * t, d + (x * q + y * c) * t, z + h * t); S = []
    for x, w, h, b in zip(T, W, H, haut): S.append([P(x, -w, b), P(x, -w * 1.02, b + ep), P(x, -w * 0.62, b + ep + h), P(x, w * 0.62, b + ep + h), P(x, w * 1.02, b + ep), P(x, w, b)])
    V = lambda x, y, h: (x * c - y * q, x * q + y * c, h); bas = [V(0, -1, 0), V(0, -1, 0.5), V(0, -0.35, 1), V(0, 0.35, 1), V(0, 1, 0.5), V(0, 1, 0)]
    for i in range(5):
        for j in range(5): m = semelle if j in (0, 4) else dedans if j == 2 and i < (3 if genre == 'escarpin' else 2) else mat; n = np.add(bas[j], bas[j + 1]) / 2; A.face([S[i][j], S[i + 1][j], S[i + 1][j + 1], S[i][j + 1]], m, n)
    A.face([S[0][1], S[0][2], S[0][3], S[0][4]], mat, V(-1, 0, 0.1)); A.face([S[0][0], S[0][1], S[0][4], S[0][5]], semelle, V(-1, 0, 0)); A.face([S[5][1], S[5][2], S[5][3], S[5][4]], mat, V(1, 0, 0.5)); A.face([S[5][0], S[5][1], S[5][4], S[5][5]], semelle, V(1, 0, 0))
    if genre == 'escarpin':
        k = [P(0.0, -0.016, 0.072), P(0.034, -0.012, 0.07), P(0.034, 0.012, 0.07), P(0.0, 0.016, 0.072)]; b = [P(0.004, -0.006, 0), P(0.016, -0.006, 0), P(0.016, 0.006, 0), P(0.004, 0.006, 0)]
        for i, n in enumerate((V(0, -1, 0), V(1, 0, 0), V(0, 1, 0), V(-1, 0, 0))): j = (i + 1) % 4; A.face([b[i], b[j], k[j], k[i]], mat, n)
def paire(A, s, d, z, a=0.0, **o): c, q = math.cos(a), math.sin(a); chaussure(A, s + 0.062 * q, d - 0.062 * c, z, a, **o); chaussure(A, s - 0.062 * q + 0.03 * c, d + 0.062 * c + 0.03 * q, z, a + 0.06, **o)
def sac(A, s, d, z, l, h, mat, anse=None, p=0.12):
    """Un sac à main ou un sac en papier : trapèze et deux anses."""
    q = l * 0.08; B = [(s - l / 2, d + p / 2), (s + l / 2, d + p / 2), (s + l / 2, d - p / 2), (s - l / 2, d - p / 2)]; T = [(s - l / 2 + q, d + p / 3), (s + l / 2 - q, d + p / 3), (s + l / 2 - q, d - p / 3), (s - l / 2 + q, d - p / 3)]
    for i, n in enumerate(((0, 1, 0.1), (1, 0, 0.1), (0, -1, 0.1), (-1, 0, 0.1))): j = (i + 1) % 4; A.face([(*B[i], z), (*B[j], z), (*T[j], z + h), (*T[i], z + h)], mat, n)
    A.face([(*x, z + h) for x in T], mat, (0, 0, 1)); r = l * 0.24
    for i in range(6): a, b = math.pi * i / 6, math.pi * (i + 1) / 6; f = lambda x, e: (s + (r + e) * math.cos(x), d + p / 3 + 0.004, z + h - 0.01 + (r + e) * 1.15 * math.sin(x)); A.face([f(a, 0), f(b, 0), f(b, 0.012), f(a, 0.012)], anse or mat, (0, 1, 0))
def bol(A, s, d, z, r, mat, dedans=None, n=9): A.tour(s, d, z, [(r * 0.45, 0), (r * 0.85, r * 0.4), (r, r * 0.8)], mat, n); A.tour(s, d, z, [(r, r * 0.8), (r * 0.7, r * 0.3), (0, r * 0.2)], dedans or mat, n)
def tasse(A, s, d, z, r, h, mat, dedans='c-blanc', g=1): A.tour(s, d, z, [(r * 0.9, 0), (r, h)], mat, 8); A.tour(s, d, z + h * 0.8, [(r, h * 0.2), (0, 0)], dedans, 8); x = s + g * r; A.pan(min(x, x + g * r * 0.6), max(x, x + g * r * 0.6), z + h * 0.62, z + h * 0.8, d, mat); A.pan(min(x + g * r * 0.42, x + g * r * 0.62), max(x + g * r * 0.42, x + g * r * 0.62), z + h * 0.25, z + h * 0.7, d, mat)
def lampe(A, s, d, z, h, pied_, abat, n=10): A.tour(s, d, z, [(h * 0.2, 0), (h * 0.2, h * 0.03), (h * 0.03, h * 0.07), (h * 0.12, h * 0.25), (h * 0.1, h * 0.4), (h * 0.025, h * 0.5), (h * 0.025, h * 0.6)], pied_, n); A.tour(s, d, z + h * 0.55, [(h * 0.32, 0), (h * 0.2, h * 0.42)], abat, n, k=1.9); A.tour(s, d, z + h * 0.55, [(h * 0.2, h * 0.42), (0, h * 0.42)], abat, n)
def suspension(A, s, d, z, haut, r, mat, fil='c-noir', globe=True):
    A.pan(s - 0.008, s + 0.008, z + r * 0.8, haut, d, fil)
    if globe: A.tour(s, d, z, [(r * math.sin(x), -r * math.cos(x)) for x in np.linspace(0, math.pi, 5)], mat, 8, k=2.6)
    else: A.tour(s, d, z, [(r, 0), (r * 0.8, r * 0.5), (r * 0.2, r * 0.8), (0, r * 0.82)], mat, 10); A.tour(s, d, z, [(r * 0.9, 0.004), (0, 0.006)][::-1], 'lumiere', 10, k=2.6)
def vase(A, s, d, z, h, mat, r=0.4, n=9): A.tour(s, d, z, [(h * r * 0.55, 0), (h * r, h * 0.32), (h * r * 0.8, h * 0.62), (h * r * 0.32, h * 0.86), (h * r * 0.46, h)], mat, n)
def coussin(A, s, d, z, l, mat, p=0.14):
    """Un coussin debout, penché vers le fond : quatre coins pincés, le milieu gonflé."""
    G = [0, 0.5, 1]; pt = lambda i, j: (s - l / 2 + l * G[i], d - 0.18 * l * G[j] + (p / 2 if i == j == 1 else p * 0.22 if 1 in (i, j) else 0), z + l * G[j] * 0.96)
    for i in range(2):
        for j in range(2): A.face([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], mat, (0.5 * (2 * i - 1), 1, 0.2 + 0.5 * (2 * j - 1)))
def moulin(A, s, d, z, r, mat, coeur, n=8, tige=None):
    """Un moulin de papier : des pales pliées, une claire et une sombre."""
    for k in range(n): a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; p = lambda x, q, e: (s + q * math.cos(x), d + e, z + q * math.sin(x)); A.face([p(a, 0.0, 0.015), p(a, r, 0.0), p((a + b) / 2, r * 0.86, 0.045)], mat, (0.5 * math.cos(a), 1, 0.4)); A.face([p(a, 0.0, 0.015), p((a + b) / 2, r * 0.86, 0.045), p(b, r * 0.7, 0.0)], mat, (-0.6 * math.cos(a), 1, -0.7))
    A.face([(s + r * 0.14 * math.cos(x), d + 0.05, z + r * 0.14 * math.sin(x)) for x in (0.8, 2.4, 3.9, 5.5)], coeur, (0, 1, 0)); tige and A.pan(s - 0.005, s + 0.005, tige, z, d - 0.004, 'c-blanc')
