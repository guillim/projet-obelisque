"""Feuillage taillé et feuille d'atlas du jardin des Tuileries (T271, docs/domaines/zones.md).

Les bosquets des Tuileries sont des masses taillées : un flanc droit de feuilles, un dessous continu percé de ciel, des rangs
de troncs dessous. Ils sont dessinés ainsi : un rideau le long du contour de chaque bosquet et un plafond de feuilles à
hauteur de la fourche, au lieu d'un arbre entier par tronc (dont l'image, vue de dessous, était presque noire). Tout ce qui
est découpé ou texturé dans le jardin tient dans un atlas de bandes horizontales (u se répète) et un seul maillage, sur le
matériau ajouré de la place (`ajoure`, temporaire.ts : non éclairé, alpha testé), donc la lumière est cuite dans les sommets.
"""
import io, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from zones_outils import Maille, VERS_SOLEIL

L_AT, H_AT = 1024, 1536
# bandes de l'atlas : (premier rang, hauteur en pixels, période en mètres le long de u)
BANDES = {'lisiere': (0, 352, 20.0), 'plafond': (352, 256, 21.0), 'mur': (608, 256, 12.0), 'haie': (864, 64, 12.0), 'fleurs': (928, 64, 9.0), 'arceaux': (992, 32, 10.0), 'pavillon': (1024, 384, 1024.0)}


def bruit(l, h, nx, ny, graine):
    """Bruit doux de 0 à 1 qui se raccorde de gauche à droite."""
    q = np.random.RandomState(graine).rand(ny + 3, nx); q = np.concatenate([q[:, -2:], q, q[:, :3]], 1)
    k = l / nx; im = Image.fromarray((q * 255).astype(np.uint8)).resize((int(round(q.shape[1] * k)), h + int(round(3 * h / ny))), Image.BICUBIC)
    a = np.asarray(im, float) / 255; o = int(round(2 * k)); return a[:h, o:o + l]


def _feuilles(l, h, n, taille, tons, graine, dens=None, alpha_fond=0, fond=(20, 28, 10)):
    """Semis de feuilles peintes du fond (sombre) vers l'avant (clair), raccordé de gauche à droite. `dens(x, y)` : 0 à 1."""
    r = np.random.RandomState(graine); K = 2
    im = Image.new('RGBA', (l * K, h * K), (*fond, alpha_fond)); d = ImageDraw.Draw(im)
    for i in range(n):
        x, y = r.rand() * l, r.rand() * h; p = i / n
        if dens is not None and r.rand() > dens(x, y, p): continue
        a, s = r.rand() * math.pi, taille * (0.7 + 0.6 * r.rand()); e = 0.42 + 0.25 * r.rand()
        c0, c1 = tons[0], tons[1]; q = min(1.0, max(0.0, p * 0.85 + (r.rand() - 0.5) * 0.55)); c = [c0[k] + (c1[k] - c0[k]) * q for k in range(3)]
        if r.rand() < 0.07: c = [c[0] * 1.2 + 14, c[1] * 1.06, c[2] * 0.8]
        ca, sa = math.cos(a), math.sin(a)
        pts = [(s * u, s * e * v) for u, v in ((-1, 0), (-0.4, 0.8), (0.4, 0.75), (1, 0), (0.4, -0.75), (-0.4, -0.8))]
        for ox in ((0, -l) if x > l / 2 else (0, l)):
            P = [((x + ox + u * ca - v * sa) * K, (y + u * sa + v * ca) * K) for u, v in pts]
            if max(p_[0] for p_ in P) < 0 or min(p_[0] for p_ in P) > l * K: continue
            d.polygon(P, fill=(*[int(min(255, v)) for v in c], 255))
            if s > 5: d.line([P[0], P[3]], fill=(*[int(min(255, v * 1.12)) for v in c], 255), width=1)
    return im.resize((l, h), Image.BOX)


def _lisiere(l, h):
    b = bruit(l, h, 11, 6, 3); f = bruit(l, h, 60, 1, 4)[0]; g = bruit(l, h, 9, 1, 5)[0]
    def dens(x, y, p):
        xi = int(x) % l; haut = 5 + 5 * f[xi] + 5 * g[xi]; bas = h - 10 - 22 * f[(xi * 3 + 200) % l] - 18 * g[(xi + 400) % l]     # dessus taillé au cordeau, dessous à peine plus libre
        if y < haut or y > bas: return 0.0
        m = b[min(h - 1, int(y)), xi]                                       # paquets de feuilles : pleins au soleil, creux sombres
        return 0.25 + 0.75 * m if p > 0.35 else 1.0
    im = _feuilles(l, h, 34000, 6.0, ((22, 34, 10), (118, 146, 52)), 7, dens)
    a = np.asarray(im, float).copy(); y = np.arange(h)[:, None]            # le cœur du rideau est plein : l'ombre du feuillage, pas le ciel
    plein = (y > 14) & (y < h - 62) & (b > 0.24) & (a[..., 3] < 255); a[plein, :3] = a[plein, :3] * (a[plein, 3:] / 255) + np.array([24, 34, 12]) * (1 - a[plein, 3:] / 255); a[plein, 3] = 255; a[..., :3] *= (0.62 + 0.62 * bruit(l, h, 16, 7, 8))[..., None]
    return np.clip(a, 0, 255)


def _plafond(l, h):
    """Dessous des couronnes : charpentières, masses sombres, feuilles traversées par le soleil, trous de ciel."""
    # se raccorde aussi de haut en bas par retournement (les rangs voisins sont en miroir) : rien à faire ici
    b = bruit(l, h, 22, 6, 13); c = bruit(l, h, 62, 16, 14)
    dens = lambda x, y, p: 0.0 if c[int(y), int(x) % l] * 0.65 + b[int(y), int(x) % l] * 0.35 < 0.31 else 1.0
    im = _feuilles(l, h, 46000, 3.7, ((34, 50, 14), (132, 158, 50)), 17, dens)
    a = np.asarray(im, float).copy(); d = Image.new('L', (l * 2, h * 2), 0); t = ImageDraw.Draw(d); r = np.random.RandomState(5)
    for i in range(16):
        x, y, an = r.rand() * l, r.rand() * h, r.rand() * 6.28; w = 5.0
        for k in range(26):
            x2, y2 = x + 9 * math.cos(an), y + 6 * math.sin(an)
            for ox in (-l, 0, l): t.line([((x + ox) * 2, y * 2), ((x2 + ox) * 2, y2 * 2)], fill=255, width=max(1, int(w)))
            x, y, w = x2, y2, w * 0.93; an += (r.rand() - 0.5) * 0.6
    br = np.asarray(d.resize((l, h), Image.BOX), float) / 255
    a[..., :3] *= (0.32 + 0.62 * bruit(l, h, 15, 5, 19) + 0.62 * bruit(l, h, 70, 18, 20))[..., None]
    a[..., :3] = a[..., :3] * (1 - br[..., None]) + np.array([46, 38, 26]) * br[..., None]; a[..., 3] = np.maximum(a[..., 3], br * 255)
    return np.clip(a, 0, 255)


def _haie(l, h):
    f = bruit(l, h, 90, 1, 23)[0]
    a = np.array(_feuilles(l, h, 9000, 3.6, ((20, 32, 12), (92, 122, 50)), 21, lambda x, y, p: 0.0 if y < 2 + 5 * f[int(x) % l] else 1.0), float)
    k = a[9:, :, 3:] / 255; a[9:, :, :3] = a[9:, :, :3] * k + np.array([18, 26, 10]) * (1 - k); a[9:, :, 3] = 255; return a


def _fleurs(l, h):
    """Bord d'un massif : tiges et feuillage, têtes de fleurs vers le haut."""
    im = _feuilles(l, h, 5200, 4.2, ((26, 42, 16), (104, 136, 58)), 31, lambda x, y, p: min(1.0, max(0.0, (y - 12 - 9 * math.sin(x * 0.11) - 5 * math.sin(x * 0.31)) / 22)))
    d = ImageDraw.Draw(im); r = np.random.RandomState(33); teintes = [(222, 120, 150), (238, 232, 220), (168, 122, 190), (232, 196, 84), (204, 74, 70)]
    for i in range(330):
        x, y = r.rand() * l, 5 + r.rand() ** 1.5 * 34; c = teintes[(int(x / 60) + int(r.rand() * 2)) % 5]; s = 2.2 + 1.8 * r.rand()
        for k in range(3): d.ellipse([x - s + k * 1.2, y - s * 0.8 + k * 0.6, x + s - k, y + s * 0.8 - k], fill=(*[int(v * (0.72 + 0.14 * k)) for v in c], 255))
    return np.asarray(im, float)


def _arceaux(l, h):
    """Arceaux de fonte verte qui bordent les pelouses : demi-cercles qui se croisent, posés tous les 33 cm."""
    K = 6; im = Image.new('RGBA', (l * K, h * K), (44, 62, 46, 0)); d = ImageDraw.Draw(im); pas = l / 32
    for i in range(-2, 33):
        x0 = i * pas; d.arc([x0 * K, 3 * K, (x0 + pas * 1.5) * K, h * 1.9 * K], 180, 360, fill=(58, 84, 60, 255), width=int(2.6 * K))
    d.rectangle([0, (h - 9) * K, l * K, (h - 7) * K], fill=(58, 84, 60, 255))
    return np.asarray(im.resize((l, h), Image.BOX), float)


def _mur(l, h):
    """Mur de terrasse de 4,3 m : assises de pierre calcaire, joints, coulures sous le cordon, parapet à panneaux, pied verdi."""
    m = h / 4.3; r = np.random.RandomState(41); a = np.empty((h, l, 3)); a[:] = (206, 196, 174); y = lambda z: int(round(h - z * m))
    z, k = 0.0, 0
    while z < 3.36:
        e = 0.42 if z > 0.1 else 0.62; y0, y1 = y(min(3.4, z + e)), y(z); x = int(r.rand() * 80)
        deb = x
        while x < deb + l:
            w = int((0.8 + 0.5 * r.rand()) * l / 12); w = min(w, deb + l - x); t = 0.86 + 0.2 * r.rand(); c = np.array([1.0, 0.99 + 0.02 * r.rand(), 0.95 + 0.07 * r.rand()]) * t
            for q in range(x, x + w): a[y0:y1, q % l] *= c
            a[y0:y1, x % l] *= 0.66; a[y0:y1, (x + 1) % l] *= 1.06; x += w
        a[y0] *= 0.68; a[min(h - 1, y0 + 1)] *= 1.07; z += e; k += 1
    # cordon, puis parapet : tablette, travées de balustres entre des dés pleins (3 m), couronnement ; le vide entre les balustres est découpé
    alpha = np.full((h, l), 255.0); a[y(3.52):y(3.36)] = (222, 213, 192); a[y(3.36):y(3.36) + 9] *= np.linspace(0.45, 0.95, 9)[:, None, None]
    a[y(4.3):y(3.52)] = (210, 201, 181); q4 = l // 4; ya, yb = y(4.12), y(3.6); zb = np.linspace(1, 0, yb - ya)
    prof = np.interp(zb, [0, 0.07, 0.1, 0.16, 0.34, 0.5, 0.66, 0.8, 0.86, 0.9, 1.0], [0.92, 0.92, 0.55, 0.62, 0.95, 0.86, 0.52, 0.42, 0.55, 0.92, 0.92])
    for i in range(4):
        x0, x1 = i * q4 + 30, (i + 1) * q4 - 30; pas = (x1 - x0) / 9
        a[y(4.3):y(3.52), i * q4] *= 0.72; a[ya + 5:yb - 5, i * q4 + 8:i * q4 + 22] *= 0.86; a[ya + 5:yb - 5, (i + 1) * q4 - 22:(i + 1) * q4 - 8] *= 0.86
        e = ((np.arange(x0, x1) - x0) / pas % 1 - 0.5) * 2                       # -1 à 1 à travers chaque balustre
        plein = np.abs(e)[None] < prof[:, None]; rond = 0.62 + 0.46 * np.sqrt(np.clip(1 - (e[None] / prof[:, None]) ** 2, 0, 1)) - 0.16 * e[None]
        a[ya:yb, x0:x1] *= rond[..., None]; alpha[ya:yb, x0:x1] = plein * 255.0
    a[y(4.14):y(4.14) + 2] *= 0.72
    g1, g2 = bruit(l, h, 60, 1, 43)[0], bruit(l, h, 12, 1, 44)[0]; zz = (h - np.arange(h))[:, None] / m
    coul = np.clip(1 - (3.36 - zz) / (0.4 + 2.4 * g1[None] ** 2), 0, 1) * (zz < 3.36) * np.clip(g1 * 1.5 - 0.35, 0, 1)[None]
    a *= (1 - 0.42 * coul * (0.4 + g2[None]))[..., None]
    a *= (0.88 + 0.22 * bruit(l, h, 9, 3, 45))[..., None] * (0.95 + 0.1 * bruit(l, h, 90, 24, 46))[..., None]
    pied = np.clip(1 - zz / (0.35 + 0.9 * g2[None]), 0, 1); a = a * (1 - 0.45 * pied[..., None]) + np.array([86, 88, 60]) * 0.45 * pied[..., None]
    a += r.normal(0, 4.5, (h, l, 1)); return np.dstack([np.clip(a, 0, 255), alpha])


# T287 : les façades des deux pavillons (Jeu de Paume, Orangerie), peintes d'après photos regardées, jamais copiées. Cinq tuiles côte à
# côte dans la bande `pavillon` (colonnes de l'atlas ; la période de la bande vaut sa largeur, `uv('pavillon', colonne, t)`) : la travée
# d'un long côté, baie en plein cintre découpée ; son fond vitré, posé 45 cm derrière ; la grande arcade d'un petit côté, découpée ; sa
# verrière ; la pierre à refends seule (angles, flancs des petits côtés, fond des arcades aveugles).
PAV = {'travee': (0, 256), 'vitre': (256, 512), 'arche': (512, 768), 'verriere': (768, 960), 'pierre': (960, 1024)}
# hauteurs en mètres au-dessus de la terrasse. Mur de 6,9 m sous la corniche ; baie : axe, demi-largeur, appui, naissance du cintre
PAV_H, PAV_L, PAV_LA = 6.9, 4.6, 7.0
PAV_BAIE, PAV_ARCHE = (2.3, 1.15, 0.95, 4.35), (3.5, 1.9, 0.35, 3.95)
PAV_FOND, PAV_FOND_A = (0.6, 5.8), (0.0, 6.2)


def _pav_mur(w, h, larg, ouv=None, pil=False):
    """Mur de pierre blonde à refends : soubassement, architrave et frise sous la corniche, pilastres aux bords de la travée (`pil`),
    baie en plein cintre découpée (`ouv`) avec son archivolte, sa clef, son imposte et son appui."""
    K = 3; im = Image.new('RGBA', (w * K, h * K), (206, 196, 174, 255)); d = ImageDraw.Draw(im); sx, sy = w * K / larg, h * K / PAV_H
    T = lambda k, a=255: (min(255, int(206 * k)), min(255, int(196 * k)), min(255, int(174 * k)), a)
    R = lambda x0, z0, x1, z1, k: d.rectangle([x0 * sx, (PAV_H - z1) * sy, x1 * sx - 1, (PAV_H - z0) * sy - 1], fill=T(k))
    R(0, 0, larg, 0.72, 0.92); R(0, 0.72, larg, 0.8, 1.08); R(0, 0.68, larg, 0.72, 0.7)
    z = 1.26
    while z < 6.15: R(0, z - 0.03, larg, z, 0.7); R(0, z - 0.06, larg, z - 0.03, 1.07); z += 0.46
    R(0, 6.2, larg, 6.5, 1.06); R(0, 6.2, larg, 6.24, 0.7); R(0, 6.34, larg, 6.36, 0.84); R(0, 6.5, larg, 6.55, 1.13); R(0, 6.55, larg, PAV_H, 0.98); R(0, 6.74, larg, PAV_H, 0.66)
    if pil:
        for xc in (0, larg):
            R(xc - 0.27, 0.8, xc + 0.27, 6.2, 1.05); R(xc + 0.27, 0.8, xc + 0.31, 6.2, 0.7); R(xc - 0.33, 0.8, xc + 0.33, 1.0, 1.09)
            R(xc - 0.33, 5.9, xc + 0.33, 6.2, 1.11); R(xc - 0.33, 5.86, xc + 0.33, 5.9, 0.68)
    if ouv:
        cx, hw, ap, na = ouv; m = 0.31 if pil else 0.0; zc = na + hw
        E = lambda r: [(cx - r) * sx, (PAV_H - na - r) * sy, (cx + r) * sx, (PAV_H - na + r) * sy]
        Q = lambda x, z: (x * sx, (PAV_H - z) * sy)
        R(m, na - 0.14, larg - m, na + 0.08, 1.09); R(m, na - 0.18, larg - m, na - 0.14, 0.68)
        for r, k in ((hw + 0.3, 0.68), (hw + 0.26, 1.1), (hw + 0.12, 0.86), (hw + 0.09, 1.06)): d.pieslice(E(r), 180, 360, fill=T(k))
        d.polygon([Q(cx - 0.17, zc - 0.03), Q(cx + 0.17, zc - 0.03), Q(cx + 0.25, zc + 0.52), Q(cx - 0.25, zc + 0.52)], fill=T(1.13), outline=T(0.7))
        R(cx - hw - 0.14, ap - 0.15, cx + hw + 0.14, ap, 1.1); R(cx - hw - 0.14, ap - 0.19, cx + hw + 0.14, ap - 0.15, 0.68); R(cx - hw - 0.04, ap, cx + hw + 0.04, na, 0.74)
        vide = (150, 142, 124, 0); d.rectangle([(cx - hw) * sx, (PAV_H - na) * sy - 1, (cx + hw) * sx, (PAV_H - ap) * sy], fill=vide); d.pieslice(E(hw), 180, 360, fill=vide)
    return np.asarray(im.resize((w, h), Image.BOX), float)


def _pav_vitre(w, h, larg, z0, z1, ouv, nv, graine):
    """Fond d'une baie, vu à travers elle : verre gris-bleu qui renvoie le ciel en haut et les arbres en bas, carreau par carreau,
    petits-bois clairs et éventail dans le cintre, ombre de l'embrasure en haut et d'un côté ; autour, la pierre de l'embrasure à l'ombre."""
    cx, hw, ap, na = ouv; r = np.random.RandomState(graine)
    xx = (np.arange(w) + 0.5)[None] * larg / w + np.zeros((h, 1)); zz = z1 - (np.arange(h) + 0.5)[:, None] * (z1 - z0) / h + np.zeros((1, w))
    dans = lambda x, z: ((np.abs(x - cx) < hw) & (z > ap) & (z <= na)) | ((z > na) & ((x - cx) ** 2 + (z - na) ** 2 < hw * hw))
    t = np.clip((zz - ap) / (na + hw - ap), 0, 1)
    a = np.array([70, 86, 98.0]) * (1 - t[..., None]) + np.array([168, 186, 200.0]) * t[..., None]
    arbres = (bruit(w, h, 5, 4, graine) + (0.42 - t) * 1.5) > 0.62
    a[arbres] = a[arbres] * 0.35 + np.array([42, 56, 46.0]) * 0.65
    pw = 2 * hw / nv; ph = (na - ap) / max(1, round((na - ap) / (pw * 1.25)))
    ix = np.floor((xx - cx + hw) / pw).astype(int); iz = np.floor((zz - ap) / ph).astype(int)
    a *= (0.86 + 0.28 * r.rand(64, 64)[iz % 64, ix % 64])[..., None]
    K = 3; im = Image.new('L', (w * K, h * K), 0); d = ImageDraw.Draw(im); sx, sy = w * K / larg, h * K / (z1 - z0)
    Q = lambda x, z: (x * sx, (z1 - z) * sy); ep = lambda e, s: max(2, int(round(e * s)))
    for i in range(nv + 1):
        x = cx - hw + i * pw; d.line([Q(x, ap), Q(x, na + (hw if 2 * i == nv else 0))], fill=255, width=ep(0.1 if i in (0, nv) else 0.06, sx))
    z = ap
    while z < na - 0.2: d.line([Q(cx - hw, z), Q(cx + hw, z)], fill=255, width=ep(0.1 if z == ap else 0.06, sy)); z += ph
    d.line([Q(cx - hw, na), Q(cx + hw, na)], fill=255, width=ep(0.11, sy))
    for rr, e in ((hw - 0.03, 0.1), (hw * 0.45, 0.06)): d.arc([Q(cx - rr, na + rr), Q(cx + rr, na - rr)], 180, 360, fill=255, width=ep(e, (sx + sy) / 2))
    for g in range(1, 6):
        c, s_ = math.cos(g * math.pi / 6), math.sin(g * math.pi / 6); d.line([Q(cx + hw * 0.45 * c, na + hw * 0.45 * s_), Q(cx + hw * c, na + hw * s_)], fill=255, width=ep(0.06, (sx + sy) / 2))
    bar = (np.asarray(im.resize((w, h), Image.BOX), float) / 255)[..., None]; a = a * (1 - bar) + np.array([198, 194, 182.0]) * bar
    a[dans(xx, zz) & ~dans(xx - 0.22, zz + 0.3)] *= 0.55
    fond = ~dans(xx, zz); a[fond] = np.array([122, 114, 98.0])
    return np.dstack([a, np.full((h, w), 255.0)])


def _pavillon(l, h):
    a = np.zeros((h, l, 4)); p = lambda n: slice(*PAV[n])
    a[:, p('travee')] = _pav_mur(256, h, PAV_L, PAV_BAIE, True); a[:, p('arche')] = _pav_mur(256, h, PAV_LA, PAV_ARCHE); a[:, p('pierre')] = _pav_mur(64, h, PAV_L)
    a[:, p('vitre')] = _pav_vitre(256, h, PAV_L, *PAV_FOND, PAV_BAIE, 4, 61); a[:, p('verriere')] = _pav_vitre(192, h, PAV_LA, *PAV_FOND_A, PAV_ARCHE, 6, 62)
    a[..., :3] *= (0.9 + 0.2 * bruit(l, h, 9, 3, 63))[..., None] * (0.96 + 0.08 * bruit(l, h, 90, 30, 64))[..., None]
    a[..., :3] = np.clip(a[..., :3] + np.random.RandomState(65).normal(0, 3.5, (h, l, 1)), 0, 255); return a


def atlas(qualite=62):
    """Atlas RVBA en WebP, première ligne en haut des bandes (v = 1 - rang / H une fois retourné, voir `uv`)."""
    a = np.zeros((H_AT, L_AT, 4)); f = dict(lisiere=_lisiere, plafond=_plafond, mur=_mur, haie=_haie, fleurs=_fleurs, arceaux=_arceaux, pavillon=_pavillon)
    for n, (y0, h, _) in BANDES.items():
        b = np.array(f[n](L_AT, h)); vide = b[..., 3] < 8                    # sous le vide, la couleur moyenne : pas de liseré noir dans les mipmaps
        if vide.any(): b[vide, :3] = b[~vide][:, :3].mean(0)
        a[y0:y0 + h] = b
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'); s = io.BytesIO(); im.save(s, 'WEBP', quality=qualite, alpha_quality=60, method=6, exact=True); return s.getvalue(), im


def uv(bande, u_m, t):
    """Coordonnées d'atlas : `u_m` mètres le long de la bande, `t` de 0 (bas) à 1 (haut). Le rang 0 de l'image est à v = 0."""
    y0, h, p = BANDES[bande]; return (u_m / p, (y0 + h - 1.5 - t * (h - 3)) / H_AT)


# ---------------------------------------------------------------- contours des bosquets
def masse(pts, demi, ferme=5):
    """Masque de 1 m : carrés de demi-côté `demi` autour des troncs, trous fermés. Rend (masque, x0, y0)."""
    x0, y0 = math.floor(min(p[0] for p in pts)) - 12, math.floor(min(p[1] for p in pts)) - 12
    l, h = math.ceil(max(p[0] for p in pts)) + 12 - x0, math.ceil(max(p[1] for p in pts)) + 12 - y0
    im = Image.new('L', (l, h), 0); d = ImageDraw.Draw(im)
    for x, y in pts: d.rectangle([round(x - demi - x0), round(y - demi - y0), round(x + demi - x0) - 1, round(y + demi - y0) - 1], fill=255)
    im = im.filter(ImageFilter.MaxFilter(ferme)).filter(ImageFilter.MinFilter(ferme)); return np.asarray(im) > 0, x0, y0


def _simplifier(p, tol):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; L = math.dist(a, b) or 1e-9
    e = [abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / L if L > 1e-6 else math.dist(a, q) for q in p]; i = int(np.argmax(e))
    return [a, b] if e[i] <= tol else _simplifier(p[:i + 1], tol)[:-1] + _simplifier(p[i:], tol)


def contours(m, x0, y0, tol=2.3):
    """Contours fermés du masque, intérieur à gauche, simplifiés."""
    suiv = {}; h, l = m.shape; M = lambda x, y: 0 <= x < l and 0 <= y < h and m[y, x]
    ys, xs = np.nonzero(m)
    for x, y in zip(xs.tolist(), ys.tolist()):
        for a, b, v in (((x, y), (x + 1, y), (x, y - 1)), ((x + 1, y), (x + 1, y + 1), (x + 1, y)), ((x + 1, y + 1), (x, y + 1), (x, y + 1)), ((x, y + 1), (x, y), (x - 1, y))):
            if not M(*v): suiv.setdefault(a, []).append(b)
    r = []
    while suiv:
        a = next(iter(suiv)); p = [a]
        while True:
            q = suiv[p[-1]]; b = q.pop()
            if not q: del suiv[p[-1]]
            if b == a: break
            p.append(b)
        k = max(range(len(p)), key=lambda i: math.dist(p[i], p[0])); s = _simplifier(p[:k + 1], tol)[:-1] + _simplifier(p[k:] + [p[0]], tol)[:-1]
        if len(s) >= 3: r.append([(x + x0, y + y0) for x, y in s])
    return r


def couper(m, x):
    """Le maillage en deux, ouest et est de `x` (centre de chaque triangle) : ce qui est derrière la caméra sort du champ d'un bloc."""
    r = []
    for est in (False, True):
        k = Maille(m.attrs); vu = {}
        for i in range(0, len(m.idx), 3):
            t = m.idx[i:i + 3]
            if (sum(m.a['position'][q * 3] for q in t) / 3 >= x) != est: continue
            for q in t:
                if q not in vu:
                    vu[q] = k.n()
                    for n, c in m.attrs.items(): k.a[n] += m.a[n][q * c:q * c + c]
                k.idx.append(vu[q])
        r.append(k)
    return r


class Feuillage(Maille):
    """Maillage du matériau ajouré : position, normale, uv, couleur (linéaire, lumière cuite)."""
    def __init__(self): super().__init__({'position': 3, 'normal': 3, 'uv': 2, 'color': 3}); self.r = np.random.RandomState(271)

    def bosquet(self, pts, bas, haut, z0=0.0, demi=4.2, plafond=True, pas=7.5, relief=1.0):
        """Masse taillée au-dessus des troncs `pts` : rideau de `bas` à `haut` (m au-dessus de z0) et plafond percé."""
        m, x0, y0 = masse(pts, demi); r = self.r; S = VERS_SOLEIL; q = math.hypot(S[0], S[1])
        for c in contours(m, x0, y0):
            u = r.rand() * 20; n = len(c); s = []                                # sommets du rideau, avec un peu de jeu
            for a, b in zip(c, c[1:] + c[:1]):
                L = math.dist(a, b); k = max(1, round(L / pas)); s += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k, i == 0) for i in range(k)]
            # T283, étape 3 : le rideau n'est plus un mur droit. Chaque sommet a son profil : dessous rentré et de hauteur inégale (de
            # 0,6 m sous `bas` à 1,5 m au-dessus), ventre poussé dehors à mi-hauteur (0,45 à 0,9 m : plus, les pans de 7,5 m font des pointes de cristal), tête rentrée de 0,5 m. Déplacé le long
            # de la normale du sommet (la bissectrice aux coins) : les pans voisins restent joints.
            ns = []
            for i in range(len(s)):
                a, b, c = s[i - 1], s[i], s[(i + 1) % len(s)]; l0, l1 = math.hypot(b[0] - a[0], b[1] - a[1]), math.hypot(c[0] - b[0], c[1] - b[1])
                vx, vy = (b[1] - a[1]) / l0 + (c[1] - b[1]) / l1, -(b[0] - a[0]) / l0 - (c[0] - b[0]) / l1; k = math.hypot(vx, vy) or 1.0; ns.append((vx / k, vy / k))
            # La tête reste coupée droit, à 10 cm près (T271, d'après les photos). `relief` 0 : rideau droit (haie du bord de carte).
            jeu = [dict(bas=(relief * (-0.55 - 0.3 * r.rand()), bas + relief * (-0.4 + 1.7 * r.rand() ** 2) + (r.rand() - 0.5) * 0.4), ventre=(relief * (0.45 + 0.45 * r.rand()), bas + (haut - bas) * (0.42 + 0.16 * r.rand())),
                        tete=(relief * -0.5, haut + (r.rand() - 0.5) * 0.16), ton=0.86 + 0.28 * r.rand()) for _ in s]
            for i in range(len(s)):
                j = (i + 1) % len(s); a, b = s[i], s[j]; L = math.hypot(b[0] - a[0], b[1] - a[1])
                nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L; ens = max(0.0, (nx * S[0] + ny * S[1]) / q)
                P = lambda e, n, g: (e[0] + n[0] * g[0], e[1] + n[1] * g[0], z0 + g[1])
                f = lambda g, k: [g['ton'] * ((0.36 + 0.86 * ens) * t) * k for t in ((1.0, 1.0, 0.8) if ens > 0.05 else (0.92, 1.0, 0.9))]
                dos = lambda g, k: [g['ton'] * (0.34 + 0.62 * ens) * t * k for t in (1.0, 1.0, 0.6)]
                for (ca, va, ka), (cb, vb, kb) in ((('bas', 0.0, 0.58), ('ventre', 0.5, 1.0)), (('ventre', 0.5, 1.0), ('tete', 1.0, 0.9))):
                    Q = [P(a, ns[i], jeu[i][ca]), P(b, ns[j], jeu[j][ca]), P(b, ns[j], jeu[j][cb]), P(a, ns[i], jeu[i][cb])]
                    uvs = [uv('lisiere', u, va), uv('lisiere', u + L, va), uv('lisiere', u + L, vb), uv('lisiere', u, vb)]
                    self.face(Q, (nx, ny, 0), uv=uvs, color=[f(jeu[i], ka), f(jeu[j], ka), f(jeu[j], kb), f(jeu[i], kb)])
                    # vu de dedans : à contre-jour, plus jaune quand le soleil est derrière
                    self.face(Q, (-nx, -ny, 0), uv=uvs, color=[dos(jeu[i], 1), dos(jeu[j], 1), dos(jeu[j], 1), dos(jeu[i], 1)])
                u += L
        if not plafond: return
        # plafond : bandes de 6 m en y, coupées au contour, hauteurs et tons irréguliers aux sommets d'une trame commune
        H, l = m.shape; ry = lambda y: np.random.RandomState((int(y) * 7919 + 13) % 2**31)
        def noeud(x, y):
            h = abs(math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1; g = abs(math.sin(x * 39.3 + y * 11.13) * 24634.63) % 1; return bas + 0.55 + 1.1 * h, 0.55 + 0.75 * g
        t = 3
        for k, y in enumerate(range(0, H, 2 * t)):
            rang = m[min(H - 1, y + t)]; x = 0
            while x < l:
                if not rang[x]: x += 1; continue
                e = x
                while e < l and rang[e]: e += 1
                xs = [x] + [v for v in range((x // 6 + 1) * 6, e, 6) if v - x > 2 and e - v > 2] + [e]; x = e
                for xa, xb in zip(xs, xs[1:]):
                    c = [(xa, y), (xb, y), (xb, y + 2 * t), (xa, y + 2 * t)]; h = [noeud(p + x0, w + y0) for p, w in c]
                    v = lambda w: 0.0 if ((w // (2 * t)) % 2) else 1.0
                    self.face([(p + x0, w + y0, z0 + g[0]) for (p, w), g in zip(c, h)], (0, 0, -1), uv=[uv('plafond', p + x0, v(w)) for p, w in c],
                              color=[[g[1] * 0.95, g[1], g[1] * 0.6] for g in h])
                    if k % 4 or xb - xa < 3: continue
                    # retombées : un rang sur quatre, une frange de feuilles pend du plafond, qui n'est plus une nappe lisse
                    A, B, ha, hb = (xa + x0, y + y0), (xb + x0, y + y0), h[0], h[1]; u = xa * 1.3 + y; d = 0.7 + 0.8 * r.rand()
                    P = [(*A, z0 + ha[0] - d), (*B, z0 + hb[0] - d), (*B, z0 + hb[0]), (*A, z0 + ha[0])]; U = [uv('lisiere', u, 0), uv('lisiere', u + xb - xa, 0), uv('lisiere', u + xb - xa, 0.3), uv('lisiere', u, 0.3)]
                    for sg in (1, -1): self.face(P, (0, sg, 0), uv=U, color=[[g * t for t in (1.0, 1.0, 0.62)] for g in (0.62, 0.62, 0.5, 0.5)])

    def bande(self, a, b, z0, z1, bande, coul, n=None, u0=0.0, t0=0.0, t1=1.0, dos=None):
        """Pan vertical de a à b (normale à droite de a→b si `n` est absent) sur une bande de l'atlas ; `dos` : teinte de l'autre face."""
        L = math.dist(a[:2], b[:2]); n = n or ((b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0)
        za, zb = z0 if isinstance(z0, tuple) else (z0, z0); zc, zd = z1 if isinstance(z1, tuple) else (z1, z1)
        P = [(a[0], a[1], za), (b[0], b[1], zb), (b[0], b[1], zd), (a[0], a[1], zc)]; U = [uv(bande, u0, t0), uv(bande, u0 + L, t0), uv(bande, u0 + L, t1), uv(bande, u0, t1)]
        self.face(P, n, uv=U, color=[coul] * 4)
        if dos: self.face(P, tuple(-v for v in n), uv=U, color=[dos] * 4)

    def haie(self, a, b, e, h):
        """Haie taillée de demi-épaisseur `e` : deux flancs de feuilles et un dessus plus clair."""
        L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); q = math.hypot(*VERS_SOLEIL[:2])
        A = [(a[0] + n[0] * e * s, a[1] + n[1] * e * s) for s in (1, -1)]; B = [(b[0] + n[0] * e * s, b[1] + n[1] * e * s) for s in (1, -1)]
        for i, s in ((0, 1), (1, -1)):
            ens = max(0.0, s * (n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1]) / q); k = 0.5 + 0.75 * ens
            self.bande(A[i], B[i], 0, h, 'haie', [k, k, k * 0.86], (n[0] * s, n[1] * s, 0), u0=a[0] + a[1])
        z = h - 0.05; self.face([(*A[0], z), (*B[0], z), (*B[1], z), (*A[1], z)], (0, 0, 1), color=[[1.35, 1.35, 1.0]] * 4,
                                uv=[uv('haie', 0, 0.05), uv('haie', L, 0.05), uv('haie', L, 0.85), uv('haie', 0, 0.85)])

    def haie_haute(self, a, b, h):
        """Haie de bord de carte, vue d'un seul côté : trois rangs de feuilles, le dernier frangé, plus sombre au pied."""
        for i in range(3):
            k = (0.42, 0.55, 0.7)[i]; self.bande(a, b, h * i / 3 - (0.08 if i else 0), h * (i + 1) / 3, 'haie', [k, k, k * 0.88], (0, -1, 0), u0=i * 1.3, t1=1.0 if i == 2 else 0.84)

    def oranger(self, x, y, rot, ech):
        """Tête d'un oranger en caisse : boule taillée de feuilles, frange découpée tout autour, quelques oranges peintes par le ton."""
        S = VERS_SOLEIL; cz, ray, n = 2.45, 0.82 * ech, 9; lat = (-1.25, -0.6, 0.1, 0.75, 1.4)
        def P(i, q):
            a, b = rot + 2 * math.pi * i / n, lat[q]; e = ray * (1 + 0.09 * math.sin(i * 2.3 + q * 1.7 + rot)); return (x + e * math.cos(b) * math.cos(a), y + e * math.cos(b) * math.sin(a), cz + e * math.sin(b))
        def ton(p):
            v = [(p[0] - x) / ray, (p[1] - y) / ray, (p[2] - cz) / ray]; e = max(0.0, sum(v[k] * S[k] for k in range(3))); h = 0.5 + 0.5 * v[2]; k = 0.38 + 0.34 * h + 0.85 * e; return [k, k, k * 0.8]
        for q in range(len(lat) - 1):
            for i in range(n):
                p = [P(i, q), P(i + 1, q), P(i + 1, q + 1), P(i, q + 1)]; m = [sum(v[k] for v in p) / 4 - (x, y, cz)[k] for k in range(3)]; u = i * 0.75 + q * 2.3
                self.face(p, m, uv=[uv('haie', u, 0.1), uv('haie', u + 0.75, 0.1), uv('haie', u + 0.75, 0.82), uv('haie', u, 0.82)], color=[ton(v) for v in p])
        for i in range(5):                                                       # touffes qui dépassent : la silhouette n'est pas lisse
            a = rot + i * 1.256 + 0.4; c, s = math.cos(a), math.sin(a); d = ray * 0.98
            for sg in (1, -1):
                p = [(x - c * d, y - s * d, cz + 0.25), (x + c * d, y + s * d, cz + 0.25), (x + c * d * 0.8, y + s * d * 0.8, cz + ray * 1.1), (x - c * d * 0.8, y - s * d * 0.8, cz + ray * 1.1)]
                self.face(p, (-s * sg, c * sg, 0), uv=[uv('haie', i * 2.0, 0.3), uv('haie', i * 2.0 + 1.6, 0.3), uv('haie', i * 2.0 + 1.6, 1), uv('haie', i * 2.0, 1)], color=[ton(v) for v in p])

    def if_taille(self, x, y, h, ray):
        """T285 : if taillé en cône (bout est, de part et d'autre de l'axe) : sept pans de feuillage serré, sombre, éclairés un par un."""
        S = VERS_SOLEIL; n = 7; rot = (x * 0.37 + y * 0.61) % 6.283
        for i in range(n):
            a, b = rot + 2 * math.pi * i / n, rot + 2 * math.pi * (i + 1) / n; am = (a + b) / 2; nr = (math.cos(am), math.sin(am), 0.4)
            k = 0.4 + 0.62 * max(0.0, (nr[0] * S[0] + nr[1] * S[1] + nr[2] * S[2]) / 1.08); c = [0.62 * k, 0.8 * k, 0.6 * k]; u = i * 0.9
            P = [(x + ray * math.cos(a), y + ray * math.sin(a), 0.12), (x + ray * math.cos(b), y + ray * math.sin(b), 0.12), (x + 0.1 * math.cos(b), y + 0.1 * math.sin(b), h), (x + 0.1 * math.cos(a), y + 0.1 * math.sin(a), h)]
            self.face(P, nr, uv=[uv('haie', u, 0.1), uv('haie', u + 0.9, 0.1), uv('haie', u + 0.5, 0.8), uv('haie', u + 0.4, 0.8)], color=[c] * 4)

    def mur(self, a, b, n, za, zb, parapet=0.9, haut=4.3):
        """Mur de terrasse de a à b (normale n), de za en a à zb en b, balustrade comprise. La bande suit le dessus : sur une rampe, les
        assises penchent avec elle et c'est le pied qui se perd. Pierre à l'ombre réchauffée par le gravier clair."""
        L = math.dist(a[:2], b[:2]); k = max(1, round(L / 9.0)); S = VERS_SOLEIL; nl = max(0.0, n[0] * S[0] + n[1] * S[1]); u0 = (a[0] + a[1]) % 12
        P = lambda s, z: (a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, z); Z = lambda s: za + (zb - za) * s; T = lambda s: 1 - (Z(s) + parapet) / haut
        ton = lambda g: [g * v for v in (0.5 + 0.62 * nl, 0.485 + 0.6 * nl, 0.45 + 0.55 * nl)]; g = [0.93 + 0.14 * self.r.rand() for _ in range(k + 1)]; t = 1 - parapet / haut
        for i in range(k):
            s0, s1 = i / k, (i + 1) / k; c = [ton(g[i]), ton(g[i + 1]), ton(g[i + 1]), ton(g[i])]; u = (u0 + L * s0, u0 + L * s1)
            self.face([P(s0, 0), P(s1, 0), P(s1, Z(s1) + parapet), P(s0, Z(s0) + parapet)], n, uv=[uv('mur', u[0], T(s0)), uv('mur', u[1], T(s1)), uv('mur', u[1], 1), uv('mur', u[0], 1)], color=c)
            # l'autre face du parapet, vue de la terrasse d'en face
            self.face([P(s0, Z(s0)), P(s1, Z(s1)), P(s1, Z(s1) + parapet), P(s0, Z(s0) + parapet)], tuple(-v for v in n), uv=[uv('mur', u[0], t), uv('mur', u[1], t), uv('mur', u[1], 1), uv('mur', u[0], 1)], color=c)

    def bordure(self, poly, bande, h, e, coul, porte=0.0, pose=None):
        """Bande découpée le long d'un polygone, rentrée de `e` m ; `porte` : ouverture au milieu des côtés de plus de 14 m. Rend les pans.
        `pose` (a, b, h, n, u0) : qui dessine chaque pan à la place du feuillage."""
        r = []; sens = 1 if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(poly, poly[1:] + poly[:1])) > 0 else -1
        for a, b in zip(poly, poly[1:] + poly[:1]):
            L = math.dist(a, b)
            if L < 0.3: continue
            n = (sens * (b[1] - a[1]) / L, -sens * (b[0] - a[0]) / L, 0); a, b = [(p[0] - n[0] * e, p[1] - n[1] * e) for p in (a, b)]
            P = lambda s: (a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L)
            for s0, s1 in (((0, L / 2 - porte / 2), (L / 2 + porte / 2, L)) if porte and L > 14 else ((0, L),)):
                if pose: pose(P(s0), P(s1), h, n, a[0] + s0)
                else: self.bande(P(s0), P(s1), 0, h, bande, coul, n, u0=a[0] + s0, dos=[v * 0.8 for v in coul])
                r.append((P(s0), P(s1)))
        return r

    def rang(self, a, b, h, coul):
        """Rang de plantes basses (lavande) : deux pans de feuillage fin en toit, frangés en haut."""
        L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); u = a[0] * 1.7
        for s in (1, -1):
            k = 0.62 + 0.4 * max(0.0, s * (n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1])); e = 0.42 * s
            P = [(a[0] + n[0] * e, a[1] + n[1] * e, 0), (b[0] + n[0] * e, b[1] + n[1] * e, 0), (b[0], b[1], h), (a[0], a[1], h)]
            self.face(P, (n[0] * s, n[1] * s, 0.8), uv=[uv('haie', u, 0), uv('haie', u + L, 0), uv('haie', u + L, 1), uv('haie', u, 1)], color=[[v * k for v in coul]] * 4)

    def reflet(self, centre, zw, rayon, n0):
        """Copie en miroir, sous le plan d'eau, des pans verticaux (parmi les `n0` premiers indices) tournés vers le bassin : vue par le
        trou du sol à travers l'eau, c'est le reflet exact des bosquets et des murs. Derrière eux, un cylindre aux couleurs du ciel."""
        P, U, C, N = (self.a[n] for n in ('position', 'uv', 'color', 'normal')); ajout = []
        for i in range(0, n0, 6):                                                 # chaque pan : deux triangles, quatre sommets qui se suivent
            v = sorted(set(self.idx[i:i + 6])); assert len(v) == 4 and v[3] - v[0] == 3
            pts = [(P[j * 3], -P[j * 3 + 2], P[j * 3 + 1]) for j in v]; n = (N[v[0] * 3], -N[v[0] * 3 + 2], N[v[0] * 3 + 1])
            m = [sum(p[k] for p in pts) / 4 for k in range(3)]; d = (centre[0] - m[0], centre[1] - m[1])
            if abs(n[2]) > 0.5 or max(p[2] for p in pts) < 2.0 or math.hypot(*d) > rayon or n[0] * d[0] + n[1] * d[1] <= 0: continue
            ajout.append(([(x, y, 2 * zw - z) for x, y, z in pts], n, [tuple(U[j * 2:j * 2 + 2]) for j in v], [[w * 0.6 for w in C[j * 3:j * 3 + 3]] for j in v]))
        t = uv('mur', 0.9, 0.985)
        for pts, n, u, c in ajout:
            self.face(pts, n, uv=u, color=c); z = max(p[2] for p in pts)
            if z < 2 * zw - 2.0:                                                  # sous les couronnes : les troncs et leur ombre, d'un ton
                q = sorted(pts, key=lambda p: -p[2])[:2]; f = [[0.075, 0.075, 0.045]] * 2 + [[0.05, 0.055, 0.03]] * 2
                self.face([(*q[0][:2], 0.1), (*q[1][:2], 0.1), (*q[1][:2], q[1][2] - 0.9), (*q[0][:2], q[0][2] - 0.9)], n, uv=[t] * 4, color=f)
        k = 16; R = rayon + 12
        for i in range(k):
            p = [(centre[0] + R * math.cos(q * 2 * math.pi / k), centre[1] + R * math.sin(q * 2 * math.pi / k)) for q in (i, i + 1)]; m = (centre[0] - (p[0][0] + p[1][0]) / 2, centre[1] - (p[0][1] + p[1][1]) / 2, 0)
            # B1055 : son bord haut à 6 cm sous le sol ; au ras du sol, il y perçait en pointillé clair autour du bassin
            for z0, z1, c0, c1 in ((-0.0625, -14.0, [0.62, 0.78, 0.98], [0.36, 0.56, 0.9]), (-14.0, -90.0, [0.36, 0.56, 0.9], [0.12, 0.26, 0.6])):
                self.face([(*p[0], z0), (*p[1], z0), (*p[1], z1), (*p[0], z1)], m, uv=[t] * 4, color=[c0, c0, c1, c1])
