"""T945 : un boulevard qui file au-delà d'un bout fermé, tant que le lieu suivant n'est pas ouvert (`style.prolonge` de la fiche).
Façades de l'atlas à plat, trottoirs et chaussée en `vcFlat` 4 cm sous la feuille de sol, deux rangs d'arbres légers, un fond bâti. Rien n'y est solide
ni dans l'aire : la clôture du bout arrête le joueur. La clé retirée, tout disparaît.
  axe      [x, y, cap]          mètres et degrés du jeu ; s le long de l'axe, v à sa gauche
  gauche, droite  [[s, v], ...]  le nu des façades de chaque rive, tronçon par tronçon : [s0, v0, s1, v1]
  rues     [[s0, s1, v0, v1]]   une rue de côté : son flanc du fond et sa façade de fermeture, de la rive v0 à la profondeur v1
  fin      s du fond bâti
  bords    [gauche, droite]     v des bordures de trottoir
  arbres   [s0, s1, pas, v gauche, v droite, hauteur]
  etages   étages des maisons
  voisin   le lieu qui dessinera la suite : le moteur ôte tout le prolongement dès qu'il est montré (`coupes`, T854)"""
import math

import numpy as np
import boulevard_loin as BD
import facades as FC
from zones_outils import lin

PAVE, DALLAGE, TRAIT = (112, 110, 108), (164, 158, 148), (196, 194, 188)
DEBUT, PAS, Z = 14.0, 12.0, -0.04                                                  # le sol commence sous la feuille du lieu
ECORCE, TRONC = (150, 140, 120), ((0.0, 0.24), (-0.24, 0.0), (0.0, -0.24))
SOMBRE = 0.6                                                                       # clarté gardée sous les houppiers


def lire(B, q):
    x, y, cap = q['axe']; x, y = B.rl.lieu(x, y); return BD.Axe((x, y, cap - math.degrees(B.rl.a)))


def facades(B, q):
    A = lire(B, q); etat = B.FA.vitrines, B.FA.isole, B.FA.nu; B.FA.vitrines, B.FA.isole, B.FA.nu = [], True, None; graine = 0

    def rang(p0, p1):
        """Un front à plat de p0 à p1, tourné vers sa droite ; une maison tous les 20 m environ."""
        nonlocal graine
        (x0, y0), (x1, y1) = A.xy(*p0), A.xy(*p1); L = math.dist((x0, y0), (x1, y1)); k = max(1, round(L / 20)); graine += 1
        M = [(L * i / k, L * (i + 1) / k, FC.haut_maison(q['etages'] - ((graine * 3 + i * 5) % 7 == 0)), (graine + i * 2) % 3) for i in range(k)]
        B.FA.rangee(x0, y0, x1, y1, (y1 - y0) / L, -(x1 - x0) / L, 'N', 0, graine, (0, 0), maisons=M, toit=3.4)

    for s0, v0, s1, v1 in q['gauche']: rang((s0, v0), (s1, v1))
    for s0, v0, s1, v1 in q['droite']: rang((s1, v1), (s0, v0))
    for s0, s1, v0, v1 in q['rues']:
        if v1 > v0: rang((s0, v1), (s1, v1)); rang((s1, v1), (s1, v0))
        else: rang((s1, v1), (s0, v1)); rang((s1, v0), (s1, v1))
    vg, vd = q['gauche'][-1][3], q['droite'][-1][3]; rang((q['fin'], vg), (q['fin'], vd)); B.FA.vitrines, B.FA.isole, B.FA.nu = etat


def sol(B, q):
    A = lire(B, q); g, d = q['bords']; s0, s1, pas, ag, ad, haut = q['arbres']; n = math.ceil((q['fin'] - DEBUT) / PAS); S = [DEBUT + (q['fin'] - DEBUT) * i / n for i in range(n + 1)]
    large = max(abs(t[k]) for r in ('gauche', 'droite') for t in q[r] for k in (1, 3)) + 1; loin = max(abs(r[3]) for r in q['rues'])
    clarte = lambda s, v: SOMBRE if s >= s0 and v in (ag, ad) else 0.5 * (1 + SOMBRE) if s >= s0 and v in (g, d) else 1.0

    def bande(V, c, S, z=Z):
        for a, b in zip(S, S[1:]):
            for v, w in zip(V, V[1:]):
                P = [(a, v), (b, v), (b, w), (a, w)]; B.V.face([(*A.xy(*p), z) for p in P], (0, 0, 1), color=[[e * clarte(*p) for e in lin(c)] for p in P])

    bande((-large, ad, d), DALLAGE, S); bande((d, 0.0, g), PAVE, S); bande((g, ag, large), DALLAGE, S); bande((-0.09, 0.09), TRAIT, [DEBUT, q['fin']], Z + 0.01)
    for a, b, v0, v1 in q['rues']: k = 1 if v1 > v0 else -1; bande(sorted((k * large, k * loin)), DALLAGE, [a, b]); bande(sorted((g if k > 0 else d, k * large)), PAVE, [a + 3, b - 3], Z + 0.01)


def arbres(B, q):
    """Les plus proches d'abord : la profondeur écarte les feuilles qu'ils cachent."""
    A = lire(B, q); s0, s1, pas, ag, ad, haut = q['arbres']; L = [(s0 + pas * i, v) for i in range(int((s1 - s0) / pas) + 1) for v in (ag, ad)]
    for s, v in L:
        x, y = A.xy(s + 1.6 * math.sin(s * 1.7 + v), v); ech = (haut + 1.2 * math.sin(s * 0.9 + v)) / 14.0; BD._leger(B.H, x, y, ech, None, A, -1)
        for a, b in zip(TRONC, TRONC[1:]):                                         # le tronc : deux faces en coin vers la clôture, pas une copie du modèle (168 triangles)
            P = [(*A.xy(A.uv(x, y)[0] + p[0], v + p[1]), z) for p, z in ((a, 0.0), (b, 0.0), ([e * 0.6 for e in b], 7.0 * ech), ([e * 0.6 for e in a], 7.0 * ech))]
            B.V.face(P, (-A.c, -A.s, 0.0), color=[[e * 0.8 for e in lin(ECORCE)]] * 4)


def ceder(B, q, mailles):
    """Les triangles du prolongement à la fin des indices de chaque maillage, sous la clé que le moteur ôte quand `voisin` est montré (comme `limite.rendre`)."""
    x, y, cap = q['axe']; c, s = math.cos(math.radians(cap)), math.sin(math.radians(cap)); g0, d0 = q['gauche'][0][0], q['droite'][0][0]
    for e in mailles:
        if e.get('modele') or not e['m'].tri(): continue
        P = np.asarray(e['m'].a['position'], float).reshape(-1, 3); I = np.array(e['m'].idx, int).reshape(-1, 3); X, Y = P[:, 0] - x, -P[:, 2] - y
        S, V = (X * c + Y * s)[I], (Y * c - X * s)[I]; loin = S.min(1) > np.where(V.mean(1) > 0, g0, d0) - 0.3; n = int(loin.sum())
        if not n: continue
        if e.get('coupes'): raise SystemExit('prolonge : %s a déjà des coupes' % e['nom'])
        e['m'].idx = np.concatenate([I[~loin], I[loin]]).reshape(-1).tolist(); e['coupes'] = [[q['voisin'] + '/voisin', n]]; print('  prolonge, %s : %d triangles rendus à %s' % (e['nom'], n, q['voisin']))
