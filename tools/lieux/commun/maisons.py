"""Fronts de maisons distinctes (T384) : chaque maison est montée étage par étage de pièces de l'atlas (pierre de cinq tons, croisées,
vitrines) au lieu de répéter un dessin entier. Largeur, hauteur, étages, genre et ton viennent de la fiche (`style.fronts`). Croisées et
vitrines sont renfoncées de 0,3 à 0,42 m ; l'ombre des balcons et des corniches est une bande de mur à l'ombre.
Les pièces prennent la place de la rangée 'S' de l'atlas de la rue Royale : même mémoire, et les genres 'N' et 'P' restent lisibles."""
import math

import numpy as np

import facade_recente as FRC
import facade_relief as FR
import salete as SA
import facades as FC
import hotel_paiva as HP
import zones_royale_facades as A
from zones_outils import DOS, VERS_SOLEIL, Maille, ReliefRenvoi, trancher

AL, AH = A.AL, A.AH
Z_TON, H_TON, H_CLAIR = A.Z_SUD, 1.5, 1.22                                       # cinq tons de pierre : 1,5 m d'atlas pour un étage, le haut à l'ombre
Z_CROISEE, Z_GARDE, H_CROISEE, L_CROISEE = 31.5, 33.5, 2.0, 1.35                # croisées sans et avec garde-corps
Z_VITRINE, H_VITRINE, L_VITRINE = 35.5, 3.4, AL / 8                              # cinq vitrines, un café, une porte cochère, une porte d'immeuble
Z_REFEND, H_REFEND = 38.9, 1.3
Z_PIED = Z_TON + 2 * H_TON + 0.1                                                  # T1270 : avec `style.salete`, des refends au bas éclaboussé, sur le ton 2
VERRE_GARE = (0, 60, 170)                                                        # verre ancien : moins miroir que celui des croisées (rugosité, métal), le ciel n'y est pas bleu vif
VERRE_MODERNE = (0, 120, 70)                                                     # T623 : verre gris vert des immeubles modernes, à peine miroir : ni ciel bleu vif ni tache de soleil
Z_VERRE, C_VERRE = Z_TON + 3 * H_TON, AL / 44                                         # T622 : vitrage peint sur les tons 3 et 4, carreaux de gare de 52 cm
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


def fonds_coupes(m, retraits):
    """T682 : le mur de fond d'une rangée `m` (x0, y0, x1, y1, …, `Facades.fonds`), coupé là où un front n'a qu'un corps bas sur l'alignement
    (genre 'p', `Maisons.retraits`) : [(x0, y0, x1, y1, hauteur)]. Sans retrait sur la rangée : le mur d'un seul tenant, à sa hauteur ordinaire."""
    x0, y0, x1, y1 = m[:4]; L = math.hypot(x1 - x0, y1 - y0); H = FC.FOND_MUR[1]; S = []
    if L < 3: return [(x0, y0, x1, y1, H)]
    u = ((x1 - x0) / L, (y1 - y0) / L); pt = lambda t: (x0 + u[0] * t, y0 + u[1] * t)
    for a, b, h in retraits:
        sa, sb = sorted((q[0] - x0) * u[0] + (q[1] - y0) * u[1] for q in (a, b))
        if all(abs((q[0] - x0) * u[1] - (q[1] - y0) * u[0]) < 1.0 for q in (a, b)) and sb > 0 and sa < L: S.append((max(0.0, sa), min(L, sb), min(H, h - 0.1)))
    if not S: return [(x0, y0, x1, y1, H)]
    R = []; s = 0.0
    for sa, sb, h in sorted(S): R += [(s, sa, H), (sa, sb, h)]; s = sb
    # `fonds` rogne 0,6 m à chaque bout : les coupes intérieures sont rallongées d'autant, pour que les morceaux se touchent
    return [(*pt(a - 0.6 * (a > 0)), *pt(b + 0.6 * (b < L)), h) for a, b, h in R + [(s, L, H)] if b - a > 0.01]


class Maisons(FC.Facades):
    lucarnes = True                                                               # T873 : faux, ni premier rang de lucarnes ni garde-corps d'attique, rien au-dessus de l'égout au nu du mur (`t847-montmartre` mesure l'égout au plus haut du front)
    leger = False                                                                 # T623, `style.leger` : souches sans dos ni mitre
    verre = False                                                                 # T622, `style.verre_gare` : vitrages lus dans l'atlas (verre miroir), portes et pilastres du flanc de gare

    salete = False                                                                # T1270, `style.salete` : la saleté peinte dans l'atlas (salete.py)

    pied_nu = False                                                               # T1311, `style.pied_nu` : le mur entre et sous les vitrines (`mur_nu`) a aussi son premier rang éclaboussé

    propres = ()                                                                  # T739, `style.facades_propres` : les maisons du front en cours qu'une autre pièce dessine

    def __init__(self, *a, **k): super().__init__(*a, **k); self.fronts = 0; self.perces = 2; self.second_ton = self.souche_fine = False; self.pignons = []; self.balcons = ((1, 4),); self.civils = set(); self.genres = {}; self.vitrines, self.vides, self.coin = [], [], False; self.variantes = self.sobre = False; self.flancs = False; self.pied = 0.0; self.creux = 0.27; self.cadres = False; self.fin = None; self.recente = None; self.rdc_haut = None; self.hotel = False      # T616 : `rdc_haut`, entablement du rez-de-chaussée (m) quel que soit le genre, `style.rdc` ; T651 : clefs `variantes`, `rdc_sobre`, `recente` de la fiche

    def mats(self):
        # le second ton reste au catalogue des matières : le repli d'un lieu voisin (raccord.py) le lit
        self.soleil_b, q = (self.soleil, self.soleil_b); r = super().mats(); self.soleil_b = q; return r

    def atlas(self):
        T = A.ToileOmbre(AL, AH, 1024, 2048, A.PIERRE_S, graine=11); FR.rangee_nord(T); bande_maisons(T) if self.fronts else A.rangee_sud(T, A.Z_SUD); FR.ardoises(T, A.Z_ARDOISE, A.H_ARDOISE); A.bande_zinc(T, A.Z_ZINC); FR.garde_corps(T, A.Z_FER); self.pieces(T)
        return T.rendre()

    def pieces(self, T):
        """Pièces de plus d'un lieu, peintes sur les tons qu'il n'emploie pas (facade_gare.py). T622, `verre` : sur les tons 3 et 4, le vitrage des arcades
        de gare (petits carreaux de verre miroir, un ton par carreau, la pierre d'en face en bas, le ciel en haut) et celui des immeubles modernes
        (travées de 1,7 m, gris vert d'après photo, plus sombre au rez-de-chaussée ; T623 : masque `VERRE_MODERNE`, à peine miroir). Le masque de verre y fait jouer le reflet du ciel de la place. T628 : celles d'un hôtel particulier, s'il y en a un (genre 'p')."""
        if self.hotel: HP.peindre(T)
        if not self.verre: return
        r = np.random.RandomState(622); z0 = Z_VERRE; zm = Z_VERRE + 1.95
        for i in range(44):
            for j in range(10):
                v = r.randint(-9, 10); c = ((124, 116, 98) if not (i % 4 == 1 and j) else (46, 52, 50)) if j < 3 else tuple(int(a + (b - a) * (j - 3) / 6) for a, b in ((40, 104), (48, 120), (46, 114)))
                T.R(i * C_VERRE, z0 + j * 0.19, (i + 1) * C_VERRE, z0 + (j + 1) * 0.19, tuple(q + v for q in c), VERRE_GARE)
        for i in range(45): T.R(i * C_VERRE - 0.015, z0, i * C_VERRE + 0.03, z0 + 1.9, (36, 42, 40), T.MAT)
        for j in range(11): T.R(0, z0 + j * 0.19 - 0.008, AL, z0 + j * 0.19 + 0.016, (36, 42, 40), T.MAT)
        for i in range(14):
            v = r.randint(-8, 9); xa, xb = i * 1.7, min(AL, (i + 1) * 1.7)
            for j in range(21):
                t = j / 20; c = tuple(int(a + (b - a) * t * 2) for a, b in ((62, 80), (72, 94), (68, 90))) if t < 0.5 else tuple(int(a + (b - a) * (t - 0.5) * 2) for a, b in ((104, 138), (124, 158), (118, 150)))
                T.R(xa, zm + j * 0.05, xb, zm + (j + 1) * 0.05, tuple(q + v for q in c), VERRE_MODERNE)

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
        v = self.genres.get(graine)                                               # T620 : `style.genres`, un genre (et une corniche) imposés à une rangée
        if v:
            L = math.hypot(x1 - x0, y1 - y0); M = maisons or FC.maisons_tirees(L, graine)
            return self.front(x0, y0, x1, y1, nx, ny, [(a, b, v[1] or h, max(1, round(((v[1] or h) - A.RDC) / A.ETAGE)), v[0], 0) for a, b, h, d in M], toit, graine, coupes, True)
        plat = genre != 'N' or relief != 2 or math.dist((x0, y0), (x1, y1)) < 7 and not self.coin; R = [int(m[3]) == 3 for m in maisons or ()]
        if any(R) and (genre != 'N' or relief < 1 or plat and not all(R)): maisons = [(*m[:3], graine % 3) if v else m for m, v in zip(maisons, R)]; R = []      # T651 : un immeuble récent caché, ou mêlé à la pierre sur un front à plat, reste en pierre
        if plat and not any(R): return super().rangee(x0, y0, x1, y1, nx, ny, genre, math.ceil(relief), graine, coupes, maisons, toit)
        L = math.hypot(x1 - x0, y1 - y0); M = maisons or FC.maisons_tirees(L, graine)
        self.front(x0, y0, x1, y1, nx, ny, [(a, b, h, max(1, round((h - A.RDC) / A.ETAGE)), 'e' if int(d) == 3 else 'c' if graine in self.civils else 'hlr'[int(d)], int(d)) for a, b, h, d in M], toit, graine, coupes, True)

    def refends(self, x0, y0, x1, y1, nx, ny):
        """T570 : (s0, s1, z0, z1) -> un mur de pierre à refends de l'atlas sur ce front, sans la façade percée de `front` ; T1323 : avec `pied_nu`, son premier rang est éclaboussé."""
        L = math.dist((x0, y0), (x1, y1)); t = ((x1 - x0) / L, (y1 - y0) / L); M = self.soleil if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > DOS else self.dos; q = lambda s, z: (x0 + t[0] * s, y0 + t[1] * s, z)
        def mur(a, b, z0, z1):
            n = max(1, round((z1 - z0) / 2.1))
            for k in range(n): u, v = (z0 + (z1 - z0) * i / n for i in (k, k + 1)); M.face([q(a, u), q(b, u), q(b, v), q(a, v)], (nx, ny, 0), uv=[(s / A.AL, ((Z_PIED if self.pied_nu and u == 0 else Z_REFEND) + e) / A.AH) for s, e in ((a % 9, 0.01), (a % 9 + b - a, 0.01), (a % 9 + b - a, 1.29), (a % 9, 1.29))])
        return mur

    def poser_rez_plat(self, m, p, N, G, sa, sb, n, graine, relief):
        """B961 (`rdc_sobre` "retours") : le rez-de-chaussée d'une maison restée à plat (retour sur une rue de côté, pan coupé), comme `rdc_sobre`
        sur les fronts qu'on longe : croisées de l'atlas dans les refends, une porte d'immeuble ; renfoncées de 27 cm si `relief` est 2, posées sur le mur sinon."""
        P, H, L, D = self.P, FC.H_PLAT, sb - sa, (-G[0], -G[1], 0); w = L / n; creux = relief >= 2; pc = FC.PIERRE_C
        def face(a, b, z0, z1, pr, u0, u1, v0, v1): m.face([p(a, pr, z0), p(b, pr, z0), p(b, pr, z1), p(a, pr, z1)], N, uv=[(u / AL, v / AH) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
        rang = lambda z: Z_PIED if self.salete and z == 0 else Z_REFEND               # T1291 : le premier rang éclaboussé, comme `pile` de `front`
        def mur(a, b, z0, z1):
            k = max(1, math.ceil((b - a) / 9.0)); q = max(1, round((z1 - z0) / 1.25)); e = (z1 - z0) / q
            if b - a > 0.02 and z1 - z0 > 0.02: [face(u, u + (b - a) / k, z0 + e * j, z0 + e * (j + 1), 0.0, u % 11, u % 11 + (b - a) / k, rang(z0 + j) + 0.01, rang(z0 + j) + min(1.29, e)) for u in (a + (b - a) * i / k for i in range(k)) for j in range(q)]
        def baie(u, v, z0, z1, u0, u1, v0, v1):
            face(u, v, z0, z1, -self.creux if creux else 0.03, u0, u1, v0, v1)
            if not creux: return
            for s, d, k in ((u, G, 0.6), (v, D, 0.95)): P.plan([p(s, -self.creux, z0), p(s, 0, z0), p(s, 0, z1), p(s, -self.creux, z1)], pc, d, k)
            P.plan([p(u, -self.creux, z1), p(v, -self.creux, z1), p(v, 0, z1), p(u, 0, z1)], pc, (0, 0, -1), 0.5)
        porte = graine * 5 % n if L > 7 else -1; deb = sa
        if not creux: mur(sa, sb, 0.0, H)
        for b in range(n):
            sc = sa + (b + 0.5) * w; oui = b == porte; dl = min(1.05 if oui else 0.58, w / 2 - 0.25)
            if dl < 0.4: continue
            u, v, z0, z1 = sc - dl, sc + dl, 0.0 if oui else 1.12, 3.2 if oui else 3.12
            if creux: mur(deb, u, 0.0, H); mur(u, v, 0.0, z0); mur(u, v, z1, H); deb = v
            if oui: q = (6 + graine % 2) * L_VITRINE; baie(u, v, z0, z1, q + 0.02, q + L_VITRINE - 0.02, Z_VITRINE, Z_VITRINE + H_VITRINE - 0.02); continue
            q = (b * 5 + graine) % 17 * L_CROISEE; baie(u, v, z0, z1, q + 0.02, q + L_CROISEE - 0.02, Z_CROISEE + 0.01, Z_CROISEE + 1.99)
            P.plan([p(u - 0.1, 0.12, z0 - 0.14), p(v + 0.1, 0.12, z0 - 0.14), p(v + 0.1, 0.12, z0), p(u - 0.1, 0.12, z0)], pc, N)
            if not self.cadres: P.plan([p(u - 0.1, 0, z0), p(v + 0.1, 0, z0), p(v + 0.1, 0.12, z0), p(u - 0.1, 0.12, z0)], pc, (0, 0, 1))
        if creux: mur(deb, sb, 0.0, H)

    def plate(self, x0, y0, x1, y1, nx, ny, h, ton, graine, coupes):
        """T530 : le côté d'un grand magasin qu'on ne longe pas : le dessin de l'atlas à plat, sa corniche et son comble."""
        self.second_ton, t = False, self.second_ton; tenu, self.comble = self.comble, (2.0, 3.3); FC.Facades.rangee(self, x0, y0, x1, y1, nx, ny, 'N', 1 if math.dist((x0, y0), (x1, y1)) > 7 else 0, graine, coupes, [(0.0, math.dist((x0, y0), (x1, y1)), h, ton)]); self.second_ton, self.comble = t, tenu

    def front(self, x0, y0, x1, y1, nx, ny, maisons, toit, graine, coupes=(0, 0), fixe=False):
        """Rangée de maisons : [(s0, s1, corniche m, étages au-dessus du rez-de-chaussée, genre, ton)]. Genres : 'h' haussmannien (balcons
        filants, frontons), 'l' 1840 (persiennes, un balcon), 'r' 1900 (refends, larges baies), 'a' haussmannien à arcades, 't' refends et arcades,
        'c' (T455) immeuble public : ni boutique ni arcade, des croisées dans les refends et une seule porte ; 'm' (T530) grand magasin : rien sous
        6,1 m (devantures.py), des étages d'un seul panneau, balcons en plus.
        T451 : chaque étage lit celui d'un des trois immeubles sculptés de l'atlas (facade_relief.py) ; ceux du bas, jusqu'au deuxième, ont
        leurs baies percées, leurs consoles, appuis et corniches en vraie géométrie, ceux du haut sont un seul panneau, balcons en plus.
        `coupes` : comme `rangee` ; `fixe` : garder le dessin du ton donné. Rend le dessin (0-2) de chaque maison."""
        self.fronts += 1; L = math.hypot(x1 - x0, y1 - y0); t = ((x1 - x0) / L, (y1 - y0) / L); O, M, P, F = self.O, self.M, self.P, self.F
        soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > DOS; M.soleil, M.ombre = (self.soleil if soleil else self.dos), self.ombre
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
            n0 = m.n()
            if 'h' in f: m.plan([p(sa, 0, z1), p(sb, 0, z1), p(sb, pr, z1), p(sa, pr, z1)], c, (0, 0, 1), k)
            if 'b' in f: m.plan([p(sa, 0, z0), p(sb, 0, z0), p(sb, pr, z0), p(sa, pr, z0)], c, (0, 0, -1), 0.72 * k)
            if 'x' not in f: m.plan([p(sa, pr, z0), p(sb, pr, z0), p(sb, pr, z1), p(sa, pr, z1)], c, N, k)
            if 'j' in f:
                for s, v, q in ((sa, D, 1.0), (sb, G, 0.72)): m.plan([p(s, 0, z0), p(s, pr, z0), p(s, pr, z1), p(s, 0, z1)], c, v, q * k)
            if self.salete and m is not F: SA.saillie(m, n0, z0 == 0)
        def tableaux(m, a, b, z0, z1, rec, c, av=0.0):
            n0 = m.n()
            for s, v, k in ((a, G, 0.6), (b, D, 0.95)): m.plan([p(s, -rec, z0), p(s, av, z0), p(s, av, z1), p(s, -rec, z1)], c, v, k)
            m.plan([p(a, -rec, z1), p(b, -rec, z1), p(b, av, z1), p(a, av, z1)], c, (0, 0, -1), 0.5)
            if self.salete and m is not F: SA.saillie(m, n0)
        def console(sc, z0, z1, l, av, c):
            """Console galbée sous une dalle : tête, talon en biseau, joues (la console peinte derrière porte le galbe)."""
            h = z1 - z0; n0 = P.n(); Q = [(0.0, z0), (av, z0 + h * 0.66), (av, z1)]; a, b = sc - l / 2, sc + l / 2
            for i, ((q0, u), (q1, v)) in enumerate(zip(Q, Q[1:])): P.plan([p(a, q0, u), p(b, q0, u), p(b, q1, v), p(a, q1, v)], c, (nx, ny, -0.3), (0.74, 1.04)[i])
            for s, v, k in ((a, D, 0.95), (b, G, 0.62)): P.plan([p(s, *q) for q in Q] + [p(s, 0.0, z1)], c, v, k)
            if self.salete: SA.saillie(P, n0)
        def cintre(sc, ray, zs, z0, z1, V, fond, rec, c, n=7):
            """Baie en plein cintre : le mur au-dessus de l'arc jusqu'à z1 (refends), le fond renfoncé, l'intrados, l'archivolte, la clef."""
            n0 = P.n(); C = [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)]; ua, ub, wa, wb = fond or (0.0, 0.0, 0.0, 0.0)
            U = lambda s, z: (ua + (ub - ua) * (s - sc + ray) / (2 * ray), wa + (wb - wa) * (z - z0) / (zs + ray - z0)); Q = [(C[0][0], z0)] + C + [(C[-1][0], z0)]
            for (a, za), (b, zb) in zip(C, C[1:]): face([(a, za), (b, zb), (b, z1), (a, z1)], [(a, V(za)), (b, V(zb)), (b, V(z1)), (a, V(z1))], 0.0)
            fond and face(Q, [U(*q) for q in Q], -rec); g = lambda s, z: (sc + (s - sc) * (1 + 0.24 / ray), z if z <= zs else zs + (z - zs) * (1 + 0.24 / ray))
            for (a, za), (b, zb) in zip(Q, Q[1:]):
                d = (t[0] * (zb - za), t[1] * (zb - za), a - b); k = 0.62 + 0.32 * (a > sc); P.plan([p(a, -rec, za), p(b, -rec, zb), p(b, 0.07, zb), p(a, 0.07, za)], c, d, k); (u, zu), (w_, zw) = g(a, za), g(b, zb)
                P.plan([p(a, 0.07, za), p(b, 0.07, zb), p(w_, 0.07, zw), p(u, 0.07, zu)], c, N)
            if self.salete: SA.saillie(P, n0)
            console(sc, zs + ray - 0.05, zs + ray + 0.42, 0.26, 0.24, c)
        def banne(a, b, zt, c, av=1.0):
            ze = zt - 0.36; d = tuple(int(v * 0.7) for v in c)
            F.plan([p(a, 0.05, zt), p(b, 0.05, zt), p(b, av, ze), p(a, av, ze)], c, (nx, ny, 2)); F.plan([p(a, 0.05, zt - 0.02), p(b, 0.05, zt - 0.02), p(b, av, ze - 0.02), p(a, av, ze - 0.02)], d, (-nx, -ny, -2))
            F.plan([p(a, av, ze - 0.2), p(b, av, ze - 0.2), p(b, av, ze), p(a, av, ze)], c, N, 0.9)
            for s, v in ((a, D), (b, G)): F.plan([p(s, 0.05, zt), p(s, av, ze), p(s, av, ze - 0.2)], c, v, 0.8)
        def devanture(q0, q1, z1, k, bouts=(True, True)):
            """Une devanture de la bande des vitrines, en applique de 10 cm : bandeau, soubassement et montants devant, glace 32 cm derrière le mur (à 20, la caméra collée au mur sous un store voyait un peu plus de façade : `t425`)."""
            u0 = k * L_VITRINE + 0.01; fx, fz = (q1 - q0) / (L_VITRINE - 0.02), z1 / H_VITRINE; m, so, ba = FR.MONTANT * fx, FR.SOCLE_V * fz, FR.BANDEAU_V * fz; av, rec = 0.1, 0.32; c = tuple(int(v) for v in FR.BOIS_V[k % 6])
            f = lambda a, b, za, zb, pr: face([(a, za), (b, za), (b, zb), (a, zb)], [(u0 + (a - q0) / fx, Z_VITRINE + za / fz), (u0 + (b - q0) / fx, Z_VITRINE + za / fz), (u0 + (b - q0) / fx, Z_VITRINE + zb / fz), (u0 + (a - q0) / fx, Z_VITRINE + zb / fz)], pr)
            f(q0, q1, ba, z1, av); f(q0, q1, 0, so, av); f(q0, q0 + m, so, ba, av); f(q1 - m, q1, so, ba, av); f(q0 + m, q1 - m, so, ba, -rec)
            tableaux(F, q0 + m, q1 - m, so, ba, rec, c, av); F.plan([p(q0 + m, -rec, so), p(q1 - m, -rec, so), p(q1 - m, av, so), p(q0 + m, av, so)], c, (0, 0, 1))
            if self.flancs:                                                        # T934 : ses deux bouts, du mur à l'applique ; ouverts de 10 cm, on voyait le ciel derrière le montant
                for s, v, q in [((q0, D, 1.0), (q1, G, 0.72))[i] for i in (0, 1) if bouts[i]]: F.plan([p(s, -0.03, 0), p(s, av, 0), p(s, av, z1), p(s, -0.03, z1)], c, v, q)
        avant = -1; dessins = []; tenus = P.o, F.o; hauts = []
        if fixe: P.o = F.o = None
        for im, (sa, sb, h, ne, genre, ton) in enumerate(maisons):
            if genre == 'e':                                                       # T651 : immeuble récent, vitré (facade_recente.py)
                FRC.dessiner(F, p, N, G, sa, sb, h, toit, graine * 101 + im * 17 + 5, self.recente, [self.pignon(p(s, 0, 0), p(s, -toit, 0)) for s in (sa, sb)]); dessins.append(0); avant = -1
                if any(v[0] < sb - 0.3 and v[1] > sa + 0.3 for v in self.vitrines): hauts.append((sa, sb, 3.9))
                continue
            # T628, genre 'p' : hôtel particulier dont la façade entière est une pièce de l'atlas (hotel_paiva.py)
            if genre == 'p':
                # T682 : l'étage est en retrait ; le mur de fond de la rangée s'arrête ici au corps bas (`fonds_coupes`)
                self.retraits = getattr(self, 'retraits', []) + [(p(sa, 0, 0)[:2], p(sb, 0, 0)[:2], HP.H_RDC * h / HP.H_REF)]
                self.hotel = True; dessins.append(0); hauts.append((sa, sb, HP.H_RDC)); HP.monter(face, P, p, N, G, D, sa, sb, h, toit); continue
            r = np.random.RandomState(graine * 101 + im * 17 + 5); l = sb - sa; ordre = {'h': (0, 2, 1), 'a': (0, 1, 2), 'l': (1, 0, 2), 'r': (2, 0, 1), 't': (2, 0, 1), 'c': (0, 2, 1), 'm': (0, 2, 1), 'g': (0, 2, 1), 'v': (0, 2, 1)}[genre]; d = int(ton) if fixe else next(q for q in ordre if q != avant); avant = d; dessins.append(d)
            if im in self.propres: continue
            if self.verre and genre == 'g': d = avant = dessins[-1] = 1                     # T622 : la pierre ravalée, celle de la gare du lieu voisin
            var = (im + graine) % 4 if self.variantes else 0                      # T651 : variante du haut de la maison (persiennes, attique, haut comble), jamais celle de sa voisine
            ux, nb, bay = A.DESSINS[d]; n = max(1, round(l / bay)); w = l / n; ech = w / bay; wf, fen = FR.FEN[d]; demi = wf * ech; arcs = genre in 'at' or (genre != 'c' and fixe and not self.sobre and d == 0 and (im + graine) % 3 == 0); pi, pc = FR.TONS[d], tuple(min(255, v + 9) for v in FR.TONS[d])
            if genre == 'v':
                # T620 : immeuble moderne : rez sombre à piles claires, bandeaux blancs et vitrages en long, montants fins, toit plat
                e = (h - 4.4) / max(1, ne); blanc, verre, sombre = (226, 228, 222), (126, 160, 164), (62, 72, 76)
                def vitre(a, b_, z0, z1, v0, v1):
                    """T622 : un vitrage lu dans l'atlas, par tranches de cinq travées."""
                    for q in np.arange(a, b_ - 0.01, 8.5): w_ = min(b_, q + 8.5); u = (int(q / 8.5) % 2) * 8.5 + 0.02; face([(q, z0), (w_, z0), (w_, z1), (q, z1)], [(u, Z_VERRE + v0), (u + w_ - q, Z_VERRE + v0), (u + w_ - q, Z_VERRE + v1), (u, Z_VERRE + v1)], 0.0, False)
                # T660 : le rez vitré s'ouvre aux commerces de la fiche (`vitrines`), qui prennent toute sa hauteur sous le bandeau
                pr = sorted((max(sa, u), min(sb, w_)) for u, w_, *_ in self.vitrines if u < sb - 0.3 and w_ > sa + 0.3); libres = [q for q in zip([sa] + [q[1] for q in pr], [q[0] for q in pr] + [sb]) if q[1] - q[0] > 0.3]
                if pr: hauts.append((sa, sb, 4.0))
                if not libres: boite(F, sa, sb, 4.0, 4.4, 0.35, blanc, 'bj')
                for j, (qa, qb) in enumerate(libres):
                    vitre(qa, qb, 0.35, 4.0, 1.97, 2.98) if self.verre else F.plan([p(qa, 0, 0), p(qb, 0, 0), p(qb, 0, 4.0), p(qa, 0, 4.0)], sombre, N)
                    if j == 0: boite(F, sa, sb, 4.0, 4.4, 0.35, blanc, 'bj')
                    boite(F, qa, qb, 0, 0.35, 0.06, (120, 122, 118), 'h'); boite(F, qa, qb, 3.05, 3.17, 0.05, (168, 170, 164), 'bh')
                    for s in np.linspace(qa, qb - 0.07, max(2, round((qb - qa) / 1.7) + 1)): F.plan([p(s, 0.04, 0.35), p(s + 0.07, 0.04, 0.35), p(s + 0.07, 0.04, 4.0), p(s, 0.04, 4.0)], (168, 170, 164), N, 0.9)
                    for s in np.linspace(qa, qb - 0.3, max(2, round((qb - qa) / 3.4) + 1)): boite(F, s, s + 0.3, 0, 4.0, 0.1, (168, 170, 164), 'j')
                for k in range(max(1, ne)):
                    z = 4.4 + k * e; vitre(sa, sb, z, z + e - 1.0, 2.5, 2.98) if self.verre else F.plan([p(sa, 0, z), p(sb, 0, z), p(sb, 0, z + e - 1.0), p(sa, 0, z + e - 1.0)], verre, N, 1.0 - 0.07 * (k % 2)); boite(F, sa, sb, z + e - 1.0, z + e, 0.14, blanc, 'bhj')
                for s in np.linspace(sa, sb - 0.09, max(2, round(l / 1.7) + 1)): F.plan([p(s, 0.05, 4.4), p(s + 0.09, 0.05, 4.4), p(s + 0.09, 0.05, h - 1.0), p(s, 0.05, h - 1.0)], blanc, N, 0.92)
                self.soleil.face([p(sa, 0, h), p(sb, 0, h), p(sb, -toit, h), p(sa, -toit, h)], (0, 0, 1), uv=[(0, A.Z_ZINC / AH), (l / AL, A.Z_ZINC / AH), (l / AL, (A.Z_ZINC + A.H_ZINC) / AH), (0, (A.Z_ZINC + A.H_ZINC) / AH)])
                for s, v in ((sa, D), (sb, G)):
                    if h > 9.5 and self.pignon(p(s, 0, 0), p(s, -toit, 0)): F.plan([p(s, 0, 9.0), p(s, -toit, 9.0), p(s, -toit, h), p(s, 0, h)], blanc, v, 0.86)
                continue
            U = lambda s, g: ux + (s - sa) / ech - g * nb * bay; groupes = [(g, sa + g * nb * w, min(sb, sa + (g + 1) * nb * w)) for g in range((n + nb - 1) // nb)]
            def bande(z0, z1, va, vb):
                """Bande horizontale de toute la maison, lue dans son dessin, de `va` à `vb` mètres."""
                for g, a, b in groupes: pan(a, b, z0, z1, U(a, g) + 0.005, U(b, g) - 0.005, va, vb)
            # l'étage de l'atlas que lit chaque étage : le noble en deuxième, l'attique en dernier, un étage courant répété s'il en faut sept
            lus = {1: [1], 2: [0, 5], 3: [0, 1, 5], 4: [0, 1, 2, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 3, 4, 5]}[max(1, min(7, ne))]; ne = len(lus)
            rdc = 8.6 if genre == 'g' else 6.1 if genre == 'm' else 4.3 + (0.0, 0.4, 0.15, 0.6)[var] if fixe else (self.rdc_haut or {'t': 5.0, 'r': 4.4, 'h': 4.3, 'l': 4.0, 'a': 5.0}[genre]) + 0.3 * r.rand(); haut_ = h - 0.95 - rdc; bas = 0 if genre == 'm' else min(self.perces, ne); q = min(1.16, 1.0 + 0.05 * bas) if ne > 3 else 1.0; e = haut_ / (bas * q + ne - bas) if ne > bas else haut_ / bas
            Z = [rdc]; [Z.append(Z[-1] + e * (q if k < bas and ne > bas else 1.0)) for k in range(ne)]; porte = r.randint(n); toile = FC.TOILES[r.randint(len(FC.TOILES))] if r.rand() < 0.6 else None; bois = r.randint(6)
            # --- rez-de-chaussée : refends, devantures ou arcades, entablement
            haut = rdc - 0.72
            if genre != 'm': bande(haut, rdc, 3.56, A.RDC); boite(P, sa, sb, rdc - 0.2, rdc, 0.12, pc, 'bj')
            socles = []                                                            # T785 (`cadres_rdc`) : un soubassement continu sous les croisées, coupé aux portes
            rang = lambda z: Z_PIED if self.salete and z == 0 else Z_REFEND           # T1270 : le premier rang du mur est éclaboussé ; T1291 : sous les croisées, les baies et les arcades aussi
            def pile(a, b):
                if b - a < 0.02: return
                for za in np.arange(0, haut, 1.3): zb = min(haut, za + 1.3); zr = rang(za); pan(a, b, za, zb, a % 11, a % 11 + b - a, zr + 0.01, zr + (zb - za) - 0.01)
                if not self.cadres: boite(P, a, b, 0, 0.5, 0.06, tuple(int(v * 0.88) for v in pi), 'h')
                elif socles and a - socles[-1][1] < 1.17: socles[-1][1] = b
                else: socles.append([a, b])
            creux_p = 0.42 if self.cadres else 0.24; relief_bas = lambda: P if self.fin is None or P is not self.P else self.fin      # T785 : `fin`, un maillage à courte portée pour les reliefs qu'on ne lit que de près
            def cadre(u, v, zb, zt):
                """T785 (`style.cadres_rdc`) : l'encadrement de pierre d'une croisée, d'un dessin par maison : bandeau et larmier, clef, ou crossettes."""
                if not self.cadres: return
                k = (im + graine) % 3; e_ = 0.3 if k == 2 else 0.17; z = zt + 0.2; R = relief_bas(); Q = lambda a, b, c, d: R.plan([p(a, 0.07, c), p(b, 0.07, c), p(b, 0.07, d), p(a, 0.07, d)], pc, N, 1.06)
                Q(u - 0.17, u, zb, zt); Q(v, v + 0.17, zb, zt); Q(u - e_, v + e_, zt, z)
                if k == 0: boite(R, u - 0.27, v + 0.27, z, z + 0.12, 0.2, pc, 'b')
                if k == 1: boite(R, u + 0.46, v - 0.46, zt - 0.05, z + 0.12, 0.15, pc, 'b')
            def bureau(deb, sc, dl):
                """T651 (`rdc_sobre`) : baie de bureaux : glace sombre sur allège, cadre de métal gris, ni bandeau ni enseigne."""
                u, v = sc - dl, sc + dl; zb, zt = 0.75, haut - 0.45; pile(deb, u)
                for za, zc in ((0.0, zb), (zt, haut)): pan(u, v, za, zc, u % 11, u % 11 + v - u, rang(za) + 0.01, rang(za) + min(1.29, zc - za))
                F.plan([p(u, -self.creux, zb), p(v, -self.creux, zb), p(v, -self.creux, zt), p(u, -self.creux, zt)], (52, 58, 66), N, 0.9 + 0.1 * (int(sc * 7) % 3)); tableaux(P, u, v, zb, zt, self.creux, pc)
                for a_, b_, c_, d_ in ((sc - 0.03, sc + 0.03, zb, zt), (u, v, zt - 0.62, zt - 0.56), (u, u + 0.05, zb, zt), (v - 0.05, v, zb, zt), (u, v, zb, zb + 0.06)): F.plan([p(a_, -0.24, c_), p(b_, -0.24, c_), p(b_, -0.24, d_), p(a_, -0.24, d_)], (120, 124, 128), N)
                return v
            def croisee_rdc(deb, sc, q):
                """T651 (`rdc_sobre`) : une croisée de l'atlas dans les refends, sur son appui."""
                u, v = sc - 0.58, sc + 0.58; q *= L_CROISEE; pile(deb, u)
                for za, zc in ((0.0, 1.2), (3.2, haut)): pan(u, v, za, zc, u % 11, u % 11 + v - u, rang(za) + 0.01, rang(za) + min(1.29, zc - za))
                face([(u, 1.2), (v, 1.2), (v, 3.2), (u, 3.2)], [(q + 0.02, Z_CROISEE + 0.01), (q + L_CROISEE - 0.02, Z_CROISEE + 0.01), (q + L_CROISEE - 0.02, Z_CROISEE + 1.99), (q + 0.02, Z_CROISEE + 1.99)], -self.creux); tableaux(P, u, v, 1.2, 3.2, self.creux, pc, 0.07 if self.cadres else 0.0); cadre(u, v, 1.2, 3.2); boite(relief_bas(), u - 0.1, v + 0.1, 1.06, 1.2, 0.12, pc, 'h' if self.cadres else 'bj')
                return v
            b, deb = (n, sb) if genre == 'm' else (0, sa); prises = [v for v in self.vitrines if v[0] < sb - 0.3 and v[1] > sa + 0.3]
            if prises: v = getattr(self, 'loin', None); tenu, P, F, M.soleil, M.ombre = (P, F, M.soleil, M.ombre), ReliefRenvoi(None), ReliefRenvoi(None), *((v['soleil' if soleil else 'dos'], v['ombre']) if v else (Maille(M.soleil.attrs, M.soleil.fixes), Maille(M.soleil.attrs, M.soleil.fixes)))      # T553 : le rez-de-chaussée d'avant est tiré au sort, donc les étages ne changent pas, mais pas dessiné ; T557 : un lieu à gare le garde pour la vue lointaine de son parent (`loin`)
            def entre(u, v, bois):
                """T553 : entre deux boutiques de la fiche, la porte de l'immeuble s'il y a la place, une devanture ordinaire au-delà, sinon le mur."""
                l = v - u; sc = u + min(l / 2, 1.5); dp, zp = 0.95, min(3.4, haut - 0.36)
                if l < 2.4: return pile(u, v)
                pile(u, sc - dp); pan(sc - dp, sc + dp, zp, haut, 0.0, 2 * dp, Z_REFEND + 0.9, Z_REFEND + 1.28); q = (6 + (im + graine) % 2) * L_VITRINE; boite(P, sc - 1.15, sc + 1.15, 0, 0.17, 0.14, (176, 170, 158), 'h')
                face([(sc - dp, 0), (sc + dp, 0), (sc + dp, zp), (sc - dp, zp)], [(q + 0.02, Z_VITRINE), (q + L_VITRINE - 0.02, Z_VITRINE), (q + L_VITRINE - 0.02, Z_VITRINE + H_VITRINE - 0.02), (q + 0.02, Z_VITRINE + H_VITRINE - 0.02)], -creux_p); tableaux(P, sc - dp, sc + dp, 0, zp, creux_p, pc, 0.1); boite(P, sc - dp - 0.32, sc + dp + 0.32, zp + 0.2, zp + 0.32, 0.34, pc, 'bj')
                u = sc + dp; k = int((v - u - 0.5) / 3.0); w_ = (v - u) / k - 0.5 if k else 0.0
                for j in range(k) if self.sobre else (): a = u + 0.5 * (j + 1) + w_ * j; pile(croisee_rdc(a - 0.5, a + w_ / 2, (j * 5 + im) % 17) if self.cadres or (im + graine) % 3 != 1 else bureau(a - 0.5, a + w_ / 2, w_ / 2 - 0.2), a + w_)      # T651 : ni librairie ni bazar là où le relevé n'a pas de commerce
                for j in range(0 if self.sobre else k): a = u + 0.5 * (j + 1) + w_ * j; pile(a - 0.5, a); devanture(a, a + w_, min(3.7, haut - 0.08), bois); pan(a, a + w_, min(3.7, haut - 0.08), haut, 0.0, w_, Z_REFEND + 0.9, Z_REFEND + 1.28)
                if not k: pile(u, v)
            if genre == 'g':
                # T620 : flanc de gare : hautes arcades vitrées (menuiseries de métal sombre) sur deux niveaux, allège de pierre, aucune boutique
                na = max(1, n // 2); wa_ = l / na; ray = min(2.1, wa_ / 2 - 0.6); zs = haut - ray - 0.6; za = 1.15; fer, glace = ((44, 52, 48) if self.verre else (104, 110, 102)), (50, 58, 58)
                if self.verre: boite(P, sa, sb, rdc, rdc + 0.22, 0.3, pc, 'bhj'); boite(P, sa, sb, haut - 0.08, haut + 0.1, 0.1, pc, 'bj')      # T622 : corniche et bandeau de l'étage des arcades
                for j in range(na):
                    sc = sa + (j + 0.5) * wa_; pile(deb, sc - ray); dq = ray / 2 if self.verre and j % 3 == 1 else 0.0      # T622 : une porte dans une arcade sur trois, l'allège s'y ouvre
                    for a_, b_ in ((sc - ray, sc - dq), (sc + dq, sc + ray)) if dq else ((sc - ray, sc + ray),): pan(a_, b_, 0, za, a_ % 9, a_ % 9 + b_ - a_, rang(0) + 0.01, rang(0) + za); P.plan([p(a_, -0.4, za), p(b_, -0.4, za), p(b_, 0, za), p(a_, 0, za)], pc, (0, 0, 1))
                    cintre(sc, ray, zs, za, haut, lambda z: Z_REFEND + 0.01 + max(0.0, z - zs) * 1.28 / (haut - zs), None, 0.4, pc, n=9)
                    arc = [(sc - ray, za)] + [(sc - math.cos(math.pi * i / 9) * ray, zs + math.sin(math.pi * i / 9) * ray) for i in range(10)] + [(sc + ray, za)]
                    if self.verre:
                        top = zs + ray; k0 = (j % 5) * 8 * C_VERRE; zl = za + (top - za) * 0.3; vert = (38, 58, 48)
                        face(arc, [(k0 + (s - sc + ray) * 4 * C_VERRE / ray, Z_VERRE + 0.02 + (z - za) / (top - za) * 1.86) for s, z in arc], -0.4, False)
                        if j: boite(P, sc - wa_ / 2 - 0.36, sc - wa_ / 2 + 0.36, 0.5, haut - 0.34, 0.14, pc, 'j'); boite(P, sc - wa_ / 2 - 0.46, sc - wa_ / 2 + 0.46, haut - 0.34, haut - 0.08, 0.2, pc, 'bj')
                        if dq:
                            for s, v, k in ((sc - dq, G, 0.6), (sc + dq, D, 0.9)): P.plan([p(s, -0.4, 0), p(s, 0, 0), p(s, 0, za), p(s, -0.4, za)], pc, v, k)
                            F.plan([p(sc - dq, -0.33, 0.02), p(sc + dq, -0.33, 0.02), p(sc + dq, -0.33, zl), p(sc - dq, -0.33, zl)], vert, N)
                            for e_ in (-1, 1):
                                for zc, zd in ((0.3, 1.05), (1.25, zl - 0.25)): a_, b_ = sorted((sc + e_ * 0.12, sc + e_ * (dq - 0.12))); F.plan([p(a_, -0.31, zc), p(b_, -0.31, zc), p(b_, -0.31, zd), p(a_, -0.31, zd)], tuple(int(q * 0.7) for q in vert), N)
                            F.plan([p(sc - 0.02, -0.3, 0.02), p(sc + 0.02, -0.3, 0.02), p(sc + 0.02, -0.3, zl), p(sc - 0.02, -0.3, zl)], (20, 30, 26), N); boite(P, sc - dq - 0.1, sc + dq + 0.1, 0, 0.12, 0.2, (150, 146, 136), 'h')
                    else: F.plan([p(s, -0.4, z) for s, z in arc], glace, N)
                    for s in (sc - ray * 0.5, sc, sc + ray * 0.5): zt = zs + math.sqrt(ray * ray - (s - sc) ** 2); F.plan([p(s - 0.06, -0.36, za), p(s + 0.06, -0.36, za), p(s + 0.06, -0.36, zt), p(s - 0.06, -0.36, zt)], fer, N)
                    for z in ([za + (zs + ray - za) * f for f in (0.3, 0.6)] if self.verre else [*np.arange(za + 1.25, zs - 0.6, 1.25), zs]): F.plan([p(sc - ray, -0.36, z - 0.06), p(sc + ray, -0.36, z - 0.06), p(sc + ray, -0.36, z + 0.06), p(sc - ray, -0.36, z + 0.06)], fer, N)
                    deb = sc + ray
                b = n
            while b < n:
                k = 2 if not arcs and genre != 'c' and not self.sobre and b + 1 < n and porte not in (b, b + 1) and r.rand() < 0.5 else 1; a0, a1 = sa + b * w, sa + (b + k) * w; sc = (a0 + a1) / 2; bois = (bois + r.randint(1, 4)) % 6 if r.rand() < 0.45 else bois
                if b == porte: boite(P, sc - 1.15, sc + 1.15, 0, 0.17, 0.14, (176, 170, 158), 'h')   # marche de pierre : à 1,2 m du bord de l'aire, un vantail en creux ne suffit pas à expliquer l'arrêt
                if arcs:
                    ray = min(1.2, w / 2 - 0.34); zs = haut - ray - 0.34; pile(deb, sc - ray); tu = (6 + (im + graine) % 2) if b == porte else bois; u = tu * L_VITRINE; e_ = (0.02, 0.02, 0.0, 3.4) if b == porte else (0.26, 0.26, 0.42, 2.72)
                    cintre(sc, ray, zs, 0.0 if b == porte else 0.45, haut, lambda z: Z_REFEND + 0.01 + max(0.0, z - zs) * 1.28 / (haut - zs), (u + e_[0], u + L_VITRINE - e_[1], Z_VITRINE + e_[2], Z_VITRINE + e_[3]), 0.3, pc)
                    if b != porte: c = FR.BOIS_V[bois]; F.plan([p(sc - ray, -0.05, 0), p(sc + ray, -0.05, 0), p(sc + ray, -0.05, 0.45), p(sc - ray, -0.05, 0.45)], c, N, 0.9); F.plan([p(sc - ray, -0.3, 0.45), p(sc + ray, -0.3, 0.45), p(sc + ray, -0.05, 0.45), p(sc - ray, -0.05, 0.45)], c, (0, 0, 1))
                    deb = sc + ray
                elif b == porte:
                    dp = min(1.3 if self.cadres else 1.12, w / 2 - 0.3); zp = haut - 0.36; pile(deb, sc - dp); bande_u = a0 % 11; pan(sc - dp, sc + dp, zp, haut, bande_u, bande_u + 2 * dp, Z_REFEND + 0.9, Z_REFEND + 1.28); u = (6 + (im + graine) % 2) * L_VITRINE
                    face([(sc - dp, 0), (sc + dp, 0), (sc + dp, zp), (sc - dp, zp)], [(u + 0.02, Z_VITRINE), (u + L_VITRINE - 0.02, Z_VITRINE), (u + L_VITRINE - 0.02, Z_VITRINE + H_VITRINE - 0.02), (u + 0.02, Z_VITRINE + H_VITRINE - 0.02)], -creux_p); tableaux(P, sc - dp, sc + dp, 0, zp, creux_p, pc, 0.1)
                    for s, v in ((sc - dp - 0.2, sc - dp), (sc + dp, sc + dp + 0.2)): boite(relief_bas(), s, v, 0, zp, 0.1, pc, 'j')
                    boite(relief_bas(), sc - dp - 0.2, sc + dp + 0.2, zp, zp + 0.2, 0.12, pc, ''); boite(P, sc - dp - 0.32, sc + dp + 0.32, zp + 0.2, zp + 0.32, 0.34, pc, 'bj'); console(sc, zp - 0.06, zp + 0.24, 0.24, 0.26, pc); deb = sc + dp
                elif self.sobre and not self.cadres and genre != 'c' and (im + graine) % 3 == 1: deb = bureau(deb, sc, w / 2 - 0.45)
                elif genre == 'c' or self.sobre:
                    u, v = sc - 0.58, sc + 0.58; pile(deb, u); q = (b * 5 + im) % 17 * L_CROISEE; deb = v
                    for za, zb in ((0.0, 1.2), (3.2, haut)): pan(u, v, za, zb, u % 11, u % 11 + v - u, rang(za) + 0.01, rang(za) + min(1.29, zb - za))
                    face([(u, 1.2), (v, 1.2), (v, 3.2), (u, 3.2)], [(q + 0.02, Z_CROISEE + 0.01), (q + L_CROISEE - 0.02, Z_CROISEE + 0.01), (q + L_CROISEE - 0.02, Z_CROISEE + 1.99), (q + 0.02, Z_CROISEE + 1.99)], -self.creux); tableaux(P, u, v, 1.2, 3.2, self.creux, pc, 0.07 if self.cadres else 0.0); cadre(u, v, 1.2, 3.2); boite(relief_bas(), u - 0.1, v + 0.1, 1.06, 1.2, 0.12, pc, 'h' if self.cadres else 'bj')
                else:
                    ds = k * w / 2 - 0.3; pile(deb, sc - ds); z1 = haut - 0.08; nm = max(1, round(2 * ds / 3.3)); [devanture(sc - ds + 2 * ds * j / nm, sc - ds + 2 * ds * (j + 1) / nm, z1, bois, (j == 0, j == nm - 1)) for j in range(nm)]; boite(F, sc - ds - 0.05, sc + ds + 0.05, z1 - 0.03, z1 + 0.09, 0.2, FR.BOIS_V[bois], 'bj')
                    if toile and r.rand() < 0.3: banne(sc - ds + 0.1, sc + ds - 0.1, z1 - 0.05, toile, 0.9)
                    deb = sc + ds
                b += k
            pile(deb, sb)
            if prises:
                P, F, M.soleil, M.ombre = tenu; hauts.append((sa, sb, haut)); e = sa; socles.clear()
                for u, v in [(max(sa, u), min(sb, v)) for u, v, _ in prises] + [(sb, sb)]: entre(e, u, bois); e = v
            for a, b in socles: boite(relief_bas(), a, b, 0, 0.5, 0.06, tuple(int(v * 0.88) for v in pi), 'h')
            # --- étages percés, jusqu'au deuxième
            lu = lambda k, dz: A.RDC + lus[k] * A.ETAGE + dz; filants = [k for k in range(ne) if lus[k] in FR.BALCON[d] and Z[k] >= self.pied][:1 if var == 1 else None]
            for k in range(bas):
                if Z[k] < self.pied: q = math.ceil((Z[k + 1] - Z[k]) / 1.28); v = (Z[k + 1] - Z[k]) / q; [pan(sa, sb, Z[k] + v * i, Z[k] + v * (i + 1), 0.0, sb - sa, Z_REFEND + 0.01, Z_REFEND + 0.01 + v) for i in range(q)]; continue      # T990 : derrière un toit bas
                z0, z1 = Z[k], Z[k + 1]; kz = (z1 - z0) / A.ETAGE; a_, e_ = fen[lus[k]]; zb, zt = z0 + a_ * kz, z0 + e_ * kz; bande(z0, zb, lu(k, 0), lu(k, a_)); bande(zt, z1, lu(k, e_), lu(k, A.ETAGE)); V0, V1 = lu(k, a_), lu(k, e_)
                for g, a, b in groupes:
                    m = round((b - a) / w); bords = [a] + [q for j in range(m) for q in (a + (j + 0.5) * w - demi, a + (j + 0.5) * w + demi)] + [b]
                    for u, v in zip(bords[::2], bords[1::2]): pan(u, v, zb, zt, U(u, g), U(v, g), V0, V1)
                    for j in range(m):
                        sc = a + (j + 0.5) * w; u, v = sc - demi, sc + demi; face([(u, zb), (v, zb), (v, zt), (u, zt)], [(U(u, g), V0), (U(v, g), V0), (U(v, g), V1), (U(u, g), V1)], -self.creux); tableaux(P, u, v, zb, zt, self.creux, pc)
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
                z0 = Z[k]; av = 0.72 if k < 3 else 0.6; boite(P, sa, sb, z0 - 0.1, z0 + 0.07, av, pc, 'bj'); boite(relief_bas(), sa + 0.1, sb - 0.1, z0 - 0.24, z0 - 0.1, av - 0.2, pi, 'bj', 0.86); zf, lf = A.Z_FER + 0.01, 0.98
                for g, a, b in groupes: u, v = max(a, sa + 0.08), min(b, sb - 0.08); face([(u, z0 + 0.07), (v, z0 + 0.07), (v, z0 + 1.05), (u, z0 + 1.05)], [(U(u, g), zf), (U(v, g), zf), (U(v, g), zf + lf), (U(u, g), zf + lf)], av - 0.05)
                for s, v in ((sa + 0.08, D), (sb - 0.08, G)): face([(s, 0.0, z0 + 0.07), (s, av - 0.05, z0 + 0.07), (s, av - 0.05, z0 + 1.05), (s, 0.0, z0 + 1.05)], [(ux, zf), (ux + 0.66, zf), (ux + 0.66, zf + lf), (ux, zf + lf)], 0.0, n=v)
            if var == 1:                                                           # T651 (`variantes`) : persiennes repliées de part et d'autre de chaque croisée, blanches ou grises ; un seul balcon filant
                cv = ((238, 236, 230), (138, 146, 156))[(im + graine) // 4 % 2]
                for k in range(ne):
                    kz = (Z[k + 1] - Z[k]) / A.ETAGE; a_, e_ = fen[lus[k]]
                    for j in range(n) if k < 2 or not self.cadres else ():
                        for s in (-1, 1): sc = sa + (j + 0.5) * w + s * demi; F.plan([p(sc, 0.05, Z[k] + a_ * kz), p(sc + s * 0.38 * ech, 0.05, Z[k] + a_ * kz), p(sc + s * 0.38 * ech, 0.05, Z[k] + e_ * kz), p(sc, 0.05, Z[k] + e_ * kz)], cv, N, 0.97 if s < 0 else 0.88)
            # --- corniche à modillons, comble, lucarnes, pignons, souches
            zc = Z[-1]; bande(zc, h - 0.36, FR.Z_CORNICHE, FR.Z_CORNICHE + 0.62); large = 0.85 if genre == 't' else 0.62
            for g, a, b in groupes: face([(a, h - 0.36), (b, h - 0.36), (b, h), (a, h)], [(U(a, g), FR.Z_CORNICHE + 0.62), (U(b, g), FR.Z_CORNICHE + 0.62), (U(b, g), FR.Z_CORNICHE + 1.06), (U(a, g), FR.Z_CORNICHE + 1.06)], large)
            boite(P, sa, sb, h - 0.36, h, large, pc, 'bjx')
            c0, c1 = coupes[0] if im == 0 else 0, coupes[1] if im == len(maisons) - 1 else 0
            ardoise = genre != 't' and d != 1; rec, hc = self.comble if fixe else (2.6, 1.1) if genre == 't' else (1.5 + 0.7 * r.rand(), 3.0 + 1.2 * r.rand()); tv = 0 if c0 or c1 else var; rec, hc = (1.5, 2.9) if tv == 2 else (rec + 0.8, hc + 1.4) if tv == 3 else (rec, hc); f = h + hc; zu, hu = (A.Z_ARDOISE, A.H_ARDOISE) if ardoise else (A.Z_ZINC, A.H_ZINC)
            uu = lambda s: (s - sa) / w * A.TRAVEE if ardoise else s - sa; toits = M.soleil; ta, tb = sa + c0 * rec, sb - c1 * rec
            if tv != 2: toits.face([p(sa, -0.2, h), p(sb, -0.2, h), p(tb, -rec, f), p(ta, -rec, f)], (nx * 0.87, ny * 0.87, 0.5), uv=[(uu(sa) / AL, zu / AH), (uu(sb) / AL, zu / AH), (uu(tb) / AL, (zu + hu) / AH), (uu(ta) / AL, (zu + hu) / AH)])
            self.soleil.face([p(ta, -rec, f), p(tb, -rec, f), p(tb, -toit, f + 0.5 * (not fixe)), p(ta, -toit, f + 0.5 * (not fixe))], (0, 0, 1), uv=[(0, A.Z_ZINC / AH), (l / AL, A.Z_ZINC / AH), (l / AL, (A.Z_ZINC + A.H_ZINC) / AH), (0, (A.Z_ZINC + A.H_ZINC) / AH)])
            for b in range(n if genre != 't' and tv != 2 and self.lucarnes else 0):
                sc = sa + (b + 0.5) * w; q0, q1, zh = sc - 0.9, sc + 0.9, h + 0.1 + 2.6 * min(1.0, hc / 3.4); ur = (b % 6 + 0.5) * A.TRAVEE; fin = -(0.2 + (zh - 0.4 - h) * (rec - 0.2) / hc)
                if q0 < sa + c0 * rec or q1 > sb - c1 * rec: continue
                face([(q0, h + 0.1), (q1, h + 0.1), (q1, zh - 0.35), (sc, zh), (q0, zh - 0.35)], [(ur - 0.95, A.Z_ARDOISE + 0.1), (ur + 0.95, A.Z_ARDOISE + 0.1), (ur + 0.95, A.Z_ARDOISE + 2.47), (ur, A.Z_ARDOISE + 2.84), (ur - 0.95, A.Z_ARDOISE + 2.47)], -0.24)
                for s, v in ((q0, D), (q1, G)): F.plan([p(s, -0.24, h + 0.1), p(s, -0.24, zh - 0.45), p(s, fin, zh - 0.45)], FC.ARDOISE, v, 0.9)
            if tv == 2:                                                            # T651 (`variantes`) : dernier étage en retrait derrière un garde-corps, toit plat
                F.plan([p(sa, 0.3, h + 0.02), p(sb, 0.3, h + 0.02), p(sb, -rec, h + 0.02), p(sa, -rec, h + 0.02)], FC.PLOMB, (0, 0, 1)); P.plan([p(sa, -rec, h), p(sb, -rec, h), p(sb, -rec, f), p(sa, -rec, f)], pi, N)
                P.plan([p(sa, -rec + 0.14, f - 0.2), p(sb, -rec + 0.14, f - 0.2), p(sb, -rec + 0.14, f), p(sa, -rec + 0.14, f)], pc, N); P.plan([p(sa, -rec, f - 0.2), p(sb, -rec, f - 0.2), p(sb, -rec + 0.14, f - 0.2), p(sa, -rec + 0.14, f - 0.2)], pc, (0, 0, -1), 0.72)
                for s, v in ((sa, D), (sb, G)): P.plan([p(s, -rec, h), p(s, -toit, h), p(s, -toit, f), p(s, -rec, f)], pi, v, 0.9)
                for b in range(n): sc = sa + (b + 0.5) * w; q = (b * 5 + im) % 17 * L_CROISEE; face([(sc - 0.58, h + 0.35), (sc + 0.58, h + 0.35), (sc + 0.58, h + 2.35), (sc - 0.58, h + 2.35)], [(q + 0.02, Z_CROISEE + 0.01), (q + L_CROISEE - 0.02, Z_CROISEE + 0.01), (q + L_CROISEE - 0.02, Z_CROISEE + 1.99), (q + 0.02, Z_CROISEE + 1.99)], -rec + 0.02)
                for g, a, b in groupes if self.lucarnes else (): u, v = max(a, sa + 0.08), min(b, sb - 0.08); face([(u, h + 0.03), (v, h + 0.03), (v, h + 1.0), (u, h + 1.0)], [(U(u, g), A.Z_FER + 0.01), (U(v, g), A.Z_FER + 0.01), (U(v, g), A.Z_FER + 0.99), (U(u, g), A.Z_FER + 0.99)], large - 0.1)
            if tv == 3:                                                            # T651 (`variantes`) : haut comble à deux rangs de lucarnes, le second en zinc
                for b in range(n):
                    sc = sa + (b + 0.5) * w; za = h + 0.35 + 2.6 * min(1.0, hc / 3.4); zb = min(f - 0.25, za + 0.95); pa, pb = (-(0.2 + (z - h) * (rec - 0.2) / hc) for z in (za, zb))
                    if zb - za < 0.5 or sc - 0.5 < ta or sc + 0.5 > tb: continue
                    F.plan([p(sc - 0.42, pa, za), p(sc + 0.42, pa, za), p(sc + 0.42, pa, zb), p(sc - 0.42, pa, zb)], FC.PLOMB, N); F.plan([p(sc - 0.27, pa + 0.02, za + 0.14), p(sc + 0.27, pa + 0.02, za + 0.14), p(sc + 0.27, pa + 0.02, zb - 0.14), p(sc - 0.27, pa + 0.02, zb - 0.14)], (46, 52, 60), N)
                    F.plan([p(sc - 0.42, pa, zb), p(sc + 0.42, pa, zb), p(sc + 0.42, pb, zb), p(sc - 0.42, pb, zb)], FC.PLOMB, (0, 0, 1))
                    for s, v in ((sc - 0.42, D), (sc + 0.42, G)): F.plan([p(s, pa, za), p(s, pa, zb), p(s, pb, zb)], FC.PLOMB, v, 0.85)
            for s, v, c in ((sa, D, c0), (sb, G, c1)):
                if not c and self.pignon(p(s, 0, 0), p(s, -toit, 0)): P.plan([p(s, 0, 12.0), p(s, 0, h), p(s, -rec, f + 0.25), p(s, -toit, f + 0.25), p(s, -toit, 12.0)], pi, v, 0.94)
                if any(math.dist(p(s, 0, 0)[:2], q[:2]) < 1.5 for q in self.pignons):       # T789 : un pignon nu en vue d'un jardin porte les fenêtres de sa façade (`style.pignons`), du sol à la corniche
                    ux, _, bay = A.DESSINS[d]; k = 0.04 if s > (sa + sb) / 2 else -0.04; u = (ux + max(1, round(toit / bay)) * bay) / AL; o = [p(s + k, a, z) for a, z in ((0, 0), (-toit, 0), (-toit, h), (0, h))]
                    (M.soleil if v[0] * VERS_SOLEIL[0] + v[1] * VERS_SOLEIL[1] > FC.DOS else M.dos).face(o, v, uv=[(ux / AL, A.Z_NORD / AH), (u, A.Z_NORD / AH), (u, (A.Z_NORD + h) / AH), (ux / AL, (A.Z_NORD + h) / AH)])
            for s in (sa + 0.5 + c0 * rec, sb - 0.5 - c1 * rec):
                hs = f + 1.4 + 1.3 * r.rand(); ql = [p(s - 0.4, -rec - 0.3, 0), p(s + 0.4, -rec - 0.3, 0), p(s + 0.4, -rec - 3.0, 0), p(s - 0.4, -rec - 3.0, 0)]; teinte = FC.BRIQUE if r.rand() < 0.6 else pi
                for i, v in enumerate((N, G, (-nx, -ny, 0), D)):
                    if self.leger and i == 2: continue                               # T623, `style.leger` : pas de dos de souche (jamais vu de la rue) ni de mitre
                    F.plan([(*ql[i][:2], f - 0.6), (*ql[(i + 1) % 4][:2], f - 0.6), (*ql[(i + 1) % 4][:2], hs), (*ql[i][:2], hs)], teinte, v)
                if not self.leger: c = p(s, -rec - 1.1, 0); F.prisme(c[0], c[1], 0.2, 0.15, hs, hs + 0.6, 3, (172, 124, 100))
        self.vides = [(u, v, min(h for a, b, h in hauts if a < v - 0.3 and b > u + 0.3), cle) for u, v, cle in self.vitrines]      # T553 : une boutique à cheval sur deux maisons s'arrête sous l'entablement le plus bas, le mur de chacune monte au-dessus
        for u, v, h, _ in self.vides: [pan(max(a, u), min(b, v), h, k, 0.0, min(b, v) - max(a, u), Z_REFEND + 0.01, Z_REFEND + 0.01 + min(1.28, k - h)) for a, b, k in hauts if a < v - 0.3 and b > u + 0.3 and k - h > 0.03]
        self.mur_nu = lambda a, b, z0, z1, bas=Z_PIED if self.pied_nu else Z_REFEND: [pan(a, b, z, min(z1, z + 1.3), a % 9, a % 9 + b - a, (bas if z == 0 else Z_REFEND) + 0.01, (bas if z == 0 else Z_REFEND) - 0.01 + min(1.3, z1 - z)) for z in np.arange(z0, z1 - 0.02, 1.3)]      # T1296 : `bas`, le rang du premier rang posé au sol (`Z_PIED`)
        P.o, F.o = tenus; return dessins
