"""Façades et commerces du lieu `montmartre` (T873, docs/details-montmartre.md, « Façades ») et constructeur du lieu, sur le modèle de `boutiques_capucines.py`.
Deux boulevards, donc quatre rives : 'IN', 'IS' (Italiens), 'MN', 'MS' (Montmartre, tourné de `COUDE` degrés à y `PLI`). Sur chacune, un mur se repère par son `y` de marche,
celui du tableau de `docs/lieux/montmartre-commerces.md` : le y local sur les Italiens, le même chemin déplié après le coude (`marche`).
`MAISONS` : une maison par ligne ; leurs corniches restent celles du relevé (`hauteurs.py`), le rez-de-chaussée et le premier sont en vraie géométrie, croisées à `CREUX` m.
`LISTE` : une ligne par devanture, 9 champs : (rive, y du milieu, façade, clef, nom, métier, rang, teinte, retouches). Le nom y reste vide : enseigne et vitrine propres
viennent des fichiers `numeros/montmartre_<italiens, haussmann ou boulevard>_<numéro>.py` (`docs/lieux/devantures.md`).
`python3 tools/lieux/commun/boutiques_montmartre.py` récrit `style.commerces` ; puis `python3 tools/lieux/lieu.py montmartre`."""
import json, math, os, sys
from types import SimpleNamespace

import numpy as np
from PIL import Image

if __name__ == '__main__': sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map')]

import boutiques as BO
import boutiques_boulevard as BL
import devantures_outils as DO
import facades as FC
import grand_magasin as GM
import hauteurs as HA
import maison_doree as MD
import maisons as MA
import notables_montmartre_est as NE
import notables_montmartre_nord as NO
import notables_montmartre_sud as NS
import numeros
import pieces_vitrine as PV
import prolonge as PG
from boutiques import B
from silhouettes import teinte
from zones_outils import DOS, VERS_SOLEIL

COUDE, PLI = 28.3, 195.0
CS, SN = math.cos(math.radians(COUDE)), math.sin(math.radians(COUDE))
# les nus de façade, repère du lieu, chacun dans le sens de la marche : (x0, y0, x1, y1)
NUS = {'IN': ((-17.8, -2.3, -17.9, 46.9), (-17.8, 71.2, -17.8, 117.4)), 'IS': ((17.35, -7.45, 17.5, 7.3), (17.5, 22.9, 17.6, 52.6), (17.7, 66.4, 17.5, 180.8)),
       'MN': ((-37.8, 162.2, -20.1, 198.0), (-11.2, 215.4, 65.6, 355.3), (65.1, 355.6, 80.9, 384.9)), 'MS': ((17.6, 195.4, 68.4, 288.9), (74.1, 299.4, 114.5, 372.9))}
# (y de fin, genre et dessin de `Maisons.front`, étages au-dessus du rez-de-chaussée) ; deux voisines n'ont jamais le même dessin. PATINE : les maisons (par leur y de fin) à la pierre du
# second ton de la place (facades.py `TON_B`)
MAISONS = {'IN': ((60.0, 'c', 1, 6), (94.5, 'r', 2, 6), (999.0, 'h', 0, 6)),
           'IS': ((15.0, 'r', 2, 6), (37.7, 'l', 1, 6), (60.0, 'h', 0, 6), (84.0, 'r', 2, 6), (102.4, 'a', 1, 5), (118.4, 'h', 0, 5), (158.8, 'l', 1, 5), (999.0, 'h', 0, 5)),
           'MN': ((200.0, 'l', 1, 6), (230.1, 'r', 2, 6), (252.0, 'h', 0, 6), (264.0, 'l', 1, 5), (303.0, 'r', 2, 6), (NO.HOTEL[0], 'h', 0, 5), (NO.HOTEL[1], 'l', 1, 6), (367.4, 'h', 0, 6), (372.9, 'l', 1, 5), (388.0, 'r', 2, 4), (999.0, 'h', 0, 5)),
           'MS': ((224.6, 'h', 0, 5), (243.9, 'l', 1, 6), (254.2, 'r', 2, 5), (274.0, 'h', 0, 6), (299.6, 'l', 1, 5), (318.0, 'r', 2, 5), (332.6, 'h', 0, 5), (350.2, 'l', 1, 4), (358.0, 'r', 2, 4), (365.4, 'c', 1, 4), (382.0, 'h', 0, 5), (999.0, 'r', 2, 4))}
PATINE = {'IN': (94.5,), 'IS': (15.0, 60.0, 102.4, 999.0), 'MN': (252.0, 367.4, 388.0), 'MS': (243.9, 274.0, 318.0, 350.2, 999.0)}
PILASTRES = (('IN', 0.6, 45.6, 5.0),)                                              # siège blanc du 16-18 bd des Italiens : (rive, y0, y1, pas) de ses pilastres, du premier à la corniche
CREUX = 0.36                                                                       # croisées et portes derrière le mur ; `Maisons.front` les met à 0,24 et 0,27 m
# teinte : (devanture, cadre)
T = {'noir': ((24, 24, 25), (58, 58, 60)), 'or': ((22, 20, 18), (190, 154, 84)), 'clair': ((226, 222, 212), (96, 92, 86)), 'beige': ((206, 190, 164), (70, 60, 50)), 'pierre': ((206, 190, 164), (40, 42, 44)), 'gris': ((62, 66, 70), (108, 112, 116))}
ROUGE, MARINE, ROI = (172, 34, 32), (30, 42, 78), (36, 78, 168)
# retouches : c devanture, st store (raye : seconde laize), p piles et bandeau de pierre, porte (place, None sans), bas (allège), pieces, fond, cadre, bouche (vitrines bouchées)
LISTE = [
    # --- boulevard des Italiens, côté sud (aucun commerce vu au nord)
    ('IS', 1.2, 11.0, 'mita13-banque', '', 'banque', 'T', 'gris', dict(bas=0.5, porte=0.15)),
    ('IS', 27.7, 9.0, 'mita11-cafe', '', 'brasserie', 'T', 'or', dict(c=(92, 26, 28), st=ROUGE, pieces=('table1', 'comptoir'), fond='f-bistro')), ('IS', 35.0, 4.4, 'mita11-caviste', '', 'cavistes', 'T', 'or', dict(c=(98, 30, 36), porte=0.85, pieces=('carafes',))),
    ('IS', 47.0, 8.0, 'mita11-boulangerie', '', 'pain', 'T', 'noir', dict(porte=0.5, bas=0.6, pieces=('pains',))), ('IS', 71.4, 8.4, 'mita9-banque', '', 'banque', 'T', 'pierre', dict(p=True, bas=0.75, porte=0.5)),
    ('IS', 97.2, 5.4, 'mita9-restaurant', '', 'tables', 'T', 'pierre', dict(p=True, st=(30, 30, 32), pieces=('comptoir', 'table2'), fond='f-feuilles', porte=0.5)), ('IS', 126.0, 13.6, 'mita5-palissade', '', 'vide', 'T', 'clair', dict(bouche=(112, 176, 164), fond='f-gris')),
    ('IS', 146.0, 24.0, 'mita3-jeux', '', 'jeux', 'T', 'clair', dict(c=(58, 88, 186), cadre=(226, 230, 240), bas=0.2, fond='f-neon', porte=0.5, pieces=('jeux',))), ('IS', 169.8, 20.4, 'mita1-cafe', '', 'brasserie', 'T', 'noir', dict(st=ROUGE, raye=(236, 228, 214), fond='f-mosaique', pieces=('table2', 'comptoir'), porte=0.5)),
    # --- carrefour, puis boulevard Montmartre, côté nord
    ('MN', 180.2, 12.6, 'mhau2-bazar', '', 'bazar', 'T', 'pierre', dict(p=True, bas=0.3, porte=0.5, pieces=('piles1', 'papiers'))),
    ('MN', 213.5, 10.4, 'mon20-rapide1', '', 'tables', 'T', 'noir', dict(bas=0.14, pieces=('table2', 'comptoir'), fond='f-gris', porte=0.5)), ('MN', 226.4, 6.0, 'mon20-rapide2', '', 'grill', 'T', 'noir', dict(st=ROUGE, pieces=('hamburger',), fond='f-gris')),
    ('MN', 233.4, 5.4, 'mon18-rapide', '', 'tables', 'T', 'noir', dict(c=MARINE, st=(34, 58, 138), raye=(230, 230, 226), cadre=(210, 212, 220), pieces=('plateaux', 'comptoir'))), ('MN', 240.2, 6.6, 'mon18-cafe', '', 'cafe', 'T', 'noir', dict(c=(226, 214, 192), fond='f-sable', porte=0.5)),
    ('MN', 288.0, 8.4, 'mon16-livres', '', 'culture', 'T', 'pierre', dict(p=True, st=(36, 54, 144), porte=0.5, pieces=('livres1',))), ('MN', 314.0, 17.0, 'mon14-ferme', '', 'vide', 'T', 'noir', dict(c=(66, 48, 38), fond='f-gris')),
    ('MN', 331.0, 11.6, 'mon12-cafe', '', 'brasserie', 'T', 'noir', dict(c=(28, 42, 36), st=(218, 228, 216), cadre=(92, 112, 100), fond='f-sable', pieces=('comptoir', 'table1'), porte=0.5)), ('MN', 346.4, 7.0, 'mon10-vetements', '', 'vide', 'T', 'gris', dict(bouche=(204, 168, 120), fond='f-gris')),
    ('MN', 380.0, 13.0, 'mon8-bar', '', 'brasserie', 'T', 'noir', dict(st=(32, 32, 34), cadre=(206, 170, 50), fond='f-cave', porte=0.5)),
    # --- boulevard Montmartre, côté sud
    ('MS', 211.0, 12.8, 'mon23-vetements', '', 'homme', 'T', 'clair', dict(bas=0.3, cadre=(150, 146, 138), pieces=('chemise1', 'costume', 'chemise2'))), ('MS', 221.0, 5.4, 'mon23-restaurant', '', 'comptoir-japonais', 'T', 'or', dict(c=(156, 32, 30), pieces=('table2',))),
    ('MS', 232.6, 9.0, 'mon21-banque', '', 'banque', 'T', 'pierre', dict(p=True, bas=0.45, porte=0.15)), ('MS', 240.6, 6.0, 'mon21-rapide', '', 'tables', 'T', 'clair', dict(c=(234, 232, 226), cadre=(172, 40, 36), pieces=('plateaux',), fond='f-blanc', porte=0.5)),
    ('MS', 249.0, 9.4, 'mon19-cafe', '', 'beignets', 'T', 'noir', dict(bas=0.2, cadre=(74, 74, 76), fond='f-orange', porte=0.5, pieces=('beignet1', 'plateaux'))), ('MS', 258.8, 8.2, 'mon17-restaurant', '', 'tables', 'T', 'or', dict(c=(22, 66, 74), st=(26, 86, 94), pieces=('table1', 'comptoir'), fond='f-bistro')),
    ('MS', 265.4, 4.0, 'mon17-tabac', '', 'bazar', 'T', 'noir', dict(c=(150, 40, 34), st=(150, 40, 34), pieces=('papiers',))), ('MS', 270.6, 5.6, 'mon17-japonais', '', 'comptoir-japonais', 'T', 'gris', dict(porte=0.85, pieces=('comptoir',))),
    ('MS', 280.8, 5.6, 'mon15-rapide', '', 'grill', 'T', 'noir', dict(c=(32, 48, 36), cadre=(196, 178, 60), bas=0.2, pieces=('comptoir',), fond='f-vert')), ('MS', 287.2, 6.2, 'mon15-restaurant', '', 'tables', 'T', 'noir', dict(c=(184, 32, 30), st=(178, 30, 28), cadre=(214, 60, 50), pieces=('table2',), fond='f-rouge', porte=0.5)),
    ('MS', 295.0, 8.4, 'mon15-banque', '', 'banque', 'T', 'pierre', dict(p=True, bas=0.8, cadre=(56, 74, 118), porte=0.85)), ('MS', 304.8, 5.2, 'mon13-or', '', 'or', 'T', 'or', dict(c=(44, 40, 36), bas=0.7)),
    ('MS', 327.4, 9.2, 'mon13-boulangerie', '', 'pain', 'T', 'noir', dict(c=(204, 180, 146), bas=0.3, pieces=('pains', 'comptoir'), porte=0.15)), ('MS', 339.95, 5.0, 'mon11-the', '', 'the', 'T', 'noir', dict(c=(46, 46, 52), porte=0.5, pieces=('boites',))),
    ('MS', 346.4, 7.2, 'mon9-wagon', '', 'restaurant', 'T', 'or', dict(c=(24, 32, 68), bas=0.75, porte=0.85)), ('MS', 353.6, 5.4, 'mon9-rapide', '', 'tables', 'T', 'clair', dict(c=(232, 222, 198), st=ROI, pieces=('comptoir', 'plateaux'), fond='f-blanc')),
    ('MS', 375.4, 9.0, 'mon5-maison', '', 'meubles', 'T', 'pierre', dict(p=True, bas=0.16, porte=0.5, pieces=('fauteuil', 'canape')))]
AMBIANCES = (('f-bistro', ('comptoir', 'table1')), ('f-salon', ('table2', 'comptoir')), ('f-feuilles', ('table2', 'comptoir')))
NU = numeros.charger('montmartre'); LISTE, RANGS = NU.appliquer(LISTE, AMBIANCES)
RETOUCHES = {}
for i, (_, _, _, cle, _, metier, rang, tn, o) in zip(RANGS, LISTE):
    RETOUCHES[cle] = o; BO.BOUTIQUES[cle] = B(metier, rang, o.get('c', T[tn][0]), None, i, o.get('porte', (0.5, 0.15, 0.85)[i % 3]), o.get('p', False), o.get('st'), None, o.get('bas', (0.42, 0.3, 0.5)[i % 3]), o.get('cadre', T[tn][1]), o.get('pieces'), o.get('fond'))


def marche(rive, x, y): return y if rive[0] == 'I' else PLI + x * SN + (y - PLI) * CS


def deplier(x, y):
    """(u, t) d'un point du lieu : le long du trottoir et en travers de l'axe, dans la rue droite puis dans la rue tournée."""
    u = PLI + x * SN + (y - PLI) * CS; return (y, x) if y < PLI and u < PLI + 6 else (u, x * CS - (y - PLI) * SN)


def replier(u, t):
    """Le point du lieu à (u, t), le cap du trottoir et celui de la normale vers la rue."""
    if u < PLI: return t, u, math.pi / 2, 0.0 if t < 0 else math.pi
    a = math.radians(90 - COUDE); return t * CS + (u - PLI) * SN, PLI - t * SN + (u - PLI) * CS, a, a - math.pi / 2 if t < 0 else a + math.pi / 2


def rive_de(x0, y0, x1, y1):
    """La rive dont ce front est un nu relevé, quel que soit son sens, None pour une rue de côté ou un pan coupé."""
    return next((r for r, L in NUS.items() for a, b, c, d in L for p, q in (((a, b), (c, d)), ((c, d), (a, b))) if math.dist((x0, y0), p) < 0.12 and math.dist((x1, y1), q) < 0.12), None)


def mur(rive, y):
    """Point du nu de façade d'une rive à `y` de marche, None devant une rue."""
    for a, b, c, d in NUS[rive]:
        u, v = marche(rive, a, b), marche(rive, c, d)
        if u <= y <= v: k = (y - u) / (v - u); return a + (c - a) * k, b + (d - b) * k


def places():
    """`style.commerces` : [[x, y], longueur, clef] dans le repère du lieu, au nu de la façade ; deux voisines ne se recouvrent pas, aucune n'est à cheval sur deux maisons."""
    r = []
    for rive in NUS:
        L = sorted([y - l / 2, y + l / 2, cle] for c_, y, l, cle, *_ in LISTE if c_ == rive)
        for a, b in zip(L, L[1:]):
            if a[1] > b[0] - 0.3: m = (a[1] + b[0]) / 2; a[1], b[0] = m - 0.15, m + 0.15
        for y0, y1, cle in L:
            p = mur(rive, (y0 + y1) / 2); fins = [q[0] for q in MAISONS[rive] if y0 + 0.05 < q[0] < y1 - 0.05]
            if not (p and mur(rive, y0) and mur(rive, y1)): raise SystemExit('%s : pas de façade de y %.1f à %.1f' % (cle, y0, y1))
            if fins: raise SystemExit('%s est à cheval sur deux maisons (y %.1f)' % (cle, fins[0]))
            r.append([[round(p[0], 2), round(p[1], 2)], round(y1 - y0, 2), cle])
    return r


def maisons_de(rive, y0, y1, mesures):
    """Les maisons d'un front qui va de `y0` à `y1` : [(s0, s1, corniche, étages, genre, dessin)] pour `Maisons.front`. `mesures` : [(s0, s1, _, corniche relevée)].
    Un bout de moins de 2,5 m va à sa voisine."""
    L = abs(y1 - y0); r = []; d = min(y0, y1); debut = -999.0
    for fin, genre, dessin, etages in MAISONS[rive]:
        a, b = max(debut, d), min(fin, d + L); debut = fin
        if b - a > 0.05: r.append([a - d, b - d, genre, dessin, etages])
    while len(r) > 1 and r[0][1] - r[0][0] < 2.5: r[1][0] = r[0][0]; del r[0]
    while len(r) > 1 and r[-1][1] - r[-1][0] < 2.5: r[-2][1] = r[-1][1]; del r[-1]
    r[-1][1] = L
    if y1 < y0: r = [[L - b, L - a, *q] for a, b, *q in reversed(r)]
    haut = lambda s: next((h for a, b, _, h in mesures if a <= s <= b), mesures[-1][3])
    return [(a, b, haut((a + b) / 2), max(2, min(n, round((haut((a + b) / 2) - 4.3) / 2.65))), g, q) for a, b, g, q, n in r]


def trous(sa, sb, prises):
    """Les vides de plus de 2,4 m que les commerces d'un front laissent à la maison de `sa` à `sb`."""
    L = [(u, v) for u, v, *_ in sorted(prises) if u < sb - 0.3 and v > sa + 0.3]
    return [(a, b) for a, b in zip([sa, *(v for _, v in L)], [*(u for u, _ in L), sb]) if b - a > 2.4]


class SansConsole:
    """Le relief de pierre d'un front, moins les consoles galbées sous les balcons (16 triangles par croisée) : celles que l'atlas peint au même endroit restent."""
    def __init__(self, P): self.__dict__['P'] = P
    def __getattr__(self, k): return getattr(self.P, k)
    def __setattr__(self, k, v): setattr(self.P, k, v)
    def plan(self, pts, c, vers=None, k=1.0):
        if vers[2] != -0.3 and not (len(pts) == 4 and vers[2] == 0 and pts[0][2] != pts[1][2] and pts[2][2] == pts[3][2]): self.P.plan(pts, c, vers, k)


class Devanture(BL.Devanture):
    """La devanture ordinaire du boulevard, avec un store sans nom (uni ou rayé) et des vitrines bouchées."""
    def store(self, s0, s1, z0, cle, d1):
        c, q, raye = BO.BOUTIQUES[cle]['store'], self.q, RETOUCHES[cle].get('raye'); h, d0 = 0.3, 0.15; z1 = max(2.75 + h, z0 - 0.16 - 0.24 * d1); z0 = max(z0, z1 + 0.12); n = max(3, round((s1 - s0) / 0.55) | 1) if raye else 1
        for k in range(n): u, v = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n; t = raye if k % 2 else c; self.plat(u, v, d0, d1, z0, t, z1=z1); self.pan(u, v, z1 - h, z1, d1, t)
        self.plat(s0, s1, d0, d1, z0 - 0.02, teinte(c, 0.9), False, 1.1, z1=z1 - 0.02); self.E.rel([q(s0, d1 - 0.01, z1 - h), q(s1, d1 - 0.01, z1 - h), q(s1, d1 - 0.01, z1), q(s0, d1 - 0.01, z1)], (-self.n[0], -self.n[1], 0), teinte(c, 0.8))
        for s, g in ((s0, -1), (s1, 1)): self.E.rel([q(s, d0, z0), q(s, d1, z1), q(s, d1, z1 - h)], (self.t[0] * g, self.t[1] * g, 0), c)
        self.E.couverts.append([q(*v, 0)[:2] for v in ((s0, 0), (s0, d1), (s1, d1), (s1, 0))])

    def boutique(self, s0, s1, H, cle, pierre):
        c = RETOUCHES[cle].get('bouche')
        if not c: super().boutique(s0, s1, H, cle, pierre); return
        # vitrines bouchées (travaux, fermé) : panneaux de 2,4 m dans la devanture, porte au milieu, bandeau sans nom
        b = BO.BOUTIQUES[cle]; bois = b['c']; zh = min(3.1, H - 0.8); zf = zh + 0.62; m = (s0 + s1) / 2; fond, sol, mur_, _ = BO.garnir(b); self.porte(m - 0.7, m + 0.7, zh, bois, fond, sol, mur_)
        for a, e in ((s0 + 0.2, m - 0.8), (m + 0.8, s1 - 0.2)):
            n = max(1, round((e - a) / 2.4)); w = (e - a) / n
            for k in range(n): u, v = a + w * k + 0.05, a + w * (k + 1) - 0.05; self.pan(u, v, 0.3, zh, -0.1, teinte(c, (1.0, 0.94)[k % 2])); [self.joue(x, -0.1, 0.1, 0.3, zh, bois, g, 0.8) for x, g in ((u, 1), (v, -1))]
            for k in range(n + 1): self.pan(a + w * k - 0.05, a + w * k + 0.05, 0.3, zh, 0.1, bois)
            self.pan(a - 0.05, e + 0.05, 0.0, 0.3, 0.1, bois); self.plat(a, e, -0.1, 0.1, 0.3, bois)
        for a, e in ((s0, s0 + 0.15), (m - 0.85, m - 0.7), (m + 0.7, m + 0.85), (s1 - 0.15, s1)): self.pan(a, e, 0.0, zh, 0.1, bois)
        for x, g in ((s0, -1), (s1, 1)): self.joue(x, -0.03, 0.14, 0.0, H, bois, g)
        self.pan(s0, s1, zh, zf, 0.14, bois); self.plat(s0, s1, 0.0, 0.14, zh, teinte(bois, 0.7), False); self.bloc(s0, s1, 0.0, 0.24, zf, zf + 0.09, teinte(bois, 1.15), 'fhb'); self.pan(s0, s1, zf + 0.09, H, 0.05, bois)


class Boutiques(BL.Boutiques):
    """Les commerces du lieu (`style.boutiques`), les numéros dessinés un à un (`numeros/`) à la place de la devanture ordinaire."""
    def __init__(self, V, O, liste, passage=False, arcades=(), plus=None):
        super().__init__(V, O, liste, passage, arcades, {**(plus or {}), **NU.images(set(PV.pieces())), **NO.images()}); self.vus = set(); propres = NU.images(set(PV.pieces()))
        for n, (a, bords) in self.images.items():                                  # les grands fonds, vus derrière la glace, à 16 texels par mètre comme les petits
            if n[:2] == 'f-' and a.shape[1] > 100 and n not in propres: self.images[n] = np.pad(np.asarray(Image.fromarray(a[2:-2, 2:-2]).resize((56, 37), Image.BOX)), ((2, 2), (2, 2), (0, 0)), 'edge'), bords
        for self.h in range(96, 1040, 8):
            try: self.cases = BO.ranger({'|' + n: (a.shape[1], a.shape[0]) for n, (a, _) in self.images.items()}, BO.L_FEUILLE, self.h); break
            except ValueError: pass

    def poser(self, g, vides, pierre):
        x0, y0, x1, y1, nx, ny = g; F = Devanture(self.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self); G = BL.Devanture(GM.Etal(self.loin, self.E[-1].O), (x0, y0), (x1, y1), self)
        for s0, s1, h, cle in vides:
            b = BO.BOUTIQUES[cle]; self.vus.add(cle)
            if cle in NU.facades: NU.facades[cle](F, s0, s1, h); DO.loin(G, s0, s1, h, NU.loin[cle]); continue
            F.boutique(s0, s1, h, cle, pierre); bas = RETOUCHES[cle].get('bouche', (92, 76, 58))
            G.pan(s0, s1, 0.0, 2.8, -0.05, bas); G.pan(s0, s1, 2.8, 3.46, 0.02, b['store'] or b['c']); G.pan(s0, s1, 3.46, h, 0.0, BO.PIERRE if b['pierre'] else b['c'])

    def rendre(self, nom, fondu=True):
        absents = sorted({q[-1] for q in self.places} - self.vus)
        if absents: raise SystemExit('commerces sans façade à moins de 2 m (non posés) : ' + ', '.join(absents))
        M, T_, m = super().rendre(nom, fondu); return [q for q in M if q['m'].tri()], T_, m


# --- T939 : arbres et vie. Tout est en (u, t) : u le long du trottoir (`marche`), t en travers de l'axe, négatif au nord ; le boulevard Montmartre est tourné de `COUDE`.
# décalage de chaque tronc le long du trottoir (u du relevé : décalage) : 2 m au plus, sauf 332,5 (2,65 m), que tiennent deux noms du 12 et du 14
DECALES = {
    'IS': {45.4: -1.1, 132.2: 0.3, 167.7: 1.2},
    'MN': {215.8: 0.4, 327.6: -1.4, 332.5: -2.65, 346.2: -1.1, 351.8: -1.3, 377.3: 1.0},
    'MS': {209.4: -0.7, 220.6: -1.8, 227.4: -0.5, 265.0: -1.4, 271.0: 1.6, 280.7: 0.8, 287.2: -1.9, 331.6: -0.5, 345.8: -1.7, 352.8: -0.4, 362.7: 1.6, 372.2: 0.5}}
# réverbères du boulevard Montmartre, entre deux troncs et devant aucun nom : le pas ordinaire (`le_long`) ne connaît que la rue droite
LAMPES = {-11.3: (219.4, 246.4, 275.8, 302.0, 322.2, 355.4, 373.0), 8.0: (248.2, 276.4, 310.6, 338.2, 357.6, 377.0)}
# terrasses des cafés : rive, nu de la devanture au sol, de u0 à u1, distance de la première table au nu, couleur des chaises (None : le bois du modèle)
ROUGE_CHAISE, ORANGE_CHAISE = (176, 34, 30), (222, 98, 32)
DOREE = (-18.0, -38.3), (-18.0, -20.5)                                                  # T1321 : la façade de la Maison dorée, dessinée par `capucines` : son noyau s'arrête ici aussi sous la corniche
TERRASSES = [('IS', 17.3, 23.4, 32.0, 0.8, ROUGE_CHAISE), ('MN', -17.9, 252.4, 263.6, 0.8, ROUGE_CHAISE), ('MN', -18.2, 327.2, 334.8, 1.0, None), ('MS', 15.4, 244.6, 253.4, 0.8, ORANGE_CHAISE),
             ('MS', 15.4, 254.9, 262.7, 0.8, None), ('MS', 15.4, 337.6, 342.4, 0.8, None), ('MS', 15.4, 344.4, 350.0, 0.8, None), ('MS', 15.4, 351.2, 355.8, 0.8, None)]
# mobilier du relevé de la Ville et d'OpenStreetMap : pièce, u, t (glissé d'un mètre et demi au plus). Le kiosque du 23 (217 au relevé) est posé devant le 21, sans enseigne : à sa place, il cachait Le Phénix
RELEVE = [('abri', 104.7, -10.8), ('abri', 158.2, 9.7), ('abri', 250.6, -10.6), ('kiosque', 41.4, 11.0), ('kiosque', 230.8, 8.9), ('colonne', 89.0, -10.4), ('colonne', 301.6, 8.0), ('colonne', 357.9, -11.5)]
# (x, y) des deux trottoirs sud du boulevard des Italiens, de part et d'autre de la rue de Marivaux, suivant les bordures de la Ville : elles restent ouvertes au fond de la rue et la chaussée débordait par là jusqu'à 2,5 m des murs, arbres compris
TROTTOIRS = [[(8.2, -30.0), (8.2, 11.4), (8.8, 13.7), (10.4, 15.3), (12.5, 15.6), (13.0, 15.4), (20.4, 12.7), (35.1, 4.2), (35.1, -30.0)],
             [(8.2, 25.5), (8.2, 53.9), (9.1, 57.0), (11.3, 59.3), (13.9, 59.9), (16.8, 59.0), (60.5, 33.8), (31.1, 11.0), (24.1, 15.0), (15.2, 20.1), (9.3, 23.6), (8.6, 24.2)]]
BANCS = [(258.6, -10.6), (375.0, 8.1)]
# T945 : trois bancs que le relevé ne porte pas, là où il laisse 180 m de trottoir sans siège ; à 15 m près le long, au premier endroit libre
BANCS_PLUS = [(107.0, 8.6), (138.0, -8.6), (212.0, 8.6)]


def construire(nom, fiche):
    """Constructeur du lieu (`paquet.constructeur`)."""
    import brouillon as BR

    class Lieu(BR.Brouillon):
        def __init__(self, *a):
            super().__init__(*a); FA = self.FA; nue = FA.rangee; self.mesures, self.faits = {}, set()
            self.nord, self.sud = NO.Nord(self, mur('MN', 338.0)), NS.Notables(self); self.est = NE.Est(self)      # T925 : l'hôtel, le passage Jouffroy et le musée de cire ; T926 : théâtre des Variétés et passage des Panoramas

            def rangee(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes=(0, 0), maisons=None, toit=FC.TOIT):
                """Les maisons de `MAISONS` sur les nus relevés des deux boulevards ; les rues de côté et les pans coupés restent au dessin ordinaire."""
                g = (x0, y0, x1, y1); rive = rive_de(*g)
                if not rive: return nue(x0, y0, x1, y1, nx, ny, genre, relief if self.pres(*g) else min(relief, 1), graine, coupes, maisons, toit)
                self.faits.add(g); tenu = FA.variantes, FA.sobre, FA.perces, FA.leger, FA.P, FA.vitrines, FA.propres; FA.vitrines = sorted([*FA.vitrines, *self.sud.prises(g)]); FA.lucarnes = False; avant = [m.n() for m in HA.mailles(FA)]; m = maisons_de(rive, marche(rive, x0, y0), marche(rive, x1, y1), self.mesures[g])
                propres, pieds, FA.vitrines, siens = self.nord.prendre(rive, marche(rive, x0, y0), m, FA.vitrines); FA.propres = {*tenu[6], *propres}    # T925 : l'hôtel et ses deux entrées
                libres = [(a, b, im) for im, (sa, sb, *_) in enumerate(m) if im not in propres for a, b in trous(sa, sb, [*FA.vitrines, *pieds])]; FA.variantes, FA.sobre, FA.perces, FA.leger, FA.P, FA.vitrines = True, True, 1, True, SansConsole(FA.P), sorted([*FA.vitrines, *libres, *pieds])
                FA.front(x0, y0, x1, y1, nx, ny, m, max(toit, 7.5), graine, coupes, True); FA.variantes, FA.sobre, FA.perces, FA.leger, FA.P, FA.vitrines, FA.propres = tenu; FA.lucarnes = True
                murs = m; hauts = {(u, v): h for u, v, h, _ in FA.vides}; FA.vides = [v for v in FA.vides if type(v[3]) is str] + [(u, v, FC.H_VIT, cle) for u, v, cle in siens]
                for im in {q[2] for q in libres}: self.rez(g, nx, ny, [(a, b, hauts[a, b]) for a, b, k in libres if k == im], m[im][5], im + graine)
                for m, n0 in zip(HA.mailles(FA), avant):                               # croisées et portes reculées de `CREUX`
                    P = m.a['position']
                    for v in range(n0, m.n()):
                        if P[3 * v + 1] < 10.5 and -0.275 < (d := (P[3 * v] - x0) * nx + (-P[3 * v + 2] - y0) * ny) < -0.235: P[3 * v] -= nx * (CREUX + d); P[3 * v + 2] += ny * (CREUX + d)
                if (rasant := nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1]) < 0.35:       # soleil rasant ou derrière : le mur fait de l'ombre à ses tableaux, éclairés comme lui
                    N, P = FA.P.a['normal'], FA.P.a['position']
                    for v in range(avant[[m is FA.P for m in HA.mailles(FA)].index(True)], FA.P.n()):
                        if abs(N[3 * v + 1]) < 0.1 and abs(N[3 * v] * nx - N[3 * v + 2] * ny) < 0.1 and N[3 * v] * VERS_SOLEIL[0] - N[3 * v + 2] * VERS_SOLEIL[1] > max(rasant, 0.0): N[3 * v], N[3 * v + 1], N[3 * v + 2] = nx, 0.0, -ny
                self.patiner(rive, avant); self.sud.batir(g, avant); self.est.front(g, avant, marche(rive, x0, y0), murs, FA.vitrines)      # T927
                if propres: self.nord.batir(g, nx, ny, hauts[pieds[0][:2]])
                for _, a, b, pas in (q for q in PILASTRES if q[0] == rive):
                    for k in range(round((b - a) / pas) + 1): self.pilastre(rive, a + k * (b - a) / round((b - a) / pas), g, nx, ny)
            FA.rangee = rangee

        @staticmethod
        def pres(x0, y0, x1, y1):
            """Vrai si le milieu d'un front de côté est à moins de 30 m de l'axe d'un des deux boulevards."""
            x, y = (x0 + x1) / 2, (y0 + y1) / 2; return abs(x) < 30 and y < PLI or abs(x * CS - (y - PLI) * SN) < 30 and y >= PLI

        def rez(self, g, nx, ny, vides, dessin, k):
            """Le rez-de-chaussée d'une maison là où le relevé n'a pas de commerce : la porte au milieu du plus long vide, des baies à `CREUX` m, d'un dessin par maison."""
            FA = self.FA; x0, y0, x1, y1 = g; L = math.hypot(x1 - x0, y1 - y0); t = ((x1 - x0) / L, (y1 - y0) / L); p = lambda s, d, z: (x0 + t[0] * s + nx * d, y0 + t[1] * s + ny * d, z); c = (222, 210, 186)
            M = FA.soleil if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > DOS else FA.dos; image = lambda a, b, z0, z1, u, w, v, h: M.face([p(a, -CREUX, z0), p(b, -CREUX, z0), p(b, -CREUX, z1), p(a, -CREUX, z1)], (nx, ny, 0), uv=[(q / MA.AL, r / MA.AH) for q, r in ((u, v), (u + w, v), (u + w, v + h), (u, v + h))])
            grand = max(vides, key=lambda q: q[1] - q[0]); pas, demi, zb, zt = ((2.5, 0.58, 1.1, 3.2), (3.3, 1.1, 0.7, 3.3), (2.8, 0.66, 0.5, 3.3))[dessin]
            pied = MA.Z_PIED if FA.salete else MA.Z_REFEND                          # T1296 : ces murs aussi ont le pied éclaboussé
            for a, b, haut in vides:
                n = max(1, round((b - a) / pas)); w = (b - a) / n; porte = n // 2 if (a, b, haut) == grand else -1; bords = [a]
                for j in range(n):
                    s = a + (j + 0.5) * w; d, z0, z1 = (1.0, 0.0, 3.3) if j == porte else (min(demi, w / 2 - 0.3), zb, zt); u, v = s - d, s + d; bords += [u, v]
                    if j == porte: image(u, v, 0.0, z1, (6 + k % 2) * MA.L_VITRINE + 0.02, MA.L_VITRINE - 0.04, MA.Z_VITRINE, MA.H_VITRINE - 0.02); FA.P.plan([p(u - 0.15, 0.14, 0.17), p(v + 0.15, 0.14, 0.17), p(v + 0.15, -0.1, 0.17), p(u - 0.15, -0.1, 0.17)], (176, 170, 158), (0, 0, 1)); FA.P.plan([p(u - 0.15, 0.14, 0), p(v + 0.15, 0.14, 0), p(v + 0.15, 0.14, 0.17), p(u - 0.15, 0.14, 0.17)], (176, 170, 158), (nx, ny, 0), 0.9)
                    elif dessin == 1:                                              # baie de bureaux : glace sombre, le ciel reflété en haut, un meneau et une traverse clairs
                        zi = z0 + (z1 - z0) * (0.36, 0.5, 0.43)[j % 3]
                        for q, r, e in ((z0, zi, (50, 56, 62)), (zi, z1, (92, 108, 124))): FA.F.plan([p(u, -CREUX, q), p(v, -CREUX, q), p(v, -CREUX, r), p(u, -CREUX, r)], e, (nx, ny, 0), 0.94 + 0.06 * (j * 2 % 3))
                        for e, f, q, r in ((s - 0.045, s + 0.045, z0, z1), (u, v, z1 - 0.66, z1 - 0.57)): FA.F.plan([p(e, 0.03 - CREUX, q), p(f, 0.03 - CREUX, q), p(f, 0.03 - CREUX, r), p(e, 0.03 - CREUX, r)], (196, 194, 186), (nx, ny, 0))
                    else: image(u, v, z0, z1, (j * 5 + k) % 17 * MA.L_CROISEE + 0.02, MA.L_CROISEE - 0.04, MA.Z_CROISEE + 0.01, 1.98)
                    for e, q, f in ((u, 1, 0.6), (v, -1, 0.95)): FA.P.plan([p(e, -CREUX, z0), p(e, 0, z0), p(e, 0, z1), p(e, -CREUX, z1)], c, (t[0] * q, t[1] * q, 0), f)
                    FA.P.plan([p(u, -CREUX, z1), p(v, -CREUX, z1), p(v, 0, z1), p(u, 0, z1)], c, (0, 0, -1), 0.5)
                    if j != porte: FA.P.plan([p(u, -CREUX, z0), p(v, -CREUX, z0), p(v, 0, z0), p(u, 0, z0)], c, (0, 0, 1)); FA.mur_nu(u, v, 0.0, z0, pied)
                    FA.mur_nu(u, v, z1, haut)
                bords.append(b)
                for u, v in zip(bords[::2], bords[1::2]): FA.mur_nu(u, v, 0.0, haut, pied)

        def pilastre(self, rive, y, g, nx, ny):
            """Pilastre blanc de 0,9 m sur 0,28 m de saillie, du premier étage à la corniche ; rien si `y` n'est pas sur ce front."""
            u, v = sorted((marche(rive, *g[:2]), marche(rive, *g[2:])))
            if not u + 0.5 < y < v - 0.5: return
            x, z = mur(rive, y); t = (-ny, nx); h = self.mesures[g][0][3] - 0.7; p = lambda s, d, e: (x + t[0] * s + nx * d, z + t[1] * s + ny * d, e); c = (238, 236, 230)
            self.FA.P.plan([p(-0.45, 0.28, 4.6), p(0.45, 0.28, 4.6), p(0.45, 0.28, h), p(-0.45, 0.28, h)], c, (nx, ny, 0))
            for s, k in ((-0.45, -1), (0.45, 1)): self.FA.P.plan([p(s, 0, 4.6), p(s, 0.28, 4.6), p(s, 0.28, h), p(s, 0, h)], c, (t[0] * k, t[1] * k, 0), 0.86)
            self.FA.P.plan([p(-0.45, 0, 4.6), p(0.45, 0, 4.6), p(0.45, 0.28, 4.6), p(-0.45, 0.28, 4.6)], c, (0, 0, -1), 0.7)

        def patiner(self, rive, avant):
            """Les maisons de `PATINE` passent aux mailles du second ton (aucun programme de plus), leurs reliefs de pierre à la même teinte."""
            FA, bornes = self.FA, [(max([q[0] for q in MAISONS[rive] if q[0] < e], default=-99.0), e) for e in PATINE[rive]]; dans = lambda x, y: any(a < marche(rive, x, y) < b for a, b in bornes)
            for m, but, n0 in zip((FA.soleil, FA.dos), (FA.soleil_b, FA.dos_b), avant):
                P = m.a['position']; reste, sort = [], []
                for k in range(0, len(m.idx), 3): t = m.idx[k:k + 3]; (sort if min(t) >= n0 and dans(sum(P[3 * i] for i in t) / 3, -sum(P[3 * i + 2] for i in t) / 3) else reste).extend(t)
                vus = {}; tailles = {c: len(v) // m.n() for c, v in m.a.items()}
                for i in sort:
                    if i not in vus: vus[i] = but.n(); [but.a[c].extend(m.a[c][i * k:i * k + k]) for c, k in tailles.items()]
                    but.idx.append(vus[i])
                garde = sorted(set(reste)); rang = {i: j for j, i in enumerate(garde)}; m.a.update({c: [x for i in garde for x in m.a[c][i * k:i * k + k]] for c, k in tailles.items()}); m.idx[:] = [rang[i] for i in reste]
            m = FA.P; P, C = m.a['position'], m.a['color']; k = len(C) // m.n()
            for v in range(avant[6], m.n()):
                if dans(P[3 * v], -P[3 * v + 2]): C[k * v:k * v + 3] = [c * q for c, q in zip(C[k * v:k * v + 3], FC.TON_B)]

        def immeubles_pierre(self):
            """T945 : au bout est, le boulevard Poissonnière en façades plates, tant que son lieu est fermé (`style.prolonge`)."""
            super().immeubles_pierre()
            if 'prolonge' in self.st: PG.facades(self, self.st['prolonge'])

        def nappe(self, sol, xs, rangs, eaux):
            super().nappe(sol, xs, rangs, eaux)
            if self.Fe.cote == 0:                                              # `sols_plus` [x0, y0, x1, y1, u, v] : du sol hors du cadre de la feuille, à la teinte du point (u, v)
                for x0, y0, x1, y1, u, v in self.st.get('sols_plus', []): sol.face([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], (0, 0, 1), uv=[self.Fe.uv(u, v)] * 4)

        def arbres(self):
            super().arbres()
            if 'prolonge' in self.st: PG.sol(self, self.st['prolonge']); PG.arbres(self, self.st['prolonge'])

        def tenir_chaussee(self):
            """T939 : `TROTTOIRS` rendus à la marche."""
            super().tenir_chaussee(); self.p.chaussee = self.p.chaussee & ~self.p.masque(TROTTOIRS)

        def arbres_releve(self, x0, x1, y0, y1):
            """T939 : le tronc décalé le long du trottoir selon `DECALES`."""
            faits, garde, L = set(), self.d['ville']['arbres'], []
            for a in garde:
                (x, y), (u, t) = a['p'], deplier(*a['p']); rive = ('I' if u < PLI else 'M') + ('N' if t < 0 else 'S')
                k = next((k for k in DECALES.get(rive, ()) if abs(k - u) < 0.3 and 7 < abs(t) < 13), None)
                if k is not None and x0 <= x <= x1 and y0 <= y <= y1: faits.add((rive, k)); a = {**a, 'p': list(replier(u + DECALES[rive][k], t)[:2])}
                L.append(a)
            if absents := {(r, k) for r in DECALES for k in DECALES[r]} - faits: raise SystemExit('arbres décalés absents du relevé : %s' % sorted(absents))
            self.d['ville']['arbres'] = L
            try: super().arbres_releve(x0, x1, y0, y1)
            finally: self.d['ville']['arbres'] = garde

        def le_long(self, pas, retrait, *a, **k):
            """T939 : aux réverbères de la rue droite s'ajoutent ceux de `LAMPES`."""
            r = super().le_long(pas, retrait, *a, **k)
            if (pas, retrait) != (26.0, 0.9): return r
            return r + [(x, y, cap, math.cos(n), math.sin(n)) for t in LAMPES for x, y, cap, n in (replier(u, t) for u in LAMPES[t])]

        def meubler_rue(self):
            """T939 : le mobilier du relevé d'abord, puis la rue ordinaire, qui pose les terrasses (`BO.tables`, chaises en vrais sièges) puis le reste dans ce qui est libre."""
            import boutiques_capucines as BC                                       # ici seulement : le module charge les numéros de `capucines`, dont la liste de ce lieu n'a que faire
            for u, t in BANCS:
                n = len(self.mobilier); x, y, _, h = replier(u, t); self.banc_simple(x, y, h + math.pi)
                if len(self.mobilier) == n: raise SystemExit('banc sans place : (%.1f ; %.1f)' % (u, t))
            for u, t in BANCS_PLUS:
                n = len(self.mobilier)
                for du in sorted((k / 2 for k in range(-30, 31)), key=abs):
                    for dt in (0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.0, 2.5):
                        x, y, _, h = replier(u + du, t + dt); self.banc_simple(x, y, h + math.pi)
                        if len(self.mobilier) > n: break
                    if len(self.mobilier) > n: print('  banc : (%.1f ; %.1f)' % self.rl.jeu(x, y)); break
                else: raise SystemExit('banc sans place : (%.1f ; %.1f)' % (u, t))
            for nom, u, t in RELEVE:
                pts, ray = ([-1.2, 0.0, 1.2], 0.75) if nom == 'abri' else ([0.0], {'kiosque': 1.6, 'colonne': 0.9}[nom])
                libre = lambda a, b: all(self.ok(*replier(a + v, b)[:2], ray, bord=0.1) for v in pts) and self.p.lire(self.p.jouable, *replier(a, b)[:2])
                q = next(((u + du, t + dt) for du in (0, 0.5, -0.5, 1, -1, 1.5, -1.5) for dt in (0, 0.4, -0.4, 0.8, -0.8) if libre(u + du, t + dt)), None)
                if not q: raise SystemExit('%s sans place : (%.1f ; %.1f)' % (nom, u, t))
                x, y, cap, _ = replier(*q); F, s, m = self.boite(cap - math.pi / 2)(x, y)
                if nom == 'abri': BC.abri(F, s, m, 0.0, 0.0, 1 if t < 0 else -1)
                else: getattr(BR.rue(F, s, m), nom)(0.0, 0.0)
                self.pris += [(*replier(q[0] + v, q[1])[:2], ray) for v in pts]; self.ombre(x, y, 0.7, 1.7 if nom == 'abri' else 0.7, 2.4, 0.5)
            for rive, nu, u0, u1, d, _ in TERRASSES: x, y, _, h = replier((u0 + u1) / 2, nu); self.BO.tables.append((x, y, math.cos(h), math.sin(h), u1 - u0, (d,)))
            super().meubler_rue()
            for x, _, y, h, *_ in np.reshape(self.poses.get('chaise', []), (-1, 5)):   # assise et dossier de couleur, posés sur la chaise du modèle
                u, t = deplier(x, -y); c = next((c for _, nu, u0, u1, _, c in TERRASSES if c and u0 < u < u1 and abs(t - nu) < 2), None)
                if c: R = self.boite(h)(x, -y)[0]; R.bloc(-0.2, -0.2, 0.2, 0.2, 0.45, 0.475, c, 'h'); R.bloc(-0.265, -0.2, -0.235, 0.2, 0.52, 0.87, c, 'eo')

        def rendre(self):
            moi, garde = self, BR.HA
            def mesurer(bat, g, m): r = HA.maisons(bat, g, m); moi.mesures[tuple(g[:4])] = r; return r
            def etirer(M, avant, g, R, plat):
                if tuple(g[:4]) in moi.faits: return
                HA.etirer(M, avant, g, R, plat); moi.est.cote(tuple(g[:4]), avant, lambda s: next((h for a, b, _, h in R if a <= s <= b), R[-1][3]))      # T927 : les flancs de l'opéra, à la hauteur du relevé
            BR.HA = SimpleNamespace(corniche=lambda bat, q: moi.nord.noyau(bat, q) or (MD.CORNICHE if all(any(math.dist(p[:2], a) < 1.0 for p in bat.p.immeubles[q][0]) for a in DOREE) else HA.corniche(bat, q)), maisons=mesurer, mailles=HA.mailles, etirer=etirer)
            try: r = super().rendre()
            finally: BR.HA = garde
            self.nord.verifier(); self.sud.verifier(); self.est.verifier(); n = sum(map(len, NUS.values()))
            if len(self.faits) != n: raise SystemExit('%d fronts de boulevard dessinés sur %d : NUS ne suit plus le relevé' % (len(self.faits), n))
            if 'prolonge' in self.st: PG.ceder(self, self.st['prolonge'], r[2])
            return r

        def _matieres(self, mailles, textures, mats, copies):
            F = self.F                                                             # le relief des devantures et les volumes dans les blocs du mobilier : autant d'appels de moins
            for m in (self.V, self.BO.V):
                if m is not F: n = F.n(); F.idx += [i + n for i in m.idx]; [v.extend(m.a[k]) for k, v in F.a.items()]; m.idx, m.a = [], {k: [] for k in m.a}
            return super()._matieres(mailles, textures, mats, copies)

    f = os.path.join(BR.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    if fiche['paquet']['style'].get('commerces') != places(): raise SystemExit('la fiche ne suit plus la liste des commerces : python3 tools/lieux/commun/boutiques_montmartre.py, puis relancer')
    return Lieu(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


if __name__ == '__main__':
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'montmartre', 'fiche.json'); d = json.load(open(f, encoding='utf-8')); st = d['paquet']['style']
    st['commerces'] = places(); json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); open(f, 'a').write('\n'); print('%d devantures dans %s' % (len(st['commerces']), f))
