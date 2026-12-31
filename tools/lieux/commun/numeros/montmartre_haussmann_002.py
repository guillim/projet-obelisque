"""2, boulevard Haussmann (lieu `montmartre`, T886). `qui_est_la.py` (29 déc. 2026) : le bazar (marque : nom de jeu « Théma », `commerces.md`), OpenStreetMap du
2026-11-01, rien contre lui. Le même numéro a aussi un restaurant rapide et un kiosque, hors de ce fichier (`montmartre-commerces.md` n'a qu'une clef ici).
Vu sur Panoramax, regardé seulement : le 19 févr. 2025 (9 à 14 m, sous échafaudage) l'enseigne ; le 29 oct. 2026 (33 à 44 m, très claire) la pierre et les baies.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Bazar (`mhau2-bazar`)
  police : capitales bâton grasses et larges, blanches, sur un caisson rouge vif d'environ 3 de large pour 1 de haut ; lettres sur 65 % de sa largeur et 39 % de sa hauteur
  couleurs : pierre blanche, caisson rouge, stores intérieurs crème, menuiseries claires à petits carreaux sur vitrage sombre
  forme en gros : trois hautes baies entre des piliers de pierre ; en bas vitrines et porte sombres, en haut baies à petits carreaux au store à demi baissé
  enseigne sur la rue : aucune
  signes distinctifs : le caisson rouge entre les deux niveaux, les stores crème des hautes baies
  Illisible ou caché : le bas des vitrines (échafaudage en 2025, voitures en 2026) ; un seul caisson du bazar est lu.
Vitrines : fond sombre à lueurs rondes, sans salle."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'montmartre'
NOM = 'THÉMA'
PIERRE, OMBRE, ROUGE, SOUS, BLANC = (228, 224, 214), (160, 152, 138), (255, 42, 34), (140, 18, 22), (246, 242, 234)
CREME, MENUIS, CADRE, SOCLE = (220, 208, 180), (214, 208, 196), (66, 58, 50), (120, 112, 100)
# caisson (m), lettres : hauteur des capitales et largeur du mot
CL, CH, CAP, MOT = 3.3, 1.0, 0.33, 2.25


def images():
    r = {'haussmann002-' + n: uni(c) for n, c in (('pierre', PIERRE), ('ombre', OMBRE), ('rouge', ROUGE), ('sous', SOUS), ('creme', CREME), ('menuis', MENUIS),
                                                    ('cadre', CADRE), ('socle', SOCLE))}
    # le mot seul, sur le rouge même du caisson : dessiné à la forme du bâton puis élargi aux proportions de la photo
    l, h = MOT + 0.1, CAP + 0.2; p = Panneau(l, h, 88, ROUGE); e, esp = 0.25, 0.22; w = large(NOM, esp, e) * CAP
    im = Panneau(w + 0.1, h, 88, (0, 0, 0)); ecrire(im.d, *im.P(0.05, 0.07), CAP * im.k, NOM, (255, 255, 255), e, esp, 'baton')
    g = im.im.convert('L').resize((round((w + 0.1) * p.k * MOT / w), p.im.height))
    p.im.paste(BLANC, ((p.im.width - g.width) // 2, 0), g)
    r['haussmann002-nom'] = p.fini()
    # le fond des baies : sombre, des lueurs rondes et floues de tailles inégales, les plafonniers plus petits en haut
    p = Panneau(3.4, 2.4, 22, (30, 27, 26)); k = p.k
    for x, z, ray, c in ((0.55, 2.05, 0.16, (255, 214, 140)), (1.7, 2.18, 0.1, (255, 236, 180)), (2.75, 1.95, 0.13, (246, 200, 126)), (0.95, 0.8, 0.5, (150, 104, 62)),
                         (2.3, 1.15, 0.34, (176, 122, 72)), (2.95, 0.45, 0.42, (84, 70, 62)), (0.2, 1.4, 0.24, (92, 66, 52))):
        halo = Image.new('L', p.im.size, 0); X, Z = p.P(x, z)
        ImageDraw.Draw(halo).ellipse([X - ray * k, Z - ray * k, X + ray * k, Z + ray * k], fill=255)
        p.im.paste(c, (0, 0), halo.filter(ImageFilter.GaussianBlur(ray * k * 0.45)))
    r['haussmann002-fond'] = p.fini()
    return r


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'haussmann002-' + nom)


def bazar(F, s0, s1, H):
    """Quatre piliers de pierre, trois hautes baies : vitrines et porte en bas, baies à petits carreaux et store crème en haut, le caisson rouge entre les deux au milieu."""
    P = 0.55; w = (s1 - s0 - 4 * P) / 3; zb, zm, zh = 2.45, 2.85, H - 0.1; m = (s0 + s1) / 2
    baies = [(s0 + P + k * (w + P), s0 + P + k * (w + P) + w) for k in range(3)]
    a(F, s0, s1, zh, H, 0.09, 'pierre')
    a(F, s0, s1, zb, zm, 0.05, 'pierre')
    a(F, s0, s1, zm - 0.09, zm, 0.1, 'ombre')
    for k in range(4):
        u = s0 + k * (w + P); a(F, u, u + P, 0.0, H, 0.11, 'pierre')
    for k, (u, v) in enumerate(baies):
        g, d = ((0, 1), (1, 0), (0.06, 0.94))[k]
        F.mur(u, v, 0.0, zh, -0.12, 'haussmann002-fond', (g, d), (0, 1))
        F.verre(u, v, 0.3, zb, 0.0, False)
        a(F, u, v, 0.0, 0.3, 0.05, 'socle')
        # en bas : menuiseries sombres
        a(F, u, v, 1.98, 2.06, 0.04, 'cadre')
        for f in ((0.33, 0.67) if k != 1 else (0.24, 0.76)):
            x = u + w * f; a(F, x - 0.035, x + 0.035, 0.3, zb, 0.045, 'cadre')
        # en haut : le store crème à demi baissé et les petits carreaux clairs
        bas = zm + (zh - zm) * (0.5, 0.4, 0.55)[k]
        a(F, u, v, bas, zh, 0.02, 'creme')
        for f in (0.25, 0.5, 0.75):
            x = u + w * f; a(F, x - 0.03, x + 0.03, zm, zh, 0.035, 'menuis')
        z = zm + (zh - zm) * 0.24; a(F, u, v, z, z + 0.055, 0.032, 'menuis')
    # la porte, au milieu : deux vantaux dans un cadre clair
    for x in (m - 0.8, m, m + 0.8):
        a(F, x - 0.04, x + 0.04, 0.0, 2.2, 0.06, 'menuis')
    # le caisson rouge et le nom
    z0 = 2.2; a(F, m - CL / 2, m + CL / 2, z0 - 0.06, z0, 0.13, 'sous')
    a(F, m - CL / 2, m + CL / 2, z0, z0 + CH, 0.14, 'rouge')
    zc = z0 + CH / 2; l, h = MOT + 0.1, CAP + 0.2
    F.mur(m - l / 2, m + l / 2, zc - h / 2, zc + h / 2, 0.15, 'haussmann002-nom')


FACADES = {'mhau2-bazar': bazar}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mhau2-bazar': ((0.0, 2.45, -0.05, (52, 44, 40)), (2.45, 2.85, 0.05, PIERRE), (2.85, None, 0.02, (176, 166, 146)))}
