"""Notre-Dame-de-Lorette (B1080), en volumes à couleurs de sommet : un seul dessin pour tous les lieux qui la voient, sous tous ses côtés.
Plan : emprise d'OpenStreetMap (axe à 102,4°). Hauteurs : LiDAR HD de l'IGN, au-dessus du sol devant le portail. Détails et pierre : photos de décembre 2026,
après le ravalement (le relevé de 2021 la montrait noire). Aucune image, aucun appel de dessin de plus.
Repère : u en travers (vers l'est, côté rue Fléchier), w le long de la nef depuis le nu du portail (vers le chevet), z la hauteur."""
import math
import random

import sculptures as SC
import zones_outils as ZO

PIERRE, CLAIR, CREUX, FOND, ACANTHE = (214, 194, 160), (226, 208, 175), (150, 130, 104), (122, 104, 82), (190, 170, 138)
ZINC, PLOMB, FER, PORTE, LETTRE = (116, 124, 132), (52, 56, 60), (34, 38, 50), (34, 44, 38), (96, 104, 88)
VERDET, CROIX, FEUILLE, BAC = (74, 128, 104), (176, 180, 184), ((52, 66, 36), (70, 84, 44), (40, 52, 30)), (132, 130, 126)
SOL_ENROBE, SOL_DALLE = (88, 84, 86), (150, 144, 138)

# demi-largeurs, bouts et hauteurs mesurés
TERRASSE, NEF, AILE, AVANT, ARRIERE = 1.35, 7.0, 16.2, 12.3, 13.7
COL, SOUS_ENT, EGOUT, FAITE = (-6.15, -2.05, 2.05, 6.15), 14.95, 17.6, 20.7
FIN_NEF, FIN_AILE, FIN = 46.0, 48.5, 58.6
CORNICHE, ACROTERE, ACROTERE_R = 10.2, 12.1, 12.2
SOUCHE, HAUT_SOUCHE = 6.5, 21.9
TOUR, TOUR_W, HAUT_TOUR = 3.5, 52.5, 34.2
ABSIDE = 5.5

# lettres en traits, dans une case de 1 sur 1
TRAITS = {'A': ((0, 0, .5, 1), (.5, 1, 1, 0), (.2, .35, .8, .35)), 'B': ((.1, 0, .1, 1), (.1, 1, .8, .8), (.8, .8, .1, .52), (.1, .52, .9, .25), (.9, .25, .1, 0)),
          'E': ((.1, 0, .1, 1), (.1, 1, .85, 1), (.1, .5, .7, .5), (.1, 0, .85, 0)), 'G': ((.9, .85, .5, 1), (.5, 1, .1, .5), (.1, .5, .5, 0), (.5, 0, .9, .2), (.9, .2, .9, .45)),
          'I': ((.5, 0, .5, 1),), 'L': ((.15, 0, .15, 1), (.15, 0, .85, 0)), 'M': ((0, 0, .15, 1), (.15, 1, .5, .2), (.5, .2, .85, 1), (.85, 1, 1, 0)),
          'N': ((.1, 0, .1, 1), (.1, 1, .9, 0), (.9, 0, .9, 1)), 'R': ((.1, 0, .1, 1), (.1, 1, .85, .75), (.85, .75, .1, .5), (.1, .5, .9, 0)),
          'T': ((.5, 0, .5, 1), (.05, 1, .95, 1)), 'V': ((0, 1, .5, 0), (.5, 0, 1, 1)), '·': ((.42, .5, .58, .5),)}


class _Ombre:
    """L'ombre que l'église se porte à elle-même, ajoutée à celle du lieu."""
    BLOCS = ((-NEF, NEF, 0, FIN_NEF, 0, 18.6), (-8, 8, -5.2, 0.5, SOUS_ENT, 18.6), (-AILE, AILE, 3, FIN_AILE, 0, ACROTERE), (-AVANT, AVANT, 0, 3, 0, ACROTERE),
             (-ARRIERE, ARRIERE, FIN_AILE, FIN, 0, ACROTERE_R), (-SOUCHE, SOUCHE, FIN_NEF, 59, 0, HAUT_SOUCHE), (-TOUR, TOUR, TOUR_W - TOUR, TOUR_W + TOUR, 0, 33),
             (-4.1, 4.1, TOUR_W - 4.1, TOUR_W + 4.1, 33, HAUT_TOUR))     # les colonnes n'y sont pas : leur ombre, plus fine que nos faces, les rayerait

    def __init__(self, avant, o, eu, ew):
        S = ZO.VERS_SOLEIL; self.avant, self.o, self.eu, self.ew, self.tout = avant, o, eu, ew, False
        self.s = (S[0] * eu[0] + S[1] * eu[1], S[0] * ew[0] + S[1] * ew[1], S[2])

    def a_l_ombre(self, x, y, z):
        if self.tout: return True
        if self.avant is not None and bool(self.avant.a_l_ombre(x, y, z)): return True
        x, y = x - self.o[0], y - self.o[1]; p = (x * self.eu[0] + y * self.eu[1], x * self.ew[0] + y * self.ew[1], z)
        for b in self.BLOCS:
            t0, t1 = 0.02, 200.0
            for i in range(3):
                d = self.s[i] or 1e-9; a, c = (b[2 * i] - p[i]) / d, (b[2 * i + 1] - p[i]) / d; t0, t1 = max(t0, min(a, c)), min(t1, max(a, c))
            if t1 - t0 > 0.05: return True
        return False


class Lorette:
    def __init__(self, V, lieu, axe):
        """`lieu` : du repère du jeu à celui du lieu ; `axe` [x, y, cap] : milieu du portail et sens de la nef, mètres et degrés du jeu."""
        x, y, cap = axe; c, s = math.cos(math.radians(cap)), math.sin(math.radians(cap))
        self.V, self.P2 = V, lambda u, w: tuple(lieu(x + c * w + s * u, y + s * w - c * u)); self.alea = random.Random(1823)
        o = self.o = self.P2(0, 0); d = lambda q: (q[0] - o[0], q[1] - o[1]); self.eu, self.ew = d(self.P2(1, 0)), d(self.P2(0, 1))

    # ------------------------------------------------------------- outils
    def P(self, u, w, z): return (*self.P2(u, w), z)

    def N(self, n): return (n[0] * self.eu[0] + n[1] * self.ew[0], n[0] * self.eu[1] + n[1] * self.ew[1], n[2])

    def f(self, pts, ton, n, k=1.0, bas=None):
        """Face dirigée vers `n` ; `k` : clarté ; `bas` : clarté propre à chaque sommet (creux et salissures)."""
        V = self.V; n0 = V.n(); V.plan([self.P(*q) for q in pts], ton, self.N(n), k); a, i = V.a['color'], n0 * 3
        nx, nz, my = V.a['normal'][i:i + 3]; nl = nx * ZO.VERS_SOLEIL[0] - my * ZO.VERS_SOLEIL[1] + nz * ZO.VERS_SOLEIL[2]
        # un mur que le soleil rase prend une part du renvoi, comme `tour` : sans elle il vire au gris à côté du même mur à l'ombre
        rase = [e ** (1 - nl / 0.45) for e in V.renvoi] if ZO.DOS < nl < 0.45 and abs(nz) < 0.5 and abs(a[i] - ZO.lin(ton)[0] * k) < 1e-9 else (1, 1, 1)
        for j in range(V.n() - n0): g = bas[j] if bas else 1.0; a[i + j * 3:i + j * 3 + 3] = [v * g * e for v, e in zip(a[i + j * 3:i + j * 3 + 3], rase)]

    def boite(self, u0, u1, w0, w1, z0, z1, ton, faces='sneoh', k=1.0):
        """Boîte : s devant (-w), n derrière, e et o les côtés, h dessus, b dessous."""
        for q, a, b, n in (('s', (u0, w0), (u1, w0), (0, -1, 0)), ('n', (u1, w1), (u0, w1), (0, 1, 0)), ('e', (u1, w0), (u1, w1), (1, 0, 0)), ('o', (u0, w1), (u0, w0), (-1, 0, 0))):
            if q in faces: self.f([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], ton, n, k)
        for q, z, n in (('h', z1, 1), ('b', z0, -1)):
            if q in faces: self.f([(u0, w0, z), (u1, w0, z), (u1, w1, z), (u0, w1, z)], ton, (0, 0, n), k)

    def mur(self, A, B, z0, z1, baies=(), ton=PIERRE, larg=3.6, haut=1.9, pied=True, sous=True):
        """Mur d'appareil de A à B, le dehors à droite de la marche : des carreaux de pierre au ton inégal, plus sombres au pied et sous la corniche.
        `baies` : (s, demi-largeur, bas, haut, cintre, ton du fond, creux) ; `cintre` : le haut est l'arc de rayon `demi-largeur`."""
        L = math.dist(A, B); t = ((B[0] - A[0]) / L, (B[1] - A[1]) / L); n = (t[1], -t[0]); Q = lambda s, z, d=0.0: (A[0] + t[0] * s + n[0] * d, A[1] + t[1] * s + n[1] * d, z); N = (*n, 0)
        def coupes(a, b, pas, fixes):
            r = sorted({a, b, *(q for q in fixes if a < q < b)}); s = [a]
            for p, q in zip(r, r[1:]): m = max(1, round((q - p) / pas)); s += [p + (q - p) * i / m for i in range(1, m + 1)]
            return s
        S = coupes(0, L, larg, [q for b in baies for q in (b[0] - b[1], b[0] + b[1])]); Z = coupes(z0, z1, haut, [q for b in baies for q in (b[2], b[3])])
        g = lambda z: (0.86 if pied and z < z0 + 0.05 else 1.0) * (0.9 if sous and z > z1 - 0.05 else 1.0)
        for za, zb in zip(Z, Z[1:]):
            for sa, sb in zip(S, S[1:]):
                if any(b[0] - b[1] < (sa + sb) / 2 < b[0] + b[1] and b[2] < (za + zb) / 2 < b[3] for b in baies): continue
                self.f([Q(sa, za), Q(sb, za), Q(sb, zb), Q(sa, zb)], ton, N, self.alea.uniform(0.95, 1.03), (g(za), g(za), g(zb), g(zb)))
        for s, r, b, h, cintre, fond, d in baies:
            zs = h - r if cintre else h; m = 5 if cintre else 0; arc = [(s + r * math.cos(math.pi * i / (2 * m)), zs + r * math.sin(math.pi * i / (2 * m))) for i in range(m + 1)] if m else []
            bord = [(s - r, b), (s + r, b)] + (arc + [(2 * s - q, z) for q, z in arc[-2::-1]] if m else [(s + r, h), (s - r, h)]); c = (s, (b + zs) / 2)
            self.f([Q(*q, -d) for q in bord], fond, N)
            for p, q in zip(bord, bord[1:] + bord[:1]):
                e = (c[0] - (p[0] + q[0]) / 2, c[1] - (p[1] + q[1]) / 2); e = (0, 1) if p[1] == q[1] == b else e
                self.f([Q(*p), Q(*q), Q(*q, -d), Q(*p, -d)], ton, (t[0] * e[0], t[1] * e[0], e[1]), 0.8)
            for j in (1, -1):
                for p, q in zip(arc, arc[1:]): self.f([Q(s + j * (v[0] - s), v[1]) for v in (p, q)] + [Q(s + j * (q[0] - s), h), Q(s + j * (p[0] - s), h)], ton, N)
        return Q, N

    def cordon(self, c, z0, z1, d, ton=CLAIR, ouvert=False, dessous=0.62):
        """Moulure saillante de `d` le long du contour `c` (le dehors à droite de la marche), à onglets ; sa sous-face est sombre."""
        m = len(c); E = []
        for i in range(m):
            N = []
            for a, b in ((c[i - 1], c[i]), (c[i], c[(i + 1) % m])): l = math.dist(a, b); N.append(((b[1] - a[1]) / l, -(b[0] - a[0]) / l))
            if ouvert and i in (0, m - 1): N = [N[1] if i == 0 else N[0]] * 2
            k = 1 + N[0][0] * N[1][0] + N[0][1] * N[1][1]; E.append((c[i][0] + d * (N[0][0] + N[1][0]) / k, c[i][1] + d * (N[0][1] + N[1][1]) / k))
        for i in range(m - 1 if ouvert else m):
            a, b, p, q = c[i], c[(i + 1) % m], E[i], E[(i + 1) % m]; l = math.dist(a, b); n = ((b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0)
            self.f([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], ton, n); self.f([(*a, z0), (*b, z0), (*q, z0), (*p, z0)], ton, (0, 0, -1), dessous); self.f([(*a, z1), (*b, z1), (*q, z1), (*p, z1)], ton, (0, 0, 1))

    def dents(self, a, b, z0, z1, d, pas, large, k=0.8):
        """Modillons sous une corniche, de a à b."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); m = max(1, round(L / pas))
        for i in range(m):
            s = L * (i + 0.5) / m; Q = lambda e, o, z: (a[0] + t[0] * (s + e) + n[0] * o, a[1] + t[1] * (s + e) + n[1] * o, z); h = large / 2
            self.f([Q(-h, d, z0), Q(h, d, z0), Q(h, d, z1), Q(-h, d, z1)], CLAIR, (*n, 0), k)
            for e in (-h, h): self.f([Q(e, 0, z0), Q(e, d, z0), Q(e, d, z1), Q(e, 0, z1)], CLAIR, (t[0] * e, t[1] * e, 0), k * 0.8)

    def tour(self, u, w, prof, n, a0=0.0, a1=2 * math.pi):
        """Solide de révolution à normales lisses : `prof` [(z, rayon, ton, clarté)] de bas en haut, de l'angle a0 à a1 (0 : vers l'est, un quart de tour : vers le chevet)."""
        V, S = self.V, ZO.VERS_SOLEIL
        for (z0, r0, c, k0), (z1, r1, _, k1) in zip(prof, prof[1:]):
            h = math.hypot(z1 - z0, r0 - r1); nz, nh = (r0 - r1) / h, (z1 - z0) / h
            for i in range(n):
                a, b = (a0 + (a1 - a0) * (i + q) / n for q in (0, 1)); Q = [(a, r0, z0, k0), (b, r0, z0, k0), (b, r1, z1, k1), (a, r1, z1, k1)][:4 if r1 > 1e-6 else 3]
                m = (a + b) / 2; p = self.P(u + (r0 + r1) / 2 * math.cos(m), w + (r0 + r1) / 2 * math.sin(m), (z0 + z1) / 2); nm = self.N((math.cos(m) * nh, math.sin(m) * nh, nz))
                cache = bool(V.o.a_l_ombre(*(p[j] + nm[j] * 0.06 for j in range(3)))); nor, col = [], []
                for g, _, _, k in Q:
                    v = self.N((math.cos(g) * nh, math.sin(g) * nh, nz)); nl = sum(e * q for e, q in zip(v, S)); l = 0.0 if cache else min(1.0, max(0.0, nl / 0.45)); plein = [e * k for e in ZO.lin(c)]
                    if cache and nl > 0.02: plein = [e * q for e, q in zip(plein, ZO.ombre_mur(nl, V.gain))]
                    nor.append(v); col.append([e * q ** (1 - l) for e, q in zip(plein, V.renvoi)])
                n0 = V.n(); V.face([self.P(u + r * math.cos(g), w + r * math.sin(g), z) for g, r, z, _ in Q], nm, color=col); V.a['normal'][n0 * 3:] = [e for v in nor for e in (v[0], v[2], -v[1])]

    def figure(self, L, u, w, z, ech, vers=0.0, ton=CLAIR):
        """Pose une figure de `sculptures.py` ; elle regarde le parvis, tournée de `vers` radians vers l'est."""
        V, S = self.V, ZO.VERS_SOLEIL; pos, nor, col, idx = L.rendre(ZO.lin(ton), ech); c, s = math.cos(vers), math.sin(vers); k = V.n()
        T = lambda x, y: (x * s + y * c, -x * c + y * s)
        for i in range(0, len(pos), 3):
            p = T(pos[i], -pos[i + 2]); q = self.P(u + p[0], w + p[1], z + pos[i + 1]); m = T(nor[i], -nor[i + 2]); v = self.N((*m, nor[i + 1])); l = min(1.0, max(0.0, sum(a * b for a, b in zip(v, S)) / 0.45))
            V.a['position'] += [q[0], q[2], -q[1]]; V.a['normal'] += [v[0], v[2], -v[1]]; V.a['color'] += [e * r ** (1 - l) for e, r in zip(col[i:i + 3], V.renvoi)]
        V.idx += [k + i for i in idx]

    # ------------------------------------------------------------- l'église
    def poser(self):
        V = self.V; avant = V.o; V.o = _Ombre(avant, self.o, self.eu, self.ew)
        try: self.portique(); self.fronton(); self.corps(); self.chevet(); self.clocher(); self.parvis()
        finally: V.o = avant

    def colonne(self, u, w):
        z, h = TERRASSE, SOUS_ENT
        self.boite(u - 0.95, u + 0.95, w - 0.95, w + 0.95, z, z + 0.25, CLAIR, 'sneoh')
        self.tour(u, w, [(z + .25, .94, CLAIR, .8), (z + .45, .94, CLAIR, 1), (z + .55, .8, CLAIR, .75), (z + .75, .86, CLAIR, 1), (z + .82, .74, PIERRE, .85), (z + 4.6, .74, PIERRE, 1), (h - 1.85, .64, PIERRE, .95)], 12)
        # chapiteau : la corbeille s'évase, deux rangs de feuilles s'en détachent, une volute sous chaque angle du tailloir
        self.tour(u, w, [(h - 1.85, .74, CLAIR, 1), (h - 1.72, .7, ACANTHE, .7), (h - 1.0, .74, ACANTHE, .85), (h - .5, .84, ACANTHE, .95), (h - .22, .98, ACANTHE, 1)], 10)
        for rang, (zb, zh, rb, rh) in enumerate(((h - 1.74, h - 1.14, .71, .95), (h - 1.3, h - .66, .75, 1.04))):
            for i in range(8):
                a = (i + rang / 2) * math.pi / 4; R = lambda r, e, zz: (u + r * math.cos(a) - e * math.sin(a), w + r * math.sin(a) + e * math.cos(a), zz)
                self.f([R(rb, -.27, zb), R(rb, .27, zb), R(rh, .2, zh), R(rh, -.2, zh)], CLAIR, (math.cos(a), math.sin(a), -.3), 1, (.7, .7, 1.05, 1.05))
        for x in (-1, 1):
            for y in (-1, 1): self.f([(u + x * .62, w + y * .44, h - .85), (u + x * .44, w + y * .62, h - .85), (u + x * .78, w + y * .98, h - .2), (u + x * .98, w + y * .78, h - .2)], CLAIR, (x, y, -.4), 1, (.75, .75, 1, 1))
        self.boite(u - 1.0, u + 1.0, w - 1.0, w + 1.0, h - .22, h, CLAIR)

    def portique(self):
        W = -4.3
        for u in COL: self.colonne(u, W)
        for u in (COL[0], COL[3]):
            self.boite(u - .75, u + .75, -.35, 0, TERRASSE, SOUS_ENT - 1.8, PIERRE, 'seo'); self.boite(u - .95, u + .95, -.55, 0, SOUS_ENT - 1.8, SOUS_ENT, CREUX, 'seob')
        # le mur du fond, tout entier à l'ombre du plafond, et sa porte de bronze
        self.V.o.tout = True
        self.mur((-NEF, 0), (NEF, 0), TERRASSE, SOUS_ENT, [(NEF, 1.35, TERRASSE, 8.1, 0, PORTE, .45)], PIERRE, 1.75, 1.0)
        for u0, u1, w0, z0, z1 in ((-1.95, -1.35, -.16, TERRASSE, 8.1), (1.35, 1.95, -.16, TERRASSE, 8.1), (-2.15, 2.15, -.2, 8.1, 8.9), (-2.5, 2.5, -.55, 9.5, 9.85)): self.boite(u0, u1, w0, 0, z0, z1, CLAIR, 'sneohb')
        for u in (-.68, .68):
            for z0, z1 in ((1.7, 3.0), (3.25, 5.4), (5.65, 7.8)): self.f([(u - .5, .43, z0), (u + .5, .43, z0), (u + .5, .43, z1), (u - .5, .43, z1)], (46, 58, 50), (0, -1, 0))
        self.V.o.tout = False
        # entablement : trois faces, architrave, frise à inscription, denticules et corniche ; plafond à caissons
        a, b = 6.95, -5.0; c = [(-a, 0), (-a, b), (a, b), (a, 0)]
        for p, q in zip(c, c[1:]): self.mur(p, q, SOUS_ENT, 17.25, (), CLAIR, 3.5, 1.9, False)
        self.cordon(c, 15.6, 15.75, .1, ouvert=True); self.cordon(c, 16.75, 16.95, .3, ouvert=True); self.cordon(c, 17.2, EGOUT, 1.05, ouvert=True)
        for p, q in zip(c, c[1:]): self.dents(p, q, 16.95, 17.2, .55, .62, .3)
        self.f([(-a, b, SOUS_ENT), (a, b, SOUS_ENT), (a, 0, SOUS_ENT), (-a, 0, SOUS_ENT)], CREUX, (0, 0, -1), .8)
        for i in range(5):
            for j in range(2): u, w = (i - 2) * 2.7, -1.45 - j * 2.1; self.f([(u - .85, w - .75, SOUS_ENT - .02), (u + .85, w - .75, SOUS_ENT - .02), (u + .85, w + .75, SOUS_ENT - .02), (u - .85, w + .75, SOUS_ENT - .02)], FOND, (0, 0, -1), .8)
        texte = 'BEATAE·MARIAE·VIRGINI·LAVRETANAE'; larg = {'I': .5, '·': .5, 'M': 1.25}; T = sum(larg.get(q, 1) for q in texte); pas = 12.7 / T; x = -6.35; e = .045
        for q in texte:
            l = larg.get(q, 1) * pas
            for x0, y0, x1, y1 in TRAITS[q]:
                p, r = (x + l * (.14 + .72 * x0), 15.98 + .58 * y0), (x + l * (.14 + .72 * x1), 15.98 + .58 * y1); d = math.dist(p, r); n = (-(r[1] - p[1]) / d * e, (r[0] - p[0]) / d * e)
                self.f([(v[0] + g * n[0], b - .03, v[1] + g * n[1]) for v, g in ((p, 1), (p, -1), (r, -1), (r, 1))], LETTRE, (0, -1, 0))
            x += l

    def fronton(self):
        w, D = -5.0, 8.0; pente = (FAITE - EGOUT) / D; fond = lambda u, r: FAITE - r - abs(u) * pente
        self.f([(-D, w + .15, EGOUT), (D, w + .15, EGOUT), (0, w + .15, FAITE - .3)], ACANTHE, (0, -1, 0), .88)
        for s in (-1, 1):
            for r0, r1, av in ((0, .3, 1.05), (.3, .55, .65)):      # deux moulures rampantes, l'une devant l'autre
                u0 = lambda r: s * (D - r / pente); P = [(u0(r1), w - av, EGOUT), (0, w - av, FAITE - r1), (0, w - av, FAITE - r0), (u0(r0), w - av, EGOUT)]
                self.f(P, CLAIR, (0, -1, 0)); self.f([(u0(r1), w - av, EGOUT), (0, w - av, FAITE - r1), (0, w + .15, FAITE - r1), (u0(r1), w + .15, EGOUT)], CLAIR, (-s * .4, 0, -1), .6)
            for i in range(20):                                     # crête de palmettes, noire
                u = s * D * (i + .5) / 20; z = fond(u, 0); d = D / 40
                self.f([(u - d, w - 1.0, fond(abs(u) - d * s * (1 if u > 0 else -1), 0)), (u + d, w - 1.0, fond(abs(u) + d * s * (1 if u > 0 else -1), 0)), (u + d * .62, w - 1.0, z + .36), (u - d * .62, w - 1.0, z + .36)], PLOMB, (0, -1, 0))
                self.f([(u - d * .62, w - .9, z + .36), (u + d * .62, w - .9, z + .36), (u + d, w - .9, z - .1), (u - d, w - .9, z - .1)], PLOMB, (0, 1, 0))
        # la Vierge à l'Enfant entre les anges, et les trois statues au-dessus
        self.boite(-1.1, 1.1, w - .5, w + .15, EGOUT, EGOUT + .22, CLAIR, 'seoh')
        self.figure(SC.assise(1), 0, w - .1, EGOUT + .22, 1.5)
        for s in (-1, 1):
            self.figure(SC.debout(0, True), s * 1.25, w - .05, EGOUT, .98, -s * .8)
            for u, e in ((2.25, 1.12), (3.35, .82), (4.6, .55)): self.figure(SC.assise(-s), s * u, w - .1, EGOUT, e, -s * 1.1)
        for u, z in ((-6.45, EGOUT + .55), (0, FAITE - .1), (6.45, EGOUT + .55)):
            self.boite(u - .5, u + .5, w - .75, w + .3, z, z + .5, CLAIR); self.figure(SC.debout(0), u, w - .25, z + .5, 1.5, 0)
        self.figure(SC.debout(0), .62, w - .4, FAITE + .4, .82, -.5); self.figure(SC.debout(0), -.32, w - .55, FAITE + 1.9, .5, .3)

    def quoins(self, u, w, du, dw, z0, z1):
        """Chaîne d'angle à bossages : `du`, `dw` : le sens des deux murs depuis l'angle."""
        n = round((z1 - z0) / .62); h = (z1 - z0) / n
        for i in range(n):
            l = 1.5 if i % 2 else 1.15; a, b, e, g = z0 + i * h + .05, z0 + (i + 1) * h - .05, u - du * .09, w - dw * .09
            self.f([(e, g, a), (u + du * l, g, a), (u + du * l, g, b), (e, g, b)], CLAIR, (0, -dw, 0)); self.f([(e, g, a), (e, w + dw * l, a), (e, w + dw * l, b), (e, g, b)], CLAIR, (-du, 0, 0))
            self.f([(e, g, b), (u + du * l, g, b), (u + du * l, w, b), (e, w, b)], CLAIR, (0, 0, 1)); self.f([(e, g, b), (e, w + dw * l, b), (u, w + dw * l, b), (u, g, b)], CLAIR, (0, 0, 1))

    def porte(self, u, w, n, z0, z1, demi):
        """Fronton triangulaire d'une petite porte sur la face de normale `n`."""
        t = (-n[1], n[0]); Q = lambda s, d, z: (u + t[0] * s + n[0] * d, w + t[1] * s + n[1] * d, z); N = (*n, 0); a = demi + .28
        for s0, s1, b, h, d in ((-a, -demi, z0, z1, .14), (demi, a, z0, z1, .14), (-a, a, z1, z1 + .42, .16), (-a - .2, a + .2, z1 + .42, z1 + .6, .42)):
            self.f([Q(s0, d, b), Q(s1, d, b), Q(s1, d, h), Q(s0, d, h)], CLAIR, N); self.f([Q(s0, 0, b), Q(s1, 0, b), Q(s1, d, b), Q(s0, d, b)], CLAIR, (0, 0, -1), .6)
        z = z1 + .6; self.f([Q(-a - .2, .42, z), Q(a + .2, .42, z), Q(0, .42, z + .75)], CLAIR, N); self.f([Q(-a + .25, .44, z + .08), Q(a - .25, .44, z + .08), Q(0, .44, z + .52)], CREUX, N)
        for s in (-1, 1): self.f([Q(s * (a + .2), 0, z), Q(s * (a + .2), .42, z), Q(0, .42, z + .75), Q(0, 0, z + .75)], CLAIR, (t[0] * s * .4, t[1] * s * .4, 1))

    def corps(self):
        # avant-corps du portail, bas-côtés en retrait et corps arrière, d'un seul contour ; l'attique au-dessus de la corniche
        for s in (-1, 1):
            m = lambda a, b, *r, **k: self.mur(*(((s * a[0], a[1]), (s * b[0], b[1])) if s > 0 else ((s * b[0], b[1]), (s * a[0], a[1]))), *r, **k); L = AVANT - NEF; dp = 2.0 if s > 0 else L - 2.0
            m((NEF, 0), (AVANT, 0), 0, CORNICHE, [(dp, .7, TERRASSE, 4.3, 0, PORTE, .35)], larg=2.4, haut=1.3); self.porte(s * (NEF + 2.0), 0, (0, -1), TERRASSE, 4.3, .7)
            m((AVANT, 0), (AVANT, 3), 0, CORNICHE); m((AVANT, 3), (AILE, 3), 0, CORNICHE)
            G = FIN_AILE - 3; m((AILE, 3), (AILE, FIN_AILE), 0, CORNICHE, [((q if s > 0 else G - q), .6, 3.9, 6.7, 0, FER, .3) for q in (5.5, 12.4, 19.3, 26.2, 33.1, 40.0)])
            m((AILE, FIN_AILE), (ARRIERE, FIN_AILE), 0, CORNICHE); l = FIN - FIN_AILE; m((ARRIERE, FIN_AILE), (ARRIERE, FIN), 0, CORNICHE, [(4.2 if s > 0 else l - 4.2, .7, .9, 4.0, 0, PORTE, .35)], larg=2.6, haut=1.4)
            self.porte(s * ARRIERE, FIN_AILE + 4.2, (s, 0), .9, 4.0, .7); d = ARRIERE - ABSIDE; m((ARRIERE, FIN), (ABSIDE, FIN), 0, CORNICHE, [(d / 2, 1.0, 1.6, 6.2, 1, FER, .35)], larg=2.4, haut=1.6)
            self.quoins(s * AVANT, 0, -s, 1, .6, CORNICHE - .3); self.quoins(s * ARRIERE, FIN, -s, -1, .6, CORNICHE - .3)
            c = [(NEF, 0), (AVANT, 0), (AVANT, 3), (AILE, 3), (AILE, FIN_AILE), (ARRIERE, FIN_AILE), (ARRIERE, FIN), (ABSIDE, FIN)]; c = c if s > 0 else [(-u, w) for u, w in c[::-1]]
            self.cordon(c, 0, .6, .12, PIERRE, True); self.cordon(c, CORNICHE - .75, CORNICHE - .62, .1, ouvert=True); self.cordon(c, CORNICHE - .25, CORNICHE + .15, .55, ouvert=True)
            for a, b in zip(c, c[1:]):
                n = max(1, round(math.dist(a, b) / 6))
                for i in range(n): q = [tuple(a[j] + (b[j] - a[j]) * (i + e) / n for j in (0, 1)) for e in (0, 1)]; self.mur(*q, CORNICHE + .15, ACROTERE, (), PIERRE, 9, 9, sous=False)
            self.cordon(c, ACROTERE - .2, ACROTERE + .05, .14, ouvert=True)
            # terrasses de zinc derrière l'acrotère, murs hauts et comble de la nef
            i = lambda u0, u1, w0, w1: self.f([(s * u0, w0, 11.3), (s * u1, w0, 11.3), (s * u1, w1, 11.3), (s * u0, w1, 11.3)], ZINC, (0, 0, 1))
            i(NEF, AVANT, 0, 3); i(NEF, AILE, 3, FIN_AILE); i(SOUCHE, ARRIERE, FIN_AILE, FIN)
            m((NEF, 0), (NEF, FIN_NEF), 11.3, 17.2, larg=5.2, haut=3, pied=False); e = [(NEF, 0), (NEF, FIN_NEF)]; self.cordon(e if s > 0 else [(-u, w) for u, w in e[::-1]], 17.2, EGOUT, 1.0, ouvert=True)
            for j in range(17): a, b = -6.0 + j * 52 / 17, -6.0 + (j + 1) * 52 / 17; self.f([(s * 8.05, a, EGOUT), (s * 8.05, b, EGOUT), (0, b, FAITE), (0, a, FAITE)], ZINC, (s * .4, 0, 1), self.alea.uniform(.9, 1.08))

    def chevet(self):
        h = math.pi
        self.tour(0, FIN - .1, [(0, ABSIDE + .12, PIERRE, .8), (.6, ABSIDE + .12, PIERRE, 1), (.62, ABSIDE, PIERRE, 1), (3.2, ABSIDE, CLAIR, .94), (5.6, ABSIDE, PIERRE, .97), (7.6, ABSIDE, CLAIR, .92), (CORNICHE - .75, ABSIDE, CREUX, 1),
                                  (CORNICHE - .25, ABSIDE + .55, CLAIR, 1), (CORNICHE + .15, ABSIDE + .55, CLAIR, .8), (CORNICHE + .17, ABSIDE, PIERRE, .95), (ACROTERE - .1, ABSIDE, CLAIR, 1), (ACROTERE + .1, ABSIDE + .12, ZINC, .7), (ACROTERE + .12, ABSIDE - .3, ZINC, 1)], 16, 0, h)
        r = ABSIDE - .3; self.tour(0, FIN - .1, [(ACROTERE + .12 + 4.6 * math.sin(a), max(r * math.cos(a), .02), ZINC, q) for a, q in ((0, .85), (.35, 1), (.7, 1.05), (1.05, 1), (1.35, .95), (h / 2, .9))], 16, 0, h)

    def clocher(self):
        S = lambda d, w0, w1: [(-d, w0), (d, w0), (d, w1), (-d, w1)]
        c = S(SOUCHE, FIN_NEF, 59.0)
        for a, b in zip(c, c[1:] + c[:1]): self.mur(a, b, 11.3, 17.2, larg=3.4, haut=1.6, pied=False)
        self.cordon(c, 16.2, 16.4, .12); self.cordon(c, 17.2, EGOUT, .75); d = S(SOUCHE - .4, FIN_NEF + .4, 58.6)
        for a, b in zip(d, d[1:] + d[:1]): self.mur(a, b, EGOUT, 21.3, larg=3.1, haut=1.7)
        self.cordon(d, 21.3, 21.6, .45); self.boite(-SOUCHE, SOUCHE, FIN_NEF + .3, 58.7, 21.6, HAUT_SOUCHE, PLOMB)
        for e, z in ((4.5, 22.25), (4.0, 22.6)): self.boite(-e, e, TOUR_W - e, TOUR_W + e, z - .35, z, PIERRE)
        # la tour : une baie cintrée à treillis de fer par face, entre deux pilastres
        t = S(TOUR, TOUR_W - TOUR, TOUR_W + TOUR); bas, haut, r, corn = 23.9, 31.5, 1.75, 32.2
        for a, b in zip(t, t[1:] + t[:1]):
            Q, N = self.mur(a, b, 22.6, 33.0, [(TOUR, r, bas, haut, 1, (22, 25, 36), .4)], PIERRE, 1.75, 1.3)
            B = lambda *q: self.plaque(Q, N, *q)
            for s in (.02, 2 * TOUR - 1.22): B(s, s + 1.2, 23.9, 31.9, .14); B(s - .02, s + 1.22, 23.5, 23.9, .24); B(s - .02, s + 1.22, 31.9, corn, .24)
            for s in (TOUR - r - .5, TOUR + r): B(s, s + .5, haut - r - .25, haut - r, .16)
            A = [(math.cos(math.pi * i / 10), math.sin(math.pi * i / 10)) for i in range(11)]; zs = haut - r
            for p, q in zip(A, A[1:]): self.f([Q(TOUR + g * v[0], zs + g * v[1], .12) for v, g in ((p, r), (q, r), (q, r + .42), (p, r + .42))], CLAIR, N); self.f([Q(TOUR + (r + .42) * v[0], zs + (r + .42) * v[1], d) for v, d in ((p, 0), (q, 0), (q, .12), (p, .12))], CLAIR, self.haut_de(Q, p, q))
            fer = lambda p, q, e: self.barreau(Q, N, p, q, e)
            for i in range(-1, 2): z = zs + math.sqrt(max(0, r * r - (i * .875) ** 2)); fer((TOUR + i * .875, bas), (TOUR + i * .875, z), .045)
            for i in range(9):
                z = bas + i * .875
                if z < haut - .1: l = r if z <= zs else math.sqrt(r * r - (z - zs) ** 2); fer((TOUR - l, z), (TOUR + l, z), .045)
                if z + .875 <= zs + .1:
                    for j in range(-2, 2): x = TOUR + j * .875; fer((x, z), (x + .875, z + .875), .03); fer((x + .875, z), (x, z + .875), .03)
        self.cordon(t, corn, corn + .25, .3); self.cordon(t, 33.45, 33.95, .75); u = S(TOUR + .1, TOUR_W - TOUR - .1, TOUR_W + TOUR + .1)
        for a, b in zip(u, u[1:] + u[:1]): self.mur(a, b, corn + .25, 33.45, larg=9, haut=9, pied=False); self.dents(a, b, 32.95, 33.45, .5, .72, .3)
        e = TOUR + .7; self.boite(-e, e, TOUR_W - e, TOUR_W + e, 33.95, HAUT_TOUR, PLOMB)
        z = HAUT_TOUR; self.tour(0, TOUR_W, [(z + .1 + .55 * (1 - math.cos(a)), max(.55 * math.sin(a), .02), VERDET, k) for a, k in ((0, .7), (.6, .8), (1.2, .95), (1.9, 1), (2.5, 1.05), (math.pi, 1.05))], 10)
        self.boite(-.09, .09, TOUR_W - .09, TOUR_W + .09, z + 1.1, z + 3.9, CROIX); self.boite(-.7, .7, TOUR_W - .08, TOUR_W + .08, z + 2.75, z + 2.95, CROIX, 'sneohb')

    def haut_de(self, Q, p, q):
        """Le dehors d'un arc dessiné sur une face de la tour."""
        m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); a, b = Q(0, 0), Q(1, 0); return ((b[0] - a[0]) * m[0], (b[1] - a[1]) * m[0], m[1])

    def plaque(self, Q, N, s0, s1, z0, z1, d):
        """Pilastre, base ou imposte saillant de `d` sur une face de la tour."""
        self.f([Q(s0, z0, d), Q(s1, z0, d), Q(s1, z1, d), Q(s0, z1, d)], CLAIR, N); a, b = Q(0, 0), Q(1, 0)
        for s, g in ((s0, -1), (s1, 1)): self.f([Q(s, z0, 0), Q(s, z0, d), Q(s, z1, d), Q(s, z1, 0)], CLAIR, ((b[0] - a[0]) * g, (b[1] - a[1]) * g, 0), .9)

    def barreau(self, Q, N, p, q, e):
        d = math.dist(p, q); n = (-(q[1] - p[1]) / d * e, (q[0] - p[0]) / d * e); self.f([Q(v[0] + g * n[0], v[1] + g * n[1], -.33) for v, g in ((p, 1), (p, -1), (q, -1), (q, 1))], (62, 68, 88), N)

    def parvis(self):
        # terrasse et ses marches de côté, grille de fer, quatre magnolias en bac et les bornes de granit devant
        for u0, u1 in ((-14.0, -NEF), (-NEF, NEF), (NEF, 14.0)): self.mur((u0, -5.4), (u1, -5.4), 0, TERRASSE, larg=2.4, haut=.7, sous=False)
        for s in (-1, 1): self.f([(s * 14, -5.4, 0), (s * 14, 3, 0), (s * 14, 3, TERRASSE), (s * 14, -5.4, TERRASSE)], PIERRE, (s, 0, 0))
        for i in range(14): u = -14 + 2 * i; self.f([(u, -5.4, TERRASSE), (u + 2, -5.4, TERRASSE), (u + 2, 0, TERRASSE), (u, 0, TERRASSE)], SOL_DALLE, (0, 0, 1))
        G = -6.6
        for z in (.35, 1.75): self.boite(-14, 14, G - .025, G + .025, z, z + .06, FER, 'snh')
        for i in range(57): u = -14 + i * .5; self.boite(u - .022, u + .022, G - .022, G + .022, .05, 2.0 if i % 4 == 0 else 1.9, FER, 'sn')
        for u in (-9.0, -4.1, 4.1, 9.0):
            self.boite(u - 1.0, u + 1.0, -8.6, -7.4, 0, .85, BAC); self.boite(u - .05, u + .05, -8.05, -7.95, .85, 2.2, (70, 60, 50), 'sneo'); A = self.alea
            self.tour(u, -8.0, [(1.25, .3, FEUILLE[2], .6), (1.9, 1.05, FEUILLE[2], .7), (3.6, .6, FEUILLE[2], .85), (5.0, .02, FEUILLE[2], 1)], 7)
            for i in range(110):
                a, b = A.uniform(0, 2 * math.pi), A.uniform(-1, 1); h = (b + 1) / 2; r = (1.45 * (1 - h) ** .7 + .12) * A.uniform(.7, 1); z = 1.25 + 3.9 * h; n = (math.cos(a), math.sin(a), A.uniform(-.2, .8)); c = (u + r * n[0], -8.0 + r * n[1], z); l, m = A.uniform(.26, .44), A.uniform(.15, .28)
                self.f([(c[0] - math.sin(a) * x * l, c[1] + math.cos(a) * x * l, c[2] + y * m) for x, y in ((-1, 0), (0, -1), (1, 0), (0, 1))], FEUILLE[i % 3], n, A.uniform(.75, 1.25))
        for i in range(8): u = -12.6 + i * 3.6; self.boite(u - .35, u + .35, -9.5, -9.1, 0, .5, BAC)


def poser(V, lieu, axe, rue=None):
    """L'église, et avec `rue` [demi-largeur, longueur, cap] le sol que le lieu n'a pas : la rue qui y mène, celle en travers du portail, son trottoir."""
    e = Lorette(V, lieu, axe); e.poser()
    if not rue: return
    d, l, cap = rue; r = Lorette(V, lieu, (axe[0], axe[1], cap)); haut = (0, 0, 1)
    r.f([(-d, -l, -.05), (d, -l, -.05), (d, -16, -.05), (-d, -16, -.05)], SOL_ENROBE, haut); e.f([(-42, -22, -.06), (42, -22, -.06), (42, -10.2, -.06), (-42, -10.2, -.06)], SOL_ENROBE, haut)
    e.f([(-24, -10.2, -.03), (24, -10.2, -.03), (24, 66, -.03), (-24, 66, -.03)], SOL_DALLE, haut)
