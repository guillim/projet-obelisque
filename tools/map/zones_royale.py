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
from PIL import Image
from zones_outils import (Bordures, Feuille, Maille, Murs, Ombres, Peinture, Relief, ReliefRenvoi, SLAB_H, PIERRE_SOLEIL, VERS_SOLEIL, lin, ombre_mur, trancher, webp)
import zones_royale_facades as A
import zones_royale_eglise as G
import zones_royale_sculpture as U
import zones_royale_platanes as PL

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
ALLEE_X = (28.6, 32.4, 34.6)                       # contre-allées de l'église : bord côté grille, rive du stationnement, bord extérieur
ENROBE_Z, CONES_PAS = (150, 140, 122), 3.0             # enrobé de la zone : plus chaud que celui de la place, qui tirait au lilas sous le ciel
FOND_MUR = (0.55, 6.5, (18.0, 405.0))             # T284 : mur de fond derrière les façades : recul (au-delà des baies renfoncées), hauteur, point du sol dont il prend le texel
PLATANES_Y = 470.0                                 # T284 : au sud, les houppiers de la rue ; au nord, ceux de la place, par côté
# grain de sel (comme zones_tuileries.py) : un champ que la page ne lit pas ; le changer quand le base64 du paquet contient par hasard un nom que docs.mjs interdit
SEL = 1
Z_RDC, REC_ARC, REC_DROITE = 5.8, 0.42, 0.3         # T282 : sommet des arcs du rez-de-chaussée ; renfoncement des baies en plein cintre et des devantures droites
COUPE_Y = 536.0                                    # T282 : plan qui sépare les blocs de mobilier et d'église (au nord de la caméra des vues de retour)
FONTE, ARDOISE, PLOMB, BRIQUE = (40, 46, 42), (92, 100, 114), (150, 156, 162), (164, 130, 110)
TOILES = [(30, 30, 34), (96, 26, 32), (26, 58, 46), (222, 214, 192), (32, 46, 86), (120, 30, 36)]
# T302 (B443) : des immeubles moins pareils sans autre atlas. Une maison du nord ou de la place sur trois environ a une pierre
# plus grise et plus chaude (non ravalée) : ses murs vont dans trois maillages aux mêmes matériaux, d'une autre couleur (même
# programme, trois appels de dessin au plus) ; son relief de pierre prend le même ton par ses couleurs de sommet.
TON_B = (0.8, 0.75, 0.68)
# T302 : gain des pans de toit et de banne des baraques tournés vers la chaussée, à l'ombre portée puis au soleil rasant
DOS = ((2.7, 2.15, 1.5), (1.9, 1.7, 1.35))
# T302 (B651), relevé d'OpenStreetMap au nord de l'église : piste cyclable en travers de la dalle (axe, demi-largeur), arrêtée au
# bord droit de la dalle du paquet ; voie de service du parc souterrain (x ouest, x est, fond de la trémie, bouche, dalle de couverture) :
# le relevé la mène à y = 614,5, où le paquet a un banc (-42,7 ; 612, long de 6 m) : la trémie s'arrête 2 m avant lui
PISTE, PISTE_DEMI = ((4.15, 632.3), (25.2, 647.7)), 0.75
RAMPE = (-45.4, -42.0, 617.0, 634.0, 624.0)
PIERRE_B, PIERRE_CB = (tuple(int(v * t ** (1 / 2.2)) for v, t in zip(c, TON_B)) for c in (PIERRE, PIERRE_C))
DEVANTURES = [(28, 54, 44), (24, 30, 52), (64, 24, 28), (30, 30, 34), (70, 52, 32), (16, 40, 50)]
BALCONS = ((1, 4), (2, 4), (1,), (2, 5))            # étages des balcons filants, par immeuble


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
    OMBRE_A, (MUR_SOLEIL_B, MUR_DOS_B, OMBRE_B) = M.ombre, (Maille(M.soleil.attrs, M.soleil.fixes) for _ in range(3))   # T302 : pierre du second ton
    # l'église a son maillage : dos à elle (regard vers la place, où chaque triangle compte), elle sort du champ et n'est pas dessinée
    E = G.Sculpte(O, MUR_SOLEIL.attrs, MUR_SOLEIL.fixes)

    def facade(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes):
        """Mur texturé d'une rangée de l'atlas, son relief et son comble. Genres : 'S' la rue au sud du carrefour (une ordonnance de
        16 m, brisis d'ardoise à lucarnes), 'N' immeubles distincts du nord et de la place (`maisons`), 'P' flanc des palais (24 m,
        sans comble). Relief : 2 = bandeaux, corniche, balcons, devantures en applique, stores ; 1 = bandeaux et corniche ; 0 = mur nu."""
        L = math.hypot(x1 - x0, y1 - y0); tx, ty = (x1 - x0) / L, (y1 - y0) / L
        p = lambda s, pr, z: (x0 + tx * s + nx * pr, y0 + ty * s + ny * pr, z)
        face = 'o' if nx < 0 else 'e' if nx > 0 else 's' if ny < 0 else 'n'; bouts = 'sn' if ny == 0 else 'oe'
        soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.02
        M.soleil = MUR_SOLEIL if soleil else MUR_DOS; M.ombre = OMBRE_A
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
        def archivolte(sc, ray, zs, u0, v0, pr=0.12, lg=0.26, n=9, rec=0.0):
            """Archivolte et piédroits en relief d'une baie en plein cintre, avec l'intrados."""
            C = [(sc - ray, 0.66)] + [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)] + [(sc + ray, 0.66)]
            D = [(sc - ray - lg, 0.66)] + [(sc - math.cos(math.pi * k / n) * (ray + lg), zs + math.sin(math.pi * k / n) * (ray + lg)) for k in range(n + 1)] + [(sc + ray + lg, 0.66)]
            for k in range(n + 2):
                decoupe([C[k], C[k + 1], D[k + 1], D[k]], pr, u0, v0)
                ds, dz = C[k + 1][0] - C[k][0], C[k + 1][1] - C[k][1]; v = (tx * dz, ty * dz, -ds)
                P.plan([p(C[k][0], -rec, C[k][1]), p(C[k + 1][0], -rec, C[k + 1][1]), p(C[k + 1][0], pr, C[k + 1][1]), p(C[k][0], pr, C[k][1])], PIERRE, v, 0.9)
        def pan(sa, sb, z0, z1):
            """Pan de mur droit de z0 à z1 (T282), taillé le long de l'ombre portée s'il en reçoit."""
            gs, gz = np.meshgrid(np.linspace(sa + 0.2, sb - 0.2, max(2, int((sb - sa) / 1.7))), np.linspace(z0 + 0.3, z1 - 0.3, max(2, int((z1 - z0) / 1.3))))
            if soleil and O.a_l_ombre(x0 + tx * gs + nx * 0.06, y0 + ty * gs + ny * 0.06, gz).any():
                M.mur(x0 + tx * sa, y0 + ty * sa, x0 + tx * sb, y0 + ty * sb, nx, ny, z1, u0=u0 + sa, z0=z0, v0=(za + z0) / AH, v1=(za + z1) / AH)
            else: quad(sa, sb, 0, z0, 0, z1, u0 + sa, u0 + sb, za + z0, za + z1)
        def fond(pts, rec):
            """Polygone en éventail depuis son premier point, reculé de `rec` derrière le mur, qui relit l'atlas à sa place (T282)."""
            c = p(sum(q[0] for q in pts) / len(pts), 0.06, sum(q[1] for q in pts) / len(pts))
            m = M.ombre if soleil and bool(O.a_l_ombre(*c)) else M.soleil
            m.face([p(s_, -rec, z) for s_, z in pts], (nx, ny, 0), uv=[((u0 + s_) / AL, (za + z) / AH) for s_, z in pts])
        def baie_arc(sc, ray=1.3, zs=4.5, n=9):
            """Baie en plein cintre renfoncée de REC_ARC (T282) : le mur est ouvert, le fond relit la porte ou la boutique de l'atlas."""
            C = [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)]; G, D = (sc - ray, Z_RDC), (sc + ray, Z_RDC); m = n // 2 + 1
            fond([G] + C[:m + 1] + [D], 0.0); fond([D] + C[m:], 0.0)
            fond([(sc - ray, 0.0), (sc + ray, 0.0)] + C[::-1], REC_ARC)
            archivolte(sc, ray, zs, u0, za, rec=REC_ARC)
            for s_, v in ((sc - ray, (tx, ty, 0)), (sc + ray, (-tx, -ty, 0))): P.plan([p(s_, -REC_ARC, 0), p(s_, 0, 0), p(s_, 0, 0.66), p(s_, -REC_ARC, 0.66)], PIERRE, v, 0.9)
        def baie_droite(sc, w=1.1, zt=3.55):
            """Devanture droite renfoncée de REC_DROITE (T282) sous son linteau : tableaux et sous-face de pierre."""
            fond([(sc - w, 0.0), (sc + w, 0.0), (sc + w, zt), (sc - w, zt)], REC_DROITE); pan(sc - w, sc + w, zt, Z_RDC)
            for s_, v in ((sc - w, (tx, ty, 0)), (sc + w, (-tx, -ty, 0))): P.plan([p(s_, -REC_DROITE, 0), p(s_, 0, 0), p(s_, 0, zt), p(s_, -REC_DROITE, zt)], PIERRE, v, 0.9)
            P.plan([p(sc - w, -REC_DROITE, zt), p(sc + w, -REC_DROITE, zt), p(sc + w, 0, zt), p(sc - w, 0, zt)], PIERRE, (0, 0, -1), 0.9)
        def saillie(m, sa, sb, z0, z1, pr, c, faces='hb', k=1.0):
            xa, ya = x0 + tx * sa, y0 + ty * sa; xb, yb = x0 + tx * sb + nx * pr, y0 + ty * sb + ny * pr
            m.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, faces + face, k)
        def store(sc, zt, c, demi=1.25, av=0.95):
            """Banne de boutique (T282) : toile unie à faible pente, lambrequin droit, sous-face claire, joues ; ni bras ni inscription."""
            a, b = sc - demi, sc + demi; ze = zt - 0.34; clair = tuple(int(v * 0.8) for v in c)
            F.plan([p(a, 0.02, zt), p(b, 0.02, zt), p(b, av, ze), p(a, av, ze)], c, (nx, ny, 2))
            F.plan([p(a, 0.02, zt - 0.02), p(b, 0.02, zt - 0.02), p(b, av, ze - 0.02), p(a, av, ze - 0.02)], clair, (-nx, -ny, -2), 1.1)
            F.plan([p(a, av, ze), p(b, av, ze), p(b, av, ze - 0.2), p(a, av, ze - 0.2)], c, (nx, ny, 0), 0.9)
            F.plan([p(a, av - 0.012, ze - 0.02), p(b, av - 0.012, ze - 0.02), p(b, av - 0.012, ze - 0.2), p(a, av - 0.012, ze - 0.2)], clair, (-nx, -ny, 0), 0.9)
            for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, 0.02, zt), p(s_, av, ze), p(s_, av, ze - 0.2)], c, v, 0.8)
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
                    F.bloc(xa, ya, xb, yb, f - 0.6, hs, BRIQUE, 'snoe'); F.bloc(xa - 0.08, ya - 0.08, xb + 0.08, yb + 0.08, hs, hs + 0.22, (214, 206, 190), 'hsnoe')
                    for j in (1,):                                              # T302 : un mitron par souche (trois avant), plus gros
                        q = p(sc, -rec - 0.6 - j * 0.95, 0); F.prisme(q[0], q[1], 0.21, 0.15, hs + 0.22, hs + 0.8, 3, (172, 124, 100), rot=math.atan2(ny, nx) + math.pi / 3)
                sc += pas; k += 1
        if genre == 'S':
            h, f, rec, za = H_S, F_S, REC_S, A.Z_SUD
            # la porte cochère du module (travée 2) tombe à 30,9 m du début de la rue, comme celles du relevé à l'est
            u0 = (2.5 * A.TRAVEE - 30.9) % AL if relief == 2 else 0.0
            sa = 0.0
            while sa < L - 1e-6:                                                 # mur, bandeau et corniche par tronçons d'un module
                sb = min(L, sa + AL); fb = 'hb' + (bouts if sa == 0 or sb == L else '')
                pan(sa, sb, Z_RDC if relief == 2 else 0.0, h)
                if relief:
                    saillie(P, sa, sb, 6.7, 6.95, 0.16, PIERRE_C, fb); saillie(P, sa, sb, 15.45, 15.62, 0.24, PIERRE, 'b' + fb[2:]); saillie(P, sa, sb, 15.62, 16.02, 0.6, PIERRE_C, fb)
                sa = sb
            bord = 0.0
            for i in range(int((L + u0) / A.TRAVEE) + 1):
                sc = (i + 0.5) * A.TRAVEE - u0; hz = (i * 7919 + graine * 104729) % 97 / 97.0; dedans = 1.6 < sc < L - 1.6
                if relief == 2 and dedans:                                        # T282 : baies renfoncées, le mur du rez-de-chaussée entre elles
                    w = 1.3 if i % 2 == 0 else 1.1; pan(bord, sc - w, 0.0, Z_RDC); bord = sc + w
                    if i % 2 == 0: baie_arc(sc)
                    else:
                        baie_droite(sc)
                        if hz < 0.6: store(sc, 3.9, TOILES[(i * 5 + graine) % len(TOILES)], 1.2)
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
            if relief == 2: pan(bord, L, 0.0, Z_RDC)
            comble(0.0, L, h, f, rec, coupes[0], coupes[1], True, u0, u0 + L); souches(coupes[0] * rec, L, f, rec, AL / 2, (AL / 2 - u0) % (AL / 2))
            return
        for im, (sa, sb, h, d) in enumerate(maisons(y0, L, genre, graine)):
            ux, nb, bay = A.DESSINS[d]; n = max(1, int(round((sb - sa) / bay))); wb = (sb - sa) / n
            ton_b = genre == 'N' and (im * 5 + graine * 3) % 7 in (1, 4, 6)
            M.soleil = (MUR_SOLEIL_B if soleil else MUR_DOS_B) if ton_b else (MUR_SOLEIL if soleil else MUR_DOS); M.ombre = OMBRE_B if ton_b else OMBRE_A
            pi, pc = (PIERRE_B, PIERRE_CB) if ton_b else (PIERRE, PIERRE_C)
            for c in range(0, n, nb):                                            # le dessin de l'immeuble, répété sur sa largeur
                m = min(nb, n - c); quad(sa + c * wb, sa + (c + m) * wb, 0, 0, 0, h, ux, ux + m * bay, A.Z_NORD, A.Z_NORD + h)
            if genre == 'P': continue
            if relief:
                fb = 'hb' + (bouts if sa == 0 or sb == L else '')
                saillie(P, sa, sb, h - 0.42, h - 0.14, 0.28, pi, 'b' + fb[2:]); saillie(P, sa, sb, h - 0.14, h + 0.04, 0.55, pc, fb)
                P.plan([p(sa, 0, 12.0), p(sa, -TOIT, 12.0), p(sa, -TOIT, h), p(sa, 0, h)], pi, (-tx, -ty, 0), 0.94)      # pignons au-dessus des voisins
                P.plan([p(sb, 0, 12.0), p(sb, -TOIT, 12.0), p(sb, -TOIT, h), p(sb, 0, h)], pi, (tx, ty, 0), 0.94)
            if relief == 2:
                if d != 1:                                                       # balcons filants des 2e et 5e étages : dalle et garde-corps
                    for k in BALCONS[(im * 3 + graine) % len(BALCONS)]:
                        z = A.RDC + k * A.ETAGE
                        if z + 2.0 > h: continue
                        saillie(P, sa + 0.15, sb - 0.15, z - 0.12, z + 0.08, 0.55, pc, 'hb' + bouts)
                        M.mur(x0 + tx * (sa + 0.2) + nx * 0.5, y0 + ty * (sa + 0.2) + ny * 0.5, x0 + tx * (sb - 0.2) + nx * 0.5, y0 + ty * (sb - 0.2) + ny * 0.5, nx, ny, z + 1.0, z0=z + 0.08,
                              v0=(A.Z_FER + 0.02) / AH, v1=(A.Z_FER + 0.97) / AH)
                for b in range(n):                                               # devantures en applique et stores des boutiques droites
                    sc = sa + (b + 0.5) * wb; hz = (b * 7919 + (im + graine) * 104729) % 97 / 97.0; bd = b % nb
                    if d == 1 and bd == 0: applique(sc - 1.45 * wb / bay, sc + 1.45 * wb / bay, 3.6, ux + 0.5 * bay - 1.45, ux + 0.5 * bay + 1.45, A.Z_NORD, DEVANTURES[(b * 3 + im * 5 + graine) % len(DEVANTURES)])
                    if (d == 2 or (d == 1 and bd == 0)) and hz < 0.55: store(sc, 3.95, TOILES[(b * 5 + im + graine) % len(TOILES)], 1.5)
                    elif d == 0 and hz < 0.3: store(sc, 3.3, TOILES[(b * 5 + im + graine) % len(TOILES)], 1.2, 0.9)
            nd = max(1, int(round((sb - sa) / 3.7)))
            comble(sa, sb, h, h + COMBLE_N, REC_N, 0, 0, d != 1, 0.0, nd * A.TRAVEE if d != 1 else sb - sa)
            if relief: souches(sa, sb, h + COMBLE_N, REC_N, max(6.0, (sb - sa) / 2), 0.6)

    for q in FACADES: facade(*q)
    M.ombre = OMBRE_A
    solides, mobilier, PARTERRES = [], [], []
    def solide(x, y, hw, hh, tag, z): solides.append({'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z})
    G.eglise(E, F, solide, lambda *a: PARTERRES.append(a))

    # ------------------------------------------------------------------ sol : dallages surélevés, chaussée pavée, feuille peinte
    rect = lambda x0, y0, x1, y1: [(min(x0, x1), min(y0, y1)), (max(x0, x1), min(y0, y1)), (max(x0, x1), max(y0, y1)), (min(x0, x1), max(y0, y1))]
    def refuge(s):
        """Refuge triangulaire aux coins arrondis (rayon 1,6 m), comme se posent des bordures de granit : polygone convexe."""
        som, ray, pts = [(s * 37.0, 471.5), (s * 51.0, 471.5), (s * 51.0, 484.5)], 1.6, []
        for i, B in enumerate(som):
            A_, C_ = som[i - 1], som[(i + 1) % 3]; u, v = ((q[0] - B[0], q[1] - B[1]) for q in (A_, C_)); lu, lv = math.hypot(*u), math.hypot(*v)
            u, v = (u[0] / lu, u[1] / lu), (v[0] / lv, v[1] / lv); dm = math.acos(u[0] * v[0] + u[1] * v[1]) / 2; d = ray / math.tan(dm); b = (u[0] + v[0], u[1] + v[1]); lb = math.hypot(*b)
            c = (B[0] + b[0] / lb * ray / math.sin(dm), B[1] + b[1] / lb * ray / math.sin(dm)); p0, p1 = (B[0] + u[0] * d, B[1] + u[1] * d), (B[0] + v[0] * d, B[1] + v[1] * d)
            a0 = math.atan2(p0[1] - c[1], p0[0] - c[0]); da = (math.atan2(p1[1] - c[1], p1[0] - c[0]) - a0 + math.pi) % (2 * math.pi) - math.pi
            pts += [(c[0] + ray * math.cos(a0 + da * k / 5), c[1] + ray * math.sin(a0 + da * k / 5)) for k in range(6)]
        return pts
    def rives(poly):
        """Arêtes de bordure d'un polygone convexe, normales vers le dehors."""
        gx, gy = sum(q[0] for q in poly) / len(poly), sum(q[1] for q in poly) / len(poly); r = []
        for (xa, ya), (xb, yb) in zip(poly, poly[1:] + poly[:1]):
            n = (yb - ya, xa - xb); q = math.hypot(*n); k = 1 if n[0] * ((xa + xb) / 2 - gx) + n[1] * ((ya + yb) / 2 - gy) > 0 else -1; r.append((xa, ya, xb, yb, k * n[0] / q, k * n[1] / q))
        return r
    DAL, ARETES = [], []                 # dallages (polygone convexe, genre) ; arêtes de bordure [x0, y0, x1, y1, nx, ny] (normale vers la chaussée)
    for s in (-1, 1):
        c = COTES[s]; xs, xn, ks, kn, px, rt = c['xs'], c['xn'], c['ks'], c['kn'], c['px'], c['rt']
        DAL += [(rect(s * ks, Y_BORD, s * RUE, Y1), 'g'), (rect(s * ks, Y1, s * xs, T0 + 3), 'g'), (rect(s * xs, T0, s * (xs + FOND), T0 + 3), 'g'), (rect(s * xn, T1 - 3, s * (xs + FOND), T1), 'g'),
                (rect(s * kn, T1 - 3, s * xn, FIN), 'g'), (rect(s * kn, FIN, s * px, SUD_Y), 'g'), (rect(s * rt, SUD_Y, s * px, NORD_Y), 'g'),
                (refuge(s), 'g')]                                                     # refuge triangulaire du sud de la place
        ARETES += [(s * ks, Y_BORD, s * ks, T0 + 3, -s, 0), (s * RUE, Y_BORD, s * ks, Y_BORD, 0, -1), (s * (xs + FOND), T0 + 3, s * ks, T0 + 3, 0, 1),
                   (s * (xs + FOND), T1 - 3, s * kn, T1 - 3, 0, -1), (s * kn, T1 - 3, s * kn, SUD_Y, -s, 0), (s * kn, SUD_Y, s * rt, SUD_Y, 0, 1), (s * rt, SUD_Y, s * rt, NORD_Y, -s, 0),
                   (s * PLI_X, NORD_Y, s * rt, NORD_Y, 0, -1), (s * PARVIS_X, PARVIS_Y, s * PARVIS_X, ESP_Y0, s, 0), (s * PARVIS_X, ESP_Y0, s * ESP_X, ESP_Y0, 0, -1),
                   (s * ESP_X, ESP_Y0, s * ESP_X, ESP_Y1, s, 0), (s * PLI_X, ESP_Y1, s * ESP_X, ESP_Y1, 0, 1),
                   *rives(refuge(s))]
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
        m = dans(rect(s * ALLEE_X[0], ESP_Y0 + 2, s * ALLEE_X[2], ESP_Y1 - 2)); Fe.rgb[m] = ENROBE; Fe.masque[m] = (0, 0, 255, 0)
    m = dans(rect(RAMPE[0], RAMPE[4], RAMPE[1], ESP_Y1)); Fe.rgb[m] = ENROBE; Fe.masque[m] = (0, 0, 255, 0)   # T302 : voie de service du parc souterrain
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
    # T282 : enrobé grenu. Il était d'une teinte plate, lilas sous le ciel : gravillons au texel, plaques de quelques mètres
    enr = (Fe.masque[..., 2] == 255) & (Fe.masque[..., 1] == 0); rs = np.random.RandomState(282); eh, ew = Fe.x.shape
    plaques = np.asarray(Image.fromarray((rs.rand(eh // 20 + 2, ew // 20 + 2) * 255).astype(np.uint8)).resize((ew, eh), Image.BICUBIC), float) / 255 - 0.5
    Fe.rgb[enr] = np.clip(Fe.rgb * (np.array(ENROBE_Z, float) / np.array(ENROBE, float)) * (1 + 0.32 * plaques + 0.09 * rs.normal(size=(eh, ew)))[..., None], 0, 255)[enr]
    plein, demi, masq = Fe.plans()
    # T284 : luminance par pas de 3, comme le jardin (le grain au texel de l'enrobé ne se comprime pas : 292 ko de moins)
    plein[..., 0] = np.minimum(255, plein[..., 0] // 3 * 3 + 1)

    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})
    def nappe(poly, z, dx=0.0): sol.face([(x, y, z) for x, y in poly], (0, 0, 1), uv=[Fe.uv(x + dx, y) for x, y in poly])
    # T284 : un mur de fond derrière chaque façade. Quand le décor se trame entre la caméra et le joueur adossé à une devanture
    # (decor/devant.ts), on voyait par les trous le vide clair derrière le mur. Ce fond est dans le maillage du sol, dont le
    # matériau ne se trame jamais (zones.ts) ; il lit un texel du sol, sort sombre dans le jeu (constaté sur capture, cause non cherchée) et ne se voit que de la rue (une seule face).
    for x0, y0, x1, y1, nx, ny, genre, *_ in FACADES:
        L = math.hypot(x1 - x0, y1 - y0)
        if genre == 'P' or L < 3: continue
        ux, uy = (x1 - x0) / L, (y1 - y0) / L; a = (x0 + ux * 0.6 - nx * FOND_MUR[0], y0 + uy * 0.6 - ny * FOND_MUR[0]); b = (x1 - ux * 0.6 - nx * FOND_MUR[0], y1 - uy * 0.6 - ny * FOND_MUR[0])
        if uy * nx - ux * ny < 0: a, b = b, a
        sol.face([(a[0], a[1], 0.0), (b[0], b[1], 0.0), (b[0], b[1], FOND_MUR[1]), (a[0], a[1], FOND_MUR[1])], (0, 0, 1), uv=[Fe.uv(*FOND_MUR[2])] * 4)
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
    # T282 : contre-allées de l'église : rive du stationnement et ses traits, passage piéton à chaque bout. Elles sont peintes sur la
    # dalle de l'esplanade : leur peinture monte à sa hauteur (au niveau de la chaussée, elle était dessous)
    k0 = peint.n()
    for s in (-1, 1):
        peint.ruban((s * ALLEE_X[1], ESP_Y0 + 10.0), (s * ALLEE_X[1], ESP_Y1 - 10.0), 0.06)
        for k in range(int((ESP_Y1 - ESP_Y0 - 20.0) / 5.2) + 1): peint.ruban((s * ALLEE_X[1], ESP_Y0 + 10.0 + k * 5.2), (s * (ALLEE_X[2] - 0.15), ESP_Y0 + 10.0 + k * 5.2), 0.06)
        for y in (ESP_Y0 + 5.5, ESP_Y1 - 5.5): peint.ruban((s * (ALLEE_X[0] + 0.3), y), (s * (ALLEE_X[2] - 0.3), y), 1.5, True)
    for i in range(k0, peint.n()): peint.a['position'][i * 3 + 1] += SLAB_H
    # T302 : traversées du nord de la place (OpenStreetMap) : piétons sur l'axe et au nord-est, bande cyclable à côté de la première
    def trait(a, b, demi, raye=False):
        """Ruban peint derrière l'église (T302, B651). La feuille de sol repliée n'y a pas |x| < PLI_X : le sol y lit la feuille une
        demi-largeur plus loin (`dalle`), et la peinture, qui la lisait à sa place, prenait l'ombre et l'usure de la rue 344 m au sud
        (la traversée de l'axe sortait pâle). Le ruban est coupé à x = 0 et ±PLI_X et chaque morceau lit comme son sol."""
        d = b[0] - a[0]; ts = sorted({0.0, 1.0, *[(c - a[0]) / d for c in (-PLI_X, 0.0, PLI_X) if abs(d) > 1e-6 and 0.0 < (c - a[0]) / d < 1.0]})
        for t0, t1 in zip(ts, ts[1:]):
            p, q = [(a[0] + d * t, a[1] + (b[1] - a[1]) * t) for t in (t0, t1)]; xm = (p[0] + q[0]) / 2
            peint.ruban(p, q, demi, raye, pli=0.0 if abs(xm) >= PLI_X else PLI_X if xm > 0 else -PLI_X)
    for x in (-0.2, 48.7): trait((x, ESP_Y1 + 0.3), (x, NORD_Y - 0.3), 2.0, True)
    for x in (3.4, 4.9): trait((x, ESP_Y1 + 0.3), (x, NORD_Y - 0.3), 0.06)
    # piste cyclable de la dalle : deux rives continues, axe en tirets ; voie de service : ses deux rives jusqu'à la bouche
    def piste(k0):
        (ax, ay), (bx, by) = PISTE; lg = math.hypot(bx - ax, by - ay); tx, ty = (bx - ax) / lg, (by - ay) / lg
        for o, ep, raye in ((-PISTE_DEMI, 0.07, False), (0.0, 0.05, True), (PISTE_DEMI, 0.07, False)):
            sx, sy = ax - ty * o, ay + tx * o; reste = (by - sy) / ty; trait((sx, sy), (sx + tx * reste, by), ep, raye)
        for x in (RAMPE[0] + 0.2, RAMPE[1] - 0.2): trait((x, RAMPE[3] + 0.2), (x, ESP_Y1 - 0.3), 0.05)
        for i in range(k0, peint.n()): peint.a['position'][i * 3 + 1] += SLAB_H
    piste(peint.n())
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
    VERT, VERT_C, BLANC_F = (40, 84, 66), (62, 112, 88), (226, 222, 210)
    FLEURS = [(222, 92, 134), (240, 200, 70), (204, 50, 46), (244, 240, 232), (150, 100, 190), (240, 142, 58), (232, 150, 176), (250, 226, 120)]
    # T302 (B652) : les fleurs sont des cartes découpées sur la feuille des platanes (`z-feuilles`, zones_royale_platanes.py) : une
    # gerbe par variété (`TUILES` : têtes rondes, épis, petites fleurs, tulipes), que la couleur du sommet teinte, devant une touffe de
    # feuilles. Les cartes rejoignent les houppiers de la place une fois ceux-ci créés (`BOUQ`) : ni maillage ni appel de plus.
    BOUQ, TUILES, SEAUX = [], (0, 3, 0, 2, 1, 3, 2, 1), ((36, 58, 42), (26, 26, 28), (112, 116, 118))
    VERTS = ((0.95, 1.05, 0.8), (1.15, 1.2, 0.85), (0.8, 1.0, 0.85))
    def touffe(x, y, z, l, h, k, vers, n=2, deux=False):
        """Feuillage d'une potée ou d'un bouquet : `n` cartes de touffe, croisées ou une seule de face."""
        a0 = math.atan2(vers[0], -vers[1])
        for s in range(n): BOUQ.append((x, y, z, l, h, a0 + (0.0 if n == 1 else 0.75 if s else -0.75) + 0.3 * ((k * 29 % 7) / 6 - 0.5), (k + s) % 2, VERTS[k % 3], vers, (k + s) % 2 == 0, deux))
    def gerbe(x, y, z, l, h, k, g, vers, deux=False):
        """Deux cartes de fleurs croisées de la variété `g`, tournées vers le chaland."""
        c = [v * 1.12 for v in lin(FLEURS[g % len(FLEURS)])]; a0 = math.atan2(vers[0], -vers[1])
        for s in (-1, 1): BOUQ.append((x, y, z, l, h, a0 + s * 0.7 + 0.3 * ((k * 29 % 7) / 6 - 0.5), 2 + TUILES[g % len(TUILES)], c, vers, s > 0, deux))
    def seau(x, y, z, k, g, rr=0.15, vers=(-1, 0)):
        """Botte de fleurs coupées dans son seau (T302) : seau court à quatre pans, feuillage derrière, gerbe plus large que le seau
        (les voisines se recouvrent) ; taille, hauteur et place tirées de `k`, variété `g` partagée par les seaux voisins."""
        a, b = (k * 37 % 11) / 10.0, (k * 53 % 7) / 6.0; t = TUILES[g % len(TUILES)]
        x += 0.1 * (a - 0.5); y += 0.14 * (b - 0.5); rr *= 0.85 + 0.4 * a; zs = z + 0.2 + 0.08 * b
        F.prisme(x, y, rr * 0.8, rr, z, zs, 4, SEAUX[(k // 3) % 3], rot=k * 0.9)
        hh = (0.46 + 0.26 * b) * (1.35 if t == 1 else 1.15 if t == 3 else 1.0)
        touffe(x - 0.04 * vers[0], y - 0.04 * vers[1], zs - 0.1, 0.5 + 0.14 * a, hh * 0.72, k, vers, 1)
        gerbe(x, y, zs - 0.06, 0.52 + 0.2 * a, hh, k, g, vers)
    def hutte(x0, y0, x1, y1, teinte):
        """Baraque du marché aux fleurs, ouverte vers l'église : poteaux et soubassement de bois vert, fond clair garni de plantes, toit à
        deux pans, auvent rayé, seaux de fleurs en trois gradins. Aucune enseigne."""
        n = max(2, int(round((y1 - y0) / 2.9))); pas = (y1 - y0) / n; xf, xm = x0 - 1.5, (x0 + x1) / 2
        def dos(pts, c, vers):
            """Pan de toit ou de banne tourné vers la chaussée (T302) : le soleil de l'après-midi le rase ou la baraque le lui cache, et
            il sortait bleu marine ; il reçoit le ciel et le renvoi des façades de l'est, en plein soleil (`DOS`, gain par canal)."""
            k = F.n(); F.plan(pts, c, vers); col = F.a['color']; g = DOS[0] if any(abs(v - p) > 1e-9 for v, p in zip(col[k * 3:k * 3 + 3], lin(c))) else DOS[1]
            for j in range(k * 3, len(col)): col[j] *= g[j % 3]
        F.bloc(x0 + 1.1, y0, x1, y1, 0, 2.5, VERT, 'noes'); F.plan([(x0 + 1.09, y0 + 0.1, 0.9), (x0 + 1.09, y1 - 0.1, 0.9), (x0 + 1.09, y1 - 0.1, 2.4), (x0 + 1.09, y0 + 0.1, 2.4)], (206, 196, 168), (-1, 0, 0), 1.25)
        for yy, v in ((y0, -1), (y1, 1)): F.plan([(x0, yy, 0), (x0 + 1.1, yy, 0), (x0 + 1.1, yy, 2.5), (x0, yy, 2.5)], VERT, (0, v, 0)); F.plan([(x0, yy, 0), (x0 + 1.1, yy, 0), (x0 + 1.1, yy, 2.5), (x0, yy, 2.5)], VERT_C, (0, -v, 0)); F.plan([(x0 - 0.2, yy, 2.5), (x1 + 0.2, yy, 2.5), (xm, yy, 3.35)], VERT_C, (0, v, 0))
        F.plan([(x0 - 0.3, y0 - 0.25, 2.45), (x0 - 0.3, y1 + 0.25, 2.45), (xm, y1 + 0.25, 3.4), (xm, y0 - 0.25, 3.4)], (92, 104, 104), (-1, 0, 2)); dos([(x1 + 0.3, y0 - 0.25, 2.45), (x1 + 0.3, y1 + 0.25, 2.45), (xm, y1 + 0.25, 3.4), (xm, y0 - 0.25, 3.4)], (92, 104, 104), (1, 0, 2))
        for i in range(n + 1): F.bloc(x0 - 0.05, y0 + i * pas - 0.06, x0 + 0.07, y0 + i * pas + 0.06, 0, 2.5, VERT_C, 'snoe')
        nr = int((y1 - y0) / 0.6)
        for i in range(nr):                                                      # auvent rayé, deux faces, et son lambrequin
            ya, yb = y0 + (y1 - y0) * i / nr, y0 + (y1 - y0) * (i + 1) / nr; t = teinte if i % 2 == 0 else (240, 234, 216)
            F.plan([(x0, ya, 2.5), (x0, yb, 2.5), (xf, yb, 2.12), (xf, ya, 2.12)], t, (-1, 0, 2)); F.plan([(x0, ya, 2.48), (x0, yb, 2.48), (xf, yb, 2.1), (xf, ya, 2.1)], t, (1, 0, -2), 1.15); F.plan([(xf, ya, 2.12), (xf, yb, 2.12), (xf, yb, 1.94), (xf, ya, 1.94)], t, (-1, 0, 0))
        F.bloc(x0 - 1.3, y0 + 0.15, x0 - 0.7, y1 - 0.15, 0, 0.22, (134, 104, 72), 'hsno'); F.bloc(x0 - 0.7, y0 + 0.15, x0 - 0.05, y1 - 0.15, 0, 0.55, (134, 104, 72), 'hsno')
        for i in range(int((y1 - y0 - 0.5) / 0.5)):
            yy = y0 + 0.45 + i * 0.5; k = i * 5 + int(y0); g = (i + int(y0)) // 3      # T302 : une variété pour trois seaux, des manques
            if (k * 7) % 11: seau(x0 - 1.0, yy, 0.22, k, g)
            if (k * 5 + 3) % 9: seau(x0 - 0.4, yy + 0.2, 0.55, k + 3, g * 3 + 2)
            hp = 0.22 + 0.13 * ((k * 7) % 5) / 4                                 # étagère du fond : potées de hauteurs inégales
            F.prisme(x0 + 0.85, yy, 0.1, 0.13, 0.95, 1.12, 4, (170, 96, 66)); touffe(x0 + 0.85, yy, 1.04, 0.5, 0.34 + 1.6 * hp, k, (-1, 0))
            if i % 3 != 1: gerbe(x0 + 0.83, yy, 1.1, 0.44, 0.3 + 1.6 * hp, k + 1, k + i // 2, (-1, 0))
        F.bloc(x0 + 0.5, y0 + 0.1, x0 + 1.09, y1 - 0.1, 0.0, 0.95, (150, 120, 84), 'ho')
        # T302 : le dos, vu du trottoir et de la chaussée, n'est plus une caisse verte : poteaux, soubassement à panneaux, baies
        # ouvertes sur l'intérieur sombre (tablette garnie de potées, volets rabattus à l'équerre), baies closes à deux panneaux,
        # banne rayée comme devant, cagettes au pied
        xe, CAG = x1, (150, 120, 84)
        for i in range(n + 1): F.bloc(xe, y0 + i * pas - 0.06, xe + 0.07, y0 + i * pas + 0.06, 0, 2.5, VERT_C, 'sne')
        for i in range(2 * n):
            ya, yb = y0 + pas * i / 2, y0 + pas * (i + 1) / 2; t = teinte if i % 2 == 0 else (240, 234, 216)
            dos([(xe, ya, 2.5), (xe, yb, 2.5), (xe + 0.95, yb, 2.2), (xe + 0.95, ya, 2.2)], t, (1, 0, 3)); F.plan([(xe, ya, 2.48), (xe, yb, 2.48), (xe + 0.95, yb, 2.18), (xe + 0.95, ya, 2.18)], t, (-1, 0, -3), 1.15)
            F.plan([(xe + 0.95, ya, 2.2), (xe + 0.95, yb, 2.2), (xe + 0.95, yb, 2.04), (xe + 0.95, ya, 2.04)], t, (1, 0, 0))
        for i in range(n):
            ya, yb = y0 + i * pas + 0.06, y0 + (i + 1) * pas - 0.06; k = i * 3 + int(y0); q = xe + 0.012
            F.plan([(q, ya + 0.12, 0.12), (q, yb - 0.12, 0.12), (q, yb - 0.12, 0.8), (q, ya + 0.12, 0.8)], VERT_C, (1, 0, 0), 0.9)
            if (k * 7 + 3) % 5 < 2:                                              # baie close : deux panneaux
                ym = (ya + yb) / 2
                for a, b in ((ya + 0.12, ym - 0.05), (ym + 0.05, yb - 0.12)): F.plan([(q, a, 1.0), (q, b, 1.0), (q, b, 2.3), (q, a, 2.3)], VERT_C, (1, 0, 0), 0.9)
                continue
            F.plan([(q, ya + 0.3, 0.95), (q, yb - 0.3, 0.95), (q, yb - 0.3, 2.3), (q, ya + 0.3, 2.3)], (24, 32, 28), (1, 0, 0))
            F.bloc(xe, ya + 0.25, xe + 0.3, yb - 0.25, 0.87, 0.95, CAG, 'hbsne')
            for yy, v in ((ya + 0.3, 1), (yb - 0.3, -1)):                        # volets ouverts à l'équerre, deux faces
                vol = [(xe, yy, 0.95), (xe + 0.5, yy - v * 0.14, 0.95), (xe + 0.5, yy - v * 0.14, 2.3), (xe, yy, 2.3)]
                F.plan(vol, VERT_C, (0.3, -v, 0)); F.plan([(a, b + v * 0.02, c) for a, b, c in vol], VERT, (-0.3, v, 0))
            for j in range(4):                                                   # potées de la tablette, de hauteurs inégales
                yy = ya + 0.5 + (yb - ya - 1.0) * j / 3; hp = 0.3 + 0.2 * ((k + j * 3) % 4) / 3
                F.prisme(xe + 0.15, yy, 0.09, 0.12, 0.95, 1.09, 4, (170, 96, 66)); touffe(xe + 0.15, yy, 1.02, 0.62, hp + 0.32, k + j, (1, 0))
                if (j + k) % 3: gerbe(xe + 0.17, yy, 1.06, 0.58, hp + 0.46, k + j, k + j * 5, (1, 0))
            yc = ya + 0.5 + 0.6 * ((k * 3) % 4) / 3                              # cagettes au pied, l'une garnie
            F.bloc(xe + 0.1, yc, xe + 0.5, yc + 0.6, 0, 0.32, CAG, 'hsnoe'); F.bloc(xe + 0.12, yc + 0.72, xe + 0.52, yc + 1.3, 0, 0.3, (126, 98, 66), 'hsnoe')
            touffe(xe + 0.3, yc + 0.3, 0.26, 0.76, 0.56, k, (1, 0)); gerbe(xe + 0.32, yc + 0.3, 0.3, 0.68, 0.62, k, k * 3 + 1, (1, 0))
            gerbe(xe + 0.34, yc + 1.0, 0.26, 0.6, 0.5, k + 2, k * 5 + 2, (1, 0))
        solide((x0 - 1.35 + x1 + 0.6) / 2, (y0 + y1) / 2, (x1 + 0.6 - x0 + 1.35) / 2, (y1 - y0) / 2, 'zone-kiosque', 2.8); mobilier.append(['kiosque', round((x0 - 1.35 + x1 + 0.6) / 2, 2), round((y0 + y1) / 2, 2), 0])
    def terrasse(s, y0, y1, toile):
        """Terrasse de café le long d'un front de la place : grand store, tables rondes, chaises cannées, jardinières aux deux bouts."""
        px, x = COTES[s]['px'], lambda d: s * (COTES[s]['px'] - d)
        n = max(2, int(round((y1 - y0) / 2.0)))
        for i in range(n):
            ya, yb = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
            F.plan([(x(0.05), ya, 3.35), (x(0.05), yb, 3.35), (x(2.7), yb, 2.7), (x(2.7), ya, 2.7)], toile, (-s, 0, 2)); F.plan([(x(0.05), ya, 3.33), (x(0.05), yb, 3.33), (x(2.7), yb, 2.68), (x(2.7), ya, 2.68)], tuple(min(255, int(v * 1.15 + 14)) for v in toile), (s, 0, -2), 1.1)
            F.plan([(x(2.7), ya, 2.7), (x(2.7), yb, 2.7), (x(2.7), yb, 2.46), (x(2.7), (ya + yb) / 2, 2.38), (x(2.7), ya, 2.46)], toile, (-s, 0, 0), 0.92)
            for d in (0.75, 2.05):
                xt, yt = x(d), (ya + yb) / 2; F.prisme(xt, yt, 0.03, 0.03, 0.03, 0.72, 3, (40, 42, 44)); F.prisme(xt, yt, 0.32, 0.32, 0.72, 0.76, 7, (206, 200, 188), True)
                for sy in (-1, 1):                                               # chaise : assise, dossier rayé, pieds
                    yc = yt + sy * 0.62; a, b = xt - 0.2, xt + 0.2; c = [(188, 60, 50), (206, 176, 116)][(i + int(d)) % 2]
                    F.bloc(a, yc - 0.2, b, yc + 0.2, 0.43, 0.47, c, 'hbsnoe'); q = yc + sy * 0.2; F.plan([(a, q, 0.47), (b, q, 0.47), (b, q + sy * 0.05, 0.88), (a, q + sy * 0.05, 0.88)], c, (0, 1, 0)); F.plan([(a, q, 0.47), (b, q, 0.47), (b, q + sy * 0.05, 0.88), (a, q + sy * 0.05, 0.88)], c, (0, -1, 0))
                    for xx in (a, b - 0.03): F.plan([(xx, yc - 0.18, 0), (xx, yc + 0.18, 0), (xx, yc + 0.18, 0.43), (xx, yc - 0.18, 0.43)], (150, 116, 74), (-1, 0, 0), 0.8); F.plan([(xx + 0.03, yc - 0.18, 0), (xx + 0.03, yc + 0.18, 0), (xx + 0.03, yc + 0.18, 0.43), (xx + 0.03, yc - 0.18, 0.43)], (150, 116, 74), (1, 0, 0), 0.8)
        for yy in (y0 - 0.35, y1 + 0.35):                                        # haies en bac
            xa, xb = sorted((x(0.1), x(2.6))); F.bloc(xa, yy - 0.22, xb, yy + 0.22, 0, 0.5, VERT, 'hsnoe'); F.bloc(xa + 0.05, yy - 0.18, xb - 0.05, yy + 0.18, 0.5, 1.15, (70, 104, 54), 'hsnoe')
        solide(s * (px - 1.4), (y0 + y1) / 2, 1.35, (y1 - y0) / 2 + 0.55, 'zone-terrasse', 1.1); mobilier.append(['terrasse', round(s * (px - 1.4), 2), round((y0 + y1) / 2, 2), 0])
    def corbeille(x, y):
        """Corbeille de ville : cercle et sac translucide sur un pied de fonte."""
        F.prisme(x, y, 0.2, 0.24, 0.2, 0.86, 8, (150, 176, 140)); F.prisme(x, y, 0.27, 0.27, 0.84, 0.92, 8, VERT, True); F.prisme(x + 0.26, y, 0.04, 0.04, 0, 1.05, 4, VERT)
        solide(x, y, 0.26, 0.26, 'zone-corbeille', 1.0); mobilier.append(['corbeille', round(x, 2), round(y, 2), 0])
    def kiosque(x, y):
        """Kiosque à journaux vert à huit pans : soubassement à panneaux, vitrines closes sans titre ni affiche, marquise à festons, dôme à côtes et épi."""
        q = math.pi / 8
        F.prisme(x, y, 1.45, 1.45, 0, 0.9, 8, VERT, rot=q); F.prisme(x, y, 1.36, 1.36, 0.9, 2.3, 8, (112, 122, 118), rot=q); F.prisme(x, y, 1.45, 1.45, 2.3, 2.55, 8, VERT_C, rot=q)
        for k in range(8):
            a = q + k * math.pi / 4; F.prisme(x + 1.42 * math.cos(a), y + 1.42 * math.sin(a), 0.09, 0.09, 0, 2.55, 4, VERT_C, rot=a); b = a + math.pi / 8
            cx, cy, tx, ty = x + 1.37 * math.cos(b), y + 1.37 * math.sin(b), -math.sin(b), math.cos(b)
            F.plan([(cx - tx * 0.36, cy - ty * 0.36, 0.2), (cx + tx * 0.36, cy + ty * 0.36, 0.2), (cx + tx * 0.36, cy + ty * 0.36, 0.75), (cx - tx * 0.36, cy - ty * 0.36, 0.75)], VERT_C, (math.cos(b), math.sin(b), 0))
        F.prisme(x, y, 1.95, 1.75, 2.5, 2.68, 8, VERT_C, rot=q); F.prisme(x, y, 1.75, 1.35, 2.68, 3.05, 8, (60, 92, 80), rot=q); F.prisme(x, y, 1.35, 0.5, 3.05, 3.5, 8, (70, 104, 90), rot=q); F.prisme(x, y, 0.5, 0.42, 3.5, 3.72, 8, VERT, rot=q); F.prisme(x, y, 0.42, 0.0, 3.72, 4.3, 8, VERT_C, rot=q)
        F.prisme(x, y, 1.95, 1.95, 2.3, 2.5, 8, VERT, rot=q)
        solide(x, y, 1.4, 1.4, 'zone-kiosque', 3.3); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def colonne(x, y):
        """Colonne d'affichage vert sombre, sans affiche lisible : fût, marquise, dôme."""
        F.prisme(x, y, 0.7, 0.7, 0, 0.35, 10, VERT); F.prisme(x, y, 0.62, 0.62, 0.35, 2.7, 10, (196, 188, 170)); F.prisme(x, y, 0.95, 0.8, 2.7, 2.9, 10, VERT)
        F.prisme(x, y, 0.72, 0.2, 2.9, 3.5, 10, (44, 70, 58)); F.prisme(x, y, 0.12, 0.0, 3.5, 3.9, 5, VERT)
        solide(x, y, 0.7, 0.7, 'zone-kiosque', 3.5); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def banc(x, y, lg):
        """Long banc double à lattes vert bouteille sur piètements de fonte blanche à volutes."""
        a, b = y - lg / 2, y + lg / 2
        for s_ in (-1, 1):
            for d in (0.14, 0.3, 0.46): F.bloc(*sorted((x + s_ * d, x + s_ * (d + 0.12)))[:1], a, max(x + s_ * d, x + s_ * (d + 0.12)), b, 0.42, 0.46, VERT_C, 'hsnoe')
            for z in (0.58, 0.76): F.bloc(min(x + s_ * 0.06, x + s_ * 0.09), a, max(x + s_ * 0.06, x + s_ * 0.09), b, z, z + 0.12, VERT_C, 'hsnoe')
        for yy in np.linspace(a + 0.15, b - 0.15, max(2, int(lg / 1.9))):
            yy = float(yy); F.bloc(x - 0.05, yy - 0.03, x + 0.05, yy + 0.03, 0, 0.98, BLANC_F, 'hsnoe'); F.prisme(x, yy, 0.08, 0.08, 0.98, 1.1, 5, BLANC_F, True)
            for s_ in (-1, 1): F.plan([(x, yy, 0.42), (x + s_ * 0.6, yy, 0.42), (x + s_ * 0.5, yy, 0.0), (x + s_ * 0.36, yy, 0.0), (x + s_ * 0.3, yy, 0.26)], BLANC_F, (0, -1, 0)); F.plan([(x, yy + 0.02, 0.42), (x + s_ * 0.6, yy + 0.02, 0.42), (x + s_ * 0.5, yy + 0.02, 0.0), (x + s_ * 0.36, yy + 0.02, 0.0), (x + s_ * 0.3, yy + 0.02, 0.26)], BLANC_F, (0, 1, 0))
        solide(x, y, 0.55, lg / 2, 'zone-banc', 0.9); mobilier.append(['banc', round(x, 2), round(y, 2), 0])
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
    for (y0, y1), t in zip(((540, 546), (557, 571), (574, 581), (584, 599), (601, 616)), ((46, 104, 78), (176, 44, 44), (46, 104, 78), (212, 160, 60), (46, 104, 78))): hutte(40.2, y0, 44.5, y1, t)
    for s, y0, y1, t in ((1, 512.0, 528.0, (168, 36, 42)), (1, 584.0, 598.0, (30, 92, 72)), (-1, 526.0, 540.0, (30, 92, 72)), (-1, 590.0, 604.0, (168, 36, 42))): terrasse(s, y0, y1, t)
    for x, y in ((-10.0, 226.0), (10.6, 281.0), (-10.0, 333.0), (-14.8, 386.0), (15.8, 430.0), (-49.1, 522.0), (49.1, 552.0), (49.1, 600.0), (-49.1, 604.0)): corbeille(x, y)
    kiosque(-44.0, 512.0); kiosque(44.0, 630.0); colonne(-30.0, 460.0); colonne(36.0, 460.0); colonne(-39.6, 641.5)
    # T302 : le nord de l'église, d'après OpenStreetMap (relevé du 25 déc., repère du jeu) : deux candélabres au bord de la dalle
    # (-25,4 et 34,4 ; 651,7), la traversée piétonne de l'axe (-0,2 ; 652,6 à 659,3) et celle du nord-est (48,7 ; 654,8) avec leurs
    # feux, la traversée cyclable (4,1), deux groupes de six arceaux à vélos (-40,4 ; 629,3 et -2,9 ; 661,8), la bouche de métro
    # (60,8 ; 622,7) et son ascenseur (60,2 ; 630,4) sur le trottoir est. Le relevé n'y donne ni arbre, ni banc, ni kiosque.
    GRIS, NOIR = (120, 124, 126), (34, 34, 38)
    reverbere(-25.4, ESP_Y1 - 0.9, False); reverbere(34.4, ESP_Y1 - 0.9, False)
    for x in (-0.2, 48.7): feu(x - 2.5, ESP_Y1 - 0.5, 1); feu(x + 2.5, NORD_Y + 0.5, -1)
    for x in (-4.4, -3.4, 3.0, 6.0, 7.0, 44.9, 45.9, 51.5): potelet(x, ESP_Y1 - 0.45); potelet(x, NORD_Y + 0.45)
    def repere(x, y, en_y): return (lambda u, v: (x + v, y + u)) if en_y else (lambda u, v: (x + u, y + v))
    def boite(T, u0, v0, u1, v1, z0, z1, c, faces='hsnoe'):
        (xa, ya), (xb, yb) = T(u0, v0), T(u1, v1); F.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, faces)
    def lame(T, pts, c, ep=0.02):
        """Plaque mince debout dans le plan de l'axe (points (u, z)), deux faces."""
        nv = tuple(b - a for a, b in zip(T(0, 0), T(0, 1))) + (0,)
        F.plan([T(u, 0) + (z,) for u, z in pts], c, nv); F.plan([T(u, -ep) + (z,) for u, z in pts], c, tuple(-v for v in nv))
    def tube(T, a, b, w, c):
        d = math.hypot(b[0] - a[0], b[1] - a[1]); nu, nz = -(b[1] - a[1]) / d * w, (b[0] - a[0]) / d * w
        lame(T, [(a[0] - nu, a[1] - nz), (b[0] - nu, b[1] - nz), (b[0] + nu, b[1] + nz), (a[0] + nu, a[1] + nz)], c)
    def roue(T, u, ray):
        P = [(u + ray * math.cos(a * math.pi / 3), ray + ray * math.sin(a * math.pi / 3)) for a in range(6)]
        lame(T, P[:4], NOIR); lame(T, [P[0], P[3], P[4], P[5]], NOIR)
    def arceau(x, y, en_y):
        """Arceau à vélos : deux montants et une barre, 0,8 m."""
        T = repere(x, y, en_y)
        for u in (-0.35, 0.35): q = T(u, 0); F.prisme(q[0], q[1], 0.03, 0.03, 0, 0.8, 3, GRIS)
        boite(T, -0.38, -0.03, 0.38, 0.03, 0.78, 0.84, GRIS, 'hbsnoe')
    def velo(x, y, en_y, c):
        """Vélo attaché à un arceau : roues sombres, cadre en tubes, selle, guidon."""
        T = repere(x, y, en_y); roue(T, -0.52, 0.33); roue(T, 0.52, 0.33)
        for a, b in (((-0.18, 0.84), (0.38, 0.86)), ((0.38, 0.86), (0.0, 0.3)), ((-0.18, 0.84), (0.0, 0.3)), ((-0.52, 0.33), (-0.18, 0.84)), ((0.52, 0.33), (0.36, 1.0))): tube(T, a, b, 0.022, c)
        boite(T, -0.3, -0.07, -0.06, 0.07, 0.86, 0.92, NOIR); boite(T, 0.33, -0.25, 0.39, 0.25, 0.98, 1.03, NOIR)
    def scooter(x, y, en_y, c):
        """Scooter garé : petites roues, caisse, selle, tablier, guidon. Ni marque ni plaque lisible."""
        T = repere(x, y, en_y); roue(T, -0.6, 0.22); roue(T, 0.62, 0.22)
        boite(T, -0.78, -0.16, 0.08, 0.16, 0.26, 0.6, c); boite(T, -0.7, -0.14, 0.0, 0.14, 0.6, 0.76, NOIR); boite(T, 0.08, -0.15, 0.5, 0.15, 0.2, 0.3, NOIR, 'hsn' if not en_y else 'hoe')
        boite(T, 0.46, -0.17, 0.56, 0.17, 0.25, 1.0, c); boite(T, 0.5, -0.3, 0.58, 0.3, 1.0, 1.06, NOIR, 'hbsnoe')
    for k in range(6): arceau(-40.4, 626.8 + k, False); arceau(-5.4 + k, 660.6, True)
    velo(-40.3, 626.92, False, (176, 48, 44)); velo(-40.5, 628.7, False, (60, 84, 120)); velo(-40.35, 630.92, False, (206, 200, 188))
    velo(-3.28, 660.5, True, (40, 96, 78)); velo(-1.52, 660.7, True, (190, 150, 60))
    for k, c in enumerate(((54, 58, 64), (150, 40, 40), (212, 208, 198))): scooter(-40.6, 633.4 + 0.85 * k, False, c)
    solide(-40.4, 629.3, 1.0, 3.0, 'zone-borne', 1.0); solide(-40.6, 634.25, 0.9, 1.3, 'zone-borne', 1.0); solide(-2.9, 660.6, 3.0, 1.0, 'zone-borne', 1.0)
    # bouche de métro : trémie sombre, marches qui descendent vers le sud, garde-corps de fonte sur trois côtés, mât à globe sans inscription
    bx, by = 61.3, 622.7
    F.plan([(bx - 0.8, by - 1.9, SLAB_H + 0.02), (bx + 0.8, by - 1.9, SLAB_H + 0.02), (bx + 0.8, by + 1.9, SLAB_H + 0.02), (bx - 0.8, by + 1.9, SLAB_H + 0.02)], (22, 22, 24), (0, 0, 1))
    for j in range(4): ya = by + 1.9 - 0.42 * (j + 1); F.plan([(bx - 0.8, ya, SLAB_H + 0.03), (bx + 0.8, ya, SLAB_H + 0.03), (bx + 0.8, ya + 0.3, SLAB_H + 0.03), (bx - 0.8, ya + 0.3, SLAB_H + 0.03)], tuple(int(150 - 34 * j) for _ in range(3)), (0, 0, 1))
    for xa, ya, xb, yb in ((bx - 0.9, by - 1.95, bx - 0.8, by + 1.95), (bx + 0.8, by - 1.95, bx + 0.9, by + 1.95), (bx - 0.9, by - 2.05, bx + 0.9, by - 1.95)):
        F.bloc(xa, ya, xb, yb, 0, SLAB_H + 0.22, (176, 170, 158), 'hsnoe'); F.bloc(xa + 0.02, ya + 0.02, xb - 0.02, yb - 0.02, 1.0, 1.07, VERT, 'hbsnoe')
    for xx in (bx - 0.85, bx + 0.85):
        for yy in (by - 2.0, by - 0.7, by + 0.6, by + 1.9): F.prisme(xx, yy, 0.035, 0.035, SLAB_H + 0.2, 1.0, 3, VERT)
    F.prisme(bx - 1.0, by + 2.2, 0.06, 0.05, 0, 3.0, 4, VERT); F.prisme(bx - 1.0, by + 2.2, 0.2, 0.2, 3.0, 3.34, 5, (236, 228, 200), True)
    F.bloc(59.5, 629.6, 61.1, 631.2, 0, 2.5, (126, 146, 152), 'snoe'); F.bloc(59.4, 629.5, 61.2, 631.3, 2.5, 2.62, (58, 62, 64), 'hbsnoe')
    solide(bx, by - 0.05, 0.9, 2.0, 'zone-borne', 1.1); solide(bx - 1.0, by + 2.2, 0.08, 0.08, 'zone-potelet', 3.0); solide(60.3, 630.4, 0.9, 0.9, 'zone-kiosque', 2.6)
    # T302 (B651) : voie de service du parc souterrain (relevé : x = -43, y 614,5 à 658 ; `RAMPE`). Le monde est plat : la descente est une
    # trémie entre trois parapets de pierre, son sol s'assombrit vers une dalle de couverture sous laquelle il disparaît (bouche
    # noire), une lisse rayée la ferme. Un seul solide, haut : on n'y entre pas et on ne monte pas sur ce qui n'a pas de fond.
    def rampe(rx0, rx1, ry0, ry1, ryc, pierre=(186, 180, 168)):
        for xa, ya, xb, yb in ((rx0, ry0, rx0 + 0.25, ry1), (rx1 - 0.25, ry0, rx1, ry1), (rx0 + 0.25, ry0, rx1 - 0.25, ry0 + 0.25)):
            F.bloc(xa, ya, xb, yb, 0, 1.0, pierre, 'hsnoe'); F.bloc(xa - 0.03, ya - 0.03, xb + 0.03, yb + 0.03, 1.0, 1.07, (206, 200, 188), 'hsnoe')
        for j, gris in enumerate((58, 40, 26, 16)):
            ya, yb = ry1 - (ry1 - ryc) * (j + 1) / 4, ry1 - (ry1 - ryc) * j / 4
            F.plan([(rx0 + 0.25, ya, SLAB_H + 0.02), (rx1 - 0.25, ya, SLAB_H + 0.02), (rx1 - 0.25, yb, SLAB_H + 0.02), (rx0 + 0.25, yb, SLAB_H + 0.02)], (gris, gris, gris + 3), (0, 0, 1))
        F.bloc(rx0 + 0.25, ry0 + 0.25, rx1 - 0.25, ryc, 0.8, 1.0, pierre, 'hn'); F.plan([(rx0 + 0.25, ryc - 0.02, SLAB_H), (rx1 - 0.25, ryc - 0.02, SLAB_H), (rx1 - 0.25, ryc - 0.02, 0.8), (rx0 + 0.25, ryc - 0.02, 0.8)], (9, 9, 11), (0, 1, 0))
        F.prisme(rx1 - 0.5, ry1 - 0.4, 0.09, 0.09, 0, 1.1, 4, (60, 62, 66), True)
        for j in range(4):
            xa, xb = rx1 - 0.5 - 0.68 * (j + 1), rx1 - 0.5 - 0.68 * j
            F.bloc(xa, ry1 - 0.45, xb, ry1 - 0.35, 0.92, 1.02, (196, 44, 40) if j % 2 == 0 else (236, 234, 226), 'hbsn')
        solide((rx0 + rx1) / 2, (ry0 + ry1) / 2, (rx1 - rx0) / 2, (ry1 - ry0) / 2, 'zone-kiosque', 2.6)
    rampe(*RAMPE)
    G.grille(F, solide)
    # T282 : cônes de béton blanc reliés par des chaînes, au bord de la contre-allée le long de la grille (photos) : par groupes de
    # quatre, un solide par groupe (la chaîne ne se traverse pas), des passages de 5 m entre les groupes
    def cone(x, y): F.prisme(x, y, 0.19, 0.06, 0, 0.74, 5, (232, 230, 222), True, rot=0.3)
    for s in (-1, 1):
        x = s * (ALLEE_X[0] + 0.25); y = ESP_Y0 + 13.0
        while y + 3 * CONES_PAS < ESP_Y1 - 13.0:
            for k in range(4):
                ya = y + k * CONES_PAS; cone(x, ya)
                if k < 3:
                    for (y0, z0), (y1, z1) in (((ya, 0.62), (ya + CONES_PAS / 2, 0.42)), ((ya + CONES_PAS / 2, 0.42), (ya + CONES_PAS, 0.62))):
                        for v in (-1, 1): F.plan([(x, y0, z0), (x, y1, z1), (x, y1, z1 + 0.045), (x, y0, z0 + 0.045)], (38, 38, 42), (v, 0, 0))
            solide(x, y + 1.5 * CONES_PAS, 0.2, 1.5 * CONES_PAS + 0.2, 'zone-borne', 0.74)
            y += 3 * CONES_PAS + 5.0
    # platanes du relevé (§ 2.5), T284 : un bois du paquet copié par instances (trois niveaux par la distance) et des houppiers de
    # cartes découpées cuits en trois blocs (rue, place côté ouest, côté est), voir zones_royale_platanes.py. Deux rangs le long de la
    # rue au nord du carrefour, doubles rangs de part et d'autre de l'église, un rang au sud de la place.
    arbres = [(s * x, float(y)) for s, x in ((-1, 15.0), (1, 15.8)) for y in np.arange(373.0, FIN - 4, 6.5)]
    arbres += [(x, float(y)) for x in (-47.5, -38.0) for y in np.arange(510.0, 631.0, 9.5)] + [(x, float(y)) for x in (37.8, 46.7) for y in np.arange(506.0, 631.0, 9.5)]
    arbres += [(s * float(x), 461.0) for s in (-1, 1) for x in np.arange(27.0, 60.0, 8.5)]
    poses, HOUP = [], {k: PL.Houppiers(O) for k in ('', '-no', '-ne')}
    for x, y in arbres:
        h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; rot, ech = round(h * 6.283, 3), round(0.92 + 0.34 * ((h * 7.3) % 1), 3)
        poses += [round(x, 2), 0.0, round(-y, 2), rot, ech]; solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
        HOUP['' if y < PLATANES_Y else '-no' if x < 0 else '-ne'].arbre(round(x, 2), round(y, 2), rot, ech)
    for x, y, z, k, g in PARTERRES:                                              # parterres du palier de l'église : vus des deux côtés
        touffe(x, y, z, 0.7, 0.36, k, (0, -1), 1, True); gerbe(x, y, z + 0.02, 0.66, 0.44 + 0.1 * (k % 3), k, g, (0, -1), True)
    for q in BOUQ: HOUP['-no' if q[0] < 0 else '-ne'].fleur(*q)
    BOIS = PL.bois()
    inst = [dict(nom='platanes', modele='platane', mat='z-platane', niveaux=PL.NIVEAUX, poses=poses)]

    trottoirs = [[[round(x, 2), round(y, 2)] for x, y in poly] for poly, _ in DAL]
    # T282 (B580) : mobilier et église en blocs taillés au plan y = COUPE_Y (et x = 0 au nord) : dos à la place de la Madeleine, ce
    # qui est derrière la caméra n'est plus dessiné. Le bloc du sud va jusqu'à COUPE_Y pour que les trois vues de retour vers la
    # place de la Concorde gardent leur nombre d'appels de dessin (un bloc de mobilier, comme avant).
    FS, FN = trancher(F, 'y', COUPE_Y); FNO, FNE = trancher(FN, 'x', 0.0)
    ES, EN = trancher(E.soleil, 'y', COUPE_Y); DS, DN = trancher(E.dos, 'y', COUPE_Y)
    mailles = [dict(nom='royale-sol', mat='z-sol', m=sol, ombre=1), dict(nom='royale-bordures', mat='z-bordure', m=bord, ombre=1),
               dict(nom='royale-peinture', mat='z-peinture', m=peint, ombre=1, ordre=-5),
               dict(nom='royale-murs', mat='z-mur', m=MUR_SOLEIL), dict(nom='royale-murs-dos', mat='z-mur-dos', m=MUR_DOS), dict(nom='royale-murs-ombre', mat='z-mur-ombre', m=M.ombre),
               *[dict(nom='royale-murs' + k, mat='z-mur' + k, m=m) for k, m in (('-b', MUR_SOLEIL_B), ('-dos-b', MUR_DOS_B), ('-ombre-b', OMBRE_B)) if m.tri()],
               dict(nom='royale-pierre', mat='vcFlatP', m=P),
               dict(nom='royale-eglise', mat='z-eglise', m=ES), dict(nom='royale-eglise-dos', mat='z-eglise-dos', m=DS),
               dict(nom='royale-eglise-nord', mat='z-eglise', m=EN), dict(nom='royale-eglise-dos-nord', mat='z-eglise-dos', m=DN),
               dict(nom='royale-mobilier', mat='vcFlat', m=FS), dict(nom='royale-mobilier-no', mat='vcFlat', m=FNO), dict(nom='royale-mobilier-ne', mat='vcFlat', m=FNE),
               *[dict(nom='royale-platanes' + k, mat='z-feuilles', m=m, plans=1) for k, m in HOUP.items()], *[dict(nom=n, mat='z-platane', m=m, modele=True) for n, m in BOIS]]
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), rep=1, aniso=4),
                dict(nom='sol-m', l=Fe.W // 2, h=Fe.H // 2, c=4, data=masq.tobytes(), rep=1, aniso=1),
                dict(nom='facade', l=rgb.shape[1], h=rgb.shape[0], c=0, data=webp(rgb), rep=1, aniso=8, srgb=1, type='image/webp'),
                dict(nom='facade-m', l=masque.shape[1], h=masque.shape[0], c=4, data=masque.tobytes(), rep=1, aniso=4),
                dict(nom='eglise', l=U.L, h=U.H, c=0, data=webp(U.atlas_eglise(), 90), rep=0, aniso=8, srgb=1, type='image/webp'),
                dict(nom='pierre-m', l=2, h=2, c=4, data=bytes((0, 235, 0, 255)) * 4, rep=1, aniso=1),
                dict(nom='feuilles', l=PL.L_AT, h=PL.H_AT, c=0, data=PL.atlas()[0], rep=0, aniso=4, srgb=1, type='image/webp'),
                # T302 (B636) : écorce de platane tirée d'une photo CC0, lue par le bois de la place à la place de sa tuile de sillons
                dict(nom='ecorce-platane', l=PL.COTE_EC, h=PL.COTE_EC, c=1, data=PL.ecorce(), rep=1, aniso=4)]
    # l'ombre portée sur un mur tourné vers l'ouest (soleil.ts `ombreMur`, avec le gain de la pierre au soleil)
    nl_o = 0.92 * math.cos(math.atan(1 / 1.7))
    mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=SEL),
            dict(nom='z-bordure', base='bordure', tex={'solCarte': 'sol'}), dict(nom='z-peinture', base='peinture', tex={'solCarte': 'sol', 'matMask': 'sol-m'}),
            dict(nom='z-mur', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=[1, 1, 1]),
            dict(nom='z-mur-ombre', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=[round(v * r, 4) for v, r in zip(ombre_mur(nl_o, PIERRE_SOLEIL), RENVOI)]),
            dict(nom='z-mur-dos', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=list(RENVOI)),
            *[dict(nom=n + '-b', base='t38-vitres', tex={'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}, coul=[round(v * t, 4) for v, t in zip(c, TON_B)])
              for n, c in (('z-mur', (1, 1, 1)), ('z-mur-ombre', [v * r for v, r in zip(ombre_mur(nl_o, PIERRE_SOLEIL), RENVOI)]), ('z-mur-dos', RENVOI))],
            dict(nom='z-eglise', base='t38-vitres', tex={'map': 'eglise', 'roughnessMap': 'pierre-m', 'metalnessMap': 'pierre-m'}, coul=[1.22, 1.19, 1.14]),
            dict(nom='z-eglise-dos', base='t38-vitres', tex={'map': 'eglise', 'roughnessMap': 'pierre-m', 'metalnessMap': 'pierre-m'}, coul=list(RENVOI)),
            dict(nom='z-feuilles', base='ajoure', tex={'map': 'feuilles'}), dict(nom='z-platane', base='bois-arbre', tex={'uEcorce': 'ecorce-platane'}, uni={'uEcHaut': PL.HAUT_EC})]
    return solides, trottoirs, mailles, textures, mats, mobilier, inst
