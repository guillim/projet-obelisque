"""T826, `notredame` : le square Jean-XXIII. Pelouse centrale bordée de fer, sa ceinture de massifs, allées de stabilisé, grilles et haie du chevet, pelouses du flanc sud,
et la fontaine de la Vierge (1845). Plan : OpenStreetMap ; pelouse, massifs et hauteurs mesurés sur six panoramas libres de mai 2016. Tout est en mètres du jeu."""
import math

import numpy as np
from PIL import Image

from repere import Repere
from sol_jardin import GRAIN_SABLE
from zones_outils import Maille

# contour extérieur de la margelle (OSM) ; pelouse aux coins coupés, d'après les panoramas, pris depuis l'allée
MARGELLE = [(2620, -329), (2619, -324), (2624, -321), (2629, -323), (2629, -329), (2624, -332)]
PELOUSE = [(2613.5, -334.5), (2634.0, -334.5), (2636.0, -332.5), (2636.0, -319.8), (2634.0, -317.8), (2613.5, -317.8), (2611.5, -319.8), (2611.5, -332.5)]
FONTAINE = (2624.0, -326.5)
# grille du jardin privé du chevet, puis au sud le long de la promenade ; grille du nord, ouverte à la porte (2593 ; -302)
CHEVET, FLANC, NORD = ((2587.1, -302.0), (2587.1, -382.9)), ((2587.1, -382.9), (2444.0, -382.9)), ((2597.2, -301.2), (2640.0, -301.2))
# bancs à dossier [x, y, cap], sous les rangs de tilleuls taillés : places à l'estime entre les troncs, d'après les mêmes vues
BANCS = [(2608.0, -311.7, -90), (2615.4, -311.7, -90), (2630.5, -311.7, -90), (2609.0, -340.9, 90), (2616.7, -340.9, 90), (2631.7, -340.9, 90), (2613.2, -350.0, 90), (2628.4, -350.0, 90), (2614.2, -367.6, 90)]
SABLE, HERBE, TERRE, VASE = (206, 190, 154), (152, 172, 92), (124, 98, 70), (150, 152, 116)
PIERRE, CLAIRE, SOMBRE, CREUX, STATUE = (180, 174, 156), (200, 194, 176), (146, 140, 124), (92, 88, 78), (158, 152, 136)
BASSE, HAUTE, PAS_FER, L_FER, H_FER = 0.5, 1.5, 1.12, 64, 64


def recul(c, d):
    """Contour convexe, tourné dans le sens direct, rentré de `d` mètres."""
    r = []
    for a, b, e in zip(c[-1:] + c[:-1], c, c[1:] + c[:1]):
        n = lambda p, q: (-(q[1] - p[1]) / math.dist(p, q), (q[0] - p[0]) / math.dist(p, q)); u, v = n(a, b), n(b, e); k = d / (1 + u[0] * v[0] + u[1] * v[1]); r.append((b[0] + k * (u[0] + v[0]), b[1] + k * (u[1] + v[1])))
    return r


def feuille():
    """Barreaux de fer à pointe, huit au pas de 14 cm, deux lisses ; la même feuille sert à la clôture basse et à la grille."""
    K = 8; n = L_FER * K; x = np.abs((np.arange(n) + 0.5) % (n / 8) - n / 16) / K; y = (np.arange(n)[:, None] + 0.5) / K
    demi = np.where(y < 1, 0, np.where(y < 8, (y - 1) * 0.34, np.where(y < 10, 1.9, 1.05))); a = (x < demi) | (np.abs(y - 15) < 1.2) | (np.abs(y - 57) < 1.2)
    A = a.astype(float).reshape(H_FER, K, L_FER, K).mean((1, 3)); f = np.zeros((H_FER, L_FER, 4)); f[..., :3] = (34, 40, 36); f[..., 3] = A * 255; return np.round(f).astype(np.uint8).tobytes()


class Square:
    def __init__(self, B, buis): self.B, self.buis, self.l, self.fer = B, buis, B.rl.lieu, Maille({'position': 3, 'normal': 3, 'uv': 2}); self.R = Repere(B.V, *self.l(0, 0), -B.rl.a)

    # ------------------------------------------------------------ clôtures et massifs
    def cloture(self, a, b, h, plein=True):
        """Un pan de grille, vu des deux côtés, et son solide."""
        p, q = self.l(*a), self.l(*b); L = math.dist(p, q); n = ((q[1] - p[1]) / L, (p[0] - q[0]) / L)
        for s in (1, -1): self.fer.face([(*p, 0.0), (*q, 0.0), (*q, h), (*p, h)], (n[0] * s, n[1] * s, 0), uv=[(0, 1), (L / PAS_FER, 1), (L / PAS_FER, 0), (0, 0)])
        if plein: self.B.solide((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, L / 2 + 0.04, 0.06, 'zone-grille', h, (q[0] - p[0]) / L, (q[1] - p[1]) / L)

    def massifs(self):
        """Ceinture plantée, un mètre d'herbe derrière la clôture : touffes de hauteurs inégales, quelques-unes en fleurs, une trouée de loin en loin."""
        r = np.random.RandomState(1845); dehors, dedans_, axe = recul(PELOUSE, 1.05), recul(PELOUSE, 1.95), recul(PELOUSE, 1.5)
        for i in range(len(axe)):
            j = (i + 1) % len(axe); n = max(1, round(math.dist(axe[i], axe[j]) / 1.35)); P = lambda c, t: (c[i][0] + (c[j][0] - c[i][0]) * t, c[i][1] + (c[j][1] - c[i][1]) * t); v = ((dehors[i][0] + dehors[j][0] - dedans_[i][0] - dedans_[j][0]) / 2, (dehors[i][1] + dehors[j][1] - dedans_[i][1] - dedans_[j][1]) / 2); m = math.hypot(*v); v = (v[0] / m, v[1] / m)
            for k in range(n):
                if r.rand() < 0.1: continue
                a, b = k / n, (k + 1) / n; h = r.uniform(0.32, 0.72); e = r.uniform(0.12, 0.3); ton = r.uniform(0.62, 0.92); t = [(1, 1, 1), (1.12, 1.0, 0.7), (0.86, 1.0, 1.1), (2.1, 0.78, 0.55), (1.9, 1.35, 0.6)][r.choice(5, p=[0.34, 0.24, 0.18, 0.14, 0.10])]
                A, C, D, F = P(dehors, a), P(dehors, b), P(dedans_, b), P(dedans_, a); g = lambda p, z: (p[0] + (P(axe, (a + b) / 2)[0] - p[0]) * e * 1.6, p[1] + (P(axe, (a + b) / 2)[1] - p[1]) * e * 1.6, z); s = [g(A, h), g(C, h * r.uniform(0.8, 1.1)), g(D, h), g(F, h * r.uniform(0.8, 1.1))]; w = math.dist(A, C)
                self.buis.pan(s, [(0, 0), (w, 0), (w, 0.9), (0, 0.9)], [ton] * 4, (0, 0, 1), t)
                for p, q, u, z, vers in ((A, C, s[1], s[0], v), (D, F, s[3], s[2], (-v[0], -v[1])), (F, A, s[0], s[3], (A[1] - C[1], C[0] - A[0])), (C, D, s[2], s[1], (C[1] - A[1], A[0] - C[0]))):
                    L = math.dist(p, q); self.buis.pan([(*p, 0.0), (*q, 0.0), u, z], [(0, 0), (L, 0), (L, h), (0, h)], [0.3 * ton, 0.3 * ton, 0.75 * ton, 0.75 * ton], (*vers, 0), t)

    def poser(self):
        B = self.B
        for a, b in zip(PELOUSE, PELOUSE[1:] + PELOUSE[:1]):
            self.cloture(a, b, BASSE); L = math.dist(a, b); n = ((b[1] - a[1]) / L, (a[0] - b[0]) / L)
            # bordure de pierre au pied : elle cache le bord flou du sol peint
            o, i = [(x + n[0] * 0.09, y + n[1] * 0.09) for x, y in (a, b)], [(x - n[0] * 0.09, y - n[1] * 0.09) for x, y in (a, b)]
            self.R.plan([(*o[0], 0.09), (*o[1], 0.09), (*i[1], 0.09), (*i[0], 0.09)], CLAIRE, (0, 0, 1)); self.R.plan([(*o[0], 0), (*o[1], 0), (*o[1], 0.09), (*o[0], 0.09)], PIERRE, (*n, 0))
        # T261 : les promeneurs n'y marchent pas, le joueur non plus, la clôture l'arrête
        B.vertes = [*(getattr(B, 'vertes', None) or []), [self.l(*p) for p in recul(PELOUSE, -0.1)]]
        self.massifs(); self.cloture(*CHEVET, HAUTE); self.cloture(*FLANC, HAUTE); self.cloture(*NORD, HAUTE)
        (x, y1), (_, y0) = CHEVET; self.buis.haie((x - 1.1, y0 + 0.2, x - 0.2, y1), 'e', 4.0, 1.7)
        self.fontaine()

    def bords(self):
        """Les grilles qui ferment l'aire, normale vers la promenade : ni potelet ni barrière devant elles."""
        r = []
        for a, b in (CHEVET, FLANC[::-1]):
            p, q = self.l(*a), self.l(*b); L = math.dist(p, q); n = ((q[1] - p[1]) / L, (p[0] - q[0]) / L); m = self.l((a[0] + b[0]) / 2 + (1 if a == CHEVET[0] else 0), (a[1] + b[1]) / 2 - (0 if a == CHEVET[0] else 1)); s = 1 if (m[0] - (p[0] + q[0]) / 2) * n[0] + (m[1] - (p[1] + q[1]) / 2) * n[1] > 0 else -1
            r.append((*p, *q, n[0] * s, n[1] * s))
        return r

    # ------------------------------------------------------------ fontaine
    def fontaine(self):
        """Deux bassins, un piédestal triangulaire à arcatures et trois anges, trois faisceaux de colonnettes ouverts autour de la Vierge, trois gâbles et une flèche à crochets."""
        B, cx, cy = self.B, *FONTAINE; EA = B.EA; m = [self.l(*p) for p in recul(MARGELLE[::-1] if aire(MARGELLE) < 0 else MARGELLE, 0.42)]
        ext, _ = EA.bassin(m, 0.52, 0.35, 0.16); EA.clore(ext, 0.52, 1.2); B.ombre_poly(ext, 0.5)
        dix = [self.l(cx + 2.55 * math.cos(math.pi * i / 6), cy + 2.55 * math.sin(math.pi * i / 6)) for i in range(12)]; EA.bassin(dix, 0.95, 0.22, 0.14)
        R = Repere(B.V, *self.l(cx, cy), math.pi / 2 - B.rl.a); A = [2 * math.pi * k / 3 for k in range(3)]

        def coins(ro, c): return [(ro * math.cos(a) - s * c * math.sin(a), ro * math.sin(a) + s * c * math.cos(a)) for a in A for s in (-1, 1)]
        def etage(r0, z0, r1, z1, c, k=1.0):
            P, Q = coins(*r0), coins(*r1)
            for i in range(6): j = (i + 1) % 6; R.plan([(*P[i], z0), (*P[j], z0), (*Q[j], z1), (*Q[i], z1)], c, (P[i][0] + P[j][0], P[i][1] + P[j][1], 0.0 if abs(r0[0] - r1[0]) < 0.02 else (r0[0] - r1[0]) / (z1 - z0 + 0.01) * 2), k)
        def dalle(r, z, c, s=1): P = [(*p, z) for p in coins(*r)]; R.plan(P, c, (0, 0, s))
        # piédestal : socle, dé lisse, moulure, corps à arcatures, frise, corniche
        for e in (((1.72, .42), 0.6, (1.72, .42), 1.25, PIERRE), ((1.72, .42), 1.25, (1.5, .38), 1.4, CLAIRE), ((1.5, .38), 1.4, (1.5, .38), 2.2, PIERRE), ((1.6, .4), 2.2, (1.42, .36), 2.36, CLAIRE), ((1.38, .34), 2.36, (1.38, .34), 3.95, PIERRE), ((1.38, .34), 3.95, (1.6, .4), 4.2, SOMBRE),
                  ((1.6, .4), 4.2, (1.66, .42), 4.42, CLAIRE), ((1.66, .42), 4.42, (1.2, .32), 4.66, CLAIRE), ((1.2, .32), 4.66, (1.2, .32), 5.5, PIERRE), ((1.28, .34), 5.5, (1.28, .34), 5.62, CLAIRE)): etage(*e)
        dalle((1.6, .4), 2.2, SOMBRE, -1); dalle((1.28, .34), 5.62, CLAIRE); dalle((1.28, .34), 5.5, SOMBRE, -1)
        for k in range(3):
            am = A[k] + math.pi / 3; n, t = (math.cos(am), math.sin(am)), (-math.sin(am), math.cos(am)); F = lambda s, d, z: (d * n[0] + s * t[0], d * n[1] + s * t[1], z); ap = lambda ro, c: ro / 2 + c * math.sin(math.pi / 3)
            d = ap(1.38, .34)
            # deux lancettes aveugles, leurs colonnettes et leur archivolte ; dessous, la frise en dents ; plus haut, le garde-corps à jours
            for s in (-0.46, 0.46):
                w = 0.36; O = [(s - w, 2.5), (s + w, 2.5), (s + w, 3.3), (s + w * 0.62, 3.62), (s, 3.84), (s - w * 0.62, 3.62), (s - w, 3.3)]
                R.plan([F(u, d + 0.012, z) for u, z in O], CREUX, (*n, 0))
                for (u, z), (u1, z1) in zip(O[2:], O[3:]): R.plan([F(u, d + 0.09, z), F(u1, d + 0.09, z1), F(s + (u1 - s) * 1.22, d + 0.09, z1 + 0.05), F(s + (u - s) * 1.22, d + 0.09, z + 0.05)], CLAIRE, (*n, 0)); R.plan([F(u, d + 0.012, z), F(u1, d + 0.012, z1), F(u1, d + 0.09, z1), F(u, d + 0.09, z)], SOMBRE, (*n, -1))
            for s in (-0.88, 0.0, 0.88): c = F(s, d + 0.05, 0); R.prisme(c[0], c[1], 0.07, 0.07, 2.45, 3.32, 4, CLAIRE, rot=am + math.pi / 4)
            d = ap(1.2, .32)
            for s in (-0.6, -0.2, 0.2, 0.6): R.plan([F(s + u, d + 0.012, z) for u, z in ((-0.13, 4.8), (0.13, 4.8), (0.13, 5.18), (0, 5.36), (-0.13, 5.18))], CREUX, (*n, 0))
            self.ange(R, A[k]); self.travee(R, F, ap(1.16, .2))
            # faisceau : un fût, deux colonnettes ; base et chapiteau évasés
            c, s = math.cos(A[k]), math.sin(A[k]); x, y = 0.98 * c, 0.98 * s
            R.prisme(x, y, 0.19, 0.19, 5.62, 8.55, 6, PIERRE, rot=A[k])
            for q in (-1, 1): R.prisme(x + 0.1 * c - q * 0.2 * s, y + 0.1 * s + q * 0.2 * c, 0.08, 0.08, 5.62, 8.55, 4, CLAIRE, rot=A[k])
            R.prisme(x, y, 0.36, 0.3, 5.62, 5.85, 6, CLAIRE, rot=A[k]); R.prisme(x, y, 0.27, 0.46, 8.5, 8.85, 6, SOMBRE, True, rot=A[k]); R.prisme(x, y, 0.46, 0.46, 8.85, 8.95, 6, CLAIRE, True, rot=A[k])
            # pinacle au-dessus du faisceau
            R.prisme(x, y, 0.29, 0.29, 8.95, 10.25, 4, PIERRE, rot=A[k]); R.prisme(x, y, 0.36, 0.36, 10.25, 10.36, 4, CLAIRE, True, rot=A[k]); R.prisme(x, y, 0.27, 0.0, 10.36, 11.55, 4, PIERRE, rot=A[k])
        # voûte vue d'en bas, toit, flèche à six pans, ses crochets et son fleuron
        dalle((1.0, .2), 9.95, SOMBRE, -1); etage((1.05, .2), 10.0, (0.62, .3), 10.75, PIERRE); R.prisme(0, 0, 0.66, 0.05, 10.55, 13.1, 6, PIERRE, rot=math.pi / 6)
        for i in range(6):
            a = math.pi / 6 + math.pi * i / 3; c, s = math.cos(a), math.sin(a)
            for z in np.arange(10.95 + 0.13 * (i % 2), 12.8, 0.33): r0 = 0.66 - 0.61 * (z - 10.55) / 2.55; q = 0.055 + 0.06 * r0; b = (r0 + q * 1.7) * c, (r0 + q * 1.7) * s, z + 0.12; [R.plan([((r0 - 0.03) * c - j * q * s, (r0 - 0.03) * s + j * q * c, z), (r0 * c, r0 * s, z + 0.2), b], CLAIRE, (-j * s + c, j * c + s, 0.2)) for j in (-1, 1)]
        R.prisme(0, 0, 0.05, 0.15, 13.0, 13.16, 4, CLAIRE); R.prisme(0, 0, 0.15, 0.0, 13.16, 13.42, 4, CLAIRE)
        # la Vierge et l'Enfant sur leur colonne
        for r0, r1, z0, z1, k, c in ((.3, .24, 5.62, 5.85, 6, CLAIRE), (.16, .16, 5.85, 6.55, 6, PIERRE), (.2, .32, 6.55, 6.8, 6, CLAIRE), (.29, .2, 6.8, 7.55, 6, STATUE), (.2, .25, 7.55, 8.0, 6, STATUE), (.25, .09, 8.0, 8.16, 6, STATUE), (.11, .13, 8.14, 8.3, 6, STATUE), (.13, .05, 8.3, 8.42, 6, STATUE), (.12, .16, 8.38, 8.5, 6, CLAIRE)): R.prisme(0, 0, r0, r1, z0, z1, k, c, True)
        R.prisme(0.2, 0.12, .1, .12, 7.6, 7.95, 5, STATUE, True); R.prisme(0.2, 0.12, .08, .06, 7.95, 8.13, 5, STATUE, True)
        for ro, h in ((1.6, 4.4), (1.15, 11.0), (0.4, 13.0)): B.ombre_poly([R.p(*p) for p in coins(ro, .3)], h)
        R.poser = B.solide; R.solide(0, 0, 1.4, 1.4, 'zone-bassin', 11.0)

    def ange(self, R, a):
        """Un archange debout sur sa console, contre l'arête du piédestal : robe, buste, tête, deux ailes repliées."""
        c, s = math.cos(a), math.sin(a); P = lambda d, u, z: (d * c - u * s, d * s + u * c, z); x, y, _ = P(1.68, 0, 0)
        for r0, r1, z0, z1, k in ((.12, .34, 1.75, 2.25, CLAIRE), (.27, .19, 2.25, 3.15, STATUE), (.19, .24, 3.15, 3.55, STATUE), (.24, .08, 3.55, 3.68, STATUE), (.1, .12, 3.66, 3.8, STATUE), (.12, .04, 3.8, 3.93, STATUE)): R.prisme(x, y, r0, r1, z0, z1, 6, k, r1 > 0.3, a)
        for q in (-1, 1): R.plan([P(1.5, q * 0.12, 3.6), P(1.5, q * 0.42, 3.75), P(1.46, q * 0.4, 3.1), P(1.46, q * 0.2, 2.5)], SOMBRE, (c, s, 0))

    def travee(self, R, F, d):
        """Une travée ouverte : arc brisé entre deux faisceaux, son gâble, un trèfle en creux ; l'épaisseur se voit d'en bas."""
        W = 0.8; arc = [(-W + 0.12, 8.95), (-0.6, 9.3), (-0.38, 9.62), (0.0, 9.88), (0.38, 9.62), (0.6, 9.3), (W - 0.12, 8.95)]; haut = [(-W, 9.3), (-0.72, 9.62), (-0.5, 10.1), (0.0, 11.0), (0.5, 10.1), (0.72, 9.62), (W, 9.3)]; n = [F(0, 1, 0)[i] for i in (0, 1)]
        for (u, z), (u1, z1), (v1, y1), (v, y) in zip(arc, arc[1:], haut[1:], haut):
            R.plan([F(u, d, z), F(u1, d, z1), F(v1, d, y1), F(v, d, y)], PIERRE, (*n, 0)); R.plan([F(u, d - 0.3, z), F(u1, d - 0.3, z1), F(v1, d - 0.3, y1), F(v, d - 0.3, y)], SOMBRE, (-n[0], -n[1], 0))
            R.plan([F(u, d, z), F(u1, d, z1), F(u1, d - 0.3, z1), F(u, d - 0.3, z)], SOMBRE, (*[-(u + u1) * (F(1, 0, 0)[i]) for i in (0, 1)], -1))
        for (v, y), (v1, y1) in zip(haut[1:-1], haut[2:-1]): s = 1 if v + v1 > 0 else -1; R.plan([F(v, d + 0.07, y), F(v1, d + 0.07, y1), F(v1, d - 0.3, y1 + 0.05), F(v, d - 0.3, y + 0.05)], CLAIRE, (*[s * F(1, 0, 0)[i] for i in (0, 1)], 0.6)); R.plan([F(v, d + 0.07, y), F(v1, d + 0.07, y1), F(v1 * 0.86, d + 0.07, y1 - 0.12), F(v * 0.86, d + 0.07, y - 0.12)], CLAIRE, (*n, 0))
        R.plan([F(0.17 * math.cos(q), d + 0.012, 10.25 + 0.17 * math.sin(q)) for q in np.arange(6) * math.pi / 3 + math.pi / 6], CREUX, (*n, 0))

    # ------------------------------------------------------------ sol
    def peindre(self, Fe, X, Y, L, p):
        """Stabilisé du square et de la promenade (supposé pour celle-ci), pelouses, terre des massifs, fond clair du bassin ; les bords francs sont sous les bordures et les grilles."""
        r = np.random.RandomState(23); net = ~L(p.bati) & ~L(p.chaussee)
        nappe = lambda m: np.asarray(Image.fromarray((r.rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255 - 0.5
        def dans(c):
            m = np.ones(X.shape, bool)
            for a, b in zip(c, c[1:] + c[:1]): m &= (b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0]) > 0
            return m
        k = 1 + 0.12 * nappe(7.0) + 0.10 * nappe(2.0); x0, y0 = CHEVET[0][0], FLANC[0][1]
        carre = (X > x0) & (Y < NORD[0][1]) & net; quai = (X > FLANC[1][0]) & (Y < y0) & net; clos = (X > FLANC[1][0]) & (X <= x0) & (Y >= y0) & (Y < CHEVET[0][1]) & net
        ombre = np.zeros(X.shape)
        for a, b, *_ in self.B.troncs: a, b = self.B.rl.jeu(a, b); ombre = np.maximum(ombre, np.clip(1 - np.hypot(X - a, Y - b) / 3.6, 0, 1))
        # feuilles et terre humide sous les tilleuls
        T = np.array(SABLE) * k[..., None] * (1 - 0.16 * ombre[..., None] * np.array([0.8, 1.0, 1.2])); V = np.array(HERBE) * (1 + 0.2 * nappe(5.0) + 0.2 * nappe(1.6))[..., None]
        def mettre(m, C, q): Fe.rgb[m] = C[m] if np.ndim(C) == 3 else C; Fe.masque[m] = (0, 0, q, 0)
        mettre(carre | quai, T, GRAIN_SABLE); mettre(clos, V, 255); c = dans(PELOUSE); mettre(c, V, 255); mettre(dans(recul(PELOUSE, 0.95)) & ~dans(recul(PELOUSE, 2.05)), np.array(TERRE) * k[..., None], GRAIN_SABLE)
        d = [self.B.rl.jeu(*q) for q in self.B.EA.bords[0]]; mettre(dans(d if aire(d) > 0 else d[::-1]), VASE, 0)

    def rendre(self, mailles, textures, mats):
        mailles.append(dict(nom='grilles', mat='z-fer', m=self.fer)); mats.append(dict(nom='z-fer', base='grille-fer', tex={'map': 'fer'})); textures.append(dict(nom='fer', l=L_FER, h=H_FER, c=4, data=feuille(), rep=1, aniso=4, srgb=1))


def aire(c): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1])) / 2
