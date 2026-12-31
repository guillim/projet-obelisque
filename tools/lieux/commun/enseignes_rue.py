"""Enseignes inventées des rues (T552 ; posées par `boutiques.py`, T553) : un alphabet au trait, sans police ni décalque, et le dessin de chaque enseigne.
Aucun de ces noms n'est celui d'un commerce connu de nous ; règle et recherche des noms : docs/lieux/enseignes.md, docs/lieux/commerces.md.
`python3 enseignes_rue.py planche.png` dessine toute la planche."""
import math
import sys

from PIL import Image, ImageDraw

from enseignes import LETTRES as BASE, arc

SUR = 4
# capitales qui manquent à enseignes.py, chiffres et signes, sur la même case de 1 de haut : (largeur, traits)
CAPITALES = {**BASE,
    'B': (0.56, [[(0, 0), (0, 1), (0.27, 1)] + arc(0.27, 0.76, 0.23, 0.24, 90, -90) + [(0, 0.52)], [(0.27, 0.52)] + arc(0.28, 0.26, 0.27, 0.26, 90, -90) + [(0, 0)]]), 'C': (0.8, [arc(0.46, 0.5, 0.46, 0.5, 45, 315)]),
    'D': (0.74, [[(0, 0), (0, 1), (0.26, 1)] + arc(0.26, 0.5, 0.48, 0.5, 90, -90) + [(0, 0)]]), 'H': (0.66, [[(0, 0), (0, 1)], [(0.66, 0), (0.66, 1)], [(0, 0.52), (0.66, 0.52)]]), 'J': (0.4, [[(0.4, 1), (0.4, 0.24)] + arc(0.2, 0.22, 0.2, 0.22, 0, -165)]),
    'K': (0.6, [[(0, 0), (0, 1)], [(0.58, 1), (0, 0.42)], [(0.2, 0.6), (0.6, 0)]]), 'M': (0.84, [[(0, 0), (0.06, 1), (0.42, 0.2), (0.78, 1), (0.84, 0)]]), 'Q': (0.96, [arc(0.48, 0.5, 0.48, 0.5, 0, 360), [(0.58, 0.24), (0.94, -0.08)]]),
    'U': (0.66, [[(0, 1), (0, 0.32)] + arc(0.33, 0.32, 0.33, 0.32, 180, 360) + [(0.66, 1)]]), 'V': (0.72, [[(0, 1), (0.36, 0), (0.72, 1)]]), 'W': (1.06, [[(0, 1), (0.27, 0), (0.53, 0.86), (0.79, 0), (1.06, 1)]]), 'X': (0.66, [[(0, 1), (0.66, 0)], [(0.66, 1), (0, 0)]]),
    'Z': (0.62, [[(0, 1), (0.6, 1), (0, 0), (0.62, 0)]]), 'Ç': (0.8, [arc(0.46, 0.5, 0.46, 0.5, 45, 315), [(0.48, 0), (0.5, -0.1), (0.4, -0.2)]]), '&': (0.74, [[(0.74, 0), (0.17, 0.66)] + arc(0.32, 0.79, 0.18, 0.21, 215, -40) + arc(0.27, 0.27, 0.27, 0.27, 115, 335) + [(0.7, 0.48)]]), '-': (0.3, [[(0, 0.45), (0.3, 0.45)]]), "'": (0.06, [[(0.06, 1), (0, 0.76)]]),
    '.': (0.0, [[(0, 0.02), (0, 0.0)]]), '1': (0.2, [[(0, 0.8), (0.2, 1), (0.2, 0)]]), '9': (0.5, [arc(0.25, 0.72, 0.25, 0.28, 0, 360), [(0.5, 0.72), (0.34, 0)]]), '2': (0.52, [arc(0.25, 0.73, 0.25, 0.27, 160, -35) + [(0, 0), (0.52, 0)]]),
    '0': (0.6, [arc(0.3, 0.5, 0.3, 0.5, 0, 360)]), '3': (0.52, [arc(0.25, 0.75, 0.25, 0.25, 150, -80), arc(0.25, 0.26, 0.27, 0.26, 85, -150)]), ',': (0.04, [[(0.06, 0.03), (0, -0.16)]]),
    '4': (0.56, [[(0.42, 0), (0.42, 1), (0, 0.28), (0.56, 0.28)]]), '5': (0.52, [[(0.46, 1), (0.08, 1), (0.04, 0.54)] + arc(0.25, 0.31, 0.27, 0.31, 125, -150)]), '6': (0.52, [arc(0.26, 0.29, 0.26, 0.29, 0, 360), [(0.02, 0.33), (0.2, 0.8), (0.38, 1)]]),
    '7': (0.5, [[(0, 1), (0.5, 1), (0.16, 0)]]), '8': (0.52, [arc(0.26, 0.76, 0.22, 0.24, 0, 360), arc(0.26, 0.27, 0.26, 0.27, 0, 360)]), '!': (0.0, [[(0, 1), (0, 0.3)], [(0, 0.02), (0, 0)]])}
# bas de casse, hauteur d'x 0,62
MINUSCULES = {
    'a': (0.52, [arc(0.26, 0.31, 0.26, 0.31, 40, 330), [(0.5, 0.62), (0.5, 0)]]), 'b': (0.52, [[(0, 1), (0, 0)], arc(0.26, 0.31, 0.26, 0.31, 180, -180)]), 'c': (0.48, [arc(0.28, 0.31, 0.28, 0.31, 48, 312)]), 'd': (0.52, [arc(0.26, 0.31, 0.26, 0.31, 0, 360), [(0.52, 1), (0.52, 0)]]),
    'e': (0.54, [[(0.02, 0.33), (0.54, 0.33)] + arc(0.27, 0.31, 0.27, 0.31, 5, 315)]), 'f': (0.32, [arc(0.32, 0.8, 0.2, 0.2, 70, 180) + [(0.12, 0)], [(0, 0.6), (0.3, 0.6)]]), 'g': (0.52, [arc(0.26, 0.33, 0.26, 0.29, 0, 360), [(0.52, 0.62), (0.52, -0.1)] + arc(0.27, -0.1, 0.25, 0.2, 0, -150)]),
    'h': (0.46, [[(0, 1), (0, 0)], [(0, 0.36)] + arc(0.23, 0.39, 0.23, 0.23, 180, 0) + [(0.46, 0)]]), 'i': (0.0, [[(0, 0.62), (0, 0)], [(0, 0.86), (0, 0.84)]]), 'j': (0.1, [[(0.1, 0.62), (0.1, -0.12)] + arc(-0.04, -0.12, 0.14, 0.16, 0, -110), [(0.1, 0.86), (0.1, 0.84)]]), 'k': (0.44, [[(0, 1), (0, 0)], [(0.42, 0.62), (0, 0.24)], [(0.14, 0.36), (0.44, 0)]]),
    'l': (0.0, [[(0, 1), (0, 0)]]), 'm': (0.76, [[(0, 0.62), (0, 0)], [(0, 0.4)] + arc(0.19, 0.43, 0.19, 0.19, 180, 0) + [(0.38, 0)], [(0.38, 0.4)] + arc(0.57, 0.43, 0.19, 0.19, 180, 0) + [(0.76, 0)]]), 'n': (0.46, [[(0, 0.62), (0, 0)], [(0, 0.36)] + arc(0.23, 0.39, 0.23, 0.23, 180, 0) + [(0.46, 0)]]),
    'o': (0.56, [arc(0.28, 0.31, 0.28, 0.31, 0, 360)]), 'p': (0.52, [[(0, 0.62), (0, -0.3)], arc(0.26, 0.31, 0.26, 0.31, 180, -180)]), 'q': (0.52, [arc(0.26, 0.31, 0.26, 0.31, 0, 360), [(0.52, 0.62), (0.52, -0.3)]]), 'r': (0.3, [[(0, 0.62), (0, 0)], [(0, 0.36)] + arc(0.23, 0.38, 0.23, 0.24, 180, 65)]),
    's': (0.36, [arc(0.18, 0.46, 0.17, 0.16, 35, 260) + arc(0.18, 0.155, 0.18, 0.155, 80, -145)]), 't': (0.32, [[(0.12, 0.88), (0.12, 0.16)] + arc(0.27, 0.16, 0.15, 0.16, 180, 290), [(0, 0.62), (0.3, 0.62)]]), 'u': (0.46, [[(0, 0.62), (0, 0.23)] + arc(0.23, 0.23, 0.23, 0.23, 180, 360) + [(0.46, 0.62)], [(0.46, 0.62), (0.46, 0)]]),
    'v': (0.48, [[(0, 0.62), (0.24, 0), (0.48, 0.62)]]), 'w': (0.74, [[(0, 0.62), (0.19, 0), (0.37, 0.52), (0.55, 0), (0.74, 0.62)]]), 'x': (0.46, [[(0, 0.62), (0.46, 0)], [(0.46, 0.62), (0, 0)]]), 'y': (0.48, [[(0, 0.62), (0.25, 0.02)], [(0.48, 0.62), (0.16, -0.28)]]), 'z': (0.44, [[(0, 0.62), (0.42, 0.62), (0, 0), (0.44, 0)]]),
    'ç': (0.48, [arc(0.28, 0.31, 0.28, 0.31, 48, 312), [(0.3, 0), (0.32, -0.08), (0.24, -0.17)]])}
ACCENTS = {'é': ('e', 1), 'è': ('e', -1), 'ê': ('e', 0), 'â': ('a', 0), 'ô': ('o', 0), 'î': ('i', 0), 'û': ('u', 0), 'É': ('E', 1), 'È': ('E', -1), 'Ê': ('E', 0), 'Ô': ('O', 0), 'Â': ('A', 0), 'À': ('A', -1), 'à': ('a', -1), 'ù': ('u', -1), 'Ù': ('U', -1), 'Î': ('I', 0), 'Û': ('U', 0),
           'ï': ('i', 2), 'ä': ('a', 2), 'ö': ('o', 2), 'ü': ('u', 2), 'ë': ('e', 2), 'Ï': ('I', 2), 'Ä': ('A', 2), 'Ö': ('O', 2), 'Ü': ('U', 2), 'Ë': ('E', 2)}


def glyphe(c):
    if c not in ACCENTS: return MINUSCULES.get(c) or CAPITALES[c]
    b, s = ACCENTS[c]; w, Q = MINUSCULES.get(b) or CAPITALES[b]; z = 0.76 if b in MINUSCULES else 1.1; m = w / 2 + 0.02
    if s == 2: return max(w, 0.24), [*([[(x + max(0.0, 0.12 - w / 2), y) for x, y in q] for q in (Q[:1] if b == 'i' else Q)]), *[[(max(w, 0.24) / 2 + k, z + 0.08), (max(w, 0.24) / 2 + k, z + 0.1)] for k in (-0.12, 0.12)]]
    a = [(m - 0.13, z), (m, z + 0.13), (m + 0.13, z)] if s == 0 else [(m - 0.07 * s, z), (m + 0.07 * s, z + 0.15)]
    return w, [*(Q[:1] if b == 'i' else Q), a]


def large(texte, esp, e=0.0): return sum(glyphe(c)[0] + esp + e * 0.8 for c in texte) - esp - e * 0.8


def ecrire(d, x, y, h, texte, c, e=0.12, esp=0.3, genre='baton', pente=0.0):
    """`texte`, pied en y, capitales de h. `genre` : 'baton', trait égal ; 'plume', pleins et déliés avec empattements ; 'main', pleins et déliés sans empattement (à pencher par `pente`).
    T571 : aucun trait sous 1,7 texel (1,3 pour un empattement) : d'un trottoir à l'autre, les barres des L et des T s'effaçaient."""
    for ch in texte:
        w, Q = glyphe(ch); P = lambda q: (x + (q[0] + pente * q[1]) * h, y - q[1] * h)
        for q in Q:
            for a, b in zip(q, q[1:]):
                l = math.dist(a, b) or 1.0; k = 1.0 if genre == 'baton' else 0.52 + 0.48 * min(1.0, max(0.0, abs(b[1] - a[1]) / l * (1.0 if (b[0] - a[0]) * (b[1] - a[1]) <= 0 or abs(b[0] - a[0]) < 0.2 * l else 0.42)) ** 1.3)
                g = max(min(1.7 * SUR, e * h), e * k * h); d.line([P(a), P(b)], fill=c, width=round(g)); [d.ellipse([u - g / 2, v - g / 2, u + g / 2, v + g / 2], fill=c) for u, v in (P(a), P(b))]
            if genre == 'plume':
                for a, b in ((q[0], q[1]), (q[-1], q[-2])):
                    if abs(b[1] - a[1]) > 0.6 * math.dist(a, b) and (abs(a[1]) < 0.02 or abs(a[1] - 1) < 0.02 or abs(a[1] - 0.62) < 0.02): d.line([P((a[0] - e * 0.95, a[1])), P((a[0] + e * 0.95, a[1]))], fill=c, width=max(1, round(max(min(1.3 * SUR, e * h), e * 0.46 * h))))
        x += (w + esp + e * 0.8) * h


# ------------------------------------------------------------------ emblèmes, tous à nous : (dessin, x et y du milieu, taille, couleur, fond)
def gateau(d, x, y, t, c, f):
    """Un petit gâteau à étages, sa cerise : le jeu de mots de l'enseigne (T722)."""
    d.rounded_rectangle([x - t * 0.46, y + t * 0.1, x + t * 0.46, y + t * 0.44], t * 0.05, fill=c); d.rounded_rectangle([x - t * 0.3, y - t * 0.2, x + t * 0.3, y + t * 0.14], t * 0.05, fill=c)
    d.line([(x - t * 0.46, y + t * 0.2), (x + t * 0.46, y + t * 0.2)], fill=f, width=max(1, round(t * 0.05))); d.ellipse([x - t * 0.11, y - t * 0.42, x + t * 0.11, y - t * 0.2], fill=c)


def macaron(d, x, y, t, c, f):
    for z in (-0.2, 0.2): d.rounded_rectangle([x - t * 0.42, y + t * (z - 0.15), x + t * 0.42, y + t * (z + 0.15)], t * 0.15, fill=c)
    d.rectangle([x - t * 0.36, y - t * 0.03, x + t * 0.36, y + t * 0.03], fill=c)


def cadran(d, x, y, t, c, f):
    e = max(1, round(t * 0.07)); d.ellipse([x - t * 0.42, y - t * 0.42, x + t * 0.42, y + t * 0.42], outline=c, width=e); d.line([(x, y - t * 0.26), (x, y), (x + t * 0.18, y + t * 0.1)], fill=c, width=e, joint='curve')
    for k in range(12): a = k * math.pi / 6; r = t * 0.35; d.ellipse([x + r * math.cos(a) - e / 2, y + r * math.sin(a) - e / 2, x + r * math.cos(a) + e / 2, y + r * math.sin(a) + e / 2], fill=c)


def javelot(d, x, y, t, c, f): d.line([(x - t * 0.45, y + t * 0.4), (x + t * 0.3, y - t * 0.26)], fill=c, width=max(1, round(t * 0.08))); d.polygon([(x + t * 0.5, y - t * 0.44), (x + t * 0.34, y - t * 0.12), (x + t * 0.18, y - t * 0.3)], fill=c)
def quartier(d, x, y, t, c, f): d.ellipse([x - t * 0.42, y - t * 0.42, x + t * 0.42, y + t * 0.42], fill=c); [d.line([(x, y), (x + t * 0.36 * math.cos(a), y + t * 0.36 * math.sin(a))], fill=f, width=max(1, round(t * 0.05))) for a in (k * math.pi / 4 + 0.2 for k in range(8))]


def beignet(d, x, y, t, c, f): d.ellipse([x - t * 0.44, y - t * 0.44, x + t * 0.44, y + t * 0.44], fill=c); d.ellipse([x - t * 0.16, y - t * 0.16, x + t * 0.16, y + t * 0.16], fill=f); [d.line([(x + r * t * math.cos(a), y + r * t * math.sin(a)), (x + (r + 0.07) * t * math.cos(a + 0.2), y + (r + 0.07) * t * math.sin(a + 0.2))], fill=f, width=max(1, round(t * 0.05))) for a, r in ((k * 0.7, 0.24 + 0.05 * (k % 3)) for k in range(9))]


def comete(d, x, y, t, c, f):
    P = [(x + t * 0.12 + t * (0.32 if k % 2 == 0 else 0.13) * math.sin(k * math.pi / 5), y - t * 0.1 - t * (0.32 if k % 2 == 0 else 0.13) * math.cos(k * math.pi / 5)) for k in range(10)]; d.polygon(P, fill=c)
    for k in range(3): d.line([(x - t * 0.06 - k * t * 0.06, y + t * (0.02 + 0.1 * k)), (x - t * 0.45, y + t * (0.3 + 0.08 * k))], fill=c, width=max(1, round(t * 0.05)))


def grappe(d, x, y, t, c, f): [d.ellipse([x + (u - 0.12) * t, y + (v - 0.12) * t, x + (u + 0.12) * t, y + (v + 0.12) * t], fill=c) for u, v in ((-0.26, -0.18), (0, -0.18), (0.26, -0.18), (-0.13, 0.06), (0.13, 0.06), (0, 0.3))]; d.line([(x, y - t * 0.24), (x + t * 0.1, y - t * 0.48)], fill=c, width=max(1, round(t * 0.07)))
def lune(d, x, y, t, c, f): d.ellipse([x - t * 0.4, y - t * 0.4, x + t * 0.4, y + t * 0.4], fill=c); d.ellipse([x - t * 0.14, y - t * 0.46, x + t * 0.56, y + t * 0.24], fill=f)


def nappe(d, x, y, t, c, f):
    """Tasse et sa fumée."""
    d.pieslice([x - t * 0.36, y - t * 0.3, x + t * 0.24, y + t * 0.4], 0, 180, fill=c); d.ellipse([x + t * 0.14, y + t * 0.04, x + t * 0.42, y + t * 0.28], outline=c, width=max(1, round(t * 0.07))); d.rounded_rectangle([x - t * 0.42, y + t * 0.4, x + t * 0.32, y + t * 0.47], t * 0.03, fill=c)
    for k in (-1, 0, 1): d.line([(x - t * 0.06 + k * t * 0.15 + t * 0.04 * (-1) ** j, y - t * 0.08 - j * t * 0.1) for j in range(5)], fill=c, width=max(1, round(t * 0.05)), joint='curve')


def poly(d, x, y, t, c, *Q): [d.polygon([(x + u * t, y - v * t) for u, v in q], fill=c) for q in Q]
def trait(d, x, y, t, c, e, *Q): [d.line([(x + u * t, y - v * t) for u, v in q], fill=c, width=max(1, round(t * e)), joint='curve') for q in Q]
def cercle(d, x, y, t, c, *Q): [d.ellipse([x + (u - r) * t, y - (v + r) * t, x + (u + r) * t, y - (v - r) * t], fill=c) for u, v, r in Q]


# pictogrammes de métier, pour les enseignes en drapeau
def cocotte(d, x, y, t, c, f): d.rounded_rectangle([x - t * 0.34, y - t * 0.06, x + t * 0.34, y + t * 0.36], t * 0.1, fill=c); d.pieslice([x - t * 0.36, y - t * 0.32, x + t * 0.36, y + t * 0.12], 180, 360, fill=c); d.line([(x - t * 0.38, y - t * 0.07), (x + t * 0.38, y - t * 0.07)], fill=f, width=max(1, round(t * 0.05))); cercle(d, x, y, t, c, (0, 0.38, 0.065)); poly(d, x, y, t, c, [(-0.47, 0.0), (-0.3, 0.0), (-0.3, -0.1), (-0.47, -0.1)], [(0.47, 0.0), (0.3, 0.0), (0.3, -0.1), (0.47, -0.1)])
def soulier(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.44, 0.24), (-0.4, -0.3), (-0.32, -0.3), (-0.28, -0.04), (0.06, -0.26), (0.46, -0.3), (0.46, -0.18), (0.2, -0.06), (-0.08, 0.14), (-0.3, 0.3)])
def sac(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.34, 0.1), (0.34, 0.1), (0.42, -0.42), (-0.42, -0.42)]); trait(d, x, y, t, c, 0.07, [(-0.2, 0.08), (-0.17, 0.32), (0.0, 0.42), (0.17, 0.32), (0.2, 0.08)]); cercle(d, x, y, t, f, (0, -0.1, 0.06))
def cintre(d, x, y, t, c, f): trait(d, x, y, t, c, 0.08, [(-0.44, -0.22), (0.0, 0.12), (0.44, -0.22), (-0.44, -0.22)], [(0.0, 0.12), (0.0, 0.22), (0.08, 0.28), (0.06, 0.4), (-0.06, 0.4)])
def noeud(d, x, y, t, c, f): poly(d, x, y, t, c, [(0, 0.02), (-0.44, 0.3), (-0.44, -0.22)], [(0, 0.02), (0.44, 0.3), (0.44, -0.22)], [(-0.02, 0), (-0.26, -0.44), (-0.1, -0.44), (0.05, 0)], [(0.02, 0), (0.26, -0.44), (0.1, -0.44), (-0.05, 0)]); cercle(d, x, y, t, f, (0, 0.03, 0.11)); cercle(d, x, y, t, c, (0, 0.03, 0.08))
def bague(d, x, y, t, c, f): cercle(d, x, y, t, c, (0, -0.12, 0.32)); cercle(d, x, y, t, f, (0, -0.12, 0.22)); poly(d, x, y, t, c, [(-0.16, 0.42), (0.16, 0.42), (0.24, 0.3), (0, 0.1), (-0.24, 0.3)])
def besicles(d, x, y, t, c, f): cercle(d, x, y, t, c, (-0.23, 0, 0.2), (0.23, 0, 0.2)); cercle(d, x, y, t, f, (-0.23, 0, 0.13), (0.23, 0, 0.13)); trait(d, x, y, t, c, 0.06, [(-0.06, 0.06), (0.06, 0.06)], [(-0.42, 0.06), (-0.48, 0.2)], [(0.42, 0.06), (0.48, 0.2)])
def couteau(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.44, -0.3), (-0.32, -0.42), (0.02, -0.08), (-0.1, 0.04)], [(-0.06, 0.08), (0.06, -0.04), (0.44, 0.44), (0.2, 0.38)])
def rideau(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.44, 0.36), (0.44, 0.36), (0.44, 0.44), (-0.44, 0.44)], [(-0.4, 0.34), (-0.02, 0.34), (-0.26, -0.02), (-0.2, -0.44), (-0.4, -0.44)], [(0.4, 0.34), (0.02, 0.34), (0.26, -0.02), (0.2, -0.44), (0.4, -0.44)])
def flacon(d, x, y, t, c, f): d.rounded_rectangle([x - t * 0.28, y - t * 0.1, x + t * 0.28, y + t * 0.42], t * 0.08, fill=c); poly(d, x, y, t, c, [(-0.09, 0.08), (0.09, 0.08), (0.09, 0.22), (-0.09, 0.22)], [(-0.15, 0.24), (0.15, 0.24), (0.15, 0.42), (-0.15, 0.42)]); poly(d, x, y, t, f, [(-0.17, -0.08), (0.17, -0.08), (0.17, -0.26), (-0.17, -0.26)])
def croix(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.15, 0.45), (0.15, 0.45), (0.15, 0.15), (0.45, 0.15), (0.45, -0.15), (0.15, -0.15), (0.15, -0.45), (-0.15, -0.45), (-0.15, -0.15), (-0.45, -0.15), (-0.45, 0.15), (-0.15, 0.15)]); d.rectangle([x - t * 0.07, y - t * 0.3, x + t * 0.07, y + t * 0.3], fill=f); d.rectangle([x - t * 0.3, y - t * 0.07, x + t * 0.3, y + t * 0.07], fill=f)
def lynx(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.34, 0.46), (-0.4, 0.0), (-0.26, -0.3), (0.0, -0.42), (0.26, -0.3), (0.4, 0.0), (0.34, 0.46), (0.16, 0.24), (-0.16, 0.24)]); cercle(d, x, y, t, f, (-0.16, -0.02, 0.055), (0.16, -0.02, 0.055)); poly(d, x, y, t, f, [(-0.06, -0.18), (0.06, -0.18), (0.0, -0.26)])
def livre(d, x, y, t, c, f): poly(d, x, y, t, c, [(0.0, 0.2), (-0.2, 0.3), (-0.45, 0.26), (-0.45, -0.28), (-0.2, -0.24), (0.0, -0.34), (0.2, -0.24), (0.45, -0.28), (0.45, 0.26), (0.2, 0.3)]); trait(d, x, y, t, f, 0.05, [(0.0, 0.2), (0.0, -0.3)]); [trait(d, x, y, t, f, 0.04, [(g * 0.36, v), (g * 0.12, v - 0.02)]) for g in (-1, 1) for v in (0.14, 0.0, -0.14)]
def burger(d, x, y, t, c, f): d.pieslice([x - t * 0.42, y - t * 0.42, x + t * 0.42, y + t * 0.3], 180, 360, fill=c); d.rounded_rectangle([x - t * 0.44, y + t * 0.0, x + t * 0.44, y + t * 0.12], t * 0.05, fill=c); d.rounded_rectangle([x - t * 0.42, y + t * 0.18, x + t * 0.42, y + t * 0.36], t * 0.08, fill=c)
def fauteuil(d, x, y, t, c, f): d.rounded_rectangle([x - t * 0.26, y - t * 0.4, x + t * 0.26, y + t * 0.1], t * 0.1, fill=c); d.rounded_rectangle([x - t * 0.42, y - t * 0.06, x + t * 0.42, y + t * 0.26], t * 0.1, fill=c); trait(d, x, y, t, c, 0.07, [(-0.3, -0.24), (-0.34, -0.42)], [(0.3, -0.24), (0.34, -0.42)])


NOIR, BLANC, CREME, OR, IVOIRE = (24, 22, 24), (246, 246, 242), (246, 234, 210), (214, 172, 92), (232, 226, 212)
PIERRE = (214, 204, 182)


def E(texte, fond, c, genre='baton', e=0.18, esp=0.22, pente=0.0, part=0.64, emb=None, ce=None, filet=None):
    assert part >= 0.6 and e >= 0.16, 'enseigne illisible à 8 m : ' + texte
    return texte, fond, c, genre, e, esp, pente, part, emb, ce or c, filet


# nom de carreau : enseigne(texte, fond, couleur des lettres, genre, graisse, écart, pente, part de la hauteur du bandeau, emblème, sa couleur, filet)
# T553 : au moins 60 % du bandeau et des traits de 0,16 au moins (plus fins, ils se perdaient à 8 m) ; la largeur suit le texte
RUE = {
    'helmia': E('THÉMA', (20, 17, 18), (255, 66, 58), 'baton', 0.24, 0.2), 'frenac': E('fnak', (24, 22, 24), BLANC, 'baton', 0.2, 0.16, part=0.7), 'mandarine': E('Oranje', (18, 18, 18), (255, 134, 36), 'baton', 0.18, 0.16, emb=quartier, ce=(255, 122, 20)), 'croquignole': E('Krispy Crème', (240, 238, 230), (18, 100, 64), 'main', 0.2, 0.14, 0.2, emb=beignet, ce=(206, 48, 52)), 'lynx': E('frying tiger', (244, 242, 236), (28, 26, 28), 'baton', 0.16, 0.18),
    'starbrick': E('STARBOCKS', (236, 230, 212), (18, 96, 66), 'baton', 0.2, emb=comete), 'marquis': E('BURGER KINQ', (74, 42, 30), (250, 236, 210), 'baton', 0.26, 0.2), 'monoprune': E('MONOPRIS', (238, 236, 230), (212, 34, 40), 'baton', 0.22, 0.2), 'nicodeme': E('VINICOLAS', (112, 24, 34), (240, 196, 72), 'plume', part=0.6, emb=grappe), 'songes': E('LA COMPAGNIE DU NID', (28, 36, 110), BLANC, emb=lune, ce=(250, 204, 60)),
    'renaudot': E('renaud', (20, 20, 20), (250, 212, 40), 'baton', 0.2, 0.18), 'zarabelle': E('ZAZA', (22, 22, 24), BLANC, 'plume', 0.17, 0.2), 'adelias': E('adadas', (18, 18, 20), BLANC, 'baton', 0.2, 0.16), 'arome': E('AROMA-ZEN', (24, 30, 58), BLANC, part=0.6),
    # rue du Havre et abords de la gare (T557)
    'banque': E('BANQUE', (26, 25, 27), BLANC, 'baton', 0.2, 0.3), 'banque2': E('BANQUE', (240, 238, 232), (206, 40, 40), 'baton', 0.2, 0.3), 'isaure': E('ESTHÈTE', (240, 236, 228), NOIR, 'baton', 0.17, 0.26, part=0.6), 'marceau': E('EDENNE', (236, 228, 208), (70, 64, 58), 'baton', 0.18, 0.32, part=0.6), 'paulino': E('Paulo', (22, 20, 20), (244, 232, 204), 'plume', 0.17, 0.42, part=0.68),
    'carolombe': E('CAROLE', (27, 27, 28), BLANC, 'baton', 0.18, 0.34), 'calendule': E('nina kendoza', (214, 208, 196), (34, 32, 34), 'baton', 0.17, 0.18, part=0.68), 'morganelle': E('MORGON', (112, 108, 98), BLANC, 'baton', 0.22, 0.22), 'geodix': E('NÉOX', (66, 60, 62), BLANC, 'baton', 0.24, 0.16, 0.12, part=0.6), 'marteau': E('Dr. Martiens', (24, 22, 22), (250, 208, 52), 'main', 0.2, 0.14, 0.2, part=0.68),
    'flambelle': E("FLAN'S", (60, 38, 30), (246, 196, 110), 'plume'), 'buffet': E('CAFÉ LE SAINT-LAZARE', (184, 72, 42), (252, 226, 160), 'plume', 0.17, 0.32), 'broche': E('MAÎTRE KEBABIÈRE', (28, 24, 24), BLANC), 'alencon': E("LA VILLE D'ARGENTAN", (178, 46, 38), (250, 210, 122), 'plume', part=0.6), 'okili': E('okapi', (110, 176, 70), BLANC, 'baton', 0.22, 0.2, part=0.72),
    'verres': E('DRINGS&CO', (36, 44, 92), BLANC, emb=grappe), 'quai': E('QUAI 108', (58, 58, 62), IVOIRE, 'plume'), 'pharmacie': E('GRANDE PHARMACIE', (238, 242, 238), (20, 132, 78), 'baton', 0.2), 'painjour': E('Le Bain Quotidien', (188, 148, 104), (52, 36, 28), 'main', 0.17, 0.14, 0.14, part=0.68), 'crousti': E('KFD', (146, 26, 34), BLANC, 'baton', 0.24, 0.5, 0.12, part=0.74),
    'morillard': E('BRASSERIE MORILLARD', (92, 24, 34), (246, 206, 116), 'plume', 0.21, 0.24, filet=(214, 164, 78)), 'passage': E('LE GRAND PASSAGE', (222, 212, 190), (66, 60, 54), 'plume', 0.2, 0.3, part=0.72),
    # commerces fermés ou en travaux (T571)
    'ouverture': E('OUVERTURE PROCHAINE', (30, 44, 72), (246, 226, 176), 'baton', 0.18, 0.3, part=0.6), 'travaux': E('TRAVAUX EN COURS', (30, 29, 31), (240, 226, 190), 'baton', 0.18, 0.26, part=0.6), 'bientot': E('Bientôt ici', (34, 74, 60), (250, 236, 200), 'main', 0.19, 0.14, 0.2, part=0.7),
    # rue Tronchet
    'colonnade': E('Café Madeleine', (186, 46, 40), (250, 214, 120), 'plume', 0.17, 0.16), 'kujtali': E('KUITEN', PIERRE, NOIR), 'cluzeraie': E('MICHEL CROIZEL', (16, 28, 24), (236, 214, 164), 'plume'), 'saintcorentin': E('SAINT JAMAIS', (30, 32, 62), BLANC, 'plume'), 'belleroche': E("CENTRALE D'OPTIQUE", (86, 56, 38), (240, 200, 116), 'plume'),
    'kozeme': E('COSY', PIERRE, NOIR, 'baton', 0.2, 0.3, part=0.6), 'filacier': E("LA GRANDE COUTELLERIE", (26, 26, 28), (228, 228, 224), 'plume'), 'baleine': E('PETIT GÂTEAU', (240, 238, 230), (32, 48, 100), 'baton', 0.2, 0.22, emb=gateau), 'iksolo': E('KIKKS JUNIOR', (226, 224, 218), (44, 44, 48)), 'jacadabra': E('Jacadit', (62, 76, 90), BLANC, 'main', 0.17, 0.14, 0.24, part=0.68),
    'dimanche': E('Le Week-end', (158, 52, 40), CREME, 'main', 0.17, 0.14, 0.24, part=0.66), 'tourmaline': E('RUBBER D', (22, 22, 24), BLANC), 'artus': E('ARTHUS', (128, 30, 32), CREME, 'plume', 0.19, 0.3), 'vapeur': E('NO SMOCKING', (238, 238, 236), (44, 56, 96)), 'etamine': E('Étame', (20, 19, 21), BLANC, 'main', 0.17, 0.16, 0.22, part=0.62), 'serenade': E('Aubaine', (22, 20, 22), (246, 240, 232), 'main', 0.17, 0.12, 0.26, part=0.66),
    'orchange': E('GOLD RÉUNION', (28, 38, 84), (244, 204, 104)), 'florine': E('Sophie-flore', (38, 74, 54), CREME, 'plume', 0.17, 0.16, 0.1), 'coronel': E('CHARLES COTONAY', (128, 44, 38), (238, 202, 124), 'plume'), 'tictac': E('Princesse tim.tom', (24, 22, 24), BLANC, 'baton', 0.17, 0.16), 'pierrot': E('Colombine et Arlequin', (214, 82, 28), (255, 232, 160), 'main', 0.17, 0.14, 0.14),
    'savonine': E('SAVON', (26, 24, 24), (232, 214, 178)), 'lainiers': E('COMPTOIR DES CANTONNIERS', (28, 27, 28), (244, 240, 230), 'baton', 0.16, 0.24), 'marionnette': E('MARIONNEAU', (236, 238, 232), (28, 124, 84), 'baton', 0.2, 0.22), 'epice': E('BAIN DE SUCRE', (34, 42, 42), (240, 228, 200), part=0.6),
    'erenie': E('CÉRÈS', (240, 238, 232), NOIR, 'baton', 0.17, 0.4, part=0.6), 'vaudelin': E('PIERRE CUVEX', (226, 218, 206), (58, 54, 54), 'plume', 0.18), 'carelise': E('CARAMEL', (222, 144, 118), (84, 46, 34), part=0.6), 'madurelle': E('MANDURA', (140, 52, 38), BLANC, 'plume', 0.17, 0.3), 'falconetta': E('FALCONERIE', (218, 206, 188), (58, 46, 40), 'plume', 0.17, 0.3), 'christelle': E('CHRISTINE FAURE', PIERRE, (54, 52, 56)),
    'sacocherie': E('LA BAGAGÈRE', (238, 232, 222), NOIR, 'baton', 0.17, 0.34), 'chaudron': E('LE CREUSÉ', (44, 48, 50), (252, 128, 48), 'baton', 0.19, 0.26), 'temple': E('Village Madeleine', (30, 28, 28), (246, 226, 180), 'plume', 0.17, 0.16), 'tisanes': E('PALAIS DES FÉES', (32, 26, 66), (240, 202, 116), 'plume'), 'marechal': E('Hôtel Masséna', (24, 24, 26), BLANC, 'main', 0.16, 0.14, 0.2), 'embruline': E('ANDIES', (76, 122, 70), CREME),
    'bolivelle': E('bolida', (206, 206, 198), (120, 84, 54), 'baton', 0.19, 0.2, part=0.66), 'celadon': E('HÔTEL CHAVANEL', (236, 234, 226), (62, 104, 90), 'plume', part=0.6), 'clairiere': E('BLEU FURET', (104, 126, 150), BLANC, part=0.6), 'clarence': E('ROSA CLARTÉ', (236, 232, 226), (52, 48, 52), 'plume', 0.18, 0.34), 'welline': E('VEILLE', (242, 240, 236), NOIR, 'baton', 0.18, 0.3),
    'helice': E('HELSSY HAIR', (240, 242, 240), (24, 142, 140), part=0.6), 'natalune': E('Natalyse', (244, 242, 236), (62, 64, 86), 'main', 0.17, 0.14, 0.16, emb=lune, ce=(236, 190, 90)), 'edensquare': E('ÉDEN PARC', (30, 34, 42), BLANC, 'plume', part=0.6), 'cafelin': E('CAFÉ BOUTON', (28, 32, 48), BLANC, 'baton', 0.18, 0.3, part=0.6)}
# enseignes en drapeau, carrées : (emblème, fond, couleur)
# T622 : rue d'Amsterdam (docs/lieux/commerces.md, « amsterdam ») : noms du jeu seulement
RUE.update({
    'am-neustrie': E('GRAND HÔTEL DE NORMANDIE', (104, 34, 40), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-courrier': E('LA POSTA', (230, 206, 110), (52, 66, 104), 'baton', 0.2, 0.2),
    'am-joujou': E('KING JOUER', (196, 40, 44), (250, 214, 60), 'baton', 0.2, 0.2),
    'am-burelio': E('deskéa', (72, 76, 80), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-grignoter': E('PRÊT À RANGER', (120, 24, 40), (244, 238, 226), 'baton', 0.2, 0.2),
    'am-caraque': E('TABAC LA CARAVELLE', (116, 34, 32), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-estuaire': E("GRAND HÔTEL DU HAVRE", (214, 204, 182), (98, 66, 18), 'baton', 0.24, 0.2),
    'am-brochecoin': E('PITA KEBAB', (150, 40, 30), (250, 226, 120), 'baton', 0.2, 0.2),
    'am-ouche': E("HÔTEL DU CALVADOS", (36, 70, 52), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-valleuses': E('HÔTEL DE DIEPPE', (30, 40, 78), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-fredon': E('MÉLODIE', (26, 25, 27), (232, 52, 44), 'baton', 0.2, 0.2),
    'am-passepartout': E('HÔTEL PHILEAS', (26, 25, 27), (214, 176, 96), 'baton', 0.2, 0.2),
    'am-marlowe': E("AUSTEN'S", (58, 62, 66), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-lame': E("L'ATLANTIQUE", (26, 25, 27), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-milet': E('ÉPHÈSE', (40, 90, 130), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-dupotager': E('Maison Dujardin', (60, 84, 60), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-grandoptique': E('GRANDOPTIMAL', (36, 60, 110), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-perrault': E('HAINQUE-PERRIN', (228, 228, 222), (200, 40, 40), 'baton', 0.2, 0.2),
    'am-cabourg': E('HÔTEL OPÉRA DEAUVILLE', (40, 60, 120), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-extreme': E('ULTRA', (26, 25, 27), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-destock': E('MAXI DESTOCKAGE', (236, 208, 40), (200, 30, 30), 'baton', 0.2, 0.2),
    'am-sante': E('SANTÉ CONFORT', (232, 236, 232), (30, 120, 80), 'baton', 0.2, 0.2),
    'am-prisme': E('KRISS', (24, 70, 150), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-quille': E('LA BELLE QUILLE', (88, 30, 40), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-pixelou': E('PIXOU', (28, 28, 30), (90, 220, 150), 'baton', 0.2, 0.2),
    'am-malina': E('MELINA M', (150, 60, 100), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-nika': E('MIKÄ', (220, 216, 204), (26, 25, 27), 'baton', 0.2, 0.2),
    'am-poucinet': E('TIM POUCE', (214, 204, 182), (98, 66, 18), 'baton', 0.24, 0.2),
    'am-singes': E('LAND&DONKEYS', (150, 196, 214), (30, 60, 80), 'baton', 0.2, 0.2),
    'am-griffes': E('SAGA DES MARQUIS', (40, 40, 44), (240, 200, 80), 'baton', 0.2, 0.2),
    'am-griffes2': E('SAGA DES MARQUIS', (40, 40, 44), (240, 200, 80), 'baton', 0.2, 0.2),
    'am-reserve': E('STOCK GAFFES', (200, 40, 60), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-seigle': E('R & S', (120, 84, 48), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-leonce': E('LA DINETTE DE LOUIS', (30, 58, 50), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-pecule': E('AVISÉ ET BUDGETÉ', (200, 30, 36), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-marche': E('MINI MARKET', (40, 110, 60), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-vapeurs': E('CLUB DES VAPEURS', (26, 25, 27), (120, 220, 230), 'baton', 0.2, 0.2),
    'am-vizir': E('PACHA KEBAB', (170, 34, 30), (250, 226, 120), 'baton', 0.2, 0.2),
    'am-pharma2': E('PHARMACIE', (228, 232, 228), (20, 140, 70), 'baton', 0.2, 0.2),
    'am-miche': E('MI-DORÉE', (176, 128, 60), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-cadets': E("BRO'S", (34, 36, 40), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-jadeline': E('BAI WEI', (150, 30, 30), (240, 200, 90), 'baton', 0.2, 0.2),
    'am-audition': E('AUDITION CONTINENTALE', (30, 80, 150), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-optcont': E('EUROPE VISION', (30, 80, 150), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-axe': E('HÔTEL AXE', (26, 25, 27), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-silvio': E('SERGIO BOSSA', (180, 30, 36), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-lunettes': E('OPTICAL SERVICE', (60, 62, 66), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-poke': E('YAPOKOU', (240, 150, 120), (26, 25, 27), 'baton', 0.2, 0.2),
    'am-citadin': E('URBANO CAFÉ', (60, 44, 36), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-fricassou': E('FRICHTO', (222, 186, 76), (26, 25, 27), 'baton', 0.2, 0.2),
    'am-berlingot': E('LA BONBONNERIE', (230, 150, 170), (90, 30, 50), 'baton', 0.2, 0.2),
    'am-passepied': E('LA GAVOTTE', (30, 50, 90), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-rabais': E('PROMOTION 7', (220, 30, 30), (250, 230, 60), 'baton', 0.2, 0.2),
    'am-bol': E("POKÉ'UP", (60, 150, 130), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-complet': E('ENTIER', (28, 52, 40), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-potager': E('MISTER JARDIN', (50, 90, 60), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-oswald': E("HOWARD'S", (70, 50, 40), (240, 234, 216), 'baton', 0.2, 0.2),
    'am-carats': E('MILLIONS BIJOUX', (26, 25, 27), (214, 176, 96), 'baton', 0.2, 0.2),
    'am-cordonnier': E('CORDONNERIE', (120, 40, 36), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-bouchon': E('TABAC LE LIÈGE', (130, 30, 30), (244, 242, 236), 'baton', 0.2, 0.2),
    'am-quatre': E('DEMAIN PEUT ÊTRE', (30, 29, 31), (240, 200, 90), 'baton', 0.2, 0.2),
})

DRAPEAUX = {'dr-baleine': (gateau, (240, 238, 230), (32, 48, 100)), 'dr-couteau': (couteau, (26, 26, 28), (228, 228, 224)), 'dr-besicles': (besicles, (86, 56, 38), (240, 200, 116)), 'dr-cadran': (cadran, (22, 22, 24), BLANC), 'dr-noeud': (noeud, (20, 19, 21), (240, 172, 184)), 'dr-artus': (cintre, (128, 30, 32), CREME), 'dr-bague': (bague, (226, 218, 206), (110, 88, 60)), 'dr-soulier': (soulier, (222, 144, 118), (84, 46, 34)),
            'dr-rideau': (rideau, (140, 52, 38), BLANC), 'dr-sac': (sac, (238, 232, 222), NOIR), 'dr-cocotte': (cocotte, (44, 48, 50), (252, 128, 48)), 'dr-tasse': (nappe, (32, 26, 66), (240, 202, 116)), 'dr-fauteuil': (fauteuil, (206, 206, 198), (120, 84, 54)), 'dr-flacon': (flacon, (28, 124, 84), BLANC), 'dr-cintre': (cintre, (30, 34, 42), BLANC), 'dr-lune': (lune, (110, 160, 190), (255, 236, 160)),
            'dr-panier': (sac, (206, 38, 40), BLANC), 'dr-lynx': (lynx, (244, 242, 236), (28, 26, 28)), 'dr-livre': (livre, (236, 168, 40), (36, 30, 28)), 'dr-burger': (burger, (196, 56, 40), (252, 226, 170)), 'dr-croix': (croix, (232, 244, 236), (16, 168, 88)), 'dr-quartier': (quartier, (18, 18, 18), (255, 122, 20))}


def fond_de(nom): return RUE[nom][1]


def prop(nom):
    """Largeur / hauteur d'une enseigne : celle de son texte."""
    texte, *_, e, esp, pente, part, emb, _, _ = RUE[nom]; return (large(texte, esp, e) + abs(pente) * 0.5) * part + 0.42 + (0.97 if emb else 0.0)


def peindre(nom, h, large_=None):
    """L'enseigne sur h texels de haut et `large_` de large (sinon à la largeur du texte) ; le texte se réduit s'il déborde."""
    texte, fond, c, genre, e, esp, pente, part, emb, ce, filet = RUE[nom]; H = h * SUR; W = (large_ or round(h * prop(nom))) * SUR; im = Image.new('RGB', (W, H), fond); d = ImageDraw.Draw(im)
    if filet: m = H * 0.07; d.rectangle([m, m, W - m, H - m], outline=filet, width=max(1, round(H * 0.03)))
    t = H * 0.74 if emb else 0.0; place = W - H * 0.3 - t * 1.3; k = min(H * part, place / (large(texte, esp, e) + abs(pente) * 0.5)); l = (large(texte, esp, e) + abs(pente) * 0.5) * k; x = (W - l - t * 1.3) / 2
    if emb: emb(d, x + t * 0.5, H / 2, t, ce, fond)
    haut = max(1.27 if q in 'ÉÈÊÔ' else 1.0 if q.isupper() or q in 'bdfhkl' else 0.62 for q in texte if q not in ' -\'&'); bas = 0.2 if set(texte) & set('pqgyj') else 0.0       # une plongeante remonte la ligne sans rapetisser le mot
    ecrire(d, x + t * 1.3, H / 2 + k * (haut - bas) / 2, k, texte, c, e, esp, genre, pente); return im.resize((W // SUR, h), Image.LANCZOS)


def drapeau(nom, h):
    f, fond, c = DRAPEAUX[nom]; H = h * SUR; im = Image.new('RGB', (H, H), fond); d = ImageDraw.Draw(im); d.rectangle([H * 0.05, H * 0.05, H * 0.95, H * 0.95], outline=c, width=round(H * 0.03)); f(d, H / 2, H / 2, H * 0.78, c, fond); return im.resize((h, h), Image.LANCZOS)


def planche(h=40, larg=1600):
    L = [peindre(n, h) for n in RUE] + [drapeau(n, h) for n in DRAPEAUX]; I = Image.new('RGB', (larg, 1200), (120, 116, 110)); x = y = 8
    for im in L:
        if x + im.width > larg - 8: x = 8; y += h + 10
        I.paste(im, (x, y)); x += im.width + 10
    return I.crop((0, 0, larg, y + h + 8))


if __name__ == '__main__': planche().save(sys.argv[1])
