"""Enseignes inventées des grands magasins (T530, décision du propriétaire du 26 déc.) : lettres et emblèmes tracés par nous, sans police ni décalque.
« GALERIES LAFAYOTTE » et « LE PRIMETEMPS » sont des noms déformés exprès, sans lien ni affiliation avec les vraies marques (README)."""
import math

from PIL import Image, ImageDraw

ROUGE, CREME, OR, ENCRE, VERT, BLANC, TOILE = (178, 44, 48), (246, 234, 210), (224, 186, 104), (30, 24, 24), (104, 208, 150), (246, 246, 240), (98, 84, 76)
PORTE = (58, 120, 82)


def arc(cx, cy, rx, ry, a0, a1, n=26): return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# squelette de chaque lettre, sur une case de 1 de haut : (largeur, traits)
LETTRES = {
    'A': (0.74, [[(0, 0), (0.37, 1), (0.74, 0)], [(0.13, 0.32), (0.61, 0.32)]]), 'E': (0.5, [[(0.5, 1), (0, 1), (0, 0), (0.5, 0)], [(0, 0.53), (0.42, 0.53)]]), 'F': (0.5, [[(0.5, 1), (0, 1), (0, 0)], [(0, 0.5), (0.4, 0.5)]]),
    'G': (0.84, [arc(0.44, 0.5, 0.44, 0.5, 42, 318) + [(0.8, 0.42), (0.5, 0.42)]]), 'I': (0.0, [[(0, 0), (0, 1)]]), 'M': (0.84, [[(0, 0), (0.06, 1), (0.42, 0.2), (0.78, 1), (0.84, 0)]]), 'L': (0.46, [[(0, 1), (0, 0), (0.46, 0)]]), 'N': (0.68, [[(0, 0), (0, 1), (0.68, 0), (0.68, 1)]]), 'O': (0.96, [arc(0.48, 0.5, 0.48, 0.5, 0, 360)]),
    'P': (0.54, [[(0, 0), (0, 1), (0.28, 1)] + arc(0.28, 0.73, 0.26, 0.27, 90, -90) + [(0, 0.46)]]), 'R': (0.56, [[(0, 0), (0, 1), (0.28, 1)] + arc(0.28, 0.74, 0.25, 0.26, 90, -90) + [(0, 0.48)], [(0.26, 0.48), (0.56, 0)]]),
    'S': (0.5, [arc(0.25, 0.745, 0.225, 0.255, 38, 270) + arc(0.25, 0.245, 0.25, 0.245, 90, -142)]), 'T': (0.6, [[(0, 1), (0.6, 1)], [(0.3, 1), (0.3, 0)]]), 'Y': (0.66, [[(0, 1), (0.33, 0.5), (0.66, 1)], [(0.33, 0.5), (0.33, 0)]]), ' ': (0.34, [])}


def large(h, texte, esp): return sum((LETTRES[c][0] + esp) * h for c in texte) - esp * h


def mot(d, x, y, h, texte, c, e, esp):
    """Écrit `texte` : pied des lettres en y, hauteur h, graisse e (part de h), écart esp."""
    for ch in texte:
        w, Q = LETTRES[ch]
        for q in Q:
            P = [(x + a * h, y - b * h) for a, b in q]; d.line(P, fill=c, width=max(1, round(e * h)), joint='curve')
            for u, v in (P[0], P[-1]): r = e * h / 2; d.ellipse([u - r, v - r, u + r, v + r], fill=c)
        x += (w + esp) * h


def pousse(d, x, y, h, c):
    """Emblème du magasin vert : une pousse à deux feuilles."""
    d.line([(x, y), (x, y - h * 0.62)], fill=c, width=round(h * 0.07))
    for y0, l, a in ((h * 0.5, h * 0.6, 52), (h * 0.3, h * 0.52, 136)):
        a = math.radians(a); P = [(l * t, s * l * 0.27 * math.sin(math.pi * t ** 0.8)) for s in (1, -1) for t in ([i / 20 for i in range(21)] if s == 1 else [i / 20 for i in range(20, -1, -1)])]
        d.polygon([(x + u * math.cos(a) - v * math.sin(a), y - y0 - u * math.sin(a) - v * math.cos(a)) for u, v in P], fill=c)


def coupole(d, x, y, h, c, e):
    """Emblème du magasin rouge : une coupole à côtes."""
    w = round(h * e); [d.arc([x - h * 0.62 * k, y - h * 0.72, x + h * 0.62 * k, y + h * 0.72], 180, 360, fill=c, width=w) for k in (1, 0.52)]
    for q in ([(x, y), (x, y - h * 0.95)], [(x - h * 0.72, y), (x + h * 0.72, y)], [(x - h * 0.55, y - h * 0.34), (x + h * 0.55, y - h * 0.34)]): d.line(q, fill=c, width=w)
    d.ellipse([x - h * 0.07, y - h * 1.06, x + h * 0.07, y - h * 0.92], fill=c)


def bandeau(im, texte, c, graisse, k, esp):
    """Un nom centré sur toute l'image : lettres hautes de la part k."""
    W, H = im.size; h = H * k; mot(ImageDraw.Draw(im), (W - large(h, texte, esp)) / 2, H / 2 + h / 2, h, texte, c, graisse, esp)


def banniere(im, texte, c, graisse, k, emblem):
    """Bannière verticale : l'emblème en haut, le nom qui se lit de bas en haut."""
    W, H = im.size; pas = Image.new('RGB', (H, W), im.getpixel((0, 0))); h = W * k; mot(ImageDraw.Draw(pas), W * 0.32, W / 2 + h / 2, h, texte, c, graisse, 0.24); im.paste(pas.rotate(90, expand=True)); emblem(ImageDraw.Draw(im), W, H)


ENSEIGNES = {
    'ens-rouge': (ROUGE, lambda im: bandeau(im, 'GALERIES LAFAYOTTE', CREME, 0.12, 0.46, 0.32)), 'ens-or': (ENCRE, lambda im: bandeau(im, 'GALERIES LAFAYOTTE', OR, 0.11, 0.46, 0.3)),
    'ens-toile': (TOILE, lambda im: bandeau(im, 'LE PRIMETEMPS', BLANC, 0.15, 0.6, 0.3)), 'ens-porte': (PORTE, lambda im: bandeau(im, 'LE PRIMETEMPS', BLANC, 0.13, 0.46, 0.32)),
    'ban-rouge': (ROUGE, lambda im: banniere(im, 'LAFAYOTTE', CREME, 0.12, 0.33, lambda d, W, H: coupole(d, W / 2, H * 0.2, W * 0.42, CREME, 0.08))),
    'ban-verte': (VERT, lambda im: banniere(im, 'PRIMETEMPS', BLANC, 0.16, 0.32, lambda d, W, H: pousse(d, W / 2, H * 0.22, W * 0.62, BLANC)))}


def peindre(nom, w, h):
    fond, f = ENSEIGNES[nom]; im = Image.new('RGB', (w * 3, h * 3), fond); f(im); return im.resize((w, h), Image.LANCZOS)
