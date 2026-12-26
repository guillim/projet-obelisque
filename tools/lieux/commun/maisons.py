"""Fronts de maisons distinctes (T384) : chaque maison est montée étage par étage de pièces de l'atlas (pierre de cinq tons, croisées,
vitrines) au lieu de répéter un dessin entier. Largeur, hauteur, étages, genre et ton viennent de la fiche (`style.fronts`). Croisées et
vitrines sont renfoncées de 0,3 à 0,42 m ; l'ombre des balcons et des corniches est une bande de mur à l'ombre.
Les pièces prennent la place de la rangée 'S' de l'atlas de la rue Royale : même mémoire, et les genres 'N' et 'P' restent lisibles."""
import math

import numpy as np

import facade_relief as FR
import facades as FC
import zones_royale_facades as A
from zones_outils import VERS_SOLEIL, trancher

AL, AH = A.AL, A.AH
Z_TON, H_TON, H_CLAIR = A.Z_SUD, 1.5, 1.22                                       # cinq tons de pierre : 1,5 m d'atlas pour un étage, le haut à l'ombre
Z_CROISEE, Z_GARDE, H_CROISEE, L_CROISEE = 31.5, 33.5, 2.0, 1.35                # croisées sans et avec garde-corps
Z_VITRINE, H_VITRINE, L_VITRINE = 35.5, 3.4, AL / 8                              # cinq vitrines, un café, une porte cochère, une porte d'immeuble
Z_REFEND, H_REFEND = 38.9, 1.3
TONS = [(214, 203, 180), (221, 214, 199), (203, 191, 167), (209, 194, 164), (197, 190, 176)]


def bande_maisons(T):
    """Peint les pièces entre 24 et 40,2 m de l'atlas : cinq tons de pierre unie, puis croisées, devantures et refends sculptés (facade_relief.py)."""
    r = T.r
    for i, ton in enumerate(TONS):
        z = Z_TON + i * H_TON; T.appareil(0, z, AL, z + H_TON, ton, 0.3, (0.9, 1.6), 0.03, 0.93)
        for _ in range(40):
            x = r.rand() * (AL - 0.3); T.voile(x, z + 0.3 * r.rand(), x + 0.04 + 0.2 * r.rand(), z + 1.25, 1.0, 0.84 + 0.1 * r.rand())
        T.ombre(0, z + 0.95, AL, z + 1.25, 1.0, 0.86); T.ombre(0, z + 1.25, AL, z + H_TON, 0.62, 0.5)
    FR.pieces(T, L_CROISEE, (Z_CROISEE, Z_GARDE), L_VITRINE, Z_VITRINE, Z_REFEND, H_REFEND)


class Maisons(FC.Facades):
    def __init__(self, *a, **k): super().__init__(*a, **k); self.fronts = 0; self.second_ton = self.souche_fine = False; self.balcons = ((1, 4),)

    def mats(self):
        # le second ton reste au catalogue des matières : le repli d'un lieu voisin (raccord.py) le lit
        self.soleil_b, q = (self.soleil, self.soleil_b); r = super().mats(); self.soleil_b = q; return r

    def atlas(self):
        T = A.ToileOmbre(AL, AH, 1024, 2048, A.PIERRE_S, graine=11); FR.rangee_nord(T); bande_maisons(T) if self.fronts else A.rangee_sud(T, A.Z_SUD); FR.ardoises(T, A.Z_ARDOISE, A.H_ARDOISE); A.bande_zinc(T, A.Z_ZINC); FR.garde_corps(T, A.Z_FER); self.pieces(T)
        return T.rendre()

    def pieces(self, T):
        """Pièces de plus d'un lieu, peintes sur les tons qu'il n'emploie pas (facade_gare.py) ; aucune ici."""

    def mailles(self, nom, coupe=None):
        """Les maillages, taillés en deux au plan y = `coupe` : la moitié derrière la caméra n'est pas dessinée."""
        L = super().mailles(nom)
        if coupe is None: return L
        r = []
        for e in L:
            for k, m in zip('ab', trancher(e['m'], 'y', coupe)): r += [dict(e, nom=e['nom'] + '-' + k, m=m)] if m.tri() else []
        return r

    def rangee(self, x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes=(0, 0), maisons=None, toit=FC.TOIT):
        """T451 : une rangée d'immeubles ordinaires ('N', relief 2) prend le dessin des fronts : baies percées, consoles, balcons, devantures."""
        if genre != 'N' or relief != 2 or math.dist((x0, y0), (x1, y1)) < 7: return super().rangee(x0, y0, x1, y1, nx, ny, genre, math.ceil(relief), graine, coupes, maisons, toit)
        L = math.hypot(x1 - x0, y1 - y0); M = maisons or FC.maisons_tirees(L, graine)
        self.front(x0, y0, x1, y1, nx, ny, [(a, b, h, max(1, round((h - A.RDC) / A.ETAGE)), 'hlr'[int(d)], int(d)) for a, b, h, d in M], toit, graine, coupes, True)

    def front(self, x0, y0, x1, y1, nx, ny, maisons, toit, graine, coupes=(0, 0), fixe=False):
        """Rangée de maisons : [(s0, s1, corniche m, étages au-dessus du rez-de-chaussée, genre, ton)]. Genres : 'h' haussmannien (balcons
        filants, frontons), 'l' 1840 (persiennes, un balcon), 'r' 1900 (refends, larges baies), 'a' haussmannien à arcades, 't' refends et arcades.
        T451 : chaque étage lit celui d'un des trois immeubles sculptés de l'atlas (facade_relief.py) ; ceux du bas, jusqu'au deuxième, ont
        leurs baies percées, leurs consoles, appuis et corniches en vraie géométrie, ceux du haut sont un seul panneau, balcons en plus.
        `coupes` : comme `rangee` ; `fixe` : garder le dessin du ton donné. Rend le dessin (0-2) de chaque maison."""
        self.fronts += 1; L = math.hypot(x1 - x0, y1 - y0); t = ((x1 - x0) / L, (y1 - y0) / L); O, M, P, F = self.O, self.M, self.P, self.F
        soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.02; M.soleil, M.ombre = (self.soleil if soleil else self.dos), self.ombre
        porte_ombre = soleil and not fixe                                         # un front ordinaire ne reçoit pas d'ombre portée (comme `rangee`), un front de la fiche si
        p = lambda s, pr, z: (x0 + t[0] * s + nx * pr, y0 + t[1] * s + ny * pr, z); N = (nx, ny, 0); G, D = (t[0], t[1], 0), (-t[0], -t[1], 0)
        noir = lambda s, z, pr=0.06: porte_ombre and bool(O.a_l_ombre(*p(s, pr, z)))
        def face(pts, uv, pr, ombre=None, n=N):
            """Polygone texturé [(s, z)] ou [(s, avancée, z)]."""
            q = [(v[0], pr, v[1]) if len(v) == 2 else v for v in pts]; c = [sum(v[i] for v in q) / len(q) for i in (0, 1, 2)]; m = M.ombre if porte_ombre and (noir(c[0], c[2], max(0.06, c[1])) if ombre is None else ombre) else M.soleil
            m.face([p(*v) for v in q], n, uv=[(u / AL, v / AH) for u, v in uv])
        def pan(sa, sb, z0, z1, ua, ub, va, vb):
            """Pan de mur : un seul rectangle s'il est tout au soleil ou tout à l'ombre, taillé le long de l'ombre sinon."""
            if sb - sa < 0.02 or z1 - z0 < 0.02: return
            R = lambda o: face([(sa, z0), (sb, z0), (sb, z1), (sa, z1)], [(ua, va), (ub, va), (ub, vb), (ua, vb)], 0.0, o)
            if not porte_ombre: return R(False)
            S, Z = np.meshgrid(np.linspace(sa + 0.05, sb - 0.05, max(2, int((sb - sa) / 1.5))), np.linspace(z0 + 0.05, z1 - 0.05, max(2, int((z1 - z0) / 0.8)))); o = O.a_l_ombre(x0 + t[0] * S + nx * 0.06, y0 + t[1] * S + ny * 0.06, Z)
            if o.all() or not o.any() or min(sb - sa, z1 - z0) < 0.8: return R(bool(o.mean() > 0.5))
            a, b = p(sa, 0, 0), p(sb, 0, 0); M.mur(a[0], a[1], b[0], b[1], nx, ny, z1, u0=ua, z0=z0, v0=va / AH, v1=vb / AH, ku=(ub - ua) / (sb - sa), pas=1.6)
        def boite(m, sa, sb, z0, z1, pr, c, f='b', k=1.0):
            """Saillie vue d'en bas : face (sauf `x`), dessous (`b`), dessus (`h`), joues (`j`)."""
            if 'h' in f: m.plan([p(sa, 0, z1), p(sb, 0, z1), p(sb, pr, z1), p(sa, pr, z1)], c, (0, 0, 1), k)
            if 'b' in f: m.plan([p(sa, 0, z0), p(sb, 0, z0), p(sb, pr, z0), p(sa, pr, z0)], c, (0, 0, -1), 0.72 * k)
            if 'x' not in f: m.plan([p(sa, pr, z0), p(sb, pr, z0), p(sb, pr, z1), p(sa, pr, z1)], c, N, k)
            if 'j' in f:
                for s, v, q in ((sa, D, 1.0), (sb, G, 0.72)): m.plan([p(s, 0, z0), p(s, pr, z0), p(s, pr, z1), p(s, 0, z1)], c, v, q * k)
        def tableaux(m, a, b, z0, z1, rec, c, av=0.0):
            for s, v, k in ((a, G, 0.6), (b, D, 0.95)): m.plan([p(s, -rec, z0), p(s, av, z0), p(s, av, z1), p(s, -rec, z1)], c, v, k)
            m.plan([p(a, -rec, z1), p(b, -rec, z1), p(b, av, z1), p(a, av, z1)], c, (0, 0, -1), 0.5)
        def console(sc, z0, z1, l, av, c):
            """Console galbée sous une dalle : tête, talon en biseau, joues (la console peinte derrière porte le galbe)."""
            h = z1 - z0; Q = [(0.0, z0), (av, z0 + h * 0.66), (av, z1)]; a, b = sc - l / 2, sc + l / 2
            for i, ((q0, u), (q1, v)) in enumerate(zip(Q, Q[1:])): P.plan([p(a, q0, u), p(b, q0, u), p(b, q1, v), p(a, q1, v)], c, (nx, ny, -0.3), (0.74, 1.04)[i])
            for s, v, k in ((a, D, 0.95), (b, G, 0.62)): P.plan([p(s, *q) for q in Q] + [p(s, 0.0, z1)], c, v, k)
        def cintre(sc, ray, zs, z0, z1, V, fond, rec, c, n=7):
            """Baie en plein cintre : le mur au-dessus de l'arc jusqu'à z1 (refends), le fond renfoncé, l'intrados, l'archivolte, la clef."""
            C = [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)]; ua, ub, wa, wb = fond
            U = lambda s, z: (ua + (ub - ua) * (s - sc + ray) / (2 * ray), wa + (wb - wa) * (z - z0) / (zs + ray - z0)); Q = [(C[0][0], z0)] + C + [(C[-1][0], z0)]
            for (a, za), (b, zb) in zip(C, C[1:]): face([(a, za), (b, zb), (b, z1), (a, z1)], [(a, V(za)), (b, V(zb)), (b, V(z1)), (a, V(z1))], 0.0)
            face(Q, [U(*q) for q in Q], -rec); g = lambda s, z: (sc + (s - sc) * (1 + 0.24 / ray), z if z <= zs else zs + (z - zs) * (1 + 0.24 / ray))
            for (a, za), (b, zb) in zip(Q, Q[1:]):
                d = (t[0] * (zb - za), t[1] * (zb - za), a - b); k = 0.62 + 0.32 * (a > sc); P.plan([p(a, -rec, za), p(b, -rec, zb), p(b, 0.07, zb), p(a, 0.07, za)], c, d, k); (u, zu), (w_, zw) = g(a, za), g(b, zb)
                P.plan([p(a, 0.07, za), p(b, 0.07, zb), p(w_, 0.07, zw), p(u, 0.07, zu)], c, N)
            console(sc, zs + ray - 0.05, zs + ray + 0.42, 0.26, 0.24, c)
        def banne(a, b, zt, c, av=1.0):
            ze = zt - 0.36; d = tuple(int(v * 0.7) for v in c)
            F.plan([p(a, 0.05, zt), p(b, 0.05, zt), p(b, av, ze), p(a, av, ze)], c, (nx, ny, 2)); F.plan([p(a, 0.05, zt - 0.02), p(b, 0.05, zt - 0.02), p(b, av, ze - 0.02), p(a, av, ze - 0.02)], d, (-nx, -ny, -2))
            F.plan([p(a, av, ze - 0.2), p(b, av, ze - 0.2), p(b, av, ze), p(a, av, ze)], c, N, 0.9)
            for s, v in ((a, D), (b, G)): F.plan([p(s, 0.05, zt), p(s, av, ze), p(s, av, ze - 0.2)], c, v, 0.8)
        def devanture(q0, q1, z1, k):
            """Une devanture de la bande des vitrines, en applique de 10 cm : bandeau, soubassement et montants devant, glace 32 cm derrière le mur (à 20, la caméra collée au mur sous un store voyait un peu plus de façade : `t425`)."""
            u0 = k * L_VITRINE + 0.01; fx, fz = (q1 - q0) / (L_VITRINE - 0.02), z1 / H_VITRINE; m, so, ba = FR.MONTANT * fx, FR.SOCLE_V * fz, FR.BANDEAU_V * fz; av, rec = 0.1, 0.32; c = tuple(int(v) for v in FR.BOIS_V[k % 6])
            f = lambda a, b, za, zb, pr: face([(a, za), (b, za), (b, zb), (a, zb)], [(u0 + (a - q0) / fx, Z_VITRINE + za / fz), (u0 + (b - q0) / fx, Z_VITRINE + za / fz), (u0 + (b - q0) / fx, Z_VITRINE + zb / fz), (u0 + (a - q0) / fx, Z_VITRINE + zb / fz)], pr)
            f(q0, q1, ba, z1, av); f(q0, q1, 0, so, av); f(q0, q0 + m, so, ba, av); f(q1 - m, q1, so, ba, av); f(q0 + m, q1 - m, so, ba, -rec)
            tableaux(F, q0 + m, q1 - m, so, ba, rec, c, av); F.plan([p(q0 + m, -rec, so), p(q1 - m, -rec, so), p(q1 - m, av, so), p(q0 + m, av, so)], c, (0, 0, 1))
        avant = -1; dessins = []; tenus = P.o, F.o
        if fixe: P.o = F.o = None
        for im, (sa, sb, h, ne, genre, ton) in enumerate(maisons):
            r = np.random.RandomState(graine * 101 + im * 17 + 5); l = sb - sa; ordre = {'h': (0, 2, 1), 'a': (0, 1, 2), 'l': (1, 0, 2), 'r': (2, 0, 1), 't': (2, 0, 1)}[genre]; d = int(ton) if fixe else next(q for q in ordre if q != avant); avant = d; dessins.append(d)
            ux, nb, bay = A.DESSINS[d]; n = max(1, round(l / bay)); w = l / n; ech = w / bay; wf, fen = FR.FEN[d]; demi = wf * ech; arcs = genre in 'at' or (fixe and d == 0 and (im + graine) % 3 == 0); pi, pc = FR.TONS[d], tuple(min(255, v + 9) for v in FR.TONS[d])
            U = lambda s, g: ux + (s - sa) / ech - g * nb * bay; groupes = [(g, sa + g * nb * w, min(sb, sa + (g + 1) * nb * w)) for g in range((n + nb - 1) // nb)]
            def bande(z0, z1, va, vb):
                """Bande horizontale de toute la maison, lue dans son dessin, de `va` à `vb` mètres."""
                for g, a, b in groupes: pan(a, b, z0, z1, U(a, g) + 0.005, U(b, g) - 0.005, va, vb)
            # l'étage de l'atlas que lit chaque étage : le noble en deuxième, l'attique en dernier, un étage courant répété s'il en faut sept
            lus = {1: [1], 2: [0, 5], 3: [0, 1, 5], 4: [0, 1, 2, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 3, 4, 5]}[max(1, min(7, ne))]; ne = len(lus)
            rdc = 4.3 if fixe else {'t': 5.0, 'r': 4.4, 'h': 4.3, 'l': 4.0, 'a': 5.0}[genre] + 0.3 * r.rand(); haut_ = h - 0.95 - rdc; bas = min(2, ne); q = min(1.16, 1.0 + 0.05 * bas) if ne > 3 else 1.0; e = haut_ / (bas * q + ne - bas) if ne > bas else haut_ / bas
            Z = [rdc]; [Z.append(Z[-1] + e * (q if k < bas and ne > bas else 1.0)) for k in range(ne)]; porte = r.randint(n); toile = FC.TOILES[r.randint(len(FC.TOILES))] if r.rand() < 0.6 else None; bois = r.randint(6)
            # --- rez-de-chaussée : refends, devantures ou arcades, entablement
            haut = rdc - 0.72; bande(haut, rdc, 3.56, A.RDC); boite(P, sa, sb, rdc - 0.2, rdc, 0.12, pc, 'bj')
            def pile(a, b):
                if b - a < 0.02: return
                for za in np.arange(0, haut, 1.3): zb = min(haut, za + 1.3); pan(a, b, za, zb, a % 11, a % 11 + b - a, Z_REFEND + 0.01, Z_REFEND + (zb - za) - 0.01)
                boite(P, a, b, 0, 0.5, 0.06, tuple(int(v * 0.88) for v in pi), 'h')
            b, deb = 0, sa
            while b < n:
                k = 2 if not arcs and b + 1 < n and porte not in (b, b + 1) and r.rand() < 0.5 else 1; a0, a1 = sa + b * w, sa + (b + k) * w; sc = (a0 + a1) / 2; bois = (bois + r.randint(1, 4)) % 6 if r.rand() < 0.45 else bois
                if b == porte: boite(P, sc - 1.15, sc + 1.15, 0, 0.17, 0.14, (176, 170, 158), 'h')   # marche de pierre : à 1,2 m du bord de l'aire, un vantail en creux ne suffit pas à expliquer l'arrêt
                if arcs:
                    ray = min(1.2, w / 2 - 0.34); zs = haut - ray - 0.34; pile(deb, sc - ray); tu = (6 + (im + graine) % 2) if b == porte else bois; u = tu * L_VITRINE; e_ = (0.02, 0.02, 0.0, 3.4) if b == porte else (0.26, 0.26, 0.42, 2.72)
                    cintre(sc, ray, zs, 0.0 if b == porte else 0.45, haut, lambda z: Z_REFEND + 0.01 + max(0.0, z - zs) * 1.28 / (haut - zs), (u + e_[0], u + L_VITRINE - e_[1], Z_VITRINE + e_[2], Z_VITRINE + e_[3]), 0.3, pc)
                    if b != porte: c = FR.BOIS_V[bois]; F.plan([p(sc - ray, -0.05, 0), p(sc + ray, -0.05, 0), p(sc + ray, -0.05, 0.45), p(sc - ray, -0.05, 0.45)], c, N, 0.9); F.plan([p(sc - ray, -0.3, 0.45), p(sc + ray, -0.3, 0.45), p(sc + ray, -0.05, 0.45), p(sc - ray, -0.05, 0.45)], c, (0, 0, 1))
                    deb = sc + ray
                elif b == porte:
                    dp = min(1.12, w / 2 - 0.3); zp = haut - 0.36; pile(deb, sc - dp); bande_u = a0 % 11; pan(sc - dp, sc + dp, zp, haut, bande_u, bande_u + 2 * dp, Z_REFEND + 0.9, Z_REFEND + 1.28); u = (6 + (im + graine) % 2) * L_VITRINE
                    face([(sc - dp, 0), (sc + dp, 0), (sc + dp, zp), (sc - dp, zp)], [(u + 0.02, Z_VITRINE), (u + L_VITRINE - 0.02, Z_VITRINE), (u + L_VITRINE - 0.02, Z_VITRINE + H_VITRINE - 0.02), (u + 0.02, Z_VITRINE + H_VITRINE - 0.02)], -0.24); tableaux(P, sc - dp, sc + dp, 0, zp, 0.24, pc, 0.1)
                    for s, v in ((sc - dp - 0.2, sc - dp), (sc + dp, sc + dp + 0.2)): boite(P, s, v, 0, zp, 0.1, pc, 'j')
                    boite(P, sc - dp - 0.2, sc + dp + 0.2, zp, zp + 0.2, 0.12, pc, ''); boite(P, sc - dp - 0.32, sc + dp + 0.32, zp + 0.2, zp + 0.32, 0.34, pc, 'bj'); console(sc, zp - 0.06, zp + 0.24, 0.24, 0.26, pc); deb = sc + dp
                else:
                    ds = k * w / 2 - 0.3; pile(deb, sc - ds); z1 = haut - 0.08; nm = max(1, round(2 * ds / 3.3)); [devanture(sc - ds + 2 * ds * j / nm, sc - ds + 2 * ds * (j + 1) / nm, z1, bois) for j in range(nm)]; boite(F, sc - ds - 0.05, sc + ds + 0.05, z1 - 0.03, z1 + 0.09, 0.2, FR.BOIS_V[bois], 'bj')
                    if toile and r.rand() < 0.3: banne(sc - ds + 0.1, sc + ds - 0.1, z1 - 0.05, toile, 0.9)
                    deb = sc + ds
                b += k
            pile(deb, sb)
            # --- étages percés, jusqu'au deuxième
            lu = lambda k, dz: A.RDC + lus[k] * A.ETAGE + dz; filants = [k for k in range(ne) if lus[k] in FR.BALCON[d]]
            for k in range(bas):
                z0, z1 = Z[k], Z[k + 1]; kz = (z1 - z0) / A.ETAGE; a_, e_ = fen[lus[k]]; zb, zt = z0 + a_ * kz, z0 + e_ * kz; bande(z0, zb, lu(k, 0), lu(k, a_)); bande(zt, z1, lu(k, e_), lu(k, A.ETAGE)); V0, V1 = lu(k, a_), lu(k, e_)
                for g, a, b in groupes:
                    m = round((b - a) / w); bords = [a] + [q for j in range(m) for q in (a + (j + 0.5) * w - demi, a + (j + 0.5) * w + demi)] + [b]
                    for u, v in zip(bords[::2], bords[1::2]): pan(u, v, zb, zt, U(u, g), U(v, g), V0, V1)
                    for j in range(m):
                        sc = a + (j + 0.5) * w; u, v = sc - demi, sc + demi; face([(u, zb), (v, zb), (v, zt), (u, zt)], [(U(u, g), V0), (U(v, g), V0), (U(v, g), V1), (U(u, g), V1)], -0.27); tableaux(P, u, v, zb, zt, 0.27, pc)
                        def relief(qa, qb, da, db, pr, joues='j'):
                            """Morceau du dessin (mètres depuis l'axe de la baie et le plancher) avancé de `pr`, avec sa sous-face et ses joues."""
                            Q = [(qa, da), (qb, da), (qb, db), (qa, db)]; face([(sc + x * ech, z0 + z * kz) for x, z in Q], [(U(sc, g) + x, lu(k, z)) for x, z in Q], pr); boite(P, sc + qa * ech, sc + qb * ech, z0 + da * kz, z0 + db * kz, pr, pc, 'bx' + joues)
                        if k not in filants:                                       # appui, et garde-corps en avant du tableau
                            relief(-wf - 0.24, wf + 0.24, a_ - 0.17, a_, 0.2, ''); H_ = a_ + 0.86; face([(u, zb), (v, zb), (v, z0 + H_ * kz), (u, z0 + H_ * kz)], [(U(u, g), V0), (U(v, g), V0), (U(v, g), lu(k, H_)), (U(u, g), lu(k, H_))], 0.13)
                        if d == 0 and lus[k] == 1:                                  # fronton : corniche, puis tympan
                            relief(-wf - 0.3, wf + 0.3, e_ + 0.2, e_ + 0.33, 0.27); rond = j % 2 == 1; X = wf + 0.32; n_ = 6 if rond else 2; Q = [(-X + 2 * X * i / n_, e_ + 0.33 + (0.3 * math.sin(math.pi * i / n_) ** 0.75 if rond else 0.3 * (1 - abs(2 * i / n_ - 1)))) for i in range(n_ + 1)]
                            face([(sc + x * ech, z0 + z * kz) for x, z in Q], [(U(sc, g) + x, lu(k, z)) for x, z in Q], 0.26)
                        elif (d, lus[k]) in ((0, 2), (1, 1), (2, 1)): e1, e2 = {0: (0.24, 0.4), 1: (0.2, 0.33), 2: (0.4, 0.54)}[d]; relief(-wf - 0.28, wf + 0.28, e_ + e1, e_ + e2, 0.24)
                        if k + 1 in filants: [console(sc + s * (demi + 0.3 * ech), z1 - 0.62 * kz, z1 - 0.12, 0.19, 0.5, pc) for s in (-1, 1)]
            # --- étages d'un seul panneau, par suites d'étages qui se suivent dans l'atlas
            k = bas
            while k < ne:
                j = k
                while j + 1 < ne and lus[j + 1] == lus[j] + 1: j += 1
                bande(Z[k], Z[j + 1], lu(k, 0), lu(j, A.ETAGE)); k = j + 1
            for k in filants:                                                      # balcons filants : dalle à deux ressauts, garde-corps
                z0 = Z[k]; av = 0.72 if k < 3 else 0.6; boite(P, sa, sb, z0 - 0.1, z0 + 0.07, av, pc, 'bj'); boite(P, sa + 0.1, sb - 0.1, z0 - 0.24, z0 - 0.1, av - 0.2, pi, 'bj', 0.86); zf, lf = A.Z_FER + 0.01, 0.98
                for g, a, b in groupes: u, v = max(a, sa + 0.08), min(b, sb - 0.08); face([(u, z0 + 0.07), (v, z0 + 0.07), (v, z0 + 1.05), (u, z0 + 1.05)], [(U(u, g), zf), (U(v, g), zf), (U(v, g), zf + lf), (U(u, g), zf + lf)], av - 0.05)
                for s, v in ((sa + 0.08, D), (sb - 0.08, G)): face([(s, 0.0, z0 + 0.07), (s, av - 0.05, z0 + 0.07), (s, av - 0.05, z0 + 1.05), (s, 0.0, z0 + 1.05)], [(ux, zf), (ux + 0.66, zf), (ux + 0.66, zf + lf), (ux, zf + lf)], 0.0, n=v)
            # --- corniche à modillons, comble, lucarnes, pignons, souches
            zc = Z[-1]; bande(zc, h - 0.36, FR.Z_CORNICHE, FR.Z_CORNICHE + 0.62); large = 0.85 if genre == 't' else 0.62
            for g, a, b in groupes: face([(a, h - 0.36), (b, h - 0.36), (b, h), (a, h)], [(U(a, g), FR.Z_CORNICHE + 0.62), (U(b, g), FR.Z_CORNICHE + 0.62), (U(b, g), FR.Z_CORNICHE + 1.06), (U(a, g), FR.Z_CORNICHE + 1.06)], large)
            boite(P, sa, sb, h - 0.36, h, large, pc, 'bjx')
            c0, c1 = coupes[0] if im == 0 else 0, coupes[1] if im == len(maisons) - 1 else 0
            ardoise = genre != 't' and d != 1; rec, hc = self.comble if fixe else (2.6, 1.1) if genre == 't' else (1.5 + 0.7 * r.rand(), 3.0 + 1.2 * r.rand()); f = h + hc; zu, hu = (A.Z_ARDOISE, A.H_ARDOISE) if ardoise else (A.Z_ZINC, A.H_ZINC)
            uu = lambda s: (s - sa) / w * A.TRAVEE if ardoise else s - sa; toits = M.soleil; ta, tb = sa + c0 * rec, sb - c1 * rec
            toits.face([p(sa, -0.2, h), p(sb, -0.2, h), p(tb, -rec, f), p(ta, -rec, f)], (nx * 0.87, ny * 0.87, 0.5), uv=[(uu(sa) / AL, zu / AH), (uu(sb) / AL, zu / AH), (uu(tb) / AL, (zu + hu) / AH), (uu(ta) / AL, (zu + hu) / AH)])
            self.soleil.face([p(ta, -rec, f), p(tb, -rec, f), p(tb, -toit, f + 0.5 * (not fixe)), p(ta, -toit, f + 0.5 * (not fixe))], (0, 0, 1), uv=[(0, A.Z_ZINC / AH), (l / AL, A.Z_ZINC / AH), (l / AL, (A.Z_ZINC + A.H_ZINC) / AH), (0, (A.Z_ZINC + A.H_ZINC) / AH)])
            for b in range(n if genre != 't' else 0):
                sc = sa + (b + 0.5) * w; q0, q1, zh = sc - 0.9, sc + 0.9, h + 0.1 + 2.6 * min(1.0, hc / 3.4); ur = (b % 6 + 0.5) * A.TRAVEE; fin = -(0.2 + (zh - 0.4 - h) * (rec - 0.2) / hc)
                if q0 < sa + c0 * rec or q1 > sb - c1 * rec: continue
                face([(q0, h + 0.1), (q1, h + 0.1), (q1, zh - 0.35), (sc, zh), (q0, zh - 0.35)], [(ur - 0.95, A.Z_ARDOISE + 0.1), (ur + 0.95, A.Z_ARDOISE + 0.1), (ur + 0.95, A.Z_ARDOISE + 2.47), (ur, A.Z_ARDOISE + 2.84), (ur - 0.95, A.Z_ARDOISE + 2.47)], -0.24)
                for s, v in ((q0, D), (q1, G)): F.plan([p(s, -0.24, h + 0.1), p(s, -0.24, zh - 0.45), p(s, fin, zh - 0.45)], FC.ARDOISE, v, 0.9)
            for s, v, c in ((sa, D, c0), (sb, G, c1)):
                if not c and self.pignon(p(s, 0, 0), p(s, -toit, 0)): P.plan([p(s, 0, 12.0), p(s, 0, h), p(s, -rec, f + 0.25), p(s, -toit, f + 0.25), p(s, -toit, 12.0)], pi, v, 0.94)
            for s in (sa + 0.5 + c0 * rec, sb - 0.5 - c1 * rec):
                hs = f + 1.4 + 1.3 * r.rand(); ql = [p(s - 0.4, -rec - 0.3, 0), p(s + 0.4, -rec - 0.3, 0), p(s + 0.4, -rec - 3.0, 0), p(s - 0.4, -rec - 3.0, 0)]; teinte = FC.BRIQUE if r.rand() < 0.6 else pi
                for i, v in enumerate((N, G, (-nx, -ny, 0), D)): F.plan([(*ql[i][:2], f - 0.6), (*ql[(i + 1) % 4][:2], f - 0.6), (*ql[(i + 1) % 4][:2], hs), (*ql[i][:2], hs)], teinte, v)
                c = p(s, -rec - 1.1, 0); F.prisme(c[0], c[1], 0.2, 0.15, hs, hs + 0.6, 3, (172, 124, 100))
        P.o, F.o = tenus; return dessins
