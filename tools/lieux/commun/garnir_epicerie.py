"""Primeurs, épiceries fines et supérettes posés tout seuls (T1050). Contrat : `garnitures.py`."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'bio': 'primeur'}
BOUTIQUES = {'am-marche': 'superette', 'cy-perd': 'superette', 'pouilles': 'fine', 'nonna': 'fine', 'rucher': 'miel', 'graine': 'vrac', 'francpanier': 'superette', 'chemins': 'superette', 'm-francpanier': 'superette', 'francmarche': 'superette', 'p-croisee': 'superette', **dict.fromkeys(('vi-queijaria', 'vi-russe', 'mo-casa'), 'fine')}

# L'étal : deux couleurs voisines ne se touchent pas, ni de côté ni d'un gradin à l'autre.
DEVANT = ('orange', 'salade', 'pomme-rouge', 'citron', 'aubergine', 'fraise', 'courgette', 'tomate', 'raisin-blanc', 'carotte', 'pomme-verte')
DERRIERE = ('banane', 'raisin-noir', 'pomme-verte', 'champignon', 'carotte', 'avocat', 'tomate', 'salade', 'orange', 'courgette', 'citron')
PAS = 0.412                                                                          # la largeur d'un cageot sur l'étal
# Les tables près de la glace : (largeur, [(pièce, ds, d, dz, angle)]).
SEC = lambda n, w, a=0: (w, [(n, 0, -0.62, 0, a)])
BOITES, SARDINES, HUILES, VIN = SEC('conserves-tomates', 0.36, 5), SEC('conserves-sardines', 0.36, -5), SEC('huiles', 0.54), SEC('caisse-vin', 0.36, 6)
POTS, HERBES, POMMES, CITRONS = SEC('confitures', 0.5), SEC('herbes', 0.54), SEC('corbeille-pommes', 0.44), SEC('corbeille-citrons', 0.44)
TABLES = {'primeur': [POMMES, HERBES, CITRONS, POTS], 'vrac': [POTS, HUILES, HERBES, POMMES], 'fine': [HUILES, BOITES, VIN, POTS, SARDINES, CITRONS], 'miel': [POTS, CITRONS, POTS, HUILES, POTS, HERBES], 'superette': [BOITES, CITRONS, HUILES, SARDINES, VIN]}
# Le mur du fond, de gauche à droite, lu à partir de la variante : (ce qui est peint, longueur) ; None : un pan nu, pour l'ardoise. Le frigo ne vient qu'une fois.
MURS = {'primeur': [('primeur', 2.4), ('fine', 2.3), ('primeur', 2.4), ('frais', 1.7)], 'vrac': [('fine', 2.3), ('primeur', 2.4)], 'fine': [('fine', 2.3), (None, 1.5), ('fine', 2.3), ('frais', 1.7)], 'miel': [('fine', 2.3), ('primeur', 2.4)], 'superette': [('fine', 2.3), ('frais', 1.7), ('primeur', 2.4)]}


def murs(L, suite, v, court):
    """Des pans à leur vraie taille ; le dernier finit au coin, un reste de moins de 90 cm allonge le précédent."""
    l, s, k, frais = [], 0.06, v % len(suite), False; fin = L - 0.06
    while fin - s > 0.02:
        nom, w = suite[k % len(suite)]; k += 1
        if nom == 'frais' and (frais or fin - s < 1.7) or nom is None and (court or any(q[2] is None for q in l)): continue
        frais |= nom == 'frais'; e = fin if fin - s - w < 0.9 and nom not in ('frais', None) else min(fin, s + w); l.append((s, e, nom, 0.55 * (v // 2 % 2) if nom == 'fine' else 0.0)); s = e
    return l


def garnir(P):
    import metier_epicerie as M
    L, v, C, T, genre, g = P.L, P.v, M.C, M.T, P.genre, P.sens; fine, sup = genre in ('fine', 'miel'), genre == 'superette'
    fond = murs(L, MURS[genre], v, L < 6); a, b = bar = P.comptoir(min(2.2 if sup else 3.4, max(1.35, L * (0.4, 0.32)[v // 2 % 2])), 0.5); c, l = (a + b) / 2, b - a
    P.met('balance', c + g * l * 0.27, -1.83, C, -6 * g)
    if l > 1.75 and not sup: P.met('trancheuse' if genre == 'fine' else 'vrac', c - g * l * 0.2, -1.88, C)
    etals, tables, coupe = [], [], None
    if genre == 'fine':                                                              # la vitrine à la coupe, dans la plus grande baie, ses jambons au-dessus
        x, y = max(P.baies, key=lambda q: q[1] - q[0])
        if y - x > 2.0:
            m = (x + y) / 2 if y - x < 3.1 else (x + 1.05 if g > 0 else y - 1.05); coupe = (m - 0.95, m + 0.95); P.met('vitrine-coupe', m, -0.75, SOL); P.met('jambons', m, -0.95, 1.95)
    if not fine:                                                                     # l'étal de cageots, aussi long que le compte le permet ; le reste de la glace a sa table
        rangs = 1 if sup or genre == 'vrac' else 2; large = sum(y - x for x, y in P.baies); dispo = P.reste * (0.5 if sup else 0.66); z = max(0.5, P.Z + 0.07)
        for i, (x, y) in enumerate(P.baies):
            n = int((y - x - 0.06) / PAS); k = min(n, int(dispo * (y - x) / large / rangs / 205))
            if k < n: k = min(k, n - 3) if n > 4 else k
            if k < 1: continue
            w = k * PAS + 0.04; s = x + (y - x - w) / 2 if n - k < 3 else x + 0.03 if (g > 0) != bool(i) else y - 0.03 - w; etals.append((s, s + w, -0.2, z, rangs)); u = 3 * v + 5 * i
            for q in M.ranger(s + 0.02, -0.2, z, *[[r[(u + j) % 11] for j in range(k)] for r in (DEVANT, DERRIERE)[:rangs]]): P.met(*q)
            for s0, s1 in ((x, s), (s + w, y)): s1 - s0 > 0.95 and tables.append((s0 + 0.06, s1 - 0.06))
    else: tables = [(s0 + 0.06, s1 - 0.06) for x, y in P.baies for s0, s1 in ([(x, y)] if not coupe or not x <= coupe[0] <= y else [(x, coupe[0]), (coupe[1], y)]) if s1 - s0 > 0.6]
    # le milieu de la salle : gondoles en libre-service, sacs de grains ou caisse de vin, hors du passage de la porte
    n = 0
    for x, y in P.libres([(a - 0.35, b + 0.35)] + ([tuple(P.porte)] if P.porte else []), 0.4):
        if sup: [P.met('gondole', s, -1.7, SOL) for s in file(x, y, 1.28, 0.8)[:2]]
        elif not fine:
            for s in file(x, y, 0.46, 0.1)[:3]: P.met(('sac-lentilles', 'sac-haricots', 'sac-riz')[(n + v) % 3], s, -1.42, SOL, 15 * n); n += 1
        elif y - x > 0.6: P.met('chevalet', (x + y) / 2, -1.7, SOL, 8)
    nu = [(s0 + s1) / 2 for s0, s1, nom, _ in fond if nom is None]; genre == 'fine' and nu and P.met('carte', nu[0], M.PLAT, 1.6)
    # les lampes au-dessus des glaces ; la balance pendue du primeur
    lampe = 'abat-jour' if fine and v % 2 else 'cone'; interdit = [(coupe[0] + 0.1, coupe[1] - 0.1)] if coupe else []
    for x, y in P.baies:
        for s0, s1 in [(x, y)] if not interdit or not x <= interdit[0][0] <= y else [(x, interdit[0][0]), (interdit[0][1], y)]:
            for s in file(s0 + 0.1, s1 - 0.1, 0.5, (1.0, 1.4)[v % 2])[:3]: P.met(lampe, s, -0.75, 1.95)
    genre in ('primeur', 'vrac') and L > 4 and P.met('balance-pendue', a + 0.3 if g > 0 else b - 0.3, -1.25, 1.95)
    baies, P.baies = P.baies, tables; tables and P.vitrines(TABLES[genre], T, 0.95, (0.12, 0.2)[v % 2], 0.06); P.baies = baies
    bois = 'noyer' if fine else 'chene'; cote = {'primeur': ('fine', 'primeur'), 'vrac': ('primeur', 'fine'), 'fine': ('fine', 'fine'), 'miel': ('fine', 'fine'), 'superette': ('fine', 'fine')}[genre][::g]
    return M, lambda A: salle(A, M.salle, bar, 'zinc' if fine else 'chene', ('c-marbre', 'chene')[v % 2 and not fine], [(s0, s1, nom, d) for s0, s1, nom, d in fond if nom], ('c-creme', 'c-ivoire')[v % 2], (bois, 0.95), ('noyer' if fine else ('carreau', 'chene')[v % 2] if not sup else 'carreau'), etals, [(s0, s1, -0.95, -0.28, M.TABLE, bois) for s0, s1 in tables],
                              [('g', -M.PROF, -1.15, cote[0], 0.0), ('d', -M.PROF, -1.15, cote[1], 0.0)]), rampes(L, (-1.2, 2.45, 1.2, 1.6), (-2.0, 2.65, 0.9, 2.2), (-0.3, 2.55, 0.6, 1.7)), None
