"""Avenue de Wagram, de la place des Ternes à la place de l'Étoile (docs/details-wagram.md) : deux trottoirs plantés, l'hôtel aux vagues de
verre et l'hôtel de grès de Jules Lavirotte. Constructeur `wagram`, de ce seul lieu, posé sur `courcelles`."""
import json, math, os

import numpy as np

import brouillon as B
from courcelles import Courcelles
from villiers import FER, GLACE, Mur

VERRE = [(112, 164, 168), (150, 194, 194), (92, 144, 152), (176, 210, 208)]
GRES, GRES_C, GRES_S, EMAIL = (190, 178, 158), (214, 204, 186), (146, 134, 116), (112, 138, 122)


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Wagram(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Wagram(Courcelles):
    def meubler_rue(self):
        self.vagues(*self.st['vagues']); self.ceramic(*self.st['ceramic']); super().meubler_rue()

    def courbe(self, x, n, S, D, z0, z1, col, dessus=None):
        """Une bande qui ondule devant le mur x (dehors du côté n) : S abscisses, D saillies, une facette par pas ; `dessus` : couleur des tranches."""
        V = self.V
        for i in range(len(S) - 1):
            a, b, da, db = S[i], S[i + 1], D[i], D[i + 1]; N = (n * (b - a), -(db - da) * 1.0, 0.0); c = col[i % len(col)] if isinstance(col, list) else col
            V.plan([(x + n * da, a, z0), (x + n * db, b, z0), (x + n * db, b, z1), (x + n * da, a, z1)], c, N)
            if dessus:
                for z, e in ((z1, 1), (z0, -1)): V.plan([(x, a, z), (x + n * da, a, z), (x + n * db, b, z), (x, b, z)], dessus, (0, 0, e))

    def vagues(self, x, n, y0, y1, z0, z1):
        """Façade de verre bombé : six rangs de panneaux qui se gonflent en quinconce, bandeaux clairs entre les rangs."""
        k = round((y1 - y0) / 5.4); p = (y1 - y0) / k; h = (z1 - z0) / 6; r = np.random.RandomState(3); m = Mur(self.V, x, n)
        S = [y0 + p * i / 6 for i in range(6 * k + 1)]
        for j in range(6):
            f = 0.5 * (j % 2); D = [0.3 + 0.85 * abs(math.sin(math.pi * ((s - y0) / p + f))) for s in S]; z = z0 + h * j
            self.courbe(x, n, S, D, z + 0.14, z + h - 0.06, [VERRE[r.randint(4)] for _ in S], (70, 104, 110)); self.courbe(x, n, S, [d + 0.05 for d in D], z - 0.06, z + 0.14, (206, 218, 214), (150, 168, 166))
            for i in range(0, len(S), 3): m.bloc(S[i] - 0.03 if i else S[i], S[i] + 0.03 if i < len(S) - 1 else S[i], z + 0.14, z + h - 0.06, D[i] + 0.04, (196, 208, 206), '', D[i] - 0.05)
        m.bloc(y0, y1, z1, z1 + 0.5, 0.7, (196, 204, 202), 'h'); m.bloc(y0, y1, z0 - 0.45, z0 - 0.06, 0.5, (52, 58, 64), 'b')

    def ceramic(self, x, n, y0, y1):
        """Hôtel de 1904 en grès flammé : arcs du rez-de-chaussée sur pieds galbés, deux oriels, balcon filant, dernier étage en retrait de sa corniche."""
        m = Mur(self.V, x, n); L = y1 - y0; r = np.random.RandomState(9); H = 18.6; d0 = 0.14
        m.bloc(y0, y1, 0, H, d0, GRES, 'h')
        for _ in range(90): s, z = y0 + r.rand() * (L - 0.8), 0.2 + r.rand() * (H - 0.8); m.rect(s, s + 0.4 + 0.4 * r.rand(), z, z + 0.26, [GRES_C, GRES_S, (176, 172, 150), (198, 180, 160)][r.randint(4)], d0 + 0.01)
        for c, l, porte in ((y0 + 1.6, 1.0, 0), (y0 + 4.3, 1.0, 0), (y1 - 1.75, 1.15, 1)):       # arcs sur pieds évasés
            m.baie(c, l, 0.0 if porte else 0.9, 2.7, d0 + 0.03, l, glace=(30, 26, 22) if porte else GLACE)
            m.archivolte(c, 2.7, l, l + 0.42, d0 + 0.22, GRES_C if porte else GRES)
            for e in (-1, 1):
                for k in range(4): q = l + 0.04 + 0.1 * (3 - k); m.bloc(*sorted((c + e * l, c + e * (q + 0.3))), 0.7 * k, 0.7 * (k + 1), d0 + 0.3 - 0.05 * k, GRES_C if k % 2 else GRES_S, 'h')
        m.bloc(y0, y1, 4.55, 4.85, 0.5, GRES_C, 'hb'); m.mot(y0 + 1.2, y1 - 1.2, 4.92, 0.42, 'CÉRAMIC HOTEL', d0 + 0.05, EMAIL)
        for c in (y0 + 2.5, y1 - 2.5):                                               # oriels
            w = 1.65; S = [c + w * math.sin(math.pi * t / 8) for t in (-4, -2.4, -0.9, 0.9, 2.4, 4)]; D = [d0 + 1.0 * math.cos(math.pi * t / 8) for t in (-4, -2.4, -0.9, 0.9, 2.4, 4)]
            for j in range(4): q = (j + 1) / 5; self.courbe(x, n, [c + (s - c) * (0.4 + 0.6 * q) for s in S], [d0 + (d - d0) * q for d in D], 5.35 + 0.28 * j, 5.63 + 0.28 * j, GRES_C if j % 2 else GRES_S, GRES_S)
            for j in range(3):
                z = 6.47 + 2.95 * j; self.courbe(x, n, S, D, z, z + 0.85, [GRES, GRES_C], GRES_C); self.courbe(x, n, S, [d - 0.06 for d in D], z + 0.85, z + 2.55, [GRES_S, GLACE, GLACE, GLACE, GRES_S]); self.courbe(x, n, S, [d + 0.08 for d in D], z + 2.55, z + 2.95, EMAIL if j == 2 else GRES_C, GRES_C)
                for i in range(1, 5): m.bloc(S[i] - 0.09, S[i] + 0.09, z + 0.85, z + 2.55, D[i] + 0.04, GRES_C, '', D[i] - 0.1)
        for j in range(3): z = 6.9 + 2.95 * j; m.baie((y0 + y1) / 2, 0.5, z, z + 2.0, d0 + 0.03, 0.4)
        m.bloc(y0, y1, 15.35, 15.6, 1.35, GRES_C, 'hb')                                  # balcon filant
        for z in (15.65, 16.5): m.bloc(y0 + 0.05, y1 - 0.05, z, z + 0.05, 1.3, FER, '', 1.26)
        for i in range(round(L / 0.3)): s = y0 + 0.1 + (L - 0.2) * i / (round(L / 0.3) - 1); m.rect(s - 0.02, s + 0.02, 15.65, 16.5, FER, 1.28)
        for i in range(4): m.baie(y0 + L * (i + 0.5) / 4, 0.55, 15.65, 17.7, d0 + 0.03, 0.45)
        m.bloc(y0 - 0.02, y1 + 0.02, H - 0.35, H, 0.85, GRES_C, 'hb')
