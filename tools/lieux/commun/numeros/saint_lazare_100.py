"""100, rue Saint-Lazare (lieu `havre`, T971). Vu sur les photos Panoramax du 23 juillet 2025 (et du 17 juillet 2024), regardées seulement.
Mètres depuis le bord gauche vu de la rue (l'ouest) et depuis le trottoir. Banque sans nom propre en jeu (`enseignes.md`) : « BANQUE », notre emblème.

Banque (`banque2`)
  police : capitales bâtons grasses et serrées, brun-rouge très sombre, posées sur la pierre du linteau au-dessus de l'entrée, soulignées d'un filet rouge-orangé ; à droite
  couleurs : pierre crème très claire, grand panneau gris clair mat, rouge-orangé des carrés et du filet, cadres gris foncé
  forme en gros : à gauche un grand panneau gris plein (porte au tiers, distributeur) sous une grille d'aération à lames ; pilier ; baie étroite, gris-vert pâle ;
                  pierre ; à droite l'entrée sombre en retrait, encadrée, sous son linteau
  enseigne sur la rue : un carré rouge-orangé à plat devant la grille ; un second, plus bas, en potence sur le pilier (de biais en jeu), petite plaque dessous
  signes distinctifs : les deux carrés rouges à signe blanc (le nôtre : une pièce au-dessus d'une fente), la grille rayée, le mur presque aveugle"""
import math

from devantures_outils import Panneau, aplat, uni

LIEU = 'havre'

PIERRE, GRIS, ROUGE = (240, 232, 214), (184, 187, 190), (206, 62, 26)
CADRE, ENCRE, BLANC_B, GLACE = (78, 80, 84), (62, 30, 30), (255, 255, 255), (176, 180, 170)


def images():
    r = {'stl100-' + n: uni(c) for n, c in (('pierre', PIERRE), ('gris', GRIS), ('rouge', ROUGE), ('cadre', CADRE), ('glace', GLACE))}
    # le nom et son filet, peints sur la pierre
    a = Panneau(2.9, 0.56, 64, PIERRE)
    a.baton(0.1, 2.8, 0.13, 0.4, 'BANQUE', ENCRE, 0.23, 0.0, 0.5); a.rect(0.06, 0.02, 2.84, 0.09, ROUGE); r['stl100-nom'] = a.fini()
    # notre signe : une pièce blanche qui tombe dans la fente d'une tirelire, sur le rouge
    e = Panneau(0.6, 0.6, 62, ROUGE)
    e.d.ellipse([*e.P(0.17, 0.53), *e.P(0.43, 0.27)], outline=BLANC_B, width=round(0.065 * e.k))
    e.rect(0.09, 0.14, 0.51, 0.21, BLANC_B)
    r['stl100-signe'] = e.fini()
    # la grille : des lames horizontales, une bande étroite étirée en largeur
    g = Panneau(0.2, 0.8, 40, (150, 146, 138))
    for i in range(8): g.rect(0.0, 0.1 * i + 0.01, 0.2, 0.1 * i + 0.055, (60, 58, 56))
    r['stl100-grille'] = g.fini()
    # le distributeur : encadrement clair, écran sombre, clavier
    t = Panneau(0.6, 0.8, 24, (150, 152, 156)); t.rect(0.08, 0.36, 0.52, 0.72, (40, 44, 52)); t.rect(0.14, 0.14, 0.46, 0.26, (96, 98, 102)); r['stl100-dab'] = t.fini()
    return r


def vif(F, P, nom):
    """Un carré rouge-orangé tourné vers le ciel pour la lumière : de face, il sortait brique (mesuré en jeu : 166, 54, 8)."""
    u0, u1, v0, v1 = F.R.uv(nom, 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(*p) for p in P], (F.jour[0] * 0.5, F.jour[1] * 0.5, 0.87), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def potence(F, s, z, d0=0.12, l=0.72, h=0.72):
    """Le second carré, en potence de biais (35° du mur) : de face depuis la chaussée, il montre encore son signe (à angle droit, un trait)."""
    c, n = math.cos(math.radians(35)), math.sin(math.radians(35)); p, q = (s, d0), (s + l * c, d0 + l * n)
    for g, (x, y) in ((1, (p, q)), (-1, (q, p))):
        dx, dd = -0.05 * n * g, 0.05 * c * g
        vif(F, [(x[0] + dx, x[1] + dd, z), (y[0] + dx, y[1] + dd, z), (y[0] + dx, y[1] + dd, z + h), (x[0] + dx, x[1] + dd, z + h)], 'stl100-signe')
    vif(F, [(q[0] - 0.05 * n, q[1] + 0.05 * c, z), (q[0] + 0.05 * n, q[1] - 0.05 * c, z), (q[0] + 0.05 * n, q[1] - 0.05 * c, z + h), (q[0] - 0.05 * n, q[1] + 0.05 * c, z + h)], 'stl100-rouge')
    vif(F, [(p[0], p[1], z - 0.26), (q[0], q[1], z - 0.26), (q[0], q[1], z - 0.06), (p[0], p[1], z - 0.06)], 'stl100-rouge')       # la petite plaque dessous
    F.bloc(s - 0.03, s + 0.03, 0.0, d0, z + h * 0.36, z + h * 0.64, CADRE, 'gdb')


def banque(F, s0, s1, H):
    """Mur de pierre claire presque aveugle : panneau gris sous sa grille, pilier à la potence rouge, baie étroite, entrée sous « BANQUE »."""
    import boutiques as BO
    k = (s1 - s0) / 12.0; X = lambda m: s0 + m * k
    P = lambda a, b, z0, z1, d, n: aplat(F, a, b, z0, z1, d, 'stl100-' + n)
    zh = 2.72; zg = H - 0.06
    # la pierre : piliers, linteaux et bandeau
    for a, b in ((0.0, 0.4), (5.2, 6.45), (7.45, 8.6), (11.55, 12.0)): P(X(a), X(b), 0.0, zg, 0.09, 'pierre')
    P(s0, s1, zg, H, 0.09, 'pierre')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.09, 0.0, H, PIERRE, g)
    # le grand panneau gris : cadre foncé, porte dessinée par ses joints, poignée, distributeur ; la grille au-dessus
    P(X(0.4), X(5.2), 0.0, zh, 0.04, 'cadre'); P(X(0.48), X(5.12), 0.07, zh - 0.07, 0.05, 'gris')
    for a in (0.5, 2.1): P(X(a), X(a) + 0.05, 0.07, 2.05, 0.055, 'cadre')
    P(X(0.5), X(2.1) + 0.05, 2.05, 2.1, 0.055, 'cadre'); P(X(1.75), X(2.0), 0.98, 1.06, 0.065, 'cadre')
    F.mur(X(3.75), X(4.75), 0.68, 1.35, 0.065, 'stl100-dab')
    F.mur(X(0.6), X(5.0), zh + 0.06, zg, 0.06, 'stl100-grille'); P(X(0.4), X(0.6), zh, zg, 0.06, 'pierre'); P(X(5.0), X(5.2), zh, zg, 0.06, 'pierre'); P(X(0.4), X(5.2), zh, zh + 0.06, 0.06, 'pierre')
    a, b = X(3.05), X(3.95); vif(F, [(a, 0.11, H - 0.76), (b, 0.11, H - 0.76), (b, 0.11, H - 0.04), (a, 0.11, H - 0.04)], 'stl100-signe')
    # le pilier : le second carré, plus bas que le premier
    potence(F, X(5.35), 2.2)
    # la baie étroite, à verre dépoli, la pierre au-dessus
    P(X(6.45), X(7.45), 0.0, 2.2, 0.02, 'gris'); P(X(6.52), X(7.38), 0.12, 2.12, 0.03, 'glace'); P(X(6.45), X(7.45), 2.2, zg, 0.09, 'pierre')
    # l'entrée : linteau au nom, joues, porte vitrée en retrait ; la pièce du lieu derrière elle
    a, b = X(8.6), X(11.55); zp = 2.55
    P(a, b, zp, zg, 0.09, 'pierre'); m = (a + b) / 2; F.mur(m - 1.45, m + 1.45, zp + 0.08, zp + 0.64, 0.1, 'stl100-nom')
    r = -0.45; ombre = (150, 143, 130)
    F.joue(a, r, 0.09, 0.0, zp, ombre, 1); F.joue(b, r, 0.09, 0.0, zp, ombre, -1); F.plat(a, b, r, 0.09, zp, CADRE, False)
    q = BO.BOUTIQUES['banque2']; fond, sol, mur, _ = BO.garnir(q); prof = 1.0                                          # 50 cm au moins derrière la glace en retrait
    F.boite(a, b, 0.05, zp, prof, fond, sol, mur); F.verre(a, b, 0.05, zp, r, False, prof)
    # la porte vitrée sombre, comme sur la photo : on ne voit rien au travers (ni meuble ni affiche, aucune pièce posée), ses montants clairs
    P(a, b, 0.0, zp, r + 0.01, 'cadre')
    for x in (a + 0.05, m - 0.55, m + 0.5, b - 0.1): P(x, x + 0.05, 0.0, zp - 0.45, r + 0.02, 'gris')
    P(a, b, zp - 0.45, zp - 0.4, r + 0.02, 'gris'); P(m - 0.12, m - 0.06, 0.9, 1.35, r + 0.02, 'gris')
    for x in (a - 0.08, b): P(x, x + 0.08, 0.0, zp, 0.1, 'cadre')                                                      # l'encadrement
    P(a - 0.08, b + 0.08, zp - 0.06, zp + 0.02, 0.1, 'cadre')

FACADES = {'banque2': banque}
LOIN = {'banque2': ()}
