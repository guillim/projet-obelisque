"""Statues du bout des Tuileries et du jardin du Carrousel (T496, étape 2) : la vraie œuvre là où un scan libre existe (`scans/LICENCES.md`), sinon une figure
modelée d'après photos (`figures.py`), chacune à sa place d'OpenStreetMap (docs/details-louvre-sculptures.md), sur un socle à sa mesure.

Deux niveaux sans saut : un noyau (le niveau léger, rentré sous la surface) reste cuit dans la pierre du lieu, à toute distance et sans appel de dessin ; la
figure fine le recouvre à moins de PORTEE m et rétrécit vers son pied sur le dernier cinquième (`partPortee`)."""
import functools
import math

import numpy as np

import scans
import zones_tuileries_statues as ST
from jardin import PIERRE, PIERRE_B, Volumes
from zones_outils import VERS_SOLEIL as VS, Maille, lin

PORTEE = 30.0
PIED = 8 / 512                                                                           # pied des murs, au-dessus des 8 mm que le fondu devant la caméra ne retire jamais (B838)
MARBRE, BRONZE, PLOMB = (ST.MARBRE, (214, 208, 196)), ((0.13, 0.17, 0.13), (96, 112, 96)), ((0.17, 0.19, 0.20), (108, 114, 116))
CLAIRE = ((0.72, 0.62, 0.44), (218, 202, 172))                                           # pierre blonde des deux figures de Gérard
MIROIRS = {'histoire': 'france-victorieuse'}                                             # pendant : la figure en miroir, faute de scan redistribuable

# œuvre : (x, y, cap en degrés, matière, socle, hauteur du socle, [note]) ; caps : vers le bassin ou l'axe, supposés sauf ceux lus sur photo
OEUVRES = {
    'spartacus': (620.9, 13.3, -20, MARBRE, 'rond', 1.75), 'medee': (620.9, -12.3, 20, MARBRE, 'rond', 1.75), 'comedie': (633.2, 33.9, -46, MARBRE, 'classique', 1.9), 'cincinnatus': (633.1, -33.0, 46, MARBRE, 'classique', 1.9),
    'nessus': (654.7, 42.6, -90, MARBRE, 'long', 1.5), 'alexandre': (654.8, -41.6, 78, MARBRE, 'classique', 1.7), 'thesee': (675.8, 42.3, -90, MARBRE, 'long', 1.6), 'samaritain': (675.8, -41.7, 104, MARBRE, 'classique', 1.6),
    'cassandre': (697.6, 33.2, -134, MARBRE, 'classique', 1.6), 'pericles': (697.6, -31.9, 134, MARBRE, 'classique', 1.9), 'cain': (709.5, 13.4, 198, MARBRE, 'rond', 1.75), 'misere': (709.4, -12.2, 162, MARBRE, 'rond', 1.75),
    'tigre': (756.6, 64.8, 200, BRONZE, 'dalle', 0.8), 'tigresse': (756.4, -67.9, 160, BRONZE, 'dalle', 0.8), 'nymphe-chasse': (764.2, 14.2, 180, MARBRE, 'classique', 1.6), 'diane': (764.2, -13.2, 180, MARBRE, 'classique', 1.6),
    'jules-ferry': (747.0, 141.9, -90, MARBRE, 'classique', 2.2), 'retour-de-chasse': (777.0, 141.3, 180, BRONZE, 'long', 1.3), 'faune-chevreau': (678.0, 110.2, -90, MARBRE, 'classique', 1.4),
    'hommage-cezanne': (809.5, 61.1, 0, PLOMB, 'dalle', 0.7), 'port-vendres': (811.2, -61.3, 0, PLOMB, 'dalle', 0.7), 'air': (831.5, 24.0, -90, PLOMB, 'dalle', 0.75), 'riviere': (831.4, -22.9, 90, PLOMB, 'dalle', 0.6), 'ile-de-france': (853.6, -20.0, 90, BRONZE, 'bloc', 0.8),
    'baigneuse': (901.9, 25.3, -90, BRONZE, 'bloc', 0.75), 'venus': (902.6, 31.9, -90, BRONZE, 'bloc', 0.75), 'nymphe': (913.2, 32.8, -110, BRONZE, 'bloc', 0.75), 'pomone': (902.0, -23.6, 90, BRONZE, 'bloc', 0.75), 'ete': (902.8, -30.3, 90, BRONZE, 'bloc', 0.75),
    'trois-nymphes': (910.6, 64.7, -100, PLOMB, 'bloc', 0.6), 'montagne': (906.2, 75.1, -90, PLOMB, 'bloc', 0.7), 'douleur': (905.2, -63.8, 90, BRONZE, 'bloc', 0.6), 'jeune-fille': (906.9, -69.2, 90, BRONZE, 'dalle', 0.6), 'pomone-drapee': (905.4, -74.3, 90, BRONZE, 'bloc', 0.75),
    'mediterranee': (959.8, 66.6, -90, BRONZE, 'bloc', 0.6), 'nuit': (960.1, -65.2, 90, BRONZE, 'bloc', 0.6), 'action-enchainee': (998.9, 111.8, 180, BRONZE, 'bloc', 0.9),
    'france-victorieuse': (979.7, 28.2, 0, CLAIRE, 'haut', 3.3), 'histoire': (979.9, -27.0, 0, CLAIRE, 'haut', 3.3)}


@functools.cache
def _figure(nom, niveau):
    V, N, O, T = scans.charger(MIROIRS.get(nom, nom), niveau)
    if nom in MIROIRS: V, N, T = V * [1, -1, 1], N * [1, -1, 1], T[:, ::-1]
    return V, N, O, T


def emprise(nom): V = _figure(nom, 0)[0]; bas = V[V[:, 2] < 0.35 * V[:, 2].max()]; return bas.min(0)[:2], bas.max(0)[:2]


def noyau(nom):
    """Niveau léger, chaque sommet ramené sous la surface de la figure fine : le noyau ne perce pas."""
    V, N, _, T = _figure(nom, 0); W, _, O, U = _figure(nom, 1); S, M = scans.semer(V, T, 40000, N); M = M / np.maximum(np.linalg.norm(M, axis=1), 1e-9)[:, None]; W = W.copy(); marge = 0.012 * V[:, 2].max()
    for i, p in enumerate(W):
        for _ in range(3): k = ((S - W[i]) ** 2).sum(1).argmin(); d = (W[i] - S[k]) @ M[k]; W[i] = W[i] - M[k] * max(0.0, d + marge)
    return W, scans.normales(W, U), O, U


def _teinter(O, c, creux=0.35): return (creux + (1 - creux) * O)[:, None] * np.asarray(c)


def _renvoi(N, cap):
    """Gain chaud des faces à l'ombre (le gravier clair leur renvoie sa lumière ; sans lui la pierre y tire sur l'ardoise), pour une figure tournée de `cap` radians."""
    c, s = math.cos(cap), math.sin(cap); k = np.clip(0.55 - 0.9 * (N @ [VS[0] * c + VS[1] * s, -VS[0] * s + VS[1] * c, VS[2]]), 0, 1)[:, None]; return 1 + k * np.array([0.62, 0.5, 0.3])


def modele_fin(nom):
    """Figure fine en modèle de paquet, divisée par son échelle (le bois des arbres étire au-dessus de 3 m)."""
    V, N, O, T = _figure(nom, 0); m = Maille({'position': 3, 'normal': 3, 'color': 3}); e = echelle(nom); rendu = lambda X: np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1).reshape(-1).tolist()
    m.a['position'] += rendu(V / e); m.a['normal'] += rendu(N); m.a['color'] += (_teinter(O, OEUVRES[nom][3][0]) * _renvoi(N, math.radians(OEUVRES[nom][2]))).reshape(-1).tolist(); m.idx += T.reshape(-1).tolist(); return m


def echelle(nom): return max(1.0, _figure(nom, 0)[0][:, 2].max() / scans.HAUT_MAX)


def socle(m, genre, lo, hi, h):
    """Socle d'emprise lo..hi (repère de la figure) : dé mouluré, tambour rond, bloc nu de Maillol, dalle longue, haut piédestal."""
    (x0, y0), (x1, y1) = lo - 0.1, hi + 0.1; b = lambda e, z0, z1, c=PIERRE_B, f='snoe', k=1.0: m.bloc(x0 - e, y0 - e, x1 + e, y1 + e, z0, z1, c, f, k)
    if genre == 'rond':
        cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) / 2 * 1.08; P = lambda a, c, za, zb, coul, haut=False: m.prisme(cx, cy, a, c, za, zb, 16, coul, haut)
        P(r + 0.16, r + 0.16, 0, 0.22, PIERRE, True); P(r + 0.12, r, 0.22, 0.36, PIERRE_B); P(r, r, 0.36, h - 0.22, PIERRE_B); P(r, r + 0.12, h - 0.22, h - 0.1, PIERRE_B); P(r + 0.12, r + 0.12, h - 0.1, h, PIERRE_B, True); return
    if genre in ('bloc', 'dalle'):
        if genre == 'dalle': b(0.12, 0, 0.12, PIERRE, 'hsnoe')
        b(0, 0.12 if genre == 'dalle' else 0, h, PIERRE_B, 'hsnoe'); return
    b(0.2, 0, 0.24, PIERRE, 'hsnoe'); b(0.12, 0.24, 0.36, PIERRE_B, 'hsnoe')
    if genre == 'haut': b(0.06, 0.36, 1.0, PIERRE, 'hsnoe'); b(0.12, 1.0, 1.1, PIERRE_B, 'hsnoe')
    b(0, 0.36, h - 0.2); b(0.07, h - 0.2, h - 0.12, PIERRE_B, 'hbsnoe'); b(0.14, h - 0.12, h, PIERRE_B, 'hbsnoe', 1.04)


def cuire(T, F):
    """Socles et noyaux dans la pierre `T` (les noyaux de métal dans `F`) ; rend [(nom, x, y, cap, z, demi-long, demi-large, haut)]."""
    r = []
    for nom, (x, y, cap, (_, coul), genre, h) in OEUVRES.items():
        lo, hi = emprise(nom); a = math.radians(cap); ca, sa = math.cos(a), math.sin(a); m = Volumes(local=True); socle(m, genre, lo, hi, h)
        for dst, P, N, C, idx in ((T, np.array(m.a['position']).reshape(-1, 3), np.array(m.a['normal']).reshape(-1, 3), np.array(m.a['color']).reshape(-1, 3), m.idx), _noyau_rendu(nom, h, coul, a, T, F)):
            k = dst.n(); tour = lambda X: np.stack([X[:, 0] * ca + X[:, 2] * sa, X[:, 1], -X[:, 0] * sa + X[:, 2] * ca], 1); Q, M = tour(P) + [x, 0, -y], tour(N); Q[:, 1] = np.maximum(Q[:, 1], PIED); C = C.copy()
            if P is not None and idx is m.idx: dos = (M @ [VS[0], VS[2], -VS[1]] < 0.05) & (np.abs(M[:, 1]) < 0.5); C[dos] *= T.rv
            dst.a['position'] += Q.reshape(-1).tolist(); dst.a['normal'] += M.reshape(-1).tolist(); dst.a['color'] += C.reshape(-1).tolist(); dst.idx += [k + i for i in idx]
        d = 0.3 if genre in ('classique', 'long', 'rond', 'haut') else 0.13; V = _figure(nom, 0)[0]; W = V[V[:, 2] + h < 2.0]                        # solide : le socle, et ce qui en dépasse à hauteur d'homme
        lo, hi = np.minimum(lo - d, W.min(0)[:2]) if len(W) else lo - d, np.maximum(hi + d, W.max(0)[:2]) if len(W) else hi + d; c = (lo + hi) / 2
        r.append((nom, x + c[0] * ca - c[1] * sa, y + c[0] * sa + c[1] * ca, a, h, (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, h + V[:, 2].max()))
    return r


def _noyau_rendu(nom, h, coul, cap, T, F):
    V, N, O, U = noyau(nom); R = lambda X: np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1); P = R(V); P[:, 1] += h; return (T if coul[0] > 150 else F), P, R(N), _teinter(O, lin(coul), 0.45) * _renvoi(N, cap), U.reshape(-1).tolist()
