"""Enseignes inventées des rues (T552 ; les poser : T553) : un alphabet au trait, sans police ni décalque, et le dessin de chaque enseigne.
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
    'Z': (0.62, [[(0, 1), (0.6, 1), (0, 0), (0.62, 0)]]), '&': (0.74, [[(0.74, 0), (0.17, 0.66)] + arc(0.32, 0.79, 0.18, 0.21, 215, -40) + arc(0.27, 0.27, 0.27, 0.27, 115, 335) + [(0.7, 0.48)]]), '-': (0.3, [[(0, 0.45), (0.3, 0.45)]]), "'": (0.06, [[(0.06, 1), (0, 0.76)]]),
    '.': (0.0, [[(0, 0.02), (0, 0.0)]]), '1': (0.2, [[(0, 0.8), (0.2, 1), (0.2, 0)]]), '9': (0.5, [arc(0.25, 0.72, 0.25, 0.28, 0, 360), [(0.5, 0.72), (0.34, 0)]]), '2': (0.52, [arc(0.25, 0.73, 0.25, 0.27, 160, -35) + [(0, 0), (0.52, 0)]])}
# bas de casse, hauteur d'x 0,62
MINUSCULES = {
    'a': (0.52, [arc(0.26, 0.31, 0.26, 0.31, 40, 330), [(0.5, 0.62), (0.5, 0)]]), 'b': (0.52, [[(0, 1), (0, 0)], arc(0.26, 0.31, 0.26, 0.31, 180, -180)]), 'c': (0.48, [arc(0.28, 0.31, 0.28, 0.31, 48, 312)]), 'd': (0.52, [arc(0.26, 0.31, 0.26, 0.31, 0, 360), [(0.52, 1), (0.52, 0)]]),
    'e': (0.54, [[(0.02, 0.33), (0.54, 0.33)] + arc(0.27, 0.31, 0.27, 0.31, 5, 315)]), 'f': (0.32, [arc(0.32, 0.8, 0.2, 0.2, 70, 180) + [(0.12, 0)], [(0, 0.6), (0.3, 0.6)]]), 'g': (0.52, [arc(0.26, 0.33, 0.26, 0.29, 0, 360), [(0.52, 0.62), (0.52, -0.1)] + arc(0.27, -0.1, 0.25, 0.2, 0, -150)]),
    'h': (0.46, [[(0, 1), (0, 0)], [(0, 0.36)] + arc(0.23, 0.39, 0.23, 0.23, 180, 0) + [(0.46, 0)]]), 'i': (0.0, [[(0, 0.62), (0, 0)], [(0, 0.86), (0, 0.84)]]), 'j': (0.1, [[(0.1, 0.62), (0.1, -0.12)] + arc(-0.04, -0.12, 0.14, 0.16, 0, -110), [(0.1, 0.86), (0.1, 0.84)]]), 'k': (0.44, [[(0, 1), (0, 0)], [(0.42, 0.62), (0, 0.24)], [(0.14, 0.36), (0.44, 0)]]),
    'l': (0.0, [[(0, 1), (0, 0)]]), 'm': (0.76, [[(0, 0.62), (0, 0)], [(0, 0.4)] + arc(0.19, 0.43, 0.19, 0.19, 180, 0) + [(0.38, 0)], [(0.38, 0.4)] + arc(0.57, 0.43, 0.19, 0.19, 180, 0) + [(0.76, 0)]]), 'n': (0.46, [[(0, 0.62), (0, 0)], [(0, 0.36)] + arc(0.23, 0.39, 0.23, 0.23, 180, 0) + [(0.46, 0)]]),
    'o': (0.56, [arc(0.28, 0.31, 0.28, 0.31, 0, 360)]), 'p': (0.52, [[(0, 0.62), (0, -0.3)], arc(0.26, 0.31, 0.26, 0.31, 180, -180)]), 'q': (0.52, [arc(0.26, 0.31, 0.26, 0.31, 0, 360), [(0.52, 0.62), (0.52, -0.3)]]), 'r': (0.3, [[(0, 0.62), (0, 0)], [(0, 0.36)] + arc(0.23, 0.38, 0.23, 0.24, 180, 65)]),
    's': (0.36, [arc(0.18, 0.46, 0.17, 0.16, 35, 260) + arc(0.18, 0.155, 0.18, 0.155, 80, -145)]), 't': (0.32, [[(0.12, 0.88), (0.12, 0.16)] + arc(0.27, 0.16, 0.15, 0.16, 180, 290), [(0, 0.62), (0.3, 0.62)]]), 'u': (0.46, [[(0, 0.62), (0, 0.23)] + arc(0.23, 0.23, 0.23, 0.23, 180, 360) + [(0.46, 0.62)], [(0.46, 0.62), (0.46, 0)]]),
    'v': (0.48, [[(0, 0.62), (0.24, 0), (0.48, 0.62)]]), 'w': (0.74, [[(0, 0.62), (0.19, 0), (0.37, 0.52), (0.55, 0), (0.74, 0.62)]]), 'x': (0.46, [[(0, 0.62), (0.46, 0)], [(0.46, 0.62), (0, 0)]]), 'y': (0.48, [[(0, 0.62), (0.25, 0.02)], [(0.48, 0.62), (0.16, -0.28)]]), 'z': (0.44, [[(0, 0.62), (0.42, 0.62), (0, 0), (0.44, 0)]])}
ACCENTS = {'é': ('e', 1), 'è': ('e', -1), 'ê': ('e', 0), 'â': ('a', 0), 'ô': ('o', 0), 'î': ('i', 0), 'É': ('E', 1), 'È': ('E', -1), 'Ê': ('E', 0), 'Ô': ('O', 0), 'Â': ('A', 0)}


def glyphe(c):
    if c not in ACCENTS: return MINUSCULES.get(c) or CAPITALES[c]
    b, s = ACCENTS[c]; w, Q = MINUSCULES.get(b) or CAPITALES[b]; z = 0.76 if b in MINUSCULES else 1.1; m = w / 2 + 0.02
    a = [(m - 0.13, z), (m, z + 0.13), (m + 0.13, z)] if s == 0 else [(m - 0.07 * s, z), (m + 0.07 * s, z + 0.15)]
    return w, [*(Q[:1] if b == 'i' else Q), a]


def large(texte, esp, e=0.0): return sum(glyphe(c)[0] + esp + e * 0.8 for c in texte) - esp - e * 0.8


def ecrire(d, x, y, h, texte, c, e=0.12, esp=0.3, genre='baton', pente=0.0):
    """`texte`, pied en y, capitales de h. `genre` : 'baton', trait égal ; 'plume', pleins et déliés avec empattements ; 'main', pleins et déliés sans empattement (à pencher par `pente`)."""
    for ch in texte:
        w, Q = glyphe(ch); P = lambda q: (x + (q[0] + pente * q[1]) * h, y - q[1] * h)
        for q in Q:
            for a, b in zip(q, q[1:]):
                l = math.dist(a, b) or 1.0; k = 1.0 if genre == 'baton' else 0.3 + 0.7 * min(1.0, max(0.0, abs(b[1] - a[1]) / l * (1.0 if (b[0] - a[0]) * (b[1] - a[1]) <= 0 or abs(b[0] - a[0]) < 0.2 * l else 0.42)) ** 1.3)
                g = max(1.0, e * k * h); d.line([P(a), P(b)], fill=c, width=round(g)); [d.ellipse([u - g / 2, v - g / 2, u + g / 2, v + g / 2], fill=c) for u, v in (P(a), P(b))]
            if genre == 'plume':
                for a, b in ((q[0], q[1]), (q[-1], q[-2])):
                    if abs(b[1] - a[1]) > 0.6 * math.dist(a, b) and (abs(a[1]) < 0.02 or abs(a[1] - 1) < 0.02 or abs(a[1] - 0.62) < 0.02): d.line([P((a[0] - e * 0.95, a[1])), P((a[0] + e * 0.95, a[1]))], fill=c, width=max(1, round(e * 0.32 * h)))
        x += (w + esp + e * 0.8) * h


# ------------------------------------------------------------------ emblèmes, tous à nous : (dessin, x et y du milieu, taille, couleur, fond)
def voilier(d, x, y, t, c, f):
    d.polygon([(x - t * 0.5, y + t * 0.2), (x + t * 0.5, y + t * 0.2), (x + t * 0.32, y + t * 0.42), (x - t * 0.34, y + t * 0.42)], fill=c); d.polygon([(x - 0.02 * t, y - t * 0.48), (x - 0.02 * t, y + t * 0.12), (x - t * 0.4, y + t * 0.12)], fill=c); d.polygon([(x + t * 0.06, y - t * 0.3), (x + t * 0.06, y + t * 0.12), (x + t * 0.36, y + t * 0.12)], fill=c)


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


NOIR, BLANC, CREME, OR, IVOIRE = (24, 22, 24), (246, 246, 242), (246, 234, 210), (214, 172, 92), (232, 226, 212)
# nom de carreau : (texte, fond, lettres, genre, graisse, écart, pente, part de la hauteur, largeur / hauteur, emblème, couleur de l'emblème, filet)
RUE = {
    'maximin': ("Maximin's", (196, 58, 40), OR, 'main', 0.15, 0.14, 0.3, 0.52, 5.2, None, None, None),
    'ladoree': ('LADORÉE', (176, 204, 182), (150, 112, 52), 'plume', 0.14, 0.3, 0.0, 0.42, 6.0, macaron, (150, 112, 52), (150, 112, 52)),
    'gucielli': ('GUCIELLI', (222, 212, 192), (92, 74, 48), 'plume', 0.15, 0.42, 0.0, 0.4, 6.4, None, None, None),
    'chaneuil': ('CHANEUIL', (18, 18, 20), BLANC, 'baton', 0.2, 0.26, 0.0, 0.42, 6.0, None, None, None),
    'rolvix': ('ROLVIX', (14, 74, 52), OR, 'plume', 0.15, 0.3, 0.0, 0.4, 5.6, cadran, OR, None),
    'laliane': ('LALIANE', (226, 220, 208), (128, 100, 62), 'plume', 0.12, 0.42, 0.0, 0.4, 6.0, None, None, None),
    'bernardiau': ('BERNARDIAU', (206, 188, 164), (112, 84, 48), 'plume', 0.13, 0.26, 0.0, 0.42, 7.0, None, None, None),
    'loraine': ('RALF LORAINE', (28, 32, 56), OR, 'plume', 0.13, 0.34, 0.0, 0.38, 8.0, None, None, None),
    'faucheval': ('FAUCHEVAL', (24, 20, 22), (232, 60, 128), 'baton', 0.13, 0.3, 0.0, 0.44, 6.6, None, None, (232, 60, 128)),
    'kaspienne': ('LA KASPIENNE', (44, 120, 118), OR, 'plume', 0.14, 0.24, 0.0, 0.42, 7.6, None, None, None),
    'truffier': ('MAISON TRUFFIER', (26, 22, 18), (222, 184, 104), 'plume', 0.14, 0.24, 0.0, 0.42, 8.6, None, None, (222, 184, 104)),
    'heptathlon': ('HEPTATHLON', (34, 70, 178), BLANC, 'baton', 0.24, 0.24, 0.14, 0.48, 7.4, javelot, BLANC, None),
    'etamine': ('Étamine', (20, 19, 21), (240, 236, 228), 'main', 0.13, 0.16, 0.22, 0.5, 5.0, None, None, None),
    'petitvoilier': ('PETIT VOILIER', (240, 240, 236), (40, 56, 96), 'baton', 0.16, 0.26, 0.0, 0.42, 8.0, voilier, (40, 56, 96), None),
    'artus': ('ARTUS', (150, 32, 34), CREME, 'plume', 0.15, 0.4, 0.0, 0.46, 5.0, None, None, None),
    'serenade': ('Sérénade', (22, 20, 22), (246, 240, 232), 'main', 0.14, 0.12, 0.26, 0.5, 5.0, None, None, None),
    'lainiers': ('COMPTOIR DES LAINIERS', (236, 232, 222), (48, 44, 42), 'plume', 0.13, 0.24, 0.0, 0.4, 10.0, None, None, None),
    'chaudron': ('LE CHAUDRON', (44, 48, 48), (240, 120, 44), 'baton', 0.15, 0.28, 0.0, 0.42, 7.2, None, None, None),
    'helmia': ('HELMIA', (206, 38, 40), BLANC, 'baton', 0.24, 0.2, 0.0, 0.52, 4.8, None, None, None),
    'fnoc': ('fnoc', (226, 164, 36), (40, 32, 26), 'baton', 0.2, 0.16, 0.0, 0.6, 3.0, None, None, None),
    'mandarine': ('Mandarine', (18, 18, 18), BLANC, 'baton', 0.17, 0.16, 0.0, 0.44, 6.0, quartier, (255, 122, 20), None),
    'crumb': ('Krispy Crumb', (240, 238, 230), (18, 100, 64), 'main', 0.18, 0.12, 0.2, 0.44, 6.4, beignet, (206, 48, 52), None),
    'lynx': ('le lynx volant', (244, 242, 236), (28, 26, 28), 'baton', 0.12, 0.18, 0.0, 0.46, 7.0, None, None, None),
    'starbrick': ('STARBRICK COFFEE', (22, 92, 66), BLANC, 'baton', 0.18, 0.22, 0.0, 0.4, 9.4, comete, BLANC, None),
    'marquis': ('BURGER MARQUIS', (74, 42, 30), (250, 236, 210), 'baton', 0.26, 0.2, 0.0, 0.46, 8.0, None, None, None),
    'monoprime': ('MONOPRIME', (238, 236, 230), (212, 34, 40), 'baton', 0.22, 0.2, 0.0, 0.52, 6.0, None, None, None),
    'nicodeme': ('NICODÈME', (112, 24, 34), (240, 196, 72), 'plume', 0.17, 0.28, 0.0, 0.44, 6.0, grappe, (240, 196, 72), None),
    'songes': ('LA COMPAGNIE DES SONGES', (28, 36, 110), BLANC, 'baton', 0.17, 0.22, 0.0, 0.4, 12.0, lune, (250, 204, 60), None),
    'renaudot': ('renaudot', (20, 20, 20), (250, 212, 40), 'baton', 0.2, 0.18, 0.0, 0.5, 5.2, None, None, None),
    'zahara': ('ZAHARA', (22, 22, 24), BLANC, 'plume', 0.16, 0.2, 0.0, 0.52, 4.4, None, None, None),
    'adelias': ('adelias', (18, 18, 20), BLANC, 'baton', 0.2, 0.16, 0.0, 0.46, 4.6, None, None, None),
    'arome': ('AROMA-SPHÈRE', (24, 30, 58), BLANC, 'baton', 0.14, 0.3, 0.0, 0.42, 7.6, None, None, None)}


def peindre(nom, h):
    """L'enseigne sur h texels de haut, large selon sa part ; le texte se réduit s'il déborde."""
    texte, fond, c, genre, e, esp, pente, part, prop, emb, ce, filet = RUE[nom]; H = h * SUR; W = round(h * prop / 4) * 4 * SUR; im = Image.new('RGB', (W, H), fond); d = ImageDraw.Draw(im)
    if filet: m = H * 0.09; d.rectangle([m, m, W - m, H - m], outline=filet, width=max(1, round(H * 0.025)))
    t = H * 0.62 if emb else 0.0; place = W * 0.9 - t * 1.35; k = min(H * part, place / large(texte, esp, e)); l = large(texte, esp, e) * k; x = (W - l - t * 1.35) / 2
    if emb: emb(d, x + t * 0.5, H / 2, t, ce, fond)
    ecrire(d, x + t * 1.35 - pente * k * 0.4, H / 2 + k * (0.31 if texte == texte.lower() and not set(texte) & set('bdfhklt') else 0.5), k, texte, c, e, esp, genre, pente)
    return im.resize((W // SUR, h), Image.LANCZOS)


def planche(h=56, col=3, larg=560):
    noms = list(RUE); n = -(-len(noms) // col); I = Image.new('RGB', (col * larg, n * (h + 22)), (120, 116, 110))
    for i, nom in enumerate(noms): im = peindre(nom, h); im = im if im.width <= larg - 16 else im.resize((larg - 16, round(h * (larg - 16) / im.width)), Image.LANCZOS); I.paste(im, (i % col * larg + (larg - im.width) // 2, i // col * (h + 22) + 11))
    return I


if __name__ == '__main__': planche().save(sys.argv[1])
