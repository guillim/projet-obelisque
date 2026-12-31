"""T654 (B971) : une impasse privée vue de la rue, où l'on n'entre pas. `chaine` : potelets et chaîne pendante à la place de la
barrière de ville (`style.chaines` : [[x, y, demi-longueur]], un point de l'entrée) ; pièce `impasse` : { `autos` [[x, y, cap en degrés, [r, v, b]]],
`pignon` { `a`, `b`, `haut` } }, des voitures en volumes simples (elles ne sont pas de la flotte : personne ne les atteint) et un pignon
aveugle enduit de blanc au fond. Tout est dans le repère du lieu, sur le maillage du mobilier : aucun appel de dessin de plus."""
import math
from repere import Repere

FER = (44, 46, 48)
PNEU = (22, 22, 24)
VITRE = (52, 62, 74)


def chaine(R, L, poteau, pas=1.6):
    """Le long de x, de 0 à L : un potelet de la ville tous les `pas` (`poteau(x, y)`, dans le repère du lieu), trois maillons droits par
    travée, vus des deux côtés ; un solide bas sur toute la longueur."""
    k = max(1, round(L / pas)); p = L / k; z = lambda t: 0.8 - 1.0 * t * (1 - t)
    for i in range(k + 1): poteau(*R.p(i * p, 0))
    for i in range(k):
        for j in range(3):
            a, b = j / 3, (j + 1) / 3
            for s in (-1, 1): R.plan([(i * p + a * p, s * 0.012, z(a)), (i * p + b * p, s * 0.012, z(b)), (i * p + b * p, s * 0.012, z(b) + 0.05), (i * p + a * p, s * 0.012, z(a) + 0.05)], FER, (0, s, 0))
    R.solide(L / 2, 0, L / 2, 0.1, 'zone-borne', 1.0)


def auto(R, c):
    """Voiture garée le long de x, centrée : caisse, bas de caisse, pavillon à quatre vitres penchées, roues, tache sombre au sol."""
    R.plan([(-2.25, -0.98, 0.02), (2.25, -0.98, 0.02), (2.25, 0.98, 0.02), (-2.25, 0.98, 0.02)], (26, 26, 28), (0, 0, 1))
    R.bloc(-2.05, -0.84, 2.05, 0.84, 0.3, 0.92, c, 'hsnoe'); R.bloc(-2.0, -0.8, 2.0, 0.8, 0.16, 0.3, PNEU, 'snoe')
    b = [(-1.4, -0.8), (1.15, -0.8), (1.15, 0.8), (-1.4, 0.8)]; h = [(-0.85, -0.66), (0.6, -0.66), (0.6, 0.66), (-0.85, 0.66)]
    for i in range(4):
        j = (i + 1) % 4; nx, ny = b[j][1] - b[i][1], b[i][0] - b[j][0]; l = math.hypot(nx, ny)
        R.plan([(*b[i], 0.92), (*b[j], 0.92), (*h[j], 1.46), (*h[i], 1.46)], VITRE, (nx / l, ny / l, 0.3))
    R.plan([(*q, 1.46) for q in h], tuple(int(v * 0.92) for v in c), (0, 0, 1))
    for x in (-1.35, 1.3):
        for s in (-1, 1): R.bloc(x - 0.32, s * 0.86 - 0.05, x + 0.32, s * 0.86 + 0.05, 0.0, 0.62, PNEU, 'snoe')


def pignon(R, L, h, c=(236, 233, 224)):
    """Pignon aveugle le long de x, tourné vers +y : enduit blanc, soubassement gris, couvertine, trois coulures plus sombres."""
    R.plan([(0, 0, 1.1), (L, 0, 1.1), (L, 0, h), (0, 0, h)], c, (0, 1, 0)); R.plan([(0, 0.04, 0.02), (L, 0.04, 0.02), (L, 0.04, 1.1), (0, 0.04, 1.1)], (168, 164, 156), (0, 1, 0))
    R.bloc(-0.1, -0.3, L + 0.1, 0.12, h, h + 0.18, (150, 150, 150), 'hsnoe')
    for x, w, k in ((L * 0.22, 0.5, 0.94), (L * 0.63, 0.8, 0.96), (L * 0.86, 0.35, 0.93)): R.plan([(x, 0.02, h * 0.45), (x + w, 0.02, h * 0.45), (x + w, 0.02, h), (x, 0.02, h)], tuple(int(v * k) for v in c), (0, 1, 0))


def poser(S, q):
    for x, y, cap, c in q.get('autos', []): auto(Repere(S.F, x, y, math.radians(cap), S.solide), tuple(c))
    g = q.get('pignon')
    if g: pignon(Repere(S.F, *g['a'], math.atan2(g['b'][1] - g['a'][1], g['b'][0] - g['a'][0]), S.solide), math.dist(g['a'], g['b']), g['haut'])
