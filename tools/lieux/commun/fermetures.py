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


# T626 : la barrière en copies à niveaux de distance. Une seule largeur ; la copie est grossie de 0,85 à 1,12, le reste du tronçon se rattrape en biais
LARGE_COPIE, GROS, JOUR, COURT = 2.2, (0.85, 1.12), 0.2, 1.6
NIVEAUX_BARRIERE = [['', 110]]


def barriere_copie(m):
    """Un seul modèle, 62 triangles, plus rien à 110 m (chaque niveau de plus est un appel de dessin) : lisse basse et quatre barreaux en simples faces."""
    R = Repere(m, 0.0, 0.0, 0.0); h = LARGE_COPIE / 2 - 0.05
    R.bloc(-h, -0.025, h, 0.025, 1.0, 1.06, METAL, 'hsn')
    for x in (-h, h): R.bloc(x - 0.025, -0.03, x + 0.025, 0.03, 0, 1.06, METAL, 'sn')
    for x in (0.35 - h, h - 0.35): R.bloc(x - 0.03, -0.32, x + 0.03, 0.32, 0, 0.05, PIED, 'h')
    for s in (-1, 1):
        R.plan([(-h, 0, 0.2), (h, 0, 0.2), (h, 0, 0.25), (-h, 0, 0.25)], METAL, (0, s, 0))
        for k in range(6): R.plan([(-h + 2 * h * j / 6, 0.035 * s, z) for j, z in ((k, 0.62), (k + 1, 0.62), (k + 1, 0.86), (k, 0.86))], ROUGE if k % 2 else BLANC, (0, s, 0))
        for k in range(1, 5): x = -h + 2 * h * k / 5; R.plan([(x - 0.011, 0, 0.25), (x + 0.011, 0, 0.25), (x + 0.011, 0, 1.0), (x - 0.011, 0, 1.0)], METAL, (0, s, 0))


def fermer(F, solide, route, a, b, poser, leger=False, copie=None):
    """Ferme de `a` à `b` : `route(x, y)` dit si l'on est sur la chaussée ; `solide` comme celui du brouillon ; `poser(x, y)` : une copie de `potelet` ; `leger` (T453) : moins de barreaux, pour un lieu qui a beaucoup de bouts.
    T626, `copie(x, y, cap, gros)` : les barrières ne sont plus cuites dans `F` mais posées en copies de `barriere_copie` ; un bout de chaussée de moins de `COURT` mètres reçoit des potelets."""
    L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); P = lambda s: (a[0] + t[0] * s, a[1] + t[1] * s); m = max(1, round(L / 0.25)); rot = math.atan2(t[1], t[0])
    r = [bool(route(*P(L * (i + 0.5) / m))) for i in range(m)]; deb = 0
    for i in range(1, m + 1):
        if i < m and r[i] == r[deb]: continue
        s0, s1 = L * deb / m, L * i / m; l = s1 - s0
        if copie and r[deb] and l >= COURT:
            n = math.ceil(l / (LARGE_COPIE * GROS[1] + JOUR)); w = l / n; g = min(GROS[1], max(GROS[0], w / LARGE_COPIE)); biais = math.acos(min(1.0, w / (LARGE_COPIE * g)))
            for k in range(n):
                x, y = P(s0 + w * (k + 0.5)); c = rot + biais * (1 if k % 2 else -1); copie(x, y, c, g); Repere(F, x, y, c, solide).solide(0, 0, LARGE_COPIE * g / 2, 0.05, 'zone-borne', 1.06)
        elif r[deb] and l > 0.8 and not copie:
            n = max(1, round(l / LARGE))
            for k in range(n): x, y = P(s0 + l * (k + 0.5) / n); R = Repere(F, x, y, rot, solide); barriere(R, l / n, k % 3 == 1 or n == 1, 6 if leger else 8); R.solide(0, 0, l / n / 2, 0.05, 'zone-borne', 1.06)
        else:
            n = max(1, round(l / PAS_POTELET))
            for k in range(n + 1):
                x, y = P(s0 + 0.1 + (l - 0.2) * k / n); poser(x, y); solide(x, y, 0.07, 0.07, 'zone-potelet', 1.05)
        deb = i
