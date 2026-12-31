"""T1062 (docs/lieux/devantures-hd.md, « Cinq commerces de passage ») : ce que le bazar, les souvenirs, les téléphones, le sport et la photo ont en commun.

Des outils, aucune couleur : la salle à ses vraies cotes (`coque`), les formes rondes, la caisse, les rampes, les poses. Chaque métier garde sa palette, son mur, ses marchandises."""
import math, random

import numpy as np

from etalages_pres import SOL
from metier_restaurant import tube


# ---------------------------------------------------------------- formes
def balle(A, s, d, z, r, mats, n=10, m=6, a=0.0):
    """Une balle posée à `z` ; `mats` : une matière, ou ses quartiers à tour de rôle."""
    mats = (mats,) if isinstance(mats, str) else mats; P = lambda i, j: (math.sin(math.pi * i / m) * math.cos(a + 2 * math.pi * j / n), math.sin(math.pi * i / m) * math.sin(a + 2 * math.pi * j / n), -math.cos(math.pi * i / m)); c = np.array((s, d, z + r))
    for j in range(n):
        for i in range(m):
            N = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; N = N[1:] if i == 0 else N[:3] if i == m - 1 else N; A.face([c + np.array(v) * r for v in N], mats[j * len(mats) // n], np.mean(N, 0), normales=N)
def tourne_bloc(A, s, d, z, l, p, h, a, mat, dessus=None, faces='fgdh', bandeau=None):
    """Une boîte tournée de `a` radians, posée à `z` ; `bandeau` : une bande d'une autre matière sur la face avant."""
    c, q = math.cos(a), math.sin(a); M = lambda x, y, e: (s + x * c - y * q, d + x * q + y * c, z + e); N = lambda x, y: (x * c - y * q, x * q + y * c, 0)
    for f, (x0, y0), (x1, y1), n in (('f', (-l / 2, p / 2), (l / 2, p / 2), (0, 1)), ('a', (-l / 2, -p / 2), (l / 2, -p / 2), (0, -1)), ('g', (-l / 2, -p / 2), (-l / 2, p / 2), (-1, 0)), ('d', (l / 2, -p / 2), (l / 2, p / 2), (1, 0))):
        if f in faces: A.face([M(x0, y0, 0), M(x1, y1, 0), M(x1, y1, h), M(x0, y0, h)], mat, N(*n), u=[0, l if f in 'fa' else p, l if f in 'fa' else p, 0])
    if 'h' in faces: A.face([M(-l / 2, p / 2, h), M(l / 2, p / 2, h), M(l / 2, -p / 2, h), M(-l / 2, -p / 2, h)], dessus or mat, (0, 0, 1))
    if bandeau: A.face([M(-l * 0.4, p / 2 + 0.002, h * 0.3), M(l * 0.4, p / 2 + 0.002, h * 0.3), M(l * 0.4, p / 2 + 0.002, h * 0.72), M(-l * 0.4, p / 2 + 0.002, h * 0.72)], bandeau, N(0, 1))
def tuile(A, nom, s0, s1, z0, z1, d, k=None, part=(0, 0, 1, 1), penche=0.0):
    """Une image debout face à la rue ; `penche` : de combien son haut recule."""
    A.face([(s0, d, z0), (s1, d, z0), (s1, d - penche, z1), (s0, d - penche, z1)], (nom, part), (0, 1, penche / max(1e-6, z1 - z0)), k=k)
def flacon(A, s, d, z, r, h, corps, bouchon, n=6, demi=False):
    """`demi` : la moitié vue seulement, pour un flacon adossé à sa tablette."""
    A.tour(s, d, z, [(r, 0), (r, h * 0.62), (r * 0.42, h * 0.8)], corps, n, demi=demi); A.tour(s, d, z + h * 0.8, [(r * 0.45, 0), (r * 0.45, h * 0.2), (0, h * 0.2)], bouchon, 4, demi=demi)
def rangee(A, x0, x1, d, z, h, R, tons, genre='boites', p=0.14, clair='c-papier'):
    """Un rang de marchandises sur une tablette, irrégulier : boîtes, flacons ou les deux, avec des vides."""
    x = x0
    while x < x1 - 0.05:
        g = genre if genre != 'melange' else R.choice(('boites', 'boites', 'flacons')); m = R.choice(tons)
        if g == 'flacons':
            r = R.uniform(0.03, 0.042); q = h * R.uniform(0.62, 0.88)
            for _ in range(R.randint(2, 3)):
                if x + 2 * r > x1: break
                flacon(A, x + r, d - R.uniform(0.0, 0.02) - r, z, r, q, m, clair, 6, True); x += 2 * r + 0.008
        else:
            l = R.uniform(0.1, 0.24); q = h * R.uniform(0.5, 0.92)
            if x + l > x1: l = x1 - x
            if l > 0.06: tourne_bloc(A, x + l / 2, d - p / 2 - R.uniform(0, 0.02), z, l - 0.008, p, q, R.uniform(-0.05, 0.05), m, bandeau=clair)
            x += l
        x += R.choice((0.01, 0.015, 0.06))


# ---------------------------------------------------------------- mobilier commun
def caisse(corps, dessus, touches='c-gris'):
    """La caisse, vue de la rue par son dos : tiroir, écran sur pied, terminal de paiement."""
    def f(A):
        A.bloc(-0.2, 0.2, -0.2, 0.16, 0, 0.1, corps, 'fgdha'); A.bloc(-0.03, 0.03, -0.03, 0.03, 0.1, 0.2, dessus, 'fgd'); z0, z1 = 0.17, 0.43
        for y, n, m in ((0.02, 1, corps), (-0.012, -1, dessus)): A.face([(-0.19, y + 0.03, z0), (0.19, y + 0.03, z0), (0.19, y - 0.06, z1), (-0.19, y - 0.06, z1)], m, (0, n, 0.3 * n))
        A.face([(-0.19, 0.05, z0), (-0.19, 0.018, z0), (-0.19, -0.072, z1), (-0.19, -0.04, z1)], dessus, (-1, 0, 0)); A.face([(0.19, 0.05, z0), (0.19, 0.018, z0), (0.19, -0.072, z1), (0.19, -0.04, z1)], dessus, (1, 0, 0)); A.plat(-0.19, 0.19, -0.072, -0.04, z1, corps)
        tourne_bloc(A, 0.36, 0.05, 0.0, 0.08, 0.16, 0.05, 0.25, corps, touches)
    return f
def pose_murale(A, w, h, m, e=0.018, t=0.02): [A.bloc(-w - t, w + t, -e, e, z, z + t, m, 'fahb') for z in (-h - t, h)]; [A.bloc(x, x + t, -e, e, -h, h, m, 'fagd') for x in (-w - t, w)]
def tableau(nom, w, h, m, k=None):
    """Une image encadrée, au mur."""
    def f(A): A.pan(-w, w, -h, h, 0.012, (nom, (0, 0, 1, 1)), k=k); pose_murale(A, w, h, m)
    return f
def anneaux(A, s, d, z, r, h, mat, etages, montants=8, e=0.005, n=10):
    """Un panier de fil : des cercles et des montants."""
    for q in etages: tube(A, [(s + r * math.cos(2 * math.pi * k / n), d + r * math.sin(2 * math.pi * k / n), z + h * q) for k in range(n)], e, mat, 3, True)
    for k in range(montants): x, y = s + r * math.cos(2 * math.pi * k / montants), d + r * math.sin(2 * math.pi * k / montants); A.tour(x, y, z, [(e, 0), (e, h)], mat, 3)


# ---------------------------------------------------------------- la salle
def coque(A, M, S, depart=0.0, ton=None, bas=None, prof=None, haut=None, plafond='c-blanc', lampes=()):
    """La salle à ses vraies cotes. `M` : le métier ; `S` : son style, `mur` (la part peinte, lue en aller et retour), `ton` et `bas` des murs de côté, `sol` et `dalle` (côté d'un carreau en m,
    ou 0 : des lames), `filet`, `tour` : le mur peint habille aussi les côtés. `lampes` : (largeur, profondeur, pas) des pavés lumineux du plafond, ou rien."""
    prof, haut = prof or M.PROF, haut or M.HAUT; H = M.HAUT - SOL; s0, s1 = 0.06, A.L - 0.06; m0, m1 = S['mur']; ton, bas = ton or S['ton'], bas or S['bas']; y = (haut - SOL) / H; dalle = S.get('dalle', 0)
    if y > 1 + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, M.HAUT))
    with A.dedans():
        e = dalle or 0.18; R = random.Random(17)
        for r in range(math.ceil((prof - 0.07) / e - 1e-9)):
            A.part = 'sol' if dalle else 'sol%d' % (r % 5); b = -0.07 - e * r; a = max(-prof, b - e); s, k, o = s0, 0, R.uniform(0.4, 2.0)
            while s < s1 - 1e-6: f = min(s1, s + (4 * e if dalle else o if k == 0 else 1.9)); x = (r % 2) * e if dalle else 0.83 * k + 0.37 * r; A.face([(s, b, SOL), (f, b, SOL), (f, a, SOL), (s, a, SOL)], S['sol'], (0, 0, 1), u=[x, x + f - s, x + f - s, x]); s = f; k += 1
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, plafond, False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, plafond, 1.5, dos=True); h = SOL + S.get('soubassement', 0.98)
        tour = S.get('tour')
        for x, g in () if tour else ((s0, 1), (s1, -1)): A.joue(x, -prof, -0.07, h, haut, ton, g, 0.75); A.joue(x, -prof, -0.07, SOL, h, bas, g, 1.0); a, b = x, x + g * 0.025; A.face([(b, -prof, h - 0.045), (b, -0.07, h - 0.045), (b, -0.07, h), (b, -prof, h)], S['filet'], (g, 0, 0)); A.plat(min(a, b), max(a, b), -prof, -0.07, h, S['filet'])
        def mur(t0, t1, au, n, d):
            """Le mur peint de `t0` à `t1`, lu en aller et retour depuis `d` ; `au(t)` : (s, d) d'un point de ce mur."""
            t, w = t0, m1 - m0
            while t < t1 - 1e-6:
                k, v = divmod(d + t - t0, w); k, v = (k + 1, 0.0) if w - v < 1e-6 else (k, v); q = min(w - v, t1 - t); i, j = (v, v + q) if k % 2 == 0 else (w - v, w - v - q)      # le reste d'arrondi compté comme un mur fini : sans lui, la boucle ne finit pas
                a, b = au(t), au(t + q); A.face([(*a, SOL), (*b, SOL), (*b, haut), (*a, haut)], ('fond', ((m0 + i) / M.MUR, 0, (m0 + j) / M.MUR, y)), n); t += q
        mur(s0, s1, lambda t: (t, -prof), (0, 1, 0), depart)
        if tour: mur(0.07, prof, lambda t: (s0, -t), (1, 0, 0), depart - prof + 0.07); mur(0.07, prof, lambda t: (s1, t - prof - 0.07), (-1, 0, 0), depart + s1 - s0)      # le mur du fond continue sur les côtés
        if lampes:
            l, p, pas = lampes; n = max(1, round((s1 - s0) / pas)); e = (s1 - s0) / n
            for k in range(n): x = s0 + e * (k + 0.5); [A.plat(x - l / 2, x + l / 2, d - p / 2, d + p / 2, haut - 0.012, 'lumiere', False, k=2.6) for d in (-0.95, -2.1)]
def poser(A, PIECES, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
def devanture_modele(A, L, m):
    """La devanture ordinaire de la boutique modèle (soubassement, montants, porte, bandeau) : elle y cache le ciel comme ailleurs."""
    with A.dedans():
        for a, b in ((0.2, 3.5), (4.9, L - 0.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.42, m, 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, m, 'fab')
        for a, b in ((0.0, 0.2), (3.5, 3.7), (4.7, 4.9), (L - 0.2, L)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, m, 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, m, 'fbh')
