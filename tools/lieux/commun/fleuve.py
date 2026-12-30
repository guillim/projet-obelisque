"""T822, `style.fleuve` : les bords de Seine d'un brouillon, écrits dans sa fiche en mètres du jeu (docs/lieux/fiche.md, « Fleuve »). Eau, murs de quai et
parapets, quais bas, escaliers, pont à arcs métalliques, volumes bâtis nus et grilles. Quatre matières déjà au hub, donc aucun programme nouveau : l'eau
(`eau-bassin` recolorée), la pierre des quais (`t111-quai`, qui trace ses joints toute seule sur la pierre claire), le relief et le mobilier du brouillon (`vcFlat`,
versés dans ses propres blocs : aucun appel de plus). Tout est écrit dans le repère droit du lieu ; `remettre` le tourne ensuite, et les ombres avec.
Profil commun aux quais de la rive droite (`facade_quais.py`) : eau -6,5, quai bas -5,15, tablette du parapet 1,14 (supposés, docs/details-arts.md)."""
import importlib
import math

import numpy as np

import cavalier as CV
import facade_quais as FQ
import palais_cite as PC
import plan_lieu as PLN
import pont_pierre as PP
import pont_sculpture as SC
from repere import Repere, aire_s, dist_seg, oreilles
from zones_outils import SH, SLAB_H, Maille, ReliefRenvoi, lin

EAU, QUAI = FQ.EAU, FQ.BAS_QUAI
PIERRE, PALE, SOMBRE, PAVE_BAS, MOUILLE = FQ.PIERRE, FQ.PALE, FQ.SOMBRE, (158, 149, 131), (112, 112, 92)
BRONZE, ACIER, SOUS, ARDOISE, BAIE = (74, 72, 62), (104, 108, 104), (70, 66, 58), (116, 122, 130), (106, 104, 98)
HAUT = 1.14
# T824 : l'eau. Le jeu dessine `z-seine` avec la Seine de la place (`eauDuLieu`, client/src/zones/zones.ts) ; la base et la couleur écrites ici ne se voient plus et restent pour que les
# paquets se rebâtissent à l'octet près. `HOULE` : mètres pour une unité de texture.
SEINE, HOULE = (54, 72, 66), 30.0

hasard = lambda x, y: (math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1
teinte = lambda c, k: tuple(min(255.0, v * k) for v in c)
melange = lambda a, b, t: tuple(p + (q - p) * t for p, q in zip(a, b))
ombre = lambda c: (c[0] * 0.66, c[1] * 0.64, c[2] * 0.63)


def decale(L, d, ferme=False):
    """La ligne `L` décalée de `d` à droite de son sens, coins en onglet."""
    n, r = len(L), []
    for i, p in enumerate(L):
        a, b = (L[i - 1] if i or ferme else None), (L[(i + 1) % n] if i < n - 1 or ferme else None); N = []
        for u, v in ((a, p), (p, b)):
            if u is not None and v is not None: l = math.dist(u, v); N.append(((v[1] - u[1]) / l, -(v[0] - u[0]) / l))
        m = (sum(q[0] for q in N) / len(N), sum(q[1] for q in N) / len(N)); k = max(0.35, m[0] ** 2 + m[1] ** 2); r.append((p[0] + m[0] * d / k, p[1] + m[1] * d / k))
    return r


def couper_y(P, y, sous):
    """Le polygone gardé d'un côté de la droite y."""
    r = []; dedans = lambda q: (q[1] <= y) == sous
    for a, b in zip(P, P[1:] + P[:1]):
        if dedans(a): r.append(a)
        if dedans(a) != dedans(b): t = (y - a[1]) / (b[1] - a[1]); r.append((a[0] + (b[0] - a[0]) * t, y))
    return r


class Fleuve:
    def __init__(self, B, cfg):
        """`B` : le brouillon ; `cfg` : `style.fleuve`."""
        self.B, self.c = B, cfg; self.l = l = lambda p: B.rl.lieu(*p) if B.rl else tuple(p); self.Q = ReliefRenvoi(B.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4); self.bords, self.fronts, self.cite = [], [], None
        self.eau, self.verre = (Maille({'position': 3, 'normal': 3, 'uv': 2}) for _ in range(2))
        # la feuille de sol s'arrête sous le parapet de la première rive
        self.ponts = [PP.Pont(g, l) for g in cfg.get('ponts_pierre', [])]; self.SC = SC.Sculpture(self) if any(k in g for g in cfg.get('ponts_pierre', []) for k in ('mascarons', 'bancs', 'candelabres')) or any('modele' in g for g in cfg.get('cavaliers', [])) else None; self.murs_contour = []; self.ferme = 'contour' in cfg['terre']
        if self.ferme: self.arret = self.terre = decale(self.contour(cfg['terre']['contour']), 0.22, True); self.arret = self.arret + self.arret[:1]; self.masque = B.p.masque([self.terre]); return
        self.arret = decale([l(p) for p in cfg['terre']['bord']], 0.22); x0, x1, y0, y1 = B.p.cadre; F = [l(p) for p in cfg['terre'].get('fond', [])] or [(x0, self.arret[-1][1]), (x0, self.arret[0][1])]
        self.terre = self.arret + F; self.masque = B.p.masque([self.terre])

    # --------------------------------------------------------------- sol
    def contour(self, C):
        """T824 : toute la terre en un contour fermé, le fleuve à sa droite (sens direct) : lignes nues `{"bord": [...]}`, parapets `{"mur": [...], "pied"...}`, qui se dessinent du
        même coup, et rives d'un pont de pierre `{"pont": i, "cote": "g" ou "d"}`. Une île et ses ponts tiennent donc à la même feuille de sol que les quais."""
        P = []
        for e in C:
            L = self.ponts[e['pont']].rive('gd'.index(e['cote'])) if 'pont' in e else [self.l(p) for p in e.get('mur', e.get('bord'))]
            if 'mur' in e: self.murs_contour.append((L, e))
            P += L
        return [p for i, p in enumerate(P) if math.dist(p, P[i - 1]) > 0.05]

    def ajuster(self, c):
        """Un contour lu au quart de mètre, recalé sur le bord exact de la terre."""
        A = self.arret; cum = [0.0]
        for a, b in zip(A, A[1:]): cum.append(cum[-1] + math.dist(a, b))
        def pres(p):
            r = None
            for i, (a, b) in enumerate(zip(A, A[1:])):
                L = math.dist(a, b); t = max(0.0, min(1.0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L ** 2)); q = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); d = math.dist(p, q)
                if d < 0.75 and (r is None or d < r[0]): r = (d, cum[i] + t * L, q)
            return r
        R = [(p, pres(p)) for p in c]; out = []
        for (p, a), (q, b) in zip(R, R[1:] + R[:1]):
            out.append(a[2] if a else p)
            if a and b and self.ferme and abs(a[1] - b[1]) > 3 * math.dist(p, q) + 3: continue
            if a and b: k = [A[i] for i in range(len(A)) if min(a[1], b[1]) + 0.05 < cum[i] < max(a[1], b[1]) - 0.05]; out += k if a[1] < b[1] else k[::-1]
        return [p for i, p in enumerate(out) if math.dist(p, out[i - 1]) > 0.02]

    def dalles(self, m, tol=0.4, mini=6.0): return [(self.ajuster(e), t) for e, t in self.B.p.contours(m & self.masque, tol, mini)]

    def nappe(self, sol, uv, a, b):
        """La chaussée à plat entre les y `a` et `b`."""
        if self.ferme:
            # contour quelconque : coupé en triangles d'abord, puis chaque triangle à la bande
            for t in oreilles(self.terre):
                P = couper_y(couper_y([self.terre[i] for i in t], b, True), a, False)
                for i in range(1, len(P) - 1): q = (P[0], P[i], P[i + 1]); sol.face([(*p, 0.0) for p in q], (0, 0, 1), uv=[uv(*p) for p in q]) if abs(aire_s(q)) > 1e-4 else None
            return
        P = couper_y(couper_y(self.terre, b, True), a, False)
        for t in oreilles(P): sol.face([(*P[i], 0.0) for i in t], (0, 0, 1), uv=[uv(*P[i]) for i in t])

    # --------------------------------------------------------------- outils
    def libre(self, x, y): return self.B.p.lire(self.masque, x, y)

    def passe_mur(self, x, y):
        """Moins de 6 m derrière le parapet, côté fleuve : le parapet arrête déjà, rien à fermer."""
        L = self.arret; return not self.libre(x, y) and any(dist_seg((x, y), a, b) < 6 for a, b in zip(L, L[1:]))

    def cloison(self, a, b, e, tag, z, bord=True):
        L = math.dist(a, b); self.B.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, e, tag, z, (b[0] - a[0]) / L, (b[1] - a[1]) / L)
        if bord: self.bords.append((*a, *b))

    def pres_aire(self, a, b, d=3.0):
        n = max(1, int(math.dist(a, b) / 2)); return any(PLN.dans_boite(q, *melange(a, b, i / n), -d) for q in self.B.aire for i in range(n + 1))

    def surface(self, P, z, c, M=None, pas=None, bordure=None):
        """Sol nu ; `pas` : par carreaux de ce côté, chacun à peine d'un autre ton ; `bordure` : la hauteur de son chant."""
        M = M or self.Q
        X, Y = [p[0] for p in P], [p[1] for p in P]; G = lambda V: [min(V) + (max(V) - min(V)) * i / n for n in [max(1, round((max(V) - min(V)) / pas))] for i in range(n + 1)] if pas else [min(V), max(V)]
        for y0, y1 in zip(G(Y), G(Y)[1:]):
            R = couper_y(couper_y(P, y1, True), y0, False) if pas else P
            for x0, x1 in zip(G(X), G(X)[1:]):
                q = [(v, u) for u, v in couper_y(couper_y([(v, u) for u, v in R], x1, True), x0, False)] if pas else R; q = [p for i, p in enumerate(q) if math.dist(p, q[i - 1]) > 0.02]
                if len(q) < 3 or abs(aire_s(q)) < 0.05: continue
                k = 0.94 + 0.12 * hasard(x0, y0) if pas else 1.0
                for t in oreilles(q): M.plan([(*q[i], z) for i in t], teinte(c, k), (0, 0, 1))
        for a, b in zip(P, P[1:] + P[:1]) if bordure else (): n = (b[1] - a[1], a[0] - b[0]) if aire_s(P) > 0 else (a[1] - b[1], b[0] - a[0]); M.plan([(*a, z - bordure), (*b, z - bordure), (*b, z), (*a, z)], (150, 146, 136), (*n, 0))

    # --------------------------------------------------------------- quais
    def parapet(self, L, pied, solide=True, garde=True, M=None, pont=False, dos=False, corniche=0.0, pas=11.0, assise=False):
        """Mur de quai le long de `L`, le fleuve à sa droite : parapet de 42 cm, tablette et cordon en saillie, mur jusqu'à `pied` ; `pas` : longueur d'un tronçon près de l'aire ; `assise` (T826) : le dessous du parapet, à -5 cm, pour qu'il ne laisse pas de fente quand la caméra l'ouvre ; `pont` : sous le cordon, la seule bande d'ombre de la corniche ; `corniche` (T824) : sa saillie au-delà du nu ; son dessus passe sous le parapet, au ras du pavé : ouvert devant la caméra (decor/devant.ts), il ne laisse pas de bande flottante."""
        M = M or self.Q; D = {d: decale(L, d) for d in (-0.05, 0.0, 0.35, 0.42, 0.47, 0.5, *([0.42 + corniche, 0.32 + corniche] if corniche else []))}
        for i, (a, b) in enumerate(zip(L, L[1:])):
            l = math.dist(a, b); s = ((b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0); I = (-s[0], -s[1], 0); pres = self.pres_aire(a, b, 6.0); n = max(1, math.ceil(l / (pas if pres and not corniche else 40.0))); P = lambda d, t: melange(D[d][i], D[d][i + 1], t)
            for k in range(n):
                u, v = k / n, (k + 1) / n; m = P(0.0, (u + v) / 2); g = 0.98 + 0.04 * hasard(*m); f = lambda d, z0, z1, c, w: M.plan([(*P(d, u), z0), (*P(d, v), z0), (*P(d, v), z1), (*P(d, u), z1)], teinte(c, g), w); h = lambda d, e, z, c: M.plan([(*P(d, u), z), (*P(d, v), z), (*P(e, v), z), (*P(e, u), z)], teinte(c, g), (0, 0, 1))
                if garde and pres: f(0.0, 0.0, 0.14, teinte(PIERRE, 0.72), I); f(0.0, 0.14, 1.0, PIERRE, I); f(-0.05, 1.0, HAUT, PALE, I)
                if garde: f(0.47, 1.0, HAUT, PALE, s); h(-0.05, 0.47, HAUT, PALE)
                if assise and pres: h(0.0, 0.42, -0.05, teinte(PIERRE, 0.72))
                if dos: f(0.0, pied, 0.0, PIERRE, I)
                if corniche:
                    d, e = 0.42 + corniche, 0.32 + corniche; f(d, -0.10, -0.03, PALE, s); X = lambda a, za, b, zb, c, w: M.plan([(*P(a, u), za), (*P(a, v), za), (*P(b, v), zb), (*P(b, u), zb)], teinte(c, g), w)
                    X(e, -0.24, d, -0.10, teinte(PALE, 0.9), (s[0], s[1], -0.7)); X(d, -0.03, 0.0, 0.005, PALE, (0, 0, 1)); f(0.42, -0.02, 1.0, PIERRE, s); f(0.42, pied, -0.03, teinte(PIERRE, 0.78), s); continue
                f(0.5, -0.16, 0.06, PALE, s); h(0.0 if not garde else 0.42, 0.5, 0.06, PALE); f(0.42, 0.06 if not garde else -0.16, 1.0 if garde else 0.06, PIERRE, s)
                # le mur s'assombrit vers le bas : pierre claire, puis pied noirci par les crues
                if pont: f(0.42, pied, -0.16, teinte(PIERRE, 0.7), s); continue
                bas = pied + 0.9; f(0.42, bas, -0.16, teinte(PIERRE, 0.93), s); f(0.42, pied, bas, melange(SOMBRE, MOUILLE, 0.35), s)
            if garde:
                a_, b_ = P(0.35, 0), P(0.35, 1)
                if solide and self.pres_aire(a, b): self.cloison(a_, b_, 0.35, 'zone-parapet', HAUT)
                self.B.ombre_poly([D[0.0][i], D[0.0][i + 1], D[0.47][i + 1], D[0.47][i]], HAUT)
        if garde:
            for i, k in ((0, -1), (-1, 1)): a, b = L[i], L[i + k * -1 if i == -1 else 1]; t = ((L[1][0] - L[0][0]) * -1, (L[1][1] - L[0][1]) * -1) if i == 0 else (L[-1][0] - L[-2][0], L[-1][1] - L[-2][1]); M.plan([(*D[-0.05][i], 0), (*D[0.47][i], 0), (*D[0.47][i], HAUT), (*D[-0.05][i], HAUT)], PALE, (*t, 0))

    def quai_bas(self, mur, bord, z=QUAI, pas=14.0, nuance=None):
        """Berge pavée du pied du mur à sa bordure, par taches de `pas` m ; `mur` et `bord` en mètres du jeu, d'ouest en est.
        `nuance` [x0, x1] : là, le pavé est celui de `quai_vie.py`."""
        fm, fb = ([[p[0] for p in L], [p[1] for p in L]] for L in (mur, bord)); X0, X1 = max(mur[0][0], bord[0][0]), min(mur[-1][0], bord[-1][0]); X = sorted({X0, X1, *[p[0] for p in mur + bord if X0 < p[0] < X1], *(nuance or []), *np.arange(X0 + pas, X1 - pas / 2, pas).tolist()})
        m, b = lambda x: float(np.interp(x, *fm)), lambda x: float(np.interp(x, *fb)); s = 1 if b((X0 + X1) / 2) > m((X0 + X1) / 2) else -1; l, M = self.l, self.Q; N = (*np.subtract(l((0, s)), l((0, 0))), 0)
        for u, v in zip(X, X[1:]):
            if v - u < 0.05: continue
            e = [b(u) - 0.7 * s, b(v) - 0.7 * s]; q = lambda x, y, z_: (*l((x, y)), z_)
            for i in range(0 if nuance and nuance[0] <= (u + v) / 2 <= nuance[1] else 2):
                y = lambda x, w, k: m(x) + (w - m(x)) * k / 2; g = 0.93 + 0.14 * hasard(u, i); M.plan([q(u, y(u, e[0], i), z), q(v, y(v, e[1], i), z), q(v, y(v, e[1], i + 1), z), q(u, y(u, e[0], i + 1), z)], teinte(PAVE_BAS, g), (0, 0, 1))
            M.plan([q(u, e[0], z), q(v, e[1], z), q(v, b(v), z), q(u, b(u), z)], PALE, (0, 0, 1)); w = EAU + 0.45
            for z0, z1, c in ((w, z, PIERRE), (EAU - 0.4, w, MOUILLE)): M.plan([q(u, b(u), z0), q(v, b(v), z0), q(v, b(v), z1), q(u, b(u), z1)], c, N)

    def escalier(self, haut, bas, large, n, z=QUAI):
        """Volée droite de `haut` (sol du quai) à `bas` (quai bas), sur `large` mètres à droite du sens de descente."""
        a, b = self.l(haut), self.l(bas); L = math.dist(a, b); R = Repere(self.Q, *a, math.atan2(b[1] - a[1], b[0] - a[0])); g = L / n; h = (SLAB_H - z) / n
        for i in range(n):
            y = SLAB_H - h * (i + 1); c = teinte(PALE if i % 2 else PIERRE, 0.97); R.plan([(i * g, -large, y), (i * g + g, -large, y), (i * g + g, 0, y), (i * g, 0, y)], c, (0, 0, 1)); R.plan([(i * g, -large, y), (i * g, 0, y), (i * g, 0, y + h), (i * g, -large, y + h)], teinte(SOMBRE, 1.05), (1, 0, 0))

    # --------------------------------------------------------------- bâti nu
    def masse(self, g):
        """Volume plein : soubassement, mur, corniche, comble en retrait et baies sombres ; `rez` : teinte d'un rez-de-chaussée de pierre, percé comme les étages. `poly` tourne dans le sens direct."""
        P = [self.l(p) for p in g['poly']]; P = P if aire_s(P) > 0 else P[::-1]; M = self.B.V; z0, e = g.get('pied', 0.0), g['egout']; t = tuple(g.get('teinte', (214, 203, 180))); bas = min(e, z0 + g.get('socle', 1.2)); n = len(P); toit = tuple(g.get('toit', ARDOISE))
        vers = [np.subtract(self.l(v), self.l((0, 0))) for v in g.get('vers', [])]; S = decale(P, 0.45, True); cs = z0 + e - (0.9 if e > 6 else 0.3); som = z0 + e
        h, ret = g.get('comble', (0.0, 0.0)); T = decale(P, -ret, True) if h else P; cotes, faits = g.get('cotes', {}), set()
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; L = math.dist(a, b)
            if L < 0.05: continue
            u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); N = (u[1], -u[0], 0)
            if vers and all(v @ np.array(N[:2]) < -0.15 for v in vers): continue
            if g.get('sculpte'): q = (N[0] * 0.3, N[1] * 0.3); self.cloison((a[0] - q[0], a[1] - q[1]), (b[0] - q[0], b[1] - q[1]), 0.3, 'zone-facade', e); continue      # T825 : le solide seul, `cite.piliers` le dessine
            front = cotes.get(str(i), cotes.get('*'))
            if front is not None:                                              # T824 : ce côté est un mur mitoyen nu (`pignon`), ou une façade que le lieu dessine lui-même
                if front != 'pignon': self.fronts.append(dict(a=a, b=b, ta=T[i], tb=T[(i + 1) % n], som=som, h=h, ret=ret, de=front, suite=(P[0], i), pied=z0, mans=g.get('mansarde')))
                if isinstance(front, dict) or 'mansarde' in g and front != 'pignon': faits.add(i)
            f = lambda s0, s1, d, y0, y1, c, w=N: M.plan([(a[0] + u[0] * s0 + N[0] * d, a[1] + u[1] * s0 + N[1] * d, y0), (a[0] + u[0] * s1 + N[0] * d, a[1] + u[1] * s1 + N[1] * d, y0), (a[0] + u[0] * s1 + N[0] * d, a[1] + u[1] * s1 + N[1] * d, y1), (a[0] + u[0] * s0 + N[0] * d, a[1] + u[1] * s0 + N[1] * d, y1)], c, w)
            k = max(1, math.ceil(L / 24)) if front in (None, 'pignon') else 0
            for j in range(k): f(L * j / k, L * (j + 1) / k, 0, z0 if front else bas, som if front else cs, teinte(t, 0.97 + 0.06 * hasard(a[0] + j, a[1])))
            if front is None:
                f(0, L, 0.12, z0, bas, tuple(g['rez']) if 'rez' in g else teinte(t, 0.86)); M.plan([(a[0] + N[0] * 0.12, a[1] + N[1] * 0.12, bas), (b[0] + N[0] * 0.12, b[1] + N[1] * 0.12, bas), (*b, bas), (*a, bas)], t, (0, 0, 1))
            if front is None or isinstance(front, str) and front != 'pignon':
                c, d = S[i], S[(i + 1) % n]; M.plan([(*c, cs + 0.35), (*d, cs + 0.35), (*d, som), (*c, som)], teinte(t, 1.05), N); M.plan([(*a, cs), (*b, cs), (*d, cs + 0.35), (*c, cs + 0.35)], teinte(t, 0.72), (*N[:2], -1)); M.plan([(*c, som), (*d, som), (*b, som), (*a, som)], teinte(t, 1.05), (0, 0, 1))
            if front is None and 'baies' in g and L > 5:
                pas, large, niv = g['baies']; m = int((L - 1.5) / pas); o = (L - m * pas) / 2
                for y0, y1 in niv:
                    for j in range(m): s = o + pas * (j + 0.5); f(s - large / 2, s + large / 2, 0.16 if 'rez' in g and z0 + y0 < bas else 0.06, z0 + y0, z0 + y1, BAIE)
                    # T826, `croisee` : le chambranle clair et la croisée de bois, pour un mur vu de près
                    for j in range(m if g.get('croisee') else 0): s = o + pas * (j + 0.5); f(s - large / 2 - 0.2, s + large / 2 + 0.2, 0.04, z0 + y0, z0 + y1 + 0.2, teinte(t, 1.09)); f(s - 0.05, s + 0.05, 0.08, z0 + y0, z0 + y1, PALE); f(s - large / 2, s + large / 2, 0.08, z0 + y0 + (y1 - y0) * 0.68, z0 + y0 + (y1 - y0) * 0.68 + 0.09, PALE)
                    if m: f(0.3, L - 0.3, 0.1, z0 + y0 - 0.45, z0 + y0 - 0.2, teinte(t, 1.05))
            if 'colonnes' in g and np.dot(vers[0], N[:2]) > 0.9:                    # T822 : avant-corps, `colonnes` [nombre, pied, tête], et une figure sur l'attique au-dessus de chacune
                m, y0, y1 = g['colonnes']
                for j in range(m):
                    s = 0.8 + (L - 1.6) * j / (m - 1); x, y = (a[c] + u[c] * s + N[c] * 0.55 for c in (0, 1)); M.prisme(x, y, 0.5, 0.42, z0 + y0, z0 + y1, 6, teinte(t, 1.08)); M.prisme(x, y, 0.42, 0.2, som, som + 2.3, 5, teinte(t, 0.95))
                f(0, L, 1.1, z0 + y1, z0 + y1 + 0.8, teinte(t, 1.06)); M.plan([(a[0], a[1], z0 + y1), (b[0], b[1], z0 + y1), (b[0] + N[0] * 1.1, b[1] + N[1] * 1.1, z0 + y1), (a[0] + N[0] * 1.1, a[1] + N[1] * 1.1, z0 + y1)], teinte(t, 0.6), (0, 0, -1))
            if g.get('solide') and self.pres_aire(a, b, 1.0): q = (N[0] * 0.3, N[1] * 0.3); self.cloison((a[0] - q[0], a[1] - q[1]), (b[0] - q[0], b[1] - q[1]), 0.3, 'zone-facade', e)
        if h:
            for i in range(n): a, b, c, d = P[i], P[(i + 1) % n], T[(i + 1) % n], T[i]; L = math.dist(a, b); M.plan([(*a, som), (*b, som), (*c, som + h), (*d, som + h)], toit, ((b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0.5)) if L > 0.05 and i not in faits else None
        self.surface(T, som + h, teinte(toit, 1.08), M); self.B.ombre_poly(P, z0 + e + h * 0.6)

    def rangee(self, g):
        """Une rangée d'immeubles nus derrière la ligne `ligne` (bâti à sa droite) : largeurs et hauteurs tirées une fois pour toutes."""
        L = g['ligne']; larg, (h0, h1), prof = g.get('large', 17.0), g['egout'], g.get('prof', 12.0)
        # T824, `pignons` : aux deux bouts, `vers` ôtait le mur de côté et le comble restait en l'air, vu de biais
        def flanc(a, b, K):
            l = math.dist(a, b); return dict(vers=g['vers'] + [[k * (b[0] - a[0]) / l, k * (b[1] - a[1]) / l] for k in K], cotes={**g.get('cotes', {}), **{'1' if k > 0 else '3': 'pignon' for k in K}}) if K and g.get('pignons') else {}
        # T824, `mitoyens` : entre deux maisons de la rangée, le mur nu ; peint, il montrait des fenêtres sur la maison d'à côté et coûtait cinq fois plus
        mur = lambda i, n, deb, fin: {k: 'pignon' for k, v in (('3', i or not deb), ('1', i < n - 1 or not fin)) if v} if g.get('mitoyens') else {}
        for a, b in zip(L, L[1:]):
            l = math.dist(a, b); n = max(1, round(l / larg)); u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); s = (u[1], -u[0])
            for i in range(n):
                p, q = melange(a, b, i / n), melange(a, b, (i + 1) / n); k = hasard(*p); t = teinte(g.get('teinte', (214, 203, 180)), 0.9 + 0.14 * hasard(p[1], p[0]))
                self.masse({**g, 'poly': [p, q, (q[0] + s[0] * prof, q[1] + s[1] * prof), (p[0] + s[0] * prof, p[1] + s[1] * prof)], 'egout': h0 + (h1 - h0) * k, 'teinte': t, **({'comble': g['combles'][int(hasard(p[1], i) * len(g['combles']))]} if 'combles' in g else {}), **flanc(a, b, [-1] * (a is L[0] and not i) + [1] * (b is L[-1] and i == n - 1)), **({'cotes': {**g['cotes'], **mur(i, n, a is L[0], b is L[-1]), **({'3': g['bouts']} if a is L[0] and not i else {}), **({'1': g['bouts']} if b is L[-1] and i == n - 1 else {})}} if 'bouts' in g else {})})

    def dome(self, g):
        """Tambour, coupole et lanternon à seize pans."""
        x, y = self.l(g['centre']); M, r, z0, z1, z2 = self.B.V, g['rayon'], g['pied'], g['tambour'], g['haut']; t = tuple(g.get('teinte', (214, 203, 180))); h = z2 - z1 - 6
        M.prisme(x, y, r, r, z0, z1, 16, t); M.prisme(x, y, r + 0.6, r + 0.6, z1 - 0.8, z1, 16, teinte(t, 1.05), True)
        for i in range(16): a = math.pi * (i + 0.5) / 8; R = Repere(M, x, y, a); R.plan([(r + 0.05, -0.9, z0 + 2), (r + 0.05, 0.9, z0 + 2), (r + 0.05, 0.9, z1 - 2), (r + 0.05, -0.9, z1 - 2)], BAIE, (1, 0, 0))
        for i in range(5): a, b = math.pi / 2 * i / 5.6, math.pi / 2 * (i + 1) / 5.6; M.prisme(x, y, r * math.cos(a), r * math.cos(b), z1 + h * math.sin(a), z1 + h * math.sin(b), 16, ARDOISE)
        zt = z1 + h * math.sin(math.pi / 2 * 5 / 5.6); M.prisme(x, y, 1.7, 1.7, zt - 0.5, zt + 3.4, 8, t); M.prisme(x, y, 1.9, 0.0, zt + 3.4, zt + 6.5, 8, ARDOISE)

    def passerelle(self, g):
        """T824 : la passerelle des Arts vue du pont voisin : tablier de bois, sept arcs d'acier minces, piles, garde-corps en deux traits et ses montants.
        Vu à plus de 300 m, à contre-jour : acier sombre, rive et arcs un peu grossis, sinon ils tombent sous le pixel."""
        ACIER = (52, 54, 52)
        A, E = self.l(g['axe'][0]), self.l(g['axe'][1]); L = math.dist(A, E); R = Repere(self.B.V, *A, math.atan2(E[1] - A[1], E[0] - A[0])); W = g['large'] / 2; (t0, t1), n = g['arcs'], g['travees']; w = (t1 - t0) / n
        R.plan([(0, -W, SLAB_H), (L, -W, SLAB_H), (L, W, SLAB_H), (0, W, SLAB_H)], (172, 144, 112), (0, 0, 1)); R.plan([(0, -W, -0.4), (L, -W, -0.4), (L, W, -0.4), (0, W, -0.4)], SOUS, (0, 0, -1))
        for i in range(n + 1): t = t0 + w * i; R.bloc(t - 0.9, -W - 0.4, t + 0.9, W + 0.4, EAU - 0.4, -3.6, PIERRE, 'hsnoe')
        for k in (-1, 1):
            f = lambda a, b, za, zb, h, c: R.plan([(a, k * W, za), (b, k * W, zb), (b, k * W, zb + h), (a, k * W, za + h)], c, (0, k, 0))
            f(0, L, -0.75, -0.75, 0.75 + SLAB_H, ACIER); f(0, L, 0.94, 0.94, 0.16, BRONZE); f(0, L, 0.3, 0.3, 0.06, BRONZE)
            for i in range(round(L / 6) + 1): t = min(L - 0.06, i * 6.0); f(t, t + 0.06, SLAB_H, SLAB_H, 1.0, BRONZE)
            for i in range(n):
                z = lambda s: -3.7 + 3.0 * (1 - (2 * s - 1) ** 2)
                for j in range(6): f(t0 + w * (i + j / 6), t0 + w * (i + (j + 1) / 6), z(j / 6), z((j + 1) / 6), 0.65, ACIER)
                for j in (1, 7): t = t0 + w * (i + j / 8); f(t - 0.15, t + 0.15, z(j / 8), z(j / 8), -0.4 - z(j / 8), ACIER)

    def grille(self, g):
        """Grille de fer sur un bahut de pierre."""
        L = [self.l(p) for p in g['ligne']]; M = self.B.V; hb, h, pas = g.get('bahut', 0.6), g.get('haut', 2.4), g.get('pas', 0.6); fer = (58, 62, 58)
        for a, b in zip(L, L[1:]):
            l = math.dist(a, b); R = Repere(M, *a, math.atan2(b[1] - a[1], b[0] - a[0])); z = SLAB_H
            R.bloc(0, -0.22, l, 0.22, 0.0, z + hb - 0.1, PIERRE, 'sn'); R.bloc(-0.05, -0.27, l + 0.05, 0.27, z + hb - 0.1, z + hb, PALE, 'hsnoe')
            if g.get('planche') and self.SC: self.SC.grille(a, b, z + hb, h)
            for y in () if g.get('planche') else (z + hb + 0.15, z + h - 0.25): R.bloc(0, -0.025, l, 0.025, y, y + 0.05, fer, 'hsn')
            n = max(1, round(l / pas))
            for i in range(0 if g.get('planche') else n + 1):
                s = l * i / n; gros = i % 9 == 0; e = 0.05 if gros else 0.016; y = z + h + (0.12 if gros else 0.0)
                for k in (-1, 1): R.plan([(s - e, 0.03 * k, z + hb), (s + e, 0.03 * k, z + hb), *([(s + e, 0.03 * k, y - 0.14), (s, 0.03 * k, y), (s - e, 0.03 * k, y - 0.14)] if gros else [(s + e, 0.03 * k, y), (s - e, 0.03 * k, y)])], fer, (0, k, 0))
            if 'or' in g: self.dorer(R, l, n, z, hb, h, g['or'])
            if self.pres_aire(a, b): self.cloison(a, b, 0.25, 'zone-grille', h)
            self.B.ombre_poly([R.p(0, -0.22), R.p(l, -0.22), R.p(l, 0.22), R.p(0, 0.22)], hb)

    def dorer(self, R, l, n, z, hb, h, o):
        """T825, `or` d'une grille : pointes et frise dorées ; `motif` : l'écu couronné, haut de `motif` mètres, au milieu du vantail ;
        `rinceaux` [[s, demi-largeur, hauteur]...] : couronnement de volutes ; `pilastres` [s...] : montants à panneaux dorés."""
        or_ = (214, 170, 70); D = lambda k, *P: R.plan([(s, 0.05 * k, y) for s, y in P], or_, (0, k, 0))
        for k in (-1, 1):
            for i in range(n + 1): s = l * i / n; y = z + h - 0.02; D(k, (s - 0.07, y), (s + 0.07, y), (s, y + 0.3))
            for i in range(m := max(1, round(l / 1.1))): s, p = l * (i + 0.5) / m, l / m; y = z + h - 0.62; D(k, (s - p * 0.36, y), (s, y - 0.13), (s + p * 0.36, y), (s, y + 0.13))
            for s in o.get('pilastres', []):
                for u, v in ((s - 0.15, s - 0.11), (s + 0.11, s + 0.15)): R.plan([(u, 0.05 * k, z + hb), (v, 0.05 * k, z + hb), (v, 0.05 * k, z + h), (u, 0.05 * k, z + h)], (58, 62, 58), (0, k, 0))
                for i in range(q := max(2, round((h - hb) / 1.3))): y, e = z + hb + (h - hb) * (i + 0.5) / q, (h - hb) / q * 0.40; D(k, (s, y - e), (s + 0.075, y), (s, y + e), (s - 0.075, y)); D(k, (s - 0.10, y - 0.05), (s + 0.10, y - 0.05), (s + 0.10, y + 0.05), (s - 0.10, y + 0.05))
            for s, w, haut in o.get('rinceaux', []): self.rinceaux(R, k, s, w, z + h, haut, bool(o.get('motif')))
            if not o.get('motif'): continue
            m, r = l / 2, o['motif'] / 4; y = z + h + r * 1.1; T = [(m + r * math.cos(math.pi * i / 6), y + r * 1.15 * math.sin(math.pi * i / 6)) for i in range(12)]; D(k, *T)
            R.plan([(m + (s - m) * 0.7, 0.07 * k, y + (q - y) * 0.7) for s, q in T], (38, 52, 96), (0, k, 0)); D(k, (m - r * 0.75, y + r * 1.25), (m + r * 0.75, y + r * 1.25), (m + r * 0.85, y + r * 1.6), (m - r * 0.85, y + r * 1.6))
            for i in range(5): s = m + r * 0.36 * (i - 2); D(k, (s - r * 0.17, y + r * 1.6), (s + r * 0.17, y + r * 1.6), (s, y + r * (2.5 if i % 2 == 0 else 2.1)))
            for e in (-1, 1): D(k, (m + e * r * 0.8, y - r * 0.9), (m + e * r * 2.6, z + h), (m + e * r * 1.9, y - r * 0.2), (m + e * r * 1.0, y + r * 0.3))
            for i in range(3): s, q = m + r * 0.3 * (i - 1), y + (r * 0.25 if i != 1 else -r * 0.25); R.plan([(s - 0.09, 0.08 * k, q), (s, 0.08 * k, q - 0.12), (s + 0.09, 0.08 * k, q), (s, 0.08 * k, q + 0.14)], or_, (0, k, 0))

    @staticmethod
    def rinceaux(R, k, s, w, z, haut, ecu):
        """Couronnement de fer doré, symétrique autour de `s` : une grande courbe qui retombe vers les piliers, des volutes dessous, des feuilles dessus ; fleuron au milieu sans écu."""
        def ruban(P, e0, e1):
            for i, (a, b) in enumerate(zip(P, P[1:])):
                l = math.dist(a, b); n = ((a[1] - b[1]) / l, (b[0] - a[0]) / l); f, g = (e0 + (e1 - e0) * j / (len(P) - 1) for j in (i, i + 1)); c = teinte((206, 162, 66), 0.80 + 0.34 * abs(n[1]))
                R.plan([(a[0] - n[0] * f, 0.06 * k, a[1] - n[1] * f), (b[0] - n[0] * g, 0.06 * k, b[1] - n[1] * g), (b[0] + n[0] * g, 0.06 * k, b[1] + n[1] * g), (a[0] + n[0] * f, 0.06 * k, a[1] + n[1] * f)], c, (0, k, 0))
        x0 = 0.62 if ecu else 0.0
        for g in (-1, 1):
            X = lambda x, y: (s + g * (x0 + (w - x0) * x), z + haut * y); C = lambda x: 0.16 + 0.84 * (0.5 + 0.5 * math.cos(math.pi * min(1, x * 1.08))); ruban([X(i / 9, C(i / 9)) for i in range(10)], 0.055, 0.035)
            for x, r, t in ((0.20, 0.27, 1), (0.53, 0.20, -1), (0.82, 0.12, 1)):      # volutes : une spirale d'un tour un quart
                r *= haut; o = X(x, 0); o = (o[0], z + max(r + 0.04, haut * C(x) - r - 0.05)); ruban([(o[0] + g * t * r * (1 - 0.8 * i / 11) * math.cos(2.2 + 0.72 * i), o[1] + r * (1 - 0.8 * i / 11) * math.sin(2.2 + 0.72 * i)) for i in range(12)], 0.045, 0.02)
            for x in (0.12, 0.36, 0.60, 0.84): a = X(x, C(x)); ruban([a, (a[0] + g * 0.05, a[1] + 0.16 * haut), (a[0] + g * 0.17, a[1] + 0.24 * haut)], 0.05, 0.008)
        if not ecu: ruban([(s, z + haut), (s, z + haut * 1.45)], 0.05, 0.02); [ruban([(s, z + haut * 1.08), (s + g * 0.13, z + haut * 1.25), (s + g * 0.10, z + haut * 1.38)], 0.04, 0.015) for g in (-1, 1)]

    # --------------------------------------------------------------- pont à arcs métalliques
    def pont(self, g):
        """Passerelle à arcs de métal : platelage de planches, garde-corps à croisillons et son ombre, arcs, montants, piles de pierre, lanternes et bancs. `axe`
        va d'une rive à l'autre ; t le long, u à gauche."""
        A, E = self.l(g['axe'][0]), self.l(g['axe'][1]); L = math.dist(A, E); R = Repere(self.B.V, *A, math.atan2(E[1] - A[1], E[0] - A[0]), self.B.solide); K = Repere(self.Q, *A, R.rot); W = g['large'] / 2; z = SLAB_H; V = self.B.V
        bois = tuple(g.get('bois', (196, 171, 132))); garde = W - 0.22; n = g.get('planches', 30); b = 2 * garde / n; r = np.random.RandomState(822)
        for i in range(0 if 'feuille' in g else n):                           # T822 : `feuille`, le platelage est peint et posé par `institut.py`
            u = -garde + b * i; t = -5.5 * r.rand(); fil = 0.95 + 0.1 * r.rand()
            while t < L:
                l = 5.6 + 2.2 * r.rand(); q, s = max(0.0, t), min(L, t + l); t += l
                if s - q < 0.05: continue
                # le milieu, où l'on marche, est plus clair ; les bords gardent la poussière
                c = teinte(melange(bois, (178, 166, 144), 0.35 * r.rand()), fil * (0.91 + 0.17 * r.rand()) * (1.03 - 0.12 * abs(2 * (i + 0.5) / n - 1) ** 3)); R.plan([(q, u, z), (s, u, z), (s, u + b - 0.02, z), (q, u + b - 0.02, z)], c, (0, 0, 1))
        R.plan([(0, -W, z - 0.05), (L, -W, z - 0.05), (L, W, z - 0.05), (0, W, z - 0.05)], teinte(bois, 0.66), (0, 0, 1)); R.plan([(0, -W, z - 0.35), (L, -W, z - 0.35), (L, W, z - 0.35), (0, W, z - 0.35)], SOUS, (0, 0, -1))
        c, s = R.c, R.s; o = lambda h, t, u: (t + (SH[0] * c + SH[1] * s) * SH[2] * h, u + (-SH[0] * s + SH[1] * c) * SH[2] * h); sg = 1 if o(1, 0, 0)[1] < 0 else -1
        nuit = ombre(teinte(bois, 0.97)); zo = z + 0.012
        def trait(p, q, e, dz=0.0):
            """Un trait d'ombre sur le platelage, borné par ses rives."""
            if min(p[1], q[1]) < -garde or max(p[1], q[1]) > garde or max(p[0], q[0]) > L or min(p[0], q[0]) < 0: return
            l = math.dist(p, q); m = (-(q[1] - p[1]) / l * e, (q[0] - p[0]) / l * e); R.plan([(p[0] + m[0], p[1] + m[1], zo + dz), (q[0] + m[0], q[1] + m[1], zo + dz), (q[0] - m[0], q[1] - m[1], zo + dz), (p[0] - m[0], p[1] - m[1], zo + dz)], nuit, (0, 0, 1))
        # garde-corps : poteaux, main courante, deux lisses, une croix par travée
        N = round(L / g.get('travee', 2.5)); p = L / N; H = z + 1.1
        for k in (-1, 1):
            u = garde * k; R.plan([(0, W * k, z - 0.4), (L, W * k, z - 0.4), (L, W * k, z + 0.04), (0, W * k, z + 0.04)], ACIER, (0, k, 0)); R.plan([(0, garde * k, z + 0.04), (L, garde * k, z + 0.04), (L, W * k, z + 0.04), (0, W * k, z + 0.04)], teinte(ACIER, 1.05), (0, 0, 1))
            for a, e in zip(np.linspace(0, L, 8), np.linspace(0, L, 8)[1:]):
                a, e = float(a), float(e); R.bloc(a, u - 0.05, e, u + 0.05, H - 0.05, H, BRONZE, 'hbsn')
                for y in (z + 0.12, H - 0.22): R.bloc(a, u - 0.018, e, u + 0.018, y, y + 0.035, BRONZE, 'hsn')
            for i in range(N + 1):
                t = p * i; R.bloc(t - 0.03, u - 0.03, t + 0.03, u + 0.03, z, H - 0.05, BRONZE, 'snoe')
                if k == sg: trait((t, u), o(1.1, t, u), 0.035)
                if i == N: continue
                for y0, y1 in ((z + 0.15, H - 0.2), (H - 0.2, z + 0.15)):
                    for d in (-1, 1): R.plan([(t, u + 0.012 * d, y0 - 0.014), (t + p, u + 0.012 * d, y1 - 0.014), (t + p, u + 0.012 * d, y1 + 0.014), (t, u + 0.012 * d, y0 + 0.014)], BRONZE, (0, d, 0))
                    if k == sg: trait(o(y0 - z, t, u), o(y1 - z, t + p, u), 0.018, 0.002)
            if k == sg: a, e = o(1.1, 0, u), o(1.1, L, u); [trait((max(0.0, q), a[1]), (min(L, q + L / 6), a[1]), 0.07, 0.004) for q in [L * i / 6 for i in range(6)]]
            a, e = R.p(0, u), R.p(L, u); self.cloison(a, e, 0.12, 'zone-balustrade', 1.2)
            for i in range(N if 'verre' in g else 0):                         # T822 : un panneau de verre par travée, derrière la croix, vu des deux côtés
                q = [(*R.p(p * i + x, u + 0.05 * k), y) for x, y in ((0.05, z + 0.17), (p - 0.05, z + 0.17), (p - 0.05, H - 0.24), (0.05, H - 0.24))]; [self.verre.face(q, (*R.v(0, d), 0), uv=[(0.5, 0.5)] * 4) for d in (-1, 1)]
        # arcs et piles
        t0, t1 = g['arcs']; m = g['travees']; pile = g.get('pile', 1.6); l = (t1 - t0 - pile * (m - 1)) / m; zi, zc = g.get('naissance', -4.3), g.get('clef', -0.62); f = zc - zi; ray = (l * l / 4 + f * f) / (2 * f); arc = lambda x: zc - ray + math.sqrt(max(0.0, ray * ray - x * x)); S = 8
        for q in range(m):
            a = t0 + (l + pile) * q; X = [a + l * i / S for i in range(S + 1)]; Z = [arc(x - a - l / 2) for x in X]
            for u in np.linspace(-W + 0.35, W - 0.35, g.get('fermes', 3)):
                u = float(u); rive = abs(u) > W - 0.5
                for x, y, zx, zy in zip(X, X[1:], Z, Z[1:]):
                    for d in (-1, 1): R.plan([(x, u + 0.1 * d, zx - 0.34), (y, u + 0.1 * d, zy - 0.34), (y, u + 0.1 * d, zy), (x, u + 0.1 * d, zx)], ACIER, (0, d, 0))
                    if rive: R.plan([(x, u - 0.16, zx - 0.34), (y, u - 0.16, zy - 0.34), (y, u + 0.16, zy - 0.34), (x, u + 0.16, zx - 0.34)], teinte(ACIER, 0.8), (0, 0, -1))
                if rive:
                    for x, zx in list(zip(X, Z))[0 if q == 0 else 1:-1]:
                        if z - 0.35 - zx > 0.35: R.bloc(x - 0.05, u - 0.05, x + 0.05, u + 0.05, zx, z - 0.35, ACIER, 'snoe')
            if q == m - 1: continue
            x = a + l + pile / 2; e = pile / 2; w = W + 0.5; zt = zi - 0.05
            for z0, z1, d, c_ in ((EAU - 0.4, EAU + 0.5, 0.18, MOUILLE), (EAU + 0.5, zt - 0.3, 0.0, PIERRE), (zt - 0.3, zt, 0.16, PALE)):
                C = [(x - e - d, -w), (x, -w - 1.5 - d), (x + e + d, -w), (x + e + d, w), (x, w + 1.5 + d), (x - e - d, w)]
                for i, (a_, b_) in enumerate(zip(C, C[1:] + C[:1])): K.plan([(*a_, z0), (*b_, z0), (*b_, z1), (*a_, z1)], c_, (b_[1] - a_[1], a_[0] - b_[0], 0))
                if d: K.plan([(*q_, z1) for q_ in C], c_, (0, 0, 1))
            for u in (-W + 0.35, W - 0.35):
                for d in (-1, 1): R.bloc(x + d * e * 0.7 - 0.08, u - 0.08, x + d * e * 0.7 + 0.08, u + 0.08, zt, z - 0.35, ACIER, 'snoe')
        for q in g.get('lampes', []): x, y = self.l(q); (self.couronne if g.get('couronne') else self.lanterne)(x, y, z); self.B.solide(x, y, 0.16, 0.16, 'zone-reverbere', 4.0); t, u = (x - A[0]) * c + (y - A[1]) * s, -(x - A[0]) * s + (y - A[1]) * c; trait((t, u), o(3.4, t, u), 0.05, 0.006); trait(o(3.3, t, u), o(3.95, t, u), 0.16, 0.006)
        for t in g.get('bancs', []): [self.banc(R, t, u, z, tuple(g.get('bois_banc', (158, 128, 92)))) for u in g.get('bancs_u', [0.0])]; a = [o(h, t + d, 0) for h in (0.05, 0.46) for d in (-1.0, 1.0)]; R.plan([(*a[0], zo), (*a[1], zo), (*a[3], zo), (*a[2], zo)], nuit, (0, 0, 1))
        P = [R.p(-0.6, -garde), R.p(L + 0.3, -garde), R.p(L + 0.3, garde), R.p(-0.6, garde)]; self.B.dalle.append((P if aire_s(P) > 0 else P[::-1], []))

    def lanterne(self, x, y, z):
        """Lanterne à couronne sur fût de fonte, 4 m."""
        p = lambda r0, r1, z0, z1, n=6, c=BRONZE, h=False: self.B.V.prisme(x, y, r0, r1, z + z0, z + z1, n, c, h)
        p(0.17, 0.14, 0, 0.5, 6, BRONZE, True); p(0.07, 0.045, 0.5, 3.1, 5); p(0.13, 0.24, 3.1, 3.62, 6, (236, 230, 206)); p(0.29, 0.1, 3.62, 3.86, 6); p(0.05, 0.0, 3.86, 4.05, 4)

    def couronne(self, x, y, z):
        """T822 : lanterne de la passerelle : fût cannelé et bagué, cage évasée aux vitres gris vert entre des arêtes de bronze, couronne ajourée."""
        p = lambda r0, r1, z0, z1, n=6, c=BRONZE, h=False: self.B.V.prisme(x, y, r0, r1, z + z0, z + z1, n, c, h)
        p(0.19, 0.17, 0, 0.32, 8, BRONZE, True); p(0.13, 0.09, 0.32, 0.8, 8, teinte(BRONZE, 1.15), True); p(0.065, 0.05, 0.8, 3.02, 6, teinte(BRONZE, 1.05)); p(0.09, 0.09, 2.86, 2.93, 6, BRONZE, True); p(0.05, 0.15, 3.02, 3.14, 6)
        p(0.13, 0.215, 3.14, 3.62, 6, (168, 178, 164)); p(0.25, 0.25, 3.62, 3.68, 6, BRONZE, True); p(0.23, 0.12, 3.68, 3.84, 6, teinte(BRONZE, 1.2)); p(0.12, 0.17, 3.84, 3.93, 6, BRONZE); p(0.045, 0.0, 3.84, 4.06, 4)
        for i in range(6):
            a = math.pi * i / 3; c, s = math.cos(a), math.sin(a); n = (-s * 0.016, c * 0.016); q = lambda r, h, k: (x + r * c + n[0] * k, y + r * s + n[1] * k, z + h); self.B.V.plan([q(0.137, 3.14, -1), q(0.137, 3.14, 1), q(0.222, 3.62, 1), q(0.222, 3.62, -1)], BRONZE, (c, s, 0))

    def banc(self, R, t, u, z, bois=(158, 128, 92)):
        """Banc court du milieu du pont : assise de bois sur deux pieds de métal."""
        for d in (-0.21, 0.02): R.bloc(t - 0.95, u + d, t + 0.95, u + d + 0.19, z + 0.4, z + 0.46, bois, 'hbsnoe')
        for d in (-0.75, 0.75): R.bloc(t + d - 0.04, u - 0.2, t + d + 0.04, u + 0.2, z, z + 0.4, BRONZE, 'snoe')
        R.solide(t, u, 0.95, 0.22, 'zone-banc', 0.46); x, y = R.p(t, u); self.B.mobilier.append(['banc', round(x, 2), round(y, 2), round(R.rot, 2)])

    # --------------------------------------------------------------- assemblage
    def batir(self):
        c, l = self.c, self.l
        for r in c['rives']:
            for m in r['murs']: self.parapet([l(p) for p in m['ligne']], m.get('pied', QUAI - 0.05), m.get('solide', True), m.get('garde', True), dos=m.get('dos', False), pas=m.get('pas', 11.0))
            for b in r.get('quai_bas', []): self.quai_bas(b['mur'], b['bord'], pas=b.get('pas', 14.0), nuance=b.get('nuance'))
        for L, m in self.murs_contour: self.parapet(L, m.get('pied', QUAI - 0.05), m.get('solide', True), m.get('garde', True), assise=m.get('assise', False))
        for p in self.ponts: p.dessiner(self); self.SC and p.lunes and self.SC.demi_lunes(p)
        if self.SC: self.SC.corniche(self.ponts)
        for g in c.get('cavaliers', []): x, y = l(g['centre']); a, b = l((0, 0)), l((1, 0)); rot = math.radians(g.get('cap', 0)) + math.atan2(b[1] - a[1], b[0] - a[0]); self.SC.henri(x, y, rot, g, self.B.solide) if g.get('modele') == 'henri4' else CV.cavalier(self.B.V, x, y, rot, g, self.B.solide); self.B.ombre_poly([(x + u * g['emprise'][0] / 2, y + v * g['emprise'][1] / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], g.get('socle', 5.6) + 2.5)
        for e in c.get('escaliers', []): self.escalier(*e)
        for s in c.get('sols', []): self.surface([l(p) for p in s['poly']], s.get('z', 0.0), tuple(s['teinte']), self.Q if s.get('pierre') else self.B.V, s.get('pas'), s.get('bordure'))
        for s in c.get('sols', []): self.B.dalle.append(([l(p) for p in s['poly']], [])) if s.get('trottoir') else None
        for g in c.get('masses', []): self.masse(g)
        for g in c.get('rangees', []): self.rangee(g)
        for a, b in c.get('colonnades', []): importlib.import_module('fronts_loin').colonnade(self.B.V, l(a), l(b))
        for g in c.get('domes', []): self.dome(g)
        for g in c.get('grilles', []): importlib.import_module('facade_seine').grille(self.B, [l(p) for p in g['ligne']], 2.7, 0.75, 0.42) if g.get('infante') else self.grille(g)
        for g in c.get('ponts', []): self.pont(g)
        for g in c.get('passerelles_loin', []): self.passerelle(g)
        if 'cite' in c: self.cite = PC.Cite(self); self.cite.dessiner(c['cite'])          # T825
        for g in c.get('ponts_loin', []):
            (xa, ya), (xb, yb) = g['axe']; L = math.dist(g['axe'][0], g['axe'][1]); d = ((xb - xa) / L, (yb - ya) / L); axe = lambda t, u: l((xa + d[0] * t - d[1] * -u, ya + d[1] * t + d[0] * -u)); n = g['arches']; w = L / n
            FQ.pont(self.Q, axe, 0.0, L, g['large'], [(w * i + 1.4, w * (i + 1) - 1.4, EAU + 1.2, -1.3) for i in range(n)], 1.4, leger=True, troncons=g.get('troncons', 8)); self.surface([axe(0, -g['large'] / 2), axe(L, -g['large'] / 2), axe(L, g['large'] / 2), axe(0, g['large'] / 2)], 0.02, (150, 144, 130), self.B.V)
        for x0, x1, n0, n1, s0, s1 in c['eau']: self.eau.face([(*l(p), EAU) for p in ((x0, n0), (x1, n1), (x1, s1), (x0, s0))], (0, 0, 1), uv=[(p[0] / HOULE, p[1] / HOULE) for p in map(l, ((x0, n0), (x1, n1), (x1, s1), (x0, s0)))])
        import quai_vie                                                            # T822 : arbres, pavé nuancé, péniches, bouquinistes, bancs, haies
        self.vie = quai_vie.Vie(self); self.vie.batir()

    def mailles(self, nom):
        # l'appareil de `t111-quai` part de `aLocal` (T390) : sans cet attribut la pierre n'a aucun joint. Ici, la place dans le repère droit du lieu
        self.Q.attrs['aLocal'] = 3; self.Q.a['aLocal'] = list(self.Q.a['position'])
        return [dict(nom=nom + '-quais', mat='t111-quai', m=self.Q), dict(nom=nom + '-seine', mat='z-seine', m=self.eau)] + ([dict(nom=nom + '-verre', mat='z-verre', m=self.verre, ordre=3)] if self.verre.n() else []) + (self.SC.mailles(nom) if self.SC else []) + (self.cite.SC.mailles(nom) if self.cite else [])

    def mats(self): return [dict(nom='z-seine', base='eau-bassin', tex={}, coul=[round(v, 4) for v in lin(SEINE)], opac=1.0)] + ([dict(nom='z-verre', base='eau-bassin', tex={}, coul=[round(v, 4) for v in lin((176, 196, 192))], opac=0.24)] if self.verre.n() else []) + (self.SC.mats() if self.SC else []) + (self.cite.SC.mats() if self.cite else [])

    def textures(self): return (self.SC.textures() if self.SC else []) + (self.cite.SC.textures() if self.cite else [])

    def copies(self): return self.SC.copies() if self.SC else []

    def eclaire(self, x, y): return any(p.g.get('candelabres') and p.dessus(x, y) for p in self.ponts)
