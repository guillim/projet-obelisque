"""T1397 (docs/lieux/devantures-hd.md, « Une façade refaite par numéro ») : la HD d'une boutique dont la façade vient de `numeros/`, que `pres_auto.py` ne voit pas.

  python3 tools/lieux/commun/facade_main.py <lieu> <x> <y> <nx> <ny> <demi> [<devant>]     # les cotes de ce que le paquet en ligne montre à cette adresse

Ici : le relevé des cotes, la salle d'une chaîne posée derrière une porte donnée, et les pièces de dehors qui servent à plus d'une adresse. La façade, elle, s'écrit dans
le `pres.py` du lieu, avec les teintes et les dessins de son fichier de `numeros/`. Repère : `s` depuis le bord gauche vu de la rue, `d` vers la rue, `z` vers le haut, en mètres."""
import math, sys

import numpy as np

from etalages_pres import SOL
from zones_outils import VERS_SOLEIL


# ---------------------------------------------------------------- le dedans
def debout(garni):
    """Les meubles posés au sol montent avec lui (`salle`), et ce qui est posé sur leurs tables aussi."""
    au_sol = lambda d, z: abs(z - SOL) < 1e-6 and d < 0; tables = [(s, d) for n, s, d, z, *_ in garni if au_sol(d, z) and n.startswith('table')]
    monte = lambda s, d, z: au_sol(d, z) or d < 0 and 0.6 < z - SOL < 0.85 and any(abs(s - a) < 0.75 and abs(d - b) < 0.45 for a, b in tables)
    return [(n, s, d, z + 0.012 if monte(s, d, z) else z, *r) for n, s, d, z, *r in garni]
def salle(A, M, range_):
    """La salle de la chaîne `M` rangée par `M.disposer(largeur, porte)`, telle quelle ; son sol 12 mm au-dessus du trottoir, qui passe sous les immeubles à la même hauteur."""
    face = A.face; A.face = lambda P, *b, **c: face([(s, d, z + 0.012) for s, d, z in P] if all(abs(q[2] - SOL) < 1e-6 for q in P) else P, *b, **c)
    try: M.salle(A, **range_['salle'])
    finally: del A.face
    M.poser(A, debout(range_['pieces']))


# ---------------------------------------------------------------- le dehors
def trait(A, pts, s, z, d, w, mat, tranche, ep=0.02):
    """Une lettre à soi en relief : la ligne brisée `pts` [(x, y)] au trait de `w`, onglets aux angles, épaisse de `ep` devant `d` ; `s`, `z` : son coin bas gauche."""
    P = [np.array(p, float) for p in pts]; D = [(b - a) / np.linalg.norm(b - a) for a, b in zip(P, P[1:])]; G = []; O = lambda v, dd: (s + v[0], dd, z + v[1])
    for i, p in enumerate(P):
        t0, t1 = D[max(0, i - 1)], D[min(i, len(D) - 1)]; n0, n1 = np.array((-t0[1], t0[0])), np.array((-t1[1], t1[0])); m = n0 + n1; c = max(0.35, float(m @ m) / 2); bout = (-D[0] if i == 0 else D[-1]) * w * 0.4 if i in (0, len(P) - 1) else np.zeros(2)
        G.append((p + bout + m / c * w / 2, p + bout - m / c * w / 2))
    for a, b in zip(G, G[1:]):
        A.face([O(a[0], d + ep), O(b[0], d + ep), O(b[1], d + ep), O(a[1], d + ep)], mat, (0, 1, 0))
        for i in (0, 1): v = (a[i] + b[i]) / 2 - (a[1 - i] + b[1 - i]) / 2; A.face([O(a[i], d), O(b[i], d), O(b[i], d + ep), O(a[i], d + ep)], tranche, (v[0], 0, v[1]))
    for g, v in ((G[0], -D[0]), (G[-1], D[-1])): A.face([O(g[0], d), O(g[1], d), O(g[1], d + ep), O(g[0], d + ep)], tranche, (v[0], 0, v[1]))


def mot(A, nom, s0, z0, l, h, d, r=0.012):
    """Un nom peint sur sa plaque (`etalages_pres.affiche`), rogné d'un texel : son bord lisait la carte d'à côté, un filet clair au-dessus du nom."""
    u = r * h / l; A.face([(s0 + u * l, d, z0 + r * h), (s0 + l - u * l, d, z0 + r * h), (s0 + l - u * l, d, z0 + h - r * h), (s0 + u * l, d, z0 + h - r * h)], (nom, (u, r, 1 - u, 1 - r)), (0, 1, 0))


def store(A, x0, x1, d0, z0, d1, z1, h, n, toile, chute, joue, dessous, barre, bras=()):
    """Un grand store tendu en pente, du mur (`d0`, `z0`) à sa barre (`d1`, `z1`), son lambrequin droit de `h`. `toile` : une image (le dégradé, le mur en haut) ou une matière ;
    les lés ondulent d'un ou deux centimètres, le dessous suit la pente, les bouts sont fermés (B1108)."""
    A.part = 'store'; w = (x1 - x0) / n; onde = lambda i: (0.009 * math.sin(i * 2.4) + 0.006 * math.sin(i * 1.1)) * (0 < i < n); creux = lambda i: (0.02 + 0.012 * math.sin(i * 1.9)) * (0 < i < n); m = (d0 + d1) / 2, (z0 + z1) / 2
    image = lambda v0, v1: toile if isinstance(toile, str) else (toile[0], (0, v0, 1, v1))
    for i in range(n):
        a, b = x0 + w * i, x0 + w * (i + 1); q, r, u, v = onde(i), onde(i + 1), creux(i), creux(i + 1); g = -(r - q) / w * 6
        A.face([(a, m[0], m[1] - u), (b, m[0], m[1] - v), (b, d0, z0), (a, d0, z0)], image(0.5, 1), (g, 1, 2.6)); A.face([(a, d1 + q, z1), (b, d1 + r, z1), (b, m[0], m[1] - v), (a, m[0], m[1] - u)], image(0, 0.5), (g, 1, 2.6))
        A.face([(a, d1 + q * 1.6, z1 - h), (b, d1 + r * 1.6, z1 - h), (b, d1 + r, z1), (a, d1 + q, z1)], chute, (g, 1, 0))
    A.bloc(x0, x1, d1 - 0.005, d1 + 0.022, z1 - 0.012, z1 + 0.016, barre, 'fhgd')
    e = 0.04; A.face([(x0, d0, z0 - e), (x1, d0, z0 - e), (x1, d1 - 0.035, z1 - e), (x0, d1 - 0.035, z1 - e)], dessous, (0, -0.2, -1), 1.6); A.face([(x0, d1 - 0.035, z1 - h), (x1, d1 - 0.035, z1 - h), (x1, d1 - 0.035, z1 - e), (x0, d1 - 0.035, z1 - e)], dessous, (0, -1, 0), 2.4)
    [A.face([(s, d0, z0), (s, d1, z1), (s, d1, z1 - h)], joue, (g, 0, 0)) for s, g in ((x0, -1), (x1, 1))]
    sous = lambda d: z0 + (z1 - z0) * (d - d0) / (d1 - d0) - e
    for s in bras:                                                                # les bras repliables : du mur, sous la toile, jusqu'à la barre
        for (p, zp), (q, zq) in (((d0, sous(d0) - 0.22), ((d0 + d1) / 2, sous((d0 + d1) / 2) - 0.1)), (((d0 + d1) / 2, sous((d0 + d1) / 2) - 0.1), (d1 - 0.03, sous(d1) - 0.02))):
            A.face([(s - 0.018, p, zp), (s + 0.018, p, zp), (s + 0.018, q, zq), (s - 0.018, q, zq)], barre, (0, 0, -1)); [A.face([(s + g * 0.018, p, zp), (s + g * 0.018, q, zq), (s + g * 0.018, q, zq + 0.035), (s + g * 0.018, p, zp + 0.035)], barre, (g, 0, 0)) for g in (-1, 1)]


def a_lombre(A, store=None):
    """T971 (`tronchet/pres.py`), une devanture qui tourne le dos au soleil : ce qui verrait le soleil est couché juste hors de ses rayons, sinon le flanc des montants le prenait sous le store.
    `store` (d0, z0, d1, z1), sa pente : seul ce qu'il couvre est à l'ombre (le dessous, les bras, les flancs de la menuiserie) ; le bandeau et la toile gardent le soleil rasant que la simple montre aussi. Une liste (T1398), plusieurs stores : chacun (d0, z0, d1, z1, s0, s1), où il commence et finit ; tout est alors à l'ombre, sauf leurs toiles."""
    mailler = A.mailles; S = np.array([VERS_SOLEIL[0], VERS_SOLEIL[2], -VERS_SOLEIL[1]]); S = S / np.linalg.norm(S)
    def couvert(P, n):
        Q = np.stack([P[:, 0], -P[:, 2]], 1) - A.a; d = Q @ A.n; creux = lambda d0, z0, d1, z1: z0 + (z1 - z0) * (d - d0) / (d1 - d0) - P[:, 1]
        if isinstance(store, list): return ~np.any([(d > p[0] - 0.01) & (d < p[2] + 0.03) & (creux(*p[:4]) < 0.036) & (Q @ A.t > p[4] - 0.01) & (Q @ A.t < p[5] + 0.01) for p in store], 0)
        d0, z0, d1, _ = store; creux = creux(*store)
        dessous = (d > d0 - 0.002) & (d < d1 - 0.03) & (creux > 0.036) & (creux < 0.6); flanc = (d > -0.1) & (d <= d0 - 0.002) & (P[:, 1] < z0 - 0.02) & (n @ np.array([A.n[0], 0, -A.n[1]]) < 0.7)
        return dessous | flanc
    def mailles():
        L = mailler()
        for m in L:
            if 'normal' not in m: continue
            n = np.asarray(m['normal'], float); g = n @ S * (1 if store is None else couvert(np.asarray(m['position'], float), n)); v = n - np.maximum(g, 0)[:, None] * 1.02 * S; l = np.linalg.norm(v, axis=1); m['normal'] = np.where((g > 0)[:, None], np.where((l > 0.05)[:, None], v / np.maximum(l, 1e-9)[:, None], (A.n[0], 0.0, -A.n[1])), n)
        return L
    A.mailles = mailles; return A


# ---------------------------------------------------------------- le relevé
def cotes(chemin, x, y, nx, ny, demi, devant=2.0, fond=-3.2, haut=4.6):
    """{maille: [(s0, s1, d0, d1, z0, z1, triangles)]} de ce qui touche la façade dans un paquet de lieu ; les triangles d'un même rectangle sont réunis."""
    import annexe as AN
    doc, b = AN.lire(chemin); n = np.array((nx, ny), float); n /= np.linalg.norm(n); t = np.array((-n[1], n[0])); O = np.array((x, y)) - t * demi; r = {}
    for k in doc['mailles']:
        pl, T = bool(k.get('plans')), 4 if k['u32'] else 2; o, q, c = k['att']['position']
        P = AN.tableau(b, o, q, '<f4', 4 * c if pl else 0).reshape(-1, c); I = AN.tableau(b, *k['idx'], '<u%d' % T, T if pl else 0).astype(int).reshape(-1, 3)
        Q = np.stack([P[:, 0], -P[:, 2]], 1) - O; L = np.stack([Q @ t, Q @ n, P[:, 1]], 1)[I]; lo, hi = L.min(1), L.max(1)
        ok = (hi[:, 0] > -0.15) & (lo[:, 0] < 2 * demi + 0.15) & (hi[:, 1] > fond) & (lo[:, 1] < devant) & (lo[:, 2] < haut) & (lo[:, 0] > -12); vus = {}
        for a, z in zip(lo[ok], hi[ok]): cle = tuple(round(float(v), 2) for p in zip(a, z) for v in p); vus[cle] = vus.get(cle, 0) + 1
        if vus: r[k['nom']] = [(*c_, i) for c_, i in sorted(vus.items(), key=lambda v: (v[0][4], v[0][0]))]
    return r


if __name__ == '__main__':
    import glob, os, re
    if len(sys.argv) < 7: raise SystemExit(__doc__)
    pub = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'client', 'public', 'zones'); f = max(glob.glob(os.path.join(pub, sys.argv[1] + '-v*.txt')), key=lambda f: int(re.search(r'-v(\d+)\.txt$', f)[1]))
    for nom, L in cotes(f, *map(float, sys.argv[2:])).items():
        print('== %s : %d formes' % (nom, len(L)))
        for s0, s1, d0, d1, z0, z1, i in L[:60]: print('  s %6.2f %6.2f   d %5.2f %5.2f   z %5.2f %5.2f   %d tri' % (s0, s1, d0, d1, z0, z1, i))
        if len(L) > 60: print('  … %d autres' % (len(L) - 60))
