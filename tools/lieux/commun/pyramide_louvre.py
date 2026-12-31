"""La pyramide du Louvre (T497) : 35,4 m de côté, 21,6 m de haut, dix-huit losanges par arête, et ses petites sœurs. Trois couches, aucun programme de plus :
l'ossature (résille sombre, 90 cm derrière le verre, matériau des nappes d'eau de la place), le verre (matériau de l'eau des bassins : ciel réfléchi selon l'angle,
soleil, transparence), les châssis clairs juste devant. La résille est une texture à niveaux répétée : au loin ses lignes pâlissent au lieu de scintiller, et
l'ossature glisse derrière les châssis quand on marche."""
import math

import numpy as np
from PIL import Image, ImageDraw

from zones_outils import Maille, lin, webp

COTE, HAUT, RANGS = 35.4, 21.6, 18
DEMI = COTE / 2
TUILE, PX = 2, 256                                                          # la texture porte 2 x 2 losanges
ALU, ACIER = (146, 154, 161), (52, 59, 66)
CADRE_F, GRANIT, GRANIT_C = (150, 157, 162), (134, 128, 114), (176, 168, 150)
EPAIS = 0.9                                                                  # du verre à l'ossature


def _resille(trait, fond, graine):
    """Tuile de 2 x 2 losanges ; en coordonnées des deux arêtes, les lignes sont droites. RVB constant (aucune frange dans les niveaux), le dessin est dans l'alpha."""
    k = 4; n = PX * k; im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); r = np.random.RandomState(graine); c = n / TUILE
    for i in range(TUILE):
        for j in range(TUILE): d.rectangle([i * c, j * c, (i + 1) * c, (j + 1) * c], fill=int(fond * (0.4 + 1.2 * r.rand())))
    for i in range(TUILE + 1):
        for w, a in trait: d.rectangle([i * c - w * c / 2, 0, i * c + w * c / 2, n], fill=a); d.rectangle([0, i * c - w * c / 2, n, i * c + w * c / 2], fill=a)
    return im.resize((PX, PX), Image.BOX)


def textures():
    r = []
    for nom, c, im in (('chassis', ALU, _resille(((0.05, 140), (0.028, 255)), 14, 4)), ('ossature', ACIER, _resille(((0.075, 225),), 0, 5))):
        a = np.zeros((PX, PX, 4), np.uint8); a[..., :3] = c; a[..., 3] = np.asarray(im)
        if nom == 'ossature':                                                # nœuds et câbles croisés de la poutraison
            q = Image.fromarray(a[..., 3]); d = ImageDraw.Draw(q); e = PX / TUILE
            for i in range(TUILE):
                for j in range(TUILE): d.line([(i * e, j * e), ((i + 1) * e, (j + 1) * e)], fill=130, width=2)
            for i in range(TUILE + 1):
                for j in range(TUILE + 1): d.ellipse([i * e - 8, j * e - 8, i * e + 8, j * e + 8], fill=255)
            a[..., 3] = np.asarray(q)
        q = 128 if nom == 'ossature' else PX; b = np.asarray(Image.fromarray(a, 'RGBA').resize((q, q), Image.BOX)); r.append(dict(nom=nom, l=q, h=q, c=0, data=webp(b, 90), rep=1, aniso=8, srgb=1, type='image/webp'))
    # houle très large et faible : le ciel réfléchi varie d'un pan à l'autre sans se voir en vagues
    n = 64; x, y = np.meshgrid(np.arange(n) / n * 2 * math.pi, np.arange(n) / n * 2 * math.pi); a = np.empty((n, n, 4), np.uint8); a[..., 0] = np.round(128 + 40 * np.sin(x + 2 * np.sin(y))); a[..., 1] = np.round(128 + 40 * np.cos(2 * y + np.sin(x))); a[..., 2] = 235; a[..., 3] = 255
    r.append(dict(nom='houle-verre', l=n, h=n, c=4, data=a.tobytes(), rep=1, aniso=1)); return r


def feuilles():
    """Feuillage serré d'une haie taillée (128 px pour 1,1 m)."""
    r = np.random.RandomState(12); im = Image.new('RGB', (128, 128), (34, 48, 22)); d = ImageDraw.Draw(im)
    for k in range(1500):
        x, y, l, c = r.randint(128), r.randint(128), 2 + r.randint(3), 0.55 + 0.75 * (k / 1500) * (0.6 + 0.4 * r.rand())
        for dx in (-128, 0, 128):
            for dy in (-128, 0, 128): d.ellipse([x + dx - l, y + dy - l * 0.6, x + dx + l, y + dy + l * 0.6], fill=tuple(int(v * c) for v in (92, 118, 54)))
    return dict(nom='haie', l=128, h=128, c=0, data=webp(np.dstack([np.asarray(im), np.full((128, 128), 255, np.uint8)]), 86), rep=1, aniso=4, srgb=1, type='image/webp')


class Verre:
    def __init__(self):
        f = lambda: Maille({'position': 3, 'normal': 3, 'uv': 2}); self.ossature, self.verre, self.chassis, self.eau, self.jets = f(), f(), f(), f(), f()

    def pan(self, pts, n, uv):
        """Un pan de verre et ses deux résilles ; `uv` en losanges."""
        d = lambda e: [tuple(p[i] + n[i] * e for i in range(3)) for p in pts]; t = [(a / TUILE, b / TUILE) for a, b in uv]
        self.verre.face(pts, n, uv=[(a / 26, b / 26) for a, b in uv]); self.chassis.face(d(0.035), n, uv=t); return t

    def pyramide(self, cx, cy, demi, haut, rangs, z, rot=0.0, trou=None, epais=EPAIS):
        """Les quatre pans ; `trou` (demi-largeur, hauteur) : la porte découpée au pied du pan ouest."""
        c, s = math.cos(rot), math.sin(rot); W = lambda x, y, h: (cx + x * c - y * s, cy + x * s + y * c, z + h); pente = math.hypot(demi, haut)
        for k in range(4):
            a = k * math.pi / 2; ca, sa = round(math.cos(a)), round(math.sin(a)); n0 = (ca * haut / pente, sa * haut / pente, demi / pente); n = (n0[0] * c - n0[1] * s, n0[0] * s + n0[1] * c, n0[2])
            # sur le pan : t le long de la base (-demi à demi), h la hauteur ; losanges : coordonnées suivant les deux arêtes
            P = lambda t, h: W(ca * demi * (1 - h / haut) - sa * t, sa * demi * (1 - h / haut) + ca * t, h); U = lambda t, h: (rangs * ((1 - h / haut) + t / demi) / 2, rangs * ((1 - h / haut) - t / demi) / 2)
            if trou and k == 2: w, q = trou; e = demi * (1 - q / haut); polys = [[(-demi, 0), (-w, 0), (-w, q), (-e, q)], [(w, 0), (demi, 0), (e, q), (w, q)], [(-e, q), (e, q), (0, haut)]]
            else: polys = [[(-demi, 0), (demi, 0), (0, haut)]]
            for p in polys: self.pan([P(*q) for q in p], n, [U(*q) for q in p])
            # ossature : la même pyramide rentrée de `epais`
            d2, h2 = demi - epais * pente / haut, haut - epais * pente / demi; Q = lambda t, h: W(ca * d2 * (1 - h / h2) - sa * t, sa * d2 * (1 - h / h2) + ca * t, h); r2 = rangs * d2 / demi; U2 = lambda t, h: (r2 * ((1 - h / h2) + t / d2) / 2 / TUILE, r2 * ((1 - h / h2) - t / d2) / 2 / TUILE)
            if trou and k == 2: w, q = trou[0] + 0.3, trou[1] + 0.5; e = d2 * (1 - q / h2); polys = [[(-d2, 0), (-w, 0), (-w, q), (-e, q)], [(w, 0), (d2, 0), (e, q), (w, q)], [(-e, q), (e, q), (0, h2)]]
            else: polys = [[(-d2, 0), (d2, 0), (0, h2)]]
            for p in polys: self.ossature.face([Q(*q) for q in p], n, uv=[U2(*q) for q in p])

    def jet_fin(self, x, y, zw, h):
        """Jet d'eau mince sur les nappes animées de la place : colonne, retombée, écume."""
        def ruban(a, b, za, zb, va, vb, n=4):
            for i in range(n):
                p, q = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; self.jets.face([(x + a * math.cos(p), y + a * math.sin(p), za), (x + a * math.cos(q), y + a * math.sin(q), za), (x + b * math.cos(q), y + b * math.sin(q), zb), (x + b * math.cos(p), y + b * math.sin(p), zb)], (math.cos(p), math.sin(p), 0.1), uv=[(i * 0.12, va), (i * 0.12 + 0.12, va), (i * 0.12 + 0.12, vb), (i * 0.12, vb)])
        ruban(0.05, 0.1, zw, h, 0, h / 2.6); ruban(0.1, 0.34, h, h * 0.8, 0, 0.1); ruban(0.34, 0.5, h * 0.8, zw, 0.1, h / 2.6)

    def rendre(self, nom):
        T = lambda t: {'map': t}; g = lambda c: [round(v, 4) for v in lin(c)]
        return ([dict(nom=nom + '-eau', mat='z-eau', m=self.eau), dict(nom=nom + '-ossature', mat='z-ossature', m=self.ossature, ordre=1), dict(nom=nom + '-verre', mat='z-verre', m=self.verre, ordre=2), dict(nom=nom + '-chassis', mat='z-chassis', m=self.chassis, ordre=3), dict(nom=nom + '-jets', mat='nappe-eau', m=self.jets, ordre=4)], textures(),
                [dict(nom='z-eau', base='eau-bassin', tex={}, coul=g((58, 72, 74)), opac=0.86), dict(nom='z-verre', base='eau-bassin', tex={'normalMap': 'houle-verre'}, coul=g((92, 108, 122)), opac=0.5), dict(nom='z-ossature', base='nappe-eau', tex=T('ossature'), coul=[1, 1, 1]), dict(nom='z-chassis', base='nappe-eau', tex=T('chassis'), coul=[1, 1, 1])])


def _barre(F, a, b, w, c):
    """Profil à trois pans de a à b, saillant de `w` vers le dehors de la pyramide."""
    d = [b[i] - a[i] for i in range(3)]; h = math.hypot(d[0], d[1]) or 1.0; t = (-d[1] / h * w, d[0] / h * w); o = (-d[0] / h * w * 0.7, -d[1] / h * w * 0.7)
    P = lambda p, k, e: (p[0] + t[0] * k + o[0] * e, p[1] + t[1] * k + o[1] * e, p[2] + w * e * 0.6)
    for k in (-1, 1): F.plan([P(a, k, 0), P(b, k, 0), P(b, 0, 1), P(a, 0, 1)], c, (t[0] * k + o[0], t[1] * k + o[1], 0.6 * w))


def _pied(F, cx, cy, demi, rot, h, w, c, dessus):
    r = demi * math.sqrt(2); P = lambda k, e, z: (cx + (r + e * math.sqrt(2)) * math.cos(rot + math.pi / 4 + k * math.pi / 2), cy + (r + e * math.sqrt(2)) * math.sin(rot + math.pi / 4 + k * math.pi / 2), z)
    for k in range(4):
        a = rot + (k + 1) * math.pi / 2; n = (math.cos(a), math.sin(a), 0); F.plan([P(k, w, 0), P(k + 1, w, 0), P(k + 1, w, h), P(k, w, h)], c, n); F.plan([P(k, w, h), P(k + 1, w, h), P(k + 1, -0.1, h), P(k, -0.1, h)], dessus, (0, 0, 1))


def grande(V, F, solide):
    z = 0.28; w, q = 3.3, 3.1; V.pyramide(0, 0, DEMI, HAUT - z, RANGS, z, trou=(w, q))
    for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)): _barre(F, (sx * DEMI, sy * DEMI, z), (0, 0, HAUT + 0.05), 0.13, CADRE_F)
    _pied(F, 0, 0, DEMI, 0, z, 0.3, GRANIT, GRANIT_C)
    # entrée, côté arc : portique de métal clair, toit plat, joues et portes de verre
    x0 = -DEMI - 0.35; x1 = -DEMI * (1 - q / (HAUT - z)); h = q + z
    F.bloc(x0 - 0.1, -w - 0.12, x1 + 0.3, w + 0.12, h - 0.22, h + 0.04, CADRE_F, 'hbsno')
    for y in (-w, -w / 3, w / 3, w): F.bloc(x0, y - 0.07, x0 + 0.14, y + 0.07, 0, h - 0.2, CADRE_F, 'snoe')
    F.bloc(x0 + 0.02, -w, x0 + 0.1, w, 2.25, 2.35, CADRE_F, 'hbo'); F.plan([(x1 + 0.2, -w, 0), (x1 + 0.2, w, 0), (x1 + 0.2, w, h), (x1 + 0.2, -w, h)], (112, 120, 124), (-1, 0, 0))
    for y in np.arange(-w + 0.75, w, 1.5): F.bloc(x1 + 0.05, y - 0.05, x1 + 0.2, y + 0.05, 0, h - 0.2, (120, 128, 134), 'sno')
    for y, k in ((-w, -1), (w, 1)): V.pan([(x0 + 0.05, y, z), (x1 + 0.2, y, z), (x1 + 0.2, y, h - 0.2), (x0 + 0.05, y, h - 0.2)], (0, k, 0), [(0.2, 0.2), (0.8, 0.2), (0.8, 0.8), (0.2, 0.8)])
    hall(F)
    solide(0, 0, DEMI + 0.3, DEMI + 0.3, 'zone-pyramide', 3.0)


def hall(F):
    """Ce qu'on voit du hall à travers le verre : palier de pierre de l'entrée, garde-corps clair, escalier en vis autour de son ascenseur. Le vide du hall est peint au sol."""
    P, B, A = (206, 198, 180), (232, 236, 238), (176, 184, 190); F.bloc(-15.6, -8.2, -8.4, 8.2, 0.0, 0.32, P, 'hsnoe')
    for a, b in (((-8.4, -8.2), (-8.4, -1.6)), ((-8.4, 1.6), (-8.4, 8.2)), ((-15.0, -8.2), (-8.4, -8.2)), ((-15.0, 8.2), (-8.4, 8.2))): F.bloc(min(a[0], b[0]) - 0.05, min(a[1], b[1]) - 0.05, max(a[0], b[0]) + 0.05, max(a[1], b[1]) + 0.05, 1.28, 1.4, B, 'hsnoe'); F.bloc(min(a[0], b[0]) - 0.03, min(a[1], b[1]) - 0.03, max(a[0], b[0]) + 0.03, max(a[1], b[1]) + 0.03, 0.32, 0.9, A, 'snoe')
    F.prisme(-4.6, 0, 1.15, 1.15, 0, 2.3, 12, A, True); n = 14; R = lambda r, a, z: (-4.6 + r * math.cos(a), r * math.sin(a), z)
    for i in range(n):
        a, b = math.pi + 5.4 * i / n, math.pi + 5.4 * (i + 1) / n; z, q = 0.5 - 0.45 * i / n, 0.5 - 0.45 * (i + 1) / n; F.plan([R(1.3, a, z), R(3.3, a, z), R(3.3, b, q), R(1.3, b, q)], P, (0, 0, 1)); m = (a + b) / 2
        for k in (-1, 1): F.plan([R(3.3 + 0.03 * k, a, z - 0.1), R(3.3 + 0.03 * k, b, q - 0.1), R(3.3 + 0.03 * k, b, q + 1.0), R(3.3 + 0.03 * k, a, z + 1.0)], B, (k * math.cos(m), k * math.sin(m), 0))


def petite(V, F, solide, x, y, demi=3.95, haut=4.9):
    r = math.pi / 4; V.pyramide(x, y, demi, haut, 4, 0.35, r, epais=0.25); _pied(F, x, y, demi, r, 0.35, 0.3, GRANIT, GRANIT_C)
    for k in range(4): a = r + math.pi / 4 + k * math.pi / 2; _barre(F, (x + demi * 1.414 * math.cos(a), y + demi * 1.414 * math.sin(a), 0.35), (x, y, 0.35 + haut), 0.07, CADRE_F)
    solide(x, y, demi + 0.3, demi + 0.3, 'zone-pyramide', 3.0, math.cos(r), math.sin(r))


def inversee(V, F, x, y, demi=6.65):
    """La pyramide inversée, sous sa verrière plate au milieu du rond-point : la pointe plonge sous le sol. On voit ses quatre pans descendre
    sous la dalle de verre : une cuvette peu profonde, plus claire d'un côté que de l'autre, puisque le sol du jeu n'a pas de trou."""
    _pied(F, x, y, demi, 0, 0.5, 0.45, GRANIT, GRANIT_C); e = demi - 0.15
    for k, c in enumerate(((150, 170, 186), (92, 110, 126), (66, 82, 98), (120, 140, 156))):
        a = k * math.pi / 2; R = lambda t, d, z: (x + d * math.cos(a) - t * math.sin(a), y + d * math.sin(a) + t * math.cos(a), z); F.plan([R(-e, e, 0.42), R(e, e, 0.42), R(0, 0, 0.03)], c, (-math.cos(a), -math.sin(a), 3.0))
        for j in (1, 2, 3): t = 1 - j / 4; F.plan([R(-e * t, e * t, 0.05 + 0.39 * t), R(e * t, e * t, 0.05 + 0.39 * t), R(e * t - 0.09, e * t - 0.09, 0.05 + 0.39 * t), R(-e * t + 0.09, e * t - 0.09, 0.05 + 0.39 * t)], (190, 200, 206), (0, 0, 1))
    P = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; V.pan([(x + a * demi, y + b * demi, 0.46) for a, b in P], (0, 0, 1), [(0, 0), (8, 0), (8, 8), (0, 8)])
