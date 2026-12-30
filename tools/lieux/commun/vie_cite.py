"""T825, `style.vie_cite` : la vie d'un quai et de son boulevard. Terrasses à vraies chaises (une barrière basse devant celles qui en ont), bancs et réverbères du relevé,
essences des arbres, et les gens arrêtés. Tout est en mètres du jeu ; le dessin et le solide se posent ensemble."""
import math

import numpy as np

from jardin import VERT
from mobilier_jardin import banc
from plan_lieu import points
from repere import Repere
from zones_outils import lin

ROTIN, PLATEAU, PIED, TOILE, BARRE = (214, 196, 160), (168, 150, 126), (40, 42, 44), (38, 66, 52), (150, 122, 74)
# trois silhouettes du même arbre : essence du relevé (`petit` : un jeune sous 10 m) -> lot ; puis par lot (largeur sur échelle, inclinaison la plus forte, teintes du dessous et du bois)
LOT = {'Populus': 'elances', 'petit': 'elances', 'Aesculus': 'ronds', 'Catalpa': 'ronds'}
LOTS = {'arbres-pres': (0.86, 0.07, {'bois': [1.6, 1.55, 1.4]}), 'elances': (0.6, 0.045, {'voute': [1.08, 1.1, 0.85], 'bois': [1.12, 1.12, 1.08]}), 'ronds': (1.08, 0.06, {'voute': [0.86, 0.95, 0.84], 'bois': [0.86, 0.8, 0.78]})}
JEUNE, PASSAGE = 10.0, 1.8


class VieCite:
    def __init__(self, B, c): self.B, self.c, self.l = B, c, B.rl.lieu; self.cap = lambda d: math.radians(d) - B.rl.a

    # ------------------------------------------------------------ terrasses
    def mur(self, x, y, h):
        """Distance (m) du point du trottoir au bâti, dans le dos du cap `h`."""
        return next((k * 0.05 for k in range(200) if self.B.p.lire(self.B.p.bati, x - math.cos(h) * k * 0.05, y - math.sin(h) * k * 0.05)), None)

    def terrasse(self, t):
        """{x, y : un point du trottoir devant la porte, cap : la rue vue du café, long, rangs : [m du mur], pas : entre deux tables, barriere : m du mur}. Les chaises ont le dos au
        mur ; chacune garde devant elle la place où l'on se lève, et le trottoir garde `PASSAGE` mètres."""
        B = self.B; h = self.cap(t['cap']); x, y = self.l(t['x'], t['y']); u = (-math.sin(h), math.cos(h)); e = t['long'] / 2
        a, b = (self.mur(x + u[0] * s, y + u[1] * s, h) for s in (-e, e)); h -= math.atan2(a - b, 2 * e); m = self.mur(x, y, h); R = Repere(B.F, x - math.cos(h) * m, y - math.sin(h) * m, h, B.solide); n = 0
        fond = max(t['rangs']) + 0.35 if 'barriere' not in t else t['barriere']
        assert all(not B.p.lire(B.p.chaussee, *R.p(fond + k, s)) for k in (0.3, PASSAGE) for s in (-e, 0, e)), ('trottoir trop étroit', t)
        T = round(t['long'] / t['pas'])
        for d in t['rangs']:
            for i in range(T):
                s = (i - (T - 1) / 2) * t['pas']; q = R.p(d, s)
                if not B.ok(*q, 0.33): continue
                R.prisme(d, s, 0.03, 0.03, 0.03, 0.72, 3, PIED); R.prisme(d, s, 0.1, 0.33, 0.7, 0.76, 10, PLATEAU, True); B.solide(*q, 0.33, 0.33, 'zone-gueridon', 0.76); B.prendre(*q, 0.33)
                for g in (-1, 1):
                    c = R.p(d - 0.05, s + g * 0.62)
                    if B.ok(*c, 0.27) and B.devant(*c, h): B.poser('chaise', *c, h, 0.27, 0.86, 'zone-chaise', ombre=(0.24, 0.24, 0.8, 0.5)); B.degager(*c, h); n += 1
        for s in (-1, 1) if 'barriere' in t else ():                               # deux longueurs, une entrée d'un mètre vingt au milieu, les bouts ouverts
            k, a = t['barriere'], (e - 0.6) / 2; m = s * (0.6 + a)
            R.bloc(k - 0.02, m - a, k + 0.02, m + a, 0.12, 0.78, TOILE, 'oe'); R.bloc(k - 0.03, m - a, k + 0.03, m + a, 0.78, 0.83, BARRE, 'hoesn')
            for v in (m - a, m + a): R.bloc(k - 0.15, v - 0.03, k + 0.15, v + 0.03, 0.0, 0.12, PIED, 'hoesn'); R.bloc(k - 0.02, v - 0.02, k + 0.02, v + 0.02, 0.12, 0.8, PIED, 'oesn')
            R.solide(k, m, 0.05, a, 'zone-barriere', 0.83); B.ombre(*R.p(k, m), 0.1, a, 0.8, 0.5)
            for v in np.arange(m - a, m + a + 0.1, 0.5): B.prendre(*R.p(k, v), 0.2)
        B.mobilier.append(['terrasse', *(round(v, 2) for v in R.p(t['rangs'][0], 0.0)), round(h, 2)]); print('terrasse %s : %d chaises' % (t['nom'], n))

    # ------------------------------------------------------------ bancs et réverbères du relevé
    def bancs(self):
        """Bancs à dossier, le dos à la bordure ou aux façades selon la place ; un banc derrière le parapet est sur la berge, hors d'atteinte : il n'est pas posé."""
        B = self.B
        for x, y, cap in self.c.get('bancs', []): B.banc_simple(*self.l(x, y), self.cap(cap))

    def reverberes(self):
        """Les réverbères du relevé [(x, y, cap de la bordure la plus proche)] ; ceux des façades et des cours du Palais n'en sont pas."""
        B = self.B; r = []; mur, pres = B.p.elargir(B.p.bati, 1.2), B.p.elargir(B.p.jouable, 12.0)
        for q in B.d['lampes']:
            x, y = points(q)[0]
            if not B.p.ici(x, y, 1) or not B.p.lire(pres, x, y) or B.p.lire(mur, x, y) or any(math.dist((x, y), v[:2]) < 6 for v in r): continue
            a = min(B.aretes, key=lambda a: math.dist(((a[0] + a[2]) / 2, (a[1] + a[3]) / 2), (x, y)) - math.dist(a[:2], a[2:4]) / 2); r.append((x, y, math.atan2(a[3] - a[1], a[2] - a[0])))
        return r

    def poser(self):
        for t in self.c.get('terrasses', []): self.terrasse(t)
        self.bancs()

    # ------------------------------------------------------------ gens
    def gens(self):
        """Les gens arrêtés [x, y, cap en degrés] : une file, des groupes en rond, des promeneurs accoudés au parapet. Une place prise ou hors du trottoir est sautée."""
        B, c = self.B, self.c['gens']; r = np.random.RandomState(1825); G = []
        def poser(x, y, cap, d=0.7):
            q = self.l(x, y)
            if B.p.lire(B.p.jouable, *q) and B.ok(*q, 0.55) and all(math.dist((x, y), g[:2]) > d for g in G): G.append([round(float(x), 2), round(float(y), 2), round(float(cap) % 360, 1)])
        (x0, y0), (x1, y1), pas = c['file']; L = math.hypot(x1 - x0, y1 - y0); u = ((x1 - x0) / L, (y1 - y0) / L); cap = math.degrees(math.atan2(-u[1], -u[0])); s = 0.0
        while s < L:
            # par un ou par deux, tournés vers la tête de la file, un peu de travers
            for g in (-0.36, 0.36) if r.rand() < 0.55 else (0.0,): poser(x0 + u[0] * s - u[1] * g, y0 + u[1] * s + u[0] * g, cap + r.normal(0, 20), 0.6)
            s += pas * r.uniform(0.85, 1.25)
        for x, y, n in c['groupes']:
            a = r.uniform(0, 360)
            for i in range(n): t = a + 360 / n * i + r.uniform(-14, 14); poser(x + 0.6 * math.cos(math.radians(t)), y + 0.6 * math.sin(math.radians(t)), t + 180, 0.5)
        for x, y, cap, n in c['accoudes']:
            v = (-math.sin(math.radians(cap)), math.cos(math.radians(cap)))
            for i in range(n): poser(x + v[0] * 0.75 * i, y + v[1] * 0.75 * i, cap + r.normal(0, 14))
        return G

    # ------------------------------------------------------------ rendu
    def rendre(self, mailles, copies):
        """Les arbres rangés par silhouette, un lot chacune, et les chaises de rotin clair."""
        tous = next(c for c in copies if c['nom'] == 'arbres-pres'); V = self.B.d['ville']['arbres']; P = {k: [] for k in LOTS}
        for k in range(0, len(tous['poses']), 5):
            q = tous['poses'][k:k + 5]; a = min(V, key=lambda a: math.dist(a['p'], (q[0], -q[2]))); g = a.get('genre'); P[LOT.get('petit' if g == 'Platanus' and (a.get('haut') or 9) < JEUNE else g, 'arbres-pres')].extend(q)
        copies.remove(tous)
        for nom, (large, penche, t) in LOTS.items():
            if P[nom]: copies.append(dict(nom=nom, modele='arbre', poses=P[nom], large=large, penche=penche, **({'teinte': t} if t else {})))
        k = [a / b for a, b in zip(lin(ROTIN), lin(VERT))]
        for e in mailles:
            if e['nom'] in ('chaise', 'chaise-loin'): C = e['m'].a['color']; C[:] = [v * k[i % 3] for i, v in enumerate(C)]
