"""36, boulevard des Italiens (lieu `capucines`, T899). `qui_est_la.py` (29 déc. 2026) : une restauration rapide (nom : `commerces.md`, OpenStreetMap du 2026-08-31 ; Sirene et la Ville donnent
le même nom), rien contre lui ; marque déformée en « Burger Kinq ».
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (22 à 27 m, l'immeuble d'angle arrondi : le 36 est à gauche du 34, à la marquise de verre).

Restauration rapide (`ita36-rapide`)
  police : sur la retombée, un panneau blanc au petit carré rouge et capitales bâton très grasses et larges brun-rouge, illisibles à cette distance (dessinées : « BURGER KINQ », le nom du jeu) ; au-dessus, deux
    panneaux carrés rouge-orangé au cœur clair, sans forme ni lettres ; à droite du bandeau des taches rouge-orangé, illisibles sur les photos : non dessinées
  couleurs : brun-rouge rouille (bandeau), verre gris-vert de la marquise à nervures blanches, cadres noirs, lueurs orangées, affiche rose et rouge
  forme en gros : profonde marquise de verre inclinée sur toute la largeur, bandeau dessous, puis des vitres à cadres noirs, porte double à gauche du milieu
  enseigne sur la rue : les deux carrés au-dessus de la marquise
  signes distinctifs : la marquise à nervures, le bandeau rouille, les carrés, l'affiche au burger
Écart voulu : de simples carrés, rien de la forme du logo ; l'affiche est un burger à nous. Vitrines : une image sombre à comptoir, silhouettes, petites lueurs et baie jaune, sans salle."""
import numpy as np

from devantures_outils import Panneau, aplat, uni

LIEU = 'capucines'

NOM = 'BURGER KINQ'
SOMBRE, NOIR, ROUILLE, BLANC, CREME, ORANGE, ROUGE, BRUN, VERRE, NERVURE, ROSE = ((28, 22, 18), (34, 30, 28), (142, 58, 38), (238, 234, 226), (246, 238, 218), (232, 134, 34),
                                                                                       (196, 36, 30), (118, 44, 28), (112, 132, 126), (226, 230, 226), (214, 60, 110))
PIERRE, METAL = (196, 186, 164), (132, 124, 112)


def images():
    r = {'italiens036-' + n: uni(c) for n, c in (('sombre', SOMBRE), ('noir', NOIR), ('rouille', ROUILLE), ('nervure', NERVURE), ('orange', ORANGE), ('rouge', ROUGE), ('creme', CREME), ('blanc', BLANC), ('pierre', PIERRE), ('metal', METAL))}
    # le panneau blanc de la retombée : un carré rouge uni et le nom en capitales brun-rouge, grasses et larges
    p = Panneau(3.0, 0.36, 72, BLANC); p.rect(0.08, 0.06, 0.32, 0.3, ROUGE)
    p.baton(0.4, 2.94, 0.055, 0.25, NOM, BRUN, e=0.26, esp=0.19); r['italiens036-nom'] = p.fini()
    # la marquise : verre gris-vert, plus sombre au mur, un reflet
    p = Panneau(6.4, 1.2, 10, VERRE); p.rect(0, 0.82, 6.4, 1.2, (84, 102, 98)); p.rect(0, 0.3, 6.4, 0.5, (146, 164, 156)); r['italiens036-verriere'] = p.fini()
    # la salle : comptoir, silhouettes, petites lueurs inégales, la baie jaune à droite
    p = Panneau(8.8, 2.3, 14, SOMBRE)
    for x, l, z in ((0.4, 0.9, 1.9), (2.0, 0.5, 1.75), (4.1, 1.5, 1.95)):
        p.rect(x, z, x + l, z + 0.2, (150, 112, 62))
    p.rect(3.3, 0.7, 6.2, 1.05, (112, 56, 34)); p.rect(3.3, 1.0, 6.2, 1.08, (206, 160, 92))
    p.rect(7.1, 0.4, 8.6, 1.95, (226, 176, 84))
    for x in (7.45, 7.95):
        p.d.line([p.P(x, 0.4), p.P(x + 0.35, 1.95)], fill=(120, 70, 36), width=2)
    for x, h, c in ((0.55, 1.2, (96, 78, 60)), (1.35, 1.45, (60, 74, 90)), (3.85, 1.55, (150, 84, 40)), (4.9, 1.3, (78, 70, 66)), (5.6, 1.6, (104, 62, 44)), (7.3, 1.1, (80, 46, 32)), (8.2, 1.3, (60, 36, 28))):
        e = 0.2 + 0.11 * ((x * 7) % 1); t = x + 0.09 * ((h * 9) % 1 - 0.5)             # carrures et têtes penchées inégales
        p.d.ellipse([*p.P(t - 0.13, h + 0.32), *p.P(t + 0.11, h + 0.03)], fill=c)
        p.d.polygon([p.P(x - e, 0.3), p.P(x - e, h - 0.3), p.P(t - 0.07, h + 0.04), p.P(t + 0.07, h + 0.04), p.P(x + e * 0.8, h - 0.22), p.P(x + e * 1.1, 0.3)], fill=c)
    for x, z, r_ in ((0.2, 1.65, 0.06), (1.9, 2.05, 0.1), (2.7, 1.5, 0.05), (3.6, 2.1, 0.07), (6.0, 1.85, 0.05), (6.7, 2.05, 0.09)):
        p.d.ellipse([*p.P(x - r_, z + r_), *p.P(x + r_, z - r_)], fill=(255, 204, 122))
    r['italiens036-salle'] = p.fini()
    # l'affiche : rose et rouge, un burger à nous
    p = Panneau(0.8, 1.0, 40, ROSE); p.rect(0, 0, 0.8, 0.34, ROUGE); p.d.ellipse([*p.P(0.1, 0.86), *p.P(0.7, 0.54)], fill=(226, 152, 60)); p.rect(0.08, 0.62, 0.72, 0.68, (96, 150, 56))
    p.rect(0.1, 0.52, 0.7, 0.62, (102, 44, 24)); p.d.rounded_rectangle([*p.P(0.11, 0.52), *p.P(0.69, 0.4)], round(0.05 * p.k), fill=(206, 130, 48)); p.rect(0.14, 0.14, 0.66, 0.22, CREME); r['italiens036-affiche'] = p.fini()
    return r


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens036-' + nom)


ZM, ZB, D = 3.62, 3.08, 1.35   # la marquise : au mur, au bord, saillie


def rapide(F, s0, s1, H):
    """Vitres à cadres noirs sous une marquise de verre profonde ; bandeau rouille au panneau blanc nommé, deux écussons au-dessus."""
    L = s1 - s0; X = lambda f: s0 + f * L
    a(F, s0, s1, 0.0, ZM, -0.12, 'sombre')
    a(F, s0, s1, ZM - 0.04, H, 0.03, 'pierre')
    F.mur(s0 + 0.1, s1 - 0.1, 0.3, 2.65, -0.113, 'italiens036-salle')
    F.verre(s0 + 0.1, s1 - 0.1, 0.35, 2.65, 0.0, False)
    for f in (0.0, 0.12, 0.34, 0.54, 0.76, 0.985):
        a(F, X(f), X(f) + 0.11, 0.0, 2.65, 0.06, 'noir')
    for f in (0.135, 0.227, 0.32):                                 # la porte double : montants et traverse en métal, deux poignées
        a(F, X(f), X(f) + 0.06, 0.0, 2.36, 0.07, 'metal')
    a(F, X(0.135), X(0.32) + 0.06, 2.3, 2.36, 0.072, 'metal')
    a(F, X(0.21), X(0.215) + 0.04, 0.95, 1.35, 0.08, 'blanc'); a(F, X(0.25), X(0.25) + 0.045, 0.95, 1.35, 0.08, 'blanc')
    a(F, X(0.35), X(1.0), 0.0, 0.35, 0.05, 'noir')
    F.mur(X(0.79), X(0.79) + 0.8, 1.0, 2.0, 0.09, 'italiens036-affiche')
    a(F, s0, s1, 2.62, 3.06, 0.14, 'rouille')
    c = X(0.34); F.mur(c - 1.5, c + 1.5, 2.66, 3.02, 0.16, 'italiens036-nom')
    # la marquise : verre incliné à nervures, joues, rive blanche ; le bandeau reste visible dessous
    u0, u1, v0, v1 = F.R.uv('italiens036-verriere', 0.0, 1.0, 0.0, 1.0)
    F.E._verser(F.E.rasant, [F.q(s0, D, ZB), F.q(s1, D, ZB), F.q(s1, 0.08, ZM), F.q(s0, 0.08, ZM)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    for i in range(9):                                             # les montants, posés sur le verre et dépassant au bord
        s = s0 + 0.02 + i * (L - 0.11) / 8
        F.E.rel([F.q(s, D + 0.05, ZB + 0.02), F.q(s + 0.07, D + 0.05, ZB + 0.02), F.q(s + 0.07, 0.08, ZM + 0.05), F.q(s, 0.08, ZM + 0.05)], (0, 0, 1), NERVURE, 1.0)
    a(F, s0, s1, ZB - 0.09, ZB + 0.03, D + 0.06, 'nervure')
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, 0.08, ZM), F.q(s, D, ZB), F.q(s, 0.08, ZB - 0.05)], (F.t[0] * g, F.t[1] * g, 0), NOIR, 1.0)
    for f in (0.2, 0.68):                                          # deux panneaux carrés à l'étage
        c = X(f); a(F, c - 0.36, c + 0.36, 3.7, 4.42, 0.4, 'rouge'); a(F, c - 0.2, c + 0.2, 3.86, 4.26, 0.41, 'creme')


FACADES = {'ita36-rapide': rapide}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita36-rapide': ((0.0, 2.62, -0.05, NOIR), (2.62, 3.08, 0.05, ROUILLE), (3.08, 3.6, 0.3, VERRE), (3.6, None, 0.02, (206, 196, 176)))}
