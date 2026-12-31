"""Place Vendôme (T690) : les étalages en volume. Derrière le vitrage d'une arcade à commerce, une niche profonde de `PROF` : fond soutenu à la
teinte de l'enseigne, sol sombre, rampe claire au plafond, un cône de lumière chaude sur le fond derrière chaque socle, et peu d'objets (un à
trois) posés sur des socles de hauteurs inégales. La composition vient du nom du commerce : deux commerces, et les deux arcades d'un même
rang P, n'ont jamais la même. Tout est du relief coloré de la matière des façades (aucune texture, aucun appel de plus) ; aucun produit copié,
aucun motif : des formes de métier (buste, écrin, montre sur son coussin, flacon, malle, mannequin)."""
PROF, RETRAIT = 0.5, 0.03
IVOIRE, VELOURS, OR, CHAUD, RAMPE, NUIT, CUIR, AMBRE = (236, 228, 208), (34, 32, 40), (226, 190, 110), (255, 226, 170), (255, 240, 206), (18, 17, 18), (150, 106, 62), (214, 150, 70)
GENRES = {'joaillerie': 'buste', 'joaillerie claire': 'ecrin', 'montres': 'montre', 'mode': 'mannequin', 'chemises': 'chemise', 'parfums': 'flacon', 'maroquinerie': 'malle',
          'chocolat': 'ecrin', 'opticien': 'montre', 'chaussures': 'flacon'}
# compositions : (place en part de la largeur, hauteur du socle) ; une seule pièce haute, un escalier de trois, deux inégales
POSES = (((0.24, 0.55), (0.52, 0.95), (0.78, 0.35)), ((0.5, 1.1),), ((0.3, 0.8), (0.7, 0.5)))


def graine(nom): return sum((i + 1) * ord(c) for i, c in enumerate(nom))


def mel(a, b, t): return tuple(int(round(x + (y - x) * t)) for x, y in zip(a, b))


def soutenu(c):
    """Le fond de la niche : la teinte de l'enseigne ramenée à une valeur moyenne (ni noir bouché ni blanc), un peu réchauffée."""
    l = max(1.0, sum(c) / 3); t = min(118.0, max(64.0, l)) / l
    return mel(tuple(min(255, v * t + (64 - l if l < 40 else 0)) for v in c), (150, 118, 86), 0.14)


def composition(nom, bis): g = graine(nom); return (g + (1 if bis else 0)) % 3, bool((g // 3 + (1 if bis else 0)) % 2)


def _buste(R, x, y, z, g, acc):
    c = IVOIRE if g % 2 else VELOURS
    R.prisme(x, y, 0.07, 0.15, z, z + 0.24, 6, c); R.prisme(x, y, 0.15, 0.05, z + 0.24, z + 0.4, 6, c, True)
    R.plan([(x - 0.02, y - 0.14, z + 0.13), (x + 0.02, y - 0.14, z + 0.13), (x + 0.075, y - 0.145, z + 0.25), (x - 0.075, y - 0.145, z + 0.25)], OR if g % 3 else (232, 238, 244), (0, -1, 0), 1.3)


def _ecrin(R, x, y, z, g, acc):
    c = mel(acc, NUIT, 0.55) if g % 2 else (96, 28, 36)
    R.bloc(x - 0.14, y - 0.1, x + 0.14, y + 0.08, z, z + 0.07, c, 'hsoe'); R.plan([(x - 0.12, y - 0.08, z + 0.074), (x + 0.12, y - 0.08, z + 0.074), (x + 0.12, y + 0.06, z + 0.074), (x - 0.12, y + 0.06, z + 0.074)], IVOIRE, (0, 0, 1))
    R.plan([(x - 0.14, y + 0.08, z + 0.07), (x + 0.14, y + 0.08, z + 0.07), (x + 0.14, y + 0.15, z + 0.27), (x - 0.14, y + 0.15, z + 0.27)], IVOIRE, (0, -1, 0.3)); R.prisme(x, y - 0.01, 0.035, 0.02, z + 0.074, z + 0.11, 4, OR, True)


def _montre(R, x, y, z, g, acc):
    R.bloc(x - 0.06, y - 0.05, x + 0.06, y + 0.07, z, z + 0.17, IVOIRE, 'hsoe')
    R.plan([(x - 0.02, y - 0.056, z), (x + 0.02, y - 0.056, z), (x + 0.02, y - 0.056, z + 0.17), (x - 0.02, y - 0.056, z + 0.17)], (40, 30, 26) if g % 2 else NUIT, (0, -1, 0))
    R.plan([(x - 0.032, y - 0.062, z + 0.07), (x + 0.032, y - 0.062, z + 0.07), (x + 0.032, y - 0.062, z + 0.134), (x - 0.032, y - 0.062, z + 0.134)], OR if g % 3 else (214, 216, 222), (0, -1, 0), 1.3)


def _flacon(R, x, y, z, g, acc):
    l, h = (0.07, 0.2) if g % 2 else (0.09, 0.14)
    R.bloc(x - l, y - 0.04, x + l, y + 0.04, z, z + h, AMBRE if g % 3 else (232, 200, 196), 'hsoe', 1.2); R.bloc(x - 0.03, y - 0.025, x + 0.03, y + 0.025, z + h, z + h + 0.06, mel(acc, NUIT, 0.3), 'hsoe')


def _malles(R, x, y, z, g, acc, miroir):
    s = -1 if miroir else 1; c = (CUIR, (112, 76, 44), (184, 140, 88))
    for k, (dx, l, p, z0, h) in enumerate(((0.0, 0.5, 0.17, 0.0, 0.46), (-0.06, 0.34, 0.14, 0.46, 0.3), (-0.1, 0.2, 0.11, 0.76, 0.2))[:2 + g % 2]):
        a = x + s * dx; R.bloc(a - l, y - p, a + l, y + p, z + z0, z + z0 + h, c[(k + g) % 3], 'hsoe')
        R.bloc(a - l - 0.005, y - p - 0.005, a + l + 0.005, y - p, z + z0 + h - 0.05, z + z0 + h, mel(c[(k + g) % 3], NUIT, 0.55), 's'); R.plan([(a - 0.035, y - p - 0.008, z + z0 + h - 0.13), (a + 0.035, y - p - 0.008, z + z0 + h - 0.13), (a + 0.035, y - p - 0.008, z + z0 + h - 0.05), (a - 0.035, y - p - 0.008, z + z0 + h - 0.05)], OR, (0, -1, 0), 1.2)


def _mannequin(R, x, y, z, robe, jupe=True):
    """Un buste de couture sur sa tige (avec sa jupe), ou le seul torse d'un chemisier sur un socle."""
    b = z + (0.25 if jupe else -0.72)
    if jupe: R.prisme(x, y, 0.02, 0.02, z, z + 0.5, 4, (150, 146, 138)); R.prisme(x, y, 0.3, 0.15, b, b + 0.72, 6, robe)
    R.prisme(x, y, 0.15, 0.2, b + 0.72, b + 1.14, 6, robe); R.prisme(x, y, 0.2, 0.06, b + 1.14, b + 1.25, 6, robe); R.prisme(x, y, 0.06, 0.05, b + 1.25, b + 1.36, 6, IVOIRE, True)


def etalage(R, b, bis, x0, x1, y0, z0, z1):
    """La niche d'une arcade à commerce, entre `x0` et `x1`, de `z0` à `z1`, derrière le plan du vitrage `y0` (repère du front : y vers l'intérieur)."""
    g = graine(b['nom']) + (5 if bis else 0); y1 = y0 + PROF; fond = soutenu(b['fond']); acc = b['lettres']; W = x1 - x0; genre = GENRES.get(b['metier'], 'ecrin')
    compo, miroir = composition(b['nom'], bis); socle = mel(fond, IVOIRE, 0.72) if sum(fond) < 330 else mel(fond, NUIT, 0.6); ym = y0 + PROF * 0.52
    R.plan([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], fond, (0, -1, 0))
    R.plan([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], mel(fond, NUIT, 0.55), (0, 0, 1)); R.plan([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], RAMPE, (0, 0, -1), 1.5)
    for xs, sg in ((x0, 1), (x1, -1)): R.plan([(xs, y0, z0), (xs, y1, z0), (xs, y1, z1), (xs, y0, z1)], mel(fond, NUIT, 0.3), (sg, 0, 0))
    cone = lambda x, l=0.34: R.plan([(max(x0, x - l), y1 - RETRAIT, z0), (min(x1, x + l), y1 - RETRAIT, z0), (x + 0.1, y1 - RETRAIT, z1), (x - 0.1, y1 - RETRAIT, z1)], mel(fond, CHAUD, 0.3), (0, -1, 0), 1.2)
    P = [((1 - f) if miroir else f, h) for f, h in POSES[compo]]
    if genre == 'mannequin':
        for i, (f, _) in enumerate(P[:2]): x = x0 + W * f; cone(x, 0.5); _mannequin(R, x, ym, z0, (NUIT, IVOIRE, mel(acc, NUIT, 0.4))[(g + i) % 3])
        return
    if genre == 'malle': x = x0 + W * (0.62 if miroir else 0.38); cone(x, 0.7); _malles(R, x, ym, z0, g, acc, miroir); return
    for i, (f, h) in enumerate(P):
        x = x0 + W * f; zt = z0 + h; cone(x); R.bloc(x - 0.19, y0 + 0.1, x + 0.19, y1 - 0.08, z0, zt, socle, 'hsoe')
        if genre == 'chemise': _mannequin(R, x, ym, zt, ((244, 242, 236), (176, 196, 222))[(g + i) % 2], False) if i == 0 else _ecrin(R, x, ym, zt, g + i, acc)
        elif genre == 'buste': (_ecrin if (g + i) % 3 == 0 else _buste)(R, x, ym, zt, g + i, acc)
        else: {'ecrin': _ecrin, 'montre': _montre, 'flacon': _flacon}[genre](R, x, ym, zt, g + i, acc)
