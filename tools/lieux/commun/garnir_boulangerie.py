"""Boulangeries posées toutes seules (T1050). Contrat : `garnitures.py`."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'pain': 'pain'}

# Une vitrine : (largeur, [(pièce, ds, d, dz, angle)]), sur deux ou trois rangs : le haut derrière, le bas au ras de la glace. Chaque variante ouvre sur autre chose : le pain, la pâtisserie, la viennoiserie, le goûter.
PANIER = lambda k, a=0: (0.58, [('baguettes-%d' % k, 0, -0.66, 0, a), ('miche', -0.15, -0.25, 0, 20), ('miche', 0.15, -0.3, 0, -35)])
MICHES = (0.86, [('gradin-miches', 0, -0.665, 0, 0), ('corbeille-croissants', -0.28, -0.235, 0, 0), ('miche', 0.015, -0.235, 0, 0), ('miche', 0.305, -0.235, 0, 180)])
VIENNOIS = (1.5, [('gradin-viennoiseries', 0, -0.47, 0, 0)])                         # déjà en gradins jusqu'à la glace
PIECE = lambda k: (0.6, [('gateaux-%d' % k, 0, -0.66, 0, 20 * k), ('tarte-citron' if k == 1 else 'tarte-chocolat', -0.14, -0.25, 0, 0), ('corbeille-croissants', 0.16, -0.27, 0, 20)])
TARTES = (1.06, [('tarte-framboise', -0.36, -0.26, 0, 0), ('tarte-citron', 0, -0.29, 0, 0), ('tarte-chocolat', 0.36, -0.26, 0, 0), *[('miche', x, d, 0, a) for x, d, a in ((-0.38, -0.7, 15), (-0.07, -0.66, -20), (0.24, -0.7, 40))]])
CROISSANTS = (0.66, [('corbeille-croissants', -0.17, -0.25, 0, 0), ('corbeille-croissants', 0.17, -0.62, 0, 40), ('miche', 0.18, -0.24, 0, 10), ('miche', -0.17, -0.62, 0, -25)])
FOURNEE = (0.62, [('miche', x, d, 0, a) for x, d, a in ((-0.16, -0.22, 20), (0.15, -0.26, -12), (-0.14, -0.53, 70), (0.17, -0.57, 5), (0.0, -0.81, 40))])
DUO = (0.7, [('tarte-citron', -0.17, -0.26, 0, 0), ('tarte-framboise', 0.18, -0.3, 0, 0), ('corbeille-croissants', -0.12, -0.66, 0, 0), ('miche', 0.2, -0.64, 0, 30)])
TAS = (0.3, [('miche', 0, -0.23, 0, 10), ('corbeille-croissants', 0.0, -0.54, 0, 50), ('miche', 0.01, -0.82, 0, -30)])       # ce qui comble un bout de glace
VITRINES = (
    [PANIER(1), MICHES, PIECE(1), CROISSANTS, PANIER(2, 30), FOURNEE, TARTES, TAS],
    [TARTES, PIECE(2), CROISSANTS, PIECE(1), VIENNOIS, PANIER(1, 40), TAS],
    [VIENNOIS, PANIER(2), FOURNEE, DUO, PIECE(2), MICHES, TAS],
    [PIECE(1), CROISSANTS, MICHES, DUO, PANIER(1, 60), VIENNOIS, TAS])
TABLEAUX, TOUR = (3.55, 7.67, 8.89, 13.01), 16.56                                     # les tableaux noirs peints vides sur le mur (m), endroit puis envers : un seul doit se voir, sous l'ardoise écrite


def mur(L, m):
    """(départ du mur peint, milieux des ardoises), la première au plus près de `m` : la boutique ne montre qu'un tableau, celui qu'on écrit. Au-delà de 9,9 m il en vient un second, écrit aussi, comme dans la boutique modèle."""
    vus = lambda d: [s for k in (-1, 0, 1) for t in TABLEAUX if -0.5 < (s := t + k * TOUR - d + 0.06) < L + 0.5]; l = []
    for t, gauche, droite in ((3.55, 6.45, 3.5), (13.01, 3.5, 6.45)):                  # ce qu'un tableau a de mur libre de chaque côté avant le suivant, à l'endroit et à l'envers
        s = min(max(m, 0.75, L - droite), L - 0.75, gauche); d = (t - s + 0.06) % TOUR; l.append((sum(not 0.6 < x < L - 0.6 for x in vus(d)), len(vus(d)), abs(s - m), d))
    d = min(l)[3]; return d, vus(d)


def garnir(P):
    import metier_boulangerie as M
    L, v, C = P.L, P.v, M.COMPTOIR; liste = VITRINES[v % 4]
    a, b = bar = P.comptoir(min(4.4, max(1.4, L * (0.5, 0.42, 0.56, 0.46)[v % 4])), 0.3 if L < 5 else 0.55)
    # le comptoir : la caisse du côté de la porte, le reste en corbeilles et en miches ; une ardoise et une seule (son texte ne se lit pas deux fois), au-dessus de lui
    g = 1 if P.axe > (a + b) / 2 else -1; bout = b if g > 0 else a; P.met('caisse', bout - g * 0.36, -1.9, C)
    pose = ('miche', 'corbeille-comptoir') if v % 2 else ('corbeille-comptoir', 'miche', 'miche')
    for k, s in enumerate(file(*sorted((bout - g * 0.75, (a + b) - bout + g * 0.1)), 0.32, 0.16)): P.met(pose[k % len(pose)], s, -1.88, C, 25 * k % 70)
    m = min(L - 0.75, max(0.75, (a + b) / 2 + (-0.35, 0.0, 0.3, 0.0)[v % 4] * P.sens)); depart, vus = mur(L, m); ardoises = [(s - 0.54, s + 0.54, 1.36, 2.48) for s in vus]
    # les globes : au-dessus du passage, jamais devant l'ardoise
    for x, y in P.libres([(s - 0.18, e + 0.18) for s, e, *_ in ardoises], 0.45):
        for s in file(x, y, 0.3, (1.3, 0.8, 1.6, 1.1)[v % 4])[:5]: P.met('suspension', s, -1.15, 2.2)
    P.vitrines(liste, P.Z, 0.92, (0.12, 0.09, 0.1, 0.14)[v % 4] if L > 6.5 else 0.06, 0.1)
    return M, lambda A: salle(A, M.salle, (), bar, tuple(ardoises), depart), rampes(L, (-1.15, 2.35, 1.5, 1.7), (-2.2, 2.7, 1.3, 2.4), (-0.3, 2.5, 0.55, 1.7)), 'bois'
