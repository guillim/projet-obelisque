"""Outils de dessin des devantures à elles, partagés par les fichiers de `numeros/` (T747) : plaques peintes, lettres à la plume et au bâton, pièces de relief.
Aucune couleur ni image d'un numéro ici. Mesures en mètres ; `F` est la `Devanture` du front, `s` le long de la façade, `d` la saillie, `z` la hauteur.
`python3 devantures_outils.py <lieu> planche.png` dessine les plaques de tous les numéros du lieu."""
import math
import os
import sys

if __name__ == '__main__': sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map'))

import numpy as np
from PIL import Image, ImageDraw

from enseignes import arc
from enseignes_rue import glyphe

SUR = 6

# Capitales de chancellerie, à nous (T, O, N, E, G, A, W seulement : les autres se passent en `alphabet={**PLUME, …}`) : des chemins souples passés à la plume large, case de 1 de haut : (avance, chemins)
PLUME = {
    'T': (0.72, [[(-0.16, 0.74), (-0.1, 0.9), (0.06, 0.98), (0.32, 0.93), (0.58, 0.95), (0.78, 1.08)], [(0.36, 0.94), (0.34, 0.5), (0.29, 0.14), (0.18, 0.0), (0.04, 0.02), (0.0, 0.13)]]),
    'O': (0.94, [arc(0.42, 0.49, 0.38, 0.49, 70, 430)]),
    'N': (0.98, [[(-0.14, 0.05), (-0.04, -0.05), (0.08, 0.02), (0.15, 0.4), (0.24, 0.98)], [(0.1, 0.9), (0.24, 0.98), (0.4, 0.55), (0.56, 0.1), (0.7, -0.17)], [(0.66, -0.1), (0.7, 0.4), (0.76, 0.84), (0.88, 1.07), (1.02, 1.06)]]),
    'E': (0.68, [[(0.18, 0.97), (0.12, 0.6), (0.08, 0.03)], [(0.0, 0.86), (0.1, 0.96), (0.34, 0.95), (0.58, 1.03)], [(0.12, 0.5), (0.3, 0.51), (0.46, 0.57)], [(-0.06, 0.05), (0.08, 0.0), (0.34, 0.01), (0.56, 0.13)]]),
    'G': (0.94, [[(0.76, 0.84), (0.64, 0.97), (0.42, 0.97), (0.16, 0.76), (0.04, 0.4), (0.14, 0.08), (0.4, -0.01), (0.62, 0.1), (0.7, 0.42)], [(0.46, 0.42), (0.66, 0.45), (0.88, 0.42)], [(0.7, 0.44), (0.7, 0.08), (0.62, -0.18), (0.44, -0.27), (0.3, -0.2)]]),
    'A': (0.86, [[(-0.18, 0.1), (-0.1, -0.02), (0.04, 0.02), (0.28, 0.46), (0.54, 1.02)], [(0.38, 0.98), (0.54, 1.0), (0.6, 0.5), (0.66, 0.06), (0.82, 0.0)], [(0.14, 0.33), (0.36, 0.36), (0.68, 0.34)]]),
    'W': (1.16, [[(-0.08, 0.8), (0.0, 0.98), (0.13, 0.94), (0.18, 0.45), (0.24, 0.0)], [(0.24, 0.0), (0.42, 0.46), (0.6, 0.96)], [(0.6, 0.96), (0.62, 0.45), (0.68, 0.0)], [(0.68, 0.0), (0.86, 0.46), (0.98, 0.88), (1.12, 1.08), (1.28, 1.02)]])}


def souple(Q, n=9):
    """Courbe qui passe par les points (Catmull-Rom)."""
    if len(Q) > 12: return Q
    R = [Q[0], *Q, Q[-1]]; r = []
    for a, b, c, d in zip(R, R[1:], R[2:], R[3:]): r += [tuple(0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in (0, 1)) for t in (k / n for k in range(n))]
    return r + [Q[-1]]


class Panneau:
    """Une plaque de `l` × `h` mètres peinte à `px` texels par mètre."""
    def __init__(self, l, h, px, fond): self.h, self.k, self.t = h, px * SUR, (round(l * px), round(h * px)); self.im = Image.new('RGB', (self.t[0] * SUR, self.t[1] * SUR), fond); self.d = ImageDraw.Draw(self.im)
    def P(self, x, z): return x * self.k, (self.h - z) * self.k
    def rect(self, x0, z0, x1, z1, c): self.d.rectangle([*self.P(x0, z1), *self.P(x1, z0)], fill=c)
    def fini(self): return np.asarray(self.im.resize(self.t, Image.LANCZOS)), 1, 1, None

    def plume(self, x0, x1, z, h, texte, c, e=0.125, pente=0.13, alphabet=PLUME):
        """`texte` de `x0` à `x1`, pied en `z`, à la plume large tenue à 38° : pleins et déliés viennent d'elle."""
        L = sum(alphabet[q][0] for q in texte); kx = (x1 - x0) / L; a = math.radians(38); u, v = 0.5 * e * h * math.cos(a), 0.5 * e * h * math.sin(a); x = x0; m = max(0.006, 0.016 * h) * self.k
        for q in texte:
            for Q in alphabet[q][1]:
                R = [(x + s * kx + pente * w * h, z + w * h) for s, w in souple(Q)]
                for p, r in zip(R, R[1:]):
                    self.d.polygon([self.P(p[0] - u, p[1] - v), self.P(p[0] + u, p[1] + v), self.P(r[0] + u, r[1] + v), self.P(r[0] - u, r[1] - v)], fill=c)
                    for g in (-1, 1):
                        A, B = (self.P(w[0] + g * u, w[1] + g * v) for w in (p, r)); self.d.line([A, B], fill=c, width=round(2 * m))
                        for X, Y in (A, B): self.d.ellipse([X - m, Y - m, X + m, Y + m], fill=c)
            x += alphabet[q][0] * kx

    def baton(self, x0, x1, z, h, texte, c, e=0.24, pente=0.0, esp=0.3):
        """`texte` de `x0` à `x1`, au trait égal de `e` × `h` ; il se serre ou s'étire pour tenir la largeur vue."""
        g = [glyphe(q) if q != ' ' else (0.1, []) for q in texte]; L = sum(w + esp for w, _ in g) - esp; l = x1 - x0 - e * h; kx = l / L; x = x0 + e * h / 2; r = e * h / 2 * self.k
        for w, T in g:
            for Q in T:
                R = [self.P(x + s * kx + pente * v * h, z + e * h / 2 + v * h * (1 - e)) for s, v in Q]
                for i, j in ((0, 1), (-1, -2)):                                     # bouts carrés
                    n = math.dist(R[i], R[j]) or 1.0; R[i] = tuple(a + (a - b) / n * r for a, b in zip(R[i], R[j]))
                self.d.line(R, fill=c, width=round(2 * r), joint='curve')
            x += (w + esp) * kx


def uni(c):
    """Une plaque d'une seule teinte, à rendre par `images()` : ce que lit `aplat` (blancs et gris : une teinte de sommet sort deux fois plus sombre que
    la même teinte peinte, mesuré en jeu : 122 contre 200 pour le blanc)."""
    return Panneau(0.2, 0.2, 80, c).fini()


def aplat(F, a, b, z0, z1, d, peint):
    """Un rectangle de teinte peinte : `peint` est le nom d'une image `uni`, ou (nom, (u0, u1), (v0, v1)), un coin uni d'une plaque."""
    nom, u, v = (peint, (0.25, 0.75), (0.25, 0.75)) if isinstance(peint, str) else peint; F.mur(a, b, z0, z1, d, nom, u, v)


def drapeau(F, s, z, nom, l, h, chant, d0=0.3, patte=(30, 31, 31)):
    """Enseigne en potence, perpendiculaire au mur : le même dessin à l'endroit sur ses deux faces, son chant et sa patte."""
    q, e = F.q, 0.05; a, b, c, d = F.R.uv(nom, 0, 1, 0, 1)
    for g in (1, -1): x, y = (d0 + l, d0) if g > 0 else (d0, d0 + l); F.E._verser(F.E.rasant, [q(s + g * e, x, z), q(s + g * e, y, z), q(s + g * e, y, z + h), q(s + g * e, x, z + h)], (F.t[0] * g, F.t[1] * g, 0), None, uv=[(a, c), (b, c), (b, d), (a, d)])
    F.bloc(s - e, s + e, d0, d0 + l, z, z + h, chant, 'fhb'); F.bloc(s - 0.03, s + 0.03, 0.0, d0, z + h * 0.36, z + h * 0.64, patte, 'gdb')


def boite(F, a, b, d0, d1, z0, z1, c, faces='fgd'): F.bloc(a, b, d0, d1, z0, z1, c, faces)


def creux(F, a, b, z0, z1, d, c, fond):
    """Une baie en retrait de `d` : ses joues, son dessous de linteau, son fond."""
    F.joue(a, -d, 0.1, z0, z1, c, 1); F.joue(b, -d, 0.1, z0, z1, c, -1); F.plat(a, b, -d, 0.1, z1, c, False); F.pan(a, b, z0, z1, -d, fond)


def loin(G, s0, s1, H, bandes):
    """La devanture vue d'un lieu voisin, en bandes (bas, haut, saillie, teinte) ; haut `None` : jusqu'à l'entablement."""
    [G.pan(s0, s1, a, b or H, d, c) for a, b, d, c in bandes]


if __name__ == '__main__':
    import numeros
    I = [Image.fromarray(q[0]) for q in numeros.charger(sys.argv[1]).images().values()]; o = Image.new('RGB', (520, sum(i.height + 6 for i in I)), (90, 120, 160)); y = 0
    for i in I: o.paste(i, (0, y)); y += i.height + 6
    o.save(sys.argv[2])
