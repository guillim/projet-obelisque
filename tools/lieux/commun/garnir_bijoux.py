"""Bijoutier, or, joaillier, horloger, orfèvre, posés tout seuls (T1049). Contrat : `garnitures.py`.
Le mur du métier dit ce qu'on vend : boiseries vertes et bustes (`feutre`) au joaillier, rayons de montres (`clair`) à l'horloger ; le bijoutier et l'acheteur d'or prennent l'un ou l'autre."""
from garnitures import PROF, SOL, file, rampes, salle

COMMERCES = {'bijoux': 'bijoux', 'or': 'or', 'joaillerie': 'joyaux', 'orfevre': 'joyaux', 'horlogerie': 'montres', 'montres': 'montres'}


def garnir(P):
    import metier_bijoux as M
    E, C, g, L, v = M.ETAL, M.COMPTOIR, P.genre, P.L, P.v; heure = g == 'montres'; style = 'clair' if heure or (g != 'joyaux' and v % 2) else 'feutre'; vert = style == 'feutre'
    # Clair sur le velours sombre, sombre sur le daim : un présentoir de la couleur de son tapis disparaît.
    (S1, h1), (S2, h2), (S3, h3) = (('socle-clair-1', 0.09), ('socle-clair-2', 0.19), ('socle-clair-3', 0.3)) if vert else (('socle-1', 0.1), ('socle-2', 0.2), ('socle-3', 0.32)); G = 'gradin-suede' if vert else 'gradin-velours'
    sur = lambda s, h, q, x=0, d=-0.5, a=0: [(s, x, d, 0, 0), (q, x, d, h, a)]
    buste = lambda q, s, h, *plus: (0.6, [*sur(s, h, q, -0.16, -0.53, 8), *plus])
    marches = lambda *l: (0.88, [(G, 0, -0.42, 0, 0), *[(n, x, d, z, a) for n, (x, d, z, a) in zip(l, ((-0.3, -0.3, 0.08, 6), (-0.09, -0.3, 0.08, -4), (0.13, -0.3, 0.08, 5), (-0.17, -0.42, 0.16, -6), (0.27, -0.42, 0.16, 4), (0.02, -0.55, 0.24, 0), (0.33, -0.3, 0.08, -8)))]])
    JOYAUX = [buste('buste-emeraude', S3, h3, *sur(S1, h1, 'plateau-bagues', 0.15, -0.44, -6), ('ecrin-rouge', -0.02, -0.2, 0, 14)), (0.34, [*sur(S2, h2, 'ecrin-bleu', -0.02, -0.54, -10), ('plateau-joncs', 0.02, -0.26, 0, 7)]),
              buste('buste-perles', S2, h2, ('plateau-pendentifs', 0.15, -0.36, 0, -9), ('ecrin-bleu', -0.12, -0.24, 0, 10)), (0.34, [*sur(S1, h1, 'plateau-bagues', 0, -0.52, 4), ('cones-1', 0.03, -0.24, 0, -8)]),
              buste('buste-rubis', S1, h1, ('cones-2', 0.13, -0.3, 0, 12), *sur(S3, h3, 'ecrin-rouge', 0.17, -0.55, -8)), (0.34, [('potence-1', 0, -0.5, 0, -7), ('plateau-bagues', 0.01, -0.27, 0, 5)]),
              buste('buste-or', S3, h3, *sur(S1, h1, 'plateau-joncs', 0.15, -0.46, -8), ('boucles', 0.05, -0.2, 0, 12)), (0.32, [('plateau-pendentifs', 0, -0.5, 0, -4), ('plateau-joncs', 0.02, -0.24, 0, 8)])]
    OR = [buste('buste-or', S3, h3, ('plateau-joncs', 0.15, -0.36, 0, -8)), (0.34, [('potence-1', 0, -0.5, 0, -7), ('plateau-joncs', 0.01, -0.27, 0, 5)]), buste('buste-rubis', S1, h1, *sur(S2, h2, 'ecrin-rouge', 0.15, -0.55, -8), ('plateau-pendentifs', 0.12, -0.28, 0, 6)),
          (0.34, [*sur(S2, h2, 'montre-doree', -0.05, -0.54, 8), ('plateau-bagues', 0.0, -0.27, 0, -5)]), buste('buste-or', S2, h2, *sur(S1, h1, 'plateau-bagues', 0.15, -0.46, 7), ('ecrin-bleu', 0.02, -0.22, 0, 10)), (0.32, [('plateau-joncs', 0, -0.5, 0, 5), ('plateau-pendentifs', 0.01, -0.24, 0, -8)]), (0.34, [('potence-2', 0, -0.48, 0, 6), ('ecrin-rouge', -0.08, -0.24, 0, 10)])]
    MONTRES = [marches('montre-acier', 'montre-cuir', 'montre-sport', 'montre-verte', 'montre-claire', 'montre-doree', 'montre-sobre'), (0.48, [*sur(S3, h3, 'montre-cuir', -0.12, -0.54, 8), *sur(S1, h1, 'montre-acier', 0.13, -0.42, -8), ('ecrin-bleu', -0.08, -0.24, 0, 12)]), (0.32, [*sur(S1, h1, 'plateau-montres', 0, -0.5, 3), ('plateau-montres', 0.01, -0.24, 0, -6)]),
               (0.5, [*sur(S2, h2, 'montre-doree', 0.14, -0.52, -10), *sur(S1, h1, 'montre-rose', -0.12, -0.4, 10), ('ecrin-rouge', 0.12, -0.24, 0, -12)]), marches('montre-rose', 'montre-sobre', 'montre-claire', 'montre-cuir', 'montre-doree', 'montre-sport'), (0.36, [*sur(S3, h3, 'montre-sport', 0.06, -0.55, -8), ('plateau-montres', -0.01, -0.28, 0, 6)]),
               (0.42, [*sur(S2, h2, 'montre-verte', -0.1, -0.5, 8), ('montre-sobre', 0.12, -0.5, 0, -10), ('montre-claire', 0.02, -0.26, 0, 6), ('ecrin-bleu', 0.15, -0.3, 0, -8)])]
    if g == 'bijoux': JOYAUX = JOYAUX[:3] + [marches('montre-rose', 'montre-acier', 'montre-cuir', 'montre-claire', 'montre-doree')] + JOYAUX[3:]      # le bijoutier de quartier vend aussi l'heure
    suite = {'montres': MONTRES, 'or': OR}.get(g, JOYAUX); suite = suite[v % len(suite):] + suite[:v % len(suite)] if heure else suite
    bar = P.comptoir(min(2.4, max(0.9, L * 0.28))); depart = (0.0, 1.35, 2.7, 0.7, 2.05)[v % 5]; cotes = not (heure and v % 3 != 1)
    P.vitrines(suite, E, 0.6, 0.1, 0.06)
    # l'écran tendu, du côté le plus loin de la porte : un fond uni derrière les bustes ou les cadrans
    baie = max(P.baies, key=lambda b: b[1] - b[0], default=None); ecran = []
    if baie and v % 3 != 1:
        a, b = baie; w = min(1.6, (b - a) * (0.5 if b - a > 1.7 else 0.96)); ecran = [(a + 0.02, a + w, 1.62 if v % 3 else 1.46)] if (a + b) / 2 <= P.axe else [(b - w, b - 0.02, 1.62 if v % 3 else 1.46)]
    # sur le comptoir, puis au mur : les pendules de l'horloger sur le pan nu entre deux rayons
    m, k = sum(bar) / 2, (bar[1] - bar[0]) / 2 - 0.2
    P.met('miroir' if not heure else S2, m + k * P.sens, -1.86, C, -12 * P.sens); heure and P.met('montre-doree', m + k * P.sens, -1.86, C + h2, 5); k > 0.35 and P.met('orchidee', m - k * P.sens, -1.86, C, 25)
    if style == 'clair':
        nus = [s for s in (0.06 + 2.07 + 4.14 * i - depart for i in range(-1, 5)) if 0.4 < s < L - 0.4]
        for i, s in enumerate(nus): P.met(('pendule-3', 'pendule-1', 'pendule-2')[(v + i) % 3] if heure else 'applique', s, -PROF + 0.004, 1.95)
        if not cotes:
            for x, r in ((0.065, 90), (L - 0.065, -90)):
                for i, (d, z) in enumerate(((-0.95, 1.95), (-1.5, 1.6), (-1.95, 2.05))): P.met(('pendule-1', 'pendule-2', 'pendule-3')[(i + v + (r < 0)) % 3], x, d, z, r)
    # au milieu : une colonne vitrée, ou le bureau où l'on essaie
    pris = [(bar[0] - 0.3, bar[1] + 0.3)] + ([(P.porte[0] - 0.1, P.porte[1] + 0.1)] if P.porte else []); colonne = 'colonne' if vert else 'colonne-claire'; j = v
    for a, b in sorted(P.libres(pris, 0.15), key=lambda q: q[0] - q[1]):
        for s in file(a, b, 1.2, 0.5) or file(a, b, 0.56, 0.4)[:1]:
            j += 1
            if b - a < 1.2 or j % 2: P.met(colonne, s, -1.62, SOL)
            else: P.groupe([('bureau', 0, -1.95, 0, 0), ('fauteuil', -0.12, -1.35, 0, 12), ('potence-2' if not heure else S1, 0.33 if heure else 0.25, -1.98, 0.772, 0), *([('montre-acier', 0.33, -1.98, 0.772 + h1, 6)] if heure else [])], s, SOL)
    lampe = 'lustre' if vert and L > 3.2 and v % 3 != 1 else 'suspension'
    if lampe == 'lustre': P.met('lustre', m, -1.55, 2.0)
    else: [P.met('suspension', s, -1.82, 2.1) for s in file(bar[0], bar[1], 0.3, 0.55)]
    for a, b in P.baies:
        for s in file(a, b, 0.95, 0.5) if b - a > 1 else (): P.met('rampe', s, -0.3, 2.5)
    return M, lambda A: salle(A, M.salle, [tuple(b) for b in P.baies], [bar], ecran, style, depart, cotes), rampes(L, (-0.3, 2.55, 0.9, 1.0), (-1.5, 2.5, 0.9, 2.0), (-2.4, 2.75, 0.8, 2.0)), None
