"""Les vêtements posés tout seuls (T995) : femme, homme, maille, enfant. Contrat : `garnitures.py`."""
from garnitures import HAUT, PROF, SOL, file, rampes, salle

COMMERCES = {'mode': 'femme', 'maille': 'maille', 'homme': 'homme', 'enfant': 'enfant', 'bebe': 'enfant', 'costume-enfant': 'enfant'}


def garnir(P):
    import metier_vetements as M
    T, C, g, L, v = M.TABLE, M.COMPTOIR, P.genre, P.L, P.v
    seul = lambda n, a=0, w=0.72: (w, [(n, 0, -0.5, 0, a)]); avec = lambda n, a, q, da=20: (1.06, [(n, -0.16, -0.54, 0, a), (q, 0.36, -0.3, 0, da)])
    haut = lambda c, h, q, a=10: (0.46, [(c, 0, -0.46, 0, 0), (q, 0, -0.46, h, a)])
    FEMME = [avec('mannequin-manteau', 10, 'sac-cuir'), haut('cube-corail', 0.3, 'escarpins', 25), seul('mannequin-robe', -12), avec('mannequin-jupe', -8, 'sac-noir', -15), haut('gradin-chene', 0.42, 'chapeau-paille'), haut('gradin-chene', 0.42, 'pile-mailles', 8), haut('cube-canard', 0.44, 'sac-vif', -12), avec('mannequin-jean', 12, 'escarpins', 30), haut('cube-blanc', 0.2, 'pile-vive')]
    MAILLE = [seul('mannequin-maille', 12), haut('gradin-chene', 0.42, 'pile-mailles'), seul('buste-maille', -10, 0.6), haut('cube-canard', 0.44, 'pile-vive', -8), avec('mannequin-jupe', -10, 'sac-cuir'), haut('cube-corail', 0.3, 'pile-sombre', 12), avec('mannequin-manteau', 8, 'sac-vif'), haut('cube-blanc', 0.2, 'chapeau-feutre')]
    HOMME = [avec('mannequin-costume', 8, 'souliers', 25), haut('gradin-chene', 0.42, 'chemises-blanches', 5), seul('mannequin-maille', -14), haut('cube-canard', 0.44, 'chapeau-feutre'), seul('mannequin-costume', -10), haut('gradin-chene', 0.42, 'chemises-bleues', -8), haut('cube-blanc', 0.2, 'souliers', 30), haut('gradin-chene', 0.42, 'pile-sombre', 6)]
    ENFANT = [(0.62, [('cube-blanc', 0, -0.5, 0, 0), ('buste-enfant-robe', 0, -0.5, 0.2, -10)]), haut('cube-corail', 0.3, 'bottines-enfant', 20), seul('buste-enfant-cire', 12, 0.56), haut('cube-canard', 0.44, 'pile-vive', 8), seul('buste-enfant-salopette', -12, 0.56), haut('gradin-chene', 0.42, 'sac-vif', 10), (0.62, [('cube-blanc', 0, -0.5, 0, 0), ('buste-enfant-cire', 0, -0.5, 0.2, 10)]), haut('cube-corail', 0.3, 'pile-jeans', -10), seul('buste-enfant-robe', 8, 0.56)]
    fonds = {'femme': ('robes', 'niches', None, 'couleurs', 'robes~', 'niches~'), 'maille': ('niches', 'couleurs', None, 'robes', 'niches~', 'couleurs~'), 'homme': ('chemises', 'costumes', None, 'niches', 'costumes~', 'chemises~'), 'enfant': ('couleurs', 'niches', None, 'couleurs~', 'niches~', 'couleurs')}[g]
    n = int((P.fond - 0.12) / M.PAN); mur = [f for f in fonds if f or n >= 3][:n]; mur = mur[v % max(1, n):] + mur[:v % max(1, n)]
    meuble = ('chene', 'c-laque', 'c-noyer')[v % 3] if g != 'homme' else ('c-noyer', 'chene')[v % 2]; mat = ('c-sauge', 'mur', 'c-ivoire', 'c-sable')[v % 4]; bar = P.comptoir(min(1.9, max(1.1, L * 0.19)))
    P.vitrines({'femme': FEMME, 'maille': MAILLE, 'homme': HOMME, 'enfant': ENFANT}[g], P.Z, 0.62)
    P.met('caisse', sum(bar) / 2, -1.95, C); e = (L - 0.12 - M.PAN * n) / (n + 1)
    for i, f in enumerate(mur):
        if f is None: P.met({'enfant': 'cabine-corail', 'homme': 'cabine-verte'}.get(g, ('cabine-sable', 'cabine-verte')[v % 2]), 0.06 + e + (M.PAN + e) * i + M.PAN / 2, -PROF + 0.02, SOL)
    pris = [(bar[0] - 0.45, bar[1] + 0.45)] + ([tuple(P.porte)] if P.porte else [])
    ilots = {'femme': ('portant-robes', 'T', 'portant-vestes'), 'maille': ('T', 'portant-couleurs', 'portant-robes'), 'homme': ('portant-vestes', 'T', 'portant-vestes'), 'enfant': ('portant-enfant', 'T', 'portant-couleurs')}[g]; j = v
    piles = {'homme': ('chemises-blanches', 'pile-jeans'), 'enfant': ('pile-vive', 'pile-jeans')}.get(g, ('pile-mailles', 'pile-sombre'))
    for a, b in P.libres(pris, 0.3):
        for s in file(a, b, 1.5, 0.55):
            q = ilots[j % 3]; j += 1; table = ('table-chene', 'table-blanche')[(v + 1) % 2]
            P.groupe([(table, 0, -1.68, SOL, 0), (piles[0], -0.33, -1.62, T, 4), (piles[1], 0.12, -1.66, T, -6)] if q == 'T' else [(q, 0, -1.68, SOL, -7)], s, 0)
    for s in file(0.2, L - 0.2, 1.3, 1.3): P.met('spots', s, -0.95, HAUT - 0.01)
    P.met(('suspension-laiton', 'suspension-noire', 'suspension-laiton')[v % 3] if g != 'enfant' else 'suspension-corail', sum(bar) / 2, -1.0, 2.15)
    return M, lambda A: salle(A, M.salle, mur, (), bar, mur=mat, meuble=meuble), rampes(L, (-0.25, 2.6, 0.9, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), meuble
