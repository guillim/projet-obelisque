"""Le coin nord-est de la place de la Madeleine et la rue de Sèze qui en part (T709). Relevé (docs/details-vignon.md) : le front nord est de la place est à
y 672,7, dix mètres derrière la façade droite que la place dessinait ; la rue de Sèze sort entre lui et l'angle du front est (64,5 ; 662,6). La dernière maison
du front nord recule donc à sa place, de x 38,7 (limite de deux maisons des deux côtés) à la rue. Passé la porte (x 64,5), ce que la place montre de la rue
tant que `vignon` n'est pas là : ses maisons, ses trottoirs, ses commerces en aplats (`aplats.py`), rangés dans la coupe de l'annexe `vignon`. T715 : ses maisons blondes et grises
ont le dessin de l'atlas de la place au même rythme de fenêtres, et leurs balcons filants, corniches et refends (`etages`) : la rue ne change plus de visage à l'ouverture."""
import math

import facades as FC
from zones_outils import VERS_SOLEIL

X0, FOND, PORTE, COIN = 38.7, 672.6, 64.5, 662.6                                   # coin de la maison en avancée, front du fond, plan de la porte, angle du front est
TROT_X, TROT_N, TROT_S = 44.0, 669.1, 665.8                                       # bordures : le long de l'avancée, au nord, au sud
FEUILLE_X, BOUT = 82.0, 160.0                                                      # la feuille de sol est peinte jusque-là ; au-delà elle se relit en miroir
MAISONS = {30: [(0.0, 10.6, 23.0, 2)], 31: [(0.0, 9.8, 19.9, 1)], 32: [(0.0, 24.9, 23.0, 0)], 33: [(0.0, 10.8, 19.9, 0), (10.8, 22.8, 19.9, 1), (22.8, 39.5, 19.9, 0)],
           34: [(0.0, 24.4, 19.9, 2)], 35: [(0.0, 12.1, 23.0, 0)], 36: [(0.0, 34.4, 23.0, 2)], 37: [(0.0, 20.0, 23.0, 1)], 38: [(0.0, 14.0, 19.9, 0)], 39: [(0.0, 14.0, 23.0, 2)],
           40: [(0.0, 12.0, 19.9, 2)], 41: [(0.0, 12.0, 23.0, 1)], 42: [(0.0, 30.0, 23.0, 1)], 43: [(0.0, 3.9, 23.0, 2)]}


PROCHES = (32, 33, 35, 36, 38, 39, 43)                                               # les fronts qu'on voit de la place, à moins de 65 m de la porte


def fronts():
    """[(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes)], au format de `zones_royale.construire`."""
    return [(X0, FOND, X0, 662.0, 1, 0, 'N', 1, 30, (0, 1)), (X0, FOND, 48.5, FOND, 0, -1, 'N', 2, 31, (0, 0)), (48.5, FOND, 73.4, FOND, 0, -1, 'N', 1, 32, (0, 1)),
            (86.2, 672.65, 125.7, 672.65, 0, -1, 'N', 1, 33, (0, 0)), (135.6, 672.7, BOUT, 672.7, 0, -1, 'N', 0, 34, (0, 0)),
            (PORTE, COIN, 76.6, COIN, 0, 1, 'N', 1, 35, (1, 1)), (92.6, 662.8, 127.0, 662.8, 0, 1, 'N', 1, 36, (0, 0)), (140.0, 663.0, BOUT, 663.0, 0, 1, 'N', 0, 37, (0, 0)),
            (BOUT, 652.0, BOUT, 682.0, -1, 0, 'N', 0, 42, (0, 0)),
            *(face(a, b, *q) for a, b, *q in (((86.2, 672.65), (82.27, 686.09), 1, 38), ((89.9, 659.6), (93.81, 646.16), 1, 39), ((92.6, 662.8), (89.9, 659.6), 1, 43), ((135.6, 672.7), (133.09, 684.43), 0, 40), ((140.0, 663.0), (142.5, 651.26), 0, 41)))]


def face(a, b, relief, graine):
    """Un pan en biais dont la normale regarde vers la place (x décroissant)."""
    l = math.dist(a, b); nx, ny = (b[1] - a[1]) / l, -(b[0] - a[0]) / l; s = -1 if nx > 0 else 1; return (*a, *b, nx * s, ny * s, 'N', relief, graine, (0, 0))


def etages(FA):
    """T715 : les balcons filants que `vignon` donne à ces maisons (hauteurs relevées sur son paquet), dalle et garde-corps de l'atlas : six triangles chacun."""
    for x0, y0, x1, y1, nx, ny, _, _, graine, _ in fronts():
        if graine not in PROCHES: continue
        L = math.dist((x0, y0), (x1, y1)); p = lambda s, d, z: (x0 + (x1 - x0) * s / L + nx * d, y0 + (y1 - y0) * s / L + ny * d, z); M = FA.soleil if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > FC.DOS else FA.dos
        for sa, sb, h, d in MAISONS[graine]:
            for z in (7.4,) if d == 1 else (7.4, 16.3 if h > 21 else 13.3):
                a, b, av = sa + 0.06, sb - 0.06, 0.66 if z < 8 else 0.55
                FA.P.plan([p(a, av, z - 0.16), p(b, av, z - 0.16), p(b, av, z + 0.07), p(a, av, z + 0.07)], FC.PIERRE_C, (nx, ny, 0)); FA.P.plan([p(a, 0, z - 0.16), p(b, 0, z - 0.16), p(b, av, z - 0.16), p(a, av, z - 0.16)], FC.PIERRE, (0, 0, -1))
                M.face([p(a, av - 0.03, z + 0.07), p(b, av - 0.03, z + 0.07), p(b, av - 0.03, z + 1.05), p(a, av - 0.03, z + 1.05)], (nx, ny, 0), uv=[(u / FC.A.AL, (FC.A.Z_FER + v) / FC.A.AH) for u, v in ((0, 0.02), (b - a, 0.02), (b - a, 0.97), (0, 0.97))])


def pieds():
    """Les fronts de pierre du bout fermé : `aplats.rez` y pose des croisées."""
    return [q[:6] for q in fronts() if q[8] in (32, 33, 35, 36, 38, 39, 43)]


# les enseignes lues de la barrière, ajoutées à la feuille des boutiques de la place : (clef de `vignon`, largeur)
ENSEIGNES = (('europe', 12.0), ('oyshana-v', 16.0))                                      # les autres sont à 28 m et plus derrière la barrière : 16 rangs de feuille de trop pour le carrefour
PIECES = ('f-nuit', 'f-prune', 'volute')                                             # et les fonds et objets de leurs vitrines que la place n'avait pas


def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# trottoirs de la place : devant l'avancée, sur son flanc, au pied du front du fond, et l'angle abattu du trottoir est
TROTTOIRS = [rect(X0, 662.0, TROT_X, TROT_N), rect(X0, TROT_N, PORTE, FOND), [(59.0, 658.0), (PORTE, 658.0), (PORTE, TROT_S), (60.4, TROT_S), (59.0, 664.4)]]
ARETES = [(TROT_X, 658.0, TROT_X, TROT_N, 1, 0), (TROT_X, TROT_N, PORTE, TROT_N, 0, -1), (59.0, 658.0, 59.0, 664.4, -1, 0), (59.0, 664.4, 60.4, TROT_S, -math.sqrt(0.5), math.sqrt(0.5)), (60.4, TROT_S, PORTE, TROT_S, 0, 1)]
# passé la porte : (x0, x1) des trottoirs nord et sud, coupés aux deux rues qui croisent
NORD, SUD = ((PORTE, 75.4), (83.6, 126.2), (133.0, BOUT)), ((PORTE, 78.4), (87.4, 128.6), (136.0, BOUT))


def ajouter(FACADES, MAISONS_NORD):
    MAISONS_NORD.update(MAISONS); FACADES += fronts()


def peindre(Fe, dans, dalle, enrobe):
    """La rue sur la feuille de sol, de la porte à `FEUILLE_X`."""
    m = dans(rect(PORTE, 654.0, FEUILLE_X, 676.0)); Fe.rgb[m] = enrobe; Fe.masque[m] = (0, 0, 255, 0)
    for y0, y1 in ((TROT_N, 676.0), (654.0, TROT_S)): m = dans(rect(PORTE, y0, FEUILLE_X, y1)); Fe.rgb[m] = dalle; Fe.masque[m] = (0, 255, 0, 0)


def sol(lue, poly_z):
    """Chaussée du coin et rue passé la porte : `lue(points, z, lecture)`."""
    lue(rect(X0, 658.0, PORTE, FOND), 0.0, lambda x, y: (x, y))
    l = FEUILLE_X - PORTE; miroir = lambda x: PORTE + abs(((x - PORTE) + l) % (2 * l) - l); L = [PORTE + l * k for k in range(1 + math.ceil((BOUT - PORTE) / l))]
    for a, b in zip(L, L[1:]):
        b = min(b, BOUT); lire = lambda x, y, a=a, b=b, ua=miroir(a), ub=miroir(b): (ua + (ub - ua) * (x - a) / (b - a), y)
        lue(rect(a, TROT_S - 0.2, b, TROT_N + 0.2), 0.0, lire)
        for rues, y0, y1 in ((NORD, TROT_N, FOND), (SUD, COIN, TROT_S)):
            for r0, r1 in rues:
                if min(b, r1) - max(a, r0) > 0.05: lue(rect(max(a, r0), y0, min(b, r1), y1), poly_z, lire)
    # les rues qui croisent, jusqu'où l'on en voit : leur enrobé relit une bande de celui de la rue
    for (x0, x1), y0, y1 in (((66.0, 92.0), TROT_N + 0.2, 688.0), ((72.0, 98.0), 644.0, TROT_S - 0.2), ((120.0, 140.0), TROT_N + 0.2, 686.0), ((124.0, 146.0), 650.0, TROT_S - 0.2)):
        lue(rect(x0, y0, x1, y1), 0.0, lambda x, y, x0=x0, y0=y0, y1=y1: (PORTE + 1.0 + (x - x0) * 0.6, 666.2 + 2.6 * (y - y0) / (y1 - y0)))
