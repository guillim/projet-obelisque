"""T823, étape 5, `style.horizon_sud` : la Seine vue de la place du Louvre, en fond seulement. Quai et parapet côté place, eau, rive gauche, pointe de l'île et Pont Neuf,
aux lignes mêmes d'`arts` et de `pontneuf` (leurs fiches, mètres du jeu) et dans leurs matières : la pierre `t111-quai` et l'eau `z-seine` (deux appels), le reste versé dans des
maillages que le lieu a déjà (façades de l'atlas, volumes). Ne se dessine que ce qui regarde la place : ni solide, ni sol praticable, ni face tournée vers l'aval ou le sud.
Posé après `rendre` : `chez_voisin` ôterait tout ce qui est debout chez les deux voisins. Au raccord, ôter la clef : `pontneuf` et `arts` dessinent la même rive."""
import math

import facades as FC
import fleuve as FL
import pont_pierre as PP
import zones_outils as ZO
from fleuve import ARDOISE, EAU, HAUT, HOULE, MOUILLE, PALE, PIERRE, QUAI, SOMBRE, decale, hasard, melange, teinte
from repere import oreilles
from zones_outils import Maille, ReliefRenvoi

# d'ouest en est
PARAPET = [[900, -186], [1062, -166.8], [1262, -144.1], [1288, -136.8], [1324, -131], [1365, -116.8], [1411.3, -102.8], [1442, -97], [1459, -89.4], [1490, -81],
           [1496.4, -79.2], [1544.4, -66.4], [1554.5, -63.6], [1594, -56.5], [1667.7, -43.5], [1689.2, -39.6], [1727.9, -33.5], [1732.3, -38.4]]
GAUCHE = [[900, -318], [1062, -309], [1220, -293], [1290, -292], [1339, -275.7], [1368, -264.4], [1436, -255.6], [1490, -248.5],
          [1513.9, -247.2], [1534.3, -251.8], [1571.7, -262.2], [1620.1, -275.6], [1679.1, -291.8], [1703.8, -298.8], [1734, -305]]
BERGE = [[900, -306], [1062, -296], [1178.8, -291], [1273.5, -279], [1362.8, -255.6], [1451.7, -244.7], [1490, -238], [1547.2, -248.4], [1615.2, -263.8], [1664.7, -274.6], [1720, -289]]
SEINE = [(900, 1284.8, -186, -141, -318, -291), (1284.8, 1490, -141, -81, -293, -248), (1490, 1720, -83, -34, -247, -304), (1720, 1900, -46, -14, -310, -380)]
# maisons : [ligne, égout bas, égout haut, comble], la façade à gauche du sens
MAISONS = [([[900, -373], [1062, -360], [1151, -349], [1319, -329]], 16.5, 21, 4.5), ([[1337.5, -326], [1357, -317], [1378, -322]], 18.5, 20.5, 4.5), ([[1522, -288], [1600, -306], [1712, -335]], 15, 20.5, 4.5), ([[1745, -338], [1845, -382]], 17, 22, 4.5)]
DAUPHINE = [([[1759.8, -196.7], [1760.2, -186]], 14.2, 14.2, 5.4), ([[1758.9, -215.4], [1759.4, -204.7]], 14.5, 14.5, 5.4), ([[1763.8, -218.1], [1758.9, -215.4]], 14.5, 14.5, 5.4), ([[1760.2, -186], [1774.5, -182.1]], 14.2, 14.2, 5.4),
            ([[1774.5, -182.1], [1804.6, -174.3]], 16.2, 18, 4.6), ([[1810.7, -172.7], [1873.9, -156.4]], 15.2, 19.4, 4.6), ([[1892, -146], [2090, -92]], 18, 23, 4.5)]
NORD = [([[1727, -6], [1673.5, -13.4]], 20, 22, 4.5), ([[1960, 16], [1766, 0]], 19, 24, 4.5)]
# la terrasse du terre-plein, le mur vers l'aval, et le jardin bas au ras de l'eau
TERRE_PLEIN = [[1725.7, -220.2], [1704.1, -219], [1704.9, -203.4], [1701, -203.3], [1701.3, -198], [1705.2, -198.2], [1705.9, -182.7], [1729.8, -183.9]]
POINTE = [[1728, -177.8], [1638.9, -183.9], [1578.1, -188], [1575.4, -190.2], [1577.8, -192.6], [1609.5, -199.9], [1687.6, -217.9], [1728, -226.5]]
JARDIN = [[1690.2, -184.3], [1690.1, -201.5], [1687.8, -212.4], [1644.6, -205], [1603.5, -195.3], [1604.3, -189.9], [1646.1, -187.1]]
HORLOGE = [[1763.8, -173.2], [1838.7, -154.2], [1880, -143.1], [2100, -85]]
GRAND = dict(axe=[[1741, -178.2], [1746.9, -38]], large=23, debut=[-6.1, 12.3], fin=[136.3, 138.4], piles=[[11.9, 16.2], [33.2, 37.2], [55.4, 59.2], [79.1, 82.9], [102, 105.8], [125.1, 127.9]], demi_lune=[3.4, 2.8], pile=2.2, bec=5.0)
PETIT = dict(axe=[[1732.5, -304.4], [1736.9, -225]], large=22.6, debut=[8.7, 0.7], fin=[75.9, 70], piles=[[13.9, 10.8], [33, 28.7], [52.5, 47.7], [70.5, 65.4]], demi_lune=[3.3, 2.8], pile=2.1, bec=5, culee=1)
INSTITUT = dict(centre=[1444.5, -314.5], rayon=9.3, pied=0, tambour=25, haut=43)
ENROBE, DALLE, HERBE, SABLE, PAVE = (130, 124, 114), (178, 172, 160), (104, 128, 66), (198, 184, 154), (172, 162, 142)
ATLAS, METRES = 2048.0, 22.9
TRAVEES = (0.0, 0.4, 0.7)


class Horizon(FL.Fleuve):
    """Un `Fleuve` sans terre à lui : ses outils (pierre, eau, masses) et le tracé d'un fond."""
    aire = []
    # les sculptures du Pont Neuf et la Cité (`Fleuve.__init__`, non appelé ici) : aucune à l'horizon
    SC = cite = None

    def __init__(self, lieu):
        self.rl, self.O = lieu.rl, ZO.Ombres(); self.B, self.l = self, lambda p: lieu.rl.lieu(*p); self.eau, self.verre = (Maille({'position': 3, 'normal': 3, 'uv': 2}) for _ in range(2)); self.cadre = lieu.p.cadre
        self.Q, self.V = ReliefRenvoi(self.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4), ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4)
        mur = lieu.FA.soleil; self.murs = {k: Maille(mur.attrs, mur.fixes) for k in ('-murs', '-murs-dos')}

    def ombre_poly(self, *a): pass

    # ------------------------------------------------------------ outils
    def debout(self, M, a, b, z0, z1, c, n=1, k=0.0):
        """Mur de a à b (repère du lieu), le dehors à droite du sens, par pans d'un ton à peine changeant."""
        N = (b[1] - a[1], a[0] - b[0], 0)
        for i in range(n):
            p, q = melange(a, b, i / n), melange(a, b, (i + 1) / n); M.plan([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], teinte(c, 1 - k + 2 * k * hasard(*p)), N)

    def ruban(self, M, A, B, z, c):
        for i in range(len(A) - 1): M.plan([(*A[i], z), (*A[i + 1], z), (*B[i + 1], z), (*B[i], z)], c, (0, 0, 1))

    def rive(self, L, pied):
        """Mur de quai vu du fleuve, l'eau à droite du sens : pied noirci, pierre, cordon, parapet."""
        L = [self.l(p) for p in L]; D = {d: decale(L, d) for d in (0.42, 0.5)}
        for i in range(len(L) - 1):
            f = lambda d, z0, z1, c: self.debout(self.Q, D[d][i], D[d][i + 1], z0, z1, c, 1, 0.04)
            f(0.42, pied, pied + 0.9, melange(SOMBRE, MOUILLE, 0.35)); f(0.42, pied + 0.9, -0.16, teinte(PIERRE, 0.93)); f(0.5, -0.16, 0.06, PALE); f(0.42, 0.06, 1.0, PIERRE); f(0.5, 1.0, HAUT, PALE)

    def facades(self, ligne, h0, h1, comble):
        """Rangée d'immeubles de l'atlas du lieu : une façade, un brisis, deux pignons et un dessus par maison."""
        L = [self.l(p) for p in ligne]; S = ZO.VERS_SOLEIL
        for a, b in zip(L, L[1:]):
            l = math.dist(a, b); n = max(1, round(l / 19)); u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); N = (-u[1], u[0]); M = self.murs['-murs' if N[0] * S[0] + N[1] * S[1] > ZO.DOS else '-murs-dos']
            C = [melange(a, b, i / n) for i in range(n + 1)]; K = [hasard(*p) for p in C[:n]]; H = [h0 + (h1 - h0) * k for k in K]; R = lambda v, d: (v[0] - N[0] * d, v[1] - N[1] * d)
            for i, (p, q, k, z) in enumerate(zip(C, C[1:], K, H)):
                t = TRAVEES[int(k * 97) % 3]; w = math.dist(p, q) / METRES; som = z + comble; v = (885 if z < 20.5 else 1023) / ATLAS
                M.face([(*q, 0), (*p, 0), (*p, z), (*q, z)], (*N, 0), uv=[(t, 0), (t + w, 0), (t + w, v), (t, v)])
                M.face([(*q, z), (*p, z), (*R(p, 2.4), som), (*R(q, 2.4), som)], (N[0] * 0.88, N[1] * 0.88, 0.47), uv=[(t, 1794 / ATLAS), (t + w, 1794 / ATLAS), (t + w, 1930 / ATLAS), (t, 1930 / ATLAS)])
                # un pignon ne se voit qu'au bout du rang ou au-dessus d'un voisin plus bas
                for g, s, o in ((p, -1, i - 1), (q, 1, i + 1)):
                    if not 0 <= o < n or H[o] < z - 0.2: zb = min(H[o], z) if 0 <= o < n else 0.0; self.V.plan([(*g, zb), (*R(g, 9.6), zb), (*R(g, 9.6), som), (*R(g, 2.4), som), (*g, z)], teinte((214, 203, 180), 0.92 + 0.1 * k), (u[0] * s, u[1] * s, 0))

    def coupole(self, g):
        """Le dôme de l'Institut à douze pans, en silhouette."""
        x, y = self.l(g['centre']); M, r, z1 = self.V, g['rayon'], g['tambour']; t = (214, 203, 180); h = g['haut'] - z1 - 6; A = [math.pi / 2 * i / 3.6 for i in range(4)]; zt = z1 + h * math.sin(A[3])
        M.prisme(x, y, r, r, 14, z1, 12, t); M.prisme(x, y, r + 0.6, r + 0.6, z1 - 0.9, z1, 12, teinte(t, 1.05))
        for i in range(12): R = FL.Repere(M, x, y, math.pi * (i + 0.5) / 6); e = r * math.cos(math.pi / 12) + 0.06; R.plan([(e, -0.9, 16), (e, 0.9, 16), (e, 0.9, z1 - 2), (e, -0.9, z1 - 2)], FL.BAIE, (1, 0, 0))
        for a, b in zip(A, A[1:]): M.prisme(x, y, r * math.cos(a), r * math.cos(b), z1 + h * math.sin(a), z1 + h * math.sin(b), 12, ARDOISE)
        M.prisme(x, y, 1.9, 1.7, zt - 0.6, zt + 3.4, 6, t); M.prisme(x, y, 1.9, 0.0, zt + 3.4, zt + 6.5, 6, ARDOISE)

    def aplat(self, P, z, c, M=None):
        P = [self.l(p) for p in P]
        for t in oreilles(P): (M or self.V).plan([(*P[i], z) for i in t], c, (0, 0, 1))

    # ------------------------------------------------------------ les pièces
    def quai(self):
        """Le quai du Louvre : enrobé, trottoir et parapet vu de dos, du bord de la feuille de sol à l'eau."""
        L = [self.l(p) for p in PARAPET]; D = {d: decale(L, d) for d in (-6.0, -0.05, 0.0, 0.47)}; Q = self.Q; x0, x1, y0, _ = self.cadre
        # le sol s'arrête où commence la feuille du lieu : le long de son bord sud, puis au nord derrière les maisons
        bord = lambda v: (v[0], y0 if x0 < v[0] < x1 else max(v[1] + 14.0, y0 + 34.0 if v[0] >= x1 else v[1]))
        X = [(v, bord(v)) for v in D[-6.0] if v[0] > x0 - 60]; X = sorted(X + [((x, self.sur(D[-6.0], x)), (x, y0)) for x in (x0, x1)]); av = []
        for v, w in X:
            if abs(v[0] - x1) < 1e-6: av += [(v, w), (v, (x1, y0 + 34.0))]
            else: av.append((v, w))
        for (a, c), (b, d) in zip(av, av[1:]):
            if math.dist(a, b) > 0.05: self.V.plan([(*a, 0.0), (*b, 0.0), (*d, 0.0), (*c, 0.0)], ENROBE, (0, 0, 1))
        for i in range(len(L) - 1):
            if L[i + 1][0] < x0 - 130: continue
            n = max(1, round(math.dist(L[i], L[i + 1]) / 30)); f = lambda d, z0, z1, c, M=Q: self.debout(M, D[d][i + 1], D[d][i], z0, z1, c, n, 0.03)
            f(0.0, 0.12, 0.26, teinte(PIERRE, 0.72)); f(0.0, 0.26, 1.0, PIERRE); f(-0.05, 1.0, HAUT, PALE); f(-6.0, 0.0, 0.12, (150, 146, 136), self.V)
            self.ruban(Q, D[-0.05][i:i + 2], D[0.47][i:i + 2], HAUT, PALE); self.ruban(self.V, D[-6.0][i:i + 2], D[0.0][i:i + 2], 0.12, DALLE)

    @staticmethod
    def sur(L, x):
        return next(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(L, L[1:]) if min(a[0], b[0]) <= x <= max(a[0], b[0]) and a[0] != b[0])

    def berge(self):
        """La rive gauche : parapet, quai bas, chaussée haute, maisons, Institut."""
        self.rive(GAUCHE[::-1], QUAI - 0.05); B = [self.l(p) for p in BERGE]; G = [self.l(p) for p in GAUCHE]; pres = [(x, self.sur(G, x)) for x, _ in B[1:]]; pres = [G[0]] + pres
        self.ruban(self.Q, pres, B, QUAI, FL.PAVE_BAS); [self.debout(self.Q, b, a, EAU - 0.4, QUAI, PIERRE, 1, 0.04) for a, b in zip(B, B[1:])]
        self.aplat([*GAUCHE, [1760, -345], [1500, -345], [1300, -360], [900, -400]], 0.03, DALLE)
        for r in MAISONS: self.facades(*r)
        self.masse(dict(poly=[[1405, -290], [1480, -280], [1480, -268], [1405, -278]], egout=14, comble=[4, 4], teinte=[216, 205, 182], vers=[[0, 1]], baies=[4.6, 1.7, [[1.6, 5.0], [7.0, 10.6]]])); self.coupole(INSTITUT)

    def ile(self):
        """La pointe : jardin bas, mur du terre-plein, statue, maisons de la place Dauphine et du quai de l'Horloge."""
        self.aplat(POINTE, -5.7, PAVE, self.Q); P = [self.l(p) for p in POINTE]; [self.debout(self.Q, b, a, EAU - 0.4, -5.7, teinte(PIERRE, 0.9)) for a, b in zip(P[:6], P[1:7])]
        self.aplat(JARDIN, -4.85, SABLE); J = [self.l(p) for p in JARDIN]; [self.debout(self.V, b, a, -5.7, -4.85, PAVE) for a, b in zip(J, J[1:] + J[:1])]
        self.aplat([[1649.4, -200.6], [1624.5, -195.6], [1624.9, -193.5], [1657.6, -191.4]], -4.72, HERBE); self.aplat([[1655, -199.3], [1662.1, -192], [1677.1, -191], [1683.8, -196.3], [1680, -204.2], [1655.7, -201.6]], -4.72, HERBE)
        self.rive(TERRE_PLEIN, -5.7); self.rive(HORLOGE[::-1], QUAI - 0.05)
        self.aplat([*TERRE_PLEIN, [1764, -173.2], [1758, -232]], 0.03, DALLE); self.aplat([*HORLOGE, [2100, -120], [1764, -205]], 0.03, DALLE)
        x, y = self.l((1714.5, -201)); R = FL.Repere(self.V, x, y, math.radians(-3) - self.rl.a); br = FL.BRONZE
        R.bloc(-2.5, -1, 2.5, 1, 0, 5.6, PALE); R.bloc(-1.7, -0.45, 1.5, 0.45, 7.2, 8.6, br, 'hbsnoe'); R.bloc(1.2, -0.3, 2.3, 0.3, 8.2, 10.0, br); R.bloc(-0.4, -0.45, 0.4, 0.45, 8.6, 11.2, br)
        for s in (-1.5, 1.1): R.bloc(s, -0.35, s + 0.35, 0.35, 5.6, 7.2, br, 'snoe')
        for r in DAUPHINE: self.facades(*r)

    def pont_neuf(self, g, n, pans):
        """La rive d'aval d'un bras, seule vue d'ici : parapet et demi-lunes, tympans, voussoirs, piles, voûtes."""
        PP.PANS, avant = pans, PP.PANS; p = PP.Pont(g, self.l); P, Q, F = p.P, self.Q, PP.FACE; e, zi, zc, cul = g['pile'], -5.2, -1.35, g.get('culee', 1.5); M = [q[0] for q in g['piles']]; N = (-p.d[1], p.d[0], 0); L = p.rive(0); D = {d: decale(L, d) for d in (0.42, 0.5)}
        for i in range(len(L) - 1):
            f = lambda d, z0, z1, c: self.debout(Q, D[d][i], D[d][i + 1], z0, z1, c)
            f(0.42, PP.BAS, -0.16, teinte(PIERRE, 0.7)); f(0.42, -0.16, 1.0, PIERRE); f(0.5, 1.0, HAUT, PALE)
        a, b = p.debut[0], p.fin[0]; J = list(zip([a + cul] + [m + e for m in M], [m - e for m in M] + [b - cul]))
        for s, t in ((a, J[0][0]), (J[-1][1], b)): Q.plan([P(0, s, F, EAU - 0.4), P(0, t, F, EAU - 0.4), P(0, t, F, PP.BAS), P(0, s, F, PP.BAS)], teinte(PIERRE, 0.95), N)
        for m in M: p.pile(Q, 0, m, e, g['bec'], -3.0, N)
        for s, t in J:
            C = p.arc(s, t, zi, zc, n); mi, w = (s + t) / 2, t - s; o = lambda x, z: (x + (x - mi) / w * 1.2, min(PP.BAS, z + 0.62 - 0.3 * abs(2 * (x - mi)) / w))
            for i, ((x, zx), (y, zy)) in enumerate(zip(C, C[1:])):
                Q.plan([P(0, x, F, zx), P(0, y, F, zy), P(0, y, F, PP.BAS), P(0, x, F, PP.BAS)], PIERRE, N); (r, zr), (q, zq) = o(x, zx), o(y, zy); Q.plan([P(0, x, F + 0.06, zx), P(0, y, F + 0.06, zy), P(0, q, F + 0.06, zq), P(0, r, F + 0.06, zr)], teinte(PALE, 1.0 if i % 2 else 0.93), N)
            for (x, zx), (y, zy) in zip(V := [(s, EAU - 0.4), *C, (t, EAU - 0.4)], V[1:]): h = (x + y) / 2 - mi; Q.plan([P(0, x, F, zx), P(0, y, F, zy), P(1, y, F, zy), P(1, x, F, zx)], teinte(SOMBRE, 0.72), (-p.d[0] * h, -p.d[1] * h, -abs(9 - abs(h))))
        self.V.plan([P(0, a, 0, 0.02), P(0, b, 0, 0.02), P(1, b, 0, 0.02), P(1, a, 0, 0.02)], ENROBE, (0, 0, 1)); PP.PANS = avant

    def dessiner(self):
        for a, b, h, e in ((1300, 1720, -352, 20), (1760, 1880, -200, 19)): x, y = self.l((a, h)); X, Y = self.l((b, h + 14)); self.O.boite(x, min(y, Y), X, max(y, Y), 0, e)
        self.quai(); self.berge(); self.ile(); self.pont_neuf(GRAND, 6, 4); self.pont_neuf(PETIT, 4, 3)
        for r in NORD: self.facades(*r)
        for x0, x1, n0, n1, s0, s1 in SEINE: P = [self.l(p) for p in ((x0, n0), (x1, n1), (x1, s1), (x0, s0))]; self.eau.face([(*p, EAU) for p in P], (0, 0, 1), uv=[(p[0] / HOULE, p[1] / HOULE) for p in P])


def verser(de, vers):
    """Un maillage à la suite d'un autre de mêmes attributs."""
    n = vers.n(); vers.idx = [*vers.idx, *(n + i for i in de.idx)]
    for k in vers.a: vers.a[k] = [*vers.a[k], *de.a[k]]


def poser(lieu, mailles, mats):
    """Dessine l'horizon et le verse dans le lieu déjà tourné dans le repère du jeu ; rend ses triangles."""
    H = Horizon(lieu); H.dessiner(); neufs = H.mailles(lieu.nom); G = {e['nom']: e['m'] for e in mailles}; mats += [m for m in H.mats() if m['nom'] not in {q['nom'] for q in mats}]; T = {}
    for nom, m in [(e['nom'], e['m']) for e in neufs] + [(lieu.nom + k, m) for k, m in H.murs.items()] + [(lieu.nom + '-volumes2', H.V)]:
        lieu.rl.maille(m); T[nom] = m.tri()
        if nom in G: verser(m, G[nom])
    mailles += neufs; print('  horizon :', sum(T.values()), 'triangles', T); return T
