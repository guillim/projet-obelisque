"""Constructeur de la butte Montmartre (T1244) : sol en pente, volées de marches, murs de soutènement, balustrades, clôtures, maisons du pourtour,
arbres et mobilier. Le plan et les cotes sont dans `butte_plan.py`, les hauteurs dans `relief.json` et `terrain.json` (lieux/butte/relief.py).

Tout se dessine dans le repère du lieu (u à droite, v vers la basilique), puis `RepereLieu` remet mailles, poses et solides dans celui du jeu.
Le relief ne sert qu'à la hauteur du joueur : chaque sommet, chaque pose et chaque solide porte la sienne ici."""
import heapq
import json
import math
import os

import numpy as np

import butte_plan as BP
import butte_panorama as PN
import facades as FC
import funiculaire as FU
import halle_saint_pierre as HS
import maisons as MA
import manege as MG
import rivoli as RV
import sacre_coeur as SC
import zones_royale_platanes as PL
from brouillon import VOILE
from copies import modele
from jardin import FONTE, GRAVIER, PIERRE, PIERRE_B
from mobilier_jardin import banc, lampe, lampe_loin
from repere import RepereLieu
from sol_jardin import GRAIN_SABLE
from sol_lieu import FeuilleLieu, Occulteurs
from zones_outils import SH, Maille, ReliefRenvoi, trancher

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'butte')
MUR, COURONNE, MARCHE, CONTRE = (201, 191, 168), (214, 206, 186), (198, 191, 175), (178, 170, 153)
HUMUS = (150, 128, 90)
# plantations du square (2 janv.) : buis taillé, fond sombre des fourrés, terre des massifs, fleurs ; teintes proposées, non vérifiées sur photo
BUIS, FOURRE, TERRE = (60, 84, 46), (54, 68, 38), (104, 88, 62)
FLEURS = [(196, 52, 60), (226, 120, 150), (236, 232, 222), (232, 196, 70), (150, 96, 170)]
PELOUSE, DALLE, BITUME, PAVE, TERRASSE = (150, 172, 84), (196, 188, 170), (136, 132, 124), (148, 143, 134), (226, 212, 176)
LOIN_BASILIQUE = 110                            # m : au-delà, 4 552 triangles au lieu de 16 000
DEPASSE = 0.088                                 # un limon dépasse la pente du pied de moins que la tolérance de 9 cm


# ------------------------------------------------------------------ hauteurs
class Hauteurs:
    """Cote du sol en tout point dessiné : la grille du jeu, et autour d'elle le terrain au pas de 4 m."""
    def __init__(self):
        def lire(f): return json.load(open(os.path.join(ICI, f), encoding='utf-8'))
        g, t = lire('relief.json'), lire('terrain.json')
        self.g = np.array(g['z'], float).reshape(g['ny'], g['nx']) * 0.01; self.t = np.array(t['z'], float).reshape(t['ny'], t['nx']) * 0.01

    @staticmethod
    def _bi(z, fu, fv):
        fu, fv = np.clip(fu, 0, z.shape[1] - 1), np.clip(fv, 0, z.shape[0] - 1); i, j = np.minimum(fu.astype(int), z.shape[1] - 2), np.minimum(fv.astype(int), z.shape[0] - 2); t, w = fu - i, fv - j
        return (z[j, i] * (1 - t) + z[j, i + 1] * t) * (1 - w) + (z[j + 1, i] * (1 - t) + z[j + 1, i + 1] * t) * w

    def __call__(self, u, v):
        u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); a, b, c, d = BP.GRILLE
        r = np.where((u >= a) & (u <= c) & (v >= b) & (v <= d), self._bi(self.g, u - a, v - b), self._bi(self.t, (u - BP.DESSIN[0]) / BP.GROS, (v - BP.DESSIN[1]) / BP.GROS))
        return r if r.ndim else float(r)


def triangles(Z, tol):
    """Triangles d'une grille de hauteurs, écart vertical sous `tol` à chaque nœud, par insertion du nœud le plus faux dans une triangulation
    de Delaunay (entiers, donc exacte et déterministe) : trois fois moins de triangles qu'une découpe régulière, dont les allées en biais ne suivent pas l'axe."""
    ny, nx = Z.shape; S = [(0, 0), (nx - 1, 0), (nx - 1, ny - 1), (0, ny - 1)]; T = {}; cote = {}; tas = []; n = 0
    def pire(a, b, c):
        """(écart sur la tolérance, x, y) du nœud le plus faux du triangle."""
        (ax, ay), (bx, by), (cx, cy) = S[a], S[b], S[c]; x0, x1, y0, y1 = min(ax, bx, cx), max(ax, bx, cx), min(ay, by, cy), max(ay, by, cy); Y, X = np.ogrid[y0:y1 + 1, x0:x1 + 1]; d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        p = (bx - ax) * (Y - ay) - (X - ax) * (by - ay); q = (X - ax) * (cy - ay) - (cx - ax) * (Y - ay); e = np.where((p >= 0) & (q >= 0) & (p + q <= d), np.abs(Z[ay, ax] + (Z[by, bx] - Z[ay, ax]) * q / d + (Z[cy, cx] - Z[ay, ax]) * p / d - Z[y0:y1 + 1, x0:x1 + 1]) / tol[y0:y1 + 1, x0:x1 + 1], 0.0)
        k = int(e.argmax()); return float(e.flat[k]), x0 + k % e.shape[1], y0 + k // e.shape[1]
    def poser(a, b, c):
        nonlocal n
        t = n; n += 1; T[t] = (a, b, c); cote[a, b] = cote[b, c] = cote[c, a] = t; e, x, y = pire(a, b, c)
        if e > 1: heapq.heappush(tas, (-e, t, x, y))
    def dedans(t, x, y):
        (a, b), (c, d), (e, f) = (S[k] for k in T[t]); a -= x; b -= y; c -= x; d -= y; e -= x; f -= y
        return (a * a + b * b) * (c * f - e * d) - (c * c + d * d) * (a * f - e * b) + (e * e + f * f) * (a * d - c * b) > 0
    poser(0, 1, 2); poser(0, 2, 3)
    while tas:
        _, t, x, y = heapq.heappop(tas)
        if t not in T: continue
        creux, pile, bord = {t}, [t], []
        while pile:
            u = pile.pop(); a, b, c = T[u]
            for p, q in ((a, b), (b, c), (c, a)):
                w = cote.get((q, p))
                if w in creux: continue
                if w is not None and dedans(w, x, y): creux.add(w); pile.append(w)
                else: bord.append((u, p, q))
        bord = [(p, q) for u, p, q in bord if cote.get((q, p)) not in creux]
        for u in creux:
            a, b, c = T.pop(u)
            for k in ((a, b), (b, c), (c, a)): del cote[k]
        S.append((x, y)); k = len(S) - 1
        for p, q in sorted(bord):
            if (S[q][0] - S[p][0]) * (y - S[p][1]) - (x - S[p][0]) * (S[q][1] - S[p][1]) > 0: poser(p, q, k)
    return S, list(T.values())


def percer(m, rects):
    """Ôte d'un sol (position, normale, uv) ce qui se trouve sous des rectangles (u0, v0, u1, v1) : les marches et les murs le couvrent."""
    P, N, U = (np.array(m.a[k], float).reshape(-1, c) for k, c in (('position', 3), ('normal', 3), ('uv', 2))); S = np.concatenate([P, N, U], 1).tolist(); r = Maille({'position': 3, 'normal': 3, 'uv': 2}); vus = {}
    def couper(p, i, v, s):
        """Le polygone du côté `s` de la coordonnée `i` = v."""
        q = []
        for a, b in zip(p, p[1:] + p[:1]):
            da, db = (a[i] - v) * s, (b[i] - v) * s
            if da >= 0: q.append(a)
            if da * db < 0: t = da / (da - db); q.append([x + (y - x) * t for x, y in zip(a, b)])
        return q
    def aire(p): return abs(sum(a[0] * b[2] - b[0] * a[2] for a, b in zip(p, p[1:] + p[:1]))) / 2
    for i in range(0, len(m.idx), 3):
        polys = [[S[k] for k in m.idx[i:i + 3]]]
        for u0, v0, u1, v1 in rects:
            suite = []
            for p in polys:
                if max(q[0] for q in p) <= u0 or min(q[0] for q in p) >= u1 or max(-q[2] for q in p) <= v0 or min(-q[2] for q in p) >= v1: suite.append(p); continue
                for c, v, s in ((0, u0, -1), (0, u1, 1), (2, -v0, 1), (2, -v1, -1)):
                    d = couper(p, c, v, s)
                    if len(d) > 2 and aire(d) > 1e-4: suite.append(d)
                    p = couper(p, c, v, -s)
                    if len(p) < 3: break
            polys = suite
        for p in polys:
            n = []
            for q in p:
                k = tuple(round(x, 4) for x in q)
                if k not in vus:
                    vus[k] = len(vus); r.a['position'] += q[:3]; r.a['normal'] += q[3:6]; r.a['uv'] += q[6:]
                n.append(vus[k])
            for j in range(1, len(n) - 1): r.idx += [n[0], n[j], n[j + 1]]
    return r


# ------------------------------------------------------------------ le lieu
class Butte:
    def __init__(self, nom, fiche):
        self.nom, self.st = nom, fiche['paquet']['style']; self.rl = RepereLieu(*self.st['repere']); self.H = Hauteurs(); self.O = Occulteurs()
        # Q : pierre appareillée (joints du matériau) ; F : volumes nus, façades comprises ; P : pièces fines
        self.Q, self.F, self.P = (ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4) for _ in range(3)); self.FA = MA.Maisons(self.O, self.F, 0.4); self.FA.rez_plat = self.FA.poser_rez_plat
        self.fer = RV.Fer(); self.solides, self.mobilier, self.taches = [], [], []; self.poses = {'lampe': [], 'banc': [], 'platane': []}; self.mobiles, self.reserves = [], []

    def solide(self, x, y, hw, hh, tag, z, ca=None, sa=None):
        s = {'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': round(z, 2)}
        if ca is not None: s['ca'], s['sa'] = round(ca, 4), round(sa, 4)
        self.solides.append(s)

    def long_solide(self, a, b, demi, tag, haut, pas=6.0):
        """Un solide mince de `a` à `b`, en tronçons dont chacun porte la cote de son propre sommet."""
        L = math.dist(a, b); n = max(1, math.ceil(L / pas)); ca, sa = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        for i in range(n):
            t = (i + 0.5) / n; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; z = max(haut(i / n), haut((i + 1) / n))
            if abs(sa) < 1e-6: self.solide(x, y, L / n / 2, demi, tag, z)
            elif abs(ca) < 1e-6: self.solide(x, y, demi, L / n / 2, tag, z)
            else: self.solide(x, y, L / n / 2, demi, tag, z, ca, sa)

    # -------------------------------------------------------------- pièces qui suivent une pente
    def poutre(self, R, a, b, demi, z0, z1, c, faces='hgd', k=1.0):
        """Barre de section rectangulaire de `a` à `b` ; `z0`, `z1` : (cote en a, cote en b) du dessous et du dessus. h dessus, g et d flancs, b dessous, x bouts."""
        L = math.dist(a, b); nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L; g = lambda p, s, z: (p[0] + nx * demi * s, p[1] + ny * demi * s, z)
        if 'h' in faces: R.plan([g(a, -1, z1[0]), g(b, -1, z1[1]), g(b, 1, z1[1]), g(a, 1, z1[0])], c, (0, 0, 1), k)
        if 'b' in faces: R.plan([g(a, -1, z0[0]), g(b, -1, z0[1]), g(b, 1, z0[1]), g(a, 1, z0[0])], c, (0, 0, -1), k)
        for s, f in ((1, 'g'), (-1, 'd')):
            if f in faces: R.plan([g(a, s, z0[0]), g(b, s, z0[1]), g(b, s, z1[1]), g(a, s, z1[0])], c, (nx * s, ny * s, 0), k)
        if 'x' in faces:
            for p, w, sg in ((a, 0, -1), (b, 1, 1)): R.plan([g(p, -1, z0[w]), g(p, 1, z0[w]), g(p, 1, z1[w]), g(p, -1, z1[w])], c, (sg * ny, -sg * nx, 0), k)

    def balustrade(self, a, b, pied):
        """Balustrade de pierre posée sur la ligne `pied(t)` : dés tous les 4 m, balustres carrés entre eux, main courante."""
        L = math.dist(a, b); n = max(1, round(L / 4.0)); p = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); H = BP.HAUT_GC
        for i in range(n + 1):
            q = p(i / n); z = pied(i / n); self.poutre(self.P, (q[0] - d[0] * 0.2, q[1] - d[1] * 0.2), (q[0] + d[0] * 0.2, q[1] + d[1] * 0.2), 0.2, (z - 0.05,) * 2, (z + H + 0.06,) * 2, COURONNE, 'hgdx')
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n; z0, z1 = pied(t0), pied(t1); q0, q1 = p(t0), p(t1)
            self.poutre(self.P, q0, q1, 0.15, (z0 + H - 0.16, z1 + H - 0.16), (z0 + H, z1 + H), COURONNE, 'hgdb'); self.poutre(self.P, q0, q1, 0.14, (z0 - 0.05, z1 - 0.05), (z0 + 0.12, z1 + 0.12), COURONNE, 'hgd')
            m = max(2, round(L / n / 0.7)) - 1
            for j in range(m):
                s = t0 + (t1 - t0) * (j + 1) / (m + 1); x, y = p(s); z = pied(s); self.balustre(x, y, d, z + 0.1, z + H - 0.14)

    def balustre(self, x, y, d, z0, z1):
        """Trois faces, ventru en bas : à la caméra du jeu un balustre fait quelques pixels, et il y en a plus de cinq cents."""
        g = lambda r, k, z: (x + r * math.cos(k), y + r * math.sin(k), z); o = math.atan2(d[1], d[0]) - math.pi / 2
        for i in range(3):
            k0, k1 = o + 2 * math.pi * i / 3, o + 2 * math.pi * (i + 1) / 3; m = (k0 + k1) / 2; self.P.plan([g(0.13, k0, z0), g(0.13, k1, z0), g(0.075, k1, z1), g(0.075, k0, z1)], PIERRE_B, (math.cos(m), math.sin(m), 0.1))

    def rampe(self, a, b, z0, z1, solide=True):
        """Garde-corps de fer : montants tous les 2 m, lisse et sous-lisse, le long d'une volée."""
        L = math.dist(a, b); n = max(1, round(L / 2.0)); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); z = lambda t: z0 + (z1 - z0) * t
        for h, e in ((0.95, 0.035), (0.5, 0.02)): self.poutre(self.F, a, b, e, (z0 + h - e, z1 + h - e), (z0 + h + e, z1 + h + e), FONTE, 'hgd')
        for i in range(n + 1):
            t = i / n; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; self.poutre(self.F, (x - d[0] * 0.025, y - d[1] * 0.025), (x + d[0] * 0.025, y + d[1] * 0.025), 0.025, (z(t) - 0.1,) * 2, (z(t) + 0.95,) * 2, FONTE, 'gdx')
        if solide: self.long_solide(a, b, 0.06, 'zone-barriere', lambda t: z(t) + 1.0)

    # -------------------------------------------------------------- marches
    def volee(self, q):
        """`n` marches entre deux paliers. Le pied suit la pente ; chaque giron la coupe en son milieu, donc l'écart ne passe pas une demi-marche."""
        u0, v0, u1, v1, z0, z1, n = q; h, g = (z1 - z0) / n, (v1 - v0) / n; Q = self.Q
        # la première contremarche est à un demi-giron du bas : girons du milieu à k h, demi-giron en haut et en bas
        for k in range(n):
            v = v0 + (k + 0.5) * g; z = z0 + k * h; w = v + g if k < n - 1 else v1
            Q.plan([(u0, v, z), (u1, v, z), (u1, v, z + h), (u0, v, z + h)], CONTRE, (0, -1, 0)); Q.plan([(u0, v, z + h), (u1, v, z + h), (u1, w, z + h), (u0, w, z + h)], MARCHE, (0, 0, 1))
        Q.plan([(u0, v0, z0), (u1, v0, z0), (u1, v0 + 0.5 * g, z0), (u0, v0 + 0.5 * g, z0)], MARCHE, (0, 0, 1))
        for u, s in ((u0 + 0.175, 1), (u1 - 0.175, -1)): self.poutre(Q, (u, v0), (u, v1), 0.175, (z0 - 0.4, z1 - 0.4), (z0 + DEPASSE, z1 + DEPASSE), COURONNE, 'hgd')

    def volees(self):
        for q in BP.VOLEES: self.volee(q)
        # rampes des grandes volées ; rue Foyatier : une seule, au milieu
        for u0, v0, u1, v1, z0, z1, n in BP.VOLEES:
            if u0 == -61: self.rampe((-57.5, v0 + 0.2), (-57.5, v1 - 0.2), z0, z1)
            elif n >= 50 or (u0, u1) == (1, 8):
                for u in (u0 + 0.1, u1 - 0.1): self.rampe((u, v0 + 0.2), (u, v1 - 0.2), z0, z1)

    # -------------------------------------------------------------- murs
    def murs(self):
        H = self.H
        for ua, va, ub, vb, genre in BP.MURS:
            L = math.hypot(ub - ua, vb - va); d = ((ub - ua) / L, (vb - va) / L); nx, ny = -d[1], d[0]; demi = BP.DEMI.get(genre, 0.5); k = demi + 0.01 if genre != 'biais' else 1.08
            n = max(1, round(L / 4.0)); p = lambda t, e=0.0: (ua + (ub - ua) * t + nx * e, va + (vb - va) * t + ny * e); cote = lambda t, s: float(H(*p(t, s * k)))
            haut = lambda t: max(cote(t, 1), cote(t, -1)) + 0.14
            for i in range(n):
                t0, t1 = i / n, (i + 1) / n; a, b = p(t0), p(t1); z = (haut(t0), haut(t1))
                for s, f in ((1, 'g'), (-1, 'd')): self.poutre(self.Q, a, b, demi, (cote(t0, s) - 0.4, cote(t1, s) - 0.4), z, MUR, f)
                self.poutre(self.P, a, b, demi + 0.05, (z[0] - 0.02, z[1] - 0.02), (z[0] + 0.1, z[1] + 0.1), COURONNE, 'hgd'); self.O.boite(min(a[0], b[0]) - abs(nx) * demi, min(a[1], b[1]) - abs(ny) * demi, max(a[0], b[0]) + abs(nx) * demi, max(a[1], b[1]) + abs(ny) * demi, min(cote(t0, 1), cote(t0, -1), cote(t1, 1), cote(t1, -1)) - 1, min(z))
            for t, w in ((0, -1), (1, 1)):
                x, y = p(t); zb = min(cote(t, 1), cote(t, -1)) - 0.4; self.Q.plan([(*p(t, -demi), zb), (*p(t, demi), zb), (*p(t, demi), haut(t)), (*p(t, -demi), haut(t))], MUR, (d[0] * w, d[1] * w, 0))
            # le bord où l'on se penche porte la balustrade ; un mur au pied d'un talus n'en a pas besoin
            talus = genre == 'limon' and ua == -30.5 or genre == 'fer' and va == 108.5
            if not talus: self.balustrade((ua, va), (ub, vb), lambda t: haut(t) + 0.1)
            self.long_solide(p(0), p(1), demi, 'zone-mur', lambda t: haut(t) + (0.1 if talus else 1.05), 5.0 if genre != 'grand' else 7.0)
            if genre == 'grand': self.grand_mur(ua, ub, va - demi, cote)

    def grand_mur(self, ua, ub, v, cote):
        """Le grand mur sous la terrasse : soubassement, pilastres, arcades aveugles et corniche, tous peu saillants (le pied s'arrête à 42 cm du mur)."""
        bas, h = cote(0.5, -1), cote(0.5, 1); Q = self.Q; n = 9; w = (ub - ua) / n
        Q.bloc(ua, v - 0.12, ub, v, bas - 0.3, bas + 0.8, COURONNE, 'hsoe'); Q.bloc(ua, v - 0.16, ub, v, h - 0.55, h - 0.1, COURONNE, 'hsboe')
        for i in range(n + 1): u = ua + w * i; Q.bloc(max(ua, u - 0.55), v - 0.2, min(ub, u + 0.55), v, bas - 0.3, h - 0.1, COURONNE, 'soe')
        for i in range(n):
            c = ua + w * (i + 0.5); r = 1.9; zb, zs = bas + 0.8, bas + 4.6; arc = [(c + r * math.cos(math.pi * j / 8), v - 0.02, zs + r * math.sin(math.pi * j / 8)) for j in range(9)]
            # fond de l'arcade, dans l'ombre de son propre arc
            self.F.plan([(c - r, v - 0.02, zb), (c + r, v - 0.02, zb), (c + r, v - 0.02, zs), (c - r, v - 0.02, zs)], (128, 118, 102), (0, -1, 0), 0.8)
            for j in range(8): self.F.plan([(c, v - 0.02, zs), arc[j], arc[j + 1]], (128, 118, 102), (0, -1, 0), 0.62)
            for j in range(8):
                e = lambda q, k: (c + (q[0] - c) * k, v - 0.1, zs + (q[2] - zs) * k); self.F.plan([e(arc[j], 1.0), e(arc[j + 1], 1.0), e(arc[j + 1], 1.2), e(arc[j], 1.2)], COURONNE, (0, -1, 0))
            for s in (-1, 1): self.F.bloc(c + s * r - (0.38 if s < 0 else 0), v - 0.1, c + s * r + (0 if s < 0 else 0.38), v, zb, zs, COURONNE, 'soe')

    # -------------------------------------------------------------- bords du sol praticable
    def bords(self):
        """Contour de la réunion des boîtes de l'aire : [(a, b, normale vers le dehors)], par pas de 10 cm."""
        r = []
        for x0, y0, x1, y1 in BP.AIRE:
            for a, b, n in (((x0, y0), (x1, y0), (0, -1)), ((x1, y0), (x1, y1), (1, 0)), ((x0, y1), (x1, y1), (0, 1)), ((x0, y0), (x0, y1), (-1, 0))):
                L = math.dist(a, b); m = max(1, round(L * 10)); P = [(a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m) for i in range(m + 1)]; cours = None
                for p, q in zip(P, P[1:]):
                    libre = not BP.dans_aire((p[0] + q[0]) / 2 + n[0] * 0.2, (p[1] + q[1]) / 2 + n[1] * 0.2)
                    if libre: cours = [cours[0] if cours else p, q]
                    if cours and not libre: r.append((*cours, n)); cours = None
                if cours: r.append((*cours, n))
        return r

    def grille(self, a, b, n=(0, 0), h=1.35, pas=3.0, solide=False):
        """Muret bas et grille de fer en travées qui descendent la pente ; `n` : vers le dehors, où elle se pose, sauf si elle a son solide."""
        L = math.dist(a, b); m = max(1, round(L / pas)); e = 0.0 if solide else 0.18; H = self.H
        P = [(a[0] + (b[0] - a[0]) * i / m + n[0] * e, a[1] + (b[1] - a[1]) * i / m + n[1] * e) for i in range(m + 1)]; t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); N = (-t[1], t[0]); u = 0.0
        for p, q in zip(P, P[1:]):
            z = [float(H(p[0] + (q[0] - p[0]) * k - N[0] * s, p[1] + (q[1] - p[1]) * k - N[1] * s)) for k in (0.02, 0.5, 0.98) for s in (-0.6, 0.6)]; bas, zt = min(z) - 0.3, max(z) + 0.28
            self.poutre(self.Q, p, q, 0.14, (bas, bas), (zt, zt), COURONNE, 'hgdx'); self.fer.cloture(p, q, zt, zt + h, N, u, True); u += math.dist(p, q)
        if solide: self.long_solide(a, b, 0.14, 'zone-grille', lambda k: float(H(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)) + 1.7)

    def clore(self):
        for a, b, n in self.bords():
            x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            # maisons au ras du sol, murs du plan : déjà fermés
            if n == (0, -1) and y < -51 or n == (-1, 0) and x < -61 or n == (0, 1) and y == 152 and x < -36: continue
            if n == (0, 1) and y == 162.5: continue
            if n == (-1, 0) and x == -31: a = (a[0], max(a[1], 109)) if b[1] > 109 else None
            if a is None: continue
            if n == (0, 1) and y == 178.2 or n[0] and abs(x) == 12.4: continue
            if n == (0, 1) and y == 176.5: a, b = ((-18.5, y), (-12.9, y)) if x < 0 else ((12.9, y), (18.5, y))
            if abs(x) == 18.5:
                f = lambda t: float(self.H(x + n[0] * 0.2, a[1] + (b[1] - a[1]) * t)) + 0.05; self.balustrade((x + n[0] * 0.2, max(a[1], 163)), (x + n[0] * 0.2, b[1]), f); continue
            # devant les portes des gares, le passage reste ouvert de part et d'autre du pavillon
            gare = next((g for g in BP.PORTES_GARES if n[1] and y == g[2] and a[0] < g[1] and b[0] > g[0]), None)
            for p, q in ((a, (gare[0], y)), ((gare[1], y), b)) if gare else ((a, b),):
                if q[0] - p[0] > 0.3 or n[0]: self.grille(p, q, n)
        # le square a sa grille sur la place ; trois passages : la grande volée, l'escalier de l'est, l'allée de l'ouest
        for a, b in (((-33.4, -38), (7, -38)), ((15, -38), (43, -38)), ((-33.5, -38), (-33.5, -34)), ((-33.5, -29), (-33.5, -11))): self.grille(a, b, solide=True)
        for u in (6.8, 15.2): self.pilier(u, -38)
        # le parvis : balustrade au sud, ouverte sur la volée
        for ua, ub in ((-34, -1.2), (7.2, 43)): self.balustrade((ua, 147.0), (ub, 147.0), lambda t: BP.PARVIS + 0.0); self.long_solide((ua, 147.0), (ub, 147.0), 0.2, 'zone-parapet', lambda t: BP.PARVIS + 1.0, 9.0)

    def pilier(self, u, v): z = float(self.H(u, v)); self.Q.bloc(u - 0.35, v - 0.35, u + 0.35, v + 0.35, z - 0.3, z + 2.3, MUR, 'snoe'); self.P.bloc(u - 0.45, v - 0.45, u + 0.45, v + 0.45, z + 2.3, z + 2.5, COURONNE, 'hbsnoe'); self.solide(u, v, 0.35, 0.35, 'zone-borne', z + 2.5)

    # -------------------------------------------------------------- basilique
    def basilique(self):
        """T1242, zéro au sol du porche. Ses murs et ses piles arrêtent ; les échiffres aussi, et le bout du porche a sa balustrade."""
        x, y, rot = BP.POSE_BASILIQUE; z = BP.PORCHE; poser = lambda a, b, hw, hh, tag, h, *t: self.solide(a, b, hw, hh, tag, z + h, *t)
        self.B = SC.Basilique(self.O, *self.rl.lieu(x, y), math.radians(rot) - self.rl.a, z=z, poser=poser).batir(); self.B.solides()
        # les vantaux, à 178,4, puis les piédroits qui avancent entre les trois portes et de part et d'autre
        self.solide(0, 178.6, 12.8, 0.4, 'zone-facade', z + 5)
        for u, v, hw in ((-2.6, 177.5, 1.0), (2.75, 177.5, 1.05), (-8.3, 177.05, 1.25), (8.4, 176.8, 1.3)): self.solide(u, (v + 178.6) / 2, hw, (178.6 - v) / 2, 'zone-facade', z + 5)
        for s in (-1, 1):
            self.long_solide((s * 12.45, 166.1), (s * 12.45, 178.4), 0.42, 'zone-muret', lambda t: z - 1.3 + 1.8 * min(1, t * 2.7), 2.0); self.balustrade((s * 10.6, 178.2), (s * 12.1, 178.2), lambda t: z)

    # -------------------------------------------------------------- funiculaire, halle, carrousel
    def monuments(self):
        """T1245, posés selon `BP.MONUMENTS`. Ce qui ne bouge pas rejoint les volumes : aucun appel de plus ; les cabines et le manège sont des copies."""
        F = self.F
        for nom, classe in (('funiculaire', FU.Funiculaire), ('halle', HS.Halle), ('manege', MG.Manege)):
            M = classe(self.O, *BP.MONUMENTS[nom], poser=self.solide).batir(); M.solides(); self.reserves.append(M.exclusion())
            for m in M.mailles.values():
                n = F.n(); F.idx += [n + i for i in m.idx]
                for k in F.a: F.a[k] += m.a[k]
            self.mobiles += [(k, m, poses) for k, (m, poses) in M.mobiles().items()]

    # -------------------------------------------------------------- maisons du pourtour
    def maisons(self):
        FA, F = self.FA, self.F; r = np.random.RandomState(1244); M = [FA.soleil, FA.ombre, FA.dos, FA.P, F]; M = [m for i, m in enumerate(M) if all(m is not q for q in M[:i])]; k = 0
        def rang(x0, y0, x1, y1, n, etages, pas):
            nonlocal k
            L = math.dist((x0, y0), (x1, y1)); m = max(1, round(L / pas)); t = ((x1 - x0) / L, (y1 - y0) / L); P = lambda s, e=0.0: (x0 + t[0] * s - n[0] * e, y0 + t[1] * s - n[1] * e); w = L / m
            for i in range(m):
                a, b = P(i * w), P((i + 1) * w); z = [float(self.H(*P(i * w + w * f, -0.4))) for f in (0, 0.25, 0.5, 0.75, 1)]; base = (min(z) + max(z)) / 2; h = FC.haut_maison(etages[k * 7 % len(etages)]); avant = [q.n() for q in M]
                self.O.boite(min(a[0], b[0], P(0, 9)[0]) if n[0] else min(a[0], b[0]), min(a[1], b[1]) if n[0] else min(a[1], a[1] - n[1] * 9), max(a[0], a[0] - n[0] * 9) if n[0] else max(a[0], b[0]), max(a[1], b[1]) if n[0] else max(a[1], a[1] - n[1] * 9), min(z) - 2, base + h + 2)
                FA.rangee(*a, *b, *n, 'N', 0, 40 + k, (0, 0), maisons=[(0.0, w, h, int(r.randint(3)))], toit=7.0)
                # murs mitoyens, visibles là où la voisine est plus basse
                for q, s in ((a, -1), (b, 1)): F.plan([(q[0] - n[0] * 0.02, q[1] - n[1] * 0.02, h - 6.5), (q[0] - n[0] * 7, q[1] - n[1] * 7, h - 6.5), (q[0] - n[0] * 7, q[1] - n[1] * 7, h), (q[0] - n[0] * 0.02, q[1] - n[1] * 0.02, h)], (196, 186, 166), (t[0] * s, t[1] * s, 0), 0.9)
                for q, d in zip(M, avant): v = q.a['position']; v[d * 3 + 1::3] = [c + base for c in v[d * 3 + 1::3]]
                if max(z) - min(z) > 0.1:
                    e = P(i * w, -0.03), P((i + 1) * w, -0.03); self.Q.plan([(*e[0], min(z) - 0.4), (*e[1], min(z) - 0.4), (*e[1], base + 0.02), (*e[0], base + 0.02)], MUR, (*n, 0))
                k += 1
        rang(-62.5, -52.1, -62.5, 152.6, (1, 0), (5, 6, 5, 4, 6), 8.0); rang(-62.5, -52.1, 125.0, -52.1, (0, 1), (6, 5, 6, 6, 5), 13.0); rang(-62.5, 152.6, -36.5, 152.6, (0, -1), (4, 5, 4), 9.0)

    # -------------------------------------------------------------- arbres, réverbères, bancs, passants
    def pris(self, u, v, r):
        """Vrai si un disque touche une voie, une volée, un mur ou une réserve."""
        for q in BP.VOLEES + BP.PALIERS + BP.LIENS + [p for p in BP.AVANT if p[1] not in (-28,)]:
            if q[0] - r < u < q[2] + r and q[1] - r < v < q[3] + r: return True
        for l in BP.LACETS:
            s, e, L = BP.bande(l, np.float64(u), np.float64(v))
            if -r < s < L + r and abs(e) < l[6] / 2 + r: return True
        for a, b, c, d, g in BP.MURS:
            if min(a, c) - 0.6 - r < u < max(a, c) + 0.6 + r and min(b, d) - 0.6 - r < v < max(b, d) + 0.6 + r: return True
        return abs(v - BP.axe_rue(u)) < BP.RUE_DEMI + r or not BP.dans_aire(np.float64(u), np.float64(v), 0.6) or BP.COULOIR[0] - 1.5 < u < BP.COULOIR[2] + 1.5 and BP.COULOIR[1] < v < BP.COULOIR[3]

    ARBRES = [(-29, -36), (-22, -36), (-5, -36), (21, -36), (29, -36), (37, -36), (-11, -25), (27, -4), (34.5, -9), (34.5, -16), (34.5, -23), (-27, 6), (-30, 16), (-13, 14), (-28, 24), (-29, 44), (-13, 38.5), (-27, 52), (-13, 67),
              (-29, 72), (36, 15), (28, 30), (26, 40), (38, 52), (27, 64), (28, 72), (-20, 113), (-16, 137), (-28, 141), (22, 113), (32, 112.5), (22, 137), (37.8, 132), (-57, -30), (-47, -34), (-40, -22), (-57, -17), (-46, -16)]
    # hors du sol praticable : le talus de l'est, le long de la grille, et le coteau au nord de la halle
    TALUS = [(53, -14), (55, 1), (52.5, 15), (56, 28), (51.5, 46), (60, 58), (53, 74), (66, 82), (78, 66), (57, 100), (74, 104), (92, 92)]

    def dans_monument(self, u, v):
        return any(min(p[0] for p in q) < u < max(p[0] for p in q) and min(p[1] for p in q) < v < max(p[1] for p in q) for q in self.reserves)

    def arbres(self):
        self.H_ = PL.Houppiers(self.O); r = np.random.RandomState(1889); a = self.H_.a['position']
        for i, (u, v) in enumerate(self.ARBRES + self.TALUS):
            marche = i < len(self.ARBRES)
            if marche and self.pris(u, v, 0.7) or self.dans_monument(u, v): raise SystemExit('butte : arbre %s sur une voie, un mur ou le couloir' % ((u, v),))
            z = float(self.H(u, v)) - 0.08; rot, ech = r.rand() * 2 * math.pi, 0.62 + 0.2 * r.rand(); n = len(a); self.H_.arbre(u, v, rot, ech); a[n + 1::3] = [q + z for q in a[n + 1::3]]
            self.poses['platane'] += [u, z, -v, rot, ech]
            if marche: self.solide(u, v, 0.3, 0.3, 'zone-arbre', z + 3.0)
            # l'ombre du houppier tombe sur une pente : sa portée dépend de la cote où elle arrive
            h = 7.5 * ech; du, dv = SH[0] * SH[2] * h, SH[1] * SH[2] * h; pente = (float(self.H(u + du * 0.7, v + dv * 0.7)) - z) / h; f = 1 / (1 + max(-0.6, pente)) if pente > -0.6 else 2.0
            for k, c in ((0.75, 3.4), (1.0, 3.8), (1.25, 3.0)): self.taches.append(('d', u + du * f * k, v + dv * f * k, c * ech / 0.8, 0.72))

    LAMPES = [(-21.6, -31), (6.2, -30), (15.8, -30), (32, -30), (-8.4, 10.4), (18, 10.4), (-7.4, 21.4), (29.4, 21.4), (-8.4, 50), (30.4, 50), (-22.6, 83.6), (0.4, 95.2), (17.6, 95.2), (37.6, 83.6), (-23, 106.8), (0.2, 107.4), (18.4, 107.4), (38, 106.8), (-14, 126.6), (-3, 128.6), (34, 128.6),
              (-32, 160.8), (-13.6, 160.4), (13.6, 160.4), (41, 160.8), (-20, 148.6), (24, 148.6), (-55, -39.4), (-20, -39.4), (17.5, -39.4), (44, -40.2), (-36, -15)]
    BANCS = [(-20.2, -10, 0), (-20.2, -18, 0), (44.2, -10, 180), (44.2, -18, 180), (-7.2, 21.3, -90), (28.4, 21.3, -90), (-22.8, 86, 0), (-22.8, 91, 0), (37.8, 86, 180), (37.8, 91, 180), (-16, 107.2, -90), (-10, 107.2, -90), (22, 107.2, -90), (30, 107.2, -90), (-26, 161, -90), (-19, 161, -90), (20, 161, -90), (34, 161, -90), (-8, -27.2, 90), (24, -27.2, 90),
             # autour du carrousel, face à lui, puis au bord des paliers, face à Paris
             (-12.4, -7.5, 0), (-12.4, -13.5, 0), (-6.6, 52, -90), (26, 52, -90), (-40.5, 151, -90)]
    # répartis sur toute la montée ; cap en degrés
    GENS = [(-30, -45, 20), (12, -46, 200), (40, -44, 90), (-48, -28, 60), (10, -31, 90), (-18, -10, 80), (32.4, -20, 140), (2, 6, 90), (24, 4, 0), (2, 19, 90), (20, 18, 270), (0, 50, 90), (24, 49, 200), (-10, 84, 60), (20, 88, 250), (31, 92, 120), (-12, 103, 270), (2.4, 105.4, 270), (26, 102, 260),
            (-59, 30, 90), (-56, 56, 270), (-55, 80, 90), (-44, 114, 10), (0, 123, 0), (30, 125, 180), (-24, 152, 270), (0, 150, 270), (3, 158, 90), (28, 151, 280), (-6, 170, 270), (8, 173, 260), (-50, 142, 30),
            # devant les gares, autour du carrousel, sur les lacets et les paliers intermédiaires
            (-45.5, -14, 80), (-40, -15.5, 160), (-46, 109.6, 270), (-41, 110, 200), (-10.4, -10, 0), (-9.2, -5.4, 320), (-3, -17.2, 90), (-1, -3, 270), (-21.5, 32, 90), (38.6, 37, 280), (-21.5, 64, 80), (37.5, 66, 250), (52, -43, 60), (-59, 100, 90)]

    def libre(self, u, v, quoi):
        a, b, c, d = BP.COULOIR
        if a < u < c and b < v < d or self.dans_monument(u, v): raise SystemExit('butte : %s %s dans le couloir ou un monument' % (quoi, (u, v)))

    def meubler(self):
        for u, v in self.LAMPES:
            self.libre(u, v, 'réverbère'); z = float(self.H(u, v)); self.poses['lampe'] += [u, z, -v, 0.0, 1.0]; self.solide(u, v, 0.14, 0.14, 'zone-reverbere', z + 3.0)
        for v in (7.0, 20.9, 42.9, 54.2, 69.9, 93.9): z = float(self.H(-57.5, v)); self.poses['lampe'] += [-57.5, z, -v, 0.0, 1.0]; self.solide(-57.5, v, 0.14, 0.14, 'zone-reverbere', z + 3.0)
        for u, v, c in self.BANCS:
            self.libre(u, v, 'banc'); z = float(self.H(u, v)); a = math.radians(c); self.poses['banc'] += [u, z, -v, a, 1.0]; ca, sa = abs(round(math.cos(a))), abs(round(math.sin(a)))
            self.solide(u, v, 0.3 * ca + 0.9 * sa, 0.3 * sa + 0.9 * ca, 'zone-banc', z + 0.9); self.mobilier.append(['banc', u, v, round(a, 2)]); self.taches.append(('b', u, v, 0.3 * ca + 0.9 * sa, 0.3 * sa + 0.9 * ca, 0.6, 0.6))

    # -------------------------------------------------------------- plantations (2 janv., « ajoute plus de détails » : le square vu de la terrasse)
    # pelouses du fer à cheval gardées de buis : hors du couloir de ski (u 4..16) et du manège ; dessin plausible, non relevé
    PARTERRES = [(-6, -26, 4, -18), (16, -26, 30, -18), (16, -14, 31, -2)]

    def pres_de(self, u, v, r):
        """Vrai près d'un arbre, d'un réverbère ou d'un banc : un fourré n'y va pas."""
        return any(math.hypot(u - a, v - b) < r + 1.0 for a, b in self.ARBRES) or any(math.hypot(u - a, v - b) < r + 0.4 for a, b in self.LAMPES) or any(math.hypot(u - a, v - b) < r + 1.1 for a, b, _ in self.BANCS)

    def sur_herbe(self, u, v):
        Fe = self.Fe; i = int((u - Fe.X0) / (Fe.LX / Fe.W)); j = int((v - Fe.Y0) / (Fe.LY / Fe.H))
        return 0 <= i < Fe.W and 0 <= j < Fe.H and bool(self.herbe[j, i])

    def planter(self, mettre, r, SABLE_):
        """Ce que le square a de planté, peint sur la feuille puis dressé : tonte, litière, bords usés, massifs de fleurs gardés de buis, fourrés."""
        Fe = self.Fe; X, Y = Fe.x, Fe.y; R = np.random.RandomState(1101); assert not Fe.tourne
        self.fourres = []
        # fourrés : le long des grandes volées et des allées en pas d'âne, sur l'herbe seulement
        cands = []
        for u0, v0, u1, v1, z0, z1, n in BP.VOLEES:
            if n < 26 or u0 == -61: continue
            for uu in (u0 - 1.9, u1 + 1.9): cands += [(uu, v, math.pi / 2) for v in np.arange(v0 + 2.6, v1 - 1.6, 4.6)]
        for ua, va, _, ub, vb, _, w in BP.LACETS:
            L = math.hypot(ub - ua, vb - va); d = ((ub - ua) / L, (vb - va) / L)
            for sg in (-1, 1): cands += [(ua + d[0] * t - d[1] * sg * (w / 2 + 1.9), va + d[1] * t + d[0] * sg * (w / 2 + 1.9), math.atan2(d[1], d[0])) for t in np.arange(2.2, L - 1.6, 4.6)]
        c0, c1, c2, c3 = BP.COULOIR
        for x, y, a in cands:
            if R.rand() > 0.8 or c0 - 1.5 < x < c2 + 1.5 and c1 - 3 < y < c3 + 3 or self.dans_monument(x, y) or self.pres_de(x, y, 1.2) or any(math.hypot(x - g[0], y - g[1]) < 2.0 for g in self.GENS): continue
            ca, sa = math.cos(a), math.sin(a); L, l = 2.4 + 0.8 * R.rand(), 1.15 + 0.2 * R.rand()
            if not all(self.sur_herbe(x + ca * s * (L / 2 + 0.3) - sa * t * (l / 2 + 0.3), y + sa * s * (L / 2 + 0.3) + ca * t * (l / 2 + 0.3)) for s in (-1, 0, 1) for t in (-1, 0, 1)): continue
            self.fourres.append((x, y, a, L, l, 0.85 + 0.35 * R.rand()))
        # peint : tonte en bandes, litière sous les arbres, sable qui mord le bord de l'herbe, terre sous les fourrés et massifs de fleurs
        h = self.herbe; rgb = Fe.rgb; grain = R.rand(*X.shape)
        rgb[h & (np.mod(X, 3.2) < 1.6)] *= 1.045
        for u, v in self.ARBRES:
            q = h & ((X - u) ** 2 + (Y - v) ** 2 < 2.8 ** 2) & (grain < 0.35); rgb[q] = rgb[q] * 0.55 + np.array((118, 96, 56)) * 0.45
        dur = ~h; e = dur.copy()
        for dj in range(-2, 3):
            for di in range(-2, 3):
                if dj * dj + di * di <= 4: e |= np.roll(dur, (dj, di), (0, 1))
        q = h & e & (grain > 0.3); rgb[q] = rgb[q] * 0.55 + np.array((200, 180, 140)) * 0.45
        for x, y, a, L, l, k in self.fourres:
            ca, sa = math.cos(a), math.sin(a); du, dv = (X - x) * ca + (Y - y) * sa, -(X - x) * sa + (Y - y) * ca
            mettre((du / (L / 2 + 0.35)) ** 2 + (dv / (l / 2 + 0.35)) ** 2 < 1, TERRE, SABLE_)
        for u0, v0, u1, v1 in self.PARTERRES:
            b = 0.45; dedans = r(u0 + b, v0 + b, u1 - b, v1 - b); coeur = r(u0 + 1.25, v0 + 1.25, u1 - 1.25, v1 - 1.25); m = dedans & ~coeur
            mettre(m, TERRE, SABLE_); fl = m & (grain < 0.62); k = R.randint(len(FLEURS), size=X.shape)
            for i, c in enumerate(FLEURS): q = fl & (k == i); rgb[q] = c
            # au milieu, un rond de fleurs d'une seule teinte
            cu, cv = (u0 + u1) / 2, (v0 + v1) / 2; rond = ((X - cu) / 1.6) ** 2 + ((Y - cv) / 1.1) ** 2 < 1; mettre(rond, TERRE, SABLE_); q = rond & (grain < 0.7); rgb[q] = FLEURS[(int(cu) // 7) % len(FLEURS)]
        # ombres portées des buis et des fourrés, cuites avec celles du mobilier
        for u0, v0, u1, v1 in self.PARTERRES:
            e = 0.25; self.taches += [('b', (u0 + u1) / 2, v0 + e, (u1 - u0) / 2, 0.2, 0.5, 0.45), ('b', (u0 + u1) / 2, v1 - e, (u1 - u0) / 2, 0.2, 0.5, 0.45),
                                      ('b', u0 + e, (v0 + v1) / 2, 0.2, (v1 - v0) / 2, 0.5, 0.45), ('b', u1 - e, (v0 + v1) / 2, 0.2, (v1 - v0) / 2, 0.5, 0.45)]
        self.taches += [('d', x, y, L / 2 + 0.2, 0.5) for x, y, a, L, l, k in self.fourres]

    def dresser(self):
        """Buis taillé autour des parterres, fourrés (fond sombre et touffes de feuilles, comme aux Batignolles) : volumes et solides."""
        H, F, C = self.H, self.F, self.H_
        for u0, v0, u1, v1 in self.PARTERRES:
            # un massif clos, comme aux Batignolles : un seul solide le couvre, buis compris ; ni poche fermée, ni passant dedans
            self.solide((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2 - 0.05, (v1 - v0) / 2 - 0.05, 'zone-haie', max(float(H(u, v)) for u in (u0, u1) for v in (v0, v1)) + 0.55)
            e = 0.25; P = [(u0 + e, v0 + e), (u1 - e, v0 + e), (u1 - e, v1 - e), (u0 + e, v1 - e)]
            for a, b in zip(P, P[1:] + P[:1]):
                L = math.dist(a, b); n = max(1, round(L / 2.0))
                for i in range(n):
                    p, q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (i / n, (i + 1) / n)]; z = [float(H(*p)), float(H(*q))]
                    x0, x1, y0, y1 = min(p[0], q[0]) - 0.2, max(p[0], q[0]) + 0.2, min(p[1], q[1]) - 0.2, max(p[1], q[1]) + 0.2; F.bloc(x0, y0, x1, y1, min(z) - 0.08, max(z) + 0.5, BUIS, 'hsnoe')
        R = np.random.RandomState(1102)
        for x, y, a, L, l, k in self.fourres:
            ca, sa = math.cos(a), math.sin(a); d = lambda s, t: (x + ca * s - sa * t, y + sa * s + ca * t); z = float(H(x, y)); hh = k * 1.05
            self.poutre(F, d(-L / 2 + 0.25, 0), d(L / 2 - 0.25, 0), l / 2 - 0.22, (float(H(*d(-L / 2, 0))) - 0.1, float(H(*d(L / 2, 0))) - 0.1), (z + hh * 0.72,) * 2, FOURRE, 'hgdx')
            teinte = [(0.74, 0.86, 0.66), (0.9, 0.98, 0.62), (0.62, 0.78, 0.6)]
            for j, (s0, t0, s1, t1) in enumerate(((-L / 2, -l / 2, L / 2, -l / 2), (L / 2, -l / 2, L / 2, l / 2), (L / 2, l / 2, -L / 2, l / 2), (-L / 2, l / 2, -L / 2, -l / 2))):
                A, B = d(s0, t0), d(s1, t1); S = math.dist(A, B); m = max(1, round(S / 1.5)); ux, uy = (B[0] - A[0]) / S, (B[1] - A[1]) / S
                for i in range(m):
                    t = (i + 0.5) * S / m; cx, cy = A[0] + ux * t - uy * 0.16, A[1] + uy * t + ux * 0.16; hc = hh * (1.05 + 0.2 * R.rand()); zc = float(H(cx, cy))
                    C.essence = (teinte[(i + j) % 3], (cx, cy), 1.0, 1.0); C.carte((cx, cy, zc + hc * 0.47), (ux, uy, 0.0), (0.0, 0.0, 1.0), S / m * 1.12, hc)
            C.essence = (teinte[1], (x, y), 1.0, 1.0); C.carte((x, y, z + hh * 0.6), (math.cos(a + 0.8), math.sin(a + 0.8), 0.0), (0.0, 0.0, 1.0), 2.0, hh * 1.2); C.essence = None
            self.solide(x, y, L / 2, l / 2, 'zone-haie', z + 1.0, ca, sa)

    # -------------------------------------------------------------- sol
    def feuille(self):
        a, b, c, d = BP.DESSIN; Fe = self.Fe = FeuilleLieu((a, c, b, d), PELOUSE); X, Y = Fe.x, Fe.y
        HERBE_, SABLE_, DALLE_, PAVE_ = (0, 0, 255, 0), (0, 0, GRAIN_SABLE, 0), (0, 255, 0, 0), (255, 0, 0, 0)
        Fe.masque[:] = HERBE_; Fe.bruit(7.0, 0.10, 1244); Fe.bruit(1.7, 0.06, 1245)
        herbe = self.herbe = np.ones(X.shape, bool)
        def mettre(q, c, m): Fe.rgb[q] = c; Fe.masque[q] = m; herbe[q] = c is PELOUSE
        def r(x0, y0, x1, y1, e=0.0): return (X >= x0 - e) & (X <= x1 + e) & (Y >= y0 - e) & (Y <= y1 + e)
        voies = [q[:4] for q in BP.AVANT[:9] if q[1] != -28] + [q[:4] for q in BP.LIENS]
        # d'abord les bordures de pierre, puis le sable par-dessus
        for e, c, m in ((0.22, PIERRE, DALLE_), (0.0, GRAVIER, SABLE_)):
            for q in voies + [(-14, -28, 38, 0)]: mettre(r(*q, e), c, m)
            for l in BP.LACETS: s, w, L = BP.bande(l, X, Y); mettre((s > -0.3) & (s < L + 0.3) & (np.abs(w) < l[6] / 2 + e), c, m)
        for l in BP.LACETS:
            # pas d'âne : un nez de pierre tous les 1,2 m
            s, w, L = BP.bande(l, X, Y); mettre((s > 0) & (s < L) & (np.abs(w) < l[6] / 2) & (np.mod(s, 1.2) < 0.22), PIERRE, DALLE_)
        # parterre central, en creux de l'allée
        mettre(r(-6, -26, 30, -18) & ~r(4, -30, 16, 0), PELOUSE, HERBE_); mettre(r(5, -14, 31, -2) & ~r(4, -30, 16, 0), PELOUSE, HERBE_)
        for q in BP.AVANT: mettre(r(*q[:4]), TERRASSE, SABLE_) if 78 <= q[1] < 109 and q[1] != 96 else None
        # rues et places : trottoirs dallés, chaussées
        mettre(Y < -38, DALLE, DALLE_); mettre((Y > -47.6) & (Y < -40.4), BITUME, HERBE_); mettre((np.abs(Y + 47.6) < 0.14) | (np.abs(Y + 40.4) < 0.14), PIERRE_B, DALLE_)
        mettre((X < -34) & (Y >= -38) & (Y < -10), PAVE, PAVE_); mettre(r(47, -40, 52, -25), DALLE, DALLE_); mettre((X >= 45.4) & (X <= 46.4) & (Y > -25), DALLE, DALLE_)
        # à l'est de la grille : talus planté, puis la rue qui longe la halle ; au nord de la halle, le coteau. On ne fait que les voir
        for u, v in self.TALUS: a_ = np.arctan2(Y - v, X - u); mettre(np.hypot(X - u, Y - v) < 2.3 + 0.5 * np.sin(3 * a_ + u) + 0.3 * np.sin(7 * a_ + v), HUMUS, SABLE_)
        mettre(r(58.6, -40.4, 126, 44), DALLE, DALLE_); mettre(r(60.2, -40.4, 60.5, 37) | r(67.5, -40.4, 67.8, 37), PIERRE_B, DALLE_); mettre(r(60.5, -47.6, 67.5, 37), BITUME, HERBE_)
        mettre((X < -52.4) & (Y >= -10), DALLE, DALLE_); u0, v0, u1, v1 = BP.FUNICULAIRE; mettre(r(u0 - 2.4, v0, u1, v1), (150, 144, 132), SABLE_)
        c = BP.axe_rue(X); w = np.abs(Y - c); rue = (X > -62) & (X < 56)
        for e, k, m in ((5.0, DALLE, DALLE_), (3.24, PIERRE_B, DALLE_), (3.0, PAVE, PAVE_)): mettre(rue & (w < e), k, m)
        for q in BP.HAUT_FOYATIER: mettre(r(*q[:4]), DALLE, DALLE_)
        mettre(r(-36, 147, 43, 163) | r(-62, 146, -34, 163), (214, 205, 184), DALLE_); mettre(r(*BP.BASILIQUE) | r(-36, 163, 43, 180), (214, 205, 184), DALLE_)
        for u0, v0, u1, v1, *_ in BP.VOLEES + BP.PALIERS: mettre(r(u0, v0, u1, v1), MARCHE, DALLE_)
        self.planter(mettre, r, SABLE_)
        Fe.bruit(11.0, 0.05, 1246); Fe.ombre = self.O.a_l_ombre(X, Y, self.H(X, Y) + 0.05).astype(float); Fe.ombres_mobilier(self.taches)

    def sol(self):
        """Le sol en pente : serré là où l'on marche, lâche au loin, percé sous les volées et les murs."""
        a, b, c, d = BP.DESSIN; U, V = np.meshgrid(np.arange(a, c + 0.5, 0.5), np.arange(b, d + 0.5, 0.5)); H = self.H; D = H(U, V); aire = np.zeros(U.shape, bool)
        for x0, y0, x1, y1 in BP.AIRE: aire |= (U >= x0 - 1.5) & (U <= x1 + 1.5) & (V >= y0 - 1.5) & (V <= y1 + 1.5)
        tol = np.where(aire, 0.07, 0.8); tol[(V > 178) | (U > 70)] = 1.4
        # au pas de 50 cm : entre les nœuds de la grille, une maille gauche s'écarte de 14 cm de ses deux triangles
        # sous une volée le sol est ôté : ses nœuds ne coûtent rien
        for u0, v0, u1, v1, *_ in BP.VOLEES: tol[(U > u0) & (U < u1) & (V > v0) & (V < v1)] = 1e9
        S, T = triangles(D, tol)
        m = Maille({'position': 3, 'normal': 3, 'uv': 2}); u = np.array([a + q[0] / 2 for q in S], float); v = np.array([b + q[1] / 2 for q in S], float); z = D[[q[1] for q in S], [q[0] for q in S]]
        # normale : la plus douce des deux pentes voisines, sinon le pied d'un mur s'assombrit
        doux = lambda p, q: np.where(np.abs(p) < np.abs(q), p, q); H2 = lambda p, q: H(np.clip(p, a, c), np.clip(q, b, d)); h0 = H2(u, v); gu, gv = doux(H2(u + 1, v) - h0, h0 - H2(u - 1, v)), doux(H2(u, v + 1) - h0, h0 - H2(u, v - 1)); N = np.stack([-gu, np.ones(len(u)), gv], 1); N /= np.linalg.norm(N, axis=1)[:, None]
        fu, fv = self.Fe.uv(u, v); m.a['position'] = np.stack([u, z, -v], 1).ravel().tolist(); m.a['normal'] = N.ravel().tolist(); m.a['uv'] = np.stack([fu, fv], 1).ravel().tolist()
        for i, j, k in T:
            s = (u[j] - u[i]) * (v[k] - v[i]) - (u[k] - u[i]) * (v[j] - v[i]); m.idx += [i, j, k] if s > 0 else [i, k, j]
        # 8 cm sous un limon, 3 cm sous un mur : le bord de la coupe reste caché
        trous = [(q[0] + 0.08, q[1] + 0.02, q[2] - 0.08, q[3] - 0.02) for q in BP.VOLEES] + [(min(p[0], p[2]) - 0.47 * (p[0] == p[2]), min(p[1], p[3]) - 0.47 * (p[1] == p[3]), max(p[0], p[2]) + 0.47 * (p[0] == p[2]), max(p[1], p[3]) + 0.47 * (p[1] == p[3])) for p in BP.MURS if p[4] != 'biais']
        return percer(m, trous + [(-12.75, 170.4, 12.75, 178.4)])

    # -------------------------------------------------------------- le paquet
    def construire(self):
        self.maisons(); self.basilique(); self.monuments(); self.murs(); self.volees(); self.clore(); self.arbres(); self.meubler(); self.feuille(); self.dresser(); nom = self.nom
        sol = self.sol(); mailles = [dict(nom='%s-sol-%s' % (nom, k), mat='z-sol', m=m, ombre=1) for k, m in zip('ab', trancher(sol, 'y', 88.0)) if m.tri()]
        textures = self.Fe.rendre(); mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=self.st.get('sel', 1))]
        mailles += self.FA.mailles(nom); textures += self.FA.textures(); mats += self.FA.mats()
        # T1246 : la nappe des toits de Paris, un appel, avec le matériau et l'atlas des murs
        mailles.append(dict(nom=nom + '-paris', mat='z-mur', m=PN.nappe(self.FA.soleil.attrs, self.FA.soleil.fixes)))
        for k, mat, m in (('pierres', 't111-quai', self.Q), ('garde', 'vcFlatP', self.P), ('volumes', 'vcFlat', self.F)): mailles += [dict(nom='%s-%s-%s' % (nom, k, c), mat=mat, m=q) for c, q in zip('ab', trancher(m, 'y', 88.0)) if q.tri()]
        mailles.append(dict(nom=nom + '-grilles', mat='z-fer', m=self.fer)); mats.append(dict(nom='z-fer', base='grille-fer', tex={'map': 'fer'})); textures.append(dict(nom='fer', l=1024, h=RV.H_FER, c=4, data=RV.feuille_fer(), rep=1, aniso=4, srgb=1))
        mailles += [dict(nom='%s-platanes-%s' % (nom, c), mat='z-feuilles', m=q) for c, q in zip('ab', trancher(self.H_, 'y', 88.0))]
        textures += [dict(nom='feuilles', l=PL.L_AT, h=PL.H_AT, c=0, data=PL.atlas()[0], rep=0, aniso=4, srgb=1, type='image/webp'), dict(nom='ecorce-platane', l=PL.COTE_EC, h=PL.COTE_EC, c=1, data=PL.ecorce(), rep=1, aniso=4)]
        mats += [dict(nom='z-feuilles', base='ajoure', tex={'map': 'feuilles'}), dict(nom='z-platane', base='bois-arbre', tex={'uEcorce': 'ecorce-platane'}, uni={'uEcHaut': PL.HAUT_EC})]
        mailles += [dict(nom=n, mat='z-platane', m=m, modele=True) for n, m in PL.bois()] + [modele('lampe', 'vcFlat-efface', lampe), modele('lampe-loin', 'vcFlat-efface', lampe_loin), modele('banc', 'vcFlat', banc), dict(nom='basilique', mat='vcFlat', m=self.B.modele(), modele=True), dict(nom='basilique-loin', mat='vcFlat', m=self.B.loin().modele(), modele=True)] + [dict(nom=n, mat='vcFlat', m=m, modele=True) for n, m, _ in self.mobiles]
        copies = [dict(nom='platanes', modele='platane', mat='z-platane', niveaux=PL.NIVEAUX, poses=self.poses['platane']), dict(nom='lampes', modele='lampe', mat='vcFlat-efface', niveaux=[['lampe-loin', 45]], poses=self.poses['lampe']), dict(nom='bancs', modele='banc', mat='vcFlat', niveaux=[['', 90]], poses=self.poses['banc']), dict(nom='basilique', modele='basilique', mat='vcFlat', niveaux=[['basilique-loin', LOIN_BASILIQUE]], poses=self.B.poses())] + [dict(nom=n, modele=n, mat='vcFlat', niveaux=[], poses=[v for p in poses for v in p]) for n, _, poses in self.mobiles]
        for e in mailles:
            if not e.get('modele'): self.rl.maille(e['m'])
            e['plans'] = 1; f = e['mat'] == 'z-feuilles'; pas = {'position': 64 if f else 512, 'normal': 128, 'uv': 2048 if f else 8192, 'color': 64 if f else 256}
            for k, v in e['m'].a.items():
                if k in pas: e['m'].a[k] = (np.round(np.asarray(v) * pas[k]) / pas[k]).tolist()
        for c in copies: c['poses'] = [round(v, 4) for v in self.rl.poses(c['poses'])]
        j, a = self.rl.jeu, self.rl.a; aire = [self.rl.boite([(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2, (q[3] - q[1]) / 2]) for q in BP.AIRE]
        for g in self.GENS:
            c0, c1, c2, c3 = BP.COULOIR
            if c0 < g[0] < c2 and c1 < g[1] < c3 or self.dans_monument(*g[:2]) or any(abs(g[0] - s['x']) < s['hw'] + 0.45 and abs(g[1] - s['y']) < s['hh'] + 0.45 for s in self.solides if 'ca' not in s): raise SystemExit('butte : passant dans un solide ou dans le couloir : %s' % (g,))
        vie = {'gens': [[*(round(v, 2) for v in j(x, y)), round(math.radians(h) + a, 2)] for x, y, h in self.GENS], 'garees': [], 'mobilier': [[g, *(round(v, 2) for v in j(x, y)), round(h + a, 2)] for g, x, y, h in self.mobilier], 'pelouses': [], 'velos': []}
        n = len(self.solides); self.catalogue(aire)
        return {'aire': aire, 'solides': [self.rl.solide(s) for s in self.solides], 'trottoirs': []}, vie, mailles, textures, mats, {'arbres': len(self.ARBRES), 'solides': n, 'marches': sum(q[6] for q in BP.VOLEES)}, copies

    def catalogue(self, aire):
        """L'aire et le voile du catalogue suivent le plan ; le reste de la fiche est tenu à la main."""
        import fiches
        f = os.path.join(ICI, 'fiche.json'); d = json.load(open(f, encoding='utf-8')); c = d['catalogue']; c.update(aire=aire, voile=VOILE); c.pop('coiffes', None); fiches.ecrire(f, json.dumps(d, ensure_ascii=False, indent=2) + '\n')


def construire(nom, fiche): return Butte(nom, fiche).construire()
