"""Sol d'un jardin de gravier (sorti des Tuileries en T363) : feuille de sol tournée, ombres des arbres et du mobilier."""
import numpy as np
from PIL import Image, ImageDraw

from zones_outils import Feuille, SH

PAS_TEINTE = 3                       # T285 : palier de la teinte du sol (sur 255, autour de 128)
GRAIN_SABLE = 176


class FeuilleJardin(Feuille):
    """Feuille de sol du jardin : même format que celle de la place (zones_outils.Feuille), posée autrement. Le jardin
    (533 × 330 m) a les proportions de la feuille tournée d'un quart de tour : u court le long de y, v le long de x, à
    1,55 fois l'échelle de la place (0,33 m par texel ; le grain du shader, lu dans les UV, grossit d'autant)."""
    X0, X1, Y0, Y1 = 100.0, 633.0, -165.0, 165.0

    def __init__(self, fond):
        self.LX, self.LY = self.Y1 - self.Y0, self.X1 - self.X0          # étendues le long de W et de H (pour `bruit`)
        self.x = np.broadcast_to((self.X0 + (np.arange(self.H) + 0.5) / self.H * self.LY)[:, None], (self.H, self.W)).copy()
        self.y = np.broadcast_to(self.Y0 + (np.arange(self.W) + 0.5) / self.W * self.LX, (self.H, self.W)).copy()
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond
        self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 2] = 255
        self.ombre = np.zeros((self.H, self.W))

    def uv(self, x, y): return ((y - self.Y0) / self.LX, (x - self.X0) / self.LY)

    def px(self, x, y, k=1): return ((y - self.Y0) / self.LX * self.W * k, (x - self.X0) / self.LY * self.H * k)

    def part(self, polys, k=3):
        """Part de chaque texel couverte par les polygones (0 à 1), tracée `k` fois plus fin puis moyennée."""
        im = Image.new('L', (self.W * k, self.H * k), 0); d = ImageDraw.Draw(im)
        for p in polys:
            if len(p) >= 3: d.polygon([self.px(x, y, k) for x, y in p], fill=255)
        return np.asarray(im.resize((self.W, self.H), Image.BOX), float) / 255

    def peindre(self, part, c, force=1.0):
        self.rgb += (np.asarray(c, float) - self.rgb) * (part * force)[..., None]

    def trainee(self, dr, a, b, ray):
        """Traînée d'ombre d'une couronne de rayon `ray` (m), de `a` à `b` (texels), sur le dessin `dr`."""
        kx, ky = self.W / self.LX, self.H / self.LY
        dr.line([a, b], fill=255, width=max(2, round(2 * ray * (kx + ky) / 2)))
        for u, v in (a, b): dr.ellipse([u - ray * kx, v - ray * ky, u + ray * kx, v + ray * ky], fill=255)

    def ombres_mobilier(self, ombres):
        """Emprise et traînée de chaque objet : ('b', x, y, demi-largeur, demi-profondeur, hauteur, couverture) ou ('d', x, y, rayon, couverture),
        ou ('p', contour, couverture), déjà poussé par le soleil (T568)."""
        Fe = self; kx, ky = Fe.W / Fe.LX, Fe.H / Fe.LY
        k = 3; im = Image.new('L', (Fe.W * k, Fe.H * k), 0); dr = ImageDraw.Draw(im)
        for o in ombres:
            if o[0] == 'd': u, v = Fe.px(o[1], o[2], k); dr.ellipse([u - o[3] * kx * k, v - o[3] * ky * k, u + o[3] * kx * k, v + o[3] * ky * k], fill=round(o[4] * 255)); continue
            if o[0] == 'p': dr.polygon([Fe.px(a, b, k) for a, b in o[1]], fill=round(o[2] * 255)); continue
            _, x, y, hw, hh, h, cv = o; dx, dy = SH[0] * SH[2] * h, SH[1] * SH[2] * h
            base = [(x - hw, y - hh), (x + hw, y - hh), (x + hw, y + hh), (x - hw, y + hh)]; bout = [(a + dx, b + dy) for a, b in base]
            for quad in [base, bout] + [[base[i], base[(i + 1) % 4], bout[(i + 1) % 4], bout[i]] for i in range(4)]: dr.polygon([Fe.px(a, b, k) for a, b in quad], fill=round(cv * 255))
        Fe.ombre = np.maximum(Fe.ombre, np.asarray(im.resize((Fe.W, Fe.H), Image.BOX), float) / 255)

    def plans(self):
        """Luminance par paliers de 3 sur 255 : le semis du gravier (pas, feuilles, plages) pesait 0,9 Mo de plus dans le paquet, et
        le grain du shader couvre un palier de 1,2 %. Couverture d'ombre par paliers de 10 sur 255 (le flou de `plans` défaisait ceux de la cuisson).
        T285 : teinte (demi-résolution) par paliers de `PAS_TEINTE` autour du neutre, 122 Ko de moins dans le paquet et rien de vu au sol."""
        plein, demi, masque = super().plans(); plein[..., 0] = np.minimum(255, plein[..., 0] // 3 * 3 + 1)
        plein[..., 1] = np.minimum(255, (plein[..., 1].astype(int) + 5) // 10 * 10)
        demi[:] = np.clip((demi.astype(int) - 128 + PAS_TEINTE // 2) // PAS_TEINTE * PAS_TEINTE + 128, 0, 255)
        return plein, demi, masque


def sol_perce(sol, uv, xs, rangs, plans):
    """Sol en bandes `rangs` [(y0, y1)] coupées aux abscisses `xs`, percé sous chaque contour convexe de `plans` (le reflet de l'eau est dessous)."""
    pose = lambda q: sol.face([(x, y, 0) for x, y in q], (0, 0, 1), uv=[uv(x, y) for x, y in q])
    def bords(p, x):
        y_ = [a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(p, p[1:] + p[:1]) if abs(a[0] - b[0]) > 1e-3 and min(a[0], b[0]) - 1e-3 <= x <= max(a[0], b[0]) + 1e-3]
        return min(y_), max(y_)
    for ya, yb in rangs:
        # percé sous chaque plan d'eau (son reflet est dessous) : des tranches en x, coupées aux sommets du bassin
        perce = [p for p in plans if min(q[1] for q in p) < yb and max(q[1] for q in p) > ya]; xp = sorted(set(xs + [round(q[0], 4) for p in perce for q in p])); c = lambda v: min(yb, max(ya, v))
        for xa, xb in zip(xp, xp[1:]):
            if xb - xa < 1e-3: continue
            p = next((p for p in perce if min(q[0] for q in p) - 1e-3 <= xa and xb <= max(q[0] for q in p) + 1e-3), None)
            if p is None: pose([(xa, ya), (xb, ya), (xb, yb), (xa, yb)]); continue
            e = (xb - xa) * 1e-3; A, B = bords(p, xa + e), bords(p, xb - e)
            if c(A[0]) > ya or c(B[0]) > ya: pose([(xa, ya), (xb, ya), (xb, c(B[0])), (xa, c(A[0]))])
            if c(A[1]) < yb or c(B[1]) < yb: pose([(xa, c(A[1])), (xb, c(B[1])), (xb, yb), (xa, yb)])
