"""Rue Royale jusqu'à la Madeleine (T191) : l'aspect de la zone, cuit hors ligne. Le plan des murs vient du relevé
OpenStreetMap (zones.py) ; chaussées, trottoirs, mobilier, boutiques et église sont notre dessin, d'après la rue réelle :
aucune enseigne, aucune marque. Tout sort en données du paquet ; la page n'apprend rien de cette rue.

Sept maillages : sol, bordures et peinture (matériaux du sol de la place, sur la feuille de sol de la zone), murs au
soleil et murs à l'ombre portée (matériau des murs vitrés, sur l'atlas de façade), pierre en relief (vcFlatP), mobilier
(vcFlat). Les ombres portées sont cuites pour le soleil de la place : couverture dans la feuille de sol, ligne d'ombre
taillée dans les murs, teinte par face dans le relief.
"""
import math
import numpy as np
from zones_outils import (Bordures, Feuille, Maille, Murs, Ombres, Peinture, Relief, SLAB_H, PIERRE_SOLEIL, atlas_facade, lin, ombre_mur, webp)

RUE, Y_BORD, Y_BLOC = 11.4, 172.0, 194.84        # demi-largeur entre les palais, bord de la place, début des immeubles (palais.ts)
H_MUR, H_TOIT, PROF = 24.0, 28.5, 30.0           # corniche et faîte des immeubles du lointain, leur profondeur
CH_S, CH_N = 8.0, 10.0                           # demi-chaussée avant et après la rue Saint-Honoré
PX, PY = 69.5, 607.5                             # façades qui ferment la place de la Madeleine (l'aire de jeu s'arrête à 68 et 606)
FOND = 60.0                                      # profondeur des rues transversales jusqu'à la façade qui les ferme
ROUTE_X, PARVIS_X, PARVIS_Y, NORD_Y = 45.5, 31.5, 476.0, 600.0   # anneau de chaussée autour de l'église, son parvis
EGL = dict(x=0.0, y=546.0, w=43.0, d=104.0, socle=4.0, col=19.0, nf=8, nc=17, e=1.7)   # temple du lointain (lointain.ts) : même gabarit
PIERRE, PIERRE_C, EGLISE, EGLISE_C = (222, 218, 210), (238, 235, 228), (228, 223, 211), (238, 234, 224)
ASPHALTE, DALLE, PARVIS = (138, 134, 128), (200, 198, 187), (208, 205, 192)
FONTE = (40, 46, 42)


def construire(S):
    """S : relevé { y1, t0, t1, fin, sw, se, nw, ne }. Rend (solides, trottoirs, mailles, textures, matériaux, mobilier)."""
    Y1, T0, T1, FIN, SW, SE, NW, NE = S['y1'], S['t0'], S['t1'], S['fin'], S['sw'], S['se'], S['nw'], S['ne']
    O = Ombres()
    # ------------------------------------------------------------------ occulteurs : palais, immeubles, fermetures, église
    for s, x in ((-1, RUE), (1, RUE)): O.boite(s * x, 174.84, s * 105.5, Y1, 0, H_MUR)
    blocs = {-1: [(Y_BLOC, Y1, RUE), (Y1, T0, SW), (T1, FIN, NW)], 1: [(Y_BLOC, Y1, RUE), (Y1, T0, SE), (T1, FIN, NE)]}
    for s in (-1, 1):
        for ya, yb, x in blocs[s]:
            O.boite(s * x, ya, s * (x + PROF), yb, 0, H_MUR); O.boite(s * (x + 2.2), ya, s * (x + PROF - 2.2), yb, 0, H_TOIT)
        xs, xn = blocs[s][1][2], blocs[s][2][2]
        O.boite(s * (xs + PROF), T0 - 1, s * (xs + FOND), T0, 0, H_MUR); O.boite(s * (xn + PROF), T1, s * (xs + FOND), T1 + 1, 0, H_MUR)
        O.boite(s * (xs + FOND), T0 - 5, s * (xs + FOND + 1), T1 + 5, 0, H_MUR)
        O.boite(s * (xn + PROF), FIN - 1, s * PX, FIN, 0, H_MUR); O.boite(s * PX, FIN, s * (PX + 1), PY, 0, H_MUR)
    O.boite(-PX, PY, PX, PY + 1, 0, H_MUR)
    ex, ey, ew, ed = EGL['x'], EGL['y'], EGL['w'] / 2, EGL['d'] / 2
    he = EGL['socle'] + EGL['col']; ht = he + 3.25; hf = ht + EGL['w'] * 0.14 + 0.1
    O.boite(-ew - 2, ey - ed - 2, ew + 2, ey + ed + 2, 0, EGL['socle']); O.boite(-ew + 4.5, ey - ed + 5, ew - 4.5, ey + ed, EGL['socle'], he)
    O.boite(-ew, ey - ed, ew, ey + ed, he, ht); O.boite(-ew * 0.5, ey - ed, ew * 0.5, ey + ed, ht, ht + (hf - ht) * 0.5)
    O.boite(-ew, ey - ed - 10, ew, ey - ed - 2, 0, 1.6)
    colonnes = []
    for k in range(EGL['nf']):
        x = -ew + EGL['e'] + k * (EGL['w'] - 2 * EGL['e']) / (EGL['nf'] - 1)
        colonnes += [(x, ey - ed + EGL['e']), (x, ey + ed - EGL['e'])]
    for k in range(1, EGL['nc'] + 1):
        y = ey - ed + EGL['e'] + k * (EGL['d'] - 2 * EGL['e']) / (EGL['nc'] + 1)
        colonnes += [(-ew + EGL['e'], y), (ew - EGL['e'], y)]
    for x, y in colonnes: O.boite(x - 0.9, y - 0.9, x + 0.9, y + 0.9, EGL['socle'], he)

    # ------------------------------------------------------------------ atlas de façade, murs, relief de pierre
    rgb, masque, AL, AH = atlas_facade()
    BAY = AL / 4
    M = Murs(O, AL, AH); P = Relief(O, PIERRE_SOLEIL); F = Relief(O)
    # l'église a son maillage : dos à elle (regard vers la place, où chaque triangle compte), elle sort du champ et n'est pas dessinée
    E = Relief(O, PIERRE_SOLEIL)
    TOILES = [(30, 30, 34), (96, 26, 32), (26, 58, 46), (222, 214, 192), (32, 46, 86), (120, 30, 36)]

    def facade(x0, y0, x1, y1, nx, ny, relief=2, graine=0):
        """Mur texturé et son relief : 2 = balcons filants, consoles, garde-corps, corniche, stores ; 1 = corniche et balcons ; 0 = mur nu."""
        M.mur(x0, y0, x1, y1, nx, ny, H_MUR)
        if not relief: return
        L = math.hypot(x1 - x0, y1 - y0); tx, ty = (x1 - x0) / L, (y1 - y0) / L
        def saillie(m, s0, s1, z0, z1, pr, c, faces='hb', k=1.0, p0=0.0):
            xa, ya = x0 + tx * s0 + nx * p0, y0 + ty * s0 + ny * p0; xb, yb = x0 + tx * s1 + nx * pr, y0 + ty * s1 + ny * pr
            f = faces + ('o' if nx < 0 else 'e' if nx > 0 else 's' if ny < 0 else 'n')
            m.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, f, k)
        nb = max(1, int(math.ceil(L / BAY - 1e-6)))
        for i in range(nb):
            s0, s1 = i * BAY, min(L, (i + 1) * BAY); sc = (s0 + s1) / 2
            saillie(P, s0, s1, 20.44, 20.72, 0.55, PIERRE_C); saillie(P, s0, s1, 20.3, 20.44, 0.28, PIERRE, 'b')
            saillie(P, s0, s1, 4.04, 4.22, 0.55, PIERRE_C); saillie(P, s0, s1, 15.57, 15.75, 0.48, PIERRE_C)
            if relief < 2 or s1 - s0 < BAY - 0.01: continue
            for o in (-0.95, 0.95):                                              # consoles sous le balcon de l'étage noble
                saillie(P, sc + o - 0.09, sc + o + 0.09, 3.66, 4.04, 0.42, PIERRE, 'b' + ('sn' if ny == 0 else 'oe'))
            h = (i * 7919 + graine * 104729) % 97 / 97.0
            if i % 4 != 3 and h < 0.42:                                          # store de boutique : toile inclinée et lambrequin, sans inscription
                c = TOILES[(i * 5 + graine) % len(TOILES)]; a, b = sc - 1.25, sc + 1.25
                p = lambda s, pr, z: (x0 + tx * s + nx * pr, y0 + ty * s + ny * pr, z)
                F.plan([p(a, 0.02, 3.42), p(b, 0.02, 3.42), p(b, 1.25, 2.86), p(a, 1.25, 2.86)], c, (nx, ny, 2))
                F.plan([p(a, 0.02, 3.4), p(b, 0.02, 3.4), p(b, 1.25, 2.84), p(a, 1.25, 2.84)], c, (-nx, -ny, -2), 0.6)
                F.plan([p(a, 1.25, 2.86), p(b, 1.25, 2.86), p(b, 1.25, 2.62), p(a, 1.25, 2.62)], c, (nx, ny, 0), 0.9)
                for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, 0.02, 3.42), p(s_, 1.25, 2.86), p(s_, 1.25, 2.62)], c, v, 0.8)
        # garde-corps des deux balcons filants : bande de l'atlas posée à la rive de la dalle
        for z, pr in ((4.22, 0.5), (15.75, 0.43)):
            M.mur(x0 + nx * pr, y0 + ny * pr, x1 + nx * pr, y1 + ny * pr, nx, ny, z + 0.95, z0=z, v0=24.25 / AH, v1=25.2 / AH)

    for s in (-1, 1):
        (ya, yb, xa), (_, _, xs), (_, _, xn) = blocs[s]
        facade(s * xa, ya, s * xa, yb, -s, 0, 1)
        facade(s * xa, yb, s * xs, yb, 0, 1, 0)                                  # redan entre le palais et la rue élargie
        facade(s * xs, yb, s * xs, T0, -s, 0, 2, 1 if s > 0 else 0)
        facade(s * xs, T0, s * (xs + FOND), T0, 0, 1, 1); facade(s * xn, T1, s * (xs + FOND), T1, 0, -1, 1)   # flancs de la rue Saint-Honoré
        facade(s * (xs + FOND), T0 - 5, s * (xs + FOND), T1 + 5, -s, 0, 1)        # façade qui la ferme
        facade(s * xn, T1, s * xn, FIN, -s, 0, 2, 3 if s > 0 else 2)
        facade(s * xn, FIN, s * PX, FIN, 0, 1, 1)                                # sud de la place
        facade(s * PX, FIN, s * PX, PY, -s, 0, 2, 5 if s > 0 else 4)
    facade(-PX, PY, PX, PY, 0, -1, 2, 6)

    # ------------------------------------------------------------------ église de la Madeleine (enveloppe le temple du lointain)
    def eglise():
        P = E
        so = EGL['socle'] + 0.03
        P.bloc(-ew - 2.04, ey - ed - 2.04, ew + 2.04, ey + ed + 2.04, 0, so, EGLISE, 'hsnoe')
        P.bloc(-ew - 2.2, ey - ed - 2.2, ew + 2.2, ey + ed + 2.2, 0, 0.7, EGLISE, 'hsnoe', 0.92)
        P.bloc(-ew - 2.2, ey - ed - 2.2, ew + 2.2, ey + ed + 2.2, so - 0.45, so, EGLISE_C, 'bsnoe')
        # emmarchement sud : 28 marches entre deux massifs
        n, y0 = 28, ey - ed - 2.04
        for i in range(n):
            z1 = so * (n - i) / n; ya = y0 - 0.3 * (i + 1)
            P.plan([(-ew, ya, z1 - so / n), (ew, ya, z1 - so / n), (ew, ya, z1), (-ew, ya, z1)], EGLISE, (0, -1, 0), 0.86)
            P.plan([(-ew, ya, z1), (ew, ya, z1), (ew, ya + 0.3, z1), (-ew, ya + 0.3, z1)], EGLISE_C, (0, 0, 1))
        for s in (-1, 1): P.bloc(min(s * ew, s * (ew + 2.2)), y0 - 8.4, max(s * ew, s * (ew + 2.2)), y0, 0, so, EGLISE, 'hsoe')
        # cella et portes de bronze
        cx0, cx1, cy0, cy1 = -ew + 4.46, ew - 4.46, ey - ed + 4.96, ey + ed + 0.04
        P.bloc(cx0, cy0, cx1, cy1, so, he, (214, 208, 196), 'snoe')
        P.bloc(-2.9, cy0 - 0.12, 2.9, cy0, so, so + 11.6, EGLISE_C, 'soe'); P.bloc(-2.4, cy0 - 0.2, 2.4, cy0 - 0.12, so, so + 10.8, (52, 60, 50), 'soe')
        for i in range(4):
            for s in (-1, 1): P.bloc(min(s * 0.25, s * 2.1), cy0 - 0.26, max(s * 0.25, s * 2.1), cy0 - 0.2, so + 0.5 + i * 2.55, so + 2.65 + i * 2.55, (70, 80, 64), 's')
        # colonnes corinthiennes : base, fût à douze pans, corbeille évasée, tailloir
        for x, y in colonnes:
            P.prisme(x, y, 1.42, 1.42, so, so + 0.3, 12, EGLISE); P.prisme(x, y, 1.25, 1.12, so + 0.3, so + 0.62, 12, EGLISE_C)
            P.prisme(x, y, 1.08, 1.04, so + 0.62, he - 2.2, 12, EGLISE_C)
            P.prisme(x, y, 1.08, 1.16, he - 2.2, he - 2.0, 12, EGLISE); P.prisme(x, y, 1.0, 1.55, he - 2.0, he - 0.4, 8, EGLISE_C, rot=math.pi / 8)
            P.bloc(x - 1.5, y - 1.5, x + 1.5, y + 1.5, he - 0.4, he, EGLISE_C, 'bsnoe')
        # entablement : architrave, frise, corniche ; frontons à rampants saillants et groupe sculpté ; toit de zinc
        a = 0.06
        P.bloc(-ew - a, ey - ed - a, ew + a, ey + ed + a, he - 0.03, he + 1.25, EGLISE_C, 'bsnoe')
        P.bloc(-ew - a, ey - ed - a, ew + a, ey + ed + a, he + 1.25, he + 2.35, EGLISE, 'snoe', 0.93)
        P.bloc(-ew - 0.8, ey - ed - 0.8, ew + 0.8, ey + ed + 0.8, he + 2.35, ht, EGLISE_C, 'bsnoe')
        for sy, yf in ((-1, ey - ed - a), (1, ey + ed + a)):
            P.plan([(-ew - a, yf, ht), (ew + a, yf, ht), (0, yf, hf)], EGLISE, (0, sy, 0), 0.95)
            for s in (-1, 1):                                                    # rampant : dessus, face, sous-face
                x0_, x1_ = s * (ew + 0.8), 0.0; ya, yb = yf, yf + sy * 0.8
                P.plan([(x0_, ya, ht), (x1_, ya, hf), (x1_, yb, hf), (x0_, yb, ht)], EGLISE_C, (s * 0.3, 0, 1))
                P.plan([(x0_, yb, ht - 0.05), (x1_, yb, hf - 0.05), (x1_, yb, hf - 0.75), (x0_ - s * 2.4, yb, ht - 0.05)], EGLISE_C, (0, sy, 0))
                P.plan([(x0_ - s * 2.4, ya, ht - 0.05), (x1_, ya, hf - 0.75), (x1_, yb, hf - 0.75), (x0_ - s * 2.4, yb, ht - 0.05)], EGLISE, (-s * 0.3, 0, -1), 0.8)
            if sy < 0:
                for k in range(-5, 6):                                           # figures du tympan : blocs clairs sous la pente
                    hx = (hf - ht) * (1 - abs(k) * 3.4 / (ew + a)) - 1.0
                    if hx > 0.6: P.bloc(k * 3.4 - 0.9, yf - 0.45, k * 3.4 + 0.9, yf, ht + 0.1, ht + 0.1 + hx * (0.72 + 0.2 * ((k * 37) % 5) / 5), EGLISE_C, 'hsoe')
        for s in (-1, 1):
            P.plan([(s * (ew + 0.8), ey - ed - 0.8, ht + 0.02), (0, ey - ed - 0.8, hf + 0.02), (0, ey + ed + 0.8, hf + 0.02), (s * (ew + 0.8), ey + ed + 0.8, ht + 0.02)], (126, 132, 136), (s * 0.3, 0, 1))
    eglise()

    # ------------------------------------------------------------------ sol : dallages surélevés, chaussée, feuille peinte
    xsw, xse = SW + FOND, SE + FOND
    # dallages [x0, y0, x1, y1, genre] ; arêtes de bordure [x0, y0, x1, y1, nx, ny] (normale vers la chaussée)
    DAL, ARETES = [], []
    for s, xs, xn in ((-1, SW, NW), (1, SE, NE)):
        r = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        for (a, b), y0, y1, g in ((r(CH_S, RUE), Y_BORD, Y1, 'g'), (r(CH_S, xs), Y1, T0 + 3, 'g'), (r(xs, xs + FOND), T0, T0 + 3, 'g'), (r(xn, xs + FOND), T1 - 3, T1, 'g'),
                                  (r(CH_N, xn), T1 - 3, FIN, 'g'), (r(ROUTE_X, PX), FIN, PY, 'g'), (r(CH_N, ROUTE_X), FIN, 462.0, 'g'), (r(PARVIS_X, ROUTE_X), NORD_Y, PY, 'g')):
            DAL.append((a, y0, b, y1, g))
        ARETES += [(s * CH_S, Y_BORD, s * CH_S, T0 + 3, -s, 0), (s * RUE, Y_BORD, s * CH_S, Y_BORD, 0, -1), (s * (xs + FOND), T0 + 3, s * CH_S, T0 + 3, 0, 1),
                   (s * (xs + FOND), T1 - 3, s * CH_N, T1 - 3, 0, -1), (s * CH_N, T1 - 3, s * CH_N, 462.0, -s, 0), (s * CH_N, 462.0, s * ROUTE_X, 462.0, 0, 1),
                   (s * ROUTE_X, 462.0, s * ROUTE_X, NORD_Y, -s, 0), (s * PARVIS_X, PARVIS_Y, s * PARVIS_X, NORD_Y, s, 0), (s * PARVIS_X, NORD_Y, s * ROUTE_X, NORD_Y, 0, -1)]
    DAL += [(-PARVIS_X, PARVIS_Y, PARVIS_X, PY, 'p')]
    ARETES += [(-PARVIS_X, PARVIS_Y, PARVIS_X, PARVIS_Y, 0, -1)]
    Fe = Feuille(lambda x, yb: (yb <= PY + 2) & (np.abs(x) > 15), ASPHALTE)
    Fe.masque[..., 3] = 0
    for x0, y0, x1, y1, g in DAL:
        m = Fe.rect(x0, y0, x1, y1); Fe.rgb[m] = PARVIS if g == 'p' else DALLE
        Fe.masque[m] = (0, 255, 0, 0) if g == 'p' else (0, 0, 255, 255)
    route = Fe.masque[..., 3] == 0
    route &= Fe.masque[..., 1] == 0
    # traces de roues plus claires et film gras entre elles, caniveaux salis, pied des façades et du socle assombri (contact)
    for y0, y1, voies in ((Y_BORD - 2, T0 + 3, (-6, -2, 2, 6)), (T1 - 3, 462.0, (-7.5, -2.5, 2.5, 7.5))):
        b = (Fe.y >= y0) & (Fe.y < y1) & route
        for v in voies:
            dx = Fe.x - v
            Fe.rgb[b] *= (1 + 0.07 * (np.exp(-((dx - 0.8) / 0.3) ** 2) + np.exp(-((dx + 0.8) / 0.3) ** 2)) - 0.05 * np.exp(-(dx / 0.4) ** 2))[b][:, None]
    for x0, y0, x1, y1, nx, ny in ARETES:
        d = (Fe.x - x0) * nx + (Fe.y - y0) * ny
        b = (d > 0) & (d < 0.7) & (Fe.x >= min(x0, x1) - 0.1) & (Fe.x <= max(x0, x1) + 0.1) & (Fe.y >= min(y0, y1) - 0.1) & (Fe.y <= max(y0, y1) + 0.1)
        Fe.rgb[b] *= 0.86
    def pied(x0, y0, x1, y1, nx, ny, portee=1.6, fond=0.7):
        d = (Fe.x - x0) * nx + (Fe.y - y0) * ny
        b = (d > -0.3) & (d < portee) & (Fe.x >= min(x0, x1) - 0.3) & (Fe.x <= max(x0, x1) + 0.3) & (Fe.y >= min(y0, y1) - 0.3) & (Fe.y <= max(y0, y1) + 0.3)
        Fe.rgb[b] *= (fond + (1 - fond) * np.clip(d / portee, 0, 1) ** 0.6)[b][:, None]
    for s in (-1, 1):
        (ya, yb, xa), (_, _, xs), (_, _, xn) = blocs[s]
        for q in ((s * xa, Y_BORD, s * xa, yb, -s, 0), (s * xs, yb, s * xs, T0, -s, 0), (s * xs, T0, s * (xs + FOND), T0, 0, 1), (s * xn, T1, s * (xs + FOND), T1, 0, -1),
                  (s * xn, T1, s * xn, FIN, -s, 0), (s * xn, FIN, s * PX, FIN, 0, 1), (s * PX, FIN, s * PX, PY, -s, 0), (s * (ew + 2.2), ey - ed - 10.4, s * (ew + 2.2), ey + ed + 2.2, s, 0)): pied(*q)
    pied(-PX, PY, PX, PY, 0, -1); pied(-ew - 2.2, ey - ed - 10.4, ew + 2.2, ey - ed - 10.4, 0, -1); pied(-ew - 2.2, ey + ed + 2.2, ew + 2.2, ey + ed + 2.2, 0, 1)
    Fe.bruit(9.0, 0.04, 11); Fe.bruit(2.6, 0.022, 12)
    util = (Fe.y <= PY + 3) & (np.abs(Fe.x) < 82)
    Fe.ombre[util] = O.a_l_ombre(Fe.x[util], Fe.y[util], 0.0)
    plein, demi, masq = Fe.plans()

    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})
    def dalle(x0, y0, x1, y1, z, dx=0.0):
        sol.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, 1), uv=[Fe.uv(x0 + dx, y0), Fe.uv(x1 + dx, y0), Fe.uv(x1 + dx, y1), Fe.uv(x0 + dx, y1)])
    for x0, y0, x1, y1, g in DAL:                                                # dessus d'abord (le plan caché derrière est rejeté par le test de profondeur)
        if g == 'p':                                                             # parvis : le socle de l'église le couvre ; derrière elle, la feuille est celle de la rue
            dalle(x0, y0, -15, 516, SLAB_H); dalle(15, y0, x1, 516, SLAB_H); dalle(-15, y0, 15, ey - ed - 2, SLAB_H)
            dalle(x0, 516, -ew - 2, y1, SLAB_H); dalle(ew + 2, 516, x1, y1, SLAB_H)
            dalle(-ew - 2, ey + ed + 2, 0, y1, SLAB_H, -15.5); dalle(0, ey + ed + 2, ew + 2, y1, SLAB_H, 15.5)
        else: dalle(x0, y0, x1, y1, SLAB_H)
    dalle(-RUE, Y_BORD, RUE, Y1, 0); dalle(-SW, Y1, SE, T0, 0); dalle(-xsw, T0, xse, T1, 0); dalle(-NW, T1, NE, FIN, 0)
    dalle(-PX, FIN, PX, PARVIS_Y, 0); dalle(-PX, PARVIS_Y, -PARVIS_X, PY, 0); dalle(PARVIS_X, PARVIS_Y, PX, PY, 0)
    bord = Bordures()
    for q in ARETES: bord.bord(*q)
    for x, y in ((-2.9, 232), (3.1, 262), (-5.2, 301), (2.2, 331), (0.5, 357), (-4, 392), (6, 428), (0, 469), (-38.5, 505), (38.5, 548)): bord.plaque(x, y, 0.4)
    peint = Peinture()
    for y, c in ((203.0, CH_S), (T0 - 4.0, CH_S), (T1 + 4.0, CH_N), (FIN - 5.0, CH_N)): peint.ruban((-c + 0.25, y), (c - 0.25, y), 2.0, True)
    for x in (-SW - 5.0, SE + 5.0): peint.ruban((x, T0 + 3.25), (x, T1 - 3.25), 2.0, True)
    for x in (-ROUTE_X + 0.25, PARVIS_X + 0.25): peint.ruban((x, 505.0), (x + ROUTE_X - PARVIS_X - 0.5, 505.0), 2.0, True)
    peint.ruban((0.0, 462.25), (0.0, PARVIS_Y - 0.25), 3.0, True)
    for xs_, y0, y1 in (((-4, 0, 4), 210.0, T0 - 12), ((-5, 0, 5), T1 + 10, FIN - 12)):
        y = y0
        while y < y1:
            for x in xs_: peint.ruban((x, y), (x, y + 3), 0.075)
            y += 10

    # ------------------------------------------------------------------ mobilier (cuit dans un maillage, inscrit dans `vie.mobilier`)
    solides, mobilier = [], []
    def solide(x, y, hw, hh, tag, z): solides.append({'x': round(x, 2), 'y': round(y, 2), 'hw': hw, 'hh': hh, 'tag': tag, 'z': z})
    def reverbere(x, y):
        F.prisme(x, y, 0.2, 0.16, 0, 0.25, 8, FONTE); F.prisme(x, y, 0.13, 0.1, 0.25, 1.0, 8, FONTE); F.prisme(x, y, 0.075, 0.055, 1.0, 4.0, 6, FONTE)
        F.prisme(x, y, 0.13, 0.13, 4.0, 4.1, 6, FONTE); F.prisme(x, y, 0.15, 0.27, 4.1, 4.62, 4, (236, 228, 200), rot=math.pi / 4)
        F.prisme(x, y, 0.33, 0.0, 4.62, 4.9, 4, FONTE, rot=math.pi / 4); F.prisme(x, y, 0.035, 0.0, 4.9, 5.12, 4, FONTE)
        solide(x, y, 0.16, 0.16, 'zone-reverbere', 5.0); mobilier.append(['reverbere', round(x, 2), round(y, 2), 0])
    def feu(x, y, sy):
        F.prisme(x, y, 0.09, 0.06, 0, 3.4, 6, (52, 54, 52)); F.bloc(x - 0.16, y - 0.13, x + 0.16, y + 0.13, 2.45, 3.4, (30, 32, 30), 'hbsnoe')
        yf = y + sy * 0.135
        for z, c in ((3.1, (96, 26, 22)), (2.82, (110, 84, 24)), (2.54, (70, 226, 128))): F.plan([(x - 0.09, yf, z - 0.09), (x + 0.09, yf, z - 0.09), (x + 0.09, yf, z + 0.09), (x - 0.09, yf, z + 0.09)], c, (0, sy, 0))
        solide(x, y, 0.1, 0.1, 'zone-feu', 3.4); mobilier.append(['feu', round(x, 2), round(y, 2), sy])
    def potelet(x, y):
        F.prisme(x, y, 0.06, 0.06, 0, 0.95, 6, (58, 44, 34)); F.prisme(x, y, 0.075, 0.0, 0.95, 1.06, 6, (58, 44, 34))
        solide(x, y, 0.07, 0.07, 'zone-potelet', 1.0); mobilier.append(['potelet', round(x, 2), round(y, 2), 0])
    k = 0
    for y in np.arange(212.0, T0 - 12, 24.0): reverbere((-1) ** k * (CH_S + 0.9), float(y)); reverbere(-(-1) ** k * (CH_S + 0.9), float(y) + 12); k += 1
    for y in np.arange(T1 + 14, FIN - 8, 24.0): reverbere(-(CH_N + 0.9), float(y)); reverbere(CH_N + 0.9, float(y) + 12)
    for s in (-1, 1):
        for y in (470.0, 500.0, 530.0, 560.0, 590.0): reverbere(s * (ROUTE_X + 0.9), y)
        for y in (PARVIS_Y + 1.5, 520.0, 566.0): reverbere(s * (PARVIS_X - 0.9), y)
        feu(s * (CH_S + 0.7), T0 - 6.6, -1); feu(s * (CH_N + 0.7), T1 + 6.6, 1); feu(s * (CH_N + 0.7), FIN - 7.6, -1)
        for i in range(3): potelet(s * (CH_S + 0.45), T0 - 0.4 - 1.5 * i); potelet(s * (CH_N + 0.45), T1 + 0.4 + 1.5 * i)
        # palissade de chantier au fond jouable de la rue transversale, séparateurs rouges et blancs devant
        xp = (SE + 12.4) if s > 0 else -(SW + 12.4)
        for i, y in enumerate(np.arange(T0 + 0.1, T1 - 0.1, 2.0)):
            F.bloc(min(xp, xp + s * 0.08), float(y), max(xp, xp + s * 0.08), min(T1 - 0.1, float(y) + 2.0), 0.12, 2.3, (112, 124, 118) if i % 2 else (126, 136, 128), 'hoe')
            F.bloc(min(xp - s * 0.1, xp), float(y) - 0.04, max(xp - s * 0.1, xp), float(y) + 0.04, 0, 2.42, (70, 76, 74), 'hsnoe')
        for i, y in enumerate(np.arange(T0 + 4.0, T1 - 4.5, 1.6)):
            F.bloc(min(xp - s * 1.4, xp - s * 0.9), float(y), max(xp - s * 1.4, xp - s * 0.9), float(y) + 1.5, 0, 0.9, (194, 58, 46) if i % 2 else (232, 230, 222), 'hsnoe')
    solide(ex, ey, ew + 2.2, ed + 2.2, 'zone-eglise', 30); solide(ex, ey - ed - 6.4, ew + 2.2, 4.2, 'zone-marches', 4)

    trottoirs = [[[round(x0, 2), round(y0, 2)], [round(x1, 2), round(y0, 2)], [round(x1, 2), round(y1, 2)], [round(x0, 2), round(y1, 2)]] for x0, y0, x1, y1, _ in DAL]
    mailles = [dict(nom='royale-sol', mat='z-sol', m=sol, ombre=1), dict(nom='royale-bordures', mat='z-bordure', m=bord, ombre=1),
               dict(nom='royale-peinture', mat='z-peinture', m=peint, ombre=1, ordre=-5),
               dict(nom='royale-murs', mat='z-mur', m=M.soleil), dict(nom='royale-murs-ombre', mat='z-mur-ombre', m=M.ombre),
               dict(nom='royale-pierre', mat='vcFlatP', m=P), dict(nom='royale-eglise', mat='vcFlatP', m=E), dict(nom='royale-mobilier', mat='vcFlat', m=F)]
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), rep=1, aniso=4),
                dict(nom='sol-m', l=Fe.W // 2, h=Fe.H // 2, c=4, data=masq.tobytes(), rep=1, aniso=1),
                dict(nom='facade', l=rgb.shape[1], h=rgb.shape[0], c=0, data=webp(rgb), rep=1, aniso=8, srgb=1, type='image/webp'),
                dict(nom='facade-m', l=masque.shape[1], h=masque.shape[0], c=4, data=masque.tobytes(), rep=1, aniso=4)]
    # l'ombre portée sur un mur tourné vers l'ouest (soleil.ts `ombreMur`, avec le gain de la pierre au soleil)
    nl_o = 0.92 * math.cos(math.atan(1 / 1.7))
    mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}),
            dict(nom='z-bordure', base='bordure', tex={'solCarte': 'sol'}), dict(nom='z-peinture', base='peinture', tex={'solCarte': 'sol', 'matMask': 'sol-m'}),
            dict(nom='z-mur', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}),
            dict(nom='z-mur-ombre', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=[round(v, 4) for v in ombre_mur(nl_o, PIERRE_SOLEIL)])]
    return solides, trottoirs, mailles, textures, mats, mobilier
