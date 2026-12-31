"""Vraies sculptures (T492) : réduit un scan libre (glb) à deux niveaux légers, et les rend dans le format des modèles de paquet.

    python3 -I tools/lieux/commun/scans.py <nom> <scan.glb> [--planche image.png]   # réduit selon ŒUVRES, écrit scans/<nom>.json
    python3 -I tools/lieux/commun/scans.py --voir <scan.glb> image.png              # quatre vues du scan brut, pour choisir le recadrage

Chaîne : lecture, sommets soudés, redressement, recadrage (sol et socle ôtés), morceaux perdus ôtés, première réduction sur une grille, puis
fusion d'arêtes par quadriques d'erreur jusqu'au compte voulu ; normales prises sur le scan, occlusion mesurée dans 64 directions. Le fichier
brut n'entre jamais dans Git ; `scans/LICENCES.md` crédite chaque auteur. Repère d'une figure : x devant, y à sa gauche, z en haut, en mètres,
posée sur z = 0. À la construction d'un lieu : `verser(nom, m, niveau, teinte)`, comme `zones_tuileries_statues.verser` ; au-dessus de HAUT_MAX la figure est
divisée par `echelle(nom)`, que la copie remultiplie (le bois des arbres, qui porte les statues, étire tout modèle de plus de 3 m)."""
import base64
import heapq
import json
import math
import os
import struct
import sys
import zlib

import numpy as np

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scans')
MODELEES = os.path.join(os.path.dirname(ICI), 'figures')                                 # figures d'origine de `figures.py`, même format, aucun scan
HAUT_MAX, NIVEAUX = 2.85, (1200, 250)
# haut : axe vertical du fichier ; cap : degrés à tourner pour que la figure regarde vers x ; taille : hauteur réelle (m) après recadrage ;
# soin : au-dessus de cette fraction de la hauteur (la tête), l'erreur compte tant de fois plus ; niveaux : comptes de triangles ;
# coupe : garde ce qui est entre ces fractions (x0, x1, y0, y1, z0, z1) de la boîte redressée ; tourne : degrés, après le recadrage
_B = lambda z: (0, 1, 0, 1, z, 1)
OEUVRES = {
    'louis-xiv': dict(cap=0, taille=3.6, coupe=_B(0.29), soin=(0.72, 12), niveaux=(3600, 700)),
    'montaigne': dict(cap=180, taille=3.15, coupe=_B(0.42), soin=(0.84, 25), niveaux=(1200, 160)),
    'goethe': dict(cap=180, taille=3.15, coupe=(0, 0.74, 0, 0.47, 0.03, 1), soin=(0.84, 40), niveaux=(1200, 220)),
    'schiller': dict(cap=180, taille=3.15, coupe=(0, 1, 0.475, 1, 0.03, 1), soin=(0.84, 40), niveaux=(1200, 220)),
    'rude': dict(cap=0, taille=3.15, coupe=(0.3, 1, 0, 1, 0.18, 1), soin=(0.84, 30), niveaux=(1200, 160)),
    'france-victorieuse': dict(cap=90, taille=2.8, coupe=_B(0.59), soin=(0.78, 12), niveaux=(2000, 400)),
    'thesee': dict(cap=90, taille=2.8, soin=(0.82, 6), niveaux=(1800, 350)),
    'trois-nymphes': dict(cap=90, taille=1.6, coupe=_B(0.3), soin=(0.83, 10), niveaux=(2400, 450)),
    'montagne': dict(cap=90, taille=1.7, coupe=_B(0.31), soin=(0.72, 6)),
    'action-enchainee': dict(cap=90, taille=2.15, coupe=_B(0.14), soin=(0.84, 15)),
    'hommage-cezanne': dict(cap=90, taille=1.4, coupe=_B(0.25), soin=(0.72, 12)),
    'retour-de-chasse': dict(cap=90, taille=2.5, coupe=_B(0.47), soin=(0.7, 6), niveaux=(1500, 300)),
    'faune-chevreau': dict(cap=90, taille=1.9, soin=(0.78, 12), niveaux=(1500, 300)),
}
# l'arc du Carrousel : un seul scan, l'axe du jardin est l'axe y après `cap` ; une unité du scan vaut ARC mètres (19,5 m de large et
# 14,6 m de haut, quadrige non compris) ; boîtes prises sur ce scan
ARC, _BOITE = 0.444, ((-25.59, 51.18), (-18.08, 36.16), (0.0, 45.87))


def _arc(x0, x1, y0, y1, z0, z1, **k): return dict(cap=27, coupe=[(v - _BOITE[i // 2][0]) / _BOITE[i // 2][1] for i, v in enumerate((x0, x1, y0, y1, z0, z1))], metre=ARC, **k)


# les huit soldats, façade du Louvre puis façade du jardin, chacune de gauche à droite pour qui la regarde
for _nom, _x, _s in zip(('cuirassier', 'dragon', 'chasseur', 'carabinier', 'grenadier', 'carabinier-ligne', 'canonnier', 'sapeur'), (17.7, 7.2, -7.95, -18.65, -18.65, -7.95, 7.2, 17.7), (1, 1, 1, 1, -1, -1, -1, -1)):
    OEUVRES['soldat-' + _nom] = _arc(_x - 1.9, _x + 1.9, *sorted((_s * 8.3, _s * 11.4)), 28.2, 34, tourne=-90 * _s, morceau=0.4, soin=(0.8, 8), niveaux=(700, 160))


# ---------------------------------------------------------------------------------------------- lecture
def lire(chemin):
    """Sommets et triangles d'un glb (toutes ses mailles, poses des nœuds appliquées), axe vertical y."""
    b = open(chemin, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; J = json.loads(b[20:20 + n]); B = memoryview(b)[28 + n:]
    TYPE = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}

    def tableau(i, k):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = np.dtype(TYPE[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); pas = v.get('byteStride') or t.itemsize * k
        return np.ndarray((a['count'], k), t, B, o, (pas, t.itemsize)).copy()

    def pose(d):
        if 'matrix' in d: return np.array(d['matrix'], float).reshape(4, 4).T
        x, y, z, w = d.get('rotation', (0, 0, 0, 1)); M = np.eye(4)
        R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        M[:3, :3] = R * np.array(d.get('scale', (1, 1, 1))); M[:3, 3] = d.get('translation', (0, 0, 0)); return M

    V, T, k = [], [], 0; pile = [(i, np.eye(4)) for i in J['scenes'][J.get('scene', 0)]['nodes']]
    while pile:
        i, M = pile.pop(); d = J['nodes'][i]; M = M @ pose(d); pile += [(c, M) for c in d.get('children', [])]
        for p in J['meshes'][d['mesh']]['primitives'] if 'mesh' in d else []:
            if p.get('mode', 4) != 4: continue
            v = tableau(p['attributes']['POSITION'], 3).astype(float); t = tableau(p['indices'], 1).reshape(-1, 3) if 'indices' in p else np.arange(len(v)).reshape(-1, 3)
            V.append(v @ M[:3, :3].T + M[:3, 3]); T.append(t.astype(np.int64) + k); k += len(v)
    return souder(np.concatenate(V), np.concatenate(T))


def _regrouper(cle):
    _, i, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True); return i, inv.reshape(-1)


def souder(V, T):
    i, inv = _regrouper(np.round((V - V.min(0)) / np.ptp(V, 0).max() * 2e5).astype(np.int64)); return nettoyer(V[i], inv[T])


def nettoyer(V, T):
    """Ôte les triangles plats ou doublés et les sommets sans triangle."""
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    if len(T): T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]
    u, inv = np.unique(T, return_inverse=True); return V[u], inv.reshape(-1, 3)


def morceaux(V, T, part):
    """Garde les morceaux d'au moins `part` de la surface du plus grand."""
    e = np.arange(len(V))
    while True:
        m = e[T].min(1); f = e.copy()
        for c in range(3): np.minimum.at(f, T[:, c], m)
        f = f[f]
        if (f == e).all(): break
        e = f
    aire = np.bincount(e[T[:, 0]], np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1), len(V))
    return nettoyer(V, T[aire[e[T[:, 0]]] >= part * aire.max()])


def _tourner(V, a): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return V @ [[c, s, 0], [-s, c, 0], [0, 0, 1]]


def dresser(V, T, o):
    """Repère du jeu : x devant, y à gauche, z en haut ; recadre, pose sur z = 0 et met à la taille réelle."""
    V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) if o.get('haut', 'y') == 'y' else V
    V = _tourner(V, o.get('cap', 0))
    f = (V - V.min(0)) / np.ptp(V, 0); q = o.get('coupe', (0, 1, 0, 1, 0, 1)); ok = np.all([(f[:, a] >= q[2 * a]) & (f[:, a] <= q[2 * a + 1]) for a in range(3)], 0)
    V, T = morceaux(*nettoyer(V, T[ok[T].all(1)]), o.get('morceau', 0.05))
    V = V - [*(V.min(0) + V.max(0))[:2] / 2, V[:, 2].min()]
    V = _tourner(V, o.get('tourne', 0))
    return V * (o['taille'] / V[:, 2].max() if 'taille' in o else o.get('metre', 1)), T


# ---------------------------------------------------------------------------------------------- réduction
def _quadriques(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); a = np.linalg.norm(n, axis=1); n = n / np.maximum(a, 1e-30)[:, None]
    p = np.c_[n, -(n * V[T[:, 0]]).sum(1)]; K = p[:, :, None] * p[:, None, :] * a[:, None, None]; Q = np.zeros((len(V), 4, 4))
    for c in range(3): np.add.at(Q, T[:, c], K)
    return Q


def grille(V, T, vise):
    """Première réduction : une case, un sommet (moyenne des siens), jusqu'à environ `vise` triangles."""
    if len(T) <= vise: return V, T
    a, b = 1e-3, 0.2
    for _ in range(12):
        c = math.sqrt(a * b); i, inv = _regrouper(np.floor(V / (c * np.ptp(V, 0).max())).astype(np.int64)); n = np.bincount(inv)
        W = np.stack([np.bincount(inv, V[:, k]) / n for k in range(3)], 1); r = nettoyer(W, inv[T])
        if len(r[1]) > vise: a = c
        else: b = c
    return r


def reduire(V, T, vise, soin=(2.0, 1.0)):
    """Fusions d'arêtes par quadriques (Garland et Heckbert) ; refuse celles qui retournent un triangle ; un bord ouvert est tenu par des plans dressés."""
    Q = _quadriques(V, T) * np.where(V[:, 2] > soin[0] * V[:, 2].max(), soin[1], 1.0)[:, None, None]; aretes = {}
    for t in T.tolist():
        for i in range(3): a, b = t[i], t[(i + 1) % 3]; k = (min(a, b), max(a, b)); aretes.setdefault(k, []).append(t)
    for (a, b), f in aretes.items():
        if len(f) > 1: continue
        d = V[b] - V[a]; n = np.cross(d, np.cross(V[f[0][1]] - V[f[0][0]], V[f[0][2]] - V[f[0][0]])); L = np.linalg.norm(n)
        if L > 1e-15: n = n / L; p = np.r_[n, -n @ V[a]]; K = np.outer(p, p) * (d @ d) * 3; Q[a] += K; Q[b] += K
    V = [v for v in V]; faces = {i: t for i, t in enumerate(T.tolist())}; autour = [set() for _ in V]; age = [0] * len(V); tas = []
    for i, t in faces.items():
        for s in t: autour[s].add(i)

    def cout(a, b):
        q = Q[a] + Q[b]; A = q[:3, :3] + np.eye(3) * 1e-6 * np.trace(q[:3, :3]); m = (V[a] + V[b]) / 2; e = lambda p: float(p @ q[:3, :3] @ p + 2 * q[:3, 3] @ p + q[3, 3])
        cand = [V[a], V[b], m]
        try:
            p = np.linalg.solve(A, -q[:3, 3] + 1e-6 * np.trace(q[:3, :3]) * m)
            if np.linalg.norm(p - m) < 1.5 * np.linalg.norm(V[a] - V[b]): cand.append(p)
        except np.linalg.LinAlgError: pass
        x = [e(p) for p in cand]; i = int(np.argmin(x)); heapq.heappush(tas, (max(x[i], 0) + 1e-9 * float((V[a] - V[b]) @ (V[a] - V[b])), a, b, age[a], age[b], tuple(cand[i])))

    for laxe in (0, 1, 2):                       # la grille soude parfois deux plis : ce qui reste bloqué est repris avec des règles plus souples
        tas.clear()
        for a, b in {(min(t[i], t[i - 1]), max(t[i], t[i - 1])) for t in faces.values() for i in range(3)}: cout(a, b)
        _fondre(V, Q, faces, autour, age, tas, cout, vise, laxe)
    return nettoyer(np.array(V), np.array(list(faces.values())))


def _fondre(V, Q, faces, autour, age, tas, cout, vise, laxe):
    while len(faces) > vise and tas:
        _, a, b, ga, gb, p = heapq.heappop(tas)
        if ga != age[a] or gb != age[b]: continue
        p = np.array(p); commun = autour[a] & autour[b]; va = {s for i in autour[a] for s in faces[i]}; vb = {s for i in autour[b] for s in faces[i]}
        if len(va & vb) - 2 > len(commun) + 2 * laxe: continue
        mauvais = False
        for i in (autour[a] | autour[b]) - commun:
            P = [V[s] for s in faces[i]]; R = [p if s in (a, b) else V[s] for s in faces[i]]; n0, n1 = (_croix(X) for X in (P, R)); l0, l1 = math.hypot(*n0), math.hypot(*n1)
            if l1 < 1e-14 or n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < (0.2, 0.0, -0.5)[laxe] * l0 * l1: mauvais = True; break
        if mauvais: continue
        for i in commun:
            for s in faces[i]: autour[s].discard(i)
            del faces[i]
        for i in list(autour[b]): faces[i] = [a if s == b else s for s in faces[i]]; autour[a].add(i)
        autour[b] = set(); V[a] = p; Q[a] = Q[a] + Q[b]; age[a] += 1; age[b] = -1
        for s in {s for i in autour[a] for s in faces[i]} - {a}: cout(min(a, s), max(a, s))


def _croix(P):
    (a, b, c), (d, e, f), (g, h, i) = P; u, v, w, x, y, z = d - a, e - b, f - c, g - a, h - b, i - c; return v * z - w * y, w * x - u * z, u * y - v * x


# ---------------------------------------------------------------------------------------------- normales, occlusion
def normales(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.stack([sum(np.bincount(T[:, c], n[:, k], len(V)) for c in range(3)) for k in range(3)], 1)
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-30)[:, None]


def semer(V, T, n, *vals):
    """`n` points au hasard (graine fixe) sur la surface, avec les valeurs de sommet mêlées."""
    g = np.random.default_rng(7); a = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); t = T[g.choice(len(T), n, p=a / a.sum())]
    u, v = g.random((2, n)); m = u + v > 1; u[m], v[m] = 1 - u[m], 1 - v[m]; w = np.stack([1 - u - v, u, v], 1)
    return [(x[t] * w.reshape(n, 3, *[1] * (x.ndim - 1))).sum(1) for x in (V, *vals)]


def occlusion(P, N, S, directions=64, cote=200):
    """Part de ciel vue par chaque point `P` de normale `N`, la surface étant donnée par les points `S` ; 1 = rien devant."""
    P = P + N * 0.012 * np.ptp(S[:, 2]); vu, tot = np.zeros(len(P)), np.zeros(len(P)); lo, r = S.min(0), np.linalg.norm(np.ptp(S, 0)); mi = lo + np.ptp(S, 0) / 2
    for k in range(directions):
        z = 1 - (k + 0.5) / directions * 1.15; a = k * 2.399963; h = math.sqrt(1 - z * z); d = np.array([h * math.cos(a), h * math.sin(a), z]); u = np.cross(d, [0, 0, 1.0] if h > 0.1 else [1.0, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u)
        case = lambda X: np.clip((((X - mi) @ np.stack([u, v], 1)) / r + 0.5) * cote, 0, cote - 1).astype(int) @ [cote, 1]
        prof = np.full(cote * cote, -1e9); np.maximum.at(prof, case(S), (S - mi) @ d); w = np.maximum(N @ d, 0); vu += w * ((P - mi) @ d >= prof[case(P)] - 0.012 * r); tot += w
    return np.where(tot > 0, vu / np.maximum(tot, 1e-9), 0.3)


def habiller(V, T, S, NS):
    """Normale de chaque sommet : moyenne de celles du scan autour de lui, du même côté ; occlusion mesurée sur le scan."""
    N0 = normales(V, T); N = N0.copy(); ray = 0.35 * np.median(np.linalg.norm(V[T[:, 0]] - V[T[:, 1]], axis=1))
    for i, p in enumerate(V):
        d = ((S - p) ** 2).sum(1); m = (d < max(ray ** 2, np.partition(d, 24)[24])) & (NS @ N0[i] > 0)
        if m.any(): n = NS[m].mean(0) + 0.25 * N0[i]; N[i] = n / np.linalg.norm(n)
    return N, occlusion(V, N, S)


# ---------------------------------------------------------------------------------------------- donnée rangée
def fabriquer(nom, chemin): V, T = dresser(*lire(chemin), OEUVRES[nom]); return ranger(nom, V, T, OEUVRES[nom])


def ranger(nom, V, T, o, dossier=ICI):
    """Réduit une figure dressée aux deux niveaux de `o`, l'habille (normales, occlusion) et l'écrit dans <dossier>/<nom>.json."""
    brut = len(T); S, NS = semer(V, T, 160000, normales(V, T)); NS /= np.maximum(np.linalg.norm(NS, axis=1), 1e-9)[:, None]
    W, L = grille(V, T, 14000), []
    for vise in o.get('niveaux', NIVEAUX): W = reduire(*W, vise, o.get('soin', (2.0, 1.0))); v, t = W; v = v * [1, 1, V[:, 2].max() / v[:, 2].max()]; L.append((v, *habiller(v, t, S, NS), t))
    return (V, T), ecrire(nom, L, brut, dossier)


def ecrire(nom, niveaux, brut, dossier=None):
    """Range des niveaux [(sommets, normales, occlusion, triangles)] dans <dossier>/<nom>.json."""
    d = dict(nom=nom, brut=brut, niveaux=[]); code = lambda x, ty: base64.b64encode(zlib.compress(x.astype(ty).tobytes(), 9)).decode()
    for v, n, a, t in niveaux: ech = float(np.abs(v).max() / 32767); d['niveaux'].append(dict(sommets=len(v), triangles=len(t), pas=ech, p=code(np.round(v / ech), '<i2'), n=code(np.round(n * 127), 'i1'), o=code(np.round(np.clip(a, 0, 1) * 255), 'u1'), i=code(t, '<u2')))
    json.dump(d, open(os.path.join(dossier or MODELEES, nom + '.json'), 'w'), separators=(',', ':')); return d


def suite(T):
    """Triangles rangés de voisin en voisin, et l'ordre des sommets qui en sort : le même maillage, qui se comprime mieux. Rend (triangles renumérotés, ordre)."""
    par = {}
    for i, t in enumerate(T.tolist()):
        for s in t: par.setdefault(s, []).append(i)
    L, reste, sortie, num = T.tolist(), set(range(len(T))), [], {}
    while reste:
        file = [min(reste)]
        while file:
            i = file.pop()
            if i not in reste: continue
            reste.discard(i); t = L[i]; k = next((k for k in range(3) if t[k] not in num), 0); t = t[(k + 1) % 3:] + t[:(k + 1) % 3]
            for s in t: num.setdefault(s, len(num))
            sortie.append([num[s] for s in t]); v = sorted({j for s in t for j in par[s] if j in reste}, key=lambda j: (-sum(s in num for s in L[j]), -max(num.get(s, -1) for s in L[j]))); file += v[::-1]
    return np.array(sortie), np.array(sorted(num, key=num.get))


def charger(nom, niveau=0):
    """(positions, normales, occlusion, triangles) d'une œuvre réduite, dans son repère et en mètres, sommets et triangles rangés par `suite`."""
    d = json.load(open(next(f for f in (os.path.join(q, nom + '.json') for q in (ICI, MODELEES)) if os.path.exists(f))))['niveaux'][niveau]; lu = lambda k, ty: np.frombuffer(zlib.decompress(base64.b64decode(d[k])), ty)
    T, o = suite(lu('i', '<u2').reshape(-1, 3).astype(int)); return (lu('p', '<i2').reshape(-1, 3) * d['pas'])[o], lu('n', 'i1').reshape(-1, 3)[o] / 127.0, lu('o', 'u1')[o] / 255.0, T


def echelle(nom):
    """Facteur à rendre à la copie : 1 sous HAUT_MAX."""
    return max(1.0, max(charger(nom, k)[0][:, 2].max() for k in (0, 1)) / HAUT_MAX)


def verser(nom, m, niveau=0, teinte=(0.70, 0.66, 0.58), creux=0.35):
    """Remplit le modèle `m` (position, normal, color, index ; repère du rendu). `teinte` : couleur linéaire,
    ou fonction des sommets en mètres (n × 3) qui en rend une par sommet (Victoires dorées du quadrige) ; `creux` : ce qu'il en reste au fond d'un pli."""
    V, N, O, T = charger(nom, niveau); c = (creux + (1 - creux) * O)[:, None] * (teinte(V) if callable(teinte) else np.array(teinte)); V = V / echelle(nom); k = m.n(); rendu = lambda X: np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1).reshape(-1).tolist()
    m.a['position'] += rendu(V); m.a['normal'] += rendu(N); m.a['color'] += c.reshape(-1).tolist(); m.idx += (T.reshape(-1) + k).tolist()


# ---------------------------------------------------------------------------------------------- planche
def vue(V, T, N, O, cap, haut, larg, etendue, teinte=(205, 198, 184)):
    """Image (haut × larg) d'une maille, l'œil à `cap` degrés de sa face, un peu en dessous ; soleil de côté."""
    P, n, o = semer(V, T, 1200000, N, O[:, None]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; a = math.radians(cap); d = np.array([math.cos(a), math.sin(a), -0.08]); u = np.array([-math.sin(a), math.cos(a), 0])
    k = haut / etendue; x = (P @ u * k + larg / 2).astype(int); y = (haut - 4 - (P[:, 2]) * k * 0.96).astype(int); ok = (x >= 0) & (x < larg) & (y >= 0) & (y < haut); s = np.array([math.cos(a + 0.9) * 0.7, math.sin(a + 0.9) * 0.7, 0.7]); s /= np.linalg.norm(s)
    l = (0.38 * (0.75 + 0.25 * n[:, 2]) + 0.75 * np.maximum(n @ s, 0)) * (0.35 + 0.65 * o[:, 0]); im = np.full((haut, larg, 3), 96, np.uint8); q = np.nonzero(ok)[0]; q = q[np.argsort((P @ d)[q])]
    im[y[q], x[q]] = np.clip(l[q, None] * teinte, 0, 255); return im


def planche(brut, nom, fichier, caps=(20, 110, 200, 290), haut=420):
    from PIL import Image
    L = [(*brut, normales(*brut), np.ones(len(brut[0])))] if brut else []
    for k in (0, 1) if nom else (): V, N, O, T = charger(nom, k); L.append((V, T, N, O))
    e = max(L[0][0][:, 2].max(), np.ptp(L[0][0][:, :2], 0).max() * 1.12); w = int(haut * 1.0)
    Image.fromarray(np.concatenate([np.concatenate([vue(*m, c, haut, w, e * 1.04) for c in caps], 1) for m in L])).save(fichier)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--voir': planche(dresser(*lire(a[1]), json.loads(a[3]) if len(a) > 3 else {'morceau': 0}), None, a[2], (0, 90, 180, 270), 300)
    else:
        brut, d = fabriquer(a[0], a[1]); print(a[0], d['brut'], '->', [n['triangles'] for n in d['niveaux']], os.path.getsize(os.path.join(ICI, a[0] + '.json')), 'octets')
        if '--planche' in a: planche(brut, a[0], a[a.index('--planche') + 1])
