"""Contrôle hors du jeu des trois monuments de la butte (`funiculaire.py`, `halle_saint_pierre.py`, `manege.py`, T1245) : budgets, faces nulles ou confondues,
trous, lumière cuite comparée à un lancer de rayons dans le repère du JEU (une rotation oubliée rougit), solides contre dessin, couloir de ski, course des cabines.
    python3 -I tools/lieux/commun/monuments_butte_controle.py [dossier]        dossier : y dessine les vues à la lumière du jeu, à regarder
    python3 -I tools/lieux/commun/monuments_butte_controle.py --defauts [mot]  remet chaque défaut connu (ou ceux dont le nom contient `mot`) : le contrôle doit rougir sur chacun"""
import collections, math, os, sys

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map'), os.path.join(ICI, '..', 'butte')]
import numpy as np

import zones_outils as ZO

REPERE = (526, 2639, 120.25)
# le soleil du jeu, lu avant de tourner celui du lieu
SOLEIL_JEU = np.array(ZO.VERS_SOLEIL, float); ZO.tourner_soleil(math.radians(REPERE[2] - 90))
import funiculaire as F
import halle_saint_pierre as H
import manege as MA
import monument_cuit as MC
import butte_plan as BP
import voir
from butte import Hauteurs
from repere import RepereLieu

LIEU, SOL_BUTTE = RepereLieu(*REPERE), Hauteurs()
TOTAL, APPELS, ECART = 4000, 5, 0.09
# poses au lieu : x, y, cap (radians), altitude
POSES = {k: (m, c, BP.MONUMENTS[k]) for k, m, c in (('funiculaire', F, 'Funiculaire'), ('halle', H, 'Halle'), ('manege', MA, 'Manege'))}
SKI = (4.0, 16.0, -20.0, 140.0)


def terrain(x, y): return SOL_BUTTE(x, y)


def construire(nom, O=None, poser=None): mod, classe, p = POSES[nom]; return getattr(mod, classe)(O, *p, poser).batir()


def table(m, jeu=False):
    """Triangles [n, 3, 3], normales [n, 3], couleurs [n, 3, 3], teintes nues [n, 3], dans le repère du lieu ou celui du jeu."""
    a = m.a
    if jeu: q = ZO.Maille(m.attrs); q.a = {k: list(v) for k, v in m.a.items()}; LIEU.maille(q); a = q.a
    i = np.asarray(m.idx); p, n, c = (np.asarray(a[k], float).reshape(-1, 3)[i].reshape(-1, 3, 3) for k in ('position', 'normal', 'color'))
    return p[..., [0, 2, 1]] * (1, -1, 1), n[:, 0][:, [0, 2, 1]] * (1, -1, 1), c, np.repeat(np.asarray(m.nues), np.asarray(m.coins) - 2, axis=0)


def tables(M, jeu=False, sauf=()): return tuple(map(np.concatenate, zip(*(table(m, jeu) for k, m in M.lots.items() if k not in sauf))))


def aires(T): return np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2


def rayons(T, O, D, t0=0.02):
    """Distance du premier triangle rencontré depuis chaque point `O` dans la direction `D` (Möller-Trumbore : un autre calcul que la carte d'ombre)."""
    e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; r = np.full(len(O), np.inf)
    for i, (o, d) in enumerate(zip(O, np.broadcast_to(D, O.shape))):
        h = np.cross(d, e2); a = (e1 * h).sum(1); ok = np.abs(a) > 1e-9; f = np.where(ok, 1 / np.where(ok, a, 1), 0); s = o - T[:, 0]; u = f * (s * h).sum(1); q = np.cross(s, e1); v = f * (q @ d); t = f * (e2 * q).sum(1)
        t = t[ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > t0)]; r[i] = t.min() if len(t) else np.inf
    return r


def commune(p, q):
    """Aire commune à deux triangles du plan."""
    s = lambda P: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) / 2; q = q if s(q) > 0 else q[::-1]
    for a, b in zip(q, q[1:] + q[:1]):
        g = lambda w: (b[0] - a[0]) * (w[1] - a[1]) - (b[1] - a[1]) * (w[0] - a[0]); r = []
        for m, k in zip(p, p[1:] + p[:1]):
            gm, gk = g(m), g(k)
            if gm >= 0: r.append(m)
            if gm * gk < 0: f = gm / (gm - gk); r.append([m[0] + f * (k[0] - m[0]), m[1] + f * (k[1] - m[1])])
        p = r
        if not p: return 0.0
    return abs(s(p))


def confondues(T, N, face, ecart=0.004):
    """Aire (m²) des faces de même côté, dans le même plan, qui se recouvrent : elles scintillent. Le plan est repris des sommets, la normale rangée étant arrondie."""
    paquets = collections.defaultdict(list); total, ou = 0.0, None; X = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); a2 = np.linalg.norm(X, axis=1); X = X / np.maximum(a2, 1e-9)[:, None]; G = T.mean(1)
    for i, q in enumerate(np.round(N * 128).astype(int).tolist()): paquets[tuple(q)].append(i)
    for I in map(np.array, paquets.values()):
        n = N[I[0]]; u = np.cross(n, (0, 0, 1.0) if abs(n[2]) < 0.9 else (1.0, 0, 0)); u /= np.linalg.norm(u); v = np.cross(n, u); Q = np.stack([T[I] @ u, T[I] @ v], -1); bas, haut = Q.min(1) + 0.01, Q.max(1) - 0.01
        for a in range(len(I) - 1):
            k = I[a]; J = I[a + 1:]; proche = (bas[a] < haut[a + 1:]).all(1) & (bas[a + 1:] < haut[a]).all(1) & (face[J] != face[k])
            # distance du centre de la petite au plan de la grande
            d = np.where(a2[J] < a2[k], np.abs((G[J] - T[k, 0]) @ X[k]), np.abs(((G[k] - T[J, 0]) * X[J]).sum(1)))
            for b in np.flatnonzero(proche & (d < ecart)) + a + 1:
                x = commune(Q[a].tolist(), Q[b].tolist())
                if x > 0.001: total += x; ou = T[k].mean(0).round(2).tolist()
    return total, ou


def solides(M):
    L = []; garde, M.R.poser, M.poser = (M.R.poser, M.poser), *[lambda x, y, hw, hh, tag, z, ca=1.0, sa=0.0: L.append((x, y, hw, hh, ca, sa, z))] * 2; M.solides(); M.R.poser, M.poser = garde; return L


def entree(L, o, d):
    """Distance de `o` au premier solide dans la direction `d` (plan)."""
    r = math.inf
    for x, y, w, h, c, s, _ in L:
        px, py = (o[0] - x) * c + (o[1] - y) * s, -(o[0] - x) * s + (o[1] - y) * c; dx, dy = d[0] * c + d[1] * s, -d[0] * s + d[1] * c; a, b = 0.0, math.inf
        for p, q, e in ((px, dx, w), (py, dy, h)):
            if abs(q) < 1e-9:
                if abs(p) > e: b = -1.0
            else: t = sorted(((-e - p) / q, (e - p) / q)); a, b = max(a, t[0]), min(b, t[1])
        if a <= b: r = min(r, a)
    return r


def sol_lieu():
    """Le terrain de la grille en triangles (et leurs normales), prolongé à plat au-delà, avec une jupe : un regard rasant ne passe pas dessous."""
    X, Y = np.arange(-80, 124, 4.0), np.arange(-60, 136, 4.0); Z = np.array([[terrain(min(max(x, -79), 65), min(max(y, -55), 130)) if x < 66 else min(3.0, terrain(65, min(max(y, -55), 130))) for x in X] for y in Y]); g = lambda i, j: (X[i], Y[j], Z[j, i])
    S = np.array([t for i in range(len(X) - 1) for j in range(len(Y) - 1) for t in ((g(i, j), g(i + 1, j), g(i + 1, j + 1)), (g(i, j), g(i + 1, j + 1), g(i, j + 1)))])
    tour = [g(i, 0) for i in range(len(X))] + [g(len(X) - 1, j) for j in range(1, len(Y))] + [g(i, len(Y) - 1) for i in range(len(X) - 2, -1, -1)] + [g(0, j) for j in range(len(Y) - 2, 0, -1)]; f = lambda p: (*p[:2], -30.0)
    S = np.concatenate([S, [t for a, b in zip(tour, tour[1:] + tour[:1]) for t in ((f(a), f(b), b), (f(a), b, a))]]); n = np.cross(S[:, 1] - S[:, 0], S[:, 2] - S[:, 0]); return S, n / np.linalg.norm(n, axis=1, keepdims=True)


SOL_LIEU = sol_lieu()


def posees(nom, m, part=0.0, angle=0.0):
    """[(triangles, normales, couleurs)] d'un monument, cabines à `part` de leur course, plateau tourné de `angle`."""
    for k, q in m.lots.items():
        T, N, C, _ = table(q)
        if k == 'cabines': a, b = (np.array(p) for p in m.places[k]); yield T + (0, *(b - a)[1:] * part), N, C; yield T + ((b - a)[0], *(b - a)[1:] * (1 - part)), N, C
        elif k == 'manege': c, s = math.cos(angle), math.sin(angle); o = np.array((*POSES[nom][2][:2], 0)); G = np.array(((c, s, 0), (-s, c, 0), (0, 0, 1))); yield (T - o) @ G + o, N @ G, C
        else: yield T, N, C


def communs(nom, M, dire):
    T, N, _, _ = tables(M); a = aires(T); minces = 2 * a / np.linalg.norm(T - T[:, [1, 2, 0]], axis=2).max(1) < 0.002; dire(not minces.any(), f"{int(minces.sum())} triangle d'aire nulle (moins de 2 mm de haut)")
    rang = np.concatenate([np.repeat(np.arange(len(m.coins)), np.asarray(m.coins) - 2) + 1e5 * i for i, m in enumerate(M.lots.values())]); x, ou = confondues(T, N, rang); dire(x < 0.01, f'faces confondues dans un même plan : {x:.3f} m²' + (f', dont une vers {ou}' if ou else ''))
    # trous : part des pixels qui montrent le dos d'une face (le jeu ne le dessine pas : on verrait au travers), le terrain devant ; les cabines au tiers de leur course
    t, n = zip(*(q[:2] for q in posees(nom, M, 0.35))); S, _ = SOL_LIEU; n = np.concatenate([*n, np.zeros_like(S[:, 0])]); vu = dos = 0
    for h in (3, 20, 50):
        for w in range(0, 360, 30):
            D = np.array([math.cos(math.radians(w)) * math.cos(math.radians(h)), math.sin(math.radians(w)) * math.cos(math.radians(h)), math.sin(math.radians(h))]); q = MC.Regard(np.concatenate([*t, S]), D, 0.05).qui; q = q[(q >= 0) & (q < len(n) - len(S))]; vu += len(q); dos += int((n[q] @ D < -0.01).sum())
    pire = 100 * dos / vu
    dire(pire < 0.1, f'trous : {pire:.3f} % des pixels montrent un dos de face (au plus 0,1)')
    V = T.reshape(-1, 3); n = int(((V[:, 0] > SKI[0]) & (V[:, 0] < SKI[1]) & (V[:, 1] > SKI[2]) & (V[:, 1] < SKI[3])).sum()); dire(n == 0, f'couloir de ski : {n} sommet dedans')


def a_l_ombre(recu, H, nz, nl):
    """Faces cuites à l'ombre, lues dans leur seule couleur : la part de ciel tirée du vert doit rendre le rouge et le bleu, au soleil ou à l'ombre ; la moins fausse l'emporte."""
    d = np.clip(nz, 0, 1)[:, None]; R = H * (1 + (MC.RENVOI_BUTTE - 1) * (1 - 0.5 * d)); e = []
    for part in (1.0, 0.4 * d * d):
        reste = recu - MC.SOLEIL * nl[:, None] * part; v = np.clip(reste[:, 1:2] / R[:, 1:2], MC.CREUX, 1); e.append(np.abs(reste - R * v ** (0.9, 1.0, 1.12)).sum(1))
    return e[1] < e[0]


def lumiere(M, dire, nom_lot):
    """Ombre portée du lot fixe contre un lancer de rayons vers le soleil du jeu, tout mis dans le repère du jeu."""
    autour = tables(M, True, [k for k, s in M.MOBILES.items() if s == 'glisse'])[0]; T, N, C, nue = table(M.lots[nom_lot], True); nl = N @ SOLEIL_JEU; a = aires(T); I = np.flatnonzero((nl > 0.3) & (a > 1e-3)); I = np.random.default_rng(1245).choice(I, 900, p=a[I] / a[I].sum())
    # au milieu de la face entière, là où l'ombre a été lue
    m = M.lots[nom_lot]; coins = np.asarray(m.coins); f = np.repeat(np.arange(len(coins)), coins - 2)[I]; q = ZO.Maille(m.attrs); q.a = {k: list(v) for k, v in m.a.items()}; LIEU.maille(q); p = np.asarray(q.a['position']).reshape(-1, 3)[:, [0, 2, 1]] * (1, -1, 1)
    g = np.repeat(np.arange(len(coins)), coins); centre = np.stack([np.bincount(g, p[:, j]) for j in range(3)], 1) / coins[:, None]; o = centre[f] + N[I] * 0.04
    # quatre rayons à 6 cm autour, dans le plan de la face : un centre au ras d'un bord d'ombre peut tomber des deux côtés, il ne compte pas
    u = np.cross(N[I], SOLEIL_JEU + (0.01, 0.02, 0)); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(u, N[I]); K = np.stack([np.isfinite(rayons(autour, o + 0.06 * d, SOLEIL_JEU)) for d in (u, -u, w, -w)]); vrai = K.all(0); net = vrai | ~K.any(0)
    H0 = MC.ambiance(N[:, 2:3]); recu = C.mean(1) / nue * (MC.SOLEIL * np.clip(nl, 0, None)[:, None] + H0); cuite = a_l_ombre(recu[I], H0[I], N[I, 2], nl[I])
    tort, oubli = (cuite & ~vrai & net).mean(), (~cuite & vrai).mean(); dire(net.mean() > 0.8 and tort < 0.03 and oubli < 0.03, f"ombre cuite de `{nom_lot}` dans le repère du jeu : {100 * tort:.1f} % de surface au soleil cuite à l'ombre, {100 * oubli:.1f} % d'ombre oubliée (au plus 3) ; {100 * vrai.mean():.0f} % à l'ombre, {100 * (1 - net.mean()):.0f} % indécis (au plus 20)")
    # une face au soleil ne reçoit, soleil du jeu ôté, que son renvoi (de `CREUX` au tout) : un angle faux laisse trop ou pas assez, même sans ombre
    clair = net & ~vrai; R = 1 + (MC.RENVOI_BUTTE[0] - 1) * (1 - 0.5 * np.clip(N[I, 2], 0, 1)); r = ((recu[I, 0] - MC.SOLEIL[0] * nl[I]) / (H0[I, 0] * R))[clair]; x = ((r < 0.9 * MC.CREUX) | (r > 1.05)).mean(); dire(x < 0.03, f"angle du soleil de `{nom_lot}` : {100 * x:.1f} % des faces au soleil hors de leur renvoi (au plus 3), part de {r.min():.2f} à {r.max():.2f}")


def accord(M, dire, sol, hauteurs):
    """Solides contre dessin : des rayons horizontaux vers le bord de chaque solide, à plusieurs hauteurs ; la première rencontre est à 9 cm au plus de la sienne."""
    T = tables(M, sauf=['cabines'])[0]; L = solides(M); G = np.random.default_rng(45); O, D, S = [], [], []
    for x, y, w, h, c, s, z in L:
        for e, l, nx, ny in ((w, h, 1, 0), (w, h, -1, 0), (h, w, 0, 1), (h, w, 0, -1)):
            for u in G.uniform(-l + 0.12, l - 0.12, 10):
                a, b = (nx * (e + 1.5) + ny * u, ny * (e + 1.5) + nx * u); o = (x + a * c - b * s, y + a * s + b * c); d = (-nx * c + ny * s, -nx * s - ny * c); t = entree(L, o, d)
                # départ dans un autre solide, ou bord caché derrière un autre
                if 1.4 < t < 1.6: O.append(o); D.append(d); S.append(t)
    d = np.full(len(O), np.inf)
    for h in hauteurs: P = np.array([(*o, sol(*o) + h) for o in O]); d = np.minimum(d, rayons(T, P, np.array([(*q, 0.0) for q in D])))
    e = np.abs(d - S); i = int(e.argmax()); dire(e[i] <= ECART, f'{len(L)} solides : {100 * e[i]:.1f} cm au pire du dessin (au plus 9), {len(O)} rayons' + (f', vers {np.round(O[i], 1).tolist()}' if e[i] > ECART else '')); return L


def mobiles(M, dire):
    """Le modèle posé par `mobiles()` retombe sur le dessin en place."""
    for nom, (m, poses) in M.mobiles().items():
        x, h, z, r, _ = poses[0]; c, s = math.cos(r), math.sin(r); p = np.asarray(m.a['position']).reshape(-1, 3); q = np.stack([p[:, 0] * c + p[:, 2] * s + x, p[:, 1] + h, -p[:, 0] * s + p[:, 2] * c + z], 1); e = np.abs(q - np.asarray(M.lots[nom].a['position']).reshape(-1, 3)).max()
        dire(e < 1e-3, f'`{nom}` posé par `mobiles()` : {1000 * e:.2f} mm du dessin, {len(poses)} copie(s)')


def controler_funiculaire(M, dire):
    x0, y0, _, z0 = POSES['funiculaire'][2]; pente = M.pente; lumiere(M, dire, 'funiculaire'); mobiles(M, dire); T = table(M.lots['funiculaire'])[0]; V = T.reshape(-1, 3) - (x0, y0, z0)
    sol = lambda x, y: z0 + (0.0 if y - y0 < 0 else M.haut if y - y0 > F.LONGUEUR else pente * (y - y0)); accord(M, dire, sol, (-0.4, 0.1, 0.6, 1.0))
    rails = [t for t, n in zip(T.reshape(-1, 3, 3) - (x0, y0, z0), table(M.lots['funiculaire'])[3]) if np.allclose(n, MC.lin(F.ACIER))]; r = np.concatenate(rails); l, d = np.ptp(r[:, 1]), np.ptp(r[:, 2]); dire(107 < l < 109 and 34 < d < 36, f'rails : {l:.1f} m en plan, {d:.1f} m de dénivelé')
    # course : un rayon de chaque sommet de la cabine, dans le sens de la marche, ne rencontre rien avant l'arrivée ; écart au rail ; croisement
    C = MC.triangles([M.lots['cabines']]).reshape(-1, 3); a, b = (np.array(p) for p in M.places['cabines']); u = np.array((0.0, b[1] - a[1], b[2] - a[2])); course = float(np.linalg.norm(u)); u /= course; P = np.unique(C.round(3), axis=0); libre = rayons(T, P, u); dire(libre.min() > course, f"cabine : voie libre sur {course:.1f} m (premier obstacle à {'aucun' if np.isinf(libre.min()) else round(float(libre.min()), 1)})")
    b2 = np.unique((C + (*(b - a)[:1], *(b - a)[1:])).round(3), axis=0); libre = rayons(T, b2, -u); dire(libre.min() > course, 'seconde cabine : ' + ('voie libre' if libre.min() > course else f'obstacle à {libre.min():.1f} m'))
    Z = np.array((0, 0, 1.0)); h = min(rayons(T, P, Z).max(), 99), min(rayons(T, b2, Z).max(), 99); m = min(rayons(T, P[P[:, 2] > P[:, 2].max() - 0.01], Z).min(), rayons(T, b2[b2[:, 2] > b2[:, 2].max() - 0.01], Z).min()); dire(max(h) < 12 and m > 0.1, f"cabines à quai entières sous le toit de leur gare, {m:.2f} m au-dessus du point le plus haut" if max(h) < 99 else 'cabine à quai : elle perce le toit de la gare')
    C = C - (x0, y0, z0); g = (C[:, 2] - [M.pont(s) for s in C[:, 1]]).min() - 0.16; dire(0 < g < 0.05, f'châssis à {100 * g:.0f} cm au-dessus des rails'); e = float(b[0] - a[0] - np.ptp(C[:, 0])); dire(e > 1.0, f'croisement : {e:.2f} m entre les deux cabines')
    s = np.arange(F.HALLE, F.LONGUEUR - F.HALLE, 2.0); e = [z0 + M.pont(q) - terrain(x0 + k * F.DEMI, y0 + q) for q in s for k in (-1, 0, 1)]; dire(min(e) > 0 and max(e) < F.PONT - F.SOUS, f'plateforme de {min(e):.2f} à {max(e):.2f} m au-dessus du terrain (murs enterrés jusqu\'à {F.PONT - F.SOUS:.1f} m)')
    e = [z0 + (M.haut if h else 0.0) - terrain(x0 + x, y0 + y) for h, y in ((0, -F.PAVILLON - 0.6), (1, F.LONGUEUR + F.PAVILLON + 0.6)) for x in (-5.2, 0, 5.2)]; e = [q + 0.75 * (i > 2) for i, q in enumerate(e)]; dire(max(map(abs, e)) < 0.03, f'seuils des gares, des trois portes : au plus {100 * max(map(abs, e)):.1f} cm du terrain (3)')


def controler_halle(M, dire):
    x0, y0, _, z0 = POSES['halle'][2]; lumiere(M, dire, 'halle'); accord(M, dire, lambda x, y: z0, (0.2, 0.6, 1.0, 1.6)); T, N, _, nue = table(M.lots['halle']); V = T.reshape(-1, 3)[T.reshape(-1, 3)[:, 2] < z0 + 1.0]; e = np.ptp(V[:, 0]), np.ptp(V[:, 1])
    dire(abs(e[0] - 45) < 0.1 and abs(e[1] - 82) < 0.1, f'emprise {e[0]:.1f} × {e[1]:.1f} m (45 × 82)'); verre = (np.abs(nue / nue[:, :1] - np.array(MC.lin(MC.VERRE)) / MC.lin(MC.VERRE)[0]).max(1) < 1e-6) & (T[..., 2].max(1) < z0 + H.CORNICHE) & (N[:, 2] ** 2 < 0.01)
    axes = lambda k, d: sum(b[0] > a + 0.5 for a, b in zip(*(lambda q: ([-1e9, *np.maximum.accumulate(q[:, 1])], q))(np.sort(np.stack([T[verre & (N[:, k] < -0.9)][:, :, d].min(1), T[verre & (N[:, k] < -0.9)][:, :, d].max(1)], 1), axis=0)))); a, b = axes(0, 1), axes(1, 0); dire((a, b) == (12, 6), f'verrières en arcades : {a} à l\'ouest, {b} au sud (12 et 6)')


def controler_manege(M, dire):
    x0, y0, _, z0 = POSES['manege'][2]; lumiere(M, dire, 'manege-socle'); mobiles(M, dire); accord(M, dire, lambda x, y: z0, (-0.4, 0.05, 0.15, 0.35)); T, N, C, nue = table(M.lots['manege']); V = tables(M)[0].reshape(-1, 3); r = float(np.hypot(V[:, 0] - x0, V[:, 1] - y0).max()); dire(x0 + r <= 3.0, f'rayon {r:.2f} m, tout tour compris : x au plus {x0 + r:.2f} (3)')
    e = max(terrain(x0 + 5.3 * math.cos(a), y0 + 5.3 * math.sin(a)) for a in np.arange(0, 6.3, 0.2)), min(terrain(x0 + 5.3 * math.cos(a), y0 + 5.3 * math.sin(a)) for a in np.arange(0, 6.3, 0.2)); dire(e[0] - z0 < MA.Z_BAS and z0 + MA.SOUS < e[1], f'plancher à {z0 + MA.Z_BAS:.2f} m, terrain de {e[1]:.2f} à {e[0]:.2f}, socle enterré jusqu\'à {z0 + MA.SOUS:.2f}')
    # ce qui tourne ne garde l'ombre d'aucun côté : la lumière reçue par le fût, la même tout autour (la part du soleil réel est ôtée)
    nl = np.clip(N @ np.array(ZO.VERS_SOLEIL), 0, None)[:, None]; m = M.lots['manege']; c = np.asarray(m.nues)[:, 0]; f = np.flatnonzero((np.abs(nue - MC.lin(MA.CREME)).max(1) < 1e-6) & (np.abs(N[:, 2]) < 0.1) & (T[..., 2].max(1) < z0 + MA.Z_ETAGE) & (T[..., 2].min(1) > z0 + MA.Z_BAS - 0.01) & (np.hypot(T[..., 0] - x0, T[..., 1] - y0).max(1) < 1.6))
    v = (C[f].mean(1) / nue[f])[:, 0]; dire(len(f) == 24 and np.ptp(v) / v.mean() < 0.35, f'fût du manège : lumière cuite égale à {100 * np.ptp(v) / v.mean():.0f} % près sur le tour (au plus 35), {len(f)} faces')


CONTROLES = {'funiculaire': controler_funiculaire, 'halle': controler_halle, 'manege': controler_manege}


def controler(noms=tuple(POSES)):
    """(tout est bon, lignes, monuments)."""
    ok, lignes, M = True, [], {}
    for nom in noms:
        def dire(bon, texte): nonlocal ok; ok &= bool(bon); lignes.append(('OK   ' if bon else 'FAUX ') + nom + ' : ' + texte)
        M[nom] = construire(nom); communs(nom, M[nom], dire); CONTROLES[nom](M[nom], dire)
    if len(noms) == len(POSES):
        par = {k: m.tri() * len(q.places.get(k, (1,))) for q in M.values() for k, m in q.lots.items()}; n = sum(par.values()); bon = n <= TOTAL and len(par) <= APPELS; ok &= bon
        lignes.append(('OK   ' if bon else 'FAUX ') + f'ensemble : {n} triangles (au plus {TOTAL}), {len(par)} appels (au plus {APPELS}) : ' + ', '.join(f'{k} {v}' for k, v in par.items()))
    return ok, lignes, M


# ------------------------------------------------------------------ vues à la lumière du jeu (hors du jeu, sans navigateur)
def tons(c):
    """Exposition, courbe neutre et contraste du rendu du jeu (soleil.ts, plein jour), puis sRGB, de 0 à 1."""
    v = c * 1.54; x = v.min(-1, keepdims=True); v = v - np.where(x < 0.08, x - 6.25 * x * x, 0.04); pic = v.max(-1, keepdims=True); e = 1 - 0.0576 / np.maximum(pic - 0.52, 1e-6); g = 1 - 1 / (0.15 * (pic - e) + 1)
    n = np.maximum(np.where(pic < 0.76, v, v * e / np.maximum(pic, 1e-6) * (1 - g) + e * g), 0); l = (n @ np.array((0.3, 0.59, 0.11)))[..., None]; q = np.maximum(1 - l / 0.3, 0); f = np.sqrt(l + 0.34 * q * q); t = np.clip(l * f / 0.4, 0, 1)
    froid, chaud = np.array((0.9, 0.98, 1.13)), np.array((1.03, 0.995, 0.92)); v = n * f * (froid + (chaud - froid) * t); return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 0, 1) ** (1 / 2.4) - 0.055)


def scene(M, part=0.35, angle=0.0):
    """Les monuments, cabines à `part` de leur course, plateau tourné de `angle`, sur le terrain de la grille (gris clair, prolongé à plat au-delà)."""
    S, n = SOL_LIEU; T, N, C = (np.concatenate(q) for q in zip(*(t for nom, m in M.items() for t in posees(nom, m, part, angle)), (S, n, np.tile(MC.lin((150, 152, 128)), (len(S), 3, 1)))))
    # l'image jette un triangle qui passe derrière l'œil : les grands sont coupés en deux tant qu'un côté dépasse 5 m
    while True:
        c = np.linalg.norm(T - T[:, [1, 2, 0]], axis=2); k = c.argmax(1); g = c.max(1) > 5.0
        if not g.any(): return T, N, C
        i = np.flatnonzero(g); a, b, d = k[i], (k[i] + 1) % 3, (k[i] + 2) % 3; f = lambda V: np.concatenate([V[~g], np.stack([V[i, a], (V[i, a] + V[i, b]) / 2, V[i, d]], 1), np.stack([(V[i, a] + V[i, b]) / 2, V[i, b], V[i, d]], 1)]); T, N, C = f(T), np.concatenate([N[~g], N[i], N[i]]), f(C)


def vue(S, oeil, cible, champ=55, L=480, H=640, k=2):
    """Perspective au tampon de profondeur, dans le repère du lieu, `champ` vertical en degrés. Un dos de face sort magenta : c'est un trou."""
    T, N, C = S; e, c = np.array(oeil, float), np.array(cible, float); f = c - e; f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, f); q = T - e; x, y, z = q @ r, q @ u, q @ f
    ok = (z > 0.3).all(1); z = np.maximum(z, 0.3); W = H * k / 2 / math.tan(math.radians(champ) / 2); X, Y = L * k / 2 + x / z * W, H * k / 2 - y / z * W; qui = voir.trace(X, Y, 1 / z, ok, L * k, H * k); j, i = np.nonzero(qui >= 0); t = qui[j, i]
    px, py, x, y, w = i + 0.5, j + 0.5, X[t], Y[t], 1 / z[t]; d = (y[:, 1] - y[:, 2]) * (x[:, 0] - x[:, 2]) + (x[:, 2] - x[:, 1]) * (y[:, 0] - y[:, 2])
    a = ((y[:, 1] - y[:, 2]) * (px - x[:, 2]) + (x[:, 2] - x[:, 1]) * (py - y[:, 2])) / d; b = ((y[:, 2] - y[:, 0]) * (px - x[:, 2]) + (x[:, 0] - x[:, 2]) * (py - y[:, 2])) / d; g = np.stack([a, b, 1 - a - b], 1) * w; g /= g.sum(1, keepdims=True)
    n = N[t]; al = (C[t] * g[..., None]).sum(1); v = tons(al / math.pi * (MC.SOLEIL * np.clip(n @ np.array(ZO.VERS_SOLEIL), 0, None)[:, None] + MC.ambiance(n[:, 2:3]))); v[((T[t][:, 0] - e) * n).sum(1) > 0] = (1, 0, 1)
    I = np.empty((H * k, L * k, 3)); I[:] = (0.59, 0.73, 0.88); I[j, i] = v; return (np.clip(I.reshape(H, k, L, k, 3).mean((1, 3)), 0, 1) * 255 + 0.5).astype('u1')


VUES = {'funiculaire': (('gare basse, à pied', (-36, -27, 10.4), (-44, 0, 13)), ('le long de la voie', (-34, 30, 24), (-44, 48, 26)), ('de la place', (2, -30, 8), (-42, 50, 24)), ('gare haute, du parvis', (-36, 121, 47), (-44, 104, 46.5)), ('cabines de près', (-38, 24, 23.5), (-47, 31, 23.5)), ('gare basse, de la pente', (-31, 22, 20), (-45, 2, 13)), ('dessus', (-90, 20, 75), (-44, 48, 25)), ('dans la voie', (-44, 13, 18.3), (-44, 60, 30.5))),
        'halle': (('ouest, à pied', (50, -30, 7.5), (72, -8, 8)), ('angle sud-ouest', (52, -66, 5), (80, -20, 8)), ('du parvis', (0, 125, 48), (90, 0, 8)), ('une travée', (61, 5, 4.9), (71, 7, 7.5))),
        'manege': (('à pied', (-14, -25, 8), (-2.5, -10.5, 10)), ('de près', (-10, -17.5, 8), (-3, -11, 9)), ('de la pente', (6, 22, 19), (-2.5, -10.5, 9)), ('de 45 m', (12, -52, 8.5), (-2.5, -10.5, 10)))}


def planche(vues, nom, colonnes=4):
    from PIL import Image, ImageDraw
    h, l = vues[0][1].shape[:2]; h += 16; I = Image.new('RGB', (l * colonnes, h * -(-len(vues) // colonnes)), 'white'); d = ImageDraw.Draw(I)
    for i, (t, v) in enumerate(vues): x, y = l * (i % colonnes), h * (i // colonnes); I.paste(Image.fromarray(v), (x, y + 16)); d.text((x + 4, y + 2), t, fill='black')
    I.save(nom)


# ------------------------------------------------------------------ les défauts connus, remis un par un
def defauts():
    """[(monument, nom du défaut, mot attendu dans une ligne FAUX, (objet, attribut, valeur fausse)...)]"""
    def nulle(f): return lambda s: (f(s), s.Q.plan([(0, 0, 9), (1, 0, 9), (2, 0.0005, 9)], MC.FER, (0, 0, 1)))
    def double(f): return lambda s: (f(s), s.quad(((-H.HX, 0), (0, -1), (-1, 0)), -8, 0.2, 8, 1.0, MC.FER))
    def sans(faces): f = MC.Monument.boite; return lambda s, *a: f(s, *a[:7], a[7].replace(faces, '') if len(a) > 7 else 'hsnoe'.replace(faces, ''))
    tourne = lambda a, d: (a[0] * math.cos(d) - a[1] * math.sin(d), a[0] * math.sin(d) + a[1] * math.cos(d), a[2]); faux = tuple(SOLEIL_JEU)
    decale = lambda s, tag='zone-pavillon': s.R.solide(0.12, 0, H.HX, H.HY, tag, 10); rond = lambda s, tag='zone-kiosque': s.R.solide(0, 0, MA.SOCLE, MA.SOCLE, tag, 9)
    court = F.Funiculaire.masses; voies = lambda s: [q if i else ([(x * 0.97, y) for x, y in q[0]], *q[1:]) for i, q in enumerate(court(s))]
    return [*((n, 'soleil non tourné', 'angle du soleil', (ZO, 'VERS_SOLEIL', faux)) for n in POSES), ('funiculaire', 'soleil tourné deux fois', 'angle du soleil', (ZO, 'VERS_SOLEIL', tourne(ZO.VERS_SOLEIL, math.radians(-30.25)))),
            ('halle', "triangle d'aire nulle", 'aire nulle', (H.Halle, 'construire', nulle(H.Halle.construire))), ('halle', 'socle en double', 'confondues', (H.Halle, 'construire', double(H.Halle.construire))), ('halle', 'mur du fond oublié', 'trous', (MC.Monument, 'boite', sans('e'))),
            ('halle', 'solide décalé de 12 cm', 'solides', (H.Halle, 'solides', decale)), ('halle', 'façade 20 cm trop loin', 'emprise', (H, 'HX', 22.7)), ('manege', 'solide carré', 'solides', (MA.Manege, 'solides', rond)), ('manege', 'toit trop large', 'rayon', (MA, 'RAYON', 5.8)), ('manege', "plateau cuit comme s'il était fixe", 'fût', (MA.Manege, 'MOBILES', {'manege': 'fixe'})),
            ('funiculaire', 'halle trop basse pour la cabine', 'à quai', (F, 'EGOUT', 2.6), (F, 'FAITE', 2.9)), ('funiculaire', 'pente trop faible', 'dénivelé', (F.Funiculaire, '__init__', lambda s, *a, f=F.Funiculaire.__init__: f(s, *a, denivele=31.0))), ('funiculaire', 'solide de la gare trop étroit', 'solides', (F.Funiculaire, 'masses', voies)),
            ('manege', 'posé dans le couloir de ski', 'couloir', (sys.modules[__name__], 'POSES', {**POSES, 'manege': (MA, 'Manege', (2.0, *BP.MONUMENTS['manege'][1:]))}))]


def eprouver(mots=()):
    tout = True
    for monument, nom, mot, *changes in defauts():
        if mots and not any(m in nom for m in mots): continue
        garde = [(o, k, getattr(o, k)) for o, k, _ in changes]; [setattr(o, k, v) for o, k, v in changes]
        try: _, lignes, _ = controler((monument,))
        finally: [setattr(o, k, v) for o, k, v in garde]
        rouge = [x for x in lignes if x.startswith('FAUX')]; bon = any(mot in x for x in rouge); tout &= bon; print(('rougit  ' if bon else 'MUET    ') + f'{monument}, {nom} : ' + (' | '.join(x[5:] for x in rouge) or 'rien'), flush=True)
    return tout


if __name__ == '__main__':
    if '--defauts' in sys.argv: sys.exit(0 if eprouver(sys.argv[2:]) else 1)
    tout, lignes, M = controler(); print('\n'.join(lignes))
    if len(sys.argv) > 1:
        S = scene(M)
        for nom, L in VUES.items(): planche([(t, vue(S, *v)) for t, *v in L], os.path.join(sys.argv[1], nom + '.png'))
    print('tout est bon' if tout else 'à reprendre'); sys.exit(0 if tout else 1)
