"""Boulevard des Batignolles du métro Rome à la place Prosper-Goubaux (docs/details-villiers.md) : les voies de Saint-Lazare en contrebas
sous le boulevard (sol percé, `style.terre_plein.voies`), le lycée Chaptal, le théâtre Hébertot, le manège, l'horloge et le buste de la
place. Constructeur `villiers`, de ce seul lieu ; le terre-plein est celui de `batignolles`."""
import json, math, os

import numpy as np

import batignolles as BA
import brouillon as B
import gare as GA
import sol_lieu as SL
from notables_montmartre_sud import ACCENTS, TRAITS
from repere import Repere

PIERRE, CLAIRE, SOMBRE, JOINT = (214, 204, 182), (230, 221, 200), (182, 170, 146), (178, 166, 142)
BRIQUE, BRIQUE_R, TUILE, TUILE_C = (206, 164, 112), (180, 92, 62), (112, 78, 62), (132, 94, 74)
GLACE, GLACE_C, BOIS, FER = (70, 80, 90), (96, 110, 122), (226, 220, 206), (40, 42, 46)
CREME, CREME_C, CREME_S = (232, 219, 184), (242, 232, 204), (200, 184, 146)
BALLAST, TRAVERSE, RAIL, MEULIERE, NUIT, ACIER = (112, 100, 88), (84, 74, 66), (164, 142, 124), (146, 134, 112), (26, 27, 30), (92, 100, 104)
Z_VOIE = -6.2
PLUS = {'B': (0.68, [(0.08, 0, 0.08, 1), (0.08, 0.93, 0.46, 0.93), (0.46, 0.93, 0.54, 0.72), (0.54, 0.72, 0.42, 0.52), (0.08, 0.52, 0.42, 0.52), (0.42, 0.52, 0.6, 0.3), (0.6, 0.3, 0.46, 0.06), (0.08, 0.06, 0.46, 0.06)]),
        'F': (0.62, [(0.08, 0, 0.08, 1), (0.08, 0.93, 0.56, 0.93), (0.08, 0.52, 0.46, 0.52)]),
        'U': (0.76, [(0.08, 1, 0.08, 0.28), (0.08, 0.28, 0.24, 0.05), (0.24, 0.05, 0.5, 0.05), (0.5, 0.05, 0.66, 0.28), (0.66, 0.28, 0.66, 1)]),
        'L': (0.6, [(0.08, 0, 0.08, 1), (0.08, 0.06, 0.54, 0.06)])}      # les lettres que `TRAITS` n'a pas


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Villiers(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Mur:
    """Un front plan au nu x, tourné vers `n` (+1 : vers le 17e, -1 : vers le 8e) ; s le long du boulevard, z la hauteur, d la saillie."""
    def __init__(self, V, x, n): self.V, self.x, self.n, self.N = V, x, n, (n, 0, 0)

    def plan(self, P, c, d=0.0, k=1.0): self.V.plan([(self.x + self.n * d, s, z) for s, z in P], c, self.N, k)

    def rect(self, a, b, z0, z1, c, d=0.0, k=1.0): self.plan([(a, z0), (b, z0), (b, z1), (a, z1)], c, d, k)

    def bloc(self, a, b, z0, z1, d, c, faces='h', d0=0.0):
        """Saillie : le devant, les deux bouts et, selon `faces`, le dessus (h) et le dessous (b)."""
        x, y = self.x + self.n * d0, self.x + self.n * d; self.V.bloc(min(x, y), a, max(x, y), b, z0, z1, c, ('e' if self.n > 0 else 'o') + ('' if d - d0 < 0.2 else 'sn') + faces)      # une saillie de moins de 20 cm n'a pas de bouts

    def arc(self, c, z, r, n=8, bas=0.0): return [(c - r * math.cos(math.pi * i / n), z + (r - bas) * math.sin(math.pi * i / n)) for i in range(n + 1)]

    def baie(self, c, l, z0, z1, d=0.03, cintre=0.0, meneaux=1, imposte=True, glace=GLACE, bois=BOIS):
        """Glace et menuiserie ; `cintre` : flèche de l'arc au-dessus de z1."""
        h = l / 2; P = [(c - h, z0), *([(c - h * math.cos(math.pi * i / 6), z1 + cintre * math.sin(math.pi * i / 6)) for i in range(7)] if cintre else [(c - h, z1), (c + h, z1)]), (c + h, z0)]
        self.plan(P, glace, d); m = (z0 + z1) / 2; self.rect(c - h, c + h, m, z1, GLACE_C, d + 0.005)
        for i in range(1, meneaux + 1): s = c - h + l * i / (meneaux + 1); self.rect(s - 0.04, s + 0.04, z0, z1 + cintre * 0.8, bois, d + 0.02)
        if imposte: self.rect(c - h, c + h, z1 - 0.62, z1 - 0.54, bois, d + 0.02)
        for s in (c - h + 0.04, c + h - 0.04): self.rect(s - 0.04, s + 0.04, z0, z1, bois, d + 0.02)

    def archivolte(self, c, z, r0, r1, d, col, fleche=1.0, n=8):
        A, Q = ([(c - r * math.cos(math.pi * i / n), z + (r - r0 + r0 * fleche) * math.sin(math.pi * i / n)) for i in range(n + 1)] for r in (r0, r1))
        for i in range(n):
            self.plan([Q[i], A[i], A[i + 1], Q[i + 1]], col, d)
            if d < 0.25: continue                                                    # sous un arc à peine saillant, l'épaisseur ne se voit pas
            X, x = self.x + self.n * d, self.x
            self.V.plan([(X, *A[i]), (X, *A[i + 1]), (x, *A[i + 1]), (x, *A[i])], col, (0, c - A[i][0], z - A[i][1] - 0.01), 0.7)

    def cadre(self, c, l, z0, z1, d, col, e=0.18, linteau=0.3, appui=True):
        h = l / 2
        for s in (c - h - e, c + h): self.bloc(s, s + e, z0, z1, d, col, '')
        self.bloc(c - h - e - 0.08, c + h + e + 0.08, z1, z1 + linteau, d + 0.12, col, 'hb')
        if appui: self.bloc(c - h - e, c + h + e, z0 - 0.16, z0, d + 0.1, col, 'h')

    def mot(self, a, b, z, h, texte, d, c, e=0.15):
        """Lu de gauche à droite par qui regarde le mur : les y croissants d'un côté, décroissants de l'autre."""
        G = lambda x: PLUS[x] if x in PLUS else TRAITS[x]; L = [(0.36, []) if x == ' ' else (G(ACCENTS[x][0])[0], G(ACCENTS[x][0])[1] + ACCENTS[x][1]) if x in ACCENTS else G(x) for x in texte]; k = (b - a) / sum(w for w, _ in L); x = 0.0
        S = (lambda t: a + t) if self.n > 0 else (lambda t: b - t)
        for w, T in L:
            for x0, z0, x1, z1 in T:
                p, q = (x + x0 * k, z + z0 * h), (x + x1 * k, z + z1 * h); l = math.dist(p, q); u, v = (q[1] - p[1]) / l * e * h / 2, (p[0] - q[0]) / l * e * h / 2
                self.plan([(S(p[0] - u), p[1] - v), (S(q[0] - u), q[1] - v), (S(q[0] + u), q[1] + v), (S(p[0] + u), p[1] + v)], c, d)
            x += w * k


class Villiers(BA.Batignolles):
    def nappe(self, sol, xs, rangs, eaux): super().nappe(sol, xs, rangs, list(eaux) + [[tuple(q) for q in v['trou']] for v in self.tp['voies']])

    def hors_chaussee(self): return super().hors_chaussee() & ~self.p.masque([[tuple(q) for q in v['trou']] for v in self.tp['voies']])

    def pieds(self):
        """Les quatre rangs sont déjà dans leurs bandes de terre : un disque aux seuls arbres de la place."""
        T = self.troncs; self.troncs = [q for q in T if q[1] > 340]; super().pieds(); self.troncs = T

    def fermer_rue(self, u, w): GA.barriere(Repere(self.F, *u, math.atan2(w[1] - u[1], w[0] - u[0]), self.solide), math.dist(u, w), pas=3.3)

    def immeubles_pierre(self): super().immeubles_pierre(); self.murs_sol += [(*p, *q, (q[1] - p[1]) / math.dist(p, q), (p[0] - q[0]) / math.dist(p, q)) for v in self.tp['voies'] for p, q in v['grilles']]      # pas de barrière devant une grille

    def volume_nu(self, v):
        """Le lycée et le théâtre sortent des rangées ; ici leur ombre et leur masse, `meubler_rue` les dessine."""
        if v['genre'] not in ('chaptal', 'hebertot'): return super().volume_nu(v)
        for a, b, c, e, h in v['masses']: self.murs_sol += [(a, b, c, b, 0, -1), (c, b, c, e, 1, 0), (c, e, a, e, 0, 1), (a, e, a, b, -1, 0)]; self.O.boite(a, b, c, e, 0, h); self.ombre_poly([(a, b), (c, b), (c, e), (a, e)], h)

    def garees(self):
        L = []
        for x, y0, y1, k in self.tp['garees']:                                       # `x` : [au début, à la fin] le long d'un trottoir de biais
            x0, x1 = x if isinstance(x, list) else (x, x); a = math.atan2(x1 - x0, y1 - y0)
            for y in np.arange(y0, y1, 7.4):
                q = x0 + (x1 - x0) * (y - y0) / (y1 - y0)
                if all(self.p.lire(self.p.chaussee, q + e * math.tan(a), y + e) for e in (-2.3, 0, 2.3)) and all(math.dist((q, y), m) > 9 for m in self.passages): L.append((q, y, k * math.pi / 2 - a))
        return [[round(x, 2), round(y, 2), round(h, 4), i % 2, B.GARE[i * 5 % len(B.GARE)]] for i, (x, y, h) in enumerate(L)]

    def meubler_rue(self):
        for v in self.st.get('volumes', []): getattr(self, v['genre'], lambda v: None)(v) if v['genre'] in ('chaptal', 'hebertot') else None
        for v in self.tp['voies']: self.tranchee(v)
        self.manege(*self.tp['manege']); self.buste(*self.tp['buste']); self.horloge(*self.tp['horloge'])
        super().meubler_rue()

    # --------------------------------------------------------------- les voies de Saint-Lazare
    def tranchee(self, v):
        """La tranchée : murs de meulière, ballast, voies du relevé, deux portiques, une rame ; au bord de la rue, muret et grille à lances."""
        V, T = self.V, [tuple(q) for q in v['trou']]; n = len(T); c = (sum(q[0] for q in T) / n, sum(q[1] for q in T) / n); xa, xb = v['x']; pont = min(abs(q[0]) for q in T)
        V.plan([(x, y, Z_VOIE) for x, y in T], BALLAST, (0, 0, 1))
        for i in range(n):
            a, b = T[i], T[(i + 1) % n]; L = math.dist(a, b); N = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); k = 1 if (c[0] - a[0]) * N[0] + (c[1] - a[1]) * N[1] > 0 else -1; N = (N[0] * k, N[1] * k, 0)
            tablier = abs(a[0] - b[0]) < 0.3 and L > 10                              # sous une rue : la poutre d'acier et le noir du passage
            for z0, z1, col in ((Z_VOIE, -1.3, NUIT), (-1.3, 0.0, ACIER)) if tablier else ((Z_VOIE, -0.4, MEULIERE), (-0.4, 0.0, SOMBRE)): V.plan([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], col, N)
            if tablier:
                for j in range(1, int(L / 3.4)): t = j * 3.4 / L; p = (a[0] + N[0] * 0.05, a[1] + (b[1] - a[1]) * t); V.bloc(p[0] - 0.1, p[1] - 0.12, p[0] + 0.1, p[1] + 0.12, -1.3, 0, (70, 78, 82), 'eosn')
        for ya, yb in v['lignes']:
            l = math.hypot(xb - xa, yb - ya); u = ((xb - xa) / l, (yb - ya) / l); m = (-u[1], u[0])
            Q = lambda w0, w1, z, col: V.plan([(xa + m[0] * w0, ya + m[1] * w0, z), (xb + m[0] * w0, yb + m[1] * w0, z), (xb + m[0] * w1, yb + m[1] * w1, z), (xa + m[0] * w1, ya + m[1] * w1, z)], col, (0, 0, 1))
            Q(-1.25, 1.25, Z_VOIE + 0.05, TRAVERSE); Q(-0.78, -0.66, Z_VOIE + 0.2, RAIL); Q(0.66, 0.78, Z_VOIE + 0.2, RAIL)
            for w in (0.0,): V.plan([(xa, ya, -0.7), (xb, yb, -0.7), (xb, yb, -0.66), (xa, ya, -0.66)], FER, (m[0], m[1], 0))
        for x, y0, y1 in v['portiques']:                                             # portique de la caténaire, d'un mur à l'autre
            for y in (y0, y1): V.bloc(x - 0.16, y - 0.16, x + 0.16, y + 0.16, Z_VOIE, 1.7, ACIER, 'osneh')
            for z in (0.5, 1.4): V.bloc(x - 0.09, y0, x + 0.09, y1, z, z + 0.14, ACIER, 'oehb')
            k = max(3, int((y1 - y0) / 2.2))
            for i in range(k): a, b = y0 + (y1 - y0) * i / k, y0 + (y1 - y0) * (i + 1) / k; z0, z1 = (0.6, 1.45) if i % 2 else (1.45, 0.6); [V.plan([(x + e * 0.03, a, z0), (x + e * 0.03, b, z1), (x + e * 0.03, b, z1 + 0.1), (x + e * 0.03, a, z0 + 0.1)], ACIER, (e, 0, 0)) for e in (-1, 1)]
        for i, t0, t1 in v['rames']: self.rame(v, i, t0, t1)
        for a, b in v['grilles']: self.grille_lances(a, b)
        for z, ton, P in v.get('sols', []): V.plan([(x, y, z) for x, y in P], tuple(ton), (0, 0, 1))       # le sol des rues de côté que la vue de repli du voisin ne couvre pas

    def rame(self, v, i, t0, t1):
        """Une rame de banlieue sans marque : caisse blanche, bande de fenêtres, bas de caisse bleu."""
        V = self.V; (ya, yb), (xa, xb) = v['lignes'][i], v['x']; l = math.hypot(xb - xa, yb - ya); u = ((xb - xa) / l, (yb - ya) / l); m = (-u[1], u[0])
        P = lambda s, w, z: (xa + u[0] * s + m[0] * w, ya + u[1] * s + m[1] * w, Z_VOIE + z); a, b = t0 * l, t1 * l
        for z0, z1, c, w in ((0.45, 1.25, (44, 74, 128), 1.4), (1.25, 1.95, (226, 228, 226), 1.42), (1.95, 2.95, (40, 46, 54), 1.4), (2.95, 3.5, (226, 228, 226), 1.42)):
            for e in (-1, 1): V.plan([P(a, e * w, z0), P(b, e * w, z0), P(b, e * w, z1), P(a, e * w, z1)], c, (m[0] * e, m[1] * e, 0))
            for s, e in ((a, -1), (b, 1)): V.plan([P(s, -w, z0), P(s, w, z0), P(s, w, z1), P(s, -w, z1)], c, (u[0] * e, u[1] * e, 0))
        V.plan([P(a, -1.42, 3.5), P(b, -1.42, 3.5), P(b, 0, 3.9), P(a, 0, 3.9)], (150, 154, 156), (0, 0, 1)); V.plan([P(a, 1.42, 3.5), P(b, 1.42, 3.5), P(b, 0, 3.9), P(a, 0, 3.9)], (164, 168, 170), (0, 0, 1))
        for s in np.arange(a + 1.6, b - 1, 3.1):
            for e in (-1, 1): V.plan([P(s, e * 1.44, 0.6), P(s + 1.3, e * 1.44, 0.6), P(s + 1.3, e * 1.44, 3.0), P(s, e * 1.44, 3.0)], (196, 66, 58), (m[0] * e, m[1] * e, 0)) if int(s / 3.1) % 3 == 0 else None

    def grille_lances(self, a, b):
        F, z = self.F, SL.SLAB_H; L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); m = (-u[1], u[0]); self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.16, 'zone-grille', 2.0, *u); P = lambda s, w, h: (a[0] + u[0] * s + m[0] * w, a[1] + u[1] * s + m[1] * w, h)
        for e in (-1, 1): F.plan([P(0, e * 0.16, 0), P(L, e * 0.16, 0), P(L, e * 0.16, z + 0.55), P(0, e * 0.16, z + 0.55)], PIERRE, (m[0] * e, m[1] * e, 0))
        F.plan([P(0, -0.16, z + 0.55), P(L, -0.16, z + 0.55), P(L, 0.16, z + 0.55), P(0, 0.16, z + 0.55)], CLAIRE, (0, 0, 1))
        for h in (0.72, 1.62):
            for e in (-1, 1): F.plan([P(0, e * 0.02, z + h), P(L, e * 0.02, z + h), P(L, e * 0.02, z + h + 0.05), P(0, e * 0.02, z + h + 0.05)], FER, (m[0] * e, m[1] * e, 0))
        k = max(1, round(L / 0.42))
        for i in range(k + 1):
            s = L * i / k; w, h = (0.05, 2.0) if i % 9 == 0 else (0.018, 1.82)
            for e in (-1, 1): F.plan([P(s - w, e * 0.01, z + 0.55), P(s + w, e * 0.01, z + 0.55), P(s + w, e * 0.01, z + h), P(s - w, e * 0.01, z + h)], FER, (m[0] * e, m[1] * e, 0))

    # --------------------------------------------------------------- lycée Chaptal
    def modillons(self, M, a, b, z, d, pas=1.15):
        """La corniche : modillons sur un fond de brique rouge, larmier, chéneau."""
        M.rect(a, b, z, z + 0.42, BRIQUE_R, 0.03); n = max(2, round((b - a) / pas))
        for i in range(n): s = a + (b - a) * (i + 0.5) / n; M.bloc(s - 0.1, s + 0.1, z + 0.04, z + 0.42, d * 0.8, CLAIRE, 'b')
        M.bloc(a, b, z + 0.42, z + 0.72, d, CLAIRE, 'hb')

    def soubassement(self, M, a, b, haut=5.0):
        M.bloc(a, b, 0, 0.7, 0.12, SOMBRE)
        for i in range(2, int(haut / 0.5)): M.rect(a, b, i * 0.5, i * 0.5 + 0.035, JOINT, 0.012)
        M.bloc(a, b, haut + 0.1, haut + 0.45, 0.26, CLAIRE, 'hb')

    def chaptal(self, v):
        """Lycée Chaptal (Eugène Train, 1866-1876, domaine public) : deux ailes de pierre et de brique jaune, un pavillon à chaque angle, un avant-corps au portail."""
        V = self.V; x, (ya, a0, c0, c1, b1, yb) = v['nu'], v['coupes']; M = Mur(V, x, 1); fond = x - 8.2; g = v['gouttiere']
        for a, b in ((a0, c0), (c1, b1)): self.aile(M, a, b, g, fond)
        for a, b, vide in ((ya, a0, 0), (b1, yb, 1)): self.angle(M, a, b, v['haut_angle'], fond, vide)
        self.avant_corps(Mur(V, x + 0.18, 1), c0, c1, v['haut_centre'], fond, x)
        M.bloc(c1 + 0.35, c1 + 1.0, 1.75, 2.35, 0.06, (112, 108, 104), 'h'); M.rect(c1 + 0.4, c1 + 0.95, 1.8, 2.3, (206, 200, 190), 0.07)      # la plaque à la mémoire des élèves juifs déportés, sans texte
        F, z = self.F, SL.SLAB_H; xg = x + 0.52                                       # la grille basse au pied du mur
        for a, b in ((ya + 0.4, (c0 + c1) / 2 - 2.4), ((c0 + c1) / 2 + 2.4, yb - 0.4)):
            for h in (0.2, 0.95): F.plan([(xg, a, z + h), (xg, b, z + h), (xg, b, z + h + 0.04), (xg, a, z + h + 0.04)], FER, (1, 0, 0))
            k = round((b - a) / 0.45)
            for i in range(k + 1): s = a + (b - a) * i / k; w = 0.04 if i % 8 == 0 else 0.016; F.plan([(xg, s - w, z), (xg, s + w, z), (xg, s + w, z + 1.15), (xg, s - w, z + 1.15)], FER, (1, 0, 0))

    def aile(self, M, a, b, g, fond):
        V, x, n = self.V, M.x, 7; p = (b - a) / n
        M.rect(a, b, 0, g, PIERRE); self.soubassement(M, a, b); M.rect(a, b, 5.6, 6.6, BRIQUE, 0.02); M.bloc(a, b, 6.6, 6.78, 0.14, CLAIRE, 'hb')
        for j in range(3): M.rect(a, b, 5.78 + j * 0.28, 5.81 + j * 0.28, (176, 132, 86), 0.03)
        for i in range(n):
            c = a + p * (i + 0.5); large = 2.3 if i % 2 else 1.15
            M.baie(c, large, 1.9, 3.75, 0.03, 0.42 if i % 2 else 0.3, 2 if i % 2 else 1); M.archivolte(c, 3.75, large / 2, large / 2 + 0.36, 0.14, CLAIRE, 0.42 / 1.15 if i % 2 else 0.5, 6); M.bloc(c - large / 2 - 0.15, c + large / 2 + 0.15, 1.72, 1.9, 0.2, CLAIRE, 'h')
            for k in range(3 if i % 2 else 1): s = c + (k - 1) * 0.72 if i % 2 else c; M.rect(s - 0.26, s + 0.26, 0.95, 1.6, SOMBRE, 0.02); M.rect(s - 0.12, s + 0.12, 1.12, 1.42, GLACE, 0.03)
            M.baie(c, 1.25, 7.3, 9.9, meneaux=1); M.cadre(c, 1.25, 7.3, 9.9, 0.1, CLAIRE)
            for e in (-1, 1): M.baie(c + e * 0.62, 0.8, 11.0, 12.7, meneaux=1, imposte=False); 
            M.bloc(c - 1.2, c + 1.2, 12.7, 12.95, 0.16, CLAIRE, 'hb'); M.bloc(c - 1.2, c + 1.2, 10.82, 11.0, 0.14, CLAIRE, 'h'); M.rect(c - 1.6, c + 1.6, 10.3, 10.7, BRIQUE, 0.02)
            if i: M.bloc(a + p * i - 0.17, a + p * i + 0.17, 6.78, g - 0.7, 0.1, CLAIRE, '')
        self.modillons(M, a, b, g - 0.72, 0.42); f = g + 3.6; X = x - 4.1
        V.plan([(x + 0.3, a, g), (x + 0.3, b, g), (X, b, f), (X, a, f)], TUILE, (0.7, 0, 0.7)); V.plan([(fond, a, g), (fond, b, g), (X, b, f), (X, a, f)], TUILE, (-0.7, 0, 0.7)); V.plan([(fond, a, 0), (fond, b, 0), (fond, b, g), (fond, a, g)], SOMBRE, (-1, 0, 0))
        for i in range(n):
            c = a + p * (i + 0.5); V.bloc(x - 2.2, c - 0.55, x - 0.5, c + 0.55, g + 0.5, g + 2.1, CLAIRE, 'esn'); V.plan([(x - 0.47, c - 0.35, g + 0.95), (x - 0.47, c + 0.35, g + 0.95), (x - 0.47, c + 0.35, g + 1.85), (x - 0.47, c - 0.35, g + 1.85)], GLACE, (1, 0, 0))
            for e in (-1, 1): V.plan([(x - 0.35, c, g + 2.65), (x - 2.9, c, g + 2.65), (x - 2.4, c + e * 0.75, g + 2.0), (x - 0.35, c + e * 0.75, g + 2.0)], TUILE_C, (0, e * 0.6, 0.8))
            V.plan([(x - 0.5, c - 0.6, g + 2.08), (x - 0.5, c + 0.6, g + 2.08), (x - 0.5, c, g + 2.6)], CLAIRE, (1, 0, 0))

    def angle(self, M, a, b, h, fond, porte):
        """Pavillon d'angle : haute baie en plein cintre entre deux cartouches, loggia de quatre baies, toit en pavillon à lanternon."""
        V, x = self.V, M.x; m = (a + b) / 2
        for cote, y in ((-1, a), (1, b)): V.plan([(fond, y, 0), (x, y, 0), (x, y, h), (fond, y, h)], PIERRE, (0, cote, 0))
        V.plan([(fond, a, 0), (fond, b, 0), (fond, b, h), (fond, a, h)], SOMBRE, (-1, 0, 0))
        M.rect(a, b, 0, h, PIERRE); self.soubassement(M, a, b)
        for s0, s1 in ((a, a + 0.75), (b - 0.75, b)):
            M.bloc(s0, s1, 0.7, h - 1.2, 0.16, CLAIRE, '')
            for i in range(2, int((h - 2) / 0.8)): M.rect(s0, s1, i * 0.8, i * 0.8 + 0.05, JOINT, 0.17)
        if porte: M.rect(a + 1.3, a + 2.7, 0.15, 3.0, (92, 62, 42), 0.05); M.cadre(a + 2.0, 1.4, 0.15, 3.0, 0.3, CLAIRE, 0.3, 0.45, False); M.bloc(m + 0.3, m + 2.3, 2.0, 3.6, 0.08, CLAIRE)
        else: M.baie(m, 1.8, 1.8, 3.7, cintre=0.4); M.archivolte(m, 3.7, 0.9, 1.3, 0.16, CLAIRE, 0.45, 6)
        M.rect(a, b, 5.6, 6.7, BRIQUE, 0.02); M.bloc(a, b, 6.7, 6.95, 0.2, CLAIRE, 'hb')
        M.baie(m, 1.9, 7.3, 11.6, cintre=0.95, meneaux=2); M.archivolte(m, 11.6, 0.95, 1.4, 0.22, CLAIRE, 1.0)
        for e in (-1, 1):
            M.bloc(m + e * 1.18 - 0.2, m + e * 1.18 + 0.2, 7.2, 11.6, 0.18, CLAIRE); c = m + e * 2.5; M.bloc(c - 0.5, c + 0.5, 8.9, 10.9, 0.12, CLAIRE, 'h')       # cartouche aux armes, sans figure
            M.plan([(c - 0.34, 10.6), (c + 0.34, 10.6), (c + 0.34, 9.7), (c, 9.2), (c - 0.34, 9.7)], SOMBRE, 0.14); M.plan([(c + 0.4 * math.cos(t), 12.1 + 0.4 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)[:-1]], SOMBRE, 0.03)
        self.modillons(M, a, b, 13.0, 0.3)
        for i in range(4):
            c = a + 1.55 + i * (b - a - 3.1) / 3; M.baie(c, 0.95, 14.4, 16.3, cintre=0.47, imposte=False); M.archivolte(c, 16.3, 0.475, 0.75, 0.16, CLAIRE, 1.0, 6); M.bloc(c - 0.55, c + 0.55, 14.1, 14.4, 0.25, FER, 'h')
        for i in range(5): c = a + 0.6 + i * (b - a - 1.2) / 4; M.bloc(c - 0.16, c + 0.16, 14.0, 16.4, 0.14, CLAIRE, '')
        self.modillons(M, a - 0.2, b + 0.2, h - 1.0, 0.55); X, e = (x + fond) / 2, 0.5
        P = [(x + e, a - e), (x + e, b + e), (fond - e, b + e), (fond - e, a - e)]; q = 0.9; S_ = [(X + q, m - q), (X + q, m + q), (X - q, m + q), (X - q, m - q)]
        for i, N in enumerate(((1, 0, 0.8), (0, 1, 0.8), (-1, 0, 0.8), (0, -1, 0.8))): j = (i + 1) % 4; V.plan([(*P[i], h - 0.28), (*P[j], h - 0.28), (*S_[j], h + 3.6), (*S_[i], h + 3.6)], TUILE if i % 2 else TUILE_C, N)
        V.plan([(*k, h + 3.6) for k in S_], TUILE, (0, 0, 1)); V.prisme(X, m, 0.75, 0.6, h + 3.6, h + 5.2, 8, (74, 84, 92)); V.prisme(X, m, 0.95, 0.95, h + 5.2, h + 5.45, 8, (92, 102, 110), True); V.prisme(X, m, 0.7, 0.02, h + 5.45, h + 6.5, 8, (74, 84, 92))

    def avant_corps(self, M, a, b, h, fond, xm):
        """Le portail sous son porche à fronton, sept travées d'arcades et de croisées, le frontispice et son petit dôme."""
        V, x = self.V, M.x; m = (a + b) / 2; T = [m + k * 3.75 for k in (-3, -2, -1, 0, 1, 2, 3)]
        for cote, y in ((-1, a), (1, b)): V.plan([(fond, y, 0), (x, y, 0), (x, y, h), (fond, y, h)], PIERRE, (0, cote, 0))
        M.rect(a, b, 0, h, PIERRE); self.soubassement(M, a, b); M.rect(a, b, 5.6, 6.6, BRIQUE, 0.02); M.bloc(a, b, 6.6, 6.8, 0.22, CLAIRE, 'hb'); V.plan([(fond, a, 0), (fond, b, 0), (fond, b, h), (fond, a, h)], SOMBRE, (-1, 0, 0))
        for i, c in enumerate(T):
            if i != 3:
                M.baie(c, 1.9, 0.9, 3.0, cintre=0.95, meneaux=3, imposte=False); M.archivolte(c, 3.0, 0.95, 1.42, 0.2, CLAIRE); M.bloc(c - 0.2, c + 0.2, 3.95, 4.7, 0.3, CLAIRE, 'hb')
            M.baie(c, 1.35, 7.3, 10.1); M.cadre(c, 1.35, 7.3, 10.1, 0.16, CLAIRE, 0.24, 0.4); M.bloc(c - 0.85, c + 0.85, 10.5, 10.75, 0.4, CLAIRE, 'hb')
            if i in (1, 3, 5):                                                       # balcons de pierre sur consoles
                M.bloc(c - 1.1, c + 1.1, 11.1, 11.35, 0.5, CLAIRE, 'hb'); M.bloc(c - 1.1, c + 1.1, 12.05, 12.2, 0.5, CLAIRE, 'hb', 0.36)
                for k in range(7): s = c - 1.0 + k * 0.333; M.bloc(s - 0.06, s + 0.06, 11.35, 12.05, 0.47, CLAIRE, '', 0.37)
                for e in (-1, 1): M.bloc(c + e * 0.85 - 0.12, c + e * 0.85 + 0.12, 10.75, 11.1, 0.4, SOMBRE, 'b')
            M.baie(c, 1.1, 11.4, 13.4, cintre=0.55, imposte=False); M.archivolte(c, 13.4, 0.55, 0.88, 0.18, CLAIRE, 1.0, 6)
        for c in [(p + q) / 2 for p, q in zip(T, T[1:])] + [a + 0.4, b - 0.4]:
            M.bloc(c - 0.26, c + 0.26, 6.8, h - 1.7, 0.2, CLAIRE, ''); M.bloc(c - 0.34, c + 0.34, 10.3, 10.75, 0.28, SOMBRE, 'hb')
        M.rect(a, b, 14.6, 15.0, BRIQUE, 0.02); self.modillons(M, a, b, h - 1.4, 0.5)
        # porche : deux paires de colonnes, arc, fronton de pierre
        for e in (-1, 1):
            for k in (1.25, 1.78): V.prisme(x + 0.22, m + e * k, 0.19, 0.16, 0.55, 3.0, 8, CLAIRE)
            M.bloc(m + e * 1.52 - 0.52, m + e * 1.52 + 0.52, 0, 0.55, 0.44, SOMBRE); M.bloc(m + e * 1.52 - 0.52, m + e * 1.52 + 0.52, 3.0, 3.5, 0.44, CLAIRE, 'hb')
        M.plan([(m - 1.0, 0.1), *M.arc(m, 3.5, 1.0), (m + 1.0, 0.1)], (72, 48, 34), 0.04)
        for s in (m - 0.5, m + 0.5):
            for z in (0.5, 1.9): M.rect(s - 0.34, s + 0.34, z, z + 1.1, (98, 68, 46), 0.06)
        M.archivolte(m, 3.5, 1.0, 1.6, 0.44, CLAIRE); M.plan([(m - 2.15, 4.35), (m - 1.62, 3.5), (m - 1.62, 4.1), (m, 5.5), (m + 1.62, 4.1), (m + 1.62, 3.5), (m + 2.15, 4.35), (m, 6.35)][:3] + [(m, 5.5), (m, 6.35)], CLAIRE, 0.45); M.plan([(m + 2.15, 4.35), (m + 1.62, 3.5), (m + 1.62, 4.1), (m, 5.5), (m, 6.35)], CLAIRE, 0.45)
        for e in (-1, 1): V.plan([(x + 0.5, m, 6.5), (x + 0.5, m + e * 2.35, 4.45), (x, m + e * 2.35, 4.45), (x, m, 6.5)], SOMBRE, (0, e * 0.7, 0.7)); M.plan([(m, 6.5), (m, 6.3), (m + e * 2.35, 4.25), (m + e * 2.35, 4.45)], SOMBRE, 0.5)
        M.plan([(m - 0.75, 5.0), (m + 0.75, 5.0), (m, 5.75)], SOMBRE, 0.46)
        P = [(x, m + 0.05, 4.4), (x + 0.5, m + 0.05, 5.0)]; V.plan([(x + 0.45, m, 3.7), (x + 0.45, m + 0.2, 3.75), (x + 0.45, m + 0.2, 4.35), (x + 0.45, m, 4.4)], (38, 62, 140), (1, 0, 0)); V.plan([(x + 0.45, m + 0.2, 3.75), (x + 0.45, m + 0.4, 3.7), (x + 0.45, m + 0.4, 4.3), (x + 0.45, m + 0.2, 4.35)], (238, 238, 234), (1, 0, 0)); V.plan([(x + 0.45, m + 0.4, 3.7), (x + 0.45, m + 0.6, 3.6), (x + 0.45, m + 0.6, 4.2), (x + 0.45, m + 0.4, 4.3)], (200, 44, 48), (1, 0, 0))
        w = 4.6; t = h + 3.0                                                          # le frontispice : horloge sous un arc, dôme de zinc
        V.bloc(x - 2.2, m - w, x, m + w, h - 0.7, t, PIERRE, 'esnoh'); M.bloc(m - w - 0.2, m + w + 0.2, t - 0.3, t, 0.35, CLAIRE, 'hb'); M.plan(M.arc(m, t, 2.6, 10), CLAIRE, 0.1); M.archivolte(m, t, 2.2, 2.75, 0.3, CLAIRE)
        for k, c in ((0.95, SOMBRE), (0.8, (238, 234, 222))): M.plan([(m + k * math.cos(q), h + 1.35 + k * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 13)[:-1]], c, 0.14 + (1 - k) * 0.1)
        M.rect(m - 0.03, m + 0.03, h + 1.35, h + 1.95, FER, 0.18); M.plan([(m, h + 1.32), (m + 0.42, h + 1.32), (m + 0.42, h + 1.39), (m, h + 1.39)], FER, 0.18)
        for e in (-1, 1):
            for s in (2.0, 3.6): M.baie(m + e * s, 0.8, h + 0.1, h + 1.6, cintre=0.4, imposte=False); M.archivolte(m + e * s, h + 1.6, 0.4, 0.65, 0.16, CLAIRE, 1.0, 6)
        R = [(2.4, t), (2.35, t + 0.6), (2.0, t + 1.5), (1.3, t + 2.3), (0.55, t + 2.75)]
        for i, ((r0, z0), (r1, z1)) in enumerate(zip(R, R[1:])): V.prisme(x - 2.4, m, r0, r1, z0, z1, 12, (112, 122, 130) if i % 2 else (134, 144, 152))
        V.prisme(x - 2.4, m, 0.5, 0.42, t + 2.7, t + 3.6, 8, CLAIRE); V.prisme(x - 2.4, m, 0.6, 0.02, t + 3.6, t + 4.7, 8, (112, 122, 130))
        X, f = (x + fond) / 2, h + 3.2                                               # le grand comble
        for y0, e in ((a, 1), (b, -1)): V.plan([(x + 0.3, y0, h), (fond, y0, h), (X, y0 + e * 3.6, f)], TUILE_C, (0, -e, 0.8))
        for s, N in ((x + 0.3, 1), (fond, -1)): V.plan([(s, a, h), (s, b, h), (X, b - 3.6, f), (X, a + 3.6, f)], TUILE, (N, 0, 0.8))
        for y in (a + 5.5, b - 5.5): V.bloc(X - 0.4, y - 0.9, X + 0.4, y + 0.9, f - 1.2, f + 1.8, BRIQUE, 'eosnh')

    # --------------------------------------------------------------- théâtre Hébertot
    def hebertot(self, v):
        """Théâtre Hébertot (1838, façade refaite ; domaine public) : rez-de-chaussée de crème à six portes, terrasse à balustres et vasques, étage à colonnes en retrait, frise et nom sous un pignon bas."""
        V = self.V; x, a, b = v['nu'], *v['coupes']; M = Mur(V, x, -1); m = (a + b) / 2; fond = x + v['fond']; h1 = 4.9; r = 1.7; U = Mur(V, x + r, -1); g = 10.9; f = 13.2
        M.rect(a, b, 0, h1, CREME); M.bloc(a, b, 0, 0.45, 0.1, CREME_S)
        n = 6; p = (b - a - 1.6) / n
        for i in range(n + 1): c = a + 0.8 + p * i; M.bloc(c - 0.3, c + 0.3, 0.45, h1 - 0.5, 0.2, CREME_C, ''); M.bloc(c - 0.36, c + 0.36, h1 - 0.75, h1 - 0.5, 0.27, CREME_C, 'hb')
        for i in range(n):
            c = a + 0.8 + p * (i + 0.5)
            if i in (0, n - 1): M.bloc(c - 0.85, c + 0.85, 0.95, 3.3, 0.08, CREME_C); M.rect(c - 0.7, c + 0.7, 1.1, 3.15, (28, 44, 58), 0.09); M.plan([(c - 0.7, 1.1), (c + 0.7, 1.1), (c + 0.7, 1.7), (c, 2.0), (c - 0.7, 1.6)], (196, 168, 64), 0.1); M.rect(c - 0.5, c + 0.5, 2.6, 2.95, (236, 228, 206), 0.1); continue
            M.rect(c - 1.05, c + 1.05, 0.05, 3.7, (52, 46, 42), 0.02); M.rect(c - 0.04, c + 0.04, 0.05, 3.7, CREME_C, 0.05); M.rect(c - 1.05, c + 1.05, 2.75, 2.85, CREME_C, 0.05)
            for k in range(1, 6): s = c - 1.05 + k * 0.35; M.rect(s - 0.015, s + 0.015, 0.1, 2.75, (150, 150, 146), 0.04)
            for z in np.arange(0.4, 2.75, 0.4): M.rect(c - 1.05, c + 1.05, z, z + 0.03, (150, 150, 146), 0.04)
            if i % 2: M.rect(c - 0.55, c + 0.55, 0.9, 3.2, (228, 220, 200), 0.24); M.rect(c - 0.45, c + 0.45, 2.55, 3.05, (170, 44, 40), 0.25); M.plan([(c - 0.45, 1.0), (c + 0.45, 1.0), (c + 0.3, 2.1), (c, 2.4), (c - 0.3, 2.1)], (64, 58, 62), 0.25)
        M.bloc(a - 0.05, b + 0.05, h1 - 0.5, h1 - 0.1, 0.32, CREME_C, 'hb'); M.bloc(a - 0.05, b + 0.05, h1 - 0.1, h1 + 0.1, 0.5, CREME_C, 'hb')
        M.bloc(m - 6.0, m + 6.0, h1 - 0.62, h1 + 0.36, 0.62, (240, 240, 236), 'hb'); M.mot(m + 0.35, m + 5.7, h1 - 0.38, 0.5, 'LE MALADE IMAGINAIRE', 0.63, (34, 34, 38), 0.17); M.mot(m - 5.7, m - 0.35, h1 - 0.38, 0.5, 'LES FEMMES SAVANTES', 0.63, (34, 34, 38), 0.17)
        V.plan([(x, a, h1 + 0.1), (x + r, a, h1 + 0.1), (x + r, b, h1 + 0.1), (x, b, h1 + 0.1)], CREME_S, (0, 0, 1))
        M.bloc(a, b, h1 + 0.1, h1 + 0.25, 0.12, CREME_C, 'h', -0.12); M.bloc(a, b, h1 + 0.95, h1 + 1.1, 0.14, CREME_C, 'hb', -0.14)
        for i in range(n + 1): c = a + 0.35 + (b - a - 0.7) * i / n; M.bloc(c - 0.3, c + 0.3, h1 + 0.1, h1 + 1.15, 0.18, CREME_C, 'h', -0.18); V.prisme(x, c, 0.14, 0.5, h1 + 1.15, h1 + 1.55, 6, CREME_S, True)
        for i in range(int((b - a) / 0.56)): s = a + 0.3 + i * 0.56; M.plan([(s - 0.09, h1 + 0.25), (s + 0.09, h1 + 0.25), (s + 0.05, h1 + 0.95), (s - 0.05, h1 + 0.95)], CREME_C, 0.0)
        U.rect(a, b, h1, g, CREME)
        for i in range(7):
            c = a + 1.7 + (b - a - 3.4) * i / 6; U.baie(c, 1.3, h1 + 0.5, 7.9, bois=(120, 110, 100)); U.cadre(c, 1.3, h1 + 0.5, 7.9, 0.1, CREME_C, 0.14, 0.2)
            if i < 6: V.prisme(x + r - 0.26, c + (b - a - 3.4) / 12, 0.24, 0.2, h1 + 0.1, 8.1, 8, CREME_C)
        U.bloc(a, b, 8.1, 8.45, 0.46, CREME_C, 'hb'); U.bloc(a + 1.2, b - 1.2, 8.6, 9.6, 0.1, CREME_C, 'h')
        for i in range(13): c = a + 1.9 + (b - a - 3.8) * i / 12; U.plan([(c + 0.32 * math.cos(q), 9.1 + 0.32 * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 9)[:-1]], CREME_S, 0.12); U.rect(c + 0.42, c + 0.95, 9.0, 9.2, CREME_S, 0.12) if i < 12 else None
        U.bloc(a, b, 9.75, 9.95, 0.3, CREME_C, 'hb'); U.mot(a + 2.2, b - 2.2, 10.08, 0.62, 'THÉÂTRE HÉBERTOT', 0.06, (40, 36, 32), 0.2); U.bloc(a, b, g, g + 0.25, 0.4, CREME_C, 'hb')
        U.plan([(a, g + 0.2), (b, g + 0.2), (m, f)], CREME, 0.02)
        for e, y in ((-1, a), (1, b)):
            V.plan([(x + r - 0.4, y, g + 0.25), (fond, y, g + 0.25), (fond, m, f + 0.1), (x + r - 0.4, m, f + 0.1)], (128, 136, 142), (0, e * 0.4, 0.9)); U.plan([(y, g + 0.25), (m, f + 0.1), (m, f - 0.2), (y, g - 0.05)], CREME_C, 0.42)
            V.plan([(x, y, 0), (x + r, y, 0), (x + r, y, h1 + 0.1), (x, y, h1 + 0.1)], CREME, (0, e, 0)); V.plan([(x + r, y, 0), (fond, y, 0), (fond, y, g), (x + r, y, g)], CREME, (0, e, 0)); V.plan([(x, y + e * 0.02, h1 - 0.5), (fond, y + e * 0.02, h1 - 0.5), (fond, y + e * 0.02, h1 + 0.1), (x, y + e * 0.02, h1 + 0.1)], CREME_C, (0, e, 0))
            for i in range(5): s = x + 4 + i * 6.2; V.plan([(s, y + e * 0.03, 1.4), (s + 1.3, y + e * 0.03, 1.4), (s + 1.3, y + e * 0.03, 3.4), (s, y + e * 0.03, 3.4)], (64, 58, 54) if i % 2 else (28, 44, 58), (0, e, 0)); V.plan([(s, y + e * 0.03, 6.6), (s + 1.2, y + e * 0.03, 6.6), (s + 1.2, y + e * 0.03, 8.6), (s, y + e * 0.03, 8.6)], GLACE, (0, e, 0))

    # --------------------------------------------------------------- la place
    def manege(self, x, y, R):
        """Le manège de la place : plancher rond, fût à miroirs et ampoules, chevaux et autos, lambrequin rayé, couronne à losanges."""
        F, z = self.F, SL.SLAB_H; P = lambda r0, r1, a, b, n=12, c=BOIS, d=False, rot=0.0: F.prisme(x, y, r0, r1, z + a, z + b, n, c, d, rot)
        P(R, R, 0, 0.28, c=(120, 66, 44)); P(R, R, 0.28, 0.281, c=(168, 122, 82), d=True); P(0.75, 0.75, 0.28, 1.5, 8, (150, 40, 44)); n = 12
        for i in range(16):
            a0, a1 = 2 * math.pi * i / 16, 2 * math.pi * (i + 1) / 16; am = (a0 + a1) / 2; F.plan([(x + 0.62 * math.cos(a0), y + 0.62 * math.sin(a0), z + 1.5), (x + 0.62 * math.cos(a1), y + 0.62 * math.sin(a1), z + 1.5), (x + 1.35 * math.cos(a1), y + 1.35 * math.sin(a1), z + 2.75), (x + 1.35 * math.cos(a0), y + 1.35 * math.sin(a0), z + 2.75)], [1.6, 1.15, 0.18] if i % 2 else (140, 52, 34), (math.cos(am), math.sin(am), -0.3))
        Q = lambda r, i, h, k=n: (x + r * math.cos(2 * math.pi * i / k), y + r * math.sin(2 * math.pi * i / k), z + h)
        for i in range(n):
            am = 2 * math.pi * (i + 0.5) / n; N = (math.cos(am), math.sin(am), 0); p = Q(R - 0.35, i, 0); F.prisme(p[0], p[1], 0.045, 0.045, z + 0.28, z + 3.0, 5, (206, 168, 92))
            F.plan([Q(R + 0.12, i, 3.05), Q(R + 0.12, i + 1, 3.05), Q(R + 0.3, i + 1, 3.95), Q(R + 0.3, i, 3.95)], (150, 112, 86) if i % 2 else (188, 158, 126), N)
            m, u = Q(R + 0.2, i + 0.5, 3.5), (-math.sin(am), math.cos(am)); c_ = math.cos(math.pi / n); m = (x + (R + 0.24) * c_ * math.cos(am), y + (R + 0.24) * c_ * math.sin(am), z + 3.5); k = 0.42
            F.plan([(m[0] - u[0] * k, m[1] - u[1] * k, m[2]), (m[0] - N[0] * 0.05, m[1] - N[1] * 0.05, m[2] - 0.36), (m[0] + u[0] * k, m[1] + u[1] * k, m[2]), (m[0] + N[0] * 0.09, m[1] + N[1] * 0.09, m[2] + 0.36)], (104, 40, 44), N)
            for j in range(3):                                                       # lambrequin rayé
                q0, q1 = i + j / 3, i + (j + 1) / 3; lerp = lambda r, q, h: tuple(Q(r, int(q), h)[w] * (1 - q % 1) + Q(r, int(q) + 1, h)[w] * (q % 1) for w in range(3)); F.plan([lerp(R + 0.75, q0, 2.62), lerp(R + 0.75, q1 - 1e-6, 2.62), lerp(R + 0.12, q1 - 1e-6, 3.08), lerp(R + 0.12, q0, 3.08)], (236, 230, 214) if (i + j) % 2 else (146, 132, 116), (N[0], N[1], 0.8))
            F.plan([Q(R + 0.3, i, 3.95), Q(R + 0.3, i + 1, 3.95), (x, y, z + 4.9)], (232, 226, 210) if i % 2 else (216, 208, 190), (N[0], N[1], 2)); F.plan([Q(R + 0.12, i, 3.04), Q(R + 0.12, i + 1, 3.04), (x, y, z + 3.04)], (168, 138, 104), (0, 0, -1))
        for i in range(10): self.monture(x, y, z, 2 * math.pi * i / 10, 3.35 if i % 2 else 2.35, i)
        for rot in (0.0, math.pi / 4): self.solide(x, y, R * 0.8, R * 0.8, 'zone-kiosque', 2.8, math.cos(rot), math.sin(rot))
        self.prendre(x, y, R + 1.1); self.ombre(x, y, R, R, 4.2, 0.8)
        F.bloc(x - 1.1, y - R - 2.3, x + 1.1, y - R - 0.5, 0, z + 2.5, (150, 118, 84), 'osneh'); F.plan([(x - 1.12, y - R - 2.0, z + 0.1), (x - 1.12, y - R - 0.9, z + 0.1), (x - 1.12, y - R - 0.9, z + 2.2), (x - 1.12, y - R - 2.0, z + 2.2)], (226, 142, 30), (-1, 0, 0)); self.solide(x, y - R - 1.4, 1.1, 0.9, 'zone-kiosque', 2.6); self.prendre(x, y - R - 1.4, 1.6)

    def monture(self, x, y, z, a, r, i):
        """Un cheval sur sa barre, ou une petite auto, tourné dans le sens de la marche."""
        F = self.F; cx, cy = x + r * math.cos(a), y + r * math.sin(a); u, m = (-math.sin(a), math.cos(a)), (math.cos(a), math.sin(a)); W = lambda s, t, h: (cx + u[0] * s + m[0] * t, cy + u[1] * s + m[1] * t, z + 0.28 + h)
        def boite(s0, s1, t, h0, h1, c, h0b=None, h1b=None, tb=None):
            b0, b1, tb = h0 if h0b is None else h0b, h1 if h1b is None else h1b, t if tb is None else tb; A = [W(s0, -t, h0), W(s0, t, h0), W(s0, t, h1), W(s0, -t, h1)]; Z = [W(s1, -tb, b0), W(s1, tb, b0), W(s1, tb, b1), W(s1, -tb, b1)]
            F.plan(A, c, (-u[0], -u[1], 0)); F.plan(Z, c, (u[0], u[1], 0)); F.plan([A[3], A[2], Z[2], Z[3]], c, (0, 0, 1)); F.plan([A[0], A[3], Z[3], Z[0]], c, (-m[0], -m[1], 0)); F.plan([A[1], A[2], Z[2], Z[1]], c, (m[0], m[1], 0))
        if i % 5 == 4:
            c = ((196, 44, 40), (44, 96, 168))[i // 5]; boite(-0.75, 0.75, 0.42, 0.15, 0.6, c); boite(-0.45, 0.15, 0.36, 0.6, 0.95, (236, 230, 214))
            for s in (-0.48, 0.48): boite(s - 0.17, s + 0.17, 0.46, 0.0, 0.32, (30, 30, 32))
            return
        c = ((236, 230, 220), (120, 74, 46), (58, 48, 44), (206, 176, 128))[i % 4]; h = 0.12 * (i % 3); s_ = ((176, 40, 48), (40, 84, 150), (208, 160, 52))[i % 3]
        boite(-0.5, 0.42, 0.17, 0.72 + h, 1.12 + h, c); boite(0.36, 0.66, 0.11, 0.95 + h, 1.2 + h, c, 1.35 + h, 1.72 + h, 0.08); boite(0.62, 0.95, 0.09, 1.4 + h, 1.72 + h, c, 1.22 + h, 1.42 + h, 0.06); boite(-0.68, -0.5, 0.04, 0.55 + h, 0.8 + h, s_, 0.85 + h, 1.08 + h); boite(-0.2, 0.16, 0.2, 0.86 + h, 1.17 + h, s_)
        for s, d in ((-0.4, -0.2), (0.3, 0.22)):
            for t in (-0.1, 0.1): F.plan([W(s - 0.05, t, 0.74 + h), W(s + 0.06, t, 0.74 + h), W(s + d + 0.04, t, 0.16 + h), W(s + d - 0.04, t, 0.16 + h)], c, (m[0] * (1 if t > 0 else -1), m[1] * (1 if t > 0 else -1), 0))
        p = W(0, 0, 0); F.prisme(p[0], p[1], 0.022, 0.022, p[2], p[2] + 2.75, 4, (214, 178, 96))

    def buste(self, x, y):
        """Henry Becque (Auguste Rodin, inauguré en 1908, domaine public) : gaine de pierre et buste, tourné vers le boulevard."""
        F, z = self.F, SL.SLAB_H; B_ = lambda hw, hh, a, b, c: F.bloc(x - hw, y - hh, x + hw, y + hh, z + a, z + b, c, 'osneh'); B_(0.62, 0.62, 0, 0.3, (188, 180, 160)); B_(0.42, 0.42, 0.3, 0.5, CLAIRE); B_(0.34, 0.34, 0.5, 2.15, (214, 206, 186)); B_(0.42, 0.42, 2.15, 2.3, CLAIRE)
        C = (206, 200, 184); H = lambda dx, r0, r1, a, b, n=8: F.prisme(x + dx, y, r0, r1, z + a, z + b, n, C, True)
        B_(0.17, 0.33, 2.3, 2.52, C); H(0, 0.3, 0.12, 2.52, 2.68); H(0, 0.09, 0.09, 2.66, 2.8, 6)
        for r0, r1, a, b in ((0.09, 0.145, 2.78, 2.9), (0.145, 0.155, 2.9, 3.05), (0.155, 0.12, 3.05, 3.16), (0.12, 0.02, 3.16, 3.22)): H(-0.02, r0, r1, a, b)
        F.bloc(x - 0.2, y - 0.03, x - 0.14, y + 0.03, z + 2.95, z + 3.03, C, 'osnhb'); F.bloc(x - 0.19, y - 0.08, x - 0.12, y + 0.08, z + 2.86, z + 2.92, (176, 168, 150), 'osnhb')
        self.solide(x, y, 0.5, 0.5, 'zone-statue', 3.2); self.prendre(x, y, 1.4); self.ombre(x, y, 0.35, 0.35, 3.0, 0.6)

    def horloge(self, x, y):
        """L'horloge de ville : fût noir, caisson à huit pans, un cadran de chaque côté."""
        F, z = self.F, SL.SLAB_H; F.prisme(x, y, 0.13, 0.08, z, z + 3.3, 8, FER); F.prisme(x, y, 0.2, 0.14, z, z + 0.5, 8, FER); O8 = [(0.52 * math.cos(math.pi * (i + 0.5) / 4), z + 3.8 + 0.52 * math.sin(math.pi * (i + 0.5) / 4)) for i in range(8)]
        for i in range(8): (a, za), (b, zb) = O8[i], O8[(i + 1) % 8]; F.plan([(x + a, y - 0.14, za), (x + a, y + 0.14, za), (x + b, y + 0.14, zb), (x + b, y - 0.14, zb)], FER, (a + b, 0, za + zb - 2 * z - 7.6))
        for e in (-1, 1):
            G = lambda d, P: [(x + a, y + e * d, z + 3.8 + b) for a, b in P]; F.plan([(x + a, y + e * 0.14, c) for a, c in O8], FER, (0, e, 0)); F.plan(G(0.15, [(0.43 * math.cos(t), 0.43 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 17)[:-1]]), (240, 238, 228), (0, e, 0))
            for i in range(12): t = math.pi * i / 6; c, s = math.cos(t), math.sin(t); F.plan(G(0.155, [(0.34 * c - 0.015 * s, 0.34 * s + 0.015 * c), (0.41 * c - 0.015 * s, 0.41 * s + 0.015 * c), (0.41 * c + 0.015 * s, 0.41 * s - 0.015 * c), (0.34 * c + 0.015 * s, 0.34 * s - 0.015 * c)]), FER, (0, e, 0))
            for l, t, w in ((0.3, 0.16, 0.018), (0.2, 2.75, 0.026)): c, s = math.cos(t), math.sin(t); F.plan(G(0.16, [(-w * s, w * c), (l * c - w * s, l * s + w * c), (l * c + w * s, l * s - w * c), (w * s, -w * c)]), FER, (0, e, 0))
        self.solide(x, y, 0.14, 0.14, 'zone-lampe', 3.0); self.prendre(x, y, 0.9)
