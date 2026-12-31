"""Deux œuvres récentes du jardin évoquées, pas copiées (B876) : à la place de « La Foule » un groupe serré de marcheurs en manteau, à celle de « Force et
Tendresse » deux pierres dressées, taillées à gros éclats, l'une penchée sur l'autre. Compositions d'origine, faites de capsules fondues et de facettes : seuls la
matière, la taille et le sujet sont ceux du relevé. Pour les retirer : les trois appels à `EVO` de `carrousel.py`, puis rebâtir `carrousel`.

    python3 tools/lieux/commun/evocations.py [nom…] [--planche image.png]   # écrit figures/<nom>.json

Repère d'une figure : x devant, y à sa gauche, z en haut, en mètres."""
import math
import os
import sys

import numpy as np

sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map')]
import figures as FG  # noqa: E402
import scans  # noqa: E402
import statues_carrousel as STA  # noqa: E402
from zones_outils import Maille  # noqa: E402


def marcheur(x, y, h=1.7, cap=0.0, pas=1, chapeau=False, main=0.0):
    """Capsules d'un passant en manteau, `cap` en degrés ; `pas` : la jambe qui avance ; `main` : le bras tendu vers l'épaule de devant."""
    k = h / 1.7; c, s = math.cos(math.radians(cap)), math.sin(math.radians(cap)); P = lambda a, b, z: (x + (a * c - b * s) * k, y + (a * s + b * c) * k, z * k); L = []
    A = lambda p, q, r, t: L.append((P(*p), P(*q), r * k, t * k)); f = 0.17 * pas
    for q in (1, -1): A((q * f, q * 0.09, 0.05), (0.02, q * 0.08, 0.72), 0.062, 0.09); A((q * f, q * 0.09, 0.045), (q * f + 0.15, q * 0.11, 0.035), 0.05, 0.042)
    A((0.0, 0, 0.62), (0.05, 0, 1.12), 0.185, 0.15); A((-0.03, 0.05, 0.52), (0.04, 0.03, 1.0), 0.17, 0.13); A((0.07, -0.13, 1.33), (0.07, 0.13, 1.33), 0.088, 0.088); A((0.05, 0, 1.12), (0.07, 0, 1.32), 0.155, 0.13)
    A((0.09, 0, 1.42), (0.11, 0, 1.5), 0.055, 0.055); A((0.12, 0, 1.56), (0.125, 0, 1.62), 0.085, 0.088); A((0.2, 0, 1.565), (0.215, 0, 1.55), 0.016, 0.014)
    for q in (1, -1):
        e = (0.08 - q * f * 0.75, q * 0.25, 1.06); m = (0.24 - q * f * 0.8, q * 0.22, 0.86)
        if q * main > 0: e, m = (0.24, q * 0.22, 1.14), (0.5, q * 0.14, 1.24)
        A((0.07, q * 0.19, 1.33), e, 0.066, 0.055); A(e, m, 0.054, 0.042)
    if chapeau: A((0.1, 0, 1.675), (0.13, 0, 1.68), 0.13, 0.13)
    return L


def marcheurs():
    """Trois marcheurs serrés, que `foule` répète : un devant, qui tend la main, deux derrière, de tailles et de pas différents."""
    M = [marcheur(0.42, 0.04, 1.74, 4, 1, False, 1), marcheur(-0.12, 0.44, 1.62, -8, -1, True), marcheur(-0.3, -0.36, 1.69, 9, 1)]
    return FG.melange(*[FG.pate(m, 0.03, 0.022, FG.plis(0.006, 34)) for m in M])


def pierre(h, l, e, graine, n=34):
    """Bloc dressé taillé à grands éclats : l'intersection de plans tirés autour d'un fuseau, donc des facettes franches."""
    r = np.random.RandomState(graine); pas = 0.05; lo = np.array([-e - 0.3, -l - 0.3, -0.15]); m = np.ceil((np.array([e + 0.3, l + 0.3, h + 0.2]) - lo) / pas).astype(int) + 1; X = np.stack(np.meshgrid(*[lo[k] + np.arange(m[k]) * pas for k in range(3)], indexing='ij'), -1); D = np.full(m, -9.0)
    for i in range(n):
        a, z = 2.4 * i + r.uniform(-0.3, 0.3), h * (i + 0.5) / n; t = z / h; g = (1.0 - 0.42 * t ** 2.2) * r.uniform(0.84, 1.04); u = np.array([math.cos(a) / e, math.sin(a) / l, r.uniform(-0.1, 0.34) + 0.5 * t ** 3]); c = np.array([math.cos(a) * e, math.sin(a) * l, 0]) * g + [0, 0, z]; u /= np.linalg.norm(u); D = np.maximum(D, (X - c) @ u)
    D = np.maximum(D, X[..., 2] - h * 0.97 + 0.35 * X[..., 1]); D = np.maximum(D, -0.1 - X[..., 2]); return FG.surface(D + FG.roche(0.012, 13)(X), lo, pas)


def pierres():
    """La grande penche vers la petite, qui s'y appuie presque : un jour étroit entre les deux."""
    a, b = pierre(2.75, 0.62, 0.5, 5), pierre(1.95, 0.5, 0.44, 12); return FG.melange(FG.tourner(FG.coucher(a, 0, 7), 0, (0, -0.62, -0.05)), FG.tourner(FG.coucher(b, 4, -9), 25, (0.12, 0.66, -0.05)))


FG.STATUES.update({'marcheurs': (marcheurs, 1.76, (1950, 210)), 'pierres-dressees': (pierres, 2.6, (230, 90))})

# les deux places : La Foule monte en vrai un escalier de la terrasse, qui n'existe pas dans le monde plat : elle est au pied de son mur, 4,5 m devant
FOULE, PIERRES = (665.0, -128.55, 90.0), (783.2, 121.3, 200.0)
GROUPES = ((1.15, 0.02, 0, 1.0), (0.1, 0.78, 14, 0.97), (0.02, -0.74, -11, 1.02), (-1.02, 0.1, -22, 0.98))   # avancée, écart, cap, taille des quatre groupes
SEUILS = [['marcheurs-loin', 26], ['', 95]]
DALLE = 0.16
TEINTE = (186, 172, 146)


def cuire(T):
    """La dalle de la foule et les deux pierres, dans la pierre `T` du lieu (aucun appel) ; rend ce que `statues_carrousel.cuire` rend."""
    x, y, _ = FOULE; T.bloc(x - 1.6, y - 1.85, x + 1.6, y + 1.95, 0, DALLE, (150, 139, 118), 'hsnoe'); r = [('foule', x, y + 0.05, math.pi / 2, DALLE, 1.9, 1.6, 1.9)]
    V, _, O, U = scans.charger('pierres-dressees', 0); x, y, cap = PIERRES; a = math.radians(cap); c, s = math.cos(a), math.sin(a); g = np.random.RandomState(3)
    for t in U:
        P = [(x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, max(p[2], STA.PIED)) for p in V[t]]; n = np.cross(np.subtract(P[1], P[0]), np.subtract(P[2], P[0]))
        if np.linalg.norm(n) > 1e-6: T.plan(P, TEINTE, tuple(n), (0.55 + 0.45 * float(O[t].mean())) * g.uniform(0.93, 1.05))
    lo, hi = V.min(0), V.max(0); return r + [('pierres', x, y, a, 0.0, (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, float(hi[2]))]


def foule():
    """Les quatre groupes de la foule : deux modèles de bronze et une seule suite de copies ; aucun triangle au-delà de 95 m."""
    M = []
    for k, n in enumerate(('marcheurs', 'marcheurs-loin')):
        V, N, O, U = scans.charger('marcheurs', k); m = Maille({'position': 3, 'normal': 3, 'color': 3}); rendu = lambda X: np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1).reshape(-1).tolist()
        m.a['position'] += rendu(V); m.a['normal'] += rendu(N); m.a['color'] += (STA._teinter(O, STA.BRONZE[0]) * STA._renvoi(N, math.radians(FOULE[2]))).reshape(-1).tolist(); m.idx += U.reshape(-1).tolist(); M.append(dict(nom=n, mat='z-statue', m=m, modele=True))
    x, y, cap = FOULE; a = math.radians(cap); c, s = math.cos(a), math.sin(a); poses = [v for u, w, h, k in GROUPES for v in (x + u * c - w * s, DALLE, -(y + u * s + w * c), a + math.radians(h), k)]
    return M, dict(nom='i-foule', modele='marcheurs', mat='z-statue', poses=poses, niveaux=SEUILS)


if __name__ == '__main__':
    a = sys.argv[1:]; noms = [n for n in a if n in ('marcheurs', 'pierres-dressees')] or ['marcheurs', 'pierres-dressees']
    for n in noms: FG.fabriquer(n)
    if '--planche' in a:
        f = a[a.index('--planche') + 1]; FG.planche(noms, f); FG.planche(noms, f.replace('.', '-loin.'), niveau=1)
