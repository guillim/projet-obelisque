"""L'agence posée toute seule (T1051) : banque, assurance, intérim, bureau de poste. Contrat : `garnitures.py`. Un poste de conseil au moins, un accueil dès que la largeur suit, des affiches en vitrine, aucun nom."""
from garnitures import SOL, file, rampes, salle

COMMERCES = {'banque': 'agence'}
BOUTIQUES = {'poste': 'guichets', 'am-courrier': 'guichets'}


def garnir(P):
    import metier_agence as M
    L, v = P.L, P.v; boise = v % 2 == 1 and P.genre != 'guichets'; q = v // 2; F = M.FOND; p0, p1 = P.porte or (-1.0, -1.0); C, B = M.C, M.B + 0.012      # une table basse suit le sol, 12 mm plus haut ; ce qu'elle porte aussi
    pres = lambda s, d, r=0.72: any(z < 0.3 and abs(x - s) < r and abs(y - d) < r for n, x, y, z, _ in P.mis)
    table, siege = ('table-noyer', 'siege-cuir') if boise else ('table-chene', 'siege-gris'); paire = ('chaise-cuir', 'chaise-laine') if boise else ('chaise-tissu', 'chaise-laine'); fauteuil = 'fauteuil-cuir' if boise else 'fauteuil-tissu'; lampe = 'dome' if boise else 'barre'
    dessus = (('dossiers', 'banquier') if q % 2 == 0 else ('banquier',)) if boise else (('dossiers',), ())[q % 2]; noms = list(M.AFFICHES); aff = [noms[(v + k) % 4] for k in range(4)]; angles = (-8, 10, 0, 12)
    libre = P.libres([(p0 - 0.08, p1 + 0.08)] if P.porte else [], 0.12); fait, bars = [], []; droite = P.axe < L / 2
    # l'accueil en face de la porte, un peu de côté, dès qu'il reste la place d'un poste
    if L > 5.6:
        w = min(2.6 if P.genre == 'guichets' else 1.9, L * 0.24); c = min(max(P.axe + (0.35 if droite else -0.35), 0.35 + w / 2), L - 0.35 - w / 2); n = 2 if P.genre == 'guichets' and L > 7 else 1; w2 = w * (1 if n == 1 else 1.5); c = min(max(c, 0.35 + w2 / 2), L - 0.35 - w2 / 2); bars = [(c - w2 / 2, c + w2 / 2)]
        P.met('fleurs', c - w2 / 2 + 0.28, -2.25, C); P.met('depliants', c + w2 / 2 - 0.3, -2.2, C); P.met(lampe, c, -2.1, 2.15); fait.append((c - w2 / 2 - 0.2, c + w2 / 2 + 0.2))
    zones = P.libres(fait + ([(p0 - 0.1, p1 + 0.1)] if P.porte else []), 0.12); zones.sort(key=lambda z: z[0] - z[1]); postes, attente = [], []
    for a, b in zones:
        l = b - a
        if l < 1.55: attente.append((a, b)); continue
        n = min(2, int(l // 2.15)) if l > 4.2 else 1; reste = l - 1.75 * n
        if n == 1 and reste > 1.25: s = a + 0.9 if (q % 2 == 0) else b - 0.9; postes.append(s); attente.append((a + 1.8, b) if q % 2 == 0 else (a, b - 1.8))
        else: postes += file(a, b, 1.75, 0.15)[:n]; [attente.append(z) for z in ([(a, b)] if not n else [])]
    if P.genre == 'guichets' and len(postes) > 1: attente.append((postes[-1] - 0.85, postes[-1] + 0.85)); postes.pop()
    seul = not postes                                                                  # étroite, porte au milieu : un seul bureau, au fond, face à la porte
    if seul: postes, attente = [min(max(P.axe, 1.0), L - 1.0)], []
    for k, s in enumerate(postes[:3]):
        for o in M.poste(s, -1.95 if seul else -1.62, table, siege, (paire[(q + k) % 2],) * (2 if L > 4.4 else 1), dessus if k == 0 else (), angles[(k + v) % 4] * (0.6 if L < 5 else 1), 0.7): P.met(*o)
        P.met(lampe, s, -1.55, 2.15)
    # le coin d'attente : un fauteuil et sa table, un banc quand c'est large
    pris = [(s - 0.95, s + 0.95) for s in postes[:3]]; k = 0; banc = 0
    for a, b in sorted(attente, key=lambda z: z[0] - z[1]):
        l, m = b - a, (a + b) / 2; g = 1 if m < P.axe else -1
        if l < 0.6: continue
        if l > 1.95 and (P.genre == 'guichets' or q % 2) and not banc: P.met('banc-attente', m, -2.5 if not any(x < b and y > a for x, y in bars) else -1.4, SOL); P.met('presentoir', a + 0.3 if g > 0 else b - 0.3, -1.3, SOL, 90 * g) if l > 2.4 else None; banc = 1
        elif l > 1.35: P.met(fauteuil, m + 0.3 * g, -1.85, SOL, -22 * g); P.met('table-basse', m - 0.3 * g, -1.05, SOL); P.met('revues', m - 0.3 * g, -1.05, B)
        elif l > 0.85: P.met(fauteuil if k % 2 == 0 else 'plante-haute', m, -2.2 if k % 2 == 0 else -2.5, SOL, -12 * g if k % 2 == 0 else 0)
        elif k == 0: P.met('plante-lames', m, -2.3, SOL)
        k += 1
    if L > 7.5 and P.genre == 'guichets': P.met('borne', (p1 + 0.4) if p1 + 0.9 < L and P.porte else (p0 - 0.4 if P.porte else 0.5), -0.95, SOL, 12)
    # la vitrine : affiches pendues par paires ou sur pied, jamais deux fois la même
    i = 0
    for j, (a, b) in enumerate(P.baies):
        if P.porte and a < P.axe < b: continue
        l, m = b - a, (a + b) / 2
        if l > 1.9 and (j + v) % 2 == 0: l_ = [('pendue-', m + e, -0.22, 1.35) for e in ((-0.38, 0.38) if l < 2.8 else (-0.9, -0.15))]
        elif l > 0.8: l_ = [('pied-', a + 0.42 if (j + q) % 2 else b - 0.42, -0.42, SOL, (7, -7)[j % 2])] + ([('pendue-', m, -0.22, 1.35)] if l > 2.4 else [])
        elif l > 0.6: l_ = [('pendue-', m, -0.22, 1.35)]
        else: l_ = []
        for n, *o in l_:
            if i < 4: n, o = ('pendue-', [m if len(l_) == 1 else m + (0.68 if o[0] > m else -0.68), -0.22, 1.35]) if n == 'pied-' and pres(o[0], o[1]) else (n, o); P.met(n + aff[i], *o); i += 1
    bout = ((0.09, 90), (L - 0.09, -90)); [P.met('cadre-' + aff[(2 + k) % 4], s, -1.35, 1.75, r) for k, (s, r) in enumerate(bout)]
    for s in ((0.4, L - 0.4) if L > 6 else (0.4,) if P.axe > L / 2 else (L - 0.4,)):
        if not (p0 - 0.35 < s < p1 + 0.35) and not pres(s, -0.6): P.met('plante-lames' if (q + (s > 1)) % 2 else 'plante-haute', s, -0.6, SOL, 40 * v)
    if not bars: P.met('horloge', *((bout[1][0], -2.2, 2.1, -90) if P.axe > L / 2 else (bout[0][0], -2.2, 2.1, 90)))
    ton, bas = ((('c-sable', 'noyer'), ('c-ivoire', 'noyer')) if boise else (('c-ivoire', 'c-canard'), ('c-sable', 'c-canard')))[q % 2]
    return M, lambda A: salle(A, M.salle, 'boise' if boise else 'clair', tuple(bars), depart=(0.3, 0.72, 1.6, 2.3)[v % 4], ton=ton, bas=bas), rampes(L, (-0.8, 2.6, 1.0, 2.0), (-1.7, 2.6, 1.0, 2.1), (-2.5, 2.6, 0.85, 2.2)), None
