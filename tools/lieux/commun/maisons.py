"""Fronts de maisons distinctes (T384) : chaque maison est montée étage par étage de pièces de l'atlas (pierre de cinq tons, croisées,
vitrines) au lieu de répéter un dessin entier. Largeur, hauteur, étages, genre et ton viennent de la fiche (`style.fronts`). Croisées et
vitrines sont renfoncées de 0,3 à 0,42 m ; l'ombre des balcons et des corniches est une bande de mur à l'ombre.
Les pièces prennent la place de la rangée 'S' de l'atlas de la rue Royale : même mémoire, et les genres 'N' et 'P' restent lisibles."""
import math

import numpy as np

import facades as FC
import zones_royale_facades as A
from zones_outils import VERS_SOLEIL, lin, trancher

AL, AH = A.AL, A.AH
Z_TON, H_TON, H_CLAIR = A.Z_SUD, 1.5, 1.22                                       # cinq tons de pierre : 1,5 m d'atlas pour un étage, le haut à l'ombre
Z_CROISEE, Z_GARDE, H_CROISEE, L_CROISEE = 31.5, 33.5, 2.0, 1.35                # croisées sans et avec garde-corps
Z_VITRINE, H_VITRINE, L_VITRINE = 35.5, 3.4, AL / 8                              # cinq vitrines, un café, une porte cochère, une porte d'immeuble
Z_REFEND, H_REFEND = 38.9, 1.3
TONS = [(214, 203, 180), (221, 214, 199), (203, 191, 167), (209, 194, 164), (197, 190, 176)]
PERSIENNE = 16
CADRES = [(28, 54, 44), (24, 30, 52), (64, 24, 28), (30, 30, 34), (70, 52, 32), (16, 40, 50), (206, 199, 184), (52, 54, 58)]
FER = FC.FER_N


def bande_maisons(T):
    """Peint les pièces entre 24 et 40,2 m de l'atlas."""
    r = T.r
    for i, ton in enumerate(TONS):
        z = Z_TON + i * H_TON; T.appareil(0, z, AL, z + H_TON, ton, 0.3, (0.9, 1.6), 0.03, 0.93)
        for _ in range(40):
            x = r.rand() * (AL - 0.3); T.voile(x, z + 0.3 * r.rand(), x + 0.04 + 0.2 * r.rand(), z + 1.25, 1.0, 0.84 + 0.1 * r.rand())
        T.ombre(0, z + 0.95, AL, z + 1.25, 1.0, 0.86); T.ombre(0, z + 1.25, AL, z + H_TON, 0.62, 0.5)
    for zr, garde in ((Z_CROISEE, False), (Z_GARDE, True)):
        for k in range(17):
            a = k * L_CROISEE; b = a + L_CROISEE; z1 = zr + H_CROISEE; m = (a + b) / 2
            if k == PERSIENNE:
                T.R(a, zr, b, z1, (196, 199, 196), T.MAT); z = zr + 0.05
                while z < z1 - 0.05: T.R(a + 0.04, z, m - 0.03, z + 0.03, (150, 153, 152), T.MAT); T.R(m + 0.03, z, b - 0.04, z + 0.03, (150, 153, 152), T.MAT); z += 0.075
                continue
            T.R(a, zr, b, z1, A.MENUISERIE, T.MAT); c = A.VITRE_CIEL if r.rand() < 0.2 else A.VITRE[r.randint(3)]; t = r.rand()
            for s in (0, 1):
                xa, xb = (a + 0.07, m - 0.05) if not s else (m + 0.05, b - 0.07); A._vitre(T, xa, zr + 0.08, xb, z1 - 0.08, c)
                if t < 0.3: T.R(xa + 0.2 * s, zr + 0.08, xb - 0.2 * (1 - s), z1 - 0.08, A.VOILAGE, T.MAT)
                elif t < 0.42: T.R(xa, zr + 0.08, xb, z1 - 0.08, (206, 200, 186), T.MAT)
                elif t < 0.55: T.R(xa, z1 - 0.7, xb, z1 - 0.08, (212, 204, 186), T.MAT)
                for j in (1, 2, 3): T.R(xa, zr + j * 0.48, xb, zr + j * 0.48 + 0.03, A.MENUISERIE, T.MAT)
            T.ombre(a, z1 - 0.34, b, z1, 0.7, 0.4); T.ombre(a, zr, a + 0.14, z1 - 0.34, 0.55)
            if garde: A._fer(T, a, zr, b, zr + 0.8, 0.12)
    for k in range(8):
        a = k * L_VITRINE; b = a + L_VITRINE; z, z1 = Z_VITRINE, Z_VITRINE + H_VITRINE; m = (a + b) / 2
        if k < 6:
            T.R(a, z, b, z1, (44, 42, 42), T.PEINT)
            if k == 5:                                                           # café : portes-fenêtres vitrées
                for j in range(3): A._vitre(T, a + 0.08 + j * 0.93, z + 0.35, a + 0.92 + j * 0.93, z1 - 0.7, (70, 60, 50), A.VITRINE)
                T.R(a, z1 - 0.62, b, z1 - 0.08, (92, 80, 64), A.VITRINE)
            elif k % 2: A._etalage(T, a + 0.08, z + 0.1, a + 1.75, z1 - 0.1); A._vitre(T, a + 1.87, z + 0.08, b - 0.08, z1 - 0.55, (44, 42, 42), A.VITRINE); T.R(b - 0.86, z + 0.9, b - 0.82, z + 1.6, (190, 170, 120), T.PEINT)
            else: A._etalage(T, a + 0.08, z + 0.1, b - 0.08, z1 - 0.1)
        else:
            bois = ((34, 52, 48), (70, 44, 34))[k - 6]; T.R(a, z, b, z1, tuple(int(v * 0.8) for v in bois), T.PEINT)
            for s in (0, 1):
                xa, xb = (a + 0.05, m - 0.02) if not s else (m + 0.02, b - 0.05); T.R(xa, z, xb, z1, bois, T.PEINT)
                for za, zb in ((0.2, 0.95), (1.1, 2.3), (2.45, 3.25)):
                    T.R(xa + 0.14, z + za, xb - 0.14, z + zb, tuple(int(v * 0.6) for v in bois), T.PEINT); T.R(xa + 0.2, z + za + 0.06, xb - 0.2, z + zb - 0.06, tuple(min(255, int(v * 1.25)) for v in bois), T.PEINT)
            T.R(m + 0.08, z + 1.2, m + 0.13, z + 1.45, (196, 164, 92), T.PEINT)
        T.ombre(a, z1 - 0.45, b, z1, 0.75, 0.4); T.ombre(a, z, a + 0.2, z1 - 0.45, 0.6)
    T.appareil(0, Z_REFEND, AL, Z_REFEND + H_REFEND, TONS[2], 0.325, (0.8, 1.3), 0.04, 0.9)
    for j in range(4): T.R(0, Z_REFEND + j * 0.325, AL, Z_REFEND + j * 0.325 + 0.06, (92, 84, 70), T.PIERRE); T.R(0, Z_REFEND + j * 0.325 + 0.06, AL, Z_REFEND + j * 0.325 + 0.075, (226, 217, 198), T.PIERRE)


class Maisons(FC.Facades):
    def __init__(self, *a, **k): super().__init__(*a, **k); self.fronts = 0; self.second_ton = False

    def mats(self):
        # le second ton reste au catalogue des matières : le repli d'un lieu voisin (raccord.py) le lit
        self.soleil_b, q = (self.soleil, self.soleil_b); r = super().mats(); self.soleil_b = q; return r

    def atlas(self):
        if not self.fronts: return super().atlas()
        T = A.ToileOmbre(AL, AH, 1024, 2048, A.PIERRE_S, graine=11); A.rangee_nord(T); bande_maisons(T); A.bande_ardoise(T, A.Z_ARDOISE); A.bande_zinc(T, A.Z_ZINC)
        T.R(0, A.Z_FER, AL, AH, (188, 180, 164), T.PEINT); A._fer(T, 0, A.Z_FER + 0.02, AL, A.Z_FER + 0.97, 0.09); self.pieces(T)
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

    def front(self, x0, y0, x1, y1, nx, ny, maisons, toit, graine):
        """Rangée de maisons : [(s0, s1, corniche m, étages au-dessus du rez-de-chaussée, genre, ton)]. Genres : 'h' haussmannien (balcons
        filants), 'l' 1840 (persiennes, un balcon), 'r' 1900 (refends, larges baies), 'a' arcades, 't' palais toscan (bossages, cintres)."""
        self.fronts += 1; L = math.hypot(x1 - x0, y1 - y0); t = ((x1 - x0) / L, (y1 - y0) / L); O, M, P, F = self.O, self.M, self.P, self.F
        soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.02; M.soleil, M.ombre = (self.soleil if soleil else self.dos), self.ombre
        p = lambda s, pr, z: (x0 + t[0] * s + nx * pr, y0 + t[1] * s + ny * pr, z); N = (nx, ny, 0); G, D = (t[0], t[1], 0), (-t[0], -t[1], 0)
        noir = lambda s, z, pr=0.06: soleil and bool(O.a_l_ombre(*p(s, pr, z)))
        def face(pts, uv, pr, ombre=None):
            c = [sum(q[i] for q in pts) / len(pts) for i in (0, 1)]; m = M.ombre if soleil and (noir(*c) if ombre is None else ombre) else M.soleil
            m.face([p(s, pr, z) for s, z in pts], N, uv=[(u / AL, v / AH) for u, v in uv])
        def pan(sa, sb, z0, z1, v0, v1, ombre=False):
            """Pan de mur : un seul rectangle s'il est tout au soleil ou tout à l'ombre, taillé le long de l'ombre sinon."""
            if sb - sa < 0.02 or z1 - z0 < 0.02: return
            R = lambda o: face([(sa, z0), (sb, z0), (sb, z1), (sa, z1)], [(sa, v0), (sb, v0), (sb, v1), (sa, v1)], 0.0, o)
            if not soleil or ombre: return R(ombre)
            S, Z = np.meshgrid(np.linspace(sa + 0.05, sb - 0.05, max(2, int((sb - sa) / 1.5))), np.linspace(z0 + 0.05, z1 - 0.05, max(2, int((z1 - z0) / 0.8)))); o = O.a_l_ombre(x0 + t[0] * S + nx * 0.06, y0 + t[1] * S + ny * 0.06, Z)
            if o.all() or not o.any(): return R(bool(o.all()))
            a, b = p(sa, 0, 0), p(sb, 0, 0); M.mur(a[0], a[1], b[0], b[1], nx, ny, z1, u0=sa, z0=z0, v0=v0 / AH, v1=v1 / AH)
        def boite(m, sa, sb, z0, z1, pr, c, f='b'):
            """Saillie vue d'en bas : face, dessous (`b`), dessus (`h`), joues (`j`)."""
            if 'h' in f: m.plan([p(sa, 0, z1), p(sb, 0, z1), p(sb, pr, z1), p(sa, pr, z1)], c, (0, 0, 1))
            if 'b' in f: m.plan([p(sa, 0, z0), p(sb, 0, z0), p(sb, pr, z0), p(sa, pr, z0)], c, (0, 0, -1), 0.8)
            m.plan([p(sa, pr, z0), p(sb, pr, z0), p(sb, pr, z1), p(sa, pr, z1)], c, N)
            if 'j' in f:
                for s, v in ((sa, D), (sb, G)): m.plan([p(s, 0, z0), p(s, pr, z0), p(s, pr, z1), p(s, 0, z1)], c, v)
        def tableaux(m, a, b, z0, z1, rec, c):
            for s, v in ((a, G), (b, D)): m.plan([p(s, -rec, z0), p(s, 0, z0), p(s, 0, z1), p(s, -rec, z1)], c, v, 0.86)
            m.plan([p(a, -rec, z1), p(b, -rec, z1), p(b, 0, z1), p(a, 0, z1)], c, (0, 0, -1), 0.8)
        def cintre(sc, ray, zs, z0, z1, mur, fond, rec, c, n=8):
            """Baie en plein cintre : le mur au-dessus de l'arc jusqu'à z1, le fond renfoncé, l'intrados, l'archivolte."""
            C = [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)]; (va, vb), (ua, ub, wa, wb_) = mur, fond
            V = lambda z: va + (vb - va) * (z - z0) / (z1 - z0); U = lambda s, z: (ua + (ub - ua) * (s - sc + ray) / (2 * ray), wa + (wb_ - wa) * (z - z0) / (zs + ray - z0)); Q = [(C[0][0], z0)] + C + [(C[-1][0], z0)]
            for (a, za), (b, zb) in zip(C, C[1:]): face([(a, za), (b, zb), (b, z1), (a, z1)], [(a, V(za)), (b, V(zb)), (b, V(z1)), (a, V(z1))], 0.0)
            face(Q, [U(*q) for q in Q], -rec)
            for k, ((a, za), (b, zb)) in enumerate(zip(Q, Q[1:])):
                d = (t[0] * (zb - za), t[1] * (zb - za), a - b); P.plan([p(a, -rec, za), p(b, -rec, zb), p(b, 0.04, zb), p(a, 0.04, za)], c, d, 0.86)
                g = lambda s, z: (sc + (s - sc) * (1 + 0.2 / ray), z if z <= zs else zs + (z - zs) * (1 + 0.2 / ray)); P.plan([p(a, 0.04, za), p(b, 0.04, zb), p(g(b, zb)[0], 0.04, g(b, zb)[1]), p(g(a, za)[0], 0.04, g(a, za)[1])], c, N)
        def banne(a, b, zt, c, av=1.0):
            ze = zt - 0.36; d = tuple(int(v * 0.7) for v in c)
            F.plan([p(a, 0.05, zt), p(b, 0.05, zt), p(b, av, ze), p(a, av, ze)], c, (nx, ny, 2)); F.plan([p(a, 0.05, zt - 0.02), p(b, 0.05, zt - 0.02), p(b, av, ze - 0.02), p(a, av, ze - 0.02)], d, (-nx, -ny, -2))
            F.plan([p(a, av, ze - 0.2), p(b, av, ze - 0.2), p(b, av, ze), p(a, av, ze)], c, N, 0.9)
            for s, v in ((a, D), (b, G)): F.plan([p(s, 0.05, zt), p(s, av, ze), p(s, av, ze - 0.2)], c, v, 0.8)
        for im, (sa, sb, h, ne, genre, ton) in enumerate(maisons):
            r = np.random.RandomState(graine * 101 + im * 17 + 5); l = sb - sa; n = max(1, round(l / {'t': 2.95, 'r': 3.7, 'h': 3.25, 'l': 3.0, 'a': 3.4}[genre])); w = l / n; pc = tuple(min(255, v + 10) for v in TONS[ton]); pi = TONS[ton]
            v0 = Z_TON + ton * H_TON; mur = (v0 + 0.02, v0 + H_CLAIR); sombre = (v0 + 1.27, v0 + 1.48); refend = (Z_REFEND, Z_REFEND + H_REFEND * 0.98)
            rdc = {'t': 5.0, 'r': 4.4, 'h': 4.2, 'l': 3.9, 'a': 5.0}[genre] + 0.3 * r.rand(); poids = [{'t': 1.25, 'a': 1.15, 'r': 1.1}.get(genre, 0.82), 1.2, 1.06, 0.98, 0.92, 0.86, 0.82][:ne]
            Z = [rdc]; [Z.append(Z[-1] + (h - 0.55 - rdc) * q / sum(poids)) for q in poids]
            balcons = {'h': ((1, 4), (2, 4), (1, ne - 1))[r.randint(3)], 'r': (1, ne - 1), 'l': (1,), 'a': (0, ne - 1), 't': ()}[genre]; volets = genre == 'l' and w > 2.6; porte = r.randint(n) if genre != 't' else n // 2
            cadre = CADRES[r.randint(len(CADRES))]; toile = FC.TOILES[r.randint(len(FC.TOILES))] if r.rand() < 0.5 else None
            # --- rez-de-chaussée
            bas = refend if genre in 'rt' else mur; haut = rdc - 0.5
            pan(sa, sb, haut, rdc, *sombre, ombre=0 in balcons) if 0 in balcons else pan(sa, sb, haut, rdc, *mur)
            b, deb = 0, sa
            while b < n:
                k = 2 if genre in 'hlr' and b + 1 < n and porte not in (b, b + 1) and r.rand() < 0.45 else 1; a0, a1 = sa + b * w, sa + (b + k) * w; sc = (a0 + a1) / 2
                if b == porte: tuile, demi, z1 = 6 + im % 2, 1.15 if genre != 't' else 1.05, min(haut, 3.7)
                else: tuile, demi, z1 = (r.randint(5) if r.rand() < 0.85 else 5), k * w / 2 - 0.34, min(haut, 3.65)
                u = tuile * L_VITRINE + 0.02
                if genre in 'at':
                    ray = min(1.22, w / 2 - 0.36); pan(deb, sc - ray, 0, haut, *bas)
                    if b != porte: F.plan([p(sc - ray, -0.05, 0), p(sc + ray, -0.05, 0), p(sc + ray, -0.05, 0.4), p(sc - ray, -0.05, 0.4)], cadre, N, 0.8)
                    cintre(sc, ray, haut - ray - 0.25, 0.0, haut, bas, (u, u + L_VITRINE - 0.04, Z_VITRINE, Z_VITRINE + H_VITRINE), 0.36, pc); deb = sc + ray
                else:
                    pan(deb, sc - demi, 0, haut, *bas); pan(sc - demi, sc + demi, z1, haut, *bas); nb = max(1, round(2 * demi / 3.0)) if b != porte else 1; rec = 0.35 if b != porte else 0.26
                    for j in range(nb):
                        q0, q1 = sc - demi + 2 * demi * j / nb, sc - demi + 2 * demi * (j + 1) / nb; uj = ((tuile + j) % 5 if tuile < 5 else tuile) * L_VITRINE + 0.02
                        face([(q0, 0), (q1, 0), (q1, z1), (q0, z1)], [(uj, Z_VITRINE), (uj + L_VITRINE - 0.04, Z_VITRINE), (uj + L_VITRINE - 0.04, Z_VITRINE + H_VITRINE), (uj, Z_VITRINE + H_VITRINE)], -rec)
                    tableaux(F if b != porte else P, sc - demi, sc + demi, 0, z1, rec, cadre if b != porte else pc)
                    if b != porte:                                                 # devanture de bois : bandeau nu, montants et socle peints
                        boite(F, sc - demi - 0.16, sc + demi + 0.16, z1 - 0.62, z1 - 0.02, 0.05, cadre)
                        for s in (sc - demi, sc + demi): F.plan([p(s - 0.16, 0.03, 0), p(s + 0.02, 0.03, 0), p(s + 0.02, 0.03, z1 - 0.62), p(s - 0.16, 0.03, z1 - 0.62)] if s < sc else [p(s - 0.02, 0.03, 0), p(s + 0.16, 0.03, 0), p(s + 0.16, 0.03, z1 - 0.62), p(s - 0.02, 0.03, z1 - 0.62)], cadre, N, 0.9)
                        F.plan([p(sc - demi, -0.05, 0), p(sc + demi, -0.05, 0), p(sc + demi, -0.05, 0.4), p(sc - demi, -0.05, 0.4)], cadre, N, 0.8)
                        F.plan([p(sc - demi, -0.05, 0.4), p(sc + demi, -0.05, 0.4), p(sc + demi, -rec, 0.4), p(sc - demi, -rec, 0.4)], cadre, (0, 0, 1))
                        if toile and r.rand() < 0.22: banne(sc - demi - 0.1, sc + demi + 0.1, z1 - 0.05, toile, 0.75)
                    else: boite(P, sc - demi - 0.3, sc + demi + 0.3, z1 + 0.05, z1 + 0.3, 0.12, pc)
                    deb = sc + demi
                b += k
            pan(deb, sb, 0, haut, *bas)
            # --- étages
            for k in range(ne):
                z0, z1 = Z[k], Z[k + 1]; H = z1 - z0; filant = k in balcons; dessus = k + 1 in balcons or k == ne - 1; zt = z1 - 0.5; zb = z0 + (0.12 if filant or H > 3.5 else 0.32 if k else 0.5)
                zt = min(zt, zb + 2.75); demi = {'r': 0.82, 't': 0.62}.get(genre, 0.6) * (1 if k < 4 else 0.9); rond = genre == 't' and k < 2; tetes = sa
                boite(P, sa, sb, z0 - 0.1, z0 + 0.08, 0.1 if not filant else 0.62, pc, 'bj' if filant else 'b') if genre != 'l' or filant or k in (0, ne - 1) else None
                if filant:
                    for (a, pa), (c, pb), v in (((sa + 0.1, 0.58), (sb - 0.1, 0.58), N), ((sa + 0.1, 0.0), (sa + 0.1, 0.58), D), ((sb - 0.1, 0.58), (sb - 0.1, 0.0), G)):
                        q = [p(a, pa, z0 + 0.08), p(c, pb, z0 + 0.08), p(c, pb, z0 + 1.03), p(a, pa, z0 + 1.03)]; e = max(c - a, 0.58); m = M.ombre if noir((a + c) / 2, z0 + 0.6, 0.64) else M.soleil
                        m.face(q, v, uv=[(sa / AL, (A.Z_FER + 0.02) / AH), ((sa + e) / AL, (A.Z_FER + 0.02) / AH), ((sa + e) / AL, (A.Z_FER + 0.97) / AH), (sa / AL, (A.Z_FER + 0.97) / AH)])
                pan(sa, sb, zt if not rond else z1 - 0.3, z1, *(sombre if dessus else mur), ombre=dessus); e = z1 - 0.3 if rond else zt; V = lambda z: mur[0] + (mur[1] - mur[0]) * (z - z0) / H
                for b in range(n):
                    sc = sa + (b + 0.5) * w; a, c = sc - demi, sc + demi; pan(tetes, a, z0, e, V(z0), V(e)); tetes = c; pan(a, c, z0, zb, V(z0), V(zb)); tu = r.randint(16) * L_CROISEE + 0.01
                    zr = Z_CROISEE if filant or genre == 't' or zb - z0 > 0.4 else Z_GARDE; f = (tu, tu + L_CROISEE - 0.02, zr + 0.01, zr + H_CROISEE - 0.01)
                    if rond: cintre(sc, demi, zt - demi - 0.1, zb, e, (V(zb), V(e)), f, 0.32, pc, 5)
                    else:
                        face([(a, zb), (c, zb), (c, zt), (a, zt)], [(f[0], f[2]), (f[1], f[2]), (f[1], f[3]), (f[0], f[3])], -0.32); tableaux(P, a, c, zb, zt, 0.32, pc)
                        g, q = (0.16, 0.05) if k < 3 else (0.12, 0.04)
                        if volets and k:
                            for s in (a - 0.56, c + 0.04): face([(s, zb), (s + 0.52, zb), (s + 0.52, zt), (s, zt)], [(PERSIENNE * L_CROISEE + 0.02, zr + 0.02), (PERSIENNE * L_CROISEE + 0.66, zr + 0.02), (PERSIENNE * L_CROISEE + 0.66, zr + 1.98), (PERSIENNE * L_CROISEE + 0.02, zr + 1.98)], 0.05)
                        elif k < 4:
                            for s in (a - g, c): P.plan([p(s, q, zb), p(s + g, q, zb), p(s + g, q, zt), p(s, q, zt)], pc, N)
                            P.plan([p(a - g, q, zt), p(c + g, q, zt), p(c + g, q, zt + g), p(a - g, q, zt + g)], pc, N)
                    if not filant and k < 3: boite(P, a - 0.22, c + 0.22, zb - 0.14, zb, 0.16, pc)
                    if k == 1 and genre in 'hart': boite(P, a - 0.3, c + 0.3, zt + 0.2, zt + 0.36, 0.26, pc)
                pan(tetes, sb, z0, e, V(z0), V(e))
            # --- corniche, comble, lucarnes, pignons, souches
            zc = Z[-1]; large = 0.95 if genre == 't' else 0.6; pan(sa, sb, zc, h, *sombre, ombre=True); boite(P, sa, sb, h - 0.3, h, large, pc, 'bj')
            for j in range(int(l / 0.9)) if genre in 'tr' else (): boite(P, sa + 0.3 + j * 0.9, sa + 0.55 + j * 0.9, h - 0.55, h - 0.3, large * 0.7, pi, 'j')
            ardoise = genre != 't' and im % 4 != 3; rec, hc = (2.6, 1.1) if genre == 't' else (1.5 + 0.7 * r.rand(), 3.0 + 1.2 * r.rand()); f = h + hc; zu, hu = (A.Z_ARDOISE, A.H_ARDOISE) if ardoise else (A.Z_ZINC, A.H_ZINC)
            nl = 0 if genre == 't' else n; uu = lambda s: (s - sa) / w * A.TRAVEE if ardoise else s - sa; toits = M.soleil
            toits.face([p(sa, -0.2, h), p(sb, -0.2, h), p(sb, -rec, f), p(sa, -rec, f)], (nx * 0.87, ny * 0.87, 0.5), uv=[(uu(sa) / AL, zu / AH), (uu(sb) / AL, zu / AH), (uu(sb) / AL, (zu + hu) / AH), (uu(sa) / AL, (zu + hu) / AH)])
            self.soleil.face([p(sa, -rec, f), p(sb, -rec, f), p(sb, -toit, f + 0.5), p(sa, -toit, f + 0.5)], (0, 0, 1), uv=[(0, A.Z_ZINC / AH), (l / AL, A.Z_ZINC / AH), (l / AL, (A.Z_ZINC + A.H_ZINC) / AH), (0, (A.Z_ZINC + A.H_ZINC) / AH)])
            for b in range(nl):
                sc = sa + (b + 0.5) * w; q0, q1, zh = sc - 0.9, sc + 0.9, h + 0.1 + 2.6 * min(1.0, hc / 3.4); ur = (b % 6 + 0.5) * A.TRAVEE; fin = -(0.2 + (zh - 0.4 - h) * (rec - 0.2) / hc)
                face([(q0, h + 0.1), (q1, h + 0.1), (q1, zh), (q0, zh)], [(ur - 0.95, A.Z_ARDOISE + 0.1), (ur + 0.95, A.Z_ARDOISE + 0.1), (ur + 0.95, A.Z_ARDOISE + 2.84), (ur - 0.95, A.Z_ARDOISE + 2.84)], -0.24)
                for s, v in ((q0, D), (q1, G)): F.plan([p(s, -0.24, h + 0.1), p(s, -0.24, zh - 0.45), p(s, fin, zh - 0.45)], FC.ARDOISE, v, 0.9)
                F.plan([p(q0, -0.24, zh - 0.5), p(q1, -0.24, zh - 0.5), p(q1, fin, zh - 0.45), p(q0, fin, zh - 0.45)], FC.PLOMB, (0, 0, 1))
            for s, v in ((sa, D), (sb, G)): P.plan([p(s, 0, 15.0), p(s, 0, h), p(s, -rec, f + 0.25), p(s, -toit, f + 0.25), p(s, -toit, 15.0)], pi, v, 0.94)
            for s in (sa + 0.5, sb - 0.5):
                hs = f + 1.4 + 1.3 * r.rand(); ql = [p(s - 0.4, -rec - 0.3, 0), p(s + 0.4, -rec - 0.3, 0), p(s + 0.4, -rec - 3.0, 0), p(s - 0.4, -rec - 3.0, 0)]; teinte = FC.BRIQUE if r.rand() < 0.6 else pi
                for i, v in enumerate((N, G, (-nx, -ny, 0), D)): F.plan([(*ql[i][:2], f - 0.6), (*ql[(i + 1) % 4][:2], f - 0.6), (*ql[(i + 1) % 4][:2], hs), (*ql[i][:2], hs)], teinte, v)
                for j in range(2): c = p(s, -rec - 0.9 - j * 1.3, 0); F.prisme(c[0], c[1], 0.17, 0.13, hs, hs + 0.55, 3, (172, 124, 100))
