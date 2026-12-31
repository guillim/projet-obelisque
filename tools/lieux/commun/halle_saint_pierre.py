"""La halle Saint-Pierre, façade seule (T1245) : halle de fer et de brique, verrières en arcades, nef relevée par un lanterneau. Dessin d'après la
description écrite de la spécification du quartier ; emprise 45 × 82 m d'OpenStreetMap, hauteurs et nombre de travées ESTIMÉS.
Repère local : origine au milieu de l'emprise, façade principale vers -x (ouest du lieu), z 0 = sol au pied de la façade. Interface : `monument_cuit.py`."""
import math

from monument_cuit import BRIQUE, FER, PIERRE, SOMBRE, VERRE, ZINC, Monument

HX, HY = 22.5, 41.0
# hauteurs (estimées) : socle, appui et naissance des baies, corniche, rive et faîte des bas-côtés, haut du lanterneau, faîte de la nef
SOCLE, APPUI, NAISSANCE, CORNICHE = 1.1, 1.4, 5.0, 9.4
NEF, Z_BAS, Z_HAUT, FAITE = 8.5, 12.4, 14.6, 17.2
# saillie du socle, sur lequel passe le solide : le mur est 8 cm derrière
SAILLIE, SOUS = 0.08, -2.6
BRIQUE_SOMBRE, VERRE_TOIT = (142, 76, 60), (74, 92, 104)


class Halle(Monument):
    def masses(self): return [([(-HX, -HY), (HX, -HY), (HX, HY), (-HX, HY)], SOUS, CORNICHE + 0.6), ([(-NEF, -HY + 0.1), (NEF, -HY + 0.1), (NEF, HY - 0.1), (-NEF, HY - 0.1)], CORNICHE, Z_HAUT + 1.2)]

    def solides(self, tag='zone-pavillon'): self.R.solide(0, 0, HX, HY, tag, round(self.z + CORNICHE + 0.6, 2))

    def facade(self, m, demi, n, vitree=True):
        """`n` travées sur 2 × `demi` mètres, le plan `m` pris au nu du mur."""
        l = 2 * demi / n; w = l / 2 - 0.85; e = 0.55; U = [-demi + l * (i + 0.5) for i in range(n)]; prof = 0.45
        self.quad(m, -demi, SOUS, demi, SOCLE, PIERRE, SAILLIE)
        # les angles ouest appartiennent à la grande façade : les petites s'arrêtent à son mur
        ga, dr = (-demi, demi) if demi == HY else (-demi + SAILLIE, demi) if vitree else (-demi, demi - SAILLIE); self.Q.plan([self.P(*m, u, SOCLE, d) for u, d in ((ga, 0), (dr, 0), (dr, SAILLIE), (ga, SAILLIE))], PIERRE, (0, 0, 1))
        if vitree: self.percer(m, -demi, demi, SOCLE, CORNICHE, [(u, w, APPUI, NAISSANCE) for u in U], BRIQUE, PIERRE, prof, nuance=lambda i: 0.8 + 0.09 * (i * 5 % 7))
        else:
            # côté de service : mur plein, les seuls pilastres
            self.quad(m, -demi, SOCLE, demi, CORNICHE, BRIQUE)
        for i, u in enumerate(U if vitree else ()):
            # menuiserie de fer : deux montants, la traverse à la naissance, une traverse basse
            f = lambda u0, z0, u1, z1, d=0.06, c=FER: self.quad(m, u + u0, z0, u + u1, z1, c, d - prof)
            h = math.sqrt(w * w - (w / 3) ** 2)
            for s in (-1, 1): f(s * w / 3 - 0.07, APPUI, s * w / 3 + 0.07, NAISSANCE + h - 0.03)
            f(-w, NAISSANCE - 0.1, w, NAISSANCE + 0.12, 0.09); f(-w, APPUI + 1.75, w, APPUI + 1.87, 0.09)
            # archivolte de pierre, clef
            A = lambda r, j, d: self.P(*m, u - r * math.cos(math.pi * j / 6), NAISSANCE + r * math.sin(math.pi * j / 6), d)
            for j in range(6): self.Q.plan([A(w, j, 0.03), A(w, j + 1, 0.03), A(w + 0.36, j + 1, 0.03), A(w + 0.36, j, 0.03)], PIERRE, (*m[2], 0))
            self.quad(m, u - 0.24, NAISSANCE + w - 0.02, u + 0.24, NAISSANCE + w + 0.62, PIERRE, 0.06)
        for i in range(n + 1):
            a, b = max(-demi, -demi + l * i - e), min(demi, -demi + l * i + e)
            self.quad(m, a, SOCLE, b, CORNICHE, BRIQUE, 0.04, 0.82); self.quad(m, a, NAISSANCE - 0.18, b, NAISSANCE + 0.2, PIERRE, 0.07)
        # corniche de pierre, chéneau de fer
        for a, b, d, c, faces in ((0, 0.35, 0.3, PIERRE, 'fb'), (0.35, 0.6, 0.34, FER, 'fbh')):
            e = d if demi == HY else 0.0; self.caisse(m, ga - e, CORNICHE + a, dr + e, CORNICHE + b, d, c, faces + ('gd' if e else 'd' if vitree else 'g'))

    def construire(self):
        Q = self.lot('halle'); s = SAILLIE; x, y = HX - s, HY - s
        self.facade(((-x, 0), (0, -1), (-1, 0)), HY, 12); self.facade(((0, -y), (1, 0), (0, -1)), HX, 6); self.facade(((0, y), (-1, 0), (0, 1)), HX, 6, False)
        # derrière, un mur de clôture
        zr = CORNICHE + 0.6; self.boite(-x, -y, HX, y, SOUS, zr, BRIQUE_SOMBRE, 'e'); self.boite(-x, -HY, HX, -y, SOUS, SOCLE, PIERRE, 'e'); self.boite(-x, y, HX, HY, SOUS, SOCLE, PIERRE, 'e')
        for k in (-1, 1):
            # bas-côté, puis lanterneau vitré et versant de la nef
            b = HX if k > 0 else x; P = lambda a, v, z: (k * a, v, z); pente = lambda a: zr + (Z_BAS - zr) * (b - a) / (b - NEF)
            Q.plan([P(b, -y, zr), P(b, y, zr), P(NEF, y, Z_BAS), P(NEF, -y, Z_BAS)], ZINC, (0, 0, 1)); self.boite(min(k * NEF, 0), -y, max(k * NEF, 0), y, Z_BAS, Z_HAUT, FER, 'e' if k > 0 else 'o')
            r = NEF + 0.7; zb = Z_HAUT - 0.7 * (FAITE - Z_HAUT) / NEF
            Q.plan([P(r, -y - 0.3, zb), P(r, y + 0.3, zb), P(0, y + 0.3, FAITE), P(0, -y - 0.3, FAITE)], ZINC, (0, 0, 1)); Q.plan([P(r, -y - 0.3, zb - 0.2), P(r, y + 0.3, zb - 0.2), P(r, y + 0.3, zb), P(r, -y - 0.3, zb)], FER, (k, 0, 0)); Q.plan([P(r, -y - 0.3, zb - 0.2), P(r, y + 0.3, zb - 0.2), P(NEF, y + 0.3, Z_HAUT - 0.2), P(NEF, -y - 0.3, Z_HAUT - 0.2)], SOMBRE, (0, 0, -1))
            for i in range(12):
                v = -HY + 82 / 12 * (i + 0.5); Q.plan([P(NEF + 0.04, v - 2.9, Z_BAS + 0.35), P(NEF + 0.04, v + 2.9, Z_BAS + 0.35), P(NEF + 0.04, v + 2.9, zb - 0.25), P(NEF + 0.04, v - 2.9, zb - 0.25)], VERRE, (k, 0, 0), 0.85 + 0.1 * (i * 3 % 4))
                if i % 2 == 0: Q.plan([P(a, v + d, pente(a) + 0.05) for a, d in ((18.5, -1.9), (18.5, 8.7), (12.0, 8.7), (12.0, -1.9))], VERRE_TOIT, (0, 0, 1))
            for w in (-1, 1):
                v = w * y; nn = (0, w, 0); Q.plan([P(b, v, zr), P(NEF, v, zr), P(NEF, v, Z_BAS)], BRIQUE, nn)
        for w in (-1, 1):
            # pignon de la nef : une grande verrière en éventail
            m = ((0, w * y), (w, 0), (0, w)); self.Q.plan([self.P(*m, u, z) for u, z in ((-NEF, zr), (NEF, zr), (NEF, Z_HAUT), (0, FAITE), (-NEF, Z_HAUT))], BRIQUE, (0, w, 0)); r = 5.2
            for g, z, c, d in ((r + 0.45, 10.35, PIERRE, 0.05), (r, 10.6, VERRE, 0.09)): self.Q.plan([self.P(*m, g * math.cos(math.pi * i / 10), z + g * math.sin(math.pi * i / 10), d) for i in range(11)], c, (0, w, 0))
            for a in (45, 90, 135):
                ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a)); self.Q.plan([self.P(*m, r0 * ca + q * sa * 0.09, 10.6 + r0 * sa - q * ca * 0.09, 0.13) for r0, q in ((0.4, -1), (r - 0.1, -1), (r - 0.1, 1), (0.4, 1))], FER, (0, w, 0))
            for q in (-1, 1): self.Q.plan([self.P(*m, u, z, 0.3) for u, z in ((q * (NEF + 0.7), Z_HAUT - 0.62), (q * (NEF + 0.7), Z_HAUT - 0.2), (0, FAITE + 0.02), (0, FAITE - 0.42))], FER, (0, w, 0))
