"""T993 : l'arrière de l'Hôtel-Dieu, vu des bouts des rues de la Cité et d'Arcole : genre `arriere` de `style.volumes`.

Emprises du relevé (contour OpenStreetMap) : deux longs corps parallèles aux rues, d'où sortent des ailes que séparent des cours ouvertes sur la
rue. Sur les photos libres : un mur de soubassement à balustrade ferme chaque cour ; les longs côtés ont deux rangs de fenêtres droites et un
dernier rang cintré au-dessus d'un bandeau ; les bouts d'aile, à chaînes d'angle en bossage, une seule grande baie cintrée par étage ; combles bas et
souches ; portail bleu à claire-voie rue d'Arcole. Les cotes d'étage sont lues sur ces photos, pas mesurées (docs/details-notredame.md).

`corps` [{ `poly` (mètres du jeu, sens direct), `egout`, `faite`, `retrait`, `faces` : par arête `cour`, `bout`, `nu` ou null }] ;
`cotes` [[a, b]] : longs côtés d'un corps que `masse` couvre déjà ;
`murs` [{ `a`, `b` : la rue à droite ; `porte` [s0, s1] ; `plein` : mètres depuis `a` qui arrêtent le joueur ; `assises` : 0 pour un mur lointain, uni }]."""
import math

import numpy as np

from facade_parvis import CREUX, Mur, cintre

COMBLE, SOUCHE, MITRE = (118, 120, 124), (178, 152, 122), (150, 92, 66)
BLEU, BLEU_CLAIR, FER = (42, 78, 146), (62, 102, 170), (46, 82, 150)
# rangs lus sur les photos : pied, sommet, largeur
RANGS, HAUT, BANDEAU = ((4.9, 7.2, 1.2), (8.3, 10.6, 1.2)), (12.0, 14.3, 1.34), 11.2
BOUTS = ((4.9, 7.9), (8.5, 11.0), (12.0, 14.4))


class Arriere:
    def __init__(self, P, V, O, rl, v, FA): self.P, self.V, self.O, self.rl, self.v, self.FA = P, V, O, rl, v, FA; self.T = tuple(v['teinte'])

    def pan(self, a, b):
        a, b = self.rl.lieu(*a), self.rl.lieu(*b); L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); return Mur(self.P, self.FA, *a, *t, t[1], -t[0], teinte=self.T), L

    def batir(self):
        # les occulteurs d'abord : une aile fait de l'ombre sur la cour voisine
        for c in self.v['corps']:
            Q = [self.rl.lieu(*p) for p in c['poly']]; X, Y = [p[0] for p in Q], [p[1] for p in Q]; self.O.boite(min(X) + 0.7, min(Y) + 0.7, max(X) - 0.7, max(Y) - 0.7, 0, c['egout'])
        for i, c in enumerate(self.v['corps']): self.corps(c, i)
        for i, (a, b) in enumerate(self.v['cotes']): self.cour(*self.pan(a, b), 15.5, 60 + i)
        for m in self.v['murs']: self.mur(m)

    # ------------------------------------------------------------ corps
    def corps(self, c, i):
        P, h, f, e = c['poly'], c['egout'], c['faite'], c['retrait']; n = len(P)
        for k, genre in enumerate(c['faces']):
            if genre: M, L = self.pan(P[k], P[(k + 1) % n]); getattr(self, genre)(M, L, h, i * 7 + k * 3)
        Q = [self.rl.lieu(*p) for p in P]; ax = [math.dist(Q[0], Q[1]), math.dist(Q[1], Q[2])]; T = []
        for k in range(4):                                                         # croupe : chaque sommet rentre de `retrait` le long de ses deux côtés
            p, u, w = Q[k], Q[(k + 1) % 4], Q[k - 1]; a, b = math.dist(p, u), math.dist(p, w); r = lambda l: min(e, l / 2 - 0.02); T.append(tuple(p[j] + (u[j] - p[j]) / a * r(a) + (w[j] - p[j]) / b * r(b) for j in (0, 1)))
        for k in range(4):
            a, b, d, g = Q[k], Q[(k + 1) % 4], T[(k + 1) % 4], T[k]; self.V.plan([(*a, h), (*b, h), (*d, f), (*g, f)], COMBLE, (b[1] - a[1], a[0] - b[0], math.dist(a, b)), (1.0, 0.95, 1.03, 0.97)[k])
        self.V.plan([(*q, f) for q in T], COMBLE, (0, 0, 1), 1.02)
        s = 0 if ax[0] > ax[1] else 1; A = [(Q[s][j] + Q[s - 1][j]) / 2 for j in (0, 1)]; B = [(Q[s + 1][j] + Q[(s + 2) % 4][j]) / 2 for j in (0, 1)]; m = max(1, round(max(ax) / 13))
        for q in range(m if c.get('souches', 1) else 0): x, y = (A[j] + (B[j] - A[j]) * (q + 0.5) / m for j in (0, 1)); self.souche(x, y, f)

    def souche(self, x, y, z):
        for x0, x1, y0, y1, z0, z1, c in ((-0.45, 0.45, -0.8, 0.8, z - 0.4, z + 1.3, SOUCHE), (-0.2, 0.2, -0.6, 0.6, z + 1.3, z + 1.7, MITRE)):
            C = [(x + a, y + b) for a, b in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
            for p, q in zip(C, C[1:] + C[:1]): self.V.plan([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], c, (q[1] - p[1], p[0] - q[0], 0))

    def nu(self, M, L, h, g): M.quad(0, L, 0, h, 0, M.T, ps=14, pz=9); M.corniche(0, L, h - 0.6, h, 0.45)

    def cour(self, M, L, h, g):
        """Long côté : deux rangs droits, le dernier cintré sous un bandeau ; le bas est derrière le mur de la rue."""
        T = M.T; n = max(1, round(L / 3.7)); X = [L * (i + 0.5) / n for i in range(n)]; R, M.R = M.R, self.V; M.quad(0, L, 4.1 if L < 100 else 0, h, 0, T, ps=4, pz=4); M.R = R; M.corniche(0, L, h - 0.6, h, 0.5); M.bloc(0, L, 0, 0.16, BANDEAU, BANDEAU + 0.3, 'ab', T, 1.08); M.bloc(0, L, 0, 0.08, 4.1, 4.4, 'ab', T, 1.05)
        for k, (z0, z1, w) in enumerate(RANGS):
            for i, s in enumerate(X): M.quad(s - w / 2 - 0.1, s + w / 2 + 0.1, z0 - 0.22, z0, 0.1, T, 1.1); M.croisee(s, w, z0, z1, g + 5 * i + 3 * k, -0.06)
        z0, z1, w = HAUT
        for s in X: self.ronde(M, s, w, z0, z1, 0.06, 4)

    def ronde(self, M, s, w, z0, z1, d, n):
        """Baie en plein cintre à plat, avec l'archivolte que porte la pièce peinte."""
        k = w / 1.24; l = 0.26 * k; C = cintre(s, w + 2 * l, z0 - 0.1, z1 - w / 2, n); M.toile(C[::-1], 'haut', lambda a, b: ((a - s) / k + 0.95, 0.24 + (b - z0) * 2.28 / (z1 - z0)), d, M.couvert(s, (z0 + z1) / 2))

    def bout(self, M, L, h, g):
        """Bout d'aile sur la rue : soubassement, chaînes d'angle en relief, une grande baie creusée par étage."""
        T = M.T; m, w = L / 2, 2.1; B = []
        M.bloc(0, L, 0, 0.14, 0, 0.9, 'ahgd', T, 0.86); M.bloc(0, L, 0, 0.2, 4.1, 4.45, 'abhgd', T, 1.08); M.bloc(0, L, 0, 0.18, BANDEAU, BANDEAU + 0.32, 'abgd', T, 1.08); M.corniche(0, L, h - 0.6, h, 0.55)
        for z0, z1 in BOUTS:
            C = cintre(m, w, z0, z1 - w / 2, 6); B.append(C); q = 2.28 / (z1 - z0); M.fond(C, 'haut', lambda a, b, z0=z0, q=q: ((a - m) * 1.24 / w + 0.95, 0.24 + (b - z0) * q), CREUX); M.tableaux(C, CREUX); M.bande(C[1:-1], cintre(m, w + 0.6, z0, z1 - w / 2, 6)[1:-1], 0.05, 0.05, T, lambda *_: M._v(0, 1), 1.12); M.bloc(m - w / 2 - 0.25, m + w / 2 + 0.25, 0, 0.16, z0 - 0.24, z0, 'abh', T, 1.1)
        M.perce(0, L, 0, h, 0, B, T)
        for a, b in ((0, 0.95), (L - 0.95, L)):
            for i in range(14):
                z = 0.95 + i * 1.0
                if z + 0.72 < h - 0.6 and abs(z - 3.95) > 0.6 and abs(z - 10.95) > 0.6: e = 0.25 * (i % 2); M.bloc(a if a == 0 else a + e, b - e if a == 0 else b, 0, 0.09, z, z + 0.72, 'agdb', T, 1.07)

    # ------------------------------------------------------------ mur de la rue
    def mur(self, g):
        """Soubassement de 4 m sous un bandeau, balustrade de pierre au-dessus ; `porte` : portail bleu entre deux piles."""
        M, L = self.pan(g['a'], g['b']); T = M.T; M.R = self.V; p = g.get('porte'); pres = g.get('pres', [0, 0])
        # l'ombre d'une aile tombe droit sur ce mur : il est coupé là où elle s'arrête, sinon des pans entiers viraient au noir
        S = np.arange(0.1, L, 0.2); N = [M.couvert(s, 2.4) for s in S]; coupes = [float((S[i] + S[i - 1]) / 2) for i in range(1, len(S)) if N[i] != N[i - 1]]; E = sorted({0, L, *(p or ()), *(s for s in coupes if 0.8 < s < L - 0.8)})
        for a, b in [(a, b) for a, b in zip(E, E[1:]) if not (p and a == p[0])]:
            f = ('a' + 'g' * (a in (0, p and p[1])) + 'd' * (b in (L, p and p[0]))); self.assises(M, a, b) if g.get('assises', 1) else M.quad(a, b, 0.9, 3.8, 0, T, 0.97, ps=9); M.bloc(a, b, 0, 0.12, 0, 0.9, 'ah', T, 0.86); M.bloc(a, b, 0, 0.24, 3.8, 4.05, 'abhgd', T, 1.08); M.bloc(a, b, -0.3, 0.06, 4.05, 4.25, f + 'h', T, 1.0); M.bloc(a, b, -0.32, 0.12, 4.95, 5.14, f + 'bh', T, 1.1)
            if p:
                for s in (a, b):
                    if s in p: M.bloc(min(s, s + (-0.8 if s == p[0] else 0.8)), max(s, s + (-0.8 if s == p[0] else 0.8)), 0, 0.1, 0.9, 3.8, 'agd', T, 1.1); M.cote(s, -0.6, 0, 0, 5.1, 1 if s == p[0] else -1, T)
            n = max(1, round((b - a) / 3.1)); l = (b - a) / n
            for i in range(n + 1): s = min(b - 0.24, max(a + 0.24, a + l * i)); M.bloc(s - 0.24, s + 0.24, -0.3, 0.09, 4.25, 4.95, 'agd', T, 1.04)
            for i in range(n):
                m = max(2, round((l - 0.48) / 0.36)); e = (l - 0.48) / m
                for j in range(m):
                    s = a + l * i + 0.24 + e * (j + 0.5); proche = pres[0] <= s <= pres[1]; M.quad(s - 0.085, s + 0.085, 4.25, 4.95, -0.04, T, 1.03)
                    if proche: M.cote(s - 0.085, -0.2, -0.04, 4.25, 4.95, -1, T, 0.8); M.cote(s + 0.085, -0.2, -0.04, 4.25, 4.95, 1, T, 0.8); M.quad(s - 0.12, s + 0.12, 4.36, 4.6, 0.0, T, 1.1)
        if p: self.portail(M, *p)

    def assises(self, M, a, b):
        """Cinq rangs de pierres, un ton par pierre dans la couleur des sommets : de près ce mur remplit l'écran, et la pierre à image y coûtait 11 % d'une image."""
        r = np.random.RandomState(round(a * 10) + 993); h = 2.9 / 5
        for k in range(5):
            s = a - r.uniform(0, 1.0)
            while s < b - 0.01:
                e = s + r.uniform(1.1, 2.0); e = b if b - e < 0.4 else e
                if e > a + 0.01: M.quad(max(a, s), min(b, e), 0.9 + k * h, 0.9 + k * h + h, 0, M.T, 0.97 + r.uniform(-0.09, 0.07))
                s = e
        # un fond 3 cm derrière : les joints décalés laissaient passer le jour en pointillé ; tiré après les pierres, il ne coûte rien là où elles le cachent
        M.quad(a, b, 0.9, 3.8, -0.03, M.T, 0.9, ps=9)

    def portail(self, M, a, b):
        """Deux vantaux pleins à tables, une claire-voie de fer au-dessus."""
        m = (a + b) / 2; d = -0.35
        for u, w in ((a, m - 0.03), (m + 0.03, b)):
            M.quad(u, w, 0.08, 2.75, d, BLEU)
            for z0, z1 in ((0.25, 1.25), (1.45, 2.6)): M.quad(u + 0.2, w - 0.2, z0, z1, d + 0.03, BLEU_CLAIR, 0.9)
            for i in range(7): s = u + (w - u) * i / 6; M.quad(s - 0.025, s + 0.025, 2.75, 4.5, d, FER)
            for z in (2.75, 3.6, 4.42): M.quad(u, w, z, z + 0.07, d + 0.01, FER)
