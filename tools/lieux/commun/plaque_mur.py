"""T710, suites (B1012) : la plaque discrète d'un bureau sans vitrine, à côté de la porte de son immeuble. Pièce `plaques` : { `liste`
[[x, y, cap en degrés, teinte]] }, le point au nu du mur, le cap du mur parcouru la rue à sa gauche. La plaque reste lisse : à la distance
du jeu rien ne s'y lirait, et le nom d'un bureau n'y est pas à sa place. Sur le maillage du mobilier : aucun appel de dessin de plus."""
import math
from repere import Repere

# (champ, cadre) : laiton, émail blanc
TEINTES = {'laiton': ((176, 142, 74), (104, 80, 38)), 'blanc': ((234, 235, 232), (92, 96, 104))}
LARGE, HAUT, BAS = 0.5, 0.36, 1.42


def plaque(R, teinte):
    """Une plaque de 50 × 36 cm en saillie de 3 cm, cadre plus sombre, quatre vis ; dessous, l'interphone de l'immeuble."""
    champ, cadre = TEINTES[teinte]; a, h = LARGE / 2, BAS + HAUT; face = lambda x0, x1, z0, z1, y, c: R.plan([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], c, (0, 1, 0))
    R.bloc(-a, -0.02, a, 0.03, BAS, h, cadre, 'hnoe'); face(-a + 0.025, a - 0.025, BAS + 0.025, h - 0.025, 0.034, champ)
    for x in (-a + 0.05, a - 0.05):
        for z in (BAS + 0.05, h - 0.05): face(x - 0.01, x + 0.01, z - 0.01, z + 0.01, 0.038, cadre)
    R.bloc(-0.07, -0.02, 0.07, 0.025, BAS - 0.34, BAS - 0.1, (150, 152, 154), 'hnoe'); face(-0.04, 0.04, BAS - 0.19, BAS - 0.13, 0.029, (40, 42, 46))


def poser(S, q):
    for x, y, cap, teinte in q['liste']: plaque(Repere(S.F, x, y, math.radians(cap)), teinte)
