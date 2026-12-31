"""Magasins de photo et halls de cinéma posés tout seuls (T1062). Contrat : `garnitures.py`. Deux salles : le studio, le cinéma."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'image': 'photo'}
BOUTIQUES = {'cap2-cinema': 'cinema', 'ita32-cinema': 'cinema', 'raconte': 'cinema'}        # relevé : deux cinémas sans enseigne, une salle d'histoires filmées
SAUF = {'banque-m': 'banque (relevée sous « image »)', 'serenade': 'enseigne sans métier lisible (relevée sous « image »)'}

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]), sur une estrade profonde de 0,9 m.
SUR = lambda socle, h, q, w, a=0, d=-0.52: (w, [(socle, 0, -0.52, 0, 0), (q, 0, d, h, a)])
SEUL = lambda q, w, a=0, d=-0.52: (w, [(q, 0, d, 0, a)])
GEANT, BOITIERS, VERRES = SUR('cube-ambre', 0.28, 'appareil-geant', 0.9), SUR('cube-blanc', 0.4, 'appareils', 0.8), SUR('cube-ambre', 0.28, 'objectifs', 0.7)
MAIS, FILM = SUR('cube-rouge', 0.44, 'cornets', 0.66), SUR('cube-noir', 0.3, 'bobines', 0.7)
VITRINES = {
    'photo': (
        [GEANT, SEUL('tirages', 1.0, 0, -0.5), BOITIERS, SEUL('appareil-pied', 0.76, 0, -0.5), VERRES, SUR('cube-blanc', 0.4, 'instantanes', 0.68), SUR('cube-ambre', 0.28, 'cadres', 0.9), SEUL('boite-lumiere', 0.76, 0, -0.5)],
        [SEUL('boite-lumiere', 0.76, 0, -0.5), GEANT, SUR('cube-blanc', 0.4, 'cadres', 0.9), VERRES, SEUL('appareil-pied', 0.76, 0, -0.5), SUR('cube-ambre', 0.28, 'albums', 0.72), SEUL('tirages', 1.0, 0, -0.5), BOITIERS]),
    'cinema': (
        [SEUL('projecteur', 1.02, 0, -0.5), SEUL('affiche-lune', 0.74), FILM, SEUL('etoile', 0.86), MAIS, SEUL('affiche-phare', 0.74), SUR('cube-noir', 0.3, 'clap', 0.52), SEUL('affiche-nuit', 0.74)],
        [SEUL('etoile', 0.86), SEUL('affiche-phare', 0.74), MAIS, SEUL('projecteur', 1.02, 0, -0.5), SEUL('affiche-nuit', 0.74), SUR('cube-rouge', 0.44, 'clap', 0.52), FILM, SEUL('affiche-lune', 0.74), SEUL('rideau', 0.7, 0, -0.62)])}
#        style, murales, posé au comptoir, milieu de salle (large d'environ 1,3 m, étroit, au fond d'une grande salle), caisson, lampe
SALLES = {
    'photo': ('studio', ('cadre-mer', 'cadre-mont'), ('pellicules', 'agrandisseur'), ('fond-studio', 'borne', 'parapluie'), ('caisson-tirages', 'caisson-identite'), 'spots'),
    'cinema': ('cinema', ('mur-nuit', 'programme'), ('machine', 'machine'), ('fauteuils', 'plante', 'potelets'), ('caisson-tickets', 'caisson-tickets'), 'lustre')}


def garnir(P):
    import metier_image as M
    L, v, g, C, q = P.L, P.v, P.sens, M.C, P.genre; style, murs, pose, milieu, caisson, lampe = SALLES[q]; w = min(2.8, max(1.15, L * 0.3)); a, b = P.comptoir(w, 0.3); c, l = (a + b) / 2, b - a; p = P.porte or (-9, -9)
    P.met('caisse', c - (l / 2 - 0.3) * g, -2.25, C, 0)
    if l > 1.4: P.met(pose[v % 2], c + (l / 2 - 0.4) * g, -2.25, C)
    # le milieu de la salle ; le passage de la porte reste libre
    libre = P.libres([(a - 0.15, b + 0.15)] + ([(p[0] - 0.02, p[1] + 0.02)] if P.porte else []), 0.2)
    for x, y in sorted(libre, key=lambda z: z[0] - z[1]):
        if y - x > 1.45: P.met(milieu[0], x + 0.74, -1.75, SOL); y - x > 2.4 and P.met(milieu[1], x + 1.85, -2.1, SOL); y - x > 4.0 and P.met(milieu[2], x + 3.1, -1.8, SOL)
        elif y - x > 0.75: P.met(milieu[1], (x + y) / 2, -2.1, SOL)
    for s, r, k in ((0.09, 90, 0), (L - 0.09, -90, 1)): P.met(murs[(v + k) % 2], s, -1.45, 1.8, r)
    # l'enseigne pendue au-dessus du comptoir ; aucune lampe devant elle, et la seule lampe d'une petite boutique passe avant
    lampes = file(0.5, L - 0.5, 1.2, 1.3); loin = [s for s in lampes if abs(s - c) > 1.1]
    if loin: P.met(caisson[v % 2], c, -1.98, 2.25)
    P.vitrines(VITRINES[q][v % 2], P.Z, 0.92, (0.1, 0.16)[v // 6 % 2], 0.1)
    [P.met(lampe, s, -1.45, 2.15) for s in loin or lampes]
    return M, lambda A: salle(A, M.salle, style, ((a, b),), depart=(0.0, 1.35, 2.6, 0.7)[v % 4]), rampes(L, (-0.8, 2.6, 1.05, 2.0), (-1.7, 2.6, 1.0, 2.1), (-2.5, 2.6, 0.95, 2.2)), {'studio': 'c-blanc', 'cinema': 'c-noir'}[style]
