"""Le portique du palais Bourbon (T783) : perron, douze colonnes corinthiennes, mur du fond et ses cinq portes, plafond à caissons, entablement,
fronton, statues, mâts. Cotes : relevé OpenStreetMap et élévation publiée par l'Assemblée (docs/details-bourbon.md). La façade regarde le nord :
tout ce qui s'y voit lit la feuille de `bourbon_sculpture.py` (un appel) ; marches, joues, flancs et toit restent en pierre lisse (`vcFlatP`)."""
import json, math, os

import numpy as np

import bourbon_facades as BF
import bourbon_sculpture as BS
import facades as FC
import scans
from zones_outils import Maille

COLONNES = (-18.75, -15.2, -11.55, -8.05, -4.45, -0.9, 2.55, 6.15, 9.7, 13.25, 16.85, 20.45)
X0, X1, NORD, AXE, FOND, SUD = -19.9, 21.5, -401.4, -402.1, -406.1, -416.0           # nu de l'entablement, axe des colonnes, mur du fond, dos du comble
SOL, ARCHI, FRISE, CORNICHE, EGOUT, FAITE = 4.6, 18.1, 19.0, 19.9, 20.6, 27.4
MODULES, SAILLIE, RAMPANT, COTES = 12, 0.75, 0.75, 12
STATUES = [('themis', -19.4, -390.7, 6.1), ('athena', 20.85, -390.7, 6.1)]          # les assises : sur les socles du quai
ASSIS = ('colbert', 'aguesseau', 'lhospital', 'sully')                              # d'ouest en est
MATS = (23.2, 24.9, 26.6, 28.3, 30.0)
BLEU, BLANC, ROUGE, METAL, MARBRE, BRONZE = (34, 52, 120), (232, 232, 228), (186, 34, 44), (196, 194, 186), (196, 186, 164), (92, 96, 84)
CENTRE = (0.7, -384.0)                                                            # le point d'où se mesure la distance des six statues
ECHELLE = 4.0                                                                    # modèle réduit : le bois de la place, qui porte les statues, plie et balance ce qui dépasse la fourche d'un arbre
LOIN = 62.0                                                                       # au-delà, les six statues légères


class Portique(BF.Fronts):
    """Comme `Fronts`, sur la feuille sculptée. Le mur est l'entablement, vu du pont : s = 0 à l'est (à gauche), l'avancée 0 à son nu."""
    def __init__(self): super().__init__(); self.mur((X1, NORD), (X0, NORD), (0.0, 1.0))

    def teinte(self, Q, mat, face, vers=None): self.pan(Q, vers or {'dessus': (0, 0, 1), 'face': (0, 1, 0), 'clair': (-1, 0, 0), 'sombre': (1, 0, 0), 'dessous': (0, 0, -1)}[face], [BS.case(mat, face)] * len(Q))

    def image(self, nom, sa, sb, za, zb, a, v0=0.0, v1=1.0, u0=0.0, u1=1.0, a1=None):
        a1 = a if a1 is None else a1; self.pan([(sa, a, za), (sb, a, za), (sb, a1, zb), (sa, a1, zb)], (0, 1, 0), [BS.uv(nom, u, v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])

    def anneau(self, s, a, z0, z1, r0, r1, n, tuile):
        """Tronc de cône à `n` pans autour de l'axe (s, a), de face en face ; `tuile(t)` : l'abscisse lue à l'angle `t`, 0 au nord, `r` peut dépendre de l'angle."""
        R0, R1 = (r if callable(r) else (lambda t, r=r: r) for r in (r0, r1)); P = lambda t, r, z: (s + r * math.sin(t), a + r * math.cos(t), z)
        for k in range(n):
            t, u = 2 * math.pi * k / n - math.pi, 2 * math.pi * (k + 1) / n - math.pi; m = (t + u) / 2; nom, ua, ub, v0, v1 = tuile(t, u)
            self.pan([P(t, R0(t), z0), P(u, R0(u), z0), P(u, R1(u), z1), P(t, R1(t), z1)], (math.sin(m), math.cos(m), 0), [BS.uv(nom, x, y) for x, y in ((ua, v0), (ub, v0), (ub, v1), (ua, v1))] if nom in BS.PIECES else [BS.case(*nom)] * 4)

    def colonne(self, s):
        """Plinthe, tore, fût galbé, corbeille à deux étages évasée vers les quatre angles du tailloir."""
        a = AXE - NORD; self.boite(s - 0.98, s + 0.98, a - 0.98, a + 0.98, SOL, SOL + 0.32, 'propre'); tour = lambda t: abs(t) / math.pi
        tore = lambda mat: lambda t, u: ((mat, 'dessus' if abs(t + u) < 0.8 else 'face' if abs(t + u) < 2.2 else 'sombre' if abs(t + u) < 3.6 else 'dessous'), 0, 0, 0, 0)
        self.anneau(s, a, SOL + 0.32, SOL + 0.56, 0.96, 0.96, COTES, tore('propre')); self.anneau(s, a, SOL + 0.56, SOL + 0.8, 0.96, 0.76, COTES, tore('pierre'))
        for z0, z1, r0, r1 in ((SOL + 0.8, 9.6, 0.745, 0.735), (9.6, 16.35, 0.735, 0.645)): self.anneau(s, a, z0, z1, r0, r1, COTES, lambda t, u, z0=z0, z1=z1: ('fut', tour(t), tour(u), (z0 - 5.4) / 10.95, (z1 - 5.4) / 10.95))
        q = lambda t: ((t + math.pi / 4) / math.pi) % 1.0; coin = lambda c, f: lambda t: c if abs(math.sin(2 * t)) > 0.5 else f; T = lambda v0, v1: lambda t, u: ('chapiteau', q(t + 1e-6), q(t + 1e-6) + 0.25, v0, v1)
        self.anneau(s, a, 16.35, 17.3, 0.7, 0.86, 8, T(0.0, 0.56)); self.anneau(s, a, 17.3, 17.9, 0.86, coin(1.2, 0.9), 8, T(0.56, 0.97)); self.boite(s - 0.93, s + 0.93, a - 0.93, a + 0.93, 17.88, ARCHI, 'pierre')

    def fond(self):
        """Mur du fond : assises, grecque, cinq portes à corniche, une ante à chaque bout ; plafond à onze caissons."""
        a, l = FOND - NORD, self.l; w = l / MODULES
        for i in range(MODULES): self.image('travee', i * w, (i + 1) * w, SOL, ARCHI, a); self.image('meandre', i * w, (i + 1) * w, 16.2, 17.4, a + 0.03)
        S = sorted(X1 - x for x in COLONNES)
        for i in range(1, 10, 2):
            m = (S[i] + S[i + 1]) / 2; self.image('porte', m - 1.45, m + 1.45, SOL, SOL + 6.6, a + 0.05); self.boite(m - 1.6, m + 1.6, a, a + 0.45, SOL + 6.2, SOL + 6.6, 'pierre')
        for s in (0.0, l - 1.45): self.boite(s, s + 1.45, a, a + 0.5, SOL, 16.35, 'pierre', 'fge'); self.image('chapiteau', s, s + 1.45, 16.35, ARCHI, a + 0.56, u0=0.0, u1=0.5)
        self.teinte([(0, a, ARCHI + 0.02), (l, a, ARCHI + 0.02), (l, 0, ARCHI + 0.02), (0, 0, ARCHI + 0.02)], 'pierre', 'sombre', (0, 0, -1))
        for s, t in zip(S, S[1:]): m = (s + t) / 2; self.pan([(m - 1.5, a + 0.12, ARCHI), (m + 1.5, a + 0.12, ARCHI), (m + 1.5, -1.45, ARCHI), (m - 1.5, -1.45, ARCHI)], (0, 0, -1), [BS.uv('caisson', u, v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))])

    def entablement(self):
        """Architrave et rinceaux par module, la table aux lettres dorées au milieu, modillons, larmier ; puis le fronton entre ses rampants."""
        l = self.l; w = l / MODULES; m = l / 2; e = SAILLIE
        for i in range(MODULES * 2):                                                  # demi-modules : la table en couvre six, trois modules
            t = abs(i + 0.5 - MODULES) < 3; u = i % 2 / 2; self.image('frise', i * w / 2, (i + 1) * w / 2, ARCHI, FRISE if t else CORNICHE, 0.0, 0.0, 0.5 if t else 1.0, u, u + 0.5)
        self.image('table', m - 1.5 * w, m + 1.5 * w, FRISE, CORNICHE, 0.04); self.boite(m - 1.5 * w, m + 1.5 * w, 0, 0.04, FRISE, CORNICHE, 'pierre', 'ge')
        for i in range(MODULES * 2): self.image('modillon', i * w / 2, (i + 1) * w / 2, CORNICHE, 20.32, 0.06, a1=0.42)
        self.teinte([(-e, 0.0, 20.32), (l + e, 0.0, 20.32), (l + e, e, 20.32), (-e, e, 20.32)], 'pierre', 'dessous'); self.teinte([(-e, e, 20.32), (l + e, e, 20.32), (l + e, e, EGOUT), (-e, e, EGOUT)], 'pierre', 'clair', (0, 1, 0)); self.teinte([(-e, 0, EGOUT), (l + e, 0, EGOUT), (l + e, e, EGOUT), (-e, e, EGOUT)], 'pierre', 'dessus')
        k = (FAITE - EGOUT) / (m + e); s0 = -e + RAMPANT / k; h = FAITE - RAMPANT
        self.pan([(s0, 0, EGOUT), (m, 0, EGOUT), (m, 0, h)], (0, 1, 0), [BS.uv('fronton-g', *q) for q in ((0, 0), (1, 0), (1, 1))]); self.pan([(m, 0, EGOUT), (l - s0, 0, EGOUT), (m, 0, h)], (0, 1, 0), [BS.uv('fronton-d', *q) for q in ((0, 0), (1, 0), (0, 1))])
        n = 13; z = lambda s: FAITE - k * abs(m - s); bas = lambda s, d: max(EGOUT, z(s) - d); d = 0.3
        for f in (lambda s: s, lambda s: l - s):
            face = 'clair' if f(0) == 0 else 'sombre'; B = lambda pts, mat, ton, vers: self.teinte([(f(s), a, y) for s, a, y in pts], mat, ton, vers)
            for i in range(n):
                s, t = -e + (m + e) * i / n, -e + (m + e) * (i + 1) / n; V = lambda q: (bas(q, d) - bas(q, RAMPANT)) / (RAMPANT - d)
                self.pan([(f(s), 0.06, bas(s, RAMPANT)), (f(t), 0.06, bas(t, RAMPANT)), (f(t), 0.42, bas(t, d)), (f(s), 0.42, bas(s, d))], (0, 1, 0), [BS.uv('modillon', u, v) for u, v in ((0, 1 - V(s)), (1, 1 - V(t)), (1, 1), (0, 1))])
            B([(-e, e, EGOUT), (-e + d / k, e, EGOUT), (m, e, FAITE - d), (m, e, FAITE)], 'propre', 'face', (0, 1, 0)); B([(-e + d / k, 0, EGOUT), (m, 0, FAITE - d), (m, e, FAITE - d), (-e + d / k, e, EGOUT)], 'pierre', 'dessous', (0, 0, -1))


def perron(B):
    """Trente marches entre leurs joues, le podium, les flancs et le toit : pierre lisse, au soleil comme à l'ombre."""
    Q = B.nu; x0, x1, a0, a1 = -18.4, 20.0, -20.4, 21.7; y0, y1 = -389.9, -400.9; e = SAILLIE; m = (X0 + X1) / 2; P, L, S, U, Z = B.TONS
    for i in range(30):
        a, b = y0 + (y1 - y0) * i / 30, y0 + (y1 - y0) * (i + 1) / 30; h0, h1 = SOL * i / 30, SOL * (i + 1) / 30
        Q.plan([(x0, a, h0), (x1, a, h0), (x1, a, h1), (x0, a, h1)], S, (0, 1, 0)); Q.plan([(x0, a, h1), (x1, a, h1), (x1, b, h1), (x0, b, h1)], L, (0, 0, 1))
    for a, b in ((a0, x0), (x1, a1)): Q.bloc(a, FOND, b, y0 + 0.4, 0, SOL, P, 'hsnoe'); Q.bloc(a - 0.12, FOND, b + 0.12, y0 + 0.52, SOL, SOL + 0.3, L)
    Q.bloc(x0, FOND, x1, y1, 0, SOL, L, 'h'); B.cacher([(a0, FOND), (a1, FOND), (a1, y1), (a0, y1)], 0, SOL)
    for x in COLONNES: B.O.boite(x - 0.62, AXE - 0.62, x + 0.62, AXE + 0.62, SOL, ARCHI)
    Q.bloc(X0, SUD, X1, FOND, 0, ARCHI, S, 'soe'); Q.bloc(X0, SUD, X1, NORD, ARCHI, 20.32, P, 'soe'); Q.bloc(X0 - 0.12, SUD, X1 + 0.12, NORD, FRISE - 0.12, FRISE, L, 'hoeb'); Q.bloc(X0 - e, SUD, X1 + e, NORD + e, 20.32, EGOUT, L, 'oe')
    for u, v in ((X0 - e, X0), (X1 + e, X1)): Q.plan([(u, SUD, 20.32), (u, NORD + e, 20.32), (v, NORD + e, 20.32), (v, SUD, 20.32)], U, (0, 0, -1))
    Q.plan([(X0 - e, SUD, EGOUT), (X1 + e, SUD, EGOUT), (m, SUD, FAITE)], P, (0, -1, 0))
    for u in (X0 - e, X1 + e): Q.plan([(u, SUD, EGOUT), (u, NORD + e, EGOUT), (m, NORD + e, FAITE), (m, SUD, FAITE)], Z, (u - m, 0, 40))
    B.cacher([(X0, SUD), (X1, SUD), (X1, FOND), (X0, FOND)], 0, FAITE - 2); B.O.boite(X0, FOND, X1, NORD, ARCHI, FAITE - 3)


def drapeau(Q, x, y, z0, h, l=2.4, couleurs=(BLEU, BLANC, ROUGE), r=0.05):
    """Un mât et son drapeau à trois laizes, ondulé, les deux faces."""
    Q.prisme(x, y, r, r * 0.6, z0, z0 + h, 5, METAL); H = l * 0.62; P = [(x + r + l * i / 6, y + 0.16 * math.sin(i * 1.15) * i / 6, -0.05 * i * i / 12) for i in range(7)]
    for i in range(6):
        (a, b, d), (c, e, f) = P[i], P[i + 1]; q = [(a, b, z0 + h - 0.1 - H + d), (c, e, z0 + h - 0.1 - H + f), (c, e, z0 + h - 0.1 + f), (a, b, z0 + h - 0.1 + d)]
        for s in (1, -1): Q.plan(q, couleurs[i // 2], (-(e - b) * s, (c - a) * s, 0))


def mats(B):
    """Le drapeau du faîte, les cinq mâts de la cour de l'est."""
    drapeau(B.nu, (X0 + X1) / 2, NORD - 1.2, FAITE - 0.2, 7.0, 3.6, r=0.08)
    for i, x in enumerate(MATS): drapeau(B.nu, x, -386.0, 0.0, 10.5, 1.35, (BLEU, BLANC, ROUGE) if i % 2 == 0 else ((30, 60, 150),) * 3)


def silhouettes(Q):
    """À la place de quatre œuvres protégées, un volume quelconque, sans rien de leur dessin (propriétaire, 29 déc.)."""
    u = math.atan2(8.2, 19.3); c, s = math.cos(u), math.sin(u); P = lambda a, b, z: (-155.2 + c * a - s * b, -421.4 + s * a + c * b, z)
    for k, n in ((0.45, (-s, c, 0)), (-0.45, (s, -c, 0))): Q.plan([P(-3.2, k, 0), P(3.2, k, 0), P(3.2, k, 1.9), P(-3.2, k, 1.9)], MARBRE, n)
    for k in (-3.2, 3.2): Q.plan([P(k, -0.45, 0), P(k, 0.45, 0), P(k, 0.45, 1.9), P(k, -0.45, 1.9)], MARBRE, (c * k, s * k, 0))
    Q.plan([P(-3.2, -0.45, 1.9), P(3.2, -0.45, 1.9), P(3.2, 0.45, 1.9), P(-3.2, 0.45, 1.9)], MARBRE, (0, 0, 1))
    Q.bloc(-28.5, -433.4, -27.5, -432.4, 0, 0.9, MARBRE); Q.bloc(-28.35, -433.25, -27.65, -432.55, 0.9, 1.9, BLANC); Q.bloc(22.0, -484.0, 24.0, -482.0, 0, 2.0, MARBRE)
    Q.bloc(-146.9, -180.4, -143.1, -177.6, 0, 1.6, MARBRE); Q.bloc(-146.2, -179.9, -143.8, -178.1, 1.6, 4.2, BRONZE)


def figures(B, socles):
    """Les six statues : (près, loin), un seul modèle chacun ; leurs trônes, tables et balance sont des pavés de pierre lisse."""
    M = [Maille({'position': 3, 'normal': 3, 'color': 3}) for _ in range(2)]; L = STATUES + [(n, x, y, 2.25) for n, (x, y) in zip(ASSIS, socles)]
    for nom, x, y, z in L:
        nom = 'bourbon-' + nom
        if z > 5: B.nu.bloc(x - 0.8, y - 0.8, x + 0.8, y + 0.8, 4.9, 5.9, MARBRE, 'snoe'); B.nu.bloc(x - 0.92, y - 0.92, x + 0.92, y + 0.92, 5.86, z, B.TONS[1])
        for m, niveau in zip(M, (0, 1)):
            t = Maille({'position': 3, 'normal': 3, 'color': 3}); scans.verser(nom, t, niveau, (0.70, 0.645, 0.545), 0.28); e = scans.echelle(nom); k = m.n()
            for q, l in (('position', e), ('normal', 1.0)):                        # tournées vers le pont : (x, y) devient (-y, x)
                v = t.a[q]; m.a[q] += [w for i in range(0, len(v), 3) for w in (((v[i + 2] * l + x - CENTRE[0]) / ECHELLE, (v[i + 1] * l + z) / ECHELLE, (-v[i] * l - y + CENTRE[1]) / ECHELLE) if q == 'position' else (v[i + 2], v[i + 1], -v[i]))]
            N = np.array(t.a['normal']).reshape(-1, 3); haut = np.clip(N[:, 1], 0, 1)      # le renvoi des faces à l'ombre (nord et est), puis un modelé peint, venu d'en haut à l'ouest
            ombre = np.clip(0.2 + 0.75 * N[:, 0] + 0.45 * N[:, 2] - 0.5 * haut, 0, 1)[:, None]; jour = 0.5 + 0.75 * np.clip(N @ (0.45, 0.72, -0.53), 0, 1)[:, None]
            m.a['color'] += (np.array(t.a['color']).reshape(-1, 3) * (1 + (np.array(FC.RENVOI) - 1) * ombre) * (1 + (jour - 1) * ombre ** 0.5)).reshape(-1).tolist(); m.idx += [k + i for i in t.idx]
        for a, b, c, d, u, v in json.load(open(os.path.join(scans.MODELEES, nom + '.json')))['boites']: B.nu.bloc(x - d, y + a, x - b, y + c, z + u, z + v, MARBRE)
    return M
