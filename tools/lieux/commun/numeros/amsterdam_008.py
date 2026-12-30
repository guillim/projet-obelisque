"""8, rue d'Amsterdam (lieu `amsterdam`, T1042). `qui_est_la.py` : DESSINER (OpenStreetMap du 9 nov. 2026, rien de plus récent contre lui).
Vu sur les photos Panoramax du 23 juil. 2025 et du 15 oct. 2026, regardées seulement. Jeu : « okapi » (table des marques) ; lettres et affiche à nous.

  police : « okapi » en bas de casse, blanc, trait égal demi-gras, panses carrées à coins très ronds, hampes hautes ; au milieu du bandeau, sur chaque baie
  couleurs : bandeau bleu ardoise, vitres sombres à reflets, menuiseries et soubassement gris moyen, piles de pierre crème, porte en retrait presque noire
  forme en gros : deux baies entre piles : à gauche affiche, entrée à grille, vitre étroite ; à droite une grande vitre en trois ; bandeau bleu au-dessus de chacune
  enseigne sur la rue : petit drapeau bleu « okapi » sur la pile de droite
  signes distinctifs : l'affiche sombre à noms blancs et rond de couleurs derrière la vitre de gauche, la grille de l'entrée

Vitres : l'ancien intérieur (fanions, bonshommes, voilier : rien de tel sur la vraie) est remplacé par un fond sombre uni portant les reflets (T1042, tour 2)."""
from devantures_outils import Panneau, aplat, drapeau, uni

LIEU = 'amsterdam'
CLE = 'am-okiliam'
BLEU, BLANC, GRIS, PIERRE, NUIT = (74, 108, 166), (246, 246, 244), (108, 112, 116), (228, 230, 230), (20, 22, 32)
OMBRE = (194, 196, 196)
E = 0.165                                                                          # trait, en hauteurs d'œil
ZS, ZH, ZF = 0.5, 2.65, 3.35                                                       # haut du soubassement, des glaces, du bandeau


def panse(x0, l, r=0.34):
    """Une panse carrée à coins très ronds, de `x0` sur `l`, hauteur d'œil 1."""
    a, b, c, d = x0 + E / 2, x0 + l - E / 2, E / 2, 1 - E / 2; rx = ry = r
    import math
    def coin(cx, cy, t): return [(cx + rx * math.cos(math.radians(t + 15 * i)), cy + ry * math.sin(math.radians(t + 15 * i))) for i in range(7)]
    R = coin(b - r, d - r, 0) + coin(a + r, d - r, 90) + coin(a + r, c + r, 180) + coin(b - r, c + r, 270)
    return R + [R[0]]


LETTRES = {                                                                        # (largeur, traits)
    'o': (1.0, [panse(0, 1.0)]),
    'k': (0.82, [[(E / 2, 0), (E / 2, 1.36)], [(0.74, 0.96), (E / 2, 0.38)], [(0.34, 0.58), (0.74, E / 2 - 0.08)]]),
    'a': (0.96, [panse(0, 0.96), [(0.96 - E / 2, 0), (0.96 - E / 2, 0.75)]]),
    'p': (0.96, [panse(0, 0.96), [(E / 2, -0.38), (E / 2, 0.75)]]),
    'i': (E, [[(E / 2, 0), (E / 2, 1.0)], [(E / 2, 1.29), (E / 2, 1.31)]]),
    'b': (0.96, [panse(0, 0.96), [(E / 2, 0.25), (E / 2, 1.36)]]),
    'é': (0.96, [panse(0, 0.96), [(E / 2, 0.52), (0.96 - E / 2, 0.52)], [(0.42, 1.18), (0.66, 1.34)]]),
}


def mot(t, x, z, h, texte, c, esp=0.2, W=1.12):
    """`texte` centré sur `x`, pied en `z`, hauteur d'œil `h`, lettres élargies de `W` ; rend sa largeur."""
    L = (sum(LETTRES[q][0] + esp for q in texte) - esp) * h * W; u = x - L / 2; r = max(1.6, E * h * t.k)
    for q in texte:
        l, traits = LETTRES[q]
        for Q in traits:
            R = [t.P(u + a * h * W, z + b * h) for a, b in Q]
            t.d.line(R, fill=c, width=round(r), joint='curve'); [t.d.ellipse([a - r / 2, b - r / 2, a + r / 2, b + r / 2], fill=c) for a, b in (R[0], R[-1])]
        u += (l + esp) * h * W
    return L


def enseigne():
    """Le caisson du nom : un liseré clair en haut, une ombre en bas, et l'ombre portée des lettres en relief."""
    t = Panneau(1.7, ZF - ZH, 96, BLEU); t.rect(0, 0.66, 1.7, 0.7, (120, 150, 200)); t.rect(0, 0, 1.7, 0.05, (34, 52, 92))
    mot(t, 0.875, 0.215, 0.28, 'okapi', (26, 40, 76)); mot(t, 0.85, 0.25, 0.28, 'okapi', BLANC); return t.fini()


def reflets():
    """Ce que les glaces sombres renvoient (photo), d'un seul tenant sur les deux baies, chacune n'en voyant que sa part ; rien de l'intérieur."""
    t = Panneau(6.2, ZH, 20, (50, 57, 59)); t.rect(0, 1.9, 6.2, ZH, (142, 158, 170))
    for x, l, z, c in ((0.0, 0.9, 2.2, (108, 103, 92)), (0.9, 0.5, 1.75, (86, 84, 80)), (1.4, 1.2, 2.38, (122, 115, 100)), (2.6, 0.75, 2.0, (96, 94, 88)),
                       (3.35, 0.6, 1.55, (70, 74, 72)), (3.95, 1.35, 1.55, (78, 76, 72)), (5.3, 0.9, 2.42, (140, 130, 110))):
        t.rect(x, 0.95, x + l - 0.03, z, c); t.rect(x + 0.06, z, x + l - 0.14, z + 0.1, (78, 84, 90))
        for i in range(int((l - 0.1) / 0.24)):
            for h in (1.06, 1.42, 1.78):
                if h + 0.2 < z: t.rect(x + 0.1 + 0.24 * i, h, x + 0.2 + 0.24 * i, h + 0.2, (58, 62, 64))
    t.rect(0, 0.95, 6.2, 1.0, (130, 124, 110)); t.rect(4.3, 0.3, 5.0, 0.75, (74, 80, 84))
    return t.fini()


def petite():
    t = Panneau(0.55, 0.36, 84, BLEU); mot(t, 0.275, 0.13, 0.095, 'okapi', BLANC); return t.fini()


def affiche():
    """L'affiche derrière la vitre : deux noms en blanc, une croix, un rond de couleurs."""
    t = Panneau(0.8, ZH - ZS, 52, NUIT)
    mot(t, 0.39, 1.45, 0.12, 'okapi', BLANC); mot(t, 0.39, 1.19, 0.11, 'bébé', BLANC)
    t.rect(0.32, 0.93, 0.48, 0.97, BLANC); t.rect(0.38, 0.87, 0.42, 1.03, BLANC)
    for a, c in zip((0, 120, 240), ((230, 60, 60), (250, 196, 40), (80, 170, 80))): t.d.pieslice([*t.P(0.14, 0.74), *t.P(0.36, 0.52)], a, a + 120, fill=c)
    t.rect(0.4, 0.6, 0.7, 0.66, BLANC); t.rect(0.4, 0.53, 0.62, 0.56, BLANC)
    return t.fini()


def grille():
    """L'entrée, ouverte sur le noir : les barreaux sombres de la grille, à peine détachés du fond."""
    t = Panneau(1.2, ZH, 26, (12, 12, 15))
    for i in range(10): x = 0.07 + i * 0.116; t.rect(x, 0.0, x + 0.035, 2.3, (46, 46, 52))
    for z in (0.75, 2.3): t.rect(0.0, z, 1.2, z + 0.06, (46, 46, 52))
    return t.fini()


def images():
    r = {'amsterdam008-' + n: uni(c) for n, c in (('cote', (80, 114, 172)), ('gris', GRIS), ('pierre', PIERRE), ('ombre', OMBRE), ('noir', (26, 26, 30)))}
    r.update({'amsterdam008-nom': enseigne(), 'amsterdam008-drapeau': petite(), 'amsterdam008-affiche': affiche(), 'amsterdam008-grille': grille(), 'amsterdam008-reflets': reflets()})
    return r


gris = lambda F, a, b, z0, z1, d: aplat(F, a, b, z0, z1, d, 'amsterdam008-gris')


def pile(F, a, b, H):
    aplat(F, a, b, 0.0, H, 0.12, 'amsterdam008-pierre'); aplat(F, a, b, 0.0, 0.25, 0.125, 'amsterdam008-ombre')
    for x, g in ((a, -1), (b, 1)): F.joue(x, -0.02, 0.12, 0.0, H, OMBRE, g)


def vitre(F, a, b, meneaux=()):
    gris(F, a, b, 0.0, ZS, 0.07); F.verre(a, b, ZS, ZH, 0.0, False)
    for x in (a, b - 0.07, *(m - 0.035 for m in meneaux)): gris(F, x, x + 0.07, ZS, ZH, 0.05)


def bandeau(F, a, b, H):
    """Le bandeau bleu en trois panneaux, le nom sur celui du milieu, en saillie ; la pierre au-dessus."""
    m = (a + b) / 2
    aplat(F, a, b, ZH, ZF, 0.10, 'amsterdam008-cote'); F.mur(m - 0.85, m + 0.85, ZH, ZF, 0.15, 'amsterdam008-nom'); F.bloc(m - 0.85, m + 0.85, 0.10, 0.15, ZH, ZF, (24, 36, 70), 'gdb')
    for x in (a, m - 0.9, m + 0.86, b - 0.04): gris(F, x, x + 0.04, ZH, ZF, 0.135)
    gris(F, a, b, ZH - 0.06, ZH, 0.11); aplat(F, a, b, ZF, H, 0.09, 'amsterdam008-pierre')


def devanture(F, s0, s1, H):
    k = (s1 - s0) / 6.5; X = lambda m: s0 + m * k
    A, B = (0.1, 3.72), (4.0, 6.34)
    F.mur(X(A[0]) - 0.1, X(B[1]) + 0.1, 0.0, ZH + 0.2, -0.55, 'amsterdam008-reflets')              # le fond sombre : les reflets, à la place de l'ancien intérieur
    for a, b in ((0, A[0]), (A[1], B[0]), (B[1], 6.5)): pile(F, X(a), X(b), H)
    vitre(F, X(A[0]), X(1.45)); F.mur(X(0.6), X(1.4), ZS, ZH, 0.02, 'amsterdam008-affiche')
    F.mur(X(1.45), X(2.7), 0.0, ZH, -0.4, 'amsterdam008-grille')                                        # la porte, en retrait
    for x, g in ((1.45, 1), (2.7, -1)): F.joue(X(x), -0.4, 0.02, 0.0, ZH, (22, 22, 26), g)
    for x in (1.45, 2.63): aplat(F, X(x), X(x + 0.07), 0.0, ZH, 0.06, 'amsterdam008-noir')
    vitre(F, X(2.7), X(A[1])); bandeau(F, X(A[0]), X(A[1]), H)
    vitre(F, X(B[0]), X(B[1]), (X(B[0] + 0.73), X(B[0] + 1.47))); bandeau(F, X(B[0]), X(B[1]), H)
    drapeau(F, X(6.42), 2.82, 'amsterdam008-drapeau', 0.55, 0.36, BLEU, d0=0.2)


FACADES = {CLE: devanture}
LOIN = {CLE: ((0.0, ZH, -0.02, (78, 82, 92)), (ZH, ZF, 0.05, BLEU), (ZF, None, 0.04, (206, 202, 192)))}
