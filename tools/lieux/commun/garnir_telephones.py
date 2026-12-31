"""Téléphones, réparateurs, télévisions et ordinateurs posés tout seuls (T1062). Contrat : `garnitures.py`. Une salle claire pour les téléphones, une sombre pour les écrans."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'telephones': 'telephones', 'televiseurs': 'televiseurs'}
BOUTIQUES = {'cy-repar': 'reparation', 'eldelo': 'ordinateurs'}                       # relevé : dépannage de téléphones et d'ordinateurs ; ordinateurs seuls
SAUF = {}

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]), sur une estrade profonde de 0,9 m.
SUR = lambda socle, h, q, w, a=0, d=-0.52: (w, [(socle, 0, -0.52, 0, 0), (q, 0, d, h, a)])
SEUL = lambda q, w, a=0, d=-0.52: (w, [(q, 0, d, 0, a)])
BLEU, VAGUE = SEUL('geant-bleu', 0.68, 6), SEUL('geant-vague', 0.68, -6)
VITRINES = {
    'telephones': (
        [BLEU, SUR('cube-blanc', 0.26, 'casques', 0.72), SUR('cube-turquoise', 0.3, 'telephones', 0.62), SUR('cube-corail', 0.42, 'montres', 0.46), SUR('cube-blanc', 0.26, 'tablettes', 0.76)],
        [SUR('cube-corail', 0.42, 'telephones', 0.62), VAGUE, SUR('cube-blanc', 0.26, 'nomades', 0.72), SUR('cube-turquoise', 0.3, 'tablettes', 0.76), SUR('cube-blanc', 0.26, 'montres', 0.48)],
        [SUR('cube-blanc', 0.26, 'tablettes', 0.76), SUR('cube-turquoise', 0.3, 'montres', 0.48), BLEU, SUR('cube-corail', 0.42, 'casques', 0.72), VAGUE, SUR('cube-blanc', 0.26, 'telephones', 0.62)]),
    'reparation': (
        [SUR('cube-turquoise', 0.3, 'telephones', 0.62), SEUL('poste', 0.98, 0, -0.5), SUR('cube-blanc', 0.26, 'boites', 0.6), SUR('cube-blanc', 0.26, 'portables', 0.92)],
        [SUR('cube-blanc', 0.26, 'portables', 0.92), SUR('cube-corail', 0.42, 'telephones', 0.62), SUR('cube-turquoise', 0.3, 'tablettes', 0.76), SEUL('poste', 0.98, 0, -0.5)]),
    'televiseurs': (
        [(1.5, [('meuble-tele', 0, -0.55, 0, 0), ('tele-mer', 0, -0.55, 0.45, 0)]), SEUL('colonne', 0.34), SUR('cube-ardoise', 0.28, 'petit-menager', 0.74), SEUL('lave-linge', 0.64), SUR('cube-nuit', 0.46, 'tele-monts', 0.98)],
        [SEUL('lave-linge', 0.64), SUR('cube-nuit', 0.46, 'tele-monts', 0.98), SEUL('aspirateur', 0.34), SUR('cube-ardoise', 0.28, 'enceintes', 0.68), SUR('cube-nuit', 0.46, 'petit-menager', 0.74)]),
    'ordinateurs': (
        [SEUL('poste', 0.98, 0, -0.5), SUR('cube-ardoise', 0.28, 'portables', 0.92), SEUL('colonne', 0.34), SUR('cube-nuit', 0.46, 'tablettes', 0.76)],
        [SUR('cube-nuit', 0.46, 'portables', 0.92), SUR('cube-ardoise', 0.28, 'enceintes', 0.68), SEUL('poste', 0.98, 0, -0.5), SUR('cube-ardoise', 0.28, 'casques', 0.72)])}
CAISSONS = {'telephones': 'caisson-reprise', 'reparation': 'caisson-reparation'}


def garnir(P):
    import metier_telephones as M
    L, v, g, C, q = P.L, P.v, P.sens, M.C, P.genre; noir = q in ('televiseurs', 'ordinateurs'); w = min(3.0, max(1.15, L * (0.36 if q == 'reparation' else 0.3))); a, b = P.comptoir(w, 0.3); c, l = (a + b) / 2, b - a; p = P.porte or (-9, -9)
    P.met('caisse', c - (l / 2 - 0.3) * g, -2.25, C, 0)
    if l > 1.5: P.met('etabli' if q == 'reparation' else 'portables' if noir else 'boites', c + (l / 2 - 0.52) * g, -2.24, C)
    # le milieu de la salle : tables d'essai, tourniquet à coques, îlot d'ordinateurs ; le passage de la porte reste libre
    libre = P.libres([(a - 0.15, b + 0.15)] + ([(p[0] - 0.02, p[1] + 0.02)] if P.porte else []), 0.2)
    ILOTS = {'telephones': ('table-demo', 'tourniquet'), 'reparation': ('tourniquet', 'table-demo'), 'televiseurs': ('table-ecrans', 'colonne'), 'ordinateurs': ('table-ecrans', 'colonne')}[q]
    for i, (x, y) in enumerate(sorted(libre, key=lambda z: z[0] - z[1])):
        if y - x > 1.7: P.met(ILOTS[0] if ILOTS[0][:5] == 'table' else ILOTS[1], x + 0.86, -1.72, SOL); y - x > 2.6 and P.met(ILOTS[1] if ILOTS[1][:5] != 'table' else ILOTS[0], x + 2.1, -1.75, SOL); y - x > 4.6 and P.met(ILOTS[0] if ILOTS[0][:5] == 'table' else ILOTS[1], x + 3.45, -1.72, SOL)
        elif y - x > 0.6: P.met('colonne' if noir else 'tourniquet', (x + y) / 2, -1.8, SOL)
    for s, r, k in ((0.09, 90, 0), (L - 0.09, -90, 1)): P.met(('ecran-mural', 'ecran-mer')[(v + k) % 2] if noir else ('affiche-casque', 'affiche-ecran')[(v + k) % 2], s, -1.35, 1.85, r)
    P.vitrines(VITRINES[q][v % len(VITRINES[q])], P.Z, 0.92, (0.1, 0.16)[v // 6 % 2], 0.1)
    if noir: [P.met('rail', s, -1.4, 2.15) for s in file(0.4, L - 0.4, 1.3, 1.2)]
    else:
        [P.met('anneau', s, -1.6, 2.15) for s in file(0.4, L - 0.4, 0.9, 1.0)]; x, y = max(P.baies, key=lambda z: z[1] - z[0])
        if y - x > 1.1: P.met(CAISSONS[q], (x + y) / 2 if y - x < 2.4 else x + 0.7 if g > 0 else y - 0.7, -0.3, 2.25)
    return M, lambda A: salle(A, M.salle, 'ecrans' if noir else 'boutique', ((a, b),), depart=(0.0, 1.35, 2.6, 0.7)[v % 4], ton=None if noir else ('c-blanc', 'c-brume', 'c-creme')[v % 3]), rampes(L, (-0.8, 2.6, 1.05, 2.0), (-1.7, 2.6, 1.0, 2.1), (-2.5, 2.6, 0.95, 2.2)), 'c-ardoise' if noir else 'c-blanc'
