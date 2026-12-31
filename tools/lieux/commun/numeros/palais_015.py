"""15, boulevard du Palais, à l'angle du quai du Marché-Neuf (lieu `orfevres`, T825) : Le Soleil d'or, et Stratto (au n° 11 d'après OpenStreetMap) deux portes plus
au nord. Vu sur les photos Panoramax des 11 et 25 octobre 2025 (boulevard, angle) et du 13 novembre 2022 (quai), regardées seulement.

Stratto (clef `palais-2`)
  police : « Stratto » en anglaise blanche sur la toile, précédé d'un damier blanc ; rappel en petit sur le lambrequin
  couleurs : bordeaux, lettres blanches, boiseries et vitre très sombres
  forme en gros : un store bordeaux en pente sur une seule travée, lambrequin, glace sur soubassement plein, dans une devanture sombre plus large que le store
  enseigne sur la rue : aucune potence ; une lanterne allumée de chaque côté
  signes distinctifs : le damier et l'anglaise sur la toile rouge sombre

Le Soleil d'or (clefs `palais-3`, `palais-4`, `palais-5`, et `marche-1`, `marche-2` sur le quai)
  police : « SOLEIL D'OR » en capitales étroites à empattements, blanches à halo rouge, sur un petit panneau sombre devant le store ; « SERVICE NON STOP » en grosses
    capitales dorées sur la glace ; à l'angle « APERITIVO TRATTORIA » en capitales hautes et fines, blanches, façon 1930 ; sur le quai « LE SOLEIL D'OR » en capitales dorées (2022)
  couleurs : bandeau noir à filet lumineux doré, store gris pâle rayé, boiseries noires ; angle noir ; store vert sombre au lambrequin blanc sur le quai
  forme en gros : un bandeau continu sur toute la longueur, un long store rayé sur trois travées, l'angle noir sous un auvent noir, deux travées au quai
  enseigne sur la rue : aucune potence
  signes distinctifs : la guirlande d'ampoules rouges et crème sous le store ; les feuillages sur l'auvent de l'angle
"""
from devantures_outils import Panneau

LIEU = 'orfevres'

NOIR, NOIR2, VITRE, OR, BLANC = (22, 24, 22), (44, 44, 40), (34, 40, 44), (226, 184, 96), (240, 238, 228)
TOILE, RAIE, BORDEAUX, BORDEAUX2, VERT = (206, 202, 190), (150, 148, 144), (156, 58, 38), (104, 32, 20), (30, 62, 46)
NUIT, OR_VIF, SOMBRE = (16, 17, 16), (255, 200, 60), (30, 22, 20)
CLAIR, AMBRE, MOTS = (226, 222, 208), (150, 92, 40), (('PIZZE', 1.5), ('PASTA', 1.58), ('TRATTORIA', 2.55))

# capitales à empattements étroites (pleins épais), capitales hautes et fines, anglaise : (avance, chemins), capitales de 1 de haut
def _s(*x): return [((a, 0.0), (b, 0.0)) for a, b in x[0]] + [((a, 1.0), (b, 1.0)) for a, b in x[1]]


_S = [((0.5, 0.82), (0.4, 0.99), (0.2, 0.99), (0.08, 0.82), (0.13, 0.62), (0.44, 0.44), (0.52, 0.22), (0.42, 0.02), (0.18, 0.0), (0.06, 0.18))]
_O = [((0.32, 1.0), (0.12, 0.88), (0.05, 0.55), (0.1, 0.2), (0.3, 0.0), (0.5, 0.12), (0.59, 0.45), (0.52, 0.85), (0.32, 1.0))]
SERIF = {' ': (0.3, []), "'": (0.2, [((0.1, 1.0), (0.06, 0.78))]),
    'S': (0.6, _S), 'O': (0.66, _O),
    'L': (0.52, [((0.12, 0), (0.12, 1)), ((0.12, 0), (0.48, 0), (0.48, 0.24))] + _s([(0.02, 0.22)], [(0.02, 0.24)])),
    'E': (0.54, [((0.12, 0), (0.12, 1)), ((0.02, 1), (0.48, 1), (0.48, 0.8)), ((0.12, 0.52), (0.36, 0.52)), ((0.02, 0), (0.48, 0), (0.48, 0.22))]),
    'I': (0.3, [((0.15, 0), (0.15, 1))] + _s([(0.04, 0.26)], [(0.04, 0.26)])),
    'D': (0.66, [((0.12, 0), (0.12, 1)), ((0.02, 1), (0.3, 1), (0.52, 0.86), (0.6, 0.5), (0.52, 0.14), (0.3, 0), (0.02, 0))]),
    'R': (0.64, [((0.12, 0), (0.12, 1)), ((0.02, 1), (0.4, 1), (0.54, 0.88), (0.54, 0.64), (0.38, 0.5), (0.12, 0.5)), ((0.34, 0.5), (0.58, 0.0))] + _s([(0.02, 0.22), (0.46, 0.64)], []))}
DECO = {' ': (0.45, []),
    'A': (0.56, [((0.04, 0), (0.28, 1), (0.52, 0)), ((0.12, 0.34), (0.44, 0.34))]),
    'P': (0.46, [((0.08, 0), (0.08, 1), (0.3, 1), (0.42, 0.86), (0.42, 0.66), (0.3, 0.52), (0.08, 0.52))]),
    'E': (0.4, [((0.36, 1), (0.08, 1), (0.08, 0), (0.36, 0)), ((0.08, 0.6), (0.3, 0.6))]),
    'R': (0.48, [((0.08, 0), (0.08, 1), (0.3, 1), (0.42, 0.86), (0.42, 0.66), (0.3, 0.52), (0.08, 0.52)), ((0.24, 0.52), (0.46, 0))]),
    'I': (0.2, [((0.1, 0), (0.1, 1))]),
    'T': (0.48, [((0.02, 1), (0.46, 1)), ((0.24, 1), (0.24, 0))]),
    'V': (0.56, [((0.04, 1), (0.28, 0), (0.52, 1))]),
    'O': (0.86, [((0.43, 1.0), (0.18, 0.88), (0.07, 0.5), (0.18, 0.12), (0.43, 0.0), (0.68, 0.12), (0.79, 0.5), (0.68, 0.88), (0.43, 1.0))])}
ANGLAISE = {
    'S': (0.62, [((0.56, 0.86), (0.42, 1.0), (0.2, 0.96), (0.12, 0.76), (0.26, 0.6), (0.46, 0.46), (0.54, 0.24), (0.38, 0.04), (0.14, 0.02), (0.02, 0.18))]),
    't': (0.34, [((0.04, 0.3), (0.2, 0.8), (0.1, 0.25), (0.11, 0.03), (0.3, 0.13)), ((0.04, 0.54), (0.32, 0.56))]),
    'r': (0.42, [((0.14, 0.54), (0.07, 0.02)), ((0.09, 0.28), (0.2, 0.48), (0.38, 0.5))]),
    'a': (0.52, [((0.4, 0.45), (0.28, 0.55), (0.1, 0.45), (0.04, 0.2), (0.12, 0.02), (0.26, 0.08), (0.38, 0.3), (0.42, 0.53)), ((0.42, 0.53), (0.37, 0.2), (0.39, 0.03), (0.52, 0.12))]),
    'o': (0.42, [((0.24, 0.54), (0.08, 0.42), (0.04, 0.18), (0.14, 0.02), (0.3, 0.1), (0.36, 0.34), (0.24, 0.54), (0.42, 0.46))])}


def large(texte, h, alphabet): return sum(alphabet[q][0] for q in texte) * h


def ecrit(t, m, z, h, texte, c, alphabet, e, l=None, pente=0.0):
    """`texte` centré en `m`, à sa largeur naturelle (ou `l`), au trait de `e` × `h`, sans plume biseautée."""
    l = l or large(texte, h, alphabet); x = m - l / 2; k = l / sum(alphabet[q][0] for q in texte); r = e * h * t.k / 2
    for q in texte:
        for Q in alphabet[q][1]:
            P = [t.P(x + a * k + pente * b * h, z + b * h) for a, b in Q]
            t.d.line(P, fill=c, width=max(1, round(2 * r)), joint='curve')
            for X, Y in (P[0], P[-1]): t.d.ellipse([X - r * 0.9, Y - r * 0.9, X + r * 0.9, Y + r * 0.9], fill=c)
        x += alphabet[q][0] * k


def glaces(t, l, montants, z0=0.6, z1=2.62, bois=NOIR):
    """Glace sombre entre `montants` (x), soubassement plein, un reflet : la vitrine sans rien derrière."""
    t.rect(0.07, z0, l - 0.07, z1, VITRE); t.rect(0.14, 0.12, l - 0.14, z0 - 0.12, NOIR2)
    for x in montants: t.rect(x - 0.04, z0, x + 0.04, z1, bois)
    t.d.line([t.P(0.3, z0 + 0.15), t.P(1.0, z1 - 0.2)], fill=(52, 62, 70), width=round(0.12 * t.k))


def images():
    r = {}
    # le bandeau noir et son filet doré : une bande unie, étirée sur la longueur
    b = Panneau(0.5, 0.6, 40, NOIR); b.rect(0, 0.04, 0.5, 0.11, (246, 186, 70)); b.rect(0, 0.11, 0.5, 0.14, (150, 104, 36)); r['palais015-bandeau'] = b.fini()
    # la toile rayée, son lambrequin (mêmes raies) : huit raies claires sur 4,8 m
    s = Panneau(2.4, 0.5, 40, TOILE)
    for k in range(6): s.rect(k * 0.4, 0, k * 0.4 + 0.17, 0.5, RAIE)
    r['palais015-raies'] = s.fini()
    g = Panneau(2.4, 0.2, 56, (30, 30, 28))
    for k in range(12): g.d.ellipse([*g.P(k * 0.2 + 0.06, 0.16), *g.P(k * 0.2 + 0.15, 0.05)], fill=(255, 92, 76) if k % 2 else (255, 226, 160))
    r['palais015-ampoules'] = g.fini()
    # le petit panneau du nom, devant le store
    n = Panneau(2.1, 0.5, 72, (62, 16, 18)); n.rect(0.03, 0.03, 2.07, 0.47, (38, 12, 14))
    ecrit(n, 1.05, 0.1, 0.31, "SOLEIL D'OR", (214, 40, 40), SERIF, 0.25, 1.88); ecrit(n, 1.05, 0.1, 0.31, "SOLEIL D'OR", (255, 244, 226), SERIF, 0.15, 1.88); r['palais015-nom'] = n.fini()
    # les glaces : nue, à pilier de pierre, à « SERVICE NON STOP »
    for nom, mont in (('nue', (1.1, 2.1)), ('pilier', (1.55, 2.4))):
        v = Panneau(3.2, 2.75, 20, NOIR); glaces(v, 3.2, mont)
        if nom == 'pilier': v.rect(0.04, 0.0, 0.62, 2.7, (176, 164, 140))
        r['palais015-' + nom] = v.fini()
    v = Panneau(2.9, 0.95, 80, NOIR); v.baton(0.3, 2.6, 0.54, 0.34, 'SERVICE', OR, 0.2, 0.0, 0.3); v.baton(0.07, 2.83, 0.03, 0.4, 'NON STOP', OR, 0.2, 0.0, 0.3); r['palais015-service'] = v.fini()
    # l'angle : l'auvent noir au nom, et la glace aux petites capitales blanches
    a = Panneau(3.9, 0.62, 104, NOIR); ecrit(a, 1.95, 0.12, 0.4, 'APERITIVO TRATTORIA', BLANC, DECO, 0.085, 3.6); r['palais015-aperitivo'] = a.fini()
    w = Panneau(2.0, 0.5, 80, NOIR)
    w.baton(0.05, 1.95, 0.31, 0.14, 'BREAKFAST - TEA TIME', BLANC, 0.17, 0.0, 0.3); w.baton(0.05, 1.95, 0.04, 0.14, 'FOOD AND DRINKS', BLANC, 0.17, 0.0, 0.3); r['palais015-angle'] = w.fini()
    f = Panneau(1.6, 0.4, 24, NOIR)
    for k in range(34): x, z = (k * 0.618) % 1.0 * 1.56, (k * 0.377) % 1.0 * 0.26; f.d.ellipse([*f.P(x, z + 0.16), *f.P(x + 0.17, z)], fill=((52, 90, 46), (72, 114, 56), (38, 70, 38))[k % 3])
    r['palais015-feuilles'] = f.fini()
    # le quai : le nom en bâtons d'or, court et à gauche sur fond presque noir ; le lambrequin clair à la petite marque ; les glaces chaudes d'un seul tenant
    q = Panneau(4.1, 0.46, 81, NUIT); q.baton(0.1, 4.0, 0.07, 0.32, "LE SOLEIL D'OR", OR_VIF, 0.2, 0.0, 0.3); r['palais015-quai'] = q.fini()
    for nom, c in (('nuit', NUIT), ('vert', VERT), ('bois', (54, 40, 20)), ('clair', CLAIR)): u = Panneau(0.2, 0.2, 80, c); r['palais015-' + nom] = u.fini()
    t = Panneau(2.0, 0.34, 100, NUIT); t.baton(0.14, 1.86, 0.06, 0.22, "SOLEIL D'OR", BLANC, 0.17, 0.0, 0.34); r['palais015-frange'] = t.fini()
    g = Panneau(0.72, 2.42, 24, NUIT); chaud(g, 0.0, 0.72, 0.45, 2.34, 0.72); r['palais015-travee'] = g.fini()
    for mot, l in MOTS:
        g = Panneau(l, 0.465, 100, AMBRE); g.baton(0.04, l - 0.04, 0.026, 0.4125, mot, BLANC, 0.18, 0.0, 0.25); r['palais015-' + mot.lower()] = g.fini()
    # Stratto : la toile bordeaux, damier et nom à l'anglaise en bas à droite ; le lambrequin ; la vitrine éclairée
    c = Panneau(3.5, 1.6, 81, BORDEAUX)
    for k in range(32): f = 0.72 + 0.5 * k / 31; c.rect(0, 0.05 * k, 3.5, 0.05 * k + 0.05, tuple(round(q * f) for q in BORDEAUX))         # la toile s'éclaire en montant
    for k in range(1, 5): c.rect(0.7 * k - 0.012, 0, 0.7 * k + 0.012, 1.6, BORDEAUX2); c.rect(0.7 * k + 0.012, 0, 0.7 * k + 0.05, 1.6, (186, 82, 58))      # les laizes
    n = large('Stratto', 0.4, ANGLAISE); x = 3.5 - n - 0.42 - 0.2
    for i in range(4):
        for j in range(4):
            if (i + j) % 2 == 0: c.rect(x + i * 0.08, 0.22 + j * 0.09, x + (i + 1) * 0.08, 0.22 + (j + 1) * 0.09, BLANC)
    ecrit(c, x + 0.42 + n / 2, 0.22, 0.4, 'Stratto', BLANC, ANGLAISE, 0.09, n); r['palais015-stratto'] = c.fini()
    d = Panneau(3.5, 0.26, 72, BORDEAUX2); n = large('Stratto', 0.15, ANGLAISE); ecrit(d, 1.75, 0.05, 0.15, 'Stratto', BLANC, ANGLAISE, 0.1, n); d.rect(0.0, 0.235, 3.5, 0.26, BLANC); r['palais015-rappel'] = d.fini()
    v = Panneau(3.2, 2.5, 24, SOMBRE); chaud(v, 0.1, 3.1, 0.75, 2.38, 1.0)
    v.rect(0.1, 0.55, 3.1, 0.74, (255, 250, 226))                                                                          # la bande blanche du comptoir
    for k in range(9): x = 0.3 + k * 0.32; v.d.ellipse([*v.P(x, 2.3), *v.P(x + 0.12, 2.18)], fill=(255, 92, 76) if k % 2 else (255, 236, 190))
    v.d.ellipse([*v.P(2.3, 1.95), *v.P(2.85, 1.4)], outline=(255, 176, 40), width=6); r['palais015-comptoir'] = v.fini()
    g = Panneau(0.26, 0.62, 48, SOMBRE); g.rect(0.03, 0.05, 0.23, 0.5, (236, 128, 44)); g.rect(0.07, 0.1, 0.19, 0.44, (255, 224, 160)); g.rect(0.12, 0.05, 0.14, 0.5, SOMBRE); r['palais015-lanterne'] = g.fini()
    b = Panneau(0.2, 0.2, 80, (120, 42, 28)); r['palais015-bordeaux'] = b.fini()
    return r


def chaud(t, x0, x1, z0, z1, pas):
    """Une glace éclairée du dedans : travées étroites, ambre, étagères et lampes."""
    t.rect(x0, z0, x1, z1, (150, 92, 40)); t.rect(x0, z1 - 0.5, x1, z1, (196, 128, 52))
    for z in (z0 + 0.35, z0 + 0.8): t.rect(x0, z, x1, z + 0.05, (84, 50, 26))
    k = 0
    while x0 + 0.12 + k * 0.27 < x1 - 0.2:
        x = x0 + 0.12 + k * 0.27; z = z0 + (0.4 if k % 3 else 0.85); t.rect(x, z, x + 0.11, z + 0.2 + 0.08 * (k % 2), ((216, 176, 110), (110, 60, 34), (232, 200, 140))[k % 3])
        if k % 2: t.d.ellipse([*t.P(x, z1 - 0.18), *t.P(x + 0.14, z1 - 0.32)], fill=(255, 214, 130))
        k += 1
    for k in range(int((x1 - x0) / pas) + 1): t.rect(x0 + k * pas - 0.035, z0, x0 + k * pas + 0.035, z1, SOMBRE)


def quad(F, Q, nom, u0=0.0, u1=1.0, v0=0.0, v1=1.0):
    """Un quadrilatère [(s, d, z)] (bas gauche, bas droit, haut droit, haut gauche) sur la partie (u0..u1, v0..v1) de la plaque `nom`."""
    a, b, c, e = F.R.uv(nom, u0, u1, v0, v1)
    F.E._verser(F.E.rasant, [F.q(*p) for p in Q], (*F.jour, 0), None, uv=[(a, c), (b, c), (b, e), (a, e)])


def plat(F, a, b, z0, z1, d, nom, u0=0.0, u1=1.0): quad(F, [(a, d, z0), (b, d, z0), (b, d, z1), (a, d, z1)], nom, u0, u1)


def pente(F, a, b, za, zb, da, db, nom, u0=0.0, u1=1.0): quad(F, [(a, da, za), (b, da, za), (b, db, zb), (a, db, zb)], nom, u0, u1)


def vitrine(F, s0, s1, nom):
    """La glace au nu du mur : sans retrait ni joues, qu'on ne voit pas de la chaussée (autant de triangles rendus)."""
    plat(F, s0, s1, 0.0, 2.75, 0.02, nom)


def bandeau(F, a, b, H): plat(F, a, b, 2.72, H + 0.6, 0.07, 'palais015-bandeau')


def raye(F, s0, s1, H, g, dr, nom):
    """Une travée du Soleil d'or sur le boulevard : bandeau, store rayé continu, ampoules, glace."""
    a, b = s0 - g, s1 + dr; k = (b - a) / 4.8
    vitrine(F, s0, s1, nom); bandeau(F, a, b, H)
    for x, y in ((a, s0), (s1, b)): plat(F, x, y, 0.0, 2.75, 0.02, 'palais015-nue', 0.01, 0.34)                # la glace continue d'une travée à l'autre
    pente(F, a, b, 2.78, 3.45, 1.0, 0.1, 'palais015-raies', 0.0, min(1.0, 2 * k)); plat(F, a, b, 2.56, 2.78, 1.0, 'palais015-raies', 0.0, min(1.0, 2 * k))
    plat(F, a, b, 2.4, 2.56, 0.98, 'palais015-ampoules')


def p3(F, s0, s1, H): raye(F, s0, s1, H, 0.55, 0.75, 'palais015-pilier')


def p4(F, s0, s1, H):
    raye(F, s0, s1, H, 0.75, 0.75, 'palais015-nue')
    m = (s0 + s1) / 2; plat(F, m - 1.45, m + 1.45, 1.3, 2.25, 0.035, 'palais015-service'); plat(F, m - 0.92, m + 0.92, 2.6, 3.04, 1.04, 'palais015-nom')


def p5(F, s0, s1, H):
    """L'angle : auvent noir au nom, feuillages dessus, glace aux petites capitales."""
    a, b = s0 - 0.75, F.L
    vitrine(F, s0, s1, 'palais015-nue'); bandeau(F, a, b, H)
    plat(F, s0 + 0.6, s0 + 2.6, 1.62, 2.12, 0.035, 'palais015-angle')
    for x, y in ((a, s0), (s1, b)): plat(F, x, y, 0.0, 2.75, 0.02, 'palais015-nue', 0.01, 0.03)
    plat(F, a, b, 2.58, 3.3, 0.75, 'palais015-aperitivo'); F.plat(a, b, 0.0, 0.75, 3.3, NOIR, True); F.plat(a, b, 0.0, 0.75, 2.58, NOIR, False)
    F.joue(a, 0.0, 0.75, 2.58, 3.3, NOIR, -1); F.joue(b, 0.0, 0.75, 2.58, 3.3, NOIR, 1)
    plat(F, a, b, 3.3, 3.68, 0.72, 'palais015-feuilles')


def quai(F, s0, s1, H):
    """Le quai : la première travée porte le tout d'un seul tenant sur les deux, sans couture au milieu des lettres."""
    a, b = 0.0, s0 + 8.55
    n = round((b - a) / 0.72); k = (b - a) / n
    for i in range(n): plat(F, a + i * k, a + (i + 1) * k, 0.0, 2.42, 0.025, 'palais015-travee')
    # PIZZE au bord gauche, PASTA un peu avant le milieu, TRATTORIA rentré depuis le bord droit
    for (mot, l), x in zip(MOTS, (a + 0.08, a + 0.42 * (b - a) - 0.79, b - 0.11 * (b - a) - 2.55)): plat(F, x, x + l, 1.05, 1.515, 0.035, 'palais015-' + mot.lower())
    plat(F, a, b, 3.02, 3.8, 0.08, 'palais015-nuit'); plat(F, 1.0, 5.1, 3.28, 3.74, 0.09, 'palais015-quai')
    F.plat(a, b, 0.0, 0.9, 3.02, VERT, True)
    plat(F, a, b, 2.66, 3.02, 0.9, 'palais015-vert'); plat(F, a, b, 2.3, 2.66, 0.9, 'palais015-clair'); plat(F, 2.85, 4.85, 2.31, 2.65, 0.91, 'palais015-frange')
    for k in range(6): plat(F, a + k * (b - a) / 6, a + (k + 1) * (b - a) / 6, 2.96, 3.16, 0.92, 'palais015-feuilles', 0.0, 0.98)


def stratto(F, s0, s1, H):
    a, b = s0 - 0.15, s1 + 0.15
    plat(F, s0 - 0.72, s1 + 1.15, 0.0, H + 0.1, 0.015, 'palais015-bois')                                                    # la devanture sombre, plus large que le store
    for x in (s0 - 0.58, s1 + 0.52): plat(F, x, x + 0.26, 1.72, 2.34, 0.06, 'palais015-lanterne')
    plat(F, s0, s1, 0.0, 2.5, 0.03, 'palais015-comptoir')
    pente(F, a, b, 2.5, H + 0.1, 1.2, 0.04, 'palais015-stratto'); plat(F, a, b, 2.24, 2.5, 1.2, 'palais015-rappel')
    for x, sens in ((a, -1), (b, 1)):
        P = [(x, 0.04, 2.5), (x, 1.2, 2.5), (x, 0.04, H + 0.1), (x, 0.04, H + 0.1)]
        quad(F, P if sens < 0 else [P[1], P[0], P[3], P[2]], 'palais015-bordeaux')


FACADES = {'palais-2': stratto, 'palais-3': p3, 'palais-4': p4, 'palais-5': p5,
           'marche-1': quai, 'marche-2': lambda *_: None}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
_STORE = ((0.0, 2.5, 0.03, NOIR), (2.5, None, 0.03, TOILE))
LOIN = {'palais-2': ((0.0, 2.4, 0.03, (58, 26, 30)), (2.4, None, 0.03, BORDEAUX)), 'palais-3': _STORE, 'palais-4': _STORE,
        'palais-5': ((0.0, None, 0.03, NOIR),), 'marche-1': ((0.0, 2.5, 0.03, NOIR), (2.5, None, 0.03, VERT)), 'marche-2': ((0.0, 2.5, 0.03, NOIR), (2.5, None, 0.03, VERT))}
