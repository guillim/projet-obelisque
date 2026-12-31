"""Statues modelées (T496, étape 2) : les œuvres du relevé dont aucun scan ne peut entrer dans le dépôt. Figures d'origine, de même pose, matière et taille que
l'œuvre vue sur photo, bâties sur le corps de base MakeHuman (CC0, comme les personnages du jeu) : pose par directions d'os, déformation par quaternions duaux,
chevelures, draperies et bêtes en pâte (capsules fondues), puis la même réduction que les scans (`scans.ranger`). Aucune géométrie ne vient d'un scan non libre.

    MPFB_DATA=<mpfb2>/src/mpfb/data python3 tools/lieux/commun/figures.py [nom…] [--planche image.png]   # écrit figures/<nom>.json

Repère d'une figure : x devant, y à sa gauche, z en haut, en mètres. Une direction d'os est donnée dans ce repère ; un bassin tourné n'emporte pas les membres."""
import math
import os
import sys

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'humans')]
import scans  # noqa: E402

os.makedirs(scans.MODELEES, exist_ok=True)

u_ = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def autour(axe, a):
    """Rotation de `a` radians autour de `axe`."""
    x, y, z = u_(axe); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def vers(a, b):
    """Plus courte rotation qui mène la direction `a` sur `b`."""
    a, b = u_(a), u_(b); w = np.cross(a, b); s, c = np.linalg.norm(w), a @ b
    return autour(w if s > 1e-6 else np.cross(a, [0.3, 0.5, 0.8]), math.atan2(s, c))


def tours(cap=0, avant=0, cote=0):
    """Cap (vers la gauche), penché en avant, penché vers la gauche, en degrés."""
    r = math.radians; return autour([0, 0, 1], r(cap)) @ autour([0, 1, 0], r(avant)) @ autour([1, 0, 0], -r(cote))


def _quat(R):
    m = [1 + R[0, 0] + R[1, 1] + R[2, 2], 1 + R[0, 0] - R[1, 1] - R[2, 2], 1 - R[0, 0] + R[1, 1] - R[2, 2], 1 - R[0, 0] - R[1, 1] + R[2, 2]]; i = int(np.argmax(m)); s = 2 * math.sqrt(m[i])
    a, b, c = (R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s; d, e, f = (R[0, 1] + R[1, 0]) / s, (R[0, 2] + R[2, 0]) / s, (R[1, 2] + R[2, 1]) / s
    return np.array([[s / 4, a, b, c], [a, s / 4, d, e], [b, d, s / 4, f], [c, e, f, s / 4]][i])


def _fois(p, q): a, b, c, d = np.moveaxis(p, -1, 0); e, f, g, h = np.moveaxis(q, -1, 0); return np.stack([a * e - b * f - c * g - d * h, a * f + b * e + c * h - d * g, a * g - b * h + c * e + d * f, a * h + b * g - c * f + d * e], -1)


# ---------------------------------------------------------------------------------------------- corps
MEMBRES = {'cuisse': 'thigh', 'mollet': 'calf', 'pied': 'foot', 'epaule': 'clavicle', 'bras': 'upperarm', 'avant': 'lowerarm', 'main': 'hand'}
_corps = {}


def corps(genre, forme):
    """(sommets de repos, triangles, os, poids) : adulte MakeHuman ; `forme` : {cible: dose} ajoutées."""
    cle = (genre, tuple(sorted(forme.items())))
    if cle not in _corps:
        import mh
        V, _, F, G = mh.load_obj(); u = 'maxmuscle-averageweight' if genre == 'male' else 'averagemuscle-averageweight'; V = V + mh.target('macrodetails/caucasian-%s-young' % genre) + mh.target('macrodetails/universal-%s-young-%s' % (genre, u))
        for k, dose in forme.items(): V = V + mh.target(k) * dose
        T = np.array([t for f, g in zip(F, G) if g == 'body' for q in [[c[0] for c in f]] for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))[:len(q) - 2]]); n = T.max() + 1
        W = np.zeros((n, len(mh.RIG))); noms = list(mh.RIG); R = lambda P: np.stack([P[..., 2], P[..., 0], P[..., 1]], -1) / 10
        for i, b in enumerate(noms):
            for v, w in mh.WEI.get(b, ()):
                if v < n: W[v, i] = w
        def lieu(b, bout): e = mh.RIG[b][bout]; return R(mh.cube(V, e['cube_name']) if 'cube_name' in e else V[e['vertex_indices']].mean(0))
        os_ = {b: (mh.RIG[b]['parent'], lieu(b, 'head'), lieu(b, 'tail')) for b in noms}
        _corps[cle] = R(V[:n]), T, os_, W / np.maximum(W.sum(1), 1e-9)[:, None], noms
    return _corps[cle]


def poser(genre, pose, forme=None):
    """Corps en pose : (sommets, triangles, repères des os {nom: (rotation, position)}), pieds ou dos posés sur z = 0."""
    forme = dict(forme or {}); V, T, B, W, noms = corps(genre, forme); R, P = {}, {}
    def suivre(b):
        if b in R: return
        pere, h, t = B[b]
        if not pere: R[b], P[b] = np.eye(3), h.copy(); return
        suivre(pere); Rp = R[pere]; P[b] = P[pere] + Rp @ (h - B[pere][1]); r = Rp
        if b == 'pelvis': r = tours(*pose.get('bassin', (0, 0, 0)))
        elif b.startswith('spine'): d = pose.get('dos', (0, 0, 0)); r = Rp @ tours(*(q / 3 for q in d))
        elif b in ('neck_01', 'head'): d = pose.get('tete', (0, 0, 0)); r = Rp @ tours(*(q / 2 for q in d))
        elif b[-2:] in ('_l', '_r'):
            c, s = b[:-2], b[-1]; fr = 'gd'['lr'.index(s)]
            for k, os_ in MEMBRES.items():
                if c == os_ and k + '_' + fr in pose:
                    d = pose[k + '_' + fr]; bout = B['middle_01_' + s][1] if k == 'main' else t; cible = u_(d[:3]); r = vers(Rp @ (bout - h), cible) @ Rp
                    if len(d) > 3: r = autour(cible, math.radians(d[3])) @ r
            if c[:-3] in ('index', 'middle', 'ring', 'pinky') and pose.get('doigts_' + fr):
                a = B['index_01_' + s][1] - B['pinky_01_' + s][1]; r = Rp @ autour(a * (-1 if s == 'l' else 1), math.radians(pose['doigts_' + fr]))
        R[b] = r
    for b in noms: suivre(b)
    q = np.array([_quat(R[b]) for b in noms]); t = np.array([P[b] - R[b] @ B[b][1] for b in noms]); d = 0.5 * _fois(np.c_[np.zeros(len(t)), t], q)
    ref = W.argmax(1); S = np.sign(np.einsum('ik,jk->ij', q[ref], q)); S[S == 0] = 1; A, D = (W * S) @ q, (W * S) @ d; n = np.linalg.norm(A, axis=1)[:, None]; A, D = A / n, D / n
    conj = A * [1, -1, -1, -1]; X = _fois(_fois(A, np.c_[np.zeros(len(V)), V]), conj)[:, 1:] + 2 * _fois(D, conj)[:, 1:]; bas = X[:, 2].min(); X[:, 2] -= bas; O = {b: (R[b], P[b] - [0, 0, bas], B[b]) for b in noms}
    O['tronc'] = np.isin(ref, [i for i, b in enumerate(noms) if b.startswith(('spine', 'pelvis', 'thigh', 'calf', 'foot', 'ball'))]); return X, T, O


def point(O, b, f=0.0, d=(0, 0, 0)):
    """Point d'un os : à la fraction `f` de sa longueur, décalé de `d` dans son repère de repos."""
    r, p, (_, h, t) = O[b]; return p + r @ ((t - h) * f + np.asarray(d, float))


# ---------------------------------------------------------------------------------------------- pâte : capsules fondues, puis surface
def pate(L, fondu=0.05, pas=0.02, ride=None):
    """Surface de capsules `L` [(a, b, ra, rb)] fondues entre elles sur `fondu` m ; `ride` : fonction des points, ajoutée à la distance (plis, poils, roche)."""
    L = [(np.asarray(a, float), np.asarray(b, float), ra, rb) for a, b, ra, rb in L]; lo = np.min([np.minimum(a - ra, b - rb) for a, b, ra, rb in L], 0) - 3 * pas - 0.04; hi = np.max([np.maximum(a + ra, b + rb) for a, b, ra, rb in L], 0) + 3 * pas + 0.04
    n = np.ceil((hi - lo) / pas).astype(int) + 1; X = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * pas for k in range(3)], indexing='ij'), -1); s = np.zeros(n)
    for a, b, ra, rb in L:
        d = b - a; h = np.clip(((X - a) @ d) / max(d @ d, 1e-9), 0, 1); e = np.linalg.norm(X - a - h[..., None] * d, axis=-1) - (ra + (rb - ra) * h); s += np.exp(np.clip(-e / fondu * 2.2, -60, 60))
    D = -np.log(np.maximum(s, 1e-30)) * fondu / 2.2
    if ride: D = D + ride(X)
    return surface(D, lo, pas)


def surface(D, lo, pas):
    """Surface D = 0 par un sommet par case traversée (surface nets), triangles tournés vers le dehors."""
    I = D < 0; c = [I[a:I.shape[0] - 1 + a, b:I.shape[1] - 1 + b, k:I.shape[2] - 1 + k] for a in (0, 1) for b in (0, 1) for k in (0, 1)]; som = np.sum(c, 0); act = (som > 0) & (som < 8); num = np.full(act.shape, -1); num[act] = np.arange(act.sum()); base = np.argwhere(act)
    P, N = np.zeros((len(base), 3)), np.zeros(len(base)); coin = [np.array([a, b, k]) for a in (0, 1) for b in (0, 1) for k in (0, 1)]
    for i in range(8):
        for ax in range(3):
            if coin[i][ax]: continue
            p, q = base + coin[i], base + coin[i] + np.eye(3, dtype=int)[ax]; dp, dq = D[tuple(p.T)], D[tuple(q.T)]; m = (dp < 0) != (dq < 0); f = np.where(m, dp / np.where(m, dp - dq, 1), 0)[:, None]; P += np.where(m[:, None], p + (q - p) * f, 0); N += m
    V = lo + P / N[:, None] * pas; T = []
    for ax in range(3):
        b, k = (ax + 1) % 3, (ax + 2) % 3; e = np.eye(3, dtype=int); p = np.argwhere(np.diff(I, axis=ax)); p = p[(p[:, b] > 0) & (p[:, k] > 0) & (p[:, b] < I.shape[b] - 1) & (p[:, k] < I.shape[k] - 1)]
        q = [num[tuple((p - e[b] * i - e[k] * j).T)] for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]; dedans = I[tuple(p.T)]
        for a_, b_, c_ in ((0, 1, 2), (0, 2, 3)): t = np.stack([q[a_], q[b_], q[c_]], 1); t[~dedans] = t[~dedans][:, ::-1]; T.append(t)
    return V, np.concatenate(T)


def melange(*M):
    k = 0; V, T = [], []
    for v, t in M: V.append(v); T.append(np.asarray(t) + k); k += len(v)
    return np.concatenate(V), np.concatenate(T)


roche = lambda e=0.05, f=9.0: lambda X: e * (np.sin(X[..., 0] * f + 1.3 * np.sin(X[..., 2] * f * 0.8)) * np.sin(X[..., 1] * f * 1.1 + 2) + 0.6 * np.sin(X[..., 2] * f * 1.7 + X[..., 0] * 5))
plis = lambda e=0.014, f=60.0, d=(0.2, 1, 0.15): lambda X: e * np.sin((X @ u_(d)) * f + 1.6 * np.sin(X[..., 2] * 7))


def cheveux(O, genre='chignon', k=1.0):
    """Chevelure en pâte autour du crâne : `chignon`, `boucles`, `casque`, `tresses`."""
    p = lambda x, y, z: point(O, 'head', 0, (x * k, y * k, z * k)); L = [(p(-0.012, 0.016, 0.125), p(-0.012, -0.016, 0.125), 0.079, 0.079), (p(-0.045, 0.018, 0.085), p(-0.045, -0.018, 0.085), 0.066, 0.066)]
    if genre == 'chignon': L += [(p(-0.118, 0.012, 0.075), p(-0.118, -0.012, 0.075), 0.036, 0.036)]
    if genre == 'casque': L += [(p(0.07, 0, 0.225), p(-0.09, 0, 0.215), 0.026, 0.032), (p(-0.09, 0, 0.215), p(-0.145, 0, 0.05), 0.032, 0.024), (p(0.06, 0.03, 0.15), p(0.06, -0.03, 0.15), 0.05, 0.05)]
    if genre == 'tresses': L += [(p(-0.085, 0.02, 0.06), p(-0.075, 0.03, -0.08), 0.036, 0.022), (p(-0.085, -0.02, 0.06), p(-0.075, -0.03, -0.08), 0.036, 0.022)]
    if genre == 'boucles': return pate(L, 0.025, 0.009, lambda X: 0.006 * np.sin(X[..., 0] * 170) * np.sin(X[..., 1] * 170) * np.sin(X[..., 2] * 170 + 1))
    return pate(L, 0.025, 0.009, lambda X: 0.0035 * np.sin((X - p(0, 0, 0.1)) @ u_((0.2, 0.2, 1)) * 210))


def barbe(O, k=1.0): p = lambda x, y, z: point(O, 'head', 0, (x * k, y * k, z * k)); return pate([(p(0.085, 0.03, 0.03), p(0.085, -0.03, 0.03), 0.034, 0.034), (p(0.09, 0, 0.02), p(0.1, 0, -0.045), 0.04, 0.02)], 0.02, 0.009, lambda X: 0.004 * np.sin(X[..., 1] * 190 + 2 * np.sin(X[..., 2] * 60)))


def robe(V, haut, bas=0.0, penche=0.0, axe=0.0, ampleur=0.02, evase=0.10, n=11, epais=0.012, graine=1, hanche=0.95, ourlet=0.0):
    """Draperie : serrée sur le buste, elle tombe des hanches sans jamais rentrer, plissée de plus en plus vers le bas ; `penche` et `ourlet` : bords du haut et du bas inclinés vers `axe` (degrés)."""
    r = np.random.RandomState(graine); m = 120; th = np.arange(m) * 2 * math.pi / m; d = np.stack([np.cos(th), np.sin(th)], 1); inc = np.cos(th - math.radians(axe)); C0 = V[(V[:, 2] > max(bas, hanche - 0.15)) & (V[:, 2] < haut)][:, :2].mean(0); S, prec = [], np.zeros(m); ph = r.rand(4) * 6; hh = V[:, 2].max()
    for f in np.linspace(1, 0, 50):
        zz = bas + (haut - bas) * f; q = V[np.abs(V[:, 2] - zz) < 0.045][:, :2] - C0; e = (q @ d.T).max(0) if len(q) else prec; e = (e + np.roll(e, 2) + np.roll(e, -2)) / 3; prec = np.maximum(e, prec * 0.99) if zz < hanche else e; g = np.clip((hanche + 0.1 - zz) / (hanche + 0.1 - min(bas, 0.3)), 0, 1)
        pli = np.sin(n * th + ph[0] + 1.1 * g) + 0.55 * np.sin((n * 2 - 3) * th + ph[1] - 0.8 * g) + 0.5 * np.sin(6 * zz * 6.28 + 2 * np.sin(2 * th + ph[2])) * (1 - g)
        rr = prec + epais + evase * g ** 1.5 + ampleur * (0.35 + g) * pli; S.append(np.c_[C0 + d * rr[:, None], zz + penche * inc * f + ourlet * inc * (1 - f)])
    X = np.concatenate(S); X[:, 2] = np.minimum(X[:, 2], hh + 1); T = []
    for i in range(49):
        for j in range(m): a, b = i * m + j, i * m + (j + 1) % m; T += [(a, a + m, b), (b, a + m, b + m)]
    return X, np.array(T)


def tertre(l, w, h, e=0.03, x=0.0, y=0.0):
    """Terrasse taillée dans le bloc : le sol de pierre ou de bronze sous une figure, demi-longueur `l`, demi-largeur `w`, haut `h`."""
    pas = 0.03; n = [int(2 * (v + 0.1) / pas) + 2 for v in (l, w, h)]; lo = np.array([-l - 0.1, -w - 0.1, -h - 0.1]); X = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * pas for k in range(3)], indexing='ij'), -1)
    V, T = surface(((np.abs(X[..., 0]) / l) ** 5 + (np.abs(X[..., 1]) / w) ** 5 + (np.abs(X[..., 2]) / h) ** 4) ** 0.2 * h - h + roche(e, 8)(X), lo, pas); V[:, 2] = np.maximum(V[:, 2], 0); return V + [x, y, 0], T


def pan(pts, large, epais=0.032, ride=0.02):
    """Étoffe qui pend le long de `pts` [(x, y, z)], large de `large` m en y, plissée."""
    n = max(4, round(large / 0.042)); L = []
    for a, b in zip(pts, pts[1:]):
        for i in range(n): o = np.array([(0.5 - (i % 2)) * ride * 2, (i / (n - 1) - 0.5) * large, 0]); L.append((np.asarray(a) + o * [1, 0.6, 1], np.asarray(b) + o, epais, epais))
    return pate(L, 0.045, 0.014)


# ---------------------------------------------------------------------------------------------- bêtes
def fauve(regard=0.5, bas=0.0):
    """Grand félin campé, longueur 1,9 m environ, tourné vers x ; tête basse sur sa proie."""
    e = 0.62 - bas; c = lambda *q: np.array(q, float); y = 0.13
    L = [(c(-0.55, 0, e + 0.05), c(0.05, 0, e + 0.0), 0.17, 0.18), (c(0.05, 0, e), c(0.5, 0, e + 0.03 - bas), 0.18, 0.21), (c(0.5, 0, e + 0.06 - bas), c(0.82, 0.08 * regard, e + 0.02 - bas), 0.17, 0.12), (c(0.88, 0.1 * regard, e - bas), c(1.02, 0.16 * regard, e - 0.05 - bas), 0.125, 0.07)]
    for s in (-1, 1): L += [(c(0.92, 0.1 * regard + s * 0.09, e + 0.12 - bas), c(0.9, 0.1 * regard + s * 0.1, e + 0.16 - bas), 0.035, 0.02), (c(0.5, s * y, e - 0.05 - bas), c(0.46 + 0.12 * s, s * (y + 0.05), 0.32), 0.11, 0.075), (c(0.46 + 0.12 * s, s * (y + 0.05), 0.32), c(0.56 + 0.14 * s, s * (y + 0.05), 0.07), 0.07, 0.055), (c(0.56 + 0.14 * s, s * (y + 0.05), 0.05), c(0.68 + 0.14 * s, s * (y + 0.05), 0.045), 0.06, 0.05),
                             (c(-0.52, s * y, e), c(-0.42 - 0.14 * s, s * (y + 0.06), 0.36), 0.15, 0.09), (c(-0.42 - 0.14 * s, s * (y + 0.06), 0.36), c(-0.66 - 0.14 * s, s * (y + 0.06), 0.2), 0.075, 0.055), (c(-0.66 - 0.14 * s, s * (y + 0.06), 0.2), c(-0.58 - 0.14 * s, s * (y + 0.06), 0.05), 0.05, 0.05), (c(-0.58 - 0.14 * s, s * (y + 0.06), 0.045), c(-0.46 - 0.14 * s, s * (y + 0.06), 0.045), 0.055, 0.05)]
    L += [(c(-0.68, 0, e + 0.06), c(-0.98, 0.1, e - 0.12), 0.05, 0.04), (c(-0.98, 0.1, e - 0.12), c(-1.2, 0.24, e - 0.02), 0.04, 0.03)]; return L


def cheval_corps(z=1.0):
    """Corps de cheval sans encolure (centaure), au galop, tourné vers x."""
    c = lambda *q: np.array(q, float); L = [(c(-0.75, 0, z - 0.02), c(0.0, 0, z), 0.25, 0.24), (c(0, 0, z), c(0.35, 0, z + 0.16), 0.24, 0.23)]
    for s, dx in ((-1, 0.18), (1, -0.02)): L += [(c(0.3, s * 0.13, z), c(0.62 + dx, s * 0.14, z - 0.12), 0.13, 0.075), (c(0.62 + dx, s * 0.14, z - 0.12), c(0.55 + dx, s * 0.14, z - 0.5), 0.07, 0.045), (c(0.55 + dx, s * 0.14, z - 0.5), c(0.6 + dx, s * 0.14, z - 0.6), 0.055, 0.06)]
    for s, dx in ((-1, 0.1), (1, -0.15)): L += [(c(-0.75, s * 0.13, z), c(-0.62 + dx, s * 0.16, z - 0.42), 0.19, 0.095), (c(-0.62 + dx, s * 0.16, z - 0.42), c(-0.92 + dx, s * 0.16, z - 0.62), 0.08, 0.055), (c(-0.92 + dx, s * 0.16, z - 0.62), c(-0.84 + dx, s * 0.16, 0.05), 0.05, 0.06)]
    return L + [(c(-0.98, 0, z + 0.08), c(-1.2, 0, z - 0.05), 0.08, 0.1), (c(-1.2, 0, z - 0.05), c(-1.28, 0.05, z - 0.5), 0.1, 0.05)]


def tourner(M, cap=0, d=(0, 0, 0), k=1.0): return M[0] * k @ tours(cap).T + np.asarray(d, float), M[1]


def coucher(M, avant=0, cote=0, z=None):
    """Bascule une figure entière et la repose sur z (défaut 0)."""
    V = M[0] @ tours(0, avant, cote).T; V[:, 2] += (z or 0) - V[:, 2].min(); return V, M[1]


# ---------------------------------------------------------------------------------------------- les œuvres (poses lues sur photos ; voir docs/details-louvre-sculptures.md)
PLEINE = {'breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness': 0.45, 'macrodetails/universal-female-young-averagemuscle-maxweight': 0.42, 'macrodetails/universal-female-young-averagemuscle-averageweight': -0.42}   # corps pleins de Maillol
APPUI = dict(cuisse_d=(0.0, -0.07, -1), mollet_d=(-0.03, 0.0, -1), pied_d=(1, -0.25, -0.5), cuisse_g=(0.2, 0.1, -1), mollet_g=(-0.22, 0.04, -1), pied_g=(1, 0.35, -0.55))
PENDANTS = dict(bras_g=(0.0, 0.2, -1), avant_g=(0.16, 0.08, -1), bras_d=(0.0, -0.2, -1), avant_d=(0.16, -0.08, -1), doigts_g=18, doigts_d=18)
ASSIS = dict(cuisse_d=(1, -0.13, -0.02), mollet_d=(0.02, 0.03, -1), cuisse_g=(1, 0.13, 0.02), mollet_g=(0.12, -0.02, -1), pied_g=(1, 0.1, -0.5), pied_d=(1, -0.1, -0.5))
boule = lambda p, r: pate([(p, p, r, r)], 0.02, max(0.008, r / 5))


def femme(pose, coiffe='chignon', forme=PLEINE):
    V, T, O = poser('female', pose, forme); return melange((V, T), cheveux(O, coiffe)), O


def homme(pose, coiffe='boucles', barbu=False):
    V, T, O = poser('male', pose); M = [(V, T), cheveux(O, coiffe)] + ([barbe(O)] if barbu else []); return melange(*M), O


def drapee(pose, genre='female', coiffe='chignon', haut=1.3, manteau=True, graine=1, barbu=False, bas=0.02, evase=0.08):
    V, T, O = poser(genre, pose); tronc = V[O['tronc']]; k = haut / 1.3; p = lambda b, d: point(O, b, 0, d); M = [(V, T), cheveux(O, coiffe), robe(tronc, haut, bas, 0.0, 0, 0.017, evase, 13, 0.012, graine)] + ([barbe(O)] if barbu else [])
    for q in 'lr':                                                                        # l'étoffe passe sur les épaules
        e = O['upperarm_' + q][1]; c = O['spine_03'][1]; y = (e[1] - c[1]) * 0.72; M.append(pate([((c[0] + 0.115, c[1] + y * 0.8, haut - 0.03), (e[0] + 0.01, c[1] + y, e[2] + 0.055), 0.028, 0.03), ((e[0] + 0.01, c[1] + y, e[2] + 0.055), (c[0] - 0.09, c[1] + y * 0.8, haut - 0.03), 0.03, 0.028)], 0.03, 0.012, plis(0.004, 150, (0, 1, 0))))
    if manteau: M.append(robe(tronc, haut - 0.22 * k, bas + 0.5, 0.2, 70, 0.022, evase * 0.8, 7, 0.036, graine + 3, 0.95, -0.2)); a, c = O['spine_03'][1] + [0.13, 0.1, 0.02], O['upperarm_l'][1]; M.append(pate([((a[0], 0.12, haut - 0.12), (c[0], c[1] * 0.8, c[2] + 0.075), 0.05, 0.05), ((c[0], c[1] * 0.8, c[2] + 0.075), (c[0] - 0.14, c[1] * 0.8, haut - 0.5), 0.05, 0.07)], 0.04, 0.014, plis(0.008, 110, (0.3, 1, 0))))
    return melange(*M), O


def bloc(x0, y0, x1, y1, h, e=0.03): return pate([((x0, y, z), (x1, y, z), h * 0.22, h * 0.22) for y in np.linspace(y0, y1, 4) for z in (h * 0.22, h * 0.74)], 0.05, 0.03, roche(e))


def ile_de_france(): return femme(dict(PENDANTS, bassin=(0, -4, 0), dos=(0, -12, 0), tete=(0, 6, 0), cuisse_g=(0.36, 0.05, -1), mollet_g=(0.08, 0, -1), pied_g=(1, 0.1, -0.5), cuisse_d=(-0.12, -0.05, -1), mollet_d=(-0.42, 0, -1), pied_d=(0.8, -0.1, -0.75), bras_g=(-0.42, 0.3, -1), avant_g=(-0.3, 0.05, -1), bras_d=(-0.42, -0.3, -1), avant_d=(-0.3, -0.05, -1)))[0]
def ete(): return femme(dict(APPUI, **PENDANTS, tete=(-22, 6, 0), dos=(0, -4, -4), bassin=(0, 0, 4)))[0]


def pomone():
    M, O = femme(dict(APPUI, tete=(8, 4, 0), bras_g=(0.0, 0.26, -1), avant_g=(0.95, 0.22, -0.12, -70), bras_d=(0.0, -0.26, -1), avant_d=(0.95, -0.22, -0.12, 70), doigts_g=35, doigts_d=35), 'tresses')
    return melange(M, *[boule(point(O, 'hand_' + s, 1.0) + [0.03, 0, 0.055], 0.045) for s in 'lr'])


def venus(): return femme(dict(APPUI, tete=(0, 8, 0), bassin=(0, 0, 3), bras_g=(0.18, 0.5, -0.85), avant_g=(0.2, -0.02, 1), main_g=(0.0, -0.5, 0.8), bras_d=(0.18, -0.5, -0.85), avant_d=(0.2, 0.02, 1), main_d=(0.0, 0.5, 0.8), doigts_g=30, doigts_d=30))[0]
def nymphe(): return femme(dict(APPUI, tete=(-6, 6, 0), bras_g=(0.05, 0.3, -1), avant_g=(0.6, 0.18, -0.75), bras_d=(0.05, -0.3, -1), avant_d=(0.6, -0.18, -0.75), doigts_g=20, doigts_d=20), 'tresses')[0]
def baigneuse(): return femme(dict(APPUI, tete=(0, 14, 0), dos=(0, -6, 0), bras_g=(0.12, 0.85, 0.5), avant_g=(-0.25, -0.75, 0.42), main_g=(-0.4, -0.7, -0.1), bras_d=(0.12, -0.85, 0.5), avant_d=(-0.25, 0.75, 0.42), main_d=(-0.4, 0.7, -0.1), doigts_g=30, doigts_d=30))[0]


def mediterranee(): return femme(dict(bassin=(0, 6, 0), dos=(0, 26, 0), tete=(12, 26, 0), cuisse_g=(0.72, 0.12, 0.66), mollet_g=(0.02, -0.02, -1), pied_g=(1, 0, -0.3), cuisse_d=(0.72, -0.7, 0.04), mollet_d=(0.25, 0.95, -0.06), pied_d=(0.4, 0.9, -0.1), bras_g=(0.75, 0.12, -0.5), avant_g=(-0.12, -0.22, 0.95), main_g=(-0.6, -0.3, 0.6), doigts_g=50, bras_d=(-0.3, -0.34, -1), avant_d=(-0.12, -0.05, -1), main_d=(-0.3, -0.9, -0.1), doigts_d=10))[0]
def nuit(): return femme(dict(bassin=(0, 14, 0), dos=(0, 46, 0), tete=(0, 34, 0), cuisse_g=(0.62, 0.1, 0.74), mollet_g=(0.02, -0.02, -1), pied_g=(1, 0, -0.35), cuisse_d=(0.62, -0.1, 0.74), mollet_d=(0.02, 0.02, -1), pied_d=(1, 0, -0.35), bras_g=(0.9, 0.16, 0.12), avant_g=(0.22, -0.95, 0.1), main_g=(0, -1, -0.1), bras_d=(0.9, -0.16, 0.22), avant_d=(0.1, 0.95, 0.1), main_d=(0, 1, -0.1), doigts_g=20, doigts_d=20))[0]


def douleur():
    M, O = femme(dict(ASSIS, bassin=(0, 8, 0), dos=(0, 30, 0), tete=(-10, 24, 0), bras_d=(0.72, 0.1, -0.7), avant_d=(0.06, 0.2, 1), main_d=(-0.4, 0.3, 0.7), doigts_d=50, bras_g=(0.55, 0.1, -0.85), avant_g=(0.8, -0.3, -0.3), doigts_g=20)); h = O['thigh_l'][1][2] - 0.09; return melange(M, bloc(-0.24, -0.24, 0.2, 0.24, h))


COUCHEE = dict(bassin=(0, -38, 0), dos=(0, 6, -8), tete=(20, 16, 0), cuisse_g=(0.85, 0.08, 0.52), mollet_g=(0.72, -0.12, -0.68), pied_g=(1, 0, -0.4), cuisse_d=(1, -0.12, 0.03), mollet_d=(1, 0.16, -0.06), pied_d=(0.95, 0, 0.1), bras_d=(-0.42, -0.32, -0.8), avant_d=(0.6, -0.4, -0.12), bras_g=(0.5, 0.4, -0.7), avant_g=(0.95, 0.0, 0.05), doigts_g=15)
def jeune_fille(): return femme(COUCHEE)[0]


def air():
    (V, T), _ = femme(dict(bassin=(0, -62, 6), dos=(0, 14, 0), tete=(0, 18, 0), cuisse_g=(0.97, 0.08, 0.2), mollet_g=(0.98, 0, 0.12), pied_g=(1, 0, -0.1), cuisse_d=(0.95, -0.06, 0.3), mollet_d=(0.98, 0.02, 0.05), pied_d=(1, 0, -0.1), bras_g=(-0.1, 0.92, 0.35), avant_g=(0.25, 0.8, 0.5), bras_d=(-0.35, -0.9, 0.1), avant_d=(0.1, -0.85, 0.45), doigts_g=8, doigts_d=8))
    return melange((V + [0, 0, 0.1], T), tertre(0.34, 0.2, 0.17, 0.01, 0.06))


def riviere():
    M, _ = femme(dict(bassin=(0, -98, 24), dos=(0, 16, 0), tete=(0, 22, 0), cuisse_g=(0.72, 0.1, 0.7), mollet_g=(0.42, 0, -0.9), pied_g=(1, 0, -0.5), cuisse_d=(0.92, -0.2, 0.3), mollet_d=(0.62, -0.1, -0.5), pied_d=(1, 0, -0.4), bras_g=(-0.4, 0.3, 0.85), avant_g=(-0.55, -0.4, 0.55), main_g=(-0.9, 0, 0.2), bras_d=(-0.72, -0.6, 0.2), avant_d=(-0.3, 0.1, 0.9), main_d=(-0.6, 0, 0.7), doigts_g=15, doigts_d=15))
    return melange(M, tertre(0.45, 0.2, 0.12, 0.01))


def jambes_drapees(O, r=0.12):
    p = lambda b, f: point(O, b, f); L = [(p('pelvis', 0) - [0, 0, 0.02], p('pelvis', 0) + [0.12, 0, 0], 0.17, 0.15)]
    for s in 'lr': L += [(p('thigh_' + s, 0.1), p('calf_' + s, 0), r * 1.15, r), (p('calf_' + s, 0), p('foot_' + s, 0), r, r * 0.8)]
    return L


def port_vendres():
    M, O = femme(dict(COUCHEE, bras_g=(0.55, 0.45, 0.1), avant_g=(0.4, -0.1, 0.9), main_g=(0.1, -0.3, 0.9))); return melange(M, pate(jambes_drapees(O), 0.12, 0.02, plis(0.013, 55, (0.1, 1, 0.5))), pate([(point(O, 'hand_l', 1.0) - [0, 0.1, 0], point(O, 'hand_l', 1.0) + [0.05, 0.12, 0.12], 0.02, 0.05)], 0.03, 0.012, roche(0.012, 60)))


def pomone_drapee():
    M, O = drapee(dict(APPUI, tete=(0, 4, 0), bras_g=(0.0, 0.26, -1), avant_g=(0.95, 0.15, -0.12), bras_d=(0.0, -0.26, -1), avant_d=(0.95, -0.15, -0.12), doigts_g=30, doigts_d=30), coiffe='tresses', manteau=False, evase=0.05); return melange(M, *[boule(point(O, 'hand_' + s, 1.0) + [0.03, 0, 0.055], 0.045) for s in 'lr'])


def cain():
    M, _ = homme(dict(APPUI, dos=(0, 20, 0), tete=(6, 42, 0), bras_d=(0.62, 0.05, -0.55), avant_d=(0.1, 0.3, 0.95), main_d=(-0.3, 0.3, 0.9), doigts_d=25, bras_g=(-0.05, 0.16, -1), avant_g=(0.14, 0.02, -1), doigts_g=50), barbu=True); return melange(M, pate([((-0.17, 0.16, 0.02), (-0.13, 0.1, 0.76), 0.14, 0.075)], 0.05, 0.025, roche(0.02)), tertre(0.34, 0.3, 0.05, 0.01))


def cincinnatus():
    M, O = homme(dict(APPUI, tete=(-30, 0, 0), bras_d=(-0.25, -0.62, -0.75), avant_d=(0.35, 0.8, -0.35), main_d=(0.6, 0.6, -0.5), doigts_d=60, bras_g=(-0.05, 0.3, -1), avant_g=(0.62, 0.1, -0.35), doigts_g=60)); h = point(O, 'hand_l', 0.6); return melange(M, pan([h + [0.02, 0.0, 0.05], h + [-0.1, 0.06, -0.3], (h[0] - 0.18, h[1] + 0.05, 0.03)], 0.24), pate([((-0.12, 0.2, 0.04), (-0.12, 0.18, 0.8), 0.13, 0.08)], 0.05, 0.025, roche(0.02)))


def comedie():
    M, O = drapee(dict(APPUI, tete=(-14, 0, 0), bras_g=(0.02, 0.34, -1), avant_g=(0.5, -0.1, -0.6), bras_d=(0.1, -0.2, -1), avant_d=(0.35, 0.55, 0.6), doigts_g=30, doigts_d=50), graine=2); return melange(M, boule(point(O, 'hand_l', 1.1), 0.1))


def enfant(d, cap, k=0.55): return tourner(drapee(dict(APPUI, **PENDANTS, tete=(0, -14, 0)), coiffe='boucles', haut=1.4, manteau=False, graine=7)[0], cap, d, k)


def medee():
    M, _ = drapee(dict(APPUI, dos=(0, 4, 6), tete=(24, 12, 0), bras_d=(0.1, -0.55, 0.8), avant_d=(0.1, 0.75, 0.65), doigts_d=70, bras_g=(0.3, 0.45, -0.85), avant_g=(0.6, 0.1, -0.7), doigts_g=30), graine=4, coiffe='tresses'); return melange(M, enfant((0.3, 0.24, 0), 200), enfant((0.16, -0.32, 0), 150, 0.48))


def spartacus():
    A, _ = homme(dict(APPUI, tete=(-28, 4, 0), bras_g=(0.1, 0.24, -1), avant_g=(0.5, 0.0, -0.85), doigts_g=70, bras_d=(-0.1, -0.25, -1), avant_d=(0.15, -0.1, -1), doigts_d=70))
    B, _ = homme(dict(bassin=(0, -4, 12), dos=(0, 22, 10), tete=(30, 44, 10), cuisse_g=(0.25, 0.1, -1), mollet_g=(-0.3, 0, -1), cuisse_d=(0.1, -0.15, -1), mollet_d=(-0.3, 0, -1), pied_g=(0.7, 0, -0.8), pied_d=(0.7, 0, -0.8), bras_g=(0.75, 0.05, -0.55), avant_g=(0.5, -0.25, -0.8), bras_d=(-0.2, -0.4, -1), avant_d=(0.1, 0.0, -1)), barbu=True)
    return melange(A, tourner(B, -14, (-0.3, -0.2, 0.32), 1.06), pate([((-0.5, -0.2, 0.05), (-0.5, -0.18, 1.15), 0.24, 0.13), ((-0.5, -0.2, 0.1), (-0.1, -0.1, 0.05), 0.24, 0.16)], 0.08, 0.03, roche(0.03)))


def ecu(p, n, r=0.36): V, T = pate([((0, 0, 0), (0, 0, 0), 1, 1)], 0.05, 0.16); return V * [0.12 * r / 0.36, r, r] @ vers((1, 0, 0), n).T + p, T


def alexandre():
    M, O = homme(dict(bassin=(-20, 6, 0), dos=(-14, 8, 4), tete=(20, 0, 0), cuisse_g=(0.75, 0.2, -0.75), mollet_g=(-0.12, 0, -1), pied_g=(1, 0.1, -0.5), cuisse_d=(-0.5, -0.2, -0.9), mollet_d=(-0.55, -0.05, -0.85), pied_d=(0.7, -0.3, -0.8), bras_d=(-0.3, -0.75, 0.55), avant_d=(0.35, -0.1, 0.95), doigts_d=75, bras_g=(0.65, 0.6, -0.1), avant_g=(0.65, -0.3, 0.35), doigts_g=75), 'casque')
    return melange(M, ecu(point(O, 'lowerarm_l', 0.7) + [0.09, 0.03, 0], (1, 0.25, 0.1)), pan([point(O, 'spine_03', 0.9) + [-0.16, 0, 0], point(O, 'spine_01', 0) + [-0.34, 0, 0], (-0.62, -0.05, 0.4)], 0.5), pate([((-0.12, 0.05, 0.03), (-0.05, 0.06, 0.55), 0.2, 0.09)], 0.05, 0.025, roche(0.03)))


def samaritain():
    A, Q = homme(dict(bassin=(0, 16, 0), dos=(0, 34, 0), tete=(0, 14, 0), cuisse_g=(0.5, 0.2, -0.9), mollet_g=(-0.15, 0, -1), pied_g=(1, 0.1, -0.5), cuisse_d=(-0.1, -0.15, -1), mollet_d=(-0.3, 0, -1), pied_d=(1, -0.2, -0.5), bras_g=(0.75, 0.25, -0.65), avant_g=(0.45, -0.3, -0.85), bras_d=(0.7, -0.25, -0.75), avant_d=(0.6, 0.15, -0.7), doigts_g=20, doigts_d=20), barbu=True)
    B, _ = homme(dict(ASSIS, bassin=(0, -16, 0), dos=(0, -8, 8), tete=(30, -18, 14), cuisse_g=(0.8, 0.2, 0.15), mollet_g=(0.35, 0, -0.9), bras_g=(-0.1, 0.5, -0.7), avant_g=(0.35, 0.1, -0.9), bras_d=(0.0, -0.3, -1), avant_d=(0.3, 0, -0.9)))
    V = A[0][:len(Q['tronc'])]; dr = robe(V[Q['tronc'] & (V[:, 2] < 1.02)], 0.98, 0.45, 0.05, 180, 0.018, 0.05, 11, 0.012, 5); return melange(A, dr, tourner(B, 14, (0.62, 0.0, 0.1)), pate([((0.4, -0.25, 0.1), (0.5, 0.25, 0.12), 0.27, 0.25), ((-0.1, 0, 0), (1.05, 0, 0.0), 0.12, 0.1)], 0.08, 0.03, roche(0.03)))


def pallas(): M, O = drapee(dict(APPUI, **{**PENDANTS, 'bras_d': (0.2, -0.6, 0.1), 'avant_d': (0.2, -0.15, 0.95), 'doigts_d': 70}), coiffe='casque', graine=6); return melange(M, ecu(point(O, 'hand_l', 0.5) + [0.05, 0.06, 0.06], (0.6, 1, 0.1), 0.3))


def cassandre():
    V, T, O = poser('female', dict(bassin=(30, 0, 0), dos=(10, -14, 8), tete=(10, -34, 0), cuisse_g=(0.82, 0.35, -0.35), mollet_g=(-0.2, 0.05, -1), pied_g=(1, 0.1, -0.4), cuisse_d=(0.2, -0.2, -1), mollet_d=(-0.95, 0.1, -0.12), pied_d=(-0.9, 0, -0.5), bras_g=(-0.15, 0.4, 0.95), avant_g=(-0.45, 0.05, 0.9), bras_d=(-0.55, -0.4, -0.45), avant_d=(-0.6, 0.35, 0.2), doigts_g=20, doigts_d=30))
    A = melange((V, T), cheveux(O, 'tresses'), pate(jambes_drapees(O, 0.1), 0.1, 0.02, plis(0.012, 55, (0.6, 1, 0.2)))); return melange(tourner(A, 0, (0.24, 0.1, 0.05)), tourner(pallas(), 0, (-0.32, -0.08, 0.62), 0.8), pate([((-0.36, -0.1, 0.1), (-0.36, -0.1, 0.56), 0.24, 0.17), ((-0.3, 0, 0), (0.45, 0.1, 0), 0.12, 0.12)], 0.05, 0.03, roche(0.015)))


def pericles():
    M, O = drapee(dict(APPUI, tete=(10, 4, 0), bras_d=(0.62, -0.35, -0.55), avant_d=(0.9, -0.05, 0.15), doigts_d=40, bras_g=(0.05, 0.25, -1), avant_g=(0.62, -0.35, -0.1), doigts_g=60), 'male', 'casque', 1.42, True, 8, True); h = point(O, 'hand_r', 1.0); a = np.arange(9) * math.pi / 4
    return melange(M, pate([(h + [0.0, 0.1 * math.cos(p), -0.08 + 0.1 * math.sin(p)], h + [0.0, 0.1 * math.cos(q), -0.08 + 0.1 * math.sin(q)], 0.024, 0.024) for p, q in zip(a, a[1:])], 0.02, 0.012, roche(0.008, 90)))


def misere():
    A, _ = homme(dict(bassin=(0, 0, -6), dos=(-10, 6, -14), tete=(-46, 6, -12), cuisse_g=(0.28, 0.14, -1), mollet_g=(-0.12, 0, -1), pied_g=(1, 0.3, -0.5), cuisse_d=(-0.05, -0.16, -1), mollet_d=(-0.1, 0, -1), pied_d=(1, -0.3, -0.5), bras_g=(0.0, 0.42, 0.9), avant_g=(0.3, -0.15, 0.95), main_g=(0.6, 0.1, 0.7), doigts_g=35, bras_d=(0.15, -0.8, -0.35), avant_d=(0.7, -0.35, -0.45), doigts_d=70))
    B, _ = femme(dict(bassin=(-20, 10, 0), dos=(0, 24, 10), tete=(0, 36, 10), cuisse_g=(0.75, 0.15, 0.45), mollet_g=(0.05, -0.05, -1), pied_g=(1, 0, -0.5), cuisse_d=(0.85, -0.2, 0.1), mollet_d=(-0.25, 0.2, -1), pied_d=(1, 0, -0.5), bras_g=(0.7, -0.1, -0.5), avant_g=(0.3, -0.6, 0.7), bras_d=(0.6, 0.1, -0.65), avant_d=(0.5, 0.65, 0.3), doigts_g=30, doigts_d=30), 'tresses', {})
    return melange(A, tourner(B, 24, (0.13, 0.13, 0.24), 0.95), pate([((-0.1, 0.05, 0.05), (0.32, 0.1, 0.14), 0.26, 0.2), ((-0.22, 0.05, 0.05), (-0.18, 0.02, 0.7), 0.17, 0.12)], 0.08, 0.03, roche(0.035)))


def nessus():
    (V, T), O = homme(dict(bassin=(0, 6, 0), dos=(30, -8, 10), tete=(-30, -16, 0), cuisse_g=(0, 0, -1), cuisse_d=(0, 0, -1), bras_g=(-0.45, 0.7, 0.2), avant_g=(-0.8, -0.5, 0.35), doigts_g=40, bras_d=(-0.2, -0.75, 0.2), avant_d=(-0.6, 0.55, 0.5), doigts_d=40), barbu=True); z = O['pelvis'][1][2] - 0.06; T = T[(V[T][:, :, 2] > z).all(1)]
    B, _ = femme(dict(bassin=(0, -70, 0), dos=(0, -22, 0), tete=(0, -20, 0), cuisse_g=(0.75, 0.15, 0.2), mollet_g=(0.2, 0, -0.95), cuisse_d=(0.7, -0.15, -0.1), mollet_d=(-0.1, 0, -1), pied_g=(0.6, 0, -0.8), pied_d=(0.6, 0, -0.8), bras_g=(-0.35, 0.4, 0.85), avant_g=(-0.3, 0.1, 0.95), bras_d=(-0.6, -0.7, 0.1), avant_d=(-0.7, -0.3, 0.6), doigts_g=15, doigts_d=15), 'tresses', {})
    C, U = pate(cheval_corps(1.0), 0.07, 0.022); C = (C - [-0.75, 0, 0.6]) @ tours(0, -20, 0).T + [-0.75, 0, 0.6]; C[:, 2] -= C[:, 2].min() - 0.08; haut = C[(C[:, 0] > 0.0) & (C[:, 0] < 0.4)][:, 2].max()
    return melange((V * 1.12 + [0.24, 0, haut - 0.2 - z * 1.12], T), (C, U), tourner(B, 24, (-0.34, 0.1, haut - 0.62), 0.95), pate([((-0.35, 0, 0.0), (-0.12, 0, 0.75), 0.34, 0.2), ((0.15, 0.05, 0), (0.0, 0, 0.35), 0.25, 0.2)], 0.12, 0.03, roche(0.04)), tertre(1.0, 0.36, 0.12, 0.02, -0.35))


def tigre():
    V, T = pate(fauve(0.6, 0.06), 0.06, 0.02, plis(0.004, 34, (1, 0, 0.1))); croco = [((-0.95, -0.35, 0.16), (-0.2, 0.18, 0.18), 0.05, 0.12), ((-0.2, 0.18, 0.18), (0.45, 0.22, 0.2), 0.13, 0.13), ((0.45, 0.22, 0.2), (0.75, 0.15, 0.3), 0.12, 0.09), ((0.75, 0.15, 0.3), (1.15, 0.0, 0.46), 0.08, 0.035), ((0.75, 0.15, 0.24), (1.18, 0.1, 0.24), 0.06, 0.03), ((0.3, 0.2, 0.15), (0.35, 0.5, 0.06), 0.06, 0.05)]
    return melange((V + [0, 0, 0.16], T), pate(croco, 0.05, 0.02, lambda X: 0.01 * np.sin(X[..., 0] * 70) * np.sin(X[..., 1] * 70)), tertre(1.12, 0.46, 0.15, 0.015))


def tigresse():
    V, T = pate(fauve(-0.3, -0.04), 0.06, 0.02, plis(0.004, 34, (1, 0, 0.1))); paon = pate([((0.95, -0.1, 0.62), (1.02, 0.05, 0.4), 0.1, 0.1), ((1.02, 0.05, 0.4), (0.75, 0.42, 0.14), 0.12, 0.2), ((0.95, -0.1, 0.62), (1.12, -0.25, 0.4), 0.05, 0.03)], 0.06, 0.02, plis(0.012, 70, (1, 0.6, 0)))
    return melange((V + [0, 0, 0.14], T), paon, *[tourner(pate(fauve(0.3, 0.02), 0.07, 0.03), c, (x, y, 0.1), 0.36) for x, y, c in ((0.55, 0.42, 150), (0.95, -0.42, 60))], tertre(1.12, 0.46, 0.15, 0.015))


def chasseresse(pose, graine):
    V, T, O = poser('female', pose); return melange((V, T), cheveux(O), robe(V[O['tronc']], 1.3, 0.6, 0.06, 60, 0.016, 0.07, 13, 0.012, graine), pate([((-0.14, 0.16, 0.05), (-0.2, 0.12, 0.6), 0.13, 0.08)], 0.05, 0.025, roche(0.02))), O


def nymphe_chasse(): return chasseresse(dict(APPUI, tete=(26, 0, 0), bras_d=(0.15, -0.45, 0.8), avant_d=(-0.2, 0.7, 0.4), doigts_d=40, bras_g=(-0.05, 0.3, -1), avant_g=(0.4, 0.2, -0.75), doigts_g=50), 9)[0]
def diane(): M, O = chasseresse(dict(APPUI, tete=(-32, 0, 0), bras_d=(-0.1, -0.7, 0.35), avant_d=(-0.35, 0.6, 0.6), doigts_d=60, bras_g=(0.15, 0.35, -0.9), avant_g=(0.75, 0.15, -0.3), doigts_g=70), 10); a = point(O, 'spine_03', 0.7); return melange(M, pate([(a + [-0.17, 0.08, -0.22], a + [-0.17, -0.14, 0.28], 0.05, 0.062)], 0.02, 0.012))


def jules_ferry():
    V, T, O = poser('male', dict(APPUI, tete=(0, 2, 0), bras_d=(0.15, -0.25, -1), avant_d=(0.85, 0.1, -0.2), doigts_d=20, bras_g=(-0.05, 0.22, -1), avant_g=(0.3, 0.0, -0.9), doigts_g=40)); p = lambda b, f: point(O, b, f); L = [(p('upperarm_l', 0), p('upperarm_r', 0), 0.085, 0.085)]
    for s in 'lr': L += [(p('upperarm_' + s, 0), p('lowerarm_' + s, 0), 0.085, 0.07), (p('lowerarm_' + s, 0), p('hand_' + s, 0), 0.07, 0.055), (p('thigh_' + s, 0), p('calf_' + s, 0), 0.11, 0.085), (p('calf_' + s, 0), p('foot_' + s, 0), 0.085, 0.075)]
    return melange((V, T), cheveux(O, 'boucles', 0.98), barbe(O, 1.05), pate(L, 0.04, 0.016, plis(0.004, 60, (0.2, 0.3, 1))), robe(V[O['tronc']], 1.4, 0.5, 0, 0, 0.007, 0.07, 9, 0.035, 12), pate([((-0.15, 0.1, 0.05), (-0.14, 0.05, 0.5), 0.17, 0.12)], 0.05, 0.03, roche(0.02)))


# nom : (fabrique, hauteur réelle en mètres, comptes de triangles des deux niveaux)
UN, DEUX = (850, 170), (1400, 250)
STATUES = {'ile-de-france': (ile_de_france, 1.66, UN), 'ete': (ete, 1.63, UN), 'pomone': (pomone, 1.64, UN), 'venus': (venus, 1.76, UN), 'nymphe': (nymphe, 1.55, UN), 'baigneuse': (baigneuse, 1.75, UN), 'mediterranee': (mediterranee, 1.1, UN), 'nuit': (nuit, 1.06, UN), 'douleur': (douleur, 1.54, UN),
           'jeune-fille': (jeune_fille, 0.95, UN), 'air': (air, 1.25, UN), 'riviere': (riviere, 1.24, UN), 'port-vendres': (port_vendres, 1.5, UN), 'pomone-drapee': (pomone_drapee, 1.8, UN), 'cain': (cain, 2.35, UN), 'cincinnatus': (cincinnatus, 2.4, UN), 'comedie': (comedie, 2.3, UN), 'medee': (medee, 2.6, DEUX), 'spartacus': (spartacus, 2.7, DEUX),
           'alexandre': (alexandre, 2.5, (1050, 200)), 'samaritain': (samaritain, 2.3, DEUX), 'cassandre': (cassandre, 2.8, DEUX), 'pericles': (pericles, 2.4, UN), 'misere': (misere, 2.8, DEUX), 'nessus': (nessus, 2.8, (1500, 290)), 'tigre': (tigre, 1.5, (1150, 230)), 'tigresse': (tigresse, 1.4, (1200, 240)),
           'nymphe-chasse': (nymphe_chasse, 2.1, UN), 'diane': (diane, 2.1, UN), 'jules-ferry': (jules_ferry, 2.6, UN)}


def fabriquer(nom):
    print(nom, flush=True); f, taille, niveaux = STATUES[nom]; V, T = f(); V[:, 2] = np.maximum(V[:, 2], 0); V, T = scans.grille(*scans.nettoyer(V, T), 30000); C = V[T].mean(1); N = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    vu = scans.occlusion(C, N, scans.semer(V, T, 160000)[0]) > 0.012; V, T = scans.nettoyer(V, T[vu])                     # ce que la draperie ou la roche cache n'est ni réduit ni dessiné
    k = taille / np.ptp(V[:, 2]); V = (V - [*(V.min(0) + V.max(0))[:2] / 2, V[:, 2].min()]) * k; scans.ranger(nom, V, T, dict(soin=(0.8 if np.ptp(V[:, 2]) > 1.3 * np.ptp(V[:, 0]) else 0.7, 5), niveaux=niveaux), scans.MODELEES)


def planche(noms, fichier, caps=(25, 115), haut=300, niveau=0):
    from PIL import Image, ImageDraw
    ims = []
    for n in noms:
        V, N, O, T = scans.charger(n, niveau); e = max(np.ptp(V[:, 2]), np.ptp(V[:, :2], 0).max()) * 1.08
        for c in caps: im = Image.fromarray(scans.vue(V, T, N, O, c, haut, haut, e)); ImageDraw.Draw(im).text((4, 4), n, fill=(255, 255, 0)); ims.append(im)
    c = 8; W = Image.new('RGB', (c * haut, -(-len(ims) // c) * haut))
    for i, im in enumerate(ims): W.paste(im, (i % c * haut, i // c * haut))
    W.save(fichier)


if __name__ == '__main__':
    a = sys.argv[1:]; sortie = a[a.index('--planche') + 1] if '--planche' in a else None; noms = [n for n in a if n in STATUES] or list(STATUES)
    if '--voir' not in a:
        from multiprocessing import Pool
        with Pool(3) as p: p.map(fabriquer, noms, 1)
    if sortie: planche(noms, sortie, niveau=1 if '--loin' in a else 0)
