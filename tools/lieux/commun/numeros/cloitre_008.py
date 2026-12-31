"""8, rue du Cloître-Notre-Dame (lieu `notredame`, T826). Vu sur les photos Panoramax du 25 juillet 2025, regardées seulement.
La Rosace à l'ouest de la porte du 8, Au Jongleur de Notre Dame à l'est (les deux d'OpenStreetMap, noms réels de petits indépendants).

La Rosace (`rosace`)
  police : « LA ROSACE » en grandes capitales en relief à gros empattements, gris pierre cernées de sombre, sur 0,61 de la largeur, décalées à gauche, au-dessus de la corniche ;
    sur le lambrequin « CAFÉ » (petit, bord gauche), « LA ROSACE », « SANDWICHES » en capitales grasses à empattements, blanc cassé ; sur les joues « CAFÉ / SANDWICHES » et « GLACES CRÊPES »
  couleurs : store rouge sombre, corniche et devanture noires, lettres claires
  forme en gros : lettres, corniche noire, store à joues débordant, devanture toute vitrée et noire, panneau marbré à droite
  enseigne sur la rue : les joues du store, lisibles des deux bouts
  signes distinctifs : trois petites lampes grises sous le store, panneau marbré gris

Au Jongleur de Notre Dame (`jongleur`)
  police : « Souvenirs » (à gauche, plus petit) et « Au Jongleur de Notre Dame » en gothique de livre (textura) droite, crème, sur le lambrequin
  couleurs : store rouge vif, liseré clair festonné ; grille sombre ; imposte pâle à maillots rayés et affiches
  forme en gros : store sur toute la largeur, rampe de quatre carrés blancs, imposte garnie, grille en losanges en trois pans entre deux trouées claires, vitrine métal à gauche
  enseigne sur la rue : joues du store « Souvenirs »
  signes distinctifs : losanges de la grille, carrés blancs des lampes
  Peints à plat : les maillots et les affiches de l'imposte. Non dessinées : les figurines derrière les glaces (intérieur)."""
import math

import numpy as np

from devantures_outils import Panneau, aplat, boite, uni
from enseignes_rue import ecrire, large
from zones_outils import SLAB_H

LIEU = 'notredame'
PIERRE_JEU = (214, 200, 166)                                                        # le mur derrière les lettres : réglé sur la capture du jeu
NOIR, ROUGE_R, ROUGE_J, CREME, BLANC = (22, 22, 24), (132, 24, 32), (196, 30, 32), (238, 228, 208), (240, 238, 232)
LL_R, LL_J = 6.6, 5.4                                                               # largeur des deux boutiques, donc des lambrequins peints
JOUE_R, JOUE_J = (1.05, 0.62), (0.9, 0.72)                                          # les joues : de la saillie 0,1 au lambrequin, hauteur

# Gothique de livre (textura), à nous : traits droits à la plume large, hauteur d'œil 0,66, hampes à 1,0. (avance, traits)
_h, _o = 0.66, 0.11


def _jambe(x, haut=_h, bas=0.0):
    return [[(x - 0.09, haut - 0.11), (x + 0.02, haut)], [(x + 0.02, haut), (x + 0.02, bas + 0.09)], [(x + 0.02, bas + 0.09), (x + 0.13, bas)]]


def _boucle(x, l):
    return [[(x, 0.54), (x, 0.11)], [(x, 0.54), (x + l / 2, _h)], [(x + l / 2, _h), (x + l, 0.55)], [(x + l, 0.55), (x + l, 0.11)], [(x, 0.11), (x + l / 2, 0.0)], [(x + l / 2, 0.0), (x + l, 0.11)]]


def _deux(a, b):
    return [[a, b]]


TEXTURA = {
    ' ': (0.3, []),
    'o': (0.46, _boucle(0.04, 0.3)),
    'u': (0.54, _jambe(0.09) + _jambe(0.34)),
    'n': (0.54, _jambe(0.09) + _jambe(0.34) + _deux((0.11, 0.54), (0.36, 0.66))),
    'm': (0.88, _jambe(0.09) + _jambe(0.39) + _jambe(0.69) + _deux((0.11, 0.56), (0.41, 0.66)) + _deux((0.41, 0.56), (0.71, 0.66))),
    'i': (0.29, _jambe(0.09) + _deux((0.06, 0.82), (0.16, 0.92))),
    'r': (0.4, _jambe(0.09) + _deux((0.11, 0.52), (0.24, 0.66)) + _deux((0.24, 0.66), (0.33, 0.58))),
    'v': (0.52, _jambe(0.09) + [[(0.36, 0.66), (0.4, 0.56)], [(0.4, 0.56), (0.38, 0.1)], [(0.38, 0.1), (0.2, 0.0)]]),
    'e': (0.45, [[(0.06, 0.55), (0.06, 0.1)], [(0.06, 0.55), (0.21, 0.66)], [(0.21, 0.66), (0.35, 0.53)], [(0.35, 0.53), (0.35, 0.44)], [(0.35, 0.44), (0.08, 0.27)], [(0.06, 0.1), (0.18, 0.0)], [(0.18, 0.0), (0.34, 0.13)]]),
    's': (0.45, [[(0.34, 0.54), (0.2, 0.66)], [(0.2, 0.66), (0.06, 0.53)], [(0.06, 0.53), (0.33, 0.24)], [(0.33, 0.24), (0.33, 0.12)], [(0.33, 0.12), (0.18, 0.0)], [(0.18, 0.0), (0.04, 0.12)]]),
    'g': (0.52, _boucle(0.04, 0.3)[:4] + [[(0.04, 0.11), (0.2, 0.02)], [(0.34, 0.58), (0.34, -0.16)], [(0.34, -0.16), (0.2, -0.27)], [(0.2, -0.27), (0.05, -0.2)]]),
    'l': (0.3, _jambe(0.09, 0.98)),
    'd': (0.52, [[(0.05, 0.5), (0.05, 0.11)], [(0.05, 0.11), (0.2, 0.0)], [(0.2, 0.0), (0.36, 0.12)], [(0.36, 0.12), (0.36, 0.5)], [(0.36, 0.5), (0.2, 0.66)], [(0.2, 0.66), (0.05, 0.5)], [(0.36, 0.5), (0.34, 0.74)], [(0.34, 0.74), (0.1, 0.98)]]),
    't': (0.36, [[(0.09, 0.84), (0.09, 0.1)], [(0.09, 0.1), (0.22, 0.0)], [(0.0, 0.66), (0.3, 0.66)]]),
    'a': (0.5, [[(0.08, 0.57), (0.22, 0.66)], [(0.22, 0.66), (0.33, 0.55)], [(0.33, 0.55), (0.33, 0.08)], [(0.33, 0.08), (0.43, 0.0)], [(0.33, 0.4), (0.05, 0.24)], [(0.05, 0.24), (0.05, 0.1)], [(0.05, 0.1), (0.17, 0.0)], [(0.17, 0.0), (0.33, 0.12)]]),
    'S': (0.72, [[(0.58, 0.88), (0.36, 1.0)], [(0.36, 1.0), (0.08, 0.8)], [(0.08, 0.8), (0.12, 0.66)], [(0.12, 0.66), (0.54, 0.4)], [(0.54, 0.4), (0.58, 0.2)], [(0.58, 0.2), (0.32, 0.0)], [(0.32, 0.0), (0.04, 0.14)], [(0.32, 0.86), (0.32, 0.6)], [(0.32, 0.4), (0.32, 0.14)]]),
    'A': (0.86, [[(0.06, 0.05), (0.2, 0.0)], [(0.2, 0.0), (0.26, 0.55)], [(0.26, 0.55), (0.42, 0.96)], [(0.3, 0.9), (0.62, 1.02)], [(0.54, 0.98), (0.6, 0.12)], [(0.6, 0.12), (0.76, 0.0)], [(0.24, 0.4), (0.58, 0.4)]]),
    'J': (0.64, [[(0.08, 0.96), (0.56, 0.96)], [(0.4, 0.96), (0.4, 0.1)], [(0.4, 0.1), (0.24, -0.08)], [(0.24, -0.08), (0.06, 0.08)]]),
    'D': (0.86, [[(0.14, 0.9), (0.22, 0.8)], [(0.22, 0.8), (0.2, 0.06)], [(0.06, 0.0), (0.46, 0.02)], [(0.46, 0.02), (0.7, 0.3)], [(0.7, 0.3), (0.7, 0.7)], [(0.7, 0.7), (0.42, 1.0)], [(0.42, 1.0), (0.04, 0.9)], [(0.45, 0.76), (0.45, 0.24)]]),
    'N': (0.88, [[(0.04, 0.82), (0.18, 0.98)], [(0.18, 0.98), (0.2, 0.06)], [(0.2, 0.06), (0.04, 0.0)], [(0.2, 0.92), (0.62, 0.08)], [(0.62, 0.02), (0.64, 0.92)], [(0.64, 0.92), (0.8, 1.02)], [(0.4, 0.36), (0.4, 0.14)]])}


def _textura(t, x0, z, h, texte, c, l):
    """`texte` de `x0` sur `l` mètres, droit (sans pente) et les lettres détachées ; le trait suit la plume large."""
    k = l / sum(TEXTURA[q][0] for q in texte); x = x0
    for q in texte:
        w, Q = TEXTURA[q]
        if Q: t.plume(x + 0.02 * h, x + (w - 0.1) * k, z, h, q, c, 0.125, 0.0, {q: (w - 0.1, Q)})
        x += w * k


def _lettres(t, x0, x1, z, h, texte, c, e=0.2, genre='plume'):
    """Capitales grasses à empattements de `x0` à `x1` : l'interlettre fait la largeur."""
    n = max(1, len(texte) - 1); brut = large(texte, 0.0, e) * h; esp = ((x1 - x0) - brut) / n / h
    ecrire(t.d, *t.P(x0, z), h * t.k, texte, c, e, max(-0.06, esp), genre)


# « LA ROSACE » : capitales à gros empattements, à nous. (avance, [(tracé, graisse)], [pavés des empattements]), hauteur 1
_E = ([(0.15, 0.0), (0.15, 1.0)], 0.24)
SLAB = {
    'L': (0.64, [_E, ([(0.15, 0.08), (0.56, 0.08)], 0.16)], [(0.0, 0.88, 0.36, 1.0), (0.0, 0.0, 0.6, 0.14), (0.49, 0.0, 0.62, 0.38)]),
    'A': (0.9, [([(0.14, 0.05), (0.44, 0.97)], 0.13), ([(0.43, 0.97), (0.72, 0.05)], 0.25), ([(0.25, 0.32), (0.6, 0.32)], 0.11)], [(0.0, 0.0, 0.3, 0.12), (0.54, 0.0, 0.9, 0.12), (0.32, 0.9, 0.56, 1.0)]),
    'R': (0.82, [_E, ([(0.15, 0.93), (0.48, 0.93), (0.63, 0.8), (0.63, 0.65), (0.48, 0.52), (0.15, 0.52)], 0.14), ([(0.62, 0.83), (0.62, 0.62)], 0.2), ([(0.4, 0.52), (0.66, 0.04)], 0.23)], [(0.0, 0.0, 0.34, 0.12), (0.0, 0.88, 0.2, 1.0), (0.54, 0.0, 0.82, 0.12)]),
    'S': (0.68, [([(0.55, 0.82), (0.43, 0.93), (0.24, 0.93), (0.12, 0.8), (0.13, 0.66), (0.28, 0.56), (0.48, 0.46), (0.57, 0.3), (0.53, 0.14), (0.38, 0.07), (0.2, 0.07), (0.09, 0.2)], 0.15), ([(0.17, 0.63), (0.52, 0.4)], 0.2)], [(0.5, 0.64, 0.64, 1.0), (0.02, 0.0, 0.16, 0.36)]),
    'C': (0.76, [([(0.63, 0.82), (0.5, 0.93), (0.32, 0.93), (0.16, 0.76), (0.13, 0.5), (0.16, 0.24), (0.32, 0.07), (0.52, 0.07), (0.68, 0.22)], 0.15), ([(0.15, 0.72), (0.15, 0.28)], 0.25)], [(0.58, 0.64, 0.72, 1.0)]),
    'E': (0.66, [_E, ([(0.15, 0.93), (0.58, 0.93)], 0.15), ([(0.15, 0.52), (0.45, 0.52)], 0.11), ([(0.15, 0.07), (0.6, 0.07)], 0.15)], [(0.0, 0.88, 0.2, 1.0), (0.0, 0.0, 0.2, 0.12), (0.5, 0.64, 0.64, 1.0), (0.52, 0.0, 0.66, 0.38), (0.38, 0.38, 0.47, 0.66)]),
    'O': (0.84, [], []),
    ' ': (0.34, [], [])}


def _relief(t, x0, x1, z, h):
    """« LA ROSACE » en relief : ombre portée, contour sombre, face pierre."""
    texte = 'LA ROSACE'; esp = 0.11; k = (x1 - x0) / (sum(SLAB[q][0] + esp for q in texte) - esp)
    face, sombre = (156, 154, 144), (34, 32, 30)
    for c, dx, dz, o, fond in ((sombre, 0.022, -0.022, 0.014, sombre), (sombre, 0.0, 0.0, 0.016, None), (face, 0.0, 0.0, 0.0, None)):
        x = x0
        for q in texte:
            w, traits, paves = SLAB[q]; P = lambda u, v: t.P(x + dx + u * k, z + dz + v * h)
            for T, g in traits: t.d.line([P(*p) for p in T], fill=c, width=round((g * h + 2 * o) * t.k), joint='curve')
            for u0, v0, u1, v1 in paves: t.d.polygon([P(u0 - o / k, v0 - o / h), P(u1 + o / k, v0 - o / h), P(u1 + o / k, v1 + o / h), P(u0 - o / k, v1 + o / h)], fill=c)
            if q == 'O':
                for (u0, v0, u1, v1), m, teinte in (((0.02, -0.01, 0.82, 1.01), o, c), ((0.29, 0.14, 0.55, 0.86), -o, fond or PIERRE_JEU)):
                    a, b = P(u0, v1), P(u1, v0); t.d.ellipse([a[0] - m * t.k, a[1] - m * t.k, b[0] + m * t.k, b[1] + m * t.k], fill=teinte)
            x += (w + esp) * k


def _feston(t, l, z, c, pas=0.16, creux=0.03):
    """Le liseré festonné en bas d'un lambrequin."""
    k = 0
    while k * pas < l:
        Q = [(k * pas + pas * i / 8, z + creux * (1 - math.sin(math.pi * i / 8))) for i in range(9)]
        t.d.line([t.P(*q) for q in Q], fill=c, width=max(1, round(0.018 * t.k))); k += 1


def images():
    """Les plaques des deux devantures."""
    r = {}
    r['cloitre008-rouge-r'], r['cloitre008-rouge-j'] = uni(ROUGE_R), uni(ROUGE_J)
    r['cloitre008-noir'] = uni(NOIR); r['cloitre008-pierre'] = uni(PIERRE_JEU)
    t = Panneau(LL_R, 0.62, 81.5, PIERRE_JEU); [t.rect(0, z, LL_R, z + 0.016, (168, 156, 130)) for z in (0.16, 0.46)]; _relief(t, 0.6, 4.65, 0.07, 0.5); r['cloitre008-rosace'] = t.fini()
    # lambrequin de La Rosace
    t = Panneau(LL_R, 0.42, 88, ROUGE_R); _feston(t, LL_R, 0.01, (168, 60, 62))
    for a, b, n, h in ((0.55, 1.02, 'CAFÉ', 0.135), (1.7, 3.3, 'LA ROSACE', 0.2), (4.05, 6.3, 'SANDWICHES', 0.2)): _lettres(t, a, b, 0.12, h, n, CREME)
    r['cloitre008-lambr-r'] = t.fini()
    # joue du store de La Rosace : « CAFÉ / SANDWICHES », un rouleau sombre, « GLACES CRÊPES »
    t = Panneau(*JOUE_R, 84, ROUGE_R)
    t.rect(0, 0.19, 1.05, 0.25, (46, 34, 34))
    _lettres(t, 0.3, 0.75, 0.46, 0.105, 'CAFÉ', CREME); _lettres(t, 0.08, 0.97, 0.3, 0.105, 'SANDWICHES', CREME, 0.17)
    _lettres(t, 0.04, 0.47, 0.05, 0.09, 'GLACES', CREME, 0.17); _lettres(t, 0.57, 1.01, 0.05, 0.09, 'CRÊPES', CREME, 0.17)
    r['cloitre008-joue-r'] = t.fini()
    # devanture de La Rosace : bois noir, glaces sombres, poignées, panneau marbré, lampes
    W, H = LL_R, 2.5
    t = Panneau(W, H, 30, NOIR)
    for a, b in ((0.22, 1.16), (1.26, 2.14), (2.22, 3.1), (3.21, 4.23), (5.81, 6.38)):
        t.rect(a, 0.12, b, 2.3, (32, 36, 40)); t.d.polygon([t.P(a + 0.02, 0.5), t.P(a + 0.3, 2.28), t.P(a + 0.45, 2.28), t.P(a + 0.02, 0.9)], fill=(46, 52, 58))
        t.rect(a, 1.84, b, 1.9, NOIR)
    for x in (2.04, 2.31): t.rect(x, 0.7, x + 0.035, 1.45, (168, 166, 160))
    t.rect(4.35, 0.2, 5.66, 1.92, (150, 154, 158))
    g = np.random.default_rng(8)
    for _ in range(70):
        x, z = g.uniform(4.38, 5.63), g.uniform(0.24, 1.86)
        q = [(x, z)]
        for _ in range(3): q.append((min(5.63, max(4.38, q[-1][0] + g.uniform(-0.12, 0.12))), min(1.88, max(0.24, q[-1][1] + g.uniform(-0.12, 0.12)))))
        t.d.line([t.P(*p) for p in q], fill=((96, 100, 108), (204, 206, 206), (118, 116, 120))[int(g.integers(3))], width=max(2, round(0.03 * t.k)))
    for x in (1.0, 2.8, 5.0): t.rect(x - 0.22, 2.12, x + 0.22, 2.24, (132, 134, 132)); t.rect(x - 0.18, 2.14, x + 0.18, 2.17, (60, 62, 62))
    r['cloitre008-front-r'] = t.fini()
    # lambrequin du Jongleur : la gothique, liseré clair festonné
    t = Panneau(LL_J, 0.56, 106, ROUGE_J); _feston(t, LL_J, 0.012, CREME, 0.15, 0.035)
    _textura(t, 0.32, 0.16, 0.2, 'Souvenirs', CREME, 0.98)
    _textura(t, 1.6, 0.14, 0.28, 'Au Jongleur de Notre Dame', CREME, 3.76)
    r['cloitre008-lambr-j'] = t.fini()
    t = Panneau(*JOUE_J, 90, ROUGE_J); _feston(t, 0.9, 0.012, CREME, 0.15, 0.035); _textura(t, 0.05, 0.2, 0.2, 'Souvenirs', CREME, 0.82)
    r['cloitre008-joue-j'] = t.fini()
    # devanture du Jongleur : rampe, quatre carrés blancs, vitrine haute pâle, grille en losanges entre deux miroirs, vitrine métal
    W, H = 5.4, 2.5
    t = Panneau(W, H, 38, (24, 22, 22))
    for x in (0.55, 1.95, 3.6, 4.8): t.rect(x - 0.17, 2.29, x + 0.17, 2.46, BLANC)
    t.rect(0.06, 1.5, W - 0.06, 2.22, (92, 86, 76)); t.rect(0.11, 1.54, W - 0.11, 2.18, (186, 180, 164))
    def maillot(x, z, fond, raie=None, motif=None):
        t.d.polygon([t.P(x + u, z + v) for u, v in ((0.08, 0.0), (0.08, 0.36), (0.0, 0.34), (0.0, 0.46), (0.12, 0.54), (0.36, 0.54), (0.48, 0.46), (0.48, 0.34), (0.4, 0.36), (0.4, 0.0))], fill=fond)
        if raie:
            for i in range(5): t.rect(x + 0.08, z + 0.05 + i * 0.09, x + 0.4, z + 0.085 + i * 0.09, raie)
        if motif: t.d.polygon([t.P(x + 0.24, z + 0.42), t.P(x + 0.32, z + 0.1), t.P(x + 0.16, z + 0.1)], fill=motif)
    for i, x in enumerate((0.16, 0.66, 1.16)): maillot(x, 1.57 + 0.03 * (i == 1), (232, 228, 218), (54, 60, 86), (170, 50, 46) if i != 1 else None)
    for i in range(7): t.rect(1.9 + i * 0.16, 1.58, 1.99 + i * 0.16, 2.16, (62, 56, 52) if i % 2 else (112, 102, 92))
    for x, fond in ((3.2, (228, 224, 212)), (4.9, (170, 190, 200))):               # deux affiches
        t.rect(x, 1.57, x + 0.4, 2.14, fond)
        t.d.polygon([t.P(x + 0.05, 1.93), t.P(x + 0.2, 2.08), t.P(x + 0.35, 1.93)], fill=(84, 88, 104))
        t.rect(x + 0.07, 1.68, x + 0.33, 1.93, (176, 160, 136)); t.rect(x + 0.07, 1.62, x + 0.33, 1.68, (160, 50, 46))
    maillot(3.7, 1.58, (30, 28, 30))
    for ray, c in ((0.11, (150, 140, 120)), (0.06, (30, 28, 30))): t.d.ellipse([*t.P(3.94 - ray, 1.88 + ray), *t.P(3.94 + ray, 1.88 - ray)], fill=c)
    maillot(4.32, 1.58, (234, 232, 226), motif=(60, 60, 66))
    # la grille
    t.rect(1.2, 0.04, W - 0.08, 1.46, (26, 24, 22))
    pas = 0.17
    for k in range(-12, 40):
        x = 1.2 + k * pas
        for s in (1, -1):
            x0, x1 = x, x + s * 1.42
            z0, z1 = 0.04, 1.46
            if max(x0, x1) < 1.2 or min(x0, x1) > W - 0.08: continue
            pts = [(x0 + (x1 - x0) * i / 40, z0 + (z1 - z0) * i / 40) for i in range(41)]
            pts = [p for p in pts if 1.2 <= p[0] <= W - 0.08]
            if len(pts) > 1: t.d.line([t.P(*pts[0]), t.P(*pts[-1])], fill=(128, 116, 94), width=max(2, round(0.022 * t.k)))
    for x in (2.3, 3.85):
        t.rect(x, 0.04, x + 0.42, 1.46, (238, 232, 214)); t.rect(x, 0.04, x + 0.42, 0.4, (150, 146, 136)); t.rect(x + 0.08, 0.5, x + 0.2, 0.82, (92, 90, 86))      # trouée : la rue claire à travers
    for x in (1.2, W - 0.12): t.rect(x, 0.04, x + 0.05, 1.46, (90, 84, 72))
    # la vitrine métal, à gauche
    t.rect(0.12, 0.08, 1.08, 1.46, (150, 150, 144)); t.rect(0.18, 0.14, 1.02, 1.4, (36, 40, 42))
    for z in (0.58, 1.0): t.rect(0.18, z, 1.02, z + 0.025, (150, 150, 144))
    t.d.polygon([t.P(0.22, 0.2), t.P(0.62, 1.36), t.P(0.76, 1.36), t.P(0.36, 0.2)], fill=(64, 70, 72))
    r['cloitre008-front-j'] = t.fini()
    return r


def _quad(F, nom, pts, normale, uv01=((0, 0), (1, 0), (1, 1), (0, 1))):
    """Un quadrilatère texturé libre : quatre points (s, d, z), la face vue du côté de `normale` ; `uv01` : le coin de la plaque de chacun."""
    a, b, c, e = F.R.uv(nom, 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(*p) for p in pts], normale, None, uv=[(a + (b - a) * u, c + (e - c) * v) for u, v in uv01])


def _store(F, s0, s1, zt, zl, d, lambr, joue, rouge, hl):
    """Store : pan incliné, lambrequin de `hl` à la saillie `d`, joues écrites des deux bouts."""
    t = F.t; n = F.n; zb = zl + hl
    _quad(F, rouge, [(s0, 0.1, zt), (s0, d, zb), (s1, d, zb), (s1, 0.1, zt)][::-1], (n[0] * 0.4, n[1] * 0.4, 1))
    F.mur(s0, s1, zl, zb, d, lambr)
    haut = zt - zl
    for s, g in ((s0, -1), (s1, 1)):
        P = [(s, 0.1, zl), (s, d, zl), (s, d, zb), (s, 0.1, zt)]; U = [(0, 0), (1, 0), (1, hl / haut), (0, 1)]
        if g > 0: P = [(s, d, zl), (s, 0.1, zl), (s, 0.1, zt), (s, d, zb)]; U = [(0, 0), (1, 0), (1, 1), (0, hl / haut)]
        _quad(F, joue, P, (t[0] * g, t[1] * g, 0), U)


def rosace(F, s0, s1, H):
    """Grandes lettres en relief, corniche noire, store rouge sombre, devanture noire toute vitrée."""
    zc = H - 0.66                                                                   # dessous de la corniche
    F.mur(s0, s1, H - 0.56, H + 0.06, 0.1, 'cloitre008-rosace')
    F.bloc(s0, s1, 0.0, 0.26, zc, zc + 0.1, (24, 24, 24), 'fgdh')
    F.mur(s0, s1, SLAB_H, zc, 0.04, 'cloitre008-front-r')
    for s, g in ((s0, 1), (s1, -1)): F.joue(s, -0.02, 0.1, 0, zc, NOIR, g)
    _store(F, s0 + 0.03, s1 - 0.03, zc, zc - 0.62, 1.15, 'cloitre008-lambr-r', 'cloitre008-joue-r', 'cloitre008-rouge-r', 0.42)


def jongleur(F, s0, s1, H):
    """Long store rouge à la gothique, rampe de carrés blancs, vitrine haute pâle et grille en losanges."""
    zc = H - 0.3
    F.mur(s0, s1, SLAB_H, zc - 0.62, 0.05, 'cloitre008-front-j')
    aplat(F, s0, s1, zc - 0.62, zc, 0.04, 'cloitre008-noir')
    F.bloc(s0, s1, 0.0, 0.16, zc, zc + 0.1, (120, 24, 30), 'fgdh')
    aplat(F, s0, s1, zc + 0.1, H + 0.02, 0.03, 'cloitre008-pierre')
    for s, g in ((s0, 1), (s1, -1)): F.joue(s, -0.02, 0.1, 0, zc, (60, 54, 46), g)
    _store(F, s0 + 0.02, s1 - 0.02, zc, zc - 0.72, 1.0, 'cloitre008-lambr-j', 'cloitre008-joue-j', 'cloitre008-rouge-j', 0.56)


FACADES = {'rosace': rosace, 'jongleur': jongleur}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'rosace': ((0.0, 2.3, -0.05, NOIR), (2.3, 2.9, 0.4, ROUGE_R), (2.9, None, 0.02, NOIR)),
        'jongleur': ((0.0, 2.3, -0.05, (60, 54, 46)), (2.3, 3.0, 0.4, ROUGE_J), (3.0, None, 0.02, (60, 54, 46)))}
