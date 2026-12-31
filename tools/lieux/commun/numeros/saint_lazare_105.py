"""105, rue Saint-Lazare (lieu `havre`, T971) : la boutique d'après `qui_est_la.py`, sous son nom de jeu.
Vu, regardé seulement, sur Panoramax : 23 juillet et 13 août 2025, 17 juillet 2024, de la chaussée, à 15 à 25 m. Mètres depuis le bord gauche vu de la rue
et depuis le trottoir.

Sud Exprès (`sudexpres`), habillement, à côté du 107
  police : « SUD » en capitales bâton grasses, « exprès » en écriture penchée ordinaire ; brun très foncé, à gauche du milieu du bandeau, sur la moitié de sa
  largeur. Ni le signe ni le tracé de l'enseigne vue : ce serait la recopier (`enseignes.md`)
  couleurs : bandeau et huisseries crème neutre, vitrine claire, casiers bruns, pierre beige
  forme en gros : pierres à bossages de chaque côté, plus larges à droite ; bandeau plein, peu saillant ; glace à gauche, porte vitrée étroite à imposte au
  milieu, glace plus large à droite
  enseigne en hauteur à droite : petite, carrée, claire
Derrière les glaces, quelques formes simples (casiers, comptoir, portant, deux spots) : l'intérieur reste à faire ailleurs."""
from devantures_outils import Panneau, aplat, boite, uni

LIEU = 'havre'
LIGNES = {'sudexpres': dict(place=[[59.0, 137.45], 7.0], metier='mode', rang='T')}

CREME, MONTANT, BRUN, PIERRE = (208, 218, 224), (220, 229, 234), (45, 30, 22), (206, 198, 180)
JOINT, BOIS, SOMBRE, LINGE = (150, 130, 104), (120, 80, 45), (60, 45, 35), (70, 80, 110)     # teintes de sommet : un relief sans image
ZH, ZF = 2.85, 3.55                                                                 # haut des glaces et du bandeau, ceux du 107
LN, HN, PN = 3.2, 0.7, 40                                                           # le nom : plaque et texels par mètre


def images():
    a = Panneau(LN, HN, PN, CREME); a.baton(0.08, 1.2, 0.17, 0.4, 'SUD', BRUN, 0.23, 0.0, 0.22); a.baton(1.42, 3.02, 0.2, 0.33, 'exprès', BRUN, 0.16, 0.3, 0.24)
    return {'stl105-sud': a.fini(), 'stl105-creme': uni(CREME), 'stl105-montant': uni(MONTANT), 'stl105-fond': uni((172, 176, 166)), 'stl105-pierre': uni(PIERRE)}


def glace(F, a, b, z0, z1):
    """La vitre, lue sur un coin uni de son image : sans les éclats en biais, qui voilaient le dedans."""
    F.E.verre.face([F.q(a, 0.0, z0), F.q(b, 0.0, z0), F.q(b, 0.0, z1), F.q(a, 0.0, z1)], (*F.n, 0), uv=[(0.02, 0.6), (0.03, 0.6), (0.03, 0.61), (0.02, 0.61)])


def pierres(F, a, b):
    boite(F, a, b, 0.0, 0.09, 0.0, ZF, JOINT)
    for k in range(7): aplat(F, a, b, k * ZF / 7 + 0.025, (k + 1) * ZF / 7 - 0.025, 0.12, 'stl105-pierre')


def mode(F, s0, s1, H):
    """Pierres de part et d'autre, bandeau crème au nom, glace, porte à imposte, glace large ; casiers, comptoir, portant et spots derrière."""
    L = s1 - s0; X = lambda m: s0 + m * L / 7.0; a, b = X(0.45), X(6.05); n = (a + b) / 2 - 0.4
    pierres(F, s0, a); pierres(F, b, s1)
    boite(F, s0, s1, 0.0, 0.06, ZF - 0.01, min(H, ZF + 0.12), PIERRE, 'fh')                          # ferme le jour sous la corniche
    F.mur(n - LN / 2, n + LN / 2, ZH, ZF, 0.07, 'stl105-sud'); aplat(F, a, n - LN / 2, ZH, ZF, 0.07, 'stl105-creme'); aplat(F, n + LN / 2, b, ZH, ZF, 0.07, 'stl105-creme')
    F.plat(a, b, 0.0, 0.07, ZH, (120, 116, 108), False)
    # la petite enseigne : un caisson, les deux mots relus sur la plaque du nom (aucune image de plus)
    e0, e1 = X(5.2), X(5.85); boite(F, e0, e1, 0.07, 0.17, 3.02, 3.52, MONTANT)
    for u, v, x0, x1, z0, z1 in ((0.0, 0.4, 0.05, 0.6, 3.22, 3.48), (0.43, 0.97, 0.03, 0.62, 3.05, 3.23)): F.mur(X(5.2 + x0), X(5.2 + x1), z0, z1, 0.175, 'stl105-sud', (u, v), (0.12, 0.88))
    # le dedans : fond clair et pièce fermée
    glace(F, a, b, 0.18, ZH); aplat(F, a, b, 0.18, ZH, -0.6, 'stl105-fond')
    boite(F, a - 0.01, a, -0.6, 0.02, 0.18, ZH, PIERRE, 'd'); boite(F, b, b + 0.01, -0.6, 0.02, 0.18, ZH, PIERRE, 'g')
    boite(F, a, b, -0.6, 0.02, 0.17, 0.18, JOINT, 'h'); boite(F, a, b, -0.6, 0.02, ZH, ZH + 0.01, PIERRE, 'b')
    boite(F, X(4.35), X(5.75), -0.59, -0.55, 0.18, 2.2, BOIS)                                                    # les casiers, à droite
    for i in range(4):
        for j in range(4): boite(F, X(4.45 + i * 0.32), X(4.69 + i * 0.32), -0.55, -0.54, 0.75 + j * 0.34, 1.01 + j * 0.34, SOMBRE, 'f')
    boite(F, X(2.75), X(4.1), -0.5, -0.3, 0.18, 1.0, BOIS)                                                       # le comptoir
    boite(F, X(0.8), X(2.2), -0.37, -0.34, 1.72, 1.76, SOMBRE)                                                   # le portant
    for x in (0.85, 2.14): boite(F, X(x), X(x + 0.04), -0.37, -0.34, 0.18, 1.72, SOMBRE)
    for i, c in enumerate((LINGE, SOMBRE, BOIS, LINGE)): boite(F, X(0.98 + i * 0.28), X(1.2 + i * 0.28), -0.4, -0.31, 0.85 + 0.1 * (i % 2), 1.68, c)
    for x in (1.5, 4.8): aplat(F, X(x), X(x + 0.12), 2.6, 2.7, -0.3, 'stl105-montant')                           # deux spots
    # les huisseries : montants, traverses, porte étroite presque au milieu, poignée et seuil
    for x, l in ((0.45, 0.09), (2.45, 0.16), (3.84, 0.16), (5.96, 0.09)): aplat(F, X(x), X(x + l), 0.0, ZH, 0.08, 'stl105-montant')
    aplat(F, a, b, ZH - 0.1, ZH, 0.075, 'stl105-montant'); aplat(F, a, X(2.45), 0.0, 0.18, 0.07, 'stl105-montant'); aplat(F, X(4.0), b, 0.0, 0.18, 0.07, 'stl105-montant')
    aplat(F, X(2.61), X(3.84), 2.38, 2.5, 0.075, 'stl105-montant')
    for x in (2.66, 3.7): aplat(F, X(x), X(x + 0.09), 0.08, 2.38, 0.07, 'stl105-montant')
    aplat(F, X(2.75), X(3.7), 0.08, 0.24, 0.07, 'stl105-montant')
    boite(F, X(2.81), X(2.86), 0.07, 0.12, 0.92, 1.42, SOMBRE); boite(F, X(2.61), X(3.84), 0.0, 0.14, 0.0, 0.08, SOMBRE, 'fhgd')


FACADES = {'sudexpres': mode}
LOIN = {c: () for c in FACADES}
