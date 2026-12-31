"""La lingerie posée toute seule (T1062) : linge de nuit et de jour, caleçons, bas et chaussettes. Contrat : `garnitures.py`. Bustes de toile, écrins et linge plié en vitrine, la table au milieu, la caisse au fond dès que la largeur suit. Aucun nom, personne en image."""
from garnir_coiffeur import vitrine
from garnitures import SOL, rampes, salle

COMMERCES = {'lingerie': 'lingerie', 'calecon': 'calecon', 'bas': 'bas'}
BOUTIQUES = {}
# par variante : le mur de côté et son soubassement, le pouf, la lampe
TONS = {'lingerie': (('c-poudre', 'c-prune', 'pouf-prune', 'opale'), ('c-creme', 'c-poudre', 'pouf-sapin', 'opale'), ('c-prune', 'c-prune', 'pouf-prune', 'opale'), ('c-celadon', 'c-creme', 'pouf-prune', 'opale')),
        'calecon': (('c-nuit', 'c-nuit', 'pouf-sapin', 'cloche-marine'), ('c-creme', 'c-nuit', 'pouf-sapin', 'cloche-sapin'), ('c-sapin', 'c-sapin', 'pouf-prune', 'cloche-marine'), ('c-ciel', 'c-creme', 'pouf-sapin', 'cloche-marine')),
        'bas': (('c-creme', 'c-sapin', 'pouf-sapin', 'cloche-sapin'), ('c-celadon', 'c-creme', 'pouf-prune', 'cloche-sapin'), ('c-poudre', 'c-prune', 'pouf-prune', 'opale'), ('c-creme', 'c-moutarde', 'pouf-sapin', 'cloche-marine'))}


def _vitrine(M, genre, v):
    """La suite des groupes de vitrine : le plus parlant d'abord, une boutique étroite n'en a qu'un ou deux."""
    sur = lambda s, n, x=0, d=0, a=8: [(s, x, d, 0, 0), (n, x, d, M.HAUTS[s] + 0.012, a)]; un = lambda s, n, a=8: (0.5, sur(s, n, 0, 0, a)); b = lambda n, l=0.66, a=0: (l, [(n, 0, -0.12, 0, a)]); duo = lambda s, n, t, o: (0.98, sur(s, n, -0.25, -0.06) + sur(t, o, 0.25, 0.05, -8))
    marches = lambda *N: (1.0, [('presentoir', 0, 0, 0, 0)] + [(n, x, M.MARCHES[r][0], M.MARCHES[r][1] + 0.012, 0) for n, x, r in N])
    if genre == 'lingerie':
        pei, nui, pyj = b(('peignoir-grenat', 'peignoir-celadon')[v % 2], 0.76, 6), b(('nuit-rose', 'nuit-encre', 'nuit-ivoire', 'nuit-encre')[v], 0.56, -8), b('pyjama-lilas', 0.72)
        rang = [pei, un('socle-bas', ('ecrin-ivoire', 'ecrin-rose')[v % 2]), nui, duo('socle-haut', 'pile-tendre', 'socle-bas', 'mules-rose'), pyj, (1.25, [('portant', 0, -0.05, 0, 0)]), un('socle-haut', 'boites-poudre'), b('nuit-ivoire' if v != 2 else 'nuit-rose', 0.56)]
        return (rang, [rang[2], rang[1], rang[0], rang[6], rang[5], rang[3], rang[4], rang[7]], [rang[0], rang[3], rang[2], rang[5], rang[1], rang[4], rang[6]], [rang[2], rang[6], rang[4], rang[1], rang[0], rang[3], rang[7], rang[5]])[v]
    if genre == 'calecon':
        cor, pyj = (1.85, [('corde', 0, -0.1, 0, 0)]), b('pyjama-raye', 0.72); mar = marches(('mules-marine', 0.22, 0), ('pile-rayee', -0.2, 0), ('ecrin-calecon', 0.0, 2)); pot = lambda n, s='socle-nuit': un(s, n, 0); tri = (0.98, sur('socle-haut', 'calecon-tomate', -0.25, -0.06, 0) + sur('socle-bas', 'calecon-menthe', 0.25, 0.05, 0))
        return ([cor, pot('calecon-raye'), pyj, mar, tri, un('socle-nuit', 'ecrin-calecon'), un('socle-bas', 'boites-vives')], [pyj, pot('calecon-raye'), mar, cor, tri, un('socle-haut', 'boites-vives')], [tri, pyj, cor, un('socle-nuit', 'pile-rayee'), mar, pot('calecon-raye')], [mar, tri, pyj, cor, pot('calecon-raye'), un('socle-bas', 'boites-vives')])[v]
    rat = (1.15, [('rateau', 0, 0, 0, 0)]); mar = marches(('pile-cotes', -0.2, 0), ('mules-rose' if v % 2 else 'mules-marine', 0.2, 0), ('boites-vives', -0.18, 1), ('pile-rayee', 0.12, 2)); cor = un('socle-sapin', 'corbeille', 0); duo_ = duo('socle-haut', 'boites-vives', 'socle-bas', 'pile-cotes')
    return ([rat, cor, mar, un('socle-haut', 'boites-poudre'), un('socle-bas', 'ecrin-ivoire')], [cor, rat, duo_, un('socle-sapin', 'mules-rose'), mar], [mar, cor, rat, un('socle-haut', 'ecrin-calecon'), duo_], [duo_, rat, cor, mar, un('socle-bas', 'boites-poudre')])[v]


def garnir(P):
    import metier_lingerie as M
    L, v, g = P.L, P.v % 4, P.genre; ton, bas, pouf, lampe = TONS[g][v]; T, C = M.TABLE + 0.012, M.C; bars = []; loin = -1 if P.axe > L / 2 or (not P.porte and v % 2) else 1; a, b = 0.4, L - 0.4      # `loin` : le côté opposé à la porte
    if L > 6.4:                                                                     # la caisse, face à l'entrée
        w = 1.4 if L < 9 else 1.8; m = min(max(P.axe, 0.5 + w / 2), L - 0.5 - w / 2); bars = [(m - w / 2, m + w / 2)]; P.met('caisse', m - w / 2 + 0.36, -1.77, C + 0.012); P.met('sachets-prune' if g == 'lingerie' else 'sachets-carton', m + w / 2 - 0.26, -1.78, C + 0.012); P.met(lampe, m, -1.78, 2.15)
        a, b = (a, m - w / 2 - 0.35) if loin < 0 else (m + w / 2 + 0.35, b)
        if m - w / 2 > 2.6 and L - m - w / 2 > 2.6: a, b = 0.4, m - w / 2 - 0.35     # la porte au milieu d'une grande façade : les deux bouts sont libres
    if b - a > 1.3:                                                                 # le milieu, loin de la porte : la cabine (lingerie large) ou la table et son linge plié
        x = a + 0.58 if loin < 0 else b - 0.58
        if g == 'lingerie' and (v % 2 or L > 9): P.met('cabine', x, -2.35, SOL)
        elif g == 'bas' and v % 2: P.met('chiffonnier', x, -2.4, SOL) and P.met('corbeille', x, -2.4, SOL + 1.012)
        elif P.met('table', x, -1.8, SOL):
            n, o = {'lingerie': ('pile-tendre', 'ecrin-rose'), 'calecon': ('pile-rayee', 'ecrin-calecon'), 'bas': ('pile-cotes', 'pile-rayee')}[g]; P.met(n, x - 0.26, -1.66, T, 6); P.met(o, x + 0.2, -1.6, T)
            if g == 'lingerie' and P.reste > 2300: P.met('lavande', x, -2.03, SOL + 1.057)
        if not bars and L > 3.4: P.met(lampe, x, -1.6, 2.15)
        x -= loin * 1.1
        if a + 0.3 < x < b - 0.3 and abs(x - P.axe) > 0.9: P.met('psyche' if g == 'lingerie' else pouf, x, -2.2, SOL, 12 * loin if g == 'lingerie' else 0)
    if bars and P.reste > 2300:                                                     # l'autre bout, passé la caisse
        c, d = (0.4, bars[0][0] - 0.35) if a > bars[0][0] else (bars[0][1] + 0.35, L - 0.4)
        if d - c > 1.1: P.met('rateau' if g == 'bas' else 'chiffonnier', (c + d) / 2, -2.4, SOL)
        elif d - c > 0.6: P.met(pouf, (c + d) / 2, -2.2, SOL)
    vitrine(P, _vitrine(M, g, v))
    # les murs de côté : l'affiche du genre, et une autre en face
    q = {'lingerie': ('cadre-dentelle', None), 'calecon': ('cadre-calecon', 'cadre-chaussette'), 'bas': ('cadre-chaussette', None)}[g]; s, r = ((0.09, 90), (L - 0.09, -90))[v % 2]; P.met(q[0], s, -0.95, 1.85, r); s, r = ((0.09, 90), (L - 0.09, -90))[1 - v % 2]; L > 4.2 and q[1] and P.met(q[1], s, -0.95, 1.85, r)
    return M, lambda A: salle(A, M.salle, g, tuple(bars), depart=(0.0, 1.0, 1.7, 0.5)[v], ton=ton, bas=bas), rampes(L, (-0.8, 2.6, 1.0, 2.1), (-1.7, 2.6, 1.05, 2.1), (-2.5, 2.6, 0.9, 2.2)), None
