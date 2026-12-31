"""9, rue du Havre (lieu `havre`, T971) : la boutique du numéro d'après `qui_est_la.py`, sous son nom de jeu.
Vu, regardé seulement, sur Panoramax : 15 octobre 2026, de la chaussée, à 14 à 20 m.

Carole (`carolombe`), habillement, à l'angle de la rue de l'Isly
  police : capitales bâton grasses, droites, blanches, larges et espacées, petites (un quart du bandeau) ; le nom deux fois, au-dessus de l'entrée d'angle à
  gauche et au-dessus de la porte, au milieu de la devanture
  couleurs : tout noir (bandeau, piles, menuiseries), lettres blanches, vitrines sombres et profondes à petits spots, vêtements sombres, crème et bleu pâle
  forme en gros : long bandeau noir plein jusqu'à la corniche, sans store ; de gauche à droite : entrée sombre, pile, grande glace, pile, porte, pile, grande
  glace, pile large, glace étroite
  enseigne sur la rue : aucune (les petits lambrequins noirs des fenêtres du premier étage ne sont pas refaits : immeuble)
  signes distinctifs : le noir d'un bout à l'autre, le nom répété, une affichette « -15 % » dans la première glace, un portant dans la deuxième

Proman (OpenStreetMap seul : DESSINER) n'est pas dessiné : à confirmer. Aucune photo ne le montre, Carole tient tout le front de la rue du Havre, et son point
est sur le retour de la rue de l'Isly, sans devanture dans le lieu : en ouvrir une ajoutait environ 2 200 triangles et 27 ko (mesuré), le plafond du lieu
en laisse 1 000."""
from devantures_outils import Panneau, aplat, creux, uni

LIEU = 'havre'

NOIR, BLANC = (17, 17, 18), (244, 244, 242)
ZH, ZN = 2.75, 3.04                                                                 # haut des baies ; pied de la plaque du nom
LN, HN = 1.88, 0.36                                                                 # la plaque « CAROLE » ; même taille au coin et à la porte (mesuré au bandeau)
PORTANT = ((232, 228, 218), (40, 40, 46), (228, 216, 190), (168, 196, 220), (36, 34, 40), (240, 238, 232), (70, 68, 76))


def images():
    a = Panneau(LN, HN, 76, NOIR); a.baton(0.06, 1.82, 0.03, 0.3, 'CAROLE', BLANC, 0.165, 0.0, 0.38)
    b = Panneau(0.62, 0.7, 40, BLANC); b.baton(0.04, 0.4, 0.24, 0.24, '-15', NOIR, 0.18, 0.0, 0.2); b.d.line([b.P(0.46, 0.25), b.P(0.56, 0.47)], fill=NOIR, width=round(0.03 * b.k))
    for x, z in ((0.455, 0.42), (0.565, 0.3)): b.d.ellipse([*b.P(x - 0.035, z + 0.035), *b.P(x + 0.035, z - 0.035)], outline=NOIR, width=round(0.022 * b.k))
    return {'hav009-nom': a.fini(), 'hav009-solde': b.fini(), 'hav009-noir': uni(NOIR), 'hav009-blanc': uni(BLANC), 'hav009-spot': uni((255, 240, 204))}


def salle(F, a, b, z0, prof=0.66, fond=(44, 38, 36)):
    """Derrière la glace : un fond sombre et profond, des spots en haut, le seul reflet de la glace. Teintes de sommet : le fond peint sortait gris clair."""
    F.pan(a, b, z0, ZH, -prof, fond)
    F.plat(a, b, -prof, 0.06, z0, (84, 66, 48), True, 1.0, lampe=True); F.plat(a, b, -prof, 0.06, ZH, (34, 30, 30), False, 1.0, lampe=True)
    for x, g in ((a, 1), (b, -1)): F.joue(x, -prof, 0.06, z0, ZH, (44, 40, 40), g, 0.7)
    for k in range(int((b - a) / 0.9)): x = a + 0.4 + 0.9 * k + 0.07 * (k % 3); aplat(F, x, x + 0.07, ZH - 0.2 - 0.04 * (k % 2), ZH - 0.14 - 0.04 * (k % 2), -0.3, 'hav009-spot')
    F.verre(a, b, z0, ZH, 0.0, False, prof)


def mode(F, s0, s1, H):
    """Tout noir : bandeau jusqu'à la corniche, piles, deux fois le nom."""
    X = lambda m: s0 + m * (s1 - s0) / 13.7; noir = 'hav009-noir'; haut = max(H, ZN + HN)
    porte = (6.1, 7.8); entree = (0.3, 2.0)
    for x in (entree, porte):                                                       # le bandeau, coupé autour des deux noms
        c = X((x[0] + x[1]) / 2)
        F.mur(c - LN / 2, c + LN / 2, ZN, ZN + HN, 0.12, 'hav009-nom'); aplat(F, c - LN / 2, c + LN / 2, ZH, ZN, 0.12, noir); aplat(F, c - LN / 2, c + LN / 2, ZN + HN, haut, 0.12, noir)
    c1, c2 = X(1.15), X(6.95)
    for a, b in ((s0, c1 - LN / 2), (c1 + LN / 2, c2 - LN / 2), (c2 + LN / 2, s1)): aplat(F, a, b, ZH, haut, 0.12, noir)
    F.plat(s0, s1, 0.0, 0.12, ZH, NOIR, False)
    for a, b in ((0.0, 0.3), (2.0, 2.7), (5.5, 6.1), (7.8, 8.4), (11.2, 12.0), (13.4, 13.7)): aplat(F, X(a), X(b), 0.0, ZH, 0.08, noir)
    creux(F, X(0.3), X(2.0), 0.0, ZH, 0.5, NOIR, NOIR)
    for a, b in ((2.7, 5.5), (8.4, 11.2), (12.0, 13.4)):
        salle(F, X(a), X(b), 0.3); aplat(F, X(a), X(b), 0.0, 0.3, 0.06, noir)
    salle(F, X(6.1), X(7.8), 0.0, fond=(130, 100, 70))                              # la porte : personne dedans, la lumière chaude du fond
    for n, x, d, e in (('robe2', 3.75, -0.55, 0.92), ('tailleur2', 4.85, -0.3, 1.0), ('tailleur1', 8.95, -0.42, 0.95), ('robe2', 12.55, -0.56, 0.9)): F.carte(n, X(x), d, 0.3, e)
    aplat(F, X(9.45), X(11.05), 1.72, 1.75, -0.5, 'hav009-blanc')                   # le portant de la deuxième glace ; à 0,70 m derrière, le mur de la maison cache tout
    for k, c in enumerate(PORTANT):
        x = X(9.5 + 0.17 * k); d = -0.5 + 0.02 * (k % 3); zb = (0.82, 0.95, 0.7)[(k * 2) % 3]
        F.pan(x, x + 0.14, zb, 1.72, d, c)
    for x in (6.1, 7.72, 9.76, 4.06): aplat(F, X(x), X(x + 0.08), 0.0 if x < 8 else 0.3, ZH, 0.02, noir)
    aplat(F, X(6.1), X(7.8), 2.3, 2.4, 0.025, noir)
    F.mur(X(3.0), X(3.62), 0.62, 1.32, 0.03, 'hav009-solde'); aplat(F, X(8.0), X(8.22), 1.35, 1.65, 0.09, 'hav009-blanc')


FACADES = {'carolombe': mode}
LOIN = {c: () for c in FACADES}
