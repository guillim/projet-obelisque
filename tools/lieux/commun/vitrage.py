"""Grandes baies vitrées qui reflètent (T453) : portes de gare, verrières. Le verre est percé pour de bon : derrière lui, à la distance de
l'immeuble d'en face et comme dans un miroir, se tient l'image de cet immeuble, et au-dessus le vrai ciel. Quand le joueur marche, le reflet
glisse donc derrière les montants, sans carte de reflets ni programme : deux couches fondues d'un seul maillage, sur le matériau des nappes
d'eau de la place (`nappe-eau`, sans éclairage). De près s'ajoutent des ouvrants en volume (`ouvrants`, copies à portée courte)."""
import math
from collections import namedtuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import bulle as BU

from zones_outils import Maille, webp

L, H, SUR = 512, 896, 3                          # pixels ; on peint trois fois plus grand
Piece = namedtuple('Piece', 'x y l h loin')      # case de l'image (y depuis le pied) ; `loin` : pièce de l'atlas des façades, pour la vue d'un lieu voisin
LARGE, HAUT = 3.5, 5.55                          # la baie des portes, en mètres
IMPOSTE, LINTEAU, VANTAIL = 3.8, 3.42, 2.72      # naissance de l'arc, dessous du linteau de fer, haut des vantaux
ACIER, SOMBRE = (26, 27, 30), (17, 18, 20)
VERRE = 92                                       # part (sur 255) de l'intérieur vue à travers le verre : le reste est le reflet
PORTEE, PIVOT = 18.0, (1.5, 1.9)                  # le relief rétrécit vers un point derrière la vitre, qui le cache (recul, hauteur)


def _paysage(cote):
    """L'intérieur de la gare vu du dehors : sol clair, plafond à bandes lumineuses, poteaux, voyageurs flous."""
    l, h = cote; im = Image.new('RGB', cote, (96, 90, 80)); d = ImageDraw.Draw(im); cx, cy = l * 0.5, h * 0.52
    for k in range(24):
        t = k / 24; d.polygon([(0, h - (h - cy) * t), (l, h - (h - cy) * t), (l, cy), (0, cy)], fill=tuple(int(a + (b - a) * t) for a, b in ((126, 100), (120, 92), (108, 78))))
        d.polygon([(0, cy * t), (l, cy * t), (l, cy), (0, cy)], fill=tuple(int(a + (b - a) * t) for a, b in ((150, 112), (145, 104), (132, 88))))
    for k in range(-6, 7): d.line([(cx + k * l * 0.05, cy), (cx + k * l * 0.42, h)], fill=(98, 92, 82), width=2)
    for t in (0.12, 0.26, 0.5): d.line([(0, cy + (h - cy) * t), (l, cy + (h - cy) * t)], fill=(100, 94, 84), width=2)
    for k in (-2, -1, 0, 1, 2): d.polygon([(cx + k * l * 0.07 - 2, cy * 0.86), (cx + k * l * 0.07 + 2, cy * 0.86), (cx + k * l * 0.4 + 9, 0), (cx + k * l * 0.4 - 9, 0)], fill=(236, 226, 198))
    d.rectangle([0, cy * 0.8, l, cy * 1.12], fill=(80, 70, 56)); r = np.random.RandomState(5)
    for k in range(9): x = l * (k + 0.1) / 9; d.rectangle([x, cy * 0.86, x + l * 0.075, cy * 1.1], fill=[(214, 178, 116), (150, 176, 190), (206, 200, 182), (170, 96, 70)][r.randint(4)])
    for x in (0.16, 0.84): d.rectangle([l * x - l * 0.05, 0, l * x + l * 0.05, cy * 1.25], fill=(148, 138, 118)); d.rectangle([l * x + l * 0.02, 0, l * x + l * 0.05, cy * 1.25], fill=(112, 102, 84))
    for x, t, c in ((0.3, 1.0, (44, 48, 60)), (0.42, 0.62, (92, 48, 44)), (0.57, 0.8, (52, 58, 52)), (0.69, 0.55, (70, 66, 74)), (0.5, 0.45, (40, 42, 50))):
        x, b, e = l * x, cy * (1.02 + 0.3 * t), h * 0.2 * t; d.rounded_rectangle([x - e * 0.16, b - e * 0.86, x + e * 0.16, b - e * 0.36], e * 0.1, fill=c); d.rectangle([x - e * 0.11, b - e * 0.4, x + e * 0.1, b], fill=tuple(v * 2 // 3 for v in c)); d.ellipse([x - e * 0.08, b - e, x + e * 0.08, b - e * 0.84], fill=(150, 118, 98))
    return im


def _baie(l, h, larg, haut, ouverte, porte=True):
    """Une baie cintrée : fers opaques, verre à demi, ouvrants ouverts sans verre. Image RVBA, haut en haut."""
    W, T = l * SUR, h * SUR; s = W / larg; Z = lambda z: T - z * T / haut; X = lambda x: x * s; im = Image.new('RGB', (W, T), SOMBRE); a = Image.new('L', (W, T), VERRE); d, da = ImageDraw.Draw(im), ImageDraw.Draw(a); r = larg / 2; zi = haut - r
    def R(x0, z0, x1, z1, c, t=255): q = [X(x0), Z(z1), X(x1), Z(z0)]; d.rectangle(q, fill=c); da.rectangle(q, fill=t)
    if porte:
        im.paste(_paysage((W, int(T * LINTEAU / haut))), (0, int(Z(LINTEAU)))); da.rectangle([0, Z(LINTEAU), W, T], fill=VERRE)
        if ouverte: da.rectangle([X(0.78), Z(VANTAIL), X(larg - 0.78), T], fill=255)       # les deux vantaux du milieu sont ouverts
        q = [0, 0, W, int(Z(zi))]; im.paste((158, 112, 62), q); da.rectangle(q, fill=96)         # la salle éclairée de l'étage, derrière l'éventail
        for k in range(4): x = W * (k + 0.5) / 4; d.ellipse([x - s * 0.16, Z(zi + 0.95), x + s * 0.16, Z(zi + 0.68)], fill=(255, 226, 164)); d.line([(x, 0), (x, Z(zi + 0.95))], fill=(90, 66, 42), width=3)
        d.rectangle([0, Z(zi + 0.42), W, Z(zi)], fill=(98, 66, 40)); R(0, VANTAIL, larg, LINTEAU, (60, 66, 66), 176)
        for k in range(11): z = VANTAIL + 0.08 + k * (LINTEAU - VANTAIL) / 11; R(0, z, larg, z + 0.02, (34, 36, 38), 255)      # lames d'aération derrière la vitre de l'imposte
        R(0, LINTEAU, larg, zi, ACIER); R(0, LINTEAU + 0.05, larg, LINTEAU + 0.08, (62, 64, 68)); R(0, VANTAIL - 0.07, larg, VANTAIL + 0.07, ACIER)
        P = [0.0, 0.78, larg - 0.78, larg] if ouverte else [0.0, 0.875, larg / 2, larg - 0.875, larg]
        for x in P: R(x - 0.055, 0, x + 0.055, VANTAIL, ACIER)
        for x0, x1 in zip(P, P[1:]):
            if ouverte and x1 - x0 > 1: continue
            R(x0, 0, x1, 0.16, ACIER); R(x0, 1.0, x1, 1.06, ACIER)
            for k in range(5): x = x0 + (x1 - x0) * (k + 0.5) / 5; R(x - 0.05, 1.0, x + 0.05, 1.1, (62, 64, 68))                                                 # frise à hauteur de main
        for k in range(1, 7): x = larg * k / 7; R(x - 0.022, zi, x + 0.022, haut, ACIER); R(x - 0.018, VANTAIL, x + 0.018, LINTEAU, ACIER)
    else:
        im.paste((74, 70, 62), [0, 0, W, T]); d.rectangle([0, 0, W, T * 0.3], fill=(104, 94, 76)); da.rectangle([0, 0, W, T], fill=92); R(0, 0, larg, 0.1, (206, 200, 186)); R(larg / 2 - 0.07, 0, larg / 2 + 0.07, haut, (206, 200, 186))
        for x0, x1 in ((0.0, larg / 2 - 0.07), (larg / 2 + 0.07, larg)):
            for x in (x0, x0 + (x1 - x0) / 2, x1): R(x - 0.03, 0, x + 0.03, haut, (206, 200, 186))
            R(x0 + 0.05, 0.1, x0 + 0.3, zi, (178, 172, 160), 205); R(x1 - 0.3, 0.1, x1 - 0.05, zi, (178, 172, 160), 205)                                                         # voilages tirés sur les côtés
        for z in (zi * 0.5, zi): R(0, z - 0.035, larg, z + 0.035, (206, 200, 186))
    b = 0.075; q = [X(b), Z(haut - b), X(larg - b), Z(haut - larg + b)]; cadre = ACIER if porte else (206, 200, 186); m = Image.new('L', (W, T), 255); dm = ImageDraw.Draw(m); dm.pieslice(q, 180, 360, fill=0); dm.rectangle([X(b), Z(zi), X(larg - b), T], fill=0)
    im.paste(cadre, (0, 0), m); a.paste(255, (0, 0), m); im = im.convert('RGBA'); im.putalpha(a); return im.resize((l, h), Image.LANCZOS)


def _en_face(l, h, m=36.0, haut=23.0):
    """L'immeuble d'en face vu dans la vitre : quelques tons, travées, étages, boutiques ; au-dessus de son comble, rien (le vrai ciel)."""
    W, T = l * SUR, h * SUR; s = W / m; Z = lambda z: T - z * T / haut; im = Image.new('RGBA', (W, T), (0, 0, 0, 0)); d = ImageDraw.Draw(im); R = lambda x0, z0, x1, z1, c: d.rectangle([x0 * s, Z(z1), x1 * s, Z(z0)], fill=(*c, 255)); r = np.random.RandomState(3)
    R(0, 0, m, 19.6, (176, 166, 146)); d.polygon([(0, Z(19.6)), (W, Z(19.6)), (W, Z(22.6)), (0, Z(22.6))], fill=(84, 90, 100, 255)); R(0, 19.2, m, 19.7, (186, 176, 156)); R(0, 4.4, m, 4.9, (178, 168, 148)); R(0, 0, m, 0.5, (92, 88, 82))
    for k in range(12):
        x = k * 3.0
        R(x + 0.45, 0.4, x + 2.55, 3.9, [(52, 50, 48), (64, 48, 38), (40, 46, 50)][k % 3]); R(x + 0.6, 1.0, x + 2.4, 3.0, [(120, 100, 66), (70, 72, 74), (98, 84, 60)][r.randint(3)])
        for j in range(4): z = 5.7 + j * 3.4; R(x + 0.85, z, x + 2.15, z + 2.2, (198, 190, 172)); R(x + 0.98, z, x + 2.02, z + 2.05, [(58, 68, 82), (82, 94, 108), (66, 72, 78)][r.randint(3)]); R(x + 1.46, z, x + 1.54, z + 2.05, (170, 166, 154)); R(x + 0.7, z - 0.1, x + 2.3, z + 0.55, (74, 72, 70))
        R(x + 1.0, 20.2, x + 2.0, 22.0, (150, 146, 138))
    for k in range(7): x = 1.5 + k * 5.0 + r.rand() * 2; c = [(40, 42, 52), (84, 44, 40), (58, 62, 54)][k % 3]; R(x, 0.0, x + 0.42, 1.5, c); d.ellipse([(x + 0.1) * s, Z(1.75), (x + 0.32) * s, Z(1.48)], fill=(140, 110, 92, 255))
    return im.resize((l, h), Image.LANCZOS)


def _claire(l, h):
    """Vitre d'un édicule : à peine teintée, plus claire vers le haut où elle prend le ciel, deux éclats en biais.
    T571 : trois fois plus claire ; quand la caméra passait derrière, tout l'écran se voilait de blanc."""
    y, x = np.mgrid[0:h, 0:l] / np.array([h, l])[:, None, None]; e = np.exp(-(((x + 0.35 * y) % 0.62 - 0.3) / 0.07) ** 2); a = 24 + 30 * (1 - y) + 26 * e; g = 0.75 + 0.25 * (1 - y)
    return Image.fromarray(np.dstack([186 * g + 24 * e, 206 * g + 20 * e, 214 * g + 18 * e, a]).clip(0, 255).astype(np.uint8), 'RGBA')


def _lettres(l, h):
    """T581 : lettres dorées d'un hôtel au nom inventé, sur un garde-corps de fer sombre."""
    im = Image.new('RGBA', (l * SUR, h * SUR), (*ACIER, 205)); d = ImageDraw.Draw(im); f = ImageFont.load_default(29 * SUR); t = 'HÔTEL VALDORAINE'; a, b, c, e = d.textbbox((0, 0), t, f)
    for y in (0.12, 0.93): d.rectangle([0, h * SUR * y, l * SUR, h * SUR * y + 4], fill=(*ACIER, 255))
    n = Image.new('RGBA', (c - a, e - b)); ImageDraw.Draw(n).text((-a, -b), t, (244, 208, 116, 255), f); n = n.resize((int(l * SUR * 0.96), int(h * SUR * 0.74))); im.paste(n, (int(l * SUR * 0.02), int(h * SUR * 0.17)), n); return im.resize((l, h), Image.LANCZOS)


def texture(bulle):
    """Image RVBA, ligne 0 = pied. `bulle` : celle de bulle.py dont une case porte le verre (T581)."""
    im = Image.new('RGBA', (L, H), (*ACIER, 255))
    for p, q in ((HALL, _baie(168, 266, LARGE, HAUT, True)), (FERMEE, _baie(168, 266, LARGE, HAUT, False)), (VERRIERE, _baie(168, 202, 3.0, 3.6, False, False)), (EN_FACE, _en_face(512, 112)), (CLAIRE, _claire(168, 58)), (DALLES, BU.image_dalles(512, 256)), (DOME, BU.image_dome(bulle, 256)), (LETTRES, _lettres(248, 36))): im.paste(q, (p.x, H - p.y - p.h))
    return dict(nom='verre', l=L, h=H, c=0, data=webp(np.ascontiguousarray(np.asarray(im)[::-1]), 90), rep=1, aniso=8, srgb=1, type='image/webp')


HALL, FERMEE, VERRIERE, EN_FACE = Piece(0, 0, 168, 266, (0, 3.0)), Piece(172, 0, 168, 266, (0, 3.0)), Piece(344, 0, 168, 202, (3.0, 6.0)), Piece(0, 272, 512, 112, None)
CLAIRE = Piece(344, 208, 168, 58, None)
DALLES, DOME = Piece(0, 384, 512, 256, None), Piece(0, 640, 256, 256, None)      # T581 : bulle.py
LETTRES = Piece(260, 640, 248, 36, None)
MATIERE = dict(nom='z-verre', base='nappe-eau', tex={'map': 'verre'}, coul=[1, 1, 1])


class Vitrages:
    """Les vitres d'un lieu : `fond` (reflets), `verre` (baies, dessinées après), `loin` (les mêmes, peintes, pour le lieu voisin), `poses` des ouvrants."""
    def __init__(self): self.sol, self.fond, self.verre, self.loin, self.poses = (*(Maille(dict(position=3, normal=3, uv=2)) for _ in range(3)), None, [])

    def vitre(self, D, q, contour, m, l, seuil, haut, d):
        """La baie `contour` [(s, z)] de la façade `D`, au recul `d`."""
        k = -1 if len(self.poses) % 10 else 1                                    # une baie sur deux est retournée : l'intérieur ne se répète pas à l'identique
        u = lambda s: (q.x + q.l / 2 + k * (q.l - 1) * (s - m) / l) / L; v = lambda z: (q.y + 0.5 + (q.h - 1) * (z - seuil) / (haut - seuil)) / H
        self.verre.face([(*D.R.p(s, d), z) for s, z in contour], D.n, uv=[(u(s), v(z)) for s, z in contour])
        if q is not VERRIERE: e = l / LARGE; x, y = D.R.p(m, d + PIVOT[0] * e); self.poses += [x, seuil + PIVOT[1] * e, -y, D.R.rot, e]

    def claire(self, P):
        """Une vitre qu'on voit au travers, quatre points depuis le pied gauche."""
        p = CLAIRE; u, v = [(p.x + 1) / L, (p.x + p.l - 1) / L], [(p.y + 1) / H, (p.y + p.h - 1) / H]; self.verre.face(P, (0, 0, 1), uv=[(u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1])])

    def miroir(self, D, x0, x1, recul, ech, decale=0.0):
        """L'image de l'immeuble d'en face, `recul` mètres derrière le verre, de `x0` à `x1`, à l'échelle `ech` (plus près que le vrai, plus petite)."""
        p = EN_FACE; v0, v1 = (p.y + 1) / H, (p.y + p.h - 1) / H; u = lambda x: (x + decale) / 36.0 / ech; h = 23.0 * ech
        self.fond.face([(*D.R.p(x, recul), z) for x, z in ((x0, 0), (x1, 0), (x1, h), (x0, h))], D.n, uv=[(u(x0), v0), (u(x1), v0), (u(x1), v1), (u(x0), v1)])

    def retour(self, D, coins, recul, ech, decale=0.0, oeil=(0.0, 14.0, 1.7)):
        """T731 : le bout d'un `miroir` replié le long du flanc du bâtiment, au lieu de dépasser dans la rue d'à côté. `coins` [(x, d)] : du bout du
        panneau à la façade, à l'intérieur du flanc. Vu de `oeil` (x, distance à la façade, hauteur), chaque coin porte le point et la hauteur
        qu'aurait montrés le panneau prolongé : le reflet continue sans marche."""
        p = EN_FACE; v0, v1 = (p.y + 1) / H, (p.y + p.h - 1) / H; ox, od, oz = oeil; q = []
        for x, d in coins: k = (od + d) / (od + recul); q.append((x, d, oz + (23.0 * ech - oz) * k, (ox + (x - ox) / k + decale) / 36.0 / ech))
        for (x0, d0, h0, u0), (x1, d1, h1, u1) in zip(q, q[1:]):
            self.fond.face([(*D.R.p(x0, d0), 0), (*D.R.p(x1, d1), 0), (*D.R.p(x1, d1), h1), (*D.R.p(x0, d0), h0)], D.n, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])

    def case(self, p):
        """Coordonnées (0 à 1) dans la case `p` ; une case large comme l'image se répète en long."""
        return lambda u, v: (u if p.l == L else (p.x + 0.5 + u * (p.l - 1)) / L, (p.y + 0.5 + v * (p.h - 1)) / H)

    def enseigne(self, a, b, z, haut):
        """Les lettres de l'hôtel, de `a` à `b` (la façade à droite de ce sens), au pied `z`."""
        c = self.case(LETTRES); self.verre.face([(*a, z), (*b, z), (*b, z + haut), (*a, z + haut)], (b[1] - a[1], a[0] - b[0], 0), uv=[c(0, 0), c(1, 0), c(1, 1), c(0, 1)])

    def maille(self):
        m = Maille(self.fond.attrs)
        for c in (self.sol, self.fond, self.verre): k = m.n(); [m.a[q].extend(c.a[q]) for q in m.a]; m.idx += [i + k for i in c.idx]
        return m


def ouvrants(m):
    """Le relief d'une porte vue de près, dans le repère de sa baie (x le long, -y vers la rue) : linteau et traverse de fer, montants, deux vantaux
    repliés dans l'embrasure, barres de tirage, seuil d'acier. `m.barre(x0, y0, x1, y1, z0, z1, couleur, métal, faces)`."""
    r = LARGE / 2; f, i = (30, 31, 34), (176, 180, 184)
    m.barre(-r, -0.16, r, 0, LINTEAU, IMPOSTE, f, 0.3, 'shb'); m.barre(-r, -0.1, r, 0, VANTAIL - 0.07, VANTAIL + 0.07, f, 0.3, 'shb'); m.barre(-r, -0.42, r, 0, 0.0, 0.025, (112, 112, 110), 0.5, 'hs')
    for s in (-1, 1):
        x = s * (r - 0.78); m.barre(x - 0.05, -0.1, x + 0.05, 0, 0, VANTAIL, f, 0.3, 'soe'); m.barre(s * r - 0.05 * (s + 1), -0.1, s * r + 0.05 * (1 - s), 0, 0, IMPOSTE, f, 0.3, 'soe')
        for y in (-0.47, -0.07): m.barre(x - 0.025, y - 0.03, x + 0.025, y + 0.03, 0.03, VANTAIL - 0.09, f, 0.3, 'soe')          # vantail ouvert, vu par la tranche
        for z in (0.03, 1.0, VANTAIL - 0.17): m.barre(x - 0.02, -0.47, x + 0.02, -0.07, z, z + 0.08 + 0.08 * (z < 0.5), f, 0.3, 'oeh')
        m.barre(x - s * 0.08 - 0.02, -0.44, x - s * 0.08 + 0.02, -0.4, 0.78, 1.5, i, 0.9, 'soe')
        x = s * (r - 0.2); m.barre(x - 0.02, -0.12, x + 0.02, -0.08, 0.78, 1.5, i, 0.9, 'soe')
