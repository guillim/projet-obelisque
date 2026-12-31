"""5, boulevard des Italiens (lieu `montmartre`, T916) : l'entrée du passage et la baie voisine de l'immeuble neuf. `qui_est_la.py` au n° 5 : La Tête dans les Nuages
(dessinée à côté sous la clef `mita3-jeux`, pas ici) et Village JouéClub (dans le passage, sans enseigne sur le boulevard : rien d'écrit). La photo Panoramax la plus
récente (29 oct. 2026, plaque « 5 » sur le pilier, regardée seulement) ne montre ni boutique ni palissade de chantier : la clef `mita5-palissade` de `LISTE` est
gardée et dessine ce qu'on y voit, à sa place et à sa largeur. Proportions redressées sur la photo ; mètres depuis le bord gauche vu de la rue, sur 13,6 m,
hauteurs pour une hauteur H de 3,73 m.

  police : « LE PASSAGE DES PRINCES » en capitales à empattements, demi-grasses, brun presque noir, sur une ligne, dans la moitié basse d'un caisson crème qui
           avance au-dessus de l'entrée, à gauche ; petit « les années / 2000 » en bas de casse à empattements, brun rouge, à même la vitre de la baie
  couleurs : pierre gris clair, verre dépoli bleu canard en haut, vert d'eau pâle en bas, grand panneau rouge brique, portillons vert d'eau, passage noir
  forme en gros : trois piliers clairs ; à gauche l'ouverture haute et sombre du passage, deux portillons à mi-hauteur ; à droite une grande baie à deux étages
  enseigne sur la rue : le caisson clair au nom du passage, sur son auvent gris
  signes distinctifs : le caisson du passage, le panneau rouge brique et ses petits cadres, la baie bleu canard, la plaque bleue « 5 »"""
from devantures_outils import Panneau, aplat
from enseignes_rue import ecrire, large

LIEU = 'montmartre'
PIERRE, OMBRE, GRIS, NOIR = (198, 199, 205), (146, 150, 160), (150, 156, 166), (46, 24, 8)
CANARD, PALE, BRIQUE, VERT = (122, 172, 178), (170, 202, 190), (184, 100, 72), (132, 190, 164)
CREME, ENCRE, BRUN, BLEU = (230, 224, 208), (44, 34, 30), (132, 62, 44), (34, 68, 158)
TEINTES = (PIERRE, OMBRE, GRIS, NOIR, CANARD, PALE, BRIQUE, VERT)
REF, LARGE = 3.73, 13.6

# capitales à empattements, à nous : hauteur 1, (avance, traits) ; un trait : (points, épaisseur)
G_, F_ = 0.165, 0.085


def _pied(x, z): return (((x - 0.1, z), (x + 0.1, z)), 0.09)


LETTRES = {
    'L': (0.56, [(((0.14, 0.03), (0.14, 0.97)), G_), (((0.14, 0.05), (0.5, 0.05), (0.52, 0.24)), F_), _pied(0.14, 0.95)]),
    'E': (0.58, [(((0.14, 0.03), (0.14, 0.97)), G_), (((0.14, 0.95), (0.49, 0.95), (0.51, 0.77)), F_), (((0.14, 0.5), (0.38, 0.5)), F_), (((0.14, 0.05), (0.5, 0.05), (0.53, 0.24)), F_)]),
    'P': (0.6, [(((0.14, 0.03), (0.14, 0.97)), G_), (((0.14, 0.95), (0.38, 0.95), (0.52, 0.84), (0.52, 0.62), (0.38, 0.5), (0.14, 0.5)), F_), _pied(0.14, 0.05)]),
    'A': (0.68, [(((0.09, 0.03), (0.33, 0.97)), F_), (((0.33, 0.97), (0.57, 0.03)), G_), (((0.2, 0.32), (0.48, 0.32)), F_), _pied(0.1, 0.05), _pied(0.56, 0.05)]),
    'S': (0.52, [(((0.43, 0.82), (0.33, 0.95), (0.17, 0.95), (0.09, 0.82), (0.11, 0.66), (0.24, 0.55), (0.39, 0.45), (0.45, 0.3), (0.42, 0.11), (0.27, 0.04), (0.12, 0.08), (0.07, 0.22)), F_ * 1.35)]),
    'G': (0.66, [(((0.54, 0.82), (0.42, 0.95), (0.27, 0.94), (0.13, 0.8), (0.1, 0.5), (0.14, 0.2), (0.28, 0.05), (0.44, 0.05), (0.56, 0.16)), F_ * 1.35), (((0.12, 0.66), (0.12, 0.34)), G_), (((0.55, 0.12), (0.55, 0.44)), G_), (((0.4, 0.45), (0.64, 0.45)), F_)]),
    'D': (0.68, [(((0.14, 0.03), (0.14, 0.97)), G_), (((0.14, 0.95), (0.38, 0.95), (0.54, 0.8), (0.58, 0.5), (0.54, 0.2), (0.38, 0.05), (0.14, 0.05)), F_ * 1.2), (((0.56, 0.66), (0.56, 0.34)), G_ * 0.8)]),
    'R': (0.66, [(((0.14, 0.03), (0.14, 0.97)), G_), (((0.14, 0.95), (0.4, 0.95), (0.52, 0.84), (0.52, 0.64), (0.4, 0.52), (0.14, 0.52)), F_), (((0.33, 0.52), (0.58, 0.04)), G_), _pied(0.14, 0.05), _pied(0.56, 0.05)]),
    'I': (0.3, [(((0.15, 0.03), (0.15, 0.97)), G_), _pied(0.15, 0.05), _pied(0.15, 0.95)]),
    'N': (0.7, [(((0.12, 0.03), (0.12, 0.97)), F_), (((0.13, 0.96), (0.56, 0.04)), G_), (((0.57, 0.03), (0.57, 0.97)), F_), _pied(0.12, 0.05), _pied(0.12, 0.95), _pied(0.57, 0.95)]),
    'C': (0.62, [(((0.53, 0.8), (0.42, 0.95), (0.27, 0.94), (0.13, 0.8), (0.1, 0.5), (0.14, 0.2), (0.28, 0.05), (0.43, 0.05), (0.54, 0.2)), F_ * 1.35), (((0.12, 0.66), (0.12, 0.34)), G_)])}

NOM, NOM_L, NOM_H, CAP, BRONZE = 'LE PASSAGE DES PRINCES', 4.45, 1.0, 0.24, (98, 56, 22)


def caisson():
    """Le nom en capitales fines et espacées, brun bronze, dans la moitié basse du caisson crème (86 % de sa largeur), sans liseré ni emblème."""
    t = Panneau(NOM_L, NOM_H, 54, CREME); A = [LETTRES[q][0] if q != ' ' else 0.36 for q in NOM]; e_ = (0.86 * NOM_L / CAP - sum(A)) / (len(A) - 1); x = 0.07 * NOM_L
    for q, a in zip(NOM, A):
        if q != ' ':
            for P, e in LETTRES[q][1]: t.d.line([t.P(x + u * CAP, 0.2 + v * CAP) for u, v in P], fill=BRONZE, width=max(1, round(e * CAP * t.k)), joint='curve')
        x += (a + e_) * CAP
    return t.fini()


def annees():
    """« les années / 2000 », à même le verre : le fond est celui de la vitre du bas."""
    t = Panneau(1.2, 0.48, 48, PALE)
    for texte, z, h in (('les années', 0.27, 0.15), ('2000', 0.04, 0.16)):
        h = min(h, 1.14 / large(texte, 0.2, 0.13))
        ecrire(t.d, *t.P(0.03, z), h * t.k, texte, BRUN, 0.13, 0.2, 'plume')
    return t.fini()


def palette():
    t = Panneau(len(TEINTES) * 0.1, 0.1, 80, NOIR)
    for i, c in enumerate(TEINTES): t.rect(i * 0.1, 0.0, i * 0.1 + 0.1, 0.1, c)
    return t.fini()


def verre():
    """La vitre du haut : bleu canard, reflets du ciel et des arbres d'en face."""
    t = Panneau(5.8, 1.65, 9, CANARD)
    t.d.polygon([t.P(*p) for p in ((0.2, 0.0), (0.5, 0.9), (1.1, 1.45), (1.5, 1.0), (1.45, 0.45), (2.0, 0.0))], fill=(96, 138, 142))
    t.d.polygon([t.P(*p) for p in ((0.35, 0.0), (0.6, 0.75), (1.0, 1.0), (1.1, 0.0))], fill=(176, 202, 198))
    for x, z, r in ((2.7, 1.35, 0.4), (3.3, 1.1, 0.3), (4.9, 1.2, 0.45), (5.4, 0.8, 0.3)): t.d.ellipse([*t.P(x - r, z + r * 0.7), *t.P(x + r, z - r * 0.7)], fill=(96, 142, 140))
    return t.fini()


def brique():
    """Le panneau rouge brique : une grande feuille et de petits cadres gris, aucun texte."""
    t = Panneau(2.7, 1.26, 16, BRIQUE)
    t.rect(0.72, 0.24, 1.42, 0.82, (184, 186, 180))
    for x, z, l, h in ((0.2, 0.36, 0.28, 0.24), (1.66, 0.58, 0.27, 0.24), (2.1, 0.64, 0.3, 0.25), (2.22, 0.18, 0.36, 0.2)): t.rect(x, z, x + l, z + h, (150, 152, 146)); t.rect(x + 0.06, z + 0.06, x + l - 0.06, z + h - 0.06, (96, 90, 82))
    return t.fini()


def portillon():
    """Verre dépoli vert d'eau des portillons, un rectangle brique en bas à gauche."""
    t = Panneau(2.4, 1.4, 10, VERT)
    for x0, x1, c in ((0.45, 0.8, (158, 208, 190)), (1.55, 1.75, (110, 164, 142))): t.rect(x0, 0.0, x1, 1.4, c)
    t.rect(0.15, 0.08, 1.45, 0.58, (172, 100, 80))
    return t.fini()


def cinq():
    t = Panneau(0.34, 0.3, 48, BLEU); h = 0.2
    ecrire(t.d, *t.P((0.34 - large('5', 0.1) * h) / 2, 0.05), h * t.k, '5', (244, 244, 246), 0.17, 0.1)
    return t.fini()


def images():
    return {'mon005it-teintes': palette(), 'mon005it-nom': caisson(), 'mon005it-annees': annees(), 'mon005it-verre': verre(), 'mon005it-brique': brique(),
            'mon005it-portillon': portillon(), 'mon005it-cinq': cinq()}


def passage(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / LARGE; Z = lambda z: z * k
    def teinte(a, b, za, zb, d, c):
        i = TEINTES.index(c); F.mur(X(a), X(b), Z(za), Z(zb) if zb else H - 0.02, d, 'mon005it-teintes', ((i + 0.3) / len(TEINTES), (i + 0.7) / len(TEINTES)), (0.3, 0.7))
    PA, PB, BA, BB, HAUT = 1.04, 6.66, 7.22, 12.98, 3.23
    # trois piliers en avant, bandeau de pierre et son filet saillant
    for a, b in ((0.0, PA), (PB, BA), (BB, LARGE)): teinte(a, b, 0.0, HAUT, 0.14, PIERRE)
    teinte(0.0, LARGE, HAUT, None, 0.14, PIERRE); F.bloc(s0, s1, 0.14, 0.21, Z(HAUT), Z(HAUT + 0.1), OMBRE, 'fhb')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.14, 0.0, H - 0.02, PIERRE, g)
    # le passage : creux profond et noir
    teinte(PA, PB, 0.0, HAUT, -0.7, NOIR)
    for s, g in ((X(PA), 1), (X(PB), -1)): F.joue(s, -0.7, 0.14, 0.0, Z(HAUT), (56, 40, 30), g)
    F.plat(X(PA), X(PB), -0.7, 0.14, Z(HAUT), (56, 40, 30), False)
    # deux portillons de verre à mi-hauteur, leurs lisses et poteaux
    for a, b, u in ((PA + 0.2, 3.6, (0.0, 1.0)), (4.6, PB - 0.04, (0.35, 1.0))):
        F.mur(X(a), X(b), Z(0.08), Z(1.45), -0.2, 'mon005it-portillon', u); F.bloc(X(a), X(b), -0.22, -0.15, Z(1.45), Z(1.52), GRIS, 'fh')
        for x in (a, b - 0.08): teinte(x, x + 0.08, 0.0, 1.52, -0.17, GRIS)
    teinte(3.95, 4.08, 0.0, 2.2, -0.3, GRIS)
    # auvent gris et caisson au nom
    F.bloc(X(0.1), X(4.75), 0.14, 0.46, Z(2.1), Z(3.12), GRIS, 'hbd')
    teinte(0.1 + NOM_L, 4.75, 2.1, 3.12, 0.46, GRIS)
    F.mur(X(0.1), X(0.1 + NOM_L), Z(2.1), Z(2.1 + NOM_H + 0.02), 0.465, 'mon005it-nom')
    F.mur(X(0.35), X(0.69), Z(1.55), Z(1.85), 0.15, 'mon005it-cinq')
    # la baie : deux étages de verre en léger retrait, meneaux et traverse en relief
    for s, g in ((X(BA), 1), (X(BB), -1)): F.joue(s, -0.08, 0.14, 0.0, Z(HAUT), OMBRE, g)
    F.plat(X(BA), X(BB), -0.08, 0.14, Z(HAUT), OMBRE, False)
    F.mur(X(BA), X(BB), Z(1.57), Z(HAUT), -0.08, 'mon005it-verre')
    teinte(BA, BB, 0.0, 1.57, -0.08, PALE)
    for i in range(1, 4): x = BA + i * (BB - BA) / 4; teinte(x - 0.025, x + 0.025, 1.57, HAUT, -0.06, GRIS); teinte(x - 0.012, x + 0.012, 0.0, 0.62, -0.07, OMBRE)
    F.bloc(X(BA), X(BB), -0.08, 0.02, Z(1.52), Z(1.6), GRIS, 'fh'); F.bloc(X(BA), X(BB), -0.08, 0.12, 0.0, Z(0.12), GRIS, 'fh')
    F.mur(X(7.75), X(8.95), Z(0.92), Z(1.4), -0.05, 'mon005it-annees')
    F.mur(X(10.1), X(12.8), Z(0.2), Z(1.46), 0.0, 'mon005it-brique')
    F.bloc(X(10.1), X(12.8), -0.08, 0.0, Z(0.2), Z(1.46), (120, 60, 42), 'hgd')


FACADES = {'mita5-palissade': passage}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mita5-palissade': ((0.0, 1.55, -0.05, VERT), (1.55, 3.23, -0.05, CANARD), (3.23, None, 0.05, PIERRE))}
