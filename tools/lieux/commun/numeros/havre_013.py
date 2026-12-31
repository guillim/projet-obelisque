"""13, rue du Havre et 13, place du Havre (lieu `havre`, T971) : une seule boutique d'angle, deux faces, d'après `qui_est_la.py`, sous son nom de jeu.
Vu, regardé seulement, sur Panoramax : 15 octobre 2026, de la chaussée, à 18 et 25 m.

Morgon (`morganelle`), habillement
  police : capitales bâton géométriques fines, droites, très espacées, toutes du même gris-bleu très sombre ; une seule ligne, posée à même le mur, sur
  l'entrée de chaque face (le dessin dans le O de la marque n'est pas refait : ni logo ni quasi-copie)
  couleurs : devanture lisse gris clair de bout en bout sous sa moulure, menuiseries noires, fonds sombres à lumières chaudes, affiche rose pâle au « -50 » rouge
  forme en gros : larges baies rectangulaires sans store entre des piles grises étroites. Rue du Havre, de gauche à droite : vitrine (caisson noir, grille au
  pied, grand écran bleu violet), entrée ouverte sous le nom, vitrine à l'affiche. Place du Havre : pile d'angle, entrée, pile, large vitrine sombre
  enseigne sur la rue : aucune
  signes distinctifs : le nom deux fois, le gris uni, les baies noires ; les pastilles rouges des piles sont l'emblème de la marque : non refaites
  intérieur : à elle (fond sombre, portants, lampes), sans les mannequins de série"""
from devantures_outils import Panneau, aplat, glyphe, uni

LIEU = 'havre'

GRIS, CORNICHE, NOIR, LETTRE = (176, 173, 166), (200, 197, 190), (24, 23, 25), (38, 34, 46)
ROSE, ROUGE, FOND, SOL, LAMPE = (238, 208, 208), (200, 34, 48), (34, 28, 27), (52, 42, 36), (255, 196, 118)
ZH, ZN, LN, HN = 2.75, 2.92, 2.2, 0.42                                             # haut des baies ; le nom, peint sur le gris du mur
PROF = 0.66                                                                        # la salle derrière les glaces


def images():
    a = Panneau(LN, HN, 80, GRIS); e, h, esp = 0.155, 0.29, 0.86; g = [glyphe(c)[0] for c in 'MORGON']
    kx = (LN - 0.08 - e * h) / (sum(g) + 5 * esp); x = 0.04
    for i, c in enumerate('MORGON'):
        a.baton(x, x + g[i] * kx + e * h, (HN - h) / 2, h, c, LETTRE, e, 0.0, 0.0); x += (g[i] + esp) * kx
    p = Panneau(0.9, 1.45, 40, ROSE); p.baton(0.06, 0.84, 0.55, 0.42, '-50', ROUGE, 0.22, 0.0, 0.2)
    v = Panneau(1.2, 1.25, 32, (72, 62, 140))                                        # l'écran : un dégradé et des formes claires, sans texte
    for k in range(8): v.rect(0.0, k * 0.157, 1.2, (k + 1) * 0.157, (58 + 9 * k, 50 + 8 * k, 126 + 12 * k))
    v.rect(0.66, 0.0, 0.98, 0.82, (176, 160, 214)); v.d.ellipse([*v.P(0.7, 1.08), *v.P(0.94, 0.8)], fill=(214, 186, 196))
    for z, l in ((0.86, 0.42), (0.7, 0.3)): v.rect(0.1, z, 0.1 + l, z + 0.08, (226, 222, 244))
    r = Panneau(1.2, 1.7, 36, FOND)                                                  # un portant : sa barre et des vêtements pendus
    r.rect(0.04, 1.5, 1.16, 1.53, (150, 128, 96)); r.rect(0.06, 0.0, 0.09, 1.5, (92, 80, 64)); r.rect(1.11, 0.0, 1.14, 1.5, (92, 80, 64))
    for k, (c, bas) in enumerate((((150, 124, 98), 0.55), ((66, 62, 70), 0.3), ((196, 180, 156), 0.72), ((96, 46, 44), 0.5), ((120, 112, 88), 0.36))):
        x = 0.12 + 0.195 * k; r.d.polygon([r.P(*q) for q in ((x + 0.07, 1.5), (x + 0.13, 1.5), (x + 0.2, 1.36), (x + 0.18, bas), (x + 0.02, bas), (x, 1.36))], fill=c)
    q = Panneau(0.3, 0.3, 40, FOND)
    for k, c in ((0.15, (92, 62, 42)), (0.1, (176, 122, 70)), (0.06, LAMPE)): q.d.ellipse([*q.P(0.15 - k, 0.15 + k), *q.P(0.15 + k, 0.15 - k)], fill=c)
    return {'hav013-nom': a.fini(), 'hav013-affiche': p.fini(), 'hav013-ecran': v.fini(), 'hav013-portant': r.fini(), 'hav013-lampe': q.fini(),
            'hav013-gris': uni(GRIS), 'hav013-corniche': uni(CORNICHE), 'hav013-noir': uni(NOIR), 'hav013-fond': uni(FOND)}


def salle(F, a, b, z0, portants, lampes):
    """La salle derrière une baie : fond sombre, portants (centres, en part de la baie) et lampes chaudes."""
    aplat(F, a, b, z0, ZH, -PROF, 'hav013-fond'); F.plat(a, b, -PROF, 0.06, z0, SOL); F.plat(a, b, -PROF, 0.06, ZH, NOIR, False)
    for x, g in ((a, 1), (b, -1)): F.joue(x, -PROF, 0.06, z0, ZH, FOND, g)
    for t in portants: m = a + t * (b - a); F.mur(m - 0.5, m + 0.5, z0 + 0.02, min(z0 + 1.75, ZH - 0.3), -0.5, 'hav013-portant')
    for t in lampes: m = a + t * (b - a); F.mur(m - 0.13, m + 0.13, ZH - 0.56, ZH - 0.3, -0.62, 'hav013-lampe')
    F.verre(a, b, z0, ZH, 0.0, False, PROF)


def mode(F, s0, s1, H):
    """Gris lisse sous sa moulure, larges baies noires, le nom sur le mur ; le front de la rue du Havre fait 7,3 m, celui de la place 7,2 m."""
    rue = s1 - s0 > 7.25; L = 7.3 if rue else 7.2; X = lambda m: s0 + m * (s1 - s0) / L; haut = max(H, ZN + HN + 0.16)
    gris, noir = 'hav013-gris', 'hav013-noir'
    #     (début, fin, pied, portants, lampes)
    baies = (((0.25, 2.6, 0.42, (), (0.2,)), (2.92, 5.2, 0.0, (0.74,), (0.45, 0.75)), (5.55, 7.05, 0.35, (), ())) if rue
             else ((0.6, 2.95, 0.0, (0.72,), (0.35, 0.7)), (3.55, 6.85, 0.35, (0.24, 0.66), (0.45, 0.88))))
    c = X(4.06 if rue else 3.0)
    F.mur(c - LN / 2, c + LN / 2, ZN, ZN + HN, 0.1, 'hav013-nom')
    for a, b, z0, z1 in ((s0, c - LN / 2, ZH, haut), (c + LN / 2, s1, ZH, haut), (c - LN / 2, c + LN / 2, ZH, ZN), (c - LN / 2, c + LN / 2, ZN + HN, haut)): aplat(F, a, b, z0, z1, 0.1, gris)
    F.plat(s0, s1, 0.0, 0.1, ZH, GRIS, False)
    aplat(F, s0, s1, haut - 0.12, haut, 0.2, 'hav013-corniche'); F.pan(s0, s1, haut - 0.19, haut - 0.12, 0.105, (150, 146, 138)); F.plat(s0, s1, 0.1, 0.2, haut - 0.12, GRIS, False); F.plat(s0, s1, 0.1, 0.2, haut, CORNICHE)
    bords = [0.0, *(v for b in baies for v in b[:2]), L]
    for a, b in zip(bords[::2], bords[1::2]): aplat(F, X(a), X(b), 0.0, ZH, 0.1, gris)
    for a, b, z0, portants, lampes in baies:
        salle(F, X(a), X(b), z0, portants, lampes)
        for x in (a, b - 0.09): aplat(F, X(x), X(x + 0.09), z0, ZH, 0.04, noir)
        aplat(F, X(a), X(b), ZH - (0.3 if z0 else 0.1), ZH, 0.05, noir)                  # caisson du rideau, ou traverse de la porte
        if z0:
            aplat(F, X(a), X(b), 0.0, z0, 0.06, noir)
            if rue and a < 1:
                for z in (0.12, 0.27): aplat(F, X(a + 0.08), X(b - 0.08), z, z + 0.05, 0.07, gris)
        else:
            aplat(F, X(a + 0.74), X(a + 0.8), 0.0, ZH, 0.02, noir); aplat(F, X(a + 0.09), X(a + 0.74), 0.9, 0.98, 0.02, noir)   # le battant vitré
    if rue:
        aplat(F, X(1.15), X(2.38), 0.8, 2.3, -0.06, 'hav013-ecran')
        F.mur(X(5.75), X(6.85), 0.55, 2.3, -0.06, 'hav013-affiche')


FACADES = {'morganelle': mode}
LOIN = {c: () for c in FACADES}
