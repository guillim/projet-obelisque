"""T777 (docs/lieux/devantures-hd.md, « Les vêtements ») : le dedans des boutiques de vêtements (femme, homme, enfant, maille, lingerie, couture), téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Trois choses le déclinent sans toucher au métier : les panneaux du mur du fond, choisis par leur nom (`PANNEAUX`),
la couleur des murs, du sol et des meubles (`salle`), et les pièces posées. Mannequins sans visage, toujours habillés ; les tailles d'enfant sont des bustes de couture sans tête."""
import math, random

import numpy as np

import etalages_pres as E
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, lin
from etalages_pres import SOL, feuille, mot, teinte

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'vetements', 8.4, 3.0, 2.95, 0.56, (1.1, 1.0, 0.88)      # la boutique modèle
LAMPES = [(s, -0.25, 2.6, 0.9) for s in (0.9, 2.5, 4.1, 5.7, 7.4)] + [(s, -1.5, 2.6, 1.2) for s in (1.4, 3.4, 5.4, 7.2)] + [(s, -2.35, 2.7, 0.9) for s in (0.8, 2.6, 4.4, 6.2, 7.8)]
PANNEAUX, PAN = ('niches', 'robes', 'chemises', 'costumes', 'couleurs'), 1.656       # les panneaux peints du mur du fond ; leur largeur (m)
MUR = PAN * len(PANNEAUX)
VITRINE, TABLE, COMPTOIR = 0.36, SOL + 0.76, SOL + 0.98                             # dessus de l'estrade de la vitrine, de la table et du comptoir, en `z` de la façade
RAYURE = 9                                                                          # pas de la marinière, en texels (7 cm les cinq)


# T749 : un intérieur à part les reprend dans son propre atlas (`{**MATIERES, …}`, `{**COULEURS, …}`, puis `peindre(A)`) ; il peut ôter les tissus que ses pièces ne portent pas
MATIERES = {
    'chene': ((176, 132, 88), 'bois', 0.2, 0.6, 0.0, 4), 'mur': ((226, 219, 206), 'peint', 0.03, 0.9, 0.0, 10), 'laiton': ((190, 150, 92), 'brosse', 0.12, 0.34, 0.65, 3),
    'coton': ((236, 234, 228), 'toile', 0.05, 0.95, 0.0, 7), 'maille': ((206, 184, 152), 'tresse', 0.1, 0.95, 0.0, 5), 'denim': ((62, 84, 120), 'toile', 0.2, 0.9, 0.0, 6),
    'drap': ((58, 62, 74), 'toile', 0.12, 0.9, 0.0, 8), 'raye': ((240, 236, 226), 'toile', 0.05, 0.95, 0.0, 9), 'bayadere': ((52, 74, 84), 'toile', 0.06, 0.9, 0.0, 11)}
COULEURS = {
    'lumiere': (255, 246, 230), 'c-noir': (36, 34, 38), 'c-ivoire': (224, 212, 194, 0.55), 'c-blanc': (240, 238, 232), 'c-camel': (186, 136, 84), 'c-marine': (38, 50, 84), 'c-bordeaux': (122, 32, 48), 'c-sauge': (136, 152, 122),
    'c-corail': (230, 98, 78), 'c-moutarde': (216, 160, 50), 'c-ciel': (142, 180, 210), 'c-rose': (226, 164, 168), 'c-vert': (40, 86, 70), 'c-gris': (132, 134, 140), 'c-kraft': (194, 156, 110), 'c-cuir': (122, 70, 42, 0.4),
    'c-nuit': (46, 58, 62), 'c-noyer': (88, 58, 40, 0.55), 'c-canard': (30, 118, 130), 'c-sable': (206, 190, 164), 'c-terre': (170, 88, 62), 'c-semelle': (222, 214, 198), 'c-lilas': (168, 150, 196), 'c-laque': (242, 240, 234, 0.3)}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, (704, 608), 256, ((512, 256, 704, 608),)); peindre(A); return A


# ---------------------------------------------------------------- les images : tissus imprimés, mur du fond, glace, écriteau
def _bande(A, nom, dessin):
    """Multiplie une bande de tissu par un motif : `dessin(x, y)` rend des couleurs (0-255) ; la hauteur reste la lumière."""
    if nom not in A.mat: return
    y = int(A.mat[nom][2]); X, Y = np.meshgrid(np.arange(512), np.arange(RANG)); A.atlas[y:y + RANG, :512] *= dessin(X, Y)
def _raye(X, Y): return np.where((X % RAYURE < 3)[..., None], lin((62, 72, 108)) / lin((240, 236, 226)), 1.0)
def _bayadere(X, Y):
    """Des rayures inégales et assourdies sur fond vert canard. La hauteur d'une bande est la lumière : un motif ne peut y varier que dans la longueur, un semis de fleurs s'y étirerait."""
    c = np.ones((*X.shape, 3)); f = lin((52, 74, 84)); x = X % 32
    for a, b, v in ((4, 6, (226, 208, 178)), (11, 15, (150, 84, 66)), (17, 18, (226, 208, 178)), (23, 25, (120, 146, 138))): c = np.where(((x >= a) & (x < b))[..., None], lin(v) / f, c)
    return c
def _drap(X, Y): return np.where((X % 16 < 1)[..., None], 1.55, 1.0)


def _rideau(p, x0, x1, y0, y1, e, c, R, epaule=0.05):
    """Un vêtement pendu vu par la tranche, ou un pan d'étoffe : épaule arrondie, plis verticaux, ourlet de travers."""
    z, X, Y = p._zone(x0, x1, y0, y1)
    if X is None: return
    u = (X - x0) / (x1 - x0); a, b = R.uniform(0, 6), R.uniform(-0.03, 0.03); haut = y1 - epaule * (abs(u - 0.5) * 2) ** 2; t = (y1 - Y) / max(0.01, y1 - y0)
    rel = e + 0.03 * np.sqrt(np.maximum(0, 1 - (2 * u - 1) ** 2)) + 0.012 * np.sin(u * 9 + a + 1.5 * t) * np.clip(t * 2, 0, 1); m = (Y < haut) & (Y > y0 + b * u + 0.01 * np.sin(u * 7 + a)); p._poser(z, m, rel, c)
def _pendus(p, x0, x1, y, longueurs, couleurs, R, pas=(0.04, 0.066), e=0.1):
    """Une tringle garnie : chaque vêtement a sa largeur, sa longueur et sa teinte ; quelques vides et cintres nus."""
    p.boite(x0, x1, y + 0.05, y + 0.068, e + 0.08, (186, 160, 112)); x = x0 + 0.03; c = R.choice(couleurs); n = 0
    while x < x1 - 0.06:
        if n <= 0: c, n, l = R.choice(couleurs), R.randint(1, 4), R.uniform(*longueurs)
        w = R.uniform(*pas); p.boite(x + w / 2 - 0.004, x + w / 2 + 0.004, y, y + 0.06, e + 0.05, (150, 140, 124)); _rideau(p, x, x + w * 1.12, y - l + R.uniform(-0.02, 0.02), y, e + R.uniform(0, 0.02), teinte(R, c, 0.1), R); x += w + (R.uniform(0.03, 0.09) if R.random() < 0.08 else 0); n -= 1
def _pile(p, x, w, y, n, couleurs, R, h=(0.026, 0.042), e=0.1, col=False):
    """Des pièces pliées l'une sur l'autre : pli rond devant, jamais tout à fait d'aplomb ; `col` : des chemises, leur col clair au-dessus."""
    for i in range(n):
        q, a, b = R.uniform(*h), R.uniform(-0.012, 0.012), R.uniform(-0.012, 0.006); z, X, Y = p._zone(x + a, x + w + a + b, y, y + q)
        if X is None: return y
        v = np.clip(1 - ((Y - y - q * 0.48) / (q * 0.52)) ** 2, 0, 1); p._poser(z, np.ones(X.shape, bool), e + 0.5 * q * np.sqrt(v) - 0.01 * abs(2 * (X - x) / w - 1) ** 6, teinte(R, R.choice(couleurs), 0.08)); y += q
    if col: p.boule(x + w / 2, y + 0.004, w * 0.25, 0.018, e + 0.01, teinte(R, couleurs[0], 0.04)); p.boite(x + w / 2 - 0.012, x + w / 2 + 0.012, y - 0.012, y + 0.006, e + 0.05, (90, 80, 76))
    return y
def _sac(p, x, y, l, h, c, e=0.08):
    """Un sac de cuir : corps trapu, rabat, anse, fermoir."""
    z, X, Y = p._zone(x - l / 2 - 0.02, x + l / 2 + 0.02, y, y + h * 1.8); w = l / 2 * (1.06 - 0.16 * (Y - y) / h); r = np.hypot((X - x) / (l * 0.3), (Y - y - h * 0.95) / (h * 0.62))
    p._poser(z, (r > 0.84) & (r < 1.04) & (Y > y + h * 0.9), np.full(X.shape, e), teinte(random.Random(3), c, 0.02)); p._poser(z, (abs(X - x) < w) & (Y < y + h), e + 0.03 * (1 - ((X - x) / w) ** 2), c)
    p.boite(x - l * 0.42, x + l * 0.42, y + h * 0.5, y + h * 0.98, e + 0.04, tuple(v * 0.86 for v in c)); p.boite(x - 0.012, x + 0.012, y + h * 0.42, y + h * 0.56, e + 0.055, (226, 190, 110))
def _soulier(p, x, y, l, c, e=0.08, talon=0.0):
    p.boule(x + l * 0.16, y + 0.022 + talon * 0.3, l * 0.36, 0.022, e, c, -talon * 3); p.boule(x - l * 0.24, y + 0.036 + talon * 0.6, l * 0.25, 0.034, e, c); p.boite(x - l * 0.45, x - l * 0.2 - talon, y, y + 0.02 + talon, e, tuple(v * 0.5 for v in c))
def _boite(p, x, y, l, h, c, e=0.08): p.boite(x, x + l, y, y + h, e, c); p.boite(x - 0.006, x + l + 0.006, y + h * 0.7, y + h, e + 0.02, tuple(v * 0.92 for v in c)); p.boite(x + l * 0.36, x + l * 0.64, y + h * 0.25, y + h * 0.5, e + 0.012, (236, 228, 210))
def _meuble(p, x0, cote, fond, corniche=None):
    """Un meuble encastré du sol au plafond : fond, montants, plinthe, corniche ; le mur n'est jamais vu autour, sa couleur est donc libre à l'adresse."""
    p.boite(x0, x0 + PAN, 0, HAUT - SOL, 0.0, fond); [p.boite(x, x + 0.045, 0, 2.85, 0.32, cote) for x in (x0, x0 + PAN - 0.045)]; p.boite(x0, x0 + PAN, 0, 0.09, 0.3, tuple(v * 0.7 for v in cote)); p.boite(x0, x0 + PAN, 2.6, 2.85, 0.32, corniche or cote); p.boite(x0, x0 + PAN, 2.58, 2.62, 0.35, tuple(min(255, v * 1.08) for v in cote))


def _mur(A):
    p = Peinture(MUR, HAUT - SOL, (704, 256), (200, 190, 172)); R = random.Random(77); LEDS = []; X = {n: i * PAN for i, n in enumerate(PANNEAUX)}; a, b = 0.045, PAN - 0.045
    def rayon(x0, x1, y, c, led=True): p.boite(x0, x1, y - 0.028, y, 0.3, c); led and LEDS.append((x0, x1, y - 0.03))
    # niches : la boutique chic, crème et laiton, sacs, souliers et mailles, une seule courte tringle
    o = X['niches']; c = (222, 212, 194); _meuble(p, o, c, (206, 192, 168)); rayon(o + a, o + b, 0.86, c); rayon(o + a, o + b, 1.44, c); rayon(o + a, o + b, 2.02, c); p.boite(o + 0.79, o + 0.83, 0.86, 2.6, 0.31, c); p.boite(o + 0.45, o + 0.485, 1.44, 2.02, 0.31, c); LEDS.append((o + a, o + b, 2.58))
    _sac(p, o + 0.3, 0.86, 0.3, 0.21, (140, 76, 44)); _sac(p, o + 0.63, 0.86, 0.2, 0.15, (44, 40, 42)); _pile(p, o + 0.9, 0.3, 0.86, 5, ((206, 184, 152), (226, 216, 200), (150, 112, 80)), R); _pile(p, o + 1.25, 0.28, 0.86, 4, ((92, 96, 90), (132, 134, 140)), R); _soulier(p, o + 0.17, 1.44, 0.21, (154, 40, 48), talon=0.05); _soulier(p, o + 0.32, 1.44, 0.21, (154, 40, 48), 0.12, 0.05)
    _sac(p, o + 0.64, 1.44, 0.24, 0.2, (188, 140, 86)); _sac(p, o + 1.03, 1.44, 0.28, 0.19, (52, 78, 66)); _pile(p, o + 1.27, 0.28, 1.44, 6, ((240, 234, 222), (222, 196, 186)), R); _boite(p, o + 0.12, 2.02, 0.32, 0.16, (214, 196, 160)); _boite(p, o + 0.15, 2.18, 0.26, 0.12, (60, 72, 72)); p.tour(o + 0.63, 2.02, [(0, 0.05), (0.09, 0.08), (0.2, 0.04), (0.24, 0.05)], 0.05, (196, 180, 156)); p.boule(o + 1.07, 2.06, 0.19, 0.035, 0.08, (206, 172, 116)); p.boule(o + 1.07, 2.11, 0.1, 0.075, 0.12, (212, 180, 124)); _soulier(p, o + 1.4, 2.02, 0.22, (40, 38, 40), talon=0.05)
    _pendus(p, o + 0.1, o + 0.92, 0.74, (0.5, 0.58), ((230, 222, 206), (188, 140, 88), (44, 42, 46)), R); [p.boite(o + 0.98, o + 1.58, y, y + 0.2, 0.2, (214, 203, 183)) or p.boite(o + 1.2, o + 1.36, y + 0.14, y + 0.155, 0.23, (206, 164, 92)) for y in (0.12, 0.34, 0.56)]
    # robes : une grande tringle de robes et de manteaux longs, des mailles au-dessus
    o = X['robes']; c = (196, 160, 116); _meuble(p, o, c, (222, 210, 190)); rayon(o + a, o + b, 2.2, c); LEDS.append((o + a, o + b, 2.58)); _pendus(p, o + 0.08, o + 1.58, 2.04, (0.95, 1.45), ((52, 74, 84), (226, 164, 168), (238, 232, 220), (122, 32, 48), (186, 136, 84), (136, 152, 122), (40, 38, 44), (216, 160, 50)), R, (0.045, 0.075))
    x = o + 0.12
    for w, n, cs in ((0.3, 4, ((206, 184, 152), (232, 224, 208))), (0.28, 3, ((226, 164, 168), (214, 140, 130))), (0.3, 5, ((136, 152, 122), (96, 118, 100))), (0.3, 3, ((58, 62, 74), (132, 134, 140)))): _pile(p, x, w, 2.2, n, cs, R, (0.036, 0.055)); x += w + 0.085
    p.boite(o + a, o + b, 0.09, 0.2, 0.2, c); [_soulier(p, o + 0.2 + 0.21 * k, 0.2, 0.2, teinte(R, q, 0.1), 0.15) for k, q in enumerate(((40, 38, 40), (40, 38, 40), (140, 80, 48), (140, 80, 48), (226, 214, 196), (122, 32, 48), (122, 32, 48)))]
    # chemises : casiers de noyer, piles à col, tiroirs
    o = X['chemises']; c = (104, 68, 44); _meuble(p, o, c, (62, 42, 30)); w = (b - a) / 4
    for i, y in enumerate((0.98, 1.3, 1.62, 1.94, 2.26)):
        rayon(o + a, o + b, y, c, i > 0)
        for k in range(4):
            x = o + a + w * k; k and p.boite(x - 0.011, x + 0.011, 0.98, 2.6, 0.29, c); cs = R.choice((((240, 240, 236), (232, 234, 238)), ((168, 196, 222), (142, 180, 210), (200, 216, 230)), ((240, 238, 232), (222, 200, 204)), ((52, 64, 100), (38, 50, 84)), ((214, 206, 190), (186, 170, 146))))
            _pile(p, x + 0.045, w - 0.09, y, R.choice((3, 4, 5, 5)), cs, R, (0.026, 0.036), 0.12, True)
    LEDS.append((o + a, o + b, 2.58))
    for i, y in enumerate((0.12, 0.4, 0.68)):
        for k in range(2): x = o + a + 0.02 + (b - a) / 2 * k; p.boite(x, x + (b - a) / 2 - 0.04, y, y + 0.26, 0.31, teinte(R, (112, 72, 46), 0.05)); p.boite(x + 0.3, x + 0.44, y + 0.13, y + 0.146, 0.34, (206, 166, 96))
    # costumes : vestes en rang par nuances, souliers en bas, chapeaux et boîtes en haut
    o = X['costumes']; c = (96, 64, 44); _meuble(p, o, c, (74, 56, 44)); rayon(o + a, o + b, 2.14, c); LEDS.append((o + a, o + b, 2.58)); _pendus(p, o + 0.08, o + 1.58, 1.98, (0.78, 0.9), ((44, 48, 60), (58, 62, 74), (38, 50, 84), (110, 112, 118), (150, 116, 82), (66, 50, 42)), R, (0.055, 0.075)); rayon(o + a, o + b, 0.94, c); rayon(o + a, o + b, 0.5, c)
    [_soulier(p, o + 0.2 + 0.25 * k, y, 0.24, teinte(R, q, 0.1)) for y, l in ((0.5, ((66, 40, 28), (66, 40, 28), (34, 32, 34), (34, 32, 34), (134, 78, 44), (134, 78, 44))), (0.1, ((34, 32, 34), (34, 32, 34), (96, 56, 36), (96, 56, 36), (60, 44, 40), (60, 44, 40)))) for k, q in enumerate(l)]
    for x, q in ((0.3, (70, 74, 82)), (0.72, (150, 112, 72))): p.boule(o + x, 2.17, 0.17, 0.026, 0.08, q); p.boule(o + x, 2.23, 0.09, 0.08, 0.1, q); p.boite(o + x - 0.09, o + x + 0.09, 2.185, 2.21, 0.2, (34, 30, 30))
    _boite(p, o + 1.0, 2.14, 0.25, 0.14, (52, 62, 60)); _boite(p, o + 1.3, 2.14, 0.24, 0.18, (196, 168, 124)); _boite(p, o + 1.03, 2.28, 0.2, 0.1, (150, 48, 46))
    # couleurs : cubes blancs, piles vives, petits hauts pendus dessous (décontracté, enfant)
    o = X['couleurs']; c = (238, 234, 226); _meuble(p, o, c, (214, 206, 192), (230, 98, 78)); VIFS = ((230, 98, 78), (216, 160, 50), (30, 118, 130), (142, 180, 210), (226, 164, 168), (62, 84, 120), (240, 238, 230), (136, 170, 110), (168, 150, 196)); w = (b - a) / 4
    for i, y in enumerate((1.28, 1.72, 2.16)):
        rayon(o + a, o + b, y, c)
        for k in range(4):
            x = o + a + w * k; k and p.boite(x - 0.012, x + 0.012, 1.28, 2.6, 0.29, c); q = (i * 5 + k * 2) % 9
            if (i, k) == (1, 2): p.boule(x + w / 2, y + 0.1, 0.1, 0.1, 0.06, (216, 160, 50)); p.boule(x + w / 2, y + 0.23, 0.065, 0.06, 0.08, (224, 172, 66)); [p.boule(x + w / 2 + g, y + 0.29, 0.024, 0.024, 0.08, (206, 148, 44)) for g in (-0.05, 0.05)]      # un ourson
            else: _pile(p, x + 0.05, w - 0.1, y, R.randint(3, 6), (VIFS[q], VIFS[(q + 4) % 9]) if R.random() < 0.6 else (VIFS[q],), R, (0.032, 0.05), 0.1)
    LEDS.append((o + a, o + b, 2.58)); _pendus(p, o + 0.08, o + 1.58, 1.12, (0.42, 0.7), VIFS, R, (0.034, 0.055)); p.boite(o + a, o + b, 0.09, 0.24, 0.2, c); [_soulier(p, o + 0.2 + 0.25 * k, 0.24, 0.19, VIFS[(k // 2) * 2], 0.12) for k in range(6)]
    def lampe(X, Y):
        """Un ruban de lumière sous chaque tablette : il éclaire le haut de ce qui est dessous et s'éteint en bas."""
        v = 0.62 + 0.3 * np.exp(-((Y - 1.9) / 0.9) ** 2)
        for x0, x1, y in LEDS: t = y - Y; v = v + ((X > x0) & (X < x1) & (t > 0)) * (0.95 * np.exp(-np.maximum(t, 0) / 0.16) + 0.25 * np.exp(-np.maximum(t, 0) / 0.6))
        return v
    A.fond(p.finir(lampe) * np.array(CHAUD))


def peindre(A):
    """Les motifs des tissus et les images du métier, dans une palette ou un atelier."""
    P = A if isinstance(A, Palette) else A.palettes[-1]; _bande(P, 'raye', _raye); _bande(P, 'bayadere', _bayadere); _bande(P, 'drap', _drap); _mur(A)
    def glace(d, w, h):
        """La boutique et la rue renvoyées par la glace : jour de la vitrine, montants, silhouette d'un portant, spots."""
        R = random.Random(9); d.rectangle([0, h * 0.8, w, h], fill=(150, 116, 82)); d.polygon([(w * 0.1, h * 0.8), (w * 0.9, h * 0.8), (w, h), (0, h)], fill=(172, 134, 96)); d.rectangle([w * 0.14, h * 0.16, w * 0.86, h * 0.72], fill=(206, 214, 214)); d.rectangle([w * 0.14, h * 0.5, w * 0.86, h * 0.72], fill=(150, 150, 146))
        [d.rectangle([w * x, h * 0.16, w * (x + 0.035), h * 0.74], fill=(62, 58, 56)) for x in (0.12, 0.48, 0.84)]; d.rectangle([w * 0.12, h * 0.72, w * 0.88, h * 0.76], fill=(80, 72, 66))
        x = 0.05
        while x < 0.4: l = R.uniform(0.03, 0.05); d.rectangle([w * x, h * 0.42, w * (x + l), h * R.uniform(0.64, 0.76)], fill=R.choice(((52, 74, 84), (200, 150, 140), (226, 216, 200), (120, 60, 60), (170, 130, 90)))); x += l
        [d.ellipse([w * x - 9, h * 0.07 - 7, w * x + 9, h * 0.07 + 7], fill=(255, 246, 220)) for x in (0.25, 0.55, 0.82)]
    v = feuille(60, 176, (176, 166, 150), glace); Y, X = np.mgrid[0:176, 0:60]; A.tuile('glace', v * (1 + 0.3 * np.clip(1 - abs(X / 60 + 0.4 * Y / 176 - 0.75) / 0.1, 0, 1))[..., None] * 1.1, 0.4)
    A.tuile('cabines', feuille(96, 24, (52, 46, 42), lambda d, w, h: mot(d, w / 2, h * 0.72, h * 0.44, 'CABINES', (236, 214, 168), 0.13)) * 1.3, 0.8)


# ---------------------------------------------------------------- de quoi habiller : anneaux, étoffes, membres
def anneau(z, cx, cy, rx, ry, n, F=None, pli=0.0, carre=2.0):
    """Une section horizontale : ellipse plus ou moins carrée ; `F` : le relief de chaque pli, le même du haut en bas du vêtement, que `pli` ouvre."""
    P = []
    for j in range(n): a = 2 * math.pi * (j + 0.5) / n; c, s = math.cos(a), math.sin(a); q = 1 + pli * (F[j] if F is not None else 0); P.append((cx + rx * q * math.copysign(abs(c) ** (2 / carre), c), cy + ry * q * math.copysign(abs(s) ** (2 / carre), s), z))
    return np.array(P)
def plis(R, n): return [(1 if j % 2 else -1) * R.uniform(0.55, 1.35) for j in range(n)]
def etoffe(A, S, mat, ferme=True, haut=False, creux=1.0):
    """La peau tendue sur des anneaux, de haut en bas ou de bas en haut. `mat` : une matière, ou une par rang ; `haut` : le motif court en hauteur (marinière) ; `creux` : force des plis dans la lumière."""
    S = [np.asarray(s, float) for s in S]; m, n = len(S), len(S[0]); N = []; sens = (1 if S[-1][:, 2].mean() > S[0][:, 2].mean() else -1) * (1 if ferme else -1)      # ouvert : de gauche à droite, vu de face
    for i in range(m):
        q = S[i]; du = np.roll(q, -1, 0) - np.roll(q, 1, 0)
        if not ferme: du[0], du[-1] = q[1] - q[0], q[-1] - q[-2]
        v = np.cross(du, (S[min(m - 1, i + 1)] - S[max(0, i - 1)]) * sens); v /= np.linalg.norm(v, axis=1)[:, None] + 1e-9
        if creux != 1.0: r = q - q.mean(0); r[:, 2] = 0; r /= np.linalg.norm(r, axis=1)[:, None] + 1e-9; v = r + (v - r) * creux; v /= np.linalg.norm(v, axis=1)[:, None]
        N.append(v)
    U = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(S[m // 2], -1, 0) - S[m // 2], axis=1))]); H = np.concatenate([[0], np.cumsum([np.linalg.norm((S[i + 1] - S[i]).mean(0)) for i in range(m - 1)])])
    for i in range(m - 1):
        c = mat if isinstance(mat, str) else mat[i]
        for j in range(n if ferme else n - 1):
            k = (j + 1) % n; F = [(i, j), (i, k), (i + 1, k), (i + 1, j)]; n_ = np.mean([N[a][b] for a, b in F], 0); A.face([S[a][b] for a, b in F], c, n_, normales=[N[a][b] for a, b in F], u=([H[i], H[i], H[i + 1], H[i + 1]] if haut else [U[j], U[j + 1], U[j + 1], U[j]]) if A.mat[c][3] else None)
def membre(A, pts, rayons, mat, n=6, haut=True, plat=1.0):
    """Un bras, une manche, une jambe : la section suit le tracé et change de rayon ; `mat` : une matière, ou une par tronçon."""
    P = [np.array(p, float) for p in pts]; m = len(P); a = None; S = []; N = []
    for i in range(m):
        v = P[min(m - 1, i + 1)] - P[max(0, i - 1)]; v /= np.linalg.norm(v); a = np.cross(v, (0, 1, 0) if abs(v[1]) < 0.9 else (1, 0, 0)) if a is None else a - v * (a @ v); a = a / np.linalg.norm(a); b = np.cross(v, a)
        r = rayons if np.isscalar(rayons) else rayons[i]; T = [2 * math.pi * (j + 0.5) / n for j in range(n)]; N.append([a * math.cos(t) + b * math.sin(t) for t in T]); S.append([P[i] + a * math.cos(t) * r + b * math.sin(t) * r * plat for t in T])
    h = 0.0
    for i in range(m - 1):
        c = mat if isinstance(mat, str) else mat[i]; l = float(np.linalg.norm(P[i + 1] - P[i]))
        for j in range(n): k = (j + 1) % n; q = [(i, j), (i, k), (i + 1, k), (i + 1, j)]; A.face([S[x][y] for x, y in q], c, np.mean([N[x][y] for x, y in q], 0), normales=[N[x][y] for x, y in q], u=[h, h, h + l, h + l] if A.mat[c][3] else None)
        h += l


# ---------------------------------------------------------------- les mannequins : sans visage, debout sur un disque d'acier, tournés vers la rue
def tete(A, z, mat, y=0.0, penche=0.0):
    """Un ovale lisse, sans traits, sur son cou ; `z` : le menton."""
    etoffe(A, [anneau(z + h, penche * max(0, h), y + c, rx, ry, 8) for h, c, rx, ry in ((-0.1, -0.012, 0.05, 0.052), (0.008, -0.002, 0.043, 0.048), (0.032, 0.012, 0.061, 0.082), (0.11, 0.006, 0.074, 0.096), (0.18, -0.002, 0.062, 0.082), (0.216, -0.008, 0.03, 0.042))], mat); A.face(anneau(z + 0.216, penche * 0.216, y - 0.008, 0.03, 0.042, 8)[::2], mat, (0, 0, 1))
def socle(A, r=0.15): A.tour(0, 0, 0, [(r, 0), (r, 0.012), (0, 0.014)], 'c-gris', 10)
def main_(A, p, q, mat): A.fuseau(p, q, 0.034, mat, 4, 2, 0.6, 0.35)
def bras(A, g, epaule, coude, poignet, manche, r=(0.058, 0.05, 0.04), peau='c-ivoire', court=False, n=5):
    """Un bras (`g` : -1 à gauche, 1 à droite) ; `court` : la manche s'arrête au-dessus du coude."""
    e, c, p = (np.array((g * (v[0] - k), v[1], v[2])) for v, k in ((epaule, 0.042), (coude, 0.028), (poignet, 0.008))); d = (p - c) / np.linalg.norm(p - c); o = e + (0, 0, 0.03) - (g * 0.03, 0, 0)
    if court: m = e * 0.35 + c * 0.65; membre(A, [o, e * 0.75 + c * 0.25, m], (r[0] * 0.75, r[0], r[0] * 1.1), manche, n); membre(A, [e * 0.45 + c * 0.55, c, p], (0.036, 0.034, 0.024), peau, 5)
    else: membre(A, [o, e * 0.75 + c * 0.25, c, p], (r[0] * 0.75, r[0], r[1], r[2]), manche, n)
    main_(A, p - d * 0.01, p + d * 0.15 + (0, 0.012, 0), peau)
def soulier(A, x, y, z, a, mat, l=0.25, talon=0.0, semelle='c-noir', tige=0.0):
    """Un soulier : bout rond, cou-de-pied, semelle ; `talon` : hauteur du talon ; `tige` : celle d'une bottine."""
    c, q = math.cos(a), math.sin(a); T = lambda u, v, h: (x + u * c + v * q, y - u * q + v * c, z + h); S = []
    for v, w, h, b in ((-0.36, 0.03, 0.062, talon), (-0.12, 0.033, 0.07, talon * 0.8), (0.2, 0.043, 0.045, 0.012), (0.48, 0.038, 0.03, 0.008), (0.62, 0.012, 0.012, 0.012)): S.append([T(-w, v * l, b), T(-w * 0.62, v * l, b + h * 0.94), T(w * 0.62, v * l, b + h * 0.94), T(w, v * l, b)])
    for s0, s1 in zip(S, S[1:]):
        for j in range(3): P = [s0[j], s0[j + 1], s1[j + 1], s1[j]]; g = j - 1; A.face(P, mat, (g * c + 0.1 * q, -g * q + 0.1 * c, (0.25, 1, 0.25)[j]))
    P = [S[0][j] for j in range(4)]; A.face(P, mat, (-q, -c, 0.1))
    if talon: A.face([T(-0.02, -0.3 * l, 0), T(0.02, -0.3 * l, 0), S[0][3], S[0][0]], semelle, (-q, -c, 0)); [A.face([T(g * 0.015, -0.26 * l, 0), T(g * 0.02, -0.34 * l, 0), T(g * 0.03, -0.36 * l, talon), T(g * 0.03, -0.2 * l, talon)], semelle, (g * c, -g * q, 0)) for g in (-1, 1)]
    if tige: membre(A, [T(0, -0.2 * l, 0.05), T(0, -0.22 * l, tige)], (0.045, 0.05), mat, 6)
def pantalon(A, mat, R, taille=1.03, bassin=(0.16, 0.115), pieds=((-0.1, 0.03), (0.1, -0.02)), bas=0.075, r=(0.092, 0.07, 0.064), cx=0.0, cache=False):
    """Un pantalon : ceinture, bassin, deux jambes à pli marqué qui cassent sur le soulier ; `cache` : la veste couvre la ceinture, elle n'est pas bâtie."""
    b0, b1 = bassin; etoffe(A, [anneau(taille, cx, 0, b0 * 0.86, b1 * 0.86, 10), anneau(taille - 0.14, cx, 0, b0 * 1.06, b1, 10), anneau(taille - 0.27, cx * 0.7, 0, b0 * 1.02, b1 * 0.86, 10)][int(cache):], mat)
    for g, (x, y) in zip((-1, 1), pieds):
        F = plis(R, 8); h = cx + g * b0 * 0.52; S = []
        for t, q, p in ((0.0, r[0], 0.0), (0.5, r[1], 0.05), (0.9, r[2], 0.07), (1.0, r[2] * 1.1, 0.12)): S.append(anneau((taille - 0.24) * (1 - t) + bas * t, h * (1 - t) + x * t, y * t + 0.02 * math.sin(math.pi * t), q, q * 1.12, 8, F, p))
        etoffe(A, S, mat)
def jambes(A, z, pieds, mat='c-ivoire'):
    for x, y in pieds: membre(A, [(x * 0.95, y * 0.7, z), (x, y + 0.01, z * 0.62), (x, y - 0.02, 0.1)], (0.05, 0.046, 0.03), mat, 6)


def buste_haut(R, n, z, l, taille, bas, cx=0.0, F=None, pli=0.05):
    """Les anneaux d'un haut : col, épaules, poitrine, taille, bas ; `z` : l'épaule ; `l` : demi-carrure ; `taille` et `bas` : (z, rx, ry)."""
    F = F or plis(R, n); return [anneau(z + 0.05, 0, -0.012, 0.062, 0.06, n), anneau(z + 0.022, 0, -0.008, l * 0.66, 0.07, n, carre=2.2), anneau(z - 0.035, 0, 0, l, 0.088, n, carre=2.4), anneau(z - 0.16, cx * 0.4, 0.008, l * 0.92, 0.118, n, F, pli * 0.3), anneau(taille[0], cx, 0, taille[1], taille[2], n, F, pli), anneau(bas[0], cx, 0, bas[1], bas[2], n, F, pli * 1.4)]


def mannequin_robe(A):
    """Femme, robe rayée ceinturée, jupe à grands plis, une main à la hanche."""
    R = random.Random(1); n = 14; F = plis(R, n); cx = 0.014; socle(A); P = ((-0.085, 0.05), (0.075, -0.03)); jambes(A, 0.62, P); [soulier(A, x, y, 0.014, a, 'c-cuir', 0.23, 0.055) for (x, y), a in zip(P, (-0.3, 0.2))]
    S = buste_haut(R, n, 1.43, 0.175, (1.1, 0.12, 0.092), (1.07, 0.122, 0.094), cx, F, 0.02)[1:]; etoffe(A, S, ['bayadere'] * 3 + ['c-cuir']); etoffe(A, [S[-1], anneau(0.93, cx, 0, 0.185, 0.14, n, F, 0.05), anneau(0.72, cx, 0.005, 0.25, 0.2, n, F, 0.1), anneau(0.47, cx, 0.01, 0.31, 0.255, n, F, 0.15)], 'bayadere', creux=1.25)
    etoffe(A, [anneau(1.465, 0, -0.008, 0.06, 0.06, 8), anneau(1.44, 0, 0, 0.11, 0.075, 8)], 'c-ivoire'); tete(A, 1.545, 'c-ivoire', 0.0, 0.05); bras(A, -1, (0.185, 0, 1.4), (0.31, -0.06, 1.17), (0.2, 0.05, 1.03), 'bayadere', (0.06, 0.05, 0.03), court=True); bras(A, 1, (0.185, 0, 1.4), (0.225, -0.03, 1.13), (0.225, 0.05, 0.9), 'bayadere', (0.06, 0.05, 0.03), court=True)
def mannequin_manteau(A):
    """Femme, long manteau camel ouvert sur un pull et un pantalon noir, écharpe, bottines."""
    R = random.Random(2); n = 12; F = plis(R, n); socle(A); P = ((-0.095, -0.02), (0.085, 0.05)); pantalon(A, 'c-noir', R, 1.03, (0.15, 0.11), P, 0.09, (0.08, 0.06, 0.052), cache=True); [soulier(A, x, y, 0.014, a, 'c-cuir', 0.24, 0.04, tige=0.13) for (x, y), a in zip(P, (-0.2, 0.25))]
    S = buste_haut(R, n, 1.44, 0.195, (1.07, 0.158, 0.125), (0.98, 0.178, 0.14), 0, F, 0.03)[1:]; etoffe(A, [*S, anneau(0.72, 0, 0, 0.212, 0.17, n, F, 0.07), anneau(0.44, 0, 0, 0.236, 0.19, n, F, 0.1)], 'c-camel', creux=1.3)
    A.face([(-0.04, 0.095, 1.44), (0.04, 0.095, 1.44), (0.052, 0.137, 1.24), (-0.052, 0.137, 1.24)], 'maille', (0, 1, 0.2)); A.face([(-0.052, 0.137, 1.24), (0.052, 0.137, 1.24), (0.045, 0.16, 0.98), (-0.045, 0.16, 0.98)], 'maille', (0, 1, 0)); A.face([(-0.045, 0.161, 0.98), (0.045, 0.161, 0.98), (0.062, 0.214, 0.44), (-0.03, 0.214, 0.44)], 'c-noir', (0, 1, -0.1))
    for g in (-1, 1): A.face([(g * 0.05, 0.1, 1.46), (g * 0.115, 0.1, 1.41), (g * 0.13, 0.145, 1.24), (g * 0.045, 0.16, 1.1)], 'c-camel', (g * 0.5, 1, 0.35)); A.face([(g * 0.045, 0.152, 1.1), (g * 0.06, 0.156, 1.1), (g * 0.075, 0.218, 0.44), (g * 0.055, 0.226, 0.44)], 'c-camel', (-g * 0.6, 1, 0))
    membre(A, [(0.085 * math.cos(t), 0.088 * math.sin(t) + 0.004, 1.49 - 0.022 * math.sin(t)) for t in (math.pi * (0.5 + 2 * k / 7) for k in range(8))], 0.036, 'c-bordeaux', 5); membre(A, [(0.03, 0.115, 1.46), (0.05, 0.16, 1.3), (0.045, 0.172, 1.08)], (0.03, 0.04, 0.045), 'c-bordeaux', 5, plat=0.5); tete(A, 1.555, 'c-ivoire', 0.0, -0.03)
    bras(A, -1, (0.2, 0, 1.395), (0.255, -0.035, 1.12), (0.25, 0.06, 0.88), 'c-camel', (0.066, 0.06, 0.054)); bras(A, 1, (0.2, 0, 1.395), (0.27, -0.03, 1.13), (0.2, 0.17, 1.03), 'c-camel', (0.066, 0.06, 0.054))
def mannequin_jupe(A):
    """Femme, chemisier blanc et jupe longue de satin vert, sac au coude."""
    R = random.Random(3); n = 14; F = plis(R, n); socle(A); P = ((-0.08, 0.0), (0.08, 0.06)); jambes(A, 0.4, P); [soulier(A, x, y, 0.014, a, 'c-noir', 0.23, 0.06) for (x, y), a in zip(P, (-0.25, 0.15))]
    S = buste_haut(R, n, 1.43, 0.18, (1.13, 0.142, 0.112), (1.05, 0.124, 0.096), -0.01, F, 0.07); etoffe(A, S, 'coton', creux=1.4); etoffe(A, [anneau(1.075, -0.01, 0, 0.122, 0.096, n), anneau(1.03, -0.01, 0, 0.126, 0.1, n), anneau(0.88, -0.01, 0, 0.18, 0.136, n, F, 0.03), anneau(0.62, 0, 0.005, 0.212, 0.17, n, F, 0.09), anneau(0.3, 0.005, 0.015, 0.275, 0.225, n, F, 0.16)], 'c-vert', creux=1.35)
    for g in (-1, 1): A.face([(0, 0.105, 1.405), (g * 0.055, 0.07, 1.5), (g * 0.085, 0.055, 1.475), (g * 0.05, 0.118, 1.385)], 'coton', (g * 0.4, 1, 0.5))
    tete(A, 1.545, 'c-ivoire', 0.0, 0.04); bras(A, -1, (0.19, 0, 1.39), (0.245, -0.04, 1.13), (0.21, 0.15, 1.02), 'coton', (0.062, 0.058, 0.036)); bras(A, 1, (0.19, 0, 1.39), (0.24, -0.02, 1.12), (0.235, 0.04, 0.88), 'coton', (0.062, 0.058, 0.036)); sac_main(A, -0.235, 0.09, 0.68, 'c-cuir', 0.3)
def costume(A, x, y0, mat, revers, chemise, cravate, z=1.5, boutons=0.0):
    """Le devant d'une veste : plastron, cravate, deux revers, la croisure, une pochette."""
    L = ((z, y0 - 0.03), (z - 0.2, y0 + 0.036), (1.17, y0 + 0.044)); W = (0.05, 0.036, 0.012)      # la ligne du plastron suit la poitrine : (z, d)
    for (h, d), (h1, d1), w, w1 in zip(L, L[1:], W, W[1:]):
        A.face([(-w, d, h), (w, d, h), (w1, d1, h1), (-w1, d1, h1)], chemise, (0, 1, 0.2))
        if cravate: a, b = (0.012, 0.017) if h == z else (0.017, 0.012); A.face([(-a, d + 0.007, h), (a, d + 0.007, h), (b, d1 + 0.005, h1), (-b, d1 + 0.005, h1)], cravate, (0, 1, 0.1))
    if cravate: A.face([(-0.018, y0 - 0.02, z - 0.008), (0.018, y0 - 0.02, z - 0.008), (0.012, y0 - 0.005, z - 0.045), (-0.012, y0 - 0.005, z - 0.045)], cravate, (0, 1, 0.5))
    for g in (-1, 1):
        A.face([(g * 0.045, y0 - 0.03, z + 0.01), (g * 0.075, y0 - 0.05, z - 0.01), (g * 0.112, y0 + 0.014, z - 0.12), (g * 0.034, y0 + 0.042, z - 0.2)], revers, (g * 0.55, 1, 0.3)); A.face([(g * 0.034, y0 + 0.042, z - 0.2), (g * 0.112, y0 + 0.014, z - 0.12), (g * 0.085, y0 + 0.036, z - 0.22), (g * 0.01, y0 + 0.05, 1.165)], revers, (g * 0.3, 1, 0)); A.face([(g * 0.012, y0 - 0.0, z - 0.035), (g * 0.05, y0 - 0.03, z + 0.022), (g * 0.056, y0 - 0.02, z - 0.03)], chemise, (g * 0.3, 1, 0.5))
    A.face([(0.075, y0 + 0.012, 1.3), (0.125, y0 + 0.002, 1.305), (0.12, y0 + 0.004, 1.335), (0.08, y0 + 0.012, 1.325)], 'c-blanc', (0.2, 1, 0.2)); [A.face([(-0.009, y0 + 0.045, h), (0.009, y0 + 0.045, h), (0.009, y0 + 0.045, h + 0.018), (-0.009, y0 + 0.045, h + 0.018)], 'c-noir', (0, 1, 0)) for h in (1.13, 1.04)]
def mannequin_costume(A):
    """Homme, costume de drap rayé, chemise blanche, cravate, une main en poche."""
    R = random.Random(4); n = 12; F = plis(R, n); socle(A, 0.17); P = ((-0.12, 0.03), (0.11, -0.03)); pantalon(A, 'drap', R, 1.06, (0.165, 0.12), P, 0.08, (0.095, 0.076, 0.068), cache=True); [soulier(A, x, y + 0.02, 0.014, a, 'c-cuir', 0.29, 0.0, 'c-noir') for (x, y), a in zip(P, (-0.3, 0.3))]
    etoffe(A, buste_haut(R, n, 1.5, 0.232, (1.13, 0.176, 0.132), (0.98, 0.2, 0.15), 0, F, 0.012)[1:] + [anneau(0.8, 0, 0.0, 0.214, 0.16, n, F, 0.03)], 'drap', creux=1.4); costume(A, 0, 0.1, 'drap', 'c-noir', 'c-blanc', 'c-bordeaux', 1.545)
    tete(A, 1.63, 'c-ivoire', 0.005); bras(A, -1, (0.235, 0, 1.455), (0.29, -0.035, 1.17), (0.275, 0.05, 0.92), 'drap', (0.074, 0.062, 0.05)); bras(A, 1, (0.235, 0, 1.455), (0.315, -0.075, 1.19), (0.215, 0.07, 0.98), 'drap', (0.074, 0.062, 0.05))
def mannequin_maille(A):
    """Homme, pull de laine à col de chemise, pantalon camel, souliers bruns."""
    R = random.Random(5); n = 12; F = plis(R, n); socle(A, 0.17); P = ((-0.115, -0.02), (0.115, 0.05)); pantalon(A, 'c-camel', R, 1.05, (0.165, 0.12), P, 0.09, (0.095, 0.072, 0.062), cache=True); [soulier(A, x, y + 0.02, 0.014, a, 'c-cuir', 0.28) for (x, y), a in zip(P, (-0.25, 0.3))]
    S = buste_haut(R, n, 1.48, 0.225, (1.08, 0.19, 0.142), (0.95, 0.186, 0.138), 0, F, 0.045)[1:]; etoffe(A, S + [anneau(0.9, 0, 0, 0.178, 0.13, n)], 'c-canard', creux=1.4); tete(A, 1.61, 'c-ivoire', 0.005, 0.04)
    etoffe(A, [anneau(1.5, 0, 0.0, 0.1, 0.085, 8), anneau(1.545, 0, -0.008, 0.066, 0.066, 8)], 'coton'); [A.face([(0.004 * g, 0.098, 1.475), (g * 0.03, 0.068, 1.548), (g * 0.075, 0.056, 1.53), (g * 0.066, 0.1, 1.455)], 'coton', (g * 0.35, 1, 0.5)) for g in (-1, 1)]
    bras(A, -1, (0.232, 0, 1.435), (0.31, -0.06, 1.17), (0.2, 0.085, 0.97), 'c-canard', (0.072, 0.062, 0.046)); bras(A, 1, (0.232, 0, 1.435), (0.28, -0.03, 1.16), (0.285, 0.05, 0.9), 'c-canard', (0.072, 0.062, 0.046))
def mannequin_jean(A):
    """Décontracté : marinière, jean retroussé, tennis bordeaux, chandail moutarde noué aux épaules."""
    R = random.Random(6); n = 12; F = plis(R, n); socle(A); P = ((-0.1, 0.05), (0.1, -0.02)); pantalon(A, 'denim', R, 1.02, (0.158, 0.115), P, 0.12, (0.088, 0.066, 0.06)); [(soulier(A, x, y + 0.015, 0.014, a, 'c-bordeaux', 0.25, 0.0, 'c-semelle'), membre(A, [(x, y, 0.115), (x, y, 0.155)], 0.07, 'c-ciel', 8)) for (x, y), a in zip(P, (-0.3, 0.2))]
    etoffe(A, buste_haut(R, n, 1.44, 0.188, (1.1, 0.152, 0.116), (0.93, 0.178, 0.134), 0, F, 0.04)[1:], 'raye', haut=True, creux=1.3); etoffe(A, [anneau(1.475, 0, -0.008, 0.06, 0.06, 8), anneau(1.45, 0, 0, 0.11, 0.075, 8)], 'c-ivoire'); tete(A, 1.555, 'c-ivoire', 0.0, -0.05)
    membre(A, [(0.02, 0.135, 1.37), (0.12, 0.09, 1.445), (0.16, -0.02, 1.47), (0.0, -0.095, 1.46), (-0.16, -0.02, 1.47), (-0.12, 0.09, 1.445), (-0.02, 0.135, 1.37)], (0.028, 0.034, 0.05, 0.075, 0.05, 0.034, 0.028), 'c-moutarde', 5); [membre(A, [(0, 0.15, 1.37), (g * 0.03, 0.15, 1.28), (g * 0.055, 0.145, 1.15)], (0.026, 0.034, 0.03), 'c-moutarde', 5, plat=0.6) for g in (-1, 1)]
    bras(A, -1, (0.192, 0, 1.395), (0.25, -0.04, 1.13), (0.245, 0.05, 0.89), 'raye', (0.06, 0.05, 0.04)); bras(A, 1, (0.192, 0, 1.395), (0.3, -0.07, 1.16), (0.19, 0.07, 1.0), 'raye', (0.06, 0.05, 0.04))


# ---------------------------------------------------------------- les bustes de couture : sans tête, sur trépied
def trepied(A, h, r=0.18):
    membre(A, [(0, 0, 0.12), (0, 0, h)], 0.014, 'c-noyer', 6)
    for k in range(3): t = 2 * math.pi * k / 3 + 0.5; membre(A, [(0, 0, 0.17), (r * 0.7 * math.cos(t), r * 0.7 * math.sin(t), 0.1), (r * math.cos(t), r * math.sin(t), 0.008)], (0.014, 0.012, 0.009), 'c-noyer', 3)
def cou(A, z, r=0.045): A.tour(0, -0.008, z, [(r, 0), (r * 0.95, 0.045)], 'coton', 7); A.tour(0, -0.008, z + 0.045, [(r * 1.05, 0), (r * 1.0, 0.016), (r * 0.36, 0.03), (0, 0.055)], 'c-noyer', 7)
def buste_maille(A):
    """Buste d'adulte : gros gilet de laine écrue sur robe unie, sautoir de tissu."""
    R = random.Random(8); n = 14; F = plis(R, n); trepied(A, 0.85); cou(A, 1.46); S = buste_haut(R, n, 1.42, 0.18, (1.08, 0.142, 0.115), (0.86, 0.182, 0.142), 0, F, 0.05); etoffe(A, S, 'maille', creux=1.4); etoffe(A, [anneau(0.88, 0, 0, 0.165, 0.126, n), anneau(0.58, 0, 0, 0.215, 0.175, n, F, 0.1)], 'c-terre', creux=1.3)
    L = ((0.045, 0.074, 1.455), (0.034, 0.112, 1.36), (0.03, 0.138, 1.25), (0.05, 0.158, 0.855))      # la fente du gilet : (demi-largeur, d, z)
    for (w, d, z), (w1, d1, z1) in zip(L, L[1:]):
        A.face([(-w, d, z), (w, d, z), (w1, d1, z1), (-w1, d1, z1)], 'c-terre', (0, 1, 0.2)); [A.face([(g * w, d + 0.003, z), (g * (w + 0.032), d - 0.002, z), (g * (w1 + 0.032), d1 + 0.004, z1), (g * w1, d1 + 0.008, z1)], 'c-sable', (g * 0.3, 1, 0.2)) for g in (-1, 1)]
    [membre(A, [(g * 0.13, 0, 1.418), (g * 0.172, 0, 1.36), (g * 0.215, -0.01, 1.2), (g * 0.2, 0.03, 0.95)], (0.036, 0.055, 0.055, 0.045), 'maille', 6) for g in (-1, 1)]
def buste_enfant(k):
    """Taille d'enfant : un buste de couture, sans tête ni membres ; 1 : robe corail à col blanc, 2 : marinière et salopette, 3 : ciré moutarde."""
    def f(A):
        R = random.Random(20 + k); n = 12; F = plis(R, n); z = 0.9; trepied(A, 0.55, 0.15); cou(A, z + 0.04, 0.036)
        h = [anneau(z + 0.045, 0, -0.008, 0.045, 0.045, n), anneau(z + 0.02, 0, -0.005, 0.092, 0.06, n), anneau(z - 0.03, 0, 0, 0.13, 0.076, n, carre=2.3), anneau(z - 0.12, 0, 0, 0.124, 0.094, n, F, 0.01)]; c, m = (('c-corail', 'c-corail'), ('raye', 'denim'), ('c-moutarde', 'c-moutarde'))[k - 1]
        if k == 1: etoffe(A, [*h, anneau(0.68, 0, 0, 0.12, 0.096, n, F, 0.02)], c); etoffe(A, [anneau(0.69, 0, 0, 0.122, 0.098, n), anneau(0.6, 0, 0, 0.17, 0.14, n, F, 0.09), anneau(0.42, 0, 0, 0.225, 0.19, n, F, 0.15)], c, creux=1.3); [A.face([(0.004 * g, 0.08, z + 0.005), (g * 0.045, 0.045, z + 0.05), (g * 0.095, 0.045, z + 0.022), (g * 0.05, 0.088, z - 0.02)], 'c-blanc', (g * 0.3, 1, 0.6)) for g in (-1, 1)]; A.tour(0, 0, 0.675, [(0.127, 0), (0.127, 0.028)], 'c-blanc', 10)
        elif k == 2:
            etoffe(A, [*h, anneau(0.68, 0, 0, 0.13, 0.1, n)], c, haut=True); etoffe(A, [anneau(0.71, 0, 0, 0.134, 0.106, n), anneau(0.56, 0, 0, 0.148, 0.118, n, F, 0.03)], m); [membre(A, [(g * 0.074, 0, 0.6), (g * 0.08, 0, 0.36)], (0.08, 0.075), m, 7) for g in (-1, 1)]; A.face([(-0.07, 0.112, 0.7), (0.07, 0.112, 0.7), (0.058, 0.102, 0.83), (-0.058, 0.102, 0.83)], m, (0, 1, 0.1)); A.face([(-0.035, 0.117, 0.73), (0.035, 0.117, 0.73), (0.035, 0.111, 0.795), (-0.035, 0.111, 0.795)], 'c-corail', (0, 1, 0))
            for g in (-1, 1): A.face([(g * 0.038, 0.105, 0.825), (g * 0.058, 0.103, 0.825), (g * 0.078, 0.055, 0.93), (g * 0.055, 0.057, 0.935)], m, (0, 1, 0.5)); A.face([(g * 0.04, 0.109, 0.806), (g * 0.056, 0.109, 0.806), (g * 0.056, 0.108, 0.822), (g * 0.04, 0.108, 0.822)], 'laiton', (0, 1, 0))
        else:
            etoffe(A, [*h, anneau(0.68, 0, 0, 0.15, 0.12, n, F, 0.03), anneau(0.47, 0, 0, 0.18, 0.15, n, F, 0.05)], c, creux=1.3); etoffe(A, [anneau(0.5, 0, 0, 0.12, 0.1, 8), anneau(0.38, 0, 0, 0.122, 0.1, 8)], 'denim'); membre(A, [(0.07 * math.cos(t), 0.066 * math.sin(t) - 0.02, z + 0.05 - 0.02 * math.sin(t)) for t in (math.pi * (0.5 + 2 * j / 7) for j in range(8))], 0.03, c, 5); A.face([(-0.008, 0.1, z - 0.02), (0.008, 0.1, z - 0.02), (0.008, 0.16, 0.48), (-0.008, 0.16, 0.48)], 'c-noir', (0, 1, 0.1))
            for y in (0.82, 0.72, 0.62): A.face([(-0.03, 0.128 + (0.82 - y) * 0.13, y), (0.03, 0.128 + (0.82 - y) * 0.13, y), (0.03, 0.13 + (0.82 - y) * 0.13, y + 0.014), (-0.03, 0.13 + (0.82 - y) * 0.13, y + 0.014)], 'c-blanc', (0, 1, 0))
        [membre(A, [(g * 0.092, 0, z - 0.004), (g * 0.128, -0.002, z - 0.05), (g * 0.158, -0.005, z - 0.14), *([(g * 0.17, 0.02, z - 0.32)] if k > 1 else [])], (0.028, 0.046, 0.052, 0.042)[:4 if k > 1 else 3], c, 6 if k == 1 else 5) for g in (-1, 1)]
    return f


# ---------------------------------------------------------------- les portants et ce qui y pend
def pendu(A, s, z, l, w, mat, R, manche=False, evase=1.0, tourne=0.0):
    """Un vêtement sur cintre vu par la tranche : épaule tombante, corps qui s'ouvre, ourlet de travers, une manche devant ; `z` : la tringle. Ouvert vers le fond."""
    e = R.uniform(0.018, 0.026); a = tourne + R.uniform(-0.1, 0.1); c, q = math.cos(a), math.sin(a); g = R.uniform(-1, 1); S = []
    for t, ww, ee, v in ((0.045, 0.2, 0.5, 0), (0.1, 0.98, 0.9, 0), (0.1 + (l - 0.1) * 0.5, 0.96 * (1 + evase) / 2, 1.25, 0.4), (l, evase, 1.5, 1)):
        P = [(-ee * e * (1 + 0.4 * v * g), -ww * w), (-ee * e * 1.15, 0.35 * ww * w), (v * e * 0.7 * g, ww * w), (ee * e * 1.15, 0.45 * ww * w), (ee * e * (1 - 0.4 * v * g), -ww * w)]; S.append([(s + x * c + y * q, y * c - x * q, z - t + (R.uniform(-0.014, 0.014) if v == 1 else 0)) for x, y in P])
    etoffe(A, S, mat, ferme=False)
    if manche: m = R.uniform(0.5, 0.62) * min(l, 1.0); membre(A, [(s + w * 0.9 * q, w * 0.9 * c, z - 0.1), (s + w * 1.02 * q + 0.006, w * 1.02 * c, z - 0.1 - m * 0.5), (s + w * 0.98 * q + 0.01 * g, w * 0.98 * c, z - 0.1 - m)], (0.026, 0.036, 0.028), mat, 3)
    A.pan(s - 0.003, s + 0.003, z - 0.055, z + 0.012, 0.0, 'c-gris')
def portant(garniture, l=1.3, h=1.55, metal='laiton', graine=1, w=0.2, montre=None):
    """Un portant de tube et sa garniture : [(matière, longueur, manche, évasement)] ; largeurs et écarts irréguliers ; `montre` : le dernier vêtement tourné de face."""
    def f(A):
        R = random.Random(graine); x0 = l / 2
        for g in (-1, 1): membre(A, [(g * x0, -0.23, 0.012), (g * x0, 0.0, 0.05), (g * x0, 0.23, 0.012)], 0.012, metal, 4); membre(A, [(g * x0, 0, 0.05), (g * x0, 0, h)], 0.012, metal, 5)
        membre(A, [(-x0 - 0.03, 0, h), (x0 + 0.03, 0, h)], 0.012, metal, 5); membre(A, [(-x0, 0, 0.2), (x0, 0, 0.2)], 0.008, metal, 4); n = len(garniture); fin = x0 - (0.25 + 1.12 * montre[1] if montre else 0.07); pas = (x0 - 0.07 + fin) / max(1, n - 1)
        for i, (m, q, manche, ev) in enumerate(garniture): pendu(A, -x0 + 0.07 + pas * i + R.uniform(-0.16, 0.16) * pas, h, q + R.uniform(-0.02, 0.02), w * R.uniform(0.93, 1.06), m, R, manche, ev, 0.12)
        if montre: pendu_face(A, x0 - 0.16, 0.05, h, *montre)
    return f
def pendu_face(A, s, d, z, l, w, mat, bas=None):
    """Un haut sur cintre, de face : encolure, épaules, corps à plis, deux manches ; `bas` : une jupe ou un pantalon d'une autre matière sous lui."""
    R = random.Random(int(l * 100)); n = 7; F = [R.uniform(-1, 1) for _ in range(n)]
    def rang(t, ww, e, p): return [(s + ww * w * (2 * j / (n - 1) - 1), d + e * math.sin(math.pi * (j + 0.3) / (n - 0.4)) + p * F[j], z - t) for j in range(n)]
    top = [(x, y, z - 0.07 - 0.07 * (abs(x - s) / w) - (0.05 if abs(x - s) < w * 0.25 else 0)) for x, y, _ in rang(0, 0.95, 0.04, 0)]; etoffe(A, [top, rang(0.22, 0.86, 0.055, 0.006), rang(l * 0.7, 0.8, 0.055, 0.016), rang(l, 0.92, 0.06, 0.022)], mat, ferme=False, haut=mat == 'raye')
    for g in (-1, 1): membre(A, [(s + g * w * 0.86, d + 0.01, z - 0.15), (s + g * w * 1.12, d + 0.02, z - 0.34), (s + g * w * 1.1, d + 0.035, z - 0.15 - l * 0.68)], (0.045, 0.05, 0.036), mat, 5)
    if bas: etoffe(A, [[(x, y - 0.012, h) for x, y, h in rang(l * 0.93, 0.7, 0.03, 0.004)], rang(l + 0.3, 0.95, 0.05, 0.03)], bas, ferme=False)      # la taille en retrait : elle ne perce pas le haut
    A.pan(s - 0.004, s + 0.004, z - 0.12, z + 0.014, d, 'c-gris')


# ---------------------------------------------------------------- le linge plié, les accessoires, les meubles
def pile(couleurs, l=0.32, p=0.26, graine=1, col=None):
    """Des mailles pliées en pile, de travers, le pli rond vers la rue ; `col` : une chemise au-dessus, son col et sa patte de boutons."""
    def f(A):
        R = random.Random(graine); z = 0.0
        for i, m in enumerate(couleurs):
            h = R.uniform(0.034, 0.05); w, q = l * R.uniform(0.93, 1.03) / 2, p * R.uniform(0.95, 1.05) / 2; a = R.uniform(-0.07, 0.07); c, s = math.cos(a), math.sin(a); x, y = R.uniform(-0.012, 0.012), R.uniform(-0.01, 0.01); T = lambda u, v, k: (x + u * c - v * s, y + u * s + v * c, z + k); n = R.uniform(-0.006, 0.006)
            V = [(q - 0.012, 0.0), (q + 0.008, h * 0.3), (q + 0.006, h * 0.72), (q - 0.022, h + 0.002)]; NV = [(0, 0.5, -0.8), (0, 1, -0.15), (0, 0.9, 0.5), (0, 0.25, 1)]
            for (a0, b0), (a1, b1), n0, n1 in zip(V, V[1:], NV, NV[1:]): A.face([T(-w, a0, b0), T(w, a0, b0), T(w, a1, b1), T(-w, a1, b1)], m, np.add(n0, n1), normales=[n0, n0, n1, n1])
            for g in (-1, 1): a, b, c_, d = (T(g * w, u, v) for u, v in V); e = T(g * (w + 0.006), -q, h * 0.5); A.face([a, b, c_, e], m, (g, 0, -0.2)); A.face([a, e, T(g * w, -q, 0)], m, (g, 0, -0.2), u=[q, -q, -q] if A.mat[m][3] else None); A.face([c_, d, T(g * (w - 0.02), -q, h), e], m, (g, 0, 0.7))      # mêmes sommets que le pli : pas de jour au coin
            z += h * 0.97
            if i == len(couleurs) - 1:
                z -= h * 0.97; A.face([T(-w, q - 0.022, h), T(w, q - 0.022, h), T(w - 0.02, -q, h + n), T(-w + 0.02, -q, h + n)], m, (0, 0, 1))
                if col: [A.face([T(0, q - 0.05, h + 0.005), T(g * 0.07, q - 0.045, h + 0.004), T(g * 0.085, q - 0.12, h + 0.022), T(g * 0.03, q - 0.13, h + 0.026)], col, (g * 0.2, 0.5, 1)) for g in (-1, 1)]; A.face([T(-0.055, q - 0.125, h + 0.004), T(0.055, q - 0.125, h + 0.004), T(0.06, q - 0.145, h + 0.045), T(-0.06, q - 0.145, h + 0.045)], col, (0, 1, 0.4))
    return f
def sac_main(A, s, d, z, mat, l=0.3, h=0.21, p=0.1):
    """Un sac de cuir souple : corps bombé, rabat, fermoir, anse."""
    S = [anneau(z + k * h, s, d, l / 2 * a, p / 2 * b, 10, carre=3.2) for k, a, b in ((0.0, 0.92, 0.9), (0.12, 1.0, 1.1), (0.6, 0.95, 1.0), (1.0, 0.84, 0.5))]; etoffe(A, S, mat); y = d + p * 0.56; A.face([(s - l * 0.41, y, z + h * 0.62), (s + l * 0.41, y, z + h * 0.62), (s + l * 0.41, d + p * 0.25, z + h * 1.01), (s - l * 0.41, d + p * 0.25, z + h * 1.01)], mat, (0, 0.8, 0.5)); A.face([(s - l * 0.41, y, z + h * 0.62), (s, y + 0.006, z + h * 0.4), (s + l * 0.41, y, z + h * 0.62)], mat, (0, 1, -0.1)); A.pan(s - 0.016, s + 0.016, z + h * 0.42, z + h * 0.54, y + 0.01, 'laiton')
    membre(A, [(s + l * 0.32 * math.cos(t), d, z + h * 0.92 + h * 0.8 * math.sin(t)) for t in (math.pi * k / 6 for k in range(7))], 0.009, mat, 3)
def sac(mat, l, h): return lambda A: sac_main(A, 0, 0, 0, mat, l, h, l * 0.36)
def paire(mat, talon=0.0, semelle='c-noir', l=0.26, tige=0.0): return lambda A: (soulier(A, -0.06, 0.0, 0, -0.12, mat, l, talon, semelle, tige), soulier(A, 0.065, 0.015, 0, 0.3, mat, l, talon, semelle, tige))
def chapeau(mat, ruban, r=0.17): return lambda A: (A.tour(0, 0, 0, [(r * 0.55, 0.016), (r, 0.006), (r * 0.98, 0.014), (r * 0.56, 0.026)], mat, 12), A.tour(0, 0, 0, [(r * 0.56, 0.024), (r * 0.55, 0.055)], ruban, 12), A.tour(0, 0, 0, [(r * 0.55, 0.055), (r * 0.5, 0.115), (r * 0.36, 0.13), (0, 0.112)], mat, 12))
def sac_papier(A):
    """Deux sacs de papier de la boutique, sans nom, papier de soie qui dépasse."""
    for x, y, l, h, m, a in ((-0.1, -0.04, 0.26, 0.32, 'c-kraft', 0.15), (0.13, 0.05, 0.19, 0.24, 'c-blanc', -0.2)):
        c, q = math.cos(a), math.sin(a); T = lambda u, v, k: (x + u * c - v * q, y + u * q + v * c, k); w, p = l / 2, l * 0.2; A.face([T(-w, p, 0), T(w, p, 0), T(w, p, h), T(-w, p, h)], m, (-q, c, 0))
        for g in (-1, 1): A.face([T(g * w, p, 0), T(g * w, 0, 0), T(g * (w - 0.012), 0, h), T(g * w, p, h)], m, (g * c, g * q, 0.25)); A.face([T(g * w, 0, 0), T(g * w, -p, 0), T(g * w, -p, h), T(g * (w - 0.012), 0, h)], m, (g * c, g * q, -0.05))
        A.face([T(-w, -p, h * 0.9), T(w, -p, h * 0.9), T(w, -p, h), T(-w, -p, h)], m, (0, 1, 0)); A.face([T(-w * 0.8, 0, h * 0.95), T(-w * 0.2, 0.01, h * 0.95), T(-w * 0.35, 0, h * 1.14)], 'c-blanc', (0, 1, 0.3)); A.face([T(-w * 0.3, 0.01, h * 0.95), T(w * 0.8, 0, h * 0.95), T(w * 0.4, 0, h * 1.1)], 'c-rose', (0, 1, 0.3)); membre(A, [T(w * 0.5 * math.cos(t), p, h + h * 0.22 * math.sin(t)) for t in (math.pi * k / 5 for k in range(6))], 0.005, 'c-noir', 3)
def table(mat='chene', pied='c-noir', l=1.3, p=0.7, h=0.76):
    """La table du milieu : plateau épais, piètement fin, tablette basse."""
    def f(A):
        A.bloc(-l / 2, l / 2, -p / 2, p / 2, h - 0.045, h, mat, 'fgdh', 0.7); A.bloc(-l / 2 + 0.06, l / 2 - 0.06, -p / 2 + 0.05, p / 2 - 0.05, 0.2, 0.225, mat, 'fgdh', 0.7)
        for x in (-1, 1):
            for y in (-1, 1): X, Y = x * (l / 2 - 0.05), y * (p / 2 - 0.05); A.bloc(X - 0.018, X + 0.018, Y - 0.018, Y + 0.018, 0, h - 0.045, pied, 'fgd')
    return f
def gradin(mat): return lambda A: (A.bloc(-0.23, 0.23, -0.2, 0.2, 0, 0.42, mat, 'fgdh', 0.45),)
def miroir(A):
    """La glace sur pied : cadre rond de laiton, un peu renversée vers l'arrière ; le reflet est peint."""
    w, h, i = 0.27, 1.62, 0.07; T = lambda x, z, o=0.0: (x, -i * z / h + o, z + 0.06); A.face([T(-w, 0), T(w, 0), T(w, h), T(-w, h)], ('glace', (0, 0, 1, 1)), (0, 1, 0.05)); membre(A, [T(-w, 0), T(-w, h), T(w, h), T(w, 0), T(-w, 0)], 0.016, 'laiton', 5); [membre(A, [T(g * w, h * 0.55, -0.01), (g * w, -0.34, 0.01)], 0.01, 'laiton', 4) for g in (-1, 1)]; A.face([T(-w, 0, -0.02), T(w, 0, -0.02), T(w, h, -0.02), T(-w, h, -0.02)], 'c-noyer', (0, -1, 0))
def cabine(mat, bati):
    """La cabine d'essayage, le dos au mur : deux joues, tringle, rideau à gros plis tiré aux deux tiers, patère et tabouret dans l'ombre, écriteau."""
    def f(A):
        R = random.Random(31); w, h, p = 0.52, 2.2, 0.55; A.pan(-w, w, 0, h + 0.14, 0.01, 'c-noyer', 0.9)
        for g in (-1, 1): x = g * w; A.bloc(min(x, x - g * 0.04), max(x, x - g * 0.04), 0, p, 0, h + 0.14, bati, 'fgdh', 0.9)
        A.bloc(-w, w, p - 0.05, p, h, h + 0.14, bati, 'fbh', 0.9); A.face([(-0.24, p + 0.004, h + 0.01), (0.24, p + 0.004, h + 0.01), (0.24, p + 0.004, h + 0.13), (-0.24, p + 0.004, h + 0.13)], ('cabines', (0, 0, 1, 1)), (0, 1, 0)); membre(A, [(-w + 0.04, p - 0.07, h - 0.05), (w - 0.04, p - 0.07, h - 0.05)], 0.012, 'laiton', 5)
        n = 16; B = [R.uniform(0.6, 1.3) for _ in range(n)]; S = [[(-w + 0.05 + (0.66 + o) * j / (n - 1) + R.uniform(-0.006, 0.006), p - 0.07 + a * B[j] * (1 if j % 2 else -1), z + R.uniform(-0.004, 0.004)) for j in range(n)] for z, a, o in ((h - 0.03, 0.02, 0.0), (1.1, 0.034, -0.05), (0.05, 0.045, 0.03))]; etoffe(A, S, mat, ferme=False, creux=1.0)
        A.tour(0.33, 0.25, 0, [(0.13, 0.4), (0.13, 0.45), (0, 0.46)], 'c-sable', 8); A.tour(0.33, 0.25, 0, [(0.02, 0), (0.02, 0.4)], 'c-noir', 4)
    return f
def etagere(bati, rangs, l=1.0, h=2.05, p=0.34):
    """Une bibliothèque de linge plié pour un mur de côté, le dos au mur : bâti fin, tablettes éclairées, piles inégales. `rangs` : [[(matière, hauteur) …] …] de bas en haut."""
    def f(A):
        R = random.Random(len(rangs) * 7 + len(bati)); A.pan(-l / 2, l / 2, 0, h, 0.006, bati, 0.7); n = len(rangs); e = (h - 0.12) / n
        for g in (-1, 1): x = g * l / 2; A.bloc(min(x, x - g * 0.025), max(x, x - g * 0.025), 0, p, 0, h, bati, 'fgd', 1.1)
        A.bloc(-l / 2, l / 2, 0, p, h - 0.03, h, bati, 'fbh')
        for i, r in enumerate(rangs):
            z = 0.1 + e * i; A.plat(-l / 2 + 0.025, l / 2 - 0.025, 0, p, z, bati); A.pan(-l / 2 + 0.025, l / 2 - 0.025, z - 0.028, z, p, bati); z > 1.0 and A.plat(-l / 2 + 0.025, l / 2 - 0.025, 0, p, z - 0.028, bati, False); A.pan(-l / 2 + 0.03, l / 2 - 0.03, z + e - 0.045, z + e - 0.03, 0.02, 'lumiere', k=2.3); w = (l - 0.07) / len(r)
            for j, (m, q) in enumerate(r):
                if not q: continue
                x0 = -l / 2 + 0.035 + w * j + w * 0.08 + R.uniform(-0.01, 0.01); x1 = x0 + w * 0.83; c = m if isinstance(m, tuple) else (m,); y = z; k = max(1, round(q / 0.055))
                B = [q / k * R.uniform(0.88, 1.12) for _ in range(k)]; H = sum(B); g0, g1 = R.uniform(-0.012, 0.012), R.uniform(-0.012, 0.012); X = lambda v: (x0 + g0 * (v - z) / H, x1 + g1 * (v - z) / H); v0 = p - 0.047; bout = 0.0      # chaque pli part du bord du précédent, tous finissent aux joues : aucun jour
                for t, b in enumerate(B):
                    o = p - 0.035 + R.uniform(-0.008, 0.008); mt = c[t % len(c)]; (a0, a1), (m0, m1), (h0, h1) = X(y), X(y + b * 0.55), X(y + b); bout = max(bout, o + 0.006)
                    A.face([(a0, v0, y), (a1, v0, y), (m1, o + 0.006, y + b * 0.55), (m0, o + 0.006, y + b * 0.55)], mt, (0, 1, -0.5), normales=[(0, 0.5, -0.9)] * 2 + [(0, 1, 0.1)] * 2); A.face([(m0, o + 0.006, y + b * 0.55), (m1, o + 0.006, y + b * 0.55), (h1, o - 0.02, y + b), (h0, o - 0.02, y + b)], mt, (0, 0.8, 0.6), normales=[(0, 1, 0.1)] * 2 + [(0, 0.35, 1)] * 2); y += b; v0 = o - 0.02
                A.plat(*X(y), 0.04, v0, y, c[(k - 1) % len(c)]); [A.face([(X(z)[i_], 0.04, z), (X(z)[i_], bout, z), (X(y)[i_], bout, y), (X(y)[i_], 0.04, y)], c[0], (g, 0, 0)) for i_, g in ((0, -1), (1, 1))]
    return f
def caisse(A):
    """L'écran de caisse sur son pied, un terminal, un petit vase."""
    A.bloc(-0.09, 0.09, -0.08, 0.06, 0, 0.012, 'c-noir', 'fgdh'); A.bloc(-0.015, 0.015, -0.03, -0.01, 0.01, 0.14, 'c-noir', 'fgd'); A.face([(-0.16, 0.0, 0.1), (0.16, 0.0, 0.1), (0.16, -0.07, 0.33), (-0.16, -0.07, 0.33)], 'c-noir', (0, 1, 0.3)); A.bloc(0.24, 0.32, 0.0, 0.14, 0, 0.03, 'c-gris', 'fgdh')
    E.vase(A, -0.3, 0, 0, 0.17, 'c-terre', 0.4, 8); R = random.Random(2)
    for k in range(6): t = k * 1.05; a = (-0.3 + 0.09 * math.cos(t), 0.07 * math.sin(t), 0.3 + 0.05 * (k % 3)); membre(A, [(-0.3, 0, 0.15), a], 0.003, 'c-sauge', 3); A.fuseau((a[0], a[1], a[2] - 0.03), (a[0] + 0.02 * math.cos(t), a[1], a[2] + 0.04), 0.02, 'c-sauge' if k % 2 else 'c-rose', 3, 2)
def spots(A):
    """Un rail noir au plafond et trois spots tournés vers la vitrine ; posé à `z` = 2,95, le plafond."""
    A.bloc(-0.65, 0.65, -0.015, 0.015, -0.03, 0, 'c-noir', 'fbgd')
    for x, a in ((-0.5, 0.25), (0.02, -0.1), (0.47, -0.3)): p = np.array((x, 0, -0.09)); v = np.array((a, 0.55, -0.8)); v /= np.linalg.norm(v); membre(A, [(x, 0, -0.03), p], 0.007, 'c-noir', 3); membre(A, [p - v * 0.05, p + v * 0.09], (0.034, 0.042), 'c-noir', 7); c = p + v * 0.088; e = np.cross(v, (1, 0, 0)); e /= np.linalg.norm(e); f = np.cross(v, e); [A.face([c, c + (e * math.cos(t) + f * math.sin(t)) * 0.041, c + (e * math.cos(t + 1.05) + f * math.sin(t + 1.05)) * 0.041], 'lumiere', v, k=2.6) for t in (math.pi / 3 * k for k in range(6))]
def suspension(mat, r=0.17):
    """Un abat-jour au bout d'un fil ; posé à `z` = 2,15, le fil finit au plafond de 2,95."""
    return lambda A: (A.pan(-0.005, 0.005, 0.15, HAUT - 2.15, 0, 'c-noir'), A.tour(0, 0, 0, [(r, 0), (r * 0.92, 0.07), (r * 0.5, 0.14), (0, 0.16)], mat, 12), A.tour(0, 0, 0.012, [(0, 0.02), (r * 0.97, 0)], 'lumiere', 12, k=2.6))
def pouf(mat): return lambda A: (A.tour(0, 0, 0, [(0.21, 0.05), (0.24, 0.1), (0.245, 0.3), (0.21, 0.37), (0.0, 0.385)], mat, 12), A.tour(0, 0, 0, [(0.17, 0), (0.17, 0.05)], 'c-noyer', 10))
def cube(mat, l=0.42, h=0.3): return lambda A: A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0, h, mat, 'fgdh', 0.45)


ROBES = [('bayadere', 1.05, 0, 1.15), ('c-rose', 0.98, 1, 1.05), ('c-rose', 1.0, 1, 1.05), ('coton', 0.72, 1, 1.0), ('c-vert', 1.12, 0, 1.2), ('c-vert', 1.1, 0, 1.15), ('c-sable', 0.7, 1, 1.0), ('maille', 0.68, 1, 1.0), ('c-bordeaux', 1.08, 0, 1.2), ('bayadere', 1.02, 0, 1.15), ('c-noir', 1.0, 1, 1.05)]
VESTES = [('drap', 0.8, 1, 1.0), ('drap', 0.8, 1, 1.0), ('c-marine', 0.78, 1, 1.0), ('c-marine', 0.79, 1, 1.0), ('c-gris', 0.8, 1, 1.0), ('c-camel', 1.05, 1, 1.05), ('c-camel', 1.05, 1, 1.05), ('c-noir', 0.82, 1, 1.0), ('coton', 0.76, 1, 0.95), ('c-ciel', 0.75, 1, 0.95)]
VIVES = [('c-corail', 0.62, 1, 1.0), ('c-corail', 0.62, 0, 1.0), ('raye', 0.6, 1, 1.0), ('c-moutarde', 0.66, 1, 1.0), ('denim', 0.58, 1, 1.0), ('denim', 0.92, 0, 0.7), ('c-canard', 0.68, 1, 1.05), ('c-blanc', 0.6, 0, 1.0), ('c-ciel', 0.62, 1, 1.0), ('c-lilas', 0.9, 0, 1.1), ('c-rose', 0.64, 0, 1.0)]
PETITS = [('c-corail', 0.44, 0, 1.2), ('raye', 0.38, 1, 1.0), ('c-moutarde', 0.42, 1, 1.0), ('denim', 0.52, 0, 0.75), ('c-ciel', 0.4, 0, 1.0), ('c-rose', 0.5, 0, 1.3), ('c-canard', 0.4, 1, 1.0), ('c-blanc', 0.38, 0, 1.0), ('c-lilas', 0.48, 0, 1.25), ('c-corail', 0.4, 1, 1.0)]
PIECES = {
    'mannequin-robe': mannequin_robe, 'mannequin-manteau': mannequin_manteau, 'mannequin-jupe': mannequin_jupe, 'mannequin-costume': mannequin_costume, 'mannequin-maille': mannequin_maille, 'mannequin-jean': mannequin_jean,
    'buste-maille': buste_maille, 'buste-enfant-robe': buste_enfant(1), 'buste-enfant-salopette': buste_enfant(2), 'buste-enfant-cire': buste_enfant(3),
    'portant-robes': portant(ROBES, 1.3, 1.6, 'laiton', 1), 'portant-vestes': portant(VESTES, 1.2, 1.55, 'c-noir', 2, 0.22), 'portant-couleurs': portant(VIVES, 1.4, 1.5, 'c-blanc', 3, 0.19, (0.62, 0.19, 'raye')), 'portant-enfant': portant(PETITS, 1.0, 1.05, 'c-blanc', 4, 0.13, (0.4, 0.13, 'c-ciel', 'c-corail')),
    'pile-mailles': pile(('c-sable', 'maille', 'c-camel', 'maille', 'c-blanc'), graine=1), 'pile-sombre': pile(('c-marine', 'c-gris', 'c-noir', 'c-bordeaux'), graine=2), 'pile-vive': pile(('c-moutarde', 'c-corail', 'c-ciel', 'c-canard', 'c-rose'), 0.3, 0.25, 3), 'pile-jeans': pile(('denim', 'denim', 'denim', 'denim'), 0.34, 0.28, 4),
    'chemises-blanches': pile(('coton', 'c-ciel', 'coton'), 0.26, 0.36, 5, 'c-blanc'), 'chemises-bleues': pile(('c-ciel', 'coton', 'c-ciel'), 0.26, 0.36, 6, 'c-ciel'),
    'sac-cuir': sac('c-cuir', 0.32, 0.22), 'sac-noir': sac('c-noir', 0.26, 0.18), 'sac-vif': sac('c-corail', 0.24, 0.18), 'escarpins': paire('c-bordeaux', 0.07, 'c-noir', 0.23), 'souliers': paire('c-cuir', 0.0, 'c-noir', 0.29), 'tennis': paire('c-blanc', 0.0, 'c-semelle', 0.26), 'bottines-enfant': paire('c-moutarde', 0.0, 'c-semelle', 0.17, 0.1),
    'chapeau-paille': chapeau('c-kraft', 'c-noir', 0.19), 'chapeau-feutre': chapeau('c-gris', 'c-noir', 0.16), 'sacs-papier': sac_papier, 'caisse': caisse,
    'table-chene': table(), 'table-blanche': table('c-laque', 'c-laque', 1.2, 0.65), 'gradin-chene': gradin('chene'), 'cube-corail': cube('c-corail'), 'cube-blanc': cube('c-laque', 0.5, 0.2), 'cube-canard': cube('c-canard', 0.34, 0.44),
    'miroir': miroir, 'cabine-sable': cabine('c-sable', 'mur'), 'cabine-verte': cabine('c-vert', 'c-noyer'), 'cabine-corail': cabine('c-corail', 'c-laque'), 'pouf-terre': pouf('c-terre'), 'pouf-vert': pouf('c-vert'),
    'etagere-claire': etagere('mur', [[('maille', 0.22), (('c-camel', 'c-sable'), 0.17), ('c-blanc', 0.11)], [('c-rose', 0.17), ('c-gris', 0.22)], [('coton', 0.16), (('c-sauge', 'c-vert'), 0.22), ('c-sable', 0.11)], [(('c-bordeaux', 'c-terre'), 0.16), ('maille', 0.11)]]),
    'etagere-noyer': etagere('c-noyer', [[('denim', 0.27), ('denim', 0.21), ('c-noir', 0.16)], [('c-marine', 0.21), (('c-gris', 'drap'), 0.22), ('c-camel', 0.16)], [('coton', 0.16), ('c-ciel', 0.22), ('coton', 0.11)], [(('c-bordeaux', 'c-marine'), 0.16), ('c-vert', 0.11), ('c-camel', 0.16)]]),
    'etagere-vive': etagere('c-laque', [[('denim', 0.27), ('c-canard', 0.16), ('denim', 0.21)], [('c-corail', 0.22), ('c-moutarde', 0.16), ('c-ciel', 0.22)], [('raye', 0.16), (('c-rose', 'c-lilas'), 0.22), ('c-blanc', 0.11)], [('c-canard', 0.16), ('c-corail', 0.11), ('c-moutarde', 0.2)]]),
    'spots': spots, 'suspension-laiton': suspension('laiton'), 'suspension-noire': suspension('c-noir', 0.2), 'suspension-corail': suspension('c-corail', 0.2)}
# la boutique modèle, 8,4 m : (pièce, s, d, z), et un angle en degrés s'il y a lieu ; toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'pouf-terre': None, 'pouf-vert': None}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
MURALES = ('cabine-sable', 'cabine-verte', 'cabine-corail', 'etagere-claire', 'etagere-noyer', 'etagere-vive')  # la sonde : le dos au mur
MODELE = [
    *[(n, 0.6 + 0.68 * k, -0.5, VITRINE) for k, n in enumerate(('mannequin-robe', 'mannequin-manteau', 'mannequin-jupe', 'mannequin-costume', 'mannequin-maille', 'mannequin-jean', 'buste-maille'))], ('buste-enfant-robe', 7.07, -0.45, VITRINE), ('buste-enfant-salopette', 7.38, -0.8, VITRINE), ('buste-enfant-cire', 7.73, -0.45, VITRINE),
    ('portant-robes', 1.17, -1.45, SOL, 12), ('portant-vestes', 2.75, -1.45, SOL, -10), ('portant-couleurs', 1.25, -2.2, SOL), ('portant-enfant', 2.7, -2.2, SOL),
    ('table-chene', 4.55, -1.5, SOL), ('pile-mailles', 4.15, -1.42, TABLE, 6), ('pile-sombre', 4.6, -1.45, TABLE, -5), ('chemises-blanches', 5.0, -1.4, TABLE, 4), ('table-blanche', 6.12, -1.5, SOL), ('pile-vive', 5.77, -1.42, TABLE), ('pile-jeans', 6.17, -1.45, TABLE, 5), ('chemises-bleues', 6.52, -1.4, TABLE),
    ('sac-cuir', 0.95, -0.24, VITRINE), ('sac-noir', 1.62, -0.24, VITRINE), ('sac-vif', 2.3, -0.24, VITRINE), ('escarpins', 2.98, -0.24, VITRINE, 20), ('souliers', 3.65, -0.26, VITRINE, -20), ('tennis', 4.33, -0.24, VITRINE), ('bottines-enfant', 7.28, -0.22, VITRINE), ('chapeau-paille', 5.04, -0.72, VITRINE), ('chapeau-feutre', 7.57, -1.87, COMPTOIR), ('sacs-papier', 8.03, -1.85, COMPTOIR), ('caisse', 7.09, -1.9, COMPTOIR),
    ('gradin-chene', 5.42, -0.32, VITRINE), ('cube-corail', 5.7, -0.73, VITRINE), ('cube-blanc', 6.19, -0.32, VITRINE), ('cube-canard', 6.615, -0.3, VITRINE), ('miroir', 5.35, -2.5, SOL, 8), ('cabine-sable', 4.3, -PROF + 0.02, SOL), ('cabine-verte', 3.2, -PROF + 0.02, SOL), ('cabine-corail', 6.4, -PROF + 0.02, SOL), ('pouf-terre', 3.6, -1.9, SOL), ('pouf-vert', 5.45, -2.1, SOL),
    ('etagere-claire', 0.07, -1.3, SOL, 90), ('etagere-noyer', 0.07, -2.35, SOL, 90), ('etagere-vive', L - 0.07, -1.0, SOL, -90), *[('spots', s, -0.95, HAUT - 0.01) for s in (1.2, 3.4, 5.6, 7.4)], ('suspension-laiton', 4.6, -1.5, 2.15), ('suspension-noire', 6.12, -1.5, 2.15), ('suspension-corail', 7.6, -1.9, 2.15)]


# ---------------------------------------------------------------- l'adresse
def salle(A, panneaux, estrades=(), comptoir=None, sol='chene', mur='mur', meuble='chene', estrade=None, tapis=None, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes. `panneaux` : ceux du mur du fond, de gauche à droite, par leur nom (`PANNEAUX`), `None` pour un mur nu, un `~` au bout pour
    le retourner ; ils gardent leur taille, le mur (`mur`, une matière ou une couleur) prend le reste en trumeaux égaux. `estrades` : [(s0, s1)] derrière les glaces, dessus à
    `VITRINE` ; `comptoir` : (s0, s1) ; `sol`, `meuble`, `estrade` (sinon celle du meuble) : leurs matières ; `tapis` : (s0, s1, d0, d1, couleur)."""
    s0, s1 = 0.06, A.L - 0.06; y = (haut - SOL) / (HAUT - SOL); g = (s1 - s0 - PAN * len(panneaux)) / (len(panneaux) + 1)
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    if g < -1e-6: raise SystemExit('%s : %d panneaux de %.2f m ne tiennent pas sur %.2f m' % (A.cle, len(panneaux), PAN, s1 - s0))
    with A.dedans():
        E.piece(A, prof, haut, sol, mur, 'mur', 2.62, 0, 0.42 if sol == 'chene' else 0.0); A.part = 'mur'; s = s0
        for x, nom in [(s0 + g + (PAN + g) * k, n) for k, n in enumerate(panneaux) if n] + [(s1, None)]:
            if x - s > 1e-3: A.pan(s, x, SOL, haut, -prof, mur, 1.4)
            if nom is None: break
            k = PANNEAUX.index(nom.rstrip('~')); x0, x1 = k / len(PANNEAUX) + 0.0008, (k + 1) / len(PANNEAUX) - 0.0008; x0, x1 = (x1, x0) if nom.endswith('~') else (x0, x1); s = x + PAN; A.face([(x, -prof, SOL), (s, -prof, SOL), (s, -prof, haut), (x, -prof, haut)], ('fond', (x0, 0, x1, y)), (0, 1, 0))
        for a, b in estrades: A.part = 'estrade'; A.bloc(a, b, -0.95, -0.06, VITRINE - 0.05, VITRINE, estrade or meuble, 'ha', 0.7); A.pan(a, b, SOL, VITRINE - 0.05, -0.95, estrade or meuble, dos=True)
        if comptoir:
            a, b = comptoir; n = max(1, round((b - a) / 0.9)); w = (b - a - 0.04) / n; A.part = 'comptoir'; A.bloc(a, b, -2.2, -1.7, SOL, COMPTOIR - 0.045, meuble, 'fgd', 0.7); A.bloc(a - 0.03, b + 0.03, -2.23, -1.66, COMPTOIR - 0.045, COMPTOIR, 'c-laque' if meuble != 'c-laque' else 'chene', 'fgdh', 0.7)
            for k in range(n): E.panneau(A, a + 0.02 + w * k + 0.02, a + 0.02 + w * (k + 1) - 0.02, SOL + 0.1, COMPTOIR - 0.09, -1.685, meuble, 0.016, 0.06)
        if tapis: a, b, d0, d1, c = tapis; A.part = 'tapis'; A.plat(a, b, d0, d1, SOL + 0.008, c, True, 0.7)
def poser(A, liste):
    """Les pièces de l'adresse : [(nom, s, d, z)], et un angle en degrés s'il y a lieu (positif : tournée vers la droite, vue de la rue)."""
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(panneaux=('niches', 'robes', None, 'chemises'), estrades=((0.45, 5.45), (5.45, 7.95)), comptoir=(6.8, 8.2))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        A.bloc(0.2, 8.2, -0.07, 0.08, SOL, 0.42, 'chene', 'fah'); A.bloc(0.2, 8.2, -0.07, 0.05, 2.59, 2.66, 'chene', 'fab')
        for a, b in ((0.0, 0.2), (2.79, 2.86), (5.38, 5.52), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'chene', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'chene', 'fbh'); A.face([(0, 0.15, 3.4), (L, 0.15, 3.4), (L, 1.2, 3.18), (0, 1.2, 3.18)], 'chene', (0, 0, 1)); A.pan(0, L, 2.76, 3.18, 1.2, 'chene')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    'etroite': dict(largeur=4.5, porte=(3.2, 4.3), salle=dict(panneaux=('chemises', 'costumes'), estrades=((0.2, 3.05),), mur='c-sauge', meuble='c-noyer', comptoir=(0.35, 1.55)), pieces=[      # chemisier, tailleur
        ('mannequin-costume', 0.65, -0.48, VITRINE, 8), ('mannequin-maille', 2.6, -0.52, VITRINE, -14), ('gradin-chene', 1.65, -0.42, VITRINE), ('chemises-blanches', 1.65, -0.42, VITRINE + 0.42, 5), ('souliers', 1.2, -0.28, VITRINE, 25), ('chemises-bleues', 2.08, -0.3, VITRINE, -8),
        ('portant-vestes', 2.75, -1.75, SOL, -12), ('caisse', 0.78, -1.95, COMPTOIR), ('etagere-noyer', 4.43, -1.9, SOL, -90), ('chapeau-feutre', 1.37, -1.88, COMPTOIR), ('suspension-laiton', 1.65, -1.0, 2.15), ('spots', 0.95, -0.95, HAUT - 0.01), ('spots', 2.6, -0.95, HAUT - 0.01)]),
    'large': dict(largeur=11.0, porte=(4.9, 6.1), salle=dict(panneaux=('couleurs', 'robes', None, 'chemises', 'niches', None), estrades=((0.2, 4.7), (6.3, 10.8)), comptoir=(5.0, 6.4), mur='mur', meuble='c-laque', estrade='chene', tapis=(1.4, 3.9, -2.5, -1.1, 'c-ciel')),      # décontracté et enfant
        lampes=[*LAMPES, (9.0, -1.5, 2.6, 1.2), (10.2, -1.5, 2.6, 1.0), (9.2, -0.25, 2.6, 0.9), (10.4, -0.25, 2.6, 0.7), (9.4, -2.35, 2.7, 0.9)], pieces=[
        ('mannequin-jean', 0.8, -0.5, VITRINE, 10), ('cube-corail', 1.6, -0.4, VITRINE), ('buste-enfant-salopette', 2.3, -0.45, VITRINE, -10), ('buste-enfant-robe', 3.0, -0.55, VITRINE, 12), ('bottines-enfant', 1.6, -0.36, VITRINE + 0.3, 15), ('mannequin-robe', 4.05, -0.5, VITRINE, -12),
        ('buste-enfant-cire', 6.95, -0.45, VITRINE, 14), ('cube-canard', 7.55, -0.45, VITRINE), ('sac-vif', 7.55, -0.42, VITRINE + 0.44, -8), ('buste-maille', 9.95, -0.5, VITRINE, -14),
        ('portant-couleurs', 8.7, -1.55, SOL, -8), ('table-blanche', 3.3, -1.7, SOL), ('pile-vive', 2.95, -1.62, TABLE, 4), ('pile-jeans', 3.4, -1.65, TABLE, -6),
        ('cabine-corail', 4.42, -PROF + 0.02, SOL), ('caisse', 5.7, -1.95, COMPTOIR), ('suspension-corail', 3.3, -1.6, 2.15), ('spots', 9.0, -0.95, HAUT - 0.01), ('miroir', 9.9, -2.55, SOL, -6)]),
}
