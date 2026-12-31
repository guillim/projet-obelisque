"""Façades monumentales d'un lieu à gare (T388) : pierre appareillée de l'atlas, baies renfoncées à verrière, archivoltes, pilastres, corniches,
balustrades, pavillons à comble d'ardoise et à horloge ; front néoclassique ; bouche d'un passage couvert. Les pièces peintes prennent la
place des tons 3 et 4 de maisons.py (même mémoire) : les `fronts` d'un tel lieu n'emploient que les tons 0 à 2."""
import math

import numpy as np

import facades as FC
import gare as GA
import maisons as MA
import vitrage as VT
import zones_royale_facades as A
from repere import Repere
from zones_outils import VERS_SOLEIL, Maille, lin

CLAIR, PIERRE, OMBRE, SOCLE = (232, 224, 206), (221, 214, 199), (120, 112, 98), (188, 180, 164)
Z0, H = MA.Z_TON + 3 * MA.H_TON, 3.0
PORTE, VERRIERE, BAIE, CANNELE, BALUSTRE, DENTS = (0, 3.0), (3.0, 6.0), (6.0, 7.8), (8.0, 8.8), (9.0, 15.0), (9.0, 15.0)   # u des pièces, de Z0 à Z0 + 3
CADRANS = [(15.88 + 1.42 * (k % 5), Z0 + 0.75 + 1.46 * (k // 5), 1.36) for k in range(10)]   # T453 : dix cadrans (centre, côté), et un verre nu
GLACE = (22.65, Z0 + 1.5)                       # le verre de l'ancien dôme : plus lu depuis T581, gardé parce que l'atlas doit rester celui du paquet `haussmann` (t402-raccord)
FACE = (3.5, 2.9, 2.2)                          # le relief est à facettes : sa normale vraie tourne le dos au soleil, son gain rejoint la pierre du mur


class Monuments(MA.Maisons):
    CADRANS = [(u, v, l) for u, v, l in CADRANS]

    def __init__(self, *a):
        super().__init__(*a); self.VT = VT.Vitrages(); self.loin = {k: Maille(self.soleil.attrs, self.soleil.fixes) for k in ('soleil', 'dos', 'ombre')}

    def lisse(self, pts, normales, uv):
        """Une face de l'atlas à normales données (verre bombé, cadran), au soleil ou non selon la première."""
        n = normales[0]; m = self.soleil if sum(a * b for a, b in zip(n, VERS_SOLEIL)) > 0.02 else self.dos; k = m.n(); m.face(pts, n, uv=[(u / MA.AL, v / MA.AH) for u, v in uv])
        for i, q in enumerate(normales): m.a['normal'][(k + i) * 3:(k + i) * 3 + 3] = [q[0], q[2], -q[1]]

    def cadran_neuf(self, pts, n, uv): self.lisse(pts, [n] * len(pts), uv)


    def cadrans(self, T):
        """T453 : cadrans clairs sans marque, à chiffres, à traits romains ou à points, chacun à son heure ; et un carré de verre nu."""
        from PIL import ImageFont
        a = (GLACE[0] - 0.35, Z0); T.R(*a, a[0] + 0.7, Z0 + H, (150, 172, 178), T.VERRE)
        for k, (u, v, l) in enumerate(CADRANS):
            fond = [(238, 236, 226), (232, 226, 206), (240, 240, 236), (222, 208, 170)][k % 4]; T.R(u - l / 2, v - l / 2, u + l / 2, v + l / 2, fond, (0, 90, 40)); r = l * 0.42; f = ImageFont.load_default(9)
            for i in range(12):
                b = math.pi / 6 * i; x, y = math.sin(b), math.cos(b)
                if k % 3 == 0: T.d.text((T.X(u + x * r * 0.84), T.Z(v + y * r * 0.84)), str(i or 12), fill=(26, 24, 24), font=f, anchor='mm')
                else: T.trait(u + x * r * (0.68 if k % 3 == 1 else 0.84), v + y * r * (0.68 if k % 3 == 1 else 0.84), u + x * r * 0.97, v + y * r * 0.97, (26, 24, 24), 3 if i % 3 == 0 else 2)
            for b, q, e in ((k * 2.2 + 0.7, 0.52, 3), (k * 1.37 + 2.0, 0.8, 2)): T.trait(u - math.sin(b) * r * 0.14, v - math.cos(b) * r * 0.14, u + math.sin(b) * r * q, v + math.cos(b) * r * q, (18, 16, 18), e)

    def pieces(self, T):
        """Verrières et portes en plein cintre, dessinées dans leur boîte : le haut de l'arc touche le haut de la pièce."""
        for (a, b), genre in ((PORTE, 0), (VERRIERE, 1), (BAIE, 2)):
            l = b - a; m = (a + b) / 2; T.R(a, Z0, b, Z0 + H, (58, 70, 66), T.MAT); n = 4 if genre < 2 else 2; zi = Z0 + (1.75 if genre == 0 else 1.62 if genre == 1 else 1.5)
            for k in range(n):                                                    # vantaux, vitres claires d'une salle éclairée en bas
                xa, xb = a + 0.09 + k * (l - 0.1) / n, a + (k + 1) * (l - 0.1) / n
                if genre == 0:
                    T.R(xa, Z0 + 0.3, xb, zi - 0.1, (74, 60, 44), A.VITRINE)
                    for j, (c, e) in enumerate((((104, 84, 58), 0.4), ((150, 120, 78), 0.62), ((196, 160, 104), 0.84))): T.R(xa, Z0 + 0.3 + (zi - Z0 - 0.4) * e, xb, zi - 0.1, c, A.VITRINE)
                    T.R(xa + 0.12, Z0 + 0.3, xa + 0.3, Z0 + 0.9, (48, 42, 38), A.VITRINE); T.R(xa + 0.34, zi - 0.32, xa + 0.5, zi - 0.22, (250, 232, 190), A.VITRINE); T.trait(xa, Z0 + 0.5, xb, zi - 0.2, (170, 168, 158), 1); T.R(xa, Z0 + 0.92, xb, Z0 + 0.96, (58, 70, 66), T.MAT)
                    T.R(xb - 0.09, Z0 + 0.7, xb - 0.05, Z0 + 1.1, (206, 178, 116), T.MAT)
                else:
                    for j in range(3): z = Z0 + 0.08 + j * (zi - Z0 - 0.1) / 3; A._vitre(T, xa, z, xb, z + (zi - Z0 - 0.1) / 3 - 0.05, [(96, 112, 122), (120, 134, 140), (84, 98, 108)][(k + j) % 3])
            for k in range(3 * n):                                                # l'imposte en éventail
                f = lambda t, r: (m + r * l / 2 * math.cos(t), zi + r * (Z0 + H - zi) * math.sin(t)); t0, t1 = math.pi * (k + 0.1) / (3 * n), math.pi * (k + 0.9) / (3 * n)
                for r0, r1 in ((0.1, 0.5), (0.55, 0.93)): T.poly([f(t0, r0), f(t1, r0), f(t1, r1), f(t0, r1)], [(150, 158, 156), (112, 126, 132), (176, 166, 140)][(k * 5 + genre) % 3] if genre else [(150, 128, 92), (176, 146, 98), (128, 122, 108)][(k * 5) % 3], A.VITRINE if genre == 0 else None)
            T.ombre(a, Z0 + H - 0.45, b, Z0 + H, 0.75, 0.45); T.ombre(a, Z0, a + 0.22, Z0 + H, 0.62)
        self.cadrans(T); a, b = CANNELE; T.appareil(a, Z0, b, Z0 + H, CLAIR, 1.0, (2.0, 2.1), 0.01, 0.95)
        for k in range(5): x = a + 0.09 + k * 0.14; T.ombre(x, Z0 + 0.2, x + 0.05, Z0 + 2.75, 0.68); T.R(x + 0.05, Z0 + 0.2, x + 0.07, Z0 + 2.75, (242, 236, 220), T.PIERRE)
        a, b = BALUSTRE; T.R(a, Z0, b, Z0 + 1.0, (92, 90, 84), T.PIERRE); T.R(a, Z0, b, Z0 + 0.16, CLAIR, T.PIERRE); T.R(a, Z0 + 0.8, b, Z0 + 1.0, CLAIR, T.PIERRE); T.ombre(a, Z0 + 0.7, b, Z0 + 0.8, 0.7)
        for k in range(20): x = a + 0.15 + k * 0.3; T.poly([(x - 0.05, Z0 + 0.16), (x - 0.1, Z0 + 0.36), (x - 0.035, Z0 + 0.66), (x - 0.08, Z0 + 0.8), (x + 0.08, Z0 + 0.8), (x + 0.035, Z0 + 0.66), (x + 0.1, Z0 + 0.36), (x + 0.05, Z0 + 0.16)], CLAIR, T.PIERRE)
        T.R(a, Z0 + 1.2, b, Z0 + 2.0, PIERRE, T.PIERRE)
        for k in range(20): x = a + k * 0.3; T.R(x, Z0 + 1.55, x + 0.17, Z0 + 1.85, CLAIR, T.PIERRE); T.ombre(x + 0.17, Z0 + 1.5, x + 0.3, Z0 + 1.85, 0.6)
        T.ombre(a, Z0 + 1.2, b, Z0 + 1.45, 0.96, 0.8); T.ombre(a, Z0 + 1.85, b, Z0 + 2.0, 0.6)


class Rasant(Repere):
    """Repère dont les façades (vers -y) sont tournées de 40° vers le soleil : la gare regarde au sud-sud-est, le soleil du jeu la prend de
    biais par derrière. Elle serait tout entière dans l'ombre ; il l'éclaire ici en rasant, les joues tournées au soleil plus que les faces."""
    ANGLE = math.radians(-40)

    def nor(self, x, y): c, s = math.cos(self.ANGLE), math.sin(self.ANGLE); return self.v(x * c - y * s, x * s + y * c)

    def plan(self, pts, c, vers=None, k=1.0):
        a, b, d = pts[:3]; u, v = [b[i] - a[i] for i in range(3)], [d[i] - a[i] for i in range(3)]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; l = math.sqrt(sum(q * q for q in n)) or 1.0; n = [q / l for q in n]
        if vers is not None and sum(p * q for p, q in zip(n, vers)) < 0: n = [-q for q in n]
        x, y = self.nor(n[0], n[1]) if n[1] < -0.3 else self.v(n[0], n[1]); e = [(*self.p(q[0], q[1]), q[2]) for q in pts]
        g = FACE if n[1] < -0.3 else (1, 1, 1) if x * VERS_SOLEIL[0] + y * VERS_SOLEIL[1] + n[2] * VERS_SOLEIL[2] > 0.02 else FC.RENVOI
        self.cible.face(e, (*self.v(n[0], n[1]), n[2]), color=[[q * k * w for q, w in zip(lin(c), g)]] * len(e))


class Dessin:
    """Une façade vers -y dans un repère `R` : pans de pierre, baies, ordres. `d` : profondeur, négative en avant."""
    def __init__(self, FA, R, ton=1):
        self.FA, self.R, self.rasant = FA, R, isinstance(R, Rasant); FA.fronts = getattr(FA, 'fronts', 0) + 1; v = MA.Z_TON + ton * MA.H_TON; self.mur, self.sombre, self.refend = (v + 0.02, v + MA.H_CLAIR), (v + 1.27, v + 1.48), (MA.Z_REFEND, MA.Z_REFEND + MA.H_REFEND * 0.98)
        self.n = (*(R.nor(0, -1) if self.rasant else R.v(0, -1)), 0); self.soleil = self.rasant or self.n[0] * VERS_SOLEIL[0] + self.n[1] * VERS_SOLEIL[1] > 0.02
        self.porte = self.soleil and not self.rasant and self.n[0] * VERS_SOLEIL[0] + self.n[1] * VERS_SOLEIL[1] > 0.3   # T442 : frôlée par le soleil, une face ne prend pas d'ombre portée (des triangles bruns montaient entre les arcades de l'hôtel)

    def face(self, pts, uv, d=0.0, ombre=None):
        FA, R = self.FA, self.R; w = [(*R.p(s, d), z) for s, z in pts]; m = FA.soleil if self.soleil else FA.dos
        if self.porte:
            c = [sum(q[i] for q in w) / len(w) + self.n[i] * (0.06 + max(d, 0)) for i in range(3)]; m = FA.ombre if (bool(FA.O.a_l_ombre(*c)) if ombre is None else ombre) else m
        m.face(w, self.n, uv=[(u / MA.AL, v / MA.AH) for u, v in uv])

    def piece(self, x0, x1, z0, z1, q, d=0.0, v=(0.0, 3.0), ombre=None): self.face([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], [(q[0] + 0.03, Z0 + v[0] + 0.03), (q[1] - 0.03, Z0 + v[0] + 0.03), (q[1] - 0.03, Z0 + v[1] - 0.03), (q[0] + 0.03, Z0 + v[1] - 0.03)], d, ombre)

    def suite(self, x0, x1, z0, z1, q, d, v):
        """Une pièce répétée le long du mur (balustres, denticules), à l'échelle."""
        n = max(1, round((x1 - x0) / (q[1] - q[0]))); [self.piece(x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n, z0, z1, q, d, v) for i in range(n)]

    def pan(self, x0, x1, z0, z1, v=None, d=0.0, rang=2.4):
        if x1 - x0 < 0.02 or z1 - z0 < 0.02: return
        v = v or self.mur; n = max(1, round((z1 - z0) / rang)); R, O = self.R, self.FA.O
        for i in range(n):
            a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; q = [(x0, v[0]), (x1, v[0]), (x1, v[1]), (x0, v[1])]; p = [(x0, a), (x1, a), (x1, b), (x0, b)]
            if not self.porte: self.face(p, q, d); continue
            S, Z = np.meshgrid(np.linspace(x0 + 0.05, x1 - 0.05, 4), np.linspace(a + 0.05, b - 0.05, 4)); X, Y = R.p(S, d + 0.0 * S); o = O.a_l_ombre(X + self.n[0] * 0.06, Y + self.n[1] * 0.06, Z)
            if o.all() or not o.any(): self.face(p, q, d, bool(o.all()))
            else: self.FA.M.soleil, self.FA.M.ombre = self.FA.soleil, self.FA.ombre; self.FA.M.mur(*R.p(x0, d), *R.p(x1, d), self.n[0], self.n[1], b, u0=x0, z0=a, v0=v[0] / MA.AH, v1=v[1] / MA.AH)

    def baie(self, m, l, seuil, haut, q, creux=0.45, rond=True, d=0.0, z0=0.0, z1=0.0, mur=None, cadre=0.24, n=6, v=(0.0, 3.0), cle=True):
        """Baie de `l` m centrée en `m`, de `seuil` à `haut` ; le mur de `z0` à `z1` au-dessus et au-dessous sur sa largeur."""
        R = self.R; r = l / 2; a, b = m - r, m + r; zs = haut - r if rond else haut; self.pan(a, b, z0, seuil, mur, d); C = [(m - r * math.cos(math.pi * k / n), zs + r * math.sin(math.pi * k / n)) for k in range(n + 1)] if rond else [(a, haut), (b, haut)]; w = mur or self.mur
        if rond:
            for (s, y), (t, z) in zip(C, C[1:]): V = lambda q_: w[0] + (w[1] - w[0]) * (q_ - zs) / (z1 - zs); self.face([(s, y), (t, z), (t, z1), (s, z1)], [(s, V(y)), (t, V(z)), (t, w[1]), (s, w[1])], d)
        else: self.pan(a, b, haut, z1, mur, d)
        Q = [(a, seuil)] + C + [(b, seuil)] if rond else [(a, seuil), (a, haut), (b, haut), (b, seuil)]
        if isinstance(q, VT.Piece):                                              # T453 : la baie est percée, sa vitre reflète ; la pièce peinte ne sert plus qu'au lieu voisin
            FA = self.FA; FA.VT.vitre(self, q, Q, m, l, seuil, haut, d + creux); garde = FA.soleil, FA.dos, FA.ombre; FA.soleil, FA.dos, FA.ombre = (FA.loin[k] for k in ('soleil', 'dos', 'ombre')); q = q.loin
            self.face(Q, [(q[0] + 0.03 + (q[1] - q[0] - 0.06) * (s - a) / l, Z0 + 0.03 + 2.94 * (z - seuil) / (haut - seuil)) for s, z in Q], d + creux); FA.soleil, FA.dos, FA.ombre = garde
        elif q: self.face(Q, [(q[0] + 0.03 + (q[1] - q[0] - 0.06) * (s - a) / l, Z0 + v[0] + 0.03 + (v[1] - v[0] - 0.06) * (z - seuil) / (haut - seuil)) for s, z in Q], d + creux)
        if not creux: return                                                     # T557 : étage haut, la croisée sculptée de l'atlas à fleur de mur
        for (s, y), (t, z) in zip(Q, Q[1:]):
            R.plan([(s, d, y), (t, d, z), (t, d + creux, z), (s, d + creux, y)], PIERRE, (m - (s + t) / 2, 0, (seuil + haut) / 2 - (y + z) / 2), 0.9)
            if cadre: g = lambda x, h: (m + (x - m) * (1 + cadre / r), h if h <= zs + 1e-6 and rond else zs + (h - zs) * (1 + cadre / r) if rond else h + (cadre if h > seuil else 0)); (s2, y2), (t2, z2) = g(s, y), g(t, z); R.plan([(s, d - 0.08, y), (t, d - 0.08, z), (t2, d - 0.08, z2), (s2, d - 0.08, y2)], CLAIR, (0, -1, 0))
        if seuil > z0 + 0.05: R.bloc(a - 0.2, d - 0.18, b + 0.2, d + creux, seuil - 0.16, seuil, CLAIR, 's' if seuil > 5.0 else 'hs')      # le dessus d'un appui haut ne se voit pas de la rue
        if rond and cle: R.bloc(m - 0.2, d - 0.2, m + 0.2, d, haut - 0.05, haut + 0.55, CLAIR, 'soe')

    def trame(self, x0, x1, nb, z0, z1, d=0.0, mur=None, **b):
        """`nb` travées égales, une baie au milieu de chacune."""
        p = (x1 - x0) / nb; x = x0; q = b.pop('q')
        for i in range(nb): b['q'] = q(i) if callable(q) else q; m = x0 + (i + 0.5) * p; self.pan(x, m - b['l'] / 2, z0, z1, mur, d); self.baie(m, d=d, z0=z0, z1=z1, mur=mur, **b); x = m + b['l'] / 2
        self.pan(x, x1, z0, z1, mur, d)

    def corniche(self, x0, x1, z, h, e, d=0.0, dents=False):
        """Bandeau saillant, son ombre peinte dessous, ses denticules."""
        self.R.bloc(x0 - e * 0.5, d - e, x1 + e * 0.5, d + 0.05, z, z + h, CLAIR, 'hbsoe' if z < 5 else 'bsoe'); self.pan(x0, x1, z - 0.35, z, self.sombre, d - 0.03)
        if dents: self.suite(x0, x1, z - 0.8, z, DENTS, d - 0.12, (1.2, 2.0))

    def pilastre(self, x, l, z0, z1, d=0.0, e=0.24):
        self.piece(x - l / 2, x + l / 2, z0 + 0.35, z1 - 0.5, CANNELE, d - e); [self.R.plan([(s, d - e, z0), (s, d, z0), (s, d, z1), (s, d - e, z1)], PIERRE, (sg, 0, 0)) for s, sg in ((x - l / 2, -1), (x + l / 2, 1))]
        for a, b in ((z0, z0 + 0.35), (z1 - 0.5, z1)): self.R.bloc(x - l / 2 - 0.09, d - e - 0.09, x + l / 2 + 0.09, d, a, b, CLAIR, 'hbsoe')

    def balustrade(self, x0, x1, z, nb, d):
        self.suite(x0, x1, z, z + 1.0, BALUSTRE, d, (0.0, 1.0)); self.R.plan([(x0, d, z + 1.0), (x1, d, z + 1.0), (x1, d + 0.35, z + 1.0), (x0, d + 0.35, z + 1.0)], CLAIR, (0, 0, 1))
        for i in range(nb + 1): x = x0 + (x1 - x0) * i / nb; self.R.bloc(x - 0.32, d - 0.08, x + 0.32, d + 0.4, z, z + 1.12, CLAIR, 'hsoe')

    def medaillon(self, x, z, r, d):
        """Médaillon rond : anneau saillant, fond creusé, un bouton de pierre ; aucune figure."""
        for q, e, c in ((r, 0.1, CLAIR), (r * 0.76, 0.12, OMBRE), (r * 0.68, 0.14, PIERRE), (r * 0.3, 0.2, CLAIR)): self.R.plan([(x + q * math.cos(math.pi * k / 6), d - e, z + q * math.sin(math.pi * k / 6)) for k in range(12)], c, (0, -1, 0))

    def ardoise(self, a, b, z, a2, b2, d2, h, d=0.0):
        """Pan de comble de (a, b) à (a2, b2), reculé de `d2`, haut de `h`."""
        zu, l = A.Z_ZINC, b - a; self.FA.soleil.face([(*self.R.p(a, d), z), (*self.R.p(b, d), z), (*self.R.p(b2, d2), z + h), (*self.R.p(a2, d2), z + h)], (self.n[0] * 0.8, self.n[1] * 0.8, 0.6), uv=[(0, zu / MA.AH), (l / MA.AL, zu / MA.AH), ((l - 2) / MA.AL, (zu + A.H_ZINC) / MA.AH), (2 / MA.AL, (zu + A.H_ZINC) / MA.AH)])


def croisee(k, garde=False): return (k * MA.L_CROISEE, (k + 1) * MA.L_CROISEE), ((MA.Z_GARDE if garde else MA.Z_CROISEE) - Z0, (MA.Z_GARDE if garde else MA.Z_CROISEE) + 2.0 - Z0)


def pavillon(D, x0, x1, H_, nb=9, prof=16.0):
    """Pavillon : arcades à refends, étage noble à frontons, attique, comble brisé à lucarnes, corps de l'horloge."""
    R = D.R; p, m = (x1 - x0) / nb, (x0 + x1) / 2; X = [x0 + i * p for i in range(nb + 1)]
    D.trame(x0, x1, nb, 0, 6.5, mur=D.refend, l=3.1, seuil=0.0, haut=5.5, q=lambda i: VT.HALL if 2 <= i <= 6 else VT.FERMEE, creux=0.5); D.corniche(x0, x1, 6.5, 0.5, 0.4)
    for (za, zb, s, h, l, front) in ((7.0, 13.2, 8.1, 12.0, 1.9, True), (13.2, 18.4, 14.2, 17.4, 1.7, False), (18.4, H_ - 1.0, 19.3, 21.8, 1.6, False)):
        for i in range(nb):
            c = X[i] + p / 2; q, v = croisee((i * 5 + int(za)) % 16, za > 13); D.pan(X[i], c - l / 2, za, zb); D.pan(c + l / 2, X[i + 1], za, zb); D.baie(c, l, s, h, q, 0.42, False, z0=za, z1=zb, v=v, cadre=0.22 if za < 18 else 0)
            if front:
                R.bloc(c - l / 2 - 0.45, -0.32, c + l / 2 + 0.45, 0, h + 0.3, h + 0.5, CLAIR, 'hbsoe'); D.piece(c - l / 2 - 0.3, c + l / 2 + 0.3, za + 0.05, za + 1.05, (BALUSTRE[0], BALUSTRE[0] + 2.4), -0.3, (0.0, 1.0)); R.plan([(c - l / 2 - 0.3, -0.3, za + 1.05), (c + l / 2 + 0.3, -0.3, za + 1.05), (c + l / 2 + 0.3, 0, za + 1.05), (c - l / 2 - 0.3, 0, za + 1.05)], CLAIR, (0, 0, 1))
                if i % 2 == 0: R.plan([(c - l / 2 - 0.45, -0.3, h + 0.5), (c + l / 2 + 0.45, -0.3, h + 0.5), (c, -0.3, h + 1.05)], CLAIR, (0, -1, 0))
    for i in range(nb + 1): D.pilastre(min(max(X[i], x0 + 0.5), x1 - 0.5), 0.9, 7.0, H_ - 1.0)
    R.bloc(x0, -0.3, x1, 0, 13.05, 13.3, CLAIR, 'hbs'); D.corniche(x0, x1, H_ - 0.8, 0.8, 0.95, dents=True); D.balustrade(x0, m - 5.0, H_, nb // 2, -0.5); D.balustrade(m + 5.0, x1, H_, nb // 2, -0.5)
    h = 6.6; D.ardoise(x0, x1, H_, x0 + 2.6, x1 - 2.6, 2.6, h, 0.2)
    for x, x2, sg in ((x0, x0 + 2.6, -1), (x1, x1 - 2.6, 1)): R.plan([(x, 0.2, H_), (x, prof, H_), (x2, prof - 2.6, H_ + h), (x2, 2.6, H_ + h)], GA.ARDOISE, (sg, 0, 0.4))
    R.plan([(x0 + 2.6, 2.6, H_ + h), (x1 - 2.6, 2.6, H_ + h), (x1 - 2.6, prof - 2.6, H_ + h), (x0 + 2.6, prof - 2.6, H_ + h)], GA.ZINC, (0, 0, 1)); R.bloc(x0 + 2.4, 2.3, x1 - 2.4, 2.7, H_ + h, H_ + h + 0.4, GA.ZINC, 'hsoe')
    for i in range(nb):
        if i == nb // 2: continue
        x = X[i] + p / 2; q, v = croisee(i * 3 % 16); R.bloc(x - 1.0, 0.35, x + 1.0, 2.4, H_, H_ + 3.4, CLAIR, 'soe'); D.piece(x - 0.6, x + 0.6, H_ + 0.9, H_ + 2.9, q, 0.3, v); R.bloc(x - 1.2, 0.15, x + 1.2, 1.9, H_ + 3.4, H_ + 3.6, CLAIR, 'hbsoe')
        R.plan([(x - 1.2, 0.2, H_ + 3.6), (x + 1.2, 0.2, H_ + 3.6), (x, 0.2, H_ + 4.3)], CLAIR, (0, -1, 0)); [R.plan([(x + s * 1.2, 0.2, H_ + 3.6), (x, 0.2, H_ + 4.3), (x, 2.0, H_ + 4.3), (x + s * 1.2, 1.9, H_ + 3.6)], GA.ZINC, (s * 0.6, 0, 1)) for s in (-1, 1)]
    R.bloc(m - 4.6, -0.7, m + 4.6, 3.4, H_, H_ + 5.8, PIERRE, 'oe'); D.pan(m - 4.6, m + 4.6, H_, H_ + 5.8, None, -0.7); D.corniche(m - 4.6, m + 4.6, H_ + 5.8, 0.45, 0.45, -0.7)
    for s in (-1, 1): D.pilastre(m + s * 3.9, 0.9, H_, H_ + 5.8, -0.7, 0.3)
    R.plan([(m - 5.0, -1.0, H_ + 6.25), (m + 5.0, -1.0, H_ + 6.25), (m, -1.0, H_ + 8.8)], PIERRE, (0, -1, 0))
    for s in (-1, 1): R.plan([(m + s * 5.2, -1.3, H_ + 6.25), (m, -1.3, H_ + 9.0), (m, 3.4, H_ + 9.0), (m + s * 5.2, 3.4, H_ + 6.25)], GA.ZINC, (s * 0.55, 0, 1)); R.plan([(m + s * 5.3, -1.3, H_ + 6.2), (m, -1.3, H_ + 8.95), (m, -1.3, H_ + 8.6), (m + s * 4.6, -1.3, H_ + 6.2)], CLAIR, (0, -1, 0))
    D.medaillon(m, H_ + 7.2, 0.6, -1.0); GA.cadran(R, m, H_ + 2.9, 2.1, -0.75)


def gare(FA, R, v):
    """La façade : `pavillons` [[x0, x1], [x0, x1]] d'est en ouest, `centre` [x0, x1, avancée], hauteurs `haut` et `haut_centre`, `baies` du
    centre ; entre eux un corps de liaison en retrait. Rend les pieds de murs, dans ce repère."""
    D = Dessin(FA, R); H_, h = v['haut'], v['haut_centre']; c0, c1, av = v['centre']; est, ouest = v['pavillons']; nb = v['baies']; p = (c1 - c0) / nb; pieds = [(c0, -av, c1, -av)]
    for a, b in (est, ouest): pavillon(D, a, b, H_); pieds.append((a, 0, b, 0))
    d = -av; D.trame(c0, c1, nb, 0, 6.3, d, D.refend, l=3.5, seuil=0.0, haut=5.55, q=lambda i: VT.HALL if 4 <= i <= 10 and i != 7 else VT.FERMEE, creux=0.5); D.corniche(c0, c1, 6.3, 0.6, 0.5, d)
    D.trame(c0, c1, nb, 6.9, 12.4, d, l=3.0, seuil=7.9, haut=11.5, q=VT.VERRIERE, creux=0.5); D.corniche(c0, c1, 12.4, 0.4, 0.35, d); D.trame(c0, c1, nb, 12.8, h - 0.7, d, l=1.9, seuil=13.15, haut=14.95, q=BAIE, creux=0, n=4, cle=False, cadre=0)
    for i in range(nb + 1):
        x = min(max(c0 + i * p, c0 + 0.45), c1 - 0.45); D.pilastre(x, 0.85, 6.9, 12.4, d)
        if i % 2 == 0: D.medaillon(x, 14.0, 0.62, d)
    for i in range(nb): D.piece(c0 + i * p + 0.85, c0 + (i + 1) * p - 0.85, 6.9, 7.85, (BALUSTRE[0], BALUSTRE[0] + 3.3), d - 0.12, (0.0, 1.0))
    D.corniche(c0, c1, h - 0.7, 0.7, 0.8, d, True); D.balustrade(c0, c1, h, nb, d - 0.4)
    R.plan([(c0, -av, h), (c1, -av, h), (c1, 7, h), (c0, 7, h)], GA.ZINC, (0, 0, 1)); R.plan([(c0, 7, h), (c1, 7, h), (c1, 24, h + 6.5), (c0, 24, h + 6.5)], GA.VERRE_CLAIR, (0, -0.4, 1))
    for i in range(nb + 1): x = c0 + i * p; R.plan([(x - 0.12, 7, h + 0.1), (x + 0.12, 7, h + 0.1), (x + 0.12, 24, h + 6.6), (x - 0.12, 24, h + 6.6)], GA.METAL, (0, -0.4, 1))
    for a, b in ((c1, est[0]), (ouest[1], c0)):
        e = v['retrait']; D.trame(a, b, 3, 0, 6.5, e, D.refend, l=3.5, seuil=0.0, haut=5.5, q=VT.FERMEE, creux=0.5); D.corniche(a, b, 6.5, 0.5, 0.35, e); D.trame(a, b, 3, 7.0, 13.0, e, l=2.2, seuil=8.1, haut=12.0, q=VT.VERRIERE); D.trame(a, b, 3, 13.0, h + 1.2, e, l=1.8, seuil=13.6, haut=h, q=BAIE, creux=0, cle=False, cadre=0)
        D.corniche(a, b, h + 1.2, 0.7, 0.7, e, True); D.balustrade(a, b, h + 1.9, 3, e - 0.3); pieds.append((a, e, b, e)); R.plan([(a, e, h + 2), (b, e, h + 2), (b, 20, h + 4), (a, 20, h + 4)], GA.ZINC, (0, -0.1, 1))
    for x, y0, y1, k, sg in ((c0, -av, 7, h, -1), (c1, -av, 7, h, 1), (est[0], 0, 16, H_, -1), (ouest[1], 0, 16, H_, 1)): R.plan([(x, y0, 0), (x, y1, 0), (x, y1, k), (x, y0, k)], PIERRE, (sg, 0, 0))
    # T453 : de loin en près, les reflets des façades d'en face. T731 : à l'est, le panneau dépassait du flanc de 15 m et barrait la rue d'Amsterdam ;
    # il s'arrête 0,8 m avant le flanc et revient le long de lui jusqu'à la façade
    FA.VT.miroir(D, ouest[0] - 22, ouest[1] + 22, 40.0, 0.55, 5.0)
    (fx, fd), bord = v['flancs'][0], lambda d: est[1] - 0.8 + (fx - est[1]) * d / fd
    FA.VT.miroir(D, est[0] - 22, bord(40.0), 40.0, 0.55, 5.0); FA.VT.retour(D, [(bord(d), d) for d in (40.0, 16.0, 6.0, 1.0)], 40.0, 0.55, 5.0)
    FA.VT.miroir(D, c0 - 6, c1 + 6, 17.5, 0.82, 2.0)
    for a, b in (((est[1], 0), v['flancs'][0]), (v['flancs'][1], (ouest[0], 0))):          # les longs côtés, sur les rues qui montent
        S = Repere(FA.P, *R.p(*a), R.rot + math.atan2(b[1] - a[1], b[0] - a[0])); F = Dessin(FA, S); L = math.dist(a, b); k = max(1, round(L / 6.0)); q, w = croisee(4)
        F.trame(0, L, k, 0, 6.5, mur=F.refend, l=2.6, seuil=0.9, haut=5.2, q=VERRIERE); F.corniche(0, L, 6.5, 0.5, 0.3)
        for za, zb, s, t in ((7.0, 13.2, 8.1, 12.0), (13.2, H_ - 0.8, 14.2, 17.4)): F.trame(0, L, k, za, zb, l=1.8, seuil=s, haut=t, q=q, v=w, rond=False, cadre=0)
        F.corniche(0, L, H_ - 0.8, 0.8, 0.8); pieds.append((*a, *b))
    return pieds


def hotel(FA, R, L, H_, k0, prof):
    """Un côté de l'hôtel en îlot : arcades vitrées, entresol, étages à croisées, deux balcons filants, comble d'ardoise à lucarnes."""
    D = Dessin(FA, R, 0); nb = max(3, round(L / 4.6)); p = L / nb; r = 6.0; e = (H_ - 0.8 - r) / 4
    D.trame(0, L, nb, 0, 5.5, l=3.0, seuil=0.0, haut=4.9, q=VT.FERMEE, creux=0.45, cadre=0.0 if k0 % 2 else 0.2, n=5, cle=not k0 % 2); D.corniche(0, L, 5.5, 0.5, 0.35)      # T557 : les deux flancs, sur des rues étroites, sans archivolte
    for k in range(4):
        z = r + k * e; q, v = croisee((k * 7 + k0) % 16, k == 1)
        D.trame(0, L, nb, z, z + e, l=1.7 - 0.1 * k, seuil=z + (0.15 if k in (0, 3) else 0.55), haut=z + e - 0.75, q=q, creux=0 if k or k0 % 2 else 0.38, rond=False, v=v, cadre=0 if k or k0 % 2 else 0.18)
        if k in (0, 3):                                                          # balcon filant : dalle, consoles, garde-corps de fonte
            R.bloc(0.1, -0.75, L - 0.1, 0, z - 0.14, z + 0.04, CLAIR, 'hbsoe'); D.face([(0.1, z), (L - 0.1, z), (L - 0.1, z + 1.0), (0.1, z + 1.0)], [(0, A.Z_FER + 0.02), (L, A.Z_FER + 0.02), (L, A.Z_FER + 0.97), (0, A.Z_FER + 0.97)], -0.7)
    for x in (0.45, L - 0.45): D.pilastre(x, 0.9, r, H_ - 0.8)
    FA.VT.miroir(D, 1.0, L - 1.0, min(12.0, prof * 0.7), 0.5, 7.0 * k0)
    D.corniche(0, L, H_ - 0.8, 0.8, 0.8, dents=True); D.ardoise(0, L, H_, 2.2, L - 2.2, 2.2, 4.0, 0.1); R.plan([(2.2, 2.2, H_ + 4), (L - 2.2, 2.2, H_ + 4), (L / 2, prof, H_ + 4.6)], GA.ZINC, (0, 0, 1))
    for i in range(1, nb - 1):
        x = (i + 0.5) * p; q, v = croisee((i * 3 + k0) % 16); R.bloc(x - 0.85, 0.3, x + 0.85, 1.9, H_, H_ + 2.7, CLAIR, 'soe'); D.piece(x - 0.55, x + 0.55, H_ + 0.5, H_ + 2.4, q, 0.25, v); R.plan([(x - 1.0, 0.15, H_ + 2.7), (x + 1.0, 0.15, H_ + 2.7), (x + 1.0, 1.8, H_ + 2.9), (x - 1.0, 1.8, H_ + 2.9)], GA.ZINC, (0, 0, 1))


def front_bas(FA, R, L, H_, prof=12.0):
    """Lycée de 1804 et 1865 (T557, d'après photos) : arcades à refends et à grilles sur un soubassement, un seul étage de croisées séparées par des
    médaillons à buste, porte bleue entre deux colonnes sous un fronton, drapeaux, attique à horloge et clocheton sur le toit bas."""
    D = Dessin(FA, R); nb = max(3, round(L / 4.1)) | 1; p = L / nb; c = nb // 2; m = L / 2; z1 = 6.3
    for i in range(nb):
        a, b = i * p, (i + 1) * p; x = (a + b) / 2; pr = i == c; l, q = (2.5, None) if pr else (1.9, BAIE); u, w = croisee((i * 5 + 1) % 16)
        D.pan(a, x - l / 2, 0, z1, D.refend); D.pan(x + l / 2, b, 0, z1, D.refend); D.baie(x, l, 0.0 if pr else 2.3, 4.4 if pr else 5.3, q, 0.35, not pr, z0=0, z1=z1, mur=D.refend, cadre=0.0 if pr else 0.34, n=6)
        D.pan(a, x - 0.8, z1 + 0.5, H_ - 0.7); D.pan(x + 0.8, b, z1 + 0.5, H_ - 0.7); D.baie(x, 1.6, z1 + 1.5, H_ - 2.0, u, 0.36, False, z0=z1 + 0.5, z1=H_ - 0.7, v=w, cadre=0.24)
        if not pr: [R.plan([(x + s, 0.06, 2.4), (x + s + 0.04, 0.06, 2.4), (x + s + 0.04, 0.06, 5.2 - abs(s) * 0.7), (x + s, 0.06, 5.2 - abs(s) * 0.7)], GA.FER, (0, -1, 0)) for s in (-0.72, -0.4, -0.08, 0.24, 0.56)]; R.bloc(x - 0.95, -0.02, x + 0.95, 0.08, 3.9, 3.98, GA.FER, 'h')
        if i: buste(R, a, z1 + 3.5, 0.62)
    R.bloc(0, -0.12, L, 0, 0, 1.5, SOCLE, 'h'); D.corniche(0, L, z1, 0.5, 0.34); D.corniche(0, L, H_ - 0.7, 0.7, 0.7, dents=True)
    # la porte : vantaux bleus à panneaux, colonnes, entablement, fronton
    R.plan([(m - 1.25, 0.34, 0), (m + 1.25, 0.34, 0), (m + 1.25, 0.34, 4.4), (m - 1.25, 0.34, 4.4)], (34, 62, 104), (0, -1, 0)); R.bloc(m - 0.03, 0.28, m + 0.03, 0.34, 0, 4.4, (22, 42, 74), 'oe')
    for s in (-0.63, 0.63):
        for za, zb in ((0.3, 1.3), (1.5, 3.0), (3.2, 4.2)): R.plan([(m + s - 0.42, 0.31, za), (m + s + 0.42, 0.31, za), (m + s + 0.42, 0.31, zb), (m + s - 0.42, 0.31, zb)], (48, 82, 130), (0, -1, 0))
    for s in (-1.8, 1.8): R.prisme(m + s, -0.45, 0.34, 0.29, 0.6, 4.6, 8, CLAIR); R.bloc(m + s - 0.46, -0.9, m + s + 0.46, 0, 0, 0.6, PIERRE, 'hsoe'); R.bloc(m + s - 0.44, -0.86, m + s + 0.44, 0, 4.6, 4.95, CLAIR, 'bsoe'); R.solide(m + s, -0.45, 0.46, 0.45, 'zone-pavillon', 5.4)
    R.bloc(m - 2.5, -0.95, m + 2.5, 0, 4.95, 5.55, CLAIR, 'hbsoe'); R.plan([(m - 2.7, -1.0, 5.55), (m + 2.7, -1.0, 5.55), (m, -1.0, 6.75)], CLAIR, (0, -1, 0)); R.plan([(m - 1.9, -1.02, 5.72), (m + 1.9, -1.02, 5.72), (m, -1.02, 6.5)], PIERRE, (0, -1, 0), 0.8); [R.plan([(m + s * 2.8, -1.05, 5.55), (m, -1.05, 6.82), (m, 0, 6.82), (m + s * 2.8, 0, 5.55)], GA.ZINC, (s * 0.4, 0, 1)) for s in (-1, 1)]
    for s, T in ((-1, ((38, 66, 150), (240, 240, 236), (196, 44, 48))), (1, ((40, 62, 140),) * 3)):       # deux drapeaux au-dessus du fronton
        x = m + s * 1.5; R.plan([(x - 0.03, -0.9, 7.0), (x + 0.03, -0.9, 7.0), (x + s * 0.5 + 0.03, -1.5, 9.2), (x + s * 0.5 - 0.03, -1.5, 9.2)], (196, 160, 90), (0, -1, 0))
        for k, t in enumerate(T): a = x + s * (0.45 - 0.06 * k); y = 9.05 - 0.55 * k; [R.plan([(a, -1.45 + 0.12 * k, y), (a + s * 0.7, -1.4 + 0.12 * k, y - 0.35), (a + s * 0.62, -1.4 + 0.12 * k, y - 0.9), (a - s * 0.06, -1.45 + 0.12 * k, y - 0.55)], t, (0, v, 0)) for v in (-1, 1)]
    # l'attique à horloge, puis le clocheton
    R.bloc(m - 1.7, -0.3, m + 1.7, 1.5, H_, H_ + 2.1, CLAIR, 'hsoe'); [R.plan([(m + s * 1.7, -0.3, H_), (m + s * 3.0, -0.3, H_), (m + s * 1.7, -0.3, H_ + 1.5)], PIERRE, (0, -1, 0)) for s in (-1, 1)]; GA.cadran(R, m, H_ + 1.15, 0.72, -0.32)
    R.bloc(m - 1.95, -0.5, m + 1.95, 1.6, H_ + 2.1, H_ + 2.35, CLAIR, 'hbsoe'); R.plan([(m + 1.9 * math.cos(math.pi * k / 8), -0.48, H_ + 2.35 + 0.75 * math.sin(math.pi * k / 8)) for k in range(9)], CLAIR, (0, -1, 0))
    y, z = 3.2, H_ + 1.2; bleu, or_ = (76, 88, 108), (206, 176, 112); R.prisme(m, y, 1.5, 1.35, z, z + 2.6, 8, bleu); R.prisme(m, y, 1.6, 1.6, z + 2.6, z + 2.85, 8, CLAIR, True); R.prisme(m, y, 0.72, 0.72, z + 2.85, z + 5.0, 8, (40, 46, 56))
    for k in range(8): a = math.pi * k / 4; R.prisme(m + 1.05 * math.cos(a), y + 1.05 * math.sin(a), 0.13, 0.13, z + 2.85, z + 5.0, 3, CLAIR)
    for r0, r1, za, zb in ((1.45, 1.45, 5.0, 5.25), (1.35, 1.0, 5.25, 6.0), (1.0, 0.35, 6.0, 6.6), (0.3, 0.22, 6.6, 7.1), (0.12, 0.0, 7.1, 8.4)): R.prisme(m, y, r0, r1, z + za, z + zb, 8 if r0 > 0.2 else 4, or_ if r0 < 0.2 else CLAIR if za == 5.0 else bleu, za == 5.0)
    D.ardoise(0, L, H_, 0, L, prof / 2, 2.4); [R.plan([(x, 0, 0), (x, prof, 0), (x, prof, H_), (x, prof / 2, H_ + 2.4), (x, 0, H_)], PIERRE, (s, 0, 0)) for x, s in ((0, -1), (L, 1))]


def buste(R, x, z, r):
    """Médaillon rond à tête de pierre, sans portrait."""
    rond = lambda q, e, c, n=9: R.plan([(x + q * math.cos(2 * math.pi * k / n), -e, z + q * math.sin(2 * math.pi * k / n)) for k in range(n)], c, (0, -1, 0))
    rond(r, 0.08, CLAIR); rond(r * 0.8, 0.1, (150, 140, 122)); R.plan([(x - r * 0.5, -0.13, z - r * 0.62), (x + r * 0.5, -0.13, z - r * 0.62), (x + r * 0.34, -0.17, z - r * 0.2), (x - r * 0.34, -0.17, z - r * 0.2)], CLAIR, (0, -1, 0)); R.plan([(x + r * 0.27 * math.cos(math.pi * k / 3), -0.2, z + r * 0.2 + r * 0.38 * math.sin(math.pi * k / 3)) for k in range(6)], CLAIR, (0, -1, 0))


def bouche_passage(FA, R, L, H_, prof=7.0):
    """Entrée d'un passage couvert : une haute arche, la galerie derrière sous un berceau de verre à arcs de fer. T557 : ses
    vitrines, son nom et son fond viennent de boutiques.py `entree`."""
    r, zn = 2.7, 4.6; m = L / 2; D = Dessin(FA, R); D.pan(0, m - r, 0, 8.4, D.refend); D.pan(m + r, L, 0, 8.4, D.refend); D.baie(m, 2 * r, 0.0, zn + r, None, 0.5, z1=8.4, mur=D.refend, cadre=0.4, n=12); D.corniche(0, L, 8.4, 0.5, 0.45)
    for s in (-1, 1): D.pilastre(m + s * (r + 0.95), 0.8, 0.0, 8.0)
    for za, s, t in ((8.9, 9.8, 12.4), (12.9, 13.6, 16.1), (16.6, 17.3, 19.7), (20.2, 20.9, H_ - 1.3)):
        for i in range(3): c = (i + 0.5) * L / 3; q, v = croisee(i * 4 + 1, True); D.pan(i * L / 3, c - 0.65, za, min(za + 4.0, H_ - 0.7)); D.pan(c + 0.65, (i + 1) * L / 3, za, min(za + 4.0, H_ - 0.7)); D.baie(c, 1.3, s, t, q, 0.35, False, z0=za, z1=min(za + 4.0, H_ - 0.7), v=v, cadre=0.15)
    D.corniche(0, L, H_ - 0.7, 0.7, 0.7); D.ardoise(0, L, H_, 0, L, 2.2, 3.2)
    arc = lambda k, q=r - 0.1: (m - q * math.cos(math.pi * k / 8), zn + q * math.sin(math.pi * k / 8))
    for k in range(8):                                                             # le berceau : verre clair, sept arcs de fer
        (a, y), (b, z) = arc(k), arc(k + 1); R.plan([(a, 0.5, y), (b, 0.5, z), (b, prof, z), (a, prof, y)], (206, 214, 210) if 1 < k < 6 else (176, 166, 146), (m - (a + b) / 2, 0, -1), 1.3)
        for i in range(5): (a2, y2), (b2, z2) = arc(k, r - 0.3), arc(k + 1, r - 0.3); q = 0.7 + i * 1.5; R.plan([(a, q, y), (b, q, z), (b2, q, z2), (a2, q, y2)], GA.FER, (0, -1, 0))
    for s, x in ((1, m - r + 0.1), (-1, m + r - 0.1)):
        R.plan([(x - s * 0.02, 0.5, 0), (x - s * 0.02, prof, 0), (x - s * 0.02, prof, zn), (x - s * 0.02, 0.5, zn)], (92, 62, 44), (s, 0, 0))
