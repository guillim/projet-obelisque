"""9, boulevard des Capucines (lieu `capucines`, T905). `qui_est_la.py` (29 déc. 2026) : Huawei, téléphonie (OpenStreetMap du 2025-08-08, rien de plus récent
contre lui) ; `commerces.md` le nomme « Huawey ». Vu sur la photo Panoramax du 29 oct. 2026 (22 m, « 9 » lisible au-dessus de la porte), regardée seulement :
vitrines tapissées (fermé ou en travaux : à confirmer). Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Huawey (`cap9-telephonie`)
  police : « HUAWEY » en capitales sans empattement, grasses, un peu espacées, or clair chaud rétroéclairé (halo), sur la pierre ; une fois au-dessus de chaque vitrine,
    large de 52 % de la travée, environ 21 cm de haut
  couleurs : pierre beige clair, encadrement de porte un peu plus clair ; en haut des vitrines un caisson noir puis une bande brun sombre ; vitrines tapissées
    d'un collage en noir, gris et blanc
  forme en gros : front symétrique, pilier, vitrine, pilier, porte dans un grand cadre de pierre en saillie, pilier, vitrine, pilier ; porte en retrait, plafond clair
    à deux petites lampes, portes vitrées à trois montants, affichette lilas
  enseigne sur la rue : aucune
  signes distinctifs : les deux collages gris sous les caissons noirs, le « 9 » au-dessus de la porte, pas de store"""
import numpy as np
from PIL import Image, ImageFilter

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'
CLE = 'cap9-telephonie'
NOM = 'HUAWEY'
PIERRE, CLAIR, OMBRE, NOIR, BRUN = (192, 176, 150), (208, 193, 168), (140, 126, 106), (36, 27, 9), (52, 40, 28)
FOND, PLAFOND, LAMPE, METAL, LILAS, BLANC = (46, 38, 24), (118, 100, 76), (244, 216, 166), (150, 140, 126), (188, 170, 214), (226, 224, 226)
OR, HALO = (255, 236, 168), (255, 214, 146)
W = 7.8                                                              # largeur de la photo redressée, ramenée à la boutique
# bords gauche et droit, en mètres : pilier, vitrine, pilier, porte (cadre puis baie), pilier, vitrine, pilier
VG, CADRE, BAIE, VD = (0.45, 2.57), (2.85, 4.95), (3.09, 4.71), (5.23, 7.35)
ZV, ZN, ZC, ZK = 0.62, 3.32, 2.45, 2.77                              # pied des vitrines, haut du caisson noir, haut du collage, bas du caisson


def collage(l, h, graine, colonnes):
    """Affiches collées en noir, gris et blanc : fond sombre, et les `colonnes` claires (x0, x1) de la photo, faites de feuilles qui se chevauchent ; sans figure ni texte."""
    g = np.random.default_rng(graine); p = Panneau(l, h, 30, (54, 52, 52))

    def feuille(x, z, a, b, v): p.d.polygon([p.P(x, z), p.P(x + a, z + g.uniform(-0.04, 0.04)), p.P(x + a + g.uniform(-0.03, 0.03), z + b), p.P(x, z + b)], fill=(v, v, v + 2))
    for _ in range(16): feuille(g.uniform(-0.1, l), g.uniform(-0.1, h), g.uniform(0.15, 0.4), g.uniform(0.15, 0.45), int(g.integers(36, 92)))
    for x0, x1 in colonnes:
        haut = h * g.uniform(0.86, 1.0)
        for k in range(6): feuille(x0 + g.uniform(-0.05, 0.05), haut * k / 6 + g.uniform(-0.04, 0.02), (x1 - x0) * g.uniform(0.8, 1.05), haut / 5, int(g.integers(140, 214)))
        for _ in range(int(18 * (x1 - x0) / 0.5)):                   # les images imprimées, taches grises à quelques texels
            x, z = g.uniform(x0, x1), g.uniform(0, haut); v = int(g.integers(50, 130))
            p.rect(x, z, x + g.uniform(0.03, 0.11), z + g.uniform(0.03, 0.13), (v, v, v))
    return p.fini()


def images():
    r = {'capucines009-' + n: uni(c) for n, c in (('pierre', PIERRE), ('clair', CLAIR), ('ombre', OMBRE), ('noir', NOIR), ('brun', BRUN), ('fond', FOND),
                                                   ('plafond', PLAFOND), ('lampe', LAMPE), ('metal', METAL), ('lilas', LILAS), ('blanc', BLANC))}
    # le nom, sur la pierre même : aucun panneau visible, aucun liseré sombre ; lettres or clair, leur halo chaud fondu dans la pierre (rétroéclairage)
    p = Panneau(1.24, 0.30, 115, PIERRE); h, e, esp = 0.205, 0.2, 0.12; w = large(NOM, esp, e) * h
    k = 1.1 / w                                                      # 52 % de la travée : un peu plus large que sur la photo (47 %), demandé à la relecture
    im = Panneau(w + 0.06, h + 0.06, 300, (0, 0, 0)); ecrire(im.d, *im.P(0.03, 0.03), h * im.k, NOM, (255, 255, 255), e, esp, 'baton')
    m = im.im.convert('L').resize((round((w + 0.06) * k * p.k), round((h + 0.06) * p.k)), Image.LANCZOS)
    coin = ((p.im.width - m.width) // 2, (p.im.height - m.height) // 2)
    halo = Image.new('L', p.im.size, 0); halo.paste(m, coin)
    halo = halo.filter(ImageFilter.GaussianBlur(2.6)).point(lambda v: min(255, int(v * 1.5)))
    p.im.paste(HALO, (0, 0), halo)
    p.im.paste(OR, coin, m)
    r['capucines009-nom'] = p.fini()
    n = Panneau(0.16, 0.2, 100, PIERRE); ecrire(n.d, *n.P(0.04, 0.03), 0.14 * n.k, '9', (58, 50, 42), 0.16, 0.0, 'baton'); r['capucines009-numero'] = n.fini()
    r['capucines009-collage-g'] = collage(VG[1] - VG[0], ZC - ZV, 9, ((0.1, 0.72), (1.1, 1.62)))
    r['capucines009-collage-d'] = collage(VD[1] - VD[0], ZC - ZV, 905, ((0.02, 0.46), (0.86, 1.42), (1.62, 2.02)))
    return r


def huawey(F, s0, s1, H):
    """Front de pierre symétrique : deux vitrines tapissées sous leur caisson noir, le nom au-dessus de chacune, la porte en retrait dans son cadre."""
    K = (s1 - s0) / W; X = lambda x: s0 + x * K

    def a(x0, x1, z0, z1, d, nom): aplat(F, X(x0), X(x1), z0, z1, d, 'capucines009-' + nom)

    def pierre(x0, x1, z0, z1, d=0.06, nom='pierre'): a(x0, x1, z0, z1, d, nom)

    # piliers, allèges, linteaux : la pierre autour des trois baies
    for x0, x1 in ((0.0, VG[0]), (VG[1], CADRE[0]), (CADRE[1], VD[0]), (VD[1], W)):
        pierre(x0, x1, 0.0, H)
    for i, V in enumerate((VG, VD)):
        pierre(*V, 0.0, ZV); pierre(*V, ZN, H)
        pierre(V[0], V[1], ZV - 0.04, ZV, 0.085, 'clair')
        a(*V, ZK, ZN, -0.06, 'noir'); a(*V, ZC, ZK, -0.07, 'brun')
        F.mur(X(V[0]), X(V[1]), ZV, ZC, -0.07, 'capucines009-collage-' + 'gd'[i])
        F.verre(X(V[0]), X(V[1]), ZV, ZC, -0.02, False)
        if i: a(V[0] + 0.5, V[0] + 0.78, ZV, ZK, -0.06, 'noir')     # le vide entre les deux panneaux de droite
        m = (V[0] + V[1]) / 2
        F.mur(X(m - 0.62), X(m + 0.62), 3.55, 3.85, 0.07, 'capucines009-nom')
        for x, g in ((V[0], 1), (V[1], -1)): F.joue(X(x), -0.07, 0.06, ZV, ZN, OMBRE, g, 0.9)
    # les moulures : la corniche claire au-dessus du front, les bases des piliers
    pierre(0.0, W, 4.0, 4.09, 0.14, 'clair'); pierre(0.0, W, 3.97, 4.0, 0.12, 'ombre')
    for x0, x1 in ((0.0, VG[0]), (VG[1], CADRE[0]), (CADRE[1], VD[0]), (VD[1], W)):
        pierre(x0, x1, ZV - 0.02, ZV + 0.01, 0.075, 'ombre')
    # la porte : cadre en saillie, baie en retrait de 40 cm
    pierre(CADRE[0], BAIE[0], 0.0, 3.62, 0.13, 'clair'); pierre(BAIE[1], CADRE[1], 0.0, 3.62, 0.13, 'clair'); pierre(CADRE[0], CADRE[1], 3.44, 3.62, 0.13, 'clair')
    pierre(CADRE[0], CADRE[1], 3.62, H, 0.06)
    for x, g in ((CADRE[0], -1), (CADRE[1], 1)): F.joue(X(x), 0.06, 0.13, 0.0, 3.62, OMBRE, g, 0.9)
    F.mur(X(3.82), X(3.98), 3.66, 3.86, 0.09, 'capucines009-numero')
    for x, g in ((BAIE[0], 1), (BAIE[1], -1)): F.joue(X(x), -0.4, 0.13, 0.0, 3.44, OMBRE, g, 0.75)
    a(*BAIE, 2.64, 3.44, -0.38, 'plafond'); a(*BAIE, 0.0, 2.64, -0.4, 'fond')
    for x, l in ((3.55, 0.2), (4.2, 0.26)):                          # deux petites lueurs, inégales
        a(x, x + l, 3.02, 3.08, -0.37, 'lampe')
    for x, l, z, h in ((3.62, 0.16, 1.62, 0.22), (4.24, 0.3, 1.1, 0.12), (4.42, 0.12, 1.95, 0.3), (4.12, 0.1, 0.55, 0.16)):  # reflets chauds de l'intérieur, irréguliers
        a(x, x + l, z, z + h, -0.39, 'brun')
    a(*BAIE, 2.6, 2.67, -0.36, 'metal'); a(3.75, 4.05, 2.66, 2.72, -0.35, 'noir')
    for x in (3.12, 3.55, 4.05, 4.66): a(x, x + 0.045, 0.14, 2.62, -0.35, 'metal')
    a(3.2, 3.42, 1.3, 2.45, -0.36, 'lilas'); a(3.27, 3.32, 1.5, 2.2, -0.355, 'blanc')
    for x, z1 in ((3.17, 0.95), (3.3, 0.8), (3.43, 0.86)): a(x, x + 0.09, 0.22, z1, -0.355, 'blanc')
    a(*BAIE, 0.0, 0.14, -0.3, 'ombre')


FACADES = {CLE: huawey}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {CLE: ((0.0, 0.62, 0.02, PIERRE), (0.62, 2.45, -0.04, (100, 98, 98)), (2.45, 3.32, -0.04, (24, 22, 22)), (3.32, None, 0.02, PIERRE))}
