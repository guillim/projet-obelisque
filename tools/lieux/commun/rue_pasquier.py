"""Rue Pasquier, du bout de la rue des Mathurins au boulevard Haussmann (T710 ; docs/details-mathurins.md, « Rue Pasquier ») : le bout ouest du
lieu `mathurins`, devant le square Louis XVI. Tout est donné dans le repère du square, (u, v) en mètres : origine au milieu de la porte vers
`augustin`, u vers l'est, v vers le nord ; la façade est à u = 4,2 à 4,5, la grille à u = -7,65. D'après photos (Panoramax, 2024 et 2025) :
la longue devanture bleu nuit des huiles et soins, la maison blanche du maroquinier et sa bannière noire, la grille de fonte à fers de lance sur
son socle de pierre, le traiteur japonais et la brasserie rouge aux deux angles sud."""
import math

import boutiques as BO
import boutiques_boulevard  # noqa: F401  (le métier des huiles et ses pièces)
import enseignes_rue as ER
from boutiques import BLANC, NOIR, B
from enseignes_rue import E
from repere import Repere

G, CAP = (-231.5, 947.65), math.radians(14.2061)                                  # milieu de la porte ; cap du boulevard, comme l'aire d'`augustin`
FONTE, SOCLE, FER, LAMPE = (34, 46, 42), (206, 196, 176), (58, 50, 44), (255, 232, 176)
GRILLE, SUD, OUEST = -7.65, -78.2, -26.0                                         # la grille du square : son côté rue Pasquier, son côté rue des Mathurins, où nous cessons de la dessiner
BLEU = (24, 30, 58)
CARRE = (-60.0, -8.0, -77.5, 400.0)                                              # le square et ce qui est derrière, au boulevard : à `augustin`
FILE = (0.95, tuple(-9.5 - 7.4 * k for k in range(8)))                           # voitures garées le long de la façade, dans le sens de la rue (vers le sud)
CONSOLES = (-6.0, -30.0, -54.0)                                                  # lanternes en console de la façade
PORTES = ((50.2, 'cochere', 1.3, (26, 24, 28)), (66.0, 'grille', 0.8, None))     # rez-de-chaussée de la maison blanche : mètres depuis le boulevard

ER.RUE.update({
    'mt-hako': E('HAKOMIDI', (236, 226, 206), (196, 40, 44), 'baton', 0.22, 0.24, part=0.62), 'mt-serrurier': E('LE LOUIS XVI', (28, 38, 74), (240, 236, 224), 'baton', 0.2, 0.3, part=0.66),
    'mt-lancelot': E('LANCELOT', (20, 20, 22), BLANC, 'plume', 0.2, 0.4, part=0.7), 'mt-plaque-p': E('RUE PASQUIER', (24, 52, 128), BLANC, 'baton', 0.2, 0.2, part=0.6)})
ER.RUE.update({'mt-arome2': E('ATELIER DES MÉLANGES', BLEU, BLANC, 'baton', 0.18, 0.2, part=0.6), 'mt-arome3': E('SAVONS ET BOUGIES', (52, 70, 116), (246, 226, 178), 'plume', 0.18, 0.24, part=0.62)})
BO.BOUTIQUES.update({
    'mt-arome1': B('huiles', 'E', BLEU, 'arome', dr='dr-comete', cadre=(90, 104, 150), porte=0.2), 'mt-arome2': B('savon', 'P', BLEU, 'mt-arome2', cadre=(222, 226, 232), bas=0.75, porte=0.5, pieces=('flacons1', 'flacons2')),
    'mt-arome3': B('huiles', 'E', (52, 70, 116), 'mt-arome3', fond='f-boites', cadre=(196, 164, 104), bas=0.35, porte=0.85, pieces=('coffrets', 'pots', 'bocaux')),
    'mt-hako': B('tables', 'T', (232, 150, 124), 'mt-hako', 1, cadre=(236, 226, 206), porte=0.2), 'mt-hako2': B('tables', 'T', (232, 150, 124), 'mt-hako', 2, cadre=(236, 226, 206), porte=None),
    'mt-serrurier': B('brasserie', 'E', (150, 30, 30), 'mt-serrurier', store=(28, 38, 74), cadre=(196, 60, 50), bas=0.6, porte=0.3, terrasse=(0.75,)),
    'mt-serrurier2': B('brasserie', 'T', (150, 30, 30), 'mt-serrurier', 1, store=(28, 38, 74), cadre=(196, 60, 50), bas=0.6, porte=0.5)})


def jeu(u, v): c, s = math.cos(CAP), math.sin(CAP); return G[0] + u * c - v * s, G[1] + u * s + v * c


def uv(x, y): x, y, c, s = x - G[0], y - G[1], math.cos(CAP), math.sin(CAP); return x * c + y * s, y * c - x * s

# deux bordures coupées par le bord du relevé (x -245) : le trottoir sud du square, celui de la brasserie
COUPEES = [[[-245.104, 861.703], [-252.345, 858.849]], [[-226.795, 861.098], [-246.811, 853.287]]]

# repère du lieu : l'angle de 60 cm entre la façade de la rue de l'Arcade et celle d'ici, trop court pour une maison ; le ciel passait au travers
PAN = ((4.94, 160.18), (4.85, 159.59)); PIERRE = (224, 206, 172)

def trier(d):
    """Le relevé sans ce que dessine `augustin` : le square, sa chapelle, ses arbres, et l'autre côté du boulevard. Les bordures
    coupées au bord du relevé se prolongent (`COUPEES`) : sans elles la chaussée prenait tout le square."""
    u0, u1, v0, v1 = CARRE; la = lambda p: u0 < p[0] < u1 and v0 < p[1] < v1 or p[1] > 0.5
    def dehors(o):
        q = o.get('p') or (o.get('s') or [None])[0]
        if o.get('s'): n = len(o['s']); q = [sum(p[0] for p in o['s']) / n, sum(p[1] for p in o['s']) / n]
        return q is None or not la(uv(*q))
    d = {**d, 'ville': {**d['ville'], 'bordures': d['ville']['bordures'] + [{'l': b} for b in COUPEES]}}
    return {k: [o for o in v if dehors(o)] if k in ('batiments', 'arbres', 'pelouses', 'massifs', 'bancs', 'jeux') else v for k, v in d.items()}


def grille(B_, a, b, h=1.55):
    """La grille du square : socle de pierre, barreaux à fers de lance tous les 30 cm, trois lisses, un montant à boule tous les 4,8 m."""
    R = Repere(B_.F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), B_.solide); L = math.dist(a, b)
    for s in (-1, 1): R.plan([(0, 0.16 * s, 0), (L, 0.16 * s, 0), (L, 0.16 * s, 0.26), (0, 0.16 * s, 0.26)], SOCLE, (0, s, 0))
    R.plan([(0, -0.16, 0.26), (L, -0.16, 0.26), (L, 0.16, 0.26), (0, 0.16, 0.26)], SOCLE, (0, 0, 1))
    for z in (0.36, h - 0.42, h - 0.18):
        for s in (-1, 1): R.plan([(0, 0.02 * s, z), (L, 0.02 * s, z), (L, 0.02 * s, z + 0.045), (0, 0.02 * s, z + 0.045)], FONTE, (0, s, 0))
    m = max(1, round(L / 0.3))
    for k in range(m):
        x = L * (k + 0.5) / m; n = (0, 1 if k % 2 else -1, 0); R.plan([(x - 0.014, 0, 0.26), (x + 0.014, 0, 0.26), (x + 0.014, 0, h - 0.02), (x - 0.014, 0, h - 0.02)], FONTE, n)
        R.plan([(x - 0.045, 0, h - 0.02), (x, 0, h - 0.06), (x + 0.045, 0, h - 0.02), (x, 0, h + 0.13)], FONTE, n)
    p = max(1, round(L / 4.8))
    for k in range(p + 1): x = L * k / p; R.prisme(x, 0, 0.055, 0.055, 0.0, h + 0.12, 4, FONTE); R.prisme(x, 0, 0.09, 0.02, h + 0.12, h + 0.3, 4, FONTE, True)
    k = max(1, round(L / 0.3)); B_.barres += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k + 1)]


def meubler(B_):
    """La grille, le pan coupé de la rue de l'Arcade, les lanternes de la façade."""
    q = lambda u, v: B_.rl.lieu(*jeu(u, v))
    grille(B_, q(GRILLE, -4.2), q(GRILLE, SUD)); grille(B_, q(GRILLE, SUD), q(OUEST, SUD))
    R = Repere(B_.F, *PAN[0], math.atan2(PAN[1][1] - PAN[0][1], PAN[1][0] - PAN[0][0])); L = math.dist(*PAN); R.plan([(0, 0, 0), (L, 0, 0), (L, 0, 23.0), (0, 0, 23.0)], PIERRE, (0, -1, 0))
    for v in CONSOLES:
        x, y = q(4.18 + (0.35 * -v / 72.0), v); a = q(3.0, v); R = Repere(B_.F, x, y, math.atan2(a[1] - y, a[0] - x)); z = 6.9
        R.bloc(0.0, -0.07, 0.05, 0.07, z - 0.5, z + 0.12, FER, 'hbsnoe'); R.bloc(0.05, -0.025, 1.0, 0.025, z, z + 0.05, FER, 'hbsn')
        R.bloc(0.72, -0.17, 1.06, 0.17, z - 0.5, z - 0.08, LAMPE, 'bsnoe'); R.bloc(0.68, -0.21, 1.1, 0.21, z - 0.08, z - 0.02, FER, 'hbsnoe')


def garees(B_):
    u, vs = FILE; a, b = B_.rl.lieu(*jeu(u, 0.0)), B_.rl.lieu(*jeu(u, -1.0)); h = math.atan2(b[1] - a[1], b[0] - a[0])
    return [(*B_.rl.lieu(*jeu(u, v)), h) for v in vs]
