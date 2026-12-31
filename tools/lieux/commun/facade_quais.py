"""Volumes des quais du Louvre (T503) : mur de la terrasse, Grande Galerie, pavillon de Flore, porte des Lions, guichets du Carrousel, ponts, passerelle, péniches.
Un front est un `Pan` (`rue_arcades.py`), le dehors à droite de la marche ; images dans `atlas_quais.py`. Les ponts sont dans la pierre des quais de la place
(`t111-quai`), dont l'appareil est calculé."""
import math

import atlas_quais as AQ
import atlas_rivoli as AR
import rue_arcades as RU
from zones_outils import SLAB_H

U, ZN, ZC = AQ.U, AQ.Z_NOBLE, AQ.Z_CORNICHE
EAU, BAS_QUAI = -6.5, -5.15                                                  # niveau de la Seine, du quai bas, passé la pente de `SEINE_EST` (`decor/sud.ts`)
PIERRE, PALE, SOMBRE, BOIS, ACIER = (206, 198, 178), (216, 208, 190), (150, 142, 124), (150, 124, 92), (92, 98, 98)
TROUS = {'gbas': [(*b, 0.0, ZN) for b in AQ.BAS], 'ghaut': [(*b, ZN, ZC - ZN) for b in AQ.HAUT[:1]]}



def pente(X): return min(1.0, max(0.0, (X - 110.0) / 220.0))


def niveau(X): return -2.6 + (EAU + 2.6) * pente(X)


def berge(X): return niveau(X) + 0.7 + 0.65 * pente(X)


class Palais(RU.Rue):
    # --------------------------------------------------------------- terrasse du Bord de l'Eau
    def terrasse(self, F, relief=True, h=4.4, portes=()):
        """Mur de la terrasse, bahut de couronnement ; `portes` : abscisse du milieu des débouchés du jardin."""
        n = max(1, round(F.L / 8.0)); w = F.L / n; L = lambda s0, s1, za, da, zb, db, q=(0, 0.92, 1, 1), v=None: self.lame(F, s0, s1, za, da, zb, db, 'mur', q, vers=v)
        for i in range(n):
            s, t = i * w, i * w + w; case = 'porte_mur' if 'porte_mur' in AR.PIECES and any(s <= p < t for p in portes) else ('mur2' if i % 5 == 2 and relief and 'mur2' in AR.PIECES else 'mur'); self.lame(F, s, t, 0, 0, h, 0, case, (0, 0, 1, 1) if i % 2 or case != 'mur' else (1, 0, 0, 1))
            if relief: L(s, t, 0, 0.1, 0.66, 0.1, (0, 0, 1, 0.15)); L(s, t, 0.66, 0.1, 0.661, 0, (0, 0.14, 1, 0.16), (0, 0, 1)); L(s, t, h - 0.3, 0.14, h, 0.14); L(s, t, h - 0.301, 0, h - 0.3, 0.14, (0, 0.9, 1, 0.92), (0, 0, -1)); L(s, t, h, 0.14, h + 0.001, -0.5, (0, 0.94, 1, 1), (0, 0, 1))
            if relief and i % 2 == 0: self.bloc(F, max(0, s - 0.55), s + 0.55, -0.5, 0.06, h, h + 1.12, 'nu', (0, 0, 0.3, 0.3)); self.bloc(F, max(0, s - 0.63), s + 0.63, -0.56, 0.14, h + 1.12, h + 1.24, 'nu', (0, 0, 0.4, 0.05))
            L(s, t, h + 0.95, -0.02, h + 1.1, -0.02); L(s, t, h + 1.1, -0.02, h + 1.101, -0.42, (0, 0.94, 1, 1), (0, 0, 1))

    # --------------------------------------------------------------- Grande Galerie
    def _perce(self, F, s, k, case, z0, z1, trous, r=0.36):
        """Une double travée de `case`, ses croisées en vrai tableau."""
        H = z1 - z0; Q = lambda a, za, b, zb, d=0.0: self.lame(F, s + a * k, s + b * k, za, -d, zb, -d, case, (a / U, (za - z0) / H, b / U, (zb - z0) / H)) if b - a > 1e-3 and zb - za > 1e-3 else None; x = 0.0
        for x0, x1, y0, y1, b, _ in sorted(trous):
            y0, y1 = b + y0, b + y1; Q(x, z0, x0, z1); Q(x0, z0, x1, y0); Q(x0, y1, x1, z1); Q(x0, y0, x1, y1, r); x = x1
            [self.flanc(F, s + v * k, 0, -r, y0, y1, q, 'nu', (0, 0, 0.1, 0.9)) for v, q in ((x0, 1), (x1, -1))]; self.plat(F, s + x0 * k, s + x1 * k, -r, 0, y0, 1, 'nu', (0, 0, 0.4, 0.1)); self.plat(F, s + x0 * k, s + x1 * k, -r, 0, y1, -1, 'nu', (0, 0, 0.4, 0.1), 'ombre')
        Q(x, z0, U, z1)

    def fronton(self, F, c, w, z, courbe, d=0.42, h=None):
        """Fronton triangulaire ou cintré de `w` m : tympan sculpté, rampants en vraie saillie."""
        h = h or w * 0.36; a, b, m = c - w / 2, c + w / 2, 8 if courbe else 2
        if courbe: R = (w * w / 4 + h * h) / (2 * h); t = math.asin(w / 2 / R); C = [(c + R * math.sin(-t + 2 * t * i / m), z + h - R + R * math.cos(-t + 2 * t * i / m)) for i in range(m + 1)]
        else: C = [(a, z), (c, z + h), (b, z)]
        T = 'tympan2' if courbe else 'tympan'; uv = lambda s, v, q=0.0: AR.uv(T, min(1, max(0, (s - a) / w)), min(1, (v - z) / 2.0 / (w / 4.8)))
        for (s0, z0), (s1, z1) in zip(C, C[1:]):
            P = [F.P(s0, z), F.P(s1, z), F.P(s1, z1), F.P(s0, z0)]; q = [uv(s0, z), uv(s1, z), uv(s1, z1), uv(s0, z0)]
            if z0 - z < 1e-6: P, q = P[:3], q[:3]
            elif z1 - z < 1e-6: P, q = [P[0], P[1], P[3]], [q[0], q[1], q[3]]
            self.face([(x + F.n[0] * 0.05, y + F.n[1] * 0.05, v) for x, y, v in P], F.v(0, 1), q); e = 0.24; n = (z0 - z1, s1 - s0); l = math.hypot(*n); n = (n[0] / l * e, n[1] / l * e); V = [AR.uv('nu', *v) for v in ((0, 0), (0.7, 0), (0.7, 0.08), (0, 0.08))]
            self.face([F.P(s0, z0, d), F.P(s1, z1, d), F.P(s1 + n[0], z1 + n[1], d), F.P(s0 + n[0], z0 + n[1], d)], F.v(0, 1), V); self.face([F.P(s0 + n[0], z0 + n[1], d), F.P(s1 + n[0], z1 + n[1], d), F.P(s1 + n[0], z1 + n[1], -0.9), F.P(s0 + n[0], z0 + n[1], -0.9)], F.v(n[0], 0, n[1]), V)
            self.face([F.P(s0, z0, d), F.P(s1, z1, d), F.P(s1, z1, 0.05), F.P(s0, z0, 0.05)], F.v(-n[0], 0, -n[1]), V, 'ombre')

    def galerie(self, F, relief=lambda p: True, graine=0, toit=True, lisse=()):
        """Grande Galerie : soubassement vermiculé, entresol, étage noble à pilastres jumeaux, un fronton par travée, alternés, comble d'ardoise."""
        n = max(1, round(F.L / U)); w = F.L / n; k = w / U
        for i in range(n):
            s = i * w; r = relief(F.P(s + w / 2, 0)[:2])
            if not r: self.lame(F, s, s + w, 0, 0, ZN, 0, 'gbas'); self.lame(F, s, s + w, ZN, 0, ZC, 0, 'ghaut')
            else:
                self._perce(F, s, k, 'gbas', 0.0, ZN, TROUS['gbas']); self._perce(F, s, k, 'ghaut', ZN, ZC, TROUS['ghaut']); H = ZC - ZN
                for x in (0.38, 4.42, 5.18, 9.22):
                    a, b, u0, u1 = s + (x - 0.3) * k, s + (x + 0.3) * k, (x - 0.3) / U, (x + 0.3) / U; self.pan(F, a, ZN, b, ZN + 6.35, 0.2, 'ghaut', (u0, 0, u1, 6.35 / H)); [self.flanc(F, q, 0.2, 0, ZN, ZN + 6.35, e, 'nu', (0, 0, 0.06, 1)) for q, e in ((a, -1), (b, 1))]
                # appui et chapeau de la croisée, socle de la niche
                for x0, x1, z0, z1, d in ((1.05, 3.75, 0.55, 0.75, 0.22), (1.1, 3.7, 5.62, 5.8, 0.34), (6.05, 8.35, 0.0, 0.4, 0.3)): self.pan(F, s + x0 * k, ZN + z0, s + x1 * k, ZN + z1, d, 'ghaut', (x0 / U, z0 / H, x1 / U, z1 / H)); self.plat(F, s + x0 * k, s + x1 * k, 0, d, ZN + z1, 1); self.plat(F, s + x0 * k, s + x1 * k, 0, d, ZN + z0, -1, lum='ombre')
            for za, zb, d, case, z, h in ((6.05, 6.45, 0.16, 'gbas', 0, ZN), (8.78, ZN, 0.3, 'gbas', 0, ZN), (16.62, 16.86, 0.34, 'ghaut', ZN, ZC - ZN), (16.86, ZC, 0.6, 'ghaut', ZN, ZC - ZN)):
                V = lambda v: (v - z) / h; self.lame(F, s, s + w, za, d, zb, d, case, (0, V(za), 1, V(zb))); self.lame(F, s, s + w, zb, d, zb + 0.001, 0, 'nu', (0, 0, 1, 0.1), vers=(0, 0, 1)); self.lame(F, s, s + w, za, 0, za + 0.001, d, 'nu', (0, 0, 1, 0.05), lum='ombre', vers=(0, 0, -1)) if r else None
            for j in (0, 1):
                c = s + (2.4 + 4.8 * j) * k
                if r: self.fronton(F, c, 4.5 * k, ZC, (i * 2 + j + graine) % 2 == 1)
                else: self.face([F.P(c - 2.2 * k, ZC, 0.3), F.P(c + 2.2 * k, ZC, 0.3), F.P(c, ZC + 1.6, 0.3)], F.v(0, 1), [AR.uv('tympan', *q) for q in ((0, 0), (1, 0), (0.5, 0.8))])
            if toit:
                self.lame(F, s, s + w, ZC + 0.1, -0.7, ZC + 5.0, -4.6, 'ardoise', (0, 0, 1, 1)); self.lame(F, s, s + w, ZC + 5.0, -4.6, ZC + 5.35, -4.9, 'nu', (0, 0, 1, 0.1)); self.lame(F, s, s + w, ZC, 0, ZC + 0.2, -0.8, 'nu', (0, 0, 1, 0.2))
                if r: c = s + 4.8 * k; self.bloc(F, c - 0.5, c + 0.5, -1.4, -0.2, ZC, ZC + 2.3, 'nu', (0, 0, 0.28, 0.6)); self.bloc(F, c - 0.62, c + 0.62, -1.5, -0.1, ZC + 2.3, ZC + 2.5, 'nu', (0, 0, 0.3, 0.05)); c = s; self.pan(F, c + 0.0, ZC + 1.4, c + 1.3, ZC + 3.1, -1.35, 'lucarne'); self.plat(F, c - 0.05, c + 1.35, -2.9, -1.3, ZC + 3.1, 1); [self.flanc(F, c + q, -1.35, -2.7, ZC + 1.4, ZC + 3.1, e, 'nu', (0, 0, 0.3, 0.4)) for q, e in ((0, -1), (1.3, 1))]
                if i % 4 == 2: self.bloc(F, s - 0.9, s + 0.9, -5.6, -4.3, ZC + 3.6, ZC + 8.6, 'porte', dos=True)

    def porte_lions(self, F):
        """Avant-corps de la porte des Lions : arche profonde, vantaux de bronze, étage à colonnes et grand fronton."""
        L, m, r, zi, D = F.L, F.L / 2, 1.9, 3.4, 0.55; k = L / 6.4; X = lambda s: 0.5 + (s - m) / 6.4; Q = lambda a, za, b, zb: self.lame(F, a, b, za, 0, zb, 0, 'lions', (X(a), za / ZN, X(b), zb / ZN))
        if L > 6.45: [self.lame(F, a, b, 0, 0, ZN, 0, 'gbas', q) for a, b, q in ((0, m - 3.2, (0, 0, (m - 3.2) / U, 1)), (m + 3.2, L, (0, 0, (m - 3.2) / U, 1)))]
        Q(m - 3.2, 0, m - r, ZN); Q(m + r, 0, m + 3.2, ZN); A = [(m - r * math.cos(math.pi * i / 12), zi + r * math.sin(math.pi * i / 12)) for i in range(13)]
        for (a, za), (b, zb) in zip(A, A[1:]):
            self.face([F.P(a, za), F.P(b, zb), F.P(b, ZN), F.P(a, ZN)], F.v(0, 1), [AR.uv('lions', X(s), z / ZN) for s, z in ((a, za), (b, zb), (b, ZN), (a, ZN))]); self.face([F.P(a, za), F.P(b, zb), F.P(b, zb, -D), F.P(a, za, -D)], F.v(m - (a + b) / 2, 0, zi - (za + zb) / 2 - 1e-3), [AR.uv('nu', *q) for q in ((0, 0), (0.2, 0), (0.2, 0.4), (0, 0.4))])
        [self.flanc(F, m + q * r, 0, -D, 0, zi, -q, 'nu', (0, 0, 0.4, 0.95)) for q in (-1, 1)]; self.pan(F, m - 2.1, 0, m + 2.1, zi + 2.0, -D, 'ventaux', (0, 0, 1, 0.85), 'ombre')
        self.lame(F, 0, L, ZN, 0, ZC, 0, 'ghaut', (0.02, 0, 0.48, 1)); self.lame(F, 0, L, ZN, 0.001, ZN + 1.2, 0.001, 'nu', (0, 0, 1, 0.3))
        for s in (m - 2.9, m - 2.0, m + 2.0, m + 2.9): self.colonne(F, s, 0.42, 0.3, ZN + 0.4, ZN + 6.3, 6, case='nu'); self.bloc(F, s - 0.42, s + 0.42, 0, 0.8, ZN, ZN + 0.4); self.bloc(F, s - 0.42, s + 0.42, 0, 0.82, ZN + 6.3, ZN + 6.6, dessous=True)
        for za, zb, d in ((6.05, 6.45, 0.2), (8.78, ZN, 0.95), (15.8, 16.6, 0.85), (16.6, ZC, 1.15)): self.bloc(F, 0 if d < 0.5 else m - 3.4, L if d < 0.5 else m + 3.4, 0, d, za, zb, 'nu', (0, 0, 1, 0.12), dessous=True)
        self.fronton(F, m, 6.8, ZC, True, 1.1, 2.4); self.lame(F, 0, L, ZC + 0.1, -0.7, ZC + 5.0, -4.6, 'ardoise'); self.lame(F, 0, L, ZC + 5.0, -4.6, ZC + 5.35, -4.9, 'nu', (0, 0, 1, 0.1))
        [self.flanc(F, s, 0, -1.9, 0, ZC, q, 'nu', (0, 0, 0.3, 1)) for s, q in ((0, -1), (L, 1))]; self.pan(F, L - 0.1, 0, L + 0.3, ZC, -1.56, 'nu', (0, 0, 0.1, 1))     # le retour est d'équerre, la façade voisine de biais : 17 cm de ciel entre les deux, bouchés (T506)

    # --------------------------------------------------------------- pavillon de Flore
    def flore(self, q):
        """Pavillon de Flore, faces d'ouest en est : ordre colossal, attique, haut comble, et au milieu de la face du quai l'avant-corps de Carpeaux. Rend les ancrages des sculptures."""
        T, A, Z = 5.5, 1.9, 23.8
        for f in q:
            n = max(1, round((f.L - 2 * A) / T)); w = (f.L - 2 * A) / n; [self._travee(f, A + i * w, w / T, T, Z) for i in range(n)]
            for s, e in ((0.0, -1), (f.L - A, 1)): self.pan(f, s, 0, s + A, Z, 0.24, 'flore_angle'); self.flanc(f, s + (A if e < 0 else 0), 0.24, 0, 0, Z, -e, 'nu', (0, 0, 0.07, 1)); self.flanc(f, s + (0 if e < 0 else A), 0.24, 0, 0, Z, e, 'nu', (0, 0, 0.07, 1))
            for za, zb, d in ((7.2, 7.6, 0.42), (14.8, 15.4, 0.46), (22.9, Z, 0.85)): self.bloc(f, 0, f.L, 0, d, za, zb, 'nu', (0, 0.3, 1, 0.42), dessous=True)
            m = max(1, round(f.L / 5)); u = f.L / m
            for i in range(m):                                                # haut comble d'ardoise à pans raides, œils-de-bœuf
                for za, da, zb, db in ((Z, -0.5, 28.3, -1.5), (28.3, -1.5, 32.8, -3.1), (32.8, -3.1, 33.4, -3.0)): self.lame(f, i * u, (i + 1) * u, za, da, zb, db, 'ardoise', (0, 0, 1, min(1, (zb - za) / 4.6)))
                if f.L > 12: c = (i + 0.5) * u; self.bloc(f, c - 0.55, c + 0.55, -2.4, -1.2, 28.6, 30.0, 'lucarne', (0.1, 0.1, 0.9, 0.95))
            self.lame(f, 0, f.L, 33.4, -3.0, 33.401, -9.0, 'ardoise', vers=(0, 0, 1))
        F = q[1]; m = F.L / 2; a, b = m - T, m + T; D = 0.9; V = lambda z: z / 17.2
        for i in range(2):
            s = a + i * T; self.pan(F, s, 0, s + T, 17.2, D, 'flore', (0, 0, 1, 17.2 / Z)); [self.pan(F, s + x, 7.7, s + x + 1.0, 13.9, D + 0.24, 'flore', (x / T, 7.7 / Z, (x + 1.0) / T, 13.9 / Z)) for x in (0.15, 4.35)]; [self.flanc(F, s + x, D + 0.24, D, 7.7, 13.9, e, 'nu', (0, 0, 0.07, 1)) for x, e in ((0.15, -1), (1.15, 1), (4.35, -1), (5.35, 1))]
        [self.flanc(F, s, D, 0, 0, 24.2, e, 'nu', (0, 0, 0.25, 1)) for s, e in ((a, -1), (b, 1))]
        for za, zb, d in ((7.2, 7.6, 0.42), (14.8, 15.4, 0.6)): self.bloc(F, a - 0.2, b + 0.2, 0, D + d, za, zb, 'nu', (0, 0.3, 1, 0.42), dessous=True)
        self.pan(F, a, 17.2, b, 23.8, D, 'nu', (0, 0, 1, 1)); [self.bloc(F, a + x, a + x + 0.7, 0, D + 0.3, 17.2, 23.3, 'louvre', (0.02, V(6.2), 0.1, V(14.0))) for x in (0.1, 1.9, 8.6, 10.4)]; [self.pan(F, m + s * 3.55 - 0.5, 18.4, m + s * 3.55 + 0.5, 21.6, D + 0.02, 'lucarne') for s in (-1, 1)]
        self.pan(F, m - 2.5, 17.6, m + 2.5, 22.6, D + 0.02, 'sombre'); self.pan(F, m - 2.36, 17.74, m + 2.36, 22.46, D + 0.03, 'nu', (0, 0, 1, 1), 'ombre'); self.bloc(F, a - 0.3, b + 0.3, 0, D + 0.75, 23.3, 24.0, 'louvre', (0, V(15.5), 1, V(16.2)), dessous=True); self.fronton(F, m, 9.6, 24.0, True, D + 0.6, 2.6)
        [self.pan(F, m + s * 4.8 - 0.8, 24.0, m + s * 4.8 + 0.8, 24.6, D + 0.2, 'nu', (0, 0, 0.4, 0.2)) for s in (-1, 1)]
        for g in q:                                                            # les hautes souches de pierre, au bord du comble (photo)
            for s in ((1.9, g.L - 1.9) if g is F else (g.L * 0.5,)): self.bloc(g, s - 1.15, s + 1.15, -3.4, -1.5, 24.2, 39.0, 'porte', (0, 0, 1, 1), dos=True); self.bloc(g, s - 1.4, s + 1.4, -3.65, -1.25, 39.0, 39.7, 'nu', (0, 0, 0.6, 0.15), dos=True, dessous=True)
        self.bloc(F, m - 1.5, m + 1.5, -9.4, -7.4, 30.0, 42.0, 'porte', dos=True); self.bloc(F, m - 1.8, m + 1.8, -9.7, -7.1, 42.0, 42.7, 'nu', (0, 0, 0.6, 0.15), dos=True, dessous=True); return F, m, D

    def _travee(self, F, s, k, T, Z):
        """Une travée du pavillon : baies en tableau, pilastres jumelés des deux étages en vraie saillie."""
        self._pile(F, s, k, T, Z)
        for za, zb in ((7.7, 13.9), (15.5, 21.0)):
            for x in (0.07, 4.23): self.pan(F, s + x * k, za, s + (x + 1.2) * k, zb, 0.22, 'flore', (x / T, za / Z, (x + 1.2) / T, zb / Z)); [self.flanc(F, s + v * k, 0.22, 0, za, zb, e, 'nu', (0, 0, 0.07, 1)) for v, e in ((x, -1), (x + 1.2, 1))]

    def _pile(self, F, s, k, T, Z, r=0.38):
        """Baies superposées d'une travée : piédroits, allèges, vitrage en retrait et ses tableaux."""
        x0, x1 = AQ.FL[1][:2]; Q = lambda a, za, b, zb, d=0.0: self.lame(F, s + a * k, s + b * k, za, -d, zb, -d, 'flore', (a / T, za / Z, b / T, zb / Z)); Q(0, 0, x0, Z); Q(x1, 0, T, Z); z = 0.0
        for _, _, y0, y1 in AQ.FL: Q(x0, z, x1, y0); Q(x0, y0, x1, y1, r); [self.flanc(F, s + v * k, 0, -r, y0, y1, q, 'nu', (0, 0, 0.1, 0.9)) for v, q in ((x0, 1), (x1, -1))]; self.plat(F, s + x0 * k, s + x1 * k, -r, 0, y0, 1, 'nu', (0, 0, 0.4, 0.1)); z = y1
        Q(x0, z, x1, Z)

    # --------------------------------------------------------------- guichets du Carrousel
    def grands_guichets(self, F, passages, fond):
        """Trois grandes arches vermiculées, étage à croisées, table du génie au milieu et son fronton."""
        zi, zh = 4.9, 9.4; self.guichets(F, passages, fond, zi, zh); m = F.L / 2; H = ZC - ZN
        for s, r in passages:
            for i in range(10):
                p, q = math.pi * i / 10, math.pi * (i + 1) / 10; P = lambda a, k: F.P(s - r * k * math.cos(a), zi + r * k * math.sin(a), 0.14); self.face([P(p, 1), P(q, 1), P(q, 1.2), P(p, 1.2)], F.v(0, 1), [AR.uv('arche', *v) for v in (((i % 4) / 4, 0), ((i % 4 + 1) / 4, 0), ((i % 4 + 1) / 4, 1), ((i % 4) / 4, 1))])
        n = 7; w = F.L / n
        for i in range(n):
            s = i * w; e = lambda z: (z - zh) / (ZC - zh) * (1 - 0.03) + 0.03; g = (0.02, 0.0, 0.48, 1.0)
            if 2 <= i <= 4: continue
            self.lame(F, s, s + w, zh, 0, ZC, 0, 'ghaut', g); [self.bloc(F, s + x, s + x + 0.5, 0, 0.2, zh, zh + 6.2, 'ghaut', (0.01, 0, 0.069, 0.79), dessus=False) for x in (0.05, w - 0.55)]
        a, b = 2 * w, 5 * w; self.pan(F, a, zh, b, ZC - 1.2, 0.5, 'genie'); [self.flanc(F, s, 0.5, 0, zh, ZC, q, 'nu', (0, 0, 0.12, 1)) for s, q in ((a, -1), (b, 1))]; [self.bloc(F, s, s + 0.9, 0.5, 0.85, zh, ZC - 1.2, 'ghaut', (0.01, 0, 0.069, 0.79), dessus=False) for s in (a, b - 0.9)]
        for za, zb, d in ((zh - 0.35, zh + 0.05, 0.4), (ZC - 1.2, ZC - 0.6, 0.35), (ZC - 0.6, ZC, 0.7)): self.bloc(F, 0, F.L, 0, d, za, zb, 'ghaut', (0, 0.9, 1, 1), dessous=True); self.bloc(F, a - 0.2, b + 0.2, 0, d + 0.5, za, zb, 'ghaut', (0, 0.9, 1, 1), dessous=True)
        self.fronton(F, m, b - a, ZC, False, 1.1, 3.4); self.lame(F, 0, F.L, ZC + 0.1, -0.7, ZC + 5.0, -4.6, 'ardoise', (0, 0, 6, 1) if False else (0, 0, 1, 1)); [self.fronton(F, (i + 0.5) * w, w * 0.9, ZC, i % 2 == 1) for i in (0, 1, 5, 6)]; return m

    def lanternon(self, q, haut=6.0):
        """Pavillon de La Trémoille ou de Lesdiguières : corps de l'aile, attique, comble carré à lanternon."""
        for f in q: self.aile(f, fronton=0); self.lame(f, 0, f.L, ZC, 0, ZC + 4.0, 0, 'louvre', (0, 0.62, 1, 0.86)); self.lame(f, 0, f.L, ZC + 3.6, 0.02, ZC + 4.0, 0.5, 'louvre', (0, 0.9, 1, 0.94)); self.lame(f, 0, f.L, ZC + 4.0, 0.5, ZC + 4.3, 0.5, 'louvre', (0, 0.91, 1, 0.94)); self.lame(f, 0, f.L, ZC + 4.3, 0.5, ZC + 4.301, -0.4, 'nu', (0, 0, 1, 0.1), vers=(0, 0, 1)); self.lame(f, 0, f.L, ZC + 4.2, -0.4, ZC + 4.2 + haut, -3.6, 'ardoise', (0, 0, 1, 1)); self.lame(f, 0, f.L, ZC + 4.2 + haut, -3.6, ZC + 4.21 + haut, -9, 'ardoise', (0, 0, 1, 0.5), vers=(0, 0, 1))
        F = q[1]; m = F.L / 2; self.fronton(F, m, 6.4, ZC + 4.3, True, 0.5, 1.9); self.pan(F, m - 1.0, ZC + 4.3, m + 1.0, ZC + 7.3, -0.1, 'lucarne'); z = ZC + 4.2 + haut
        self.bloc(F, m - 1.5, m + 1.5, -8.2, -5.2, z, z + 0.7, 'nu', dos=True); [self.bloc(F, m + x - 0.2, m + x + 0.2, -6.7 + y - 0.2, -6.7 + y + 0.2, z + 0.7, z + 3.4, 'nu', (0, 0, 0.1, 0.7), dos=True, dessus=False) for x in (-1.05, 1.05) for y in (-1.05, 1.05)]; self.bloc(F, m - 1.5, m + 1.5, -8.2, -5.2, z + 3.4, z + 3.8, 'nu', (0, 0, 0.8, 0.1), dos=True, dessous=True)
        c = F.P(m, 0, -6.7)[:2]; P = [F.P(m + x, z + 3.8, -6.7 + y) for x, y in ((-1.4, -1.4), (1.4, -1.4), (1.4, 1.4), (-1.4, 1.4))]
        for a, b in zip(P, P[1:] + P[:1]): self.face([a, b, (*c, z + 5.8)], ((a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1], 1.2), [AR.uv('ardoise', *v) for v in ((0, 0), (0.6, 0), (0.3, 0.6))])


# ------------------------------------------------------------------ ponts, dans la pierre des quais (couleurs de sommet)
def pont(Q, axe, t0, t1, large, arches, becs, h=1.0, leger=False, garde=True, bosse=0.0, mur=None, troncons=8):
    """Pont d'arches le long de `axe(t, u)` (t m depuis la rive, u à droite) : tympans percés, voûtes, avant-becs à chaperon, parapets, chaussée et trottoirs.
    `arches` : [(début, fin, naissance, clef)] ; `becs` : demi-épaisseur des piles ; `bosse` : montée du milieu, à la hauteur de la chaussée. `troncons` : longueurs du parapet (1 suffit à un pont droit vu de loin). `mur` : pose les faces du parapet en pierre d'atlas. Rend la hauteur ajoutée en t."""
    dz = lambda t: bosse * max(0.0, 4 * (t - t0) * (t1 - t) / (t1 - t0) ** 2); P = lambda t, u, z: (*axe(t, u), z + dz(t) * min(1.0, max(0.0, (z - EAU) / -EAU))); W = large / 2; n = 5 if leger else 10
    def arc(a, b, zi, zc):
        l = (b - a) / 2; k = zc - zi; R = (l * l + k * k) / (2 * k); return [((a + b) / 2 + l * (2 * i / n - 1), zc - R + math.sqrt(max(0.0, R * R - (l * (2 * i / n - 1)) ** 2))) for i in range(n + 1)]
    v = lambda t, u: tuple(q - p for p, q in zip(axe(0, 0), axe(t, u))); ds, dt = v(0, 1), v(1, 0); bords = [t0] + [x for a, b, *_ in arches for x in (a, b)] + [t1]
    for s in (-1, 1):
        N = (ds[0] * s, ds[1] * s, 0); u = W * s
        for a, b in zip(bords[::2], bords[1::2]): Q.plan([P(a, u, EAU - 0.4), P(b, u, EAU - 0.4), P(b, u, 0.0), P(a, u, 0.0)], PIERRE, N)
        for a, b, zi, zc in arches:
            C = arc(a, b, zi, zc)
            for (x, zx), (y, zy) in zip(C, C[1:]):
                Q.plan([P(x, u, zx), P(y, u, zy), P(y, u, 0.0), P(x, u, 0.0)], PIERRE, N)
                if not leger: r = 0.55; m = lambda q, z: (q + (q - (a + b) / 2) / (b - a) * 1.1, z + r * (1 - abs(2 * q - a - b) / (b - a) * 0.5)); (p, zp), (q, zq) = m(x, zx), m(y, zy); Q.plan([P(x, u * 1.01, zx), P(y, u * 1.01, zy), P(q, u * 1.01, min(-0.02, zq)), P(p, u * 1.01, min(-0.02, zp))], PALE, N)
                if s > 0: Q.plan([P(x, -W, zx), P(y, -W, zy), P(y, W, zy), P(x, W, zx)], SOMBRE, (-dt[0] * ((x + y) / 2 - (a + b) / 2) / 9, -dt[1] * ((x + y) / 2 - (a + b) / 2) / 9, -1))
        # parapet : pierre pleine, tablette en saillie
        if garde:
            for z0, z1, e0, e1, c in ((-0.35, 0.05, 0.0, 0.16, PALE), (0.05, h, -0.36, 0.0, PIERRE), (h, h + 0.12, -0.44, 0.08, PALE)):
                for a, b in ([(t0 + (t1 - t0) * i / troncons, t0 + (t1 - t0) * (i + 1) / troncons) for i in range(troncons)]):
                    e0_, e1_ = (W + e0) * s, (W + e1) * s; ptx = mur is not None and c == PIERRE
                    for e, k in ((e1_, 1), (e0_, -1)):
                        q = [P(a, e, z0), P(b, e, z0), P(b, e, z1), P(a, e, z1)]; n_ = (N[0] * k, N[1] * k, 0)
                        if ptx: L_ = max(1, round((b - a) / 6)); mix = lambda A, B, w: tuple(i + (j - i) * w for i, j in zip(A, B)); [mur([mix(q[0], q[1], i / L_), mix(q[0], q[1], (i + 1) / L_), mix(q[3], q[2], (i + 1) / L_), mix(q[3], q[2], i / L_)], n_) for i in range(L_)]
                        else: Q.plan(q, c, n_)
                    Q.plan([P(a, e0_, z1), P(b, e0_, z1), P(b, e1_, z1), P(a, e1_, z1)], c, (0, 0, 1))
        for (_, a, *_), (b, *_) in zip(arches, arches[1:]):                    # avant-bec en éperon, chaperon de pierre
            m = (a + b) / 2; e = becs; p = W + e * 1.9; zt = -1.35
            for q, o in ((m - e, -1), (m + e, 1)): Q.plan([P(q, u, EAU - 0.4), P(m, p * s, EAU - 0.4), P(m, p * s, zt - 0.5), P(q, u, zt - 0.5)], PIERRE, (N[0] * 0.6 + dt[0] * o, N[1] * 0.6 + dt[1] * o, 0)); Q.plan([P(q + 0.15 * o, u, zt - 0.5), P(m, (p + 0.2) * s, zt - 0.5), P(m, u, zt - 0.02)], (176, 166, 146), (N[0] * 0.5 + dt[0] * o * 0.6, N[1] * 0.5 + dt[1] * o * 0.6, 0.9))
    return dz


def passerelle(F, axe, t0, t1, loin=False):
    """Passerelle Léopold-Sédar-Senghor : deux arcs d'acier qui partent des quais bas, tablier de bois effilé aux bouts, bracons, garde-corps bas."""
    P = lambda t, u, z: (*axe(t, u), z); n = 10 if loin else 22; m = (t0 + t1) / 2; l = (t1 - t0) / 2; f = lambda t: 1 - ((t - m) / l) ** 2; tab = lambda t: 0.15 + 1.55 * f(t); arc = lambda t: BAS_QUAI + 0.3 + 6.2 * f(t); lar = lambda t: 1.6 + 3.3 * min(1.0, f(t) * 2.2)
    T = [t0 + (t1 - t0) * i / n for i in range(n + 1)]; o = axe(0, 0); dt = tuple(q - p for p, q in zip(o, axe(1, 0))); ds = tuple(q - p for p, q in zip(o, axe(0, 1)))
    for a, b in zip(T, T[1:]):
        k = 1 if loin else 3                                                   # platelage : lames groupées, plus ou moins grisées
        for i in range(k): p, q = a + (b - a) * i / k, a + (b - a) * (i + 1) / k; g = 1 + 0.09 * math.sin(p * 12.7); F.plan([P(p, -lar(p), tab(p)), P(q, -lar(q), tab(q)), P(q, lar(q), tab(q)), P(p, lar(p), tab(p))], tuple(min(255, c * g) for c in BOIS), (0, 0, 1))
        F.plan([P(a, -lar(a), tab(a) - 0.3), P(b, -lar(b), tab(b) - 0.3), P(b, lar(b), tab(b) - 0.3), P(a, lar(a), tab(a) - 0.3)], (70, 66, 60), (0, 0, -1))
        for s in (-1, 1):
            N = (ds[0] * s, ds[1] * s, 0); u = lambda t: lar(t) * s; F.plan([P(a, u(a), tab(a) - 0.32), P(b, u(b), tab(b) - 0.32), P(b, u(b), tab(b) + 0.06), P(a, u(a), tab(a) + 0.06)], ACIER, N)
            for z, e in ((1.02, 0.07), (0.7, 0.03), (0.4, 0.03))[:1 if loin else 3]: [F.plan([P(a, u(a), tab(a) + z), P(b, u(b), tab(b) + z), P(b, u(b), tab(b) + z + e), P(a, u(a), tab(a) + z + e)], ACIER, (N[0] * k, N[1] * k, 0)) for k in (-1, 1)]
            if not loin: [F.plan([P(a, u(a), tab(a)), P(a + 0.07, u(a), tab(a)), P(a + 0.07, u(a), tab(a) + 1.05), P(a, u(a), tab(a) + 1.05)], ACIER, (N[0] * k, N[1] * k, 0)) for k in (-1, 1)]
            w = 2.6 * s; h = lambda t: 0.75 - 0.3 * f(t)
            for k in (-0.28, 0.28): F.plan([P(a, w + k, arc(a) - h(a)), P(b, w + k, arc(b) - h(b)), P(b, w + k, arc(b)), P(a, w + k, arc(a))], ACIER, (ds[0] * k, ds[1] * k, 0))
            F.plan([P(a, w - 0.28, arc(a) - h(a)), P(b, w - 0.28, arc(b) - h(b)), P(b, w + 0.28, arc(b) - h(b)), P(a, w + 0.28, arc(a) - h(a))], (62, 66, 66), (0, 0, -1))
            if tab(a) - arc(a) > 0.5:                                         # bracons en V, de l'arc au tablier
                for e in (-1.5, 1.5): F.plan([P(a - 0.09, w, arc(a)), P(a + 0.09, w, arc(a)), P(a + e + 0.09, u(a) * 0.92, tab(a) - 0.3), P(a + e - 0.09, u(a) * 0.92, tab(a) - 0.3)], ACIER, N)


def peniche(F, axe, l, large, coque, roof, terrasse=False, eau=EAU):
    """Péniche amarrée, faite pour se reconnaître de l'autre rive (T506) : étrave relevée et pincée, large bande claire à hublots, long roof à fenêtres blanches, haute timonerie
    vitrée à toit débordant, cheminée, mât et pavillon, taud ou parasols de pont, bacs de verdure ; aucun nom."""
    P = lambda t, u, z: (*axe(t, u), z); W = large / 2; Z = eau; C = [(-l / 2, 0.55, 1.75), (-l / 2 + 2.2, 0.95, 1.5), (0.0, 1.0, 1.35), (l / 2 - 6, 1.0, 1.55), (l / 2 - 2.2, 0.72, 1.95), (l / 2, 0.06, 2.5)]; o = axe(0, 0); ds = tuple(q - p for p, q in zip(o, axe(0, 1))); dt = tuple(q - p for p, q in zip(o, axe(1, 0)))
    BLANC, NOIR, VITRE = (236, 232, 220), (46, 48, 52), (58, 70, 80); pont = 1.3
    for (a, ka, ha), (b, kb, hb) in zip(C, C[1:]):
        for s in (-1, 1):
            N = (ds[0] * s + dt[0] * (ka - kb), ds[1] * s + dt[1] * (ka - kb), 0)
            for u0, u1, c in ((0.0, 0.62, coque), (0.62, 0.9, BLANC), (0.9, 1.0, NOIR)): F.plan([P(a, W * ka * s * (1 + 0.05 * u0), Z - 0.1 + (ha + 0.1) * u0), P(b, W * kb * s * (1 + 0.05 * u0), Z - 0.1 + (hb + 0.1) * u0), P(b, W * kb * s * (1 + 0.05 * u1), Z - 0.1 + (hb + 0.1) * u1), P(a, W * ka * s * (1 + 0.05 * u1), Z - 0.1 + (ha + 0.1) * u1)], c, N)
        F.plan([P(a, -W * ka, Z + pont), P(b, -W * kb, Z + pont), P(b, W * kb, Z + pont), P(a, W * ka, Z + pont)], (138, 112, 84), (0, 0, 1))
    F.plan([P(-l / 2, -W * 0.55, Z - 0.1), P(-l / 2, W * 0.55, Z - 0.1), P(-l / 2, W * 0.55, Z + 1.75), P(-l / 2, -W * 0.55, Z + 1.75)], coque, (-dt[0], -dt[1], 0))
    def boite(t0_, t1_, w, z0, z1, c, h=None):
        for s in (-1, 1): F.plan([P(t0_, w * s, z0), P(t1_, w * s, z0), P(t1_, w * s, z1), P(t0_, w * s, z1)], c, (ds[0] * s, ds[1] * s, 0))
        for t, s in ((t0_, -1), (t1_, 1)): F.plan([P(t, -w, z0), P(t, w, z0), P(t, w, z1), P(t, -w, z1)], c, (dt[0] * s, dt[1] * s, 0))
        F.plan([P(t0_, -w, z1), P(t1_, -w, z1), P(t1_, w, z1), P(t0_, w, z1)], h or c, (0, 0, 1))
    def baies(t0_, t1_, w, z0, z1, c):
        for s in (-1, 1): F.plan([P(t0_, w * s, z0), P(t1_, w * s, z0), P(t1_, w * s, z1), P(t0_, w * s, z1)], c, (ds[0] * s, ds[1] * s, 0))
    a, b = -l / 2 + 8.5, l / 2 - 8; boite(a, b, W * 0.72, Z + pont, Z + 2.75, roof, (204, 202, 194)); boite(a - 0.25, b + 0.25, W * 0.79, Z + 2.75, Z + 2.87, BLANC); n = int((b - a) / 2.6)
    for i in range(n): t = a + 0.75 + i * (b - a) / n; baies(t - 0.12, t + 1.42, W * 0.725, Z + 1.68, Z + 2.52, BLANC); baies(t, t + 1.3, W * 0.73, Z + 1.78, Z + 2.42, VITRE)
    c, d = -l / 2 + 2.4, -l / 2 + 6.8; boite(c, d, W * 0.62, Z + pont, Z + 4.1, BLANC); boite(c - 0.45, d + 0.45, W * 0.76, Z + 4.1, Z + 4.28, NOIR); baies(c + 0.25, d - 0.25, W * 0.625, Z + 2.7, Z + 3.8, VITRE); baies(c, d, W * 0.625, Z + pont, Z + 2.1, coque)
    for t, s in ((c - 0.01, -1), (d + 0.01, 1)): F.plan([P(t, -W * 0.52, Z + 2.9), P(t, W * 0.52, Z + 2.9), P(t, W * 0.52, Z + 3.8), P(t, -W * 0.52, Z + 3.8)], VITRE, (dt[0] * s, dt[1] * s, 0))
    x, y = axe(d + 1.0, 0.5); F.prisme(x, y, 0.26, 0.2, Z + pont, Z + 4.7, 6, NOIR, True); x, y = axe(b + 1.6, 0); F.prisme(x, y, 0.09, 0.04, Z + pont, Z + 7.6, 4, BLANC); x, y = axe(-l / 2 + 0.3, 0); F.prisme(x, y, 0.04, 0.03, Z + 1.6, Z + 4.0, 3, BLANC)
    for k, g in enumerate(((36, 62, 128), BLANC, (190, 46, 44))):
        for s in (-1, 1): F.plan([P(-l / 2 + 0.3 - 0.45 * k, 0, Z + 3.1), P(-l / 2 - 0.15 - 0.45 * k, 0, Z + 3.1), P(-l / 2 - 0.15 - 0.45 * k, 0, Z + 3.95), P(-l / 2 + 0.3 - 0.45 * k, 0, Z + 3.95)], g, (ds[0] * s, ds[1] * s, 0))
    for t in ([a + 3, a + 7.5, a + 12] if terrasse else []): x, y = axe(t, 0); F.prisme(x, y, 0.05, 0.05, Z + 2.87, Z + 4.9, 4, (200, 196, 186)); F.prisme(x, y, 1.6, 0.08, Z + 4.6, Z + 5.3, 6, (226, 214, 186))
    if not terrasse:                                                           # taud de toile tendu sur quatre montants
        boite(b - 8.0, b - 1.2, W * 0.74, Z + 4.75, Z + 4.95, (232, 224, 200))
        for t in (b - 7.8, b - 1.4):
            for s in (-1, 1): x, y = axe(t, W * 0.66 * s); F.prisme(x, y, 0.05, 0.05, Z + 2.87, Z + 4.75, 3, BLANC)
    for i in range(4): t = a + (2.0 if terrasse else 0.8) + i * 3.4; boite(t, t + 1.3, W * 0.3, Z + 2.87, Z + 3.45, (86, 112, 58)) if not terrasse or i == 3 else None