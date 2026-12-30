"""2, rue d'Amsterdam, angle 106, rue Saint-Lazare (lieux `havre` et `amsterdam`, T971). `qui_est_la.py` : l’enseigne reste (OpenStreetMap du 14 déc. 2026).
Vu sur les photos Panoramax du 15 oct. 2026, regardées seulement. Jeu : « BURGER KINQ » (table des marques) ; lettres, emblème et affiches à nous.
Une même enseigne : `marquis` rue Saint-Lazare (11 m, l'angle à gauche), `marquisangle` le pan coupé et `marquisretour` le bout de la rue d'Amsterdam (2,8 et 4 m, ajoutées), `am-marquisam` rue d'Amsterdam (6,2 m).

Saint-Lazare (`marquis`)
  police : « BURGER KINQ. » capitales très grasses et rondes, blanc chaud, au milieu du panneau brun au-dessus de l'entrée
  couleurs : panneaux et menuiseries brun chocolat sourd, piles de pierre crème, pain orange, affiches rouges
  forme en gros : trois baies entre de larges piles de pierre : vitrine à affiche, entrée vitrée sous le nom, vitrine
  enseigne sur la rue : aucune sur cette face
  signes distinctifs : l'affiche de burgers collée sur la glace ; au pan coupé, la porte et le grand emblème en pain rond sur un panneau brun

Amsterdam (`am-marquisam`)
  police : la même, « BURGER KINQ. » ; « Click & collect » et « Vente à emporter » en blanc à empattements
  couleurs : brun, pierre crème, rouge et grenat des panneaux, frise couleur bois
  forme en gros : deux baies : le nom sur une frise de bois gravée ; les panneaux « Click & collect » et « Vente à emporter » avec un petit guichet
  enseigne sur la rue : petit emblème carré sur la pile du milieu (dessiné à plat)
  signes distinctifs : la frise brun clair, la flèche blanche"""
import math

import boutiques as BO
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, glyphe, large

LIEU = {'havre': ('marquis', 'marquisangle', 'marquisretour'), 'amsterdam': ('am-marquisam',)}
# le pan coupé de l'angle (2,8 m) et les 4 m de la rue d'Amsterdam qui le suivent (un front de `havre`, au-delà du cadre d'`amsterdam`) : boutiques ajoutées, sans toucher à la fiche
LIGNES = {'marquisangle': dict(place=[[27.63, 157.85], 2.8], metier='grill', rang='T'),
          'marquisretour': dict(place=[[26.96, 160.95], 4.0], metier='grill', rang='T')}

BRUN, PIERRE, CREME, BLANC = (62, 46, 44), (216, 202, 176), (246, 236, 216), (236, 234, 230)
ORANGE, ROUGE, GRENAT, BOIS, TRAIT = (232, 142, 40), (190, 34, 36), (120, 38, 40), (162, 116, 72), (92, 60, 36)


def gras(t, x, z, h, texte, c, l, e=0.27, esp=0.37):
    """Capitales très grasses et rondes : les squelettes de `glyphe` au gros trait à bouts ronds, `texte` centré sur `x`, serré ou étiré à la largeur `l`."""
    g = [glyphe(q) if q not in ' .' else ((0.12, []) if q == ' ' else (0.02, [[(0.01, 0.02), (0.01, 0.03)]])) for q in texte]
    total = sum(w + esp for w, _ in g) - esp; kx = (l - e * h) / total; x -= l / 2 - e * h / 2; r = e * h * t.k
    for w, traits in g:
        for Q in traits:
            R = [t.P(x + u * kx, z + e * h / 2 + v * h * (1 - e)) for u, v in Q]
            t.d.line(R, fill=c, width=round(r), joint='curve'); [t.d.ellipse([a - r / 2, b - r / 2, a + r / 2, b + r / 2], fill=c) for a, b in R]
        x += (w + esp) * kx


def serif(t, x, z, h, texte, c, e=0.18, l=None):
    """`texte` à empattements centré sur `x` ; `l` : sa largeur au plus."""
    if l: h = min(h, l / large(texte, 0.24, e))
    ecrire(t.d, *t.P(x - large(texte, 0.24, e) * h / 2, z), h * t.k, texte, c, e, 0.24, 'plume')


def pain(t, x, z, l, h):
    """Un burger vu de face : pain du haut bombé à graines, salade, fromage, viande, pain du bas."""
    X = lambda u: x + u * l; Z = lambda v: z + v * h
    t.d.pieslice([*t.P(X(-0.5), Z(1.0)), *t.P(X(0.5), Z(0.2))], 180, 360, fill=ORANGE)
    for u, v in ((-0.22, 0.82), (0.0, 0.9), (0.21, 0.8), (-0.05, 0.74)): t.d.ellipse([*t.P(X(u - 0.025), Z(v + 0.025)), *t.P(X(u + 0.025), Z(v - 0.01))], fill=CREME)
    for v0, v1, a, c in ((0.48, 0.6, 0.53, (96, 150, 50)), (0.38, 0.48, 0.5, (250, 196, 40)), (0.21, 0.38, 0.49, (110, 56, 30)), (0.0, 0.2, 0.47, ORANGE)):
        t.d.rounded_rectangle([*t.P(X(-a), Z(v1)), *t.P(X(a), Z(v0))], h * 0.05 * t.k, fill=c)


def embleme(l, h, px, fond):
    """Notre emblème : un burger seul, sans nom entre les pains (ce serait celui de l'enseigne vue)."""
    t = Panneau(l, h, px, fond); pain(t, l / 2, 0.14 * h, 0.8 * l, 0.74 * h); return t.fini()


def enseigne(l, h):
    t = Panneau(l, h, 84, BRUN); cap = min(h * 0.54, l * 0.13)
    gras(t, l / 2, h / 2 - cap / 2, cap, 'BURGER KINQ.', CREME, l * 0.9)
    return t.fini()


def images():
    r = {'amsterdam002-' + n: uni(c) for n, c in (('brun', BRUN), ('pierre', PIERRE), ('ombre', (178, 164, 142)))}
    r['amsterdam002-nom'] = enseigne(3.0, 0.7)                                        # une seule image pour les deux faces
    r['amsterdam002-rond'] = embleme(1.0, 0.9, 64, BRUN)                              # et une pour le grand emblème de l'angle et le petit d'Amsterdam
    a = Panneau(1.5, 1.8, 34, (244, 208, 144))                                        # l'affiche collée sur la glace, à nous
    a.rect(0, 1.26, 1.5, 1.8, ROUGE); gras(a, 0.75, 1.55, 0.18, 'DOUBLE', CREME, 1.2); gras(a, 0.75, 1.32, 0.18, 'FROMAGE', CREME, 1.3)
    pain(a, 0.45, 0.55, 0.72, 0.62); pain(a, 1.02, 0.14, 0.82, 0.7); r['amsterdam002-affiche'] = a.fini()
    k = Panneau(0.62, 2.43, 56, ROUGE)                                                # « Click & collect »
    serif(k, 0.31, 2.08, 0.2, 'Click &', BLANC, 0.28, l=0.56); gras(k, 0.31, 1.82, 0.15, 'COLLECT', BLANC, 0.56, 0.25)
    k.rect(0.19, 1.14, 0.43, 1.4, BLANC)
    for i in range(12): k.rect(0.22 + 0.05 * (i % 4), 1.17 + 0.06 * (i // 4) + 0.02 * (i % 3), 0.25 + 0.05 * (i % 4), 1.2 + 0.06 * (i // 4) + 0.02 * (i % 3), GRENAT)
    pain(k, 0.31, 0.3, 0.5, 0.46); r['amsterdam002-click'] = k.fini()
    v = Panneau(0.72, 2.43, 56, GRENAT)
    serif(v, 0.36, 2.04, 0.2, 'Vente à', BLANC, 0.28, l=0.66); serif(v, 0.36, 1.76, 0.2, 'emporter', BLANC, 0.28, l=0.68)
    v.rect(0.14, 1.41, 0.44, 1.5, BLANC); v.d.polygon([v.P(0.4, 1.6), v.P(0.6, 1.455), v.P(0.4, 1.31)], fill=BLANC); r['amsterdam002-vente'] = v.fini()
    f = Panneau(3.0, 2.43, 20, BOIS)                                                   # la frise de bois gravée : cadres, pains, flammes
    for i in range(1, 4): f.rect(0.75 * i - 0.025, 0, 0.75 * i + 0.025, 2.4, TRAIT)
    for i in range(4):
        for j in range(4):
            x, z = 0.375 + 0.75 * i, 0.3 + 0.6 * j
            if (i + j) % 2 == 0: f.d.polygon([f.P(x - 0.2, z - 0.18), f.P(x - 0.1, z + 0.12), f.P(x, z - 0.02), f.P(x + 0.07, z + 0.23), f.P(x + 0.22, z - 0.18)], fill=TRAIT)
            else: f.d.pieslice([*f.P(x - 0.25, z + 0.2), *f.P(x + 0.25, z - 0.14)], 180, 360, fill=TRAIT); f.rect(x - 0.25, z - 0.15, x + 0.25, z - 0.07, TRAIT)
    r['amsterdam002-frise'] = f.fini()
    return r


def piece(F, cle, a, b, vitres, zs, zh):
    """La pièce de la boutique telle qu'elle était (fond, sol, joues, objets) : on ne la redessine pas."""
    q = BO.BOUTIQUES[cle]; fond, sol, mur, P = BO.garnir(q); prof = BO.PROF[q['rang']]; F.boite(a, b, 0.05, zh, prof, fond, sol, mur)
    k = 0
    for x, y in vitres: k = F.etaler(x, y, zs, prof, P, q['rang'], k)


ZH, ZF = 2.55, 3.25                                                                # haut des glaces, haut du panneau du nom
brun = lambda F, a, b, z0, z1, d: aplat(F, a, b, z0, z1, d, 'amsterdam002-brun')


def pile(F, a, b, H):
    aplat(F, a, b, 0.0, H, 0.12, 'amsterdam002-pierre')
    aplat(F, a, b, 0.0, 0.3, 0.125, 'amsterdam002-ombre')
    for x, g in ((a, -1), (b, 1)): F.joue(x, -0.02, 0.12, 0.0, H, (170, 156, 134), g)


def corniche(F, a, b, H):
    """Au-dessus du panneau : la pierre jusqu'à l'entablement (3,6 m ici : la fenêtre d'entresol de la photo n'y tient pas)."""
    aplat(F, a, b, ZF, H, 0.09, 'amsterdam002-pierre')


def vitre(F, a, b, zs=0.45):
    brun(F, a, b, 0.0, zs, 0.06); F.verre(a, b, zs, ZH, 0.0, False)
    for x in (a, b - 0.08): brun(F, x, x + 0.08, zs, ZH, 0.05)


def porte(F, a, b):
    """Entrée vitrée à deux battants."""
    m = (a + b) / 2; F.verre(a, b, 0.12, ZH, 0.0, False); brun(F, a, b, 0.0, 0.12, 0.06)
    for x0, x1 in ((a, a + 0.1), (m - 0.06, m + 0.06), (b - 0.1, b)): brun(F, x0, x1, 0.12, ZH, 0.05)
    brun(F, a, b, 2.25, 2.33, 0.05)


def baie(F, a, b, H, panneau):
    """Le panneau sur une baie (`panneau` : son image, ou None pour le brun uni), sa tablette et la pierre au-dessus."""
    if panneau: F.mur(a, b, ZH, ZF, 0.11, panneau)
    else: brun(F, a, b, ZH, ZF, 0.11)
    F.bloc(a, b, 0.0, 0.11, ZH - 0.02, ZH, BRUN, 'b'); corniche(F, a, b, H)


def saint_lazare(F, s0, s1, H):
    k = (s1 - s0) / 11.0; X = lambda m: s0 + m * k
    A, B, C = (0.45, 3.0), (3.75, 7.75), (8.5, 10.7)
    piece(F, 'marquis', X(A[0]), X(C[1]), ((X(A[0]), X(A[1])), (X(C[0]), X(C[1]))), 0.45, ZH)
    for a, b in ((0, A[0]), (A[1], B[0]), (B[1], C[0]), (C[1], 11.0)): pile(F, X(a), X(b), H)
    vitre(F, X(A[0]), X(A[1])); F.mur(X(1.0), X(2.5), 0.5, 2.3, 0.02, 'amsterdam002-affiche')
    baie(F, X(A[0]), X(A[1]), H, None)
    porte(F, X(B[0] + 0.9), X(B[1] - 0.9)); vitre(F, X(B[0]), X(B[0] + 0.9)); vitre(F, X(B[1] - 0.9), X(B[1])); baie(F, X(B[0]), X(B[1]), H, None)
    F.mur(X(B[0] + 0.5), X(B[1] - 0.5), ZH, ZF, 0.115, 'amsterdam002-nom')
    vitre(F, X(C[0]), X(C[1])); baie(F, X(C[0]), X(C[1]), H, None)


def amsterdam(F, s0, s1, H):
    k = (s1 - s0) / 6.2; X = lambda m: s0 + m * k
    A, B = (0.25, 3.25), (3.85, 5.95)
    piece(F, 'am-marquisam', X(B[0] + 1.42), X(B[1]), (), 0.9, ZH)              # seul le guichet a une glace : le reste est couvert
    for a, b in ((0, A[0]), (A[1], B[0]), (B[1], 6.2)): pile(F, X(a), X(b), H)
    F.mur(X(A[0]), X(A[1]), 0.12, ZH, 0.02, 'amsterdam002-frise'); brun(F, X(A[0]), X(A[1]), 0.0, 0.12, 0.06)
    for x in (A[0], A[1] - 0.09): brun(F, X(x), X(x + 0.09), 0.12, ZH, 0.05)
    baie(F, X(A[0]), X(A[1]), H, 'amsterdam002-nom')
    b0 = B[0]; F.mur(X(b0), X(b0 + 0.62), 0.12, ZH, 0.03, 'amsterdam002-click'); F.mur(X(b0 + 0.66), X(b0 + 1.38), 0.12, ZH, 0.04, 'amsterdam002-vente')
    brun(F, X(b0), X(B[1]), 0.0, 0.12, 0.06); brun(F, X(b0 + 1.42), X(B[1]), 1.62, ZH, 0.05)
    F.verre(X(b0 + 1.42), X(B[1]), 0.9, 1.55, 0.02, False); brun(F, X(b0 + 1.42), X(B[1]), 0.12, 0.9, 0.04); brun(F, X(b0 + 1.42), X(B[1]), 1.55, 1.62, 0.05)
    baie(F, X(B[0]), X(B[1]), H, None)
    F.mur(X(3.3), X(3.8), 2.65, 3.1, 0.14, 'amsterdam002-rond')                  # le petit emblème carré, à plat sur la pile : de la chaussée, une potence ne se voyait que de chant


def angle(F, s0, s1, H):
    """Le pan coupé : la porte d'angle entre deux piles, le grand emblème au-dessus (photo ; rien de lui ne reste sur la face Saint-Lazare) ; à l'imposte, le nom en petit (à confirmer)."""
    k = (s1 - s0) / 2.8; X = lambda m: s0 + m * k
    A, B = 0.35, 2.45
    piece(F, 'marquisangle', X(A), X(B), (), 0.45, ZH)
    for a, b in ((0, A), (B, 2.8)): pile(F, X(a), X(b), H)
    porte(F, X(A + 0.3), X(B - 0.3)); vitre(F, X(A), X(A + 0.3)); vitre(F, X(B - 0.3), X(B)); baie(F, X(A), X(B), H, None)
    F.mur(X(0.9), X(1.9), ZH - 0.02, ZH + 0.88, 0.16, 'amsterdam002-rond'); F.mur(X(1.4) - 0.68, X(1.4) + 0.68, 2.205, 2.522, 0.09, 'amsterdam002-nom')


def retour(F, s0, s1, H):
    """Entre le pan coupé et la face d'Amsterdam : une glace, l'affiche collée dessus, la pièce derrière, et le nom au bandeau."""
    k = (s1 - s0) / 4.0; X = lambda m: s0 + m * k
    for a, b in ((0, 0.25), (3.75, 4.0)): pile(F, X(a), X(b), H)
    piece(F, 'marquisretour', X(0.25), X(3.75), (), 0.45, ZH); vitre(F, X(0.25), X(3.75)); F.mur(X(1.25), X(2.75), 0.5, 2.3, 0.02, 'amsterdam002-affiche'); baie(F, X(0.25), X(3.75), H, None)
    F.mur(X(2.0) - 1.5, X(2.0) + 1.5, ZH, ZF, 0.115, 'amsterdam002-nom')


FACADES = {'marquis': saint_lazare, 'marquisretour': retour, 'marquisangle': angle, 'am-marquisam': amsterdam}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
_loin = ((0.0, ZH, -0.02, (90, 74, 66)), (ZH, ZF, 0.05, BRUN), (ZF, None, 0.04, (170, 158, 140)))
LOIN = {'marquis': _loin, 'marquisangle': _loin, 'marquisretour': _loin, 'am-marquisam': _loin}
