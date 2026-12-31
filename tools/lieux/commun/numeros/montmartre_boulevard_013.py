"""13, boulevard Montmartre (lieu `montmartre`, T918). `qui_est_la.py` : Bo & Mie (café, boulangerie) à dessiner, OpenStreetMap du 2026-05-29, rien de plus récent
contre lui. La clef `mon13-or` (place de `LISTE` : y 304,8) est, sur les photos, l'autre coin de la rue Vivienne : le comptoir de rachat d'or, qu'OpenStreetMap donne
au 15 (2026-08-30, numéro déduit) ; clef et place gardées. Noms : la table de `commerces.md` (« BO&MIA », « Rachat d'or »). Photos Panoramax du 29 oct. 2026,
regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le trottoir, hauteur de référence 4,2 m (ramenée à H), estimés sur ces photos obliques.

Le rachat d'or (`mon13-or`)
  police : « RACHAT D'OR » (nom du métier) en capitales bâton grasses jaunes, en relief, seules sur le bandeau (photo : une longue raison sociale jaune et un emblème,
           non repris) ; capitale de 0,36 m, mot sur 3,5 m des 5,2
  couleurs : front vert-noir d’une seule teinte du sol à l'entablement de la boutique, lettres et liseré de pied jaune vif, entrée en retrait au milieu avec son rideau à lames, fronton blanc à droite
  forme en gros : bandeau saillant ; dessous, un front presque plein : panneau aveugle à gauche, entrée en retrait au milieu (rideau à lames), fronton blanc à droite
  enseigne sur la rue : potence à droite, « CHANGE OR » jaune et « CASH » blanc sur noir
  signes distinctifs : le liseré jaune au pied, le jaune sur anthracite

Bo & Mie (`mon13-boulangerie`)
  police : « BO&MIA » en capitales bâton très étroites et grasses, blanches, « & » plus petit, haut et souligné, entre deux tirets blancs ; un peu à gauche du milieu
  couleurs : bandeau beige-brun, menuiseries grises, pilier de pierre crème à droite, vitres sombres à lueurs orangées
  forme en gros : deux niveaux de grandes vitres, le bandeau entre eux ; porte en retrait à gauche du milieu sous un caisson gris foncé, montant brun rouge à sa droite
  enseigne sur la rue : petite potence carrée blanche au nom, en noir, au bout droit du bandeau
  signes distinctifs : les tirets de part et d'autre du nom, les filets orange en haut ; la petite ligne à gauche du bandeau, illisible, n'est pas écrite"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni, drapeau

LIEU = 'montmartre'
REF = 4.2
JAUNE, PIERRE = (255, 226, 20), (178, 160, 132)
BEIGE, GRIS, CREME, BLANC, BRUN, SOMBRE = (204, 164, 130), (108, 108, 104), (216, 206, 186), (250, 250, 246), (112, 48, 36), (44, 42, 42)


def _o(a, b, z0=0.09, z1=0.91, r=0.12): return [(a, z0 + r), (a, z1 - r), (a + r * 0.6, z1), (b - r * 0.6, z1), (b, z1 - r), (b, z0 + r), (b - r * 0.6, z0), (a + r * 0.6, z0), (a, z0 + r), (a, z0 + r + 0.02)]


# capitales bâton très étroites, à nous : hauteur 1, (avance, chemins) ; « & » petit, haut et souligné
# le vert-noir du rachat d'or : valeur d'entrée réglée sur le rendu ombré de la façade, la même pour le rez et le bandeau
VERT, CADRE, JOUE, FOND = (78, 86, 68), (112, 126, 114), (62, 68, 60), (50, 56, 49)
ETROITES = {
    'B': (0.52, [[(0.11, 0.0), (0.11, 1.0)], [(0.11, 0.91), (0.32, 0.91), (0.39, 0.82), (0.39, 0.62), (0.3, 0.52), (0.11, 0.52)], [(0.3, 0.52), (0.42, 0.42), (0.42, 0.18), (0.33, 0.09), (0.11, 0.09)]]),
    'O': (0.55, [_o(0.11, 0.43)]),
    '&': (0.46, [[(0.37, 0.4), (0.13, 0.78), (0.15, 0.91), (0.23, 0.95), (0.31, 0.89), (0.29, 0.79), (0.1, 0.6), (0.1, 0.45), (0.18, 0.38), (0.28, 0.41), (0.37, 0.58)], [(0.06, 0.14), (0.41, 0.14)]]),
    'M': (0.68, [[(0.11, 0.0), (0.11, 1.0)], [(0.11, 0.97), (0.33, 0.38), (0.55, 0.97)], [(0.55, 0.0), (0.55, 1.0)]]),
    'I': (0.3, [[(0.14, 0.0), (0.14, 1.0)]]),
    'A': (0.56, [[(0.1, 0.0), (0.1, 0.72), (0.18, 0.91), (0.36, 0.91), (0.44, 0.72), (0.44, 0.0)], [(0.1, 0.34), (0.44, 0.34)]])}


def etroites(t, x, z, h, texte, l, c, e=0.16):
    """`texte` de `x` à `x + l`, pied en `z`, capitale de `h`."""
    k = l / (sum(ETROITES[q][0] for q in texte) * h)
    for q in texte:
        a, chemins = ETROITES[q]
        for Q in chemins: t.d.line([t.P(x + u * h * k, z + v * h) for u, v in Q], fill=c, width=round((e * 0.6 if q == '&' else e) * h * t.k), joint='curve')
        x += a * h * k


def halos(t, liste, flou):
    """Ajoute des lueurs rondes (x, z, rayon, teinte) au fond de la plaque."""
    L = Image.new('RGB', t.im.size, 0); d = ImageDraw.Draw(L)
    for x, z, r, c in liste: d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    L = L.filter(ImageFilter.GaussianBlur(flou * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)


def point(t, x, z, rx, rz, c): t.d.ellipse([*t.P(x - rx, z + rz), *t.P(x + rx, z - rz)], fill=c)


# ------------------------------------------------------------------ le rachat d'or
NOM_OR, POT = (3.5, 0.48), (0.66, 0.52)


def nom_or():
    t = Panneau(*NOM_OR, 46, VERT); t.baton(0.03, NOM_OR[0] - 0.03, 0.06, 0.37, "RACHAT D'OR", JAUNE, e=0.18, esp=0.24)
    return t.fini()


def potence():
    t = Panneau(*POT, 52, (24, 24, 24))
    t.baton(0.05, 0.61, 0.36, 0.13, 'CHANGE', JAUNE, e=0.18, esp=0.22); t.baton(0.22, 0.44, 0.2, 0.13, 'OR', JAUNE, e=0.18, esp=0.22); t.baton(0.09, 0.57, 0.03, 0.14, 'CASH', BLANC, e=0.18, esp=0.25)
    return t.fini()


def rideau():
    """Le rideau gris à lames horizontales claires, derrière la porte : des lames inégales."""
    t = Panneau(0.84, 1.6, 24, (78, 84, 82))
    for i in range(11): t.rect(0.04, 0.06 + 0.138 * i, 0.8, 0.135 + 0.138 * i + 0.008 * (i % 3), ((186, 190, 188), (164, 170, 170), (200, 202, 198))[(i * 2) % 3])
    return t.fini()


def fronton():
    t = Panneau(0.9, 0.55, 30, VERT)
    t.d.line([t.P(0.04, 0.08), t.P(0.45, 0.47), t.P(0.86, 0.08)], fill=(244, 244, 238), width=round(0.11 * t.k), joint='curve')
    return t.fini()


# ------------------------------------------------------------------ Bo & Mie
NOM_BO, CARRE = (1.6, 0.62), (0.5, 0.44)


def nom_bo():
    t = Panneau(*NOM_BO, 72, BEIGE); etroites(t, 0.03, 0.04, 0.54, 'BO&MIA', NOM_BO[0] - 0.06, BLANC, 0.17)
    return t.fini()


def carre():
    t = Panneau(*CARRE, 56, (238, 236, 230)); etroites(t, 0.04, 0.12, 0.22, 'BO&MIA', CARRE[0] - 0.08, (28, 28, 28), 0.17)
    return t.fini()


GL, GH = 8.22, 2.45                                                                # la glace du rez-de-chaussée, de s 0,28 à 8,5


def salle():
    """La salle vue de la rue : sombre et chaude, suspensions orange inégales, ombres ; une seule plaque, chaque baie en prend sa part."""
    t = Panneau(GL, GH, 11, (84, 64, 46))
    halos(t, [(0.9, 1.5, 0.35, (90, 54, 20)), (4.7, 1.6, 0.5, (130, 88, 44)), (6.2, 1.2, 0.6, (118, 90, 56)), (7.4, 1.7, 0.3, (100, 66, 30))], 0.22)
    for x, z, r in ((0.55, 1.55, 0.08), (1.25, 1.75, 0.06), (1.55, 1.38, 0.05), (4.55, 1.85, 0.07), (5.15, 1.62, 0.09), (5.9, 1.9, 0.05), (6.95, 1.72, 0.08), (7.6, 1.95, 0.05)):
        t.d.line([t.P(x, 2.45), t.P(x, z)], fill=(24, 20, 18), width=round(0.03 * t.k)); point(t, x, z, r, r * 1.3, (255, 168, 76))
    for x, l, h in ((4.4, 0.5, 1.0), (5.55, 0.35, 0.8), (6.6, 0.7, 0.75), (0.7, 0.45, 0.9)):
        t.rect(x, 0.0, x + l, h, (32, 24, 22)); point(t, x + l * 0.5, h + 0.14, 0.12, 0.15, (40, 30, 26))
    t.d.polygon([t.P(2.0, 0.0), t.P(2.9, 2.45), t.P(3.2, 2.45), t.P(2.3, 0.0)], fill=(62, 54, 48))
    for x0 in (5.9, 7.5): t.d.line([t.P(x0, 0.4), t.P(x0 + 0.55, 2.3)], fill=(96, 88, 80), width=round(0.07 * t.k))
    return t.fini()


def etage():
    """La glace de l'étage : reflet gris bleuté d'arbres et de façades, filets orange courbes et inégaux."""
    t = Panneau(GL, 0.9, 14, (84, 88, 90))
    # reflet de la rue d'en face : pans de façade clairs à fenêtres sombres, à droite ; feuillage en petites touches, à gauche
    for x0, l, h, c in ((3.3, 1.5, 0.72, (132, 124, 108)), (5.15, 0.9, 0.9, (112, 108, 100)), (6.4, 1.8, 0.64, (146, 138, 120))):
        t.rect(x0, 0.0, x0 + l, h, c)
        for i in range(int((l - 0.15) / 0.28)):
            for z in (0.08, 0.38): t.rect(x0 + 0.1 + 0.28 * i, z, x0 + 0.21 + 0.28 * i, z + 0.19, (62, 66, 68))
    for i in range(46):
        x, z = (i * 0.377) % 3.1, 0.08 + (i * 0.233) % 0.66
        point(t, x, z, 0.07 + 0.05 * (i % 3), 0.05 + 0.02 * (i % 4), ((48, 54, 40), (70, 74, 48), (112, 100, 60), (40, 46, 44))[i % 4])
    t.im = t.im.filter(ImageFilter.GaussianBlur(0.035 * t.k)); t.d = ImageDraw.Draw(t.im)
    for P in (((0.5, 0.55), (1.0, 0.5), (1.6, 0.56)), ((2.5, 0.38), (3.2, 0.46), (3.9, 0.42)), ((4.3, 0.66), (4.8, 0.6), (5.1, 0.62)), ((5.6, 0.34), (6.0, 0.3), (6.6, 0.4)), ((7.3, 0.72), (7.8, 0.68))):
        t.d.line([t.P(*p) for p in P], fill=(255, 172, 62), width=round(0.055 * t.k), joint='curve')
    return t.fini()


def images():
    teintes = dict(jaune=JAUNE, pierre=PIERRE, beige=BEIGE, gris=GRIS, creme=CREME, blanc=BLANC, brun=BRUN, sombre=SOMBRE, vert=VERT, cadre=CADRE, fond=FOND)
    return {**{'mon013-' + n: uni(c) for n, c in teintes.items()}, 'mon013-or': nom_or(), 'mon013-potence': potence(), 'mon013-rideau': rideau(), 'mon013-fronton': fronton(),
            'mon013-bo': nom_bo(), 'mon013-carre': carre(), 'mon013-salle': salle(), 'mon013-etage': etage()}


def comptoir_or(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 5.2; Z = lambda z: z * k
    pa, pb, hp = 2.0, 3.45, 2.45
    # front vert-noir d'une seule teinte (deux valeurs de plaque : le rez, plus ombré, et le bandeau), l'entrée en retrait vers le milieu
    for a, b in ((0.0, pa), (pb, 5.2)): aplat(F, X(a), X(b), 0.0, Z(2.75), 0.02, 'mon013-vert')
    aplat(F, X(pa), X(pb), Z(hp), Z(2.75), 0.02, 'mon013-vert')
    aplat(F, X(pa), X(pb), 0.0, Z(hp), -0.27, 'mon013-fond')
    for m, g in ((pa, 1), (pb, -1)): F.joue(X(m), -0.27, 0.02, 0.0, Z(hp), JOUE, g)
    F.plat(X(pa), X(pb), -0.27, 0.02, Z(hp), JOUE, False)
    F.mur(X(2.18), X(3.02), Z(0.55), Z(2.15), -0.26, 'mon013-rideau'); aplat(F, X(3.2), X(3.26), Z(0.95), Z(1.45), -0.26, 'mon013-gris')
    # les cadres, plus clairs : l'entrée et les deux panneaux aveugles
    def cadre(a, b, z0, z1, e, d):
        for u, v, w, t in ((a, b, z0, z0 + e), (a, b, z1 - e, z1), (a, a + e, z0 + e, z1 - e), (b - e, b, z0 + e, z1 - e)): aplat(F, X(u), X(v), Z(w), Z(t), d, 'mon013-cadre')
    for a, b in ((0.25, 1.75), (3.65, 4.95)): cadre(a, b, 0.55, 2.55, 0.06, 0.035)
    for a, b in ((pa - 0.09, pa), (pb, pb + 0.09)): aplat(F, X(a), X(b), Z(0.32), Z(hp + 0.09), 0.045, 'mon013-cadre')
    aplat(F, X(pa), X(pb), Z(hp), Z(hp + 0.09), 0.045, 'mon013-cadre')
    # à droite, le petit fronton blanc en V renversé et son panneau blanc étroit
    F.mur(X(3.86), X(4.76), Z(1.85), Z(2.4), 0.04, 'mon013-fronton')
    aplat(F, X(4.15), X(4.47), Z(0.8), Z(1.75), 0.04, 'mon013-blanc'); aplat(F, X(4.21), X(4.41), Z(1.35), Z(1.6), 0.043, 'mon013-gris')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.14, 0.0, H - 0.02, JOUE, g)
    # la bande jaune du pied, haute, seuil compris
    for a, b, d in ((0.0, pa, 0.05), (pa, pb, -0.25), (pb, 5.2, 0.05)): aplat(F, X(a), X(b), 0.0, Z(0.32), d, 'mon013-jaune')
    # bandeau saillant et son nom, corniche sombre au-dessus
    aplat(F, s0, s1, Z(2.75), Z(3.7), 0.14, 'mon013-vert'); F.plat(s0, s1, 0.02, 0.14, Z(2.75), JOUE, False); F.plat(s0, s1, 0.06, 0.14, Z(3.7), JOUE)
    za = Z(2.98); F.mur(X(2.7 - NOM_OR[0] / 2), X(2.7 + NOM_OR[0] / 2), za, za + Z(NOM_OR[1]), 0.146, 'mon013-or')
    aplat(F, s0, s1, Z(3.7), H - 0.02, 0.06, 'mon013-vert')
    drapeau(F, X(5.08), Z(2.82), 'mon013-potence', POT[0], Z(POT[1]), (30, 30, 30), d0=0.22)


def boulangerie(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 9.2; Z = lambda z: z * k
    pa, pb, hp = 2.35, 3.85, 2.3
    u = lambda m: (m - 0.28) / GL
    # rez-de-chaussée : deux baies d'une même salle, la porte en retrait entre elles
    for a, b in ((0.28, pa), (4.1, 8.2)): F.mur(X(a), X(b), Z(0.12), Z(2.45), -0.06, 'mon013-salle', (u(a), u(b)))
    F.mur(X(pa), X(pb), 0.0, Z(hp), -0.31, 'mon013-salle', (u(pa), u(pb)))
    for m, g in ((pa, 1), (pb, -1)): F.joue(X(m), -0.31, 0.02, 0.0, Z(hp), GRIS, g)
    for a, b in ((pa, pa + 0.09), (3.06, 3.14), (pb - 0.09, pb)): aplat(F, X(a), X(b), 0.0, Z(hp), -0.29, 'mon013-gris')
    for m in (2.94, 3.2): aplat(F, X(m), X(m + 0.05), Z(0.85), Z(1.4), -0.28, 'mon013-blanc')
    for a, b in ((0.28, pa), (4.1, 8.2)): aplat(F, X(a), X(b), 0.0, Z(0.12), 0.0, 'mon013-sombre')
    aplat(F, X(3.85), X(4.1), 0.0, Z(2.45), 0.02, 'mon013-brun'); aplat(F, X(6.15), X(6.21), Z(0.12), Z(2.45), -0.04, 'mon013-gris')
    # le caisson gris foncé au-dessus de la porte
    aplat(F, X(2.15), X(4.0), Z(2.04), Z(2.45), 0.3, 'mon013-sombre'); F.plat(X(2.15), X(4.0), -0.31, 0.3, Z(2.04), SOMBRE, False); F.plat(X(2.15), X(4.0), 0.0, 0.3, Z(2.45), (92, 90, 86))
    for m, g in ((2.15, -1), (4.0, 1)): F.joue(X(m), 0.0, 0.3, Z(2.04), Z(2.45), SOMBRE, g)
    # bandeau beige, le nom entre ses deux tirets
    aplat(F, X(0.28), X(8.5), Z(2.45), Z(3.15), 0.08, 'mon013-beige'); F.plat(X(0.28), X(8.5), 0.0, 0.08, Z(3.15), (190, 170, 140)); F.plat(X(0.28), X(8.5), -0.06, 0.08, Z(2.45), BEIGE, False)
    c = 3.55; za = Z(2.54); F.mur(X(c - NOM_BO[0] / 2), X(c + NOM_BO[0] / 2), za, za + Z(NOM_BO[1]), 0.086, 'mon013-bo')
    for g in (-1, 1):
        a = c + g * (NOM_BO[0] / 2 + 0.14); a, b = sorted((a, a + g * 0.55)); aplat(F, X(a), X(b), Z(2.76), Z(2.83), 0.087, 'mon013-blanc')
    # l'étage vitré dans ses montants gris
    F.mur(X(0.28), X(8.2), Z(3.23), Z(4.08), 0.0, 'mon013-etage')
    aplat(F, X(0.28), X(8.5), Z(3.15), Z(3.23), 0.02, 'mon013-gris'); aplat(F, X(0.0), X(8.5), Z(4.08), H - 0.02, 0.02, 'mon013-gris')
    for m in (2.9, 5.7): aplat(F, X(m), X(m + 0.06), Z(3.23), Z(4.08), 0.012, 'mon013-gris')
    for a, b in ((0.0, 0.28), (8.2, 8.5)): aplat(F, X(a), X(b), 0.0, Z(4.08), 0.1, 'mon013-gris')
    for m, g in ((0.28, 1), (8.2, -1)): F.joue(X(m), -0.06, 0.1, 0.0, Z(2.45), GRIS, g)
    F.joue(s0, -0.03, 0.1, 0.0, H - 0.02, GRIS, -1)
    # le pilier de pierre crème, à refends
    aplat(F, X(8.5), s1, 0.0, H - 0.02, 0.13, 'mon013-creme'); F.joue(X(8.5), 0.02, 0.13, 0.0, H - 0.02, CREME, -1); F.joue(s1, -0.03, 0.13, 0.0, H - 0.02, CREME, 1)
    for z in (0.75, 1.5, 2.25, 3.0, 3.75): aplat(F, X(8.52), X(9.18), Z(z), Z(z + 0.025), 0.133, 'mon013-pierre')
    drapeau(F, X(8.3), Z(2.68), 'mon013-carre', CARRE[0], Z(CARRE[1]), (226, 224, 218), d0=0.2)


FACADES = {'mon13-or': comptoir_or, 'mon13-boulangerie': boulangerie}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon13-or': ((0.0, 0.32, 0.05, JAUNE), (0.32, 2.75, -0.02, VERT), (2.75, None, 0.14, VERT)),
        'mon13-boulangerie': ((0.0, 2.45, -0.05, SOMBRE), (2.45, 3.15, 0.08, BEIGE), (3.15, None, 0.0, (80, 90, 100)))}
