"""B1082 : le boulevard du carrefour (`maubeuge3`) file au-delà du cadre, sous ses quatre rangs d'arbres. `style.boulevard_loin` de la fiche, sur l'axe de
`carrefour.usure.axe` (u le long, v en travers) : `arbres` [u0, u1, v], le relevé de la Ville retenu ; `plein`, la distance au carrefour où un houppier
passe de quinze faces à trois, tournées vers lui (on n'approche jamais ce côté-là à moins de 40 m) ; `modele`, la hauteur du platane du jeu à l'échelle 1 ;
`essences` { genre : [teinte, largeur, hauteur] } ; `bords` [mur, bordure, bordure, mur], les v du sol hors du cadre. Les fronts viennent de `style.fuites`
(`rue_loin.py`, genre « nu »). Rien n'y est solide, rien n'y ouvre une matière ni un appel."""
import math

import rue_loin as RU
from zones_outils import lin

PAVE, DALLAGE = (112, 110, 108), (164, 158, 148)
PAS, Z = 4.0, -0.04                                                                # une maille du sol lointain, le long ; 4 cm sous la feuille, comme `rue_loin`
OMBRE = 0.52                                                                       # ce qui reste de clarté sous un houppier


class Axe:
    def __init__(self, axe):
        self.x, self.y, cap = axe; self.c, self.s = math.cos(math.radians(cap)), math.sin(math.radians(cap))

    def uv(self, x, y): return (x - self.x) * self.c + (y - self.y) * self.s, (y - self.y) * self.c - (x - self.x) * self.s
    def xy(self, u, v): return self.x + u * self.c - v * self.s, self.y + u * self.s + v * self.c


def trier(arbres, axe, q):
    """(ceux du boulevard, du plus proche du carrefour au plus loin ; les autres). Le plus proche d'abord : la profondeur écarte les feuilles qu'il cache."""
    u0, u1, large = q['arbres']; ici, reste = [], []
    for a in arbres:
        u, v = axe.uv(*a['p']); (ici if u0 <= u <= u1 and abs(v) <= large else reste).append(a)
    return sorted(ici, key=lambda a: (round(math.hypot(*axe.uv(*a['p'])), 1), *a['p'])), reste


def planter(B, arbres, axe, q):
    """Chaque arbre à sa place, à son genre et à sa hauteur du relevé. Rend [(x, y, rayon, hauteur)]."""
    r = []
    for a in arbres:
        x, y = (round(v, 2) for v in a['p']); u, v = axe.uv(x, y); ess = q['essences'].get(a.get('genre')); haut = a.get('haut') or 10
        ech = round(min(1.7, max(0.4, haut / q['modele'] / (ess[2] if ess else 1.0))), 3); h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; rot = round(h * 6.283, 3)
        B.poses.setdefault('platane', []).extend([x, 0.0, round(-y, 2), rot, ech]); ess = ess and tuple(tuple(e) if isinstance(e, list) else e for e in ess)
        if abs(u) <= q['plein']: B.H.arbre(x, y, rot, ech, ess)
        else: _leger(B.H, x, y, ech, ess, axe, -1 if u > 0 else 1)
        r.append((x, y, 3.4 * ech * (ess[1] if ess else 1.0), haut))
    return r


def _leger(H, x, y, ech, ess, axe, sens):
    """Houppier vu du seul carrefour : trois touffes d'une face, étagées, un peu tournées l'une par rapport à l'autre."""
    r = H.r; H.essence = ess and (ess[0], (x, y), *ess[1:]); cap = math.atan2(axe.s * sens, axe.c * sens)
    for z, l, h, k in ((8.0, 8.6, 6.0, 0.78), (11.2, 8.0, 6.6, 0.95), (13.6, 6.0, 5.4, 1.08)):
        a = cap - math.pi / 2 + 0.7 * (r.rand() - 0.5); H.carte((x + 1.2 * (r.rand() - 0.5), y + 1.2 * (r.rand() - 0.5), ech * z), (math.cos(a), math.sin(a), 0.0), (0.0, 0.0, 1.0), ech * l, ech * h, deux=False, k=k)
    H.essence = None


def sol(B, axe, q, arbres, ombre):
    """Trottoirs et chaussée hors du cadre, une couleur par sommet : clair au soleil, sombre là où tombe l'ombre d'un houppier ou d'un front."""
    b = q['bords']; coupes = ((b[0], (b[0] + b[1]) / 2, b[1]), (b[1], b[1] / 2, 0.0, b[2] / 2, b[2]), (b[2], (b[2] + b[3]) / 2, b[3])); P = [(a, h, rr, x, y) for x, y, rr, h in arbres for a in [0.62]]

    def clarte(x, y):
        t = 1.0
        for a, h, rr, tx, ty in P:
            d = math.hypot(x - tx - ombre[0] * h * a, y - ty - ombre[1] * h * a); t = min(t, OMBRE + (1 - OMBRE) * min(1.0, max(0.0, d / rr - 0.55)))
        return OMBRE * 0.92 if B.O.a_l_ombre(x, y, 0.1) else t

    for f in B.st['fuites']:
        g, d, w, _, long, *_ = RU.lire(f); bord = (g[0] + d[0]) / 2; sens = 1 if w[0] > 0 else -1; n = math.ceil((long + 2) / PAS)
        ligne = lambda k, v: (bord + sens * PAS * k, axe.y + (bord + sens * PAS * k - axe.x) * axe.s / axe.c + v / axe.c)
        for V, c in zip(coupes, (DALLAGE, PAVE, DALLAGE)):
            L = [[(*ligne(k, v), clarte(*ligne(k, v))) for v in V] for k in range(n + 1)]
            for A, C in zip(L, L[1:]):
                for i in range(len(V) - 1):
                    S = [A[i], C[i], C[i + 1], A[i + 1]]
                    B.V.face([(x, y, Z) for x, y, _ in S], (0, 0, 1), color=[[e * t for e in lin(c)] for *_, t in S])
