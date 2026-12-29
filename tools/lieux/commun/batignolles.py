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
        tp = ~ch & (X > -11.2) & (X < 8.8); bruit = np.round(16 * (0.5 * TR._nappe(r, Fe, 3.4) + 0.5 * TR._nappe(r, Fe, 0.9))) / 16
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

    def meubler_rue(self):
        self.piste(); self.pieds(); self.jardins()
        for q in self.trace_piste()[::2]: self.prendre(*q, self.tp['demi'] - 0.2)      # rien n'est posé sur la piste
        for q in self.tp.get('wallace', []): self.wallace(*q)
        for q in self.tp.get('sanisettes', []): self.sanisette(*q)
        for q in self.tp.get('domes', []): self.dome(*q)
        super().meubler_rue()
