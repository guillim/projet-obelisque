"""6-8, boulevard Montmartre (lieu `montmartre`, T910). `qui_est_la.py` : Café Ox (nom de jeu de la marque), absent d'OpenStreetMap au n° 8 mais lu sur les
photos Panoramax du 29 oct. 2026, plus récentes que le Café Grévin d'OpenStreetMap (2025-12-05) : dessiné. Lettres lues sur la photo du 19 févr. 2025 à 10 m,
regardée seulement ; le front rouge du musée (n° 10) est à sa gauche. Parts mesurées sur le front vu (bord gauche = 0), hauteurs sur une référence de 4,18 m.

Café Ox (`mon8-bar`)
  police : « CAFE OX » en capitales bâton très grasses et étroites jaunes, 0,42 m, sur 15 % du front, à 21-36 % ; « THE AUSTRALIAN BAR » même lettre, 0,37 m,
           sur 24 % du front, à 73-97 % ; « CAFE OX » blanc à empattements sur le lambrequin (à 62 %) et sur la glace (à 45 %)
  couleurs : front noir neutre, lettres jaunes vives, filet jaune sous le bandeau, montants jaunes fins, bacs en bois rouge-brun
  forme en gros : bandeau noir haut, banne noire inclinée et profonde sur toute la largeur, glace sombre à minces montants jaunes, porte en retrait à droite,
           grille noire à gauche puis deux bacs de bois devant
  enseigne sur la rue : aucune potence
  signes distinctifs : la guirlande de fanions bleus à croix rouge et étoiles, le tableau à la craie sous « CAFE OX », une planche de surf jaune derrière la glace.
  L'emblème d'animal au milieu du bandeau n'est pas reproduit (le vide reçoit la guirlande)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni
from zones_outils import VERS_SOLEIL

LIEU = 'montmartre'
NOIR, NOIR2, JAUNE, BOIS = (24, 19, 8), (40, 34, 20), (255, 214, 30), (116, 58, 36)
CRAIE, BLANC = (176, 180, 172), (236, 234, 228)
NOM_L, NOM_H, BAR_L, BAR_H, AUV_L, AUV_H, GLACE_L, GLACE_H = 2.0, 0.48, 3.2, 0.44, 1.15, 0.26, 12.4, 2.6

# capitales grasses et étroites à nous : case de 1 de haut, (avance, polygones pleins, creux)
def R(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


E_ = 0.21   # épaisseur des fûts
GROS = {
    'C': (0.62, [R(0, 0.08, E_, 0.92), [(0, 0.9), (0.1, 1), (0.52, 1), (0.6, 0.9), (0.6, 0.68), (0.39, 0.68), (0.39, 0.8), (0.2, 0.8)], [(0, 0.1), (0.1, 0), (0.52, 0), (0.6, 0.1), (0.6, 0.32), (0.39, 0.32), (0.39, 0.2), (0.2, 0.2)]]),
    'A': (0.64, [[(0, 0), (0.14, 1), (0.34, 1), (0.21, 0)], [(0.30, 1), (0.50, 1), (0.64, 0), (0.43, 0)], R(0.14, 0.78, 0.50, 1), R(0.1, 0.24, 0.54, 0.42)]),
    'F': (0.52, [R(0, 0, E_, 1), R(0, 0.8, 0.52, 1), R(0, 0.42, 0.44, 0.61)]),
    'E': (0.54, [R(0, 0, E_, 1), R(0, 0.8, 0.54, 1), R(0, 0.42, 0.46, 0.61), R(0, 0, 0.54, 0.2)]),
    'O': (0.64, [R(0, 0.1, E_, 0.9), R(0.43, 0.1, 0.64, 0.9), [(0, 0.9), (0.12, 1), (0.52, 1), (0.64, 0.9), (0.5, 0.78), (0.14, 0.78)], [(0, 0.1), (0.14, 0.22), (0.5, 0.22), (0.64, 0.1), (0.52, 0), (0.12, 0)]]),
    'X': (0.66, [[(0, 0), (0.23, 0), (0.66, 1), (0.43, 1)], [(0, 1), (0.23, 1), (0.66, 0), (0.43, 0)]]),
    'T': (0.56, [R(0, 0.8, 0.56, 1), R(0.17, 0, 0.39, 1)]),
    'H': (0.62, [R(0, 0, E_, 1), R(0.41, 0, 0.62, 1), R(0, 0.41, 0.62, 0.6)]),
    'U': (0.62, [R(0, 0.1, E_, 1), R(0.41, 0.1, 0.62, 1), [(0, 0.1), (0.21, 0.2), (0.41, 0.2), (0.62, 0.1), (0.5, 0), (0.12, 0)]]),
    'S': (0.58, [[(0, 0.68), (0, 0.9), (0.1, 1), (0.48, 1), (0.58, 0.9), (0.58, 0.72), (0.38, 0.72), (0.38, 0.8), (0.2, 0.8), (0.2, 0.68), (0.58, 0.38), (0.58, 0.1), (0.48, 0), (0.1, 0), (0, 0.1), (0, 0.3), (0.2, 0.3), (0.2, 0.2), (0.38, 0.2), (0.38, 0.33), (0, 0.62)]]),
    'R': (0.6, [R(0, 0, E_, 1), [(0, 1), (0.48, 1), (0.59, 0.9), (0.59, 0.52), (0.48, 0.42), (0, 0.42), (0, 0.6), (0.38, 0.6), (0.38, 0.82), (0, 0.82)], [(0.24, 0.45), (0.46, 0.45), (0.6, 0), (0.38, 0)]]),
    'L': (0.48, [R(0, 0, E_, 1), R(0, 0, 0.48, 0.2)]),
    'I': (0.22, [R(0, 0, E_, 1)]),
    'N': (0.64, [R(0, 0, 0.19, 1), R(0.45, 0, 0.64, 1), [(0, 1), (0.21, 1), (0.64, 0), (0.43, 0)]]),
    'B': (0.6, [R(0, 0, E_, 1), [(0, 1), (0.47, 1), (0.57, 0.9), (0.57, 0.64), (0.47, 0.54), (0, 0.54), (0.2, 0.62), (0.36, 0.64), (0.36, 0.82), (0, 0.82)], [(0, 0.58), (0.5, 0.58), (0.6, 0.47), (0.6, 0.1), (0.5, 0), (0, 0), (0, 0.2), (0.39, 0.2), (0.39, 0.4), (0, 0.4)]])}


def gros(t, x0, x1, z, h, texte, c, esp=0.14, blanc=0.3):
    """`texte` de `x0` à `x1`, pied en `z`, capitale de `h` : les lettres se serrent ou s'étirent pour tenir la largeur."""
    L = sum(GROS[q][0] if q != ' ' else blanc for q in texte) + esp * (len(texte) - 1); k = (x1 - x0) / L; x = x0
    for q in texte:
        if q != ' ':
            for P in GROS[q][1]: t.d.polygon([t.P(x + u * k, z + v * h) for u, v in P], fill=c)
        x += ((GROS[q][0] if q != ' ' else blanc) + esp) * k


def nom():
    t = Panneau(NOM_L, NOM_H, 44, NOIR); gros(t, 0.03, NOM_L - 0.03, 0.03, NOM_H - 0.06, 'CAFE OX', JAUNE, 0.12, 0.34)
    return t.fini()


def bar():
    t = Panneau(BAR_L, BAR_H, 40, NOIR); gros(t, 0.03, BAR_L - 0.03, 0.03, BAR_H - 0.06, 'THE AUSTRALIAN BAR', JAUNE, 0.11, 0.3)
    return t.fini()


# capitales à empattements (C, A, F, E, O, X) : case de 1 de haut, (avance, traits (points, épaisseur))
def _p(x, z): return (((x - 0.12, z), (x + 0.12, z)), 0.085)


G_, F_ = 0.17, 0.075
FINES = {
    'C': (0.7, [(((0.64, 0.82), (0.5, 0.96), (0.3, 0.96), (0.12, 0.78), (0.09, 0.5), (0.12, 0.22), (0.3, 0.04), (0.5, 0.04), (0.65, 0.2)), F_), (((0.11, 0.7), (0.11, 0.3)), G_), (((0.63, 0.98), (0.63, 0.74)), F_)]),
    'A': (0.74, [(((0.12, 0.04), (0.38, 0.98)), F_), (((0.36, 0.98), (0.62, 0.04)), G_), (((0.22, 0.34), (0.54, 0.34)), F_), _p(0.12, 0.04), _p(0.62, 0.04)]),
    'F': (0.56, [(((0.14, 0.04), (0.14, 0.96)), G_), (((0.04, 0.95), (0.5, 0.95), (0.5, 0.74)), F_), (((0.14, 0.52), (0.38, 0.52)), F_), _p(0.16, 0.04)]),
    'E': (0.6, [(((0.14, 0.04), (0.14, 0.96)), G_), (((0.04, 0.95), (0.52, 0.95), (0.52, 0.76)), F_), (((0.14, 0.52), (0.4, 0.52)), F_), (((0.04, 0.05), (0.53, 0.05), (0.55, 0.26)), F_)]),
    'O': (0.76, [(((0.38, 0.96), (0.18, 0.84), (0.1, 0.5), (0.18, 0.16), (0.38, 0.04), (0.58, 0.16), (0.66, 0.5), (0.58, 0.84), (0.38, 0.96)), F_), (((0.11, 0.68), (0.11, 0.32)), G_), (((0.65, 0.68), (0.65, 0.32)), G_)]),
    'X': (0.74, [(((0.14, 0.96), (0.6, 0.04)), G_), (((0.6, 0.96), (0.14, 0.04)), F_), _p(0.14, 0.04), _p(0.6, 0.04), _p(0.14, 0.96), _p(0.6, 0.96)])}


def serif(t, x0, x1, z, h, texte, c, gras=1.0):
    L = sum(FINES[q][0] + 0.06 if q != ' ' else 0.36 for q in texte) - 0.06; k = (x1 - x0) / L; x = x0
    for q in texte:
        if q != ' ':
            for P, e in FINES[q][1]: t.d.line([t.P(x + u * k, z + v * h) for u, v in P], fill=c, width=max(1, round(e * gras * h * t.k)), joint='curve')
        x += (FINES[q][0] + 0.06 if q != ' ' else 0.36) * k


def lambrequin():
    t = Panneau(AUV_L, AUV_H, 52, NOIR); serif(t, 0.07, AUV_L - 0.07, 0.04, 0.18, 'CAFE OX', BLANC)
    return t.fini()


def vitrine_nom():
    """Le panneau sur la glace : « CAFE OX » gris clair et le tableau à la craie (traits courts, rien d'écrit)."""
    t = Panneau(1.2, 1.3, 36, NOIR); serif(t, 0.1, 1.1, 1.04, 0.17, 'CAFE OX', (206, 204, 198))
    t.rect(0.1, 0.06, 1.1, 0.9, (116, 112, 104)); t.rect(0.15, 0.11, 1.05, 0.85, (38, 44, 44))
    rng = np.random.default_rng(8)
    t.d.line([t.P(x, z) for x, z in ((0.24, 0.72), (0.34, 0.8), (0.42, 0.72), (0.55, 0.78), (0.7, 0.73), (0.92, 0.78))], fill=CRAIE, width=round(0.03 * t.k))
    for i in range(5):
        x = 0.2
        while x < 0.92:
            w = rng.uniform(0.06, 0.2); t.d.line([t.P(x, 0.62 - 0.115 * i), t.P(min(x + w, 0.98), 0.625 - 0.115 * i)], fill=[CRAIE, (170, 120, 120), (130, 170, 140)][rng.integers(3)], width=round(0.024 * t.k)); x += w + rng.uniform(0.04, 0.1)
    return t.fini()


def glace():
    """La glace sombre : quelques lueurs chaudes, petites et inégales, deux reflets, la planche jaune derrière la troisième baie ; aucun meuble."""
    t = Panneau(GLACE_L, GLACE_H, 11, (26, 20, 9))
    L = Image.new('RGB', t.im.size, 0); d = ImageDraw.Draw(L)
    for x, z, r, c in ((0.7, 1.9, 0.35, (60, 30, 8)), (3.0, 2.2, 0.2, (80, 44, 10)), (4.0, 1.3, 0.45, (36, 18, 6)), (6.9, 2.0, 0.3, (72, 34, 10)), (8.3, 1.6, 0.18, (48, 34, 20)), (10.6, 2.15, 0.4, (66, 36, 8)), (11.7, 1.1, 0.25, (34, 20, 10))):
        d.ellipse([*t.P(x - r, z + r * 0.7), *t.P(x + r, z - r * 0.7)], fill=c)
    L = L.filter(ImageFilter.GaussianBlur(0.16 * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)
    for x, z, r in ((0.55, 2.05, 0.07), (2.95, 2.25, 0.05), (3.35, 2.1, 0.035), (7.05, 1.95, 0.06), (10.4, 2.2, 0.05), (10.95, 1.75, 0.035)):
        t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=(255, 196, 104))
    for x, z, w, h in ((1.5, 1.2, 0.5, 0.06), (7.7, 1.15, 0.8, 0.05), (9.0, 1.4, 0.07, 0.35), (2.3, 0.95, 0.07, 0.25)): t.rect(x, z, x + w, z + h, (58, 46, 34))
    for x0, x1 in ((1.0, 1.7), (7.9, 8.7)): t.d.line([t.P(x0, 0.5), t.P(x1, 2.4)], fill=(44, 46, 50), width=round(0.12 * t.k))
    # la planche de surf
    t.d.ellipse([*t.P(8.35, 2.1), *t.P(8.72, 0.6)], fill=(178, 190, 40)); t.d.line([t.P(8.535, 2.0), t.P(8.535, 0.7)], fill=(40, 90, 56), width=round(0.06 * t.k))
    return t.fini()


def fanion():
    """Un fanion bleu à croix rouge et blanche en coin, étoiles blanches ; la pointe est donnée par la découpe (`triangle`)."""
    t = Panneau(0.5, 0.5, 40, (30, 46, 118))
    for c, w in ((BLANC, 0.075), ((196, 38, 44), 0.035)):
        for a, b in (((0.04, 0.48), (0.26, 0.34)), ((0.26, 0.48), (0.04, 0.34)), ((0.15, 0.49), (0.15, 0.33)), ((0.03, 0.41), (0.27, 0.41))):
            t.d.line([t.P(*a), t.P(*b)], fill=c, width=round(w * t.k))
    for x, z, r in ((0.38, 0.42, 0.028), (0.34, 0.27, 0.022), (0.2, 0.23, 0.035), (0.27, 0.13, 0.02)): t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=BLANC)
    return t.fini()


def bacs():
    """Les planches des bacs : lames rouge-brun de teintes inégales."""
    t = Panneau(3.0, 1.0, 12, BOIS); rng = np.random.default_rng(3)
    for i in range(6):
        x = 0.0
        while x < 3.0:
            w = rng.uniform(0.5, 1.3); k = rng.uniform(0.8, 1.2); t.rect(x, i / 6, x + w, (i + 1) / 6, tuple(int(v * k) for v in BOIS)); x += w
        t.d.line([t.P(0, i / 6), t.P(3, i / 6)], fill=(52, 26, 18), width=round(0.022 * t.k))
    t.rect(0, 0.93, 3.0, 1.0, (60, 32, 22))
    return t.fini()


def images():
    return {'mon008-noir': uni(NOIR), 'mon008-jaune': uni(JAUNE), 'mon008-gris': uni(NOIR2), 'mon008-fil': uni((150, 150, 146)), 'mon008-nom': nom(), 'mon008-bar': bar(),
            'mon008-auv': lambrequin(), 'mon008-panneau': vitrine_nom(), 'mon008-glace': glace(), 'mon008-fanion': fanion(), 'mon008-bacs': bacs()}


def pente(F, nom_, a, b, za, zb, da, db):
    u0, u1, v0, v1 = F.R.uv(nom_, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(a, da, za), F.q(b, da, za), F.q(b, db, zb), F.q(a, db, zb)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def triangle(F, a, b, zh, zb, d):
    """Un fanion : la plaque taillée en pointe."""
    u0, u1, v0, v1 = F.R.uv('mon008-fanion', 0, 1, 0, 1); m = (a + b) / 2
    F.E._verser(F.E.rasant, [F.q(m, d, zb), F.q(b, d, zh), F.q(a, d, zh)], (*F.jour, 0), None, uv=[((u0 + u1) / 2, v0), (u1, v1), (u0, v1)])


def bar_ox(F, s0, s1, H):
    k = H / 4.18; L = s1 - s0; X = lambda f: s0 + f * L; Z = lambda z: z * k
    pa, pb = X(0.755), X(0.875)                                                    # la porte, en retrait
    # glace d'un seul tenant, interrompue à la porte
    for a, b in ((0.012, 0.755), (0.875, 0.988)): F.mur(X(a), X(b), 0.0, Z(2.6), 0.04, 'mon008-glace', (a, b))
    F.mur(pa, pb, 0.0, Z(2.6), -0.3, 'mon008-glace', (0.2, 0.3))
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.3, 0.04, 0.0, Z(2.6), NOIR2, g)
    F.plat(pa, pb, -0.3, 0.04, Z(2.6), NOIR2, False)
    m = (pa + pb) / 2
    aplat(F, m - 0.04, m + 0.04, 0.0, Z(2.6), -0.29, 'mon008-gris'); aplat(F, m + 0.12, m + 0.18, Z(0.95), Z(1.45), -0.28, 'mon008-fil')
    # montants jaunes fins, jambages noirs
    for f in (0.05, 0.395, 0.51, 0.74, 0.89): aplat(F, X(f), X(f) + 0.07, 0.0, Z(2.6), 0.065, 'mon008-jaune')
    for a, b in ((s0, X(0.012)), (X(0.988), s1)): aplat(F, a, b, 0.0, Z(3.3), 0.07, 'mon008-noir')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.09, 0.0, H, NOIR, g)
    aplat(F, s0, s1, Z(2.6), Z(3.3), 0.05, 'mon008-noir')
    F.mur(X(0.45) - 0.6, X(0.45) + 0.6, Z(1.05), Z(2.35), 0.075, 'mon008-panneau')
    # bandeau, filet jaune, les deux noms : éclairés de face par le soleil (`jour`), pour que le jaune vive à l'ombre de ce trottoir
    ombre, n = F.jour, (VERS_SOLEIL[0] ** 2 + VERS_SOLEIL[1] ** 2) ** 0.5; F.jour = (VERS_SOLEIL[0] / n, VERS_SOLEIL[1] / n)
    aplat(F, s0, s1, Z(3.3), H - 0.01, 0.09, 'mon008-noir'); aplat(F, s0, s1, Z(3.34), Z(3.38), 0.1, 'mon008-jaune')
    c, b = X(0.285), X(0.855); b = min(b, s1 - BAR_L / 2 - 0.08)
    F.mur(c - NOM_L / 2, c + NOM_L / 2, Z(3.52), Z(3.52) + NOM_H, 0.105, 'mon008-nom')
    F.mur(b - BAR_L / 2, b + BAR_L / 2, Z(3.54), Z(3.54) + BAR_H, 0.105, 'mon008-bar')
    # guirlande : des fanions là où aucun nom n'est
    aplat(F, s0, s1, Z(4.075), Z(4.09), 0.13, 'mon008-fil')
    for f in (0.035, 0.105, 0.42, 0.485, 0.55, 0.615, 0.675):
        a = X(f) - 0.22; triangle(F, a, a + 0.44, Z(4.08), Z(3.55), 0.135)
    F.jour = ombre
    # banne noire : toile inclinée et profonde, lambrequin au nom
    zl, zh, zt, da = Z(2.5), Z(2.78), Z(3.3), 0.95
    pente(F, 'mon008-gris', s0 + 0.05, s1 - 0.05, zh, zt, da, 0.09)
    aplat(F, s0 + 0.05, s1 - 0.05, zl, zh, da, 'mon008-noir'); aplat(F, s0 + 0.05, s1 - 0.05, zh - 0.025, zh, da + 0.005, 'mon008-fil')
    a = X(0.62) - AUV_L / 2; F.mur(a, a + AUV_L, zl, zl + AUV_H, da + 0.01, 'mon008-auv')
    for s, g in ((s0 + 0.05, -1), (s1 - 0.05, 1)): F.E.rel([F.q(s, 0.09, zl), F.q(s, da, zl), F.q(s, 0.09, zt)], (F.t[0] * g, F.t[1] * g, 0), NOIR)
    # grille noire à gauche, deux bacs de bois
    for z in (0.3, 0.62, 0.95): aplat(F, X(0.02), X(0.34), Z(z), Z(z) + 0.06, 0.24, 'mon008-gris')
    for f in (0.02, 0.13, 0.24, 0.335): aplat(F, X(f), X(f) + 0.07, 0.0, Z(1.02), 0.245, 'mon008-gris')
    for a, b in ((0.355, 0.745), (0.885, 0.99)):
        F.mur(X(a), X(b), 0.0, Z(1.02), 0.26, 'mon008-bacs', (0.0, min(1.0, (b - a) * L / 3.0)))
        F.plat(X(a), X(b), 0.04, 0.26, Z(1.02), (70, 38, 24))
        for s, g in ((X(a), -1), (X(b), 1)): F.joue(s, 0.04, 0.26, 0.0, Z(1.02), (80, 40, 26), g)


FACADES = {'mon8-bar': bar_ox}
# vue d'un lieu voisin : (bas, haut, saillie, teinte)
LOIN = {'mon8-bar': ((0.0, 2.5, -0.05, (26, 22, 20)), (2.5, 3.3, 0.3, NOIR), (3.3, None, 0.02, NOIR))}
