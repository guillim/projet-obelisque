"""T745 : la devanture en haute définition de la rue d'Amsterdam (docs/lieux/devantures-hd.md) : Land&Donkeys, 8 m, côté pair, au soleil.
Son dehors est celui de l'adresse, aux cotes de `boutiques.py` (vues Panoramax d'octobre 2026, regardées, jamais décalquées) ; son dedans vient du métier `boulangerie`, tel quel :
les tartes sur un haut comptoir de bois contre la glace de droite, les pains en gradins à gauche, ni baguette ni banne."""
import math

import etalages_pres as E
import metier_boulangerie as BO
from devanture_pres import GAIN, KM, Atelier
from etalages_pres import SOL, feuille, mot

PROF, HAUT = 3.0, 2.95                                                              # la pièce derrière la glace : celle du métier
SOLEIL = (0.62, 0.61, 0.58)                                                         # la boutique simple de ce côté est peinte au soleil (`z-boutique-soleil`) : le même gain, pas celui de l'ombre
CHAUD = (1.14, 1.0, 0.8)
Z, V = 0.34, 2.52                                                                   # le bas et le haut des glaces, ceux de la boutique simple
PORTE = (3.42, 4.66)
PIERRE = -0.1                                                                       # B1108 : ici la pierre est 6 à 7 cm derrière la façade (à zéro rue Vignon et rue du Havre) : les retours y entrent de 3 cm
HT, M0, M1 = 0.86, 0.5, 0.82                                                        # le comptoir de la vitrine droite, les deux marches de la gauche
SUSPENDUES = [(s, d, 2.36) for s, d in ((1.6, -1.15), (2.7, -1.15), (6.72, -0.6), (7.5, -0.6))]      # hautes et loin des ardoises : leur globe passe au-dessus des titres, de face comme de biais
LAMPES = [(s, d, z + 0.12, 1.3) for s, d, z in SUSPENDUES] + [(s, -2.2, 2.7, 1.3) for s in (1.0, 3.2, 5.4, 7.2)] + [(s, -0.35, 2.42, 0.6) for s in (0.8, 1.8, 2.8, 5.2, 6.2, 7.2)]
C = BO.COMPTOIR
# B1087 : une pièce garde la normale de la façade, donc le soleil de la rue ; tournée d'un demi-tour ou presque, elle lui montre le dos et reste à l'ombre. Seules des pièces rondes, que rien ne trahit ;
# les gradins et les baguettes n'ont pas de dos : ici le pain est posé un par un sur les marches de l'adresse.
GARNI = [
    *[('suspension', *p, 180) for p in SUSPENDUES], ('caisse', 3.2, -1.9, C), ('corbeille-comptoir', 2.45, -1.9, C, 200), ('miche', 1.9, -1.85, C, 160),
    # à gauche : les miches en deux rangs sur leurs marches, la pièce montée à la place de celle de la boutique simple
    *[('miche', s, d, M1, a) for s, d, a in ((0.42, -0.6, 150), (0.72, -0.76, 215), (0.99, -0.6, 130), (1.3, -0.75, 185), (1.6, -0.6, 235), (1.86, -0.77, 160))], ('gateaux-1', 2.26, -0.66, M1, 170), ('tarte-citron', 2.72, -0.62, M1, 190),
    ('tarte-chocolat', 0.45, -0.27, M0, 180), *[('miche', s, d, M0, a) for s, d, a in ((1.14, -0.3, 200), (1.44, -0.22, 140), (1.72, -0.31, 250))], *[('corbeille-croissants', s, d, M0, a) for s, d, a in ((0.8, -0.27, 165), (2.1, -0.26, 210), (2.46, -0.29, 120))],
    # à droite : les tartes, sur le comptoir
    ('tarte-framboise', 5.02, -0.28, HT, 180), ('tarte-citron', 5.38, -0.5, HT, 150), ('tarte-chocolat', 5.72, -0.28, HT, 200), ('tarte-framboise', 6.08, -0.5, HT, 230), ('miche', 6.42, -0.28, HT, 150), ('gateaux-2', 6.84, -0.44, HT, 180)]


def ane(d, l, h, encre, clair):
    """La tête d'âne de la maison, de face : deux longues oreilles, un museau pâle."""
    x, y, r = l / 2, h * 0.44, l * 0.17
    for g in (-1, 1):
        d.polygon([(x + g * r * 0.25, y - r * 0.6), (x + g * r * 0.75, y - r * 2.3), (x + g * r * 1.25, y - r * 1.9), (x + g * r * 0.95, y - r * 0.3)], fill=encre); d.polygon([(x + g * r * 0.52, y - r * 0.8), (x + g * r * 0.82, y - r * 1.95), (x + g * r * 1.04, y - r * 1.75), (x + g * r * 0.8, y - r * 0.6)], fill=clair)
    d.ellipse([x - r, y - r, x + r, y + r * 0.9], fill=encre); d.polygon([(x - r * 0.88, y), (x + r * 0.88, y), (x + r * 0.62, y + r * 1.7), (x - r * 0.62, y + r * 1.7)], fill=encre); d.ellipse([x - r * 0.74, y + r * 0.95, x + r * 0.74, y + r * 2.15], fill=clair)
    for g in (-1, 1): d.ellipse([x + g * r * 0.45 - r * 0.14, y - r * 0.12, x + g * r * 0.45 + r * 0.14, y + r * 0.2], fill=clair); d.ellipse([x + g * r * 0.28 - r * 0.09, y + r * 1.35, x + g * r * 0.28 + r * 0.09, y + r * 1.62], fill=encre)


def plante(A, s, d, z, n, graine):
    """Un pot blanc et ses feuilles qui retombent, vues des deux côtés : la verdure de la maison."""
    A.tour(s, d, z, [(0.06, 0), (0.085, 0.13), (0.075, 0.13), (0.0, 0.11)], 'c-farine', 9)
    for i in range(n):
        x = 2.4 * i + graine; r, h, l = 0.11 + 0.05 * math.sin(3.1 * i + graine), 0.2 + 0.09 * math.sin(5.3 * i + graine), 0.028 + 0.008 * math.cos(2.2 * i); c, q = math.cos(x), math.sin(x)
        p = lambda t, u, k: (s + c * r * t - q * l * u, d + (q * r * t + c * l * u) * 0.8, z + 0.11 + h * k); F = [p(0.1, 0, 0), p(0.75, -1, 0.85), p(1.5, 0, 0.8 + 0.25 * math.sin(i)), p(0.7, 1, 0.9)]
        A.face(F, 'c-pistache', (0, 0.6, 1), k=0.42 + 0.1 * (i % 3)); A.face(F, 'c-pistache', (0, -0.6, -1), k=0.34 + 0.08 * (i % 3))


def singes(a, b):
    """Menuiserie bleu clair sans banne, bandeau nu et ses capitales bleu nuit, porte au milieu entre deux glaces d'un seul tenant."""
    A = Atelier('singes', a, b, {'bleu': ((175, 226, 246), 'peint', 0.12, 0.42, 0.0, 0), 'cadre': ((80, 122, 142), 'peint', 0.2, 0.36, 0.0, 1), 'use': ((58, 84, 98), 'peint', 0.42, 0.7, 0.0, 2), 'acier': ((186, 190, 194), 'brosse', 0.12, 0.34, 0.65, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-lettre': (30, 60, 80), 'c-tranche': (22, 42, 58), 'c-blanc': (236, 238, 236)}, LAMPES, BO.AMBIANCE, CHAUD, metier=BO.palette(), taille=(592, 332), y0=0, libres=((512, 0, 592, 200), (0, 200, 592, 332)))
    E.horaires(A, (232, 240, 243), (30, 60, 80))
    def liste(titre, l):
        def f(d, w, h):
            d.rectangle([w * 0.03, h * 0.03, w * 0.97, h * 0.97], outline=(150, 196, 214), width=3); mot(d, w / 2, h * 0.3, h * 0.1, titre, (170, 214, 232), 0.15); d.line([(w * 0.24, h * 0.37), (w * 0.76, h * 0.37)], fill=(150, 196, 214), width=3)
            for i, t in enumerate(l): mot(d, w / 2, h * (0.51 + 0.125 * i), h * 0.068, t, (232, 232, 226), 0.13)
        return f
    A.tuile('tartes', feuille(132, 124, (38, 44, 52), liste('TARTES', ('FRAMBOISE', 'CITRON', 'CHOCOLAT', 'DU JOUR'))) * 1.5)
    A.tuile('cafes', feuille(116, 124, (38, 44, 52), liste('CAFÉS', ('COURT', 'NOISETTE', 'AVOINE', 'GLACÉ'))) * 1.5)
    def affiche(d, l, h):
        ane(d, l, h, (30, 60, 80), (206, 226, 234)); mot(d, l / 2, h * 0.8, h * 0.075, 'TOUT', (30, 60, 80), 0.18); mot(d, l / 2, h * 0.91, h * 0.075, 'VÉGÉTAL', (30, 60, 80), 0.18)
    A.tuile('ane', feuille(92, 124, (246, 214, 120), affiche)); E.voiles(A)
    BO.salle(A, comptoir=(1.15, 3.55), etals=(), depart=BO.MUR); BO.poser(A, GARNI)
    # --- ce que la boutique ajoute au métier : ses ardoises, les marches de gauche, le comptoir lamé de droite
    A.part = 'ardoises'; E.affiche(A, 'tartes', 4.08, 1.3, 1.3, 1.22, -PROF + 0.02); E.affiche(A, 'cafes', 0.07, 1.3, 1.12, 1.2, -PROF + 0.02)
    with A.dedans():
        A.part = 'marches'; A.bloc(0.22, 3.36, -0.46, -0.07, SOL, M0, 'bois', 'fh', 0.7); A.bloc(0.22, 3.36, -0.9, -0.46, M0, M1, 'bois', 'fh', 0.7); A.joue(3.36, -0.9, -0.07, SOL, M0, 'bois', 1, 0.7); A.joue(3.36, -0.9, -0.46, M0, M1, 'bois', 1); A.pan(0.22, 3.36, SOL, M1, -0.9, 'bois', dos=True)
        A.part = 'haut'; A.bloc(4.74, 7.78, -0.72, -0.14, SOL, HT - 0.05, 'bois', 'fg', 0.7); A.pan(4.74, 7.78, SOL, HT, -0.72, 'bois', dos=True); A.bloc(4.7, 7.8, -0.76, -0.08, HT - 0.05, HT, 'creme', 'fgbh', 0.7)
        n = 16; w = 3.04 / n
        for i in range(n): x = 4.74 + w * i; A.part = 'lame%d' % i; A.bloc(x + 0.012, x + w - 0.012, -0.14, -0.115, SOL + 0.2, HT - 0.07, 'bois', 'fgd')
        A.part = 'plantes'; plante(A, 3.12, -0.66, M1, 11, 0.4); plante(A, 7.56, -0.36, HT, 11, 1.7)
        A.part = 'tasses'; [E.tasse(A, 7.18 + 0.1 * i, -0.24 - 0.1 * (i % 2), HT, 0.036, 0.07, 'c-farine', 'c-cafe', (-1) ** i) for i in range(3)]
    # --- la menuiserie
    A.part = 'menuiserie'
    for x0, x1 in ((0.2, PORTE[0] - 0.08), (PORTE[1] + 0.08, 7.8)): E.soubassement(A, x0, x1, Z, 'cadre', 0.08, use='use'); E.cadre(A, x0, x1, Z, V, 'cadre', 1, filet='acier')
    for x0, x1 in ((0.0, 0.2), (7.8, 8.0)):
        A.bloc(x0, x1, PIERRE, 0.1, SOL, 2.6, 'cadre', 'gd', 0.9); E.panneau(A, x0, x1, 0.3, 2.5, 0.1, 'cadre', 0.015, 0.04); A.pan(x0, x1, SOL, 0.3, 0.1, 'cadre'); A.pan(x0, x1, 2.5, 2.6, 0.1, 'cadre'); A.bloc(x0 - 0.01 * (x0 > 0), x1 + 0.01 * (x0 == 0), 0.1, 0.125, SOL - 0.02, 0.22, 'use', 'fgdh')
    for x0, x1 in ((PORTE[0] - 0.08, PORTE[0]), (PORTE[1], PORTE[1] + 0.08)): A.bloc(x0, x1, -0.06, 0.1, SOL, 2.6, 'cadre', 'fgd', 0.9)
    E.porte(A, *PORTE, 2.5, 'cadre', 'acier', imposte=2.14, soub=0.2)
    A.pan(PORTE[0], PORTE[1], 2.5, 2.6, 0.05, 'cadre'); [A.pan(x0, x1, V, 2.6, 0.05, 'cadre') for x0, x1 in ((0.2, PORTE[0] - 0.08), (PORTE[1] + 0.08, 7.8))]
    # --- le bandeau : une table nue entre deux moulures, d'un bout à l'autre
    A.part = 'bandeau'; A.pan(0, 8.0, 2.6, 3.2, 0.13, 'bleu', 1.0); A.plat(0, 8.0, 0.0, 0.13, 2.6, 'cadre', False, 1.4); [A.joue(x, PIERRE, 0.13, 2.6, 3.3, 'bleu', g) for x, g in ((0, -1), (8.0, 1))]
    A.moulure(0, 8.0, [(0.13, 2.58), (0.155, 2.58), (0.165, 2.6), (0.155, 2.63), (0.13, 2.64)], 'cadre', fin=1.4); A.moulure(0, 8.0, [(0.13, 3.18), (0.16, 3.2), (0.2, 3.23), (0.2, 3.27), (PIERRE, 3.3)], 'bleu', fin=1.4)
    for x, g in ((0, -1), (8.0, 1)):                                                # B1108 : le bout des deux moulures, ouvert, laissait voir la pierre
        for m, P in (('bleu', ((0.13, 3.18), (0.2, 3.23), (0.2, 3.27), (0.13, 3.277))), ('cadre', ((0.13, 2.58), (0.155, 2.58), (0.165, 2.6), (0.13, 2.6))), ('cadre', ((0.13, 2.6), (0.165, 2.6), (0.155, 2.63), (0.13, 2.64)))): A.face([(x, d, z) for d, z in P], m, (g, 0, 0))
    A.part = 'nom'; A.lettres('LAND&DONKEYS', 4.0, 2.7, 0.133, 0.41, 'c-lettre', 'c-tranche', 0.17, 0.3, 'baton', 0.03)
    A.part = 'papiers'; E.affiche(A, 'ane', 2.82, 0.92, 0.44, 0.59, -0.03); E.pied(A, 0, 8.0)
    # --- B1087 : au soleil, le dehors prend le gain de la boutique simple de ce côté ; la salle, cuite comme à l'ombre, tourne ses normales vers le fond et ne reçoit pas le soleil de la rue
    peindre, mailler = A.textures, A.mailles
    def textures(): T, M = peindre(); M[0]['coul'] = [round(c * GAIN * KM, 4) for c in SOLEIL]; return T, M
    def mailles():
        L = mailler(); n = L[1]['normal']; nf = (A.n[0], 0.0, -A.n[1]); murs = abs(n - nf).max(1) < 1e-6; n[murs] *= -1; return L
    A.textures, A.mailles = textures, mailles
    return A


RECETTES = {'singes': (singes, HAUT)}                                               # la recette et le plafond de sa pièce
