"""40 bis, rue Fabert (lieu `esplanade`, T785) : la Sandwicherie, petit indépendant, sous le nom relevé. `qui_est_la.py` : DESSINER (OpenStreetMap du 29 août 2026).
Photos Panoramax du 18 septembre 2024, regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le trottoir ; façade de 3,4 m.

Sandwicherie (`sandwicherie`)
  police : « SANDWICHERIE » en capitales grasses étroites à empattements carrés, noir, sur toute la largeur d'un panneau gris clair ;
           « SALADES PANINIS BOISSONS » en capitales grasses sans empattements, blanches, sur le lambrequin rouge
  couleurs : panneau gris, noir des lettres, banne rouge bordeaux sous un caisson blanc, menuiseries presque noires, pierre crème
  forme en gros : panneau, banne sur toute la largeur, vitrage sombre en trois travées (porte au milieu) entre deux pieds de pierre
  enseigne sur la rue : deux lanternes noires à potence en volute, verre ambré, aux deux bouts du panneau, la droite plus basse
  signes distinctifs : les lanternes, des cartes blanches collées bas sur les glaces
Pas de pièce derrière les glaces : un fond sombre à reflets peints."""
from devantures_outils import Panneau, aplat, uni

LIEU = 'esplanade'
PIERRE, MONTANT, GRIS, ENCRE = (214, 204, 182), (30, 33, 33), (142, 145, 141), (24, 25, 24)
ROUGE, BLANC, CAISSON, NOIR, AMBRE = (142, 24, 40), (242, 240, 234), (228, 226, 218), (22, 22, 22), (255, 190, 92)


def _r(x0, y0, x1, y1): return ((x0, y0), (x1, y0), (x1, y1), (x0, y1))


def _pied(a, b, haut=False): return _r(a - 0.05, 0.88, b + 0.05, 1) if haut else _r(a - 0.05, 0, b + 0.05, 0.12)


def _fut(a, b): return [_r(a, 0, b, 1), _pied(a, b), _pied(a, b, True)]


# capitales à nous, étroites et grasses, hauteur 1 : (largeur, polygones) ; pleins de 0,18, empattements carrés
LETTRES = {
    'S': (0.56, [((0.5, 0.68), (0.5, 1.0), (0.42, 1.0), (0.4, 0.96), (0.3, 1.01), (0.14, 0.97), (0.03, 0.83), (0.03, 0.68), (0.13, 0.54), (0.33, 0.43), (0.35, 0.33), (0.54, 0.34), (0.5, 0.48), (0.4, 0.57), (0.23, 0.68), (0.2, 0.78), (0.24, 0.86), (0.33, 0.87), (0.39, 0.68)),
                 ((0.54, 0.34), (0.53, 0.17), (0.43, 0.03), (0.27, -0.01), (0.16, 0.04), (0.14, 0.0), (0.04, 0.0), (0.04, 0.33), (0.15, 0.33), (0.2, 0.18), (0.29, 0.14), (0.35, 0.22), (0.35, 0.33))]),
    'A': (0.64, [((0.02, 0), (0.18, 0), (0.37, 0.8), (0.34, 1.0), (0.24, 1.0)), ((0.24, 1.0), (0.42, 1.0), (0.64, 0), (0.42, 0)), _r(0.17, 0.25, 0.48, 0.37), _r(0.0, 0, 0.24, 0.1), _r(0.36, 0, 0.66, 0.1)]),
    'N': (0.64, [_r(0.06, 0, 0.16, 1), ((0.06, 1), (0.28, 1), (0.59, 0), (0.37, 0)), _r(0.49, 0, 0.59, 1), _r(0.0, 0, 0.22, 0.1), _r(0.0, 0.9, 0.1, 1), _r(0.42, 0.9, 0.65, 1)]),
    'D': (0.6, _fut(0.06, 0.24) + [((0.24, 1), (0.37, 0.99), (0.51, 0.9), (0.59, 0.72), (0.6, 0.5), (0.59, 0.28), (0.51, 0.1), (0.37, 0.01), (0.24, 0), (0.24, 0.11), (0.35, 0.13), (0.4, 0.24), (0.41, 0.5), (0.4, 0.76), (0.35, 0.87), (0.24, 0.89))]),
    'W': (0.86, [((0.02, 1), (0.2, 1), (0.31, 0.22), (0.27, 0)), ((0.27, 0), (0.31, 0.22), (0.4, 0.85), (0.5, 0.85), (0.37, 0)), ((0.38, 1), (0.54, 1), (0.66, 0.2), (0.6, 0)), ((0.6, 0), (0.66, 0.2), (0.74, 1), (0.84, 1), (0.69, 0)),
                 _r(0.0, 0.9, 0.25, 1), _r(0.36, 0.9, 0.57, 1), _r(0.68, 0.9, 0.88, 1)]),
    'I': (0.3, _fut(0.06, 0.24)),
    'C': (0.56, [((0.55, 0.68), (0.55, 1.0), (0.47, 1.0), (0.45, 0.95), (0.33, 1.01), (0.17, 0.96), (0.06, 0.82), (0.01, 0.5), (0.06, 0.18), (0.17, 0.04), (0.33, -0.01), (0.47, 0.06), (0.56, 0.24), (0.46, 0.3), (0.39, 0.16), (0.3, 0.13), (0.23, 0.22), (0.2, 0.5), (0.23, 0.78), (0.3, 0.87), (0.39, 0.85), (0.45, 0.68))]),
    'H': (0.66, _fut(0.06, 0.24) + _fut(0.42, 0.6) + [_r(0.24, 0.45, 0.42, 0.57)]),
    'E': (0.56, [_r(0.06, 0, 0.24, 1), _r(0.0, 0.89, 0.52, 1), _r(0.0, 0, 0.54, 0.11), _r(0.24, 0.45, 0.4, 0.55), ((0.4, 0.89), (0.52, 0.89), (0.53, 0.66), (0.47, 0.66)), ((0.4, 0.11), (0.54, 0.11), (0.55, 0.36), (0.49, 0.36)), _r(0.35, 0.34, 0.42, 0.66)]),
    'R': (0.64, _fut(0.06, 0.24) + [((0.24, 1), (0.42, 0.99), (0.55, 0.9), (0.58, 0.74), (0.53, 0.57), (0.42, 0.49), (0.24, 0.47), (0.24, 0.57), (0.36, 0.6), (0.39, 0.73), (0.36, 0.86), (0.24, 0.89)),
                                    ((0.26, 0.5), (0.45, 0.52), (0.58, 0.1), (0.65, 0.11), (0.65, 0.02), (0.55, -0.01), (0.43, 0.04))])}


def nom(t, x0, x1, z, h, texte, c, air=0.07):
    """`texte` de `x0` à `x1`, pied en `z`, capitales de `h`."""
    k = (x1 - x0) / (sum(LETTRES[q][0] + air for q in texte) - air); x = x0
    for q in texte:
        for f in LETTRES[q][1]: t.d.polygon([t.P(x + u * k, z + v * h) for u, v in f], fill=c)
        x += (LETTRES[q][0] + air) * k


def images():
    r = {'fabert040bis-' + n: uni(c) for n, c in (('pierre', PIERRE), ('montant', MONTANT), ('toile', ROUGE), ('blanc', CAISSON), ('noir', NOIR), ('ambre', AMBRE), ('papier', BLANC))}
    t = Panneau(2.84, 0.54, 150, GRIS); nom(t, 0.08, 2.76, 0.1, 0.36, 'SANDWICHERIE', ENCRE); r['fabert040bis-nom'] = t.fini()
    t = Panneau(3.24, 0.32, 150, ROUGE); t.baton(0.14, 3.1, 0.07, 0.19, 'SALADES PANINIS BOISSONS', BLANC, e=0.2, esp=0.22); r['fabert040bis-toile-noms'] = t.fini()
    t = Panneau(0.3, 0.4, 100, BLANC)
    for k in range(6): t.rect(0.05, 0.08 + 0.045 * k, 0.25 - 0.03 * (k % 2), 0.1 + 0.045 * k, (110, 110, 108))
    r['fabert040bis-affiche'] = t.fini()
    # le fond des glaces : sombre, le ciel et les arbres d'en face en reflet
    t = Panneau(3.0, 2.4, 30, (22, 24, 26))
    for q, c in ((((0, 1.75), (3, 2.1), (3, 2.4), (0, 2.4)), (56, 66, 78)), (((0, 0.9), (0.7, 1.5), (1.4, 1.15), (2.1, 1.7), (3, 1.35), (3, 1.8), (0, 1.3)), (34, 40, 38)), (((0.5, 0), (0.8, 0), (1.8, 2.4), (1.5, 2.4)), (42, 48, 56))):
        t.d.polygon([t.P(*p) for p in q], fill=c)
    r['fabert040bis-fond'] = t.fini()
    return r


def sandwicherie(F, s0, s1, H):
    """Deux pieds de pierre, vitrage sombre, longue banne rouge à caisson blanc, panneau gris au nom, deux lanternes."""
    k = (s1 - s0) / 3.4; X = lambda m: s0 + m * k
    def a(x0, x1, z0, z1, d, teinte): aplat(F, X(x0), X(x1), z0, z1, d, 'fabert040bis-' + teinte)
    zs, zh = 0.14, 2.45                             # et une allège sombre : sur les photos le vitrage est sombre de haut en bas
    F.mur(X(0.12), X(3.28), zs - 0.1, zh, -0.15, 'fabert040bis-fond')
    for x0, x1 in ((0, 0.22), (3.18, 3.4)): a(x0, x1, 0, H, 0.09, 'pierre')
    a(0.22, 3.18, zh, H, 0.07, 'pierre'); a(0.22, 3.18, 0, zs, 0.06, 'montant')
    # trois travées, la porte au milieu : glaces, montants, traverse, poignée
    for x0, x1 in ((0.22, 1.18), (1.18, 2.22), (2.22, 3.18)): F.verre(X(x0), X(x1), zs, zh, 0.0, False)
    for x0, x1 in ((0.22, 0.32), (1.11, 1.26), (2.14, 2.29), (3.08, 3.18)): a(x0, x1, zs, zh, 0.03, 'montant')
    a(0.32, 3.08, zh - 0.36, zh, 0.028, 'montant'); a(0.32, 3.08, zs, 0.62, 0.028, 'montant')
    a(1.3, 1.34, 0.85, 1.35, 0.05, 'blanc')
    for x, z, l, h in ((0.58, 0.74, 0.3, 0.38), (0.55, 0.3, 0.36, 0.34), (2.55, 0.72, 0.28, 0.36), (2.57, 0.34, 0.24, 0.3)): F.mur(X(x), X(x + l), z, z + h, 0.036, 'fabert040bis-affiche')
    # la banne : lambrequin aux noms, pente vers le mur, caisson blanc
    zb, zt, d = 2.18, 2.5, 0.6
    F.mur(X(0.08), X(3.32), zb, zt, d, 'fabert040bis-toile-noms')
    F.plat(X(0.08), X(3.32), 0.09, d, 2.7, ROUGE, False, z1=zt)
    F.plat(X(0.08), X(3.32), 0.09, d, 2.7, ROUGE, True, z1=zt)
    for x, sens in ((0.08, -1), (3.32, 1)): F.joue(X(x), 0.09, d, zt, 2.66, ROUGE, sens)
    F.bloc(X(0.08), X(3.32), 0.09, 0.2, 2.68, 2.8, CAISSON, 'fh')
    # le panneau gris et son cadre
    a(0.24, 3.16, 2.82, 3.4, 0.095, 'montant'); F.mur(X(0.28), X(3.12), 2.84, 3.38, 0.1, 'fabert040bis-nom')
    # les lanternes : patte, col, volute vers le dehors, chapeau, verre ambré encadré de noir, culot ; la droite pend plus bas
    for x, dz, s in ((0.13, 0.0, -1), (3.27, -0.24, 1)):
        def b(u0, u1, d0, d1, z0, z1, faces='fgdh'): F.bloc(X(x + min(s * u0, s * u1)), X(x + max(s * u0, s * u1)), d0, d1, z0 + dz, z1 + dz, NOIR, faces)
        b(-0.025, 0.025, 0.09, 0.14, 3.2, 3.62); b(-0.02, 0.02, 0.14, 0.33, 3.56, 3.62); b(-0.02, 0.02, 0.29, 0.33, 3.42, 3.56)
        for u0, u1, z0, z1 in ((0.02, 0.2, 3.66, 3.7), (0.17, 0.21, 3.52, 3.66), (0.07, 0.17, 3.52, 3.56), (0.07, 0.11, 3.56, 3.62), (-0.02, 0.02, 3.62, 3.7)): b(u0, u1, 0.3, 0.33, z0, z1, 'fgd')
        b(-0.07, 0.07, 0.24, 0.38, 3.34, 3.44); b(-0.17, 0.17, 0.19, 0.44, 3.27, 3.34)
        a(x - 0.12, x + 0.12, 2.9 + dz, 3.28 + dz, 0.4, 'ambre')
        for u, v in ((-0.15, -0.095), (0.095, 0.15), (-0.012, 0.012)): a(x + u, x + v, 2.9 + dz, 3.28 + dz, 0.405, 'noir')
        b(-0.14, 0.14, 0.21, 0.41, 2.86, 2.9); b(-0.05, 0.05, 0.26, 0.36, 2.8, 2.86)


FACADES = {'sandwicherie': sandwicherie}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'sandwicherie': ((0.0, 2.2, 0.0, (52, 50, 46)), (2.2, 2.75, 0.02, ROUGE), (2.75, 3.4, 0.02, GRIS), (3.4, None, 0.0, PIERRE))}
