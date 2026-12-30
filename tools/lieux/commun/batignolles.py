"""Boulevard des Batignolles (docs/details-batignolles.md) : ce que le brouillon n'a pas. Terre-plein d'enrobé sombre sous quatre rangs
d'arbres (bandes de terre aux deux rangs du bord, pieds ronds aux deux du milieu), piste cyclable à double sens, jardins clos de haies et
petit terrain au-dessus de la ligne de métro, fontaine Wallace, sanisettes, dôme de l'angle de la rue de Saint-Pétersbourg.
Constructeur `batignolles`, de ce seul lieu ; `style.terre_plein` dit où."""
import json, math, os

import numpy as np

import brouillon as B
import sol_lieu as SL
import trottoirs as TR

TERRE, CERNE, ENROBE, PISTE = (186, 170, 140), (142, 138, 128), (122, 119, 114), (98, 97, 97)
FONTE, FONTE_CLAIR, BLANC, FEUILLE = (38, 68, 56), (58, 92, 76), (222, 222, 216), (54, 68, 38)
ZINC, ZINC_CLAIR, PIERRE = (112, 120, 126), (142, 150, 154), (206, 194, 168)
BLOND, BLOND_CLAIR, MOELLON, ARDOISE, CREUX, VITRAIL = (198, 182, 148), (228, 216, 186), (160, 146, 122), (74, 80, 92), (92, 82, 68), (52, 62, 84)


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Batignolles(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Batignolles(B.Brouillon):
    def __init__(self, nom, fiche, d):
        self.tp = fiche['paquet']['style']['terre_plein']
        d = {**d, 'pelouses': [], 'fleurs': []}                                   # les jardins du terre-plein sont des massifs clos, pas des pelouses où l'on marche
        super().__init__(nom, fiche, d)

    # --------------------------------------------------------------- terre-plein
    def libre_sol(self, x, y, m=0.0):
        """Un point du terre-plein, hors chaussée."""
        return all(not self.p.lire(self.p.chaussee, x + a, y + b) for a, b in ((0, 0), (m, 0), (-m, 0), (0, m), (0, -m)))

    def trace_piste(self):
        """L'axe de la piste, un point par mètre."""
        P = self.tp['piste']; r = []
        for a, b in zip(P, P[1:]):
            n = max(1, int(math.dist(a, b)))
            r += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
        return r + [tuple(P[-1])]

    def marquer(self, a, b, demi, c=BLANC, h=0.012):
        """Trait peint sur le trottoir."""
        L = math.dist(a, b); nx, ny = -(b[1] - a[1]) / L * demi, (b[0] - a[0]) / L * demi; z = SL.SLAB_H + h
        self.F.plan([(a[0] + nx, a[1] + ny, z), (b[0] + nx, b[1] + ny, z), (b[0] - nx, b[1] - ny, z), (a[0] - nx, a[1] - ny, z)], c, (0, 0, 1))

    def piste(self):
        T = self.trace_piste(); large = self.tp['demi']; ici = [self.libre_sol(x, y, 0.3) for x, y in T]
        for e in (-1, 1):                                                          # les deux rives, d'un seul trait tant que l'axe est droit
            i = 0
            while i < len(T) - 1:
                if not (ici[i] and ici[i + 1]): i += 1; continue
                u = np.subtract(T[i + 1], T[i]); u = u / np.hypot(*u); j = i + 1
                while j + 1 < len(T) and ici[j + 1] and abs(u[0] * (T[j + 1][1] - T[j][1]) - u[1] * (T[j + 1][0] - T[j][0])) < 0.02 and j - i < 40: j += 1
                n = (-u[1] * e * large, u[0] * e * large); self.marquer((T[i][0] + n[0], T[i][1] + n[1]), (T[j][0] + n[0], T[j][1] + n[1]), 0.05); i = j
        for i in range(3, len(T) - 3, 6):
            if ici[i] and ici[i + 2]: self.marquer(T[i], T[i + 2], 0.05)

    def pieds(self):
        """Au pied des deux rangs du milieu, un disque de terre cerné de pavés."""
        z = SL.SLAB_H
        for x, y, _ in self.troncs:
            if abs(x) > 4.5 or not self.libre_sol(x, y, 1.2): continue
            for d, h, c in ((1.12, 0.008, CERNE), (0.98, 0.016, TERRE)):
                self.F.plan([(x + d * math.cos(math.pi * k / 5), y + d * math.sin(math.pi * k / 5), z + h) for k in range(10)], c, (0, 0, 1))

    def peindre_sol(self):
        super().peindre_sol(); Fe, p = self.Fe, self.p; ch = Fe.lire(p, p.chaussee); X, Y = Fe.x, Fe.y; r = np.random.RandomState(17)
        tp = ~ch & (X > -11.2) & (X < 8.8) & (Y < self.tp.get('fin', 1e9)); bruit = np.round(16 * (0.5 * TR._nappe(r, Fe, 3.4) + 0.5 * TR._nappe(r, Fe, 0.9))) / 16
        ombre = 1 + 0.10 * np.clip(Fe.ombre, 0, 1)[..., None] * np.array([1.0, 0.35, -0.9])
        Fe.rgb[tp] = (np.array(ENROBE, float) * (0.93 + 0.14 * bruit[..., None]) * ombre)[tp]; Fe.masque[tp] = (0, 0, 255, 0)
        for x0, x1, y0, y1 in self.tp['terre']:                                     # rangs du bord : bande de terre, un peu inégale
            m = tp & (X > x0) & (X < x1) & (Y > y0) & (Y < y1); Fe.rgb[m] = (np.array(TERRE, float) * (0.8 + 0.34 * bruit[..., None]) * ombre)[m]
        T = self.trace_piste(); demi = self.tp['demi']
        for a, b in zip(T, T[1:]):
            m = tp & (np.hypot(X - (a[0] + b[0]) / 2, Y - (a[1] + b[1]) / 2) < demi + 0.05); Fe.rgb[m] = (np.array(PISTE, float) * (0.97 + 0.06 * bruit[..., None]) * ombre)[m]
        for g in self.tp['jardins']:
            x0, x1, y0, y1 = g['cadre']; m = tp & (X > x0) & (X < x1) & (Y > y0) & (Y < y1); Fe.rgb[m] = np.array((78, 70, 48), float)
            if 'sol' in g:
                m = tp & (X > x0 + 0.9) & (X < x1 - 0.9) & (Y > y0 + 0.9) & (Y < y1 - 0.9); Fe.rgb[m] = (np.array(g['sol'], float) * (0.93 + 0.14 * bruit[..., None]))[m]

    # --------------------------------------------------------------- jardins
    def fourre(self, x0, x1, y0, y1, haut, pas=1.5, creux=False):
        """Arbustes : touffes en cartes de feuilles sur un fond sombre qui bouche les jours ; celles du bord suivent le bord, sans en sortir."""
        z = SL.SLAB_H; r = self.H.r; self.F.bloc(x0 + 0.22, y0 + 0.22, x1 - 0.22, y1 - 0.22, z, z + haut * 0.72, FEUILLE, 'hsnoe')
        def touffe(x, y, a, l, h, i):
            self.H.essence = ([(0.74, 0.86, 0.66), (0.9, 0.98, 0.62), (0.62, 0.78, 0.6)][i % 3], (x, y), 1.0, 1.0); self.H.carte((x, y, z + h * 0.47), (math.cos(a), math.sin(a), 0.0), (0.0, 0.0, 1.0), l, h)
        for k, (a, b) in enumerate((((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0)))):
            L = math.dist(a, b); n = max(1, round(L / 1.5)); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            if L < 1.2: continue
            for i in range(n): m = (i + 0.5) * L / n; touffe(a[0] + u[0] * m - u[1] * 0.16, a[1] + u[1] * m + u[0] * 0.16, math.atan2(u[1], u[0]) + 0.12 * (r.rand() - 0.5), L / n * 1.12, haut * (1.05 + 0.2 * r.rand()), i + k)
        nx, ny = max(1, round((x1 - x0 - 0.6) / pas)), max(1, round((y1 - y0 - 0.6) / pas))
        if creux or min(x1 - x0, y1 - y0) < 1.2: self.H.essence = None; return
        for i in range(nx):
            for j in range(ny):
                touffe(x0 + 0.5 + (i + 0.3 + 0.4 * r.rand()) * (x1 - x0 - 1) / nx, y0 + 0.5 + (j + 0.3 + 0.4 * r.rand()) * (y1 - y0 - 1) / ny, r.rand() * math.pi, 2.1, haut * (1.1 + 0.45 * r.rand()), i + 2 * j)
        self.H.essence = None

    def garees(self):
        """Comme sur la vue aérienne : le long du terre-plein, des deux côtés, dans le sens de la file ; rien devant les façades."""
        L = []
        for x, cap in ((-self.tp['garees'][0], -math.pi / 2), (self.tp['garees'][1], math.pi / 2)):
            for y in np.arange(12.0, self.tp['garees'][2], 7.4):
                k = 1 if cap > 0 else -1; q = -1 if x < 0 else 1
                if y > 304 and x < 0: continue                                     # là, la piste prend la place des voitures
                if all(self.p.lire(self.p.chaussee, x + q * 0.6, y + e) for e in (-2.3, 0, 2.3, 5.0 * k)) and self.p.lire(~self.p.chaussee, x - q * 1.9, y) and all(math.dist((x, y), m) > 9 for m in self.passages): L.append((x, y, cap))
        return [[round(x, 2), round(y, 2), round(h, 4), i % 2, B.GARE[i * 5 % len(B.GARE)]] for i, (x, y, h) in enumerate(L)]

    def haie_close(self, x0, x1, y0, y1):
        self.fourre(x0, x1, y0, y1, 0.85, 1.15); self.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-haie', 0.9)

    def jardins(self):
        for g in self.tp['jardins']:
            x0, x1, y0, y1 = g['cadre']; e = 0.8; z = SL.SLAB_H
            self.prendre((x0 + x1) / 2, (y0 + y1) / 2, 0.1)
            for y in np.arange(y0 + 2, y1 - 1, 3.0):
                for x in (x0 + 2, (x0 + x1) / 2, x1 - 2): self.prendre(x, y, 2.4)
            if g['genre'] == 'massif':
                self.fourre(x0, x1, y0, y1, 1.25); self.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-haie', 1.1); continue
            if g['genre'] == 'grille':                                             # l'aération du métro au milieu de sa haie
                self.fourre(x0, x1, y0, y1, 0.85, creux=True); self.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-haie', 0.9)
                a0, a1, b0, b1 = g['dedans']; self.F.bloc(a0, b0, a1, b1, z, z + 1.02, (70, 72, 74), 'hsnoe')
                for y in np.arange(b0 + 0.5, b1 - 0.3, 0.9): self.F.plan([(a0 + 0.25, y, z + 1.04), (a1 - 0.25, y, z + 1.04), (a1 - 0.25, y + 0.42, z + 1.04), (a0 + 0.25, y + 0.42, z + 1.04)], (40, 42, 44), (0, 0, 1))
                continue
            m = (y0 + y1) / 2; o = 1.4                                               # le terrain : haie tout autour, deux entrées
            for a in ((x0, x0 + e, y0, y1), (x0 + e, x1 - e, y0, y0 + e), (x0 + e, x1 - e, y1 - e, y1), (x1 - e, x1, y0, m - o), (x1 - e, x1, m + o, y1)): self.haie_close(*a)
            X = (x0 + x1) / 2; ray = (x1 - x0) / 2 - e - 0.4; R = [(X + ray * math.cos(t), y0 + e + 0.3 + 1.4 * ray * math.sin(t)) for t in np.linspace(0, math.pi, 13)]
            for a, b in zip(R, R[1:]): self.marquer(a, b, 0.04)
            for a, b in (((x0 + e + 0.3, y0 + e + 0.3), (x1 - e - 0.3, y0 + e + 0.3)), ((x0 + e + 0.3, y0 + e + 0.3), (x0 + e + 0.3, y1 - e - 0.3)), ((x1 - e - 0.3, y0 + e + 0.3), (x1 - e - 0.3, m - o)), ((x0 + e + 0.3, y1 - e - 0.3), (x1 - e - 0.3, y1 - e - 0.3))): self.marquer(a, b, 0.04)

    # --------------------------------------------------------------- pièces
    def wallace(self, x, y):
        """Fontaine Wallace (Charles-Auguste Lebourg, 1872, domaine public) : socle à huit pans, quatre cariatides, dôme à écailles, 2,71 m."""
        F, z = self.F, SL.SLAB_H; P = lambda r0, r1, a, b, n=8, c=FONTE, d=False, rot=math.pi / 8: F.prisme(x, y, r0, r1, z + a, z + b, n, c, d, rot)
        F.plan([(x + 1.5 * math.cos(math.pi * k / 8), y + 1.5 * math.sin(math.pi * k / 8), z + 0.012) for k in range(16)], (84, 76, 64), (0, 0, 1))
        P(0.52, 0.52, 0, 0.14, d=True); P(0.44, 0.31, 0.14, 0.34); P(0.31, 0.27, 0.34, 0.95); P(0.27, 0.40, 0.95, 1.06, c=FONTE_CLAIR); P(0.40, 0.40, 1.06, 1.13, d=True)
        for i in range(4):
            a = math.pi / 4 + i * math.pi / 2; r = 0.27; u, v = x + r * math.cos(a), y + r * math.sin(a)
            for r0, r1, a0, b0, c in ((0.085, 0.06, 1.13, 1.52, FONTE), (0.06, 0.085, 1.52, 1.72, FONTE_CLAIR), (0.085, 0.03, 1.72, 1.80, FONTE), (0.045, 0.055, 1.80, 1.88, FONTE_CLAIR), (0.055, 0.02, 1.88, 1.96, FONTE)): F.prisme(u, v, r0, r1, z + a0, z + b0, 6, c, rot=a)
            for e in (-1, 1): F.prisme(u + 0.09 * math.cos(a + e * 1.4), v + 0.09 * math.sin(a + e * 1.4), 0.022, 0.03, z + 1.68, z + 1.97, 4, FONTE, rot=a)
        P(0.33, 0.42, 1.96, 2.04, c=FONTE_CLAIR); P(0.42, 0.40, 2.04, 2.12)
        for r0, r1, a, b in ((0.40, 0.36, 2.12, 2.26), (0.36, 0.25, 2.26, 2.42), (0.25, 0.10, 2.42, 2.53)): P(r0, r1, a, b, 12, FONTE if a != 2.26 else FONTE_CLAIR)
        P(0.07, 0.09, 2.53, 2.58, 6); P(0.09, 0.0, 2.58, 2.74, 6, FONTE_CLAIR); self.solide(x, y, 0.46, 0.46, 'zone-statue', 2.7); self.prendre(x, y, 1.5); self.ombre(x, y, 0.35, 0.35, 2.6, 0.6)

    def sanisette(self, x, y):
        """Sanitaire public : pavillon ovale gris-vert, bandeau clair, porte sombre."""
        F, z = self.F, SL.SLAB_H; a, b, n = 1.05, 1.75, 16; Q = lambda k, r=1.0, h=0.0: (x + a * r * math.cos(2 * math.pi * k / n), y + b * r * math.sin(2 * math.pi * k / n), z + h)
        for k in range(n):
            t = 2 * math.pi * (k + 0.5) / n; v = (math.cos(t), math.sin(t), 0)
            for h0, h1, r, c in ((0, 0.12, 1.0, (70, 74, 72)), (0.12, 2.35, 0.98, (58, 62, 62) if k in (0, 15) else (126, 134, 128) if k % 2 else (118, 127, 121)), (2.35, 2.62, 1.05, (168, 172, 166))): F.plan([Q(k, r, h0), Q(k + 1, r, h0), Q(k + 1, r, h1), Q(k, r, h1)], c, v)
            F.plan([Q(k, 1.05, 2.62), Q(k + 1, 1.05, 2.62), (x, y, z + 2.86)], (150, 156, 152), (0, 0, 1))
        self.solide(x, y, a, b, 'zone-kiosque', 2.7); self.prendre(x, y, 2.0); self.ombre(x, y, a, b, 2.6, 0.7)

    def dome(self, x, y, z, ray):
        """Dôme de zinc sur l'angle arrondi : tambour de pierre, côtes, lanternon."""
        V = self.V; n = 16; V.prisme(x, y, ray, ray, z - 0.4, z + 1.7, n, PIERRE); V.prisme(x, y, ray + 0.28, ray + 0.28, z + 1.7, z + 1.95, n, (222, 212, 188), True)
        L = [(ray * math.cos(t) ** 0.8, z + 1.95 + ray * 1.15 * math.sin(t)) for t in (0, 0.35, 0.7, 1.02, 1.3)]
        for i, ((r0, a), (r1, b)) in enumerate(zip(L, L[1:])): V.prisme(x, y, r0, r1, a, b, n, ZINC if i % 2 else ZINC_CLAIR)
        r, h = L[-1]; V.prisme(x, y, r, r * 0.8, h, h + 0.9, 8, PIERRE); V.prisme(x, y, r * 1.1, 0.05, h + 0.9, h + 2.0, 8, ZINC); V.prisme(x, y, 0.05, 0.0, h + 2.0, h + 3.1, 5, (90, 92, 92))

    # --------------------------------------------------------------- temple
    def volume_nu(self, v):
        """Le temple sort des rangées ; ici son ombre, `temple` le dessine."""
        if v['genre'] != 'temple': return super().volume_nu(v)
        x, y0, y1, fond = v['nef']; h = v['gouttiere']
        for a, b, c, e in ((x, y0, x + fond, y1),): self.O.boite(a, b, c, e, 0, h + 3)
        self.ombre_poly([(x, y0), (x + fond, y0), (x + fond, y1), (x, y1)], h + 3); tx, ty, r, ht, _ = v['tour']; self.O.boite(tx - r, ty - r, tx + r, ty + r, 0, ht + 4)

    def temple(self, v):
        """Temple des Batignolles (Félix Paumier, 1898, domaine public) : façade romane de pierre à deux niveaux, portail à voussures sous un
        gâble, triplet d'arcs au-dessus, pignon ; clocher carré engagé à droite, flèche d'ardoise ; nef et transept d'ardoise."""
        V = self.V; x, y0, y1, fond = v['nef']; g = v['gouttiere']; m = (y0 + y1) / 2; l = (y1 - y0) / 2; f = g + l * 1.05; N = (-1, 0, 0)
        def face(P, c, d=0.0, k=1.0): V.plan([(x - d, a, z) for a, z in P], c, N, k)
        def boite(a, b, z0, z1, d, c, faces='osnh', ici=x): V.bloc(ici - d, a, ici + 0.1, b, z0, z1, c, faces)
        def arc(c, z, ray, n=10): return [(c - ray * math.cos(math.pi * i / n), z + ray * math.sin(math.pi * i / n)) for i in range(n + 1)]
        def baie(c, bas, nais, ray, col, d): A = arc(c, nais, ray); face([(c - ray, bas), *A, (c + ray, bas)][::-1], col, d)
        def archivolte(c, nais, r0, r1, col, d):
            A, B = arc(c, nais, r0), arc(c, nais, r1)
            for i in range(len(A) - 1):
                face([B[i], A[i], A[i + 1], B[i + 1]], col if i % 2 else BLOND, d); V.plan([(x - d, *B[i]), (x - d, *B[i + 1]), (x, *B[i + 1]), (x, *B[i])], BLOND_CLAIR, (0, B[i][0] - c, B[i][1] - nais + 0.01), 0.9)
        face([(y0, 0), (y0, g), (m, f), (y1, g), (y1, 0)], BLOND)
        for i in range(1, int(g / 0.55)): face([(y0, i * 0.55), (y0, i * 0.55 + 0.05), (y1, i * 0.55 + 0.05), (y1, i * 0.55)], (162, 146, 114), 0.015)
        for a, b in ((y0, y0 + 0.9), (y1 - 0.9, y1)): boite(a, b, 0, g - 0.2, 0.35, BLOND_CLAIR)          # contreforts d'angle
        boite(y0, y1, 0, 0.8, 0.16, MOELLON); boite(y0 + 0.9, y1 - 0.9, 6.35, 6.65, 0.28, BLOND_CLAIR, 'ohsn')
        for i in range(9): c = y0 + 1.5 + i * (y1 - y0 - 3.0) / 8; boite(c - 0.12, c + 0.12, 6.08, 6.35, 0.2, BLOND)      # modillons de la frise
        for k, (r, d, c) in enumerate(((2.05, 0.62, BLOND_CLAIR), (1.7, 0.46, BLOND), (1.38, 0.3, BLOND_CLAIR))):       # portail : trois voussures en retrait sur leurs colonnettes
            archivolte(m, 2.9, r - 0.3, r, c, d)
            for e in (-1, 1):
                a = m + e * (r - 0.15); V.prisme(x - d + 0.12, a, 0.12, 0.12, 0.55, 2.62, 6, c); boite(a - 0.17, a + 0.17, 2.62, 2.9, d, BLOND_CLAIR); boite(a - 0.17, a + 0.17, 0.1, 0.55, d, MOELLON)
        baie(m, 0.1, 2.9, 1.1, CREUX, 0.03); face([(m - 1.0, 2.86), (m - 1.0, 0.15), (m + 1.0, 0.15), (m + 1.0, 2.86)][::-1], (84, 52, 34), 0.05)
        for y in (m - 0.5, m + 0.5):
            for z in (0.4, 1.65): face([(y - 0.36, z), (y - 0.36, z + 1.05), (y + 0.36, z + 1.05), (y + 0.36, z)], (104, 66, 42), 0.07)
        face([(m - 0.02, 0.15), (m - 0.02, 2.86), (m + 0.02, 2.86), (m + 0.02, 0.15)], (40, 26, 20), 0.08)
        for e in (-1, 1):                                                          # le gâble du portail
            P = [(m + e * 2.5, 4.35), (m, 6.3), (m, 5.98), (m + e * 2.5, 4.03)]; face(P, BLOND_CLAIR, 0.7); V.plan([(x - 0.7, *P[0]), (x - 0.7, *P[1]), (x, *P[1]), (x, *P[0])], ARDOISE, (0, e * 0.6, 0.8))
        for i in range(3): boite(m - 1.7 - 0.3 * (2 - i), m + 1.7 + 0.3 * (2 - i), 0, 0.14 * (i + 1), 1.15 - 0.3 * i, (190, 184, 172))
        for c, bas, nais in ((m - 1.75, 7.2, 9.2), (m, 7.2, 10.0), (m + 1.75, 7.2, 9.2)):         # le triplet
            baie(c, bas, nais, 0.62, VITRAIL, 0.04); archivolte(c, nais, 0.62, 0.92, BLOND_CLAIR, 0.22)
            for e in (-1, 1): V.prisme(x - 0.1, c + e * 0.77, 0.1, 0.1, bas, nais, 6, BLOND_CLAIR)
            for z in np.arange(bas + 0.5, nais, 0.5): face([(c - 0.6, z), (c - 0.6, z + 0.04), (c + 0.6, z + 0.04), (c + 0.6, z)], (120, 118, 116), 0.06)
        boite(m - 2.9, m + 2.9, 6.95, 7.2, 0.3, BLOND_CLAIR)
        for e, y in ((1, y0 + 2.1), (1, y1 - 2.1)): baie(y, 2.2, 4.0, 0.42, VITRAIL, 0.04); archivolte(y, 4.0, 0.42, 0.66, BLOND_CLAIR, 0.16)
        n = 7
        for e in (-1, 1):                                                          # rampants du pignon : arcature lombarde et corniche
            P = lambda t, h: (m + e * l * (1 - t), g + (f - g) * t + h); face([P(0, 0.25), P(1, 0.25), P(1, -0.12), P(0, -0.12)], BLOND_CLAIR, 0.3); V.plan([(x - 0.3, *P(0, 0.25)), (x - 0.3, *P(1, 0.25)), (x + 0.4, *P(1, 0.25)), (x + 0.4, *P(0, 0.25))], BLOND_CLAIR, (0, e * 0.7, 0.7))
            for i in range(1, n): a, z = P(i / n, -0.5); boite(a - 0.13, a + 0.13, z, z + 0.45, 0.2, BLOND)
        F = f + 0.25; self.V.bloc(x - 0.14, m - 0.09, x + 0.04, m + 0.09, F - 0.1, F + 1.5, BLOND_CLAIR, 'oesnh'); self.V.bloc(x - 0.13, m - 0.45, x + 0.03, m + 0.45, F + 0.8, F + 0.98, BLOND_CLAIR, 'oesnh')
        xf = x + fond                                                              # la nef : murs de moellon, deux versants, le transept
        for y, e in ((y0, -1), (y1, 1)):
            V.plan([(x, y, 0), (xf, y, 0), (xf, y, g), (x, y, g)], MOELLON, (0, e, 0)); V.plan([(x, y, g), (xf, y, g), (xf, m, f), (x, m, f)], ARDOISE, (0, e * 0.7, 0.7))
            for i in range(4): c = x + 3.2 + i * 4.2; V.plan([(c - 0.55, y + e * 0.03, 3.6), (c + 0.55, y + e * 0.03, 3.6), (c + 0.55, y + e * 0.03, 6.6), (c, y + e * 0.03, 7.3), (c - 0.55, y + e * 0.03, 6.6)], VITRAIL, (0, e, 0))
        self.fleche(v)
        for a0, b0, c0, e0, h in v.get('annexes', []):                              # la sacristie basse, à droite du clocher
            V.bloc(a0, b0, c0, e0, 0, h, BLOND, 'osnh'); boite(b0 - 0.05, e0, 0, 0.7, 0.12, MOELLON, ici=a0); boite(b0 - 0.05, e0, h - 0.4, h, 0.25, BLOND_CLAIR, ici=a0)
            for i in range(1, int(h / 0.55)): V.plan([(a0 - 0.015, b0, i * 0.55), (a0 - 0.015, b0, i * 0.55 + 0.05), (a0 - 0.015, e0, i * 0.55 + 0.05), (a0 - 0.015, e0, i * 0.55)], (162, 146, 114), N)
            for i in range(2):
                y = b0 + (e0 - b0) * (0.27 + 0.46 * i); k = x - a0; baie(y, 1.4 if i else 0.1, 3.0, 0.55, VITRAIL if i else (84, 52, 34), k + 0.04); archivolte(y, 3.0, 0.55, 0.85, BLOND_CLAIR, k + 0.18)

    def fleche(self, v):
        V = self.V; x, y, r, h, s = v['tour']
        V.bloc(x - r, y - r, x + r, y + r, 0, h, BLOND, 'osne')
        for i in range(2, int(h / 0.55)): V.bloc(x - r - 0.012, y - r - 0.012, x + r + 0.012, y + r + 0.012, i * 0.55, i * 0.55 + 0.05, (162, 146, 114), 'osn')
        for z, d in ((0, 0.16), (6.35, 0.14), (h * 0.62, 0.14), (h - 0.35, 0.28)): V.bloc(x - r - d, y - r - d, x + r + d, y + r + d, z, z + (0.8 if z == 0 else 0.32), MOELLON if z == 0 else BLOND_CLAIR, 'osneh')
        A = [(-math.cos(math.pi * i / 6), math.sin(math.pi * i / 6)) for i in range(7)]
        for nx, ny in ((-1, 0), (0, -1), (0, 1), (1, 0)):                            # l'étage des cloches : baies jumelles à abat-sons
            P = lambda t, z, d=0.03: (x + nx * (r + d) - ny * t, y + ny * (r + d) + nx * t, z); b = h * 0.62 + 0.9; q = h - 1.75
            for t in (-0.72, 0.72):
                V.plan([P(t - 0.5, b), *[P(t + 0.5 * a, q + 0.5 * c) for a, c in A], P(t + 0.5, b)], CREUX, (nx, ny, 0), 0.8)
                for z in np.arange(b + 0.3, q, 0.55): V.plan([P(t - 0.48, z, 0.16), P(t + 0.48, z, 0.16), P(t + 0.48, z + 0.24, 0.05), P(t - 0.48, z + 0.24, 0.05)], (130, 122, 108), (nx * 0.7, ny * 0.7, 0.7))
            for t in (-0.05, 0.05): V.plan([P(t - 0.1, b, 0.1), P(t + 0.1, b, 0.1), P(t + 0.1, q, 0.1), P(t - 0.1, q, 0.1)], BLOND_CLAIR, (nx, ny, 0))
            if nx < 0:
                for z in (2.4, 8.2): V.plan([P(-0.28, z), P(-0.28, z + 1.6), P(0, z + 1.95), P(0.28, z + 1.6), P(0.28, z)], VITRAIL, (nx, ny, 0))
            V.plan([P(-1.0, h, 0.1), P(1.0, h, 0.1), P(0, h + 2.0, 0.1)], BLOND_CLAIR, (nx, ny, 0)); V.plan([P(-1.0, h, 0.12), P(0, h + 2.0, 0.12), P(0, h + 2.0, -1.2), P(-1.0, h, -0.4)], ARDOISE, (-nx * 0 + ny * 0.7, -nx * 0.7, 0.7)); V.plan([P(1.0, h, 0.12), P(0, h + 2.0, 0.12), P(0, h + 2.0, -1.2), P(1.0, h, -0.4)], ARDOISE, (-ny * 0.7, nx * 0.7, 0.7))
        R = r * 1.41; V.prisme(x, y, R, R * 0.62, h, h + 1.6, 4, ARDOISE, rot=math.pi / 4); V.prisme(x, y, r * 0.98, 0.06, h + 1.0, h + s, 8, ARDOISE, rot=math.pi / 8)
        V.prisme(x, y, 0.05, 0.03, h + s, h + s + 1.5, 4, (60, 60, 60)); V.bloc(x - 0.04, y - 0.4, x + 0.04, y + 0.4, h + s + 0.8, h + s + 0.9, (60, 60, 60), 'osneh')

    def meubler_rue(self):
        for v in self.st.get('volumes', []):
            if v['genre'] == 'temple': self.temple(v)
        self.piste(); self.pieds(); self.jardins()
        for q in self.trace_piste()[::2]: self.prendre(*q, self.tp['demi'] - 0.2)      # rien n'est posé sur la piste
        for q in self.tp.get('wallace', []): self.wallace(*q)
        for q in self.tp.get('sanisettes', []): self.sanisette(*q)
        for q in self.tp.get('domes', []): self.dome(*q)
        super().meubler_rue()
