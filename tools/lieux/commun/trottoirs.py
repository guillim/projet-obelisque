"""Sol des Grands Boulevards (T828) : trottoirs d'enrobé gris et leurs reprises de tranchées, pieds d'arbres ronds, lignes de chaussée."""
import math

import numpy as np
from PIL import Image

import sol_lieu as SL

TERRE, CERNE = (178, 162, 136), (150, 146, 136)


def _nappe(r, Fe, m):
    return np.asarray(Image.fromarray((r.rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255


def enrobe(Fe, p, lire, ch, opt, graine=828):
    """`style.trottoir_enrobe` { `ton`, `route`, `reprises` } : le trottoir est d'enrobé, pas de dalles ;
    `route` : facteur [r, v, b] de l'enrobé de la chaussée (il tirait au mauve) ; `reprises` rectangles de tranchée rebouchée,
    dans le sens de la rue, sur le trottoir et la chaussée (un ton chacune, jamais plus de 9 % d'écart) ; `axes` [[x0, y0, x1, y1]] (T847) :
    les axes des rues qui les portent quand le lieu tourne (sans eux, l'axe des y)."""
    hors = ~ch & ~lire(p.bati); r = np.random.RandomState(graine)
    Fe.rgb[hors] = opt.get('ton', (168, 163, 152)); Fe.masque[hors] = (0, 0, 255, 0)
    Fe.rgb[hors] *= (1 + 0.07 * (_nappe(r, Fe, 4.0) - 0.5) + 0.05 * (_nappe(r, Fe, 1.1) - 0.5))[hors][:, None]
    Fe.rgb[ch] *= np.array(opt.get('route', (1, 1, 1)), float); x0, x1, y0, y1 = p.cadre
    if 'axes' in opt: return _reprises_en_biais(Fe, hors, ch, opt, r)
    for i in range(opt.get('reprises', 0)):
        route = i % 3 == 0; l, w = r.uniform(3, 14), r.uniform(0.7, 1.8); y = r.uniform(y0 + 12, y1 - l)
        x = r.uniform(-7, 7) if route else r.choice((-1, 1)) * r.uniform(9.5, 15.0)
        b = (np.abs(Fe.x - x) < w / 2) & (Fe.y > y) & (Fe.y < y + l) & (ch if route else hors); Fe.rgb[b] *= r.uniform(0.91, 1.05)


def _reprises_en_biais(Fe, hors, ch, opt, r):
    axes = opt['axes']; longs = np.array([math.dist(a[:2], a[2:]) for a in axes])
    for i in range(opt.get('reprises', 0)):
        k = r.choice(len(axes), p=longs / longs.sum()); (ax, ay, bx, by), L = axes[k], longs[k]; ux, uy = (bx - ax) / L, (by - ay) / L
        route = i % 3 == 0; l, w = r.uniform(3, 14), r.uniform(0.7, 1.8); s0 = r.uniform(0, max(1.0, L - l)); t0 = r.uniform(-7, 7) if route else r.choice((-1, 1)) * r.uniform(9.5, 15.0)
        s, t = (Fe.x - ax) * ux + (Fe.y - ay) * uy, (Fe.x - ax) * uy - (Fe.y - ay) * ux
        b = (np.abs(t - t0) < w / 2) & (s > s0) & (s < s0 + l) & (ch if route else hors); Fe.rgb[b] *= r.uniform(0.91, 1.05)


def pieds_ronds(bat, ray):
    """`style.pieds_ronds` (m) : au pied de chaque arbre du trottoir, un disque de terre stabilisée cerné d'un joint sombre (16 triangles)."""
    z = SL.SLAB_H; n = 0
    for x, y, _ in bat.troncs:
        if any(bat.p.lire(bat.p.chaussee, x + ray * a, y + ray * b) for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))): continue
        n += 1
        for d, h, c in ((ray + 0.09, 0.012, CERNE), (ray, 0.024, TERRE)):
            bat.F.plan([(x + d * math.cos(math.pi * k / 5), y + d * math.sin(math.pi * k / 5), z + h) for k in range(10)], c, (0, 0, 1))
    return n


def lignes(bat, passages):
    """`style.lignes` [[x, y0, y1, demi-largeur, trait, pas]] du lieu : marquage tenu à la main (trait 0 : ligne continue), interrompu aux
    passages, aux refuges et hors de la chaussée. T847 : [x0, y0, x1, y1, demi-largeur, trait, pas], la même ligne en biais."""
    sur = lambda x, y: bat.p.lire(bat.p.chaussee, x, y) and all(math.hypot((x - a) * 0.35, y - b) > 3.2 for a, b in passages); r = []
    for q in bat.st['lignes']:
        if len(q) == 7: r += _ligne_en_biais(bat, passages, *q); continue
        x, y0, y1, demi, trait, pas = q
        if trait:
            r += [((x, y), (x, y + trait), demi, False) for y in np.arange(y0, y1 - trait, pas) if all(sur(x + e, y + k * trait) for k in (0, 0.5, 1) for e in (-0.6, 0.6))]
            continue
        debut = None
        for y in [*np.arange(y0, y1, 0.5), None]:
            bon = y is not None and sur(x - 0.5, y) and sur(x + 0.5, y)
            if bon and debut is None: debut = y
            if not bon and debut is not None:
                fin = (y1 if y is None else y) - 0.5
                if fin - debut > 3: r.append(((x, float(debut)), (x, float(fin)), demi, False))
                debut = None
    return r


def _ligne_en_biais(bat, passages, x0, y0, x1, y1, demi, trait, pas):
    L = math.dist((x0, y0), (x1, y1)); ux, uy = (x1 - x0) / L, (y1 - y0) / L; p = bat.p; r = []
    pt = lambda s, t=0.0: (x0 + ux * s + uy * t, y0 + uy * s - ux * t)
    def sur(s, t):
        x, y = pt(s, t); return p.lire(p.chaussee, x, y) and all(math.hypot(((x - a) * uy - (y - b) * ux) * 0.35, (x - a) * ux + (y - b) * uy) > 3.2 for a, b in passages)
    if trait: return [(pt(s), pt(s + trait), demi, False) for s in np.arange(0, L - trait, pas) if all(sur(s + k * trait, e) for k in (0, 0.5, 1) for e in (-0.6, 0.6))]
    debut = None
    for s in [*np.arange(0, L, 0.5), None]:
        bon = s is not None and sur(s, -0.5) and sur(s, 0.5)
        if bon and debut is None: debut = s
        if not bon and debut is not None:
            fin = (L if s is None else s) - 0.5
            if fin - debut > 3: r.append((pt(debut), pt(fin), demi, False))
            debut = None
    return r
