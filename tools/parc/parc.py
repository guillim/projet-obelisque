#!/usr/bin/env python3
# T1397 : cuit le stade du match (client/public/match/parc-v1.txt). Tout est calculé ici, rien n'est relevé sur une image ; les cotes du
# terrain sont lues dans shared/match-types.ts et la direction du soleil dans client/src/soleil.ts, jamais recopiées.
#   python3 tools/parc/parc.py      (numpy, Pillow)
# Repère de calcul : x vers la droite, y vers la touche opposée à la caméra, z vers le haut ; écrit en (x, z, -y), celui du rendu.
# Fichier : base64 de [taille u32][flux zlib] ; décodé : « PRC1 », longueur du JSON u32, JSON, tableaux (lecture : decor/parc.ts).
import base64, json, math, re, struct, sys, zlib
from pathlib import Path
import numpy as np
sys.dont_write_bytecode = True
import images

R = Path(__file__).resolve().parents[2]
lire = lambda p, m: re.search(m, (R / p).read_text(), re.S).group(1)
T = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', lire('shared/match-types.ts', r'TERRAIN = \{(.*?)\}'))}
SH = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', lire('client/src/soleil.ts', r'export const SH = \{(.*?)\}'))}
L, W = T['demiL'], T['demil']
S = np.array([-SH['dx'], -SH['dy'], 1 / SH['k']]); S /= np.linalg.norm(S)

# --- la cuvette : un contour arrondi, repoussé vers l'extérieur de `d` mètres
A, B, N, EXP = 62., 41.5, 128, 5.
BLOCS = 32; ALLEE = .62                    # demi-largeur d'une allée
LIP, FOND, Z_LIP, Z_FOND, NEZ = 6.5, 41.5, 28., 33.8, 4.2   # toit : bord, fond, sous-faces, hauteur du bord
_t = np.linspace(0, 2 * np.pi, 20001); _c, _s = np.cos(_t), np.sin(_t)
_P = np.stack([A * np.sign(_c) * abs(_c) ** (2 / EXP), B * np.sign(_s) * abs(_s) ** (2 / EXP)], 1)
_n = np.stack([np.sign(_P[:, 0]) * (abs(_P[:, 0]) / A) ** (EXP - 1) / A, np.sign(_P[:, 1]) * (abs(_P[:, 1]) / B) ** (EXP - 1) / B], 1); _n /= np.linalg.norm(_n, axis=1)[:, None]
_m = _P + 17 * _n; _l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(_m, axis=0), axis=1))])


def contour(d, f):
    """Point du contour repoussé de d, à la fraction f (0..1) du tour, et sa normale vers l'extérieur."""
    k = np.interp(np.asarray(f) % 1 * _l[-1], _l, np.arange(len(_l)))
    g = lambda a: np.stack([np.interp(k, np.arange(len(_l)), a[:, j]) for j in (0, 1)], -1)
    n = g(_n); n = n / np.linalg.norm(n, axis=-1, keepdims=True); return g(_P) + n * d, n


def dedans(x, y, d):
    """Distance signée approchée au contour repoussé de d (négative dedans)."""
    a, b = A + d, B + d; r = ((abs(x) / a) ** EXP + (abs(y) / b) ** EXP); g = np.hypot(EXP * abs(x) ** (EXP - 1) / a ** EXP, EXP * abs(y) ** (EXP - 1) / b ** EXP)
    return (r - 1) / np.maximum(g, .25 / b)


def ombre(x, y, z):
    """Distance à la limite de l'ombre du toit, mesurée dans son ouverture : négative au soleil."""
    h = (Z_LIP + NEZ - z) * SH['k']; return dedans(x - h * SH['dx'], y - h * SH['dy'], LIP)


def soleil(x, y, z, flou=1.2): return np.clip(.5 - ombre(x, y, z) / (2 * flou), 0, 1)


class Maille:
    def __init__(s, nom, mat): s.nom, s.mat, s.p, s.u, s.c, s.n, s.i, s.k = nom, mat, [], [], [], [], [], 0
    def quad(s, p, uv, c, n=None):
        """Quatre points dans le sens direct vus de face ; c : une couleur, ou une par point."""
        s.p += [tuple(q) for q in p]; s.u += [tuple(q) for q in uv]; c = np.asarray(c, float); s.c += [tuple(q) for q in (np.broadcast_to(c, (len(p), 3)))]
        if n is not None: s.n += [tuple(q) for q in n]
        s.i += [s.k + j for t in range(len(p) - 2) for j in (0, t + 1, t + 2)]; s.k += len(p)


# --- lumière cuite : ciel et sol en ambiance, soleil par l'ouverture du toit
AMB, SOL = np.array([.47, .49, .535]), np.array([1.0, .93, .80])
def lum(p, n, ao=1., demi=0., teinte=(1, 1, 1)):
    n = np.asarray(n, float); n = n / np.linalg.norm(n); nl = max(0., (n @ S + demi) / (1 + demi))
    return np.minimum(1, np.asarray(teinte) * (AMB * ao * (.8 + .2 * n[2]) + SOL * .62 * nl * soleil(p[0], p[1], p[2])))


def zone(nom, a=0., b=0., c=1., d=1., m=1.5):
    """Coins d'une zone de la planche (a, b) → (c, d) en fraction, v vers le haut, retirés de m pixels."""
    x, y, w, h = images.Z[nom]; fx = lambda t: (x + m + t * (w - 2 * m)) / 1024; fy = lambda t: 1 - (y + h - m - t * (h - 2 * m)) / 1024
    return [(fx(a), fy(b)), (fx(c), fy(b)), (fx(c), fy(d)), (fx(a), fy(d))]


r = np.random.default_rng(1397); F = np.arange(N + 1) / N
BAS = [(k * .8, 1.25 + .40 * k + .006 * k * k) for k in range(18)]; HAUT = [(13. + k * .8, 12.9 + .52 * k) for k in range(34)]
def secteur(f):
    p, _ = contour(0, f); u, v = p[0] / A, p[1] / B
    return (0 if v > 0 else 3) if abs(v) >= abs(u) else (2 if u > 0 else 1)          # 0 face, 1 gauche, 2 droite, 3 côté caméra
SECT = [secteur((b + .5) / BLOCS) for b in range(BLOCS)]
_coin = sorted(range(BLOCS), key=lambda b: np.linalg.norm(contour(0, (b + .5) / BLOCS)[0] - np.array([A * .97, B * .72])))
VISITEURS = set(_coin[:2])
BOUCHES = [b for b in range(1, BLOCS, 2)]; BOUCHE_R = range(5, 9)


def gradins():
    """Un rang = une feuille debout, tournée vers la pelouse, percée aux allées. Deux familles par secteur, mêlées, pour deux temps."""
    M = {(s, t): Maille(f'gradin-{s}{t}', 'public') for s in range(4) for t in (0, 1)}; places = 0
    for an, rangs in enumerate((BAS, HAUT)):
        for k, (d, z) in enumerate(rangs):
            if an == 0 and k < 3: continue
            for b in range(BLOCS):
                vis = b in VISITEURS; m = M[SECT[b], int(r.random() < .5)]; rang = 3 if vis else int(r.integers(3)); u = r.random()
                bouche = an == 1 and b in BOUCHES and k in BOUCHE_R
                for j in range(4):
                    i = b * 4 + j; (p, q), (n0, n1) = contour(d, [F[i], F[i + 1]]); e = q - p; g = np.linalg.norm(e); e /= g
                    a0 = ALLEE if j == 0 else 0; a1 = ALLEE if j == 3 else 0
                    if bouche and j == 0: a0 = 1.9
                    if g - a0 - a1 < .4: continue
                    p, q = p + e * a0, q - e * a1; u2 = u + (g - a0 - a1) / 16; places += (g - a0 - a1) / .5
                    ao = (1 - .5 * (k / 17) ** 1.5) if an == 0 else 1 - .42 * (k / 33)
                    c = [lum((*x, z + .7), (-n[0], -n[1], .55), ao, .35) for x, n in ((p, n0), (q, n1))]; f = r.uniform(.9, 1.06)
                    v1 = 1 - rang / 16 - 1 / 1024; v0 = v1 - 1 / 16 + 2 / 1024; h = .16
                    # vu de la pelouse, le tour va de droite à gauche : q est à gauche
                    m.quad([(*q, z), (*p, z), (*(p + n0 * h), z + 1.), (*(q + n1 * h), z + 1.)], [(-u2, v0), (-u, v0), (-u, v1), (-u2, v1)], np.clip([c[1] * f * .8, c[0] * f * .8, c[0] * f, c[1] * f], 0, 1))
                    u = u2
    return list(M.values()), places


def bustes():
    """Les trois premiers rangs en relief : tête et épaules bombées, tournées vers la pelouse, rien derrière."""
    M = [Maille(f'bustes-{s}{t}', 'planche') for s in range(3) for t in (0, 1)]; total = 0
    # (x, hauteur, avance, u, v dans la case de 128 px, clarté) ; la tête tourne autour du nez, le buste autour de la poitrine
    tete = [(0, .30, .115, 64, 36), (.0, .435, .0, 64, 2), (-.088, .37, .0, 33, 18), (-.078, .22, .0, 37, 50), (0, .165, .05, 64, 61), (.078, .22, .0, 91, 50), (.088, .37, .0, 95, 18)]
    corps = [(0, -.12, .15, 64, 96), (-.06, .165, .0, 52, 64), (-.20, .09, .0, 14, 70), (-.255, -.1, .0, 3, 92), (-.235, -1.05, .03, 5, 126), (.235, -1.05, .03, 123, 126), (.255, -.1, .0, 125, 92), (.20, .09, .0, 114, 70), (.06, .165, .0, 76, 64)]
    for k in range(3):
        d, z = BAS[k]
        for b in range(BLOCS):
            bord, _ = contour(d, np.linspace(b / BLOCS, (b + 1) / BLOCS, 25)); lg = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(bord, axis=0), axis=1))]); n = int((lg[-1] - 2 * ALLEE) / .54)
            for j in range(n):
                f = (b + np.interp(ALLEE + (j + .5) * (lg[-1] - 2 * ALLEE) / n, lg, np.linspace(0, 1, 25))) / BLOCS; p, nn = contour(d + r.normal(0, .05), f); g = np.array([nn[1], -nn[0]])   # g : vers la droite de qui regarde ce spectateur depuis la pelouse
                s = SECT[b]; s = (1 if p[0] < 0 else 2) if s == 3 else s; m = M[s * 2 + int(r.random() < .5)]
                case = int(r.integers(12, 16)) if b in VISITEURS else int(r.integers(12)); t = r.normal(0, .25); debout = z + r.uniform(1.12, 1.27); taille = r.uniform(.95, 1.07); ct, st = math.cos(t), math.sin(t); total += 1
                for piece, tourne in ((corps, .4), (tete, 1.)):
                    c2, s2 = math.cos(t * tourne), math.sin(t * tourne); k0 = m.k; pts, uv, co = [], [], []
                    for x, h, av, tu, tv in piece:
                        x, av = (x * c2 + av * s2) * taille, (-x * s2 + av * c2) * taille; q = p + g * x - nn * av; pts.append((*q, debout + h * taille)); uv.append(((case % 8 * 128 + tu) / 1024, 1 - (case // 8 * 128 + tv) / 1024))
                        nv = np.array([*(-nn * .8 + g * x * 3.2), .35 + .5 * h]); co.append(lum(pts[-1], nv, .95 if h > -.3 else .6, .3))
                    m.p += pts; m.u += uv; m.c += [tuple(c) for c in co]; nb = len(piece); m.k += nb
                    m.i += [v for q in range(1, nb) for v in (k0, k0 + q, k0 + (q % (nb - 1)) + 1)]
    return M, total


def bord(d, f):
    """La ligne des panneaux : le rectangle du terrain élargi de `herbe`, arrondi aux coins par la cuvette."""
    p, _ = contour(0, f); a = np.arctan2(p[1] / B, p[0] / A); c, s = np.cos(a), np.sin(a); X, Y = L + T['herbe'] + d, W + T['herbe'] + d
    k = min(X / max(abs(c), 1e-9) / A, Y / max(abs(s), 1e-9) / B); x = np.array([c * A, s * B])
    lo, hi = 0., k
    if dedans(*(x * k), -1.3 + d) > 0:
        for _ in range(40):
            mi = (lo + hi) / 2
            if dedans(*(x * mi), -1.3 + d) > 0: hi = mi
            else: lo = mi
        k = lo
    return x * k


def structure():
    m = Maille('structure', 'planche'); z0 = 0.
    def bande(da, za, db, zb, nom, normale, ao=1., teinte=(1, 1, 1), demi=0., pas=1, rep=4, nx=None, ao2=None, wrap=False, eclat=None):
        """Une bande du tour, de (da, za) en bas à (db, zb) en haut, vue de la pelouse. rep : quads par largeur de la zone."""
        for i in range(0, N, pas):
            (p, q), (n0, n1) = contour(da, [F[i], F[i + pas]]); (p2, q2), _ = contour(db, [F[i], F[i + pas]]); k = i // pas % rep
            uv = zone(nom, k / rep, 0, (k + 1) / rep, 1)
            nn = lambda n: (-n[0] * normale[0], -n[1] * normale[0], normale[1]); c = []
            for x, n, z, o in ((q, n1, za, ao), (p, n0, za, ao), (p2, n0, zb, ao2 or ao), (q2, n1, zb, ao2 or ao)): c.append(np.asarray(eclat) if eclat is not None else lum((*x, z), nn(n), o, demi, teinte))
            m.quad([(*q, za), (*p, za), (*p2, zb), (*q2, zb)], uv, c)
    # sol entre panneaux et gradins, mur de la première rangée, main courante
    for i in range(N):
        a, b = bord(0, F[i]), bord(0, F[i + 1]); (p, q), _ = contour(-.45, [F[i], F[i + 1]]); uv = zone('synth', i % 4 / 4, 0, (i % 4 + 1) / 4, 1)
        m.quad([(*a, 0), (*p, 0), (*q, 0), (*b, 0)], [uv[0], uv[3], uv[2], uv[1]], [lum((*x, 0), (0, 0, 1), .9) for x in (a, p, q, b)])
    bande(-.45, 0, -.45, 1.55, 'beton', (1, .0), .8, (.20, .25, .50), .2); bande(-.45, 1.55, -.1, 1.6, 'blanc', (.2, 1), 1, (.8, .8, .82), .2)
    # béton des gradins, vu dans les allées
    for rangs, ao, ao2 in ((BAS, 1, .5), (HAUT, 1, .6)):
        h = [0, len(rangs) // 3, 2 * len(rangs) // 3, len(rangs) - 1]
        for a, b in zip(h, h[1:]): bande(rangs[a][0], rangs[a][1] - .05, rangs[b][0] + (.8 if b == h[-1] else 0), rangs[b][1] - .05, 'marches', (.45, .9), ao + (ao2 - ao) * a / h[-1], (.85, .85, .87), .1, 1, 1, ao2=ao + (ao2 - ao) * b / h[-1])
    # loges entre les deux anneaux, dessous du balcon, ruban lumineux
    zl = BAS[-1][1]; bande(15.2, zl, 15.2, 12.1, 'loges', (1, 0), eclat=(.62, .60, .56), rep=2); bande(15.2, 12.1, 12.45, 11.4, 'beton', (.2, -1), .45, ao2=.7)
    bande(12.45, 11.4, 12.45, 12.5, 'ruban', (1, 0), eclat=(.78, .80, .84), rep=4); bande(12.45, 12.5, 12.7, 13.85, 'beton', (1, .1), .9, (.75, .77, .85), .2)
    # bouches d'accès de l'anneau haut : cadre clair, fond noir, au droit d'une allée
    for b in BOUCHES:
        d, z = HAUT[5]; p, n = contour(d, b / BLOCS); g = np.array([-n[1], n[0]]); z -= .2; h = 2.5
        P = lambda x, y, dd=0.: (*(p + g * x + n * dd), z + y); c = lum(P(0, 1), (-n[0], -n[1], .2), .9, .2)
        # vu de la pelouse, +g est à gauche
        for x0, x1, y0, y1, nom, t, dd in ((.35, -1.55, 0, h - .35, 'noir', 1, .02), (.6, .35, 0, h, 'beton', c, 0), (-1.55, -1.8, 0, h, 'beton', c, 0), (.35, -1.55, h - .35, h, 'beton', c, 0)):
            m.quad([P(x0, y0, dd), P(x1, y0, dd), P(x1, y1, dd), P(x0, y1, dd)], zone(nom, 0, 0, .1, .1), np.ones(3) * t)
        # dessus de la trémie
        m.quad([P(.6, h), P(-1.8, h), P(-1.8, h, 3.2), P(.6, h, 3.2)], zone('beton', 0, 0, .3, .3), lum(P(0, h), (0, 0, 1), .8))
    bande(HAUT[-1][0] + .8, HAUT[-1][1] - .2, FOND, Z_FOND, 'beton', (1, 0), .5, (.8, .8, .84), 0)
    # le toit : sous-face coffrée, nervures rayonnantes, bord arrondi avec sa rampe de projecteurs
    def zt(d): t = (d - LIP) / (FOND - LIP); return Z_LIP + (Z_FOND - Z_LIP) * t ** .8
    D = [LIP + 1.2, LIP + 10, LIP + 22, FOND]; aos = [1.05, .86, .66, .48]
    for (a, oa), (b, ob) in zip(zip(D, aos), zip(D[1:], aos[1:])): bande(b, zt(b), a, zt(a), 'toit', (.1, -1), ob, (1.02, 1.0, .96), 0, 1, 4, ao2=oa)
    for i in range(0, N, 2):
        for (a, oa), (b, ob) in zip(zip(D, aos), zip(D[1:], aos[1:])):
            (p,), (n,) = contour(a, [F[i]]); (q,), _ = contour(b, [F[i]]); g = np.array([-n[1], n[0]]); w = .5; ha, hb = [.7 + 1.3 * (x - LIP) / (FOND - LIP) for x in (a, b)]; za, zb = zt(a), zt(b); uv = zone('toit', .05, .0, .2, .9)
            ca, cb = [AMB * o * .95 * np.array([1.02, 1, .96]) for o in (oa, ob)]
            m.quad([(*(q + g * w), zb - hb), (*(q - g * w), zb - hb), (*(p - g * w), za - ha), (*(p + g * w), za - ha)], uv, np.array([cb, cb, ca, ca]) * .92)
            for s, f in ((1, 1.12), (-1, .78)):
                e = [(*(q + g * w * s), zb), (*(q + g * w * s), zb - hb), (*(p + g * w * s), za - ha), (*(p + g * w * s), za)]
                m.quad(e if s > 0 else e[::-1], uv, np.array([cb, cb, ca, ca]) * f)
    c = (1.05, 1.03, .99); bande(LIP + 1.2, Z_LIP - .12, LIP + .25, Z_LIP + .1, 'beton', (.5, -.85), 1.05, c, .1); bande(LIP + .25, Z_LIP + .1, LIP, Z_LIP + .7, 'beton', (.9, -.35), 1.15, c, .1)
    bande(LIP, Z_LIP + .7, LIP, Z_LIP + 1.9, 'feux', (1, 0), 1.25, (1.25, 1.25, 1.25), .1, rep=2); bande(LIP, Z_LIP + 1.9, LIP + .5, Z_LIP + NEZ, 'beton', (1, .5), 1.25, c, .2)
    # deux écrans suspendus sous le bord, un par virage, de simples aplats
    for f in (0., .5):
        p, n = contour(LIP + 2.2, f); g = np.array([-n[1], n[0]]); z = Z_LIP - 6.6; q = lambda x, y, m_=0: (*(p + g * x - n * m_), z + y)
        for a, b_, h0, h1, nom, t, av in ((7.2, -7.2, 0, 7.4, 'noir', 1., 0), (6.9, -6.9, .3, 7.1, 'ruban', .8, .05)): m.quad([q(a, h0, av), q(b_, h0, av), q(b_, h1, av), q(a, h1, av)], zone(nom, 0, 0, 1 if nom == 'noir' else .125, 1), np.ones(3) * t)
    # panneaux du bord : lumineux, un motif par côté
    cum, u = 0., 0.
    for i in range(N):
        a, b = bord(0, F[i]), bord(0, F[i + 1]); g = np.linalg.norm(b - a); n = np.array([(b - a)[1], -(b - a)[0]]) / g; s = SECT[min(BLOCS - 1, i // 4)]; x, y, w, h = images.Z[f'panneau{s}']; v0, v1 = 1 - (y + h - 1.5) / 1024, 1 - (y + 1.5) / 1024
        u2 = u + g / 14.4; e = np.ones(3) * .8; m.quad([(*b, .04), (*a, .04), (*(a + n * .12), .94), (*(b + n * .12), .94)], [(-u2, v0), (-u, v0), (-u, v1), (-u2, v1)], [e * .82, e * .82, e, e]); u = u2 % 1 if u2 > 4 else u2
    # buts : poteaux et barre ronds, montants arrière du filet, drapeaux de coin
    def tube(p, q, ray, t, n=8):
        p, q = np.array(p, float), np.array(q, float); ax = (q - p) / np.linalg.norm(q - p); a = np.cross(ax, (0, 0, 1) if abs(ax[2]) < .9 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(ax, a)
        for i in range(n):
            e = [a * math.cos(2 * math.pi * k / n) + b * math.sin(2 * math.pi * k / n) for k in (i, i + 1)]
            m.quad([p + e[0] * ray, p + e[1] * ray, q + e[1] * ray, q + e[0] * ray], zone('blanc', .3, .3, .7, .7), [np.minimum(1, lum((*(x[:2]), 1.), v, 1.15, .3) * t) for x, v in ((p, e[0]), (p, e[1]), (q, e[1]), (q, e[0]))])
    pr, bd, bh = T['poteau'], T['butDemi'], T['butH']
    for s in (-1, 1):
        x = s * (L + pr)
        for y in (-1, 1): tube((x, y * (bd + pr), 0), (x, y * (bd + pr), bh + 2 * pr), pr, 1.5); tube((s * (L + T['butProf']), y * (bd + .1), 0), (s * (L + T['butProf']), y * (bd + .1), bh), .03, .8, 5)
        tube((x, -bd - 2 * pr, bh + pr), (x, bd + 2 * pr, bh + pr), pr, 1.5)
        for y in (-1, 1):
            c = (s * L, y * W); tube((*c, 0), (*c, 1.5), .02, 1.3, 5); dr = [(c[0], c[1], 1.5), (c[0], c[1], 1.15), (c[0] + .38, c[1] - .05, 1.28), (c[0] + .38, c[1] - .05, 1.46)]
            for q in (dr, dr[::-1]): m.quad(q, zone('blanc', .3, .3, .7, .7), np.array([.75, .08, .12]))
    return m


# --- pelouse : les bandes de tonte et l'ombre du toit sont dans les NORMALES ; la matière au soleil du jeu en fait la lumière,
# et l'ombre d'un joueur s'efface d'elle-même à l'ombre du toit. Trois nombres par sommet, pas une normale : (c, s, t). La vraie est
# c × (soleil à plat) + s × (haut) + t × (soleil) × ce que la caméra voit de la tonte : la page la compose à chaque image sans rien
# ajouter au dessin (decor/parc-pelouse.ts, `Tonte`). t : sens de tonte de la bande, -1 ou 1, un cinquième à l'ombre.
BANDE = 5.25; PEN = .35; FLOU = .13   # FLOU : demi-largeur du passage d'une bande à l'autre
def normale(x, y, tonte):
    """Part de soleil voulue : un cinquième à l'ombre (le ciel seul la rendait noire et bleue), et de larges nuances que rien ne répète."""
    t = .5 * np.sin(x * .21 + 1.3 * np.sin(y * .17)) * np.sin(y * .29 + .8) + .3 * np.sin(x * .53 + y * .41) + .35 * np.sin(x * .9 - y * 1.1 + 2 * np.sin(y * .33)); s = float(np.clip(.5 - ombre(x, y, 0.) / (2 * PEN), 0, 1)); s += .2 * (1 - s)
    k = s * (.585 + .035 * t); a = math.asin(S[2]) + math.pi / 2 - math.asin(k)
    # dans le plan vertical du soleil ; à l'ombre la normale se couche du côté opposé : moins de ciel
    return np.array([math.cos(a), math.sin(a), s * tonte])


def couper(poly, f):
    """Coupe un polygone convexe [(x, y, u, v)] par le signe de f (fonction affine par arête) : les deux morceaux."""
    a, b = [], []; v = [f(p) for p in poly]
    for i, p in enumerate(poly):
        q, vp, vq = poly[(i + 1) % len(poly)], v[i], v[(i + 1) % len(poly)]
        if vp <= 1e-9: a.append(p)
        if vp >= -1e-9: b.append(p)
        if (vp < -1e-9 and vq > 1e-9) or (vp > 1e-9 and vq < -1e-9): t = vp / (vp - vq); c = tuple(np.array(p) + (np.array(q) - np.array(p)) * t); a.append(c); b.append(c)
    return [p for p in (a, b) if len(p) > 2]


def etaler(m, polys, z, tonte=None):
    """`tonte(x, y)` : sens de tonte ; sans elle, chaque morceau est coupé aux bandes et pris tout entier dans la sienne."""
    if not tonte:
        for k in range(-10, 11): polys = [q for p in polys for q in couper(p, lambda w: w[0] - k * BANDE)]
    for iso in (-PEN, PEN): polys = [q for p in polys for q in couper(p, lambda w: float(ombre(w[0], w[1], 0.)) - iso)]
    for p in polys:
        aire = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2
        if abs(aire) < 1e-5: continue
        if aire < 0: p = p[::-1]
        b = sens(sum(q[0] for q in p) / len(p)); m.quad([(q[0], q[1], z) for q in p], [(q[2], q[3]) for q in p], (1, 1, 1), [normale(q[0], q[1], tonte(*q[:2]) if tonte else b) for q in p])


def sens(x): return 1 if math.floor(x / BANDE) % 2 else -1


# L'image de l'herbe (peinte au montage, `HERBE`) : cinq colonnes côte à côte, chacune large d'une bande et de ses bords : deux bandes
# ordinaires, puis les trois bandes usées devant un but, d'un seul tenant. En long elle se répète tous les LONG mètres ; chaque bande de
# la pelouse la prend à un autre endroit, à l'endroit ou retournée. Les mètres usés remplacent l'herbe ordinaire : rien n'est posé dessus.
H_ = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', lire('client/src/decor/parc-pelouse.ts', r'HERBE = \{(.*?)\}'))}
LONG, COL, BORD_ = H_['long'], H_['col'], (H_['col'] - BANDE) / 2
def pelouse():
    m = Maille('pelouse', 'herbe'); tour = [tuple(bord(.1, f)) for f in np.arange(N) / N]; r = np.random.default_rng(1403)
    D = LONG / 2; Y = [0, 2, 4, D] + [D + 2.6 * k for k in range(1, 14)]; Y = [-y for y in Y[:0:-1]] + Y
    onde = {(k, j): r.uniform(-.07, .07) for k in range(-12, 13) for j in range(len(Y))}
    for k in range(-12, 12):
        i = k if k >= 0 else -1 - k; s = 1 if k >= 0 else -1
        # colonne ordinaire, décalage en long, retournée ou non ; devant le but et au centre, celui de la partie usée
        col, dec, tour_ = i % 2, r.uniform(0, LONG), r.choice((-1, 1)); usee = None
        if i in (7, 8, 9): usee, dec, tour_ = 2 + i - 7, D, s
        if i == 0: usee, col, dec, tour_ = 2, 1, D + .3 * s, s
        for j, (c, d) in enumerate(zip(Y, Y[1:])):
            e = lambda q, n, g: (q * BANDE + onde[q, j + n] + g * FLOU, Y[j + n])
            quads = [[e(k, 0, 1), e(k + 1, 0, -1), e(k + 1, 1, -1), e(k, 1, 1)]]   # la bande, puis le passage à sa voisine de droite
            if k < 11: quads.append([e(k + 1, 0, -1), e(k + 1, 0, 1), e(k + 1, 1, 1), e(k + 1, 1, -1)])
            K = usee if usee is not None and max(abs(c), abs(d)) <= D else col
            def uv(x, y):
                a = s * x - i * BANDE          # en travers, du centre vers le but
                if i == 0: a = BANDE - a
                return (K * COL + BORD_ + a) / (5 * COL), (tour_ * y + dec) / LONG
            def tonte(x, y):
                q = round(x / BANDE); w = np.interp(y, (c, d), (onde.get((q, j), 0), onde.get((q, j + 1), 0))); g = (x - q * BANDE - w) / FLOU
                return sens(x) if abs(g) > 1 else g * sens(q * BANDE + .1)
            for p in quads:
                for t in range(N):   # ramené dans le contour convexe des panneaux
                    (x0, y0), (x1, y1) = tour[t], tour[(t + 1) % N]; f = lambda w: -((x1 - x0) * (w[1] - y0) - (y1 - y0) * (w[0] - x0))
                    if all(f(w) <= 1e-9 for w in p): continue
                    if all(f(w) >= -1e-9 for w in p): p = []; break
                    p = couper(p, f)[0]
                if p: etaler(m, [[(x, y, *uv(x, y)) for x, y in p]], .008, tonte)
    return m   # au-dessus de 5 mm : sous ce seuil les ombres de nuages du jeu (nuages.ts) ne sont pas lues, et les joueurs, eux, les reçoivent


TUILE = 4.   # mètres par répétition de l'image d'une ligne
TRAIT, MARGE = .12, H_['marge']   # largeur d'une ligne, herbe gardée de chaque côté (elle se fond au loin par les niveaux de l'image, sans scintiller)
def lignes():
    m = Maille('lignes', 'ligne'); H = TRAIT / 2; D = H + MARGE; bas, haut, arcs = .016, .02, .024;   # un arc passe au-dessus de la ligne qu'il touche, sinon la marge d'herbe de celle-ci le coupe
    TR = {}
    def trait(pts, z, boucle=False):
        pts = [np.array(p, float) for p in pts]; n = len(pts); g, d, lg = [], [], [0.]
        for i in range(n):
            a = pts[i] - pts[i - 1] if i or boucle else pts[1] - pts[0]; b = pts[(i + 1) % n] - pts[i] if i < n - 1 or boucle else a; a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); t = (a + b) / np.linalg.norm(a + b); o = np.array([-t[1], t[0]]) / max(.3, t @ a); g.append(pts[i] + o * D); d.append(pts[i] - o * D)
        polys = []; u = 0.
        for i in range(n if boucle else n - 1):
            j = (i + 1) % n; l = np.linalg.norm(pts[j] - pts[i]); k = max(1, round(l / 2.6)); w = lambda a, b, t: a + (b - a) * t
            for q in range(k): t, t2 = q / k, (q + 1) / k; polys.append([(*w(d[i], d[j], t), u + l * t, 0), (*w(d[i], d[j], t2), u + l * t2, 0), (*w(g[i], g[j], t2), u + l * t2, 1), (*w(g[i], g[j], t), u + l * t, 1)])
            u += l
        etaler(m, [[(x, y, a / TUILE, b) for x, y, a, b in p] for p in polys], z)
    def arc(cx, cy, ray, a0, a1, n): return [(cx + ray * math.cos(a), cy + ray * math.sin(a)) for a in np.linspace(a0, a1, n + 1)]
    # une ligne appartient à la surface qu'elle borde : son axe est en retrait d'une demi-largeur
    X, Y = L - H, W - H; trait([(-X, -Y), (X, -Y), (X, Y), (-X, Y)], bas, True); trait([(0, -Y + H), (0, Y - H)], haut); a = math.asin(H / (T['rond'] - H))
    for s in (0, math.pi): trait(arc(0, 0, T['rond'] - H, -math.pi / 2 + a + s, math.pi / 2 - a + s, 36), arcs)
    def disque(x, y, ray): p = [(px, py, .5, .5) for px, py in arc(x, y, ray, 0, 2 * math.pi, 12)[:-1]]; etaler(m, [p], .028)
    disque(0, 0, .15)
    for s in (-1, 1):
        for prof, demi in ((T['surfaceX'], T['surfaceDemi']), (T['petiteX'], T['petiteDemi'])): trait([(s * (X - H), -demi + H), (s * (L - prof + H), -demi + H), (s * (L - prof + H), demi - H), (s * (X - H), demi - H)], haut)
        pen = T['penalty']; disque(s * (L - pen), 0, .12); ray = T['rond'] - H; a = math.acos((T['surfaceX'] - pen) / ray); trait(arc(s * (L - pen), 0, ray, math.pi * (s > 0) - a, math.pi * (s > 0) + a, 20), arcs)
        for y in (-1, 1):
            ray = T['arcCoin'] - H; e = math.asin(TRAIT / ray); base = {(1, 1): math.pi, (-1, 1): 1.5 * math.pi, (-1, -1): 0, (1, -1): math.pi / 2}[s, y]; trait(arc(s * L, y * W, ray, base + e, base + math.pi / 2 - e, 5), haut)
    return m


def filets():
    """Nappes du filet des deux buts, dessinées des deux côtés : fond, dessus, flancs. Mailles de 12 cm."""
    m = Maille('filets', 'filet'); bd, bh, pr = T['butDemi'] + T['poteau'], T['butH'] + T['poteau'], T['butProf']; ca = .12
    def nappe(o, e, f, le, lf, ne, nf):
        o, e, f = map(lambda v: np.array(v, float), (o, e, f))
        for i in range(ne):
            for j in range(nf):
                c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; p = [o + e * (a / ne) + f * (b / nf) for a, b in c]; uv = [(a / ne * le / ca, b / nf * lf / ca) for a, b in c]
                m.quad(p, uv, (1, 1, 1)); m.quad(p[::-1], uv[::-1], (1, 1, 1))
    for s in (-1, 1):
        x = s * (L + T['poteau']); d = s * (pr - T['poteau']); nappe((x + d, -bd, 0), (0, 2 * bd, 0), (0, 0, bh), 2 * bd, bh, 16, 6); nappe((x, -bd, bh), (0, 2 * bd, 0), (d, 0, 0), 2 * bd, pr, 16, 3)
        for y in (-1, 1): nappe((x, y * bd, 0), (d, 0, 0), (0, 0, bh), pr, bh, 4, 6)
    return m


# --- écriture
def palette(im, n):
    q = im.quantize(n, method=0, dither=0); return q.width, q.height, np.array(q.getpalette()[:n * 3], 'uint8'), np.asarray(q, 'uint8')


def principal():
    morceaux, pos = [], 0
    def poser(a):
        nonlocal pos
        b = a.tobytes(); o = pos; b += b'\0' * (-len(b) % 4); morceaux.append(b); pos += len(b); return [o, a.size]
    gr, places = gradins(); bu, reliefs = bustes(); mailles = gr + bu + [structure(), pelouse(), lignes(), filets()]; D = dict(places=round(places), reliefs=reliefs, tex=[], mailles=[])
    for nom, im, n in (('public', images.public(), 96), ('planche', images.planche(), 128)): l, h, p, q = palette(im, n); D['tex'].append(dict(nom=nom, l=l, h=h, pal=poser(p), px=poser(q[::-1])))
    for nom, im in (('filet', images.filet()),): a = np.asarray(im)[::-1]; D['tex'].append(dict(nom=nom, l=im.width, h=im.height, px=poser(np.moveaxis(a & np.array([252, 252, 252, 254], 'uint8'), 2, 0).copy())))
    for m in mailles:
        p = np.array(m.p); p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); u = np.array(m.u); e = dict(nom=m.nom, mat=m.mat, n=m.k, tri=len(m.i) // 3)
        # les répétitions d'une image ne comptent que modulo 1 : ramenées près de zéro, quad par quad serait plus fin mais inutile ici
        du = 1 / 4096 if abs(u).max() * 4096 < 32767 else 1 / 256; assert abs(u / du).max() < 32767 and abs(p).max() < 131, m.nom
        pas = .004; e['pas'] = pas; e['du'] = du
        delta = lambda a: np.diff(np.rint(a).astype('int32'), axis=0, prepend=np.zeros((1, a.shape[1]), 'int32')).astype('int16').T.copy()     # écarts, axe par axe
        e['p'] = poser(delta(p / pas)); e['u'] = poser(delta(u / du))
        if m.mat in ('public', 'planche'): e['c'] = poser(np.rint(np.clip(np.array(m.c), 0, 1) * 255).astype('uint8').T.copy())
        # les grilles ne sont pas éclairées, mais la présence de normales entre dans la clé de leur programme
        if m.mat in ('herbe', 'ligne', 'filet'): n = np.array(m.n) if m.mat in ('herbe', 'ligne') else np.tile([0., 1., 0.], (len(m.p), 1)); e['nor'] = poser(np.rint(n * 127).astype('int8').T.copy())
        assert m.k < 65536; e['i'] = poser(np.diff(np.array(m.i, 'int32'), prepend=0).astype('int16')); D['mailles'].append(e)
    j = json.dumps(D, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); brut = b'PRC1' + struct.pack('<I', len(j)) + j + b''.join(morceaux)
    f = base64.b64encode(struct.pack('<I', len(brut)) + zlib.compress(brut, 9)); s = R / 'client/public/match/parc-v1.txt'; s.parent.mkdir(exist_ok=True); s.write_bytes(f)
    for e in D['mailles']: print(f"{e['nom']:14} {e['n']:6} sommets {e['tri']:6} triangles")
    print(len(D['mailles']), 'maillages', sum(e['tri'] for e in D['mailles']), 'triangles', len(f), 'octets ; places', D['places'], 'dont en relief', reliefs, '; virage visiteur', sorted(VISITEURS))
    for t in D['tex']: print(t['nom'], len(zlib.compress(morceaux_de(brut, j, t['px']), 9)))


def morceaux_de(brut, j, e): o = 8 + len(j) + e[0]; return brut[o:o + e[1]]


if __name__ == '__main__': principal()
