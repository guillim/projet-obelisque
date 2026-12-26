"""Ce qui ferme une rue au bord de l'aire (T386), à la place des bacs plantés : potelets de fonte sur les trottoirs, barrières de ville basses en
travers de la chaussée, une planche rouge et blanche sur trois. Aucune inscription."""
import math

from repere import Repere

METAL, PIED, ROUGE, BLANC, FONTE = (150, 156, 160), (70, 72, 74), (176, 40, 34), (232, 230, 222), (52, 46, 42)
PAS_POTELET, LARGE = 1.3, 2.4


def barriere(R, w, planche, trous=8):
    """Une barrière de `w` mètres centrée sur l'origine, le long de x."""
    h = w / 2 - 0.05
    for z0, z1 in ((0.2, 0.25), (1.0, 1.06)): R.bloc(-h, -0.025, h, 0.025, z0, z1, METAL, 'hsn')
    for x in (-h, h): R.bloc(x - 0.025, -0.03, x + 0.025, 0.03, 0, 1.06, METAL, 'sn')
    for x in (0.35 - h, h - 0.35): R.bloc(x - 0.03, -0.32, x + 0.03, 0.32, 0, 0.05, PIED, 'h')
    if planche:
        for k in range(6):
            for s in (-1, 1): R.plan([(-h + 2 * h * j / 6 + e, 0.035 * s, z) for j, e, z in ((k, 0, 0.62), (k + 1, 0, 0.62), (k + 1, 0, 0.86), (k, 0, 0.86))], ROUGE if k % 2 else BLANC, (0, s, 0))
    for k in range(1, trous):
        x = -h + 2 * h * k / trous
        for s in (-1, 1): R.plan([(x - 0.011, 0, 0.25), (x + 0.011, 0, 0.25), (x + 0.011, 0, 1.0), (x - 0.011, 0, 1.0)], METAL, (0, s, 0))


def potelet(m):
    """Potelet de fonte : fût et pomme. Un modèle à copies (T451) : au-delà de 40 m il n'est plus dessiné."""
    m.prisme(0, 0, 0.065, 0.05, 0, 0.88, 4, FONTE); m.prisme(0, 0, 0.08, 0.0, 0.88, 1.05, 4, FONTE)


def fermer(F, solide, route, a, b, poser, leger=False):
    """Ferme de `a` à `b` : `route(x, y)` dit si l'on est sur la chaussée ; `solide` comme celui du brouillon ; `poser(x, y)` : une copie de `potelet` ; `leger` (T453) : moins de barreaux, pour un lieu qui a beaucoup de bouts."""
    L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); P = lambda s: (a[0] + t[0] * s, a[1] + t[1] * s); m = max(1, round(L / 0.25)); rot = math.atan2(t[1], t[0])
    r = [bool(route(*P(L * (i + 0.5) / m))) for i in range(m)]; deb = 0
    for i in range(1, m + 1):
        if i < m and r[i] == r[deb]: continue
        s0, s1 = L * deb / m, L * i / m; l = s1 - s0
        if r[deb] and l > 0.8:
            n = max(1, round(l / LARGE))
            for k in range(n): x, y = P(s0 + l * (k + 0.5) / n); R = Repere(F, x, y, rot, solide); barriere(R, l / n, k % 3 == 1 or n == 1, 6 if leger else 8); R.solide(0, 0, l / n / 2, 0.05, 'zone-borne', 1.06)
        else:
            n = max(1, round(l / PAS_POTELET))
            for k in range(n + 1):
                x, y = P(s0 + 0.1 + (l - 0.2) * k / n); poser(x, y); solide(x, y, 0.07, 0.07, 'zone-potelet', 1.05)
        deb = i
