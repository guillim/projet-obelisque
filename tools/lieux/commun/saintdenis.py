"""T804 : lieu `saintdenis`, la porte Saint-Denis et la porte Saint-Martin, dessinées à la main dans le repère local
(x : en travers du boulevard, +x au sud ; y : le long du boulevard). Le reste est le brouillon ordinaire. Cotes et teintes :
docs/details-saintdenis.md. Aucune voiture ne passe sous les arcs : les baies se traversent à pied."""
import json, math, os, random

import caches as CA
from brouillon import Brouillon, DONNEES

# emprises des deux arcs dans le relevé, en coordonnées locales (x0, x1, y0, y1) : leurs bâtiments OSM et Ville sont retirés
EMPRISES = ((-21.0, -8.0, 65.0, 96.0), (-21.0, -10.0, 297.0, 323.0))


class Arc:
    """Un arc : mur d'épaisseur `d` et de largeur `l` percé de baies `(centre, demi-largeur, hauteur de naissance)`."""

    def __init__(self, B, cx, cy, l, d, h, pierre):
        self.B, self.V, self.cx, self.cy, self.l, self.d, self.h, self.pierre = B, B.V, cx, cy, l, d, h, pierre

    def P(self, s, p, z): return (self.cx + p, self.cy + s, z)

    def boite(self, s0, s1, p0, p1, z0, z1, c, faces='hsnoe', k=1.0):
        self.V.bloc(self.cx + p0, self.cy + s0, self.cx + p1, self.cy + s1, z0, z1, c, faces, k)

    def dalle(self, f, s0, s1, z0, z1, saillie, c, k=1.0):
        """Plaque en saillie sur la face `f` (+1 au sud, -1 au nord)."""
        a, b = sorted((f * self.d / 2, f * (self.d / 2 + saillie)))
        self.boite(s0, s1, a, b, z0, z1, c, 'hbsn' + ('e' if f > 0 else 'o'), k)

    def mur(self, baies, z_haut, rang=12):
        D, C = self.d / 2, self.pierre
        bords = [-self.l / 2]
        for s0, r, _ in baies: bords += [s0 - r, s0 + r]
        bords.append(self.l / 2)
        for f in (-1, 1):
            for a, b in zip(bords[::2], bords[1::2]):
                self.V.plan([self.P(a, f * D, 0), self.P(b, f * D, 0), self.P(b, f * D, z_haut), self.P(a, f * D, z_haut)], C, (f, 0, 0))
        for s0, r, zs in baies:
            pts = [(s0 - r * math.cos(math.pi * i / rang), zs + r * math.sin(math.pi * i / rang)) for i in range(rang + 1)]
            for (a, za), (b, zb) in zip(pts, pts[1:]):
                for f in (-1, 1):
                    self.V.plan([self.P(a, f * D, za), self.P(b, f * D, zb), self.P(b, f * D, z_haut), self.P(a, f * D, z_haut)], C, (f, 0, 0))
                self.V.plan([self.P(a, -D, za), self.P(b, -D, zb), self.P(b, D, zb), self.P(a, D, za)], C, (0, s0 - (a + b) / 2, zs - (za + zb) / 2), 0.86)
            for s, vers in ((s0 - r, 1), (s0 + r, -1)):
                self.V.plan([self.P(s, -D, 0), self.P(s, D, 0), self.P(s, D, zs), self.P(s, -D, zs)], C, (0, vers, 0), 0.9)
        for f in (-1, 1):
            s = f * self.l / 2
            self.V.plan([self.P(s, -D, 0), self.P(s, D, 0), self.P(s, D, z_haut), self.P(s, -D, z_haut)], C, (0, f, 0))

    def archivolte(self, s0, r, zs, large, c, rang=16, alterne=1.0):
        for f in (-1, 1):
            p = f * (self.d / 2 + 0.14)
            for i in range(rang):
                a, b = math.pi * i / rang, math.pi * (i + 1) / rang
                q = lambda t, rr: self.P(s0 - rr * math.cos(t), p, zs + rr * math.sin(t))
                self.V.plan([q(a, r), q(b, r), q(b, r + large), q(a, r + large)], c, (f, 0, 0), alterne if i % 2 else 1.0)

    def bandeau(self, z0, z1, saillie, c, k=1.0):
        """Corps de moulure qui fait le tour."""
        D, L = self.d / 2 + saillie, self.l / 2 + saillie
        self.boite(-L, L, -D, D, z0, z1, c, 'hbsnoe', k)

    def figures(self, f, s0, z0, largeur, haut, n, c, graine, saillie=0.45):
        """Bas-relief : `n` volumes serrés (corps et têtes) sur la face `f`, tirés d'une graine fixe."""
        alea = random.Random(graine)
        for _ in range(n):
            s = s0 + (alea.random() - 0.5) * largeur
            z = z0 + alea.random() * haut * 0.7
            h = haut * (0.22 + 0.18 * alea.random())
            w = min(largeur * 0.3, 0.25 + 0.35 * alea.random())
            p = saillie * (0.4 + 0.6 * alea.random())
            k = 0.88 + 0.24 * alea.random()
            x = self.cx + f * (self.d / 2 + p * 0.5)
            self.V.prisme(x, self.cy + s, w * 0.5, w * 0.3, z, z + h, 5, c, True, alea.random())
            self.V.prisme(x + f * 0.05, self.cy + s, w * 0.2, w * 0.14, z + h, z + h + w * 0.4, 5, c, True)

    def pile(self, s0, s1, demi):
        self.B.solide(self.cx, self.cy + (s0 + s1) / 2, demi, (s1 - s0) / 2, 'zone-pavillon', self.h)

    def ombre(self):
        x, y, D, L = self.cx, self.cy, self.d / 2, self.l / 2
        self.B.ombre_poly([(x - D, y - L), (x + D, y - L), (x + D, y + L), (x - D, y + L)], self.h)


def porte_saint_denis(B):
    pierre, relief, clair, or_, porte = (208, 194, 162), (184, 168, 138), (216, 204, 174), (196, 160, 74), (92, 88, 80)
    A = Arc(B, -14.05, 80.55, 24.65, 5.0, 25.0, pierre)
    A.ombre()
    A.mur([(0.0, 4.0, 11.35)], 20.4)
    A.archivolte(0.0, 4.0, 11.35, 0.8, clair)
    # impostes, soubassement
    for s0, s1 in ((-12.33, -4.0), (4.0, 12.33)):
        A.boite(s0 - 0.12, s1 + 0.12, -2.65, 2.65, 10.7, 11.35, clair, 'hbsnoe')
        A.boite(s0 - 0.12, s1 + 0.12, -2.62, 2.62, 0.0, 1.0, relief, 'hsnoe')
    for f in (-1, 1):
        for g in (-1, 1):
            s = g * 8.1
            # piédestal saillant, sa petite porte (fermée), puis la pyramide à trophées contre la face
            A.dalle(f, s - 2.5, s + 2.5, 0.0, 5.6, 1.15, pierre)
            A.dalle(f, s - 2.7, s + 2.7, 5.6, 6.3, 1.3, clair)
            x = f * (2.5 + 1.17)
            B.V.plan([A.P(s - 0.85, x, 0.0), A.P(s + 0.85, x, 0.0), A.P(s + 0.85, x, 3.3), A.P(s - 0.85, x, 3.3)], porte, (f, 0, 0))
            p = f * (2.5 + 0.3)
            pied, tete = 1.5, 0.35
            q = lambda u, z: A.P(s + u, p, z)
            B.V.plan([q(-pied, 6.3), q(pied, 6.3), q(tete, 19.2), q(-tete, 19.2)], clair, (f, 0, 0))
            for u in (-1, 1):
                B.V.plan([q(u * pied, 6.3), A.P(s + u * pied, f * 2.5, 6.3), A.P(s + u * tete, f * 2.5, 19.2), q(u * tete, 19.2)], relief, (0, u, 0))
            B.V.prisme(A.cx + p, A.cy + s, 0.3, 0.3, 19.2, 19.7, 6, relief, True)
            # figure assise au pied, trophées le long de la pyramide
            A.figures(f, s, 6.3, 3.0, 3.2, 5, relief, 11 * g + f, 1.0)
            A.figures(f, s, 9.0, 1.8, 4.5, 10, relief, 23 * g + f, 0.75)
            A.figures(f, s, 12.8, 1.0, 4.0, 5, relief, 37 * g + f, 0.65)
            # renommées des écoinçons
            A.figures(f, g * 3.5, 13.9, 2.2, 2.0, 5, relief, 41 * g + f)
        # grand bas-relief au-dessus de la baie, encadré
        A.dalle(f, -4.7, 4.7, 16.3, 19.7, 0.12, clair)
        A.dalle(f, -4.3, 4.3, 16.6, 19.4, 0.18, relief, 0.92)
        A.figures(f, 0.0, 16.6, 8.0, 3.0, 20, pierre, 53 + f, 0.5)
        # inscription « LUDOVICO MAGNO » en lettres de bronze doré : un trait par lettre, sans texte lisible
        for i, lettre in enumerate('LUDOVICO MAGNO'):
            if lettre != ' ': A.dalle(f, -5.2 + i * 0.75, -5.2 + i * 0.75 + 0.45, 21.3, 22.3, 0.2, or_)
        for u in range(-11, 12, 2):
            A.dalle(f, u * 1.05 - 0.25, u * 1.05 + 0.25, 22.8, 23.2, 0.55, clair)
    A.bandeau(20.4, 20.9, 0.3, clair)
    A.bandeau(20.9, 22.6, 0.08, pierre)
    A.bandeau(22.6, 23.2, 0.35, clair)
    A.bandeau(23.2, 23.6, 0.8, clair)
    A.bandeau(23.6, 25.0, 0.0, pierre, 0.97)
    # le mur à l'aplomb de sa face, les piédestaux à l'aplomb de leur saillie
    A.pile(-12.33, -4.0, 2.55)
    A.pile(4.0, 12.33, 2.55)
    for g in (-1, 1): A.pile(g * 8.1 - 2.55, g * 8.1 + 2.55, 3.65)


def porte_saint_martin(B):
    pierre, joint, relief, clair, attique = (132, 112, 85), (94, 78, 58), (116, 98, 74), (146, 126, 98), (172, 163, 143)
    A = Arc(B, -15.7, 309.65, 18.0, 5.0, 18.0, pierre)
    A.ombre()
    baies = [(-5.7, 1.25, 4.25), (0.0, 2.5, 7.5), (5.7, 1.25, 4.25)]
    A.mur(baies, 14.0)
    for s0, r, zs in baies:
        A.archivolte(s0, r, zs, 1.1 if r > 2 else 0.6, clair, 13 if r > 2 else 9, 0.82)
    piles = ((-9.0, -6.95), (-4.45, -2.5), (2.5, 4.45), (6.95, 9.0))
    # bossages : les assises de pierre vermiculée, un joint en creux tous les 62 cm
    for n in range(1, 17):
        z = n * 0.62
        for f in (-1, 1):
            for a, b in piles:
                x = f * 2.52
                B.V.plan([A.P(a, x, z), A.P(b, x, z), A.P(b, x, z + 0.07), A.P(a, x, z + 0.07)], joint, (f, 0, 0))
    for f in (-1, 1):
        for g in (-1, 1):
            # quatre bas-reliefs des écoinçons
            A.figures(f, g * 4.6, 10.0, 3.4, 3.6, 16, relief, 61 * g + f, 0.55)
        A.figures(f, 0.0, 12.4, 1.2, 1.4, 5, relief, 71 + f, 0.6)
        for u in range(-9, 10, 2):
            A.dalle(f, u * 0.92 - 0.2, u * 0.92 + 0.2, 14.3, 14.8, 0.5, clair)
        # panneau de l'inscription sur l'attique
        A.dalle(f, -5.8, 5.8, 15.6, 17.2, 0.1, attique, 1.06)
    A.bandeau(14.0, 14.8, 0.15, clair)
    A.bandeau(14.8, 15.2, 0.7, clair, 0.95)
    A.bandeau(15.2, 17.6, -0.1, attique)
    A.bandeau(17.6, 18.0, 0.2, attique, 1.05)
    for a, b in piles: A.pile(a, b, 2.5)


class SaintDenis(Brouillon):
    def __init__(self, nom, fiche, d):
        rep = fiche['paquet']['style']['repere']
        a = math.radians(rep[2])
        def local(p):
            dx, dy = p[0] - rep[0], p[1] - rep[1]
            return (dx * math.sin(a) - dy * math.cos(a), dx * math.cos(a) + dy * math.sin(a))
        def arc(b):
            x, y = (sum(c) / len(b['s']) for c in zip(*map(local, b['s'])))
            return any(x0 < x < x1 and y0 < y < y1 for x0, x1, y0, y1 in EMPRISES)
        super().__init__(nom, fiche, {**d, 'batiments': [b for b in d['batiments'] if not arc(b)]})

    def immeubles_pierre(self):
        super().immeubles_pierre()
        porte_saint_denis(self)
        porte_saint_martin(self)


def construire(nom, fiche):
    f = os.path.join(DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    sim, vie, mailles, *reste = SaintDenis(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()
    return (sim, vie, CA.retirer(nom, mailles), *reste)
