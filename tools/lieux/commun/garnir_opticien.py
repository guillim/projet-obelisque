"""Opticien, posé tout seul (T1049). Contrat : `garnitures.py`. Une fois sur deux les rayons rétroéclairés (`clair`), l'autre le noyer du lunetier, qui porte déjà son échelle de lecture au mur : jamais une seconde devant."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'optique': 'optique'}


def garnir(P):
    import metier_opticien as M
    E, C, L, v = M.ETAL, M.COMPTOIR, P.L, P.v; style = ('lunetier', 'clair')[v % 2]; bois = style == 'lunetier'; G = 'gradin-clair' if bois else 'gradin-velours'
    (Sa, ha), (Sb, hb) = (('socle-bois-1', 0.1), ('socle-bois-2', 0.24)) if bois else (('socle-1', 0.1), ('socle-2', 0.22))
    marches = lambda a, b, c: (0.9, [(G, 0, -0.42, 0, 0), *M.rangee(a, -0.12 * (len(a) - 1), 0.24, -0.175, 0.08), *M.rangee(b, -0.13 * (len(b) - 1) + 0.03, 0.26, -0.345, 0.16), *M.rangee(c, -0.12 * (len(c) - 1) - 0.02, 0.24, -0.515, 0.24)])
    tete = lambda q, s, h, *plus: (0.46, [(s, -0.06, -0.52, 0, 0), (q, -0.06, -0.52, h, 9), *plus]); totem = lambda *l: (0.42, [*M.totem_garni('bois' if bois else 'clair', 0.0, -0.5, 0, l, -6), ('etui-ouvert-1', 0.05, -0.23, 0, -8)])
    trio = lambda a, b, c: (0.5, [*M.portee(a, 'haut', -0.12, -0.52, 0, 8), *M.portee(b, 'moyen', 0.13, -0.4, 0, -8), *M.portee(c, 'bas', -0.07, -0.24, 0, 5)])
    socles = lambda a, b, *plus: (0.56, [(Sb, 0.12, -0.6, 0, 0), (a, 0.12, -0.55, hb, -6), (Sa, -0.12, -0.31, 0, 0), (b, -0.12, -0.26, ha, 8), *plus])
    suite = [marches(('vue-ronde-or', 'sol-papillon-ecaille', 'vue-carree-noire'), ('vue-panto-miel', 'vue-papillon-rouge', 'vue-fine-bleue'), ('sol-aviateur-or', 'vue-panto-verte', 'sol-large-rouge')),
             tete('tete-corail' if bois else 'tete-bleue', Sb, hb, *M.portee('vue-ronde-ecaille', 'bas', 0.13, -0.26, 0, -6)), (0.4, [('affiche-table', 0, -0.5, 0, 6), ('etuis-1', 0.02, -0.22, 0, -9)]), totem('vue-carree-noire', 'sol-aviateur-feu', 'vue-panto-verte', 'sol-large-blanche'),
             socles('sol-carree-noire', 'vue-panto-miel', ('etui-ouvert-2', 0.17, -0.27, 0, -10)), trio('vue-hexa-argent', 'sol-ronde-bleue', 'vue-papillon-rouge'), tete('tete-claire', Sa, ha, ('etuis-2', 0.12, -0.24, 0, 12)),
             (0.46, [('boite-essais', 0, -0.32, 0, 6)]) if bois else (0.46, [('echelle', 0, -0.58, 0, -5), *M.portee('vue-large-cristal', 'bas', 0.02, -0.25, 0, 6)]), marches(('sol-large-blanche', 'sol-ronde-bleue', 'sol-aviateur-feu'), ('vue-large-cristal', 'sol-carree-noire'), ('sol-papillon-ecaille', 'vue-ronde-ecaille', 'sol-aviateur-or')),
             tete('tete-ivoire', Sb, hb, *M.portee('sol-large-rouge', 'bas', 0.13, -0.24, 0, -8)), socles('vue-papillon-rouge', 'sol-aviateur-or', ('etuis-2', 0.17, -0.27, 0, 8)), (0.42, [('plante', 0, -0.48, 0, 20), *M.portee('vue-fine-bleue', 'bas', 0.06, -0.2, 0, -5)])]
    k = (0, 3, 8, 5, 1, 9)[v % 6]; suite = suite[k:] + suite[:k]; bar = P.comptoir(min(2.2, max(0.9, L * 0.26))); m, q = sum(bar) / 2, (bar[1] - bar[0]) / 2 - 0.22
    P.vitrines(suite, E, 0.68, 0.1, 0.06)
    # la monture géante, dans la baie la plus large, sans toucher ses bords
    if P.baies and v % 3 != 2:
        a, b = max(P.baies, key=lambda b: b[1] - b[0])
        if b - a > 1.3: P.met(('geante-ecaille', 'geante-corail')[(v // 2 + (not bois)) % 2], a + (b - a) * (0.5 if b - a < 2 else 0.34 if P.sens > 0 else 0.66), -0.33, 2.05)
    P.met('miroir', m + q * P.sens, -1.86, C, -10 * P.sens); q > 0.4 and P.met('orchidee' if v % 3 else 'plante', m - q * P.sens, -1.86, C, 30)
    # derrière, la table de vente ou le bureau de l'opticien ; des têtes sur le meuble bas
    pris = [(bar[0] - 0.35, bar[1] + 0.35)] + ([(P.porte[0] - 0.05, P.porte[1] + 0.05)] if P.porte else []); j = v
    for a, b in sorted(P.libres(pris, 0.25), key=lambda q: q[0] - q[1]):
        for s in file(a, b, 1.35, 0.6)[:2]:
            j += 1; P.groupe([('bureau', 0, -1.98, 0, 0), ('fauteuil', -0.14, -1.36, 0, 14), ('miroir', 0.36, -2.02, 0.772, 10)] if bois else [('table', 0, -1.9, 0, 0), (('chaise-corail', 'chaise-bleue')[j % 2], 0.3, -1.3, 0, -12), (('chaise-corail', 'chaise-bleue')[1 - j % 2], -0.32, -1.32, 0, 10), ('miroir', 0.1, -1.98, 0.762, 6)], s, SOL)
            P.met('suspension', s, -1.8, 2.1)
    for i, s in enumerate(file(0.3, L - 0.3, 0.4, 1.9)): P.met(('plante', 'tete-ivoire', 'orchidee', 'tete-claire')[(i + v) % 4], s, -2.79, M.MEUBLE, 8)
    for a, b in P.baies:
        for s in file(a, b, 0.95, 0.5) if b - a > 1 else (): P.met('rampe', s, -0.28, 2.5)
    ecran = []
    if v % 4 == 3 and P.baies: a, b = min(P.baies, key=lambda b: b[1] - b[0]); ecran = [(a + 0.02, min(b - 0.02, a + 1.6), 1.5)]
    return M, lambda A: salle(A, M.salle, [tuple(b) for b in P.baies], [bar], ecran, style, (0.0, 1.2, 2.3)[v // 2 % 3]), rampes(L, (-0.3, 2.55, 0.9, 1.0), (-1.5, 2.5, 0.9, 2.0), (-2.4, 2.75, 0.8, 2.0)), None
