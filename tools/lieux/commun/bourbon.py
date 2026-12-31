"""`bourbon` (T783) : pont de la Concorde, palais Bourbon, quai d'Orsay. Un brouillon (`brouillon.py`) dont le nord du cadre est la Seine :
le pont, ses arches, les murs de quai et le port sont dessinés ici dans la pierre des quais de la place (`t111-quai`), les masses du palais et
des hôtels en pierre lisse (`vcFlatP`). Leurs façades : `bourbon_facades.py`. Cotes et choix : docs/details-bourbon.md."""
import json, math, os

import numpy as np

import bourbon_atlas as AT
import bourbon_decor as BD
import bourbon_facades as BF
import bourbon_portique as BP
import bourbon_sculpture as BS
import zones_tuileries_statues as ST
import brouillon as BR
import facades as FC
import sol_lieu as SL
import sol_rue as SR
import volumes as VO
from repere import aire_s, bandes, dedans, net, oreilles
from zones_outils import VERS_SOLEIL, Maille, ReliefRenvoi

# le pont : bords du tablier de la place (EDGE.halfH, EDGE.bridgeHalf), parapet de la rive gauche, demi-chaussée, nu intérieur du parapet
NORD, DEMI, RIVE, ROUTE, NU = -172.0, 19.0, -338.0, 10.35, 18.2
EAU, FOND, PORT = -2.6, -3.4, -1.9                                               # eau de la place, pied des murs dans l'eau, dessus du port
EAU_SUD = -344.94                                                                # où s'arrête le plan d'eau de la place (decor/sud.ts)
CULEES, TRAVEES, PILE = (-182.1, -337.9), (25.0, 28.0, 31.0, 28.0, 25.0), 4.0
NAISSANCE, CLEF, PAS_ARC = -2.35, -0.55, 12
# mur de la rue et arête du port, de l'est à l'ouest (relevé ; au-delà de x = -300, prolongés dans le même alignement)
MUR_O = [(-19.0, -338.0), (-91.0, -338.0), (-113.1, -353.6), (-151.4, -373.8), (-186.4, -392.0), (-300.0, -452.05), (-352.37, -479.74), (-423.15, -507.48)]      # T789 : puis le long du quai d'`esplanade`, 0,9 m devant sa barrière (tout droit, le mur coupait ce quai en biais)
MUR_E = [(108.0, -338.0), (19.0, -338.0)]
ARETE = [(-91.0, -338.0), (-102.6, -338.9), (-110.3, -341.5), (-145.5, -360.1), (-179.3, -377.8), (-300.0, -441.6), (-420.0, -505.05)]
GRILLES = [[(-227.7, -449.4), (-169.1, -424.3), (-149.8, -416.1), (-71.7, -382.7), (-65.8, -381.1), (-59.6, -380.4), (-31.7, -380.6)], [(-28.5, -379.8), (-21.1, -379.7)],
           [(-18.0, -379.7), (19.1, -379.8)], [(22.2, -379.7), (29.6, -379.8)], [(32.7, -380.5), (39.6, -380.9), (46.1, -383.8), (50.6, -389.2), (52.4, -392.8), (54.7, -416.0)]]
PIERRE, PALE, SALE, SOMBRE = (206, 198, 178), (216, 208, 190), (184, 175, 154), (150, 142, 124)
ECUME = (232, 240, 242)
SOUS = (96, 98, 100)                                                             # sous-face d'une corniche : le renvoi chaud des murs la dorait
ZINC, ARDOISE, FONTE, LANTERNE, PAVE = (128, 134, 138), (84, 90, 98), (28, 42, 38), (244, 234, 208), (150, 143, 128)
# réverbères : là où la place garde leurs halos de nuit (`lampesPont`, decor/sud.ts)
LAMPES = [(-16.1, NORD - z) for z in (17.0, 50.0, 83.0, 116.0, 149.0)] + [(16.1, NORD - z) for z in (33.5, 66.5, 99.5, 132.5)]
PORTAILS = [(-192.0, -434.1), (-141.0, -412.3)]                                    # devant les deux pavillons du ministère
FER = (26, 28, 30)
BOUT_RUE = -458.0                                                                 # au-delà, le front du palais sur la rue n'est vu que de loin et de biais
AJOURE, BALUSTRADE = 9.0, 3.6                                                                 # balustres du quai de part et d'autre du pont ; d'un petit dé au suivant (m)
# parties du palais qu'on ne voit de nulle part (derrière lui), dessinées à part (portique, perron) ou sous l'égout du socle
CACHEES = {0, 1, 2, 15, 17, 19, 41, 45, 46, 47, 48, 50, 51}


def piles():
    """Les travées du pont du nord au sud : [(y de la naissance nord, y de la naissance sud)]."""
    y = CULEES[0] - (CULEES[0] - CULEES[1] - sum(TRAVEES) - PILE * 4) / 2; r = []
    for t in TRAVEES: r.append((y, y - t)); y -= t + PILE
    return r


def decale(P, d):
    """Une ligne brisée décalée de `d` m vers sa gauche, angles en onglet."""
    N = [((a[1] - b[1]) / math.dist(a, b), (b[0] - a[0]) / math.dist(a, b)) for a, b in zip(P, P[1:])]; r = []
    for i, p in enumerate(P):
        u, v = N[max(0, i - 1)], N[min(i, len(N) - 1)]; k = d / max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); r.append((p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k))
    return r


def au_sud(c, y):
    """Le contour coupé à l'ordonnée `y`, sa part sud."""
    r = []
    for a, b in zip(c, c[1:] + c[:1]):
        if a[1] <= y: r.append(a)
        if (a[1] <= y) != (b[1] <= y): r.append((a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y))
    return r


def ombre(n): return n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1] < 0.0


def rue(M, a, b, e):
    """Le long front du palais sur la rue : baies percées là où l'on passe, à plat au bout fermé."""
    s = min(M.l, max(0.0, BOUT_RUE - a[1])); q = (a[0] + M.t[0] * s, a[1] + M.t[1] * s)
    if s > 3: BF.aile(M.mur(a, q, M.N), e, False, (1, 0))
    if M.l - s > 3 or s <= 3: BF.aile(M.mur(q if s > 3 else a, b, M.N), e, True, (0, 1))
BAIE = 7.6                                                                       # m : demi-largeur du passage vers `esplanade`, entre les bacs du bout du quai


class Bourbon(BR.Brouillon):
    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, d); p = self.p; x0, x1, y0, _ = p.cadre
        self.rive = [(x0, y0), (x1, y0), (x1, RIVE), *MUR_E[1:], *MUR_O[:6]]      # la rive gauche, jusqu'au milieu du parapet
        pont = lambda e: p.masque([[(-e, RIVE - 7), (e, RIVE - 7), (e, NORD), (-e, NORD)]])
        self.terre = p.masque([self.rive]) | pont(NU + 0.4); p.chaussee = (p.chaussee & p.masque([self.rive])) | pont(ROUTE)
        p.bati |= ~self.terre; p.libre &= self.terre
        self.masses = [(p.immeubles[i][0], i) for i in range(len(p.immeubles)) if any(p.immeubles[i][1] is d['batiments'][k] for k in (16, 17, 21, 25))]
        p.exclus |= {i for i, (_, b) in enumerate(p.immeubles) if any(b is d['batiments'][k] for k in (2, 4, 6, 7, 9, 16, 17, 18, 19, 20, 21, 25))}
        self.rangs = p.rangees(); self.Q, self.nu = (ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4) for _ in range(2)); self.eau = Maille({'position': 3, 'normal': 3, 'uv': 2}); self.M, self.B, self.S, self.piedestaux = BF.Fronts(), BF.Fers(), BP.Portique(), []

    # --------------------------------------------------------------- sol
    def hors_chaussee(self): return self.terre & ~self.p.chaussee

    def nappe(self, sol, xs, rangs, eaux):
        """Sous les trottoirs : le tablier et la rive gauche, rien au-dessus de la Seine."""
        for c in ([(-DEMI + 0.4, RIVE), (DEMI - 0.4, RIVE), (DEMI - 0.4, NORD), (-DEMI + 0.4, NORD)], self.rive):
            for t in oreilles(c): sol.face([(*c[i], 0) for i in t], (0, 0, 1), uv=[self.Fe.uv(*c[i]) for i in t])

    def peindre_sol(self):
        super().peindre_sol()
        for P in [[(-NU, NORD), (-NU, RIVE - 0.4), *decale(MUR_O[1:6], 0.4)], [(108.0, RIVE - 0.4), (NU, RIVE - 0.4), (NU, NORD)], *[decale(g, 0.3) for g in GRILLES]]:
            for a, b in zip(P, P[1:]): L = math.dist(a, b); SR.pied(self.Fe, *a, *b, (a[1] - b[1]) / L, (b[0] - a[0]) / L, 1.4, 0.78)

    def arbres(self): BD.arbres(self)

    def meubler_rue(self): BD.meubler(self, (MUR_O[:6], MUR_E), (GRILLES[0][::-1], GRILLES[4])); BD.bateaux(self, ARETE, EAU, PORT)

    def passe(self, x, y, garde=False):
        """Pas de clôture au bord de l'aire là où un parapet ou une grille arrête déjà, ni au-dessus de l'eau."""
        return super().passe(x, y, garde) or not self.p.lire(self.terre, x, y) or any(BR.dist((x, y), a, b) < 2.5 for P in (MUR_O, MUR_E, *GRILLES, [(-NU, NORD), (-NU, RIVE)], [(NU, NORD), (NU, RIVE)]) for a, b in zip(P, P[1:]))

    # --------------------------------------------------------------- pierre
    def murer(self, P, d, z0, z1, c, dessous=False, k=1.0):
        """Le pan vertical décalé de `d` à gauche de la ligne `P`, tourné vers la gauche si d >= 0, la droite sinon."""
        R = decale(P, d); s = 1 if d >= 0 else -1
        for a, b in zip(R, R[1:]): L = math.dist(a, b); self.Q.plan([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], c, (s * (a[1] - b[1]) / L, s * (b[0] - a[0]) / L, 0), k)

    def dessus(self, P, d0, d1, z, c, haut=1):
        A, B = decale(P, d0), decale(P, d1)
        for i in range(len(P) - 1): self.Q.plan([(*A[i], z), (*A[i + 1], z), (*B[i + 1], z), (*B[i], z)], c, (0, 0, haut))

    def parapet(self, P, h=1.1, e=0.4, ajoure=False):
        """Parapet : socle, main courante débordante ; entre les deux un mur en retrait, ou (`ajoure`) des balustres entre de petits dés ;
        arrêt et ombre au sol."""
        for s in (-1, 1):
            dos = s * ((P[0][1] - P[1][1]) * VERS_SOLEIL[0] + (P[1][0] - P[0][0]) * VERS_SOLEIL[1]) < 0      # le ressaut du côté sans soleil est dans l'ombre du mur
            self.murer(P, s * e, 0.0, 0.2, SALE); self.murer(P, s * (e + 0.04), h - 0.17, h, PALE)
            if ajoure: self.dessus(P, 0.0, s * e, 0.2, PIERRE if dos else SOUS); self.dessus(P, 0.0, s * (e + 0.04), h - 0.17, SOUS, -1); continue
            self.dessus(P, s * e, s * (e - 0.08), 0.2, SOUS if dos else PIERRE); self.murer(P, s * (e - 0.08), 0.2, h - 0.17, PIERRE); self.dessus(P, s * (e - 0.08), s * (e + 0.04), h - 0.17, SOUS, -1)
        self.dessus(P, -e - 0.04, e + 0.04, h, PALE); A, B = decale(P, -e), decale(P, e)
        for i, (a, b) in enumerate(zip(P, P[1:])):
            L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); self.ombres_poly.append(([A[i], A[i + 1], B[i + 1], B[i]], h)); self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, e, 'zone-parapet', h, *u)
            if not ajoure: continue
            n = max(1, round(L / BALUSTRADE)); w = L / n; q = lambda s, d=0.0: (a[0] + u[0] * s - u[1] * d, a[1] + u[1] * s + u[0] * d); jour = -u[1] * VERS_SOLEIL[0] + u[0] * VERS_SOLEIL[1] > 0
            for j in range(n):
                if j:
                    for k in (-1, 1): self.Q.plan([(*q(j * w - 0.24, k * 0.3), 0.2), (*q(j * w + 0.24, k * 0.3), 0.2), (*q(j * w + 0.24, k * 0.3), h - 0.17), (*q(j * w - 0.24, k * 0.3), h - 0.17)], PIERRE, (-u[1] * k, u[0] * k, 0)); self.Q.plan([(*q(j * w + k * 0.24, -0.3), 0.2), (*q(j * w + k * 0.24, 0.3), 0.2), (*q(j * w + k * 0.24, 0.3), h - 0.17), (*q(j * w + k * 0.24, -0.3), h - 0.17)], PIERRE, (u[0] * k, u[1] * k, 0))
                self.B.pan(q(j * w + 0.24), q((j + 1) * w - 0.24), 0.2, h - 0.17, *(('balustre-soleil', 'balustre-ombre') if jour else ('balustre-ombre', 'balustre-soleil')), 0.14)

    def bloc(self, x, y, hx, hy, z0, z1, c, u=(1.0, 0.0), dessous=False, haut=True):
        """Pavé droit tourné vers `u`."""
        q = lambda a, b, z: (x + u[0] * a - u[1] * b, y + u[1] * a + u[0] * b, z)
        for a, b, n in ((1, 0, (u[0], u[1], 0)), (-1, 0, (-u[0], -u[1], 0)), (0, 1, (-u[1], u[0], 0)), (0, -1, (u[1], -u[0], 0))):
            A, B = ((a * hx, -hy), (a * hx, hy)) if a else ((-hx, b * hy), (hx, b * hy)); self.Q.plan([q(*A, z0), q(*B, z0), q(*B, z1), q(*A, z1)], c, n)
        for z, n in ((z1, 1),) * haut + ((z0, -1),) * dessous: self.Q.plan([q(-hx, -hy, z), q(hx, -hy, z), q(hx, hy, z), q(-hx, hy, z)], c, (0, 0, n))

    def pont(self):
        Q = self.Q; T = piles(); k = CLEF - NAISSANCE
        for s in (-1, 1):
            X = s * DEMI; n = (s, 0, 0); pan = lambda ya, za, yb, zb, ha, hb, c, x=X: Q.plan([(x, ya, za), (x, yb, zb), (x, yb, hb), (x, ya, ha)], c, n)
            pleins = [(CULEES[0], T[0][0])] + [(a[1], b[0]) for a, b in zip(T, T[1:])] + [(T[-1][1], CULEES[1])]
            for i, (a, b) in enumerate(pleins):
                pan(a, FOND, b, FOND, -2.1, -2.1, SOMBRE); pan(a, -2.1, b, -2.1, -0.3, -0.3, PIERRE)
                if 0 < i < 5:                                                    # l'avant-bec : demi-colonne engagée, son dé au nu du parapet
                    y = (a + b) / 2; P = lambda j, r, z: (X + s * r * math.sin(math.pi * j / 6), y + r * math.cos(math.pi * j / 6), z)
                    for z0, z1, r0, c in ((FOND, -2.1, 1.75, SOMBRE), (-2.1, -0.62, 1.45, PIERRE), (-0.62, -0.3, 1.7, PALE)):
                        for j in range(6): m = math.pi * (j + 0.5) / 6; Q.plan([P(j, r0, z0), P(j + 1, r0, z0), P(j + 1, r0, z1), P(j, r0, z1)], c, (s * math.sin(m), math.cos(m), 0))
                        if z1 > -2: continue
                        for j in range(1, 5): Q.plan([P(0, r0, z1), P(j, r0, z1), P(j + 1, r0, z1)], PALE, (0, 0, 1))
            for a, b in T:                                                       # arc surbaissé : bandeau de claveaux clair, tympan, intrados
                l = (a - b) / 2; R = (l * l + k * k) / (2 * k); ym = (a + b) / 2; arc = lambda y, d=0.0: CLEF - R + math.sqrt(max(0.0, (R + d) ** 2 - (y - ym) ** 2))
                Y = [a + (b - a) * j / PAS_ARC for j in range(PAS_ARC + 1)]
                for u, v in zip(Y, Y[1:]):
                    hu, hv = min(-0.3, arc(u, 0.38)), min(-0.3, arc(v, 0.38)); pan(u, arc(u), v, arc(v), hu, hv, PALE)
                    if min(hu, hv) < -0.301: pan(u, hu, v, hv, -0.3, -0.3, PIERRE)
                    if s < 0: Q.plan([(-DEMI, u, arc(u)), (DEMI, u, arc(u)), (DEMI, v, arc(v)), (-DEMI, v, arc(v))], SOMBRE, (0, ym - (u + v) / 2, -R), 0.62)
            L = [(X, CULEES[0] + 0.1), (X, CULEES[1])]; L = L if s < 0 else L[::-1]                # corniche sous le trottoir ; la gauche de la ligne est vers la chaussée
            self.murer(L, -0.3, -0.3, 0.02, PALE); self.dessus(L, 0.0, -0.3, -0.3, SOUS, -1); self.dessus(L, 0.0, -0.3, 0.02, PALE)
            self.murer([(X, NORD), (X, CULEES[0])] if s < 0 else [(X, CULEES[0]), (X, NORD)], -0.001, -0.3, 0.0, PIERRE)
            # le parapet et ses dés, un par pile et un à chaque bout
            C = [(X - s * 0.4, y) for y in (NORD, CULEES[0], *[(a[1] + b[0]) / 2 for a, b in zip(T, T[1:])], RIVE)]; self.parapet(C if s < 0 else C[::-1], ajoure=True)
            for y in (NORD - 0.75, *[c[1] for c in C[1:-1]], RIVE): self.bloc(X - s * 0.4, y, 0.55, 0.85, 0.0, 1.35, PALE)
        for a, b in [(CULEES[0], T[0][0])] + [(a[1], b[0]) for a, b in zip(T, T[1:])] + [(T[-1][1], CULEES[1])]:      # joues des piles sous les arches
            for y, n in ((a, 1), (b, -1)): Q.plan([(-DEMI, y, FOND), (DEMI, y, FOND), (DEMI, y, NAISSANCE), (-DEMI, y, NAISSANCE)], SOMBRE, (0, n, 0), 0.62)
        for x, y in LAMPES:
            for z0, z1, r0, r1 in ((SL.SLAB_H, 0.9, 0.24, 0.16), (0.9, 6.1, 0.1, 0.07)): Q.prisme(x, y, r0, r1, z0, z1, 6, FONTE)
            Q.prisme(x, y, 0.2, 0.31, 6.1, 6.82, 4, LANTERNE, rot=math.pi / 4); Q.prisme(x, y, 0.42, 0.0, 6.82, 7.2, 4, FONTE, rot=math.pi / 4); self.solide(x, y, 0.2, 0.2, 'zone-reverbere', 6.5)

    def quais(self):
        for P in (MUR_O, MUR_E):                                                 # la rive est à gauche, l'eau à droite
            k = -1 if P is MUR_E else 0; x, y = P[k][0] + (AJOURE if k else -AJOURE), RIVE; bout = [P[k], (x, y)]        # balustres sur quelques mètres, un gros dé, puis des dalles pleines
            self.parapet(bout[::-1] if k else bout, ajoure=True); self.parapet([*P[:-1], (x, y)] if k else [(x, y), *P[1:]]); self.bloc(x, y, 0.75, 0.5, 0, 1.3, PALE); self.murer(P, -0.44, -0.22, 0.0, PALE); self.dessus(P, -0.4, -0.44, -0.22, SOUS, -1); self.murer(P, -0.42, FOND, -0.22, PIERRE)
        c = MUR_O[1:] + ARETE[::-1]
        for t in oreilles(net(c)): self.Q.plan([(*net(c)[i], PORT) for i in t], PAVE, (0, 0, 1))
        self.dessus(ARETE, 0.0, 0.7, PORT + 0.01, PALE); self.murer(ARETE, -0.001, FOND, PORT + 0.01, SALE)
        # la Seine au sud du plan d'eau de la place : bord commun à EAU_SUD, l'autre sous l'arête du port
        A = [(a[0] + (b[0] - a[0]) * (EAU_SUD - a[1]) / (b[1] - a[1]), EAU_SUD) for a, b in zip(ARETE, ARETE[1:]) if a[1] > EAU_SUD >= b[1]] + [q for q in ARETE if q[1] < EAU_SUD] + [(-700.0, -653.1), (-700.0, EAU_SUD)]
        for t in oreilles(A): self.eau.face([(*A[i], EAU) for i in t], (0, 0, 1), uv=[(0, 0)] * 3)
        for i, G in enumerate(GRILLES): self.cloture(i, G)
        for g, h in zip(GRILLES, GRILLES[1:]):                                   # entre deux grilles, le socle d'une statue assise
            x, y = (g[-1][0] + h[0][0]) / 2, (g[-1][1] + h[0][1]) / 2; w = (h[0][0] - g[-1][0]) / 2 - 0.45; self.piedestaux.append((x, y))
            self.bloc(x, y, w, 0.9, 0, 0.35, SALE); self.bloc(x, y, w - 0.1, 0.8, 0.35, 2.0, PIERRE); self.bloc(x, y, w, 0.9, 2.0, 2.25, PALE); self.solide(x, y, w, 0.9, 'zone-terrasse', 2.3)

    def cloture(self, rang, G):
        """Clôtures du quai : devant les hôtels un bahut et ses barreaux ; de part et d'autre du palais un mur à piles en avancée et une grille
        courte ; devant le portique la grille et son portail. Solides `zone-terrasse` : la caméra reste du côté du joueur (T788)."""
        for a, b in zip(G, G[1:]):
            L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); q = lambda s, d=0.0: (a[0] + u[0] * s - u[1] * d, a[1] + u[1] * s + u[0] * d); self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2 + 0.42, 0.42, 'zone-terrasse', 3.0, *u)
            mur = rang != 2 and a[0] > -71.8; h, z = (2.2, 3.0) if mur else (0.5, 3.3) if rang == 2 else (1.15, 3.2); portes = [s for s in ((-a[0] + 0.8,) if rang == 2 else [(p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] for p in PORTAILS]) if 3 < s < L - 3 and rang in (0, 2)]
            bords = [0.0, *[v for s in portes for v in (s - 2.3, s + 2.3)], L]
            for s0, s1 in zip(bords[::2], bords[1::2]):
                P = [q(s0), q(s1)]; self.murer(P, 0.25, 0, h, PIERRE); self.murer(P, -0.25, 0, h, PIERRE); self.dessus(P, -0.31, 0.31, h + 0.12, PALE); [(self.murer(P, k * 0.31, h, h + 0.12, PALE), self.dessus(P, k * 0.25, k * 0.31, h, SOUS, -1)) for k in (-1, 1)]
                self.B.pan(*P, h + 0.12, z, 'barreaux', None, 0.04); n = max(1, round((s1 - s0) / (7.0 if mur else 11.0)))
                for i in range(n + (s1 < L or b == G[-1])):
                    c = q(s0 + (s1 - s0) * i / n)
                    if mur: self.bloc(*c, 0.42, 0.38, 0, 2.3, PALE, u, haut=False)
                    else: self.bloc(*c, 0.32, 0.32, 0, 3.3, PIERRE, u, haut=False)
                    self.bloc(*c, 0.44, 0.44, 2.3 if mur else 3.3, 2.5 if mur else 3.55, PALE, u)
            for s in portes: self.B.pan(q(s - 2.0), q(s + 2.0), 0.08, 3.9, 'barreaux', None, 0.06); [self.bloc(*q(s + k * 2.02), 0.05, 0.05, 0, 3.7, FER, u) for k in (-1, 0, 1)]

    # --------------------------------------------------------------- bassin
    def bassin(self):
        """Bassin rond de la cour de l'hôtel de Lassay. Place et rayon du relevé ; margelle, jet et hauteurs à l'estime, aucune photo trouvée.
        L'eau est sur le matériau de la Seine, le jet en pierre blanche : ni maille ni matériau de plus."""
        for q in self.p.bassins:
            n = 24; x, y = sum(v[0] for v in q) / len(q), sum(v[1] for v in q) / len(q); R = sum(math.dist(v, (x, y)) for v in q) / len(q); C = lambda r, i, z: (x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n), z)
            for i in range(n):
                a = 2 * math.pi * (i + 0.5) / n; u = (math.cos(a), math.sin(a))
                # du dehors vers l'eau : socle, fût, nez débordant, dessus, paroi mouillée
                for (ra, za), (rb, zb), c, m in (((R + 0.1, 0.0), (R + 0.1, 0.14), SALE, (1, 0)), ((R + 0.1, 0.14), (R, 0.14), PIERRE, (0, 1)), ((R, 0.14), (R, 0.44), PIERRE, (1, 0)), ((R + 0.08, 0.44), (R + 0.08, 0.58), PALE, (1, 0)), ((R + 0.08, 0.58), (R - 0.5, 0.58), PALE, (0, 1)), ((R - 0.5, 0.58), (R - 0.5, 0.36), SALE, (-1, 0))):
                    self.nu.plan([C(ra, i, za), C(ra, i + 1, za), C(rb, i + 1, zb), C(rb, i, zb)], c, (u[0] * m[0], u[1] * m[0], m[1]))
                self.eau.face([(x, y, 0.4), C(R - 0.5, i, 0.4), C(R - 0.5, i + 1, 0.4)], (0, 0, 1), uv=[(0, 0)] * 3)
            # ajutage, colonne qui monte, douze filets qui retombent en gerbe, écume au pied
            self.nu.prisme(x, y, 0.22, 0.12, 0.3, 0.62, 8, PIERRE); self.nu.prisme(x, y, 0.05, 0.1, 0.62, 3.2, 6, ECUME); self.nu.prisme(x, y, 0.1, 0.0, 3.2, 3.5, 6, ECUME)
            for i in range(12):
                a = 2 * math.pi * i / 12; c, s = math.cos(a), math.sin(a); P = [(1.5 * t, 0.7 + 2.5 * (1 - t) + 4 * 0.9 * t * (1 - t) - 0.3 * t, 0.025 + 0.045 * t) for t in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0)]
                for (r0, z0, e0), (r1, z1, e1) in zip(P, P[1:]):
                    B = [(x + c * r0 - s * k * e0, y + s * r0 + c * k * e0, z0) for k in (-1, 1)] + [(x + c * r1 - s * k * e1, y + s * r1 + c * k * e1, z1) for k in (1, -1)]; [self.nu.plan(B, ECUME, (c * k, s * k, 0.5 * k)) for k in (1, -1)]
            self.nu.prisme(x, y, 1.75, 1.3, 0.4, 0.43, 12, ECUME, True)

    # --------------------------------------------------------------- palais et hôtels
    def cacher(self, c, z0, z1):
        for xm, a, b in bandes(c, 4.0, min(v[0] for v in c), max(v[0] for v in c)): self.O.boite(xm - 2, a + 0.3, xm + 2, b - 0.3, z0, z1)
        self.ombres_poly.append((c, z1))

    def masse(self, c, z0, z, toit='flat', hr=0.0, socle=False, bandeau=(), habit=None):
        """Une emprise en pierre nue : murs jusqu'à l'égout, corniche, bandeaux d'étage, et son vrai comble. `habit(a, b, n, L, e)` :
        la façade d'un côté, dessinée par `bourbon_facades` ; ses murs montent en attique devant le comble, posé en retrait."""
        c = VO.contour(net(c)); c = c if aire_s(c) > 0 else c[::-1]; Q = self.nu; e = z - (hr if toit != 'skillion' else hr / 2); F = c + c[:1]
        if toit == 'dome': return self.dome(c, z0, z, hr)
        R = VO.retrait(c, 0.45 if habit else -0.4); B = R + R[:1]; pied = e - 1.2 if habit else e
        for i, (a, b) in enumerate(zip(F, F[1:])):
            L = math.dist(a, b)
            if L < 0.05: continue
            n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); v = lambda p, q, za, zb, col, d=0.0: Q.plan([(p[0] + n[0] * d, p[1] + n[1] * d, za), (q[0] + n[0] * d, q[1] + n[1] * d, za), (q[0] + n[0] * d, q[1] + n[1] * d, zb), (p[0] + n[0] * d, p[1] + n[1] * d, zb)], col, (*n, 0))
            if habit:
                if not habit(a, b, n, L, e): v(a, b, z0, e, PIERRE); [v(a, b, h, h + 0.5, PALE, 0.12) for h in bandeau if L > 1.5]
                continue
            v(a, b, z0, e - 0.5, PIERRE); v(B[i], B[i + 1], e - 0.5, e, PALE)
            Q.plan([(*a, e - 0.5), (*b, e - 0.5), (*B[i + 1], e - 0.5), (*B[i], e - 0.5)], SOUS, (0, 0, -1))
            if L < 1.5: continue
            if socle: v(a, b, 0.0, 1.1, SALE, 0.08)
            for h in bandeau: v(a, b, h, h + 0.35, PALE, 0.07)
        if toit in ('mansard', 'gambrel', 'hipped') and hr:
            H = VO.retrait(c, (1.5 if toit != 'hipped' else 3.0) + (0.6 if habit else 0.0)); H2 = H + H[:1]
            for i, (a, b) in enumerate(zip(B, B[1:])):
                if math.dist(a, b) > 0.05: Q.plan([(*a, pied), (*b, pied), (*H2[i + 1], z), (*H2[i], z)], ARDOISE, (b[1] - a[1], a[0] - b[0], 5))
            for t in oreilles(H): Q.plan([(*H[i], z) for i in t], ZINC, (0, 0, 1))
        elif toit == 'gabled' and len(R) == 4:
            k = 0 if math.dist(R[0], R[1]) >= math.dist(R[1], R[2]) else 1; q = R[k:] + R[:k]; m = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); u, w = m(q[1], q[2]), m(q[3], q[0])
            for a, b, f, g in ((q[0], q[1], u, w), (q[2], q[3], w, u)): Q.plan([(*a, pied), (*b, pied), f, g], ZINC, (b[1] - a[1], a[0] - b[0], 5))
            for a, b, f in ((q[1], q[2], u), (q[3], q[0], w)): Q.plan([(*a, pied), (*b, pied), f], PIERRE, (b[1] - a[1], a[0] - b[0], 0))
        else:
            for t in oreilles(R): Q.plan([(*R[i], pied) for i in t], ZINC, (0, 0, 1))
        self.cacher(c, z0, z)

    def dome(self, c, z0, z, hr):
        cx, cy = sum(v[0] for v in c) / len(c), sum(v[1] for v in c) / len(c); r = sum(math.dist(v, (cx, cy)) for v in c) / len(c); e = z - hr
        self.nu.prisme(cx, cy, r, r, z0, e, 12, PIERRE)
        for i in range(3): a, b = math.pi / 6 * i, math.pi / 6 * (i + 1); self.nu.prisme(cx, cy, r * math.cos(a), r * math.cos(b) if i < 2 else 0.0, e + hr * math.sin(a), e + hr * math.sin(b), 12, ZINC)

    TONS = (PIERRE, PALE, SALE, SOUS, ZINC)

    def portique(self):
        S = self.S; BP.perron(self); [S.colonne(BP.X1 - x) for x in BP.COLONNES]; S.fond(); S.entablement(); BP.mats(self); BP.silhouettes(self.nu)

    def monuments(self):
        d = self.d; self.portique()
        for c, i in self.masses:
            b = self.p.immeubles[i][1]; k = next(k for k in (16, 17, 21, 25) if b is d['batiments'][k]); h = b.get('egout', 7.5)
            if k == 25: self.masse(VO.retrait(au_sud(c, -414.4), 0.5), 0, 11.3, habit=self.socle)     # socle commun du palais, 50 cm derrière ses parties, plus que le creux des baies ; l'emprise relevée comprend le perron, dessiné à part
            elif k == 16: self.masse(c, 0, h + 2.6, 'hipped', 2.6, bandeau=(6.1, 12.9), habit=self.lassay)
            elif k == 17: self.masse(c, 0, h + 3.6, 'mansard', 3.6, bandeau=(8.6, 18.6), habit=self.ministere)
            else: self.masse(c, 0, h, habit=self.corps_de_garde)
        for i, q in enumerate(d['parties']):
            if i in CACHEES or 18 <= i <= 30: continue
            f = lambda k, v=0.0: float(q.get(k, v)); self.masse(q['s'], AT.HG if i == 49 else f('min_height'), f('height'), q.get('roof:shape', 'flat'), f('roof:height'), i in (3, 32, 44), habit={3: self.flancs, 32: self.palais, 34: self.palais}.get(i))

    # Les façades au soleil (ouest, sud) restent en couleurs de sommet ; celles qui lui tournent le dos lisent la feuille.
    def ministere(self, a, b, n, L, e):
        if ombre(n) and L > 1.0 and (n[1] > 0.5 or a[1] > -480):
            M = self.M.mur(a, b, n)
            if n[1] > 0.9 and 9 < L < 12: BF.pavillon(M, self.B)
            elif L > 4: BF.ministere(M, n[1] > 0.8 and L > 30, (0, 0) if L > 30 else (1, 1))
            else: return False
            return True
        if n[0] < -0.6 and L > 2.4 and (a[0] < -200 and a[1] > -490 or a[1] > -459): BF.mur_nu(self.nu, a, b, n, 0, e, 3.0, [(2.6, 6.65, 0.7), (10.6, 14.85, 0.7)], (PIERRE, PALE, SOUS)); return True

    def lassay(self, a, b, n, L, e):
        if ombre(n) and L > 4: BF.lassay(self.M.mur(a, b, n), n[1] > 0.9, lucarnes=n[1] > 0.9); return True
        if n[0] < -0.9 and L > 6: BF.mur_nu(self.nu, a, b, n, 0, e, 3.6, [(1.0, 5.0, 0.75), (7.4, 11.5, 0.7)], (PIERRE, PALE, SOUS)); return True

    def socle(self, a, b, n, L, e):
        """Le socle du palais : on n'en voit, hors de ses parties, que la galerie des fêtes, le mur qui la joint au portique et son retour au soleil."""
        if a[0] < -40 and n[1] > 0.9 and a[1] > -440: BF.galerie(self.M.mur(a, b, n), e); return True
        if (b[0] < -40 or 36 < b[0] < a[0] < 47) and n[1] > 0.9 and a[1] > -420: BF.flanc(self.M.mur(a, b, n), 0, e); return True
        if n[0] < -0.9 and a[1] > -420 and L > 6: BF.mur_nu(self.nu, a, b, n, 0, e, 4.2, [(1.0, 8.0, 0.95)], (PIERRE, PALE, SOUS)); return True

    def palais(self, a, b, n, L, e):
        if not ombre(n) or L < 2.6 or a[1] < -440 and n[0] < 0.9: return False
        (rue if n[0] > 0.9 else lambda M, a, b, e: BF.aile(M, e))(self.M.mur(a, b, n), a, b, e); return True

    def flancs(self, a, b, n, L, e):
        """Les murs pleins de part et d'autre du portique."""
        if not ombre(n) or L < 0.8 or n[1] < -0.5: return False
        BF.flanc(self.M.mur(a, b, n), 0, e, n[1] > 0.9 and L > 9 and (self.S, 'instruction' if a[0] > 0 else 'promethee')); return True

    def corps_de_garde(self, a, b, n, L, e):
        if ombre(n) and L > 4: BF.garde(self.M.mur(a, b, n), n[1] > 0.9); return True
        if n[0] < -0.9 and L > 6: BF.mur_nu(self.nu, a, b, n, 0, e, 4.1, [(1.3, 4.9, 0.7)], (PIERRE, PALE, SOUS)); return True

    def immeubles_pierre(self):
        self.monuments(); self.bassin(); self.pont(); self.quais(); super().immeubles_pierre()
        # B1199 : décroché de 1,35 m d'un immeuble du bout ouest, trop court pour recevoir un front : on voyait le ciel au travers
        a, b, h = (-261.65, -504.7), (-262.9, -505.2), FC.haut_maison(3); self.nu.plan([(*a, 0.0), (*b, 0.0), (*b, h), (*a, h)], PIERRE, (-0.37, 0.93, 0))

    def _bacs(self, a, b, n):
        """T789 : au bout ouest, les bacs laissent la porte d'`esplanade` libre ; la barrière `porte-esplanade` la ferme tant que ce lieu n'est pas ouvert."""
        A, B = BD.sortie(*a), BD.sortie(*b); L = math.dist(a, b)
        if max(abs(A[0]), abs(B[0])) > 2 or A[1] * B[1] > 0: return super()._bacs(a, b, n)
        rot = math.atan2(b[1] - a[1], b[0] - a[0]) - math.pi / 2; axe = L * abs(A[1]) / abs(B[1] - A[1])
        for sens, reste in ((-1, axe - BAIE), (1, L - axe - BAIE)):
            for i in range(max(0, math.ceil((reste - 0.4) / 3.05))):
                t = (axe + sens * (BAIE + min(1.5 + 3.05 * i, reste - 1.4))) / L; BR.rue(*self.boite(rot)(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)).jardiniere(0.0, 0.0)

    def _matieres(self, mailles, textures, mats, copies):
        super()._matieres(mailles, textures, mats, copies); nom = self.nom; BD.effacables(mailles, copies)
        # la barrière que le jeu lève et couche à la porte d'`esplanade`, sans solide (T789)
        P = BR.ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4); (x, y), (nx, ny) = BD.OUEST, BD.SORTIE; BR.RA.barriere(BR.Repere(P, x + nx * 0.5, y + ny * 0.5, math.atan2(ny, nx) - math.pi / 2), -BAIE + 0.2, BAIE - 0.2, 0.0); mailles.append(dict(nom='porte-esplanade', mat='vcFlat', m=P))
        mailles += [dict(nom=nom + '-palais', mat='vcFlatP', m=self.nu), dict(nom=nom + '-pont', mat='z-monument-quai', m=self.Q), dict(nom=nom + '-seine', mat='t38-seine', m=self.eau), dict(nom=nom + '-fronts', mat='z-monument-fronts', m=self.M), dict(nom=nom + '-fers', mat='z-grille-bourbon', m=self.B, ordre=1)]
        mailles.append(dict(nom=nom + '-portique', mat='z-monument-portique', m=self.S)); pres, loin = BP.figures(self, self.piedestaux); mailles += [dict(nom='statues', mat='z-statue', m=pres, modele=True), dict(nom='statues-loin', mat='z-statue', m=loin, modele=True)]
        copies.append(dict(nom='i-statues', modele='statues', mat='z-statue', niveaux=[['statues-loin', BP.LOIN]], poses=[BP.CENTRE[0], 0.0, -BP.CENTRE[1], 0.0, BP.ECHELLE])); textures += AT.textures() + BS.textures() + [dict(nom='grain', l=256, h=256, c=1, data=ST.grain(), rep=1, aniso=2)]
        mats += AT.mats(FC.RENVOI) + BS.mats(FC.RENVOI) + [dict(nom='z-statue', base='bois-arbre', tex={'uEcorce': 'grain'})]


def construire(nom, fiche):
    f = os.path.join(BR.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    sim, vie, mailles, *reste = Bourbon(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre(); return (sim, vie, BR.CA.retirer(nom, mailles), *reste)
