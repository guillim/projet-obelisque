"""La rive gauche au ras de l'eau (B878) : mur du quai en vraie pierre, port de Solférino et port des Saints-Pères à leur largeur, escaliers, platanes, peupliers, bateaux.
Tracés d'OpenStreetMap (bord de l'eau, murs, escaliers, bateaux amarrés), arbres de la Ville de Paris (`les-arbres`) ; dessin à nous. Tout se voit à 100 m au moins :
la pierre est dans l'atlas du lieu, le reste en couleur dans ses maillages, les arbres sont ses images lointaines, leurs troncs dans la couleur du lieu : aucun appel de plus."""
import math

import numpy as np

import atlas_rivoli as AR
import facade_quais as FQ
import rue_arcades as RU
from atlas_rivoli import CLAIR, PIERRE, Champ
from facade_quais import PALE, berge, niveau

J = lambda X, Y: (-(Y + 172.0), X - 590.0)
interp = lambda L, X: float(np.interp(X, [p[0] for p in L], [p[1] for p in L]))
FIN = 1560.0
# le mur du quai haut, d'ouest en est ; il avance aux culées de la passerelle (407-420) et du pont du Carrousel (1052-1112)
MUR = [(110, -338.0), (160, -335.0), (241, -333.0), (393, -330.0), (400, -327.0), (407, -323.2), (420, -323.2), (427, -325.6), (494, -324.0), (518, -319.5), (571, -318.0), (652, -316.5), (700, -320.0), (821, -321.0), (858, -321.0), (914, -320.0), (984, -317.0), (1051, -314.0), (1052, -301.5), (1112, -295.5), (1113, -307.0), (1152, -304.0), (1202, -300.0), (1263, -295.0), (1302, -289.0), (1339, -276.0), (1368, -264.0), (1428, -257.0), (1560, -205.0)]
# le bord de l'eau des trois quais bas (tronçon par tronçon : ils s'arrêtent aux ponts)
BORDS = ([(30, -324.8), (110, -323.0), (181, -321.6), (182, -318.8), (220.5, -316.0), (221.5, -308.0), (232, -303.2), (271, -302.0), (312, -301.0), (414, -299.2), (574, -296.0), (591, -296.2), (597, -302.8), (641, -303.0), (675, -307.0), (694, -310.0), (717, -314.0), (759, -318.0), (786, -319.6)],
         [(862, -314.0), (878, -313.0), (968, -312.6), (1050.8, -305.0)], [(1113.2, -298.8), (1179, -291.0), (1274, -279.0), (1304, -266.0), (1363, -256.0), (1428, -248.2)])
# x, y, hauteur (m) de chaque arbre : platanes du quai haut, érables et peupliers des quais bas ; ceux de x 547 et 892 sont avancés de 1,4 et 1,8 m, hors des volées
ARBRES = """110,-340,15 116,-340,14 118,-334,12 122,-340,14 127,-339,16 133,-339,14 138,-339,15 143,-339,15 148,-339,15 153,-339,10 158,-339,9 163,-339,18 168,-339,9 173,-339,7 178,-339,5 184,-338,14 185,-332,13 204,-338,6 209,-338,19 213,-338,19 218,-338,25 220,-332,10 225,-332,9 228,-337,25
233,-337,12 239,-337,28 248,-337,24 259,-337,6 264,-337,9 269,-337,11 274,-336,20 275,-331,10 279,-336,14 289,-336,16 292,-329,5 294,-336,7 296,-329,17 299,-336,12 300,-329,17 304,-336,14 304,-329,17 310,-336,15 311,-329,16 314,-336,11 315,-329,18 318,-329,17 319,-336,12 322,-329,14 324,-336,14
326,-329,18 329,-335,14 329,-328,19 333,-328,19 334,-335,16 336,-328,19 340,-335,15 340,-328,19 343,-328,19 344,-335,11 347,-328,19 349,-335,5 355,-335,8 359,-335,14 364,-335,17 370,-334,22 375,-334,17 380,-334,17 436,-323,14 492,-318,14 498,-318,18 547,-314.6,20 552,-315,20 880,-316,8 892,-316.2,5
898,-318,20 904,-318,8 911,-318,20 917,-318,5 923,-317,24 929,-317,20 935,-317,20 941,-317,20 947,-317,20 971,-316,18 977,-316,20 983,-315,20 989,-315,20 994,-315,20 998,-315,20 1013,-314,5 1018,-313,20 1037,-312,30 1127,-304,20 1134,-303,16 1140,-303,10 1145,-302,10 1151,-302,10 1158,-302,12
1163,-301,18 1169,-301,18 1181,-300,18 1187,-300,18 1193,-299,5 1195,-307,19 1200,-298,5 1201,-307,24 1205,-298,5 1208,-307,10 1216,-306,24 1220,-292,6 1224,-306,11 1231,-305,11 1232,-291,16 1238,-305,10 1238,-291,18 1244,-290,5 1245,-304,28 1250,-289,20 1253,-304,22 1256,-289,5 1260,-303,15 1262,-288,5
1268,-288,16 1276,-301,12 1277,-291,5 1282,-290,5 1284,-300,14 1286,-289,5 1292,-299,21 1298,-298,18 1306,-285,5 1312,-283,18 1314,-295,12 1318,-281,5 1320,-292,15 1323,-279,8 1326,-289,12 1329,-277,20 1334,-275,5 1335,-284,21 1339,-281,5 1340,-268,8 1350,-275,23 1465,-251,5 1472,-250,25 1480,-249,24
1488,-248,24 1497,-247,14 1505,-246,25"""
ECORCES = ((124, 111, 94), (136, 124, 106), (112, 102, 88))
# escaliers adossés au mur : pied, tête
VOLEES = ((233, 244), (391, 402), (484, 494), (553, 542), (630, 617), (895, 880), (1290, 1301))
# morceaux du mur percés de baies à grille ; le reste est plein, à contreforts
BAIES = ((262, 385), (432, 482), (640, 760), (905, 1045), (1125, 1285))
CREME, BLANC, NOIR, VITRE, ROUGE, BLEU, VERT, OCRE = (232, 222, 196), (236, 234, 226), (44, 46, 52), (64, 80, 92), (138, 44, 38), (36, 62, 96), (38, 74, 58), (196, 148, 84)
# bateaux à quai : genre, milieu, longueur, largeur, coque, roof ; un bout de coque à l'air libre entre deux voisins
BATEAUX = (('peniche', 146, 38.5, 5.1, VERT, CREME), ('peniche', 194, 30.0, 5.0, ROUGE, BLANC), ('ponts', 253, 50.0, 8.6, BLANC, 3), ('peniche', 306, 38.5, 5.1, NOIR, OCRE), ('peniche', 351, 45.0, 5.6, BLEU, CREME), ('ponts', 387, 24.0, 7.0, VERT, 2), ('ponts', 449, 34.0, 11.0, BLEU, 2), ('vedette', 506, 56.0, 9.2, BLANC, 0), ('ponton', 558, 26.0, 6.0, NOIR, 0), ('peniche', 621, 38.5, 5.1, ROUGE, CREME), ('peniche', 664, 38.5, 5.1, NOIR, (112, 150, 160)),
           ('peniche', 708, 34.0, 5.1, VERT, OCRE), ('peniche', 757, 42.0, 5.4, BLEU, BLANC), ('peniche', 885, 38.5, 5.1, NOIR, CREME), ('peniche', 928, 38.5, 5.1, BLEU, OCRE), ('peniche', 969, 30.0, 5.0, (150, 152, 150), ROUGE), ('peniche', 1014, 44.0, 5.6, VERT, CREME), ('vedette', 1148, 48.0, 8.4, BLANC, 0), ('peniche', 1202, 38.5, 5.1, ROUGE, CREME), ('peniche', 1246, 38.5, 5.1, NOIR, (112, 150, 160)), ('ponts', 1346, 43.0, 7.6, ROUGE, 2), ('peniche', 1400, 38.5, 5.4, BLEU, CREME))


# ------------------------------------------------------------------ images de l'atlas
def mur_quai(nom, g, baies):
    """Seize mètres du mur, de l'eau au parapet (8 m) : gros appareil, contreforts, ou baies cintrées à grille ; pierre passée, traînées noires, vase et mousse au pied."""
    c = Champ(nom, g, PIERRE * 0.93); r = c.r; c.mur(0.62, 1.9, 1.6, 0.34)
    if baies:
        for m in (2.67, 8.0, 13.33):
            h = c.y >= 4.6; q = c.dist(m, 4.6); c.met((np.abs(c.x - m) < 1.95) & ~h & (c.y > 2.0) | h & (q < 1.95), 7, CLAIR * 0.94); b = (np.abs(c.x - m) < 1.45) & ~h & (c.y > 2.0) | h & (q < 1.45); c.met(b, -9, np.array([40, 42, 42.0])); c.met(b & ((c.x % 0.42) < 0.14), -4, np.array([74, 80, 76.0]))
    else:
        for x in (0.0, 8.0, 16.0): c.pan(x - 0.85, 0, x + 0.85, 6.6, 12, CLAIR * 0.9); c.pan(x - 1.0, 6.5, x + 1.0, 6.9, 16, CLAIR)
        for x in (4.0, 12.0): c.met(c.dist(x, 3.6) < 0.36, -8, np.array([38, 36, 32.0])); c.t *= (1 - 0.42 * np.exp(-((c.x - x) / 0.5) ** 2) * (c.y < 3.6))[..., None]
    c.pan(0, 6.9, 16, 7.25, 14, CLAIR); t = np.zeros_like(c.x)
    for _ in range(26): x, w, y, l = 16 * r.rand(), 0.25 + 1.1 * r.rand(), 5.0 + 1.9 * r.rand(), 1.4 + 3.6 * r.rand(); t = np.maximum(t, np.exp(-((c.x - x) / w) ** 2) * (c.y < y) * np.clip(1 - (y - c.y) / l, 0, 1) * (0.25 + 0.6 * r.rand()))
    c.t = c.t * (1 - 0.62 * t[..., None]); v = np.clip((2.3 + 0.3 * np.sin(c.x * 0.79) - c.y) / 1.1, 0, 1)[..., None]; c.t = c.t * (1 - 0.72 * v) + np.array([62, 70, 50.0]) * 0.72 * v
    if not baies:
        l = np.interp(c.x[0] if c.x.ndim > 1 else c.x, np.linspace(9.4, 13.2, 20), np.r_[0, 0.4 + 2.0 * r.rand(18) * np.sin(np.linspace(0.3, 2.9, 18)), 0], left=0, right=0); c.met((c.y < 6.9) & (c.y > 6.9 - l), 5, np.array([76, 90, 54.0]))   # un pan de lierre qui pend
    c.usure(0.22); c.coulures(6.9, 22, 0.3); return c.fin()


MORCEAUX = dict(r_mur1=(16.0, 8.0, 10), r_mur2=(16.0, 8.0, 10))
AR.FAB.update(r_mur1=lambda: mur_quai('r_mur1', 421, False), r_mur2=lambda: mur_quai('r_mur2', 422, True))


# ------------------------------------------------------------------ bateaux
def coque(F, P, l, W, Z, C, bandes, pont, bois, ds, dt):
    """Bordé d'un bateau le long de `C` (abscisse, demi-largeur, hauteur), en bandes de couleur, et son pont."""
    for (a, ka, ha), (b, kb, hb) in zip(C, C[1:]):
        for s in (-1, 1):
            N = (ds[0] * s + dt[0] * (ka - kb), ds[1] * s + dt[1] * (ka - kb), 0)
            for u, v, c in bandes: F.plan([P(a, W * ka * s, Z - 0.1 + (ha + 0.1) * u), P(b, W * kb * s, Z - 0.1 + (hb + 0.1) * u), P(b, W * kb * s, Z - 0.1 + (hb + 0.1) * v), P(a, W * ka * s, Z - 0.1 + (ha + 0.1) * v)], c, N)
        F.plan([P(a, -W * ka, Z + pont), P(b, -W * kb, Z + pont), P(b, W * kb, Z + pont), P(a, W * ka, Z + pont)], bois, (0, 0, 1))


def outils(F, axe):
    o = axe(0, 0); ds = tuple(q - p for p, q in zip(o, axe(0, 1))); dt = tuple(q - p for p, q in zip(o, axe(1, 0))); P = lambda t, u, z: (*axe(t, u), z)
    def cotes(t0, t1, w, z0, z1, c, bouts=True):
        for s in (-1, 1): F.plan([P(t0, w * s, z0), P(t1, w * s, z0), P(t1, w * s, z1), P(t0, w * s, z1)], c, (ds[0] * s, ds[1] * s, 0))
        for t, s in ((t0, -1), (t1, 1)) if bouts else (): F.plan([P(t, -w, z0), P(t, w, z0), P(t, w, z1), P(t, -w, z1)], c, (dt[0] * s, dt[1] * s, 0))
    dessus = lambda t0, t1, w, z, c: F.plan([P(t0, -w, z), P(t1, -w, z), P(t1, w, z), P(t0, w, z)], c, (0, 0, 1))
    return P, ds, dt, cotes, dessus


def ponts(F, axe, l, large, teinte, n, eau):
    """Grand bateau à `n` ponts superposés : coque sombre à liseré, baies continues entre montants, dalles débordantes, terrasse à parasols et guirlande de fanions ; aucun nom."""
    P, ds, dt, cotes, dessus = outils(F, axe); W = large / 2; Z = eau; C = [(-l / 2, 0.7, 1.7), (-l / 2 + 2.5, 1.0, 1.6), (l / 2 - 5, 1.0, 1.6), (l / 2 - 1.6, 0.8, 1.9), (l / 2, 0.3, 2.2)]
    sombre = NOIR if teinte == BLANC else teinte; coque(F, P, l, W, Z, C, ((0, 0.7, sombre), (0.7, 1.0, BLANC)), 1.5, (142, 118, 90), ds, dt); F.plan([P(-l / 2, -W * 0.7, Z - 0.1), P(-l / 2, W * 0.7, Z - 0.1), P(-l / 2, W * 0.7, Z + 1.7), P(-l / 2, -W * 0.7, Z + 1.7)], sombre, (-dt[0], -dt[1], 0))
    for k in range(n - 1):
        a, b, z = -l / 2 + 2.0 + 1.5 * k, l / 2 - 6.0 - 3.5 * k, Z + 1.5 + 2.75 * k; w = W * (0.86 - 0.05 * k); cotes(a, b, w, z, z + 2.55, VITRE); cotes(a, b, w + 0.02, z, z + 0.75, BLANC if k % 2 == 0 else CREME); cotes(a, b, w + 0.02, z + 2.25, z + 2.55, BLANC)
        m = max(2, round((b - a) / 3.0))
        for i in range(m + 1): t = a + (b - a) * i / m; cotes(max(a, t - 0.14), min(b, t + 0.14), w + 0.03, z + 0.75, z + 2.25, BLANC, False)
        cotes(a - 0.6, b + 1.2, W * 0.98, z + 2.55, z + 2.75, sombre if k else BLANC); dessus(a - 0.6, b + 1.2, W * 0.98, z + 2.75, (170, 160, 142))
    z = Z + 1.5 + 2.75 * (n - 1); a, b = -l / 2 + 2.0, l / 2 - 6 - 3.5 * (n - 2); cotes(a, b, W * 0.94, z + 0.85, z + 0.97, BLANC); [cotes(t, t + 0.1, W * 0.94, z, z + 0.9, BLANC, False) for t in np.arange(a, b, 2.4)]
    cotes(a + 1, a + 6.5, W * 0.5, z, z + 2.4, BLANC); cotes(a + 1.3, a + 6.2, W * 0.51, z + 0.95, z + 1.95, VITRE, False); dessus(a + 0.7, a + 6.8, W * 0.58, z + 2.42, sombre)
    for i, t in enumerate(np.arange(a + 9.5, b - 1.5, 4.2)): x, y = axe(float(t), (-1) ** i * W * 0.4); F.prisme(x, y, 0.05, 0.05, z, z + 2.1, 3, BLANC); F.prisme(x, y, 1.75, 0.06, z + 1.95, z + 2.7, 6, (CREME, (196, 72, 52), CREME, OCRE)[i % 4])
    x, y = axe(l / 2 - 2.4, 0); F.prisme(x, y, 0.1, 0.05, Z + 1.5, Z + 11.0, 4, BLANC)


def vedette(F, axe, l, large, eau):
    """Grande vedette de promenade : longue verrière cintrée à montants blancs, étrave effilée, pont découvert à bancs à l'arrière, timonerie basse ; aucun nom."""
    P, ds, dt, cotes, dessus = outils(F, axe); W = large / 2; Z = eau; C = [(-l / 2, 0.86, 1.35), (l / 2 - 12, 1.0, 1.35), (l / 2 - 6, 0.82, 1.6), (l / 2 - 2, 0.42, 1.95), (l / 2, 0.04, 2.2)]
    coque(F, P, l, W, Z, C, ((0, 0.45, BLEU), (0.45, 1.0, BLANC)), 1.25, (176, 170, 156), ds, dt); F.plan([P(-l / 2, -W * 0.86, Z - 0.1), P(-l / 2, W * 0.86, Z - 0.1), P(-l / 2, W * 0.86, Z + 1.35), P(-l / 2, -W * 0.86, Z + 1.35)], BLANC, (-dt[0], -dt[1], 0))
    a, b = -l / 2 + 11.0, l / 2 - 11.0; n = max(3, round((b - a) / 2.6)); K = ((0.94, 1.25), (0.9, 2.75), (0.66, 3.5), (0.0, 3.8))
    for s in (-1, 1):
        for (wa, za), (wb, zb) in zip(K, K[1:]):
            N = (ds[0] * s * (zb - za), ds[1] * s * (zb - za), W * (wa - wb)); F.plan([P(a, W * wa * s, Z + za), P(b, W * wa * s, Z + za), P(b, W * wb * s, Z + zb), P(a, W * wb * s, Z + zb)], (96, 122, 136) if za > 2 else (70, 92, 106), N)
            for i in range(n + 1): t = a + (b - a) * i / n; F.plan([P(t - 0.13, W * wa * s + 0.04 * s, Z + za + 0.03), P(t + 0.13, W * wa * s + 0.04 * s, Z + za + 0.03), P(t + 0.13, W * wb * s + 0.04 * s, Z + zb + 0.03), P(t - 0.13, W * wb * s + 0.04 * s, Z + zb + 0.03)], BLANC, N)
    for t, s in ((a, -1), (b, 1)): F.plan([P(t, -W * 0.9, Z + 1.25), P(t, W * 0.9, Z + 1.25), P(t, W * 0.66, Z + 3.5), P(t, 0, Z + 3.8), P(t, -W * 0.66, Z + 3.5)][:4], BLANC, (dt[0] * s, dt[1] * s, 0)); F.plan([P(t, -W * 0.9, Z + 1.25), P(t, 0, Z + 3.8), P(t, -W * 0.66, Z + 3.5)], BLANC, (dt[0] * s, dt[1] * s, 0))
    cotes(b + 0.6, b + 3.6, W * 0.4, Z + 1.25, Z + 3.1, BLANC); cotes(b + 0.8, b + 3.7, W * 0.41, Z + 2.1, Z + 2.85, VITRE); dessus(b + 0.4, b + 3.9, W * 0.46, Z + 3.12, BLANC)
    [cotes(t, t + 0.5, W * 0.7, Z + 1.25, Z + 1.75, (188, 92, 48)) for t in np.arange(-l / 2 + 1.5, a - 1, 1.5)]; cotes(-l / 2 + 0.2, a, W * 0.84, Z + 2.15, Z + 2.25, BLANC)


def ponton(F, axe, l, large, eau):
    """Escale : ponton bas, abri vitré à toit blanc, garde-corps, deux pieux, passerelle vers le quai."""
    P, ds, dt, cotes, dessus = outils(F, axe); W = large / 2; Z = eau; cotes(-l / 2, l / 2, W, Z - 0.1, Z + 0.9, NOIR); dessus(-l / 2, l / 2, W, Z + 0.9, (164, 156, 140)); cotes(-7, 7, W * 0.6, Z + 0.9, Z + 3.4, (84, 108, 118)); [cotes(t, t + 0.2, W * 0.62, Z + 0.9, Z + 3.4, BLANC, False) for t in np.arange(-7, 7.1, 2.0)]; cotes(-8, 8, W * 0.86, Z + 3.4, Z + 3.7, BLANC); dessus(-8, 8, W * 0.86, Z + 3.7, BLANC); cotes(-l / 2, l / 2, W * 0.96, Z + 1.85, Z + 1.95, BLANC)
    for t in (-l / 2 + 1, l / 2 - 1): x, y = axe(t, W + 0.4); F.prisme(x, y, 0.32, 0.32, Z - 0.2, Z + 5.2, 6, (70, 74, 78), True); F.prisme(x, y, 0.36, 0.0, Z + 5.2, Z + 5.7, 6, BLANC)


def amarrer(F, a, b):
    """Les bateaux dont le milieu est entre `a` et `b`, bord à quai."""
    for genre, X, l, w, teinte, roof in BATEAUX:
        if not a <= X < b: continue
        L = next(L for L in BORDS if L[0][0] <= X <= L[-1][0]); u, v = X - l * 0.42, X + l * 0.42; ya, yb = interp(L, u), interp(L, v); n = math.hypot(v - u, yb - ya); c, s = (v - u) / n, (yb - ya) / n
        d = max(interp(L, u + (v - u) * k / 8) - (ya + (yb - ya) * k / 8) for k in range(9)) + w / 2 + 0.7; ox, oy = X - s * d, (ya + yb) / 2 + c * d; k = 1 if X % 2 else -1; z = niveau(X); axe = lambda t, e: J(ox + (c * t - s * e) * k, oy + (s * t + c * e) * k)
        if genre == 'peniche': FQ.peniche(F, axe, l, w, teinte, roof, X % 3 == 0, eau=z)
        elif genre == 'ponts': ponts(F, axe, l, w, teinte, roof, z)
        elif genre == 'vedette': vedette(F, axe, l, w, z)
        else: ponton(F, axe, l, w, z)
        # la passerelle d'embarquement, du quai au pont
        p, q = J(X, oy - w * 0.3), J(X, oy - w / 2 - 3.4); e = berge(X); F.plan([(p[0], p[1] - 0.6, z + 1.65), (p[0], p[1] + 0.6, z + 1.65), (q[0], q[1] + 0.6, e + 0.1), (q[0], q[1] - 0.6, e + 0.1)], (176, 172, 160), (0, 0, 1))


# ------------------------------------------------------------------ la rive
def passant(F, X, Y, z, g):
    """Un promeneur vu à plus de cent mètres : jambes, buste, tête."""
    x, y = J(X, Y); haut = ((168, 60, 48), (232, 230, 222), (52, 78, 120), (206, 160, 70), (60, 62, 68), (120, 150, 110))[g % 6]; F.prisme(x, y, 0.15, 0.17, z, z + 0.85, 4, ((48, 54, 74), (92, 84, 70), (40, 40, 44))[g % 3]); F.prisme(x, y, 0.21, 0.25, z + 0.85, z + 1.48, 4, haut); F.prisme(x, y, 0.11, 0.1, z + 1.5, z + 1.75, 4, (150, 112, 88), True)


def rive(P, F, a, b, vie=True):
    """Rive gauche de X = `a` à `b` : mur en pierre (`P`), parapet, chaussée jusqu'aux façades, quais bas, escaliers et bateaux (`F`) ; `vie` : promeneurs, tables et bacs, que la copie de l'autre lieu n'a pas."""
    f = lambda p, d, z: (*J(p[0], p[1] + d), z); L = [(a, interp(MUR, a))] + [p for p in MUR if a + 0.01 < p[0] < b - 0.01] + [(b, interp(MUR, b))]; h = lambda x, k=0: (math.sin(x * 12.9898 + k * 78.233) * 43758.5453) % 1; bas = lambda p: next((B for B in BORDS if B[0][0] <= p <= B[-1][0]), None)
    for p, q in zip(L, L[1:]):
        W = RU.Pan(J(*q), J(*p)); n = max(1, round(W.L / 16.0)); l = W.L / n
        for i in range(n):
            X = q[0] + (p[0] - q[0]) * (i + 0.5) / n; X1, X0 = q[0] + (p[0] - q[0]) * i / n, q[0] + (p[0] - q[0]) * (i + 1) / n; z0 = (min(berge(X0), berge(X1)) if bas(X) else min(niveau(X0), niveau(X1)) - 0.3); k = 2 if any(u < X < v for u, v in BAIES) else 1; g = h(round(X)) > 0.5; u = 1.0 if l > 9 else l / 16.0
            P.pan(W, i * l, z0, (i + 1) * l, 0.98, 0.0, 'r_mur%d' % k, (u if g else 0, max(0.0, 1 - (0.98 - z0) / 8.0), 0 if g else u, 1))
        F.plan([f(p, 0.12, 0.72), f(q, 0.12, 0.72), f(q, 0.12, 1.14), f(p, 0.12, 1.14)], PALE, (-1, 0, 0)); F.plan([f(p, 0.12, 1.14), f(q, 0.12, 1.14), f(q, -0.45, 1.14), f(p, -0.45, 1.14)], PALE, (0, 0, 1))
        fond = lambda x, y: min(-345.0, y - 60) if x > 1100 else -346.0; F.plan([f(p, -0.45, 0.02), f(q, -0.45, 0.02), (*J(q[0], fond(*q)), 0.02), (*J(p[0], fond(*p)), 0.02)], (138, 134, 126), (0, 0, 1))
    for B in BORDS:
        u0, u1 = max(B[0][0], a if a > 110 else -1e9), min(B[-1][0], b)
        if u1 <= u0: continue
        X = sorted({u0, u1, *(x for x in (110, 330, *(p[0] for p in B + MUR)) if u0 < x < u1)}); mur = lambda x: interp(MUR, x); bord = lambda x: interp(B, x)
        for p, q in zip(X, X[1:]):
            z, w = berge(p), berge(q); g = lambda x, y, z_: (*J(x, y), z_)
            for d0, d1, c in ((None, 6.0, (150, 143, 128)), (6.0, 0.8, (164, 157, 141)), (0.8, 0.0, PALE)):              # voie au pied du mur, promenade pavée, bordure
                y0 = lambda x: mur(x) if d0 is None else max(mur(x), bord(x) - d0); y1 = lambda x: max(mur(x), bord(x) - d1); F.plan([g(p, y0(p), z), g(q, y0(q), w), g(q, y1(q), w), g(p, y1(p), z)], c, (0, 0, 1))
            N = (-1, (bord(q) - bord(p)) / (q - p), 0); F.plan([g(p, bord(p), z), g(q, bord(q), w), g(q, bord(q), w - 0.45), g(p, bord(p), z - 0.45)], PALE, N); F.plan([g(p, bord(p), z - 0.45), g(q, bord(q), w - 0.45), g(q, bord(q), w - 1.7), g(p, bord(p), z - 1.7)], (112, 110, 88), N)
        for x in (u0, u1):
            if x in (B[0][0], B[-1][0]): F.plan([(*J(x, mur(x)), berge(x)), (*J(x, bord(x)), berge(x)), (*J(x, bord(x)), berge(x) - 1.7), (*J(x, mur(x)), berge(x) - 1.7)], (150, 142, 124), (0, -1 if x == u0 else 1, 0))
        pres = lambda x, y, r: any(math.hypot(X - x, Y - y) < r for X, Y, *_ in pieds(a, b))                                  # un tronc tout près : rien ne pousse au travers
        for i, x in enumerate(np.arange(u0 + 4, u1 - 3, 8.9) if vie else ()):                                                          # promeneurs, tables sous parasol, bacs
            x = float(x) + 3 * h(x); e = bord(x) - mur(x); z = berge(x); k = h(x, 5)
            if e < 3 or x < 110: continue
            for dx, dy, j in ((0.0, 1.4, i), (0.7, 1.6, i + 3))[:2 if k > 0.55 else 1]:
                y = bord(x) - dy - k * min(e - 2.5, 8)
                while pres(x + dx, y, 1.1): dx += 0.5
                passant(F, x + dx, y, z, j)
            if e > 14 and i % 3 == 0 and not pres(x + 3, bord(x) - 8.0, 2.4): c = J(x + 3, bord(x) - 8.0); F.prisme(*c, 0.05, 0.05, z, z + 2.3, 3, BLANC); F.prisme(*c, 1.7, 0.06, z + 2.2, z + 2.95, 6, (CREME, (196, 72, 52), OCRE, (70, 116, 126))[(i // 3) % 4])
            if e > 9 and i % 4 == 1 and not pres(x + 2, mur(x) + 3.2, 2.6): c = J(x + 2, mur(x) + 3.2); F.bloc(c[0] - 0.7, c[1] - 1.9, c[0] + 0.7, c[1] + 1.9, z, z + 0.75, (132, 104, 74), 'hsno'); F.bloc(c[0] - 0.55, c[1] - 1.75, c[0] + 0.55, c[1] + 1.75, z + 0.75, z + 1.5, (74, 104, 52), 'hsno')
    for p, t in VOLEES:                                                                                                  # volée droite adossée au mur : joue de pierre pleine, marches vues de biais
        if not a <= (p + t) / 2 < b: continue
        z = berge((p + t) / 2); m = lambda x, d, z_: (*J(x, interp(MUR, x) + d), z_); F.plan([m(p, 2.4, z), m(t, 2.4, z), m(t, 2.4, 0.1), m(p, 2.4, z + 0.1)], (212, 204, 184), (-1, 0, 0)); F.plan([m(p, 2.4, z + 0.1), m(t, 2.4, 0.1), m(t, 0, 0.1), m(p, 0, z + 0.1)], (150, 143, 128), (0, 0, 1)); s = 1 if t > p else -1
        F.plan([m(p, 2.45, z + 0.75), m(t, 2.45, 0.8), m(t, 2.45, 1.05), m(p, 2.45, z + 1.0)], PALE, (-1, 0, 0)); F.plan([m(t, 2.4, z), m(t, 0, z), m(t, 0, 0.1), m(t, 2.4, 0.1)], (176, 168, 148), (0, s, 0))
    for x in np.arange(864.0, 1425.0, 10.2):                                                                             # boîtes vertes des bouquinistes sur le parapet
        if a <= x and x + 8 < b and not 1046 < x + 4 < 1118: p, q = (*J(x, interp(MUR, x)),), (*J(x + 8, interp(MUR, x + 8)),); [F.plan([(p[0] + d, p[1], 1.14), (q[0] + d, q[1], 1.14), (q[0] + d, q[1], 1.72), (p[0] + d, p[1], 1.72)], (42, 72, 56), (-1, 0, 0)) for d in (-0.2,)]; F.plan([(p[0] - 0.2, p[1], 1.72), (q[0] - 0.2, q[1], 1.72), (q[0] + 0.6, q[1], 1.8), (p[0] + 0.6, p[1], 1.8)], (56, 88, 70), (0, 0, 1))
    troncs(F, a, b); amarrer(F, a, b)


def pieds(a, b):
    """Les arbres de la rive de X = `a` à `b` : X, Y, hauteur du sol, échelle (11,5 m à l'échelle 1), tirage de 0 à 1."""
    for v in ARBRES.split():
        X, Y, H = map(float, v.split(','))
        if a <= X < b: yield X, Y, berge(X) if Y > interp(MUR, X) else 0.0, min(1.8, max(0.5, H / 11.5)), (math.sin(X * 12.9898 + Y * 78.233) * 43758.5453) % 1


def troncs(F, a, b):
    """L'image lointaine d'un arbre n'a pas de tronc (le vrai bois de la place le dessine, à moins de 150 m). Deux pans en V, l'arête vers la Seine : quatre triangles,
    et la face du dos, que personne ne voit de la rive droite, manque. Du sol à la fourche peinte dans l'image, plus sombre sous la couronne comme `treeWood`."""
    for X, Y, z, e, k in pieds(a, b):
        x, y = J(X, Y); haut = z + (4.5 * (0.25 * e if e < 0.8 else 1 - e)) + 5.0 * e                                 # `piedFeuillage` de feuillage.ts
        P = lambda r, c, h: (x - r * c[0], y + r * c[1], h)
        for s in (-1, 1):
            n = F.n(); u, v = (1.0, 0.0), (-0.5, 0.866 * s); F.plan([P(0.43 * e, u, z), P(0.43 * e, v, z), P(0.22 * e, v, haut), P(0.22 * e, u, haut)], ECORCES[int(k * 3)], (-0.866, 0.5 * s, 0))
            for j in (n + 2, n + 3): F.a['color'][j * 3:j * 3 + 3] = [q * 0.4 for q in F.a['color'][j * 3:j * 3 + 3]]


def arbres(a, b):
    """Poses des images des arbres de X = `a` à `b` : x, z du sol, -y, cap, échelle."""
    return [v for X, Y, z, e, k in pieds(a, b) for x, y in (J(X, Y),) for v in (x, z, -y, k * 6.283, e)]
