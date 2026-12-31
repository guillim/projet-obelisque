"""Colonne Vendôme (T660 (Vendôme) ; 1810, relevée en 1875 : domaine public), d'après deux photos Panoramax (immergis, 06/2024, rien de copié) et
docs/details-vendome.md. Deux pièces :
- `vendome-colonne`, maillage cuit : le dé du piédestal et le fût, sur une image à elle (matière des murs, donc aucun programme de plus ; la
  place ne copie pas cette matière, le fût ne peut donc pas être une copie à niveaux : un seul maillage, léger). Le fût est une
  bande en hélice de 22 pas ; chaque tour lit l'une des quatre frises de l'image, où des soldats, des cavaliers, des canons et des enseignes
  sont peints en bas-relief (hauteurs dessinées, puis éclairées). L'abscisse de l'image est l'angle autour du fût : le gain du côté à
  l'ombre y est cuit, colonne par colonne, et les quatre faces du dé ont chacune leur panneau de trophées, cuit de même.
- `colonne`, copie avec son modèle de loin au-delà de 45 m : tout le reste en bronze sur `vcMetal` (moulures, tore de laurier, aigles et guirlandes, chapiteau, plate-forme à garde-corps,
  lanternon à dôme, statue drapée, grille basse).
Repère : x, y du lieu, z en haut, origine au pied de l'axe. Statue : la figure drapée `pericles` de figures.py, à la taille."""
import math, random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import scans as SC
import zones_outils as ZO
from cavaliere import Figure
from oeuvres import Metal
from zones_outils import Maille, webp

# niveaux, en mètres au-dessus du pavé : dalle, marches de granit, dé, corniche, tore, fût, chapiteau, plate-forme, lanternon, statue
Z_DALLE, Z_MARCHES, Z_DE, Z_DE_HAUT, Z_COR, Z_FUT = 0.45, 1.25, 1.75, 5.9, 6.9, 7.7
TOURS, PAS = 22, 1.22
Z_CHAP = Z_FUT + TOURS * PAS
Z_PLATE, Z_DOME, Z_PIED, HAUT = Z_CHAP + 1.76, Z_CHAP + 5.76, Z_CHAP + 6.06, 44.3
DEMI_DE, R_BAS, R_HAUT = 2.95, 1.83, 1.62                                             # demi-largeur du dé, rayons du fût au pied et sous le chapiteau
MARCHES = ((4.3, Z_DALLE, 0.85), (3.7, 0.85, Z_MARCHES))                               # demi-largeur, dessous, dessus
GRILLE, PORTEE, PANS = 6.85, 45.0, 24                                                  # demi-côté de la grille basse ; au-delà de la portée, le bronze de loin ; pans du fût par tour
PATINE, FER = 0.24, 0.3
BRONZE, CLAIR, SOMBRE, NOIR = (78, 94, 84), (122, 136, 122), (9, 12, 11), (40, 36, 33)       # T690 : gris-vert terne et creux presque noirs (photo) ; l'émeraude de T660 (Vendôme) était saturée
GAIN = 0.72                                                                           # part du gain des murs gardée par le bronze : une patine sombre, pas une pierre claire
L_IMG, H_IMG, H_BANDE, N_BANDES, L_PAN = 1024, 768, 128, 4, 256
V_BANDES = N_BANDES * H_BANDE / H_IMG                                                 # les frises occupent le haut de l'image, les panneaux le bas


# ------------------------------------------------------------------ image : hauteurs dessinées
def _soldat(d, g, x, sol):
    k = g.uniform(0.9, 1.0); p = lambda dx, dy: (x + dx * k, sol - dy * k); a = g.choice((-1, 1)) * g.uniform(4, 9)
    d.line([p(0, 40), p(-a, 0)], fill=150, width=6); d.line([p(0, 40), p(a, 0)], fill=188, width=7)
    d.polygon([p(-7, 72), p(7, 72), p(6, 38), p(-6, 38)], fill=205); d.rectangle([*p(-12, 68), *p(-6, 50)], fill=168)
    d.ellipse([*p(-5, 84), *p(5, 73)], fill=226); d.rectangle([*p(-5, 95), *p(5, 83)], fill=214); d.line([p(0, 95), p(1, 102)], fill=200, width=2)
    d.line([p(2, 62), p(10, 48)], fill=232, width=4); d.line([p(9, 44), p(3, 106)], fill=242, width=2)


def _cavalier(d, g, x, sol):
    p = lambda dx, dy: (x + dx, sol - dy); f = g.choice((0, 5))
    for dx, pied, c in ((-18, -24 - f, 158), (-12, -8, 186), (12, 8 + f, 158), (18, 26 + f, 186)): d.line([p(dx, 38), p((dx + pied) / 2 + 2, 18), p(pied, 0)], fill=c, width=4)
    d.line([p(-24, 50), p(-34, 28)], fill=172, width=5); d.ellipse([*p(-24, 58), *p(22, 34)], fill=200)
    d.polygon([p(12, 56), p(22, 50), p(32, 76), p(24, 80)], fill=206); d.polygon([p(24, 82), p(33, 78), p(42, 64), p(37, 61)], fill=216)
    d.line([p(-2, 56), p(3, 36)], fill=226, width=5); d.polygon([p(-7, 84), p(5, 84), p(4, 56), p(-6, 56)], fill=231); d.ellipse([*p(-5, 96), *p(4, 86)], fill=240)
    d.polygon([p(-10, 95), p(9, 95), p(-1, 104)], fill=236); d.line([p(2, 78), p(14, 88)], fill=238, width=3); d.line([p(14, 88), p(22, 108)], fill=246, width=2)


def _canon(d, g, x, sol):
    p = lambda dx, dy: (x + dx, sol - dy); d.line([p(-6, 22), p(-30, 0)], fill=170, width=4); d.polygon([p(-6, 31), p(34, 45), p(36, 36), p(-4, 20)], fill=222)
    d.ellipse([*p(-14, 28), *p(14, 0)], outline=214, width=4)
    for k in range(4): a = k * math.pi / 4; d.line([p(-12 * math.cos(a), 14 - 12 * math.sin(a)), p(12 * math.cos(a), 14 + 12 * math.sin(a))], fill=184, width=2)
    d.ellipse([*p(-3, 17), *p(3, 11)], fill=228)


def _enseigne(d, g, x, sol):
    p = lambda dx, dy: (x + dx, sol - dy); d.line([p(0, 0), p(0, 104)], fill=222, width=2); d.ellipse([*p(-5, 110), *p(5, 102)], fill=236)
    d.polygon([p(1, 100), p(14, 103), p(27, 96), p(25, 77), p(13, 82), p(1, 79)], fill=192); d.line([p(1, 79), p(13, 82), p(25, 77)], fill=226, width=2)


def _rempart(d, g, x, sol):
    p = lambda dx, dy: (x + dx, sol - dy); h = g.randint(56, 76); d.rectangle([*p(0, h), *p(30, 0)], fill=122)
    for k in range(4): d.rectangle([*p(k * 8, h + 7), *p(k * 8 + 5, h)], fill=122)
    d.pieslice([*p(9, 34), *p(21, 14)], 180, 360, fill=62); d.rectangle([*p(9, 24), *p(21, 0)], fill=62)
    for z in range(10, h, 12): d.line([p(0, z), p(30, z)], fill=100, width=1)


def frise(graine):
    """Une frise d'un tour (image des hauteurs, 0 à 255) : cordon torsadé au pied, sol, puis des groupes en marche, tous vers la droite (la
    spirale se lit en montant)."""
    g = random.Random(graine); im = Image.new('L', (L_IMG, H_BANDE), 44); d = ImageDraw.Draw(im); sol = H_BANDE - 15
    d.rectangle([0, sol, L_IMG, H_BANDE - 9], fill=96); d.rectangle([0, H_BANDE - 9, L_IMG, H_BANDE], fill=150)
    for x in range(-4, L_IMG, 8): d.line([x, H_BANDE - 1, x + 5, H_BANDE - 9], fill=236, width=3)
    x = 14.0
    while x < L_IMG - 60:
        t = g.random()
        if t < 0.46:
            n = g.randint(2, 5)
            for i in range(n): _soldat(d, g, x + 8 + i * 16, sol - (i % 2))
            x += n * 16 + 12
        elif t < 0.74: _cavalier(d, g, x + 36, sol); x += 84
        elif t < 0.86: _canon(d, g, x + 32, sol); _soldat(d, g, x + 78, sol); x += 96
        elif t < 0.94: _enseigne(d, g, x + 6, sol); _soldat(d, g, x + 22, sol); x += 40
        else: _rempart(d, g, x + 4, sol); x += 42
    return im


def panneau(graine, porte):
    """Une face du dé : cadre mouluré, trophées d'armes entassés (boucliers, casques, canons, drapeaux, tambours, sabres) ; `porte` : la porte
    et sa table d'inscription, côté rue de Castiglione."""
    g = random.Random(graine); n = L_PAN; im = Image.new('L', (n, n), 60); d = ImageDraw.Draw(im)
    for k in range(120):
        x, y = g.uniform(18, n - 18), 20 + (n - 40) * (k / 120) ** 0.9; c = int(120 + 110 * k / 120); t = g.random(); a = g.uniform(-1.1, 1.1); u, v = math.cos(a), math.sin(a)
        if t < 0.26: r = g.uniform(9, 14); d.ellipse([x - r, y - r * 0.8, x + r, y + r * 0.8], fill=c - 16, outline=min(255, c + 22), width=3); d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=min(255, c + 30))
        elif t < 0.44: d.pieslice([x - 12, y - 13, x + 12, y + 13], 180, 360, fill=c); d.rectangle([x - 14, y - 1, x + 14, y + 3], fill=min(255, c + 18)); d.polygon([(x - 3, y - 13), (x + 3, y - 13), (x + 12, y - 24), (x - 2, y - 20)], fill=c - 8)
        elif t < 0.62: l = g.uniform(20, 32); q = [(x - u * l - v * 5, y - v * l + u * 5), (x + u * l - v * 3, y + v * l + u * 3), (x + u * l + v * 3, y + v * l - u * 3), (x - u * l + v * 5, y - v * l - u * 5)]; d.polygon(q, fill=c); d.ellipse([x - u * l - 6, y - v * l - 6, x - u * l + 6, y - v * l + 6], fill=c)
        elif t < 0.8: l = g.uniform(28, 42); a = g.uniform(-0.5, 0.5); u, v = math.sin(a), -math.cos(a); d.line([(x, y), (x + u * l, y + v * l)], fill=min(255, c + 16), width=3); d.polygon([(x + u * l, y + v * l), (x + u * l + 18, y + v * l + 6), (x + u * l * 0.55 + 15, y + v * l * 0.55 + 4), (x + u * l * 0.55, y + v * l * 0.55)], fill=c - 20)
        elif t < 0.9: d.rectangle([x - 11, y - 9, x + 11, y + 9], fill=c - 10); d.ellipse([x - 11, y - 13, x + 11, y - 5], fill=min(255, c + 14)); [d.line([(x - 11 + i * 7, y - 9), (x - 8 + i * 7, y + 9)], fill=c - 34, width=1) for i in range(4)]
        else: l = g.uniform(18, 28); d.line([(x - u * l, y - v * l), (x + u * l, y + v * l)], fill=min(255, c + 24), width=3); d.line([(x - u * l * 0.6 - v * 6, y - v * l * 0.6 + u * 6), (x - u * l * 0.6 + v * 6, y - v * l * 0.6 - u * 6)], fill=min(255, c + 24), width=3)
    if porte:
        d.rectangle([60, 28, n - 60, 92], fill=214, outline=246, width=4)
        for y in range(40, 86, 9): d.line([(72, y), (n - 72 - (y * 7) % 23, y)], fill=150, width=3)
        d.rectangle([98, 132, n - 98, n - 8], fill=226); d.rectangle([106, 140, n - 106, n - 8], fill=8); d.line([(n // 2, 140), (n // 2, n - 8)], fill=70, width=2)
    d.rectangle([0, 0, n - 1, n - 1], outline=236, width=5); d.rectangle([9, 9, n - 10, n - 10], outline=120, width=3)
    return im


def _bronze(im, gain, graine):
    """Hauteurs → couleur : le creux sombre, la bosse vert-de-gris, la lumière en haut à gauche, coulures ; `gain` : par colonne (l, 3) ou un triplet."""
    h = np.asarray(im.filter(ImageFilter.GaussianBlur(0.9)), float) / 255; gy, gx = np.gradient(h); r = np.random.RandomState(graine); H, W = h.shape
    jour = np.clip(1.0 + 7.0 * (0.6 * gx + 0.8 * gy), 0.3, 2.1)
    coule = np.asarray(Image.fromarray((r.rand(4, W // 7 + 2) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float) / 255
    bas, haut = np.percentile(h, (4, 80)); c = np.array(SOMBRE)[None, None] + (np.array(BRONZE) - SOMBRE)[None, None] * (np.clip((h - bas) / max(haut - bas, 1e-3), 0, 1) ** 1.15)[..., None]      # les creux de l'image vont au presque noir
    c = c + (np.array(CLAIR) - c) * (np.clip(h - 0.7, 0, 1) * 1.2 + 0.3 * np.clip(coule - 0.55, 0, 1))[..., None]
    return c * jour[..., None] * (0.95 + 0.1 * r.rand(H, W, 1)) * np.asarray(gain, float)


def _du_dos(n, dos):
    """Gain d'une face de normale `n` : 1 au soleil, `dos` (rapport des matières du mur, dos sur soleil) quand elle lui tourne le dos."""
    nl = sum(a * b for a, b in zip(n, ZO.VERS_SOLEIL)); t = min(1.0, max(0.0, (0.22 - nl) / 0.5)); t = t * t * (3 - 2 * t)
    return [1 + (k - 1) * t for k in dos]


def FACES(): return [((1, 0, 0), 0), ((0, 1, 0), 1), ((-1, 0, 0), 2), ((0, -1, 0), 3)]   # normale de chaque face du dé et rang de son panneau ; la porte au sud


def image(dos):
    """L'image de la colonne : quatre frises (la quatrième en haut), puis les quatre panneaux du dé ; rendue la ligne du bas en premier, comme le paquet la lit."""
    A = np.zeros((H_IMG, L_IMG, 3)); th = (np.arange(L_IMG) + 0.5) / L_IMG * 2 * math.pi
    g = np.array([_du_dos((math.cos(a), math.sin(a), 0), dos) for a in th])[None]
    for b in range(N_BANDES): y = (N_BANDES - 1 - b) * H_BANDE; A[y:y + H_BANDE] = _bronze(frise(660 + b), g, b)
    for n, k in FACES(): A[H_IMG - L_PAN:, k * L_PAN:(k + 1) * L_PAN] = _bronze(panneau(41 + k, k == 3), _du_dos(n, dos), 9 + k)
    return np.ascontiguousarray(np.clip(A, 0, 255).astype(np.uint8)[::-1])


def textures(dos): return [dict(nom='colonne', l=L_IMG, h=H_IMG, c=0, data=webp(image(dos), 86), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='colonne-m', l=2, h=2, c=4, data=bytes((0, 208, 0, 255)) * 4, rep=1, aniso=1)]


# ------------------------------------------------------------------ fût et dé, sur l'image
def _quad(m, P, N, UV, o=(0.0, 0.0)):
    k = m.n()
    for p, n, t in zip(P, N, UV):
        m.a['position'] += [p[0] + o[0], p[2], -p[1] - o[1]]; m.a['normal'] += [n[0], n[2], -n[1]]; m.a['uv'] += list(t)
        for nom, val in m.fixes.items(): m.a[nom] += list(val)
    m.idx += [k, k + 1, k + 2, k, k + 2, k + 3]


def rayon(z): return R_BAS + (R_HAUT - R_BAS) * (z - Z_FUT) / (Z_CHAP - Z_FUT)


def fut(ref, n, o):
    """Le dé et le fût autour de l'axe `o` du lieu ; `n` pans par tour. `ref` : un maillage des murs, pour porter les mêmes attributs."""
    m = Maille(ref.attrs, ref.fixes); e = 0.5 / H_IMG; d = DEMI_DE
    for (nx, ny, _), k in FACES():
        t = (-ny, nx); a, b = (nx * d - t[0] * d, ny * d - t[1] * d), (nx * d + t[0] * d, ny * d + t[1] * d); u0, u1 = (k + 0.004) / 4, (k + 0.996) / 4
        _quad(m, [(*a, Z_DE), (*b, Z_DE), (*b, Z_DE_HAUT), (*a, Z_DE_HAUT)], [(nx, ny, 0)] * 4, [(u0, e), (u1, e), (u1, 1 - V_BANDES - e), (u0, 1 - V_BANDES - e)], o)
    for k in range(-1, TOURS):
        v0 = (1 - V_BANDES) + ((k + 1) % N_BANDES) * H_BANDE / H_IMG; hb = H_BANDE / H_IMG
        for j in range(n):
            A = [2 * math.pi * (j + i) / n for i in (0, 1)]; bas = [Z_FUT + (k + (j + i) / n) * PAS for i in (0, 1)]
            z = [max(Z_FUT, bas[0]), max(Z_FUT, bas[1]), min(Z_CHAP, bas[1] + PAS), min(Z_CHAP, bas[0] + PAS)]
            if z[2] - z[1] < 1e-6 and z[3] - z[0] < 1e-6: continue
            ang = [A[0], A[1], A[1], A[0]]; ref_bas = [bas[0], bas[1], bas[1], bas[0]]
            P = [(rayon(z[i]) * math.cos(ang[i]), rayon(z[i]) * math.sin(ang[i]), z[i]) for i in range(4)]
            UV = [(ang[i] / (2 * math.pi), v0 + min(1 - 2 * e, max(2 * e, (z[i] - ref_bas[i]) / PAS)) * hb) for i in range(4)]
            _quad(m, P, [(math.cos(a), math.sin(a), 0.0) for a in ang], UV, o)
    return m


# ------------------------------------------------------------------ bronze en volume
def _boite(m, x0, y0, x1, y1, z0, z1, c, a=PATINE, dessous=False):
    for P, N in (([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1)), ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0)), ([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0)),
                 ([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (-1, 0, 0)), ([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0))) + ((([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1)),) if dessous else ()):
        m.quad(P, [N] * 4, c, a)


def _carre(m, d, z0, z1, c, a=PATINE, dessous=False): _boite(m, -d, -d, d, d, z0, z1, c, a, dessous)


def _tour(m, prof, n, c, a=PATINE):
    """Révolution du profil [(rayon, z)] : lisse autour, à facettes le long du profil."""
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        l = math.hypot(z1 - z0, r1 - r0) or 1.0; nr, nz = (z1 - z0) / l, -(r1 - r0) / l
        for k in range(n):
            a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; c0, s0, c1, s1 = math.cos(a0), math.sin(a0), math.cos(a1), math.sin(a1)
            m.quad([(r0 * c0, r0 * s0, z0), (r0 * c1, r0 * s1, z0), (r1 * c1, r1 * s1, z1), (r1 * c0, r1 * s0, z1)], [(nr * c0, nr * s0, nz), (nr * c1, nr * s1, nz), (nr * c1, nr * s1, nz), (nr * c0, nr * s0, nz)], c, a)


def _aigle(L):
    """Un aigle aux ailes entrouvertes, tourné vers +x, les serres à z = 0 ; 1,5 m."""
    L.t([(0.0, 0, 0.12, 0.17, 0.19), (0.02, 0, 0.5, 0.3, 0.32), (0.08, 0, 0.9, 0.27, 0.3), (0.14, 0, 1.16, 0.15, 0.16)], 9, 1)
    L.t([(0.14, 0, 1.14, 0.13, 0.13), (0.2, 0, 1.34, 0.125, 0.115), (0.31, 0, 1.39, 0.075, 0.065), (0.42, 0, 1.31, 0.02, 0.02)], 7, 1)
    for s in (-1, 1): L.t([(0.0, s * 0.2, 1.0, 0.1, 0.12), (-0.1, s * 0.56, 1.3, 0.07, 0.22), (-0.2, s * 0.82, 0.98, 0.05, 0.27), (-0.25, s * 0.76, 0.46, 0.035, 0.2), (-0.28, s * 0.6, 0.08, 0.012, 0.05)], 7, 1)
    L.t([(-0.14, 0, 0.42, 0.1, 0.2), (-0.42, 0, 0.08, 0.04, 0.26)], 6, 1)


def _lisses(pres):
    """Aigles aux quatre angles de la corniche et guirlandes de chêne d'un aigle à l'autre (de près seulement) : (positions, normales, couleurs, index)."""
    L = Figure(pres); d = DEMI_DE - 0.1
    for k in range(4):
        n0 = len(L.P); _aigle(L); a = math.pi / 4 + k * math.pi / 2; c, s = math.cos(a), math.sin(a)
        for i in range(n0, len(L.P)): x, y, z = L.P[i][:3]; L.P[i] = type(L.P[i])((x * c - y * s + d * math.sqrt(2) * c, x * s + y * c + d * math.sqrt(2) * s, z + Z_COR, *L.P[i][3:])) if isinstance(L.P[i], (tuple, list)) else np.array([x * c - y * s + d * math.sqrt(2) * c, x * s + y * c + d * math.sqrt(2) * s, z + Z_COR])
        b = a + math.pi / 2; e = DEMI_DE + 0.2; p0, p1 = (e * math.sqrt(2) * c, e * math.sqrt(2) * s), (e * math.sqrt(2) * math.cos(b), e * math.sqrt(2) * math.sin(b))
        L.t([(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, Z_COR + 0.7 - 0.8 * math.sin(math.pi * t) ** 0.8, 0.11, 0.11, 0.3) for t in (0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.94)], 7, 1, True, plis=5)
    return L.rendre(tuple(ZO.lin1(v) for v in CLAIR), 1.0)


def _statue(m, niveau):
    """La statue drapée, à 3,7 m avec sa base, tournée vers la rue de Castiglione (−y)."""
    t = Maille(dict(position=3, normal=3, color=3)); SC.verser('pericles', t, niveau, tuple(ZO.lin1(v) for v in BRONZE), 0.4)
    P = np.array(t.a['position']).reshape(-1, 3); N = np.array(t.a['normal']).reshape(-1, 3); C = np.array(t.a['color']).reshape(-1, 3); k = (HAUT - Z_PIED) / (P[:, 1].max() - P[:, 1].min())
    cx, cz = (P[:, 0].max() + P[:, 0].min()) / 2, (P[:, 2].max() + P[:, 2].min()) / 2; P = (P - [cx, P[:, 1].min(), cz]) * k
    # du repère du rendu de la figure (devant +x) au lieu : quart de tour vers −y du lieu, soit +z du rendu
    R = np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float); P = P @ R.T + [0, Z_PIED, 0]; N = N @ R.T; n0 = m.n()
    m.a['position'] += P.reshape(-1).tolist(); m.a['normal'] += N.reshape(-1).tolist(); m.a['color'] += np.concatenate([C, np.full((len(C), 1), PATINE)], 1).reshape(-1).tolist(); m.idx += [i + n0 for i in t.idx]


def bronze(pres):
    """Tout ce qui n'est pas sur l'image. `pres` : 1 de près ; 0 de loin (ni grille ni guirlandes, moitié moins de pans, statue réduite)."""
    m = Metal(); n = 24 if pres else 12; d = DEMI_DE
    _carre(m, d + 0.25, Z_MARCHES, Z_MARCHES + 0.25, BRONZE); _carre(m, d + 0.12, Z_MARCHES + 0.25, Z_DE, CLAIR)                 # base du dé
    _carre(m, d + 0.1, Z_DE_HAUT, Z_DE_HAUT + 0.25, BRONZE); _carre(m, d + 0.38, Z_DE_HAUT + 0.25, Z_DE_HAUT + 0.6, CLAIR, dessous=True)   # corniche
    _carre(m, d + 0.2, Z_DE_HAUT + 0.6, Z_DE_HAUT + 0.8, BRONZE); _carre(m, d - 0.25, Z_DE_HAUT + 0.8, Z_COR, BRONZE)
    _tour(m, [(2.0, Z_COR), (2.26, Z_COR + 0.1), (2.33, Z_COR + 0.3), (2.24, Z_COR + 0.5), (1.98, Z_COR + 0.66), (R_BAS + 0.03, Z_FUT), (R_BAS, Z_FUT + 0.02)], n, CLAIR)      # tore de laurier
    _tour(m, [(R_HAUT, Z_CHAP - 0.02), (R_HAUT + 0.1, Z_CHAP + 0.3), (R_HAUT + 0.12, Z_CHAP + 0.5), (2.2, Z_CHAP + 1.0), (2.3, Z_CHAP + 1.26)], n, BRONZE)      # chapiteau : gorgerin, échine
    _carre(m, 2.4, Z_CHAP + 1.26, Z_PLATE, CLAIR, dessous=True)                                                              # tailloir, plate-forme
    for s in (-1, 1):                                                                                                       # garde-corps de la plate-forme
        _boite(m, -2.3, s * 2.3 - 0.04, 2.3, s * 2.3 + 0.04, Z_PLATE + 0.95, Z_PLATE + 1.03, NOIR, FER, True); _boite(m, s * 2.3 - 0.04, -2.3, s * 2.3 + 0.04, 2.3, Z_PLATE + 0.95, Z_PLATE + 1.03, NOIR, FER, True)
        for q in (np.linspace(-2.3, 2.3, 7 if pres else 3)): _boite(m, q - 0.04, s * 2.3 - 0.04, q + 0.04, s * 2.3 + 0.04, Z_PLATE, Z_PLATE + 0.95, NOIR, FER); _boite(m, s * 2.3 - 0.04, q - 0.04, s * 2.3 + 0.04, q + 0.04, Z_PLATE, Z_PLATE + 0.95, NOIR, FER)
    _tour(m, [(1.12, Z_PLATE), (1.12, Z_PLATE + 0.3), (1.0, Z_PLATE + 0.34), (1.0, Z_PLATE + 2.7), (1.12, Z_PLATE + 2.78), (1.12, Z_PLATE + 2.95), (1.0, Z_PLATE + 3.0)], n, BRONZE)      # lanternon
    _tour(m, [(1.0, Z_PLATE + 3.0)] + [(math.cos(a), Z_PLATE + 3.0 + math.sin(a)) for a in np.linspace(0.3, 1.25, 4)] + [(0.55, Z_DOME - 0.02), (0.55, Z_PIED), (0.0, Z_PIED)], n, CLAIR)      # dôme, base de la statue
    _statue(m, 0 if pres else 1)
    pos, nor, col, idx = _lisses(pres); n0 = m.n(); m.a['position'] += list(pos); m.a['normal'] += list(nor); m.idx += [i + n0 for i in idx]
    for i in range(0, len(col), 3): k = 0.72 + 0.34 * nor[i + 1]; m.a['color'] += [col[i] * k, col[i + 1] * k, col[i + 2] * k, PATINE]
    if pres:                                                                                                                # grille basse, au bord de la dalle
        g = GRILLE; z = Z_DALLE
        for s in (-1, 1):
            for h in (0.2, 0.62, 1.0): _boite(m, -g, s * g - 0.025, g, s * g + 0.025, z + h, z + h + 0.05, NOIR, FER, True); _boite(m, s * g - 0.025, -g, s * g + 0.025, g, z + h, z + h + 0.05, NOIR, FER, True)
            for q in np.linspace(-g, g, 9): _boite(m, q - 0.05, s * g - 0.05, q + 0.05, s * g + 0.05, z, z + 1.15, NOIR, FER); _boite(m, s * g - 0.05, q - 0.05, s * g + 0.05, q + 0.05, z, z + 1.15, NOIR, FER)
    return m


def pieces(ref, mur, dos, centre):
    """(maillages, textures, matières, copies) à joindre au paquet. `mur`, `dos` : les matières du mur au soleil et à l'ombre, avant le
    gain de la pierre blonde ; `centre` : l'axe, dans le repère du lieu."""
    g = [b / a for a, b in zip(mur['coul'], dos['coul'])]; mat = dict(mur, nom='z-colonne', coul=[round(v * GAIN, 4) for v in mur['coul']], tex={**mur['tex'], 'map': 'colonne', 'roughnessMap': 'colonne-m', 'metalnessMap': 'colonne-m'})
    pose = [centre[0], 0.0, -centre[1], 0.0, 1.0]
    mailles = [dict(nom='vendome-colonne', mat='z-colonne', m=fut(ref, PANS, centre)), dict(nom='colonne', mat='vcMetal', m=bronze(1), modele=True), dict(nom='colonne-loin', mat='vcMetal', m=bronze(0), modele=True)]
    copies = [dict(nom='i-colonne', modele='colonne', mat='vcMetal', niveaux=[['colonne-loin', PORTEE]], poses=pose)]
    return mailles, textures(g), [mat], copies
