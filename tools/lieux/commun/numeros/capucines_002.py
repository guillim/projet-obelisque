"""2, boulevard des Capucines (lieu `capucines`, T922). `qui_est_la.py` (30 déc. 2026) : « Pathé Palace », photo du 29 oct. 2026, absent d'OpenStreetMap, Sirene sans enseigne : à dessiner.
Nom altéré : « Épathé Palace » (`commerces.md`). Le réaménagement récent de la façade est une œuvre protégée : entrée simple et originale, aux teintes de la photo ; aucun logo, aucun vrai film.
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Cinéma (`cap2-cinema`)
  police : le nom en capitales bâton grasses, blanches, sur une enseigne jaune orangé dans la baie haute de droite ; « CINEMA » et « BAR » en petites capitales orange espacées sur les linteaux blancs ; « PALACE » (à confirmer : pas lu sur la photo) petit sous le nom
  couleurs : pierre et menuiseries blanc cassé, vitres brun sombre, enseigne jaune orangé, lettres des linteaux orange, affiches sombres violettes et rouges
  forme en gros : deux baies entre trois piles claires, portes vitrées doubles en bas, linteau blanc, grande vitre au-dessus ; à droite la baie du cinéma, plus large, à gauche celle du bar
  enseigne sur la rue : marquise de verre à structure blanche sur toute la largeur, au-dessus des deux baies ; pas de potence
  signes distinctifs : l'enseigne jaune dans la vitre haute, les cadres d'affiches sur les piles, la marquise
L'emplacement et la largeur (4,6 m) sont ceux de la boutique d'avant ; la vraie entrée est plus large (à confirmer)."""
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

BLANC, PIERRE, SOMBRE = (232, 229, 220), (216, 211, 198), (46, 38, 36)
JAUNE, ORANGE, VERRE, FER = (255, 202, 16), (214, 92, 22), (58, 46, 42), (226, 236, 244)
L = 4.6
BAR, CINE = (0.26, 1.9), (2.38, 4.38)                                               # les deux baies (de, à), en mètres du front
ZP, ZL, MQ = 2.3, 2.7, 1.15                                                         # haut des portes, haut du linteau, saillie de la marquise


def lettres(t, x, z, h, l, texte, c, e, esp):
    """`texte` bâton centré sur `x`, pied en `z`, capitales de `h`, sur `l` mètres au plus."""
    w = large(texte, esp, e); k = min(1.0, l / (w * h))
    ecrire(t.d, *t.P(x - w * h * k / 2, z), h * k * t.k, texte, c, e, esp)


def images():
    r = {'cap002-blanc': uni(BLANC), 'cap002-pierre': uni(PIERRE), 'cap002-vitre': uni(VERRE)}
    t = Panneau(1.82, 0.72, 81, JAUNE)                                              # l'enseigne : le nom, « PALACE » dessous
    lettres(t, 0.91, 0.27, 0.34, 1.68, 'ÉPATHÉ', (255, 255, 255), 0.22, 0.14)
    lettres(t, 0.91, 0.04, 0.13, 1.3, 'PALACE', (255, 255, 255), 0.18, 0.55)
    r['cap002-nom'] = t.fini()
    for nom, texte, l in (('cap002-cinema', 'CINÉMA', 1.4), ('cap002-bar', 'BAR', 0.72)):
        t = Panneau(l, 0.32, 81, BLANC); lettres(t, l / 2, 0.05, 0.2, l - 0.08, texte, ORANGE, 0.18, 0.36); r[nom] = t.fini()
    a = Panneau(0.36, 0.64, 24, SOMBRE)                                             # une affiche sans film : des aplats
    a.rect(0.04, 0.04, 0.32, 0.6, (104, 46, 112)); a.d.ellipse([*a.P(0.08, 0.5), *a.P(0.28, 0.26)], fill=(218, 74, 70)); a.rect(0.07, 0.09, 0.29, 0.15, (238, 200, 120))
    r['cap002-affiche'] = a.fini()
    return r


def facade(F, s0, s1, H):
    """Trois piles claires, deux baies à portes doubles, linteaux blancs à lettres orange, vitres hautes, enseigne jaune à droite, marquise de verre."""
    k = (s1 - s0) / L; X = lambda m: s0 + m * k
    zm = H - 0.2
    for a, b in ((0.0, BAR[0]), (BAR[1], CINE[0]), (CINE[1], L)): aplat(F, X(a), X(b), 0.0, H, 0.08, 'cap002-pierre')
    for a, b in (BAR, CINE):
        x, y, m = X(a), X(b), X((a + b) / 2)
        aplat(F, x, y, 0.0, H, -0.2, 'cap002-vitre'); F.verre(x, y, 0.1, zm, -0.05, False)
        F.joue(x, -0.2, 0.08, 0.0, H, PIERRE, 1); F.joue(y, -0.2, 0.08, 0.0, H, PIERRE, -1)
        for u, v in ((x, x + 0.08), (m - 0.07, m + 0.07), (y - 0.08, y)): aplat(F, u, v, 0.0, ZP, 0.0, 'cap002-blanc')
        aplat(F, x, y, 0.0, 0.16, 0.01, 'cap002-blanc')
        aplat(F, x, y, ZP, ZL, 0.04, 'cap002-blanc')
        if a == BAR[0]: aplat(F, m - 0.035, m + 0.035, ZL, zm, 0.0, 'cap002-blanc')
    F.mur(X((BAR[0] + BAR[1]) / 2 - 0.36), X((BAR[0] + BAR[1]) / 2 + 0.36), ZP + 0.02, ZP + 0.34, 0.05, 'cap002-bar')
    F.mur(X((CINE[0] + CINE[1]) / 2 - 0.7), X((CINE[0] + CINE[1]) / 2 + 0.7), ZP + 0.02, ZP + 0.34, 0.05, 'cap002-cinema')
    z = ZL + max(0.02, (zm - ZL - 0.72) / 2)
    F.mur(X(CINE[0] + 0.09), X(CINE[1] - 0.09), z, min(zm - 0.02, z + 0.72), 0.02, 'cap002-nom')
    F.mur(X(1.96), X(2.32), 1.05, 1.69, 0.1, 'cap002-affiche')
    F.mur(X(BAR[0] + 0.14), X(BAR[0] + 0.5), 1.05, 1.69, 0.02, 'cap002-affiche')
    F.bloc(s0, s1, 0.0, 0.35, 0.0, 0.16, (176, 170, 158), 'fhj')                  # la marche de pierre d'avant : sans elle, `marche-mur-invisible`
    # la marquise : rive blanche, dessous de verre gris à fers blancs, deux joues
    aplat(F, s0, s1, zm, zm + 0.13, MQ, 'cap002-blanc')
    F.plat(s0, s1, 0.08, MQ, zm, FER, False); F.plat(s0, s1, 0.08, MQ, zm + 0.13, BLANC)
    F.joue(s0, 0.08, MQ, zm, zm + 0.13, BLANC, -1); F.joue(s1, 0.08, MQ, zm, zm + 0.13, BLANC, 1)
    for i in range(6): c = X(0.05 + i * (L - 0.16) / 5); F.plat(c, c + 0.06, 0.08, MQ, zm - 0.006, BLANC, False)


FACADES = {'cap2-cinema': facade}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'cap2-cinema': ((0.0, 2.3, -0.05, (92, 80, 72)), (2.3, 2.7, 0.04, BLANC), (2.7, 3.6, 0.0, JAUNE), (3.6, None, 0.3, BLANC))}
