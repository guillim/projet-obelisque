"""5, boulevard Montmartre (lieu `montmartre`, T920). `qui_est_la.py` : Maisons du Monde (meubles, OpenStreetMap 2026-08-30) à dessiner sous le nom de jeu
« Maisons du Ronde » ; Synacktiv (bureaux, sans devanture) ignoré. Photos Panoramax du 29 oct. 2026, regardées seulement (le « 5 » est au-dessus de la porte
d'immeuble, à droite des trois baies). La clef garde sa place et ses 9 m : les trois baies centrales, sans les pavillons de pierre des côtés.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir. Largeurs mesurées sur une photo redressée ; les baies réelles montent à 5 m et la maison du jeu
n'a que 3,58 m de rez-de-chaussée : les hauteurs sont tassées (portes 2,12 m, impostes à 0,33 m et portes à 0,27 m derrière les piliers), les lettres gardent leur taille (0,42 m) et leur part de la largeur de la baie.

Maisons du Ronde (`mon5-maison`)
  police : « MAISONS » en capitales bâton géométriques grasses et larges (O rond), 0,41 m, blanc argenté en relief sur la vitre du premier étage, presque toute la
           largeur de la baie du milieu ; un filet blanc ; « DU RONDE » de moitié moins haut, très espacé, sur la même largeur
  couleurs : pierre beige clair, vitres à reflets d'arbres et de ciel (ni noires ni bleu nuit), cadres de porte blancs, contreplaqué blond à droite
  forme en gros : trois hautes baies entre quatre piliers de pierre ; vitre en haut, portes coulissantes vitrées en bas (gauche et milieu), contreplaqué à droite
  enseigne sur la rue : une lame verticale gris-bleu en potence sur le pilier de gauche (illisible : sans texte)
  signes distinctifs : les appliques noires des piliers, le grand nom blanc sur la vitre, le contreplaqué (provisoire)"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, drapeau

LIEU = 'montmartre'
PIERRE, PIERRE_O, CADRE, NOIR, LUEUR, LAME, STORE = (214, 186, 146), (170, 146, 112), (226, 228, 226), (34, 34, 36), (255, 214, 160), (74, 84, 106), (168, 164, 140)
TEINTES = (PIERRE, PIERRE_O, CADRE, NOIR, LUEUR, LAME, STORE)
LARGE = 9.0
CREUX, CREUX_P = 0.33, 0.27                                                     # impostes (la règle du lieu : plus de 0,3 sous le nu) et portes, sans mur invisible
BAIES = ((0.16, 2.9), (3.5, 6.2), (6.8, 8.84))                                     # gauche, milieu (au nom), droite (contreplaqué)
PORTE, HAUT, STORE_Z = 2.12, 3.22, 3.34                                            # haut des portes, de la vitre, du store roulé
# capitales bâton géométriques, à nous : hauteur 1 ; (avance, traits), un trait : suite de points
O = tuple((0.5 + 0.41 * np.cos(a), 0.5 + 0.43 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 25))
LETTRES = {
    'M': (1.08, [((0.1, -0.1), (0.17, 1.0), (0.54, 0.22), (0.91, 1.0), (0.98, -0.1))]),
    'A': (0.96, [((0.06, -0.1), (0.48, 1.04), (0.9, -0.1)), ((0.22, 0.29), (0.74, 0.29))]),
    'I': (0.3, [((0.15, -0.1), (0.15, 1.1))]),
    'S': (0.72, [((0.62, 0.83), (0.45, 0.92), (0.25, 0.9), (0.13, 0.75), (0.18, 0.6), (0.36, 0.52), (0.55, 0.42), (0.62, 0.26), (0.52, 0.11), (0.32, 0.08), (0.1, 0.17))]),
    'O': (1.0, [O]),
    'N': (0.88, [((0.13, -0.1), (0.13, 0.96), (0.75, 0.04), (0.75, 1.1))]),
    'D': (0.84, [((0.13, 0.09), (0.13, 0.91), (0.38, 0.91), (0.6, 0.83), (0.72, 0.64), (0.72, 0.36), (0.6, 0.17), (0.38, 0.09), (0.13, 0.09))]),
    'U': (0.82, [((0.13, 1.1), (0.13, 0.36), (0.2, 0.17), (0.41, 0.07), (0.62, 0.17), (0.69, 0.36), (0.69, 1.1))]),
    'R': (0.8, [((0.13, -0.1), (0.13, 0.91), (0.48, 0.91), (0.63, 0.78), (0.63, 0.62), (0.48, 0.5), (0.13, 0.5)), ((0.4, 0.5), (0.72, -0.08))]),
    'E': (0.68, [((0.62, 0.91), (0.13, 0.91), (0.13, 0.09), (0.64, 0.09)), ((0.13, 0.51), (0.55, 0.51))])}


def mot(t, texte, x0, x1, z, h, c, gras, esp):
    """`texte` de `x0` à `x1`, pied en `z`, capitale de `h`, trait de `gras` × h ; `esp` entre deux lettres, en hauteurs ; chaque lettre coupée net en haut et en bas."""
    A = [LETTRES[q][0] if q != ' ' else 0.3 for q in texte]; k = (x1 - x0) / ((sum(A) + esp * (len(A) - 1)) * h); x = x0
    calque = Image.new('L', t.im.size, 0); d = ImageDraw.Draw(calque)
    for q, a in zip(texte, A):
        if q != ' ':
            for P in LETTRES[q][1]: d.line([t.P(x + u * h * k, z + v * h) for u, v in P], fill=255, width=round(gras * h * t.k), joint='curve')
        x += (a + esp) * h * k
    y0, y1 = round(t.P(0, z + h)[1]), round(t.P(0, z)[1])
    t.im.paste(c, (0, y0), calque.crop((0, y0, t.im.size[0], y1)))


def champ(x0, x1, z0, z1, px):
    """La vitre du premier étage, en mètres de façade : reflets de feuillage, de ciel et de la façade d'en face, les mêmes sur toutes les plaques qui la découpent."""
    w, h = round((x1 - x0) * px), round((z1 - z0) * px)
    X, Z = np.meshgrid(x0 + (np.arange(w) + 0.5) / w * (x1 - x0), z1 - (np.arange(h) + 0.5) / h * (z1 - z0))
    Z = 2.9 + (Z - PORTE) * 1.7                                                     # les reflets sont placés sur la vitre réelle
    a = np.zeros(X.shape + (3,)) + (92, 100, 96)
    def tache(cx, cz, rx, rz, c, f):
        k = f * np.clip(1.5 - 1.5 * np.hypot((X - cx) / rx, (Z - cz) / rz), 0, 1)[..., None]
        a[...] = a * (1 - k) + np.array(c) * k
    for cx, cz, rx, rz in ((0.7, 4.5, 0.9, 0.6), (2.5, 3.1, 0.7, 0.5), (3.9, 4.75, 0.8, 0.45), (7.9, 4.3, 0.7, 0.9)): tache(cx, cz, rx, rz, (164, 190, 208), 0.9)
    for cx, cz, rx, rz in ((1.6, 3.9, 0.8, 0.6), (0.4, 3.1, 0.6, 0.5), (5.6, 4.6, 0.9, 0.5), (7.1, 3.3, 0.6, 0.7), (4.4, 3.5, 0.5, 0.35)): tache(cx, cz, rx, rz, (46, 58, 44), 0.85)
    for cx, cz, rx, rz in ((2.0, 3.0, 0.8, 0.35), (4.3, 3.0, 1.0, 0.4), (5.9, 3.4, 0.6, 0.5), (8.4, 3.2, 0.5, 0.6)): tache(cx, cz, rx, rz, (176, 160, 134), 0.75)
    tache(1.15, 3.35, 0.2, 0.2, (226, 164, 90), 0.9)
    for cx, cz, c in ((0.45, 3.5, 178), (0.95, 3.55, 150), (2.25, 4.2, 168), (7.35, 3.6, 172), (7.95, 3.45, 140), (8.45, 4.15, 182), (4.0, 3.4, 150), (5.3, 3.9, 160)):  # fenêtres d'en face
        a[(np.abs(X - cx) < 0.11) & (np.abs(Z - cz) < 0.26)] = (c, c - 6, c - 22)
    return Image.fromarray(a.astype(np.uint8))


def vitres():
    return np.asarray(champ(0.0, LARGE, PORTE, HAUT, 8)), 1, 1, None


def nom():
    a, b = BAIES[1]; px = 38; t = Panneau(b - a, HAUT - PORTE, px, (0, 0, 0))
    t.im = champ(a, b, PORTE, HAUT, px * 6); t.d = ImageDraw.Draw(t.im); l = b - a
    mot(t, 'MAISONS', 0.04, l - 0.05, 0.52, 0.45, (246, 246, 242), 0.215, 0.07)
    t.rect(0.04, 0.39, l - 0.05, 0.44, (228, 230, 228))
    mot(t, 'DU RONDE', 0.04, l - 0.05, 0.07, 0.26, (248, 248, 244), 0.215, 0.42)
    return t.fini()


def portes():
    """Les portes coulissantes des deux baies (cadres blancs, un vantail ouvert, quelques lueurs inégales dedans ; aucun meuble)."""
    l = BAIES[1][1] - BAIES[0][0]; t = Panneau(l, PORTE, 13, (42, 40, 36))
    L = Image.new('RGB', t.im.size, (0, 0, 0)); d = ImageDraw.Draw(L)
    for x, z, r, c in ((0.7, 0.8, 0.45, (90, 60, 26)), (1.5, 1.5, 0.25, (60, 44, 24)), (2.2, 0.6, 0.3, (40, 34, 26)), (4.5, 1.2, 0.5, (100, 66, 30)), (5.2, 1.6, 0.18, (120, 96, 60))):
        d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    L = L.filter(ImageFilter.GaussianBlur(0.14 * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)
    for (a, b), ouvert, clair in ((BAIES[0], (0.36, 0.7), 0), (BAIES[1], (0.3, 0.68), 1)):
        a, w = a - BAIES[0][0], b - a
        for u0, u1 in ((0.0, ouvert[0]), (ouvert[1], 1.0)):                          # vantaux : verre à reflets
            t.rect(a + w * u0, 0.0, a + w * u1, 1.96, (78, 86, 82) if clair else (88, 92, 84))
            t.d.polygon([t.P(a + w * u0 + 0.05, 0.9), t.P(a + w * u0 + (w * (u1 - u0)) * 0.7, 1.9), t.P(a + w * u0 + (w * (u1 - u0)) * 0.95, 1.9), t.P(a + w * u0 + 0.05, 0.45)], fill=(132, 144, 146))
        for u in (0.0, ouvert[0] / 2 if clair else 0.17, ouvert[0], ouvert[1], (1 + ouvert[1]) / 2, 1.0):
            x = a + min(w - 0.08, max(0.0, w * u - 0.04)); t.rect(x, 0.0, x + 0.08, 1.96, CADRE)
        t.rect(a, 1.94, a + w, PORTE, CADRE)
    return t.fini()


def bois():
    t = Panneau(2.0, PORTE, 11, (218, 170, 108))
    g = np.random.default_rng(5)
    for x, z in zip(g.uniform(0, 2.0, 30), g.uniform(0, PORTE, 30)): t.rect(x, z, x + 0.16, z + 0.08, (198, 148, 90) if g.random() < 0.55 else (234, 190, 128))
    t.rect(0.88, 1.2, 1.08, 1.45, (236, 232, 222))                                  # l'affichette blanche
    return t.fini()


def teintes():
    t = Panneau(0.2 * len(TEINTES), 0.2, 40, NOIR)
    for i, c in enumerate(TEINTES): t.rect(0.2 * i, 0.0, 0.2 * i + 0.2, 0.2, c)
    return t.fini()


def lame():
    """La lame : illisible sur les photos, gris-bleu moucheté, sans texte."""
    t = Panneau(0.55, 1.3, 14, LAME)
    for z, h in ((0.2, 0.15), (0.55, 0.25), (0.95, 0.18)): t.rect(0.12, z, 0.42, z + h, (128, 138, 158))
    return t.fini()


def images():
    return {'mon005-nom': nom(), 'mon005-vitres': vitres(), 'mon005-portes': portes(), 'mon005-bois': bois(), 'mon005-teintes': teintes(), 'mon005-lame': lame()}


def teinte(F, a, b, z0, z1, d, c):
    i = TEINTES.index(c); aplat(F, a, b, z0, z1, d, ('mon005-teintes', ((i + 0.3) / len(TEINTES), (i + 0.7) / len(TEINTES)), (0.3, 0.7)))


def maison(F, s0, s1, H):
    X = lambda m: s0 + m * (s1 - s0) / LARGE; zs, zt = STORE_Z, H - 0.01
    # linteau, corniche, les quatre piliers
    teinte(F, s0, s1, zs, zt, 0.12, PIERRE); F.bloc(s0, s1, 0.12, 0.2, zt - 0.09, zt, PIERRE_O, 'fhb')
    for a, b in ((0.0, BAIES[0][0]), (BAIES[0][1], BAIES[1][0]), (BAIES[1][1], BAIES[2][0]), (BAIES[2][1], LARGE)): teinte(F, X(a), X(b), 0.0, zs, 0.12, PIERRE)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.12, 0.0, zt, PIERRE_O, g)
    # les trois baies : joues de pierre, store roulé, vitre à reflets, portes ou contreplaqué
    for i, (a, b) in enumerate(BAIES):
        F.joue(X(a), -CREUX, 0.12, 0.0, zs, PIERRE_O, 1); F.joue(X(b), -CREUX, 0.12, 0.0, zs, PIERRE_O, -1); F.plat(X(a), X(b), -CREUX, 0.12, zs, PIERRE_O, False)
        teinte(F, X(a), X(b), HAUT, zs, -CREUX + 0.02, STORE if i < 2 else NOIR)
        if i == 1: F.mur(X(a), X(b), PORTE, HAUT, -CREUX, 'mon005-nom')
        else: F.mur(X(a), X(b), PORTE, HAUT, -CREUX, 'mon005-vitres', (a / LARGE, b / LARGE))
        l = BAIES[1][1] - BAIES[0][0]
        if i < 2: F.mur(X(a), X(b), 0.0, PORTE, -CREUX_P, 'mon005-portes', ((a - BAIES[0][0]) / l, (b - BAIES[0][0]) / l))
        else: F.mur(X(a), X(b), 0.0, PORTE, -0.06, 'mon005-bois')
    # appliques noires allumées sur les trois piliers, et la lame en potence du premier
    for m in (0.08, 3.2, 6.5):
        F.bloc(X(m - 0.07), X(m + 0.07), 0.12, 0.24, 1.82, 2.06, NOIR, 'fgd'); teinte(F, X(m - 0.06), X(m + 0.06), 1.74, 1.82, 0.19, LUEUR)
    drapeau(F, X(0.08), 2.22, 'mon005-lame', 0.55, 1.3, LAME, d0=0.24)


FACADES = {'mon5-maison': maison}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon5-maison': ((0.0, 2.1, -0.05, (96, 92, 84)), (2.1, 3.3, -0.02, (112, 120, 118)), (3.3, None, 0.08, PIERRE))}
