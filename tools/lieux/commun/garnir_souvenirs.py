"""Boutiques de souvenirs posées toutes seules (T1062). Contrat : `garnitures.py`. Deux salles, le boulevard et l'arcade, et six vitrines : rue de Rivoli, elles sont côte à côte."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'souvenirs': 'paris'}
BOUTIQUES = {}
SAUF = {}

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]), sur une estrade profonde de 0,9 m.
SUR = lambda socle, h, q, a=0, w=0.62, d=-0.52: (w, [(socle, 0, -0.52, 0, 0), (q, 0, d, h, a)])
SEUL = lambda q, w, a=0, d=-0.52: (w, [(q, 0, d, 0, a)])
GEANTE, BRONZE, DOREE = SEUL('tour-geante', 0.72), SEUL('tour-bronze', 0.42, 12), SEUL('tour-doree', 0.3, 10)
BLANC, NUIT, RAYE = SEUL('tee-blanc', 0.56, 10), SEUL('tee-nuit', 0.56, -10), SEUL('tee-mariniere', 0.56, 8)
CARTES, SACS, FOULARDS, CASQUETTES, CHEVALET = SEUL('tourniquet-cartes', 0.56), SEUL('sacs', 0.56, 8), SEUL('foulards', 0.5), SEUL('casquettes', 0.44), SEUL('chevalet', 0.72, 0, -0.55)
BOULEVARD = (
    [GEANTE, BLANC, SUR('socle-rouge', 0.24, 'tours-couleur', 0, 0.66), CASQUETTES, SACS, SUR('socle-bleu', 0.4, 'coq', 20, 0.5)],
    [NUIT, SUR('socle-bleu', 0.4, 'tasses', 0, 0.66), CARTES, RAYE, SUR('socle-rouge', 0.24, 'drapeaux', 0, 0.5), DOREE],
    [SUR('socle-rouge', 0.24, 'berets', 0, 0.72), RAYE, SUR('socle-bleu', 0.4, 'tour-doree', 0, 0.5), SACS, BLANC, SUR('socle-rouge', 0.24, 'plies', 0, 0.94)])
ARCADE = (
    [BRONZE, SUR('socle-vert', 0.24, 'boules-neige', 0, 0.72), FOULARDS, SUR('socle-vert-haut', 0.42, 'assiettes', 0, 0.8), CHEVALET],
    [SUR('socle-vert-haut', 0.42, 'boule-geante', 0, 0.5), CHEVALET, SUR('socle-vert', 0.24, 'boites', 0, 0.78), BRONZE, SUR('socle-vert', 0.24, 'berets', 0, 0.72)],
    [SUR('socle-vert', 0.24, 'tours-metal', 0, 0.7), SUR('socle-vert-haut', 0.42, 'boites', 0, 0.78), FOULARDS, SUR('socle-vert', 0.24, 'boule-geante', 0, 0.5), BRONZE])


def garnir(P):
    import metier_souvenirs as M
    L, v, g, C = P.L, P.v, P.sens, M.C; vert = v % 2 == 1; w = min(3.0 if vert else 2.4, max(1.15, L * (0.42 if vert else 0.28))); a, b = P.comptoir(w, 0.35); c, l = (a + b) / 2, b - a; p = P.porte or (-9, -9)
    P.met('caisse', c - (l / 2 - 0.32) * g, -2.25, C, 0); P.met('porte-cles', c + (l / 2 - 0.2) * g, -2.2, C)
    if l > 1.75: P.met('boites' if vert else 'drapeaux', c + 0.12 * g, -2.2, C)
    # le milieu de la salle : gradins et portant au boulevard, bac à gravures et réverbère sous l'arcade ; le passage de la porte reste libre
    libre = P.libres([(a - 0.15, b + 0.15)] + ([(p[0] - 0.02, p[1] + 0.02)] if P.porte else []), 0.2)
    for i, (x, y) in enumerate(sorted(libre, key=lambda z: z[0] - z[1])):
        if vert:
            if y - x > 0.95: P.met('bac-cartes', (x + y) / 2 - (0.3 if y - x > 1.7 else 0), -1.6, SOL)
            if y - x > 1.7 or 0.36 < y - x <= 0.95: P.met('reverbere', y - 0.25 if y - x > 1.7 else (x + y) / 2, -1.7, SOL)
        elif y - x > 1.3: P.met('gradins' if (i + v // 2) % 2 == 0 else 'portant', x + 0.66, -1.75, SOL); y - x > 2.8 and P.met('portant' if (i + v // 2) % 2 == 0 else 'aimants', y - 0.7, -1.8, SOL)
        elif y - x > 0.75: P.met('aimants', (x + y) / 2, -1.9, SOL)
    # sous l'arcade les murs de côté sont nus : affiches et plaques de rue
    if vert:
        for s, q, r in ((0.09, 90, 0), (L - 0.09, -90, 1)): P.met(('affiche-tour', 'affiche-moulin', 'affiche-pont')[(v // 2 + r) % 3], s, -1.2, 1.85, q); P.met(('plaque-lilas', 'plaque-quai')[(v // 2 + r) % 2], s, -2.1, 2.1, q)
    P.vitrines((ARCADE if vert else BOULEVARD)[v // 2 % 3], P.Z, 0.92, (0.1, 0.16)[v // 6 % 2], 0.1)
    if vert: [P.met('lanterne', s, -1.65, 2.15) for s in file(0.4, L - 0.4, 0.3, 1.5)]
    else: [P.met('rail', s, -1.5, 2.15) for s in file(0.4, L - 0.4, 1.3, 1.4)]; (not P.porte or L > 4) and P.met('parapluie', max(P.baies, key=lambda z: z[1] - z[0])[0] + 0.75, -0.75, 2.2)
    return M, lambda A: salle(A, M.salle, 'arcade' if vert else 'boulevard', ((a, b),), depart=((0.0, 1.09, 2.18)[v // 2 % 3] - a) if vert else (0.0, 1.35, 2.4, 3.3)[v // 2 % 4], ton=('c-creme', 'c-gardenia', 'c-menthe')[v // 2 % 3] if vert else None), rampes(L, (-0.8, 2.6, 1.05, 2.0), (-1.7, 2.6, 1.0, 2.1), (-2.5, 2.6, 0.95, 2.2)), 'chene' if vert else 'c-blanc'
