"""Commerces de trottoir (T260 à T302, sortis de la rue Royale en T363) : terrasses de café, baraques et bouquets de fleurs. Pièces droites
(axe y) : ailleurs, les dessiner dans un `Repere` (repere.py), qui tourne le dessin et le solide."""
import math

from mobilier_rue import VERT, VERT_C
from zones_outils import lin

# T302 : gain des pans de toit et de banne des baraques tournés vers la chaussée, à l'ombre portée puis au soleil rasant
DOS = ((2.7, 2.15, 1.5), (1.9, 1.7, 1.35))
FLEURS = [(222, 92, 134), (240, 200, 70), (204, 50, 46), (244, 240, 232), (150, 100, 190), (240, 142, 58), (232, 150, 176), (250, 226, 120)]
# T302 (B652) : les fleurs sont des cartes découpées sur la feuille des platanes (`z-feuilles`, zones_royale_platanes.py) : une
# gerbe par variété (`TUILES` : têtes rondes, épis, petites fleurs, tulipes), que la couleur du sommet teinte, devant une touffe de
# feuilles. Les cartes rejoignent les houppiers de la place une fois ceux-ci créés (`BOUQ`) : ni maillage ni appel de plus.
TUILES, SEAUX = (0, 3, 0, 2, 1, 3, 2, 1), ((36, 58, 42), (26, 26, 28), (112, 116, 118))
TOILES_CAFE = ((168, 36, 42), (30, 92, 72))
VERTS = ((0.95, 1.05, 0.8), (1.15, 1.2, 0.85), (0.8, 1.0, 0.85))


class Commerces:
    """`F` : relief du mobilier ; `solide`, `mobilier` : listes du lieu. Les cartes de fleurs s'accumulent dans `bouquets`, à verser dans un
    maillage de houppiers (`for q in bouquets: houppiers.fleur(*q)`) : ni maillage ni appel de plus."""
    def __init__(self, F, solide, mobilier): self.F, self.solide, self.mobilier, self.bouquets = F, solide, mobilier, []

    def touffe(self, x, y, z, l, h, k, vers, n=2, deux=False):
        """Feuillage d'une potée ou d'un bouquet : `n` cartes de touffe, croisées ou une seule de face."""
        a0 = math.atan2(vers[0], -vers[1])
        for s in range(n): self.bouquets.append((x, y, z, l, h, a0 + (0.0 if n == 1 else 0.75 if s else -0.75) + 0.3 * ((k * 29 % 7) / 6 - 0.5), (k + s) % 2, VERTS[k % 3], vers, (k + s) % 2 == 0, deux))
    def gerbe(self, x, y, z, l, h, k, g, vers, deux=False):
        """Deux cartes de fleurs croisées de la variété `g`, tournées vers le chaland."""
        c = [v * 1.12 for v in lin(FLEURS[g % len(FLEURS)])]; a0 = math.atan2(vers[0], -vers[1])
        for s in (-1, 1): self.bouquets.append((x, y, z, l, h, a0 + s * 0.7 + 0.3 * ((k * 29 % 7) / 6 - 0.5), 2 + TUILES[g % len(TUILES)], c, vers, s > 0, deux))
    def seau(self, x, y, z, k, g, rr=0.15, vers=(-1, 0)):
        """Botte de fleurs coupées dans son seau (T302) : seau court à quatre pans, feuillage derrière, gerbe plus large que le seau
        (les voisines se recouvrent) ; taille, hauteur et place tirées de `k`, variété `g` partagée par les seaux voisins."""
        a, b = (k * 37 % 11) / 10.0, (k * 53 % 7) / 6.0; t = TUILES[g % len(TUILES)]
        x += 0.1 * (a - 0.5); y += 0.14 * (b - 0.5); rr *= 0.85 + 0.4 * a; zs = z + 0.2 + 0.08 * b
        self.F.prisme(x, y, rr * 0.8, rr, z, zs, 4, SEAUX[(k // 3) % 3], rot=k * 0.9)
        hh = (0.46 + 0.26 * b) * (1.35 if t == 1 else 1.15 if t == 3 else 1.0)
        self.touffe(x - 0.04 * vers[0], y - 0.04 * vers[1], zs - 0.1, 0.5 + 0.14 * a, hh * 0.72, k, vers, 1)
        self.gerbe(x, y, zs - 0.06, 0.52 + 0.2 * a, hh, k, g, vers)
    def hutte(self, x0, y0, x1, y1, teinte):
        """Baraque du marché aux fleurs, ouverte vers l'église : poteaux et soubassement de bois vert, fond clair garni de plantes, toit à
        deux pans, auvent rayé, seaux de fleurs en trois gradins. Aucune enseigne."""
        F, solide, mobilier = self.F, self.solide, self.mobilier
        n = max(2, int(round((y1 - y0) / 2.9))); pas = (y1 - y0) / n; xf, xm = x0 - 1.5, (x0 + x1) / 2
        def dos(pts, c, vers):
            """Pan de toit ou de banne tourné vers la chaussée (T302) : le soleil de l'après-midi le rase ou la baraque le lui cache, et
            il sortait bleu marine ; il reçoit le ciel et le renvoi des façades de l'est, en plein soleil (`DOS`, gain par canal)."""
            k = F.n(); F.plan(pts, c, vers); col = F.a['color']; g = DOS[0] if any(abs(v - p) > 1e-9 for v, p in zip(col[k * 3:k * 3 + 3], lin(c))) else DOS[1]
            for j in range(k * 3, len(col)): col[j] *= g[j % 3]
        F.bloc(x0 + 1.1, y0, x1, y1, 0, 2.5, VERT, 'noes'); F.plan([(x0 + 1.09, y0 + 0.1, 0.9), (x0 + 1.09, y1 - 0.1, 0.9), (x0 + 1.09, y1 - 0.1, 2.4), (x0 + 1.09, y0 + 0.1, 2.4)], (206, 196, 168), (-1, 0, 0), 1.25)
        for yy, v in ((y0, -1), (y1, 1)): F.plan([(x0, yy, 0), (x0 + 1.1, yy, 0), (x0 + 1.1, yy, 2.5), (x0, yy, 2.5)], VERT, (0, v, 0)); F.plan([(x0, yy, 0), (x0 + 1.1, yy, 0), (x0 + 1.1, yy, 2.5), (x0, yy, 2.5)], VERT_C, (0, -v, 0)); F.plan([(x0 - 0.2, yy, 2.5), (x1 + 0.2, yy, 2.5), (xm, yy, 3.35)], VERT_C, (0, v, 0))
        F.plan([(x0 - 0.3, y0 - 0.25, 2.45), (x0 - 0.3, y1 + 0.25, 2.45), (xm, y1 + 0.25, 3.4), (xm, y0 - 0.25, 3.4)], (92, 104, 104), (-1, 0, 2)); dos([(x1 + 0.3, y0 - 0.25, 2.45), (x1 + 0.3, y1 + 0.25, 2.45), (xm, y1 + 0.25, 3.4), (xm, y0 - 0.25, 3.4)], (92, 104, 104), (1, 0, 2))
        for i in range(n + 1): F.bloc(x0 - 0.05, y0 + i * pas - 0.06, x0 + 0.07, y0 + i * pas + 0.06, 0, 2.5, VERT_C, 'snoe')
        nr = int((y1 - y0) / 0.6)
        for i in range(nr):                                                      # auvent rayé, deux faces, et son lambrequin
            ya, yb = y0 + (y1 - y0) * i / nr, y0 + (y1 - y0) * (i + 1) / nr; t = teinte if i % 2 == 0 else (240, 234, 216)
            F.plan([(x0, ya, 2.5), (x0, yb, 2.5), (xf, yb, 2.12), (xf, ya, 2.12)], t, (-1, 0, 2)); F.plan([(x0, ya, 2.48), (x0, yb, 2.48), (xf, yb, 2.1), (xf, ya, 2.1)], t, (1, 0, -2), 1.15); F.plan([(xf, ya, 2.12), (xf, yb, 2.12), (xf, yb, 1.94), (xf, ya, 1.94)], t, (-1, 0, 0))
        F.bloc(x0 - 1.3, y0 + 0.15, x0 - 0.7, y1 - 0.15, 0, 0.22, (134, 104, 72), 'hsno'); F.bloc(x0 - 0.7, y0 + 0.15, x0 - 0.05, y1 - 0.15, 0, 0.55, (134, 104, 72), 'hsno')
        for i in range(int((y1 - y0 - 0.5) / 0.5)):
            yy = y0 + 0.45 + i * 0.5; k = i * 5 + int(y0); g = (i + int(y0)) // 3      # T302 : une variété pour trois seaux, des manques
            if (k * 7) % 11: self.seau(x0 - 1.0, yy, 0.22, k, g)
            if (k * 5 + 3) % 9: self.seau(x0 - 0.4, yy + 0.2, 0.55, k + 3, g * 3 + 2)
            hp = 0.22 + 0.13 * ((k * 7) % 5) / 4                                 # étagère du fond : potées de hauteurs inégales
            F.prisme(x0 + 0.85, yy, 0.1, 0.13, 0.95, 1.12, 4, (170, 96, 66)); self.touffe(x0 + 0.85, yy, 1.04, 0.5, 0.34 + 1.6 * hp, k, (-1, 0))
            if i % 3 != 1: self.gerbe(x0 + 0.83, yy, 1.1, 0.44, 0.3 + 1.6 * hp, k + 1, k + i // 2, (-1, 0))
        F.bloc(x0 + 0.5, y0 + 0.1, x0 + 1.09, y1 - 0.1, 0.0, 0.95, (150, 120, 84), 'ho')
        # T302 : le dos, vu du trottoir et de la chaussée, n'est plus une caisse verte : poteaux, soubassement à panneaux, baies
        # ouvertes sur l'intérieur sombre (tablette garnie de potées, volets rabattus à l'équerre), baies closes à deux panneaux,
        # banne rayée comme devant, cagettes au pied
        xe, CAG = x1, (150, 120, 84)
        for i in range(n + 1): F.bloc(xe, y0 + i * pas - 0.06, xe + 0.07, y0 + i * pas + 0.06, 0, 2.5, VERT_C, 'sne')
        for i in range(2 * n):
            ya, yb = y0 + pas * i / 2, y0 + pas * (i + 1) / 2; t = teinte if i % 2 == 0 else (240, 234, 216)
            dos([(xe, ya, 2.5), (xe, yb, 2.5), (xe + 0.95, yb, 2.2), (xe + 0.95, ya, 2.2)], t, (1, 0, 3)); F.plan([(xe, ya, 2.48), (xe, yb, 2.48), (xe + 0.95, yb, 2.18), (xe + 0.95, ya, 2.18)], t, (-1, 0, -3), 1.15)
            F.plan([(xe + 0.95, ya, 2.2), (xe + 0.95, yb, 2.2), (xe + 0.95, yb, 2.04), (xe + 0.95, ya, 2.04)], t, (1, 0, 0))
        for i in range(n):
            ya, yb = y0 + i * pas + 0.06, y0 + (i + 1) * pas - 0.06; k = i * 3 + int(y0); q = xe + 0.012
            F.plan([(q, ya + 0.12, 0.12), (q, yb - 0.12, 0.12), (q, yb - 0.12, 0.8), (q, ya + 0.12, 0.8)], VERT_C, (1, 0, 0), 0.9)
            if (k * 7 + 3) % 5 < 2:                                              # baie close : deux panneaux
                ym = (ya + yb) / 2
                for a, b in ((ya + 0.12, ym - 0.05), (ym + 0.05, yb - 0.12)): F.plan([(q, a, 1.0), (q, b, 1.0), (q, b, 2.3), (q, a, 2.3)], VERT_C, (1, 0, 0), 0.9)
                continue
            F.plan([(q, ya + 0.3, 0.95), (q, yb - 0.3, 0.95), (q, yb - 0.3, 2.3), (q, ya + 0.3, 2.3)], (24, 32, 28), (1, 0, 0))
            F.bloc(xe, ya + 0.25, xe + 0.3, yb - 0.25, 0.87, 0.95, CAG, 'hbsne')
            for yy, v in ((ya + 0.3, 1), (yb - 0.3, -1)):                        # volets ouverts à l'équerre, deux faces
                vol = [(xe, yy, 0.95), (xe + 0.5, yy - v * 0.14, 0.95), (xe + 0.5, yy - v * 0.14, 2.3), (xe, yy, 2.3)]
                F.plan(vol, VERT_C, (0.3, -v, 0)); F.plan([(a, b + v * 0.02, c) for a, b, c in vol], VERT, (-0.3, v, 0))
            for j in range(4):                                                   # potées de la tablette, de hauteurs inégales
                yy = ya + 0.5 + (yb - ya - 1.0) * j / 3; hp = 0.3 + 0.2 * ((k + j * 3) % 4) / 3
                F.prisme(xe + 0.15, yy, 0.09, 0.12, 0.95, 1.09, 4, (170, 96, 66)); self.touffe(xe + 0.15, yy, 1.02, 0.62, hp + 0.32, k + j, (1, 0))
                if (j + k) % 3: self.gerbe(xe + 0.17, yy, 1.06, 0.58, hp + 0.46, k + j, k + j * 5, (1, 0))
            yc = ya + 0.5 + 0.6 * ((k * 3) % 4) / 3                              # cagettes au pied, l'une garnie
            F.bloc(xe + 0.1, yc, xe + 0.5, yc + 0.6, 0, 0.32, CAG, 'hsnoe'); F.bloc(xe + 0.12, yc + 0.72, xe + 0.52, yc + 1.3, 0, 0.3, (126, 98, 66), 'hsnoe')
            self.touffe(xe + 0.3, yc + 0.3, 0.26, 0.76, 0.56, k, (1, 0)); self.gerbe(xe + 0.32, yc + 0.3, 0.3, 0.68, 0.62, k, k * 3 + 1, (1, 0))
            self.gerbe(xe + 0.34, yc + 1.0, 0.26, 0.6, 0.5, k + 2, k * 5 + 2, (1, 0))
        solide((x0 - 1.35 + x1 + 0.6) / 2, (y0 + y1) / 2, (x1 + 0.6 - x0 + 1.35) / 2, (y1 - y0) / 2, 'zone-kiosque', 2.8); mobilier.append(['kiosque', round((x0 - 1.35 + x1 + 0.6) / 2, 2), round((y0 + y1) / 2, 2), 0])
    def terrasse(self, px, s, y0, y1, toile, rangs=(0.75, 2.05), chaises=None):
        """Terrasse de café le long d'un mur x = s·px (la rue du côté de 0) : grand store, tables rondes, chaises cannées, jardinières aux deux bouts.
        `toile` None (T553) : le store est celui de la boutique ; `rangs` : distances au mur des rangs de tables ; `chaises` : leurs deux couleurs (T931)."""
        F, solide, mobilier = self.F, self.solide, self.mobilier; x = lambda d: s * (px - d); prof = rangs[-1] + 0.65
        n = max(2, int(round((y1 - y0) / 2.0)))
        for i in range(n):
            ya, yb = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
            if toile:
                F.plan([(x(0.05), ya, 3.35), (x(0.05), yb, 3.35), (x(2.7), yb, 2.7), (x(2.7), ya, 2.7)], toile, (-s, 0, 2)); F.plan([(x(0.05), ya, 3.33), (x(0.05), yb, 3.33), (x(2.7), yb, 2.68), (x(2.7), ya, 2.68)], tuple(min(255, int(v * 1.15 + 14)) for v in toile), (s, 0, -2), 1.1)
                F.plan([(x(2.7), ya, 2.7), (x(2.7), yb, 2.7), (x(2.7), yb, 2.46), (x(2.7), (ya + yb) / 2, 2.38), (x(2.7), ya, 2.46)], toile, (-s, 0, 0), 0.92)
            for d in rangs:
                xt, yt = x(d), (ya + yb) / 2; F.prisme(xt, yt, 0.03, 0.03, 0.03, 0.72, 3, (40, 42, 44)); F.prisme(xt, yt, 0.1, 0.33, 0.7, 0.76, 6, (206, 200, 188), True)
                for sy in (-1, 1):                                               # chaise : assise, dossier rayé, pieds
                    yc = yt + sy * 0.62; a, b = xt - 0.2, xt + 0.2; c = (chaises or [(188, 60, 50), (206, 176, 116)])[(i + int(d)) % 2]
                    F.bloc(a, yc - 0.2, b, yc + 0.2, 0.43, 0.47, c, 'hsn'); q = yc + sy * 0.2; F.plan([(a, q, 0.47), (b, q, 0.47), (b, q + sy * 0.05, 0.88), (a, q + sy * 0.05, 0.88)], c, (0, 1, 0)); F.plan([(a, q, 0.47), (b, q, 0.47), (b, q + sy * 0.05, 0.88), (a, q + sy * 0.05, 0.88)], c, (0, -1, 0))
                    for xx in (a, b - 0.03): F.plan([(xx, yc - 0.18, 0), (xx, yc + 0.18, 0), (xx, yc + 0.18, 0.43), (xx, yc - 0.18, 0.43)], (150, 116, 74), (-1, 0, 0), 0.8); F.plan([(xx + 0.03, yc - 0.18, 0), (xx + 0.03, yc + 0.18, 0), (xx + 0.03, yc + 0.18, 0.43), (xx + 0.03, yc - 0.18, 0.43)], (150, 116, 74), (1, 0, 0), 0.8)
        for yy in (y0 - 0.35, y1 + 0.35):                                        # haies en bac
            xa, xb = sorted((x(0.1), x(prof - 0.1))); F.bloc(xa, yy - 0.22, xb, yy + 0.22, 0, 0.5, VERT, 'hsnoe'); F.bloc(xa + 0.05, yy - 0.18, xb - 0.05, yy + 0.18, 0.5, 1.15, (70, 104, 54), 'hsnoe')
        solide(x(prof / 2 + 0.05), (y0 + y1) / 2, prof / 2, (y1 - y0) / 2 + 0.55, 'zone-terrasse', 1.1); mobilier.append(['terrasse', round(x(prof / 2 + 0.05), 2), round((y0 + y1) / 2, 2), 0])
