"""Plan d'un lieu tiré de son relevé (T363) : immeubles, chaussées, pelouses et eau en masques de 25 cm, contours, aire de jeu en boîtes
calées sur les murs, fronts bâtis. Aucun dessin ici : `brouillon.py` pose les pièces de la bibliothèque sur ce plan."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from repere import aire_s, dedans, net
from zones_tuileries_feuil import _simplifier

PAS = 0.25
RETRAIT = 6.0                                      # le long de la place, l'aire commence à cette profondeur (hors de la gorge de la porte)
# ce que la place dessine déjà au bord d'un cadre (les deux palais du nord, palais.ts) : ni façade ni sol à nous là
HUB = [(-105.5, 174.84, -11.4, 194.84), (11.4, 174.84, 105.5, 194.84)]
# les quatre sorties : porte, normale, rang de lisses (GATES, world.ts ; -1 : grille), pièces du lointain remplacées, murs de la place
SORTIES = {'nord': dict(x=0, y=170.3, nx=0, ny=1, porte=0, gorge=11.4, remplace=['royale-chaussee', 'royale-murs', 'royale-murs-dos', 'royale-murs-ombre', 'lointain-royale'],
                        murs=[{'x': -11.6, 'y': 183.4, 'hw': 0.91, 'hh': 11.4}, {'x': 11.6, 'y': 183.4, 'hw': 0.91, 'hh': 11.4}]),
           'sud': dict(x=0, y=-170.3, nx=0, ny=-1, porte=1, gorge=6.4, remplace=[]),
           'ouest': dict(x=-106, y=-3.3, nx=-1, ny=0, porte=2, gorge=3.8, remplace=[]),
           'est': dict(x=106.3, y=0, nx=1, ny=0, porte=-1, gorge=2.9, remplace=['tuileries-loin', 'tuileries-massifs'])}


def sortie_de(cadre):
    """La sortie que touche un cadre [x0, x1, y0, y1] : son bord longe celui de la place."""
    x0, x1, y0, y1 = cadre
    e = {'nord': abs(y0 - 172), 'sud': abs(y1 + 172), 'ouest': abs(x1 + 106.5), 'est': abs(x0 - 106.5)}
    n = min(e, key=e.get)
    if e[n] > 8: raise SystemExit('le cadre ne touche aucune sortie de la place : donner --porte')
    return n


def points(e): return e.get('s') or e.get('l') or ([e['p']] if 'p' in e else [])


def coins(b):
    """Coins d'une boîte [x0, y0, x1, y1], ou tournée de `b[4]` degrés autour de son milieu (T385), dans le sens direct."""
    x0, y0, x1, y1 = b[:4]; r = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    if len(b) < 5: return r
    c, s, x, y = math.cos(math.radians(b[4])), math.sin(math.radians(b[4])), (x0 + x1) / 2, (y0 + y1) / 2
    return [(x + (u - x) * c - (v - y) * s, y + (u - x) * s + (v - y) * c) for u, v in r]


def dans_boite(b, x, y, m=0.0):
    """Vrai si (x, y) est dans la boîte, à `m` m au moins de ses bords."""
    if len(b) > 4: c, s, u, v = math.cos(math.radians(b[4])), math.sin(math.radians(b[4])), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; x, y = u + (x - u) * c + (y - v) * s, v + (y - v) * c - (x - u) * s
    return b[0] + m <= x <= b[2] - m and b[1] + m <= y <= b[3] - m


def ponter(ext, trous):
    """Contour extérieur et ses trous réunis en un seul contour par des ponts (tri par oreilles, règle pair-impair)."""
    p = list(ext)
    for t in sorted(trous, key=lambda t: -max(q[0] for q in t)):
        i, j = min(((i, j) for i in range(len(p)) for j in range(len(t))), key=lambda ij: math.dist(p[ij[0]], t[ij[1]]))
        p = p[:i + 1] + t[j:] + t[:j + 1] + p[i:]
    return p


# T1060 : OpenStreetMap range parmi les « building » les bateaux à demeure ; ils flottent sur la Seine, ce ne sont pas des immeubles
BATEAUX = {'boat', 'houseboat', 'ship'}


class Plan:
    """`d` : relevé ; `cadre` [x0, x1, y0, y1] ; `s` : sortie (x, y, nx, ny). Masques [rang de y, rang de x]."""
    def __init__(self, d, cadre, s, style, marge=6.0, hub=HUB):
        self.hub, self.portee, self.exclus = hub, 30.0, set()                                     # T385 : jusqu'où les fronts se voient, et les immeubles dessinés autrement
        self.d, self.cadre, self.s, self.style = d, cadre, s, style
        self.x0, self.x1, self.y0, self.y1 = cadre
        self.l, self.h = round((self.x1 - self.x0) / PAS), round((self.y1 - self.y0) / PAS)
        self.X = self.x0 + (np.arange(self.l) + 0.5) * PAS; self.Y = self.y0 + (np.arange(self.h) + 0.5) * PAS
        self.immeubles = []
        for b in d.get('batiments', []):
            if b.get('building') in BATEAUX: continue
            p = net(b['s']) if len(b.get('s', ())) >= 3 else []
            if len(p) >= 3 and abs(aire_s(p)) >= 12 and any(self.ici(x, y) for x, y in p): self.immeubles.append((p if aire_s(p) > 0 else p[::-1], b))
        self.bati = self.masque([p for p, _ in self.immeubles]) | self.masque([[(a, b), (c, b), (c, e), (a, e)] for a, b, c, e in self.hub])
        self.rues = [r for r in d.get('chaussees', []) if 'l' in r and r.get('highway') != 'service']
        self.chaussee = self._chaussees() if style != 'jardin' else np.zeros_like(self.bati)
        self.bassins = [net(b['s']) for b in d.get('bassins', []) if len(b.get('s', ())) >= 4 and abs(aire_s(b['s'])) > 20 and all(self.ici(x, y, 2) for x, y in b['s'])]
        self.eau = self.masque(self.bassins)
        allees = self.ruban([(a['l'], 3.2) for a in d.get('allees', []) if 'l' in a])
        self.herbe = self.masque([net(p['s']) for p in d.get('pelouses', []) if len(p.get('s', ())) >= 3]) & ~self.bati & ~self.elargir(self.chaussee, 4.0) & ~allees & ~self.elargir(self.bati, 2.0) & ~self.elargir(self.eau, 3.0)
        self.herbe = self.arrondir(self.herbe, 1.2)
        self.fleurs = [net(p['s']) for p in d.get('fleurs', []) if len(p.get('s', ())) >= 3 and all(self.ici(x, y, 1) for x, y in p['s'])]
        self.libre = ~self.bati
        self._jouable(marge)

    # --------------------------------------------------------------- masques
    def ici(self, x, y, m=0.0): return self.x0 + m <= x <= self.x1 - m and self.y0 + m <= y <= self.y1 - m

    def px(self, x, y): return (x - self.x0) / PAS, (y - self.y0) / PAS

    def masque(self, polys):
        im = Image.new('1', (self.l, self.h)); dr = ImageDraw.Draw(im)
        for p in polys:
            if len(p) >= 3: dr.polygon([(u - 0.5, v - 0.5) for u, v in (self.px(*q) for q in p)], fill=1)
        return np.array(im, bool)

    def ruban(self, lignes):
        """Lignes [(points, largeur m)], bouts carrés prolongés, coudes ronds."""
        im = Image.new('1', (self.l, self.h)); dr = ImageDraw.Draw(im)
        for g, w in lignes:
            for a, b in zip(g, g[1:]):
                L = math.dist(a, b)
                if L < 0.05: continue
                nx, ny = -(b[1] - a[1]) / L * w / 2, (b[0] - a[0]) / L * w / 2
                dr.polygon([(u - 0.5, v - 0.5) for u, v in (self.px(*q) for q in ((a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny), (a[0] - nx, a[1] - ny)))], fill=1)
            for p in g[1:-1]:
                u, v = self.px(*p); r = w / 2 / PAS; dr.ellipse([u - r, v - r, u + r, v + r], fill=1)
        return np.array(im, bool)

    def elargir(self, m, d):
        """Masque élargi d'un carré de demi-côté `d` m (sommes cumulées)."""
        k = round(d / PAS); c = np.pad(m.astype(np.int32), k + 1).cumsum(0).cumsum(1); w = 2 * k + 1
        return (c[w:, w:] - c[:-w, w:] - c[w:, :-w] + c[:-w, :-w])[:m.shape[0], :m.shape[1]] > 0

    def arrondir(self, m, r):
        """Coins arrondis d'un rayon d'environ `r` m : les bords droits ne bougent pas."""
        return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r / PAS)), int) > 127

    def lire(self, m, x, y):
        i, j = int((x - self.x0) / PAS), int((y - self.y0) / PAS)
        return bool(m[j, i]) if 0 <= i < self.l and 0 <= j < self.h else False

    def se_voit(self, r):
        """T451 : le front `r` (x0, y0, x1, y1, nx, ny) a-t-il, en plan, une ligne de vue vers l'aire jouable sans immeuble entre les deux ?"""
        j, i = np.nonzero(self.jouable); pas = max(1, len(i) // 900); X, Y = self.x0 + (i[::pas] + 0.5) * PAS, self.y0 + (j[::pas] + 0.5) * PAS; t = np.linspace(0, 1, 160)[:, None]
        for k in (0.04, 0.27, 0.5, 0.73, 0.96):
            a, b = r[0] + (r[2] - r[0]) * k + r[4] * 1.2, r[1] + (r[3] - r[1]) * k + r[5] * 1.2; u = (X - a) * r[4] + (Y - b) * r[5] > 0
            if not u.any(): continue
            I, J = ((a + (X[u] - a) * t - self.x0) / PAS).astype(int), ((b + (Y[u] - b) * t - self.y0) / PAS).astype(int); d = (I >= 0) & (I < self.l) & (J >= 0) & (J < self.h)
            if not (self.bati[J.clip(0, self.h - 1), I.clip(0, self.l - 1)] & d).any(0).all(): return True
        return False

    def largeur(self, r):
        """Largeur roulable d'une rue du relevé : la sienne, sinon ses files ; plus une file de stationnement de chaque côté."""
        if r.get('width'): return float(str(r['width']).split()[0])
        n = int(r.get('lanes') or 2); return n * 3.2 + (4.4 if r.get('highway') in ('primary', 'secondary') else 2.2)

    def _chaussees(self):
        m = self.ruban([(r['l'], self.largeur(r)) for r in self.rues]) & ~self.elargir(self.bati, 3.4)
        coeur = self.ruban([(r['l'], 5.0) for r in self.rues]) & ~self.elargir(self.bati, 1.2)
        return self.arrondir(m | coeur, 2.6)

    def chaussee_aux_bordures(self, x, y):
        """T385 : la chaussée telle que la Ville la borde (plan de voirie) : tout ce qu'on atteint de (x, y) sans passer une bordure ni un
        mur. Les refuges en sortent seuls."""
        im = Image.new('1', (self.l, self.h)); dr = ImageDraw.Draw(im)
        for b in self.d.get('ville', {}).get('bordures', []):
            if b.get('l'): dr.line([self.px(*q) for q in b['l']], fill=1, width=2)
        mur = np.array(im, bool) | self.bati; im = Image.fromarray((~mur * 255).astype(np.uint8)).copy(); u, v = self.px(x, y)
        ImageDraw.floodfill(im, (int(u), int(v)), 128); return self.elargir(np.asarray(im) == 128, PAS) & ~self.elargir(self.bati, 2.5)            # un trottoir au moins au pied des murs, là où le relevé n'en a pas

    def tenir_aire(self, boites):
        """T385 : aire tenue à la main, dans un repère tourné : on joue là et nulle part ailleurs."""
        self.jouable = self.libre & self.masque([coins(b) for b in boites])

    # --------------------------------------------------------------- aire de jeu
    def profondeur(self, x, y): return (x - self.s['x']) * self.s['nx'] + (y - self.s['y']) * self.s['ny']

    def travers(self, x, y): return (x - self.s['x']) * self.s['ny'] - (y - self.s['y']) * self.s['nx']

    def _jouable(self, marge):
        """Cases où l'on joue : libres, à `marge` du bord du cadre ; dans une rue, à 12 m au plus au-delà des fronts dans les rues transversales."""
        X, Y = np.meshgrid(self.X, self.Y); P, T = self.profondeur(X, Y), self.travers(X, Y)
        j = self.libre & (P < P.max() - marge)
        self.cotes = None
        if self.style == 'rue':
            # demi-largeurs de la rue : les plus fréquentes de part et d'autre de l'axe
            axe = 0 if self.s['ny'] else 1; g, dr = [], []
            c = round((self.s['x'] - self.x0) / PAS) if axe == 0 else round((self.s['y'] - self.y0) / PAS)
            lignes = self.libre if axe == 0 else self.libre.T
            for r in lignes[::8]:
                if not r[c]: continue
                a = c - np.argmax(~r[c::-1]) if (~r[c::-1]).any() else 0; b = c + np.argmax(~r[c:]) if (~r[c:]).any() else len(r)
                g.append((c - a) * PAS); dr.append((b - c) * PAS)
            q = lambda v: float(np.percentile(v, 60)); self.cotes = (q(g), q(dr))
            u = (X - self.s['x']) if axe == 0 else (Y - self.s['y'])
            j &= (u > -self.cotes[0] - 12) & (u < self.cotes[1] + 12)
        else: j &= (X > self.x0 + (marge if not self.s['nx'] else 0)) & (X < self.x1 - (marge if not self.s['nx'] else 0)) & (Y > self.y0 + (marge if not self.s['ny'] else 0)) & (Y < self.y1 - (marge if not self.s['ny'] else 0))
        # le long de la place, on n'entre que par la porte
        g = self.s['gorge']; j &= (P > RETRAIT) | (np.abs(T) < g)
        self.jouable = self._atteint(j)

    def _atteint(self, j):
        """Ce qu'on atteint depuis la porte, passages de moins de 2 m fermés : les cours n'en sont pas."""
        k = 4; h, l = self.h // k, self.l // k; J = j[:h * k, :l * k].reshape(h, k, l, k).all((1, 3)); vu = np.zeros_like(J)
        i0, j0 = int((self.s['x'] + self.s['nx'] * 8 - self.x0) / PAS / k), int((self.s['y'] + self.s['ny'] * 8 - self.y0) / PAS / k)
        file = [(j0, i0)]; vu[j0, i0] = True
        while file:
            b, a = file.pop()
            for q, p in ((b, a - 1), (b, a + 1), (b - 1, a), (b + 1, a)):
                if 0 <= q < h and 0 <= p < l and J[q, p] and not vu[q, p]: vu[q, p] = True; file.append((q, p))
        g = np.zeros_like(j); g[:h * k, :l * k] = vu.repeat(k, 0).repeat(k, 1); return j & self.elargir(g, 1.0)

    def boites(self, nb=16, mini=6.0):
        """Aire en boîtes [x0, y0, x1, y1] : rectangles les plus grands du sol jouable, gloutons, calés sur les murs."""
        k = 4; h, l = self.h // k, self.l // k; J = self.jouable[:h * k, :l * k].reshape(h, k, l, k).all((1, 3))
        rect = set(); H = np.zeros(l, int)
        for j in range(h):
            H = np.where(J[j], H + 1, 0); pile = []
            for i, v in enumerate([*H.tolist(), 0]):
                d = i
                while pile and pile[-1][1] >= v:
                    d, w = pile.pop()
                    if w and w * (i - d) >= 14: rect.add((d, j + 1 - w, i, j + 1))
                if v: pile.append((d, v))
        if not rect: raise SystemExit('aucun sol libre dans le cadre')
        R = np.array(sorted(rect)); reste = J.copy(); r = []
        pi, pj = int((self.s['x'] + self.s['nx'] * 8 - self.x0) / PAS / k), int((self.s['y'] + self.s['ny'] * 8 - self.y0) / PAS / k)
        for n in range(nb):
            c = np.pad(reste.astype(int), ((1, 0), (1, 0))).cumsum(0).cumsum(1)
            gain = c[R[:, 3], R[:, 2]] - c[R[:, 1], R[:, 2]] - c[R[:, 3], R[:, 0]] + c[R[:, 1], R[:, 0]]
            # la première tient la porte ; les suivantes recouvrent une boîte déjà prise sur 2 m au moins
            ok = (R[:, 0] <= pi) & (pi < R[:, 2]) & (R[:, 1] <= pj) & (pj < R[:, 3]) if n == 0 else np.zeros(len(R), bool)
            for a in r:
                ix, iy = np.minimum(R[:, 2], a[2]) - np.maximum(R[:, 0], a[0]), np.minimum(R[:, 3], a[3]) - np.maximum(R[:, 1], a[1]); ok |= (ix >= 3) & (iy >= 3)
            if not ok.any(): break
            gain = np.where(ok, gain, 0); m = int(np.argmax(gain))
            if gain[m] < (mini if len(r) < 9 else 2 * mini): break
            r.append(R[m].tolist()); a = r[-1]; reste[a[1]:a[3], a[0]:a[2]] = False
        r = [self._caler(a, k) for a in r]
        # deux boîtes bout à bout laissent une encoche au joueur (son rayon) : l'une avance de 1 m dans l'autre, là où le sol est libre
        liens = []
        for i, a in enumerate(r):
            for b in r[:i] + r[i + 1:]:
                for q in (0, 1):
                    o = 1 - q
                    if abs(a[q] - b[q + 2]) > 0.3 or min(a[o + 2], b[o + 2]) - max(a[o], b[o]) < 1: continue
                    for c, cote, v in ((a, q, a[q] - 1.0), (b, q + 2, b[q + 2] + 1.0)):
                        s = list(c); s[(cote + 2) % 4] = c[cote]; s[cote] = v; i0, i1 = sorted((s[0], s[2])); j0, j1 = sorted((s[1], s[3])); m = self.jouable[int((j0 - self.y0) / PAS):int((j1 - self.y0) / PAS), int((i0 - self.x0) / PAS):int((i1 - self.x0) / PAS)]
                        if m.size and m.mean() > 0.99: c[cote] = round(v, 2); break
                    else:
                        s = [0.0] * 4; s[o], s[o + 2], s[q], s[q + 2] = max(a[o], b[o]), min(a[o + 2], b[o + 2]), a[q] - 1.0, a[q] + 1.0; liens.append([round(v, 2) for v in s])
        return r + [s for s in liens if not any(c[0] <= s[0] and c[1] <= s[1] and c[2] >= s[2] and c[3] >= s[3] for c in r)]

    def _caler(self, a, k):
        """Côtés poussés jusqu'au mur, au quart de mètre."""
        a = [v * k for v in a]; J = self.jouable
        for _ in range(k):
            if a[0] > 0 and J[a[1]:a[3], a[0] - 1].all(): a[0] -= 1
            if a[1] > 0 and J[a[1] - 1, a[0]:a[2]].all(): a[1] -= 1
            if a[2] < self.l and J[a[1]:a[3], a[2]].all(): a[2] += 1
            if a[3] < self.h and J[a[3], a[0]:a[2]].all(): a[3] += 1
        return [round(self.x0 + a[0] * PAS, 2), round(self.y0 + a[1] * PAS, 2), round(self.x0 + a[2] * PAS, 2), round(self.y0 + a[3] * PAS, 2)]

    # --------------------------------------------------------------- contours
    def contours(self, m, tol=0.4, mini=3.0):
        """Contours simplifiés d'un masque : [(extérieur, [trous])], intérieur à gauche, morceaux de moins de `mini` m² oubliés."""
        b = np.pad(m, 1); suiv = {}
        for (dj, di), pas in (((-1, 0), lambda i, j: ((i, j), (i + 1, j))), ((0, 1), lambda i, j: ((i + 1, j), (i + 1, j + 1))), ((1, 0), lambda i, j: ((i + 1, j + 1), (i, j + 1))), ((0, -1), lambda i, j: ((i, j + 1), (i, j)))):
            v = b & ~np.roll(b, (-dj, -di), (0, 1))
            for j, i in zip(*(q.tolist() for q in np.nonzero(v))): p, q = pas(i - 1, j - 1); suiv.setdefault(p, []).append(q)
        r = []
        while suiv:
            p = next(iter(suiv)); c = [p]; q = suiv[p].pop()
            if not suiv[p]: del suiv[p]
            while q != p:
                c.append(q); s = suiv[q]; n = s.pop() if len(s) == 1 else s.pop(0)
                if not s: del suiv[q]
                q = n
            r.append(c)
        out, trous = [], []
        for c in r:
            c = [(self.x0 + i * PAS, self.y0 + j * PAS) for i, j in c]; s = aire_s(c)
            if abs(s) < mini: continue
            k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i])); c = c[k:] + c[:k]; k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i]))
            c = _simplifier(c[:k + 1], tol)[:-1] + _simplifier(c[k:] + c[:1], tol)[:-1]
            if len(c) >= 3: (out if s > 0 else trous).append(c)
        return [(c, [t for t in trous if dedans(c, *t[0])]) for c in out]

    # --------------------------------------------------------------- fronts bâtis
    def epaisseur(self, x0, y0, x1, y1, nx, ny, maxi=12.0):
        """Bâti derrière un mur (m), au plus mince : le toit d'une rangée ne doit pas déborder de l'autre côté."""
        L = math.dist((x0, y0), (x1, y1)); r = maxi
        for i in range(max(1, int(L / 2))):
            t = (i + 0.5) / max(1, int(L / 2)); x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; e = 1.0
            while e < r and (self.lire(self.bati, x - nx * e, y - ny * e) or not self.ici(x - nx * e, y - ny * e)): e += 0.5
            r = min(r, e)
        return r

    def fronts(self):
        """Murs qu'on voit du sol jouable : [(x0, y0, x1, y1, nx, ny, immeuble)], normale vers la rue, les voisins alignés à la suite."""
        vue = self._atteint(self.libre) & self.elargir(self.jouable, self.portee); r = []       # les cours fermées n'ont pas de façade
        for q, (p, _) in enumerate(self.immeubles):
            if q in self.exclus: continue
            for (ax, ay), (bx, by) in zip(p, p[1:] + p[:1]):
                L = math.dist((ax, ay), (bx, by))
                if L < 0.4: continue
                nx, ny = (by - ay) / L, -(bx - ax) / L; vu = lambda x, y: self.ici(x, y) and self.lire(vue, x, y)
                if vu((ax + bx) / 2 + nx * 0.8, (ay + by) / 2 + ny * 0.8) or L > 4: r += [(*s, nx, ny, q) for s in self._hors_hub((ax, ay), (bx, by), lambda x, y: vu(x + nx * 0.8, y + ny * 0.8))]
        return r

    def _hors_hub(self, a, b, vu):
        """Ce qui reste d'un mur une fois ôté ce que la place dessine déjà, ce qui sort du cadre et ce qu'un voisin cache."""
        n = max(2, int(math.dist(a, b) / 0.25)); r, deb = [], None
        net = getattr(self, 'fronts_net', None)                                    # T455 : boîtes où ce lieu dessine les fronts, le reste est à son voisin
        pris = getattr(self, 'murs_voisin', None)                                  # T651 : là où le paquet du voisin a déjà une façade
        L_ = math.dist(a, b); en = lambda t: bool(pris) and pris(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[1] - a[1]) / L_, (a[0] - b[0]) / L_)
        chez = lambda x, y: net is None or any(u <= x <= w and v <= y <= z for u, v, w, z in net)
        def joint(ici, la):
            """T710 : où la façade du voisin finit, entre `ici` (libre) et `la` (prise) : la nôtre commence là, sans vide."""
            for _ in range(5): m = (ici + la) / 2; ici, la = (ici, m) if en(m) else (m, la)
            return ici
        bon = lambda t: not en(t) and chez(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) and self.ici(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) and not any(u - 0.8 <= a[0] + (b[0] - a[0]) * t <= w + 0.8 and v - 3 <= a[1] + (b[1] - a[1]) * t <= z + 0.1 for u, v, w, z in self.hub)
        for i in range(n + 1):
            v = bon(i / n) and (i in (0, n) or vu(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n))
            if v and deb is None: deb = joint(i / n, (i - 1) / n) if i and en((i - 1) / n) else i / n
            if deb is not None and (not v or i == n):
                f = i / n if v else joint((i - 1) / n, i / n) if en(i / n) else (i - 1) / n
                if (f - deb) * math.dist(a, b) > 0.4: r.append((a[0] + (b[0] - a[0]) * deb, a[1] + (b[1] - a[1]) * deb, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
                deb = None
        return r

    def rangees(self, ecart=0.7, coude=3.0):
        """Fronts mis bout à bout : [(x0, y0, x1, y1, nx, ny, [(s0, s1, immeuble)])]. Deux murs voisins à moins de `ecart` m d'un même plan et de
        `coude` degrés n'en font qu'un ; les décrochements de moins de 1,5 m sont redressés."""
        F = [f for f in self.fronts()]; r = []; pris = set()
        cle = sorted(range(len(F)), key=lambda i: -math.dist(F[i][:2], F[i][2:4]))
        for i in cle:
            if i in pris: continue
            x0, y0, x1, y1, nx, ny, q = F[i]; L = math.dist((x0, y0), (x1, y1))
            if L < 2.2: continue
            tx, ty = (x1 - x0) / L, (y1 - y0) / L; pris.add(i); S = [(0.0, L, q)]; bouge = True
            while bouge:
                bouge = False
                for j in cle:
                    if j in pris: continue
                    g = F[j]; m = ((g[0] + g[2]) / 2 - x0, (g[1] + g[3]) / 2 - y0)
                    if g[4] * nx + g[5] * ny < math.cos(math.radians(coude)) and math.dist(g[:2], g[2:4]) > 1.6: continue
                    if g[4] * nx + g[5] * ny < 0.2 or abs(m[0] * nx + m[1] * ny) > ecart: continue
                    sa, sb = sorted(((g[0] - x0) * tx + (g[1] - y0) * ty, (g[2] - x0) * tx + (g[3] - y0) * ty))
                    if sa - max(s[1] for s in S) > 1.6 or min(s[0] for s in S) - sb > 1.6 or any(min(sb, s[1]) - max(sa, s[0]) > 0.8 for s in S): continue
                    S.append((sa, sb, g[6])); pris.add(j); bouge = True
            S.sort(); a, b = S[0][0], S[-1][1]; T = []; o = a if getattr(self, 'fronts_par_immeuble', False) else 0.0     # T455 : sans ce recul, un front dont le plus long mur n'est pas au bout passait pour un seul immeuble
            for sa, sb, q in S:                                                   # les maisons se touchent ; les miettes vont à la voisine
                if T and (T[-1][2] == q or sb - o - T[-1][1] < 4.0): T[-1] = (T[-1][0], sb - a, T[-1][2])
                else: T.append((T[-1][1] if T else 0.0, sb - a, q))
            r.append((x0 + tx * a, y0 + ty * a, x0 + tx * b, y0 + ty * b, nx, ny, T))
        return r
