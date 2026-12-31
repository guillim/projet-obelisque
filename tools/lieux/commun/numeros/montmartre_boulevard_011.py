"""11, boulevard Montmartre (lieu `montmartre`, T919). `qui_est_la.py` : Bobo Paris Bubble Tea (café), OpenStreetMap du 2026-08-30, rien de plus récent contre lui ;
indépendant, son vrai nom (à confirmer : chaîne ou non). Le « Victoria Station » de la même adresse est le wagon, dessiné au 9 (`mon9-wagon`).
Bon numéro : photos Panoramax du 29 oct. 2026, la boutique est entre la porte de l'immeuble et l'arche « Passage des Panoramas » (le 11), BO&MIA de l'autre côté.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir (hauteur de référence 4,18 m, ramenée à H), mesurés sur une photo redressée.

  police : nom au milieu en capitales bâton rondes et blanches (le monogramme empilé de la boutique n'est pas repris : « BOBO » sur une ligne, à nous, 0,21 m) ;
           « BUBBLE TEA » à gauche et « BAR » à droite en bâton gras jaune d'or, 0,165 m (0,13 sur la photo, grossi pour se lire), « BUBBLE TEA » sur 24 % du front (21)
  couleurs : front noir-gris neutre, bandeau noir, deux barres claires du store rentré, corniche grise, deux impostes crème allumées, écran bleu pâle
  forme en gros : bandeau du store rentré qui avance ; impostes ; vitrine étroite, porte vitrée en retrait au milieu, vitrine étroite ; deux piliers noirs
  enseigne sur la rue : aucune potence
  signes distinctifs : néon tasse rouge et blanc à gauche, néon blanc et écran de boissons à droite, barre de laiton sur la porte ; terrasse de chaises non dessinée"""
from PIL import ImageChops, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni

LIEU = 'montmartre'
# teintes chaudes exprès : en jeu l'ombre bleuit (mesuré : (43, 42, 40) sort (16, 18, 30)) ; un front noir doit rester neutre
FRONT, BANDE, RAIL, CORNICHE, OMBRE = (50, 48, 34), (34, 34, 24), (176, 170, 146), (86, 84, 66), (36, 35, 25)
OR, BLANC = (255, 222, 76), (255, 255, 252)
REF = 4.18


def nom(l, h, texte, c, cap, largeur, e):
    """Les lettres, centrées sur la teinte exacte du bandeau : aucun panneau ne se voit."""
    t = Panneau(l, h, 80, BANDE); x = (l - largeur) / 2; t.baton(x, x + largeur, (h - cap) / 2, cap, texte, c, e=e, esp=0.34)
    return t.fini()


def halo(t, dessin, coeur, teinte, flou=0.03):
    """Un néon : halo flou puis trait net."""
    L = t.im.copy(); d, t.d = t.d, ImageDraw.Draw(L); dessin(teinte, 0.07); t.d = d
    L = L.filter(ImageFilter.GaussianBlur(flou * t.k)); t.im = ImageChops.lighter(t.im, L); t.d = ImageDraw.Draw(t.im); dessin(coeur, 0.035)


def trait(t, P, c, e): t.d.line([t.P(*p) for p in P], fill=c, width=round(e * t.k), joint='curve')


def vitrine_gauche():
    """0,78 × 2,10 m : glace aux reflets gris, tasse au néon rouge et blanc, affiche sombre à cercle en bas."""
    t = Panneau(0.78, 2.1, 26, (50, 47, 34))
    t.d.polygon([t.P(0.04, 2.06), t.P(0.5, 2.06), t.P(0.12, 1.2), t.P(0.04, 1.2)], fill=(72, 74, 68))
    t.rect(0.08, 1.98, 0.62, 2.03, (118, 112, 92)); t.rect(0.05, 1.1, 0.73, 1.14, FRONT); t.rect(0.07, 0.06, 0.71, 1.1, (44, 52, 46))
    t.d.ellipse([*t.P(0.2, 0.66), *t.P(0.44, 0.42)], outline=(110, 92, 70), width=round(0.04 * t.k)); t.rect(0.16, 0.86, 0.62, 0.9, (86, 100, 100))
    def tasse(c, e): trait(t, [(0.2, 1.74), (0.23, 1.6), (0.32, 1.54), (0.47, 1.54), (0.55, 1.6), (0.58, 1.74), (0.2, 1.74)], c, e); trait(t, [(0.58, 1.71), (0.67, 1.68), (0.64, 1.6), (0.55, 1.6)], c, e)
    halo(t, tasse, BLANC, (120, 130, 140))
    halo(t, lambda c, e: (trait(t, [(0.12, 1.45), (0.4, 1.41), (0.68, 1.45)], c, e * 2), trait(t, [(0.32, 1.82), (0.38, 1.88), (0.32, 1.95)], c, e), trait(t, [(0.46, 1.82), (0.52, 1.88), (0.46, 1.95)], c, e)), (255, 66, 62), (150, 20, 20))
    return t.fini()


def vitrine_droite():
    """0,68 × 2,10 m : néon blanc illisible (trois traits), petites lampes orange, écran pâle de boissons."""
    t = Panneau(0.68, 2.1, 28, (38, 36, 26))
    t.d.polygon([t.P(0.03, 2.07), t.P(0.4, 2.07), t.P(0.03, 1.72)], fill=(66, 68, 68))
    halo(t, lambda c, e: [trait(t, [(a, z), (b, z + 0.01)], c, e * 1.7) for a, b, z in ((0.07, 0.6, 1.78), (0.19, 0.5, 1.62), (0.1, 0.55, 1.47))], BLANC, (110, 100, 90))
    for x, z in ((0.5, 1.33), (0.6, 1.28)): t.d.ellipse([*t.P(x - 0.035, z + 0.03), *t.P(x + 0.035, z - 0.03)], fill=(255, 140, 56))
    t.rect(0.03, 0.18, 0.65, 1.22, (184, 214, 240))
    for j, z in enumerate((0.88, 0.57, 0.27)):
        for i, x in enumerate((0.1, 0.29, 0.48)):
            c = ((150, 100, 74), (206, 110, 130), (112, 130, 84))[(i + j * 2) % 3]; t.d.polygon([t.P(x, z + 0.17), t.P(x + 0.11, z + 0.17), t.P(x + 0.085, z), t.P(x + 0.025, z)], fill=c)
    return t.fini()


def porte():
    """2,02 × 2,10 m, en retrait : deux vantaux vitrés sombres à reflets, barre de laiton, lampes rouges au fond."""
    t = Panneau(2.02, 2.1, 18, (30, 28, 20))
    for x0, x1 in ((0.04, 0.46), (0.54, 1.27), (1.33, 1.98)):
        t.rect(x0, 0.05, x1, 1.98, (70, 66, 50)); t.rect(x0 + 0.05, 0.12, x1 - 0.05, 1.93, (42, 36, 24))
    t.d.polygon([t.P(0.58, 1.9), t.P(0.95, 1.9), t.P(0.62, 1.0), t.P(0.58, 1.0)], fill=(98, 98, 84)); t.d.polygon([t.P(1.5, 1.9), t.P(1.9, 1.9), t.P(1.66, 1.45), t.P(1.4, 1.45)], fill=(112, 108, 90))
    t.d.polygon([t.P(1.42, 0.55), t.P(1.62, 0.55), t.P(1.5, 0.12), t.P(1.38, 0.12)], fill=(78, 62, 46))
    for x, z, r, c in ((0.86, 1.4, 0.055, (255, 112, 44)), (1.17, 1.31, 0.045, (232, 84, 40)), (0.18, 1.06, 0.04, (255, 160, 80)), (0.1, 0.8, 0.03, (214, 214, 206)), (1.62, 1.72, 0.03, (255, 206, 140))):
        t.d.ellipse([*t.P(x - r, z + r * 0.7), *t.P(x + r, z - r * 0.7)], fill=c)
    trait(t, [(1.3, 1.92), (1.35, 0.1)], (196, 172, 118), 0.05)
    return t.fini()


def impostes():
    """3,76 × 0,36 m : deux caissons crème allumés, au milieu une glace à reflets."""
    t = Panneau(3.76, 0.36, 24, FRONT)
    for a, b in ((0.0, 0.76), (3.05, 3.74)):
        t.rect(a, 0.02, b, 0.33, (226, 176, 112)); t.rect(a + 0.1, 0.09, b - 0.14, 0.27, (252, 210, 146))
    t.rect(0.88, 0.04, 2.93, 0.24, (92, 94, 74))
    for a, b, c in ((0.94, 1.3, (136, 134, 112)), (1.42, 1.66, (108, 112, 96)), (2.3, 2.42, (170, 166, 140)), (2.52, 2.84, (112, 108, 92))): t.d.polygon([t.P(a, 0.07), t.P(b, 0.07), t.P(b + 0.1, 0.2), t.P(a + 0.06, 0.2)], fill=c)
    t.rect(1.7, 0.0, 2.1, 0.36, BANDE)
    return t.fini()


def images():
    return {'mon011-front': uni(FRONT), 'mon011-bande': uni(BANDE), 'mon011-rail': uni(RAIL), 'mon011-corniche': uni(CORNICHE), 'mon011-ombre': uni(OMBRE),
            'mon011-nom': nom(0.9, 0.3, 'BOBO', BLANC, 0.21, 0.82, 0.16), 'mon011-the': nom(1.3, 0.23, 'BUBBLE TEA', OR, 0.165, 1.22, 0.18), 'mon011-bar': nom(0.54, 0.23, 'BAR', OR, 0.165, 0.44, 0.18),
            'mon011-gauche': vitrine_gauche(), 'mon011-droite': vitrine_droite(), 'mon011-porte': porte(), 'mon011-impostes': impostes()}


def the(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 5.0; Z = lambda z: z * k
    pa, pb = X(1.53), X(3.55)
    # piliers, trumeaux, linteau
    for a, b in ((0.0, 0.62), (1.40, 1.53), (3.55, 3.70), (4.38, 5.0)): aplat(F, X(a), X(b), 0.0, Z(2.63), 0.1, 'mon011-front')
    aplat(F, X(0.62), X(1.40), Z(2.1), Z(2.26), 0.1, 'mon011-front'); aplat(F, pa, pb, Z(2.1), Z(2.26), 0.1, 'mon011-front'); aplat(F, X(3.70), X(4.38), Z(2.1), Z(2.26), 0.1, 'mon011-front')
    F.mur(X(0.62), X(4.38), Z(2.26), Z(2.63), 0.09, 'mon011-impostes')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.1, 0.0, H - 0.02, FRONT, g)
    # les deux vitrines étroites
    for a, b, n in ((0.62, 1.40, 'mon011-gauche'), (3.70, 4.38, 'mon011-droite')):
        F.mur(X(a), X(b), 0.0, Z(2.1), 0.03, n)
        F.joue(X(a), 0.03, 0.1, 0.0, Z(2.1), FRONT, 1); F.joue(X(b), 0.03, 0.1, 0.0, Z(2.1), FRONT, -1)
    # porte en retrait
    F.mur(pa, pb, 0.0, Z(2.1), -0.31, 'mon011-porte')
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.31, 0.1, 0.0, Z(2.1), FRONT, g)
    F.plat(pa, pb, -0.31, 0.1, Z(2.1), OMBRE, False)
    # le store rentré : bandeau qui avance, ses deux barres claires, ses joues
    a, b = X(0.07), X(4.9)
    F.mur(a, b, Z(2.63), Z(3.07), 0.22, 'mon011-bande'); F.plat(a, b, 0.0, 0.22, Z(2.63), BANDE, False)
    aplat(F, a, b, Z(3.07), Z(3.11), 0.235, 'mon011-rail'); aplat(F, a, b, Z(3.11), Z(3.30), 0.2, 'mon011-ombre'); aplat(F, a, b, Z(3.30), Z(3.35), 0.22, 'mon011-rail')
    F.plat(a, b, 0.0, 0.22, Z(3.35), OMBRE)
    for s, g in ((a, -1), (b, 1)): F.joue(s, 0.05, 0.22, Z(2.63), Z(3.35), BANDE, g)
    # les noms
    for n, m, l, h in (('mon011-the', 0.92, 1.3, 0.23), ('mon011-nom', 2.45, 0.9, 0.3), ('mon011-bar', 3.82, 0.54, 0.23)):
        F.mur(X(m - l / 2), X(m + l / 2), Z(2.81 - h / 2), Z(2.81 + h / 2), 0.26, n)
    # corniche grise et son ombre
    aplat(F, s0, s1, Z(2.63), Z(3.98), 0.06, 'mon011-corniche'); aplat(F, s0, s1, Z(3.98), Z(4.04), 0.065, 'mon011-ombre'); aplat(F, s0, s1, Z(4.04), H - 0.02, 0.08, 'mon011-corniche')


FACADES = {'mon11-the': the}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon11-the': ((0.0, 2.6, -0.05, (36, 34, 32)), (2.6, 3.35, 0.2, BANDE), (3.35, None, 0.05, CORNICHE))}
