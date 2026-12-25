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
from zones_outils import (Bordures, Feuille, Maille, Murs, Ombres, Peinture, Relief, ReliefRenvoi, SLAB_H, PIERRE_SOLEIL, VERS_SOLEIL, lin, ombre_mur, webp)
import zones_royale_facades as A
import zones_royale_eglise as G

RUE, Y_BORD, Y_BLOC = 11.4, 172.0, 194.84        # demi-largeur entre les palais, bord de la place, fin des palais (palais.ts)
H_PAL, PROF = 24.0, 30.0                          # hauteur des palais ; profondeur des immeubles pour les ombres
# corniche, faîte du brisis, recul du faîte de la rue au sud du carrefour (relevé : 16 m). Le lointain de la place porte les mêmes
# hauteurs (`ROYALE_HAUT`, client/src/lointain.ts), et pour le nord la moyenne des immeubles d'ici : rien ne saute au relais.
H_S, F_S, REC_S = 16.0, 19.5, 2.3
REC_N, COMBLE_N = 2.0, 3.3                        # immeubles du nord et de la place : recul et hauteur du comble
# Immeubles du pâté nord de la rue, du relevé (§ 2.3) : (y de, y à, étages), côté ouest puis est ; ailleurs ils sont tirés au sort
ETAGES_NORD = {2: [(365, 397, 6), (397, 415, 7), (415, 427, 6), (427, 433, 6), (433, 443, 6), (443, 457, 4)],
               3: [(365, 384, 5), (384, 398, 6), (398, 411, 7), (411, 425, 6), (425, 439, 5), (439, 457, 7)]}
TOIT = 12.0                                       # profondeur du terrasson dessiné derrière le brisis
BORD_S, BORD_N = (8.7, 9.3), (13.4, 14.4)         # bordures de la chaussée (|x| ouest, x est) avant et après la rue Saint-Honoré
PLACE_X, PY = (64.8, 64.5), 663.0                 # fronts bâtis de la place de la Madeleine, façade qui la ferme au nord
ROUTE_X, SUD_Y, NORD_Y = (59.3, 59.0), 465.0, 658.0   # bordure des trottoirs des fronts, du sud et du nord de la place
ESP_X, ESP_Y0, ESP_Y1, PARVIS_X, PARVIS_Y = 50.0, 506.0, 648.0, 27.5, 490.0   # esplanade piétonne autour de l'église, son avancée
REBOND = 0.4                                      # part de soleil renvoyée au sol à l'ombre (`ROYALE_REBOND`, client/src/lointain.ts)
FOND = 85.0                                       # profondeur des rues transversales jusqu'à la façade qui les ferme
PLI_X, PLI_Y = 15.5, 516.0                        # au-delà de PLI_Y la feuille de sol repliée n'a que |x| > PLI_X (zones_outils.Feuille)
PIERRE, PIERRE_C = (211, 200, 177), (228, 218, 198)
# Lumière chaude renvoyée par les façades au soleil vers les murs qui n'en ont pas (T271) : gain de l'éclairage d'ambiance, par canal
RENVOI = (2.3, 1.95, 1.6)
CLARTE, CLARTE_Y = 1.24, (176.0, 204.0)           # sol de la rue plus clair que l'enrobé de la place : rampe de y à y, pour ne rien montrer à la porte
PAVE, ENROBE, DALLE, PARVIS = (152, 148, 126), (146, 142, 134), (184, 179, 158), (200, 187, 164)   # teintes de la place (sol-texture.ts)
FER_N = (30, 31, 35)
FONTE, ARDOISE, PLOMB, BRIQUE = (40, 46, 42), (92, 100, 114), (150, 156, 162), (164, 130, 110)
TOILES = [(30, 30, 34), (96, 26, 32), (26, 58, 46), (222, 214, 192), (32, 46, 86), (120, 30, 36)]


def haut_maison(etages): return A.RDC + A.ETAGE * (etages - 1) + 0.1


def maisons(y0, L, genre, graine):
    """Immeubles d'une façade du nord ou de la place : [(s0, s1, hauteur, dessin de l'atlas)] le long du mur."""
    if genre == 'P': return [(0.0, L, H_PAL, 0)]
    if graine in ETAGES_NORD:
        r = [(max(0.0, ya - y0), min(L, yb - y0), e) for ya, yb, e in ETAGES_NORD[graine]]; r[-1] = (r[-1][0], L, r[-1][2])
        return [(a, b, haut_maison(e), (i + graine) % 3) for i, (a, b, e) in enumerate(r)]
    larg, et, r, sa, i = [18.4, 13.8, 20.7, 16.1, 23.0, 11.5], [6, 7, 6, 5, 7, 6, 5], [], 0.0, graine
    while sa < L - 1e-6:
        sb = sa + larg[i % len(larg)]
        if L - sb < 9.0: sb = L
        r.append((sa, sb, haut_maison(et[(i * 3 + graine) % len(et)]), i % 3)); sa = sb; i += 1
    return r


def construire(S):
    """S : relevé { y1, t0, t1, fin, sw, se, nw, ne }. Rend (solides, trottoirs, mailles, textures, matériaux, mobilier, copies)."""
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
    for x0, y0, x1, y1, nx, ny, genre, _, graine, _ in FACADES:
        L = math.hypot(x1 - x0, y1 - y0); tx, ty = (x1 - x0) / L, (y1 - y0) / L
        if genre == 'S': immeuble(x0, y0, x1, y1, nx, ny, H_S, F_S, REC_S)
        elif genre == 'N':
            for sa, sb, h, _ in maisons(y0, L, genre, graine): immeuble(x0 + tx * sa, y0 + ty * sa, x0 + tx * sb, y0 + ty * sb, nx, ny, h, h + COMBLE_N, REC_N)
    G.occulteurs(O)

    # ------------------------------------------------------------------ atlas de façade, murs, relief de pierre
    rgb, masque = A.atlas_rue()
    AL, AH = A.AL, A.AH
    M = Murs(O, AL, AH); P = ReliefRenvoi(O, PIERRE_SOLEIL, RENVOI, REBOND); F = ReliefRenvoi(O, (1, 1, 1), RENVOI, REBOND)
    MUR_SOLEIL, MUR_DOS = M.soleil, Maille(M.soleil.attrs, M.soleil.fixes)       # murs au soleil ; murs qui lui tournent le dos
    # l'église a son maillage : dos à elle (regard vers la place, où chaque triangle compte), elle sort du champ et n'est pas dessinée
    E = ReliefRenvoi(O, PIERRE_SOLEIL, RENVOI, REBOND)

    def facade(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes):
        """Mur texturé d'une rangée de l'atlas, son relief et son comble. Genres : 'S' la rue au sud du carrefour (une ordonnance de
        16 m, brisis d'ardoise à lucarnes), 'N' immeubles distincts du nord et de la place (`maisons`), 'P' flanc des palais (24 m,
        sans comble). Relief : 2 = bandeaux, corniche, balcons, devantures en applique, stores ; 1 = bandeaux et corniche ; 0 = mur nu."""
        L = math.hypot(x1 - x0, y1 - y0); tx, ty = (x1 - x0) / L, (y1 - y0) / L
        p = lambda s, pr, z: (x0 + tx * s + nx * pr, y0 + ty * s + ny * pr, z)
        face = 'o' if nx < 0 else 'e' if nx > 0 else 's' if ny < 0 else 'n'; bouts = 'sn' if ny == 0 else 'oe'
        soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.02
        M.soleil = MUR_SOLEIL if soleil else MUR_DOS
        def quad(sa, sb, pa, za, pb, zb, ua, ub, va, vb, n=None):
            M.soleil.face([p(sa, pa, za), p(sb, pa, za), p(sb, pb, zb), p(sa, pb, zb)], n or (nx, ny, 0), uv=[(ua / AL, va / AH), (ub / AL, va / AH), (ub / AL, vb / AH), (ua / AL, vb / AH)])
        def decoupe(pts, pr, u0, z0):
            """Morceau de façade avancé de `pr`, qui relit l'atlas à sa place : [(s, z)] le long du mur."""
            M.soleil.face([p(s_, pr, z) for s_, z in pts], (nx, ny, 0), uv=[((u0 + s_) / AL, (z0 + z) / AH) for s_, z in pts])
        def chambranle(sc, w, z0, z1, u0, v0, pr=0.09, lg=0.17, corniche=False):
            """Encadrement de fenêtre en relief (T271) : cadre avancé, ses retours vers la baie, appui et corniche en saillie."""
            a, b = sc - w, sc + w; zb = z0 - 0.02
            for q in ([(a - lg, zb), (a, zb), (a, z1), (a - lg, z1 + lg)], [(b, zb), (b + lg, zb), (b + lg, z1 + lg), (b, z1)], [(a, z1), (b, z1), (b + lg, z1 + lg), (a - lg, z1 + lg)]): decoupe(q, pr, u0, v0)
            for s_, v in ((a, (tx, ty, 0)), (b, (-tx, -ty, 0))): P.plan([p(s_, 0, zb), p(s_, pr, zb), p(s_, pr, z1), p(s_, 0, z1)], PIERRE, v)
            P.plan([p(a, 0, z1), p(b, 0, z1), p(b, pr, z1), p(a, pr, z1)], PIERRE, (0, 0, -1))
            saillie(P, a - 0.26, b + 0.26, z0 - 0.19, z0 - 0.02, 0.2, PIERRE_C, 'hb' + bouts)
            if corniche: saillie(P, a - 0.36, b + 0.36, z1 + 0.31, z1 + 0.5, 0.3, PIERRE_C, 'hb' + bouts)
        def archivolte(sc, ray, zs, u0, v0, pr=0.12, lg=0.26, n=9):
            """Archivolte et piédroits en relief d'une baie en plein cintre, avec l'intrados."""
            C = [(sc - ray, 0.66)] + [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)] + [(sc + ray, 0.66)]
            D = [(sc - ray - lg, 0.66)] + [(sc - math.cos(math.pi * k / n) * (ray + lg), zs + math.sin(math.pi * k / n) * (ray + lg)) for k in range(n + 1)] + [(sc + ray + lg, 0.66)]
            for k in range(n + 2):
                decoupe([C[k], C[k + 1], D[k + 1], D[k]], pr, u0, v0)
                ds, dz = C[k + 1][0] - C[k][0], C[k + 1][1] - C[k][1]; v = (tx * dz, ty * dz, -ds)
                P.plan([p(C[k][0], 0, C[k][1]), p(C[k + 1][0], 0, C[k + 1][1]), p(C[k + 1][0], pr, C[k + 1][1]), p(C[k][0], pr, C[k][1])], PIERRE, v, 0.9)
        def saillie(m, sa, sb, z0, z1, pr, c, faces='hb', k=1.0):
            xa, ya = x0 + tx * sa, y0 + ty * sa; xb, yb = x0 + tx * sb + nx * pr, y0 + ty * sb + ny * pr
            m.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, faces + face, k)
        def store(sc, zt, c, demi=1.25, av=1.25):
            """Store de boutique : toile inclinée, sous-face, lambrequin et joues, sans inscription."""
            a, b = sc - demi, sc + demi
            F.plan([p(a, 0.02, zt), p(b, 0.02, zt), p(b, av, zt - 0.56), p(a, av, zt - 0.56)], c, (nx, ny, 2))
            F.plan([p(a, 0.02, zt - 0.02), p(b, 0.02, zt - 0.02), p(b, av, zt - 0.58), p(a, av, zt - 0.58)], c, (-nx, -ny, -2), 0.6)
            F.plan([p(a, av, zt - 0.56), p(b, av, zt - 0.56), p(b, av, zt - 0.8), p(a, av, zt - 0.8)], c, (nx, ny, 0), 0.9)
            for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, 0.02, zt), p(s_, av, zt - 0.56), p(s_, av, zt - 0.8)], c, v, 0.8)
        def applique(sa, sb, z1, ua, ub, zr, c, pr=0.17):
            """Devanture de bois en applique : la boutique avance de `pr` devant le mur (sa face relit l'atlas), joues et dessus peints."""
            quad(sa, sb, pr, 0.0, pr, z1, ua, ub, zr, zr + z1)
            F.plan([p(sa, 0, z1), p(sb, 0, z1), p(sb, pr, z1), p(sa, pr, z1)], c, (0, 0, 1))
            for s_, v in ((sa, (-tx, -ty, 0)), (sb, (tx, ty, 0))): F.plan([p(s_, 0, 0), p(s_, pr, 0), p(s_, pr, z1), p(s_, 0, z1)], c, v, 0.8)
        def comble(sa, sb, h, f, rec, c0, c1, ardoise, ua, ub):
            """Brisis (ardoise à lucarnes ou zinc), terrasson et pignons d'un immeuble."""
            zb, hb = (A.Z_ARDOISE, A.H_ARDOISE) if ardoise else (A.Z_ZINC, A.H_ZINC)
            M.soleil.face([p(sa, -0.3, h + 0.02), p(sb, -0.3, h + 0.02), p(sb - c1 * rec, -rec, f), p(sa + c0 * rec, -rec, f)], (nx * 0.87, ny * 0.87, 0.5),
                          uv=[(ua / AL, zb / AH), (ub / AL, zb / AH), (ub / AL, (zb + hb) / AH), (ua / AL, (zb + hb) / AH)])
            MUR_SOLEIL.face([p(sa + c0 * rec, -rec, f), p(sb - c1 * rec, -rec, f), p(sb - c1 * rec, -TOIT, f), p(sa + c0 * rec, -TOIT, f)], (0, 0, 1),
                          uv=[(0, A.Z_ZINC / AH), ((sb - sa) / AL, A.Z_ZINC / AH), ((sb - sa) / AL, (A.Z_ZINC + A.H_ZINC) / AH), (0, (A.Z_ZINC + A.H_ZINC) / AH)])
            for bout, coupe, v in ((sa, c0, (-tx, -ty, 0)), (sb, c1, (tx, ty, 0))):   # pignon de pierre là où le comble ne tourne pas
                if not coupe: P.plan([p(bout, -0.3, h), p(bout, -rec, f), p(bout, -TOIT, f), p(bout, -TOIT, h)], PIERRE, v, 0.92)
        def souches(sa, sb, f, rec, pas, dec):
            k = 0; sc = sa + dec
            while sc < sb - 1.0:                                                 # souches de brique et de pierre en travers du toit, aux mitoyens
                if sc > sa + 1.0:
                    hs = f + 2.3 + 0.7 * ((k * 53 + graine * 17) % 7) / 7; q = [p(sc - 0.42, -rec - 0.2, 0), p(sc + 0.42, -rec - 2.9, 0)]
                    xa, xb, ya, yb = min(q[0][0], q[1][0]), max(q[0][0], q[1][0]), min(q[0][1], q[1][1]), max(q[0][1], q[1][1])
                    F.bloc(xa, ya, xb, yb, f - 0.6, hs, BRIQUE, 'snoe'); F.bloc(xa - 0.08, ya - 0.08, xb + 0.08, yb + 0.08, hs, hs + 0.22, (214, 206, 190), 'hbsnoe')
                    for j in range(3):
                        q = p(sc, -rec - 0.6 - j * 0.95, 0); F.prisme(q[0], q[1], 0.15, 0.12, hs + 0.22, hs + 0.75, 5, (172, 124, 100))
                sc += pas; k += 1
        if genre == 'S':
            h, f, rec, za = H_S, F_S, REC_S, A.Z_SUD
            # la porte cochère du module (travée 2) tombe à 30,9 m du début de la rue, comme celles du relevé à l'est
            u0 = (2.5 * A.TRAVEE - 30.9) % AL if relief == 2 else 0.0
            sa = 0.0
            while sa < L - 1e-6:                                                 # mur, bandeau et corniche par tronçons d'un module
                sb = min(L, sa + AL); fb = 'hb' + (bouts if sa == 0 or sb == L else '')
                gs, gz = np.meshgrid(np.linspace(sa + 0.2, sb - 0.2, 14), np.linspace(0.3, h - 0.3, 9))
                # un seul quadrilatère s'il est tout au soleil ou dans son ombre propre, sinon taillé le long de l'ombre portée
                if soleil and O.a_l_ombre(x0 + tx * gs + nx * 0.06, y0 + ty * gs + ny * 0.06, gz).any():
                    M.mur(x0 + tx * sa, y0 + ty * sa, x0 + tx * sb, y0 + ty * sb, nx, ny, h, u0=u0 + sa, v0=za / AH, v1=(za + h) / AH)
                else: quad(sa, sb, 0, 0, 0, h, u0 + sa, u0 + sb, za, za + h)
                if relief:
                    saillie(P, sa, sb, 6.7, 6.95, 0.16, PIERRE_C, fb); saillie(P, sa, sb, 15.45, 15.62, 0.24, PIERRE, 'b' + fb[2:]); saillie(P, sa, sb, 15.62, 16.02, 0.6, PIERRE_C, fb)
                sa = sb
            for i in range(int((L + u0) / A.TRAVEE) + 1):
                sc = (i + 0.5) * A.TRAVEE - u0; hz = (i * 7919 + graine * 104729) % 97 / 97.0; dedans = 1.6 < sc < L - 1.6
                if relief == 2 and dedans and i % 2 == 1:                        # devanture droite : en applique, parfois sous un store
                    applique(sc - 1.24, sc + 1.24, 3.69, u0 + sc - 1.24, u0 + sc + 1.24, za, [(28, 54, 44), (214, 206, 188), (26, 27, 31)][(i % 6) // 2])
                    if hz < 0.6: store(sc, 3.9, TOILES[(i * 5 + graine) % len(TOILES)])
                if relief == 2 and dedans:
                    if i % 2 == 0: archivolte(sc, 1.3, 4.5, u0, za)
                    chambranle(sc, 0.7, 7.5, 10.6, u0, za, corniche=True); chambranle(sc, 0.65, 12.15, 14.15, u0, za)
                if relief == 2 and dedans:                                        # balconnet de l'étage noble : dalle, lisses et barreaux de fer
                    saillie(P, sc - 0.95, sc + 0.95, 7.3, 7.42, 0.32, PIERRE_C, 'hb' + bouts)
                    for z in (7.5, 8.34): F.plan([p(sc - 0.92, 0.29, z), p(sc + 0.92, 0.29, z), p(sc + 0.92, 0.29, z + 0.05), p(sc - 0.92, 0.29, z + 0.05)], FER_N, (nx, ny, 0))
                    for j in range(7): F.plan([p(sc - 0.9 + j * 0.3 - 0.018, 0.29, 7.42), p(sc - 0.9 + j * 0.3 + 0.018, 0.29, 7.42), p(sc - 0.9 + j * 0.3 + 0.018, 0.29, 8.34), p(sc - 0.9 + j * 0.3 - 0.018, 0.29, 8.34)], FER_N, (nx, ny, 0))
                if 1.2 + coupes[0] * rec < sc < L - 1.2 - coupes[1] * rec:        # lucarne en relief : face sur l'atlas, joues d'ardoise, dessus de plomb
                    a, b, z0, z1 = sc - 0.95, sc + 0.95, h + 0.12, h + 2.72; pr0 = -0.36; pr1 = -(0.3 + (z1 - h) * (rec - 0.3) / (f - h))
                    quad(a, b, pr0, z0, pr0, z1, u0 + a, u0 + b, A.Z_ARDOISE + 0.1, A.Z_ARDOISE + 2.84)
                    for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, pr0, z0), p(s_, pr0, z1 - 0.5), p(s_, pr1, z1 - 0.5)], ARDOISE, v, 0.9)
                    F.plan([p(a + 0.1, pr0, z1 - 0.55), p(b - 0.1, pr0, z1 - 0.55), p(b - 0.1, pr1, z1 - 0.5), p(a + 0.1, pr1, z1 - 0.5)], PLOMB, (0, 0, 1))
            comble(0.0, L, h, f, rec, coupes[0], coupes[1], True, u0, u0 + L); souches(coupes[0] * rec, L, f, rec, AL / 2, (AL / 2 - u0) % (AL / 2))
            return
        for im, (sa, sb, h, d) in enumerate(maisons(y0, L, genre, graine)):
            ux, nb, bay = A.DESSINS[d]; n = max(1, int(round((sb - sa) / bay))); wb = (sb - sa) / n
            for c in range(0, n, nb):                                            # le dessin de l'immeuble, répété sur sa largeur
                m = min(nb, n - c); quad(sa + c * wb, sa + (c + m) * wb, 0, 0, 0, h, ux, ux + m * bay, A.Z_NORD, A.Z_NORD + h)
            if genre == 'P': continue
            if relief:
                fb = 'hb' + (bouts if sa == 0 or sb == L else '')
                saillie(P, sa, sb, h - 0.42, h - 0.14, 0.28, PIERRE, 'b' + fb[2:]); saillie(P, sa, sb, h - 0.14, h + 0.04, 0.55, PIERRE_C, fb)
                P.plan([p(sa, 0, 12.0), p(sa, -TOIT, 12.0), p(sa, -TOIT, h), p(sa, 0, h)], PIERRE, (-tx, -ty, 0), 0.94)      # pignons au-dessus des voisins
                P.plan([p(sb, 0, 12.0), p(sb, -TOIT, 12.0), p(sb, -TOIT, h), p(sb, 0, h)], PIERRE, (tx, ty, 0), 0.94)
            if relief == 2:
                if d != 1:                                                       # balcons filants des 2e et 5e étages : dalle et garde-corps
                    for k in (1, 4):
                        z = A.RDC + k * A.ETAGE
                        if z + 2.0 > h: continue
                        saillie(P, sa + 0.15, sb - 0.15, z - 0.12, z + 0.08, 0.55, PIERRE_C, 'hb' + bouts)
                        M.mur(x0 + tx * (sa + 0.2) + nx * 0.5, y0 + ty * (sa + 0.2) + ny * 0.5, x0 + tx * (sb - 0.2) + nx * 0.5, y0 + ty * (sb - 0.2) + ny * 0.5, nx, ny, z + 1.0, z0=z + 0.08,
                              v0=(A.Z_FER + 0.02) / AH, v1=(A.Z_FER + 0.97) / AH)
                for b in range(n):                                               # devantures en applique et stores des boutiques droites
                    sc = sa + (b + 0.5) * wb; hz = (b * 7919 + (im + graine) * 104729) % 97 / 97.0; bd = b % nb
                    if d == 1 and bd == 0: applique(sc - 1.45 * wb / bay, sc + 1.45 * wb / bay, 3.6, ux + 0.5 * bay - 1.45, ux + 0.5 * bay + 1.45, A.Z_NORD, (28, 54, 44))
                    if (d == 2 or (d == 1 and bd == 0)) and hz < 0.55: store(sc, 3.95, TOILES[(b * 5 + im + graine) % len(TOILES)], 1.5)
                    elif d == 0 and hz < 0.3: store(sc, 3.3, TOILES[(b * 5 + im + graine) % len(TOILES)], 1.2, 0.9)
            nd = max(1, int(round((sb - sa) / 3.7)))
            comble(sa, sb, h, h + COMBLE_N, REC_N, 0, 0, d != 1, 0.0, nd * A.TRAVEE if d != 1 else sb - sa)
            if relief: souches(sa, sb, h + COMBLE_N, REC_N, max(6.0, (sb - sa) / 2), 0.6)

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
    Fe.rgb *= (1 + (CLARTE - 1) * np.clip((Fe.y - CLARTE_Y[0]) / (CLARTE_Y[1] - CLARTE_Y[0]), 0, 1))[..., None]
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
    for s in (-1, 1):                                                           # place de la Madeleine : vers les trottoirs des fronts et du sud
        for y in (520.0, 580.0, 640.0): peint.ruban((s * (ESP_X + 0.3), y), (s * (COTES[s]['rt'] - 0.3), y), 2.0, True)
        peint.ruban((s * 39.0, SUD_Y + 0.3), (s * 39.0, 471.2), 2.0, True)
    for (ko, ke), y0, y1 in ((BORD_S, Y_BORD + 6, T0 - 8), (BORD_N, T1 + 14, FIN - 6)):
        y = y0
        while y < y1:
            peint.ruban((0.3, y), (0.3, y + 3), 0.075)
            for x in (-ko + 3.0, ke - 3.0): peint.ruban((x, y), (x, y + 1.5), 0.06); peint.ruban((x, y + 5), (x, y + 6.5), 0.06)
            y += 10
    for s in (-1, 1):                                                           # axe en tirets des deux branches de la rue Saint-Honoré
        for x in np.arange(COTES[s]['xs'] + 14.0, COTES[s]['xs'] + FOND - 4, 10.0): peint.ruban((s * float(x), (T0 + T1) / 2), (s * (float(x) + 3), (T0 + T1) / 2), 0.075)

    # ------------------------------------------------------------------ mobilier (cuit dans un maillage, inscrit dans `vie.mobilier`)
    def reverbere(x, y, le_long_de_y=True, jouable=True):
        """Candélabre de fonte à trois lanternes, 5,5 m : deux en console le long de la rue, une en tête."""
        F.prisme(x, y, 0.22, 0.17, 0, 0.3, 8, FONTE); F.prisme(x, y, 0.14, 0.1, 0.3, 1.1, 8, FONTE); F.prisme(x, y, 0.08, 0.055, 1.1, 4.7, 6, FONTE)
        ax, ay = (0.0, 0.62) if le_long_de_y else (0.62, 0.0)
        F.bloc(x - ax - 0.03, y - ay - 0.03, x + ax + 0.03, y + ay + 0.03, 3.93, 4.01, FONTE, 'hbsnoe')
        for lx, ly, z in ((x - ax, y - ay, 4.01), (x + ax, y + ay, 4.01), (x, y, 4.7)):
            F.prisme(lx, ly, 0.12, 0.23, z, z + 0.5, 4, (236, 228, 200), rot=math.pi / 4); F.prisme(lx, ly, 0.28, 0.0, z + 0.5, z + 0.76, 4, FONTE, rot=math.pi / 4)
        if jouable: solide(x, y, 0.18, 0.18, 'zone-reverbere', 5.4); mobilier.append(['reverbere', round(x, 2), round(y, 2), 0])
    def borne(x, y):
        """Borne basse de pierre grise coiffée d'une boule noire, au bord des trottoirs."""
        F.prisme(x, y, 0.2, 0.17, 0, 0.5, 8, (170, 166, 156)); F.prisme(x, y, 0.11, 0.11, 0.5, 0.58, 6, (40, 40, 44)); F.prisme(x, y, 0.11, 0.0, 0.58, 0.68, 6, (40, 40, 44))
        solide(x, y, 0.2, 0.2, 'zone-borne', 0.6); mobilier.append(['borne', round(x, 2), round(y, 2), 0])
    def jardiniere(x, y):
        """Bac de pierre de 3 m planté d'arbustes : ceux qui ferment une rue aux voitures."""
        F.bloc(x - 0.45, y - 1.5, x + 0.45, y + 1.5, 0, 0.72, (186, 180, 168), 'hsnoe'); F.bloc(x - 0.33, y - 1.38, x + 0.33, y + 1.38, 0.72, 0.76, (74, 60, 46), 'h')
        for k, (dy, hz) in enumerate(((-0.95, 1.5), (-0.3, 1.25), (0.4, 1.6), (1.0, 1.3))):
            F.prisme(x, y + dy, 0.36, 0.2, 0.74, hz, 6, (62, 92, 52) if k % 2 else (74, 104, 58), rot=k * 0.5)
        solide(x, y, 0.45, 1.5, 'zone-jardiniere', 1.5); mobilier.append(['jardiniere', round(x, 2), round(y, 2), 0])
    VERT, FLEURS = (31, 58, 48), [(214, 96, 132), (236, 196, 72), (196, 52, 48), (238, 234, 226), (140, 96, 176), (236, 140, 60)]
    def hutte(x0, y0, x1, y1):
        """Baraque verte du marché aux fleurs : auvent de toile vers l'église, caisses de fleurs devant."""
        F.bloc(x0, y0, x1, y1, 0, 2.6, VERT, 'snoe'); F.bloc(x0 - 0.4, y0 - 0.3, x1 + 0.3, y1 + 0.3, 2.6, 2.8, (54, 64, 58), 'hbsnoe')
        F.plan([(x0, y0, 2.55), (x0, y1, 2.55), (x0 - 1.7, y1, 2.05), (x0 - 1.7, y0, 2.05)], (222, 214, 192), (-1, 0, 2))
        F.plan([(x0, y0, 2.53), (x0, y1, 2.53), (x0 - 1.7, y1, 2.03), (x0 - 1.7, y0, 2.03)], (222, 214, 192), (1, 0, -2), 0.62)
        F.plan([(x0, y0 + 0.4, 0.9), (x0, y1 - 0.4, 0.9), (x0, y1 - 0.4, 2.3), (x0, y0 + 0.4, 2.3)], (24, 30, 28), (-1, 0, 0), 0.8)
        for j, y in enumerate(np.arange(y0 + 0.2, y1 - 1.0, 1.15)):
            z = 0.4 + 0.28 * (j % 2); F.bloc(x0 - 1.35, float(y), x0 - 0.12, float(y) + 0.95, 0, z, (88, 70, 50), 'snoe')
            F.bloc(x0 - 1.35, float(y), x0 - 0.12, float(y) + 0.95, z, z + 0.14, (64, 98, 56), 'hsnoe'); F.bloc(x0 - 1.22, float(y) + 0.12, x0 - 0.25, float(y) + 0.83, z + 0.14, z + 0.34, FLEURS[(j * 2 + int(y0)) % len(FLEURS)], 'hsnoe')
        solide((x0 - 1.35 + x1) / 2, (y0 + y1) / 2, (x1 - x0 + 1.35) / 2, (y1 - y0) / 2, 'zone-kiosque', 2.8); mobilier.append(['kiosque', round((x0 - 1.35 + x1) / 2, 2), round((y0 + y1) / 2, 2), 0])
    def kiosque(x, y):
        """Kiosque à journaux vert sombre, à huit pans, sous son dôme ; fermé, sans titre ni affiche."""
        F.prisme(x, y, 1.45, 1.45, 0, 2.5, 8, VERT, rot=math.pi / 8); F.prisme(x, y, 1.8, 1.7, 2.5, 2.68, 8, (44, 70, 58), rot=math.pi / 8)
        F.prisme(x, y, 1.5, 0.5, 2.68, 3.3, 8, (52, 80, 66), rot=math.pi / 8); F.prisme(x, y, 0.3, 0.0, 3.3, 3.85, 6, VERT)
        solide(x, y, 1.4, 1.4, 'zone-kiosque', 3.3); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def colonne(x, y):
        """Colonne d'affichage vert sombre, sans affiche lisible : fût, marquise, dôme."""
        F.prisme(x, y, 0.7, 0.7, 0, 0.35, 10, VERT); F.prisme(x, y, 0.62, 0.62, 0.35, 2.7, 10, (196, 188, 170)); F.prisme(x, y, 0.95, 0.8, 2.7, 2.9, 10, VERT)
        F.prisme(x, y, 0.72, 0.2, 2.9, 3.5, 10, (44, 70, 58)); F.prisme(x, y, 0.12, 0.0, 3.5, 3.9, 5, VERT)
        solide(x, y, 0.7, 0.7, 'zone-kiosque', 3.5); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def banc(x, y, lg):
        """Long banc vert bouteille le long de l'esplanade."""
        F.bloc(x - 0.25, y - lg / 2, x + 0.25, y + lg / 2, 0.38, 0.46, VERT, 'hbsnoe'); F.bloc(x + 0.2, y - lg / 2, x + 0.27, y + lg / 2, 0.46, 0.9, VERT, 'hsnoe')
        for yy in np.linspace(y - lg / 2 + 0.3, y + lg / 2 - 0.3, max(2, int(lg / 2.4))): F.bloc(x - 0.22, float(yy) - 0.04, x + 0.27, float(yy) + 0.04, 0, 0.38, (30, 32, 30), 'snoe')
        solide(x, y, 0.27, lg / 2, 'zone-banc', 0.9); mobilier.append(['banc', round(x, 2), round(y, 2), 0])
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
        for y in np.arange(208.0, T0 - 12, 2 * A.TRAVEE): borne(s * (ks + 0.45), float(y) + (1.9 if s > 0 else 0))
        # la rue Saint-Honoré continue 85 m au-delà de l'aire de jeu : des jardinières de pierre la ferment là où l'on ne passe plus
        xs = c['xs']; xp = s * (xs + 11.6)
        for y in np.arange(T0 + 1.5, T1, 3.0): jardiniere(xp, float(y))
        reverbere(s * (xs + 32), T0 + 2.1, False, False); reverbere(s * (xs + 60), T1 - 2.1, False, False)
    for y, lg in ((524.0, 10.0), (542.0, 10.0), (566.0, 6.0), (590.0, 6.0), (612.0, 6.0)): banc(-42.7, y, lg)
    for y in (512.0, 526.0): banc(42.4, y, 6.0)
    for y0, y1 in ((540, 546), (557, 571), (574, 581), (584, 599), (601, 616)): hutte(40.2, y0, 44.5, y1)
    kiosque(-44.0, 512.0); kiosque(44.0, 630.0); colonne(-30.0, 460.0); colonne(36.0, 460.0); colonne(-44.0, 640.0)
    G.grille(F, solide)
    # platanes du relevé (§ 2.5) : copies de l'arbre de la place (`arbre`, moteur de zone : niveaux de détail par la distance, aucun
    # triangle dans le paquet). Deux rangs le long de la rue au nord du carrefour (un arbre tous les 8,67 m, entre les candélabres :
    # la couronne de l'arbre de la place est plus large que celle d'un platane d'alignement, à 5,7 m elle cachait les façades), doubles rangs de part et d'autre de l'église,
    # un rang au sud de la place.
    arbres = [(s * x, float(y)) for s, x in ((-1, 15.0), (1, 15.8)) for y in np.arange(375.17, FIN - 4, 26.0 / 3)]
    arbres += [(x, float(y)) for x in (-47.5, -38.0) for y in np.arange(510.0, 631.0, 9.5)] + [(x, float(y)) for x in (37.8, 46.7) for y in np.arange(506.0, 631.0, 9.5)]
    arbres += [(s * float(x), 461.0) for s in (-1, 1) for x in np.arange(27.0, 60.0, 8.5)]
    poses = []
    for x, y in arbres:
        h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100
        poses += [round(x, 2), 0.0, round(-y, 2), round(h * 6.283, 3), round(0.78 + 0.14 * h, 3)]; solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
    inst = [dict(nom='arbres-pres-royale', modele='arbre', poses=poses)]

    trottoirs = [[[round(x, 2), round(y, 2)] for x, y in poly] for poly, _ in DAL]
    mailles = [dict(nom='royale-sol', mat='z-sol', m=sol, ombre=1), dict(nom='royale-bordures', mat='z-bordure', m=bord, ombre=1),
               dict(nom='royale-peinture', mat='z-peinture', m=peint, ombre=1, ordre=-5),
               dict(nom='royale-murs', mat='z-mur', m=MUR_SOLEIL), dict(nom='royale-murs-dos', mat='z-mur-dos', m=MUR_DOS), dict(nom='royale-murs-ombre', mat='z-mur-ombre', m=M.ombre),
               dict(nom='royale-pierre', mat='vcFlatP', m=P), dict(nom='royale-eglise', mat='vcFlatP', m=E), dict(nom='royale-mobilier', mat='vcFlat', m=F)]
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), rep=1, aniso=4),
                dict(nom='sol-m', l=Fe.W // 2, h=Fe.H // 2, c=4, data=masq.tobytes(), rep=1, aniso=1),
                dict(nom='facade', l=rgb.shape[1], h=rgb.shape[0], c=0, data=webp(rgb), rep=1, aniso=8, srgb=1, type='image/webp'),
                dict(nom='facade-m', l=masque.shape[1], h=masque.shape[0], c=4, data=masque.tobytes(), rep=1, aniso=4)]
    # l'ombre portée sur un mur tourné vers l'ouest (soleil.ts `ombreMur`, avec le gain de la pierre au soleil)
    nl_o = 0.92 * math.cos(math.atan(1 / 1.7))
    mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}),
            dict(nom='z-bordure', base='bordure', tex={'solCarte': 'sol'}), dict(nom='z-peinture', base='peinture', tex={'solCarte': 'sol', 'matMask': 'sol-m'}),
            dict(nom='z-mur', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=[1, 1, 1]),
            dict(nom='z-mur-ombre', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=[round(v * r, 4) for v, r in zip(ombre_mur(nl_o, PIERRE_SOLEIL), RENVOI)]),
            dict(nom='z-mur-dos', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=list(RENVOI))]
    return solides, trottoirs, mailles, textures, mats, mobilier, inst
