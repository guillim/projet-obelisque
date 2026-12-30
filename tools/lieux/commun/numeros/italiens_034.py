"""34, boulevard des Italiens (lieu `capucines`, T899). `qui_est_la.py` (29 déc. 2026) : une restauration rapide (nom : `commerces.md`, OpenStreetMap du 2026-12-12), rien contre lui ;
marque déformée en « McDonard's ».
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (22 à 27 m, à demi cachées par un car et un camion selon la vue) : le store vert est à lui et
non à l'hôtel du 32, dont l'entrée, plus à droite, porte un panneau « HOTEL » sur la pierre et l'enseigne verticale.

Restauration rapide (`ita34-rapide`)
  police : le nom ne se lit pas sur les stores : il est en petit, brun-rouge, sur le bandeau blanc sous le store de droite
  couleurs : store vert sauge, panneau et devanture noirs, blanc, petites taches orange de la carte affichée
  forme en gros : deux stores inclinés et profonds, celui de gauche plus haut ; à gauche une borne noire dressée devant la façade (nom et carte) ; dessous, devanture sombre à porte
  enseigne sur la rue : la borne noire dressée devant la façade
  signes distinctifs : la borne, les deux stores verts, le bandeau blanc
Écart voulu (T940) : aucune lettre isolée ni couleur de la marque ; en tête de borne, le nom altéré entier, dans notre bâton, blanc cassé sur vert. Vitrines : une image sombre à comptoir, silhouettes et petites lueurs, sans salle."""
import numpy as np

from devantures_outils import Panneau, aplat, uni

LIEU = 'capucines'

NOM = "McDonard's"
SOMBRE, NOIR, VERT, VERTC, CREME, BLANC, ORANGE, ROUGE, PIERRE = (20, 22, 18), (20, 20, 20), (100, 122, 98), (114, 136, 110), (238, 232, 214), (244, 244, 238), (220, 120, 34), (184, 40, 34), (200, 190, 168)


def images():
    r = {'italiens034-' + n: uni(c) for n, c in (('sombre', SOMBRE), ('noir', NOIR), ('vert', VERT), ('vertc', VERTC), ('blanc', BLANC), ('pierre', PIERRE), ('metal', (132, 124, 112)))}
    # la tête de la borne : le nom entier dans notre bâton, blanc cassé sur vert, entre deux filets
    p = Panneau(0.95, 0.85, 110, VERT); p.baton(0.05, 0.9, 0.25, 0.15, NOM, CREME, e=0.19, esp=0.26)
    for z in (0.14, 0.49): p.rect(0.07, z, 0.88, z + 0.025, CREME)
    r['italiens034-tete'] = p.fini()
    # la carte affichée : des taches inégales (plats) et des traits de longueurs variées, sans texte
    p = Panneau(0.95, 1.2, 32, NOIR)
    for pts, c in ((((0.07, 0.86), (0.2, 1.12), (0.62, 1.08), (0.7, 0.9), (0.4, 0.8)), (228, 138, 40)), (((0.74, 0.92), (0.8, 1.06), (0.9, 0.98), (0.86, 0.86)), (184, 60, 34)),
                   (((0.1, 0.48), (0.16, 0.66), (0.32, 0.7), (0.38, 0.5)), (196, 92, 30)), (((0.46, 0.42), (0.52, 0.72), (0.66, 0.6), (0.86, 0.68), (0.88, 0.44)), (240, 176, 62)),
                   (((0.2, 0.12), (0.34, 0.34), (0.6, 0.28), (0.82, 0.36), (0.74, 0.1)), (206, 112, 36))):
        p.d.polygon([p.P(*q) for q in pts], fill=c)
    for x, z, l in ((0.12, 0.76, 0.34), (0.55, 0.77, 0.18), (0.1, 0.4, 0.22), (0.5, 0.36, 0.33), (0.28, 0.04, 0.4)):
        p.rect(x, z, x + l, z + 0.028, BLANC)
    r['italiens034-carte'] = p.fini()
    # le bandeau blanc sous le store de droite, au nom en petit
    p = Panneau(1.6, 0.2, 90, BLANC); p.baton(0.1, 1.5, 0.038, 0.128, NOM, ROUGE, e=0.22, esp=0.22); r['italiens034-nom'] = p.fini()
    # la salle : comptoir, silhouettes, petites lueurs inégales
    p = Panneau(5.2, 2.2, 16, SOMBRE)
    for x, l, z in ((0.3, 1.1, 1.85), (1.9, 0.7, 1.95), (3.7, 1.2, 1.8)):
        p.rect(x, z, x + l, z + 0.22, (150, 112, 62))
    p.rect(1.6, 0.75, 4.9, 1.05, (120, 76, 40)); p.rect(1.6, 1.02, 4.9, 1.09, (206, 160, 92))
    for x, h, c in ((0.55, 1.35, (88, 70, 58)), (1.05, 1.1, (60, 74, 90)), (2.45, 1.55, (104, 62, 44)), (3.9, 1.6, (70, 68, 66)), (4.55, 1.3, (96, 78, 52))):
        e = 0.2 + 0.11 * ((x * 7) % 1); t = x + 0.09 * ((h * 9) % 1 - 0.5)             # carrures et têtes penchées inégales
        p.d.ellipse([*p.P(t - 0.12, h + 0.31), *p.P(t + 0.10, h + 0.03)], fill=c)
        p.d.polygon([p.P(x - e, 0.3), p.P(x - e, h - 0.3), p.P(t - 0.07, h + 0.04), p.P(t + 0.07, h + 0.04), p.P(x + e * 0.8, h - 0.22), p.P(x + e * 1.1, 0.3)], fill=c)
    for x, z, r_ in ((0.25, 1.6, 0.05), (1.45, 1.75, 0.09), (2.9, 1.9, 0.06), (3.3, 1.45, 0.04), (4.85, 1.7, 0.08)):
        p.d.ellipse([*p.P(x - r_, z + r_), *p.P(x + r_, z - r_)], fill=(255, 204, 122))
    r['italiens034-salle'] = p.fini()
    return r


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens034-' + nom)


def store(F, s0, s1, zm, zb, D, teinte_toile, joue):
    """Toile inclinée et profonde, retombée et joues."""
    u0, u1, v0, v1 = F.R.uv('italiens034-' + teinte_toile, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(s0, D, zb), F.q(s1, D, zb), F.q(s1, 0.08, zm), F.q(s0, 0.08, zm)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    a(F, s0, s1, zb - 0.38, zb, D, 'vert')
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, 0.08, zm), F.q(s, D, zb), F.q(s, D, zb - 0.38), F.q(s, 0.08, zb - 0.1)], (F.t[0] * g, F.t[1] * g, 0), joue, 1.0)


def rapide(F, s0, s1, H):
    """Devanture sombre sous deux stores verts profonds ; la borne noire au nom et à la carte, dressée devant à gauche."""
    L = s1 - s0; X = lambda f: s0 + f * L
    a(F, s0, s1, 0.0, 3.5, -0.12, 'sombre')
    a(F, s0, s1, 3.0, H, -0.02, 'pierre')
    F.mur(X(0.2), s1 - 0.1, 0.3, 2.5, -0.113, 'italiens034-salle')
    F.verre(X(0.2), s1 - 0.1, 0.4, 2.5, 0.0, False)
    for f in (0.2, 0.44, 0.63, 0.82, 0.985):
        a(F, X(f) - 0.05, X(f) + 0.05, 0.0, 2.5, 0.06, 'noir')
    a(F, X(0.2), s1, 0.0, 0.4, 0.05, 'noir')
    for f in (0.445, 0.53, 0.615):                                 # la porte double : montants et traverse en métal
        a(F, X(f), X(f) + 0.05, 0.0, 2.3, 0.07, 'metal')
    a(F, X(0.445), X(0.615) + 0.05, 2.24, 2.3, 0.072, 'metal')
    store(F, X(0.17), X(0.585), 3.5, 2.92, 1.35, 'vert', VERT)
    store(F, X(0.6), s1 - 0.03, 3.2, 2.6, 1.2, 'vertc', VERT)
    F.mur(X(0.645), X(0.645) + 1.6, 2.29, 2.49, 1.215, 'italiens034-nom')
    # la borne : bloc noir devant la façade, nom en tête, carte dessous
    F.bloc(s0 + 0.05, s0 + 1.1, 0.0, 0.2, 0.0, 2.9, NOIR, 'fgdh')
    F.mur(s0 + 0.1, s0 + 1.05, 1.98, 2.83, 0.215, 'italiens034-tete')
    F.mur(s0 + 0.1, s0 + 1.05, 0.55, 1.75, 0.215, 'italiens034-carte')


FACADES = {'ita34-rapide': rapide}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita34-rapide': ((0.0, 2.55, -0.05, NOIR), (2.55, 3.45, 0.4, VERT), (3.45, None, 0.02, PIERRE))}
