"""Quais du Louvre (T503, docs/details-louvre-rues.md, docs/lieux/louvre.md) : constructeur des lieux `quai` (de la place à mi-terrasse du Bord de l'Eau) et
`galerie` (jusqu'aux guichets du Carrousel). Le plan est écrit dans le repère du jeu (X vers l'est, Y vers le nord ; bordures de la Ville, OpenStreetMap) et
passe dans le repère commun par `J` : x vers la Seine, y vers l'est, 0 à la porte entre les deux lieux. Volumes dans `facade_quais.py`, images dans
`atlas_quais.py`, sculptures dans `figures_quais.py`. L'eau et la pierre des quais sont les matières mêmes de la place (`t38-seine`, `t111-quai`)."""
import json, math, os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import atlas_quais as AQ
import atlas_rivoli as AR
import berge_gauche as BG
import caches as CA
import facade_quais as FQ
import partage_quai as PQ
import raccord as RA
import rive_gauche as RG
import rivoli as RI
import rue_arcades as RU
import scans
import sol_lieu as SL
import sol_rue as SR
import vue_lointaine as VL
import zones_tuileries_feuil as FE
from brouillon import DONNEES, GARE, VOILE
from copies import modele
from facade_quais import EAU, PALE, PIERRE, SOMBRE, berge, niveau
from repere import Repere, RepereLieu, oreilles
from zones_outils import SH, SLAB_H, Maille, ReliefRenvoi, trancher

J = lambda X, Y: (-(Y + 172.0), X - 590.0)
LOUVRE = RepereLieu(1189.2, 23.4, 95.0)                                      # repère du lieu `louvre` : ses trois passages du quai et leur bout
ARTS = RepereLieu(1110.5, -145.7, 6.315)                                     # la porte vers `arts` : y vers l'est, x vers la Seine
PASSAGES, BOUT = ((-149.8, 3.9), (-137.7, 3.8), (-125.8, 3.8)), -142.6
# lignes du plan, d'ouest en est
MUR = [(105, -158.0), (107.2, -158.0), (118, -154.8), (400, -157.5), (430, -157.0), (795, -160.0)]
BORD_N = [(105, -158.9), (107, -158.9), (118.8, -157.9), (346, -160.2), (602.8, -162.7), (726.7, -164.1), (790.9, -164.8)]
BORD_S = [(105, -171.5), (107.5, -171.7), (113, -174.6), (122.7, -177.7), (405, -179.2), (616, -180.4), (751, -181.1), (822, -185.0)]
PAR = [(105, -182.1), (359, -183.2), (408, -183.9), (420, -185.0), (793, -186.0), (821.4, -188.0)]
PAR_G = [(858.5, -189.2), (901, -185.4), (950, -179.2), (994.8, -173.8), (1038.6, -168.6)]
BORD_G = [(858.1, -185.2), (876.1, -180.9), (912.8, -175.8), (954.2, -169.9), (1027.9, -159.5), (1034, -158.9)]
FLORE_N = [(824.3, -168.1), (855.8, -168.1), (874.6, -166.5), (910.9, -161.5), (951.9, -152.2), (1037, -142.8)]
DALLES = (222, 205, 167)                                                 # le ton des dalles peintes, en couleur de sommet (T506)
FRONT = [(852.5, -153.3), (923.8, -145.5)], [(937.7, -143.9), (1008, -136.8), (1034.0, -133.9)], [(1048.2, -133.3), (1081.3, -129.6)]
TREMIE = dict(x0=640.0, x1=727.3, n=(-164.9, -166.0), s=(-170.2, -171.7), fond=-4.4)
CADRES = {'quai': [-18.0, 14.6, -485.0, 1.0], 'galerie': [-44.0, 19.0, -2.6, 548.0]}
# promeneurs assis ou debout sur les quais bas : X, retrait vers le fleuve, cap, tenue
GENS = [(442, 5.6, -0.5, 2), (443.4, 5.8, -0.8, 5), (468, 3.2, 1.3, 0), (520, 5.0, 0.2, 3), (546, 3.6, 2.4, 1), (560, 4.4, -1.2, 4), (690, 3.0, 0.4, 0), (691.2, 3.2, 3.4, 4), (742, 6.2, -1.4, 2), (770, 4.0, 1.2, 1), (892, 5.6, -0.6, 2), (893.6, 5.7, -0.9, 5), (918, 3.4, 2.0, 1), (930, 5.4, 0.2, 3), (957, 4.6, 0.9, 0), (985, 4.2, -2.2, 5), (1004, 5.2, 0.3, 2), (1018, 3.0, 1.7, 4)]
OUEST = 527.0                                                                # Orsay et la suite sont à `galerie`, l'ouest à `quai`
FIN_EST = 1106.0                                                             # barrière de l'est
CROIX = {'quai': (405.3, 421.1), 'galerie': (801.6, 867.6)}
VERT_BOITE, VERT_DOS = (40, 66, 50), (30, 50, 40)
interp = lambda L, X: np.interp(X, [p[0] for p in L], [p[1] for p in L])


def candelabre(m, loin=False):
    """Lampadaire des quais, à une lanterne : haut socle à huit pans mouluré, fût cannelé à bague de feuilles, lanterne à couronne ; 5,6 m."""
    v = (236, 230, 206); p = lambda r0, r1, z0, z1, n=6, c=RI.FONTE: m.prisme(0, 0, r0, r1, z0, z1, n, c)
    if loin: p(0.2, 0.17, 0, 1.4, 4); p(0.1, 0.05, 1.4, 4.4, 3); p(0.13, 0.27, 4.4, 5.05, 4, v); p(0.33, 0.0, 5.05, 5.6, 4); return
    for r0, r1, z0, z1, n in ((0.31, 0.31, 0, 0.16, 8), (0.27, 0.23, 0.16, 0.34, 8), (0.2, 0.18, 0.34, 1.15, 8), (0.25, 0.25, 1.15, 1.26, 8), (0.2, 0.1, 1.26, 1.5, 8), (0.1, 0.17, 1.5, 1.72, 8), (0.17, 0.08, 1.72, 1.95, 8), (0.075, 0.055, 1.95, 4.05, 6), (0.1, 0.1, 2.9, 2.98, 6), (0.055, 0.15, 4.05, 4.3, 6)): p(r0, r1, z0, z1, n)
    p(0.14, 0.27, 4.4, 5.02, 6, v); p(0.16, 0.16, 4.3, 4.4); p(0.33, 0.28, 5.02, 5.12); p(0.28, 0.12, 5.12, 5.34); p(0.14, 0.14, 5.34, 5.42); p(0.1, 0.0, 5.42, 5.64, 4)


def construire(nom, fiche):
    f = os.path.join(DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Quais(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


# ------------------------------------------------------------------ modèles
def bouquiniste(P, F, s, z=1.14, graine=0):
    """Huit mètres de boîtes d'un bouquiniste sur le parapet du front `F` (dehors vers la rue), à partir de `s` : quatre caisses vert bouteille, une ou deux closes sous
    leur couvercle, les autres ouvertes sur leurs livres rangés dos en l'air, estampes et affiches épinglées dans le couvercle relevé. Aucun titre, aucune marque."""
    r = np.random.RandomState(graine); clos = set(r.permutation(4)[:1 + graine % 2].tolist())
    for i in range(4):
        a, b = s + 2.08 * i + 0.03, s + 2.08 * i + 2.03; h, av, ar = 0.46, 0.3, -0.62; P.pan(F, a, z, b, z + h, av, 'b_devant'); [P.flanc(F, v, av, ar, z, z + h, k, 'b_devant', (0.02, 0.1, 0.3, 0.9)) for v, k in ((a, -1), (b, 1))]; P.face([F.P(a, z, ar), F.P(b, z, ar), F.P(b, z + h, ar), F.P(a, z + h, ar)], F.v(0, -1), [AR.uv('b_devant', *v) for v in ((0, 0), (1, 0), (1, 1), (0, 1))])
        if i in clos: P.pan(F, a - 0.03, z + h, b + 0.03, z + h + 0.24, av + 0.06, 'b_couvercle', d1=ar - 0.05); P.pan(F, a - 0.03, z + h - 0.07, b + 0.03, z + h, av + 0.06, 'b_devant', (0, 0.8, 1, 0.98)); [P.face([F.P(v, z + h, av), F.P(v, z + h, ar), F.P(v, z + h + 0.24, ar)], F.v(k, 0), [AR.uv('b_devant', *q) for q in ((0.05, 0.3), (0.3, 0.3), (0.3, 0.7))]) for v, k in ((a, -1), (b, 1))]; continue
        k = 1 + (i + graine) % 3; P.pan(F, a, z + h - 0.04, b, z + h + 0.34, av - 0.05, 'b_livres%d' % k, d1=ar + 0.12); P.pan(F, a, z + h + 0.1, b, z + h + 1.02, ar + 0.1, 'b_estampes%d' % k, d1=ar - 0.12); P.face([F.P(a, z + h, ar), F.P(b, z + h, ar), F.P(b, z + h + 1.02, ar - 0.18), F.P(a, z + h + 1.02, ar - 0.18)], F.v(0, -1, -0.15), [AR.uv('b_couvercle', *v) for v in ((0, 0), (1, 0), (1, 1), (0, 1))]); P.plat(F, a, b, ar - 0.18, ar - 0.12, z + h + 1.02, 1, 'b_couvercle', (0, 0, 1, 0.1))
        [P.face([F.P(v, z + h, av - 0.05), F.P(v, z + h, ar), F.P(v, z + h + 0.34, ar)], F.v(q, 0), [AR.uv('b_devant', *w) for w in ((0.05, 0.3), (0.3, 0.3), (0.3, 0.7))]) for v, q in ((a, -1), (b, 1))]


# promeneurs des quais bas : figures déjà modelées (corps CC0, `figures.py`), vêtues par la couleur ; (figure, cap ajouté, haut du vêtement, teintes : jambes, buste, cheveux)
HABITS = (('ete', 0, (0.05, 0.07, 0.14), (0.62, 0.6, 0.55), (0.06, 0.04, 0.03)), ('nymphe', 0, (0.5, 0.42, 0.3), (0.42, 0.07, 0.06), (0.22, 0.12, 0.05)), ('mediterranee', 0, (0.07, 0.09, 0.16), (0.1, 0.22, 0.34), (0.05, 0.03, 0.02)), ('jeune-fille', 0, (0.12, 0.13, 0.14), (0.66, 0.5, 0.16), (0.3, 0.18, 0.07)), ('ete', 1, (0.13, 0.12, 0.1), (0.09, 0.2, 0.12), (0.03, 0.02, 0.02)), ('nymphe', 1, (0.06, 0.06, 0.07), (0.55, 0.56, 0.6), (0.12, 0.07, 0.03)))


class Quais:
    def __init__(self, nom, fiche, d):
        self.nom, self.fiche, self.st, self.d = nom, fiche, fiche['paquet']['style'], d; self.rl = RepereLieu(*self.st['repere']); self.quai = nom == 'quai'; AQ.preparer(nom); FE.BANDES, FE.H_AT = (RI.BANDES, RI.H_AT) if self.quai else (RI.VERDURE, RI.H_VERDURE); self.fer = RI.Fer()
        self.O = SL.Occulteurs(); self.P, self.L = FQ.Palais(self.O), FQ.Palais(self.O); f = lambda: ReliefRenvoi(self.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4); self.F, self.Q, self.LF = f(), f(), f(); self.neuf = f; self.G = FE.Feuillage(); self.LG = FE.Feuillage() if self.quai else self.G
        self.solides, self.ombres, self.aretes, self.traits, self.dalles, self.nappes, self.arbres, self.arbres_loin, self.arbres_voisin, self.lampes, self.troncs = ([] for _ in range(11)); self.cadre = CADRES[nom]; self.X0, self.X1 = (105.0, 590.0) if self.quai else (587.4, FIN_EST)

    # --------------------------------------------------------------- solides
    def solide(self, X, Y, hw, hh, tag, z, a=0.0): x, y = J(X, Y); self.solides.append(dict(x=x, y=y, hw=hh, hh=hw, tag=tag, z=z, ca=math.cos(a), sa=math.sin(a)))

    def cloison(self, a, b, e, tag, z): self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.dist(a, b) / 2, e, tag, z, math.atan2(b[1] - a[1], b[0] - a[0]))

    # --------------------------------------------------------------- pierre des quais
    def parapet(self, L, M=None, solide=True, pas=24.0, detail=True):
        """Mur de quai et parapet le long de `L` (face à la rue sur la ligne) : bahut de 42 cm, tablette en saillie, mur jusqu'à l'eau."""
        M = M or self.Q
        for a, b in zip(L, L[1:]):
            D = math.dist(a, b); n = max(1, math.ceil(D / pas)); t = ((b[0] - a[0]) / D, (b[1] - a[1]) / D); s = (t[1], -t[0]); P = lambda u, d, z: (*J(a[0] + t[0] * u + s[0] * d, a[1] + t[1] * u + s[1] * d), z); v = lambda k: (*(p - q for p, q in zip(J(*s), J(0, 0))),); N = tuple(k for k in v(0)); I = tuple(-k for k in N)
            g = RU.Pan(J(*b), J(*a))
            for i in range(n):
                p, q = D * i / n, D * (i + 1) / n; f = lambda d, z0, z1, c, w: M.plan([P(p, d, z0), P(q, d, z0), P(q, d, z1), P(p, d, z1)], c, (*w, 0)); f(0, 0, 1.0, PIERRE, I) if not detail else [self.P.pan(g, D - q + (q - p) * k / m, 0.0, D - q + (q - p) * (k + 1) / m, 1.0, 0.0, 'parapet') for m in (max(1, round((q - p) / 6)),) for k in range(m)]; Z = [niveau(a[0] + t[0] * v) - 0.3 for v in (p, q)]; M.plan([P(p, 0.42, Z[0]), P(q, 0.42, Z[1]), P(q, 0.42, 1.0), P(p, 0.42, 1.0)], PIERRE, (*N, 0))
                if detail: f(-0.05, 1.0, 1.14, PALE, I); f(0.47, 1.0, 1.14, PALE, N); f(0.5, -0.16, 0.06, PALE, N); M.plan([P(p, 0.42, 0.06), P(q, 0.42, 0.06), P(q, 0.5, 0.06), P(p, 0.5, 0.06)], PALE, (0, 0, 1)); M.plan([P(p, 0, 1.0), P(q, 0, 1.0), P(q, -0.05, 1.0), P(p, -0.05, 1.0)], SOMBRE, (0, 0, -1))
                M.plan([P(p, -0.05, 1.14), P(q, -0.05, 1.14), P(q, 0.47, 1.14), P(p, 0.47, 1.14)], PALE, (0, 0, 1))
            for u, k in ((0.0, -1), (D, 1)): M.plan([P(u, -0.05, 0), P(u, 0.47, 0), P(u, 0.47, 1.14), P(u, -0.05, 1.14)], PALE, (*(k * (p - q) for p, q in zip(J(*t), J(0, 0))), 0))
            if solide: self.cloison((a[0] + s[0] * 0.35, a[1] + s[1] * 0.35), (b[0] + s[0] * 0.35, b[1] + s[1] * 0.35), 0.35, 'zone-parapet', 1.14); self.ombres += [('b', *J(a[0] + t[0] * D * (k + 0.5) / 30, a[1] + t[1] * D * (k + 0.5) / 30), abs(t[1]) * D / 60 + 0.1, abs(t[0]) * D / 60 + 0.1, 1.1, 0.6) for k in range(30)]

    def quai_bas(self, haut, bord, M=None, arbres=()):
        """Berge pavée au niveau de l'eau, entre le pied du mur et sa bordure de pierre."""
        M = M or self.Q; X = sorted({p[0] for p in haut + bord}); X = [x for x in X if max(haut[0][0], bord[0][0]) <= x <= min(haut[-1][0], bord[-1][0])]
        X = sorted({*X, *[x for x in (110.0, 330.0) if X[0] < x < X[-1]]})
        for a, b in zip(X, X[1:]):
            p = lambda L, x, z, d=0.0: (*J(x, float(interp(L, x)) + d), z); u, v, e, g = berge(a), berge(b), niveau(a) - 0.3, niveau(b) - 0.3; M.plan([p(haut, a, u), p(haut, b, v), p(bord, b, v, 0.7), p(bord, a, u, 0.7)], (150, 143, 128), (0, 0, 1)); M.plan([p(bord, a, u, 0.7), p(bord, b, v, 0.7), p(bord, b, v), p(bord, a, u)], PALE, (0, 0, 1)); M.plan([p(bord, a, e), p(bord, b, g), p(bord, b, v), p(bord, a, u)], PIERRE, (1, 0, 0))
        for x in (bord[0][0], bord[-1][0]): s = -1 if x == bord[0][0] else 1; M.plan([(*J(x, float(interp(haut, x))), niveau(x) - 0.3), (*J(x, float(interp(bord, x))), niveau(x) - 0.3), (*J(x, float(interp(bord, x))), berge(x)), (*J(x, float(interp(haut, x))), berge(x))], PIERRE, (0, s, 0))
        for x, y in arbres: h = self.hasard(x, y); self.arbres_loin += [J(x, y)[0], berge(x), -J(x, y)[1], h * 6.283, 0.86 + 0.22 * h]

    hasard = staticmethod(lambda x, y: (math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1)

    # --------------------------------------------------------------- ponts
    def pont_royal(self, M, F, leger=False):
        axe = lambda t, u: J(840.0 - u, -189.3 - t); A, x = [], 4.6
        for l in (20.9, 22.4, 23.4, 22.4, 20.9): A.append((x, x + l, EAU + 0.25, -0.62)); x += l + 2.1
        self.tablier(F, axe, 133.0, 8.34, leger, FQ.pont(M, axe, 0.0, 133.0, 17.4, A, 1.05, leger=leger, bosse=1.1, mur=None if leger else self.mur_pont))

    def mur_pont(self, q, n):
        """Une face de six mètres de la pierre du quai : parapet ou dalles d'un pont."""
        self.P.face(q, n, [AR.uv('parapet', *v) for v in ((0, 0), (1, 0), (1, 1), (0, 1))])

    def tablier(self, F, axe, l, w, leger, dz):
        """Chaussée pavée, trottoirs et axe d'un pont, posés sur sa montée `dz`."""
        n = 8; o = axe(0, 0); Q = lambda a, b, u0, u1, z0, z1, c, N: F.plan([(*axe(a, u0), z0 + dz(a)), (*axe(b, u0), z0 + dz(b)), (*axe(b, u1), z1 + dz(b)), (*axe(a, u1), z1 + dz(a))], c, N)
        for i in range(n):
            a, b = l * i / n, l * (i + 1) / n; Q(a, b, -w + 2.6, w - 2.6, 0, 0, (140, 131, 112), (0, 0, 1))
            for s in (-1, 1): p = axe(0, -s); self.trottoir_pont(axe, a, b, w * s, s, dz) if not leger else Q(a, b, w * s, (w - 2.6) * s, 0.1, 0.1, RI.TROTTOIR, (0, 0, 1)); Q(a, b, (w - 2.6) * s, (w - 2.6) * s, 0, 0.1, RI.GRANIT, (p[0] - o[0], p[1] - o[1], 0))
        if not leger: [Q(4 + 9 * i, 7 + 9 * i, -0.08, 0.08, 0.02, 0.02, (214, 212, 204), (0, 0, 1)) for i in range(int(l / 9))]

    def trottoir_pont(self, axe, a, b, w, s, dz):
        """Trottoir d'un pont en grandes dalles : deux files de 1,3 m, dans la pierre du parapet."""
        n = max(1, round((b - a) / 6)); L = [a + (b - a) * i / n for i in range(n + 1)]
        for p, q in zip(L, L[1:]):
            for j in (0, 1): u, v = w - 1.3 * s * j, w - 1.3 * s * (j + 1); self.mur_pont([(*axe(p, u), 0.1 + dz(p)), (*axe(q, u), 0.1 + dz(q)), (*axe(q, v), 0.1 + dz(q)), (*axe(p, v), 0.1 + dz(p))], (0, 0, 1))

    def pylone(self, F, x, y):
        """Un des quatre grands candélabres du pont du Carrousel : base de pierre, fût de bronze vert effilé, lanterne."""
        F.prisme(x, y, 1.1, 1.0, 0.1, 1.5, 4, PALE, True); [F.prisme(x, y, ra, rb, za, zb, 6, c) for ra, rb, za, zb, c in ((0.62, 0.5, 1.5, 3.0, (62, 80, 70)), (0.44, 0.3, 3.0, 11.4, (72, 92, 80)), (0.42, 0.42, 11.4, 11.8, (62, 80, 70)), (0.24, 0.34, 11.8, 13.0, (232, 224, 198)), (0.42, 0.0, 13.0, 13.9, (62, 80, 70)))]

    def pont_carrousel(self, M, F):
        """Trois arches longues et basses, et les quatre figures de Petitot sur leurs hauts socles aux têtes du pont."""
        d = (12.0, -123.5); n = math.hypot(*d); d = (d[0] / n, d[1] / n); axe = lambda t, u: J(1070.0 + d[0] * t + d[1] * u, -176.0 + d[1] * t - d[0] * u)
        self.tablier(F, axe, 128.0, 15.94, False, FQ.pont(M, axe, 0.0, 128.0, 32.6, [(5.0, 41.0, EAU + 0.9, -0.55), (43.6, 81.0, EAU + 0.9, -0.45), (83.6, 119.6, EAU + 0.9, -0.55)], 1.3, bosse=0.8, mur=self.mur_pont))
        for t, u in ((3.5, -14.6), (3.5, 14.6), (116.0, -14.6), (116.0, 14.6)): self.pylone(F, *axe(t, u))

    def socle(self, M, X, Y, z=0.0):
        x, y = J(X, Y)
        for e, z0, z1, c in ((0.36, 0.0, 0.42, PIERRE), (0.2, 0.42, 0.62, PALE), (0.0, 0.62, 3.0, PIERRE), (0.16, 3.0, 3.18, PALE), (0.3, 3.18, 3.42, PALE)): M.bloc(x - 1.45 - e, y - 1.2 - e, x + 1.45 + e, y + 1.2 + e, z + z0, z + z1, c)

    def pile_sphinge(self, P, F):
        """Pile d'angle de la terrasse, au débouché de l'avenue du Général-Lemonnier, et la sphinge de Sébastopol dessus (T580) ; rend l'œuvre et sa bascule."""
        X0, X1, Y0, Y1 = 794.8, 797.0, -161.1, -159.5; C = [(X0, -159.8), (X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)]
        for a, b in zip(C, C[1:]): f = RU.Pan(J(*a), J(*b)); P.lame(f, 0, f.L, 0, 0, 5.3, 0, 'mur', (0.02, 0, 0.02 + f.L / 8, 1)); P.lame(f, -0.08, f.L + 0.08, 0, 0.08, 0.66, 0.08, 'mur', (0, 0, 0.3, 0.15))
        x, y = J((X0 + X1) / 2, (Y0 + Y1) / 2); l, L = (Y1 - Y0) / 2, (X1 - X0) / 2
        clair = (228, 219, 199)
        for e, z0, z1 in ((0.08, 0.62, 0.66), (0.08, 5.3, 5.42), (0.15, 5.42, 5.6), (-0.12, 5.6, 5.86), (-0.06, 5.86, 5.94)): F.bloc(x - l - e, y - L - e, x + l + e, y + L + e, z0, z1, clair)
        F.bloc(x - 0.45, y - 0.94, x + 0.45, y + 0.94, 5.94, 6.03, clair); self.solide((X0 + X1) / 2, (Y0 + Y1) / 2, L + 0.08, l + 0.08, 'zone-socle', 7.6)
        return ('sphinge', lambda n: lambda t: self.statue(t, 'sphinge', 0.0, 0.0, 6.02, math.pi / 2, n, (0.88, 0.84, 0.75)), (x, y), 28)

    # --------------------------------------------------------------- sculptures
    def statue(self, m, nom, x, y, z, rot, niveau, teinte=(0.62, 0.57, 0.48), ech=1.0, plat=1.0):
        """Verse une sculpture dans un maillage de couleurs, tournée et posée (repère du lieu)."""
        t = Maille({'position': 3, 'normal': 3, 'color': 3}); scans.verser(nom, t, niveau, teinte); e = scans.echelle(nom) * ech; c, s = math.cos(rot), math.sin(rot); k = m.n()
        for q, l in (('position', e), ('normal', 1.0)):
            v = np.array(t.a[q], float).reshape(-1, 3) * l; v[:, 0] *= plat if q == 'position' else 1; w = np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1)
            if q == 'position': w += [x, z, -y]
            m.a[q] += w.reshape(-1).tolist()
        m.a['color'] += t.a['color']; m.idx += [k + i for i in t.idx]

    # --------------------------------------------------------------- mur de la terrasse, plan
    def terrasse(self, P, a, b, relief, G, O=None):
        """La terrasse du Bord de l'Eau de X = a à b : mur, balustrade basse, les deux rangs d'arbres du relevé au-dessus."""
        X = [a] + [p[0] for p in MUR if a + 1 < p[0] < b - 1] + [b]; L = [(x, float(interp(MUR, x))) for x in X]; bout = (X[-1] + 2.5 if b < 795 else b)
        for p, q in zip(L, L[1:]): F = RU.Pan(J(*p), J(*q)); P.terrasse(F, relief, portes=[x - p[0] for x in (412.0,) if p[0] < x < q[0]])
        if P is self.P: [self.cloison((p[0], p[1] + 0.12), (bout if q[0] == b else q[0], q[1] + 0.12), 0.3, 'zone-terrasse', 5.6) for p, q in zip(L, L[1:])]
        G.bande(J(b, float(interp(MUR, b)) + 9.5), J(a, float(interp(MUR, a)) + 9.5), 4.3, 5.9, 'haie', [0.62, 0.66, 0.5], (1, 0, 0)); c = max(a, 165.0); G.bande(J(b, float(interp(MUR, b)) + 26.0), J(c, float(interp(MUR, c)) + 26.0), 3.6, 12.0, 'lisiere', [0.55, 0.58, 0.46], (1, 0, 0))     # de la place, ses 60 premiers mètres se voyaient par la tranche (T504)
        T = self.F if P is self.P else self.LF; K = np.linspace(c, b, max(2, int((b - c) / 80) + 2)); [T.plan([(*J(u, float(interp(MUR, u)) + 26.3), 3.6), (*J(v, float(interp(MUR, v)) + 26.3), 3.6), (*J(v, float(interp(MUR, v)) + 26.3), 9.4), (*J(u, float(interp(MUR, u)) + 26.3), 9.4)], (46, 56, 32), (1, 0, 0)) for u, v in zip(K, K[1:])]      # entre ses feuilles, du sombre et pas des points de ciel (T506)
        for u, v in zip(K, K[1:]): T.plan([(*J(u, float(interp(MUR, u)) + 9.8), 4.3), (*J(v, float(interp(MUR, v)) + 9.8), 4.3), (*J(v, float(interp(MUR, v)) + 9.8), 5.5), (*J(u, float(interp(MUR, u)) + 9.8), 5.5)], (46, 56, 32), (1, 0, 0))
        for k, x in enumerate(np.arange(a + 3, b, 7.5)):
            for dy, r in ((6.4, 0), (18.5, 1)):
                if r and (k % 2 or 128 < x < 240): continue
                h = self.hasard(x, dy); p = J(float(x) + h, float(interp(MUR, x)) + dy); self.arbres_loin += [p[0], 4.3, -p[1], h * 6.283, 0.8 + 0.2 * h]

    def dalle(self, poly, bords=()):
        self.dalles.append([J(*p) for p in poly])
        for pts, dehors in bords:
            for a, b in zip(pts, pts[1:]):
                p, q, o = J(*a), J(*b), J(*dehors(*[(u + v) / 2 for u, v in zip(a, b)])); L = math.dist(p, q)
                if L < 0.15: continue
                n = ((q[1] - p[1]) / L, -(q[0] - p[0]) / L); k = 1 if (o[0] - p[0]) * n[0] + (o[1] - p[1]) * n[1] > 0 else -1; self.aretes.append((*p, *q, n[0] * k, n[1] * k))

    def ligne(self, L, a, b): return [(a, float(interp(L, a)))] + [p for p in L if a + 0.01 < p[0] < b - 0.01] + [(b, float(interp(L, b)))]

    def nappe(self, N, S, a, b, pas=60.0):
        """Chaussée entre deux lignes ; morcelée pour suivre les bordures et le pli de la feuille."""
        X = sorted({a, b, *[p[0] for p in N + S if a < p[0] < b], *[float(v) for v in np.arange(a, b, pas)]}); self.nappes += [[J(p, float(interp(N, p))), J(q, float(interp(N, q))), J(q, float(interp(S, q))), J(p, float(interp(S, p)))][::-1] for p, q in zip(X, X[1:]) if q - p > 0.02]

    def plan(self):
        nord, sud, dedans = (lambda x, y: (x, y + 5)), (lambda x, y: (x, y - 5)), 0.45
        if self.quai:
            a, b = 105.0, 591.0; n, s, m, p = (self.ligne(L, a, b) for L in (BORD_N, BORD_S, MUR, PAR)); self.dalle(n[::-1] + [(x, y + 0.3) for x, y in m], [(n, sud)]); self.dalle([(x, y - 0.1) for x, y in p] + s[::-1], [(s, nord)]); self.nappe([(x, y + 0.3) for x, y in m], [(x, y - 0.1) for x, y in p], a, b); return
        a = 587.4; n, m = self.ligne(BORD_N, a, 790.9), self.ligne(MUR, a, 795.0); coin = [(795.0, -164.6), (799.6, -163.0), (802.4, -160.2), (803.2, -156.0), (803.2, -138.0)]
        self.dalle((n + coin)[::-1] + [(x, y + 0.3) for x, y in m[:-1]] + [(795.0, -159.8), (795.0, -138.0)], [(n + coin, lambda x, y: (x + 5, y - 5))])
        s = self.ligne(BORD_S, a, 822.0) + [(826.6, -187.0), (828.6, -190.0)]; p = self.ligne(PAR, a, 821.4) + [(826.0, -189.0)]; self.dalle([(x, y - 0.1) for x, y in p] + s[::-1], [(s, lambda x, y: (x + 3, y + 5))])
        f = [(824.3, -138.0)] + FLORE_N + [(1043.0, -141.2), (1047.2, -138.0), (1048.3, -133.0)]; self.dalle(f[::-1] + [(826.8, -138.0), (826.8, -161.6), (852.3, -161.6), (852.3, -152.6), (923.8, -145.0), (937.7, -143.4), (1008, -136.3), (1034.0, -133.4), (1046, -132.4)], [(f, lambda x, y: (x + (-5 if x < 824.5 else 1), y - 5))])
        s = [(851.4, -190.0), (853.4, -187.6), (858.1, -185.2)] + BORD_G[1:] + [(1038.4, -160.2), (1042.2, -164.4), (1048.0, -172.0), (1052.6, -178.4)]; p = [(854.0, -190.0)] + PAR_G + [(1040.0, -178.2), (1052.6, -178.4)]
        self.dalle([(x, y - 0.1) for x, y in p[:-1]] + s[::-1], [(s, lambda x, y: (x, y + 5) if x < 1036 else (x + 5, y + 2))])
        s = [(1087.4, -176.0), (1088.6, -168.0), (1090.6, -161.0), (1094.0, -156.4), (1099.0, -153.2), (1106.0, -151.2), (1137.0, -147.4)]; self.dalle([(1087.4, -176.0), (1097.0, -173.6), (1098.0, -163.1), (1137.0, -158.6)] + s[::-1][:-1], [(s, lambda x, y: (x - 5, y + 5))])
        e = [(1080.9, -131.0), (1082.6, -134.8), (1086.0, -135.7), (1137.0, -129.5)]; self.dalle(e[::-1] + [(1081.2, -129.4), (1094.5, -128.2), (1137.0, -123.7)], [(e, lambda x, y: (x - 2, y - 5))])
        for u, v in zip(PASSAGES, PASSAGES[1:]):                              # refuges entre les passages
            a_, b_ = LOUVRE.jeu(u[0] + u[1], BOUT), LOUVRE.jeu(v[0] - v[1], BOUT); r = [(a_[0] + 0.1, a_[1] + 0.2), (a_[0] - 0.2, a_[1] - 4.6), (a_[0] + 1.2, a_[1] - 6.0), (b_[0] - 1.4, b_[1] - 6.0), (b_[0] - 0.4, b_[1] - 4.8), (b_[0] - 0.1, b_[1] + 0.2)]; m_ = ((a_[0] + b_[0]) / 2, a_[1] - 2.5); self.dalle(r, [(r, lambda x, y, m_=m_: (x + (x - m_[0]) * 3, y + (y - m_[1]) * 3))])
        T = TREMIE; tn, ts = [(T['x0'], T['n'][0]), (T['x1'], T['n'][1])], [(T['x0'], T['s'][0]), (T['x1'], T['s'][1])]; N1 = [(a, MUR[-1][1])]; m_ = [(x, y + 0.3) for x, y in m]; p_ = [(x, y - 0.1) for x, y in self.ligne(PAR, a, 821.4)] + [(826.0, -190.0)]
        self.nappe(m_, p_, a, T['x0']); self.nappe(m_, tn, T['x0'], T['x1']); self.nappe(ts, p_, T['x0'], T['x1']); self.nappe(m_, p_, T['x1'], 795.0)
        N = [(795.0, -138.0), (826.8, -138.0), (826.81, -161.6), (852.3, -161.6), (852.31, -152.6), (923.8, -145.0), (937.7, -143.4), (1008, -136.3), (1034, -133.4), (1048.2, -131.8), (1081.3, -129.0), (1140, -123.4)]
        S = p_[-2:] + [(854.0, -190.0)] + [(x, y - 0.1) for x, y in PAR_G] + [(1038.61, -178.3), (1053, -178.4), (1087.4, -176.0), (1097.0, -173.6), (1097.9, -173.4), (1097.91, -163.1), (1140, -158.3)]; self.nappe(N, S, 795.0, 1137.0)

    # --------------------------------------------------------------- trémie du souterrain
    def tremie(self):
        T, Q, F = TREMIE, self.Q, self.F; P = self.P; mur = lambda p, w, c='mur', v=(0, 0, 1, 1): P.face(p, w, [AR.uv(c, *q) for q in ((v[0], v[1]), (v[2], v[1]), (v[2], v[3]), (v[0], v[3]))]); x0, x1, z = T['x0'], T['x1'], T['fond']; y = lambda k, X: T[k][0] + (T[k][1] - T[k][0]) * (X - x0) / (x1 - x0); n = 12; f = lambda X: z * min(1.0, (x1 - X) / (x1 - x0 - 12.0))
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; F.plan([(*J(a, y('n', a)), f(a)), (*J(b, y('n', b)), f(b)), (*J(b, y('s', b)), f(b)), (*J(a, y('s', a)), f(a))], (112, 110, 106), (0, 0, 1))
            for k, v, e in (('n', 1, 0.32), ('s', -1, -0.32)):
                mur([(*J(a, y(k, a)), f(a)), (*J(b, y(k, b)), f(b)), (*J(b, y(k, b)), 0.95), (*J(a, y(k, a)), 0.95)], (v, 0, 0)); mur([(*J(a, y(k, a) + e), 0), (*J(b, y(k, b) + e), 0), (*J(b, y(k, b) + e), 0.95), (*J(a, y(k, a) + e), 0.95)], (-v, 0, 0), 'parapet'); Q.plan([(*J(a, y(k, a)), 0.95), (*J(b, y(k, b)), 0.95), (*J(b, y(k, b) + e), 0.95), (*J(a, y(k, a) + e), 0.95)], PALE, (0, 0, 1))
        p = lambda Y, h: (*J(x0, Y), h); mur([p(y('n', x0), -0.7), p(y('s', x0), -0.7), p(y('s', x0), 0.95), p(y('n', x0), 0.95)], (0, 1, 0), 'parapet'); F.plan([p(y('n', x0), z), p(y('s', x0), z), p(y('s', x0), -0.7), p(y('n', x0), -0.7)], (22, 22, 24), (0, 1, 0)); Q.plan([(*J(x0 - 0.32, y('n', x0)), 0), (*J(x0 - 0.32, y('s', x0)), 0), (*J(x0 - 0.32, y('s', x0)), 0.95), (*J(x0 - 0.32, y('n', x0)), 0.95)], PIERRE, (0, -1, 0)); Q.plan([(*J(x0 - 0.32, y('n', x0)), 0.95), (*J(x0 - 0.32, y('s', x0)), 0.95), p(y('s', x0), 0.95), p(y('n', x0), 0.95)], PALE, (0, 0, 1))
        m = lambda X: (y('n', X) + y('s', X)) / 2; self.cloison((x0 - 0.3, m(x0)), (x1 + 0.2, m(x1)), (T['n'][0] - T['s'][0]) / 2 + 0.35, 'zone-tremie', 1.0); RA.barriere(Repere(F, *J(x1 + 0.1, m(x1)), 0), -2.8, 2.8, 0.0)
        X, V = x1 + 1.0, m(x1 + 1.0) - 3.2; x, w = J(X, V); self.solide(X, V, 0.12, 0.12, 'zone-panneau', 2.9); F.prisme(x, w, 0.05, 0.05, 0, 2.7, 5, RI.FONTE); F.prisme(x, w, 0.36, 0.36, 2.55, 2.6, 8, (180, 40, 36), True)

    # --------------------------------------------------------------- peinture, feuille de sol
    def peinture(self):
        T = self.traits; L = lambda A, B, d=0.06, raye=False: T.append((J(*A), J(*B), d, raye)); a, b = (124.0, 590.0) if self.quai else (590.0, 798.0); croix = CROIX[self.nom]; loin = lambda X: all(abs(X - c) > 6.0 for c in croix) and not (not self.quai and TREMIE['x0'] - 8 < X < TREMIE['x1'] + 8); n, s = (lambda X: float(interp(BORD_N, X))), (lambda X: float(interp(BORD_S, X)))
        for c in croix[:2 if self.quai else 1]: L((c, n(min(c, 790)) - 0.3), (c, s(c) + 0.3), 1.9, True)
        for X in np.arange(a, b, 5.0):
            X = float(X)
            if self.quai and X < 400 and loin(X): L((X, n(X) - 5.0), (X + 5.0, n(X + 5) - 5.0), 0.07)      # rive de la piste cyclable
        for X in np.arange(a, b, 10.0):
            X = float(X)
            if not all(abs(X - c) > 6.0 for c in croix): continue
            for d in ((5.6, 8.9) if (not self.quai and TREMIE['x0'] - 8 < X < TREMIE['x1'] + 8) or X < 420 else (5.6, 8.9, 12.2)): L((X, s(X) + d), (X + 3.0, s(X + 3) + d), 0.06)
            if self.quai and X < 398: L((X, n(X) - 2.5), (X + 1.5, n(X + 1.5) - 2.5), 0.05)
        if self.quai:
            for k, X in enumerate(np.arange(140.0, 398.0, 42.0)): self.velo(float(X), n(float(X)) - (1.25 if k % 2 else 3.75), -1 if k % 2 else 1)
            return
        k = [(BORD_G, 3.6), (BORD_G, 6.9), (BORD_G, 10.2)]
        for X in np.arange(874.0, 1026.0, 10.0):
            for R, d in k:
                if d < 9 or X < 905: L((float(X), float(interp(R, X)) + d), (float(X) + 3.0, float(interp(R, X + 3)) + d), 0.06)
        L((867.0, -167.0), (868.4, -181.8), 1.9, True); L((1041.7, -143.4), (1041.9, -161.6), 1.9, True); X = np.arange(1051.2, 1086.0, 1.0); [self.F.plan([(*J(x, y - 1.9), 0.014), (*J(x + 0.5, y - 1.9), 0.014), (*J(x + 0.5, y + 1.9), 0.014), (*J(x, y + 1.9), 0.014)], (206, 204, 196), (0, 0, 1)) for x in X for y in (-165.6 + (x - 1050.8) * 0.074,)]; L((829.0, -186.6), (851.0, -186.6), 1.9, True)

    def velo(self, X, Y, s):
        x, y = J(X, Y); n = len(self.traits); q = type('V', (), dict(traits=self.traits)); RI.Rivoli.velo(q, x, y, s); return len(self.traits) - n

    def separateurs(self):
        """Longues bordurettes de granit de la piste cyclable (relevé)."""
        for a, b in ([((429.9, -168.7), (590.0, -169.5))] if self.quai else [((590.0, -169.5), (602.0, -169.6)), ((875.9, -176.2), (915.0, -170.8)), ((931.9, -168.3), (1031.0, -154.2))]): R = Repere(self.F, *J(*a), math.atan2(b[0] - a[0], -(b[1] - a[1]))); R.bloc(0, -0.17, math.dist(a, b), 0.17, 0, 0.1, RI.GRANIT, 'hsnoe')

    def peindre(self):
        Fe = self.Fe = SL.FeuilleLieu([-36.0, 36.0, *self.cadre[2:]] if self.quai else self.cadre, SR.ENROBE, self.st['sol'], self.rl); x, y = Fe.x, Fe.y; X, Y = y + 590.0, -172.0 - x; dalle = Fe.part(self.dalles, 2) > 0.5; ch = ~dalle
        nap = lambda m, g: np.asarray(Image.fromarray((np.random.RandomState(g).rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255 - 0.5
        Fe.masque[ch] = (0, 0, 255, 0); Fe.rgb[dalle] = RI.TROTTOIR; Fe.masque[dalle] = (0, 255, 0, 0); c = np.floor(x / 0.66) * 7.13 + np.floor((y + 0.31 * (np.floor(x / 0.66) % 2)) / 1.0) * 3.71; Fe.rgb *= 1 + (((np.sin(c * 12.9898) * 43758.5453) % 1 - 0.5) * 0.10 * dalle)[..., None]
        n, s = interp(BORD_N, X), interp(BORD_S, X); droit = ch & (X < 800)
        if self.quai: SR.roues(Fe, droit & (X > 130), Y - s, [3.9, 7.2] + []); piste = ch & (X > 117) & (X < 405) & (Y > n - 5.0); Fe.rgb[piste] *= 1.05
        else:
            SR.roues(Fe, droit, Y - s, [3.9, 7.2]); g = interp(BORD_G, X); SR.roues(Fe, ch & (X > 870) & (X < 1028), Y - g, [2.0, 5.2, 8.6]); pave = ch & (X > 813) & (X < 1052) & (Y < -150)       # chaussée pavée devant l'aile de Flore
            r = np.floor(X / 0.22) * 3.7 + np.floor((Y + 0.11 * (np.floor(X / 0.22) % 2)) / 0.17) * 9.1; Fe.rgb[pave] = (np.array([142, 137, 128.0]) * (1 + 0.16 * (((np.sin(r * 12.9898) * 43758.5453) % 1) - 0.5))[..., None])[pave]
        SR.caniveaux(Fe, self.aretes); Fe.rgb *= (1 + 0.03 * nap(9, 1) + 0.014 * nap(2.6, 2) + 0.06 * nap(28, 3))[..., None]
        for x0, y0, x1, y1, *_ in self.pieds: l = math.hypot(x1 - x0, y1 - y0); SR.pied(Fe, x0, y0, x1, y1, abs(y1 - y0) / l, -(x1 - x0) / l * (1 if y1 > y0 else -1))
        if self.quai:                                                          # T506 : au bord de la place, les dalles partent de son blanc et rejoignent en 16 m le ton du quai
            k = np.clip((121.0 - X) / 16.0, 0, 1) * dalle * (Y < -165); Fe.rgb *= 1 + k[..., None] * (np.array([1.13, 1.19, 1.31]) - 1); seuil = dalle & (Y < -165) & (np.abs(X - 105.5) < 0.35); Fe.rgb[seuil] = RI.GRANIT
        self.vu = np.asarray(Image.fromarray((Fe.part(self.dalles + self.nappes, 2) > 0.02).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9))) > 0
        Fe.ombres_mobilier(self.ombres); im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im); r = np.random.RandomState(503); kx, ky = Fe.W / Fe.LX, Fe.H / Fe.LY; OX, OY = RI.OX, RI.OY
        for a, b, e in self.troncs:                                           # houppiers : taches de feuilles, trouées de soleil
            for _ in range(46): t, q = 2 * math.pi * r.rand(), 3.6 * e * math.sqrt(r.rand()); h = (4.5 + 5.0 * r.rand()) * e; u, v = Fe.px(a + q * math.cos(t) + OX * h, b + q * math.sin(t) + OY * h); w = 0.35 + 0.75 * r.rand(); dr.ellipse([u - w * kx, v - w * ky, u + w * kx, v + w * ky], fill=255)
        Fe.ombre = np.maximum(Fe.ombre, np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), float) / 255 * 0.6)
        Fe.rgb *= np.array([1.10, 1.09, 1.03]); Fe.ombre = np.round(np.clip(Fe.ombre, 0, 1) * 24) / 24; SR.enrobe_grenu_ici(Fe, ch, force=(0.1, 0.05)); Fe.rgb[~self.vu] = SR.ENROBE; Fe.ombre[~self.vu] = 0; Fe.masque[~self.vu] = (0, 0, 255, 0)

    def sol(self):
        m = Maille({'position': 3, 'normal': 3, 'uv': 2}); Fe = self.Fe
        for L, z in ((self.nappes, 0.0), (self.dalles, SLAB_H)):
            for p in L:
                for k in (0, 1):
                    q = RI.couper(p, Fe.pli, k)
                    if len(q) > 2: Fe.cote = k; SL.dalles(m, Fe, [q], oreilles, z)
        Fe.cote = None; return m

    # --------------------------------------------------------------- mobilier
    def planter(self, L, a, b, sauf=()):
        """Platanes du trottoir de la Seine : ceux du relevé à moins de 5,5 m du parapet."""
        A = sorted({(round(e['p'][0], 1), round(e['p'][1], 1)) for src in (self.d['arbres'], self.d['ville']['arbres']) for e in src if 'p' in e and a < e['p'][0] < b and 1.1 < e['p'][1] - float(interp(L, e['p'][0])) < 5.5}); garde = []
        for X, Y in A:
            if garde and X - garde[-1][0] < 3.5 or any(abs(X - s) < 4.5 for s in sauf): continue
            garde.append((X, Y)); h = self.hasard(X, Y); e = 0.8 + 0.22 * h; x, y = J(X, Y); self.arbres += [x, SLAB_H, -y, h * 6.283, e]; self.troncs.append((x, y, e)); self.solide(X, Y, 0.26, 0.26, 'zone-arbre', 5.0)
        return len(garde)

    def reverberes(self):
        for e in self.d['lampes']:
            if 'p' not in e: continue
            X, Y = e['p']; S = float(interp(PAR, X)) if X < 822 else float(interp(PAR_G, X)) if X < 1039 else -170.0 if X > 1090 else -140.0
            if not (self.X0 + 3 < X < self.X1 - 2 and S + 0.5 < Y < -140) or (X > 1050 and Y > -141): continue
            x, y = J(X, Y); self.lampes.append((x, y)); self.solide(X, Y, 0.28, 0.28, 'zone-reverbere', 5.6); self.ombres.append(('b', x, y, 0.08, 0.08, 5.2, 0.5))

    def garees(self):
        X = (152, 160, 168, 200, 214, 240, 248, 262, 300, 308, 330, 344, 372, 440, 448, 470, 498, 506, 530, 552, 566) if self.quai else (604, 618, 626, 738, 746, 760, 776, 884, 893, 912, 921, 940, 949, 968, 978, 1002, 1011)
        L = lambda x: BORD_S if x < 830 else BORD_G; return [[x, float(interp(L(x), x)) + 1.2, math.atan2(float(interp(L(x), x + 2) - interp(L(x), x - 2)), 4.0), i % 2, GARE[(i * 5 + 2) % len(GARE)]] for i, x in enumerate(X)]

    # --------------------------------------------------------------- aire : boîtes le long de la rue, chacune à son angle
    def boite(self, x0, x1, N, S, e0=0.0, e1=0.0):
        X = np.linspace(x0 - e0, x1 + e1, 9); n, s = interp(N, X), interp(S, X); a = math.atan2((n[-1] - n[0] + s[-1] - s[0]) / 2, X[-1] - X[0]); c, d = math.cos(a), math.sin(a); u = lambda y: X * c + y * d; v = lambda y: -X * d + y * c
        h, b = v(n).min(), v(s).max(); u0, u1 = max(u(n)[0], u(s)[0]), min(u(n)[-1], u(s)[-1]); m, w = (u0 + u1) / 2, (h + b) / 2; g = math.degrees(a); return [round(m * c - w * d, 3), round(m * d + w * c, 3), round((u1 - u0) / 2, 3), round((h - b) / 2, 3)] + ([round(g, 3)] if abs(g) > 0.01 else [])

    def couloir(self, T, pas=46.0):
        """`T` : tronçons [(x0, x1, ligne nord, ligne sud)] ; d'un tronçon à l'autre, une boîte à cheval sur leur largeur commune."""
        B = []
        def droites(a, b, N, S):                                              # tranches sans angle, de 3 m au plus : bouts des tronçons et redans ; leur recouvrement (2,2 m) dépasse le diamètre d'une voiture, qui sinon s'arrêtait entre deux (T504)
            X = np.linspace(a, b, max(1, math.ceil((b - a) / 3.0)) + 1)
            for u, v in zip(X, X[1:]): V = np.linspace(u, v, 5); n, s = interp(N, V).min(), interp(S, V).max(); g = 0.6 if u == a else 1.1; B.append([round((u - g + v + 1.1) / 2, 3), round((n + s) / 2, 3), round((v - u + g + 1.1) / 2, 3), round((n - s) / 2, 3)])
        for i, (x0, x1, N, S, *redan) in enumerate(T):
            e = 2.6; V = np.linspace(x0 - e, x0 + e, 7)
            if i: q = T[i - 1]; n, s = min(interp(N, V[3:]).min(), interp(q[2], V[:4]).min()), max(interp(S, V[3:]).max(), interp(q[3], V[:4]).max()); B.append([round(x0, 3), round((n + s) / 2, 3), round(e, 3), round((n - s) / 2, 3)])
            if redan: droites(x0, x1, N, S); continue
            K = sorted({x0, x1, *[p[0] for L in (N, S) for p in L if x0 + 4 < p[0] < x1 - 4]}); K = [k for j, k in enumerate(K) if j in (0, len(K) - 1) or k - K[j - 1] > 3]; X = [K[0]]
            for a, b in zip(K, K[1:]): d = lambda L: interp(L, b) - interp(L, a); m = max(1, math.ceil((b - a) / pas), math.ceil(abs(d(N) - d(S)) / 1.3)); X += [a + (b - a) * (j + 1) / m for j in range(m)]
            p = lambda x: abs(interp(N, x + 2) - interp(N, x - 2) + interp(S, x + 2) - interp(S, x - 2)) / 8 * (interp(N, x) - interp(S, x)); B += [self.boite(a, b, N, S, (1.5 + p(a)) if a > x0 else 0, (1.5 + p(b)) if b < x1 else 0) for a, b in zip(X, X[1:])]
            [droites(*q, N, S) for x, q in ((x0, (x0, min(x1, x0 + 7.0))), (x1, (max(x0, x1 - 7.0), x1))) if p(x) > 0.3 and x1 - x0 > 9]
        return B

    def aires(self):
        n = lambda L: [(x, y + 0.55) for x, y in L]; s = lambda L: [(x, y - 0.6) for x, y in L]       # les murs sont des solides : l'aire les dépasse un peu, pour que rien n'arrête avant eux
        if self.quai: return self.couloir([(102.9, 108.0, [(100, -159.0), (110, -159.0)], [(100, -171.4), (110, -171.4)]), (108.0, 590.8, n(MUR), s(PAR))])
        front = n([(914.9, -146.5)] + [(923.4, -145.6)]); lions = n([(923.4, -147.0), (938.1, -145.35)]); sud = s(PAR_G)
        T = [(587.4, 795.0, n(MUR), s(PAR)), (795.0, 826.2, n([(795, -157.0), (827, -157.0)]), s([(795, -186.0), (821.4, -188.0), (827, -188.5)])), (826.2, 914.2, n([(826.2, -162.0), (852.5, -162.3), (859.8, -163.2), (914.3, -157.4)]), s([(826.2, -188.5), (854, -188.8), (858.5, -189.2), (901, -185.4), (950, -179.2)])),
             (914.2, 923.4, front, sud, 1), (923.4, 938.1, lions, sud, 1), (938.1, 1034.6, [(937.7, -143.4), (1008, -136.1), (1034.0, -133.0)], sud), (1034.6, 1039.0, n([(1033.6, -137.6), (1048.75, -136.0)]), sud, 1), (1039.0, 1048.75, n([(1033.6, -137.6), (1048.75, -136.0)]), s([(1038, -178.0), (1049, -178.1)]), 1),
             (1048.75, 1080.8, n(FRONT[2]), s([(1048, -178.1), (1053.6, -178.0), (1087, -175.4)])), (1080.8, 1095.0, n([(1080, -132.4), (1097, -130.6)]), s([(1053.6, -178.0), (1087, -175.3), (1097, -173.5)]), 1), (1095.0, 1097.4, n([(1094, -128.8), (1108, -127.3)]), s([(1087, -175.3), (1097, -173.5)]), 1), (1097.4, FIN_EST + 1.1, n([(1094, -128.8), (1110, -127.1)]), s([(1097.8, -163.0), (1110, -161.6)]))]
        return self.couloir(T) + [LOUVRE.boite([u, BOUT - 3.1, r - 0.02, 5.9]) for u, r in PASSAGES] + [ARTS.boite([-1.2, -3.75, 17.1, 3.35])]      # T822 : la fin suit la porte d'`arts`, de biais

    # --------------------------------------------------------------- les deux lieux
    def eau(self):
        """Le fleuve d'un horizon à l'autre ; ses colonnes sont aux coudes de la pente et des berges que le shader du fleuve suit (`decor/sud.ts`)."""
        m = Maille({'position': 3, 'normal': 3, 'uv': 2}); X = [-700, 110, 250, 330, 560, 860, 900, 1265, 1640]; n = lambda x: float(np.interp(x, [1100, 1265, 1420, 1640], [-150, -138, -115, -85])); [m.face([(*J(a, n(a)), niveau(a)), (*J(b, n(b)), niveau(b)), (*J(b, -346.0), niveau(b)), (*J(a, -346.0), niveau(a))], (0, 0, 1), uv=[(0, 0), (1, 0), (1, 1), (0, 1)]) for a, b in zip(X, X[1:])]; return m

    def lointain(self, a, b):
        """L'autre lieu vu de la porte, sans relief : terrasse, chaussée, trottoirs, parapet, arbres."""
        F, L = self.LF, self.L; garde, self.arbres_loin = self.arbres_loin, []; self.terrasse(L, a, b, False, self.LG); X = [a] + [p[0] for p in BORD_S if a < p[0] < b] + [b]; X = sorted(set(X + [float(v) for v in np.arange(a, b, 90.0)][1:]))
        for p, q in zip(X, X[1:]):
            for N, S, c, z, d in ((MUR, BORD_N, RI.TROTTOIR, SLAB_H, 0.3), (BORD_N, BORD_S, (134, 130, 124), 0.0, 0), (BORD_S, PAR, RI.TROTTOIR, SLAB_H, 0)): F.plan([(*J(p, float(interp(N, p)) + d), z), (*J(q, float(interp(N, q)) + d), z), (*J(q, float(interp(S, q))), z), (*J(p, float(interp(S, p))), z)], c, (0, 0, 1))
            for k, L_ in ((1, BORD_N), (-1, BORD_S)): F.plan([(*J(p, float(interp(L_, p))), 0), (*J(q, float(interp(L_, q))), 0), (*J(q, float(interp(L_, q))), SLAB_H), (*J(p, float(interp(L_, p))), SLAB_H)], RI.GRANIT, (k, 0, 0))
        self.parapet(self.ligne(PAR, a, min(b, 821.4)), F, False, pas=90.0, detail=False)
        for x in np.arange(a + 5, b, 7.6): h = self.hasard(x, 3); p = J(float(x), float(interp(PAR, x)) + 3.2); self.arbres_loin += [p[0], SLAB_H, -p[1], h * 6.283, 0.8 + 0.22 * h]
        # T506 : près de la porte, les trottoirs en grandes dalles au ton des vraies, qui rejoignent en 30 m le gris du lointain ; ses arbres partent avec lui (`-arbres`) : restés, on voyait le dessous noir de leur image au-dessus de soi
        o = 590.0; s = 1 if a >= o else -1; g = lambda x, y: (*J(x, y), SLAB_H + 0.01)
        for N, S, d in ((MUR, BORD_N, 0.2), (BORD_S, PAR, -0.05)):
            m = max(1, round((float(interp(N, o)) - float(interp(S, o))) / 1.3)); f = lambda x, v: float(interp(N, x)) + (float(interp(S, x)) - float(interp(N, x))) * v
            for i in range(12):
                for j in range(m): u, v = o + s * 2.5 * i, o + s * (2.5 * i + 2.47); e = 0.02; k = 0.94 + 0.11 * self.hasard(i * 7.3 + j, d * 31 + 5); F.plan([g(u, f(u, j / m)), g(v, f(v, j / m)), g(v, f(v, (j + 1 - e) / m)), g(u, f(u, (j + 1 - e) / m))][::s], tuple(min(255, c * k * (1 - i / 11) + t * i / 11) for c, t in zip(DALLES, RI.TROTTOIR)), (0, 0, 1))
        self.arbres_voisin += self.arbres_loin; self.arbres_loin = garde

    def lieu_quai(self):
        P, Q, F = self.P, self.Q, self.F; self.pieds = [(*J(a[0], a[1]), *J(b[0], b[1])) for a, b in zip(MUR, MUR[1:])]; self.terrasse(P, 105.6, 590.0, True, self.G); self.parapet(self.ligne(PAR, 105.6, 408.6)); self.parapet(self.ligne(PAR, 418.4, 590.0))
        x, y = J(105.75, -182.35); F.bloc(x - 0.5, y - 0.5, x + 0.5, y + 0.5, 0, 1.42, PIERRE); F.bloc(x - 0.6, y - 0.6, x + 0.6, y + 0.6, 1.42, 1.6, PALE); self.solide(105.75, -182.35, 0.55, 0.55, 'zone-parapet', 1.6)      # une pile de pierre où finit le parapet de la place : les deux appareils ne se touchent plus (T506)
        # l'Orangerie sur la terrasse
        W = RU.Pan(J(132, -131), J(237, -131)); [P.pan(W, i * 5.83, 0.0, (i + 1) * 5.83, 9.0 + 3.0, 0, 'orangerie') for i in range(18)]; P.pan(W, 0, 12.0, W.L, 15.0, 0, 'nu', (0, 0, 1, 0.4), d1=-6.0)
        self.quai_bas([(105.6, -182.5), (359, -183.6), (408, -184.3), (420, -185.4), (590.0, -185.86)], [(105.6, -189.0), (300, -190.0), (408, -191.6), (590.0, -193.4)], arbres=[(x, -187.4) for x in (438, 446, 455, 478, 486)])
        axe = lambda t, u: J(413.5 - u, -184.0 - t); FQ.passerelle(F, axe, 0.0, 139.0); self.cloison((408.2, -184.0), (419.0, -184.2), 0.34, 'zone-barriere', 1.06); RA.barriere(Repere(F, *J(413.5, -183.75), 0 + math.pi / 2), -4.9, 4.9, 0.0); FQ.peniche(F, lambda t, u: J(511.0 - t, -197.2 - u), 38.5, 5.1, (38, 46, 60), (206, 196, 170), True)
        self.gens(F, PAR, [p for p in GENS if p[0] < 590]); self.pont_royal(self.LF, self.LF, True); RG.ouest(P, F); RG.est(self.L, self.LF, self.ville(self.LF)); BG.rive(P, F, 110.0, OUEST); BG.rive(self.L, self.LF, OUEST, BG.FIN, False); self.arbres_loin += BG.arbres(110, 590); self.arbres_voisin += BG.arbres(590, BG.FIN); self.planter(PAR, 128, 588, (405.3, 413.5, 421.1)); self.lointain(590.0, 795.0); B = self.neuf(); RA.barriere(Repere(B, 0, 0.45, 0), *(J(590, float(interp(L, 590)))[0] + d for L, d in ((MUR, 0.45), (PAR, -0.3))), 0.0); return [dict(nom='porte-galerie', mat='vcFlat', m=B)], 'loin-galerie'

    def lieu_galerie(self):
        P, Q, F, G = self.P, self.Q, self.F, self.G; j = lambda L: [J(*p) for p in L]; self.pieds = [(*J(*a), *J(*b)) for a, b in zip(MUR[-2:], MUR[-1:])]; self.terrasse(P, 590.0, 795.0, True, G); c = RU.chaine(j([(795.0, -160.0), (795.0, -134.0)])); [P.terrasse(f, True) for f in c]; G.bande(J(830, -138.0), J(794, -138.0), -1.2, 9.5, 'lisiere', [0.55, 0.58, 0.46], (1, 0, 0))
        for X, Y in ((797.6, -145.0), (798.2, -140.5), (808.0, -140.0), (814.0, -141.0), (820.5, -140.0), (825.2, -144.5)): h = self.hasard(X, Y); p = J(X, Y); self.arbres_loin += [p[0], 0.0, -p[1], h * 6.283, 0.78 + 0.2 * h]
        self.parapet(self.ligne(PAR, 590.0, 821.4) + [(829.2, -189.3)]); self.parapet([(850.6, -189.8), (858.5, -189.2)] + PAR_G[1:]); self.parapet([(1038.6, -168.6), (1040.0, -178.0), (1054.0, -178.0)]); self.parapet([(1087.2, -175.2), (1097.0, -173.5), (1098.0, -163.0), (1140.0, -158.2)]); self.parapet([(1140.0, -158.2), (1265, -144.0), (1420, -121.0)], solide=False, pas=60, detail=False)
        self.quai_bas([(590.0, -185.86), (793, -186.4), (821.0, -188.4)], [(590.0, -193.4), (700, -194.0), (821.0, -194.6)], arbres=[(x, -188.3) for x in range(704, 792, 8)]); self.quai_bas([(861.0, -189.4), (901, -185.8), (950, -179.6), (994.8, -174.2), (1031.0, -170.0)], [(861.0, -196.2), (901, -193.6), (950, -188.4), (994.8, -182.6), (1031.0, -177.6)], arbres=[(880, -192.6), (897, -190.6), (920, -188.0), (948, -184.6), (962, -183.0)])
        # T506 : la suite du quai derrière la dernière barrière, jusqu'au fond (le sol s'arrêtait à 1 138)
        N, S = [(1137.0, -123.8), (1265.0, -110.6), (1420.0, -91.6)], [(1137.0, -158.5), (1265.0, -144.3), (1420.0, -121.3)]; X = [1137.0, 1200.0, 1265.0, 1340.0, 1420.0]; y = lambda L, x: float(interp(L, x))
        for u, v in zip(X, X[1:]):
            for d, e, c, z in ((0.0, 0.17, RI.TROTTOIR, SLAB_H), (0.17, 0.68, (134, 130, 124), 0.0), (0.68, 1.0, RI.TROTTOIR, SLAB_H)): F.plan([(*J(x, y(N, x) + (y(S, x) - y(N, x)) * k), z) for x, k in ((u, d), (v, d), (v, e), (u, e))], c, (0, 0, 1))
        F.plan([(*J(1420.0, -60.0), 0.0), (*J(1420.0, -121.3), 0.0), (*J(1700.0, -90.0), 0.0), (*J(1700.0, -30.0), 0.0)], (134, 130, 124), (0, 0, 1))
        self.gens(F, PAR, [p for p in GENS if 590 < p[0] < 822]); self.gens(F, PAR_G, [p for p in GENS if p[0] > 860])
        self.tremie(); self.pont_royal(Q, F); self.pont_carrousel(Q, F)
        # palais, d'ouest en est
        P.masse(*J(827.4, -161), *J(851.6, -128), 24.0, sol=False); q = RU.chaine(j([(826.6, -124.0), (826.6, -162.0), (852.5, -162.0), (852.5, -152.8)])); Fl, m, D = P.flore(q); P.galerie(RU.Pan(*j(FRONT[0]))); E = RU.Pan(*j([(923.8, -147.0), (937.7, -145.4)])); P.porte_lions(E); f = RU.chaine(j(FRONT[1])); [P.galerie(v, graine=i) for i, v in enumerate(f)]
        P.masse(*J(1034.8, -137), *J(1047.6, -124), 21.0, sol=False); P.lanternon(RU.chaine(j([(1034.0, -132.0), (1034.4, -137.5), (1048.3, -136.0), (1047.9, -131.0)]))); g = RU.Pan(*j(FRONT[2])); ab = lambda p: (p[0] - g.a[0]) * g.t[0] + (p[1] - g.a[1]) * g.t[1]; S = [(ab(J(*LOUVRE.jeu(u, BOUT))), r) for u, r in PASSAGES]
        def fond(s): u, r = min(((u, r) for (c_, r), (u, _) in zip(S, PASSAGES)), key=lambda v: abs(ab(J(*LOUVRE.jeu(v[0], BOUT))) - s)); return J(*LOUVRE.jeu(u + (r if s > ab(J(*LOUVRE.jeu(u, BOUT))) else -r), BOUT))
        k = P.grands_guichets(g, S, fond); P.lanternon(RU.chaine(j([(1080.8, -127.0), (1081.2, -132.3), (1094.6, -130.9), (1094.2, -125.6)]))); P.galerie(RU.Pan(*j([(1094.4, -128.4), (1265.0, -109.8)])), relief=lambda p: p[1] < 520, graine=1); [P.aile(v, relief=lambda p: False) for v in RU.chaine(j([(1265.0, -111.0), (1420.0, -92.0)]))]
        self.pieds += [(*J(*a), *J(*b)) for a, b in (FRONT[0], ((923.8, -147.0), (937.7, -145.4)), (FRONT[1][0], FRONT[1][-1]))]
        A, M = Fl.P(m, 0, D), self.neuf(); vert, bronze = (0.075, 0.13, 0.105), (0.10, 0.16, 0.13); Z = g.P(k, 0, 0.9)
        def carpeaux(n): return lambda t: (self.statue(t, 'flore', 0.05, 0.0, 17.75, 0, n), [self.statue(t, s, 0.9, y, 26.0, r, n, ech=1.0) for s, y, r in (('science', -3.4, -math.pi / 2), ('agriculture', 3.4, math.pi / 2))], self.statue(t, 'france', 0.7, 0.0, 26.75, 0, n))
        ab_, in_ = J(1050.6, -176.6), J(1088.8, -173.0)
        def petitot(n): o = J(1070.0, -172.0); return lambda t: (self.statue(t, 'abondance', ab_[0] - o[0], ab_[1] - o[1], 3.42, math.pi, n), self.statue(t, 'industrie', in_[0] - o[0], in_[1] - o[1], 3.42, math.pi, n), self.statue(t, 'genie', Z[0] - o[0], Z[1] - o[1], 10.5, math.pi / 2, n, bronze))
        self.oeuvres = [('flore', carpeaux, (A[0], A[1]), 95), ('petitot', petitot, J(1070.0, -172.0), 70), self.pile_sphinge(P, F)]; self.socle(Q, 1050.6, -176.6); self.socle(Q, 1088.8, -173.0); [self.solide(X, Y, 1.7, 1.85, 'zone-socle', 7.0) for X, Y in ((1050.6, -176.6), (1088.8, -173.0))]
        for s, X, Y in (('seine', 1064.0, -302.0), ('ville-de-paris', 1100.0, -298.0)): self.socle(Q, X, Y); x, y = J(X, Y); self.statue(M, s, x, y, 3.42, 0.0, 1)
        for X in (926.2, 935.3): Y = float(interp([(923.8, -147.0), (937.7, -145.4)], X)) - 1.5; x, y = J(X, Y); F.bloc(x - 1.2, y - 0.62, x + 1.2, y + 0.62, SLAB_H, 1.1, PIERRE); F.bloc(x - 1.28, y - 0.7, x + 1.28, y + 0.7, 1.1, 1.24, PALE); self.statue(M, 'lion', x, y, 1.24, 0, 0, vert); self.solide(X, Y, 0.75, 1.3, 'zone-socle', 3.0)
        RI.souder(F, M)
        # façades solides, un mètre d'épaisseur derrière leur nu
        for C in ([(826.6, -150.0), (826.6, -162.0), (852.5, -162.0), (852.5, -153.3), (923.8, -145.5), (923.8, -147.0), (937.7, -145.4), (937.7, -143.9), (1008, -136.8), (1034.0, -133.9), (1034.4, -137.5), (1048.3, -136.0), (1048.2, -133.3)], [(1081.0, -129.6), (1081.2, -132.3), (1094.6, -130.9), (1094.4, -128.4), (1112.0, -126.5)]):
            for a, b_ in zip(C, C[1:]): l = math.dist(a, b_); t = ((b_[0] - a[0]) / l, (b_[1] - a[1]) / l); d = min(0.5, l / 2); self.cloison((a[0] - t[1] * d, a[1] + t[0] * d), (b_[0] - t[1] * d, b_[1] + t[0] * d), d, 'zone-facade', 17.0)
        self.solide(794.7, -147.0, 0.35, 13.3, 'zone-terrasse', 5.6); self.solide(1048.0, -134.4, 0.65, 1.8, 'zone-facade', 17.0); self.solide(1086.6, -174.95, 1.0, 0.75, 'zone-barriere', 1.06)
        self.solide(839.55, -162.6, 5.85, 0.95, 'zone-facade', 17.0)                # avant-corps de Flore
        B_ = [v for u, r_ in PASSAGES for v in (u - r_, u + r_)]
        for u, v in zip(B_[1::2], B_[2::2]): a, b_ = LOUVRE.jeu(u, BOUT + 1.95), LOUVRE.jeu(v, BOUT + 1.95); m_ = ((a[0] + b_[0]) / 2, (a[1] + b_[1]) / 2); self.solide(*m_, math.dist(a, b_) / 2, 3.0, 'zone-facade', 9.0, math.atan2(b_[1] - a[1], b_[0] - a[0]))
        self.solide(*LOUVRE.jeu(-121.5, BOUT + 0.9), 0.45, 1.9, 'zone-facade', 9.0, LOUVRE.a)                # jambage est du dernier passage, dont le nu vient du Louvre (T580)
        # fossé de l'aile de Flore : muret et grille basse, sur la matière mélangée de la grille du jardin (B886, B1039) : coupée, elle partait en tirets
        C = [(852.5, -162.3), (859.8, -163.2), (914.3, -157.4), (914.7, -146.8)]; u0 = 0.0
        for a, b in zip(C, C[1:]): R = Repere(F, *J(*a), math.atan2(J(*b)[1] - J(*a)[1], J(*b)[0] - J(*a)[0])); l = math.dist(a, b); R.bloc(0, -0.2, l, 0.2, 0, 0.5, PIERRE, 'sn'); R.bloc(0, -0.24, l, 0.24, 0.5, 0.6, PALE, 'hsn'); p, q = J(*a), J(*b); self.fer.cloture(p, q, 0.6, 1.7, ((q[1] - p[1]) / l, (p[0] - q[0]) / l), u0, True); u0 += l; self.cloison(a, b, 0.22, 'zone-grille', 1.7)
        # bouquinistes sur le parapet, devant la Grande Galerie
        for a, b in zip(PAR_G, PAR_G[1:]):
            g = RU.Pan(J(*b), J(*a)); g.n = (-g.n[0], -g.n[1]) if g.n[0] > 0 else g.n; n = int((g.L - 3) // 9.8)
            for i in range(n):
                if a[0] >= 862 and (i + int(a[0])) % 5 != 4: bouquiniste(P, g, 2.0 + 9.8 * i, graine=i * 7 + int(a[0])); self.boites.append((a[0], i))
        RG.est(P, F, self.ville(F)); RG.ouest(self.L, self.LF); BG.rive(P, F, OUEST, BG.FIN); BG.rive(self.L, self.LF, 110.0, OUEST, False); self.arbres_loin += BG.arbres(590, BG.FIN); self.arbres_voisin += BG.arbres(110, 590)
        self.planter(PAR, 592, 818); self.planter(PAR_G, 862, 1034); self.lointain(105.0, 590.0); FQ.passerelle(self.LF, lambda t, u: J(413.5 - u, -184.0 - t), 0.0, 139.0, True)
        B = self.neuf()
        for u, r_ in PASSAGES:
            x, y = LOUVRE.jeu(u, BOUT + 3.15); RA.barriere(Repere(B, *J(x, y), LOUVRE.a + math.pi / 2), -r_, r_, 0.0)
        D_ = self.neuf(); RA.barriere(Repere(D_, 0, -3.05, 0), -14.4, 13.4, 0.0); b = lambda a, c_: (RA.barriere(Repere(F, *J(*a), math.atan2(J(*c_)[1] - J(*a)[1], J(*c_)[0] - J(*a)[0])), 0, math.dist(a, c_), 0.0), self.cloison(a, c_, 0.3, 'zone-barriere', 1.06))
        b((795.4, -157.0), (826.4, -157.0)); b((829.0, -188.7), (850.9, -188.9)); b((1053.6, -178.0), (1087.0, -175.4)); A_ = self.neuf(); u, v = J(1108.5, -127.4), J(1112.3, -162.0); RA.barriere(Repere(A_, *u, math.atan2(v[1] - u[1], v[0] - u[0])), 0, math.dist(u, v), 0.0)      # T822 : la porte d'`arts`, en maillage à part
        return [dict(nom='porte', mat='vcFlat', m=D_), dict(nom='porte-louvre', mat='vcFlat', m=B), dict(nom='porte-arts', mat='vcFlat', m=A_)], 'loin-quai'

    def gens(self, F, L, places):
        """Promeneurs du quai bas : `places` : (X, retrait vers le fleuve depuis le mur, cap, rang de `HABITS`)."""
        for X, d, cap, k in places:
            nom, _, bas, haut, tete = HABITS[k]; H = scans.charger(nom, 0)[0][:, 2].max(); peau = (0.52, 0.33, 0.23)
            def teinte(V, H=H, bas=bas, haut=haut, tete=tete): z = V[:, 2:3] / H; couche = H < 1.0; return np.where(z > 0.93, tete, np.where(z > 0.84, peau, np.where(z > (0.35 if couche else 0.52), haut, np.where(z > 0.05, bas, (0.05, 0.05, 0.05)))))
            x, y = J(X, float(interp(L, X)) - d); self.statue(F, nom, x, y, berge(X) + 0.01, cap, 0, teinte, ech=1.0 if H < 2.2 else 1.7 / H)

    def ville(self, F):
        """Pose les trois villes assises de l'attique d'Orsay."""
        return lambda x, y, z: self.statue(F, 'ville-de-paris', x, y, z, math.pi, 1, ech=1.25)

    # --------------------------------------------------------------- écriture
    def rendre(self):
        nom, P, L, F, rl = self.nom, self.P, self.L, self.F, self.rl; self.boites, self.oeuvres = [], []; aire = self.aires(); portes, l = self.lieu_quai() if self.quai else self.lieu_galerie(); self.plan(); self.separateurs(); self.peinture(); self.reverberes()
        self.peindre(); sol = self.sol(); mailles, textures, mats = SL.rendre_sol(nom, self.Fe, sol, self.aretes, self.traits, une_page=not self.quai); mats[0]['sel'] = self.st.get('sel', 1)
        for base, mat, m in (('mur', 'z-rue', P.soleil), ('mur-dos', 'z-rue-dos', P.dos), ('mur-ombre', 'z-rue-ombre', P.ombre)):
            for q, e in (('', m),): mailles.append(dict(nom='%s-%s%s' % (nom, base, q), mat=mat, m=e))
        mailles += [dict(nom=l, mat='z-rue', m=L.soleil), dict(nom=l + '-dos', mat='z-rue-dos', m=RI.souder(L.dos, L.ombre)), dict(nom=l + '-sol', mat='vcFlat', m=self.LF)] + ([dict(nom=l + '-fer', mat='z-ajoure', m=self.LG)] if self.quai else [])
        mailles += ([] if self.quai else [dict(nom='galerie-grille', mat='z-fer', m=self.fer)]) + [dict(nom=nom + '-verdure', mat='z-ajoure', m=self.G), dict(nom=nom + '-pierre', mat='vcFlat', m=F), dict(nom=nom + '-parapet', mat='t111-quai', m=self.Q), dict(nom=nom + '-seine', mat='t38-seine', m=self.eau())]
        textures += AR.textures() + [dict(nom='atlas', l=1024, h=FE.H_AT, c=0, data=RI.atlas(FE.BANDES, FE.H_AT), rep=1, aniso=4, srgb=1, type='image/webp')] + ([] if self.quai else [dict(nom='fer', l=1024, h=RI.H_FER, c=4, data=RI.feuille_fer(), rep=1, aniso=4, srgb=1)]); mats += RU.mats() + [dict(nom='z-ajoure', base='ajoure', tex={'map': 'atlas'})] + ([] if self.quai else [dict(nom='z-fer', base='grille-fer', tex={'map': 'fer'})]); mailles += [modele('candelabre', 'vcFlat-efface', candelabre), modele('candelabre-loin', 'vcFlat-efface', lambda m: candelabre(m, True))]
        copies = [dict(nom='i-candelabre', modele='candelabre', mat='vcFlat-efface', niveaux=[['candelabre-loin', 22]], poses=[v for x, y in self.lampes for v in (x, SLAB_H, -y, 0.0, 1.0)]), dict(nom='arbres-pres', modele='arbre', poses=self.arbres), dict(nom='arbres-fond', modele='arbre-loin', poses=self.arbres_loin), dict(nom=l + '-arbres', modele='arbre-loin', poses=self.arbres_voisin)]
        for n, fab, (x, y), d in self.oeuvres: mailles += [modele(n, 'vcFlat', fab(0)), modele(n + '-loin', 'vcFlat', fab(1))]; copies.append(dict(nom='i-' + n, modele=n, mat='vcFlat', niveaux=[[n + '-loin', d]], poses=[x, 0.0, -y, 0.0, 1.0]))
        mailles += portes
        for e in mailles:
            if not e.get('modele'): rl.maille(e['m'])
        for c in copies: c['poses'] = [round(v, 3) for v in rl.poses(c['poses'])]
        if 'partage' in self.st: mailles = PQ.partager(self.st['partage'], mailles)      # T822 : ce qui est chez `arts`, dans la vue qu'il remplace
        mailles = [e for e in mailles if e['m'].tri()]
        for e in mailles:
            e['plans'] = 1; pas = {'position': 256, 'normal': 64, 'uv': 4096, 'color': 256}
            for k, v in e['m'].a.items():
                if k in pas: e['m'].a[k] = (np.round(np.asarray(v) * pas[k]) / pas[k]).tolist()
        if 'caches' in self.st: mailles = CA.retirer(nom, mailles, aussi=self.st['caches'].get('aussi', ()))      # T827 : sans les faces qu'on ne voit de nulle part (`caches.py`), après l'arrondi : les clefs sont celles du paquet
        if not self.quai:                                                      # T504 : le Louvre par ses guichets du sud ; son sol commence au bout des passages
            q = VL.Baies(LOUVRE, BOUT, [(u, r + 0.4) for u, r in PASSAGES], 1); mailles[0]['m'] = q.percer(mailles[0]['m'], 24.0, -0.1)
            VL.par_les_guichets(mailles, textures, mats, 'louvre', 'loin-louvre', q, 5.0, 8.9, (-34, -0.1, 34, 75), 'z-palais', {'vcFlat': (196, 186, 164)}, 5, 30, sans=('louvre-eau', 'louvre-verre', 'louvre-chassis', 'louvre-ossature', 'louvre-jets', 'louvre-haies'), fond=300.0)
        tr = [[[round(v, 2) for v in rl.jeu(*p)] for p in d] for d in self.dalles]; vie = {'gens': [], 'garees': [[round(v, 3) for v in q[:2]] + [round(q[2], 4), *q[3:]] for q in self.garees()], 'mobilier': [], 'pelouses': []}; self.catalogue(aire)
        return {'aire': aire, 'solides': [rl.solide(s) for s in self.solides], 'trottoirs': tr}, vie, mailles, textures, mats, {'platanes': len(self.troncs), 'lampadaires': len(self.lampes), 'boites': len(self.boites) * 4, 'solides': len(self.solides)}, copies

    def catalogue(self, aire):
        import fiches
        f = os.path.join(fiches.LIEUX, self.nom, 'fiche.json'); d = json.load(open(f, encoding='utf-8')); d['catalogue'].update(aire=aire, voile=[{**VOILE[0], 'noms': [n for n in VOILE[0]['noms'] if not n.startswith('t111') and not n.startswith('t38')]}, VOILE[1]]); fiches.ecrire(f, json.dumps(d, ensure_ascii=False, indent=2) + '\n')
