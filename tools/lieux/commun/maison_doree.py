"""T1326 : la Maison dorée (20 bd des Italiens, angle des rues Taitbout et Laffitte), à la place d'une maison ordinaire du lieu `capucines`.
Hauteurs et travées lues sur une vue Panoramax redressée (Etalab 2.0, 29 oct. 2026 ; docs/details-capucines.md, « Maison dorée ») : arcades à
refends lisses, étage bas à fenêtres presque carrées, grand balcon sur consoles, étage noble cintré, second étage à balconnets, corniche à modillons,
attique en retrait et terrasse plantée. Ni texture ni matière de plus. Les bas-reliefs sont des masses simples, aucun nom sur les murs.
Appelée par `notables_capucines.py` ; `R` est son `Ruban` (`s` le long des murs, `a` l'avancée, `z` la hauteur)."""
import math

PIERRE, CLAIRE, OMBRE, REFEND, JOINT = (232, 212, 172), (243, 226, 188), (204, 180, 136), (232, 224, 202), (172, 160, 134)      # pierre dorée des étages, ses moulures, ses creux ; pied plus blanc
GRILLE, OR, NOIR, VERRE, VERRE_H = (164, 172, 160), (222, 172, 70), (52, 54, 54), (74, 82, 88), (150, 166, 176)
FEUILLE = (92, 122, 54), (112, 140, 62)
JOINTS = 0.95, 1.5, 2.05, 2.6, 3.15, 4.1, 4.55                                         # joints creux du pied lisse : le grand appareil rustiqué de l'atlas lisait brique sombre
TRAVEE, RIVE = 2.8, 0.5                                                                 # travée, massif nu de chaque bout (m)
CORDON, DALLE, ETAGE2, CORNICHE, ATTIQUE, TOIT = 5.0, 7.95, 12.05, 15.5, 15.95, 17.7
AILE = 23.2                                                                             # rue Laffitte : fin du premier corps, après huit travées


def _reflet(R, a, b, z0, z1, av):
    """Vitre plate, sombre au pied et claire en haut comme le reflet du ciel."""
    R.bande(a, b, z0, z1, av, VERRE); C, P = R.V.a['color'], R.V.a['position'][-12:]; n = len(C) - 12
    for i in range(4):
        if P[3 * i + 1] > (z0 + z1) / 2: C[n + 3 * i:n + 3 * i + 3] = [c * (h / b) ** 2.2 for c, h, b in zip(C[n:n + 3], VERRE_H, VERRE)]


def _arcade(R, a, b, z0, zs, z1, g, r, mur, c, n=8):
    """Mur de `a` à `b` percé d'une baie en plein cintre (demi-largeur `g`, naissance `zs`) : tableaux, intrados, fond vitré à `r` derrière le nu."""
    m = (a + b) / 2; q = [(m - g * math.cos(math.pi * j / n), zs + g * math.sin(math.pi * j / n)) for j in range(n + 1)]
    mur(a, m - g, z0, z1); mur(m + g, b, z0, z1)
    for u, w in zip(q, q[1:]): R.forme([u, w, (w[0], z1), (u[0], z1)], 0.0, c)
    R.joue(m - g, 1, -r, 0.0, z0, zs, c, 0.7); R.joue(m + g, -1, -r, 0.0, z0, zs, c, 0.92); R.arc(m, zs, g, g, 0.0, c, n=n, r0=r)
    _reflet(R, m - g, m + g, z0, zs, -r); R.forme(q, -r, VERRE_H)
    return m


def _balustre(R, a, b, z, h, av, niv):
    """Garde-corps de fonte claire : lisses, croisillons, rosettes dorées ; `niv` 0 : une rosette sur deux, des barreaux."""
    B = R.bande; i = R.seg((a + b) / 2); n = max(1, round((b - a) / (0.95, 0.75, 0.56)[niv])); w = (b - a) / n; e = 0.022; lo, hi = z + 0.1, z + h - 0.09
    B(a, b, z + 0.05, z + 0.1, av, GRILLE); B(a, b, z + h - 0.09, z + h, av + 0.02, GRILLE); B(a, b, z + h, z + h, av - 0.06, GRILLE, av + 0.02, 1.0, 1)
    for j in range(n):
        s = a + w * j; m = s + w / 2; zm = (lo + hi) / 2; B(s, s + 2 * e, lo, hi, av, GRILLE)
        for u, v in ((s, s + w), (s + w, s)) if niv else (): R.forme([(u - e, lo), (u + e, lo), (v + e, hi), (v - e, hi)], av, GRILLE)
        if niv or j % 2 == 0: R.forme([(m - 0.085, zm), (m, zm - 0.085), (m + 0.085, zm), (m, zm + 0.085)], av + 0.015, OR)
    B(b - 2 * e, b, lo, hi, av, GRILLE)


def _console(R, s, z0, z1, a1, l=0.1, c=CLAIRE):
    """Console en talus : face penchée et deux joues."""
    i = R.seg(s); N = R.n[i]; R.bande(s - l, s + l, z0, z1, 0.1, c, a1, 0.9)
    for v in (-1, 1): R.V.plan([R.P(s + v * l, 0.0, z0, i), R.P(s + v * l, 0.1, z0, i), R.P(s + v * l, a1, z1, i), R.P(s + v * l, 0.0, z1, i)], OMBRE, (-N[1] * v, N[0] * v, 0), 0.85)


def _pied(R, a, b):
    """Pierre lisse et claire du pied, ses joints creux."""
    R.bande(a, b, 0.0, CORDON, 0.0, REFEND); [R.bande(a, b, z, z + 0.045, 0.006, JOINT) for z in JOINTS]


def _cadre(R, a, b, z0, z1, l=0.15, av=0.06):
    for u in (a - l, b): R.bande(u, u + l, z0, z1 + l, av, CLAIRE)
    R.bande(a, b, z1, z1 + l, av, CLAIRE)


def _travee(R, a, b, niv):
    m, B, F, n = (a + b) / 2, R.bande, R.bloc, (4, 5, 8)[niv]; riche = niv == 2; mur = lambda u, w, z0, z1: B(u, w, z0, z1, 0.0, PIERRE)
    # pied : arcade à refends, porte de métal sombre sous une lunette
    g, zs = 0.78, 3.12; _arcade(R, a, b, 0.0, zs, CORDON, g, 0.45, lambda u, w, z0, z1: B(u, w, z0, z1, 0.0, REFEND), REFEND, n)
    for z in JOINTS if niv else JOINTS[1::3]: x = g + 0.02 if z < zs else 0.0; [B(u, w, z, z + 0.045, 0.006, JOINT) for u, w in (((a, m - x), (m + x, b)) if x else ((a, b),))]
    for x, e in ((m - g + 0.05, 0.05), (m, 0.06), (m + g - 0.05, 0.05)): B(x - e, x + e, 0.0, zs, -0.38, NOIR)
    B(m - g, m + g, zs - 0.12, zs + 0.06, -0.36, NOIR); B(m - g, m + g, 0.0, 0.22, -0.37, NOIR)
    if riche: R.arc(m, zs, g, g + 0.2, 0.04, REFEND, n=8); R.forme([(m - 0.13, zs + g - 0.03), (m + 0.13, zs + g - 0.03), (m + 0.2, zs + g + 0.42), (m - 0.2, zs + g + 0.42)], 0.1, CLAIRE)
    # étage bas
    l, z0, z1 = 0.47, 5.75, 6.98; mur(a, m - l, 5.25, DALLE); mur(m + l, b, 5.25, DALLE); mur(m - l, m + l, 5.25, z0); mur(m - l, m + l, z1, DALLE)
    R.creux(m - l, m + l, z0, z1, 0.25, PIERRE); _reflet(R, m - l, m + l, z0, z1, -0.25); _cadre(R, m - l, m + l, z0, z1) if niv else None
    # étage noble
    g, zs = 0.68, 10.4; _arcade(R, a, b, DALLE, zs, ETAGE2, g, 0.32, mur, PIERRE, n); B(m - 0.03, m + 0.03, DALLE, zs + g - 0.02, -0.28, NOIR); B(m - g, m + g, zs - 0.04, zs + 0.04, -0.28, NOIR)
    if niv: R.arc(m, zs, g, g + 0.2, 0.07, CLAIRE, n=n)
    for u in (m - g - 0.2, m + g) if niv else (): B(u, u + 0.2, DALLE, zs, 0.07, CLAIRE)
    if riche: R.bosse(m, zs + g + 0.24, 0.2, 0.24, 0.05, 0.16, CLAIRE)
    # second étage et son balconnet
    l, z0, z1 = 0.51, 12.6, 14.45; mur(a, m - l, ETAGE2, CORNICHE); mur(m + l, b, ETAGE2, CORNICHE); mur(m - l, m + l, ETAGE2, z0); mur(m - l, m + l, z1, CORNICHE)
    R.creux(m - l, m + l, z0, z1, 0.25, PIERRE, appui=False); _reflet(R, m - l, m + l, z0, z1, -0.25); _cadre(R, m - l, m + l, z0, z1); F(m - l - 0.32, m + l + 0.32, 14.78, 14.95, 0.24, CLAIRE, 'bh')
    F(m - 0.88, m + 0.88, 12.38, 12.48, 0.62, CLAIRE, 'bhj'); _balustre(R, m - 0.86, m + 0.86, 12.46, 0.86, 0.58, niv)
    for v in (-1, 1) if niv else (): R.joue(m + v * 0.86, v, 0.0, 0.58, 13.24, 13.32, GRILLE); R.joue(m + v * 0.86, v, 0.0, 0.58, 12.51, 12.56, GRILLE)
    # attique en retrait : fenêtre basse grillée
    B(a, b, ATTIQUE, TOIT - 0.4, -0.5, PIERRE); B(m - 0.45, m + 0.45, 16.2, 16.68, -0.48, VERRE); [B(x - 0.025, x + 0.025, 16.2, 16.68, -0.45, GRILLE) for x in ((m - 0.3, m - 0.1, m + 0.1, m + 0.3) if riche else (m,))]


def _pilastre(R, s, niv, l=0.24):
    """Entre deux travées : pilastres superposés, leurs chapiteaux et les masses sculptées des deux étages."""
    F = R.bloc; F(s - l, s + l, DALLE, 11.35, 0.14, CLAIRE, 'j'); F(s - l - 0.05, s + l + 0.05, 11.35, 11.8, 0.24, CLAIRE, 'bj' if niv else ''); R.bosse(s, 10.5, 0.17, 0.42, 0.14, 0.12, OMBRE, 4) if niv else None
    F(s - l, s + l, 12.4, 14.75, 0.12, CLAIRE, 'j'); F(s - l - 0.05, s + l + 0.05, 14.75, 15.0, 0.2, CLAIRE, 'bj' if niv else ''); R.bosse(s, 14.1, 0.15, 0.3, 0.12, 0.1, OMBRE, 4) if niv == 2 else None


def _front(R, a, b, niv):
    """Des travées égales entre deux massifs nus. `niv` : 2 le boulevard, 1 le début de la rue Laffitte, 0 ce qu'on ne voit que de biais."""
    u, w = a + RIVE, b - RIVE; n = max(1, round((w - u) / TRAVEE)); d = (w - u) / n
    for x, y in ((a, u), (w, b)): _pied(R, x, y); R.bande(x, y, 5.25, CORNICHE, 0.0, PIERRE); R.bande(x, y, ATTIQUE, TOIT - 0.4, -0.5, PIERRE)
    for j in range(n): _travee(R, u + d * j, u + d * (j + 1), niv)
    for j in range(n + 1): _pilastre(R, min(max(u + d * j, a + 0.3), b - 0.3), niv)


def _filants(R, a, b):
    """Ce qui court d'un bout à l'autre : socle, cordon, grand balcon, bandeau, corniche, attique et terrasse."""
    F, B = R.bloc, R.bande; F(a, b, 0.0, 0.42, 0.07, JOINT, 'h')
    F(a, b, CORDON, 5.12, 0.12, CLAIRE, 'b'); F(a, b, 5.12, 5.25, 0.2, CLAIRE, 'bh'); F(a, b, 7.2, 7.36, 0.12, CLAIRE, 'bh')
    F(a, b, DALLE - 0.05, DALLE + 0.13, 0.95, CLAIRE, 'bh'); F(a, b, 11.85, 12.05, 0.26, CLAIRE, 'b'); F(a, b, 12.05, 12.32, 0.42, CLAIRE, 'bh')
    F(a, b, 15.0, 15.2, 0.12, CLAIRE, 'b'); F(a, b, CORNICHE, ATTIQUE, 0.72, CLAIRE, 'b'); B(a, b, ATTIQUE, ATTIQUE, -0.5, OMBRE, 0.72, 1.0, 1)
    F(a, b, TOIT - 0.4, TOIT - 0.2, -0.36, CLAIRE, 'b', fond=-0.5); F(a, b, TOIT - 0.2, TOIT, -0.2, CLAIRE, 'bh', fond=-0.6)
    for u, w, i, niv in [(R.s[k], R.s[k + 1], k, (0, 1, 2)[k]) for k in range(3)] + [(R.s[3], R.s[3] + AILE, 3, 1), (R.s[3] + AILE, b, 3, 0)]:
        n = max(1, round((w - u) / (1.2, 0.8, 0.47)[niv])); d = (w - u) / n; [_console(R, u + d * (j + 0.5), 7.36, DALLE - 0.05, 0.8) for j in range(n)]
        n = max(1, round((w - u) / (1.0, 0.6, 0.4)[niv])); d = (w - u) / n; [B(u + d * (j + 0.5) - 0.09, u + d * (j + 0.5) + 0.09, 15.24, CORNICHE, 0.5, OR if j % 2 else CLAIRE, k=0.9) for j in range(n)]; [B(u + d * (j + 0.5) - 0.09, u + d * (j + 0.5) + 0.09, 15.24, 15.24, 0.0, OMBRE, 0.5, 0.65, -1) for j in range(n if niv == 2 else 0)]
        e = 0.03; _balustre(R, u + e, w - e, DALLE + 0.13, 0.98, 0.88, niv)


def _buisson(R, s, av, rs, h, c):
    """Boule de buis de la terrasse."""
    i = R.seg(s); t, n = (-R.n[i][1], R.n[i][0]), 8; o = R.P(s, av, TOIT - 0.1, i); K = [(rs, 0.0), (rs * 0.92, h * 0.5), (rs * 0.55, h * 0.88), (0.0, h)]; p = lambda j, r, z: (o[0] + r * math.cos(2 * math.pi * j / n), o[1] + r * math.sin(2 * math.pi * j / n), o[2] + z)
    for (r0, z0), (r1, z1) in zip(K, K[1:]):
        for j in range(n):
            q = 2 * math.pi * (j + 0.5) / n; P = [p(j, r0, z0), p(j + 1, r0, z0), p(j + 1, r1, z1), p(j, r1, z1)]; R.V.plan(P if r1 else P[:3], c[j % 2], (math.cos(q) * (z1 - z0), math.sin(q) * (z1 - z0), r0 - r1))


def maison_doree(R):
    """Ruban : rue Taitbout, pan coupé, boulevard, rue Laffitte."""
    s = R.s; _filants(R, 0.0, R.L); _front(R, 0.0, s[1], 0); _front(R, s[2], s[3], 2); _front(R, s[3], s[3] + AILE, 1); _front(R, s[3] + AILE, R.L, 0)
    # pan coupé : nu, une table sculptée à chaque étage
    a, b = s[1], s[2]; m = (a + b) / 2; _pied(R, a, b); R.bande(a, b, 5.25, CORNICHE, 0.0, PIERRE); R.bande(a, b, ATTIQUE, TOIT - 0.4, -0.5, PIERRE)
    for z0, z1 in ((5.75, 6.95), (8.6, 11.2), (12.8, 14.6)): R.bloc(m - 0.55, m + 0.55, z0, z1, 0.08, CLAIRE); R.bande(m - 0.42, m + 0.42, z0 + 0.13, z1 - 0.13, 0.1, OMBRE); R.bosse(m, (z0 + z1) / 2, 0.28, (z1 - z0) * 0.3, 0.1, 0.14, CLAIRE)
    # la chaîne qui sépare les deux corps de la rue Laffitte, et les deux bouts, où butent les voisins
    for x, y in ((s[3] + AILE - 0.4, s[3] + AILE + 0.4), (0.0, 0.4), (R.L - 0.4, R.L)): R.bloc(x, y, 0.42, CORDON, 0.16, REFEND, 'j'); R.bloc(x, y, 5.25, CORNICHE, 0.2, CLAIRE, 'j')
    for v, x in ((-1, 0.0), (1, R.L)): [R.joue(x, v, a0, a1, z0, z1, CLAIRE) for a0, a1, z0, z1 in ((0.0, 0.95, DALLE - 0.05, DALLE + 0.13), (0.0, 0.72, CORNICHE, ATTIQUE), (-6.0, -0.2, ATTIQUE, TOIT))]
    # terrasse et ses buis
    for i in range(4):
        n = R.n[i]; R.V.plan([R.P(s[i], -0.55, TOIT, i), R.P(s[i + 1], -0.55, TOIT, i), R.P(s[i + 1], -7.0, TOIT, i), R.P(s[i], -7.0, TOIT, i)], OMBRE, (0, 0, 1)) if i != 1 else None
    for x, rs, h in ((5.2, 1.3, 0.75), (7.3, 1.4, 0.85), (9.4, 1.2, 0.8), (14.0, 1.35, 1.35)): _buisson(R, s[2] + x, -1.9, rs, h, FEUILLE)
