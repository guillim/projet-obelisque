"""Les cafés posés tout seuls (T1048). Contrat : `garnitures.py`. Une salle ne sert que ce que sert la boutique : une cantine n'est pas un café."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'cafe': 'cafe'}
# `zinc` : tabac et café de quartier ; `coffee` : comptoir de chêne ou de carreaux blancs, gâteaux ; `cafe` prend l'un ou l'autre d'une adresse à la suivante
BOUTIQUES = {**dict.fromkeys(('am-caraque', 'am-bouchon', 'p-blague', 'm-tabac', 'buffet', 'colonnade', 'mt-coulisses', 'mt-greville', 'parvis', 'georgette', 'mt-wicket'), 'zinc'),
             **dict.fromkeys(('starbrick', 'grignoter', 'am-grignoter', 'amandino', 'tribunes', 'am-citadin', 'toutfrais'), 'coffee')}
SAUF = dict.fromkeys(('p-gazette', 'rizroule'), 'cantine asiatique')                # rangées sous `cafe`, elles servent des nems et des kimbaps

# table, chaise, ce qu'on y boit [(pièce, ds, dd)], lampe, façade et dessus du comptoir, mur du comptoir et de la salle, lambris, sol
STYLES = {
    'zinc': dict(table='gueridon', chaise='chaise-rotin', tasses=((('creme', -0.09, 0.03), ('journal', 0.16, 0.0)), (('express', 0.0, 0.05),), (('creme', 0.08, 0.02),)), lampe='globe', bar=('zinc', 'zinc'), murs=('zinc', None), lambris=('vert', 1.05), sol='carreau'),
    'brun': dict(table='gueridon', chaise='chaise-bois', tasses=((('express', -0.09, 0.05), ('journal', 0.16, 0.0)), (('creme', 0.0, 0.04),), (('journal', 0.02, 0.0),)), lampe='abat-jour', bar=('chene', 'zinc'), murs=('zinc', 'salon'), lambris=('chene', 1.05), sol='carreau'),
    'chene': dict(table='table-chene', chaise='chaise-chene', tasses=((('flat-white', -0.12, 0.0), ('bouquet', 0.14, -0.14)), (('the', 0.0, 0.0),), (('gouter', 0.0, 0.0),)), lampe='cone', bar=('chene', 'c-marbre'), murs=('coffee', 'salon'), lambris=None, sol='chene'),
    'metro': dict(table='table-chene', chaise='chaise-chene', tasses=((('gouter', 0.0, 0.0),), (('flat-white', 0.1, 0.04),), (('flat-white', -0.1, 0.0), ('journal', 0.14, 0.0))), lampe='cone', bar=('metro', 'c-marbre'), murs=('coffee', None), lambris=None, sol='chene')}
SUITE = {'cafe': ('zinc', 'chene', 'brun', 'metro'), 'zinc': ('zinc', 'brun'), 'coffee': ('chene', 'metro')}


def garnir(P):
    import metier_cafe as M
    L, v, T, C, l = P.L, P.v, M.T, M.C, SUITE[P.genre]; nom = l[(v + v // 4) % len(l)]; S = STYLES[nom]; vieux = nom in ('zinc', 'brun'); chaise, table = S['chaise'], S['table']; lampe = S['lampe']
    if vieux and L > 6.4: chaise = 'chaise-chene'                                # une grande salle s'assoit sur du bois simple : une chaise de chaque côté des tables plutôt que du rotin pour la moitié
    if vieux and L > 8.5: table, lampe = 'table-chene', 'cone'
    elif lampe == 'abat-jour' and L > 5.5: lampe = 'globe'
    bar = (0.35, L - 0.35) if L < 3.7 else P.comptoir(min(4.4, max(2.3, L * 0.42))); w, g = bar[1] - bar[0], 1 if bar[0] < L - bar[1] else -1; x = lambda f: bar[0] + w * f if g > 0 else bar[1] - w * f

    # la salle : une banquette et ses tables au fond, du côté que le comptoir laisse ; la rangée de la vitrine, porte dégagée
    fond = [q for q in P.libres([(bar[0] - 0.4, bar[1] + 0.4)], 0.06) if q[1] - q[0] > 1.5]; porte = [(P.porte[0] - 0.02, P.porte[1] + 0.02)] if P.porte else []; tables, verts = [], []
    for a, b in P.libres(porte, 0.1):
        n = file(a, b, 1.66, 0.0)
        for s in n: tables.append((s, 1, 1))
        if not n and b - a > 1.16: gauche = P.porte and a > P.porte[0]; tables.append((a + 0.36, 0, 1) if gauche else (b - 0.36, 1, 0))        # une seule chaise, le dos au mur
        elif not n and b - a > 0.62: verts.append(((a + b) / 2, -0.62))
    places = []
    for k, (s, a, b) in enumerate(tables):
        d, jeu, t = -0.64 - 0.05 * (k % 2), (4, -6, 3)[(k + v) % 3], S['tasses'][(k + v) % 3]; un = lambda c0, c1, q: M.dresser(s, d, table, c0 and chaise, c1 and chaise, q, jeu); seul = (a, b) if a + b == 1 else (k % 2, 1 - k % 2)
        places.append([un(a, b, t), un(a, b, t[:1]), un(a, b, ()), un(*seul, t[:1])] if a + b > 1 else [un(a, b, t), un(a, b, t[:1])])
    for a, b in fond:
        for k, s in enumerate(file(a + 0.1, b - 0.1, 0.8, 0.9 if L > 9 else 0.35)): t = (table, s, -1.98, SOL, 0); q = S['tasses'][(k + v + 1) % 3][0]; tasse = (q[0], s + q[1], -1.98 + q[2], T, 0); places.append([[t, tasse, (chaise, s, -1.42, SOL, 180 + 8 * (-1) ** k)], [t, tasse], [t]])

    # le comptoir : la machine, puis ce qui se vend ici
    M1 = [[('percolateur', x(0.24), -1.93, C, 0)]] if vieux else [[('machine-cafe', x(0.2), -1.95, C, 0), ('moulin', x(0.2) + 0.5 * g, -1.95, C, 0)], [('machine-cafe', x(0.2), -1.95, C, 0)]]; comptoir = [M1]
    if vieux: comptoir += [[[('tireuse', x(0.62), -1.85, C, 0)]], [[('cloche', x(0.9), -1.85, C, 0)]] if v % 2 else [[('sirops', x(0.88), -1.88, C, 0)]], *([[[('piles-tasses', x(0.43), -1.78, C, 0)], []]] if w > 2.6 else [])]
    elif w > 1.9: comptoir += [[[('vitrine-gateaux' if v % 4 < 2 else 'vitrine-viennoiseries', x(0.66), -1.85, C, 0)]], [[(('gateau-carotte', 'cloche')[v % 2], x(0.66) + 0.78 * g, -1.85, C, 0)], []] if w > 3.4 else [[]]]
    else: comptoir.append([[('cloche', x(0.75), -1.85, C, 0)]])
    pend = [s for s, *_ in tables][::2 if L > 9 else 1] or [(lambda q: (q[0] + q[1]) / 2)(max(P.libres(porte, 0.1), key=lambda q: q[1] - q[0], default=(0, L)))]; P.doser([[[(lampe, s, -0.8, 1.95, 0)]] for s in pend] + comptoir + places)

    # ce que le compte laisse : tabourets, plantes, murs
    for s in file(bar[0], bar[1], 0.42, 0.75)[:3] if vieux else (): not (P.porte and P.porte[0] - 0.1 < s < P.porte[1] + 0.1) and P.met('tabouret', s, -1.2, SOL)
    for s, d in verts: P.met('plante-haute', s, d, SOL, 30 * v)
    m = (bar[1] + L) / 2 if g > 0 else bar[0] / 2; libre = S['murs'][1] is None and (L - bar[1] if g > 0 else bar[0]) > 1.3
    if libre: large = (L - bar[1] if g > 0 else bar[0]) > 2.9; P.met(*(('horloge', m, M.PLAT, 2.2) if vieux else ('carte', m - (0.8 if large else 0), M.PLAT, 2.0))); [P.met('cadre', m + e, M.PLAT, 1.9) for e in ((-0.8, 0.8) if vieux and large else ())]
    if libre and not vieux and large: P.met(('etagere-tasses', 'etagere-theieres')[v % 2], m + 0.7, M.FOND, 1.75)
    murs = [(bar[0] - 0.29, bar[1] + 0.29, S['murs'][0], 0.35 * v)] + ([(a, b, 'salon', 0.4 * v) for a, b in P.libres([(bar[0] - 0.29, bar[1] + 0.29)], 0.06)] if S['murs'][1] else [])
    return M, lambda A: salle(A, M.salle, comptoir=bar, facade=S['bar'][0], dessus=S['bar'][1], murs=tuple(murs), lambris=S['lambris'], sol=S['sol'], banquettes=tuple(fond), coussins=(('c-velours', 'c-sauge'), ('c-cuir', 'c-bleu'), ('c-sauge', 'c-rose'))[v % 3]), rampes(L, (-0.8, 1.88, 0.9, 1.9), (-1.35, 2.3, 0.85, 1.7), (-2.45, 2.6, 0.75, 2.8)), None
