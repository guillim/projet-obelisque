"""T1390 (docs/lieux/devantures-hd.md, « Les chaînes de restauration rapide ») : la base commune des chaînes, sans marque ni prix.

Une chaîne = `metier_<nom>.py`, un jeu de réglages et rien d'autre : `CH.installer(globals(), REGLAGES)`. Ici : la cuisine, les caisses, les bornes, les
banquettes, la salle, et `disposer`, qui range une façade de n'importe quelle largeur. Les pièces du comptoir rapide (T1051) viennent de `metier_rapide.py`,
jamais modifié d'ici : son atlas et ses boutiques ne bougent pas.
  REGLAGES = dict(nom='…',
    matieres={…}, couleurs={…}      ce qui change des tables d'ici. `c-fond` : murs et bornes ; `c-accent` : les touches vives ; `c-rouge` : cornets, gobelets
    cuisine=(motif, {teintes}), salon=(motif, {teintes})      les deux pans peints du mur du fond, pris dans `MOTIFS`
    menus=[(fond, encre, titre, [(dessin, 'NOM'), …]), …]     trois panneaux ou quatre, de gauche à droite ; `dessin` : une fonction de `PLATS`
    borne=(fond, encre, titre, [dessins]), affiche=(fond, bande, dessin, titre)
    bas='lames', comptoir='lames', chaises=(…), tabouret='…', lampe='…')      matières et pièces ; `bas` : des murs de côté
  Facultatif (T1391) : `pieces={nom: dessin}`, des pièces à la chaîne, à la place de celles d'ici ou en plus ; `caisson`, `paroi` : matières du caisson des menus et du mur
  derrière les bornes ; `tablette` : la pièce posée sur la tablette de vitrine ; `'mural'`, pour `bas`, `comptoir`, `paroi` : le mur peint du salon, prolongé ; `bord` : où
  commence la bande répétée au bord du salon, hors de l'ombre de la hotte voisine. Un pan peint peut être une fonction au lieu d'un nom de `MOTIFS`.
  Facultatif (T1392) : `comptoir` prend aussi une fonction de dessin ; `salle={…}` : les réglages de la pièce, `plafond`, `motif` (voir `salle`), `cotes` (le haut des
  murs de côté, matière ou fonction)."""
import math, random

import numpy as np

import etalages_pres as E
import metier_cafe as CA
import metier_rapide as RA
from devanture_pres import Atelier, Palette, Peinture, bruit, lin
from etalages_pres import SOL, feuille, mot, teinte
from metier_rapide import C, D0, D1, DP, K, PLAN, T, B, _carreaux, _disque, burger, frites, oeuf, verre

PROF, HAUT, AMBIANCE, CHAUD = 3.0, 2.95, 0.66, (1.06, 1.0, 0.9)
MUR, PAN = 5.52, 2.76                                                               # le mur peint : deux pans, la cuisine puis le salon, à 128 texels par mètre
ZM, LM, HM = 2.03, 1.14, 0.416                                                      # un panneau de menu : son bas, sa largeur, sa hauteur
LAME = PAN / 30                                                                     # une lame de bois du salon
MODULE = 1.16                                                                       # une place de banquette, sa table et sa chaise
ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 608, 512, 640)))
MATIERES = {
    'chene': ((214, 172, 120), 'bois', 0.16, 0.55, 0.0, 4), 'inox': ((196, 199, 201), 'brosse', 0.08, 0.5, 0.5, 3), 'lames': ((214, 172, 120), 'bois', 0.14, 0.6, 0.0, 5), 'tuile': ((40, 84, 62), 'peint', 0.06, 0.25, 0.0, 6),
    'carreau': ((212, 196, 172), 'pierre', 0.06, 0.45, 0.0, 7), 'skai': ((44, 92, 66), 'peint', 0.08, 0.45, 0.0, 8), 'pain': ((222, 160, 90), 'croute', 0.16, 0.6, 0.0, 10)}
COULEURS = {n: c for n, c in RA.COULEURS.items() if n not in ('braise', 'c-grille', 'c-oignon', 'c-concombre', 'c-mais', 'c-patate', 'c-anthracite', 'c-sapin')}
COULEURS.update({'c-fond': (32, 70, 52), 'c-accent': (240, 184, 58), 'c-rose': (236, 156, 160)})


# ---------------------------------------------------------------- les plats dessinés : (d, x, y, r), sans marque
def cornet(c, rond=(250, 240, 214)):
    def f(d, x, y, r):
        R = random.Random(4)
        for k in range(11): a = -0.5 + 0.1 * k; h = R.uniform(0.6, 1.0); d.polygon([(x + (a - 0.07) * r, y), (x + (a + 0.07) * r, y), (x + (a * 1.25 + 0.07) * r, y - h * r), (x + (a * 1.25 - 0.07) * r, y - h * r)], fill=(250, 208, 100) if k % 2 else (232, 172, 66))
        d.polygon([(x - 0.62 * r, y - 0.25 * r), (x + 0.62 * r, y - 0.25 * r), (x + 0.46 * r, y + 0.8 * r), (x - 0.46 * r, y + 0.8 * r)], fill=c); d.rectangle([x - 0.5 * r, y + 0.2 * r, x + 0.5 * r, y + 0.36 * r], fill=rond)
    return f
def gobelet(c): return lambda d, x, y, r: RA._verre(d, x, y, r, c)
def double(d, x, y, r): RA._burger(d, x, y + 0.1 * r, r * 0.98); d.rounded_rectangle([x - 0.96 * r, y + 0.5 * r, x + 0.96 * r, y + 0.68 * r], radius=int(r * 0.08) + 1, fill=(92, 50, 32)); d.rounded_rectangle([x - 0.9 * r, y + 0.68 * r, x + 0.9 * r, y + 0.9 * r], radius=int(r * 0.1) + 1, fill=(206, 132, 62))
def croustillants(d, x, y, r):
    d.polygon([(x - 0.95 * r, y + 0.1 * r), (x + 0.95 * r, y + 0.1 * r), (x + 0.75 * r, y + 0.85 * r), (x - 0.75 * r, y + 0.85 * r)], fill=(246, 240, 226)); R = random.Random(2)
    for a, b in ((-0.6, 0.0), (-0.15, 0.06), (0.35, 0.0), (0.68, 0.06), (-0.38, -0.32), (0.1, -0.34), (0.5, -0.28)): q = R.uniform(0.25, 0.32) * r; d.ellipse([x + a * r - q, y + b * r - q * 0.8, x + a * r + q, y + b * r + q * 0.8], fill=(214, 142, 62)); d.ellipse([x + a * r - q * 0.6, y + b * r - q * 0.6, x + a * r + q * 0.3, y + b * r], fill=(236, 176, 92))
def salade(d, x, y, r):
    R = random.Random(6); [d.ellipse([x + a * r - 0.3 * r, y + b * r - 0.2 * r, x + a * r + 0.3 * r, y + b * r + 0.2 * r], fill=c) for a, b, c in [(R.uniform(-0.65, 0.65), R.uniform(-0.35, 0.05), ((112, 164, 58), (156, 196, 88), (84, 134, 50))[k % 3]) for k in range(13)]]
    [d.ellipse([x + a * r - 0.15 * r, y + b * r - 0.13 * r, x + a * r + 0.15 * r, y + b * r + 0.13 * r], fill=(214, 58, 40)) for a, b in ((-0.45, -0.1), (0.1, -0.25), (0.5, -0.02))]; d.pieslice([x - r, y - 0.85 * r, x + r, y + 0.9 * r], 0, 180, fill=(246, 240, 226))
def glace(d, x, y, r):
    d.polygon([(x - 0.55 * r, y - 0.1 * r), (x + 0.55 * r, y - 0.1 * r), (x + 0.36 * r, y + 0.85 * r), (x - 0.36 * r, y + 0.85 * r)], fill=(250, 246, 238)); [d.ellipse([x - l * r, y - (h + 0.22) * r, x + l * r, y - (h - 0.2) * r], fill=c) for l, h, c in ((0.58, 0.16, (255, 250, 238)), (0.44, 0.44, (244, 236, 220)), (0.27, 0.7, (255, 250, 238)))]
    d.polygon([(x - 0.42 * r, y - 0.42 * r), (x + 0.2 * r, y - 0.78 * r), (x + 0.42 * r, y - 0.3 * r), (x + 0.16 * r, y - 0.42 * r), (x + 0.02 * r, y - 0.1 * r), (x - 0.16 * r, y - 0.42 * r)], fill=(110, 62, 36))
def muffin(d, x, y, r): d.polygon([(x - 0.7 * r, y + 0.05 * r), (x + 0.7 * r, y + 0.05 * r), (x + 0.5 * r, y + 0.85 * r), (x - 0.5 * r, y + 0.85 * r)], fill=(206, 158, 100)); d.ellipse([x - 0.9 * r, y - 0.65 * r, x + 0.9 * r, y + 0.3 * r], fill=(140, 88, 52)); [d.ellipse([x + a * r - 0.1 * r, y + b * r - 0.08 * r, x + a * r + 0.1 * r, y + b * r + 0.08 * r], fill=(70, 42, 28)) for a, b in ((-0.5, -0.15), (-0.1, -0.4), (0.35, -0.3), (0.6, 0.0), (0.1, 0.0))]
def tasse(d, x, y, r): d.polygon([(x - 0.52 * r, y - 0.5 * r), (x + 0.52 * r, y - 0.5 * r), (x + 0.38 * r, y + 0.85 * r), (x - 0.38 * r, y + 0.85 * r)], fill=(250, 246, 238)); d.rectangle([x - 0.47 * r, y - 0.05 * r, x + 0.47 * r, y + 0.4 * r], fill=(170, 116, 72)); d.ellipse([x - 0.56 * r, y - 0.66 * r, x + 0.56 * r, y - 0.36 * r], fill=(112, 70, 44))
PLATS = dict(burger=RA._burger, double=double, cornet=cornet, gobelet=gobelet, croustillants=croustillants, salade=salade, glace=glace, muffin=muffin, tasse=tasse)


def _menu(fond, encre, titre, plats):
    """Un panneau allumé : son titre, un filet, ses plats, chacun son nom."""
    def f(d, w, h):
        d.rectangle([0, 0, w, h], fill=fond); mot(d, w / 2, h * 0.215, h * 0.15, titre, encre, 0.2); n = len(plats); d.rectangle([w * 0.03, h * 0.27, w * 0.97, h * 0.285], fill=encre)
        for k, (q, nom) in enumerate(plats): x = w * (0.02 + 0.96 * (k + 0.5) / n); q(d, x, h * 0.565, min(h * 0.24, w * 0.4 / n)); mot(d, x, h * 0.955, h * 0.092, nom, encre, 0.17, 0.24)
    return f
def _borne(fond, encre, titre, plats, decale=0):
    """L'écran d'une borne : un titre, six plats sur des cartes claires, le bouton de commande."""
    def f(d, w, h):
        d.rectangle([0, 0, w, h], fill=(250, 246, 236)); d.rectangle([0, 0, w, h * 0.15], fill=fond); mot(d, w / 2, h * 0.11, h * 0.062, titre, (252, 248, 236), 0.19)
        for k in range(6):
            x, y = w * (0.27 + 0.46 * (k % 2)), h * (0.275 + 0.225 * (k // 2)); d.rounded_rectangle([x - w * 0.205, y - h * 0.095, x + w * 0.205, y + h * 0.105], radius=int(w * 0.03), fill=(236, 226, 204) if (k + decale) % 5 else encre); plats[(k + decale) % len(plats)](d, x, y, h * 0.062)
        d.rounded_rectangle([w * 0.08, h * 0.875, w * 0.92, h * 0.97], radius=int(w * 0.05), fill=encre); mot(d, w / 2, h * 0.94, h * 0.038, 'COMMANDER', (40, 36, 28), 0.2)
    return f
def _affiche(fond, bande, plat, titre):
    def f(d, w, h): d.rectangle([0, 0, w, h], fill=fond); d.rectangle([0, h * 0.56, w, h], fill=bande); plat(d, w / 2, h * 0.5, w * 0.34); mot(d, w / 2, h * 0.9, h * 0.075, titre, (252, 246, 230), 0.17)
    return f


# ---------------------------------------------------------------- les deux pans peints du mur du fond : (p, x0, largeur, hasard, teintes)
def passe_plat(p, a, l, R, t):
    """La cuisine ouverte : carreaux, grand passe allumé sur l'inox, hotte, rampe de boîtes prêtes, étagère de gobelets."""
    H = p.H; _carreaux(p, a, a + l, 0, H, 0.2, 0.1, t['carreau'], R, t['joint']); x0, x1, y0, y1 = a + 0.14, a + l - 0.14, 1.08, 2.0; z, X, Y = p._zone(x0, x1, y0, y1)
    p.e[z] = 0; p.c[z] = lin((236, 232, 220)) * (0.82 + 0.5 * np.exp(-((Y - 1.9) / 0.5) ** 2))[..., None]; p.boite(x0, x1, 1.72, y1, 0.05, (198, 202, 204)); p.boite(x0, x1, 1.68, 1.73, 0.08, (222, 225, 226))
    [p.boite(x0 + 0.14 + 0.6 * k, x0 + 0.54 + 0.6 * k, 1.685, 1.705, 0.085, (255, 240, 206), 1.7) for k in range(4)]; p.boite(x0, x1, 1.4, 1.42, 0.05, (186, 190, 192)); x = x0 + 0.06
    while x < x1 - 0.22:                                                             # au fond de la cuisine, les bacs et les piles de boîtes
        l_ = R.uniform(0.13, 0.22); h = R.uniform(0.08, 0.21); c = R.choice(((198, 202, 204), (176, 181, 184), t['boite'], (240, 234, 218), (212, 166, 110), (198, 202, 204))); p.boite(x, x + l_, 1.42, 1.42 + h, 0.05, teinte(R, c, 0.05)); p.boite(x + 0.01, x + l_ - 0.01, 1.42 + h * 0.5, 1.42 + h * 0.56, 0.056, tuple(v * 0.78 for v in c)); x += l_ + R.uniform(0.01, 0.06)
    p.boite(x0, x1, y0 - 0.02, y0 + 0.035, 0.12, (212, 216, 218)); [p.boite(x, x + 0.045, y0 - 0.02, y1 + 0.045, 0.04, t['cadre']) for x in (x0 - 0.045, x1)]; p.boite(x0 - 0.045, x1 + 0.045, y1, y1 + 0.045, 0.045, t['cadre']); x = x0 + 0.08
    while x < x1 - 0.2:                                                              # la rampe chaude : des burgers emballés, des boîtes, chacun sa teinte
        c = R.choice((t['boite'], (246, 240, 226), t['accent'], (246, 240, 226))); w = R.uniform(0.12, 0.15); p.boite(x, x + w, y0 + 0.035, y0 + 0.095, 0.15, teinte(R, c, 0.05)); p.boite(x + 0.006, x + w - 0.006, y0 + 0.1, y0 + 0.14, 0.145, teinte(R, c, 0.05)); R.random() < 0.4 and p.boite(x + 0.01, x + w - 0.01, y0 + 0.145, y0 + 0.2, 0.14, teinte(R, t['boite'], 0.06)); x += w + R.uniform(0.02, 0.09)
def fresque(p, a, l, R, t):
    """Le salon : lames de bois jusqu'aux dossiers, puis un grand mur uni où s'empilent les couches d'un burger, en aplats."""
    H = p.H; p.boite(a, a + l, 0, H, 0.0, t['mur']); z, X, Y = p._zone(a, a + l, 0, H); p.c[z] *= (1 + 0.05 * bruit(X.shape[0], X.shape[1], (26, 40), 5))[..., None]; n = round(l / LAME); w = l / n
    for k in range(n): p.boite(a + w * k + 0.008, a + w * (k + 1) - 0.006, 0, 1.18, 0.03, teinte(R, t['bois'], 0.07))
    p.boite(a, a + l, 1.18, 1.215, 0.05, tuple(v * 0.9 for v in t['bois'])); m = a + l / 2
    def couche(y0, y1, d, c, e=0.012):
        h = (y1 - y0) / 2; z, X, Y = p._zone(m - d, m + d, y0, y1); p._poser(z, np.maximum(np.abs(X - m) - d + h, 0) ** 2 + (Y - y0 - h) ** 2 < h * h, np.full(X.shape, e), c)
    for y0, y1, d, c in t['couches']: couche(y0, y1, d, c)
    y, d, c = t['dessus']; z, X, Y = p._zone(m - d, m + d, y, H); p._poser(z, (((X - m) / d) ** 2 + ((Y - y) / (H - 0.14 - y)) ** 2 < 1), np.full(X.shape, 0.012), c)
    for q, v in ((-0.5, 0.4), (-0.22, 0.66), (0.08, 0.5), (0.36, 0.62), (0.62, 0.3), (-0.05, 0.26), (-0.72, 0.18), (0.34, 0.24)): p.boule(m + q * d, y + v * (H - 0.14 - y), 0.03, 0.014, 0.014, t['graine'], a=q)
MOTIFS = {'passe-plat': passe_plat, 'fresque': fresque}


# ---------------------------------------------------------------- les pièces de toute chaîne
def face_a(f, angle):
    """La pièce `f` dessinée déjà tournée de `angle` : en jeu, toute une pièce a la normale de la façade ; tournée par sa pose, elle prendrait la lumière de l'envers et sortirait orangée."""
    def g(A):
        p = A.poses[A.pose]; A.poses[A.pose] = (*p[:4], p[4] + angle)
        try: f(A)
        finally: A.poses[A.pose] = p
    return g
def menu(n):
    """Un panneau de menu allumé, à poser à `ZM` ; il pend du caisson du comptoir."""
    def f(A): w = LM / 2; A.pan(-w, w, 0, HM, 0.02, ('menu-%d' % n, (0, 0, 1, 1)), k=1.75); A.pan(-w, w, 0, HM, -0.03, 'c-noir', dos=True); [A.bloc(-w, w, -0.03, 0.026, z, z + 0.012, 'c-noir', 'fhb') for z in (-0.012, HM)]; [A.bloc(x, x + 0.01, -0.03, 0.026, 0, HM, 'c-noir', 'fgd') for x in (-w - 0.005, w - 0.005)]
    return f
def borne(n):
    """La borne de commande, à poser au sol : socle, mât plein, écran debout allumé, lecteur de carte, liseré vif."""
    def f(A):
        w, p = 0.29, 0.07; A.bloc(-0.27, 0.27, -0.2, 0.2, 0, 0.03, 'c-noir', 'fgdh'); A.bloc(-w, w, -p, p, 0.03, 1.86, 'c-fond', 'fgdah', 0.9); A.bloc(-w + 0.02, w - 0.02, p, p + 0.02, 0.9, 1.78, 'c-noir', 'fgdhb')
        A.pan(-0.235, 0.235, 0.925, 1.755, p + 0.022, ('borne-' + n, (0, 0, 1, 1)), k=1.7); A.pan(-w, w, 1.815, 1.835, p + 0.002, 'c-accent', k=1.2); A.bloc(-0.17, 0.17, p, p + 0.05, 0.16, 0.82, 'chene', 'fgdh')
        A.bloc(0.03, 0.13, p + 0.05, p + 0.09, 0.63, 0.78, 'c-noir', 'fgdhb'); A.pan(0.045, 0.115, 0.72, 0.765, p + 0.092, 'c-turquoise', k=1.3); A.pan(-0.13, -0.02, 0.7, 0.712, p + 0.052, 'c-noir'); A.face([(-0.115, p + 0.053, 0.64), (-0.035, p + 0.053, 0.64), (-0.035, p + 0.075, 0.702), (-0.115, p + 0.053, 0.702)], 'c-papier', (0, 1, 0.2))
    return f
def banquette(A):
    """Une place de banquette, `MODULE` de large : socle noir, assise et dossier matelassés, chant de bois. Le dos contre le mur (à poser à 30 cm)."""
    w = MODULE / 2; A.pan(-w, w, 0, 0.1, 0.2, 'c-noir'); A.bloc(-w, w, -0.27, 0.22, 0.1, 0.33, 'chene', 'fgd'); Q = [(0.22, 0.33), (0.255, 0.35), (0.262, 0.42), (0.235, 0.455), (-0.12, 0.44)]
    A.moulure(-w, w, Q, 'skai'); A.moulure(-w, w, [(-0.12, 0.43), (-0.1, 0.5), (-0.135, 0.9), (-0.16, 0.965), (-0.22, 0.975)], 'skai'); A.bloc(-w, w, -0.28, -0.2, 0.975, 1.03, 'chene', 'fgdh')
    for g in (-1, 1): A.face([(g * w, -0.27, 0.33), (g * w, 0.24, 0.33), (g * w, 0.235, 0.455), (g * w, -0.27, 0.44)], 'skai', (g, 0, 0)); A.face([(g * w, -0.27, 0.44), (g * w, -0.11, 0.44), (g * w, -0.15, 0.96), (g * w, -0.27, 0.975)], 'skai', (g, 0, 0))
def desserts(A):
    """La vitrine à desserts du comptoir, 80 cm : muffins et beignets dessus, biscuits dessous, derrière des montants d'inox."""
    R = random.Random(21); w, p = 0.4, 0.17; A.bloc(-w, w, -p, p, 0, 0.05, 'chene', 'fagdh'); A.bloc(-w + 0.01, w - 0.01, -p + 0.01, p - 0.03, 0.19, 0.2, 'c-blanc', 'fhb'); A.bloc(-w, w, -p, p, 0.385, 0.4, 'inox', 'fagdhb'); A.pan(-w + 0.01, w - 0.01, 0.368, 0.384, p - 0.05, 'lumiere', k=2.4)
    [A.bloc(x, x + 0.012, y, y + 0.012, 0.05, 0.385, 'inox', 'fgd') for x in (-w, w - 0.012) for y in (-p, p - 0.012)]
    for k in range(4): x, y = -0.3 + 0.1 * k + R.uniform(-0.008, 0.008), 0.05 + R.uniform(-0.015, 0.02); A.tour(x, y, 0.2, [(0.026, 0), (0.036, 0.045)], ('c-kraft', 'c-papier')[k % 2], 8); oeuf(A, (x, y, 0.247), (0.045, 0.043, R.uniform(0.032, 0.042)), ('c-chocolat', 'c-frite2', 'c-steak', 'c-frite2')[k], 8, 3, R, R.uniform(0, 3), True)
    for k in range(3):                                                               # des beignets à glaçage : un anneau, le dessous doré
        x, y = 0.12 + 0.105 * k, 0.055 + R.uniform(-0.01, 0.01); A.tour(x, y, 0.2, [(0.03, 0.002), (0.048, 0.018)], 'c-frite2', 9); A.tour(x, y, 0.218, [(0.048, 0), (0.04, 0.02), (0.027, 0.024), (0.013, 0.012), (0.011, 0)], ('c-rose', 'c-chocolat', 'c-blanc')[k], 9)
    for k in range(6): x = -0.28 + 0.11 * k + R.uniform(-0.01, 0.01); [_disque(A, x + R.uniform(-0.006, 0.006), 0.05 + R.uniform(-0.012, 0.012), 0.051 + 0.014 * i, 0.041, 0, 0.012, ('c-frite2', 'c-chocolat', 'c-kraft')[(k + i) % 3], R, 7) for i in range(1 + k % 2)]
def boites(A):
    """La rampe chaude du plan de cuisine, 1 m : deux pentes d'inox, des boîtes et des burgers emballés, jamais alignés."""
    R = random.Random(19); w = 0.5; A.bloc(-w, w, -0.2, -0.17, 0, 0.62, 'inox', 'fgdah'); [A.bloc(x, x + 0.02, -0.17, 0.17, 0, 0.62, 'inox', 'fgdh') for x in (-w, w - 0.02)]; A.bloc(-w, w, -0.2, 0.17, 0.6, 0.64, 'inox', 'fgdhb'); A.pan(-w + 0.04, w - 0.04, 0.585, 0.599, 0.1, 'lumiere', k=2.4)
    for z in (0.06, 0.33):
        A.face([(-w + 0.02, 0.17, z), (w - 0.02, 0.17, z), (w - 0.02, -0.17, z + 0.05), (-w + 0.02, -0.17, z + 0.05)], 'inox', (0, 0.15, 1)); A.pan(-w + 0.02, w - 0.02, z - 0.02, z + 0.03, 0.172, 'inox')
        for k in range(7):
            x, y, l = -0.4 + 0.132 * k + R.uniform(-0.01, 0.01), 0.06 + R.uniform(-0.05, 0.03), R.uniform(0.046, 0.054); m = R.choice(('c-papier', 'c-rouge', 'c-accent', 'c-kraft')); n = R.choice((1, 1, 2)); b = z + 0.033 - 0.15 * y
            if R.random() < 0.2: continue
            for i in range(n): q = b + 0.078 * i; A.face([(x - l * 0.85, y + l * 0.85, q), (x + l * 0.85, y + l * 0.85, q), (x + l, y + l, q + 0.036), (x - l, y + l, q + 0.036)], m, (0, 1, -0.2)); A.face([(x - l, y + l, q + 0.038), (x + l, y + l, q + 0.038), (x + l * 0.8, y + l * 0.8, q + 0.073), (x - l * 0.8, y + l * 0.8, q + 0.073)], m, (0, 1, 0.3)); A.face([(x - l * 0.8, y + l * 0.8, q + 0.073), (x + l * 0.8, y + l * 0.8, q + 0.073), (x + l * 0.8, y - l * 0.8, q + 0.073), (x - l * 0.8, y - l * 0.8, q + 0.073)], m, (0, 0, 1)); [A.face([(x + g * l, y + l, q), (x + g * l, y - l, q), (x + g * l * 0.85, y - l * 0.85, q + 0.073), (x + g * l * 0.85, y + l * 0.85, q + 0.073)], m, (g, 0, 0.1)) for g in (-1, 1)]
def fontaine(A):
    """La fontaine à boissons du plan de cuisine, 60 cm : caisson noir, cinq touches de couleur, leurs becs, des gobelets qui se remplissent."""
    w = 0.3; A.bloc(-w, w, -0.2, 0.04, 0, 0.72, 'c-noir', 'fgdh'); A.bloc(-w, w, 0.04, 0.19, 0.44, 0.72, 'c-noir', 'fgdhb'); A.bloc(-w, w, 0.04, 0.2, 0, 0.04, 'inox', 'fgdh'); A.pan(-w + 0.02, w - 0.02, 0.06, 0.43, 0.042, 'inox')
    for k, m in enumerate(('c-orange', 'c-bleu', 'c-salade', 'c-accent', 'c-vin')): x = -0.22 + 0.11 * k; A.pan(x - 0.042, x + 0.042, 0.53, 0.67, 0.192, m, k=1.35); A.pan(x - 0.042, x + 0.042, 0.5, 0.515, 0.192, 'c-papier', k=1.2); A.bloc(x - 0.012, x + 0.012, 0.1, 0.125, 0.385, 0.44, 'c-gris', 'fgd')
    verre(A, -0.11, 0.115, 0.04, 'c-rouge', 1.0); verre(A, 0.22, 0.12, 0.04, 'c-rouge', 1.0)
def tri(A):
    """Le meuble de tri et de dépose des plateaux, au sol : deux trappes, un cadre de bois, une pile de plateaux pas droite."""
    R = random.Random(5); w, p = 0.42, 0.24; A.bloc(-w, w, -p, p, 0.07, 1.1, 'c-fond', 'fgd', 0.7); A.bloc(-w + 0.03, w - 0.03, -p, p - 0.04, 0, 0.07, 'c-noir', 'fgd'); A.bloc(-w - 0.015, w + 0.015, -p, p + 0.02, 1.1, 1.135, 'chene', 'fgdhb')
    for x in (-0.205, 0.205): A.pan(x - 0.16, x + 0.16, 0.78, 1.0, p + 0.003, 'c-noir'); A.bloc(x - 0.145, x + 0.145, p, p + 0.012, 0.8, 0.95, 'inox', 'fgdhb'); A.pan(x - 0.16, x + 0.16, 0.14, 0.7, p + 0.003, 'chene', k=0.62)
    for k in range(6): x, y = 0.12 + R.uniform(-0.02, 0.02), R.uniform(-0.015, 0.015); A.bloc(x - 0.2, x + 0.2, y - 0.15, y + 0.15, 1.136 + 0.018 * k, 1.148 + 0.018 * k, ('c-vin', 'c-chocolat')[k % 2], 'fgdh')
def affiche(A):
    """L'affiche de la maison au mur, 52 × 73 cm."""
    w, h = 0.26, 0.365; A.pan(-w, w, -h, h, 0.014, ('affiche', (0, 0, 1, 1)), k=1.25); [A.bloc(-w - 0.02, w + 0.02, 0, 0.02, z, z + 0.02, 'chene', 'fhb') for z in (-h - 0.02, h)]; [A.bloc(x, x + 0.02, 0, 0.02, -h, h, 'chene', 'fgd') for x in (-w - 0.02, w)]
def panneau(n, l):
    """Une enseigne de salle, un mot clair sur fond de la maison, pendue au plafond (à poser à z = 2,16)."""
    def f(A): w, h = l / 2, 0.2; A.pan(-w, w, 0, h, 0.016, (n, (0, 0, 1, 1)), k=1.5); A.bloc(-w - 0.01, w + 0.01, -0.016, 0.014, -0.01, h + 0.01, 'c-noir', 'fgdhba'); [A.tour(x, 0, h + 0.01, [(0.005, 0), (0.005, HAUT - 2.16 - h - 0.01)], 'c-noir', 3) for x in (-w * 0.7, w * 0.7)]
    return f
def tambour(A):
    """Le grand abat-jour de lames de bois, diffuseur clair dessous (à poser à z = 2,1)."""
    A.tour(0, 0, 0, [(0.24, 0), (0.24, 0.2)], 'lames', 14); A.tour(0, 0, 0.2, [(0.24, 0), (0.02, 0.012)], 'chene', 14); A.tour(0, 0, 0.015, [(0, 0), (0.235, 0.0)], 'lumiere', 14, k=2.3); A.tour(0, 0, 0.212, [(0.004, 0), (0.004, HAUT - 2.1 - 0.212)], 'c-noir', 3)


COMMUNES = {'borne-a': borne('a'), 'borne-b': borne('b'), 'banquette': banquette, 'desserts': desserts, 'boites': boites, 'fontaine': fontaine, 'tri-droite': face_a(tri, -90), 'tri-gauche': face_a(tri, 90), 'affiche': affiche, 'panneau-borne': panneau('p-borne', 1.25), 'panneau-retrait': panneau('p-retrait', 0.875), 'tambour': tambour,
            **{n: RA.PIECES[n] for n in ('plateau-burger', 'bac-frites', 'caisse', 'gobelets', 'sacs', 'table-chene', 'tablette', 'plante-haute')}}


# ---------------------------------------------------------------- la salle
def mural(A, P, a, b, z0, z1, n, k=1.0):
    """Le matériau `'mural'` : le bas du pan du salon (sous son motif : 1,2 m), tendu de `a` à `b`. `P(s, z)` : le point. La lumière est peinte : rien à couper."""
    while b - a > 1e-3: e = min(b, a + PAN); A.face([P(a, z0), P(e, z0), P(e, z1), P(a, z1)], ('fond', (PAN / MUR, (z0 - SOL) / (HAUT - SOL), (PAN + e - a) / MUR, (z1 - SOL) / (HAUT - SOL))), n, k=k); a = e
def salle(A, comptoir, zones, plan=None, bas='lames', facade='lames', prof=PROF, haut=HAUT, caisson='chene', bord=0.0, motif=2 * LAME, cotes='c-fond', plafond='c-blanc'):
    """`comptoir`, `plan` : (s0, s1) ou None. `zones` : le mur du fond, [(s0, s1, 'cuisine' | 'salon' | matière)], sans trou. `motif` : la largeur, à partir de `bord`, qui se
    répète quand le mur est plus large que le salon peint. `facade(A, a, b, z0, z1)` et `cotes(A, x, d0, d1, z0, z1, g)` peuvent dessiner eux-mêmes."""
    s0, s1 = 0.06, A.L - 0.06; h = SOL + 1.2; R = random.Random(23)
    if haut > HAUT + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    with A.dedans():
        A.part = 'sol'; e = 0.5
        for r in range(math.ceil((prof - 0.07) / e)):
            b = -0.07 - e * r; a = max(-prof, b - e); s = s0; A.part = 'sol%d' % (r % 3)
            while s < s1 - 1e-6: f = min(s1, s + 3.5); x = (r % 2) * e + 0.5 * R.randint(0, 1); A.face([(s, b, SOL), (f, b, SOL), (f, a, SOL), (s, a, SOL)], 'carreau', (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, plafond, False, 1.0); A.pan(s0, s1, 2.62, haut, -0.08, plafond, 1.5, dos=True)
        for x, g in ((s0, 1), (s1, -1)):
            cotes(A, x, -prof, -0.07, h, haut, g) if callable(cotes) else A.joue(x, -prof, -0.07, h, haut, cotes, g, 0.75); b = x + g * 0.02
            mural(A, lambda s, z: (x, s, z), -prof, -0.07, SOL, h, (g, 0, 0)) if bas == 'mural' else A.joue(x, -prof, -0.07, SOL, h, bas, g, 1.0)
            A.face([(b, -prof, h - 0.03), (b, -0.07, h - 0.03), (b, -0.07, h + 0.01), (b, -prof, h + 0.01)], 'chene', (g, 0, 0)); A.plat(min(x, b), max(x, b), -prof, -0.07, h + 0.01, 'chene')
        y = (haut - SOL) / (HAUT - SOL)
        for a, b, quoi in zones:
            a, b = max(a, s0), min(b, s1)
            if quoi not in ('cuisine', 'salon', 'mural'): A.pan(a, b, SOL, haut, -prof, quoi, 0.9); continue
            m0 = 0.0 if quoi == 'cuisine' else PAN; l = b - a; m = max(0.0, (PAN - l) / 2); c = [(m, PAN - m)]          # un pan plus étroit que son dessin en garde le milieu
            if quoi == 'mural': n = max(1, round(l / (2 * LAME))); c = [(bord, bord + 2 * LAME)] * n       # le bord du salon, sans son motif
            elif quoi == 'salon':                                                     # plus large : un seul dessin, au milieu, et de part et d'autre son bord, répété (deux lames)
                r = max(0.0, (l - PAN) / 2); k, q = divmod(r, motif); f = bord + motif; B = [(bord, f)] * int(k); q = [(f - q, f)] if q > 1e-3 else []; c = q + B + c + [(PAN - y, PAN - x) for x, y in B + q]
            else:                                                                     # la cuisine repart en miroir
                while (r := l - sum(abs(y - x) for x, y in c)) > 1e-3: c.append((PAN, max(0.0, PAN - r)) if len(c) % 2 else (0.0, min(PAN, r)))
            s, e = a, l / sum(abs(y - x) for x, y in c)
            for i, j in c: q = abs(j - i) * e; A.face([(s, -prof, SOL), (s + q, -prof, SOL), (s + q, -prof, haut), (s, -prof, haut)], ('fond', ((m0 + i) / MUR, 0, (m0 + j) / MUR, y)), (0, 1, 0)); s += q
        for a, b in zip(zones, zones[1:]): x = a[1]; A.bloc(x - 0.03, x + 0.03, -prof, -prof + 0.04, SOL, haut, 'chene', 'fgd')
        n = max(1, round((s1 - s0) / 1.5)); [A.plat(x - 0.45, x + 0.45, d - 0.07, d + 0.07, haut - 0.012, 'lumiere', False, k=2.6) for k in range(n) for x in (s0 + (s1 - s0) * (k + 0.5) / n,) for d in (-0.85, -2.45)]
        if plan: a, b = plan; A.part = 'plan'; A.bloc(a, b, -prof + 0.02, DP, K - 0.05, K, 'inox', 'fagdh'); A.pan(a, b, SOL + 0.1, K - 0.05, DP - 0.03, 'inox', 0.7); A.pan(a, b, SOL, SOL + 0.1, DP - 0.06, 'c-noir'); [A.joue(x, -prof + 0.02, DP - 0.03, SOL, K - 0.05, 'inox', g, 0.7) for x, g in ((a, -1), (b, 1))]
        if comptoir: devant(A, *comptoir, facade, haut, caisson)
def devant(A, a, b, facade, haut, caisson='chene'):
    """Le comptoir : plinthe noire, façade, filet de lumière sous un dessus clair ; au-dessus, le caisson de bois d'où pendent les menus."""
    A.part = 'comptoir'; z, y = C, SOL + 0.1; A.pan(a, b, SOL, y, D1 - 0.04, 'c-noir'); A.pan(a, b, SOL, z - 0.04, D0, 'inox', 1.2, dos=True); [A.joue(x, D0, D1, SOL, z - 0.04, 'c-fond', g) for x, g in ((a, -1), (b, 1))]
    mural(A, lambda s, v: (s, D1, v), a, b, y, z - 0.13, (0, 1, 0)) if facade == 'mural' else facade(A, a, b, y, z - 0.13) if callable(facade) else A.pan(a, b, y, z - 0.13, D1, facade, 0.9); A.pan(a, b, z - 0.13, z - 0.06, D1 - 0.02, 'c-fond'); A.pan(a, b, z - 0.06, z - 0.04, D1 - 0.01, 'lumiere', k=2.2); A.bloc(a - 0.03, b + 0.03, D0 - 0.02, D1 + 0.05, z - 0.04, z, 'c-marbre', 'fgdhab', 0.8)
    A.part = 'caisson'; z = ZM + HM + 0.012; A.bloc(a - 0.05, b + 0.05, -2.02, -1.9, z, haut, caisson, 'fgdb', 0.9); A.pan(a - 0.05, b + 0.05, z + 0.02, z + 0.035, -1.898, 'c-accent', k=1.3)


# ---------------------------------------------------------------- la disposition, pour n'importe quelle façade
def disposer(M, L, porte, prof=PROF):
    """{'largeur', 'porte', 'salle', 'lampes', 'pieces'} : le comptoir du côté le plus large, les bornes face à la porte, le salon de l'autre côté.
    Les pièces sont rangées de la plus utile à la moins utile : une garniture qui manque de triangles coupe la fin."""
    R = M.REGLAGES; p0, p1 = porte; gauche = p0 >= L - p1; X = (lambda s: s) if gauche else (lambda s: L - s); g = 1 if gauche else -1; q0, q1 = (p0, p1) if gauche else (L - p1, L - p0)
    paire = lambda a, b: tuple(sorted((X(a), X(b)))); w = min(4.7, max(1.5, q0 - 0.55)); bar = paire(0.35, 0.35 + w); fin = 0.35 + w + 0.1; reste = q0 - 0.1 - fin; P = []; n = len(R['menus'])
    titres = E_file(*bar, LM, 0.03)[:n] or [sum(bar) / 2]; m = sum(titres) / len(titres); titres = [m + (k - (len(titres) - 1) / 2) * (LM + 0.03) for k in range(len(titres))]
    P += [('menu-%d' % k, s, -1.93, ZM) for k, s in enumerate(titres)]; salons = []
    if reste > 2 * MODULE + 0.2: salons.append((fin + 0.05, q0 - 0.1))
    a = (q0 - 0.15 if salons else fin + 0.06); b = q1 + 0.1 if L - q1 > MODULE + 0.3 else L - 0.1; x = E_file(a, b, 0.6, 0.14)[:4]; bornes = [X(s) for s in x]
    P += [(('borne-a', 'borne-b')[k % 2], s, -2.72, SOL, (2, -3, 1, -2)[k % 4]) for k, s in enumerate(bornes)]
    if L - q1 > MODULE + 0.3: salons.append((b, L - 0.1))
    places = []
    for a_, b_ in salons: k = int((b_ - a_) / MODULE); c = b_ if b_ > L - 0.2 else (a_ + b_ + k * MODULE) / 2; places += [(c - MODULE * (i + 0.5), i) for i in range(k)]
    P += [('banquette', X(s), -prof + 0.3, SOL) for s, _ in places]; P += [('table-chene', X(s), -2.02, SOL, (3, -2)[i % 2]) for s, i in places]; P += [(R['chaises'][i % len(R['chaises'])], X(s) + (0.03, -0.04)[i % 2], -1.42 - 0.05 * (i % 2), SOL, (9, -14)[i % 2]) for s, i in places]
    P += ranger(bar, g, ((1, 'desserts', 0.88, -1.64, C, 0), (4, 'gobelets', 0.45, -1.68, C, 8), (0, 'caisse', 0.5, -1.62, C, 2), (1, 'plateau-burger', 0.56, -1.6, C, -6), (3, 'caisse', 0.5, -1.62, C, -4), (5, 'sacs', 0.42, -1.68, C, 0)))
    P += ranger((min(bar) + 0.1, max(bar) - 0.05), g, ((1, 'boites', 1.06, -2.74, K, 0), (0, 'fontaine', 0.66, -2.74, K, 0), (2, 'bac-frites', 0.9, -2.72, K, 0)))
    if bornes: P.append(('panneau-borne', X(sum(x) / len(x)) if len(x) > 1 else min(max(bornes[0], 0.75), L - 0.75), -2.5, 2.16))
    if places: s, i = places[0]; P.append(('plateau-burger', X(s) - 0.04, -1.98, T, -5))
    P += [(R['lampe'], X(s), -1.95, 2.1 if R['lampe'] == 'tambour' else 2.2) for s, _ in places[:3]]
    if q0 > 1.9: s = min(1.25, q0 / 2); P += [('tablette', X(s), -0.38, SOL), (R['tabouret'], X(s - 0.36), -0.82, SOL), (R['tabouret'], X(s + 0.34), -0.85, SOL, 20)] + ([(R['tablette'], X(s + 0.08), -0.38, SOL + RA.BARRE)] if 'tablette' in R else [])
    if L - q1 > MODULE + 0.3: P += [('tri-droite' if gauche else 'tri-gauche', L - 0.3 if gauche else 0.3, -0.56, SOL)]
    elif q0 > 3.4: P.append(('plante-haute', X(q0 - 0.45), -0.55, SOL))
    P.append(('affiche', 0.09 if gauche else L - 0.09, -0.95, 1.75, 90 * g)); zones = [(0.0, fin, 'cuisine')]; (salons and salons[0][0] < q0) and zones.append((fin, a, 'salon')); fin_z = b if L - q1 > MODULE + 0.3 else L; zones.append((zones[-1][1], fin_z, R.get('paroi', 'lames'))); fin_z < L and zones.append((fin_z, L, 'salon'))
    zones = zones if gauche else [(L - b_, L - a_, m_) for a_, b_, m_ in zones[::-1]]
    return dict(largeur=L, porte=porte, pieces=P, salle=dict(comptoir=bar, plan=paire(0.25, fin), zones=zones, bas=R['bas'], facade=R['comptoir'], prof=prof, **{k: R[k] for k in ('caisson', 'bord') if k in R}, **R.get('salle', {})), lampes=lampes(L))
LARGE = 14.0                                                                        # au-delà, `disposer` laisserait un long salon vide derrière un petit comptoir : `disposer_large`
def disposer_large(M, L, porte, prof=PROF, sans=()):
    """T1396 : la même réponse que `disposer`, pour une façade de plus de `LARGE` m : les bornes en face de la porte, un grand comptoir à côté, le salon aux deux bouts.
    Compté en pièces entières depuis la porte ; rien n'est étiré. Rangé, comme `disposer`, du plus utile au moins utile. `sans` : les pièces dont une adresse se passe ; les autres se resserrent."""
    garde = lambda *l: [o for o in l if o[1] not in sans]; R = M.REGLAGES; p0, p1 = porte; gauche = p0 <= L - p1; X = (lambda s: s) if gauche else (lambda s: L - s); g = 1 if gauche else -1; m = (p0 + p1) / 2 if gauche else L - (p0 + p1) / 2
    paire = lambda a, b: tuple(sorted((X(a), X(b)))); pas = 0.78; bornes = [m + (k - 1.5) * pas for k in range(4)]; e0, e1 = bornes[0] - 0.44, bornes[-1] + 0.44
    c0, c1 = e1 + 0.15, e1 + 0.15 + 5.72; f0 = c1 + 0.15; kd = int((L - 0.1 - f0) / MODULE); kg = max(0, int((e0 - 0.1) / MODULE)); four = (c0 - 0.1, c0 + 5.4)
    if kd < 1: raise ValueError('une façade de %.1f m, porte à %.1f m : trop courte pour le grand comptoir' % (L, m))
    places = [(L - 0.1 - MODULE * (i + 0.5), i) for i in range(kd)] + [(0.1 + MODULE * (i + 0.5), i + 1) for i in range(kg)]; fond = L - 0.1 - MODULE * kd - 0.06
    P = [('menu-%d' % (k if gauche else n - 1 - k), X(c0 + 0.03 + LM / 2 + k * (LM + 0.03)), -1.93, ZM) for n in (len(R['menus']),) for k in range(n)]
    P += [(('borne-a', 'borne-b')[k % 2], X(s), -2.72, SOL, (2, -3, 1, -2)[k]) for k, s in enumerate(bornes)] + [('panneau-borne', X(m), -2.5, 2.16)]
    P += [('banquette', X(s), -prof + 0.3, SOL) for s, _ in places] + [('table-chene', X(s), -2.02, SOL, (3, -2)[i % 2]) for s, i in places] + [(R['chaises'][i % len(R['chaises'])], X(s) + (0.03, -0.04)[i % 2], -1.42 - 0.05 * (i % 2), SOL, (9, -14)[i % 2]) for s, i in places]
    bar = paire(c0, c1); P += ranger(bar, g, garde((0, 'caisse', 0.5, -1.62, C, 2), (1, 'desserts', 0.88, -1.64, C, 0), (3, 'caisse', 0.5, -1.62, C, -4), (2, 'plateau-burger', 0.56, -1.6, C, -6), (4, 'caisse', 0.5, -1.62, C, 3), (5, 'gobelets', 0.45, -1.68, C, 8), (6, 'sacs', 0.42, -1.68, C, 0)))
    P += ranger(paire(c0 + 0.1, four[1] - 0.1), g, garde((0, 'fontaine', 0.66, -2.74, K, 0), (1, 'boites', 1.06, -2.74, K, 0)))
    P += [('panneau-retrait', X(c1 - 0.48), -1.84, 2.16), ('tri-droite' if gauche else 'tri-gauche', X(L - 0.3), -0.56, SOL), ('affiche', X(0.09), -0.95, 1.75, 90 * g)]
    P += [(R['lampe'], X(s), -1.95, 2.1 if R['lampe'] == 'tambour' else 2.2) for s in (*[q for q, _ in places[:kd]][::2], *([0.1 + MODULE * kg / 2] if kg else []))]
    if e0 > 1.6 and 'tablette' not in sans: s = (e0 - 0.4) / 2 + 0.3; P += [('tablette', X(s), -0.38, SOL), (R['tabouret'], X(s - 0.36), -0.82, SOL), (R['tabouret'], X(s + 0.34), -0.85, SOL, 20)] + ([(R['tablette'], X(s + 0.08), -0.38, SOL + RA.BARRE)] if 'tablette' in R else [])
    b = e0 if kg else 0.0; zones = [*([(0.0, b, 'tuile')] if kg else []), (b, four[0], R.get('paroi', 'lames')), (*four, 'cuisine'), (four[1], fond, R.get('paroi', 'lames')), (fond, L, 'salon')]; zones = zones if gauche else [(L - y, L - x, q) for x, y, q in zones[::-1]]
    return dict(largeur=L, porte=porte, pieces=P, salle=dict(comptoir=bar, plan=paire(c0, four[1] - 0.05), zones=zones, bas=R['bas'], facade=R['comptoir'], prof=prof, **{k: R[k] for k in ('caisson', 'bord') if k in R}, **R.get('salle', {})), lampes=lampes(L))
def ranger(bord, g, objets):
    """[(rang, pièce, largeur, d, z, angle)] du mur vers la porte : les rangs les plus utiles d'abord, tant qu'il y a de la place, puis un même jeu entre tous."""
    a, b = bord; pris, reste = [], b - a
    for o in sorted(objets, key=lambda o: o[0]):
        if o[2] <= reste: pris.append(o); reste -= o[2]
    l = [o for o in objets if o in pris]; e = reste / (len(l) + 1); s, r = e, []
    for _, n, w, *q in l: m = s + w / 2; r.append((n, a + m if g > 0 else b - m, *q)); s += w + e
    return r
def E_file(a, b, w, jeu): n = int((b - a + jeu + 1e-6) // (w + jeu)); e = (b - a - n * w) / (n + 1) if n else 0; return [a + e + w / 2 + (w + e) * k for k in range(n)]
def lampes(L): return [((k + 0.5) * L / n, d, z, f) for d, z, f, pas in ((-0.8, 2.5, 1.0, 1.9), (-1.5, 2.45, 1.15, 1.9), (-2.4, 2.6, 1.05, 1.9)) for n in (max(1, round(L / pas)),) for k in range(n)]
def garnir(P, M):
    """La garniture automatique d'une chaîne (`garnir_<nom>.py`) : `disposer`, tant que les triangles suivent."""
    q = disposer(M, P.L, P.porte or (P.L * 0.5 - 0.6, P.L * 0.5 + 0.6)); from garnitures import salle as poser_salle
    for x in q['pieces']: P.met(*x)
    return M, lambda A: poser_salle(A, M.salle, **q['salle']), q['lampes'], None


# ---------------------------------------------------------------- une chaîne : ses réglages deviennent un métier complet
def installer(G, R):
    """Remplit le module `G` (`globals()`) d'une chaîne d'après ses réglages `R` : tout le contrat d'un métier."""
    nom, L = R['nom'], 9.0; mat = {**MATIERES, **R.get('matieres', {})}; coul = {**COULEURS, **R.get('couleurs', {})}
    chaises, tabourets = {n: face_a(RA.chaise(m), 180) for n, m in R['couleurs_chaises'].items()}, {n: RA.tabouret(m) for n, m in R['couleurs_tabourets'].items()}
    pieces = {**COMMUNES, **{'menu-%d' % k: menu(k) for k in range(len(R['menus']))}, **chaises, **tabourets, **({R['lampe']: RA.cloche('c-accent')} if R['lampe'] not in COMMUNES else {})}
    if R['lampe'] != 'tambour': pieces.pop('tambour')
    pieces.update(R.get('pieces', {}))
    def peindre(Q):
        Z = random.Random(31); x, l, y, long, _ = Q.mat['c-verre']; Q.mat['c-verre'] = (x, l, y, long, True); Q.masque[y // 4:(y + 32) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(0.3 * 255)
        CA._colonnes(Q, 'carreau', [z for k in range(8) for c in [teinte(Z, (246, 246, 246) if k % 2 else (226, 224, 220), 0.03)] for z in ((64 * k, 64 * (k + 1), c), (64 * k, 64 * k + 1, (168, 164, 156)))])
        CA._colonnes(Q, 'lames', [z for k in range(42) for c in [teinte(Z, (238, 238, 238), 0.07)] for z in ((12 * k, 12 * k + 10, c), (12 * k + 10, 12 * k + 12, (92, 80, 70)))])
        CA._colonnes(Q, 'tuile', [z for k in range(31) for c in [teinte(Z, (238, 238, 238), 0.09)] for z in ((16 * k, 16 * k + 15, c), (16 * k + 15, 16 * k + 16, (150, 160, 150)))])
        CA._colonnes(Q, 'skai', [(12 * k + i, 12 * k + i + 1, (int(150 + 100 * math.sin(math.pi * (i + 0.5) / 12)),) * 3) for k in range(42) for i in range(12)])
        p = Peinture(MUR, HAUT - SOL, (704, 256), (230, 224, 210))
        for k, pan in enumerate((R['cuisine'], R['salon'])): (pan[0] if callable(pan[0]) else MOTIFS[pan[0]])(p, PAN * k, PAN, random.Random(8 + k), pan[1])
        Q.fond(p.finir(lambda X, Y: 0.86 + 0.42 * np.exp(-((Y - 1.75) / 0.8) ** 2)) * np.array(CHAUD))
        for k, q in enumerate(R['menus']): Q.tuile('menu-%d' % k, feuille(192, 70, q[0], _menu(*q)) * 1.55, 0.5)
        for k, n in enumerate('ab'): Q.tuile('borne-' + n, feuille(58, 104, (250, 246, 236), _borne(*R['borne'], 3 * k)) * 1.3, 0.5)
        Q.tuile('affiche', feuille(74, 104, R['affiche'][0], _affiche(*R['affiche'])) * 1.15, 0.7); fond, encre = R['panneaux']
        for n, l, t in (('p-borne', 200, 'COMMANDEZ ICI'), ('p-retrait', 140, 'RETRAIT')): Q.tuile(n, feuille(l, 32, fond, lambda d, w, h: mot(d, w / 2, h * 0.74, h * 0.48, t, encre, 0.19)) * 1.4, 0.6)
    def palette(): A = Palette('metier-' + nom, mat, coul, CHAUD, **ATLAS); peindre(A); return A
    def poser(A, liste):
        for n, *pose in liste:
            with A.dedans(n, (*pose, 0)[:4]): pieces[n](A)
    G.update(NOM=nom, L=L, PROF=PROF, HAUT=HAUT, AMBIANCE=AMBIANCE, CHAUD=CHAUD, LAMPES=lampes(L), REGLAGES=R, PIECES=pieces, MURALES=('affiche',), palette=palette, peindre=peindre, salle=salle, poser=poser,
             SIEGES={'banquette': (0, 1), **{n: None for n in tabourets}, **{n: (0, -1) for n in chaises}}, EN_LAIR=(), VOULUS=(('table-', 'banquette'),))
    M = type('Chaine', (), G); d = disposer(M, L, (4.32, 6.72)); manque = [n for n in pieces if n not in {q[0] for q in d['pieces']}]
    # la boutique modèle porte toutes les pièces : c'est là que leur lumière est cuite
    modele_ = d['pieces'] + [(n, 2.9 + 0.75 * k, -0.75, 2.16 if n.startswith('panneau') else SOL) for k, n in enumerate(manque)]
    def modele():
        A = Atelier(nom, (0, 0), (L, 0), {}, {}, lampes(L), AMBIANCE, metier=palette()); salle(A, **d['salle']); poser(A, modele_)
        with A.dedans():
            for a, b in ((0.2, 4.2), (6.84, 8.8)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, 'chene', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'chene', 'fab')
            for a, b in ((0.0, 0.2), (4.2, 4.32), (6.72, 6.84), (8.8, 9.0)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'chene', 'fagd')
            A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh')
        A.cuire(PROF, HAUT); return A
    G.update(MODELE=modele_, SALLE=d['salle'], modele=modele, disposer=lambda L, porte, prof=PROF: disposer(M, L, porte, prof), DEMOS={'etroite': disposer(M, 4.8, (3.4, 4.6)), 'large': disposer(M, 10.6, (5.3, 7.0))})
