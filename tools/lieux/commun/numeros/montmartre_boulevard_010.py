"""10, boulevard Montmartre (lieu `montmartre`, T917). `qui_est_la.py` : Kilo Shop (habillement, OpenStreetMap 2026-10-03, rien contre lui), « Kilo Chop » au jeu.
Le Musée Grévin voisin est un édifice notable, pas dessiné ici. Allure : photo Panoramax du 19 fév. 2025 (9 m), regardée seulement ; celle du 29 oct. 2026 montre le
rez-de-chaussée bouché par des panneaux de bois (travaux ou protection) : devanture d'avant gardée, à confirmer. Mètres depuis le bord gauche vu de la rue et le
trottoir, mesurés sur la photo redressée (7 m de front).

Kilo Chop (`mon10-vetements`)
  police : « VINTAGE » en capitales bâton grasses blanches en arc, sur chacune des deux vitrines ; dessous « CHOISISSEZ, PESEZ, EMPORTEZ » en petites capitales à
           empattements blanches, à droite « … WEAR » ; « KILO CHOP » en rouge dans la baie du milieu de l'étage (lettres rouges illisibles sur la photo : à confirmer)
  couleurs : pierre et fonte grises, vitrage noir chaud, bandeau rouge brique en haut des vitrines, store-coffre crème au-dessus de l'étage, porte à encadrement beige
  forme en gros : deux niveaux : étage de trois baies vitrées (vêtements pendus), rez-de-chaussée à deux grandes vitrines et porte cintrée au milieu, en retrait
  enseigne sur la rue : aucune potence
  signes distinctifs : les deux « VINTAGE » en arc, les deux médaillons au-dessus du cintre, l'affichette verticale « · LONDON » ; emblème de balance de la marque ôté"""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat
from enseignes_rue import ecrire, glyphe, large

LIEU = 'montmartre'
GRIS, GRIS_CLAIR, CREME, BRIQUE = (102, 96, 86), (136, 128, 114), (200, 192, 176), (142, 72, 64)
BEIGE, VERRE, BLANC, ROUGE = (184, 176, 154), (34, 23, 16), (248, 246, 240), (240, 56, 44)

REF_L, AVANT = 7.0, 0.75                       # l'étage passe devant le balcon filant de la maison (0,72 m)
G0, G1, P0, P1, D0, D1 = 0.12, 2.3, 2.78, 4.22, 4.7, 6.78                          # vitrine gauche, porte, vitrine droite
ARC_L, ARC_H, SOUS_L, SOUS_H, WEAR_L = 1.7, 0.6, 1.74, 0.18, 0.62


def arc():
    """« VINTAGE » en arc, lettre par lettre."""
    t = Panneau(ARC_L, ARC_H, 36, VERRE); h, e, esp = 0.33, 0.22, 0.34
    g = [glyphe(c) for c in 'VINTAGE']; l = sum((w + esp) * h for w, _ in g) - esp * h; k = (ARC_L - 0.12) / l
    x = 0.06
    for w, T in g:
        cx = x + w * h * k / 2; a = -(cx - ARC_L / 2) * 0.34; z = 0.23 - 0.2 * ((cx - ARC_L / 2) / (ARC_L / 2)) ** 2
        for Q in T:
            R = []
            for u, v in Q:
                du, dv = (u - w / 2) * h * k, (v - 0.5) * h
                R.append(t.P(cx + du * math.cos(a) - dv * math.sin(a), z + h / 2 + du * math.sin(a) + dv * math.cos(a)))
            t.d.line(R, fill=BLANC, width=round(e * h * t.k), joint='curve')
        x += (w + esp) * h * k
    return t.fini()


def serif(l, h, texte):
    """Petites capitales à empattements, sur la glace."""
    t = Panneau(l, h, 44, VERRE); c, e, esp = 0.135, 0.18, 0.26
    u = min(c, (l - 0.04) / large(texte, esp, e)); x = (l - large(texte, esp, e) * u) / 2
    ecrire(t.d, *t.P(x, (h - u) / 2), u * t.k, texte, BLANC, e, esp)
    for q in texte:                                                                # empattements : un trait à plat au pied et en tête des hampes
        w, T = glyphe(q) if q != ' ' else (0.1, [])
        for Q in T:
            for s, v in (Q[0], Q[-1]):
                if v < 0.05 or v > 0.95:
                    X, Z = x + (s + e * 0.4) * u, (h - u) / 2 + v * u
                    t.d.line([t.P(X - 0.3 * u, Z), t.P(X + 0.3 * u, Z)], fill=BLANC, width=max(1, round(0.1 * u * t.k)))
        x += (w + esp + e * 0.8) * u
    t.rect(0.02, 0.0, l - 0.02, 0.012, (150, 146, 140))
    return t.fini()


def nom():
    """« KILO CHOP » rouge sur deux lignes, dans la baie du milieu de l'étage."""
    t = Panneau(1.4, 1.1, 26, VERRE)
    for texte, z in (('KILO', 0.6), ('CHOP', 0.08)):
        t.baton(0.06, 1.34, z, 0.44, texte, ROUGE, e=0.23)
    return t.fini()


def habits(l, h, graine, spots):
    """Vêtements pendus à une tringle et quelques lampes : silhouettes toutes différentes, petites lueurs."""
    r = np.random.default_rng(graine); t = Panneau(l, h, 10, VERRE); tr = h * 0.72
    t.rect(0.05, tr, l - 0.05, tr + 0.05, (90, 84, 78))
    x = 0.08
    teintes = ((226, 220, 204), (160, 48, 44), (60, 84, 128), (190, 110, 84), (64, 100, 70), (182, 140, 84), (116, 108, 100))
    while x < l - 0.45:
        w, b, c = r.uniform(0.36, 0.52), tr - r.uniform(0.6, 1.0) * h * 0.55, teintes[r.integers(len(teintes))]
        c = tuple(int(v * r.uniform(0.45, 0.8)) for v in c); m = x + w / 2; e = tr - 0.1
        t.d.line([t.P(m, tr + 0.02), t.P(m, e)], fill=(130, 120, 104), width=2)
        # col, épaules tombantes, manches, pan
        t.d.polygon([t.P(u, v) for u, v in ((m - 0.05, e), (m + 0.05, e), (x + w, e - 0.14), (x + w - 0.02, e - 0.5), (x + w - 0.11, e - 0.48), (x + w - 0.1, b),
                                              (x + 0.1, b), (x + 0.11, e - 0.48), (x + 0.02, e - 0.5), (x, e - 0.14))], fill=c)
        x += w + r.uniform(-0.02, 0.1)
    for x, z in spots:
        t.d.ellipse([*t.P(x - 0.07, z + 0.07), *t.P(x + 0.07, z - 0.07)], fill=(255, 232, 186))
    return t.fini()


def cintre():
    """Le haut de la porte : encadrement beige cintré, vitre, deux médaillons sur la pierre."""
    t = Panneau(1.76, 0.95, 18, GRIS)
    t.d.pieslice([*t.P(0.1, 0.62), *t.P(1.66, -0.62)], 180, 360, fill=BEIGE)
    t.d.pieslice([*t.P(0.22, 0.5), *t.P(1.54, -0.5)], 180, 360, fill=VERRE)
    t.d.line([t.P(0.5, 0.22), t.P(1.26, 0.22)], fill=(150, 144, 130), width=round(0.05 * t.k))
    for x in (0.2, 1.56):
        t.d.ellipse([*t.P(x - 0.14, 0.86), *t.P(x + 0.14, 0.58)], fill=GRIS_CLAIR); t.d.ellipse([*t.P(x - 0.06, 0.78), *t.P(x + 0.06, 0.66)], fill=(70, 68, 66))
    return t.fini()


def porte():
    t = Panneau(P1 - P0, 2.6, 8, VERRE)
    t.rect(0.0, 0.0, 0.09, 2.6, BEIGE); t.rect(P1 - P0 - 0.09, 0.0, P1 - P0, 2.6, BEIGE); t.rect(0.09, 0.0, P1 - P0 - 0.09, 0.3, (60, 56, 52))
    t.d.line([t.P(0.3, 0.6), t.P(0.75, 2.4)], fill=(56, 50, 52), width=round(0.1 * t.k))
    t.rect(1.1, 1.0, 1.18, 1.45, (196, 190, 170))
    for x, c in ((0.62, (230, 232, 225)), (0.92, (214, 210, 120))): t.d.ellipse([*t.P(x - 0.1, 1.2), *t.P(x + 0.1, 1.0)], fill=c)
    return t.fini()


def affiche():
    """L'affichette crème verticale, « · LONDON » de haut en bas."""
    t = Panneau(1.15, 0.24, 30, (226, 220, 196)); u = 0.15; x = (1.15 - large('LONDON', 0.3, 0.18) * u) / 2 + 0.06
    ecrire(t.d, *t.P(x, 0.045), u * t.k, 'LONDON', (30, 28, 28), 0.18, 0.3)
    t.d.ellipse([*t.P(x - 0.13, 0.145), *t.P(x - 0.08, 0.095)], fill=(30, 28, 28))
    im, a, b, c = t.fini()
    return np.rot90(im, -1).copy(), a, b, c


TEINTES = (GRIS, GRIS_CLAIR, CREME, BRIQUE, VERRE, BEIGE)


def teintes():
    """Les six teintes unies en une seule plaque, pour la place dans la feuille."""
    t = Panneau(1.2, 0.2, 40, GRIS)
    for i, c in enumerate(TEINTES): t.rect(i * 0.2, 0.0, i * 0.2 + 0.2, 0.2, c)
    return t.fini()


def peint(c):
    i = TEINTES.index(c)
    return 'mon010-teintes', ((i + 0.35) / 6, (i + 0.65) / 6), (0.25, 0.75)


def images():
    return {'mon010-teintes': teintes(),
            'mon010-arc': arc(), 'mon010-sous': serif(SOUS_L, SOUS_H, 'CHOISISSEZ, PESEZ, EMPORTEZ'), 'mon010-wear': serif(WEAR_L, SOUS_H, 'WEAR'), 'mon010-nom': nom(),
            'mon010-hg': habits(2.18, 1.75, 3, ((0.3, 1.62), (1.0, 1.66), (1.95, 1.6))), 'mon010-hd': habits(2.08, 1.75, 11, ((0.45, 1.64), (1.6, 1.6))),
            'mon010-cintre': cintre(), 'mon010-porte': porte(), 'mon010-affiche': affiche()}


def chop(F, s0, s1, H):
    X = lambda m: s0 + m * (s1 - s0) / REF_L
    haut = 6.45
    # rez-de-chaussée : piliers gris, deux vitrines (glace, bandeau brique, habits bas, lettres), porte en retrait sous son cintre
    for a, b in ((0.0, G0), (G1, P0), (P1, D0), (D1, REF_L)): aplat(F, X(a), X(b), 0.0, 3.45, 0.08, peint(GRIS))
    for a, b, bas, u, avec in ((G0, G1, 'mon010-hd', (0.95, 0.15), 'mon010-sous'), (D0, D1, 'mon010-hg', (0.75, 0.05), 'mon010-wear')):   # en bas : un autre coin des habits, retourné
        aplat(F, X(a), X(b), 0.0, 0.3, 0.06, peint(GRIS)); F.mur(X(a), X(b), 0.3, 1.65, 0.04, bas, u, (0.0, 0.85))
        aplat(F, X(a), X(b), 1.65, 3.08, 0.04, peint(VERRE)); aplat(F, X(a), X(b), 3.08, 3.45, 0.06, peint(BRIQUE))
        m = (a + b) / 2 - 0.1
        F.mur(X(m - ARC_L / 2), X(m + ARC_L / 2), 2.23, 2.23 + ARC_H, 0.05, 'mon010-arc')
        l, c = (SOUS_L, m) if avec == 'mon010-sous' else (WEAR_L, m + 0.45)
        F.mur(X(c - l / 2), X(c + l / 2), 1.8, 1.8 + SOUS_H, 0.05, avec)
    F.mur(X(G1 - 0.23), X(G1 - 0.02), 1.55, 2.65, 0.055, 'mon010-affiche')
    F.mur(X(P0 - 0.16), X(P1 + 0.16), 2.6, 3.45, 0.09, 'mon010-cintre')
    for a, b in ((P0 - 0.16, P0), (P1, P1 + 0.16)): aplat(F, X(a), X(b), 0.0, 2.6, 0.09, peint(GRIS))
    F.mur(X(P0), X(P1), 0.0, 2.6, -0.19, 'mon010-porte')
    for s, g in ((X(P0), 1), (X(P1), -1)): F.joue(s, -0.19, 0.09, 0.0, 2.6, BEIGE, g)
    # étage : bandeau de fonte, trois baies, coffre crème
    aplat(F, s0, s1, 3.45, 4.0, AVANT, peint(GRIS)); aplat(F, s0, s1, 3.69, 3.77, AVANT + 0.01, peint(GRIS_CLAIR))
    for a, b in ((0.0, G0), (G1, 2.62), (4.38, D0), (D1, REF_L)): aplat(F, X(a), X(b), 4.0, 5.95, AVANT, peint(GRIS))
    F.mur(X(G0), X(G1), 4.0, 5.95, AVANT - 0.03, 'mon010-hg'); F.mur(X(D0), X(D1), 4.0, 5.95, AVANT - 0.03, 'mon010-hd')
    aplat(F, X(2.62), X(4.38), 4.0, 5.95, AVANT - 0.03, peint(VERRE))
    F.mur(X(2.8), X(4.2), 4.5, 5.6, AVANT - 0.02, 'mon010-nom')
    aplat(F, s0, s1, 5.95, haut, AVANT + 0.06, peint(CREME))
    F.plat(s0, s1, 0.0, AVANT + 0.06, haut, CREME); F.plat(s0, s1, 0.0, AVANT, 3.45, GRIS, False)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.08, 0.0, 3.45, GRIS, g); F.joue(s, -0.03, AVANT, 3.45, haut, GRIS, g)


FACADES = {'mon10-vetements': chop}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon10-vetements': ((0.0, 3.08, -0.05, (50, 42, 40)), (3.08, 3.45, 0.04, BRIQUE), (3.45, 4.0, 0.05, GRIS), (4.0, None, 0.02, (46, 40, 40)))}
