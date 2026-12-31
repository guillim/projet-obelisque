"""Chocolatiers posés tout seuls (T1050). Contrat : `garnitures.py`. Les beignets restent dehors : le métier n'a ni beignet ni présentoir à beignets."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'chocolat': 'maison'}
BOUTIQUES = {'am-berlingot': 'confiserie'}                                          # un confiseur, façade rose

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]) : un sujet haut derrière, le bas devant. Quatre vitrines : deux de chocolat, deux de sucre.
SUR = lambda socle, h, q, a=0, w=0.44, *devant: (w, [(socle, 0, -0.66, 0, 0), (q, 0, -0.66, h, a), *devant])
MAISON = (
    [SUR('socle-bas', 0.12, 'tablette-geante', 8, 0.5, ('plateau-bonbons', 0, -0.22, 0, 0)), (0.46, [('ballotins-bruns', 0, -0.66, 0, 6), ('bonbons-noirs', 0, -0.28, 0, -5)]), SUR('socle-haut', 0.3, 'cabosse', 0, 0.4, ('coffret-ouvert-brun', 0.02, -0.25, 0, -8)), (0.66, [('tablettes-1', 0, -0.68, 0, 0), ('plateau-ganaches', -0.12, -0.3, 0, 5)]),
     SUR('socle-bas', 0.12, 'rochers', 0, 0.42), (0.44, [('coffrets-2', 0, -0.68, 0, 14), ('coffret-ouvert-rouge', 0, -0.27, 0, 10)])],
    [SUR('socle-haut', 0.3, 'rochers', 0, 0.42, ('bonbons-couleurs', 0, -0.25, 0, 4)), (0.44, [('coffrets-1', 0, -0.66, 0, 8), ('coffret-ouvert-rouge', 0.02, -0.26, 0, -10)]), SUR('socle-haut', 0.3, 'tablette-geante-lait', -8, 0.5, ('plateau-ganaches', 0, -0.24, 0, 0)), (0.66, [('tablettes-2', 0, -0.68, 0, 0), ('plateau-fruits', 0.13, -0.28, 0, -5)]),
     SUR('socle-bas', 0.12, 'cabosse', 20, 0.36), (0.46, [('ballotins-bruns', 0, -0.68, 0, -8), ('coffret-ouvert-brun', 0, -0.28, 0, 12)]), (0.44, [('coffrets-3', 0, -0.64, 0, 12), ('bonbons-noirs', 0, -0.26, 0, 6)])])
SUCRE = (
    [SUR('socle-menthe', 0.2, 'macarons-roses', 0, 0.42, ('plateau-macarons', 0, -0.22, 0, 0)), (0.46, [('bocaux-1', 0, -0.68, 0, 0), ('ballotins-pastel', 0, -0.3, 0, -6)]), SUR('socle-menthe', 0.2, 'sucettes', 0, 0.42, ('plateau-fruits', 0, -0.24, 0, 0)), (0.46, [('coffrets-3', 0, -0.66, 0, 12), ('coffret-ouvert-rouge', 0, -0.26, 0, -8)]),
     SUR('socle-menthe', 0.2, 'bocaux-2', 0, 0.46, ('bonbons-couleurs', 0, -0.26, 0, 5)), (0.66, [('tablettes-2', 0, -0.68, 0, 0), ('plateau-macarons', -0.1, -0.3, 0, 5)])],
    [SUR('socle-menthe', 0.2, 'bocaux-2', 0, 0.48, ('plateau-fruits', 0, -0.25, 0, 0)), SUR('socle-menthe', 0.2, 'macarons-verts', 0, 0.42, ('coffret-ouvert-rouge', 0, -0.24, 0, 8)), (0.46, [('ballotins-pastel', 0, -0.68, 0, 6), ('bonbons-couleurs', 0, -0.28, 0, -5)]), (0.4, [('sucettes', 0, -0.62, 0, 0), ('plateau-macarons', 0, -0.26, 0, 0)]),
     SUR('socle-menthe', 0.2, 'coffrets-2', 14, 0.42, ('plateau-fruits', 0, -0.24, 0, 0)), (0.46, [('bocaux-1', 0, -0.66, 0, 0), ('coffret-ouvert-brun', 0, -0.26, 0, 6)])])


def garnir(P):
    import metier_chocolatier as M
    L, v = P.L, P.v; sucre = P.genre == 'confiserie' or v % 2 == 1; k = v // 2 % 2; T, C, g = M.TABLE, M.COMPTOIR, P.sens
    bar = P.comptoir(min(3.2, max(1.35, L * (0.42 if k else 0.34))), 0.5); a, b = bar; c = (a + b) / 2
    # la vitrine-comptoir éclairée porte peu : la caisse, un sac, une balance de confiseur s'il y a la place
    P.met('caisse', c + g * (b - a) * 0.3, -1.85, C); P.met('sac-rose' if sucre else 'sac-brun', c + g * ((b - a) * 0.3 - 0.36), -1.87, C, 10); b - a > 1.9 and (P.met('balance', c - g * (b - a) * 0.28, -1.85, C) if sucre else P.met('coffrets-%d' % (2 + k), c - g * (b - a) * 0.28, -1.87, C, 12))
    # au milieu, une ou deux tables de coffrets, hors du passage de la porte
    table, dessus = ('table-menthe', ('coffrets-3', 'ballotins-pastel', 'sac-rose')) if sucre else ('table-brune', ('coffrets-1', 'ballotins-bruns', 'sac-brun'))
    for x, y in P.libres([(a - 0.4, b + 0.4)] + ([tuple(P.porte)] if P.porte else []), 0.45):
        for s in file(x, y, 1.25, 0.7)[:2]: P.groupe([(table, 0, -1.6, SOL, 0), (dessus[0], -0.36, -1.6, T, 8), (dessus[1], 0.05, -1.58, T, -6), (dessus[2], 0.42, -1.62, T, 12)], s, 0)
    for s in file(a, b, 0.5, 0.9)[:3]: P.met('lustre' if sucre else 'suspension', s, -1.3, 2.3 if sucre else 2.4)
    for s, r in ((0.09, 90), (L - 0.09, -90)): P.met('image-sucre' if sucre == bool(k) else 'image-cacao', s, -0.6, 1.7, r) if (r > 0) == (g > 0) or L > 5 else None
    P.vitrines((SUCRE if sucre else MAISON)[k], P.Z, 0.95, 0.16, 0.12)
    sol = (('damier', 'marbre') if sucre else ('chene', 'marbre'))[k]
    return M, lambda A: salle(A, M.salle, 'confiserie' if sucre else 'maison', (), bar, 1.9 * v, sol), rampes(L, (-1.2, 2.4, 1.3, 1.6), (-2.0, 2.6, 0.9, 2.3), (-0.3, 2.55, 0.6, 1.7)), 'c-petale' if sucre else 'creme'
