"""10, rue du Havre (lieu `havre`, T971) : un seul commerce à vitrine (le Photomaton d'OpenStreetMap, une cabine, n'a pas de devanture).
Vu sur les photos Panoramax du 15 octobre 2026, regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Frying Tiger (`lynx`) : bazar
  police : minuscules épaisses et rondes, qui dansent (chaque lettre un peu penchée ou décalée), en brun rouge plein (la face claire cernée de la photo ne se lisait pas à dix mètres, et recopiait l'enseigne vue) ; « copenhagen », plus petit dessous sur la photo, se mêlait aux jambages à cette taille : retiré
  couleurs : pierre peinte crème partout, montants et soubassement bleu vert presque noirs, lettres brun rouge
  forme en gros : large bandeau crème ; à gauche une grande vitrine, un large trumeau crème mouluré, puis la baie d'entrée (vitre, porte double, vitre) ; petit trumeau à droite
  enseigne sur la rue : aucune potence
  vitrines : étagères de petits produits colorés jusqu'à mi-hauteur sur fond sombre ; porte en retrait
  signes distinctifs : le nom au-dessus de l'entrée seulement, les moulures du bandeau, l'affiche claire à pastille bleue collée à gauche de la porte
Non dessinés : les autocollants de saison (citrouilles) et le monogramme de la marque sur la vitre droite."""
import math
import random

from devantures_outils import Panneau, aplat
from zones_outils import SLAB_H

LIEU = 'havre'
LV, HV = 1.8, 1.32                                                                   # un pan d'étagères

# une seule plaque de teintes : chaque aplat y lit sa case
COULEURS = dict(creme=(220, 216, 208), moulure=(142, 137, 127), clair=(248, 246, 240), sombre=(34, 32, 32), vert=(18, 40, 54), jaune=(236, 204, 80), rose=(226, 120, 140), bleu=(36, 90, 190), blanc=(244, 244, 240))
CREME, VERT = COULEURS['creme'], COULEURS['vert']
BORDEAUX = (112, 28, 30)
LN, HN = 3.0, 0.62                                                                 # le nom


def rond(cx, cy, rx, ry, a0=0, a1=360): return [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a))) for a in range(a0, a1 + 1, 20)]


# Nos minuscules rondes : (avance, chemins), œil de 1, hampes à 1,5, jambages à -0,5
LETTRES = {
    'f': (0.56, [[(0.52, 1.36), (0.34, 1.42), (0.2, 1.24), (0.2, 0.0)], [(0.0, 0.92), (0.48, 0.92)]]),
    'r': (0.56, [[(0.06, 0.95), (0.06, 0.0)], [(0.06, 0.55), (0.24, 0.92), (0.52, 0.9)]]),
    'y': (0.7, [[(0.04, 0.95), (0.04, 0.4), (0.18, 0.1), (0.42, 0.08), (0.64, 0.3)], [(0.66, 0.95), (0.66, -0.06), (0.5, -0.32), (0.12, -0.3)]]),
    'i': (0.12, [[(0.06, 0.95), (0.06, 0.0)], [(0.06, 1.36), (0.07, 1.36)]]),
    'n': (0.68, [[(0.04, 0.95), (0.04, 0.0)], [(0.04, 0.62), (0.2, 0.92), (0.46, 0.96), (0.64, 0.74), (0.66, 0.0)]]),
    'h': (0.68, [[(0.04, 1.34), (0.04, 0.0)], [(0.04, 0.62), (0.2, 0.92), (0.46, 0.96), (0.64, 0.74), (0.66, 0.0)]]),
    'g': (0.74, [rond(0.34, 0.54, 0.34, 0.42), [(0.7, 0.96), (0.7, -0.04), (0.52, -0.3), (0.14, -0.26)]]),
    't': (0.52, [[(0.18, 1.3), (0.18, 0.18), (0.34, 0.0), (0.5, 0.08)], [(0.0, 0.92), (0.46, 0.92)]]),
    'e': (0.72, [[(0.04, 0.5), (0.68, 0.5), (0.62, 0.8), (0.36, 0.97), (0.1, 0.82), (0.0, 0.5), (0.1, 0.16), (0.36, 0.01), (0.66, 0.12)]]),
    'c': (0.66, [rond(0.38, 0.49, 0.38, 0.48, 60, 300)]),
    'o': (0.74, [rond(0.37, 0.49, 0.37, 0.48)]),
    'p': (0.74, [[(0.04, 0.95), (0.04, -0.3)], rond(0.39, 0.49, 0.34, 0.46)]),
    'a': (0.72, [rond(0.34, 0.45, 0.34, 0.42), [(0.68, 0.95), (0.68, 0.0)]]),
    ' ': (0.26, []),
}


def mot(p, x0, x1, z, texte, gras, graine, c, vif=1.0, air=0.04):
    """`texte` de `x0` à `x1`, pied en `z` : traits ronds pleins, chaque lettre penchée et décalée à sa façon."""
    R = random.Random(graine); jeu = gras + air
    u = (x1 - x0) / (sum(LETTRES[q][0] + jeu for q in texte) - air); r = gras * u / 2 * p.k; x = x0 + gras * u / 2
    for q in texte:
        av, T = LETTRES[q]; a = math.radians(R.uniform(-7, 7) * vif); saut = R.uniform(-0.07, 0.07) * vif; co, si = math.cos(a), math.sin(a)
        for Q in T:
            P = [p.P(x + (av / 2 + (s - av / 2) * co - (v - 0.5) * si) * u, z + (0.5 + saut + (s - av / 2) * si + (v - 0.5) * co) * u) for s, v in Q]
            p.d.line(P, fill=c, width=round(2 * r), joint='curve')
            for X, Y in P: p.d.ellipse([X - r, Y - r, X + r, Y + r], fill=c)
        x += (av + jeu) * u


def rayons():
    """La vitrine vue de la rue : trois étagères blanches de petits produits colorés, sur fond sombre."""
    R = random.Random(10); t = Panneau(LV, HV, 32, COULEURS['sombre'])
    teintes = ((236, 204, 80), (226, 120, 140), (60, 130, 200), (90, 170, 110), (232, 120, 50), (244, 244, 240), (170, 120, 190), (206, 60, 56))
    for z in (0.08, 0.53, 0.98):
        x = 0.02
        while x < LV - 0.1:
            l, h = R.uniform(0.09, 0.22), R.uniform(0.14, 0.32); c = R.choice(teintes)
            t.rect(x, z, x + l, z + h, c)
            if R.random() < 0.4: t.rect(x, z + h * 0.35, x + l, z + h * 0.6, (244, 244, 240))
            x += l + R.uniform(0.03, 0.06)
        t.rect(0, z - 0.07, LV, z, (232, 232, 226))
    return t


def images():
    t = Panneau(0.2 * len(COULEURS), 0.2, 20, VERT)
    for k, c in enumerate(COULEURS.values()): t.rect(0.2 * k, 0, 0.2 * k + 0.2, 0.2, c)
    p = Panneau(LN, HN, 62, CREME)
    mot(p, 0.06, 2.94, 0.18, 'frying tiger', 0.23, 4, BORDEAUX, air=0.17)
    return {'hav010-teintes': t.fini(), 'hav010-nom': p.fini(), 'hav010-rayons': rayons().fini()}


def P(F, a, b, z0, z1, d, c):
    k = list(COULEURS).index(c); aplat(F, a, b, z0, z1, d, ('hav010-teintes', ((k + 0.25) / len(COULEURS), (k + 0.75) / len(COULEURS)), (0.25, 0.75)))


def moulure(F, a, b, z0, z1, d, e=0.065):
    """Le cadre d'un panneau : ombre dessous et à droite, jour dessus et à gauche."""
    P(F, a, b, z0, z0 + e, d, 'moulure'); P(F, b - e, b, z0, z1, d, 'moulure'); P(F, a, b, z1 - e, z1, d, 'clair'); P(F, a, a + e, z0, z1, d, 'clair')


def bazar(F, s0, s1, H):
    """Le bandeau crème mouluré, la vitrine à gauche, le trumeau, la baie d'entrée et le nom au-dessus d'elle."""
    import boutiques as BO
    X = lambda m: s0 + m * (s1 - s0) / 10.8
    zb, zh = 2.72, min(3.9, H - 0.12)
    va, vb, ea, eb = X(0.3), X(3.95), X(5.2), X(10.2)                                 # la vitrine de gauche, la baie d'entrée
    for a, b in ((s0, va), (vb, ea), (eb, s1)): P(F, a, b, 0.0, zb, 0.07, 'creme')
    P(F, s0, s1, zb, zh, 0.07, 'creme')
    P(F, s0, s1, zh, min(zh + 0.11, H), 0.14, 'clair'); P(F, s0, s1, zh - 0.05, zh, 0.11, 'sombre'); P(F, s0, s1, zh - 0.11, zh - 0.05, 0.1, 'moulure')
    if H > zh + 0.1: P(F, s0, s1, zh + 0.1, H, 0.06, 'creme')
    for a, b in ((0.3, 3.9), (4.05, 5.1), (5.35, 10.05)): moulure(F, X(a), X(b), zb + 0.14, zh - 0.19, 0.08)
    moulure(F, X(4.12), X(5.03), 0.62, 2.55, 0.08)
    x = (ea + eb) / 2; z = min(zb + 0.15, zh - HN - 0.06)
    F.mur(x - LN / 2, x + LN / 2, z, z + HN, 0.1, 'hav010-nom')
    # la salle que la boutique avait, derrière toute la devanture
    q = BO.BOUTIQUES['lynx']; fond, sol, mur, _ = BO.garnir(q); prof = BO.PROF[q['rang']]
    for a, b in ((va, vb), (ea, eb)): F.boite(a, b, SLAB_H, zb, prof, fond, sol, mur)
    pa, pb = X(6.65), X(8.75)
    for a, b, n in ((va, vb, 2), (ea, pa, 1), (pb, eb, 1)):                           # les vitrines : soubassement, fond sombre, étagères, cadre, glace
        P(F, a, b, 0.36 + HV, zb, -0.34, 'sombre')
        for k in range(n): F.mur(a + (b - a) * k / n, a + (b - a) * (k + 1) / n, 0.36, 0.36 + HV, -0.3, 'hav010-rayons', (0, min(1.0, (b - a) / n / LV)))
        P(F, a, b, 0.0, 0.36, 0.09, 'vert'); P(F, a, b, zb - 0.13, zb, 0.09, 'vert'); F.verre(a, b, 0.36, zb - 0.13, 0.02, False)
        for m in (a, b - 0.13): P(F, m, m + 0.13, 0.36, zb - 0.13, 0.09, 'vert')
    # la porte double en retrait, son imposte, sur le noir du magasin
    P(F, pa, pb, 0.0, zb, -0.55, 'sombre')
    for m, g in ((pa, 1), (pb, -1)): F.joue(m, -0.25, 0.09, 0.0, zb, VERT, g, 1.0)
    for m, l in ((pa, 0.16), ((pa + pb) / 2 - 0.09, 0.18), (pb - 0.16, 0.16)): P(F, m, m + l, 0.0, zb, -0.24, 'vert')
    for z0, z1 in ((2.32, 2.46), (zb - 0.12, zb), (0.0, 0.16)): P(F, pa, pb, z0, z1, -0.235, 'vert')
    for m in ((pa + pb) / 2 - 0.2, (pa + pb) / 2 + 0.15): P(F, m, m + 0.05, 0.6, 1.9, -0.21, 'blanc')
    F.verre(pa, pb, 0.16, zb, -0.26, False)
    # l'affiche claire et sa pastille, collée sur la vitre à gauche de la porte
    a = X(5.42); P(F, a, a + 0.86, 1.3, 2.32, 0.04, 'blanc'); P(F, a + 0.1, a + 0.45, 1.45, 1.9, 0.05, 'jaune')
    P(F, a + 0.45, a + 0.76, 1.55, 2.05, 0.05, 'rose'); P(F, a + 0.48, a + 0.82, 1.98, 2.2, 0.06, 'bleu')


FACADES = {'lynx': bazar}
LOIN = {c: () for c in FACADES}
