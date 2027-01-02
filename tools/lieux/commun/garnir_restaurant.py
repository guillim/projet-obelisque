"""Les restaurants posés tout seuls (T1048). Contrat : `garnitures.py`. Cinq tables, une seule salle : c'est ce qu'on y sert, et le comptoir, qui les distinguent."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'tables': 'bistrot', 'brasserie': 'brasserie', 'restaurant': 'soignee'}
BOUTIQUES = {**dict.fromkeys(('m-basilico', 'mt-piada', 'commeavant', 'encore', 'pasta', 'p-partronde', 'p-rinaldo', 'p-vivarola', 'titi'), 'trattoria'),
             **dict.fromkeys(('reglisse', 'alencon', 'troiscoups'), 'brasserie'), 'marmite': 'bistrot',
             **dict.fromkeys(('semoule', 'medina', 'majouja', 'cedre', 'm-cedre', 'am-milet', 'gauloise', 'poivresel', 'azur', 'nusa', 'toque', 'logis', 'souche', 'm-lena', 'am-cadets'), 'cantine')}      # d'ailleurs, ou sans façon : ni nappe à carreaux, ni ardoise du midi
SAUF = dict.fromkeys(('am-jadeline', 'am-poke', 'am-bol', 'bellacqua', 'mt-hako', 'mt-hako2', 'mt-kochi', 'mt-bol', 'mt-nouilles', 'bolmidi', 'mamanbol', 'nouille', 'boiteabols', 'atoll', 'siam', 'clementine', 'riz', 'mangouste', 'paprika', 'kiyomizu', 'belvedere', 'wa-thai'), 'cantine asiatique')

# tables de la vitrine, milieu de table du plus garni au plus simple, couverts, ce qui tient le comptoir, sa part de la largeur, lampe au-dessus des tables
STYLES = {
    'bistrot': dict(tables=('table-vichy', 'table-vichy', 'table-bois'), milieu=((('carafe', 0.0, -0.2), ('pain', 0.0, 0.22)), (('carafe', 0.0, -0.2),)), couverts=('couvert-1', 'couvert-2'), bar=('marmite', 'bouteilles-2', 'verres'), part=0.3, lampe=True),
    'brasserie': dict(tables=('table-nappe', 'table-ronde'), milieu=((('bouteille', 0.08, -0.17), ('epices', -0.08, 0.17)), (('epices', 0.0, 0.17),)), couverts=('couvert-3', 'couvert-4'), bar=('tireuse', 'machine-cafe', 'verres', 'bouteilles-1'), part=0.45, lampe=True),
    'soignee': dict(tables=('table-nappe',), milieu=((('bougie', -0.07, 0.17), ('bouteille', 0.08, -0.17)), (('bougie', -0.06, 0.18),)), couverts=('couvert-4', 'couvert-2'), bar=('verres', 'bouteilles-2'), part=0.0, lampe=False),
    'trattoria': dict(tables=('table-vichy', 'table-bois'), milieu=((('bougie', -0.07, 0.17), ('bouteille', 0.08, -0.17)), (('bougie', -0.06, 0.18),)), couverts=('couvert-3', 'couvert-1'), bar=('bouteilles-1', 'verres', 'machine-cafe'), part=0.38, lampe=True),
    'cantine': dict(tables=('table-bois',), milieu=((('epices', -0.06, 0.14), ('carafe', 0.06, -0.2)), (('epices', 0.0, 0.14),)), couverts=('couvert-2', 'couvert-4'), bar=('marmite', 'verres', 'machine-cafe'), part=0.34, lampe=True)}


# les bois et la banquette d'une adresse à la suivante : (boiserie, assise)
TEINTES = {'bistrot': (('bois', 'moleskine'), ('c-vert', 'moleskine'), ('hetre', 'c-vert')), 'brasserie': (('bois', 'moleskine'), ('bois', 'c-vert'), ('c-noir', 'moleskine')),
           'soignee': (('c-noir', 'c-creme'), ('c-vert', 'c-creme'), ('bois', 'c-vert')), 'trattoria': (('hetre', 'c-vert'), ('c-herbe', 'moleskine'), ('hetre', 'moleskine')),
           'cantine': (('hetre', 'c-herbe'), ('c-creme', 'c-pain'), ('hetre', 'c-pain'))}


def garnir(P):
    import metier_restaurant as M
    L, v, T, C, S = P.L, P.v, M.T, M.C, STYLES[P.genre]; teinte = TEINTES[P.genre][v % 3]; part = S['part'] or (0.26 if v % 2 and L > 7 else 0)
    # le comptoir d'un côté sous ses bouteilles, la banquette de l'autre sous ses miroirs ; une petite salle n'a que l'un des deux
    bar = P.comptoir(min(4.4, max(1.7, L * part)), 0.3) if part and L > 5.2 else P.comptoir(L - 0.6, 0.3) if part and P.genre != 'bistrot' and v % 2 and L < 4.6 else None; g = 1 if bar and bar[0] < L - bar[1] else -1
    fond = [(a, b) for a, b in P.libres([(bar[0] - 0.45, bar[1] + 0.45)] if bar else [], 0.15) if b - a > 1.4]
    depart = (M.BAR[0] + 0.15 - bar[0] + (0.6 * v) % max(0.1, 2 * (M.MUR - M.BAR[0]) - 0.4 - bar[1] + bar[0])) % (2 * M.MUR) if bar else (0.0, 1.6, 0.8, 0.0)[v % 4]       # le mur peint se répète en miroir : ses bouteilles tiennent 6,5 m
    porte = [(P.porte[0] - 0.02, P.porte[1] + 0.02)] if P.porte else []; tables = []; large = 2.35 if L > 9 else 2.0 if P.genre == 'soignee' else 1.72
    for a, b in P.libres(porte, 0.1):
        n = file(a, b, large, 0.0) or file(a, b, 1.7, 0.0); tables += [(s, 1, 1) for s in n]
        if not n and b - a > 1.2: tables.append((a + 0.42, 0, 1) if P.porte and a > P.porte[0] else (b - 0.42, 1, 0))
    places = []; c0, c1 = S['couverts'][::P.sens]
    for k, (s, a, b) in enumerate(tables):
        d, t, jeu = -0.62 - 0.04 * (k % 2), S['tables'][(k + v) % len(S['tables'])], (3, -4, 0)[(k + v) % 3]; un = lambda a, b, q, x=1, y=1: M.dresser(s, d, t, a and x and c0, b and y and c1, q, chaises=(a, b), jeu=jeu); seul = (a, b) if a + b == 1 else (k % 2, 1 - k % 2)
        places.append([un(a, b, q) for q in S['milieu']] + ([un(1, 1, S['milieu'][1], *seul), un(1, 1, S['milieu'][1], 0, 0), un(*seul, S['milieu'][1])] if a + b > 1 else []))
    for a, b in fond:
        for k, s in enumerate(file(a, b, 1.05, 0.25)):
            t = S['tables'][(k + v + 1) % len(S['tables'])]; un = lambda c, q: M.dresser(s, -1.98, t, c and c0, c and c1, q, chaises=(0, 0)); places.append([un(1, S['milieu'][1]), un(0, S['milieu'][1][:1])])
    comptoir = []
    if bar:
        w = bar[1] - bar[0]; n = min(len(S['bar']), max(1, int(w / 0.75))); l = [S['bar'][(k + v) % len(S['bar'])] for k in range(n)] if n < len(S['bar']) else list(S['bar'])
        comptoir = [[[(q, bar[0] + w * (k + 0.5) / n if g > 0 else bar[1] - w * (k + 0.5) / n, -1.9, C, 0)]] for k, q in enumerate(l)]
    P.doser(comptoir + [[[('suspension', s, -0.75, 1.95, 0)]] for s, *_ in (tables if S['lampe'] else ())] + places)
    # les murs : appliques devant leurs halos, cadres de côté, l'ardoise du bistrot debout près du comptoir
    for q in M.appliques(depart, L): 0.4 < q[1] < L - 0.4 and P.met(*q)
    for s, a, n in ((0.07, 90, 1 + v % 3), (L - 0.07, -90, 1 + (v + 1) % 3)): P.met('cadre-%d' % n, s, -1.1, 1.75, a)
    if P.genre == 'bistrot' and bar: P.met('chevalet', bar[1] - 0.4 if g > 0 else bar[0] + 0.4, -1.3, SOL, 8 * g)
    lampes = rampes(L, (-0.75, 2.0, 0.85, 1.9), (-1.95, 2.3, 0.7, 2.4), (-2.75, 1.95, 0.5, 2.0), (-1.7, 2.85, 0.55, 2.8))
    return M, lambda A: salle(A, M.salle, banquettes=tuple(fond), comptoir=bar, depart=depart, boiserie=teinte[0], assise=teinte[1]), lampes, None
