"""T823, étape 3 : morceaux peints de l'église Saint-Germain-l'Auxerrois, du beffroi et de l'ancienne mairie du 1er, en champs de hauteur comme ceux de la
Colonnade (`colonnade_pierre.py`). Vocabulaire du gothique flamboyant et de la Renaissance, rien d'une photo : les figures sont des silhouettes drapées
inventées [S]. Le verre est au fond d'une vraie baie (`colonnade_eglise.py`) : ces morceaux n'ont pas à peindre l'épaisseur du mur."""
import math

import numpy as np

import atlas_monuments as AM
import colonnade_pierre as CP

EGLISE, MAIRIE, BEFFROI = np.array([206, 192, 164.0]), np.array([232, 214, 176.0]), np.array([222, 206, 174.0])
NUIT, PLOMB, CHENE, OR, AZUR = np.array([46, 50, 60.0]), np.array([34, 33, 34.0]), np.array([104, 74, 50.0]), np.array([206, 160, 72.0]), np.array([60, 82, 134.0])
PIECES = {'verr': (2.6, 5.2, 32), 'abat': (1.7, 8.2, 26), 'lanc': (1.7, 3.4, 34), 'rose-e': (5.2, 5.2, 28), 'rose-m': (4.0, 4.0, 30), 'cadran': (2.2, 2.2, 34), 'niche': (0.95, 4.6, 40),
          'porche-c': (4.6, 8.0, 28), 'porche-l': (2.6, 6.2, 28), 'voute': (4.0, 4.0, 28), 'pil-m': (0.95, 10.2, 25), 'fri-m': (6.0, 1.0, 38), 'tymp-m': (3.0, 1.1, 40), 'bal-g': (6.0, 1.4, 40),
          'bal-r': (6.0, 1.3, 36), 'bal-t': (3.2, 2.0, 32), 'vous': (3.0, 0.6, 46), 'ebras': (3.0, 0.8, 34), 'arc-m': (3.0, 0.5, 44), 'pina': (0.7, 3.2, 36), 'fond-m': (4.0, 10.0, 22)}


def champ(nom, teinte):
    return CP.Champ(nom, 700 + sum(ord(q) for q in nom), teinte, PIECES[nom])


def ogive(c, x, r, y0, ys, f, e=0.0):
    """Masque d'une baie en arc brisé : milieu, demi-largeur, seuil, naissance, flèche ; `e` l'élargit d'autant tout autour."""
    R = (r * r + f * f) / (2 * r); a = R - r
    return (c.y >= y0) & np.where(c.y < ys, np.abs(c.x - x) < r + e, (np.hypot(c.x - x - a, c.y - ys) < R + e) & (np.hypot(c.x - x + a, c.y - ys) < R + e))


def vitre(c, m, px=0.2, py=0.42, teinte=NUIT, bord=0.012):
    c.verre(m, px, py, bord, teinte, PLOMB)


def rond_verre(c, x, y, r): vitre(c, c.dist(x, y) < r, 0.24, 0.24)


def arc(c, x, y, r, a0, a1, e, z=5, n=9):
    P = [(x + r * math.cos(a0 + (a1 - a0) * i / n), y + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]; c.cable(P, e, z)


def verr():
    """Deux lancettes sous un soufflet, pour toutes les grandes baies du gothique."""
    c = champ('verr', EGLISE); c.z[:] = 4
    for x in (0.68, 1.92): vitre(c, ogive(c, x, 0.52, 0.0, 2.9, 0.95)); c.met(ogive(c, x, 0.52, 0.0, 2.9, 0.95, 0.07) & ~ogive(c, x, 0.52, 0.0, 2.9, 0.95), 6)
    rond_verre(c, 1.3, 4.15, 0.5); c.met((c.dist(1.3, 4.15) < 0.58) & (c.dist(1.3, 4.15) >= 0.5), 6)
    for s in (-1, 1): vitre(c, ((c.x - 1.3 - s * 0.62) / 0.16) ** 2 + ((c.y - 3.75) / 0.34) ** 2 < 1, 0.2, 0.2)
    for i in range(4): a = math.pi / 4 + i * math.pi / 2; arc(c, 1.3 + 0.26 * math.cos(a), 4.15 + 0.26 * math.sin(a), 0.23, a - 2.2, a + 2.2, 0.03, 4)
    c.usure(0.10); return c.rendu(ao=(3, 7))


def abat():
    """Haute baie du beffroi : un meneau, des lames de pierre, un trèfle."""
    c = champ('abat', BEFFROI); c.z[:] = 5; m = ogive(c, 0.45, 0.33, 0.1, 6.5, 0.6) | ogive(c, 1.25, 0.33, 0.1, 6.5, 0.6); c.met(m, -5, CP.NOIR)
    u = (c.y / 0.42) % 1; c.met(m & (u < 0.34), 1, BEFFROI * 0.72); c.met(m & (u >= 0.34) & (u < 0.42), 0, BEFFROI * 0.95)
    c.met(c.dist(0.85, 7.45) < 0.36, -4, CP.NOIR)
    for i in range(3): a = math.pi / 2 + i * 2 * math.pi / 3; arc(c, 0.85 + 0.17 * math.cos(a), 7.45 + 0.17 * math.sin(a), 0.16, a - 2.1, a + 2.1, 0.03, 4)
    c.pan(0.8, 0, 0.9, 6.7, 8); c.usure(0.12); return c.rendu(ao=(3, 7))


def lanc():
    c = champ('lanc', BEFFROI); c.z[:] = 4
    for x in (0.31, 0.85, 1.39): f = 0.75 if x == 0.85 else 0.45; vitre(c, ogive(c, x, 0.2, 0.0, 2.35, f), 0.14, 0.4)
    for x in (0.58, 1.12): c.pan(x - 0.05, 0, x + 0.05, 2.7, 7)
    c.usure(0.10); return c.rendu(ao=(3, 6))


def rose_e():
    """Rose flamboyante : douze mouchettes tournantes autour d'un œil."""
    c = champ('rose-e', EGLISE); m = 2.6; d = c.dist(m, m); c.z[:] = 3; vitre(c, d < 2.5, 0.26, 0.26, NUIT * 1.05); c.met((d >= 2.42) & (d < 2.6), 7)
    for i in range(12):
        a = i * math.pi / 6; P = [(m + r * math.cos(a + t), m + r * math.sin(a + t)) for r, t in ((0.55, 0.0), (0.95, 0.14), (1.4, 0.16), (1.85, 0.04), (2.2, -0.16), (2.5, -0.26))]; c.cable(P, 0.055, 6)
        b = a + 0.12; arc(c, m + 2.02 * math.cos(b), m + 2.02 * math.sin(b), 0.36, b - 1.7, b + 1.7, 0.04, 5); arc(c, m + 1.2 * math.cos(b + 0.13), m + 1.2 * math.sin(b + 0.13), 0.22, b - 1.4, b + 1.4, 0.035, 5)
    c.met((d < 0.62) & (d > 0.48), 7); c.t[c.z > 3.2] = EGLISE; [arc(c, m + 0.24 * math.cos(q), m + 0.24 * math.sin(q), 0.2, q - 2, q + 2, 0.035, 5) for q in (0.8, 2.37, 3.94, 5.51)]; c.usure(0.10); return c.rendu(ao=(3, 7))


def rose_m():
    """Rose de la mairie : seize colonnettes en rayons, arcs ronds, plus sage que sa voisine."""
    c = champ('rose-m', MAIRIE); m = 2.0; d = c.dist(m, m); c.z[:] = 3; vitre(c, d < 1.9, 0.24, 0.24, NUIT * 1.1); c.met((d >= 1.84) & (d < 2.0), 7)
    for i in range(16):
        a = i * math.pi / 8; c.cable([(m + 0.5 * math.cos(a), m + 0.5 * math.sin(a)), (m + 1.42 * math.cos(a), m + 1.42 * math.sin(a))], 0.05, 6); b = a + math.pi / 16
        arc(c, m + 1.42 * math.cos(b), m + 1.42 * math.sin(b), 0.28, b - 1.6, b + 1.6, 0.05, 6)
    c.met((d < 0.55) & (d > 0.4), 7); c.t[c.z > 3.2] = MAIRIE; [c.bosse(m + 0.22 * math.cos(q), m + 0.22 * math.sin(q), 0.13, 0.13, 5) for q in np.arange(6) * math.pi / 3]; c.usure(0.10); return c.rendu(ao=(3, 7))


def cadran():
    c = champ('cadran', BEFFROI); m = 1.1; d = c.dist(m, m); c.met(d < 1.05, 6); c.met(d < 0.9, 1, AZUR); c.met((d < 0.88) & (d > 0.8), 3, OR); c.met(d < 0.5, 1, AZUR * 0.8)
    for i in range(12): a = i * math.pi / 6; k = 0.07 if i % 3 else 0.1; c.met(c.dist(m + 0.66 * math.sin(a), m + 0.66 * math.cos(a)) < k, 3, OR)
    for a, l, e in ((math.radians(150), 0.46, 0.05), (0.0, 0.7, 0.035)):
        P = np.stack([c.x - m, c.y - m]); s = P[0] * math.sin(a) + P[1] * math.cos(a); t = np.abs(P[0] * math.cos(a) - P[1] * math.sin(a)); c.met((s > -0.12) & (s < l) & (t < e * (1.15 - s / l * 0.6)), 5, OR * 1.1)
    c.usure(0.06); return c.rendu(ao=(3,))


def niche():
    """Une figure drapée sur son socle, sous un dais à pinacle."""
    c = champ('niche', EGLISE); m = 0.475; c.met(ogive(c, m, 0.36, 0.9, 3.0, 0.45), -5); c.t[ogive(c, m, 0.36, 0.9, 3.0, 0.45)] *= 0.74
    for a, b, w, z in ((0.62, 0.92, 0.36, 9), (0.4, 0.62, 0.26, 7), (0.15, 0.4, 0.16, 6)): c.pan(m - w, a, m + w, b, z)
    AM.saint(c, m * c.mx, 0.92 * c.mz, 1.95 * c.mz, 3, 5.0)
    for x in (m - 0.3, m, m + 0.3): c.pan(x - 0.13, 3.05, x + 0.13, 3.3, 11); t = c.y - 3.3; c.met((t >= 0) & (np.abs(c.x - x) < 0.13 * (1 - t / 0.5)), 10)
    c.pan(m - 0.11, 3.3, m + 0.11, 3.75, 9); t = c.y - 3.75; c.met((t >= 0) & (np.abs(c.x - m) < 0.13 * (1 - t / 0.75)), 9); [c.bosse(m + s * (0.13 - 0.03 * i), 3.8 + 0.16 * i, 0.05, 0.05, 6, 6) for i in range(4) for s in (-1, 1)]
    for s in (0.05, 0.9): c.pan(s - 0.05, 0, s + 0.05, 4.6, 6)
    c.usure(0.14); return c.rendu(ao=(4, 9))


def bois(c, m, x0, x1, y1):
    """Vantaux de chêne à panneaux étroits, une ligne de clous et des pentures."""
    c.met(m, -8, CHENE); n = max(2, round((x1 - x0) / 0.3)); u = ((c.x - x0) / (x1 - x0) * n) % 1; c.met(m & ((u < 0.12) | (u > 0.88)), -6, CHENE * 0.8)
    for y in np.arange(0.7, y1, 0.85): c.met(m & (np.abs(c.y - y) < 0.05), -5, PLOMB * 1.3)
    c.met(m & (np.abs(c.x - (x0 + x1) / 2) < 0.025), -9, CP.NOIR * 0.5)


def portail(nom, l, r, ys, f, porte, ordres, trumeau):
    """Fond du porche : voussures en retraits où courent de petites figures, tympan, vantaux."""
    c = champ(nom, EGLISE); m = l / 2; c.assises(0.45, 1.0)
    for i in range(ordres):
        e = 0.17 * (ordres - i); c.met(ogive(c, m, r, 0, ys, f, e), -1.5 * i, EGLISE * (1.02 - 0.05 * i)); q = ogive(c, m, r, 0, ys, f, e) & ~ogive(c, m, r, 0, ys, f, e - 0.05); c.met(q, 4 - 1.5 * i)
        if i % 2 == 0:
            for k in range(26):
                y = 1.9 + k * 0.42; R = (r * r + f * f) / (2 * r)
                for s in (-1, 1):
                    if y < ys: x = m + s * (r + e - 0.1)
                    else:
                        a = (y - ys) / (R + e); x = m + s * (r - R + (R + e - 0.1) * math.cos(min(a, 1.5))); y2 = ys + (R + e - 0.1) * math.sin(min(a, 1.5))
                        if s * (x - m) < 0.05: continue
                        c.bosse(x, y2, 0.065, 0.15, 7); continue
                    c.bosse(x, y, 0.065, 0.17, 7)
    q = ogive(c, m, r, 0, ys, f); c.met(q, -7, EGLISE * 0.8); t = q & (c.y > porte + 0.3); c.t[t] = (EGLISE * 0.55 + np.array([70, 78, 96.0]) * 0.45) * 0.8
    for i in range(7 if trumeau else 3): x = m + (i - (3 if trumeau else 1)) * r * 0.26; AM.saint(c, x * c.mx, (porte + 0.35) * c.mz, (0.95 + 0.3 * (1 - abs(x - m) / r)) * c.mz, i, -6.0)
    c.pan(m - r, porte, m + r, porte + 0.3, 2, ou=q)
    if trumeau:
        for s in (-1, 1): a, b = sorted((m + s * 0.2, m + s * (r - 0.06))); bois(c, (c.x > a) & (c.x < b) & (c.y < porte), a, b, porte)
        c.pan(m - 0.2, 0, m + 0.2, porte, 3); AM.saint(c, m * c.mx, 1.35 * c.mz, 1.7 * c.mz, 2, 5.0)
    else: bois(c, (np.abs(c.x - m) < r - 0.06) & (c.y < porte), m - r + 0.06, m + r - 0.06, porte)
    c.usure(0.12); return c.rendu(ao=(4, 9))


def voute():
    """Voûte étoilée vue de dessous : ogives, liernes, tiercerons et leurs clefs."""
    c = champ('voute', EGLISE); c.t *= 0.9; c.assises(0.3, 0.7, 0.6, 0.5); K = [(2, 2), (2, 0.9), (2, 3.1), (0.9, 2), (3.1, 2)]
    for a, b in [((0, 0), (4, 4)), ((0, 4), (4, 0)), ((2, 0), (2, 4)), ((0, 2), (4, 2))] + [(q, k) for q in ((0, 0), (4, 0), (0, 4), (4, 4)) for k in K[1:] if abs(q[0] - k[0]) + abs(q[1] - k[1]) < 3.1]: c.cable([a, b], 0.09, 8)
    for k in K: c.bosse(*k, 0.2, 0.2, 7, 6)
    c.usure(0.15); return c.rendu(ao=(4, 10))


def pil_m(): c = champ('pil-m', MAIRIE); CP.pilastre(c, 0.06, 0.83, 0, 10.2); c.usure(0.12); return c.rendu(ao=(4, 9))


def fri_m():
    c = champ('fri-m', MAIRIE); c.moulures(((0, 0.08, 6), (0.08, 0.13, 2), (0.9, 1.0, 7)))
    for i in range(6): x = 0.5 + i; s = 1 if i % 2 else -1; c.rinceau(x, 0.51, 0.3, s, 3.5); c.cable([(x - 0.5, 0.51 - s * 0.3), (x, 0.51 - s * 0.32), (x + 0.5, 0.51 + s * 0.3)], 0.035, 3)
    c.usure(0.14); return c.rendu(ao=(3, 7))


def tymp_m():
    """Couronnement sculpté : un cartouche entre deux rinceaux."""
    c = champ('tymp-m', MAIRIE); [c.rinceau(1.5 + s * 0.78, 0.42, 0.33, s, 4) for s in (-1, 1)]; [c.rinceau(1.5 + s * 1.24, 0.27, 0.18, -s, 3) for s in (-1, 1)]
    r = np.hypot((c.x - 1.5) / 0.32, (c.y - 0.55) / 0.42); c.met(r < 1.15, 7); c.met(r < 0.85, 3); c.bosse(1.5, 0.55, 0.16, 0.24, 5, 3); c.usure(0.12); return c.rendu(ao=(4, 9))


def ajour(nom, teinte, bas, haut):
    """Garde-corps percé : le vide porte le ciel, on ne le voit que d'en bas."""
    c = champ(nom, teinte); c.met(c.y > -1, -7, CP.CIEL); c.moulures(((0, bas, 6), (c.HT - haut, c.HT, 8))); m = (c.y < bas) | (c.y > c.HT - haut); c.t[m] = teinte; return c


def finir(c, teinte): m = c.z > -6.5; c.t[m] = teinte; c.usure(0.10); return c.rendu(ao=(3, 6))


def bal_g():
    """Garde-corps flamboyant : soufflets et mouchettes en S entre deux lisses."""
    c = ajour('bal-g', EGLISE, 0.16, 0.18); y = 0.69
    for i in range(6):
        x = i + 0.5
        for s in (-1, 1): c.cable([(x - 0.5, y - s * 0.52), (x - 0.34, y - s * 0.12), (x - 0.12, y + s * 0.12), (x + 0.12, y + s * 0.14), (x + 0.34, y - s * 0.02), (x + 0.5, y - s * 0.5)], 0.055, 5)
        c.pan(i - 0.05, 0, i + 0.05, 1.4, 6)
        for s in (-1, 1): arc(c, x + 0.36 * s, y + 0.34, 0.12, 0, 2 * math.pi, 0.035, 4); arc(c, x + 0.36 * s, y - 0.34, 0.12, 0, 2 * math.pi, 0.035, 4)
    c.pan(5.95, 0, 6.05, 1.4, 6); return finir(c, EGLISE)


def bal_r():
    """Parapet de la mairie : entrelacs d'anneaux entre des dés."""
    c = ajour('bal-r', MAIRIE, 0.2, 0.2); y = 0.65
    for i in range(12): arc(c, 0.25 + 0.5 * i, y, 0.33, 0, 2 * math.pi, 0.05, 5, 14)
    for i in range(7): c.pan(i - 0.13, 0, i + 0.13, 1.3, 8)
    for i in range(12): c.bosse(0.25 + 0.5 * i, y, 0.09, 0.09, 6)
    return finir(c, MAIRIE)


def bal_t():
    """Couronne du beffroi : des trèfles dans une dalle, une frise de feuilles dessous."""
    c = champ('bal-t', BEFFROI); c.moulures(((0, 0.12, 5), (0.5, 0.62, 5), (1.82, 2.0, 8)))
    for i in range(9): c.bosse(0.18 + 0.355 * i, 0.31, 0.13, 0.13, 6)
    for i in range(3):
        x = 0.62 + i * 0.98
        for k in range(3): a = math.pi / 2 + k * 2 * math.pi / 3; c.met(c.dist(x + 0.19 * math.cos(a), 1.2 + 0.19 * math.sin(a)) < 0.2, -7, CP.CIEL)
    c.usure(0.10); return c.rendu(ao=(3, 6))


def vous():
    """Archivolte flamboyante, l'intrados en bas : deux tores, une gorge, des crochets de feuilles sur le dos."""
    c = champ('vous', EGLISE); c.moulures(((0, 0.09, 7), (0.09, 0.16, -2), (0.16, 0.24, 5), (0.24, 0.3, -1), (0.3, 0.38, 6), (0.38, 0.6, 1))); c.t[(c.y > 0.09) & (c.y < 0.16)] *= 0.8
    for i in range(8): x = 0.19 + 0.375 * i; c.bosse(x, 0.47, 0.11, 0.09, 8, 2); c.bosse(x + 0.09, 0.53, 0.06, 0.06, 7, 4)
    c.usure(0.14); return c.rendu(ao=(3, 7))


def ebras():
    """Ébrasement : colonnettes et gorges qui filent le long de l'arc, le dehors en bas."""
    c = champ('ebras', EGLISE)
    for i in range(4): c.pan(-1, 0.02 + 0.2 * i, 99, 0.12 + 0.2 * i, 6); c.t[(c.y > 0.12 + 0.2 * i) & (c.y < 0.2 + 0.2 * i)] *= 0.66
    c.t *= (1 - 0.35 * c.y / c.HT)[..., None]; c.usure(0.12); return c.rendu(ao=(3, 7))


def arc_m():
    c = champ('arc-m', MAIRIE); c.moulures(((0, 0.07, 6), (0.07, 0.36, 2), (0.36, 0.42, 5), (0.42, 0.5, 9))); [c.bosse(0.125 + 0.25 * i, 0.215, 0.08, 0.08, 6, 2) for i in range(12)]; c.usure(0.10); return c.rendu(ao=(3, 6))


def pina():
    """Face d'un pinacle : une fine arcature aveugle, une base moulurée."""
    c = champ('pina', EGLISE); m = ogive(c, 0.35, 0.17, 0.45, 2.2, 0.35); c.met(m, -4); c.t[m] *= 0.72; c.pan(0.33, 0.45, 0.37, 2.2, 1); c.moulures(((0, 0.16, 7), (0.16, 0.26, 3), (2.95, 3.2, 8))); c.usure(0.14); return c.rendu(ao=(3, 8))


def fond_m():
    """Fond des arches de la mairie : porte de chêne sous une grande imposte vitrée."""
    c = champ('fond-m', MAIRIE); c.assises(0.5, 1.2); m = c.arche(2.0, 1.45, 0, 7.6); c.met(c.arche(2.0, 1.72, 0, 7.6), 5); vitre(c, m, 0.48, 0.8, NUIT * 1.7, 0.04); c.t[m] *= (0.62 + 0.38 * np.clip((c.y[m] - 4) / 5, 0, 1))[:, None]; bois(c, (np.abs(c.x - 2) < 1.45) & (c.y < 3.6), 0.55, 3.45, 3.6); c.pan(0.55, 3.6, 3.45, 3.95, 4)
    c.usure(0.10); return c.rendu(ao=(4, 9))


PEINTRES = {'verr': verr, 'abat': abat, 'lanc': lanc, 'rose-e': rose_e, 'rose-m': rose_m, 'cadran': cadran, 'niche': niche, 'porche-c': lambda: portail('porche-c', 4.6, 1.35, 4.4, 1.9, 3.7, 5, True),
            'porche-l': lambda: portail('porche-l', 2.6, 0.72, 3.5, 1.3, 2.9, 3, False), 'voute': voute, 'pil-m': pil_m, 'fri-m': fri_m, 'tymp-m': tymp_m, 'bal-g': bal_g, 'bal-r': bal_r, 'bal-t': bal_t,
            'vous': vous, 'ebras': ebras, 'arc-m': arc_m, 'pina': pina, 'fond-m': fond_m}
