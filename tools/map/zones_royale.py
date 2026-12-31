"""Rue Royale et place de la Madeleine (T191, détail T260 ; deux lieux depuis T556, coupés par `zones_madeleine.py`) : l'aspect de la zone, cuit hors ligne. Le plan des murs vient du relevé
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
from zones_outils import Bordures, Feuille, Maille, Ombres, Peinture, ReliefRenvoi, SLAB_H
import zones_royale_facades as A
import zones_royale_eglise as G
import zones_royale_platanes as PL
import sol_rue as SR  # noqa: E402  (tools/lieux/commun)
import voirie as V  # noqa: E402  (tools/lieux/commun)
from commerces import Commerces  # noqa: E402  (tools/lieux/commun)
from facades import RENVOI, Facades, haut_maison, maisons_tirees  # noqa: E402  (tools/lieux/commun)
from sol_rue import DALLE, ENROBE, ENROBE_Z, PARVIS, PAVE  # noqa: E402
from mobilier_rue import deux_roues, poseur, rue  # noqa: E402  (tools/lieux/commun)
import raccord as RA  # noqa: E402  (tools/lieux/commun)
import boutiques_luxe as BL  # noqa: E402  (tools/lieux/commun)
import fiches as F_  # noqa: E402  (tools/lieux/commun)
import malesherbes as MB  # noqa: E402  (tools/lieux/commun)
import seze as SZ  # noqa: E402  (tools/lieux/commun)
import aplats  # noqa: E402  (tools/lieux/commun)

RUE, Y_BORD, Y_BLOC = 11.4, 172.0, 194.84        # demi-largeur entre les palais, bord de la place, fin des palais (palais.ts)
H_PAL = 24.0                                      # hauteur des palais
# corniche, faîte du brisis, recul du faîte de la rue au sud du carrefour (relevé : 16 m). Le lointain de la place porte les mêmes
# hauteurs (`ROYALE_HAUT`, client/src/lointain.ts), et pour le nord la moyenne des immeubles d'ici : rien ne saute au relais.
H_S, F_S, REC_S = 16.0, 19.5, 2.3
REC_N, COMBLE_N = 2.0, 3.3                        # immeubles du nord et de la place : recul et hauteur du comble
# Immeubles du pâté nord de la rue, du relevé (§ 2.3) : (y de, y à, étages), côté ouest puis est ; ailleurs ils sont tirés au sort
ETAGES_NORD = {2: [(365, 397, 6), (397, 415, 7), (415, 427, 6), (427, 433, 6), (433, 443, 6), (443, 457, 4)],
               3: [(365, 384, 5), (384, 398, 6), (398, 411, 7), (411, 425, 6), (425, 439, 5), (439, 457, 7)]}
BORD_S, BORD_N = (8.7, 9.3), (13.4, 14.4)         # bordures de la chaussée (|x| ouest, x est) avant et après la rue Saint-Honoré
PLACE_X, PY = (64.8, 64.5), 662.0                 # fronts bâtis de la place de la Madeleine, façade qui la ferme au nord (T383 : au bord même de l'aire)
# T383 : la rue Tronchet s'ouvre dans cette façade, d'un front à l'autre (|x| ouest, est) ; demi-chaussée, pan coupé des trottoirs.
# Les deux immeubles qui la bordent ont la hauteur de ceux de la rue : (début, fin, hauteur, dessin) le long de chaque morceau
FRONT_N, BOUCHE, PAN = (14.3, 14.2), 7.0, 2.2
MAISONS_NORD = {6: [(0.0, 18.4, 16.8, 0), (18.4, 32.2, 16.8, 1), (32.2, 50.5, 23.0, 2)], 7: [(0.0, 13.0, 23.0, 1), (13.0, 24.5, 23.0, 2), (24.5, 24.6, 19.9, 0)]}
ROUTE_X, SUD_Y, NORD_Y = (59.3, 59.0), 465.0, 658.0   # bordure des trottoirs des fronts, du sud et du nord de la place
ESP_X, ESP_Y0, ESP_Y1, PARVIS_X, PARVIS_Y = 50.0, 506.0, 648.0, 27.5, 490.0   # esplanade piétonne autour de l'église, son avancée
REBOND = 0.4                                      # part de soleil renvoyée au sol à l'ombre (`ROYALE_REBOND`, client/src/lointain.ts)
FOND = 85.0                                       # profondeur des rues transversales jusqu'à la façade qui les ferme
PLI_X, PLI_Y = 15.5, 516.0                        # au-delà de PLI_Y la feuille de sol repliée n'a que |x| > PLI_X (zones_outils.Feuille)
CLARTE, CLARTE_Y = 1.24, (176.0, 204.0)           # sol de la rue plus clair que l'enrobé de la place : rampe de y à y, pour ne rien montrer à la porte
ALLEE_X = (28.6, 32.4, 34.6)                       # contre-allées de l'église : bord côté grille, rive du stationnement, bord extérieur
CONES_PAS = 3.0
FOND_MUR = (18.0, 405.0)                           # T284 : point du sol dont le mur de fond des façades prend le texel
PLATANES_Y = 470.0                                 # T284 : au sud, les houppiers de la rue ; au nord, ceux de la place, par côté
VELOS = [[-40.3, 627.3, 0.0], [-40.5, 629.3, 0.0], [-40.35, 631.3, 0.0]]   # T563 : vélos garés entre les arceaux, [x, y, cap] : le jeu les pose (`vie.velos`)
# T563 : de même pour les scooters du même trottoir (`vie.scooters`) ; T1022 (B676) : et deux groupes rue Royale, entre deux bornes, l'avant vers la chaussée
SCOOTERS = [[-40.6, 633.4, 0.0], [-40.6, 634.25, 0.0], [-40.6, 635.1, 0.0],
            [-10.55, 325.3, 0.0], [-10.6, 326.2, 0.0], [-10.5, 327.15, 0.0], [-10.6, 328.1, 0.0],
            [11.1, 298.4, 3.142], [11.15, 299.35, 3.142], [11.05, 300.3, 3.142]]
# T302 (B651), relevé d'OpenStreetMap au nord de l'église : piste cyclable en travers de la dalle (axe, demi-largeur), arrêtée au
# bord droit de la dalle du paquet ; voie de service du parc souterrain (x ouest, x est, fond de la trémie, bouche, dalle de couverture) :
# le relevé la mène à y = 614,5, où le paquet a un banc (-42,7 ; 612, long de 6 m) : la trémie s'arrête 2 m avant lui
PISTE, PISTE_DEMI = ((4.15, 632.3), (25.2, 647.7)), 0.75
RAMPE = (-45.4, -42.0, 617.0, 634.0, 624.0)


def maisons(y0, L, genre, graine):
    """Immeubles d'une façade du nord ou de la place, du relevé où il les donne (`ETAGES_NORD`), sinon tirés (commun/facades.py)."""
    if genre == 'P': return [(0.0, L, H_PAL, 0)]
    if graine in MAISONS_NORD: return MAISONS_NORD[graine]
    if graine in ETAGES_NORD:
        r = [(max(0.0, ya - y0), min(L, yb - y0), e) for ya, yb, e in ETAGES_NORD[graine]]; r[-1] = (r[-1][0], L, r[-1][2])
        return [(a, b, haut_maison(e), (i + graine) % 3) for i, (a, b, e) in enumerate(r)]
    return maisons_tirees(L, graine)


def arbres_place():
    """Platanes des doubles rangs de part et d'autre de l'église, dans l'ordre où leurs houppiers sont tirés (T383 : la rue Tronchet
    les redessine de loin, `raccord.madeleine`)."""
    return [(x, float(y)) for x in (-47.5, -38.0) for y in np.arange(510.0, 631.0, 9.5)] + [(x, float(y)) for x in (37.8, 46.7) for y in np.arange(506.0, 631.0, 9.5)]


def commerces(FACADES, poser_solide, O):
    """T566 : les commerces des fiches de `royale` et de `madeleine`, et le front de chacun : [(façade, ses commerces)]. Un porche ouvre son front."""
    R = BL.Rue(O, {n: F_.fiches()[n]['paquet']['style']['commerces'] for n in ('royale', 'madeleine')}, REBOND, poser_solide, (199.0, 352.0), {'madeleine': aplats.enseignes(SZ.ENSEIGNES, SZ.PIECES)}); r = []
    for q in FACADES:
        x0, y0, x1, y1, nx, ny = q[:6]; cote = 'm' if (x0, y0) == MB.DEPART else '' if len(q) > 8 and q[8] in SZ.MAISONS else '' if max(abs(x0), abs(x1)) > 65 or q[6] == 'P' else 'e' if nx < -0.9 else 'o' if nx > 0.9 else 's' if ny > 0.9 and y0 > 400 else 'n' if ny < -0.9 and y0 > 600 else ''
        r.append(R.sur(cote, x0, y0, x1, y1) if cote else [])
    return R, r


def port(x, y):
    """Rotation et échelle d'un platane, d'après sa place."""
    h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; return round(h * 6.283, 3), round(0.92 + 0.34 * ((h * 7.3) % 1), 3)


def mobilier_nord(MR):
    """Candélabres, feux et potelets du nord de l'église, vus de la rue Tronchet (T302, T383)."""
    MR.reverbere(-25.4, ESP_Y1 - 0.9, False); MR.reverbere(34.4, ESP_Y1 - 0.9, False)
    for x in (-0.2, 40.2): MR.feu(x - 2.5, ESP_Y1 - 0.5, 1)
    MR.feu(42.7, NORD_Y + 0.5, -1); MR.feu(BOUCHE + 1.0, NORD_Y + PAN + 0.6, -1)
    for x in (-4.4, -3.4, 3.0, 6.0, 7.0, 36.4, 37.4, 43.0): MR.potelet(x, ESP_Y1 - 0.45)
    for x in (36.4, 37.4, 43.0): MR.potelet(x, NORD_Y + 0.45)


def construire(S):
    """S : relevé { y1, t0, t1, fin, sw, se, nw, ne }. Rend la rue et la place d'un seul tenant ; `zones_madeleine.partager` en fait les deux
    paquets `royale` et `madeleine` (T556)."""
    Y1, T0, T1, FIN, SW, SE, NW, NE = S['y1'], S['t0'], S['t1'], S['fin'], S['sw'], S['se'], S['nw'], S['ne']
    COTES = {-1: dict(xs=SW, xn=NW, ks=BORD_S[0], kn=BORD_N[0], px=PLACE_X[0], rt=ROUTE_X[0]), 1: dict(xs=SE, xn=NE, ks=BORD_S[1], kn=BORD_N[1], px=PLACE_X[1], rt=ROUTE_X[1])}
    O = Ombres(); F = ReliefRenvoi(O, (1, 1, 1), RENVOI, REBOND)
    FA = Facades(O, F, REBOND, (H_S, F_S, REC_S), (REC_N, COMBLE_N))
    # ------------------------------------------------------------------ occulteurs : palais, immeubles et leurs combles, église
    for s in (-1, 1): O.boite(s * RUE, 174.84, s * 105.5, Y1, 0, H_PAL)
    FACADES = []                                                             # (x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes du comble)
    for s in (-1, 1):
        c = COTES[s]; xs, xn, px = c['xs'], c['xn'], c['px']; g = 1 if s > 0 else 0
        FACADES += [(s * RUE, Y_BLOC, s * RUE, Y1, -s, 0, 'P', 1, 0, (0, 0)), (s * RUE, Y1, s * xs, Y1, 0, 1, 'P', 0, 0, (0, 0)),   # flanc du palais et son redan
                    (s * xs, Y1, s * xs, T0, -s, 0, 'S', 2, g, (0, 1)), (s * xs, T0, s * (xs + FOND), T0, 0, 1, 'S', 1, 0, (1, 0)),   # rue au sud, flanc de la rue Saint-Honoré
                    (s * xn, T1, s * (xs + FOND), T1, 0, -1, 'N', 1, 0, (1, 0)), (s * (xs + FOND), T0 - 5, s * (xs + FOND), T1 + 5, -s, 0, 'N', 0, 0, (0, 0)),
                    (s * xn, T1, s * xn, FIN, -s, 0, 'N', 2, 2 + g, (1, 1)), (s * xn, FIN, s * px, FIN, 0, 1, 'N', 1, 0, (1, 0)),
                    *([(s * px, FIN, s * px, SZ.COIN, -s, 0, 'N', 2, 4 + g, (0, 1))] if s > 0 else [(-px, FIN, -px, MB.OUVERT[0], 1, 0, 'N', 2, 4, (0, 0)), (-px, MB.OUVERT[1], -px, PY, 1, 0, 'N', 2, 8, (0, 0))])]   # T566 : le boulevard Malesherbes débouche à l'ouest
    FACADES += [(-PLACE_X[0], PY, -FRONT_N[0], PY, 0, -1, 'N', 2, 6, (0, 0)), (FRONT_N[1], PY, SZ.X0, PY, 0, -1, 'N', 2, 7, (0, 1))]   # T709 : passé x 38,7, le front du nord est dix mètres plus loin (`seze.py`)
    SZ.ajouter(FACADES, MAISONS_NORD)
    BIAIS = [(*q[:6], 'N', q[6], q[7], (0, 0)) for q in MB.fronts()]
    for q in BIAIS:
        if math.dist(q[:2], q[2:4]) < 200: MB.occulter(O, *q[:6], 21.0)
    for x0, y0, x1, y1, nx, ny, genre, _, graine, _ in FACADES:
        L = math.hypot(x1 - x0, y1 - y0); tx, ty = (x1 - x0) / L, (y1 - y0) / L
        if genre == 'S': FA.occulter(x0, y0, x1, y1, nx, ny, H_S, F_S, REC_S)
        elif genre == 'N':
            if min(abs(nx), abs(ny)) > 1e-3: MB.occulter(O, x0, y0, x1, y1, nx, ny, 21.0, 8.0); continue        # T709
            for sa, sb, h, _ in maisons(y0, L, genre, graine): FA.occulter(x0 + tx * sa, y0 + ty * sa, x0 + tx * sb, y0 + ty * sb, nx, ny, h, h + COMBLE_N, REC_N)
    G.occulteurs(O)

    # ------------------------------------------------------------------ atlas de façade, murs, relief de pierre
    # l'église a son maillage : dos à elle (regard vers la place, où chaque triangle compte), elle sort du champ et n'est pas dessinée
    E = G.Sculpte(O, FA.soleil.attrs, FA.soleil.fixes)

    solides, mobilier, PARTERRES = [], [], []
    solide = poseur(solides); FACADES += BIAIS; BQ, SUR = commerces(FACADES, solide, O); FA.bois = (BL.PLEINES, BL.Z_BOIS)
    for q, L in zip(FACADES, SUR):
        murs = [FA.soleil, FA.dos, FA.ombre, FA.soleil_b, FA.dos_b, FA.ombre_b, FA.P, FA.F]; n = [m.n() for m in murs]; FA.vitrines, FA.baies = L, []; FA.rangee(*q, maisons=maisons(q[1], math.hypot(q[2] - q[0], q[3] - q[1]), q[6], q[8]) if q[6] != 'S' else None)
        if q in BIAIS: MB.tirer(murs, n)
        if L: BQ.poser(*q[:6], L, FA.baies, q[6] == 'S')
    SZ.etages(FA); MR = rue(F, solide, mobilier)
    reverbere, borne, jardiniere, corbeille, kiosque, colonne, banc, feu, potelet, cone = (
        MR.reverbere, MR.borne, MR.jardiniere, MR.corbeille, MR.kiosque, MR.colonne, MR.banc, MR.feu, MR.potelet, MR.cone)
    G.eglise(E, F, solide, lambda *a: PARTERRES.append(a))

    # ------------------------------------------------------------------ sol : dallages surélevés, chaussée pavée, feuille peinte
    rect = lambda x0, y0, x1, y1: [(min(x0, x1), min(y0, y1)), (max(x0, x1), min(y0, y1)), (max(x0, x1), max(y0, y1)), (min(x0, x1), max(y0, y1))]
    refuge = lambda s: SR.coins_ronds([(s * 37.0, 471.5), (s * 51.0, 471.5), (s * 51.0, 484.5)], 1.6)      # refuge triangulaire du sud de la place
    DAL, ARETES = [], []                 # dallages (polygone convexe, genre) ; arêtes de bordure [x0, y0, x1, y1, nx, ny] (normale vers la chaussée)
    for s in (-1, 1):
        c = COTES[s]; xs, xn, ks, kn, px, rt = c['xs'], c['xn'], c['ks'], c['kn'], c['px'], c['rt']
        DAL += [(rect(s * ks, Y_BORD, s * RUE, Y1), 'g'), (rect(s * ks, Y1, s * xs, T0 + 3), 'g'), (rect(s * xs, T0, s * (xs + FOND), T0 + 3), 'g'), (rect(s * xn, T1 - 3, s * (xs + FOND), T1), 'g'),
                (rect(s * kn, T1 - 3, s * xn, FIN), 'g'), (rect(s * kn, FIN, s * px, SUD_Y), 'g'), (rect(s * rt, SUD_Y, s * px, NORD_Y), 'g'),
                (refuge(s), 'g')]                                                     # refuge triangulaire du sud de la place
        ARETES += [(s * ks, Y_BORD, s * ks, T0 + 3, -s, 0), (s * RUE, Y_BORD, s * ks, Y_BORD, 0, -1), (s * (xs + FOND), T0 + 3, s * ks, T0 + 3, 0, 1),
                   (s * (xs + FOND), T1 - 3, s * kn, T1 - 3, 0, -1), (s * kn, T1 - 3, s * kn, SUD_Y, -s, 0), (s * kn, SUD_Y, s * rt, SUD_Y, 0, 1), (s * rt, SUD_Y, s * rt, NORD_Y, -s, 0),
                   (s * PLI_X, NORD_Y, SZ.TROT_X if s > 0 else -rt, NORD_Y, 0, -1), (s * PARVIS_X, PARVIS_Y, s * PARVIS_X, ESP_Y0, s, 0), (s * PARVIS_X, ESP_Y0, s * ESP_X, ESP_Y0, 0, -1),
                   (s * ESP_X, ESP_Y0, s * ESP_X, ESP_Y1, s, 0), (s * PLI_X, ESP_Y1, s * ESP_X, ESP_Y1, 0, 1),
                   *SR.rives(refuge(s))]
    # T383 : trottoir du nord, coupé par la chaussée de la rue Tronchet ; ses deux coins sont posés à part (`bouche`)
    for s in (-1, 1): DAL += [(rect(s * PLI_X, NORD_Y, SZ.TROT_X if s > 0 else -COTES[s]['px'], PY), 'g'), ([(s * BOUCHE, PY), (s * BOUCHE, NORD_Y + PAN), (s * (BOUCHE + PAN), NORD_Y), (s * PLI_X, NORD_Y), (s * PLI_X, PY)][::s], 'c')]
    DAL += [(rect(-PARVIS_X, PARVIS_Y, PARVIS_X, ESP_Y0), 'p'), (rect(-ESP_X, ESP_Y0, ESP_X, ESP_Y1), 'p')]
    ARETES += [(-PARVIS_X, PARVIS_Y, PARVIS_X, PARVIS_Y, 0, -1)]; DAL += [(q, 'g') for q in SZ.TROTTOIRS]; ARETES += SZ.ARETES
    Fe = Feuille(lambda x, yb: (yb <= PY + 2) & (np.abs(x) > PLI_X - 0.5) | (yb <= 676.0) & (x > SZ.X0 - 0.5) & (x < SZ.FEUILLE_X + 1), PAVE)
    Fe.masque[:] = (255, 0, 0, 0)                                                # pavés en éventail de la place (canal rouge), sans poli
    dans = lambda poly: SR.dans(Fe, poly)
    # enrobé : carrefour Saint-Honoré et ses branches, contre-allées de l'esplanade le long de l'église
    for q in (rect(-SW - FOND, T0, SE + FOND, T1),): m = dans(q); Fe.rgb[m] = ENROBE; Fe.masque[m] = (0, 0, 255, 0)
    route = Fe.masque[..., 0] == 255
    # traces de roues polies et plus claires, film gras entre elles (deux files par sens)
    for y0, y1, voies in ((Y_BORD - 2, T0, (-6.4, -2.4, 3.0, 7.0)), (T1, SUD_Y + 6, (-10.6, -6.6, -2.6, 3.0, 7.0, 11.0))):
        SR.roues(Fe, (Fe.y >= y0) & (Fe.y < y1) & route, Fe.x, voies)
    for poly, g in DAL:
        if g == 'c': continue
        m = dans(poly); Fe.rgb[m] = PARVIS if g == 'p' else DALLE; Fe.masque[m] = (0, 255, 0, 0)
    SZ.peindre(Fe, dans, DALLE, ENROBE)
    for s in (-1, 1):
        m = dans(rect(s * ALLEE_X[0], ESP_Y0 + 2, s * ALLEE_X[2], ESP_Y1 - 2)); Fe.rgb[m] = ENROBE; Fe.masque[m] = (0, 0, 255, 0)
    m = dans(rect(RAMPE[0], RAMPE[4], RAMPE[1], ESP_Y1)); Fe.rgb[m] = ENROBE; Fe.masque[m] = (0, 0, 255, 0)   # T302 : voie de service du parc souterrain
    SR.caniveaux(Fe, ARETES)
    pied = lambda *a: SR.pied(Fe, *a)                                            # pied des façades et du podium assombri (contact)
    for x0, y0, x1, y1, nx, ny, *_ in FACADES:
        if min(abs(nx), abs(ny)) < 1e-3: pied(x0, y0, x1, y1, nx, ny)
    for s in (-1, 1): pied(s * G.PODIUM_X, G.MARCHES_Y0, s * G.PODIUM_X, 2 * G.CY - G.MARCHES_Y0, s, 0)
    pied(-G.PODIUM_X, G.MARCHES_Y0, G.PODIUM_X, G.MARCHES_Y0, 0, -1, 1.0, 0.82); pied(-G.PODIUM_X, 2 * G.CY - G.MARCHES_Y0, G.PODIUM_X, 2 * G.CY - G.MARCHES_Y0, 0, 1, 1.0, 0.82)
    Fe.bruit(9.0, 0.04, 11); Fe.bruit(2.6, 0.022, 12)
    Fe.rgb *= (1 + (CLARTE - 1) * np.clip((Fe.y - CLARTE_Y[0]) / (CLARTE_Y[1] - CLARTE_Y[0]), 0, 1))[..., None]
    util = (Fe.y <= PY + 3) & (np.abs(Fe.x) < 82) | (Fe.y <= 677) & (Fe.x > SZ.X0 - 1) & (Fe.x < SZ.FEUILLE_X + 1)
    Fe.ombre[util] = O.a_l_ombre(Fe.x[util], Fe.y[util], 0.0) * (1 - REBOND)
    for q in BQ.lieux.values():                                                  # T566 : l'ombre des stores sur le trottoir
        for e in q.E.values():
            for c in e.couverts: m = dans(c); Fe.ombre[m] = np.maximum(Fe.ombre[m], 0.45)
    SR.enrobe_grenu(Fe, ENROBE, ENROBE_Z)
    plein, demi, masq = Fe.plans()
    # T284 : luminance par pas de 3, comme le jardin (le grain au texel de l'enrobé ne se comprime pas : 292 ko de moins)
    plein[..., 0] = np.minimum(255, plein[..., 0] // 3 * 3 + 1)

    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})
    def nappe(poly, z, dx=0.0): sol.face([(x, y, z) for x, y in poly], (0, 0, 1), uv=[Fe.uv(x + dx, y) for x, y in poly])
    for (x0, y0, x1, y1, nx, ny, genre, *_), L in zip(FACADES, SUR):             # T566 : derrière les vitrines ; un porche le coupe
        if genre == 'P' or min(abs(nx), abs(ny)) > 1e-3: continue
        t = [q for q in L if q[2] == 'porche']; lg = math.dist((x0, y0), (x1, y1)); e = lambda s: (x0 + (x1 - x0) * s / lg, y0 + (y1 - y0) * s / lg)
        for a, b in (((0, t[0][0] + 0.6), (t[0][1] - 0.6, lg)) if t else ((0, lg),)): FA.fonds(sol, Fe.uv(*FOND_MUR), *e(a), *e(b), nx, ny, *((1.75,) if L else ()))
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
    def lue(m, poly, z, ou):
        """Morceau de sol qui lit la feuille en `ou(x, y)` (T383)."""
        m.face([(x, y, z) for x, y in poly], (0, 0, 1), uv=[Fe.uv(*ou(x, y)) for x, y in poly])
    for poly, g in DAL:                                                          # dessus d'abord (le plan caché derrière est rejeté par le test de profondeur)
        if g == 'c': lue(sol, poly, SLAB_H, lambda x, y: (x + math.copysign(PLI_X, x), NORD_Y + 0.6 + (y - NORD_Y) * 0.35))
        elif len(poly) == 4: dalle(poly[0][0], poly[0][1], poly[2][0], poly[2][1], SLAB_H)
        else: nappe(poly, SLAB_H)
    MB.sol(lambda poly, uv: sol.face(poly, (0, 0, 1), uv=[Fe.uv(*q) for q in uv]))
    xsw, xse = SW + FOND, SE + FOND
    dalle(-RUE, Y_BORD, RUE, Y1, 0); dalle(-SW, Y1, SE, T0, 0); dalle(-xsw, T0, xse, T1, 0); dalle(-NW, T1, NE, FIN, 0); dalle(-PLACE_X[0], FIN, PLACE_X[1], NORD_Y - 4.0, 0)
    xb = BOUCHE + PAN
    for s in (-1, 1):
        dalle(*sorted((s * xb, s * COTES[s]['px']))[:1], NORD_Y - 4.0, max(s * xb, s * COTES[s]['px']), NORD_Y, 0)
        # la feuille n'a ici ni la rue ni ses bords (caniveau, pied de façade) : la chaussée de la place, étirée, passe la porte d'un trait
        lue(sol, rect(0.0, NORD_Y - 4.0, s * xb, PY), 0.0, lambda x, y, s=s: (x + s * PLI_X, NORD_Y - 7.0 + (y - NORD_Y + 4.0) * 0.4))
    SZ.sol(lambda poly, z, ou: lue(sol, poly, z, ou), SLAB_H)
    bord = Bordures()
    for q in ARETES: bord.bord(*q)
    for s in (-1, 1):                                                            # T383 : bordures du nord de la place, jusque dans la rue Tronchet
        a, b, c, d = (s * PLI_X, NORD_Y), (s * (BOUCHE + PAN), NORD_Y), (s * BOUCHE, NORD_Y + PAN), (s * BOUCHE, PY); r2 = math.sqrt(0.5)
        bord.bord(*a, *b, 0, -1); bord.bord(*b, *c, -s * r2, -r2); bord.bord(*c, *d, -s, 0)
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
    for x, yn in ((-0.2, PY), (40.2, NORD_Y)): trait((x, ESP_Y1 + 1.0), (x, yn), 2.0, True)        # T383 : la première va jusqu'au refuge de la rue Tronchet
    for x in (3.4, 4.9): trait((x, ESP_Y1 + 0.3), (x, PY), 0.06)
    # piste cyclable de la dalle : deux rives continues, axe en tirets ; voie de service : ses deux rives jusqu'à la bouche
    def piste(k0):
        (ax, ay), (bx, by) = PISTE; lg = math.hypot(bx - ax, by - ay); tx, ty = (bx - ax) / lg, (by - ay) / lg
        for o, ep, raye in ((-PISTE_DEMI, 0.07, False), (0.0, 0.05, True), (PISTE_DEMI, 0.07, False)):
            sx, sy = ax - ty * o, ay + tx * o; reste = (by - sy) / ty; trait((sx, sy), (sx + tx * reste, by), ep, raye)
        for x in (RAMPE[0] + 0.2, RAMPE[1] - 0.2): trait((x, RAMPE[3] + 0.2), (x, ESP_Y1 - 0.3), 0.05)
        for i in range(k0, peint.n()): peint.a['position'][i * 3 + 1] += SLAB_H
    piste(peint.n()); trait((62.0, SZ.TROT_S + 0.25), (62.0, SZ.TROT_N - 0.25), 1.6, True)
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
    CO = Commerces(F, solide, mobilier); BOUQ = CO.bouquets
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
    for (y0, y1), t in zip(((540, 546), (557, 571), (574, 581), (584, 599), (601, 616)), ((46, 104, 78), (176, 44, 44), (46, 104, 78), (212, 160, 60), (46, 104, 78))): CO.hutte(40.2, y0, 44.5, y1, t)
    for s, y0, y1, t in ((1, 563.0, 579.0, None), (1, 583.0, 599.0, None), (-1, 564.6, 575.0, None)): CO.terrasse(COTES[s]['px'], s, y0, y1, t)
    for x, y in ((-10.0, 226.0), (10.6, 281.0), (-10.0, 333.0), (-14.8, 386.0), (15.8, 430.0), (-49.1, 522.0), (49.1, 552.0), (49.1, 600.0), (-49.1, 604.0)): corbeille(x, y)
    kiosque(-44.0, 512.0); kiosque(44.0, 630.0); colonne(-30.0, 460.0); colonne(36.0, 460.0); colonne(-39.6, 641.5)
    # T302 : le nord de l'église, d'après OpenStreetMap (relevé du 25 déc., repère du jeu) : deux candélabres au bord de la dalle
    # (-25,4 et 34,4 ; 651,7), la traversée piétonne de l'axe (-0,2 ; 652,6 à 659,3) et celle du nord-est (48,7 ; 654,8) avec leurs
    # feux, la traversée cyclable (4,1), six arceaux à vélos (-40,4 ; 629,3 ; T383 : l'autre groupe barrait la rue Tronchet), la bouche de métro
    # (60,8 ; 622,7) et son ascenseur (60,2 ; 630,4) sur le trottoir est. Le relevé n'y donne ni arbre, ni banc, ni kiosque.
    mobilier_nord(MR)
    arceau = deux_roues(F).arceau
    for k in range(6): arceau(-40.4, 626.8 + k, False)
    for k in range(6): solide(-40.4, 626.8 + k, 0.4, 0.06, 'zone-borne', 0.9)      # T563 : un par arceau, on passe entre eux jusqu'aux vélos (VELOS)
    # bouche de métro et son ascenseur ; voie de service du parc souterrain (T302, B651)
    V.bouche_metro(F, solide, 61.3, 622.7); V.edicule(F, solide, 60.3, 630.4)
    V.rampe(F, solide, *RAMPE); V.bateau(F, RAMPE[0] + 0.2, RAMPE[1] - 0.2, ESP_Y1, SLAB_H)
    G.grille(F, solide)
    # T282 : cônes à chaînes au bord de la contre-allée, le long de la grille (photos)
    for s in (-1, 1): V.chaines(F, solide, cone, s * (ALLEE_X[0] + 0.25), ESP_Y0 + 13.0, ESP_Y1 - 13.0, CONES_PAS)
    # platanes du relevé (§ 2.5), T284 : un bois du paquet copié par instances (trois niveaux par la distance) et des houppiers de
    # cartes découpées cuits en trois blocs (rue, place côté ouest, côté est), voir zones_royale_platanes.py. Deux rangs le long de la
    # rue au nord du carrefour, doubles rangs de part et d'autre de l'église, un rang au sud de la place.
    arbres = [(s * x, float(y)) for s, x in ((-1, 15.0), (1, 15.8)) for y in np.arange(373.0, FIN - 4, 6.5)]
    arbres += arbres_place()
    arbres += [(s * float(x), 461.0) for s in (-1, 1) for x in np.arange(27.0, 60.0, 8.5)]
    RANGS, poses, HOUP = [], [], {k: PL.Houppiers(O) for k in ('', '-no', '-ne')}
    for x, y in arbres:
        rot, ech = port(x, y)
        poses += [round(x, 2), 0.0, round(-y, 2), rot, ech]; solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
        h = HOUP['' if y < PLATANES_Y else '-no' if x < 0 else '-ne']; n0 = h.tri(); h.arbre(round(x, 2), round(y, 2), rot, ech)
        if y < PLATANES_Y: RANGS.append((y, n0, h.tri()))                        # T556 : à qui est ce houppier, de la rue ou de la place
    for x, y, z, k, g in PARTERRES:                                              # parterres du palier de l'église : vus des deux côtés
        CO.touffe(x, y, z, 0.7, 0.36, k, (0, -1), 1, True); CO.gerbe(x, y, z + 0.02, 0.66, 0.44 + 0.1 * (k % 3), k, g, (0, -1), True)
    for q in BOUQ: HOUP['-no' if q[0] < 0 else '-ne'].fleur(*q)
    for x, y in MB.arbres():                                                     # T566 : le boulevard ; ni solide ni bois : on n'y va pas
        rot, ech = port(x, y); HOUP['-no'].arbre(x, y, rot, ech); F.prisme(x, y, 0.26 * ech, 0.16 * ech, 0, 5.6 * ech, 5, (158, 150, 130))
    V.chaines(F, solide, cone, -PLACE_X[0] - 0.3, MB.OUVERT[0] + 0.6, MB.OUVERT[1], 3.6, 0.6); MB.eglise(F)
    faits = aplats.poser(BQ.lieux['madeleine'], 'vignon', [(65.5, 661.0, 130.0, 675.0), (50.0, 672.0, 72.0, 674.0)], [q[:6] for q in SZ.fronts()])      # T709, T711 : les commerces de la rue de Sèze, porte fermée
    for q in SZ.pieds(): aplats.rez(F, *q, faits)
    print('commerces de la rue de Sèze, porte fermée : %d' % len(faits))
    BOIS = PL.bois()

    # T383 : la rue Tronchet vue de loin, tant que son paquet n'est pas dessiné, et la barrière de sa porte. Son sol relit la rue Royale au
    # nord du carrefour, où l'ombre des façades entre de même, en biais : chaussée sur chaussée, trottoir sur trottoir
    def sol_tronchet(m, x0, y0, x1, y1, z):
        u = {(-7, 7): (-7.0, 7.0), (-14, -7): (-20.9, -13.9), (7, 14): (14.9, 20.9)}[(int(x0), int(x1))]; v0 = T1 + 3.0
        lue(m, rect(x0, y0, x1, y1), z, lambda x, y: (u[0] if x == x0 else u[1], v0 + (y - y0)))
    LOIN = RA.rue_loin('tronchet', O, sol_tronchet, REBOND, 712.0, (-28.0, 28.0, 975.0))

    return dict(solides=solides, dallages=[poly for poly, _ in DAL], mobilier=mobilier, poses=poses, sol=sol, bord=bord, peint=peint, FA=FA, F=F, E=E, HOUP=HOUP, RANGS=RANGS, BOIS=BOIS, LOIN=LOIN, sheet=(plein, demi, masq), Fe=Fe, O=O, BQ=BQ.lieux)
