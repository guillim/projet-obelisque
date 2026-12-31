"""T1062, lot C (docs/lieux/devantures-hd.md, « Les métiers du lot C ») : la pièce, le comptoir et la boutique modèle, communs à cinq métiers.

Chaque métier garde sa palette, son mur peint, ses pièces et ses `STYLES` ; ici, ce qui serait recopié cinq fois. Un style : `mur` (m0, m1), sa part du mur peint en mètres ;
`sol` (matière, 'lames' | 'dalles', largeur) ; `plafond` et `corniche`, des matières."""
import math, random

import etalages_pres as E
from devanture_pres import Atelier, HAUT as RANG
from etalages_pres import SOL


def sol(A, s0, s1, prof, mat, genre, e):
    """Des lames à joints décalés, ou de grands carreaux dont chaque pièce lit un autre bout de la matière."""
    R = random.Random(23)
    for r in range(math.ceil((prof - 0.07) / e - 1e-6)):
        y1 = -0.07 - e * r; y0 = max(-prof, y1 - e); s, k = s0, 0; A.part = 'sol%d' % (r % 5)
        while s < s1 - 1e-6:
            f = min(s1, s + (R.uniform(0.6, 1.9) if genre == 'lames' and not k else 1.9 if genre == 'lames' else 2 * e)); x = 0.83 * k + 0.37 * r if genre == 'lames' else (r % 2) * e; A.face([(s, y1, SOL), (f, y1, SOL), (f, y0, SOL), (s, y0, SOL)], mat, (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f; k += 1


def tour(A, s0, s1, prof, haut, part, large, depart):
    """Le mur peint fait le tour de la pièce sans couture, lu en aller et retour dans sa `part` ; gardé des pas trop courts, qui tournaient sans fin (B1487)."""
    m0, m1 = part; w = m1 - m0; y = (haut - SOL) / (2.95 - SOL)
    def pose(run, l, place, n):
        x = 0.0
        while x < l - 1e-6:
            k, v = divmod(run + x, w); k, v = (k + 1, 0.0) if w - v < 1e-6 else (k, v); q = min(w - v, l - x); a, b = (v, v + q) if k % 2 == 0 else (w - v, w - v - q); P, Q = place(x), place(x + q)
            A.face([(*P, SOL), (*Q, SOL), (*Q, haut), (*P, haut)], ('fond', ((m0 + a) / large, 0, (m0 + b) / large, y)), n); x += q
    r = depart + 4 * w; c = prof - 0.07
    pose(r, s1 - s0, lambda x: (s0 + x, -prof), (0, 1, 0)); pose(r - c, c, lambda x: (s0, -0.07 - x), (1, 0, 0)); pose(r + s1 - s0, c, lambda x: (s1, -prof + x), (-1, 0, 0))


def coque(A, S, large, depart=0.0, prof=3.0, haut=2.95):
    """Sol, plafond, dos du linteau, corniche et murs."""
    s0, s1 = 0.06, A.L - 0.06
    if haut > 2.95 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à 2,95' % (A.cle, haut))
    sol(A, s0, s1, prof, *S['sol']); A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, S.get('plafond', 'c-blanc'), False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True)
    for h, d, e in ((haut - 0.09, 0.04, 0.045), (haut - 0.045, 0.1, 0.045)): A.moulure(s0, s1, [(-prof + d - 0.04, h), (-prof + d, h + e)], S.get('corniche', 'c-blanc'), fin=2.0)
    tour(A, s0, s1, prof, haut, S['mur'], large, depart)


def comptoir(A, a, b, z, corps, dessus, filet, genre='cadres', d=-1.98, f=-2.45, plinthe='c-noir'):
    """Le comptoir de vente, face à la rue : `cadres` moulurés, `lames` verticales ou `lisse` ; la matière du dessus déborde."""
    A.part = 'comptoir'; A.pan(a, b, SOL, SOL + 0.09, d - 0.03, plinthe); [A.joue(x, f, d, SOL, z, corps, g) for x, g in ((a, -1), (b, 1))]; A.pan(a, b, SOL, z, f, corps, 1.5, dos=True); y0, y1 = SOL + 0.09, z - 0.04
    if genre == 'cadres': n = max(1, round((b - a) / 0.62)); [E.panneau(A, a + (b - a) * k / n, a + (b - a) * (k + 1) / n, y0, y1, d, corps, 0.016, 0.065) for k in range(n)]
    elif genre == 'lames':
        n = max(4, round((b - a) / 0.12)); w = (b - a) / n; A.pan(a, b, y0, y1, d - 0.014, filet)
        for k in range(n): x = a + w * k; A.pan(x + 0.006, x + w - 0.006, y0, y1, d - 0.002 * (k % 3), corps)
    else: A.pan(a, b, y0, y1, d, corps, 0.9); A.pan(a, b, y1 - 0.05, y1 - 0.035, d + 0.002, filet)
    A.bloc(a - 0.03, b + 0.03, f - 0.02, d + 0.045, z - 0.04, z, dessus, 'fgdhab', 1.0)


def poser(A, liste, pieces):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): pieces[nom](A)


def modele(M, bois):
    """La boutique modèle, pièces posées et lumière cuite, derrière une devanture ordinaire."""
    A = Atelier(M.NOM, (0, 0), (M.L, 0), {}, {}, M.LAMPES, M.AMBIANCE, metier=M.palette()); M.salle(A, **M.SALLE); M.poser(A, M.MODELE); L = M.L; m = L / 2
    with A.dedans():
        for a, b in ((0.2, m - 0.7), (m + 0.7, L - 0.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, bois, 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, bois, 'fab')
        for a, b in ((0.0, 0.2), (m - 0.7, m - 0.5), (m + 0.5, m + 0.7), (L - 0.2, L)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, bois, 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, bois, 'fbh')
    A.cuire(M.PROF, M.HAUT); return A


# ---------------------------------------------------------------- de quoi modeler
def drape(A, s0, s1, z0, z1, d, mat, plis=7, creux=0.05, taille=None, serre=0.45, jeu=0.0, pas=0.0):
    """Une étoffe qui tombe en plis ronds, normales lissées ; `taille` : la hauteur de l'embrasse, où elle se resserre de `serre` vers `s0`. Le motif court en largeur."""
    n = plis * 4; Z = [z0, z1] if taille is None else [z0, (z0 + taille) / 2, taille, taille + 0.18, (taille + z1) / 2, z1]; R = random.Random(int(97 * abs(s0) + 13 * plis)); ph = [R.uniform(0.75, 1.25) for _ in range(plis + 1)]; w = s1 - s0
    def part(z):
        if taille is None: return 1.0
        q = min(1, abs(z - taille) / (0.55 if z < taille else z1 - taille)); return serre + (1 - serre) * (1 if q >= 1 else q ** 0.6)
    def pt(i, z): t = i / n; p = part(z); a = 2 * math.pi * i / 4 + jeu; return (s0 + w * t * p + 0.012 * math.sin(3 * t + z), d + creux * ph[i // 4] * math.sin(a) * (0.55 + 0.45 * p), z)
    def nor(i): a = 2 * math.pi * i / 4 + jeu; return (-math.cos(a) * 1.1, 0.75, 0.05)
    for za, zb in zip(Z, Z[1:]):
        for i in range(n): u0, u1 = w * 1.4 * i / n + pas, w * 1.4 * (i + 1) / n + pas; A.face([pt(i, za), pt(i + 1, za), pt(i + 1, zb), pt(i, zb)], mat, (0, 1, 0), normales=[nor(i), nor(i + 1), nor(i + 1), nor(i)], u=[u0, u1, u1, u0] if isinstance(mat, str) and A.mat[mat][3] else None)


def rouleau(A, p, q, r, mat, coeur='c-carton', n=9):
    """Un rouleau d'étoffe ou de papier de `p` à `q`, ses deux bouts en spirale claire et le tube de carton."""
    from metier_bijoux import cercle
    import numpy as np
    p, q = np.array(p, float), np.array(q, float); w = (q - p) / np.linalg.norm(q - p); l = np.linalg.norm(q - p); a, b = cercle(p, w, r, n), cercle(q, w, r, n)
    for i in range(n): j = (i + 1) % n; na, nb = a[i] - p, a[j] - p; A.face([a[i], b[i], b[j], a[j]], mat, na + nb, normales=[na / r, na / r, nb / r, nb / r], u=[0, l, l, 0] if A.mat[mat][3] else None)
    for c, C, g in ((p, a, -1), (q, b, 1)):
        k = cercle(c, w, r * 0.34, n, 0.002 * g)
        for i in range(n): j = (i + 1) % n; A.face([C[i], C[j], c], mat, w * g, u=[0, 0.02, 0.03] if A.mat[mat][3] else None, k=0.8)
        for i in range(1, n - 1): A.face([k[0], k[i], k[i + 1]], coeur, w * g)


def abat(A, s, d, z, r0, r1, h, n, toile='c-ivoire'):
    """Un abat-jour allumé, l'ampoule vue par-dessous."""
    m = r0 - (r0 - r1) * 0.45; A.tour(s, d, z, [(r0, 0), (m, h * 0.45)], toile, n, k=2.35); A.tour(s, d, z + h * 0.45, [(m, 0), (r1, h * 0.55)], toile, n, k=1.95); A.tour(s, d, z + 0.004, [(0, h * 0.1), (r0 * 0.98, 0)], 'lumiere', n, k=2.6); A.tour(s, d, z + h * 0.96, [(r1, 0), (0, 0.004)], 'lumiere', n, k=2.3)


# ---------------------------------------------------------------- pour les garnitures
def remplir(P, zones, choix, depart=0, jeu=0.18, z=SOL):
    """Garnit des bouts de mur libres : `choix` [(largeur, [(pièce, ds, d, dz, angle)])], pris à tour de rôle tant qu'ils tiennent, à intervalles égaux, sans deux fois le même de suite. `d` est compté de la vitre. Un groupe que le compte de triangles refuse laisse sa place au suivant."""
    k = depart; cout = lambda g: sum(P.tri[q[0]] for q in g[1]); reste, mis = P.reste, []
    for a, b in zones:
        l, place = [], b - a
        while True:
            ordre = [choix[(k + i) % len(choix)] for i in range(len(choix))]; tient = [g for g in ordre if g[0] + jeu * bool(l) <= place + 1e-9 and cout(g) <= reste and not (l and g is l[-1])]
            if not tient: break
            g = min(tient, key=lambda g: sum(h is g for h in mis)); l.append(g); mis.append(g); place -= g[0] + jeu * (len(l) > 1); reste -= cout(g); k = choix.index(g) + 1
        e = place / (len(l) + 1); s = a + e
        for w, g in l: P.groupe(g, s + w / 2, z); s += w + jeu + e
    return mis
def hors(zones, pris):
    """Les bouts de `zones` qui restent quand on en ôte `pris`."""
    for c, d in pris: zones = [q for a, b in zones for q in ((a, min(b, c)), (max(a, d), b)) if q[1] - q[0] > 0.3]
    return zones
