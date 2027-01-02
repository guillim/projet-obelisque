"""La batterie de cuisine, le cristal, la porcelaine, les couteaux et l'argenterie posés tout seuls (T1062, lot C). Contrat : `garnitures.py`."""
from garnitures import HAUT, SOL, file, rampes, salle

COMMERCES = {'cuisine': 'cuisine', 'cristal': 'cristal', 'porcelaine': 'porcelaine', 'couteaux': 'couteaux', 'argenterie': 'argenterie'}
BOUTIQUES = {}
SAUF = {'bultenhof': 'cuisines posées', 'm-consenza': 'plans de travail', 'wa-darti': 'cuisines posées'}                 # des cuisines sur mesure : ni casseroles ni vaisselle


def garnir(P):
    import metier_table as M
    import salle_commune as SC
    g, L, v, F, sol = P.genre, P.L, P.v, M.FOND, SOL; E, N = M.ETAL - SOL + 0.012, M.NAPPE - SOL + 0.012
    haut = P.Z > sol + 0.5; z = P.Z if haut else sol; j = lambda *q: q[v % len(q)]                 # un soubassement haut : une estrade, la marchandise posée dessus
    def sur(support, h, l, *objets):
        """Un support et ce qu'il porte ; sur l'estrade, la marchandise seule."""
        return (l, [(n, s, d, 0, a) for n, s, d, _, a in objets] if haut else [(support, 0, -0.55, 0, 0), *((n, s, d, h + e, a) for n, s, d, e, a in objets)])
    etal, nappe = (lambda l, *o: sur('etal', E, l, *o)), (lambda l, *o: sur('nappee', N, l, *o)); lustre = armoires = False
    if g == 'cuisine':
        vitrine = [etal(1.3, ('cocottes', -0.3, -0.55, 0, 0), ('robot-rouge', 0.3, -0.52, 0, -20)), etal(1.3, ('batterie', 0.03, -0.55, 0, 0)), etal(1.3, ('bols', -0.28, -0.55, 0, 0), ('moulins', 0.35, -0.5, 0, 0)), etal(1.3, ('billot', -0.33, -0.52, 0, 0), ('cocotte-rouge', 0.3, -0.52, 0, 0))]
        fond = [(1.15, [('piano', 0, -2.65, 0, 0)]), (1.1, [('armoire', 0, -2.8, 0, 0)])]; style, bord = 'cuivre', 0.68
    elif g == 'cristal':
        vitrine = [nappe(1.25, ('verres', -0.18, -0.52, 0, 0), ('coupe', 0.42, -0.55, 0, 0)), nappe(1.25, ('vase', -0.32, -0.55, 0, 0), ('gobelets', 0.25, -0.5, 0, 0)), nappe(1.25, ('coupe', -0.42, -0.55, 0, 0), ('verres', 0.18, -0.5, 0, 0)), nappe(1.25, ('gobelets', -0.3, -0.52, 0, 0), ('vase', 0.31, -0.55, 0, 0))]
        fond = [(1.35, [('mise', 0, -2.05, 0, 0)]), (1.1, [('armoire', 0, -2.8, 0, 0)])]; style, bord, lustre = 'cristal', 0.64, True
    elif g == 'porcelaine':
        vitrine = [nappe(1.25, ('grands-plats', -0.19, -0.6, 0, 0), ('soupiere', 0.41, -0.52, 0, 0)), nappe(1.25, (j('assiettes-bleu', 'assiettes-or', 'assiettes-citron'), -0.29, -0.55, 0, 0), ('the', 0.29, -0.52, 0, 0)), nappe(1.25, (j('assiettes-citron', 'assiettes-bleu', 'assiettes-or'), 0.27, -0.55, 0, 0), ('soupiere', -0.28, -0.52, 0, 0)), nappe(1.25, ('the', -0.29, -0.52, 0, 0), (j('assiettes-or', 'assiettes-citron', 'assiettes-bleu'), 0.285, -0.55, 0, 0))]
        fond = [(1.35, [('mise', 0, -2.05, 0, 0)]), (1.1, [('armoire', 0, -2.8, 0, 0)])]; style, bord, lustre = 'faience', 0.64, v % 2
    elif g == 'couteaux':
        vitrine = [etal(1.3, ('eventail', -0.26, -0.55, 0, 0), ('moulins', 0.35, -0.5, 0, 0)), etal(1.3, ('lames', -0.28, -0.55, 0, 0), ('billot', 0.31, -0.52, 0, 0)), etal(1.3, ('menagere', 0.34, -0.5, 0, 0), ('eventail', -0.27, -0.55, 0, 0))]
        fond = [(1.6, [('geant', -0.05, F, 1.35, 0), ('etal', 0, -2.65, 0, 0), ('lames', -0.2, -2.7, E, 0)]), (1.05, [('tableau', 0, F, 1.0, 0)])]; style, bord = 'lames', 0.68
    else:
        vitrine = [nappe(1.25, ('argenterie', -0.24, -0.52, 0, 0), ('candelabre', 0.3, -0.58, 0, 0)), nappe(1.25, ('menagere', -0.24, -0.5, 0, 0), ('coupe', 0.3, -0.52, 0, 0)), nappe(1.25, ('candelabre', -0.33, -0.58, 0, 0), ('argenterie', 0.24, -0.52, 0, 0))]
        mur = lambda *o: [('mur-argent', 0, F, 1.25, 0), *((n, x, F + d, 1.262, 0) for n, x, d in o)]          # l'argent au mur
        fond = [(1.42, [*mur(('candelabre', -0.4, 0.22), ('candelabre', 0.4, 0.22)), ('nappee', 0, -2.6, 0, 0), ('menagere', -0.29, -2.57, N, 0), ('argenterie', 0.29, -2.6, N, 0)]), (1.42, [*mur(('argenterie', -0.3, 0.34), ('candelabre', 0.33, 0.22)), ('mise', 0, -2.0, 0, 0)])]; style, bord, lustre = 'argent', 0.64, True
    k = v % len(vitrine); vitrine = vitrine[k:] + vitrine[:k]
    vitrine.append((0.6, [({'cuisine': 'cocotte-rouge', 'cristal': 'vase', 'porcelaine': 'soupiere', 'couteaux': 'menagere', 'argenterie': 'candelabre'}[g], 0, -0.5, 0, 0)]) if haut else (0.95, [('gradin', 0, -0.55, 0, 0), *{'cuisine': [('cocotte-rouge', 0, -0.72, 0.612, 0), ('moulins', 0, -0.37, 0.212, 0)], 'cristal': [('verres', 0, -0.73, 0.612, 0), ('gobelets', 0, -0.345, 0.212, 0)], 'porcelaine': [('grands-plats', 0, -0.75, 0.612, 0), ('gobelets', 0, -0.345, 0.212, 0)], 'couteaux': [('eventail', 0, -0.7, 0.612, 0)], 'argenterie': [('candelabre', 0, -0.73, 0.612, 0)]}[g]]))
    bar = P.comptoir(min(1.9, max(1.1, L * 0.17))) if L > 3.4 else None
    P.vitrines(vitrine, z, bord if L > 5 else 0.7, 0.14, 0.08)
    if bar: P.met('caisse', sum(bar) / 2, -2.2, M.COMPTOIR)
    SC.remplir(P, P.libres([(bar[0] - 0.12, bar[1] + 0.12)] if bar else [], 0.16), fond, v)
    for s in file(0.2, L - 0.2, 1.2, 1.4): P.met('spots', s, -1.0, HAUT - 0.01)
    s = L * 0.5 + (0.8 if P.axe <= L / 2 else -0.8)
    if lustre and L > 3.4: P.met('lustre', s, -1.45, 2.2)
    if g == 'cuisine': P.met('suspendues', s if L > 3.4 else L / 2, -1.45, 2.06)
    return M, lambda A: salle(A, M.salle, style, [bar] if bar else [], depart=0.7 * v), rampes(L, (-0.25, 2.6, 0.9, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), ('laque', 'olivier', 'noyer')[v % 3] if haut else None
