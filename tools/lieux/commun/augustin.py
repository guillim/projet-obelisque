"""Boulevard Haussmann vers l'ouest et place Saint-Augustin (T454) : une croisée de rues, plus ses trois monuments en volumes simples et ses grilles. Cotes : docs/details-augustin.md. Le dessin fin des
monuments vient à l'étape suivante. Constructeur `augustin` ; pièces en plus dans `style.pieces` : `eglise`, `chapelle`, `cavaliere`, `grille`, et `style.sable` (contours en sable)."""
import math

import croisee as C
from repere import Repere
from sol_jardin import GRAIN_SABLE
from volumes import ARDOISE, CLAIR, OMBRE, PIERRE

FER, FONTE_ROUGE, PLOMB, CUIVRE, BRONZE, NOIR = (44, 52, 48), (150, 84, 62), (122, 134, 146), (112, 150, 128), (72, 104, 92), (52, 48, 46)
SABLE = (196, 182, 152)


def construire(nom, fiche):
    import json, os
    f = os.path.join(C.B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Augustin(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


def mur(R, pts, z0, z1, c, ferme=True, dessus=None):
    """Murs droits le long d'un contour dans le sens direct (la face à droite du parcours), et son toit plat."""
    n = len(pts)
    for i in range(n if ferme else n - 1):
        a, b = pts[i], pts[(i + 1) % n]; L = math.dist(a, b)
        if L > 0.05: R.plan([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], c, ((b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0))
    if dessus:
        m = (sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n)
        for i in range(n): R.plan([(*pts[i], z1), (*pts[(i + 1) % n], z1), (*m, z1)], dessus, (0, 0, 1))


def coupole(R, x, y, ray, z0, haut, n, rangs, c, haut_ray=0.0):
    """Coupole en `rangs` assises de `n` pans, fermée ou ouverte en haut (`haut_ray`)."""
    fin = math.acos(min(1.0, haut_ray / ray)); P = lambda k: (ray * math.cos(fin * k / rangs), z0 + haut * math.sin(fin * k / rangs) / math.sin(fin))
    for k in range(rangs):
        (r0, a), (r1, b) = P(k), P(k + 1)
        for i in range(n):
            u, v = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; q = [(x + r * math.cos(t), y + r * math.sin(t), z) for r, t, z in ((r0, u, a), (r0, v, a), (r1, v, b), (r1, u, b))]
            R.plan(q if r1 > 0.05 else q[:3], c if i % 2 else tuple(int(e * 0.93) for e in c), (math.cos((u + v) / 2), math.sin((u + v) / 2), (r0 - r1) / max(0.1, b - a)))


def pignon(R, x0, x1, y0, y1, z, dz, c, toit):
    """Comble à deux pans dont le faîte suit y, ses pignons aux deux bouts."""
    m = (x0 + x1) / 2
    for y, s in ((y0, -1), (y1, 1)): R.plan([(x0, y, z), (x1, y, z), (m, y, z + dz)], c, (0, s, 0))
    for x, s in ((x0, -1), (x1, 1)): R.plan([(x, y0, z), (x, y1, z), (m, y1, z + dz), (m, y0, z + dz)], toit, (s, 0, (x1 - x0) / 2 / dz))


def baie(R, x, y, w, z0, z1, c=NOIR, n=6):
    """Baie cintrée peinte, à 4 cm devant la façade (qui regarde vers -y)."""
    r = w / 2; R.plan([(x - r, y - 0.04, z0), (x + r, y - 0.04, z0), (x + r, y - 0.04, z1 - r), (x - r, y - 0.04, z1 - r)], c, (0, -1, 0))
    R.plan([(x + r * math.cos(math.pi * k / n), y - 0.04, z1 - r + r * math.sin(math.pi * k / n)) for k in range(n + 1)], c, (0, -1, 0))


class Augustin(C.Croisee):
    def _socle(self, R, x0, y0, x1, y1, h, tag='zone-pavillon'):
        R.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, tag, h); self.ombre_poly([R.p(x0, y0), R.p(x1, y0), R.p(x1, y1), R.p(x0, y1)], h)

    def p_eglise(self, q):
        """Église : façade vers -y, son milieu à l'origine ; nef qui s'élargit, quatre tourelles, coupole de 31 m à 70 m du front, lanterne de fonte."""
        R = self._place(q, self.V)
        # corps : de 18 m au front à 32 m à la croisée ; nef haute au milieu
        corps = [(-9.2, 0.6), (9.2, 0.6), (9.3, 17.8), (16.1, 45), (16.1, 80), (10.2, 85.7), (-9.8, 85.7), (-15.8, 80), (-15.8, 45), (-9.2, 17.8)]
        mur(R, corps, 0, 25, PIERRE, dessus=ARDOISE); mur(R, [(-7, 85), (7, 85), (6, 91.5), (2.8, 94.5), (-2.8, 94.5), (-6, 91.5)], 0, 30, PIERRE, dessus=ARDOISE)
        R.bloc(-7.2, 8, 7.2, 58, 25, 34, PIERRE, 'oe'); pignon(R, -7.2, 7.2, 8, 58, 34, 4.5, PIERRE, ARDOISE)
        for s in (-1, 1):
            for k in range(7): baie(Repere(R, s * (9.25 + 6.8 * (k + 0.5) / 7), 17.8 + 27.2 * (k + 0.5) / 7, s * (math.pi / 2 - math.atan2(6.8, 27.2))), 0, 0, 2.0, 9, 19)
        # front : trois arches, frise, rose sous un grand arc, fronton, deux tourillons
        R.bloc(-9.6, 0, 9.6, 8, 0, 33, PIERRE, 'snoe'); pignon(R, -9.6, 9.6, 0, 8, 33, 4.2, CLAIR, ARDOISE)
        for x in (-5.4, 0, 5.4): baie(R, x, 0, 3.9, 0.45, 9.2)
        R.bloc(-9.9, -0.35, 9.9, 0, 10.2, 11.0, CLAIR, 'hbsoe'); R.bloc(-8.4, -0.2, 8.4, 0, 11.6, 14.6, OMBRE, 'hbsoe'); R.bloc(-9.9, -0.4, 9.9, 0, 15.2, 16.0, CLAIR, 'hbsoe')
        baie(R, 0, 0, 13.4, 16.0, 31.2, OMBRE, 14); rond = lambda r, e, c: R.plan([(r * math.cos(math.pi * k / 10), -e, 23.6 + r * math.sin(math.pi * k / 10)) for k in range(20)], c, (0, -1, 0))
        rond(5.0, 0.08, CLAIR); rond(4.3, 0.12, (74, 82, 96)); rond(1.2, 0.16, CLAIR)
        R.bloc(-10.0, -0.45, 10.0, 0, 32.4, 33.2, CLAIR, 'hbsoe')
        for s in (-1, 1): R.prisme(s * 10.2, 1.4, 1.5, 1.4, 0, 34, 8, CLAIR); R.prisme(s * 10.2, 1.4, 1.7, 0.0, 34, 38, 8, ARDOISE)
        for k in range(3): R.bloc(-11.1, -1.5 + k * 0.4, 11.1, 0, k * 0.15, k * 0.15 + 0.15, CLAIR, 'hsoe')
        # croisée : chapelles, tourelles octogones, tambour, coupole à côtes, lanterne de fonte rouge
        for s in (-1, 1):
            R.prisme(s * 13.4, 70, 6.6, 6.6, 0, 30, 8, PIERRE); coupole(R, s * 13.4, 70, 6.6, 30, 5, 8, 2, PLOMB)
            for y in (55.8, 84.1): R.prisme(s * 14.3, y, 4.4, 4.4, 0, 30, 8, PIERRE); R.prisme(s * 14.3, y, 3.5, 3.5, 30, 40, 8, CLAIR); coupole(R, s * 14.3, y, 3.7, 40, 5, 8, 2, PLOMB)
        R.prisme(0, 70, 15.4, 15.4, 25, 44, 16, PIERRE); R.prisme(0, 70, 16.0, 16.0, 44, 45.2, 16, CLAIR, True)
        for i in range(16): a = math.pi * (i + 0.5) / 8; baie(Repere(R, 15.15 * math.sin(a), 70 - 15.15 * math.cos(a), a), 0, 0, 3.0, 35, 42.5)
        coupole(R, 0, 70, 14.4, 45.2, 23, 32, 6, PLOMB, 2.6)
        R.prisme(0, 70, 2.9, 2.9, 67.6, 69, 12, CLAIR, True); R.prisme(0, 70, 1.9, 1.7, 69, 75.5, 8, FONTE_ROUGE); R.prisme(0, 70, 2.3, 2.3, 75.5, 76, 8, FONTE_ROUGE, True); R.prisme(0, 70, 1.5, 0.12, 76, 80, 8, FONTE_ROUGE)
        for a, b in ((-0.08, 0.08), (-0.7, 0.7)): R.bloc(a, 69.92, b, 70.08, 80 if b < 0.5 else 81.7, 83 if b < 0.5 else 81.9, FONTE_ROUGE, 'hsnoe')
        self._socle(R, -11.9, 0, 11.9, 18, 33); self._socle(R, -16, 18, 16, 60, 26); self._socle(R, -19, 57, 19, 94, 45)

    def p_chapelle(self, q):
        """Chapelle au fond d'un enclos : pavillon d'entrée à fronton vers -y, deux galeries à pignons, chapelle à portique et coupole basse."""
        R = self._place(q, self.V); a = 17.4
        R.bloc(-a, 0, a, 6.5, 0, 6.2, PIERRE, 'snoe'); R.bloc(-a, 0, a, 6.5, 6.2, 6.7, CLAIR, 'hbsnoe'); R.bloc(-4.6, -0.7, 4.6, 7.4, 0, 9.2, CLAIR, 'snoe'); pignon(R, -4.9, 4.9, -0.9, 7.6, 9.2, 1.9, CLAIR, PLOMB)
        R.bloc(-1.1, -0.78, 1.1, -0.7, 0.45, 4.3, FER, 'hsoe')
        for k in range(3): R.bloc(-2.6, -1.9 + k * 0.4, 2.6, -0.7, k * 0.15, k * 0.15 + 0.15, CLAIR, 'hsoe')
        for s in (-1, 1): baie(R, s * 14.4, 0, 4.2, 0.3, 5.6, OMBRE, 8)
        n = 9; pas = 30.0 / n
        for s in (-1, 1):                                                          # galeries : neuf travées à pignon chacune, tournées vers le jardin
            x0, x1 = sorted((s * a, s * (a - 5.2))); R.bloc(x0, 6.5, x1, 36.5, 0, 4.0, PIERRE, 'oe')
            for k in range(n):
                y0 = 6.5 + k * pas; T = Repere(R, s * a, y0 + pas / 2, s * math.pi / 2); baie(T, 0, 0, 2.2, 0.9, 3.9)
                for e in (-1, 1): R.plan([(x0, y0 + pas / 2, 5.6), (x1, y0 + pas / 2, 5.6), (x1, y0 + pas / 2 + e * pas / 2, 4.0), (x0, y0 + pas / 2 + e * pas / 2, 4.0)], CLAIR, (0, e, 1))
                for x, d in ((x0, -1), (x1, 1)): R.plan([(x, y0, 4.0), (x, y0 + pas, 4.0), (x, y0 + pas / 2, 5.6)], PIERRE, (d, 0, 0))
        mur(R, [(-a, 36.5), (-5.6, 36.5), (-5.6, 42), (5.6, 42), (5.6, 36.5), (a, 36.5), (a, 57), (-a, 57)], 0, 2.6, PIERRE)
        for x in (-4.2, -1.4, 1.4, 4.2): R.prisme(x, 36.2, 0.55, 0.46, 1.8, 8.0, 8, CLAIR)
        R.bloc(-5.4, 35.4, 5.4, 40.5, 0, 1.8, PIERRE, 'hsoe'); R.bloc(-5.4, 35.5, 5.4, 45, 8.0, 9.2, CLAIR, 'bsoe'); pignon(R, -5.6, 5.6, 35.3, 45, 9.2, 2.2, CLAIR, PLOMB); R.bloc(-5.4, 38.5, 5.4, 46, 0, 8.0, PIERRE, 'soe')
        R.bloc(-6.4, 45, 6.4, 56.5, 0, 12.5, PIERRE, 'snoe'); R.bloc(-6.8, 44.6, 6.8, 56.9, 12.5, 13.3, CLAIR, 'hbsnoe')
        for x, y in ((-6.4, 51.5), (6.4, 51.5), (0, 58)): R.prisme(x, y, 4.6, 4.6, 0, 9.0, 12, PIERRE); coupole(R, x, y, 4.6, 9.0, 3.0, 12, 2, CUIVRE)
        R.prisme(0, 51.5, 5.9, 5.9, 13.3, 14.6, 16, CLAIR); coupole(R, 0, 51.5, 5.8, 14.6, 3.6, 16, 3, CUIVRE, 1.0); R.prisme(0, 51.5, 1.0, 1.0, 18.1, 18.6, 8, CLAIR, True)
        self._socle(R, -a, -0.2, a, 57, 6.5); self._socle(R, -4.9, -0.9, 4.9, 0, 9); self._socle(R, -2.6, -1.9, 2.6, -0.7, 0.5); self._socle(R, -6.8, 44, 6.8, 57, 14); self._socle(R, -4.6, 57, 4.6, 62.6, 9); self.prendre(*R.p(0, -4), 3.0)

    def p_cavaliere(self, q):
        """Cavalière de bronze, épée levée, sur un socle de pierre ; le cheval va vers x. Une grille basse autour."""
        R = self._place(q, self.V); H = 2.8
        R.bloc(-2.0, -1.2, 2.0, 1.2, 0, 0.35, CLAIR, 'hsnoe'); R.bloc(-1.55, -0.75, 1.55, 0.75, 0.35, H - 0.2, CLAIR, 'snoe'); R.bloc(-1.7, -0.9, 1.7, 0.9, H - 0.2, H, CLAIR, 'hbsnoe'); R.bloc(-1.6, -0.6, 1.6, 0.6, H, H + 0.1, BRONZE, 'hsnoe')
        z = H + 0.1; c = BRONZE; V = lambda pts, w0, w1: [R.plan([(x, s * w, z + h) for (x, h), w in zip(pts, (w0, w0, w1, w1))], c, (0, s, 0)) for s in (-1, 1)]
        def membre(a, b, ra, rb):
            """Tige à quatre pans de a à b (x, y, z), rayons ra et rb."""
            d = [b[i] - a[i] for i in range(3)]; L = math.sqrt(sum(e * e for e in d)); d = [e / L for e in d]; u = (0.0, 1.0, 0.0) if abs(d[1]) < 0.9 else (1.0, 0.0, 0.0)
            v = (d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]); m = math.sqrt(sum(e * e for e in v)); v = [e / m for e in v]; w = (v[1] * d[2] - v[2] * d[1], v[2] * d[0] - v[0] * d[2], v[0] * d[1] - v[1] * d[0])
            P = lambda o, r, k: tuple(o[i] + r * (math.cos(math.pi * k / 3) * v[i] + math.sin(math.pi * k / 3) * w[i]) for i in range(3))
            for k in range(6): R.plan([(p[0], p[1], p[2] + z) for p in (P(a, ra, k), P(a, ra, k + 1), P(b, rb, k + 1), P(b, rb, k))], c, tuple(math.cos(math.pi * (k + 0.5) / 3) * v[i] + math.sin(math.pi * (k + 0.5) / 3) * w[i] for i in range(3)))
        membre((-0.95, 0, 1.5), (0.0, 0, 1.42), 0.42, 0.46); membre((0.0, 0, 1.42), (0.85, 0, 1.58), 0.46, 0.38); membre((-1.15, 0, 1.5), (-0.95, 0, 1.5), 0.2, 0.42); membre((0.85, 0, 1.58), (1.0, 0, 1.6), 0.38, 0.12)
        membre((0.7, 0, 1.7), (1.25, 0, 2.45), 0.33, 0.19); membre((1.15, 0, 2.5), (1.72, 0, 2.12), 0.2, 0.1); membre((-1.1, 0, 1.6), (-1.75, 0, 1.2), 0.12, 0.03)
        for a, b, d in (((-0.85, 0.2, 1.3), (-1.1, 0.2, 0.7), (-0.9, 0.2, 0.0)), ((-0.8, -0.2, 1.3), (-0.65, -0.2, 0.7), (-0.75, -0.2, 0.0)), ((0.75, 0.2, 1.35), (0.8, 0.2, 0.7), (0.75, 0.2, 0.0)), ((0.8, -0.2, 1.4), (1.35, -0.2, 1.05), (1.2, -0.2, 0.55))): membre(a, b, 0.17, 0.1); membre(b, d, 0.1, 0.08)
        membre((-0.05, 0, 1.75), (-0.08, 0, 2.55), 0.25, 0.27); membre((-0.08, 0, 2.55), (-0.04, 0, 2.98), 0.12, 0.17); membre((-0.04, 0, 2.98), (-0.04, 0, 3.12), 0.17, 0.03)
        for s in (-1, 1): membre((0.05, 0.25 * s, 1.85), (0.3, 0.46 * s, 1.4), 0.15, 0.12); membre((0.3, 0.46 * s, 1.4), (0.1, 0.46 * s, 0.85), 0.11, 0.08)
        membre((-0.05, -0.28, 2.45), (0.1, -0.5, 2.85), 0.1, 0.07); membre((0.1, -0.5, 2.85), (-0.15, -0.55, 3.75), 0.035, 0.01); membre((-0.05, 0.28, 2.45), (0.45, 0.1, 2.05), 0.1, 0.07)
        self._grille([R.p(*p) for p in ((-4.6, -2.6), (4.6, -2.6), (4.6, 2.6), (-4.6, 2.6), (-4.6, -2.6))], 0.9, False); R.solide(0, 0, 4.65, 2.65, 'zone-pavillon', 1.0); self.prendre(q['x'], q['y'], 5.2)
        self.ombre_poly([R.p(*p) for p in ((-1.6, -0.7), (1.6, -0.7), (1.6, 0.7), (-1.6, 0.7))], 5.0)

    def _grille(self, pts, h, solide=True):
        """Grille de fer : montants tous les 2,4 m, deux lisses, barreaux plats tous les 60 cm (à l'estime)."""
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b)
            if L < 0.3: continue
            R = Repere(self.F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide); n = max(1, round(L / 2.4))
            for z in (0.12, h - 0.16):
                for s in (-1, 1): R.plan([(0, 0.02 * s, z), (L, 0.02 * s, z), (L, 0.02 * s, z + 0.06), (0, 0.02 * s, z + 0.06)], FER, (0, s, 0))
            for k in range(n + 1): x = L * k / n; [R.plan([(x - 0.04, 0.03 * s, 0), (x + 0.04, 0.03 * s, 0), (x + 0.04, 0.03 * s, h + 0.08), (x - 0.04, 0.03 * s, h + 0.08)], FER, (0, s, 0)) for s in (-1, 1)]
            m = max(1, round(L / 0.6))
            for k in range(m): x = L * (k + 0.5) / m; R.plan([(x - 0.014, 0, 0.12), (x + 0.014, 0, 0.12), (x + 0.014, 0, h), (x - 0.014, 0, h)], FER, (0, 1 if k % 2 else -1, 0))
            if solide: R.solide(L / 2, 0, L / 2, 0.06, 'zone-borne', h)
            self.barres += [(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m) for k in range(m + 1)]

    def p_grille(self, q): self._grille([tuple(p) for p in q['pts']], q['haut'])

    def clore(self):
        """Les grilles d'abord : là où elles passent, rien d'autre ne ferme."""
        for q in self.st.get('pieces', []):
            if q['genre'] == 'grille': self.p_grille(q)
            if q['genre'] == 'eglise': R = self._place(q); self.barres += [R.p(-12 + 0.5 * k, -1.1) for k in range(49)]     # ses marches arrêtent
        self.st = {**self.st, 'pieces': [q for q in self.st.get('pieces', []) if q['genre'] != 'grille']}; super().clore()

    def fermer_rue(self, u, w):
        """La barrière basse de la rue du Havre d'un bout à l'autre, trottoirs compris : quatre fois moins de triangles que des potelets."""
        C.GA.barriere(Repere(self.F, *u, math.atan2(w[1] - u[1], w[0] - u[0]), self.solide), math.dist(u, w))

    def peindre_sol(self):
        super().peindre_sol(); Fe, p = self.Fe, self.p; s = Fe.lire(p, p.masque(self.st.get('sable', [])) & ~p.herbe)
        Fe.rgb[s] = [v * self.st.get('clarte', 1.2) * 0.9 for v in SABLE]; Fe.masque[s] = (0, 0, GRAIN_SABLE, 0); Fe.bruit(3.0, 0.03, 45)
