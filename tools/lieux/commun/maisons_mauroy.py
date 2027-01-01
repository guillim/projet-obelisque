"""La maison jaune du 8, rue Godot-de-Mauroy (T732, lieu `vignon`), d'après les photos Panoramax du 21 juin 2025, regardées seulement (ni copiées ni décalquées) :
enduit jaune, cinq travées à persiennes blanches, portes-fenêtres au premier, appuis moulurés profonds au deuxième, forte corniche, attique à petites croisées, toit de zinc.
Le module se met à la place de `hotel_paiva` pour les maisons de genre 'p' de `Maisons.front` (`boutiques_vignon.py`), même interface : `H_RDC`, `H_REF`, `peindre`, `monter`.
Trois pièces et la teinte du mur, peintes sur 6 m d'atlas que le lieu ne lit pas : ni texture, ni matériau, ni appel de plus."""
import zones_royale_facades as A

VITRINES = lambda: ()                                                              # les commerces du front en cours, [(début, fin, clef)]
H_RDC = H_REF = 3.85                                                               # le haut des devantures
COTE, DEBUT, FIN, CORNICHE = 'GE', 19.0, 32.0, 14.6                                # place le long de l'axe de la rue (m depuis la rue de Sèze), haut de l'attique
AXES = (20.95, 23.3, 26.0, 28.75, 30.55)                                           # axes des baies, du sud au nord
U0, L_CASE, V0, H_CASE, V_UNI = 3.12, 2.02, 33.9, 3.9, 37.86                       # cases de l'atlas (m), sur la bande que `vignon` ne lit pas ; T1311 : à 24,04 m, le pied éclaboussé (`MA.Z_PIED`, 27,1 à 28,4 m) les recouvrait ; recouvre à son tour les vitrines peintes 1, 2 et 0,58 m de la 3 : une maison de `vignon` qui les lirait montrerait des volets
CASES = (U0 - 0.04, V0 - 0.04, U0 + 3 * L_CASE + 0.02, V_UNI + 0.48)                # le rectangle peint ci-dessous, que la saleté des vitrines saute (T1311)
LX, LZ, DEMI, BAS, HAUT = 2.3, 3.0, 0.52, 0.3, 2.45                                # une case montre une travée d'un étage ; sa baie
MUR, CLAIR, USE, PERS, FER, BOIS = (238, 212, 160), (246, 230, 194), (172, 146, 108), (240, 236, 226), (36, 36, 38), (242, 240, 234)
JAMBAGE, PORTE = (232, 222, 196), (44, 38, 34)
PORTE_S, H_PORTE, JAMBES = (25.16, 26.36), 2.85, (0.26, 0.56)                       # la porte ; ses jambages, au nord (contre Tonegawa) et au sud
ETAGES = ((3.05, (1,)), (2.75, ()), (2.35, (3, 4)))                       # hauteur, travées à persiennes closes
JARDINIERES = (2, 3, 4)                                                            # travées fleuries du deuxième
teinte = lambda c, k: tuple(min(255, int(v * k)) for v in c)


class _Case:
    """Une case peinte en mètres de la façade : x depuis l'axe de la baie, z depuis le plancher."""
    def __init__(self, T, rang): self.T, self.u = T, U0 + rang * L_CASE
    def X(self, x): return self.u + min(LX, max(0.0, x + LX / 2)) * L_CASE / LX
    def Z(self, z): return V0 + min(LZ, max(0.0, z)) * H_CASE / LZ
    def R(self, x0, z0, x1, z1, c, m=None): self.T.R(self.X(x0), self.Z(z0), self.X(x1), self.Z(z1), c, m or self.T.PIERRE)
    def O(self, x0, z0, x1, z1, bas, haut=None): self.T.ombre(self.X(x0), self.Z(z0), self.X(x1), self.Z(z1), bas, haut)

    def mur(self):
        self.R(-9, 0, 9, 9, MUR); r = self.T.r
        for _ in range(6): x = (r.rand() - 0.5) * LX; self.O(x, 0, x + 0.05 + 0.2 * r.rand(), LZ * (0.3 + 0.6 * r.rand()), 1.0, 0.96)

    def fenetre(self, w, z0, z1, n):
        """Croisée à deux vantaux de `n` carreaux dans un encadrement clair, voilage derrière."""
        T = self.T; self.R(-w - 0.09, z0 - 0.02, w + 0.09, z1 + 0.1, CLAIR); self.R(-w, z0, w, z1, (150, 132, 98)); self.R(-w + 0.03, z0, w - 0.03, z1 - 0.05, BOIS, T.PEINT)
        for a, b in ((-w + 0.1, -0.045), (0.045, w - 0.1)):
            A._vitre(T, self.X(a), self.Z(z0 + 0.12), self.X(b), self.Z(z1 - 0.13), (66, 76, 90)); q = 0.5 * (b - a); x0 = a if a < 0 else b - q
            self.R(x0, z0 + 0.12, x0 + q, z1 - 0.13, A.VOILAGE, T.PEINT); self.O(x0 + q * 0.4, z0 + 0.12, x0 + q * 0.6, z1 - 0.13, 0.86)
            for k in range(1, n): z = z0 + 0.12 + (z1 - z0 - 0.25) * k / n; self.R(a, z - 0.018, b, z + 0.018, BOIS, T.PEINT)
        self.O(-w, z1 - 0.3, w, z1, 0.7, 0.45); self.O(-w, z0, -w + 0.1, z1 - 0.3, 0.65)

    def persienne(self, x0, x1, z0, z1):
        T = self.T; self.R(x0, z0, x1, z1, PERS, T.PEINT); m = (z0 + z1) / 2
        for k in range(int((z1 - z0 - 0.16) / 0.082)): z = z0 + 0.08 + 0.082 * k; self.R(x0 + 0.06, z, x1 - 0.06, z + 0.036, teinte(PERS, 0.68), T.PEINT)
        self.R(x0, m - 0.05, x1, m + 0.05, PERS, T.PEINT); self.O(x1 - 0.03, z0, x1, z1, 0.76); self.O(x0, z0, x1, z0 + 0.03, 0.7)


def peindre(T):
    """Baie ouverte à persiennes rabattues, baie close, petite croisée de l'attique ; au-dessus, la teinte unie du mur."""
    zs = T.Z(CASES[3]), T.Z(CASES[1]); xs = T.X(CASES[0]), T.X(CASES[2]); T.omb[zs[0]:zs[1], xs[0]:xs[1]] = 1.0; T.sal[zs[0]:zs[1], xs[0]:xs[1]] = 1.0; T.R(*CASES, MUR, T.PIERRE)
    ouvert, clos, attique = (_Case(T, k) for k in range(3)); [q.mur() for q in (ouvert, clos, attique)]
    ouvert.fenetre(DEMI, BAS, HAUT, 3)
    for s in (-1, 1): ouvert.persienne(*sorted((s * (DEMI + 0.03), s * (DEMI + 0.55))), BAS, HAUT); clos.persienne(*sorted((s * 0.012, s * DEMI)), BAS, HAUT)
    ouvert.O(DEMI + 0.55, BAS, DEMI + 0.61, HAUT, 0.82); clos.O(-DEMI, HAUT - 0.12, DEMI, HAUT, 0.7)
    attique.fenetre(0.5, 0.75, 2.35, 2)


def monter(face, P, p, N, G, D, sa, sb, h, toit):
    """La maison de `sa` (nord) à `sb` (sud) le long du front : murs lus dans les cases (`face`, uv en mètres de l'atlas), reliefs et porte peints (`P`)."""
    f = lambda s: sa + (FIN - s) / (FIN - DEBUT) * (sb - sa)

    def nu(a, b, z0, z1, pr=0.0): l, k = min(3 * L_CASE - 0.1, b - a), min(0.4, z1 - z0); b - a > 0.02 and z1 - z0 > 0.02 and face([(a, z0), (b, z0), (b, z1), (a, z1)], [(U0 + 0.04, V_UNI + 0.03), (U0 + 0.04 + l, V_UNI + 0.03), (U0 + 0.04 + l, V_UNI + 0.03 + k), (U0 + 0.04, V_UNI + 0.03 + k)], pr)
    def pan(a, b, z0, z1, pr, c, k=1.0): P.plan([p(a, pr, z0), p(b, pr, z0), p(b, pr, z1), p(a, pr, z1)], c, N, k)
    def boite(a, b, z0, z1, pr, c, joues=True):
        pan(a, b, z0, z1, pr, c); P.plan([p(a, 0, z1), p(b, 0, z1), p(b, pr, z1), p(a, pr, z1)], c, (0, 0, 1)); P.plan([p(a, 0, z0), p(b, 0, z0), p(b, pr, z0), p(a, pr, z0)], c, (0, 0, -1), 0.7)
        if joues: [P.plan([p(s, 0, z0), p(s, pr, z0), p(s, pr, z1), p(s, 0, z1)], c, w, k) for s, w, k in ((a, D, 0.95), (b, G, 0.72))]
    def tableaux(a, b, z0, z1, rec, c):
        for s, w, k in ((a, G, 0.62), (b, D, 0.95)): P.plan([p(s, -rec, z0), p(s, 0, z0), p(s, 0, z1), p(s, -rec, z1)], c, w, k)
        P.plan([p(a, -rec, z1), p(b, -rec, z1), p(b, 0, z1), p(a, 0, z1)], c, (0, 0, -1), 0.55); P.plan([p(a, -rec, z0), p(b, -rec, z0), p(b, 0, z0), p(a, 0, z0)], c, (0, 0, 1))

    # --- rez-de-chaussée : les deux commerces de la fiche, et entre eux la porte du 8 dans ses jambages de pierre claire
    d0, d1 = sorted(f(s) for s in PORTE_S); m = (d0 + d1) / 2; w = d1 - d0
    x = sa
    for a, b, *_ in sorted([(d0, d1), *(v for v in VITRINES() if v[0] < sb - 0.3 and v[1] > sa + 0.3)]): nu(x, a, 0, H_RDC); x = max(x, b)
    nu(x, sb, 0, H_RDC); nu(d0, d1, H_PORTE, H_RDC); tableaux(d0, d1, 0.0, H_PORTE, 0.24, JAMBAGE); pan(d0, d1, 0, H_PORTE, -0.24, PORTE)
    for a, b in ((d0, m), (m, d1)): pan(a + 0.08, b - 0.08, 0.2, 0.95, -0.22, teinte(PORTE, 1.5)); pan(a + 0.08, b - 0.08, 1.1, 2.2, -0.22, (70, 74, 80)); pan(a + 0.08, b - 0.08, 2.35, H_PORTE - 0.08, -0.22, (92, 100, 108))
    pan(m - 0.015, m + 0.015, 0, 2.28, -0.21, (18, 16, 15)); pan(m + 0.05, m + 0.1, 1.0, 1.16, -0.2, (196, 168, 104))
    e0, e1 = d0 - JAMBES[0] + 0.02, d1 + JAMBES[1]
    for a, b in ((e0, d0), (d1, e1)): boite(a, b, 0.0, H_PORTE, 0.09, JAMBAGE); boite(a - 0.03, b + 0.03, H_PORTE, H_PORTE + 0.14, 0.14, JAMBAGE)
    boite(e0, e1, H_PORTE + 0.14, H_PORTE + 0.3, 0.12, JAMBAGE); pan(e0, e1, H_PORTE + 0.3, H_RDC - 0.1, 0.05, teinte(USE, 1.12))
    # la plaque du numéro est peinte avec la devanture voisine (`numeros/godot_008.py`)
    boite(sa, sb, H_RDC, H_RDC + 0.16, 0.22, USE); z = H_RDC + 0.16

    # --- trois étages percés de 22 cm, puis l'attique à plat au-dessus de la corniche
    baies = sorted((f(s), i) for i, s in enumerate(AXES)); bords = [sa] + [(a[0] + b[0]) / 2 for a, b in zip(baies, baies[1:])] + [sb]
    def lire(rang, sc, z, dz, da, db, x0, x1, y0, y1, pr=0.0):
        x0, x1 = max(x0, -da), min(x1, db); v = lambda y: V0 + min(LZ - 0.02, max(0.02, y)) * H_CASE / LZ; u = lambda x: U0 + rang * L_CASE + (x + LX / 2) * L_CASE / LX
        face([(sc + x0, z + y0 * dz), (sc + x1, z + y0 * dz), (sc + x1, z + y1 * dz), (sc + x0, z + y1 * dz)], [(u(x0), v(y0)), (u(x1), v(y0)), (u(x1), v(y1)), (u(x0), v(y1))], pr)
    def travees(z, he):
        for (sc, i), a, b in zip(baies, bords, bords[1:]):
            da, db = min(LX / 2 - 0.02, sc - a), min(LX / 2 - 0.02, b - sc); nu(a, sc - da, z, z + he); nu(sc + db, b, z, z + he); yield sc, i, da, db
    for k, (he, closes) in enumerate(ETAGES):
        dz = he / LZ; bas = z + BAS * dz
        for sc, i, da, db in travees(z, he):
            q = lambda *r: lire(int(i in closes), sc, z, dz, da, db, *r); q(-9, 9, 0, BAS); q(-9, 9, HAUT, LZ); q(-9, -DEMI, BAS, HAUT); q(DEMI, 9, BAS, HAUT); q(-DEMI, DEMI, BAS, HAUT, -0.05 if i in closes else -0.22); tableaux(sc - DEMI, sc + DEMI, bas, z + HAUT * dz, 0.05 if i in closes else 0.22, CLAIR)
            if k == 1 or k == 2 and i == 2: boite(sc - 1.02, sc + 1.02, bas - 0.12, bas, 0.32, USE); boite(sc - 0.92, sc + 0.92, bas - 0.26, bas - 0.12, 0.2, USE)      # l'appui mouluré, deux ressauts
            elif k == 2: boite(sc - 0.62, sc + 0.62, bas - 0.1, bas, 0.12, CLAIR)
            if i not in closes:
                for zb in (bas + 0.06, bas + (0.78 if k == 0 else 0.42)): pan(sc - DEMI, sc + DEMI, zb, zb + 0.035, 0.03, FER)
                n = 9; [pan(sc - DEMI + 2 * DEMI * j / n - 0.009, sc - DEMI + 2 * DEMI * j / n + 0.009, bas + 0.06, bas + (0.78 if k == 0 else 0.42), 0.03, FER) for j in range(1, n)]
            if k == 1 and i in JARDINIERES: boite(sc - 0.4, sc + 0.4, bas + 0.14, bas + 0.34, 0.26, (58, 62, 60)); boite(sc - 0.38, sc + 0.38, bas + 0.34, bas + 0.52, 0.22, (74, 104, 52)); [pan(sc + e, sc + e + 0.1, bas + 0.4, bas + 0.5, 0.225, (206, 60, 74)) for e in (-0.3, -0.08, 0.16)]
        z += he
    boite(sa, sb, z, z + 0.14, 0.16, CLAIR); boite(sa, sb, z + 0.14, z + 0.32, 0.34, USE); z += 0.32; dz = (h - z) / LZ
    for sc, i, da, db in travees(z, h - z): lire(2, sc, z, dz, da, db, -9, 9, 0, LZ)

    # --- gouttière, toit de zinc en pente douce, souches crème à mitrons ; pignons, et les mitoyens des deux voisines plus hautes
    boite(sa, sb, h, h + 0.12, 0.3, (120, 124, 126)); hc = h + 1.3; l = min(20.0, sb - sa); face([(sa, 0.3, h + 0.12), (sb, 0.3, h + 0.12), (sb, -toit, hc), (sa, -toit, hc)], [(0.0, A.Z_ZINC + 0.05), (l, A.Z_ZINC + 0.05), (l, A.Z_ZINC + 1.0), (0.0, A.Z_ZINC + 1.0)], 0.0, n=(N[0] * 0.2, N[1] * 0.2, 0.98))
    for s in (sa + 0.5, sa + (sb - sa) * 0.42, sb - 0.6):
        a, b = s - 0.4, s + 0.4
        for e, g, w_ in (((a, -1.6), (b, -1.6), N), ((b, -1.6), (b, -2.9), G), ((a, -1.6), (a, -2.9), D)): P.plan([p(*e, h + 0.2), p(*g, h + 0.2), p(*g, h + 2.0), p(*e, h + 2.0)], teinte(JAMBAGE, 0.94), w_)
        for c in (a + 0.08, b - 0.28): pan(c, c + 0.2, h + 2.0, h + 2.4, -1.7, (176, 112, 84))
    for s, w_ in ((sa, G), (sb, D)): P.plan([p(s, 0.0, h), p(s, -toit, h), p(s, -toit, 19.6), p(s, 0.0, 19.6)], (222, 214, 196), w_, 0.92)
