"""5, boulevard des Capucines (lieu `capucines`, T903). `qui_est_la.py` (29 déc. 2026) : un magasin d'électroménager, OpenStreetMap du 2026-08-30, rien
de plus récent contre lui. Le nom du jeu est « Vorwerc » (`commerces.md`) ; les deux noms des vitrines, des marques de ses appareils, sont écartés d'une ou deux lettres.
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (20 à 23 m) : le front sombre à lettres vertes est bien celui du 5 (à sa droite la porte cochère et
la plaque « 5 », puis le 7 ; à sa gauche le café du 3). Mètres et parts lus sur ces vues redressées, de gauche à droite vu de la rue.

Électroménager (`cap5-maison`)
  police : capitales bâton grasses, vert vif lumineux, au milieu (un peu à droite) du bandeau, hautes de 6 % du front et larges de 19 % ; au-dessus des
    vitrines latérales deux noms plus petits en bas de casse grasses vertes. Ni le contour ni les signes du vrai logo (interdits)
  couleurs : front noir chaud (pas bleu), piliers et soubassement plus noirs, vert vif des lettres, vitrines brun chaud éclairées, stores intérieurs crème
  forme en gros : trois baies, celle de droite nettement plus large, et entre la deuxième et la troisième une porte en retrait à lumière chaude au fond
  enseigne sur la rue : une petite potence noire à barre verte neutre, en haut à droite
  signes distinctifs : les lettres vertes, le grand rond blanc collé sur la baie de gauche (texte illisible : des barres), les petits projecteurs sous les stores
  non lu : le texte du rond, la petite inscription verte à côté de lui, la porte (des lampes rondes au fond)
Vitrines : fonds chauds éclairés, produits en formes rondes différentes d'une baie à l'autre ; aucun nom sur eux."""
from PIL import ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, creux, drapeau, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

NOM, GAUCHE, DROITE = 'VORWERC', 'thermomik', 'koboll'
FRONT, PILIER, SOCLE, MOULURE, CADRE, VERT, NOIR = (56, 51, 27), (45, 37, 13), (50, 44, 20), (77, 70, 43), (36, 27, 3), (122, 255, 158), (44, 34, 6)

# parts de la largeur (s) et de la hauteur (z) du front, relevées sur la vue redressée ; les lettres sont peintes pour un front de LN × HN mètres
BAIES = ((0.064, 0.228), (0.300, 0.498), (0.672, 0.955))
PORTE = (0.523, 0.638)
ZB, ZH = 0.150, 0.630   # bas et haut des baies
LN, HN = 7.6, 3.73
# nom : texte, milieu, hauteur du milieu, largeur et hauteur des capitales (parts)
NOMS = {'nom': (NOM, 0.570, 0.877, 0.188, 0.062), 'gauche': (GAUCHE, 0.377, 0.695, 0.179, 0.055), 'droite': (DROITE, 0.811, 0.700, 0.120, 0.056)}


def taille(cle):
    """La plaque d'un nom : ses lettres et un peu de noir autour (mètres)."""
    _, _, _, w, c = NOMS[cle]; return w * LN + 0.1, c * HN * 1.4


def images():
    r = {'capucines005-' + n: uni(c) for n, c in (('front', FRONT), ('pilier', PILIER), ('moulure', MOULURE))}
    # les lettres sur le noir même du front : aucun panneau visible, aucun contour
    for cle, (nom, _, _, w, c) in NOMS.items():
        l, h = taille(cle); p = Panneau(l, h, 84, FRONT); cap = c * HN
        mot(p, nom, l / 2, (h - cap) / 2, cap, w * LN, 0.26 if cle == 'nom' else 0.21, 0.2 if cle == 'nom' else 0.18)
        r['capucines005-' + cle] = p.fini()
    # les vitrines : fond chaud éclairé, store crème et projecteurs, produits ronds, chaque baie la sienne
    for i, (u, v) in enumerate(BAIES):
        r[f'capucines005-baie{i}'] = vitrine(i, (v - u) * LN, (ZH - ZB) * HN)
    # le fond de la porte : sombre en haut, lumière chaude et lampes au fond, vers la droite
    p = Panneau(0.87, 2.4, 18, (58, 38, 22))
    lueurs(p, ((0.62, 0.95, 0.5, (176, 108, 54)), (0.5, 0.2, 0.4, (130, 82, 46))), 0.16)
    for x, z, a in ((0.66, 1.95, 0.11), (0.69, 1.45, 0.13), (0.61, 0.98, 0.1), (0.7, 0.6, 0.07)):
        p.d.ellipse([*p.P(x - a, z + a), *p.P(x + a, z - a)], fill=(255, 196, 112))
    r['capucines005-porte'] = p.fini()
    p = Panneau(0.5, 0.55, 32, NOIR)   # la potence : une barre verte neutre
    p.rect(0.19, 0.09, 0.31, 0.46, VERT)
    r['capucines005-potence'] = p.fini()
    return r


def mot(p, texte, cx, pied, cap, largeur, e, esp):
    """`texte` en bâton gras, capitales de `cap`, resserré à la `largeur` mesurée sur la photo et centré en `cx`."""
    w = large(texte, esp, e) * cap; q = Panneau(w + 0.2, cap * 1.6, round(p.k / 6), (0, 0, 0))
    ecrire(q.d, *q.P(0.1, cap * 0.3), cap * q.k, texte, (255, 255, 255), e, esp, 'baton')
    m = q.im.convert('L').crop((round(0.1 * q.k - e * cap * q.k / 2), 0, round((0.1 + w) * q.k + e * cap * q.k / 2), q.im.height))
    m = m.resize((round(largeur * p.k), round(m.height * p.k / q.k)))
    xy = (round(cx * p.k - m.width / 2), round(p.P(0, pied)[1] - cap * 1.3 * p.k))
    p.im.paste(VERT, xy, m); p.d = ImageDraw.Draw(p.im)


def lueurs(p, points, flou):
    """Des halos ronds, flous, sur la plaque."""
    for x, z, r, c in points:
        p.d.ellipse([*p.P(x - r, z + r), *p.P(x + r, z - r)], fill=c)
    p.im = p.im.filter(ImageFilter.GaussianBlur(flou * p.k)); p.d = ImageDraw.Draw(p.im)


def vitrine(i, l, h):
    p = Panneau(l, h, 19, (132, 90, 60))
    # le fond plus clair en haut, sous les projecteurs
    lueurs(p, (((l * 0.5, 1.2, 0.6, (196, 140, 96)),), ((0.45, 1.3, 0.6, (204, 146, 100)), (1.1, 1.1, 0.35, (180, 124, 84))), ((0.6, 1.15, 0.6, (112, 148, 164)), (1.6, 1.2, 0.65, (190, 134, 92))))[i], 0.18)
    # des formes rondes et inégales : (x, z, demi-largeur, demi-hauteur, teinte), d'après les masses de chaque baie
    produits = (
        ((0.22, 0.24, 0.16, 0.2, (232, 146, 70)), (0.55, 0.2, 0.13, 0.15, (246, 222, 180)), (0.96, 0.3, 0.19, 0.27, (206, 112, 54)), (0.4, 0.52, 0.1, 0.13, (224, 206, 178)), (0.72, 0.42, 0.08, 0.2, (120, 74, 52))),
        ((0.72, 0.1, 0.6, 0.07, (240, 232, 214)), (0.42, 0.82, 0.22, 0.28, (226, 214, 214)), (0.84, 0.9, 0.16, 0.2, (196, 130, 110)), (1.13, 0.68, 0.14, 0.26, (66, 44, 66)),
         (0.3, 0.33, 0.1, 0.2, (248, 184, 78)), (0.65, 0.3, 0.15, 0.13, (250, 238, 216)), (0.98, 0.34, 0.11, 0.18, (196, 72, 52)), (1.22, 0.24, 0.1, 0.12, (240, 160, 80))),
        ((0.34, 0.72, 0.2, 0.42, (74, 138, 160)), (0.68, 0.92, 0.25, 0.22, (130, 188, 196)), (0.9, 0.44, 0.06, 0.42, (236, 230, 216)), (1.38, 0.78, 0.36, 0.25, (40, 42, 62)),
         (1.33, 0.82, 0.18, 0.12, (100, 130, 220)), (1.14, 0.2, 0.14, 0.17, (240, 232, 218)), (1.56, 0.17, 0.2, 0.13, (222, 158, 108)), (1.88, 0.48, 0.06, 0.44, (228, 214, 194)), (0.4, 0.17, 0.18, 0.12, (214, 130, 70))))[i]
    for x, z, rx, rz, c in produits:
        x *= l / (1.25, 1.5, 2.13)[i]
        p.d.ellipse([*p.P(x - rx, z + rz), *p.P(x + rx, z - rz * 0.9)], fill=c); p.d.ellipse([*p.P(x - rx * 0.7, z + rz * 0.2), *p.P(x + rx * 1.1, z - rz)], fill=c)
    # la traverse crème du store intérieur et ses projecteurs allumés
    p.rect(0.04, h - 0.3, l - 0.04, h - 0.04, (214, 196, 166)); p.rect(0.04, h - 0.35, l - 0.04, h - 0.3, (248, 238, 214))
    n = (3, 3, 4)[i]
    for j in range(n):
        x = l * (j + 0.5 + 0.12 * ((j + i) % 2 - 0.5)) / n
        p.d.ellipse([*p.P(x - 0.07, h - 0.38), *p.P(x + 0.07, h - 0.52)], fill=(255, 240, 204))
    if i == 0:   # le grand rond blanc collé sur la glace, au texte illisible (des barres)
        cx, cz, r = l / 2, 0.84, l * 0.42
        p.d.ellipse([*p.P(cx - r, cz + r), *p.P(cx + r, cz - r)], fill=(22, 20, 18), outline=(244, 242, 234), width=round(0.06 * p.k))
        for z, a, c in ((0.2, 0.45, 0.06), (0.03, 0.7, 0.1), (-0.15, 0.72, 0.1), (-0.32, 0.4, 0.06)): p.rect(cx - a * r, cz + z - c / 2, cx + a * r, cz + z + c / 2, (232, 230, 222))
    return p.fini()


def devanture(F, s0, s1, H):
    L = s1 - s0; X = lambda f: s0 + f * L; Z = lambda f: f * H
    a = lambda u, v, z0, z1, d, nom: aplat(F, u, v, z0, z1, d, 'capucines005-' + nom)
    # le bandeau, les piliers, le soubassement
    a(s0, s1, Z(ZH), H, 0.05, 'front')
    a(s0, s1, Z(0.770), Z(0.787), 0.07, 'moulure')
    for u, v in ((0.0, BAIES[0][0]), (BAIES[0][1], BAIES[1][0]), (BAIES[1][1], PORTE[0]), (PORTE[1], BAIES[2][0]), (BAIES[2][1], 1.0)):
        a(X(u), X(v), 0.0, Z(ZH), 0.07, 'pilier')
    for i, (u, v) in enumerate(BAIES):
        a(X(u), X(v), 0.0, Z(ZB), 0.07, 'pilier')
        F.mur(X(u), X(v), Z(ZB), Z(ZH), 0.02, f'capucines005-baie{i}')
        a(X(u), X(v), Z(ZB) - 0.02, Z(ZB) + 0.03, 0.09, 'moulure')
    # la porte en renfoncement profond, joues et linteau éclairés par le fond
    creux(F, X(PORTE[0]), X(PORTE[1]), 0.0, Z(0.645), 0.6, (96, 62, 38), NOIR)
    F.mur(X(PORTE[0]), X(PORTE[1]), 0.0, Z(0.645), -0.59, 'capucines005-porte')
    a(X(PORTE[0]), X(PORTE[1]), Z(0.645), Z(0.665), 0.08, 'moulure')
    # les lettres, non étirées, bords rentrés (la feuille bavait en filet)
    for cle, (_, c, z, _, _) in NOMS.items():
        l, h = taille(cle); l, h = l * L / LN * 0.93, h * H / HN * 0.92
        F.mur(X(c) - l / 2, X(c) + l / 2, Z(z) - h / 2, Z(z) + h / 2, 0.075, 'capucines005-' + cle, (0.035, 0.965), (0.04, 0.96))
    drapeau(F, X(0.945), Z(0.80), 'capucines005-potence', 0.5, 0.55, NOIR, d0=0.12, patte=NOIR)


FACADES = {'cap5-maison': devanture}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'cap5-maison': ((0.0, 0.7, 0.04, SOCLE), (0.7, 2.6, 0.02, (84, 58, 42)), (2.6, None, 0.05, FRONT))}
