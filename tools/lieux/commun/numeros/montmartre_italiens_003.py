"""3, boulevard des Italiens (lieu `montmartre`, T895) : la salle de jeux. `qui_est_la.py` au n° 3 : Allianz (bureaux, porte à gauche, non dessinée) et
Village JouéClub (jouets, dans le passage) ; la salle est au n° 5 d'OpenStreetMap (2025-12-09) et porte la plaque « 5 » sur son pilier : la clef `mita3-jeux`
de `LISTE` est gardée. Photos Panoramax du 29 oct. 2026, regardées seulement. Nom de jeu : « La Tête dans les Rouages ». Le décor de nuages festonnés de la
photo n'est pas copié : un ciel à nous.
Mètres depuis le bord gauche vu de la rue, sur 24 m ; hauteurs pour une hauteur H de 3,73 m.

  police : « LA TETE DANS / LES ROUAGES » en capitales bâton très grasses, deux lignes, la seconde décalée à droite, lettres vertes et blanc bleuté mêlées, lumineuses,
           sur un écran bleu ciel qui remplit le haut de la baie du milieu ; l'écusson rond (rouage à nous, nom en lettres penchées) sur la baie de gauche
  couleurs : cadre gris clair, écrans bleu-violet lumineux, lettres vertes et blanches, intérieur sombre à lueurs de couleur
  forme en gros : trois grandes baies entre des piliers gris ; en haut un écran, en bas des portes vitrées (gauche), l'entrée ouverte en retrait (milieu), des vitres (droite)
  enseigne sur la rue : aucune potence, aucun store
  signes distinctifs : le nom en deux couleurs, l'écusson rond, les écrans bleu-violet, le filet lumineux sous les écrans"""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, glyphe, large

LIEU = 'montmartre'
CADRE, OMBRE, FILET = (214, 216, 222), (164, 168, 178), (150, 140, 255)
VERT, BLEU_PALE, BLANC = (60, 238, 116), (184, 214, 255), (255, 255, 255)
VIOLET, NUIT = (128, 128, 250), (24, 20, 40)
ECRAN_L, ECRAN_H = 6.6, 1.4
CIEL_L, CIEL_H = 11.0, 1.4
ECUSSON = 1.4


def lueur(t, liste, flou):
    """Ajoute des halos ronds (x, z, rayon, teinte) à la plaque."""
    L = Image.new('RGB', t.im.size, 0); d = ImageDraw.Draw(L)
    for x, z, r, c in liste: d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    L = L.filter(ImageFilter.GaussianBlur(flou * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)


def lisse(p, pas=8):
    """La plaque aux teintes arrondies : les fondus pèsent moitié moins dans le paquet."""
    a = p[0].astype(int); return (np.minimum(255, (a + pas // 2) // pas * pas).astype(np.uint8), *p[1:])


def degrade(t, haut, bas):
    n = t.im.size[1]; k = np.linspace(0, 1, n)[:, None, None]; a = np.array(haut) * (1 - k) + np.array(bas) * k
    t.im = Image.fromarray(np.repeat(a, t.im.size[0], 1).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)


def nuage(t, x, z, l, c):
    """Un petit cumulus à nous : ventre plat, trois bosses inégales, sans ourlet."""
    for dx, r in ((0.2, 0.15), (0.45, 0.25), (0.74, 0.17)):
        t.d.ellipse([*t.P(x + (dx - r) * l, z + 2 * r * l * 0.8), *t.P(x + (dx + r) * l, z)], fill=c)
    t.d.rounded_rectangle([*t.P(x, z + 0.16 * l), *t.P(x + l, z)], radius=0.08 * l * t.k, fill=c)


def lettres(t, x0, x1, z, h, texte, teintes, e=0.23):
    """`texte` de `x0` à `x1`, pied en `z`, au trait gras, chaque lettre de sa teinte."""
    W = [glyphe(q)[0] if q != ' ' else 0.2 for q in texte]; k = (x1 - x0 - e * h) / (sum(W) + 0.3 * (len(W) - 1)); x = x0 + e * h / 2; r = e * h / 2 * t.k; i = 0
    for q, w in zip(texte, W):
        if q != ' ':
            for Q in glyphe(q)[1]:
                R = [t.P(x + s * k, z + e * h / 2 + v * h * (1 - e)) for s, v in Q]
                for a, b in ((0, 1), (-1, -2)):
                    n = math.dist(R[a], R[b]) or 1.0; R[a] = tuple(p + (p - q_) / n * r * 0.6 for p, q_ in zip(R[a], R[b]))
                t.d.line(R, fill=teintes[i % len(teintes)], width=round(2 * r), joint='curve')
            i += 1
        x += (w + 0.3) * k


def ecran():
    """L'écran au nom : bleu ciel, nuées floues à nous, deux lignes décalées."""
    t = Panneau(ECRAN_L, ECRAN_H, 28, VIOLET); degrade(t, (20, 62, 170), (60, 140, 215))
    lueur(t, [(1.0, 0.25, 0.3, (60, 70, 80)), (5.8, 1.15, 0.3, (56, 66, 80))], 0.14)
    for z, x0, x1, texte, c in ((0.76, 0.16, 5.5, 'LA TETE DANS', (VERT, BLEU_PALE, VERT, BLEU_PALE, BLANC, VERT, VERT, BLEU_PALE, BLANC, VERT)),
                                 (0.15, 1.35, 6.45, 'LES ROUAGES', (BLANC, BLEU_PALE, VERT, BLEU_PALE, BLANC, VERT, BLEU_PALE, VERT, BLANC, VERT))):
        lettres(t, x0 + 0.03, x1 + 0.03, z - 0.03, 0.5, texte, ((6, 20, 70),) * 3, 0.27)     # ombre portée des lettres en relief
        lettres(t, x0, x1, z, 0.5, texte, c)
    return lisse(t.fini())


def ciel():
    """Les écrans sans nom : bleu-violet lumineux, cumulus à nous, inégaux."""
    t = Panneau(CIEL_L, CIEL_H, 5.5, VIOLET); degrade(t, (66, 72, 214), (148, 140, 255))
    for x, z, l, c in ((0.1, 0.05, 2.1, (232, 232, 255)), (1.9, 0.9, 0.9, (176, 176, 255)), (3.9, 0.12, 1.3, (204, 200, 255)), (4.8, 0.02, 2.0, (236, 236, 255)),
                       (7.0, 0.75, 1.2, (188, 186, 255)), (7.9, 0.04, 1.6, (222, 220, 255)), (9.6, 0.4, 1.3, (240, 240, 255))): nuage(t, x, z, l, c)
    return lisse(t.fini(), 10)


def ecusson():
    """Rond violet cerné de blanc : un rouage à nous et le nom sur trois lignes."""
    t = Panneau(ECUSSON, ECUSSON, 31, (108, 108, 236))
    for k in range(10):
        a = 2 * math.pi * k / 10; u, v = 0.7 + 0.2 * math.cos(a), 1.1 + 0.2 * math.sin(a); t.d.ellipse([*t.P(u - 0.05, v + 0.05), *t.P(u + 0.05, v - 0.05)], fill=BLANC)
    t.d.ellipse([*t.P(0.52, 1.28), *t.P(0.88, 0.92)], fill=BLANC); t.d.ellipse([*t.P(0.63, 1.17), *t.P(0.77, 1.03)], fill=(108, 108, 236))
    for z, h, texte in ((0.66, 0.22, 'La Tête'), (0.45, 0.16, 'dans les'), (0.19, 0.22, 'Rouages')):
        u = min(h, 0.98 / large(texte, 0.12, 0.15)); ecrire(t.d, *t.P((ECUSSON - large(texte, 0.12, 0.15) * u) / 2 - 0.02, z), u * t.k, texte, BLANC, 0.16, 0.12, pente=0.2)
    return t.fini()


def portes():
    """Les portes vitrées de gauche : montants d'alu, médaillons blancs sur les vantaux, lueurs rondes inégales dans le noir."""
    t = Panneau(7.2, 1.9, 8, (26, 20, 34))
    lueur(t, [(0.6, 0.9, 0.34, (120, 20, 30)), (1.5, 0.5, 0.2, (140, 70, 10)), (2.9, 1.3, 0.28, (30, 40, 150)), (4.3, 0.7, 0.36, (96, 30, 110)), (5.7, 1.15, 0.22, (140, 86, 14)), (6.6, 0.6, 0.3, (24, 60, 150))], 0.14)
    for x, z, r, c in ((0.55, 1.1, 0.07, (255, 90, 80)), (2.75, 1.45, 0.05, (110, 150, 255)), (3.1, 0.55, 0.09, (255, 180, 60)), (4.45, 0.82, 0.06, (240, 110, 250)), (5.8, 1.3, 0.04, (255, 220, 130)), (6.5, 0.5, 0.08, (90, 200, 255))):
        t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    for x in (0.0, 1.75, 3.55, 5.35, 7.12): t.rect(x, 0.0, x + 0.08, 1.9, CADRE)
    t.rect(0.0, 0.0, 7.2, 0.09, OMBRE)
    for x, z in ((2.65, 1.15), (4.45, 1.22), (6.25, 1.3)):
        for dx, dz, r in ((-0.17, 0.0, 0.17), (0.17, 0.0, 0.17), (0.0, 0.14, 0.2), (0.0, -0.1, 0.19)): t.d.ellipse([*t.P(x + dx - r, z + dz + r), *t.P(x + dx + r, z + dz - r)], fill=BLANC)
        t.d.ellipse([*t.P(x - 0.11, z + 0.11), *t.P(x + 0.11, z - 0.11)], outline=(90, 90, 200), width=round(0.06 * t.k))
    return lisse(t.fini(), 10)


def entree():
    """L'entrée ouverte : fond bleu-violet profond, une porte blanche à droite."""
    t = Panneau(5.8, 1.9, 6, NUIT)
    lueur(t, [(0.8, 0.5, 0.5, (40, 36, 160)), (2.4, 1.4, 0.3, (90, 30, 130)), (3.3, 0.6, 0.4, (20, 60, 150))], 0.2)
    for x, z, r, c in ((0.7, 1.25, 0.08, (120, 160, 255)), (1.9, 0.75, 0.11, (255, 90, 160)), (2.8, 1.35, 0.05, (255, 210, 110)), (3.5, 0.95, 0.07, (90, 230, 200))): t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    t.rect(4.1, 0.0, 5.3, 1.85, (206, 208, 224)); t.rect(4.3, 0.2, 5.1, 1.65, (108, 112, 140)); t.rect(4.55, 0.9, 4.85, 1.45, (50, 52, 80))
    return lisse(t.fini(), 10)


def vitres():
    """Les vitres de droite : montants, lueurs basses et dispersées, jamais celles de gauche."""
    t = Panneau(7.2, 1.9, 4, (30, 26, 48))
    lueur(t, [(1.1, 1.3, 0.26, (26, 50, 130)), (2.3, 0.4, 0.4, (90, 24, 100)), (4.9, 0.9, 0.3, (130, 50, 20)), (6.2, 1.45, 0.2, (20, 90, 120))], 0.18)
    for x, z, r, c in ((1.3, 1.2, 0.05, (130, 170, 255)), (2.5, 0.55, 0.09, (230, 110, 230)), (4.7, 0.8, 0.07, (255, 170, 80))): t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    for x in (0.0, 2.45, 4.75, 7.12): t.rect(x, 0.0, x + 0.08, 1.9, CADRE)
    return lisse(t.fini(), 10)


def images():
    return {'mon003-cadre': uni(CADRE), 'mon003-ombre': uni(OMBRE), 'mon003-filet': uni(FILET), 'mon003-ecran': ecran(), 'mon003-ciel': ciel(), 'mon003-ecusson': ecusson(),
            'mon003-portes': portes(), 'mon003-entree': entree(), 'mon003-vitres': vitres()}


def rond(F, nom, a, b, z0, z1, d, k=0.29):
    """La plaque taillée en octogone (trois trapèzes) : l'écusson est rond."""
    w, h = b - a, z1 - z0; u0, u1, v0, v1 = F.R.uv(nom, 0, 1, 0, 1)
    for p, q, bas, haut in ((0.0, k, (k, 1 - k), (0.0, 1.0)), (k, 1 - k, (0.0, 1.0), (0.0, 1.0)), (1 - k, 1.0, (0.0, 1.0), (k, 1 - k))):
        P = [(bas[0], p), (bas[1], p), (haut[1], q), (haut[0], q)]
        F.E._verser(F.E.rasant, [F.q(a + w * x, d, z0 + h * y) for x, y in P], (*F.jour, 0), None, uv=[(u0 + (u1 - u0) * x, v0 + (v1 - v0) * y) for x, y in P])


def salle(F, s0, s1, H):
    L = s1 - s0; X = lambda m: s0 + m * L / 24.0; Z = lambda z: z * (H - 0.02) / 3.71
    A, B, C = (0.55, 7.75), (8.45, 15.65), (16.35, 23.45)
    # cadre : quatre piliers clairs, la bande du haut, les retours
    for a, b in ((0.0, A[0]), (A[1], B[0]), (B[1], C[0]), (C[1], 24.0)): aplat(F, X(a), X(b), 0.0, Z(3.45), 0.14, 'mon003-cadre')
    for a, b in (A, B, C):
        for s, g in ((X(a), 1), (X(b), -1)): F.joue(s, -0.32, 0.14, 0.0, Z(1.9), OMBRE, g); F.joue(s, 0.0, 0.14, Z(1.9), Z(3.45), OMBRE, g)
        F.plat(X(a), X(b), -0.32, 0.09, Z(1.9), NUIT, False)
        aplat(F, X(a), X(b), Z(1.9), Z(2.03), 0.09, 'mon003-filet')
    aplat(F, s0, s1, Z(3.45), H - 0.02, 0.16, 'mon003-cadre'); F.plat(s0, s1, 0.0, 0.16, Z(3.45), OMBRE, False)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.16, 0.0, H - 0.02, CADRE, g)
    # écrans, un peu en avant de la glace
    F.mur(X(A[0]), X(A[1]), Z(2.03), Z(3.45), 0.05, 'mon003-ciel', (0.0, 7.2 / CIEL_L))
    F.mur(X(B[0]), X(B[1]), Z(2.03), Z(3.45), 0.1, 'mon003-ecran')
    F.mur(X(C[0]), X(C[1]), Z(2.03), Z(3.45), 0.05, 'mon003-ciel', (1 - 7.1 / CIEL_L, 1.0))
    rond(F, 'mon003-ecusson', X(3.2), X(3.2 + 1.7), Z(1.92), Z(3.45), 0.13)
    # rez-de-chaussée : portes, entrée en retrait, vitres
    F.mur(X(A[0]), X(A[1]), 0.0, Z(1.9), -0.32, 'mon003-portes')
    for s, g in ((X(B[0] + 0.7), 1), (X(B[1] - 0.7), -1)): F.joue(s, -0.55, -0.32, 0.0, Z(1.9), OMBRE, g)
    for a, b in ((B[0], B[0] + 0.7), (B[1] - 0.7, B[1])): aplat(F, X(a), X(b), 0.0, Z(1.9), -0.32, 'mon003-filet')
    F.mur(X(B[0] + 0.7), X(B[1] - 0.7), 0.0, Z(1.9), -0.55, 'mon003-entree'); F.plat(X(B[0] + 0.7), X(B[1] - 0.7), -0.55, -0.32, Z(1.9), NUIT, False)
    F.mur(X(C[0]), X(C[1]), 0.0, Z(1.9), -0.32, 'mon003-vitres')


FACADES = {'mita3-jeux': salle}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mita3-jeux': ((0.0, 1.9, -0.05, (40, 34, 56)), (1.9, 3.45, 0.05, VIOLET), (3.45, None, 0.1, CADRE))}
