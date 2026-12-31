"""T840 (docs/lieux/devantures-hd.md, « Les chaussures ») : le dedans des magasins de chaussures (bottier, chausseur, baskets), téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. La chaussure est le sujet : une vraie coque ouverte (`forme`), doublure, semelle, talon, languette, nœud ou bride,
habillée de sa peau dépliée (`peau`) : une image par modèle porte coutures, empiècements, lacets et lumière. La même forme, photographiée par `cliche`, garnit les murs peints."""
import math, random

import numpy as np
from PIL import Image, ImageDraw

import etalages_pres as E
from devanture_pres import Atelier, Palette, Peinture, flou, lin
from etalages_pres import SOL, feuille, teinte
from metier_vetements import anneau, caisse, etoffe, membre, sac_papier, spots, suspension, table

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'chaussures', 8.4, 3.0, 2.95, 0.56, (1.08, 1.0, 0.9)     # la boutique modèle


# ---------------------------------------------------------------- la forme : colonnes du talon (0) à la pointe (8), étages de la semelle au col
# plan : contour de la semelle, demi-largeur ; bas, ep : dessous et épaisseur de la semelle ; mi : hauteur du flanc ; col : bord de l'ouverture, talon d'abord, puis l'arête du
# cou-de-pied à la pointe (x, y, z) ; k : dernière colonne de l'ouverture. En mètres, pointure 41 environ.
ROND = ((0, 0), (0.008, 0.021), (0.045, 0.032), (0.1, 0.03), (0.146, 0.035), (0.196, 0.042), (0.244, 0.037), (0.272, 0.021), (0.281, 0))
FIN = ((0, 0), (0.007, 0.019), (0.042, 0.029), (0.1, 0.026), (0.146, 0.033), (0.196, 0.04), (0.246, 0.031), (0.28, 0.015), (0.29, 0))
POINTU = ((0, 0), (0.006, 0.014), (0.036, 0.023), (0.09, 0.02), (0.138, 0.028), (0.178, 0.034), (0.216, 0.026), (0.246, 0.011), (0.258, 0))
FORMES = {
    'course': dict(plan=ROND, bas=(0.012, 0.006, 0, 0, 0, 0, 0.002, 0.01, 0.016), ep=(0.034, 0.037, 0.038, 0.034, 0.03, 0.027, 0.024, 0.02, 0.018), mi=(0.076, 0.077, 0.074, 0.07, 0.066, 0.06, 0.054, 0.048, 0.044), k=3, evase=1.05,
                   col=((0.006, 0, 0.118), (0.024, 0.018, 0.112), (0.058, 0.025, 0.092), (0.102, 0.025, 0.094), (0.132, 0, 0.104), (0.172, 0, 0.088), (0.216, 0, 0.07), (0.25, 0, 0.057), (0.27, 0, 0.046))),
    'ville': dict(plan=ROND, bas=(0.0,) * 7 + (0.003, 0.005), ep=(0.029, 0.029, 0.028, 0.026, 0.026, 0.026, 0.026, 0.024, 0.023), mi=(0.066, 0.066, 0.064, 0.062, 0.06, 0.056, 0.048, 0.041, 0.038), k=3, evase=1.0,
                  col=((0.01, 0, 0.098), (0.026, 0.018, 0.095), (0.058, 0.025, 0.08), (0.1, 0.026, 0.084), (0.13, 0, 0.096), (0.17, 0, 0.081), (0.212, 0, 0.064), (0.246, 0, 0.051), (0.267, 0, 0.041))),
    'montante': dict(plan=ROND, bas=(0.0,) * 7 + (0.003, 0.005), ep=(0.029, 0.029, 0.028, 0.027, 0.026, 0.026, 0.026, 0.024, 0.023), mi=(0.085, 0.085, 0.084, 0.08, 0.072, 0.06, 0.05, 0.042, 0.038), k=3, evase=1.0,
                     col=((0.014, 0, 0.158), (0.03, 0.022, 0.154), (0.062, 0.031, 0.144), (0.098, 0.026, 0.148), (0.12, 0, 0.158), (0.158, 0, 0.104), (0.208, 0, 0.068), (0.246, 0, 0.052), (0.267, 0, 0.041))),
    'derby': dict(plan=FIN, bas=(0.024, 0.024, 0.024, 0.015, 0.003, 0, 0.001, 0.006, 0.009), ep=(0.008,) * 9, mi=(0.062, 0.062, 0.058, 0.05, 0.046, 0.042, 0.036, 0.031, 0.029), k=3, evase=1.0, talon=(0.92, 0.0),
                  col=((0.012, 0, 0.092), (0.026, 0.016, 0.089), (0.056, 0.023, 0.074), (0.1, 0.023, 0.077), (0.13, 0, 0.088), (0.172, 0, 0.07), (0.216, 0, 0.053), (0.252, 0, 0.042), (0.276, 0, 0.034))),
    'mocassin': dict(plan=FIN, bas=(0.02, 0.02, 0.02, 0.012, 0.002, 0, 0.001, 0.005, 0.008), ep=(0.008,) * 9, mi=(0.056, 0.056, 0.052, 0.046, 0.044, 0.042, 0.037, 0.032, 0.029), k=3, evase=1.0, talon=(0.92, 0.0),
                     col=((0.012, 0, 0.082), (0.026, 0.016, 0.079), (0.056, 0.023, 0.065), (0.104, 0.025, 0.064), (0.146, 0, 0.083), (0.176, 0, 0.066), (0.216, 0, 0.051), (0.252, 0, 0.042), (0.275, 0, 0.034))),
    'bottine': dict(plan=FIN, bas=(0.028, 0.028, 0.028, 0.017, 0.003, 0, 0.001, 0.006, 0.009), ep=(0.01,) * 9, mi=(0.088, 0.088, 0.086, 0.076, 0.064, 0.05, 0.04, 0.034, 0.031), k=3, evase=1.0, talon=(0.92, 0.0),
                    col=((0.006, 0, 0.19), (0.022, 0.024, 0.187), (0.056, 0.034, 0.18), (0.094, 0.026, 0.183), (0.112, 0, 0.19), (0.154, 0, 0.104), (0.212, 0, 0.06), (0.25, 0, 0.045), (0.275, 0, 0.036))),
    'escarpin': dict(plan=POINTU, bas=(0.082, 0.081, 0.071, 0.04, 0.013, 0.001, 0.001, 0.003, 0.004), ep=(0.005,) * 9, mi=(0.112, 0.111, 0.098, 0.062, 0.034, 0.022, 0.019, 0.017, 0.015), k=4, evase=1.0, talon=(0.24, 0.018),
                     col=((0.0, 0, 0.142), (0.014, 0.012, 0.139), (0.042, 0.02, 0.112), (0.092, 0.021, 0.071), (0.142, 0.026, 0.044), (0.188, 0, 0.042), (0.214, 0, 0.034), (0.238, 0, 0.026), (0.252, 0, 0.019))),
    'babies': dict(plan=tuple((x * 0.88, y * 0.94) for x, y in ROND), bas=(0.032, 0.032, 0.03, 0.018, 0.004, 0, 0.001, 0.004, 0.006), ep=(0.006,) * 9, mi=(0.066, 0.066, 0.06, 0.046, 0.036, 0.032, 0.03, 0.027, 0.025), k=4, evase=1.0, talon=(0.86, 0.006),
                   col=((0.006, 0, 0.09), (0.018, 0.015, 0.087), (0.046, 0.023, 0.071), (0.09, 0.025, 0.056), (0.138, 0.028, 0.048), (0.188, 0, 0.05), (0.208, 0, 0.046), (0.226, 0, 0.041), (0.238, 0, 0.034)))}
SEM, FLANC, HAUTV = 0.16, 0.47, 0.78                                                # ordonnées de la peau : dessus de la semelle, milieu du flanc, bord du col ; au-dessus, la doublure et les petites couleurs
PASTILLES = {'languette': (0.52, 0.66), 'lacet': (0.69, 0.76), 'talon': (0.79, 0.87), 'metal': (0.9, 0.98)}


def deplie(g):
    """Les abscisses (0 à 1) des neuf colonnes sur la peau dépliée : la longueur le long du contour."""
    P = np.array(FORMES[g]['plan']); u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); return u / u[-1]
def forme(g, fin=True, noeud=None, bride=None, mur=0):
    """Les facettes d'une chaussure, la pointe vers la droite : [(points, coordonnées sur sa peau, dehors)]. `fin=False` : celle des rayons du fond, deux fois plus légère.
    `noeud` : languette et boucles de lacet ; `bride` : la patte par-dessus l'ouverture, à cette abscisse.
    `mur` (1, -1) : le flanc tourné vers un mur ; ce que personne n'y voit n'est pas bâti : son bas, la doublure d'en face, le dos de la languette."""
    f = FORMES[g]; k = f['k']; U = deplie(g); C = list(range(9)) if fin else [0, 1, 3, 4, 6, 8] if k == 3 else [0, 2, 4, 5, 7, 8]; F = []; P = f['plan']; S = f['col']
    def pt(i, e, s):
        x, y = P[i]; b = f['bas'][i]
        if e == 0: q = f['evase']; return (0.14 + (x - 0.14) * (1 + (q - 1) * 0.5), s * y * q, b), (U[i], 0.0)
        if e == 1: return (x, s * y, b + f['ep'][i]), (U[i], SEM)
        if e == 2: return (x + (S[i][0] - x) * 0.3, s * (y * 1.0 if i > k else y * 0.72 + S[i][1] * 0.28), f['mi'][i]), (U[i], FLANC)
        return (S[i][0], s * S[i][1], S[i][2]), (U[i], HAUTV)
    def quad(l, dehors): F.append(([a for a, _ in l], [b for _, b in l], dehors))
    for s in (-1, 1):
        for i, j in zip(C, C[1:]):
            for a, b in zip((0, 1, 2) if fin else (0, 2), (1, 2, 3) if fin else (2, 3)): (s != mur or a) and quad([pt(i, a, s), pt(j, a, s), pt(j, b, s), pt(i, b, s)], (0, s, 0.3))
            if i <= k and s != -mur:                                                      # la doublure : du col au fond de la chaussure
                fond = lambda q: (min(max(S[q][0], 0.016), 0.2), 0.0, f['bas'][q] + f['ep'][q] + 0.006); v = lambda q: 0.02 + 0.46 * min(1, q / (k + 1))
                quad([(pt(i, 3, s)[0], (v(i), 0.81)), (pt(j, 3, s)[0], (v(j), 0.81)), (fond(j), (v(j), 0.98)), (fond(i), (v(i), 0.98))], (0, -s, 0.6))
    def pastille(nom, Q, n): a, b = PASTILLES[nom]; F.append((Q, [(a, 0.83), (b, 0.83), (b, 0.97), (a, 0.97)][:len(Q)], n))
    if 'talon' in f:                                                                # le bloc sous la cambrure, ou l'aiguille
        q, x0 = f['talon']; bas = lambda i, s: (x0 + (P[i][0] - x0) * q if x0 else P[i][0] * 0.98 + 0.002, s * P[i][1] * q, 0.0)
        for s in (-1, 1):
            for i, j in ((0, 1), (1, 2)) if fin else ((0, 2),): pastille('talon', [bas(i, s), bas(j, s), pt(j, 0, s)[0], pt(i, 0, s)[0]], (-0.4 if i == 0 else 0, s, 0)) if s != mur else None
        pastille('talon', [bas(2, -1), bas(2, 1), pt(2, 0, 1)[0], pt(2, 0, -1)[0]], (1, 0, 0))
    if noeud:                                                                       # la languette dépasse du col, le nœud retombe de chaque côté
        x, _, z = S[k + 1]; h = 0.007 if 'talon' in f else 0.022 if fin else 0.018; r = 0.01 if 'talon' in f else 0.018; Q = [(x + 0.002, -0.021, z - 0.012), (x + 0.002, 0.021, z - 0.012), (x - r, 0.019, z + h), (x - r, -0.019, z + h)]; pastille('languette', Q, (1, 0, 0.5)); mur or pastille('languette', [(a - 0.004, b, c) for a, b, c in Q], (-1, 0, -0.3))
        if fin:
            for s in (-1, 1): pastille('lacet', [(x + 0.012, 0, z + 0.002), (x + 0.03, s * 0.02, z - 0.001), (x + 0.02, s * 0.034, z - 0.01), (x + 0.004, s * 0.018, z + 0.004)], (0.2, 0.3 * s, 1)); pastille('lacet', [(x + 0.014, 0, z), (x + 0.02, 0.004 * s, z - 0.001), (x + 0.045, s * 0.03, z - 0.022), (x + 0.04, s * 0.031, z - 0.022)], (0.2, 0.4 * s, 1))
    if bride:
        x, w, h = bride; A = [(-0.03, h - 0.036), (-0.024, h - 0.008), (0, h), (0.024, h - 0.008), (0.03, h - 0.036)]
        for (y0, z0), (y1, z1) in zip(A, A[1:]): pastille('languette', [(x - w, y0, z0), (x + w, y0, z0), (x + w, y1, z1), (x - w, y1, z1)], (0, y0 + y1, 0.03))
        for s in (-1, 1) if fin else (): pastille('metal', [(x - 0.008, s * 0.0295, h - 0.028), (x + 0.008, s * 0.0295, h - 0.028), (x + 0.008, s * 0.0262, h - 0.012), (x - 0.008, s * 0.0262, h - 0.012)], (0, s, 0.3))
    return [(Q, [(min(max(u, 0.5 / PEAU[0]), 1 - 0.5 / PEAU[0]), min(max(v, 0.5 / PEAU[1]), 1 - 0.5 / PEAU[1])) for u, v in T], n) for Q, T, n in F]      # un demi-texel en retrait : la peau voisine ne déborde pas


# ---------------------------------------------------------------- la peau : une image dépliée par modèle
PEAU = (96, 40)                                                                     # texels
NOIR = (54, 50, 54)
MODELES = {                                                                         # forme, dessin, puis les couleurs : tige, empiècement, second, semelle, lacet, doublure
    'richelieu': ('derby', 'richelieu', dict(tige=(176, 98, 46), piece=(150, 76, 34), semelle=(84, 52, 34), lacet=(96, 54, 30), doublure=(222, 186, 140), talon=(70, 42, 28))),
    'derby': ('derby', 'derby', dict(tige=NOIR, piece=(46, 43, 48), semelle=(62, 44, 36), lacet=(30, 28, 32), doublure=(206, 164, 116), talon=(44, 34, 30))),
    'mocassin': ('mocassin', 'mocassin', dict(tige=(134, 34, 44), piece=(110, 24, 36), semelle=(80, 48, 32), lacet=(110, 24, 36), doublure=(218, 180, 134), talon=(60, 36, 26))),
    'boucle': ('derby', 'boucle', dict(tige=(104, 62, 40), piece=(84, 48, 32), semelle=(58, 38, 28), lacet=(84, 48, 32), doublure=(214, 176, 128), talon=(52, 34, 26))),
    'bottine': ('bottine', 'bottine', dict(tige=(186, 118, 60), piece=(160, 96, 46), semelle=(104, 66, 40), lacet=(226, 200, 160), doublure=(226, 196, 152), talon=(78, 48, 32))),
    'chelsea': ('bottine', 'chelsea', dict(tige=(158, 132, 108), piece=(74, 62, 56), semelle=(84, 62, 48), lacet=(74, 62, 56), doublure=(228, 208, 178), talon=(66, 48, 38))),
    'escarpin': ('escarpin', 'uni', dict(tige=(196, 30, 42), piece=(160, 20, 32), semelle=(58, 38, 34), lacet=(196, 30, 42), doublure=(230, 196, 158), talon=(168, 24, 36))),
    'babies': ('babies', 'uni', dict(tige=(28, 104, 84), piece=(20, 84, 68), semelle=(70, 46, 36), lacet=(28, 104, 84), doublure=(236, 208, 172), talon=(48, 36, 34))),
    'course-corail': ('course', 'course', dict(tige=(240, 104, 80), piece=(250, 236, 222), deux=(38, 60, 104), semelle=(248, 246, 240), lacet=(250, 248, 242), doublure=(44, 62, 100), bande=(250, 184, 60))),
    'course-bleue': ('course', 'course', dict(tige=(44, 120, 206), piece=(28, 62, 140), deux=(252, 206, 62), semelle=(246, 246, 246), lacet=(252, 214, 80), doublure=(28, 44, 86), bande=(240, 100, 76))),
    'course-menthe': ('course', 'course', dict(tige=(134, 214, 188), piece=(240, 246, 242), deux=(150, 108, 204), semelle=(250, 248, 244), lacet=(150, 108, 204), doublure=(110, 78, 168), bande=(134, 214, 188))),
    'ville-blanche': ('ville', 'ville', dict(tige=(242, 240, 234), piece=(228, 226, 220), deux=(30, 122, 90), semelle=(238, 230, 212), lacet=(250, 250, 248), doublure=(212, 190, 158))),
    'ville-rose': ('ville', 'ville', dict(tige=(240, 168, 178), piece=(232, 148, 162), deux=(250, 240, 230), semelle=(250, 246, 240), lacet=(252, 248, 244), doublure=(248, 224, 214))),
    'montante-rouge': ('montante', 'montante', dict(tige=(208, 40, 44), piece=(244, 240, 232), deux=(34, 36, 48), semelle=(248, 244, 236), lacet=(250, 248, 242), doublure=(58, 56, 66), bande=(208, 40, 44))),
    'montante-noire': ('montante', 'montante', dict(tige=(58, 58, 68), piece=(82, 84, 98), deux=(252, 196, 44), semelle=(246, 242, 232), lacet=(252, 204, 60), doublure=(214, 160, 40), bande=(252, 196, 44))),
    'toile': ('ville', 'toile', dict(tige=(250, 194, 50), piece=(236, 176, 36), deux=(250, 246, 236), semelle=(250, 246, 236), lacet=(252, 250, 244), doublure=(246, 232, 204), bande=(196, 60, 50)))}
OPTIONS = {'richelieu': dict(noeud=1), 'derby': dict(noeud=1), 'bottine': dict(noeud=1), 'babies': dict(bride=(0.108, 0.0075, 0.084)), **{n: dict(noeud=1) for n in MODELES if MODELES[n][0] in ('course', 'ville', 'montante')}}


def peau(nom):
    """La peau d'un modèle, couleur linéaire × lumière. On y dessine en (colonne, hauteur) : la colonne 4,5 est à mi-chemin des quatrième et cinquième."""
    g, dessin, c = MODELES[nom]; f = FORMES[g]; U = deplie(g); l, h = PEAU[0] * 8, PEAU[1] * 8; im = Image.new('RGB', (l, h), c['tige']); d = ImageDraw.Draw(im); k = f['k']; cuir = 'talon' in f
    X = lambda q: float(np.interp(q, range(9), U)) * l; Y = lambda v: (1 - v) * h; pts = lambda P: [(X(q), Y(v)) for q, v in P]; T = SEM; H = HAUTV
    fonce = lambda c, q=0.62: tuple(int(v * q) for v in c); clair = lambda c, q=0.35: tuple(int(v + (255 - v) * q) for v in c); fil = clair(c['piece'], 0.3) if cuir else fonce(c['piece'], 0.72)
    def piece(P, col, couture=True):
        d.polygon(pts(P), fill=col)
        if couture: Q = pts(P); d.line(Q + Q[:1], fill=fonce(col, 0.6), width=7)
    def points(P, col=None, pas=11):
        """Une couture au point : des tirets le long du trait."""
        Q = pts(P); t = 0
        for (x0, y0), (x1, y1) in zip(Q, Q[1:]):
            n = max(1, int(math.dist((x0, y0), (x1, y1)) / pas))
            for i in range(n): a, b = i / n, (i + 0.55) / n; d.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=col or fil, width=4)
    def garants(q0, q1, v0, n, col, v1=H, oeil=True, large=13):
        """Le laçage : gorge sombre, languette, œillets et barres jusqu'à l'arête, que l'autre flanc prolonge."""
        d.polygon(pts([(q0, H), (q0, v0), (q1, v0 + 0.03), (q1 + 0.12, H)]), fill=fonce(c['tige'], 0.5))
        for i in range(n):
            q = q0 + 0.1 + (q1 - q0 - 0.14) * i / max(1, n - 1); d.line(pts([(q, v0 - 0.045), (q + (0.2 if i % 2 else 0.06), H)]), fill=fonce(col, 0.55), width=large + 7); d.line(pts([(q, v0 - 0.045), (q + (0.2 if i % 2 else 0.06), H)]), fill=col, width=large); x, y = X(q), Y(v0 - 0.05); oeil and d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=(40, 36, 36))
    if dessin in ('richelieu', 'derby', 'boucle'):
        piece([(0, T), (0, 0.62), (1.4, 0.56), (2.2, T)], c['piece']); points([(0, 0.585), (1.3, 0.53), (2.05, T)])
        if dessin == 'boucle': piece([(2.4, T), (3.0, 0.56), (3.4, H), (5.3, H), (5.0, 0.6), (4.2, 0.42), (3.4, T)], c['piece']); points([(3.5, T), (4.25, 0.45), (4.95, 0.62), (5.1, H)])
        else: piece([(3.1, H), (3.1, 0.5), (4.2, 0.47), (5.3, 0.64), (5.35, H)], c['piece']); points([(3.2, 0.53), (4.2, 0.5), (5.2, 0.665)])
        if dessin == 'richelieu':
            piece([(6.0, T), (6.0, 0.4), (6.6, 0.55), (5.8, H), (8, H), (8, T)], c['piece']); points([(6.12, T), (6.12, 0.4), (6.7, 0.55), (5.95, H)])
            for q, v in [(6.25, 0.24), (6.25, 0.34), (6.35, 0.44), (6.6, 0.51), (6.45, 0.61), (6.2, 0.7), (7.2, 0.62), (7.0, 0.68), (7.4, 0.68), (7.2, 0.72), (0.6, 0.5), (1.0, 0.49), (1.4, 0.46), (1.7, 0.36)]: x, y = X(q), Y(v); d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=fonce(c['piece'], 0.4))
        if dessin == 'derby': d.line(pts([(6.1, T), (6.15, 0.5), (6.05, H)]), fill=fonce(c['tige'], 0.6), width=7); points([(6.25, T), (6.3, 0.5), (6.2, H)], clair(c['tige'], 0.25))
        if dessin == 'boucle':
            for q in (4.15, 4.75): piece([(q - 0.17, 0.44), (q - 0.17, H), (q + 0.17, H), (q + 0.17, 0.44)], c['tige']); x, y = X(q), Y(0.56); d.rectangle([x - 21, y - 20, x + 21, y + 20], fill=(226, 184, 92)); d.rectangle([x - 11, y - 11, x + 11, y + 11], fill=fonce(c['piece'], 0.6)); d.line([(x, y - 20), (x, y + 12)], fill=(246, 214, 130), width=6)
        else: garants(4.0, 5.2, 0.63, 4, c['lacet'], large=10)
    elif dessin == 'mocassin':
        d.line(pts([(4.6, H), (4.9, 0.6), (5.6, 0.52), (6.6, 0.5), (7.4, 0.56), (8, 0.6)]), fill=fonce(c['tige'], 0.5), width=11); points([(4.75, 0.66), (5.0, 0.575), (5.6, 0.495), (6.6, 0.475), (7.4, 0.53), (8, 0.57)], clair(c['tige'], 0.45), 13)
        piece([(4.05, T), (4.1, H), (5.05, H), (4.9, T)], c['piece']); points([(4.17, T), (4.22, H)]); points([(4.8, T), (4.93, H)]); d.polygon(pts([(4.35, 0.7), (4.35, H), (4.75, H), (4.75, 0.7)]), fill=fonce(c['tige'], 0.4)); piece([(0, T), (0, 0.6), (0.9, 0.52), (1.3, T)], c['piece'])
    elif dessin == 'bottine':
        piece([(0, T), (0, 0.5), (1.5, 0.46), (2.4, T)], c['piece']); points([(0, 0.47), (1.4, 0.43), (2.2, T)]); piece([(6.1, T), (6.15, 0.5), (5.95, H), (8, H), (8, T)], c['piece']); points([(6.24, T), (6.3, 0.5), (6.1, H)]); piece([(3.2, H), (3.35, 0.46), (4.4, 0.4), (5.6, 0.62), (5.5, H)], c['piece']); points([(3.35, H), (3.5, 0.49), (4.4, 0.435), (5.45, 0.63)])
        piece([(0, H), (0, 0.72), (3.2, 0.72), (3.2, H)], (120, 70, 40)); garants(3.8, 5.3, 0.6, 7, c['lacet'], large=9)
    elif dessin == 'chelsea':
        piece([(1.7, H), (2.0, 0.42), (2.4, 0.38), (2.85, 0.42), (3.1, H)], c['piece'])
        for i in range(9): q = 1.86 + i * 0.13; d.line(pts([(q + 0.1, H), (2.05 + i * 0.09, 0.42)]), fill=fonce(c['piece'], 0.68), width=5)
        d.line(pts([(2.4, 0.38), (2.6, T)]), fill=fonce(c['tige'], 0.62), width=6); d.line(pts([(0, 0.72), (1.75, 0.72)]), fill=fonce(c['tige'], 0.7), width=6)
    elif dessin == 'uni': d.line(pts([(0, 0.735), (k + 1, 0.745)]), fill=fonce(c['tige'], 0.62), width=6); d.line(pts([(2.6, T), (2.75, H)]), fill=fonce(c['tige'], 0.7), width=6)
    elif dessin == 'course':
        for i in range(0, l, 14): d.line([(i, 0), (i, h)], fill=fonce(c['tige'], 0.88), width=4)      # la maille aérée
        for j in range(0, h, 12): d.line([(0, j), (l, j)], fill=fonce(c['tige'], 0.88), width=3)
        piece([(0, T), (0, 0.6), (1.1, 0.62), (2.3, 0.4), (3.2, T)], c['piece']); piece([(0, 0.6), (0, H), (0.9, H), (1.1, 0.62)], c['deux']); piece([(5.4, T), (5.9, 0.3), (6.7, 0.36), (7.3, 0.6), (7.4, H), (8, H), (8, T)], c['piece']); piece([(2.1, 0.45), (3.6, H), (4.0, H), (4.0, 0.62), (5.1, 0.6), (5.3, 0.5), (4.0, 0.48), (3.5, T), (2.7, T)], c['deux'])
        piece([(3.0, 0.24), (4.3, 0.44), (4.7, 0.44), (4.0, T), (3.2, T)], c['bande'], False); garants(4.0, 5.5, 0.66, 5, c['lacet'])
    elif dessin == 'ville':
        piece([(5.3, T), (5.6, 0.36), (6.3, 0.52), (6.2, H), (8, H), (8, T)], c['piece']); points([(5.45, T), (5.75, 0.36), (6.45, 0.52), (6.35, H)]); piece([(2.6, T), (3.1, 0.54), (3.4, H), (5.6, H), (5.55, 0.6), (4.6, 0.46), (3.9, T)], c['tige']); points([(2.78, T), (3.25, 0.54), (3.5, H)]); points([(3.75, T), (4.5, 0.49), (5.4, 0.62)])
        piece([(0, 0.5), (0, H), (1.0, H), (1.25, 0.52)], c['deux']); garants(4.0, 5.5, 0.64, 5, c['lacet']); [d.ellipse([X(q) - 5, Y(v) - 5, X(q) + 5, Y(v) + 5], fill=fonce(c['piece'], 0.55)) for q, v in ((6.7, 0.68), (7.0, 0.7), (7.3, 0.7), (6.8, 0.73), (7.15, 0.745))]
    elif dessin == 'montante':
        piece([(5.4, T), (5.7, 0.38), (6.5, 0.5), (6.4, H), (8, H), (8, T)], c['piece']); points([(5.55, T), (5.85, 0.38), (6.65, 0.5), (6.55, H)]); piece([(0, T), (0, 0.44), (1.5, 0.42), (2.4, T)], c['piece']); piece([(2.4, T), (3.0, 0.5), (3.3, H), (5.5, H), (5.55, 0.62), (4.5, 0.4), (3.9, T)], c['piece']); points([(3.75, T), (4.4, 0.43), (5.4, 0.64)])
        piece([(0, 0.64), (0, H), (3.3, H), (3.2, 0.6), (1.6, 0.66)], c['deux']); x, y = X(1.75), Y(0.55); d.ellipse([x - 22, y - 22, x + 22, y + 22], fill=c['bande']); d.ellipse([x - 12, y - 12, x + 12, y + 12], fill=c['piece']); garants(3.75, 5.5, 0.62, 7, c['lacet'], large=11)
    elif dessin == 'toile':
        for i in range(0, l, 8): d.line([(i, 0), (i, h)], fill=fonce(c['tige'], 0.93), width=3)
        piece([(6.6, T), (6.75, 0.4), (7.1, 0.62), (7.0, H), (8, H), (8, T)], c['deux']); points([(0.0, 0.7), (3.4, 0.7)], c['deux']); piece([(0, T), (0, H), (0.55, H), (0.55, T)], c['deux']); points([(3.6, T), (4.0, 0.5), (5.6, 0.56)], c['deux']); garants(4.0, 5.7, 0.64, 5, c['lacet'])
    d.rectangle([0, Y(T), l, h], fill=c['semelle'])
    if cuir: d.line([(0, Y(T) + 5), (l, Y(T) + 5)], fill=clair(c['semelle'], 0.4), width=5)
    else:
        d.line([(0, Y(T) + 6), (l, Y(T) + 6)], fill=fonce(c['semelle'], 0.7), width=6); 'bande' in c and d.rectangle([0, Y(T * 0.62), l if dessin != 'course' else X(4.4), Y(T * 0.4)], fill=c['bande'])
        for i in range(0, l, 20): d.rectangle([i, h - 9, i + 11, h], fill=fonce(c['semelle'], 0.72))      # les crampons
    d.rectangle([0, 0, l, Y(H)], fill=c['doublure']); [d.rectangle([a * l - 6, 0, b * l + 6, Y(H) - 4], fill={'languette': c['deux'] if dessin == 'course' else c['tige'], 'lacet': c['lacet'], 'talon': c.get('talon', c['semelle']), 'metal': (232, 192, 104)}[n]) for n, (a, b) in PASTILLES.items()]
    if dessin in ('ville', 'montante', 'course'): a, b = PASTILLES['languette']; d.rectangle([(a + 0.035) * l, 16, (b - 0.035) * l, 40], fill=clair(c.get('bande', c['deux']), 0.1))
    v = Atelier.image(im.resize(PEAU, Image.LANCZOS)); y, x = np.mgrid[0:PEAU[1], 0:PEAU[0]]; y = 1 - (y + 0.5) / PEAU[1]; q = np.interp((x + 0.5) / PEAU[0], U, range(9)); verni = 1.0 if cuir and nom != 'chelsea' else 0.35
    # la lumière : le dessus du pied regarde le plafond, le talon est debout, le bas des flancs rentre sous la chaussure
    dessus = np.clip((q - k + 0.2) / 2.2, 0, 1); m = np.clip((y - SEM) / (H - SEM), 0, 1); lum = 0.78 + 0.34 * m + dessus * 0.42 * m ** 1.4 - 0.16 * np.exp(-((y - SEM) / 0.05) ** 2)
    e = np.exp(-((m - 0.52 - 0.1 * dessus) / 0.1) ** 2) * (0.35 + 0.65 * np.exp(-((q - 6.7) / 0.7) ** 2) + 0.4 * np.exp(-((q - 1.0) / 0.6) ** 2)); bas = y < SEM; lum = np.where(bas, 0.62 + 0.4 * y / SEM, lum); haut = y > H; lum = np.where(haut, 1.15 - 0.75 * np.clip((y - H) / (1 - H), 0, 1) * (x < 0.5 * PEAU[0]), lum)
    v = v * lum[..., None] * 1.3 + (verni * 0.2 * e * ~bas * ~haut)[..., None] * (0.5 + 0.5 * v / (v.max(-1, keepdims=True) + 1e-3)); return v * (1 + 0.03 * np.random.default_rng(len(nom)).normal(size=v.shape[:2]))[..., None]


def cliche(nom, angle, large, sur=3, plonge=0.22, P0=None):
    """La photo d'une chaussure, vue de profil et d'un peu au-dessus : (image, masque) ; `large` : ses texels pour 30 cm. Pour les murs peints et les affiches."""
    c, s = math.cos(angle), math.sin(angle); q = large * sur / 0.3; t = P0 if P0 is not None else peau(nom); W, H = int(0.3 * q), int(0.23 * q); Z = np.full((H, W), -9.0); I = np.zeros((H, W, 3)); tw, th = PEAU
    for P, UV, _ in forme(MODELES[nom][0], True, **OPTIONS.get(nom, {})):
        P = np.array(P) - (0.14, 0, 0); X = P[:, 0] * c + P[:, 1] * s; D = P[:, 1] * c - P[:, 0] * s; x = W / 2 + X * q; y = H - 0.012 * q - (P[:, 2] - D * plonge) * q; z = D + P[:, 2] * plonge; UV = np.array(UV)
        for T in ((0, 1, 2), (0, 2, 3))[:len(P) - 2]:
            (x0, x1, x2), (y0, y1, y2) = x[list(T)], y[list(T)]; det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
            if abs(det) < 1e-6: continue
            a, b, e, f = max(0, int(min(x0, x1, x2))), min(W, int(max(x0, x1, x2)) + 1), max(0, int(min(y0, y1, y2))), min(H, int(max(y0, y1, y2)) + 1)
            if b <= a or f <= e: continue
            Xg, Yg = np.meshgrid(np.arange(a, b) + 0.5, np.arange(e, f) + 0.5); l0 = ((y1 - y2) * (Xg - x2) + (x2 - x1) * (Yg - y2)) / det; l1 = ((y2 - y0) * (Xg - x2) + (x0 - x2) * (Yg - y2)) / det; l2 = 1 - l0 - l1; pr = l0 * z[T[0]] + l1 * z[T[1]] + l2 * z[T[2]]; m = (l0 >= -1e-3) & (l1 >= -1e-3) & (l2 >= -1e-3) & (pr > Z[e:f, a:b])
            uv = l0[..., None] * UV[T[0]] + l1[..., None] * UV[T[1]] + l2[..., None] * UV[T[2]]; u = np.clip((uv[..., 0] * tw).astype(int), 0, tw - 1); v = np.clip(((1 - uv[..., 1]) * th).astype(int), 0, th - 1); Z[e:f, a:b][m] = pr[m]; I[e:f, a:b][m] = t[v, u][m]
    return I, Z > -8
def chausse(A, nom, s=0.0, d=0.0, z=0.0, a=0.0, fin=True, t=1.0, penche=0.0, mur=0):
    """Une chaussure posée, la pointe vers `a` (radians, 0 : vers la droite, positif : vers la rue) ; `penche` : la pointe en bas, sur un présentoir incliné."""
    c, q, cp, sp = math.cos(a), math.sin(a), math.cos(penche), math.sin(penche); G = lambda x, y, h: np.array(((x * c - y * q) * t + s, (x * q + y * c) * t + d, h * t + z))
    for P, UV, n in forme(MODELES[nom][0], fin, mur=mur, **OPTIONS.get(nom, {})):
        p = [(x - 0.14, y, h) for x, y, h in P]; p = np.array([G(x * cp + h * sp, y, h * cp - x * sp) for x, y, h in p]); n = np.array((n[0] * c - n[1] * q, n[0] * q + n[1] * c, n[2])); image(A, p, 'peau-' + nom, UV, n)
def image(A, P, nom, UV, n):
    """Une facette dont chaque coin a sa place dans une image de l'atlas."""
    P = np.array(P, float); n = np.array(n, float)
    if A.pose is not None: P = A.tourner(P) + A.poses[A.pose][1:4]; n = A.tourner(n)
    if np.dot(np.cross(P[1] - P[0], P[2] - P[0]) + (np.cross(P[2] - P[0], P[-1] - P[0]) if len(P) > 3 else 0), n) < 0: P, UV = P[::-1], UV[::-1]
    A.F.append((P, np.array([n] * len(P)), (nom, (0, 0, 1, 1), False, [tuple(q) for q in UV]), None, A.part, None)); A.de.append((A.pal, A.pose)); A.compte[A.part] = A.compte.get(A.part, 0) + len(P) - 2


# T749 : un intérieur à part les reprend dans son propre atlas (`{**MATIERES, …}`, `{**COULEURS, …}`, puis `peindre(A)`)
MATIERES = {
    'chene': ((186, 144, 98), 'bois', 0.2, 0.6, 0.0, 4), 'noyer': ((112, 72, 46), 'bois', 0.26, 0.42, 0.0, 2), 'mur': ((226, 219, 206), 'peint', 0.03, 0.9, 0.0, 10), 'laiton': ((196, 154, 92), 'brosse', 0.12, 0.34, 0.65, 3), 'acier': ((176, 180, 186), 'brosse', 0.1, 0.36, 0.6, 1),
    'cuir': ((158, 84, 44), 'pierre', 0.13, 0.42, 0.0, 6), 'cuir-vert': ((44, 84, 66), 'pierre', 0.14, 0.42, 0.0, 7), 'toile': ((72, 116, 168), 'toile', 0.12, 0.95, 0.0, 8), 'moquette': ((132, 60, 52), 'toile', 0.1, 0.98, 0.0, 9), 'sol-clair': ((198, 194, 186), 'pierre', 0.07, 0.6, 0.0, 5), 'bouleau': ((224, 192, 146), 'bois', 0.1, 0.6, 0.0, 11)}
COULEURS = {
    'lumiere': (255, 246, 230), 'c-noir': (36, 34, 38), 'c-blanc': (240, 238, 232), 'c-laque': (242, 240, 234, 0.3), 'c-gris': (132, 134, 140), 'c-kraft': (194, 156, 110), 'c-noyer': (88, 58, 40, 0.55), 'c-terre': (170, 88, 62), 'c-sauge': (136, 152, 122), 'c-rose': (232, 160, 168), 'c-corail': (236, 100, 78), 'c-jaune': (250, 194, 56), 'c-canard': (28, 112, 124), 'c-menthe': (140, 210, 188), 'c-marine': (40, 54, 92), 'c-violet': (138, 104, 188),
    'c-vert': (36, 78, 62), 'c-bordeaux': (118, 34, 46), 'c-creme': (232, 218, 190), 'c-cedre': (206, 150, 98), 'c-soie': (250, 244, 234), 'c-ciel': (150, 194, 224), 'c-ecru': (214, 200, 174), 'c-tan': (158, 100, 58, 0.45), 'c-brosse': (70, 48, 36), 'c-ardoise': (74, 82, 94)}
ATLAS = dict(taille=(704, 672), y0=256, libres=((512, 256, 704, 672),))
LAMPES = [(s, -0.25, 2.6, 0.95) for s in (0.9, 2.5, 4.1, 5.7, 7.4)] + [(s, -1.5, 2.6, 1.2) for s in (1.4, 3.4, 5.4, 7.2)] + [(s, -2.35, 2.7, 0.9) for s in (0.8, 2.6, 4.4, 6.2, 7.8)]
PANNEAUX = {'souliers': (0, 160), 'bottes': (160, 160), 'baskets': (320, 160), 'courses': (480, 160), 'cartons': (640, 64)}      # le mur peint : première colonne et largeur, en texels
TX, BAS, HAUTP = 160 / 1.24, SOL + 0.44, 256 / (160 / 1.24)                           # texels au mètre ; bas et hauteur des panneaux peints : dessous, un vrai meuble à tiroirs
VITRINE, TABLE, COMPTOIR = 0.36, SOL + 0.42, SOL + 0.98                             # dessus de l'estrade de la vitrine, de la table basse et du comptoir, en `z` de la façade


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A


# ---------------------------------------------------------------- les images : les peaux, le mur du fond, la glace, les cadres
def _mur(A, peaux):
    p = Peinture(704 / TX, HAUTP, (704, 256), (200, 190, 172)); R = random.Random(840); LEDS = []; o = {n: x / TX for n, (x, _) in PANNEAUX.items()}; W = 160 / TX; vus = {}
    def rayon(x0, x1, y, c, ep=0.026): p.boite(x0, x1, y - ep, y, 0.26, c); LEDS.append((x0, x1, y - ep))
    def soulier(nom, x, y, a=0.0, l=0.3, e=0.12, tourne=False):
        """Une vraie chaussure photographiée, posée sur un rayon peint ; `tourne` : la pointe à gauche."""
        if (nom, a, l) not in vus: vus[nom, a, l] = cliche(nom, a, l * TX, p.sur, 0.16, peaux[nom])
        I, M = vus[nom, a, l]; I, M = (I[:, ::-1], M[:, ::-1]) if tourne else (I, M); h, w = M.shape; i = int(round(x * p.px - w / 2)); j = int(round((p.H - y) * p.py)) - h + 2; z = (slice(j, j + h), slice(i, i + w)); p._poser(z, M, np.full((h, w), e), I * 1.02, 1.0)
    def fond(n, c, cote): p.boite(o[n], o[n] + W, 0, HAUTP, 0.0, c); [p.boite(x, x + 0.022, 0, HAUTP, 0.28, cote) for x in (o[n], o[n] + W - 0.022)]
    noy = (116, 74, 46)
    for n, etages, garnis in (('souliers', (0.03, 0.36, 0.69, 1.02, 1.35, 1.68), (('derby', 'derby', 'boucle', 'boucle'), ('richelieu', 'mocassin', 'richelieu', 'mocassin'), ('boucle', 'richelieu', 'derby', 'richelieu'), ('mocassin', 'babies', 'escarpin', 'babies'), ('escarpin', 'escarpin', 'derby', 'babies'), None)),
                              ('bottes', (0.03, 0.47, 0.91, 1.3, 1.68), (('bottine', 'chelsea', 'bottine', 'chelsea'), ('chelsea', 'bottine', 'chelsea', 'bottine'), ('mocassin', 'derby', 'mocassin', 'richelieu'), ('escarpin', 'babies', 'escarpin', 'mocassin'), None))):
        fond(n, (92, 58, 38) if n == 'souliers' else (62, 74, 62), noy)
        for i, (y, g) in enumerate(zip(etages, garnis)):
            rayon(o[n] + 0.02, o[n] + W - 0.02, y, noy)
            if g is None:                                                           # tout en haut : les boîtes de la maison
                x = o[n] + 0.06
                for k in range(3): w = 0.33; c = R.choice(((52, 62, 54), (176, 142, 98), (110, 40, 44))); m = R.choice((1, 2, 2)); [(p.boite(x + 0.006 * (q % 2), x + w, y + 0.115 * q, y + 0.115 * q + 0.11, 0.14, teinte(R, c, 0.05)), p.boite(x - 0.004, x + w + 0.004, y + 0.115 * q + 0.075, y + 0.115 * q + 0.112, 0.155, teinte(R, c, 0.03)), p.boite(x + 0.11, x + 0.22, y + 0.115 * q + 0.02, y + 0.115 * q + 0.055, 0.15, (232, 220, 192))) for q in range(m)]; x += w + 0.045
                continue
            for k, nom in enumerate(g): soulier(nom, o[n] + 0.165 + 0.303 * k + R.uniform(-0.012, 0.012), y, R.choice((0.12, 0.3, 0.45)), 0.27, tourne=(i + k // 2) % 2 == 1)
    B = ('course-corail', 'montante-rouge', 'course-bleue', 'toile', 'ville-rose', 'course-menthe', 'montante-noire', 'ville-blanche')
    c = (232, 228, 220); fond('baskets', (206, 200, 190), c)                            # une basket par tablette, en quinconce, sur un mur clair
    for i, y in enumerate((0.06, 0.38, 0.7, 1.02, 1.34, 1.66)):
        for k in range(3): x = o['baskets'] + 0.225 + 0.39 * k + (0.03 if i % 2 else -0.03); rayon(x - 0.165, x + 0.165, y, (240, 176, 70) if (i + k) % 5 == 0 else (250, 248, 242), 0.02); soulier(B[(i * 3 + k * 5) % 8], x, y, 0.12, 0.3, tourne=i % 2 == 1)
    n = 'courses'; fond(n, (30, 96, 108), (24, 78, 88))                                 # la course et la ville, sur un mur canard, rayons de bouleau
    for i, y in enumerate((0.03, 0.36, 0.69, 1.02, 1.35, 1.68)):
        rayon(o[n] + 0.02, o[n] + W - 0.02, y, (222, 188, 140))
        for k in range(4): soulier(B[(i * 5 + k * 3 + 1) % 8] if i % 2 else ('course-corail', 'course-menthe', 'course-bleue', 'ville-blanche')[(i // 2 + k) % 4], o[n] + 0.165 + 0.303 * k + R.uniform(-0.012, 0.012), y, R.choice((0.1, 0.35)), 0.275, tourne=i % 2 == 0)
    x0 = o['cartons']; p.boite(x0, x0 + 0.5, 0, HAUTP, 0, (60, 46, 38)); y = 0.0        # la réserve : des boîtes jusqu'en haut
    while y < HAUTP - 0.1:
        c = R.choice(((214, 196, 160), (196, 154, 104), (236, 232, 222), (92, 104, 100), (150, 60, 52), (52, 74, 96))); a = x0 + 0.05 + R.uniform(-0.02, 0.02); b = a + 0.38; p.boite(a, b, y, y + 0.112, 0.16, teinte(R, c, 0.06)); p.boite(a - 0.005, b + 0.005, y + 0.074, y + 0.114, 0.175, teinte(R, c, 0.04)); p.boite(a + 0.23, a + 0.34, y + 0.016, y + 0.06, 0.165, (246, 240, 226)); p.boite(a + 0.25, a + 0.31, y + 0.034, y + 0.042, 0.166, (90, 80, 74)); y += 0.118
    def lampe(X, Y):
        """Un ruban de lumière sous chaque tablette : il éclaire ce qui est dessous et s'éteint vers le bas."""
        v = 0.74 + 0.22 * np.exp(-((Y - 1.3) / 0.8) ** 2) + 0.5 * np.exp(-np.maximum(HAUTP - Y, 0) / 0.14)
        for x0, x1, y in LEDS: t = y - Y; v = v + ((X > x0) & (X < x1) & (t > 0)) * (0.8 * np.exp(-np.maximum(t, 0) / 0.12) + 0.3 * np.exp(-np.maximum(t, 0) / 0.5))
        return v
    A.fond(p.finir(lampe) * np.array(CHAUD))
def peindre(A):
    """Les images du métier, dans une palette ou un atelier : une peau par modèle, le mur du fond, la glace, deux cadres."""
    peaux = {n: peau(n) for n in MODELES}; [A.tuile('peau-' + n, v, 0.5 if 'talon' in FORMES[MODELES[n][0]] else 0.85) for n, v in peaux.items()]; _mur(A, peaux)
    def glace(d, w, h):
        """La boutique et la rue renvoyées par la glace : jour de la vitrine, montants, rayon garni, spots."""
        d.rectangle([0, h * 0.8, w, h], fill=(150, 116, 82)); d.polygon([(w * 0.1, h * 0.8), (w * 0.9, h * 0.8), (w, h), (0, h)], fill=(172, 134, 96)); d.rectangle([w * 0.3, h * 0.16, w * 0.94, h * 0.72], fill=(206, 214, 214)); d.rectangle([w * 0.3, h * 0.5, w * 0.94, h * 0.72], fill=(150, 150, 146)); [d.rectangle([w * x, h * 0.16, w * (x + 0.035), h * 0.76], fill=(62, 58, 56)) for x in (0.28, 0.6, 0.93)]
        d.rectangle([0, h * 0.2, w * 0.24, h * 0.8], fill=(98, 64, 44)); R = random.Random(4)
        for i in range(5): y = h * (0.3 + 0.11 * i); d.rectangle([0, y, w * 0.24, y + 4], fill=(150, 104, 70)); [d.ellipse([w * x, y - 13, w * (x + 0.09), y], fill=R.choice(((190, 60, 50), (60, 52, 50), (180, 110, 60), (230, 224, 214)))) for x in (0.01, 0.12)]
        [d.ellipse([w * x - 8, h * 0.07 - 6, w * x + 8, h * 0.07 + 6], fill=(255, 246, 220)) for x in (0.25, 0.55, 0.82)]
    v = feuille(48, 96, (176, 166, 150), glace); Y, X = np.mgrid[0:96, 0:48]; A.tuile('glace', v * (1 + 0.3 * np.clip(1 - abs(X / 48 + 0.4 * Y / 96 - 0.75) / 0.1, 0, 1))[..., None] * 1.1, 0.4)
    def patron(d, w, h):
        """La planche du bottier : trois formes au trait, cotes et pièces de cuir."""
        c = (96, 66, 44)
        for k, y in enumerate((0.3, 0.6, 0.88)):
            P = [(0.14, y), (0.13, y - 0.09), (0.2, y - 0.14), (0.4, y - 0.12), (0.52, y - 0.13), (0.7, y - 0.06), (0.86, y - 0.035), (0.88, y)]; Q = [(a * w, b * h) for a, b in P]; k == 1 and d.polygon(Q, fill=(204, 150, 96)); d.line(Q + Q[:1], fill=c, width=6); d.line([(0.42 * w, (y - 0.12) * h), (0.5 * w, y * h)], fill=c, width=4); d.rectangle([0.14 * w, y * h, 0.32 * w, (y + 0.03) * h], outline=c, width=5); d.line([(0.1 * w, (y + 0.055) * h), (0.9 * w, (y + 0.055) * h)], fill=(176, 146, 112), width=3)
    A.tuile('patron', feuille(72, 96, (238, 226, 200), patron) * 1.25, 0.85)
    h, w = 96 * 2, 72 * 2; v = np.ones((h, w, 3)) * lin((250, 196, 62)); Y, X = np.mgrid[0:h, 0:w]; r = np.hypot(X - 72, Y - 92); v[r < 58] = lin((238, 96, 76)); v[(Y > 150) & ((X + Y) % 22 < 11)] = lin((250, 244, 232)); I, M = cliche('course-bleue', 0.3, 66, 2, 0.2, peaux['course-bleue']); a, b = M.shape; j, i = 134 - a, 72 - b // 2; v[j:j + a, i:i + b][M] = I[M]; A.tuile('affiche', v.reshape(96, 2, 72, 2, 3).mean((1, 3)) * 1.2, 0.85)


# ---------------------------------------------------------------- le mobilier
def rond(A, s0, s1, d0, d1, z0, z1, mat, r=0.03, n=10, penche=0.0):
    """Un coussin : bords arrondis, dessus légèrement bombé ; `penche` : recul du haut."""
    x, y, a, b, h = (s0 + s1) / 2, (d0 + d1) / 2, (s1 - s0) / 2, (d1 - d0) / 2, z1 - z0; V = [(0, r * 0.7), (0.18, 0.0), (0.72, 0.0), (0.93, r * 0.45), (1.0, r * 1.5)]
    S = [anneau(z0 + h * v, x, y - penche * v, a - q, b - q, n, carre=4.5) for v, q in V]; etoffe(A, S, mat); T = S[-1]
    for j in range(n // 2 - 1): q = [T[j], T[j + 1], T[n - 2 - j], T[n - 1 - j]]; A.face(q, mat, (0, 0, 1), u=[p[0] for p in q])
def fauteuil(mat):
    """Le fauteuil club de l'essayage, ouvert vers la rue : assise, dossier penché, accoudoirs roulés, clous de laiton au front des bras."""
    def f(A):
        for x in (-0.3, 0.3): [A.tour(x, y, 0, [(0.016, 0), (0.026, 0.1)], 'c-noyer', 6) for y in (-0.28, 0.28)]
        A.bloc(-0.3, 0.3, -0.3, 0.3, 0.1, 0.3, mat, 'fgd', 0.4); rond(A, -0.235, 0.235, -0.22, 0.34, 0.29, 0.45, mat, 0.035); rond(A, -0.3, 0.3, -0.36, -0.16, 0.12, 0.84, mat, 0.05, penche=0.06)
        for g in (-1, 1):
            A.bloc(*sorted((g * 0.23, g * 0.36)), -0.32, 0.31, 0.1, 0.55, mat, 'fgd', 0.4); P = [(g * 0.3, -0.34, 0.56), (g * 0.3, 0.32, 0.56)]; membre(A, P, 0.082, mat, 10); T = [2 * math.pi * k / 10 for k in range(10)]
            D = [(g * 0.3 + 0.082 * math.cos(t), 0.321, 0.56 + 0.082 * math.sin(t)) for t in T]
            for i in range(4): A.face([D[i], D[i + 1], D[8 - i], D[9 - i]], mat, (0, 1, 0))
            A.tour(g * 0.3, 0.335, 0.54, [(0.014, 0.006), (0.014, 0.034)], 'laiton', 6)
    return f
def tabouret(mat, bois):
    """Le tabouret du chausseur : siège rembourré, et devant lui le plan incliné où le client pose le pied."""
    def f(A):
        rond(A, -0.2, 0.2, -0.36, 0.02, 0.33, 0.43, mat, 0.03); A.bloc(-0.19, 0.19, -0.35, 0.01, 0.29, 0.335, bois, 'fgda', 0.4)
        for x in (-0.165, 0.165): [A.bloc(x - 0.016, x + 0.016, y - 0.016, y + 0.016, 0, 0.29, bois, 'fbgd') for y in (-0.325, -0.015)]
        P = [(0.0, 0.3), (0.34, 0.06), (0.34, 0.0), (0.3, 0.0), (0.0, 0.22)]                    # le profil du repose-pied : (d, z)
        for g in (-1, 1): A.face([(g * 0.1, d, z) for d, z in (P[0], P[1], P[2], P[4])], bois, (g, 0, 0))
        A.face([(-0.1, 0, 0.3), (0.1, 0, 0.3), (0.1, 0.34, 0.06), (-0.1, 0.34, 0.06)], bois, (0, 0.6, 1)); A.face([(-0.075, 0.02, 0.296), (0.075, 0.02, 0.296), (0.075, 0.3, 0.098), (-0.075, 0.3, 0.098)], 'c-noir', (0, 0.6, 1)); A.pan(-0.1, 0.1, 0, 0.06, 0.34, bois); A.bloc(-0.1, 0.1, 0.27, 0.3, 0.09, 0.13, 'laiton', 'fgdh')
    return f
def banc(mat, bois, l=1.3):
    """Le banc d'essayage : deux coussins, socle ouvert, une boîte et une paire glissées dessous restent à l'adresse."""
    def f(A):
        for k in (-1, 1): rond(A, *sorted((k * 0.008, k * l / 2)), -0.22, 0.22, 0.36, 0.47, mat, 0.022)
        A.bloc(-l / 2, l / 2, -0.21, 0.21, 0.31, 0.37, bois, 'fbgda', 0.5); [(A.bloc(x - 0.03, x + 0.03, -0.2, 0.2, 0, 0.31, bois, 'fbgd', 0.5)) for x in (-l / 2 + 0.05, l / 2 - 0.05)]
    return f
def miroir(l, h, cadre, penche=0.16):
    """La glace d'essayage, renversée vers l'arrière, tournée vers la rue : cadre épais, dos fermé, béquille ; le reflet est peint."""
    def f(A):
        T = lambda x, z, o=0.0: (x, o - penche * z, z + 0.012); w, b = l / 2, 0.03; r = min(1, h / l / 2); A.face([T(-w + b, b), T(w - b, b), T(w - b, h - b), T(-w + b, h - b)], ('glace', (0, 0.03 if r < 1 else 0, 1, max(0.42, r))), (0, 1, penche))
        for x0, x1, z0, z1 in ((-w, w, 0, b), (-w, w, h - b, h), (-w, -w + b, b, h - b), (w - b, w, b, h - b)): A.face([T(x0, z0, 0.014), T(x1, z0, 0.014), T(x1, z1, 0.014), T(x0, z1, 0.014)], cadre, (0, 1, penche))
        for g in (-1, 1): A.face([T(g * w, 0, 0.014), T(g * w, 0, -0.03), T(g * w, h, -0.03), T(g * w, h, 0.014)], cadre, (g, 0, 0)); A.face([T(g * (w - b), b, 0.014), T(g * (w - b), b, 0), T(g * (w - b), h - b, 0), T(g * (w - b), h - b, 0.014)], cadre, (-g, 0, 0)); membre(A, [T(g * w * 0.7, h * 0.7, -0.03), (g * w * 0.7, -penche * h - 0.1, 0)], 0.011, cadre, 4)
        A.face([T(-w, h, 0.014), T(w, h, 0.014), T(w, h, -0.03), T(-w, h, -0.03)], cadre, (0, 0, 1)); A.face([T(-w + b, b, 0.014), T(w - b, b, 0.014), T(w - b, b, 0), T(-w + b, b, 0)], cadre, (0, 0, 1)); A.face([T(-w, 0, -0.03), T(w, 0, -0.03), T(w, h, -0.03), T(-w, h, -0.03)], cadre, (0, -1, 0))
    return f
def gradins(mat, l=0.9, marches=((0.12, 0.2), (0.27, 0.2), (0.42, 0.2)), nez=None):
    """Un escalier de présentation, la plus basse marche vers la rue : (hauteur, profondeur) de chacune ; l'adresse pose dessus."""
    def f(A):
        p = sum(q for _, q in marches); d = p / 2; bas = 0.0
        for z, q in marches: A.bloc(-l / 2, l / 2, d - q, d, 0, z, mat, 'gdh', 0.4); A.pan(-l / 2, l / 2, bas, z, d, mat, 0.5); nez and A.bloc(-l / 2 - 0.002, l / 2 + 0.002, d - 0.004, d + 0.006, z - 0.012, z + 0.002, nez, 'fgdh'); d -= q; bas = z
    return f
def podium(mat, r, h, bord=None): return lambda A: (A.tour(0, 0, 0, [(r, 0), (r, h - 0.012), (r - 0.012, h), (0, h)], mat, 18), bord and A.tour(0, 0, h - 0.045, [(r + 0.004, 0), (r + 0.004, 0.02)], bord, 18))
def cube(mat, l, h): return lambda A: A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0, h, mat, 'fgdh', 0.35)
def presentoir(mat, metal, h=0.2):
    """Une petite tablette inclinée sur un pied : une chaussure seule y monte, la pointe vers le bas. La chaussure en fait partie, sa pente n'est qu'ici."""
    return lambda A: (A.tour(0, 0, 0, [(0.07, 0), (0.07, 0.008), (0.012, 0.014)], metal, 12), A.tour(0, 0, 0.012, [(0.008, 0), (0.008, h - 0.012)], metal, 6), chausse(A, mat, 0, 0, h + 0.012, 0, penche=0.2), _plaque(A, h, 0.2))
def _plaque(A, h, i):
    T = lambda x, y, z: (x * math.cos(i) + z * math.sin(i), y, h + z * math.cos(i) - x * math.sin(i)); a, b = 0.15, 0.05; A.face([T(-a, -b, 0.01), T(a, -b, 0.01), T(a, b, 0.01), T(-a, b, 0.01)], 'c-laque', (0.2, 0, 1)); [A.face([T(-a, g * b, 0), T(a, g * b, 0), T(a, g * b, 0.01), T(-a, g * b, 0.01)], 'c-laque', (0, g, 0)) for g in (-1, 1)]; [A.face([T(g * a, -b, 0), T(g * a, b, 0), T(g * a, b, 0.01), T(g * a, -b, 0.01)], 'c-laque', (g, 0, 0)) for g in (-1, 1)]; A.face([T(-a, -b, 0), T(a, -b, 0), T(a, b, 0), T(-a, b, 0)], 'c-laque', (0, 0, -1))
def boite(A, s, d, z, mat, a=0.0, couvercle=None, etiquette='c-creme', l=0.33, p=0.2, h=0.115):
    """Une boîte à chaussures : couvercle débordant, étiquette au bout ; `a` : sa rotation."""
    c, q = math.cos(a), math.sin(a); T = lambda x, y, k: (s + x * c - y * q, d + x * q + y * c, z + k)
    def pave(x, y, z0, z1, m, dessus):
        for (x0, y0), (x1, y1), n in (((-x, y), (x, y), (-q, c, 0)), ((x, y), (x, -y), (c, q, 0)), ((-x, -y), (-x, y), (-c, -q, 0)), ((x, -y), (-x, -y), (q, -c, 0))): A.face([T(x0, y0, z0), T(x1, y1, z0), T(x1, y1, z1), T(x0, y0, z1)], m, n)
        dessus and A.face([T(-x, y, z1), T(x, y, z1), T(x, -y, z1), T(-x, -y, z1)], m, (0, 0, 1))
    pave(l / 2, p / 2, 0, h - 0.035, mat, False); pave(l / 2 + 0.004, p / 2 + 0.004, h - 0.038, h, couvercle or mat, True); A.face([T(l * 0.12, p / 2 + 0.002, 0.016), T(l * 0.42, p / 2 + 0.002, 0.016), T(l * 0.42, p / 2 + 0.002, h - 0.05), T(l * 0.12, p / 2 + 0.002, h - 0.05)], etiquette, (-q, c, 0))
def boites(liste, graine=1):
    """Une pile de boîtes, jamais bien droite : [(boîte, couvercle)], de bas en haut."""
    def f(A):
        R = random.Random(graine); z = 0.0
        for m, c in liste: boite(A, R.uniform(-0.012, 0.012), R.uniform(-0.01, 0.01), z, m, R.uniform(-0.07, 0.07), c); z += 0.1155
    return f
def boite_ouverte(mat, papier, soulier):
    """La boîte ouverte sur le papier de soie froissé, une chaussure dedans, le couvercle appuyé contre."""
    def f(A):
        l, p, h = 0.36, 0.23, 0.1; A.bloc(-l / 2, l / 2, -p / 2, p / 2, 0, h, mat, 'fgd')
        R = random.Random(5); n = 14; B = []
        for k in range(n): t = 2 * math.pi * k / n; m = 1 / max(abs(math.cos(t)) / (l / 2 - 0.003), abs(math.sin(t)) / (p / 2 - 0.003)); B.append(((m * math.cos(t), m * math.sin(t), h - 0.004), (m * math.cos(t) * R.uniform(0.86, 1.08), m * math.sin(t) * R.uniform(0.86, 1.12), h + R.uniform(0.015, 0.06)), (m * math.cos(t) * 0.72, m * math.sin(t) * 0.7, 0.05 + R.uniform(-0.01, 0.012))))
        for k in range(n): a, b = B[k], B[(k + 1) % n]; t = 2 * math.pi * (k + 0.5) / n; A.face([a[0], b[0], b[1], a[1]], papier, (math.cos(t), math.sin(t), 0.1)); A.face([a[1], b[1], b[2], a[2]], papier, (-math.cos(t), -math.sin(t), 0.8)); A.face([a[2], b[2], (0, 0, 0.045)], papier, (0, 0, 1))
        chausse(A, soulier, 0.0, 0.0, 0.052, 0.12)
        T = lambda x, y, z: (x, -p / 2 - 0.012 - z * 0.42 + y, z * 0.9 + 0.004); w = l / 2 + 0.004; H = p + 0.008      # le couvercle, debout derrière, montre son dedans
        A.face([T(-w, 0, 0), T(w, 0, 0), T(w, 0, H), T(-w, 0, H)], mat, (0, 1, 0.4)); A.face([T(-w, 0, H), T(w, 0, H), T(w, 0.036, H), T(-w, 0.036, H)], mat, (0, 0, 1)); A.face([T(-w, 0.036, H), T(w, 0.036, H), T(w, 0.036, H - 0.003), T(-w, 0.036, H - 0.003)], mat, (0, 1, 0)); [(A.face([T(g * w, 0, 0), T(g * w, 0.036, 0), T(g * w, 0.036, H), T(g * w, 0, H)], mat, (g, 0, 0)), A.face([T(g * w, 0, 0), T(g * w, 0.036, 0), T(g * w, 0.036, H), T(g * w, 0, H)], mat, (-g, 0, 0))) for g in (-1, 1)]; A.face([T(-w, 0, H), T(w, 0, H), T(w, 0.036, H), T(-w, 0.036, H)], mat, (0, 0, -1))
    return f
def cirage(A):
    """Le nécessaire du cireur : brosse de crin, trois boîtes rondes, flacon, chiffon."""
    A.bloc(-0.1, 0.06, -0.03, 0.03, 0.022, 0.046, 'c-cedre', 'fbgdh', 0.05); A.bloc(-0.096, 0.056, -0.026, 0.026, 0, 0.022, 'c-brosse', 'fbgd')
    for x, y, z, m in ((0.13, 0.03, 0, 'c-bordeaux'), (0.13, 0.03, 0.026, 'c-noir'), (0.2, -0.02, 0, 'c-tan')): A.tour(x, y, z, [(0.036, 0), (0.036, 0.013)], 'laiton', 10); A.tour(x, y, z + 0.012, [(0.038, 0), (0.038, 0.011), (0, 0.013)], m, 10)
    A.tour(-0.16, 0, 0, [(0.024, 0), (0.026, 0.005), (0.026, 0.07), (0.011, 0.1)], 'c-tan', 8); A.tour(-0.16, 0, 0.098, [(0.014, 0), (0.014, 0.025), (0, 0.027)], 'c-noir', 8)
def embauchoirs(A):
    """Une paire d'embauchoirs de cèdre : avant-pied, tige, talon et bouton de laiton."""
    for y, a in ((-0.045, 0.0), (0.05, 0.18)):
        c, q = math.cos(a), math.sin(a); T = lambda x, z: (x * c, y + x * q, z); A.fuseau(T(0.0, 0.034), T(0.13, 0.024), 0.036, 'c-cedre', 8, 4, 0.75, 0.4); membre(A, [T(-0.08, 0.045), T(0.02, 0.04)], 0.007, 'laiton', 5); A.fuseau(T(-0.13, 0.034), T(-0.07, 0.036), 0.031, 'c-cedre', 7, 3, 1.05, 0.6); A.tour(*T(-0.1, 0)[:2], 0.06, [(0.005, 0), (0.005, 0.02), (0.014, 0.026), (0.014, 0.034), (0, 0.04)], 'laiton', 6)
def cadre(nom, l, h, bois):
    """Un cadre accroché au mur, le dos à `d` = 0."""
    return lambda A: (A.bloc(-l / 2, l / 2, 0, 0.022, 0, h, bois, 'fgdhb'), A.face([(-l / 2 + 0.025, 0.024, 0.025), (l / 2 - 0.025, 0.024, 0.025), (l / 2 - 0.025, 0.024, h - 0.025), (-l / 2 + 0.025, 0.024, h - 0.025)], (nom, (0, 0, 1, 1)), (0, 1, 0)))
def etagere(bati, fond, rangs, l=1.3, h=2.2, p=0.3, base=0.4):
    """Un rayonnage de mur, chaussures vraies, à poser contre un mur de côté : tiroirs en bas, un filet de lumière sous chaque tablette. `rangs` : du bas vers le haut."""
    def f(A):
        A.pan(-l / 2, l / 2, base, h, 0.006, fond, 0.4); n = len(rangs); e = (h - base - 0.04) / n; R = random.Random(n * 7 + len(bati)); w = l / 2
        for g in (-1, 1): A.bloc(*sorted((g * w, g * (w - 0.03))), 0, p, 0, h, bati, 'fgdh', 0.6)
        A.bloc(-w + 0.03, w - 0.03, 0, p - 0.01, 0, base, bati, 'fh', 0.6); A.bloc(-w + 0.03, w - 0.03, 0, p, h - 0.04, h, bati, 'fah', 0.6)
        for k in range(2): x0 = -w + 0.05 + (l - 0.1) / 2 * k; x1 = x0 + (l - 0.1) / 2 - 0.02; A.bloc(x0, x1, p - 0.01, p + 0.006, 0.07, base - 0.05, bati, 'fbgdh', 0.6); A.bloc((x0 + x1) / 2 - 0.06, (x0 + x1) / 2 + 0.06, p + 0.006, p + 0.02, 0.2, 0.212, 'laiton', 'fbh')
        for i, r in enumerate(rangs):
            z = base + e * i; i and A.bloc(-w + 0.03, w - 0.03, 0, p - 0.02, z - 0.022, z, bati, 'fah', 0.6); A.pan(-w + 0.05, w - 0.05, z + e - 0.034, z + e - 0.024, p - 0.034, 'lumiere', k=2.4); m = len(r); g = (l - 0.12) / m
            for k, nom in enumerate(r):
                x = -w + 0.06 + g * (k + 0.5)
                if nom.startswith('c-'): [boite(A, x, p * 0.42, z + 0.112 * q, nom, R.uniform(-0.05, 0.05), l=min(0.31, g - 0.03), h=0.11) for q in range(2)]
                else: g_ = i % 2; chausse(A, nom, x, p * 0.5, z, (-1 if g_ else 1) * R.uniform(0.02, 0.1) + (math.pi if g_ else 0) + (0.5 if g < 0.32 else 0), False, mur=1 if g_ else -1)
    return f
def mur_baskets(rangs, fond, tab, l=1.5, h=2.1, cols=4):
    """Le mur de baskets : un panneau de couleur, une petite tablette par modèle, en quinconce ; à poser contre un mur, au-dessus d'un banc ou d'un meuble."""
    def f(A):
        A.bloc(-l / 2, l / 2, 0, 0.03, 0.3, h, fond, 'fgdh', 0.5); e = (h - 0.4) / len(rangs)
        for i, r in enumerate(rangs):
            z = 0.42 + e * i; g = l / (cols + 0.5)
            for k, nom in enumerate(r):
                if not nom: continue
                x = -l / 2 + g * (k + 0.5 + (0.5 if i % 2 else 0)); A.bloc(x - 0.15, x + 0.15, 0.03, 0.17, z - 0.014, z, tab, 'fgdha'); chausse(A, nom, x, 0.105, z, 0.06 if i % 2 else math.pi - 0.06, False, mur=-1 if i % 2 else 1)
    return f
def chausse_pied(A):
    """Les longs chausse-pieds dans leur pot de cuivre."""
    A.tour(0, 0, 0, [(0.075, 0), (0.085, 0.3), (0.08, 0.3), (0.07, 0.1)], 'laiton', 12)
    for x, y, m in ((-0.03, 0.0, 'c-noyer'), (0.035, 0.02, 'c-tan'), (0.0, -0.035, 'c-noir')): membre(A, [(x * 0.3, y * 0.3, 0.05), (x * 2.2, y * 2.2, 0.58)], 0.009, m, 4); A.fuseau((x * 2.1, y * 2.1, 0.55), (x * 2.7, y * 2.7, 0.7), 0.022, m, 5, 3, 0.4, 0.5)


PIECES = {
    **{n: (lambda A, n=n: chausse(A, n)) for n in MODELES}, 'presentoir-course': presentoir('course-corail', 'acier'), 'presentoir-escarpin': presentoir('escarpin', 'laiton', 0.16),
    'fauteuil-cuir': fauteuil('cuir'), 'fauteuil-vert': fauteuil('cuir-vert'), 'tabouret-noyer': tabouret('cuir', 'noyer'), 'tabouret-clair': tabouret('toile', 'bouleau'), 'banc-toile': banc('toile', 'bouleau'), 'banc-cuir': banc('cuir', 'noyer', 1.1), 'miroir-bas': miroir(0.52, 0.56, 'noyer', 0.3), 'miroir-pied': miroir(0.62, 1.6, 'laiton', 0.08), 'miroir-clair': miroir(0.7, 0.6, 'c-corail', 0.3),
    'gradins-noyer': gradins('noyer', nez='laiton'), 'gradins-blancs': gradins('c-laque', 1.0), 'gradins-bouleau': gradins('bouleau', 0.7, ((0.1, 0.22), (0.24, 0.22))), 'podium-noyer': podium('noyer', 0.28, 0.16, 'laiton'), 'podium-blanc': podium('c-laque', 0.34, 0.1), 'podium-haut': podium('c-jaune', 0.2, 0.34), 'cube-corail': cube('c-corail', 0.36, 0.3), 'cube-canard': cube('c-canard', 0.36, 0.2), 'cube-noyer': cube('noyer', 0.36, 0.28), 'table-basse': table('noyer', 'laiton', 0.9, 0.5, 0.42), 'table-bouleau': table('bouleau', 'c-laque', 1.2, 0.6, 0.42),
    'boites-maison': boites((('c-vert', None), ('c-kraft', None), ('c-vert', None), ('c-bordeaux', None)), 1), 'boites-crues': boites((('c-kraft', 'c-creme'), ('c-ecru', None), ('c-kraft', None)), 2), 'boites-vives': boites((('c-corail', 'c-blanc'), ('c-canard', None), ('c-jaune', None), ('c-blanc', 'c-corail'), ('c-marine', None)), 3), 'boite-maison': boite_ouverte('c-vert', 'c-soie', 'mocassin'), 'boite-vive': boite_ouverte('c-corail', 'c-soie', 'ville-blanche'),
    'cirage': cirage, 'embauchoirs': embauchoirs, 'chausse-pieds': chausse_pied, 'cadre-patron': cadre('patron', 0.5, 0.66, 'noyer'), 'affiche-course': cadre('affiche', 0.72, 0.95, 'c-blanc'),
    'etagere-bottier': etagere('noyer', 'c-vert', (('chelsea', 'bottine', 'chelsea', 'bottine'), ('derby', 'richelieu', 'boucle', 'derby'), ('mocassin', 'boucle', 'richelieu', 'mocassin'), ('babies', 'escarpin', 'babies', 'escarpin'), ('c-vert', 'c-kraft', 'c-bordeaux'))),
    'mur-corail': mur_baskets((('course-bleue', 'ville-blanche', 'course-menthe', 'toile'), ('montante-noire', 'course-bleue', 'ville-rose', 'montante-noire'), ('ville-blanche', 'toile', 'course-menthe', 'course-bleue'), ('course-menthe', 'montante-noire', 'ville-blanche', 'toile')), 'c-corail', 'c-laque'),
    'mur-canard': mur_baskets((('course-corail', 'ville-rose', 'toile', 'montante-rouge'), ('ville-blanche', 'montante-rouge', 'course-corail', 'toile'), ('toile', 'course-menthe', 'montante-rouge', 'ville-rose'), ('course-corail', 'ville-blanche', 'toile', 'course-menthe')), 'c-canard', 'bouleau'),
    'caisse': caisse, 'sacs-papier': sac_papier, 'spots': spots, 'suspension-laiton': suspension('laiton', 0.2), 'suspension-jaune': suspension('c-jaune', 0.22)}
# la boutique modèle, 8,4 m : (pièce, s, d, z), et un angle en degrés s'il y a lieu ; toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'fauteuil-cuir': (0, 1), 'fauteuil-vert': (0, 1), 'tabouret-noyer': None, 'tabouret-clair': None, 'banc-toile': None, 'banc-cuir': None}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
MURALES = ('cadre-patron', 'affiche-course', 'etagere-bottier', 'mur-corail', 'mur-canard')  # la sonde : le dos au mur
MODELE = [
    *[(n, 0.42 + 0.36 * (k % 11), -0.22 if k < 11 else -0.5, VITRINE) for k, n in enumerate(MODELES)], ('gradins-noyer', 5.0, -0.5, VITRINE), ('gradins-blancs', 6.1, -0.5, VITRINE), ('gradins-bouleau', 7.05, -0.5, VITRINE), ('podium-noyer', 2.6, -0.62, VITRINE), ('podium-blanc', 3.4, -0.6, VITRINE), ('podium-haut', 4.05, -0.62, VITRINE), ('cube-corail', 7.75, -0.7, VITRINE), ('cube-canard', 7.75, -0.28, VITRINE), ('presentoir-course', 2.6, -0.62, VITRINE + 0.16), ('presentoir-escarpin', 3.4, -0.6, VITRINE + 0.1),
    ('fauteuil-cuir', 1.2, -2.0, SOL, 14), ('fauteuil-vert', 2.2, -1.75, SOL, -12), ('tabouret-noyer', 1.15, -1.25, SOL, 90), ('tabouret-clair', 3.0, -1.3, SOL), ('banc-toile', 3.9, -1.75, SOL), ('banc-cuir', 5.3, -1.9, SOL), ('miroir-bas', 3.0, -2.2, SOL), ('miroir-pied', 4.8, -2.35, SOL), ('miroir-clair', 3.9, -2.3, SOL), ('cube-noyer', 5.8, -2.42, SOL), ('table-basse', 4.7, -1.2, SOL), ('table-bouleau', 6.1, -1.3, SOL),
    ('boites-maison', 6.45, -2.3, SOL), ('boites-crues', 2.2, -2.4, SOL), ('boites-vives', 1.77, -2.5, SOL), ('boite-maison', 4.5, -1.2, TABLE), ('boite-vive', 5.85, -1.3, TABLE), ('cirage', 4.95, -1.15, TABLE), ('embauchoirs', 6.4, -1.3, TABLE), ('chausse-pieds', 0.8, -2.4, SOL), ('cadre-patron', 5.3, -PROF, 1.55), ('affiche-course', 0.06, -0.55, 1.5, 90),
    ('etagere-bottier', 0.06, -1.75, SOL, 90), ('mur-corail', L - 0.06, -0.82, SOL, -90), ('mur-canard', 3.6, -PROF, SOL), ('caisse', 7.2, -1.9, COMPTOIR), ('sacs-papier', 7.9, -1.9, COMPTOIR), *[('spots', s, -0.95, HAUT - 0.01) for s in (1.2, 3.4, 5.6, 7.4)], ('suspension-laiton', 4.7, -1.4, 2.15), ('suspension-jaune', 6.1, -1.5, 2.15)]


# ---------------------------------------------------------------- l'adresse
def salle(A, panneaux, estrades=(), comptoir=None, sol='chene', mur='mur', meuble='noyer', estrade=None, tapis=None, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes. `panneaux` : ceux du mur du fond, de gauche à droite, par leur nom (`PANNEAUX`), `None` pour un pan de mur d'1,24 m, un `~` au bout pour
    le retourner ; ils gardent leur taille, le mur (`mur`) prend le reste en trumeaux égaux ; dessous un vrai meuble à tiroirs, dessus un bandeau. `estrades` : [(s0, s1)] derrière
    les glaces, dessus à `VITRINE` ; `comptoir` : (s0, s1) ; `sol`, `meuble`, `estrade` : leurs matières ; `tapis` : (s0, s1, d0, d1, matière)."""
    s0, s1 = 0.06, A.L - 0.06; l = [PANNEAUX[n.rstrip('~')][1] / TX if n else 1.24 for n in panneaux]; g = (s1 - s0 - sum(l)) / (len(l) + 1); h = BAS + HAUTP; e = 0.24
    if g < -1e-6: raise SystemExit('%s : les panneaux font %.2f m pour %.2f m' % (A.cle, sum(l), s1 - s0))
    if haut < h + 0.05: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, h))
    with A.dedans():
        E.piece(A, prof, haut, sol, mur, 'mur', 2.62, 0, 0.42 if sol == 'chene' else 0.0); A.part = 'mur'; A.pan(s0, s1, SOL, haut, -prof, mur, 1.4); x = s0 + g
        for nom, w in zip(panneaux, l):
            if nom:
                a, n = PANNEAUX[nom.rstrip('~')]; u0, u1 = (a + 0.5) / 704, (a + n - 0.5) / 704; u0, u1 = (u1, u0) if nom.endswith('~') else (u0, u1); d = -prof + 0.012; A.face([(x, d, BAS), (x + w, d, BAS), (x + w, d, h), (x, d, h)], ('fond', (u0, 0, u1, 1)), (0, 1, 0)); f = -prof + e; A.part = 'meuble'
                A.bloc(x, x + w, -prof, f + 0.1, SOL, BAS, meuble, 'fgdh', 1.3); A.bloc(x, x + w, -prof, f, h, min(haut, h + 0.24), meuble, 'fgdah', 1.3); A.pan(x + 0.04, x + w - 0.04, h - 0.012, h, f - 0.02, 'lumiere', k=2.4)
                for y in (x, x + w - 0.03): A.bloc(y, y + 0.03, -prof, f, BAS, h, meuble, 'fgd', 1.3)
                m = max(1, round(w / 0.6))
                for k in range(m): y0 = x + 0.02 + (w - 0.04) / m * k + 0.012; y1 = y0 + (w - 0.04) / m - 0.024; A.bloc(y0, y1, f + 0.1, f + 0.114, SOL + 0.07, BAS - 0.03, meuble, 'fgdh', 1.3); A.bloc((y0 + y1) / 2 - 0.06, (y0 + y1) / 2 + 0.06, f + 0.114, f + 0.128, SOL + 0.25, SOL + 0.262, 'laiton', 'fh')
            x += w + g; A.part = 'mur'
        for a, b in estrades: A.part = 'estrade'; A.bloc(a, b, -0.95, -0.06, VITRINE - 0.05, VITRINE, estrade or meuble, 'ha', 0.7); A.pan(a, b, SOL, VITRINE - 0.05, -0.95, estrade or meuble, dos=True)
        if comptoir:
            a, b = comptoir; n = max(1, round((b - a) / 0.8)); w = (b - a - 0.04) / n; A.part = 'comptoir'; A.bloc(a, b, -2.15, -1.7, SOL, COMPTOIR - 0.045, meuble, 'fgd', 0.7); A.bloc(a - 0.03, b + 0.03, -2.18, -1.66, COMPTOIR - 0.045, COMPTOIR, 'c-laque' if meuble != 'c-laque' else 'bouleau', 'fgdha', 0.7)
            for k in range(n): E.panneau(A, a + 0.02 + w * k + 0.02, a + 0.02 + w * (k + 1) - 0.02, SOL + 0.1, COMPTOIR - 0.09, -1.685, meuble, 0.014, 0.06)
        if tapis: a, b, d0, d1, c = tapis; A.part = 'tapis'; A.plat(a, b, d0, d1, SOL + 0.008, c, True, 0.5)
def poser(A, liste):
    """Les pièces de l'adresse : [(nom, s, d, z)], et un angle en degrés s'il y a lieu (positif : tournée vers la droite, vue de la rue)."""
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(panneaux=('souliers', None, None, None, 'baskets', 'cartons'), estrades=((0.2, 5.45), (5.45, 8.2)), comptoir=(6.8, 8.2))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        A.bloc(0.2, 8.2, -0.07, 0.08, SOL, 0.36, 'chene', 'fah'); A.bloc(0.2, 8.2, -0.07, 0.05, 2.59, 2.66, 'chene', 'fab')
        for a, b in ((0.0, 0.2), (2.79, 2.86), (5.38, 5.52), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'chene', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh'); A.face([(0, 0.15, 3.4), (L, 0.15, 3.4), (L, 1.2, 3.18), (0, 1.2, 3.18)], 'chene', (0, 0, 1)); A.pan(0, L, 2.76, 3.18, 1.2, 'chene')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
V1, V2, V3 = VITRINE + 0.12, VITRINE + 0.27, VITRINE + 0.42                            # les trois marches des gradins
DEMOS = {
    'etroite': dict(largeur=4.5, porte=(3.2, 4.3), salle=dict(panneaux=('souliers', 'bottes', None), estrades=((0.2, 3.05),), mur='c-vert', tapis=(0.9, 3.0, -2.35, -1.05, 'moquette')), pieces=[      # le bottier
        ('gradins-noyer', 0.85, -0.55, VITRINE), ('richelieu', 0.62, -0.35, V1, 12), ('derby', 1.05, -0.35, V1, -10), ('mocassin', 0.68, -0.55, V2, 6), ('boucle', 1.08, -0.55, V2, -14), ('bottine', 0.64, -0.75, V3, 10), ('chelsea', 1.06, -0.75, V3, 0),
        ('podium-noyer', 1.85, -0.58, VITRINE), ('presentoir-escarpin', 1.85, -0.58, VITRINE + 0.16, -8), ('babies', 2.4, -0.3, VITRINE, 14), ('babies', 2.5, -0.43, VITRINE, 2), ('cirage', 1.75, -0.17, VITRINE, 0), ('embauchoirs', 2.75, -0.62, VITRINE, -15),
        ('fauteuil-cuir', 1.25, -1.9, SOL, 38), ('tabouret-noyer', 2.3, -1.5, SOL, -75), ('miroir-bas', 2.75, -2.35, SOL, -12), ('etagere-bottier', 4.44, -1.95, SOL, -90), ('chausse-pieds', 0.55, -2.2, SOL), ('cadre-patron', 3.6, -PROF, 1.6), ('cadre-patron', 0.06, -1.45, 1.45, 90), ('boites-maison', 3.45, -2.6, SOL, 6), ('suspension-laiton', 1.7, -1.5, 2.15), ('spots', 1.0, -0.95, HAUT - 0.01), ('spots', 2.5, -0.95, HAUT - 0.01)]),
    'large': dict(largeur=11.0, porte=(4.9, 6.1), salle=dict(panneaux=('baskets', 'courses', 'baskets~', None, 'courses~', 'cartons', 'cartons~', 'cartons'), estrades=((0.2, 4.7), (6.3, 10.8)), comptoir=(6.9, 8.3), sol='sol-clair', mur='c-canard', meuble='c-laque', estrade='bouleau', tapis=(1.6, 4.4, -2.45, -1.15, 'c-jaune')),      # les baskets
        lampes=[*LAMPES, (9.0, -1.5, 2.6, 1.2), (10.2, -1.5, 2.6, 1.0), (9.2, -0.25, 2.6, 0.95), (10.4, -0.25, 2.6, 0.8), (9.4, -2.35, 2.7, 0.9)], pieces=[
        ('gradins-blancs', 1.0, -0.55, VITRINE), ('course-corail', 0.75, -0.35, V1, 10), ('ville-blanche', 1.25, -0.35, V1, -8), ('course-menthe', 1.02, -0.55, V2, -6), ('montante-rouge', 1.0, -0.75, V3, 6), ('montante-noire', 2.15, -0.35, VITRINE, 16), ('podium-blanc', 3.2, -0.5, VITRINE), ('presentoir-course', 3.2, -0.5, VITRINE + 0.1, -10), ('ville-rose', 2.68, -0.25, VITRINE, 16), ('cube-corail', 4.2, -0.55, VITRINE, 12), ('course-bleue', 4.2, -0.55, VITRINE + 0.3, -14),
        ('boite-vive', 6.9, -0.4, VITRINE, 10), ('cube-canard', 7.75, -0.5, VITRINE, -10), ('montante-rouge', 7.75, -0.5, VITRINE + 0.2, 12), ('gradins-bouleau', 8.9, -0.5, VITRINE), ('course-bleue', 8.88, -0.39, VITRINE + 0.1, 8), ('ville-rose', 8.9, -0.61, VITRINE + 0.24, -10), ('course-menthe', 9.9, -0.3, VITRINE, 14),
        ('banc-toile', 2.9, -1.85, SOL, 22), ('miroir-clair', 4.25, -1.75, SOL, -62), ('boites-vives', 1.9, -1.9, SOL, 10), ('mur-corail', 10.94, -1.6, SOL, -90), ('affiche-course', 5.9, -PROF, 1.4), ('affiche-course', 0.06, -1.75, 1.35, 90), ('caisse', 7.5, -1.92, COMPTOIR), ('suspension-jaune', 3.0, -1.7, 2.15), ('spots', 1.6, -0.95, HAUT - 0.01), ('spots', 9.0, -0.95, HAUT - 0.01)])}
