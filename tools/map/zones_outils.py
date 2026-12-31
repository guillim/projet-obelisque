"""Outils de cuisson des zones (T191, docs/domaines/zones.md) : maillages aux attributs de la place, ombres cuites
pour le soleil de client/src/soleil.ts, feuille de sol au format du shader du sol, atlas de façade peint.

Tout ce qui est ici est générique : une zone (zones_royale.py) n'y ajoute que son plan. Les constantes recopiées de la
page sont nommées comme là-bas ; les changer ici seulement désaccorde la zone et la place.
"""
import io, math
import numpy as np
from PIL import Image, ImageDraw

# --- constantes de la page (client/src/soleil.ts, shared/world.ts, client/src/marks.ts, decor/peinture.ts, ycc.ts) ---
SH = (0.92, 0.39, 1.7)                      # direction et allongement des ombres
OMBRE_JOUR = (0.19, 0.21, 0.26)
PIERRE_SOLEIL = (1.3 * (1 - 0.11), 1.3 * (1 - 0.11 / 4), 1.3 * (1 + 0.11))
KERB_H, SLAB_H, KERB_TOP = 0.12, 0.10, 0.22
COLLERETTE, PEINTURE_H, MARGE = 1.42, 0.006, 0.2
AX = (-0.912, 0.411)
_E = math.atan(1 / SH[2])
VERS_SOLEIL = (-SH[0] * math.cos(_E), -SH[1] * math.cos(_E), math.sin(_E))

# T602 : en dessous de ce produit (normale · soleil) une face verticale compte comme tournant le dos au soleil : ni soleil, ni ombre portée,
# le retour chaud de la rue. 0.02 partout ; un lieu dont l'axe suit le soleil le relève (`style.rasant`, `raser`).
DOS = 0.02


def raser(seuil):
    """T602 : relève `DOS` pour un lieu (rue dans l'axe du soleil). À appeler avant d'importer les pièces, comme `tourner_soleil`."""
    global DOS
    DOS = seuil


def tourner_soleil(a):
    """T385 : le soleil vu d'un repère de lieu tourné de `a` radians (`repere.RepereLieu`). À appeler avant d'importer les pièces : elles
    prennent `SH` et `VERS_SOLEIL` à leur chargement."""
    global SH, VERS_SOLEIL
    c, s = math.cos(a), math.sin(a); SH = (SH[0] * c + SH[1] * s, SH[1] * c - SH[0] * s, SH[2])
    VERS_SOLEIL = (-SH[0] * math.cos(_E), -SH[1] * math.cos(_E), VERS_SOLEIL[2])


def lin1(c):
    c /= 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def lin(c):
    """Couleur sRGB (0xrrggbb ou triplet 0-255) en linéaire."""
    if isinstance(c, int): c = (c >> 16 & 255, c >> 8 & 255, c & 255)
    return [lin1(c[0]), lin1(c[1]), lin1(c[2])]


def ombre_mur(nl, gain=(1, 1, 1)):
    """Part de lumière qu'une face garde dans une ombre portée cuite (soleil.ts `ombreMur`)."""
    sol = math.sin(_E)
    return [(o * sol / (1 - o)) / (o * sol / (1 - o) + nl * g) for o, g in zip(OMBRE_JOUR, gain)]


class Ombres:
    """Occulteurs en boîtes [x0, y0, x1, y1, z0, z1] ; `a_l_ombre` suit le rayon vers le soleil (tableaux numpy admis)."""
    PEU = 4   # points au plus pour le calcul d'un coup (T723)

    def __init__(self): self.b = []; self._lues, self._t = [], np.zeros((0, 6))

    def boite(self, x0, y0, x1, y1, z0, z1): self.b.append((min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1), z0, z1))

    def table(self):
        """Les boîtes en tableau (n, 6), refait dès que `b` a changé, même à nombre égal : le contenu est comparé (T723)."""
        if self._lues != self.b: self._lues = [tuple(q) for q in self.b]; self._t = np.array(self.b, float).reshape(-1, 6)
        return self._t

    @staticmethod
    def peu(B, x, y, z):
        """Peu de points contre toutes les boîtes du tableau `B` d'un coup : mêmes opérations que la boucle de `a_l_ombre`, mêmes réponses."""
        x0, y0, x1, y1, z0, z1 = B.T; X, Y, Z = (v.reshape(-1, 1) for v in (x, y, z)); dx, dy, k = -SH[0], -SH[1], SH[2]
        ta, tb = (x0 - X) / dx, (x1 - X) / dx; ua, ub = (y0 - Y) / dy, (y1 - Y) / dy
        t0 = np.maximum(np.maximum(np.minimum(ta, tb), np.minimum(ua, ub)), 1e-3); t1 = np.minimum(np.maximum(ta, tb), np.maximum(ua, ub))
        return ((t0 < t1) & (Z + t0 / k < z1) & (Z + t1 / k > z0)).any(1).reshape(x.shape)

    def a_l_ombre(self, x, y, z):
        x, y, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(z, float))
        # au-delà, boîte par boîte : le tableau points × boîtes serait trop grand
        if x.size <= self.PEU: return self.peu(self.table(), x, y, z)
        r = np.zeros(x.shape, bool); dx, dy, k = -SH[0], -SH[1], SH[2]
        for x0, y0, x1, y1, z0, z1 in self.b:
            ta, tb = (x0 - x) / dx, (x1 - x) / dx; ua, ub = (y0 - y) / dy, (y1 - y) / dy
            t0 = np.maximum(np.maximum(np.minimum(ta, tb), np.minimum(ua, ub)), 1e-3); t1 = np.minimum(np.maximum(ta, tb), np.maximum(ua, ub))
            r |= (t0 < t1) & (z + t0 / k < z1) & (z + t1 / k > z0)
        return r


class Maille:
    """Maillage cuit dans le repère du rendu (x, hauteur, -y). `attrs` : nom → nombre de composantes, comme la géométrie
    de la place qui porte le même matériau (sinon le programme ne serait plus le sien). `fixes` : attributs que la place
    porte pour autre chose et qui gardent ici la même valeur à chaque sommet."""
    def __init__(self, attrs, fixes=None):
        self.attrs = dict(attrs); self.a = {n: [] for n in attrs}; self.idx = []; self.fixes = dict(fixes or {})

    def n(self): return len(self.a['position']) // 3

    def face(self, pts, nor, **autres):
        """Triangle ou quadrilatère ; l'ordre est remis dans le sens de `nor` (repère de la simulation)."""
        a, b, c = pts[0], pts[1], pts[2]
        u = [b[i] - a[i] for i in range(3)]; v = [c[i] - a[i] for i in range(3)]
        g = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        k = self.n()
        for i, p in enumerate(pts):
            self.a['position'] += [p[0], p[2], -p[1]]; self.a['normal'] += [nor[0], nor[2], -nor[1]]
            for nom, vals in autres.items(): self.a[nom] += list(vals[i])
            for nom, val in self.fixes.items(): self.a[nom] += list(val)
        o = list(range(len(pts))) if g[0] * nor[0] + g[1] * nor[1] + g[2] * nor[2] >= 0 else [0] + list(range(len(pts) - 1, 0, -1))
        for i in range(1, len(pts) - 1): self.idx += [k + o[0], k + o[i], k + o[i + 1]]

    def tri(self): return len(self.idx) // 3


def trancher(m, axe, v):
    """T282 — le maillage coupé par le plan x = v ou y = v de la simulation : (dessous, dessus). Chaque triangle à cheval est taillé
    le long du plan (attributs interpolés) : la boîte de chaque moitié s'arrête au plan, et celle qui est derrière la caméra n'est
    plus dessinée (`derriere`, client/src/zones/inst.ts). Les sommets des triangles entiers restent partagés."""
    k, sg = (0, 1.0) if axe == 'x' else (2, -1.0); P = m.a['position']
    r = (Maille(m.attrs, m.fixes), Maille(m.attrs, m.fixes)); vu = ({}, {})
    def garder(c, t):
        q = r[c]
        for j in t:
            if j not in vu[c]:
                vu[c][j] = q.n()
                for n, w in m.attrs.items(): q.a[n] += m.a[n][j * w:j * w + w]
            q.idx.append(vu[c][j])
    def poser(q, poly):
        b = q.n()
        for s in poly:
            for n, val in zip(m.attrs, s): q.a[n] += val
        for i in range(1, len(poly) - 1): q.idx += [b, b + i, b + i + 1]
    for i in range(0, len(m.idx), 3):
        t = m.idx[i:i + 3]; d = [sg * P[j * 3 + k] - v for j in t]
        if max(d) <= 1e-6: garder(0, t); continue
        if min(d) >= -1e-6: garder(1, t); continue
        S = [[m.a[n][j * w:j * w + w] for n, w in m.attrs.items()] for j in t]; bas, haut = [], []
        for a in range(3):
            b = (a + 1) % 3; (bas if d[a] < 0 else haut).append(S[a])
            if (d[a] < 0) != (d[b] < 0):
                f = d[a] / (d[a] - d[b]); w = [[x + (y - x) * f for x, y in zip(p, q)] for p, q in zip(S[a], S[b])]; bas.append(w); haut.append(w)
        if len(bas) >= 3: poser(r[0], bas)
        if len(haut) >= 3: poser(r[1], haut)
    return r


def _norm(v):
    m = math.sqrt(sum(c * c for c in v)) or 1.0
    return [c / m for c in v]


class Relief(Maille):
    """Volumes à couleurs de sommet (vcFlat, vcFlatP). L'ombre propre est celle du matériau ; l'ombre portée est cuite
    face par face (centre de la face) dans la teinte de l'ombre unique."""
    def __init__(self, ombres, gain=(1, 1, 1)):
        super().__init__({'position': 3, 'normal': 3, 'color': 3}); self.o, self.gain = ombres, gain

    def plan(self, pts, c, vers=None, k=1.0):
        a, b, d = pts[0], pts[1], pts[2]
        u = [b[i] - a[i] for i in range(3)]; v = [d[i] - a[i] for i in range(3)]
        n = _norm((u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]))
        if vers is not None and n[0] * vers[0] + n[1] * vers[1] + n[2] * vers[2] < 0: n = [-n[0], -n[1], -n[2]]
        m = [sum(p[i] for p in pts) / len(pts) + n[i] * 0.04 for i in range(3)]
        rgb = [x * k for x in (c if isinstance(c, list) else lin(c))]
        nl = n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1] + n[2] * VERS_SOLEIL[2]
        if nl > DOS and self.o is not None and bool(self.o.a_l_ombre(m[0], m[1], m[2])):
            rgb = [x * f for x, f in zip(rgb, ombre_mur(nl, self.gain))]
        self.face(pts, n, color=[rgb] * len(pts))

    def bloc(self, x0, y0, x1, y1, z0, z1, c, faces='hsnoe', k=1.0):
        """Boîte : h dessus, b dessous, s sud (-y), n nord, o ouest (-x), e est."""
        if 'h' in faces: self.plan([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], c, (0, 0, 1), k)
        if 'b' in faces: self.plan([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], c, (0, 0, -1), k)
        if 's' in faces: self.plan([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], c, (0, -1, 0), k)
        if 'n' in faces: self.plan([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], c, (0, 1, 0), k)
        if 'o' in faces: self.plan([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], c, (-1, 0, 0), k)
        if 'e' in faces: self.plan([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], c, (1, 0, 0), k)

    def prisme(self, cx, cy, r0, r1, z0, z1, n, c, dessus=False, rot=0.0):
        """Tronc de pyramide à n pans (rayon r0 en bas, r1 en haut)."""
        P = lambda r, i, z: (cx + r * math.cos(rot + 2 * math.pi * i / n), cy + r * math.sin(rot + 2 * math.pi * i / n), z)
        for i in range(n):
            am = rot + 2 * math.pi * (i + 0.5) / n
            self.plan([P(r0, i, z0), P(r0, i + 1, z0), P(r1, i + 1, z1), P(r1, i, z1)] if r1 > 1e-6 else [P(r0, i, z0), P(r0, i + 1, z0), (cx, cy, z1)], c, (math.cos(am), math.sin(am), 0.3 if r1 < r0 else -0.3 if r1 > r0 else 0))
        if dessus:
            for i in range(1, n - 1): self.plan([P(r1, 0, z1), P(r1, i, z1), P(r1, i + 1, z1)], c, (0, 0, 1))


class ReliefRenvoi(Relief):
    """Relief d'une rue ou d'une place de pierre claire (T271) : les façades au soleil renvoient une lumière chaude vers celles
    qui n'en ont pas. `renvoi` : gain par canal des faces verticales à l'ombre (propre ou portée) ; un dessus à l'ombre portée
    garde `sol` de soleil comme le sol de la zone. Sans cela la pierre à l'ombre ne reçoit que le ciel et vire à l'ardoise."""
    def __init__(self, ombres, gain=(1, 1, 1), renvoi=(1, 1, 1), sol=0.0):
        super().__init__(ombres, gain); self.renvoi, self.sol = renvoi, sol

    def plan(self, pts, c, vers=None, k=1.0):
        n0 = self.n(); super().plan(pts, c, vers, k)
        a, i = self.a, n0 * 3; nx, nz, my = a['normal'][i:i + 3]; ny = -my
        nl = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] + nz * VERS_SOLEIL[2]
        plein = [x * k for x in (c if isinstance(c, list) else lin(c))]; col = a['color'][i:i + 3]
        if nz > 0.75:                                                            # dessus : part de soleil renvoyée
            f = [v + (p - v) * self.sol for v, p in zip(col, plein)]
        elif nl <= DOS or any(abs(v - p) > 1e-9 for v, p in zip(col, plein)):
            m = 1.0 if nz > -0.5 else 0.6                                        # une sous-face en reçoit moins
            # une face à l'ombre portée rejoint le niveau d'une face qui tourne le dos au soleil
            b = [1 + (r - 1) * m for r in self.renvoi]; f = [v * r for v, r in zip(col, b)]
        else: return
        for j in range(n0, self.n()): a['color'][j * 3:j * 3 + 3] = f


class Murs:
    """Façades texturées (matériau des murs vitrés de la place) : une maille au soleil, une à l'ombre portée, coupées le
    long de la ligne d'ombre calculée colonne par colonne."""
    def __init__(self, ombres, al, ah):
        self.o, self.al, self.ah = ombres, al, ah
        # `aFen` : état des fenêtres de nuit des murs vitrés de la place (T255, decor/fenetres-nuit.ts), noir ici (aucune zone la nuit)
        att, noir = {'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}
        self.soleil = Maille(att, noir); self.ombre = Maille(att, noir)

    def mur(self, x0, y0, x1, y1, nx, ny, h, u0=0.0, z0=0.0, v0=None, v1=None, pas=1.0606, ku=1.0):
        """Mur de (x0, y0) à (x1, y1), normale (nx, ny), de z0 à h. u court le long du mur ; v = z / hauteur d'atlas, ou
        de v0 à v1 (bandes prises ailleurs dans l'atlas) ; `ku` : mètres d'atlas par mètre de mur."""
        L = math.hypot(x1 - x0, y1 - y0); n = (nx, ny, 0)
        V = (lambda z: z / self.ah) if v0 is None else (lambda z: v0 + (v1 - v0) * (z - z0) / (h - z0))
        P = lambda s, z: (x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L, z)
        Q = lambda m, s0, za0, zb0, s1, za1, zb1: m.face([P(s0, za0), P(s1, za1), P(s1, zb1), P(s0, zb0)], n, uv=[((u0 + s0 * ku) / self.al, V(za0)), ((u0 + s1 * ku) / self.al, V(za1)), ((u0 + s1 * ku) / self.al, V(zb1)), ((u0 + s0 * ku) / self.al, V(zb0))])
        if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] <= DOS:
            Q(self.soleil, 0, z0, h, L, z0, h); return
        nc = max(1, math.ceil(L / pas)); s = np.linspace(0, L, nc + 1); zs = np.linspace(z0, h, 161)
        X = (x0 + (x1 - x0) * s / L + nx * 0.06)[:, None]; Y = (y0 + (y1 - y0) * s / L + ny * 0.06)[:, None]
        om = self.o.a_l_ombre(X, Y, zs[None, :])
        zb = np.array([zs[np.argmin(c)] if not c.all() else h for c in om])     # premier point au soleil en montant
        zb = np.where(om[:, 0], zb, z0)
        for i in range(nc):
            a, b = float(zb[i]), float(zb[i + 1]); s0, s1 = float(s[i]), float(s[i + 1])
            if a > z0 + 1e-6 or b > z0 + 1e-6: Q(self.ombre, s0, z0, a, s1, z0, b)
            if a < h - 1e-6 or b < h - 1e-6: Q(self.soleil, s0, a, h, s1, b, h)


class Bordures(Maille):
    """Bordures de granit (matériau des bordures de la place) : `aK` = [mètres le long, travers (0 pied, 1 arête, 2 bord
    intérieur du dessus)] ; plaques de fonte : aK.y ≥ 10."""
    def __init__(self):
        super().__init__({'position': 3, 'normal': 3, 'aK': 2}); self.s = 0.0

    def bord(self, x0, y0, x1, y1, nx, ny, h=KERB_H, top=KERB_TOP):
        """Arête de trottoir de (x0, y0) à (x1, y1) ; (nx, ny) : vers la chaussée. `h`, `top` (T651) : une bordurette, plus basse."""
        L = math.hypot(x1 - x0, y1 - y0); s0 = self.s; self.s += L; s1 = self.s
        self.face([(x0, y0, 0), (x1, y1, 0), (x1, y1, h), (x0, y0, h)], (nx, ny, 0), aK=[(s0, 0), (s1, 0), (s1, 1), (s0, 1)])
        self.face([(x0, y0, h), (x1, y1, h), (x1 - nx * top, y1 - ny * top, h), (x0 - nx * top, y0 - ny * top, h)], (0, 0, 1), aK=[(s0, 1), (s1, 1), (s1, 2), (s0, 2)])

    def plaque(self, x, y, r, z=0.0):
        q = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        self.face([(x + u * r * COLLERETTE, y + w * r * COLLERETTE, z + 0.012) for u, w in q], (0, 0, 1), aK=[(u * COLLERETTE, 11 + w * COLLERETTE) for u, w in q])


class Peinture(Maille):
    """Peinture routière en rubans (decor/peinture.ts) : `aP` = (u, v, longueur, rayé), `aQ` = (lo début, lo fin, hi début, hi fin) ;
    la couleur a quatre composantes comme celle de la place depuis T200 (alpha 1 = peinture, moins = gomme) : à trois, three.js lie
    une autre variante du programme."""
    BLANC, JAUNE = lin((236, 234, 226)), lin((226, 180, 44))

    def __init__(self): super().__init__({'position': 3, 'normal': 3, 'color': 4, 'aP': 4, 'aQ': 4})

    def ruban(self, a, b, demi, raye=False, jaune=False, pli=0.0):
        """Ruban droit de a à b, peint sur ± demi de part et d'autre ; `raye` : bandes de 50 cm tous les mètres le long ;
        `pli` (T302, multiple de 0,5 m) : la feuille de sol est lue décalée d'autant en x (decor/peinture.ts), comme le sol replié."""
        L = math.hypot(b[0] - a[0], b[1] - a[1]); tx, ty = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, ny = -ty, tx
        c = self.JAUNE if jaune else self.BLANC; k = self.n()
        for bout, s, p in ((-MARGE, 0.0, a), (MARGE, L, b)):
            x, y = p[0] + tx * bout, p[1] + ty * bout
            for v in (-demi - MARGE, demi + MARGE):
                self.a['position'] += [x + nx * v, PEINTURE_H, -(y + ny * v)]; self.a['normal'] += [0, 1, 0]; self.a['color'] += [*c, 1.0]
                self.a['aP'] += [s + bout, v, L, (1 if raye else 0) + 2 * round(pli * 2)]; self.a['aQ'] += [-demi, -demi, demi, demi]
        self.idx += [k, k + 2, k + 1, k + 2, k + 3, k + 1]


def bande(v, a, b):
    """T720 : la tranche des rangs où `v`, trié dans un sens ou dans l'autre, est entre `a` et `b`, une case de plus de chaque côté : de quoi ne pas
    calculer un petit motif sur toute l'image."""
    if v[0] > v[-1]: v, a, b = -v, -b, -a
    return slice(max(0, int(np.searchsorted(v, a)) - 1), int(np.searchsorted(v, b, 'right')) + 1)


class Feuille:
    """Feuille de sol d'une zone, au format du sol de la place : 213 × 344 m (le grain du shader en dépend), lue par la
    position dans le monde repliée (u = x, v = y modulo 344 m), parce que bordures et peinture la lisent ainsi. Là où deux
    morceaux de la zone tombent sur le même texel, `second(x, y + 344)` dit lequel le prend."""
    W, H, LX, LY, X0, Y0 = 1024, 1536, 213.0, 344.0, -106.5, -172.0

    def __init__(self, second, fond):
        u = (np.arange(self.W) + 0.5) / self.W; v = (np.arange(self.H) + 0.5) / self.H
        self.x = np.broadcast_to(self.X0 + u * self.LX, (self.H, self.W)).copy()
        ya = np.broadcast_to((self.Y0 + self.LY * (v + 1))[:, None], (self.H, self.W))
        self.y = np.where(second(self.x, ya + self.LY), ya + self.LY, ya)
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond
        self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 2] = 255
        self.ombre = np.zeros((self.H, self.W))

    def rect(self, x0, y0, x1, y1): return (self.x >= x0) & (self.x < x1) & (self.y >= y0) & (self.y < y1)

    def uv(self, x, y): return ((x - self.X0) / self.LX, (y - self.Y0) / self.LY)

    def bruit(self, pas, force, graine):
        """Moutonnement doux : bruit tiré à `pas` m puis agrandi (bicubique)."""
        r = np.random.RandomState(graine); w, h = max(2, int(self.LX / pas)), max(2, int(self.LY / pas))
        im = Image.fromarray((r.rand(h, w) * 255).astype(np.uint8)).resize((self.W, self.H), Image.BICUBIC)
        self.rgb *= (1 + (np.asarray(im, float) / 255 - 0.5) * 2 * force)[..., None]

    def flou(self, a):
        return (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5

    def plans(self):
        """(Y, ombre) pleine résolution, (C1, C2) demi-résolution (ycc.ts `groundPlanes`), masque demi-résolution."""
        px = np.clip(self.rgb, 0, 255); R, G, B = px[..., 0], px[..., 1], px[..., 2]
        full = np.empty((self.H, self.W, 2), np.uint8)
        full[..., 0] = np.clip(np.round(0.299 * R + 0.587 * G + 0.114 * B), 0, 255); full[..., 1] = np.clip(np.round(self.flou(self.ombre) * 255), 0, 255)
        P0, P1 = AX
        c1 = (P0 * -0.168736 + P1 * 0.5) * R + (P0 * -0.331264 + P1 * -0.418688) * G + (P0 * 0.5 + P1 * -0.081312) * B
        c2 = (P1 * -0.168736 - P0 * 0.5) * R + (P1 * -0.331264 - P0 * -0.418688) * G + (P1 * 0.5 - P0 * -0.081312) * B
        dm = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
        half = np.empty((self.H // 2, self.W // 2, 2), np.uint8)
        half[..., 0] = np.clip(np.round(128 + dm(c1)), 0, 255); half[..., 1] = np.clip(np.round(128 + dm(c2)), 0, 255)
        return full, half, np.ascontiguousarray(self.masque[0::2, 0::2])


# ------------------------------------------------------------------ atlas de façade

def atlas_facade(graine=7, PW=1024, PH=2048):
    """Atlas d'une façade de pierre de taille à arcades de boutiques, quatre travées de 3,18 m sur 24 m de haut (le pas
    de travée, les hauteurs d'étage, les lignes de balcon et le comble de zinc sont ceux de la tuile lointaine de la place,
    `streetTexture` de decor/palais.ts : vue de loin, la zone et le lointain se superposent), plus une bande de garde-corps
    au-dessus. Rend (image RVB, masque rugosité/métal demi-résolution), ligne 0 = pied de la façade. Notre dessin : aucune
    enseigne, aucun texte."""
    AL, AH, BAY = 280.0 / 22, 25.6, 280.0 / 88
    r = np.random.RandomState(graine); sx, sz = PW / AL, PH / AH
    # --- pierre : assises de 40 cm, blocs de 0,8 à 1,3 m chacun son ton, joints fins, grain
    base = np.empty((PH, PW, 3)); base[:] = (222, 218, 210)
    ton = np.ones((PH, PW)); zc = 0.0
    while zc < AH:
        y1, y0 = int(round((AH - zc) * sz)), int(round((AH - zc - 0.4) * sz)); y0 = max(0, y0)
        xs = [0.0]
        while xs[-1] < AL - 1.4: xs.append(xs[-1] + 0.8 + 0.5 * r.rand())
        dec = r.rand() * 1.0; t0 = 1 + 0.022 * r.randn()
        for i, xa in enumerate(xs):
            xb = xs[i + 1] if i + 1 < len(xs) else AL
            t = t0 if i == 0 else 1 + 0.022 * r.randn()
            cols = (np.arange(int(round((xa + dec) * sx)), int(round((xb + dec) * sx)))) % PW
            ton[y0:y1, cols] = t; ton[y0:y1, int(round((xa + dec) * sx)) % PW] *= 0.955
        if y1 - 1 >= 0: ton[min(PH - 1, y1 - 1), :] *= 0.94
        zc += 0.4
    gr = Image.fromarray((r.rand(PH // 2, PW // 2) * 255).astype(np.uint8)).resize((PW, PH), Image.BILINEAR)
    gl = Image.fromarray((r.rand(PH // 64, PW // 64) * 255).astype(np.uint8)).resize((PW, PH), Image.BICUBIC)
    ton *= 1 + (np.asarray(gr, float) / 255 - 0.5) * 0.035 + (np.asarray(gl, float) / 255 - 0.5) * 0.05
    img = Image.fromarray(np.clip(base * ton[..., None], 0, 255).astype(np.uint8)); msk = Image.new('RGB', (PW, PH), (0, 235, 0))
    d, dm = ImageDraw.Draw(img), ImageDraw.Draw(msk)
    sal = np.ones((PH, PW))                                                    # salissures, posées sur la pierre seule à la fin
    B = lambda x0, z0, x1, z1: [int(round(x0 * sx)), int(round((AH - z1) * sz)), max(int(round(x0 * sx)), int(round(x1 * sx)) - 1), max(int(round((AH - z1) * sz)), int(round((AH - z0) * sz)) - 1)]

    def R(x0, z0, x1, z1, c, m=None):
        d.rectangle(B(x0, z0, x1, z1), fill=c)
        if m: dm.rectangle(B(x0, z0, x1, z1), fill=m)

    def voile(x0, z0, x1, z1, bas, haut):
        """Assombrit la pierre de `bas` (à z0) à `haut` (à z1), linéairement."""
        b = B(x0, z0, x1, z1); n = b[3] - b[1] + 1
        if n > 0 and b[2] >= b[0]: sal[b[1]:b[3] + 1, b[0]:b[2] + 1] *= np.linspace(haut, bas, n)[:, None]

    PIERRE, VERRE, MAT, PEINT, CLAIR, OMB = (0, 235, 0), (0, 26, 235), (0, 200, 0), (0, 150, 0), (238, 235, 228), (132, 128, 122)
    VITRE = [(76, 72, 68), (89, 84, 79), (66, 62, 59)]; VITRE_CIEL, VOILAGE, FER = (170, 164, 156), (182, 184, 186), (34, 36, 40)
    BOIS = [(30, 52, 44), (24, 24, 28), (78, 28, 32), (30, 40, 64)]

    def vitre(x0, z0, x1, z1, c):
        R(x0, z0, x1, z1, c, VERRE); h = z1 - z0
        R(x0, z1 - h * 0.3, x1, z1, tuple(min(255, v + 12) for v in c), VERRE)

    def fenetre(cx, z0, z1, genre):
        w = 0.65
        R(cx - w - 0.16, z0 - 0.1, cx + w + 0.16, z1 + 0.16, CLAIR, PIERRE)                      # chambranle
        R(cx - w - 0.22, z0 - 0.16, cx + w + 0.22, z0, (242, 239, 232), PIERRE)                  # appui
        voile(cx - w - 0.2, z0 - 0.75, cx + w + 0.2, z0 - 0.16, 1.0, 0.9)
        if genre == 'p':                                                                         # corniche de baie à l'étage noble
            R(cx - w - 0.3, z1 + 0.16, cx + w + 0.3, z1 + 0.36, (242, 239, 232), PIERRE); R(cx - w - 0.3, z1 + 0.13, cx + w + 0.3, z1 + 0.17, OMB, PIERRE)
        R(cx - w, z0, cx + w, z1, (112, 108, 104), PIERRE)                                        # tableau dans l'ombre
        R(cx - w + 0.03, z0, cx + w - 0.03, z1 - 0.07, (230, 226, 218), MAT)                      # menuiserie
        c = VITRE_CIEL if r.rand() < 0.16 else VITRE[r.randint(3)]; t = r.rand()
        for s in (-1, 1):
            xa, xb = (cx - w + 0.09, cx - 0.035) if s < 0 else (cx + 0.035, cx + w - 0.09)
            vitre(xa, z0 + 0.1, xb, z1 - 0.15, c)
            if t < 0.3 or (t < 0.45 and s < 0): R(xa if s < 0 else xa + 0.12, z0 + 0.1, xb - 0.12 if s < 0 else xb, z1 - 0.15, VOILAGE, MAT)
            if 0.45 <= t < 0.55: R(xa, z1 - 0.15 - (z1 - z0) * 0.45, xb, z1 - 0.15, (214, 206, 188), MAT)
            nb = 3 if z1 - z0 > 3 else 2
            for k in range(1, nb + 1): R(xa, z0 + 0.1 + (z1 - z0 - 0.25) * k / (nb + 1) - 0.017, xb, z0 + 0.1 + (z1 - z0 - 0.25) * k / (nb + 1) + 0.017, (230, 226, 218), MAT)
        if genre == 'b':                                                                         # garde-corps de fonte au pied de la baie
            ferronnerie(cx - w - 0.1, z0 - 0.04, cx + w + 0.1, z0 + 0.74)

    def ferronnerie(x0, z0, x1, z1):
        R(x0, z1 - 0.035, x1, z1, FER, PEINT); R(x0, z0, x1, z0 + 0.03, FER, PEINT); R(x0, z0 + 0.17, x1, z0 + 0.195, FER, PEINT)
        n = max(2, int(round((x1 - x0) / 0.106)))
        for k in range(n + 1):
            x = x0 + (x1 - x0) * k / n; px = int(round(x * sx)); d.line([px, int(round((AH - z1) * sz)), px, int(round((AH - z0) * sz))], fill=FER, width=1); dm.line([px, int(round((AH - z1) * sz)), px, int(round((AH - z0) * sz))], fill=PEINT, width=1)
        m = max(1, int(round((x1 - x0) / 0.32)))
        for k in range(m):
            xa, xb = x0 + (x1 - x0) * k / m, x0 + (x1 - x0) * (k + 1) / m; za, zb = z0 + 0.2, z1 - 0.04
            for (p, q) in (((xa, za), (xb, zb)), ((xa, zb), (xb, za))):
                d.line([int(round(p[0] * sx)), int(round((AH - p[1]) * sz)), int(round(q[0] * sx)), int(round((AH - q[1]) * sz))], fill=FER, width=2)

    for b in range(4):
        x0 = b * BAY; cx = x0 + BAY / 2; bois = BOIS[b]
        # --- rez-de-chaussée : socle, refends, arcade de boutique
        R(x0, 0, x0 + BAY, 0.45, (198, 194, 186), PIERRE)
        zr = 0.45
        while zr < 3.95:
            R(x0, zr, x0 + BAY, zr + 0.035, (150, 145, 137), PIERRE); R(x0, zr - 0.02, x0 + BAY, zr, (238, 235, 228), PIERRE); zr += 0.42
        ray, zs = 1.1, 2.85
        cb = [int(round((cx - ray - 0.2) * sx)), int(round((AH - zs - ray - 0.2) * sz)), int(round((cx + ray + 0.2) * sx)), int(round((AH - zs + ray + 0.2) * sz))]
        d.pieslice(cb, 180, 360, fill=(236, 233, 226)); dm.pieslice(cb, 180, 360, fill=PIERRE)       # archivolte
        for k in range(1, 9):
            an = math.pi * k / 9; d.line([int(round((cx + math.cos(an) * ray) * sx)), int(round((AH - zs - math.sin(an) * ray) * sz)), int(round((cx + math.cos(an) * (ray + 0.2)) * sx)), int(round((AH - zs - math.sin(an) * (ray + 0.2)) * sz))], fill=(168, 163, 155), width=1)
        R(cx - 0.14, zs + ray - 0.02, cx + 0.14, zs + ray + 0.3, (242, 239, 232), PIERRE)           # clef
        ob = [int(round((cx - ray) * sx)), int(round((AH - zs - ray) * sz)), int(round((cx + ray) * sx)), int(round((AH - zs + ray) * sz))]
        d.pieslice(ob, 180, 360, fill=(60, 58, 58)); dm.pieslice(ob, 180, 360, fill=PIERRE)          # tableau de l'arc, dans l'ombre
        R(cx - ray, 0, cx + ray, zs, (60, 58, 58), PIERRE)
        e = 0.07
        ib = [int(round((cx - ray + e) * sx)), int(round((AH - zs - ray + e) * sz)), int(round((cx + ray - e) * sx)), int(round((AH - zs + ray - e) * sz))]
        d.pieslice(ib, 180, 360, fill=bois); dm.pieslice(ib, 180, 360, fill=PEINT); R(cx - ray + e, 0, cx + ray - e, zs, bois, PEINT)
        gb = [int(round((cx - ray + 0.17) * sx)), int(round((AH - zs - ray + 0.17) * sz)), int(round((cx + ray - 0.17) * sx)), int(round((AH - zs + ray - 0.17) * sz))]
        if b == 3:                                                                               # porte cochère : vantaux à panneaux, imposte vitrée à grille
            for s in (-1, 1):
                for k in range(3):
                    za = 0.25 + k * 0.86; xa, xb = (cx - 0.9, cx - 0.1) if s < 0 else (cx + 0.1, cx + 0.9)
                    R(xa, za, xb, za + 0.7, tuple(int(v * 0.72) for v in bois), PEINT); R(xa + 0.07, za + 0.07, xb - 0.07, za + 0.63, tuple(min(255, int(v * 1.25)) for v in bois), PEINT)
            R(cx - 0.02, 0, cx + 0.02, zs, tuple(int(v * 0.5) for v in bois), PEINT); R(cx - 0.11, 1.25, cx - 0.05, 1.33, (190, 160, 90), PEINT); R(cx + 0.05, 1.25, cx + 0.11, 1.33, (190, 160, 90), PEINT)
            d.pieslice(gb, 180, 360, fill=(52, 52, 56)); dm.pieslice(gb, 180, 360, fill=VERRE)
            for k in range(1, 6):
                an = math.pi * k / 6; d.line([int(round(cx * sx)), int(round((AH - zs) * sz)), int(round((cx + math.cos(an) * (ray - 0.17)) * sx)), int(round((AH - zs - math.sin(an) * (ray - 0.17)) * sz))], fill=FER, width=2)
        else:                                                                                    # boutique : allège, vitrine, porte, imposte
            d.pieslice(gb, 180, 360, fill=(36, 36, 40)); dm.pieslice(gb, 180, 360, fill=VERRE)
            R(cx - 0.02, zs, cx + 0.02, zs + ray - 0.1, bois, PEINT)
            R(cx - ray + e, zs - 0.06, cx + ray - e, zs + 0.06, bois, PEINT)
            R(cx - ray + e, zs - 0.42, cx + ray - e, zs - 0.06, tuple(int(v * 0.8) for v in bois), PEINT)   # bandeau sans enseigne
            al = 0.55 if b != 1 else 0.7
            panneaux = [(cx - ray + 0.17, cx - 0.5), (cx - 0.42, cx + 0.42), (cx + 0.5, cx + ray - 0.17)] if b == 0 else [(cx - ray + 0.17, cx - 0.04), (cx + 0.04, cx + ray - 0.17)] if b == 1 else [(cx - ray + 0.17, cx - 0.2), (cx - 0.12, cx + ray - 0.17)]
            for i, (xa, xb) in enumerate(panneaux):
                porte = (b == 0 and i == 1) or (b == 2 and i == 0)
                vitre(xa, 0.12 if porte else al, xb, zs - 0.48, (30, 30, 33))
                if not porte:                                                                    # étalage éclairé derrière la vitre
                    R(xa + 0.05, al + 0.02, xb - 0.05, al + 0.55 + 0.3 * r.rand(), (118, 100, 76), VERRE); R(xa + 0.15, al + 0.1, xa + 0.15 + (xb - xa - 0.3) * 0.5, al + 0.38, (176, 150, 108), VERRE)
                else: R(xb - 0.1, 1.0, xb - 0.06, 1.3, (190, 160, 90), PEINT)
        # --- bandeau du balcon filant, étages, entablement
        R(x0, 4.02, x0 + BAY, 4.24, CLAIR, PIERRE); R(x0, 3.98, x0 + BAY, 4.02, OMB, PIERRE); voile(x0, 3.2, x0 + BAY, 3.98, 1.0, 0.8)
        fenetre(cx, 4.32, 7.75, 'p'); fenetre(cx, 9.0, 11.75, 'b'); fenetre(cx, 12.75, 15.3, 'b'); fenetre(cx, 15.85, 18.9, 'p')
        R(x0, 8.3, x0 + BAY, 8.42, CLAIR, PIERRE); R(x0, 8.27, x0 + BAY, 8.3, OMB, PIERRE)
        R(x0, 15.55, x0 + BAY, 15.77, CLAIR, PIERRE); R(x0, 15.51, x0 + BAY, 15.55, OMB, PIERRE); voile(x0, 14.9, x0 + BAY, 15.51, 1.0, 0.84)
        R(x0, 19.55, x0 + BAY, 20.3, (232, 228, 220), PIERRE); R(x0, 19.5, x0 + BAY, 19.55, OMB, PIERRE)
        k = 0.0
        while k < BAY - 0.05: R(x0 + k + 0.04, 20.3, x0 + k + 0.16, 20.44, (176, 171, 163), PIERRE); k += 0.2
        R(x0, 20.44, x0 + BAY, 20.72, (242, 239, 232), PIERRE); voile(x0, 19.6, x0 + BAY, 20.3, 1.0, 0.86)
        # --- comble : ardoise en rangs, lucarne, faîtage de zinc
        R(x0, 20.72, x0 + BAY, 24.0, (96, 102, 118), (0, 150, 0))
        zr = 20.8
        while zr < 23.5:
            R(x0, zr, x0 + BAY, zr + 0.025, (74, 80, 94), (0, 150, 0)); zr += 0.19
        R(x0, 20.72, x0 + BAY, 20.82, (128, 132, 142), (0, 120, 40)); R(x0, 23.5, x0 + BAY, 24.0, (150, 154, 164), (0, 120, 40))
        k = 0.25
        while k < BAY: R(x0 + k, 23.5, x0 + k + 0.03, 24.0, (118, 122, 132), (0, 120, 40)); k += 0.53
        lb = [int(round((cx - 0.66) * sx)), int(round((AH - 23.3) * sz)), int(round((cx + 0.66) * sx)), int(round((AH - 22.5) * sz))]
        d.pieslice(lb, 180, 360, fill=(150, 154, 164)); dm.pieslice(lb, 180, 360, fill=(0, 120, 40))
        R(cx - 0.62, 21.0, cx + 0.62, 22.9, (226, 222, 214), PIERRE); R(cx - 0.45, 21.15, cx + 0.45, 22.7, (230, 226, 218), MAT)
        for s in (-1, 1): vitre(cx - 0.4 if s < 0 else cx + 0.03, 21.22, cx - 0.03 if s < 0 else cx + 0.4, 22.63, VITRE[r.randint(3)])
        R(cx - 0.4, 21.9, cx + 0.4, 21.935, (230, 226, 218), MAT)
        R(x0, 0, x0 + BAY, 0.02, (120, 116, 110), PIERRE)
    # --- bande de garde-corps (balcons filants, posés en relief à la rive de la dalle) : fonte sur fond sombre
    R(0, 24.0, AL, AH, (150, 146, 140), PEINT); ferronnerie(0, 24.25, AL, 25.2)
    voile(0, 0, AL, 1.3, 0.86, 1.0)
    for _ in range(90):                                                                          # coulures sous les appuis et les bandeaux
        x = r.rand() * AL; z1 = [4.0, 8.27, 15.5, 19.5, 20.3][r.randint(5)]; L = 0.4 + 1.2 * r.rand(); w = 0.03 + 0.07 * r.rand()
        voile(x, z1 - L, x + w, z1, 1.0, 0.9 + 0.05 * r.rand())
    a = np.asarray(img, float); m = np.asarray(msk)
    pierre = (m[..., 1] == 235)[..., None]
    a = np.where(pierre, a * sal[..., None], a)
    a = np.clip(a + r.randn(PH, PW, 1) * 1.6, 0, 255).astype(np.uint8)
    mm = np.asarray(Image.fromarray(m).resize((PW // 2, PH // 2), Image.BOX))
    mm = np.dstack([mm, np.full(mm.shape[:2], 255, np.uint8)])
    return np.ascontiguousarray(a[::-1]), np.ascontiguousarray(mm[::-1]), AL, AH


def webp(rgb, qualite=86):
    b = io.BytesIO(); Image.fromarray(rgb).save(b, 'WEBP', quality=qualite, method=6)
    return b.getvalue()


# ------------------------------------------------------------------ toile en mètres (T260) : atlas à plusieurs rangées

class Toile:
    """Atlas peint en mètres (x le long de la façade, z vers le haut) : image, masque rugosité/métal du matériau des murs
    vitrés, et salissures posées à la fin sur la pierre seule. Une zone y peint ses rangées (une façade par rangée, qui se
    répète sur toute la largeur) ; `rendre` donne l'image et le masque demi-résolution, ligne 0 = pied."""
    PIERRE, VERRE, MAT, PEINT, ZINC = (0, 235, 0), (0, 26, 235), (0, 200, 0), (0, 150, 0), (0, 120, 40)

    def __init__(self, al, ah, pw, ph, fond=(222, 218, 210), graine=7):
        self.AL, self.AH, self.PW, self.PH = al, ah, pw, ph; self.sx, self.sz = pw / al, ph / ah
        self.r = np.random.RandomState(graine)
        self.img = Image.new('RGB', (pw, ph), fond); self.msk = Image.new('RGB', (pw, ph), self.PIERRE)
        self.d, self.dm = ImageDraw.Draw(self.img), ImageDraw.Draw(self.msk); self.sal = np.ones((ph, pw))

    def X(self, x): return int(round(x * self.sx))

    def Z(self, z): return int(round((self.AH - z) * self.sz))

    def B(self, x0, z0, x1, z1): return [self.X(x0), self.Z(z1), max(self.X(x0), self.X(x1) - 1), max(self.Z(z1), self.Z(z0) - 1)]

    def R(self, x0, z0, x1, z1, c, m=None):
        self.d.rectangle(self.B(x0, z0, x1, z1), fill=c)
        if m: self.dm.rectangle(self.B(x0, z0, x1, z1), fill=m)

    def demi(self, cx, cz, r, c, m=None, a0=180, a1=360):
        """Demi-disque (ou secteur) au-dessus de (cx, cz)."""
        b = [self.X(cx - r), self.Z(cz + r), self.X(cx + r), self.Z(cz - r)]
        self.d.pieslice(b, a0, a1, fill=c)
        if m: self.dm.pieslice(b, a0, a1, fill=m)

    def poly(self, pts, c, m=None):
        q = [(self.X(x), self.Z(z)) for x, z in pts]; self.d.polygon(q, fill=c)
        if m: self.dm.polygon(q, fill=m)

    def trait(self, x0, z0, x1, z1, c, l=1, m=None):
        q = [self.X(x0), self.Z(z0), self.X(x1), self.Z(z1)]; self.d.line(q, fill=c, width=l)
        if m: self.dm.line(q, fill=m, width=l)

    def voile(self, x0, z0, x1, z1, bas, haut):
        """Assombrit la pierre de `bas` (à z0) à `haut` (à z1), linéairement."""
        b = self.B(x0, z0, x1, z1); n = b[3] - b[1] + 1
        if n > 0 and b[2] >= b[0]: self.sal[max(0, b[1]):b[3] + 1, max(0, b[0]):b[2] + 1] *= np.linspace(haut, bas, n)[max(0, -b[1]):, None]

    def appareil(self, x0, z0, x1, z1, c, assise=0.42, bloc=(0.8, 1.3), ecart=0.022, joint=0.955):
        """Pierre de taille : assises, blocs chacun son ton, joints fins (dans les salissures : la pierre seule les prend)."""
        self.R(x0, z0, x1, z1, c, self.PIERRE); r = self.r; z = z0
        while z < z1 - 1e-6:
            b = self.B(x0, z, x1, min(z1, z + assise)); x = x0 - r.rand() * bloc[1]
            while x < x1:
                xb = x + bloc[0] + (bloc[1] - bloc[0]) * r.rand(); a, e = max(b[0], self.X(x)), min(b[2] + 1, self.X(xb))
                if e > a: self.sal[b[1]:b[3] + 1, a:e] *= 1 + ecart * r.randn(); self.sal[b[1]:b[3] + 1, a] *= joint
                x = xb
            self.sal[b[3], b[0]:b[2] + 1] *= joint - 0.015; z += assise

    def coller(self, x0, z0, x1, z1, rgb, masque):
        """Colle une image et son masque (ligne 0 = pied, comme `atlas_facade` les rend) dans le cadre, remis à sa taille."""
        b = [self.X(x0), self.Z(z1), self.X(x1), self.Z(z0)]; t = (b[2] - b[0], b[3] - b[1])
        self.img.paste(Image.fromarray(np.ascontiguousarray(rgb[::-1])).resize(t, Image.LANCZOS), (b[0], b[1]))
        self.msk.paste(Image.fromarray(np.ascontiguousarray(masque[::-1, :, :3])).resize(t, Image.NEAREST), (b[0], b[1]))

    def rendre(self, grain=1.6):
        a = np.asarray(self.img, float); m = np.asarray(self.msk)
        a = np.where((m[..., 1] == 235)[..., None], a * self.sal[..., None], a)
        a = np.clip(a + self.r.randn(self.PH, self.PW, 1) * grain, 0, 255).astype(np.uint8)
        mm = np.asarray(Image.fromarray(m).resize((self.PW // 2, self.PH // 2), Image.BOX))
        mm = np.dstack([mm, np.full(mm.shape[:2], 255, np.uint8)])
        return np.ascontiguousarray(a[::-1]), np.ascontiguousarray(mm[::-1])
