"""La maroquinerie posée toute seule (T1062) : maison de sacs, bagagiste, sellier. Contrat : `garnitures.py`. Les marchandises de tête en vitrine, une table ou un établi au milieu, la caisse au fond dès que la largeur suit. Aucun nom."""
from garnir_coiffeur import vitrine
from garnitures import SOL, rampes, salle

COMMERCES = {'sacs': 'sacs'}
BOUTIQUES = {'sacocherie': 'bagages', 'm-pinson': 'malles', 'cuir': 'malles', 'louisvoyageur': 'malles', 'louisvoyageur-b': 'malles', 'wa-valise': 'bagages'}       # lus sur l'enseigne : bagagerie, malletier, atelier du cuir
# par variante : le mur de côté et son soubassement, le fauteuil, la lampe
TONS = {'sacs': (('c-sable', 'c-sable', 'fauteuil-vert', 'cierges'), ('c-rose', 'c-rose', 'fauteuil-cognac', 'cierges'), ('c-foret', 'c-foret', 'fauteuil-cognac', 'cloche-argile'), ('c-ivoire', 'c-argile', 'fauteuil-vert', 'cloche-argile')),
        'bagages': (('c-brume', 'c-petrole', 'fauteuil-cognac', 'cloche-verte'), ('c-ivoire', 'noyer', 'fauteuil-vert', 'cloche-argile'), ('c-petrole', 'c-petrole', 'fauteuil-cognac', 'cloche-argile'), ('c-moutarde', 'c-ombre', 'fauteuil-vert', 'cloche-verte')),
        'malles': (('c-ivoire', 'noyer', 'fauteuil-cognac', 'cloche-verte'), ('c-foret', 'noyer', 'fauteuil-cognac', 'cloche-argile'), ('c-creme', 'c-foret', 'fauteuil-vert', 'cloche-verte'), ('c-taupe', 'c-ombre', 'fauteuil-vert', 'cierges'))}
HAUT = {'bloc-bas': 0.24, 'bloc-moyen': 0.48, 'bloc-noyer': 0.48, 'bloc-haut': 0.78, 'malle': 0.512, 'malle-haute': 0.572}
SACS = ('rabat-fauve', 'cabas-noir', 'seau-moutarde', 'lune-bleue', 'cabas-creme', 'rabat-vin', 'seau-fauve', 'cabas-tresse', 'lune-brique', 'rabat-vert', 'cartable-fauve', 'rabat-rose')
VALISES = ('valise-grise', 'valise-bleue', 'valise-corail', 'valise-verte', 'valise-moutarde')


def _sur(socle, n, x=0, d=0, a=0): return [(socle, x, d, 0, 0), (n, x, d, HAUT[socle] + 0.012, a)]
def _etagere(M, noms): return (1.02, [('etagere', 0, 0, 0, 0)] + [(n, x, 0, M.RAYONS[r] + 0.012, a) for n, (x, r, a) in zip(noms, ((-0.24, 2, 8), (0.23, 1, -8), (-0.2, 0, 6)))])
def _vitrine(M, genre, v):
    """La suite des groupes de vitrine : le plus parlant d'abord, une boutique étroite n'en a qu'un ou deux."""
    s = lambda k: SACS[(k + 3 * v) % 12]; w = lambda k: VALISES[(k + v) % 5]
    if genre == 'sacs':
        duo = lambda a, b: (0.98, _sur('bloc-haut', a, -0.27, -0.06, 10) + _sur('bloc-moyen', b, 0.24, 0.05, -10)); un = lambda n, b: (0.52, _sur(b, n, 0, 0.02, 6)); etag = _etagere(M, (s(5), s(6), s(7)))
        return [duo(s(0), s(1)), un(s(2), 'bloc-bas'), etag, un(s(3), 'bloc-moyen'), duo(s(4), s(8)), (0.9, [('paravent-argile', 0, -0.16, 0, 0)]), un(s(9), 'bloc-haut'), duo(s(10), s(11))] if v % 2 == 0 else [etag, un(s(2), 'bloc-moyen'), duo(s(0), s(1)), (0.9, [('paravent-argile', 0, -0.16, 0, 0)]), un(s(3), 'bloc-bas'), duo(s(4), s(8)), un(s(9), 'bloc-haut')]
    if genre == 'bagages':
        trio = (1.0, [(w(0), -0.25, -0.06, 0, 12), (w(1 if v % 2 else 2), 0.27, 0.04, 0, -10)]); seule = lambda n: (0.52, [(n, 0, 0, 0, 14)]); etag = _etagere(M, ('dos-marine', 'cartable-fauve', 'dos-fauve'))
        return [trio, (0.6, _sur('bloc-noyer', ('polochon-chocolat', 'polochon-olive')[v % 2], 0, 0, 8)), etag, seule(w(3)), (0.9, [('paravent-petrole', 0, -0.16, 0, 0)]), (0.5, _sur('bloc-noyer', ('dos-fauve', 'dos-marine')[v % 2], 0, 0, -10)), seule(w(4)), (0.62, _sur('bloc-moyen', 'valise-cuir', 0, 0, 6))]
    pile = (0.92, _sur('malle', ('valise-cuir', 'polochon-chocolat')[v % 2], 0, 0, 5)); haute = (0.7, _sur('malle-haute', ('valise-cuir-vin', 'boite-creme')[v % 2], 0, 0, -6)); arm = (0.98, [('malle-armoire', 0, -0.1, 0, 0)])
    return [(pile, arm, haute, pile)[v], (0.52, _sur('bloc-noyer', ('cartable-fauve', 'dos-fauve')[v % 2], 0, 0, -8)), haute if v != 2 else pile, (0.9, [('paravent-foret', 0, -0.16, 0, 0)]), arm if v != 1 else pile, (0.62, [('rouleaux', 0, 0, 0, 0)]), (0.5, _sur('bloc-noyer', 'boite-vin', 0, 0, 0))]


def garnir(P):
    import metier_maroquinerie as M
    L, v, g = P.L, P.v % 4, P.genre; ton, bas, siege, lampe = TONS[g][v]; T, C = M.TABLE + 0.012, M.C; bars = []; loin = -1 if P.axe > L / 2 or (not P.porte and v % 2) else 1; a, b = 0.4, L - 0.4      # `loin` : le côté opposé à la porte
    if L > 6.4:                                                                     # la caisse, face à l'entrée
        w = 1.4 if L < 9 else 1.8; m = min(max(P.axe, 0.5 + w / 2), L - 0.5 - w / 2); bars = [(m - w / 2, m + w / 2)]; P.met('paquets', m - w / 2 + 0.42, -1.78, C + 0.012)
        P.met({'sacs': 'portefeuilles-vifs', 'bagages': 'portefeuilles-cuir', 'malles': 'polochon-olive'}[g], m + w / 2 - 0.34, -1.78, C + 0.012); P.met(lampe, m, -1.75, 2.15); a, b = (a, m - w / 2 - 0.35) if loin < 0 else (m + w / 2 + 0.35, b)
        if m - w / 2 > 2.6 and L - m - w / 2 > 2.6: a, b = 0.4, m - w / 2 - 0.35     # la porte au milieu d'une grande façade : les deux bouts sont libres
    # le milieu : l'établi du sellier, ou la table et sa petite maroquinerie ; loin de la porte
    if b - a > 1.35:
        x = a + 0.68 if loin < 0 else b - 0.68
        if g == 'malles': P.met('etabli', x, -1.7, SOL)
        else:
            P.met('table', x, -1.7, SOL); garde = {'sacs': (('portefeuilles-vifs', -0.3), ('gants-verts', 0.34)), 'bagages': (('portefeuilles-cuir', -0.3), ('cartable-noir', 0.36))}[g]
            if v % 2: garde = {'sacs': (('ceintures', -0.28), ('gants-fauves', 0.38)), 'bagages': (('ceintures', -0.28), ('boite-creme', 0.4))}[g]
            if P.reste < 2300 and garde[1][0].startswith('gants'): garde = garde[:1]
            [P.met(n, x + e, -1.68, T, 0) for n, e in garde]
        if not bars and L > 3.4: P.met(lampe, x, -1.7, 2.15)
        x -= loin * 1.3
        if a + 0.4 < x < b - 0.4 and abs(x - P.axe) > 0.95: P.met(siege, x, -2.25, SOL, 12 * loin)
    if bars and P.reste > 2200:                                                     # l'autre bout, passé la caisse
        c, d = (0.4, bars[0][0] - 0.4) if a > bars[0][0] else (bars[0][1] + 0.4, L - 0.4)
        if d - c > 1.2: P.met(*{'sacs': ('fauteuil-cognac' if siege == 'fauteuil-vert' else 'fauteuil-vert', (c + d) / 2, -2.1, SOL, 0), 'bagages': (VALISES[(v + 3) % 5], (c + d) / 2, -1.9, SOL, -12), 'malles': ('malle-haute', (c + d) / 2, -2.3, SOL, 0)}[g])
        elif d - c > 0.45: P.met('parapluies', (c + d) / 2, -2.1, SOL)
    vitrine(P, _vitrine(M, g, v))
    # les murs de côté : une image et la barre aux ceintures
    q = ('patron', 'voyage', 'couture'); i = {'sacs': 0, 'bagages': 1, 'malles': 2}[g]; s, r = ((0.09, 90), (L - 0.09, -90))[v % 2]; P.met('cadre-' + q[i], s, -1.3, 1.85, r); s, r = ((0.09, 90), (L - 0.09, -90))[1 - v % 2]
    if L > 4.2 and not (g != 'bagages' and P.met('ceintures-mur', s, -1.35, 2.0, r)): P.met('cadre-' + q[(i + 1) % 3], s, -1.3, 1.85, r)
    return M, lambda A: salle(A, M.salle, g, tuple(bars), depart=(0.0, 1.2, 2.0, 0.6)[v], ton=ton, bas=bas), rampes(L, (-0.8, 2.6, 1.0, 2.1), (-1.7, 2.6, 1.05, 2.1), (-2.5, 2.6, 0.9, 2.2)), None
