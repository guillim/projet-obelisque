"""23, boulevard Montmartre (lieu `montmartre`, T937). `qui_est_la.py` : Le Phénix (restaurant, OpenStreetMap du 2026-08-30), rien de plus récent contre lui ; la boutique de
vêtements (ligne 21 du tableau du lieu, photo du 29 oct. 2026 ; Sirene : habillement actif) est « De Fursak » au jeu (`commerces.md`, « Les marques »). Photos Panoramax du
29 oct. 2026 et du 19 fév. 2025, regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le trottoir, sur 4,18 m de haut (ramenés à H), lus à l'œil.

Le Phénix (`mon23-restaurant`, petit indépendant : son vrai nom ; le numéro de téléphone du bandeau n'est pas recopié)
  police : « LE PHENIX » (sans accent, comme sur le bandeau) en capitales bâton grasses jaune d'or, 0,36 m, à gauche, 40 % du bandeau ; puis deux caractères chinois jaunes (phénix), plus hauts ;
    à droite deux petites lignes jaunes, « Traiteur Asiatique » et le téléphone (des pavés illisibles)
  couleurs : bandeau bordeaux, menuiseries et soubassement rouge sombre, vitres presque noires, mouluration claire au-dessus
  forme en gros : bandeau haut sur toute la largeur ; vitrine large à soubassement, porte en retrait à imposte, vitrine étroite à soubassement
  enseigne sur la rue : aucune potence
  signes distinctifs : le jaune sur bordeaux et les caractères chinois, la carte blanche collée sur la vitre, le bac rouge à couvercle blanc au pied de la vitrine (sans logo)

De Fursak (`mon23-vetements`)
  police : « FURSAK » en capitales bâton maigres gris brun, très espacées, petites (0,22 m), sur la pierre au-dessus de la travée de droite
  couleurs : pierre peinte blanc crème, menuiseries blanches, vitres gris sombre à reflets, plinthe et corniche beiges
  forme en gros : baie vitrée pâle à deux portes à gauche, trumeau, grande vitrine à petits bois (un traverse, deux montants), large trumeau, vitrine à traverse, porte à droite
  enseigne sur la rue : aucune potence
  signes distinctifs : la façade tout en crème sans bandeau de couleur, le nom discret, les grandes baies à cadres blancs"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni

LIEU = 'montmartre'
BORDEAUX, ROUGE, JAUNE, PALE = (122, 30, 34), (112, 22, 24), (250, 196, 36), (190, 184, 170)
CREME, BLANC, PLINTHE, CORNICHE, ENCRE = (232, 227, 213), (242, 240, 232), (176, 150, 128), (206, 190, 158), (74, 64, 56)
REF = 4.18
NOM_L, NOM_H = 3.55, 0.62
FUR_L, FUR_H = 2.3, 0.36

# les deux caractères du phénix, à nous, au trait : case de 1, pied en 0
CADRE = [[(0.2, 0.96), (0.19, 0.45), (0.02, 0.02)], [(0.2, 0.96), (0.8, 0.96), (0.81, 0.22), (0.87, 0.05), (0.98, 0.05), (0.99, 0.2)]]
CHINOIS = (
    CADRE + [[(0.53, 0.9), (0.46, 0.81)], [(0.34, 0.3), (0.34, 0.8), (0.66, 0.8), (0.66, 0.47)], [(0.34, 0.63), (0.66, 0.63)], [(0.34, 0.47), (0.66, 0.47)],
             [(0.34, 0.3), (0.73, 0.3), (0.7, 0.08), (0.62, 0.05)], [(0.34, 0.17), (0.31, 0.06)], [(0.45, 0.17), (0.47, 0.07)], [(0.56, 0.18), (0.6, 0.1)]],
    CADRE + [[(0.53, 0.91), (0.47, 0.82)], [(0.36, 0.8), (0.66, 0.8), (0.66, 0.54), (0.36, 0.54), (0.36, 0.8)], [(0.36, 0.67), (0.66, 0.67)],
             [(0.34, 0.42), (0.68, 0.42)], [(0.37, 0.25), (0.65, 0.25)], [(0.29, 0.06), (0.73, 0.06)], [(0.51, 0.42), (0.51, 0.06)]],
)


def nom_phenix():
    t = Panneau(NOM_L, NOM_H, 52, BORDEAUX)
    t.baton(0.05, 2.22, 0.13, 0.37, 'LE PHENIX', JAUNE, e=0.17, esp=0.38)
    for i, traits in enumerate(CHINOIS):
        x = 2.38 + i * 0.58
        for Q in traits: t.d.line([t.P(x + u * 0.5, 0.06 + v * 0.5) for u, v in Q], fill=JAUNE, width=round(0.036 * t.k), joint='curve')
    return t.fini()


def traiteur():
    t = Panneau(1.55, NOM_H, 40, BORDEAUX)
    t.baton(0.02, 1.52, 0.35, 0.16, 'Traiteur Asiatique', JAUNE, e=0.16, esp=0.14)
    for i in range(5):                                                                 # le téléphone : cinq paires de pavés, aucun chiffre
        for j in (0, 1): t.d.rectangle([*t.P(0.06 + i * 0.3 + j * 0.1, 0.24), *t.P(0.13 + i * 0.3 + j * 0.1, 0.08)], outline=JAUNE, width=round(0.028 * t.k))
    return t.fini()


def nom_fursak():
    t = Panneau(FUR_L, FUR_H, 68, CREME)
    t.baton(0.07, FUR_L - 0.07, 0.07, 0.22, 'FURSAK', ENCRE, e=0.13, esp=0.95)
    return t.fini()


def vitre(l, h, px, fond, graine, taches, montants=(), traverses=(), bois=None, e=0.08):
    """Une vitre vue de la rue : teinte sombre, reflets en pans flous, puis son cadre et ses petits bois. Rien de l'intérieur."""
    t = Panneau(l, h, px, fond); rnd = np.random.default_rng(graine)
    for c in taches:
        x, z = rnd.uniform(0, l), rnd.uniform(0.35 * h, h)
        t.d.polygon([t.P(x + rnd.uniform(-0.45, 0.45) * l, z + rnd.uniform(-0.25, 0.25) * h) for _ in range(5)], fill=c)
    t.im = t.im.filter(ImageFilter.GaussianBlur(0.05 * t.k)); t.d = ImageDraw.Draw(t.im)
    if bois:
        for x in montants: t.rect(x * l - e / 2, 0, x * l + e / 2, h, bois)
        for z in traverses: t.rect(0, z * h - e / 2, l, z * h + e / 2, bois)
        t.d.rectangle([*t.P(e / 4, h - e / 4), *t.P(l - e / 4, e / 4)], outline=bois, width=round(e * t.k))
    return t.fini()


def baie():
    """La baie de gauche : glaces pâles, deux vantaux au milieu, imposte."""
    L, H_ = 2.75, 3.0; t = Panneau(L, H_, 20, (150, 158, 160))
    for x, z, w, h, c in ((0.1, 2.35, 0.9, 0.5, (96, 104, 100)), (1.6, 2.4, 1.0, 0.45, (186, 192, 190)), (0.1, 0.3, 0.7, 1.7, (182, 184, 180)), (1.95, 0.3, 0.7, 1.7, (176, 180, 178))):
        t.rect(x, z, x + w, z + h, c)
    for x in (0.04, 0.8, 1.37, 1.95, 2.71): t.rect(x - 0.05, 0, x + 0.05, H_, BLANC)
    t.rect(0, 2.22, L, 2.34, BLANC); t.rect(0, 0, L, 0.2, BLANC); t.rect(0, H_ - 0.09, L, H_, BLANC)
    for x in (1.25, 1.49): t.rect(x - 0.025, 0.95, x + 0.025, 1.4, (80, 78, 72))
    return t.fini()


def porte_creme():
    L, H_ = 1.2, 3.0; t = Panneau(L, H_, 20, (58, 60, 58))
    t.d.polygon([t.P(0.1, 0.9), t.P(1.05, 2.0), t.P(1.05, 2.25), t.P(0.1, 1.25)], fill=(98, 104, 100)); t.rect(0.1, 2.45, 1.1, 2.9, (122, 130, 130))
    for x0, x1 in ((0, 0.13), (1.07, L)): t.rect(x0, 0, x1, H_, BLANC)
    for z0, z1 in ((0, 0.28), (2.22, 2.38), (2.9, H_)): t.rect(0, z0, L, z1, BLANC)
    t.rect(0.2, 1.0, 0.27, 1.45, (206, 204, 190))
    return t.fini()


def porte_rouge():
    L, H_ = 1.2, 3.0; t = Panneau(L, H_, 24, (24, 18, 14))
    t.d.polygon([t.P(0.15, 1.2), t.P(1.0, 2.1), t.P(1.0, 2.3), t.P(0.15, 1.5)], fill=(52, 46, 40))
    for x0, x1 in ((0, 0.14), (1.06, L)): t.rect(x0, 0, x1, H_, ROUGE)
    for z0, z1 in ((0, 0.55), (2.3, 2.46), (2.9, H_)): t.rect(0, z0, L, z1, ROUGE)
    t.rect(0.2, 1.05, 0.25, 1.4, (190, 176, 130))
    return t.fini()


def carte():
    t = Panneau(0.45, 0.8, 36, (238, 236, 228))
    t.rect(0.07, 0.66, 0.38, 0.73, ROUGE)
    for i in range(5): t.rect(0.06, 0.08 + i * 0.11, 0.19, 0.11 + i * 0.11, ENCRE); t.rect(0.25, 0.07 + i * 0.11, 0.39, 0.13 + i * 0.11, (190, 120, 60))
    return t.fini()


def images():
    reflets_noirs = ((60, 52, 40), (44, 46, 40), (16, 10, 8), (86, 74, 52), (32, 34, 30))
    reflets_gris = ((150, 156, 146), (62, 68, 60), (184, 182, 168), (96, 102, 92), (44, 46, 42), (120, 128, 128))
    return {'mon023-nom': nom_phenix(), 'mon023-traiteur': traiteur(), 'mon023-fursak': nom_fursak(), 'mon023-carte': carte(),
            'mon023-glace': vitre(2.5, 2.1, 16, (40, 36, 30), 4, reflets_noirs, (0.02,), (), ROUGE, 0.1),
            'mon023-vitrine': vitre(3.5, 2.65, 16, (68, 70, 64), 9, reflets_gris, (0.24, 0.7), (0.74,), BLANC, 0.09),
            'mon023-travee': vitre(2.5, 2.65, 16, (60, 62, 58), 17, reflets_gris, (), (0.74,), BLANC, 0.11),
            'mon023-baie': baie(), 'mon023-porte': porte_creme(), 'mon023-huis': porte_rouge(),
            'mon023-bordeaux': uni(BORDEAUX), 'mon023-rouge': uni(ROUGE), 'mon023-pale': uni(PALE), 'mon023-creme': uni(CREME), 'mon023-blanc': uni(BLANC),
            'mon023-plinthe': uni(PLINTHE), 'mon023-corniche': uni(CORNICHE), 'mon023-ombre': uni((158, 146, 124))}


def phenix(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 5.4; Z = lambda z: z * k
    # le bandeau, le nom puis les petites lignes, la moulure claire
    aplat(F, s0, s1, Z(3.0), Z(3.95), 0.08, 'mon023-bordeaux'); aplat(F, s0, s1, Z(3.95), H - 0.02, 0.1, 'mon023-pale')
    F.mur(X(0.12), X(0.12 + NOM_L), Z(3.16), Z(3.16 + NOM_H), 0.095, 'mon023-nom'); F.mur(X(3.74), X(5.29), Z(3.16), Z(3.16 + NOM_H), 0.095, 'mon023-traiteur')
    F.plat(s0, s1, -0.03, 0.08, Z(3.0), BORDEAUX, False)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.08, 0.0, H - 0.02, ROUGE, g)
    for a, b in ((0.0, 0.22), (2.72, 2.95), (4.15, 4.35), (5.2, 5.4)): aplat(F, X(a), X(b), 0.0, Z(3.0), 0.05, 'mon023-rouge')
    # deux vitrines à soubassement, la porte en retrait
    F.mur(X(0.22), X(2.72), Z(0.95), Z(3.0), -0.04, 'mon023-glace'); F.mur(X(4.35), X(5.2), Z(0.95), Z(3.0), -0.04, 'mon023-glace', (0.0, 0.34), (0.0, 1.0))
    for a, b in ((0.22, 2.72), (4.35, 5.2)):
        aplat(F, X(a), X(b), 0.0, Z(0.95), 0.03, 'mon023-rouge'); F.plat(X(a), X(b), -0.04, 0.03, Z(0.95), (150, 60, 56), False)
    F.mur(X(2.95), X(4.15), 0.0, Z(3.0), -0.32, 'mon023-huis')
    for s, g in ((X(2.95), 1), (X(4.15), -1)): F.joue(s, -0.32, 0.05, 0.0, Z(3.0), ROUGE, g)
    # la carte sur la vitre, le bac rouge à couvercle blanc
    F.mur(X(2.12), X(2.57), Z(1.45), Z(2.25), -0.02, 'mon023-carte')
    F.bloc(X(1.55), X(2.55), 0.03, 0.26, 0.0, Z(0.72), (178, 34, 32), 'fgd'); F.bloc(X(1.53), X(2.57), 0.03, 0.28, Z(0.72), Z(0.84), (236, 234, 228), 'fgdh')
    aplat(F, X(1.75), X(2.35), Z(0.22), Z(0.52), 0.265, 'mon023-blanc')


def fursak(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 12.8; Z = lambda z: z * k
    # la pierre crème : trumeaux, bandeau, corniche ; le nom au-dessus de la travée de droite
    for a, b in ((0.0, 0.35), (3.1, 3.8), (7.3, 8.45), (10.95, 11.25), (12.45, 12.8)): aplat(F, X(a), X(b), 0.0, Z(3.0), 0.05, 'mon023-creme')
    aplat(F, s0, s1, Z(3.0), Z(3.86), 0.05, 'mon023-creme'); aplat(F, s0, s1, Z(3.86), H - 0.02, 0.11, 'mon023-corniche'); aplat(F, s0, s1, Z(3.86), Z(3.93), 0.115, 'mon023-ombre')
    F.plat(s0, s1, 0.05, 0.11, Z(3.86), (158, 146, 124), False)
    F.mur(X(10.45 - FUR_L / 2), X(10.45 + FUR_L / 2), Z(3.2), Z(3.2 + FUR_H), 0.06, 'mon023-fursak')
    for x in (8.0, 12.66): aplat(F, X(x), X(x + 0.05), Z(0.35), Z(3.75), 0.058, 'mon023-ombre')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.05, 0.0, H - 0.02, CREME, g)
    for a, b in ((0.0, 0.35), (3.1, 3.8), (7.3, 8.45), (10.95, 11.25), (12.45, 12.8)): aplat(F, X(a), X(b), 0.0, Z(0.3), 0.065, 'mon023-plinthe')
    # baie de gauche, grande vitrine, travée, porte : en retrait, tableaux et linteaux
    F.mur(X(0.35), X(3.1), 0.0, Z(3.0), -0.32, 'mon023-baie'); F.mur(X(11.25), X(12.45), 0.0, Z(3.0), -0.34, 'mon023-porte')
    for a, b, nom in ((3.8, 7.3, 'mon023-vitrine'), (8.45, 10.95, 'mon023-travee')):
        F.mur(X(a), X(b), Z(0.35), Z(3.0), -0.32, nom); aplat(F, X(a), X(b), 0.0, Z(0.35), 0.03, 'mon023-plinthe'); F.plat(X(a), X(b), -0.32, 0.03, Z(0.35), PALE, False)
    for a, b, d in ((0.35, 3.1, -0.32), (3.8, 7.3, -0.32), (8.45, 10.95, -0.32), (11.25, 12.45, -0.34)):
        for s, g in ((X(a), 1), (X(b), -1)): F.joue(s, d, 0.05, 0.0, Z(3.0), BLANC, g)


FACADES = {'mon23-restaurant': phenix, 'mon23-vetements': fursak}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon23-restaurant': ((0.0, 3.0, -0.04, (74, 24, 22)), (3.0, 3.95, 0.08, BORDEAUX), (3.95, None, 0.1, PALE)),
        'mon23-vetements': ((0.0, 3.0, -0.08, (134, 134, 126)), (3.0, 3.86, 0.05, CREME), (3.86, None, 0.11, CORNICHE))}
