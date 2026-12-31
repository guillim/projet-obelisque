"""7, boulevard des Capucines (lieu `capucines`, T904). `qui_est_la.py` (29 déc. 2026) : boutique de téléphonie, OpenStreetMap du 2026-09-06, rien de plus récent contre elle ;
nom du jeu « Oranje » (`capucines-commerces.md`, `commerces.md` « Les marques »). Vu sur les photos Panoramax du 29 oct. 2026 (18,5 à 22 m), regardées seulement ; le
voisin de droite, vu de la rue, porte le nom du n° 9 : c'est le bon front. Parts mesurées sur une vue redressée, depuis le bord gauche vu de la rue.

Téléphonie (`cap7-telephonie`)
  police : bas de casse bâton grasse, à capitale, lumineuse rouge-orangé au cœur orange ; sur la photo, 15 % de la largeur du front et capitale à 65 % du bandeau, centrée à 48 %, sans panneau ;
    dessinée plus grande pour la chaussée : 20 % du front, capitale à 56 % du bandeau
  couleurs : front noir neutre un peu verdâtre, moulures plus claires, panneaux orange vifs unis (ni barre ni mot), vitrines sombres à gauche, chaudes et claires à droite
  forme en gros : corniche contre l'entablement, bandeau noir, vitrine gauche, pilastre, porte en retrait, pilastre, vitrine droite (nettement plus large qu'à gauche ; 1,1 fois mesuré, 1,25 dessiné) à un meneau
  enseigne sur la rue : un panneau orange en drapeau, en haut à droite, plus haut et plus grand que le carré de gauche
  signes distinctifs : le carré orange sur le bandeau à gauche, le présentoir encadré d'orange dans la vitrine gauche, les spots et l'anneau lumineux à droite
Vitrines : des fonds peints à la silhouette de la photo, sans salle ni nom."""
import random

from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

NOM = 'Oranje'
# la peinture est éteinte et bleuie par la lumière d'ombre du jeu : un noir neutre un peu verdâtre se peint chaud
NOIR, MOULURE, CREUX, ORANGE = (50, 48, 33), (94, 90, 64), (30, 29, 20), (255, 120, 0)


def nom():
    """Le nom lumineux sur le noir du bandeau : lettres grasses rouge-orangé au cœur orange, nettes, sans halo. 1,25 m de large, capitale de 0,42 m."""
    p = Panneau(1.3, 0.6, 96, NOIR); h, e, esp = 0.42, 0.27, 0.2; w = large(NOM, esp, e) * h
    k = 640; im = Image.new('L', (round((w + 0.2) * k), round(0.6 * k)), 0); d = ImageDraw.Draw(im)
    ecrire(d, 0.1 * k, 0.45 * k, h * k, NOM, 255, e, esp, 'baton')
    im = im.resize((round((w + 0.2) / w * 1.24 * p.k), p.im.height), Image.LANCZOS)
    xy = ((p.im.width - im.width) // 2, 0)
    p.im.paste((255, 72, 0), xy, im)
    p.im.paste((255, 196, 60), xy, im.filter(ImageFilter.MinFilter(int(0.045 * p.k) | 1)))
    return p.fini()


def vitrine_gauche():
    """Fond sombre : reflets de plafond, présentoir encadré d'orange, affiche claire sans texte, petit écran."""
    p = Panneau(1.74, 2.68, 30, (30, 30, 20)); r = random.Random(7)
    for _ in range(40):
        x, z = r.uniform(0.05, 1.7), r.uniform(1.9, 2.6); c = r.choice(((150, 128, 90), (96, 86, 66), (214, 192, 140), (62, 66, 58)))
        p.rect(x, z, x + r.uniform(0.04, 0.14), z + r.uniform(0.02, 0.07), c)
    p.rect(0.8, 0.9, 1.22, 1.72, (222, 220, 214))                                            # affiche claire : des blocs, aucun mot
    for x, z, l, h in ((0.85, 1.46, 0.09, 0.16), (0.98, 1.4, 0.07, 0.24), (1.08, 1.5, 0.1, 0.12), (0.88, 1.06, 0.26, 0.22)): p.rect(x, z, x + l, z + h, (52, 46, 40))
    p.rect(0.36, 0.42, 0.92, 1.3, ORANGE); p.rect(0.44, 0.52, 0.84, 1.2, (150, 112, 74)); p.rect(0.52, 0.64, 0.76, 1.08, (52, 58, 66))
    for x, l, h in ((0.1, 0.34, 0.5), (0.62, 0.5, 0.34), (1.3, 0.36, 0.62)): p.rect(x, 0.0, x + l, h, (92, 66, 44)); p.rect(x + 0.05, h, x + l - 0.08, h + 0.12, (204, 196, 180))
    p.im = p.im.filter(ImageFilter.GaussianBlur(0.012 * p.k))
    return p.fini()


def vitrine_droite():
    """Fond chaud et clair, rempli jusqu'en bas : points de lumière en désordre, anneau lumineux, totem, rayons garnis et tables basses."""
    p = Panneau(2.18, 2.68, 30, (150, 104, 62)); r = random.Random(9); k = p.k
    p.rect(0.0, 1.75, 2.18, 2.68, (214, 156, 90))
    for _ in range(58):
        x, z, t = r.uniform(0.0, 2.12), r.triangular(1.6, 2.64, 2.3), r.uniform(0.03, 0.1)
        p.rect(x, z, x + t * r.uniform(0.8, 1.7), z + t * r.uniform(0.6, 1.0), r.choice(((255, 236, 186), (255, 214, 136), (255, 250, 228), (112, 76, 48))))
    p.d.ellipse([*p.P(0.5, 1.74), *p.P(1.82, 1.5)], outline=(255, 250, 236), width=round(0.06 * k))
    p.rect(0.06, 0.0, 0.42, 1.52, (232, 222, 200)); p.rect(0.11, 0.9, 0.36, 1.34, (128, 100, 82))
    for z in (0.52, 0.84, 1.16):
        x = 1.2
        p.rect(x, z, 2.14, z + 0.04, (236, 206, 156)); x += 0.04
        while x < 2.04:
            l = r.uniform(0.05, 0.13); p.rect(x, z + 0.04, x + l, z + r.uniform(0.12, 0.26), r.choice(((246, 232, 204), (206, 150, 108), (255, 248, 236), (84, 60, 46)))); x += l + r.uniform(0.02, 0.07)
    for x, l, h in ((0.46, 0.4, 0.6), (0.92, 0.22, 0.86), (1.18, 0.96, 0.4)):
        p.rect(x, 0.0, x + l, h, (196, 144, 92)); p.rect(x, h, x + l, h + 0.05, (255, 228, 180))
        x0 = x + 0.04
        while x0 < x + l - 0.1: p.rect(x0, h + 0.05, x0 + 0.08, h + r.uniform(0.14, 0.3), r.choice(((60, 48, 40), (244, 236, 218), (170, 110, 76)))); x0 += r.uniform(0.13, 0.2)
        p.rect(x + 0.05, 0.08, x + l - 0.05, h - 0.12, (112, 78, 52))
    p.im = p.im.filter(ImageFilter.GaussianBlur(0.01 * k))
    return p.fini()


def entree():
    """Le fond de l'entrée : presque noir, une lueur en haut, une petite marque rouge."""
    p = Panneau(0.93, 3.3, 18, CREUX)
    for x, z, l, h, c in ((0.26, 2.4, 0.48, 0.08, (214, 180, 128)), (0.4, 2.25, 0.18, 0.1, (190, 50, 30)), (0.18, 1.9, 0.34, 0.06, (96, 82, 60)), (0.56, 1.5, 0.22, 0.34, (58, 50, 36))):
        p.rect(x, z, x + l, z + h, c)
    p.im = p.im.filter(ImageFilter.GaussianBlur(0.015 * p.k))
    return p.fini()


def images():
    r = {'capucines007-' + n: uni(c) for n, c in (('noir', NOIR), ('moulure', MOULURE))}
    r.update({'capucines007-nom': nom(), 'capucines007-gauche': vitrine_gauche(), 'capucines007-droite': vitrine_droite(), 'capucines007-entree': entree()})
    return r


def a(F, s0, s1, z0, z1, d, n):
    aplat(F, s0, s1, z0, z1, d, 'capucines007-' + n)


def carre(F, s, d, z, l, h, vers):
    """Un panneau orange uni, sans barre ni mot, éclairé par ses propres lampes."""
    F.E.rel([F.q(s[0], d[0], z), F.q(s[1], d[1], z), F.q(s[1], d[1], z + h), F.q(s[0], d[0], z + h)], vers, ORANGE, 1.5, lampe=True)


ZT = 3.3   # haut des vitrines ; la corniche touche l'entablement (`H`)


def boutique(F, s0, s1, H):
    """Front noir à sa largeur jusqu'à la pierre : vitrine gauche, porte en retrait entre deux pilastres, vitrine droite plus large, nom lumineux, carré orange à gauche, drapeau plus grand à droite."""
    L = s1 - s0; X = lambda f: s0 + f * L; ZC = H - 0.13
    a(F, s0, s1, ZT, ZC, 0.1, 'noir')
    F.bloc(s0, s1, 0.0, 0.22, ZC, H, NOIR, 'fhb')
    a(F, s0, s1, H - 0.05, H, 0.225, 'moulure'); a(F, s0, s1, ZC, ZC + 0.035, 0.225, 'moulure')
    a(F, s0, s1, ZT + 0.03, ZT + 0.075, 0.125, 'moulure')
    F.plat(s0, s1, -0.3, 0.1, ZT, CREUX, False)
    for x, g in ((s0, -1), (s1, 1)): F.joue(x, -0.03, 0.1, 0.0, ZC, NOIR, g)
    # les pilastres : saillants, chapiteau et base clairs, un panneau creux marqué par deux filets
    for f, g in ((0.0, 0.07), (0.35, 0.4), (0.55, 0.605), (0.955, 1.0)):
        u, v = X(f), X(g)
        a(F, u, v, 0.0, ZT, 0.12, 'noir')
        for z0, z1 in ((ZT - 0.14, ZT - 0.08), (0.56, 0.62)): a(F, u, v, z0, z1, 0.128, 'moulure')
        for x in (u + 0.07, v - 0.095): a(F, x, x + 0.025, 0.74, ZT - 0.26, 0.124, 'moulure')
    # les deux vitrines : fond peint en retrait, glace, soubassement mouluré
    for f, g, n in ((0.07, 0.35, 'gauche'), (0.605, 0.955, 'droite')):
        u, v = X(f), X(g)
        F.mur(u, v, 0.62, ZT, -0.3, 'capucines007-' + n)
        F.verre(u, v, 0.62, ZT, 0.02, False)
        a(F, u, v, 0.0, 0.62, 0.08, 'noir')
        a(F, u, v, 0.56, 0.62, 0.09, 'moulure')
        a(F, u + 0.12, v - 0.12, 0.14, 0.17, 0.085, 'moulure'); a(F, u + 0.12, v - 0.12, 0.43, 0.46, 0.085, 'moulure')
        F.joue(u, -0.3, 0.1, 0.62, ZT, NOIR, 1); F.joue(v, -0.3, 0.1, 0.62, ZT, NOIR, -1)
    a(F, X(0.70), X(0.70) + 0.06, 0.62, ZT, 0.05, 'noir')                                    # le meneau de la vitrine droite
    # la porte en retrait : joues, fond, traverse, battant à poignée
    u, v = X(0.4), X(0.55)
    F.mur(u, v, 0.0, ZT, -0.5, 'capucines007-entree')
    F.joue(u, -0.5, 0.1, 0.0, ZT, NOIR, 1); F.joue(v, -0.5, 0.1, 0.0, ZT, NOIR, -1)
    for z0, z1 in ((2.72, 2.82), (0.0, 0.16)):
        a(F, u, v, z0, z1, -0.45, 'moulure')
    a(F, u, u + 0.08, 0.0, 2.72, -0.45, 'noir'); a(F, v - 0.08, v, 0.0, 2.72, -0.45, 'noir')
    a(F, u + 0.19, u + 0.23, 0.9, 1.75, -0.42, 'moulure')
    F.verre(u + 0.08, v - 0.08, 0.16, 2.72, -0.46, False)
    # bandeau : le nom sans panneau au-dessus de la porte, le carré orange à gauche
    c = X(0.475); F.mur(c - 0.65, c + 0.65, ZT + 0.124, ZT + 0.676, 0.104, 'capucines007-nom', (0.0, 1.0), (0.04, 0.96))
    carre(F, (X(0.175), X(0.175) + 0.34), (0.11, 0.11), ZT + 0.2, 0.34, 0.34, (*F.n, 0))
    # en haut à droite, le drapeau saillant : plus haut et plus grand
    s = X(0.93); z, l, h = H - 0.68, 0.56, 0.7
    for g in (1, -1): carre(F, (s + g * 0.05,) * 2, (0.34, 0.34 + l) if g > 0 else (0.34 + l, 0.34), z, l, h, (F.t[0] * g, F.t[1] * g, 0))
    F.bloc(s - 0.05, s + 0.05, 0.34, 0.34 + l, z, z + h, ORANGE, 'fhb'); F.bloc(s - 0.03, s + 0.03, 0.1, 0.34, z + 0.27, z + 0.43, CREUX, 'hb')


FACADES = {'cap7-telephonie': boutique}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'cap7-telephonie': ((0.0, ZT, -0.05, (30, 30, 24)), (ZT, None, 0.08, NOIR))}
