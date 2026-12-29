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
    dans le sens de la rue, sur le trottoir et la chaussée (un ton chacune, jamais plus de 9 % d'écart)."""
    hors = ~ch & ~lire(p.bati); r = np.random.RandomState(graine)
    Fe.rgb[hors] = opt.get('ton', (168, 163, 152)); Fe.masque[hors] = (0, 0, 255, 0)
    Fe.rgb[hors] *= (1 + 0.07 * (_nappe(r, Fe, 4.0) - 0.5) + 0.05 * (_nappe(r, Fe, 1.1) - 0.5))[hors][:, None]
    Fe.rgb[ch] *= np.array(opt.get('route', (1, 1, 1)), float); x0, x1, y0, y1 = p.cadre
    for i in range(opt.get('reprises', 0)):
        route = i % 3 == 0; l, w = r.uniform(3, 14), r.uniform(0.7, 1.8); y = r.uniform(y0 + 12, y1 - l)
        x = r.uniform(-7, 7) if route else r.choice((-1, 1)) * r.uniform(9.5, 15.0)
        b = (np.abs(Fe.x - x) < w / 2) & (Fe.y > y) & (Fe.y < y + l) & (ch if route else hors); Fe.rgb[b] *= r.uniform(0.91, 1.05)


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
    passages, aux refuges et hors de la chaussée."""
    sur = lambda x, y: bat.p.lire(bat.p.chaussee, x, y) and all(math.hypot((x - a) * 0.35, y - b) > 3.2 for a, b in passages); r = []
    for x, y0, y1, demi, trait, pas in bat.st['lignes']:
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
