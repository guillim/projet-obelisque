"""8, rue Godot-de-Mauroy (lieu `vignon`, T732). Modèle d'un fichier de numéro (docs/lieux/devantures.md, « Construire »).
Vu sur les photos Panoramax du 21 juin 2025, regardées seulement. Mètres depuis le bord gauche vu de la rue (le nord) et depuis le trottoir.

Le Beckett (`dramaturge`)
  police : « LE BECKETT » en bâtons étroits brun-noir à ombre claire, un peu à gauche du milieu ; « FOOD COCKTAIL WINE » en petit dessous
  couleurs : bandeau gris-vert pâle, piles grises, rideaux gris foncé puis gris clair
  forme en gros : bandeau en saillie sur toute la largeur, trois spots ; deux rideaux de fer baissés, le large à lames fines à gauche, l'étroit à lames larges à droite
  enseigne sur la rue : carrée, claire, « N°8 », 0,64 m, à son bout nord
  signes distinctifs : la plaque bleue du 8, sur le jambage de la porte

Tonegawa (`fleuve`)
  police : « TONEGAWA » en capitales de chancellerie à la plume large, noires ; « RESTAURANT » et « JAPONAIS » plus petits de part et d'autre, « YAKITORI SUSHI SASHIMI » dessous
  couleurs : bois noir, panneau et poteaux blanc chaud
  forme en gros : panneau blanc de 4,72 × 0,90 m ; cinq poteaux et deux filets blancs ; entrée en retrait à deux portes entre deux fenêtres
  enseigne sur la rue : verticale, noire, 0,60 × 1,06 m, à son bout sud
  signes distinctifs : carte sous cadre, affiche rose des menus"""
import numpy as np

from devantures_outils import Panneau, aplat, boite, creux, drapeau
from zones_outils import SLAB_H

LIEU = 'vignon'
# les deux lignes de `LISTE` (`boutiques_vignon.py`) que ce numéro tient : la clef, puis la ligne entière
LIGNES = {
    'dramaturge': ('GE', 21.85, 5.5, 'dramaturge', 'LE BECKETT', 'cafe', 'T', 'E', dict(c=(178, 182, 178), l=(48, 48, 52))),
    'fleuve': ('GE', 29.3, 5.4, 'fleuve', 'TONEGAWA', 'comptoir-japonais', 'T', 'A', dict(f=(236, 236, 232), l=(24, 24, 26)))}

NOIR, NOIR2, FOND, BLANC = (30, 31, 31), (52, 53, 52), (13, 13, 14), (242, 238, 214)          # Tonegawa : bois noir satiné, corniche, intérieur, blanc des poteaux et du panneau
VERT, PILE, LAME, LAME2, ENCRE = (208, 209, 184), (178, 177, 162), (145, 141, 116), (182, 179, 156), (44, 38, 34)      # Le Beckett : bandeau gris-vert, piles gris-bleu, les deux rideaux, lettres
PALE = (206, 210, 212)                                                              # son enseigne carrée
OMBRE = (176, 170, 162)                                                             # filet d'ombre des lettres en relief
L_T, H_T, L_B, H_B, L_R, H_R = 4.72, 0.9, 2.5, 0.78, 4.65, 2.92                      # panneau de Tonegawa ; lettres du bandeau du Beckett ; ses rideaux
# les teintes peintes : un coin uni de deux plaques d'ici (un nouveau numéro rend plutôt une image `uni`)
BLANC_PEINT = ('mauroy-tonegawa', (0.008, 0.016), (0.4, 0.6))
PILE_PEINT = ('mauroy-rideaux', (2.94 / L_R, 2.98 / L_R), (0.3, 0.6))


def images():
    """Les plaques des deux devantures, pour la feuille des boutiques."""
    r = {}; t = Panneau(L_T, H_T, 104, BLANC)
    for c, dx in ((OMBRE, 0.014), ((20, 18, 18), 0.0)):
        z = -dx; t.baton(0.13 + dx, 0.92 + dx, 0.385 + z, 0.2, 'RESTAURANT', c, 0.17, 0.12, 0.36); t.plume(1.08 + dx, 3.3 + dx, 0.42 + z, 0.37, 'TONEGAWA', c); t.baton(3.5 + dx, 4.42 + dx, 0.42 + z, 0.215, 'JAPONAIS', c, 0.19, 0.12, 0.36)
        for a, b, n in ((0.98, 1.56, 'YAKITORI'), (1.86, 2.27, 'SUSHI'), (2.56, 3.2, 'SASHIMI')): t.baton(a + dx, b + dx, 0.1 + z, 0.15, n, c, 0.18, 0.12, 0.38)
    r['mauroy-tonegawa'] = t.fini()
    d = Panneau(0.6, 1.06, 100, (212, 214, 214)); d.rect(0.025, 0.025, 0.575, 1.035, (18, 18, 20)); w = (238, 236, 232)
    for z, n, a in ((0.88, 'RESTAURANT', 0.07), (0.75, 'JAPONAIS', 0.13), (0.33, 'YAKITORI', 0.1), (0.2, 'SUSHI', 0.18), (0.07, 'SASHIMI', 0.12)): d.baton(a, 0.6 - a, z, 0.095, n, w, 0.17, 0.0, 0.36)
    for a, b, n, c in ((0.055, 0.11, 'T', w), (0.125, 0.19, 'O', (226, 44, 46)), (0.21, 0.545, 'NEGAWA', w)): d.baton(a, b, 0.55, 0.095, n, c, 0.17, 0.0, 0.36)
    r['mauroy-drapeau-t'] = d.fini()
    # carte sous cadre et affiche rose des menus : des lignes et des plats, aucun texte
    m = Panneau(0.42, 0.72, 62, (226, 216, 208))
    for k in range(9): m.rect(0.04, 0.07 + 0.066 * k, 0.18, 0.09 + 0.066 * k, (120, 104, 100)); m.rect(0.23, 0.06 + 0.066 * k, 0.37, 0.1 + 0.066 * k, ((196, 120, 96), (150, 110, 90), (206, 150, 130))[k % 3])
    r['mauroy-carte'] = m.fini(); m = Panneau(0.66, 0.5, 62, (232, 178, 184)); m.rect(0.03, 0.42, 0.63, 0.47, (190, 40, 60))
    for i in range(6):
        for j in range(3): m.rect(0.05 + 0.1 * i, 0.07 + 0.12 * j, 0.12 + 0.1 * i, 0.13 + 0.12 * j, ((206, 92, 60), (250, 240, 232), (70, 56, 52))[(i + 2 * j) % 3])
    r['mauroy-affiche'] = m.fini()
    b = Panneau(L_B, H_B, 92, VERT)
    for c, dx in (((132, 134, 122), 0.02), (ENCRE, 0.0)): b.baton(0.27 + dx, 2.23 + dx, 0.31 - dx, 0.33, 'LE BECKETT', c, 0.125, 0.0, 0.42)
    for a, c, n in ((0.6, 0.86, 'FOOD'), (0.98, 1.5, 'COCKTAIL'), (1.62, 1.88, 'WINE')): b.baton(a, c, 0.155, 0.075, n, (74, 68, 62), 0.17, 0.0, 0.42)
    r['mauroy-beckett'] = b.fini()
    c = Panneau(0.64, 0.64, 92, PALE); [c.rect(*q, (52, 54, 58)) for q in ((0, 0, 0.64, 0.02), (0, 0.62, 0.64, 0.64), (0, 0, 0.02, 0.64), (0.62, 0, 0.64, 0.64))]
    c.baton(0.13, 0.29, 0.27, 0.26, 'N', ENCRE, 0.09); c.baton(0.325, 0.385, 0.46, 0.06, 'O', ENCRE, 0.2); c.baton(0.41, 0.54, 0.27, 0.26, '8', ENCRE, 0.09); c.baton(0.13, 0.53, 0.14, 0.07, 'LE BECKETT', ENCRE, 0.16, 0.0, 0.5); r['mauroy-drapeau-b'] = c.fini()
    # la plaque bleue du 8, sur le jambage de la porte : peinte, car en pavés superposés le chiffre se défaisait de biais
    n = Panneau(0.2, 0.28, 160, (240, 240, 236)); n.rect(0.01, 0.01, 0.19, 0.27, (30, 60, 130)); n.baton(0.055, 0.145, 0.055, 0.17, '8', (244, 244, 240), 0.16); r['mauroy-huit'] = n.fini()
    # rideaux de fer baissés : lames fines à gauche, larges et plus claires à droite, le montant entre les deux
    v = Panneau(L_R, H_R, 44, LAME); f = lambda q, k: tuple(min(255, int(x * k)) for x in q); n = round(H_R / 0.09)
    for k in range(n): z = k * 0.09; v.rect(0, z, 2.9, z + 0.034, f(LAME, 0.62)); v.rect(0, z + 0.066, 2.9, z + 0.09, f(LAME, 1.16))
    v.rect(3.02, 0, L_R, H_R, LAME2)
    for k in range(round(H_R / 0.183)): z = k * 0.183; v.rect(3.02, z, L_R, z + 0.042, f(LAME2, 0.5)); v.rect(3.02, z + 0.12, L_R, z + 0.183, f(LAME2, 1.14))
    v.rect(2.9, 0, 3.02, H_R, PILE); v.rect(0, 0, L_R, 0.07, (46, 46, 46)); a, *q = v.fini(); a = a.astype(float); y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]] / 44.0
    a *= (np.clip(0.5 + y / 0.55, 0.5, 1.0) * (1.0 + 0.07 * np.sin(x * 2.3 + 1.1 * np.sin(y * 1.7)) + 0.05 * np.sin(x * 7.1 + y * 2.9)))[..., None]; r['mauroy-rideaux'] = np.clip(a, 0, 255).astype(np.uint8), *q
    return r


def tonegawa(F, s0, s1, H):
    """Bois noir, grand panneau blanc, poteaux et filets blancs, entrée en retrait à deux portes entre deux fenêtres, carte sous cadre, enseigne en potence au sud."""
    k = (s1 - s0) / 5.4; X = lambda m: s0 + m * k; p = lambda a, b, z0, z1, d, c: F.pan(X(a), X(b), z0, z1, d, c); z = SLAB_H; bas, haut, lint = 1.02, 2.3, 2.56
    # le bois, percé des deux fenêtres et de l'entrée
    for a, b, c, d in ((0, 1.52, 0.35, 0.92), (3.22, 5.4, 4.27, 4.98)):
        p(a, b, 0, bas, 0.1, NOIR); p(a, c, bas, haut, 0.1, NOIR); p(d, b, bas, haut, 0.1, NOIR); p(a, b, haut, lint, 0.1, NOIR); creux(F, X(c), X(d), bas, haut, 0.3, NOIR2, FOND); F.plat(X(c), X(d), -0.3, 0.12, bas, NOIR2); F.verre(X(c), X(d), bas, haut, 0.03, False)
    p(0, 5.4, lint, H - 0.25, 0.1, NOIR); F.joue(s0, -0.03, 0.1, 0, H - 0.2, NOIR, -1); F.joue(s1, -0.03, 0.1, 0, H - 0.2, NOIR, 1)
    # entrée : deux portes au fond, le poteau noir entre elles, seuils clairs
    creux(F, X(1.52), X(3.22), 0, lint, 0.6, NOIR, FOND); boite(F, X(2.12), X(2.44), -0.6, 0.1, 0, lint, NOIR)
    for a, b in ((1.52, 2.12), (2.44, 3.22)): F.plat(X(a), X(b), -0.6, 0.1, z + 0.05, (176, 172, 164)); p(a, b, z, z + 0.05, 0.1, (150, 146, 138)); p(a + 0.05, b - 0.05, z + 0.12, 2.35, -0.57, (26, 27, 28))
    p(1.84, 1.9, 1.72, 1.78, -0.56, BLANC); [p(2.62 + x, 2.72 + x, y, y + h, -0.56, c) for x, y, h, c in ((0, 0.62, 0.16, (70, 150, 90)), (0.13, 0.5, 0.2, (226, 130, 48)), (0.02, 0.92, 0.16, (226, 206, 70)), (0.16, 0.82, 0.14, (78, 160, 120)))]
    # poteaux et filets blancs
    for a, b, z0, z1 in ((0.24, 0.35, bas, haut), (0.92, 1.08, bas - 0.04, haut), (1.3, 1.52, bas - 0.06, lint), (3.22, 3.68, 1.0, lint), (3.95, 4.27, 0.82, haut)): aplat(F, X(a), X(b), z0, z1, 0.125, BLANC_PEINT)
    for a, b in ((0.24, 0.98), (3.95, 5.12)): aplat(F, X(a), X(b), 2.42, 2.55, 0.125, BLANC_PEINT)
    # carte sous cadre noir, affiche rose de la fenêtre de droite
    boite(F, X(3.42), X(3.94), 0.1, 0.24, 1.0, 1.9, (22, 22, 23), 'fgdhb'); F.mur(X(3.47), X(3.89), 1.09, 1.81, 0.245, 'mauroy-carte'); F.mur(X(4.29), X(4.95), bas + 0.02, bas + 0.52, 0.05, 'mauroy-affiche')
    # panneau, corniche et ses lampes, lanternes, potence
    a, b = X(2.63) - L_T * k / 2, X(2.63) + L_T * k / 2; F.mur(a, b, 2.7, 2.7 + H_T, 0.15, 'mauroy-tonegawa'); F.bloc(a, b, 0.1, 0.15, 2.7, 2.7 + H_T, (206, 204, 198), 'gdb')
    F.plat(s0, s1, 0.1, 0.3, H - 0.24, NOIR2, False, 1.0, z1=H - 0.13); F.bloc(s0, s1, 0.0, 0.3, H - 0.13, H, (92, 90, 84), 'fgdh')
    for m in (0.5, 1.95, 3.4, 4.9): boite(F, X(m) - 0.07, X(m) + 0.07, 0.2, 0.36, H - 0.25, H - 0.17, (150, 148, 140), 'fb')
    for m in (1.12, 3.82): boite(F, X(m) - 0.07, X(m) + 0.07, 0.1, 0.24, 2.5, 2.74, (58, 62, 60), 'fgdb'); p(m - 0.035, m + 0.035, 2.56, 2.68, 0.245, (240, 226, 190))
    drapeau(F, s1 - 0.07, 2.95, 'mauroy-drapeau-t', 0.6, 1.06, (196, 198, 198), patte=NOIR)


def beckett(F, s0, s1, H):
    """Large bandeau gris-vert en saillie au-dessus de deux rideaux de fer baissés entre des piles gris-bleu ; petite enseigne carrée au nord, près de la porte."""
    k = (s1 - s0) / 5.5; X = lambda m: s0 + m * k; zb = H - 0.05 - H_B
    F.mur(X(0.3), X(4.95), SLAB_H, zb, -0.04, 'mauroy-rideaux'); F.joue(X(0.3), -0.04, 0.1, 0, zb, PILE, 1); F.joue(X(4.95), -0.04, 0.1, 0, zb, PILE, -1); F.pan(X(0.3), X(4.95), 0, SLAB_H, 0.0, (70, 70, 68))
    for a, b in ((0, 0.3), (4.95, 5.5)): aplat(F, X(a), X(b), 0, zb, 0.1, PILE_PEINT)
    F.joue(s0, -0.03, 0.1, 0, H, PILE, -1); F.joue(s1, -0.03, 0.1, 0, H, PILE, 1)
    a, b = X(2.35) - L_B / 2, X(2.35) + L_B / 2; [F.mur(x, y, zb, zb + H_B, 0.26, 'mauroy-beckett', u) for x, y, u in ((s0, a, (0.0, 0.003)), (a, b, (0, 1)), (b, s1, (0.997, 1.0)))]; F.plat(s0, s1, -0.04, 0.26, zb, (120, 122, 114), False); F.bloc(s0, s1, 0.0, 0.29, H - 0.05, H, (112, 116, 116), 'fhgd')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, 0.0, 0.26, zb, H - 0.05, PILE, g)
    for a in (0.75, 2.05, 3.55): boite(F, X(a) - 0.11, X(a) + 0.11, 0.26, 0.44, H - 0.16, H - 0.06, (236, 236, 230), 'b'); aplat(F, X(a) - 0.11, X(a) + 0.11, H - 0.16, H - 0.06, 0.44, BLANC_PEINT)
    F.mur(s0 - 0.38, s0 - 0.18, 2.16, 2.44, 0.115, 'mauroy-huit')
    drapeau(F, s0 + 0.07, 3.02, 'mauroy-drapeau-b', 0.64, 0.64, (52, 54, 58), 0.34, NOIR)


FACADES = {'fleuve': tonegawa, 'dramaturge': beckett}
FACADES = {'fleuve': tonegawa, 'dramaturge': beckett}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'fleuve': ((0.0, 2.7, -0.05, NOIR), (2.7, 3.6, 0.02, BLANC), (3.6, None, 0.02, NOIR2)), 'dramaturge': ((0.0, 3.02, -0.05, LAME), (3.02, None, 0.02, VERT))}
