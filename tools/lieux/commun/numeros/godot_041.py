"""41, rue Godot-de-Mauroy (lieu `vignon`, T751). `qui_est_la.py` : Batsha reste, Chichisan a fermé (Sirene, 13 nov. 2025), Majouja le suit le même jour.
Batsha vu sur les photos Panoramax du 21 juin 2025, regardées seulement ; Majouja, ouvert après elles, n'est sur aucune : devanture sobre, rien de l'ancienne.
Mètres depuis le bord gauche vu de la rue (le sud) et depuis le trottoir.

Batsha (`barque`)
  police : « Batsha » en bas de casse grasse à empattements, B capitale, noir sur une planchette de bois orange, à droite du bandeau ; aucune ligne dessous
  couleurs : bois bleu nuit presque noir, planchette orange, store rayé bleu et blanc
  forme en gros : bandeau, store sur toute la largeur, fenêtre à gauche sur une allège pleine, porte vitrée à droite, pile étroite à gauche
  enseigne sur la rue : aucune
  signes distinctifs : le store à rayures, la carte sous cadre sur la pile de gauche, une affiche à petit store orange et blanc dans la vitre

Majouja (`pinson`), à confirmer : aucune photo, allure inventée
  police : « MAJOUJA » en capitales à empattements crème, « RESTAURANT » petit dessous, au milieu
  couleurs : bois vert sapin, lettres crème
  forme en gros : bandeau, deux fenêtres sur allège pleine de part et d'autre d'une porte vitrée
  enseigne sur la rue : aucune
  signes distinctifs : un filet crème sous le bandeau"""
import numpy as np
from PIL import Image, ImageDraw

import boutiques as BO
import grand_magasin as GM
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large
from zones_outils import SLAB_H

LIEU = 'vignon'
# les deux lignes de `LISTE` (`boutiques_vignon.py`) que ce numéro tient ; Majouja prend la place de l'ancien restaurant
LIGNES = {
    'barque': ('GO', 244.5, 4, 'barque', 'BATSHA', 'tables', 'T', 'F', dict(c=(22, 28, 50), st=(40, 50, 90))),
    'pinson': ('GO', 250, 3.6, 'majouja', 'MAJOUJA', 'tables', 'T', 'G', dict(c=(40, 70, 54)))}

NUIT, SAPIN, CREME = (30, 33, 44), (40, 70, 54), (238, 226, 196)
ORANGE, ENCRE, RAIE, BLANC = (240, 118, 40), (0, 0, 0), (54, 60, 126), (232, 232, 230)

# « Batsha » à nous : pleins et empattements, x de gauche à droite, hauteur 1 = la capitale, bas de casse à 0,66 ; (avance, formes)
# r : rectangle ; t : trait (points, épaisseur) ; o : anneau (centre, rayons, épaisseurs de côté et de dessus, part gardée à droite de x)
LETTRES = {
    'B': (0.72, [('r', 0.05, 0.0, 0.24, 1.0), ('r', 0.0, 0.93, 0.3, 1.0), ('r', 0.0, 0.0, 0.3, 0.07), ('o', 0.3, 0.745, 0.29, 0.255, 0.17, 0.075, 0.22), ('o', 0.32, 0.29, 0.34, 0.29, 0.19, 0.075, 0.22)]),
    'a': (0.6, [('o', 0.24, 0.2, 0.22, 0.21, 0.16, 0.08, 0.0), ('r', 0.34, 0.0, 0.5, 0.5), ('t', ((0.09, 0.56), (0.2, 0.62), (0.34, 0.61), (0.42, 0.52), (0.42, 0.4)), 0.1), ('r', 0.42, 0.0, 0.57, 0.07)]),
    't': (0.45, [('r', 0.09, 0.14, 0.26, 0.84), ('r', 0.0, 0.57, 0.42, 0.66), ('t', ((0.175, 0.2), (0.21, 0.07), (0.3, 0.04), (0.39, 0.09)), 0.1)]),
    's': (0.5, [('t', ((0.39, 0.55), (0.28, 0.63), (0.13, 0.6), (0.09, 0.5), (0.14, 0.41)), 0.09), ('t', ((0.14, 0.41), (0.33, 0.27)), 0.15), ('t', ((0.33, 0.27), (0.39, 0.16), (0.33, 0.05), (0.17, 0.03), (0.06, 0.11)), 0.09),
                ('r', 0.36, 0.47, 0.43, 0.65), ('r', 0.03, 0.01, 0.1, 0.19)]),
    'h': (0.66, [('r', 0.07, 0.0, 0.24, 1.0), ('r', 0.0, 0.93, 0.16, 1.0), ('r', 0.0, 0.0, 0.31, 0.07), ('t', ((0.2, 0.5), (0.32, 0.61), (0.44, 0.6), (0.49, 0.47)), 0.1), ('r', 0.41, 0.0, 0.57, 0.48), ('r', 0.34, 0.0, 0.64, 0.07)])}


def serifs(t, x, z, h, texte, c):
    """`texte` en lettres grasses à empattements, pied en `z`, capitale de `h`, centré sur `x`."""
    l = sum(LETTRES[q][0] for q in texte); x -= l * h / 2
    for q in texte:
        for f in LETTRES[q][1]:
            P = lambda u, v, x=x: t.P(x + u * h, z + v * h)
            if f[0] == 'r': t.d.rectangle([*P(f[1], f[4]), *P(f[3], f[2])], fill=c)
            elif f[0] == 't':
                w = f[2] * h * t.k; R = [P(*p) for p in f[1]]; t.d.line(R, fill=c, width=round(w), joint='curve'); [t.d.ellipse([u - w / 2, v - w / 2, u + w / 2, v + w / 2], fill=c) for u, v in (R[0], R[-1])]
            else:
                _, cx, cz, rx, rz, ex, ez, coupe = f; m = Image.new('L', t.im.size, 0); d = ImageDraw.Draw(m)
                d.ellipse([*P(cx - rx, cz + rz), *P(cx + rx, cz - rz)], fill=255); d.ellipse([*P(cx - rx + ex, cz + rz - ez), *P(cx + rx - ex, cz - rz + ez)], fill=0)
                if coupe: d.rectangle([0, 0, P(coupe, 0)[0], m.size[1]], fill=0); d.rectangle([*P(0.2, cz + rz), *P(cx + 0.01, cz + rz - ez)], fill=255); d.rectangle([*P(0.2, cz - rz + ez), *P(cx + 0.01, cz - rz)], fill=255)
                t.im.paste(c, (0, 0), m)
        x += LETTRES[q][0] * h


def images():
    """Les plaques des deux devantures, pour la feuille des boutiques."""
    r = {'godot041-nuit': uni(NUIT), 'godot041-sapin': uni(SAPIN), 'godot041-creme': uni(CREME)}
    # la planchette : bois orange à veines, nom noir
    t = Panneau(1.1, 0.5, 150, ORANGE)
    for k in range(14): z = 0.015 + 0.034 * k; t.rect(0, z, 1.1, z + 0.007 + 0.005 * (k % 3), tuple(min(255, v + (-22, 14, -14)[k % 3]) for v in ORANGE))
    serifs(t, 0.55, 0.133, 0.234, 'Batsha', ENCRE); r['godot041-planche'] = t.fini()
    s = Panneau(3.9, 0.2, 100, BLANC)                                                # la toile du store : 17 bandes blanches, comme sur la photo
    for k in range(0, 33, 2): s.rect(k * 3.9 / 33, 0, (k + 1) * 3.9 / 33, 0.2, RAIE)
    r['godot041-store'] = s.fini()
    a = Panneau(0.56, 0.8, 70, (24, 26, 34))                                          # l'affiche de la vitre : petit store orange et blanc à festons, des lignes
    for k in range(7): c = ((226, 92, 50), BLANC)[k % 2]; a.rect(0.08 * k, 0.69, 0.08 * k + 0.08, 0.79, c); a.d.ellipse([*a.P(0.08 * k, 0.73), *a.P(0.08 * k + 0.08, 0.65)], fill=c)
    for z, x, e, c in ((0.53, 0.05, 0.06, (80, 130, 220)), (0.43, 0.09, 0.06, (232, 108, 40)), (0.32, 0.12, 0.025, (220, 220, 220)), (0.25, 0.08, 0.035, (232, 108, 40)), (0.17, 0.13, 0.025, (232, 108, 40)), (0.07, 0.1, 0.035, (80, 130, 220))): a.rect(x, z, 0.56 - x, z + e, c)
    r['godot041-affiche'] = a.fini()
    m = Panneau(0.36, 0.6, 62, (16, 18, 28)); m.rect(0.02, 0.02, 0.34, 0.58, (44, 56, 92)); m.rect(0.07, 0.48, 0.29, 0.54, BLANC)
    for k in range(6): m.rect(0.07 + 0.02 * (k % 2), 0.08 + 0.062 * k, 0.29 - 0.02 * (k % 2), 0.098 + 0.062 * k, (170, 180, 204))
    r['godot041-carte'] = m.fini()
    b = Panneau(2.5, 0.62, 100, SAPIN)
    for texte, h, z, e, esp in (('MAJOUJA', 0.3, 0.24, 0.15, 0.3), ('RESTAURANT', 0.1, 0.06, 0.13, 0.55)):
        ecrire(b.d, *b.P(1.25 - large(texte, esp) * h / 2, z), h * b.k, texte, CREME, e, esp, 'plume')
    r['godot041-majouja'] = b.fini()
    return r


def interieur(F, cle, a, b, vitrines, zs, zh):
    """La pièce de la boutique telle qu'elle était (fond, sol, joues, objets), une seule de `a` à `b`, porte comprise : on ne la redessine pas."""
    q = BO.BOUTIQUES[cle]; fond, sol, mur, P = BO.garnir(q); prof = BO.PROF[q['rang']]; F.boite(a, b, 0.05, zh, prof, fond, sol, mur)
    k = 0
    for x, y in vitrines: k = F.etaler(x, y, zs, prof, P, q['rang'], k)


def porte(F, a, b, zh, bois):
    """Porte vitrée au nu du bois : montants, soubassement, traverse, poignée dorée, une seule glace."""
    for x0, x1, z0, z1 in ((a, a + 0.11, 0.05, zh), (b - 0.11, b, 0.05, zh), (a + 0.11, b - 0.11, 0.05, 0.34), (a + 0.11, b - 0.11, 2.25, 2.35)): aplat(F, x0, x1, z0, z1, 0.03, bois)
    F.pan(b - 0.22, b - 0.18, 0.95, 1.4, 0.04, GM.OR); F.verre(a, b, 0.34, zh, 0.0, False)


def batsha(F, s0, s1, H):
    """Bois bleu nuit, planchette orange à droite, store rayé, fenêtre sur allège à gauche, porte vitrée à droite."""
    k = (s1 - s0) / 4.0; X = lambda m: s0 + m * k; zs, zh = 0.95, 2.45
    bois = lambda a, b, z0, z1, d=0.1: aplat(F, X(a), X(b), z0, z1, d, 'godot041-nuit')
    interieur(F, 'barque', X(0.62), X(3.74), ((X(0.62), X(2.14)),), zs, zh); F.verre(X(0.62), X(2.14), zs, zh, 0.0, False)
    porte(F, X(2.3), X(3.74), zh, 'godot041-nuit')
    bois(0.62, 2.14, 0, zs, 0.08); F.plat(X(0.62), X(2.14), 0.0, 0.11, zs, NUIT)
    for a, b in ((0, 0.62), (2.14, 2.3), (3.74, 4.0)): bois(a, b, 0, zh)
    bois(0, 4.0, zh, H - 0.08); F.bloc(s0, s1, 0.0, 0.16, H - 0.08, H, NUIT, 'fh')
    F.joue(s0, -0.02, 0.1, 0, H - 0.08, NUIT, -1); F.joue(s1, -0.02, 0.1, 0, H - 0.08, NUIT, 1)
    # planchette, puis le store : sa pente et son lambrequin dans la même toile
    F.mur(X(2.42), X(3.52), H - 0.62, H - 0.12, 0.13, 'godot041-planche')
    zb, zt, d1, a, b = 2.42, H - 0.7, 0.55, X(0.02), X(3.86); u0, u1, v0, v1 = F.R.uv('godot041-store', 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(a, d1, zb), F.q(b, d1, zb), F.q(b, 0.11, zt), F.q(a, 0.11, zt)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    F.mur(a, b, zb - 0.2, zb, d1, 'godot041-store')
    F.mur(X(1.1), X(1.66), 1.2, 2.0, 0.015, 'godot041-affiche'); F.mur(X(0.14), X(0.5), 1.05, 1.65, 0.115, 'godot041-carte')


def majouja(F, s0, s1, H):
    """Restaurant sans photo : bois vert sapin, deux fenêtres sur allège de part et d'autre de la porte, nom crème au milieu du bandeau."""
    k = (s1 - s0) / 3.6; X = lambda m: s0 + m * k; zs, zh = 0.7, 2.6
    bois = lambda a, b, z0, z1, d=0.1: aplat(F, X(a), X(b), z0, z1, d, 'godot041-sapin')
    V = ((X(0.2), X(1.22)), (X(2.38), X(3.4))); interieur(F, 'majouja', X(0.2), X(3.4), V, zs, zh)
    for a, b in ((0.2, 1.22), (2.38, 3.4)): F.verre(X(a), X(b), zs, zh, 0.0, False); bois(a, b, 0, zs, 0.08); F.plat(X(a), X(b), 0.0, 0.11, zs, SAPIN)
    porte(F, X(1.36), X(2.24), zh, 'godot041-sapin')
    for a, b in ((0, 0.2), (1.22, 1.36), (2.24, 2.38), (3.4, 3.6)): bois(a, b, 0, zh)
    bois(0, 3.6, zh, H - 0.08); F.bloc(s0, s1, 0.0, 0.16, H - 0.08, H, SAPIN, 'fh')
    F.joue(s0, -0.02, 0.1, 0, H - 0.08, SAPIN, -1); F.joue(s1, -0.02, 0.1, 0, H - 0.08, SAPIN, 1)
    z = max(zh + 0.1, (zh + H) / 2 - 0.31); F.mur(X(0.55), X(3.05), z, min(z + 0.62, H - 0.1), 0.115, 'godot041-majouja')
    aplat(F, X(0.2), X(3.4), zh + 0.03, zh + 0.07, 0.11, 'godot041-creme')


FACADES = {'barque': batsha, 'majouja': majouja}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'barque': ((0.0, 2.25, -0.05, NUIT), (2.25, 2.9, 0.02, RAIE), (2.9, None, 0.02, NUIT)), 'majouja': ((0.0, 2.6, -0.05, (30, 48, 38)), (2.6, None, 0.02, SAPIN))}
