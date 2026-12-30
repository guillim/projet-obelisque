"""102, rue Saint-Lazare (lieu `havre`, T971). Le restaurant de tacos a ouvert le 16 septembre 2025 (Sirene), à la place d'un coiffeur fermé ;
les photos Panoramax les plus récentes (13 août 2025) sont antérieures : devanture sobre de son métier, rien de l'ancien. Place réservée de 3,4 m.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

O'Tocos (`otocos`, ajoutée), restauration rapide : à confirmer (allure non vue ; couleurs de la chaîne prises de mémoire)
  police : « O'TOCOS » en capitales bâtons très grasses, blanches, droites, au bandeau, un peu à droite (la potence du voisin), les trois quarts de sa largeur
  couleurs : noir franc (bandeau, soubassement), blanc, montants et filet jaune vif (la voisine de gauche est toute noire)
  forme en gros : bandeau sur toute la largeur ; glace fixe, porte à droite
  enseigne sur la rue : aucune
  signes distinctifs : les montants jaunes et le filet sous le bandeau"""
from devantures_outils import Panneau, aplat, uni
from zones_outils import SLAB_H

LIEU = 'havre'
LIGNES = {'otocos': dict(place=[[60.1, 157.8], 3.4], metier='grill', rang='T')}

NOIR, BLANC, JAUNE, PIERRE, SOMBRE = (18, 17, 17), (255, 255, 255), (250, 196, 0), (214, 196, 166), (30, 26, 24)
ZH, ZF = 2.85, 3.55                                                                 # haut des glaces, haut du bandeau


def images():
    r = {n: uni(c) for n, c in (('stl102-noir', NOIR), ('stl102-jaune', JAUNE), ('stl102-pierre', PIERRE), ('stl102-fond', SOMBRE))}
    a = Panneau(3.4, 0.7, 60, NOIR); a.baton(0.8, 3.24, 0.11, 0.39, "O'TOCOS", BLANC, 0.22, 0.0, 0.34); r['stl102-nom'] = a.fini()
    return r


def tacos(F, s0, s1, H):
    """Bandeau noir au nom blanc, montants et filet jaunes, glace fixe et porte à droite sur un fond sombre."""
    a, b = s0 + 0.16, s1 - 0.16; p = b - 1.1
    F.mur(s0, s1, ZH, ZF, 0.12, 'stl102-nom'); F.plat(s0, s1, 0.0, 0.12, ZH, NOIR, False)
    if H > ZF: aplat(F, s0, s1, ZF, H, 0.09, 'stl102-pierre')
    aplat(F, s0, a, 0.0, ZH, 0.1, 'stl102-jaune'); aplat(F, b, s1, 0.0, ZH, 0.1, 'stl102-jaune')   # montants jaunes : le voisin de gauche est déjà tout noir
    # le fond en retrait est peint dans la feuille : t553 ne lit que les mailles texturées des boutiques
    aplat(F, a, b, SLAB_H, ZH, -0.6, 'stl102-fond'); F.joue(a, -0.6, 0.1, SLAB_H, ZH, SOMBRE, 1); F.joue(b, -0.6, 0.1, SLAB_H, ZH, SOMBRE, -1); F.plat(a, b, -0.6, 0.1, ZH, SOMBRE, False); F.verre(a, b, 0.55, ZH, 0.0, False)
    aplat(F, a, p, 0.0, 0.55, 0.05, 'stl102-noir'); aplat(F, p, p + 0.1, 0.0, ZH, 0.05, 'stl102-noir')
    aplat(F, a, b, 2.3, 2.4, 0.04, 'stl102-noir')
    aplat(F, a, b, ZH - 0.09, ZH - 0.01, 0.13, 'stl102-jaune')


FACADES = {'otocos': tacos}
LOIN = {c: () for c in FACADES}
