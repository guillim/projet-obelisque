"""T822 étape 4 : ce qui vit au bord d'un fleuve (`fleuve.py`), clés facultatives de `style.fleuve` en mètres du jeu (docs/lieux/fiche.md, « Fleuve ») :
arbres du relevé en vrais arbres de la place (haut du quai, quais bas, jardin), pavé du quai bas nuancé, boîtes de bouquinistes, bancs, péniches, haies et
buissons. Aucun matériau à lui : tout va dans les maillages du brouillon, et les arbres sont un seul lot de copies `arbre`."""
import math

import numpy as np

import facade_quais as FQ
from fleuve import PAVE_BAS, hasard
from mobilier_jardin import banc
from repere import Repere, dist_seg
from zones_outils import SH, lin

VERT, VERT_HAUT, VERT_NUIT, FOND = (44, 84, 64), (56, 98, 76), (28, 52, 40), (96, 84, 66)
LIVRES = ((168, 62, 48), (222, 208, 172), (58, 86, 122), (196, 150, 72), (92, 104, 74), (232, 226, 208), (120, 70, 84), (74, 74, 78), (206, 176, 128))
HAIE, HAIE_HAUT, BUISSON = (62, 92, 46), (88, 122, 60), (74, 108, 52)
PAVE, MOUSSE, HUMIDE = (186, 164, 124), (84, 98, 52), (92, 84, 66)
TAILLE = 11.5                                                                    # hauteur (m) d'un arbre de la place à l'échelle 1 (berge_gauche.py)
RAYON = 4.4                                                                      # rayon (m) de son houppier



def interp(L, x): return float(np.interp(x, [p[0] for p in L], [p[1] for p in L]))


class Vie:
    def __init__(self, F):
        """`F` : le fleuve ; `troncs` : les arbres du haut, pour l'ombre du sol ; `bas` : ceux des quais bas (x, y du lieu, échelle)."""
        self.F, self.B, self.c, self.l = F, F.B, F.c, F.l; self.troncs, self.bas, self.creux = [], [], []

    # --------------------------------------------------------------- arbres
    def planter(self, g):
        """`arbres` : {x : [de, à], echelles : [mini, maxi], plus : [[x, y, hauteur]]}. Les arbres du relevé de la Ville entre ces x, sur les quais bas marqués `arbres` et à moins
        de 14 m derrière un parapet ; `plus` : des arbres supposés, au sol, ou à la hauteur d'une 4e valeur (sans ombre au sol) ; `lots` (T824) : `_lot` ; `pleins` : 1,
        tout tronc du sol est plein, même hors du sol jouable du plan."""
        B, F = self.B, self.F; mini, maxi = g.get('echelles', [0.5, 1.4]); mis = []; jouable = B.p.elargir(B.p.jouable, 1.0); A = F.arret; j = B.rl.jeu if B.rl else lambda x, y: (x, y)
        plein = lambda x, y: g.get('pleins') or B.p.lire(jouable, x, y)
        rives = [q for r in self.c['rives'] for q in r.get('quai_bas', []) if q.get('arbres')]
        def pose(x, y, z, H):
            if any(math.dist((x, y), p) < 3.0 for p in mis): return False
            h = hasard(x, y); e = round(min(maxi, max(mini, H / TAILLE)) * (0.95 + 0.1 * h), 3); mis.append((x, y)); B.poses.setdefault('arbre', []).extend([round(x, 2), z, round(-y, 2), round(h * 6.283, 3), e]); return e
        for a in sorted(B.d['ville']['arbres'], key=lambda a: j(*a['p'])):
            (x, y), H = a['p'], a.get('haut') or 9; X, Y = j(x, y)
            if not g['x'][0] <= X <= g['x'][1]: continue
            for q in rives:
                # T824 : au-delà de ses deux bouts, un quai bas n'a pas d'arbres ; ses lignes y seraient prolongées à plat, jusque sous un trottoir
                if not min(q['mur'][0][0], q['mur'][-1][0]) <= X <= max(q['mur'][0][0], q['mur'][-1][0]): continue
                u, v = sorted((interp(q['mur'], X), interp(q['bord'], X)))
                if not u < Y < v: continue
                # un grand arbre au pied du mur traverserait le parapet de son houppier, à hauteur de tête : il avance de 2,5 m au plus vers l'eau, puis rapetisse
                m = interp(q['mur'], X); s = 1 if interp(q['bord'], X) > m else -1; voulu = min(0.95, H / TAILLE); d = s * (Y - m); d = max(d, min(d + 2.5, RAYON * voulu)); x, y = self.l((X, m + s * d))
                if e := pose(x, y, FQ.BAS_QUAI, TAILLE * min(voulu, max(mini, d / RAYON))): self.bas.append((x, y, e))
                break
            if not F.libre(x, y) or not any(dist_seg((x, y), p, q) < 14 for p, q in zip(A, A[1:])): continue
            # le bord de la chaussée du plan passe parfois devant les troncs du relevé : l'arbre recule alors vers le parapet, de 2,4 m au plus
            u, v = self.l((X, interp(self.c['terre']['bord'], X))) if 'bord' in self.c['terre'] else self.au_mur(x, y); n = math.dist((x, y), (u, v)); q = next(((x + (u - x) * d / n, y + (v - y) * d / n) for d in (0.0, 0.8, 1.6, 2.4) if not B.p.lire(B.p.chaussee, x + (u - x) * d / n, y + (v - y) * d / n)), None)
            if q and pose(*q, 0.0, H):
                x, y = q; self.troncs.append((x, y, 'platane')); B.prendre(x, y, 0.45)
                if plein(x, y): B.solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
        for X, Y, H, *z in g.get('plus', []):
            x, y = self.l((X, Y)); pose(x, y, z[0] if z else 0.0, H)
            if not z: self.troncs.append((x, y, 'seul'))
        for q in g.get('lots', []): self._lot(q, pose, plein, j)

    def au_mur(self, x, y):
        """Le point du parapet le plus proche."""
        def pied(p, q): d = (q[0] - p[0], q[1] - p[1]); t = max(0.0, min(1.0, ((x - p[0]) * d[0] + (y - p[1]) * d[1]) / max(1e-9, d[0] ** 2 + d[1] ** 2))); return p[0] + d[0] * t, p[1] + d[1] * t
        A = self.F.arret; return min((pied(p, q) for p, q in zip(A, A[1:])), key=lambda m: math.dist(m, (x, y)))

    def _lot(self, q, pose, plein, j):
        """T824, un lot : {x, y : [de, à], z, echelles : [mini, maxi], decale : [dx, dy]} : tous les arbres du relevé de ce rectangle, posés à la hauteur `z`. Au sol (z 0) le tronc est plein, et un
        arbre que la chaussée du plan déborde s'en écarte de 2,4 m au plus ; plus bas, il ombre les sols nus."""
        B = self.B; z = q.get('z', 0.0); mini, maxi = q['echelles']
        for a in sorted(B.d['ville']['arbres'], key=lambda a: j(*a['p'])):
            (x, y), X, Y = a['p'], *j(*a['p'])
            if not (q['x'][0] <= X <= q['x'][1] and q['y'][0] <= Y <= q['y'][1]): continue
            H = TAILLE * min(maxi, max(mini, (a.get('haut') or 9) / TAILLE))
            if 'decale' in q: x, y = self.l((X + q['decale'][0], Y + q['decale'][1]))
            if z:
                if e := pose(x, y, z, H): self.creux.append((x, y, e))
                continue
            route = lambda p: B.p.lire(B.p.chaussee, *p); p = next((p for d in (0.0, 0.8, 1.6, 2.4) for k in range(8 if d else 1) if not route(p := (x + d * math.cos(k * math.pi / 4), y + d * math.sin(k * math.pi / 4)))), None)
            if p and pose(*p, 0.0, H):
                self.troncs.append((*p, 'platane')); B.prendre(*p, 0.45)
                if plein(*p): B.solide(*p, 0.3, 0.3, 'zone-arbre', 3.0)

    def ombrer(self):
        """T824 : l'ombre des arbres en contrebas (`creux`) sur les sols nus sous le niveau de la rue, sommet par sommet."""
        M = self.F.Q; P, N, C = M.a['position'], M.a['normal'], M.a['color']
        for i in range(0, len(P), 3):
            if N[i + 1] < 0.9 or not -6.0 < P[i + 1] < -4.5: continue
            d = min((math.dist((P[i], -P[i + 2]), (x + SH[0] * SH[2] * 4.6 * e, y + SH[1] * SH[2] * 4.6 * e)) / (RAYON * e) for x, y, e in self.creux), default=9.0)
            if d < 1.35: C[i:i + 3] = [v * (1 - 0.5 * min(1.0, (1.35 - d) / 0.7)) for v in C[i:i + 3]]

    # --------------------------------------------------------------- quai bas
    def pave(self, q, z, pas):
        """Le pavé d'un quai bas par carreaux de `pas` mètres, nuancé sommet par sommet : humide et moussu au pied du mur, clair où l'on marche, sombre sous les arbres."""
        M, l, mur, bord = self.F.Q, self.l, q['mur'], q['bord']; X0, X1 = q['nuance']; s = 1 if interp(bord, X0) > interp(mur, X0) else -1; N = [X0, *sorted(p[0] for p in mur + bord if X0 + 1 < p[0] < X1 - 1), X1]; X = [X0] + [u + (v - u) * i / n for u, v in zip(N, N[1:]) for n in [max(1, round((v - u) / pas))] for i in range(1, n + 1)]; K = (0.0, 0.1, 0.3, 0.55, 0.8, 1.0); base, pave = np.array(lin(PAVE_BAS)), np.array(lin(PAVE))
        def point(x, k):
            m, b = interp(mur, x), interp(bord, x) - 0.7 * s; X_, Y_ = l((x, m + (b - m) * k)); return X_, Y_, z
        def ton(p, x, k):
            c = np.array(lin(MOUSSE)) if hasard(round(x / 9), 3) > 0.45 else np.array(lin(HUMIDE)); f = max(0.0, 1 - k / 0.4) ** 1.2 * 0.95; c = pave * (1 - f) + c * f; c = c * (0.74 + 0.42 * hasard(p[0], p[1])) * (1 + 0.22 * math.exp(-((k - 0.6) / 0.2) ** 2))
            for x_, y_, e in self.bas:                                            # l'ombre d'un houppier, glissée loin du soleil de sa mi-hauteur
                d = math.dist(p[:2], (x_ + SH[0] * SH[2] * 4.6 * e, y_ + SH[1] * SH[2] * 4.6 * e)) / (4.4 * e)
                if d < 1.35: c = c * (1 - 0.5 * min(1.0, (1.35 - d) / 0.7))
            return c
        for u, v in zip(X, X[1:]):
            for a, b in zip(K, K[1:]):
                C = [(u, a), (v, a), (v, b), (u, b)]; P = [point(*c) for c in C]; n = M.n(); M.plan(P, PAVE_BAS, (0, 0, 1)); w = np.array(M.a['color'][n * 3:n * 3 + 3]) / base
                for i, (p, (x, k)) in enumerate(zip(P, C)): M.a['color'][(n + i) * 3:(n + i) * 3 + 3] = (ton(p, x, k) * w).tolist()

    def bittes(self, q, z):
        """Bittes d'amarrage de fonte le long du bord, tous les 17 m."""
        X0, X1 = q['nuance']; s = 1 if interp(q['bord'], X0) > interp(q['mur'], X0) else -1
        for x in np.arange(X0 + 6, X1, 17.0).tolist(): self.bitte(x, interp(q['bord'], x) - 1.1 * s, z)

    def bitte(self, X, Y, z): u, v = self.l((X, Y)); self.B.V.prisme(u, v, 0.15, 0.12, z, z + 0.42, 5, (66, 66, 64)); self.B.V.prisme(u, v, 0.21, 0.21, z + 0.42, z + 0.52, 5, (78, 78, 74), True)

    def peniche(self, g, z=FQ.EAU):
        """Une péniche bord à quai : {x, l, large, coque, roof, terrasse, rive : [i, k]}, sa passerelle posée sur la berge. Même coque que les autres quais (`facade_quais.peniche`)."""
        i, k = g.get('rive', [0, 0]); q = self.c['rives'][i]['quai_bas'][k]; X, L, w = g['x'], g['l'], g['large']; f = lambda x: interp(q['bord'], x); s = 1 if f(X) > interp(q['mur'], X) else -1
        u, v = X - L * 0.46, X + L * 0.46; n = math.hypot(v - u, f(v) - f(u)); c, d = (v - u) / n, (f(v) - f(u)) / n
        # l'écart au quai se mesure en travers de la coque, au point où la berge avance le plus
        o = max(s * (-(x - X) * d + (f(x) - f(X)) * c) for x in np.linspace(u, v, 17)) + w / 2 + 0.6; axe = lambda t, e: self.l((X - d * s * o + c * t - d * e, f(X) + c * s * o + d * t + c * e))
        FQ.peniche(self.B.V, axe, L, w, tuple(g['coque']), tuple(g['roof']), g.get('terrasse', False), eau=z)
        P = lambda t, e, h: (*axe(t, e), h); a, b = -s * w * 0.42, -s * (o + 1.6); self.B.V.plan([P(3.0, a, z + 1.6), P(4.0, a, z + 1.6), P(4.0, b, FQ.BAS_QUAI + 0.08), P(3.0, b, FQ.BAS_QUAI + 0.08)], (178, 172, 158), (0, 0, 1))

    # --------------------------------------------------------------- bouquinistes
    def bouquinistes(self, g):
        """Boîtes vertes posées sur la tablette d'un parapet, {ligne : [a, b] (le fleuve à droite), etals : [abscisse...], ouvertes : [n° des étals ouverts]} : quatre boîtes de 2 m par
        étal, couvercle levé sur des dos de livres, ou fermé. Aucun nom, aucune marque."""
        a, b = (self.l(p) for p in g['ligne']); R = Repere(self.B.F, *a, math.atan2(b[1] - a[1], b[0] - a[0])); z0, zf, zr = 1.14, 1.5, 1.72; y0, y1 = 0.14, -0.68      # y0 : côté trottoir, y1 : au-dessus du quai bas
        for n, s in enumerate(g['etals']):
            for i in range(4):
                x = s + 2.06 * i; w = x + 1.98; t = 0.92 + 0.16 * hasard(x, n); c, h = (tuple(v * t for v in q) for q in (VERT, VERT_HAUT)); p = lambda x_, y, z: (x_, y, z)
                R.plan([p(x, y0, z0), p(w, y0, z0), p(w, y0, zf), p(x, y0, zf)], c, (0, 1, 0)); R.plan([p(x, y1, z0 - 0.02), p(w, y1, z0 - 0.02), p(w, y1, zr), p(x, y1, zr)], c, (0, -1, 0)); R.plan([p(x, -0.42, z0 - 0.02), p(w, -0.42, z0 - 0.02), p(w, y1, z0 - 0.02), p(x, y1, z0 - 0.02)], VERT_NUIT, (0, 0, -1))
                for x_, k in ((x, -1), (w, 1)): R.plan([p(x_, y1, z0), p(x_, y0, z0), p(x_, y0, zf), p(x_, y1, zr)], c, (k, 0, 0))
                if n not in g.get('ouvertes', []) or i == 3 and n % 2:
                    R.plan([p(x - 0.03, y0 + 0.05, zf + 0.03), p(w + 0.03, y0 + 0.05, zf + 0.03), p(w + 0.03, y1 - 0.04, zr + 0.05), p(x - 0.03, y1 - 0.04, zr + 0.05)], h, (0, 0.25, 1)); R.plan([p(x - 0.03, y0 + 0.05, zf - 0.05), p(w + 0.03, y0 + 0.05, zf - 0.05), p(w + 0.03, y0 + 0.05, zf + 0.03), p(x - 0.03, y0 + 0.05, zf + 0.03)], VERT_NUIT, (0, 1, 0)); continue
                # ouverte : deux rangs de livres debout en pente, puis le couvercle dressé côté fleuve, des gravures à marge claire pendues dessous
                f = lambda y: zf + (zr - zf) * (y0 - y) / (y0 - y1); R.plan([p(x, y0, zf - 0.02), p(w, y0, zf - 0.02), p(w, y1, zr - 0.02), p(x, y1, zr - 0.02)], FOND, (0, 0.25, 1))
                for r, (ya, yb) in enumerate(((0.08, -0.2), (-0.26, -0.56))):
                    u = x + 0.06
                    while u < w - 0.12:
                        e = min(w - 0.05 - u, 0.07 + 0.2 * hasard(u, r) ** 2); q = LIVRES[int(hasard(u * 3.1, i + r) * len(LIVRES))]; dz = 0.03 + 0.05 * hasard(r, u); R.plan([p(u, ya, f(ya) + dz), p(u + e - 0.012, ya, f(ya) + dz), p(u + e - 0.012, yb, f(yb) + dz), p(u, yb, f(yb) + dz)], q, (0, 0.25, 1)); u += e
                    R.plan([p(x + 0.06, ya, f(ya) - 0.02), p(w - 0.05, ya, f(ya) - 0.02), p(w - 0.05, ya, f(ya) + 0.04), p(x + 0.06, ya, f(ya) + 0.04)], (150, 132, 104), (0, 1, 0))
                H, yh = zr + 0.62, y1 + 0.2; g_ = lambda k, d: (y1 + (yh - y1) * k + d, zr + (H - zr) * k)
                R.plan([p(x, y1, zr), p(w, y1, zr), p(w, yh, H), p(x, yh, H)], VERT_NUIT, (0, 1, -0.3)); R.plan([p(x, y1 - 0.03, zr), p(w, y1 - 0.03, zr), p(w, yh - 0.03, H + 0.03), p(x, yh - 0.03, H + 0.03)], h, (0, -1, 0.3))
                for m in range(6):
                    u = x + 0.08 + 0.315 * m; e = 0.2 + 0.07 * hasard(u, m); k0, k1 = 0.2 + 0.1 * hasard(m, u), 0.82 + 0.1 * hasard(u, i)
                    for o, d, q in ((0.0, 0.015, (226, 218, 196)), (0.035, 0.022, LIVRES[int(hasard(u, n) * len(LIVRES))])): (ya, za), (yb, zb) = g_(k0 + o * 1.6, d), g_(k1 - o * 1.6, d); R.plan([p(u + o, ya, za), p(u + e - o, ya, za), p(u + e - o, yb, zb), p(u + o, yb, zb)], q, (0, 1, -0.3))
            e = [R.p(s, y0), R.p(s + 8.2, y0), R.p(s + 8.2, y1), R.p(s, y1)]; self.B.ombre_poly(e, 1.75)

    # --------------------------------------------------------------- bancs, jardin
    def bancs(self, L):
        """Bancs à dossier du trottoir, [x, y, cap en degrés] : le cap est celui du regard ; ce qui est devant reste libre. Une quatrième valeur (T824) : la hauteur d'un banc hors
        d'atteinte, en contrebas, seulement dessiné."""
        for X, Y, h, *z in L:
            x, y = self.l((X, Y)); h = math.radians(h) - (self.B.rl.a if self.B.rl else 0.0)
            if z:
                M = self.B.F; n = M.n(); self.B.moules.cuire(M, banc, x, y, h); P = M.a['position']
                for i in range(n * 3 + 1, len(P), 3): P[i] += z[0]
                continue
            self.B.cuit('banc', banc, x, y, h, 0.6, 0.9, (0.3, 0.9), (0.5, 0.5, 0.8, 0.7), 'banc'); self.B.degager(x, y, h, 0.55)

    def haie(self, L, large=0.8, haut=1.0, z=0.0):
        """Haie taillée, par pans de 3 m à peine d'un autre ton ; {ligne, large, haut, z} (T824) : ses mesures et la hauteur de son pied."""
        if isinstance(L, dict): return self.haie(L['ligne'], L.get('large', large), L.get('haut', haut), L.get('z', z))
        L = [self.l(p) for p in L]
        for a, b in zip(L, L[1:]):
            l = math.dist(a, b); R = Repere(self.B.V, *a, math.atan2(b[1] - a[1], b[0] - a[0])); n = max(1, round(l / 3.0)); w = large / 2
            for i in range(n):
                t = 0.86 + 0.26 * hasard(a[0] + i, a[1]); u, v = l * i / n, l * (i + 1) / n; h = haut * (0.95 + 0.1 * hasard(i, a[0])); c = tuple(q * t for q in HAIE)
                for k in (-1, 1): R.plan([(u, w * k, z), (v, w * k, z), (v, w * k * 0.86, z + h), (u, w * k * 0.86, z + h)], c, (0, k, 0))
                R.plan([(u, -w * 0.86, z + h), (v, -w * 0.86, z + h), (v, w * 0.86, z + h), (u, w * 0.86, z + h)], tuple(q * t for q in HAIE_HAUT), (0, 0, 1))

    def buisson(self, X, Y, r, z=0.0):
        """Buisson en boule ; `z` (T824) : la hauteur de son pied."""
        x, y = self.l((X, Y)); t = 0.85 + 0.3 * hasard(X, Y); c = lambda k: tuple(v * t * k for v in BUISSON); p = self.B.V.prisme; p(x, y, r * 0.8, r, z, z + r * 0.6, 7, c(0.78)); p(x, y, r, r * 0.72, z + r * 0.6, z + r * 1.2, 7, c(1.0)); p(x, y, r * 0.72, 0.0, z + r * 1.2, z + r * 1.5, 7, c(1.18))

    # --------------------------------------------------------------- assemblage
    def batir(self):
        c = self.c
        if 'arbres' in c: self.planter(c['arbres'])
        if self.creux: self.ombrer()
        for r in c['rives']:
            for q in r.get('quai_bas', []):
                if 'nuance' in q: self.pave(q, FQ.BAS_QUAI, q.get('pas_nuance', 4.0)); self.bittes(q, FQ.BAS_QUAI)
        for g in c.get('peniches', []): self.peniche(g)
        for g in c.get('bouquinistes', []): self.bouquinistes(g)
        self.bancs(c.get('bancs', []))
        for q in c.get('haies', []): self.haie(q)
        for q in c.get('buissons', []): self.buisson(*q)
        for q in c.get('bittes', []): self.bitte(*q)
