"""Morceaux du Cercle national des armées et de la caserne voisine (T554), rangés sous ceux des monuments dans la même image (`atlas_monuments.py`
les y colle) : notre dessin, aux proportions relevées sur photos (docs/details-augustin.md), aucun pixel de photo. Chaque morceau est un champ de
hauteur éclairé d'en haut à gauche. `TAILLES` : pixels et mètres de chacun ; la place est trouvée toute seule (`ranger`)."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFont

L, HAUT = 1024, 416
# nom : (pixels de large, de haut, mètres de large, de haut)
TAILLES = {'c-travee': (128, 300, 3.9, 9.3), 'c-porte': (112, 200, 3.1, 5.9), 'c-marin': (68, 160, 1.7, 4.0), 'c-soldat': (68, 160, 1.7, 4.0), 'c-cour': (96, 224, 3.6, 8.6), 'c-noble-a': (148, 168, 4.6, 5.2),
           'c-noble-b': (122, 168, 3.8, 5.2), 'c-arche': (148, 110, 4.6, 3.4), 'c-oculus': (122, 110, 3.8, 3.4), 'c-attique': (144, 152, 4.7, 4.9), 'c-paire': (136, 72, 4.2, 2.2), 'c-etage': (136, 96, 4.2, 3.0),
           'c-bas': (136, 98, 4.2, 3.0), 'c-cafe': (136, 88, 4.2, 3.0), 'c-nom': (376, 44, 13.4, 1.56), 'c-armes': (100, 108, 3.2, 3.4), 'c-cas-bas': (108, 124, 4.5, 5.2), 'c-cas-porte': (96, 110, 4.5, 5.2), 'c-cas-noble': (108, 108, 4.5, 4.5), 'c-cas-haut': (108, 92, 4.5, 3.8), 'c-trophee': (48, 88, 1.4, 2.6),
           'c-lucarne': (112, 64, 3.5, 2.0), 'c-simple': (56, 68, 1.7, 2.1), 'c-plafond': (56, 56, 1.8, 1.8), 'c-balustre': (72, 36, 2.2, 1.1), 'c-fut': (48, 64, 1.0, 1.4), 'c-store': (56, 44, 2.0, 1.6),
           'c-lambrequin': (72, 24, 1.8, 0.6), 'c-drapeau': (48, 28, 2.4, 1.4), 'c-fanal': (24, 40, 0.3, 0.8), 'c-enseigne': (128, 26, 2.4, 0.46), 'c-ardoise': (72, 48, 3.0, 2.0), 'c-boutique': (136, 88, 4.2, 3.6)}
PIERRE = np.array([234, 224, 204.0])
MENUISERIE, VERRE, RIDEAU = np.array([146, 146, 138.0]), np.array([66, 80, 94.0]), np.array([214, 210, 198.0])
FER, OR, ZINC = np.array([34, 38, 40.0]), np.array([226, 178, 70.0]), np.array([150, 156, 160.0])
BORDEAUX = np.array([122, 26, 36.0])


def ranger():
    """Le plus haut d'abord, chacun au plus bas de la ligne d'horizon qui le porte."""
    ciel, place = [0] * L, {}
    for n, (w, h, *_) in sorted(TAILLES.items(), key=lambda q: (-q[1][1], -q[1][0], q[0])):
        y, x = min((max(ciel[x:x + w]), x) for x in range(0, L - w + 1, 2)); ciel[x:x + w] = [y + h] * w; place[n] = (x, y, w, h)
    trop = max(ciel) - HAUT
    if trop > 0: raise SystemExit('atlas du Cercle : %d pixels de trop en hauteur' % trop)
    return place


def _champ(nom, graine, teinte=None):
    import atlas_monuments as AT
    return AT.Champ(nom, *TAILLES[nom][2:], graine, PIERRE if teinte is None else teinte)


def _fenetre(c, m, x0, x1, y0, y1, n=2, imposte=None, rideau=0.5):
    """Vitrage dans le masque `m` : verre sombre où se lit un peu de ciel, voilages clairs aux bords, montants et imposte de bois gris."""
    h = np.clip((c.y - y0) / (y1 - y0), 0, 1); c.met(m, -10); c.t[m] = (VERRE * (0.55 + 0.75 * h[..., None] ** 1.6))[m]; u = (c.x - x0) / (x1 - x0) * n; f = u % 1
    voile = m & ((f < 0.3 * rideau) | (f > 1 - 0.3 * rideau)); c.t[voile] = (RIDEAU * (0.62 + 0.14 * np.sin(c.x * 48))[..., None])[voile]
    bois = m & ((np.abs(u - np.round(u)) * (x1 - x0) / n < 0.055)); c.met(bois, -4, MENUISERIE)
    for y in ([imposte] if imposte else []): c.met(m & (np.abs(c.y - y) < 0.07), -2, MENUISERIE)
    c.t[m & (c.y > y1 - 0.22)] *= 0.55                                                   # l'ombre du linteau


def _garde(c, x0, x1, y0, y1):
    """Garde-corps de fer : lisses et barreaux."""
    m = (c.x > x0) & (c.x < x1) & (c.y > y0) & (c.y < y1); b = m & (((c.x / 0.12) % 1 < 0.3) | (c.y > y1 - 0.05) | (c.y < y0 + 0.05) | (np.abs(c.y - (y0 + y1) / 2) < 0.02)); c.met(b, -3, FER)


def _balustrade(c, x0, x1, y0, y1):
    """La balustrade à claire-voie du bâtiment : entrelacs carrés entre des dés, trous noirs."""
    h = y1 - y0; c.pan(x0, y0, x1, y1, 7); m = (c.y > y0 + 0.14 * h) & (c.y < y1 - 0.2 * h) & (c.x > x0 + 0.08) & (c.x < x1 - 0.08); p = 0.42; f = ((c.x - x0) / p) % 1; g = (c.y - y0 - 0.14 * h) / (0.66 * h)
    c.met(m & (np.abs(f - 0.5) < 0.27) & (np.abs(g - 0.5) < 0.42), -6, PIERRE * 0.26); c.met(m & (np.abs(f - 0.5) < 0.2) & (np.abs(g - 0.5) < 0.13), 6, PIERRE); c.met(m & (np.abs(f - 0.5) < 0.07), 5, PIERRE * 0.95); c.pan(x0, y1 - 0.2 * h, x1, y1, 11)


def _casque(c, x, y, r, base=6):
    """Casque à cimier et à visière."""
    c.boule(x * c.mx, y * c.mz, r * c.mx, base, r * 1.15 * c.mz); c.boudin((x * c.mx, (y + 0.2 * r) * c.mz), (x * c.mx, (y + 1.35 * r) * c.mz), 0.16 * r * c.mx, 0.24 * r * c.mx, base + r * 0.8 * c.mx); [c.boudin(((x + g * 0.95 * r) * c.mx, (y - 0.55 * r) * c.mz), (x * c.mx, (y - 0.12 * r) * c.mz), 0.13 * r * c.mx, 0.2 * r * c.mx, base + r * 0.7 * c.mx) for g in (-1, 1)]


def _bete(c, x, y, s, k=1.0, base=5):
    """Cheval ou lion couché de profil, tourné vers `s` : croupe, dos, encolure, tête."""
    B = lambda a, b, ra, rb, z=0: c.boudin(((x + s * a[0] * k) * c.mx, (y + a[1] * k) * c.mz), ((x + s * b[0] * k) * c.mx, (y + b[1] * k) * c.mz), ra * k * c.mx, rb * k * c.mx, base + z)
    B((-0.75, 0.3), (0.2, 0.36), 0.27, 0.24); B((0.2, 0.4), (0.55, 0.82), 0.22, 0.13, 2); B((0.55, 0.85), (0.86, 0.68), 0.13, 0.08, 4); B((0.2, 0.25), (0.75, 0.12), 0.1, 0.06, 3); B((-0.8, 0.2), (-0.3, 0.08), 0.13, 0.06, 3); B((-0.95, 0.35), (-1.3, 0.6), 0.07, 0.03)
    for q in range(5): B((0.12 + 0.09 * q, 0.5 + 0.1 * q), (0.0 + 0.09 * q, 0.62 + 0.1 * q), 0.07, 0.04, 6)


def _feston(c, x0, x1, y, creux, g=0.11, base=4):
    for k in range(18): t = k / 17; c.boule((x0 + (x1 - x0) * t) * c.mx, (y - creux * math.sin(math.pi * t)) * c.mz, g * (0.55 + 0.6 * math.sin(math.pi * t)) * c.mx, base + k % 3)


def _travee():
    """Entre deux grandes colonnes (z 7,5 à 16,8) : baie à imposte, chevaux et trophée, baie cintrée, mufle de lion et cornes, fenêtres jumelles."""
    c = _champ('c-travee', 61); w, m = 3.9, 1.95; c.assises(0.42, 1.2, ton=0.025); c.t *= 0.96
    c.pan(0.4, 0, 3.5, 3.2, 4); _fenetre(c, (np.abs(c.x - m) < 1.36) & (c.y < 3.05), m - 1.36, m + 1.36, 0, 3.05, 3, 2.15)
    c.pan(0.45, 3.2, 3.45, 4.42, -1, PIERRE * 0.9); c.pan(0.35, 3.12, 3.55, 3.26, 9); c.pan(0.35, 4.34, 3.55, 4.48, 9)
    for s in (-1, 1): _bete(c, m - s * 0.95, 3.36, s, 0.8)
    _casque(c, m, 3.85, 0.26, 8)
    a = c.arche(m, 1.5, 4.5, 5.75); c.met(a, 6, PIERRE * 1.02); c.met(c.arche(m, 1.38, 4.5, 5.75), 2); _fenetre(c, c.arche(m, 1.28, 4.5, 5.75), m - 1.28, m + 1.28, 4.5, 7.03, 4, None, 0.8); _garde(c, m - 1.28, m + 1.28, 4.5, 5.05)
    fr = (c.y > 5.75) & c.arche(m, 1.28, 4.5, 5.75) & ~c.arche(m, 1.1, 4.5, 5.72); c.met(fr, 0, RIDEAU * 0.95)                   # stores festonnés de la baie
    c.pan(0.25, 7.62, 3.65, 7.8, 12); _casque(c, m, 7.3, 0.24, 9)
    for s in (-1, 1):
        for k in range(22): t = k / 21; an = t * 5.2; rr = 0.3 * (1 - 0.72 * t); c.boule((m + s * (1.35 - rr * math.cos(an))) * c.mx, (7.15 + rr * math.sin(an)) * c.mz, 0.075 * c.mx, 7)
        c.boudin(((m + s * 0.3) * c.mx, 7.3 * c.mz), ((m + s * 1.1) * c.mx, 7.35 * c.mz), 6, 5, 6)
    c.pan(0.4, 7.8, 3.5, 9.25, 3)
    for x in (m - 0.72, m + 0.72): _fenetre(c, (np.abs(c.x - x) < 0.6) & (c.y > 7.86) & (c.y < 9.18), x - 0.6, x + 0.6, 7.86, 9.18, 2, None, 0.9); _garde(c, x - 0.6, x + 0.6, 7.86, 8.2)
    c.t *= (1 - 0.2 * np.clip((c.y - 8.4) / 0.9, 0, 1))[..., None]; return c.fin(ao=(5, 14), suie=0.12)


def _porte():
    """Porte de fer forgé (3,1 × 5,9 m) : éventail de rayons au monogramme doré, traverse, deux vantaux aux faisceaux et anneaux d'or."""
    c = _champ('c-porte', 62, FER * 1.25); m, ys = 1.55, 4.35; tout = c.arche(m, 1.55, 0, ys); c.met(~tout, 6, PIERRE); c.met(tout & ~c.arche(m, 1.43, 0, ys), 5, FER * 1.1); jour = c.arche(m, 1.38, 3.62, ys); c.met(jour, -8, np.array([24, 30, 38.0])); an = np.arctan2(c.y - 3.7, c.x - m); r = c.dist(m, 3.7)
    c.met(jour & (np.abs(((an / math.pi * 18) % 1) - 0.5) < 0.13) & (r > 0.55), 1, FER * 1.7); c.met(jour & (np.abs(r - 1.1) < 0.03), 2, FER * 1.8)
    for k in range(9): c.pan(0.28 + 0.29 * k, 3.62, 0.42 + 0.29 * k, 4.02, 3, FER * 2.1)
    # monogramme inventé : deux arcs et des hampes d'or
    r = c.dist(m, 4.62); c.met((np.abs(r - 0.36) < 0.05) & (np.abs(c.x - m) > 0.12), 8, OR); c.met((np.abs(r - 0.23) < 0.035), 8, OR); [c.pan(m + x - 0.035, 4.22, m + x + 0.035, 5.08, 9, OR) for x in (-0.13, 0.0, 0.13)]; c.pan(m - 0.3, 4.98, m + 0.3, 5.06, 9, OR)
    c.pan(0.05, 3.4, 3.05, 3.62, 9, FER * 1.35); c.pan(0.17, 0, 2.93, 3.4, 0, FER * 0.95)
    for x0 in (0.3, 1.6):
        c.pan(x0, 0.1, x0 + 1.2, 3.3, 3, FER * 1.3); c.pan(x0 + 0.1, 0.2, x0 + 1.1, 3.2, -3, FER * 0.7)
        for k in range(7): c.pan(x0 + 0.16 + 0.14 * k, 0.2, x0 + 0.19 + 0.14 * k, 3.2, 1, FER * 1.6)
        for q in (0.36, 0.84):
            for k in range(6): c.pan(x0 + q - 0.15, 0.5 + 0.3 * k, x0 + q + 0.15, 0.61 + 0.3 * k, 5, OR)
            c.pan(x0 + q - 0.035, 2.3, x0 + q + 0.035, 3.05, 6, OR); c.met(c.dist(x0 + q, 2.55) < 0.14, 7, OR); c.met(np.abs(c.dist(x0 + q, 0.34) - 0.07) < 0.03, 5, OR)
    for x in (0.1, 3.0): [c.met(np.abs(c.dist(x, 0.7 + 0.8 * k) - 0.05) < 0.025, 5, OR) for k in range(4)]
    return c.fin(ao=(4, 9), suie=0.08)


def _statue(nom, k):
    """De face, 4 m avec son socle : 0 le marin (béret, col, vareuse), 1 le soldat au manteau et au casque. Le fond est la pierre à l'ombre : la pièce est découpée sur son contour."""
    c = _champ(nom, 63 + k); c.t *= 0.62; e = c.mx; B = lambda a, b, ra, rb, z, p=0.0: c.boudin((a[0] * e, a[1] * c.mz), (b[0] * e, b[1] * c.mz), ra * e, rb * e, z, p, 0.5); m = 0.85
    if k:
        for s in (-1, 1): B((m + s * 0.3, 0.05), (m + s * 0.26, 2.7), 0.42, 0.34, 2, 0.55)                               # le manteau tombe jusqu'au socle
    for s in (-1, 1): B((m + s * 0.2, 0.1), (m + s * 0.17, 1.6), 0.15 if not k else 0.2, 0.2, 7, 0.2); B((m + s * 0.24, 0.08), (m + s * 0.24, 0.1), 0.17, 0.17, 9)
    B((m, 1.5), (m, 2.75), 0.32, 0.4, 9, 0.2); B((m - 0.42, 2.78), (m + 0.42, 2.78), 0.19, 0.19, 9)
    for s in (-1, 1): B((m + s * 0.5, 2.75), (m + s * 0.56, 2.05), 0.16, 0.14, 12); B((m + s * 0.56, 2.05), (m + s * (0.12 if k else 0.3), 1.72 + 0.2 * k), 0.14, 0.1, 16)
    B((m, 2.9), (m, 3.1), 0.13, 0.13, 10); c.boule(m * e, 3.3 * c.mz, 0.2 * e, 12, 0.25 * c.mz); c.pan(m - 0.12, 3.26, m + 0.12, 3.31, 12, PIERRE * 0.55); c.boule(m * e, 3.24 * c.mz, 0.04 * e, 22)
    if k: c.boule(m * e, 3.5 * c.mz, 0.27 * e, 14, 0.2 * c.mz); B((m, 3.45), (m + 0.02, 3.72), 0.07, 0.06, 20); B((m + 0.35, 0.3), (m + 0.3, 2.5), 0.05, 0.05, 20)
    else: B((m - 0.12, 3.55), (m + 0.14, 3.58), 0.2, 0.18, 14); [B((m, 2.35), (m + s * 0.24, 2.85), 0.07, 0.05, 18) for s in (-1, 1)]; [c.pan(m - 0.24, 1.9 + 0.17 * q, m + 0.24, 1.94 + 0.17 * q, 17) for q in range(2)]
    c.met(c.z > 1, None, PIERRE * 1.03); return c.fin(ao=(5, 14), suie=0.15)


def _noble(nom, large):
    """Premier étage (z 6,6 à 11,8) : balcon à claire-voie, haute baie à imposte ; `large` : bas-relief d'armes au-dessus, sinon baie étroite entre deux consoles."""
    c = _champ(nom, 66 + large); w = TAILLES[nom][2]; m = w / 2; c.assises(0.42, 1.25, ton=0.025); c.moulures(((0, 0.18, 9), (0.18, 0.95, 2)))
    l = 1.42 if large else 0.72; _balustrade(c, m - l - 0.05, m + l + 0.05, 0.18, 0.95); c.pan(0, 0.9, m - l - 0.05, 1.0, 6); c.pan(m + l + 0.05, 0.9, w, 1.0, 6); c.pan(m - l - 0.16, 0.96, m + l + 0.16, 4.2, 4); _fenetre(c, (np.abs(c.x - m) < l) & (c.y > 0.98) & (c.y < 4.1), m - l, m + l, 0.98, 4.1, 3 if large else 2, 3.05, 0.7)
    if large:
        c.pan(m - l - 0.1, 4.2, m + l + 0.1, 5.15, -1, PIERRE * 0.92); c.pan(m - l - 0.2, 4.12, m + l + 0.2, 4.24, 9)
        for q in range(9): a = 0.35 + 0.3 * q; c.boudin(((m - 1.2 + 0.1 * q) * c.mx, (4.4 + 0.05 * (q % 3)) * c.mz), ((m + 1.2 - 0.12 * q) * c.mx, (4.55 + 0.05 * q) * c.mz), 4, 3, 2 + q % 4)
        _casque(c, m + 0.35, 4.72, 0.2, 9); c.boule((m - 0.55) * c.mx, 4.72 * c.mz, 0.28 * c.mx, 5)
    else:
        for s in (-1, 1): x = m + s * (l + 0.2); [c.boudin(((x + s * 0.02 * k) * c.mx, (1.2 + 0.32 * k) * c.mz), ((x + s * 0.02 * k) * c.mx, (1.52 + 0.32 * k) * c.mz), (0.07 + 0.012 * k) * c.mx, (0.08 + 0.012 * k) * c.mx, 6) for k in range(9)]
        c.pan(m - l - 0.5, 4.1, m + l + 0.5, 4.32, 4, PIERRE * 0.7); [c.pan(m - l - 0.45 + 0.17 * k, 4.12, m - l - 0.36 + 0.17 * k, 4.32, 9) for k in range(int((2 * l + 0.9) / 0.17))]
    c.coulures(5.2, 8, 0.08); return c.fin(ao=(5, 14), suie=0.14)


def _arche():
    """Deuxième étage (z 11,8 à 15,2) : grande baie cintrée, garde-corps."""
    c = _champ('c-arche', 68); c.assises(0.42, 1.25, ton=0.025); m, ys = 2.3, 1.2; a = np.arctan2(c.y - ys, c.x - m); r = c.dist(m, ys); v = (r < 2.1) & (c.y > ys); c.t[v] *= (0.94 + 0.1 * c.r.rand(14)[np.clip((a / math.pi * 13).astype(int), 0, 13)])[v][:, None]; c.met(v & (np.abs(((a / math.pi * 13) % 1)) < 0.03) & (r > 1.55), -1)
    c.met(c.arche(m, 1.52, 0.05, ys), 4); _fenetre(c, c.arche(m, 1.42, 0.08, ys), m - 1.42, m + 1.42, 0.08, 2.62, 4, None, 0.7); _garde(c, m - 1.42, m + 1.42, 0.08, 0.7); return c.fin(ao=(5, 14), suie=0.12)


def _oculus():
    """Deuxième étage : œil rond, casque à draperies au-dessus."""
    c = _champ('c-oculus', 69); c.assises(0.42, 1.25, ton=0.025); m, y = 1.9, 1.2; e = np.hypot((c.x - m) / 0.92, (c.y - y) / 1.08); c.met(e < 1.16, 5); c.met(e < 1.05, 1); _fenetre(c, e < 0.95, m - 0.9, m + 0.9, 0.1, 2.3, 2, None, 0.6); _garde(c, m - 0.62, m + 0.62, 0.32, 0.72); c.z[(e > 1.05) & (c.z == -3)] = 1
    _casque(c, m, 2.75, 0.2, 8); [_feston(c, m + s * 0.25, m + s * 1.15, 2.95, 0.22, 0.12) for s in (-1, 1)]; [c.boudin(((m + s * 1.12) * c.mx, 2.95 * c.mz), ((m + s * 1.2) * c.mx, 2.45 * c.mz), 6, 3, 4, 0.4) for s in (-1, 1)]; return c.fin(ao=(5, 14), suie=0.12)


def _paire():
    """Troisième étage (z 15,2 à 17,4) : deux fenêtres jumelles sous la grande corniche."""
    c = _champ('c-paire', 70); c.assises(0.42, 1.2, ton=0.025); c.pan(0.75, 0.25, 3.45, 2.1, 3)
    for x in (1.45, 2.75): _fenetre(c, (np.abs(c.x - x) < 0.56) & (c.y > 0.32) & (c.y < 2.0), x - 0.56, x + 0.56, 0.32, 2.0, 2, None, 0.9); _garde(c, x - 0.56, x + 0.56, 0.32, 0.7)
    c.t *= (1 - 0.3 * np.clip((c.y - 1.5) / 0.7, 0, 1))[..., None]; return c.fin(ao=(5, 12), suie=0.14)


def _etage():
    """Étages en retrait (3 m) : balustrade à claire-voie devant deux fenêtres jumelles."""
    c = _champ('c-etage', 71); c.assises(0.42, 1.2, ton=0.025)
    for x in (1.4, 2.8): c.pan(x - 0.68, 0.9, x + 0.68, 2.62, 3); _fenetre(c, (np.abs(c.x - x) < 0.6) & (c.y > 0.8) & (c.y < 2.5), x - 0.6, x + 0.6, 0.5, 2.5, 2, None, 0.8)
    c.pan(0, 2.72, 4.2, 3.0, 5); c.moulures(((0, 0.16, 12),)); _balustrade(c, 0.45, 3.75, 0.12, 0.95); [c.pan(a, 0.1, b, 1.02, 13) for a, b in ((0, 0.45), (3.75, 4.2))]; return c.fin(ao=(5, 12), suie=0.16)


def _bas():
    """Entresol (z 3,6 à 6,6) : baie en plein cintre, mufle à la clé, guirlande de laurier sous le balcon."""
    c = _champ('c-bas', 72); c.assises(0.42, 1.25, ton=0.03); m, ys = 2.1, 0.85; c.met(c.arche(m, 1.42, 0, ys), 3); _fenetre(c, c.arche(m, 1.3, 0.05, ys), m - 1.3, m + 1.3, 0.05, 2.15, 4, None, 0.5); _garde(c, m - 1.3, m + 1.3, 0.05, 0.55)
    c.pan(0, 2.86, 4.2, 3.0, 9); c.pan(m - 0.42, 2.2, m + 0.42, 2.86, 5); _casque(c, m, 2.5, 0.2, 9); [c.boudin(((m + s * 0.25) * c.mx, 2.75 * c.mz), ((m + s * 0.45) * c.mx, 2.3 * c.mz), 7, 5, 7, 0.4) for s in (-1, 1)]
    _feston(c, -0.1, 1.55, 2.78, 0.24); _feston(c, 2.65, 4.3, 2.78, 0.24); return c.fin(ao=(5, 14), suie=0.16)


def _cafe():
    """Devanture de brasserie sous les stores : boiseries bordeaux, vitres où brille la salle."""
    c = _champ('c-cafe', 73, BORDEAUX * 0.62); c.pan(0, 0, 4.2, 0.55, 5); f = (c.x / 1.05) % 1; v = (c.y > 0.55) & (c.y < 2.75) & (np.abs(f - 0.5) < 0.43); g = np.exp(-((c.y - 1.9) / 0.7) ** 2) * (0.35 + 0.65 * np.abs(np.sin(c.x * 2.1))); c.met(v, -5); c.t[v] = (np.array([34, 28, 26.0]) + g[..., None] * np.array([66, 40, 18.0]))[v]
    for k in range(8): x = 0.3 + 0.52 * k; c.met(v & (np.hypot(c.x - x, (c.y - 2.3)) < 0.07), -5, np.array([255, 214, 150.0])); c.met(v & (c.dist(x, 1.0) < 0.17) & (c.y < 1.1), -5, np.array([22, 18, 18.0]))
    c.met(np.abs(c.y - 2.2) < 0.03, 0, BORDEAUX * 0.7); return c.fin(ao=(4,), suie=0.1, force=0.6)


def _boutique():
    """Rez-de-chaussée de pierre (4,2 × 3,6 m) : large porte vitrée grise entre deux piles."""
    c = _champ('c-boutique', 91); c.assises(0.42, 1.25, ton=0.03); c.pan(0, 0, 4.2, 0.6, 5); c.pan(0.62, 0, 3.58, 3.3, 3); m = (c.x > 0.75) & (c.x < 3.45) & (c.y > 0.05) & (c.y < 3.15); _fenetre(c, m, 0.75, 3.45, 0.05, 3.15, 4, 2.3, 0.0); c.t[m] *= 0.72; c.pan(0, 3.32, 4.2, 3.6, 8); return c.fin(ao=(5, 14), suie=0.2)


def _fanal():
    """Un pan de lanterne : verre dépoli dans une cage de fer."""
    c = _champ('c-fanal', 93, np.array([176, 190, 192.0])); c.t *= (0.75 + 0.4 * c.y / 0.8)[..., None]; c.met((c.x < 0.035) | (c.x > 0.265) | (c.y < 0.05) | (c.y > 0.74) | (np.abs(c.y - 0.55) < 0.015), 3, FER); return c.fin(ao=(3,), suie=0.05)


def _ardoise():
    """Ardoise bleu sombre, rangs de 20 cm."""
    c = _champ('c-ardoise', 92, np.array([88, 94, 104.0])); j = (c.y / 0.2).astype(int); i = ((c.x + 0.12 * (j % 2)) / 0.25).astype(int); c.t *= (0.88 + 0.22 * c.r.rand(16, 20)[j % 16, i % 20])[..., None]; c.z = -((c.y / 0.2) % 1) * 1.6; return c.fin(ao=(3,), suie=0.15)


def _enseigne():
    """Bandeau des stores : le métier, sans nom (enseignes.md : petits commerces indépendants)."""
    c = _champ('c-enseigne', 94, BORDEAUX * 0.7); im = Image.new('L', (c.l, c.h)); f = ImageFont.load_default(size=200); d = ImageDraw.Draw(im); b = d.textbbox((0, 0), 'BRASSERIE', font=f); t = Image.new('L', (b[2] - b[0], b[3] - b[1])); ImageDraw.Draw(t).text((-b[0], -b[1]), 'BRASSERIE', font=f, fill=255)
    t = t.resize((int(1.9 * c.mx), int(0.24 * c.mz)), Image.LANCZOS); im.paste(t, (int(0.25 * c.mx), int(0.11 * c.mz))); c.met(np.asarray(im) > 110, 2, np.array([240, 226, 196.0])); return c.fin(ao=(3,), suie=0.05, force=0.5)


def _nom():
    """L'inscription du fronton, en lettres d'or sur la pierre : un nom d'édifice public (notables.md)."""
    import atlas_monuments as AT
    c = _champ('c-nom', 74); c.assises(0.52, 1.6, ton=0.02); im = Image.new('L', (c.l, c.h)); d = ImageDraw.Draw(im)
    for texte, y, h, large in (('CERCLE  NATIONAL', 0.94, 0.5, 6.4), ('DES  ARMEES  DE  TERRE  DE  MER  ET  DE  L\'AIR', 0.12, 0.42, 13.0)):
        f = ImageFont.load_default(size=200); b = d.textbbox((0, 0), texte, font=f, stroke_width=4); t = Image.new('L', (b[2] - b[0], b[3] - b[1])); ImageDraw.Draw(t).text((-b[0], -b[1]), texte, font=f, fill=255, stroke_width=4)
        t = t.resize((int(large * c.mx), int(h * c.mz)), Image.LANCZOS); im.paste(t, (int(c.l / 2 - t.width / 2), int(c.h - (y + h) * c.mz)))
    c.met(np.asarray(im) > 110, 4, OR * np.array([1.05, 1.06, 0.95])); return c.fin(ao=(3,), suie=0.08, force=0.8)


def _attique():
    """Attique de l'avant-corps (z 20,4 à 25,3) : rinceaux et médaillon, balustrade, fenêtres jumelles, corniche."""
    c = _champ('c-attique', 75); m = 2.35; c.assises(0.42, 1.2, ton=0.025); c.pan(0.55, 0.15, 4.15, 1.05, -2, PIERRE * 0.86); c.boule(m * c.mx, 0.6 * c.mz, 0.3 * c.mx, 6)
    for s in (-1, 1): [c.boudin(((m + s * (0.35 + 0.12 * k)) * c.mx, (0.35 + 0.02 * k) * c.mz), ((m + s * (0.6 + 0.12 * k)) * c.mx, (0.85 - 0.03 * k) * c.mz), 6, 4, 2 + k % 3) for k in range(10)]
    c.pan(0.4, 1.05, 4.3, 1.2, 10); _balustrade(c, 0.55, 4.15, 1.2, 2.0)
    for x in (m - 0.85, m + 0.85): c.pan(x - 0.76, 2.0, x + 0.76, 3.2, 3); _fenetre(c, (np.abs(c.x - x) < 0.67) & (c.y > 2.0) & (c.y < 3.08), x - 0.67, x + 0.67, 1.6, 3.08, 2, None, 0.8)
    c.moulures(((3.35, 3.55, 6), (4.55, 4.9, 9))); return c.fin(ao=(5, 14), suie=0.16)


def _drape(c, m, y0, y1, l0, l1, z=6):
    """Drapeaux tombants derrière un trophée : panneau à plis de demi-largeur `l0` en bas, `l1` en haut, bas en festons."""
    t = np.clip((c.y - y0) / (y1 - y0), 0, 1); d = np.abs(c.x - m); q = (c.y > y0 + 0.12 * np.abs(np.sin(d * 9))) & (c.y < y1) & (d < l0 + (l1 - l0) * t)
    c.z[q] = (z + 0.45 * z * np.sin(d * 26 + 3 * t))[q]


def _cuirasse(c, m, y0, y1, l, z=8):
    """Cuirasse vide : épaules larges, taille serrée, lambrequins en bas, encolure creuse ; `l` sa demi-largeur."""
    t = (c.y - y0) / (y1 - y0); d = np.abs(c.x - m); w = l * np.interp(t, [0, 0.24, 0.32, 0.62, 0.84, 1], [0.86, 0.74, 0.64, 0.82, 1, 0.55]); q = (t > 0) & (t < 1) & (d < w); b = np.sqrt(np.clip(1 - (d / w) ** 2, 0, 1))
    k = z + z * b + 0.3 * z * np.exp(-((d / l - 0.36) / 0.24) ** 2 - ((t - 0.7) / 0.13) ** 2); k = np.where(t < 0.28, z * (0.75 + 0.55 * np.abs(np.sin((c.x - m) / l * 8))), k); k = np.where(np.abs(t - 0.3) < 0.025, z * 2.2, k)
    c.z[q] = k[q]; c.z[(d / (0.34 * l)) ** 2 + ((t - 1) / 0.14) ** 2 < 1] = z * 0.5


def _armes():
    """Trophée d'angle du soubassement (3,2 × 3,4 m), en faible relief : cuirasse, casque, hampes, drapeaux."""
    c = _champ('c-armes', 76); c.assises(0.42, 1.25, ton=0.025); X, Y = c.mx, c.mz; m = 1.6; _drape(c, m, 0.7, 2.35, 0.95, 0.75)
    for g in (-1, 1): [c.boudin(((m + g * 0.2) * X, 1.5 * Y), ((m + g * (0.7 + 0.35 * k)) * X, (3.05 - 0.4 * k) * Y), 3, 3, 3) for k in range(2)]
    _cuirasse(c, m, 0.95, 2.3, 0.5, 7); _casque(c, m, 2.5, 0.24, 7); return c.fin(ao=(6, 16), suie=0.1, force=0.55)


def _trophee():
    """Cuirasse et casque sur des drapeaux, entre deux fenêtres (1,4 × 2,6 m)."""
    c = _champ('c-trophee', 77); _drape(c, 0.7, 0.12, 2.35, 0.62, 0.64); _cuirasse(c, 0.7, 0.45, 1.8, 0.5); _casque(c, 0.7, 2.02, 0.24, 9); return c.fin(ao=(5, 12), suie=0.12, force=0.75)


def _lucarne(nom, n):
    """Lucarne de zinc à `n` baies cintrées ; le haut du morceau est de l'ardoise, la pièce suit ses arcs."""
    c = _champ(nom, 78 + n, ZINC * 0.62); w, h = TAILLES[nom][2:]; ys = h - 0.85
    for k in range(n):
        x = w / 2 + (k - (n - 1) / 2) * 1.62; r = 0.84; c.met(c.arche(x, r, 0, ys), 8, ZINC * 1.08); c.met(c.arche(x, r - 0.16, 0, ys), 3, ZINC * 0.8); c.met(c.arche(x, r - 0.24, 0, ys), 6, PIERRE * 0.96); _fenetre(c, c.arche(x, r - 0.34, 0.12, ys), x - r + 0.34, x + r - 0.34, 0.12, ys + r - 0.34, 2, None, 0.7)
    c.pan(0, 0, w, 0.12, 11, ZINC); return c.fin(ao=(4, 10), suie=0.15)


def _cour():
    """Travée ordinaire sur la rue (z 6,6 à 15,2) : trois étages de deux fenêtres étroites à garde-corps."""
    c = _champ('c-cour', 81); c.assises(0.42, 1.25, ton=0.03); c.moulures(((0, 0.2, 8),))
    for y, h in ((0.5, 2.5), (3.75, 1.95), (6.4, 1.8)):
        for x in (1.0, 2.6): c.pan(x - 0.62, y - 0.05, x + 0.62, y + h + 0.12, 3); _fenetre(c, (np.abs(c.x - x) < 0.5) & (c.y > y) & (c.y < y + h), x - 0.5, x + 0.5, y, y + h, 2, None, 0.8); _garde(c, x - 0.5, x + 0.5, y, y + 0.5); c.pan(x - 0.7, y - 0.2, x + 0.7, y - 0.05, 9)
    return c.fin(ao=(5, 12), suie=0.2)


def _caserne(nom):
    """Travée de 4,5 m de la caserne de la Pépinière. `c-cas-bas` : refends et baie en arc surbaissé à clé ; `c-cas-porte` : grande porte sombre
    du pavillon ; `c-cas-noble` : bandeau, fenêtre à petits bois sous sa corniche ; `c-cas-haut` : fenêtre simple."""
    c = _champ(nom, 82, PIERRE * np.array([1.0, 0.985, 0.95])); m = 2.25; h = TAILLES[nom][3]; d = np.abs(c.x - m); arc = lambda l, y0, ys: (d < l) & (c.y > y0) & (c.y < ys + 0.2 * l * (1 - (d / l) ** 2))
    if nom in ('c-cas-bas', 'c-cas-porte'):
        l, ys, y0 = (0.72, 3.45, 1.05) if nom == 'c-cas-bas' else (1.5, 3.7, 0.0); c.pan(0, 0, 4.5, 0.5, 4)
        for k in range(1, 10): c.pan(0, 0.5 + 0.45 * k - 0.03, 4.5, 0.5 + 0.45 * k + 0.03, -5)
        c.met(arc(l + 0.32, y0 - 0.12, ys + 0.3), 4); [c.boudin((m * c.mx, (ys + 0.2 * l) * c.mz), ((m + g * 0.3) * c.mx, (ys + 0.95) * c.mz), 3, 3, 3, 0, 0.5, 0.3) for g in (-1, 0, 1)]; c.pan(m - 0.17, ys + 0.12 * l, m + 0.17, ys + 0.95, 9)
        if nom == 'c-cas-bas': _fenetre(c, arc(l, y0, ys), m - l, m + l, y0, ys + 0.14, 2, 2.75, 0.3); c.pan(m - 0.9, 0.9, m + 0.9, y0, 8)
        else: c.met(arc(l, 0, ys), -12, np.array([26, 30, 38.0])); [c.pan(m + a - 0.03, 0.05, m + a + 0.03, 3.6, -7, np.array([44, 49, 58.0])) for a in (-1.44, -0.72, 0, 0.72, 1.44)]; c.pan(m - 1.5, 2.75, m + 1.5, 2.9, -6, np.array([44, 49, 58.0]))
        c.moulures(((h - 0.36, h - 0.24, 5), (h - 0.24, h, 11)))
    else:
        c.assises(0.55, 1.7, ton=0.02); haut = nom == 'c-cas-haut'; y0, y1 = (0.95, 3.4) if haut else (0.4, 3.15); c.pan(m - 0.86, y0 - 0.02, m + 0.86, y1 + 0.24, 5); c.pan(m - 0.95, y0 - 0.16, m + 0.95, y0, 8)
        if not haut: c.pan(m - 0.95, y1 + 0.24, m + 0.95, y1 + 0.48, 3); c.pan(m - 1.12, y1 + 0.48, m + 1.12, y1 + 0.7, 14)
        _fenetre(c, (d < 0.62) & (c.y > y0) & (c.y < y1), m - 0.62, m + 0.62, y0, y1, 2, y1 - 0.75, 0.35); q = (d < 0.62) & (c.y > y0) & (c.y < y1 - 0.8) & (np.abs((c.y - y0) % 0.62) < 0.05); c.met(q, -5, MENUISERIE * 0.9); _garde(c, m - 0.66, m + 0.66, y0, y0 + 0.42)
    return c.fin(ao=(4, 10), suie=0.08)


def _plafond():
    c = _champ('c-plafond', 83, PIERRE * 0.6); [c.pan(a, a, 1.8 - a, 1.8 - a, z) for a, z in ((0.12, -5), (0.34, -1), (0.46, -8), (0.66, -3))]; c.boule(0.9 * c.mx, 0.9 * c.mz, 0.16 * c.mx, 2); return c.fin(ao=(4, 9), suie=0.12)


def _balustre():
    c = _champ('c-balustre', 84); _balustrade(c, 0, 2.2, 0, 1.1); return c.fin(ao=(4, 10), suie=0.16)


def _fut():
    """Fût cannelé, la face éclairée au milieu."""
    c = _champ('c-fut', 85); f = (c.x * 10) % 1; d = np.abs(f - 0.5); c.z = np.where(d < 0.36, -6 * np.sqrt(np.maximum(0, 1 - (d / 0.36) ** 2)), 0.0); return c.fin(ao=(4,), suie=0.12)


def _store():
    """Toile bordeaux tendue, plus claire en haut."""
    c = _champ('c-store', 86, BORDEAUX * 1.15); c.t *= (0.8 + 0.3 * c.y / 1.6)[..., None]; c.met(np.abs((c.x / 1.0) % 1 - 0.5) < 0.012, -1); return c.fin(ao=(4,), suie=0.12, force=0.5)


def _lambrequin():
    """Bas de la toile : languettes blanches festonnées sous un galon bordeaux."""
    c = _champ('c-lambrequin', 87, BORDEAUX * 0.45); f = (c.x / 0.2) % 1; c.met((c.y > 0.18 + 0.25 * np.abs(f - 0.5) ** 2) & (f > 0.1), 2, np.array([232, 226, 216.0])); c.pan(0, 0.42, 2, 0.6, 3, BORDEAUX * 1.1); return c.fin(ao=(4,), suie=0.1, force=0.5)


def _drapeau():
    c = _champ('c-drapeau', 88); [c.pan(0.8 * k, 0, 0.8 * k + 0.8, 2, 0, np.array(q, float)) for k, q in enumerate(((36, 62, 140), (240, 240, 238), (206, 38, 48)))]; c.z = 5 * np.sin(c.x * 4.2 + c.y * 0.8); return c.fin(ao=(5,), suie=0.05, force=0.7)


def coller(im, y0):
    """Dessine tous les morceaux dans l'image `im`, sous la ligne `y0`."""
    fab = {'c-travee': _travee, 'c-porte': _porte, 'c-marin': lambda: _statue('c-marin', 0), 'c-soldat': lambda: _statue('c-soldat', 1), 'c-cour': _cour, 'c-noble-a': lambda: _noble('c-noble-a', 1), 'c-noble-b': lambda: _noble('c-noble-b', 0), 'c-arche': _arche, 'c-oculus': _oculus,
           'c-attique': _attique, 'c-paire': _paire, 'c-etage': _etage, 'c-bas': _bas, 'c-cafe': _cafe, 'c-nom': _nom, 'c-armes': _armes, **{n: lambda n=n: _caserne(n) for n in ('c-cas-bas', 'c-cas-porte', 'c-cas-noble', 'c-cas-haut')}, 'c-trophee': _trophee, 'c-lucarne': lambda: _lucarne('c-lucarne', 2), 'c-simple': lambda: _lucarne('c-simple', 1),
           'c-plafond': _plafond, 'c-balustre': _balustre, 'c-fut': _fut, 'c-store': _store, 'c-lambrequin': _lambrequin, 'c-drapeau': _drapeau, 'c-ardoise': _ardoise, 'c-fanal': _fanal, 'c-enseigne': _enseigne, 'c-boutique': _boutique}
    for n, (x, y, w, h) in ranger().items(): i = fab[n](); assert i.size == (w, h), n; im.paste(i, (x, y + y0))
