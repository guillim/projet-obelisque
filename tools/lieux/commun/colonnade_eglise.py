"""T823, étape 3 : les façades sur la place de l'église Saint-Germain-l'Auxerrois, du beffroi et de l'ancienne mairie du 1er. Plans du relevé, hauteurs lues
sur photo [P] ou supposées [S] : docs/details-colonnade.md. Chaque baie de face est un vrai creux, son ébrasement mouluré se resserre vers le verre ;
les trois arches du milieu ouvrent sur une salle voûtée. Repère du lieu : u vers l'est, v vers le nord, une façade regarde -u."""
import math

import atlas_colonnade as AT
import zones_outils as ZO
from colonnade_palais import BANDEAU, LEVRE

EG, MA, BE = -20.6, 39.5, 9.5                                                      # axes de l'église, de la mairie, du beffroi
CORNICHE = [(0.0, 0.0, 0.18, 0.16), (0.18, 0.16, 0.34, 0.22), (0.34, 0.22, 0.34, 0.40), (0.34, 0.40, 0.0, 0.48)]
LARMIER = [(0.0, 0.0, 0.2, 0.1), (0.2, 0.1, 0.2, 0.22), (0.2, 0.22, 0.0, 0.36)]


def brise(c, r, seuil, nais, fleche, n=6):
    """Baie en arc brisé : son contour du pied gauche au pied droit, et son seuil."""
    R = (r * r + fleche * fleche) / (2 * r); a = math.asin(min(1.0, fleche / R)); g = [(R - r - R * math.cos(a * i / n), R * math.sin(a * i / n)) for i in range(n + 1)]
    return dict(c=c, r=r, z=seuil, haut=[(c + x, nais + z) for x, z in g] + [(c - x, nais + z) for x, z in g[-2::-1]])


def rond(c, r, seuil, nais, n=12): return dict(c=c, r=r, z=seuil, haut=[(c - r * math.cos(math.pi * i / n), nais + r * math.sin(math.pi * i / n)) for i in range(n + 1)])


def droit(c, r, seuil, sommet): return dict(c=c, r=r, z=seuil, haut=[(c - r, sommet), (c + r, sommet)])


def oeil(c, r, z, n=10): q = rond(c, r, z, z, n); return {**q, 'bas': [(x, 2 * z - y) for x, y in q['haut']]}


class Pan:
    """Pan vertical de a à b, la vue à droite en marchant : `s` le long, `z`, `d` en avant du nu. La pierre y garde sa taille, joints suivis d'un morceau à l'autre."""

    def __init__(self, M, a, b, piece):
        self.M, self.piece, self.L = M, piece, math.dist(a, b); t = self.t = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L); self.a, self.n = a, (t[1], -t[0])

    def P(self, s, z, d=0.0): return (self.a[0] + self.t[0] * s + self.n[0] * d, self.a[1] + self.t[1] * s + self.n[1] * d, z)

    def vers(self, x, y, z): q = math.sqrt(x * x + y * y + z * z) or 1.0; return ((self.t[0] * x + self.n[0] * y) / q, (self.t[1] * x + self.n[1] * y) / q, z / q)

    def poly(self, Q, d=0.0, ou=None, piece=None):
        """Polygone convexe à plat, découpé au pas du morceau."""
        piece = piece or self.piece; l, h, _ = AT.PIECES[piece]
        def coupe(Q, k, v, s):
            R = []
            for p, q in zip(Q, Q[1:] + Q[:1]):
                f, g = (p[k] - v) * s, (q[k] - v) * s
                if f >= 0: R.append(p)
                if f * g < 0: r = f / (f - g); R.append((p[0] + (q[0] - p[0]) * r, p[1] + (q[1] - p[1]) * r))
            return R
        for i in range(int(min(p[0] for p in Q) // l), int(max(p[0] for p in Q) // l) + 1):
            A = coupe(coupe(Q, 0, i * l, 1), 0, (i + 1) * l, -1)
            if len(A) < 3: continue
            for j in range(int(min(p[1] for p in A) // h), int(max(p[1] for p in A) // h) + 1):
                B = coupe(coupe(A, 1, j * h, 1), 1, (j + 1) * h, -1); C = [p for k, p in enumerate(B) if math.dist(p, B[k - 1]) > 1e-6]
                if len(C) > 2 and abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(C, C[1:] + C[:1]))) > 2e-4: self.M.face([self.P(*p, d) for p in C], (*self.n, 0.0), piece, [(p[0] / l - i, p[1] / h - j) for p in C], ou)

    def rect(self, s0, s1, z0, z1, d=0.0, ou=None, piece=None):
        if s1 - s0 > 0.01 and z1 - z0 > 0.01: self.poly([(s0, z0), (s1, z0), (s1, z1), (s0, z1)], d, ou, piece)

    def image(self, s0, s1, z0, z1, piece, d=0.0, ou=None, st=(0, 0, 1, 1)): a, b, c, e = st; self.M.face([self.P(*q, d) for q in ((s0, z0), (s1, z0), (s1, z1), (s0, z1))], (*self.n, 0.0), piece, [(a, b), (c, b), (c, e), (a, e)], ou)

    def mur(self, z0, haut, trous=(), s0=0.0, s1=None, ou=None):
        """Mur percé. `haut` : une hauteur, ou les points (s, z) de son arête (pignon)."""
        s1 = self.L if s1 is None else s1; A = [(s0, haut), (s1, haut)] if isinstance(haut, (int, float)) else haut
        def Z(s): return next((p[1] + (q[1] - p[1]) * (s - p[0]) / (q[0] - p[0]) for p, q in zip(A, A[1:]) if p[0] - 1e-6 <= s <= q[0] + 1e-6), A[-1][1])
        def plein(a, b):
            S = [a, *(p[0] for p in A if a + 1e-3 < p[0] < b - 1e-3), b]
            for p, q in zip(S, S[1:]):
                if q - p > 0.005: self.poly([(p, z0), (q, z0), (q, Z(q)), (p, Z(p))], 0.0, ou)
        s = s0; trous = [t for t in trous if s0 < t['c'] < s1]
        for c in sorted({t['c'] for t in trous}):
            pile = sorted((t for t in trous if t['c'] == c), key=lambda t: t['z']); r = max(t['r'] for t in pile) - LEVRE; plein(s, c - r + 0.004); s = c + r - 0.004
            for i, t in enumerate(pile):
                k = 1 - LEVRE / t['r']; serre = lambda L: [(c + (x - c) * k, z) for x, z in L]; H = [(x, z - LEVRE * 0.7) for x, z in serre(t['haut'])]; B = [(x, z + LEVRE * 0.7) for x, z in serre(t.get('bas', [(c - t['r'], t['z']), (c + t['r'], t['z'])]))]; suite = pile[i + 1] if i + 1 < len(pile) else None
                sol = z0 if i == 0 else (max(p[1] for p in pile[i - 1]['haut']) + t['z']) / 2 if 'bas' not in t else z0; toit = (max(p[1] for p in t['haut']) + suite['z']) / 2 if suite else None
                for p, q in zip(H, H[1:]):
                    if q[0] - p[0] > 1e-4: self.poly([p, q, (q[0], toit or Z(q[0])), (p[0], toit or Z(p[0]))], 0.0, ou)
                for p, q in zip(B, B[1:]):
                    if min(p[1], q[1]) > sol + 0.03: self.poly([(p[0], sol), (q[0], sol), q, p], 0.0, ou)
                # une baie plus étroite que la pile : la pierre de ses flancs
                if t['r'] - LEVRE < r - 0.01:
                    zb = toit or min(Z(c - r), Z(c + r)); w = t['r'] - LEVRE; self.rect(c - r, c - w, sol, zb, 0.0, ou); self.rect(c + w, c + r, sol, zb, 0.0, ou)
        plein(s, s1)

    def creux(self, t, prof=0.4, serre=0.0, vitre=None, piece='ebras', ou='-dos', st=(0, 0, 1, 1), sol=True):
        """Ébrasement de la baie `t`, resserré de `serre` au fond, et ce qu'on voit au fond (étiré à la baie)."""
        c, r, z = t['c'], t['r'], t['z']; k = 1 - serre / r; H = t['haut']; bas = 'bas' in t; zc = z if bas else H[0][1]
        def au_fond(p): return (c + (p[0] - c) * k, p[1] if p[1] <= zc and not bas else zc + (p[1] - zc) * k)
        ligne = H + t['bas'][-2::-1] if bas else [(c - r, z), *H, (c + r, z)]; S = ZO.VERS_SOLEIL; l = AT.PIECES[piece][0]
        for p, q in zip(ligne, ligne[1:]):
            e = math.dist(p, q)
            if e < 0.01: continue
            nx, nz = (q[1] - p[1]) / e, -(q[0] - p[0]) / e; m = self.vers(nx * prof, serre, nz * prof); clair = prof < 0.7 and sum(a * b for a, b in zip(m, S)) > 0.25; n = max(1, math.ceil(e / l))
            for i in range(n):
                f = lambda g: (p[0] + (q[0] - p[0]) * g, p[1] + (q[1] - p[1]) * g); A, B = f(i / n), f((i + 1) / n); u1 = min(1.0, e / n / l)
                self.M.face([self.P(*A), self.P(*B), self.P(*au_fond(B), -prof), self.P(*au_fond(A), -prof)], m, piece, [(0, 0), (u1, 0), (u1, 1), (0, 1)], None if clair else '-creux')
        if sol and not bas and z > 0.05: self.M.face([self.P(c - r, z), self.P(c + r, z), self.P(c + r * k, z + 0.06, -prof), self.P(c - r * k, z + 0.06, -prof)], self.vers(0, 0.06, prof), self.piece, [(0, 0), (min(1, r / 4), 0), (min(1, r / 4), 0.07), (0, 0.07)], '-dos')
        if vitre: hz = max(p[1] for p in map(au_fond, H)); e = 2 * LEVRE; w = r * k + e; self.image(c - w, c + w, min(p[1] for p in map(au_fond, t['bas'])) - e if bas else z - e, hz + e, vitre, -prof, ou, st)

    def archivolte(self, t, e=0.35, d=0.14, piece='vous', pointe=0.0, pied=0.0, ferme=False, dessous=True):
        """Bandeau en relief autour de l'arc : face, dos et dessous ; `pointe` relève le dos en accolade, `pied` le prolonge sous la naissance ; `dessous` inutile de loin ou contre un linteau droit."""
        H = t['haut'] + (t['bas'][-2:0:-1] if ferme else []); c = t['c']; H = H if ferme else ([(H[0][0], H[0][1] - pied)] if pied else []) + H + ([(H[-1][0], H[-1][1] - pied)] if pied else []); n = len(H); D = []
        for i, p in enumerate(H):
            a, b = H[i - 1] if i or ferme else p, H[(i + 1) % n] if i < n - 1 or ferme else p; q = math.dist(a, b); m = (-(b[1] - a[1]) / q, (b[0] - a[0]) / q); D.append((p[0] + m[0] * e, p[1] + m[1] * e + pointe * max(0.0, 1 - abs(p[0] - c) / (t['r'] * 0.62)) ** 1.7))
        l, s = AT.PIECES[piece][0], 0.0
        for i in range(n if ferme else n - 1):
            p, q, P2, Q2 = H[i], H[(i + 1) % n], D[i], D[(i + 1) % n]; k = math.dist(p, q); u0 = s % l; u0 = 0.0 if u0 + k > l else u0; s = u0 + k; u0, u1 = u0 / l, min(1.0, (u0 + k) / l); F = self.M.face; f, g = math.dist(P2, Q2) or 1.0, k or 1.0
            F([self.P(*p, d), self.P(*q, d), self.P(*Q2, d), self.P(*P2, d)], (*self.n, 0.0), piece, [(u0, 0), (u1, 0), (u1, 1), (u0, 1)])
            F([self.P(*P2, d), self.P(*Q2, d), self.P(*Q2), self.P(*P2)], self.vers(-(Q2[1] - P2[1]) / f, 0, (Q2[0] - P2[0]) / f), piece, [(u0, 0.7), (u1, 0.7), (u1, 1), (u0, 1)])
            if dessous: F([self.P(*p, d), self.P(*q, d), self.P(*q), self.P(*p)], self.vers((q[1] - p[1]) / g, 0, -(q[0] - p[0]) / g), piece, [(u0, 0), (u1, 0), (u1, 0.14), (u0, 0.14)])
        return max(D, key=lambda p: p[1])

    def ombre(self, s, z0, z1, d):
        """Ombre portée d'une saillie `d` dont le bord nord est en `s` : le soleil vient du sud-ouest."""
        S = ZO.VERS_SOLEIL; self.rect(s - d * S[1] / S[0], s, z0, z1 - d * S[2] / -S[0], 0.035, '-dos')

    def rampants(self, A, e=0.45, d=0.25):
        """Couvertine d'un pignon : elle suit les points (s, z) de son arête."""
        for p, q in zip(A, A[1:]):
            l = math.dist(p, q); nx, nz = -(q[1] - p[1]) / l, (q[0] - p[0]) / l; u = min(1.0, l / 8); F = self.M.face; pr = self.piece
            F([self.P(p[0], p[1] - e, d), self.P(q[0], q[1] - e, d), self.P(q[0], q[1] + 0.12, d), self.P(p[0], p[1] + 0.12, d)], (*self.n, 0.0), pr, [(0, 0.1), (u, 0.1), (u, 0.17), (0, 0.17)])
            F([self.P(p[0], p[1] - e, 0), self.P(q[0], q[1] - e, 0), self.P(q[0], q[1] - e, d), self.P(p[0], p[1] - e, d)], self.vers(-nx, 0, -nz), pr, [(0, 0), (u, 0), (u, 0.05), (0, 0.05)], '-creux')
            F([self.P(p[0], p[1] + 0.12, -0.5), self.P(q[0], q[1] + 0.12, -0.5), self.P(q[0], q[1] + 0.12, d), self.P(p[0], p[1] + 0.12, d)], self.vers(nx, 0, nz), pr, [(0, 0), (u, 0), (u, 0.1), (0, 0.1)])


class Eglise:
    """Les trois monuments du fond de la place, dans le constructeur `Colonnade`."""

    def ombres_eglise(self):
        """Volumes qui font de l'ombre, en retrait des faces dessinées : une façade ne s'assombrit pas elle-même."""
        m = self.masse; self.ombres_corps(); m(42.7, -31.4, 47.0, -9.8, 10.0); m(85.5, -26.2, 90.5, -21.0, 33.0)
        m(41.7, 5.9, 49.0, 13.1, 19.4); m(42.2, 6.4, 48.5, 12.6, 38.0)
        m(45.4, 19.0, 84.0, 65.7, 16.8); m(43.0, 28.3, 45.4, 50.7, 12.8); m(45.4, 33.6, 84.0, 45.4, 21.0)

    # ------------------------------------------------------------ outils
    @staticmethod
    def suivre(M, chemin, z, bandes, piece):
        """Moulure de pierre nue le long de `chemin` (la vue à droite), onglets compris : (saillie, hauteur) au départ et à l'arrivée de chaque bande."""
        T = [((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)) for a, b in zip(chemin, chemin[1:])]; N = [(t[1], -t[0]) for t in T]
        def coin(i, d): n, m = N[max(0, i - 1)], N[min(i, len(N) - 1)]; k = d / (1 + n[0] * m[0] + n[1] * m[1]); return (chemin[i][0] + (n[0] + m[0]) * k, chemin[i][1] + (n[1] + m[1]) * k)
        for j, (d0, z0, d1, z1) in enumerate(bandes):
            q = math.hypot(d1 - d0, z1 - z0)
            for i, n in enumerate(N):
                # au couchant, la saillie porte son ombre sur le mur
                if j == 0 and n[0] < -0.9: g = max(b[2] for b in bandes); w = Pan(M, chemin[i], chemin[i + 1], piece); w.rect(0, w.L, z - g * 0.64, z, 0.03, '-dos')
                A, B, a, b = coin(i, d0), coin(i + 1, d0), coin(i, d1), coin(i + 1, d1); k = max(1, math.ceil(math.dist(A, B) / 8.0)); u = math.dist(A, B) / k / 8.0; mel = lambda p, r, f: (p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f); v = 0.1 + 0.08 * j; w = v + min(0.075, q / 6.4)
                for f in range(k): g, h = f / k, (f + 1) / k; M.face([(*mel(A, B, g), z + z0), (*mel(A, B, h), z + z0), (*mel(a, b, h), z + z1), (*mel(a, b, g), z + z1)], (n[0] * (z1 - z0) / q, n[1] * (z1 - z0) / q, -(d1 - d0) / q), piece, [(0, v), (u, v), (u, w), (0, w)])

    @staticmethod
    def garde(M, a, b, z, h, ajour, piece, des=0.0, bouts=True):
        """Garde-corps : panneaux ajourés, lisse épaisse, et un dé tous les panneaux (`des` : sa largeur)."""
        p = Pan(M, a, b, piece); l = AT.PIECES[ajour][0]; n = max(1, round(p.L / l * AT.PIECES[ajour][1] / h)); w = p.L / n
        for i in range(n): p.image(w * i, w * (i + 1), z, z + h, ajour)
        p.rect(0, p.L, z + h - 0.02, z + h + 0.1, 0.07); M.face([p.P(0, z + h + 0.1, 0.07), p.P(p.L, z + h + 0.1, 0.07), p.P(p.L, z + h + 0.1, -0.25), p.P(0, z + h + 0.1, -0.25)], (0, 0, 1), piece, [(0, 0), (1, 0), (1, 0.05), (0, 0.05)])
        for i in range(n + 1) if des else ():
            if bouts or 0 < i < n: c = p.P(w * i, 0, -0.05); e = des / 2; M.bloc(c[0] - e, c[1] - e, c[0] + e, c[1] + e, z - 0.02, z + h + 0.28, piece, 'sno'); M.prisme(c[0], c[1], e * 1.4, 0.02, z + h + 0.28, z + h + 0.28 + des * 1.1, 4, piece, math.pi / 4)

    @staticmethod
    def tour(M, cx, cy, r, z0, z1, n, piece, rot, vues=0.5):
        """Pans d'une tour ; ceux qui regardent l'est, qu'on ne voit jamais de la place, ne sont pas bâtis."""
        C = [(cx + r * math.cos(rot - 2 * math.pi * i / n), cy + r * math.sin(rot - 2 * math.pi * i / n)) for i in range(n + 1)]; P = [Pan(M, b, a, piece) for a, b in zip(C, C[1:])]; P = [p for p in P if p.n[0] < vues]
        if z1: [p.mur(z0, z1) for p in P]
        return P

    @staticmethod
    def pinacle(M, x, y, w, z0, z1, zp, n=4, piece='pina'):
        """Fût à arcature aveugle, base évasée de la flèche, aiguille et fleuron."""
        a = math.pi / n; r = w / 2 / math.cos(a); k = max(1, round((z1 - z0) / 3.2))
        for i in range(k): M.prisme(x, y, r, r, z0 + (z1 - z0) * i / k, z0 + (z1 - z0) * (i + 1) / k, n, piece, a)
        M.prisme(x, y, r, r * 1.3, z1, z1 + w * 0.2, n, 'mur-e', a); h = zp - z1 - w * 0.2; M.prisme(x, y, r * 1.3, r * 0.45, z1 + w * 0.2, z1 + w * 0.2 + h * 0.5, n, 'mur-e', a); M.prisme(x, y, r * 0.45, r * 0.12, z1 + w * 0.2 + h * 0.5, zp - w * 0.35, n, 'mur-e', a)
        q = w * 0.24; M.prisme(x, y, 0.02, q, zp - w * 0.55, zp - w * 0.3, 4, 'mur-e'); M.prisme(x, y, q, 0.02, zp - w * 0.3, zp, 4, 'mur-e')

    @staticmethod
    def gargouille(M, x, y, z, dx, dy, l=1.3, piece='mur-e'):
        """Longue gargouille qui se relève un peu : quatre faces effilées et un mufle."""
        q = math.hypot(dx, dy); dx, dy = dx / q, dy / q; C = lambda s, e, h: (x + dx * s - dy * e, y + dy * s + dx * e, z + h)
        for (s0, w0, h0, k0), (s1, w1, h1, k1) in (((0.0, 0.16, 0.0, 0.34), (l * 0.75, 0.1, 0.16, 0.24)), ((l * 0.75, 0.13, 0.12, 0.32), (l, 0.07, 0.2, 0.18))):
            A, B = [C(s0, e, h0 + h) for e, h in ((-w0, 0), (w0, 0), (w0, k0), (-w0, k0))], [C(s1, e, h1 + h) for e, h in ((-w1, 0), (w1, 0), (w1, k1), (-w1, k1))]
            for i, n in enumerate(((0, 0, -1), (-dy, dx, 0), (0, 0, 1), (dy, -dx, 0))): j = (i + 1) % 4; M.face([A[i], A[j], B[j], B[i]], n, piece, [(0, 0), (0.05, 0), (0.05, 0.15), (0, 0.15)])
        M.face(B, (dx, dy, 0), piece, [(0, 0), (0.03, 0), (0.03, 0.03), (0, 0.03)])

    @staticmethod
    def figure(M, x, y, z, h, ailes=False, piece='mur-e'):
        """Silhouette drapée au sommet d'un pignon : dé, robe, épaules, tête, ailes repliées [S]."""
        for a, b, r0, r1, n in ((0.0, 0.1, 0.2, 0.17, 4), (0.1, 0.52, 0.15, 0.09, 6), (0.52, 0.78, 0.1, 0.135, 6), (0.78, 0.84, 0.135, 0.04, 6), (0.83, 0.92, 0.045, 0.07, 6), (0.92, 1.0, 0.07, 0.02, 6)): M.prisme(x, y, r0 * h, r1 * h, z + a * h, z + b * h, n, piece)
        for s in (-1, 1) if ailes else ():
            Q = [(x + 0.08 * h, y + s * 0.06 * h, z + 0.74 * h), (x + 0.1 * h, y + s * 0.26 * h, z + 0.9 * h), (x + 0.1 * h, y + s * 0.24 * h, z + 0.5 * h), (x + 0.08 * h, y + s * 0.1 * h, z + 0.34 * h)]
            for n in ((-1, 0, 0), (1, 0, 0)): M.face(Q, n, piece, [(0, 0.2), (0.05, 0.25), (0.05, 0.2), (0, 0.15)])

    # ------------------------------------------------------------ Saint-Germain-l'Auxerrois
    def eglise(self, M):
        e, C, u = 'mur-e', EG, 42.3; a, b = C + 11.1, C - 11.1; f = Pan(M, (u, a), (u, b), e); m = 11.1
        # le porche : trois arches ouvertes, deux pavillons
        centre, milieux = brise(m, 2.05, 0.0, 5.1, 3.8, 8), [brise(m + s * 4.0, 1.0, 0.0, 5.7, 2.9) for s in (-1, 1)]; bouts = [brise(m + s * 7.65, 1.45, 0.45, 3.7, 2.4) for s in (-1, 1)]; hautes = [brise(m + s * 7.65 + q * 0.42, 0.33, 7.95, 8.95, 0.5, 4) for s in (-1, 1) for q in (-1, 1)]
        # les petites baies jumelles sont d'un autre axe que l'arche : le mur se bâtit en deux étages
        f.mur(0.0, 7.4, bouts, 0.0, 5.5); f.mur(0.0, 7.4, bouts, 2 * m - 5.5); f.mur(7.4, 9.9, hautes[:2], 0.0, 5.5); f.mur(7.4, 9.9, hautes[2:], 2 * m - 5.5); f.mur(0.0, 9.9, [centre, *milieux], 5.5, 2 * m - 5.5)
        for t in (centre, *milieux): f.creux(t, 0.95, 0.3); f.archivolte(t, 0.42 if t is centre else 0.34, 0.2, pied=0.5)
        for t in bouts: f.creux(t, 0.9, 0.3, 'verr'); s, z = f.archivolte(t, 0.4, 0.2, pointe=0.75, pied=0.4); self.fleuron(M, u - 0.12, a - s, z - 0.15, 0.7)
        for t in hautes: f.creux(t, 0.3, 0.05, 'verr', st=(0.06, 0, 0.47, 0.74)); f.archivolte(t, 0.13, 0.07, 'arc-m', dessous=False)
        for t in milieux + [centre]: self.fleuron(M, u - 0.15, a - t['c'], max(p[1] for p in t['haut']) + 0.3, 0.85)
        # contreforts à figures entre les arches, pinacles devant la balustrade
        for v, w, l in ((2.62, 0.86, 0.62), (5.75, 0.86, 0.62), (10.6, 1.0, 0.5)):
            for s in (-1, 1):
                y = C + s * v; M.bloc(u - l, y - w / 2, u, y + w / 2, 0, 2.6, e, 'snoh'); M.bloc(u - l + 0.1, y - w / 2 + 0.04, u, y + w / 2 - 0.04, 2.6, 7.2, e, 'snoh', nb={'o': (1, 'niche')}); f.ombre(m - s * v - w / 2, 0, 7.2, l); self.pinacle(M, u - 0.22, y, 0.42, 7.2, 9.3, 12.9)
        for s in (-1, 1):
            for q in (-1, 1): y = C + s * 7.65 + q * 2.0; M.bloc(u - 0.28, y - 0.27, u, y + 0.27, 2.0, 5.2, e, 'snob', nb={'o': (1, 'niche')}); M.prisme(u - 0.1, y, 0.3, 0.02, 5.2, 6.3, 4, e)
        # la salle : fond aux trois portails, bouts, voûte étoilée, sol à deux marches
        x0, x1, y0, y1 = u + 0.95, 46.8, C - 5.6, C + 5.6; p = Pan(M, (x1, y1), (x1, y0), e); p.image(3.3, 7.9, 0.28, 8.3, 'porche-c', 0.0, '-creux'); p.image(0.0, 3.3, 0.28, 8.2, 'porche-l', 0.0, '-creux'); p.image(7.9, 11.2, 0.28, 8.2, 'porche-l', 0.0, '-creux'); p.rect(0, 11.2, 8.2, 9.6, 0.0, '-creux')
        for g, h in (((x0, y1), (x1, y1)), ((x1, y0), (x0, y0))): Pan(M, g, h, e).mur(0.28, 9.6, ou='-creux')
        for g, h in ((y0, C - 2.4), (C - 2.4, C + 2.4), (C + 2.4, y1)): self.voute(M, x0, g, x1, h, 5.4, 8.6, 9.45)
        for i, z in enumerate((0.14, 0.28)): M.bloc(u - 0.75 + 0.35 * i, C - 5.2, x1 if i else u - 0.4, C + 5.2, z - 0.14, z, e, 'oh' if i else 'snoh')
        # corniche, balustrade d'un bout à l'autre, gargouilles, toits des pavillons
        tour = [(47.0, a), (u, a), (u, b), (47.0, b)]; Pan(M, tour[0], tour[1], e).mur(0, 9.9); Pan(M, tour[2], tour[3], e).mur(0, 9.9); self.suivre(M, tour, 9.75, CORNICHE, e); d = 0.22; q = [(47.0, a + d), (u - d, a + d), (u - d, b - d), (47.0, b - d)]
        for g, h in zip(q, q[1:]): self.garde(M, g, h, 10.2, 1.45, 'bal-g', e)
        for v in (2.62, 5.75): [self.gargouille(M, u - 0.2, C + s * v, 9.95, -1, 0.0) for s in (-1, 1)]
        for s in (-1, 1): self.gargouille(M, u - 0.2, C + s * 11.2, 9.95, -1, s); M.prisme(44.9, C + s * 8.4, 2.3, 0.05, 10.3, 14.6, 6, 'toit', 0.3); self.fleuron(M, 44.9, C + s * 8.4, 14.3, 0.9)
        # la façade de la nef : rose, galerie, pignon à oculus et son ange, deux tourelles d'escalier
        w = 4.35; g = Pan(M, (47.0, C + w), (47.0, C - w), e); r = oeil(w, 2.55, 16.3, 12); g.mur(9.9, 20.3, [r]); g.creux(r, 0.45, 0.15, 'rose-e'); g.archivolte(r, 0.4, 0.16, ferme=True); self.suivre(M, [(47.0, C + w), (47.0, C - w)], 19.95, CORNICHE, e); self.garde(M, (46.75, C + w), (46.75, C - w), 20.42, 1.15, 'bal-g', e)
        g = Pan(M, (47.5, C + w), (47.5, C - w), e); A = [(0.0, 20.2), (w, 26.7), (2 * w, 20.2)]; r = oeil(w, 0.92, 23.5, 8); g.mur(20.0, A, [r]); g.creux(r, 0.4, 0.08, 'rose-e'); g.archivolte(r, 0.25, 0.1, 'arc-m', ferme=True, dessous=False); g.rampants(A); self.figure(M, 47.4, C, 26.8, 2.6, True)
        for s in (-1, 1):
            y = C + s * 5.75; self.tour(M, 47.3, y, 1.6, 9.9, 22.2, 8, e, math.pi / 8)
            for z in (15.2, 19.9): self.anneau(M, 47.3, y, 1.6, z, LARMIER, e)
            for p in self.tour(M, 47.3, y, 1.9, 0, 0, 8, e, math.pi / 8): self.garde(M, p.P(0, 0)[:2], p.P(p.L, 0)[:2], 22.62, 1.1, 'bal-t', e)
            self.anneau(M, 47.3, y, 1.6, 22.15, CORNICHE, e); self.pinacle(M, 47.4, y + s * 0.9, 0.9, 22.6, 24.2, 27.0)
            for z in (12.2, 17.2): M.bloc(45.79, y - 0.09, 45.83, y + 0.09, z, z + 1.1, 'porche-l', 'o', '-creux')
        # le bas-côté du nord sur la place, le corps et ses arcs-boutants (`colonnade_arcs.py`), le clocher roman derrière le bras sud du transept
        h = Pan(M, (47.0, -0.5), (47.0, a), e); t = brise(6.2, 1.2, 3.0, 7.0, 2.2); h.mur(0, 12.0, [t], ou=''); h.poly([(7.0, 0), (9.0, 0), (9.0, 10.0), (7.0, 7.0)], 0.03, '-dos'); h.creux(t, 0.4, 0.15, 'verr'); h.archivolte(t, 0.3, 0.14, pied=0.3); self.suivre(M, [(60.0, -0.5), (47.0, -0.5), (47.0, a)], 11.8, CORNICHE, e); self.garde(M, (46.8, -0.3), (46.8, a), 12.25, 1.2, 'bal-g', e)
        self.corps(M)
        x, y, w = 88.0, -23.6, 2.85; q = [(x + w, y + w), (x - w, y + w), (x - w, y - w), (x + w, y - w)]
        for g, h in zip(q, q[1:]): p = Pan(M, g, h, e); p.mur(9.8, 32.4); [p.image(c - 0.6, c + 0.6, 26.0, 30.6, 'abat', 0.04, st=(0, 0.35, 1, 1)) for c in (1.7, 4.0)]
        self.suivre(M, q, 32.1, CORNICHE, e); k = 0.2; q = [(q[0][0], q[0][1] + k), (q[1][0] - k, q[1][1] + k), (q[2][0] - k, q[2][1] - k), (q[3][0], q[3][1] - k)]; [self.garde(M, g, h, 32.55, 1.3, 'bal-g', e) for g, h in zip(q, q[1:])]
        self.arret_corps(); self.arret((44.6, b), (44.6, a), 4.7, 11.7)

    def fleuron(self, M, x, y, z, h): r = h * 0.2; M.prisme(x, y, r * 0.35, r * 0.35, z, z + h * 0.4, 4, 'mur-e'); M.prisme(x, y, r * 0.4, r, z + h * 0.35, z + h * 0.55, 4, 'mur-e'); M.prisme(x, y, r, 0.02, z + h * 0.55, z + h, 4, 'mur-e')

    def anneau(self, M, x, y, r, z, bandes, piece):
        P = self.tour(M, x, y, r, 0, 0, 8, piece, math.pi / 8, 0.8); C = [p.P(0, 0)[:2] for p in P[::-1]] + [P[0].P(P[0].L, 0)[:2]]; self.suivre(M, C, z, bandes, piece)

    @staticmethod
    def voute(M, x0, y0, x1, y1, bas, bord, clef):
        """Travée de voûte : la clef au milieu, les retombées aux coins, le dessus des arcs aux bords."""
        c = ((x0 + x1) / 2, (y0 + y1) / 2, clef); K = [(x0, y0, bas), (c[0], y0, bord), (x1, y0, bas), (x1, c[1], bord), (x1, y1, bas), (c[0], y1, bord), (x0, y1, bas), (x0, c[1], bord)]; st = lambda p: ((p[1] - y0) / (y1 - y0), (p[0] - x0) / (x1 - x0))
        for p, q in zip(K, K[1:] + K[:1]):
            u, v = [[r[i] - c[i] for i in range(3)] for r in (p, q)]; n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); k = math.sqrt(sum(a * a for a in n)) * (-1 if n[2] > 0 else 1); n = tuple(a / k for a in n); M.face([c, p, q], n if n[2] < -0.5 else (n[0] * 0.8, n[1] * 0.8, -0.6), 'voute', [st(c), st(p), st(q)], '-creux')

    # ------------------------------------------------------------ le beffroi
    def beffroi(self, M):
        """Tour néogothique : un carré à contreforts jusqu'à 20 m, un octogone percé jusqu'à la couronne de trèfles, sans flèche."""
        e, C, x0, x1, h = 'mur-m', BE, 41.3, 49.2, 4.0; f = Pan(M, (x0, C + h), (x0, C - h), e)
        t = brise(h, 1.45, 0.3, 4.9, 2.9, 7); f.mur(0, 11.3, [t]); f.creux(t, 0.9, 0.35, 'porche-l', st=(0.1, 0, 0.9, 0.9)); s, z = f.archivolte(t, 0.42, 0.24, pointe=1.1, pied=0.6); self.fleuron(M, x0 - 0.14, C, z - 0.15, 1.0)
        for s in (-1, 1): y = C + s * 2.25; M.bloc(x0 - 0.3, y - 0.27, x0, y + 0.27, 2.0, 6.0, e, 'snob', nb={'o': (1, 'niche')}); M.prisme(x0 - 0.1, y, 0.32, 0.02, 6.0, 7.4, 4, e)
        L = [brise(h + s * 1.05, 0.72, 12.9, 14.9, 1.1, 5) for s in (-1, 1)]; o = oeil(h, 1.0, 17.7, 8); f.mur(11.3, 16.3, L); f.mur(16.3, 19.7, [o])
        for t in L: f.creux(t, 0.4, 0.12, 'lanc'); f.archivolte(t, 0.2, 0.12, pied=0.8, dessous=False)
        f.creux(o, 0.35, 0.05, 'cadran', ou=None); f.archivolte(o, 0.28, 0.14, 'arc-m', ferme=True, dessous=False)
        for g, k in (((x1, C + h), (x0, C + h)), ((x0, C - h), (x1, C - h))):
            p = Pan(M, g, k, e); t = brise(p.L / 2, 1.3, 1.6, 6.0, 2.2, 4); q = brise(p.L / 2, 1.1, 12.9, 15.6, 1.6, 4); p.mur(0, 11.3, [t]); p.creux(t, 0.4, 0.15, 'verr'); p.archivolte(t, 0.32, 0.16, pied=0.4, dessous=False); p.mur(11.3, 19.7, [q]); p.creux(q, 0.4, 0.12, 'lanc'); p.archivolte(q, 0.25, 0.14, pied=0.4, dessous=False)
        tour = [(x1, C + h), (x0, C + h), (x0, C - h), (x1, C - h)]; k = 0.3; q = [(x1, C + h + k), (x0 - k, C + h + k), (x0 - k, C - h - k), (x1, C - h - k)]
        self.suivre(M, tour, 1.3, LARMIER, e)
        for z in (11.0, 19.4): self.suivre(M, tour, z, CORNICHE, e); [self.garde(M, g, r, z + 0.42, 1.15, 'bal-g', e) for g, r in zip(q, q[1:])]
        # deux contreforts à chaque angle, leurs glacis, un pinacle à huit pans au-dessus
        for sx, x in ((-1, x0), (1, x1)):
            for s in (-1, 1):
                y = C + s * h
                for zb, zh, d in ((0, 6.2, 0.95), (6.2, 13.0, 0.75), (13.0, 19.0, 0.55)):
                    self.contrefort(M, x if sx < 0 else x - 0.5, y - s * 0.55, 1.0, d, zb, zh, sx, 0, e) if sx < 0 else None; f.ombre(h - s * (h - 0.55) - 0.5, zb, zh, d) if sx < 0 and s < 0 else None; self.contrefort(M, x - sx * 0.55, y, 1.0, d, zb, zh, 0, s, e)
                self.pinacle(M, x + sx * -0.1, y - s * 0.1, 1.05, 19.0, 23.6, 28.2, 8); self.pinacle(M, x - sx * 0.62 if sx < 0 else x - 0.5, y + s * 0.42, 0.42, 18.9, 20.6, 23.4)
        # l'octogone : baies triples, hautes baies à lames, colonnettes d'angle, gargouilles, couronne
        cx, r, a = (x0 + x1) / 2, 3.98, math.pi / 8; P = self.tour(M, cx, C, r, 0, 0, 8, e, a)
        for p in P:
            m = p.L / 2; t, u = brise(m, 0.85, 21.4, 23.4, 1.0, 4), brise(m, 0.88, 25.6, 31.6, 1.7, 4); p.mur(19.6, 24.6, [t]); p.mur(24.6, 34.6, [u])
            for w, v, i in ((t, 'lanc', 0.18), (u, 'abat', 0.22)): p.creux(w, 0.38, 0.1, v); p.archivolte(w, i, 0.12, pied=0.6, dessous=False)
        for z, b in ((24.4, LARMIER), (34.3, CORNICHE)): self.anneau(M, cx, C, r, z, b, e)
        for i in range(8):
            q = a + i * math.pi / 4; x, y = cx + r * math.cos(q), C + r * math.sin(q)
            if x > cx + 2.0: continue
            M.prisme(x, y, 0.3, 0.24, 19.6, 33.2, 6, e); self.gargouille(M, cx + (r + 0.2) * math.cos(q), C + (r + 0.2) * math.sin(q), 34.45, math.cos(q), math.sin(q), 1.15, e)
        for p in self.tour(M, cx, C, r + 0.3, 34.75, 36.4, 8, e, a): self.garde(M, p.P(0, 0)[:2], p.P(p.L, 0)[:2], 36.4, 1.9, 'bal-t', e)
        self.anneau(M, cx, C, r + 0.3, 36.1, LARMIER, e)
        # les deux petites portes qui le lient à l'église et à la mairie
        for g, k, m in ((C - h - 0.95, -0.5, 'mur-e'), (18.7, C + h + 0.95, 'mur-m')):
            p = Pan(M, (43.6, g), (43.6, k), m); t = brise(p.L / 2, 1.35, 0.0, 3.4, 1.6); p.mur(0, 6.3, [t]); p.creux(t, 0.8, 0.0, piece='ebras'); s, z = p.archivolte(t, 0.3, 0.14, pointe=0.8, pied=0.3); self.fleuron(M, 43.5, g - s, z - 0.1, 0.8); self.suivre(M, [(43.6, g), (43.6, k)], 6.1, CORNICHE, m); self.garde(M, (43.5, g), (43.5, k), 6.52, 0.95, 'bal-g', m)
        self.arret((45.35, 3.7), (45.35, 15.3), 9.5, 38.0)

    @staticmethod
    def contrefort(M, x, y, w, d, z0, z1, dx, dy, piece):
        """Contrefort en saillie `d` vers (dx, dy), son glacis de 45 cm."""
        if dx: M.bloc(x - d, y - w / 2, x, y + w / 2, z0, z1 - 0.45, piece, 'sno'); P = lambda s, q, z: (x - s, y + q * w / 2, z); n = (-1, 0, 0.7)
        else: a, b = sorted((y, y + dy * d)); M.bloc(x - w / 2, a, x + w / 2, b, z0, z1 - 0.45, piece, 'on' if dy > 0 else 'os'); P = lambda s, q, z: (x + q * w / 2, y + dy * s, z); n = (0, dy, 0.7)
        q = math.hypot(1, 0.7); M.face([P(d, -1, z1 - 0.45), P(d, 1, z1 - 0.45), P(d - 0.2, 1, z1), P(d - 0.2, -1, z1)], tuple(v / q for v in n), piece, [(0, 0), (0.12, 0), (0.12, 0.08), (0, 0.08)])
        for s in (-1, 1): M.face([P(0, s, z1 - 0.45), P(d, s, z1 - 0.45), P(d - 0.2, s, z1), P(0, s, z1)], (0, s, 0) if dx else (s, 0, 0), piece, [(0, 0), (0.1, 0), (0.08, 0.07), (0, 0.07)])

    # ------------------------------------------------------------ l'ancienne mairie du 1er
    def mairie(self, M):
        """Elle répond à l'église : porche, rose, pignon entre deux tours, mais en arcs ronds, pilastres et frises Renaissance."""
        e, C, u, m = 'mur-m', MA, 42.6, 11.5; a, b = C + m, C - m; f = Pan(M, (u, a), (u, b), e)
        T = [rond(m, 2.0, 0.0, 8.1), *(rond(m + s * 5.1, 1.6, 0.0, 7.6) for s in (-1, 1))]; B = [rond(m + s * 9.2, 1.3, 0.0, 5.1, 10) for s in (-1, 1)]; J = [rond(m + s * 9.2 + q * 0.62, 0.45, 8.3, 9.75, 6) for s in (-1, 1) for q in (-1, 1)]
        f.mur(0, 11.0, T, 4.3, 2 * m - 4.3); f.mur(0, 7.0, B[:1], 0, 4.3); f.mur(0, 7.0, B[1:], 2 * m - 4.3); f.mur(7.0, 11.0, J[:2], 0, 4.3); f.mur(7.0, 11.0, J[2:], 2 * m - 4.3)
        for t in T: f.creux(t, 0.9, 0.0, piece='arc-m'); f.archivolte(t, 0.45, 0.16, 'arc-m'); self.clef(M, u, a - t['c'], max(p[1] for p in t['haut']), e)
        for t in B: f.creux(t, 0.8, 0.1, 'fond-m', piece='arc-m', st=(0.12, 0, 0.88, 0.93)); f.archivolte(t, 0.35, 0.14, 'arc-m'); self.clef(M, u, a - t['c'], 6.4, e); self.fronton_bas(M, f, t['c'], 7.05, 3.3)
        for t in J: f.creux(t, 0.35, 0.05, 'vit-h', piece='arc-m', st=(0, 0.3, 1, 1)); f.archivolte(t, 0.16, 0.08, 'arc-m', dessous=False)
        for v, w in ((2.75, 1.0), (7.25, 0.9), (11.0, 0.95)):
            for s in (-1, 1): y = C + s * v; M.bloc(u - 0.42, y - w / 2 - 0.08, u, y + w / 2 + 0.08, 0, 1.0, e, 'snoh'); M.bloc(u - 0.3, y - w / 2, u, y + w / 2, 1.0, 11.0, e, 'sno', nb={'o': (1, 'pil-m')}); f.ombre(m - s * v - w / 2, 1.0, 11.0, 0.3)
        # la loge derrière les trois arches
        x0, x1, y0, y1 = u + 0.9, 45.9, C - 6.9, C + 6.9; p = Pan(M, (x1, y1), (x1, y0), e); p.rect(0, 13.8, 0, 10.6, 0.0, '-creux')
        for q, w in ((0.0, 2.0), (5.1, 1.7), (-5.1, 1.7)): p.image(6.9 + q - w, 6.9 + q + w, 0, 9.6, 'fond-m', 0.06, '-creux')
        for g, h in (((x0, y1), (x1, y1)), ((x1, y0), (x0, y0))): Pan(M, g, h, e).mur(0, 10.6, ou='-creux')
        for g, h in ((y0, C - 2.6), (C - 2.6, C + 2.6), (C + 2.6, y1)): M.face([(x0, g, 10.5), (x1, g, 10.5), (x1, h, 10.5), (x0, h, 10.5)], (0, 0, -1), 'voute', [(0, 0), (0, 1), (1, 1), (1, 0)], '-creux')
        # entablement et parapet
        tour = [(45.0, a), (u, a), (u, b), (45.0, b)]; Pan(M, *tour[:2], e).mur(0, 11.0); Pan(M, *tour[2:], e).mur(0, 11.0); k = 0.34; q = [(45.0, a + k), (u - k, a + k), (u - k, b - k), (45.0, b - k)]
        for g, h in zip(q, q[1:]): p = Pan(M, g, h, e); n = max(1, round(p.L / 6)); [p.image(p.L * i / n, p.L * (i + 1) / n, 11.1, 12.15, 'fri-m', 0.0, st=(0, 0, min(1, p.L / n / 6), 1)) for i in range(n)]; M.face([p.P(0, 11.1), p.P(p.L, 11.1), p.P(p.L, 11.1, -k), p.P(0, 11.1, -k)], (0, 0, -1), e, [(0, 0), (1, 0), (1, 0.05), (0, 0.05)])
        self.moulure(M, q, 12.15, BANDEAU); q = [(45.0, a + 0.45), (u - 0.45, a + 0.45), (u - 0.45, b - 0.45), (45.0, b - 0.45)]; [self.garde(M, g, h, 12.8, 1.3, 'bal-r', e, 0.5) for g, h in zip(q, q[1:])]
        # le corps du milieu : grande rose sous sa galerie, deux tours carrées, pignon à œil rond et figure
        x, w = 44.9, 3.75; g = Pan(M, (x, C + w), (x, C - w), e); r = oeil(w, 1.95, 16.2, 12); g.mur(11.0, 19.0, [r]); g.creux(r, 0.45, 0.12, 'rose-m'); g.archivolte(r, 0.5, 0.2, 'arc-m', ferme=True); self.suivre(M, [(x, C + w), (x, C - w)], 18.8, CORNICHE, e); self.garde(M, (x - 0.2, C + w), (x - 0.2, C - w), 19.25, 1.05, 'bal-r', e)
        g = Pan(M, (x + 0.5, C + w), (x + 0.5, C - w), e); A = [(0.0, 19.6), (w, 26.8), (2 * w, 19.6)]; r = oeil(w, 0.78, 22.6, 8); g.mur(19.0, A, [r]); g.creux(r, 0.35, 0.06, 'rose-m'); g.archivolte(r, 0.28, 0.12, 'arc-m', ferme=True, dessous=False); g.rampants(A, 0.5); self.figure(M, x + 0.4, C, 26.9, 2.5, piece=e)
        for s in (-1, 1):
            c0, c1 = sorted((C + s * w, C + s * (w + 2.5))); q = [(x + 3.0, c1), (x - 0.35, c1), (x - 0.35, c0), (x + 3.0, c0)]; k = 0.2
            for i, (g, h) in enumerate(zip(q, q[1:])):
                p = Pan(M, g, h, e); t = [rond(p.L / 2, 0.42, 14.4, 16.6, 6)] if i == 1 else []; p.mur(11.0, 20.9, t); [(p.creux(v, 0.35, 0.05, 'vit-h', piece='arc-m'), p.archivolte(v, 0.18, 0.08, 'arc-m', dessous=False)) for v in t]
                if i == 1: p.image(0.3, p.L - 0.3, 18.0, 18.7, 'tymp-m', 0.06)
            self.suivre(M, q, 17.3, LARMIER, e); self.suivre(M, q, 20.7, CORNICHE, e); q = [(q[0][0], q[0][1] + k), (q[1][0] - k, q[1][1] + k), (q[2][0] - k, q[2][1] - k), (q[3][0], q[3][1] - k)]; [self.garde(M, g, h, 21.15, 1.1, 'bal-r', e) for g, h in zip(q, q[1:])]
        M.bloc(45.4, C - 6.2, 84.0, C + 6.2, 12.0, 20.0, e, 'sn'); M.toit(45.8, C - 4.0, 84.0, C + 4.0, 19.6, 6.9)
        # les ailes : fenêtres en creux, cintrées en bas, bandeaux, corniche, comble d'ardoise
        for y1, y0, n in ((66.0, C + 6.2, 6), (C - 6.2, 18.7, 4)):
            p = Pan(M, (45.0, y1), (45.0, y0), e); w = p.L / n; bas = [i for i in range(n) if not (28.6 < y1 - w * (i + 0.5) < 50.4)]; c = lambda i: w * (i + 0.5); K = [rond(c(i), 0.85, 0.5, 3.4, 8) for i in bas]; F = [droit(c(i), 0.68, 6.2, 9.4) for i in bas] + [droit(c(i), 0.68, 10.6 if i in bas else 13.4, 13.4 if i in bas else 15.6) for i in range(n)]
            p.mur(0, 5.3, K, 0, w * len(bas), '') if y1 > C else p.mur(0, 5.3, K, p.L - w * len(bas), ou=''); q = (0, w * len(bas)) if y1 > C else (p.L - w * len(bas), p.L); p.mur(5.3, 16.4, [t for t in F if q[0] < t['c'] < q[1]], *q, ''); p.poly([(14.0, 0), (15.0, 0), (15.0, 12.2), (14.0, 11.6)], 0.03, '-dos') if y1 > C else None; r = (q[1], p.L) if y1 > C else (0, q[0]); p.mur(11.0, 16.4, [t for t in F if not q[0] < t['c'] < q[1]], *r, '')
            for t in K + F: p.creux(t, 0.35, 0.0, 'vit-h' if t in F else 'vit-s', piece='arc-m'); p.archivolte(t, 0.2, 0.09, 'arc-m', pied=0.0 if t in K else t['haut'][0][1] - t['z'], dessous=t in K)
            g, h = p.P(q[0], 0)[:2], p.P(q[1], 0)[:2]; self.suivre(M, [g, h], 4.95, LARMIER, e); self.moulure(M, [p.a, p.P(p.L, 0)[:2]], 16.3, BANDEAU); M.toit(44.8, y0, 84.0, y1, 16.9, 5.0); M.pignon((45.3, y1), (45.3, y0), 16.9, 4.9, 'toit')
        M.mur((45.0, 18.7), (84.0, 18.7), 0, 16.4, 'baie-m', nb=8); M.mur((84.0, 66.0), (45.0, 66.0), 0, 16.4, 'baie-m', nb=8)
        self.arret((64.5, 18.7), (64.5, 66.0), 39.0, 16.9); self.arret((43.8, b), (43.8, a), 2.4, 14.1)

    @staticmethod
    def clef(M, u, y, z, piece): M.bloc(u - 0.3, y - 0.2, u, y + 0.2, z - 0.1, z + 0.6, piece, 'snob')

    @staticmethod
    def fronton_bas(M, p, c, z, l):
        """Petit fronton sculpté sur l'arche des pavillons."""
        h, e = 0.95, 0.3; p.rect(c - l / 2, c + l / 2, z, z + 0.16, e); M.face([p.P(c - l / 2, z, 0), p.P(c + l / 2, z, 0), p.P(c + l / 2, z, e), p.P(c - l / 2, z, e)], (0, 0, -1), p.piece, [(0, 0), (0.4, 0), (0.4, 0.05), (0, 0.05)])
        M.face([p.P(c - l / 2, z + 0.16, e - 0.08), p.P(c + l / 2, z + 0.16, e - 0.08), p.P(c, z + 0.16 + h, e - 0.08)], (*p.n, 0.0), 'tymp-m', [(0, 0.05), (1, 0.05), (0.5, 0.98)])
        for s in (-1, 1): q = math.hypot(l / 2, h); M.face([p.P(c + s * l / 2, z + 0.16, 0), p.P(c, z + 0.16 + h, 0), p.P(c, z + 0.16 + h, e), p.P(c + s * l / 2, z + 0.16, e)], p.vers(s * h, 0, l / 2), p.piece, [(0, 0), (0.2, 0), (0.2, 0.05), (0, 0.05)])
