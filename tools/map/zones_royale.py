"""Rue Royale jusqu'à la Madeleine (T191, détail T260) : l'aspect de la zone, cuit hors ligne. Le plan des murs vient du relevé
OpenStreetMap (zones.py) ; cotes et ordonnances de `docs/details-royale-tuileries.md` (§ 2) ; chaussées, trottoirs, mobilier et
boutiques sont notre dessin d'après la rue réelle : aucune enseigne, aucune marque. Tout sort en données du paquet ; la page
n'apprend rien de cette rue.

Huit maillages : sol, bordures et peinture (matériaux du sol de la place, sur la feuille de sol de la zone), murs au soleil et
murs à l'ombre portée (matériau des murs vitrés, sur l'atlas de `zones_royale_facades.py` : façades, brisis, lucarnes), pierre
en relief (vcFlatP), église (`zones_royale_eglise.py`), mobilier, stores et souches (vcFlat). Les ombres portées sont cuites
pour le soleil de la place : couverture dans la feuille de sol, ligne d'ombre taillée dans les murs, teinte par face du relief.
"""
import math
import numpy as np
from zones_outils import (Bordures, Feuille, Maille, Murs, Ombres, Peinture, Relief, SLAB_H, PIERRE_SOLEIL, VERS_SOLEIL, lin, ombre_mur, webp)
import zones_royale_facades as A
import zones_royale_eglise as G

RUE, Y_BORD, Y_BLOC = 11.4, 172.0, 194.84        # demi-largeur entre les palais, bord de la place, fin des palais (palais.ts)
H_PAL, PROF = 24.0, 30.0                          # hauteur des palais ; profondeur des immeubles pour les ombres
# corniche, faîte du brisis, recul du faîte : rue au sud du carrefour (relevé : 16 m) ; immeubles du nord et de la place.
# Le lointain de la place porte les mêmes hauteurs (`ROYALE_HAUT`, client/src/lointain.ts) : rien ne saute au relais.
H_S, F_S, REC_S = 16.0, 19.5, 2.3
H_N, F_N, REC_N = 20.72, 24.2, 2.0
TOIT = 12.0                                       # profondeur du terrasson dessiné derrière le brisis
BORD_S, BORD_N = (8.7, 9.3), (13.4, 14.4)         # bordures de la chaussée (|x| ouest, x est) avant et après la rue Saint-Honoré
PLACE_X, PY = (64.8, 64.5), 663.0                 # fronts bâtis de la place de la Madeleine, façade qui la ferme au nord
ROUTE_X, SUD_Y, NORD_Y = (59.3, 59.0), 465.0, 658.0   # bordure des trottoirs des fronts, du sud et du nord de la place
ESP_X, ESP_Y0, ESP_Y1, PARVIS_X, PARVIS_Y = 50.0, 506.0, 648.0, 27.5, 490.0   # esplanade piétonne autour de l'église, son avancée
REBOND = 0.22                                     # part de soleil renvoyée au sol à l'ombre (`ROYALE_REBOND`, client/src/lointain.ts)
FOND = 60.0                                       # profondeur des rues transversales jusqu'à la façade qui les ferme
PLI_X, PLI_Y = 15.5, 516.0                        # au-delà de PLI_Y la feuille de sol repliée n'a que |x| > PLI_X (zones_outils.Feuille)
PIERRE, PIERRE_C = (225, 216, 198), (240, 235, 224)
PAVE, ENROBE, DALLE, PARVIS = (152, 148, 126), (146, 142, 134), (197, 194, 170), (212, 200, 180)   # teintes de la place (sol-texture.ts)
FONTE, ARDOISE, PLOMB, BRIQUE = (40, 46, 42), (92, 100, 114), (150, 156, 162), (164, 130, 110)
TOILES = [(30, 30, 34), (96, 26, 32), (26, 58, 46), (222, 214, 192), (32, 46, 86), (120, 30, 36)]


def construire(S):
    """S : relevé { y1, t0, t1, fin, sw, se, nw, ne }. Rend (solides, trottoirs, mailles, textures, matériaux, mobilier)."""
    Y1, T0, T1, FIN, SW, SE, NW, NE = S['y1'], S['t0'], S['t1'], S['fin'], S['sw'], S['se'], S['nw'], S['ne']
    COTES = {-1: dict(xs=SW, xn=NW, ks=BORD_S[0], kn=BORD_N[0], px=PLACE_X[0], rt=ROUTE_X[0]), 1: dict(xs=SE, xn=NE, ks=BORD_S[1], kn=BORD_N[1], px=PLACE_X[1], rt=ROUTE_X[1])}
    O = Ombres()
    # ------------------------------------------------------------------ occulteurs : palais, immeubles et leurs combles, église
    def immeuble(x0, y0, x1, y1, nx, ny, h, f, rec):
        """Volume d'un immeuble derrière sa façade (x0, y0)–(x1, y1) de normale (nx, ny) : corps jusqu'à la corniche, comble en retrait."""
        O.boite(x0, y0, x1 - nx * PROF, y1 - ny * PROF, 0, h); O.boite(x0 - nx * rec, y0 - ny * rec, x1 - nx * PROF, y1 - ny * PROF, 0, f)
    for s in (-1, 1): O.boite(s * RUE, 174.84, s * 105.5, Y1, 0, H_PAL)
    FACADES = []                                                             # (x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes du comble)
    for s in (-1, 1):
        c = COTES[s]; xs, xn, px = c['xs'], c['xn'], c['px']; g = 1 if s > 0 else 0
        FACADES += [(s * RUE, Y_BLOC, s * RUE, Y1, -s, 0, 'P', 1, 0, (0, 0)), (s * RUE, Y1, s * xs, Y1, 0, 1, 'P', 0, 0, (0, 0)),   # flanc du palais et son redan
                    (s * xs, Y1, s * xs, T0, -s, 0, 'S', 2, g, (0, 1)), (s * xs, T0, s * (xs + FOND), T0, 0, 1, 'S', 1, 0, (1, 0)),   # rue au sud, flanc de la rue Saint-Honoré
                    (s * xn, T1, s * (xs + FOND), T1, 0, -1, 'N', 1, 0, (1, 0)), (s * (xs + FOND), T0 - 5, s * (xs + FOND), T1 + 5, -s, 0, 'N', 0, 0, (0, 0)),
                    (s * xn, T1, s * xn, FIN, -s, 0, 'N', 2, 2 + g, (1, 1)), (s * xn, FIN, s * px, FIN, 0, 1, 'N', 1, 0, (1, 0)),
                    (s * px, FIN, s * px, PY, -s, 0, 'N', 2, 4 + g, (0, 0))]
    FACADES += [(-PLACE_X[0], PY, PLACE_X[1], PY, 0, -1, 'N', 2, 6, (0, 0))]
    for x0, y0, x1, y1, nx, ny, genre, *_ in FACADES:
        if genre == 'S': immeuble(x0, y0, x1, y1, nx, ny, H_S, F_S, REC_S)
        elif genre == 'N': immeuble(x0, y0, x1, y1, nx, ny, H_N, F_N, REC_N)
    G.occulteurs(O)

    # ------------------------------------------------------------------ atlas de façade, murs, relief de pierre
    rgb, masque = A.atlas_rue()
    AL, AH = A.AL, A.AH
    M = Murs(O, AL, AH); P = Relief(O, PIERRE_SOLEIL); F = Relief(O)
    # l'église a son maillage : dos à elle (regard vers la place, où chaque triangle compte), elle sort du champ et n'est pas dessinée
    E = Relief(O, PIERRE_SOLEIL)

    def facade(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes):
        """Mur texturé d'une rangée de l'atlas, son relief et son comble. Genres : 'S' la rue au sud (16 m, brisis d'ardoise à
        lucarnes), 'N' immeubles du nord et de la place (rangée provisoire), 'P' flanc des palais (même rangée, 24 m, sans comble).
        Relief : 2 = bandeaux, corniche, balcons, stores ; 1 = bandeaux et corniche ; 0 = mur nu."""
        L = math.hypot(x1 - x0, y1 - y0); tx, ty = (x1 - x0) / L, (y1 - y0) / L
        p = lambda s, pr, z: (x0 + tx * s + nx * pr, y0 + ty * s + ny * pr, z)
        face = 'o' if nx < 0 else 'e' if nx > 0 else 's' if ny < 0 else 'n'
        sud = genre == 'S'; h, f, rec = (H_S, F_S, REC_S) if sud else (H_N, F_N, REC_N) if genre == 'N' else (H_PAL, 0, 0)
        za = A.Z_SUD if sud else A.Z_NORD
        # la porte cochère du module (travée 2) tombe à 30,9 m du début de la rue, comme celles du relevé à l'est
        u0 = (2.5 * A.TRAVEE - 30.9) % AL if sud and relief == 2 else 0.0
        soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.02
        def quad(m, s0, s1, pa, za_, pb, zb_, va, vb, n=None):
            m.face([p(s0, pa, za_), p(s1, pa, za_), p(s1, pb, zb_), p(s0, pb, zb_)], n or (nx, ny, 0), uv=[((u0 + s0) / AL, va), ((u0 + s1) / AL, va), ((u0 + s1) / AL, vb), ((u0 + s0) / AL, vb)])
        # mur par tronçons d'un module : un seul quadrilatère s'il est tout au soleil ou dans son ombre propre, sinon taillé le long de l'ombre
        sa = 0.0
        while sa < L - 1e-6:
            sb = min(L, sa + AL)
            gs, gz = np.meshgrid(np.linspace(sa + 0.2, sb - 0.2, 14), np.linspace(0.3, h - 0.3, 9))
            if soleil and O.a_l_ombre(x0 + tx * gs + nx * 0.06, y0 + ty * gs + ny * 0.06, gz).any():
                xa, ya = x0 + tx * sa, y0 + ty * sa; xb, yb = x0 + tx * sb, y0 + ty * sb
                M.mur(xa, ya, xb, yb, nx, ny, h, u0=u0 + sa, v0=za / AH, v1=(za + h) / AH)
            else: quad(M.soleil, sa, sb, 0, 0, 0, h, za / AH, (za + h) / AH)
            sa = sb
        def saillie(m, s0, s1, z0, z1, pr, c, faces='hb', k=1.0, p0=0.0):
            xa, ya = x0 + tx * s0 + nx * p0, y0 + ty * s0 + ny * p0; xb, yb = x0 + tx * s1 + nx * pr, y0 + ty * s1 + ny * pr
            m.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, faces + face, k)
        bouts = 'sn' if ny == 0 else 'oe'
        if relief and genre != 'P':
            sa = 0.0
            while sa < L - 1e-6:                                                 # bandeaux et corniche par tronçons (l'ombre portée se cuit par face)
                sb = min(L, sa + AL); fb = 'hb' + (bouts if sa == 0 or sb == L else '')
                if sud:
                    saillie(P, sa, sb, 6.7, 6.95, 0.16, PIERRE_C, fb); saillie(P, sa, sb, 15.45, 15.62, 0.24, PIERRE, 'b' + fb[2:]); saillie(P, sa, sb, 15.62, 16.02, 0.6, PIERRE_C, fb)
                else:
                    saillie(P, sa, sb, 20.3, 20.44, 0.28, PIERRE, 'b' + fb[2:]); saillie(P, sa, sb, 20.44, 20.72, 0.55, PIERRE_C, fb)
                    saillie(P, sa, sb, 4.04, 4.22, 0.55, PIERRE_C, fb); saillie(P, sa, sb, 15.57, 15.75, 0.48, PIERRE_C, fb)
                sa = sb
            if not sud:                                                          # garde-corps des deux balcons filants, à la rive de la dalle
                for z, pr in ((4.22, 0.5), (15.75, 0.43)):
                    M.mur(x0 + nx * pr, y0 + ny * pr, x1 + nx * pr, y1 + ny * pr, nx, ny, z + 0.95, z0=z, v0=(A.Z_FER + 0.02) / AH, v1=(A.Z_FER + 0.97) / AH)
        if relief == 2:                                                          # stores de boutique : toile inclinée et lambrequin, sans inscription
            pas = A.TRAVEE if sud else AL / 8
            for i in range(int((L + u0) / pas) + 1):
                sc = (i + 0.5) * pas - u0; hz = (i * 7919 + graine * 104729) % 97 / 97.0
                if sc < 1.6 or sc > L - 1.6 or (sud and i % 2 == 0) or (not sud and i % 4 == 3) or hz > (0.6 if sud else 0.42): continue
                c = TOILES[(i * 5 + graine) % len(TOILES)]; a, b = sc - 1.25, sc + 1.25; zt = 3.56 if sud else 3.42
                F.plan([p(a, 0.02, zt), p(b, 0.02, zt), p(b, 1.25, zt - 0.56), p(a, 1.25, zt - 0.56)], c, (nx, ny, 2))
                F.plan([p(a, 0.02, zt - 0.02), p(b, 0.02, zt - 0.02), p(b, 1.25, zt - 0.58), p(a, 1.25, zt - 0.58)], c, (-nx, -ny, -2), 0.6)
                F.plan([p(a, 1.25, zt - 0.56), p(b, 1.25, zt - 0.56), p(b, 1.25, zt - 0.8), p(a, 1.25, zt - 0.8)], c, (nx, ny, 0), 0.9)
                for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, 0.02, zt), p(s_, 1.25, zt - 0.56), p(s_, 1.25, zt - 0.8)], c, v, 0.8)
        if genre == 'P': return
        # --- comble : brisis (ardoise à lucarnes au sud, zinc ailleurs), terrasson, pignons, souches de cheminée
        zb, hb = (A.Z_ARDOISE, A.H_ARDOISE) if sud else (A.Z_ZINC, A.H_ZINC)
        c0, c1 = coupes; pente = (nx * 0.87, ny * 0.87, 0.5)
        M.soleil.face([p(0, -0.3, h + 0.02), p(L, -0.3, h + 0.02), p(L - c1 * rec, -rec, f), p(c0 * rec, -rec, f)], pente,
                      uv=[(u0 / AL, zb / AH), ((u0 + L) / AL, zb / AH), ((u0 + L - c1 * rec) / AL, (zb + hb) / AH), ((u0 + c0 * rec) / AL, (zb + hb) / AH)])
        M.soleil.face([p(c0 * rec, -rec, f), p(L - c1 * rec, -rec, f), p(L - c1 * rec, -TOIT, f), p(c0 * rec, -TOIT, f)], (0, 0, 1),
                      uv=[(0, A.Z_ZINC / AH), (L / AL, A.Z_ZINC / AH), (L / AL, (A.Z_ZINC + A.H_ZINC) / AH), (0, (A.Z_ZINC + A.H_ZINC) / AH)])
        for bout, coupe, v in ((0.0, c0, (-tx, -ty, 0)), (L, c1, (tx, ty, 0))):   # pignon de pierre là où le comble ne tourne pas
            if not coupe: P.plan([p(bout, -0.3, h), p(bout, -rec, f), p(bout, -TOIT, f), p(bout, -TOIT, h)], PIERRE, v, 0.92)
        if sud:                                                                  # lucarnes en relief : face sur l'atlas, joues d'ardoise, dessus de plomb
            for i in range(int((L + u0) / A.TRAVEE) + 1):
                sc = (i + 0.5) * A.TRAVEE - u0
                if sc < 1.2 + c0 * rec or sc > L - 1.2 - c1 * rec: continue
                a, b, z0, z1 = sc - 0.95, sc + 0.95, h + 0.12, h + 2.72; pr0 = -0.36; pr1 = -(0.3 + (z1 - h) * (rec - 0.3) / (f - h))
                quad(M.soleil, a, b, pr0, z0, pr0, z1, (zb + 0.1) / AH, (zb + 2.84) / AH)
                for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, pr0, z0), p(s_, pr0, z1 - 0.5), p(s_, pr1, z1 - 0.5)], ARDOISE, v, 0.9)
                F.plan([p(a + 0.1, pr0, z1 - 0.55), p(b - 0.1, pr0, z1 - 0.55), p(b - 0.1, pr1, z1 - 0.5), p(a + 0.1, pr1, z1 - 0.5)], PLOMB, (0, 0, 1))
        k = 0; sc = (AL / 2 - u0) % (AL / 2)
        while sc < L - 1.0:                                                      # souches de brique et de pierre en travers du toit, aux mitoyens
            if sc > 1.0 + c0 * rec:
                hs = f + 2.3 + 0.7 * ((k * 53 + graine * 17) % 7) / 7; q = [p(sc - 0.42, -rec - 0.2, 0), p(sc + 0.42, -rec - 2.9, 0)]
                xa, xb, ya, yb = min(q[0][0], q[1][0]), max(q[0][0], q[1][0]), min(q[0][1], q[1][1]), max(q[0][1], q[1][1])
                F.bloc(xa, ya, xb, yb, f - 0.6, hs, BRIQUE, 'snoe'); F.bloc(xa - 0.08, ya - 0.08, xb + 0.08, yb + 0.08, hs, hs + 0.22, (214, 206, 190), 'hbsnoe')
                for j in range(3):
                    q = p(sc, -rec - 0.6 - j * 0.95, 0); F.prisme(q[0], q[1], 0.15, 0.12, hs + 0.22, hs + 0.75, 5, (172, 124, 100))
            sc += AL / 2; k += 1

    for q in FACADES: facade(*q)
    solides, mobilier = [], []
    def solide(x, y, hw, hh, tag, z): solides.append({'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z})
    G.eglise(E, solide)

    # ------------------------------------------------------------------ sol : dallages surélevés, chaussée pavée, feuille peinte
    rect = lambda x0, y0, x1, y1: [(min(x0, x1), min(y0, y1)), (max(x0, x1), min(y0, y1)), (max(x0, x1), max(y0, y1)), (min(x0, x1), max(y0, y1))]
    DAL, ARETES = [], []                 # dallages (polygone convexe, genre) ; arêtes de bordure [x0, y0, x1, y1, nx, ny] (normale vers la chaussée)
    for s in (-1, 1):
        c = COTES[s]; xs, xn, ks, kn, px, rt = c['xs'], c['xn'], c['ks'], c['kn'], c['px'], c['rt']
        DAL += [(rect(s * ks, Y_BORD, s * RUE, Y1), 'g'), (rect(s * ks, Y1, s * xs, T0 + 3), 'g'), (rect(s * xs, T0, s * (xs + FOND), T0 + 3), 'g'), (rect(s * xn, T1 - 3, s * (xs + FOND), T1), 'g'),
                (rect(s * kn, T1 - 3, s * xn, FIN), 'g'), (rect(s * kn, FIN, s * px, SUD_Y), 'g'), (rect(s * rt, SUD_Y, s * px, NORD_Y), 'g'),
                ([(s * 51.0, 471.5), (s * 37.0, 471.5), (s * 51.0, 484.5)], 'g')]                        # refuge triangulaire du sud de la place
        ARETES += [(s * ks, Y_BORD, s * ks, T0 + 3, -s, 0), (s * RUE, Y_BORD, s * ks, Y_BORD, 0, -1), (s * (xs + FOND), T0 + 3, s * ks, T0 + 3, 0, 1),
                   (s * (xs + FOND), T1 - 3, s * kn, T1 - 3, 0, -1), (s * kn, T1 - 3, s * kn, SUD_Y, -s, 0), (s * kn, SUD_Y, s * rt, SUD_Y, 0, 1), (s * rt, SUD_Y, s * rt, NORD_Y, -s, 0),
                   (s * PLI_X, NORD_Y, s * rt, NORD_Y, 0, -1), (s * PARVIS_X, PARVIS_Y, s * PARVIS_X, ESP_Y0, s, 0), (s * PARVIS_X, ESP_Y0, s * ESP_X, ESP_Y0, 0, -1),
                   (s * ESP_X, ESP_Y0, s * ESP_X, ESP_Y1, s, 0), (s * PLI_X, ESP_Y1, s * ESP_X, ESP_Y1, 0, 1),
                   (s * 51.0, 471.5, s * 37.0, 471.5, 0, -1), (s * 51.0, 471.5, s * 51.0, 484.5, s, 0), (s * 37.0, 471.5, s * 51.0, 484.5, -s * 0.68, 0.73)]
    DAL += [(rect(-PLACE_X[0], NORD_Y, PLACE_X[1], PY), 'g'), (rect(-PARVIS_X, PARVIS_Y, PARVIS_X, ESP_Y0), 'p'), (rect(-ESP_X, ESP_Y0, ESP_X, ESP_Y1), 'p')]
    ARETES += [(-PARVIS_X, PARVIS_Y, PARVIS_X, PARVIS_Y, 0, -1)]
    Fe = Feuille(lambda x, yb: (yb <= PY + 2) & (np.abs(x) > PLI_X - 0.5), PAVE)
    Fe.masque[:] = (255, 0, 0, 0)                                                # pavés en éventail de la place (canal rouge), sans poli
    def dans(poly):
        m = np.ones(Fe.x.shape, bool); n = len(poly)
        sens = np.sign(sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)))
        for i in range(n):
            (xa, ya), (xb, yb) = poly[i], poly[(i + 1) % n]; m &= ((xb - xa) * (Fe.y - ya) - (yb - ya) * (Fe.x - xa)) * sens >= 0
        return m
    # enrobé : carrefour Saint-Honoré et ses branches, contre-allées de l'esplanade le long de l'église
    for q in (rect(-SW - FOND, T0, SE + FOND, T1),): m = dans(q); Fe.rgb[m] = ENROBE; Fe.masque[m] = (0, 0, 255, 0)
    route = Fe.masque[..., 0] == 255
    # traces de roues polies et plus claires, film gras entre elles (deux files par sens)
    for y0, y1, voies in ((Y_BORD - 2, T0, (-6.4, -2.4, 3.0, 7.0)), (T1, SUD_Y + 6, (-10.6, -6.6, -2.6, 3.0, 7.0, 11.0))):
        b = (Fe.y >= y0) & (Fe.y < y1) & route
        for v in voies:
            dx = Fe.x - v; tr = np.exp(-((dx - 0.8) / 0.3) ** 2) + np.exp(-((dx + 0.8) / 0.3) ** 2)
            Fe.rgb[b] *= (1 + 0.06 * tr - 0.04 * np.exp(-(dx / 0.4) ** 2))[b][:, None]
            Fe.masque[..., 3] = np.where(b, np.maximum(Fe.masque[..., 3], np.clip(tr * 190, 0, 190).astype(np.uint8)), Fe.masque[..., 3])
    for poly, g in DAL:
        m = dans(poly); Fe.rgb[m] = PARVIS if g == 'p' else DALLE; Fe.masque[m] = (0, 255, 0, 0)
    for s in (-1, 1):
        m = dans(rect(s * 28.6, ESP_Y0 + 2, s * 34.6, ESP_Y1 - 2)); Fe.rgb[m] = ENROBE; Fe.masque[m] = (0, 0, 255, 0)
    for x0, y0, x1, y1, nx, ny in ARETES:                                        # caniveau sali au pied des bordures
        d = (Fe.x - x0) * nx + (Fe.y - y0) * ny
        b = (d > 0) & (d < 0.7) & (Fe.x >= min(x0, x1) - 0.1) & (Fe.x <= max(x0, x1) + 0.1) & (Fe.y >= min(y0, y1) - 0.1) & (Fe.y <= max(y0, y1) + 0.1)
        Fe.rgb[b] *= 0.88
    def pied(x0, y0, x1, y1, nx, ny, portee=1.6, fond=0.74):                     # pied des façades et du podium assombri (contact)
        d = (Fe.x - x0) * nx + (Fe.y - y0) * ny
        b = (d > -0.3) & (d < portee) & (Fe.x >= min(x0, x1) - 0.3) & (Fe.x <= max(x0, x1) + 0.3) & (Fe.y >= min(y0, y1) - 0.3) & (Fe.y <= max(y0, y1) + 0.3)
        Fe.rgb[b] *= (fond + (1 - fond) * np.clip(d / portee, 0, 1) ** 0.6)[b][:, None]
    for x0, y0, x1, y1, nx, ny, *_ in FACADES: pied(x0, y0, x1, y1, nx, ny)
    for s in (-1, 1): pied(s * G.PODIUM_X, G.MARCHES_Y0, s * G.PODIUM_X, 2 * G.CY - G.MARCHES_Y0, s, 0)
    pied(-G.PODIUM_X, G.MARCHES_Y0, G.PODIUM_X, G.MARCHES_Y0, 0, -1, 1.0, 0.82); pied(-G.PODIUM_X, 2 * G.CY - G.MARCHES_Y0, G.PODIUM_X, 2 * G.CY - G.MARCHES_Y0, 0, 1, 1.0, 0.82)
    Fe.bruit(9.0, 0.04, 11); Fe.bruit(2.6, 0.022, 12)
    util = (Fe.y <= PY + 3) & (np.abs(Fe.x) < 82)
    Fe.ombre[util] = O.a_l_ombre(Fe.x[util], Fe.y[util], 0.0) * (1 - REBOND)
    plein, demi, masq = Fe.plans()

    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})
    def nappe(poly, z, dx=0.0): sol.face([(x, y, z) for x, y in poly], (0, 0, 1), uv=[Fe.uv(x + dx, y) for x, y in poly])
    def dalle(x0, y0, x1, y1, z):
        """Rectangle de sol. Au-delà de `PLI_Y` la feuille repliée n'a pas |x| < `PLI_X` (c'est la rue, 344 m plus au sud) : sous
        l'église rien n'est posé, et derrière elle le sol lit la feuille décalée d'une demi-largeur vers le dehors."""
        if y1 <= PLI_Y or x1 <= -PLI_X or x0 >= PLI_X: nappe(rect(x0, y0, x1, y1), z); return
        if y0 < PLI_Y: dalle(x0, y0, x1, PLI_Y, z); y0 = PLI_Y
        if x0 < -PLI_X: nappe(rect(x0, y0, -PLI_X, y1), z)
        if x1 > PLI_X: nappe(rect(PLI_X, y0, x1, y1), z)
        ya = max(y0, 2 * G.CY - G.MARCHES_Y0)
        if ya < y1:
            if x0 < 0: nappe(rect(max(x0, -PLI_X), ya, min(x1, 0.0), y1), z, -PLI_X)
            if x1 > 0: nappe(rect(max(x0, 0.0), ya, min(x1, PLI_X), y1), z, PLI_X)
    for poly, g in DAL:                                                          # dessus d'abord (le plan caché derrière est rejeté par le test de profondeur)
        if len(poly) == 4: dalle(poly[0][0], poly[0][1], poly[2][0], poly[2][1], SLAB_H)
        else: nappe(poly, SLAB_H)
    xsw, xse = SW + FOND, SE + FOND
    dalle(-RUE, Y_BORD, RUE, Y1, 0); dalle(-SW, Y1, SE, T0, 0); dalle(-xsw, T0, xse, T1, 0); dalle(-NW, T1, NE, FIN, 0); dalle(-PLACE_X[0], FIN, PLACE_X[1], PY, 0)
    bord = Bordures()
    for q in ARETES: bord.bord(*q)
    for x, y in ((-2.9, 232), (3.1, 262), (-5.2, 301), (2.2, 331), (0.5, 357), (-4, 392), (6, 428), (0, 469), (-54.5, 520), (54.5, 548)): bord.plaque(x, y, 0.4)
    # peinture : passages piétons du relevé (y 346, 374,5, 454 ; branches de la rue Saint-Honoré à x −16 et 21,5), axe en tirets,
    # tirets à 3 m des bordures
    peint = Peinture()
    for y, (ko, ke) in ((T0 - 2.6, BORD_S), (T1 + 9.0, BORD_N), (FIN - 2.0, BORD_N)): peint.ruban((-ko + 0.3, y), (ke - 0.3, y), 2.0, True)
    for x in (-16.0, 21.5): peint.ruban((x, T0 + 3.3), (x, T1 - 3.3), 2.0, True)
    peint.ruban((0.0, PARVIS_Y - 12.0), (0.0, PARVIS_Y - 0.3), 2.5, True)
    for (ko, ke), y0, y1 in ((BORD_S, Y_BORD + 6, T0 - 8), (BORD_N, T1 + 14, FIN - 6)):
        y = y0
        while y < y1:
            peint.ruban((0.3, y), (0.3, y + 3), 0.075)
            for x in (-ko + 3.0, ke - 3.0): peint.ruban((x, y), (x, y + 1.5), 0.06); peint.ruban((x, y + 5), (x, y + 6.5), 0.06)
            y += 10

    # ------------------------------------------------------------------ mobilier (cuit dans un maillage, inscrit dans `vie.mobilier`)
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
    for s in (-1, 1):
        c = COTES[s]; ks, kn, rt = c['ks'], c['kn'], c['rt']
        for y in np.arange(212.0 + (6 if s > 0 else 0), T0 - 10, 26.0): reverbere(s * (ks + 0.9), float(y))
        for y in np.arange(T1 + 14 + (6 if s > 0 else 0), FIN - 6, 26.0): reverbere(s * (kn + 0.9), float(y))
        for y in (476.0, 506.0, 536.0, 566.0, 596.0, 626.0): reverbere(s * (rt + 0.9), y)
        for y in (ESP_Y0 + 2.0, 540.0, 580.0, 620.0): reverbere(s * (ESP_X - 0.9), y)
        feu(s * (ks + 0.7), T0 - 5.6, -1); feu(s * (kn + 0.7), T1 + 5.6, 1); feu(s * (kn + 0.7), FIN - 5.0, -1)
        for i in range(3): potelet(s * (ks + 0.45), T0 - 0.4 - 1.5 * i); potelet(s * (kn + 0.45), T1 + 0.4 + 1.5 * i)
        # palissade de chantier au fond jouable de la rue transversale, séparateurs rouges et blancs devant
        xp = (SE + 12.4) if s > 0 else -(SW + 12.4)
        for i, y in enumerate(np.arange(T0 + 0.1, T1 - 0.1, 2.0)):
            F.bloc(min(xp, xp + s * 0.08), float(y), max(xp, xp + s * 0.08), min(T1 - 0.1, float(y) + 2.0), 0.12, 2.3, (112, 124, 118) if i % 2 else (126, 136, 128), 'hoe')
            F.bloc(min(xp - s * 0.1, xp), float(y) - 0.04, max(xp - s * 0.1, xp), float(y) + 0.04, 0, 2.42, (70, 76, 74), 'hsnoe')
        for i, y in enumerate(np.arange(T0 + 4.0, T1 - 4.5, 1.6)):
            F.bloc(min(xp - s * 1.4, xp - s * 0.9), float(y), max(xp - s * 1.4, xp - s * 0.9), float(y) + 1.5, 0, 0.9, (194, 58, 46) if i % 2 else (232, 230, 222), 'hsnoe')

    trottoirs = [[[round(x, 2), round(y, 2)] for x, y in poly] for poly, _ in DAL]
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
