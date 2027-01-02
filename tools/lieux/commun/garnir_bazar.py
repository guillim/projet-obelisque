"""Bazars et bureaux de tabac posés tout seuls (T1062). Contrat : `garnitures.py`. Les deux sont rangés ensemble dans le relevé : chaque buraliste est nommé ; les supérettes, les papeteries, les maquettes et le marchand de jouets ne sont pas des bazars."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'bazar': 'bazar', 'tabac': 'tabac'}
BOUTIQUES = {'cy-tabac': 'tabac', 'mon17-tabac': 'tabac', 'tabac': 'tabac', 'wa-civette': 'tabac'}
SAUF = {'am-joujou': 'jouets', 'am-marche': 'supérette', 'cy-croisillon': 'supérette', 'cy-perd': 'supérette', 'cy-plume': 'papeterie', 'cy-wagon': 'maquettes', 'mt-encrier': 'papeterie', 'monoprune': 'grand magasin'}

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]), sur une estrade profonde de 0,9 m.
SUR = lambda socle, h, q, a=0, w=0.5: (w, [(socle, 0, -0.52, 0, 0), (q, 0, -0.52, h, a)])
BALLONS, BAC, BALAIS = (0.6, [('ballons', 0, -0.52, 0, 0)]), (0.96, [('bac-soldes', 0, -0.52, 0, 0)]), (0.52, [('balais', 0, -0.6, 0, 20)])
SEAUX, DOUX = (0.74, [('seaux-vifs', -0.2, -0.62, 0, 10), ('seaux-doux', 0.2, -0.36, 0, -25)]), (0.52, [('bassines', 0, -0.52, 0, 0)])
BAZAR = (
    [BALLONS, SEAUX, (0.84, [('cabas', 0, -0.55, 0, 0)]), SUR('cube-jaune', 0.24, 'flacons', 6), (0.62, [('arrosoirs', 0, -0.5, 0, 0)]), BALAIS],
    [BAC, (0.5, [('boites', 0, -0.52, 0, 8)]), DOUX, BALAIS, (0.62, [('peluches', 0, -0.5, 0, 0)]), SUR('cube-bleu', 0.4, 'moulins')],
    [(0.62, [('arrosoirs', 0, -0.5, 0, 0)]), (0.54, [('paniers', 0, -0.52, 0, 0)]), SUR('cube-bleu', 0.4, 'moulins'), (0.62, [('peluches', 0, -0.5, 0, 0)]), (0.84, [('cabas', 0, -0.55, 0, 0)]), (0.4, [('parapluies', 0, -0.52, 0, 0)])])
TABAC = (
    [SUR('socle-acajou', 0.22, 'cigares', 6), (0.56, [('grattage', 0, -0.45, 0, -5)]), SUR('socle-acajou-haut', 0.42, 'pipes', -6), (0.4, [('parapluies', 0, -0.52, 0, 0)])],
    [SUR('socle-acajou-haut', 0.42, 'pipes', 6), (0.72, [('confiseries', -0.13, -0.4, 0, 0)]), SUR('socle-acajou', 0.22, 'cigares', -6), SUR('socle-acajou', 0.22, 'grattage', 4)])


def garnir(P):
    import metier_bazar as M
    return (_tabac if P.genre == 'tabac' else _bazar)(P, M)


def _tabac(P, M):
    L, v, g, C = P.L, P.v, P.sens, M.C; w = min(4.2, max(1.5, L * (0.5, 0.42)[v // 2 % 2])); a, b = P.comptoir(w, 0.4); c, l = (a + b) / 2, b - a
    P.met('caisse', c - (l / 2 - 0.35) * g, -2.25, C, 0); P.met('grattage', c + (l / 2 - 0.32) * g, -2.15, C)
    if l > 1.7: P.met('briquets', c + (l / 2 - 0.72) * g, -2.13, C)
    if l > 2.5: P.met('confiseries', c - 0.05, -2.2, C)
    # la presse contre un mur de côté, loin du comptoir ; l'armoire à boissons au fond, à côté de lui
    autre = [(x, y) for x, y in P.libres([(a - 0.1, b + 0.1)], 0.14)]
    porte = P.porte or (-9, -9); bout = 1 if c < L / 2 else -1; x = L - 0.31 if bout > 0 else 0.31; court = L < 3.4
    if not (porte[0] - 0.35 < x < porte[1] + 0.35): P.met('presse', x, -1.62, SOL, -90 * bout)
    elif not court: P.met('presse', L - 0.31 if bout < 0 else 0.31, -1.45, SOL, 90 * bout)
    for x, y in autre:
        for k, s in enumerate(file(x, y, 0.64, 1.0)[:1 + (y - x > 3)]): P.met('frigo' if k == 0 else 'presse', s, -2.68 if k == 0 else -2.77, SOL)
    m = max(P.libres([porte] if P.porte else [], 0.7), key=lambda z: z[1] - z[0], default=None)
    if m and m[1] - m[0] > 0.7 and L > 3.8: P.met('mange-debout', (m[0] + m[1]) / 2 + 0.2 * g, -1.45, SOL)
    # la carotte près de la porte, le caisson des jeux dans la plus large vitre
    q = porte[1] + 0.28 if P.porte and P.axe < L / 2 else porte[0] - 0.28 if P.porte else L * 0.2; P.met('carotte', q, -0.3, 1.85); large = max(P.baies, key=lambda z: z[1] - z[0] if not (P.porte and z[0] < P.axe < z[1]) else 0); s = (large[0] + large[1]) / 2
    if large[1] - large[0] > 1.0 and abs(s - q) > 0.62: P.met('tirage', s, -0.3, 2.2)
    for s in file(0.4, L - 0.4, 0.3, 1.5): P.met('opale', s, -1.62, 2.15)
    P.vitrines(TABAC[v % 2], P.Z, 0.95, 0.24, 0.12)
    return M, lambda A: salle(A, M.salle, 'tabac', ((a, b),), depart=(0.0, 1.1)[v // 2 % 2] - a, ton=('c-creme', 'c-olive', 'c-bordeaux')[v % 3]), rampes(L, (-0.8, 2.6, 1.0, 2.0), (-1.7, 2.6, 1.0, 2.1), (-2.5, 2.6, 1.0, 2.2)), 'acajou'


def _bazar(P, M):
    L, v, C = P.L, P.v, M.C; a, b = P.comptoir(min(1.7, max(1.1, L * 0.24)), 0.35); P.met('caisse', (a + b) / 2 - 0.25, -2.25, C)
    # des gondoles en épi, on voit le bout et les deux faces ; trop étroit : une seule, à plat au fond
    noms = [('gondole-jouets', 'gondole-menage', 'gondole-pastel')[(k + v) % 3] for k in range(3)]; k = 0
    for x, y in P.libres([(a - 0.55, b + 0.55)] + ([(P.porte[0] + 0.05, P.porte[1] - 0.05)] if P.porte else []), 0.3):
        for s in file(x, y, 0.64, 0.85): k < 3 and P.met(noms[k], s, -1.72, SOL, 90 if v % 2 == 0 else 82); k += 1
    if not k:
        for x, y in P.libres([(a - 0.05, b + 0.05)], 0.2): not k and y - x > 1.15 and P.met(noms[0], (x + y) / 2, -2.4, SOL); k = 1
    P.vitrines(BAZAR[v % 3], P.Z, 0.85, (0.14, 0.22)[v // 3 % 2], 0.1)
    for s in file(0.5, L - 0.5, 1.2, 1.1): P.met('reglette', s, -1.45, 2.15)
    if v % 2 == 0 or L > 7: [P.met('lampions', s, -0.62, 2.05) for s in file(0.4, L - 0.4, 1.0, 2.2)[:2] if not (P.porte and P.porte[0] - 0.4 < s < P.porte[1] + 0.4)]
    return M, lambda A: salle(A, M.salle, 'bazar', ((a, b),), depart=0.98 * (v * 2 % 5)), rampes(L, (-0.8, 2.6, 1.05, 2.0), (-1.7, 2.6, 1.0, 2.1), (-2.5, 2.6, 0.9, 2.2)), 'c-blanc'
