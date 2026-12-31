"""Peinture du sol d'une rue sur la feuille de sol (sortie de la rue Royale en T363) : dallages, roues, caniveaux, contact des murs, enrobé
grenu. `Fe` : une `Feuille` (zones_outils.py)."""
import math

import numpy as np
from PIL import Image

# teintes de la place (sol-texture.ts) ; `ENROBE_Z` : enrobé d'une zone, plus chaud que celui de la place, qui tirait au lilas sous le ciel
PAVE, ENROBE, DALLE, PARVIS = (152, 148, 126), (146, 142, 134), (184, 179, 158), (200, 187, 164)
ENROBE_Z = (150, 140, 122)


def coins_ronds(som, ray, n=5):
    """Polygone convexe aux coins arrondis (rayon `ray`), comme se posent des bordures de granit."""
    pts = []
    for i, B in enumerate(som):
        A_, C_ = som[i - 1], som[(i + 1) % len(som)]; u, v = ((q[0] - B[0], q[1] - B[1]) for q in (A_, C_)); lu, lv = math.hypot(*u), math.hypot(*v)
        u, v = (u[0] / lu, u[1] / lu), (v[0] / lv, v[1] / lv); dm = math.acos(u[0] * v[0] + u[1] * v[1]) / 2; d = ray / math.tan(dm); b = (u[0] + v[0], u[1] + v[1]); lb = math.hypot(*b)
        c = (B[0] + b[0] / lb * ray / math.sin(dm), B[1] + b[1] / lb * ray / math.sin(dm)); p0, p1 = (B[0] + u[0] * d, B[1] + u[1] * d), (B[0] + v[0] * d, B[1] + v[1] * d)
        a0 = math.atan2(p0[1] - c[1], p0[0] - c[0]); da = (math.atan2(p1[1] - c[1], p1[0] - c[0]) - a0 + math.pi) % (2 * math.pi) - math.pi
        pts += [(c[0] + ray * math.cos(a0 + da * k / n), c[1] + ray * math.sin(a0 + da * k / n)) for k in range(n + 1)]
    return pts


def rives(poly):
    """Arêtes de bordure d'un polygone convexe, normales vers le dehors."""
    gx, gy = sum(q[0] for q in poly) / len(poly), sum(q[1] for q in poly) / len(poly); r = []
    for (xa, ya), (xb, yb) in zip(poly, poly[1:] + poly[:1]):
        n = (yb - ya, xa - xb); q = math.hypot(*n); k = 1 if n[0] * ((xa + xb) / 2 - gx) + n[1] * ((ya + yb) / 2 - gy) > 0 else -1; r.append((xa, ya, xb, yb, k * n[0] / q, k * n[1] / q))
    return r


def dans(Fe, poly):
    m = np.ones(Fe.x.shape, bool); n = len(poly)
    sens = np.sign(sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)))
    for i in range(n):
        (xa, ya), (xb, yb) = poly[i], poly[(i + 1) % n]; m &= ((xb - xa) * (Fe.y - ya) - (yb - ya) * (Fe.x - xa)) * sens >= 0
    return m


def roues(Fe, b, x, voies):
    """Traces de roues polies et plus claires, film gras entre elles, dans le masque `b` : `x` = travers de la rue, `voies` = axes des files."""
    b = np.nonzero(b); x, rgb, m = x[b], Fe.rgb[b], Fe.masque[(*b, 3)]              # T720 : les texels du masque seuls, lus et écrits une fois
    for v in voies:
        dx = x - v; tr = np.exp(-((dx - 0.8) / 0.3) ** 2) + np.exp(-((dx + 0.8) / 0.3) ** 2)
        rgb *= (1 + 0.06 * tr - 0.04 * np.exp(-(dx / 0.4) ** 2))[:, None]; m = np.maximum(m, np.clip(tr * 190, 0, 190).astype(np.uint8))
    Fe.rgb[b] = rgb; Fe.masque[(*b, 3)] = m


def caniveaux(Fe, aretes):
    """Caniveau sali au pied des bordures."""
    for x0, y0, x1, y1, nx, ny in aretes:
        d = (Fe.x - x0) * nx + (Fe.y - y0) * ny
        b = (d > 0) & (d < 0.7) & (Fe.x >= min(x0, x1) - 0.1) & (Fe.x <= max(x0, x1) + 0.1) & (Fe.y >= min(y0, y1) - 0.1) & (Fe.y <= max(y0, y1) + 0.1)
        Fe.rgb[b] *= 0.88


def pied(Fe, x0, y0, x1, y1, nx, ny, portee=1.6, fond=0.74):
    """Pied d'un mur assombri au sol (contact)."""
    d = (Fe.x - x0) * nx + (Fe.y - y0) * ny
    b = (d > -0.3) & (d < portee) & (Fe.x >= min(x0, x1) - 0.3) & (Fe.x <= max(x0, x1) + 0.3) & (Fe.y >= min(y0, y1) - 0.3) & (Fe.y <= max(y0, y1) + 0.3)
    Fe.rgb[b] *= (fond + (1 - fond) * np.clip(d / portee, 0, 1) ** 0.6)[b][:, None]


def enrobe_grenu(Fe, teinte, chaude):
    enrobe_grenu_ici(Fe, (Fe.masque[..., 2] == 255) & (Fe.masque[..., 1] == 0), teinte, chaude)


def enrobe_grenu_ici(Fe, enr, teinte=ENROBE, chaude=ENROBE_Z, force=(0.32, 0.09)):
    # T282 : enrobé grenu. Il était d'une teinte plate, lilas sous le ciel : gravillons au texel, plaques de quelques mètres
    rs = np.random.RandomState(282); eh, ew = Fe.x.shape
    plaques = np.asarray(Image.fromarray((rs.rand(eh // 20 + 2, ew // 20 + 2) * 255).astype(np.uint8)).resize((ew, eh), Image.BICUBIC), float) / 255 - 0.5
    Fe.rgb[enr] = np.clip(Fe.rgb * (np.array(chaude, float) / np.array(teinte, float)) * (1 + force[0] * plaques + force[1] * rs.normal(size=(eh, ew)))[..., None], 0, 255)[enr]


def lisser_enrobe(Fe, ch):
    """T388, T651 : au pas de 0,4 m, le grain de l'enrobé peint texel par texel devient de grandes taches sombres. Sur la chaussée `ch`, il ne reste
    que son usure lente (35 % de l'écart à la médiane, lissé sur 2,5 texels) et un dixième du grain ; le grain fin vient du shader. Rive assombrie."""
    util = Fe.rgb[..., 0] != 128
    def lisse(a, k):
        g = np.exp(-0.5 * (np.arange(-int(3 * k + 1), int(3 * k + 2)) / k) ** 2); g /= g.sum()
        for axe in (0, 1): a = np.apply_along_axis(np.convolve, axe, np.asarray(a, float), g, 'same')
        return a
    w = lisse(ch * 1.0, 2.5) + 1e-3; m = ch & util
    if m.any():
        moy = np.median(Fe.rgb[m], 0)
        for k in range(3): v = lisse(np.where(ch, Fe.rgb[..., k], 0), 2.5) / w; Fe.rgb[..., k] = np.where(m, moy[k] + (v - moy[k]) * 0.35 + (Fe.rgb[..., k] - v) * 0.1, Fe.rgb[..., k])
    Fe.rgb[m & (lisse(ch * 1.0, 0.8) < 0.8)] *= 0.86


def dalles_grises(Fe, p, lire, ch, opt):
    """T682, `style.dalles_grises` {ton, bandes} : trottoirs de granit gris clair au lieu de la dalle beige, à bandes plus sombres qui suivent
    la bordure. `bandes` : [[de, à (mètres de la chaussée), clarté]]. Par la couleur de la feuille du sol seule : ni maillage ni appel de plus.
    `lire` porte un masque du plan sur la feuille ; `ch` : la chaussée sur la feuille."""
    ton = np.asarray(opt['ton'], float); Fe.rgb[~ch] = ton
    for d0, d1, k in opt.get('bandes', []):
        Fe.rgb[lire(p.elargir(p.chaussee, d1)) & ~lire(p.elargir(p.chaussee, d0)) & ~ch] = ton * k
