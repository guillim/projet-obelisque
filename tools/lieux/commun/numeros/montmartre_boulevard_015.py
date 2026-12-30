"""15, boulevard Montmartre (lieu `montmartre`, T935). `qui_est_la.py` : BRED (banque, nom de jeu « Banque »), Mian Fan (petit indépendant : son vrai nom) et
Subway (nom de jeu « Subwai ») à dessiner, OpenStreetMap de 2026, rien de plus récent contre eux. Le comptoir de rachat d'or du même numéro est déjà dessiné à la
clef `mon13-or` (`montmartre_boulevard_013.py`). Photos Panoramax du 29 oct. 2026, regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le
trottoir, hauteur de référence 4,2 m (ramenée à H), estimés sur ces photos obliques.

La banque (`mon15-banque`, à gauche)
  police : « BANQUE » en capitales bâton larges et grasses, bleu marine, sur la pierre, suivies d'un « du Boulevard » plus petit et plus maigre, un peu à gauche du milieu
  couleurs : pierre crème, menuiseries gris clair, vitres sombres, bleu marine des lettres et de l'enseigne
  forme en gros : bandeau de pierre ; dessous, grande baie et porte vitrée à gauche, pilier, baie à grilles d'aération et affiche bleue, renfoncement sombre à droite
  enseigne sur la rue : carré bleu marine au bout droit du bandeau, « BANQUE » blanc souligné
  signes distinctifs : les grilles d'aération blanches, l'affiche bleue ; aucun logo

Mian Fan (`mon15-restaurant`, au milieu)
  police : « MianFan » manuscrit gras blanc (« Mian » en lettres rondes très grasses, « Fan » au pinceau, penché), à droite sur la banne ; petite ligne blanche à gauche
  couleurs : rouge vif (banne et boiseries), dessus de banne anthracite, vitres sombres, guirlande de lampes orange et roses
  forme en gros : banne saillante sur toute la largeur ; entrée en retrait à gauche, à droite cinq hautes glaces à montants rouges sur un soubassement rouge plein
  enseigne sur la rue : la banne elle-même (le rond noir du premier étage est au-dessus de la devanture, non dessiné)
  signes distinctifs : la guirlande sous la banne, le porte-menu blanc devant l'entrée ; la petite ligne dit « raviolis, dumplings », pas leur devise

Subwai (`mon15-rapide`, à droite)
  police : « SUBWAI » en capitales bâton très grasses et penchées, « SUB » jaune et « WAI » blanc, un peu à droite du milieu, sans flèche ni forme de la marque
  couleurs : bandeau vert mousse très sombre, menuiseries gris aluminium, vitres noires, jaune
  forme en gros : bandeau saillant ; dessous, porte vitrée à deux battants à gauche, entrée en retrait avec marches au milieu, glace à droite
  enseigne sur la rue : petit carré noir en potence au bout gauche, « SUB » jaune sur « WAI » blanc
  signes distinctifs : l'affiche jaune collée sur la glace de droite, les deux marches de l'entrée"""
import numpy as np
from PIL import Image, ImageDraw

from devantures_outils import Panneau, aplat, drapeau, souple, uni
from enseignes_rue import large

LIEU = 'montmartre'
REF = 4.2
PIERRE, MARINE, CADRE = (204, 190, 164), (30, 42, 108), (196, 196, 192)
ROUGE, ANTHRACITE = (190, 34, 30), (44, 42, 44)
MOUSSE, ALU, JAUNE = (52, 60, 34), (128, 130, 128), (250, 190, 24)
BLANC, NOIR = (244, 244, 240), (22, 22, 24)


def nom_banque():
    t = Panneau(4.4, 0.6, 34, PIERRE)
    t.baton(0.05, 2.5, 0.1, 0.42, 'BANQUE', MARINE, e=0.23, esp=0.24)
    t.baton(2.68, 4.34, 0.14, 0.26, 'du Boulevard'.upper(), MARINE, e=0.17, esp=0.26)
    return t.fini()


def carre_banque():
    t = Panneau(0.85, 0.8, 64, MARINE)
    t.baton(0.05, 0.8, 0.38, 0.22, 'BANQUE', BLANC, e=0.2)
    t.rect(0.08, 0.27, 0.77, 0.31, BLANC)
    return t.fini()


def vitre():
    """La glace : sombre, un reflet de ciel et de feuillage en biais ; rien de l'intérieur."""
    t = Panneau(1.2, 2.4, 10, (34, 40, 46))
    for P, c in (([(0, 2.4), (0.7, 2.4), (0, 1.1)], (78, 96, 112)), ([(1.2, 2.0), (1.2, 1.4), (0.2, 0), (0, 0), (0, 0.2)], (54, 62, 68))): t.d.polygon([t.P(*p) for p in P], fill=c)
    return t.fini()


def affiche_bleue():
    t = Panneau(0.6, 0.85, 20, (62, 56, 150))
    t.rect(0.07, 0.62, 0.53, 0.72, BLANC); t.rect(0.07, 0.48, 0.4, 0.54, BLANC); t.rect(0.07, 0.07, 0.53, 0.38, (150, 156, 214))
    return t.fini()


def grille():
    t = Panneau(1.0, 0.8, 24, (208, 208, 204))
    for k in range(7): t.rect(0.07, 0.08 + 0.1 * k, 0.93, 0.12 + 0.1 * k, (112, 112, 110))
    return t.fini()


def trait(t, P, e, c):
    """Un trait souple à bouts ronds, `e` mètres de large."""
    R = [t.P(*p) for p in souple(P)]; r = e * t.k / 2
    t.d.line(R, fill=c, width=round(2 * r), joint='curve')
    for x, y in (R[0], R[-1]): t.d.ellipse([x - r, y - r, x + r, y + r], fill=c)


def mianfan(t, x, z, h):
    """« MianFan » à nous, pied en `z` : (x, hauteur) en fractions de `h`, penché ; « Mian » très gras, « Fan » au pinceau."""
    P = lambda Q: [(x + (a + 0.16 * b) * h, z + b * h) for a, b in Q]
    for Q, e in (([(0.02, 0.0), (0.08, 0.72)], 0.2), ([(0.08, 0.72), (0.3, 0.3)], 0.17), ([(0.3, 0.3), (0.52, 0.72)], 0.17), ([(0.52, 0.72), (0.56, 0.0)], 0.2),
                 ([(0.84, 0.0), (0.86, 0.46)], 0.2), ([(0.88, 0.75), (0.885, 0.76)], 0.2),
                 ([(1.45, 0.4), (1.3, 0.52), (1.13, 0.36), (1.13, 0.12), (1.27, 0.02), (1.42, 0.16)], 0.18), ([(1.46, 0.5), (1.46, 0.2), (1.54, 0.02)], 0.18),
                 ([(1.78, 0.0), (1.8, 0.5)], 0.19), ([(1.8, 0.34), (1.98, 0.52), (2.09, 0.42), (2.08, 0.0)], 0.18),
                 ([(2.3, 0.86), (2.46, 1.02), (2.75, 0.94), (3.16, 1.06)], 0.11), ([(2.62, 0.95), (2.55, 0.5), (2.46, 0.12), (2.3, -0.04)], 0.15), ([(2.38, 0.5), (2.6, 0.54), (2.86, 0.6)], 0.09),
                 ([(3.2, 0.42), (3.06, 0.5), (2.9, 0.3), (2.92, 0.06), (3.04, 0.02), (3.2, 0.24)], 0.1), ([(3.24, 0.5), (3.18, 0.14), (3.3, 0.02), (3.4, 0.1)], 0.11),
                 ([(3.56, 0.5), (3.48, 0.0)], 0.12), ([(3.52, 0.26), (3.7, 0.5), (3.82, 0.42), (3.78, 0.06), (3.92, 0.06)], 0.1)):
        trait(t, P(Q), e * h, BLANC)


def banne():
    t = Panneau(6.2, 0.72, 40, ROUGE)
    mianfan(t, 3.6, 0.13, 0.47)
    t.baton(0.3, 2.35, 0.19, 0.17, 'RAVIOLIS - DUMPLINGS', BLANC, e=0.15, esp=0.34)
    t.rect(0.0, 0.0, 6.2, 0.035, (120, 20, 20))
    return t.fini()


def guirlande():
    t = Panneau(6.2, 0.22, 20, (26, 16, 16))
    t.d.line([t.P(0, 0.19), t.P(6.2, 0.19)], fill=(90, 70, 50), width=round(0.02 * t.k))
    for i in range(17):
        x, z = 0.18 + i * 0.365, 0.09 + 0.03 * (i % 2); c = ((255, 176, 70), (255, 176, 70), (255, 96, 140))[i % 3]
        t.d.ellipse([*t.P(x - 0.075, z + 0.075), *t.P(x + 0.075, z - 0.075)], fill=c); t.d.ellipse([*t.P(x - 0.03, z + 0.03), *t.P(x + 0.03, z - 0.03)], fill=(255, 240, 200))
    return t.fini()


def baies_rouges():
    """Cinq glaces hautes à montants rouges, lueurs de lampes, soubassement rouge à deux cadres : 4,4 × 2,7."""
    t = Panneau(4.4, 2.7, 22, ROUGE)
    for i in range(5):
        a = 0.16 + i * 0.83; t.rect(a, 0.88, a + 0.7, 2.62, (30, 24, 26))
        t.d.polygon([t.P(a, 2.62), t.P(a + 0.45, 2.62), t.P(a, 1.7)], fill=(70, 64, 70))
        t.rect(a, 2.18, a + 0.7, 2.24, ROUGE)
    for x, z, c in ((0.5, 2.4, (255, 170, 60)), (1.35, 1.9, (255, 120, 130)), (2.15, 2.45, (255, 170, 60)), (3.0, 1.75, (90, 230, 150)), (3.82, 2.42, (255, 170, 60))):
        t.d.ellipse([*t.P(x - 0.07, z + 0.07), *t.P(x + 0.07, z - 0.07)], fill=c)
    for x0, x1 in ((0.2, 2.1), (2.3, 4.2)): t.d.rectangle([*t.P(x0, 0.68), *t.P(x1, 0.2)], outline=(128, 18, 18), width=round(0.05 * t.k))
    t.rect(0, 0.78, 4.4, 0.86, (214, 56, 46))
    return t.fini()


def porte_rouge():
    t = Panneau(1.3, 2.6, 20, ROUGE)
    for a, b in ((0.12, 0.6), (0.7, 1.18)): t.rect(a, 0.5, b, 2.4, (30, 24, 26))
    t.rect(0.14, 1.6, 0.58, 1.66, ROUGE); t.rect(0.56, 1.05, 0.6, 1.4, (230, 190, 90))
    return t.fini()


def menu():
    t = Panneau(0.5, 1.1, 24, BLANC)
    t.rect(0.06, 0.93, 0.44, 1.01, ROUGE)
    for k in range(6): t.rect(0.08, 0.16 + 0.12 * k, 0.42 - 0.07 * (k % 2), 0.19 + 0.12 * k, (120, 70, 70))
    return t.fini()


def nom_rapide():
    t = Panneau(2.3, 0.52, 44, MOUSSE)
    l = large('SUBWAI', 0.2, 0.24); u = 2.14 / l
    a = 0.04; m = a + u * large('SUB', 0.2, 0.24) + 0.2 * u
    for dx, dz, c1, c2 in ((0.03, -0.025, NOIR, NOIR), (0.0, 0.0, JAUNE, BLANC)):
        t.baton(a + dx, m - 0.2 * u + dx, 0.09 + dz, 0.36, 'SUB', c1, e=0.27, pente=0.2, esp=0.2)
        t.baton(m - 0.16 * u + dx, 2.18 + dx, 0.09 + dz, 0.36, 'WAI', c2, e=0.27, pente=0.2, esp=0.2)
    return t.fini()


def lame_rapide():
    t = Panneau(0.55, 0.6, 40, NOIR)
    t.baton(0.05, 0.5, 0.33, 0.2, 'SUB', JAUNE, e=0.27, pente=0.2, esp=0.2)
    t.baton(0.05, 0.5, 0.07, 0.2, 'WAI', BLANC, e=0.27, pente=0.2, esp=0.2)
    return t.fini()


def affiche_jaune():
    t = Panneau(0.65, 0.95, 20, JAUNE)
    t.rect(0.08, 0.72, 0.57, 0.84, (40, 70, 30)); t.d.ellipse([*t.P(0.08, 0.55), *t.P(0.57, 0.3)], fill=(196, 122, 56)); t.rect(0.1, 0.4, 0.55, 0.44, (80, 140, 50)); t.rect(0.3, 0.08, 0.57, 0.2, BLANC)
    return t.fini()


def images():
    return {'mon015-pierre': uni(PIERRE), 'mon015-marine': uni(MARINE), 'mon015-cadre': uni(CADRE), 'mon015-rouge': uni(ROUGE), 'mon015-anthracite': uni(ANTHRACITE),
            'mon015-mousse': uni(MOUSSE), 'mon015-alu': uni(ALU), 'mon015-noir': uni(NOIR), 'mon015-marche': uni((150, 148, 142)),
            'mon015-banque': nom_banque(), 'mon015-carre': carre_banque(), 'mon015-vitre': vitre(), 'mon015-bleue': affiche_bleue(), 'mon015-grille': grille(),
            'mon015-banne': banne(), 'mon015-guirlande': guirlande(), 'mon015-baies': baies_rouges(), 'mon015-porte': porte_rouge(), 'mon015-menu': menu(),
            'mon015-subwai': nom_rapide(), 'mon015-lame': lame_rapide(), 'mon015-jaune': affiche_jaune()}


def cadre(F, a, b, z0, z1, d):
    """Une glace dans son cadre clair, avec son meneau."""
    aplat(F, a, b, z0, z1, d, 'mon015-cadre'); F.mur(a + 0.08, b - 0.08, z0 + 0.08, z1 - 0.08, d + 0.012, 'mon015-vitre'); aplat(F, (a + b) / 2 - 0.035, (a + b) / 2 + 0.035, z0, z1, d + 0.024, 'mon015-cadre')


def banque(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 8.4; Z = lambda z: z * k
    pa, pb = X(6.85), X(7.95)                                                     # renfoncement sombre près de la banne
    for a, b in ((s0, pa), (pb, s1)): aplat(F, a, b, 0.0, Z(2.95), 0.04, 'mon015-pierre')
    aplat(F, s0, s1, Z(2.95), H - 0.02, 0.04, 'mon015-pierre')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.04, 0.0, H - 0.02, PIERRE, g)
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.35, 0.04, 0.0, Z(2.95), PIERRE, g, 0.8)
    F.mur(pa, pb, 0.0, Z(2.95), -0.35, 'mon015-noir')
    cadre(F, X(0.5), X(2.35), Z(0.45), Z(2.8), 0.06)                              # baie, puis porte vitrée
    cadre(F, X(2.5), X(4.15), 0.0, Z(2.8), 0.06)
    cadre(F, X(4.9), X(6.7), Z(1.05), Z(2.8), 0.06)
    F.mur(X(4.9), X(6.7), Z(0.15), Z(1.0), 0.07, 'mon015-grille')
    F.mur(X(5.1), X(5.75), Z(1.3), Z(2.25), 0.1, 'mon015-bleue')
    F.mur(X(1.0), X(5.4), Z(3.14), Z(3.74), 0.06, 'mon015-banque')
    F.bloc(s0, s1, 0.0, 0.14, Z(2.95), Z(3.03), PIERRE, 'fhb')
    drapeau(F, X(7.75), Z(2.95), 'mon015-carre', 0.85, Z(0.8), MARINE, d0=0.18)


def pan_incline(F, nom, a, b, za, zb, da, db):
    u0, u1, v0, v1 = F.R.uv(nom, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(a, da, za), F.q(b, da, za), F.q(b, db, zb), F.q(a, db, zb)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def restaurant(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 6.2; Z = lambda z: z * k
    pa, pb = X(0.3), X(1.65)                                                      # entrée en retrait à gauche
    aplat(F, s0, pa, 0.0, Z(2.72), 0.14, 'mon015-rouge'); F.mur(pb, s1 - 0.1, 0.0, Z(2.72), 0.34, 'mon015-baies'); aplat(F, s1 - 0.1, s1, 0.0, Z(2.72), 0.34, 'mon015-rouge')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.34 if g > 0 else 0.14, 0.0, Z(2.72), ROUGE, g)
    F.joue(pa, -0.45, 0.14, 0.0, Z(2.72), ROUGE, 1, 0.85); F.joue(pb, -0.45, 0.34, 0.0, Z(2.72), ROUGE, -1, 0.85)
    F.mur(pa, pb, 0.0, Z(2.6), -0.45, 'mon015-porte'); aplat(F, pa, pb, Z(2.6), Z(2.72), -0.45, 'mon015-rouge')
    F.mur(s0, s1, Z(2.72), Z(2.94), 0.36, 'mon015-guirlande')
    # la banne : face au nom, dessus anthracite incliné jusqu'au mur, joues
    F.mur(s0, s1, Z(2.94), Z(3.66), 0.85, 'mon015-banne'); F.plat(s0, s1, 0.0, 0.85, Z(2.94), (120, 30, 26), False)
    pan_incline(F, 'mon015-anthracite', s0, s1, Z(3.66), Z(4.05), 0.85, 0.06)
    for s, g in ((s0, -1), (s1, 1)):
        F.joue(s, 0.0, 0.85, Z(2.94), Z(3.66), ROUGE, g)
        F.E.rel([F.q(s, 0.06, Z(3.66)), F.q(s, 0.85, Z(3.66)), F.q(s, 0.06, Z(4.05))], (F.t[0] * g, F.t[1] * g, 0), ANTHRACITE)
    aplat(F, s0, s1, Z(3.66), H - 0.02, 0.03, 'mon015-rouge')
    # porte-menu blanc devant l'entrée
    F.mur(X(0.08), X(0.58), Z(0.55), Z(1.6), 0.6, 'mon015-menu'); F.bloc(X(0.3), X(0.36), 0.56, 0.59, 0.0, Z(0.55), NOIR, 'fgd')


def rapide(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 5.6; Z = lambda z: z * k
    pa, pb = X(2.05), X(3.85)
    aplat(F, s0, pa, 0.0, Z(2.85), 0.04, 'mon015-alu'); aplat(F, pb, s1, 0.0, Z(2.85), 0.04, 'mon015-alu')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.04, 0.0, H - 0.02, ALU, g)
    for a, b in ((0.2, 0.98), (1.08, 1.86), (4.05, 5.25)): F.mur(X(a), X(b), Z(0.22), Z(2.65), 0.055, 'mon015-vitre')
    for a, b in ((0.82, 0.86), (1.2, 1.24)): aplat(F, X(a), X(b), Z(1.0), Z(1.6), 0.07, 'mon015-cadre')
    F.mur(X(4.25), X(4.9), Z(1.25), Z(2.2), 0.07, 'mon015-jaune')
    # entrée en retrait : deux marches, porte sombre
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.35, 0.04, 0.0, Z(2.85), ALU, g, 0.75)
    F.mur(pa, pb, Z(0.3), Z(2.6), -0.35, 'mon015-vitre'); aplat(F, pa, pb, Z(2.6), Z(2.85), -0.35, 'mon015-noir')
    aplat(F, (pa + pb) / 2 - 0.04, (pa + pb) / 2 + 0.04, Z(0.3), Z(2.6), -0.335, 'mon015-alu')
    for i, (z0, z1) in enumerate(((0.0, 0.15), (0.15, 0.3))):
        d = -0.02 - 0.15 * i; aplat(F, pa, pb, Z(z0), Z(z1), d, 'mon015-marche'); F.plat(pa, pb, d - 0.15, d, Z(z1), (168, 166, 158))
    # bandeau saillant vert mousse, le nom
    aplat(F, s0, s1, Z(2.85), Z(3.75), 0.3, 'mon015-mousse'); F.plat(s0, s1, 0.0, 0.3, Z(2.85), NOIR, False); F.plat(s0, s1, 0.0, 0.3, Z(3.75), (70, 76, 58))
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, 0.0, 0.3, Z(2.85), Z(3.75), MOUSSE, g)
    aplat(F, s0, s1, Z(3.75), H - 0.02, 0.05, 'mon015-pierre')
    m = X(3.35); F.mur(m - 1.15, m + 1.15, Z(3.04), Z(3.56), 0.315, 'mon015-subwai')
    drapeau(F, X(0.15), Z(2.95), 'mon015-lame', 0.55, Z(0.6), NOIR, d0=0.42)


FACADES = {'mon15-rapide': rapide, 'mon15-restaurant': restaurant, 'mon15-banque': banque}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon15-rapide': ((0.0, 2.85, -0.05, (70, 72, 74)), (2.85, 3.75, 0.25, MOUSSE), (3.75, None, 0.02, PIERRE)),
        'mon15-restaurant': ((0.0, 2.9, -0.05, ROUGE), (2.9, 3.7, 0.6, ROUGE), (3.7, None, 0.1, ANTHRACITE)),
        'mon15-banque': ((0.0, 2.95, -0.05, (112, 116, 118)), (2.95, None, 0.02, PIERRE))}
