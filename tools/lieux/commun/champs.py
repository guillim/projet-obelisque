"""Bas des Champs-Élysées et avenue Winston-Churchill (T490) : le plan et le mobilier du brouillon, plus les deux palais (`palais.py`) à l'emprise du relevé.
Cotes : docs/details-champs.md. Constructeur `champs`."""
import json
import math
import os

import brouillon as B
import palais as PA
from repere import Repere, bandes, dedans, oreilles
from zones_tuileries_feuil import _simplifier

# façades du relevé : point de départ, point d'arrivée (l'avenue est à gauche en allant de l'un à l'autre), pièce, point intérieur du bâtiment
PALAIS = [((-450.2, -214.1), (-494.3, -101.9), PA.petit, (-430.0, -150.0), 14.9), ((-591.1, -92.7), (-516.8, -282.7), PA.grand, (-610.0, -200.0), 19.0)]


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Champs(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Champs(B.Brouillon):
    def immeubles_parc(self):
        tous = self.p.immeubles; palais = [next(i for i, (c, _) in enumerate(tous) if dedans(c, *q[3])) for q in PALAIS]
        # sans la tourelle de l'angle nord-est du Grand Palais (3 m) : ses redents gardaient une poche où l'on butait sur rien
        for (a, b, piece, _, h), i in zip(PALAIS, palais):
            c = [v for v in tous[i][0] if not (-606 < v[0] < -596 and v[1] > -97)]; R = Repere(self.T, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide); piece(R, R.solide, math.dist(a, b)); self._emplir(self._derriere(self._net(c), a, b)); self.ombre_poly(c, 18.0); self.dessines.append(c); self._flancs(c, a, b, h)
        for x0, y0, x1, y1 in ((-500, -222, -374, -182.2), (-722, -330, -508, -182.2)): self.T.bloc(x0, y0, x1, y1, -4.0, -0.03, PA.SOCLE, 'hsoe')      # la berge du jeu est droite : un quai de pierre sous ce qui la passe
        self.p.immeubles = [q for i, q in enumerate(tous) if i not in palais]
        super().immeubles_parc(); self.p.immeubles = tous

    @staticmethod
    def _net(c):
        """Le contour du relevé, ses redents de moins de 1,5 m redressés."""
        for _ in range(2): k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i])); c = c[k:] + c[:k]
        k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i])); return _simplifier(c[:k + 1], 1.5)[:-1] + _simplifier(c[k:] + c[:1], 1.5)[:-1]

    def _emplir(self, c):
        """Le dedans en boîtes de 2 m, rentrées jusqu'à tenir sous les murs en biais."""
        for xm, a, b in bandes(c, 2.0, min(v[0] for v in c), max(v[0] for v in c)):
            while b - a > 1.6 and not all(dedans(c, xm + s, a - 0.1) for s in (-1, 1)): a += 0.25
            while b - a > 1.6 and not all(dedans(c, xm + s, b + 0.1) for s in (-1, 1)): b -= 0.25
            if b - a > 1.6: self.solide(xm, (a + b) / 2, 1.0, (b - a) / 2, 'zone-pavillon', 18.0)

    @staticmethod
    def _avance(p, a, b):
        """Distance de `p` au nu de la façade [a, b], positive vers l'avenue."""
        L = math.dist(a, b); return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L

    def _derriere(self, c, a, b):
        """L'emprise moins ce que la façade dessine elle-même (3 m derrière son nu) et ce qui passe le bord sud du cadre."""
        for f in (lambda p: -3.0 - self._avance(p, a, b), lambda p: p[1] - self.p.y0 - 3):
            r = []
            for p, q in zip(c, c[1:] + c[:1]):
                u, v = f(p), f(q)
                if u >= 0: r.append(p)
                if (u >= 0) != (v >= 0): t = u / (u - v); r.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
            c = r
        return c

    def _flancs(self, c, a, b, h):
        """Le reste du tour d'un palais : murs percés d'une haute baie par travée, corniche, toit plat."""
        c = self._net(c)
        for p, q in zip(c, c[1:] + c[:1]):
            L = math.dist(p, q); m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            if L < 0.5 or self._avance(m, a, b) > -2.5: continue
            R = Repere(self.T, *q, math.atan2(p[1] - q[1], p[0] - q[0]), self.solide); n = int(L / 5.5)          # contour direct : le dehors est à gauche de q vers p
            if any(self.p.ici(*v, -60) for v in (p, q)): PA.mur(R, 0, L, 0, h - 1.4, 0.0, [((i + 0.5) * L / n, 2.2, 3.4, h - 5.0, True) for i in range(n)], 0.4, nb=4); R.bloc(-0.3, -0.5, L + 0.3, 0.5, h - 1.4, h, PA.CLAIRE, 'hbnoe')
            R.solide(L / 2, -0.4, L / 2, 0.45, 'zone-pavillon', h)
        for t in oreilles(c): self.T.plan([(*c[i], h - 0.4) for i in t], (142, 148, 150), (0, 0, 1))

    def _matieres(self, mailles, textures, mats, copies):
        super()._matieres(mailles, textures, mats, copies)
        for t in textures:                                                       # la feuille du sol au pas de 4 niveaux sur 256 : son grain le cache, et elle pèse un dixième de moins
            if t['nom'] == 'sol': t['data'] = t['data'].translate(bytes(min(255, (v + 2) // 4 * 4) for v in range(256)))
