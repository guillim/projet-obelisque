"""26, boulevard des Italiens (lieu `capucines`, T879). `qui_est_la.py` (29 déc. 2026) : « Hanoï Cà Phê Opéra » (bar) et « Ma! Le Bouillon Chic Italien »
(restaurant, au 26 et au 28), OpenStreetMap du 2026-08-15, rien contre eux. Le premier est une enseigne à plusieurs adresses : nom proche (`commerces.md`, « Hanoï Cà Pho »).
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (22 à 25 m). Le premier est à l'angle ouest de la rue des Italiens, le second à l'angle est, devant le 28.
Mètres depuis le bord gauche vu de la rue (l'ouest) et depuis le trottoir.

Café vietnamien (`ita26-restaurant`)
  police : capitales bâton grasses, lumineuses, crème presque blanche à halo orangé, sur un fond rouge sombre pendu sous le store, au-dessus de l'entrée
  couleurs : store gris taupe à liseré rouge, front rouge sombre, retombant rouge-orangé vif, pan beige chaud, panneaux clairs, globes orange
  forme en gros : long store incliné ; à gauche des panneaux clairs, l'entrée sombre sous le nom, un pan beige à cadres, une glace sombre
  enseigne sur la rue : aucune
  signes distinctifs : le nom lumineux, les globes orange sous le store ; les lettres grises de la pierre, illisibles sur les photos, ne sont pas dessinées (T940)
  nom d'origine : « Cà Phê » (OSM) ; la dernière lettre ne se lit pas sur les photos, à confirmer. « PHO » est le nom proche du jeu

Restaurant italien, l'angle (`ita26-cafe`), suite du 28
  police : aucune (le grand nom est au 28, il n'est pas répété)
  couleurs : toile crème, bord et joues rouge orangé, pierre claire, bois blond, fond sombre
  forme en gros : au coin de la rue, un coffre en saillie à corniche verte sur une porte à petits bois (nom au 28), puis le même store long et profond jusqu'au 28
  enseigne sur la rue : aucune
  signes distinctifs : le bord rouge du store
Vitrines : fonds sombres sans salle. La façade sur la rue des Italiens n'est pas à ce dessin."""
from PIL import ImageFilter
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

NOM = 'HANOÏ CÀ PHO'
GRIS, ROUGE, FRONT, OCRE, PIERRE, BRUN = (150, 144, 136), (182, 46, 30), (112, 32, 26), (176, 146, 104), (200, 188, 166), (58, 32, 22)
CREME, ORANGE, BOIS, SOMBRE, LUEUR, LETTRE = (238, 224, 190), (204, 70, 40), (192, 160, 112), (34, 26, 22), (232, 156, 66), (255, 247, 226)
VIF, CLAIR, BEIGE, GLOBE, COEUR = (232, 74, 28), (252, 230, 204), (190, 154, 108), (255, 140, 30), (255, 214, 130)
VERT = (44, 62, 50)

# les deux lignes sont élargies jusqu'aux murs : l'angle de chaque côté de la rue des Italiens (LISTE leur donnait 3,6 et 9,2 m)
LIGNES = {'ita26-restaurant': ('N', 237.45, 4.3, 'ita26-restaurant', '', 'tables', 'T', 'rouge', dict(c=(112, 32, 26), pieces=('table1',), fond='f-feuilles')),
          'ita26-cafe': ('N', 264.5, 10.0, 'ita26-cafe', '', 'cafe', 'T', 'rouge', dict(st=ORANGE, porte=0.15))}


def images():
    r = {'italiens026-' + n: uni(c) for n, c in (('gris', GRIS), ('rouge', ROUGE), ('front', FRONT), ('ocre', OCRE), ('pierre', PIERRE), ('brun', BRUN), ('creme', CREME),
                                                  ('orange', ORANGE), ('bois', BOIS), ('sombre', SOMBRE), ('lueur', LUEUR), ('violet', (150, 78, 172)),
                                                  ('vif', VIF), ('clair', CLAIR), ('beige', BEIGE), ('globe', GLOBE), ('coeur', COEUR))}
    # le caisson lumineux : capitales bâton grasses presque blanches sur 2,3 m, fond rouge sombre éclairé et halo orangé autour des lettres
    l, z = 2.3, 0.42; p = Panneau(l, z, 100, (128, 52, 24)); h = 0.27; e, esp = 0.22, 0.26; w = large(NOM, esp, e) * h
    im = Panneau(w + 0.2, 0.44, 100, (0, 0, 0)); ecrire(im.d, *im.P(0.1, 0.08), h * im.k, NOM, (255, 255, 255), e, esp, 'baton')
    g = im.im.convert('L'); g = g.resize((round(min(w + 0.2, l - 0.04) * p.k), round(g.height * p.k / im.k)))
    xy = ((p.im.width - g.width) // 2, round(p.im.height / 2 - g.height / 2 - 0.02 * p.k))
    halo = g.filter(ImageFilter.GaussianBlur(0.035 * p.k)).point(lambda v: min(255, v * 2))
    p.im.paste((244, 150, 60), xy, halo); p.im.paste(LETTRE, xy, g)
    r['italiens026-nom'] = p.fini()
    return r


ZM, ZB, D1 = 3.42, 2.66, 1.35   # store : au mur, au bord, saillie (les mêmes qu'au 28 pour la suite)


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens026-' + nom)


def store(F, s0, s1, toile, bord, zl):
    """Toile inclinée, lambrequin, liseré au mur et joues."""
    u0, u1, v0, v1 = F.R.uv('italiens026-' + toile, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(s0, D1, ZB), F.q(s1, D1, ZB), F.q(s1, 0.1, ZM), F.q(s0, 0.1, ZM)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    a(F, s0, s1, ZM - 0.03, ZM + 0.09, 0.11, bord)
    a(F, s0, s1, zl, ZB, D1, toile if toile == 'creme' else bord)
    a(F, s0, s1, ZB - 0.04, ZB + 0.012, D1 + 0.008, bord)
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, 0.1, ZM + 0.02), F.q(s, D1, ZB), F.q(s, D1, zl), F.q(s, 0.1, zl + 0.3)], (F.t[0] * g, F.t[1] * g, 0), ROUGE if bord == 'rouge' else ORANGE, 1.2)


def globe(F, s, z, d=0.16):
    """Globe allumé : trois aplats en rond, le cœur plus clair devant."""
    for l, h, e in ((0.14, 0.3, 0.0), (0.23, 0.23, 0.002), (0.3, 0.14, 0.004)):
        a(F, s - l / 2, s + l / 2, z - h / 2, z + h / 2, d + e, 'globe')
    a(F, s - 0.06, s + 0.06, z - 0.06, z + 0.06, d + 0.008, 'coeur')


def cafe(F, s0, s1, H):
    """Panneaux clairs à gauche, entrée sombre sous le nom lumineux, pan beige à cadres, glace sombre ; globes orange, store gris à retombant vif."""
    L = s1 - s0; X = lambda f: s0 + f * L
    a(F, s0, s1, 0.0, ZM, -0.12, 'sombre')
    a(F, s0, s1, ZM, H, 0.03, 'pierre')
    a(F, X(0.47), X(0.53), 1.55, 1.75, -0.11, 'violet')
    F.verre(X(0.86), s1 - 0.1, 0.5, 2.5, 0.0, False)
    # front rouge sombre : montants, soubassement, traverse
    for s0_, s1_ in ((s0, s0 + 0.1), (X(0.25), X(0.29)), (X(0.6), X(0.64)), (s1 - 0.14, s1)):
        a(F, s0_, s1_, 0.0, 2.5, 0.08, 'front')
    a(F, X(0.86), s1, 0.0, 0.5, 0.06, 'front')
    a(F, s0, s1, 2.45, 2.7, 0.06, 'front')
    # à gauche, les panneaux clairs éclairés (deux vantaux, deux caissons bas) et le trumeau sous le premier globe
    for f, g in ((0.03, 0.095), (0.11, 0.175)):
        a(F, X(f), X(g), 1.0, 2.3, 0.085, 'clair')
    for f, g in ((0.03, 0.11), (0.15, 0.24)):
        a(F, X(f), X(g), 0.12, 0.72, 0.085, 'clair')
    a(F, X(0.18), X(0.25), 0.8, 2.45, 0.07, 'brun')
    # à droite de la porte, le pan de mur beige chaud et ses cadres
    a(F, X(0.64), X(0.86), 0.0, 2.45, 0.07, 'beige')
    for f, g, z0, z1 in ((0.69, 0.76, 0.85, 1.45), (0.79, 0.835, 1.25, 1.65)):
        a(F, X(f), X(g), z0, z1, 0.085, 'brun')
        a(F, X(f) + 0.05, X(g) - 0.05, z0 + 0.06, z1 - 0.06, 0.09, 'clair')
    store(F, s0 + 0.03, s1 - 0.03, 'gris', 'rouge', 2.45)
    # retombant rouge-orangé vif, au bord irrégulier
    for i, (z, l) in enumerate(((2.42, 0.13), (2.47, 0.19), (2.4, 0.11), (2.45, 0.2), (2.41, 0.14), (2.48, 0.11), (2.43, 0.12))):
        u = s0 + 0.03 + (L - 0.06) * i / 7
        a(F, u, u + (L - 0.06) / 7, z, ZB - 0.04 - 0.05 * (i % 2), D1 + 0.012, 'vif')
    # les globes sous le store : un à gauche, deux à droite
    for f, z in ((0.185, 2.04), (0.82, 1.96), (0.928, 1.9)):
        globe(F, X(f), z, 0.45)
    # le nom lumineux, pendu en avant de l'entrée, sous le bord du store, un peu à droite
    c = X(0.5)
    F.mur(c - 1.15, c + 1.15, 2.02, 2.44, 0.75, 'italiens026-nom')


def angle(F, s0, s1, H):
    """Suite du restaurant du 28 : au coin de la rue, le coffre en saillie sur sa porte à petits bois ; puis le même long store, jusqu'à la porte du 28 (1 m au-delà de sa ligne)."""
    b = s1 + 1.0; k = s0 + 3.0
    a(F, s0, b, 0.0, 2.6, -0.12, 'sombre')
    a(F, s0, b, ZM, H, 0.03, 'pierre')
    for u, z, l in ((0.31, 1.6, 0.2), (0.5, 1.84, 0.3), (0.73, 1.66, 0.38), (0.9, 1.8, 0.22)):
        s = s0 + (b - s0) * u; a(F, s, s + l, z, z + 0.17, -0.11, 'lueur')
    F.verre(s0 + 0.1, b - 0.1, 0.45, 2.6, 0.0, False)
    for s in (s0 + 0.08, s0 + 0.95, s0 + 1.5, s0 + 2.05, k - 0.08): a(F, s - 0.05, s + 0.05, 0.0, 2.6, 0.07, 'bois')
    for z in (1.35, 2.2): a(F, s0, k, z, z + 0.07, 0.065, 'bois')
    a(F, s0, b, 0.0, 0.42, 0.05, 'bois')
    for z in (0.95, 1.55): a(F, k, b, z, z + 0.07, 0.04, 'bois')
    for i in range(1, 4):
        s = k + (b - k) * i / 3; a(F, s - 0.2 if i == 3 else s - 0.1, s if i == 3 else s + 0.1, 0.0, 2.6, 0.08, 'creme')
    # le coffre : crème, lettres rouges du 28, corniche vert sombre
    F.bloc(s0, k, 0.0, 0.5, 2.64, 3.5, CREME, 'gd'); F.plat(s0, k, 0.0, 0.5, 2.64, CREME, False); F.mur(s0 + 0.05, k - 0.05, 2.64, 3.5, 0.51, 'italiens028-angle')
    aplat(F, s0 - 0.02, k + 0.02, 3.5, 3.66, 0.62, 'italiens028-vert'); F.plat(s0 - 0.02, k + 0.02, 0.0, 0.62, 3.66, VERT); F.plat(s0 - 0.02, k + 0.02, 0.0, 0.62, 3.5, VERT, False)
    store(F, k + 0.05, b, 'creme', 'orange', 2.18)


FACADES = {'ita26-restaurant': cafe, 'ita26-cafe': angle}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita26-restaurant': ((0.0, 2.45, -0.05, FRONT), (2.45, ZM, 0.05, GRIS), (ZM, None, 0.02, (170, 160, 140))),
        'ita26-cafe': ((0.0, 2.18, -0.05, SOMBRE), (2.18, ZM, 0.05, (222, 200, 164)), (ZM, None, 0.02, (170, 160, 140)))}
