"""La Colonnade du Louvre (T823, étape 2) : le palais du lieu `colonnade`, posé dans les mailles de `colonnade.Masses` (repère du lieu : u vers la place, v au
nord). Soubassement aux fenêtres percées, deux galeries en creux derrière quatorze colonnes chacune, avant-corps à quatre couples sous son fronton, pavillons à
colonnes engagées et pilastres, corniche à ressauts et balustrade. Rythme et hauteurs relevés sur photo redressée (docs/details-colonnade.md). Toute la façade
est à l'ombre l'après-midi : le volume donne les silhouettes et les creux, la feuille (`colonnade_pierre.py`) le modelé."""
import math

import colonnade_pierre as CP
import zones_outils as ZO

# hauteurs (m) : dessous du bandeau, sol des galeries, dessus des dés, architrave, corniche, balustrade
SOUB, STYLO, DES, ARCHI, CORN, BAL = 8.4, 9.05, 10.2, 22.5, 25.7, 27.5
FOND, CREUX, GAUCHE = -6.5, 4.2, -90.0                                              # fond du fossé, profondeur des galeries, dos du palais
AXE, PASSE, NAIS, BOUT = 9.2, 2.3, 4.7, -76.35                                      # passage : axe, demi-largeur, naissance de sa voûte, plan de la porte de `carree`
# de v0 à v1, nu du soubassement (relevé) ; galerie ou plein
CORPS = [(-78.1, -52.5, -59.4, False), (-52.5, -4.9, -61.4, True), (-4.9, 23.2, -59.6, False), (23.2, 70.8, -61.5, True), (70.8, 96.3, -59.8, False)]
SOCLE, NU, CREVE = -58.2, -60.2, -61.5                                              # avant-corps : nu de son bas, mur derrière ses colonnes, fond du grand arc
LEVRE = 0.015                                                                       # recouvrement aux arêtes des baies
COUPLES, DEUX = (-3.25, 3.75, 14.65, 21.65), 0.875                                  # milieux des couples de l'avant-corps, demi-entraxe
PORTES = (0.25, 18.15)                                                              # axes des travées latérales : portes du bas, fenêtres du haut
RETOUR = 5.3                                                                        # le bas de l'avant-corps s'arrête là, de part et d'autre du grand arc
# profils (saillie, hauteur au-dessus de leur pied, bande de `ent`)
ENTABLEMENT = [(0.0, 0.0, 0.0, 1.05, 'archi'), (0.10, 1.05, 0.0, 1.05, 'ove'), (0.0, 1.05, 0.0, 2.0, 'frise'), (0.0, 2.0, 0.14, 2.35, 'ove'), (0.14, 2.35, 0.86, 2.35, 'modi'), (0.86, 2.35, 0.86, 2.88, 'larmier'), (0.86, 2.88, 1.02, 3.2, 'doucine'), (1.02, 3.2, -0.6, 3.2, 'frise')]
BANDEAU = [(0.0, 0.0, 0.06, 0.32, 'grecque'), (0.06, 0.32, 0.34, 0.34, 'modi'), (0.34, 0.34, 0.38, 0.65, 'larmier'), (0.38, 0.65, 0.0, 0.65, 'frise')]


class Palais:
    # ------------------------------------------------------------ outils
    @staticmethod
    def moulure(M, chemin, z, bandes, ou=None):
        """Moulure qui suit `chemin` (la vue à droite en marchant), onglets compris : chaque bande de `ent` défile à sa taille."""
        T = [((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)) for a, b in zip(chemin, chemin[1:])]; N = [(t[1], -t[0]) for t in T]
        def coin(i, d):
            p, n = chemin[i], N[max(0, i - 1)]; m = N[min(i, len(N) - 1)]; k = d / (1 + n[0] * m[0] + n[1] * m[1]); return (p[0] + (n[0] + m[0]) * k, p[1] + (n[1] + m[1]) * k)
        for d0, z0, d1, z1, nom in bandes:
            t0, t1 = [v / CP.PIECES['ent'][1] for v in CP.BANDES[nom]]; q = math.hypot(d1 - d0, z1 - z0)
            for i, (n, t) in enumerate(zip(N, T)):
                A, B, a, b = coin(i, d0), coin(i + 1, d0), coin(i, d1), coin(i + 1, d1); L = math.dist(A, B); k = max(1, round(L / CP.PIECES['ent'][0])); u = min(1.0, L / CP.PIECES['ent'][0]); mel = lambda p, r, f: (p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f)
                nor = (n[0] * (z1 - z0) / q, n[1] * (z1 - z0) / q, -(d1 - d0) / q)
                for j in range(k): f, g = j / k, (j + 1) / k; M.face([(*mel(A, B, f), z + z0), (*mel(A, B, g), z + z0), (*mel(a, b, g), z + z1), (*mel(a, b, f), z + z1)], nor, 'ent', [(0, t0), (u, t0), (u, t1), (0, t1)], ou)

    @staticmethod
    def perce(M, a, b, z0, z1, piece, trou, prof=0.45, vitre=None, bord=(0.0, 1.0), ou=None, bas=False, nuit=0.0):
        """Pan de mur de a à b percé d'une baie `trou` (milieu depuis a, largeur, seuil, sommet, cintrée) : tableaux, appui, voussure et verre au fond.
        `bord` : part de la largeur du morceau ; `bas` : la baie descend au pied du mur ; `nuit` : le pan regarde
        vers le bas d'autant, il ne reçoit que le renvoi du sol (fond des galeries)."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0], 0.0); c, l, s0, s1, arc = trou; r = l / 2; ys = s1 - r if arc else s1; P = lambda s, z, d=0.0: (a[0] + t[0] * s - n[0] * d, a[1] + t[1] * s - n[1] * d, z)
        st = lambda s, z: (bord[0] + (bord[1] - bord[0]) * s / L, (z - z0) / (z1 - z0)); m = tuple(q / math.hypot(1, nuit) for q in (n[0], n[1], -nuit)); F = lambda Q: M.face([P(*q) for q in Q], m, piece, [st(*q) for q in Q], ou)
        g, d = c - r, c + r; pts = [(c - r * math.cos(i * math.pi / 10), ys + r * math.sin(i * math.pi / 10)) for i in range(11)] if arc else [(g, s1), (d, s1)]
        tab, bs, (g, d) = pts, s0, (g + LEVRE, d - LEVRE); s0 = s0 if bas else s0 + LEVRE; pts = [(c + (x - c) * (1 - LEVRE / r), ys + (z - ys) * (1 - LEVRE / r) if arc else z - LEVRE) for x, z in pts]; J = sorted({q for q in (s0, pts[0][1]) if z0 + 0.01 < q < z1 - 0.01}); F([(0, z0), (g, z0), *[(g, q) for q in J], (g, z1), (0, z1)]); F([(L, z0), (L, z1), (d, z1), *[(d, q) for q in J[::-1]], (d, z0)])
        if not bas: F([(g, z0), (d, z0), (d, s0), (g, s0)])
        for p, q in zip(pts, pts[1:]): F([p, q, (q[0], z1), (p[0], z1)])
        # tableaux et voussure, dans l'ombre du mur : le mur les recouvre de LEVRE et le verre les dépasse, aucune arête ne reste bord à bord
        pts, s0, (g, d) = tab, bs, (g - LEVRE, d + LEVRE)
        for p, q in zip([(g, s0), *pts, (d, s0)], [*pts, (d, s0), (g, s0)]):
            l2 = math.dist(p, q)
            if l2 < 0.01 or bas and p[1] == q[1] == s0: continue
            ns, nz = (q[1] - p[1]) / l2, -(q[0] - p[0]) / l2; M.face([P(*p), P(*q), P(*q, prof), P(*p, prof)], (t[0] * ns, t[1] * ns, nz), 'mur', [(0, 0), (min(1, l2 / 8), 0), (min(1, l2 / 8), prof / 6.4), (0, prof / 6.4)], '-creux' if nz < 0.5 else ou)
        if vitre: e = 2 * LEVRE; M.face([P(g - e, s0 - e, prof), P(d + e, s0 - e, prof), P(d + e, s1 + e, prof), P(g - e, s1 + e, prof)], n, vitre, [(0, 0), (1, 0), (1, 1), (0, 1)], '-dos')

    @staticmethod
    def chapeau(M, a, b, z, c, l, h, e=0.42):
        """Petit fronton en saillie au-dessus d'une baie, au milieu `c` du pan a-b."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0], 0.0); P = lambda s, zz, d: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, zz); g, d = c - l / 2, c + l / 2; q = math.hypot(l / 2, h); w = CP.PIECES['ent'][1]; k = l / 6.8
        M.face([P(g, z, 0), P(d, z, 0), P(d, z, e), P(g, z, e)], (0, 0, -1), 'ent', [(0, 2.35 / w), (k, 2.35 / w), (k, 3.15 / w), (0, 3.15 / w)]); M.face([P(g, z, e), P(d, z, e), P(d, z + 0.2, e), P(g, z + 0.2, e)], n, 'ent', [(0, 3.15 / w), (k, 3.15 / w), (k, 3.5 / w), (0, 3.5 / w)])
        M.face([P(g, z + 0.2, e), P(d, z + 0.2, e), P(c, z + 0.2 + h, e)], n, 'mur', [(0, 0.8), (0.4, 0.8), (0.2, 0.9)])
        for s, x in ((-1, g), (1, d)): m = (t[0] * s * h / q, t[1] * s * h / q, l / 2 / q); M.face([P(x, z + 0.2, 0), P(c, z + 0.2 + h, 0), P(c, z + 0.2 + h, e), P(x, z + 0.2, e)], m, 'mur', [(0, 0), (0.2, 0), (0.2, 0.06), (0, 0.06)]); M.face([P(x, z, 0), P(x, z, e), P(x, z + 0.2, e), P(x, z + 0.2, 0)], (t[0] * s, t[1] * s, 0), 'mur', [(0, 0), (0.05, 0), (0.05, 0.03), (0, 0.03)])

    @staticmethod
    def colonne(M, u, v, z0=DES, pans=10, socle=True):
        """Colonne corinthienne, 12,3 m sur 1,16 m : base, fût galbé et corbeille d'un tour de 240° à normales lisses, plinthe et tailloir carrés."""
        z, m, S = z0 + 0.35, M.m['-dos'], ZO.VERS_SOLEIL; ZN, LA, HA = M.feuille
        def anneaux(rangs, piece):
            h = CP.PIECES[piece][1]; x, y, w, k = ZN[piece]
            for (za, ra), (zb, rb) in zip(rangs, rangs[1:]):
                p = math.atan2(ra - rb, zb - za)
                for i in range(pans):
                    A = [CP.TOUR * (j / pans - 0.5) for j in (i, i + 1)]; c = lambda a, r, zz: (u + r * math.cos(a), v + r * math.sin(a), z + zz); am = sum(A) / 2
                    m.face([c(A[0], ra, za), c(A[1], ra, za), c(A[1], rb, zb), c(A[0], rb, zb)], (math.cos(am) * math.cos(p), math.sin(am) * math.cos(p), math.sin(p)),
                           uv=[((x + 0.5 + s * (w - 1)) / LA, (y + 0.5 + tt * (k - 1)) / HA) for s, tt in ((i / pans, (za - rangs[0][0]) / h), ((i + 1) / pans, (za - rangs[0][0]) / h), ((i + 1) / pans, (zb - rangs[0][0]) / h), (i / pans, (zb - rangs[0][0]) / h))])
                    N = []
                    for a in (A[0], A[1], A[1], A[0]):
                        n = [math.cos(a) * math.cos(p), math.sin(a) * math.cos(p), 0.35 * math.sin(p)]; e = min(0.0, -0.02 - sum(q * r for q, r in zip(n, S))); n = [q + e * r for q, r in zip(n, S)]; o = math.sqrt(sum(q * q for q in n)) or 1.0; N += [n[0] / o, n[2] / o, -n[1] / o]
                    m.a['normal'][-12:] = N
        anneaux([(0, 0.78), (0.46, 0.74), (0.62, 0.585), (4.2, 0.58), (10.55, 0.5)], 'fut'); anneaux([(10.55, 0.5), (11.3, 0.62), (11.8, 0.84)], 'chap')
        if socle: M.bloc(u - 0.78, v - 0.78, u + 0.78, v + 0.78, z0, z, faces='sneh')
        M.bloc(u - 0.76, v - 0.76, u + 0.76, v + 0.76, z + 11.72, ARCHI, faces='sneb')

    @staticmethod
    def pilastre(M, u, v, e=0.22, z0=DES):
        """Pilastre plat au nu `u`, tourné vers la place : fût, base et chapiteau plus larges, ses deux flancs."""
        F = lambda x, w, za, zb, a, b: M.face([(x, v - w, za), (x, v + w, za), (x, v + w, zb), (x, v - w, zb)], (1, 0, 0), 'pil', [(0, a), (1, a), (1, b), (0, b)]); h = ARCHI - z0
        for x, w, za, zb in ((e + 0.1, 0.65, 0, 0.6), (e, 0.55, 0.6, h - 1.3), (e + 0.14, 0.68, h - 1.3, h)):
            F(u + x, w, z0 + za, z0 + zb, za / h, zb / h); M.mur((u, v - w), (u + x, v - w), z0 + za, z0 + zb); M.mur((u + x, v + w), (u, v + w), z0 + za, z0 + zb)
        M.plat(u + e, v - 0.68, u + e + 0.14, v + 0.68, ARCHI - 1.3, haut=False)

    def balustrade(self, M, a, b, des, z=CORN, h=BAL - CORN, piece='bal'):
        """Balustres entre des dés pleins `des` (début, fin depuis a), socle et tablette filants ; le nu de la balustrade est en a-b."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); P = lambda s, d: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d); k = h / 1.8
        self.moulure(M, [a, b], z, [(0.05, 0, 0.05, 0.35 * k, 'frise'), (0.05, 0.35 * k, -0.2, 0.35 * k, 'frise'), (-0.2, 1.45 * k, 0.07, 1.45 * k, 'modi'), (0.07, 1.45 * k, 0.07, h, 'larmier'), (0.07, h, -0.5, h, 'frise')]); D = sorted(des)
        for s0, s1 in D:
            M.mur(P(s0, 0), P(s1, 0), z + 0.35 * k, z + 1.45 * k)
            for s, o in ((s0, 0), (s1, 1)):
                if 0.05 < s < L - 0.05: M.mur(*((P(s, -0.2), P(s, 0)) if not o else (P(s, 0), P(s, -0.2))), z + 0.35 * k, z + 1.45 * k)
        for (_, s0), (s1, _) in zip([(0, 0.0), *D], [*D, (L, 0)]):
            if s1 - s0 > 0.1: m = max(1, round((s1 - s0) / 4.6)); [M.mur(P(s0 + (s1 - s0) * i / m, -0.2), P(s0 + (s1 - s0) * (i + 1) / m, -0.2), z + 0.35 * k, z + 1.45 * k, piece, nb=1) if (s1 - s0) / m > 2.8 else M.face([(*P(s, -0.2), zz) for s, zz in ((s0, z + 0.35 * k), (s1, z + 0.35 * k), (s1, z + 1.45 * k), (s0, z + 1.45 * k))], (*n, 0.0), 'bal', [(0, 0), (round((s1 - s0) / 0.2556) / 18, 0), (round((s1 - s0) / 0.2556) / 18, 1), (0, 1)]) for i in range(m)]

    # ------------------------------------------------------------ les cinq corps
    def palais(self, M):
        for v0, v1, u, g in CORPS: self.galerie(M, v0, v1, u) if g else self.avant_corps(M, v0, v1) if v0 == -4.9 else self.pavillon(M, v0, v1, u)
        M.plat(BOUT, -78.1, -60.4, 96.3, CORN + 0.02, 'toit', pas=16.0); self.passage(M)

    def bas(self, M, a, b, milieux, vitre='vit-s'):
        """Soubassement de a à b : une fenêtre percée à chaque milieu (depuis a), le mur nu entre elles."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); P = lambda s: (a[0] + t[0] * s, a[1] + t[1] * s); s = 0.0
        for m in milieux:
            M.mur(P(s), P(m - 3.4), 0, SOUB); self.perce(M, P(m - 3.4), P(m + 3.4), 0, SOUB, 'soub', (3.4, 1.9, 1.1, 6.4, True), 0.5, vitre); s = m + 3.4
            q = [P(m - 1.5), P(m + 1.5)]; n = (t[1] * 0.2, -t[0] * 0.2); o = [(v[0] + n[0], v[1] + n[1]) for v in q]; M.mur(o[0], o[1], 0.88, 1.1); M.face([(*q[0], 1.1), (*q[1], 1.1), (*o[1], 1.1), (*o[0], 1.1)], (0, 0, 1), 'mur', [(0, 0), (0.3, 0), (0.3, 0.05), (0, 0.05)])
        M.mur(P(s), b, 0, SOUB)

    def galerie(self, M, v0, v1, u):
        L, f, w = v1 - v0, u - CREUX, (v1 - v0) / 7; C = u - 0.78                                                          # les colonnes au bord, leur plinthe au nu du soubassement
        M.mur((u + 0.4, v0), (u + 0.4, v1), FOND, 0.0, 'soutien'); M.plat(u, v0, u + 0.4, v1, 0.0); self.bas(M, (u, v0), (u, v1), [w * (i + 0.5) for i in range(7)]); self.moulure(M, [(u, v0), (u, v1)], SOUB, BANDEAU)
        M.plat(f, v0, u, v1, STYLO, ou='-creux', pas=8.0); M.plat(f, v0, u - 0.2, v1, ARCHI, haut=False, ou='-creux', pas=8.0)
        for i in range(7): a, b = (f, v0 + w * i), (f, v0 + w * (i + 1)); self.perce(M, a, b, STYLO, ARCHI, 'fond', (w / 2, 2.0, STYLO + 0.1, STYLO + 5.1, False), 0.4, 'vit-h', ou='-creux', nuit=0.35); self.chapeau(M, a, b, STYLO + 5.75, w / 2, 3.4, 0.75)
        # six couples, une colonne seule à chaque bout ; un dé par couple, une lisse de fer entre les dés
        X = [[v0 + 0.8]] + [[v0 + w * i - DEUX, v0 + w * i + DEUX] for i in range(1, 7)] + [[v1 - 0.8]]
        for p in X: M.bloc(u - 1.56, p[0] - 0.78, u, p[-1] + 0.78, STYLO, DES, faces='sneh'); [self.colonne(M, C, v) for v in p]
        for p, q in zip(X, X[1:]):
            for z in (STYLO + 0.12, STYLO + 0.95): self.fer(M, u - 0.8, p[-1] + 0.78, q[0] - 0.78, z)
        self.moulure(M, [(u - 0.26, v0), (u - 0.26, v1)], ARCHI, ENTABLEMENT); self.balustrade(M, (u - 0.1, v0), (u - 0.1, v1), [(0, 1.9)] + [(w * i - 1.15, w * i + 1.15) for i in range(1, 7)] + [(L - 1.9, L)])

    @staticmethod
    def fer(M, u, a, b, z, e=0.05): M.face([(u, a, z), (u, b, z), (u, b, z + e), (u, a, z + e)], (1, 0, 0), 'porte', [(0.3, 0.8), (0.4, 0.8), (0.4, 0.82), (0.3, 0.82)], '-dos')

    def pavillon(self, M, v0, v1, u):
        c, W, sud = (v0 + v1) / 2, u - 0.6, v0 < 0; coin = v0 if sud else v1; dedans = v1 if sud else v0; w = next(q[2] for q in CORPS if q[3] and dedans in q[:2])
        M.mur((u + 0.4, v0), (u + 0.4, v1), FOND, 0.0, 'soutien'); M.plat(u, v0, u + 0.4, v1, 0.0); self.bas(M, (u, v0), (u, v1), [c - v0 + d for d in (-7.6, 0, 7.6)]); M.plat(W, v0, u, v1, STYLO)
        for a, b in ((v0, c - 9.55), (c - 5.65, c - 2.75), (c + 2.75, c + 5.65), (c + 9.55, v1)): M.mur((W, a), (W, b), STYLO, ARCHI)
        self.perce(M, (W, c - 2.75), (W, c + 2.75), STYLO, ARCHI, 'pave', (2.75, 4.0, STYLO + 0.1, STYLO + 10.1, True), 0.7, 'vit-g')
        for d in (-7.6, 7.6): a, b = (W, c + d - 1.95), (W, c + d + 1.95); self.perce(M, a, b, STYLO, ARCHI, 'fond', (1.95, 2.0, STYLO + 0.1, STYLO + 5.1, False), 0.45, 'vit-h', (1.45 / 6.8, 5.35 / 6.8)); self.chapeau(M, a, b, STYLO + 5.75, 1.95, 3.4, 0.75)
        for s in (-1, 1):
            q = sorted((c + s * 2.55, c + s * 5.75)); M.bloc(W, q[0], u + 0.24, q[1], STYLO, DES, faces='sneh'); self.colonne(M, W + 0.22, c + s * 3.35); self.pilastre(M, W, c + s * 5.05); q = sorted((c + s * 9.4, coin if s == (-1 if sud else 1) else dedans)); M.bloc(W, q[0], W + 0.42, q[1], STYLO, DES, faces='sneh')
            for d in (10.1, 11.8): self.pilastre(M, W, c + s * d)
        # le chemin des moulures : flanc, façade, retour sur la galerie
        def tour(x, bout): p = [(GAUCHE, v0), (x, v0), (x, v1), (bout, v1)]; return p if sud else [(bout, v0), (x, v0), (x, v1), (GAUCHE, v1)]
        self.moulure(M, tour(u, w), SOUB, BANDEAU); self.moulure(M, tour(u - 0.05, w - 0.6), ARCHI, ENTABLEMENT); M.plat(W, v0, u, v1, ARCHI, haut=False, ou='-creux')
        x = u - 0.1; self.balustrade(M, (x, v0), (x, v1), [(0, 2.2), (c - v0 - 6.0, c - v0 - 2.5), (c - v0 + 2.5, c - v0 + 6.0), (v1 - v0 - 2.2, v1 - v0)]); fl = ((GAUCHE, v0), (x, v0)) if sud else ((x, v1), (GAUCHE, v1)); K = math.dist(*fl); self.balustrade(M, *fl, [(K * i / 5 - 1.1 if i else 0, min(K, K * i / 5 + 1.1)) for i in range(6)])
        rt = ((x, v1), (w - 0.5, v1)) if sud else ((w - 0.5, v0), (x, v0)); self.balustrade(M, *rt, [(0, math.dist(*rt))])
        # le flanc sur la rue : même soubassement, mêmes baies ; et le retour nu sur la galerie
        F = lambda x0, x1: ((x0, v0), (x1, v0)) if sud else ((x1, v1), (x0, v1)); K = u - GAUCHE; M.mur(*F(GAUCHE, u + 0.4), FOND, 0.0, 'soutien'); self.bas(M, *F(GAUCHE, u), [K / 8 * i for i in (1, 3, 5, 7)] if K > 27.2 else [K / 2]); M.mur(*F(GAUCHE, W), STYLO, ARCHI, 'fond', nb=5)
        R = lambda x0, x1: ((x1, v1), (x0, v1)) if sud else ((x0, v0), (x1, v0)); M.mur(*R(w - 0.2, u + 0.4), FOND, 0.0, 'soutien'); M.mur(*R(w - 0.2, u), 0.0, SOUB); M.mur(*R(w - CREUX, W), STYLO, ARCHI, 'mur', '-creux')

    def avant_corps(self, M, v0, v1):
        S, c = SOCLE, AXE; g, d = RETOUR, 2 * AXE - RETOUR
        for a, b, x in ((v0, g, PORTES[0]), (d, v1, PORTES[1])):
            self.perce(M, (S, a), (S, b), 0, SOUB, 'socle', (x - a, 3.0, 0.0, 5.2, False), 1.3, None, bas=True); M.face([(S - 1.3, x - 1.5, 0), (S - 1.3, x + 1.5, 0), (S - 1.3, x + 1.5, 5.2), (S - 1.3, x - 1.5, 5.2)], (1, 0, 0), 'porte', [(0, 0), (1, 0), (1, 1), (0, 1)], '-creux')
            M.plat(NU, a, S, b, STYLO, ou='-dos'); M.plat(NU, a, S - 0.2, b, ARCHI, haut=False, ou='-creux')
            # au-dessus : baie à fronton entre les couples, balcon de pierre
            M.mur((NU, a), (NU, x - 3.4), STYLO, ARCHI); M.mur((NU, x + 3.4), (NU, b), STYLO, ARCHI); q = (NU, x - 3.4), (NU, x + 3.4); self.perce(M, *q, STYLO, ARCHI, 'fond', (3.4, 2.0, STYLO + 0.1, STYLO + 5.1, False), 0.45, 'vit-h'); self.chapeau(M, *q, STYLO + 5.75, 3.4, 3.4, 0.75)
            self.balustrade(M, (S - 0.1, x - 1.8), (S - 0.1, x + 1.8), [], STYLO, 1.05, 'balcon')
        for v in COUPLES: M.bloc(S - 1.56, v - 1.66, S, v + 1.66, STYLO, DES, faces='sneh'); [self.colonne(M, S - 0.78, v + s * DEUX) for s in (-1, 1)]
        # la travée du milieu : deux jambages, le grand arc ouvert sur un fond en retrait
        r = 3.0; arc = [(c - r * math.cos(i * math.pi / 14), STYLO + r * math.sin(i * math.pi / 14)) for i in range(15)]
        for a, b in ((g, c - r), (c + r, d)): M.mur((NU, a), (NU, b), 0, STYLO)
        for a, b in ((g, c - r), (c + r, d)): M.face([(NU, a, STYLO), (NU, b, STYLO), (NU, b, ARCHI), (NU, a, ARCHI)], (1, 0, 0), 'centre', [((a - g) / 7.8, 0), ((b - g) / 7.8, 0), ((b - g) / 7.8, 1), ((a - g) / 7.8, 1)])
        for (ya, za), (yb, zb) in zip(arc, arc[1:]):
            M.face([(NU, ya, za), (NU, yb, zb), (NU, yb, ARCHI), (NU, ya, ARCHI)], (1, 0, 0), 'centre', [((y - g) / 7.8, (z - STYLO) / (ARCHI - STYLO)) for y, z in ((ya, za), (yb, zb), (yb, ARCHI), (ya, ARCHI))])
            my, mz = (ya + yb) / 2 - c, (za + zb) / 2 - STYLO; q = math.hypot(my, mz); M.face([(CREVE, ya, za), (NU, ya, za), (NU, yb, zb), (CREVE, yb, zb)], (0, -my / q, -mz / q), 'mur', [(0, 0), (0.16, 0), (0.16, 0.1), (0, 0.1)], '-creux')
            M.face([(CREVE, ya, za), (CREVE, yb, zb), (CREVE, c, STYLO)], (1, 0, 0), 'lunette', [((y - c + r) / 6, (z - STYLO) / 3) for y, z in ((ya, za), (yb, zb), (c, STYLO))], '-creux')
        M.mur((NU, c - r), (CREVE, c - r), 0, STYLO, ou='-creux'); M.mur((CREVE, c + r), (NU, c + r), 0, STYLO, ou='-creux'); M.plat(NU, g, S - 0.2, d, ARCHI, haut=False, ou='-creux')
        w = -61.6
        for p in ([(w, v0), (S, v0), (S, g), (NU, g), (NU, c - r)], [(NU, c + r), (NU, d), (S, d), (S, v1), (w, v1)]): self.moulure(M, p, SOUB, BANDEAU)
        self.moulure(M, [(CREVE, c - r), (CREVE, c + r)], SOUB, BANDEAU, '-creux'); M.mur((S, g), (NU, g), 0, SOUB, ou='-dos'); M.mur((NU, d), (S, d), 0, SOUB, ou='-dos')
        for a, s in ((v0, -1), (v1, 1)): R = lambda x0, x1: ((x0, a), (x1, a)) if s < 0 else ((x1, a), (x0, a)); M.mur(*R(w, S), FOND, SOUB, ou='-dos'); M.mur(*R(w - CREUX, NU), STYLO, ARCHI, ou='-creux')
        for a, b in ((v0, -3.4), (21.8, v1)): M.mur((S, a), (S, b), FOND, 0.0, 'soutien')
        A = S - 0.26; self.moulure(M, [(w - 0.2, v0), (A, v0), (A, v1), (w - 0.2, v1)], ARCHI, ENTABLEMENT); self.fronton(M, A, v0, v1)

    def fronton(self, M, A, v0, v1):
        """Fronton : le tympan sculpté au nu de l'architrave, ses rampants à modillons en saillie, et les deux massifs d'attique qui le contrebutent."""
        W, h, c = (v1 - v0) / 2 + 1.02, 5.7, (v0 + v1) / 2; p = h / W; H = CP.PIECES['ent'][1]; Y = lambda k: W - k / p                  # demi-largeur où une ligne `k` m sous le faîtage touche la corniche
        M.face([(A, c - Y(1.5), CORN), (A, c + Y(1.5), CORN), (A, c, CORN + h - 1.5)], (1, 0, 0), 'mur', [(0, 0), (1, 0), (0.5, 0.6)]); t = 4.1; M.face([(A + 0.03, c - 10.9, CORN), (A + 0.03, c + 10.9, CORN), (A + 0.03, c, CORN + t)], (1, 0, 0), 'tympan', [(0, 0), (1, 0), (0.5, 1)])
        for k0, d0, k1, d1, nom in ((1.65, 0.05, 1.3, 0.16, 'ove'), (1.3, 0.16, 1.3, 0.86, 'modi'), (1.3, 0.86, 0.5, 0.86, 'larmier'), (0.5, 0.86, 0.0, 1.02, 'doucine')):
            t0, t1 = [v / H for v in CP.BANDES[nom]]
            for s in (-1, 1):
                e = lambda k, d, f: (A + d, c + s * Y(k) * (1 - f), CORN + (h - k) * f); q = math.hypot(1, p); n = (0, -s * p / q, -1 / q) if k0 == k1 else (1, 0, 0)
                for j in range(2): f, g = j / 2, (j + 1) / 2; M.face([e(k0, d0, f), e(k0, d0, g), e(k1, d1, g), e(k1, d1, f)], n, 'ent', [(0, t0), (1, t0), (1, t1), (0, t1)], '-creux' if k0 == k1 else None)
        for s in (-1, 1):
            q = math.hypot(1, p); M.face([(A + 1.02, c + s * W, CORN), (A + 1.02, c, CORN + h), (-68.0, c, CORN + h), (-68.0, c + s * W, CORN)], (0, s * p / q, 1 / q), 'toit', [(0, 0), (1, 0), (1, 1), (0, 1)])
            a, b = sorted((c + s * (v1 - v0) / 2, c + s * ((v1 - v0) / 2 - 3.4))); M.bloc(-68.0, a, A - 0.3, b, CORN, BAL, faces='hsne'); M.bloc(-68.1, a - 0.1, A - 0.2, b + 0.1, BAL - 0.25, BAL, faces='hsneb')

    def passage(self, M):
        """Fond du grand arc : la voûte qui mène à la cour, son archivolte, et ce qui arrête le marcheur : ce qu'il voit, rien d'autre."""
        c, r = AXE, 3.0; g, d = c - PASSE, c + PASSE; u = CREVE; arc = [(c - PASSE * math.cos(i * math.pi / 10), NAIS + PASSE * math.sin(i * math.pi / 10)) for i in range(11)]; l, h = 8.0, 6.4; H = CP.PIECES['ent'][1]
        for a, b in ((c - r, g), (d, c + r)): M.mur((u, a), (u, b), 0.0, SOUB, ou='-creux')
        for (ya, za), (yb, zb) in zip(arc, arc[1:]):
            M.face([(u, ya, za), (u, yb, zb), (u, yb, SOUB), (u, ya, SOUB)], (1, 0, 0), 'mur', [((y - g) / l, (z - NAIS) / h) for y, z in ((ya, za), (yb, zb), (yb, SOUB), (ya, SOUB))], '-creux')
            my, mz = (ya + yb) / 2 - c, (za + zb) / 2 - NAIS; q = math.hypot(my, mz); k = 1 + 0.42 / PASSE; X = [(c + (y - c) * k, NAIS + (z - NAIS) * k) for y, z in ((yb, zb), (ya, za))]
            M.face([(u + 0.08, ya, za), (u + 0.08, yb, zb), *[(u + 0.08, *p) for p in X]], (1, 0, 0), 'ent', [(0, 0), (0.1, 0), (0.1, 1.05 / H), (0, 1.05 / H)], '-creux')
            for i in range(2): xa, xb = BOUT + (u - BOUT) * i / 2, BOUT + (u - BOUT) * (i + 1) / 2; M.face([(xa, ya, za), (xb, ya, za), (xb, yb, zb), (xa, yb, zb)], (0, -my / q, -mz / q), 'mur', [(0, 0), (1, 0), (1, 0.12), (0, 0.12)], '-creux')
        M.mur((u, g), (BOUT, g), 0, NAIS, ou='-creux'); M.mur((BOUT, d), (u, d), 0, NAIS, ou='-creux')
        # la caméra ouvre les murs du passage : derrière eux, un mur qui ne s'ouvre jamais (comme au passage de l'ouest de `carree`)
        for s in (-1, 1): p = [(u - 0.1, c + s * (PASSE + 0.55)), (BOUT + 0.02, c + s * (PASSE + 0.55))]; M.mur(*(p if s < 0 else p[::-1]), 0, SOUB, ou='-fond')
        # et de part et d'autre, face à la place puis face à la cour : un mur ouvert laissait voir le ciel à travers le palais
        for a, b in ((c - 13, c - PASSE - 0.55), (c + PASSE + 0.55, c + 13)): M.mur((u - 0.1, a), (u - 0.1, b), 0, SOUB, ou='-fond'); M.mur((BOUT + 0.03, b), (BOUT + 0.03, a), 0, SOUB, ou='-fond')
        # solides : le palais jusqu'au fond de l'arc, les jambages, puis le bas de l'avant-corps, ses deux portes en creux
        for a, b in ((-78.1, g), (d, 96.3)): self.arret((BOUT, (a + b) / 2), (u, (a + b) / 2), b - a, BAL)
        for a, b in ((-4.9, c - r), (c + r, 23.2)): self.arret(((u + NU) / 2, a), ((u + NU) / 2, b), NU - u, BAL)
        for a, b in ((-4.9, PORTES[0] - 1.5), (PORTES[0] + 1.5, RETOUR), (2 * c - RETOUR, PORTES[1] - 1.5), (PORTES[1] + 1.5, 23.2)): self.arret(((NU + SOCLE) / 2, a), ((NU + SOCLE) / 2, b), SOCLE - NU, BAL)
        for x in PORTES: self.arret((NU + 0.35, x - 1.5), (NU + 0.35, x + 1.5), 0.7, BAL)
        self.miens += [(BOUT, g, u, g, 0.0, 0.0), (BOUT, d, u, d, 0.0, 0.0)]

