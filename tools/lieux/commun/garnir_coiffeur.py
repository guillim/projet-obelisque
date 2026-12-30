"""Le coiffeur posé tout seul (T1062) : salon et barbier. Contrat : `garnitures.py`. Les postes au mur du fond, chacun son fauteuil devant sa glace, le bac au bout le plus loin de la porte, l'accueil dès que la largeur suit ; en vitrine, têtes d'étude, produits, enseigne tournante. Aucun nom."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'coiffure': 'salon'}
BOUTIQUES = {'barbier': 'barbier'}
# ce qui se voit de loin, par variante : la glace, le fauteuil, les murs de côté et leur soubassement
SALON = (('coiffeuse-arche', 'fauteuil-sauge', 'c-craie', 'c-sauge', 'bac-sauge'), ('coiffeuse', 'fauteuil-cognac', 'c-craie', 'c-poudre', 'bac-noir'), ('coiffeuse', 'fauteuil-noir', 'c-eau', 'c-craie', 'bac-noir'), ('coiffeuse-arche', 'fauteuil-cognac', 'c-ivoire', 'c-foret', 'bac-sauge'))
BARBE = (('fauteuil-barbier', 'c-ivoire', 'acajou'), ('fauteuil-barbier-vert', 'c-ivoire', 'c-foret'), ('fauteuil-barbier', 'c-foret', 'acajou'), ('fauteuil-barbier-vert', 'c-craie', 'c-noir'))


def garnir(P):
    import metier_coiffeur as M
    L, v = P.L, P.v % 4; barbe = P.genre == 'barbier'; p0, p1 = P.porte or (-1.0, -1.0); F, C = M.FOND, M.C
    if barbe: glace, (siege, ton, bas) = 'coiffeuse-barbier', BARBE[v]; pas, bac = 1.42, 'bac-noir'
    else: glace, siege, ton, bas, bac = SALON[v]; pas = 1.3
    angles = (14, -18, 24, -10, 8); loin = -1 if P.axe > L / 2 or (not P.porte and v % 2) else 1; bouts = [0.14, L - 0.14]; bars, calmes = [], []      # `loin` : le côté où l'on travaille, à l'opposé de la porte
    # l'accueil : du côté de la porte, jamais derrière elle
    if L > 5.6:
        w = 1.25 if L < 8 else 1.6; m = P.axe - loin * 0.45 if P.porte and L > 7 else (0.5 + w / 2 if loin > 0 else L - 0.5 - w / 2); m = min(max(m, 0.45 + w / 2), L - 0.45 - w / 2); bars = [(m - w / 2, m + w / 2)]
        P.met('caisse', m + 0.12, -1.62, C); P.met(('gamme-ambre' if barbe else 'gamme-poudre' if v % 2 else 'gamme-sauge'), m - w / 2 + 0.22, -1.61, C); bouts[0 if loin > 0 else 1] = m + loin * (w / 2 + 0.25)
    a, b = bouts; reste = b - a
    # le mur du fond, du bout de la salle vers la porte : le bac, les postes, puis l'attente
    x = b if loin > 0 else a; prend = lambda l: (x - loin * l, x - loin * l / 2)
    if reste > 3.6 and not barbe or reste > 5.6: x, m = prend(0.92); P.met(bac, m, -2.27, SOL); reste -= 0.92
    n = max(1, min(4 if L > 10.5 else 3, int(reste / pas))); large = min(pas + 0.25, reste / n) if n > 1 else min(reste, pas + 0.3); postes = []
    for k in range(n): x, m = prend(large); postes.append(m); reste -= large
    calmes = [(max(0.06, min(postes) - large / 2), min(L - 0.06, max(postes) + large / 2))]
    for k, m in enumerate(postes): [P.met(n_, s_, d_, z_ + (0.012 if z_ == M.T else 0), *a_) for n_, s_, d_, z_, *a_ in M.poste(m, glace, siege, 'rasage' if barbe else ('outils-1', 'outils-2')[(k + v) % 2], angles[(k + v) % 5])]
    if n > 1 and P.reste > 2300: P.met('tabouret' if barbe else ('chariot', 'casque-corail', 'chariot', 'casque-blanc')[v], sum(postes[:2]) / 2, -1.42 if barbe or v % 2 == 0 else -1.3, SOL, 20 if barbe or v % 2 == 0 else 180)
    if reste > 1.35: x, m = prend(1.35); P.met('banquette', m, -2.66, SOL); P.met('revues', m - 0.35, -2.6, SOL + 0.442); reste -= 1.35
    if reste > 0.75: x, m = prend(0.75); P.met('casque-blanc' if v % 2 else 'casque-corail', m, -2.6, SOL, -12 * loin) if not barbe else P.met('plante-haute', m, -2.55, SOL); reste -= 0.75
    if reste > 0.6 and P.reste > 1700: x, m = prend(0.6); P.met('plante-haute', m, -2.55, SOL)
    # les lampes, basses de lumière et légères
    if bars: P.met('anneau' if not barbe else 'globe', sum(bars[0]) / 2, -1.6, 2.15)
    elif L > 3.3: P.met('globe', P.axe, -1.45, 2.15)
    # la vitrine : chaque baie prend un groupe de tête, puis des légers ; deux baies voisines n'ont pas le même
    H, B = SOL + 0.962, SOL + 0.612; tete = ('tete-carre', 'tete-boucles', 'tete-chignon'); pied = ('soins', 'boucles', 'outils')
    def coiffe(k): return (0.62, [('socle-haut', 0, 0, 0, 0), (tete[k % 3], 0, 0, 0.962, 14)])
    lourd = [(0.5, [('enseigne-pied', 0, 0, 0, 0)]), (0.5, [('socle-bas', 0, 0, 0, 0), ('gamme-ambre', 0, 0, 0.612, 0)])] if barbe else [coiffe(v), (0.9, [('etagere', 0, 0.02, 0, -5)]), coiffe(v + 1), (0.5, [('socle-bas', 0, 0, 0, 0), ('gamme-sauge' if v % 2 else 'gamme-poudre', 0, 0, 0.612, 0)]), coiffe(v + 2)]
    leger = [(0.62, [('pied-' + pied[(k + v) % 3], 0, 0, 0, 7)]) for k in range(3)]; suite = [q for k in range(5) for q in ((lourd[k % len(lourd)] if barbe else lourd[(k + v % 2) % len(lourd)],) + ((leger[k % 3],) if k < 3 else ()))]
    if v % 2 and not barbe: suite[0], suite[1] = suite[1], suite[0]                # le barbier garde son enseigne en tête : une vitrine étroite n'a qu'un groupe
    vitrine(P, suite)
    for s, r, k in ((0.09, 90, 0), (L - 0.09, -90, 1)): P.met('cadre-' + pied[(v + 1 + k) % 3], s, -1.25, 1.75, r)
    return M, lambda A: salle(A, M.salle, 'barbier' if barbe else 'salon', tuple(bars), depart=(0.0, 0.9, 1.7, 2.6)[v], calmes=calmes, ton=ton, bas=bas), rampes(L, (-0.8, 2.6, 1.0, 2.1), (-1.7, 2.6, 1.05, 2.1), (-2.5, 2.6, 0.9, 2.2)), None


def vitrine(P, suite, d=-0.42, jeu=0.3):
    """Des groupes posés au sol derrière la vitre, un par un d'une baie à l'autre tant que la place et les triangles le permettent, jamais deux fois le même de suite."""
    places = [[a + 0.1, b - 0.1, []] for a, b in P.baies if b - a > 0.6]; k = 0
    for tour in range(4):
        for q in places:
            for e in range(len(suite)):
                w, g = suite[(k + e) % len(suite)]; pris = sum(x[0] + jeu for x in q[2])
                if pris + w <= q[1] - q[0] and (w, g) not in q[2] and sum(P.tri[n] for n, *_ in g) + sum(P.tri[n] for z in places for x in z[2] for n, *_ in x[1]) <= P.reste: q[2].append((w, g)); k += e + 1; break
    for a, b, l in places:
        if not l: continue
        e = (b - a - sum(w for w, _ in l)) / (len(l) + 1); s = a + e
        for w, g in l[::P.sens]: P.groupe(g, s + w / 2, SOL, d); s += w + e
