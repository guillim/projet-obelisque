"""Socle des monuments de la butte construits à part (T1245) : couleurs de sommet (`vcFlat`), lumière cuite sur la géométrie elle-même au soleil du
lieu (`zones_outils.VERS_SOLEIL`, tourné ou non), et la même interface de pose que la basilique. Pièces : `funiculaire.py`, `halle_saint_pierre.py`,
`manege.py`. Notice : docs/lieux/monuments-butte.md. Contrôle : python3 -I tools/lieux/commun/monuments_butte_controle.py

    M = Halle(self.O, x, y, rot, z=altitude, poser=self.solide).batir()          # x, y, rot (radians) dans le repère du lieu, z absolu
    M.mailles            {nom: Maille} fixes, déjà en place dans le repère du lieu
    M.mobiles()          {nom: (Maille dans son repère, [[x, hauteur, -y, rotation, échelle]...])} : modèles de `inst`, bougés par `butte-mobiles.ts`
    M.solides()  M.emprises()  M.exclusion()  M.dans()

Un lot mobile n'est jamais cuit avec l'ombre d'une seule position : voir `patiner`."""
import math

import numpy as np

import voir
import zones_outils as ZO
from repere import Repere, bandes
# la lumière du jeu et son renvoi, réglés une fois pour la butte (T1246) : la carte d'environnement compte aussi pour `vcFlat`
from sacre_coeur import CREUX, RENVOI_BUTTE, SOLEIL, ambiance
from zones_outils import Maille, Relief, lin

# teintes communes (sRGB) : spécification du quartier
BRIQUE, FER, ZINC, PIERRE, VERRE, SOMBRE = (160, 100, 82), (66, 94, 86), (143, 152, 163), (210, 204, 190), (74, 94, 104), (52, 50, 50)


class Releve(Relief):
    """Relief qui retient, par face, sa teinte nue et son nombre de sommets ; `Monument.patiner` en tire la lumière cuite."""
    def __init__(self): super().__init__(None); self.nues, self.coins, self.eclairees = [], [], None

    def plan(self, pts, c, vers=None, k=1.0):
        pts = [p for i, p in enumerate(pts) if math.dist(p, pts[i - 1]) > 1e-4]
        if len(pts) < 3: return
        super().plan(pts, c, vers, k); self.coins.append(len(pts)); self.nues.append([x * k for x in lin(c)])


class Trace(Repere):
    """Le repère local du monument dans celui du lieu, à la hauteur `z`."""
    def __init__(self, cible, x, y, rot, z, poser=None): super().__init__(cible, x, y, rot, poser); self.z = z

    def plan(self, pts, c, vers=None, k=1.0): super().plan([(p[0], p[1], p[2] + self.z) for p in pts], c, vers, k)


class Regard:
    """Les triangles `T` [n, 3, 3] vus de très loin depuis la direction `D`, un pixel tous les `pas` mètres : `cache(Q)` dit quels points sont derrière."""
    def __init__(self, T, D, pas):
        D = np.asarray(D, float) / np.linalg.norm(D); U = np.cross(D, (0.0, 0.0, 1.0) if abs(D[2]) < 0.99 else (1.0, 0.0, 0.0)); U /= np.linalg.norm(U)
        self.B = np.stack([U, np.cross(U, D), D]); t = T @ self.B.T; self.bas = t.reshape(-1, 3).min(0) - (2 * pas, 2 * pas, 1.0); t = t - self.bas; self.pas = pas
        X, Y, W = t[..., 0] / pas, t[..., 1] / pas, t[..., 2]; self.L, self.H = int(X.max()) + 3, int(Y.max()) + 3
        q = (X[:, 1] - X[:, 0]) * (Y[:, 2] - Y[:, 0]) - (X[:, 2] - X[:, 0]) * (Y[:, 1] - Y[:, 0]); ok = np.abs(q) > 1e-6; q = np.where(ok, q, 1.0)
        a = ((W[:, 1] - W[:, 0]) * (Y[:, 2] - Y[:, 0]) - (W[:, 2] - W[:, 0]) * (Y[:, 1] - Y[:, 0])) / q; b = ((X[:, 1] - X[:, 0]) * (W[:, 2] - W[:, 0]) - (X[:, 2] - X[:, 0]) * (W[:, 1] - W[:, 0])) / q
        self.plan = a, b, W[:, 0] - a * X[:, 0] - b * Y[:, 0]; self.haut, self.fond = W.max(1), W.min(1); self.qui = voir.trace(X, Y, W, ok, self.L, self.H)

    def cache(self, Q, marge):
        q = np.asarray(Q, float) @ self.B.T - self.bas; x, y, w = q[:, 0] / self.pas, q[:, 1] / self.pas, q[:, 2]; i, j = x.astype(int), y.astype(int)
        ici = (i >= 0) & (j >= 0) & (i < self.L) & (j < self.H); t = np.where(ici, self.qui[np.clip(j, 0, self.H - 1), np.clip(i, 0, self.L - 1)], -1)
        a, b, c = self.plan; return (t >= 0) & (np.clip(a[t] * x + b[t] * y + c[t], self.fond[t], self.haut[t]) > w + marge)


def directions(n):
    """`n` directions réparties sur la sphère (spirale)."""
    i = np.arange(n) + 0.5; z = 1 - 2 * i / n; a = i * math.pi * (3 - math.sqrt(5)); r = np.sqrt(1 - z * z); return np.stack([r * np.cos(a), r * np.sin(a), z], 1)


def triangles(mailles):
    """[n, 3, 3] : les triangles dans le repère du lieu (x, y, hauteur)."""
    T = np.concatenate([np.asarray(m.a['position'], float).reshape(-1, 3)[np.asarray(m.idx)].reshape(-1, 3, 3) for m in mailles]); return np.stack([T[..., 0], -T[..., 2], T[..., 1]], -1)


class Monument:
    # lots qui bougent : {nom: 'glisse' (cap constant) ou 'tourne'} ; leurs poses locales [x, y, z] sont dans `places`
    MOBILES, places = {}, {}
    # la basilique, blanche et dégagée, garde tout le renvoi ; un mur clair au ras des maisons, dans leur ombre, en prend moins : à son taux il brillait plus qu'elle
    RENVOI = 1 + (RENVOI_BUTTE - 1) * 0.4

    def __init__(self, O, x, y, rot=0.0, z=0.0, poser=None):
        self.O, self.pose, self.z, self.poser = O, (x, y, rot), z, poser; self.R = Trace(None, x, y, rot, z, poser); self.lots = {}

    # --- interface de lieu
    @property
    def mailles(self): return {k: m for k, m in self.lots.items() if k not in self.MOBILES}

    def mobiles(self):
        r = {}; x, y, rot = self.pose; c, s = math.cos(rot), math.sin(rot)
        for nom in self.MOBILES:
            q = self.lots[nom]; m = Maille(q.attrs); m.idx = list(q.idx); m.a['color'] = list(q.a['color']); px, py, pz = self.places[nom][0]; ox, oy = self.R.p(px, py)
            for k, d in (('position', (ox, self.z + pz, -oy)), ('normal', (0.0, 0.0, 0.0))):
                v = np.asarray(q.a[k], float).reshape(-1, 3) - d; m.a[k] = np.stack([v[:, 0] * c - v[:, 2] * s, v[:, 1], v[:, 0] * s + v[:, 2] * c], 1).reshape(-1).tolist()
            r[nom] = m, [[*(lambda p: (p[0], self.z + w, -p[1]))(self.R.p(u, v)), rot, 1.0] for u, v, w in self.places[nom]]
        return r

    def masses(self):
        """[(contour local, bas, haut)] : ce qui porte ombre et ce qui arrête."""
        raise NotImplementedError

    def emprises(self): return [([self.R.p(*p) for p in c], b - a) for c, a, b in self.masses()]

    def exclusion(self, marge=0.5):
        """Rectangle local des masses poussé de `marge` : rien d'autre du lieu ne doit y être bâti."""
        P = [p for c, *_ in self.masses() for p in c]; x0, x1, y0, y1 = min(p[0] for p in P) - marge, max(p[0] for p in P) + marge, min(p[1] for p in P) - marge, max(p[1] for p in P) + marge
        return [self.R.p(*p) for p in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]

    def dans(self): return [self.R.p(sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c)) for c, *_ in self.masses()]

    def occulteurs(self, pas=2.0):
        """Donne au lieu ce qui porte ombre sur son sol, en bandes droites de son repère. Le monument n'y lit jamais sa propre ombre."""
        for c, a, b in self.masses():
            c = [self.R.p(*p) for p in c]; xs = [p[0] for p in c]; n = max(1, round((max(xs) - min(xs)) / pas)); l = (max(xs) - min(xs)) / n; suite = None
            for xm, y0, y1 in bandes(c, l, min(xs), max(xs)):
                # des bandes de même longueur côte à côte ne font qu'une boîte
                if suite and abs(suite[1] - y0) + abs(suite[3] - y1) < 1e-6 and abs(suite[2] - xm + l / 2) < 1e-6: suite[2] = xm + l / 2; continue
                if suite: self.O.boite(*suite, a + self.z, b + self.z)
                suite = [xm - l / 2, y0, xm + l / 2, y1]
            if suite: self.O.boite(*suite, a + self.z, b + self.z)

    def solides(self, tag='zone-pavillon'):
        """Un solide droit par masse, à la hauteur absolue de son dessus."""
        for c, _, b in self.masses():
            x0, x1, y0, y1 = min(p[0] for p in c), max(p[0] for p in c), min(p[1] for p in c), max(p[1] for p in c); self.R.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, tag, round(self.z + b, 2))

    # --- dessin et lumière
    def lot(self, nom): self.lots.setdefault(nom, Releve()); self.R.cible = self.lots[nom]; self.Q = self.R; return self.Q

    def batir(self):
        self.lots.clear(); self.construire()
        if self.O is not None: self.occulteurs()
        self.patiner()
        # attributs arrondis : le même dessin, bien moins lourd dans le paquet
        for m in self.lots.values():
            for k, g in (('position', 1024), ('normal', 256), ('color', 512)): m.a[k] = (np.round(np.asarray(m.a[k]) * g) / g).tolist()
        return self

    def patiner(self, rayons=48, tours=12):
        """Lumière cuite. Fixe : l'ombre portée (centre de la face) ôte le soleil, la part de ciel vue de chaque sommet règle le renvoi. « tourne » : le
        soleil est moyenné sur `tours` positions du plateau, aucune ombre ne tourne avec lui. « glisse » : sa seule part de ciel, sans rien d'autre autour."""
        S = np.array(ZO.VERS_SOLEIL)
        for nom, m in self.lots.items():
            sorte = self.MOBILES.get(nom); T = triangles([m]) if sorte == 'glisse' else triangles([q for k, q in self.lots.items() if self.MOBILES.get(k) != 'glisse'])
            p, n = (np.asarray(m.a[k], float).reshape(-1, 3)[:, [0, 2, 1]] * (1, -1, 1) for k in ('position', 'normal')); coins = np.asarray(m.coins); f = np.repeat(np.arange(len(coins)), coins); nue = np.asarray(m.nues)[f]
            centre = np.stack([np.bincount(f, p[:, i]) for i in range(3)], 1) / coins[:, None]; nf = n[np.cumsum(coins) - coins]; e = centre[f] - p; l = np.linalg.norm(e, axis=1, keepdims=True); q = p + e * np.minimum(0.35, 0.2 / np.maximum(l, 1e-6)) + n * 0.12
            D = directions(rayons); w = np.clip(n @ D.T, 0, None); vu = np.stack([~Regard(T, d, 0.15).cache(q, 0.1) for d in D], 1); a = (w * vu).sum(1) / w.sum(1); dessus = np.clip(n[:, 2:3], 0, 1)
            if sorte == 'tourne':
                L = [2 * math.pi * k / tours for k in range(tours)]; soleils = [np.array((S[0] * math.cos(t) - S[1] * math.sin(t), S[0] * math.sin(t) + S[1] * math.cos(t), S[2])) for t in L]
                X = np.stack([np.clip(n @ s, 0, None) for s in soleils], 1); clair = np.stack([~Regard(T, s, 0.03).cache(q, 0.1) for s in soleils], 1); nl = X.mean(1)[:, None]; lit = ((X * clair).sum(1) / np.maximum(X.sum(1), 1e-6))[:, None]
            else:
                m.eclairees = np.ones(len(coins), bool) if sorte else (nf @ S > 0) & ~Regard(T, S, 0.05).cache(centre + nf * 0.04, 0.12); nl = np.clip(n @ S, 0, None)[:, None]; lit = np.where(m.eclairees[f][:, None], 1.0, 0.4 * dessus * dessus)
            # le renvoi vient d'en bas et d'en face : entier sur un mur, moitié sur un dessus, `CREUX` au fond d'un creux ; un dessus à l'ombre garde 0,4 de soleil, comme le sol des lieux
            H = ambiance(n[:, 2:3]); R = 1 + (self.RENVOI - 1) * (1 - 0.5 * dessus)
            m.a['color'] = (nue * (SOLEIL * nl * lit + H * R * (CREUX + (1 - CREUX) * a)[:, None] ** (0.9, 1.0, 1.12)) / (SOLEIL * nl + H)).reshape(-1).tolist()

    # --- primitives (repère local)
    def boite(self, x0, y0, x1, y1, z0, z1, c, faces='hsnoe', k=1.0): self.Q.bloc(x0, y0, x1, y1, z0, z1, c, faces, k)

    def anneau(self, r0, r1, z0, z1, n, c, rot=0.0, dedans=False, k=1.0, x=0.0, y=0.0):
        """Tronc de cône à n pans, du rayon r0 (z0) au rayon r1 (z1) ; `c` : une teinte, ou une fonction du pan. `dedans` : faces vers l'axe (dessous d'un toit)."""
        P = lambda r, i, z: (x + r * math.cos(rot + 2 * math.pi * i / n), y + r * math.sin(rot + 2 * math.pi * i / n), z); s = -1 if dedans else 1
        for i in range(n):
            am = rot + 2 * math.pi * (i + 0.5) / n; v = (s * (z1 - z0) * math.cos(am), s * (z1 - z0) * math.sin(am), s * (r0 - r1) * math.cos(math.pi / n)); self.Q.plan([P(r0, i, z0), P(r0, i + 1, z0), P(r1, i + 1, z1), P(r1, i, z1)], c(i) if callable(c) else c, v, k)

    def P(self, o, t, n, u, z, d=0.0):
        """Point d'un plan de façade : origine o, tangente t, normale n (dehors), abscisse u, hauteur z, avancée d."""
        return (o[0] + t[0] * u + n[0] * d, o[1] + t[1] * u + n[1] * d, z)

    def quad(self, m, u0, z0, u1, z1, c, d=0.0, k=1.0):
        P = self.P; self.Q.plan([P(*m, u0, z0, d), P(*m, u1, z0, d), P(*m, u1, z1, d), P(*m, u0, z1, d)], c, (*m[2], 0), k)

    def caisse(self, m, u0, z0, u1, z1, d, c, faces='fgdhb', k=1.0):
        """Boîte en saillie de `d` sur un plan de façade `m` = (o, t, n) ; f face, g/d côtés, h dessus, b dessous."""
        P = self.P; Q = self.Q; t = m[1]
        if 'f' in faces: self.quad(m, u0, z0, u1, z1, c, d, k)
        for f, z, s in (('h', z1, 1), ('b', z0, -1)):
            if f in faces: Q.plan([P(*m, u0, z), P(*m, u1, z), P(*m, u1, z, d), P(*m, u0, z, d)], c, (0, 0, s), k)
        for f, u, s in (('g', u0, -1), ('d', u1, 1)):
            if f in faces: Q.plan([P(*m, u, z0), P(*m, u, z0, d), P(*m, u, z1, d), P(*m, u, z1)], c, (t[0] * s, t[1] * s, 0), k)

    def percer(self, m, u0, u1, z0, z1, trous, c, bord, prof, fond=VERRE, seg=6, nuance=lambda i: 1.0):
        """Mur plan percé de baies en plein cintre (axe, demi-largeur, bas, naissance) : tableaux et intrados de teinte `bord`, fond vitré en retrait de `prof`, sa clarté multipliée
        par `nuance` (rang de la baie)."""
        P = self.P; Q = self.Q; u = u0; n = m[2]; face = lambda A: Q.plan([P(*m, *a) for a in A], c, (*n, 0))
        for i, (uc, w, zb, zs) in enumerate(sorted(trous)):
            if uc - w > u + 1e-6: face([(u, z0), (uc - w, z0), (uc - w, z1), (u, z1)])
            if zb > z0 + 1e-6: face([(uc - w, z0), (uc + w, z0), (uc + w, zb), (uc - w, zb)]); Q.plan([P(*m, uc - w, zb), P(*m, uc + w, zb), P(*m, uc + w, zb, -prof), P(*m, uc - w, zb, -prof)], bord, (0, 0, 1))
            A = [(uc - w * math.cos(math.pi * j / seg), zs + w * math.sin(math.pi * j / seg)) for j in range(seg + 1)]; B = [(uc - w, zs), *((uc - w + 2 * w * j / (seg - 2), z1) for j in range(seg - 1)), (uc + w, zs)]
            for a, b, d, e in zip(A, A[1:], B[1:], B): face([a, b, d, e])
            for s in (-1, 1): Q.plan([P(*m, uc + s * w, zb), P(*m, uc + s * w, zs), P(*m, uc + s * w, zs, -prof), P(*m, uc + s * w, zb, -prof)], bord, (-m[1][0] * s, -m[1][1] * s, 0))
            for a, b in zip(A, A[1:]):
                x, z = uc - (a[0] + b[0]) / 2, zs - (a[1] + b[1]) / 2; Q.plan([P(*m, *a), P(*m, *b), P(*m, *b, -prof), P(*m, *a, -prof)], bord, (m[1][0] * x, m[1][1] * x, z))
            # le fond : un seul polygone convexe, sans point au centre
            Q.plan([P(*m, uc - w, zb, -prof), P(*m, uc + w, zb, -prof), *(P(*m, *a, -prof) for a in A[::-1])], fond, (*n, 0), nuance(i)); u = uc + w
        if u1 > u + 1e-6: face([(u, z0), (u1, z0), (u1, z1), (u, z1)])
