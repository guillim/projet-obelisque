"""La couture posée toute seule (T1062) : maison de couture, boutique de mariage, atelier de retouches. Contrat : `garnitures.py`. Les pièces uniques en vitrine, le salon d'essayage ou la table de coupe au milieu, la caisse au fond dès que la largeur suit. Aucun nom."""
from garnir_coiffeur import vitrine
from garnitures import SOL, rampes, salle

COMMERCES = {'couture': 'maison', 'mariee': 'mariee'}
BOUTIQUES = {'m-ne-retouches': 'atelier'}                                           # lu sur l'enseigne : « Retouches »
# par variante : le mur de côté et son soubassement, la lampe
TONS = {'maison': (('c-perle', 'c-perle', 'lustre'), ('c-nacre', 'c-nacre', 'abat-jour'), ('c-bleu-gris', 'c-bleu-gris', 'lustre'), ('c-champagne', 'c-perle', 'abat-jour')),
        'mariee': (('c-nacre', 'c-blanc', 'lustre'), ('c-blanc', 'c-pivoine', 'abat-jour'), ('c-pivoine', 'c-blanc', 'lustre'), ('c-perle', 'c-blanc', 'abat-jour')),
        'atelier': (('c-craie', 'c-bleu-gris', 'rampe'), ('c-nacre', 'c-sauge', 'rampe'), ('c-craie', 'c-kraft', 'rampe'), ('c-blanc', 'c-ocre', 'rampe'))}
JEU = {'socle-haut': 0.932, 'socle-bas': 0.512}


def _sur(socle, n, x=0, d=0, a=0): return [(socle, x, d, 0, 0), (n, x, d, JEU[socle], a)]
def _vitrine(genre, v):
    """La suite des groupes de vitrine : le plus parlant d'abord, une boutique étroite n'en a qu'un ou deux."""
    r = lambda n, l, a=0: (l, [(n, 0, -0.12, 0, a)]); chap = ('chapeau-nuit', 'chapeau-rubis', 'chapeau-ivoire'); coup = (0.55, _sur('socle-haut', chap[v % 3], 0, 0, 10)); soul = (0.55, _sur('socle-bas', 'escarpins-rubis', 0, 0, 15)); che = lambda n: (0.72, [('chevalet-' + n, 0, 0, 0, 8)])
    soir, tail, bal, pou, cap = r('robe-soir', 0.76, 8), r('tailleur', 0.7, -8), r('robe-bal', 1.08), r('robe-poudre', 1.08), r('cape', 0.86, 6)
    if genre == 'maison':
        return ([tail, coup, soir, che('bal'), bal, soul, cap, (0.95, [('paravent-soie', 0, -0.1, 0, 0)])], [cap, soul, bal, coup, tail, che('veste'), soir], [soir, coup, cap, soul, pou, che('cape'), tail], [pou, coup, tail, soul, soir, che('bal'), cap])[v]
    if genre == 'mariee':
        tul, den, voi = r('mariee-tulle', 1.12), r('mariee-dentelle', 1.02, 6), r('voile', 0.8); bou = (0.5, _sur('socle-haut', 'bouquet')); esc = (0.5, _sur('socle-bas', 'escarpins-ivoire', 0, 0, 15))
        return [den, bou, tul, voi, esc, pou, (0.55, _sur('socle-haut', 'chapeau-ivoire'))] if v % 2 else [tul, bou, den, esc, voi, (0.55, _sur('socle-haut', 'chapeau-ivoire')), pou]
    toi, mac, rou, bus = r('toile', 0.74, 10), (1.0, [('machine', 0, 0, 0, 0)]), (1.2, [('rouleaux', 0, -0.05, 0, 0)]), r('buste', 0.55)
    plus = [(0.55, _sur('socle-haut', 'chapeau-rubis')), pou if v % 2 else bal, che(('cape', 'veste', 'bal', 'cape')[v]), cap]
    return ([toi, mac, che('veste'), pou, rou, bus], [mac, toi, rou, che('bal'), tail, bus], [toi, rou, mac, tail, che('cape'), bus], [mac, bus, che('veste'), toi, rou, soir])[v] + plus


def garnir(P):
    import metier_couture as M
    L, v, g = P.L, P.v % 4, P.genre; ton, bas, lampe = TONS[g][v]; T, C = M.TABLE + 0.013, M.C; bars = []; loin = -1 if P.axe > L / 2 or (not P.porte and v % 2) else 1; a, b = 0.4, L - 0.4      # `loin` : le côté opposé à la porte
    if L > 6.4:                                                                     # la caisse, face à l'entrée
        w = 1.45 if L < 9 else 1.8; m = min(max(P.axe, 0.5 + w / 2), L - 0.5 - w / 2); bars = [(m - w / 2, m + w / 2)]; P.met('caisse', m - w / 2 + 0.36, -1.77, C + 0.012); P.met('coupons' if g == 'atelier' else 'boites', m + w / 2 - 0.3, -1.78, C + 0.012); P.met(lampe, m, -1.78, 2.15)
        a, b = (a, m - w / 2 - 0.35) if loin < 0 else (m + w / 2 + 0.35, b)
        if m - w / 2 > 2.6 and L - m - w / 2 > 2.6: a, b = 0.4, m - w / 2 - 0.35     # la porte au milieu d'une grande façade : les deux bouts sont libres
    if b - a > 1.6:                                                                 # le milieu, loin de la porte : la table de coupe, l'estrade et sa glace, ou la méridienne
        x = a + 0.8 if loin < 0 else b - 0.8
        if g == 'atelier': P.met('table-coupe', x, -1.8, SOL) and P.met('coupons', x + 0.25, -1.96, T)
        elif g == 'mariee': P.met('miroir', x, -2.7, SOL); P.met('podium', x, -1.85, SOL)
        else: P.met('meridienne', x, -1.95, SOL)
        if not bars and L > 3.4: P.met(lampe, x, -1.7, 2.15)
        x -= loin * 1.25
        if a + 0.3 < x < b - 0.3 and abs(x - P.axe) > 0.9: P.met('buste' if g == 'atelier' else 'chaise-doree', x, -2.0, SOL, 14 * loin)
    elif b - a > 0.9 and P.reste > 1500: P.met('buste' if g == 'atelier' else 'chaise-doree', (a + b) / 2, -2.0, SOL, 14 * loin)
    if bars and P.reste > 2300:                                                     # l'autre bout, passé la caisse
        c, d = (0.4, bars[0][0] - 0.35) if a > bars[0][0] else (bars[0][1] + 0.35, L - 0.4)
        if d - c > 1.3: P.met({'maison': 'housses', 'mariee': 'paravent-soie', 'atelier': 'rouleaux'}[g], (c + d) / 2, -2.4, SOL)
        elif d - c > 0.5: P.met('buste' if g == 'atelier' else 'chaise-doree', (c + d) / 2, -2.1, SOL)
    vitrine(P, _vitrine(g, v))
    # les murs de côté : une planche de croquis, les bobines de l'atelier
    q = ('croquis-bal', 'croquis-veste', 'croquis-cape'); s, r = ((0.09, 90), (L - 0.09, -90))[v % 2]
    if g == 'atelier': P.met('bobines', s, -1.45, 1.85, r)
    else: P.met(q[v % 3], s, -1.05, 1.85, r)
    s, r = ((0.09, 90), (L - 0.09, -90))[1 - v % 2]; L > 4.2 and P.met(q[(v + 1) % 3], s, -1.05, 1.85, r)
    return M, lambda A: salle(A, M.salle, g, tuple(bars), depart=(0.0, 1.0, 1.7, 0.5)[v], ton=ton, bas=bas), rampes(L, (-0.8, 2.6, 1.0, 2.1), (-1.7, 2.6, 1.05, 2.1), (-2.5, 2.6, 0.9, 2.2)), None
