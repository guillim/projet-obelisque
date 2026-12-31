"""T652 : double sens cyclable d'une rue à sens unique sans bordurette (rue Le Peletier), dans un axe quelconque du lieu : la rue
tourne dans le repère de sa voisine, `profil_rue` ne la lit pas. `style.contresens` [{ `de`, `a` (l'axe, dans le sens des vélos),
`bande` [près, loin] (mètres à droite de l'axe), `demi` (demi-largeur de l'enrobé repris) }] : une ligne de tirets côté voitures,
interrompue aux passages, le pictogramme vélo et sa flèche au début de chaque tronçon ; et les mêmes reprises de tranchées."""
import math

import numpy as np

ROUE, TRAIT = 0.24, 0.035


def moins(ya, yb, trous, garde):
    """[ya, yb] privé de ± `garde` autour de chaque trou."""
    out = [(ya, yb)]
    for t in sorted(trous): out = [k for a, b in out for k in ((a, min(b, t - garde)), (max(a, t + garde), b)) if k[1] - k[0] > 1.0]
    return out


def _picto():
    """Vélo vu de côté et sa flèche, autour de (0, 0) : rubans [(a, b, demi-largeur)], x en travers, flèche vers -y (le dessin de `profil_rue`)."""
    ar, av, out = (-0.4, 0.0), (0.4, 0.0), []
    for cx, cy in (ar, av):
        c = [(cx + ROUE * math.cos(k * math.pi / 3), cy + ROUE * math.sin(k * math.pi / 3)) for k in range(6)]; out += [(a, b, TRAIT) for a, b in zip(c, c[1:] + c[:1])]
    selle, ped, guidon = (-0.16, 0.48), (-0.04, 0.02), (0.27, 0.5)
    out += [(a, b, TRAIT) for a, b in ((ar, selle), (selle, ped), (ped, ar), (ped, guidon), (selle, guidon), (guidon, av), ((-0.28, 0.52), (-0.06, 0.52)), ((0.18, 0.6), (0.38, 0.56)))]
    return out + [(a, b, 0.05) for a, b in (((0.0, -1.1), (0.0, -2.4)), ((0.0, -2.4), (-0.3, -2.0)), ((0.0, -2.4), (0.3, -2.0)))]


class Axe:
    def __init__(self, q):
        (self.ox, self.oy), (ax, ay) = q['de'], q['a']; self.L = math.hypot(ax - self.ox, ay - self.oy); self.t = ((ax - self.ox) / self.L, (ay - self.oy) / self.L); self.n = (self.t[1], -self.t[0])

    def lieu(self, u, v): return (self.ox + self.t[0] * u + self.n[0] * v, self.oy + self.t[1] * u + self.n[1] * v)

    def uv(self, x, y): return (x - self.ox) * self.t[0] + (y - self.oy) * self.t[1], (x - self.ox) * self.n[0] + (y - self.oy) * self.n[1]


def traits(p, q, passages):
    """Rubans peints [(a, b, demi-largeur, passage, jaune)] ; aucun sur un trottoir ou un refuge."""
    A = Axe(q); v0, v1 = q['bande']; out = []
    def trait(a, b, demi):
        a, b = A.lieu(*a), A.lieu(*b)
        if p.lire(p.chaussee, *a) and p.lire(p.chaussee, *b): out.append((a, b, demi, False, False))
    ps = sorted(u for u, v in (A.uv(x, y) for x, y in passages) if abs(v) < 7 and -5 < u < A.L + 5)
    for a, b in moins(0.0, A.L, ps, 4.5):
        u = a + 0.5
        while u + 3.0 <= b: trait((u, v0), (u + 3.0, v0), 0.06); u += 6.5
        if b - a > 9:
            for g, h, demi in _picto(): trait((a + 4.0 - g[1], (v0 + v1) / 2 + g[0]), (a + 4.0 - h[1], (v0 + v1) / 2 + h[0]), demi)
    return out


def user(Fe, ch, q):
    """Reprises de tranchées à bords francs, le long et en travers, sur la chaussée `ch`, à moins de `demi` de l'axe."""
    A = Axe(q); u, v = A.uv(Fe.x, Fe.y); d = q['demi']; ici = ch & (u > 0) & (u < A.L) & (np.abs(v) < d); f = np.ones(u.shape); r = np.random.RandomState(q.get('sel', 652)); tons = (0.87, 0.91, 0.94, 1.06, 1.09)
    for _ in range(int(A.L / 16)):
        cv, cu, l, w = r.uniform(-d + 0.9, d - 0.9), r.uniform(0, A.L), r.uniform(5, 26), r.uniform(0.45, 0.8)
        f[(np.abs(v - cv) < w) & (np.abs(u - cu) < l / 2)] = tons[r.randint(len(tons))]
    for _ in range(int(A.L / 38)):
        cu, w, va = r.uniform(0, A.L), r.uniform(0.35, 0.6), r.uniform(-d, d - 3)
        f[(np.abs(u - cu) < w) & (v > va)] = tons[r.randint(3)]
    Fe.rgb[ici] *= f[ici][:, None]
