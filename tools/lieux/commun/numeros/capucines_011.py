"""11, boulevard des Capucines (lieu `capucines`, T863). `qui_est_la.py` : Maty, bijouterie (OpenStreetMap d'octobre 2026) ; `commerces.md` le nomme « Mati ».
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement. Mètres depuis le bord gauche vu de la rue (le côté opposé à l'angle) et depuis le trottoir.

Mati (`cap11-bijouterie`)
  police : « MATI » en capitales fines sans empattement, blanc argenté, très espacées, environ 30 % de la hauteur de l'imposte, au milieu de chaque grande imposte ; aucune ligne secondaire, rien sur la frise
  couleurs : bois laqué noir, or (cadres, arcs, guirlandes), impostes de verre aux reflets brun-olive
  forme en gros : trois travées entre des piles noires à pendeloques d'or ; en haut une imposte encadrée d'or par travée, sous elle une frise noire, puis des vitrines à arcs dorés (une grande arche entre deux petites)
  enseigne sur la rue : aucune
  signes distinctifs : les arcs dorés, les guirlandes d'or, une affiche noire à montre dans la vitre de droite (son nom de marque n'est pas repris)"""
import numpy as np

import boutiques as BO
from devantures_outils import Panneau
from zones_outils import SLAB_H

LIEU = 'capucines'
CLE = 'cap11-bijouterie'
NOIR, NOIR2, OR = (19, 15, 11), (40, 35, 29), (206, 168, 88)        # bois laqué noir, sa moulure claire, l'or
OR3 = (240, 210, 136)                                              # l'or clair des arcs
OR2, ARGENT, VERRE = (150, 118, 58), (240, 240, 234), (84, 78, 60)  # or dans l'ombre, lettres, reflet des impostes
PILE, BAIE = 0.46, 4.946666666666666                                 # largeur d'une pile et d'une travée entre deux piles (16,4 m en tout)
ZF, ZI, ZH = 2.40, 2.66, 3.46                                       # bas de la frise, de l'imposte, de la corniche
ZA = 1.70                                                           # naissance des arcs

# capitales fines sans empattement, case de 1 de haut : (avance, chemins)
FINES = {
    'M': (1.0, [[(0, 0), (0.08, 1), (0.5, 0.2), (0.92, 1), (1.0, 0)]]),
    'A': (0.86, [[(0, 0), (0.43, 1), (0.86, 0)], [(0.15, 0.33), (0.71, 0.33)]]),
    'T': (0.74, [[(0, 0.97), (0.74, 0.97)], [(0.37, 0.97), (0.37, 0)]]),
    'I': (0.08, [[(0.04, 0), (0.04, 1)]])}


def nom(t, x0, x1, z, h, c, esp=0.95):
    """« MATI » de `x0` à `x1`, pied en `z`."""
    L = sum(FINES[q][0] + esp for q in 'MATI') - esp; kx = (x1 - x0) / L; x = x0
    for q in 'MATI':
        a, T = FINES[q]
        for Q in T: t.d.line([t.P(x + u * kx, z + v * h) for u, v in Q], fill=c, width=max(1, round(0.11 * h * t.k)))
        x += (a + esp) * kx


def images():
    """Le haut d'une travée (la même plaque pour les trois), la pile, l'affiche."""
    r = {}; t = Panneau(BAIE, ZH - ZA, 40, NOIR)                      # une seule plaque par travée, des arcs à la corniche : imposte, frise, arcs
    zi, zf, h = ZI - ZA, ZF - ZA, ZH - ZA
    t.rect(0.02, zi + 0.02, BAIE - 0.02, h - 0.02, OR); t.rect(0.07, zi + 0.07, BAIE - 0.07, h - 0.07, VERRE)
    g = np.random.default_rng(11)                                    # les reflets du feuillage, en taches
    for k in range(9):
        x, z = g.uniform(0.09, 1.0), zi + g.uniform(0.09, h - zi - 0.2); x = BAIE - 0.22 - x if k % 2 else x   # loin des lettres
        t.rect(x, z, x + g.uniform(0.08, 0.22), z + g.uniform(0.05, 0.1), ((74, 70, 50), (116, 106, 76), (134, 124, 90))[k % 3])
    for x in (0.52, 0.95, BAIE - 0.95, BAIE - 0.52): t.rect(x - 0.022, zi + 0.07, x + 0.022, h - 0.07, OR)
    for c, d in (((34, 32, 24), 0.02), (ARGENT, 0.0)): nom(t, BAIE / 2 - 0.9 + d, BAIE / 2 + 0.9 + d, zi + 0.28 - d, 0.24, c)
    t.rect(0, zi - 0.05, BAIE, zi, OR2); t.rect(0, zf, BAIE, zf + 0.04, OR)
    Q = [(0.1 + (BAIE - 0.2) * i / 90, zf + 0.17 - 0.07 * abs(np.sin(i / 90 * 8 * np.pi))) for i in range(91)]  # guirlandes d'or en feston
    t.d.line([t.P(*q) for q in Q], fill=OR, width=round(0.03 * t.k))
    # les arcs des vitrines : une grande arche surbaissée entre deux petites, plus basses, sur le reflet de la glace
    for x0, x1, m in ((0.08, 1.05, 0.66), (1.13, BAIE - 1.13, 0.93), (BAIE - 1.05, BAIE - 0.08, 0.66)):
        Q = [((x0 + x1) / 2 - (x1 - x0) / 2 * np.cos(i * np.pi / 24), (zf - 0.05) * m * np.sin(i * np.pi / 24) ** 0.55) for i in range(25)]
        t.d.polygon([t.P(*q) for q in Q], fill=(68, 70, 70)); t.d.line([t.P(*q) for q in Q], fill=OR3, width=round(0.14 * t.k))
        t.d.line([t.P((x0 + x1) / 2, 0), t.P((x0 + x1) / 2, (zf - 0.05) * m)], fill=OR, width=round(0.035 * t.k))
    t.rect(0, zf - 0.04, BAIE, zf, OR); r['cap011-travee'] = t.fini()
    p = Panneau(PILE, ZH, 22, NOIR); p.rect(0.04, 0, 0.065, ZH, NOIR2); p.rect(PILE - 0.065, 0, PILE - 0.04, ZH, NOIR2)
    p.rect(0.09, 0.1, PILE - 0.09, 0.5, OR2); p.rect(0.12, 0.13, PILE - 0.12, 0.47, NOIR)
    for z, l in ((2.34, 0.13), (2.19, 0.07), (2.05, 0.09), (1.9, 0.06), (1.76, 0.07), (1.63, 0.04)): p.d.ellipse([*p.P(PILE / 2 - l / 2 - 0.02, z + 0.06), *p.P(PILE / 2 + l / 2 + 0.02, z - 0.06)], fill=OR)
    p.rect(0.04, 2.44, PILE - 0.04, 2.52, OR); p.rect(0.08, 2.95, PILE - 0.08, 3.35, OR2); p.rect(0.11, 2.98, PILE - 0.11, 3.32, NOIR); p.rect(0.19, 3.05, PILE - 0.19, 3.25, OR)
    r['cap011-pile'] = p.fini()
    m = Panneau(0.8, 0.96, 22, (20, 20, 22)); m.d.ellipse([*m.P(0.17, 0.66), *m.P(0.63, 0.2)], fill=(214, 214, 210)); m.d.ellipse([*m.P(0.25, 0.58), *m.P(0.55, 0.28)], fill=(52, 54, 60))
    m.rect(0.31, 0.66, 0.49, 0.74, (150, 150, 148)); m.rect(0.31, 0.11, 0.49, 0.2, (150, 150, 148)); m.rect(0.19, 0.82, 0.61, 0.86, (224, 224, 220)); r['cap011-affiche'] = m.fini()
    return r


def mati(F, s0, s1, H):
    """Bois laqué noir et or : trois travées (piles, imposte au nom, frise, vitrines à arcs) ; derrière la glace, la boutique ordinaire, inchangée."""
    b = BO.BOUTIQUES[CLE]; fond, sol, mur, P = BO.garnir(b); prof, zs, zh = BO.PROF[b['rang']], b['bas'], ZF + 0.06
    i0, i1, lp = s0 + 0.2, s1 - 0.2, 1.3; p0 = i0 + (i1 - i0 - lp) * b['porte']; k = b['rang0']; k0 = 0
    F.porte(p0, p0 + lp, zh, NOIR, fond, sol, mur)
    for x, y in ((i0, p0 - 0.1), (p0 + lp + 0.1, i1)):
        F.boite(x, y, zs, zh, prof, fond, sol, mur); F.verre(x, y, zs, zh, 0.0, False, prof); k0 = F.etaler(x, y, zs, prof, P, b['rang'], k0)
        F.pan(x, y, 0.0, zs, 0.08, NOIR); F.plat(x, y, 0.0, 0.08, zs, OR)
    pas = BAIE + PILE; l = (s1 - s0) / (4 * PILE + 3 * BAIE)         # les travées suivent la largeur donnée
    for n in range(4): u = s0 + n * pas * l; F.mur(u, u + PILE * l, 0.0, ZH, 0.14, 'cap011-pile')
    for n in range(3):
        u = s0 + (PILE + n * pas) * l; v = u + BAIE * l
        F.mur(u, v, ZA, ZH, 0.1, 'cap011-travee')
        for x in (u + 1.11 * l, v - 1.11 * l):                     # les montants dorés, au pied des arcs
            if not p0 - 0.05 < x < p0 + lp + 0.05: F.pan(x - 0.05, x + 0.05, zs, ZA, 0.05, OR3)
    F.mur(s1 - 1.55, s1 - 0.75, 0.7, 1.66, 0.03, 'cap011-affiche')
    F.bloc(s0, s1, 0.0, 0.26, ZH, H, NOIR2, 'fhb')
    F.joue(s0, -0.03, 0.14, 0.0, H, NOIR, -1); F.joue(s1, -0.03, 0.14, 0.0, H, NOIR, 1)


FACADES = {CLE: mati}
# vue d'un lieu voisin : bois noir, la bande des impostes, la corniche
LOIN = {CLE: ((0.0, ZI, -0.05, NOIR), (ZI, ZH, 0.02, (130, 112, 68)), (ZH, None, 0.02, NOIR))}
